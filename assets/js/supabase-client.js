/*
 * Cliente de Supabase y traducción de sus errores. La librería llega por CDN como global
 * (<script> con versión fija e integrity en cada página, igual que KaTeX).
 */

import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './supabase-config.js';

/** Dónde queda la sesión en este navegador: la del alumno, salvo que la página diga otra. */
let sessionKey = 'matesLeveling.auth';
/** Con mala señal, mejor avisar y dejar reintentar que esperar para siempre. */
const TIMEOUT_MS = 12000;

const MESSAGES = {
    network: 'No se pudo conectar. Revisa tu internet e inténtalo de nuevo.',
    session: 'Tu sesión terminó. Vuelve a entrar.',
    account: 'Esta cuenta no puede entrar. Habla con el profe.',
    server: 'Algo falló al hablar con el servidor. Inténtalo de nuevo.',
    config: 'Falta conectar la app con Supabase: revisa assets/js/supabase-config.js.',
};

/**
 * Error listo para mostrarse. «kind» dice qué hacer: network (reintentar), session o account
 * (volver a la entrada), server o config.
 */
export class ApiError extends Error {
    constructor(kind, { message = MESSAGES[kind], code = null, cause } = {}) {
        super(message, { cause });
        this.kind = kind;
        this.code = code;
    }
}

export function toApiError(error, status = error?.status) {
    if (error instanceof ApiError) return error;
    const text = `${error?.name ?? ''} ${error?.message ?? ''}`;
    const code = error?.code || null;
    const options = { code, cause: error };
    if (status === 0 || /Retryable|Timeout|Abort|failed to fetch|fetch failed|load failed|network/i.test(text)) {
        return new ApiError('network', options);
    }
    if (status === 401 || code === 'PGRST301' || code === 'PGRST303') return new ApiError('session', options);
    // las funciones del alumno lo responden cuando la cuenta está dada de baja
    if (code === '42501') return new ApiError('account', options);
    return new ApiError('server', options);
}

/** El rol escrito dentro de una llave antigua (JWT), o null. */
function roleOf(key) {
    try {
        return JSON.parse(atob(key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role ?? null;
    } catch {
        return null;
    }
}

/** Qué está mal en la configuración, o null si se puede usar. */
export function configProblem(url, key) {
    if (/^sb_secret_/.test(key) || roleOf(key) === 'service_role') {
        return 'Esa llave es secreta y no puede estar en la página: usa la pública y cambia la secreta en Supabase.';
    }
    const filled = URL.canParse(url) && !url.includes('TU-PROYECTO') && !key.startsWith('PEGA-AQUI') && key !== '';
    return filled ? null : MESSAGES.config;
}

const withTimeout = (input, init = {}) => fetch(input, {
    ...init,
    signal: init.signal ?? AbortSignal.timeout?.(TIMEOUT_MS),
});

let client = null;

/** Antes de pedir el cliente. El panel usa la suya, para no cerrar la del alumno ni al revés. */
export function useSessionKey(key) {
    sessionKey = key;
}

/** Se crea al pedirlo: la vista previa de rangos no llega a tocar la sesión. */
export function getClient() {
    if (client) return client;
    const problem = configProblem(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
    if (problem) throw new ApiError('config', { message: problem });
    // sin la librería (CDN caído o sin internet) no hay nada que intentar más que recargar
    if (!globalThis.supabase?.createClient) throw new ApiError('network');
    client = globalThis.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
        auth: {
            storageKey: sessionKey,
            persistSession: true,
            autoRefreshToken: true,
            // no hay enlaces de correo que devuelvan un token en la URL
            detectSessionInUrl: false,
        },
        global: { fetch: withTimeout },
    });
    return client;
}

/** Olvida la sesión en este dispositivo aunque no haya internet para avisar al servidor. */
export function forgetSession() {
    try {
        localStorage.removeItem(sessionKey);
    } catch { /* sin almacenamiento no había sesión guardada */ }
}

/** Ejecuta una consulta de supabase-js: devuelve sus datos o lanza un ApiError. */
export async function run(query) {
    let result;
    try {
        result = await query;
    } catch (error) {
        throw toApiError(error);
    }
    if (result.error) throw toApiError(result.error, result.status ?? result.error.status);
    return result.data;
}
