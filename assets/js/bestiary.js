/*
 * Bestiario y cofres sin DOM ni datos: el dibujo de cada criatura y de cada cofre, y las cuentas que
 * comparten el inicio, pets.html, las celebraciones y los recorridos de dev/. La animación es CSS
 * (sprites.css). Los nombres y las reglas vienen de la base: aquí solo está lo que depende del dibujo.
 */

/** Las criaturas tienen su propia escala: la más alta es «mítica», no «legendaria». */
export const PET_RARITIES = { common: 'Común', rare: 'Rara', epic: 'Épica', mythic: 'Mítica' };

export const LAST_STAGE = 3;

/* shadow: centro y ancho de la sombra de cada etapa, en píxeles del dibujo; flies: etapas que no pisan el suelo */
const GROUND = {
    ajolote_tinta: { shadow: [[30, 43], [32, 42], [32, 61]], flies: [3] },
    buho_papiro: { shadow: [[33, 34], [32, 59], [32, 61]], flies: [3] },
    zorro_grafito: { shadow: [[26, 41], [32, 36], [36, 40]] },
    tortuga_abaco: { shadow: [[30, 43], [32, 45], [32, 48]] },
    escarabajo_compas: { shadow: [[30, 37], [28, 49], [33, 58]], flies: [3] },
    can_tricefalo: { shadow: [[38, 41], [30, 38], [28, 41]] },
    murcielago_astral: { shadow: [[34, 53], [32, 61], [32, 59]], flies: [1, 2, 3] },
    tigre_cuarzo: { shadow: [[32, 37], [31, 38], [27, 46]] },
    serpiente_fractal: { shadow: [[32, 52], [34, 55], [32, 61]] },
    hipogrifo_runico: { shadow: [[30, 31], [30, 37], [20, 27]] },
    fenix_margen: { shadow: [[26, 30], [26, 37], [32, 59]], flies: [3] },
    golem_angulos: { shadow: [[31, 26], [32, 35], [32, 61]] },
    manticora_algebra: { shadow: [[34, 37], [34, 47], [34, 47]] },
    dragon_infinito: { shadow: [[28, 41], [32, 49], [30, 55]] },
    quimera_grimorio: { shadow: [[32, 61], [32, 55], [36, 55]] },
};

export const SPECIES_KEYS = Object.keys(GROUND);

/** A qué altura del dibujo queda la cabeza en cada etapa, más o menos: encima salen los símbolos. */
const HEAD = [28, 13, 4];

const sheet = (path) => new URL(`../${path}.webp`, import.meta.url).href;

/**
 * Una criatura en su etapa. Es decorativa: su nombre va siempre en texto al lado. unknown: solo la
 * silueta. El tamaño lo da --u, los píxeles de pantalla por píxel del dibujo.
 */
export function petSprite(key, stage, { unknown = false } = {}) {
    const { shadow, flies = [] } = GROUND[key];
    const [x, width] = shadow[stage - 1];
    const classes = `sprite is-pet${flies.includes(stage) ? ' is-flying' : ''}${unknown ? ' is-unknown' : ''}`;
    return `<span class="${classes}" aria-hidden="true" style="--shadow-x: ${x}; --shadow: ${width}; --head: ${HEAD[stage - 1]}">`
        + `<span class="pixels" style="background-image: url('${sheet(`pets/${key}_s${stage}`)}')"></span></span>`;
}

/**
 * El lugar donde vive esa especie: un fondo de 160×96 que va detrás de la criatura, dentro de un .scene
 * (sprites.css). Es decorativo. De una especie sin descubrir no se enseña.
 */
export const habitat = (key) => (
    `<span class="habitat" aria-hidden="true"><img src="${sheet(`habitats/${key}`)}" alt="" width="160" height="96" decoding="async" draggable="false"></span>`);

/** El fondo vertical de su carta: 120×168, con la criatura parada en la fila 104. También es decorativo. */
export const cardArt = (key) => (
    `<img class="card-art" src="${sheet(`habitats-card/${key}`)}" alt="" width="120" height="168" decoding="async" draggable="false">`);

