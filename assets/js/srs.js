/*
 * Repetición espaciada con las reglas de Anki (planificador v3, SM-2). Funciones puras: no tocan
 * el DOM ni el almacenamiento. Quien manda es el servidor: private.schedule() y
 * private.study_queue() hacen lo mismo en SQL y supabase/tests/parity.mjs los compara. La interfaz
 * usa de aquí el orden de la cola y los intervalos que se ven en los botones.
 */

import { generate } from './math-engine.js';

export const AGAIN = 'again';
export const HARD = 'hard';
export const GOOD = 'good';
export const EASY = 'easy';
export const RATINGS = [AGAIN, HARD, GOOD, EASY];

/** Los de Anki; los que valen de verdad están en app_settings. */
export const SRS_DEFAULTS = {
    learningSteps: '1m 10m',
    graduatingDays: 1,
    easyDays: 4,
    relearningSteps: '10m',
    startingEase: 2.5,
    minEase: 1.3,
    intervalModifier: 1,
    newCardOrder: 'sequential',
    learnAheadMinutes: 20,
};

const DAY = 86400;
const UNIT = { s: 1, m: 60, h: 3600, d: DAY };
const MAX_INTERVAL = 365;
const HARD_FACTOR = 1.2;
const EASY_BONUS = 1.3;

/* ---------- Días ---------- */

/** «2026-12-22» en hora local. */
export function dayKey(date = new Date()) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const MEXICO = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Mexico_City', year: 'numeric', month: '2-digit', day: '2-digit',
});

/** El día en Ciudad de México, como lo cuenta el servidor, aunque el celular esté en otra zona. */
export function mexicoDay(date = new Date()) {
    const { year, month, day } = Object.fromEntries(MEXICO.formatToParts(date).map((part) => [part.type, part.value]));
    return `${year}-${month}-${day}`;
}

const addDays = (day, n) => new Date(Date.parse(day) + n * DAY * 1000).toISOString().slice(0, 10);
const daysBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / (DAY * 1000));
/** Medianoche en Ciudad de México, que desde 2022 no cambia de horario. */
const midnight = (day) => Date.parse(`${day}T00:00:00-06:00`);

/* ---------- Pasos ---------- */

const STEPS = /^([1-9]\d{0,3}[sm]|[1-9]\d?[hd])( ([1-9]\d{0,3}[sm]|[1-9]\d?[hd])){0,9}$/;

/** «1M,  10m» → «1m 10m», como lo guarda la base; null si no se entiende. */
export function cleanSteps(text) {
    const steps = String(text).toLowerCase().replace(/[,\s]+/g, ' ').trim();
    return STEPS.test(steps) ? steps : null;
}

/** «1m 10m» → [60, 600] segundos. */
export const stepSeconds = (steps) => steps.split(' ').map((step) => parseInt(step, 10) * UNIT[step.at(-1)]);

/** «Difícil» repite el paso; en el primero queda entre «Otra vez» y «Bien», para no ser igual. */
function hardDelay(steps, step) {
    if (step > 0) return steps[step];
    const delay = steps.length > 1
        ? Math.floor((steps[0] + steps[1]) / 2)
        : Math.min(Math.floor((steps[0] * 3) / 2), steps[0] + DAY);
    return delay > DAY ? Math.round(delay / DAY) * DAY : delay;
}

/* ---------- Calificar ---------- */

/** Repaso de una tarjeta nueva. */
export function newSrs() {
    return {
        status: 'new',
        step: 0,
        intervalDays: 0,
        easeFactor: null,
        repetitions: 0,
        lapses: 0,
        /** Día desde el que vuelve a tocar. No hay fecha límite: atrasada, sigue ahí. */
        dueOn: null,
        /** Hora exacta (ms) mientras se aprende; null en un repaso, que toca todo el día. */
        dueAt: null,
    };
}

