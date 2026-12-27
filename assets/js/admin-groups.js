/* «Grupos»: la lista y el detalle de cada uno (sus datos, sus alumnos, sus mazos y sus temas de video). */

import {
    archiveGroup, getGroups, getLessons, saveGroup, setGroupDeck, setGroupTopic,
} from './admin-api.js';
import { content } from './admin-content.js';
import { deckCounts, deckCountText, matchDecks, matchTopics, TOPIC_FILTERS } from './admin-filters.js';
import { assignRow, createSections, field, filterBar, onSubmit, repaint, saver, statusLine, topicSaid } from './admin-forms.js';
import { openTopic } from './admin-lessons.js';
import { getRoster, setStudentGroup } from './admin-students-api.js';
import {
    $, ask, bindDivider, bindRows, busy, confirmClick, detailHead, el, failed, fold, isNarrow, longDay, markSelected, plural, showSplit, status,
} from './admin-ui.js';
import { groupDeck } from './assignments.js';
import { isGroupCode, normalizeCode } from './groups.js';
import { uuid } from './outbox.js';

const BAD_CODE = 'De 3 a 32 letras sin acento o números, con «-» o «_» si quieres.';
/** Cuántos alumnos se ofrecen a la vez al buscar a quién agregar. */
const FOUND_MAX = 8;

/** roster: todos los alumnos con su group_id. topics: los temas de «Clases». */
const list = { groups: [], roster: [], topics: [], state: 'active', id: null, editing: false, creating: false, loaded: false };
/** El detalle abierto: { isDirty(), refresh(clean), paintHead() }. */
let detail = null;

const view = () => $('[data-view="grupos"]');
const sayList = (message, isError) => status($('#groups-status'), message, isError);
const groupOf = (id) => list.groups.find((group) => group.id === id);
const membersOf = (id) => list.roster.filter((student) => student.group_id === id);

/* ================= Lista ================= */

const number = (value) => el('td', { class: `num ${value ? 'count-total' : 'zero'}` }, String(value));

function renderList() {
    const groups = list.groups.filter((group) => group.is_archived === (list.state === 'archived'));
    $('#group-rows').replaceChildren(...groups.map((group) => el('tr', {
        'data-id': group.id, class: group.is_archived ? 'is-archived' : '', onclick: () => openGroup(group.id),
    },
    el('td', { class: 'col-group' }, el('span', { class: 'group-code' }, group.code), ' ', el('span', { class: 'student-user' }, group.name)),
    number(membersOf(group.id).length),
    number(group.decks.size),
    number(group.topics.size))));
    markSelected($('#group-rows'), list.id);

    $('.group-table').hidden = !groups.length;
    const empty = $('#groups-empty');
    empty.hidden = !list.loaded || groups.length > 0;
    empty.textContent = list.state === 'archived' ? 'No hay grupos archivados.'
        : 'Todavía no hay grupos activos. Crea el primero con «+ Nuevo grupo».';
    $('#group-count').textContent = plural(groups.length, 'grupo');
    showSplit(view(), { open: list.creating || Boolean(list.id), editing: list.editing });
}

/** Se vuelve a pedir en cada visita: los alumnos y los temas se cambian también en sus pestañas. */
export async function showGroups() {
    if (!list.loaded) sayList('Cargando grupos…');
    try {
        const loaded = await Promise.all([getGroups(), getRoster(), getLessons()]);
        const clean = !detail?.isDirty();
        [list.groups, list.roster, list.topics] = loaded;
        list.loaded = true;
        sayList('');
        if (list.id && !groupOf(list.id)) closeDetail();
        renderList();
        detail?.refresh?.(clean);
    } catch (error) {
        failed(error, sayList);
    }
}

async function leaveDetail() {
    if (!detail?.isDirty()) return true;
    return ask({ title: 'Hay cambios sin guardar', body: 'Si continúas, se pierde lo que escribiste.', ok: 'Descartar cambios' });
}

function closeDetail() {
    Object.assign(list, { id: null, creating: false, editing: false });
    detail = null;
    $('#group-detail').replaceChildren();
}

