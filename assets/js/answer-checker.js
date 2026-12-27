/*
 * Validación de respuestas del alumno y opciones de opción múltiple.
 * Sin eval(): lo escrito pasa por el parser de math-engine y se compara en fracciones
 * exactas (con raíces cuadradas como q·√r).
 */

import {
    SIGNS, parse, evaluate, valueKey, valueInfo, valueTex, rational, squareRoot, multiply, approximate, toNumber,
} from './math-engine.js';

export const CORRECT = 'correct';
export const ALMOST = 'almost';
export const INCORRECT = 'incorrect';

const HINTS = {
    fraction: '¡Equivalente! Simplifica la fracción.',
    decimal: '¡Equivalente! Escríbela como fracción.',
    integer: '¡Equivalente! Simplifica: es un número entero.',
    root: '¡Equivalente! Simplifica la raíz.',
    solveRoot: '¡Equivalente! Calcula la raíz.',
    sign: '¡Equivalente! Deja un solo signo menos, delante.',
    whole: '¡Equivalente! Usa números enteros arriba y abajo.',
    expression: '¡Vale lo mismo! Escribe el resultado ya calculado.',
};

/* ---------- Lo que escribe el alumno ---------- */

/** Admite coma decimal, el signo «−» del móvil y «.5» o «3.». */
export function normalizeInput(raw) {
    return String(raw)
        .replace(/\s+/g, '')
        .replace(/,/g, '.')
        .replace(/−/g, '-')
        .replace(/(^|\D)\.(?=\d)/g, '$10.')
        .replace(/(\d)\.(?!\d)/g, '$1');
}

/** { tree, value } o { error } si no se entiende. */
export function readAnswer(raw) {
    const text = normalizeInput(raw);
    if (!text) return { error: 'Escribe tu respuesta.' };
    if (!/^[\d\-./()√]+$/.test(text)) return { error: 'Usa solo números, «-», «/», «.», «√» y paréntesis.' };
    try {
        const tree = parse(text, 'math');
        const value = evaluate(tree);
        return value ? { tree, value } : { error: 'No entiendo esa respuesta.' };
    } catch (error) {
        const zero = /entre cero/.test(error.message);
        return { error: zero ? 'No se puede dividir entre cero.' : 'Revisa lo que escribiste: falta o sobra algo.' };
    }
}

const ungroup = (node) => (node.t === 'group' ? ungroup(node.x) : node);
const literal = (node) => (ungroup(node).t === 'num' ? ungroup(node).v : null);

function unsigned(node) {
    let inner = ungroup(node);
    let minus = 0;
    while (inner.t === 'neg') {
        minus++;
        inner = ungroup(inner.x);
    }
    return { node: inner, minus };
}

/** √r o k√r → { radicand, coefficient, minus } */
function asRoot(node) {
    const isRoot = (n) => n.t === 'call' && n.fn === 'sqrt' && literal(n.args[0]) !== null;
    if (isRoot(node)) return { radicand: literal(node.args[0]), coefficient: null, minus: 0 };
    if (node.t === 'bin' && node.op === 'implicit' && isRoot(ungroup(node.r))) {
        const left = unsigned(node.l);
        if (left.node.t !== 'num') return null;
        return { radicand: literal(ungroup(node.r).args[0]), coefficient: left.node.v, minus: left.minus };
    }
    return null;
}

/** Cómo está escrita la respuesta, sin mirar su valor. */
function shape(tree) {
    const { node, minus } = unsigned(tree);
    if (node.t === 'num') return { kind: 'number', minus, decimal: node.v.includes('.') };

    const divides = (node.t === 'bin' && node.op === '/') || (node.t === 'call' && node.fn === 'frac');
    if (divides) {
        const [top, bottom] = node.args ?? [node.l, node.r];
        const n = unsigned(top);
        const d = unsigned(bottom);
        if (d.node.t !== 'num') return { kind: 'expression' };
        const total = minus + n.minus + d.minus;
        if (n.node.t === 'num') {
            return { kind: 'fraction', n: n.node.v, d: d.node.v, minus: total, minusBelow: d.minus > 0 };
        }
        const root = asRoot(n.node);
        return root
            ? { kind: 'root', ...root, d: d.node.v, minus: total + root.minus, minusBelow: d.minus > 0 }
            : { kind: 'expression' };
    }
    const root = asRoot(node);
    return root ? { kind: 'root', ...root, d: null, minus: minus + root.minus } : { kind: 'expression' };
}

const gcd = (a, b) => (b === 0n ? a : gcd(b, a % b));