/** Redondeo de medios hacia arriba, sin el error de los decimales binarios. */
const round = (value) => Math.round(Number(value.toFixed(6)));
const cents = (value) => Number(value.toFixed(2));

/** Los tres intervalos posibles de un repaso acertado. Siempre crecen: al menos un día más. */
function reviewIntervals({ intervalDays, easeFactor, dueOn }, config, today) {
    const late = Math.max(0, daysBetween(dueOn, today));
    const fit = (days, minimum) => Math.min(MAX_INTERVAL, Math.max(minimum, round(days * config.intervalModifier)));
    const hard = fit(intervalDays * HARD_FACTOR, intervalDays + 1);
    // haberla recordado aun con atraso cuenta a favor
    const good = fit((intervalDays + late / 2) * easeFactor, hard + 1);
    const easy = fit((intervalDays + late) * easeFactor * EASY_BONUS, good + 1);
    return { hard, good, easy };
}

/** Devuelve el nuevo estado; no modifica el recibido. */
export function schedule(srs, rating, config = SRS_DEFAULTS, now = new Date()) {
    const today = mexicoDay(now);
    const next = { ...srs, repetitions: rating === AGAIN ? 0 : srs.repetitions + 1 };

    /** Vuelve dentro de unos segundos; si eso cae en otro día, desde que empieza ese día. */
    const wait = (status, step, seconds) => {
        const at = +now + seconds * 1000;
        const dueOn = mexicoDay(new Date(at));
        return { ...next, status, step, dueOn, dueAt: dueOn === today ? at : midnight(dueOn) };
    };
    const review = (days, easeFactor = next.easeFactor) => {
        const intervalDays = Math.min(MAX_INTERVAL, days);
        return { ...next, status: 'review', step: 0, intervalDays, easeFactor, dueOn: addDays(today, intervalDays), dueAt: null };
    };

    if (srs.status === 'review') {
        if (rating === AGAIN) {
            next.lapses++;
            next.intervalDays = 1;
            next.easeFactor = Math.max(config.minEase, cents(srs.easeFactor - 0.2));
            return wait('relearning', 0, stepSeconds(config.relearningSteps)[0]);
        }
        const ease = {
            [HARD]: Math.max(config.minEase, cents(srs.easeFactor - 0.15)),
            [GOOD]: srs.easeFactor,
            [EASY]: cents(srs.easeFactor + 0.15),
        }[rating];
        return review(reviewIntervals(srs, config, today)[rating], ease);
    }

    const relearning = srs.status === 'relearning';
    const status = relearning ? 'relearning' : 'learning';
    const steps = stepSeconds(relearning ? config.relearningSteps : config.learningSteps);
    // el profesor pudo dejar menos pasos de los que había
    const step = Math.min(srs.step, steps.length - 1);
    if (!relearning) next.easeFactor = config.startingEase;

    if (rating === AGAIN) return wait(status, 0, steps[0]);
    if (rating === HARD) return wait(status, step, hardDelay(steps, step));
    if (rating === GOOD && step + 1 < steps.length) return wait(status, step + 1, steps[step + 1]);
    if (relearning) return review(srs.intervalDays + (rating === EASY ? 1 : 0));
    return review(rating === EASY ? config.easyDays : config.graduatingDays);
}

/**
 * Cómo se califica sola una respuesta comprobable. «mark» es como iba la tarjeta: 'failed',
 * 'almost' o nada. Un «casi» la recuerda a medias; tras un fallo, corregirla ya es «Bien».
 */
export function autoRating(correct, mark) {
    if (!correct) return AGAIN;
    return mark === 'almost' ? HARD : GOOD;
}

