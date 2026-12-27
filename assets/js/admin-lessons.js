/* «Clases»: temas y videos de YouTube que ven los alumnos en lessons.html, su orden, qué está habilitado y qué grupos ven cada tema. */

import {
    deleteTopic, deleteVideo, getGroups, getLessons, reorderTopics, reorderVideos, saveTopic, saveVideo, setGroupTopic, setTopicAudience,
    setTopicEnabled, setVideoEnabled,
} from './admin-api.js';
import { content } from './admin-content.js';
import { assignRow, field, onSubmit, saver, select, statusLine, switchButton, topicSaid } from './admin-forms.js';
import { $, busy, confirmClick, el, failed, plural, status } from './admin-ui.js';
import { uuid } from './outbox.js';
import { isDuration, parseVideoId, thumbnailUrl } from './youtube.js';

const say = (message, isError) => status($('#lessons-status'), message, isError);

/** Temas en orden, cada uno con sus videos en orden. null hasta que cargan. */
let topics = null;
/** Todos los grupos, también los archivados. */
let groups = [];
const push = saver(say, () => render());
/** Temas plegados. Solo dura mientras la página está abierta. */
const folded = new Set();
/**
 * El único formulario abierto: { node, dirty, topicId, videoId }. Sin topicId es un tema nuevo; con
 * topicId y videoId null, un video nuevo; con videoId undefined, el tema mismo.
 */
let form = null;

const topicOf = (id) => topics.find((topic) => topic.id === id);

export const lessonsAreDirty = () => Boolean(form?.dirty);

/** El tema al que se pidió ir desde otra pestaña. */
let wanted = null;
export function openTopic(id) {
    wanted = id;
}

/** Ya pintada la pestaña: abre ese tema, lo lleva a la vista y le da el foco. */
function goToWanted() {
    const id = wanted;
    wanted = null;
    if (!id || !topicOf(id)) return;
    folded.delete(id);
    render();
    const toggle = $(`#lessons [data-key="fold-${id}"]`);
    toggle?.scrollIntoView({ block: 'start' });
    toggle?.focus({ preventScroll: true });
}

/* ================= Formularios ================= */

/** Abre un formulario si no se pierde otro a medias. */
function openForm(create) {
    if (form?.dirty) {
        form.say('Guarda o cancela primero lo que estás escribiendo.', true);
        form.node.scrollIntoView({ block: 'nearest' });
        $('input', form.node).focus();
        return;
    }
    say('');
    form = create();
    form.node.addEventListener('input', () => {
        form.dirty = true;
        form.say('');
    });
    render();
    form.node.scrollIntoView({ block: 'nearest' });
    $('input', form.node).focus();
}

function closeForm(focusKey) {
    form = null;
    render();
    focusOn(focusKey);
}

const cancelButton = (focusKey) => el('button', { type: 'button', class: 'btn', onclick: () => closeForm(focusKey) }, 'Cancelar');
const textInput = (value, attributes) => el('input', { type: 'text', value: value ?? '', autocomplete: 'off', ...attributes });
const textArea = (value) => {
    const area = el('textarea', { rows: 2, maxlength: 500 });
    area.value = value ?? '';
    return area;
};
/** Mazos que se pueden relacionar; el que ya tiene, también si está archivado. */
function deckSelect(current) {
    const decks = content.tree.filter((deck) => !deck.archived || deck.id === current);
    return el('select', {}, el('option', { value: '' }, 'Ninguno'), ...decks.map((deck) => el('option', {
        value: deck.id, selected: deck.id === current,
    }, deck.archived ? `${deck.path} (archivado)` : deck.path)));
}