/** Por qué una respuesta con el valor correcto todavía no se acepta (clave de HINTS). */
function formProblem(form, expected, requireSimplified) {
    if (form.kind === 'expression') return 'expression';
    const { d: den, rad } = valueInfo(expected);
    const integer = rad === 1n && den === 1n;

    // a una fracción exacta se responde con fracción, no con su decimal
    if (form.kind === 'number' && form.decimal && !integer && rad === 1n && !expected.dec) return 'decimal';
    if (form.minus > 1) return requireSimplified ? 'sign' : null;
    if (!requireSimplified) return null;
    if (form.minusBelow) return 'sign';

    if (form.kind === 'fraction') {
        if (form.n.includes('.') || form.d.includes('.')) return 'whole';
        if (integer) return 'integer';
        return form.d === '1' || gcd(BigInt(form.n), BigInt(form.d)) !== 1n ? 'fraction' : null;
    }
    if (form.kind === 'root') {
        if (rad === 1n) return 'solveRoot';
        if (BigInt(Math.trunc(Number(form.radicand))) !== rad || form.radicand.includes('.')) return 'root';
        const coefficient = BigInt(Math.trunc(Number(form.coefficient ?? 1)));
        const below = BigInt(Math.trunc(Number(form.d ?? 1)));
        const reduced = gcd(coefficient, below) === 1n && form.d !== '1' && form.coefficient !== '1';
        return reduced ? null : 'root';
    }
    return null;
}

/**
 * correct: mismo valor y bien escrito. almost: mismo valor, pero falta simplificar o el
 * formato es otro (reason dice cuál). incorrect: otro valor, o no se entiende (invalid: true).
 */
export function checkAnswer(raw, expected, { requireSimplified = true } = {}) {
    const read = readAnswer(raw);
    if (read.error) return { status: INCORRECT, invalid: true, message: read.error };
    if (!expected.q || valueKey(read.value) !== valueKey(expected)) return { status: INCORRECT };
    const reason = formProblem(shape(read.tree), expected, requireSimplified);
    return reason ? { status: ALMOST, reason, message: HINTS[reason] } : { status: CORRECT };
}

/* ---------- Doble casilla: numerador y denominador ---------- */

/**
 * Lo mismo que checkAnswer() para una fracción escrita en dos casillas. Lo que falta o no se puede
 * leer viene con invalid y «box», la casilla que hay que corregir; lo demás, con «response» (7/3).
 */
export function checkFraction({ top, bottom }, expected, { requireSimplified = true } = {}) {
    const [n, d] = [top, bottom].map((raw) => String(raw ?? '').replace(/\s+/g, '').replace(/−/g, '-'));
    const ask = (box, message) => ({ status: INCORRECT, invalid: true, box, message });
    if (!n && !d) return ask('top', 'Escribe el numerador y el denominador.');
    if (!n || n === '-') return ask('top', 'Falta el numerador.');
    if (!d) return ask('bottom', 'Falta el denominador.');
    if (!/^-?\d+$/.test(n)) return ask('top', 'El numerador lleva solo un número entero.');
    if (/^-\d+$/.test(d)) return ask('bottom', 'Pon el signo menos en el numerador.');
    if (!/^\d+$/.test(d)) return ask('bottom', 'El denominador lleva solo un número entero.');

    const [a, b] = [BigInt(n), BigInt(d)];
    if (b === 0n) return ask('bottom', 'El denominador no puede ser 0.');
    const response = `${a}/${b}`;
    const goal = valueInfo(expected);
    if (a * goal.d !== goal.n * b) return { status: INCORRECT, response };
    if (requireSimplified && gcd(a < 0n ? -a : a, b) !== 1n) {
        return { status: ALMOST, reason: 'fraction', message: 'Equivalente, pero simplifícala.', response };
    }
    return { status: CORRECT, response };
}

/* ---------- Qué modo usa cada tarjeta ---------- */

const keyOfParts = (parts) => parts.map((part) => part.tex ?? part.text.trim()).join('').replace(/\s+/g, '');

const tryValue = (action) => {
    try {
        return action();
    } catch {
        return null;
    }
};

/** Errores típicos a partir del resultado: signo, inversión, ±1, ±2… */
function nearValues(value) {
    const info = valueInfo(value);
    if (!info) {
        const x = toNumber(value);
        return [-x, x + 1, x - 1, x / 2, x * 2].map((near) => tryValue(() => approximate(near)));
    }
    const { n, d, rad } = info;
    const make = (top, bottom = d) => (bottom === 0n ? null : tryValue(() => rational(top, bottom, value.dec)));

    if (rad !== 1n) {
        const root = (r) => tryValue(() => squareRoot(rational(r)));
        const times = (q, r) => (q && r ? tryValue(() => multiply(q, r)) : null);
        return [
            times(make(-n), root(rad)),
            times(make(n + d), root(rad)),
            times(make(n), root(rad + 1n)),
            make(n * rad),
            times(make(n - d), root(rad)),
            times(make(n, d * 2n), root(rad)),
        ];
    }
    const near = [make(-n), make(n + d), make(n - d), make(n + 2n * d), make(n - 2n * d)];
    if (d !== 1n) near.push(make(d, n), make(n + 1n), make(n - 1n), make(n, d + 1n), make(-d, n));
    else near.push(make(2n * n), make(10n * n));
    return near;
}

