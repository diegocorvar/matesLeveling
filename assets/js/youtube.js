/*
 * Enlaces de YouTube, sin DOM. De lo que pega el profesor solo se guarda el identificador del video;
 * todas las direcciones se arman aquí a partir de él.
 */

const ID = /^[A-Za-z0-9_-]{11}$/;
const HOSTS = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com'];
/** youtube.com/<esto>/<id> */
const PATHS = ['embed', 'shorts', 'live', 'v'];
/** Tiene 11 letras, pero en /embed/ abre una lista de reproducción. */
const RESERVED = 'videoseries';

export const isVideoId = (text) => ID.test(text) && text !== RESERVED;

/**
 * El identificador de un enlace de YouTube, o del texto si ya es uno; null si no es ninguno de los
 * dos. El dominio se compara entero: «youtube.com.otro.sitio» no es YouTube.
 */
export function parseVideoId(text) {
    const raw = String(text ?? '').trim();
    if (isVideoId(raw)) return raw;
    // un espacio o un «<» en medio es otra cosa pegada, como el código <iframe>
    if (!raw || /[\s<>"'\\]/.test(raw)) return null;
    let url;
    try {
        url = new URL(/^[a-z][a-z\d+.-]*:/i.test(raw) ? raw : `https://${raw}`);
    } catch {
        return null;
    }
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.port) return null;
    const [first, second] = url.pathname.split('/').filter(Boolean);
    let id = null;
    if (url.hostname === 'youtu.be') id = first;
    else if (!HOSTS.includes(url.hostname)) return null;
    else if (first === 'watch') id = url.searchParams.get('v');
    else if (PATHS.includes(first)) id = second;
    return isVideoId(id ?? '') ? id : null;
}

function checked(id) {
    if (!isVideoId(id)) throw new TypeError(`«${id}» no es un video de YouTube.`);
    return id;
}

export const thumbnailUrl = (id) => `https://i.ytimg.com/vi/${checked(id)}/hqdefault.jpg`;
export const watchUrl = (id) => `https://www.youtube.com/watch?v=${checked(id)}`;
/** Sin cookies hasta que se reproduce, y sin videos de otros canales al terminar. */
export const embedUrl = (id) => `https://www.youtube-nocookie.com/embed/${checked(id)}?rel=0&autoplay=1`;

/** «6:40» o «1:02:30», como lo exige la base. */
export const isDuration = (text) => /^\d{1,2}(:[0-5]\d){1,2}$/.test(text);

/** «6:40» → «6 minutos y 40 segundos», para el lector de pantalla. */
export function spokenDuration(text) {
    const units = [['segundo', 'segundos'], ['minuto', 'minutos'], ['hora', 'horas']];
    const parts = text.split(':').map(Number).reverse()
        .map((n, i) => (n ? `${n} ${units[i][n === 1 ? 0 : 1]}` : '')).filter(Boolean).reverse();
    return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} y ${parts.at(-1)}` : parts.join('');
}
