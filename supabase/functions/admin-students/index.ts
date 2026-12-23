/*
 * Administración de alumnos (DESIGN.md, sección 5). Solo la puede usar el profesor.
 *
 *   POST /functions/v1/admin-students
 *   Authorization: Bearer <token de la sesión del profesor>
 *   { "action": "create", "username": "ana.lopez", "password": "…", "display_name": "Ana",
 *     "gender": "female", "daily_card_limit": 8 }        gender y daily_card_limit son opcionales
 *   { "action": "reset_password",  "id": "…", "password": "…" }
 *   { "action": "change_username", "id": "…", "username": "…" }
 *   { "action": "deactivate" | "reactivate" | "delete", "id": "…" }
 *
 * La llave secreta solo se usa para la API de administración de Auth y para lo que ni el profesor
 * puede escribir en `students` (alta, usuario, baja y borrado). Las lecturas y las fotos van con la
 * sesión del profesor, bajo RLS.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { internalEmail, INTERNAL_EMAIL_DOMAIN, normalizeUsername } from '../_shared/username.ts';

type Body = Record<string, unknown>;
type Result = [status: number, payload: Record<string, unknown>];

const COLUMNS = 'id, username, display_name, gender, daily_card_limit, deactivated_at';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const GENDERS = ['female', 'male', 'unspecified'];
// cien años: en la práctica, hasta que se reactive
const BAN = '876000h';

/** La llave de siempre y, si el proyecto ya no la tiene, la «default» de las llaves nuevas. */
function apiKey(legacy: string, dictionary: string): string {
    const key = Deno.env.get(legacy) || JSON.parse(Deno.env.get(dictionary) || '{}').default;
    if (!key) throw new Error(`Falta ${legacy} (o ${dictionary})`);
    return key;
}

const url = Deno.env.get('SUPABASE_URL')!;
const publicKey = apiKey('SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEYS');
const NO_SESSION = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };
const admin = createClient(url, apiKey('SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEYS'), { auth: NO_SESSION });

// Live Server, más lo que diga el secreto ALLOWED_ORIGINS (separado por comas): el dominio de Vercel
const ORIGINS = new Set([
    'http://localhost:5501',
    'http://127.0.0.1:5501',
    ...(Deno.env.get('ALLOWED_ORIGINS') ?? '').split(',').map((origin) => origin.trim().replace(/\/+$/, '')).filter(Boolean),
]);

function corsHeaders(origin: string | null): Record<string, string> {
    if (!origin || !ORIGINS.has(origin)) return { Vary: 'Origin' };
    return {
        Vary: 'Origin',
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info, x-retry-count',
        'Access-Control-Max-Age': '86400',
    };
}

class HttpError extends Error {
    constructor(readonly status: number, readonly code: string, message: string) {
        super(message);
    }
}

/** El motivo técnico queda en los registros de la función; al navegador va solo el mensaje. */
function failure(status: number, code: string, message: string, cause?: { message: string }): HttpError {
    if (cause) console.error(`${code}: ${cause.message}`);
    return new HttpError(status, code, message);
}

function authFailure(error: { code?: string; message: string }): HttpError {
    if (error.code === 'email_exists') {
        return failure(409, 'username_taken',
            'Ya existe una cuenta con ese usuario. Si no aparece entre los alumnos, bórrala en Authentication → Users.');
    }
    if (error.code === 'weak_password') return failure(400, 'weak_password', `Contraseña rechazada: ${error.message}`);
    return failure(502, 'auth_error', 'Supabase Auth rechazó la operación. Inténtalo de nuevo.', error);
}

const taken = () => failure(409, 'username_taken', 'Ese usuario ya está en uso.');

/* ---------- datos de entrada ---------- */

function readId(body: Body): string {
    if (typeof body.id !== 'string' || !UUID.test(body.id)) throw failure(400, 'invalid_id', 'Falta el id del alumno.');
    return body.id.toLowerCase();
}

function readUsername(body: Body): string {
    const username = normalizeUsername(body.username);
    if (!username) {
        throw failure(400, 'invalid_username',
            'El usuario debe tener de 3 a 20 letras o números, con «.», «-» o «_» solo en medio.');
    }
    return username;
}

function readPassword(body: Body): string {
    const password = body.password;
    // 72 bytes es el máximo que admite el cifrado de Supabase Auth
    if (typeof password !== 'string' || password.length < 6 || new TextEncoder().encode(password).length > 72) {
        throw failure(400, 'invalid_password', 'La contraseña debe tener de 6 a 72 caracteres.');
    }
    return password;
}

function readDisplayName(body: Body): string {
    const name = typeof body.display_name === 'string' ? body.display_name.trim() : '';
    const length = [...name].length;
    if (length < 1 || length > 24) throw failure(400, 'invalid_display_name', 'El nombre debe tener de 1 a 24 caracteres.');
    return name;
}

