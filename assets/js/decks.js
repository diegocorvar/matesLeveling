/*
 * Mazos y sub-mazos. En la base cada uno apunta a su padre; «Padre::Hijo» solo se escribe y se
 * lee en la interfaz. Funciones puras sobre las filas de «decks»: no tocan el DOM ni Supabase.
 */

export const SEPARATOR = '::';
export const DECK_NAME_MAX = 80;

const same = (a, b) => a.toLowerCase() === b.toLowerCase();

export const normalizeName = (name) => name.split(SEPARATOR)
    .map((part) => part.trim().replace(/\s+/g, ' '))
    .filter(Boolean)
    .join(SEPARATOR);

/**
 * Filas de decks → lista en orden de árbol (cada padre antes que sus hijos), con su ruta.
 * «archived» también es cierto si lo está alguno de sus padres.
 */
export function deckTree(rows) {
    const children = new Map();
    for (const row of rows) children.set(row.parent_id, [...(children.get(row.parent_id) ?? []), row]);
    const tree = [];
    const visit = (parent) => {
        const list = children.get(parent?.id ?? null) ?? [];
        list.sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true }) || a.id.localeCompare(b.id));
        for (const row of list) {
            const deck = {
                id: row.id,
                parentId: row.parent_id,
                name: row.name,
                path: parent ? parent.path + SEPARATOR + row.name : row.name,
                depth: parent ? parent.depth + 1 : 0,
                archivedAt: row.archived_at,
                archived: Boolean(row.archived_at) || Boolean(parent?.archived),
            };
            tree.push(deck);
            visit(deck);
        }
    };
    visit(null);
    return tree;
}

/** Ids del mazo y de todos los que contiene. */
export function subtree(tree, id) {
    const ids = new Set([id]);
    for (const deck of tree) if (ids.has(deck.parentId)) ids.add(deck.id);
    return ids;
}

/** Archivada ella o el mazo donde está: ningún alumno la ve. */
export const isCardArchived = (card, deckById) => Boolean(card.archivedAt) || Boolean(deckById.get(card.deckId)?.archived);

/** Filas visibles de la tabla de mazos; los contadores incluyen los sub-mazos. */
export function deckRows(tree, cards, { collapsed = new Set(), showArchived = false } = {}) {
    const shown = tree.filter((deck) => showArchived || !deck.archived);
    const byId = new Map(tree.map((deck) => [deck.id, deck]));
    const hidden = new Set();
    const rows = [];
    for (const deck of shown) {
        if (hidden.has(deck.parentId) || collapsed.has(deck.parentId)) {
            hidden.add(deck.id);
            continue;
        }
        const ids = subtree(tree, deck.id);
        // en un mazo activo, lo archivado no cuenta; en uno archivado, se ve lo que guarda
        const inside = cards.filter((card) => ids.has(card.deckId) && (deck.archived || !isCardArchived(card, byId)));
        const dynamic = inside.filter((card) => card.type === 'dynamic').length;
        rows.push({
            ...deck,
            hasChildren: shown.some((other) => other.parentId === deck.id),
            total: inside.length,
            dynamic,
            static: inside.length - dynamic,
        });
    }
    return rows;
}

const nameProblem = (names) => (names.some((name) => name.length > DECK_NAME_MAX)
    ? `Cada nombre puede tener hasta ${DECK_NAME_MAX} caracteres.` : null);

/**
 * Busca «A::B::C» entre los mazos activos, sin distinguir mayúsculas. Devuelve hasta dónde
 * existe: { deck } si está completo; si no, { parentId, missing: ['B', 'C'] } o { error }.
 */
export function findPath(tree, path) {
    const names = path.split(SEPARATOR);
    let deck = null;
    for (const [i, name] of names.entries()) {
        const next = tree.find((d) => !d.archived && d.parentId === (deck?.id ?? null) && same(d.name, name));
        if (!next) {
            const missing = names.slice(i);
            return { deck: null, parentId: deck?.id ?? null, missing, error: nameProblem(missing) };
        }
        deck = next;
    }
    return { deck, parentId: deck?.parentId ?? null, missing: [], error: null };
}

/**
 * Renombrar y mover son lo mismo: escribir otra ruta. Devuelve { name, parentId, missing } (los
 * padres que hay que crear antes) o { error }.
 */
export function planMove(tree, id, path) {
    const deck = tree.find((d) => d.id === id);
    if (path.toLowerCase().startsWith((deck.path + SEPARATOR).toLowerCase())) {
        return { error: 'Un mazo no puede moverse dentro de sí mismo.' };
    }
    const names = path.split(SEPARATOR);
    const name = names.pop();
    const parent = names.length ? findPath(tree, names.join(SEPARATOR)) : { deck: null, parentId: null, missing: [], error: null };
    const error = nameProblem([name]) ?? parent.error;
    if (error) return { error };
    if (parent.missing.length) return { name, parentId: parent.parentId, missing: parent.missing };

    const parentId = parent.deck?.id ?? null;
    if (subtree(tree, id).has(parentId)) return { error: 'Un mazo no puede moverse dentro de sí mismo.' };
    const taken = tree.some((d) => d.id !== id && !d.archived && d.parentId === parentId && same(d.name, name));
    return taken ? { error: 'Ya existe un mazo con ese nombre.' } : { name, parentId, missing: [] };
}
