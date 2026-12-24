/* El bestiario sin navegador ni Supabase: que el arte esté completo y con sus medidas, y sus cuentas. */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { SPECIES_KEYS, chestSprite, guaranteedIn, nextStage, petSprite, rankSpan } from '../assets/js/bestiary.js';

const at = (path) => new URL(`../${path}`, import.meta.url);
const species = [...readFileSync(at('scripts/bestiary/species/__init__.py'), 'utf8').matchAll(/'([a-z]+_[a-z]+)'/g)].map(([, key]) => key);
const chests = ['astral', 'cuarzo', 'mitico', 'pergamino'];

/** Medidas de un WebP sin pérdida (VP8L), leídas de su cabecera. */
function lossless(path) {
    const bytes = readFileSync(at(path));
    assert.equal(bytes.toString('latin1', 0, 4) + bytes.toString('latin1', 8, 16), 'RIFFWEBPVP8L', path);
    assert.ok(bytes.length < 15_000, `${path} pesa ${bytes.length}`);
    const bits = bytes.readUInt32LE(21);
    return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1];
}

test('las 15 especies tienen sus tres etapas de 4 cuadros, sin pérdida', () => {
    assert.equal(species.length, 15);
    const files = species.flatMap((key) => [1, 2, 3].map((stage) => `${key}_s${stage}.webp`));
    assert.deepEqual(readdirSync(at('assets/pets')).sort(), [...files].sort());
    for (const file of files) assert.deepEqual(lossless(`assets/pets/${file}`), [256, 64], file);
});

test('los 4 cofres tienen sus tres cuadros, sin pérdida', () => {
    assert.deepEqual(readdirSync(at('assets/chests')).sort(), chests.map((key) => `${key}.webp`));
    for (const key of chests) assert.deepEqual(lossless(`assets/chests/${key}.webp`), [144, 48], key);
});

test('la galería enseña todas las especies y todos los cofres', () => {
    const tour = readFileSync(at('dev/bestiary-tour.js'), 'utf8');
    for (const key of [...species, ...chests]) assert.ok(tour.includes(`key: '${key}'`), key);
});

test('cada especie sabe dónde va su sombra, y su dibujo existe', () => {
    assert.deepEqual([...SPECIES_KEYS].sort(), [...species].sort());
    for (const key of species) {
        for (const stage of [1, 2, 3]) {
            const html = petSprite(key, stage);
            assert.doesNotMatch(html, /undefined|NaN/, `${key} ${stage}`);
            assert.ok(existsSync(new URL(/url\('([^']+)'\)/.exec(html)[1])), `${key} ${stage}`);
        }
    }
    for (const key of chests) assert.ok(existsSync(new URL(/url\('([^']+)'\)/.exec(chestSprite(key))[1])), key);
    assert.match(petSprite('buho_papiro', 1, { unknown: true }), /is-unknown/);
});

test('cuánto falta para la siguiente etapa', () => {
    const rules = { stage2_xp: 150, stage3_xp: 700 };
    assert.deepEqual(nextStage({ stage: 1, xp: 45 }, rules), { stage: 2, goal: 150, missing: 105, progress: 0.3, ready: false });
    assert.deepEqual(nextStage({ stage: 1, xp: 700 }, rules), { stage: 2, goal: 150, missing: 0, progress: 1, ready: true });
    assert.deepEqual(nextStage({ stage: 2, xp: 350 }, rules), { stage: 3, goal: 700, missing: 350, progress: 0.5, ready: false });
    assert.equal(nextStage({ stage: 3, xp: 700 }, rules), null);
});

test('el seguro dice en cuántos cofres, como mucho', () => {
    const book = (epic, mythic) => ({ pity_epic_threshold: 10, pity_mythic_threshold: 35, pity_epic_counter: epic, pity_mythic_counter: mythic });
    assert.deepEqual(guaranteedIn(book(0, 0)), { epic: 10, mythic: 35 });
    assert.deepEqual(guaranteedIn(book(9, 34)), { epic: 1, mythic: 1 });
});

test('de qué rangos sale cada cofre', () => {
    const odds = [0, 2, 4, 6].map((position) => ({ min_rank_position: position }));
    assert.deepEqual(odds.map((_, i) => rankSpan(odds, i)), ['Rangos 1 y 2', 'Rangos 3 y 4', 'Rangos 5 y 6', 'Rango 7 en adelante']);
});

test('lo de desarrollo no se publica y el arte sí', () => {
    const ignored = readFileSync(at('.vercelignore'), 'utf8').split(/\r?\n/);
    for (const folder of ['scripts/', 'dev/', 'tests/', '.impeccable/']) assert.ok(ignored.includes(folder), folder);
    assert.ok(!ignored.some((line) => line.startsWith('assets')));
});
