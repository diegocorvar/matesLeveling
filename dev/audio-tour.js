/*
 * Recorrido local de las voces, con el audio.js de la app. Las secuencias llaman a las mismas
 * funciones que study.js y anotan lo que sonó de verdad, no lo que debería sonar.
 *
 *     http://127.0.0.1:5501/dev/audio-tour.html (Live Server)
 */

import { GAP_MS, POOLS, clipsOf, sound, voiceEvents } from '../assets/js/audio.js';

const $ = (selector) => document.querySelector(selector);
const KEY = 'matesLeveling.audioTour';
const MARKS = { ok: 'OK', cut: 'Sílabas cortadas', low: 'Volumen bajo', tone: 'Fuera de tono' };
const WHEN = {
    'card/correct': 'Acierto, o recordarla en autoevaluación',
    'card/corrected': 'Acierto de una que hoy fue fallo o «casi»',
    'card/almost': '«Casi», en general',
    'card/almost/simplify': '«Casi»: falta simplificar',
    'card/almost/format': '«Casi»: revisar la forma',
    'card/incorrect': 'Fallo',
    'session/perfect': 'Fin de la diaria sin fallos',
    'session/good': 'Fin: la mayoría a la primera',
    'session/ok': 'Fin: el resto',
    'session/comeback': 'Fin: corrigió lo que falló',
    'session/retry': 'Segundo fallo seguido de una tarjeta, o salir a medias',
    'milestone/star': 'Estrella semanal ganada',
    'milestone/rank_up': 'Subida de rango',
    'milestone/achievement': 'Uno o más logros nuevos, al final',
};
const clips = Object.keys(POOLS).flatMap(clipsOf);

/* ---------- Lo anotado ---------- */

