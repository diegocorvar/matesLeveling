/*
 * «Clases y repaso»: los videos de YouTube que el profesor habilitó, por tema. Solo lectura, y ver uno
 * no da puntos ni premios. De YouTube solo se carga la miniatura hasta que el alumno pulsa un video.
 */

import { requireStudentSession } from './auth.js';
import { getLessons } from './student-api.js';
import { loadPage } from './load-state.js';
import { embedUrl, thumbnailUrl, watchUrl } from './youtube.js';

const $ = (selector) => document.querySelector(selector);
const EMPTY = 'Aquí aparecerán los videos de los temas que vayamos viendo en clase.';

/** El video abierto, si hay uno: { stop, item }. Nunca hay dos reproductores a la vez. */
let playing = null;

function create(tag, attributes = {}, ...children) {
    const node = document.createElement(tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    node.append(...children);
    return node;
}

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function playIcon() {
    const holder = document.createElement('template');
    holder.innerHTML = '<svg class="play-icon" viewBox="0 0 48 48" aria-hidden="true" focusable="false"><circle cx="24" cy="24" r="24"/><path d="M19 15.5v17L33.5 24z"/></svg>';
    return holder.content.firstElementChild;
}

function player({ title, youtube_video_id: id }) {
    return create('iframe', {
        class: 'video-player',
        src: embedUrl(id),
        title: `Video: ${title}`,
        allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen',
        allowfullscreen: '',
        referrerpolicy: 'strict-origin-when-cross-origin',
        // su propio reproductor y «Ver en YouTube»; nada de navegar esta página
        sandbox: 'allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox',
    });
}

/** La vista previa: miniatura, duración y botón. Sin miniatura queda el fondo con el mismo botón. */
function preview(video) {
    const image = create('img', { alt: '', width: 480, height: 360, loading: 'lazy', decoding: 'async' });
    const missing = () => image.remove();
    image.addEventListener('error', missing);
    // de un video que ya no existe YouTube manda una imagen gris de 120 px
    image.addEventListener('load', () => { if (image.naturalWidth <= 120) missing(); });
    image.src = thumbnailUrl(video.youtube_video_id);
    const button = create('button', {
        type: 'button', class: 'video-preview', 'aria-label': `Reproducir ${video.title}${video.duration_label ? `, dura ${video.duration_label}` : ''}`,
    }, image, playIcon());
    if (video.duration_label) button.append(create('span', { class: 'video-duration' }, video.duration_label));
    return button;
}

function videoItem(video) {
    const frame = create('div', { class: 'video-frame' });
    const button = preview(video);
    const close = create('button', { type: 'button', class: 'video-action' }, 'Cerrar video');
    const link = create('a', { class: 'video-action', href: watchUrl(video.youtube_video_id), target: '_blank', rel: 'noopener noreferrer' },
        'Ver en YouTube', create('span', { class: 'sr-only' }, `: ${video.title} (se abre en otra pestaña)`));
    const item = create('li', { class: 'video' }, frame,
        create('div', { class: 'video-copy' },
            create('h3', {}, video.title),
            ...(video.description ? [create('p', { class: 'video-text' }, video.description)] : []),
            create('div', { class: 'video-actions' }, link, close)));
    frame.append(button);
    close.hidden = true;

    const stop = () => {
        frame.replaceChildren(button);
        close.hidden = true;
        item.classList.remove('is-playing');
        playing = null;
    };
    button.addEventListener('click', () => {
        playing?.stop();
        const iframe = player(video);
        frame.replaceChildren(iframe);
        close.hidden = false;
        item.classList.add('is-playing');
        playing = { stop, item };
        // el botón que tenía el foco ya no está
        iframe.focus({ preventScroll: true });
        item.scrollIntoView({ block: 'nearest' });
    });
    close.addEventListener('click', () => {
        stop();
        button.focus({ preventScroll: true });
    });
    return item;
}

function topicItem(topic, open) {
    const details = create('details', { class: 'topic' },
        create('summary', {},
            create('span', { class: 'topic-title' },
                create('h2', {}, topic.title),
                create('span', { class: 'topic-count' }, topic.videos.length ? count(topic.videos.length, 'video', 'videos') : 'Sin videos todavía'))),
        create('div', { class: 'topic-body' },
            ...(topic.description ? [create('p', { class: 'topic-text' }, topic.description)] : []),
            ...(topic.deck ? [create('p', { class: 'topic-text' }, `Se practica en el mazo ${topic.deck.split('::').join(' / ')}.`)] : []),
            topic.videos.length ? create('ul', { class: 'videos' }, ...topic.videos.map(videoItem))
                : create('p', { class: 'topic-text' }, 'Los videos de este tema aparecerán aquí.')));
    details.open = open;
    // plegado seguiría sonando
    details.addEventListener('toggle', () => { if (!details.open && details.contains(playing?.item)) playing.stop(); });
    return details;
}

async function load() {
    await requireStudentSession();
    const topics = await getLessons();
    $('#lessons-lead').textContent = topics.length ? 'Los temas que hemos visto en clase, para volver a verlos cuando quieras.' : EMPTY;
    // con un solo tema no hay nada que elegir
    $('#topics').replaceChildren(...topics.map((topic) => topicItem(topic, topics.length === 1)));
}

window.addEventListener('pageshow', (event) => { if (event.persisted) location.reload(); });

loadPage($('#lessons'), load);
