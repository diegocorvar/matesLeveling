/*
 * Voces de la sesión de estudio y efectos del Bestiario y del nivel. Suenan de una en una: la de una tarjeta corta a la
 * anterior; las del final se encadenan con una pausa. Con Web Audio las voces ya están
 * decodificadas en memoria; si no se puede, se usa <audio>. Un fallo nunca se muestra.
 * La primera mitad son funciones puras, sin navegador.
 */

import { SPECIES_KEYS } from './bestiary.js';
import { handOffVoice, loadAudioPrefs, saveAudioPrefs, takeHandedVoice } from './storage.js';

/** Carpeta de assets/audio/ → archivos (.mp3). La carpeta es el contexto en que suenan. */
export const POOLS = {
    'card/correct': ['clavado', 'correcto', 'exacto', 'listo'],
    'card/corrected': ['corregido', 'eso_es', 'mucho_mejor'],
    'card/almost': ['casi', 'muy_cerca'],
    'card/almost/simplify': ['simplificala'],
    'card/almost/format': ['revisa_la_forma'],
    'card/incorrect': ['casi_mal', 'no_era_esa', 'ups'],
    'session/perfect': ['impecable', 'perfecto', 'sin_fallos'],
    'session/good': ['bien_hecho', 'buen_trabajo'],
    'session/ok': ['no_esta_mal'],
    'session/comeback': ['asi_se_corrige', 'buena_recuperacion', 'que_remontada'],
    'session/retry': ['la_proxima_es_tuya', 'no_te_rindas', 'respira_y_vuelve', 'sigue_intentando', 'tu_puedes'],
    'milestone/star': ['estrella_ganada'],
    'milestone/rank_up': ['subiste_de_rango'],
    'milestone/achievement': ['logro'],
};

/**
 * Efectos del Bestiario y el de subir de nivel (scripts/generate_bestiary_sfx.py). No los descarga init(): cada pantalla pide
 * los suyos con prepare() cuando ya se sabe que van a sonar.
 */
export const SFX = {
    'sfx/chest': [
        'shake_pergamino', 'shake_cuarzo', 'shake_astral', 'shake_mitico',
        'reveal_common', 'reveal_rare', 'reveal_epic', 'reveal_mythic', 'essence_gain',
    ],
    'sfx/evolution': ['evolve_s2', 'evolve_s3'],
    'sfx/level': ['level_up'],
    'sfx/pets': SPECIES_KEYS,
};

/** Un solo archivo por especie: la cría suena más aguda y la adulta más grave. */
export const CRY_RATES = { 1: 1.14, 2: 1, 3: 0.88 };
/** El grito de una criatura en esa etapa: «sfx/pets/<especie>@<etapa>». */
export const cryOf = (species, stage) => `sfx/pets/${species}@${stage}`;
/** Archivo y velocidad de un sonido. */
export function fileAndRate(clip) {
    const [file, stage] = clip.split('@');
    return { file, rate: CRY_RATES[stage] ?? 1 };
}

/** El campanazo de clase se sintetiza aquí, sin archivo: frecuencia y entrada (s) de cada nota. */
export const CHIME = 'synth/chime';
const CHIME_NOTES = [[784, 0], [1174.7, 0.13]];
/** Cuánto tarda en apagarse cada nota. */
const RING_SECONDS = 0.7;

export const clipsOf = (folder) => POOLS[folder].map((name) => `${folder}/${name}`);

/** Pausa entre dos voces encadenadas. Un efecto entra casi pegado: es la misma jugada. */
export const GAP_MS = 320;
export const SFX_GAP_MS = 80;
const gapBefore = (clip) => (clip.startsWith('sfx/') ? SFX_GAP_MS : GAP_MS);
/** En un «casi», cuántas veces suena la voz del motivo en lugar de la general. */
const REASON_SHARE = 0.7;
/** Motivos de «casi» que son de simplificar; el resto son de forma. */
const SIMPLIFY = new Set(['fraction', 'integer', 'root', 'solveRoot']);

/** Una voz al azar, distinta de la última si hay más de una. */
export function pickClip(clips, last, random = Math.random) {
    const options = clips.length > 1 ? clips.filter((clip) => clip !== last) : clips;
    return options[Math.floor(random() * options.length)];
}

export function pickAlmost(reason, last, random = Math.random) {
    const specific = clipsOf(SIMPLIFY.has(reason) ? 'card/almost/simplify' : 'card/almost/format');
    const general = clipsOf('card/almost');
    const wantsSpecific = random() < REASON_SHARE && !specific.includes(last);
    return pickClip(wantsSpecific ? specific : general, last, random);
}

/**
 * Voz de una respuesta calificada. «before» es como iba hoy la tarjeta ('failed',
 * 'almost' o nada): al segundo fallo seguido, en vez del error suena un ánimo.
 */
export function verdictPool(failed, before) {
    if (failed) return before === 'failed' ? 'session/retry' : 'card/incorrect';
    return before ? 'card/corrected' : 'card/correct';
}

