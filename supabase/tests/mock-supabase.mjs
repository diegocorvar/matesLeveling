/*
 * Lo justo de la API de Supabase para probar la Edge Function y el script de verificación sin un
 * proyecto real. Auth y Storage son imitados; las consultas van a PostgreSQL con el rol que les
 * tocaría, así que los permisos y RLS son los de la migración.
 */
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { as } from './db.mjs';

export const PUBLIC_KEY = 'sb_publishable_de_prueba';
export const SECRET_KEY = 'sb_secret_de_prueba';

export async function startMock(db) {
    const sessions = new Map(); // token → id
    const accounts = new Map(); // id → { password, banned }
    const log = [];
    const failures = []; // 'MÉTODO /ruta' (o prefijo con *): la siguiente que coincida responde con error
    let queue = Promise.resolve(); // la conexión es una sola
    const inTurn = (action) => {
        const result = queue.then(action);
        queue = result.catch(() => {});
        return result;
    };

    const sql = (text, params) => inTurn(() => db.query(text, params).then((r) => r.rows));
    const userById = async (id) => (await sql('select id, email from auth.users where id = $1', [id]))[0];

    async function addUser(email, password) {
        const id = randomUUID();
        await sql('insert into auth.users (id, email) values ($1, $2)', [id, email]);
        accounts.set(id, { password, banned: false });
        return id;
    }

    function session(id) {
        const token = `tok_${randomUUID()}`;
        sessions.set(token, id);
        return token;
    }

    const identifier = (name) => {
        if (!/^[a-z_]+$/.test(name)) throw new Error(`identificador raro: ${name}`);
        return `"${name}"`;
    };

    function filters(params, values) {
        const where = [];
        for (const [column, value] of params) {
            if (column === 'select') continue;
            const [, op, operand] = /^(eq|neq)\.(.*)$/.exec(value);
            values.push(operand);
            where.push(`${identifier(column)} ${op === 'eq' ? '=' : '<>'} $${values.length}`);
        }
        return where.length ? ` where ${where.join(' and ')}` : '';
    }

    async function rest(method, table, params, body, role, sub) {
        const columns = (params.get('select') ?? '*').split(',').map((c) => (c === '*' ? '*' : identifier(c))).join(', ');
        const target = `public.${identifier(table)}`;
        const values = [];
        let text;
        if (method === 'GET') {
            text = `select ${columns} from ${target}${filters(params, values)}`;
        } else if (method === 'POST') {
            const keys = Object.keys(body);
            values.push(...keys.map((key) => body[key]));
            text = `insert into ${target} (${keys.map(identifier).join(', ')}) values (${keys.map((_, i) => `$${i + 1}`).join(', ')}) returning ${columns}`;
        } else if (method === 'PATCH') {
            const keys = Object.keys(body);
            values.push(...keys.map((key) => body[key]));
            const set = keys.map((key, i) => `${identifier(key)} = $${i + 1}`).join(', ');
            text = `update ${target} set ${set}${filters(params, values)} returning ${columns}`;
        } else {
            text = `delete from ${target}${filters(params, values)} returning ${columns}`;
        }
        return inTurn(() => as(db, role, sub, (query) => query(text, values)));
    }

    async function storage(method, path, body, role, sub) {
        const run = (text, params) => inTurn(() => as(db, role, sub, (query) => query(text, params)));
        if (method === 'POST' && path === 'object/list/avatars') {
            const prefix = `${body.prefix.replace(/\/$/, '')}/`;
            const rows = await run("select id, name from storage.objects where bucket_id = 'avatars' and starts_with(name, $1)", [prefix]);
            const entries = new Map();
            for (const row of rows) {
                const [name, ...deeper] = row.name.slice(prefix.length).split('/');
                entries.set(name, { name, id: deeper.length ? null : row.id });
            }
            return [...entries.values()].slice(0, body.limit ?? 100);
        }
        if (method === 'DELETE' && path === 'object/avatars') {
            return run("delete from storage.objects where bucket_id = 'avatars' and name = any($1) returning name", [body.prefixes]);
        }
        if (method === 'POST' && path.startsWith('object/avatars/')) {
            const name = path.slice('object/avatars/'.length);
            const [row] = await run("insert into storage.objects (bucket_id, name) values ('avatars', $1) returning id", [name]);
            return { Id: row.id, Key: `avatars/${name}` };
        }
        throw new Error(`Storage sin imitar: ${method} ${path}`);
    }

    async function auth(method, path, params, body, key, sub) {
        const reply = (status, payload) => ({ status, payload });
        const error = (status, code, msg) => reply(status, { code: status, error_code: code, msg });
        const shown = async (id) => ({ id, aud: 'authenticated', role: 'authenticated', email: (await userById(id)).email });

        if (path === 'token' && params.get('grant_type') === 'password') {
            const [user] = await sql('select id from auth.users where email = $1', [body.email]);
            const account = user && accounts.get(user.id);
            if (!account || account.password !== body.password) return error(400, 'invalid_credentials', 'Invalid login credentials');
            if (account.banned) return error(400, 'user_banned', 'User is banned');
            return reply(200, { access_token: session(user.id), token_type: 'bearer', expires_in: 3600, refresh_token: randomUUID(), user: await shown(user.id) });
        }
        if (path === 'user') {
            return sub && await userById(sub) ? reply(200, await shown(sub)) : error(403, 'bad_jwt', 'invalid JWT');
        }

        const [, id] = /^admin\/users(?:\/([0-9a-f-]+))?$/.exec(path) ?? [];
        if (!path.startsWith('admin/users')) throw new Error(`Auth sin imitar: ${method} ${path}`);
        if (key !== SECRET_KEY) return error(403, 'not_admin', 'User not allowed');
        if (method === 'POST') {
            const [duplicate] = await sql('select 1 from auth.users where email = $1', [body.email]);
            if (duplicate) return error(422, 'email_exists', 'A user with this email address has already been registered');
            if (body.password === 'password-debil') return error(422, 'weak_password', 'Password is known to be weak');
            return reply(200, await shown(await addUser(body.email, body.password)));
        }
        if (!await userById(id)) return error(404, 'user_not_found', 'User not found');
        const account = accounts.get(id);
        if (method === 'PUT') {
            if (body.email) await sql('update auth.users set email = $2 where id = $1', [id, body.email]);
            if (body.password) {
                account.password = body.password;
                for (const [token, owner] of sessions) if (owner === id) sessions.delete(token);
            }
            if (body.ban_duration) account.banned = body.ban_duration !== 'none';
        }
        if (method === 'DELETE') {
            await sql('delete from auth.users where id = $1', [id]); // falla si aún tiene fila en students
            accounts.delete(id);
            return reply(200, {});
        }
        return reply(200, await shown(id));
    }

    const server = createServer(async (request, response) => {
        const chunks = [];
        for await (const chunk of request) chunks.push(chunk);
        const raw = Buffer.concat(chunks).toString();
        const url = new URL(request.url, 'http://mock');
        const [, service, , ...rest_] = url.pathname.split('/');
        const path = rest_.join('/');
        const body = request.headers['content-type']?.includes('json') && raw ? JSON.parse(raw) : {};
        const key = request.headers.apikey;
        const token = request.headers.authorization?.replace(/^Bearer /, '');
        const sub = sessions.get(token);
        const role = key === SECRET_KEY && token === SECRET_KEY ? 'service_role' : sub ? 'authenticated' : 'anon';
        log.push({ method: request.method, path: url.pathname, secret: key === SECRET_KEY || token === SECRET_KEY });

        const send = (status, payload) => {
            response.writeHead(status, { 'content-type': 'application/json' });
            response.end(JSON.stringify(payload));
        };
        const line = `${request.method} ${url.pathname}`;
        const pending = failures.findIndex((f) => (f.endsWith('*') ? line.startsWith(f.slice(0, -1)) : line === f));
        if (pending >= 0) {
            failures.splice(pending, 1);
            return send(500, { code: 'XX000', msg: 'fallo provocado', message: 'fallo provocado' });
        }

        try {
            if (![PUBLIC_KEY, SECRET_KEY].includes(key)) return send(401, { message: 'No API key' });
            if (service === 'auth') {
                const { status, payload } = await auth(request.method, path, url.searchParams, body, key, sub);
                return send(status, payload);
            }
            if (service === 'storage') return send(200, await storage(request.method, path, body, role, sub));
            const rows = await rest(request.method, path, url.searchParams, body, role, sub);
            if (request.headers.accept?.includes('vnd.pgrst.object')) {
                if (rows.length !== 1) return send(406, { code: 'PGRST116', message: `${rows.length} filas` });
                return send(200, rows[0]);
            }
            return send(200, rows);
        } catch (error) {
            const status = { 42501: 403, 23505: 409, 23503: 409 }[error.code] ?? 400;
            return send(status, { code: error.code, message: error.message, details: null, hint: null });
        }
    });

    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    return {
        url: `http://127.0.0.1:${server.address().port}`,
        addUser,
        session,
        accounts,
        sql,
        log,
        failNext: (request) => failures.push(request),
        close: () => new Promise((resolve) => { server.closeAllConnections(); server.close(resolve); }),
    };
}
