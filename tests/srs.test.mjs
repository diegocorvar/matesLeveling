/* Repetición espaciada: lo que la interfaz usa de srs.js. Que coincida con el SQL lo ve parity. */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    SRS_DEFAULTS, autoRating, buildQueue, cleanSteps, describeDelay, newSrs, pickNext, previewDelays, schedule, stepsLeft,
} from '../assets/js/srs.js';

const NOW = new Date('2026-12-23T18:00:00Z'); // mediodía en Ciudad de México
const DAY = 86400;
const review = (intervalDays, dueOn, easeFactor = 2.5) => ({ ...newSrs(), status: 'review', intervalDays, dueOn, easeFactor, repetitions: 3 });
const shown = (srs, config) => Object.values(previewDelays(srs, config, NOW)).map((seconds) => describeDelay(seconds).short);

test('una nueva ofrece los intervalos de Anki', () => {
    assert.deepEqual(shown(newSrs()), ['1m', '6m', '10m', '4 d']);
});

test('una nueva se gradúa al completar los dos pasos, con facilidad 2.5', () => {
    const first = schedule(newSrs(), 'good', SRS_DEFAULTS, NOW);
    assert.deepEqual([first.status, first.step, first.dueAt - NOW], ['learning', 1, 600000]);
    const done = schedule(first, 'good', SRS_DEFAULTS, NOW);
    assert.deepEqual([done.status, done.intervalDays, done.easeFactor, done.dueOn], ['review', 1, 2.5, '2026-12-24']);
});

test('un repaso puntual: difícil ×1.2, bien ×2.5, fácil ×2.5×1.3', () => {
    assert.deepEqual(shown(review(10, '2026-12-23')), ['10m', '12 d', '25 d', '1.1 meses']);
});

test('una tarjeta con un año de atraso sigue en la cola, y el atraso alarga su intervalo', () => {
    const late = review(10, '2025-12-23');
    assert.equal(buildQueue([{ srs: late, position: 1 }], NOW).length, 1);
    assert.ok(schedule(late, 'good', SRS_DEFAULTS, NOW).intervalDays > schedule(review(10, '2026-12-23'), 'good', SRS_DEFAULTS, NOW).intervalDays);
});

test('fallar un repaso: facilidad −0.20, a reaprender y de vuelta a 1 día', () => {
    const failed = schedule(review(40, '2026-12-23'), 'again', SRS_DEFAULTS, NOW);
    assert.deepEqual([failed.status, failed.easeFactor, failed.lapses], ['relearning', 2.3, 1]);
    const back = schedule(failed, 'good', SRS_DEFAULTS, NOW);
    assert.deepEqual([back.status, back.intervalDays, back.easeFactor], ['review', 1, 2.3]);
    assert.equal(schedule(review(40, '2026-12-23', 1.3), 'again', SRS_DEFAULTS, NOW).easeFactor, 1.3, 'nunca baja del mínimo');
});

test('la cola: pasos que ya tocan, repasos, nuevas y, al final, pasos adelantados', () => {
    const step = (seconds) => ({ ...newSrs(), status: 'learning', dueOn: '2026-12-23', dueAt: +NOW + seconds * 1000 });
    const cards = [
        { id: 'adelantada', position: 1, srs: step(300) },
        { id: 'nueva', position: 2, srs: newSrs() },
        { id: 'repaso', position: 3, srs: review(5, '2026-12-20') },
        { id: 'toca', position: 4, srs: step(-10) },
        { id: 'mañana', position: 5, srs: review(5, '2026-12-24') },
        { id: 'en-una-hora', position: 6, srs: step(3600) },
    ];
    assert.deepEqual(buildQueue(cards, NOW).map(({ id }) => id), ['toca', 'repaso', 'nueva', 'adelantada']);
});

test('adelantar pasos no repite la que se acaba de ver, salvo que sea la única', () => {
    const wait = (id, seconds, position) => ({ id, position, srs: { ...newSrs(), status: 'learning', dueOn: '2026-12-23', dueAt: +NOW + seconds * 1000 } });
    const [a, b] = [wait('a', 60, 1), wait('b', 600, 2)];
    assert.equal(pickNext([a, b], 'a', NOW).id, 'b');
    assert.equal(pickNext([a], 'a', NOW).id, 'a');
    assert.equal(pickNext([], 'a', NOW), null);
});

test('cuántos aciertos faltan hoy', () => {
    assert.equal(stepsLeft(newSrs()), 2);
    assert.equal(stepsLeft({ ...newSrs(), status: 'learning', step: 1 }), 1);
    assert.equal(stepsLeft(review(5, '2026-12-23')), 1);
});

test('las evaluables se califican solas: fallo, «casi» y acierto', () => {
    assert.deepEqual([autoRating(false), autoRating(true, 'almost'), autoRating(true), autoRating(true, 'failed')], ['again', 'hard', 'good', 'good']);
});

test('los pasos se escriben con s, m, h o d', () => {
    assert.equal(cleanSteps(' 1M,  10m '), '1m 10m');
    for (const text of ['', '10', '10 minutos', '0m', 'm10']) assert.equal(cleanSteps(text), null, text);
});

test('los intervalos se leen completos en voz alta', () => {
    const cases = { 60: ['1m', '1 minuto'], [3 * 3600]: ['3h', '3 horas'], [DAY]: ['1 d', '1 día'], [30 * DAY]: ['30 d', '30 días'], [135 * DAY]: ['4.5 meses', '4.5 meses'], [365 * DAY]: ['1 año', '1 año'] };
    for (const [seconds, [short, long]] of Object.entries(cases)) assert.deepEqual(describeDelay(Number(seconds)), { short, long });
});
