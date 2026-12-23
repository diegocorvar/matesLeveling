/*
 * La forma de una tarjeta en la app («plantilla»): la que entienden el editor, math-engine.js y
 * answer-checker.js. Aquí se convierte desde las filas de la base y hacia save_card(). Funciones
 * puras: no tocan el DOM ni Supabase.
 */

import { splitList } from './math-engine.js';
import { uuid } from './outbox.js';

export const ANSWER_MODES = ['auto', 'input', 'multiple_choice', 'self_grade'];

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
        tags: [...(data.tags ?? [])],
        createdAt: data.createdAt ?? new Date().toISOString(),
        archivedAt: data.archivedAt ?? null,
    };
}

const ordered = (list) => [...(list ?? [])].sort((a, b) => a.position - b.position);

/** Una fila de cards con sus hijas. Ninguna lista lleva comas sueltas: splitList las separó al guardar. */
export function fromRow(row) {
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
        distractors: ordered(row.card_distractors).map((d) => d.content).join(', '),
        tags: (row.card_tags ?? []).map((t) => t.tags.name).sort(),
        createdAt: row.created_at,
        archivedAt: row.archived_at,
    };
}

/** Lo que recibe save_card(). */
export function toPayload(template) {
    const { createdAt, archivedAt, ...card } = template;
    const manual = card.type === 'static' || card.backMode === 'manual';
    return {
        ...card,
        backMode: manual ? 'manual' : 'auto',
        back: manual ? card.back : '',
        variables: card.type === 'static' ? [] : card.variables,
        constraints: card.type === 'static' ? [] : splitList(card.constraints),
        requireIntegerResult: card.type === 'dynamic' && card.requireIntegerResult,
        showDecimalHint: card.type === 'dynamic' && card.showDecimalHint,
        distractors: splitList(card.distractors),
    };
}

const int = (name, min, max, excludeZero = false) => (
    { name, type: 'int', min, max, step: 1, excludeZero }
);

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
