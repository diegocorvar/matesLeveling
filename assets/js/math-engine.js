/*
 * Motor matemático de plantillas dinámicas.
 *
 * Seguridad: nunca se usa eval() ni new Function(). El texto del autor pasa por un
 * parser propio que solo conoce los operadores y funciones listados aquí, y el
 * árbol resultante se evalúa recorriéndolo. De math.js se usan únicamente las
 * fracciones exactas y simplify() sobre expresiones que este módulo reconstruye.
 */

const MAX_ATTEMPTS = 100;
const MAX_SOURCE = 2000;
const MAX_DIGITS = 30;
const FUNCTIONS = { sqrt: 1, abs: 1, root: 2, frac: 2 };
const NAME_RE = /^[A-Za-z][A-Za-z0-9_]{0,11}$/;

/** Error del autor (sintaxis o definición): no se arregla reintentando. */
export class TemplateError extends Error {}
/** Error que depende de los números sorteados (división entre cero, etc.). */
export class MathError extends Error {}

/* ---------- Tokenizador ---------- */

const SYMBOLS = [
    ['==', '=='], ['!=', '!='], ['<=', '<='], ['>=', '>='], ['&&', '&&'], ['||', '||'],
    ['≠', '!='], ['≤', '<='], ['≥', '>='],
    ['+', '+'], ['-', '-'], ['−', '-'], ['±', '±'], ['*', '*'], ['×', '×'], ['·', '·'],
    ['/', '/'], ['÷', '÷'], ['%', '%'], ['^', '^'], ['(', '('], [')', ')'], ['|', '|'],
    [',', ','], [';', ';'], ['=', '='], ['<', '<'], ['>', '>'], ['√', '√'],
    ['²', '²'], ['³', '³'],
];

/** mode 'math': letras sueltas son símbolos (x). mode 'names': los identificadores son bloques. */
export function tokenize(src, mode) {
    const tokens = [];
    let i = 0;
    const push = (type, value, start, end) => tokens.push({ type, value, s: start, e: end });

    while (i < src.length) {
        const rest = src.slice(i);
        let m;
        if ((m = /^\s+/.exec(rest))) {
            i += m[0].length;
        } else if (rest.startsWith('{{')) {
            const close = src.indexOf('}}', i + 2);
            if (close < 0) throw new TemplateError('Falta cerrar «}}».');
            const inner = src.slice(i + 2, close);
            if (inner.trimStart().startsWith('=')) {
                const offset = i + 2 + inner.indexOf('=') + 1;
                push('calc', src.slice(offset, close), offset, close);
            } else {
                const name = inner.trim();
                if (!NAME_RE.test(name)) throw new TemplateError(`«{{${inner}}}» no es un nombre de bloque válido.`);
                const start = i + 2 + inner.indexOf(name);
                push('var', name, start, start + name.length);
            }
            i = close + 2;
        } else if ((m = /^\d+(\.\d+)?/.exec(rest))) {
            push('num', m[0], i, i + m[0].length);
            i += m[0].length;
        } else if ((m = /^[A-Za-z][A-Za-z0-9_]*/.exec(rest))) {
            let word = m[0];
            if (mode === 'math') {
                word = /^[A-Za-z]+/.exec(word)[0];
                if (!Object.hasOwn(FUNCTIONS, word)) word = word[0];
            }
            push(Object.hasOwn(FUNCTIONS, word) ? 'func' : 'id', word, i, i + word.length);
            i += word.length;
        } else {
            const found = SYMBOLS.find(([text]) => rest.startsWith(text));
            if (!found) throw new TemplateError(`Símbolo no permitido: «${rest[0]}».`);
            push('op', found[1], i, i + found[0].length);
            i += found[0].length;
        }
    }
    return tokens;
}

/* ---------- Parser ---------- */

export function parse(src, mode = 'math') {
    if (src.length > MAX_SOURCE) throw new TemplateError('La expresión es demasiado larga.');
    const tokens = tokenize(src, mode);
    let pos = 0;
    let absDepth = 0;
    let depth = 0;

    const peek = () => tokens[pos];
    const isOp = (...values) => peek()?.type === 'op' && values.includes(peek().value);
    const next = () => tokens[pos++];
    const expect = (value, message) => {
        if (!isOp(value)) throw new TemplateError(message);
        pos++;
    };

    function logic() {
        let node = conjunction();
        while (isOp('||')) { next(); node = { t: 'or', l: node, r: conjunction() }; }
        return node;
    }

    function conjunction() {
        let node = relation();
        while (isOp('&&')) { next(); node = { t: 'and', l: node, r: relation() }; }
        return node;
    }

    function relation() {
        let node = additive();
        while (isOp('=', '==', '!=', '<', '>', '<=', '>=')) {
            const op = next().value;
            node = { t: 'rel', op, l: node, r: additive() };
        }
        return node;
    }

    function additive() {
        let node = term();
        while (isOp('+', '-', '±')) {
            const op = next().value;
            node = { t: 'bin', op, l: node, r: term() };
        }
        return node;
    }

    function startsImplicit() {
        const t = peek();
        if (!t) return false;
        if (t.type === 'var' || t.type === 'calc' || t.type === 'id' || t.type === 'func') return true;
        if (t.type !== 'op') return false;
        return t.value === '(' || t.value === '√' || (t.value === '|' && absDepth === 0);
    }

    function term() {
        let node = unary();
        for (;;) {
            if (isOp('*', '×', '·', '/', '÷', '%')) {
                const op = next().value;
                node = { t: 'bin', op, l: node, r: unary() };
            } else if (startsImplicit()) {
                node = { t: 'bin', op: 'implicit', l: node, r: unary() };
            } else {
                return node;
            }
        }
    }

    function unary() {
        if (++depth > 100) throw new TemplateError('Demasiados niveles anidados.');
        let node;
        if (isOp('-')) { next(); node = { t: 'neg', x: unary() }; }
        else if (isOp('+')) { next(); node = unary(); }
        else if (isOp('±')) { next(); node = { t: 'pm', x: unary() }; }
        else node = power();
        depth--;
        return node;
    }

    function power() {
        let node = primary();
        while (isOp('²', '³')) node = { t: 'pow', l: node, r: { t: 'num', v: next().value === '²' ? '2' : '3' } };
        if (isOp('^')) {
            next();
            let exponent = unary();
            // ^(n+1): los paréntesis solo agrupan, no se dibujan en el exponente
            if (exponent.t === 'group') exponent = exponent.x;
            node = { t: 'pow', l: node, r: exponent };
        }
        return node;
    }

    function primary() {
        const t = next();
        if (!t) throw new TemplateError('La expresión está incompleta: falta un valor.');
        if (t.type === 'num') return { t: 'num', v: t.value };
        if (t.type === 'var') return { t: 'var', name: t.value };
        if (t.type === 'calc') return { t: 'calc', body: parse(t.value, 'names') };
        if (t.type === 'id') return mode === 'names' ? { t: 'var', name: t.value } : { t: 'sym', name: t.value };
        if (t.type === 'func') return call(t.value);
        if (t.value === '(') {
            const saved = absDepth;
            absDepth = 0;
            const x = additive();
            absDepth = saved;
            expect(')', 'Falta cerrar un paréntesis.');
            return { t: 'group', x };
        }
        if (t.value === '|') {
            absDepth++;
            const x = additive();
            absDepth--;
            expect('|', 'Falta cerrar el valor absoluto «|».');
            return { t: 'call', fn: 'abs', args: [x] };
        }
        if (t.value === '√') return { t: 'call', fn: 'sqrt', args: [unwrap(power())] };
        throw new TemplateError(`Sobra o falta algo cerca de «${t.value}».`);
    }

    function call(fn) {
        expect('(', `«${fn}» necesita paréntesis: ${fn}(…).`);
        const saved = absDepth;
        absDepth = 0;
        const args = [additive()];
        while (isOp(',')) { next(); args.push(additive()); }
        absDepth = saved;
        expect(')', `Falta cerrar el paréntesis de «${fn}».`);
        if (args.length !== FUNCTIONS[fn]) {
            throw new TemplateError(`«${fn}» necesita ${FUNCTIONS[fn]} valor(es) separados por coma.`);
        }
        return { t: 'call', fn, args };
    }

    const tree = logic();
    if (pos < tokens.length) throw new TemplateError(`Sobra o falta algo cerca de «${tokens[pos].value}».`);
    return tree;
}

