/* Los gestos de las criaturas sin navegador: cuál toca, cada cuánto, y que el dibujo siempre vuelva a su sitio. */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EMOTE_KEYS, GESTURES, TIMING, createGestureLoop, emoteSvg, idleDelay, isSleepy, pickDelay, pickEmote, pickGesture } from '../assets/js/pet-gestures.js';

/** Azar que se puede repetir. */
function dice(seed = 7) {
    let state = seed;
    return () => {
        state = (state * 16807) % 2147483647;
        return state / 2147483647;
    };
}

/** Un reloj de mentira para los temporizadores. */
function clock() {
    const timers = new Map();
    let now = 0;
    let serial = 0;
    return {
        set: (run, ms) => { timers.set(++serial, { run, at: now + ms }); return serial; },
        clear: (id) => timers.delete(id),
        get pending() { return timers.size; },
        advance(ms) {
            const end = now + ms;
            for (;;) {
                const [due] = [...timers].filter(([, timer]) => timer.at <= end).sort((a, b) => a[1].at - b[1].at);
                if (!due) break;
                timers.delete(due[0]);
                now = due[1].at;
                due[1].run();
            }
            now = end;
        },
    };
}

test('ningún gesto se repite dos veces seguidas', () => {
    const random = dice();
    for (const mood of [{}, { flying: true }, { discreet: true }, { discreet: true, flying: true }, { sleepy: true }]) {
        const seen = new Set();
        let last = null;
        for (let i = 0; i < 500; i++) {
            const name = pickGesture(last, mood, random);
            assert.ok(GESTURES[name], name);
            assert.notEqual(name, last, JSON.stringify(mood));
            assert.notEqual(name, 'cheer', 'ese es solo al tocarla');
            seen.add(name);
            last = name;
        }
        assert.ok(seen.size >= 2);
    }
    // aunque el azar dé un extremo
    for (const edge of [() => 0, () => 0.9999999, () => 1]) assert.ok(GESTURES[pickGesture('hop', {}, edge)]);
});

test('las que vuelan flotan y las demás rebotan', () => {
    const names = (mood) => new Set(Array.from({ length: 200 }, dice()).map((value) => pickGesture(null, mood, () => value)));
    assert.deepEqual([...names({})].sort(), ['bounce_double', 'hop', 'tilt', 'wiggle']);
    assert.deepEqual([...names({ flying: true })].sort(), ['float_bob', 'hop', 'tilt', 'wiggle']);
});

/** Los cuadros de todos los gestos, hacia los dos lados. */
const frames = Object.entries(GESTURES).flatMap(([name, { body, shadow }]) => [body(1), body(-1), ...(shadow ? [shadow()] : [])].map((list) => ({ name, list })));

test('empiezan y terminan en reposo, y solo mueven transform y opacity', () => {
    for (const { name, list } of frames) {
        assert.equal(list[0].transform, 'none', name);
        assert.equal(list.at(-1).transform, 'none', name);
        assert.equal(list.at(-1).opacity ?? 1, 1, name);
        for (const frame of list) {
            for (const key of Object.keys(frame)) assert.ok(['transform', 'opacity', 'offset', 'easing'].includes(key), `${name}: ${key}`);
        }
        const offsets = list.map((frame) => frame.offset).filter((offset) => offset !== undefined);
        assert.deepEqual(offsets, [...offsets].sort((a, b) => a - b), name);
    }
});

test('nunca se voltean en espejo', () => {
    for (const { name, list } of frames) {
        for (const { transform } of list) {
            for (const [, fn, args] of transform.matchAll(/(scale[XY]?|rotateY|matrix(?:3d)?)\(([^)]*)\)/g)) {
                assert.ok(fn.startsWith('scale'), `${name}: ${transform}`);
                for (const value of args.split(',').map(Number)) assert.ok(value > 0.5 && value < 1.5, `${name}: ${transform}`);
            }
            for (const [, turn] of transform.matchAll(/rotate\((-?[\d.]+)deg\)/g)) assert.ok(Math.abs(turn) <= 4, `${name}: ${transform}`);
        }
    }
    for (const file of ['assets/js/pet-motion.js', 'assets/js/pet-gestures.js', 'assets/css/sprites.css', 'assets/css/pets.css']) {
        assert.doesNotMatch(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'), /scaleX?\(\s*-/, file);
    }
});

test('la sombra se achica y se aclara al despegar', () => {
    for (const name of ['hop', 'bounce_double', 'float_bob', 'cheer']) {
        const top = GESTURES[name].shadow().reduce((a, b) => (b.opacity < a.opacity ? b : a));
        assert.ok(top.opacity < 1 && top.opacity > 0.4, name);
        assert.ok(Number(top.transform.match(/scaleX\(([\d.]+)\)/)[1]) < 1, name);
    }
});

