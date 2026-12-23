/*
 * Prueba cruzada de las asignaciones: el panel calcula lo que ve cada alumno con assignments.js y
 * la base con private.effective_cards(). Con árboles, reglas y archivados al azar deben coincidir.
 */
import { randomUUID } from 'node:crypto';
import { clone, check, report } from './db.mjs';

const R = new URL('../../assets/js/', import.meta.url).href;
const { deckTree } = await import(R + 'decks.js');
const { hasCard } = await import(R + 'assignments.js');

const db = await clone('asignaciones');
const q = (text, params) => db.query(text, params).then((result) => result.rows);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const access = () => (Math.random() < 0.5 ? 'included' : 'excluded');
const ALUMNOS = 60;

const decks = [];
for (let i = 0; i < 40; i++) {
    const parent = decks.length && Math.random() < 0.8 ? pick(decks) : null;
    decks.push((await q('insert into decks(name, parent_id, archived_at) values ($1, $2, $3) returning id, name, parent_id, archived_at',
        [`Mazo ${i}`, parent?.id ?? null, Math.random() < 0.1 ? new Date() : null]))[0]);
}
const cards = [];
for (let i = 0; i < 120; i++) {
    const [row] = await q(`insert into cards(id, deck_id, card_type, front, back_mode, back, archived_at)
        values ($1, $2, 'static', 'f', 'manual', 'r', $3) returning id, deck_id, archived_at`,
    [randomUUID(), pick(decks).id, Math.random() < 0.1 ? new Date() : null]);
    cards.push({ id: row.id, deckId: row.deck_id, archivedAt: row.archived_at });
}
const byId = new Map(deckTree(decks).map((deck) => [deck.id, deck]));
check('el árbol trae todos los mazos', byId.size === decks.length);

let seen = 0;
for (let s = 0; s < ALUMNOS; s++) {
    const id = randomUUID();
    await q('insert into auth.users(id) values ($1)', [id]);
    await q("insert into students(id, username, display_name) values ($1, $2, 'A')", [id, `alumno${s}`]);
    const deckRules = new Map();
    const cardRules = new Map();
    for (const deck of decks) if (Math.random() < 0.15) deckRules.set(deck.id, access());
    for (const card of cards) if (Math.random() < 0.08) cardRules.set(card.id, access());
    for (const [deck, rule] of deckRules) await q('insert into deck_assignments values ($1, $2, $3)', [id, deck, rule]);
    for (const [card, rule] of cardRules) await q('insert into card_assignments values ($1, $2, $3)', [id, card, rule]);

    const sql = (await q('select card_id from private.effective_cards($1)', [id])).map((row) => row.card_id).sort();
    const js = cards.filter((card) => hasCard(byId, deckRules, cardRules, card)).map((card) => card.id).sort();
    check(`alumno ${s}`, JSON.stringify(sql) === JSON.stringify(js), `${sql.length} en SQL, ${js.length} en el panel`);
    seen += sql.length;
}
check('hubo de las dos', seen > 0 && seen < ALUMNOS * cards.length, `${seen}`);
report('Asignaciones');
await db.end();
