/* Inicio del alumno: pinta lo que dice Supabase. El diseño está en index.html. */

import { requireStudentSession, signOut } from './auth.js';
import { acknowledgeCelebrations, getHome, getPhotoUrl, saveProfile } from './student-api.js';
import { loadPage } from './load-state.js';
import { mexicoDay } from './srs.js';
import { RANKS, weekDays, weekHint, weekView } from './gamification.js';
import { applyTheme, decorateBar, frameSvg, setPalettes } from './ranks-theme.js';
import { sound } from './audio.js';
import { initProfileEditor, paintPhoto } from './profile.js';
import { badgeSvg, recentFirst } from './achievement-emblems.js';
import { VOICE_FOLDERS, celebrate, digest } from './celebrations.js';

const $ = (selector) => document.querySelector(selector);

const WEEKDAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'];
const INITIALS = ['L', 'M', 'X', 'J', 'V'];

/** Alumno en pantalla: su fila de students, el enlace de su foto, el dibujo de su rango y lo que falta celebrar. */
const shown = { student: null, photoUrl: null, themeKey: RANKS[0].themeKey, news: [] };

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/* ---------- Pintado ---------- */

function renderIdentity() {
    $('#greeting').textContent = `¡Hola, ${shown.student.display_name}!`;
    paintPhoto($('#avatar .profile-photo'), shown.photoUrl);
}

