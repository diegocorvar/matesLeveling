/*
 * Todo lo que el alumno lee y pide a Supabase. No escribe en ninguna tabla: lo hacen las
 * funciones del servidor, que deciden puntos, repaso y premios. RLS ya filtra lo de cada quien.
 * Los nombres de tablas, vistas y funciones son los de supabase/migrations/.
 */

import { ApiError, getClient, run } from './supabase-client.js';
import { uuid } from './outbox.js';
import { mexicoDay } from './srs.js';
import { weekDays } from './gamification.js';
import { levelFor } from './levels.js';
import { fromRow } from './templates.js';

const AVATARS = 'avatars';
/** Segundos que sirve el enlace a la foto: lo justo para que la página la cargue. */
const PHOTO_LINK_SECONDS = 300;
/** Ids por consulta: van en la URL y no debe crecer sin límite. */
const CARDS_PER_REQUEST = 60;

const db = () => getClient();
const rpc = (name, args) => run(db().rpc(name, args));

/* ---------- Rango, totales y semana ---------- */

/** Rangos de menor a mayor, con sus nombres y colores. */
async function getRanks() {
    return run(db().from('ranks')
        .select('min_points, theme_key, rank_names(gender, name), rank_themes(*)')
        .order('min_points'));
}

const nameFor = (names, gender) => (names.find((n) => n.gender === gender) ?? names.find((n) => n.gender === 'male'))?.name ?? '';

/**
 * Junta la fila de student_ranks con el catálogo, que es quien sabe cómo se llama el siguiente y cuánto pide
 * el último: de ahí sale el nivel.
 */
export function rankState(row, ranks, gender) {
    const points = row.points;
    const next = ranks.find((rank) => rank.min_points === row.next_min_points) ?? null;
    const span = next ? next.min_points - row.min_points : 0;
    return {
        name: row.rank_name,
        themeKey: row.theme_key,
        next: next && { name: nameFor(next.rank_names, gender) },
        missing: next ? next.min_points - points : 0,
        points,
        progress: next ? Math.max(0, Math.floor(((points - row.min_points) / span) * 100)) : 100,
        level: levelFor(points, ranks.at(-1)?.min_points),
    };
}

/** Rango actual, el catálogo y las paletas de todos, para vestir el inicio o la subida de rango y de nivel. */
export async function getRank(gender) {
    const [row, ranks] = await Promise.all([
        run(db().from('student_ranks').select('*').single()),
        getRanks(),
    ]);
    return { rank: rankState(row, ranks, gender), ranks, themes: ranks.map((rank) => rank.rank_themes) };
}

/** Las sesiones de hoy sin cerrar en las que ya calificó algo. */
const getOpenSessions = () => run(db().from('session_results').select('kind, points')
    .eq('study_date', mexicoDay()).is('completed', false).gt('graded', 0));
const pointsOf = (sessions) => sessions.reduce((sum, session) => sum + session.points, 0);

/** Puntos de hoy que se celebrarán al cerrar su sesión. Ya cuentan en el total. */
export const getOpenPoints = async () => pointsOf(await getOpenSessions());

/** Días activos, Perfects de la app y estrellas de la semana en curso. */
export async function getWeek(today = mexicoDay()) {
    const [monday] = weekDays(today);
    const [days, perfects, stars] = await Promise.all([
        run(db().from('study_days').select('study_date').gte('study_date', monday)),
        run(db().from('perfect_awards').select('study_date').gte('study_date', monday)),
        run(db().from('weekly_star_awards').select('milestone').eq('week_start', monday)),
    ]);
    return {
        active: days.map((row) => row.study_date),
        perfect: perfects.map((row) => row.study_date),
        stars: stars.length,
    };
}

const getStarCard = () => run(db().from('star_cards').select('earned, pending_delivery, spent, on_card').single());

/* ---------- Logros ---------- */

/**
 * El álbum completo, en el orden del catálogo: cada logro activo con «unlocked_at» si ya es suyo.
 * Un secreto pendiente llega sin llave, nombre, condición, rareza ni icono: lo oculta el servidor.
 */
