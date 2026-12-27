/*
 * El nivel del alumno, del 1 al 100. Sale solo de sus puntos totales y de lo que pide el último rango de la
 * base (public.ranks): el nivel 100 llega justo con ese rango, aunque el profesor mueva los umbrales. No se
 * guarda, no da nada y no se celebra: es una meta cercana mientras falta mucho para el siguiente rango.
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

/** Lo que se lee bajo la barra. */
export function levelHint({ level, isMax, missing }) {
    if (isMax) return 'Nivel máximo';
    return `${missing === 1 ? 'Falta 1 punto' : `Faltan ${missing} puntos`} para el nivel ${level + 1}`;
}
