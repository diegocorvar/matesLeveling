/*
 * Lo que se guarda en este navegador: solo preferencias de sonido y de movimiento. Las tarjetas, los
 * alumnos y su progreso están en Supabase (admin-api.js, admin-students-api.js y student-api.js).
 */

const AUDIO_KEY = 'matesLeveling.audio';
const VOICE_KEY = 'matesLeveling.voz';
const PETS_KEY = 'matesLeveling.criaturas';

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

/** Si el alumno detuvo la animación de las criaturas. */
export function loadPetsPaused() {
    try {
        return localStorage.getItem(PETS_KEY) === 'pausa';
    } catch {
        return false;
    }
}

export function savePetsPaused(paused) {
    try {
        if (paused) localStorage.setItem(PETS_KEY, 'pausa');
        else localStorage.removeItem(PETS_KEY);
    } catch { /* sin espacio: solo no se recuerda */ }
}