/** Con solo enteros o decimales, una fracción periódica o impropia delataría la respuesta. */
function looksAlike(candidate, expected) {
    const info = valueInfo(candidate);
    const target = valueInfo(expected);
    if (!info || !target || target.rad !== 1n) return true;
    if (target.d === 1n) return info.d === 1n && info.rad === 1n;
    return !expected.dec || !valueTex(candidate).includes('\\frac');
}

function shuffle(list, rng) {
    for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
}

/**
 * Cuatro opciones únicas y barajadas, o null si no se pueden construir. Primero van los
 * distractores del autor, luego los errores de la operación y al final los cercanos.
 */
export function buildOptions(instance, rng = Math.random) {
    const { solution, distractors = [], slips = [] } = instance;
    const chosen = [];
    const seen = new Set();
    const add = (parts, value = null, correct = false) => {
        if (chosen.length === 4) return;
        const keys = [keyOfParts(parts), ...(value ? [valueKey(value)] : [])];
        if (keys.some((key) => seen.has(key))) return;
        keys.forEach((key) => seen.add(key));
        chosen.push({ parts, correct });
    };
    const addValue = (value) => value && add([{ tex: valueTex(value) }], value);

    if (solution.kind === 'number') {
        const { value, other } = solution;
        add([{ tex: solution.tex }], other ? null : value, true);
        distractors.forEach((item) => add(item.parts, item.value));
        if (other) {
            // para «±3»: quedarse con un solo signo, o equivocar el número
            const positive = toNumber(value) < 0 ? other : value;
            const symmetric = Math.abs(toNumber(value) + toNumber(other)) < 1e-9;
            addValue(positive);
            if (symmetric) {
                shuffle(nearValues(positive).filter((item) => item && toNumber(item) > 0), rng)
                    .filter((item) => looksAlike(item, positive))
                    .forEach((item) => add([{ tex: `\\pm ${valueTex(item)}` }]));
            }
            shuffle([value, other, ...nearValues(value)].filter(Boolean), rng).forEach(addValue);
        } else {
            slips.filter((item) => looksAlike(item, value)).forEach(addValue);
            shuffle(nearValues(value).filter(Boolean), rng)
                .filter((item) => looksAlike(item, value))
                .forEach(addValue);
        }
    } else if (solution.kind === 'algebra') {
        add([{ tex: solution.tex }], null, true);
        distractors.forEach((item) => add(item.parts));
        shuffle([...solution.variants], rng).forEach((tex) => add([{ tex }]));
    } else if (distractors.length) {
        // respuesta de texto: solo se puede con los distractores que escribió el autor
        add(instance.back, null, true);
        distractors.forEach((item) => add(item.parts));
    }
    return chosen.length === 4 ? shuffle(chosen, rng) : null;
}

/** De 2 a 4 opciones, tal como las escribió el autor. Si todas son signos, van en su orden natural. */
function authorOptions(options, rng) {
    const seen = new Set();
    const list = options
        .map(({ source, parts }, i) => ({ source, parts, correct: i === 0 }))
        .filter(({ source }) => !seen.has(source) && seen.add(source))
        .slice(0, 4);
    if (list.length < 2) return null;
    if (list.every(({ source }) => SIGNS.includes(source))) return list.sort((a, b) => SIGNS.indexOf(a.source) - SIGNS.indexOf(b.source));
    return shuffle(list, rng);
}

/**
 * Decide cómo se responde una instancia. Si el modo pedido no es posible cae al
 * siguiente: input → multiple_choice → self_grade.
 *
 * «mode» es lo que se registra; «widget», cómo se contesta cuando tiene su propio control: una
 * comparación cuenta como opción múltiple y una fracción en dos casillas, como teclado.
 */
export function resolveAnswer(template, instance, rng = Math.random) {
    const wanted = template.answerMode ?? 'auto';
    const self = { mode: 'self_grade' };
    if (wanted === 'self_grade' || (wanted === 'auto' && template.type === 'static')) return self;

    const { solution } = instance;
    if (solution.kind === 'comparison') {
        const options = SIGNS.map((sign) => ({ source: sign, parts: [{ tex: sign }], correct: sign === solution.sign }));
        return { mode: 'multiple_choice', widget: 'comparison', options };
    }
    if (instance.options) {
        const options = authorOptions(instance.options, rng);
        return options ? { mode: 'multiple_choice', options } : self;
    }
    if (wanted === 'fraction') {
        return { mode: 'input', widget: 'fraction', value: solution.value, requireSimplified: template.requireSimplified !== false };
    }
    const exact = solution.kind === 'number' && !solution.other && Boolean(solution.value.q);
    // en «Automático» las raíces no exactas van a opción múltiple; el teclado explícito sí las admite
    const typeable = exact && (wanted === 'input' || (wanted === 'auto' && valueInfo(solution.value).rad === 1n));
    if (typeable) {
        return { mode: 'input', value: solution.value, requireSimplified: template.requireSimplified !== false };
    }
    const options = buildOptions(instance, rng);
    return options ? { mode: 'multiple_choice', options } : self;
}
