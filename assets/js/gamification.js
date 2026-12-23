/*
 * Rangos, puntos, estrellas y Perfects. Funciones sobre el perfil de storage.js: lo
 * modifican en memoria y quien llama decide cuándo guardarlo.
 */

import { dayKey } from './srs.js';

/**
 * Rangos del Grimorio Arcano, de menor a mayor; «min» son los puntos necesarios. El
 * aspecto de cada uno está en ranks-theme.js, en el mismo orden.
 */
export const RANKS = [
    { name: 'Novicio del Cero', min: 0 },
    { name: 'Trazador Arcano', min: 100 },
    { name: 'Tejedor de Cifras', min: 250 },
    { name: 'Oráculo del Álgebra', min: 500 },
    { name: 'Guardián de la Ecuación', min: 900 },
    { name: 'Arcano de los Números', min: 1500 },
    { name: 'Sabio Astral', min: 2300 },
    { name: 'Archimago Matemático', min: 3500 },
];

export const POINTS = {
    firstTry: 10,
    /** Era equivalente («casi») y se corrigió antes de ver la solución. */
    afterAlmost: 8,
    /** Fallada y acertada más tarde en la misma sesión. */
    corrected: 4,
    /** Autoevaluación: poco, para que pulsar «Bien» no sirva para acumular. */
    self: 2,
};

/** Economía semanal de estrellas. La semana va de lunes a domingo; solo cuentan L–V. */
export const WEEK = {
    /** Días activos para la primera estrella (hábito). */
    habitDays: 3,
    /** La segunda (constancia) pide todos los días lectivos… */
    fullDays: 5,
    /** …o estos días, si al menos «perfectsNeeded» fueron Perfect. */
    perfectDays: 4,
    perfectsNeeded: 2,
    maxStars: 2,
    /** Tarjetas evaluables que hacen activo un día sin terminar la cola. */
    evaluableTarget: 5,
};

const HISTORY_LIMIT = 60;

export function rankFor(points) {
    let index = 0;
    while (index + 1 < RANKS.length && points >= RANKS[index + 1].min) index++;
    const current = RANKS[index];
    const next = RANKS[index + 1] ?? null;
    return {
        index,
        current,
        next,
        missing: next ? next.min - points : 0,
        progress: next ? Math.floor(((points - current.min) / (next.min - current.min)) * 100) : 100,
    };
}

/* ---------- Semana ---------- */

const parseDay = (key) => {
    const [year, month, day] = key.split('-').map(Number);
    return new Date(year, month - 1, day);
};

/** Las siete fechas, de lunes a domingo, de la semana de «today». */
export function weekDays(today) {
    const date = parseDay(today);
    const monday = date.getDate() - ((date.getDay() + 6) % 7);
    return Array.from({ length: 7 }, (_, i) => dayKey(new Date(date.getFullYear(), date.getMonth(), monday + i)));
}

const newDay = () => ({ solved: 0, active: false, perfect: false });

/**
 * La semana de «today» en el perfil. Si no está (perfil anterior a la economía semanal o
 * lunes nuevo) se arma con las sesiones de esa semana, para no pasar del tope.
 */
function weekOf(profile, today) {
    const dates = weekDays(today);
    if (profile.week?.id === dates[0]) return profile.week;

    const week = { id: dates[0], days: {}, stars: 0 };
    for (const session of profile.sessions) {
        const index = dates.indexOf(session.date);
        if (index < 0) continue;
        week.stars = Math.min(WEEK.maxStars, week.stars + (session.stars ?? (session.star ? 1 : 0)));
        if (index >= 5) continue;
        const day = (week.days[session.date] ??= newDay());
        day.active = true;
        day.perfect ||= Boolean(session.perfect);
    }
    profile.week = week;
    return week;
}

/** Estado de lunes a viernes para pintarlo. */
export function weekStatus(profile, today) {
    const week = weekOf(profile, today);
    const dates = weekDays(today);
    const days = dates.slice(0, 5).map((key) => ({
        key,
        active: Boolean(week.days[key]?.active),
        perfect: Boolean(week.days[key]?.perfect),
        isToday: key === today,
        isPast: key < today,
    }));
    return {
        days,
        stars: week.stars,
        activeDays: days.filter((day) => day.active).length,
        perfectDays: days.filter((day) => day.active && day.perfect).length,
        weekend: dates.indexOf(today) >= 5,
    };
}

/** Qué falta para la siguiente estrella, en una frase para el alumno. */
export function weekHint({ days, stars, activeDays, perfectDays, weekend }) {
    if (stars >= WEEK.maxStars) return '¡Completaste las 2 estrellas de la semana!';
    if (weekend) return 'Las estrellas se ganan de lunes a viernes.';

    const available = days.filter((day) => !day.active && !day.isPast).length;
    const late = 'Esta semana ya no alcanza. El lunes empieza otra.';
    const more = (n) => (n === 1 ? '1 día más' : `${n} días más`);

    if (stars === 0) {
        const needed = Math.max(1, WEEK.habitDays - activeDays);
        return needed > available ? late : `Estudia ${more(needed)} y ganas tu primera estrella.`;
    }
    const full = Math.max(1, WEEK.fullDays - activeDays);
    const short = Math.max(1, WEEK.perfectDays - activeDays);
    if (perfectDays >= WEEK.perfectsNeeded && short <= available) return `Estudia ${more(short)} y ganas la segunda.`;
    if (full <= available) return 'La segunda: 5 días, o 4 con 2 Perfects.';
    if (short <= available && perfectDays + available >= WEEK.perfectsNeeded) return 'La segunda: 4 días con 2 Perfects.';
    return late;
}

