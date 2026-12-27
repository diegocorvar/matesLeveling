/*
 * «Tienda»: las tarjetas de 10 estrellas, el Polvo Estelar y lo que se compra con él. Aquí solo se pinta y se
 * pide: los saldos, los precios y lo que se entrega los decide el servidor (get_shop() y sus vecinas). Toda
 * acción que gasta pide confirmar en el mismo lugar, sin ventanas.
 */

import { requireStudentSession } from './auth.js';
import { acknowledgeCelebrations, buyShopItem, getBestiary, getShop, openChest, redeemStarBlock } from './student-api.js';
import { act, toast } from './actions.js';
import { loadPage } from './load-state.js';
import { ESSENCE_ICON, chestSprite } from './bestiary.js';
import { STARDUST_ICON, affordable, redemptionGain, redemptionState, starBlocks } from './stardust.js';
import { VOICE_FOLDERS, celebrate, shakeOf } from './celebrations.js';
import { showOdds } from './odds.js';
import { uuid } from './outbox.js';
import { sound } from './audio.js';

const $ = (selector) => document.querySelector(selector);

/** Lo que devolvió get_shop(). */
let shop = null;
/** Lo que se está por confirmar: una opción de la tarjeta ('stardust', 'physical_reward') o la llave de un artículo. */
let asking = null;
/** El cofre recién comprado, mientras decide si lo abre: { item_key, chest_id, chest_type }. */
let bought = null;
/** Un id por intento de compra: si se corta la conexión, repetir usa el mismo y no se cobra dos veces. */
const attempts = new Map();

function create(tag, className = '', text = '') {
    const element = document.createElement(tag);
    if (className) element.className = className;
    element.textContent = text;
    return element;
}

function button(className, text, onClick) {
    const element = create('button', className, text);
    element.type = 'button';
    element.addEventListener('click', onClick);
    return element;
}

const stars = (n) => `${n} ${n === 1 ? 'estrella' : 'estrellas'}`;

/** Vuelve a pedirlo todo y lo pinta. */
async function refresh() {
    shop = await getShop();
    render();
}

/** Si el servidor dijo que no, lo que hay en pantalla ya es viejo. Sin internet se queda igual, para repetir. */
const afterRefusal = async (problem) => {
    if (problem.kind === 'network') return;
    asking = null;
    await refresh().catch((error) => console.warn(error));
};

/* ---------- Tus estrellas ---------- */

const CHOICES = {
    stardust: {
        label: () => `Convertir en ${dustPerCard()} Polvo Estelar`,
        question: (n) => `¿Convertir la tarjeta #${n} en ${dustPerCard()} de Polvo Estelar?`,
        detail: (n) => `Al convertirla, esta tarjeta física #${n} ya no vale por premio en clase.`,
        confirm: 'Sí, convertir',
        done: (row) => `+${row.stardust_granted} de Polvo Estelar. Tu profe tachará la tarjeta #${row.block_number}.`,
    },
    physical_reward: {
        label: () => 'Pedir premio real',
        question: (n) => `¿Pedir el premio real de la tarjeta #${n}?`,
        detail: () => 'Tu profesor verá tu solicitud para entregarte el premio en clase.',
        confirm: 'Sí, pedirlo',
        done: (row) => `Listo: pediste el premio de la tarjeta #${row.block_number}. Te lo dan en clase.`,
    },
};
const dustPerCard = () => shop.star_block_size * shop.stardust_per_star;

function ask(what, focus) {
    asking = what;
    bought = null;
    render();
    $(focus)?.focus();
}

function redeem(choice, { currentTarget }) {
    return act(currentTarget, async () => {
        const row = await redeemStarBlock(choice, shop.next_block_number);
        asking = null;
        await refresh();
        // a la vista lo que falta en clase
        $('#redeemed').open = true;
        toast(CHOICES[choice].done(row));
        ($('#ready button') ?? $('#shop-title')).focus();
    }, afterRefusal);
}

