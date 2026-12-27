/* «Mis tarjetas»: la tarjeta física de estrellas y los paquetes de 8 clases. Solo lectura. */

import { requireStudentSession } from './auth.js';
import { getCardsPage } from './student-api.js';
import { loadPage } from './load-state.js';
import { mexicoDay } from './srs.js';
import { redemptionGain, redemptionState } from './stardust.js';

const $ = (selector) => document.querySelector(selector);

const STAR_SLOTS = 10;
const CLASS_SLOTS = 8;
const RECENT_REDEMPTIONS = 5;
const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function create(tag, className = '', text = '') {
    const element = document.createElement(tag);
    if (className) element.className = className;
    element.textContent = text;
    return element;
}

/* ---------- Fechas («2026-12-23» es un día, no un instante) ---------- */

const LONG = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const SHORT = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', timeZone: 'UTC' });

function dateOf(day, format = LONG) {
    const element = create('time', '', format.format(new Date(`${day}T00:00:00Z`)).replace('.', ''));
    element.dateTime = day;
    return element;
}

/* ---------- Estrellas ---------- */

function renderStars({ earned, pending_delivery: pending, spent, on_card: available }) {
    const onCard = Math.max(0, available);
    const full = Math.floor(onCard / STAR_SLOTS);
    const extra = onCard % STAR_SLOTS;
    const filled = full ? STAR_SLOTS : extra;

    $('#star-card').classList.toggle('is-full', full > 0);
    $('#star-lead').textContent = full ? '¡Lista para canjear!' : `${filled} de ${STAR_SLOTS} estrellas`;
    let note = `Te ${STAR_SLOTS - filled === 1 ? 'falta' : 'faltan'} ${STAR_SLOTS - filled} para canjear un premio.`;
    if (full) {
        const spare = extra ? ` y ${count(extra, 'estrella', 'estrellas')} en la siguiente` : '';
        note = `Tienes ${count(full, 'tarjeta completa', 'tarjetas completas')}${spare}. Elige: Polvo Estelar para la Tienda o un premio en clase.`;
    }
    $('#star-note').textContent = note;
    $('#star-shop').hidden = !full;

    const slots = $('#star-slots');
    slots.setAttribute('aria-label', `${filled} de ${STAR_SLOTS} casillas con estrella`);
    slots.replaceChildren(...Array.from({ length: STAR_SLOTS }, (_, i) => {
        if (i >= filled) return create('span', 'star-slot', String(i + 1));
        const slot = create('span', 'star-slot is-filled');
        const star = new Image(512, 512);
        star.src = './assets/icons/star.webp';
        star.alt = '';
        slot.append(star);
        return slot;
    }));

    $('#stars-available').textContent = onCard;
    $('#stars-pending').textContent = pending;
    $('#stars-spent').textContent = spent;
    $('#stars-earned').textContent = earned;
}

/** Los premios que anotó el profe y las tarjetas canjeadas en la Tienda, de reciente a antiguo. */
function renderRedemptions(redemptions, blocks) {
    const all = [
        ...redemptions.map((row) => ({ ...row, day: row.redeemed_on })),
        ...blocks.map((row) => ({
            ...row,
            day: mexicoDay(new Date(row.created_at)),
            prize: `Tarjeta #${row.block_number}: ${redemptionGain(row)}`,
            state: redemptionState(row),
        })),
    ].sort((a, b) => b.day.localeCompare(a.day));
    const rows = all.map(({ prize, stars_spent: stars, day, state }) => {
        const row = create('li');
        row.append(
            create('span', 'redemption-prize', prize),
            create('span', 'redemption-cost', count(stars, 'estrella', 'estrellas')),
            dateOf(day),
        );
        if (state) row.append(create('span', 'redemption-state', state));
        return row;
    });
    $('#no-redemptions').hidden = rows.length > 0;
    $('#redemptions').replaceChildren(...rows.slice(0, RECENT_REDEMPTIONS));
    $('#old-redemptions').replaceChildren(...rows.slice(RECENT_REDEMPTIONS));
    $('#more-redemptions').hidden = rows.length <= RECENT_REDEMPTIONS;
}