export async function getAchievements() {
    return run(db().from('achievement_album').select('*').order('category_order').order('sort_order'));
}

/** Los que desbloqueó una sesión, por si se perdió la respuesta que los anunciaba. */
async function unlockedBy(sessionId) {
    const rows = await run(db().from('student_achievements').select('achievement_key').eq('source_session_id', sessionId));
    if (!rows.length) return [];
    const keys = new Set(rows.map((row) => row.achievement_key));
    return (await getAchievements()).filter((row) => keys.has(row.key));
}

/* ---------- Celebraciones ---------- */

/** Lo que el alumno todavía no ha visto celebrado, en orden. Sin poder leerlo, null: se verá después. */
export async function getCelebrations() {
    try {
        return await rpc('get_pending_celebrations');
    } catch (error) {
        console.warn(`Sin celebraciones: ${error.message}`);
        return null;
    }
}

/**
 * Da por vistos esos «refs», y solo esos. Repetirla no cambia nada, así que sin internet se intenta
 * otra vez. Devuelve false si no se pudo: volverán a salir en el inicio, que es mejor que perderlos.
 */
export async function acknowledgeCelebrations(refs, { retries = 2, delay = 1500 } = {}) {
    if (!refs.length) return true;
    for (let attempt = 0; ; attempt++) {
        try {
            await rpc('acknowledge_celebrations', { p_refs: refs });
            return true;
        } catch (error) {
            console.warn(`Celebraciones sin anotar: ${error.message}`);
            if (error.kind !== 'network' || attempt === retries) return false;
            await new Promise((resolve) => { setTimeout(resolve, delay); });
        }
    }
}

/* ---------- Bestiario y cofres ---------- */

/**
 * Todo el Bestiario: especies (las que no tiene, sin nombre), cofres sin abrir, esencia, seguro y
 * reglas. La forma está en get_bestiary(), en la migración.
 */
export const getBestiary = () => rpc('get_bestiary');

/** Si el servidor rechaza la jugada (otra pestaña se adelantó), su mensaje ya viene en español. */
const play = (name, args) => rpc(name, args).catch((error) => {
    if (error.code !== '22023') throw error;
    throw new ApiError('server', { message: error.cause.message, code: error.code, cause: error.cause });
});

/** Lo más que un cofre ya abierto espera por la leyenda de lo que salió. */
const LORE_MS = 1500;

/**
 * Abre un cofre y devuelve lo que salió. Repetirla no sortea otra vez: sirve para reintentar. De una especie nueva
 * trae también su leyenda (description), para su carta; si no llega pronto, null, y la carta sale sin ella.
 */
export async function openChest(id) {
    const found = await play('open_chest', { p_chest_id: id });
    if (found.is_duplicate) return found;
    const lore = run(db().from('pet_species').select('description').eq('key', found.species_key).single())
        .then((row) => row.description)
        .catch((error) => console.warn(`Sin leyenda: ${error.message}`));
    const late = new Promise((resolve) => { setTimeout(resolve, LORE_MS); });
    return { ...found, description: (await Promise.race([lore, late])) ?? null };
}

export const equipPet = (key) => play('equip_pet', { p_species_key: key });

/** { invested, xp, essence_balance }: solo gasta lo que hace falta. */
export const investEssence = async (key, amount) => [await play('invest_essence', { p_species_key: key, p_amount: amount })].flat()[0];

/** { stage, stage_name, new_achievements }. */
export const evolvePet = async (key) => [await play('evolve_pet', { p_species_key: key })].flat()[0];

/* ---------- Tienda ---------- */

/** Saldo, estrellas por canjear, artículos y lo ya canjeado. La forma está en get_shop(), en su migración. */
export const getShop = () => rpc('get_shop');

/**
 * Canjea la tarjeta de 10 estrellas «blockNumber» por 'stardust' o 'physical_reward'. Repetirla con el mismo
 * número no toma la siguiente: sirve para reintentar.
 */
