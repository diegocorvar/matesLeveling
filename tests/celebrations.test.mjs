/* Lo que las celebraciones deciden sin navegador ni Supabase: agrupar, textos y qué toca en el estudio. */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_CHESTS, MAX_SINGLE_ACHIEVEMENTS, VOICE_FOLDERS, classPoints, dayRange, describe, digest, revealOf, shakeOf, soundsOf, toSteps, withAchievements, withLevelUp, wonIn } from '../assets/js/celebrations.js';
import { POOLS, SFX, fileAndRate } from '../assets/js/audio.js';
import { levelUp } from '../assets/js/levels.js';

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

const TOPPED = [{ min_points: 0, theme_key: 'void' }, { min_points: 3500, theme_key: 'infinite' }];
const level = levelUp({ total: 16, gained: 16 }, TOPPED);

test('la subida de nivel va después de las estrellas y antes del rango, el cofre y los logros', () => {
    const chain = [award('points_class', 'class', 16), award('perfect', 'app', 1), award('star', 'app', 1), rank, chest(1), badge('a')];
    assert.deepEqual(withLevelUp(chain, level).map((event) => event.kind),
        ['points_class', 'perfect', 'star', 'level_up', 'rank_up', 'chest', 'achievement']);
    assert.deepEqual(withLevelUp([chain[0], chain[5]], level).map((event) => event.kind), ['points_class', 'level_up', 'achievement']);
    assert.deepEqual(withLevelUp([chain[0]], level).map((event) => event.kind), ['points_class', 'level_up']);
    assert.deepEqual(withLevelUp([], level).map((event) => event.kind), ['level_up']);
    assert.equal(withLevelUp(chain, null), chain);
});

test('la subida de nivel dice de cuál a cuál, aunque sean varios, y el 100 se dice distinto', () => {
    const texts = describe(level);
    assert.deepEqual([texts.title, ...texts.levels], ['¡Subiste de nivel!', 'Nivel 1', 'Nivel 3']);
    assert.match(texts.text, /^Falta(n \d+ puntos| 1 punto) para el nivel 4\.$/);
    assert.match(texts.spoken, /Del 1 al 3$/);
    const top = describe(levelUp({ total: 3500, gained: 10 }, TOPPED));
    assert.deepEqual([top.title, ...top.levels], ['¡Nivel máximo!', 'Nivel 99', 'Nivel 100']);
    // no es algo guardado en la base: no hay nada que anotar al verla
    assert.deepEqual(toSteps([level]).flatMap((step) => step.refs), []);
});

test('la subida de nivel tiene su propio sonido, distinto del rango y de la estrella', () => {
    const [clip] = soundsOf(level);
    assert.ok(SFX['sfx/level'].includes(clip.split('/').at(-1)), clip);
    assert.notDeepEqual(soundsOf(level), soundsOf(rank));
    assert.notDeepEqual(soundsOf(level), soundsOf(award('star', 'app', 1)));
});

test('los puntos de clase se suman; los demás premios no cuentan', () => {
    assert.equal(classPoints([award('points_class', 'class', 10), award('points_class', 'class', 6), award('star', 'app', 2), rank]), 16);
    assert.equal(classPoints([]), 0);
    assert.equal(digest([award('points_class', 'class', 16), level, rank]), '+16 pts, nivel 3 y nuevo rango');
});

test('las voces de las celebraciones existen', () => {
    for (const folder of VOICE_FOLDERS) assert.ok(POOLS[folder], folder);
});

const chest = (id, source = 'daily') => ({ kind: 'chest', source, amount: 1, title: 'Cofre de Pergamino', icon_key: 'pergamino', refs: [`chest:${id}`] });
const found = (fields) => ({ species_key: 'zorro_grafito', species_name: 'Zorro de Grafito', rarity: 'common', is_duplicate: false, essence: 0, pity: null, is_equipped: false, new_achievements: [], ...fields });

