/*
 * Los gestos de las criaturas, sin DOM: qué hace cada uno, cuál toca y cada cuánto. Quien los pinta es
 * pet-motion.js. Un gesto es una lista de cuadros de Element.animate() con solo «transform» y «opacity»,
 * que empieza y termina en «none»: en reposo el dibujo queda en su rejilla de píxeles.
 */

/* ================= Para ajustar el ritmo ================= */

export const TIMING = {
    /** Entre un gesto y otro del familiar (y de la ficha abierta), en milisegundos. */
    hero: [7000, 16000],
    /** Entre un gesto y otro de la colección: uno solo, de una criatura al azar. */
    grid: [12000, 20000],
    /** Sin tocar nada durante este tiempo, le da sueño. */
    sleepyAfter: 45000,
    /** Con qué frecuencia un gesto trae además un símbolo: 0 nunca, 1 siempre. */
    emoteChance: 0.5,
};

/* ================= Gestos ================= */

/** El lado del dibujo. Las distancias van en píxeles suyos y salen en %: sirven a cualquier escala. */
const CELL = 64;
/** Un cuadro. Siempre las mismas funciones y en el mismo orden, para que el navegador no pase por matrices. */
const pose = (offset, { x = 0, y = 0, turn = 0, wide = 1, tall = 1 }, easing = 'ease-in-out') => ({
    offset, easing,
    transform: `translate(${(x / CELL) * 100}%, ${(-y / CELL) * 100}%) rotate(${turn}deg) scale(${wide}, ${tall})`,
});
const REST = { transform: 'none' };
/** La sombra del suelo: más chica y más clara cuanto más alto. */
const shade = (offset, height) => ({ offset, easing: 'ease-in-out', transform: `scaleX(${1 - height * 0.035})`, opacity: 1 - height * 0.05 });
const GROUND = { transform: 'none', opacity: 1 };

/**
 * body: los cuadros de la criatura; shadow: los de su sombra, si se despega del suelo. «side» es 1 o −1:
 * hacia dónde se ladea. Nunca se voltea en espejo: varias especies no son simétricas.
 */
export const GESTURES = {
    hop: {
        duration: 720,
        body: () => [REST, pose(0.18, { wide: 1.05, tall: 0.93 }, 'ease-out'), pose(0.46, { y: 7, wide: 0.97, tall: 1.04 }, 'ease-in'),
            pose(0.74, { wide: 1.04, tall: 0.95 }), REST],
        shadow: () => [GROUND, shade(0.18, 0), shade(0.46, 7), shade(0.74, 0), GROUND],
    },
    tilt: {
        duration: 720,
        body: (side) => [REST, pose(0.3, { turn: 4 * side }), pose(0.62, { turn: 4 * side }), REST],
    },
    wiggle: {
        duration: 520,
        sparks: true,
        body: (side) => [REST, pose(0.2, { x: side, turn: 3 * side }), pose(0.4, { x: -side, turn: -3 * side }),
            pose(0.6, { x: side, turn: 2 * side }), pose(0.8, { x: -side, turn: -1.5 * side }), REST],
    },
    bounce_double: {
        duration: 900,
        body: () => [REST, pose(0.1, { wide: 1.04, tall: 0.95 }, 'ease-out'), pose(0.28, { y: 5 }, 'ease-in'), pose(0.46, { wide: 1.04, tall: 0.95 }, 'ease-out'),
            pose(0.64, { y: 3 }, 'ease-in'), pose(0.82, { wide: 1.02, tall: 0.98 }), REST],
        shadow: () => [GROUND, shade(0.1, 0), shade(0.28, 5), shade(0.46, 0), shade(0.64, 3), shade(0.82, 0), GROUND],
    },
    float_bob: {
        duration: 1800,
        body: () => [REST, pose(0.3, { y: 4 }), pose(0.68, { y: -1 }), REST],
        shadow: () => [GROUND, shade(0.3, 4), shade(0.68, 0), GROUND],
    },
    /** La respuesta al tocarla; no sale al azar. */
    cheer: {
        duration: 460,
        body: () => [{ ...REST, easing: 'ease-out' }, pose(0.38, { y: 9, wide: 0.96, tall: 1.05 }, 'ease-in'), pose(0.74, { wide: 1.06, tall: 0.92 }), REST],
        shadow: () => [GROUND, shade(0.38, 9), shade(0.74, 0), GROUND],
    },
};

