/* Lo que las pantallas de logros calculan sin Supabase. */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ICON_KEYS, RARITIES, badgeSvg, recentFirst, unlockedDay } from '../assets/js/achievement-emblems.js';

const migrations = ['20261223213000_logros_grimorio', '20261224120000_bestiario_cofres']
    .map((name) => readFileSync(new URL(`../supabase/migrations/${name}.sql`, import.meta.url), 'utf8')).join('\n');
const catalog = [...migrations.matchAll(/^ {4}\('([a-z_0-9]+)', '[a-z]+', '[^']+',\s+'[^']+', '([a-z]+)', '([a-z_0-9]+)', (true|false), \d+\)/gm)]
    .map(([, key, rarity, icon_key]) => ({ key, rarity, icon_key }));

test('cada logro del catálogo tiene su emblema y una rareza con nombre', () => {
    assert.equal(catalog.length, 32);
    assert.equal(new Set(catalog.map((a) => badgeSvg(a))).size, 32);
    assert.deepEqual(catalog.map((a) => a.icon_key).sort(), [...ICON_KEYS].sort());
    for (const { rarity } of catalog) assert.ok(RARITIES[rarity], rarity);
});

test('cada rareza tiene su propia forma de sello', () => {
    const frames = Object.keys(RARITIES).map((rarity) => badgeSvg({ icon_key: 'flame', rarity }).replace(/class="[^"]*"/g, ''));
    assert.equal(new Set(frames).size, 4);
});

test('un secreto pendiente no lleva ningún dibujo del logro', () => {
    const hidden = badgeSvg({ icon_key: null, rarity: null }, false);
    assert.match(hidden, /is-locked/);
    for (const icon_key of ICON_KEYS) {
        const glyph = /<path class="emblem-glyph" d="([^"]+)"/.exec(badgeSvg({ icon_key, rarity: 'common' }))[1];
        assert.ok(!hidden.includes(glyph), icon_key);
    }
});

test('los obtenidos, del más reciente al más antiguo; los pendientes no salen', () => {
    const row = (title, unlocked_at, sort_order) => ({ title, unlocked_at, sort_order });
    const order = recentFirst([
        row('b', '2026-12-01T10:00:00+00:00', 2), row('pendiente', null, 3),
        row('c', '2026-12-02T10:00:00+00:00', 3), row('a', '2026-12-01T10:00:00+00:00', 1),
    ]).map((r) => r.title);
    assert.deepEqual(order, ['c', 'a', 'b']);
});

test('la fecha es la de Ciudad de México', () => {
    assert.equal(unlockedDay('2026-12-24T05:30:00+00:00'), '23 de diciembre de 2026');
});
