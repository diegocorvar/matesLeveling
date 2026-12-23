/* Inicio del alumno: rellena la página con lo guardado. El diseño está en index.html. */

import { load, loadProfile } from './storage.js';
import { buildQueue } from './srs.js';
import { rankFor } from './gamification.js';

const $ = (selector) => document.querySelector(selector);

function render() {
    const { profile } = loadProfile();
    const pending = buildQueue(load().data.templates).length;
    const rank = rankFor(profile.points);
    const name = profile.name.trim();

    $('#greeting').textContent = name ? `¡Hola, ${name}!` : '¡Hola!';
    $('#pending-cards').textContent = `Hoy tienes ${pending} ${pending === 1 ? 'tarjeta pendiente' : 'tarjetas pendientes'}`;

    $('#rank-name').textContent = rank.current.name;
    const bar = $('#rank-progress-bar');
    bar.setAttribute('aria-valuenow', rank.progress);
    bar.style.setProperty('--rank-progress', `${rank.progress}%`);
    $('#points-to-next').textContent = rank.next
        ? `${rank.missing === 1 ? 'Falta' : 'Faltan'} ${rank.missing} ${rank.missing === 1 ? 'punto' : 'puntos'}`
        : '¡Llegaste al rango máximo!';
    $('#next-rank').hidden = !rank.next;
    $('#next-rank-name').textContent = rank.next?.name ?? '';

    $('#stars-amount').textContent = profile.stars;
    $('#perfects-amount').textContent = profile.perfects;
    $('#points-amount').textContent = profile.points;
}

$('#start-study-session-btn').addEventListener('click', () => location.assign('./study.html'));
// al volver con «atrás» desde el estudio, los totales pueden haber cambiado
window.addEventListener('pageshow', (event) => { if (event.persisted) render(); });

render();
