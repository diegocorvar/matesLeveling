// El aviso breve: uno solo a la vez, con su cuenta.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { BRIEF_MS, FADE_MS, LONG_MS, createNotice } from '../assets/js/notice.js';

/** Un reloj a mano: tick(ms) adelanta el tiempo y dispara lo que toque. */
function setup() {
    const painted = [];
    const timers = new Map();
    let [now, id] = [0, 0];
    const say = createNotice((state) => painted.push(state), {
        setTimer: (run, ms) => { timers.set(++id, { run, at: now + ms }); return id; },
        clearTimer: (which) => timers.delete(which),
    });
    const tick = (ms) => {
        const until = now + ms;
        for (;;) {
            const next = [...timers].filter(([, { at }]) => at <= until).sort((a, b) => a[1].at - b[1].at)[0];
            if (!next) break;
            timers.delete(next[0]);
            now = next[1].at;
            next[1].run();
        }
        now = until;
    };
    return { say, tick, timers, painted, last: () => painted.at(-1) };
}

test('aparece, se queda 2.2 s, se desvanece y se vacía', () => {
    const { say, tick, last, timers } = setup();
    say('Te faltan 25', { brief: true });
    assert.deepEqual(last(), { text: 'Te faltan 25', failed: false, brief: true, shown: true });
    tick(BRIEF_MS - 1);
    assert.equal(last().shown, true);
    tick(1);
    assert.deepEqual([last().text, last().shown], ['Te faltan 25', false], 'el texto sigue mientras se va');
    tick(FADE_MS);
    assert.deepEqual([last().text, last().shown], ['', false]);
    assert.equal(timers.size, 0);
});

test('tocar muchas veces no amontona avisos: sustituye y vuelve a contar', () => {
    const { say, tick, last, timers } = setup();
    for (let i = 0; i < 5; i++) {
        say('Te faltan 25', { brief: true });
        tick(1000);
        assert.equal(timers.size, 1, 'un solo temporizador');
    }
    tick(BRIEF_MS - 1001);
    assert.equal(last().shown, true, 'cuenta desde el último toque');
    say('Te faltan 100', { brief: true });
    assert.equal(last().text, 'Te faltan 100');
    tick(BRIEF_MS + FADE_MS);
    assert.equal(last().text, '');
});

test('tocarlo mientras se desvanece lo trae de vuelta', () => {
    const { say, tick, last, timers } = setup();
    say('Te faltan 25', { brief: true });
    tick(BRIEF_MS + FADE_MS / 2);
    say('Te faltan 25', { brief: true });
    tick(FADE_MS);
    assert.deepEqual([last().text, last().shown, timers.size], ['Te faltan 25', true, 1]);
});

test('un mensaje normal dura más, y uno vacío lo quita ya', () => {
    const { say, tick, last, timers } = setup();
    say('No hay conexión.', { failed: true });
    tick(BRIEF_MS + FADE_MS);
    assert.deepEqual(last(), { text: 'No hay conexión.', failed: true, brief: false, shown: true });
    assert.ok(LONG_MS > BRIEF_MS);
    say('');
    assert.deepEqual([last().text, last().shown, timers.size], ['', false, 0]);
});

test('el CSS se desvanece en ese mismo tiempo', () => {
    const css = readFileSync(new URL('../assets/css/styles.css', import.meta.url), 'utf8');
    assert.match(css, new RegExp(`transition: opacity ${FADE_MS / 1000}s`));
});
