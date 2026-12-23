/* «Mazos», «Agregar» y «Explorar»: el contenido que se asigna a los alumnos. */

import {
    archiveCard, archiveDeck, countStudiedInDecks, createDecks, deleteCard, deleteDecks, getContent, isCardStudied,
    moveDeck, saveCard,
} from './admin-api.js';
import {
    $, ask, bindDivider, bindRows, busy, el, fold, isNarrow, markSelected, place, plural, showSplit, status,
} from './admin-ui.js';
import { SEPARATOR, deckRows, deckTree, findPath, isCardArchived, normalizeName, planMove, subtree } from './decks.js';
import { createEditor } from './editor.js';
import { createTemplate, examples } from './templates.js';

/** Todo el contenido, con lo archivado. «tree» y «byId» se rehacen al cambiar los mazos. */
export const content = { decks: [], cards: [], tree: [], byId: new Map() };

let navigate = () => {};
let shownTab = 'mazos';
const isDeckView = (tab) => ['mazos', 'agregar', 'explorar'].includes(tab);

function setDecks(rows) {
    content.decks = rows;
    content.tree = deckTree(rows);
    content.byId = new Map(content.tree.map((deck) => [deck.id, deck]));
}

const replaceDeck = (row) => setDecks(content.decks.map((deck) => (deck.id === row.id ? row : deck)));
const pathOf = (id) => content.byId.get(id)?.path ?? '';
const archivedCard = (card) => isCardArchived(card, content.byId);

export async function loadContent() {
    const { decks, cards } = await getContent();
    setDecks(decks);
    content.cards = cards;
}

/* ================= Mazos ================= */

const collapsed = new Set();
let renaming = null;
let menuDeck = null;
const sayDecks = (message, isError) => status($('#deck-status'), message, isError);

function renderDeckTable() {
    const showArchived = $('#show-archived').checked;
    const rows = deckRows(content.tree, content.cards, { collapsed, showArchived });
    $('#deck-rows').replaceChildren(...rows.map(deckRow));
    $('.deck-table').hidden = !rows.length;
    $('#decks-empty').hidden = rows.length > 0;
    $('#show-archived').closest('label').hidden = !content.tree.some((deck) => deck.archived);
    const input = $('#deck-rows .rename input');
    if (input) {
        input.focus();
        input.select();
    }
}

const count = (value, kind) => el('td', { class: `num ${value ? `count-${kind}` : 'zero'}` }, String(value));

function deckRow(deck) {
    const folded = collapsed.has(deck.id);
    const twisty = deck.hasChildren
        ? el('button', {
            type: 'button',
            class: 'twisty',
            'aria-expanded': String(!folded),
            'aria-label': `${folded ? 'Expandir' : 'Colapsar'} ${deck.path}`,
            onclick: () => {
                if (folded) collapsed.delete(deck.id);
                else collapsed.add(deck.id);
                renderDeckTable();
                $(`#deck-rows [data-id="${deck.id}"] .twisty`)?.focus();
            },
        }, folded ? '+' : '−')
        : el('span', { class: 'twisty' });

    const label = renaming === deck.id
        ? renameForm(deck)
        : el('button', { type: 'button', class: 'deck-name', title: deck.path, onclick: () => openDeck(deck.id) }, deck.name);

    return el('tr', {
        'data-id': deck.id,
        class: deck.archived ? 'is-archived' : '',
        onclick: (event) => { if (!event.target.closest('button, form')) openDeck(deck.id); },
    },
    el('td', { class: 'deck-cell', style: `--depth: ${deck.depth}` }, el('div', {}, twisty, label,
        ...(deck.archivedAt ? [el('span', { class: 'mark' }, 'archivado')] : []))),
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
            openDeckMenu(deck, event.currentTarget);
        },
    }, '⋯')));
}

function openDeckMenu(deck, anchor) {
    menuDeck = deck.id;
    // dentro de un padre archivado no hay nada que archivar ni restaurar: manda el padre
    const hidden = { add: deck.archived, rename: deck.archived, archive: deck.archived, restore: !deck.archivedAt };
    for (const button of $('#deck-menu').children) button.hidden = hidden[button.dataset.action] ?? false;
    place($('#deck-menu'), anchor);
    $('#deck-menu button:not([hidden])').focus();
}

