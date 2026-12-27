/* «Clases»: temas y videos de YouTube que ven los alumnos en lessons.html, su orden, qué está habilitado y qué grupos ven cada tema. */

import {
    deleteTopic, deleteVideo, getGroups, getLessons, reorderTopics, reorderVideos, saveTopic, saveVideo, setGroupTopic, setTopicAudience,
    setTopicEnabled, setVideoEnabled,
} from './admin-api.js';
import { content } from './admin-content.js';
import { LESSON_FILTERS, matchLessons } from './admin-filters.js';
import { assignRow, field, filterBar, onSubmit, saver, select, statusLine, switchButton, topicSaid } from './admin-forms.js';
import { $, busy, confirmClick, el, failed, plural, status } from './admin-ui.js';
import { uuid } from './outbox.js';
import { isDuration, parseVideoId, thumbnailUrl } from './youtube.js';

const say = (message, isError) => status($('#lessons-status'), message, isError);

/** Temas en orden, cada uno con sus videos en orden. null hasta que cargan. */
let topics = null;
/** Todos los grupos, también los archivados. */
let groups = [];
const push = saver(say);
/** Temas abiertos: de entrada van todos plegados, y solo el abierto construye sus videos. */
const opened = new Set();
/** El buscador y el filtro. */
let bar = null;
/**
 * Lo que pasó la búsqueda y el filtro la última vez que se cambiaron (ver matchLessons): así, lo que se enciende o se
 * oculta no desaparece de debajo del dedo.
 */
let shown = new Map();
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
    bar.reset();
    opened.add(id);
    applyFilter();
    const toggle = $(`#lessons [data-key="fold-${id}"]`);
    toggle?.scrollIntoView({ block: 'start' });
    toggle?.focus({ preventScroll: true });
}

/* ================= Formularios ================= */

/** Abre un formulario si no se pierde otro a medias. */
function openForm(create) {
    if (form?.dirty) {
        form.say('Guarda o cancela primero lo que estás escribiendo.', true);
        // quizá su tema quedó plegado
        if (form.topicId && !opened.has(form.topicId)) {
            opened.add(form.topicId);
            render();
        }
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
        // uno nuevo se ve aunque el filtro no lo alcance, y abierto: faltan sus videos
        if (!topic) {
            bar.reset();
            opened.add(id);
            shown = matchLessons(topics, '');
        }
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
            renderTopic(item.topic_id ?? item.id);
            // un video encendido bajo un tema oculto sigue sin verse: se dice
            const unseen = item.is_enabled && item.topic_id && !topicOf(item.topic_id)?.is_enabled;
            say(`«${item.title}» quedó ${item.is_enabled ? 'habilitado' : 'oculto'}${unseen ? ', pero su tema está oculto: todavía no se ve' : ''}.`);
        }),
    });
    return button;
}

