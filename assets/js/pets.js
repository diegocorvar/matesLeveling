/*
 * «Bestiario»: el familiar equipado, los cofres por abrir y la colección. Aquí solo se pinta y se pide:
 * el sorteo, la esencia y las evoluciones las decide el servidor (get_bestiary() y sus vecinas).
 */

import { leaveIfSignedOut, requireStudentSession } from './auth.js';
import { acknowledgeCelebrations, equipPet, evolvePet, getBestiary, investEssence, openChest } from './student-api.js';
import { toApiError } from './supabase-client.js';
import { loadPage } from './load-state.js';
import {
    LAST_STAGE, PET_RARITIES, chestSprite, emptyCollection, experience, guaranteedIn, habitat, nextRarity, nextStage, petSprite, rankSpan, rarityLabel,
} from './bestiary.js';
import { MUTE_ICON, VOICE_FOLDERS, celebrate, soundsOf, withAchievements } from './celebrations.js';
import { unlockedDay } from './achievement-emblems.js';
import { cheer, initGestures, initPetMotion } from './pet-motion.js';
import { idleDelay } from './pet-gestures.js';
import { cryOf, sound } from './audio.js';

const $ = (selector) => document.querySelector(selector);
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** Lo que devolvió get_bestiary(). */
let book = null;
const filters = { rarity: 'all', state: 'all' };
/** Cuánta esencia se está por invertir, a la espera de confirmar. */
let investing = null;
/** Una acción a la vez: un doble toque no invierte ni evoluciona dos veces. */
let working = false;

const equipped = () => book.species.find((pet) => pet.is_equipped);
const stageName = (pet) => pet.stages[pet.stage - 1];

function create(tag, className = '', text = '') {
    const element = document.createElement(tag);
    if (className) element.className = className;
    element.textContent = text;
    return element;
}

/* ---------- Avisos ---------- */

let toastTimer = null;
function toast(message, failed = false) {
    clearTimeout(toastTimer);
    $('#toast').textContent = message;
    $('#toast').classList.toggle('is-error', failed);
    toastTimer = setTimeout(() => { $('#toast').textContent = ''; }, 6000);
}

/** Ejecuta una acción del servidor con el botón ocupado. Si falla, lo dice y no cambia nada. */
async function act(button, action) {
    if (working) return;
    working = true;
    button.setAttribute('aria-disabled', 'true');
    try {
        await action();
    } catch (error) {
        const problem = toApiError(error);
        await leaveIfSignedOut(problem);
        console.warn(error);
        toast(problem.message, true);
    } finally {
        working = false;
        button.removeAttribute('aria-disabled');
    }
}

/* ---------- Gritos ---------- */

/** Una criatura que se puede tocar: suena en esa etapa. */
function cryButton(pet, stage) {
    const button = create('button', 'pet-cry');
    button.type = 'button';
    button.dataset.stage = stage;
    button.setAttribute('aria-label', `Escuchar a ${pet.stages[stage - 1]}`);
    button.innerHTML = petSprite(pet.key, stage);
    return button;
}

function cry(button, key, stage) {
    sound.play(cryOf(key, stage));
    cheer(button.querySelector('.sprite'));
}

const mute = $('#pet-mute');
const renderMute = () => mute.setAttribute('aria-pressed', sound.muted);
mute.innerHTML = MUTE_ICON;
mute.addEventListener('click', () => {
    sound.muted = !sound.muted;
    renderMute();
});

/* ---------- Familiar equipado ---------- */

