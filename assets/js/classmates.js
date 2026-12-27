/*
 * «Compañeros»: quién está en su mismo grupo, con su foto, su familiar, su rango y su nivel. Solo se mira. No es una tabla
 * de posiciones: el orden es alfabético y lo pone el servidor (get_classmates()), que tampoco manda puntos ni premios.
 */

import { cryOf, sound } from './audio.js';
import { requireStudentSession } from './auth.js';
import { habitat, petSprite } from './bestiary.js';
import { MUTE_ICON } from './celebrations.js';
import { loadPage } from './load-state.js';
import { createCard } from './pet-card.js';
import { idleDelay } from './pet-gestures.js';
import { canAnimate, initGestures, initPetMotion } from './pet-motion.js';
import { paintPhoto } from './profile.js';
import { applyTheme, emblemSvg, setPalettes } from './ranks-theme.js';
import { getClassmates, getPhotoUrl, getPhotoUrls } from './student-api.js';

const $ = (selector) => document.querySelector(selector);

function create(tag, className = '', text = '') {
    const element = document.createElement(tag);
    if (className) element.className = className;
    element.textContent = text;
    return element;
}

/* ---------- Voces ---------- */

const mute = $('#pet-mute');
const renderMute = () => mute.setAttribute('aria-pressed', sound.muted);
mute.innerHTML = MUTE_ICON;
mute.addEventListener('click', () => {
    sound.muted = !sound.muted;
    renderMute();
});

/* ---------- Fotos ---------- */

/** Los enlaces de todas las fotos del grupo. La página no los espera: mientras, el círculo está vacío. */
let links = Promise.resolve(new Map());

/** Su foto, o la silueta del inicio si no tiene o no se pudo cargar. No se lee en voz alta: a su lado va el nombre. */
function photoOf({ avatar_path: path }) {
    const disc = create('span', 'mate-photo');
    const image = create('img', 'profile-photo');
    Object.assign(image, { alt: '', loading: 'lazy', decoding: 'async', width: 36, height: 36 });
    disc.append(image);
    if (path) links.then((urls) => paintPhoto(image, urls.get(path), () => getPhotoUrl(path)));
    else paintPhoto(image, null);
    return disc;
}

/* ---------- Tarjetas ---------- */

/** Lo que se ve de alguien. Con familiar es un botón que abre su carta; sin él no hay nada más que enseñar. */
function mateCell(mate, i) {
    const pet = mate.equipped_pet;
    const cell = create('li', `mate${pet ? ` rarity-${pet.rarity}` : ''}`);
    applyTheme(cell, mate.theme_key);
    cell.style.setProperty('--idle-delay', idleDelay(i));

    const face = create(pet ? 'button' : 'div', 'mate-face');
    const scene = create('span', 'pedestal scene');
    if (pet) {
        face.type = 'button';
        face.setAttribute('aria-haspopup', 'dialog');
        face.addEventListener('click', () => openCard(mate));
        scene.innerHTML = habitat(pet.species_key) + petSprite(pet.species_key, pet.stage);
    } else scene.append(create('span', 'mate-none', 'Aún sin familiar'));

    const name = create('span', 'mate-name', mate.display_name);
    if (mate.is_self) name.append(' ', create('span', 'mate-self', 'Tú'));
    const who = create('span', 'mate-who');
    who.append(photoOf(mate), name);
    const rank = create('span', 'mate-rank');
    rank.innerHTML = emblemSvg(mate.theme_key);
    rank.append(create('span', '', mate.rank_name));
    face.append(scene, who, rank, create('span', 'level-badge', `Nivel ${mate.level}`));
    if (pet) face.append(create('span', 'sr-only', `Su familiar: ${pet.stage_name}`));
    cell.append(face);
    return cell;
}

/* ---------- Su familiar, en la carta del Bestiario ---------- */

const dialog = $('#mate-dialog');
const card = createCard('mate-dialog', canAnimate);
dialog.prepend(card.spot);
card.foot.append($('#mate-more').content);

function openCard(mate) {
    const pet = mate.equipped_pet;
    dialog.className = `pet-dialog rarity-${pet.rarity}`;
    // de las otras etapas no se sabe nada, y aquí no se eligen
    const stages = [];
    stages[pet.stage - 1] = pet.stage_name;
    card.show({ key: pet.species_key, name: pet.species_name, description: pet.description, rarity: pet.rarity, stages }, pet.stage);
    applyTheme($('#mate-more-owner'), mate.theme_key);
    $('#mate-photo').replaceChildren(photoOf(mate));
    $('#mate-emblem').innerHTML = emblemSvg(mate.theme_key);
    $('#mate-owner').textContent = mate.is_self ? 'Tu familiar' : `Familiar de ${mate.display_name}`;
    $('#mate-rank').textContent = `${mate.rank_name}, nivel\u00a0${mate.level}`;
    sound.prepare(cryOf(pet.species_key, pet.stage));
    card.rest();
    dialog.showModal();
    dialog.scrollTop = 0;
    card.shine();
    card.cry();
}

// fuera del contenido, el clic llega al propio diálogo
dialog.addEventListener('click', ({ target }) => { if (target === dialog || target.closest('[data-close]')) dialog.close(); });
dialog.addEventListener('close', () => sound.stop());

/* ---------- Arranque ---------- */

function noteFor(group, members) {
    if (!group) return 'Tu profe aún no te asigna a un grupo. Cuando lo haga, aquí verás a tus compañeros.';
    return members.some((mate) => !mate.is_self) ? '' : 'Por ahora solo estás tú. Cuando tu profe agregue a alguien más, aquí lo verás.';
}

function render({ group, members }) {
    $('#group-line').hidden = !group;
    $('#group-name').hidden = !group;
    if (group) {
        $('#group-code').textContent = group.code;
        $('#group-done').hidden = !group.is_archived;
        $('#group-name').textContent = `Tu grupo del taller: ${group.name}`;
    }
    const note = noteFor(group, members);
    $('#note').textContent = note;
    $('#note').hidden = !note;
    $('#mates').replaceChildren(...members.map(mateCell));
    $('#mates').hidden = !members.length;
    // sin criaturas no hay nada que pausar ni que callar
    $('#switches').hidden = !members.some((mate) => mate.equipped_pet);
}

async function load() {
    // sin voces que preparar: solo para que el primer toque pueda sonar
    sound.init([]);
    renderMute();
    await requireStudentSession();
    const { themes, ...book } = await getClassmates();
    setPalettes(themes);
    links = getPhotoUrls(book.members.map((mate) => mate.avatar_path).filter(Boolean));
    render(book);
}

window.addEventListener('pageshow', (event) => { if (event.persisted) location.reload(); });

initPetMotion($('#pet-pause'));
initGestures({
    hero: () => [...document.querySelectorAll('#mate-dialog[open] .pet-cry .sprite')],
    grid: () => (dialog.open ? [] : [...document.querySelectorAll('#mates .sprite')]),
});
loadPage($('#classmates'), load);
