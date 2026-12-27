/*
 * El movimiento de la carta del Bestiario: se inclina hacia el cursor con un reflejo que lo sigue, y un destello la
 * cruza una vez al abrirla o al tocar a la criatura. Todo responde a quien la mira y se detiene solo: nada queda
 * girando. En el teléfono no hay inclinación, solo el destello. Los dibujos están en pet-card.css.
 */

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

/**
 * canMove(): falso con movimiento reducido. Al cursor lo escucha la caja que rodea a la carta, que no se inclina: si
 * fuera la carta, su orilla se le escaparía y temblaría. Devuelve rest() y shine(), que lanza el destello.
 */
export function initCard(card, canMove) {
    const spot = card.parentElement;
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