function renderWeek(data) {
    const week = weekView(data, mexicoDay());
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

function renderRank({ name, themeKey, next, missing, progress }) {
    const message = next
        ? `${missing === 1 ? 'Falta' : 'Faltan'} ${count(missing, 'punto', 'puntos')}`
        : 'Rango máximo alcanzado';

    $('#rank-name').textContent = name;
    $('#points-to-next').textContent = message;
    $('#next-rank').hidden = !next;
    $('#next-rank-name').textContent = next?.name ?? '';

    const bar = $('#rank-progress-bar');
    bar.setAttribute('aria-valuenow', progress);
    bar.setAttribute('aria-valuetext', `${progress} %. ${message}`);
    bar.style.setProperty('--rank-progress', progress / 100);

    shown.themeKey = themeKey;
    applyTheme($('#rank-card'), themeKey);
    decorateBar($('#rank-bar'), themeKey);
    $('#avatar .avatar-frame')?.remove();
    $('#avatar').insertAdjacentHTML('beforeend', frameSvg(themeKey));
}

function renderTotals(totals, starCard) {
    $('#stars-amount').textContent = totals.stars;
    const owed = starCard.pending_delivery;
    $('#stars-hint').textContent = `${Math.max(0, starCard.on_card)} en tu tarjeta${owed ? `, ${owed} por entregar` : ''}`;
    $('#perfects-amount').textContent = totals.perfects;
    $('#perfects-hint').textContent = `${totals.app_perfects} en la app, ${totals.manual_perfects} en clase`;
    $('#points-amount').textContent = totals.points;
}

/** Los tres sellos más recientes y cuántos lleva. Sin datos, la franja no sale. */
function renderLatest(album) {
    $('#latest').hidden = !album?.length;
    if (!album?.length) return;
    const unlocked = recentFirst(album);
    $('#latest-list').replaceChildren(...unlocked.slice(0, 3).map((row) => {
        const item = document.createElement('li');
        item.innerHTML = badgeSvg(row);
        const title = document.createElement('span');
        title.textContent = row.title;
        item.append(title);
        return item;
    }));
    $('#latest-list').hidden = !unlocked.length;
    $('#latest-empty').hidden = unlocked.length > 0;
    $('#latest-all').textContent = unlocked.length ? `Ver todos (${unlocked.length} / ${album.length})` : `Ver los ${album.length} logros`;
}

/** El aviso de novedades. El diálogo espera a que lo abra: sin un toque, el móvil no deja sonar nada. */
function renderNews(events) {
    shown.news = events;
    $('#news').hidden = !events.length;
    if (!events.length) return;
    $('#news-digest').textContent = `${digest(events)}.`;
    sound.init(VOICE_FOLDERS);
}

/** Qué decir y a dónde lleva el botón según lo que quede hoy. */
function studyState({ daily, extended, extendedNew, unclosed, hasCards }) {
    if (daily) {
        return {
            title: `Hoy tienes ${count(daily, 'tarjeta pendiente', 'tarjetas pendientes')}`,
            action: ['EMPEZAR A ESTUDIAR', './study.html'],
        };
    }
    if (unclosed) {
        return {
            title: 'Ya respondiste todo por hoy',
            detail: 'Falta cerrar la sesión para sumar tus premios.',
            action: ['VER MI RESULTADO', './study.html'],
        };
    }
    if (extended) {
        const review = extended - extendedNew;
        const parts = [
            review && `${review} por repasar`,
            extendedNew && count(extendedNew, 'nueva', 'nuevas'),
        ].filter(Boolean);
        return {
            title: '¡Terminaste la sesión de hoy!',
            detail: `Si quieres más, ${extended === 1 ? 'queda' : 'quedan'} ${count(extended, 'tarjeta extra', 'tarjetas extra')}: ${parts.join(' y ')}.`,
            action: ['Seguir estudiando', './study.html?mode=extended'],
            done: true,
        };
    }
    if (hasCards) {
        return {
            title: 'No tienes tarjetas pendientes hoy',
            detail: 'Ya estás al día. Cuando toque repasar, aparecerán aquí.',
            done: true,
        };
    }
    return { title: 'Todavía no hay tarjetas', detail: 'Cuando tu profe te asigne tarjetas, aparecerán aquí.' };
}

function renderStudy(study) {
    const { title, detail = '', action = null, done = false } = studyState(study);
    $('#pending-cards').textContent = title;
    $('#pending-cards').classList.toggle('is-done', done);
    $('#study-detail').textContent = detail;
    $('#study-detail').hidden = !detail;
    const button = $('#start-study-session-btn');
    button.hidden = !action;
    if (action) [button.textContent, button.href] = action;
}

function render(home) {
    setPalettes(home.themes);
    renderIdentity();
    renderRank(home.rank);
    renderStudy(home.study);
    renderTotals(home.totals, home.starCard);
    renderWeek(home.week);
    renderLatest(home.achievements);
    renderNews(home.news);
}

/* ---------- Vista previa de rangos ---------- */

/**
 * «?rank=0..7» (y «&progress=0..100», «&gender=female») enseña un rango con datos de ejemplo.
 * No pide sesión, no consulta Supabase y no guarda nada.
 */
function previewHome() {
    const params = new URLSearchParams(location.search);
    if (!/^[0-7]$/.test(params.get('rank') ?? '')) return null;
    const index = Number(params.get('rank'));
    const nameOf = (rank) => (params.get('gender') === 'female' ? rank.female : rank.name);
    const current = RANKS[index];
    const next = RANKS[index + 1] ?? null;
    const asked = Number(params.get('progress') || 65);
    const progress = next && Number.isFinite(asked) ? Math.min(100, Math.max(0, Math.round(asked))) : 100;
    const missing = next ? Math.max(1, Math.round((next.min - current.min) * (1 - progress / 100))) : 0;
    const days = weekDays(mexicoDay());
    return {
        themes: [],
        rank: { name: nameOf(current), themeKey: current.themeKey, next: next && { name: nameOf(next) }, missing, progress },
        study: { daily: 7, extended: 0, extendedNew: 0, unclosed: false, hasCards: true },
        totals: { points: next ? next.min - missing : current.min, stars: 14, perfects: 9, app_perfects: 6, manual_perfects: 3 },
        starCard: { on_card: 6, pending_delivery: 1 },
        week: { active: days.slice(0, 3), perfect: days.slice(1, 2), stars: 1 },
        news: [],
    };
}

/* ---------- Arranque ---------- */

async function load() {
    shown.student = await requireStudentSession();
    const [home, photoUrl] = await Promise.all([
        getHome(shown.student.gender),
        getPhotoUrl(shown.student.avatar_path),
    ]);
    shown.photoUrl = photoUrl;
    render(home);
}

$('#news-open').addEventListener('click', async () => {
    const refs = await celebrate(shown.news);
    renderNews([]);
    $('#greeting').focus();
    // sin anotarlo, volver a pedir los datos repetiría el aviso de lo que acaba de ver
    if (!await acknowledgeCelebrations(refs)) return;
    try {
        // las cifras al día, y otro aviso si el profe dio algo mientras tanto
        await load();
    } catch (error) {
        console.warn(`Sin actualizar: ${error.message}`);
    }
});

const preview = previewHome();

initProfileEditor({
    opener: $('#avatar'),
    readOnly: Boolean(preview),
    current: () => ({ name: shown.student.display_name, photoUrl: shown.photoUrl, themeKey: shown.themeKey }),
    async save(changes) {
        shown.student = await saveProfile(shown.student, changes);
        if (changes.photo !== undefined) shown.photoUrl = await getPhotoUrl(shown.student.avatar_path);
        renderIdentity();
    },
    async leave() {
        await signOut();
        location.replace('./login.html');
    },
});

// al volver con «atrás» desde el estudio, los totales pueden haber cambiado
window.addEventListener('pageshow', (event) => { if (event.persisted) location.reload(); });

if (preview) {
    shown.student = { display_name: 'Alex' };
    $('#preview-note').hidden = false;
    render(preview);
    $('#home').setAttribute('aria-busy', 'false');
} else {
    loadPage($('#home'), load);
    // el ánimo que dejó el estudio al salir a medias
    sound.speakHanded();
}