function readGender(body: Body): string {
    const gender = body.gender ?? 'unspecified';
    if (typeof gender !== 'string' || !GENDERS.includes(gender)) {
        throw failure(400, 'invalid_gender', 'El género debe ser female, male o unspecified.');
    }
    return gender;
}

function readDailyLimit(body: Body): number | null {
    const limit = body.daily_card_limit ?? null;
    if (limit !== null && !(typeof limit === 'number' && Number.isInteger(limit) && limit >= 1 && limit <= 100)) {
        throw failure(400, 'invalid_daily_card_limit', 'El tope diario es un entero de 1 a 100, o null para usar el general.');
    }
    return limit as number | null;
}

/* ---------- consultas con la sesión del profesor ---------- */

/** null si no es un alumno: así ninguna acción puede tocar la cuenta del profesor. */
async function findStudent(caller: SupabaseClient, id: string) {
    const { data, error } = await caller.from('students').select(COLUMNS).eq('id', id).maybeSingle();
    if (error) throw failure(500, 'read_failed', 'No se pudo consultar al alumno.', error);
    return data;
}

async function requireStudent(caller: SupabaseClient, body: Body) {
    const student = await findStudent(caller, readId(body));
    if (!student) throw failure(404, 'student_not_found', 'Ese alumno no existe.');
    return student;
}

async function requireFreeUsername(caller: SupabaseClient, username: string, ownId?: string) {
    const { data, error } = await caller.from('students').select('id').eq('username', username).maybeSingle();
    if (error) throw failure(500, 'read_failed', 'No se pudo comprobar el usuario.', error);
    if (data && data.id !== ownId) throw taken();
}

/** Borra todo lo que haya en la carpeta del alumno, también en subcarpetas. */
async function removePhotos(caller: SupabaseClient, folder: string): Promise<void> {
    const bucket = caller.storage.from('avatars');
    const stuck = (cause?: { message: string }) =>
        failure(502, 'photos_not_removed', 'No se pudieron borrar sus fotos, así que no se borró al alumno.', cause);
    for (;;) {
        const listed = await bucket.list(folder, { limit: 100 });
        if (listed.error) throw stuck(listed.error);
        if (!listed.data.length) return;
        const files: string[] = [];
        for (const entry of listed.data) {
            if (entry.id) files.push(`${folder}/${entry.name}`);
            else await removePhotos(caller, `${folder}/${entry.name}`);
        }
        if (!files.length) continue;
        const removed = await bucket.remove(files);
        // sin permiso, Storage no da error: simplemente no borra nada
        if (removed.error || !removed.data.length) throw stuck(removed.error ?? { message: 'no se borró ningún archivo' });
    }
}

/* ---------- acciones ---------- */

async function create(caller: SupabaseClient, body: Body): Promise<Result> {
    const row = {
        username: readUsername(body),
        display_name: readDisplayName(body),
        gender: readGender(body),
        daily_card_limit: readDailyLimit(body),
    };
    const password = readPassword(body);
    await requireFreeUsername(caller, row.username);

    const account = await admin.auth.admin.createUser({ email: internalEmail(row.username), password, email_confirm: true });
    if (account.error) throw authFailure(account.error);
    const { id } = account.data.user;

    const saved = await admin.from('students').insert({ id, ...row }).select(COLUMNS).single();
    if (!saved.error) return [201, { student: saved.data }];

    const undone = await admin.auth.admin.deleteUser(id);
    if (undone.error) {
        throw failure(500, 'half_done',
            `El alta quedó a medias: si el alumno no aparece en la lista, borra la cuenta ${id} en Authentication → Users.`,
            undone.error);
    }
    if (saved.error.code === '23505') throw taken();
    throw failure(500, 'not_saved', 'No se pudo guardar al alumno. No quedó ninguna cuenta creada.', saved.error);
}

async function resetPassword(caller: SupabaseClient, body: Body): Promise<Result> {
    const password = readPassword(body);
    const { id } = await requireStudent(caller, body);
    const { error } = await admin.auth.admin.updateUserById(id, { password });
    if (error) throw authFailure(error);
    return [200, { id }];
}

async function changeUsername(caller: SupabaseClient, body: Body): Promise<Result> {
    const username = readUsername(body);
    const student = await requireStudent(caller, body);
    await requireFreeUsername(caller, username, student.id);

    const setEmail = (name: string) =>
        admin.auth.admin.updateUserById(student.id, { email: internalEmail(name), email_confirm: true });

    // también si el usuario no cambia: repetirlo arregla un cambio que quedó a medias
    const email = await setEmail(username);
    if (email.error) throw authFailure(email.error);

    const saved = await admin.from('students').update({ username }).eq('id', student.id).select(COLUMNS).single();
    if (!saved.error) return [200, { student: saved.data }];

    const undone = await setEmail(student.username);
    if (undone.error) {
        throw failure(500, 'half_done',
            'El cambio quedó a medias: repite el cambio de usuario para que pueda entrar.', undone.error);
    }
    if (saved.error.code === '23505') throw taken();
    throw failure(500, 'not_saved', 'No se pudo cambiar el usuario. Sigue entrando con el anterior.', saved.error);
}

