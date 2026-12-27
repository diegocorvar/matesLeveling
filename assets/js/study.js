/*
 * Sesión de estudio del alumno: pinta la tarjeta, recoge la respuesta y la envía. Aquí solo se
 * decide si acertó (answer-checker.js); puntos, repaso y premios los dice el servidor.
 */

import { leaveIfSignedOut, requireStudentSession } from './auth.js';
import {
    acknowledgeCelebrations, applyMark, completeSession, getCelebrations, getMarks, getOpenPoints, getPointRules, getQueue, getRank, getSrsConfig, getTemplates,
    getWeek, hasCards, openChest, submitAnswer,
} from './student-api.js';
import { toApiError } from './supabase-client.js';
import { createOutbox } from './outbox.js';
import {
    AGAIN, SRS_DEFAULTS, describeDelay, mexicoDay, nextInstance, pickNext, previewDelays, stepsLeft,
} from './srs.js';
import { ALMOST, CORRECT, checkAnswer, checkFraction, resolveAnswer } from './answer-checker.js';
import { SIGNS, comparisonPart, withFraction } from './math-engine.js';
import { fillSlot, mathSpan, paint, speak } from './math-view.js';
import { weekHint, weekView } from './gamification.js';
import { sound } from './audio.js';
import { applyTheme, emblemSvg, setPalettes } from './ranks-theme.js';
import { RARITIES, badgeSvg } from './achievement-emblems.js';
import { celebrate, classPoints, withLevelUp, wonIn } from './celebrations.js';
import { levelUp } from './levels.js';

const $ = (selector) => document.querySelector(selector);
const ALLOWED = /[^\d\-./()√]/g;

const input = $('#answer');

/** «Seguir estudiando»: solo cuenta cuando ya no queda nada de la sesión diaria. */
const wantsExtended = new URLSearchParams(location.search).get('mode') === 'extended';

let student = null;
/** 'daily' o 'extended': lo decide el servidor con cada tarjeta. */
let kind = 'daily';
let templates = new Map();
/** Pasos e intervalos que puso el profesor. */
let config = SRS_DEFAULTS;
/** Cómo va hoy cada tarjeta desde su último acierto: 'failed' o 'almost'. */
let marks = new Map();
/** Las que hoy ya se acertaron: volver a verlas las afianza, pero no da más puntos. */
let solved = new Set();
/** Plantillas que no se pudieron abrir. El servidor las sigue viendo pendientes. */
let broken = [];
/** Las de esta sesión que todavía salen hoy: { id, position, srs }. */
let queue = [];
/** Aciertos que hacen falta para terminar: una nueva pide uno por cada paso de aprendizaje. */
let goal = 0;
let lastId = null;
/** { template, instance, plan, done, failed, stale, srs }; srs es cómo quedó al calificarla. */
let card = null;

const outbox = createOutbox(submitAnswer);

/* ---------- Pintado ---------- */

/** Una fórmula más ancha que la pantalla se puede desplazar también con teclado. */
function makeScrollable(container) {
    for (const span of container.querySelectorAll('.math')) {
        if (span.scrollWidth > span.clientWidth + 1) span.tabIndex = 0;
    }
}

function announce(message) {
    const region = $('#announcer');
    region.textContent = '';
    setTimeout(() => { region.textContent = message; }, 30);
}

const showBanner = (message) => {
    $('#banner').textContent = message;
    $('#banner').hidden = false;
};

/**
 * Hace algo que depende del servidor. Si falla, deja el aviso con «Reintentar», que repite la
 * misma acción, y devuelve false.
 */
async function attempt(action, message = '') {
    $('#retry').hidden = true;
    try {
        await action();
        return true;
    } catch (error) {
        const problem = toApiError(error);
        await leaveIfSignedOut(problem);
        console.warn(error);
        $('#loading').hidden = true;
        $('#retry-text').textContent = message ? `${message} ${problem.message}` : problem.message;
        $('#retry').hidden = false;
        $('#next').hidden = true;
        $('#retry-button').onclick = () => {
            // sin la librería del CDN, solo recargar la vuelve a pedir
            if (globalThis.supabase) attempt(action, message);
            else location.reload();
        };
        $('#retry-button').focus({ preventScroll: true });
        $('#retry').scrollIntoView({ block: 'nearest' });
        return false;
    }
}

function renderProgress() {
    // la barra avanza con cada paso; el número, con cada tarjeta que termina por hoy
    const done = Math.max(0, goal - stepsPending());
    const left = queue.length === 1 ? 'Queda 1' : `Quedan ${queue.length}`;
    $('#count').textContent = left;
    const bar = $('#progress');
    bar.setAttribute('aria-valuemax', goal);
    bar.setAttribute('aria-valuenow', done);
    bar.setAttribute('aria-valuetext', `${left} de esta sesión`);
    bar.style.setProperty('--done', goal ? done / goal : 0);
}

