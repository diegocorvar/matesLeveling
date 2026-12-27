/* Lo que el panel calcula sin Supabase: mazos, reglas de asignación, tarjetas, errores y envíos. */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deckRows, deckTree, findPath, normalizeName, planMove, subtree } from '../assets/js/decks.js';
import { deckRule, hasCard, inheritedRule } from '../assets/js/assignments.js';
import { createTemplate, examples, fromRow, toPayload } from '../assets/js/templates.js';
import { adminError, createAttempt } from '../assets/js/admin-client.js';
import { addDays } from '../assets/js/admin-ui.js';

const row = (id, name, parent_id = null, archived_at = null) => ({ id, name, parent_id, archived_at });
const TREE = deckTree([
    row('ig', 'Igual denominador', 'su'), row('al', 'Álgebra'), row('su', 'Sumas', 'fr'), row('fr', 'Fracciones'),
    row('vi', 'Viejo', null, '2026-01-01'), row('de', 'Dentro', 'vi'), row('m10', 'Mazo 10'), row('m2', 'Mazo 2'),
]);
const BY_ID = new Map(TREE.map((deck) => [deck.id, deck]));

test('el árbol ordena cada padre antes que sus hijos y hereda lo archivado', () => {
    assert.deepEqual(TREE.map((deck) => deck.path), [
        'Álgebra', 'Fracciones', 'Fracciones::Sumas', 'Fracciones::Sumas::Igual denominador', 'Mazo 2', 'Mazo 10', 'Viejo', 'Viejo::Dentro',
    ]);
    assert.equal(BY_ID.get('de').archived, true);
    assert.equal(BY_ID.get('de').archivedAt, null);
    assert.deepEqual([...subtree(TREE, 'fr')].sort(), ['fr', 'ig', 'su']);
});

test('los contadores incluyen los sub-mazos y no lo archivado', () => {
    const cards = [
        { deckId: 'fr', type: 'dynamic' }, { deckId: 'ig', type: 'static' }, { deckId: 'ig', type: 'dynamic', archivedAt: 'x' }, { deckId: 'de', type: 'static' },
    ];
    const rows = deckRows(TREE, cards);
    assert.equal(rows.some((deck) => deck.archived), false);
    assert.deepEqual(rows.filter((d) => d.id === 'fr').map((d) => [d.total, d.dynamic, d.static]), [[2, 1, 1]]);
    assert.equal(deckRows(TREE, cards, { showArchived: true }).find((d) => d.id === 'vi').total, 1);
    assert.deepEqual(deckRows(TREE, cards, { collapsed: new Set(['fr']) }).map((d) => d.id), ['al', 'fr', 'm2', 'm10']);
});

test('las rutas se buscan sin distinguir mayúsculas y dicen qué falta crear', () => {
    assert.equal(normalizeName('  Fracciones ::  :: Sumas   largas '), 'Fracciones::Sumas largas');
    assert.equal(findPath(TREE, 'fracciones::SUMAS').deck.id, 'su');
    const { deck, parentId, missing } = findPath(TREE, 'Fracciones::Restas::Fáciles');
    assert.deepEqual([deck, parentId, missing], [null, 'fr', ['Restas', 'Fáciles']]);
    // lo archivado no estorba: su nombre se puede volver a usar
    assert.deepEqual(findPath(TREE, 'Viejo').missing, ['Viejo']);
    assert.match(findPath(TREE, 'x'.repeat(81)).error, /80/);
});

test('mover un mazo: a la raíz, dentro de otro, y nunca dentro de sí mismo', () => {
    assert.deepEqual(planMove(TREE, 'su', 'Sumas'), { name: 'Sumas', parentId: null, missing: [] });
    assert.deepEqual(planMove(TREE, 'su', 'Álgebra::Más sumas'), { name: 'Más sumas', parentId: 'al', missing: [] });
    assert.deepEqual(planMove(TREE, 'su', 'Nuevo::Sumas'), { name: 'Sumas', parentId: null, missing: ['Nuevo'] });
    assert.match(planMove(TREE, 'fr', 'Fracciones::Sumas::Fracciones').error, /sí mismo/);
    assert.match(planMove(TREE, 'fr', 'Fracciones::Otra::Fracciones').error, /sí mismo/);
    assert.match(planMove(TREE, 'fr', 'álgebra').error, /Ya existe/);
    assert.equal(planMove(TREE, 'fr', 'FRACCIONES').error, undefined);
});

/** Sin mazos de grupo. */
const NONE = new Set();

