/*
 * Galería de revisión del bestiario. La animación de las criaturas es CSS; aquí solo se arma la página
 * y se cambian los data-* del <body>. Los nombres repiten los de scripts/bestiary/species/.
 */

import { RARITIES } from '../assets/js/achievement-emblems.js';
import { EXT_ACHIEVEMENTS, extBadgeSvg } from '../assets/js/achievement-emblems-ext.js';

/* shadow: centro y ancho de la sombra de cada etapa, en píxeles del dibujo; flies: etapas que no pisan el suelo */
const GROUPS = [
    { title: 'Comunes', species: [
        { key: 'ajolote_tinta', name: 'Ajolote de Tinta', shadow: [[30, 43], [32, 42], [32, 61]], flies: [3] },
        { key: 'buho_papiro', name: 'Búho de Papiro', shadow: [[33, 34], [32, 59], [32, 61]], flies: [3] },
        { key: 'zorro_grafito', name: 'Zorro de Grafito', shadow: [[26, 41], [32, 36], [36, 40]] },
        { key: 'tortuga_abaco', name: 'Tortuga Ábaco', shadow: [[30, 43], [32, 45], [32, 48]] },
        { key: 'escarabajo_compas', name: 'Escarabajo Compás', shadow: [[30, 37], [28, 49], [33, 58]], flies: [3] },
    ] },
    { title: 'Raras', species: [
        { key: 'can_tricefalo', name: 'Can Tricéfalo', shadow: [[38, 41], [30, 38], [28, 41]] },
        { key: 'murcielago_astral', name: 'Murciélago Astral', shadow: [[34, 53], [32, 61], [32, 59]], flies: [1, 2, 3] },
        { key: 'tigre_cuarzo', name: 'Tigre de Cuarzo', shadow: [[32, 37], [31, 38], [27, 46]] },
        { key: 'serpiente_fractal', name: 'Serpiente Fractal', shadow: [[32, 52], [34, 55], [32, 61]] },
    ] },
    { title: 'Épicas', species: [
        { key: 'hipogrifo_runico', name: 'Hipogrifo Rúnico', shadow: [[30, 31], [30, 37], [20, 27]] },
        { key: 'fenix_margen', name: 'Fénix del Margen', shadow: [[26, 30], [26, 37], [32, 59]], flies: [3] },
        { key: 'golem_angulos', name: 'Gólem de Ángulos', shadow: [[31, 26], [32, 35], [32, 61]] },
        { key: 'manticora_algebra', name: 'Mantícora de Álgebra', shadow: [[34, 37], [34, 47], [34, 47]] },
    ] },
    { title: 'Míticas', species: [
        { key: 'dragon_infinito', name: 'Dragón del Infinito', shadow: [[28, 41], [32, 49], [30, 55]] },
        { key: 'quimera_grimorio', name: 'Quimera del Grimorio', shadow: [[32, 61], [32, 55], [36, 55]] },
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
        classes: `is-pet${flies.includes(i + 1) ? ' is-flying' : ''}`, style: `--shadow-x: ${shadow[i][0]}; --shadow: ${shadow[i][1]}`,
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