function topicForm(topic = null) {
    const id = topic?.id ?? uuid();
    const title = textInput(topic?.title, { maxlength: 120 });
    const description = textArea(topic?.description);
    const deck = deckSelect(topic?.deck_id ?? null);
    const line = statusLine();
    const back = topic ? `edit-${id}` : 'new-topic';
    const node = el('form', { class: 'form lesson-form', novalidate: true, 'aria-label': topic ? `Editar ${topic.title}` : 'Nuevo tema' },
        field('Título del tema', title, { wide: true }),
        field('Descripción (opcional)', description, { wide: true }),
        field('Mazo relacionado (opcional)', deck, { wide: true }),
        el('div', { class: 'form-actions' },
            el('button', { type: 'submit', class: 'btn btn-primary' }, topic ? 'Guardar' : 'Crear tema'), cancelButton(back)),
        line.node);
    onSubmit(node, line.say, async () => {
        if (!title.value.trim()) {
            title.focus();
            return line.say('Escribe el título del tema.', true);
        }
        await saveTopic({
            id,
            title: title.value.trim(),
            description: description.value.trim() || null,
            deck_id: deck.value || null,
            // solo al crearlo: editar no cambia su lugar
            ...(!topic && { sort_order: nextPlace(topics) }),
        });
        await reload();
        closeForm(topic ? back : `video-${id}`);
        return say(topic ? 'Tema guardado.' : 'Tema creado, todavía oculto. Agrega sus videos, marca qué grupos lo ven y enciéndelo.');
    });
    return { node, dirty: false, say: line.say, topicId: topic?.id ?? null, videoId: undefined };
}

const nextPlace = (items) => Math.max(-1, ...items.map((item) => item.sort_order)) + 1;

function videoForm(topic, video = null) {
    const id = video?.id ?? uuid();
    const link = textInput(video?.youtube_video_id, { maxlength: 300, spellcheck: 'false', inputmode: 'url', placeholder: 'https://youtu.be/…' });
    const linkHint = el('small', { id: 'video-link-hint', role: 'status' });
    link.setAttribute('aria-describedby', linkHint.id);
    const thumb = el('span', { class: 'lesson-thumb is-large' });
    const title = textInput(video?.title, { maxlength: 120 });
    const duration = textInput(video?.duration_label, { maxlength: 8, placeholder: '6:40' });
    const description = textArea(video?.description);
    const line = statusLine();
    const back = video ? `edit-${id}` : `video-${topic.id}`;
    let shown = null;

    const REMINDER = 'En YouTube, el video debe estar como «Público» o «No listado».';
    /** Avisa, pero deja guardar: puede ser solo la red. */
    function missing(image, id, message) {
        image.remove();
        if (shown === id) status(linkHint, `${message} ${REMINDER}`, true);
    }
    function preview() {
        const found = parseVideoId(link.value);
        const wrong = Boolean(link.value.trim()) && !found;
        link.setAttribute('aria-invalid', String(wrong));
        if (wrong) status(linkHint, 'Ese no es un enlace de YouTube. Copia el de «Compartir» o el de la barra de direcciones del video.', true);
        else status(linkHint, REMINDER);
        if (found === shown) return;
        shown = found;
        thumb.replaceChildren();
        if (!found) return;
        const image = thumbnail(found, 'Miniatura del video');
        image.addEventListener('load', () => {
            // YouTube responde con una imagen gris de 120 px cuando no conoce ese video
            if (image.naturalWidth <= 120) missing(image, found, 'YouTube no encuentra ese video.');
        });
        image.addEventListener('error', () => missing(image, found, 'No se pudo cargar la miniatura: revisa el enlace o tu internet.'));
        thumb.append(image);
    }
    link.addEventListener('input', preview);
    preview();

    const node = el('form', { class: 'form lesson-form', novalidate: true, 'aria-label': video ? `Editar ${video.title}` : `Nuevo video de ${topic.title}` },
        el('div', { class: 'video-link' }, field('Enlace de YouTube', link, { hint: linkHint }), thumb),
        field('Título', title),
        el('div', { class: 'video-duration' }, field('Duración (opcional)', duration)),
        field('Descripción (opcional)', description, { wide: true }),
        el('div', { class: 'form-actions' },
            el('button', { type: 'submit', class: 'btn btn-primary' }, video ? 'Guardar' : 'Agregar video'), cancelButton(back)),
        line.node);
    onSubmit(node, line.say, async () => {
        const stop = (input, message) => {
            input.focus();
            line.say(message, true);
        };
        const youtubeId = parseVideoId(link.value);
        if (!youtubeId) return stop(link, link.value.trim() ? 'El enlace no es de un video de YouTube.' : 'Pega el enlace del video.');
        if (!title.value.trim()) return stop(title, 'Escribe el título del video.');
        if (duration.value.trim() && !isDuration(duration.value.trim())) return stop(duration, 'Escribe la duración como 6:40 o 1:02:30.');
        await saveVideo({
            id,
            topic_id: topic.id,
            title: title.value.trim(),
            description: description.value.trim() || null,
            youtube_video_id: youtubeId,
            duration_label: duration.value.trim() || null,
            ...(!video && { sort_order: nextPlace(topicOf(topic.id)?.videos ?? []) }),
        });
        await reload();
        closeForm(back);
        return say(video ? 'Video guardado.' : 'Video agregado, todavía oculto. Enciéndelo cuando quieras que lo vean.');
    });
    return { node, dirty: false, say: line.say, topicId: topic.id, videoId: video?.id ?? null };
}

