/*
 * El nivel del alumno, del 1 al 100. Sale solo de sus puntos totales y de lo que pide el último rango de la
 * base (public.ranks): el nivel 100 llega justo con ese rango, aunque el profesor mueva los umbrales. No se
 * guarda y no da nada: es una meta cercana mientras falta mucho para el siguiente rango. Subir sí se celebra
 * (levelUp()).
 * Sin DOM ni datos.
 */

export const MAX_LEVEL = 100;

/**
 * Qué tanto se encarece cada nivel. Con 3500 puntos en el último rango, el 2 pide 4 puntos y el último tramo
 * (99 → 100) pide 51: unas dos sesiones buenas.
 */
const EXPONENT = 1.45;

/**
 * Puntos con los que empieza ese nivel. Cada nivel pide al menos un punto más que el anterior: donde la curva
 * va más despacio que eso, manda «level - 1». Por lo mismo, un último rango de menos de 99 puntos cuenta como 99.
 */
export function levelThreshold(level, maxRankPoints) {
    const steps = Math.min(MAX_LEVEL, Math.max(1, level)) - 1;
    const top = Math.max(MAX_LEVEL - 1, maxRankPoints);
    return Math.max(steps, Math.round(top * (steps / (MAX_LEVEL - 1)) ** EXPONENT));
}

/**
 * En qué nivel está con esos puntos, cuántos le faltan para el siguiente y cuánto lleva del tramo, de 0 a 100.
 * Sin rangos con qué medir (el catálogo no llegó), null.
 */
export function levelFor(totalPoints, maxRankPoints) {
    if (!Number.isFinite(maxRankPoints) || maxRankPoints <= 0) return null;
    // negativos y NaN cuentan como 0
    const points = totalPoints > 0 ? totalPoints : 0;
    let level = 1;
    while (level < MAX_LEVEL && points >= levelThreshold(level + 1, maxRankPoints)) level++;
    if (level === MAX_LEVEL) return { level, isMax: true, missing: 0, progressPct: 100 };
    const from = levelThreshold(level, maxRankPoints);
    const to = levelThreshold(level + 1, maxRankPoints);
    // sin redondear hacia arriba: 100 % es solo el nivel máximo
    return { level, isMax: false, missing: to - points, progressPct: Math.floor(((points - from) / (to - from)) * 100) };
}

/**
 * La subida de nivel que dejan los puntos que se están celebrando, como un evento de celebrations.js, o null si no
 * cambió de nivel. Subir varios de golpe es una sola.
 *
 * Nada se anota: cada tramo de puntos se celebra una vez porque lo que se celebrará después se aparta.
 *   total   los puntos de hoy (student_ranks)
 *   gained  los que se celebran ahora: los de la sesión recién cerrada o los de clase por ver
 *   later   los que ya están en el total pero se celebrarán en otro momento
 * Un ajuste del profesor no es ni lo uno ni lo otro: mueve el punto de partida y no se celebra.
 * ranks: el catálogo, de menor a mayor. El color es el del rango que tenía antes de subir.
 */
export function levelUp({ total, gained, later = 0 }, ranks) {
    const after = total - later;
    const before = after - gained;
    if (!ranks?.length || !Number.isFinite(before) || !Number.isFinite(after) || gained <= 0) return null;
    const top = ranks.at(-1).min_points;
    const [from, to] = [levelFor(before, top), levelFor(after, top)];
    if (!from || to.level <= from.level) return null;
    const { theme_key: theme } = ranks.filter((rank) => rank.min_points <= before).at(-1) ?? ranks[0];
    return { kind: 'level_up', from, to, theme_key: theme, refs: [] };
}

/** Lo que se lee bajo la barra. */
export function levelHint({ level, isMax, missing }) {
    if (isMax) return 'Nivel máximo';
    return `${missing === 1 ? 'Falta 1 punto' : `Faltan ${missing} puntos`} para el nivel ${level + 1}`;
}