function renderCompanion() {
    const pet = equipped();
    const next = pet && nextStage(pet, book);
    $('#companion').classList.toggle('is-empty', !pet);
    $('#companion').className = `companion${pet ? ` rarity-${pet.rarity}` : ' is-empty'}`;
    if (pet) $('#companion-art').replaceChildren(cryButton(pet, pet.stage));
    else $('#companion-art').innerHTML = chestSprite(book.chests[0]?.chest_type ?? 'pergamino');
    $('#companion-name').textContent = pet ? stageName(pet) : 'Todavía no tienes familiar';
    $('#companion-stage').textContent = pet ? `${pet.name}, etapa ${pet.stage} de ${LAST_STAGE}` : '';

    $('#companion-bar').hidden = !next;
    if (next) {
        $('#companion-bar').setAttribute('aria-valuenow', Math.floor(next.progress * 100));
        $('#companion-bar').setAttribute('aria-valuetext', `${pet.xp} de ${next.goal} de experiencia`);
        $('#companion-bar').style.setProperty('--done', next.progress);
    }
    let hint = book.chests.length ? 'Abre tu cofre: el primero que salga te acompañará.' : 'Termina tu primera sesión para abrir un cofre.';
    if (next) hint = next.ready ? '¡Listo para evolucionar!' : `${pet.xp} / ${next.goal} XP. Tus puntos nuevos le dan experiencia.`;
    else if (pet) hint = 'Etapa máxima. Equipa otro familiar para aprovechar los puntos nuevos.';
    $('#companion-hint').textContent = hint;
    $('#companion-hint').classList.toggle('is-ready', Boolean(next?.ready));

    $('#companion-actions').hidden = !next;
    $('#evolve').hidden = !next?.ready;
    $('#invest-toggle').hidden = !next || next.ready;
    $('#go-study').hidden = Boolean(pet) || book.chests.length > 0;
    if (!next || next.ready) showInvest(false);
    else renderInvest();
    if (pet) sound.prepare(cryOf(pet.key, pet.stage));
    if (next?.ready) sound.prepare(...soundsOf({ kind: 'evolution', species_key: pet.key, stage: next.stage }));
}

$('#companion-art').addEventListener('click', ({ target }) => {
    const button = target.closest('.pet-cry');
    if (button) cry(button, equipped().key, equipped().stage);
});

function showInvest(open) {
    investing = null;
    $('#invest').hidden = !open;
    $('#invest-toggle').setAttribute('aria-expanded', open);
    if (open) renderInvest();
}

/** Las cantidades que hoy tienen sentido: 10, lo que falta para la etapa o todo lo que hay. */
function investOptions(missing) {
    const options = [];
    if (book.essence >= 10 && missing > 10) options.push(['+10', 10]);
    if (book.essence >= missing) options.push([`Completar etapa (+${missing})`, missing]);
    else if (book.essence > 0) options.push([`Toda (+${book.essence})`, book.essence]);
    return options;
}

function renderInvest() {
    const pet = equipped();
    if ($('#invest').hidden || !pet) return;
    $('#invest-text').textContent = book.essence
        ? `Tienes ${book.essence} de esencia. Cada una da 1 XP.`
        : 'Aún no tienes esencia. Sale de las criaturas repetidas.';
    $('#invest-options').replaceChildren(...investOptions(nextStage(pet, book).missing).map(([label, amount]) => {
        const button = create('button', 'button-secondary', label);
        button.type = 'button';
        button.dataset.amount = amount;
        button.setAttribute('aria-pressed', amount === investing);
        return button;
    }));
    $('#invest-confirm').hidden = investing === null;
    if (investing !== null) $('#invest-question').textContent = `¿Invertir ${investing} de esencia en ${stageName(pet)}?`;
}

$('#invest-toggle').addEventListener('click', () => showInvest($('#invest').hidden));
$('#invest-options').addEventListener('click', ({ target }) => {
    const button = target.closest('[data-amount]');
    if (!button) return;
    investing = Number(button.dataset.amount);
    renderInvest();
    $('#invest-go').focus();
});
$('#invest-cancel').addEventListener('click', () => {
    investing = null;
    renderInvest();
    $('#invest-toggle').focus();
});
$('#invest-go').addEventListener('click', ({ currentTarget }) => act(currentTarget, async () => {
    const pet = equipped();
    const { invested, xp, essence_balance: essence } = await investEssence(pet.key, investing);
    pet.xp = xp;
    book.essence = essence;
    investing = null;
    render();
    toast(`${stageName(pet)} ganó ${invested} XP.`);
    ($('#evolve').hidden ? $('#invest-toggle') : $('#evolve')).focus();
}));

