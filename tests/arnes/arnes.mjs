/*
 * El sitio completo en esta computadora, sin tocar el proyecto real: PostgreSQL 17 temporal con
 * las migraciones, PostgREST de verdad (la API de Supabase) y Auth y Storage imitados. Sirve las
 * páginas del repositorio, cambiando solo supabase-config.js. Al terminar lo borra todo.
 *
 * Hace falta una vez:
 *   npm install               en supabase/tests y en tests/arnes
 *   PostgREST 16.8            en tests/arnes/bin, o su ruta en la variable POSTGREST
 *                             (https://github.com/PostgREST/postgrest/releases)
 *   Google Chrome instalado
 *
 * No incluye la Edge Function admin-students: esa se prueba en supabase/tests/functions.mjs.
 */
import { execFileSync, spawn } from 'node:child_process';
import { createHmac, randomUUID } from 'node:crypto';
import { closeSync, existsSync, mkdtempSync, openSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer, request as httpRequest } from 'node:http';
import { tmpdir } from 'node:os';
import { delimiter, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = fileURLToPath(new URL('../../', import.meta.url));
/** Tres puertos seguidos. Con otro ARNES_PORT, dos corridas caben a la vez. */
const PG_PORT = Number(process.env.ARNES_PORT || 5576);
const API_PORT = PG_PORT + 1;
const PORT = PG_PORT + 2;
export const BASE = `http://127.0.0.1:${PORT}`;
const KEY = 'sb_publishable_prueba';
const SECRET = 'secreto-de-prueba-de-al-menos-32-caracteres';
/** Treinta días: una captura puede adelantar el reloj del navegador sin que la sesión caduque. */
const SESSION_SECONDS = 30 * 86400;
const TYPES = {
    '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png',
    '.mp3': 'audio/mpeg', '.ttf': 'font/ttf',
};

const exe = process.platform === 'win32' ? '.exe' : '';
const platform = { win32: 'windows', darwin: 'darwin', linux: 'linux' }[process.platform];
const pgBin = join(REPO, 'supabase/tests/node_modules/@embedded-postgres', `${platform}-${process.arch}`, 'native', 'bin');
const postgrest = process.env.POSTGREST ?? join(REPO, 'tests/arnes/bin', `postgrest${exe}`);

const base64 = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
function sign(claims) {
    const body = `${base64({ alg: 'HS256', typ: 'JWT' })}.${base64(claims)}`;
    return `${body}.${createHmac('sha256', SECRET).update(body).digest('base64url')}`;
}
function userOf(request) {
    try {
        return JSON.parse(Buffer.from(request.headers.authorization.split('.')[1], 'base64url')).sub;
    } catch {
        return null;
    }
}

/** Arranca todo. Devuelve { sql, asUser, addAccount, addPhoto, stop }. */
export async function startHarness() {
    for (const [file, hint] of [[pgBin, 'npm install en supabase/tests'], [postgrest, 'PostgREST en tests/arnes/bin']]) {
        if (!existsSync(file)) throw new Error(`Falta ${file}: ${hint}.`);
    }
    process.env.PGTESTPORT = String(PG_PORT);
    const { as, buildTemplate, clone } = await import('../../supabase/tests/db.mjs');

    const dir = mkdtempSync(join(tmpdir(), 'mates-arnes-'));
    const data = join(dir, 'data');
    const pgCtl = (...args) => execFileSync(join(pgBin, `pg_ctl${exe}`), ['-D', data, '-w', ...args], { stdio: 'ignore' });
    let api = null;
    let db = null;
    let server = null;

    async function stop() {
        server?.closeAllConnections();
        server?.close();
        if (api && api.exitCode === null && api.signalCode === null) {
            const gone = new Promise((resolve) => { api.once('exit', resolve); });
            api.kill();
            await gone;
        }
        await db?.end().catch(() => {});
        try { pgCtl('-m', 'immediate', 'stop'); } catch { /* no llegó a arrancar */ }
        rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    }

    try {
        execFileSync(join(pgBin, `initdb${exe}`), ['-D', data, '-U', 'postgres', '-A', 'trust', '-E', 'UTF8', '--locale=C', '--no-sync'], { stdio: 'ignore' });
        pgCtl('-l', join(dir, 'postgres.log'), '-o', `-p ${PG_PORT} -c listen_addresses=127.0.0.1 -c fsync=off`, 'start');
        await buildTemplate();
        db = await clone('arnes');
        await db.query('create role authenticator login noinherit; grant anon, authenticated, service_role to authenticator');

        const config = join(dir, 'postgrest.conf');
        writeFileSync(config, [
            `db-uri = "postgres://authenticator@127.0.0.1:${PG_PORT}/arnes"`, 'db-schemas = "public"', 'db-anon-role = "anon"',
            `jwt-secret = "${SECRET}"`, 'server-host = "127.0.0.1"', `server-port = ${API_PORT}`, 'db-max-rows = 1000',
        ].join('\n'));
        const env = { ...process.env };
        const path = Object.keys(env).find((key) => key.toLowerCase() === 'path');
        // en Windows, PostgREST toma libpq de la carpeta de PostgreSQL
        env[path] = `${pgBin}${delimiter}${env[path]}`;
        const log = openSync(join(dir, 'postgrest.log'), 'w');
        api = spawn(postgrest, [config], { env, stdio: ['ignore', log, log] });
        closeSync(log);
        await untilReady();
    } catch (error) {
        await stop();
        throw error;
    }

    // una conexión, de una consulta en una
    let turn = Promise.resolve();
    function queue(action) {
        const result = turn.then(action);
        turn = result.catch(() => {});
        return result;
    }
    const sql = (text, ...params) => queue(() => db.query(text, params).then((result) => result.rows));
    const asUser = (id, text, ...params) => queue(() => as(db, 'authenticated', id, (query) => query(text, params)));

    const accounts = new Map();
    const tokens = new Map();
    const photos = new Map();

    async function addAccount(email, password, { banned = false } = {}) {
        const id = randomUUID();
        await sql('insert into auth.users (id, email) values ($1, $2)', id, email);
        accounts.set(email, { id, email, password, banned });
        return id;
    }

    /** Sin bytes: la fila existe, pero el archivo no se puede descargar. */
    async function addPhoto(studentId, bytes, type = 'image/webp') {
        const name = `${studentId}/${randomUUID()}.webp`;
        await sql("insert into storage.objects (bucket_id, name) values ('avatars', $1)", name);
        photos.set(name, { bytes, type });
        await sql('update students set avatar_path = $1 where id = $2', name, studentId);
    }

    const userShape = ({ id, email }) => ({
        id, email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString(),
    });
    function newSession(account) {
        const now = Math.floor(Date.now() / 1000);
        const refresh = randomUUID();
        tokens.set(refresh, account);
        return {
            access_token: sign({ sub: account.id, role: 'authenticated', aud: 'authenticated', iat: now, exp: now + SESSION_SECONDS }),
            token_type: 'bearer', expires_in: SESSION_SECONDS, expires_at: now + SESSION_SECONDS, refresh_token: refresh, user: userShape(account),
        };
    }

    /** Lo que usa la app de Supabase Auth. */
    function auth(path, url, body, who) {
        const refuse = (status, code) => [status, { code: status, error_code: code, msg: code }];
        if (path === 'token' && url.searchParams.get('grant_type') === 'password') {
            const account = accounts.get(body.email);
            if (!account || account.password !== body.password) return refuse(400, 'invalid_credentials');
            return account.banned ? refuse(400, 'user_banned') : [200, newSession(account)];
        }
        if (path === 'token') {
            const account = tokens.get(body.refresh_token);
            return account ? [200, newSession(account)] : refuse(400, 'refresh_token_not_found');
        }
        const account = [...accounts.values()].find(({ id }) => id === who);
        if (path === 'user') return account ? [200, userShape(account)] : refuse(403, 'bad_jwt');
        if (path === 'logout') return [204, null];
        return [404, {}];
    }

    /** Fotos: URL firmada, y listar y borrar, todo comprobado con RLS. Lo que no puede ver o borrar no sale, sin error. */
    async function storage(method, path, body, who) {
        if (path === 'object/list/avatars') {
            const prefix = body.prefix ? `${body.prefix.replace(/\/$/, '')}/` : '';
            const rows = await asUser(who, "select id, name from storage.objects where bucket_id = 'avatars' and starts_with(name, $1) order by name", prefix);
            return [200, rows.map((row) => ({ id: row.id, name: row.name.slice(prefix.length) }))];
        }
        if (method === 'DELETE' && path === 'object/avatars') {
            const rows = await asUser(who, "delete from storage.objects where bucket_id = 'avatars' and name = any($1) returning name", body.prefixes);
            for (const { name } of rows) photos.delete(name);
            return [200, rows];
        }
        if (path === 'object/sign/avatars') {
            const allowed = new Set((await asUser(who, "select name from storage.objects where bucket_id = 'avatars' and name = any($1)", body.paths)).map((row) => row.name));
            return [200, body.paths.map((name) => (allowed.has(name) ? { error: null, path: name, signedURL: `/object/sign/avatars/${name}?token=x` }
                : { error: 'Either the object does not exist or you do not have access to it', path: name, signedURL: null }))];
        }
        const name = path.replace('object/sign/avatars/', '');
        if (method === 'GET') {
            const photo = photos.get(name);
            return photo?.bytes ? [200, photo.bytes, photo.type] : [404, {}];
        }
        const [row] = await asUser(who, "select 1 from storage.objects where bucket_id = 'avatars' and name = $1", name);
        return row ? [200, { signedURL: `/object/sign/avatars/${name}?token=x` }] : [400, { statusCode: '404', error: 'not_found', message: 'Object not found' }];
    }

    server = createServer(async (request, response) => {
        const chunks = [];
        for await (const chunk of request) chunks.push(chunk);
        const raw = Buffer.concat(chunks);
        const url = new URL(request.url, BASE);
        const send = (status, body, type = 'application/json') => {
            response.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' });
            response.end(Buffer.isBuffer(body) ? body : body && JSON.stringify(body));
        };
        try {
            const [, service, path] = /^\/(rest|auth|storage)\/v1\/(.*)$/.exec(url.pathname) ?? [];
            if (service === 'auth') return send(...auth(path, url, raw.length ? JSON.parse(raw) : {}, userOf(request)));
            if (service === 'storage') return send(...await storage(request.method, path, raw.length ? JSON.parse(raw) : {}, userOf(request)));
            if (service === 'rest') return proxy(request, response, raw, `/${path}${url.search}`);

            if (url.pathname === '/assets/js/supabase-config.js') {
                return send(200, Buffer.from(`export const SUPABASE_URL = '${BASE}';\nexport const SUPABASE_PUBLISHABLE_KEY = '${KEY}';\n`), TYPES['.js']);
            }
            const file = normalize(join(REPO, decodeURIComponent(url.pathname)));
            if (!file.startsWith(REPO.replace(/[\\/]$/, '') + sep) || !existsSync(file) || !statSync(file).isFile()) return send(404, {});
            return send(200, readFileSync(file), TYPES[extname(file)] ?? 'text/plain');
        } catch (error) {
            console.error(url.pathname, error.message);
            return send(500, { message: error.message });
        }
    });
    await new Promise((resolve, reject) => { server.once('error', reject).listen(PORT, '127.0.0.1', resolve); });
    return { sql, asUser, addAccount, addPhoto, stop };
}

function proxy(request, response, raw, path) {
    const headers = { ...request.headers, host: `127.0.0.1:${API_PORT}` };
    // sin sesión llega la llave pública, que no es un token; Supabase también la quita
    if (headers.authorization === `Bearer ${KEY}`) delete headers.authorization;
    const upstream = httpRequest({ host: '127.0.0.1', port: API_PORT, method: request.method, path, headers }, (result) => {
        response.writeHead(result.statusCode, result.headers);
        result.pipe(response);
    });
    // al apagar el arnés se cortan las que ya iban a la mitad
    upstream.on('error', (error) => { if (response.headersSent) response.destroy(); else response.writeHead(502).end(error.message); });
    upstream.end(raw);
}

async function untilReady() {
    for (let i = 0; i < 100; i++) {
        try {
            const { status } = await fetch(`http://127.0.0.1:${API_PORT}/`);
            if (status < 500) return;
        } catch { /* todavía no escucha */ }
        await new Promise((resolve) => { setTimeout(resolve, 150); });
    }
    throw new Error('PostgREST no arrancó.');
}