/* ================= Lista ================= */

function thumbnail(youtubeId, alt = '') {
    return el('img', { src: thumbnailUrl(youtubeId), alt, width: 480, height: 360, loading: 'lazy', decoding: 'async' });
}

function enabledSwitch(item, save) {
    const button = switchButton({
        label: `Habilitado: ${item.title}`, checked: item.is_enabled, text: item.is_enabled ? 'Habilitado' : 'Oculto', key: `switch-${item.id}`,
        onclick: () => busy(button, say, async () => {
            await save(item.id, !item.is_enabled);
            item.is_enabled = !item.is_enabled;
            render();
            // un video encendido bajo un tema oculto sigue sin verse: se dice
            const unseen = item.is_enabled && item.topic_id && !topicOf(item.topic_id)?.is_enabled;
            say(`«${item.title}» quedó ${item.is_enabled ? 'habilitado' : 'oculto'}${unseen ? ', pero su tema está oculto: todavía no se ve' : ''}.`);
        }),
    });
    return button;
}

/** Subir, Bajar, Editar y Eliminar de un tema o de un video. */
function actions(item, siblings, { reorder, edit, question, remove }) {
    const index = siblings.indexOf(item);
    const move = (label, key, step) => el('button', {
        type: 'button', class: 'btn', 'data-key': `${key}-${item.id}`, 'aria-label': `${label} ${item.title}`, disabled: !siblings[index + step],
        onclick: (event) => busy(event.currentTarget, say, async () => {
            const order = siblings.filter((other) => other !== item);
            order.splice(index + step, 0, item);
            await reorder(order.map((other) => other.id));
            order.forEach((other, place) => { other.sort_order = place; });
            siblings.splice(0, siblings.length, ...order);
            render();
            say(`«${item.title}» ahora es el ${index + step + 1} de ${siblings.length}.`);
        }),
    }, label);
    return el('div', { class: 'lesson-actions' },
        move('Subir', 'up', -1),
        move('Bajar', 'down', 1),
        el('button', { type: 'button', class: 'btn', 'data-key': `edit-${item.id}`, 'aria-label': `Editar ${item.title}`, onclick: edit }, 'Editar'),
        // sin aria-label: al confirmar, el botón cambia de texto y eso es lo que debe leerse
        el('button', {
            type: 'button', class: 'btn btn-quiet btn-danger', 'aria-describedby': `lesson-${item.id}`,
            onclick: (event) => {
                const button = event.currentTarget;
                confirmClick(button, question, () => busy(button, say, async () => {
                    await remove(item.id);
                    siblings.splice(siblings.indexOf(item), 1);
                    if (form?.topicId === item.id || form?.videoId === item.id) form = null;
                    render();
                    const near = siblings[Math.min(index, siblings.length - 1)];
                    focusOn(near ? `edit-${near.id}` : item.topic_id ? `video-${item.topic_id}` : 'new-topic');
                    say(`«${item.title}» se eliminó.`);
                }));
            },
        }, 'Eliminar'));
}

