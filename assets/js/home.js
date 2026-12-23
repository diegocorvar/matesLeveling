/* Inicio del alumno: rellena la página con lo guardado. El diseño está en index.html. */

import { load, loadProfile } from './storage.js';
import { buildQueue, dayKey } from './srs.js';
import { rankFor, weekHint, weekStatus } from './gamification.js';

const $ = (selector) => document.querySelector(selector);

const WEEKDAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'];
const INITIALS = ['L', 'M', 'X', 'J', 'V'];

function renderWeek(profile) {
    const week = weekStatus(profile, dayKey());
    $('#week-stars').textContent = week.stars;
    $('#week-hint').textContent = weekHint(week);
    $('#week-days').replaceChildren(...week.days.map((day, i) => {
        const seal = document.createElement('li');
        seal.className = 'seal';
        seal.classList.toggle('is-active', day.active);
        seal.classList.toggle('is-perfect', day.active && day.perfect);
        seal.classList.toggle('is-today', day.isToday);

        const initial = document.createElement('span');
        initial.setAttribute('aria-hidden', 'true');
        initial.textContent = INITIALS[i];
        const label = document.createElement('span');
        label.className = 'sr-only';
        let state = 'sin actividad';
        if (day.active) state = day.perfect ? 'día activo con Perfect' : 'día activo';
        label.textContent = `${WEEKDAYS[i]}${day.isToday ? ' (hoy)' : ''}: ${state}`;
        seal.append(initial, label);
        return seal;
    }));
}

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
    renderWeek(profile);
}

$('#start-study-session-btn').addEventListener('click', () => location.assign('./study.html'));
// al volver con «atrás» desde el estudio, los totales pueden haber cambiado
window.addEventListener('pageshow', (event) => { if (event.persisted) render(); });

render();