test('gana la regla más cercana: tarjeta, sub-mazo y luego mazo', () => {
    const rules = new Map([['fr', 'included'], ['su', 'excluded']]);
    const card = { id: 'c', deckId: 'ig', archivedAt: null };
    assert.deepEqual([deckRule(BY_ID, rules, 'ig').access, deckRule(BY_ID, rules, 'ig').from.id], ['excluded', 'su']);
    assert.equal(inheritedRule(BY_ID, rules, NONE, 'su').access, 'included');
    assert.equal(inheritedRule(BY_ID, rules, NONE, 'fr'), null);
    assert.equal(hasCard(BY_ID, rules, new Map(), NONE, card), false);
    assert.equal(hasCard(BY_ID, rules, new Map([['c', 'included']]), NONE, card), true);
    assert.equal(hasCard(BY_ID, rules, new Map([['c', 'included']]), NONE, { ...card, archivedAt: 'x' }), false);
    assert.equal(hasCard(BY_ID, new Map([['vi', 'included']]), new Map(), NONE, { id: 'd', deckId: 'de' }), false);
});

test('los mazos del grupo se suman, y una regla propia les gana', () => {
    const group = new Set(['fr']);
    const card = { id: 'c', deckId: 'ig', archivedAt: null };
    const none = new Map();
    assert.equal(hasCard(BY_ID, none, none, group, card), true, 'también los sub-mazos');
    assert.equal(hasCard(BY_ID, none, none, group, { id: 'x', deckId: 'al' }), false);
    assert.equal(hasCard(BY_ID, new Map([['al', 'included']]), none, group, { id: 'x', deckId: 'al' }), true, 'su refuerzo');
    assert.equal(hasCard(BY_ID, new Map([['su', 'excluded']]), none, group, card), false);
    assert.equal(hasCard(BY_ID, none, new Map([['c', 'excluded']]), group, card), false);
    assert.equal(hasCard(BY_ID, none, none, new Set(['vi']), { id: 'd', deckId: 'de' }), false, 'archivado');
    const rule = inheritedRule(BY_ID, none, group, 'fr');
    assert.deepEqual([rule.access, rule.from.id, rule.byGroup], ['included', 'fr', true]);
    assert.equal(inheritedRule(BY_ID, new Map([['fr', 'excluded']]), group, 'su').byGroup, false);
    assert.equal(inheritedRule(BY_ID, none, group, 'al'), null);
});

test('una tarjeta guardada se lee igual', () => {
    for (const { deck, ...card } of examples()) {
        const sent = toPayload({ ...card, deckId: 'fr', distractors: '1/2, 3' });
        assert.equal(typeof deck, 'string');
        assert.deepEqual(sent.distractors, ['1/2', '3']);
        const read = fromRow({
            id: sent.id, deck_id: 'fr', card_type: sent.type, front: sent.front, back_mode: sent.backMode, back: sent.back || null,
            show_decimal_hint: sent.showDecimalHint, require_integer_result: sent.requireIntegerResult, answer_mode: sent.answerMode,
            answer_value: sent.answerValue, require_simplified: sent.requireSimplified, created_at: card.createdAt, archived_at: null,
            // al revés, como puede devolverlas la base
            card_variables: sent.variables.map((v, position) => ({
                position, name: v.name, var_type: v.type, exclude_zero: v.excludeZero, min_value: v.min, max_value: v.max, step: v.step, expression: v.expr,
            })).reverse(),
            card_constraints: sent.constraints.map((expression, position) => ({ position, expression })),
            card_distractors: sent.distractors.map((content, position) => ({ position, content })).reverse(),
            card_tags: sent.tags.map((name) => ({ tags: { name } })),
        });
        assert.equal(read.front, card.front);
        assert.equal(read.constraints, card.constraints);
        assert.equal(read.distractors, '1/2, 3');
        assert.deepEqual(read.variables.map((v) => [v.name, v.type]), card.variables.map((v) => [v.name, v.type]));
        assert.deepEqual(read.tags, [...card.tags].sort());
    }
});

test('una tarjeta estática no guarda variables, condiciones ni reverso automático', () => {
    const sent = toPayload(createTemplate({ type: 'static', back: 'r', constraints: 'a > 1', variables: [{ name: 'a' }], requireIntegerResult: true }));
    assert.deepEqual([sent.backMode, sent.back, sent.variables, sent.constraints, sent.requireIntegerResult], ['manual', 'r', [], [], false]);
});

test('los errores de la base se explican en español', () => {
    const said = (code, message) => adminError({ code, message }).message;
    assert.equal(said('22023', 'La cantidad no puede ser cero'), 'La cantidad no puede ser cero');
    assert.match(said('23514', 'new row for relation "cards" violates check constraint "x"'), /no aceptó/);
    assert.match(said('23503', 'update or delete on table "cards" violates…'), /historial/);
    assert.equal(adminError(new TypeError('Failed to fetch')).kind, 'network');
});

test('repetir un envío usa el mismo id hasta que se confirma o cambia', () => {
    const attempt = createAttempt();
    const first = attempt.id({ days: 7 });
    assert.equal(attempt.id({ days: 7 }), first);
    const other = attempt.id({ days: 8 });
    assert.notEqual(other, first);
    attempt.done();
    assert.notEqual(attempt.id({ days: 8 }), other);
});

test('los días se suman sin depender de la zona horaria', () => {
    assert.equal(addDays('2026-12-23', 42), '2027-02-03');
    assert.equal(addDays('2028-02-28', 1), '2028-02-29');
});
