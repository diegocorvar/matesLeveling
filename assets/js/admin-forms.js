/* Formularios y secciones con datos propios, en el detalle de un alumno. */

import { busy, el, failed, status, $ } from './admin-ui.js';

/** Etiqueta arriba y control abajo. */
export function field(label, control, { hint, wide = false } = {}) {
    return el('label', { class: `field${wide ? ' is-wide' : ''}` }, el('span', {}, label), control,
        ...(hint ? [hint instanceof Node ? hint : el('small', {}, hint)] : []));
}

export const select = (options, attributes = {}, value = null) => el('select', attributes,
    ...Object.entries(options).map(([key, label]) => el('option', { value: key, selected: key === value }, label)));

/** Una línea de aviso propia de cada sección. */
export function statusLine() {
    const node = el('p', { class: 'status', role: 'status' });
    return { node, say: (message, isError) => status(node, message, isError) };
}

export function onSubmit(form, say, action) {
    form.addEventListener('submit', (event) => {
        event.preventDefault();
        say('');
        busy($('button[type=submit]', form), say, action);
    });
}

/**
 * Carga los datos de una sección y los pinta. Si falla, lo dice con un «Reintentar». Conserva el
 * foco: el botón que se acaba de pulsar suele volver a dibujarse (data-key lo identifica).
 */
export function loader(body, load, paint) {
    let turn = 0;
    const failure = el('div', { class: 'load-failed', hidden: true });
    const loading = el('p', { class: 'auto-note' }, 'Cargando…');
    body.append(loading, failure);
    async function refresh() {
        const mine = ++turn;
        try {
            const data = await load();
            if (mine !== turn) return;
            const active = body.contains(document.activeElement) ? document.activeElement : null;
            const key = active?.closest('[data-key]')?.dataset.key;
            loading.hidden = true;
            failure.hidden = true;
            paint(data);
            if (active && !active.isConnected) {
                const again = key && body.querySelector(`[data-key="${key}"]`);
                (again || body.parentElement.querySelector('.section-toggle')).focus({ preventScroll: true });
            }
        } catch (error) {
            if (mine !== turn) return;
            const message = el('p', {});
            failed(error, (text) => { message.textContent = text; });
            loading.hidden = true;
            failure.hidden = false;
            failure.replaceChildren(message, el('button', { type: 'button', class: 'btn btn-solid', onclick: refresh }, 'Reintentar'));
        }
    }
    refresh();
    return refresh;
}