const unwrap = (node) => (node.t === 'group' ? node.x : node);

/* ---------- Valores exactos ----------
 * Exacto: q·√rad, con q fracción de math.js y rad entero libre de cuadrados.
 * Aproximado: solo cuando no hay forma exacta (p. ej. raíz cúbica de 2).
 */

const fraction = (n, d = 1n) => globalThis.math.fraction(`${n}/${d}`);
const parts = (q) => ({ n: BigInt(q.s) * BigInt(q.n), d: BigInt(q.d) });
const bigAbs = (n) => (n < 0n ? -n : n);

function exact(q, rad = 1n, dec = false) {
    const { n, d } = parts(q);
    if (String(bigAbs(n)).length > MAX_DIGITS || String(d).length > MAX_DIGITS) {
        throw new MathError('El número resultante es demasiado grande.');
    }
    return { q, rad: n === 0n ? 1n : rad, dec };
}

function approx(x) {
    if (!Number.isFinite(x)) throw new MathError('El resultado no es un número finito.');
    return { approx: x, dec: false };
}

const fromInt = (n) => exact(fraction(BigInt(n)));

export function toNumber(v) {
    if (!v.q) return v.approx;
    const { n, d } = parts(v.q);
    return (Number(n) / Number(d)) * Math.sqrt(Number(v.rad));
}

const isZero = (v) => (v.q ? parts(v.q).n === 0n : Math.abs(v.approx) < 1e-12);
const isNegative = (v) => (v.q ? parts(v.q).n < 0n : v.approx < 0);
export const isInteger = (v) => (v.q
    ? v.rad === 1n && parts(v.q).d === 1n
    : Math.abs(v.approx - Math.round(v.approx)) < 1e-12);

/** n = k²·m con m libre de cuadrados. Devuelve null si n es demasiado grande. */
function splitSquare(n) {
    if (n > 10n ** 12n) return null;
    let m = Number(n);
    let k = 1;
    for (let p = 2; p * p <= m; p++) {
        while (m % (p * p) === 0) { m /= p * p; k *= p; }
    }
    return [BigInt(k), BigInt(m)];
}

const neg = (a) => (a.q ? exact(a.q.neg(), a.rad, a.dec) : approx(-a.approx));

function add(a, b) {
    const dec = a.dec || b.dec;
    if (a.q && b.q) {
        if (isZero(a)) return { ...b, dec };
        if (isZero(b)) return { ...a, dec };
        if (a.rad === b.rad) return exact(a.q.add(b.q), a.rad, dec);
    }
    return approx(toNumber(a) + toNumber(b));
}

function mul(a, b) {
    if (a.q && b.q) {
        const split = splitSquare(a.rad * b.rad);
        if (split) return exact(a.q.mul(b.q).mul(fraction(split[0])), split[1], a.dec || b.dec);
    }
    return approx(toNumber(a) * toNumber(b));
}

function div(a, b) {
    if (isZero(b)) throw new MathError('División entre cero.');
    if (a.q && b.q) {
        // 1/(q·√r) = √r / (q·r)
        const inverse = exact(fraction(1n).div(b.q.mul(fraction(b.rad))), b.rad, b.dec);
        return mul(a, inverse);
    }
    return approx(toNumber(a) / toNumber(b));
}

function integerRoot(n, index) {
    const guess = BigInt(Math.round(Number(n) ** (1 / index)));
    return [guess - 1n, guess, guess + 1n].find((r) => r >= 0n && r ** BigInt(index) === n) ?? null;
}

function nthRoot(value, index) {
    if (!Number.isInteger(index) || index < 2 || index > 64) {
        throw new MathError('El índice de la raíz debe ser un entero mayor o igual a 2.');
    }
    const negative = isNegative(value);
    if (negative && index % 2 === 0) throw new MathError('Raíz par de un número negativo.');
    if (value.q && value.rad === 1n) {
        const { n, d } = parts(value.q);
        if (index === 2) {
            const split = splitSquare(n * d);
            if (split) return exact(fraction(split[0], d), split[1], value.dec);
        } else {
            const rn = integerRoot(bigAbs(n), index);
            const rd = integerRoot(d, index);
            if (rn !== null && rd !== null) return exact(fraction(negative ? -rn : rn, rd), 1n, value.dec);
        }
    }
    const x = toNumber(value);
    return approx(Math.sign(x) * Math.abs(x) ** (1 / index));
}

