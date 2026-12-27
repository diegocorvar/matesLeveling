/*
 * «Tienda y canjes» de un alumno: sus tarjetas de 10 estrellas, lo que falta hacer en clase con cada una y lo que
 * ha comprado. El profesor solo cierra pendientes: canjear y comprar lo hace el alumno en la Tienda.
 */

import { getShopDetail, settleRedemption } from './admin-students-api.js';
import { el, longDay } from './admin-ui.js';
import { field, loader, onSubmit } from './admin-forms.js';
import { mexicoDay } from './srs.js';
import { redemptionGain, starBlocks, teacherTask } from './stardust.js';

const NOTE_MAX = 200;
const TITLE = 'Tienda y canjes (Polvo Estelar)';

const dayOf = (instant) => longDay(mexicoDay(new Date(instant)));
const figure = ([name, value, main]) => el('div', { class: main ?? '' }, el('dt', {}, name), el('dd', {}, String(value)));

/** changed() vuelve a pedir lo que se ve del alumno. «rename» pone en el título cuántos faltan. */
export function shopSection(body, say, student, changed, rename) {
    const figures = el('dl', { class: 'figures' });
    const pending = el('ul', { class: 'lines tasks' });
    const settled = el('ul', { class: 'lines' });
    const purchases = el('ul', { class: 'lines' });
    const past = el('details', { class: 'past' }, el('summary', {}, ''), settled);
    let refresh = () => {};

    /** Una tarjeta por atender: qué hacer con ella, una nota si hace falta y el botón que la cierra. */
    function task(row) {
        const { label, action } = teacherTask(row);
        const real = row.choice === 'physical_reward';
        const note = el('input', { type: 'text', maxlength: NOTE_MAX, autocomplete: 'off' });
        const form = el('form', { class: 'form form-line', novalidate: true },
            field('Nota opcional (el alumno la ve)', note),
            el('button', {
                type: 'submit', class: 'btn btn-solid', 'data-key': row.id, 'aria-label': `${action}: tarjeta #${row.block_number}`,
            }, action));
        onSubmit(form, say, async () => {
            await settleRedemption(row.id, note.value.trim());
            await Promise.all([refresh(), changed()]);
            say(real ? `Premio de la tarjeta #${row.block_number} entregado.` : `Tarjeta #${row.block_number} tachada.`);
        });
        return el('li', {},
            el('p', { class: 'task-head' },
                el('strong', {}, `Tarjeta #${row.block_number}`), ' ',
                el('span', { class: `badge ${real ? 'is-prize' : 'is-stardust'}` }, label)),
            el('p', { class: 'line-extra' }, `${real ? 'La pidió' : `${redemptionGain(row)}, canjeada`} el ${dayOf(row.created_at)}.`),
            form);
    }

    const done = (row) => el('li', {},
        el('span', { class: 'line-main' }, `Tarjeta #${row.block_number}: ${redemptionGain(row)}`),
        el('span', { class: 'line-extra' }, `${teacherTask(row).label.toLowerCase()} el ${dayOf(row.settled_at)}${row.note ? `. ${row.note}` : ''}`));

    const bought = (row) => el('li', {},
        el('span', { class: 'line-main' }, row.title),
        el('span', { class: 'line-extra' }, `${row.price_stardust} de Polvo Estelar, ${dayOf(row.created_at)}`));

    const content = el('div', { hidden: true },
        figures,
        el('h4', {}, 'Por atender en clase'), pending, past,
        el('h4', {}, 'Últimas compras'), purchases);
    body.append(content);

    refresh = loader(body, () => getShopDetail(student.id), ({ stardust, card, redemptions, purchases: bag }) => {
        const waiting = redemptions.filter((row) => row.status === 'pending');
        const closed = redemptions.filter((row) => row.status === 'settled');
        const { ready, current } = starBlocks(card.earned - card.spent);
        const used = redemptions.reduce((sum, row) => sum + row.stars_spent, 0);
        content.hidden = false;
        rename(waiting.length ? `${TITLE}: ${waiting.length} por atender` : TITLE);
        figures.replaceChildren(...[
            ['Polvo Estelar', stardust, 'is-stardust'],
            ['Estrellas históricas', card.earned],
            ['Canjeadas en la app', used],
            ...(card.spent > used ? [['Canjeadas contigo', card.spent - used]] : []),
            ['Tarjetas listas', ready],
            ['Para la siguiente', `${current} / 10`],
            ['Por atender', waiting.length],
        ].map(figure));
        // la más antigua primero: es la que lleva más esperando
        pending.replaceChildren(...waiting.slice().reverse().map(task));
        if (!waiting.length) pending.append(el('li', { class: 'auto-note' }, 'Nada pendiente.'));
        past.hidden = !closed.length;
        past.querySelector('summary').textContent = `Ya atendidas (${closed.length})`;
        settled.replaceChildren(...closed.map(done));
        purchases.replaceChildren(...bag.map(bought));
        if (!bag.length) purchases.append(el('li', { class: 'auto-note' }, 'Todavía no ha comprado nada.'));
    });
    return refresh;
}
