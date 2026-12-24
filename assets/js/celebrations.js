/*
 * Celebraciones del Grimorio: un solo diálogo que presenta, paso a paso, los premios que el alumno
 * todavía no ha visto. Lo usan el inicio (con lo de get_pending_celebrations()), el final del estudio
 * y dev/celebrations-tour.html. Aquí no se consulta ni se guarda nada: celebrate() devuelve los «refs»
 * de lo mostrado para que la página los confirme.
 *
 * Un evento es una fila de get_pending_celebrations(): { kind, source, amount, awarded_on, title,
 * description, rarity, icon_key, theme_key, refs }. La primera mitad son funciones puras.
 */

import { CHIME, sound } from './audio.js';
import { RARITIES, badgeSvg } from './achievement-emblems.js';
import { applyTheme, emblemSvg } from './ranks-theme.js';

/** Con más logros que estos a la vez, van todos en una sola tarjeta. */
export const MAX_SINGLE_ACHIEVEMENTS = 3;

/** Carpetas de voces que puede pedir una celebración, para tenerlas listas. */
export const VOICE_FOLDERS = ['session/perfect', 'milestone/star', 'milestone/rank_up', 'milestone/achievement'];

const VOICES = {
    points_class: CHIME,
    perfect: 'session/perfect/perfecto',
    star: 'milestone/star/estrella_ganada',
    rank_up: 'milestone/rank_up/subiste_de_rango',
    achievement: 'milestone/achievement/logro',
    achievements: 'milestone/achievement/logro',
};

/* ---------- Qué se muestra ---------- */

const DAY = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const LIST = new Intl.ListFormat('es', { type: 'conjunction' });

/** «el 23 de diciembre», «el 21 y el 23 de diciembre» o «del 18 al 23 de diciembre». */
export function dayRange(dates) {
    const days = [...new Set(dates)].sort();
    const label = (day) => DAY.format(new Date(`${day}T12:00:00Z`));
    const last = label(days.at(-1));
    if (days.length === 1) return `el ${last}`;
    const sameMonth = days[0].slice(0, 7) === days.at(-1).slice(0, 7);
    const first = sameMonth ? Number(days[0].slice(8)) : label(days[0]);
    return days.length === 2 ? `el ${first} y el ${last}` : `del ${first} al ${last}`;
}

/** Los eventos como tarjetas: iguales, salvo que muchos logros a la vez se juntan. */
export function toSteps(events) {
    const achievements = events.filter((event) => event.kind === 'achievement');
    if (achievements.length <= MAX_SINGLE_ACHIEVEMENTS) return events;
    return [
        ...events.filter((event) => event.kind !== 'achievement'),
        { kind: 'achievements', items: achievements, refs: achievements.flatMap((event) => event.refs) },
    ];
}

/** Los textos de una tarjeta. «spoken» sustituye al título en el lector de pantalla. */
export function describe({ kind, source, amount, awarded_on: dates, title, description, rarity, items, refs }) {
    const one = amount === 1;
    if (kind === 'points_class') {
        return {
            title: `+${amount} ${one ? 'pt' : 'pts'} en clase`,
            spoken: `${amount} ${one ? 'punto' : 'puntos'} más en clase`,
            text: `${one ? 'Sumado' : 'Sumados'} por el profe ${dayRange(dates)}.`,
            note: refs.length > 1 ? `${refs.length} premios en clase` : '',
        };
    }
    if (kind === 'perfect') {
        const where = source === 'app' ? 'en la app' : 'de clase';
        const given = one ? 'Te lo dio' : 'Te los dio';
        return {
            title: one ? `Perfect ${where}` : `${amount} Perfects ${where}`,
            text: source === 'app' ? `${one ? 'Una sesión' : 'Sesiones'} sin ningún error, ${dayRange(dates)}.` : `${given} el profe ${dayRange(dates)}.`,
        };
    }
    if (kind === 'star') {
        const [weekly, granted, won, given] = one
            ? ['Estrella semanal', 'Otorgada en clase', 'La ganaste', 'Te la dio']
            : ['Estrellas semanales', 'Otorgadas en clase', 'Las ganaste', 'Te las dio'];
        return {
            title: one ? '¡Ganaste una estrella!' : `¡Ganaste ${amount} estrellas!`,
            tag: source === 'app' ? weekly : granted,
            text: source === 'app' ? `${won} con tus días activos, ${dayRange(dates)}.` : `${given} el profe ${dayRange(dates)}.`,
        };
    }
    if (kind === 'rank_up') return { title: '¡Subiste de rango!', name: title, text: 'Tu nuevo título en el Grimorio.' };
    if (kind === 'achievements') return { title: `¡${items.length} logros nuevos!`, text: '' };
    return { title: '¡Nuevo logro!', name: title, tag: RARITIES[rarity], text: description };
}

