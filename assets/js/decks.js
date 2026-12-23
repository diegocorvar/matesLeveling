/*
 * Mazos y sub-mazos («Padre::Hijo»). Funciones puras sobre { decks, templates }:
 * no tocan el DOM ni el almacenamiento, así que sirven igual con otra base de datos.
 */

export const SEPARATOR = '::';
const FALLBACK_DECK = 'Predeterminado';

const same = (a, b) => a.localeCompare(b, 'es', { sensitivity: 'accent' }) === 0;

export const normalizeName = (name) => name.split(SEPARATOR)
    .map((part) => part.trim().replace(/\s+/g, ' '))
    .filter(Boolean)
    .join(SEPARATOR);

export const isInDeck = (deck, parent) => deck === parent || deck.startsWith(parent + SEPARATOR);

/** 'A::B::C' → ['A', 'A::B', 'A::B::C'] */
const lineage = (path) => path.split(SEPARATOR)
    .map((_, i, parts) => parts.slice(0, i + 1).join(SEPARATOR));

function compare(a, b) {
    const left = a.split(SEPARATOR);
    const right = b.split(SEPARATOR);
    for (let i = 0; i < Math.min(left.length, right.length); i++) {
        const order = left[i].localeCompare(right[i], 'es', { numeric: true }) || (left[i] < right[i] ? -1 : left[i] > right[i] ? 1 : 0);
        if (order) return order;
    }
    return left.length - right.length;
}

/** Todos los mazos, incluidos los padres implícitos, en orden de árbol. */
export function deckNames(data) {
    const names = new Set();
    for (const deck of [...data.decks, ...data.templates.map((t) => t.deck)]) {
        lineage(deck).forEach((path) => names.add(path));
    }
    return [...names].sort(compare);
}

/** Filas de la tabla de mazos; los contadores incluyen los sub-mazos. */
export function deckRows(data, collapsed) {
    const names = deckNames(data);
    return names
        .filter((path) => !lineage(path).slice(0, -1).some((parent) => collapsed.has(parent)))
        .map((path) => {
            const cards = data.templates.filter((t) => isInDeck(t.deck, path));
            const parts = path.split(SEPARATOR);
            return {
                path,
                name: parts.at(-1),
                depth: parts.length - 1,
                hasChildren: names.some((other) => other.startsWith(path + SEPARATOR)),
                total: cards.length,
                dynamic: cards.filter((t) => t.type === 'dynamic').length,
                static: cards.filter((t) => t.type === 'static').length,
            };
        });
}

/** Reutiliza las mayúsculas de los mazos que ya existen. */
function canonical(names, path) {
    const result = [];
    for (const part of path.split(SEPARATOR)) {
        const wanted = [...result, part].join(SEPARATOR);
        const found = names.find((name) => same(name, wanted));
        result.push(found ? found.split(SEPARATOR).at(-1) : part);
    }
    return result.join(SEPARATOR);
}

/** Crea el mazo y sus padres. Devuelve { path, existed }. */
export function addDeck(data, name) {
    const names = deckNames(data);
    const path = canonical(names, name);
    const existed = names.includes(path);
    for (const step of lineage(path)) if (!data.decks.includes(step)) data.decks.push(step);
    return { path, existed };
}

/** Mueve el mazo, sus sub-mazos y sus tarjetas. Devuelve { path } o { error }. */
export function renameDeck(data, from, name) {
    const names = deckNames(data);
    const outside = names.filter((deck) => !isInDeck(deck, from));
    const parts = name.split(SEPARATOR);
    const parent = parts.slice(0, -1).join(SEPARATOR);
    const to = parent ? `${canonical(outside, parent)}${SEPARATOR}${parts.at(-1)}` : name;
    const move = (deck) => (isInDeck(deck, from) ? to + deck.slice(from.length) : deck);

    const taken = names.filter((deck) => isInDeck(deck, from))
        .some((deck) => outside.some((other) => same(other, move(deck))));
    if (taken) return { error: 'Ya existe un mazo con ese nombre.' };

    data.decks = [...new Set(data.decks.map(move))];
    data.templates = data.templates.map((t) => (isInDeck(t.deck, from) ? { ...t, deck: move(t.deck) } : t));
    addDeck(data, to);
    return { path: to };
}

/** Elimina el mazo, sus sub-mazos y sus tarjetas. Siempre queda al menos un mazo. */
export function removeDeck(data, path) {
    // el padre sobrevive aunque solo existiera a través de este hijo
    const parent = lineage(path).at(-2);
    data.decks = data.decks.filter((deck) => !isInDeck(deck, path));
    data.templates = data.templates.filter((t) => !isInDeck(t.deck, path));
    if (parent) addDeck(data, parent);
    if (!deckNames(data).length) data.decks.push(FALLBACK_DECK);
}