/** state: 'closed', 'opening' o 'open'. */
export const chestSprite = (type, state = 'closed') => (
    `<span class="sprite is-chest" aria-hidden="true" data-state="${state}">`
    + `<span class="pixels" style="background-image: url('${sheet(`chests/${type}`)}')"></span></span>`);

/** Cristal de esencia. */
export const ESSENCE_ICON = '<svg class="essence-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'
    + '<path class="essence-body" d="M12 1.500 20 9l-8 13.500L4 9Z"/><path class="essence-cut" d="M4 9h16M12 1.500 8.500 9 12 22.500 15.500 9Z"/></svg>';

/**
 * Cuánto le falta para su siguiente etapa, o null en la última. La experiencia es el total desde que
 * nació, y «goal» también. «rules» trae stage2_xp y stage3_xp, como get_bestiary().
 */
export function nextStage({ stage, xp }, rules) {
    if (stage >= LAST_STAGE) return null;
    const goal = stage === 1 ? rules.stage2_xp : rules.stage3_xp;
    return { stage: stage + 1, goal, missing: Math.max(0, goal - xp), progress: Math.min(1, xp / goal), ready: xp >= goal };
}

/**
 * La barra de experiencia de una criatura, igual en la colección, en la ficha y con el familiar: la cifra y
 * el porcentaje son el total acumulado sobre la meta de su etapa (350 de 700 es 50 %).
 * label va bajo la barra de la colección; detail, en la ficha; spoken es lo que se lee en voz alta.
 */
export function experience(pet, rules) {
    const next = nextStage(pet, rules);
    if (!next) {
        const goal = rules.stage3_xp;
        return { now: goal, goal, progress: 1, percent: 100, state: 'max', label: 'Etapa máx.', detail: 'Etapa máxima', spoken: 'Etapa máxima' };
    }
    const { goal, missing, progress, ready } = next;
    const total = `${pet.xp} / ${goal} XP`;
    const left = `${missing === 1 ? 'Falta' : 'Faltan'} ${missing} XP`;
    // sin redondear hacia arriba: 100 % solo cuando ya puede evolucionar
    const percent = Math.floor(progress * 100);
    return {
        now: Math.min(pet.xp, goal), goal, progress, percent,
        state: ready ? 'ready' : 'growing',
        label: ready ? '¡Evoluciona!' : left,
        detail: ready ? `${total} · ¡Ya puede evolucionar!` : `${total} · ${left} para evolucionar`,
        spoken: `${pet.xp} de ${goal} de experiencia, ${percent} %`,
    };
}

/* ---------- Filtros de la colección ---------- */

/** Lo que recorre el botón de rareza, en orden y en círculo. */
export const RARITY_CYCLE = ['all', ...Object.keys(PET_RARITIES)];

export const nextRarity = (current) => RARITY_CYCLE[(RARITY_CYCLE.indexOf(current) + 1) % RARITY_CYCLE.length];

export const rarityLabel = (rarity) => PET_RARITIES[rarity] ?? 'Todas';

const SPECIES_OF = { all: '', common: ' comunes', rare: ' raras', epic: ' épicas', mythic: ' míticas' };

/** Qué decir cuando ninguna especie pasa los filtros. */
export const emptyCollection = ({ rarity, state }) => (state === 'unknown'
    ? `¡Ya descubriste todas las especies${SPECIES_OF[rarity]}!`
    : `Aún no tienes especies${SPECIES_OF[rarity]}.`);

/** En cuántos cofres, como mucho, sale una épica o mejor, y una mítica. */
export const guaranteedIn = (book) => ({
    epic: Math.max(1, book.pity_epic_threshold - book.pity_epic_counter),
    mythic: Math.max(1, book.pity_mythic_threshold - book.pity_mythic_counter),
});

/** De qué rangos sale cada cofre, contando desde 1: «Rangos 1 y 2», «Rango 7 en adelante». */
export function rankSpan(odds, index) {
    const from = odds[index].min_rank_position + 1;
    const next = odds[index + 1];
    if (!next) return `Rango ${from} en adelante`;
    const to = next.min_rank_position;
    if (from === to) return `Rango ${from}`;
    return `Rangos ${from} ${to - from === 1 ? 'y' : 'a'} ${to}`;
}