const stepsPending = () => queue.reduce((sum, { srs }) => sum + stepsLeft(srs, config), 0);
const upcoming = () => pickNext(queue, lastId, new Date(), config);
const drop = (id) => { queue = queue.filter((item) => item.id !== id); };

/* ---------- Tarjeta ---------- */

/** Prepara la que sigue. Una que no se puede abrir se avisa: el profesor debe arreglarla. */
function show() {
    const template = templates.get(upcoming().id);
    try {
        const instance = nextInstance(template);
        card = { template, instance, plan: resolveAnswer(template, instance), done: false, failed: false, stale: false };
    } catch (error) {
        console.warn(`Tarjeta con problemas (${template.id}): ${error.message}`);
        goal -= stepsLeft(template.srs, config);
        drop(template.id);
        broken.push(template);
        return showBroken([template], { last: !upcoming() });
    }
    lastId = template.id;
    template.srs.lastInstanceSignature = card.instance.signature;
    render();
}

function render() {
    const { template, instance, plan } = card;
    for (const id of ['#loading', '#broken']) $(id).hidden = true;
    renderProgress();
    $('#deck').textContent = template.deck.split('::').join(' / ');
    paint($('#question'), instance.front);
    $('#reverse').hidden = true;
    $('#reverse').replaceChildren();
    for (const id of ['#card', '#dock', '#count', '#progress']) $(id).hidden = false;
    $('#input-form').hidden = plan.mode !== 'input' || plan.widget === 'fraction';
    $('#fraction-form').hidden = plan.widget !== 'fraction';
    $('#choice-form').hidden = plan.mode !== 'multiple_choice';
    $('#self-box').hidden = plan.mode !== 'self_grade';
    $('#feedback').hidden = true;
    makeScrollable($('#question'));

    if (plan.widget === 'fraction') {
        resetFraction();
    } else if (plan.mode === 'input') {
        input.value = '';
        input.readOnly = false;
        input.className = 'answer-input';
        $('#keypad').hidden = false;
        $('#hint').textContent = '';
        renderPreview();
        input.focus({ preventScroll: true });
    } else if (plan.mode === 'multiple_choice') {
        renderOptions(plan);
        $('#question').focus({ preventScroll: true });
    } else {
        $('#reveal').hidden = false;
        $('#ratings').hidden = true;
        for (const button of $('#ratings').querySelectorAll('button')) button.disabled = false;
        $('#reveal').focus({ preventScroll: true });
    }
    window.scrollTo(0, 0);
}

/* ---------- Calificación ---------- */

/** Pone la respuesta en la cola de envíos, con su propio id, y anota cómo queda la tarjeta. */
function record(outcome, { response = null, rating = null }, saved) {
    const { template, instance, plan } = card;
    applyMark(marks, template.id, outcome);
    if (outcome === 'correct') solved.add(template.id);
    outbox.add({ cardId: template.id, outcome, mode: plan.mode, signature: instance.signature, response, rating }, saved);
}

/**
 * Califica la tarjeta y envía la respuesta: { response } si la escribió o eligió, { rating } si se
 * autoevaluó. «settled» recibe los puntos cuando el servidor la guarda; hasta entonces no se pasa
 * a la siguiente. Devuelve cómo iba antes la tarjeta hoy.
 */
function grade(failed, given, settled) {
    const current = card;
    const before = marks.get(current.template.id);
    let earned = 0;
    current.done = true;
    current.failed = failed;
    record(failed ? 'incorrect' : 'correct', given, (result) => {
        earned = result.points;
        current.srs = result.srs;
        // respondida en otra pestaña, o el profesor la cambió: hay que volver a pedir la cola
        current.stale = !result.accepted;
    });
    attempt(async () => {
        await outbox.flush();
        settled(earned);
    }, 'Tu respuesta todavía no se guardó.');
    return before;
}

const points = (n) => `+${n} ${n === 1 ? 'punto' : 'puntos'}`;

function next() {
    if (card.stale) return start();
    // cuándo vuelve lo decide el servidor; sin fecha para hoy, ya terminó
    if (card.srs) Object.assign(card.template.srs, card.srs);
    else drop(card.template.id);
    if (upcoming()) show();
    else finish();
}

/** Cuándo vuelve a salir hoy una tarjeta recién calificada. */
function comeback({ dueAt }) {
    const seconds = Math.round((dueAt - Date.now()) / 1000);
    return seconds <= config.learnAheadMinutes * 60 ? 'en un momento' : `en ${describeDelay(seconds).long}`;
}

