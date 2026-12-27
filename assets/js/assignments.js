/*
 * Qué tarjetas le tocan a un alumno, igual que private.effective_cards() en la base: gana la
 * regla propia más específica (tarjeta > sub-mazo > mazo padre), después los mazos de su grupo, y sin
 * nada de eso no se ve. Funciones puras; supabase/tests/assignments.mjs las compara con el SQL.
 *
 * Las reglas son Map de id → 'included' | 'excluded'. groupDecks es el Set de los mazos de su grupo: vacío si
 * no tiene o si está archivado.
 */

/** Regla que alcanza a un mazo: la suya o la del padre más cercano. { access, from }, o null si no hay. */
export function deckRule(deckById, deckRules, deckId) {
    for (let deck = deckById.get(deckId); deck; deck = deckById.get(deck.parentId)) {
        const access = deckRules.get(deck.id);
        if (access) return { access, from: deck };
    }
    return null;
}

/** El mazo por el que su grupo le da este: él mismo o el padre más cercano. Null si el grupo no lo da. */
export function groupDeck(deckById, groupDecks, deckId) {
    for (let deck = deckById.get(deckId); deck; deck = deckById.get(deck.parentId)) if (groupDecks.has(deck.id)) return deck;
    return null;
}

/** Lo que le toca a un mazo sin regla propia: { access, from, byGroup }, o null. */
export function inheritedRule(deckById, deckRules, groupDecks, deckId) {
    const own = deckRule(deckById, deckRules, deckById.get(deckId)?.parentId);
    if (own) return { ...own, byGroup: false };
    const from = groupDeck(deckById, groupDecks, deckId);
    return from && { access: 'included', from, byGroup: true };
}

export function hasCard(deckById, deckRules, cardRules, groupDecks, card) {
    if (card.archivedAt || deckById.get(card.deckId)?.archived) return false;
    const own = cardRules.get(card.id) ?? deckRule(deckById, deckRules, card.deckId)?.access;
    return own ? own === 'included' : groupDeck(deckById, groupDecks, card.deckId) !== null;
}
