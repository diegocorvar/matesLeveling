/* «Ajustes»: tope diario, vigencia de los paquetes, puntajes, repetición espaciada y clases canceladas. */

import {
    countActivePacks, extendPacks, getExtensions, getPointRules, getSettings, savePointRules, saveSettings,
} from './admin-api.js';
import { createAttempt } from './admin-client.js';
import { $, ask, busy, el, failed, longDay, plural, status } from './admin-ui.js';
import { cleanSteps, mexicoDay } from './srs.js';

const RULES = ['first_try', 'after_almost', 'corrected', 'self_graded'];
const MAX_EXTENSION = 90;
/** Columnas de app_settings que edita «Repetición espaciada», y qué decir si el valor no vale. */
const SRS = {
    learning_steps: 'Los pasos de aprendizaje son retardos como «1m 10m»: un número y s, m, h o d.',
    graduating_interval_days: 'Los días al terminar los pasos van de 1 a 365.',
    easy_interval_days: 'Los días con «Fácil» van de 1 a 365.',
    relearning_steps: 'Los pasos al fallar son retardos como «10m»: un número y s, m, h o d.',
    starting_ease: 'La facilidad inicial va de 1.1 a 5.',
    min_ease: 'La facilidad mínima va de 1.1 a 5.',
    interval_modifier: 'El modificador va de 0.5 a 2.',
    new_card_order: 'Elige un orden para las nuevas.',
    learn_ahead_minutes: 'Los minutos que se adelantan van de 0 a 720.',
};
const say = (id) => (message, isError) => status($(id), message, isError);
const sayGeneral = say('#settings-status');
const sayPoints = say('#points-status');
const saySrs = say('#srs-status');
const sayExtend = say('#extend-status');
const attempt = createAttempt();
let saved = { general: null, points: null };

/** Un entero dentro del rango del propio campo, o null. */
function readInteger(input) {
    const value = Number(input.value);
    return input.value !== '' && Number.isInteger(value) && value >= Number(input.min) && value <= Number(input.max) ? value : null;
}

/** Un número con hasta dos decimales, que es lo que guarda la base. */
function readDecimal(input) {
    const value = Number(input.value);
    const valid = input.value !== '' && value >= Number(input.min) && value <= Number(input.max);
    return valid && Number(value.toFixed(2)) === value ? value : null;
}

const srs = (name) => $(`#srs-${name}`);

function readSrs(name) {
    const input = srs(name);
    if (input.type === 'text') return cleanSteps(input.value);
    if (input.type !== 'number') return input.value;
    return input.step === '1' ? readInteger(input) : readDecimal(input);
}

const general = () => ({ daily_card_limit: $('#set-limit'), class_pack_days: $('#set-days') });
const rule = (name) => $(`#rule-${name}`);

function fill() {
    for (const [key, input] of Object.entries(general())) input.value = saved.general[key];
    for (const name of RULES) rule(name).value = saved.points[name];
    fillSrs();
}

function fillSrs() {
    for (const name of Object.keys(SRS)) srs(name).value = saved.general[name];
}

function renderExtensions(rows) {
    $('#extensions').replaceChildren(...(rows.length ? rows.map((row) => el('li', {},
        el('span', { class: 'line-main' }, `+${plural(row.days, 'día')}${row.reason ? `: ${row.reason}` : ''}`),
        el('span', { class: 'line-extra' }, `${longDay(mexicoDay(new Date(row.created_at)))}, ${plural(row.packs, 'paquete')}`)))
        : [el('li', { class: 'auto-note' }, 'Todavía no se ha recorrido ninguna clase.')]));
}

export async function showSettings() {
    try {
        const [settings, points, extensions] = await Promise.all([getSettings(), getPointRules(), getExtensions()]);
        const clean = !settingsAreDirty();
        saved = { general: settings, points };
        // lo que se esté escribiendo no se pisa al volver a la pestaña
        if (clean) fill();
        renderExtensions(extensions);
        $('#settings-body').hidden = false;
        $('#settings-loading').hidden = true;
    } catch (error) {
        failed(error, (message) => {
            $('#settings-loading').hidden = false;
            $('#settings-loading').replaceChildren(message, ' ',
                el('button', { type: 'button', class: 'btn btn-solid', onclick: showSettings }, 'Reintentar'));
        });
    }
}