export const redeemStarBlock = (choice, blockNumber) => play('redeem_star_block', { p_choice: choice, p_block_number: blockNumber });

/** Compra un artículo. «id» lo genera la página: con el mismo no se cobra dos veces. */
export const buyShopItem = (key, id) => play('buy_shop_item', { p_item_key: key, p_purchase_id: id });

/** El que dio una sesión, por si se perdió la respuesta que lo anunciaba. */
async function chestOf(sessionId) {
    const [row] = await run(db().from('student_chests').select('id').eq('source_session_id', sessionId).is('opened_at', null));
    return row ?? null;
}

/* ---------- Clases ---------- */

/** Los temas habilitados en su orden, con sus videos habilitados; lo oculto no sale de la base. */
export async function getLessons() {
    const [rows, paths] = await Promise.all([
        run(db().from('lesson_topics')
            .select('id, title, description, deck_id, lesson_videos(id, title, description, youtube_video_id, duration_label, sort_order, created_at)')
            .order('sort_order').order('created_at')
            .order('sort_order', { referencedTable: 'lesson_videos' }).order('created_at', { referencedTable: 'lesson_videos' })),
        run(db().from('deck_paths').select('deck_id, path')),
    ]);
    // el mazo solo se nombra si el alumno también lo ve al estudiar
    const pathOf = new Map(paths.map((row) => [row.deck_id, row.path]));
    return rows.map(({ lesson_videos: videos, deck_id: deckId, ...topic }) => ({ ...topic, videos, deck: pathOf.get(deckId) ?? null }));
}

/* ---------- Compañeros ---------- */

/**
 * { group: { code, name, is_archived } o null, members: [...] }, ya en orden alfabético. El servidor decide quién sale y
 * qué se sabe de cada quien: nunca puntos ni premios. avatar_path empieza con el id de su dueño: solo sirve para pedir
 * el enlace de su foto, y ni se muestra ni se guarda.
 */
const askClassmates = async () => (await rpc('get_classmates')) ?? { group: null, members: [] };

/** Lo mismo, con las paletas de los rangos para pintarlos. */
export async function getClassmates() {
    const [book, ranks] = await Promise.all([askClassmates(), getRanks()]);
    return { ...book, themes: ranks.map((rank) => rank.rank_themes) };
}

async function countTopics() {
    return (await run(db().from('lesson_topics').select('id'))).length;
}

/* ---------- Inicio ---------- */

export async function getHome(gender) {
    const [ranked, totals, starCard, week, queue, open, anyCard, achievements, bestiary, lessonTopics, classmates, shop, news] = await Promise.all([
        getRank(gender),
        run(db().from('student_totals').select('points, stars, perfects, app_perfects, manual_perfects').single()),
        getStarCard(),
        getWeek(),
        getQueue(),
        // respondida pero sin cerrar: se cerró la página justo después de la última tarjeta
        getOpenSessions(),
        run(db().from('cards').select('id').limit(1)),
        // un adorno del inicio: si falla, el resto de la pantalla se muestra igual
        getAchievements().catch((error) => {
            console.warn(`Sin logros: ${error.message}`);
            return null;
        }),
        getBestiary().catch((error) => {
            console.warn(`Sin Bestiario: ${error.message}`);
            return null;
        }),
        countTopics().catch((error) => {
            console.warn(`Sin clases: ${error.message}`);
            return null;
        }),
        askClassmates().catch((error) => {
            console.warn(`Sin compañeros: ${error.message}`);
            return null;
        }),
        getShop().catch((error) => {
            console.warn(`Sin Tienda: ${error.message}`);
            return null;
        }),
        getCelebrations(),
    ]);
    const daily = queue.filter((row) => row.session_kind === 'daily').length;
    const extended = queue.filter((row) => row.session_kind === 'extended');
    return {
        ...ranked,
        totals,
        starCard,
        week,
        achievements,
        bestiary,
        lessonTopics,
        classmates,
        shop: shop && { stardust_balance: shop.stardust_balance, ready_star_blocks: shop.ready_blocks },
        news: news ?? [],
        openPoints: pointsOf(open),
        study: {
            daily,
            extended: extended.length,
            extendedNew: extended.filter((row) => row.status === 'new').length,
            unclosed: daily === 0 && open.some((row) => row.kind === 'daily' || extended.length === 0),
            hasCards: anyCard.length > 0,
        },
    };
}

