/* Navegación y vistas del creador: «Mazos», «Agregar» y «Explorar». */

import { load, save, syncSrs, createTemplate, newId, newSrs, examples } from './storage.js';
import {
    SEPARATOR, addDeck, deckNames, deckRows, isInDeck, normalizeName, removeDeck, renameDeck,
} from './decks.js';
import { confirmClick, createEditor, el } from './editor.js';

const $ = (selector) => document.querySelector(selector);
const TABS = ['mazos', 'agregar', 'explorar'];
const SAVE_FAILED = 'No se pudo guardar en este navegador.';

const { data, warning } = load();

let tab = 'mazos';

/** Aplica un cambio y lo guarda; si no se puede guardar, lo deshace. */
function commit(mutate) {
    syncSrs(data);
    const backup = structuredClone(data);
    mutate();
    if (save(data)) return true;
    Object.assign(data, backup);
    return false;
}

const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

function status(node, message, isError = false) {
    node.textContent = message;
    node.classList.toggle('is-error', isError);
}

/** Diálogo de confirmación; resuelve true solo si se acepta. */
function ask({ title, body, ok }) {
    const dialog = $('#confirm');
    $('#confirm-title').textContent = title;
    $('#confirm-body').textContent = body;
    $('#confirm-ok').textContent = ok;
    dialog.returnValue = '';
    dialog.showModal();
    return new Promise((resolve) => {
        dialog.addEventListener('close', () => resolve(dialog.returnValue === 'ok'), { once: true });
    });
}

/** Coloca un popover junto al botón que lo abre, sin salirse de la ventana. */
function place(popover, anchor) {
    popover.showPopover();
    const at = anchor.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = popover;
    const below = at.bottom + 4;
    popover.style.left = `${Math.max(8, Math.min(at.right - width, innerWidth - width - 8))}px`;
    popover.style.top = `${below + height > innerHeight - 8 ? Math.max(8, at.top - height - 4) : below}px`;
}

/* ================= Mazos ================= */

const collapsed = new Set();
let renaming = null;
let menuDeck = null;

function renderDeckTable() {
    const rows = deckRows(data, collapsed);
    $('#deck-rows').replaceChildren(...rows.map(deckRow));
    const input = $('#deck-rows .rename input');
    if (input) {
        input.focus();
        input.select();
    }
}

const count = (value, kind) => el('td', { class: `num ${value ? `count-${kind}` : 'zero'}` }, String(value));

function deckRow(deck) {
    const folded = collapsed.has(deck.path);
    const twisty = deck.hasChildren
        ? el('button', {
            type: 'button',
            class: 'twisty',
            'aria-expanded': String(!folded),
            'aria-label': `${folded ? 'Expandir' : 'Colapsar'} ${deck.path}`,
            onclick: () => {
                if (folded) collapsed.delete(deck.path);
                else collapsed.add(deck.path);
                renderDeckTable();
                $(`#deck-rows [data-path="${CSS.escape(deck.path)}"] .twisty`)?.focus();
            },
        }, folded ? '+' : '−')
        : el('span', { class: 'twisty' });

    const label = renaming === deck.path
        ? renameForm(deck.path)
        : el('button', { type: 'button', class: 'deck-name', title: deck.path, onclick: () => openDeck(deck.path) }, deck.name);

    return el('tr', {
        'data-path': deck.path,
        onclick: (event) => { if (!event.target.closest('button, form')) openDeck(deck.path); },
    },
    el('td', { class: 'deck-cell', style: `--depth: ${deck.depth}` }, el('div', {}, twisty, label)),
    count(deck.total, 'total'),
    count(deck.dynamic, 'dynamic'),
    count(deck.static, 'static'),
    el('td', { class: 'menu-cell' }, el('button', {
        type: 'button',
        class: 'btn btn-icon row-menu',
        popovertarget: 'deck-menu',
        popovertargetaction: 'show',
        'aria-label': `Opciones de ${deck.path}`,
        onclick: (event) => {
            event.preventDefault();
            menuDeck = deck.path;
            place($('#deck-menu'), event.currentTarget);
            $('#deck-menu button').focus();
        },
    }, '⋯')));
}

