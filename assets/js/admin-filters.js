/*
 * Buscar, filtrar y contar en las listas largas del panel: temas de «Clases», temas y mazos de un grupo.
 * Funciones puras: no tocan el DOM ni Supabase.
 */

import { subtree } from './decks.js';

/** Sin acentos ni mayúsculas, para comparar lo escrito con lo guardado. */
export const fold = (text) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

const words = (query) => fold(query).split(/\s+/).filter(Boolean);
const has = (text, wanted) => wanted.every((word) => fold(text).includes(word));

/** Los filtros de «Clases». */
export const LESSON_FILTERS = { all: 'Todos', visible: 'Visibles', hidden: 'Ocultos', everyone: 'Para todos', groups: 'Por grupos' };

const lessonFits = {
    all: () => true,
    visible: (topic) => topic.is_enabled,
    hidden: (topic) => !topic.is_enabled,
    everyone: (topic) => topic.audience === 'all',
    groups: (topic) => topic.audience === 'groups',
};

/**
 * Los temas que pasan el filtro y la búsqueda, como Map de id → título del video por el que se encontró, o null si
 * bastó con el título del tema.
 */
export function matchLessons(topics, query, filter = 'all') {
    const wanted = words(query);
    const found = new Map();
    for (const topic of topics) {
        if (!lessonFits[filter](topic)) continue;
        if (!wanted.length || has(topic.title, wanted)) {
            found.set(topic.id, null);
            continue;
        }
        const video = topic.videos.find((item) => has(item.title, wanted));
        if (video) found.set(topic.id, video.title);
    }
    return found;
}

/** Los filtros de los temas de un grupo. */
export const TOPIC_FILTERS = { all: 'Todos', assigned: 'Asignados', unassigned: 'Sin asignar', hidden: 'Ocultos' };

/** El grupo lo tiene: porque es de todos o porque se le asignó. «given» es el Map del grupo, de tema → si lo ve. */
export const isGiven = (topic, given) => topic.audience === 'all' || given.has(topic.id);
/** Sus alumnos no lo ven aunque sea suyo: oculto en «Clases», o todavía oculto para el grupo. */
export const isHiddenFor = (topic, given) => !topic.is_enabled || (topic.audience !== 'all' && given.get(topic.id) === false);

const topicFits = {
    all: () => true,
    assigned: isGiven,
    unassigned: (topic, given) => !isGiven(topic, given),
    hidden: isHiddenFor,
};

/** Ids de los temas que pasan el filtro y la búsqueda, en su orden. */
export const matchTopics = (topics, given, query, filter = 'all') => topics
    .filter((topic) => topicFits[filter](topic, given) && has(topic.title, words(query)))
    .map((topic) => topic.id);

/**
 * Los mazos cuya ruta coincide con la búsqueda y, con «assigned», que además le llegan al grupo. «reaches(id)» dice
 * si un mazo le llega, por sí mismo o por el de arriba.
 */
export const matchDecks = (decks, query, filter, reaches) => decks
    .filter((deck) => (filter !== 'assigned' || reaches(deck.id)) && has(deck.path, words(query)))
    .map((deck) => deck.id);

/** Tarjetas activas de un mazo: las suyas y las de sus sub-mazos, sin contar lo archivado. */
export function deckCounts(tree, cards, deckId) {
    const live = tree.filter((deck) => !deck.archived);
    const inside = subtree(live, deckId);
    let own = 0;
    let below = 0;
    for (const card of cards) {
        if (card.archivedAt || !inside.has(card.deckId)) continue;
        if (card.deckId === deckId) own += 1;
        else below += 1;
    }
    return { own, below };
}

const cardsText = (count) => `${count} ${count === 1 ? 'tarjeta' : 'tarjetas'}`;

/** Lo que reparte un mazo, sin decir «0 tarjetas» cuando las tiene en sus sub-mazos. */
export function deckCountText({ own, below }) {
    if (!below) return cardsText(own);
    return own ? `${own} ${own === 1 ? 'propia' : 'propias'} · ${below} en sub-mazos` : `${cardsText(below)} en sub-mazos`;
}