async function selectGroup(id) {
    if (list.id !== id) {
        if (!await leaveDetail()) return false;
        closeDetail();
        list.id = id;
        openDetail(id);
    }
    list.editing = true;
    markSelected($('#group-rows'), id);
    showSplit(view(), { open: true, editing: true });
    // ya a la vista: oculto, el navegador no deja subir, y se quedaba donde estaba el anterior
    $('#group-detail').scrollTop = 0;
    $(`#group-rows [data-id="${id}"]`)?.scrollIntoView({ block: 'nearest' });
    return true;
}

const focusTitle = () => $('#group-detail h2').focus({ preventScroll: true });

/** Con el ratón o con el dedo: el foco pasa al nombre del grupo que se abrió. */
async function openGroup(id) {
    if (await selectGroup(id)) focusTitle();
}

/** «Volver a la lista», en pantallas angostas. */
async function backToList() {
    if (list.creating) {
        if (await leaveDetail()) cancelNew();
        return;
    }
    list.editing = false;
    renderList();
    if (isNarrow()) $('#group-rows [tabindex="0"]')?.focus();
}

function setState(state) {
    list.state = state;
    $('#group-state').value = state;
}

/* ================= Datos del grupo ================= */

/** Los cuatro campos, los mismos al crear y al editar. */
function groupFields(group = null) {
    const text = (value, attributes) => el('input', { type: 'text', value: value ?? '', autocomplete: 'off', ...attributes });
    const code = text(group?.code, { class: 'code', maxlength: 40, spellcheck: 'false', autocapitalize: 'characters', placeholder: 'GRUPO090127' });
    const name = text(group?.name, { maxlength: 60, placeholder: 'Sábados Enero 2027' });
    const starts = el('input', { type: 'date', value: group?.starts_on ?? '' });
    const ends = el('input', { type: 'date', value: group?.ends_on ?? '' });
    const hint = el('small', { 'aria-live': 'polite' });
    const paintHint = () => {
        const written = normalizeCode(code.value);
        const wrong = Boolean(written) && !isGroupCode(written);
        // solo se avisa si se va a guardar distinto de como se escribió
        hint.textContent = !written || wrong ? BAD_CODE : written === code.value ? 'Los alumnos lo ven en «Compañeros».' : `Se guardará como ${written}`;
        hint.classList.toggle('is-error', wrong);
    };
    code.addEventListener('input', paintHint);
    paintHint();
    const read = () => ({ code: normalizeCode(code.value), name: name.value.replace(/\s+/g, ' ').trim(), startsOn: starts.value, endsOn: ends.value });
    return {
        code,
        nodes: [field('Código', code, { hint }), field('Nombre', name), field('Empieza (opcional)', starts), field('Termina (opcional)', ends)],
        read,
        /** Lo primero que falta corregir, como [mensaje, campo]. */
        problem() {
            const data = read();
            if (!isGroupCode(data.code)) return [data.code ? BAD_CODE : 'Falta el código del grupo.', code];
            if (!data.name) return ['Falta el nombre del grupo.', name];
            if (data.startsOn && data.endsOn && data.endsOn < data.startsOn) return ['El grupo no puede terminar antes de empezar.', ends];
            return null;
        },
        fill(row) {
            code.value = row.code;
            name.value = row.name;
            starts.value = row.starts_on ?? '';
            ends.value = row.ends_on ?? '';
            paintHint();
        },
        isDirty: (row) => code.value !== (row?.code ?? '') || name.value !== (row?.name ?? '')
            || starts.value !== (row?.starts_on ?? '') || ends.value !== (row?.ends_on ?? ''),
    };
}

/** Guarda si todo está bien; si no, lleva al campo y lo explica. */
async function save(id, fields, say) {
    const problem = fields.problem();
    if (problem) {
        problem[1].focus();
        say(problem[0], true);
        return false;
    }
    await saveGroup(id, fields.read());
    return true;
}

