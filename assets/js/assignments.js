/*
 * Qué tarjetas le tocan a un alumno, igual que private.effective_cards() en la base: gana la
 * regla más específica (tarjeta > sub-mazo > mazo padre) y sin regla no se ve. Funciones puras;
 * supabase/tests/assignments.mjs las compara con el SQL.
 *
 * Las reglas son Map de id → 'included' | 'excluded'.
 */

/** Regla que alcanza a un mazo: la suya o la del padre más cercano. { access, from }, o null si no hay. */
export function deckRule(deckById, deckRules, deckId) {
    for (let deck = deckById.get(deckId); deck; deck = deckById.get(deck.parentId)) {
        const access = deckRules.get(deck.id);
        if (access) return { access, from: deck };
    }
    return null;
}

/** Lo que heredaría un mazo sin regla propia. */
export const inheritedRule = (deckById, deckRules, deckId) => deckRule(deckById, deckRules, deckById.get(deckId)?.parentId);

export function hasCard(deckById, deckRules, cardRules, card) {
    if (card.archivedAt || deckById.get(card.deckId)?.archived) return false;
    return (cardRules.get(card.id) ?? deckRule(deckById, deckRules, card.deckId)?.access) === 'included';
}
