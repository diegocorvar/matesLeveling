/*
 * «Tienda»: las tarjetas de 10 estrellas, el Polvo Estelar y lo que se compra con él. Aquí solo se pinta y se
 * pide: los saldos, los precios y lo que se entrega los decide el servidor (get_shop() y sus vecinas).
 *
 * Cada artículo son dos botones hermanos: el de arriba explica qué es y el del precio compra. Comprar siempre pide
 * confirmar en una ventana, y un cofre comprado se abre en ese momento con el diálogo de las celebraciones.
 */

import { requireStudentSession } from './auth.js';
import { acknowledgeCelebrations, buyShopItem, getBestiary, getShop, openChest, redeemStarBlock } from './student-api.js';
import { act, glance, toast } from './actions.js';
import { loadPage } from './load-state.js';
import { ESSENCE_ICON, chestSprite, guaranteedIn } from './bestiary.js';
import { STARDUST_ICON, affordable, buyLabel, essenceNote, oddsPhrase, redemptionGain, redemptionState, starBlocks } from './stardust.js';
import { VOICE_FOLDERS, celebrate, shakeOf } from './celebrations.js';
import { showOdds } from './odds.js';
import { uuid } from './outbox.js';
import { sound } from './audio.js';

const $ = (selector) => document.querySelector(selector);

/** Lo que devolvió get_shop(). */
let shop = null;
/** La opción de la tarjeta de estrellas que se está por confirmar: 'stardust' o 'physical_reward'. */
let asking = null;
/** Lo que devolvió get_bestiary(), para las probabilidades y el seguro. Se pide al cargar y tras abrir un cofre. */
let book = null;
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

/* ---------- Ventanas ---------- */

/**
 * Una ventana con ese título y contenido. actions: sus botones, abajo. Lleva su propio aviso, porque lo de atrás no
 * se lee mientras está abierta. Al cerrarse devuelve el foco a «back».
 */
function openWindow({ title, className = '', content, actions, back }) {
    const dialog = create('dialog', `profile-dialog shop-dialog ${className}`);
    dialog.setAttribute('aria-labelledby', 'shop-dialog-title');
    dialog.setAttribute('aria-modal', 'true');
    const heading = create('h2', '', title);
    heading.id = 'shop-dialog-title';
    const row = create('div', 'dialog-actions');
    row.append(...actions);
    const notice = create('p', 'toast');
    notice.setAttribute('role', 'status');
    notice.setAttribute('aria-live', 'polite');
    dialog.append(...content(heading), row, notice);
    // mientras se cobra no se cierra: la respuesta dice si ya es suyo
    const busy = () => Boolean(dialog.querySelector('[aria-disabled=true]'));
    dialog.addEventListener('cancel', (event) => { if (busy()) event.preventDefault(); });
    dialog.addEventListener('click', ({ target }) => {
        // fuera del contenido, el clic llega al propio diálogo
        if ((target === dialog || target.closest('[data-close]')) && !busy()) dialog.close();
    });
    dialog.addEventListener('close', () => {
        dialog.remove();
        // la que se abrió enseguida ya tiene el foco
        if (!document.querySelector('dialog[open]')) $(back)?.focus();
    });
    document.body.append(dialog);
    dialog.showModal();
    return dialog;
}

function closeButton(text) {
    const element = button('button-secondary', text, () => {});
    element.dataset.close = '';
    return element;
}

/* ---------- Artículos ---------- */

const buyId = (item) => `buy-${item.key}`;
const tierOf = (item) => (item.kind === 'chest' ? `tier-${item.chest_type}` : 'tier-essence');

/** El dibujo del artículo: el cofre cerrado, o el cristal, más grande cuanta más esencia trae. */
function artOf(item) {
    const art = create('span', 'item-art');
    art.innerHTML = item.kind === 'chest' ? chestSprite(item.chest_type) : ESSENCE_ICON;
    if (item.kind === 'essence') art.dataset.pile = shop.items.filter((one) => one.kind === 'essence' && one.essence_amount <= item.essence_amount).length;
    return art;
}

/** Solo el icono y el precio. Sin saldo se ve apagado pero responde: al tocarlo dice cuánto falta. */
function priceButton(item, onClick) {
    const { ok } = affordable(item.price_stardust, shop.stardust_balance);
    const element = button(`price-button${ok ? '' : ' is-short'}`, '', onClick);
    element.innerHTML = STARDUST_ICON;
    element.append(create('span', '', item.price_stardust));
    element.setAttribute('aria-label', buyLabel(item, shop.stardust_balance));
    return element;
}

const stillMotion = matchMedia('(prefers-reduced-motion: reduce)');

/** Al tocar un precio: la confirmación, o cuánto falta. */
function wantToBuy(item, element) {
    const { ok, label } = affordable(item.price_stardust, shop.stardust_balance);
    if (ok) {
        element.closest('dialog')?.close();
        confirmPurchase(item);
        return;
    }
    glance(label);
    if (!stillMotion.matches) element.animate({ translate: ['0', '-3px', '3px', '-2px', '0'] }, { duration: 220 });
}

function itemTile(item) {
    const tile = create('li', `item ${tierOf(item)}`);
    const face = button('item-face', '', (event) => (item.kind === 'chest' ? showChest(item, event) : showEssence(item)));
    face.id = `info-${item.key}`;
    face.setAttribute('aria-haspopup', 'dialog');
    face.setAttribute('aria-label', `Ver detalles de ${item.title}`);
    face.append(create('span', 'item-name', item.title), artOf(item));
    const go = priceButton(item, () => wantToBuy(item, go));
    go.id = buyId(item);
    tile.append(face, go);
    return tile;
}

