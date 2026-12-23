/*
 * Carga de una página del alumno: mientras llega, el contenido queda «ocupado» (styles.css lo
 * pinta como hueco); si falla, se cambia por el aviso con «Reintentar».
 */

import { leaveIfSignedOut } from './auth.js';
import { toApiError } from './supabase-client.js';

const $ = (selector) => document.querySelector(selector);

/** Ejecuta «load» y repite cada vez que se pulse Reintentar. «main» es el contenido. */
export async function loadPage(main, load) {
    main.setAttribute('aria-busy', 'true');
    main.hidden = false;
    $('#load-error').hidden = true;
    try {
        await load();
        main.setAttribute('aria-busy', 'false');
    } catch (error) {
        const problem = toApiError(error);
        await leaveIfSignedOut(problem);
        console.warn(error);
        main.hidden = true;
        $('#load-error').hidden = false;
        $('#load-error-text').textContent = problem.message;
        $('#load-retry').onclick = () => {
            // sin la librería del CDN, solo recargar la vuelve a pedir
            if (globalThis.supabase) loadPage(main, load);
            else location.reload();
        };
        $('#load-retry').focus();
    }
}
