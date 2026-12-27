/*
 * Lo que hace un botón del Bestiario y de la Tienda: pedir algo al servidor, una cosa a la vez, y decir cómo
 * salió en el aviso breve de la página (#toast).
 */

import { leaveIfSignedOut } from './auth.js';
import { toApiError } from './supabase-client.js';

let toastTimer = null;
export function toast(message, failed = false) {
    const element = document.querySelector('#toast');
    clearTimeout(toastTimer);
    element.textContent = message;
    element.classList.toggle('is-error', failed);
    toastTimer = setTimeout(() => { element.textContent = ''; }, 6000);
}

/** Una acción a la vez: un doble toque no gasta ni evoluciona dos veces. */
let working = false;

/** Ejecuta una acción del servidor con el botón ocupado. Si falla, lo dice; onFail recibe el error. */
export async function act(button, action, onFail = null) {
    if (working) return;
    working = true;
    button.setAttribute('aria-disabled', 'true');
    try {
        await action();
    } catch (error) {
        const problem = toApiError(error);
        await leaveIfSignedOut(problem);
        console.warn(error);
        toast(problem.message, true);
        await onFail?.(problem);
    } finally {
        working = false;
        button.removeAttribute('aria-disabled');
    }
}
