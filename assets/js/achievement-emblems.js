/*
 * Emblemas de los logros: SVG dibujado aquí, sin imágenes. La rareza cambia la forma del sello, no
 * solo su color; los colores están en styles.css (.rarity-*). El dibujo se elige por icon_key.
 * No toca DOM ni datos: lo usan el álbum, el inicio y el resumen del estudio.
 */

export const RARITIES = { common: 'Común', rare: 'Raro', epic: 'Épico', legendary: 'Legendario' };

/** Puntas de la estrella del sello legendario. */
const star = (points, outer, inner) => Array.from({ length: points * 2 }, (_, i) => {
    const radius = i % 2 ? inner : outer;
    const angle = (Math.PI * i) / points - Math.PI / 2;
    return `${(24 + radius * Math.cos(angle)).toFixed(1)} ${(24 + radius * Math.sin(angle)).toFixed(1)}`;
}).join(' L');

/** Nudo de trébol en tres tramos; cada corte es el paso por debajo de otro. */
const trefoil = () => [0, 1, 2].map((turn) => `M${Array.from({ length: 25 }, (_, i) => {
    const t = Math.PI / 12 + (turn * 2 * Math.PI) / 3 + 0.2 + (i / 24) * ((2 * Math.PI) / 3 - 0.4);
    const x = 24 + 4.6 * (Math.sin(t) + 2 * Math.sin(2 * t));
    return `${x.toFixed(1)} ${(26.2 + 4.6 * (Math.cos(t) - 2 * Math.cos(2 * t))).toFixed(1)}`;
}).join(' L')}`).join('');

const path = (d, className = 'emblem-glyph') => `<path class="${className}" d="${d}"/>`;
const dot = (x, y, r = 2.4) => `<circle class="emblem-dot" cx="${x}" cy="${y}" r="${r}"/>`;

const FRAMES = {
    common: '<circle class="emblem-frame" cx="24" cy="24" r="22"/>',
    rare: path('M24 2 43 13v22L24 46 5 35V13Z', 'emblem-frame'),
    epic: `${path('M15 2h18l13 13v18L33 46H15L2 33V15Z', 'emblem-frame')}<circle class="emblem-ring" cx="24" cy="24" r="18"/>`,
    legendary: path(`M${star(12, 23.5, 19.5)}Z`, 'emblem-frame'),
};

/** Puntos repartidos en un círculo, desde arriba. */
const ringOf = (count, radius, size) => Array.from({ length: count }, (_, i) => {
    const angle = (2 * Math.PI * i) / count - Math.PI / 2;
    return dot((24 + radius * Math.cos(angle)).toFixed(1), (24 + radius * Math.sin(angle)).toFixed(1), size);
}).join('');

