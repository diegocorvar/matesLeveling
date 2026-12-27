/*
 * Fracciones y mixtas: cómo se dibujan en HTML y cómo se leen en voz alta. Funciones puras: no tocan
 * el DOM. Los estilos están en fractions.css.
 *
 * Una fracción es { negative, whole, n, d }, con cifras como texto; whole = null si no es mixta.
 */

const UNITS = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece',
    'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós', 'veintitrés',
    'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'];
const TENS = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
const PARTS = ['', '', 'medio', 'tercio', 'cuarto', 'quinto', 'sexto', 'séptimo', 'octavo', 'noveno', 'décimo', 'onceavo', 'doceavo',
    'treceavo', 'catorceavo', 'quinceavo', 'dieciseisavo', 'diecisieteavo', 'dieciochoavo', 'diecinueveavo', 'veinteavo'];

/** Un entero en palabras hasta 99; más allá, sus cifras. */
function words(value) {
    const x = Number(value);
    if (x < 30) return UNITS[x];
    if (x > 99) return String(value);
    return x % 10 ? `${TENS[Math.floor(x / 10)]} y ${UNITS[x % 10]}` : TENS[x / 10];
}

/** Delante de un sustantivo: «un tercio», «veintiún quintos», «treinta y un enteros». */
const counting = (value) => words(value).replace(/veintiuno$/, 'veintiún').replace(/uno$/, 'un');

/** «dos enteros y un tercio», «menos siete tercios». */
export function spokenFraction({ negative, whole = null, n, d }) {
    const one = Number(n) === 1;
    const name = PARTS[Number(d)];
    const part = name ? `${counting(n)} ${name}${one ? '' : 's'}` : `${words(n)} sobre ${words(d)}`;
    const first = whole === null ? '' : `${counting(whole)} ${Number(whole) === 1 ? 'entero' : 'enteros'} y `;
    return `${negative ? 'menos ' : ''}${first}${part}`;
}

/** Lee el TeX de una fracción o mixta escrita sola; null si es cualquier otra cosa. */
export function fractionFromTex(tex) {
    // \frac{-7}{3} es −7/3 escrita con el signo arriba
    const match = /^(-?)(\d+)?\\frac\{(\d+)\}\{(\d+)\}$/.exec(tex.replace(/^\\frac\{-/, '-\\frac{'));
    if (!match) return null;
    const [, sign, whole = null, n, d] = match;
    return { negative: sign === '-', whole, n, d };
}

/** El HTML de la fracción apilada. Se lee como una sola cosa, no cifra por cifra. */
export function fractionHtml(fraction) {
    const { negative, whole = null, n, d } = fraction;
    for (const digits of [n, d, whole ?? '0']) {
        if (!/^\d+$/.test(digits)) throw new TypeError('Una fracción solo lleva cifras.');
    }
    return `<span class="fraction" role="img" aria-label="${spokenFraction(fraction)}">`
        + `${negative ? '<span class="fraction-sign">−</span>' : ''}`
        + `${whole === null ? '' : `<span class="fraction-whole">${whole}</span>`}`
        + `<span class="fraction-stack"><span class="fraction-top">${n}</span><span class="fraction-bottom">${d}</span></span></span>`;
}
