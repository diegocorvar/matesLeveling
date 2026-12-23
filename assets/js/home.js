/* Inicio del alumno: rellena la página con lo guardado. El diseño está en index.html. */

import { load, loadProfile } from './storage.js';
import { buildQueue, dayKey } from './srs.js';
import { RANKS, rankFor, weekHint, weekStatus } from './gamification.js';
import { applyTheme, decorateBar, frameSvg } from './ranks-theme.js';
import { sound } from './audio.js';
import { initProfileEditor, paintPhoto } from './profile.js';

const $ = (selector) => document.querySelector(selector);

const WEEKDAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'];
const INITIALS = ['L', 'M', 'X', 'J', 'V'];

/** El rango que se está mostrando (el del alumno o el de la vista previa). */
let shownRank = 0;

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

/** «?rank=0..7» (y «&progress=0..100») enseña un rango sin tocar lo guardado. */
function previewRank() {
    const params = new URLSearchParams(location.search);
    if (!/^[0-7]$/.test(params.get('rank') ?? '')) return null;
    const index = Number(params.get('rank'));
    const current = RANKS[index];
    const next = RANKS[index + 1] ?? null;
    const asked = Number(params.get('progress') || 65);
    const progress = next && Number.isFinite(asked) ? Math.min(100, Math.max(0, Math.round(asked))) : 100;
    const missing = next ? Math.max(1, Math.round((next.min - current.min) * (1 - progress / 100))) : 0;
    return { index, current, next, progress, missing };
}

function renderRank({ index, current, next, progress, missing }) {
    let message = 'Rango máximo alcanzado';
    if (next) message = `${missing === 1 ? 'Falta' : 'Faltan'} ${missing} ${missing === 1 ? 'punto' : 'puntos'}`;

    $('#rank-name').textContent = current.name;
    $('#points-to-next').textContent = message;
    $('#next-rank').hidden = !next;
    $('#next-rank-name').textContent = next?.name ?? '';

    const bar = $('#rank-progress-bar');
    bar.setAttribute('aria-valuenow', progress);
    bar.setAttribute('aria-valuetext', `${progress} %. ${message}`);
    bar.style.setProperty('--rank-progress', progress / 100);

    shownRank = index;
    applyTheme($('#rank-card'), index);
    decorateBar($('#rank-bar'), index);
    $('#avatar .avatar-frame')?.remove();
    $('#avatar').insertAdjacentHTML('beforeend', frameSvg(index));
}

function render() {
    const { profile } = loadProfile();
    const pending = buildQueue(load().data.templates).length;
    const preview = previewRank();
    const name = profile.name.trim();

    $('#greeting').textContent = name ? `¡Hola, ${name}!` : '¡Hola!';
    paintPhoto($('#avatar .profile-photo'), profile.avatarDataUrl);
    $('#pending-cards').textContent = `Hoy tienes ${pending} ${pending === 1 ? 'tarjeta pendiente' : 'tarjetas pendientes'}`;

    $('#preview-note').hidden = !preview;
    renderRank(preview ?? rankFor(profile.points));

    $('#stars-amount').textContent = profile.stars;
    $('#perfects-amount').textContent = profile.perfects;
    $('#points-amount').textContent = profile.points;
    renderWeek(profile);
}

initProfileEditor({ opener: $('#avatar'), rank: () => shownRank, onSave: render });
$('#start-study-session-btn').addEventListener('click', () => location.assign('./study.html'));
// al volver con «atrás» desde el estudio, los totales pueden haber cambiado
window.addEventListener('pageshow', (event) => { if (event.persisted) render(); });

render();
// el ánimo que dejó el estudio al salir a medias
sound.speakHanded();