const focusMenuOf = (id) => $(`#deck-rows [data-id="${id}"] .row-menu`)?.focus();

function renameForm(deck) {
    const cancel = () => {
        renaming = null;
        renderDeckTable();
        focusMenuOf(deck.id);
    };
    return el('form', {
        class: 'rename',
        onsubmit: (event) => {
            event.preventDefault();
            const path = normalizeName(event.target.elements.deck.value);
            if (!path || path === deck.path) return cancel();
            busy($('button[type=submit]', event.target), sayDecks, () => applyMove(deck, path));
        },
        onkeydown: (event) => { if (event.key === 'Escape') cancel(); },
    },
    el('input', {
        type: 'text', name: 'deck', value: deck.path, maxlength: 250, autocomplete: 'off',
        'aria-label': `Nueva ruta de ${deck.path}. Escribe Padre::Hijo para moverlo dentro de otro`,
    }),
    el('button', { type: 'submit', class: 'btn btn-solid' }, 'Guardar'),
    el('button', { type: 'button', class: 'btn', onclick: cancel }, 'Cancelar'));
}

async function applyMove(deck, path) {
    const plan = planMove(content.tree, deck.id, path);
    if (plan.error) return sayDecks(plan.error, true);
    let { parentId } = plan;
    if (plan.missing.length) {
        const created = await createDecks(parentId, plan.missing);
        setDecks([...content.decks, ...created]);
        parentId = created.at(-1).id;
    }
    replaceDeck(await moveDeck(deck.id, plan.name, parentId));
    renaming = null;
    reveal(deck.id);
    refresh();
    focusMenuOf(deck.id);
    sayDecks(`Ahora es «${pathOf(deck.id)}».`);
}

/** Abre los padres de un mazo para que se vea. */
function reveal(id) {
    for (let deck = content.byId.get(content.byId.get(id)?.parentId); deck; deck = content.byId.get(deck.parentId)) collapsed.delete(deck.id);
}

/** Qué hay dentro de un mazo: { ids, cards, children, text }. Solo cuenta lo que hoy está activo. */
function reach(deck) {
    const ids = subtree(content.tree, deck.id);
    const visible = (item) => deck.archived || !item;
    const cards = content.cards.filter((card) => ids.has(card.deckId) && visible(archivedCard(card)));
    const children = content.tree.filter((d) => d.id !== deck.id && ids.has(d.id) && visible(d.archived));
    const parts = [plural(cards.length, 'tarjeta')];
    if (children.length) {
        const names = children.slice(0, 4).map((d) => `«${d.path.slice(deck.path.length + SEPARATOR.length)}»`);
        const more = children.length > names.length ? ` y ${children.length - names.length} más` : '';
        parts.push(`${plural(children.length, 'sub-mazo')} (${names.join(', ')}${more})`);
    }
    return { ids, empty: !cards.length && !children.length, text: parts.join(' y ') };
}

/** Si la tarjeta abierta estaba en esos mazos, se cierra. */
function closeIfInside(ids) {
    const opened = content.cards.find((card) => card.id === editors.browse.id);
    if (opened && ids.has(opened.deckId)) closeCard();
    if (ids.has(browse.filter)) browse.filter = null;
}

async function setDeckArchived(deck, archived) {
    replaceDeck(await archiveDeck(deck.id, archived));
    closeIfInside(subtree(content.tree, deck.id));
    refresh();
    const inside = !archived && content.byId.get(deck.id).archived;
    sayDecks(archived ? `«${deck.path}» quedó archivado. Los alumnos ya no lo ven.`
        : `«${deck.path}» restaurado.${inside ? ' Sigue oculto: el mazo que lo contiene está archivado.' : ''}`);
}

