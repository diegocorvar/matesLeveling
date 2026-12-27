/* Lo que student-api.js calcula sin Supabase, y la cola de envíos. */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyMark, rankState, sortPacks, srsFromAnswer } from '../assets/js/student-api.js';
import { createOutbox, uuid } from '../assets/js/outbox.js';
import { splitList } from '../assets/js/math-engine.js';
import { fromRow } from '../assets/js/templates.js';
import { mexicoDay, newSrs, pickNext } from '../assets/js/srs.js';
import { THEME_KEYS } from '../assets/js/ranks-theme.js';
import { RANKS } from '../assets/js/gamification.js';

const RANK_ROWS = RANKS.map((rank) => ({
    min_points: rank.min,
    theme_key: rank.themeKey,
    rank_names: [{ gender: 'male', name: rank.name }, { gender: 'female', name: rank.female }],
}));

test('el siguiente rango se nombra según el género, y sin especificar usa el masculino', () => {
    const row = { points: 2400, rank_name: 'Sabia Astral', theme_key: 'astral', min_points: 2300, next_min_points: 3500 };
    const rank = rankState(row, RANK_ROWS, 'female');
    assert.deepEqual([rank.next.name, rank.missing, rank.progress], ['Archimaga Matemática', 1100, 8]);
    assert.equal(rankState(row, RANK_ROWS, 'unspecified').next.name, 'Archimago Matemático');
});

test('una nueva recién contestada sigue en la cola de hoy para su segundo paso', () => {
    const answered = srsFromAnswer({ still_today: true, status: 'learning', step: 1, interval_days: 0, due_in: 600 });
    const queue = [{ id: 'a', position: 1, srs: Object.assign(newSrs(), answered) }];
    assert.equal(pickNext(queue, 'a')?.id, 'a');
    assert.equal(srsFromAnswer({ still_today: false, status: 'review', step: 0, interval_days: 1, due_in: null }), null);
});

test('en el último rango no hay siguiente', () => {
    const row = { points: 9000, rank_name: 'x', theme_key: 'archmage', min_points: 3500, next_min_points: null };
    const { next, missing, progress } = rankState(row, RANK_ROWS, 'male');
    assert.deepEqual([next, missing, progress], [null, 0, 100]);
});

test('el nivel sale de los puntos y del último rango que haya en la base', () => {
    const row = { points: 2300, rank_name: 'x', theme_key: 'astral', min_points: 2300, next_min_points: 3500 };
    assert.equal(rankState(row, RANK_ROWS, 'male').level.level, 75);
    const raised = [...RANK_ROWS, { ...RANK_ROWS.at(-1), min_points: 5000 }];
    assert.ok(rankState(row, raised, 'male').level.level < 75);
    assert.equal(rankState({ ...row, points: 5000 }, raised, 'male').level.isMax, true);
});

test('cada rango de la vista previa tiene su dibujo', () => {
    assert.deepEqual(RANKS.map((rank) => rank.themeKey), THEME_KEYS);
});

test('las listas de una tarjeta conservan su orden y sus comas internas', () => {
    const template = fromRow({
        id: 'x', card_type: 'dynamic', front: '1', back_mode: 'auto', back: null, answer_value: null,
        card_variables: [
            { name: 'b', position: 1, var_type: 'expr', expression: 'a+1' },
            { name: 'a', position: 0, var_type: 'int', min_value: 1, max_value: 9, step: 2 },
        ],
        card_constraints: [{ position: 1, expression: 'b != 3' }, { position: 0, expression: 'a != 2' }],
        card_distractors: [{ position: 0, content: 'frac(1,2)' }, { position: 1, content: '3' }],
    });
    assert.deepEqual(template.variables.map((v) => v.name), ['a', 'b']);
    assert.deepEqual(splitList(template.constraints), ['a != 2', 'b != 3']);
    assert.deepEqual(splitList(template.distractors), ['frac(1,2)', '3']);
});

test('primero los paquetes activos, el que vence antes arriba', () => {
    const pack = (pack_id, status, starts_on, expires_on) => ({ pack_id, status, starts_on, expires_on });
    const order = sortPacks([
        pack('vieja', 'agotada', '2026-08-01', '2026-09-12'), pack('nueva', 'activa', '2026-12-20', '2027-01-31'),
        pack('vencida', 'vencida', '2026-10-01', '2026-11-12'), pack('en uso', 'activa', '2026-12-01', '2027-01-12'),
    ]).map((p) => p.pack_id);
    assert.deepEqual(order, ['en uso', 'nueva', 'vencida', 'vieja']);
});

test('un «casi» no borra un fallo, y acertar limpia la marca', () => {
    const marks = new Map();
    applyMark(marks, 'a', 'incorrect');
    applyMark(marks, 'a', 'almost');
    assert.equal(marks.get('a'), 'failed');
    applyMark(marks, 'a', 'correct');
    assert.equal(marks.size, 0);
});

test('el día es el de Ciudad de México', () => {
    assert.equal(mexicoDay(new Date('2026-12-24T05:59:00Z')), '2026-12-23');
    assert.equal(mexicoDay(new Date('2026-12-24T06:00:00Z')), '2026-12-24');
});

/* ---------- Cola de envíos ---------- */

const offline = () => Object.assign(new Error('sin red'), { kind: 'network' });

test('reintenta con el mismo id y en orden', async () => {
    const seen = [];
    let failures = 2;
    const outbox = createOutbox(async (answer) => {
        seen.push([answer.cardId, answer.id]);
        if (failures-- > 0) throw offline();
        return { points: 3 };
    }, { retryDelay: 1 });
    const saved = [];
    outbox.add({ cardId: 'a' }, () => saved.push('a'));
    outbox.add({ cardId: 'b' }, () => saved.push('b'));

    await assert.rejects(outbox.flush(), /sin red/);
    assert.equal(outbox.size, 2);
    await outbox.flush();
    assert.deepEqual(seen.map(([card]) => card), ['a', 'a', 'a', 'b']);
    assert.equal(new Set(seen.slice(0, 3).map(([, id]) => id)).size, 1);
    assert.deepEqual(saved, ['a', 'b']);
});

test('dos vaciados a la vez no envían dos veces', async () => {
    let sent = 0;
    const outbox = createOutbox(async () => { sent++; });
    outbox.add({});
    await Promise.all([outbox.flush(), outbox.flush()]);
    assert.equal(sent, 1);
});

test('un error que no es de red no se repite solo', async () => {
    let sent = 0;
    const outbox = createOutbox(async () => { sent++; throw Object.assign(new Error('x'), { kind: 'server' }); });
    outbox.add({});
    await assert.rejects(outbox.flush());
    assert.equal(sent, 1);
});

test('el id tiene forma de UUID v4 también sin randomUUID', () => {
    Object.defineProperty(crypto, 'randomUUID', { value: undefined, configurable: true });
    const id = uuid();
    delete crypto.randomUUID;
    assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});
