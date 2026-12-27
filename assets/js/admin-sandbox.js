/*
 * «Pruebas / Vista previa» de un alumno: darle criaturas, cofres, esencia y Polvo Estelar, ponerle un rango y
 * limpiar su bestiario, para ver cómo queda la app. Cambia datos de verdad: es para una cuenta de prueba.
 */

import { getRankChoices, grantPets, grantStardust, resetBestiary, setStudentRank } from './admin-students-api.js';
import { busy, confirmClick, el, plural } from './admin-ui.js';
import { field, loader, onSubmit, select } from './admin-forms.js';

const MOST_ESSENCE = 10000;
/** Lo que da una tarjeta de 10 estrellas. */
const SOME_STARDUST = 100;
const points = (amount) => plural(amount, 'punto');

/** changed() vuelve a pedir lo que se ve del alumno. Devuelve cómo refrescar la sección. */
export function sandboxSection(body, say, student, changed) {
    /** Hace algo en el servidor, refresca la ficha y dice el resultado. */
    const apply = async (action, tell) => {
        const result = await action();
        await Promise.all([changed(), refresh()]);
        say(tell(result));
    };
    const button = (label, action, className = 'btn btn-solid') => {
        const node = el('button', { type: 'button', class: className }, label);
        node.addEventListener('click', () => action(node));
        return node;
    };

    /* ---------- Bestiario ---------- */

    const stage = select({ 1: 'Etapa 1', 2: 'Etapa 2', 3: 'Etapa 3' });
    const judge = el('input', { type: 'checkbox' });
    const beasts = el('form', { class: 'form', novalidate: true },
        field('Etapa de las criaturas', stage, { hint: 'Las que ya tenga en una etapa mayor se quedan igual.' }),
        el('div', { class: 'form-actions' },
            el('button', { type: 'submit', class: 'btn btn-solid' }, 'Otorgar las 15 bestias'),
            el('label', { class: 'check' }, judge, 'Evaluar logros también')));
    onSubmit(beasts, say, () => apply(
        () => grantPets(student.id, { stage: Number(stage.value), evaluate: judge.checked }),
        ({ granted, raised, new_achievements: unlocked }) => {
            const done = [granted && plural(granted, 'criatura nueva', 'criaturas nuevas'),
                raised && `${plural(raised, 'subió', 'subieron')} a la etapa ${stage.value}`,
                unlocked.length && plural(unlocked.length, 'logro nuevo', 'logros nuevos')].filter(Boolean);
            return done.length ? `Listo: ${done.join(', ')}.` : 'Ya las tenía todas en esa etapa o en una mayor.';
        }));

    const amount = el('input', { type: 'number', min: 1, max: MOST_ESSENCE, step: 1, value: 100, required: true });
    const give = el('button', { type: 'submit', class: 'btn btn-solid' });
    const nameGive = () => { give.textContent = amount.value > 0 ? `+${Number(amount.value)} esencia` : 'Dar esencia'; };
    nameGive();
    amount.addEventListener('input', nameGive);
    const essence = el('form', { class: 'form form-line', novalidate: true }, field('Esencia', amount), give);
    const chests = button('Dar 4 cofres (1 de cada tipo)', (node) => busy(node, say, () => {
        say('');
        return apply(() => grantPets(student.id, { chests: true }), () => 'Tiene 4 cofres más por abrir. Los verá en su inicio y en su Bestiario.');
    }));
    const stardust = button(`+${SOME_STARDUST} Polvo Estelar`, (node) => busy(node, say, () => {
        say('');
        return apply(() => grantStardust(student.id, SOME_STARDUST), (balance) => `+${SOME_STARDUST} de Polvo Estelar. Ahora tiene ${balance}.`);
    }));
    onSubmit(essence, say, async () => {
        const value = Number(amount.value);
        if (!Number.isInteger(value) || value < 1 || value > MOST_ESSENCE) {
            amount.focus();
            return say(`La esencia es un número entero de 1 a ${MOST_ESSENCE}.`, true);
        }
        await apply(() => grantPets(student.id, { essence: value }), (result) => `+${value} de esencia. Ahora tiene ${result.essence_balance}.`);
    });

    /* ---------- Rango ---------- */

    const rank = el('select', {});
    const rankForm = el('form', { class: 'form', novalidate: true }, field('Rango nuevo', rank),
        el('div', { class: 'form-actions' }, el('button', { type: 'submit', class: 'btn btn-solid' }, 'Aplicar rango')));
    onSubmit(rankForm, say, () => apply(() => setStudentRank(student.id, Number(rank.value)), ({ previous, current, delta }) => {
        if (!delta) return `Ya estaba justo en ${current.name}, con ${points(current.points)}.`;
        const change = `${delta > 0 ? '+' : '−'}${points(Math.abs(delta))}`;
        return previous.id === current.id ? `Sigue en ${current.name}, ahora con ${points(current.points)} (${change}).`
            : `Pasó de ${previous.name} a ${current.name} (${change}).`;
    }));

    /* ---------- Limpiar ---------- */

    const clean = button('Limpiar bestiario', (node) => {
        if (node.getAttribute('aria-disabled') === 'true') return;
        if (!node.dataset.armed) say('Pulsa otra vez para borrar sus criaturas, cofres y esencia. No se puede deshacer.');
        confirmClick(node, '¿Seguro? Limpiar', () => busy(node, say, () => apply(() => resetBestiary(student.id),
            ({ pets, chests }) => `Bestiario limpio: se borraron ${plural(pets, 'criatura')} y ${plural(chests, 'cofre')}. Sus logros y puntos siguen igual.`)));
    }, 'btn btn-quiet');

    const content = el('div', { hidden: true },
        el('h4', {}, 'Bestiario'), beasts,
        el('p', { class: 'section-hint' }, 'Aunque no evalúes los logros ahora, los que cumpla se desbloquean la próxima vez que se revisen: al terminar una sesión o al recibir un premio.'),
        essence, el('div', { class: 'form-actions' }, chests, stardust),
        el('h4', {}, 'Rango'),
        el('p', { class: 'section-hint' }, 'Deja sus puntos en el mínimo de ese rango con un ajuste, que se ve en su historial. No alimenta al familiar.'),
        rankForm,
        el('h4', {}, 'Restablecer'),
        el('p', { class: 'section-hint' }, 'Borra sus criaturas, cofres y esencia. No borra los logros que ya tenga, sus puntos ni su Polvo Estelar.'),
        clean);
    body.append(
        el('p', { class: 'notice' }, 'Esto cambia los datos reales de este alumno. Conviene usarlo en una cuenta de prueba.'),
        content);

    const refresh = loader(body, () => getRankChoices(student.id), ({ ranks, current }) => {
        content.hidden = false;
        rank.replaceChildren(...ranks.map(({ id, name, min_points: least }) => el('option', { value: id, selected: id === current }, `${name} (${points(least)})`)));
    });
    return refresh;
}
