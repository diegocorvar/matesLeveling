/*
 * La forma de una tarjeta en la app («plantilla»): la que entienden el editor, math-engine.js y
 * answer-checker.js. Aquí se convierte desde las filas de la base y hacia save_card(). Funciones
 * puras: no tocan el DOM ni Supabase.
 */

import { splitList } from './math-engine.js';
import { uuid } from './outbox.js';

export const ANSWER_MODES = ['auto', 'input', 'multiple_choice', 'self_grade', 'comparison', 'fraction'];

/** Copia solo los campos del esquema, con valores por defecto. */
export function createTemplate(data = {}) {
    return {
        id: data.id ?? uuid(),
        type: data.type === 'static' ? 'static' : 'dynamic',
        deckId: data.deckId ?? null,
        front: data.front ?? '',
        backMode: data.backMode === 'manual' ? 'manual' : 'auto',
        back: data.back ?? '',
        showDecimalHint: Boolean(data.showDecimalHint),
        variables: structuredClone(data.variables ?? []),
        constraints: data.constraints ?? '',
        requireIntegerResult: Boolean(data.requireIntegerResult),
        answerMode: ANSWER_MODES.includes(data.answerMode) ? data.answerMode : 'auto',
        answerValue: data.answerValue ?? '',
        requireSimplified: data.requireSimplified !== false,
        distractors: data.distractors ?? '',
        choices: [...(data.choices ?? [])],
        tags: [...(data.tags ?? [])],
        createdAt: data.createdAt ?? new Date().toISOString(),
        archivedAt: data.archivedAt ?? null,
    };
}

/** Estática de opción múltiple: sus opciones equivocadas son una lista, y pueden llevar comas. */
export const hasChoices = ({ type, answerMode }) => type === 'static' && answerMode === 'multiple_choice';

const ordered = (list) => [...(list ?? [])].sort((a, b) => a.position - b.position);

/**
 * Una fila de cards con sus hijas. Ninguna lista lleva comas sueltas, porque splitList las separó al
 * guardar; las opciones de una estática sí pueden, y por eso van aparte.
 */
export function fromRow(row) {
    const wrong = ordered(row.card_distractors).map((d) => d.content);
    const listed = hasChoices({ type: row.card_type, answerMode: row.answer_mode });
    return {
        id: row.id,
        type: row.card_type,
        deckId: row.deck_id,
        front: row.front,
        backMode: row.back_mode,
        back: row.back ?? '',
        showDecimalHint: row.show_decimal_hint,
        variables: ordered(row.card_variables).map((v) => ({
            name: v.name,
            type: v.var_type,
            excludeZero: v.exclude_zero,
            min: v.min_value,
            max: v.max_value,
            step: v.step ?? 1,
            decimals: v.decimals,
            numMin: v.num_min,
            numMax: v.num_max,
            denMin: v.den_min,
            denMax: v.den_max,
            expr: v.expression,
        })),
        constraints: ordered(row.card_constraints).map((c) => c.expression).join(', '),
        requireIntegerResult: row.require_integer_result,
        answerMode: row.answer_mode,
        answerValue: row.answer_value ?? '',
        requireSimplified: row.require_simplified,
        distractors: listed ? '' : wrong.join(', '),
        choices: listed ? wrong : [],
        tags: (row.card_tags ?? []).map((t) => t.tags.name).sort(),
        createdAt: row.created_at,
        archivedAt: row.archived_at,
    };
}

/** ¿Puede ir sin Reverso? Su respuesta sale del Anverso o de la opción correcta. */
export const backIsOptional = (card) => card.type === 'static'
    && (['comparison', 'fraction'].includes(card.answerMode) || (hasChoices(card) && Boolean(card.answerValue.trim())));

function wrongAnswers(card) {
    if (['comparison', 'fraction'].includes(card.answerMode)) return [];
    if (hasChoices(card) && card.choices.length) return card.choices.map((text) => text.trim()).filter(Boolean);
    return splitList(card.distractors);
}