let notes = {};
try { notes = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { /* sin notas guardadas */ }

function note(clip, change) {
    notes[clip] = { ...notes[clip], ...change };
    try { localStorage.setItem(KEY, JSON.stringify(notes)); } catch { /* sin espacio: solo no se recuerda */ }
}

/* ---------- Reproducción ---------- */

const say = (message) => { $('#status').textContent = message; };
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
/** Cambia con cada reproducción nueva: la anterior se entera y no sigue. */
let turn = 0;
let playing = null;
let heard = [];
let quietSince = 0;

voiceEvents.addEventListener('start', ({ detail }) => {
    playing = detail;
    heard.push(detail);
    say(`Suena ${detail}`);
    const row = document.querySelector(`[data-clip="${detail}"]`);
    row.classList.add('is-playing');
    if (auto) row.scrollIntoView({ block: 'center' });
});
voiceEvents.addEventListener('end', ({ detail }) => {
    playing = null;
    quietSince = performance.now();
    document.querySelector(`[data-clip="${detail}"]`).classList.remove('is-playing');
});

/** Hasta que no suene nada, ni quede otra voz encadenada. */
async function silence(gap) {
    do await wait(40); while (playing || performance.now() - quietSince < gap);
}

/** Interrumpe lo que hubiera y dice si se puede reproducir. */
function begin() {
    turn++;
    sound.stop();
    setAuto(false);
    if (sound.muted) say('Las voces están silenciadas.');
    return !sound.muted;
}

let auto = false;
function setAuto(on) {
    auto = on;
    $('#auto').textContent = on ? 'Detener' : 'Recorrido automático';
}

$('#auto').addEventListener('click', async () => {
    const wasOn = auto;
    if (!begin() || wasOn) return wasOn && say('Detenido.');
    const mine = turn;
    setAuto(true);
    for (const clip of clips) {
        sound.play(clip);
        await silence(0);
        if (turn !== mine) return undefined;
        await wait(Math.max(0, Number($('#pause').value) || 0));
        if (turn !== mine) return undefined;
    }
    setAuto(false);
    return say(`Recorrido terminado: ${clips.length} audios.`);
});

$('#mute').addEventListener('click', () => {
    sound.muted = !sound.muted;
    if (sound.muted) begin();
    else say('');
    renderMute();
});
const renderMute = () => $('#mute').setAttribute('aria-pressed', sound.muted);

/* ---------- Secuencias ---------- */

const RIGHT = () => sound.verdict(false);
const good = { firstTry: 4, corrected: 1, evaluable: 6, flawless: false, kind: 'daily', stars: 0 };
const perfect = { firstTry: 5, corrected: 0, evaluable: 5, flawless: true, kind: 'daily', stars: 0 };

/** Lo de un mismo grupo se encadena; entre grupos se espera, como al pasar a otra tarjeta. */
const SEQUENCES = [
    {
        name: 'Acierto y subida de rango',
        groups: [[RIGHT, () => sound.sessionEnd(good, { rankUp: true })]],
        expect: ['card/correct', 'session/good', 'milestone/rank_up'],
    },
    {
        name: 'Acierto y estrella semanal',
        groups: [[RIGHT, () => sound.sessionEnd({ ...good, stars: 1 })]],
        expect: ['card/correct', 'session/good', 'milestone/star'],
    },
    {
        name: 'Acierto, subida de rango y estrella',
        groups: [[RIGHT, () => sound.sessionEnd({ ...good, stars: 1 }, { rankUp: true })]],
        expect: ['card/correct', 'session/good', 'milestone/rank_up', 'milestone/star'],
    },
    {
        name: 'Sesión diaria perfecta y subida de rango',
        groups: [[RIGHT, () => sound.sessionEnd(perfect, { rankUp: true })]],
        expect: ['card/correct', 'session/perfect', 'milestone/rank_up'],
    },
    {
        name: 'Acierto y logro nuevo',
        groups: [[RIGHT, () => sound.sessionEnd({ ...good, achievements: ['margin'] })]],
        expect: ['card/correct', 'session/good', 'milestone/achievement'],
    },
    {
        name: 'Perfecta, subida de rango, estrella y dos logros',
        note: 'Los logros suenan una sola vez, al final.',
        groups: [[RIGHT, () => sound.sessionEnd({ ...perfect, stars: 1, achievements: ['sunrise', 'clean_page'] }, { rankUp: true })]],
        expect: ['card/correct', 'session/perfect', 'milestone/rank_up', 'milestone/star', 'milestone/achievement'],
    },
    {
        name: 'Sesión extendida perfecta',
        note: 'Nunca dice Perfect.',
        groups: [[RIGHT, () => sound.sessionEnd({ ...perfect, kind: 'extended' })]],
        expect: ['card/correct', 'session/good'],
    },
    {
        name: 'Un fallo y luego corregido',
        note: 'Termina en remontada, nunca en ánimo de «retry».',
        groups: [
            [() => sound.verdict(true)],
            [() => sound.verdict(false, 'failed'), () => sound.sessionEnd({ ...good, firstTry: 0, evaluable: 2 })],
        ],
        expect: ['card/incorrect', 'card/corrected', 'session/comeback'],
    },
    {
        name: 'Dos fallos seguidos en la misma tarjeta',
        groups: [[() => sound.verdict(true)], [() => sound.verdict(true, 'failed')]],
        expect: ['card/incorrect', 'session/retry'],
    },
    {
        name: 'Autoevaluación «Otra vez»',
        note: 'Siempre «ups».',
        groups: [[() => sound.verdict(true, undefined, { selfGraded: true })]],
        expect: ['card/incorrect'],
        only: 'card/incorrect/ups',
    },
];

const folderOf = (clip) => clip.slice(0, clip.lastIndexOf('/'));

async function playSequence({ groups, expect, only }, result) {
    if (!begin()) return;
    const mine = turn;
    heard = [];
    result.className = 'sequence-result';
    result.textContent = 'Sonando…';
    for (const group of groups) {
        for (const step of group) step();
        await silence(GAP_MS + 200);
        if (turn !== mine) {
            result.textContent = 'Interrumpida.';
            return;
        }
    }
    const ok = heard.map(folderOf).join() === expect.join() && (!only || heard.every((clip) => clip === only));
    result.classList.add(ok ? 'is-ok' : 'is-bad');
    result.textContent = `${ok ? 'Correcta' : 'No coincide'}: ${heard.join(' → ')}`;
    say(ok ? 'Secuencia correcta.' : 'La secuencia no coincide.');
}

/* ---------- Pintado ---------- */

function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
        if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
        else node.setAttribute(key, value);
    }
    node.append(...children);
    return node;
}

