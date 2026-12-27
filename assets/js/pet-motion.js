/*
 * El movimiento de las criaturas: los gestos (qué y cuándo lo decide pet-gestures.js) y el botón que las
 * detiene. Se mueven sin parar junto a otro contenido, así que hay que poder pausarlas (WCAG 2.2.2). La
 * pausa se recuerda entre páginas; con movimiento reducido no se mueven y el botón no sale (sprites.css).
 */

import { loadPetsPaused, savePetsPaused } from './storage.js';
import { GESTURES, TIMING, createGestureLoop, emoteSvg, isSleepy, pickEmote, pickGesture } from './pet-gestures.js';

const ICONS = '<svg class="pause-on" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 5h3.500v14H7zM13.500 5H17v14h-3.500z"/></svg>'
    + '<svg class="pause-off" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8 4.500v15l11.500-7.500z"/></svg>';

// quien importa las celebraciones sin navegador (las pruebas) no tiene matchMedia
const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
/** ¿Puede haber movimiento? No si se pidió reducirlo (en el sistema, o el que imitan los recorridos de dev/). Las criaturas, además, tampoco en pausa. */
export const canAnimate = () => !reducedMotion?.matches && document.body.dataset.motion !== 'reduced';
const allowed = () => canAnimate() && document.documentElement.dataset.pets !== 'paused';

/* ---------- Un gesto ---------- */

/** Lo que cada criatura está haciendo: sus animaciones y sus símbolos. */
const acting = new Map();

/** Deja a esa criatura (o a todas) en reposo, ya mismo. */
function settle(sprite) {
    for (const one of sprite ? [sprite] : [...acting.keys()]) {
        const { animations, extras } = acting.get(one) ?? { animations: [], extras: [] };
        acting.delete(one);
        for (const animation of animations) animation.cancel();
        for (const extra of extras) extra.remove();
        delete one.dataset.gesture;
    }
}

/** Un símbolo que sube desde la criatura; su recorrido está en sprites.css. */
function addExtra(sprite, className, html = '') {
    const node = document.createElement('span');
    node.className = className;
    node.setAttribute('aria-hidden', 'true');
    node.innerHTML = html;
    sprite.append(node);
    return node;
}

/**
 * La criatura hace ese gesto; lo que estuviera haciendo se corta. emote: el símbolo que lo acompaña.
 * flash: un destello con el color de su rareza. Devuelve si se movió.
 */
export function playGesture(sprite, name, { emote = null, flash = false } = {}) {
    if (!allowed()) return false;
    settle(sprite);
    const animations = [];
    const extras = [];
    const { duration, body, shadow, sparks } = GESTURES[name] ?? {};
    if (body) {
        animations.push(sprite.querySelector('.pixels').animate(body(Math.random() < 0.5 ? 1 : -1), duration));
        if (shadow) animations.push(sprite.animate(shadow(), { duration, pseudoElement: '::before' }));
        if (sparks) extras.push(...[1, 2, 3].map((i) => addExtra(sprite, `pet-spark is-${i}`, emoteSvg('spark'))));
    }
    if (flash) extras.push(addExtra(sprite, 'pet-flash'));
    if (emote) extras.push(addExtra(sprite, `pet-emote is-${emote}`, emoteSvg(emote)));

    const mine = { animations, extras };
    acting.set(sprite, mine);
    sprite.dataset.gesture = name ?? 'none';
    const all = [...animations, ...extras.flatMap((extra) => extra.getAnimations())];
    Promise.allSettled(all.map((animation) => animation.finished)).then(() => {
        if (acting.get(sprite) === mine) settle(sprite);
    });
    return true;
}

/** Al tocarla: salto alegre y destello. */
export const cheer = (sprite) => playGesture(sprite, 'cheer', { flash: true });

/* ---------- Por su cuenta ---------- */

const loops = [];
const canMove = () => allowed() && !document.hidden;
function syncMotion() {
    if (!canMove()) settle();
    for (const loop of loops) loop.sync();
}

let lastTouch = Date.now();
const onScreen = (sprite) => {
    const { top, bottom, width } = sprite.getBoundingClientRect();
    return width > 0 && bottom > 0 && top < innerHeight;
};
const pickOne = (list) => list[Math.floor(Math.random() * list.length)];

/**
 * Gestos al azar. hero() y grid() dicen, en ese momento, qué criaturas (.sprite) pueden hacerlos: de cada
 * lista se mueve una a la vez, y solo si se ve. Las de la colección van sin símbolos.
 */
export function initGestures({ hero, grid }) {
    for (const type of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'scroll']) {
        document.addEventListener(type, () => { lastTouch = Date.now(); }, { capture: true, passive: true });
    }
    const loop = (delay, sprites, discreet) => createGestureLoop({
        delay, canMove,
        play(last) {
            const sprite = pickOne(sprites().filter((one) => onScreen(one) && !acting.has(one)));
            if (!sprite) return null;
            const sleepy = !discreet && isSleepy(lastTouch, Date.now());
            const name = pickGesture(last, { flying: sprite.classList.contains('is-flying'), discreet, sleepy });
            // las chispas ya son bastante
            const emote = discreet || (GESTURES[name].sparks && !sleepy) ? null : pickEmote({ sleepy });
            playGesture(sprite, name, { emote });
            return name;
        },
    });
    if (hero) loops.push(loop(TIMING.hero, hero, false));
    if (grid) loops.push(loop(TIMING.grid, grid, true));
    document.addEventListener('visibilitychange', syncMotion);
    reducedMotion.addEventListener('change', syncMotion);
    syncMotion();
}

/* ---------- Pausa ---------- */

/** Los botones que hay en la página: el suyo y, mientras está abierto, el del diálogo de celebraciones. */
const pauseButtons = new Set();

function showPaused(paused) {
    document.documentElement.dataset.pets = paused ? 'paused' : 'moving';
    for (const button of pauseButtons) button.setAttribute('aria-pressed', paused);
    syncMotion();
}

/** Prepara un botón de pausa. Devuelve cómo olvidarlo, si se va antes que la página. */
export function initPetMotion(button) {
    button.innerHTML = ICONS;
    button.addEventListener('click', () => {
        const paused = document.documentElement.dataset.pets !== 'paused';
        savePetsPaused(paused);
        showPaused(paused);
    });
    pauseButtons.add(button);
    showPaused(loadPetsPaused());
    return () => pauseButtons.delete(button);
}