/** La tarjeta completa: las dos opciones, o la pregunta de la que tocó. */
function renderReady() {
    const box = $('#ready');
    box.hidden = !shop.ready_blocks;
    if (!shop.ready_blocks) {
        box.replaceChildren();
        return;
    }
    const n = shop.next_block_number;
    const size = shop.star_block_size;
    const choice = CHOICES[asking];
    const parts = [create('h3', '', `¡Juntaste ${size} estrellas! (Tarjeta #${n})`)];
    if (choice) {
        const actions = create('div', 'confirm-actions');
        const yes = button('button-save', choice.confirm, (event) => redeem(asking, event));
        yes.id = 'ready-yes';
        const from = `#choice-${asking}`;
        actions.append(button('button-secondary', 'Cancelar', () => ask(null, from)), yes);
        parts.push(create('p', 'confirm-question', choice.question(n)), create('p', 'shop-note', choice.detail(n)), actions);
    } else {
        if (shop.ready_blocks > 1) parts.push(create('p', 'shop-note', `Tienes ${shop.ready_blocks} tarjetas completas. Se canjean de una en una.`));
        const options = create('div', 'choices');
        options.append(...Object.entries(CHOICES).map(([key, { label }]) => {
            const option = button('choice', '', () => ask(key, '#ready-yes'));
            option.id = `choice-${key}`;
            option.innerHTML = key === 'stardust' ? STARDUST_ICON : GIFT_ICON;
            option.append(create('span', '', label()));
            return option;
        }));
        parts.push(options);
    }
    box.replaceChildren(...parts);
}

const GIFT_ICON = '<svg class="gift-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'
    + '<path fill="#8f2f2f" d="M4 11h16v9.500a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1Z"/><path fill="#c94b45" d="M2.500 7h19v4.500h-19Z"/>'
    + '<path fill="#ffd45e" d="M10.500 7h3v14.500h-3Z"/>'
    + '<path fill="none" stroke="#ffd45e" stroke-width="2" stroke-linejoin="round" d="M12 6.800C9 7 6.800 6 7.200 4s3.800-1.800 4.800 2.800C13 2.200 16.400 2 16.800 4S15 7 12 6.800Z"/></svg>';

function renderStars() {
    renderReady();
    const { star_block_size: size, ready_blocks: ready, stars_in_current_block: filled } = shop;
    const { missing } = starBlocks(shop.available_stars, size);
    $('#growing-name').textContent = `Tarjeta #${shop.next_block_number + ready}`;
    $('#growing-count').textContent = `${filled} / ${size} estrellas`;
    const bar = $('#star-bar');
    bar.setAttribute('aria-valuemax', size);
    bar.setAttribute('aria-valuenow', filled);
    bar.setAttribute('aria-valuetext', `${filled} de ${size} estrellas`);
    bar.replaceChildren(...Array.from({ length: size }, (_, i) => create('i', i < filled ? 'is-filled' : '')));
    $('#growing-note').textContent = `Te ${missing === 1 ? 'falta' : 'faltan'} ${stars(missing)} para ${ready ? 'la siguiente' : `elegir entre ${dustPerCard()} de Polvo Estelar y un premio en clase`}.`;

    const { redemptions } = shop;
    $('#redeemed').hidden = !redemptions.length;
    $('#redeemed-title').textContent = `Tarjetas canjeadas (${redemptions[0]?.block_number ?? 0})`;
    $('#redeemed-list').replaceChildren(...redemptions.map((row) => {
        const item = create('li');
        item.append(
            create('b', '', `Tarjeta #${row.block_number}`),
            create('span', '', redemptionGain(row)),
            create('span', `redeemed-state is-${row.status}`, redemptionState(row)),
        );
        if (row.note) item.append(create('span', 'redeemed-note', `Nota del profe: ${row.note}`));
        return item;
    }));
}

/* ---------- Comprar ---------- */

const buyId = (item) => `buy-${item.key}`;

function price(item) {
    const element = create('p', 'price');
    element.innerHTML = `<span class="sr-only">Precio: </span>${STARDUST_ICON}`;
    element.append(create('b', '', item.price_stardust), create('span', 'sr-only', ' de Polvo Estelar'));
    return element;
}

function buy(item, { currentTarget }) {
    return act(currentTarget, async () => {
        if (!attempts.has(item.key)) attempts.set(item.key, uuid());
        const purchase = await buyShopItem(item.key, attempts.get(item.key));
        attempts.delete(item.key);
        asking = null;
        bought = purchase.chest_id ? purchase : null;
        if (bought) sound.prepare(shakeOf({ icon_key: bought.chest_type }));
        await refresh();
        if (bought) {
            // «¡Ya es tuyo!» está ahí mismo y se lee con el botón: un aviso abajo lo taparía
            toast('');
            $('#open-now').focus();
        } else {
            toast(`+${purchase.essence_granted} de Esencia. Ahora tienes ${purchase.essence_balance}.`);
            $(`#${buyId(item)}`)?.focus();
        }
    }, (problem) => {
        // con otro id si ya no es el mismo intento
        if (problem.kind !== 'network') attempts.delete(item.key);
        return afterRefusal(problem);
    });
}

