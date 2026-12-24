/*
 * Qué voz suena en cada momento. Sin dependencias:
 *
 *     node --test
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { POOLS, SFX, clipsOf, createQueue, cryOf, endPools, fileAndRate, sessionPool, verdictPool } from '../assets/js/audio.js';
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

test('los logros suenan al final, después del resultado y los demás hitos, y una sola vez', () => {
    const summary = { firstTry: 5, corrected: 0, evaluable: 5, flawless: true, stars: 1, achievements: [{}, {}] };
    assert.deepEqual(endPools(summary, { rankUp: true }),
        ['session/perfect', 'milestone/rank_up', 'milestone/star', 'milestone/achievement']);
    assert.deepEqual(endPools({ ...summary, stars: 0, achievements: [] }), ['session/perfect']);
    // una base sin la migración de logros no manda la lista
    assert.deepEqual(endPools({ ...summary, stars: 0, achievements: undefined }), ['session/perfect']);
});

test('la cola no empieza una voz hasta que termina la anterior', async () => {
    const log = [];
    let done = null;
    const queue = createQueue((clip, end) => {
        log.push(clip);
        done = end;
        return { cancel() {} };
    }, () => 1);
    queue.add('resultado', 'logro');
    assert.deepEqual(log, ['resultado']);
    done();
    await new Promise((resolve) => { setTimeout(resolve, 20); });
    assert.deepEqual(log, ['resultado', 'logro']);
});

test('cada sonido declarado tiene su archivo, y cada efecto generado está declarado', () => {
    const effects = Object.entries(SFX).flatMap(([folder, names]) => names.map((name) => `${folder}/${name}`));
    for (const clip of [...Object.keys(POOLS).flatMap(clipsOf), ...effects]) {
        assert.ok(existsSync(new URL(`../assets/audio/${clip}.mp3`, import.meta.url)), clip);
    }
    for (const folder of Object.keys(SFX)) {
        const files = readdirSync(new URL(`../assets/audio/${folder}`, import.meta.url)).map((name) => name.replace('.mp3', ''));
        assert.deepEqual(files.sort(), [...SFX[folder]].sort(), folder);
    }
});

test('el grito es el mismo archivo en las tres etapas, cada vez más grave', () => {
    const stages = [1, 2, 3].map((stage) => fileAndRate(cryOf('zorro_grafito', stage)));
    assert.deepEqual([...new Set(stages.map(({ file }) => file))], ['sfx/pets/zorro_grafito']);
    assert.deepEqual(stages.map(({ rate }) => rate), [1.14, 1, 0.88]);
    assert.equal(fileAndRate('session/ok/no_esta_mal').rate, 1);
});

test('los efectos no son voces: no se descargan con la página', () => {
    assert.ok(Object.keys(POOLS).every((folder) => !folder.startsWith('sfx/')));
});