async function askArchiveDeck(deck) {
    const { text, empty } = reach(deck);
    const ok = await ask({
        title: `Archivar «${deck.path}»`,
        body: [
            empty ? 'El mazo está vacío.' : `Alcanza a ${text}.`,
            'Los alumnos dejarán de verlo. Su repaso y sus puntos se conservan, y lo puedes restaurar.',
        ],
        ok: 'Archivar mazo',
    });
    if (ok) await setDeckArchived(deck, true);
}

async function askDeleteDeck(deck) {
    // aquí cuenta todo, también lo que ya estaba archivado
    const { ids, text, empty } = reach({ ...deck, archived: true });
    const studied = await countStudiedInDecks([...ids]);
    if (studied) {
        const ok = await ask({
            title: `«${deck.path}» no se puede eliminar`,
            body: [
                `${studied === 1 ? 'Una de sus tarjetas ya se estudió' : `${studied} de sus tarjetas ya se estudiaron`}, y borrarlas quitaría puntos e historial.`,
                deck.archived ? 'Ya está archivado: los alumnos no lo ven.' : `Puedes archivarlo: alcanza a ${text} y los alumnos dejan de verlo.`,
            ],
            ok: deck.archived ? 'Entendido' : 'Archivar mazo',
        });
        if (ok && !deck.archived) await setDeckArchived(deck, true);
        return;
    }
    const ok = await ask({
        title: `Eliminar «${deck.path}»`,
        body: empty ? 'El mazo está vacío.' : `También se eliminarán ${text}. No se puede deshacer.`,
        ok: 'Eliminar mazo',
        danger: true,
    });
    if (!ok) return;
    try {
        await deleteDecks(content.tree.filter((d) => ids.has(d.id)));
    } catch (error) {
        // pudo borrarse una parte: se vuelve a leer lo que de verdad queda
        await loadContent();
        refresh();
        throw error;
    }
    closeIfInside(ids);
    setDecks(content.decks.filter((row) => !ids.has(row.id)));
    content.cards = content.cards.filter((card) => !ids.has(card.deckId));
    refresh();
    sayDecks(`Mazo «${deck.path}» eliminado.`);
}

/** Abre «Explorar» con ese mazo. */
async function openDeck(id) {
    const opened = content.cards.find((card) => card.id === editors.browse.id);
    if (opened && !subtree(content.tree, id).has(opened.deckId)) {
        if (!await discardChanges()) return;
        closeCard();
    }
    browse.filter = id;
    browse.query = '';
    browse.archived = content.byId.get(id).archived;
    browse.editing = false;
    $('#search').value = '';
    if (!editors.add.dirty && !browse.archived) editors.add.setDeck(id);
    navigate('explorar');
}

function addInDeck(id) {
    editors.add.setDeck(id);
    navigate('agregar');
    editors.add.focus();
}

function toggleNewDeck(show) {
    $('#new-deck-form').hidden = !show;
    $('#new-deck-btn').hidden = show;
    $('#new-deck-name').value = '';
    (show ? $('#new-deck-name') : $('#new-deck-btn')).focus();
}

async function submitNewDeck() {
    const path = normalizeName($('#new-deck-name').value);
    if (!path) return;
    const found = findPath(content.tree, path);
    if (found.error) return sayDecks(found.error, true);
    let id = found.deck?.id;
    if (!id) {
        const created = await createDecks(found.parentId, found.missing);
        setDecks([...content.decks, ...created]);
        id = created.at(-1).id;
    }
    // un sub-mazo recién creado no debe quedar escondido
    reveal(id);
    toggleNewDeck(false);
    refresh();
    sayDecks(found.deck ? `El mazo «${pathOf(id)}» ya existía.` : `Mazo «${pathOf(id)}» creado.`);
}

/* ================= Explorar ================= */

const browse = { filter: null, query: '', archived: false, editing: false };
const oneLine = (text) => text.replace(/(?<!\\)\$/g, '').replace(/\s+/g, ' ').trim();
const inScope = (card) => archivedCard(card) === browse.archived;

