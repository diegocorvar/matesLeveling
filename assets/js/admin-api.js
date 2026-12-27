/*
 * Mazos, tarjetas, clases, grupos y ajustes del panel. RLS solo se lo permite al profesor. Los nombres de tablas,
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

/* ---------- Clases ---------- */

const VIDEO = 'id, topic_id, title, description, youtube_video_id, duration_label, sort_order, is_enabled';
const inOrder = (a, b) => a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at);

/**
 * Todos los temas en su orden, también los ocultos, con sus videos en «videos» y los grupos a los que se asignó en
 * «groups», un Map de id → si ya lo ven.
 */
export async function getLessons() {
    const rows = await all(() => db().from('lesson_topics')
        .select(`id, title, description, deck_id, sort_order, is_enabled, audience, created_at, lesson_videos(${VIDEO}, created_at), group_lesson_topics(group_id, is_enabled)`).order('id'));
    return rows.sort(inOrder).map(({ lesson_videos: videos, group_lesson_topics: given, ...topic }) => ({
        ...topic, videos: videos.sort(inOrder), groups: new Map(given.map((row) => [row.group_id, row.is_enabled])),
    }));
}

// el id lo pone el panel: repetir tras un corte no los duplica. Uno nuevo queda oculto
export const saveTopic = (row) => query(db().from('lesson_topics').upsert(row));
export const saveVideo = (row) => query(db().from('lesson_videos').upsert(row));

const enable = (table) => (id, enabled) => query(db().from(table).update({ is_enabled: enabled }).eq('id', id).select('id').single());
export const setTopicEnabled = enable('lesson_topics');
export const setVideoEnabled = enable('lesson_videos');

/** 'all' = todos los grupos; 'groups' = solo los elegidos. Cambiarlo no borra los que ya se habían elegido. */
export const setTopicAudience = (id, audience) => query(db().from('lesson_topics').update({ audience }).eq('id', id).select('id').single());

/** Con el tema se van sus videos. */
export const deleteTopic = (id) => query(db().from('lesson_topics').delete().eq('id', id));
export const deleteVideo = (id) => query(db().from('lesson_videos').delete().eq('id', id));

/** Guardan el orden completo, de una vez. */
export const reorderTopics = (ids) => rpc('reorder_lesson_topics', { p_ids: ids });
export const reorderVideos = (topicId, ids) => rpc('reorder_lesson_videos', { p_topic_id: topicId, p_ids: ids });

/* ---------- Grupos ---------- */

/** Todos, del más nuevo al más antiguo. decks: Set de mazos; topics: Map de tema → si el grupo ya lo ve. */
export async function getGroups() {
    const rows = await all(() => db().from('groups')
        .select('id, code, name, starts_on, ends_on, is_archived, created_at, group_decks(deck_id), group_lesson_topics(topic_id, is_enabled)').order('id'));
    return rows.sort((a, b) => b.created_at.localeCompare(a.created_at)).map(({ group_decks: decks, group_lesson_topics: topics, ...group }) => ({
        ...group,
        decks: new Set(decks.map((row) => row.deck_id)),
        topics: new Map(topics.map((row) => [row.topic_id, row.is_enabled])),
    }));
}

/** Crea o edita. El id lo pone el panel: repetir tras un corte no crea dos. */
export const saveGroup = (id, { code, name, startsOn, endsOn }) => rpc('admin_save_group', {
    p_group_id: id, p_code: code, p_name: name, p_starts_on: startsOn || null, p_ends_on: endsOn || null,
});
export const archiveGroup = (id, archived) => rpc('admin_archive_group', { p_group_id: id, p_archived: archived });
export const setGroupDeck = (groupId, deckId, assigned) => rpc('admin_set_group_deck', { p_group_id: groupId, p_deck_id: deckId, p_assigned: assigned });
/** enabled: null = quitárselo al grupo; true o false = asignado, visible u oculto todavía. */
export const setGroupTopic = (groupId, topicId, enabled) => rpc('admin_set_group_topic', {
    p_group_id: groupId, p_topic_id: topicId, p_assigned: enabled !== null, p_enabled: enabled ?? false,
});

/* ---------- Ajustes ---------- */

/** La fila de ajustes: tope diario, vigencia de los paquetes y repetición espaciada. */
export const getSettings = () => query(db().from('app_settings').select('*').single());

export const saveSettings = (changes) => query(db().from('app_settings').update(changes).eq('id', true).select('*').single());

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
