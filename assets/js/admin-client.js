/* Lo común a las dos API del panel: errores explicados al profesor, listas largas y envíos repetidos. */

import { ApiError, getClient, run, toApiError } from './supabase-client.js';
import { uuid } from './outbox.js';

export const db = () => getClient();

const BY_CODE = {
    23503: 'No se puede borrar: ya tiene historial. Archívalo.',
    23505: 'Ya existe uno igual.',
    23514: 'La base de datos no aceptó esos valores. Revísalos.',
    '22P02': 'Hay un dato con un formato que no se puede guardar.',
    22003: 'Hay un número demasiado grande.',
    22001: 'Hay un texto demasiado largo.',
    42501: 'Esta sesión no tiene permiso. Entra con la cuenta del profesor.',
    PGRST116: 'Eso ya no existe. Recarga la página.',
};
/** Así empiezan los avisos propios de PostgreSQL, en inglés; los de nuestras funciones van en español. */
const NATIVE = /^(new row|null value|duplicate key|update or delete|insert or update|invalid input|value |numeric|smallint|integer|permission denied|JSON|Cannot coerce)/i;

/** El mismo error con un mensaje para el profesor. */
export function adminError(error) {
    const problem = toApiError(error);
    if (['network', 'session', 'config'].includes(problem.kind)) return problem;
    const said = problem.cause?.message ?? '';
    const ours = ['23514', '22023', '42501'].includes(problem.code) && said && !NATIVE.test(said);
    return new ApiError('server', {
        code: problem.code,
        cause: problem.cause ?? problem,
        message: ours ? said : BY_CODE[problem.code] ?? problem.message,
    });
}

export async function query(request) {
    try {
        return await run(request);
    } catch (error) {
        throw adminError(error);
    }
}

export const rpc = (name, args) => query(db().rpc(name, args));

const PAGE = 500;

/** Todas las filas: la API corta las listas largas (1000 por defecto). «request» debe venir ordenada. */
export async function all(request) {
    const rows = [];
    for (;;) {
        const page = await query(request().range(rows.length, rows.length + PAGE - 1));
        rows.push(...page);
        if (page.length < PAGE) return rows;
    }
}

/**
 * Id de un envío que no debe contarse dos veces. Repetir lo mismo después de un fallo usa el
 * mismo id, por si la primera vez sí llegó; con otros datos, o tras confirmarse, es uno nuevo.
 */
export function createAttempt() {
    let last = null;
    return {
        id(data) {
            const key = JSON.stringify(data);
            if (last?.key !== key) last = { key, id: uuid() };
            return last.id;
        },
        done() {
            last = null;
        },
    };
}
