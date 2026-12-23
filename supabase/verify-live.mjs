/*
 * Comprueba la Edge Function `admin-students` en el proyecto real: da de alta un alumno de prueba,
 * entra como él, le cambia contraseña y usuario, lo da de baja, lo reactiva y lo borra.
 *
 *   node supabase/verify-live.mjs
 *
 * Pide la URL del proyecto, la llave pública (publishable o anon) y tu correo y contraseña de
 * profesor. Nunca la llave secreta. No guarda nada en disco.
 */
import { randomBytes, randomUUID } from 'node:crypto';
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
// el dominio sale del mismo archivo que usa la función (Node 22.18 o posterior lee .ts)
import { internalEmail } from './functions/_shared/username.ts';

let muted = false;
let reader;
const screen = new Writable({
    write(chunk, encoding, done) {
        if (!muted) process.stdout.write(chunk);
        done();
    },
});

async function ask(label, variable, hidden = false) {
    if (process.env[variable]) return process.env[variable];
    reader ??= createInterface({ input: process.stdin, output: screen, terminal: true });
    process.stdout.write(label);
    muted = hidden;
    const answer = await new Promise((resolve) => reader.question('', resolve));
    muted = false;
    if (hidden) process.stdout.write('\n');
    return hidden ? answer : answer.trim();
}

function isSecret(key) {
    if (key.startsWith('sb_secret_')) return true;
    try {
        return JSON.parse(Buffer.from(key.split('.')[1], 'base64url')).role === 'service_role';
    } catch {
        return false;
    }
}

const url = (await ask('URL del proyecto (https://xxxx.supabase.co): ', 'VERIFY_URL')).replace(/\/+$/, '');
const key = await ask('Llave pública (publishable o anon): ', 'VERIFY_KEY');
if (isSecret(key)) {
    console.error('Esa es la llave SECRETA. Aquí va la pública; la secreta no se escribe en ningún lado.');
    process.exit(1);
}
const professorEmail = await ask('Tu correo de profesor: ', 'VERIFY_EMAIL');
const professorPassword = await ask('Tu contraseña (no se ve al escribir): ', 'VERIFY_PASSWORD', true);
reader?.close();

const FUNCTION = process.env.VERIFY_FUNCTION_URL ?? `${url}/functions/v1/admin-students`;
let failed = 0;

function check(name, ok, detail = '') {
    if (!ok) failed++;
    console.log(`${ok ? '✓' : '✗'} ${name}${ok || !detail ? '' : ` — ${detail}`}`);
    return ok;
}

async function request(address, { token, method = 'POST', body, headers = {} } = {}) {
    const response = await fetch(address, {
        method,
        headers: {
            apikey: key,
            ...(token && { authorization: `Bearer ${token}` }),
            ...(body && !headers['content-type'] && { 'content-type': 'application/json' }),
            ...headers,
        },
        body: body && !headers['content-type'] ? JSON.stringify(body) : body,
    });
    const text = await response.text();
    let data = null;
    try { data = JSON.parse(text); } catch { /* respuesta vacía */ }
    return { status: response.status, ok: response.ok, headers: response.headers, data, detail: `${response.status} ${text.slice(0, 300)}` };
}

const signIn = (email, password) => request(`${url}/auth/v1/token?grant_type=password`, { body: { email, password } });
const login = async (username, password) => (await signIn(internalEmail(username), password)).data?.access_token;
const rows = async (token) => (await request(`${url}/rest/v1/students?select=id,username`, { token, method: 'GET' })).data;

const professor = await signIn(professorEmail, professorPassword);
if (!check('entra el profesor', professor.ok, professor.detail)) process.exit(1);
const profe = professor.data.access_token;
const admin = (body, token = profe) => request(FUNCTION, { token, body });

// la consulta previa como la hace el navegador: sin llave ni sesión
const preflight = await fetch(FUNCTION, {
    method: 'OPTIONS',
    headers: {
        origin: 'http://localhost:5501',
        'access-control-request-method': 'POST',
        'access-control-request-headers': 'authorization, apikey, content-type',
    },
});
check('CORS admite Live Server', preflight.ok && preflight.headers.get('access-control-allow-origin') === 'http://localhost:5501',
    String(preflight.status));
const anonymous = await request(FUNCTION, { body: { action: 'delete', id: randomUUID() } });
check('sin sesión: 401', anonymous.status === 401, anonymous.detail);

const suffix = randomBytes(3).toString('hex');
const username = `prueba.${suffix}`;
const renamed = `ensayo.${suffix}`;
const password = randomBytes(12).toString('base64url');
const newPassword = randomBytes(12).toString('base64url');
let id;

try {
    const created = await admin({ action: 'create', username, password, display_name: 'Prueba' });
    if (!check(`alta de ${username}`, created.status === 201, created.detail)) throw new Error('sin alumno de prueba no se puede seguir');
    id = created.data.student.id;

    let student = await login(username, password);
    check('entra con usuario y contraseña, sin correo', Boolean(student));
    const own = await rows(student);
    check('solo ve su propia fila', own?.length === 1 && own[0].id === id, JSON.stringify(own));
    const forbidden = await admin({ action: 'delete', id }, student);
    check('un alumno no puede usar la función: 403', forbidden.status === 403, forbidden.detail);

    const photo = await request(`${url}/storage/v1/object/avatars/${id}/${randomUUID()}.webp`, {
        token: student, body: 'foto de prueba', headers: { 'content-type': 'image/webp' },
    });
    check('sube una foto a su carpeta', photo.ok, photo.detail);

    const reset = await admin({ action: 'reset_password', id, password: newPassword });
    check('cambio de contraseña', reset.ok, reset.detail);
    check('la anterior ya no sirve', !await login(username, password));
    check('la nueva sí', Boolean(await login(username, newPassword)));

    const change = await admin({ action: 'change_username', id, username: renamed });
    check(`cambio de usuario a ${renamed}`, change.ok, change.detail);
    check('el usuario anterior ya no entra', !await login(username, newPassword));
    student = await login(renamed, newPassword);
    check('el nuevo sí', Boolean(student));

    const off = await admin({ action: 'deactivate', id });
    check('baja', off.ok, off.detail);
    check('no puede entrar', !await login(renamed, newPassword));
    const hidden = await rows(student);
    check('su sesión abierta ya no ve nada', Array.isArray(hidden) && hidden.length === 0, JSON.stringify(hidden));

    const on = await admin({ action: 'reactivate', id });
    check('reactivación', on.ok, on.detail);
    check('vuelve a entrar', Boolean(await login(renamed, newPassword)));

    const deleted = await admin({ action: 'delete', id });
    check('borrado definitivo', deleted.ok, deleted.detail);
    check('ya no puede entrar', !await login(renamed, newPassword));
    const all = await rows(profe);
    check('no queda su fila', Array.isArray(all) && !all.some((row) => row.id === id), JSON.stringify(all));
    const folder = await request(`${url}/storage/v1/object/list/avatars`, { token: profe, body: { prefix: id, limit: 10, offset: 0 } });
    check('no queda su foto', Array.isArray(folder.data) && folder.data.length === 0, folder.detail);
    if (deleted.ok) id = undefined;
} catch (error) {
    check('la prueba terminó', false, error.message);
} finally {
    if (id) {
        const cleanup = await admin({ action: 'delete', id });
        check('limpieza del alumno de prueba', cleanup.ok, `${cleanup.detail} (bórralo a mano: ${id})`);
    }
}

console.log(failed ? `\n${failed} comprobaciones fallaron.` : '\nTodo en orden.');
process.exitCode = failed ? 1 : 0;
