/*
 * Editor de una tarjeta. Se monta dos veces: en «Agregar» y en el panel de «Explorar».
 * La matemática vive en math-engine.js; guardar es cosa de quien lo monta (saveCard).
 */

import {
    generate, findDivisors, isValidName, looksLikeComparison, looksLikeMath,
    renameInField, renameInExpression,
} from './math-engine.js';
import { backIsOptional, createTemplate, hasChoices, starters } from './templates.js';
import { resolveAnswer } from './answer-checker.js';
import { confirmClick, el, failed, icon, place } from './admin-ui.js';
import { paint } from './math-view.js';

const plain = (tex) => tex.replace(/(\d)\\frac/g, '$1 \\frac').replace(/\\sqrt\{([^}]*)\}/g, '√$1').replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '$1/$2')
    .replace(/\\pm ?/g, '±').replace(/\\(left|right)/g, '');

const MODE_NAMES = {
    input: 'Teclado matemático', multiple_choice: 'Opción múltiple', self_grade: 'Autoevaluación',
    comparison: 'Comparación', fraction: 'Fracción en dos casillas',
};
const MAX_CHOICES = 4;

/** Por qué el modo elegido no se puede usar con esta instancia; '' si no hay problema. */
function modeProblem(wanted, plan) {
    if (wanted === 'input' && plan.mode !== 'input') {
        return '«Teclado matemático» necesita un número: escribe «Valor a validar».';
    }
    if (wanted === 'multiple_choice' && plan.mode !== 'multiple_choice') {
        return 'No se pueden armar 4 opciones: escribe 3 distractores distintos de la respuesta.';
    }
    return '';
}

/**
 * decks() da los mazos elegibles [{ id, path }]; saveCard(template) guarda y lanza si no pudo;
 * onSaved(template) avisa cuando ya quedó.
 */
