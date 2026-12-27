/*
 * El aviso breve de la página, sin DOM: qué dice y hasta cuándo. Siempre hay uno solo: decir otra cosa, o repetir la
 * misma, sustituye al anterior y vuelve a empezar la cuenta.
 */

/** Lo que tarda en desvanecerse. Igual que .toast en styles.css. */
export const FADE_MS = 250;
/** Un mensaje que hay que leer con calma, y uno de un vistazo: «Te faltan 25». */
export const LONG_MS = 6000;
export const BRIEF_MS = 2200;

/**
 * paint({ text, failed, brief, shown }) lo pinta. Con shown en falso el texto sigue ahí mientras se desvanece; al
 * final llega vacío. Los relojes se pueden cambiar en las pruebas.
 */
export function createNotice(paint, { setTimer = setTimeout, clearTimer = clearTimeout } = {}) {
    let timer = null;
    return function say(text, { failed = false, brief = false } = {}) {
        clearTimer(timer);
        timer = null;
        const now = { text, failed, brief };
        paint({ ...now, shown: Boolean(text) });
        if (!text) return;
        timer = setTimer(() => {
            paint({ ...now, shown: false });
            timer = setTimer(() => {
                timer = null;
                paint({ ...now, text: '', shown: false });
            }, FADE_MS);
        }, brief ? BRIEF_MS : LONG_MS);
    };
}
