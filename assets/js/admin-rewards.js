/* Premios de un alumno: estrellas por entregar, premios y ajustes a mano, canjes e historial. */

import { deleteRedemption, getRewards, grantReward, redeemPrize, setDelivered } from './admin-students-api.js';
import { createAttempt } from './admin-client.js';
import { ask, busy, el, longDay, plural } from './admin-ui.js';
import { mexicoDay } from './srs.js';
import { field, loader, onSubmit, select } from './admin-forms.js';

const KINDS = { points: 'Puntos', stars: 'Estrellas', perfects: 'Perfects' };
const UNITS = { points: ['punto', 'puntos'], stars: ['estrella', 'estrellas'], perfects: ['Perfect', 'Perfects'] };
const ORIGINS = { app: 'App', class: 'Clase', adjustment: 'Ajuste' };
const MILESTONES = { habit: '3 días activos', constancy: 'constancia' };
const HISTORY_STEP = 15;
const PRIZE_STARS = 10;
/** Entregadas que se siguen viendo, por si hay que deshacer. */
const RECENT_DELIVERED = 3;

const signed = (amount, kind) => `${amount > 0 ? '+' : '−'}${plural(Math.abs(amount), ...UNITS[kind])}`;

const dateInput = () => el('input', { type: 'date', value: mexicoDay(), max: mexicoDay(), required: true });
/** '' si sirve. */
const dateProblem = (input) => (!input.value ? 'Falta la fecha.' : input.value > mexicoDay() ? 'La fecha no puede ser futura.' : '');