/* ---------- Paquetes de clases ---------- */

const STATUS = { activa: 'Activa', agotada: 'Agotada', vencida: 'Vencida' };

function packTitle({ status, remaining }) {
    if (status === 'activa') return `${remaining === 1 ? 'Queda' : 'Quedan'} ${count(remaining, 'clase', 'clases')}`;
    if (status === 'agotada') return 'Usaste las 8 clases';
    return `${remaining === 1 ? 'Quedó' : 'Quedaron'} ${count(remaining, 'clase', 'clases')} sin usar`;
}

function renderSlot(number, stamp) {
    const slot = create('li', stamp ? 'class-slot is-stamped' : 'class-slot');
    const seal = create('span', 'class-seal');
    const spoken = create('span', 'sr-only', `Clase ${number}: ${stamp ? 'sellada' : 'libre'} `);
    if (stamp) {
        seal.innerHTML = CHECK;
        slot.append(spoken, seal);
        if (stamp.attended_on) slot.append(dateOf(stamp.attended_on, SHORT));
    } else {
        seal.textContent = number;
        seal.setAttribute('aria-hidden', 'true');
        slot.append(spoken, seal);
    }
    return slot;
}

function renderPack(pack) {
    const article = create('article', `pack is-${pack.status}`);
    const head = create('div', 'pack-head');
    head.append(create('h3', '', packTitle(pack)), create('span', 'pack-status', STATUS[pack.status] ?? pack.status));

    const dates = create('dl', 'pack-dates');
    for (const [label, day] of [['Inicio', pack.starts_on], [pack.expires_on < mexicoDay() ? 'Venció' : 'Vence', pack.expires_on]]) {
        const row = create('div');
        const value = create('dd');
        value.append(dateOf(day));
        row.append(create('dt', '', label), value);
        dates.append(row);
    }

    const slots = create('ol', 'class-slots');
    slots.setAttribute('aria-label', `Clases tomadas: ${pack.used} de ${CLASS_SLOTS}`);
    slots.append(...Array.from({ length: CLASS_SLOTS }, (_, i) => (
        renderSlot(i + 1, pack.stamps.find((stamp) => stamp.slot === i + 1))
    )));
    article.append(head, dates, slots);

    const noted = pack.stamps.filter((stamp) => stamp.note);
    if (noted.length) {
        const notes = create('ul', 'pack-notes');
        notes.setAttribute('aria-label', 'Notas del profe');
        notes.append(...noted.map((stamp) => {
            const row = create('li');
            row.append(create('b', '', `Clase ${stamp.slot}: `), stamp.note);
            return row;
        }));
        article.append(notes);
    }
    return article;
}

function renderPacks(packs) {
    const active = packs.filter((pack) => pack.status === 'activa');
    const past = packs.filter((pack) => pack.status !== 'activa');
    $('#no-packs').hidden = active.length > 0;
    $('#no-packs').textContent = past.length
        ? 'Ahora no tienes un paquete activo.'
        : 'Todavía no tienes ningún paquete. Cuando el profe registre el tuyo, aquí verás tus clases y hasta cuándo sirven.';
    $('#active-packs').replaceChildren(...active.map(renderPack));
    $('#past-packs').replaceChildren(...past.map(renderPack));
    $('#past').hidden = past.length === 0;
}

async function load() {
    await requireStudentSession();
    const { starCard, redemptions, blocks, packs } = await getCardsPage();
    renderStars(starCard);
    renderRedemptions(redemptions, blocks);
    renderPacks(packs);
}

window.addEventListener('pageshow', (event) => { if (event.persisted) location.reload(); });

loadPage($('#cards'), load);
