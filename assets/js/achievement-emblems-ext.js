/*
 * Emblemas de los 15 logros del bestiario y los cofres. Mismo sello, trazo y colores que
 * achievement-emblems.js. Todavía no los usa ninguna pantalla: falta su catálogo en la base.
 * Cuando exista, estos dibujos pasan a GLYPHS y este archivo se borra.
 */

import { FRAMES, dot, path } from './achievement-emblems.js';

/** Puntos repartidos en un círculo, desde arriba. */
const ringOf = (count, radius, size) => Array.from({ length: count }, (_, i) => {
    const angle = (2 * Math.PI * i) / count - Math.PI / 2;
    return dot((24 + radius * Math.cos(angle)).toFixed(1), (24 + radius * Math.sin(angle)).toFixed(1), size);
}).join('');

const GLYPHS = {
    // el primer huevo, a punto de abrirse
    primer_pacto: path('M24 11.5c5 0 9 7.5 9 14a9 9 0 0 1-18 0c0-6.5 4-14 9-14ZM15.5 24l4.5 3.5 4-4 4 4 4.5-3.5'),
    // una huella
    bestiario_en_marcha: path('M24 25c4.5 0 7.5 4 7.5 7.200S28.5 36 24 36s-7.5-.6-7.5-3.800S19.5 25 24 25Z')
        + [[15, 23.5], [20.5, 16.5], [27.5, 16.5], [33, 23.5]].map(([x, y]) => dot(x, y, 2.7)).join(''),
    // hojas que se apilan
    folio_tras_folio: path('M13 19.500h13V36H13ZM17.5 15.500H30V32M22 11.500h12.500V28M17 25h5M17 30h5'),
    // la mariposa que sale del capullo
    metamorfosis: path('M24 18c-3-6-11.5-6-11.5 0 0 5 6 7 11.5 6.5-5.5-.5-9 3-7.5 7.5 1.5 4 6.5 2 7.5-3.5'
        + 'M24 18c3-6 11.5-6 11.5 0 0 5-6 7-11.5 6.5 5.5-.5 9 3 7.5 7.5-1.5 4-6.5 2-7.5-3.500M24 17.500v16M24 17l-3-4.500M24 17l3-4.5'),
    // sello con sus dos cintas
    sello_de_bronce: path('M32.5 20a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0ZM19 28l-2.5 9.5 7.5-4 7.5 4L29 28M20.5 20l2.5 2.5 4.5-5'),
    // dos sellos enlazados
    doble_sello: path('M27.5 24a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM36.5 24a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z') + dot(24, 24, 2.2),
    // el cofre lleno
    arca_llena: path('M13 24h22v12H13ZM13 24l2.5-6h17l2.5 6M24 24v5') + dot(18.5, 14.2, 2) + dot(24, 12, 2.4) + dot(29.5, 14.2, 2),
    // escudo con huella
    guardian_del_bestiario: path('M24 10.500l11 3.800v8.200c0 7-4.5 11.5-11 14.5-6.5-3-11-7.5-11-14.500v-8.200Z')
        + dot(24, 27, 3.3) + dot(18.8, 22, 1.9) + dot(24, 19.4, 1.9) + dot(29.2, 22, 1.9),
    // pluma tallada en facetas
    pluma_de_obsidiana: path('M24 10.500l6.5 8.500L28 31.5 24 35l-4-3.500L17.5 19ZM24 10.500V38M17.5 19l6.5 4.5 6.5-4.500M19 27l5 3.5 5-3.5'),
    // una luna y sus seis noches
    seis_lunas: path('M26.5 17a7.5 7.5 0 1 0 5 10.5 6.3 6.3 0 0 1-5-10.500Z') + ringOf(6, 14, 1.9),
    // el libro que echa hojas
    archivo_viviente: path('M12.5 26.500c4-2 8.5-1 11.5 1.5 3-2.5 7.5-3.5 11.5-1.500v9c-4-1.5-8.5-1-11.5 1.5-3-2.5-7.5-3-11.5-1.500Z'
        + 'M24 28V16.500M24 22c-1-4.5-4-6-7.5-6 0 4 3 6.5 7.5 6ZM24 17.500c.8-4.5 3.5-6 7-6 0 4-2.5 6.5-7 6Z'),
    // C de cien, entre laureles
    centuria_arcana: path('M28.5 19.500a6.3 6.3 0 1 0 0 9M16.5 11.500c-6 7-6 18 0 25M31.5 11.500c6 7 6 18 0 25'
        + 'M13 18l-2.5-2.500M12 24H8.500M13 30l-2.5 2.500M35 18l2.5-2.500M36 24h3.500M35 30l2.5 2.5'),
    // estrella sobre los peldaños
    ascenso_mitico: path('M24 9.500l2.2 5.3 5.3 2.2-5.3 2.200L24 24.500l-2.2-5.3-5.3-2.2 5.3-2.200ZM14.5 32l9.5-6 9.5 6M14.5 38l9.5-6 9.5 6'),
    // corazón con el infinito dentro
    vinculo_mitico: path('M24 37c-7.5-5-12-9.5-12-15.500A6.3 6.3 0 0 1 24 18a6.3 6.3 0 0 1 12 3.500C36 27.5 31.5 32 24 37Z'
        + 'M24 25c-2-3.3-6-3.3-6 0s4 3.3 6 0 6-3.3 6 0-4 3.3-6 0Z'),
    // el rollo donde todo queda escrito
    cronista_del_taller: path('M17.5 32V15a3 3 0 0 0-6 0v2.500h6M14.5 12H29a3 3 0 0 1 3 3v13M17.5 32a3.5 3.5 0 0 0 3.5 4h12.500a3.5 3.5 0 0 0 3.5-4v-1.500H24.500V32a3.5 3.5 0 0 1-3.5 4'
        + 'M21.5 18h6.500M21.5 23h6.5'),
};