/** Lo que se muestra al fallar: el valor validado y, si aporta algo, el reverso. */
function paintSolution() {
    const { instance } = card;
    const box = $('#solution');
    const value = document.createElement('div');
    value.className = 'solution-value';
    const steps = document.createElement('div');
    const { back } = instance;

    paint(value, solutionParts());

    const shown = value.textContent;
    paint(steps, back);
    steps.className = 'solution-steps';
    box.replaceChildren(value, ...(back.length && steps.textContent !== shown ? [steps] : []));
    box.hidden = false;
    makeScrollable(box);
}

/** «Casi»: se anota y deja corregir. Si no llega ahora, saldrá antes que la siguiente respuesta. */
function noteAlmost(response, reason) {
    record('almost', { response });
    outbox.flush().catch(() => {});
    sound.almost(reason);
}

/** El veredicto se ve al momento; «Siguiente» espera a que la respuesta esté guardada. */
function showFeedback(correct) {
    const verdict = $('#verdict');
    verdict.className = `verdict ${correct ? 'is-correct' : 'is-wrong'}`;
    verdict.textContent = correct ? '¡Correcto!' : 'No es correcto. La respuesta es:';

    $('#solution').hidden = true;
    if (!correct) paintSolution();
    $('#feedback-note').textContent = correct ? '' : 'Esta tarjeta volverá a salir en un momento.';
    $('#next').textContent = 'Guardando…';
    // aria-disabled y no disabled: puede tener el foco mientras espera
    $('#next').setAttribute('aria-disabled', 'true');
    $('#next').hidden = false;
    $('#feedback').hidden = false;

    const answer = correct ? '' : ` ${speak($('#solution').hidden ? [] : solutionParts())}`;
    announce(`${verdict.textContent}${answer} ${$('#feedback-note').textContent}`.trim());
    $('#next').focus({ preventScroll: true });
    $('#next').scrollIntoView({ block: 'nearest' });
}

/** La respuesta ya está guardada: suma los puntos a la vista y deja seguir. */
function settleFeedback(earned) {
    if (earned) {
        $('#verdict').textContent = `¡Correcto! ${points(earned)}`;
        announce(points(earned));
    }
    let note = '';
    if (card.stale) note = 'Esta tarjeta ya no estaba pendiente: no suma ni quita puntos.';
    else if (card.srs) note = card.failed ? `Esta tarjeta volverá a salir ${comeback(card.srs)}.` : `La verás otra vez ${comeback(card.srs)}, para afianzarla.`;
    $('#feedback-note').textContent = note;
    $('#next').textContent = card.failed ? 'Entendido' : 'Siguiente';
    $('#next').removeAttribute('aria-disabled');
    $('#next').hidden = false;
    $('#next').focus({ preventScroll: true });
    $('#next').scrollIntoView({ block: 'nearest' });
}

function solutionParts() {
    const { instance, plan } = card;
    // el Reverso puede ser una explicación: la comparación completa se arma aparte
    if (plan.widget === 'comparison') return [comparisonPart(instance.solution, instance.solution.sign)];
    if (plan.widget === 'fraction') return [withFraction(instance.solution.tex)];
    if (plan.mode === 'multiple_choice') return plan.options.find((o) => o.correct).parts;
    return instance.solution.explicit ? [{ tex: instance.solution.tex }] : instance.back;
}

/* ---------- Teclado matemático ---------- */

/** TeX de lo escrito, también a medias: lo que falta se ve como un cuadro. */
function previewTex(text) {
    let i = 0;
    const unwrap = (tex) => (tex.startsWith('\\left(') && tex.endsWith('\\right)') ? tex.slice(6, -7) : tex);
    const BOX = '\\square';

    function atom() {
        const char = text[i];
        if (char === undefined) return null;
        if (/[\d.]/.test(char)) {
            const number = /^[\d.]+/.exec(text.slice(i))[0];
            i += number.length;
            return text[i] === '√' ? number + atom() : number;
        }
        i++;
        if (char === '√') {
            const inside = atom();
            return `\\sqrt{${inside ? unwrap(inside) : BOX}}`;
        }
        if (char === '(') {
            const inside = sequence(true);
            if (text[i] !== ')') return `(${inside}`;
            i++;
            return `\\left(${inside}\\right)`;
        }
        return char;
    }

    function sequence(nested) {
        const items = [];
        while (i < text.length && !(nested && text[i] === ')')) {
            if (text[i] !== '/') {
                items.push(atom());
                continue;
            }
            i++;
            const top = items.length && items.at(-1) !== '-' ? items.pop() : BOX;
            let bottom = atom() ?? BOX;
            if (bottom === '-') bottom += atom() ?? BOX;
            items.push(`\\frac{${unwrap(top)}}{${unwrap(bottom)}}`);
        }
        return items.join('');
    }

    return sequence(false);
}

function renderPreview() {
    const preview = $('#preview');
    preview.replaceChildren(...(input.value ? [mathSpan(previewTex(input.value))] : []));
    preview.scrollLeft = preview.scrollWidth;
}

