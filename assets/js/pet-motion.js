/*
 * El botón que detiene a las criaturas. Se mueven sin parar junto a otro contenido, así que hay que poder
 * pausarlas (WCAG 2.2.2). Se recuerda entre páginas; con movimiento reducido no se mueven y el botón no
 * sale (sprites.css).
 */

import { loadPetsPaused, savePetsPaused } from './storage.js';

const ICONS = '<svg class="pause-on" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 5h3.500v14H7zM13.500 5H17v14h-3.500z"/></svg>'
    + '<svg class="pause-off" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8 4.500v15l11.500-7.500z"/></svg>';

export function initPetMotion(button) {
    let paused = loadPetsPaused();
    const render = () => {
        document.documentElement.dataset.pets = paused ? 'paused' : 'moving';
        button.setAttribute('aria-pressed', paused);
    };
    button.innerHTML = ICONS;
    button.addEventListener('click', () => {
        paused = !paused;
        savePetsPaused(paused);
        render();
    });
    render();
}