async function deactivate(caller: SupabaseClient, body: Body): Promise<Result> {
    let student = await requireStudent(caller, body);

    // primero la base: corta el acceso a los datos aunque la sesión siga viva
    if (!student.deactivated_at) {
        const saved = await admin.from('students').update({ deactivated_at: new Date().toISOString() })
            .eq('id', student.id).select(COLUMNS).single();
        if (saved.error) throw failure(500, 'not_saved', 'No se pudo dar de baja al alumno.', saved.error);
        student = saved.data;
    }
    const { error } = await admin.auth.admin.updateUserById(student.id, { ban_duration: BAN });
    if (error) {
        throw failure(502, 'half_done',
            'Ya no ve sus datos, pero no se pudo bloquear su inicio de sesión. Repite la baja.', error);
    }
    return [200, { student }];
}

async function reactivate(caller: SupabaseClient, body: Body): Promise<Result> {
    const { id } = await requireStudent(caller, body);

    // en orden inverso: si algo falla, sigue sin ver nada
    const { error } = await admin.auth.admin.updateUserById(id, { ban_duration: 'none' });
    if (error) throw authFailure(error);

    const saved = await admin.from('students').update({ deactivated_at: null }).eq('id', id).select(COLUMNS).single();
    if (saved.error) throw failure(500, 'half_done', 'Sigue dado de baja. Repite la reactivación.', saved.error);
    return [200, { student: saved.data }];
}

/** Borrado definitivo: fotos, fila (y con ella todo su historial) y cuenta, en ese orden. */
async function remove(caller: SupabaseClient, body: Body): Promise<Result> {
    const id = readId(body);
    const student = await findStudent(caller, id);
    if (!student) {
        // una cuenta de alumno sin fila es un borrado o un alta a medias: se puede terminar
        const { data } = await admin.auth.admin.getUserById(id);
        if (!data.user?.email?.endsWith(`@${INTERNAL_EMAIL_DOMAIN}`)) {
            throw failure(404, 'student_not_found', 'Ese alumno no existe.');
        }
    }

    await removePhotos(caller, id);

    if (student) {
        const { error } = await admin.from('students').delete().eq('id', id);
        if (error) throw failure(500, 'not_saved', 'Se borraron sus fotos, pero no sus datos. Repite el borrado.', error);
    }
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) throw failure(502, 'half_done', 'Sus datos ya se borraron, pero su cuenta sigue. Repite el borrado.', error);
    return [200, { deleted: id }];
}

const ACTIONS: Record<string, (caller: SupabaseClient, body: Body) => Promise<Result>> = {
    create,
    reset_password: resetPassword,
    change_username: changeUsername,
    deactivate,
    reactivate,
    delete: remove,
};

/* ---------- entrada ---------- */

/** Devuelve un cliente con la sesión de quien llama, solo si es el profesor. */
async function requireProfessor(request: Request): Promise<SupabaseClient> {
    const token = /^Bearer\s+(\S+)$/i.exec(request.headers.get('Authorization') ?? '')?.[1];
    const noSession = () => failure(401, 'no_session', 'Inicia sesión como profesor.');
    if (!token) throw noSession();

    const caller = createClient(url, publicKey, { auth: NO_SESSION, global: { headers: { Authorization: `Bearer ${token}` } } });
    const { data, error } = await caller.auth.getUser(token);
    if (error || !data.user) throw noSession();

    const row = await caller.from('admins').select('id').eq('id', data.user.id).maybeSingle();
    if (row.error) throw failure(500, 'read_failed', 'No se pudo comprobar el permiso.', row.error);
    if (!row.data) throw failure(403, 'forbidden', 'Solo el profesor puede administrar alumnos.');
    return caller;
}

Deno.serve(async (request) => {
    const headers = corsHeaders(request.headers.get('Origin'));
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });

    try {
        if (request.method !== 'POST') throw failure(405, 'method_not_allowed', 'Solo se admite POST.');
        const caller = await requireProfessor(request);

        const body = await request.json().catch(() => null);
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
            throw failure(400, 'invalid_body', 'El cuerpo debe ser un objeto JSON.');
        }
        if (typeof body.action !== 'string' || !Object.hasOwn(ACTIONS, body.action)) {
            throw failure(400, 'unknown_action', `Acción desconocida. Usa: ${Object.keys(ACTIONS).join(', ')}.`);
        }

        const [status, payload] = await ACTIONS[body.action](caller, body);
        return Response.json(payload, { status, headers });
    } catch (error) {
        if (error instanceof HttpError) {
            return Response.json({ error: error.code, message: error.message }, { status: error.status, headers });
        }
        console.error(error);
        return Response.json({ error: 'internal', message: 'Algo salió mal. Inténtalo de nuevo.' }, { status: 500, headers });
    }
});