function renameForm(path) {
    const cancel = () => {
        renaming = null;
        renderDeckTable();
    };
    return el('form', {
        class: 'rename',
        onsubmit: (event) => {
            event.preventDefault();
            applyRename(path, normalizeName(event.target.elements.deck.value));
        },
        onkeydown: (event) => { if (event.key === 'Escape') cancel(); },
    },
    el('input', { type: 'text', name: 'deck', value: path, maxlength: 80, autocomplete: 'off', 'aria-label': `Nuevo nombre de ${path}` }),
    el('button', { type: 'submit', class: 'btn btn-solid' }, 'Guardar'),
    el('button', { type: 'button', class: 'btn', onclick: cancel }, 'Cancelar'));
}

function applyRename(from, name) {
    const message = $('#deck-status');
    if (!name || name === from) {
        renaming = null;
        renderDeckTable();
        return;
    }
    let result;
    const saved = commit(() => { result = renameDeck(data, from, name); });
    if (!saved) return status(message, SAVE_FAILED, true);
    if (result.error) return status(message, result.error, true);

    renaming = null;
    for (const editor of Object.values(editors)) editor.deckMoved(from, result.path);
    if (browse.filter && isInDeck(browse.filter, from)) browse.filter = result.path + browse.filter.slice(from.length);
    for (const path of [...collapsed]) {
        if (!isInDeck(path, from)) continue;
        collapsed.delete(path);
        collapsed.add(result.path + path.slice(from.length));
    }
    status(message, `Mazo renombrado a «${result.path}».`);
    refresh();
}

async function deleteDeck(path) {
    const cards = data.templates.filter((t) => isInDeck(t.deck, path)).length;
    const children = deckNames(data).filter((name) => name.startsWith(path + SEPARATOR)).length;
    const parts = [plural(cards, 'tarjeta')];
    if (children) parts.push(plural(children, 'sub-mazo'));
    const ok = await ask({
        title: `Eliminar «${path}»`,
        body: cards || children
            ? `También se eliminarán ${parts.join(' y ')}. No se puede deshacer.`
            : 'El mazo está vacío.',
        ok: 'Eliminar mazo',
    });
    if (!ok) return;

    const openedCard = data.templates.find((t) => t.id === editors.browse.id);
    if (!commit(() => removeDeck(data, path))) return status($('#deck-status'), SAVE_FAILED, true);
    for (const editor of Object.values(editors)) editor.deckMoved(path, null);
    if (browse.filter && isInDeck(browse.filter, path)) browse.filter = null;
    if (openedCard && isInDeck(openedCard.deck, path)) closeCard();
    status($('#deck-status'), `Mazo «${path}» eliminado.`);
    refresh();
}

async function openDeck(path) {
    const opened = data.templates.find((t) => t.id === editors.browse.id);
    if (opened && !isInDeck(opened.deck, path)) {
        if (!await discardChanges()) return;
        closeCard();
    }
    browse.filter = path;
    browse.query = '';
    browse.editing = false;
    $('#search').value = '';
    if (!editors.add.dirty) editors.add.setDeck(path);
    go('explorar');
}

function addInDeck(path) {
    editors.add.setDeck(path);
    go('agregar');
    editors.add.focus();
}

$('#deck-menu').addEventListener('click', (event) => {
    const action = event.target.dataset.action;
    if (!action) return;
    $('#deck-menu').hidePopover();
    if (action === 'add') addInDeck(menuDeck);
    if (action === 'delete') deleteDeck(menuDeck);
    if (action === 'rename') {
        renaming = menuDeck;
        renderDeckTable();
    }
});

function toggleNewDeck(show) {
    $('#new-deck-form').hidden = !show;
    $('#new-deck-btn').hidden = show;
    $('#new-deck-name').value = '';
    (show ? $('#new-deck-name') : $('#new-deck-btn')).focus();
}

$('#new-deck-btn').addEventListener('click', () => toggleNewDeck(true));
$('#new-deck-cancel').addEventListener('click', () => toggleNewDeck(false));
$('#new-deck-form').addEventListener('keydown', (event) => { if (event.key === 'Escape') toggleNewDeck(false); });
$('#new-deck-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const name = normalizeName($('#new-deck-name').value);
    if (!name) return;
    let result;
    if (!commit(() => { result = addDeck(data, name); })) return status($('#deck-status'), SAVE_FAILED, true);
    // un sub-mazo recién creado no debe quedar escondido
    result.path.split(SEPARATOR).forEach((_, i, parts) => collapsed.delete(parts.slice(0, i).join(SEPARATOR)));
    toggleNewDeck(false);
    status($('#deck-status'), result.existed ? `El mazo «${result.path}» ya existía.` : `Mazo «${result.path}» creado.`);
    refresh();
});

