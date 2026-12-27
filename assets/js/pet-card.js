/*
 * La carta de una especie: la misma en la ficha del Bestiario (pets.js) y al descubrirla en un cofre
 * (celebrations.js). Aquí están su marcado y su movimiento; el dibujo, en pet-card.css. Se inclina hacia el cursor
 * con un reflejo que lo sigue, y un destello la cruza una vez al mostrarla o al tocar a la criatura. Todo responde a
 * quien la mira y se detiene solo. En el teléfono no hay inclinación, solo el destello.
 */

import { cryOf, sound } from './audio.js';
import { PET_RARITIES, cardArt, petSprite } from './bestiary.js';
import { cheer } from './pet-motion.js';

/** Cuánto se inclina, como mucho, en grados. */
export const MAX_TILT = 6;

const clamp = (value) => Math.min(Math.max(value, 0), 1);

/**
 * Hacia dónde mira la carta con el cursor en ese punto (x, y de 0 a 1 desde la esquina de arriba a la izquierda).
 * La orilla más cercana al cursor se hunde. shine: en qué parte del reflejo va, de 0 a 100.
 */
export function tiltAt(x, y) {
    const [left, top] = [clamp(x), clamp(y)];
    return { x: (0.5 - top) * 2 * MAX_TILT, y: (left - 0.5) * 2 * MAX_TILT, shine: (left + top) * 50 };
}

/** Una criatura que se puede tocar: suena en esa etapa. name es el de la etapa. */
export function cryButton(key, stage, name) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'pet-cry';
    button.dataset.stage = stage;
    button.setAttribute('aria-label', `Escuchar a ${name}`);
    button.innerHTML = petSprite(key, stage);
    return button;
}

/** Deja listos los dibujos de una carta, para que no aparezcan a medias. Nunca falla: solo adelanta la descarga. */
export const preloadCard = (key, stage) => Promise.allSettled(
    [cardArt(key), petSprite(key, stage)].map((html) => {
        const image = new Image();
        [, image.src] = /(?:src="|url\(')([^"']+)/.exec(html);
        return image.decode();
    }));

const parts = (prefix) => `
    <article class="pet-card">
        <div class="pet-card-face">
            <div class="pet-card-art" id="${prefix}-art" aria-hidden="true"></div>
            <header class="pet-card-top">
                <p class="pet-card-stage" id="${prefix}-stage"></p>
                <p class="pet-card-rarity" id="${prefix}-rarity"></p>
                <h2 id="${prefix}-title"></h2>
                <p class="pet-card-species" id="${prefix}-species"></p>
            </header>
            <div class="pet-card-scene" id="${prefix}-scene"></div>
            <div class="pet-card-foot"><p class="pet-card-lore" id="${prefix}-lore"></p></div>
            <span class="pet-card-foil" aria-hidden="true"></span>
        </div>
    </article>`;

/**
 * Una carta vacía. prefix va delante del id de cada parte. canMove(): falso con movimiento reducido. El color del
 * marco lo da una clase «rarity-…» en lo que la rodea.
 *
 *   spot              lo que se pone en la página
 *   part(nombre)      'art', 'stage', 'rarity', 'title', 'species', 'scene' o 'lore'
 *   foot              la zona de abajo, por si la página le añade algo
 *   show(especie, etapa)   la pinta. Una especie es { key, name, description, rarity, stages: [nombres] }
 *   showStage(etapa)  otra etapa de la misma
 *   showUnknown(rareza)    sin descubrir: silueta, y no se enseña dónde vive
 *   cry(), shine(), rest()
 */
export function createCard(prefix, canMove) {
    const spot = document.createElement('div');
    spot.className = 'pet-card-spot';
    spot.innerHTML = parts(prefix);
    const part = (name) => spot.querySelector(`#${prefix}-${name}`);
    const { rest, shine } = initCard(spot, canMove);
    let shown = null;

    function cry() {
        const button = part('scene').querySelector('.pet-cry');
        sound.play(cryOf(shown.key, button.dataset.stage));
        if (canMove()) cheer(button.querySelector('.sprite'));
    }
    part('scene').addEventListener('click', ({ target }) => {
        if (!target.closest('.pet-cry')) return;
        cry();
        shine();
    });

    function showStage(stage) {
        const name = shown.stages[stage - 1];
        part('scene').replaceChildren(cryButton(shown.key, stage, name));
        part('stage').textContent = `Etapa ${stage}`;
        part('title').textContent = name;
    }
    return {
        spot, part, rest, shine, cry, showStage,
        foot: spot.querySelector('.pet-card-foot'),
        show(pet, stage) {
            shown = pet;
            part('art').innerHTML = cardArt(pet.key);
            part('rarity').textContent = PET_RARITIES[pet.rarity];
            part('species').textContent = pet.name;
            part('species').hidden = false;
            part('lore').textContent = pet.description ?? '';
            showStage(stage);
        },
        showUnknown({ key, rarity }) {
            shown = null;
            part('art').replaceChildren();
            part('rarity').textContent = PET_RARITIES[rarity];
            part('species').hidden = true;
            part('lore').textContent = 'Todavía no sale de tus cofres. Cuando la encuentres sabrás su nombre, su historia y dónde vive.';
            part('scene').innerHTML = petSprite(key, 1, { unknown: true });
            part('stage').textContent = 'Sin descubrir';
            part('title').innerHTML = '<span aria-hidden="true">???</span><span class="sr-only">Especie sin descubrir</span>';
        },
    };
}

/**
 * Al cursor lo escucha la caja que rodea a la carta, que no se inclina: si fuera la carta, su orilla se le escaparía y
 * temblaría.
 */
function initCard(spot, canMove) {
    const card = spot.querySelector('.pet-card');
    const finePointer = matchMedia('(pointer: fine)');
    const rest = () => {
        card.classList.remove('is-tilting');
        for (const name of ['--tilt-x', '--tilt-y']) card.style.removeProperty(name);
    };
    spot.addEventListener('pointermove', (event) => {
        if (event.pointerType !== 'mouse' || !finePointer.matches || !canMove()) return;
        const { left, top, width, height } = spot.getBoundingClientRect();
        const at = tiltAt((event.clientX - left) / width, (event.clientY - top) / height);
        card.classList.add('is-tilting');
        card.style.setProperty('--tilt-x', `${at.x.toFixed(2)}deg`);
        card.style.setProperty('--tilt-y', `${at.y.toFixed(2)}deg`);
        card.style.setProperty('--shine', `${at.shine.toFixed(1)}%`);
    });
    spot.addEventListener('pointerleave', rest);
    card.addEventListener('animationend', ({ animationName }) => {
        if (animationName === 'card-sweep') card.classList.remove('is-shining');
    });
    return {
        rest,
        shine() {
            card.classList.remove('is-shining');
            if (!canMove()) return;
            void card.offsetWidth; // vuelve a empezar aunque siga a la mitad
            card.classList.add('is-shining');
        },
    };
}
