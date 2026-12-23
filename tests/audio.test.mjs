/*
 * Qué voz suena en cada momento. Sin dependencias:
 *
 *     node --test
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sessionPool, verdictPool } from '../assets/js/audio.js';
import { completeSession, recordFail, recordGood } from '../assets/js/gamification.js';

const DAY = '2026-12-16';
const newProfile = () => ({ points: 0, stars: 0, perfects: 0, sessions: [], openSession: null, week: null });

/**
 * Juega una sesión. «attempts» es la lista en orden de [tarjeta, acertó]; devuelve las
 * carpetas que habrían sonado en cada respuesta y al terminar.
 */
function play(attempts, { selfGraded = false } = {}) {
    const profile = newProfile();
    const voices = attempts.map(([id, ok]) => {
        const before = profile.openSession?.cards[id];
        if (ok) recordGood(profile, id, { selfGraded, today: DAY, loaded: 10 });
        else recordFail(profile, id, { selfGraded, today: DAY });
        return verdictPool(!ok, before);
    });
    return { voices, end: sessionPool(completeSession(profile, DAY)) };
}

test('una sola tarjeta fallada y luego corregida: remontada, nunca ánimo', () => {
    const { voices, end } = play([['a', false], ['a', true]]);
    assert.deepEqual(voices, ['card/incorrect', 'card/corrected']);
    assert.equal(end, 'session/comeback');
});

test('varias falladas y todas corregidas: remontada', () => {
    const { end } = play([['a', false], ['b', false], ['c', false], ['a', true], ['b', true], ['c', true]]);
    assert.equal(end, 'session/comeback');
});

test('dos fallos seguidos en la misma tarjeta: al segundo suena el ánimo', () => {
    const { voices, end } = play([['a', false], ['a', false], ['a', false], ['a', true]]);
    assert.deepEqual(voices, ['card/incorrect', 'session/retry', 'session/retry', 'card/corrected']);
    assert.equal(end, 'session/comeback');
});

test('fallar tarjetas distintas no cuenta como racha', () => {
    const { voices } = play([['a', false], ['b', false], ['a', true], ['b', true]]);
    assert.deepEqual(voices.slice(0, 2), ['card/incorrect', 'card/incorrect']);
});

test('acertar y volver a fallar reinicia la racha', () => {
    const { voices } = play([['a', false], ['a', true], ['a', false], ['a', true]]);
    assert.equal(voices[2], 'card/incorrect');
});

test('cuatro de cinco a la primera: bien', () => {
    const { end } = play([['a', true], ['b', true], ['c', true], ['d', true], ['e', false], ['e', true]]);
    assert.equal(end, 'session/good');
});

test('sin fallos y con alguna evaluable: perfecto', () => {
    assert.equal(play([['a', true], ['b', true]]).end, 'session/perfect');
});

test('sin fallos pero solo autoevaluación: bien, no perfecto', () => {
    assert.equal(play([['a', true]], { selfGraded: true }).end, 'session/good');
});

test('mitad a la primera y un solo corregido: aceptable', () => {
    assert.equal(play([['a', true], ['b', false], ['b', true]]).end, 'session/ok');
});

test('extendida sin fallos: bien, sin prometer un Perfect', () => {
    assert.equal(sessionPool({ firstTry: 3, corrected: 0, evaluable: 3, flawless: true, kind: 'extended' }), 'session/good');
});