/* ---------- Estudio ---------- */

/** Pendientes de hoy en orden, con su session_kind. */
export async function getQueue() {
    const rows = await rpc('get_study_queue');
    return rows.sort((a, b) => a.queue_position - b.queue_position);
}

/** Los ajustes de repetición, con los nombres de SRS_DEFAULTS (srs.js). */
export function srsConfig(row) {
    return {
        learningSteps: row.learning_steps,
        graduatingDays: row.graduating_interval_days,
        easyDays: row.easy_interval_days,
        relearningSteps: row.relearning_steps,
        startingEase: Number(row.starting_ease),
        minEase: Number(row.min_ease),
        intervalModifier: Number(row.interval_modifier),
        newCardOrder: row.new_card_order,
        learnAheadMinutes: row.learn_ahead_minutes,
    };
}

export const getSrsConfig = async () => srsConfig(await run(db().from('app_settings').select('*').single()));

/** Cuándo toca según este dispositivo: el servidor dice cuánto falta, no la hora de su reloj. */
const dueAt = (seconds) => (seconds === null ? null : Date.now() + seconds * 1000);

/** Cómo quedó una tarjeta recién calificada, o null si ya no sale hoy. */
export const srsFromAnswer = (row) => (row.still_today && row.status ? {
    status: row.status,
    step: row.step,
    intervalDays: row.interval_days,
    dueOn: mexicoDay(),
    dueAt: dueAt(row.due_in),
} : null);

/** El repaso de una fila de la cola, como lo usa srs.js. */
export const srsFromQueue = (row) => ({
    status: row.status,
    step: row.step,
    intervalDays: row.interval_days,
    easeFactor: Number(row.ease_factor),
    repetitions: row.repetitions,
    lapses: row.lapses,
    dueOn: row.due_on,
    dueAt: dueAt(row.due_in),
    lastInstanceSignature: row.last_instance_signature,
});

/** Las plantillas de esas filas de la cola: Map de id → plantilla. */
export async function getTemplates(queue) {
    const batches = [];
    for (let i = 0; i < queue.length; i += CARDS_PER_REQUEST) batches.push(queue.slice(i, i + CARDS_PER_REQUEST));
    const [paths, ...cards] = await Promise.all([
        run(db().from('deck_paths').select('deck_id, path')),
        ...batches.map((batch) => run(db().from('cards')
            .select('*, card_variables(*), card_constraints(*), card_distractors(*)')
            .in('id', batch.map((row) => row.card_id)))),
    ]);
    const pathOf = new Map(paths.map((row) => [row.deck_id, row.path]));
    const srsOf = new Map(queue.map((row) => [row.card_id, srsFromQueue(row)]));
    return new Map(cards.flat().map((row) => [
        row.id,
        { ...fromRow(row), deck: pathOf.get(row.deck_id) ?? '', srs: srsOf.get(row.id) },
    ]));
}

/**
 * Cómo va hoy cada tarjeta: marks, 'failed' o 'almost' desde su último acierto; solved, las que ya
 * se acertaron y por eso no vuelven a dar puntos.
 */
export async function getMarks() {
    const rows = await run(db().from('study_answers')
        .select('card_id, outcome, study_sessions!inner(study_date)')
        .eq('study_sessions.study_date', mexicoDay())
        .order('answered_at'));
    const marks = new Map();
    for (const row of rows) applyMark(marks, row.card_id, row.outcome);
    return { marks, solved: new Set(rows.filter((row) => row.outcome === 'correct').map((row) => row.card_id)) };
}

export function applyMark(marks, cardId, outcome) {
    if (outcome === 'correct') marks.delete(cardId);
    else if (outcome === 'incorrect') marks.set(cardId, 'failed');
    else if (!marks.has(cardId)) marks.set(cardId, 'almost');
}