export function createEditor(root, { kind, decks, saveCard, onSaved }) {
    root.append(document.getElementById('editor-template').content.cloneNode(true));
    root.querySelectorAll(`[data-for]:not([data-for="${kind}"])`).forEach((node) => node.remove());

    const ui = {};
    root.querySelectorAll('[data-el]').forEach((node) => { ui[node.dataset.el] = node; });
    ui.save.textContent = kind === 'add' ? 'Agregar' : 'Guardar cambios';

    let form = createTemplate();
    let editingId = null;
    let dirty = false;
    let saving = false;
    let activeField = ui.front;
    let seed = 1;
    let lastSignature = null;
    let previewTimer = 0;
    /** Variables donde el autor decidió a mano sobre «Excluir 0». */
    const zeroChosen = new Set();

    function say(message, isError = false) {
        ui.status.textContent = message;
        ui.status.classList.toggle('is-error', isError);
    }

    /** Las opciones de una estática, como se ven en el formulario: { text }. */
    let choices = [];
    let correctChoice = null;

    /** Qué les falta a las opciones; '' si están bien. */
    function choicesProblem() {
        const texts = choices.map((choice) => choice.text.trim()).filter(Boolean);
        if (texts.length < 2) return 'Escribe al menos 2 opciones.';
        if (!correctChoice?.text.trim()) return 'Marca como correcta una opción escrita.';
        const repeated = texts.find((text, i) => texts.indexOf(text) !== i);
        return repeated ? `Hay dos opciones iguales: «${repeated}».` : '';
    }

    const isSelfGraded = () => form.answerMode === 'self_grade'
        || (form.answerMode === 'auto' && form.type === 'static');

    /** Una línea para el profesor: cómo se responderá la tarjeta y qué se valida. */
    function answerSummary(instance) {
        const plan = resolveAnswer(form, instance);
        const problem = modeProblem(form.answerMode, plan);
        if (problem) return problem;
        const notes = [`Se responde con: ${MODE_NAMES[plan.widget ?? plan.mode]}.`];
        if (instance.options) notes.push(`Correcta: ${instance.options[0].source}`);
        else if (plan.mode !== 'self_grade' && instance.solution.tex) notes.push(`Valida: ${plain(instance.solution.tex)}.`);
        else if (plan.mode === 'self_grade' && !isSelfGraded()) {
            notes.push('Para que se corrija sola, escribe «Valor a validar».');
        }
        return notes.join(' ');
    }

    function touch() {
        dirty = true;
        if (ui.status.textContent) say('');
        schedulePreview();
    }

    /* ---------- Vista previa ---------- */

    function schedulePreview() {
        clearTimeout(previewTimer);
        previewTimer = setTimeout(renderPreview, 150);
    }

    function syncDivisors() {
        if (form.type !== 'dynamic') return;
        const divisors = findDivisors(form);
        for (const variable of form.variables) {
            if (!divisors.has(variable.name) || variable.excludeZero || zeroChosen.has(variable)) continue;
            variable.excludeZero = true;
            const box = ui.variables.querySelector(`[data-name="${CSS.escape(variable.name)}"] [data-key="excludeZero"]`);
            if (box) box.checked = true;
        }
    }

    function renderPreview() {
        clearTimeout(previewTimer);
        syncDivisors();
        ui.previewError.hidden = true;
        ui.previewOptions.hidden = true;
        ui.previewInfo.textContent = '';
        ui.answerInfo.textContent = '';
        const empty = !form.front.trim();
        ui.previewFront.classList.toggle('is-placeholder', empty);

        if (empty) {
            ui.previewFront.textContent = 'Escribe el Anverso para ver la tarjeta.';
            ui.previewBack.replaceChildren();
            return null;
        }
        try {
            const pending = hasChoices(form) ? choicesProblem() : '';
            // con las opciones a medias, el Anverso ya se puede ver
            const instance = generate(pending ? { ...form, answerMode: 'self_grade' } : form, { seed });
            lastSignature = instance.signature;
            paint(ui.previewFront, instance.front);
            paint(ui.previewBack, instance.back);
            ui.answerInfo.textContent = pending || answerSummary(instance);
            if (instance.options) {
                ui.previewOptions.replaceChildren(...choices.filter((choice) => choice.text.trim()).map(({ text }) => {
                    const item = el('li', {});
                    paint(item, instance.options.find((option) => option.source === text.trim()).parts);
                    return item;
                }));
                ui.previewOptions.hidden = false;
            }
            const notes = [];
            if (instance.values.length) {
                notes.push(`Valores: ${instance.values.map((v) => `${v.name} = ${plain(v.tex)}`).join(', ')}.`);
            }
            if (instance.discarded === 1) notes.push('Se descartó 1 combinación no válida.');
            else if (instance.discarded) notes.push(`Se descartaron ${instance.discarded} combinaciones no válidas.`);
            ui.previewInfo.textContent = notes.join(' ');
            return instance;
        } catch (error) {
            ui.previewFront.replaceChildren();
            ui.previewBack.replaceChildren();
            ui.previewError.textContent = error.message;
            ui.previewError.hidden = false;
            if (!(error.constructor.name.endsWith('Error'))) console.error(error);
            return null;
        }
    }

    function showAnswer(visible) {
        ui.previewBack.hidden = !visible;
        ui.toggleAnswer.setAttribute('aria-pressed', String(visible));
        ui.toggleAnswer.textContent = visible ? 'Ocultar respuesta' : 'Mostrar respuesta';
    }

    function regenerate() {
        const previous = lastSignature;
        // busca una semilla que cambie los números
        for (let i = 0; i < 40; i++) {
            seed = Math.floor(Math.random() * 2 ** 31);
            try {
                if (generate(form, { seed, avoidSignature: previous }).signature !== previous) break;
            } catch {
                break;
            }
        }
        const instance = renderPreview();
        if (instance && instance.signature === previous) say('Esta tarjeta solo tiene una combinación posible.');
    }

    /* ---------- Variables random ---------- */

    function nextName() {
        const used = new Set(form.variables.map((v) => v.name));
        const letters = 'abcdfghkmnpqrstuvw';
        for (const letter of letters) if (!used.has(letter)) return letter;
        let i = 1;
        while (used.has(`v${i}`)) i++;
        return `v${i}`;
    }

    function defaultsFor(type, variable) {
        const defaults = {
            int: { min: 1, max: 10, step: 1 },
            decimal: { min: 1, max: 10, decimals: 1 },
            fraction: { numMin: 1, numMax: 9, denMin: 2, denMax: 9 },
            expr: { expr: '' },
        }[type];
        const next = { name: variable.name, type, excludeZero: Boolean(variable.excludeZero) };
        for (const [key, value] of Object.entries(defaults)) next[key] = variable[key] ?? value;
        return next;
    }

    function variableRow(variable) {
        const input = (label, key, title, attributes = {}) => el('label', { class: `mini mini-${key}`, title },
            el('span', {}, label),
            el('input', {
                type: 'number',
                class: 'code',
                value: variable[key] ?? '',
                'data-key': key,
                'aria-label': `${title} de ${variable.name}`,
                ...attributes,
                oninput: (event) => {
                    variable[key] = event.target.value === '' || key === 'expr' ? event.target.value : Number(event.target.value);
                    touch();
                },
            }));

        const fields = {
            int: () => [input('min', 'min', 'Mínimo'), input('max', 'max', 'Máximo'),
                input('paso', 'step', 'Paso', { min: 1 })],
            decimal: () => [input('min', 'min', 'Mínimo', { step: 'any' }), input('max', 'max', 'Máximo', { step: 'any' }),
                input('dec', 'decimals', 'Decimales', { min: 1, max: 4 })],
            fraction: () => [input('num', 'numMin', 'Numerador mínimo'), input('a', 'numMax', 'Numerador máximo'),
                input('den', 'denMin', 'Denominador mínimo'), input('a', 'denMax', 'Denominador máximo')],
            expr: () => [input('=', 'expr', 'Expresión', {
                type: 'text', placeholder: 'a*x + b', spellcheck: 'false', autocomplete: 'off',
            })],
        }[variable.type]();

        const typeSelect = el('select', {
            class: 'var-type',
            'aria-label': `Tipo de la variable ${variable.name}`,
            onchange: (event) => {
                const replacement = defaultsFor(event.target.value, variable);
                form.variables[form.variables.indexOf(variable)] = replacement;
                if (zeroChosen.has(variable)) zeroChosen.add(replacement);
                renderVariables();
                touch();
            },
        }, ...[['int', 'Entero'], ['decimal', 'Decimal'], ['fraction', 'Fracción'], ['expr', 'Calculado']]
            .map(([value, label]) => el('option', { value, selected: value === variable.type }, label)));

        const nameInput = el('input', {
            type: 'text',
            class: 'code var-name',
            value: variable.name,
            maxlength: 12,
            spellcheck: 'false',
            autocomplete: 'off',
            'aria-label': 'Nombre de la variable',
            onchange: (event) => renameVariable(variable, event.target.value.trim(), event.target),
        });

        return el('div', { class: `variable variable-${variable.type}`, 'data-name': variable.name },
            nameInput,
            typeSelect,
            el('div', { class: 'variable-fields' }, ...fields),
            el('div', { class: 'variable-end' },
                el('label', { class: 'check', title: 'Excluir el 0' },
                    el('input', {
                        type: 'checkbox',
                        checked: Boolean(variable.excludeZero),
                        'data-key': 'excludeZero',
                        'aria-label': `Excluir el 0 en ${variable.name}`,
                        onchange: (event) => {
                            variable.excludeZero = event.target.checked;
                            zeroChosen.add(variable);
                            touch();
                        },
                    }),
                    '≠0'),
                el('button', {
                    type: 'button', class: 'btn btn-icon', title: 'Insertar en el campo activo',
                    'aria-label': `Insertar ${variable.name} en el campo activo`,
                    onclick: () => insertVariable(variable.name),
                }, icon('insert')),
                el('button', {
                    type: 'button', class: 'btn btn-icon', title: 'Quitar variable',
                    'aria-label': `Quitar variable ${variable.name}`,
                    onclick: () => {
                        form.variables.splice(form.variables.indexOf(variable), 1);
                        renderVariables();
                        touch();
                    },
                }, icon('close'))));
    }

    function renderVariables() {
        ui.variables.replaceChildren(...form.variables.map(variableRow));
        syncVariablesSection();
    }

    /** Sin variables ni restricciones, la sección se reduce a su cabecera. */
    function syncVariablesSection() {
        const none = !form.variables.length;
        const empty = none && !form.constraints && !form.requireIntegerResult;
        ui.noVariables.hidden = !none;
        ui.variablesBody.closest('.section').classList.toggle('is-empty', empty);
        ui.advancedSummary.textContent = [form.constraints.trim(), form.requireIntegerResult ? 'solo entero' : '']
            .filter(Boolean).join(', ');
    }

    function renameVariable(variable, to, input) {
        const from = variable.name;
        if (to === from) return;
        if (!isValidName(to) || form.variables.some((v) => v.name === to)) {
            input.value = from;
            say(`«${to}» no se puede usar: empieza con letra, sin espacios y sin repetir.`, true);
            return;
        }
        variable.name = to;
        form.front = ui.front.value = renameInField(form.front, from, to);
        form.back = ui.back.value = renameInField(form.back, from, to);
        form.constraints = ui.constraints.value = renameInExpression(form.constraints, from, to);
        const renameValue = form.answerValue.includes('{{') ? renameInField : renameInExpression;
        form.answerValue = ui.answerValue.value = renameValue(form.answerValue, from, to);
        form.distractors = ui.distractors.value = renameInField(form.distractors, from, to);
        for (const v of form.variables) if (v.type === 'expr') v.expr = renameInExpression(v.expr, from, to);
        renderVariables();
        touch();
    }

    /* ---------- Opciones de una estática ---------- */

    /** Pasa las opciones a la plantilla: la correcta es el «Valor a validar» y las demás, su lista. */
    function syncChoices() {
        form.answerValue = correctChoice?.text ?? '';
        form.choices = choices.filter((choice) => choice !== correctChoice).map((choice) => choice.text);
    }

    function setChoices(texts, correct = 0) {
        choices = texts.map((text) => ({ text }));
        while (choices.length < 2) choices.push({ text: '' });
        correctChoice = choices[correct];
        syncChoices();
        renderChoices();
    }

    function choiceRow(choice, index) {
        const field = el('input', {
            type: 'text', class: 'code', value: choice.text, maxlength: 120, spellcheck: 'false', autocomplete: 'off',
            'aria-label': `Opción ${index + 1}`,
            oninput: (event) => {
                choice.text = event.target.value;
                syncChoices();
                syncVisibility();
                touch();
            },
            onfocus: (event) => { activeField = event.target; },
        });
        return el('div', { class: 'choice' },
            el('label', { class: 'check', title: 'Es la correcta' }, el('input', {
                type: 'radio', name: `${kind}-correct`, checked: choice === correctChoice, 'aria-label': `La opción ${index + 1} es la correcta`,
                onchange: () => {
                    correctChoice = choice;
                    syncChoices();
                    touch();
                },
            })),
            field,
            el('button', {
                type: 'button', class: 'btn btn-icon', title: 'Quitar opción', 'aria-label': `Quitar opción ${index + 1}`,
                disabled: choices.length <= 2,
                onclick: () => {
                    choices.splice(index, 1);
                    if (choice === correctChoice) [correctChoice] = choices;
                    syncChoices();
                    renderChoices();
                    ui.choices.querySelectorAll('input[type=text]')[Math.min(index, choices.length - 1)].focus();
                    touch();
                },
            }, icon('close')));
    }

    function renderChoices() {
        if (ui.choices.contains(activeField)) activeField = ui.front;
        ui.choices.replaceChildren(...choices.map(choiceRow));
        ui.addChoice.hidden = choices.length >= MAX_CHOICES;
    }

    /** Al entrar en este modo se aprovecha lo que ya había escrito: el valor a validar, o el Reverso. */
    function openChoices() {
        const back = form.back.trim().replace(/^\$([^$]*)\$$/, '$1');
        setChoices([form.answerValue || (back.length <= 120 && !back.includes('\n') ? back : ''), ...form.choices.slice(0, MAX_CHOICES - 1)]);
    }

    /* ---------- Inserción en el cursor ---------- */

    /** ¿El cursor está dentro de $…$ o de {{…}}? */
    function cursorContext(text, position) {
        const before = text.slice(0, position);
        const inBlock = before.lastIndexOf('{{') > before.lastIndexOf('}}');
        const inCalc = inBlock && before.slice(before.lastIndexOf('{{') + 2).trimStart().startsWith('=');
        const dollars = (before.match(/(?<!\\)\$/g) ?? []).length;
        return { inCalc, inMath: dollars % 2 === 1 };
    }

    function replaceSelection(before, after = '') {
        const field = activeField;
        const { selectionStart: start, selectionEnd: end, value } = field;
        const selected = value.slice(start, end);
        field.value = value.slice(0, start) + before + selected + after + value.slice(end);
        const caret = start + before.length + selected.length + (selected ? after.length : 0);
        field.focus();
        field.setSelectionRange(caret, caret);
        field.dispatchEvent(new Event('input', { bubbles: true }));
    }

    function insertMath(before, after = '') {
        const field = activeField;
        // el valor a validar y los distractores ya son matemáticas: sin $…$
        if (field === ui.answerValue || field === ui.distractors || ui.choices.contains(field)) return replaceSelection(before, after);
        const { inMath, inCalc } = cursorContext(field.value, field.selectionStart);
        // un campo que ya es pura operación no necesita $…$
        const pureMath = !field.value.includes('$') && field.value.trim() !== '' && (looksLikeMath(field.value) || looksLikeComparison(field.value));
        if (inMath || inCalc || pureMath) replaceSelection(before, after);
        else replaceSelection(`$${before}`, `${after}$`);
    }

    function insertSnippet(snippet) {
        const field = activeField;
        const selected = field.selectionStart !== field.selectionEnd;
        const wrap = {
            frac: ['frac(', ', )'],
            sqrt: ['sqrt(', ')'],
            root: ['root(3, ', ')'],
            abs: ['abs(', ')'],
            paren: ['(', ')'],
            // con variables, cada número va en su lugar; en una estática se escribe como a mano
            mixed: form.type === 'dynamic' ? ['mixed(', ', 1, 3)'] : ['2 1/3'],
            blank: [' _ '],
        }[snippet];
        if (wrap) {
            insertMath(...wrap);
        } else if (snippet === 'pow') {
            const before = field.value.slice(0, field.selectionStart);
            const hasBase = /[\dx)|}]$/.test(before);
            if (selected) insertMath('(', ')^2');
            else insertMath(hasBase ? '^' : 'x^');
        } else {
            insertMath({ times: ' × ', div: ' ÷ ', pm: '±', x: 'x' }[snippet]);
        }
    }

    function insertVariable(name) {
        const { inCalc } = cursorContext(activeField.value, activeField.selectionStart);
        activeField.setSelectionRange(activeField.selectionEnd, activeField.selectionEnd);
        replaceSelection(inCalc ? name : `{{${name}}}`);
    }

    function addVariable() {
        const variable = defaultsFor('int', { name: nextName() });
        form.variables.push(variable);
        setCollapsed(ui.variablesBody.closest('.section'), false);
        renderVariables();
        insertVariable(variable.name);
        ui.variables.lastElementChild.scrollIntoView({ block: 'nearest' });
    }

    /* ---------- Mazos y etiquetas ---------- */

    function renderDecks() {
        const list = decks(form.deckId);
        if (!list.some((deck) => deck.id === form.deckId)) form.deckId = list[0]?.id ?? null;
        ui.deck.replaceChildren(...list.map((deck) => el('option', { value: deck.id, selected: deck.id === form.deckId },
            deck.archived ? `${deck.path} (archivado)` : deck.path)));
        if (!list.length) ui.deck.append(el('option', { value: '' }, 'Todavía no hay mazos'));
    }

    function renderTags() {
        ui.tags.querySelectorAll('.chip').forEach((chip) => chip.remove());
        const chips = form.tags.map((tag) => el('span', { class: 'chip' }, tag,
            el('button', {
                type: 'button',
                'aria-label': `Quitar etiqueta ${tag}`,
                onclick: () => {
                    form.tags = form.tags.filter((t) => t !== tag);
                    renderTags();
                    touch();
                },
            }, icon('close'))));
        ui.tagInput.before(...chips);
        ui.tagInput.placeholder = form.tags.length ? '' : 'Escribe y pulsa Enter';
    }

    function commitTag() {
        const tags = ui.tagInput.value.split(',')
            .map((t) => t.trim().toLowerCase().replace(/\s+/g, '-'))
            .filter((t) => t && !form.tags.includes(t));
        ui.tagInput.value = '';
        if (!tags.length) return;
        form.tags.push(...new Set(tags));
        renderTags();
        touch();
    }

    /* ---------- Formulario ---------- */

    function syncVisibility() {
        const isStatic = form.type === 'static';
        root.querySelectorAll('[data-dynamic]').forEach((node) => { node.hidden = isStatic; });
        const manual = isStatic || form.backMode === 'manual';
        ui.back.hidden = !manual;
        ui.backNote.hidden = !backIsOptional({ ...form, answerValue: '-' });
        ui.autoNote.hidden = manual;
        ui.decimalField.hidden = manual;
        if (!manual && activeField === ui.back) activeField = ui.front;

        const self = isSelfGraded();
        const listed = hasChoices(form);
        const comparing = form.answerMode === 'comparison';
        ui.selfNote.hidden = !self;
        ui.comparisonNote.hidden = !comparing;
        ui.fractionNote.hidden = form.answerMode !== 'fraction';
        ui.choicesBox.hidden = !listed;
        ui.answerFields.hidden = self || listed || comparing;
        ui.distractorsBox.hidden = form.answerMode === 'fraction';
        if (activeField.closest('[hidden]')) activeField = ui.front;
    }

    function setCollapsed(section, collapsed) {
        section.classList.toggle('is-collapsed', collapsed);
        section.querySelector('.section-toggle').setAttribute('aria-expanded', String(!collapsed));
    }

    function fillForm() {
        ui.type.value = form.type;
        ui.front.value = form.front;
        ui.back.value = form.back;
        ui.backMode.value = form.backMode;
        ui.decimalHint.checked = form.showDecimalHint;
        ui.constraints.value = form.constraints;
        ui.integerOnly.checked = form.requireIntegerResult;
        ui.advanced.open = false;
        ui.answerMode.value = form.answerMode;
        ui.answerValue.value = form.answerValue;
        ui.requireSimplified.checked = form.requireSimplified;
        ui.distractors.value = form.distractors;
        ui.distractorsBox.open = form.answerMode === 'multiple_choice';
        ui.tagInput.value = '';
        activeField = ui.front;
        zeroChosen.clear();
        // al editar, lo guardado es una decisión del autor
        if (editingId) form.variables.forEach((v) => zeroChosen.add(v));
        renderDecks();
        renderVariables();
        renderTags();
        if (hasChoices(form)) openChoices();
        syncVisibility();
        showAnswer(false);
        renderPreview();
    }

    /** Formulario en blanco que conserva tipo y mazo (y etiquetas, como en Anki, al agregar). */
    function reset({ keepTags = false } = {}) {
        form = createTemplate({ type: form.type, deckId: form.deckId, tags: keepTags ? form.tags : [] });
        editingId = null;
        dirty = false;
        fillForm();
    }

    function open(template) {
        form = createTemplate(template);
        editingId = template.id;
        dirty = false;
        say('');
        if (ui.archive) ui.archive.textContent = form.archivedAt ? 'Restaurar' : 'Archivar';
        fillForm();
    }

    /** Por qué no se puede guardar; '' si está lista. */
    function formProblem() {
        const manual = form.type === 'static' || form.backMode === 'manual';
        if (!form.deckId) return 'Crea primero un mazo en «Mazos».';
        if (!form.front.trim()) return 'Falta el Anverso.';
        if (hasChoices(form) && choicesProblem()) return choicesProblem();
        if (manual && !backIsOptional(form) && !form.back.trim()) return 'Falta el Reverso.';
        try {
            // varias semillas, para no guardar una plantilla que falla a veces
            for (let i = 1; i <= 25; i++) {
                const instance = generate(form, { seed: seed + i * 7919 });
                const problem = modeProblem(form.answerMode, resolveAnswer(form, instance));
                if (problem) throw new Error(problem);
            }
        } catch (error) {
            renderPreview();
            return `No se guardó: ${error.message}`;
        }
        return '';
    }

    /** Mientras se guarda no se puede escribir: lo que se tecleara entonces se perdería. */
    function setSaving(value) {
        saving = value;
        root.inert = value;
        root.setAttribute('aria-busy', String(value));
    }

    async function save() {
        if (saving) return;
        commitTag();
        const problem = formProblem();
        if (problem) return say(problem, true);

        const focused = document.activeElement;
        const template = createTemplate(form);
        say('Guardando…');
        setSaving(true);
        try {
            await saveCard(template);
        } catch (error) {
            return failed(error, say);
        } finally {
            setSaving(false);
            if (root.contains(focused)) focused.focus();
        }

        if (kind === 'add') {
            reset({ keepTags: true });
            say(`Tarjeta agregada a «${decks().find((deck) => deck.id === template.deckId)?.path}».`);
            ui.front.focus();
        } else {
            dirty = false;
            say('Cambios guardados.');
        }
        onSaved(template);
    }

    /* ---------- Eventos ---------- */

    function bind(element, event, key, read = (node) => node.value) {
        element.addEventListener(event, () => {
            const listed = hasChoices(form);
            form[key] = read(element);
            if (hasChoices(form) && !listed) openChoices();
            else if (listed && !hasChoices(form)) ui.answerValue.value = form.answerValue;
            syncVisibility();
            syncVariablesSection();
            touch();
        });
    }

    bind(ui.type, 'change', 'type');
    bind(ui.front, 'input', 'front');
    bind(ui.back, 'input', 'back');
    bind(ui.backMode, 'change', 'backMode');
    bind(ui.decimalHint, 'change', 'showDecimalHint', (node) => node.checked);
    bind(ui.constraints, 'input', 'constraints');
    bind(ui.integerOnly, 'change', 'requireIntegerResult', (node) => node.checked);
    bind(ui.answerMode, 'change', 'answerMode');
    bind(ui.answerValue, 'input', 'answerValue');
    bind(ui.requireSimplified, 'change', 'requireSimplified', (node) => node.checked);
    bind(ui.distractors, 'input', 'distractors');
    ui.answerMode.addEventListener('change', () => {
        if (form.answerMode === 'multiple_choice') ui.distractorsBox.open = true;
    });
    ui.deck.addEventListener('change', () => {
        form.deckId = ui.deck.value || null;
        // en «Agregar» elegir mazo no es contenido por perder
        if (kind === 'browse') dirty = true;
        say('');
    });

    for (const field of [ui.front, ui.back, ui.answerValue, ui.distractors]) {
        field.addEventListener('focus', () => { activeField = field; });
    }

    root.querySelectorAll('[data-snippet]').forEach((button) => {
        button.addEventListener('click', () => insertSnippet(button.dataset.snippet));
    });
    ui.addVariable.addEventListener('click', addVariable);
    ui.addChoice.addEventListener('click', () => {
        choices.push({ text: '' });
        syncChoices();
        renderChoices();
        ui.choices.querySelector('.choice:last-child input[type=text]').focus();
        touch();
    });
    ui.signChoices.addEventListener('click', () => {
        const chosen = Math.max(0, ['<', '=', '>'].indexOf(correctChoice?.text.trim()));
        setChoices(['<', '=', '>'], chosen);
        ui.choices.querySelectorAll('input[type=radio]')[chosen].focus();
        touch();
    });

    /** Carga un punto de partida en el formulario, sin guardarlo. */
    function useStarter({ name, card }) {
        document.getElementById('starter-menu').hidePopover();
        form = createTemplate({ ...card, deckId: form.deckId });
        editingId = null;
        fillForm();
        dirty = true;
        say(`Plantilla «${name}» lista: ajusta los números y pulsa «Agregar».`);
        ui.front.focus();
    }
    ui.starters?.addEventListener('click', () => {
        const menu = document.getElementById('starter-menu');
        menu.replaceChildren(...starters().map((starter) => el('button', {
            type: 'button',
            onclick: (event) => {
                if (dirty) confirmClick(event.currentTarget, '¿Reemplazar lo escrito?', () => useStarter(starter));
                else useStarter(starter);
            },
        }, starter.name)));
        place(menu, ui.starters);
        menu.firstElementChild.focus();
    });

    root.querySelectorAll('.section').forEach((section) => {
        const toggle = section.querySelector('.section-toggle');
        const body = section.querySelector('.section-body');
        body.id = `${kind}-${section.dataset.section}`;
        toggle.setAttribute('aria-controls', body.id);
        toggle.addEventListener('click', () => setCollapsed(section, !section.classList.contains('is-collapsed')));
    });

    ui.tagInput.addEventListener('keydown', (event) => {
        if ((event.key === 'Enter' && !event.ctrlKey && !event.metaKey) || event.key === ',') {
            event.preventDefault();
            commitTag();
        } else if (event.key === 'Backspace' && !ui.tagInput.value && form.tags.length) {
            form.tags.pop();
            renderTags();
            touch();
        }
    });
    ui.tagInput.addEventListener('blur', commitTag);

    ui.toggleAnswer.addEventListener('click', () => {
        showAnswer(ui.previewBack.hidden);
        if (!ui.previewBack.hidden) ui.previewInfo.scrollIntoView({ block: 'nearest' });
    });
    ui.regenerate.addEventListener('click', regenerate);
    ui.save.addEventListener('click', save);
    ui.clear?.addEventListener('click', () => {
        const clear = () => { reset(); say('Formulario limpio.'); };
        if (dirty) confirmClick(ui.clear, '¿Borrar lo escrito?', clear);
        else clear();
    });

    fillForm();

    return {
        get dirty() { return dirty || Boolean(ui.tagInput.value.trim()); },
        get id() { return editingId; },
        buttons: { duplicate: ui.duplicate, archive: ui.archive, remove: ui.remove, examples: ui.examples },
        open,
        save,
        say,
        focus: () => ui.front.focus(),
        renderDecks,
        setDeck(deckId) {
            form.deckId = deckId;
            renderDecks();
        },
        close() {
            editingId = null;
            dirty = false;
            form = createTemplate();
            say('');
            fillForm();
        },
    };
}