function power(base, exponent) {
    if (exponent.q && exponent.rad === 1n) {
        const { n, d } = parts(exponent.q);
        if (d !== 1n) {
            if (d > 64n) throw new MathError('Exponente fraccionario demasiado complejo.');
            return power(nthRoot(base, Number(d)), exact(fraction(n)));
        }
        if (bigAbs(n) > 64n) throw new MathError('El exponente es demasiado grande (máximo 64).');
        let result = fromInt(1);
        for (let i = 0n; i < bigAbs(n); i++) result = mul(result, base);
        result = { ...result, dec: base.dec };
        return n < 0n ? div(fromInt(1), result) : result;
    }
    return approx(toNumber(base) ** toNumber(exponent));
}

function compare(a, b) {
    const diff = add(a, neg(b));
    if (isZero(diff)) return 0;
    return isNegative(diff) ? -1 : 1;
}

function parseNumber(text) {
    const [whole, decimals = ''] = text.split('.');
    if (whole.length + decimals.length > 15) throw new TemplateError('Ese número tiene demasiadas cifras.');
    return exact(fraction(BigInt(whole + decimals), 10n ** BigInt(decimals.length)), 1n, decimals.length > 0);
}

/* ---------- Evaluación ---------- */

function lookup(env, name) {
    const entry = env(name);
    if (!entry) throw new TemplateError(`El bloque «${name}» no existe. Créalo o revisa el nombre.`);
    return entry;
}

/**
 * Evalúa todo lo numérico del árbol (así afloran los errores) y devuelve el valor,
 * o null si depende de un símbolo algebraico como x.
 * ctx.sign: signo que toma ± en esta pasada (1 o -1).
 * ctx.symbols: valores de prueba para x, y… (solo para comparar expresiones algebraicas).
 */
function fold(node, env, ctx = { sign: 1 }) {
    const go = (n) => fold(n, env, ctx);
    switch (node.t) {
        case 'num': return parseNumber(node.v);
        case 'var': return lookup(env, node.name).value;
        case 'calc': {
            const value = fold(node.body, env, ctx);
            if (value === null) throw new TemplateError('{{= …}} solo admite números y bloques.');
            return value;
        }
        case 'sym': return ctx.symbols?.get(node.name) ?? null;
        case 'group': return go(node.x);
        case 'neg': { const x = go(node.x); return x && neg(x); }
        case 'pm': { const x = go(node.x); return x && (ctx.sign < 0 ? neg(x) : x); }
        case 'pow': {
            const l = go(node.l);
            const r = go(node.r);
            return l && r && power(l, r);
        }
        case 'call': {
            const args = node.args.map(go);
            if (args.some((a) => a === null)) return null;
            const [a, b] = args;
            if (node.fn === 'sqrt') return nthRoot(a, 2);
            if (node.fn === 'root') return nthRoot(b, isInteger(a) ? toNumber(a) : NaN);
            if (node.fn === 'frac') return div(a, b);
            return isNegative(a) ? neg(a) : a;
        }
        case 'bin': {
            const l = go(node.l);
            const r = go(node.r);
            const dividing = node.op === '/' || node.op === '÷' || node.op === '%';
            if (dividing && r && isZero(r)) throw new MathError('División entre cero.');
            if (!l || !r) return null;
            switch (node.op) {
                case '+': return add(l, r);
                case '-': return add(l, neg(r));
                case '±': return add(l, ctx.sign < 0 ? neg(r) : r);
                case '/': case '÷': return div(l, r);
                case '%':
                    if (!isInteger(l) || !isInteger(r)) throw new MathError('«%» solo funciona con enteros.');
                    return fromInt(BigInt(Math.round(toNumber(l))) % BigInt(Math.round(toNumber(r))));
                default: return mul(l, r);
            }
        }
        case 'rel':
            go(node.l);
            go(node.r);
            return null;
        default:
            throw new TemplateError('«&&» y «||» solo se usan en las restricciones.');
    }
}

function holds(node, env) {
    if (node.t === 'and') return holds(node.l, env) && holds(node.r, env);
    if (node.t === 'or') return holds(node.l, env) || holds(node.r, env);
    if (node.t !== 'rel') throw new TemplateError('Cada restricción debe comparar algo, por ejemplo a != b.');
    const l = fold(node.l, env);
    const r = fold(node.r, env);
    if (!l || !r) throw new TemplateError('Las restricciones solo pueden usar números y bloques.');
    const c = compare(l, r);
    return { '=': c === 0, '==': c === 0, '!=': c !== 0, '<': c < 0, '>': c > 0, '<=': c <= 0, '>=': c >= 0 }[node.op];
}

/* ---------- TeX ---------- */

function trimDecimal(x) {
    return String(Number(x.toFixed(4)));
}

/** Decimal exacto si la fracción termina; null si es periódica. */
function terminating(q) {
    const { n, d } = parts(q);
    let rest = d;
    let twos = 0;
    let fives = 0;
    while (rest % 2n === 0n) { rest /= 2n; twos++; }
    while (rest % 5n === 0n) { rest /= 5n; fives++; }
    if (rest !== 1n) return null;
    const places = Math.max(twos, fives);
    if (places === 0) return String(n);
    const digits = String(bigAbs(n) * (10n ** BigInt(places)) / d).padStart(places + 1, '0');
    return `${n < 0n ? '-' : ''}${digits.slice(0, -places)}.${digits.slice(-places)}`;
}

const fracTex = (n, d) => `${n < 0n ? '-' : ''}\\frac{${bigAbs(n)}}{${d}}`;

export function valueTex(v) {
    if (!v.q) return trimDecimal(v.approx);
    const { n, d } = parts(v.q);
    if (v.rad !== 1n) {
        const coefficient = bigAbs(n) === 1n ? '' : String(bigAbs(n));
        const root = `${coefficient}\\sqrt{${v.rad}}`;
        const body = d === 1n ? root : `\\frac{${root}}{${d}}`;
        return n < 0n ? `-${body}` : body;
    }
    if (v.dec) {
        const text = terminating(v.q);
        if (text !== null) return text;
    }
    return d === 1n ? String(n) : fracTex(n, d);
}

