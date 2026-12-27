import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MAX_LEVEL, levelFor, levelHint, levelThreshold, levelUp } from '../assets/js/levels.js';
import { RANKS } from '../assets/js/gamification.js';

/** Lo que pide el último rango en la semilla de la base. */
const seed = readFileSync(new URL('../supabase/seed.sql', import.meta.url), 'utf8');
const TOP = Math.max(...[...seed.matchAll(/^\s*\('\w+',\s*(\d+), '/gm)].map(([, points]) => Number(points)));
/** Otros últimos rangos que el profesor podría poner. */
const TOPS = [99, 100, 101, 150, 333, 1000, 2300, TOP, 5000, 12345, 100000];
const levels = Array.from({ length: MAX_LEVEL }, (_, i) => i + 1);

test('el último rango de la semilla es el de la vista previa', () => {
    assert.equal(TOP, 3500);
    assert.equal(RANKS.at(-1).min, TOP);
});

test('la tabla de niveles con el último rango en 3500', () => {
    const table = [1, 2, 5, 10, 25, 50, 75, 90, 99, 100].map((level) => levelThreshold(level, TOP));
    assert.deepEqual(table, [0, 4, 33, 108, 448, 1262, 2295, 2999, 3449, 3500]);
});

test('empieza en 0, termina en el último rango y siempre sube, con cualquier último rango', () => {
    for (const top of TOPS) {
        const thresholds = levels.map((level) => levelThreshold(level, top));
        assert.equal(thresholds[0], 0);
        assert.equal(thresholds.at(-1), top);
        for (const [i, points] of thresholds.entries()) {
            assert.ok(Number.isInteger(points), `${top}: el nivel ${i + 1} pide ${points}`);
            if (i) assert.ok(points > thresholds[i - 1], `${top}: el nivel ${i + 1} pide lo mismo que el ${i}`);
        }
    }
});

test('cada tramo cuesta parecido o más que el anterior: ningún nivel se siente un retroceso', () => {
    const costs = levels.slice(1).map((level) => levelThreshold(level, TOP) - levelThreshold(level - 1, TOP));
    // el redondeo puede quitar un punto, no más
    for (const [i, cost] of costs.entries()) if (i) assert.ok(cost >= costs[i - 1] - 1, `del ${i + 1} al ${i + 2}: ${cost}`);
    assert.ok(costs[0] >= 3 && costs[0] <= 6, `el primero cuesta ${costs[0]}`);
    assert.ok(costs.at(-1) / TOP > 0.01 && costs.at(-1) / TOP < 0.02, `el último cuesta ${costs.at(-1)}`);
});

test('justo en el umbral se sube, y un punto antes todavía no', () => {
    for (const top of TOPS) {
        for (const level of levels.slice(1)) {
            const at = levelThreshold(level, top);
            assert.equal(levelFor(at, top).level, level);
            assert.equal(levelFor(at - 1, top).level, level - 1);
            assert.equal(levelFor(at - 1, top).missing, 1);
        }
    }
});

test('0 puntos es el nivel 1, con la barra vacía', () => {
    assert.deepEqual(levelFor(0, TOP), { level: 1, isMax: false, missing: 4, progressPct: 0 });
});

test('un punto antes del último rango es el 99; de ahí en adelante, el 100 y no más', () => {
    for (const top of TOPS) {
        assert.equal(levelFor(top - 1, top).level, 99);
        assert.equal(levelFor(top - 1, top).isMax, false);
        for (const points of [top, top + 1, top * 3, 1e9, Infinity]) {
            assert.deepEqual(levelFor(points, top), { level: 100, isMax: true, missing: 0, progressPct: 100 });
        }
    }
});

test('el avance va de 0 a 100, crece dentro del nivel y solo llega a 100 en el máximo', () => {
    let before = levelFor(0, TOP);
    for (let points = 1; points <= TOP + 50; points++) {
        const now = levelFor(points, TOP);
        assert.ok(Number.isInteger(now.progressPct) && now.progressPct >= 0 && now.progressPct <= 100);
        assert.equal(now.progressPct === 100, now.isMax);
        assert.ok(now.level === before.level ? now.progressPct >= before.progressPct : now.level === before.level + 1);
        before = now;
    }
});

test('puntos negativos o que no son un número cuentan como 0', () => {
    for (const points of [-1, -3500, -Infinity, NaN, undefined, null, 'x']) assert.deepEqual(levelFor(points, TOP), levelFor(0, TOP));
});

test('sin un último rango con qué medir no se inventa un nivel', () => {
    for (const top of [undefined, null, NaN, 0, -100, Infinity]) assert.equal(levelFor(500, top), null);
});

test('un último rango de menos de 99 puntos cuenta como 99: un punto por nivel', () => {
    assert.deepEqual(levels.map((level) => levelThreshold(level, 40)), levels.map((level) => level - 1));
    assert.equal(levelFor(40, 40).level, 41);
    assert.equal(levelFor(99, 40).isMax, true);
});

test('lo que se lee: plural, singular y máximo', () => {
    assert.equal(levelHint(levelFor(0, TOP)), 'Faltan 4 puntos para el nivel 2');
    assert.equal(levelHint(levelFor(3, TOP)), 'Falta 1 punto para el nivel 2');
    assert.equal(levelHint(levelFor(3449, TOP)), 'Faltan 51 puntos para el nivel 100');
    assert.equal(levelHint(levelFor(3500, TOP)), 'Nivel máximo');
});

/* ---------- Subir de nivel ---------- */

const CATALOG = RANKS.map(({ min }, i) => ({ min_points: min, theme_key: `tema${i}` }));
/** «1 → 3», o null si no sube. */
const jump = (points) => {
    const event = levelUp(points, CATALOG);
    return event && `${event.from.level} → ${event.to.level}`;
};

test('sin cruzar un umbral no hay subida; al cruzarlo, sí', () => {
    assert.equal(jump({ total: 3, gained: 3 }), null);
    assert.equal(jump({ total: 4, gained: 1 }), '1 → 2');
    assert.equal(jump({ total: 4, gained: 4 }), '1 → 2');
    assert.equal(jump({ total: 5, gained: 1 }), null);
});

test('varios niveles de golpe son una sola subida', () => {
    assert.equal(jump({ total: levelThreshold(3, TOP), gained: levelThreshold(3, TOP) }), '1 → 3');
    assert.equal(jump({ total: 3500, gained: 3500 }), '1 → 100');
});

test('99 → 100 es la última: en el 100 ya no se sube', () => {
    assert.equal(jump({ total: 3500, gained: 1 }), '99 → 100');
    assert.equal(levelUp({ total: 3500, gained: 1 }, CATALOG).to.isMax, true);
    assert.equal(jump({ total: 3600, gained: 50 }), null);
    assert.equal(jump({ total: 9000, gained: 5000 }), null);
});

test('un ajuste del profesor no se celebra: solo cuentan los puntos ganados', () => {
    // lo llevaron de 0 a 900 y no ganó nada
    assert.equal(jump({ total: 900, gained: 0 }), null);
    // el ajuste mueve el punto de partida, no el tamaño de la subida
    assert.equal(jump({ total: 903, gained: 3 }), null);
    assert.equal(levelUp({ total: 1262, gained: 3 }, CATALOG).from.level, 49);
    // le quitaron más de lo que ganó: parte de menos de 0
    assert.equal(jump({ total: 2, gained: 10 }), null);
    assert.equal(jump({ total: 4, gained: 10 }), '1 → 2');
});

test('negativos y lo que no es un número no celebran nada', () => {
    for (const bad of [NaN, undefined, 'x', Infinity]) {
        assert.equal(jump({ total: bad, gained: 5 }), null, `total ${bad}`);
        assert.equal(jump({ total: 100, gained: bad }), null, `gained ${bad}`);
        if (bad !== undefined) assert.equal(jump({ total: 100, gained: 50, later: bad }), null, `later ${bad}`);
    }
    assert.equal(jump({ total: 100, gained: -50 }), null);
    assert.equal(jump({ total: -100, gained: 50 }), null);
    for (const ranks of [undefined, null, []]) assert.equal(levelUp({ total: 100, gained: 100 }, ranks), null);
});

test('cada tramo se celebra una vez, repartido entre el estudio y el inicio', () => {
    // 20 de antes, 30 de clase sin ver y 14 de una sesión: 64 en total
    const study = levelUp({ total: 64, gained: 14, later: 30 }, CATALOG);
    const home = levelUp({ total: 64, gained: 30 }, CATALOG);
    assert.deepEqual([study.from, study.to], [levelFor(20, TOP), levelFor(34, TOP)]);
    assert.deepEqual(home.from, study.to);
    assert.deepEqual(home.to, levelFor(64, TOP));
    // y al revés: el inicio primero, con la sesión a medias
    const first = levelUp({ total: 64, gained: 30, later: 14 }, CATALOG);
    assert.deepEqual([first.from, first.to], [levelFor(20, TOP), levelFor(50, TOP)]);
    // al recargar ya no queda nada por ver
    assert.equal(jump({ total: 64, gained: 0 }), null);
});

test('lleva el color del rango que tenía antes de subir', () => {
    assert.equal(levelUp({ total: 100, gained: 10 }, CATALOG).theme_key, 'tema0');
    assert.equal(levelUp({ total: 110, gained: 10 }, CATALOG).theme_key, 'tema1');
    assert.equal(levelUp({ total: 5, gained: 50 }, CATALOG).theme_key, 'tema0');
});