/* ---------- Botones ---------- */

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** Un intervalo corto para verlo («10m», «4 d») y completo para oírlo («10 minutos», «4 días»). */
export function describeDelay(seconds) {
    if (seconds < 60) return { short: `${seconds}s`, long: plural(seconds, 'segundo', 'segundos') };
    if (seconds < 3600) {
        const n = Math.round(seconds / 60);
        return { short: `${n}m`, long: plural(n, 'minuto', 'minutos') };
    }
    if (seconds < DAY) {
        const n = Math.round(seconds / 3600);
        return { short: `${n}h`, long: plural(n, 'hora', 'horas') };
    }
    const days = Math.round(seconds / DAY);
    if (days < 31) return { short: `${days} d`, long: plural(days, 'día', 'días') };
    if (days >= MAX_INTERVAL) return { short: '1 año', long: '1 año' };
    const months = String(Number((days / 30).toFixed(1)));
    return { short: `${months} mes${months === '1' ? '' : 'es'}`, long: `${months} ${months === '1' ? 'mes' : 'meses'}` };
}

/** Segundos hasta la próxima vez con cada calificación: { again, hard, good, easy }. */
export function previewDelays(srs, config = SRS_DEFAULTS, now = new Date()) {
    const relearning = srs.status === 'relearning' || srs.status === 'review';
    const steps = stepSeconds(relearning ? config.relearningSteps : config.learningSteps);
    const step = Math.min(srs.step, steps.length - 1);
    return Object.fromEntries(RATINGS.map((rating) => {
        const next = schedule(srs, rating, config, now);
        if (next.status === 'review') return [rating, next.intervalDays * DAY];
        // el paso completo, aunque al cruzar la medianoche vuelva a primera hora
        return [rating, rating === HARD ? hardDelay(steps, step) : steps[next.step]];
    }));
}

/* ---------- Cola ---------- */

const isLearning = ({ status }) => status === 'learning' || status === 'relearning';

/**
 * Las que se pueden ver ahora, en orden: en aprendizaje cuyo momento ya llegó, por repasar (la que
 * lleva más tiempo esperando primero) y nuevas. Al final, las de aprendizaje a las que les falta
 * poco (learnAheadMinutes): así nadie se queda esperando un reloj. Cada una es { srs, position };
 * position decide entre iguales.
 */
export function buildQueue(cards, now = new Date(), config = SRS_DEFAULTS) {
    const today = mexicoDay(now);
    const limit = +now + config.learnAheadMinutes * 60000;
    const group = ({ srs }) => {
        if (isLearning(srs)) return srs.dueAt <= +now ? 0 : 3;
        return srs.status === 'new' ? 2 : 1;
    };
    return cards
        .filter(({ srs }) => srs.status === 'new' || (srs.dueOn <= today && (!isLearning(srs) || srs.dueAt <= limit)))
        .sort((a, b) => group(a) - group(b)
            || (a.srs.dueAt ?? 0) - (b.srs.dueAt ?? 0)
            || String(a.srs.dueOn ?? '').localeCompare(String(b.srs.dueOn ?? ''))
            || a.position - b.position);
}

/** La que sigue, o null. No repite la que se acaba de ver («lastId») si solo se adelanta el reloj. */
export function pickNext(cards, lastId = null, now = new Date(), config = SRS_DEFAULTS) {
    const [first = null, second] = buildQueue(cards, now, config);
    const early = first && isLearning(first.srs) && first.srs.dueAt > +now;
    return early && first.id === lastId && second ? second : first;
}

/** Aciertos que le faltan a una tarjeta para dejar de salir hoy. */
export function stepsLeft(srs, config = SRS_DEFAULTS) {
    if (srs.status === 'review') return 1;
    const { length } = stepSeconds(srs.status === 'relearning' ? config.relearningSteps : config.learningSteps);
    return Math.max(1, length - srs.step);
}

/**
 * Instancia nueva de la plantilla, distinta de la última que se mostró. math-engine
 * lo intenta 100 veces; si solo hay una combinación posible, la repite.
 */
export function nextInstance(template, seed = Math.floor(Math.random() * 2 ** 31)) {
    return generate(template, { seed, avoidSignature: template.srs.lastInstanceSignature });
}