/**
 * Cómo fue la sesión, por orden de prioridad. «summary» es el de completeSession(). Una
 * sesión terminada tiene todo corregido, así que nunca suena un ánimo de «session/retry». La
 * extendida no otorga Perfect: sus voces tampoco lo dicen.
 */
export function sessionPool({ firstTry, corrected, evaluable, flawless, kind = 'daily' }) {
    if (flawless && evaluable > 0 && kind !== 'extended') return 'session/perfect';
    // dos o más corregidos, o todo lo acertado salió corrigiendo: es una remontada
    if (corrected >= 2 || (corrected > 0 && firstTry === 0)) return 'session/comeback';
    if (firstTry > corrected) return 'session/good';
    return 'session/ok';
}

/**
 * Lo que suena al terminar una sesión, en orden: el resultado y después los hitos. El de los
 * logros suena una sola vez, aunque lleguen varios.
 */
export function endPools(summary, { rankUp = false } = {}) {
    return [
        sessionPool(summary),
        rankUp && 'milestone/rank_up',
        summary.stars && 'milestone/star',
        summary.achievements?.length && 'milestone/achievement',
    ].filter(Boolean);
}

/**
 * Cola de una sola voz. start(clip, done) devuelve { cancel } y llama a done cuando
 * termina (nunca antes de devolver). gap(clip) es la pausa que va antes de ese.
 */
export function createQueue(start, gap = gapBefore) {
    let pending = [];
    let active = null;
    let timer = null;

    function pump() {
        if (active || timer !== null || !pending.length) return;
        active = start(pending.shift(), () => {
            active = null;
            if (!pending.length) return;
            timer = setTimeout(() => {
                timer = null;
                pump();
            }, gap(pending[0]));
        });
    }

    return {
        add(...clips) {
            pending.push(...clips);
            pump();
        },
        clear() {
            pending = [];
            clearTimeout(timer);
            timer = null;
            active?.cancel();
            active = null;
        },
    };
}

/* ---------- Navegador ---------- */

const url = (file) => new URL(`../audio/${file}.mp3`, import.meta.url).href;

/** Avisa qué voz empieza ('start') y cuál termina ('end'), con la voz en «detail». */
export const voiceEvents = new EventTarget();
const tell = (type, clip) => voiceEvents.dispatchEvent(new CustomEvent(type, { detail: clip }));

const loading = new Map();
const buffers = new Map();
let context = null;
let prefs = null;

/** Descarga y decodifica sin esperar a ningún gesto. */
function preload(file) {
    const Decoder = globalThis.OfflineAudioContext ?? globalThis.webkitOfflineAudioContext;
    if (!Decoder) return Promise.resolve();
    if (!loading.has(file)) {
        loading.set(file, fetch(url(file))
            .then((response) => {
                if (!response.ok) throw new Error(response.status);
                return response.arrayBuffer();
            })
            // con callbacks: Safari antiguo no devuelve una promesa
            .then((data) => new Promise((resolve, reject) => {
                new Decoder(1, 1, 44100).decodeAudioData(data, resolve, reject);
            }))
            .then((buffer) => { buffers.set(file, buffer); })
            .catch(() => { /* se intentará con <audio> */ }));
    }
    return loading.get(file);
}

/** Los navegadores solo dejan sonar después de un toque o una tecla. */
function unlock() {
    const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!Context) return;
    try {
        if (!context) {
            context = new Context();
            // iOS necesita que suene algo dentro del gesto
            const silence = context.createBufferSource();
            silence.buffer = context.createBuffer(1, 1, 22050);
            silence.connect(context.destination);
            silence.start();
        }
        if (context.state !== 'running') context.resume().catch(() => {});
    } catch {
        context = null;
    }
}

/** Notas suaves que se apagan solas. */
function ring() {
    const out = context.createGain();
    out.connect(context.destination);
    const at = context.currentTime;
    for (const [hertz, delay] of CHIME_NOTES) {
        const note = context.createOscillator();
        const volume = context.createGain();
        note.frequency.value = hertz;
        volume.gain.setValueAtTime(0.0001, at + delay);
        volume.gain.exponentialRampToValueAtTime(0.16, at + delay + 0.015);
        volume.gain.exponentialRampToValueAtTime(0.0001, at + delay + RING_SECONDS);
        note.connect(volume).connect(out);
        note.start(at + delay);
        note.stop(at + delay + RING_SECONDS);
    }
    return { ms: (CHIME_NOTES.at(-1)[1] + RING_SECONDS) * 1000 + 20, stop: () => out.disconnect() };
}

