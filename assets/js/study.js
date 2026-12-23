/*
 * Sesión de estudio del alumno: pinta la tarjeta, recoge la respuesta y guarda el
 * resultado. Las reglas viven en srs.js, answer-checker.js y gamification.js.
 */

import { load, save, loadProfile, saveProfile } from './storage.js';
import {
    AGAIN, GOOD, advance, buildQueue, dayKey, isDue, nextInstance, schedule,
} from './srs.js';
import { ALMOST, CORRECT, checkAnswer, resolveAnswer } from './answer-checker.js';
import {
    RANKS, completeSession, recordAlmost, recordFail, recordGood, weekHint, weekStatus,
} from './gamification.js';
import { sound } from './audio.js';
import { applyTheme, emblemSvg } from './ranks-theme.js';

const $ = (selector) => document.querySelector(selector);
const ALLOWED = /[^\d\-./()√]/g;

const input = $('#answer');

/** Ids por repasar; total no crece cuando una fallada vuelve a la cola. */
let queue = [];
let total = 0;
/** { template, instance, plan, done, failed } */
let card = null;

/* ---------- Pintado ---------- */

function mathSpan(tex) {
    const span = document.createElement('span');
    span.className = 'math';
    // \displaystyle: fracciones a tamaño completo, legibles en el móvil
    globalThis.katex.render(`\\displaystyle ${tex}`, span, { throwOnError: false });
    return span;
}

function paint(container, parts) {
    container.replaceChildren(...parts.map((part) => {
        if (part.tex !== undefined) return mathSpan(part.tex);
        const text = document.createElement('span');
        text.className = 'text';
        text.textContent = part.text;
        return text;
    }));
}

/** Una fórmula más ancha que la pantalla se puede desplazar también con teclado. */
function makeScrollable(container) {
    for (const span of container.querySelectorAll('.math')) {
        if (span.scrollWidth > span.clientWidth + 1) span.tabIndex = 0;
    }
}

/** Texto para el lector de pantalla a partir del TeX de una opción. */
function speak(parts) {
    return parts.map((part) => part.text ?? part.tex
        .replace(/\\sqrt\{([^{}]*)\}/g, ' raíz de $1 ')
        .replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, '$1/$2')
        .replace(/\\pm/g, 'más menos ')
        .replace(/\\(times|cdot)/g, ' por ')
        .replace(/\\(left|right|quad|text)/g, ' ')
        .replace(/[{}]/g, '')).join(' ').replace(/\s+/g, ' ').trim();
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

function renderProgress() {
    const done = total - queue.length;
    $('#count').textContent = `${Math.min(done + 1, total)} / ${total}`;
    const bar = $('#progress');
    bar.setAttribute('aria-valuemax', total);
    bar.setAttribute('aria-valuenow', done);
    bar.setAttribute('aria-valuetext', `${done} de ${total} tarjetas resueltas`);
    bar.style.setProperty('--done', total ? done / total : 0);
}

/* ---------- Tarjeta ---------- */

/** Prepara la primera de la cola; las borradas o rotas se saltan. */
function show() {
    const { data } = load();
    card = null;
    while (queue.length && !card) {
        const template = data.templates.find((t) => t.id === queue[0]);
        try {
            if (!template) throw new Error('la tarjeta ya no existe');
            const instance = nextInstance(template);
            card = { template, instance, plan: resolveAnswer(template, instance), done: false, failed: false };
        } catch (error) {
            console.warn(`Tarjeta omitida (${queue[0]}): ${error.message}`);
            queue.shift();
            total--;
        }
    }
    if (!card) return finish();

    card.template.srs.lastInstanceSignature = card.instance.signature;
    save(data);
    render();
}

function render() {
    const { template, instance, plan } = card;
    renderProgress();
    $('#deck').textContent = template.deck.split('::').join(' / ');
    paint($('#question'), instance.front);
    $('#reverse').hidden = true;
    $('#reverse').replaceChildren();
    for (const id of ['#card', '#dock', '#count', '#progress']) $(id).hidden = false;
    $('#input-form').hidden = plan.mode !== 'input';
    $('#choice-form').hidden = plan.mode !== 'multiple_choice';
    $('#self-box').hidden = plan.mode !== 'self_grade';
    $('#feedback').hidden = true;
    makeScrollable($('#question'));

    if (plan.mode === 'input') {
        input.value = '';
        input.readOnly = false;
        input.className = 'answer-input';
        $('#keypad').hidden = false;
        $('#hint').textContent = '';
        renderPreview();
        input.focus({ preventScroll: true });
    } else if (plan.mode === 'multiple_choice') {
        renderOptions(plan.options);
        $('#question').focus({ preventScroll: true });
    } else {
        $('#reveal').hidden = false;
        $('#ratings').hidden = true;
        $('#reveal').focus({ preventScroll: true });
    }
    window.scrollTo(0, 0);
}

/* ---------- Calificación ---------- */

