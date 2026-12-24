/* El arte del bestiario: que esté completo, con sus medidas, y que los emblemas nuevos tengan dibujo. */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { FRAMES, ICON_KEYS } from '../assets/js/achievement-emblems.js';
import { EXT_ACHIEVEMENTS, EXT_ICON_KEYS, extBadgeSvg } from '../assets/js/achievement-emblems-ext.js';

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
    for (const key of chests) assert.deepEqual(lossless(`assets/chests/${key}.webp`), [192, 64], key);
});

test('la galería enseña todas las especies y todos los cofres', () => {
    const tour = readFileSync(at('dev/bestiary-tour.js'), 'utf8');
    for (const key of [...species, ...chests]) assert.ok(tour.includes(`key: '${key}'`), key);
});

test('los 15 logros nuevos tienen un dibujo propio y no pisan a los 17 actuales', () => {
    assert.equal(EXT_ACHIEVEMENTS.length, 15);
    assert.deepEqual(EXT_ACHIEVEMENTS.map(({ key }) => key), EXT_ICON_KEYS);
    for (const item of EXT_ACHIEVEMENTS) {
        assert.ok(FRAMES[item.rarity], item.key);
        assert.ok(!ICON_KEYS.includes(item.key), item.key);
        assert.match(extBadgeSvg(item), /viewBox="0 0 48 48" aria-hidden="true"/);
        assert.doesNotMatch(extBadgeSvg(item), /undefined|NaN/, item.key);
    }
    assert.equal(new Set(EXT_ACHIEVEMENTS.map((item) => extBadgeSvg(item))).size, 15);
});

test('lo de desarrollo no se publica y el arte sí', () => {
    const ignored = readFileSync(at('.vercelignore'), 'utf8').split(/\r?\n/);
    for (const folder of ['scripts/', 'dev/', 'tests/', '.impeccable/']) assert.ok(ignored.includes(folder), folder);
    assert.ok(!ignored.some((line) => line.startsWith('assets')));
});