/** Lo que dice el aviso del inicio: «+15 pts, 1 Perfect, nuevo rango y 2 logros». */
export function digest(events) {
    const total = (kind) => events.filter((event) => event.kind === kind).reduce((sum, event) => sum + (event.amount ?? 1), 0);
    const count = (n, one, many) => n > 0 && `${n} ${n === 1 ? one : many}`;
    const points = total('points_class');
    return LIST.format([
        points > 0 && `+${points} ${points === 1 ? 'pt' : 'pts'}`,
        count(total('perfect'), 'Perfect', 'Perfects'),
        count(total('star'), 'estrella', 'estrellas'),
        total('rank_up') > 0 && 'nuevo rango',
        count(total('achievement'), 'logro', 'logros'),
    ].filter(Boolean));
}

/**
 * De lo pendiente, lo que acaba de ganar esa sesión («summary» es el de completeSession()). Lo que dio
 * el profesor se queda para el aviso del inicio.
 */
export function wonIn(summary, events) {
    const titles = new Set(summary.achievements.map((achievement) => achievement.title));
    return events.filter(({ kind, source, title }) => {
        if (kind === 'rank_up') return summary.rankUp;
        if (kind === 'achievement') return titles.has(title);
        return source === 'app' && Boolean(kind === 'perfect' ? summary.perfect : summary.stars);
    });
}

/* ---------- Dibujos ---------- */

const svg = (viewBox, body, className = '') => (
    `<svg class="${className}" viewBox="${viewBox}" aria-hidden="true" focusable="false">${body}</svg>`
);
const CHECK = 'M37 62l16 16 31-36';
const wave = (turn = 0) => `<i class="wave" style="--turn:${turn}"></i>`;

/** Contorno de lacre: un círculo que se derramó un poco. */
const WAX = (() => {
    const at = [54, 49, 53, 57, 50, 52, 48, 55, 51, 56, 49, 52].map((radius, i) => {
        const angle = (Math.PI * i) / 6;
        return [60 + radius * Math.cos(angle), 60 + radius * Math.sin(angle)];
    });
    const middle = ([a, b], [x, y]) => `${((a + x) / 2).toFixed(1)} ${((b + y) / 2).toFixed(1)}`;
    return `M${middle(at.at(-1), at[0])}${at.map((point, i) => (
        `Q${point.map((n) => n.toFixed(1)).join(' ')} ${middle(point, at[(i + 1) % at.length])}`)).join('')}Z`;
})();

/** De clase: lacre del profe. De la app: sello de tinta. */
const SEALS = {
    class: `<path class="seal-wax" d="${WAX}"/><circle class="seal-press" cx="60" cy="60" r="39"/><path class="seal-mark" d="${CHECK}"/>`,
    app: `<circle class="seal-ink" cx="60" cy="60" r="52"/><circle class="seal-ink is-thin" cx="60" cy="60" r="43"/><path class="seal-ink is-mark" d="${CHECK}"/>`,
};

const STAR = Array.from({ length: 10 }, (_, i) => {
    const [radius, angle] = [i % 2 ? 23 : 52, (Math.PI * i) / 5 - Math.PI / 2];
    return [60 + radius * Math.cos(angle), 63 + radius * Math.sin(angle)].map((n) => n.toFixed(1)).join(' ');
});
const glint = (x, y, r) => `<path class="glint" d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z"/>`;
/** Cinco puntas, con media cara de cada una en sombra. */
const STAR_BODY = `<g class="star-body"><path class="star-face" d="M${STAR.join('L')}Z"/>`
    + `<path class="star-shade" d="${[0, 2, 4, 6, 8].map((i) => `M60 63L${STAR[i]}L${STAR[(i + 1) % 10]}Z`).join('')}"/></g>`;

