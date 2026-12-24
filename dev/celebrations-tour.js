/*
 * Recorrido local de las celebraciones, con celebrations.js, celebrations.css y audio.js de la app.
 * Los eventos tienen la forma de get_pending_celebrations().
 *
 *     http://127.0.0.1:5501/dev/celebrations-tour.html (Live Server)
 */

import { sound, voiceEvents } from '../assets/js/audio.js';
import { VOICE_FOLDERS, celebrate } from '../assets/js/celebrations.js';
import { RANKS } from '../assets/js/gamification.js';

const $ = (selector) => document.querySelector(selector);

/* ---------- Eventos de ejemplo ---------- */

const award = (kind, source, amount, ...dates) => (
    { kind, source, amount, awarded_on: dates, refs: dates.map((day, i) => `ejemplo:${kind}:${source}:${day}:${i}`) });
const badge = (rarity, icon_key, title, description) => (
    { kind: 'achievement', source: null, amount: null, awarded_on: ['2026-12-23'], rarity, icon_key, title, description, refs: [`ejemplo:${icon_key}`] });
const rankUp = (gender) => {
    const rank = RANKS[$('#rank').value];
    return { kind: 'rank_up', source: null, amount: null, title: gender === 'female' ? rank.female : rank.name, theme_key: rank.themeKey, refs: [`ejemplo:${rank.themeKey}`] };
};

const POINTS = award('points_class', 'class', 15, '2026-12-21', '2026-12-23');
const BADGES = {
    common: badge('common', 'sunrise', 'Mente del alba', 'Termina la sesión diaria antes de las 11 de la mañana.'),
    rare: badge('rare', 'five_seals', 'Pentasello', 'Acierta 5 seguidas a la primera en una sesión, sin fallos ni «casi».'),
    epic: badge('epic', 'knot', 'Nudo desatado', 'Acierta una tarjeta que habías fallado 2 veces o más en días anteriores.'),
    legendary: badge('legendary', 'flame', 'Llama perenne', 'Gana al menos una estrella en la app 3 semanas seguidas.'),
};

/** Por grupo: nombre de cada variante → sus eventos. */
const VARIANTS = {
    'Puntos de clase': {
        'Un premio': () => [award('points_class', 'class', 5, '2026-12-23')],
        'Dos premios juntos': () => [POINTS],
    },
    Perfect: {
        'En la app': () => [award('perfect', 'app', 1, '2026-12-23')],
        'De clase': () => [award('perfect', 'class', 1, '2026-12-23')],
        'Dos de clase': () => [award('perfect', 'class', 2, '2026-12-21', '2026-12-23')],
    },
    Estrella: {
        Semanal: () => [award('star', 'app', 1, '2026-12-23')],
        'Otorgada en clase': () => [award('star', 'class', 1, '2026-12-23')],
        'Tres de clase': () => [award('star', 'class', 3, '2026-12-23')],
    },
    'Subida de rango (el del selector)': {
        Femenino: () => [rankUp('female')],
        Masculino: () => [rankUp('male')],
    },
    Logro: {
        Común: () => [BADGES.common],
        Raro: () => [BADGES.rare],
        Épico: () => [BADGES.epic],
        Legendario: () => [BADGES.legendary],
        'Cuatro a la vez': () => Object.values(BADGES),
    },
};
const sequence = () => [POINTS, award('perfect', 'class', 1, '2026-12-23'), award('star', 'app', 1, '2026-12-23'), rankUp('female'), BADGES.epic];

/* ---------- Controles ---------- */

let heard = [];
voiceEvents.addEventListener('start', ({ detail }) => heard.push(detail));

const renderMute = () => $('#mute').setAttribute('aria-pressed', sound.muted);
$('#mute').addEventListener('click', () => {
    sound.muted = !sound.muted;
    renderMute();
});

async function play(events) {
    heard = [];
    const refs = await celebrate(events, { reducedMotion: $('#motion').value === 'reduced' });
    renderMute();
    const voices = heard.length ? `Sonó: ${heard.join(' → ')}` : 'No sonó nada';
    $('#status').textContent = `${voices}. Se darían por vistos ${refs.length} premios.`;
}

function button(label, onclick) {
    const element = document.createElement('button');
    element.type = 'button';
    element.textContent = label;
    element.addEventListener('click', onclick);
    return element;
}

$('#rank').append(...RANKS.map((rank, i) => new Option(rank.name, i)));
$('#rank').value = 6;
$('#groups').append(...Object.entries(VARIANTS).map(([name, variants]) => {
    const section = document.createElement('section');
    const title = document.createElement('h2');
    title.textContent = name;
    const row = document.createElement('div');
    row.className = 'variants';
    row.append(...Object.entries(variants).map(([label, events]) => button(label, () => play(events()))));
    section.append(title, row);
    return section;
}));
$('#sequence').addEventListener('click', () => play(sequence()));

sound.init(VOICE_FOLDERS);
renderMute();
document.documentElement.dataset.ready = 'true';