async function openNewGroup() {
    if (!await leaveDetail()) return;
    closeDetail();
    list.creating = true;
    list.editing = true;
    const id = uuid();
    const line = statusLine();
    const fields = groupFields();
    const form = el('form', { class: 'form', novalidate: true, 'aria-labelledby': 'new-group-title' }, ...fields.nodes,
        el('div', { class: 'form-actions' },
            el('button', { type: 'submit', class: 'btn btn-primary' }, 'Crear grupo'),
            el('button', { type: 'button', class: 'btn', onclick: cancelNew }, 'Cancelar')));
    onSubmit(form, line.say, async () => {
        if (!await save(id, fields, line.say)) return;
        detail = null;
        list.creating = false;
        setState('active');
        await showGroups();
        await selectGroup(id);
        detail.say('Grupo creado. Agrega a sus alumnos y elige sus mazos y sus videos.');
        focusTitle();
    });
    detail = { isDirty: () => fields.isDirty(null) };
    $('#group-detail').replaceChildren(
        detailHead('back-to-groups', el('h2', { id: 'new-group-title', tabindex: -1 }, 'Nuevo grupo'), backToList), form, line.node);
    renderList();
    $('#group-detail').scrollTop = 0;
    fields.code.focus();
}

function cancelNew() {
    closeDetail();
    renderList();
    $('#new-group').focus();
}

/* ================= Detalle ================= */

const section = createSections('group');

function openDetail(id) {
    const group = () => groupOf(id);
    const line = statusLine();
    const title = el('h2', { tabindex: -1 });
    const facts = el('p', { class: 'student-facts' });
    const paintHead = () => {
        const { code, name, starts_on: starts, ends_on: ends, is_archived: archived } = group();
        title.textContent = code;
        facts.textContent = [name, starts && `desde el ${longDay(starts)}`, ends && `hasta el ${longDay(ends)}`, archived && 'archivado'].filter(Boolean).join(', ');
    };
    paintHead();
    /** Después de cambiar algo: la lista y el encabezado dicen lo nuevo. */
    const changed = () => {
        renderList();
        paintHead();
    };
    const parts = [
        section('data', 'Datos del grupo', (body, say) => dataSection(body, say, group, changed, () => parts.forEach((part) => part.refresh.paint()))),
        section('members', 'Alumnos', (body, say, rename) => membersSection(body, say, group, changed, rename)),
        section('decks', 'Mazos asignados', (body, say, rename) => decksSection(body, say, group, changed, rename)),
        section('topics', 'Videos asignados', (body, say, rename) => topicsSection(body, say, group, changed, rename)),
    ];
    const [data] = parts;
    detail = {
        say: line.say,
        isDirty: () => data.refresh.isDirty(),
        refresh(clean) {
            if (clean) data.refresh.fill();
            paintHead();
            parts.forEach((part) => part.refresh.paint());
        },
    };
    $('#group-detail').replaceChildren(detailHead('back-to-groups', title, backToList), facts, line.node, ...parts.map((part) => part.node));
}