let serial = 0;
/** El sello del logro, con un brillo recortado a la silueta de su rareza. */
function shiningBadge(event) {
    const badge = badgeSvg(event);
    const [frame] = /<(?:path|circle) class="emblem-frame"[^>]*>/.exec(badge);
    const id = `brillo${++serial}`;
    return badge
        .replaceAll(/<(path|circle) /g, '<$1 pathLength="1" ')
        .replace('</svg>', `<clipPath id="${id}">${frame.replace(' class="emblem-frame"', '')}</clipPath>`
            + `<g clip-path="url(#${id})"><path class="shine" d="M-14 0H-2L-14 48H-26Z"/></g></svg>`);
}

const SPARKS = Array.from({ length: 12 }, (_, i) => `<i class="spark" style="--angle:${i * 30 + 15}deg;--far:${i % 2 ? 1 : 0.78}"></i>`).join('');

const ART = {
    perfect: ({ source }) => wave() + svg('0 0 120 120', SEALS[source], 'seal-art'),
    star: () => `<i class="warmth"></i>${svg('0 0 120 120', `${STAR_BODY}${glint(20, 30, 11)}${glint(101, 24, 8)}${glint(98, 98, 10)}`, 'star-art')}`,
    rank_up: ({ theme_key: theme }) => `<i class="halo"></i>${wave(0)}${wave(1)}${SPARKS}${emblemSvg(theme)}`,
    achievement: (event) => shiningBadge(event),
};

/* ---------- Diálogo ---------- */

const MUTE_ICON = svg('0 0 24 24', '<path d="M4 9.5h3.5L13 5v14l-5.5-4.5H4z"/><path class="mute-on" d="M16.5 9a4.5 4.5 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/><path class="mute-off" d="M16.5 9.5l5 5M21.5 9.5l-5 5"/>');

const DIALOG = `
    <div class="celebration-head">
        <p class="celebration-count"></p>
        <button type="button" class="celebration-skip">Saltar</button>
        <button type="button" class="celebration-mute" aria-label="Silenciar voces">${MUTE_ICON}</button>
    </div>
    <div class="celebration-step"></div>
    <button type="button" class="big-button celebration-next"></button>
    <p class="sr-only" role="status"></p>`;

function create(tag, className = '', text = '') {
    const element = document.createElement(tag);
    if (className) element.className = className;
    element.textContent = text;
    return element;
}

