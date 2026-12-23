/*
 * Entrada del profesor: correo y contraseña de verdad, y su fila en «admins». Su sesión se guarda
 * aparte de la del alumno, así que las dos pueden estar abiertas en el mismo navegador.
 */

import { ApiError, forgetSession, getClient, run, toApiError, useSessionKey } from './supabase-client.js';

useSessionKey('matesLeveling.adminAuth');

const NOT_ADMIN = 'Esta cuenta no es del profesor: aquí no puede entrar. Cierra la sesión y usa la cuenta del profesor.';

function signInMessage(error) {
    if (error.code === 'invalid_credentials') return 'Correo o contraseña incorrectos. Revísalos e inténtalo de nuevo.';
    if (error.code === 'user_banned') return 'Esa cuenta está desactivada.';
    if (error.status === 429) return 'Demasiados intentos seguidos. Espera un minuto y vuelve a probar.';
    return toApiError(error).message;
}

/**
 * { id, name, email } del profesor, o null si no hay sesión. Con la sesión de otra cuenta lanza un
 * ApiError «account»: no la cierra, para que la pantalla diga qué pasó y ofrezca hacerlo.
 */
export async function currentProfessor() {
    const { data: { session }, error } = await getClient().auth.getSession();
    if (error && toApiError(error).kind === 'network') throw toApiError(error);
    if (!session) return null;
    const row = await run(getClient().from('admins').select('id, display_name').eq('id', session.user.id).maybeSingle());
    if (!row) throw new ApiError('account', { message: NOT_ADMIN });
    return { id: row.id, name: row.display_name, email: session.user.email };
}

export async function signInProfessor(email, password) {
    const { error } = await getClient().auth.signInWithPassword({ email, password });
    if (error) throw new ApiError(toApiError(error).kind, { message: signInMessage(error), code: error.code, cause: error });
    return currentProfessor();
}

export async function signOutProfessor() {
    try {
        await getClient().auth.signOut({ scope: 'local' });
    } catch { /* sin internet: basta con olvidarla aquí */ }
    forgetSession();
}