function videoRow(video, topic) {
    if (form?.videoId === video.id) return el('li', { class: 'lesson-video is-editing' }, form.node);
    return el('li', { class: 'lesson-video' },
        el('span', { class: 'lesson-thumb' }, thumbnail(video.youtube_video_id)),
        el('div', { class: 'lesson-text' },
            el('p', { class: 'lesson-name', id: `lesson-${video.id}` }, video.title),
            ...(video.duration_label ? [el('p', { class: 'lesson-note' }, video.duration_label)] : []),
            ...(video.is_enabled && !topic.is_enabled ? [el('p', { class: 'lesson-note is-warning' }, 'No se ve: su tema está oculto.')] : [])),
        enabledSwitch(video, setVideoEnabled),
        actions(video, topic.videos, {
            reorder: (ids) => reorderVideos(topic.id, ids),
            edit: () => openForm(() => videoForm(topic, video)),
            question: '¿Eliminar este video?',
            remove: deleteVideo,
        }));
}

const seenBy = (topic) => groups.filter((group) => topic.groups.get(group.id));

/** Quién ve el tema: todos, o solo los grupos marcados, cada uno con su interruptor. */
function audience(topic) {
    const choice = select({ all: 'Todos los grupos', groups: 'Solo grupos seleccionados' }, {
        'data-key': `audience-${topic.id}`, 'aria-label': `Quién ve ${topic.title}`,
        onchange: () => {
            const value = choice.value;
            push(async () => {
                await setTopicAudience(topic.id, value);
                topic.audience = value;
                say(value === 'all' ? `«${topic.title}» es para todos los grupos y para quien no tiene grupo.`
                    : `«${topic.title}» es solo para los grupos que marques.`);
            });
        },
    }, topic.audience);
    // a uno archivado ya no se le asigna nada nuevo, pero lo que tiene se puede quitar
    const shown = groups.filter((group) => !group.is_archived || topic.groups.has(group.id));
    const rows = shown.map((group) => assignRow({
        name: group.code, key: `${topic.id}-${group.id}`, label: `${topic.title} para ${group.code}`,
        note: [group.is_archived ? `${group.name}, archivado` : group.name],
        state: topic.groups.get(group.id) ?? null, waiting: !topic.is_enabled,
        save: (wanted) => push(async () => {
            await setGroupTopic(group.id, topic.id, wanted);
            if (wanted === null) topic.groups.delete(group.id);
            else topic.groups.set(group.id, wanted);
            say(topicSaid(topic.title, group.code, wanted, !topic.is_enabled));
        }),
    }));
    return el('div', { class: 'lesson-audience' }, el('div', { class: 'form' }, field('Quién lo ve', choice)),
        ...(topic.audience === 'all' ? [] : [el('ul', { class: 'lines assign-topics', 'aria-label': `Grupos de ${topic.title}` },
            ...(rows.length ? rows : [el('li', { class: 'auto-note' }, 'Todavía no hay grupos. Créalos en «Grupos».')]))]));
}

/** Lo que el profesor debe saber de un tema de un vistazo. */
function topicNotice(topic) {
    if (!topic.is_enabled) return 'Tema oculto: los alumnos no lo ven, ni sus videos aunque estén habilitados.';
    if (topic.audience === 'groups' && !seenBy(topic).length) return 'Ningún grupo lo ve todavía: marca al menos uno en «Quién lo ve».';
    if (!topic.videos.some((video) => video.is_enabled)) return 'Los alumnos ven el tema, pero ningún video: habilita al menos uno.';
    return '';
}