function playButton(label, onclick) {
    const button = el('button', { type: 'button', class: 'play', 'aria-label': label, onclick });
    button.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M3 1.5v13l11-6.5z"/></svg>';
    return button;
}

$('#sequences').append(...SEQUENCES.map((sequence) => {
    const result = el('p', { class: 'sequence-result' });
    const path = `${sequence.expect.join(' → ')}${sequence.note ? `. ${sequence.note}` : ''}`;
    return el('li', {},
        playButton(`Reproducir: ${sequence.name}`, () => playSequence(sequence, result)),
        el('div', {}, el('p', { class: 'sequence-name' }, sequence.name), el('p', {}, path), result));
}));

function clipRow(clip) {
    const name = clip.slice(clip.lastIndexOf('/') + 1);
    const saved = notes[clip] ?? {};
    const text = el('input', {
        type: 'text', maxlength: 200, placeholder: 'Nota', 'aria-label': `Nota de ${name}`,
        oninput: (event) => note(clip, { text: event.target.value }),
    });
    text.value = saved.text ?? '';
    const marks = el('fieldset', { class: 'marks' }, el('legend', { class: 'sr-only' }, `Cómo suena ${name}`));
    for (const [value, label] of Object.entries(MARKS)) {
        const radio = el('input', { type: 'radio', name: clip, value, onchange: () => note(clip, { mark: value }) });
        radio.checked = saved.mark === value;
        marks.append(el('label', {}, radio, label));
    }
    return el('div', { class: 'clip', 'data-clip': clip },
        playButton(`Reproducir ${name}`, () => { if (begin()) sound.play(clip); }),
        el('div', {}, el('p', { class: 'clip-name' }, name), el('p', { class: 'clip-path' }, `assets/audio/${clip}.mp3`)),
        el('p', { class: 'clip-time' }, '…'),
        marks,
        text);
}

$('#total').textContent = clips.length;
$('#groups').append(...Object.keys(POOLS).map((folder) => el('div', {},
    el('h3', {}, folder, el('small', {}, WHEN[folder] ?? '')),
    ...clipsOf(folder).map(clipRow))));

/* ---------- Duración ---------- */

const durations = {};
await Promise.all(clips.map(async (clip) => {
    const cell = document.querySelector(`[data-clip="${clip}"] .clip-time`);
    try {
        const response = await fetch(new URL(`../assets/audio/${clip}.mp3`, import.meta.url));
        if (!response.ok) throw new Error(response.status);
        const buffer = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(await response.arrayBuffer());
        durations[clip] = Math.round(buffer.duration * 1000);
        cell.textContent = `${durations[clip]} ms`;
    } catch {
        cell.textContent = 'No abre';
    }
}));

/* ---------- Reporte ---------- */

function report() {
    const wrong = clips.filter((clip) => notes[clip]?.mark && notes[clip].mark !== 'ok');
    const checked = clips.filter((clip) => notes[clip]?.mark).length;
    const cell = (text) => text.replaceAll('|', '/').trim();
    return {
        count: wrong.length,
        text: [
            `Audios por corregir: ${wrong.length} (revisados ${checked} de ${clips.length})`, '',
            '| Audio | Problema | Nota | Duración |', '|---|---|---|---|',
            ...wrong.map((clip) => `| \`assets/audio/${clip}.mp3\` | ${MARKS[notes[clip].mark]} | ${cell(notes[clip].text ?? '')} | ${durations[clip] ?? '?'} ms |`),
        ].join('\n'),
    };
}

$('#copy').addEventListener('click', async () => {
    const { count, text } = report();
    $('#report').hidden = true;
    if (!count) return say('Ningún audio está marcado con problema.');
    try {
        await navigator.clipboard.writeText(text);
        return say(`Reporte copiado: ${count} ${count === 1 ? 'audio' : 'audios'}.`);
    } catch {
        // sin permiso del portapapeles: queda a la vista para copiarlo a mano
        $('#report').value = text;
        $('#report').hidden = false;
        $('#report').select();
        return say('No se pudo copiar solo: cópialo de aquí abajo.');
    }
});

sound.init();
renderMute();
document.documentElement.dataset.ready = 'true';