/* ================= Explorar ================= */

const browse = { filter: null, query: '', editing: false };

const fold = (text) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const oneLine = (text) => text.replace(/(?<!\\)\$/g, '').replace(/\s+/g, ' ').trim();

function visibleCards() {
    const words = fold(browse.query).split(/\s+/).filter(Boolean);
    return data.templates
        .filter((t) => !browse.filter || isInDeck(t.deck, browse.filter))
        .filter((t) => {
            const haystack = fold([t.front, t.back, t.deck, ...(t.tags ?? []).map((tag) => `#${tag}`)].join(' '));
            return words.every((word) => haystack.includes(word));
        })
        .reverse()
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

function renderBrowse() {
    const cards = visibleCards();
    const selected = editors.browse.id;
    const tabStop = cards.some((t) => t.id === selected) ? selected : cards[0]?.id;

    $('#card-rows').replaceChildren(...cards.map((card) => el('tr', {
        'data-id': card.id,
        tabindex: card.id === tabStop ? 0 : -1,
        'aria-selected': String(card.id === selected),
        onclick: () => selectCard(card.id),
    },
    el('td', { class: 'col-front', title: oneLine(card.front) }, oneLine(card.front)),
    el('td', { class: 'col-deck', title: card.deck }, card.deck),
    el('td', { class: 'col-type' }, card.type === 'static' ? 'Estática' : 'Dinámica'),
    el('td', { class: 'col-mode' }, card.type === 'static' || card.backMode === 'manual' ? 'Manual' : 'Auto'))));

    const scope = browse.filter
        ? data.templates.filter((t) => isInDeck(t.deck, browse.filter)).length
        : data.templates.length;
    $('#card-count').textContent = browse.query.trim() ? `${cards.length} de ${scope}` : plural(scope, 'tarjeta');

    renderCrumbs();
    renderFilter();
    renderEmpty(cards, scope);
    renderSplit();
}

function renderCrumbs() {
    const crumbs = $('#crumbs');
    crumbs.hidden = !browse.filter;
    if (!browse.filter) return;
    crumbs.replaceChildren(
        el('a', { href: '#mazos' }, '← Mazos'),
        el('span', { 'aria-hidden': 'true' }, '/'),
        el('strong', {}, browse.filter.split(SEPARATOR).join(' / ')));
}

function renderFilter() {
    $('#deck-filter').replaceChildren(
        el('option', { value: '' }, 'Todos los mazos'),
        ...deckNames(data).map((name) => el('option', { value: name, selected: name === browse.filter }, name)));
}

function renderEmpty(cards, scope) {
    const empty = $('#list-empty');
    empty.hidden = cards.length > 0;
    $('.card-table').hidden = cards.length === 0;
    if (cards.length) return;

    if (browse.query.trim() && scope) {
        empty.replaceChildren(el('p', {}, `Nada coincide con «${browse.query.trim()}».`));
        return;
    }
    const actions = [el('button', {
        type: 'button', class: 'btn btn-solid',
        onclick: () => (browse.filter ? addInDeck(browse.filter) : go('agregar')),
    }, browse.filter ? 'Agregar tarjeta aquí' : 'Agregar tarjeta')];
    if (!data.templates.length) {
        actions.push(el('button', { type: 'button', class: 'btn btn-quiet', onclick: loadExamples }, 'Cargar ejemplos'));
    }
    empty.replaceChildren(
        el('p', {}, browse.filter ? 'Este mazo no tiene tarjetas.' : 'Todavía no hay tarjetas.'),
        el('div', {}, ...actions));
}

/** Sin selección la tabla ocupa todo el ancho; en móvil se ve la lista o el editor. */
function renderSplit() {
    const open = editors.browse.id !== null;
    $('#edit-pane').hidden = !open;
    $('#divider').hidden = !open;
    $('#split').classList.toggle('has-selection', open);
    $('#split').classList.toggle('is-editing', open && browse.editing);
    $('[data-view="explorar"]').classList.toggle('is-editing', open && browse.editing);
}

function markSelected(id) {
    for (const row of $('#card-rows').children) {
        row.setAttribute('aria-selected', String(row.dataset.id === id));
        row.tabIndex = row.dataset.id === id ? 0 : -1;
    }
}

async function discardChanges() {
    if (!editors.browse.id || !editors.browse.dirty) return true;
    return ask({
        title: 'Hay cambios sin guardar',
        body: 'Si continúas, se pierden los cambios de la tarjeta abierta.',
        ok: 'Descartar cambios',
    });
}

async function selectCard(id) {
    if (editors.browse.id !== id) {
        if (!await discardChanges()) return false;
        const card = data.templates.find((t) => t.id === id);
        if (!card) return false;
        editors.browse.open(card);
    }
    browse.editing = true;
    markSelected(id);
    renderSplit();
    $(`#card-rows [data-id="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'nearest' });
    return true;
}

function closeCard() {
    editors.browse.close();
    browse.editing = false;
    markSelected(null);
    const first = $('#card-rows tr');
    if (first) first.tabIndex = 0;
    renderSplit();
}

async function duplicateCard() {
    const source = data.templates.find((t) => t.id === editors.browse.id);
    if (!source || !await discardChanges()) return;
    const copy = createTemplate({ ...source, id: newId(), createdAt: new Date().toISOString(), srs: newSrs() });
    if (!commit(() => data.templates.push(copy))) return editors.browse.say(SAVE_FAILED, true);
    editors.browse.open(copy);
    browse.editing = true;
    refresh();
    markSelected(copy.id);
    editors.browse.say('Copia creada. Estás editando el duplicado.');
}

function deleteCard() {
    const id = editors.browse.id;
    const list = visibleCards();
    const index = list.findIndex((t) => t.id === id);
    const neighbor = list[index + 1] ?? list[index - 1];
    if (!commit(() => { data.templates = data.templates.filter((t) => t.id !== id); })) {
        return editors.browse.say(SAVE_FAILED, true);
    }
    // en escritorio se pasa a la siguiente tarjeta; en móvil se vuelve a la lista
    const stay = neighbor && !matchMedia('(max-width: 52rem)').matches;
    if (stay) editors.browse.open(neighbor);
    else {
        editors.browse.close();
        browse.editing = false;
    }
    refresh();
    if (stay) editors.browse.say('Tarjeta eliminada.');
}

$('#search').addEventListener('input', (event) => {
    browse.query = event.target.value;
    renderBrowse();
});

$('#deck-filter').addEventListener('change', async (event) => {
    const filter = event.target.value || null;
    const opened = data.templates.find((t) => t.id === editors.browse.id);
    if (opened && filter && !isInDeck(opened.deck, filter)) {
        if (!await discardChanges()) return renderFilter();
        closeCard();
    }
    browse.filter = filter;
    renderBrowse();
});

$('#card-rows').addEventListener('keydown', async (event) => {
    const row = event.target.closest('tr');
    if (!row) return;
    const next = { ArrowDown: row.nextElementSibling, ArrowUp: row.previousElementSibling }[event.key];
    if (next !== undefined) {
        event.preventDefault();
        if (next && await selectCard(next.dataset.id)) {
            // con el panel encima (móvil) no tiene sentido mover el foco a la lista
            next.focus({ preventScroll: true });
        }
    } else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        if (await selectCard(row.dataset.id)) editors.browse.focus();
    } else if (event.key === 'Escape' && editors.browse.id && await discardChanges()) {
        closeCard();
        row.focus();
    }
});

$('#back-to-list').addEventListener('click', () => {
    browse.editing = false;
    renderBrowse();
    $('#card-rows [tabindex="0"]')?.focus();
});

/* Divisor redimensionable */
function setListWidth(percent) {
    const width = Math.round(Math.min(70, Math.max(28, percent)));
    $('#split').style.setProperty('--list-width', `${width}%`);
    $('#divider').setAttribute('aria-valuenow', width);
}

$('#divider').addEventListener('pointerdown', (event) => {
    event.preventDefault();
    const divider = event.currentTarget;
    divider.setPointerCapture(event.pointerId);
    const move = (e) => {
        const box = $('#split').getBoundingClientRect();
        setListWidth(((e.clientX - box.left) / box.width) * 100);
    };
    divider.addEventListener('pointermove', move);
    divider.addEventListener('lostpointercapture', () => divider.removeEventListener('pointermove', move), { once: true });
});
$('#divider').addEventListener('keydown', (event) => {
    const step = { ArrowLeft: -2, ArrowRight: 2 }[event.key];
    if (!step) return;
    event.preventDefault();
    setListWidth(Number(event.currentTarget.getAttribute('aria-valuenow')) + step);
});

/* ================= Ejemplos, navegación y arranque ================= */

function loadExamples() {
    const existing = new Set(data.templates.map((t) => t.id));
    const added = examples().filter((t) => !existing.has(t.id));
    const saved = commit(() => {
        for (const template of added) {
            addDeck(data, template.deck);
            data.templates.push(template);
        }
    });
    const message = saved ? `${plural(added.length, 'ejemplo cargado', 'ejemplos cargados')}.` : SAVE_FAILED;
    refresh();
    if (tab === 'agregar') editors.add.say(message, !saved);
    else status($('#deck-status'), message, !saved);
}

/** Vuelve a pintar lo que depende de los datos guardados. */
function refresh() {
    for (const editor of Object.values(editors)) editor.renderDecks();
    document.querySelectorAll('[data-examples]').forEach((button) => { button.hidden = data.templates.length > 0; });
    if (tab === 'mazos') renderDeckTable();
    if (tab === 'explorar') renderBrowse();
}

function route() {
    const hash = location.hash.slice(1);
    tab = TABS.includes(hash) ? hash : 'mazos';
    document.querySelectorAll('[data-view]').forEach((view) => { view.hidden = view.dataset.view !== tab; });
    document.querySelectorAll('[data-tab]').forEach((link) => {
        if (link.dataset.tab === tab) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
    });
    renaming = null;
    status($('#deck-status'), tab === 'mazos' ? $('#deck-status').textContent : '');
    document.querySelectorAll('[popover]:popover-open').forEach((popover) => popover.hidePopover());
    refresh();
}

function go(next) {
    if (location.hash === `#${next}`) route();
    else {
        location.hash = next;
        route();
    }
}

const editors = {
    add: createEditor($('#add-editor'), { kind: 'add', data, commit, onSaved: refresh }),
    browse: createEditor($('#browse-editor'), { kind: 'browse', data, commit, onSaved: refresh }),
};

editors.add.buttons.examples.addEventListener('click', loadExamples);
$('#deck-examples').addEventListener('click', loadExamples);
editors.browse.buttons.duplicate.addEventListener('click', duplicateCard);
editors.browse.buttons.remove.addEventListener('click', (event) => {
    confirmClick(event.currentTarget, '¿Seguro? Eliminar', deleteCard);
});

document.querySelectorAll('[popovertarget="syntax-help"]').forEach((button) => {
    button.addEventListener('click', (event) => {
        event.preventDefault();
        const help = $('#syntax-help');
        if (help.matches(':popover-open')) help.hidePopover();
        else place(help, button);
    });
});

document.addEventListener('keydown', (event) => {
    if (!(event.ctrlKey || event.metaKey) || event.key !== 'Enter' || $('#confirm').open) return;
    if (tab === 'agregar') editors.add.save();
    if (tab === 'explorar' && editors.browse.id) editors.browse.save();
});

window.addEventListener('beforeunload', (event) => {
    if (editors.add.dirty || (editors.browse.id && editors.browse.dirty)) event.preventDefault();
});
window.addEventListener('hashchange', () => {
    const next = TABS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'mazos';
    if (next !== tab) route();
});

function showBanner(text) {
    $('#banner').textContent = text;
    $('#banner').hidden = false;
}

route();
if (!globalThis.math || !globalThis.katex) {
    showBanner('No se pudieron cargar KaTeX y math.js. Revisa tu conexión a internet y recarga.');
    document.querySelectorAll('button').forEach((button) => { button.disabled = true; });
} else if (warning) {
    showBanner(warning);
}
