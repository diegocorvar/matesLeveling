/* Formularios, interruptores y secciones con datos propios, en el detalle de un alumno o de un grupo. */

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

/** Un interruptor. «label» es fijo y aria-checked dice cómo está; el texto a la vista lo repite. */
export const switchButton = ({ label, checked, text, key, onclick }) => el('button', {
    type: 'button', class: 'switch', role: 'switch', 'aria-checked': String(checked), 'data-key': key, 'aria-label': label, onclick,
}, el('span', { class: 'switch-track', 'aria-hidden': 'true' }), el('span', { class: 'switch-text', 'aria-hidden': 'true' }, text));

/**
 * Secciones plegables de un detalle. «prefix» va delante de cada id y «closed» son las cerradas de entrada: se
 * recuerdan al pasar de uno a otro. La función que devuelve recibe build(body, say, rename), que llena la sección y
 * devuelve, si hace falta, cómo refrescarla.
 */
export function createSections(prefix, closed = new Set()) {
    return function section(key, title, build) {
        const id = `${prefix}-${key}`;
        const body = el('div', { class: 'section-body', id });
        const line = statusLine();
        const toggle = el('button', { type: 'button', class: 'section-toggle', 'aria-controls': id }, title);
        const node = el('section', { class: 'section' }, el('h3', { class: 'section-head' }, toggle), body, line.node);
        const paint = () => {
            node.classList.toggle('is-collapsed', closed.has(key));
            toggle.setAttribute('aria-expanded', String(!closed.has(key)));
        };
        toggle.addEventListener('click', () => {
            if (closed.has(key)) closed.delete(key);
            else closed.add(key);
            paint();
        });
        paint();
        const refresh = build(body, (message, isError) => {
            // un solo aviso a la vez: el de la acción anterior ya no aplica
            if (message) node.parentElement?.querySelectorAll('.status').forEach((other) => status(other, ''));
            line.say(message, isError);
        }, (text) => { toggle.textContent = text; });
        return { node, refresh };
    };
}

/**
 * Guarda de uno en uno y en orden, aunque se marquen varias casillas rápido, y vuelve a pintar: si uno falla, su
 * casilla regresa a como está en la base.
 */
export function saver(say, paint = () => {}) {
    let saving = Promise.resolve();
    // «after» repinta solo lo de ese cambio
    return (action, after = paint) => {
        saving = saving.then(action).catch((error) => failed(error, say)).then(after);
        return saving;
    };
}

/**
 * Buscador, filtro y cuántos se ven, para una lista larga. «filters» es { valor: texto }, con «all» como el que no
 * filtra; «extra» va al final de la misma barra. report(vistos, total) dice la cuenta.
 */
export function filterBar({ label, placeholder, filterLabel, filters, onChange }, ...extra) {
    const input = el('input', { type: 'search', placeholder, autocomplete: 'off', 'aria-label': label });
    const choice = select(filters, { 'aria-label': filterLabel }, 'all');
    const count = el('p', { class: 'count', role: 'status' });
    input.addEventListener('input', onChange);
    choice.addEventListener('change', onChange);
    return {
        node: el('div', { class: 'filter-bar' }, input, choice, count, ...extra),
        query: () => input.value,
        filter: () => choice.value,
        active: () => Boolean(input.value.trim()) || choice.value !== 'all',
        reset() {
            input.value = '';
            choice.value = 'all';
        },
        focus: () => input.focus(),
        report(shown, total) {
            const text = `Mostrando ${shown} de ${total}`;
            // repetir el mismo texto se volvería a leer en voz alta
            if (count.textContent !== text) count.textContent = text;
        },
    };
}

/** Cómo puede estar un tema en un grupo, con lo que se guarda en cada caso. */
const TOPIC_STATES = [[null, 'none'], [false, 'hidden'], [true, 'on']];

/**
 * Un tema en un grupo, con sus tres estados a la vista: no hay casilla que, al volver a marcarla, enseñe lo que estaba
 * oculto. state: null = sin asignar, false = oculto, true = habilitado. «waiting»: el tema está oculto en «Clases», así
 * que habilitado solo significa que ya puede salir cuando se encienda allá. save(state) recibe cómo debe quedar.
 */
export function assignRow({ name, key, label, note = [], state, waiting = false, save }) {
    const words = ['Sin asignar', 'Oculto', waiting ? 'En espera' : 'Habilitado'];
    return el('li', { class: 'assign-topic' },
        el('div', { class: 'line-main' }, el('span', { class: 'assign-title' }, name),
            ...(note.length ? [el('span', { class: `assign-note${waiting && state !== null ? ' is-warning' : ''}` }, ...note)] : [])),
        el('fieldset', { class: `segmented${waiting ? ' is-waiting' : ''}` }, el('legend', { class: 'sr-only' }, label),
            ...TOPIC_STATES.map(([value, kind], i) => el('label', {},
                el('input', {
                    type: 'radio', name: `assign-${key}`, value: kind, checked: state === value, 'data-key': `assign-${key}-${kind}`,
                    onchange: () => save(value),
                }),
                el('span', {}, words[i])))));
}

/** Qué se dice al cambiar un tema en un grupo, sin prometer que se ve si está oculto en «Clases». */
export function topicSaid(title, code, state, topicHidden) {
    if (state === null) return `«${title}» ya no es de ${code}.`;
    if (!topicHidden) return `«${title}» quedó ${state ? 'habilitado' : 'asignado, pero oculto'} para ${code}.`;
    return state ? `«${title}»: asignado a ${code}, pero oculto en Clases. Nadie lo ve todavía.`
        : `«${title}» quedó asignado, pero oculto para ${code}. También está oculto en Clases.`;
}

/** Vuelve a pintar «root» sin perder el foco: data-key dice qué control lo tenía. */
export function repaint(root, ...children) {
    const active = root.contains(document.activeElement) ? document.activeElement : null;
    const key = active?.closest('[data-key]')?.dataset.key;
    root.replaceChildren(...children);
    if (key && !active.isConnected) root.querySelector(`[data-key="${key}"]:not(:disabled)`)?.focus({ preventScroll: true });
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