test('los tiempos quedan dentro de lo previsto', () => {
    assert.deepEqual([TIMING.hero, TIMING.grid, TIMING.sleepyAfter], [[7000, 16000], [12000, 20000], 45000]);
    const random = dice();
    for (const range of [TIMING.hero, TIMING.grid]) {
        const delays = Array.from({ length: 500 }, () => pickDelay(range, random));
        assert.ok(Math.min(...delays) >= range[0] && Math.max(...delays) <= range[1]);
        assert.ok(new Set(delays).size > 100);
    }
    assert.equal(isSleepy(0, 45000), false);
    assert.equal(isSleepy(0, 45001), true);
});

test('con sueño siempre sale zZ; si no, a veces otro símbolo', () => {
    const random = dice();
    assert.equal(pickEmote({ sleepy: true }, random), 'sleep');
    const seen = new Set(Array.from({ length: 300 }, () => pickEmote({}, random)));
    assert.deepEqual([...seen].sort(), ['heart', 'note', 'star', null].sort());
    for (const key of [...EMOTE_KEYS, 'spark']) assert.match(emoteSvg(key), /^<svg viewBox="0 0 \d+ \d+".*<path d="M/);
});

test('las criaturas vecinas de la colección no respiran a compás', () => {
    const delays = Array.from({ length: 15 }, (_, i) => idleDelay(i));
    delays.forEach((delay, i) => {
        assert.match(delay, /^-?\d+(\.\d+)?s$/);
        const seconds = parseFloat(delay);
        assert.ok(seconds <= 0 && seconds > -1.1, delay);
        if (i) assert.notEqual(delay, delays[i - 1]);
    });
});

/** Un ciclo con su reloj y sus condiciones, como las mira pet-motion.js. */
function loopWith(conditions, play = (last) => pickGesture(last)) {
    const time = clock();
    const played = [];
    const loop = createGestureLoop({
        delay: TIMING.hero, random: dice(), set: time.set, clear: time.clear,
        canMove: () => !conditions.paused && !conditions.reduced && !conditions.hidden,
        play(last) {
            const name = play(last);
            played.push(name);
            return name;
        },
    });
    return { loop, time, played };
}

test('un gesto cada 7 a 16 segundos', () => {
    const { loop, time, played } = loopWith({});
    loop.sync();
    loop.sync();
    assert.equal(time.pending, 1, 'sincronizar de más no suma temporizadores');
    time.advance(6999);
    assert.equal(played.length, 0);
    time.advance(600000);
    assert.ok(played.length >= 600 / 16 && played.length <= 607 / 7, played.length);
    played.forEach((name, i) => { if (i) assert.notEqual(name, played[i - 1]); });
});

for (const [name, condition] of [['la pausa', 'paused'], ['la pestaña oculta', 'hidden'], ['el movimiento reducido', 'reduced']]) {
    test(`${name} quita los temporizadores, y al volver sigue`, () => {
        const conditions = {};
        const { loop, time, played } = loopWith(conditions);
        loop.sync();
        time.advance(60000);
        const before = played.length;
        assert.ok(before > 0);
        conditions[condition] = true;
        loop.sync();
        assert.equal(time.pending, 0);
        assert.equal(loop.waiting, false);
        time.advance(600000);
        assert.equal(played.length, before);
        conditions[condition] = false;
        loop.sync();
        assert.equal(time.pending, 1);
        time.advance(6000);
        assert.equal(played.length, before, 'no recupera los que se perdió');
        time.advance(20000);
        assert.ok(played.length > before);
    });
    test(`${name} desde el principio: ni un temporizador`, () => {
        const { loop, time, played } = loopWith({ [condition]: true });
        loop.sync();
        time.advance(600000);
        assert.equal(time.pending + played.length, 0);
    });
}

test('si cambia sin avisar, el siguiente turno ya no se mueve', () => {
    const conditions = {};
    const { loop, time, played } = loopWith(conditions);
    loop.sync();
    conditions.paused = true;
    time.advance(60000);
    assert.equal(played.length + time.pending, 0);
});

test('sin nadie a la vista espera su turno y recuerda el último gesto', () => {
    let free = true;
    const lasts = [];
    const { loop, time } = loopWith({}, (last) => { lasts.push(last); return free ? 'hop' : null; });
    loop.sync();
    time.advance(17000);
    free = false;
    time.advance(40000);
    assert.ok(lasts.length > 2 && lasts.slice(1).every((last) => last === 'hop'));
    assert.equal(time.pending, 1);
});