/** El número sube desde cero mientras se anota. El lector de pantalla lee el total desde el principio. */
function countUp(figure, total) {
    const began = performance.now();
    const tick = (now) => {
        const progress = Math.min(1, Math.max(0, (now - began) / 700));
        figure.textContent = `+${Math.round(total * (1 - (1 - progress) ** 3))}`;
        if (progress < 1 && figure.isConnected) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
}

function pointsTitle(step, texts, animated) {
    const heading = create('h2');
    const shown = create('span', 'celebration-total');
    shown.setAttribute('aria-hidden', 'true');
    const figure = create('b', '', `+${step.amount}`);
    shown.append(figure, ` ${texts.title.replace(/^\S+ /, '')}`);
    heading.append(shown, create('span', 'sr-only', texts.spoken));
    if (animated) countUp(figure, step.amount);
    return heading;
}

function badgeList(items) {
    const list = create('ul', 'celebration-list');
    list.append(...items.map((item, i) => {
        const row = create('li', `rarity-${item.rarity}`);
        row.style.setProperty('--turn', Math.min(i, 6));
        row.innerHTML = badgeSvg(item);
        const text = create('p');
        text.append(create('strong', '', item.title), create('span', 'celebration-tag', RARITIES[item.rarity]));
        row.append(text);
        return row;
    }));
    return list;
}

/** Llena la zona central con una tarjeta y devuelve lo que hay que anunciar. */
function paint(stage, step, animated) {
    const texts = describe(step);
    const heading = step.kind === 'points_class' ? pointsTitle(step, texts, animated) : create('h2', '', texts.title);
    heading.id = 'celebration-title';
    stage.className = `celebration-step is-${step.kind.replaceAll('_', '-')}${step.rarity ? ` rarity-${step.rarity}` : ''}`;
    stage.removeAttribute('style');
    if (step.kind === 'rank_up') applyTheme(stage, step.theme_key);
    else delete stage.dataset.rank;

    const parts = [];
    if (ART[step.kind]) {
        const art = create('div', 'celebration-art');
        art.setAttribute('aria-hidden', 'true');
        art.innerHTML = ART[step.kind](step);
        parts.push(art);
    }
    const copy = create('div', 'celebration-copy');
    copy.append(heading);
    if (texts.name) copy.append(create('p', 'celebration-name', texts.name));
    if (texts.tag) copy.append(create('p', 'celebration-tag', texts.tag));
    if (texts.text) copy.append(create('p', 'celebration-text', texts.text));
    if (texts.note) copy.append(create('p', 'celebration-text', texts.note));
    parts.push(copy);
    if (step.items) parts.push(badgeList(step.items));
    stage.replaceChildren(...parts);
    stage.scrollTop = 0;
    // con la letra muy grande, o muchos logros, hay que poder desplazarlo con el teclado
    if (stage.scrollHeight > stage.clientHeight + 1) stage.tabIndex = 0;
    else stage.removeAttribute('tabindex');

    const names = step.items?.map((item) => item.title).join(', ');
    return [texts.spoken ?? texts.title, texts.name, texts.tag, texts.text, texts.note, names]
        .filter(Boolean).map((text) => (/[.!?]$/.test(text) ? text : `${text}.`)).join(' ');
}

/**
 * Abre el diálogo con esos eventos y espera a que el alumno lo cierre: «Listo», «Saltar» o Escape.
 * Devuelve los refs de todos, vistos o saltados. chained: viene del final del estudio, así que la
 * primera voz espera a la del resultado, y la del Perfect sobra porque esa ya lo dice.
 * reducedMotion: solo para probar sin cambiar el sistema.
 */
export function celebrate(events, { chained = false, reducedMotion = false } = {}) {
    const steps = toSteps(events);
    if (!steps.length) return Promise.resolve([]);
    const animated = !reducedMotion && !matchMedia('(prefers-reduced-motion: reduce)').matches;

    const dialog = create('dialog', 'celebration');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-labelledby', 'celebration-title');
    dialog.dataset.motion = animated ? 'full' : 'reduced';
    dialog.innerHTML = DIALOG;
    const $ = (selector) => dialog.querySelector(selector);
    const [stage, next, skip, mute] = ['.celebration-step', '.celebration-next', '.celebration-skip', '.celebration-mute'].map($);
    let index = 0;

    function show() {
        const step = steps[index];
        const last = index === steps.length - 1;
        const spoken = paint(stage, step, animated);
        const count = $('.celebration-count');
        count.replaceChildren();
        if (steps.length > 1) {
            const visible = create('span', '', `${index + 1} / ${steps.length}`);
            visible.setAttribute('aria-hidden', 'true');
            count.append(visible, create('span', 'sr-only', `Novedad ${index + 1} de ${steps.length}`));
        }
        next.textContent = last ? 'Listo' : 'Siguiente';
        // en la última, «Listo» hace lo mismo
        skip.hidden = last;
        $('[role=status]').textContent = spoken;

        if (chained && step.kind === 'perfect') return;
        if (chained && index === 0) sound.follow(VOICES[step.kind]);
        else sound.play(VOICES[step.kind]);
    }

    const renderMute = () => mute.setAttribute('aria-pressed', sound.muted);
    mute.addEventListener('click', () => {
        sound.muted = !sound.muted;
        renderMute();
    });
    skip.addEventListener('click', () => dialog.close());
    next.addEventListener('click', () => {
        if (++index < steps.length) show();
        else dialog.close('done');
    });
    dialog.addEventListener('keydown', (event) => {
        // que un Enter mantenido no se salte las tarjetas
        if (event.key === 'Enter' && event.repeat) event.preventDefault();
        if (event.key !== 'Tab') return;
        const stops = [...dialog.querySelectorAll('button:not([hidden]), [tabindex="0"]')];
        const edge = event.shiftKey ? stops[0] : stops.at(-1);
        if (document.activeElement !== edge) return;
        event.preventDefault();
        (event.shiftKey ? stops.at(-1) : stops[0]).focus();
    });

    return new Promise((resolve) => {
        dialog.addEventListener('close', () => {
            // al saltar se calla; con «Listo», la última voz termina
            if (dialog.returnValue !== 'done') sound.stop();
            dialog.remove();
            resolve(steps.flatMap((step) => step.refs));
        }, { once: true });
        document.body.append(dialog);
        renderMute();
        dialog.showModal();
        show();
        next.focus();
    });
}