function changed() {
    input.classList.remove('is-almost');
    $('#hint').textContent = '';
    renderPreview();
}

function typeKey(text) {
    if (card.done || input.value.length - (input.selectionEnd - input.selectionStart) >= input.maxLength) return;
    input.setRangeText(text, input.selectionStart, input.selectionEnd, 'end');
    changed();
}

function deleteKey() {
    if (card.done) return;
    let { selectionStart: start, selectionEnd: end } = input;
    if (start === end) start = Math.max(0, start - 1);
    input.setRangeText('', start, end, 'end');
    changed();
}

input.addEventListener('input', () => {
    const clean = (text) => text.replace(/,/g, '.').replace(/−/g, '-').replace(ALLOWED, '');
    const caret = clean(input.value.slice(0, input.selectionStart)).length;
    input.value = clean(input.value);
    input.setSelectionRange(caret, caret);
    changed();
});

// tocar una tecla no debe quitar el foco ni mover el cursor del campo
$('#keypad').addEventListener('pointerdown', (event) => event.preventDefault());
$('#keypad').addEventListener('click', (event) => {
    const button = event.target.closest('button[type="button"]');
    if (!button) return;
    if (button.dataset.key) typeKey(button.dataset.key);
    else if (button.dataset.action === 'delete') deleteKey();
    else if (!card.done) {
        input.value = '';
        changed();
    }
});

$('#input-form').addEventListener('submit', (event) => {
    event.preventDefault();
    if (!card || card.done) return;
    const { value, requireSimplified } = card.plan;
    const result = checkAnswer(input.value, value, { requireSimplified });

    if (result.invalid || result.status === ALMOST) {
        // lo que no se entiende no cuenta como fallo; «casi» deja corregir sin ver la solución
        if (result.status === ALMOST) noteAlmost(input.value, result.reason);
        input.classList.add('is-almost');
        $('#hint').textContent = result.message;
        announce(result.message);
        input.focus({ preventScroll: true });
        return;
    }

    const correct = result.status === CORRECT;
    const before = grade(!correct, { response: input.value }, settleFeedback);
    sound.verdict(!correct, before);
    input.readOnly = true;
    input.className = `answer-input ${correct ? 'is-correct' : 'is-wrong'}`;
    $('#keypad').hidden = true;
    $('#hint').textContent = '';
    showFeedback(correct);
});

/* ---------- Fracción en dos casillas ---------- */

const boxes = { top: $('#fraction-top'), bottom: $('#fraction-bottom') };

function resetFraction() {
    for (const box of Object.values(boxes)) {
        box.value = '';
        box.readOnly = false;
    }
    $('#fraction-sign').disabled = false;
    $('#fraction-check').hidden = false;
    markFraction('');
    boxes.top.focus({ preventScroll: true });
}

/** Aviso bajo las casillas y color de las dos; «box» es la que hay que corregir. */
function markFraction(state, message = '', box = null) {
    $('#fraction-entry').className = `fraction-entry${state ? ` is-${state}` : ''}`;
    $('#fraction-hint').textContent = message;
    for (const [key, field] of Object.entries(boxes)) field.setAttribute('aria-invalid', String(key === box));
    $('#fraction-sign').setAttribute('aria-pressed', String(boxes.top.value.startsWith('-')));
}

/** Solo cifras; el signo, únicamente al principio del numerador. */
function cleanBox(field) {
    const clean = (text) => {
        const digits = text.replace(/\D/g, '');
        return field === boxes.top && /^\s*[-−]/.test(text) ? `-${digits}` : digits;
    };
    const caret = clean(field.value.slice(0, field.selectionStart)).length;
    field.value = clean(field.value);
    field.setSelectionRange(caret, caret);
}

for (const field of Object.values(boxes)) {
    field.addEventListener('input', () => {
        cleanBox(field);
        markFraction('');
    });
}

boxes.top.addEventListener('keydown', (event) => {
    // «/» y Enter bajan al denominador, como se escribe a mano
    if (event.key !== '/' && !(event.key === 'Enter' && !boxes.bottom.value)) return;
    event.preventDefault();
    boxes.bottom.focus();
});
boxes.bottom.addEventListener('keydown', (event) => {
    if (event.key === 'Backspace' && !boxes.bottom.value) {
        event.preventDefault();
        boxes.top.focus();
    }
});

// en el teclado numérico del iPhone no hay signo menos
$('#fraction-sign').addEventListener('pointerdown', (event) => event.preventDefault());
$('#fraction-sign').addEventListener('click', () => {
    if (!card || card.done) return;
    const { value } = boxes.top;
    boxes.top.value = value.startsWith('-') ? value.slice(1) : `-${value}`;
    markFraction('');
    if (document.activeElement !== boxes.bottom) boxes.top.focus({ preventScroll: true });
});