/** Subir, Bajar, Editar y Eliminar de un tema o de un video. «locked»: con la lista filtrada no se reordena. */
function actions(item, siblings, { reorder, edit, question, remove, locked = false }) {
    const index = siblings.indexOf(item);
    const isVideo = Boolean(item.topic_id);
    const move = (label, key, step) => el('button', {
        type: 'button', class: 'btn', 'data-key': `${key}-${item.id}`, 'aria-label': `${label} ${item.title}`, disabled: locked || !siblings[index + step],
        onclick: (event) => busy(event.currentTarget, say, async () => {
            const order = siblings.filter((other) => other !== item);
            order.splice(index + step, 0, item);
            const swapped = siblings[index + step];
            await reorder(order.map((other) => other.id));
            order.forEach((other, place) => { other.sort_order = place; });
            siblings.splice(0, siblings.length, ...order);
            if (isVideo) renderTopic(item.topic_id);
            else moveTopics(item.id, swapped.id);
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
                    const near = siblings[Math.min(index, siblings.length - 1)];
                    if (isVideo) {
                        renderTopic(item.topic_id);
                        focusOn(near ? `edit-${near.id}` : `video-${item.topic_id}`);
                    } else {
                        shown.delete(item.id);
                        render();
                        focusOn(near ? `fold-${near.id}` : 'new-topic');
                    }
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
            }, () => renderTopic(topic.id));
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
        }, () => renderTopic(topic.id)),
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

/** Lo que se lee con el tema plegado: cuántos videos, a quién llega y, al buscar, el video que coincidió. */
function summary(topic) {
    const reached = seenBy(topic).length;
    const unreached = topic.audience === 'groups' && !reached;
    const dark = topic.videos.length > 0 && !topic.videos.some((video) => video.is_enabled);
    const match = shown.get(topic.id);
    const parts = [
        topic.videos.length ? plural(topic.videos.length, 'video') : 'Sin videos',
        topic.audience === 'all' ? 'Todos los grupos' : reached ? plural(reached, 'grupo') : 'Ningún grupo lo ve',
        ...(topic.is_enabled && dark ? ['ningún video a la vista'] : []),
        ...(match ? [`video: «${match}»`] : []),
    ];
    const warns = topic.is_enabled && (unreached || dark || !topic.videos.length);
    return el('span', { class: `lesson-summary${warns ? ' is-warning' : ''}` }, parts.join(' · '));
}

/** Lo de un tema abierto. */
function topicDetails(topic) {
    const deck = content.byId.get(topic.deck_id)?.path;
    const enabled = topic.videos.filter((video) => video.is_enabled).length;
    const count = topic.videos.length ? `${plural(topic.videos.length, 'video')}, ${plural(enabled, 'habilitado')}` : 'Sin videos';
    const reach = topic.audience === 'all' ? 'Lo ven todos los grupos' : `Lo ven: ${seenBy(topic).map((group) => group.code).join(', ') || 'nadie'}`;
    const notice = topicNotice(topic);
    return [
        el('p', { class: 'lesson-note' }, `${count}. ${reach}${deck ? `. Mazo: ${deck}` : ''}`),
        ...(notice ? [el('p', { class: 'lesson-note is-warning' }, notice)] : []),
        ...(bar.active() ? [el('p', { class: 'lesson-note' }, 'Para reordenar temas, quita la búsqueda y el filtro.')] : []),
        actions(topic, topics, {
            reorder: reorderTopics,
            edit: () => openForm(() => topicForm(topic)),
            question: topic.videos.length ? `¿Eliminar con ${topic.videos.length === 1 ? 'su video' : `sus ${topic.videos.length} videos`}?` : '¿Eliminar este tema?',
            remove: deleteTopic,
            locked: bar.active(),
        }),
        el('div', { class: 'section-body', id: `lesson-body-${topic.id}` },
            ...(topic.description ? [el('p', { class: 'lesson-description' }, topic.description)] : []),
            audience(topic),
            el('ul', { class: 'lesson-videos' }, ...topic.videos.map((video) => videoRow(video, topic))),
            form?.topicId === topic.id && form.videoId === null ? form.node
                : el('button', {
                    type: 'button', class: 'btn', 'data-key': `video-${topic.id}`, 'aria-label': `+ Video en ${topic.title}`,
                    onclick: () => openForm(() => videoForm(topic)),
                }, '+ Video')),
    ];
}

function topicRow(topic) {
    if (form?.topicId === topic.id && form.videoId === undefined) return el('li', { class: 'lesson-topic is-editing', 'data-id': topic.id }, form.node);
    const open = opened.has(topic.id);
    return el('li', { class: `lesson-topic section${open ? ' is-open' : ' is-collapsed'}`, 'data-id': topic.id },
        el('div', { class: 'lesson-head' },
            el('h2', { id: `lesson-${topic.id}` }, el('button', {
                type: 'button', class: 'section-toggle', 'aria-expanded': String(open), 'aria-controls': `lesson-body-${topic.id}`,
                'data-key': `fold-${topic.id}`,
                onclick: () => {
                    if (!opened.delete(topic.id)) opened.add(topic.id);
                    renderTopic(topic.id);
                },
            }, el('span', { class: 'lesson-title' }, el('span', { class: 'lesson-label' }, topic.title), summary(topic)))),
            enabledSwitch(topic, setTopicEnabled)),
        ...(open ? topicDetails(topic) : []));
}

/** Lleva el foco a un control por su data-key; si está desactivado, al vecino que haga lo mismo. */
function focusOn(key) {
    const find = (name) => $(`#lessons [data-key="${name}"]:not(:disabled)`);
    const other = key?.replace(/^(up|down)-/, (_, way) => (way === 'up' ? 'down-' : 'up-'));
    (find(key) ?? find(other) ?? $('#lessons [data-key]:not(:disabled)'))?.focus();
}

/** Cambia algo sin perder el foco ni lo que se esté escribiendo en el formulario. */
function keepingFocus(change) {
    const root = $('#lessons');
    const active = root.contains(document.activeElement) ? document.activeElement : null;
    const key = active?.dataset.key;
    change();
    if (!active || document.activeElement === active) return;
    if (active.isConnected && !active.disabled) active.focus({ preventScroll: true });
    else if (key) focusOn(key);
}

/** Los que se ven: los del filtro y el que tenga un formulario abierto. */
const visibleTopics = () => topics.filter((topic) => shown.has(topic.id) || form?.topicId === topic.id);
const rowOf = (id) => $(`#lesson-topics > [data-id="${id}"]`);

/** Lo de alrededor de la lista: la cuenta, los avisos de vacío y el botón de un tema nuevo. */
function paintAround() {
    const creating = Boolean(form) && form.topicId === null;
    const visible = visibleTopics().length;
    bar.report(visible, topics.length);
    $('#lessons-empty').hidden = topics.length > 0 || creating;
    $('#lessons-none').hidden = !topics.length || visible > 0;
    $('#new-topic').hidden = creating;
}

/** Toda la lista: al entrar, al filtrar y al abrir o cerrar un formulario. */
function render() {
    keepingFocus(() => {
        $('#lesson-topics').replaceChildren(...visibleTopics().map(topicRow));
        $('#new-topic-form').replaceChildren(...(form && form.topicId === null ? [form.node] : []));
        paintAround();
    });
}

/** Solo ese tema: lo abierto, el filtro, el desplazamiento y el foco se quedan como están. */
function renderTopic(id) {
    const old = rowOf(id);
    if (!old) return;
    keepingFocus(() => old.replaceWith(topicRow(topicOf(id))));
}

/** Después de cambiar el orden, sin filtro: se mueven las filas y se repintan las dos que cambiaron de lugar. */
function moveTopics(moved, swapped) {
    keepingFocus(() => $('#lesson-topics').append(...topics.map((topic) => rowOf(topic.id))));
    renderTopic(swapped);
    renderTopic(moved);
}

function applyFilter() {
    shown = matchLessons(topics, bar.query(), bar.filter());
    render();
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
        applyFilter();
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
    const create = $('#new-topic');
    create.addEventListener('click', () => openForm(() => topicForm()));
    bar = filterBar({
        label: 'Buscar temas o videos', placeholder: 'Buscar tema o video', filterLabel: 'Qué temas se ven', filters: LESSON_FILTERS,
        onChange: () => applyFilter(),
    }, create);
    $('#lessons-tools').append(bar.node);
    $('#lessons-clear').addEventListener('click', () => {
        bar.reset();
        applyFilter();
        bar.focus();
    });
}