/** Lo que cada quien hace por su cuenta: las que vuelan o nadan flotan en vez de rebotar. */
const REPERTOIRE = {
    ground: ['hop', 'tilt', 'wiggle', 'bounce_double'],
    air: ['float_bob', 'tilt', 'wiggle', 'hop'],
};
/** En la colección, y cuando le da sueño, nada que llame mucho la atención. */
const DISCREET = { ground: ['tilt', 'hop'], air: ['tilt', 'float_bob'] };
const DROWSY = ['tilt', 'float_bob'];

const any = (list, random) => list[Math.min(list.length - 1, Math.floor(random() * list.length))];

/** El siguiente gesto, distinto del anterior. */
export function pickGesture(last, { flying = false, discreet = false, sleepy = false } = {}, random = Math.random) {
    const mood = flying ? 'air' : 'ground';
    const list = sleepy ? DROWSY : (discreet ? DISCREET : REPERTOIRE)[mood];
    return any(list.filter((name) => name !== last), random);
}

/** El símbolo que lo acompaña, o null. Con sueño, siempre «zZ». */
export function pickEmote({ sleepy = false } = {}, random = Math.random) {
    if (sleepy) return 'sleep';
    return random() < TIMING.emoteChance ? any(['star', 'heart', 'note'], random) : null;
}

export const isSleepy = (lastTouch, now) => now - lastTouch > TIMING.sleepyAfter;
export const pickDelay = ([least, most], random = Math.random) => Math.round(least + (most - least) * random());

/** Dónde empieza la respiración de la criatura número i, para que la colección no vaya a compás. */
export const idleDelay = (i) => `${-((i * 0.37) % 1.1).toFixed(2)}s`;

/* ================= Símbolos ================= */

/** Dibujados píxel a píxel, como las criaturas: # es un píxel. */
const EMOTES = {
    star: ['...#...', '...#...', '..###..', '#######', '..###..', '...#...', '...#...'],
    heart: ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'],
    note: ['..#....', '..##...', '..#.#..', '..#..#.', '..#....', '###....', '###....'],
    sleep: ['.....####', '.......#.', '......#..', '###..####', '..#......', '.#.......', '###......'],
    spark: ['.#.', '###', '.#.'],
};
export const EMOTE_KEYS = ['star', 'heart', 'note', 'sleep'];

/** Un símbolo como SVG. --w y --h son sus píxeles; el tamaño lo da --u, como en las criaturas. */
export function emoteSvg(name) {
    const rows = EMOTES[name];
    const path = rows.flatMap((row, y) => [...row.matchAll(/#+/g)].map(({ 0: run, index }) => `M${index} ${y}h${run.length}v1h-${run.length}z`)).join('');
    return `<svg viewBox="0 0 ${rows[0].length} ${rows.length}" style="--w: ${rows[0].length}; --h: ${rows.length}" shape-rendering="crispEdges" focusable="false"><path d="${path}"/></svg>`;
}

/* ================= Cada cuánto ================= */

/**
 * Llama a play(último gesto) a intervalos al azar mientras canMove() sea cierto; play devuelve el que hizo,
 * o null si no había quién. Al cambiar algo (pausa, pestaña oculta, movimiento reducido) se llama a sync():
 * si ya no se puede, no queda ningún temporizador.
 */
export function createGestureLoop({ delay, canMove, play, random = Math.random, set = (run, ms) => setTimeout(run, ms), clear = (id) => clearTimeout(id) }) {
    let timer = null;
    let last = null;
    const wait = () => { timer = set(turn, pickDelay(delay, random)); };
    function turn() {
        timer = null;
        if (!canMove()) return;
        last = play(last) ?? last;
        wait();
    }
    return {
        sync() {
            if (!canMove()) {
                if (timer !== null) clear(timer);
                timer = null;
            } else if (timer === null) {
                wait();
            }
        },
        get waiting() { return timer !== null; },
    };
}
