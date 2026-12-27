/*
 * Celebraciones del Grimorio: un solo diálogo que presenta, paso a paso, los premios que el alumno
 * todavía no ha visto. Lo usan el inicio (con lo de get_pending_celebrations()), el final del estudio,
 * el Bestiario y los recorridos de dev/. Aquí no se consulta ni se guarda nada: celebrate() devuelve los
 * «refs» de lo mostrado para que la página los confirme, y un cofre lo abre la función que le pasen.
 *
 * Un evento es una fila de get_pending_celebrations(): { kind, source, amount, awarded_on, title,
 * description, rarity, icon_key, theme_key, refs }. Dos no vienen de ahí: «evolution» la arma pets.html con
 * { kind, species_key, stage, title, rarity, refs }, y «level_up», levelUp() de levels.js. La primera mitad son
 * funciones puras.
 */

import { CHIME, cryOf, sound } from './audio.js';
import { RARITIES, badgeSvg } from './achievement-emblems.js';
import { applyTheme, emblemSvg } from './ranks-theme.js';
import { ESSENCE_ICON, LAST_STAGE, PET_RARITIES, chestSprite, petSprite } from './bestiary.js';
import { levelHint } from './levels.js';
import { createCard, preloadCard } from './pet-card.js';
import { canAnimate, initGestures, initPetMotion } from './pet-motion.js';

/** Con más logros que estos a la vez, van todos en una sola tarjeta. */
export const MAX_SINGLE_ACHIEVEMENTS = 3;
/** Cofres que se abren en un mismo diálogo. Los demás esperan en el Bestiario. */
export const MAX_CHESTS = 3;

/** Carpetas de voces que puede pedir una celebración, para tenerlas listas. */
export const VOICE_FOLDERS = ['session/perfect', 'milestone/star', 'milestone/rank_up', 'milestone/achievement'];

const VOICES = {
    points_class: CHIME,
    perfect: 'session/perfect/perfecto',
    star: 'milestone/star/estrella_ganada',
    level_up: 'sfx/level/level_up',
    rank_up: 'milestone/rank_up/subiste_de_rango',
    achievement: 'milestone/achievement/logro',
    achievements: 'milestone/achievement/logro',
};

/** Lo que suena al llegar a una tarjeta, en orden. Un cofre cerrado espera a que lo toquen. */
export function soundsOf({ kind, species_key: key, stage }) {
    if (kind === 'chest') return [];
    return kind === 'evolution' ? [`sfx/evolution/evolve_s${stage}`, cryOf(key, stage)] : [VOICES[kind]];
}

/** Al tocarlo. */
export const shakeOf = ({ icon_key: type }) => `sfx/chest/shake_${type}`;

/** Al abrirse: la fanfarria de su rareza y el grito de la cría; si ya la conocía, los cristales de esencia. */
export const revealOf = ({ rarity, species_key: key, is_duplicate: repeated }) => [
    `sfx/chest/reveal_${rarity}`,
    repeated ? 'sfx/chest/essence_gain' : cryOf(key, 1),
];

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

/** Los eventos como tarjetas: iguales, salvo que muchos logros a la vez se juntan y sobran cofres. */
export function toSteps(events) {
    let chests = 0;
    const kept = events.filter((event) => event.kind !== 'chest' || ++chests <= MAX_CHESTS);
    const achievements = kept.filter((event) => event.kind === 'achievement');
    if (achievements.length <= MAX_SINGLE_ACHIEVEMENTS) return kept;
    return [
        ...kept.filter((event) => event.kind !== 'achievement'),
        { kind: 'achievements', items: achievements, refs: achievements.flatMap((event) => event.refs) },
    ];
}

/** Las tarjetas que faltan, con los logros que acaban de caer sumados a los que ya esperaban. */
export const withAchievements = (steps, unlocked) => toSteps([
    ...steps.flatMap((step) => step.items ?? [step]),
    ...unlocked.map((row) => ({ ...row, kind: 'achievement', refs: [`achievement:${row.key}`] })),
]);

