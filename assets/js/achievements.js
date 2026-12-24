/* «Logros»: el álbum de sellos. Solo lectura; quién los desbloquea es el servidor. */

import { requireStudentSession } from './auth.js';
import { getAchievements } from './student-api.js';
import { loadPage } from './load-state.js';
import { RARITIES, badgeSvg, unlockedDay } from './achievement-emblems.js';

const $ = (selector) => document.querySelector(selector);

const FILTERS = {
    all: () => true,
    unlocked: (row) => Boolean(row.unlocked_at),
    locked: (row) => !row.unlocked_at,
};
const NONE = { unlocked: 'Aún no hay ninguno obtenido.', locked: '¡Los tienes todos!' };

let rows = [];
let filter = 'all';

function create(tag, className = '', text = '') {
    const element = document.createElement(tag);
    if (className) element.className = className;
    element.textContent = text;
    return element;
}

function badge(row) {
    const unlocked = Boolean(row.unlocked_at);
    // un secreto pendiente llega del servidor sin nombre, condición ni dibujo
    const secret = !row.title;
    const item = create('li', `badge rarity-${row.rarity ?? 'common'}${unlocked ? ' is-unlocked' : ''}`);
    item.innerHTML = badgeSvg(row, unlocked);

    const body = create('div', 'badge-body');
    body.append(
        create('h3', '', secret ? '??? · Logro secreto' : row.title),
        create('p', 'badge-text', secret ? 'Se revela al descubrirlo.' : row.description),
    );
    const meta = create('p', 'badge-meta');
    if (row.rarity) meta.append(create('span', 'badge-rarity', RARITIES[row.rarity]));
    if (unlocked) {
        const when = create('time', '', unlockedDay(row.unlocked_at));
        when.dateTime = row.unlocked_at;
        meta.append(create('span', 'sr-only', 'Obtenido el '), when);
    } else {
        meta.append(create('span', '', 'Pendiente'));
    }
    body.append(meta);
    item.append(body);
    return item;
}

/** Una lista por categoría, en el orden del catálogo, con cuántos lleva de cada una. */
function renderGroups() {
    const groups = new Map();
    for (const row of rows) {
        if (!groups.has(row.category_key)) groups.set(row.category_key, []);
        groups.get(row.category_key).push(row);
    }
    let shown = 0;
    $('#album-groups').replaceChildren(...[...groups].flatMap(([key, all]) => {
        const visible = all.filter(FILTERS[filter]);
        if (!visible.length) return [];
        shown += visible.length;
        const section = create('section', 'album-group');
        const title = create('h2', '', all[0].category_title);
        title.id = `group-${key}`;
        section.setAttribute('aria-labelledby', title.id);
        const head = create('div', 'group-head');
        head.append(title, create('p', '', `${all.filter(FILTERS.unlocked).length} de ${all.length}`));
        const list = create('ul', 'badge-list');
        list.append(...visible.map(badge));
        section.append(head, list);
        return [section];
    }));
    $('#album-none').hidden = shown > 0;
    $('#album-none').textContent = NONE[filter] ?? '';
    return shown;
}

function render() {
    const unlocked = rows.filter(FILTERS.unlocked).length;
    $('#album-unlocked').textContent = unlocked;
    $('#album-total').textContent = rows.length;
    const bar = $('#album-bar');
    bar.setAttribute('aria-valuemax', rows.length);
    bar.setAttribute('aria-valuenow', unlocked);
    bar.setAttribute('aria-valuetext', `${unlocked} de ${rows.length}`);
    bar.style.setProperty('--done', rows.length ? unlocked / rows.length : 0);
    $('#album-start').hidden = unlocked > 0;
    renderGroups();
}

$('.album-filter').addEventListener('click', (event) => {
    const button = event.target.closest('[data-filter]');
    if (!button || button.dataset.filter === filter) return;
    filter = button.dataset.filter;
    for (const other of document.querySelectorAll('[data-filter]')) other.setAttribute('aria-pressed', other === button);
    const shown = renderGroups();
    $('#album-status').textContent = shown ? `${shown} ${shown === 1 ? 'logro' : 'logros'}` : NONE[filter] ?? '';
});

async function load() {
    await requireStudentSession();
    rows = await getAchievements();
    render();
}

window.addEventListener('pageshow', (event) => { if (event.persisted) location.reload(); });

loadPage($('#album'), load);
