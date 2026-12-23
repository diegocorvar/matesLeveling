/*
 * Respuestas por enviar, de una en una y en orden: el servidor decide los puntos según lo que
 * pasó antes con la misma tarjeta. Una respuesta que no llegó conserva su id, así que
 * reintentarla nunca la cuenta dos veces. Sin navegador ni Supabase: se prueba con Node.
 */

const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/** crypto.randomUUID solo existe en https y localhost; al probar por la red local, no. */
export function uuid() {
    if (globalThis.crypto.randomUUID) return crypto.randomUUID();
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
    return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}

/**
 * send(answer) guarda una respuesta y devuelve lo que dijo el servidor. Sin internet se repite
 * una vez sola antes de darse por vencida.
 */
export function createOutbox(send, { retryDelay = 900 } = {}) {
    const pending = [];
    let draining = null;

    async function deliver(answer) {
        try {
            return await send(answer);
        } catch (error) {
            if (error.kind !== 'network') throw error;
            await wait(retryDelay);
            return send(answer);
        }
    }

    async function drain() {
        while (pending.length) {
            const { answer, saved } = pending[0];
            const result = await deliver(answer);
            pending.shift();
            saved(result);
        }
    }

    return {
        get size() {
            return pending.length;
        },
        /** Añade una respuesta con un id nuevo; «saved» recibe el resultado cuando se guarde. */
        add(answer, saved = () => {}) {
            pending.push({ answer: { ...answer, id: uuid() }, saved });
        },
        /** Envía lo pendiente. Se rechaza con el primer fallo; volver a llamarla lo reintenta. */
        flush() {
            draining ??= drain().finally(() => { draining = null; });
            return draining;
        },
    };
}
