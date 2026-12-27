/* Comparaciones, fracciones y opción múltiple estática: qué se puede guardar y que el servidor compruebe el veredicto. */
import { randomUUID as u } from 'node:crypto';
import * as mathjs from 'mathjs';
import { as, check, clone, denied, report } from './db.mjs';

globalThis.math = mathjs;
const JS = new URL('../../assets/js/', import.meta.url).href;
const { createTemplate, fromRow, starters, toPayload } = await import(`${JS}templates.js`);
const { generate } = await import(`${JS}math-engine.js`);
const { checkFraction, resolveAnswer } = await import(`${JS}answer-checker.js`);

const c = await clone('formats');
const q = (sql, params) => c.query(sql, params).then((r) => r.rows);
// un solo paso: basta un acierto por tarjeta
await q("update app_settings set learning_steps = '10m', daily_card_limit = 100");
const [prof, ana] = [u(), u()];
for (const id of [prof, ana]) await q('insert into auth.users (id) values ($1)', [id]);
await q("insert into admins (id, display_name) values ($1, 'P')", [prof]);
await q("insert into students (id, username, display_name) values ($1, 'ana', 'Ana')", [ana]);
const [{ id: deck }] = await q("insert into decks (name) values ('M') returning id");
await q('insert into deck_assignments (student_id, deck_id) values ($1, $2)', [ana, deck]);
const P = (action) => as(c, 'authenticated', prof, action);
const A = (action) => as(c, 'authenticated', ana, action);

const template = (fields) => createTemplate({ type: 'static', ...fields, id: u(), deckId: deck });
async function save(fields) {
    const card = template(fields);
    await P((x) => x('select save_card($1)', [toPayload(card)]));
    return card;
}
const read = async (id) => fromRow((await q(`select c.*,
    (select coalesce(json_agg(v), '[]') from card_variables v where v.card_id = c.id) card_variables,
    (select coalesce(json_agg(r), '[]') from card_constraints r where r.card_id = c.id) card_constraints,
    (select coalesce(json_agg(d), '[]') from card_distractors d where d.card_id = c.id) card_distractors
    from cards c where c.id = $1`, [id]))[0]);
const answer = (cardId, outcome, mode, response, signature = '', id = u()) => A((x) => x(
    'select * from submit_answer($1, $2, $3, $4, $5, $6)', [id, cardId, outcome, mode, signature, response])).then(([row]) => row);
const raw = (fields) => P((x) => x('select save_card($1)', [{ deckId: deck, type: 'static', front: 'x', backMode: 'auto', ...fields }]));

/* ---------- Lo que se puede guardar ---------- */

const signs = await save({ front: '¿Qué signo va? $5 _ 1$', answerMode: 'multiple_choice', answerValue: '>', choices: ['<', '='] });
const list = await save({ front: '¿Cuál es par?', answerMode: 'multiple_choice', answerValue: '4', choices: ['1, 3', '5'], back: 'Se divide entre 2.' });
check('las opciones vuelven igual, con sus comas', JSON.stringify([(await read(list.id)).answerValue, (await read(list.id)).choices, (await read(list.id)).back]) === JSON.stringify(['4', ['1, 3', '5'], 'Se divide entre 2.']));
check('sin explicación no se guarda reverso', (await q('select back_mode, back from cards where id = $1', [signs.id]))[0].back === null);
const five = await save({ front: '$5 _ 1$', answerMode: 'comparison', answerValue: '>' });
check('el signo de una comparación no se guarda', (await q('select answer_value from cards where id = $1', [five.id]))[0].answer_value === null);
await denied('ni aunque se mande', raw({ front: '5 _ 1', answerMode: 'comparison', answerValue: '>' }), '23514');
await denied('estática normal sin reverso', raw({}), '23514');
await denied('estática de opciones sin la correcta ni reverso', raw({ answerMode: 'multiple_choice', distractors: ['1', '2'] }), '23514');
await denied('estática con «solo entero»', raw({ answerMode: 'fraction', requireIntegerResult: true }), '23514');
await denied('una variable no se puede llamar mixed', raw({ type: 'dynamic', front: '{{mixed}}', variables: [{ name: 'mixed', type: 'int', min: 1, max: 2 }] }), '23514');

/* ---------- Opción múltiple estática ---------- */