/** Respuesta en TeX; «hint» añade ≈ decimal cuando el exacto no es entero ni decimal. */
function answerTex(v, hint) {
    if (!v.q) return `\\approx ${trimDecimal(v.approx)}`;
    const tex = valueTex(v);
    if (!hint || isInteger(v) || (v.dec && v.rad === 1n && terminating(v.q) !== null)) return tex;
    const x = toNumber(v);
    const rounded = trimDecimal(x);
    return `${tex} ${Number(rounded) === x ? '=' : '\\approx'} ${rounded}`;
}

/** Cómo se dibuja un bloque o un {{= …}}: texto, signo y si es fracción. */
function atom(value, tex = valueTex(value)) {
    const negative = tex.startsWith('-');
    return { value, tex, abs: negative ? tex.slice(1) : tex, negative, isFraction: tex.includes('\\frac') };
}

const atomOf = (node, env) => {
    if (node.t === 'var') return lookup(env, node.name);
    if (node.t === 'calc') return atom(fold(node.body, env));
    return null;
};

const hasSymbol = (node) => node.t === 'sym'
    || [node.x, node.l, node.r, ...(node.args ?? [])].some((child) => child && hasSymbol(child));

/** Primer factor de la izquierda de un término (para convertir «+ (−3)» en «− 3»). */
function leftmost(node) {
    if (node.t === 'bin' && !['/', '+', '-', '±'].includes(node.op)) return leftmost(node.l);
    return node.t === 'pow' ? null : node;
}

/**
 * ctx.lead: un signo menos al principio necesita paréntesis (5 − (−3)).
 * ctx.algebra: el segmento tiene x; se omite el coeficiente 1 y se unen signos.
 */
function render(node, env, ctx) {
    const go = (n, extra = {}) => render(n, env, { ...ctx, lead: false, strict: false, abs: null, ...extra });
    const paren = (tex) => `\\left(${tex}\\right)`;

    switch (node.t) {
        case 'num': return node.v;
        case 'sym': return node.name;
        case 'var':
        case 'calc': {
            const a = atomOf(node, env);
            if (ctx.abs === node) return a.abs;
            const needs = ctx.strict ? a.negative || a.isFraction || /[+\-]/.test(a.abs) : ctx.lead && a.negative;
            return needs ? paren(a.tex) : a.tex;
        }
        case 'group': {
            const inner = go(node.x);
            const tex = paren(inner);
            return tex;
        }
        case 'neg': {
            const tex = `-${go(node.x, { lead: true })}`;
            return ctx.lead || ctx.strict ? paren(tex) : tex;
        }
        case 'pm': return `\\pm ${go(node.x, { lead: true })}`;
        case 'pow': {
            const base = node.l.t === 'group' ? go(node.l) : go(node.l, { strict: true });
            const needsGroup = node.l.t === 'pow' || (node.l.t === 'call' && node.l.fn === 'frac')
                || (node.l.t === 'bin');
            const tex = `{${needsGroup ? paren(base) : base}}^{${go(unwrap(node.r))}}`;
            return tex;
        }
        case 'call': {
            const [a, b] = node.args.map(unwrap);
            if (node.fn === 'sqrt') return `\\sqrt{${go(a)}}`;
            if (node.fn === 'root') return `\\sqrt[${go(a)}]{${go(b)}}`;
            if (node.fn === 'abs') return `\\left|${go(a)}\\right|`;
            return `\\frac{${go(a)}}{${go(b)}}`;
        }
        case 'rel': {
            const op = { '==': '=', '!=': '\\neq', '<=': '\\le', '>=': '\\ge' }[node.op] ?? node.op;
            return `${go(node.l)} ${op} ${go(node.r)}`;
        }
        case 'bin': return renderBin(node, env, ctx, go, paren);
        default: throw new TemplateError('«&&» y «||» solo se usan en las restricciones.');
    }
}

function renderBin(node, env, ctx, go, paren) {
    const { op } = node;
    if (op === '/') return `\\frac{${go(unwrap(node.l))}}{${go(unwrap(node.r))}}`;

    const inherit = { lead: ctx.lead, strict: false, abs: ctx.abs };

    if (op === '+' || op === '-' || op === '±') {
        let sign = op === '±' ? '\\pm' : op;
        let rightExtra = { lead: true };
        const first = leftmost(node.r);
        if (ctx.algebra && op !== '±' && first && atomOf(first, env)?.negative) {
            sign = op === '+' ? '-' : '+';
            rightExtra = { abs: first };
        }
        const tex = `${go(node.l, inherit)} ${sign} ${go(node.r, rightExtra)}`;
        return ctx.strict ? paren(tex) : tex;
    }

    const juxtaposable = (n) => n.t === 'sym' || n.t === 'group'
        || (n.t === 'pow' && n.l.t === 'sym')
        || (n.t === 'call' && (n.fn === 'sqrt' || n.fn === 'root'));

    if ((op === '*' || op === 'implicit') && juxtaposable(node.r)) {
        // 1x → x, −1x → −x
        const coefficient = atomOf(node.l, env);
        if (coefficient && ctx.algebra && coefficient.abs === '1' && hasSymbol(node.r)) {
            const minus = coefficient.negative && ctx.abs !== node.l ? '-' : '';
            const tex = `${minus}${go(node.r)}`;
            return minus && ctx.lead ? paren(tex) : tex;
        }
        const right = go(node.r);
        const left = go(node.l, inherit);
        return /^\d/.test(right) ? `${left} \\times ${right}` : `${left}${right}`;
    }

    const right = go(node.r, { lead: true });
    const left = go(node.l, inherit);
    if (op === 'implicit') {
        return /^(\d|\\frac)/.test(right) ? `${left} \\cdot ${right}` : `${left} ${right}`;
    }
    const symbol = { '*': '\\times', '×': '\\times', '·': '\\cdot', '÷': '\\div', '%': '\\bmod' }[op];
    return `${left} ${symbol} ${right}`;
}

/* ---------- Campos de la tarjeta ---------- */