$('#evolve').addEventListener('click', ({ currentTarget }) => act(currentTarget, async () => {
    const pet = equipped();
    const { stage, stage_name: title, new_achievements: unlocked } = await evolvePet(pet.key);
    const evolution = { kind: 'evolution', species_key: pet.key, rarity: pet.rarity, stage, title, refs: [] };
    await present(withAchievements([evolution], unlocked));
}));

/* ---------- Cofres, esencia y probabilidades ---------- */

/** Celebra, da por visto y vuelve a pedirlo todo. */
async function present(events) {
    const refs = await celebrate(events, { openChest });
    if (refs.length) await acknowledgeCelebrations(refs);
    renderMute();
    await refresh();
    $('#pets-title').focus();
}

function renderChests() {
    const [first] = book.chests;
    $('#chests').hidden = !first;
    if (!first) return;
    $('#chests-art').innerHTML = chestSprite(first.chest_type);
    $('#chests-title').textContent = count(book.chests.length, 'cofre por abrir', 'cofres por abrir');
    $('#chests-next').textContent = first.name;
}

$('#chests-open').addEventListener('click', ({ currentTarget }) => act(currentTarget, () => present(book.chests.map((chest) => ({
    kind: 'chest', source: chest.source, amount: 1, title: chest.name, icon_key: chest.chest_type, refs: [`chest:${chest.id}`],
})))));

function renderVault() {
    const { epic, mythic } = guaranteedIn(book);
    $('#essence').textContent = book.essence;
    $('#pity').textContent = `Épica garantizada en ${count(epic, 'cofre', 'cofres')}, mítica en ${mythic}.`;
}

function renderOdds() {
    const { odds, rarities, pity_epic_threshold: epic, pity_mythic_threshold: mythic } = book;
    const heading = (text, scope, className = '') => {
        const cell = create('th', className, text);
        cell.scope = scope;
        return cell;
    };
    $('#odds-head').replaceChildren(heading('Cofre', 'col'), ...rarities.map(({ key, name }) => heading(name, 'col', `rarity-${key}`)));
    $('#odds-body').replaceChildren(...odds.map((chest, i) => {
        const row = create('tr');
        const name = heading(chest.name.replace(/^Cofre (de )?/, ''), 'row');
        name.append(create('small', '', rankSpan(odds, i)));
        row.append(name, ...rarities.map(({ key }) => create('td', '', `${chest.weights[key]} %`)));
        return row;
    }));
    const essence = rarities.map(({ name, duplicate_essence: value }) => `${name.toLowerCase()} ${value}`).join(', ');
    $('#odds-rules').replaceChildren(
        create('h3', '', 'El seguro'),
        create('p', '', `Si llevas ${epic - 1} cofres sin una épica o mítica, el siguiente trae al menos una épica. Y si llevas ${mythic - 1} sin una mítica, el siguiente la trae.`),
        create('h3', '', 'Las repetidas'),
        create('p', '', `Se vuelven esencia: ${essence}.`),
        create('h3', '', 'Qué cofre te toca'),
        create('p', '', 'La sesión diaria da el de tu rango, y con Perfect, uno mejor. «Seguir estudiando» da uno de Pergamino al día si aciertas 7 de cada 10 a la primera.'),
    );
}

$('#odds-open').addEventListener('click', () => $('#odds-dialog').showModal());

/* ---------- Colección ---------- */

const STATES = { all: () => true, owned: (pet) => pet.owned, unknown: (pet) => !pet.owned };

