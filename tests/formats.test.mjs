/* Comparaciones, fracciones mixtas y opciones escritas por el profesor: motor, corrección y lectura en voz alta. */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { fractionFromTex, fractionHtml, spokenFraction } from '../assets/js/fractions.js';
import { backIsOptional, createTemplate, fromRow, starters, toPayload } from '../assets/js/templates.js';
import { checkFraction, resolveAnswer } from '../assets/js/answer-checker.js';
import { generate, rational } from '../assets/js/math-engine.js';

/* math.js llega por CDN al navegador; aquí se toma del que instalan las pruebas de la base. */
const mathjs = new URL('../supabase/tests/node_modules/mathjs/package.json', import.meta.url);
const ready = existsSync(mathjs);
if (ready) globalThis.math = createRequire(mathjs)('mathjs');
const withMath = (name, run) => test(name, { skip: ready ? false : 'falta npm install en supabase/tests' }, run);

const card = (fields) => createTemplate({ type: 'static', ...fields });
const open = (fields, seed = 1) => {
    const template = card(fields);
    const instance = generate(template, { seed });
    return { instance, plan: resolveAnswer(template, instance) };
};
const right = (plan) => plan.options.find((option) => option.correct).source;

/* ---------- Lectura y dibujo ---------- */

test('una fracción se lee entera, con su signo', () => {
    for (const [tex, text] of [
        ['2\\frac{1}{3}', 'dos enteros y un tercio'],
        ['-2\\frac{1}{3}', 'menos dos enteros y un tercio'],
        ['1\\frac{3}{4}', 'un entero y tres cuartos'],
        ['\\frac{7}{3}', 'siete tercios'],
        ['-\\frac{7}{3}', 'menos siete tercios'],
        ['\\frac{-7}{3}', 'menos siete tercios'],
        ['\\frac{1}{2}', 'un medio'],
        ['\\frac{21}{20}', 'veintiún veinteavos'],
        ['31\\frac{5}{8}', 'treinta y un enteros y cinco octavos'],
        ['\\frac{120}{37}', '120 sobre treinta y siete'],
    ]) assert.equal(spokenFraction(fractionFromTex(tex)), text);
});

test('solo una fracción sola se dibuja en HTML', () => {
    for (const tex of ['7', 'x', '\\frac{1}{2} + 1', '\\frac{x}{2}', '\\left(\\frac{1}{2}\\right)']) assert.equal(fractionFromTex(tex), null);
    const html = fractionHtml(fractionFromTex('-2\\frac{1}{3}'));
    assert.match(html, /role="img" aria-label="menos dos enteros y un tercio"/);
    assert.throws(() => fractionHtml({ negative: false, whole: null, n: '<b>', d: '2' }), TypeError);
});

/* ---------- Doble casilla ---------- */

const status = (top, bottom, n, d, options) => {
    const result = checkFraction({ top, bottom }, rational(n, d), options);
    return result.invalid ? `${result.box}: ${result.message}` : result.status;
};

withMath('fracción: correcta, casi e incorrecta', () => {
    assert.equal(status('7', '3', 7, 3), 'correct');
    assert.equal(status(' 7 ', ' 3', 7, 3), 'correct');
    assert.equal(status('14', '6', 7, 3), 'almost');
    assert.equal(checkFraction({ top: '14', bottom: '6' }, rational(7, 3)).message, 'Equivalente, pero simplifícala.');
    assert.equal(status('14', '6', 7, 3, { requireSimplified: false }), 'correct');
    assert.equal(status('5', '3', 7, 3), 'incorrect');
    assert.equal(status('0', '3', 7, 3), 'incorrect');
});

withMath('fracción: el signo es de toda la mixta', () => {
    assert.equal(status('-7', '3', -7, 3), 'correct');
    assert.equal(status('−7', '3', -7, 3), 'correct');
    assert.equal(status('-14', '6', -7, 3), 'almost');
    for (const top of ['-5', '7', '5']) assert.equal(status(top, '3', -7, 3), 'incorrect');
});

withMath('fracción: lo que falta se pide, sin contarlo como fallo', () => {
    assert.equal(status('', '', 7, 3), 'top: Escribe el numerador y el denominador.');
    assert.equal(status('', '3', 7, 3), 'top: Falta el numerador.');
    assert.equal(status('-', '3', 7, 3), 'top: Falta el numerador.');
    assert.equal(status('7', '', 7, 3), 'bottom: Falta el denominador.');
    assert.equal(status('7', '0', 7, 3), 'bottom: El denominador no puede ser 0.');
    assert.equal(status('7', '-3', 7, 3), 'bottom: Pon el signo menos en el numerador.');
    assert.equal(status('7.5', '3', 7, 3), 'top: El numerador lleva solo un número entero.');
});

