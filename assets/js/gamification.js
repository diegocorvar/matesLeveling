/*
 * Rangos, puntos, estrellas y Perfects. Funciones sobre el perfil de storage.js: lo
 * modifican en memoria y quien llama decide cuándo guardarlo.
 */

/** Rangos de menor a mayor; «min» son los puntos necesarios. Editable. */
export const RANKS = [
    { name: 'Principiante', min: 0 },
    { name: 'Aprendiz', min: 100 },
    { name: 'Explorador', min: 250 },
    { name: 'Calculista', min: 500 },
    { name: 'Estratega', min: 900 },
    { name: 'Experto', min: 1500 },
    { name: 'Maestro', min: 2300 },
    { name: 'Leyenda', min: 3500 },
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

const HISTORY_LIMIT = 60;

export function rankFor(points) {
    let index = 0;
    while (index + 1 < RANKS.length && points >= RANKS[index + 1].min) index++;
    const current = RANKS[index];
    const next = RANKS[index + 1] ?? null;
    return {
        current,
        next,
        missing: next ? next.min - points : 0,
        progress: next ? Math.floor(((points - current.min) / (next.min - current.min)) * 100) : 100,
    };
}

/** La sesión de hoy. Se guarda para que salir y volver a entrar no borre los fallos. */
export function openSession(profile, today) {
    if (profile.openSession?.date !== today) {
        profile.openSession = {
            date: today, cards: {}, hadFail: false, graded: 0, firstTry: 0, corrected: 0, points: 0,
        };
    }
    return profile.openSession;
}

/** La respuesta era equivalente pero estaba mal escrita: todavía no se califica. */
export function recordAlmost(profile, cardId, today) {
    openSession(profile, today).cards[cardId] ??= 'almost';
}

export function recordFail(profile, cardId, today) {
    const session = openSession(profile, today);
    session.cards[cardId] = 'failed';
    session.hadFail = true;
    session.graded++;
}

/** Suma el acierto y devuelve los puntos ganados. */
export function recordGood(profile, cardId, { selfGraded = false, today }) {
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
    return earned;
}

/**
 * Cierra la sesión de hoy: una estrella al día como máximo y un Perfect si no hubo
 * fallos. Sin ninguna tarjeta calificada no hay sesión ni premios (devuelve null).
 */
export function completeSession(profile, today) {
    const session = openSession(profile, today);
    profile.openSession = null;
    if (!session.graded) return null;

    const star = profile.dailyStarAwardedOn !== today;
    if (star) {
        profile.stars++;
        profile.dailyStarAwardedOn = today;
    }
    const perfect = !session.hadFail;
    if (perfect) profile.perfects++;
    profile.lastSessionDate = today;

    const summary = {
        date: today,
        graded: session.graded,
        firstTry: session.firstTry,
        corrected: session.corrected,
        points: session.points,
        star,
        perfect,
    };
    profile.sessions = [...profile.sessions, summary].slice(-HISTORY_LIMIT);
    return summary;
}
