/*
 * Galería de revisión del bestiario. La animación de las criaturas es CSS; aquí solo se arma la página
 * y se cambian los data-* del <body>. Los nombres repiten los de scripts/bestiary/species/.
 */

import { RARITIES } from '../assets/js/achievement-emblems.js';
import { EXT_ACHIEVEMENTS, extBadgeSvg } from '../assets/js/achievement-emblems-ext.js';

/* shadow: ancho de la sombra de cada etapa, en píxeles del dibujo; flies: etapas que no pisan el suelo */
const GROUPS = [
    { title: 'Comunes', species: [
        { key: 'ajolote_tinta', name: 'Ajolote de Tinta', shadow: [26, 32, 38] },
        { key: 'buho_papiro', name: 'Búho de Papiro', shadow: [22, 26, 26] },
        { key: 'zorro_grafito', name: 'Zorro de Grafito', shadow: [30, 32, 34] },
        { key: 'tortuga_abaco', name: 'Tortuga Ábaco', shadow: [32, 36, 38] },
        { key: 'escarabajo_compas', name: 'Escarabajo Compás', shadow: [28, 28, 32] },
    ] },
    { title: 'Raras', species: [
        { key: 'can_tricefalo', name: 'Can Tricéfalo', shadow: [28, 32, 40] },
        { key: 'murcielago_astral', name: 'Murciélago Astral', shadow: [26, 32, 38], flies: [1, 2, 3] },
        { key: 'tigre_cuarzo', name: 'Tigre de Cuarzo', shadow: [30, 34, 36] },
        { key: 'serpiente_fractal', name: 'Serpiente Fractal', shadow: [32, 38, 38] },
    ] },
    { title: 'Épicas', species: [
        { key: 'hipogrifo_runico', name: 'Hipogrifo Rúnico', shadow: [30, 34, 30] },
        { key: 'fenix_margen', name: 'Fénix del Margen', shadow: [24, 24, 34], flies: [3] },
        { key: 'golem_angulos', name: 'Gólem de Ángulos', shadow: [28, 32, 38] },
        { key: 'manticora_algebra', name: 'Mantícora de Álgebra', shadow: [28, 34, 38] },
    ] },
    { title: 'Míticas', species: [
        { key: 'dragon_infinito', name: 'Dragón del Infinito', shadow: [32, 36, 42] },
        { key: 'quimera_grimorio', name: 'Quimera del Grimorio', shadow: [42, 42, 36] },
    ] },
];

const CHESTS = [
    { key: 'pergamino', name: 'Cofre de pergamino' },
    { key: 'cuarzo', name: 'Cofre de cuarzo' },
    { key: 'astral', name: 'Cofre astral' },
    { key: 'mitico', name: 'Cofre mítico' },
];
const CHEST_FRAMES = ['Cerrado', 'Grieta', 'Abierto'];

const stageNames = (group) => ['Cría', 'Joven', group === 'Míticas' ? 'Mítica' : 'Ascendida'];
const $ = (selector, root = document) => root.querySelector(selector);

const sprite = (sheet, label, { classes = '', style = '' } = {}) => `<div class="sprite ${classes}" role="img" aria-label="${label}" style="--sheet: url('${sheet}'); ${style}"><div class="pixels"></div></div>`;

/* ---------- Página ---------- */

$('#chests').innerHTML = CHESTS.map(({ key, name }) => {
    const sheet = `../assets/chests/${key}.webp`;
    return `<article class="specimen" data-chest="${key}">
        <h3>${name} <small>${key}</small></h3>
        <div class="chest-live">
            ${sprite(sheet, `${name}, cerrado`)}
            <button type="button" aria-label="Abrir ${name.toLowerCase()}">Abrir</button>
        </div>
        <ul class="plate">${CHEST_FRAMES.map((frame, i) => `<li class="stage">
            ${sprite(sheet, `${name}: ${frame.toLowerCase()}`, { style: `--at: ${i}` })}
            <span class="stage-name" aria-hidden="true">${frame}</span>
        </li>`).join('')}</ul>
    </article>`;
}).join('');

$('#species').innerHTML = GROUPS.map(({ title, species }) => `<section aria-labelledby="group-${title}">
    <h2 id="group-${title}">${title}</h2>
    <div class="specimens">${species.map(({ key, name, shadow, flies = [] }) => `<article class="specimen">
        <h3>${name} <small>${key}</small></h3>
        <ul class="plate">${stageNames(title).map((stage, i) => `<li class="stage">
            ${sprite(`../assets/pets/${key}_s${i + 1}.webp`, `${name}, etapa ${i + 1}: ${stage.toLowerCase()}`, {
        classes: `is-pet${flies.includes(i + 1) ? ' is-flying' : ''}`, style: `--shadow: ${shadow[i]}`,
    })}
            <span class="stage-name" aria-hidden="true">${stage}</span>
        </li>`).join('')}</ul>
    </article>`).join('')}</div>
</section>`).join('');

$('#emblems').innerHTML = EXT_ACHIEVEMENTS.map((item) => `<li class="rarity-${item.rarity}">
    ${extBadgeSvg(item)}
    <div>
        <p class="emblem-title">${item.title}</p>
        <p class="emblem-rarity">${RARITIES[item.rarity]}</p>
        <p class="emblem-key">${item.key}</p>
    </div>
</li>`).join('');

/* ---------- Controles ---------- */

const { dataset } = document.body;
const say = (text) => { $('#status').textContent = text; };

$('[data-control="scale"]').addEventListener('click', ({ target }) => {
    const button = target.closest('button');
    if (!button) return;
    dataset.scale = button.dataset.value;
    for (const other of button.parentElement.querySelectorAll('button')) other.setAttribute('aria-pressed', other === button);
});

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
// el navegador recuerda los selectores al recargar
dataset.back = $('#back').value;
dataset.motion = $('#motion').value;

/* ---------- Abrir un cofre ---------- */

const reduced = () => dataset.motion === 'reduced' || matchMedia('(prefers-reduced-motion: reduce)').matches;

for (const { key, name } of CHESTS) {
    const card = $(`[data-chest="${key}"]`);
    const chest = $('.chest-live .sprite', card);
    const button = $('.chest-live button', card);

    const settle = (open) => {
        chest.dataset.state = open ? 'open' : 'closed';
        chest.setAttribute('aria-label', `${name}, ${open ? 'abierto' : 'cerrado'}`);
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
    });
    chest.addEventListener('animationend', ({ animationName }) => { if (animationName === 'shake') settle(true); });
}
