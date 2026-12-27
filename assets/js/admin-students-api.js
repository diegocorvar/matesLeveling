/*
 * Alumnos del panel: cuenta, asignaciones, premios y paquetes de clases. Lo que toca la cuenta
 * (alta, usuario, contraseña, baja y borrado) lo hace la Edge Function «admin-students».
 */

import { ApiError } from './supabase-client.js';
import { all, db, query, rpc } from './admin-client.js';
import { byName } from './groups.js';
import { levelFor } from './levels.js';

const STUDENT = 'id, username, display_name, gender, avatar_path, daily_card_limit, created_at, deactivated_at, group_id, hide_from_classmates, display_name_short';
/** Más que en las consultas: la función puede tardar en despertar y hace varios pasos. */
const FUNCTION_TIMEOUT_MS = 30000;

/* ---------- Lista ---------- */

/** Todos los alumnos (o solo uno) con su rango, su nivel, su tarjetita, sus paquetes activos y sus canjes por atender. */
export async function getStudents(id = null) {
    const only = (request, column) => (id ? request.eq(column, id) : request);
    const [students, ranks, [top], cards, packs, owed] = await Promise.all([
        all(() => only(db().from('students').select(STUDENT), 'id').order('id')),
        all(() => only(db().from('student_ranks').select('student_id, rank_name, theme_key, points'), 'student_id').order('student_id')),
        // lo que pide el último rango: con eso se calcula el nivel
        query(db().from('ranks').select('min_points').order('min_points', { ascending: false }).limit(1)),
        all(() => only(db().from('star_cards').select('student_id, pending_delivery, on_card'), 'student_id').order('student_id')),
        all(() => only(db().from('class_pack_status').select('pack_id, student_id').eq('status', 'activa'), 'student_id').order('pack_id')),
        all(() => only(db().from('star_redemptions').select('id, student_id').eq('status', 'pending'), 'student_id').order('id')),
    ]);
    const rankOf = new Map(ranks.map((row) => [row.student_id, row]));
    const cardOf = new Map(cards.map((row) => [row.student_id, row]));
    return students.map((student) => ({
        ...student,
        rank_name: rankOf.get(student.id)?.rank_name ?? '',
        points: rankOf.get(student.id)?.points ?? 0,
        level: levelFor(rankOf.get(student.id)?.points, top?.min_points)?.level ?? null,
        on_card: cardOf.get(student.id)?.on_card ?? 0,
        pending_delivery: cardOf.get(student.id)?.pending_delivery ?? 0,
        active_packs: packs.filter((pack) => pack.student_id === student.id).length,
        // tarjetas de 10 estrellas canjeadas en la app que esperan algo en clase
        pending_redemptions: owed.filter((row) => row.student_id === student.id).length,
    })).sort(byName);
}

/** Solo quién es cada alumno y en qué grupo está, para la pestaña «Grupos». */
export async function getRoster() {
    const rows = await all(() => db().from('students').select('id, username, display_name, deactivated_at, group_id, hide_from_classmates').order('id'));
    return rows.sort(byName);
}

/* ---------- Foto ---------- */

const AVATARS = 'avatars';

/**
 * Quita la foto de un alumno: borra todo lo de su carpeta del bucket privado y después la referencia. En ese orden,
 * si algo falla el perfil sigue apuntando a una foto y el botón sigue ahí para repetirlo.
 */
export async function removeStudentPhoto(id) {
    const bucket = db().storage.from(AVATARS);
    for (;;) {
        const files = await query(bucket.list(id, { limit: 100 }));
        if (!files.length) break;
        const removed = await query(bucket.remove(files.map((file) => `${id}/${file.name}`)));
        // sin permiso, Storage no da error: simplemente no borra nada
        if (!removed.length) throw new ApiError('server', { message: 'No se pudo borrar la foto. Vuelve a intentarlo.' });
    }
    await query(db().from('students').update({ avatar_path: null }).eq('id', id).select('id').single());
}

/* ---------- Grupo y compañeros ---------- */

/** groupId null = sin grupo. Nada de lo suyo cambia. */
export const setStudentGroup = (id, groupId) => rpc('admin_set_student_group', { p_student_id: id, p_group_id: groupId });

/** Si aparece ante sus compañeros y con qué nombre (vacío = el automático). Devuelve cómo lo ven. */
export const setClassmateProfile = (id, { hidden, shortName }) => rpc('admin_set_classmate_profile', {
    p_student_id: id, p_hidden: hidden, p_short_name: shortName || null,
});