function dataSection(body, say, group, changed, paintAll) {
    const { id } = group();
    const fields = groupFields(group());
    const form = el('form', { class: 'form', novalidate: true }, ...fields.nodes,
        el('div', { class: 'form-actions' }, el('button', { type: 'submit', class: 'btn btn-solid' }, 'Guardar datos')));
    onSubmit(form, say, async () => {
        if (!await save(id, fields, say)) return;
        const { code, name, startsOn, endsOn } = fields.read();
        Object.assign(group(), { code, name, starts_on: startsOn || null, ends_on: endsOn || null });
        fields.fill(group());
        changed();
        say('Datos guardados.');
    });

    const toggle = el('button', { type: 'button', class: 'btn btn-solid', 'aria-expanded': 'false', 'aria-controls': 'group-archive' });
    const explain = el('p', {});
    const accept = el('button', { type: 'button', class: 'btn btn-solid' });
    const confirm = el('div', { class: 'inline-confirm', id: 'group-archive', role: 'group', 'aria-label': 'Confirmar', hidden: true }, explain,
        el('div', { class: 'form-actions' }, accept, el('button', { type: 'button', class: 'btn', onclick: () => show(false) }, 'Cancelar')));
    function show(open) {
        confirm.hidden = !open;
        toggle.setAttribute('aria-expanded', String(open));
        (open ? accept : toggle).focus();
    }
    toggle.addEventListener('click', () => show(confirm.hidden));
    accept.addEventListener('click', () => busy(accept, say, async () => {
        const archived = !group().is_archived;
        await archiveGroup(id, archived);
        group().is_archived = archived;
        // que siga a la vista en la lista
        setState(archived ? 'archived' : 'active');
        changed();
        paintAll();
        show(false);
        say(archived ? 'Grupo archivado. Está en «Archivados» y lo puedes reactivar cuando quieras.' : 'Grupo reactivado: vuelve a dar sus mazos.');
    }));
    function paint() {
        const { is_archived: archived } = group();
        toggle.textContent = archived ? 'Reactivar grupo' : 'Archivar grupo';
        accept.textContent = archived ? 'Sí, reactivar' : 'Sí, archivar';
        explain.textContent = archived
            ? 'Vuelve a dar sus mazos a sus alumnos y cada tarjeta sigue donde iba.'
            : 'Sus alumnos conservan todo su historial: repaso, puntos, estrellas, logros y criaturas. Se siguen viendo entre ellos y siguen '
                + 'viendo sus videos, aislados de los grupos nuevos. El grupo deja de darles mazos: para que sigan repasando, muévelos a otro grupo o asígnales mazos uno a uno.';
    }
    paint();
    body.append(form, el('div', { class: 'form-actions account-actions' }, toggle), confirm);
    return { paint, fill: () => fields.fill(group()), isDirty: () => fields.isDirty(group()) };
}

function membersSection(body, say, group, changed, rename) {
    const { id } = group();
    const members = el('ul', { class: 'lines' });
    const search = el('input', { type: 'search', placeholder: 'Nombre o usuario', autocomplete: 'off' });
    const found = el('ul', { class: 'lines' });
    const add = el('div', { class: 'group-add' }, field('Agregar alumnos', search), found);
    const closed = el('p', { class: 'auto-note' }, 'Un grupo archivado ya no recibe alumnos. Reactívalo para agregar a alguien.');

    const name = (student, ...marks) => el('span', { class: 'line-main' }, student.display_name, ' ',
        el('span', { class: 'student-user' }, student.username), ...marks.map((mark) => el('span', { class: 'mark' }, mark)));

    async function move(student, to, message) {
        await setStudentGroup(student.id, to);
        student.group_id = to;
        changed();
        paint();
        // la fila ya no está: el foco sigue en el buscador, o en el título si no hay
        if (!body.contains(document.activeElement)) (add.hidden ? $('#group-detail h2') : search).focus();
        say(message);
    }

    function memberRow(student) {
        const remove = el('button', {
            type: 'button', class: 'btn btn-quiet', 'data-key': `out-${student.id}`, 'aria-describedby': `member-${student.id}`,
            onclick: () => confirmClick(remove, '¿Quitar del grupo?', () => busy(remove, say, () => move(student, null,
                `${student.display_name} quedó sin grupo. Conserva todo su historial.`))),
        }, 'Quitar');
        const row = el('li', {}, name(student, ...(student.hide_from_classmates ? ['oculto'] : []), ...(student.deactivated_at ? ['baja'] : [])), remove);
        row.firstChild.id = `member-${student.id}`;
        return row;
    }

    function candidateRow(student) {
        const from = groupOf(student.group_id);
        const enter = () => busy(button, say, () => move(student, id,
            from ? `${student.display_name} pasó de ${from.code} a ${group().code}.` : `${student.display_name} ya está en ${group().code}.`));
        const button = el('button', {
            type: 'button', class: 'btn btn-solid', 'data-key': `in-${student.id}`, 'aria-describedby': `candidate-${student.id}`,
            // en otro grupo se confirma: allá deja de aparecer
            onclick: () => (from ? confirmClick(button, `¿Mover de ${from.code}?`, enter) : enter()),
        }, from ? 'Mover aquí' : 'Agregar');
        const row = el('li', {}, name(student, from ? `en ${from.code}` : 'sin grupo'), button);
        row.firstChild.id = `candidate-${student.id}`;
        return row;
    }

    function paintFound() {
        const words = fold(search.value).split(/\s+/).filter(Boolean);
        const others = list.roster.filter((student) => student.group_id !== id && !student.deactivated_at)
            .filter((student) => words.every((word) => fold(`${student.display_name} ${student.username}`).includes(word)));
        // sin buscar, primero quien no tiene grupo: es a quien casi siempre falta poner
        const shown = others.sort((a, b) => Boolean(a.group_id) - Boolean(b.group_id)).slice(0, FOUND_MAX);
        const rest = others.length - shown.length;
        repaint(found, ...shown.map(candidateRow),
            ...(rest ? [el('li', { class: 'auto-note' }, `Y ${rest} más: escribe su nombre para encontrarlos.`)] : []),
            ...(others.length ? [] : [el('li', { class: 'auto-note' }, words.length ? `Nadie más coincide con «${search.value.trim()}».` : 'Todos tus alumnos ya están en este grupo.')]));
    }
    search.addEventListener('input', paintFound);

    function paint() {
        const mine = membersOf(id);
        rename(`Alumnos (${mine.length})`);
        repaint(members, ...(mine.length ? mine.map(memberRow) : [el('li', { class: 'auto-note' }, 'Todavía no tiene alumnos.')]));
        add.hidden = group().is_archived;
        closed.hidden = !group().is_archived;
        paintFound();
    }
    body.append(members, add, closed);
    paint();
    return { paint };
}