function topicRow(topic) {
    const closed = folded.has(topic.id);
    const body = `lesson-body-${topic.id}`;
    const deck = content.byId.get(topic.deck_id)?.path;
    const visible = topic.videos.filter((video) => video.is_enabled).length;
    const count = topic.videos.length ? `${plural(topic.videos.length, 'video')}, ${plural(visible, 'habilitado')}` : 'Sin videos';
    const reach = topic.audience === 'all' ? 'Lo ven todos los grupos' : `Lo ven: ${seenBy(topic).map((group) => group.code).join(', ') || 'nadie'}`;
    const notice = topicNotice(topic);
    if (form?.topicId === topic.id && form.videoId === undefined) return el('li', { class: 'lesson-topic is-editing' }, form.node);
    return el('li', { class: `lesson-topic section${closed ? ' is-collapsed' : ''}` },
        el('div', { class: 'lesson-head' },
            el('h2', { id: `lesson-${topic.id}` }, el('button', {
                type: 'button', class: 'section-toggle', 'aria-expanded': String(!closed), 'aria-controls': body, 'data-key': `fold-${topic.id}`,
                onclick: () => {
                    if (!folded.delete(topic.id)) folded.add(topic.id);
                    render();
                },
            }, el('span', {}, topic.title))),
            enabledSwitch(topic, setTopicEnabled)),
        el('p', { class: 'lesson-note' }, `${count}. ${reach}${deck ? `. Mazo: ${deck}` : ''}`),
        ...(notice ? [el('p', { class: 'lesson-note is-warning' }, notice)] : []),
        actions(topic, topics, {
            reorder: reorderTopics,
            edit: () => openForm(() => topicForm(topic)),
            question: topic.videos.length ? `¿Eliminar con ${topic.videos.length === 1 ? 'su video' : `sus ${topic.videos.length} videos`}?` : '¿Eliminar este tema?',
            remove: deleteTopic,
        }),
        el('div', { class: 'section-body', id: body },
            ...(topic.description ? [el('p', { class: 'lesson-description' }, topic.description)] : []),
            audience(topic),
            el('ul', { class: 'lesson-videos' }, ...topic.videos.map((video) => videoRow(video, topic))),
            form?.topicId === topic.id && form.videoId === null ? form.node
                : el('button', {
                    type: 'button', class: 'btn', 'data-key': `video-${topic.id}`, 'aria-label': `+ Video en ${topic.title}`,
                    onclick: () => openForm(() => videoForm(topic)),
                }, '+ Video')));
}

/** Lleva el foco a un control por su data-key; si está desactivado, al vecino que haga lo mismo. */
function focusOn(key) {
    const find = (name) => $(`#lessons [data-key="${name}"]:not(:disabled)`);
    const other = key?.replace(/^(up|down)-/, (_, way) => (way === 'up' ? 'down-' : 'up-'));
    (find(key) ?? find(other) ?? $('#lessons [data-key]:not(:disabled)'))?.focus();
}

/** Vuelve a pintar todo sin perder el foco ni lo que se esté escribiendo en el formulario. */
function render() {
    const root = $('#lessons');
    const active = root.contains(document.activeElement) ? document.activeElement : null;
    const key = active?.dataset.key;
    const creating = form && form.topicId === null;
    $('#lesson-topics').replaceChildren(...topics.map(topicRow));
    $('#lessons-empty').hidden = topics.length > 0 || creating;
    $('#new-topic').hidden = creating;
    $('#new-topic-form').replaceChildren(...(creating ? [form.node] : []));
    if (!active || document.activeElement === active) return;
    if (active.isConnected && !active.disabled) active.focus({ preventScroll: true });
    else if (key) focusOn(key);
}

async function reload() {
    [topics, groups] = await Promise.all([getLessons(), getGroups()]);
    // el tema o el video que se editaba ya no existe
    const topic = form?.topicId && topicOf(form.topicId);
    if (form?.topicId && (!topic || (form.videoId && !topic.videos.some((video) => video.id === form.videoId)))) form = null;
}

export async function showLessons() {
    try {
        await reload();
        $('#lessons-loading').hidden = true;
        $('#lessons-body').hidden = false;
        render();
        goToWanted();
    } catch (error) {
        failed(error, (message) => {
            $('#lessons-body').hidden = true;
            $('#lessons-loading').hidden = false;
            $('#lessons-loading').replaceChildren(message, ' ', el('button', { type: 'button', class: 'btn btn-solid', onclick: showLessons }, 'Reintentar'));
        });
    }
}

export function initLessons() {
    $('#new-topic').addEventListener('click', () => openForm(() => topicForm()));
}