/** Los puntos de clase que hay en esos eventos. */
export const classPoints = (events) => events
    .filter((event) => event.kind === 'points_class').reduce((sum, event) => sum + event.amount, 0);

/** Lo que va después de subir de nivel. */
const AFTER_LEVEL = new Set(['rank_up', 'chest', 'achievement']);

/** Los eventos con la subida de nivel en su sitio: después de las estrellas y antes del rango. level: levelUp() o null. */
export function withLevelUp(events, level) {
    if (!level) return events;
    const at = events.findIndex((event) => AFTER_LEVEL.has(event.kind));
    return at < 0 ? [...events, level] : [...events.slice(0, at), level, ...events.slice(at)];
}

const CHEST_ORIGIN = {
    daily: 'Por terminar tu sesión diaria.',
    extended: 'Por seguir estudiando con buena puntería.',
    perfect_upgrade: 'Tu Perfect lo subió de nivel.',
    admin_grant: 'Te lo dio el profe.',
    shop: 'Lo compraste con tu Polvo Estelar.',
};

/** Lo que salió de un cofre: «found» es la respuesta de openChest(). Una nueva se enseña en su carta. */
export function describeFind({ species_name: species, stage_name: name = species, description: lore = '', rarity, is_duplicate: repeated, essence, pity, is_equipped: equipped }) {
    const luck = pity ? `El seguro te garantizó una ${PET_RARITIES[pity].toLowerCase()}. ` : '';
    if (repeated) {
        return {
            title: 'Ya la conocías',
            name: species,
            tag: PET_RARITIES[rarity],
            essence: `+${essence} de Esencia`,
            text: `${luck}La repetida se volvió esencia.`,
        };
    }
    return {
        title: '¡Nueva especie!',
        name,
        species,
        tag: PET_RARITIES[rarity],
        lore,
        text: `${luck}${equipped ? 'Es tu familiar: tus puntos nuevos la harán crecer.' : 'Ya está en tu Bestiario.'}`,
    };
}

/** Los textos de una tarjeta. «spoken» sustituye al título en el lector de pantalla. */
export function describe({ kind, source, amount, awarded_on: dates, title, description, rarity, items, refs, stage, found, from, to }) {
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
    if (kind === 'level_up') {
        return {
            title: to.isMax ? '¡Nivel máximo!' : '¡Subiste de nivel!',
            levels: [`Nivel ${from.level}`, `Nivel ${to.level}`],
            spoken: `${to.isMax ? '¡Nivel máximo!' : '¡Subiste de nivel!'} Del ${from.level} al ${to.level}`,
            text: to.isMax ? 'Llegaste hasta arriba: no hay un nivel más alto.' : `${levelHint(to)}.`,
        };
    }
    if (kind === 'rank_up') return { title: '¡Subiste de rango!', name: title, text: 'Tu nuevo título en el Grimorio.' };
    if (kind === 'chest') return found ? describeFind(found) : {
        title: source === 'shop' ? 'Tu cofre está listo' : '¡Ganaste un cofre!', name: title, text: CHEST_ORIGIN[source],
    };
    if (kind === 'evolution') {
        return {
            title: '¡Evolucionó!',
            name: title,
            tag: `Etapa ${stage} de ${LAST_STAGE}`,
            text: stage === LAST_STAGE ? 'Llegó a su etapa máxima.' : 'Le queda una etapa más por descubrir.',
        };
    }
    if (kind === 'achievements') return { title: `¡${items.length} logros nuevos!`, text: '' };
    return { title: '¡Nuevo logro!', name: title, tag: RARITIES[rarity], text: description };
}

