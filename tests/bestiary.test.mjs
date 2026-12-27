/* El bestiario sin navegador ni Supabase: que el arte esté completo y con sus medidas, y sus cuentas. */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import {
    PET_RARITIES, RARITY_CYCLE, SPECIES_KEYS, cardArt, chestSprite, emptyCollection, experience, guaranteedIn, habitat, nextRarity, nextStage, petSprite, rankSpan, rarityLabel,
} from '../assets/js/bestiary.js';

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

test('cada especie tiene su hábitat de 160×96, sin pérdida y ligero', () => {
    assert.deepEqual(readdirSync(at('assets/habitats')).sort(), species.map((key) => `${key}.webp`).sort());
    let total = 0;
    for (const key of species) {
        assert.deepEqual(lossless(`assets/habitats/${key}.webp`), [160, 96], key);
        total += readFileSync(at(`assets/habitats/${key}.webp`)).length;
        const html = habitat(key);
        assert.ok(existsSync(new URL(/src="([^"]+)"/.exec(html)[1])), key);
        assert.match(html, /aria-hidden="true".*alt=""/, 'es decorativo');
        assert.ok(existsSync(at(`scripts/habitats/scenes/${key}.py`)), key);
    }
    assert.ok(total < 40_000, `los 15 pesan ${total}`);
});

test('cada especie tiene su carta vertical de 120×168, sin pérdida y ligera', () => {
    assert.deepEqual(readdirSync(at('assets/habitats-card')).sort(), species.map((key) => `${key}.webp`).sort());
    let total = 0;
    for (const key of species) {
        assert.deepEqual(lossless(`assets/habitats-card/${key}.webp`), [120, 168], key);
        total += readFileSync(at(`assets/habitats-card/${key}.webp`)).length;
        const html = cardArt(key);
        assert.ok(existsSync(new URL(/src="([^"]+)"/.exec(html)[1])), key);
        assert.match(html, /alt=""/, 'es decorativa');
        assert.ok(existsSync(at(`scripts/habitats/cards/${key}.py`)), key);
    }
    assert.ok(total < 40_000, `las 15 pesan ${total}`);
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

test('la barra de experiencia dice lo mismo en la cifra, el porcentaje y el texto', () => {
    const rules = { stage2_xp: 150, stage3_xp: 700 };
    const of = (stage, xp) => experience({ stage, xp }, rules);
    assert.deepEqual(of(1, 0), {
        now: 0, goal: 150, progress: 0, percent: 0, state: 'growing', label: 'Faltan 150 XP',
        detail: '0 / 150 XP · Faltan 150 XP para evolucionar', spoken: '0 de 150 de experiencia, 0 %',
    });
    assert.deepEqual([of(1, 30).label, of(1, 30).percent], ['Faltan 120 XP', 20]);
    assert.deepEqual([of(1, 149).label, of(1, 149).percent], ['Falta 1 XP', 99], 'no llega a 100 antes de tiempo');
    // etapa 2: el total acumulado sobre 700, no solo el tramo desde 150
    assert.deepEqual([of(2, 390).label, of(2, 390).percent, of(2, 390).goal], ['Faltan 310 XP', 55, 700]);
    assert.equal(of(2, 390).detail, '390 / 700 XP · Faltan 310 XP para evolucionar');
    assert.deepEqual([of(2, 699).percent, of(2, 150).percent], [99, 21]);
    for (const [stage, xp, goal] of [[1, 150, 150], [1, 400, 150], [2, 700, 700], [2, 900, 700]]) {
        const { label, percent, progress, now, state } = of(stage, xp);
        assert.deepEqual([label, percent, progress, now, state], ['¡Evoluciona!', 100, 1, goal, 'ready'], `${stage} ${xp}`);
    }
    for (const xp of [700, 2000]) {
        const { label, detail, percent, now, goal, state } = of(3, xp);
        assert.deepEqual([label, detail, percent, now, goal, state], ['Etapa máx.', 'Etapa máxima', 100, 700, 700, 'max']);
    }
    // las metas salen de Ajustes, no del código
    assert.equal(experience({ stage: 1, xp: 20 }, { stage2_xp: 80, stage3_xp: 300 }).label, 'Faltan 60 XP');
});

test('el botón de rareza da la vuelta completa y vuelve a «Todas»', () => {
    const seen = ['all'];
    for (let i = 0; i < 5; i++) seen.push(nextRarity(seen.at(-1)));
    assert.deepEqual(seen, ['all', 'common', 'rare', 'epic', 'mythic', 'all']);
    assert.deepEqual(seen.map(rarityLabel), ['Todas', 'Común', 'Rara', 'Épica', 'Mítica', 'Todas']);
    assert.deepEqual(RARITY_CYCLE.slice(1), Object.keys(PET_RARITIES));
});

test('sin coincidencias, la colección explica por qué', () => {
    assert.equal(emptyCollection({ rarity: 'mythic', state: 'owned' }), 'Aún no tienes especies míticas.');
    assert.equal(emptyCollection({ rarity: 'all', state: 'owned' }), 'Aún no tienes especies.');
    assert.equal(emptyCollection({ rarity: 'rare', state: 'unknown' }), '¡Ya descubriste todas las especies raras!');
    assert.equal(emptyCollection({ rarity: 'all', state: 'unknown' }), '¡Ya descubriste todas las especies!');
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
