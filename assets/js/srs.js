/*
 * Repetición espaciada a nivel de plantilla, con dos calificaciones: «Otra vez» y «Bien».
 * Funciones puras sobre el objeto srs (newSrs): no tocan el DOM ni el almacenamiento.
 * La cola y las fechas del alumno las lleva el servidor: buildQueue y schedule son el modelo con
 * el que supabase/tests/parity.mjs lo compara.
 */

import { generate } from './math-engine.js';

export const AGAIN = 'again';
export const GOOD = 'good';

/** Días de los dos primeros aciertos seguidos; después se multiplica por easeFactor. */
const FIRST_INTERVALS = [1, 3];
const MIN_EASE = 1.3;
const EASE_PENALTY = 0.2;
const MAX_INTERVAL = 365;
/** Cuántas tarjetas pasan antes de que vuelva una fallada. */
export const REQUEUE_GAP = 3;

/** Repaso de una tarjeta nueva. */
export function newSrs() {
    return {
        status: 'new',
        intervalDays: 0,
        easeFactor: 2.5,
        repetitions: 0,
        lapses: 0,
        dueAt: null,
        lastInstanceSignature: null,
    };
}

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

const startOfDay = (date, offset = 0) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset);

export function isDue(srs, now = new Date()) {
    if (!srs || srs.status === 'new' || !srs.dueAt) return true;
    const due = new Date(srs.dueAt);
    return Number.isNaN(due.getTime()) || due <= now;
}

/** Cola del día: primero las falladas, después las vencidas (la más atrasada) y las nuevas. */
export function buildQueue(templates, now = new Date()) {
    const group = ({ srs }) => {
        if (srs.status === 'learning' || srs.status === 'relearning') return 0;
        return srs.status === 'new' ? 2 : 1;
    };
    return templates
        .filter((t) => isDue(t.srs, now))
        .sort((a, b) => group(a) - group(b)
            || String(a.srs.dueAt ?? '').localeCompare(String(b.srs.dueAt ?? ''))
            || String(a.createdAt).localeCompare(String(b.createdAt)));
}

/** Devuelve el nuevo estado; no modifica el recibido. */
export function schedule(srs, rating, now = new Date()) {
    if (rating === AGAIN) {
        const lapsed = srs.status === 'review';
        return {
            ...srs,
            status: lapsed || srs.status === 'relearning' ? 'relearning' : 'learning',
            repetitions: 0,
            intervalDays: 0,
            lapses: srs.lapses + (lapsed ? 1 : 0),
            easeFactor: lapsed ? Math.max(MIN_EASE, Number((srs.easeFactor - EASE_PENALTY).toFixed(2))) : srs.easeFactor,
            dueAt: now.toISOString(),
        };
    }
    const intervalDays = FIRST_INTERVALS[srs.repetitions]
        ?? Math.min(MAX_INTERVAL, Math.max(srs.intervalDays + 1, Math.round(srs.intervalDays * srs.easeFactor)));
    return {
        ...srs,
        status: 'review',
        repetitions: srs.repetitions + 1,
        intervalDays,
        dueAt: startOfDay(now, intervalDays).toISOString(),
    };
}

/**
 * Instancia nueva de la plantilla, distinta de la última que se mostró. math-engine
 * lo intenta 100 veces; si solo hay una combinación posible, la repite.
 */
export function nextInstance(template, seed = Math.floor(Math.random() * 2 ** 31)) {
    return generate(template, { seed, avoidSignature: template.srs.lastInstanceSignature });
}

/** Saca la primera de la cola y, si se falló, la vuelve a meter unas posiciones después. */
export function advance(queue, failed) {
    const [current, ...rest] = queue;
    if (failed) rest.splice(Math.min(rest.length, REQUEUE_GAP), 0, current);
    return rest;
}