$('#fraction-form').addEventListener('submit', (event) => {
    event.preventDefault();
    if (!card || card.done) return;
    const { value, requireSimplified } = card.plan;
    const result = checkFraction({ top: boxes.top.value, bottom: boxes.bottom.value }, value, { requireSimplified });
    if (result.invalid || result.status === ALMOST) {
        if (result.status === ALMOST) noteAlmost(result.response, result.reason);
        markFraction('almost', result.message, result.box);
        announce(result.message);
        boxes[result.box ?? 'top'].focus({ preventScroll: true });
        return;
    }
    const correct = result.status === CORRECT;
    const before = grade(!correct, { response: result.response }, settleFeedback);
    sound.verdict(!correct, before);
    markFraction(correct ? 'correct' : 'wrong');
    for (const field of Object.values(boxes)) field.readOnly = true;
    $('#fraction-sign').disabled = true;
    $('#fraction-check').hidden = true;
    showFeedback(correct);
});

/* ---------- Opción múltiple ---------- */

const MARKS = { correct: 'M5 12.5l4.5 4.5L19 7.5', wrong: 'M6 6l12 12M18 6L6 18' };

function mark(label, kind) {
    label.classList.add(`is-${kind}`);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', 'option-mark');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', MARKS[kind]);
    svg.append(path);
    label.append(svg);
}

/** Dos columnas solo si las cuatro caben: se mide cada fórmula sin partirla. */
function needsFullWidth(label) {
    const room = label.clientWidth - 48;
    const width = [...label.querySelectorAll('.katex-base')].reduce((sum, base) => sum + base.offsetWidth, 0);
    const words = [...label.querySelectorAll('.text')].map((node) => node.textContent).join('');
    return width > room || words.length > 24;
}

function renderOptions({ options, widget }) {
    const list = $('#options');
    const signs = options.every((option) => SIGNS.includes(option.source));
    list.className = `options${signs ? ' is-signs' : ''}`;
    list.style.setProperty('--columns', options.length);
    $('#options-legend').textContent = widget === 'comparison' ? 'Elige el signo que va en el hueco' : 'Elige una respuesta';
    list.replaceChildren(...options.map((option, index) => {
        const label = document.createElement('label');
        label.className = 'option';
        const radio = document.createElement('input');
        radio.type = 'radio';
        radio.name = 'option';
        radio.value = index;
        radio.setAttribute('aria-label', speak(option.parts));
        const content = document.createElement('span');
        content.className = 'option-content';
        paint(content, option.parts);
        label.append(radio, content);
        return label;
    }));
    // tres opciones en dos columnas dejarían un hueco
    if (!signs) list.classList.toggle('is-list', options.length === 3 || [...list.children].some(needsFullWidth));
    $('#choice-check').hidden = false;
    $('#choice-check').disabled = true;
}

/** Con una opción elegida ya se puede comprobar; en una comparación, el signo se ve en su hueco. */
function chose() {
    $('#choice-check').disabled = false;
    const slot = $('#question .comparison-slot');
    if (card.plan.widget === 'comparison' && slot) fillSlot(slot, card.plan.options[$('#options input:checked').value].source);
}

$('#options').addEventListener('change', chose);

function chooseByKey(index) {
    const radio = $('#options').querySelectorAll('input')[index];
    if (!radio) return;
    radio.checked = true;
    radio.focus();
    chose();
}

$('#choice-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const chosen = $('#options input:checked');
    if (!card || card.done || !chosen) return;
    const { options } = card.plan;
    const index = Number(chosen.value);
    const correct = options[index].correct;
    const before = grade(!correct, { response: options[index].source ?? speak(options[index].parts) }, settleFeedback);
    sound.verdict(!correct, before);

    if (card.plan.widget === 'comparison') $('#question .comparison-slot')?.classList.add(correct ? 'is-correct' : 'is-wrong');
    const labels = [...$('#options').children];
    mark(labels[options.findIndex((o) => o.correct)], 'correct');
    if (!correct) mark(labels[index], 'wrong');
    for (const radio of $('#options').querySelectorAll('input')) radio.disabled = true;
    $('#choice-check').hidden = true;
    showFeedback(correct);
});

/* ---------- Autoevaluación ---------- */

/** Bajo cada botón, cuánto falta para volver a verla si se pulsa ese. */
function renderDelays() {
    const delays = previewDelays(card.template.srs, config);
    for (const button of $('#ratings').querySelectorAll('[data-rate]')) {
        const { short, long } = describeDelay(delays[button.dataset.rate]);
        button.querySelector('[data-short]').textContent = short;
        button.querySelector('[data-long]').textContent = `, vuelve en ${long}`;
    }
}

