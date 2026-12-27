/* Piezas comunes de las pantallas del panel. */

import { fold } from './admin-filters.js';
import { toApiError } from './supabase-client.js';

export const $ = (selector, root = document) => root.querySelector(selector);

export function el(tag, attributes = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attributes)) {
        if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
        else if (key === 'class') node.className = value;
        else if (value !== false && value !== undefined && value !== null) node.setAttribute(key, value === true ? '' : value);
    }
    node.append(...children);
    return node;
}

const ICONS = {
    insert: 'M13 3v4.5H4.5M7 4.5l-3 3 3 3',
    close: 'M4 4l8 8M12 4l-8 8',
    check: 'M3.5 8.5l3 3 6-7',
};

export function icon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', ICONS[name]);
    svg.append(path);
    return svg;
}

export const plural = (count, one, many = `${one}s`) => `${count} ${Math.abs(count) === 1 ? one : many}`;
export { fold };

/** «message»: un texto, o varios pedazos cuando lleva un enlace. */
export function status(node, message, isError = false) {
    if (message) node.replaceChildren(...[message].flat());
    else node.replaceChildren();
    node.classList.toggle('is-error', isError);
}

/* ---------- Errores ---------- */

let sessionLost = () => {};

/** Qué hacer cuando la sesión del profesor caduca en medio de algo. */
export function onSessionLost(action) {
    sessionLost = action;
}

/** Muestra un error de Supabase con say(mensaje, true). */
export function failed(error, say) {
    const problem = toApiError(error);
    if (problem.kind === 'server' && !problem.code) console.error(error);
    if (problem.kind === 'session') {
        say(problem.message, true);
        sessionLost();
        return;
    }
    say(problem.message, true);
}

/**
 * Ejecuta la acción de un botón una sola vez aunque se pulse varias. Sigue enfocable (por eso no
 * usa «disabled»), para no mandar el foco al principio de la página.
 */
export async function busy(button, say, action) {
    if (button.getAttribute('aria-disabled') === 'true') return;
    button.setAttribute('aria-disabled', 'true');
    try {
        await action();
    } catch (error) {
        failed(error, say);
    } finally {
        button.removeAttribute('aria-disabled');
    }
}

/* ---------- Confirmaciones ---------- */

/** Primer clic pide confirmación en el mismo botón; el segundo ejecuta. */
export function confirmClick(button, question, action) {
    if (button.dataset.armed) {
        disarm(button);
        action();
        return;
    }
    button.dataset.label = button.textContent;
    button.textContent = question;
    button.dataset.armed = setTimeout(() => disarm(button), 3500);
}

function disarm(button) {
    clearTimeout(Number(button.dataset.armed));
    delete button.dataset.armed;
    button.textContent = button.dataset.label;
}

/**
 * Diálogo de confirmación; resuelve true solo si se acepta. Con «type», hay que escribir ese texto
 * para poder aceptar.
 */
export function ask({ title, body, ok, type = '', danger = false }) {
    const dialog = $('#confirm');
    const accept = $('#confirm-ok');
    const input = $('#confirm-input');
    $('#confirm-title').textContent = title;
    $('#confirm-body').replaceChildren(...[body].flat().map((line) => el('p', {}, line)));
    accept.textContent = ok;
    accept.classList.toggle('btn-danger', danger);
    $('#confirm-typed').hidden = !type;
    $('#confirm-expected').textContent = type;
    input.value = '';
    const check = () => { accept.disabled = Boolean(type) && input.value.trim() !== type; };
    input.oninput = check;
    check();
    // Cancelar no es de envío: si lo fuera, Enter en el campo cancelaría
    $('#confirm-cancel').onclick = () => dialog.close('');
    dialog.returnValue = '';
    dialog.showModal();
    (type ? input : accept).focus();
    return new Promise((resolve) => {
        dialog.addEventListener('close', () => resolve(dialog.returnValue === 'ok'), { once: true });
    });
}