function visibleCards() {
    const words = fold(browse.query).split(/\s+/).filter(Boolean);
    const ids = browse.filter && subtree(content.tree, browse.filter);
    return content.cards
        .filter((card) => inScope(card) && (!ids || ids.has(card.deckId)))
        .filter((card) => {
            if (!words.length) return true;
            const haystack = fold([card.front, card.back, pathOf(card.deckId), ...card.tags.map((tag) => `#${tag}`)].join(' '));
            return words.every((word) => haystack.includes(word));
        })
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || a.id.localeCompare(b.id));
}

function renderBrowse() {
    const cards = visibleCards();
    $('#card-rows').replaceChildren(...cards.map((card) => el('tr', { 'data-id': card.id, onclick: () => selectCard(card.id) },
        el('td', { class: 'col-front', title: oneLine(card.front) }, oneLine(card.front)),
        el('td', { class: 'col-deck', title: pathOf(card.deckId) }, pathOf(card.deckId)),
        el('td', { class: 'col-type' }, card.type === 'static' ? 'Estática' : 'Dinámica'),
        el('td', { class: 'col-mode' }, card.backMode === 'manual' ? 'Manual' : 'Auto'))));
    markSelected($('#card-rows'), editors.browse.id);

    const ids = browse.filter && subtree(content.tree, browse.filter);
    const scope = content.cards.filter((card) => inScope(card) && (!ids || ids.has(card.deckId))).length;
    $('#card-count').textContent = browse.query.trim() ? `${cards.length} de ${scope}` : plural(scope, 'tarjeta');

    $('#crumbs').hidden = !browse.filter;
    if (browse.filter) {
        $('#crumbs').replaceChildren(
            el('a', { href: '#mazos' }, '← Mazos'),
            el('span', { 'aria-hidden': 'true' }, '/'),
            el('strong', {}, pathOf(browse.filter).split(SEPARATOR).join(' / ')));
    }
    renderFilter();
    renderEmpty(cards, scope);
    renderSplit();
}

function renderFilter() {
    $('#state-filter').value = browse.archived ? 'archived' : 'active';
    $('#deck-filter').replaceChildren(
        el('option', { value: '' }, 'Todos los mazos'),
        ...content.tree.filter((deck) => browse.archived || !deck.archived || deck.id === browse.filter)
            .map((deck) => el('option', { value: deck.id, selected: deck.id === browse.filter }, deck.path)));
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
    if (browse.archived) {
        empty.replaceChildren(el('p', {}, 'No hay tarjetas archivadas.'));
        return;
    }
    const actions = [el('button', {
        type: 'button', class: 'btn btn-solid',
        onclick: () => (browse.filter ? addInDeck(browse.filter) : navigate('agregar')),
    }, browse.filter ? 'Agregar tarjeta aquí' : 'Agregar tarjeta')];
    if (canLoadExamples()) {
        actions.push(el('button', { type: 'button', class: 'btn btn-quiet', onclick: loadExamples }, 'Cargar ejemplos'));
    }
    empty.replaceChildren(
        el('p', {}, browse.filter ? 'Este mazo no tiene tarjetas.' : 'Todavía no hay tarjetas.'),
        el('div', {}, ...actions));
}

const renderSplit = () => showSplit($('[data-view="explorar"]'), { open: editors.browse.id !== null, editing: browse.editing });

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
        const card = content.cards.find((c) => c.id === id);
        if (!card) return false;
        editors.browse.open(card);
    }
    browse.editing = true;
    markSelected($('#card-rows'), id);
    renderSplit();
    $(`#card-rows [data-id="${id}"]`)?.scrollIntoView({ block: 'nearest' });
    return true;
}

function closeCard() {
    editors.browse.close();
    browse.editing = false;
    markSelected($('#card-rows'), null);
    renderSplit();
}

const sayCard = (message, isError) => editors.browse.say(message, isError);
const openCard = () => content.cards.find((card) => card.id === editors.browse.id);

async function duplicateCard() {
    const source = openCard();
    if (!source || !await discardChanges()) return;
    const copy = createTemplate({ ...source, id: undefined, createdAt: undefined, archivedAt: null });
    await saveCard(copy);
    content.cards.push(copy);
    editors.browse.open(copy);
    browse.editing = true;
    browse.archived = archivedCard(copy);
    refresh();
    sayCard('Copia creada. Estás editando el duplicado.');
}