/** Puntos de cada logro: { first_try, after_almost, corrected, self_graded }. */
export async function getPointRules() {
    const rows = await run(db().from('point_rules').select('achievement, points'));
    return Object.fromEntries(rows.map((row) => [row.achievement, row.points]));
}

/**
 * Envía una respuesta. «id» lo pone la cola de envíos y se conserva al reintentar; «rating» es el
 * botón de la autoevaluación. accepted = false: la tarjeta ya no estaba pendiente (otra pestaña, o
 * el profesor la quitó o cambió). «srs» es cómo quedó la tarjeta, o null si ya no sale hoy.
 */
export async function submitAnswer({ id, cardId, outcome, mode, signature, response = null, rating = null }) {
    try {
        const [row] = [await rpc('submit_answer', {
            p_answer_id: id,
            p_card_id: cardId,
            p_outcome: outcome,
            p_answer_mode: mode,
            p_instance_signature: signature.slice(0, 1000),
            p_response: response?.slice(0, 200) ?? null,
            p_rating: rating,
        })].flat();
        return {
            ...row,
            srs: srsFromAnswer(row),
        };
    } catch (error) {
        // el profesor cambió cómo se responde mientras estaba en pantalla: reintentar no sirve
        if (error.code === '22023') return { accepted: false, points: 0, stars: 0, day_active: false, srs: null };
        throw error;
    }
}

/** Si la última sesión sí se cerró pero la respuesta se perdió en el camino, la recupera. */
async function lastClosed(kind) {
    const [session] = await run(db().from('study_sessions').select('id')
        .eq('study_date', mexicoDay())
        .eq('kind', kind)
        .not('completed_at', 'is', null)
        .order('completed_at', { ascending: false })
        .limit(1));
    if (!session) return null;
    const [result, perfects, unlocked, chest] = await Promise.all([
        run(db().from('session_results').select('*').eq('session_id', session.id).single()),
        run(db().from('perfect_awards').select('session_id').eq('session_id', session.id)),
        unlockedBy(session.id),
        chestOf(session.id),
    ]);
    return {
        ...result,
        completed: true,
        stars: 0,
        flawless: result.failures === 0,
        perfect: perfects.length > 0,
        rank_up_id: null,
        new_achievements: unlocked,
        awarded_chest: chest,
    };
}

/**
 * Cierra la sesión de hoy si no queda nada pendiente en ella. «retryOf» es el tipo de sesión
 * que se estaba cerrando cuando falló el intento anterior.
 */
export async function completeSession({ retryOf = null } = {}) {
    let [row] = [await rpc('complete_session')].flat();
    if (!row.completed && retryOf && row.pending_cards === 0) {
        const closed = await lastClosed(retryOf);
        if (closed) row = { ...closed, extended_cards: row.extended_cards, pending_cards: 0 };
    }
    return {
        completed: row.completed,
        kind: row.kind,
        pendingCards: row.pending_cards,
        extendedCards: row.extended_cards,
        graded: row.graded,
        evaluable: row.evaluable,
        firstTry: row.first_try,
        corrected: row.corrected,
        points: row.points,
        stars: row.stars,
        flawless: row.flawless,
        perfect: row.perfect,
        rankUp: row.rank_up_id !== null,
        achievements: row.new_achievements ?? [],
        chest: row.awarded_chest ?? null,
    };
}

export async function hasCards() {
    return (await run(db().from('cards').select('id').limit(1))).length > 0;
}

/* ---------- Perfil ---------- */

/** Enlace temporal a una foto del bucket privado, o null si no hay o no se pudo. */
export async function getPhotoUrl(path) {
    if (!path) return null;
    try {
        const { signedUrl } = await run(db().storage.from(AVATARS).createSignedUrl(path, PHOTO_LINK_SECONDS));
        return signedUrl;
    } catch (error) {
        console.warn(`Sin foto: ${error.message}`);
        return null;
    }
}

