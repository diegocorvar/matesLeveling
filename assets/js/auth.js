/*
 * Entrada del alumno con usuario y contraseña. Supabase Auth necesita un correo: se arma uno
 * interno que nadie ve. La regla es la misma de supabase/functions/_shared/username.ts, con la
 * que se dan de alta (tests/auth.test.mjs comprueba que no se separen).
 */

import { ApiError, forgetSession, getClient, run, toApiError } from './supabase-client.js';

export const INTERNAL_EMAIL_DOMAIN = 'alumnos.matesleveling.invalid';
const USERNAME = /^[a-z0-9]([._-]?[a-z0-9])*$/;
const LOGIN_PAGE = './login.html';

/** Sin espacios alrededor, minúsculas, sin acentos y ñ → n. null si aun así no es válido. */
export function normalizeUsername(value) {
    if (typeof value !== 'string') return null;
    const username = value.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
    return username.length >= 3 && username.length <= 20 && USERNAME.test(username) ? username : null;
}

export const internalEmail = (username) => `${username}@${INTERNAL_EMAIL_DOMAIN}`;

/** Lo que dice la entrada según por qué se llegó a ella (login.html?motivo=…). */
export const REASONS = {
    sesion: 'Tu sesión terminó. Vuelve a entrar.',
    baja: 'Tu cuenta está desactivada. Habla con el profe.',
    alumno: 'Esa cuenta no es de alumno. Aquí solo entran los alumnos del taller.',
};

/** Mensaje para un inicio de sesión rechazado. */
export function signInMessage(error) {
    if (error?.code === 'invalid_credentials') return 'Usuario o contraseña incorrectos. Revísalos e inténtalo de nuevo.';
    if (error?.code === 'user_banned') return REASONS.baja;
    if (error?.status === 429) return 'Demasiados intentos seguidos. Espera un minuto y vuelve a probar.';
    return toApiError(error).message;
}

/** Cierra la sesión de este dispositivo; las de otros siguen abiertas. */
export async function signOut() {
    try {
        await getClient().auth.signOut({ scope: 'local' });
    } catch { /* sin internet: basta con olvidarla aquí */ }
    forgetSession();
}

/**
 * La fila de students de quien tiene la sesión, o null si nadie la tiene. Si la cuenta no puede
 * usarse aquí, cierra la sesión y lanza un ApiError «account» con el motivo en «code».
 */
export async function currentStudent() {
    const supabase = getClient();
    const { data: { session }, error } = await supabase.auth.getSession();
    // con el token caducado y sin internet no se sabe: no es lo mismo que no tener sesión
    if (error && toApiError(error).kind === 'network') throw toApiError(error);
    if (!session) return null;

    // RLS deja la fila fuera si la cuenta está dada de baja
    const student = await run(supabase.from('students')
        .select('id, username, display_name, gender, avatar_path')
        .eq('id', session.user.id)
        .maybeSingle());
    if (student) return student;

    const admin = await run(supabase.from('admins').select('id').maybeSingle());
    await signOut();
    const reason = admin ? 'alumno' : 'baja';
    throw new ApiError('account', { code: reason, message: REASONS[reason] });
}

/** Entra y devuelve al alumno, o lanza un ApiError con el mensaje para mostrar. */
export async function signInStudent(username, password) {
    const { error } = await getClient().auth.signInWithPassword({ email: internalEmail(username), password });
    if (error) throw new ApiError(toApiError(error).kind, { message: signInMessage(error), code: error.code, cause: error });
    return currentStudent();
}

/** Espera que no termina: detiene la página mientras el navegador cambia a otra. */
const leaving = () => new Promise(() => {});

export function goToLogin(reason) {
    location.replace(reason ? `${LOGIN_PAGE}?motivo=${reason}` : LOGIN_PAGE);
    return leaving();
}

/**
 * Si el error es de la sesión o de la cuenta, vuelve a la entrada y no continúa. Los demás
 * (sin internet, servidor) los tiene que mostrar quien llama.
 */
export async function leaveIfSignedOut(error) {
    if (error.kind === 'session') {
        await signOut();
        return goToLogin('sesion');
    }
    if (error.kind === 'account') {
        await signOut();
        return goToLogin(REASONS[error.code] ? error.code : 'baja');
    }
    return undefined;
}

/** El alumno de la sesión. Sin sesión, o con una cuenta que no puede entrar, va a login.html. */
export async function requireStudentSession() {
    try {
        return await currentStudent() ?? await goToLogin();
    } catch (error) {
        await leaveIfSignedOut(error);
        throw error;
    }
}