/* ---------- Mixta a impropia ---------- */

withMath('una mixta estática se responde como impropia', () => {
    for (const [front, tex, steps] of [
        ['Convierte: $2 1/3$', '\\frac{7}{3}', '\\frac{2 \\times 3 + 1}{3} = \\frac{7}{3}'],
        ['Convierte: $-2 1/3$', '-\\frac{7}{3}', '-\\frac{2 \\times 3 + 1}{3} = -\\frac{7}{3}'],
        ['$2   1 / 3$', '\\frac{7}{3}', '\\frac{2 \\times 3 + 1}{3} = \\frac{7}{3}'],
        ['$2 2/4$', '\\frac{5}{2}', '\\frac{2 \\times 4 + 2}{4} = \\frac{10}{4} = \\frac{5}{2}'],
    ]) {
        const { instance, plan } = open({ front, answerMode: 'fraction' });
        assert.deepEqual([plan.mode, plan.widget, instance.solution.tex, instance.back[0].tex], ['input', 'fraction', tex, steps]);
    }
    const { instance } = open({ front: 'Convierte: $-2 1/3$', answerMode: 'fraction' });
    assert.deepEqual(instance.front[1].fraction, { negative: true, whole: '2', n: '1', d: '3' });
});

withMath('el Reverso escrito explica, y no cambia la respuesta', () => {
    const { instance } = open({ front: '$2 1/3$', answerMode: 'fraction', back: 'Multiplica $2*3$ y suma 1.' });
    assert.equal(instance.solution.tex, '\\frac{7}{3}');
    assert.equal(open({ front: 'La mitad de $5$', answerMode: 'fraction', answerValue: '5/2' }).instance.solution.tex, '\\frac{5}{2}');
});

withMath('mixtas dentro de una operación, y las que no se pueden', () => {
    assert.equal(open({ type: 'dynamic', front: '$2 1/3 + 1/2$' }).instance.solution.tex, '\\frac{17}{6}');
    assert.equal(open({ type: 'dynamic', front: '$5 - mixed(-1, 1, 2)$' }).instance.front[0].tex, '5 - \\left(-1\\frac{1}{2}\\right)');
    for (const front of ['$2 5/3$', '$0 1/3$', '$2 0/3$']) assert.throws(() => open({ front, answerMode: 'fraction' }), /mixta/);
    assert.throws(() => open({ front: '$2 1.5/3$', answerMode: 'fraction' }));
    assert.throws(() => open({ front: '$6/3$', answerMode: 'fraction' }), /un entero/);
    assert.throws(() => open({ front: '$sqrt(2)$', answerMode: 'fraction' }), /fracción/);
    assert.throws(() => open({ front: 'Convierte 2 1/3', answerMode: 'fraction' }), /\$…\$/);
});

/* ---------- Comparación ---------- */

withMath('comparación: el signo sale de los dos lados', () => {
    for (const [front, sign] of [
        ['5 _ 1', '>'], ['1 _ 5', '<'], ['-5 _ 1', '<'], ['-3 ___ -3', '='], ['¿Signo?\n$1/2 _ 0.5$', '='],
        ['$2 1/3 _ 7/3$', '='], ['$-2 1/3 _ -5/3$', '<'], ['$2^3 _ 3^2$', '<'], ['$sqrt(2) _ 1.5$', '<'],
    ]) {
        const { instance, plan } = open({ front, answerMode: 'comparison' });
        assert.equal(right(plan), sign, front);
        assert.deepEqual([plan.mode, plan.widget, plan.options.map((option) => option.source)], ['multiple_choice', 'comparison', ['<', '=', '>']]);
        const part = instance.front.find((item) => item.comparison);
        assert.equal(part.comparison.sign, null, 'el Anverso no dice la respuesta');
        assert.equal(instance.back[0].comparison.sign, sign);
    }
});

withMath('comparación: qué no se acepta', () => {
    for (const front of ['5 > 1', '1 _ 2 _ 3', 'Compara 5 _ 1', '$5$ _ $1$', '$x _ 1$', '$5 _$']) {
        assert.throws(() => open({ front, answerMode: 'comparison' }), undefined, front);
    }
    // fuera de este modo el hueco no es un signo de comparar
    assert.throws(() => open({ type: 'dynamic', front: '$1+1$', constraints: '1 _ 2' }), /restricción/);
});

/* ---------- Opciones de una estática ---------- */