/* ---------- Cuenta ---------- */

const UNREACHABLE = 'No se pudo llamar a la función admin-students. Revisa tu internet; si todo lo demás carga, '
    + 'falta desplegarla o agregar esta dirección a ALLOWED_ORIGINS (supabase/DESIGN.md).';

async function callFunction(action, fields) {
    const { data, error } = await db().functions.invoke('admin-students', {
        body: { action, ...fields }, timeout: FUNCTION_TIMEOUT_MS,
    });
    if (!error) return data;
    // sin respuesta: sin internet, o el navegador la bloqueó por el origen
    if (!error.context?.json) throw new ApiError('network', { message: UNREACHABLE, cause: error });
    const { status } = error.context;
    const body = await error.context.json().catch(() => ({}));
    if (status === 401) throw new ApiError('session', { cause: error });
    if (!body.error && status === 404) throw new ApiError('server', { message: UNREACHABLE, code: 'not_deployed', cause: error });
    throw new ApiError('server', { message: body.error && body.message, code: body.error, cause: error });
}

/** { username, password, display_name, gender, daily_card_limit } → fila de students */
export const createStudent = async (fields) => (await callFunction('create', fields)).student;
export const changeUsername = (id, username) => callFunction('change_username', { id, username });
export const resetPassword = (id, password) => callFunction('reset_password', { id, password });
export const setActive = (id, active) => callFunction(active ? 'reactivate' : 'deactivate', { id });
export const deleteStudent = (id) => callFunction('delete', { id });

/** Nombre visible, género y tope propio (null = el general). */
export const updateStudent = (id, changes) => query(db().from('students').update(changes).eq('id', id).select('id').single());

/* ---------- Asignaciones ---------- */

/**
 * Reglas propias del alumno, como Map de id → 'included' | 'excluded', y su grupo, o null: { code, is_archived,
 * decks: los mazos que le da, ninguno si está archivado }.
 */
export async function getAssignments(id) {
    const [decks, cards, { groups: group }] = await Promise.all([
        all(() => db().from('deck_assignments').select('deck_id, access').eq('student_id', id).order('deck_id')),
        all(() => db().from('card_assignments').select('card_id, access').eq('student_id', id).order('card_id')),
        query(db().from('students').select('groups(code, is_archived, group_decks(deck_id))').eq('id', id).single()),
    ]);
    return {
        decks: new Map(decks.map((row) => [row.deck_id, row.access])),
        cards: new Map(cards.map((row) => [row.card_id, row.access])),
        group: group && {
            code: group.code, is_archived: group.is_archived,
            decks: new Set(group.is_archived ? [] : group.group_decks.map((row) => row.deck_id)),
        },
    };
}

/** kind: 'deck' o 'card'. access null = borrar la regla y volver a heredar. */
export function setAssignment(kind, studentId, targetId, access) {
    const table = db().from(`${kind}_assignments`);
    const target = `${kind}_id`;
    return query(access
        ? table.upsert({ student_id: studentId, [target]: targetId, access }, { onConflict: `student_id,${target}` })
        : table.delete().eq('student_id', studentId).eq(target, targetId));
}

/* ---------- Premios ---------- */

export async function getRewards(id, historyLimit) {
    const mine = (view, columns) => db().from(view).select(columns).eq('student_id', id);
    const [totals, card, stars, redemptions, history] = await Promise.all([
        query(mine('student_totals', 'points, stars, app_perfects, manual_perfects').single()),
        query(mine('star_cards', 'earned, pending_delivery, spent, on_card').single()),
        query(mine('weekly_star_awards', 'week_start, milestone, awarded_at, delivered_at')
            .order('awarded_at', { ascending: false }).limit(200)),
        query(mine('prize_redemptions', 'id, stars_spent, prize, redeemed_on')
            .order('redeemed_on', { ascending: false }).order('created_at', { ascending: false }).limit(200)),
        // uno de más, para saber si hay otra página
        query(mine('reward_history', 'awarded_on, kind, amount, origin, manual_reward_id')
            .order('awarded_on', { ascending: false }).order('origin').order('kind').limit(historyLimit + 1)),
    ]);
    const manual = history.map((row) => row.manual_reward_id).filter(Boolean);
    const notes = manual.length
        ? await query(db().from('manual_reward_notes').select('reward_id, note').in('reward_id', manual)) : [];
    const noteOf = new Map(notes.map((row) => [row.reward_id, row.note]));
    return {
        totals,
        card,
        stars,
        redemptions,
        history: history.slice(0, historyLimit).map((row) => ({ ...row, note: noteOf.get(row.manual_reward_id) ?? '' })),
        hasMore: history.length > historyLimit,
    };
}

