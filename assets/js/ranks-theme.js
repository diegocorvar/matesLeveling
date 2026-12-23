/*
 * Aspecto de los rangos del Grimorio Arcano: paleta, emblema, marco del avatar y
 * adornos de la barra. Todo es SVG generado aquí, sin imágenes; lo que se anima y la
 * forma de cada barra están en ranks.css. Cada dibujo se pide por su theme_key de la base
 * ('zero', 'tracer'…) o por su posición en THEME_KEYS, nunca por el número de rango: así el
 * profesor puede agregar o mover rangos sin que cambien de aspecto.
 */

/** Dibujos disponibles. Su posición es el «data-rank» que usa ranks.css. */
export const THEME_KEYS = ['zero', 'tracer', 'weaver', 'oracle', 'guardian', 'arcane', 'astral', 'archmage'];

/**
 * base: color del rango · light: brillo y texto · deep: interior oscuro ·
 * metal y shade: el engaste · accent: segundo color de los rangos altos.
 */
const THEMES = [
    { base: '#94a3b8', light: '#cbd5e1', deep: '#1e232b', metal: '#6b7280', shade: '#3b424d', accent: '#94a3b8' },
    { base: '#38bdf8', light: '#bae6fd', deep: '#0b2836', metal: '#b98552', shade: '#6e4a2a', accent: '#67e8f9' },
    { base: '#34d399', light: '#a7f3d0', deep: '#0a2b20', metal: '#d3d9c4', shade: '#7d8670', accent: '#d9c27a' },
    { base: '#4f7cff', light: '#93c5fd', deep: '#101d4a', metal: '#f2dca6', shade: '#a38a4f', accent: '#60a5fa' },
    { base: '#a78bfa', light: '#c4b5fd', deep: '#1f1745', metal: '#cfa64f', shade: '#7d6128', accent: '#7c8bff' },
    { base: '#e11d48', light: '#fca5a5', deep: '#3d0a15', metal: '#f7c948', shade: '#9a6f12', accent: '#f87171' },
    { base: '#fbbf24', light: '#fde7a3', deep: '#2b1a28', metal: '#f6cf7a', shade: '#b0675f', accent: '#f4a29b' },
    { base: '#fcd34d', light: '#fff4c2', deep: '#0b1b30', metal: '#fcd34d', shade: '#a87d10', accent: '#22d3ee' },
];

/** Colores de rank_themes, por theme_key. Sin ellos se usan los de arriba. */
const palettes = new Map();

const COLORS = ['base', 'light', 'deep', 'metal', 'shade', 'accent'];

