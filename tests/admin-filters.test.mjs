/* Buscar, filtrar y contar en el panel, sin DOM. */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deckCounts, deckCountText, matchDecks, matchLessons, matchTopics } from '../assets/js/admin-filters.js';
import { deckTree } from '../assets/js/decks.js';

const topic = (id, title, { enabled = true, audience = 'groups', videos = [] } = {}) => ({
    id, title, is_enabled: enabled, audience, videos: videos.map((name) => ({ title: name })),
});
const TOPICS = [
    topic('a', 'Álgebra: ecuaciones', { videos: ['Despejar la incógnita'] }),
    topic('b', 'Fracciones mixtas', { audience: 'all', videos: ['Repaso de examen'] }),
    topic('c', 'Potencias', { enabled: false }),
];

test('la búsqueda de «Clases» ignora acentos y mayúsculas y mira también los videos', () => {
    assert.deepEqual([...matchLessons(TOPICS, 'ALGEBRA ecua')], [['a', null]]);
    assert.deepEqual([...matchLessons(TOPICS, 'incognita')], [['a', 'Despejar la incógnita']]);
    assert.deepEqual([...matchLessons(TOPICS, '  ')].length, 3);
    assert.deepEqual([...matchLessons(TOPICS, 'nada de esto')], []);
});

test('los filtros de «Clases» separan estado y alcance', () => {
    const ids = (filter) => [...matchLessons(TOPICS, '', filter).keys()];
    assert.deepEqual(ids('visible'), ['a', 'b']);
    assert.deepEqual(ids('hidden'), ['c']);
    assert.deepEqual(ids('everyone'), ['b']);
    assert.deepEqual(ids('groups'), ['a', 'c']);
});

test('en un grupo, lo de todos cuenta como asignado y «Ocultos» junta lo que no se ve', () => {
    const given = new Map([['a', false]]);
    assert.deepEqual(matchTopics(TOPICS, given, '', 'assigned'), ['a', 'b']);
    assert.deepEqual(matchTopics(TOPICS, given, '', 'unassigned'), ['c']);
    assert.deepEqual(matchTopics(TOPICS, given, '', 'hidden'), ['a', 'c']);
    assert.deepEqual(matchTopics(TOPICS, new Map([['a', true]]), 'algebra', 'hidden'), []);
});

const row = (id, name, parent_id = null, archived_at = null) => ({ id, name, parent_id, archived_at });
const TREE = deckTree([row('al', 'Álgebra'), row('ec', 'Ecuaciones', 'al'), row('vi', 'Viejas', 'al', '2026-01-01'), row('fr', 'Fracciones')]);
const cards = (deckId, count, extra = {}) => Array.from({ length: count }, () => ({ deckId, ...extra }));
const CARDS = [...cards('ec', 93), ...cards('vi', 5), ...cards('fr', 2), ...cards('fr', 1, { archivedAt: 'x' })];

test('un mazo cuenta lo suyo y lo de sus sub-mazos, sin lo archivado', () => {
    assert.deepEqual(deckCounts(TREE, CARDS, 'al'), { own: 0, below: 93 });
    assert.deepEqual(deckCounts(TREE, CARDS, 'fr'), { own: 2, below: 0 });
    assert.equal(deckCountText({ own: 0, below: 93 }), '93 tarjetas en sub-mazos');
    assert.equal(deckCountText({ own: 12, below: 93 }), '12 propias · 93 en sub-mazos');
    assert.equal(deckCountText({ own: 1, below: 5 }), '1 propia · 5 en sub-mazos');
    assert.equal(deckCountText({ own: 1, below: 0 }), '1 tarjeta');
    assert.equal(deckCountText({ own: 0, below: 0 }), '0 tarjetas');
});

test('los mazos se buscan por su ruta, y «Asignados» deja los que llegan', () => {
    assert.deepEqual(matchDecks(TREE, 'algebra ecu', 'all', () => false), ['ec']);
    assert.deepEqual(matchDecks(TREE, '', 'assigned', (id) => id === 'fr'), ['fr']);
});