/** Marca una estrella semanal como puesta en la tarjetita, o lo deshace. */
export function setDelivered(id, star, delivered) {
    // con el reloj de esta computadora atrasado, la entrega quedaría antes de haberla ganado
    const at = new Date(Math.max(Date.now(), Date.parse(star.awarded_at) + 1000)).toISOString();
    return query(db().from('weekly_star_awards').update({ delivered_at: delivered ? at : null })
        .eq('student_id', id).eq('week_start', star.week_start).eq('milestone', star.milestone)
        .select('milestone').single());
}

export const grantReward = (rewardId, studentId, { kind, amount, origin, note, date }) => rpc('grant_reward', {
    p_reward_id: rewardId, p_student_id: studentId, p_kind: kind, p_amount: amount,
    p_origin: origin, p_note: note || null, p_awarded_on: date,
});

/** Devuelve cuántas estrellas le quedan en la tarjetita. */
export const redeemPrize = (redemptionId, studentId, { prize, stars, date }) => rpc('redeem_prize', {
    p_redemption_id: redemptionId, p_student_id: studentId, p_prize: prize, p_stars_spent: stars, p_redeemed_on: date,
});

export const deleteRedemption = (redemptionId) => query(db().from('prize_redemptions').delete().eq('id', redemptionId));

/* ---------- Tienda ---------- */

/** Su Polvo Estelar, sus estrellas, las tarjetas que canjeó en la app (la última primero) y sus últimas compras. */
export async function getShopDetail(id) {
    const mine = (table, columns) => db().from(table).select(columns).eq('student_id', id);
    const [[state], card, redemptions, purchases] = await Promise.all([
        query(mine('student_bestiary_state', 'stardust_balance')),
        query(mine('star_cards', 'earned, spent').single()),
        all(() => mine('star_redemptions', 'id, block_number, stars_spent, choice, stardust_granted, status, note, created_at, settled_at')
            .order('block_number', { ascending: false })),
        query(mine('shop_purchases', 'id, price_stardust, created_at, shop_items(title)')
            .order('created_at', { ascending: false }).order('id').limit(10)),
    ]);
    return {
        stardust: state?.stardust_balance ?? 0,
        card,
        redemptions,
        purchases: purchases.map(({ shop_items: item, ...row }) => ({ ...row, title: item.title })),
    };
}

/** Premio entregado o tarjeta de papel tachada, con una nota opcional que el alumno ve. */
export const settleRedemption = (redemptionId, note) => rpc('admin_settle_star_redemption', {
    p_redemption_id: redemptionId, p_note: note || null,
});

/* ---------- Paquetes de 8 clases ---------- */

export async function getPacks(id) {
    const [packs, stamps] = await Promise.all([
        query(db().from('class_pack_status').select('pack_id, starts_on, expires_on, used, remaining, status').eq('student_id', id)),
        all(() => db().from('class_stamps').select('pack_id, slot, attended_on, note, class_packs!inner(student_id)')
            .eq('class_packs.student_id', id).order('pack_id').order('slot')),
    ]);
    return packs.map((pack) => ({ ...pack, stamps: stamps.filter((stamp) => stamp.pack_id === pack.pack_id) }));
}

export async function createPack(packId, studentId, { startsOn, expiresOn }) {
    try {
        await query(db().from('class_packs').insert({ id: packId, student_id: studentId, starts_on: startsOn, expires_on: expiresOn }));
    } catch (error) {
        // el mismo id: la vez anterior sí se guardó, aunque no llegara la respuesta
        if (error.code !== '23505') throw error;
    }
}

export const setPackExpiry = (packId, expiresOn) => query(db().from('class_packs').update({ expires_on: expiresOn })
    .eq('id', packId).select('id').single());

export const deletePack = (packId) => query(db().from('class_packs').delete().eq('id', packId));

/** date y note pueden ser null. «isNew» distingue sellar una libre de corregir una sellada. */
export async function saveStamp(packId, slot, { date, note }, isNew) {
    const row = { attended_on: date || null, note: note || null };
    const table = db().from('class_stamps');
    try {
        await query(isNew
            ? table.insert({ pack_id: packId, slot, ...row })
            : table.update(row).eq('pack_id', packId).eq('slot', slot).select('slot').single());
    } catch (error) {
        if (error.code === '23505') throw new ApiError('server', { code: 'stamped', message: 'Esa casilla ya estaba sellada.' });
        throw error;
    }
}

