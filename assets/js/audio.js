/*
 * Voces de la sesión de estudio. Suenan de una en una: la de una tarjeta corta a la
 * anterior; las del final se encadenan con una pausa. Con Web Audio las voces ya están
 * decodificadas en memoria; si no se puede, se usa <audio>. Un fallo nunca se muestra.
 * La primera mitad son funciones puras, sin navegador.
 */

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

/** Sonidos que se sintetizan aquí, sin archivo: el campanazo de clase, abrir un cofre y evolucionar. */
export const CHIME = 'synth/chime';
export const CHEST = 'synth/chest';
export const EVOLVE = 'synth/evolve';

/** De cada uno, sus notas: frecuencia y cuándo entra, en segundos. */
const TUNES = {
    [CHIME]: [[784, 0], [1174.7, 0.13]],
    // acorde mayor que se abre hacia arriba
    [CHEST]: [[523.3, 0], [659.3, 0.08], [784, 0.16], [1046.5, 0.24]],
    // sube, espera y se resuelve
    [EVOLVE]: [[392, 0], [523.3, 0.18], [659.3, 0.36], [784, 0.54], [1046.5, 0.9], [1318.5, 0.9]],
};
/** Cuánto tarda en apagarse cada nota. */
const RING_SECONDS = 0.7;

export const clipsOf = (folder) => POOLS[folder].map((name) => `${folder}/${name}`);

/** Pausa entre dos voces encadenadas. */
export const GAP_MS = 320;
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
 * termina (nunca antes de devolver).
 */
export function createQueue(start, gap = GAP_MS) {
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
            }, gap);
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

const url = (clip) => new URL(`../audio/${clip}.mp3`, import.meta.url).href;

/** Avisa qué voz empieza ('start') y cuál termina ('end'), con la voz en «detail». */
export const voiceEvents = new EventTarget();
const tell = (type, clip) => voiceEvents.dispatchEvent(new CustomEvent(type, { detail: clip }));

const loading = new Map();
const buffers = new Map();
let context = null;
let prefs = null;

/** Descarga y decodifica sin esperar a ningún gesto. */
function preload(clip) {
    const Decoder = globalThis.OfflineAudioContext ?? globalThis.webkitOfflineAudioContext;
    if (!Decoder) return Promise.resolve();
    if (!loading.has(clip)) {
        loading.set(clip, fetch(url(clip))
            .then((response) => {
                if (!response.ok) throw new Error(response.status);
                return response.arrayBuffer();
            })
            // con callbacks: Safari antiguo no devuelve una promesa
            .then((data) => new Promise((resolve, reject) => {
                new Decoder(1, 1, 44100).decodeAudioData(data, resolve, reject);
            }))
            .then((buffer) => { buffers.set(clip, buffer); })
            .catch(() => { /* se intentará con <audio> */ }));
    }
    return loading.get(clip);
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
function ring(tune) {
    const out = context.createGain();
    out.connect(context.destination);
    const at = context.currentTime;
    for (const [hertz, delay] of tune) {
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
    return { ms: (tune.at(-1)[1] + RING_SECONDS) * 1000 + 20, stop: () => out.disconnect() };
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
    const buffer = buffers.get(clip);
    try {
        if (TUNES[clip]) {
            // sin Web Audio no suena, y no pasa nada
            const bell = context ? ring(TUNES[clip]) : { ms: 0, stop };
            stop = bell.stop;
            giveUp(bell.ms);
        } else if (context && buffer) {
            const source = context.createBufferSource();
            source.buffer = buffer;
            source.connect(context.destination);
            source.onended = finish;
            stop = () => source.stop();
            source.start();
            giveUp(buffer.duration * 1000 + 500);
        } else {
            const element = new Audio(url(clip));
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

/** Voz de una tarjeta: interrumpe lo que estuviera sonando. */
function say(clip) {
    queue.clear();
    queue.add(clip);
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

    get muted() {
        return prefs?.muted ?? false;
    },

    set muted(value) {
        prefs.muted = Boolean(value);
        saveAudioPrefs(prefs);
        if (prefs.muted) queue.clear();
    },

    /** Una voz concreta, sin que cuente como la última de su contexto. */
    play(clip) {
        if (!this.muted) say(clip);
    },

    /** Igual, pero a continuación de lo que esté sonando. */
    follow(clip) {
        if (!this.muted) queue.add(clip);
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
        prefs ??= loadAudioPrefs();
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