/** La tarjeta abierta salió de la lista: en escritorio se pasa a la siguiente; en móvil, a la lista. */
function leaveCard(change, message) {
    const list = visibleCards();
    const index = list.findIndex((card) => card.id === editors.browse.id);
    const neighbor = list[index + 1] ?? list[index - 1];
    change();
    const stay = neighbor && !isNarrow();
    if (stay) editors.browse.open(neighbor);
    else {
        editors.browse.close();
        browse.editing = false;
    }
    refresh();
    if (stay) sayCard(message);
    else ($('#card-rows [tabindex="0"]') ?? $('#search')).focus();
}

async function toggleArchive(card = openCard()) {
    const archiving = !card.archivedAt;
    if (!await discardChanges()) return;
    const archivedAt = await archiveCard(card.id, archiving);
    // restaurada dentro de un mazo archivado, sigue en esta lista
    if (!archiving && content.byId.get(card.deckId).archived) {
        card.archivedAt = archivedAt;
        editors.browse.open(card);
        return sayCard('Restaurada, pero su mazo está archivado: restáuralo en «Mazos» o cámbiala de mazo.', true);
    }
    leaveCard(() => { card.archivedAt = archivedAt; }, archiving
        ? 'Tarjeta archivada: los alumnos ya no la ven y su repaso se conserva.' : 'Tarjeta restaurada.');
}

async function removeCard() {
    const card = openCard();
    if (await isCardStudied(card.id)) {
        const ok = await ask({
            title: 'Esta tarjeta no se puede eliminar',
            body: ['Algún alumno ya la estudió, y borrarla quitaría puntos e historial.',
                card.archivedAt ? 'Ya está archivada: nadie la ve.' : 'Puedes archivarla: nadie la verá y la podrás restaurar.'],
            ok: card.archivedAt ? 'Entendido' : 'Archivar tarjeta',
        });
        if (ok && !card.archivedAt) await toggleArchive(card);
        return;
    }
    if (!await ask({ title: 'Eliminar tarjeta', body: `«${oneLine(card.front).slice(0, 120)}» No se puede deshacer.`, ok: 'Eliminar', danger: true })) return;
    await deleteCard(card.id);
    leaveCard(() => { content.cards = content.cards.filter((c) => c !== card); }, 'Tarjeta eliminada.');
}

/* ================= Ejemplos ================= */

/** Solo mientras no haya tarjetas propias. Si se cortó a medias, deja terminar de cargarlos. */
function canLoadExamples() {
    const ids = new Set(examples().map((card) => card.id));
    const loaded = content.cards.filter((card) => ids.has(card.id)).length;
    return loaded < ids.size && loaded === content.cards.length;
}

async function loadExamples(event) {
    const say = shownTab === 'agregar' ? editors.add.say : sayDecks;
    await busy(event.currentTarget, say, async () => {
        say('Cargando ejemplos…');
        const pending = examples().filter((card) => !content.cards.some((c) => c.id === card.id));
        try {
            for (const { deck, ...template } of pending) {
                const found = findPath(content.tree, deck);
                let deckId = found.deck?.id;
                if (!deckId) {
                    const created = await createDecks(found.parentId, found.missing);
                    setDecks([...content.decks, ...created]);
                    deckId = created.at(-1).id;
                }
                const card = createTemplate({ ...template, deckId });
                await saveCard(card);
                content.cards.push(card);
            }
        } finally {
            refresh();
        }
        say(`${plural(pending.length, 'ejemplo cargado', 'ejemplos cargados')}. Para que un alumno los vea, asígnaselos en «Alumnos».`);
    });
}

/* ================= Arranque ================= */

let editors = null;

/** Vuelve a pintar lo que depende de los datos guardados. */
function refresh() {
    for (const editor of Object.values(editors)) editor.renderDecks();
    document.querySelectorAll('[data-examples]').forEach((button) => { button.hidden = !canLoadExamples(); });
    if (shownTab === 'mazos') renderDeckTable();
    if (shownTab === 'explorar') renderBrowse();
}