$('#reveal').addEventListener('click', () => {
    paint($('#reverse'), card.instance.back);
    renderDelays();
    $('#self-note').textContent = selfNote(card.template.id);
    $('#reverse').hidden = false;
    makeScrollable($('#reverse'));
    $('#reveal').hidden = true;
    $('#ratings').hidden = false;
    $('#reverse').focus({ preventScroll: true });
    $('#ratings').scrollIntoView({ block: 'nearest' });
});

$('#ratings').addEventListener('click', (event) => {
    const rating = event.target.closest('[data-rate]')?.dataset.rate;
    if (!rating || card.done) return;
    const failed = rating === AGAIN;
    for (const button of $('#ratings').querySelectorAll('button')) button.disabled = true;
    const before = grade(failed, { rating }, (earned) => {
        let message = card.srs ? 'Volverá a salir' : '';
        if (earned) message = points(earned);
        if (card.stale) message = 'Ya no estaba pendiente';
        next();
        if (!card) return;
        $('#flash').textContent = message;
        if (message) announce(message);
    });
    sound.verdict(failed, before, { selfGraded: true });
});

/* ---------- Teclado físico y botones ---------- */

$('#next').addEventListener('click', () => {
    if ($('#next').getAttribute('aria-disabled') !== 'true') next();
});

document.addEventListener('keydown', (event) => {
    if (!card || event.ctrlKey || event.metaKey || event.altKey) return;
    // que un Enter mantenido no salte la pantalla de resultado
    if (event.key === 'Enter' && event.repeat) return event.preventDefault();
    if (card.done) return;

    if (card.plan.widget === 'fraction') {
        if (/^[\d-]$/.test(event.key) && !Object.values(boxes).includes(event.target)) boxes.top.focus();
    } else if (card.plan.mode === 'input' && event.target !== input) {
        const key = event.key === ',' ? '.' : event.key;
        if (key.length === 1 && !key.match(ALLOWED)) {
            typeKey(key);
            input.focus();
            event.preventDefault();
        } else if (key === 'Backspace') {
            deleteKey();
            input.focus();
            event.preventDefault();
        }
    } else if (card.plan.mode === 'multiple_choice' && /^[1-4]$/.test(event.key)) {
        chooseByKey(Number(event.key) - 1);
    } else if (card.plan.mode === 'multiple_choice' && SIGNS.includes(event.key)) {
        const index = card.plan.options.findIndex((option) => option.source === event.key);
        if (index >= 0) chooseByKey(index);
    } else if (card.plan.mode === 'self_grade' && !$('#ratings').hidden && /^[1-4]$/.test(event.key)) {
        $('#ratings').querySelectorAll('[data-rate]')[Number(event.key) - 1].click();
    }
});

document.addEventListener('pointerdown', () => { $('#flash').textContent = ''; });

/* ---------- Final ---------- */

const SCREENS = ['#loading', '#card', '#dock', '#count', '#progress', '#broken', '#summary', '#empty'];

/** Quita la tarjeta y deja solo esa pantalla. */
function showOnly(screen) {
    card = null;
    for (const id of SCREENS) $(id).hidden = id !== screen;
    $('#flash').textContent = '';
}

/** Con tarjetas extra, el botón para seguir manda y el de volver queda en segundo plano. */
function renderActions(prefix, extendedCards) {
    $(`#${prefix}-extended`).hidden = !extendedCards;
    $(`#${prefix}-home`).className = extendedCards ? 'secondary' : 'primary';
}

const extraCards = (n) => `${n === 1 ? 'Queda' : 'Quedan'} ${n} ${n === 1 ? 'tarjeta extra' : 'tarjetas extra'}`;

function showEmpty({ any, extendedCards }) {
    showOnly('#empty');
    let [title, text] = ['Todavía no hay tarjetas', 'Cuando tu profe te asigne tarjetas, aparecerán aquí.'];
    if (extendedCards) [title, text] = ['Ya terminaste la sesión de hoy', `${extraCards(extendedCards)}, si quieres seguir.`];
    else if (any) [title, text] = ['No tienes tarjetas pendientes hoy', 'Ya estás al día. Cuando toque repasar, aparecerán en tu inicio.'];
    $('#empty-title').textContent = title;
    $('#empty-text').textContent = text;
    renderActions('empty', extendedCards);
    $('#empty-title').focus();
}

/**
 * Tarjetas que no se pueden abrir. En medio de la sesión deja seguir con las demás; al final
 * explica por qué no se cierra todavía.
 */