/** Lo mismo para varias, en una sola petición: Map de ruta a enlace, sin las que no se pudo. Nunca falla. */
export async function getPhotoUrls(paths) {
    if (!paths.length) return new Map();
    try {
        const links = await run(db().storage.from(AVATARS).createSignedUrls(paths, PHOTO_LINK_SECONDS));
        return new Map(links.filter((link) => link.signedUrl).map((link) => [link.path, link.signedUrl]));
    } catch (error) {
        console.warn(`Sin fotos: ${error.message}`);
        return new Map();
    }
}

async function removePhoto(path) {
    try {
        await run(db().storage.from(AVATARS).remove([path]));
    } catch (error) {
        // queda un archivo suelto en su carpeta: no cambia nada para el alumno
        console.warn(`No se borró la foto anterior: ${error.message}`);
    }
}

/**
 * Guarda nombre y foto: sube el archivo nuevo, actualiza el perfil y borra el anterior.
 * photo: undefined = la misma, null = ninguna, { blob } = nueva. Devuelve al alumno al día.
 */
export async function saveProfile(student, { name, photo }) {
    const before = student.avatar_path;
    let path = photo === undefined ? before : null;
    if (photo) {
        // el mismo archivo si se reintenta: quizá la vez anterior sí llegó
        photo.path ??= `${student.id}/${uuid()}.${photo.blob.type === 'image/webp' ? 'webp' : 'jpg'}`;
        path = photo.path;
        if (!photo.uploaded) await uploadPhoto(path, photo.blob);
        photo.uploaded = true;
    }
    try {
        await rpc('update_my_profile', { p_display_name: name, p_avatar_path: path });
    } catch (error) {
        // el profesor quitó la foto con esta página abierta: ya no existe, y el nombre se guarda sin ella
        if (photo === undefined && before && error.code === '22023') return saveProfile({ ...student, avatar_path: null }, { name });
        // sin internet no se sabe si se guardó: borrarla podría dejar el perfil sin foto
        if (photo && error.kind !== 'network') {
            await removePhoto(path);
            photo.path = null;
            photo.uploaded = false;
        }
        throw error;
    }
    if (before && before !== path) await removePhoto(before);
    return { ...student, display_name: name, avatar_path: path };
}

async function uploadPhoto(path, blob) {
    try {
        await run(db().storage.from(AVATARS).upload(path, blob, { contentType: blob.type, upsert: false }));
    } catch (error) {
        const status = String(error.cause?.statusCode ?? error.cause?.status);
        if (status !== '409') throw error; // 409: ya estaba subida de un intento anterior
    }
}

/* ---------- Mis tarjetas ---------- */

export async function getCardsPage() {
    const [starCard, redemptions, blocks, packs, stamps] = await Promise.all([
        getStarCard(),
        run(db().from('prize_redemptions').select('id, prize, stars_spent, redeemed_on')
            .order('redeemed_on', { ascending: false })
            .order('created_at', { ascending: false })),
        run(db().from('star_redemptions').select('id, block_number, choice, status, stars_spent, stardust_granted, created_at')
            .order('block_number', { ascending: false })),
        run(db().from('class_pack_status').select('pack_id, starts_on, expires_on, used, remaining, status')),
        run(db().from('class_stamps').select('pack_id, slot, attended_on, note').order('slot')),
    ]);
    return {
        starCard,
        redemptions,
        blocks,
        packs: sortPacks(packs).map((pack) => ({
            ...pack,
            stamps: stamps.filter((stamp) => stamp.pack_id === pack.pack_id),
        })),
    };
}

/** Las activas primero, la que vence antes arriba; después el historial, de reciente a antigua. */
export function sortPacks(packs) {
    const active = packs.filter((pack) => pack.status === 'activa');
    const past = packs.filter((pack) => pack.status !== 'activa');
    return [
        ...active.sort((a, b) => a.expires_on.localeCompare(b.expires_on)),
        ...past.sort((a, b) => b.starts_on.localeCompare(a.starts_on)),
    ];
}
