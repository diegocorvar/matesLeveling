/*
 * Persistencia en localStorage. Todo el acceso pasa por este módulo, para poder
 * cambiarlo más adelante por una base de datos sin tocar la interfaz.
 */

const KEY = 'matesLeveling.admin';
const VERSION = 1;
/** El perfil del alumno va aparte de las plantillas: en la base de datos será otra tabla. */
const STUDENT_KEY = 'matesLeveling.student';
const AUDIO_KEY = 'matesLeveling.audio';
const VOICE_KEY = 'matesLeveling.voz';
const DEFAULT_DECKS = ['Aritmética', 'Fracciones', 'Álgebra'];
export const ANSWER_MODES = ['auto', 'input', 'multiple_choice', 'self_grade'];
export const NAME_MAX = 24;

/** Hoy la foto es una data URL; con Supabase Storage será la URL del archivo. */
const isAvatar = (value) => typeof value === 'string' && /^data:image\/(webp|jpeg|png);base64,/.test(value);

export function newId() {
    const random = globalThis.crypto?.randomUUID?.().replace(/-/g, '').slice(0, 12)
        ?? Math.random().toString(36).slice(2, 14);
    return `tpl_${random}`;
}

export function newSrs() {
    return {
        status: 'new',
        intervalDays: 0,
        easeFactor: 2.5,
        repetitions: 0,
        lapses: 0,
        dueAt: null,
        lastInstanceSignature: null,
    };
}

/** Copia solo los campos del esquema, con valores por defecto. */
export function createTemplate(data = {}) {
    return {
        id: data.id ?? newId(),
        type: data.type === 'static' ? 'static' : 'dynamic',
        deck: data.deck ?? DEFAULT_DECKS[0],
        front: data.front ?? '',
        backMode: data.backMode === 'manual' ? 'manual' : 'auto',
        back: data.back ?? '',
        showDecimalHint: Boolean(data.showDecimalHint),
        variables: structuredClone(data.variables ?? []),
        constraints: data.constraints ?? '',
        requireIntegerResult: Boolean(data.requireIntegerResult),
        answerMode: ANSWER_MODES.includes(data.answerMode) ? data.answerMode : 'auto',
        answerValue: data.answerValue ?? '',
        requireSimplified: data.requireSimplified !== false,
        distractors: data.distractors ?? '',
        tags: [...(data.tags ?? [])],
        createdAt: data.createdAt ?? new Date().toISOString(),
        srs: { ...newSrs(), ...data.srs },
    };
}

/** Devuelve { data, warning }. Si lo guardado está dañado, lo respalda antes de seguir. */
export function load() {
    const empty = { version: VERSION, decks: [...DEFAULT_DECKS], templates: [] };
    let raw = null;
    try {
        raw = localStorage.getItem(KEY);
        if (raw === null) return { data: empty, warning: null };
        const data = JSON.parse(raw);
        if (!Array.isArray(data.templates) || !Array.isArray(data.decks)) throw new Error('formato');
        // las plantillas guardadas antes de un campo nuevo reciben su valor por defecto
        data.templates = data.templates.filter((t) => t && typeof t === 'object').map((t) => createTemplate(t));
        return { data, warning: null };
    } catch {
        if (raw !== null) {
            try { localStorage.setItem(`${KEY}.respaldo`, raw); } catch { /* sin espacio */ }
        }
        return {
            data: empty,
            warning: raw === null
                ? 'El navegador no permite guardar datos: las tarjetas se perderán al cerrar.'
                : `Los datos guardados estaban dañados. Quedó una copia en «${KEY}.respaldo».`,
        };
    }
}

export function save(data) {
    try {
        localStorage.setItem(KEY, JSON.stringify(data));
        return true;
    } catch {
        return false;
    }
}

export function newProfile() {
    return {
        version: VERSION,
        name: '',
        avatarDataUrl: null,
        points: 0,
        stars: 0,
        perfects: 0,
        lastSessionDate: null,
        /** Semana en curso: { id (lunes), days: { fecha: { solved, active, perfect } }, stars } */
        week: null,
        /** Último rango cuya subida ya se celebró (índice en RANKS). */
        rankSeen: null,
        sessions: [],
        openSession: null,
    };
}

const counter = (value) => (Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);

