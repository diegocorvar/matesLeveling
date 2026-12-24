/* Lo que las celebraciones deciden sin navegador ni Supabase: agrupar, textos y qué toca en el estudio. */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_SINGLE_ACHIEVEMENTS, VOICE_FOLDERS, dayRange, describe, digest, toSteps, wonIn } from '../assets/js/celebrations.js';
import { POOLS } from '../assets/js/audio.js';

const award = (kind, source, amount, dates = ['2026-12-23'], refs = dates.map((_, i) => `${kind}:${source}:${i}`)) => (
    { kind, source, amount, awarded_on: dates, title: null, refs });
const badge = (title) => ({ kind: 'achievement', source: null, amount: null, title, description: `${title}.`, rarity: 'epic', icon_key: 'knot', refs: [`achievement:${title}`] });
const rank = { kind: 'rank_up', source: null, amount: null, title: 'Sabia Astral', theme_key: 'astral', refs: ['rank:7'] };

test('las fechas se leen en español, sin repetir y sin correrse de día', () => {
    assert.equal(dayRange(['2026-12-23']), 'el 23 de diciembre');
    assert.equal(dayRange(['2026-12-23', '2026-12-21', '2026-12-23']), 'el 21 y el 23 de diciembre');
    assert.equal(dayRange(['2026-12-18', '2026-12-21', '2026-12-23']), 'del 18 al 23 de diciembre');
    assert.equal(dayRange(['2026-11-30', '2026-12-02']), 'el 30 de noviembre y el 2 de diciembre');
    assert.equal(dayRange(['2026-11-30', '2026-12-01', '2026-12-02']), 'del 30 de noviembre al 2 de diciembre');
});

test('puntos de clase: la suma, la fecha y cuántos premios fueron', () => {
    const many = describe(award('points_class', 'class', 15, ['2026-12-21', '2026-12-23']));
    assert.equal(many.title, '+15 pts en clase');
    assert.equal(many.text, 'Sumados por el profe el 21 y el 23 de diciembre.');
    assert.equal(many.note, '2 premios en clase');
    const one = describe(award('points_class', 'class', 1));
    assert.deepEqual([one.title, one.spoken, one.note], ['+1 pt en clase', '1 punto más en clase', '']);
});

test('Perfect y estrella dicen de dónde vienen', () => {
    assert.equal(describe(award('perfect', 'app', 1)).title, 'Perfect en la app');
    assert.equal(describe(award('perfect', 'class', 1)).title, 'Perfect de clase');
    assert.equal(describe(award('perfect', 'class', 3)).title, '3 Perfects de clase');
    assert.equal(describe(award('star', 'app', 1)).tag, 'Estrella semanal');
    assert.equal(describe(award('star', 'class', 1)).tag, 'Otorgada en clase');
    assert.equal(describe(award('star', 'app', 2)).title, '¡Ganaste 2 estrellas!');
});

test('rango y logro llevan su nombre', () => {
    assert.equal(describe(rank).name, 'Sabia Astral');
    assert.deepEqual([describe(badge('Nudo desatado')).name, describe(badge('Nudo desatado')).tag], ['Nudo desatado', 'Épico']);
});

test('hasta tres logros van uno por uno; más, juntos, sin perder ningún ref', () => {
    const badges = Array.from({ length: MAX_SINGLE_ACHIEVEMENTS + 1 }, (_, i) => badge(`L${i}`));
    assert.equal(toSteps([rank, ...badges.slice(1)]).length, 1 + MAX_SINGLE_ACHIEVEMENTS);
    const steps = toSteps([rank, ...badges]);
    assert.deepEqual(steps.map((step) => step.kind), ['rank_up', 'achievements']);
    assert.deepEqual(steps.at(-1).refs, badges.flatMap((event) => event.refs));
    assert.equal(describe(steps.at(-1)).title, '¡4 logros nuevos!');
});

test('el aviso resume lo que hay', () => {
    assert.equal(digest([award('points_class', 'class', 15), award('perfect', 'app', 1), award('perfect', 'class', 2), award('star', 'class', 1), rank, badge('a'), badge('b')]),
        '+15 pts, 3 Perfects, 1 estrella, nuevo rango y 2 logros');
    assert.equal(digest([badge('a')]), '1 logro');
});

test('el estudio celebra solo lo de esa sesión; lo de clase espera al inicio', () => {
    const events = [award('points_class', 'class', 5), award('perfect', 'app', 1), award('perfect', 'class', 1),
        award('star', 'app', 1), award('star', 'class', 1), rank, badge('nuevo'), badge('Pluma del maestro')];
    const kinds = (summary) => wonIn({ perfect: false, stars: 0, rankUp: false, achievements: [], ...summary }, events)
        .map((event) => event.title ?? `${event.kind}:${event.source}`);
    assert.deepEqual(kinds({ perfect: true, stars: 1, rankUp: true, achievements: [{ title: 'nuevo' }] }),
        ['perfect:app', 'star:app', 'Sabia Astral', 'nuevo']);
    assert.deepEqual(kinds({}), []);
});

test('las voces de las celebraciones existen', () => {
    for (const folder of VOICE_FOLDERS) assert.ok(POOLS[folder], folder);
});