export const removeStamp = (packId, slot) => query(db().from('class_stamps').delete().eq('pack_id', packId).eq('slot', slot));

/* ---------- Logros (solo lectura) ---------- */

/** El catálogo activo, con la fecha en que este alumno obtuvo cada uno (o null). */
export async function getAchievements(studentId) {
    const [catalog, unlocked] = await Promise.all([
        query(db().from('achievements').select('key, title, description, rarity, sort_order').eq('is_active', true).order('sort_order')),
        query(db().from('student_achievements').select('achievement_key, unlocked_at').eq('student_id', studentId)),
    ]);
    const when = new Map(unlocked.map((row) => [row.achievement_key, row.unlocked_at]));
    return catalog.map((row) => ({ ...row, unlocked_at: when.get(row.key) ?? null }));
}

/* ---------- Bestiario ---------- */

/** Las especies del catálogo, las que tiene este alumno, su familiar, su esencia y sus cofres. */
export async function getBestiary(studentId) {
    const mine = (table, columns) => db().from(table).select(columns).eq('student_id', studentId);
    const [rarities, species, stages, owned, [state], chests, rules] = await Promise.all([
        query(db().from('pet_rarities').select('key, name').order('sort_order')),
        query(db().from('pet_species').select('key, name, rarity, is_active').order('sort_order')),
        query(db().from('pet_species_stages').select('species_key, stage, name')),
        query(mine('student_pets', 'species_key, stage, xp')),
        query(mine('student_bestiary_state', 'equipped_species_key, essence_balance')),
        all(() => mine('student_chests', 'id, opened_at').order('id')),
        query(db().from('app_settings').select('stage2_xp:pet_stage2_xp, stage3_xp:pet_stage3_xp').single()),
    ]);
    const ownedBy = new Map(owned.map((row) => [row.species_key, row]));
    // la que ya no sale en los sorteos solo cuenta para quien la tiene, como en get_bestiary()
    const catalog = species.filter((row) => row.is_active || ownedBy.has(row.key));
    const pets = catalog.filter((row) => ownedBy.has(row.key)).map((row) => {
        const pet = { ...row, ...ownedBy.get(row.key) };
        return { ...pet, stage_name: stages.find(({ species_key: key, stage }) => key === pet.key && stage === pet.stage).name };
    });
    const opened = chests.filter((chest) => chest.opened_at).length;
    return {
        rarities, pets, rules,
        species: catalog,
        equipped: pets.find((pet) => pet.key === state?.equipped_species_key) ?? null,
        essence: state?.essence_balance ?? 0,
        chests: { opened, pending: chests.length - opened },
    };
}

/* ---------- Pruebas ---------- */

/** Los rangos de menor a mayor, con el nombre que le toca a este alumno, y cuál tiene hoy. */
export async function getRankChoices(studentId) {
    const [ranks, student, [now]] = await Promise.all([
        query(db().from('ranks').select('id, min_points, rank_names(gender, name)').order('min_points')),
        query(db().from('students').select('gender').eq('id', studentId).single()),
        query(db().from('student_ranks').select('rank_id').eq('student_id', studentId)),
    ]);
    const nameFor = (names, gender) => names.find((row) => row.gender === gender)?.name;
    return {
        ranks: ranks.map(({ rank_names: names, ...rank }) => ({ ...rank, name: nameFor(names, student.gender) ?? nameFor(names, 'male') })),
        current: now?.rank_id ?? null,
    };
}

/** Sin «stage» no toca las criaturas. Devuelve { granted, raised, chests, essence_balance, equipped, new_achievements }. */
export const grantPets = (studentId, { stage = null, chests = false, essence = 0, evaluate = false }) => rpc('admin_grant_pets', {
    p_student_id: studentId, p_stage: stage, p_grant_chests: chests, p_essence_bonus: essence, p_evaluate_achievements: evaluate,
});

/** { previous, current, delta }, con id, nombre y puntos de cada rango. */
export const setStudentRank = (studentId, rankId) => rpc('admin_set_student_rank', { p_student_id: studentId, p_rank_id: rankId });

/** Polvo Estelar sin gastar estrellas. Devuelve el saldo. */
export const grantStardust = (studentId, amount) => rpc('admin_grant_stardust', { p_student_id: studentId, p_amount: amount });

/** { pets, chests }: cuántos borró. */
export const resetBestiary = (studentId) => rpc('admin_reset_student_bestiary', { p_student_id: studentId });