/** Entrega las estrellas que la semana ya merece; devuelve cuántas son nuevas. */
function settleWeek(profile, week, today) {
    const active = weekDays(today).slice(0, 5).map((key) => week.days[key]).filter((day) => day?.active);
    const perfects = active.filter((day) => day.perfect).length;
    const habit = active.length >= WEEK.habitDays;
    const constancy = active.length >= WEEK.fullDays
        || (active.length >= WEEK.perfectDays && perfects >= WEEK.perfectsNeeded);
    const earned = Math.max(0, Number(habit) + Number(constancy) - week.stars);
    week.stars += earned;
    profile.stars += earned;
    return earned;
}

/** Anota algo en el día de hoy (solo de lunes a viernes) y reparte estrellas. */
function markDay(profile, today, change) {
    if (weekDays(today).indexOf(today) >= 5) return 0;
    const week = weekOf(profile, today);
    change((week.days[today] ??= newDay()));
    return settleWeek(profile, week, today);
}

/* ---------- Sesión ---------- */

/** La sesión de hoy. Se guarda para que salir y volver a entrar no borre los fallos. */
export function openSession(profile, today) {
    if (profile.openSession?.date !== today) {
        profile.openSession = {
            date: today, cards: {}, hadFail: false, graded: 0, firstTry: 0, corrected: 0, points: 0,
        };
    }
    // calificaciones con teclado u opción múltiple, y estrellas ganadas en la sesión
    profile.openSession.evaluable ??= 0;
    profile.openSession.stars ??= 0;
    // el último rango celebrado; se fija antes de sumar puntos para notar el siguiente
    profile.rankSeen ??= rankFor(profile.points).index;
    return profile.openSession;
}

/** La respuesta era equivalente pero estaba mal escrita: todavía no se califica. */
export function recordAlmost(profile, cardId, today) {
    openSession(profile, today).cards[cardId] ??= 'almost';
}

export function recordFail(profile, cardId, { selfGraded = false, today }) {
    const session = openSession(profile, today);
    session.cards[cardId] = 'failed';
    session.hadFail = true;
    session.graded++;
    if (!selfGraded) session.evaluable++;
}

/**
 * Suma el acierto y devuelve los puntos ganados. «loaded» es cuántas tarjetas hay: con
 * menos de cinco, resolverlas todas ya hace activo el día.
 */
export function recordGood(profile, cardId, { selfGraded = false, today, loaded = WEEK.evaluableTarget }) {
    const session = openSession(profile, today);
    const before = session.cards[cardId];
    let earned = POINTS.firstTry;
    if (before === 'failed') earned = POINTS.corrected;
    else if (before === 'almost') earned = POINTS.afterAlmost;
    if (selfGraded) earned = POINTS.self;

    if (before === 'failed') session.corrected++;
    else session.firstTry++;
    delete session.cards[cardId];
    session.graded++;
    session.points += earned;
    profile.points += earned;

    if (!selfGraded) {
        session.evaluable++;
        const target = Math.max(1, Math.min(WEEK.evaluableTarget, loaded));
        session.stars += markDay(profile, today, (day) => {
            day.solved++;
            if (day.solved >= target) day.active = true;
        });
    }
    return earned;
}

/**
 * Cierra la sesión de hoy. Vaciar la cola hace activo el día; el Perfect exige no haber
 * fallado, al menos una tarjeta evaluable y no haber ganado ya el de hoy. Sin ninguna
 * tarjeta calificada no hay sesión ni premios (devuelve null).
 */
export function completeSession(profile, today) {
    const session = openSession(profile, today);
    profile.openSession = null;
    if (!session.graded) return null;

    const flawless = !session.hadFail;
    const perfect = flawless && session.evaluable > 0
        && !profile.sessions.some((past) => past.date === today && past.perfect);
    if (perfect) profile.perfects++;
    session.stars += markDay(profile, today, (day) => {
        day.active = true;
        day.perfect ||= perfect;
    });
    profile.lastSessionDate = today;
    const { index } = rankFor(profile.points);
    const rankUp = index > profile.rankSeen ? index : null;
    profile.rankSeen = Math.max(index, profile.rankSeen);

    const summary = {
        date: today,
        graded: session.graded,
        evaluable: session.evaluable,
        firstTry: session.firstTry,
        corrected: session.corrected,
        points: session.points,
        stars: session.stars,
        flawless,
        perfect,
        rankUp,
    };
    profile.sessions = [...profile.sessions, summary].slice(-HISTORY_LIMIT);
    return summary;
}