/** Lo abre como en el Bestiario: tocándolo, con sus sonidos. */
function openNow(item, { currentTarget }) {
    return act(currentTarget, async () => {
        const chest = bought;
        const refs = await celebrate([{
            kind: 'chest', source: 'shop', amount: 1, title: item.title, icon_key: chest.chest_type, refs: [`chest:${chest.chest_id}`],
        }], { openChest });
        bought = null;
        if (refs.length) await acknowledgeCelebrations(refs);
        await refresh();
        $(`#${buyId(item)}`)?.focus();
    });
}

function later(item) {
    bought = null;
    render();
    toast('Tu cofre te espera en el Bestiario.');
    $(`#${buyId(item)}`)?.focus();
}

/** Lo que va bajo un artículo: su precio y «Comprar», la pregunta, o el cofre recién comprado. */
function purchase(item) {
    const area = create('div', 'purchase');
    if (bought?.item_key === item.key) {
        area.classList.add('is-bought');
        const open = button('button-save', 'Abrir ahora', (event) => openNow(item, event));
        open.id = 'open-now';
        open.setAttribute('aria-describedby', 'bought');
        const news = create('p', 'confirm-question', '¡Ya es tuyo!');
        news.id = 'bought';
        area.append(news, open, button('button-secondary', 'Dejar para después', () => later(item)));
    } else if (asking === item.key) {
        area.classList.add('is-asking');
        const yes = button('button-save', 'Sí, comprar', (event) => buy(item, event));
        yes.id = 'buy-yes';
        area.append(
            create('p', 'confirm-question', `¿Gastar ${item.price_stardust} de Polvo Estelar?`),
            yes,
            button('button-secondary', 'Cancelar', () => ask(null, `#${buyId(item)}`)),
        );
    } else {
        const { ok, label } = affordable(item.price_stardust, shop.stardust_balance);
        const go = button(ok ? 'button-save' : 'button-short', label, () => { if (ok) ask(item.key, '#buy-yes'); });
        go.id = buyId(item);
        go.append(create('span', 'sr-only', ok ? ` ${item.title}` : ` de Polvo Estelar para ${item.title}`));
        // sigue en el orden del teclado: así se puede leer cuánto falta
        if (!ok) go.setAttribute('aria-disabled', 'true');
        area.append(price(item), go);
    }
    return area;
}

function chestItem(item) {
    const row = create('li', 'chest-item');
    const stand = create('div', 'pedestal');
    stand.innerHTML = chestSprite(item.chest_type);
    row.append(stand, create('h3', '', item.title), create('p', 'shop-note', item.description), purchase(item));
    return row;
}

function essenceItem(item) {
    const row = create('li', 'essence-item');
    row.append(create('h3', '', item.title), create('p', 'shop-note', item.description), purchase(item));
    return row;
}

/* ---------- Pintado ---------- */

let shownDust = null;
/** El saldo de arriba. Al cambiar da un brinco para que se note, aunque la vista esté en otro lado. */
function renderBalance() {
    const { stardust_balance: balance, essence_balance: essence } = shop;
    $('#stardust').textContent = balance;
    if (shownDust !== null && shownDust !== balance) {
        const pill = $('#stardust-balance');
        pill.classList.remove('is-changed');
        void pill.offsetWidth; // reinicia la animación
        pill.classList.add('is-changed');
    }
    shownDust = balance;
    $('#essence-owned').innerHTML = `<span class="sr-only">Tienes </span>${ESSENCE_ICON}`;
    $('#essence-owned').append(` ${essence}`, create('span', 'sr-only', ' de Esencia'));
}

function render() {
    renderBalance();
    renderStars();
    const of = (kind) => shop.items.filter((item) => item.kind === kind);
    $('#chest-grid').replaceChildren(...of('chest').map(chestItem));
    $('#essence-list').replaceChildren(...of('essence').map(essenceItem));
}

// las probabilidades son las del Bestiario: se piden al verlas
$('#odds-open').addEventListener('click', ({ currentTarget }) => act(currentTarget, async () => showOdds(await getBestiary())));

async function load() {
    $('#stardust-icon').innerHTML = STARDUST_ICON;
    sound.init(VOICE_FOLDERS);
    await requireStudentSession();
    await refresh();
    // con algo por hacer en clase, la lista se ve sin buscarla
    $('#redeemed').open = shop.redemptions.some((row) => row.status === 'pending');
}

window.addEventListener('pageshow', (event) => { if (event.persisted) location.reload(); });

loadPage($('#shop'), load);