function showBroken(list, { last = false, closing = false } = {}) {
    showOnly('#broken');
    const one = list.length === 1;
    $('#broken-title').textContent = one ? 'Esta tarjeta tiene un problema' : `${list.length} tarjetas tienen un problema`;
    $('#broken-text').textContent = closing
        ? `Lo demás ya quedó guardado. Avísale al profe: cuando ${one ? 'la corrija o la quite' : 'las corrija o las quite'}, podrás cerrar la sesión de hoy.`
        : 'No es tu culpa ni te quita puntos. Avísale al profe para que la corrija.';
    $('#broken-list').replaceChildren(...list.map((template) => {
        const row = document.createElement('li');
        const deck = document.createElement('span');
        deck.className = 'deck';
        deck.textContent = template.deck.split('::').join(' / ');
        const front = document.createElement('span');
        // sin instancia no hay fórmula que pintar: el texto tal cual le sirve al profe para hallarla
        front.textContent = template.front.replace(/\s+/g, ' ').slice(0, 120);
        row.append(deck, front);
        return row;
    }));
    $('#broken-next').hidden = closing;
    $('#broken-next').textContent = last ? 'Continuar' : 'Seguir con las demás';
    $('#broken-home').hidden = !closing;
    $('#broken-title').focus();
}

$('#broken-next').addEventListener('click', () => (upcoming() ? show() : finish()));

function renderWeek(data, earned) {
    const week = weekView(data, mexicoDay());
    const total = `Esta semana: ${week.stars} / 2`;
    const won = earned === 1 ? '¡Ganaste una estrella!' : `¡Ganaste ${earned} estrellas!`;
    $('#star-text').textContent = earned ? won : `${total} estrellas`;
    $('#week-hint').textContent = earned ? `${total}. ${weekHint(week)}` : weekHint(week);
    $('#reward-star').classList.toggle('is-earned', earned > 0);
}

/** El emblema, los colores y el nombre del rango recién alcanzado. */
function renderRankUp({ rank, themes }) {
    setPalettes(themes);
    applyTheme($('#rank-up'), rank.themeKey);
    $('#rank-up-crest').innerHTML = emblemSvg(rank.themeKey);
    $('#rank-up-name').textContent = rank.name;
    $('#rank-up').hidden = false;
    return `¡Subiste de rango! Ahora eres ${rank.name}.`;
}

/** Los logros que acaba de desbloquear. Devuelve lo que hay que anunciar. */
function renderUnlocked(achievements) {
    $('#unlocked').hidden = !achievements.length;
    if (!achievements.length) return '';
    const title = achievements.length === 1 ? '¡Nuevo logro!' : `¡${achievements.length} logros nuevos!`;
    $('#unlocked-title').textContent = title;
    $('#unlocked-list').replaceChildren(...achievements.map((achievement, i) => {
        const item = document.createElement('li');
        item.className = `rarity-${achievement.rarity}`;
        item.style.setProperty('--turn', i);
        item.innerHTML = badgeSvg(achievement);
        const text = document.createElement('p');
        const name = document.createElement('strong');
        name.textContent = achievement.title;
        const rarity = document.createElement('span');
        rarity.textContent = RARITIES[achievement.rarity];
        text.append(name, rarity);
        item.append(text);
        return item;
    }));
    return `${title} ${achievements.map((achievement) => achievement.title).join(', ')}.`;
}

/** Se está anotando que ya vio sus premios: salir antes los repetiría en el inicio. */
let noting = null;

/** Celebra lo que ganó esta sesión y lo da por visto al cerrar. El resumen queda detrás, de recuerdo. */
async function present(events) {
    const refs = await celebrate(events, { chained: true, openChest });
    renderMute();
    noting = acknowledgeCelebrations(refs).finally(() => { noting = null; });
}

async function showSummary(summary) {
    const won = summary.points > 0 || summary.perfect || summary.stars || summary.rankUp || summary.chest || summary.achievements.length;
    // la sesión ya está cerrada: si falla un adorno, el resultado se muestra igual
    const [week, ranked, pending, open] = await Promise.all([
        getWeek().catch(() => null),
        summary.rankUp || summary.points > 0 ? getRank(student.gender).catch(() => null) : null,
        won ? getCelebrations() : [],
        summary.points > 0 ? getOpenPoints().catch(() => null) : null,
    ]);
    // lo de clase se celebra en el inicio, y lo de otra sesión a medias, al cerrarla. Sin saber cuánto es, aquí no se
    // dice nada del nivel: mejor callar que celebrarlo dos veces
    const level = ranked && pending && open !== null
        ? levelUp({ total: ranked.rank.points, gained: summary.points, later: classPoints(pending) + open }, ranked.ranks)
        : null;
    // sin la lista no hay diálogo: el resumen lo cuenta todo, y el inicio lo celebrará después
    const events = pending && withLevelUp(wonIn(summary, pending), level);
    const extended = summary.kind === 'extended';
    showOnly('#summary');
    sound.sessionEnd(summary, { rankUp: summary.rankUp, milestones: !events });
    const news = [summary.rankUp && ranked && renderRankUp(ranked), renderUnlocked(summary.achievements)].filter(Boolean);
    if (news.length && !events?.length) announce(news.join(' '));
    $('#summary-title').textContent = extended ? '¡Sesión extra completada!' : '¡Sesión completada!';
    $('#sum-first').textContent = summary.firstTry;
    $('#sum-corrected').textContent = summary.corrected;
    $('#sum-points').textContent = `+${summary.points}`;
    $('#reward-star').hidden = !week;
    if (week) renderWeek(week, summary.stars);
    // la extendida no da Perfect: ni se otorga ni se menciona
    $('#reward-perfect').hidden = extended || !summary.perfect;
    $('#summary-extra').textContent = `${extraCards(summary.extendedCards)} por si quieres seguir.`;
    $('#summary-extra').hidden = !summary.extendedCards;
    renderActions('summary', summary.extendedCards);
    $('#summary-title').focus();
    if (events?.length) present(events);
}