export function rewardsSection(body, say, student, changed) {
    const figures = el('dl', { class: 'figures' });
    const pending = el('ul', { class: 'lines' });
    const redemptions = el('ul', { class: 'lines' });
    const history = el('div', {});
    const notice = el('p', { class: 'notice', hidden: true });
    const attempt = createAttempt();
    let limit = HISTORY_STEP;
    let card = { on_card: 0, pending_delivery: 0 };
    let refresh = () => {};
    const done = async (message) => {
        await Promise.all([refresh(), changed()]);
        say(message);
    };

    /* ---------- Otorgar o corregir ---------- */

    const kind = select(KINDS, {}, 'stars');
    const origin = select({ class: 'Clase', adjustment: 'Ajuste' }, {}, 'class');
    const amount = el('input', { type: 'number', step: 1, value: 1, required: true });
    const grantDate = dateInput();
    const note = el('input', { type: 'text', maxlength: 500, autocomplete: 'off' });
    const grant = el('form', { class: 'form', novalidate: true },
        field('Tipo', kind),
        field('Origen', origin, { hint: 'Solo un ajuste puede restar.' }),
        field('Cantidad', amount),
        field('Fecha', grantDate),
        field('Nota privada', note, { hint: 'Opcional. El alumno no la ve.', wide: true }),
        el('div', { class: 'form-actions' },
            el('button', { type: 'submit', class: 'btn btn-solid' }, 'Otorgar'),
            el('button', {
                type: 'button', class: 'btn btn-quiet',
                onclick: () => {
                    kind.value = 'stars';
                    origin.value = 'adjustment';
                    note.value = 'saldo inicial';
                    amount.value = '';
                    amount.focus();
                    say('Escribe cuántas estrellas tiene ya en papel y pulsa «Otorgar».');
                },
            }, 'Saldo inicial de estrellas')));
    onSubmit(grant, say, async () => {
        const value = Number(amount.value);
        if (!amount.value || !Number.isInteger(value) || value === 0 || Math.abs(value) > 10000) {
            amount.focus();
            return say('La cantidad es un número entero distinto de 0.', true);
        }
        if (value < 0 && origin.value === 'class') return say('En clase solo se suma. Para restar, elige «Ajuste».', true);
        if (dateProblem(grantDate)) return say(dateProblem(grantDate), true);
        const data = { kind: kind.value, amount: value, origin: origin.value, note: note.value.trim(), date: grantDate.value };
        const total = await grantReward(attempt.id({ grant: data }), student.id, data);
        attempt.done();
        amount.value = '1';
        note.value = '';
        await done(`${signed(value, data.kind)}. Ahora tiene ${plural(total, ...UNITS[data.kind])} en total.`);
    });

    /* ---------- Canjear ---------- */

    const spent = el('input', { type: 'number', min: 1, step: 1, value: PRIZE_STARS, required: true });
    const prize = el('input', { type: 'text', maxlength: 80, autocomplete: 'off', required: true });
    const redeemDate = dateInput();
    const redeem = el('form', { class: 'form', novalidate: true },
        field('Estrellas', spent), field('Fecha', redeemDate), field('Premio', prize, { wide: true }),
        el('div', { class: 'form-actions' }, el('button', { type: 'submit', class: 'btn btn-solid' }, 'Canjear')));
    onSubmit(redeem, say, async () => {
        const stars = Number(spent.value);
        if (!Number.isInteger(stars) || stars < 1) return say('Las estrellas son un número entero de 1 en adelante.', true);
        if (!prize.value.trim()) {
            prize.focus();
            return say('Escribe qué premio se lleva.', true);
        }
        if (dateProblem(redeemDate)) return say(dateProblem(redeemDate), true);
        if (stars > card.on_card) {
            const owed = card.pending_delivery ? ` Antes marca como entregadas las ${card.pending_delivery} pendientes.` : '';
            return say(`En la tarjetita hay ${plural(Math.max(0, card.on_card), 'estrella')}: no alcanza.${owed}`, true);
        }
        const data = { prize: prize.value.trim(), stars, date: redeemDate.value };
        const left = await redeemPrize(attempt.id({ redeem: data }), student.id, data);
        attempt.done();
        prize.value = '';
        spent.value = PRIZE_STARS;
        await done(`Canje anotado. Le quedan ${plural(left, 'estrella')} en la tarjetita.`);
    });

    /* ---------- Listas ---------- */

    const line = (main, extra, button) => el('li', {}, el('span', { class: 'line-main' }, main), el('span', { class: 'line-extra' }, extra), button);

    function starLine(star) {
        const key = `${star.week_start}-${star.milestone}`;
        const delivered = Boolean(star.delivered_at);
        const button = el('button', { type: 'button', class: `btn ${delivered ? 'btn-quiet' : 'btn-solid'}`, 'data-key': key,
            'aria-label': `${delivered ? 'Deshacer la entrega' : 'Marcar entregada'}, semana del ${longDay(star.week_start)}, ${MILESTONES[star.milestone]}` },
        delivered ? 'Deshacer' : 'Marcar entregada');
        button.addEventListener('click', () => busy(button, say, async () => {
            if (delivered && card.on_card < 1) return say('Esa estrella ya se canjeó. Borra primero el canje si fue un error.', true);
            await setDelivered(student.id, star, !delivered);
            await done(delivered ? 'Vuelve a estar por entregar.' : 'Entregada: ya cuenta en su tarjetita.');
        }));
        return line(`Semana del ${longDay(star.week_start)}`,
            delivered ? `entregada el ${longDay(mexicoDay(new Date(star.delivered_at)))}` : MILESTONES[star.milestone], button);
    }

    function redemptionLine(row) {
        const button = el('button', { type: 'button', class: 'btn btn-quiet', 'aria-label': `Borrar el canje de ${row.prize}` }, 'Borrar');
        button.addEventListener('click', () => busy(button, say, async () => {
            if (!await ask({
                title: `Borrar el canje de «${row.prize}»`,
                body: `Vuelven ${plural(row.stars_spent, 'estrella')} a su tarjetita.`,
                ok: 'Borrar canje',
                danger: true,
            })) return;
            await deleteRedemption(row.id);
            await done('Canje borrado. Las estrellas volvieron a la tarjetita.');
        }));
        return line(row.prize, `${plural(row.stars_spent, 'estrella')}, ${longDay(row.redeemed_on)}`, button);
    }

    function paintHistory({ history: rows, hasMore }) {
        if (!rows.length) return history.replaceChildren(el('p', { class: 'auto-note' }, 'Todavía no hay movimientos.'));
        history.replaceChildren(
            el('table', { class: 'grid history' },
                el('thead', {}, el('tr', {}, ...['Fecha', 'Premio', 'Origen', 'Nota privada'].map((name) => el('th', { scope: 'col' }, name)))),
                el('tbody', {}, ...rows.map((row) => el('tr', {},
                    el('td', {}, longDay(row.awarded_on)),
                    el('td', { class: row.amount < 0 ? 'is-negative' : '' }, signed(row.amount, row.kind)),
                    el('td', {}, ORIGINS[row.origin]),
                    el('td', { class: 'history-note' }, row.note))))),
            ...(hasMore ? [el('button', {
                type: 'button', class: 'btn btn-quiet', 'data-key': 'more',
                onclick: (event) => {
                    limit += HISTORY_STEP;
                    busy(event.currentTarget, say, refresh);
                },
            }, 'Ver más')] : []));
    }

    body.append(
        figures,
        el('h4', {}, 'Estrellas de la app'), pending,
        el('h4', {}, 'Otorgar o corregir'), grant,
        el('h4', {}, 'Canjear un premio'), notice, redeem, redemptions,
        el('h4', {}, 'Historial'), history);

    refresh = loader(body, () => getRewards(student.id, limit), (data) => {
        const { totals } = data;
        card = data.card;
        figures.replaceChildren(...[
            ['Disponibles', Math.max(0, card.on_card), 'is-main'], ['Por entregar', card.pending_delivery], ['Canjeadas', card.spent],
            ['Estrellas históricas', totals.stars], ['Perfects de la app', totals.app_perfects], ['Perfects de clase', totals.manual_perfects],
            ['Puntos totales', totals.points],
        ].map(([name, value, main]) => el('div', { class: main ?? '' }, el('dt', {}, name), el('dd', {}, String(value)))));

        const owed = data.stars.filter((star) => !star.delivered_at);
        const delivered = data.stars.filter((star) => star.delivered_at)
            .sort((a, b) => b.delivered_at.localeCompare(a.delivered_at)).slice(0, RECENT_DELIVERED);
        pending.replaceChildren(...owed.map(starLine), ...delivered.map(starLine));
        if (!owed.length) pending.prepend(el('li', { class: 'auto-note' }, 'No le debes estrellas.'));

        notice.hidden = !card.pending_delivery;
        notice.textContent = `Tiene ${plural(card.pending_delivery, 'estrella')} por entregar que todavía no ${card.pending_delivery === 1 ? 'cuenta' : 'cuentan'} para canjear. ${card.pending_delivery === 1 ? 'Pégala y márcala como entregada' : 'Pégalas y márcalas como entregadas'} antes.`;
        redemptions.replaceChildren(...data.redemptions.map(redemptionLine));
        paintHistory(data);
    });
    return refresh;
}