function stageMarks(stage) {
    const marks = create('p', 'stage-marks');
    marks.append(create('span', 'sr-only', `Etapa ${stage} de ${LAST_STAGE}`));
    for (let i = 1; i <= LAST_STAGE; i++) {
        const mark = create('span', i <= stage ? 'is-reached' : '', i);
        mark.setAttribute('aria-hidden', 'true');
        marks.append(mark);
    }
    return marks;
}

function petCell(pet) {
    const cell = create('li', `pet rarity-${pet.rarity}${pet.owned ? ' is-owned' : ''}${pet.is_equipped ? ' is-equipped' : ''}`);
    cell.dataset.pet = pet.key;
    const face = create(pet.owned ? 'button' : 'div', 'pet-face');
    face.innerHTML = `<span class="pedestal">${petSprite(pet.key, pet.owned ? pet.stage : 1, { unknown: !pet.owned })}</span>`;
    const name = create('span', 'pet-name', pet.owned ? pet.name : '???');
    if (pet.owned) {
        face.type = 'button';
        face.setAttribute('aria-haspopup', 'dialog');
    } else {
        // «???» no se lee en voz alta
        name.setAttribute('aria-hidden', 'true');
        face.append(create('span', 'sr-only', 'Especie sin descubrir'));
    }
    face.append(name);
    cell.append(face, create('p', 'pet-rarity', PET_RARITIES[pet.rarity]));
    if (!pet.owned) return cell;
    cell.append(stageMarks(pet.stage));
    if (pet.is_equipped) {
        cell.append(create('p', 'pet-equipped', 'Equipada'));
    } else {
        const button = create('button', 'button-secondary pet-equip', 'Equipar');
        button.type = 'button';
        button.setAttribute('aria-label', `Equipar ${pet.name}`);
        cell.append(button);
    }
    return cell;
}

function renderCollection() {
    const visible = book.species.filter((pet) => (filters.rarity === 'all' || pet.rarity === filters.rarity) && STATES[filters.state](pet));
    $('#pet-grid').replaceChildren(...visible.map((pet, i) => {
        const cell = petCell(pet);
        cell.style.setProperty('--idle-delay', idleDelay(i));
        return cell;
    }));
    $('#collection-none').hidden = visible.length > 0;
    $('#collection-none-text').textContent = emptyCollection(filters);
    return visible.length;
}

/** Cambia los filtros, repinta los controles y la colección, y dice cuántas quedan. */
function filterBy(change) {
    Object.assign(filters, change);
    const { rarity, state } = filters;
    const cycle = $('#filter-rarity');
    cycle.className = `rarity-cycle${rarity === 'all' ? '' : ` is-on rarity-${rarity}`}`;
    cycle.setAttribute('aria-label', `Filtrar por rareza: ${rarityLabel(rarity)}. Pulsa para cambiar a ${rarityLabel(nextRarity(rarity))}.`);
    $('#filter-rarity-name').textContent = rarityLabel(rarity);
    for (const button of $('#filter-state').children) button.setAttribute('aria-pressed', button.dataset.state === state);
    const shown = renderCollection();
    $('#collection-status').textContent = `Rareza: ${rarityLabel(rarity)}. ${shown ? `${count(shown, 'especie', 'especies')}.` : emptyCollection(filters)}`;
}

/** Equipa y deja el foco en la misma criatura. */
const equip = (button, key) => act(button, async () => {
    await equipPet(key);
    for (const pet of book.species) pet.is_equipped = pet.key === key;
    showInvest(false);
    render();
    $(`[data-pet="${key}"] .pet-face`)?.focus();
    toast(`${stageName(equipped())} es tu familiar.`);
});