const GLYPHS = {
    // pentasello: cinco sellos unidos
    five_seals: path('M24 15 33.5 22 30 33H18l-3.5-11Z')
        + [[24, 15], [33.5, 22], [30, 33], [18, 33], [14.5, 22]].map(([x, y]) => dot(x, y, 2.8)).join(''),
    // folio sin tachaduras
    clean_page: path('M16 12h11l6 6v18H16ZM27 12v6h6M20 27l3 3 6-7'),
    // gota de tinta
    gold_ink: path('M24 12s-9 11-9 16.500a9 9 0 0 0 18 0C33 23 24 12 24 12ZM19.500 29a4.500 4.500 0 0 0 4 4.500'),
    // ciclo que se cierra
    cycle: path('M14.500 21a10 10 0 0 1 17-4M32 11v6.500h-6.500M33.500 27a10 10 0 0 1-17 4M16 37v-6.500h6.500'),
    flame: path('M24 11c2 6 9 9 9 17a9 9 0 0 1-18 0c0-4 2-6 4-8 0 3 1 4 3 5-1-5 0-9 2-14Z'),
    // flecha que cruza el margen
    margin: path('M19 12v24M13 24h21M28 18l6 6-6 6M24 14h9M24 34h9'),
    sunrise: path('M12 31h24M16.500 31a7.500 7.500 0 0 1 15 0M24 14v5M14.500 20.500l3.500 3M33.500 20.500l-3.500 3M18 36h12'),
    phoenix: path('M24 21c-4-6-10-6-13-3 4 1 5 3 6 5 1.500 3 4 4 7 4s5.500-1 7-4c1-2 2-4 6-5-3-3-9-3-13 3ZM24 27v4M24 31c-2 2-3 3.500-3 6M24 31c2 2 3 3.500 3 6')
        + dot(24, 14.500),
    knot: path(trefoil()),
    // libro al que se vuelve
    return: path('M13 23c4-2 8-1 11 1 3-2 7-3 11-1v13c-4-2-8-1-11 1-3-2-7-3-11-1ZM24 24v13M31.500 17a8.500 6.500 0 0 0-14.500-1M16.500 10.500V16H22'),
    // piedra con su runa
    rune: path('M24 11 36 22l-4 15H16l-4-15ZM21 17v15M21 19l8 4.500-8 4.500'),
    hourglass: path('M16 12h16M16 36h16M18 12c0 7 6 8 6 12s-6 5-6 12M30 12c0 7-6 8-6 12s6 5 6 12M21.500 33h5'),
    quill: path('M35 12C24 13 18 20 16.500 30L14 37M16.500 30C26 30 32 23 35 12M20 26l8-8'),
    // tres estrellas cosechadas
    harvest: ['M24 11l2 5.500 5.500 2-5.500 2-2 5.500-2-5.500-5.500-2 5.500-2Z', 'M16.500 26l1.500 4 4 1.500-4 1.500-1.500 4-1.500-4-4-1.500 4-1.500Z',
        'M31.500 26l1.500 4 4 1.500-4 1.500-1.500 4-1.500-4-4-1.500 4-1.500Z'].map((d) => path(d)).join(''),
    // las ocho casillas y la marca
    eighth_seal: [[24, 12.500], [32.100, 15.900], [35.500, 24], [32.100, 32.100], [24, 35.500], [15.900, 32.100], [12.500, 24], [15.900, 15.900]]
        .map(([x, y]) => dot(x, y)).join('') + path('M19 24.500l3.500 3.500 6.500-7.500'),
    throne: path('M13 19l6 5 5-10 5 10 6-5-2.500 14h-17ZM15.500 38h17'),
    // matraz con burbujas
    alembic: path('M21 11h6M22 11v9l-7 13a2.500 2.500 0 0 0 2.200 3.700h13.600A2.500 2.500 0 0 0 33 33l-7-13v-9M18.500 29h11') + dot(22, 33, 1.600) + dot(27, 32, 1.200),
    /* Bestiario, cofres y constancia larga: su icon_key es la llave del logro. */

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

/** Lo que se ve de un secreto sin descubrir: nada de su dibujo. */
const UNKNOWN = path('M19 19a5 5 0 1 1 7 4.600c-1.500.700-2 1.700-2 3.400') + dot(24, 33.500, 1.800);

export const ICON_KEYS = Object.keys(GLYPHS);

/**
 * El sello de un logro. Es decorativo: el texto de al lado dice su nombre, su rareza y si ya se
 * obtuvo. Un secreto pendiente llega sin rareza ni icono.
 */
export function badgeSvg({ icon_key: iconKey, rarity }, unlocked = true) {
    const classes = `emblem rarity-${FRAMES[rarity] ? rarity : 'common'}${unlocked ? '' : ' is-locked'}`;
    return `<svg class="${classes}" viewBox="0 0 48 48" aria-hidden="true" focusable="false">`
        + `${FRAMES[rarity] ?? FRAMES.common}${GLYPHS[iconKey] ?? UNKNOWN}</svg>`;
}

const DATE = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Mexico_City' });

/** «23 de diciembre de 2026», en el día de Ciudad de México. */
export const unlockedDay = (instant) => DATE.format(new Date(instant));

const SHORT_DATE = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Mexico_City' });

/** «23 dic 2026», para donde no cabe la larga. */
export const shortDay = (instant) => SHORT_DATE.format(new Date(instant)).replace('.', '');

/** Los obtenidos, del más reciente al más antiguo. */
export function recentFirst(rows) {
    return rows.filter((row) => row.unlocked_at)
        .sort((a, b) => Date.parse(b.unlocked_at) - Date.parse(a.unlocked_at) || a.sort_order - b.sort_order);
}