/** Lo que recibe save_card(). */
export function toPayload(template) {
    const { createdAt, archivedAt, choices, ...card } = template;
    const manual = card.type === 'static' ? !backIsOptional(card) || Boolean(card.back.trim()) : card.backMode === 'manual';
    return {
        ...card,
        backMode: manual ? 'manual' : 'auto',
        back: manual ? card.back : '',
        variables: card.type === 'static' ? [] : card.variables,
        constraints: card.type === 'static' ? [] : splitList(card.constraints),
        requireIntegerResult: card.type === 'dynamic' && card.requireIntegerResult,
        showDecimalHint: card.type === 'dynamic' && card.showDecimalHint,
        // el signo de una comparación se calcula: no se guarda
        answerValue: card.answerMode === 'comparison' ? '' : card.answerValue.trim(),
        distractors: wrongAnswers(template),
    };
}

const int = (name, min, max, excludeZero = false) => (
    { name, type: 'int', min, max, step: 1, excludeZero }
);

/**
 * Puntos de partida para «Agregar»: se cargan en el editor y el profesor los ajusta antes de guardar.
 * En las mixtas, los denominadores van de 2 a 5 y la fracción sale siempre propia y simplificada.
 */
export function starters() {
    const sizes = (min, max) => [int('a', min, max), int('b', min, max)];
    const mixed = (min, max) => ({
        front: 'Convierte a fracción impropia:\n$mixed({{w}}, {{n}}, {{d}})$',
        answerMode: 'fraction',
        variables: [int('w', min, max, true), int('n', 1, 4, true), int('d', 2, 5, true)],
        constraints: 'n < d, n == 1 || d % n != 0',
        tags: ['fracciones', 'mixtas'],
    });
    const compare = (min, max) => ({
        front: 'Escribe el signo que va en el hueco:\n${{a}} _ {{b}}$', answerMode: 'comparison', variables: sizes(min, max), tags: ['comparar'],
    });
    return [
        { key: 'compare', name: 'Comparar enteros', card: compare(1, 20) },
        { key: 'compare-negative', name: 'Comparar con negativos', card: compare(-12, 12) },
        { key: 'mixed', name: 'Mixta a impropia', card: mixed(1, 6) },
        { key: 'mixed-negative', name: 'Mixta a impropia, con negativos', card: mixed(-6, 6) },
    ];
}

/** Ejemplos con su mazo. El id es fijo: volver a cargarlos no los duplica. */
export function examples() {
    return [
        {
            deck: 'Fracciones',
            ...createTemplate({
                id: 'e1e10001-0000-4000-8000-000000000001',
                front: 'Calcula y simplifica:\n$frac({{a}}, {{b}}) + frac({{c}}, {{d}})$',
                variables: [int('a', 1, 5, true), int('b', 2, 9, true), int('c', 1, 5, true), int('d', 2, 9, true)],
                constraints: 'b != d',
                showDecimalHint: true,
                tags: ['fracciones', 'suma'],
            }),
        },
        {
            deck: 'Aritmética',
            ...createTemplate({
                id: 'e1e10001-0000-4000-8000-000000000002',
                front: 'Calcula:\n$sqrt({{= r^2}}) + {{b}}^2$',
                variables: [int('r', 2, 12, true), int('b', -6, 6, true)],
                requireIntegerResult: true,
                tags: ['potencias', 'raices'],
            }),
        },
        {
            deck: 'Álgebra',
            ...createTemplate({
                id: 'e1e10001-0000-4000-8000-000000000003',
                front: 'Resuelve la ecuación:\n${{a}}x + {{b}} = {{c}}$',
                backMode: 'manual',
                back: '${{a}}x = {{= c - b}}$\n$x = {{= x}}$',
                answerValue: '{{= x}}',
                variables: [
                    int('a', 2, 9, true),
                    int('b', -12, 12, true),
                    int('x', -9, 9, true),
                    { name: 'c', type: 'expr', expr: 'a*x + b', excludeZero: false },
                ],
                tags: ['ecuacion-lineal', 'ley-de-signos'],
            }),
        },
    ];
}