/**
 * Guarda repaso y puntos en el momento de responder, releyendo lo guardado para no
 * pisar cambios de otra pestaña. Una tarjeta ya repasada en otra no vuelve a puntuar.
 */
function grade(failed, selfGraded = false) {
    const { data } = load();
    const { profile } = loadProfile();
    const template = data.templates.find((t) => t.id === card.template.id);
    const today = dayKey();
    // cómo iba hoy la tarjeta antes de esta respuesta: 'failed', 'almost' o nada
    const before = profile.openSession?.date === today ? profile.openSession.cards[card.template.id] : undefined;
    let earned = 0;
    card.done = true;
    card.failed = failed;

    if (template && isDue(template.srs)) {
        template.srs = schedule(template.srs, failed ? AGAIN : GOOD);
        if (failed) recordFail(profile, template.id, { selfGraded, today });
        else earned = recordGood(profile, template.id, { selfGraded, today, loaded: data.templates.length });
        const saved = [save(data), saveProfile(profile)].every(Boolean);
        if (!saved) showBanner('No se pudo guardar tu progreso en este navegador.');
    }
    return { earned, before };
}

const points = (n) => `+${n} ${n === 1 ? 'punto' : 'puntos'}`;

function next() {
    queue = advance(queue, card.failed);
    if (queue.length) show();
    else finish();
}

/** Lo que se muestra al fallar: el valor validado y, si aporta algo, el reverso. */
function paintSolution() {
    const { instance, plan } = card;
    const box = $('#solution');
    const value = document.createElement('div');
    value.className = 'solution-value';
    const steps = document.createElement('div');
    const { solution, back } = instance;

    if (plan.mode === 'multiple_choice') paint(value, plan.options.find((o) => o.correct).parts);
    else if (solution.explicit) paint(value, [{ tex: solution.tex }]);
    else paint(value, back);

    const shown = value.textContent;
    paint(steps, back);
    steps.className = 'solution-steps';
    box.replaceChildren(value, ...(back.length && steps.textContent !== shown ? [steps] : []));
    box.hidden = false;
    makeScrollable(box);
}

function showFeedback(correct, earned) {
    const verdict = $('#verdict');
    verdict.className = `verdict ${correct ? 'is-correct' : 'is-wrong'}`;
    if (correct) verdict.textContent = earned ? `¡Correcto! ${points(earned)}` : '¡Correcto!';
    else verdict.textContent = 'No es correcto. La respuesta es:';

    $('#solution').hidden = true;
    if (!correct) paintSolution();
    $('#feedback-note').textContent = correct ? '' : 'Esta tarjeta volverá a salir en un momento.';
    $('#next').textContent = correct ? 'Siguiente' : 'Entendido';
    $('#feedback').hidden = false;

    const answer = correct ? '' : ` ${speak($('#solution').hidden ? [] : solutionParts())}`;
    announce(`${verdict.textContent}${answer} ${$('#feedback-note').textContent}`.trim());
    $('#next').focus({ preventScroll: true });
    $('#next').scrollIntoView({ block: 'nearest' });
}

function solutionParts() {
    const { instance, plan } = card;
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
        if (result.status === ALMOST) {
            const { profile } = loadProfile();
            recordAlmost(profile, card.template.id, dayKey());
            saveProfile(profile);
            sound.almost(result.reason);
        }
        input.classList.add('is-almost');
        $('#hint').textContent = result.message;
        announce(result.message);
        input.focus({ preventScroll: true });
        return;
    }

    const correct = result.status === CORRECT;
    const { earned, before } = grade(!correct);
    sound.verdict(!correct, before);
    input.readOnly = true;
    input.className = `answer-input ${correct ? 'is-correct' : 'is-wrong'}`;
    $('#keypad').hidden = true;
    $('#hint').textContent = '';
    showFeedback(correct, earned);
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

function renderOptions(options) {
    const list = $('#options');
    list.classList.remove('is-list');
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
    list.classList.toggle('is-list', [...list.children].some(needsFullWidth));
    $('#choice-check').hidden = false;
    $('#choice-check').disabled = true;
}

$('#options').addEventListener('change', () => { $('#choice-check').disabled = false; });

$('#choice-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const chosen = $('#options input:checked');
    if (!card || card.done || !chosen) return;
    const { options } = card.plan;
    const index = Number(chosen.value);
    const correct = options[index].correct;
    const { earned, before } = grade(!correct);
    sound.verdict(!correct, before);

    const labels = [...$('#options').children];
    mark(labels[options.findIndex((o) => o.correct)], 'correct');
    if (!correct) mark(labels[index], 'wrong');
    for (const radio of $('#options').querySelectorAll('input')) radio.disabled = true;
    $('#choice-check').hidden = true;
    showFeedback(correct, earned);
});

/* ---------- Autoevaluación ---------- */

$('#reveal').addEventListener('click', () => {
    paint($('#reverse'), card.instance.back);
    $('#reverse').hidden = false;
    makeScrollable($('#reverse'));
    $('#reveal').hidden = true;
    $('#ratings').hidden = false;
    $('#reverse').focus({ preventScroll: true });
    $('#ratings').scrollIntoView({ block: 'nearest' });
});