/** Devuelve { profile, warning }, con la misma protección que load(). */
export function loadProfile() {
    let raw = null;
    try {
        raw = localStorage.getItem(STUDENT_KEY);
        if (raw === null) return { profile: newProfile(), warning: null };
        const data = JSON.parse(raw);
        if (!data || typeof data !== 'object') throw new Error('formato');
        const profile = { ...newProfile(), ...data };
        profile.name = typeof profile.name === 'string' ? profile.name : '';
        if (!isAvatar(profile.avatarDataUrl)) profile.avatarDataUrl = null;
        for (const key of ['points', 'stars', 'perfects']) profile[key] = counter(profile[key]);
        if (!Array.isArray(profile.sessions)) profile.sessions = [];
        if (!profile.week?.days || typeof profile.week.days !== 'object') profile.week = null;
        else profile.week.stars = counter(profile.week.stars);
        if (!Number.isInteger(profile.rankSeen)) profile.rankSeen = null;
        return { profile, warning: null };
    } catch {
        if (raw !== null) {
            try { localStorage.setItem(`${STUDENT_KEY}.respaldo`, raw); } catch { /* sin espacio */ }
        }
        return { profile: newProfile(), warning: 'No se pudo leer tu progreso guardado.' };
    }
}

export function saveProfile(profile) {
    try {
        localStorage.setItem(STUDENT_KEY, JSON.stringify(profile));
        return true;
    } catch {
        return false;
    }
}

/**
 * Guarda nombre y foto (null = sin foto) sobre lo último guardado, sin tocar el
 * progreso. Devuelve false si el navegador no puede, por ejemplo por falta de espacio.
 */
export function saveIdentity({ name, avatarDataUrl }) {
    const { profile } = loadProfile();
    profile.name = Array.from(name.replace(/\s+/g, ' ').trim()).slice(0, NAME_MAX).join('');
    profile.avatarDataUrl = isAvatar(avatarDataUrl) ? avatarDataUrl : null;
    return saveProfile(profile);
}

/** Sonido: silencio elegido y última voz de cada contexto, para no repetirla. */
export function loadAudioPrefs() {
    let data = null;
    try {
        data = JSON.parse(localStorage.getItem(AUDIO_KEY));
    } catch { /* sin preferencias guardadas */ }
    return { muted: data?.muted === true, last: { ...data?.last } };
}

export function saveAudioPrefs(prefs) {
    try {
        localStorage.setItem(AUDIO_KEY, JSON.stringify(prefs));
    } catch { /* sin espacio: solo no se recuerda */ }
}

/** Voz que una página deja para la siguiente de la misma pestaña. */
export function handOffVoice(clip) {
    try {
        sessionStorage.setItem(VOICE_KEY, clip);
    } catch { /* sin almacenamiento: no suena */ }
}

export function takeHandedVoice() {
    try {
        const clip = sessionStorage.getItem(VOICE_KEY);
        sessionStorage.removeItem(VOICE_KEY);
        return clip;
    } catch {
        return null;
    }
}

/** Trae el repaso que la vista de estudio haya guardado desde otra pestaña. */
export function syncSrs(data) {
    const stored = new Map(load().data.templates.map((t) => [t.id, t.srs]));
    for (const template of data.templates) template.srs = stored.get(template.id) ?? template.srs;
}

const int = (name, min, max, excludeZero = false) => (
    { name, type: 'int', min, max, step: 1, excludeZero }
);

export function examples() {
    return [
        createTemplate({
            id: 'tpl_ejemplo_fracciones',
            deck: 'Fracciones',
            front: 'Calcula y simplifica:\n$frac({{a}}, {{b}}) + frac({{c}}, {{d}})$',
            variables: [int('a', 1, 5, true), int('b', 2, 9, true), int('c', 1, 5, true), int('d', 2, 9, true)],
            constraints: 'b != d',
            showDecimalHint: true,
            tags: ['fracciones', 'suma'],
        }),
        createTemplate({
            id: 'tpl_ejemplo_potencias',
            deck: 'Aritmética',
            front: 'Calcula:\n$sqrt({{= r^2}}) + {{b}}^2$',
            variables: [int('r', 2, 12, true), int('b', -6, 6, true)],
            requireIntegerResult: true,
            tags: ['potencias', 'raices'],
        }),
        createTemplate({
            id: 'tpl_ejemplo_ecuacion',
            deck: 'Álgebra',
            front: 'Resuelve la ecuación:\n${{a}}x + {{b}} = {{c}}$',
            backMode: 'manual',
            back: '${{a}}x = {{= c - b}}$\n$x = {{= x}}$',
            answerValue: '{{= x}}',
            variables: [
                int('a', 2, 9, true),
                int('b', -12, 12, true),
                int('x', -9, 9, true),
                { name: 'c', type: 'expr', expr: 'a*x + b', excludeZero: false },
            ],
            tags: ['ecuacion-lineal', 'ley-de-signos'],
        }),
    ];
}
