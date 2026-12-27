/*
 * Galería de revisión del bestiario. La animación de las criaturas es CSS; aquí solo se arma la página
 * y se cambian los data-* del <body>. Los nombres repiten los de scripts/bestiary/species/.
 */

import { RARITIES, badgeSvg } from '../assets/js/achievement-emblems.js';
import { chestSprite, habitat, petSprite } from '../assets/js/bestiary.js';
import { EMOTE_KEYS, GESTURES } from '../assets/js/pet-gestures.js';
import { cheer, playGesture } from '../assets/js/pet-motion.js';

const GROUPS = [
    { title: 'Comunes', species: [
        { key: 'ajolote_tinta', name: 'Ajolote de Tinta' },
        { key: 'buho_papiro', name: 'Búho de Papiro' },
        { key: 'zorro_grafito', name: 'Zorro de Grafito' },
        { key: 'tortuga_abaco', name: 'Tortuga Ábaco' },
        { key: 'escarabajo_compas', name: 'Escarabajo Compás' },
    ] },
    { title: 'Raras', species: [
        { key: 'can_tricefalo', name: 'Can Tricéfalo' },
        { key: 'murcielago_astral', name: 'Murciélago Astral' },
        { key: 'tigre_cuarzo', name: 'Tigre de Cuarzo' },
        { key: 'serpiente_fractal', name: 'Serpiente Fractal' },
    ] },
    { title: 'Épicas', species: [
        { key: 'hipogrifo_runico', name: 'Hipogrifo Rúnico' },
        { key: 'fenix_margen', name: 'Fénix del Margen' },
        { key: 'golem_angulos', name: 'Gólem de Ángulos' },
        { key: 'manticora_algebra', name: 'Mantícora de Álgebra' },
    ] },
    { title: 'Míticas', species: [
        { key: 'dragon_infinito', name: 'Dragón del Infinito' },
        { key: 'quimera_grimorio', name: 'Quimera del Grimorio' },
    ] },
];

const CHESTS = [
    { key: 'pergamino', name: 'Cofre de pergamino' },
    { key: 'cuarzo', name: 'Cofre de cuarzo' },
    { key: 'astral', name: 'Cofre astral' },
    { key: 'mitico', name: 'Cofre mítico' },
];
const CHEST_FRAMES = ['Cerrado', 'Grieta', 'Abierto'];

/** Los 15 logros que llegaron con el bestiario. */
const EMBLEMS = [
    { icon_key: 'primer_pacto', rarity: 'common', title: 'Primer pacto' },
    { icon_key: 'bestiario_en_marcha', rarity: 'common', title: 'Bestiario en marcha' },
    { icon_key: 'folio_tras_folio', rarity: 'common', title: 'Folio tras folio' },
    { icon_key: 'metamorfosis', rarity: 'rare', title: 'Metamorfosis' },
    { icon_key: 'sello_de_bronce', rarity: 'rare', title: 'Sello de bronce' },
    { icon_key: 'doble_sello', rarity: 'rare', title: 'Doble sello' },
    { icon_key: 'arca_llena', rarity: 'rare', title: 'Arca llena' },
    { icon_key: 'guardian_del_bestiario', rarity: 'rare', title: 'Guardián del bestiario' },
    { icon_key: 'pluma_de_obsidiana', rarity: 'epic', title: 'Pluma de obsidiana' },
    { icon_key: 'seis_lunas', rarity: 'epic', title: 'Seis lunas' },
    { icon_key: 'archivo_viviente', rarity: 'epic', title: 'Archivo viviente' },
    { icon_key: 'centuria_arcana', rarity: 'legendary', title: 'Centuria arcana' },
    { icon_key: 'ascenso_mitico', rarity: 'legendary', title: 'Ascenso mítico' },
    { icon_key: 'vinculo_mitico', rarity: 'legendary', title: 'Vínculo mítico' },
    { icon_key: 'cronista_del_taller', rarity: 'legendary', title: 'Cronista del taller' },
];