/** Pide al servidor cerrar la sesión. Solo él sabe si de verdad no queda nada pendiente. */
function finish() {
    showOnly('#loading');
    $('#loading').textContent = 'Cerrando la sesión…';
    let retryOf = null;
    return attempt(async () => {
        $('#loading').hidden = false;
        try {
            await outbox.flush();
            const summary = await completeSession({ retryOf });
            if (summary.completed) return await showSummary(summary);
            if (broken.length) return showBroken(broken, { closing: true });
            // cambió algo mientras estudiaba: medianoche, otra pestaña o tarjetas nuevas
            return await loadSession();
        } catch (error) {
            // quizá sí se cerró y solo se perdió la respuesta
            retryOf = kind;
            throw error;
        }
    }, 'No se pudo cerrar la sesión.');
}

/* ---------- Arranque ---------- */

let selfPoints = 0;

function selfNote(id) {
    if (!selfPoints) return 'Esta tarjeta no suma puntos.';
    return solved.has(id) ? 'Hoy ya sumó sus puntos: esta vuelta es para afianzarla.' : `Si la recordaste, suma ${points(selfPoints)}.`;
}

async function loadSession() {
    let rules;
    let rows;
    [rows, { marks, solved }, rules, config] = await Promise.all([getQueue(), getMarks(), getPointRules(), getSrsConfig()]);
    selfPoints = rules.self_graded;
    broken = [];
    lastId = null;
    const daily = rows.filter((row) => row.session_kind === 'daily');
    const extended = rows.filter((row) => row.session_kind === 'extended');

    // salió justo después de la última respuesta: falta cerrar la sesión y ver los premios
    if (!daily.length) {
        const summary = await completeSession();
        if (summary.completed) {
            kind = summary.kind;
            return showSummary(summary);
        }
    }
    kind = daily.length ? 'daily' : 'extended';
    const batch = daily.length || !wantsExtended ? daily : extended;
    templates = batch.length ? await getTemplates(batch) : new Map();
    // una que el profesor quitó entre las dos consultas ya no cuenta para nadie
    queue = batch.filter((row) => templates.has(row.card_id))
        .map((row) => ({ id: row.card_id, position: row.queue_position, srs: templates.get(row.card_id).srs }));
    goal = stepsPending();
    if (!queue.length) return showEmpty({ any: await hasCards(), extendedCards: extended.length });

    const title = kind === 'extended' ? 'Sesión extra' : 'Sesión de estudio';
    $('#page-title').textContent = title;
    document.title = title;
    show();
}

function start() {
    showOnly('#loading');
    $('#loading').textContent = 'Preparando tus tarjetas…';
    return attempt(async () => {
        $('#loading').hidden = false;
        student ??= await requireStudentSession();
        await loadSession();
    });
}

const mute = $('#mute');
const renderMute = () => mute.setAttribute('aria-pressed', sound.muted);

mute.addEventListener('click', () => {
    sound.muted = !sound.muted;
    renderMute();
});

/** Que cambiar de página no corte algo a medio enviar; con un límite, por si no hay internet. */
async function leaveAfter(event, sending) {
    event.preventDefault();
    const { href } = event.currentTarget;
    await Promise.race([sending, new Promise((resolve) => { setTimeout(resolve, 2000); })]);
    location.assign(href);
}

$('.exit').addEventListener('click', (event) => {
    // salir con algo fallado y sin corregir merece un ánimo
    if (card && [...marks.values()].includes('failed')) sound.farewell();
    if (outbox.size || noting) leaveAfter(event, Promise.all([outbox.flush().catch(() => {}), noting]));
});
for (const id of ['#summary-home', '#summary-extended']) {
    $(id).addEventListener('click', (event) => { if (noting) leaveAfter(event, noting); });
}

// al volver con «atrás» el estado en memoria puede estar viejo
window.addEventListener('pageshow', (event) => { if (event.persisted) location.reload(); });

sound.init();
renderMute();
if (globalThis.math && globalThis.katex) {
    start();
} else {
    showOnly(null);
    showBanner('No se pudieron cargar las fórmulas. Revisa tu conexión a internet y recarga la página.');
}