/** Lo que dice el aviso del inicio: «+15 pts, 1 Perfect, nivel 3, nuevo rango, 1 cofre por abrir y 2 logros». */
export function digest(events) {
    const total = (kind) => events.filter((event) => event.kind === kind).reduce((sum, event) => sum + (event.amount ?? 1), 0);
    const count = (n, one, many) => n > 0 && `${n} ${n === 1 ? one : many}`;
    const points = classPoints(events);
    const level = events.find((event) => event.kind === 'level_up');
    return LIST.format([
        points > 0 && `+${points} ${points === 1 ? 'pt' : 'pts'}`,
        count(total('perfect'), 'Perfect', 'Perfects'),
        count(total('star'), 'estrella', 'estrellas'),
        level && `nivel ${level.to.level}`,
        total('rank_up') > 0 && 'nuevo rango',
        count(total('chest'), 'cofre por abrir', 'cofres por abrir'),
        count(total('achievement'), 'logro', 'logros'),
    ].filter(Boolean));
}

/**
 * De lo pendiente, lo que acaba de ganar esa sesión («summary» es el de completeSession()). Lo que dio
 * el profesor se queda para el aviso del inicio.
 */
export function wonIn(summary, events) {
    const titles = new Set(summary.achievements.map((achievement) => achievement.title));
    return events.filter(({ kind, source, title, refs }) => {
        if (kind === 'rank_up') return summary.rankUp;
        if (kind === 'chest') return refs[0] === `chest:${summary.chest?.id}`;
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

/** Doce destellos alrededor, uno sí y uno no más largo. */
const RAYS = Array.from({ length: 12 }, (_, i) => `<path transform="rotate(${i * 30} 60 60)" d="M60 ${i % 2 ? 12 : 4}l2.500 14h-5Z"/>`).join('');

const ART = {
    perfect: ({ source }) => wave() + svg('0 0 120 120', SEALS[source], 'seal-art'),
    star: () => `<i class="warmth"></i>${svg('0 0 120 120', `${STAR_BODY}${glint(20, 30, 11)}${glint(101, 24, 8)}${glint(98, 98, 10)}`, 'star-art')}`,
    // la placa del nivel, como la del inicio pero en grande: el número de antes sale y entra el nuevo
    level_up: ({ from, to }) => `<i class="glow"></i>${svg('0 0 120 120', RAYS, 'rays')}${wave()}<div class="level-plate"><span>Nivel</span>`
        + `<b class="level-to">${to.level}</b><b class="level-from">${from.level}</b></div>`,
    rank_up: ({ theme_key: theme }) => `<i class="halo"></i>${wave(0)}${wave(1)}${SPARKS}${emblemSvg(theme)}`,
    achievement: (event) => shiningBadge(event),
    // cerrado, el cofre es el botón: es lo que hay que tocar
    chest: ({ icon_key: type, found }) => (found
        ? `<i class="glow"></i>${wave(0)}${wave(1)}${petSprite(found.species_key, 1)}`
        : `${wave(0)}${wave(1)}<button type="button" class="chest-button"><i class="chest-halo"></i>${chestSprite(type)}</button>`),
    // la etapa anterior, que se vuelve luz, y la nueva encima
    evolution: ({ species_key: key, stage }) => `<i class="glow"></i>${svg('0 0 120 120', RAYS, 'rays')}${wave(0)}${wave(1)}`
        + `<div class="evolving-from">${petSprite(key, stage - 1)}</div><div class="evolving-to">${petSprite(key, stage)}</div>`,
};

/* ---------- Diálogo ---------- */

export const MUTE_ICON = svg('0 0 24 24', '<path d="M4 9.5h3.5L13 5v14l-5.5-4.5H4z"/><path class="mute-on" d="M16.5 9a4.5 4.5 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/><path class="mute-off" d="M16.5 9.5l5 5M21.5 9.5l-5 5"/>');

const DIALOG = `
    <div class="celebration-head">
        <p class="celebration-count"></p>
        <button type="button" class="celebration-skip">Saltar</button>
        <button type="button" class="pet-pause" aria-label="Pausar a las criaturas"></button>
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

/** Cuándo se abre el acorde de cada evolución, en segundos: ahí aparece la nueva etapa. */
const BURST_AT = { 2: 0.65, 3: 1.1 };
const CHEST_HINT = 'Toca el cofre para abrirlo';

/** De un nivel al otro: el de antes, apagado, y el nuevo. */
function levelsLine([from, to]) {
    const line = create('p', 'celebration-name');
    line.append(create('span', 'level-before', from), ' → ', create('span', 'level-now', to));
    return line;
}

/** La barra de ese nivel: se llena y vuelve a empezar en el nuevo (--from y --to, de 0 a 1). */
function levelTrack({ from, to }) {
    const track = create('div', 'level-track');
    track.setAttribute('aria-hidden', 'true');
    track.style.setProperty('--from', from.progressPct / 100);
    track.style.setProperty('--to', to.progressPct / 100);
    track.append(create('span'));
    return track;
}

/** ¿Es una especie nueva recién salida? Esa va en su carta, la misma del Bestiario. */
const isNewSpecies = ({ found }) => Boolean(found && !found.is_duplicate);

/** La carta de una especie nueva, con «¡Nueva especie!» donde la ficha dice la etapa, y sin nada que elegir. */
function speciesCard({ found }, texts, animated) {
    const card = createCard('found', () => animated && canAnimate());
    card.show({ key: found.species_key, rarity: found.rarity, name: texts.species, description: texts.lore, stages: [texts.name] }, 1);
    card.part('stage').id = 'celebration-title';
    card.spot.querySelector('.pet-card-stage').textContent = texts.title;
    card.part('title').classList.add('celebration-name');
    card.part('species').textContent = `${texts.species}, etapa 1`;
    card.foot.append(create('p', 'pet-card-note', texts.text));
    return card;
}

/** Llena la zona central con una tarjeta y devuelve lo que hay que anunciar. */
function paint(stage, step, animated) {
    const texts = describe(step);
    const spoken = (...extra) => [texts.spoken ?? texts.title, texts.name, texts.species, texts.tag, texts.lore, texts.essence, texts.text, texts.note, ...extra]
        .filter(Boolean).map((text) => (/[.!?]$/.test(text) ? text : `${text}.`)).join(' ');
    const heading = step.kind === 'points_class' ? pointsTitle(step, texts, animated) : create('h2', '', texts.title);
    heading.id = 'celebration-title';
    const rarity = step.found?.rarity ?? step.rarity;
    stage.className = `celebration-step is-${step.kind.replaceAll('_', '-')}${step.found ? ' is-found' : ''}${isNewSpecies(step) ? ' is-card' : ''}${step.to?.isMax ? ' is-max' : ''}${rarity ? ` rarity-${rarity}` : ''}`;
    stage.removeAttribute('style');
    // el nivel máximo va en oro, sea cual sea el rango (.is-max)
    if (step.kind === 'rank_up' || (step.kind === 'level_up' && !step.to.isMax)) applyTheme(stage, step.theme_key);
    else delete stage.dataset.rank;
    if (step.kind === 'evolution') stage.style.setProperty('--burst', `${BURST_AT[step.stage]}s`);
    const sealed = isSealed(step);
    if (isNewSpecies(step)) {
        const card = speciesCard(step, texts, animated);
        stage.replaceChildren(card.spot);
        makeScrollable(stage);
        card.shine();
        return spoken();
    }

    const parts = [];
    if (ART[step.kind]) {
        const art = create('div', 'celebration-art');
        art.innerHTML = ART[step.kind](step);
        if (sealed) art.querySelector('.chest-button').setAttribute('aria-label', `Abrir ${step.title}`);
        else art.setAttribute('aria-hidden', 'true');
        parts.push(art);
    }
    const copy = create('div', 'celebration-copy');
    copy.append(heading);
    if (texts.name) copy.append(create('p', 'celebration-name', texts.name));
    if (texts.levels) copy.append(levelsLine(texts.levels), levelTrack(step));
    if (texts.tag) copy.append(create('p', 'celebration-tag', texts.tag));
    if (texts.essence) {
        const essence = create('p', 'celebration-essence');
        essence.innerHTML = ESSENCE_ICON;
        essence.append(texts.essence);
        copy.append(essence);
    }
    if (texts.text) copy.append(create('p', 'celebration-text', texts.text));
    if (texts.note) copy.append(create('p', 'celebration-text', texts.note));
    if (sealed) copy.append(create('p', 'celebration-hint', CHEST_HINT));
    parts.push(copy);
    if (step.items) parts.push(badgeList(step.items));
    stage.replaceChildren(...parts);
    makeScrollable(stage);
    return spoken(step.items?.map((item) => item.title).join(', '), sealed && CHEST_HINT);
}

/** Con la letra muy grande, o muchos logros, hay que poder desplazarlo con el teclado. */
function makeScrollable(stage) {
    stage.scrollTop = 0;
    const tall = stage.scrollHeight > stage.clientHeight + 1;
    stage.classList.toggle('is-tall', tall);
    if (tall) stage.tabIndex = 0;
    else stage.removeAttribute('tabindex');
}

/** Lo mínimo que se sacude un cofre, aunque el servidor conteste antes, y lo que se ve abierto. */
const SHAKE_MS = 700;
const BURST_MS = 420;
const isSealed = (step) => step.kind === 'chest' && !step.found;

/** Los gestos de la criatura de una carta recién salida, en cualquier página. Se encienden la primera vez que hacen falta. */
let lively = false;
function enliven() {
    if (lively) return;
    lively = true;
    initGestures({ hero: () => [...document.querySelectorAll('.celebration[data-motion="full"] .pet-card .sprite')] });
}

const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/**
 * Abre el diálogo con esos eventos y espera a que el alumno lo cierre: «Listo», «Saltar» o Escape.
 * Devuelve los refs de todos, vistos o saltados. chained: viene del final del estudio, así que la
 * primera voz espera a la del resultado, y la del Perfect sobra porque esa ya lo dice.
 * Un cofre se abre tocándolo; «Siguiente» no aparece hasta que se ve lo que traía.
 * openChest(id): pide abrir ese cofre y devuelve lo que salió; sin ella, los cofres no se muestran.
 * committed: el cofre se acaba de comprar y se abre ya; no se ofrece «Saltar» ni sirve Escape hasta que se abra o falle.
 * reducedMotion: solo para probar sin cambiar el sistema.
 */
export function celebrate(events, { chained = false, openChest = null, committed = false, reducedMotion = false } = {}) {
    let steps = toSteps(events.filter((event) => event.kind !== 'chest' || openChest));
    if (!steps.length) return Promise.resolve([]);
    const animated = !reducedMotion && !matchMedia('(prefers-reduced-motion: reduce)').matches;

    const dialog = create('dialog', 'celebration');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-labelledby', 'celebration-title');
    dialog.dataset.motion = animated ? 'full' : 'reduced';
    dialog.innerHTML = DIALOG;
    const $ = (selector) => dialog.querySelector(selector);
    const [stage, next, skip, pause, mute] = ['.celebration-step', '.celebration-next', '.celebration-skip', '.pet-pause', '.celebration-mute'].map($);
    const forgetPause = initPetMotion(pause);
    let index = 0;
    let opening = false;
    /** Un cofre recién comprado se abre ya: no hay «Saltar». Si falla al abrirse, sí, para no dejar a nadie encerrado. */
    let mustOpen = committed;

    /** El cofre cerrado, o el botón de avanzar. */
    const focusMain = () => (next.hidden ? $('.chest-button') : next).focus();

    function show() {
        const step = steps[index];
        const last = index === steps.length - 1;
        // la carta es más alta: el diálogo crece antes de pintarla y se queda así, para que el botón no vuelva a moverse
        if (isNewSpecies(step)) dialog.classList.add('has-card');
        const spoken = paint(stage, step, animated);
        const count = $('.celebration-count');
        count.replaceChildren();
        if (steps.length > 1) {
            const visible = create('span', '', `${index + 1} / ${steps.length}`);
            visible.setAttribute('aria-hidden', 'true');
            count.append(visible, create('span', 'sr-only', `Novedad ${index + 1} de ${steps.length}`));
        }
        // una criatura se mueve sin parar: hay que poder detenerla
        pause.hidden = !animated || !stage.querySelector('.is-pet');
        if (isNewSpecies(step)) enliven();
        const sealed = isSealed(step);
        next.textContent = last ? 'Listo' : 'Siguiente';
        next.hidden = sealed;
        // en la última, «Listo» hace lo mismo; un cofre cerrado se puede dejar para después
        skip.hidden = sealed ? mustOpen : last;
        $('[role=status]').textContent = spoken;
        focusMain();

        // un cofre suena al abrirse, no al llegar
        if (step.kind === 'chest') {
            if (index > 0 && sealed) sound.stop();
            return;
        }
        if (chained && step.kind === 'perfect') return;
        if (chained && index === 0) sound.follow(...soundsOf(step));
        else sound.play(...soundsOf(step));
    }

    /** Pide lo que hay dentro mientras se sacude, y lo enseña. Si falla, sigue cerrado y se puede repetir. */
    async function unseal() {
        if (opening) return;
        opening = true;
        const step = steps[index];
        const [button, chest, hint] = ['.chest-button', '.sprite.is-chest', '.celebration-hint'].map($);
        $('.celebration-error')?.remove();
        button.setAttribute('aria-disabled', 'true');
        hint.textContent = 'Abriendo…';
        $('[role=status]').textContent = 'Abriendo…';
        chest.dataset.state = animated ? 'opening' : 'cracked';
        sound.play(shakeOf(step));
        try {
            const request = openChest(step.refs[0].slice('chest:'.length)).then((found) => {
                sound.prepare(...revealOf(found));
                if (!found.is_duplicate) preloadCard(found.species_key, 1);
                return found;
            });
            const [found] = await Promise.all([request, animated && wait(SHAKE_MS)]);
            if (!dialog.open) return;
            // sin animación el cofre se abre enseguida: la fanfarria espera a que acabe la sacudida
            if (animated) sound.play(...revealOf(found));
            else sound.follow(...revealOf(found));
            if (animated) {
                stage.classList.add(`rarity-${found.rarity}`, 'is-bursting');
                chest.dataset.state = 'open';
                await wait(BURST_MS);
            }
            step.found = found;
            steps = [...steps.slice(0, index + 1), ...withAchievements(steps.slice(index + 1), found.new_achievements)];
            if (dialog.open) show();
        } catch (error) {
            console.warn(error);
            mustOpen = false;
            skip.hidden = false;
            chest.dataset.state = 'closed';
            button.removeAttribute('aria-disabled');
            hint.textContent = 'Toca el cofre para reintentar';
            const message = create('p', 'celebration-error', `${error.message} Tu cofre sigue guardado.`);
            message.setAttribute('role', 'alert');
            hint.before(message);
        } finally {
            opening = false;
        }
    }

    const renderMute = () => mute.setAttribute('aria-pressed', sound.muted);
    mute.addEventListener('click', () => {
        sound.muted = !sound.muted;
        renderMute();
    });
    skip.addEventListener('click', () => dialog.close());
    dialog.addEventListener('cancel', (event) => { if (mustOpen && isSealed(steps[index])) event.preventDefault(); });
    stage.addEventListener('click', ({ target }) => { if (target.closest('.chest-button')) unseal(); });
    next.addEventListener('click', () => {
        if (++index < steps.length) show();
        else dialog.close('done');
    });
    dialog.addEventListener('keydown', (event) => {
        // que un Enter mantenido no se salte las tarjetas
        if (event.key === 'Enter' && event.repeat) event.preventDefault();
        if (event.key !== 'Tab') return;
        const stops = [...dialog.querySelectorAll('button, [tabindex="0"]')].filter((node) => node.getClientRects().length);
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
            forgetPause();
            resolve(steps.flatMap((step) => step.refs));
        }, { once: true });
        document.body.append(dialog);
        renderMute();
        for (const step of steps) {
            if (isSealed(step)) sound.prepare(shakeOf(step), 'sfx/chest/essence_gain', ...Object.keys(PET_RARITIES).map((rarity) => `sfx/chest/reveal_${rarity}`));
            else sound.prepare(...soundsOf(step));
        }
        dialog.showModal();
        show();
    });
}
