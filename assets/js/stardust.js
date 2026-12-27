/*
 * Tienda y Polvo Estelar sin DOM ni datos: el icono, las cuentas de las tarjetas de 10 estrellas y lo que se
 * lee de cada canje. Lo comparten la Tienda, el inicio, «Mis tarjetas» y el panel. Los saldos y los precios los
 * decide el servidor (get_shop() y sus vecinas): aquí solo se explican.
 */

/** Lo que cabe en una tarjeta de papel. */
export const STARS_PER_CARD = 10;

/** Un frasquito de polvo violeta con un destello dorado. Nada que ver con el cristal celeste de la Esencia. */
export const STARDUST_ICON = '<svg class="stardust-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'
    + '<path fill="#c98f3c" d="M9 .8h6v3.400H9Z"/>'
    + '<path fill="#33214f" stroke="#cdb0ff" stroke-width="1.500" stroke-linejoin="round" d="M9.300 4.600h5.400v3.200a7.300 7.300 0 1 1-5.400 0Z"/>'
    + '<path fill="#8d5be0" d="M5.500 14.200c2.200-1.300 4.300 1 6.500 0s4.300-1.300 6.500 0a6.500 6.500 0 1 1-13 0Z"/>'
    + '<path fill="#ffd45e" d="M12 9.200q.7 4.300 5 5-4.300.7-5 5-.7-4.300-5-5 4.300-.7 5-5Z"/>'
    + '<circle cx="8.300" cy="11" r=".9" fill="#ffd45e"/><circle cx="15.900" cy="18.300" r=".9" fill="#ffd45e"/></svg>';

const plural = (n, one, many) => (n === 1 ? one : many);

/** Tarjetas completas y cómo va la siguiente. Con menos ganadas que canjeadas se ve 0, nunca una deuda. */
export function starBlocks(available, size = STARS_PER_CARD) {
    const stars = Math.max(0, available);
    return { ready: Math.floor(stars / size), current: stars % size, missing: size - (stars % size) };
}

/** Si alcanza para algo, y si no, qué dice su botón: «Te faltan 15». */
export function affordable(price, balance) {
    const missing = Math.max(0, price - balance);
    return { ok: missing === 0, missing, label: missing ? `Te ${plural(missing, 'falta', 'faltan')} ${missing}` : 'Comprar' };
}

/** Lo que el alumno lee de una tarjeta que ya canjeó. */
export function redemptionState({ choice, status }) {
    if (choice === 'physical_reward') return status === 'settled' ? 'Entregado' : 'Premio por entregar';
    return status === 'settled' ? 'Tarjeta tachada' : 'Canjeada en la app — tachar tarjeta';
}

/** Qué se llevó por ella. */
export const redemptionGain = ({ choice, stardust_granted: granted }) => (
    choice === 'physical_reward' ? 'Premio real' : `${granted} de Polvo Estelar`);

/** Lo mismo para el profesor: qué falta en clase y cómo se llama el botón que lo cierra. */
export function teacherTask({ choice, status }) {
    const real = choice === 'physical_reward';
    if (status === 'settled') return { label: real ? 'Entregado' : 'Tarjeta física tachada', action: null };
    return real
        ? { label: 'Premio real por entregar', action: 'Marcar entregado' }
        : { label: 'Canjeada en la app — tachar tarjeta física', action: 'Tarjeta tachada' };
}

/** El aviso del inicio: «¡Tienes 10 estrellas listas! Elige tu premio». */
export const readyNotice = (blocks, size = STARS_PER_CARD) => (
    blocks > 0 ? `¡Tienes ${blocks * size} estrellas listas! Elige tu premio` : '');

/** Lo que va bajo «Estrellas totales», que cuenta todas las ganadas aunque ya se hayan canjeado. */
export function starsHint({ on_card: onCard, pending_delivery: owed, spent = 0 }) {
    return [
        `${Math.max(0, onCard)} en tu tarjeta`,
        owed > 0 && `${owed} por entregar`,
        spent > 0 && `${spent} ${plural(spent, 'canjeada', 'canjeadas')}`,
    ].filter(Boolean).join(', ');
}