function decksSection(body, say, group, changed, rename) {
    const { id } = group();
    const rows = el('ul', { class: 'assign-tree' });
    const push = saver(say, () => {
        changed();
        draw();
    });
    /** Los que pasan la búsqueda, como se vio al escribirla: marcar uno no lo quita de la vista. */
    let shown = new Set();
    const bar = filterBar({
        label: 'Buscar mazos', placeholder: 'Buscar mazo', filterLabel: 'Qué mazos se ven', filters: { all: 'Todos', assigned: 'Asignados' },
        onChange: () => paint(),
    });

    function deckRow(deck) {
        const { decks } = group();
        const own = decks.has(deck.id);
        // un mazo da también sus sub-mazos
        const above = deck.parentId && groupDeck(content.byId, decks, deck.parentId);
        const input = el('input', {
            type: 'checkbox', checked: own || Boolean(above), disabled: Boolean(above) && !own, 'data-key': `deck-${deck.id}`,
            onchange: () => {
                const wanted = input.checked;
                push(async () => {
                    await setGroupDeck(id, deck.id, wanted);
                    if (wanted) decks.add(deck.id);
                    else decks.delete(deck.id);
                    say(wanted ? `«${deck.name}» ya llega a ${group().code}.` : `«${deck.name}» ya no llega por el grupo. Nadie pierde su repaso.`);
                });
            },
        });
        // al buscar, la ruta completa: sin sus padres al lado, el nombre solo no dice cuál es
        const searching = bar.active();
        return el('li', { class: 'check-row', style: `--depth: ${searching ? 0 : deck.depth}` },
            el('label', { class: 'check' }, input, el('span', {}, searching ? deck.path : deck.name)),
            el('span', { class: 'assign-count' }, deck.archived ? 'archivado: nadie lo ve' : above ? `viene con «${above.name}»`
                : deckCountText(deckCounts(content.tree, content.cards, deck.id))));
    }

    /** Los que se pueden asignar: un archivado solo si el grupo ya lo tenía. */
    const offered = () => content.tree.filter((deck) => !deck.archived || group().decks.has(deck.id));

    function draw() {
        const { decks, is_archived: archived } = group();
        rename(`Mazos asignados (${decks.size})`);
        const all = offered();
        const visible = all.filter((deck) => shown.has(deck.id));
        bar.report(visible.length, all.length);
        note.hidden = !archived;
        const empty = all.length ? 'Ningún mazo coincide.' : 'Todavía no hay mazos. Créalos en «Mazos».';
        repaint(rows, ...(visible.length ? visible.map(deckRow) : [el('li', { class: 'auto-note' }, empty)]));
    }
    function paint() {
        shown = new Set(matchDecks(offered(), bar.query(), bar.filter(), (deckId) => Boolean(groupDeck(content.byId, group().decks, deckId))));
        draw();
    }
    const note = el('p', { class: 'notice' }, 'El grupo está archivado: estos mazos no llegan a sus alumnos hasta que lo reactives.');
    body.append(note, el('p', { class: 'section-hint' }, 'Llegan a todos los del grupo, con sus sub-mazos. Para dar o quitar algo a una sola persona, '
        + 'usa «Asignaciones» en su detalle: esa regla le gana al grupo.'), bar.node, rows);
    paint();
    return { paint };
}