withMath('opción múltiple estática: de 2 a 4, tal como se escriben', () => {
    const two = open({ front: '¿Es primo 7?', answerMode: 'multiple_choice', answerValue: 'Sí', choices: ['No, porque es impar'] });
    assert.deepEqual(two.plan.options.map((option) => option.source).sort(), ['No, porque es impar', 'Sí']);
    assert.equal(right(two.plan), 'Sí');
    const four = open({ front: 'x', answerMode: 'multiple_choice', answerValue: '1/2', choices: ['2/4', '3/6', '0.5', 'sobra'] });
    assert.equal(four.plan.options.length, 4, 'iguales en valor, pero distintas para quien las escribió');
    assert.equal(open({ front: 'x', answerMode: 'multiple_choice', answerValue: '10%', choices: ['5:3'] }).plan.options.length, 2);
});

withMath('las opciones se barajan, menos los signos', () => {
    const orders = (answerValue, choices) => {
        const template = card({ front: 'x', answerMode: 'multiple_choice', answerValue, choices });
        return new Set(Array.from({ length: 60 }, () => resolveAnswer(template, generate(template)).options.map((option) => option.source).join(' ')));
    };
    assert.ok(orders('a', ['b', 'c', 'd']).size > 5);
    assert.deepEqual([...orders('>', ['=', '<'])], ['< = >']);
    assert.deepEqual([...orders('>', ['<'])], ['< >']);
});

withMath('las estáticas de antes siguen igual', () => {
    const old = open({ front: 'x', answerMode: 'multiple_choice', back: '$x = 7$', distractors: '5, 6, 8' });
    assert.equal(old.plan.mode, 'multiple_choice');
    assert.equal(old.plan.options.length, 4);
    assert.equal(open({ front: '¿Qué es?', back: 'Algo' }).plan.mode, 'self_grade');
    // la igualdad no debe delatar la correcta
    const { plan } = open({ front: 'x', answerMode: 'multiple_choice', answerValue: 'x = 4', choices: ['3', '5'] });
    assert.deepEqual(plan.options.map((option) => option.parts[0].tex).sort(), ['3', '4', '5']);
});

/* ---------- Guardar y volver a abrir ---------- */

test('las opciones van y vuelven de la base sin partirse', () => {
    const template = card({ front: 'x', answerMode: 'multiple_choice', answerValue: ' 1, 2 ', choices: ['3, 4', ' ', '5'] });
    const payload = toPayload(template);
    assert.deepEqual([payload.answerValue, payload.distractors, payload.backMode, payload.back], ['1, 2', ['3, 4', '5'], 'auto', '']);
    const row = { card_type: 'static', answer_mode: 'multiple_choice', answer_value: '1, 2', card_distractors: [{ position: 1, content: '5' }, { position: 0, content: '3, 4' }] };
    assert.deepEqual([fromRow(row).choices, fromRow(row).distractors], [['3, 4', '5'], '']);
    assert.deepEqual([fromRow({ ...row, card_type: 'dynamic' }).choices, fromRow({ ...row, card_type: 'dynamic' }).distractors], [[], '3, 4, 5']);
});

test('una comparación no guarda su respuesta, y el Reverso es opcional solo donde se puede', () => {
    const payload = toPayload(card({ front: '5 _ 1', answerMode: 'comparison', answerValue: '>', distractors: '<, =' }));
    assert.deepEqual([payload.answerValue, payload.distractors, payload.backMode], ['', [], 'auto']);
    assert.equal(toPayload(card({ front: '5 _ 1', answerMode: 'comparison', back: 'Porque sí' })).backMode, 'manual');
    assert.deepEqual([
        { answerMode: 'comparison' }, { answerMode: 'fraction' }, { answerMode: 'multiple_choice', answerValue: '1' },
        { answerMode: 'multiple_choice' }, { answerMode: 'auto' }, { answerMode: 'input' },
    ].map((fields) => backIsOptional(card(fields))), [true, true, true, false, false, false]);
});

withMath('las plantillas dinámicas siempre dan un ejercicio válido', () => {
    const signs = new Set();
    for (const { key, card: fields } of starters()) {
        const negatives = [];
        for (let seed = 1; seed <= 200; seed++) {
            const { instance, plan } = open({ ...fields, type: 'dynamic' }, seed);
            if (plan.widget === 'comparison') signs.add(right(plan));
            else {
                const { whole, n, d, negative } = instance.front.at(-1).fraction;
                const total = Number(whole) * Number(d) + Number(n);
                assert.equal(checkFraction({ top: `${negative ? '-' : ''}${total}`, bottom: d }, plan.value).status, 'correct', `${key} ${instance.signature}`);
                negatives.push(negative);
            }
        }
        if (negatives.length) assert.equal(negatives.includes(true), key === 'mixed-negative');
    }
    assert.deepEqual([...signs].sort(), ['<', '=', '>']);
});
