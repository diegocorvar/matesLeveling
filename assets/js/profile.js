/*
 * Nombre y foto del alumno: el diálogo del inicio. La foto se recorta y se comprime en el
 * navegador; subirla y guardarla es cosa de student-api.js.
 */

import { leaveIfSignedOut } from './auth.js';
import { toApiError } from './supabase-client.js';
import { frameSvg } from './ranks-theme.js';

/** Los límites de students.display_name y del bucket «avatars». */
const NAME_MAX = 24;
const MAX_BYTES = 200 * 1024;
/** Lado y calidades de la foto: se usa la primera que quepa. */
const SIDE = 256;
const QUALITIES = [0.82, 0.65, 0.5, 0.35];
const DEFAULT_PHOTO = new URL('../icons/user-profile-photo.webp', import.meta.url).href;

const $ = (selector) => document.querySelector(selector);

/**
 * La foto del alumno o, sin ella o si el enlace ya no sirve, el icono de siempre. renew: cómo pedir otro enlace, una
 * sola vez, por si el primero venció antes de usarse.
 */
export function paintPhoto(image, url, renew = null) {
    image.onerror = async () => {
        image.onerror = null;
        paintPhoto(image, await renew?.() ?? null);
    };
    image.src = url ?? DEFAULT_PHOTO;
    image.classList.toggle('is-photo', Boolean(url));
}

const encode = (canvas, type, quality) => new Promise((resolve) => { canvas.toBlob(resolve, type, quality); });

/** WebP o, si el navegador no sabe codificarlo, JPEG; siempre por debajo del límite. */
async function compress(canvas) {
    for (const type of ['image/webp', 'image/jpeg']) {
        for (const quality of QUALITIES) {
            const blob = await encode(canvas, type, quality);
            if (blob?.type !== type) break;
            if (blob.size <= MAX_BYTES) return blob;
        }
    }
    throw new Error('sin formato que quepa');
}