/** Usa los colores de la base (filas de rank_themes) en todo lo que se dibuje después. */
export function setPalettes(rows) {
    for (const row of rows) {
        const colors = COLORS.map((name) => [name, row[`${name}_color`]]);
        // van dentro de SVG: solo entra un color hexadecimal
        if (colors.every(([, color]) => /^#[0-9a-f]{6}$/i.test(color))) palettes.set(row.key, Object.fromEntries(colors));
    }
}

/** Posición del dibujo. Un tema que este código no conoce se ve como el primero, con sus colores. */
const drawingOf = (theme) => (typeof theme === 'number' ? theme : Math.max(0, THEME_KEYS.indexOf(theme)));
const colorsOf = (theme) => palettes.get(typeof theme === 'number' ? THEME_KEYS[theme] : theme) ?? THEMES[drawingOf(theme)];

const WHITE = '#f8fbff';
/** Para que los degradados de dos dibujos en la misma página no compartan id. */
let serial = 0;

const svg = (className, viewBox, body, extra = '') => (
    `<svg class="${className}" viewBox="${viewBox}" aria-hidden="true" focusable="false"${extra}>${body}</svg>`
);

const gradient = (id, from, to, vertical = true) => (
    `<linearGradient id="${id}" x1="0" y1="0" x2="${vertical ? 0 : 1}" y2="${vertical ? 1 : 0}">`
    + `<stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>`
);

/** Repite un dibujo reflejado en la otra mitad. */
const mirrored = (width, body) => `${body}<g transform="matrix(-1 0 0 1 ${width} 0)">${body}</g>`;

const round = (n) => Math.round(n * 10) / 10;

/** Punto a «degrees» desde arriba, en el sentido del reloj, alrededor de (100, 100). */
const polar = (degrees, radius) => {
    const angle = (degrees * Math.PI) / 180;
    return [round(100 + radius * Math.sin(angle)), round(100 - radius * Math.cos(angle))];
};

/** Gema facetada: rombo con la mitad izquierda iluminada y la mesa central. */
function gem(x, y, w, h, t, { fill = t.base, edge = t.metal, turn = 0 } = {}) {
    const [a, b] = [w / 2, h / 2];
    const at = (dx, dy) => `${round(x + dx)} ${round(y + dy)}`;
    return `<g${turn ? ` transform="rotate(${turn} ${x} ${y})"` : ''}>`
        + `<path d="M${at(0, -b)}L${at(a, 0)}L${at(0, b)}L${at(-a, 0)}Z" fill="${fill}" stroke="${edge}" stroke-width="1.5" stroke-linejoin="round"/>`
        + `<path d="M${at(0, -b)}L${at(-a, 0)}L${at(0, b)}L${at(-a * 0.35, 0)}Z" fill="#fff" opacity=".45"/>`
        + `<path d="M${at(0, -b)}L${at(a * 0.4, 0)}L${at(0, b * 0.25)}L${at(-a * 0.4, 0)}Z" fill="#fff" opacity=".28"/>`
        + '</g>';
}

/** Destello de cuatro puntas. */
const sparkle = (x, y, r, fill = WHITE, className = '') => (
    `<path${className ? ` class="${className}"` : ''} fill="${fill}" d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}`
    + `Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z"/>`
);

const stroke = (d, color, width, extra = '') => (
    `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${extra}/>`
);

const ring = (r, color, width, extra = '') => (
    `<circle cx="100" cy="100" r="${r}" fill="none" stroke="${color}" stroke-width="${width}"${extra}/>`
);

/* ---------- Emblemas (64 × 64) ---------- */

const EMBLEMS = [
    // 0 · Novicio: disco de hierro con un cero grabado
    (t) => `<circle cx="32" cy="32" r="25" fill="${t.deep}" stroke="${t.shade}" stroke-width="4"/>`
        + `<circle cx="32" cy="32" r="21" fill="none" stroke="${t.metal}" stroke-width="1"/>`
        + '<ellipse cx="32" cy="33.5" rx="8" ry="12" fill="none" stroke="#000" stroke-width="4" opacity=".6"/>'
        + `<ellipse cx="32" cy="32" rx="8" ry="12" fill="none" stroke="${t.base}" stroke-width="3.5"/>`,

    // 1 · Trazador: hexágono de bronce, compás y triángulo
    (t) => `<path d="M32 3L57 17V47L32 61L7 47V17Z" fill="${t.deep}" stroke="${t.metal}" stroke-width="3.5" stroke-linejoin="round"/>`
        + `<path d="M32 9L52 20V44L32 55L12 44V20Z" fill="none" stroke="${t.shade}" stroke-width="1"/>`
        + stroke('M17 44H47L32 20Z', t.base, 2)
        + stroke('M32 17L23 49M32 17L41 49', t.light, 3)
        + stroke('M26 38Q32 43 38 38', t.light, 1.5)
        + `<circle cx="32" cy="16" r="4" fill="${t.metal}" stroke="${t.light}" stroke-width="1.5"/>`,

    // 2 · Tejedor: hexágono tumbado y un nudo de dos cuadrados trenzados
    (t) => `<path d="M17 6H47L62 32L47 58H17L2 32Z" fill="${t.deep}" stroke="${t.metal}" stroke-width="3" stroke-linejoin="round"/>`
        + `<path d="M20 11H44L56 32L44 53H20L8 32Z" fill="none" stroke="${t.accent}" stroke-width="1"/>`
        + `<rect x="21" y="21" width="22" height="22" rx="3" fill="none" stroke="${t.base}" stroke-width="3.5"/>`
        + `<rect x="21" y="21" width="22" height="22" rx="3" fill="none" stroke="${t.light}" stroke-width="3.5" transform="rotate(45 32 32)"/>`
        + stroke('M21 27V37M43 27V37', t.base, 3.5)
        + [[32, 16.5], [47.5, 32], [32, 47.5], [16.5, 32]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.2" fill="${t.metal}"/>`).join('')
        + `<circle cx="32" cy="32" r="4" fill="${t.light}"/>`,

    // 3 · Oráculo: cristal tallado y un ojo geométrico con la x por pupila
    (t, id) => `<defs>${gradient(id, '#2a45a8', t.deep)}</defs>`
        + `<path d="M32 1L52 12L61 32L52 52L32 63L12 52L3 32L12 12Z" fill="url(#${id})" stroke="${t.metal}" stroke-width="2.5" stroke-linejoin="round"/>`
        + stroke('M32 1L22 14L3 32M32 1L42 14L61 32M32 63L22 50L3 32M32 63L42 50L61 32', t.light, 0.8, ' opacity=".55"')
        + `<path d="M10 32Q32 11 54 32Q32 53 10 32Z" fill="#0b1338" stroke="${t.metal}" stroke-width="2"/>`
        + `<circle cx="32" cy="32" r="9.5" fill="${t.base}" stroke="${t.light}" stroke-width="1.5"/>`
        + stroke('M28 28L36 36M36 28L28 36', WHITE, 2.8)
        + sparkle(32, 12, 4, t.light),

    // 4 · Guardián: rombo de doble filo y una balanza rúnica
    (t, id) => `<defs>${gradient(id, '#3b2a78', t.deep)}</defs>`
        + `<path d="M32 1L63 32L32 63L1 32Z" fill="url(#${id})" stroke="${t.metal}" stroke-width="3" stroke-linejoin="round"/>`
        + `<path d="M32 8L56 32L32 56L8 32Z" fill="none" stroke="${t.metal}" stroke-width="1"/>`
        + stroke('M32 18V45M25 47H39M18 24H46', t.light, 2.5)
        + stroke('M18 24L13 35M18 24L23 35M46 24L41 35M46 24L51 35', t.metal, 1)
        + `<path d="M12 35H24Q23 40 18 40Q13 40 12 35ZM40 35H52Q51 40 46 40Q41 40 40 35Z" fill="${t.base}" stroke="${t.light}" stroke-width="1"/>`
        + gem(32, 17, 8, 11, t),

    // 5 · Arcano: escudo en llamas, estrella de seis puntas y π
    (t, id) => `<defs>${gradient(id, '#8f1030', t.deep)}</defs>`
        + `<path d="M32 1C37 7 43 9 52 8C51 14 54 18 61 20C57 26 57 30 59 35C55 49 45 58 32 63C19 58 9 49 5 35C7 30 7 26 3 20C10 18 13 14 12 8C21 9 27 7 32 1Z" fill="url(#${id})" stroke="${t.metal}" stroke-width="2.5" stroke-linejoin="round"/>`
        + `<path d="M32 11L49 41H15ZM32 51L15 21H49Z" fill="none" stroke="${t.metal}" stroke-width="1.8" stroke-linejoin="round"/>`
        + `<circle cx="32" cy="31" r="10.5" fill="${t.deep}" stroke="${t.light}" stroke-width="1.2"/>`
        + stroke('M25.5 27.5Q27 25.5 29 25.5H39M29.5 26V33Q29.5 36 27 37M35.5 26V34Q35.5 37.5 38.5 36', t.metal, 2.4)
        + [[32, 11], [49, 21], [49, 41], [32, 51], [15, 41], [15, 21]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.8" fill="${t.light}"/>`).join(''),

    // 6 · Sabio: astrolabio con espiral áurea y astros en órbita
    (t, id) => `<defs>${gradient(id, '#57304c', t.deep)}</defs>`
        + `<circle cx="32" cy="32" r="27" fill="url(#${id})" stroke="${t.metal}" stroke-width="2.5"/>`
        + `<circle cx="32" cy="32" r="30.5" fill="none" stroke="${t.accent}" stroke-width="2.5" stroke-dasharray="1.2 6.8"/>`
        + `<circle cx="32" cy="32" r="21.5" fill="none" stroke="${t.accent}" stroke-width="1"/>`
        + `<ellipse cx="32" cy="32" rx="30" ry="10" fill="none" stroke="${t.metal}" stroke-width="1.2" transform="rotate(-32 32 32)"/>`
        + stroke('M46 40A17 17 0 0 1 29 49A15.5 15.5 0 0 1 15 33A12 12 0 0 1 28 21A10 10 0 0 1 39 31A7 7 0 0 1 31 39A4.5 4.5 0 0 1 27 34A3 3 0 0 1 31 31', t.base, 2.6)
        + sparkle(46, 20, 6, t.light) + sparkle(19, 43, 3.5, t.accent)
        + `<circle cx="56.5" cy="16.5" r="3.5" fill="${t.accent}" stroke="${t.light}"/>`
        + `<circle cx="7.5" cy="47.5" r="2.5" fill="${t.base}"/>`,

    // 7 · Archimago: doble círculo alquímico coronado, infinito y alas
    (t, id) => `<defs>${gradient(id, '#173a66', t.deep)}${gradient(`${id}g`, '#fff7d1', t.base)}</defs>`
        + mirrored(64, `<path d="M55 34C63 31 64 24 63 18C60 24 57 26 53 27ZM55 43C62 43 64 38 64 33C61 37 58 39 54 38Z" fill="url(#${id}g)" stroke="${t.shade}" stroke-width=".6"/>`)
        + `<circle cx="32" cy="37" r="25" fill="url(#${id})" stroke="${t.base}" stroke-width="2.5"/>`
        + `<circle cx="32" cy="37" r="20" fill="none" stroke="${t.accent}" stroke-width="1"/>`
        + `<circle cx="32" cy="37" r="22.6" fill="none" stroke="${t.base}" stroke-width="2.2" stroke-dasharray="1 5.1"/>`
        + stroke('M32 37C27 29 16 29 16 37S27 45 32 37S48 29 48 37S37 45 32 37Z', t.shade, 6)
        + stroke('M32 37C27 29 16 29 16 37S27 45 32 37S48 29 48 37S37 45 32 37Z', `url(#${id}g)`, 3.8)
        + `<path d="M18 16L15 3L24 9L32 0L40 9L49 3L46 16Q32 11 18 16Z" fill="url(#${id}g)" stroke="${t.shade}" stroke-width="1" stroke-linejoin="round"/>`
        + gem(32, 10, 7, 9, t, { fill: t.accent })
        + sparkle(32, 54, 4, t.accent),
];

/* ---------- Marcos del avatar (200 × 200; el avatar ocupa el radio 62) ---------- */

const leaf = 'M0 0C9-7 9-19 0-29C-9-19-9-7 0 0Z';

const FRAMES = [
    // 0 · un anillo liso
    (t) => ring(66, t.shade, 7) + ring(63, t.metal, 1.5),

    // 1 · bronce con muescas en los cuatro ejes
    (t) => ring(67, t.metal, 6) + ring(63, t.base, 2)
        + [0, 90, 180, 270].map((a) => (
            `<g transform="rotate(${a} 100 100)"><path d="M89 32L100 13L111 32L100 27Z" fill="${t.metal}" stroke="${t.shade}" stroke-linejoin="round"/>`
            + `<circle cx="100" cy="30" r="3.2" fill="${t.base}"/></g>`
        )).join('')
        + [45, 135, 225, 315].map((a) => `<path d="M100 27V37" stroke="${t.base}" stroke-width="2" transform="rotate(${a} 100 100)"/>`).join(''),

    // 2 · hojas rúnicas a los lados
    (t) => ring(66, '#1f8f68', 6) + ring(73, t.metal, 1.5) + ring(62.5, t.light, 1)
        + mirrored(200, [[226, 0.8], [248, 1], [270, 1.15], [292, 1], [312, 0.75]].map(([a, size]) => {
            const [x, y] = polar(a, 72);
            return `<g transform="translate(${x} ${y}) rotate(${a - 304}) scale(${size})">`
                + `<path d="${leaf}" fill="${t.base}" stroke="${t.metal}" stroke-width="1.2"/>${stroke('M0-3V-23', t.deep, 1.2)}</g>`;
        }).join(''))
        + stroke('M88 27L100 17L112 27M94 30L100 24L106 30', t.accent, 2.5)
        + stroke('M88 173L100 183L112 173', t.accent, 2.5)
        + gem(100, 31, 9, 12, t),

    // 3 · cristales en punta y halo
    (t, id) => `<defs><radialGradient id="${id}"><stop offset=".58" stop-color="${t.base}" stop-opacity=".55"/>`
        + `<stop offset="1" stop-color="${t.base}" stop-opacity="0"/></radialGradient></defs>`
        + `<path fill="url(#${id})" fill-rule="evenodd" d="M100 6a94 94 0 1 0 .1 0ZM100 38a62 62 0 1 1-.1 0Z"/>`
        + ring(65, t.metal, 3.5) + ring(73, t.metal, 1.2)
        + [45, 135, 225, 315].map((a) => gem(...polar(a, 76), 11, 24, t, { fill: t.accent, turn: a })).join('')
        + [-1, 1].map((side) => (
            gem(100 + side * 78, 100, 36, 17, t)
            + gem(100 + side * 68, 82, 7, 18, t, { turn: side * 68 })
            + gem(100 + side * 68, 118, 7, 18, t, { turn: -side * 68 })
        )).join('')
        + mirrored(200, gem(116, 33, 9, 24, t, { turn: 24 }))
        + gem(100, 24, 21, 45, t)
        + gem(100, 173, 15, 30, t)
        + sparkle(148, 36, 6, t.light, 'twinkle') + sparkle(46, 154, 4, t.light, 'twinkle late'),

    // 4 · doble aro antiguo con nebulosa y gema clave
    (t, id) => `<defs>${gradient(id, '#c4b5fd', '#2c2470')}</defs>`
        + ring(71.5, `url(#${id})`, 10) + ring(65.5, t.metal, 3) + ring(78, t.metal, 3)
        + [20, 62, 105, 148, 196, 244, 290, 338].map((a, i) => sparkle(...polar(a, 71.5), i % 2 ? 2.5 : 3.8, WHITE, i % 3 ? '' : 'twinkle')).join('')
        + [45, 135, 225, 315].map((a) => (
            gem(...polar(a, 80), 15, 22, t, { fill: t.metal, edge: t.shade, turn: a }) + gem(...polar(a, 80), 7, 11, t, { turn: a })
        )).join('')
        + mirrored(200, stroke('M122 28C134 22 146 28 148 38C142 33 135 33 132 37M22 92C14 96 14 104 22 108', t.metal, 2.5))
        + `<path d="M75 30L88 12H112L125 30L112 42H88Z" fill="${t.deep}" stroke="${t.metal}" stroke-width="3" stroke-linejoin="round"/>`
        + gem(100, 26, 20, 32, t)
        + gem(100, 178, 14, 20, t),

    // 5 · crestas en llamas y sello real
    (t, id) => `<defs>${gradient(id, '#fb7185', '#7f0d26')}</defs>`
        + mirrored(200,
            ['M160 150C184 140 198 120 196 92C191 110 184 118 174 121C186 102 190 80 182 58C181 80 175 94 164 100Z',
                'M170 90C186 78 192 56 182 30C181 48 172 58 158 58Z',
                'M146 164C164 174 184 166 192 146C182 156 170 156 162 150Z',
            ].map((d) => `<path d="${d}" fill="url(#${id})" stroke="${t.metal}" stroke-width="2.2" stroke-linejoin="round"/>`).join('')
            + stroke('M140 40C150 30 162 28 170 34C161 32 156 36 156 42', t.metal, 2))
        + ring(71, '#9f1239', 10) + ring(65, t.metal, 3) + ring(77, t.metal, 2.5)
        + ring(71, t.metal, 2, ' stroke-dasharray="2 11"')
        + mirrored(200, stroke('M112 22C122 8 138 10 140 22C133 16 126 18 124 26', t.metal, 3))
        + `<path d="M78 36L82 14L92 24L100 4L108 24L118 14L122 36Q100 28 78 36Z" fill="${t.metal}" stroke="${t.shade}" stroke-width="1.5" stroke-linejoin="round"/>`
        + gem(100, 28, 18, 26, t, { edge: t.light })
        + `<path d="M84 170L100 162L116 170L100 196Z" fill="${t.metal}" stroke="${t.shade}" stroke-linejoin="round"/>`
        + gem(100, 175, 12, 18, t),

    // 6 · anillos orbitales, gemas laterales y filigrana
    (t, id) => `<defs><mask id="${id}"><rect width="200" height="200" fill="#fff"/><circle cx="100" cy="100" r="63" fill="#000"/></mask></defs>`
        + `<g mask="url(#${id})" fill="none">`
        + [-28, 28].map((turn, i) => `<ellipse cx="100" cy="100" rx="97" ry="36" stroke="${i ? t.accent : t.metal}" stroke-width="2" transform="rotate(${turn} 100 100)"/>`).join('')
        + '</g>'
        + ring(66, t.metal, 4) + ring(73, t.accent, 1.5) + ring(80, t.metal, 3, ' stroke-dasharray="1.5 9"')
        + [[20, 58, 6], [180, 142, 5], [176, 55, 4], [26, 146, 3.5]].map(([x, y, r], i) => (
            `<circle cx="${x}" cy="${y}" r="${r}" fill="${i % 2 ? t.base : t.accent}" stroke="${t.light}" stroke-width="1.5"/>`
        )).join('')
        + mirrored(200,
            gem(186, 100, 18, 28, t, { fill: t.accent })
            + stroke('M169 82C182 78 192 68 190 56M169 118C182 122 192 132 190 144', t.metal, 2.2)
            + stroke('M104 182C118 196 140 192 146 178C138 186 130 184 130 176C132 181 138 180 138 176', t.metal, 2.4)
            + stroke('M108 18C120 6 136 8 142 20C134 14 128 17 129 23', t.metal, 2.4))
        + sparkle(100, 20, 19, t.metal) + gem(100, 20, 13, 17, t, { fill: t.accent })
        + gem(100, 180, 13, 19, t)
        + sparkle(48, 30, 6, t.light, 'twinkle') + sparkle(158, 172, 5, t.light, 'twinkle late'),

    // 7 · corona, alas, doble círculo alquímico y aura
    (t, id) => `<defs><radialGradient id="${id}a"><stop offset=".6" stop-color="${t.accent}" stop-opacity=".65"/>`
        + `<stop offset=".8" stop-color="${t.base}" stop-opacity=".3"/><stop offset="1" stop-color="${t.base}" stop-opacity="0"/></radialGradient>`
        + `${gradient(id, '#fff7d1', '#e0a81c')}</defs>`
        + `<path class="aura" fill="url(#${id}a)" fill-rule="evenodd" d="M100 2a98 98 0 1 0 .1 0ZM100 38a62 62 0 1 1-.1 0Z"/>`
        + mirrored(200,
            ['M166 82C186 72 196 52 190 24C185 50 176 62 160 66Z',
                'M172 100C192 96 200 80 199 56C192 76 182 86 169 86Z',
                'M173 116C190 118 199 108 200 92C192 104 184 107 173 104Z',
                'M168 133C184 140 195 134 199 122C190 128 182 128 171 120Z',
                'M160 148C170 160 184 160 191 151C182 153 174 150 165 140Z',
            ].map((d) => `<path d="${d}" fill="url(#${id})" stroke="${t.shade}" stroke-width="1.2" stroke-linejoin="round"/>`).join('')
            + stroke('M167 78C178 70 186 58 188 40M172 96C182 92 190 82 194 70', t.accent, 1.4))
        + ring(65.5, `url(#${id})`, 4.5) + ring(78, `url(#${id})`, 2.5)
        + ring(71.8, t.accent, 5, ' stroke-dasharray="1.5 7.9"')
        + ring(71.8, t.base, 1)
        + mirrored(200, stroke('M110 182C126 194 148 188 154 174C146 182 138 180 138 172', `url(#${id})`, 3))
        + `<path d="M66 37L58 6L80 21L100 0L120 21L142 6L134 37Q100 24 66 37Z" fill="url(#${id})" stroke="${t.shade}" stroke-width="1.5" stroke-linejoin="round"/>`
        + gem(100, 19, 15, 23, t, { fill: t.accent, edge: WHITE })
        + [[58, 7], [142, 7]].map(([x, y]) => gem(x, y, 8, 11, t, { fill: t.accent })).join('')
        + `<path d="M76 172L90 163H110L124 172L100 198Z" fill="url(#${id})" stroke="${t.shade}" stroke-linejoin="round"/>`
        + gem(100, 176, 17, 24, t, { fill: t.accent, edge: WHITE })
        + [[32, 30, 7], [172, 40, 4], [22, 168, 5], [176, 170, 7]].map(([x, y, r], i) => sparkle(x, y, r, WHITE, i % 2 ? 'twinkle late' : 'twinkle')).join(''),
];

/* ---------- Barra: remate, gema clave e hilos ---------- */

/** Remate del extremo derecho (24 × 40). */
const CAPS = [
    null,
    (t) => `<path d="M5 8L22 20L5 32L10 20Z" fill="${t.metal}" stroke="${t.shade}" stroke-linejoin="round"/>`
        + `<circle cx="9" cy="20" r="2.5" fill="${t.base}"/>`,
    (t) => `<path d="M8 20C10 10 17 7 23 7C22 14 17 19 8 20ZM8 20C10 30 17 33 23 33C22 26 17 21 8 20Z" fill="${t.base}" stroke="${t.metal}" stroke-linejoin="round"/>`
        + gem(8, 20, 9, 14, t, { fill: t.light }),
    (t) => gem(14, 9, 6, 13, t, { turn: 35 }) + gem(14, 31, 6, 13, t, { turn: -35 }) + gem(11, 20, 20, 30, t),
    (t) => stroke('M8 8C16 6 22 10 22 15M8 32C16 34 22 30 22 25', t.metal, 2)
        + gem(11, 20, 21, 32, t, { fill: t.metal, edge: t.shade }) + gem(11, 20, 10, 17, t),
    (t) => `<path d="M6 8C16 9 23 3 23 1C24 10 20 15 15 16C20 17 23 19 24 20C23 21 20 23 15 24C20 25 24 30 23 39C23 37 16 31 6 32L10 20Z" fill="${t.base}" stroke="${t.metal}" stroke-width="1.5" stroke-linejoin="round"/>`
        + gem(9, 20, 12, 18, t, { fill: t.light }),
    (t) => `<ellipse cx="11" cy="20" rx="6" ry="17" fill="none" stroke="${t.metal}" stroke-width="1.5" transform="rotate(32 11 20)"/>`
        + `<circle cx="11" cy="20" r="9" fill="${t.accent}" stroke="${t.metal}" stroke-width="2"/>`
        + sparkle(11, 20, 8, WHITE) + `<circle cx="21" cy="6" r="2.5" fill="${t.base}"/>`,
    (t, id) => `<defs>${gradient(id, '#fff7d1', '#e0a81c')}</defs>`
        + `<path d="M4 7C14 9 20 6 23 0C24 10 21 14 17 15L24 20L17 25C21 26 24 30 23 40C20 34 14 31 4 33L9 20Z" fill="url(#${id})" stroke="${t.shade}" stroke-linejoin="round"/>`
        + gem(10, 20, 15, 24, t, { fill: t.accent, edge: WHITE }) + sparkle(21, 20, 3.5, WHITE, 'twinkle'),
];

/** Gema clave sobre el centro de la barra (64 × 24). */
const KEYSTONES = [
    null, null, null, null,
    (t) => stroke('M14 17C22 17 24 12 28 10M50 17C42 17 40 12 36 10', t.metal, 2)
        + gem(32, 12, 16, 20, t, { fill: t.metal, edge: t.shade }) + gem(32, 12, 8, 11, t),
    (t) => mirrored(64, stroke('M24 15C16 17 6 16 4 10C8 13 13 12 14 9', t.metal, 2))
        + `<path d="M22 14L26 5L32 1L38 5L42 14L32 23Z" fill="${t.metal}" stroke="${t.shade}" stroke-linejoin="round"/>`
        + gem(32, 12, 11, 16, t, { edge: t.light }),
    (t) => mirrored(64, stroke('M23 14C15 15 8 13 1 17', t.metal, 1.6) + `<circle cx="9" cy="10" r="2" fill="${t.accent}"/>`)
        + sparkle(32, 12, 14, t.metal) + gem(32, 12, 12, 15, t, { fill: t.accent }),
    (t, id) => `<defs>${gradient(id, '#fff7d1', '#e0a81c')}</defs>`
        + mirrored(64, `<path d="M24 12C17 4 8 4 2 1C6 9 12 11 17 12C11 13 7 15 5 19C12 19 19 17 25 17Z" fill="url(#${id})" stroke="${t.shade}" stroke-width=".8" stroke-linejoin="round"/>`)
        + `<path d="M22 12L27 3L32 0L37 3L42 12L32 24Z" fill="url(#${id})" stroke="${t.shade}" stroke-linejoin="round"/>`
        + gem(32, 12, 13, 18, t, { fill: t.accent, edge: WHITE }),
];

const line = (d, color, width, opacity = 1) => (
    stroke(d, color, width, ` vector-effect="non-scaling-stroke" opacity="${opacity}"`)
);

/** Hilos alrededor de la barra (200 × 60, se estiran a lo ancho; la barra va en y = 30). */
const THREADS = [
    null,
    null,
    (t) => line('M2 17H198M2 43H198', t.metal, 1, 0.75),
    (t) => line('M6 17H92L100 14L108 17H194', t.metal, 1.2, 0.8) + line('M6 43H92L100 46L108 43H194', t.metal, 1.2, 0.8),
    (t) => line('M2 16C50 13 70 19 100 14C130 19 150 13 198 16', t.metal, 1.5)
        + line('M2 45C50 50 150 50 198 45', t.metal, 1.5) + line('M30 49C70 55 130 55 170 49', t.accent, 1, 0.8),
    (t) => line('M0 20C40 4 75 17 100 12C125 17 160 4 200 20', t.metal, 1.6)
        + line('M0 41C45 60 80 44 100 48C120 44 155 60 200 41', t.metal, 1.6)
        + line('M12 46C60 62 140 62 188 46', t.accent, 1, 0.9),
    (t) => line('M0 30C10 0 190 0 200 30', t.metal, 1.2, 0.85) + line('M0 30C10 60 190 60 200 30', t.accent, 1.2, 0.85)
        + line('M4 16C60 40 140 2 196 44', t.metal, 0.8, 0.5) + line('M20 51C60 44 80 55 100 49C120 55 140 44 180 51', t.metal, 1.4),
    (t) => line('M0 18C30 0 70 16 100 9C130 16 170 0 200 18', t.metal, 2)
        + line('M0 42C30 60 70 44 100 51C130 44 170 60 200 42', t.metal, 2)
        + line('M8 13C50 -4 80 20 100 14C120 20 150 -4 192 13', t.accent, 1, 0.9)
        + line('M8 47C50 64 80 40 100 46C120 40 150 64 192 47', t.accent, 1, 0.9)
        + line('M24 54C70 64 130 64 176 54', t.metal, 0.8, 0.7) + line('M24 6C70 -4 130 -4 176 6', t.metal, 0.8, 0.7),
];

/** Adorno bajo el centro de la barra, solo en los dos rangos más altos (64 × 16). */
const FOOTS = {
    6: (t) => mirrored(64, stroke('M28 7C22 12 12 11 10 5C14 9 18 7 17 4', t.metal, 1.6)) + gem(32, 8, 9, 13, t, { fill: t.accent }),
    7: (t) => mirrored(64, stroke('M27 6C20 14 8 12 4 3C9 9 16 9 16 4', t.metal, 2) + stroke('M27 10C22 15 18 15 14 14', t.accent, 1.2))
        + gem(32, 8, 12, 16, t, { fill: t.accent, edge: WHITE }),
};

/** Motas que flotan sobre la barra: posición (%) y retraso (s). */
const PARTICLES = {
    6: [[18, 18, 0], [46, 70, 1.6], [72, 20, 3.1], [90, 66, 0.8]],
    7: [[10, 72, 0.4], [24, 14, 2.2], [42, 78, 3.4], [58, 16, 1.1], [70, 76, 2.8], [84, 12, 0], [95, 70, 1.9]],
};

/* ---------- Uso ---------- */

export const emblemSvg = (theme) => (
    svg('rank-emblem', '0 0 64 64', EMBLEMS[drawingOf(theme)](colorsOf(theme), `emblema${++serial}`))
);

export const frameSvg = (theme) => (
    svg('avatar-frame', '0 0 200 200', FRAMES[drawingOf(theme)](colorsOf(theme), `marco${++serial}`))
);

/** Deja en el elemento el dibujo y sus colores, que usa ranks.css. */
export function applyTheme(element, theme) {
    element.dataset.rank = drawingOf(theme);
    for (const [name, color] of Object.entries(colorsOf(theme))) element.style.setProperty(`--rank-${name}`, color);
}

/**
 * Viste la barra: «bar» contiene un .rank-track con la barra de progreso dentro. El
 * emblema va a la izquierda y los adornos alrededor de la barra.
 */
export function decorateBar(bar, theme) {
    const index = drawingOf(theme);
    const colors = colorsOf(theme);
    const track = bar.querySelector('.rank-track');
    for (const old of bar.querySelectorAll('[data-ornament]')) old.remove();
    applyTheme(bar, theme);

    const html = [];
    if (THREADS[index]) html.push(svg('rank-threads', '0 0 200 60', THREADS[index](colors), ' preserveAspectRatio="none" data-ornament'));
    if (CAPS[index]) html.push(svg('rank-cap', '0 0 24 40', CAPS[index](colors, `remate${++serial}`), ' data-ornament'));
    if (KEYSTONES[index]) html.push(svg('rank-keystone', '0 0 64 24', KEYSTONES[index](colors, `clave${++serial}`), ' data-ornament'));
    if (FOOTS[index]) html.push(svg('rank-foot', '0 0 64 16', FOOTS[index](colors), ' data-ornament'));
    for (const [x, y, delay] of PARTICLES[index] ?? []) {
        html.push(`<i class="rank-particle" data-ornament style="--x:${x / 100};top:${y}%;animation-delay:-${delay}s"></i>`);
    }
    track.insertAdjacentHTML('beforeend', html.join(''));

    const holder = document.createElement('template');
    holder.innerHTML = emblemSvg(theme);
    holder.content.firstElementChild.setAttribute('data-ornament', '');
    bar.prepend(holder.content);
}
