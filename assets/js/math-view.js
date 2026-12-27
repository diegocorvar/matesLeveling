/*
 * Pinta las partes de una tarjeta (texto y matemáticas) igual en el estudio y en la vista previa del
 * panel: fracciones sueltas y comparaciones en HTML, lo demás con KaTeX.
 */

import { fractionFromTex, fractionHtml, spokenFraction } from './fractions.js';

/** Cómo se nombra cada signo en voz alta. */
export const SIGN_NAMES = { '<': 'menor que', '=': 'igual a', '>': 'mayor que' };

function node(className, ...children) {
    const span = document.createElement('span');
    span.className = className;
    span.append(...children);
    return span;
}

/** displaystyle: fracciones a tamaño completo, legibles en el móvil. */
export function mathSpan(tex) {
    const span = node('math');
    globalThis.katex.render(`\\displaystyle ${tex}`, span, { throwOnError: false });
    return span;
}

function fractionNode(fraction) {
    const holder = document.createElement('template');
    // fractionHtml solo acepta cifras
    holder.innerHTML = fractionHtml(fraction);
    return holder.content.firstElementChild;
}

/** Pone un signo en el hueco, o lo vacía con null. */
export function fillSlot(slot, sign) {
    slot.classList.toggle('is-filled', Boolean(sign));
    slot.setAttribute('aria-label', sign ? SIGN_NAMES[sign] : 'hueco para el signo');
    slot.replaceChildren(...(sign ? [node('', sign)] : []));
}

function comparisonNode({ left, right, sign }) {
    const slot = node('comparison-slot');
    slot.setAttribute('role', 'img');
    fillSlot(slot, sign);
    return node('comparison', mathNode(left), slot, mathNode(right));
}

export function mathNode(part) {
    if (part.comparison) return comparisonNode(part.comparison);
    return part.fraction ? fractionNode(part.fraction) : mathSpan(part.tex);
}

export function paint(container, parts) {
    container.replaceChildren(...parts.map((part) => (part.tex === undefined ? node('text', part.text) : mathNode(part))));
}

const speakTex = (tex) => {
    const fraction = fractionFromTex(tex);
    if (fraction) return spokenFraction(fraction);
    return tex
        .replace(/\\sqrt\{([^{}]*)\}/g, ' raíz de $1 ')
        .replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, '$1/$2')
        .replace(/\\pm/g, 'más menos ')
        .replace(/\\(times|cdot)/g, ' por ')
        .replace(/\\(left|right|quad|text)/g, ' ')
        .replace(/[{}]/g, '');
};

/** Texto para el lector de pantalla. */
export function speak(parts) {
    return parts.map(({ text, tex, comparison }) => {
        if (comparison) return `${speakTex(comparison.left.tex)} ${SIGN_NAMES[comparison.sign] ?? 'hueco'} ${speakTex(comparison.right.tex)}`;
        const words = text ?? speakTex(tex);
        return SIGN_NAMES[words.trim()] ?? words;
    }).join(' ').replace(/\s+/g, ' ').trim();
}
