/* Panel del profesor: acceso, pestañas y arranque. Cada pestaña vive en su módulo admin-*.js. */

import { currentProfessor, signInProfessor, signOutProfessor } from './admin-auth.js';
import { adminError } from './admin-client.js';
import { contentIsDirty, initContent, loadContent, saveContent, showContent } from './admin-content.js';
import { groupsAreDirty, initGroups, showGroups } from './admin-groups.js';
import { initLessons, lessonsAreDirty, showLessons } from './admin-lessons.js';
import { initSettings, settingsAreDirty, showSettings } from './admin-settings.js';
import { initStudents, showStudents, studentsAreDirty } from './admin-students.js';
import { $, ask, busy, onSessionLost, place, status } from './admin-ui.js';
import { toApiError } from './supabase-client.js';

const TABS = ['mazos', 'agregar', 'explorar', 'clases', 'grupos', 'alumnos', 'ajustes'];
let tab = null;
/** El profesor de la sesión, una vez cargado el panel. */
let professor = null;
/** ¿Hay algo escrito sin guardar en alguna pestaña? */
const isDirty = () => Boolean(professor) && (contentIsDirty() || lessonsAreDirty() || groupsAreDirty() || studentsAreDirty() || settingsAreDirty());

/* ================= Acceso ================= */

const sayGate = (message, isError = true) => status($('#gate-status'), message, isError);

/** Una sola de estas partes a la vez: 'wait', 'login', 'denied' (otra cuenta) o 'retry'. */
function showGate(part, message = '', isError = true) {
    $('#gate').hidden = false;
    $('#panel').hidden = true;
    $('#gate-form').hidden = part !== 'login';
    $('#gate-signout').hidden = part !== 'denied';
    $('#gate-retry').hidden = part !== 'retry';
    sayGate(message, isError);
    if (part === 'login') $('#gate-email').focus();
    if (part === 'denied') $('#gate-signout').focus();
    if (part === 'retry') $('#gate-retry').focus();
}

function showPanel() {
    $('#gate').hidden = true;
    $('#panel').hidden = false;
}

/** Con la sesión del profesor lista, carga el contenido y abre el panel. */
async function enter(who) {
    // volvió a entrar después de caducar la sesión: el panel sigue como estaba
    if (professor?.id === who.id) {
        showPanel();
        return route();
    }
    showGate('wait', 'Cargando el panel…', false);
    await loadContent();
    professor = who;
    $('#account-name').textContent = `${who.name} (${who.email})`;
    showPanel();
    return route();
}

function gateFailed(error) {
    const problem = toApiError(error);
    if (problem.kind === 'account') return showGate('denied', problem.message);
    if (problem.kind === 'session') return showGate('login', problem.message);
    console.warn(error);
    return showGate('retry', adminError(problem).message);
}

async function start() {
    showGate('wait', 'Comprobando la sesión…', false);
    if (!globalThis.math || !globalThis.katex || !globalThis.supabase) {
        return showGate('retry', 'No se pudieron cargar KaTeX, math.js o Supabase. Revisa tu internet y vuelve a intentar.');
    }
    try {
        const who = await currentProfessor();
        if (who) await enter(who);
        else showGate('login');
    } catch (error) {
        gateFailed(error);
    }
    return undefined;
}

$('#gate-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const email = $('#gate-email').value.trim();
    const password = $('#gate-password').value;
    if (!email || !password) {
        $(email ? '#gate-password' : '#gate-email').focus();
        return sayGate(email ? 'Escribe tu contraseña.' : 'Escribe tu correo.');
    }
    sayGate('Entrando…', false);
    return busy($('#gate-submit'), sayGate, async () => {
        let who;
        try {
            who = await signInProfessor(email, password);
        } catch (error) {
            // correo o contraseña mal, o sin internet: se corrige aquí mismo
            if (toApiError(error).kind !== 'account') return sayGate(toApiError(error).message);
            return gateFailed(error);
        }
        $('#gate-password').value = '';
        try {
            return await enter(who);
        } catch (error) {
            return gateFailed(error);
        }
    });
});

async function signOut() {
    if (isDirty() && !await ask({ title: 'Hay cambios sin guardar', body: 'Si cierras la sesión, se pierden.', ok: 'Cerrar sesión' })) return;
    leaving = true;
    await signOutProfessor();
    // de cero: que no quede en la página nada de lo que se veía
    location.reload();
}

$('#gate-signout').addEventListener('click', signOut);
document.querySelectorAll('[data-signout]').forEach((button) => button.addEventListener('click', signOut));
$('#gate-retry').addEventListener('click', () => {
    // sin las librerías del CDN, solo recargar las vuelve a pedir
    if (globalThis.math && globalThis.katex && globalThis.supabase) start();
    else location.reload();
});
onSessionLost(() => showGate('login', 'Tu sesión terminó. Vuelve a entrar: lo que tenías abierto sigue aquí.'));

/* ================= Pestañas ================= */

const tabOf = (hash) => (TABS.includes(hash.slice(1)) ? hash.slice(1) : 'mazos');

function route() {
    tab = tabOf(location.hash);
    document.querySelectorAll('[data-view]').forEach((view) => { view.hidden = view.dataset.view !== tab; });
    document.querySelectorAll('[data-tab]').forEach((link) => {
        if (link.dataset.tab === tab) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
    });
    if (tab !== 'mazos') status($('#deck-status'), '');
    document.querySelectorAll('[popover]:popover-open').forEach((popover) => popover.hidePopover());
    showContent(tab);
    if (tab === 'clases') showLessons();
    if (tab === 'grupos') showGroups();
    if (tab === 'alumnos') showStudents();
    if (tab === 'ajustes') showSettings();
}

function go(next) {
    if (location.hash !== `#${next}`) location.hash = next;
    route();
}

initContent(go);
initLessons();
initGroups();
initStudents();
initSettings();

document.querySelectorAll('[popovertarget="syntax-help"]').forEach((button) => {
    button.addEventListener('click', (event) => {
        event.preventDefault();
        const help = $('#syntax-help');
        if (help.matches(':popover-open')) help.hidePopover();
        else place(help, button);
    });
});

document.addEventListener('keydown', (event) => {
    if (!(event.ctrlKey || event.metaKey) || event.key !== 'Enter' || $('#confirm').open || $('#panel').hidden) return;
    saveContent();
});

let leaving = false;
window.addEventListener('beforeunload', (event) => {
    if (!leaving && isDirty()) event.preventDefault();
});
window.addEventListener('hashchange', () => {
    if (professor && tabOf(location.hash) !== tab) route();
});

start();