function start(clip, done) {
    let over = false;
    let timeout = null;
    let stop = () => {};
    const finish = () => {
        if (over) return;
        over = true;
        clearTimeout(timeout);
        tell('end', clip);
        done();
    };
    // si nunca llega el aviso de fin, se corta para que no suene más tarde encima de otra
    const giveUp = (ms) => {
        timeout = setTimeout(() => {
            stop();
            finish();
        }, ms);
    };

    tell('start', clip);
    const { file, rate } = fileAndRate(clip);
    const buffer = buffers.get(file);
    try {
        if (clip === CHIME) {
            // sin Web Audio no suena, y no pasa nada
            const bell = context ? ring() : { ms: 0, stop };
            stop = bell.stop;
            giveUp(bell.ms);
        } else if (context && buffer) {
            const source = context.createBufferSource();
            source.buffer = buffer;
            source.playbackRate.value = rate;
            source.connect(context.destination);
            source.onended = finish;
            stop = () => source.stop();
            source.start();
            giveUp((buffer.duration * 1000) / rate + 500);
        } else {
            const element = new Audio(url(file));
            // <audio> corrige el tono al cambiar la velocidad: aquí se quiere justo lo contrario
            for (const name of ['preservesPitch', 'mozPreservesPitch', 'webkitPreservesPitch']) {
                if (name in element) element[name] = false;
            }
            element.playbackRate = rate;
            element.onended = finish;
            element.onerror = finish;
            stop = () => element.pause();
            giveUp(8000);
            element.play().catch(finish);
        }
    } catch {
        giveUp(0);
    }

    return {
        cancel() {
            if (!over) tell('end', clip);
            over = true;
            clearTimeout(timeout);
            try { stop(); } catch { /* ya había terminado */ }
        },
    };
}

const queue = createQueue(start);

/** Elige la voz de un contexto y la recuerda, también entre sesiones. */
function choose(key, pick) {
    const clip = pick(prefs.last[key]);
    prefs.last[key] = clip;
    saveAudioPrefs(prefs);
    return clip;
}

const fromPool = (folder) => choose(folder, (last) => pickClip(clipsOf(folder), last));

/** Interrumpe lo que estuviera sonando. Con varias, se encadenan. */
function say(...clips) {
    queue.clear();
    queue.add(...clips);
}

export const sound = {
    /** Prepara esas voces (todas, si no se dice): primero las de tarjeta, que corren prisa. */
    init(folders = Object.keys(POOLS)) {
        prefs = loadAudioPrefs();
        // «pointerup», «click» y «keydown» cuentan como gesto del usuario; «pointerdown» no siempre
        for (const type of ['pointerup', 'touchend', 'click', 'keydown']) {
            document.addEventListener(type, unlock, { capture: true, passive: true });
        }
        const isCard = (folder) => folder.startsWith('card/');
        Promise.all(folders.filter(isCard).flatMap(clipsOf).map(preload))
            .then(() => folders.filter((f) => !isCard(f)).flatMap(clipsOf).forEach(preload));
    },

    /** Descarga esos sonidos por adelantado. Silenciado no gasta datos. */
    prepare(...clips) {
        if (!this.muted) clips.filter((clip) => clip !== CHIME).forEach((clip) => preload(fileAndRate(clip).file));
    },

    get muted() {
        prefs ??= loadAudioPrefs();
        return prefs.muted;
    },

    set muted(value) {
        prefs ??= loadAudioPrefs();
        prefs.muted = Boolean(value);
        saveAudioPrefs(prefs);
        if (prefs.muted) queue.clear();
    },

    /** Unas voces concretas, en ese orden, sin que cuenten como las últimas de su contexto. */
    play(...clips) {
        if (!this.muted) say(...clips);
    },

    /** Igual, pero a continuación de lo que esté sonando. */
    follow(...clips) {
        if (!this.muted) queue.add(...clips);
    },

    stop() {
        queue.clear();
    },

    verdict(failed, before, { selfGraded = false } = {}) {
        if (this.muted) return;
        const folder = verdictPool(failed, before);
        // en autoevaluación no se escribió nada: basta un «ups», sin juzgar la respuesta
        say(selfGraded && folder === 'card/incorrect' ? 'card/incorrect/ups' : fromPool(folder));
    },

    almost(reason) {
        if (!this.muted) say(choose('card/almost', (last) => pickAlmost(reason, last)));
    },

    /**
     * Ánimo al salir con un fallo pendiente. La navegación cortaría la voz, así que se
     * deja encargada y la dice la página siguiente con speakHanded().
     */
    farewell() {
        if (!this.muted) handOffVoice(fromPool('session/retry'));
    },

    /** Dice la voz encargada, si hay. Sin permiso de reproducción, no pasa nada. */
    speakHanded() {
        const clip = takeHandedVoice();
        if (clip && !this.muted) say(clip);
    },

    /**
     * Resultado de la sesión y después los hitos, a continuación de lo que esté sonando. Con
     * milestones = false solo el resultado: los hitos los dice su celebración (celebrations.js).
     */
    sessionEnd(summary, { milestones = true, ...options } = {}) {
        const pools = milestones ? endPools(summary, options) : [sessionPool(summary)];
        if (!this.muted) queue.add(...pools.map(fromPool));
    },
};