export function settingsAreDirty() {
    if (!saved.general) return false;
    return Object.entries(general()).some(([key, input]) => input.value !== String(saved.general[key]))
        || RULES.some((name) => rule(name).value !== String(saved.points[name]))
        || Object.keys(SRS).some((name) => srs(name).value !== String(saved.general[name]));
}

async function submitGeneral() {
    const limit = readInteger($('#set-limit'));
    const days = readInteger($('#set-days'));
    if (limit === null) return sayGeneral('Las tarjetas por día van de 1 a 100.', true);
    if (days === null) return sayGeneral('La vigencia va de 1 a 365 días.', true);
    saved.general = await saveSettings({ daily_card_limit: limit, class_pack_days: days });
    sayGeneral('Guardado. Los paquetes que ya existen conservan su fecha.');
}

async function submitPoints() {
    const values = Object.fromEntries(RULES.map((name) => [name, readInteger(rule(name))]));
    if (Object.values(values).includes(null)) return sayPoints('Cada puntaje es un entero de 0 a 100.', true);
    const changes = Object.fromEntries(Object.entries(values).filter(([name, value]) => value !== saved.points[name]));
    if (!Object.keys(changes).length) return sayPoints('No hay cambios que guardar.');
    try {
        await savePointRules(changes);
    } finally {
        saved.points = await getPointRules().catch(() => saved.points);
    }
    sayPoints('Guardado. Vale para las respuestas de ahora en adelante; los puntos ya ganados no cambian.');
}

async function submitSrs() {
    const values = Object.fromEntries(Object.keys(SRS).map((name) => [name, readSrs(name)]));
    const wrong = Object.keys(SRS).find((name) => values[name] === null);
    if (wrong) {
        srs(wrong).focus();
        return saySrs(SRS[wrong], true);
    }
    if (values.easy_interval_days < values.graduating_interval_days) return saySrs('«Fácil» no puede dar menos días que terminar los pasos.', true);
    if (values.starting_ease < values.min_ease) return saySrs('La facilidad inicial no puede ser menor que la mínima.', true);
    saved.general = await saveSettings(values);
    // los pasos se guardan ya ordenados: «1M, 10m» queda como «1m 10m»
    fillSrs();
    saySrs('Guardado. Vale desde la siguiente respuesta; lo que ya está programado no se mueve.');
}

async function submitExtension() {
    const days = readInteger($('#extend-days'));
    const reason = $('#extend-reason').value.trim();
    if (days === null) return sayExtend(`Los días van de 1 a ${MAX_EXTENSION}.`, true);
    const { total, future } = await countActivePacks(mexicoDay());
    if (!total) return sayExtend('Hoy no hay paquetes activos que recorrer.', true);
    const ok = await ask({
        title: `Recorrer ${plural(days, 'día')} a ${plural(total, 'paquete activo', 'paquetes activos')}`,
        body: [
            `Hoy hay ${plural(total, 'paquete activo', 'paquetes activos')} en todo el taller. Su último día se moverá ${plural(days, 'día')}.`,
            future ? `También ${future === 1 ? 'alcanza al comprado' : `alcanza a los ${future} comprados`} por adelantado.`
                : 'También alcanzaría a los comprados por adelantado; hoy no hay ninguno.',
            'No se puede deshacer: un error se corrige paquete por paquete.',
        ],
        ok: `Recorrer ${plural(days, 'día')}`,
    });
    if (!ok) return;
    const reached = await extendPacks(attempt.id({ days, reason }), days, reason);
    attempt.done();
    $('#extend-reason').value = '';
    sayExtend(`Listo: se ${reached === 1 ? 'recorrió 1 paquete' : `recorrieron ${reached} paquetes`} ${plural(days, 'día')}.`);
    renderExtensions(await getExtensions());
}

export function initSettings() {
    for (const [form, sayIn, action] of [
        ['#general-form', sayGeneral, submitGeneral], ['#points-form', sayPoints, submitPoints],
        ['#srs-form', saySrs, submitSrs], ['#extend-form', sayExtend, submitExtension],
    ]) {
        $(form).addEventListener('submit', (event) => {
            event.preventDefault();
            sayIn('');
            busy($('button[type=submit]', event.target), sayIn, action);
        });
    }
}
