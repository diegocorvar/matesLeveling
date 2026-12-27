/*
 * Asignaciones de un alumno: el árbol de mazos con sus tarjetas. Cada fila tiene un solo control,
 * que dice lo que de verdad ve el alumno y permite cambiarlo.
 */

import { getAssignments, setAssignment } from './admin-students-api.js';
import { deckRule, groupDeck, hasCard, inheritedRule } from './assignments.js';
import { deckCounts, deckCountText } from './admin-filters.js';
import { el, plural, failed } from './admin-ui.js';
import { subtree } from './decks.js';
import { loader } from './admin-forms.js';

const oneLine = (text) => text.replace(/(?<!\\)\$/g, '').replace(/\s+/g, ' ').trim();
const ACCESS = { included: 'incluido', excluded: 'excluido' };

const NONE = new Set();

/** Mazos abiertos: se recuerda al pasar de un alumno a otro. */
const open = new Set();

export function assignmentsSection(body, say, student, content) {
    const tree = el('ul', { class: 'assign-tree' });
    const summary = el('p', { class: 'auto-note' });
    const groupNote = el('p', { class: 'auto-note' });
    let rules = null;
    let saving = Promise.resolve();

    body.append(
        el('p', { class: 'section-hint' }, 'Gana la regla más cercana: tarjeta, sub-mazo y luego mazo. Si alguien faltó, excluye solo la '
            + 'tarjeta nueva. Excluir no borra su repaso: al volver a incluirla sigue donde iba.'),
        summary, groupNote, tree);

    const groupDecks = () => rules.group?.decks ?? NONE;
    const sees = (card) => hasCard(content.byId, rules.decks, rules.cards, groupDecks(), card);

    /** Los cambios se guardan de uno en uno y en orden, aunque se elijan rápido. */
    function change(kind, target, access) {
        const map = kind === 'deck' ? rules.decks : rules.cards;
        const before = map.get(target.id) ?? null;
        const apply = (value) => (value ? map.set(target.id, value) : map.delete(target.id));
        apply(access);
        paint();
        saving = saving.then(async () => {
            try {
                await setAssignment(kind, student.id, target.id, access);
                say('Asignación guardada.');
            } catch (error) {
                apply(before);
                paint();
                failed(error, say);
            }
        });
    }

    /** Lo que le toca a una tarjeta sin regla propia. */
    function cardRule(deckId) {
        const rule = deckRule(content.byId, rules.decks, deckId);
        if (rule) return { ...rule, byGroup: false };
        const from = groupDeck(content.byId, groupDecks(), deckId);
        return from && { access: 'included', from, byGroup: true };
    }

    function control(kind, target, label) {
        const { byId } = content;
        const own = (kind === 'deck' ? rules.decks : rules.cards).get(target.id) ?? '';
        const inherited = kind === 'deck' ? inheritedRule(byId, rules.decks, groupDecks(), target.id) : cardRule(target.deckId);
        const effective = own || inherited?.access || 'none';
        const inherits = !inherited ? 'Sin asignar' : inherited.byGroup ? 'Incluido (grupo)' : `Hereda: ${ACCESS[inherited.access]}`;
        // al quitar su regla vuelve a lo que diga el mazo de arriba, o su grupo
        const back = !inherited ? 'Quitar regla' : inherited.byGroup ? 'Como su grupo' : `Heredar (${ACCESS[inherited.access]})`;
        return el('select', {
            class: `slim access is-${effective}${own ? ' is-own' : ''}`,
            'data-key': `${kind}-${target.id}`,
            'aria-label': label,
            title: !own && inherited ? `${inherited.byGroup ? `Por el mazo de ${rules.group.code}:` : 'Por la regla de'} «${inherited.from.path}»` : false,
            onchange: (event) => change(kind, target, event.target.value || null),
        },
        el('option', { value: '' }, own ? back : inherits),
        el('option', { value: 'included', selected: own === 'included' }, 'Incluido'),
        el('option', { value: 'excluded', selected: own === 'excluded' }, 'Excluido'));
    }

    function deckItem(deck, live, cards) {
        const isOpen = open.has(deck.id);
        const own = cards.filter((card) => card.deckId === deck.id);
        const children = live.filter((d) => d.parentId === deck.id);
        const ids = subtree(live, deck.id);
        const all = cards.filter((card) => ids.has(card.deckId));
        const seen = all.filter(sees).length;
        const expandable = own.length + children.length > 0;
        const counts = deckCounts(content.tree, content.cards, deck.id);
        // «0 de 93» no dice de dónde salen si ninguna es suya
        const name = el('span', { class: 'assign-text' }, el('span', { class: 'cut' }, deck.name),
            ...(counts.below ? [el('span', { class: 'assign-sub' }, deckCountText(counts))] : []));
        const toggle = () => {
            if (isOpen) open.delete(deck.id);
            else open.add(deck.id);
            paint();
        };
        return el('li', {},
            el('div', { class: 'assign-row', style: `--depth: ${deck.depth}` },
                expandable
                    ? el('button', {
                        type: 'button', class: 'assign-name', 'aria-expanded': String(isOpen), 'data-key': `open-${deck.id}`, onclick: toggle,
                    }, el('span', { class: 'twisty', 'aria-hidden': 'true' }, isOpen ? '−' : '+'), name)
                    : el('span', { class: 'assign-name' }, el('span', { class: 'twisty' }), name),
                el('span', { class: 'assign-count' }, `${seen} de ${all.length}`),
                control('deck', deck, `Mazo ${deck.path}`)),
            ...(isOpen && expandable ? [el('ul', {},
                ...children.map((child) => deckItem(child, live, cards)),
                ...own.map((card) => cardItem(card, deck.depth + 1)))] : []));
    }

    function cardItem(card, depth) {
        const front = oneLine(card.front);
        return el('li', {}, el('div', { class: 'assign-row is-card', style: `--depth: ${depth}` },
            el('span', { class: 'assign-name' }, el('span', { class: 'twisty' }), el('span', { class: 'cut', title: front }, front)),
            control('card', card, `Tarjeta ${front.slice(0, 80)}`)));
    }

    function paint() {
        const active = tree.contains(document.activeElement) ? document.activeElement.dataset.key : null;
        const live = content.tree.filter((deck) => !deck.archived);
        const cards = content.cards.filter((card) => !card.archivedAt && !content.byId.get(card.deckId).archived);
        const seen = cards.filter(sees).length;
        summary.textContent = live.length ? `Tiene ${plural(seen, 'tarjeta asignada', 'tarjetas asignadas')} de ${cards.length}.`
            : 'Todavía no hay mazos. Créalos en «Mazos» o carga los ejemplos.';
        const { group } = rules;
        groupNote.hidden = !group;
        if (group) {
            groupNote.textContent = group.is_archived
                ? `Su grupo ${group.code} está archivado: ya no le da tarjetas. Solo recibe las que le asignes aquí.`
                : `Recibe los mazos de ${group.code} y además lo que asignes aquí. Una regla suya le gana al grupo.`;
        }
        tree.replaceChildren(...live.filter((deck) => !deck.parentId).map((deck) => deckItem(deck, live, cards)));
        if (active) tree.querySelector(`[data-key="${active}"]`)?.focus({ preventScroll: true });
    }

    return loader(body, () => getAssignments(student.id), (data) => {
        rules = data;
        paint();
    });
}