await denied('opción equivocada como correcta', answer(signs.id, 'correct', 'multiple_choice', '<'), '22023');
await denied('la correcta como fallo', answer(signs.id, 'incorrect', 'multiple_choice', '>'), '22023');
await denied('sin decir cuál eligió', answer(signs.id, 'correct', 'multiple_choice', null), '22023').catch(() => {});
await denied('una inventada', answer(list.id, 'correct', 'multiple_choice', '1, 3'), '22023');
check('acierto a la primera: 3', (await answer(signs.id, 'correct', 'multiple_choice', '>')).points === 3);
const old = await save({ front: 'x', answerMode: 'multiple_choice', answerValue: 'x = 4', choices: ['3', '5', '7'], back: '4' });
check('una página sin recargar envía «4»', (await answer(old.id, 'correct', 'multiple_choice', '4')).points === 3);
const letters = await save({ front: 'x', answerMode: 'multiple_choice', answerValue: 'x = 4', choices: ['y = 4'] });
await denied('dos opciones con el mismo número no se confunden', answer(letters.id, 'correct', 'multiple_choice', 'y = 4'), '22023');
check('y la equivocada cuenta como fallo', (await answer(letters.id, 'incorrect', 'multiple_choice', 'y = 4')).accepted);
const legacy = await save({ front: '¿Capital?', answerMode: 'multiple_choice', back: 'La raíz', distractors: 'a, b, c' });
check('las de antes, sin valor a validar, siguen igual', (await answer(legacy.id, 'correct', 'multiple_choice', 'La raíz')).points === 3);

/* ---------- Comparaciones ---------- */

for (const [response, outcome] of [['<', 'correct'], ['=', 'correct'], ['>', 'incorrect'], ['5', 'correct'], [null, 'correct']]) {
    await denied(`5 _ 1 con ${response} no es ${outcome}`, answer(five.id, outcome, 'multiple_choice', response), '22023');
}
await denied('una comparación no se teclea', answer(five.id, 'correct', 'input', '>'), '22023');
await denied('ni se autoevalúa', answer(five.id, 'correct', 'self_grade', null), '22023');
check('5 < 1 es un fallo y se guarda', (await answer(five.id, 'incorrect', 'multiple_choice', '<')).accepted);
const fixed = await answer(five.id, 'correct', 'multiple_choice', '>');
check('corregida: 1 punto', fixed.points === 1, JSON.stringify(fixed));
for (const [front, sign] of [['5 _ 1', '>'], ['-5 _ 1', '<'], ['$-2 1/3 _ -7/3$', '='], ['Mira:\n$0.5 _ 1/2$', '='], ['$mixed(-2, 1, 3) _ -2$', '<'], ['$frac(1, 2) ___ (-3)$', '>'], ['\\$ y $2 _ 10$', '<']]) {
    const card = await save({ front, answerMode: 'comparison' });
    check(`${front}: va ${sign}`, resolveAnswer(card, generate(card)).options.find((o) => o.correct).source === sign);
    for (const other of ['<', '=', '>']) if (other !== sign) await denied(`${front}: no va ${other}`, answer(card.id, 'correct', 'multiple_choice', other), '22023');
    check(`${front}: acierto`, (await answer(card.id, 'correct', 'multiple_choice', sign)).points === 3);
}

/* ---------- Fracciones ---------- */

const third = await save({ front: 'Convierte: $2 1/3$', answerMode: 'fraction' });
for (const [response, outcome] of [['14/6', 'correct'], ['7/3', 'almost'], ['5/3', 'correct'], ['5/3', 'almost'], ['7/3', 'incorrect'], ['7/0', 'incorrect'], ['7', 'correct'], [null, 'correct']]) {
    await denied(`2 1/3 con ${response} no es ${outcome}`, answer(third.id, outcome, 'input', response), '22023');
}
await denied('una fracción no se elige', answer(third.id, 'correct', 'multiple_choice', '7/3'), '22023');
check('14/6 es «casi»', (await answer(third.id, 'almost', 'input', '14/6')).accepted);
check('y después 7/3 da 2', (await answer(third.id, 'correct', 'input', '7/3')).points === 2);
const minus = await save({ front: 'Convierte: $-2 1/3$', answerMode: 'fraction' });
await denied('−2 1/3 no es −5/3', answer(minus.id, 'correct', 'input', '-5/3'), '22023');
check('−2 1/3 es −7/3', (await answer(minus.id, 'correct', 'input', '-7/3')).points === 3);
const loose = await save({ front: 'Pasa a sextos: $2 1/3$', answerMode: 'fraction', requireSimplified: false });
check('sin exigir simplificada, 14/6 es correcta', (await answer(loose.id, 'correct', 'input', '14/6')).points === 3);
const given = await save({ front: '¿Cuánto es la mitad de $5$?', answerMode: 'fraction', answerValue: 'x = 5/2', back: 'Cinco entre dos.' });
await denied('manda el valor a validar', answer(given.id, 'correct', 'input', '5/1'), '22023');
check('valor a validar', (await answer(given.id, 'correct', 'input', '5/2')).points === 3);
const sum = await save({ front: '$1/2 + 1/3$', answerMode: 'fraction' });
check('una operación la calcula solo el navegador', (await answer(sum.id, 'correct', 'input', '5/6')).points === 3);