/** Muestra una de sus pestañas. */
export function showContent(tab) {
    shownTab = tab;
    if (!isDeckView(tab)) return;
    renaming = null;
    refresh();
}

export const contentIsDirty = () => Boolean(editors) && (editors.add.dirty || Boolean(editors.browse.id && editors.browse.dirty));

/** Ctrl + Enter. */
export function saveContent() {
    if (shownTab === 'agregar') editors.add.save();
    if (shownTab === 'explorar' && editors.browse.id) editors.browse.save();
}

/** Los mazos que se pueden elegir; el de la tarjeta abierta también, aunque esté archivado. */
const eligibleDecks = (current) => content.tree.filter((deck) => !deck.archived || deck.id === current);

export function initContent(go) {
    navigate = go;
    editors = {
        add: createEditor($('#add-editor'), {
            kind: 'add',
            decks: () => eligibleDecks(null),
            saveCard,
            onSaved(card) {
                content.cards.push(card);
                refresh();
            },
        }),
        browse: createEditor($('#browse-editor'), {
            kind: 'browse',
            decks: eligibleDecks,
            saveCard,
            onSaved(card) {
                content.cards = content.cards.map((c) => (c.id === card.id ? card : c));
                refresh();
            },
        }),
    };

    editors.add.buttons.examples.addEventListener('click', loadExamples);
    $('#deck-examples').addEventListener('click', loadExamples);
    for (const [name, action] of [['duplicate', duplicateCard], ['archive', () => toggleArchive()], ['remove', removeCard]]) {
        const button = editors.browse.buttons[name];
        button.addEventListener('click', () => busy(button, sayCard, action));
    }

    $('#show-archived').addEventListener('change', renderDeckTable);
    $('#deck-menu').addEventListener('click', (event) => {
        const { action } = event.target.dataset;
        if (!action) return;
        $('#deck-menu').hidePopover();
        const deck = content.byId.get(menuDeck);
        if (action === 'add') return addInDeck(deck.id);
        if (action === 'rename') {
            renaming = deck.id;
            return renderDeckTable();
        }
        const task = { archive: askArchiveDeck, restore: () => setDeckArchived(deck, false), delete: askDeleteDeck }[action];
        return busy(event.target, sayDecks, () => task(deck));
    });

    $('#new-deck-btn').addEventListener('click', () => toggleNewDeck(true));
    $('#new-deck-cancel').addEventListener('click', () => toggleNewDeck(false));
    $('#new-deck-form').addEventListener('keydown', (event) => { if (event.key === 'Escape') toggleNewDeck(false); });
    $('#new-deck-form').addEventListener('submit', (event) => {
        event.preventDefault();
        busy($('button[type=submit]', event.target), sayDecks, submitNewDeck);
    });

    $('#search').addEventListener('input', (event) => {
        browse.query = event.target.value;
        renderBrowse();
    });
    $('#deck-filter').addEventListener('change', async (event) => {
        const filter = event.target.value || null;
        const opened = openCard();
        if (opened && filter && !subtree(content.tree, filter).has(opened.deckId)) {
            if (!await discardChanges()) return renderFilter();
            closeCard();
        }
        browse.filter = filter;
        renderBrowse();
    });
    $('#state-filter').addEventListener('change', async (event) => {
        const archived = event.target.value === 'archived';
        if (editors.browse.id) {
            if (!await discardChanges()) return renderFilter();
            closeCard();
        }
        browse.archived = archived;
        if (!archived && content.byId.get(browse.filter)?.archived) browse.filter = null;
        renderBrowse();
    });
    bindDivider($('#split'));
    bindRows($('#card-rows'), {
        select: selectCard,
        enter: () => editors.browse.focus(),
        async close() {
            if (!editors.browse.id || !await discardChanges()) return false;
            closeCard();
            return true;
        },
    });
    $('#back-to-list').addEventListener('click', () => {
        browse.editing = false;
        renderBrowse();
        $('#card-rows [tabindex="0"]')?.focus();
    });
}