/** Coloca un popover junto al botón que lo abre, sin salirse de la ventana. */
export function place(popover, anchor) {
    popover.showPopover();
    const at = anchor.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = popover;
    const below = at.bottom + 4;
    popover.style.left = `${Math.max(8, Math.min(at.right - width, innerWidth - width - 8))}px`;
    popover.style.top = `${below + height > innerHeight - 8 ? Math.max(8, at.top - height - 4) : below}px`;
}

/* ---------- Listas con panel al lado ---------- */

/** Divisor entre la lista y el detalle, con ratón o con las flechas. */
export function bindDivider(split) {
    const divider = $('.divider', split);
    const setWidth = (percent) => {
        const width = Math.round(Math.min(70, Math.max(28, percent)));
        split.style.setProperty('--list-width', `${width}%`);
        divider.setAttribute('aria-valuenow', width);
    };
    divider.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        divider.setPointerCapture(event.pointerId);
        const move = (e) => {
            const box = split.getBoundingClientRect();
            setWidth(((e.clientX - box.left) / box.width) * 100);
        };
        divider.addEventListener('pointermove', move);
        divider.addEventListener('lostpointercapture', () => divider.removeEventListener('pointermove', move), { once: true });
    });
    divider.addEventListener('keydown', (event) => {
        const step = { ArrowLeft: -2, ArrowRight: 2 }[event.key];
        if (!step) return;
        event.preventDefault();
        setWidth(Number(divider.getAttribute('aria-valuenow')) + step);
    });
}

/** Teclado de una lista: flechas para recorrer, Enter para entrar al detalle y Escape para cerrarlo. */
export function bindRows(body, { select, enter, close }) {
    body.addEventListener('keydown', async (event) => {
        const row = event.target.closest('tr');
        if (!row) return;
        const next = { ArrowDown: row.nextElementSibling, ArrowUp: row.previousElementSibling }[event.key];
        if (next !== undefined) {
            event.preventDefault();
            if (!next) return;
            // en pantallas angostas abrir esconde la lista: las flechas solo recorren, y Enter abre
            if (isNarrow()) {
                for (const other of body.children) other.tabIndex = other === next ? 0 : -1;
                next.focus();
            } else if (await select(next.dataset.id)) next.focus({ preventScroll: true });
        } else if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            if (await select(row.dataset.id)) enter();
        } else if (event.key === 'Escape' && await close()) {
            row.focus();
        }
    });
}

export function markSelected(body, id) {
    const rows = [...body.children];
    const chosen = rows.find((row) => row.dataset.id === id) ?? rows[0];
    for (const row of rows) {
        row.setAttribute('aria-selected', String(row.dataset.id === id));
        row.tabIndex = row === chosen ? 0 : -1;
    }
}

/** Lista sola, o con el detalle; en pantallas angostas se ve una cosa o la otra (is-editing). */
export function showSplit(view, { open, editing }) {
    $('.edit-pane', view).hidden = !open;
    $('.divider', view).hidden = !open;
    $('.split', view).classList.toggle('has-selection', open);
    $('.split', view).classList.toggle('is-editing', open && editing);
    view.classList.toggle('is-editing', open && editing);
}

export const isNarrow = () => matchMedia('(max-width: 52rem)').matches;

/**
 * Encabezado pegajoso de un detalle: a quién se está editando y, en pantallas angostas, cómo volver a la lista.
 */
export const detailHead = (backId, title, back) => el('header', { class: 'detail-head' },
    el('button', { type: 'button', class: 'btn back-to-list', id: backId, onclick: back },
        el('span', { 'aria-hidden': 'true' }, '← '), 'Volver a la lista'),
    title);

/* ---------- Fechas («2026-12-23» es un día, no un instante) ---------- */

const LONG = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const SHORT = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', timeZone: 'UTC' });

const utc = (day) => new Date(`${day}T00:00:00Z`);
export const longDay = (day) => LONG.format(utc(day)).replace('.', '');
export const shortDay = (day) => SHORT.format(utc(day)).replace('.', '');

export function addDays(day, count) {
    const date = utc(day);
    date.setUTCDate(date.getUTCDate() + count);
    return date.toISOString().slice(0, 10);
}