/* ---------- Dinámicas: el navegador y la base llegan a lo mismo ---------- */

const fraction = (name) => ({ name, type: 'fraction', numMin: -9, numMax: 9, denMin: 1, denMax: 6, excludeZero: false });
const dynamics = [...starters().map(({ card }) => card),
    { front: '${{a}} _ {{b}}$', answerMode: 'comparison', variables: [fraction('a'), fraction('b')] },
    { front: '${{a}} _ frac({{b}}, 7)$', answerMode: 'comparison', variables: [{ name: 'a', type: 'decimal', min: -2, max: 2, decimals: 2 }, { name: 'b', type: 'int', min: -9, max: 9, step: 1 }] },
    { front: '$mixed({{w}}, 1, 2) _ -{{b}}$', answerMode: 'comparison', variables: [{ name: 'w', type: 'int', min: -3, max: 3, step: 1, excludeZero: true }, { name: 'b', type: 'int', min: -3, max: 3, step: 1 }] },
];
const verdict = async (card, signature, response) => (await q('select private.expected_outcome(c, $2, $3) as v from cards c where c.id = $1', [card.id, signature, response]))[0].v;
let compared = 0;
const wrong = [];
for (const fields of dynamics) {
    const card = await save({ ...fields, type: 'dynamic' });
    for (let seed = 1; seed <= 120; seed++) {
        const instance = generate(card, { seed });
        const plan = resolveAnswer(card, instance);
        const tries = plan.widget === 'comparison'
            ? plan.options.map(({ source, correct }) => [source, correct ? 'correct' : 'incorrect'])
            : [[1n, 1n], [2n, 2n], [-1n, 1n], [1n, 2n]].map(([a, b]) => {
                const [, minus, n, d] = /^(-?)\\frac\{(\d+)\}\{(\d+)\}$/.exec(instance.solution.tex);
                const result = checkFraction({ top: String(BigInt(`${minus}${n}`) * a), bottom: String(BigInt(d) * b) }, plan.value);
                return [result.response, result.status];
            });
        for (const [response, expected] of tries) {
            const said = await verdict(card, instance.signature, response);
            // null: la base no lo calcula y manda el navegador
            if (said === null) continue;
            compared++;
            if (said !== expected) wrong.push(`${card.front} ${instance.signature} ${response}: ${expected}, la base dice ${said}`);
        }
    }
}
check('mismo veredicto en los dos lados', !wrong.length && compared > 2400, `${compared} ${wrong.slice(0, 3).join(' | ')}`);

const pair = await save({ ...starters()[0].card, type: 'dynamic' });
for (const [name, signature] of [['sin números', ''], ['le falta uno', 'a=3'], ['fuera de rango', 'a=3|b=999'], ['no son números', 'a=3|b=x']]) {
    await denied(`firma inventada: ${name}`, answer(pair.id, 'correct', 'multiple_choice', '<', signature), '22023');
}
await denied('números buenos, signo malo', answer(pair.id, 'correct', 'multiple_choice', '>', 'a=3|b=9'), '22023');
check('números y signo buenos', (await answer(pair.id, 'correct', 'multiple_choice', '<', 'a=3|b=9')).points === 3);

/* ---------- Cuentan como evaluables para el logro «pentasello» ---------- */

const modes = await q("select distinct answer_mode from study_answers where card_id = any($1)", [[five.id, third.id]]);
check('se registran como opción múltiple y teclado', modes.map((r) => r.answer_mode).sort().join() === 'input,multiple_choice');
const [{ n: graded }] = await q("select count(distinct card_id) as n from study_answers where outcome = 'correct' and answer_mode <> 'self_grade'");
// lo que quedó a medias no deja cerrar la sesión
await q("update cards set archived_at = now() where id not in (select card_id from card_progress where status = 'review')");
check('la sesión se cierra', (await A((x) => x('select completed from complete_session()')))[0].completed);
const [{ n: sealed }] = await q("select count(*) as n from student_achievements where student_id = $1 and achievement_key = 'pentasello'", [ana]);
check('cinco evaluables el mismo día dan pentasello', graded >= 5 && sealed === 1, `${graded} ${sealed}`);

report('Formatos de tarjeta');
await c.end();