/** Sin signos $, ¿todo el campo es una operación? Solo se admite x como letra suelta. */
export function looksLikeMath(src) {
    if (!/\{\{|\d/.test(src)) return false;
    const rest = src.replace(/\{\{[\s\S]*?\}\}/g, '0').replace(/\b(sqrt|root|abs|frac)\b/g, '');
    return /^[0-9x\s+\-−*/^()|=.,%<>!×÷±·√²³≤≥≠]*$/.test(rest);
}

/** Divide un campo en texto y matemáticas ($…$). «\$» es un signo de pesos literal. */
export function splitField(src) {
    const pieces = src.split(/(?<!\\)\$/);
    if (pieces.length === 1) return [{ math: looksLikeMath(src), src }];
    if (pieces.length % 2 === 0) throw new TemplateError('Falta cerrar un signo «$».');
    return pieces
        .map((text, i) => ({ math: i % 2 === 1, src: text }))
        .filter((piece) => piece.src !== '');
}

function compileField(src, isStatic) {
    return splitField(src).map(({ math, src: piece }) => {
        if (math) return { math: true, src: piece, tree: parse(piece, 'math') };
        const chunks = [];
        let last = 0;
        for (const match of piece.matchAll(/\{\{[\s\S]*?\}\}/g)) {
            chunks.push({ text: piece.slice(last, match.index) });
            if (isStatic) chunks.push({ text: match[0] });
            else chunks.push({ tree: parse(match[0], 'math') });
            last = match.index + match[0].length;
        }
        const tail = piece.slice(last);
        if (!isStatic && tail.includes('{{')) throw new TemplateError('Falta cerrar «}}».');
        chunks.push({ text: tail });
        return { math: false, chunks };
    });
}

function buildField(compiled, env) {
    const output = [];
    for (const segment of compiled) {
        if (segment.math) {
            fold(segment.tree, env);
            const algebra = hasSymbol(segment.tree);
            output.push({ tex: render(segment.tree, env, { algebra }) });
            continue;
        }
        for (const chunk of segment.chunks) {
            if (chunk.tree) output.push({ tex: render(chunk.tree, env, {}) });
            else if (chunk.text) output.push({ text: chunk.text.replace(/\\\$/g, '$') });
        }
    }
    return output;
}

const hasPlusMinus = (node) => node.t === 'pm' || (node.t === 'bin' && node.op === '±')
    || [node.x, node.l, node.r, node.body, ...(node.args ?? [])].some((child) => child && hasPlusMinus(child));

/** Árbol con x → texto que entiende math.js, con los números ya sustituidos. */
function toMathjs(node, env) {
    const value = fold(node, env);
    if (value) {
        if (!value.q) return `(${value.approx})`;
        const { n, d } = parts(value.q);
        const base = d === 1n ? `${n}` : `${n}/${d}`;
        return value.rad === 1n ? `(${base})` : `((${base})*sqrt(${value.rad}))`;
    }
    const go = (n) => toMathjs(n, env);
    switch (node.t) {
        case 'sym': return node.name;
        case 'group': return `(${go(node.x)})`;
        case 'neg': return `(-${go(node.x)})`;
        case 'pow': return `(${go(node.l)})^(${go(node.r)})`;
        case 'call': {
            const args = node.args.map(go);
            if (node.fn === 'frac') return `((${args[0]})/(${args[1]}))`;
            if (node.fn === 'root') return `nthRoot(${args[1]}, ${args[0]})`;
            return `${node.fn}(${args[0]})`;
        }
        case 'bin': {
            const op = { '×': '*', '·': '*', implicit: '*', '÷': '/' }[node.op] ?? node.op;
            if (op === '±' || op === '%') break;
            return `(${go(node.l)} ${op} ${go(node.r)})`;
        }
        default: break;
    }
    throw new TemplateError('No puedo simplificar esa expresión. Usa el modo Fórmula / Manual.');
}

function autoAnswer(compiledFront, env, hint) {
    const maths = compiledFront.filter((segment) => segment.math);
    if (maths.length !== 1) {
        throw new TemplateError(maths.length === 0
            ? 'Auto-calcular necesita una operación entre signos $…$ en el Anverso.'
            : 'Auto-calcular admite una sola operación $…$. Usa el modo Fórmula / Manual.');
    }
    const { tree } = maths[0];
    if (tree.t === 'rel') {
        throw new TemplateError('El Anverso es una ecuación o comparación. Usa el modo Fórmula / Manual.');
    }

    if (hasSymbol(tree)) {
        const simplified = globalThis.math
            .simplify(toMathjs(tree, env), {}, { exactFractions: true })
            .toString();
        const result = parse(simplified, 'math');
        return { parts: [{ tex: render(result, env, { algebra: true }) }], value: null, tree: result };
    }

    const value = fold(tree, env, { sign: 1 });
    let tex = answerTex(value, hint);
    let other = null;
    if (hasPlusMinus(tree)) {
        other = fold(tree, env, { sign: -1 });
        if (compare(value, other) !== 0) {
            tex = compare(value, neg(other)) === 0
                ? `\\pm ${answerTex(isNegative(value) ? other : value, hint)}`
                : `${tex} \\quad\\text{o}\\quad ${answerTex(other, hint)}`;
        }
    }
    return { parts: [{ tex }], value, other };
}

/* ---------- Respuesta a validar ---------- */

const ungroup = (node) => (node.t === 'group' ? ungroup(node.x) : node);
const isRelation = (node) => node.t === 'rel' || node.t === 'and' || node.t === 'or';

export const valueKey = (v) => {
    if (!v.q) return `~${v.approx.toFixed(9)}`;
    const { n, d } = parts(v.q);
    return `${n}/${d}r${v.rad}`;
};
/** { n, d, rad } en BigInt para un valor exacto; null si solo hay aproximación. */
export const valueInfo = (v) => (v.q ? { ...parts(v.q), rad: v.rad } : null);
export const rational = (n, d = 1n, dec = false) => exact(fraction(BigInt(n), BigInt(d)), 1n, dec);
export const squareRoot = (v) => nthRoot(v, 2);
export const multiply = mul;
export const approximate = approx;

/** Valor de una expresión numérica escrita a mano (sin bloques); null si tiene letras. */
export function evaluate(tree) {
    return fold(tree, () => null);
}

/** «Valor a validar»: {{= x}}, {{x}}, x, 2/3 o «x = {{= x}}». */
function compileValue(src) {
    const clean = src.replace(/\$/g, '').trim();
    if (!clean) return null;
    const tree = parse(clean, clean.includes('{{') ? 'math' : 'names');
    if (tree.t !== 'rel') return tree;
    if (tree.op !== '=' && tree.op !== '==') throw new TemplateError('escribe un valor, no una comparación.');
    return tree.r;
}

/** Separa por comas, «;» o saltos de línea que no estén dentro de ( ) o { }. */
export function splitList(src) {
    const list = [];
    let depth = 0;
    let current = '';
    for (const char of src) {
        if (char === '(' || char === '{') depth++;
        if (char === ')' || char === '}') depth--;
        if ((char === ',' || char === ';' || char === '\n') && depth === 0) {
            list.push(current);
            current = '';
        } else {
            current += char;
        }
    }
    list.push(current);
    return list.map((s) => s.trim()).filter(Boolean);
}

function prefixed(label, action) {
    try {
        return action();
    } catch (error) {
        if (error instanceof TemplateError || error instanceof MathError) {
            throw new error.constructor(`${label}: ${error.message}`);
        }
        throw error;
    }
}

function symbolNames(node, names = new Set()) {
    if (node.t === 'sym') names.add(node.name);
    [node.x, node.l, node.r, ...(node.args ?? [])].forEach((child) => child && symbolNames(child, names));
    return names;
}

/** Huella numérica de una expresión con letras, en varios puntos de prueba. */
function probe(tree, env, names) {
    const points = [rational(7, 3), rational(-11, 5), rational(13, 2), rational(29, 7)];
    return points.map((_, i) => {
        const symbols = new Map(names.map((name, j) => [name, points[(i + j) % points.length]]));
        try {
            return valueKey(fold(tree, env, { sign: 1, symbols }));
        } catch {
            return '?';
        }
    }).join('|');
}

/** Copias del árbol con un solo error típico cada una. */
function mutations(node) {
    const out = [];
    if (node.t === 'num') {
        const x = Number(node.v);
        for (const step of [1, -1, 2]) if (x + step > 0) out.push({ t: 'num', v: String(x + step) });
    }
    if (node.t === 'bin' && (node.op === '+' || node.op === '-')) out.push({ ...node, op: node.op === '+' ? '-' : '+' });
    if (node.t === 'neg') out.push(node.x);
    for (const key of ['x', 'l', 'r']) {
        if (node[key]) out.push(...mutations(node[key]).map((child) => ({ ...node, [key]: child })));
    }
    (node.args ?? []).forEach((arg, i) => {
        out.push(...mutations(arg).map((child) => ({ ...node, args: node.args.with(i, child) })));
    });
    return out;
}

function algebraSolution(tree, env) {
    const names = [...symbolNames(tree)].sort();
    const seen = new Set([probe(tree, env, names)]);
    const variants = [];
    for (const candidate of [...mutations(tree), { t: 'neg', x: { t: 'group', x: tree } }]) {
        const key = probe(candidate, env, names);
        if (seen.has(key) || key.includes('?')) continue;
        seen.add(key);
        variants.push(render(candidate, env, { algebra: true }));
    }
    return { kind: 'algebra', tex: render(tree, env, { algebra: true }), variants };
}

function numberSolution(value, other = null) {
    const second = other && compare(value, other) !== 0 ? other : null;
    let tex = valueTex(value);
    if (second) {
        tex = compare(value, neg(second)) === 0
            ? `\\pm ${valueTex(isNegative(value) ? second : value)}`
            : `${tex} \\quad\\text{o}\\quad ${valueTex(second)}`;
    }
    return { kind: 'number', value, other: second, tex };
}

function solve(tree, env) {
    const value = fold(tree, env, { sign: 1 });
    if (value === null) return algebraSolution(tree, env);
    return numberSolution(value, hasPlusMinus(tree) ? fold(tree, env, { sign: -1 }) : null);
}

/** Sin «Valor a validar», un Reverso manual solo se valida si dice un único resultado. */
function manualSolution(back, env) {
    const found = new Map();
    for (const segment of back) {
        if (!segment.math) {
            for (const chunk of segment.chunks) {
                if (chunk.tree) found.set(valueKey(fold(chunk.tree, env) ?? rational(0)), chunk.tree);
            }
            continue;
        }
        let { tree } = segment;
        let symbol = '';
        if (isRelation(tree)) {
            const left = tree.t === 'rel' && ungroup(tree.l);
            if (!left || left.t !== 'sym' || (tree.op !== '=' && tree.op !== '==') || isRelation(tree.r)) continue;
            symbol = left.name;
            tree = tree.r;
        }
        const value = fold(tree, env);
        found.set(`${symbol}:${value ? valueKey(value) : render(tree, env, { algebra: true })}`, tree);
    }
    return found.size === 1 ? solve([...found.values()][0], env) : { kind: 'none' };
}

const fractionParts = (node) => {
    const n = ungroup(node);
    if (n.t === 'call' && n.fn === 'frac') return n.args;
    if (n.t === 'bin' && n.op === '/') return [n.l, n.r];
    return null;
};

/** Resultados de errores habituales al hacer la operación del Anverso. */
function commonSlips(tree, env) {
    const root = ungroup(tree);
    if (root.t !== 'bin') return [];
    const attempts = [];
    const l = () => fold(root.l, env);
    const r = () => fold(root.r, env);
    const left = fractionParts(root.l);
    const right = fractionParts(root.r);
    const terms = () => [...left, ...right].map((node) => fold(node, env));

    if (root.op === '+' || root.op === '-') {
        if (left && right) {
            // sumar numeradores y denominadores sin buscar el común
            attempts.push(() => {
                const [a, b, c, d] = terms();
                return div(add(a, root.op === '+' ? c : neg(c)), add(b, d));
            });
            attempts.push(() => {
                const [a, b, c, d] = terms();
                return div(add(a, root.op === '+' ? c : neg(c)), mul(b, d));
            });
        }
        attempts.push(() => add(l(), root.op === '+' ? neg(r()) : r()));
    } else if (['*', '×', '·', 'implicit'].includes(root.op)) {
        attempts.push(() => div(l(), r()));
        attempts.push(() => add(l(), r()));
    } else if (root.op === '÷' || root.op === '/') {
        attempts.push(() => mul(l(), r()));
    }

    return attempts.flatMap((attempt) => {
        try {
            const value = attempt();
            return value ? [value] : [];
        } catch {
            return [];
        }
    });
}

/* ---------- Bloques random ---------- */

export function isValidName(name) {
    return NAME_RE.test(name) && !Object.hasOwn(FUNCTIONS, name);
}

function readNumber(raw, label, name) {
    const x = Number(raw);
    if (raw === '' || raw === null || raw === undefined || !Number.isFinite(x) || Math.abs(x) > 1e9) {
        throw new TemplateError(`Bloque «${name}»: escribe un número válido en ${label}.`);
    }
    return x;
}

function integerRange(rawMin, rawMax, step, label, name) {
    const min = readNumber(rawMin, `el mínimo${label}`, name);
    const max = readNumber(rawMax, `el máximo${label}`, name);
    if (!Number.isInteger(min) || !Number.isInteger(max)) {
        throw new TemplateError(`Bloque «${name}»: el mínimo y máximo${label} deben ser enteros.`);
    }
    if (min > max) throw new TemplateError(`Bloque «${name}»: el mínimo${label} es mayor que el máximo.`);
    return { min, max, step, count: Math.floor((max - min) / step) + 1 };
}

/** Devuelve una función que sortea un valor del bloque. */
function compileVariable(v) {
    const { name } = v;
    const pick = (range, rng) => range.min + range.step * Math.floor(rng() * range.count);

    if (v.type === 'int') {
        const step = v.step === '' || v.step === undefined ? 1 : readNumber(v.step, 'el paso', name);
        if (!Number.isInteger(step) || step < 1) {
            throw new TemplateError(`Bloque «${name}»: el paso debe ser un entero positivo.`);
        }
        const range = integerRange(v.min, v.max, step, '', name);
        return (rng) => atom(fromInt(pick(range, rng)));
    }

    if (v.type === 'decimal') {
        const places = readNumber(v.decimals, 'los decimales', name);
        if (!Number.isInteger(places) || places < 1 || places > 4) {
            throw new TemplateError(`Bloque «${name}»: usa de 1 a 4 decimales.`);
        }
        const min = readNumber(v.min, 'el mínimo', name);
        const max = readNumber(v.max, 'el máximo', name);
        if (min > max) throw new TemplateError(`Bloque «${name}»: el mínimo es mayor que el máximo.`);
        const scale = 10 ** places;
        const low = Math.ceil(Number((min * scale).toFixed(6)));
        const high = Math.floor(Number((max * scale).toFixed(6)));
        if (low > high) throw new TemplateError(`Bloque «${name}»: no hay valores con ${places} decimales en ese rango.`);
        return (rng) => {
            const k = low + Math.floor(rng() * (high - low + 1));
            const value = exact(fraction(BigInt(k), BigInt(scale)), 1n, true);
            return atom(value, (k / scale).toFixed(places));
        };
    }

    if (v.type === 'fraction') {
        const num = integerRange(v.numMin, v.numMax, 1, ' del numerador', name);
        const den = integerRange(v.denMin, v.denMax, 1, ' del denominador', name);
        if (den.min === 0 && den.max === 0) {
            throw new TemplateError(`Bloque «${name}»: el denominador no puede ser siempre 0.`);
        }
        return (rng) => {
            const n = pick(num, rng);
            let d = 0;
            for (let i = 0; d === 0 && i < 50; i++) d = pick(den, rng);
            if (d === 0) throw new MathError('División entre cero.');
            const value = exact(fraction(BigInt(n), BigInt(d)));
            // se muestra como salió (2/4), para poder pedir que se simplifique
            const sign = (n < 0) !== (d < 0) && n !== 0 ? '-' : '';
            const tex = Math.abs(d) === 1
                ? `${sign}${Math.abs(n)}`
                : `${sign}\\frac{${Math.abs(n)}}{${Math.abs(d)}}`;
            return atom(value, tex);
        };
    }

    throw new TemplateError(`Bloque «${name}»: tipo desconocido.`);
}

/* ---------- Generación ---------- */

export function seededRandom(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = Math.imul(a ^ (a >>> 15), a | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function splitConstraints(src) {
    const list = [];
    let depth = 0;
    let current = '';
    for (const char of src) {
        if (char === '(') depth++;
        if (char === ')') depth--;
        if ((char === ',' || char === ';' || char === '\n') && depth === 0) {
            list.push(current);
            current = '';
        } else {
            current += char;
        }
    }
    list.push(current);
    return list.map((s) => s.trim()).filter(Boolean);
}

function compileTemplate(tpl) {
    const isStatic = tpl.type === 'static';
    const variables = isStatic ? [] : tpl.variables ?? [];
    const samplers = new Map();
    for (const v of variables) {
        if (!isValidName(v.name)) {
            throw new TemplateError(`«${v.name}» no sirve como nombre de bloque (empieza con letra, sin espacios).`);
        }
        if (samplers.has(v.name)) throw new TemplateError(`Hay dos bloques llamados «${v.name}».`);
        if (v.type === 'expr') {
            if (!String(v.expr ?? '').trim()) throw new TemplateError(`Bloque «${v.name}»: escribe la expresión.`);
            samplers.set(v.name, { definition: v, tree: parse(v.expr, 'names') });
        } else {
            samplers.set(v.name, { definition: v, sample: compileVariable(v) });
        }
    }

    const constraints = isStatic
        ? []
        : splitConstraints(tpl.constraints ?? '').map((src) => ({ src, tree: parse(src, 'names') }));
    const front = compileField(tpl.front ?? '', isStatic);
    const manual = isStatic || tpl.backMode === 'manual';
    const back = manual ? compileField(tpl.back ?? '', isStatic) : [];

    // en «Automático», las estáticas son de autoevaluación: no hay nada que validar
    const mode = tpl.answerMode ?? 'auto';
    const graded = mode !== 'self_grade' && !(isStatic && mode === 'auto');
    const answer = graded ? prefixed('Valor a validar', () => compileValue(tpl.answerValue ?? '')) : null;
    const distractors = graded
        ? prefixed('Distractores', () => splitList(tpl.distractors ?? '').map((src) => ({
            field: compileField(src, isStatic),
            tree: src.includes('{{') || looksLikeMath(src) ? compileValue(src) : null,
        })))
        : [];
    return { isStatic, manual, samplers, constraints, front, back, answer, distractors };
}

function instantiate(tpl, compiled, rng) {
    const { samplers, constraints, front, back, manual } = compiled;
    const values = new Map();

    // los sorteados primero, para que el resultado no dependa del orden de uso
    for (const [name, s] of samplers) if (s.sample) values.set(name, s.sample(rng));

    const resolving = new Set();
    const env = (name) => {
        if (values.has(name)) return values.get(name);
        const s = samplers.get(name);
        if (!s) return null;
        if (resolving.has(name)) throw new TemplateError(`El bloque «${name}» depende de sí mismo.`);
        resolving.add(name);
        const value = fold(s.tree, env);
        if (value === null) throw new TemplateError(`Bloque «${name}»: solo admite números y otros bloques.`);
        resolving.delete(name);
        values.set(name, atom(value));
        return values.get(name);
    };

    for (const [name, s] of samplers) {
        const entry = env(name);
        if (s.definition.excludeZero && isZero(entry.value)) return { rejected: `«${name}» salió 0 y está excluido` };
    }
    for (const c of constraints) {
        if (!holds(c.tree, env)) return { rejected: `no se cumple la restricción «${c.src}»` };
    }

    const frontParts = buildField(front, env);
    let backParts;
    let results = [];
    let solution = null;
    let slips = [];
    if (manual) {
        backParts = buildField(back, env);
        // para «Solo resultado entero»: cada {{= …}} del reverso
        const collect = (node) => {
            if (!node) return;
            if (node.t === 'calc') results.push(fold(node.body, env));
            [node.x, node.l, node.r, ...(node.args ?? [])].forEach(collect);
        };
        back.forEach((segment) => (segment.math ? collect(segment.tree)
            : segment.chunks.forEach((chunk) => collect(chunk.tree))));
    } else {
        const answer = autoAnswer(front, env, tpl.showDecimalHint);
        backParts = answer.parts;
        results = [answer.value, answer.other].filter(Boolean);
        if (!compiled.answer) {
            solution = answer.tree ? algebraSolution(answer.tree, env) : numberSolution(answer.value, answer.other);
            slips = commonSlips(front.find((segment) => segment.math).tree, env);
        }
    }
    if (!compiled.isStatic && tpl.requireIntegerResult && results.some((v) => !isInteger(v))) {
        return { rejected: 'el resultado no es entero' };
    }

    if (compiled.answer) {
        solution = { ...prefixed('Valor a validar', () => solve(compiled.answer, env)), explicit: true };
    }
    solution ??= compiled.manual ? manualSolution(back, env) : { kind: 'none' };

    const distractors = compiled.distractors.map(({ field, tree }) => prefixed('Distractores', () => ({
        parts: buildField(field, env),
        value: tree ? fold(tree, env) : null,
    })));

    const random = [...samplers].filter(([, s]) => s.sample).map(([name]) => name);
    return {
        front: frontParts,
        back: backParts,
        solution,
        slips,
        distractors,
        values: [...samplers.keys()].map((name) => ({ name, tex: env(name).tex })),
        signature: random.map((name) => `${name}=${env(name).tex}`).join('|'),
    };
}

/**
 * Genera una instancia de la plantilla. Lanza TemplateError o MathError con un
 * mensaje para el autor. «avoidSignature» evita repetir los mismos números.
 */
export function generate(tpl, { seed = Date.now(), avoidSignature = null } = {}) {
    const compiled = compileTemplate(tpl);
    const rng = seededRandom(seed);
    const reasons = new Map();
    let discarded = 0;
    let repeated = null;

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        let instance;
        try {
            instance = instantiate(tpl, compiled, rng);
        } catch (error) {
            if (!(error instanceof MathError)) throw error;
            instance = { rejected: error.message, math: true };
        }
        if (instance.rejected) {
            discarded++;
            const seen = reasons.get(instance.rejected) ?? { count: 0, math: instance.math };
            seen.count++;
            reasons.set(instance.rejected, seen);
        } else if (avoidSignature && instance.signature === avoidSignature) {
            repeated = instance;
        } else {
            return { ...instance, discarded };
        }
    }
    if (repeated) return { ...repeated, discarded };

    const [reason, info] = [...reasons].sort((a, b) => b[1].count - a[1].count)[0];
    throw new MathError(info.math
        ? `${reason} Ocurrió en los ${MAX_ATTEMPTS} intentos: revisa la operación o los rangos.`
        : `Ninguna combinación válida en ${MAX_ATTEMPTS} intentos: ${reason}. Cambia los rangos o la restricción.`);
}

/** Bloques usados como divisor: sirve para activar «Excluir 0» solo. */
export function findDivisors(tpl) {
    const names = new Set();
    const visit = (node, dividing) => {
        if (!node) return;
        if (node.t === 'var' && dividing) names.add(node.name);
        if (node.t === 'group' || node.t === 'calc') return visit(node.x ?? node.body, dividing);
        if (node.t === 'neg') return visit(node.x, dividing);
        const divides = node.t === 'bin' && ['/', '÷', '%'].includes(node.op);
        visit(node.x, false);
        visit(node.l, false);
        visit(node.r, divides);
        (node.args ?? []).forEach((arg, i) => visit(arg, node.fn === 'frac' && i === 1));
    };
    const sources = [tpl.front, tpl.backMode === 'manual' ? tpl.back : '', tpl.answerValue];
    for (const src of sources) {
        try {
            for (const segment of compileField(src ?? '', false)) {
                if (segment.math) visit(segment.tree, false);
                else segment.chunks.forEach((chunk) => visit(chunk.tree, false));
            }
        } catch { /* mientras se escribe puede haber sintaxis a medias */ }
    }
    for (const v of tpl.variables ?? []) {
        if (v.type !== 'expr') continue;
        try { visit(parse(v.expr, 'names'), false); } catch { /* idem */ }
    }
    return names;
}

/* ---------- Renombrar un bloque ---------- */

function renameTokens(src, mode, from, to) {
    let tokens;
    try { tokens = tokenize(src, mode); } catch { return src; }
    let out = src;
    for (const t of tokens.reverse()) {
        if (t.type === 'calc') {
            out = out.slice(0, t.s) + renameTokens(t.value, 'names', from, to) + out.slice(t.e);
        } else if (t.value === from && (t.type === 'var' || (t.type === 'id' && mode === 'names'))) {
            out = out.slice(0, t.s) + to + out.slice(t.e);
        }
    }
    return out;
}

/** En campos de texto solo cambian las referencias dentro de {{ }}. */
export function renameInField(src, from, to) {
    return src.replace(/\{\{[\s\S]*?\}\}/g, (block) => renameTokens(block, 'math', from, to));
}

export function renameInExpression(src, from, to) {
    return renameTokens(src, 'names', from, to);
}
