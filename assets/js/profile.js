/*
 * Nombre y foto del alumno: el diálogo del inicio. La foto se recorta y se comprime en
 * el navegador, y se guarda con storage.js.
 */

import { NAME_MAX, loadProfile, saveIdentity } from './storage.js';
import { frameSvg } from './ranks-theme.js';

/** Lado y calidad de la foto guardada: nítida dentro del marco y de pocos KB. */
const SIDE = 256;
const QUALITY = 0.82;
const DEFAULT_PHOTO = new URL('../icons/user-profile-photo.webp', import.meta.url).href;

const $ = (selector) => document.querySelector(selector);

/** La foto del alumno o, sin ella, el icono de siempre. */
export function paintPhoto(image, dataUrl) {
    image.src = dataUrl ?? DEFAULT_PHOTO;
    image.classList.toggle('is-photo', Boolean(dataUrl));
}

/** Recorta la imagen centrada en cuadrado y la devuelve como data URL comprimida. */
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

        const webp = canvas.toDataURL('image/webp', QUALITY);
        return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', QUALITY);
    } catch {
        throw new Error('No se pudo leer esa imagen. Prueba con otra en JPG, PNG o WebP.');
    } finally {
        URL.revokeObjectURL(url);
    }
}

/**
 * Conecta el diálogo con el botón que lo abre. «rank» dice qué marco mostrar y «onSave»
 * repinta la página.
 */
export function initProfileEditor({ opener, rank, onSave }) {
    const dialog = $('#profile-dialog');
    const preview = $('#profile-preview');
    const name = $('#profile-name');
    const file = $('#photo-input');
    const pick = $('#photo-pick');
    const remove = $('#photo-remove');
    const save = $('#profile-save');

    /** Foto que se guardará al aceptar. */
    let draft = null;
    /** Descarta una foto que termine de procesarse cuando ya no interesa. */
    let request = 0;

    const say = (error, status = '') => {
        $('#profile-error').textContent = error;
        $('#profile-status').textContent = status;
    };

    function showDraft() {
        paintPhoto(preview.querySelector('img'), draft);
        pick.textContent = draft ? 'Cambiar foto' : 'Subir foto';
        remove.hidden = !draft;
    }

    name.maxLength = NAME_MAX;

    opener.addEventListener('click', () => {
        const { profile } = loadProfile();
        draft = profile.avatarDataUrl;
        name.value = profile.name;
        save.disabled = false;
        say('');
        showDraft();
        preview.querySelector('.avatar-frame')?.remove();
        preview.insertAdjacentHTML('beforeend', frameSvg(rank()));
        dialog.showModal();
    });

    pick.addEventListener('click', () => file.click());

    file.addEventListener('change', async () => {
        const [chosen] = file.files;
        // permite volver a elegir el mismo archivo
        file.value = '';
        if (!chosen) return;

        const mine = ++request;
        save.disabled = true;
        say('', 'Preparando la foto…');
        try {
            const photo = await squarePhoto(chosen);
            if (mine !== request) return;
            draft = photo;
            showDraft();
            say('', 'Foto lista. Pulsa Guardar para usarla.');
        } catch (error) {
            if (mine !== request) return;
            say(error.message);
        }
        save.disabled = false;
    });

    remove.addEventListener('click', () => {
        request++;
        draft = null;
        save.disabled = false;
        showDraft();
        say('', 'Foto quitada. Pulsa Guardar para confirmar.');
        pick.focus();
    });

    $('#profile-cancel').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => { request++; });

    $('#profile-form').addEventListener('submit', (event) => {
        event.preventDefault();
        if (!saveIdentity({ name: name.value, avatarDataUrl: draft })) {
            say(draft
                ? 'No hay espacio en este navegador para guardar la foto. Quítala o libera espacio.'
                : 'No se pudo guardar en este navegador.');
            return;
        }
        dialog.close();
        onSave();
    });
}