const stageNames = (group) => ['Cría', 'Joven', group === 'Míticas' ? 'Mítica' : 'Ascendida'];
const $ = (selector, root = document) => root.querySelector(selector);

/** El dibujo es decorativo; aquí se le pone nombre porque es lo único que hay. */
const figure = (label, sprite) => `<div role="img" aria-label="${label}">${sprite}</div>`;

/* ---------- Página ---------- */

$('#chests').innerHTML = CHESTS.map(({ key, name }) => `<article class="specimen" data-chest="${key}">
        <h3>${name} <small>${key}</small></h3>
        <div class="chest-live">
            ${figure(`${name}, cerrado`, chestSprite(key))}
            <button type="button" aria-label="Abrir ${name.toLowerCase()}">Abrir</button>
        </div>
        <ul class="plate">${CHEST_FRAMES.map((frame, i) => `<li class="stage">
            ${figure(`${name}: ${frame.toLowerCase()}`, chestSprite(key, ['closed', 'cracked', 'open'][i]))}
            <span class="stage-name" aria-hidden="true">${frame}</span>
        </li>`).join('')}</ul>
    </article>`).join('');

$('#species').innerHTML = GROUPS.map(({ title, species }) => `<section aria-labelledby="group-${title}">
    <h2 id="group-${title}">${title}</h2>
    <div class="specimens">${species.map(({ key, name }) => `<article class="specimen">
        <h3>${name} <small>${key}</small></h3>
        <ul class="plate">${stageNames(title).map((stage, i) => `<li class="stage">
            <div class="pose scene">${habitat(key)}${figure(`${name}, etapa ${i + 1}: ${stage.toLowerCase()}`, petSprite(key, i + 1))}</div>
            <span class="stage-name" aria-hidden="true">${stage}</span>
        </li>`).join('')}</ul>
    </article>`).join('')}</div>
</section>`).join('');

$('#emblems').innerHTML = EMBLEMS.map((item) => `<li class="rarity-${item.rarity}">
    ${badgeSvg(item)}
    <div>
        <p class="emblem-title">${item.title}</p>
        <p class="emblem-rarity">${RARITIES[item.rarity]}</p>
        <p class="emblem-key">${item.icon_key}</p>
    </div>
</li>`).join('');

/* ---------- Controles ---------- */

const { dataset } = document.body;
const say = (text) => { $('#status').textContent = text; };

function showScale(scale) {
    dataset.scale = scale;
    for (const button of document.querySelectorAll('[data-control="scale"] button')) {
        button.setAttribute('aria-pressed', button.dataset.value === scale);
    }
}

$('[data-control="scale"]').addEventListener('click', ({ target }) => {
    const button = target.closest('button');
    if (button) showScale(button.dataset.value);
});
// en el teléfono, a 1× caben las tres etapas en una fila
if (matchMedia('(max-width: 30rem)').matches) showScale('1');

/** 'play', 'paused' (se queda donde iba) o el número de cuadro. */
function showFrame(frame) {
    dataset.frame = frame;
    const pause = $('#pause');
    pause.textContent = frame === 'play' ? 'Pausar' : 'Animar';
    for (const button of document.querySelectorAll('[data-control="frame"] [data-value]')) {
        button.setAttribute('aria-pressed', button.dataset.value === frame);
    }
    say({ play: 'Animación en marcha', paused: 'Animación en pausa' }[frame] ?? `Cuadro ${frame}`);
}

$('[data-control="frame"]').addEventListener('click', ({ target }) => {
    const button = target.closest('button');
    if (button) showFrame(button.dataset.value ?? (dataset.frame === 'play' ? 'paused' : 'play'));
});

$('#back').addEventListener('change', ({ target }) => { dataset.back = target.value; });
$('#motion').addEventListener('change', ({ target }) => { dataset.motion = target.value; });
const showHabitat = (on) => { dataset.habitat = on ? 'on' : 'off'; };
$('#habitat').addEventListener('change', ({ target }) => {
    showHabitat(target.checked);
    say(target.checked ? 'Con su hábitat' : 'Sin hábitat');
});
// el navegador recuerda los selectores al recargar
dataset.back = $('#back').value;
dataset.motion = $('#motion').value;
showHabitat($('#habitat').checked);