/** Los 15, de común a legendario. El título es provisional: el definitivo lo dará el catálogo. */
export const EXT_ACHIEVEMENTS = [
    { key: 'primer_pacto', rarity: 'common', title: 'Primer pacto' },
    { key: 'bestiario_en_marcha', rarity: 'common', title: 'Bestiario en marcha' },
    { key: 'folio_tras_folio', rarity: 'common', title: 'Folio tras folio' },
    { key: 'metamorfosis', rarity: 'rare', title: 'Metamorfosis' },
    { key: 'sello_de_bronce', rarity: 'rare', title: 'Sello de bronce' },
    { key: 'doble_sello', rarity: 'rare', title: 'Doble sello' },
    { key: 'arca_llena', rarity: 'rare', title: 'Arca llena' },
    { key: 'guardian_del_bestiario', rarity: 'rare', title: 'Guardián del bestiario' },
    { key: 'pluma_de_obsidiana', rarity: 'epic', title: 'Pluma de obsidiana' },
    { key: 'seis_lunas', rarity: 'epic', title: 'Seis lunas' },
    { key: 'archivo_viviente', rarity: 'epic', title: 'Archivo viviente' },
    { key: 'centuria_arcana', rarity: 'legendary', title: 'Centuria arcana' },
    { key: 'ascenso_mitico', rarity: 'legendary', title: 'Ascenso mítico' },
    { key: 'vinculo_mitico', rarity: 'legendary', title: 'Vínculo mítico' },
    { key: 'cronista_del_taller', rarity: 'legendary', title: 'Cronista del taller' },
];

export const EXT_ICON_KEYS = Object.keys(GLYPHS);

/** El sello de uno de estos logros, igual que badgeSvg(): decorativo, el texto va al lado. */
export function extBadgeSvg({ key, rarity }, unlocked = true) {
    return `<svg class="emblem rarity-${rarity}${unlocked ? '' : ' is-locked'}" viewBox="0 0 48 48" aria-hidden="true" focusable="false">`
        + `${FRAMES[rarity]}${GLYPHS[key]}</svg>`;
}
