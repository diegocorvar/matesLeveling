/*
 * Lo que hace un botón del Bestiario y de la Tienda: pedir algo al servidor, una cosa a la vez, y decir cómo
 * salió en el aviso breve de la página (#toast) o del diálogo abierto.
 */

import { leaveIfSignedOut } from './auth.js';
import { createNotice } from './notice.js';
import { toApiError } from './supabase-client.js';

let shownIn = null;
const say = createNotice(({ text, failed, brief, shown }) => {
    // lo de atrás de un diálogo no se lee en voz alta: si hay uno abierto con su propio aviso, habla ahí
    if (shown) {
        const place = document.querySelector('dialog[open] .toast') ?? document.querySelector('#toast');
        if (shownIn && shownIn !== place) shownIn.textContent = '';
        shownIn = place;
    }
    if (!shownIn) return;
    if (shownIn.textContent !== text) shownIn.textContent = text;
    shownIn.classList.toggle('is-error', failed);
    shownIn.classList.toggle('is-brief', brief);
    shownIn.classList.toggle('is-shown', shown);
});

export const toast = (message, failed = false) => say(message, { failed });
/** Un vistazo de dos segundos: «Te faltan 25». Repetirlo no los amontona. */
export const glance = (message) => say(message, { brief: true });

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
