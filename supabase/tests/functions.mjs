/* La Edge Function `admin-students` real, ejecutada con Deno contra el Supabase imitado. */
import { execFileSync, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { clone, check, report } from './db.mjs';
import { PUBLIC_KEY, SECRET_KEY, startMock } from './mock-supabase.mjs';

const FUNCTION = fileURLToPath(new URL('../functions/admin-students/', import.meta.url));
const VERIFY = fileURLToPath(new URL('../verify-live.mjs', import.meta.url));
const DOMAIN = 'alumnos.matesleveling.invalid';

try {
    execFileSync('deno', ['--version'], { stdio: 'ignore' });
} catch {
    console.log('functions: SIN CORRER, falta Deno (https://deno.com)');
    process.exit(0);
}

const db = await clone('funciones');
const mock = await startMock(db);

const professor = await mock.addUser('profe@ejemplo.invalid', 'clave-del-profe');
await mock.sql("insert into public.admins (id, display_name) values ($1, 'Profe')", [professor]);
const PROFE = mock.session(professor);

const output = [];

/** Arranca la función tal cual se despliega y devuelve su dirección. */
function start(keys) {
    const from = output.length;
    const env = { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, LOCALAPPDATA: process.env.LOCALAPPDATA,
        USERPROFILE: process.env.USERPROFILE, HOME: process.env.HOME, DENO_DIR: process.env.DENO_DIR,
        DENO_SERVE_ADDRESS: 'tcp:127.0.0.1:0', SUPABASE_URL: mock.url, ...keys };
    const child = spawn('deno', ['run', '--allow-net', '--allow-env', '--config', 'deno.json', 'index.ts'], { cwd: FUNCTION, env });
    return new Promise((resolve, reject) => {
        const read = (chunk) => {
            output.push(String(chunk));
            const address = /Listening on (http:\/\/[\d.]+:\d+)/.exec(output.slice(from).join(''));
            if (address) resolve({ url: address[1], stop: () => child.kill() });
        };
        child.stdout.on('data', read);
        child.stderr.on('data', read);
        child.on('exit', (code) => reject(new Error(`la función terminó (${code}): ${output.join('').slice(-600)}`)));
    });
}

const fn = await start({
    SUPABASE_ANON_KEY: PUBLIC_KEY,
    SUPABASE_SERVICE_ROLE_KEY: SECRET_KEY,
    ALLOWED_ORIGINS: 'https://taller.ejemplo.app/, https://otro.ejemplo.app',
});

async function call(body, { token = PROFE, method = 'POST', origin, to = fn.url } = {}) {
    const headers = { apikey: PUBLIC_KEY, 'content-type': 'application/json' };
    if (token) headers.authorization = `Bearer ${token}`;
    if (origin) headers.origin = origin;
    const response = await fetch(to, {
        method, headers, body: method === 'POST' ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
    });
    const text = await response.text();
    return { status: response.status, headers: response.headers, text, ...(text ? JSON.parse(text) : {}) };
}

async function login(username, password) {
    const response = await fetch(`${mock.url}/auth/v1/token?grant_type=password`, {
        method: 'POST', headers: { apikey: PUBLIC_KEY, 'content-type': 'application/json' },
        body: JSON.stringify({ email: `${username}@${DOMAIN}`, password }),
    });
    return (await response.json()).access_token;
}

const one = async (text, params) => (await mock.sql(text, params))[0];
const count = async (text, params) => Number((await one(`select count(*) n from ${text}`, params)).n);
const student = (id) => one('select * from public.students where id = $1', [id]);
const email = async (id) => (await one('select email from auth.users where id = $1', [id]))?.email;
const is = (name, response, status, error) =>
    check(name, response.status === status && response.error === error, `${response.status} ${response.text}`);

try {
    /* ---------- quién puede ---------- */
    const action = { action: 'deactivate', id: randomUUID() };
    is('sin token', await call(action, { token: null }), 401, 'no_session');
    is('token inventado', await call(action, { token: 'no-es-un-token' }), 401, 'no_session');
    is('la llave pública no es una sesión', await call(action, { token: PUBLIC_KEY }), 401, 'no_session');
    const outsider = mock.session(await mock.addUser('otro@ejemplo.invalid', 'x'.repeat(8)));
    is('cuenta que no es el profesor', await call(action, { token: outsider }), 403, 'forbidden');

    /* ---------- CORS y entrada ---------- */
    for (const origin of ['http://localhost:5501', 'http://127.0.0.1:5501', 'https://taller.ejemplo.app', 'https://otro.ejemplo.app']) {
        const preflight = await call(null, { method: 'OPTIONS', token: null, origin });
        check(`CORS admite ${origin}`, preflight.status === 204 && preflight.headers.get('access-control-allow-origin') === origin
            && preflight.headers.get('access-control-allow-headers').includes('authorization'), String(preflight.status));
    }
    const foreign = await call(null, { method: 'OPTIONS', token: null, origin: 'https://ajeno.ejemplo' });
    check('CORS no admite un origen ajeno', foreign.headers.get('access-control-allow-origin') === null);
    const refused = await call(action, { token: null, origin: 'http://localhost:5501' });
    check('los errores también llevan CORS', refused.headers.get('access-control-allow-origin') === 'http://localhost:5501');
    is('GET', await call(null, { method: 'GET' }), 405, 'method_not_allowed');
    is('JSON roto', await call('{', {}), 400, 'invalid_body');
    is('cuerpo que no es objeto', await call('[1]', {}), 400, 'invalid_body');
    is('acción desconocida', await call({ action: 'borrar_todo' }), 400, 'unknown_action');
    is('acción heredada de Object', await call({ action: 'toString' }), 400, 'unknown_action');

    /* ---------- alta ---------- */
    const data = { action: 'create', username: '  Áña.Núñez ', password: 'secreta1', display_name: ' Ana ', gender: 'female', daily_card_limit: 8 };
    const created = await call(data);
    check('alta', created.status === 201, created.text);
    const ana = created.student.id;
    const row = await student(ana);
    check('usuario normalizado', row.username === 'ana.nunez' && row.display_name === 'Ana' && row.gender === 'female' && row.daily_card_limit === 8,
        JSON.stringify(row));
    check('correo interno con una sola l', await email(ana) === `ana.nunez@${DOMAIN}`, await email(ana));
    check('entra con usuario y contraseña', Boolean(await login('ana.nunez', 'secreta1')));
    const plain = await call({ action: 'create', username: 'beto', password: 'secreta2', display_name: 'Beto' });
    check('alta sin género ni tope', plain.student?.gender === 'unspecified' && plain.student?.daily_card_limit === null, plain.text);
    const beto = plain.student.id;
    is('un alumno no puede usarla', await call(action, { token: await login('beto', 'secreta2') }), 403, 'forbidden');

    const accounts = () => count('auth.users');
    const before = await accounts();
    for (const [name, change, error] of [
        ['usuario corto', { username: 'al' }, 'invalid_username'],
        ['usuario largo', { username: 'a'.repeat(21) }, 'invalid_username'],
        ['usuario con espacio', { username: 'ana maria' }, 'invalid_username'],
        ['usuario que empieza con punto', { username: '.ana' }, 'invalid_username'],
        ['usuario con dos puntos seguidos', { username: 'ana..m' }, 'invalid_username'],
        ['usuario con arroba', { username: 'ana@x' }, 'invalid_username'],
        ['usuario que no es texto', { username: 12345 }, 'invalid_username'],
        ['contraseña corta', { password: '12345' }, 'invalid_password'],
        ['contraseña de más de 72 bytes', { password: 'ñ'.repeat(37) }, 'invalid_password'],
        ['sin nombre', { display_name: '   ' }, 'invalid_display_name'],
        ['nombre largo', { display_name: 'a'.repeat(25) }, 'invalid_display_name'],
        ['género desconocido', { gender: 'otro' }, 'invalid_gender'],
        ['tope cero', { daily_card_limit: 0 }, 'invalid_daily_card_limit'],
        ['tope con decimales', { daily_card_limit: 2.5 }, 'invalid_daily_card_limit'],
        ['tope como texto', { daily_card_limit: '8' }, 'invalid_daily_card_limit'],
        ['contraseña que Auth rechaza', { password: 'password-debil' }, 'weak_password'],
    ]) is(name, await call({ ...data, username: 'nuevo', ...change }), 400, error);
    is('usuario repetido con otras mayúsculas', await call({ ...data, username: 'ANA.NUÑEZ' }), 409, 'username_taken');
    check('lo rechazado no deja cuentas', await accounts() === before, String(await accounts()));

    mock.failNext('POST /rest/v1/students');
    is('si falla la fila', await call({ ...data, username: 'carla' }), 500, 'not_saved');
    check('se borra la cuenta recién creada', await accounts() === before && !await login('carla', 'secreta1'));
    mock.failNext('POST /rest/v1/students');
    mock.failNext('DELETE /auth/v1/admin/users/*');
    const stranded = await call({ ...data, username: 'carla' });
    is('si además no se puede borrar la cuenta', stranded, 500, 'half_done');
    const orphan = /[0-9a-f-]{36}/.exec(stranded.message ?? '')?.[0];
    check('el aviso da el id de la cuenta suelta', Boolean(orphan) && await email(orphan) === `carla@${DOMAIN}`, stranded.text);
    is('esa cuenta suelta impide repetir el alta', await call({ ...data, username: 'carla' }), 409, 'username_taken');
    is('y se puede borrar', await call({ action: 'delete', id: orphan }), 200, undefined);
    check('no queda nada de ella', await accounts() === before);

    /* ---------- contraseña ---------- */
    is('contraseña nueva', await call({ action: 'reset_password', id: ana, password: 'otra-clave' }), 200, undefined);
    check('la anterior ya no sirve', !await login('ana.nunez', 'secreta1') && Boolean(await login('ana.nunez', 'otra-clave')));
    is('contraseña corta al cambiarla', await call({ action: 'reset_password', id: ana, password: '123' }), 400, 'invalid_password');
    is('no toca la cuenta del profesor', await call({ action: 'reset_password', id: professor, password: 'intruso1' }), 404, 'student_not_found');
    check('el profesor sigue igual', mock.accounts.get(professor).password === 'clave-del-profe');
    is('id que no es UUID', await call({ action: 'reset_password', id: '1 or 1=1', password: 'intruso1' }), 400, 'invalid_id');

    /* ---------- cambio de usuario ---------- */
    const renamed = await call({ action: 'change_username', id: ana, username: 'Anita' });
    check('cambio de usuario', renamed.student?.username === 'anita' && await email(ana) === `anita@${DOMAIN}`, renamed.text);
    check('entra con el nuevo y no con el anterior',
        Boolean(await login('anita', 'otra-clave')) && !await login('ana.nunez', 'otra-clave'));
    is('usuario de otro alumno', await call({ action: 'change_username', id: ana, username: 'beto' }), 409, 'username_taken');
    is('el mismo usuario', await call({ action: 'change_username', id: ana, username: 'anita' }), 200, undefined);
    mock.failNext('PATCH /rest/v1/students');
    is('si falla la fila', await call({ action: 'change_username', id: ana, username: 'ana2' }), 500, 'not_saved');
    check('se revierte el correo', await email(ana) === `anita@${DOMAIN}` && (await student(ana)).username === 'anita');

    /* ---------- baja y reactivación ---------- */
    const session = await login('anita', 'otra-clave');
    const ownRows = () => fetch(`${mock.url}/rest/v1/students?select=id`, { headers: { apikey: PUBLIC_KEY, authorization: `Bearer ${session}` } })
        .then((r) => r.json());
    check('ve su fila', (await ownRows()).length === 1);
    const off = await call({ action: 'deactivate', id: ana });
    check('baja', off.status === 200 && off.student.deactivated_at && mock.accounts.get(ana).banned, off.text);
    check('la sesión abierta ya no ve nada', (await ownRows()).length === 0);
    check('no puede volver a entrar', !await login('anita', 'otra-clave'));
    const since = (await student(ana)).deactivated_at.getTime();
    await call({ action: 'deactivate', id: ana });
    check('repetir la baja conserva la fecha', (await student(ana)).deactivated_at.getTime() === since);
    const on = await call({ action: 'reactivate', id: ana });
    check('reactivación', on.status === 200 && on.student.deactivated_at === null && Boolean(await login('anita', 'otra-clave')), on.text);
    mock.failNext(`PUT /auth/v1/admin/users/${ana}`);
    is('si no se puede bloquear', await call({ action: 'deactivate', id: ana }), 502, 'half_done');
    check('el acceso a los datos ya está cortado', (await student(ana)).deactivated_at !== null);
    await call({ action: 'deactivate', id: ana });
    check('repetirla completa el bloqueo', mock.accounts.get(ana).banned);
    mock.failNext('PATCH /rest/v1/students');
    is('si la reactivación se queda a medias', await call({ action: 'reactivate', id: ana }), 500, 'half_done');
    check('sigue sin ver sus datos', (await student(ana)).deactivated_at !== null);

    /* ---------- borrado ---------- */
    const photo = (path) => mock.sql("insert into storage.objects (bucket_id, name) values ('avatars', $1)", [path]);
    await photo(`${ana}/${randomUUID()}.webp`);
    await photo(`${ana}/escondida/${randomUUID()}.jpg`);
    await photo(`${beto}/${randomUUID()}.webp`);
    const photos = (id) => count('storage.objects where starts_with(name, $1)', [`${id}/`]);

    mock.failNext('DELETE /storage/v1/object/avatars');
    is('si fallan las fotos', await call({ action: 'delete', id: ana }), 502, 'photos_not_removed');
    check('no se borra nada más', Boolean(await student(ana)) && Boolean(await email(ana)));

    is('borrado', await call({ action: 'delete', id: ana }), 200, undefined);
    check('se borran sus fotos, también en subcarpetas', await photos(ana) === 0);
    check('las de otro alumno siguen', await photos(beto) === 1);
    check('se borran su fila y su cuenta', !await student(ana) && !await email(ana));
    is('borrar de nuevo', await call({ action: 'delete', id: ana }), 404, 'student_not_found');

    mock.failNext(`DELETE /auth/v1/admin/users/${beto}`);
    is('si no se borra la cuenta', await call({ action: 'delete', id: beto }), 502, 'half_done');
    is('repetirlo termina el borrado', await call({ action: 'delete', id: beto }), 200, undefined);
    check('no queda la cuenta', !await email(beto));
    is('no borra al profesor', await call({ action: 'delete', id: professor }), 404, 'student_not_found');
    is('ni una cuenta que no es de alumno', await call({ action: 'delete', id: (await one("select id from auth.users where email = 'otro@ejemplo.invalid'")).id }), 404, 'student_not_found');
    check('el profesor sigue existiendo', await count('public.admins') === 1 && Boolean(await email(professor)));

    /* ---------- llaves ---------- */
    const secretUses = mock.log.filter((entry) => entry.secret);
    const unexpected = secretUses.filter(({ method, path }) =>
        !path.startsWith('/auth/v1/admin/') && !(path === '/rest/v1/students' && ['POST', 'PATCH', 'DELETE'].includes(method)));
    check('la llave secreta solo se usa para Auth y para escribir en students', secretUses.length > 0 && !unexpected.length, JSON.stringify(unexpected));
    check('ni la llave ni las contraseñas salen en los registros', !/sb_secret|secreta1|otra-clave/.test(output.join('')));

    // la función de arriba arrancó solo con las antiguas; aquí, los demás casos
    const NEW_KEYS = {
        SUPABASE_PUBLISHABLE_KEYS: JSON.stringify({ default: PUBLIC_KEY }),
        SUPABASE_SECRET_KEYS: JSON.stringify({ default: SECRET_KEY }),
    };
    for (const [name, keys] of [
        ['funciona solo con las llaves nuevas', NEW_KEYS],
        ['con las dos, usa las nuevas', { ...NEW_KEYS, SUPABASE_ANON_KEY: 'antigua', SUPABASE_SERVICE_ROLE_KEY: 'antigua' }],
        ['sin «default» entre las nuevas, usa las antiguas', {
            SUPABASE_PUBLISHABLE_KEYS: '{"web":"otra"}', SUPABASE_SECRET_KEYS: '{"otra":"otra"}',
            SUPABASE_ANON_KEY: PUBLIC_KEY, SUPABASE_SERVICE_ROLE_KEY: SECRET_KEY,
        }],
    ]) {
        const variant = await start(keys);
        const other = await call({ ...data, username: 'con.otras.llaves' }, { to: variant.url });
        check(name, other.status === 201, other.text);
        await call({ action: 'delete', id: other.student?.id });
        variant.stop();
    }

    /* ---------- el script de verificación en vivo, contra el mismo imitado ---------- */
    const script = await new Promise((resolve) => {
        const child = spawn(process.execPath, [VERIFY], { env: {
            ...process.env, VERIFY_URL: mock.url, VERIFY_FUNCTION_URL: fn.url, VERIFY_KEY: PUBLIC_KEY,
            VERIFY_EMAIL: 'profe@ejemplo.invalid', VERIFY_PASSWORD: 'clave-del-profe',
        } });
        let text = '';
        child.stdout.on('data', (chunk) => { text += chunk; });
        child.stderr.on('data', (chunk) => { text += chunk; });
        child.on('close', (code) => resolve({ code, text }));
    });
    check('verify-live pasa completo', script.code === 0 && !script.text.includes('✗'), script.text);
    check('verify-live no deja alumnos de prueba', await count('public.students') === 0);
} catch (error) {
    check('sin errores inesperados', false, `${error.stack}\n${output.join('').slice(-600)}`);
} finally {
    fn.stop();
    await mock.close();
    await db.end();
}
report('functions');