$('#ratings').addEventListener('click', (event) => {
    const rating = event.target.dataset.rate;
    if (!rating || card.done) return;
    const failed = rating === AGAIN;
    const { earned, before } = grade(failed, true);
    sound.verdict(failed, before, { selfGraded: true });
    let message = failed ? 'Volverá a salir' : '';
    if (earned) message = points(earned);
    next();
    if (!card) return;
    $('#flash').textContent = message;
    if (message) announce(message);
});

/* ---------- Teclado físico y botones ---------- */

$('#next').addEventListener('click', next);

document.addEventListener('keydown', (event) => {
    if (!card || event.ctrlKey || event.metaKey || event.altKey) return;
    // que un Enter mantenido no salte la pantalla de resultado
    if (event.key === 'Enter' && event.repeat) return event.preventDefault();
    if (card.done) return;

    if (card.plan.mode === 'input' && event.target !== input) {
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
        const radio = $('#options').querySelectorAll('input')[Number(event.key) - 1];
        radio.checked = true;
        radio.focus();
        $('#choice-check').disabled = false;
    }
});

document.addEventListener('pointerdown', () => { $('#flash').textContent = ''; });

/* ---------- Final ---------- */

function closeCard() {
    card = null;
    for (const id of ['#card', '#dock', '#count', '#progress']) $(id).hidden = true;
    $('#flash').textContent = '';
}

function showEmpty(hasTemplates) {
    closeCard();
    $('#empty-title').textContent = hasTemplates ? 'No tienes tarjetas pendientes hoy' : 'Todavía no hay tarjetas';
    $('#empty-text').textContent = hasTemplates
        ? 'Ya estás al día. Vuelve mañana para seguir repasando.'
        : 'Cuando tu profe agregue tarjetas, aparecerán aquí.';
    $('#empty').hidden = false;
    $('#empty-title').focus();
}

function renderWeek(profile, earned) {
    const week = weekStatus(profile, dayKey());
    const total = `Esta semana: ${week.stars} / 2`;
    const won = earned === 1 ? '¡Ganaste una estrella!' : `¡Ganaste ${earned} estrellas!`;
    $('#star-text').textContent = earned ? won : `${total} estrellas`;
    $('#week-hint').textContent = earned ? `${total}. ${weekHint(week)}` : weekHint(week);
    $('#reward-star').classList.toggle('is-earned', earned > 0);
}

/** El emblema y los colores del rango recién alcanzado. */
function renderRankUp(index) {
    if (index === null) return;
    applyTheme($('#rank-up'), index);
    $('#rank-up-crest').innerHTML = emblemSvg(index);
    $('#rank-up-name').textContent = RANKS[index].name;
    $('#rank-up').hidden = false;
    announce(`¡Subiste de rango! Ahora eres ${RANKS[index].name}.`);
}

function finish() {
    const { profile } = loadProfile();
    const summary = completeSession(profile, dayKey());
    if (!saveProfile(profile)) showBanner('No se pudo guardar tu progreso en este navegador.');
    if (!summary) return showEmpty(load().data.templates.length > 0);

    closeCard();
    sound.sessionEnd(summary, { rankUp: summary.rankUp !== null });
    renderRankUp(summary.rankUp);
    $('#sum-first').textContent = summary.firstTry;
    $('#sum-corrected').textContent = summary.corrected;
    $('#sum-points').textContent = `+${summary.points}`;
    renderWeek(profile, summary.stars);
    $('#reward-perfect').hidden = !summary.perfect;
    $('#summary').hidden = false;
    $('#summary-title').focus();
}

const mute = $('#mute');
const renderMute = () => mute.setAttribute('aria-pressed', sound.muted);

// salir con algo fallado y sin corregir merece un ánimo
$('.exit').addEventListener('click', () => {
    const open = loadProfile().profile.openSession;
    if (open?.date === dayKey() && Object.values(open.cards).includes('failed')) sound.farewell();
});

mute.addEventListener('click', () => {
    sound.muted = !sound.muted;
    renderMute();
});

function start() {
    sound.init();
    renderMute();
    if (!globalThis.math || !globalThis.katex) {
        showBanner('No se pudieron cargar las fórmulas. Revisa tu conexión a internet y recarga la página.');
        return;
    }
    const { data, warning } = load();
    const stored = loadProfile();
    if (warning || stored.warning) showBanner(warning ?? stored.warning);

    queue = buildQueue(data.templates).map((t) => t.id);
    total = queue.length;
    if (total) return show();

    // salió justo después de la última respuesta: falta cerrar la sesión
    const open = stored.profile.openSession;
    if (open?.date === dayKey() && open.graded) finish();
    else showEmpty(data.templates.length > 0);
}

// al volver con «atrás» el estado en memoria puede estar viejo
window.addEventListener('pageshow', (event) => { if (event.persisted) location.reload(); });

start();