/** Recorta la imagen centrada en cuadrado y la devuelve comprimida. */
async function squarePhoto(file) {
    // algunos selectores no informan el tipo: en ese caso decide la decodificación
    if (file.type && !file.type.startsWith('image/')) throw new Error('Ese archivo no es una imagen.');

    const url = URL.createObjectURL(file);
    try {
        const image = new Image();
        image.src = url;
        await image.decode();
        const side = Math.min(image.naturalWidth, image.naturalHeight);
        if (!side) throw new Error('sin tamaño');

        const canvas = document.createElement('canvas');
        canvas.width = SIDE;
        canvas.height = SIDE;
        const context = canvas.getContext('2d');
        // JPEG no tiene transparencia: sin fondo saldría negro
        context.fillStyle = '#242424';
        context.fillRect(0, 0, SIDE, SIDE);
        context.imageSmoothingQuality = 'high';
        context.drawImage(image,
            (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side,
            0, 0, SIDE, SIDE);
        return await compress(canvas);
    } catch {
        throw new Error('No se pudo leer esa imagen. Prueba con otra en JPG, PNG o WebP.');
    } finally {
        URL.revokeObjectURL(url);
    }
}

/**
 * Conecta el diálogo con el botón que lo abre. «current» da { name, photoUrl, themeKey };
 * «save» recibe { name, photo } (undefined = la misma, null = ninguna, { blob } = nueva) y
 * «leave» cierra la sesión. Con «readOnly» se puede mirar, pero no guardar.
 */
export function initProfileEditor({ opener, current, save, leave, readOnly = false }) {
    const dialog = $('#profile-dialog');
    const preview = $('#profile-preview');
    const name = $('#profile-name');
    const file = $('#photo-input');
    const pick = $('#photo-pick');
    const remove = $('#photo-remove');
    const submit = $('#profile-save');
    const out = $('#sign-out');

    /** Lo que se guardará al aceptar, y el enlace con el que se ve. */
    let photo;
    let photoUrl = null;
    /** Descarta una foto que termine de procesarse cuando ya no interesa. */
    let request = 0;
    let saving = false;

    const say = (error, status = '') => {
        $('#profile-error').textContent = error;
        $('#profile-status').textContent = status;
    };

    function setPhoto(value, url) {
        if (photoUrl?.startsWith('blob:')) URL.revokeObjectURL(photoUrl);
        photo = value;
        photoUrl = url;
        paintPhoto(preview.querySelector('img'), url);
        pick.textContent = url ? 'Cambiar foto' : 'Subir foto';
        remove.hidden = !url;
    }

    function setSaving(value) {
        saving = value;
        submit.textContent = value ? 'Guardando…' : 'Guardar';
        for (const control of [submit, pick, remove, name, out, $('#profile-cancel')]) control.disabled = value;
    }

    const setNameError = (message) => {
        say(message);
        if (message) name.setAttribute('aria-invalid', 'true');
        else name.removeAttribute('aria-invalid');
    };

    name.maxLength = NAME_MAX;
    out.hidden = readOnly;

    opener.addEventListener('click', () => {
        // todavía cargando: no hay nada que editar
        if (opener.closest('[aria-busy="true"]')) return;
        const { name: shownName, photoUrl: url, themeKey } = current();
        name.value = shownName;
        setSaving(false);
        setNameError('');
        setPhoto(undefined, url);
        if (readOnly) {
            submit.disabled = true;
            say('', 'Vista previa: aquí no se guarda nada.');
        }
        preview.querySelector('.avatar-frame')?.remove();
        preview.insertAdjacentHTML('beforeend', frameSvg(themeKey));
        dialog.showModal();
    });

    pick.addEventListener('click', () => file.click());

    file.addEventListener('change', async () => {
        const [chosen] = file.files;
        // permite volver a elegir el mismo archivo
        file.value = '';
        if (!chosen) return;

        const mine = ++request;
        submit.disabled = true;
        say('', 'Preparando la foto…');
        try {
            const blob = await squarePhoto(chosen);
            if (mine !== request) return;
            setPhoto({ blob }, URL.createObjectURL(blob));
            say('', readOnly ? 'Vista previa: aquí no se guarda nada.' : 'Foto lista. Pulsa Guardar para usarla.');
        } catch (error) {
            if (mine !== request) return;
            say(error.message);
        }
        submit.disabled = readOnly;
    });

    remove.addEventListener('click', () => {
        request++;
        submit.disabled = readOnly;
        setPhoto(null, null);
        say('', readOnly ? 'Vista previa: aquí no se guarda nada.' : 'Foto quitada. Pulsa Guardar para confirmar.');
        pick.focus();
    });

    name.addEventListener('input', () => setNameError(''));

    $('#profile-cancel').addEventListener('click', () => dialog.close());
    // Escape a mitad de guardar dejaría sin saber si se guardó
    dialog.addEventListener('cancel', (event) => { if (saving) event.preventDefault(); });
    dialog.addEventListener('close', () => { request++; });

    $('#profile-form').addEventListener('submit', async (event) => {
        event.preventDefault();
        if (submit.disabled) return;
        const clean = Array.from(name.value.replace(/\s+/g, ' ').trim()).slice(0, NAME_MAX).join('').trim();
        if (!clean) {
            setNameError(`Escribe tu nombre: de 1 a ${NAME_MAX} caracteres.`);
            name.focus();
            return;
        }

        setSaving(true);
        say('', '');
        try {
            await save({ name: clean, photo });
        } catch (error) {
            const problem = toApiError(error);
            await leaveIfSignedOut(problem);
            setSaving(false);
            say(problem.kind === 'network'
                ? 'No se pudo guardar. Revisa tu internet y pulsa Guardar otra vez.'
                : 'No se pudo guardar. Inténtalo de nuevo en un momento.');
            submit.focus();
            return;
        }
        setSaving(false);
        dialog.close();
    });

    out.addEventListener('click', async () => {
        setSaving(true);
        submit.textContent = 'Guardar';
        out.textContent = 'Cerrando…';
        await leave();
    });
}
