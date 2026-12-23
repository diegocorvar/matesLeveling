/*
 * Mazos, tarjetas y ajustes del panel. RLS solo se lo permite al profesor. Los nombres de tablas,
 * vistas y funciones son los de supabase/migrations/.
 */

import { all, db, query, rpc } from './admin-client.js';
import { uuid } from './outbox.js';
import { fromRow, toPayload } from './templates.js';

const DECK = 'id, parent_id, name, archived_at';
const now = () => new Date().toISOString();

/* ---------- Mazos y tarjetas ---------- */

/** Todo el contenido, también lo archivado: { decks: filas, cards: plantillas }. */
export async function getContent() {
    const [decks, cards] = await Promise.all([
        all(() => db().from('decks').select(DECK).order('id')),
        all(() => db().from('cards')
            .select('*, card_variables(*), card_constraints(*), card_distractors(*), card_tags(tags(name))')
            .order('id')),
    ]);
    return { decks, cards: cards.map(fromRow) };
}

/** Crea «names» uno dentro de otro, a partir de parentId. Todos o ninguno. Devuelve sus filas. */
export async function createDecks(parentId, names) {
    const rows = [];
    for (const name of names) rows.push({ id: uuid(), parent_id: rows.at(-1)?.id ?? parentId, name });
    await query(db().from('decks').insert(rows));
    return rows.map((row) => ({ ...row, archived_at: null }));
}

const updateDeck = (id, changes) => query(db().from('decks').update(changes).eq('id', id).select(DECK).single());

export const moveDeck = (id, name, parentId) => updateDeck(id, { name, parent_id: parentId });
export const archiveDeck = (id, archived) => updateDeck(id, { archived_at: archived ? now() : null });

/** Guarda la tarjeta con sus variables, listas y etiquetas, o nada. Repetirlo no la duplica. */
export const saveCard = (template) => rpc('save_card', { p_card: toPayload(template) });

/** Devuelve cuándo quedó archivada, o null. */
export async function archiveCard(id, archived) {
    const row = await query(db().from('cards').update({ archived_at: archived ? now() : null })
        .eq('id', id).select('archived_at').single());
    return row.archived_at;
}

export const deleteCard = (id) => query(db().from('cards').delete().eq('id', id));

/** Borra los mazos con sus tarjetas. «decks» va de padres a hijos, y se borran al revés. */
export async function deleteDecks(decks) {
    await query(db().from('cards').delete().in('deck_id', decks.map((deck) => deck.id)));
    for (const deck of [...decks].reverse()) await query(db().from('decks').delete().eq('id', deck.id));
}

/** Cuántas de esas tarjetas ya respondió algún alumno: no se pueden borrar. */
async function countStudied(column, ids) {
    const rows = await all(() => db().from('cards').select('id, study_answers!inner(id)')
        .in(column, ids)
        .limit(1, { referencedTable: 'study_answers' })
        .order('id'));
    return rows.length;
}

export const countStudiedInDecks = (deckIds) => countStudied('deck_id', deckIds);
export const isCardStudied = async (id) => await countStudied('id', [id]) > 0;

/* ---------- Ajustes ---------- */

/** { daily_card_limit, class_pack_days } */
export const getSettings = () => query(db().from('app_settings').select('daily_card_limit, class_pack_days').single());

export const saveSettings = (changes) => query(db().from('app_settings').update(changes).eq('id', true)
    .select('daily_card_limit, class_pack_days').single());

/** { first_try: 3, … } */
export async function getPointRules() {
    const rows = await query(db().from('point_rules').select('achievement, points'));
    return Object.fromEntries(rows.map((row) => [row.achievement, row.points]));
}

/** Cambia solo los que se indican. */
export async function savePointRules(changes) {
    for (const [achievement, points] of Object.entries(changes)) {
        await query(db().from('point_rules').update({ points }).eq('achievement', achievement).select().single());
    }
}

/** Paquetes que alcanzaría un recorrido hoy: { total, future (todavía no empiezan) }. */
export async function countActivePacks(today) {
    const rows = await all(() => db().from('class_pack_status').select('pack_id, starts_on').eq('status', 'activa').order('pack_id'));
    return { total: rows.length, future: rows.filter((row) => row.starts_on > today).length };
}

/** Devuelve a cuántos paquetes alcanzó. Repetir el mismo id no vuelve a sumar días. */
export const extendPacks = (id, days, reason) => rpc('extend_active_packs', {
    p_extension_id: id, p_days: days, p_reason: reason || null,
});

export async function getExtensions(limit = 10) {
    const rows = await query(db().from('pack_extensions').select('id, days, reason, created_at, pack_extension_packs(pack_id)')
        .order('created_at', { ascending: false }).limit(limit));
    return rows.map(({ pack_extension_packs: packs, ...row }) => ({ ...row, packs: packs.length }));
}
