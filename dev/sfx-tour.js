/*
 * Recorrido local de los efectos del Bestiario y del nivel, con audio.js, los dibujos y las mismas cadenas que arma
 * celebrations.js. Lo que se ilumina y lo que dice el estado es lo que sonó de verdad.
 *
 *     http://127.0.0.1:5501/dev/sfx-tour.html (Live Server)
 */

import { CRY_RATES, cryOf, fileAndRate, sound, voiceEvents } from '../assets/js/audio.js';
import { ESSENCE_ICON, PET_RARITIES, chestSprite, petSprite } from '../assets/js/bestiary.js';
import { revealOf, shakeOf, soundsOf } from '../assets/js/celebrations.js';
import { CHESTS, SPECIES } from './bestiary-names.js';

const $ = (selector) => document.querySelector(selector);
const ACHIEVEMENT = 'milestone/achievement/logro';
const PLAY = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.500v11l9-5.500z"/></svg>';

/* ---------- Reproducción ---------- */

let heard = [];
const row = (clip) => document.querySelector(`[data-file="${fileAndRate(clip).file}"]`);
const report = () => { $('#status').textContent = heard.length ? `Sonó: ${heard.join(' → ')}` : ''; };

voiceEvents.addEventListener('start', ({ detail }) => {
    heard.push(detail);
    row(detail)?.classList.add('is-playing');
    report();
});
voiceEvents.addEventListener('end', ({ detail }) => row(detail)?.classList.remove('is-playing'));

function play(...clips) {
    heard = [];
    if (sound.muted) $('#status').textContent = 'Los sonidos están silenciados.';
    sound.play(...clips);
}

const renderMute = () => $('#mute').setAttribute('aria-pressed', sound.muted);
$('#mute').addEventListener('click', () => {
    sound.muted = !sound.muted;
    $('#status').textContent = '';
    renderMute();
});
$('#stop').addEventListener('click', () => sound.stop());

/* ---------- Cofres y evoluciones ---------- */

/** Una fila: dibujo, nombre, archivo y su botón. */
function effect(clip, name, art, clips = () => [clip]) {
    const item = document.createElement('li');
    item.dataset.file = clip;
    item.innerHTML = `<button type="button" class="play" aria-label="Reproducir ${name}">${PLAY}</button>`
        + `<span class="effect-art">${art}</span><p><b>${name}</b><small>${clip.slice(clip.lastIndexOf('/') + 1)}.mp3</small></p>`;
    item.querySelector('button').addEventListener('click', () => play(...clips()));
    return item;
}

$('#shakes').append(...Object.entries(CHESTS).map(([type, name]) => (
    effect(shakeOf({ icon_key: type }), name, chestSprite(type, 'cracked')))));

$('#reveals').append(
    ...Object.entries(PET_RARITIES).map(([rarity, name]) => (
        effect(`sfx/chest/reveal_${rarity}`, name, `<i class="swatch rarity-${rarity}"></i>`))),
    effect('sfx/chest/essence_gain', 'Esencia, si es repetida', ESSENCE_ICON),
);

$('#levels').append(
    effect('sfx/level/level_up', 'Subir de nivel', '<span class="level-badge">12</span>'),
    effect('milestone/star/estrella_ganada', 'Estrella (la anterior)', '★'),
    effect('milestone/rank_up/subiste_de_rango', 'Subir de rango (la siguiente)', '♛'),
);

const chosen = () => $('#chain-pet').value;
function renderEvolutions() {
    $('#evolutions').replaceChildren(...[2, 3].map((stage) => (
        effect(`sfx/evolution/evolve_s${stage}`, `Etapa ${stage - 1} → ${stage}`,
            petSprite(chosen(), stage), () => soundsOf({ kind: 'evolution', species_key: chosen(), stage })))));
}

/* ---------- Cadena completa ---------- */

$('#chain-chest').append(...Object.entries(CHESTS).map(([type, name]) => new Option(name, type)));
$('#chain-pet').append(...Object.entries(SPECIES).map(([key, [name, rarity]]) => new Option(`${name} (${PET_RARITIES[rarity].toLowerCase()})`, key)));
$('#chain-pet').value = 'tigre_cuarzo';
$('#chain-pet').addEventListener('change', renderEvolutions);
$('#chain').addEventListener('click', () => {
    const found = { species_key: chosen(), rarity: SPECIES[chosen()][1], is_duplicate: $('#chain-repeated').checked };
    play(shakeOf({ icon_key: $('#chain-chest').value }), ...revealOf(found), ACHIEVEMENT);
});

/* ---------- Gritos ---------- */

/** Tres botones, 1 a 3, con la etapa elegida marcada. */
function stageButtons(group, pick) {
    group.append(...Object.entries(CRY_RATES).map(([stage, rate]) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = stage;
        button.dataset.stage = stage;
        button.title = `Velocidad ${rate}`;
        button.addEventListener('click', () => pick(Number(stage)));
        return button;
    }));
}
const mark = (group, stage) => {
    for (const button of group.children) button.setAttribute('aria-pressed', Number(button.dataset.stage) === stage);
};

const cries = Object.entries(SPECIES).map(([key, [name, rarity, ...names]]) => {
    const item = document.createElement('li');
    item.className = `rarity-${rarity}`;
    item.dataset.file = `sfx/pets/${key}`;
    item.innerHTML = `<button type="button" class="cry"></button>
        <div><h3>${name}</h3><p class="cry-stage"></p><small>${key}.mp3</small>
        <div class="stage-choice" role="group" aria-label="Etapa de ${name}"></div></div>`;
    const [face, label, group] = ['.cry', '.cry-stage', '.stage-choice'].map((selector) => item.querySelector(selector));
    let stage = 1;
    const set = (value) => {
        stage = value;
        face.innerHTML = petSprite(key, stage);
        face.setAttribute('aria-label', `Escuchar a ${names[stage - 1]}`);
        label.textContent = names[stage - 1];
        mark(group, stage);
    };
    const listen = () => play(cryOf(key, stage));
    face.addEventListener('click', listen);
    // cambiar la etapa de una sola la hace sonar: es lo que se quiere comparar
    stageButtons(group, (value) => {
        set(value);
        listen();
    });
    return { item, set };
});

function setAll(stage) {
    for (const { set } of cries) set(stage);
    mark($('#all'), stage);
}

stageButtons($('#all'), setAll);
$('#cries').append(...cries.map(({ item }) => item));
setAll(1);
renderEvolutions();
sound.init(['milestone/achievement']);
// aquí se viene a escuchar: todo listo desde el principio
sound.prepare(...[...document.querySelectorAll('[data-file]')].map((item) => item.dataset.file));
renderMute();
document.documentElement.dataset.ready = 'true';