/* ---------- Qué trae cada uno ---------- */

const loadBook = async () => { book ??= await getBestiary(); return book; };

/** La información de un artículo, con su propio botón de compra. */
function showItem(item, ...details) {
    const go = priceButton(item, () => wantToBuy(item, go));
    openWindow({
        title: item.title,
        className: tierOf(item),
        content: (heading) => [artOf(item), heading, ...details],
        actions: [closeButton('Cerrar'), go],
        back: `#info-${item.key}`,
    });
}

const showChest = (item, { currentTarget }) => act(currentTarget, async () => {
    const { odds, rarities, ...rules } = await loadBook();
    const { weights } = odds.find((chest) => chest.key === item.chest_type);
    const list = create('ul', 'odds-list');
    list.setAttribute('aria-label', 'Probabilidad de cada rareza');
    list.append(...rarities.map(({ key, name }) => {
        const row = create('li', `rarity-${key}${weights[key] ? '' : ' is-never'}`);
        const bar = create('i');
        bar.style.setProperty('--part', weights[key] / 100);
        row.append(create('span', '', `${name}: `), bar, create('b', '', `${weights[key]} %`));
        return row;
    }));
    const { epic, mythic } = guaranteedIn(rules);
    showItem(item, create('p', 'item-phrase', oddsPhrase(weights)), list,
        create('p', 'shop-note', `Con el seguro, épica garantizada en ${epic} ${epic === 1 ? 'cofre' : 'cofres'} y mítica en ${mythic}.`));
});

function showEssence(item) {
    const note = essenceNote(item);
    showItem(item, create('p', 'item-phrase', '1 de Esencia = 1 XP en el Bestiario'), ...(note ? [create('p', 'item-note', note)] : []));
}

/* ---------- Comprar ---------- */

function confirmPurchase(item) {
    const { left } = affordable(item.price_stardust, shop.stardust_balance);
    const yes = button('button-save', 'Confirmar compra', () => buy(item, yes, dialog));
    yes.id = 'buy-yes';
    const bill = create('p', 'bill');
    bill.innerHTML = STARDUST_ICON;
    bill.append(create('b', '', `−${item.price_stardust}`), ' Polvo Estelar');
    const after = create('p', 'shop-note');
    after.innerHTML = `Tu saldo: <b>${shop.stardust_balance}</b><span aria-hidden="true"> → </span><span class="sr-only"> pasa a </span><b>${left}</b>`;
    const dialog = openWindow({
        title: item.title,
        className: `is-confirm ${tierOf(item)}`,
        content: (heading) => [artOf(item), heading, bill, after],
        actions: [closeButton('Cancelar'), yes],
        back: `#${buyId(item)}`,
    });
    // el foco queda en «Cancelar»: un Enter mantenido no compra
    if (item.kind === 'chest') sound.prepare(shakeOf({ icon_key: item.chest_type }));
}

async function buy(item, yes, dialog) {
    let purchase = null;
    await act(yes, async () => {
        if (!attempts.has(item.key)) attempts.set(item.key, uuid());
        purchase = await buyShopItem(item.key, attempts.get(item.key));
        attempts.delete(item.key);
    }, async (problem) => {
        // sin internet la ventana espera: repetir usa el mismo id y no cobra dos veces
        if (problem.kind === 'network') return;
        attempts.delete(item.key);
        dialog.close();
        toast(problem.message, true);
        await afterRefusal(problem);
    });
    if (!purchase) return;
    // los dos saldos cambian ya; lo demás no se movió
    Object.assign(shop, { stardust_balance: purchase.stardust_balance, essence_balance: purchase.essence_balance });
    render();
    dialog.close();
    if (purchase.chest_id) await openBought(item, purchase);
    else toast(`+${purchase.essence_granted} de Esencia`);
}

/** El cofre recién comprado, cerrado y listo para tocarlo. Si se corta la conexión, sigue suyo y avisa en el inicio. */
const openBought = (item, { chest_id: id, chest_type: type }) => act($(`#${buyId(item)}`), async () => {
    const refs = await celebrate([{
        kind: 'chest', source: 'shop', amount: 1, title: item.title, icon_key: type, refs: [`chest:${id}`],
    }], { openChest, committed: true });
    book = null;
    if (refs.length) await acknowledgeCelebrations(refs);
    await refresh();
    $(`#${buyId(item)}`)?.focus();
});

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
    $('#chest-grid').replaceChildren(...of('chest').map(itemTile));
    $('#essence-grid').replaceChildren(...of('essence').map(itemTile));
}

$('#odds-open').addEventListener('click', ({ currentTarget }) => act(currentTarget, async () => showOdds(await loadBook())));

async function load() {
    $('#stardust-icon').innerHTML = STARDUST_ICON;
    sound.init(VOICE_FOLDERS);
    await requireStudentSession();
    await refresh();
    // con algo por hacer en clase, la lista se ve sin buscarla
    $('#redeemed').open = shop.redemptions.some((row) => row.status === 'pending');
    // para que la información de un cofre salga al momento; si falla, se vuelve a pedir al tocarlo
    loadBook().catch((error) => console.warn(error));
}

window.addEventListener('pageshow', (event) => { if (event.persisted) location.reload(); });

loadPage($('#shop'), load);