function topicsSection(body, say, group, changed, rename) {
    const { id } = group();
    const rows = el('ul', { class: 'lines assign-topics' });
    const push = saver(say, () => {
        changed();
        draw();
    });
    /** Los que pasan la búsqueda y el filtro, como se vieron al cambiarlos. */
    let shown = new Set();
    const bar = filterBar({
        label: 'Buscar temas de video', placeholder: 'Buscar tema', filterLabel: 'Qué temas se ven', filters: TOPIC_FILTERS,
        onChange: () => paint(),
    });
    const toLessons = (topic) => el('a', { href: '#clases', 'aria-label': `Ver en Clases: ${topic.title}`, onclick: () => openTopic(topic.id) }, 'Ver en Clases');

    function topicRow(topic) {
        const waiting = !topic.is_enabled;
        if (topic.audience === 'all') {
            return el('li', { class: 'assign-topic' }, el('div', { class: 'line-main' }, el('span', { class: 'assign-title' }, topic.title),
                ...(waiting ? [el('span', { class: 'assign-note is-warning' }, 'Es para todos, pero está oculto en Clases. ', toLessons(topic))] : [])),
            el('span', { class: 'line-extra' }, waiting ? 'nadie lo ve' : 'lo ven todos los grupos'));
        }
        const state = group().topics.get(topic.id) ?? null;
        return assignRow({
            name: topic.title, key: topic.id, label: `${topic.title} para ${group().code}`, state, waiting,
            note: waiting ? [state === null ? 'Oculto en Clases. ' : 'Asignado, pero oculto en Clases. ', toLessons(topic)] : [],
            save: (wanted) => push(async () => {
                await setGroupTopic(id, topic.id, wanted);
                if (wanted === null) group().topics.delete(topic.id);
                else group().topics.set(topic.id, wanted);
                const said = topicSaid(topic.title, group().code, wanted, waiting);
                say(waiting && wanted !== null ? [`${said} `, toLessons(topic)] : said);
            }),
        });
    }

    function draw() {
        rename(`Videos asignados (${group().topics.size})`);
        const visible = list.topics.filter((topic) => shown.has(topic.id));
        bar.report(visible.length, list.topics.length);
        const empty = list.topics.length ? 'Ningún tema coincide.' : 'Todavía no hay temas. Créalos en «Clases».';
        repaint(rows, ...(visible.length ? visible.map(topicRow) : [el('li', { class: 'auto-note' }, empty)]));
    }
    function paint() {
        shown = new Set(matchTopics(list.topics, group().topics, bar.query(), bar.filter()));
        draw();
    }
    body.append(el('p', { class: 'section-hint' }, '«Oculto» lo deja listo sin que el grupo lo vea todavía. '
        + 'Quién ve cada tema, todos o solo algunos grupos, se cambia en «Clases».'), bar.node, rows);
    paint();
    return { paint };
}

/* ================= Arranque ================= */

export const groupsAreDirty = () => Boolean(detail?.isDirty());

export function initGroups() {
    $('#group-state').addEventListener('change', (event) => {
        list.state = event.target.value;
        renderList();
    });
    $('#new-group').addEventListener('click', openNewGroup);
    bindDivider($('#group-split'));
    bindRows($('#group-rows'), {
        select: selectGroup,
        enter: focusTitle,
        async close() {
            if (!list.id || !await leaveDetail()) return false;
            closeDetail();
            renderList();
            return true;
        },
    });
}