$('#pet-grid').addEventListener('click', ({ target }) => {
    const button = target.closest('button');
    if (!button) return;
    const { pet: key } = button.closest('[data-pet]').dataset;
    if (button.matches('.pet-equip')) equip(button, key);
    else {
        const pet = book.species.find((one) => one.key === key);
        openSheet(pet);
        // salta la de la ficha: la de la colección ya quedó detrás
$('#filter-rarity').addEventListener('click', () => { if (book) filterBy({ rarity: nextRarity(filters.rarity) }); });
$('#filter-state').addEventListener('click', ({ target }) => {
    const button = target.closest('button');
    if (button && book) filterBy({ state: button.dataset.state });
});
$('#collection-reset').addEventListener('click', () => {
    filterBy({ rarity: 'all', state: 'all' });
    $('#filter-rarity').focus();
});

        cry($(`#pet-dialog-stages [data-stage="${pet.stage}"]`), key, pet.stage);
    }
});

/* ---------- Ficha ---------- */

function openSheet(pet) {
    const dialog = $('#pet-dialog');
    dialog.className = `profile-dialog pet-dialog rarity-${pet.rarity}`;
    dialog.dataset.key = pet.key;
    $('#pet-dialog-title').textContent = pet.name;
    $('#pet-dialog-rarity').textContent = PET_RARITIES[pet.rarity];
    $('#pet-dialog-lore').textContent = pet.description;
    $('#pet-dialog-stages').replaceChildren(...pet.stages.map((name, i) => {
        const reached = i + 1 <= pet.stage;
        const item = create('li', reached ? 'is-reached' : '');
        if (reached) item.append(cryButton(pet, i + 1));
        else item.innerHTML = petSprite(pet.key, i + 1, { unknown: true });
        item.append(create('span', '', name));
        if (!reached) item.append(create('span', 'sr-only', '(sin alcanzar)'));
        return item;
    }));
    const next = nextStage(pet, book);
    $('#pet-dialog-facts').textContent = `${next ? `${pet.xp} / ${next.goal} XP. ` : ''}`
        + `Encontrada ${count(pet.times_obtained, 'vez', 'veces')}, la primera el ${unlockedDay(pet.first_obtained_at)}.`;
    $('#pet-dialog-equip').textContent = pet.is_equipped ? 'Equipada' : 'Equipar';
    $('#pet-dialog-equip').disabled = pet.is_equipped;
    dialog.showModal();
}

$('#pet-dialog-stages').addEventListener('click', ({ target }) => {
    const button = target.closest('.pet-cry');
    if (button) cry(button, $('#pet-dialog').dataset.key, button.dataset.stage);
});

$('#pet-dialog-equip').addEventListener('click', ({ currentTarget }) => {
    const { key } = $('#pet-dialog').dataset;
    $('#pet-dialog').close();
    equip(currentTarget, key);
});

// al cerrar la ficha se calla
$('#pet-dialog').addEventListener('close', () => sound.stop());

for (const dialog of document.querySelectorAll('dialog')) {
    dialog.addEventListener('click', ({ target }) => {
        // fuera del contenido, el clic llega al propio diálogo
        if (target === dialog || target.closest('[data-close]')) dialog.close();
    });
}

/* ---------- Arranque ---------- */

function render() {
    $('#pets-owned').textContent = book.species.filter((pet) => pet.owned).length;
    $('#pets-total').textContent = book.species.length;
    renderCompanion();
    renderChests();
    renderVault();
    renderCollection();
}

async function refresh() {
    book = await getBestiary();
    render();
}

async function load() {
    sound.init(VOICE_FOLDERS);
    renderMute();
    await requireStudentSession();
    await refresh();
    renderOdds();
}

window.addEventListener('pageshow', (event) => { if (event.persisted) location.reload(); });

initPetMotion($('#pet-pause'));
/** Con un diálogo abierto, lo de atrás se queda quieto; en la ficha se mueven las etapas que ya alcanzó. */
const unlessCovered = (selector) => () => [...document.querySelectorAll(document.querySelector('dialog[open]') ? '#pet-dialog[open] .pet-cry .sprite' : selector)];
initGestures({
    hero: unlessCovered('#companion-art .is-pet'),
    grid: () => (document.querySelector('dialog[open]') ? [] : [...document.querySelectorAll('#pet-grid .is-owned .sprite')]),
});
loadPage($('#pets'), load);