test('un cofre se sacude al tocarlo y al abrirse suena su rareza y después lo que salió', () => {
    const files = new Set(Object.entries(SFX).flatMap(([folder, names]) => names.map((name) => `${folder}/${name}`)));
    assert.deepEqual(soundsOf(chest(1)), []);
    assert.equal(shakeOf(chest(1)), 'sfx/chest/shake_pergamino');
    assert.deepEqual(revealOf(found()), ['sfx/chest/reveal_common', 'sfx/pets/zorro_grafito@1']);
    assert.deepEqual(revealOf(found({ rarity: 'mythic', is_duplicate: true })), ['sfx/chest/reveal_mythic', 'sfx/chest/essence_gain']);
    assert.deepEqual(soundsOf({ kind: 'evolution', species_key: 'zorro_grafito', stage: 3 }), ['sfx/evolution/evolve_s3', 'sfx/pets/zorro_grafito@3']);
    for (const clip of [shakeOf(chest(1)), ...revealOf(found()), ...soundsOf({ kind: 'evolution', species_key: 'zorro_grafito', stage: 2 })]) {
        assert.ok(files.has(fileAndRate(clip).file), clip);
    }
});

test('un cofre cerrado dice de dónde salió; abierto, qué traía', () => {
    assert.equal(describe(chest(1)).name, 'Cofre de Pergamino');
    assert.match(describe(chest(1, 'perfect_upgrade')).text, /Perfect/);
    // el de la Tienda se compró: no se «gana»
    assert.match(describe(chest(1, 'shop')).title, /listo/);
    assert.match(describe(chest(1, 'shop')).text, /Polvo Estelar/);
    const fresh = describe({ ...chest(1), found: found() });
    assert.deepEqual([fresh.title, fresh.name, fresh.tag, fresh.essence], ['¡Nueva especie!', 'Zorro de Grafito', 'Común', undefined]);
    assert.match(describe({ ...chest(1), found: found({ is_equipped: true }) }).text, /familiar/);
    // con lo que manda openChest(): el nombre de la cría, la especie y su leyenda
    const card = describe({ ...chest(1), found: found({ stage_name: 'Zorrito de Mina', description: 'Deja un rastro.' }) });
    assert.deepEqual([card.name, card.species, card.lore], ['Zorrito de Mina', 'Zorro de Grafito', 'Deja un rastro.']);
    const repeated = describe({ ...chest(1), found: found({ is_duplicate: true, essence: 10 }) });
    assert.deepEqual([repeated.title, repeated.essence], ['Ya la conocías', '+10 de Esencia']);
    assert.match(describe({ ...chest(1), found: found({ rarity: 'mythic', pity: 'mythic' }) }).text, /^El seguro te garantizó una mítica\./);
});

test('los cofres que no caben esperan, con sus refs fuera', () => {
    const steps = toSteps([...Array.from({ length: MAX_CHESTS + 2 }, (_, i) => chest(i)), badge('a')]);
    assert.deepEqual(steps.map((step) => step.kind), [...Array(MAX_CHESTS).fill('chest'), 'achievement']);
    assert.ok(!steps.some((step) => step.refs.includes(`chest:${MAX_CHESTS}`)));
});

test('los logros de un cofre se suman a los que esperaban, y se juntan si son muchos', () => {
    const row = (key) => ({ key, title: key, description: '', rarity: 'rare', icon_key: key });
    const two = withAchievements([chest(2), badge('a')], [row('x')]);
    assert.deepEqual(two.map((step) => step.refs[0]), ['chest:2', 'achievement:a', 'achievement:x']);
    const many = withAchievements(toSteps(['a', 'b', 'c', 'd'].map(badge)), [row('x')]);
    assert.equal(many.length, 1);
    assert.equal(many[0].items.length, 5);
    assert.equal(many[0].refs.at(-1), 'achievement:x');
});

test('la evolución dice la etapa a la que llegó', () => {
    const evolution = { kind: 'evolution', species_key: 'zorro_grafito', rarity: 'common', stage: 3, title: 'Zorro mayor', refs: [] };
    assert.deepEqual([describe(evolution).name, describe(evolution).tag], ['Zorro mayor', 'Etapa 3 de 3']);
    assert.match(describe(evolution).text, /máxima/);
});

test('el aviso cuenta los cofres, y el estudio celebra solo el de esa sesión', () => {
    assert.equal(digest([rank, chest(1), chest(2), badge('a')]), 'nuevo rango, 2 cofres por abrir y 1 logro');
    const summary = { achievements: [], rankUp: null, perfect: false, stars: 0, chest: { id: 2 } };
    assert.deepEqual(wonIn(summary, [chest(1), chest(2)]).map((event) => event.refs[0]), ['chest:2']);
    assert.deepEqual(wonIn({ ...summary, chest: null }, [chest(1)]), []);
});