/* ---------- Gestos ---------- */

const GESTURE_NAMES = { hop: 'Saltito', tilt: 'Ladeo', wiggle: 'Sacudida', bounce_double: 'Doble bote', float_bob: 'Flotar', cheer: 'Al tocarla' };
const EMOTE_NAMES = { star: 'Estrella', heart: 'Corazón', note: 'Nota', sleep: 'Sueño' };
/** La rareza de cada grupo, que le da color al destello y a la estrella. */
const GROUP_RARITY = ['common', 'rare', 'epic', 'mythic'];
const tried = { key: 'dragon_infinito', stage: 2 };

$('#try-species').innerHTML = GROUPS.map(({ title, species }) => `<optgroup label="${title}">${
    species.map(({ key, name }) => `<option value="${key}">${name}</option>`).join('')}</optgroup>`).join('');
$('#try-gestures').innerHTML = Object.keys(GESTURES).map((key) => `<button type="button" data-gesture="${key}">${GESTURE_NAMES[key]}</button>`).join('');
$('#try-emotes').innerHTML = EMOTE_KEYS.map((key) => `<button type="button" data-emote="${key}">${EMOTE_NAMES[key]}</button>`).join('');

function showTried() {
    const group = GROUPS.findIndex(({ species }) => species.some(({ key }) => key === tried.key));
    const { name } = GROUPS[group].species.find(({ key }) => key === tried.key);
    $('#try-stage').className = `try-stage scene rarity-${GROUP_RARITY[group]}`;
    $('#try-stage').innerHTML = habitat(tried.key) + figure(`${name}, etapa ${tried.stage}`, petSprite(tried.key, tried.stage));
    for (const button of $('#try-stages').querySelectorAll('button')) button.setAttribute('aria-pressed', Number(button.dataset.value) === tried.stage);
}
$('#try-species').value = tried.key;
$('#try-species').addEventListener('change', ({ target }) => {
    tried.key = target.value;
    showTried();
});
$('#try-stages').addEventListener('click', ({ target }) => {
    if (!target.dataset.value) return;
    tried.stage = Number(target.dataset.value);
    showTried();
});
/** Un gesto o un símbolo, sobre la criatura elegida. */
function attempt({ target }) {
    const { gesture, emote } = target.dataset;
    if (!gesture && !emote) return;
    const sprite = $('#try-stage .sprite');
    const moved = gesture === 'cheer' ? cheer(sprite) : playGesture(sprite, gesture, { emote });
    say(moved ? target.textContent : 'Con movimiento reducido no hay gestos.');
}
$('#try-gestures').addEventListener('click', attempt);
$('#try-emotes').addEventListener('click', attempt);
showTried();

/* ---------- Abrir un cofre ---------- */

const reduced = () => dataset.motion === 'reduced' || matchMedia('(prefers-reduced-motion: reduce)').matches;

const SHAKE_MS = 900;

for (const { key, name } of CHESTS) {
    const card = $(`[data-chest="${key}"]`);
    const label = $('.chest-live [role=img]', card);
    const chest = $('.sprite', label);
    const button = $('.chest-live button', card);

    const settle = (open) => {
        chest.dataset.state = open ? 'open' : 'closed';
        label.setAttribute('aria-label', `${name}, ${open ? 'abierto' : 'cerrado'}`);
        button.textContent = open ? 'Cerrar' : 'Abrir';
        button.setAttribute('aria-label', `${button.textContent} ${name.toLowerCase()}`);
        button.removeAttribute('aria-disabled');
        say(`${name}: ${open ? 'abierto' : 'cerrado'}`);
    };

    button.addEventListener('click', () => {
        if (chest.dataset.state === 'opening') return;
        if (chest.dataset.state === 'open') { settle(false); return; }
        if (reduced()) { settle(true); return; }
        button.setAttribute('aria-disabled', 'true');
        chest.dataset.state = 'opening';
        setTimeout(() => settle(true), SHAKE_MS);
    });
}
