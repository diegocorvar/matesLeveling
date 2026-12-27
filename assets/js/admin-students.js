/* «Alumnos»: la lista y el detalle de cada uno (cuenta, grupo, asignaciones, premios, paquetes y logros). */

import { content } from './admin-content.js';
import {
    changeUsername, createStudent, deleteStudent, getStudents, removeStudentPhoto, resetPassword, setActive, setClassmateProfile,
    setStudentGroup, updateStudent,
} from './admin-students-api.js';
import { getGroups, getSettings } from './admin-api.js';
import {
    $, ask, bindDivider, bindRows, busy, confirmClick, detailHead, el, failed, fold, isNarrow, markSelected, plural, showSplit, status,
} from './admin-ui.js';
import { createSections, field, onSubmit, saver, select, statusLine, switchButton } from './admin-forms.js';
import { normalizeUsername } from './auth.js';
import { assignmentsSection } from './admin-assignments.js';
import { rewardsSection } from './admin-rewards.js';
import { shopSection } from './admin-shop.js';
import { packsSection } from './admin-packs.js';
import { achievementsSection } from './admin-achievements.js';
import { bestiarySection } from './admin-bestiary.js';
import { sandboxSection } from './admin-sandbox.js';
import { byName, classmateName } from './groups.js';
import { getPhotoUrl } from './student-api.js';

const NAME_MAX = 24;
const NO_PHOTO = './assets/icons/user-profile-photo.webp';
const GENDERS = { female: 'Femenino', male: 'Masculino', unspecified: 'Sin especificar' };
const BAD_USERNAME = 'De 3 a 20 letras o números, con «.», «-» o «_» solo en medio.';

/** group: 'all', 'none' o el id de un grupo. */
const list = { students: [], groups: [], group: 'all', state: 'active', query: '', id: null, editing: false, creating: false, loaded: false };
let settings = { daily_card_limit: 10, class_pack_days: 42 };
/** El detalle abierto: { profileDirty() }. */
let detail = null;

const view = () => $('[data-view="alumnos"]');
const sayList = (message, isError) => status($('#students-status'), message, isError);
const current = () => list.students.find((student) => student.id === list.id);
const groupOf = (id) => list.groups.find((group) => group.id === id);

/* ================= Lista ================= */

function visibleStudents() {
    const words = fold(list.query).split(/\s+/).filter(Boolean);
    return list.students
        .filter((student) => list.state === 'all' || (list.state === 'active') === !student.deactivated_at)
        .filter((student) => list.group === 'all' || (student.group_id ?? 'none') === list.group)
        .filter((student) => words.every((word) => fold(`${student.display_name} ${student.username}`).includes(word)));
}

const number = (value, kind) => el('td', { class: `num ${value ? `count-${kind}` : 'zero'}` }, String(value));

function renderList() {
    const students = visibleStudents();
    $('#student-rows').replaceChildren(...students.map((student) => el('tr', {
        'data-id': student.id, class: student.deactivated_at ? 'is-archived' : '', onclick: () => openStudent(student.id),
    },
    el('td', { class: 'col-student' },
        el('span', { class: 'student-name' }, student.display_name), ' ',
        // antes del usuario: en el teléfono se corta lo último
        ...(student.pending_redemptions ? [el('span', { class: 'mark is-owed', title: 'Tarjetas de 10 estrellas por atender en clase' },
            plural(student.pending_redemptions, 'canje')), ' '] : []),
        ...(student.group_id ? [el('span', { class: 'mark is-group' }, groupOf(student.group_id)?.code ?? ''), ' '] : []),
        el('span', { class: 'student-user' }, student.username),
        ...(student.deactivated_at && list.state === 'all' ? [el('span', { class: 'mark' }, 'baja')] : [])),
    el('td', { class: 'col-rank', title: student.rank_name }, student.rank_name),
    // en negativo mientras canjee en la app estrellas que aún no tiene en papel
    number(Math.max(0, student.on_card), 'star'),
    number(student.pending_delivery, 'pending'),
    number(student.active_packs, 'total'))));
    markSelected($('#student-rows'), list.id);

    $('.student-table', view()).hidden = !students.length;
    const empty = $('#students-empty');
    empty.hidden = !list.loaded || students.length > 0;
    empty.textContent = list.query.trim() ? `Nadie coincide con «${list.query.trim()}».`
        : list.group !== 'all' ? `No hay alumnos ${list.group === 'none' ? 'sin grupo' : `en ${groupOf(list.group)?.code}`} con este filtro.`
            : list.state === 'inactive' ? 'No hay alumnos dados de baja.'
            : 'Todavía no hay alumnos. Crea el primero con «+ Nuevo alumno».';
    $('#student-count').textContent = plural(students.length, 'alumno');
    showSplit(view(), { open: list.creating || Boolean(list.id), editing: list.editing });
}

/** El filtro por grupo: los archivados van aparte, al final. */
function paintGroupFilter() {
    const options = (groups) => groups.map((group) => el('option', { value: group.id }, group.code));
    const archived = list.groups.filter((group) => group.is_archived);
    // el grupo elegido ya no existe
    if (!['all', 'none'].includes(list.group) && !groupOf(list.group)) list.group = 'all';
    const filter = $('#student-group');
    filter.replaceChildren(el('option', { value: 'all' }, 'Todos los grupos'), el('option', { value: 'none' }, 'Sin grupo'),
        ...options(list.groups.filter((group) => !group.is_archived)),
        ...(archived.length ? [el('optgroup', { label: 'Archivados' }, ...options(archived))] : []));
    filter.value = list.group;
}

/** Se vuelve a pedir en cada visita: los premios cambian mientras los alumnos estudian. */
export async function showStudents() {
    if (!list.loaded) sayList('Cargando alumnos…');
    try {
        const loaded = await Promise.all([getStudents(), getSettings(), getGroups()]);
        // se mira antes de cambiar los datos: después todo parecería editado
        const clean = !detail?.isDirty();
        [list.students, settings, list.groups] = loaded;
        list.loaded = true;
        paintGroupFilter();
        sayList('');
        if (list.id && !current()) closeDetail();
        renderList();
        detail?.refresh?.(clean);
    } catch (error) {
        failed(error, sayList);
    }
}

/** Trae de nuevo los números de un alumno después de cambiarle algo. */
async function reloadStudent(id) {
    const [fresh] = await getStudents(id);
    if (!fresh) return;
    const known = list.students.some((student) => student.id === id);
    list.students = known ? list.students.map((student) => (student.id === id ? fresh : student)) : [...list.students, fresh];
    list.students.sort(byName);
    renderList();
    if (list.id === id) detail?.paintHead(fresh);
}

async function leaveDetail() {
    if (!detail?.isDirty()) return true;
    return ask({ title: 'Hay cambios sin guardar', body: 'Si continúas, se pierde lo que escribiste.', ok: 'Descartar cambios' });
}

function closeDetail() {
    list.id = null;
    list.creating = false;
    list.editing = false;
    detail = null;
    $('#student-detail').replaceChildren();
}

async function selectStudent(id) {
    if (list.id !== id) {
        if (!await leaveDetail()) return false;
        closeDetail();
        list.id = id;
        openDetail(current());
    }
    list.editing = true;
    markSelected($('#student-rows'), id);
    showSplit(view(), { open: true, editing: true });
    // ya a la vista: oculto, el navegador no deja subir, y se quedaba donde estaba el anterior
    $('#student-detail').scrollTop = 0;
    $(`#student-rows [data-id="${id}"]`)?.scrollIntoView({ block: 'nearest' });
    return true;
}

const focusTitle = () => $('#student-detail h2').focus({ preventScroll: true });

/** Con el ratón o con el dedo: el foco pasa al nombre de quien se abrió. */
async function openStudent(id) {
    if (await selectStudent(id)) focusTitle();
}

/** «Volver a la lista», en pantallas angostas. */
async function backToList() {
    if (list.creating) {
        if (await leaveDetail()) cancelNew();
        return;
    }
    list.editing = false;
    renderList();
    if (isNarrow()) $('#student-rows [tabindex="0"]')?.focus();
}

/* ================= Formularios ================= */

function usernameField(value = '') {
    const input = el('input', {
        type: 'text', class: 'code', value, maxlength: 60, autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false',
    });
    const hint = el('small', { 'aria-live': 'polite' });
    const paint = () => {
        const username = normalizeUsername(input.value);
        hint.textContent = !input.value.trim() ? BAD_USERNAME : username ? `Entrará como: ${username}` : BAD_USERNAME;
        hint.classList.toggle('is-error', Boolean(input.value.trim()) && !username);
    };
    input.addEventListener('input', paint);
    paint();
    return { input, node: field('Usuario', input, { hint }), read: () => normalizeUsername(input.value) };
}

// a la vista: el profesor la tiene que dictar o anotar
const passwordInput = () => el('input', {
    type: 'text', class: 'code', maxlength: 72, autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false',
});
const nameInput = (value = '') => el('input', { type: 'text', value, maxlength: NAME_MAX, autocomplete: 'off' });
const limitInput = (value = null) => el('input', {
    type: 'number', min: 1, max: 100, step: 1, value, placeholder: `General (${settings.daily_card_limit})`,
});

/** { value } o { error }. Vacío = usar el tope general. */
function readLimit(input) {
    if (input.value === '' && !input.validity.badInput) return { value: null };
    const value = Number(input.value);
    return Number.isInteger(value) && value >= 1 && value <= 100 ? { value } : { error: 'El tope diario va de 1 a 100, o vacío para usar el general.' };
}

const cleanName = (input) => input.value.replace(/\s+/g, ' ').trim();
const badPassword = (value) => (value.length < 6 ? 'La contraseña debe tener al menos 6 caracteres.' : '');

async function openNewStudent() {
    if (!await leaveDetail()) return;
    closeDetail();
    list.creating = true;
    list.editing = true;
    const line = statusLine();
    const username = usernameField();
    const name = nameInput();
    const password = passwordInput();
    const gender = select(GENDERS, {}, 'unspecified');
    const limit = limitInput();
    const form = el('form', { class: 'form', novalidate: true, 'aria-labelledby': 'new-student-title' },
        username.node,
        field('Nombre visible', name, { hint: 'Hasta 24 caracteres. El alumno lo puede cambiar.' }),
        field('Contraseña inicial', password, { hint: 'Mínimo 6 caracteres. Anótala: después no se puede ver.' }),
        field('Género del rango', gender),
        field('Tarjetas por día', limit, { hint: 'Vacío usa el tope general.' }),
        el('div', { class: 'form-actions' },
            el('button', { type: 'submit', class: 'btn btn-primary' }, 'Crear alumno'),
            el('button', { type: 'button', class: 'btn', onclick: cancelNew }, 'Cancelar')));
    onSubmit(form, line.say, async () => {
        const user = username.read();
        const tope = readLimit(limit);
        const problem = (!user && [`Usuario: ${BAD_USERNAME}`, username.input])
            || (!cleanName(name) && ['Falta el nombre visible.', name])
            || (badPassword(password.value) && [badPassword(password.value), password])
            || (tope.error && [tope.error, limit]);
        if (problem) {
            problem[1].focus();
            return line.say(problem[0], true);
        }
        line.say('Creando la cuenta…');
        const student = await createStudent({
            username: user, display_name: cleanName(name), password: password.value, gender: gender.value, daily_card_limit: tope.value,
        });
        detail = null;
        list.creating = false;
        if (list.state === 'inactive') setState('active');
        // recién creado no tiene grupo: con otro filtro no se vería en la lista
        if (!['all', 'none'].includes(list.group)) $('#student-group').value = list.group = 'all';
        await reloadStudent(student.id);
        await selectStudent(student.id);
        detail.say(`Alumno creado. Entra con «${student.username}» y la contraseña que pusiste. Ahora asígnale un mazo.`);
        focusTitle();
    });
    detail = { isDirty: () => Boolean(username.input.value || name.value || password.value), paintHead() {} };
    $('#student-detail').replaceChildren(
        detailHead('back-to-students', el('h2', { id: 'new-student-title', tabindex: -1 }, 'Nuevo alumno'), backToList), form, line.node);
    renderList();
    $('#student-detail').scrollTop = 0;
    username.input.focus();
}

function cancelNew() {
    closeDetail();
    renderList();
    $('#new-student').focus();
}

/* ================= Detalle ================= */

/** Los logros, el bestiario y las pruebas, cerrados de entrada. */
const section = createSections('student', new Set(['achievements', 'bestiary', 'sandbox']));

function openDetail(student) {
    const line = statusLine();
    const photo = el('img', { class: 'avatar is-empty', alt: '', width: 40, height: 40, src: NO_PHOTO });
    const title = el('h2', { tabindex: -1 });
    const facts = el('p', { class: 'student-facts' });
    const paintHead = (row) => {
        title.textContent = row.display_name;
        facts.textContent = [
            row.username, row.rank_name, row.level && `Nivel ${row.level}`, plural(row.points, 'punto'), row.deactivated_at && 'Dado de baja',
        ].filter(Boolean).join(', ');
        facts.classList.toggle('is-error', Boolean(row.deactivated_at));
    };
    paintHead(student);
    let shownPhoto = null;
    const paintPhoto = async (path) => {
        unphoto.hidden = !path;
        if (path === shownPhoto) return;
        shownPhoto = path;
        const url = await getPhotoUrl(path);
        if (path !== shownPhoto) return;
        photo.src = url || NO_PHOTO;
        photo.classList.toggle('is-empty', !url);
    };
    // moderación: se confirma en el mismo botón, y solo sale si hay foto
    const unphoto = el('button', {
        type: 'button', class: 'btn btn-quiet btn-danger unphoto', 'aria-describedby': 'student-photo-note', hidden: true,
        onclick: () => confirmClick(unphoto, '¿Quitar su foto?', () => busy(unphoto, line.say, async () => {
            await removeStudentPhoto(student.id);
            const row = list.students.find((other) => other.id === student.id);
            row.avatar_path = null;
            paintPhoto(null);
            title.focus({ preventScroll: true });
            line.say('Se quitó su foto: su cuenta y sus compañeros ven la silueta.');
        })),
    }, 'Quitar foto');
    paintPhoto(student.avatar_path);

    // un premio o una clase sellada pueden desbloquear un logro al instante, y los puntos alimentan al familiar
    const changed = () => Promise.all([reloadStudent(student.id), achievements.refresh(), bestiary.refresh()]);
    // las estrellas mueven también lo que se puede canjear en la Tienda
    const rewarded = () => Promise.all([changed(), shop.refresh()]);
    // una prueba cambia además los puntos y el historial
    const tried = () => Promise.all([changed(), rewards.refresh(), shop.refresh()]);
    const profile = section('profile', 'Cuenta y perfil', (body, say) => profileSection(body, say, student));
    const companions = section('companions', 'Grupo y compañeros', (body, say) => groupSection(body, say, student, () => assignments.refresh()));
    const assignments = section('assignments', 'Asignaciones', (body, say) => assignmentsSection(body, say, student, content));
    const rewards = section('rewards', 'Premios y tarjetita física', (body, say) => rewardsSection(body, say, student, rewarded));
    const shop = section('shop', 'Tienda y canjes (Polvo Estelar)', (body, say, rename) => shopSection(body, say, student, () => reloadStudent(student.id), rename));
    const achievements = section('achievements', 'Logros', (body, say, rename) => achievementsSection(body, student, rename));
    const bestiary = section('bestiary', 'Bestiario', (body, say, rename) => bestiarySection(body, student, rename));
    const parts = [
        profile,
        companions,
        assignments,
        rewards,
        shop,
        section('packs', 'Paquetes de 8 clases', (body, say) => packsSection(body, say, student, () => settings, changed)),
        achievements,
        bestiary,
        section('sandbox', 'Pruebas / Vista previa', (body, say) => sandboxSection(body, say, student, tried)),
    ];
    detail = {
        paintHead(row) {
            paintHead(row);
            // su nombre corto sale del nombre visible
            companions.refresh();
        },
        say: line.say,
        isDirty: () => profile.refresh.isDirty() || companions.refresh.isDirty(),
        /** Al volver a la pestaña: lo que el alumno pudo cambiar mientras tanto. */
        refresh(clean) {
            if (clean) {
                profile.refresh.fill();
                companions.refresh.fill();
            }
            paintHead(current());
            paintPhoto(current().avatar_path);
            for (const part of parts.slice(1)) part.refresh();
        },
    };
    $('#student-detail').replaceChildren(
        detailHead('back-to-students', title, backToList),
        el('div', { class: 'student-head' }, photo, el('div', {}, facts),
            unphoto, el('span', { class: 'sr-only', id: 'student-photo-note' }, 'Borra el archivo de la foto. No se puede deshacer.')),
        line.node,
        ...parts.map((part) => part.node));
}

/* ---------- Cuenta y perfil ---------- */

function profileSection(body, say, { id }) {
    const student = () => list.students.find((row) => row.id === id);
    const name = nameInput(student().display_name);
    const gender = select(GENDERS, {}, student().gender);
    const limit = limitInput(student().daily_card_limit);
    const form = el('form', { class: 'form', novalidate: true },
        field('Nombre visible', name),
        field('Género del rango', gender),
        field('Tarjetas por día', limit, { hint: 'Vacío usa el tope general.' }),
        el('div', { class: 'form-actions' }, el('button', { type: 'submit', class: 'btn btn-solid' }, 'Guardar perfil')));
    const fill = () => {
        const row = student();
        name.value = row.display_name;
        gender.value = row.gender;
        limit.value = row.daily_card_limit ?? '';
        limit.placeholder = `General (${settings.daily_card_limit})`;
    };
    const isDirty = () => {
        const row = student();
        return Boolean(row) && (name.value !== row.display_name || gender.value !== row.gender
            || limit.value !== String(row.daily_card_limit ?? ''));
    };
    onSubmit(form, say, async () => {
        const tope = readLimit(limit);
        if (!cleanName(name)) return say('Falta el nombre visible.', true);
        if (tope.error) return say(tope.error, true);
        name.value = cleanName(name);
        await updateStudent(id, { display_name: name.value, gender: gender.value, daily_card_limit: tope.value });
        await reloadStudent(id);
        say('Perfil guardado.');
    });

    const username = usernameField(student().username);
    const userForm = el('form', { class: 'form form-line', novalidate: true }, username.node,
        el('button', { type: 'submit', class: 'btn btn-solid' }, 'Cambiar usuario'));
    onSubmit(userForm, say, async () => {
        const user = username.read();
        if (!user) return say(`Usuario: ${BAD_USERNAME}`, true);
        if (user === student().username) return say('Ese ya es su usuario.');
        await changeUsername(id, user);
        username.input.value = user;
        await reloadStudent(id);
        say(`Ahora entra con «${user}» y su misma contraseña.`);
    });

    const password = passwordInput();
    const passwordForm = el('form', { class: 'form form-line', novalidate: true },
        field('Contraseña nueva', password, { hint: 'Mínimo 6 caracteres. Cierra sus sesiones abiertas.' }),
        el('button', { type: 'submit', class: 'btn btn-solid' }, 'Restablecer contraseña'));
    onSubmit(passwordForm, say, async () => {
        if (badPassword(password.value)) return say(badPassword(password.value), true);
        await resetPassword(id, password.value);
        password.value = '';
        say('Contraseña cambiada. Dísela al alumno: ya no se puede ver.');
    });

    const toggle = el('button', { type: 'button', class: 'btn btn-solid' });
    const paintToggle = () => { toggle.textContent = student()?.deactivated_at ? 'Reactivar' : 'Dar de baja'; };
    paintToggle();
    toggle.addEventListener('click', () => busy(toggle, say, async () => {
        const row = student();
        const leaving = !row.deactivated_at;
        if (leaving && !await ask({
            title: `Dar de baja a ${row.display_name}`,
            body: 'No podrá entrar ni ver nada. Su historial se conserva y lo puedes reactivar cuando quieras.',
            ok: 'Dar de baja',
        })) return;
        try {
            await setActive(id, !leaving);
        } finally {
            // también si quedó a medias: que se vea el estado real
            await reloadStudent(id).catch(() => {});
            paintToggle();
        }
        say(leaving ? 'Dado de baja. Está en el filtro «Dados de baja».' : 'Reactivado: ya puede entrar.');
    }));

    const remove = el('button', { type: 'button', class: 'btn btn-danger' }, 'Eliminar definitivamente');
    remove.addEventListener('click', () => busy(remove, say, async () => {
        const row = student();
        if (!await ask({
            title: `Eliminar a ${row.display_name}`,
            body: ['Se borran su cuenta, su foto, su repaso, sus puntos, sus premios y sus paquetes. No se puede deshacer.',
                'Si solo deja el taller, mejor dalo de baja.'],
            ok: 'Eliminar definitivamente',
            type: row.username,
            danger: true,
        })) return;
        await deleteStudent(id);
        list.students = list.students.filter((s) => s.id !== id);
        closeDetail();
        renderList();
        sayList(`Se eliminó a ${row.display_name}.`);
        $('#student-search').focus();
    }));

    body.append(form, userForm, passwordForm, el('div', { class: 'form-actions account-actions' }, toggle, remove));
    return { isDirty, fill };
}

/* ---------- Grupo y compañeros ---------- */

function groupSection(body, say, { id }, moved) {
    const student = () => list.students.find((row) => row.id === id);
    const push = saver(say, () => refresh());

    const groups = el('select', {});
    const groupNote = el('p', { class: 'section-hint' });
    groups.addEventListener('change', () => {
        const to = groups.value || null;
        push(async () => {
            const from = groupOf(student().group_id);
            await setStudentGroup(id, to);
            student().group_id = to;
            renderList();
            moved();
            say(!to ? `Quedó sin grupo${from ? `: ya no ve a ${from.code} ni recibe sus mazos` : ''}. Conserva todo su historial.`
                : `Ahora está en ${groupOf(to).code}. Conserva todo su historial.`);
        });
    });

    const hidden = el('div', { class: 'switch-line' });
    const hide = () => push(async () => {
        const next = !student().hide_from_classmates;
        // lo que se esté escribiendo en el nombre corto se guarda con su propio botón
        await setClassmateProfile(id, { hidden: next, shortName: student().display_name_short });
        student().hide_from_classmates = next;
        say(next ? 'Ya no aparece ante sus compañeros. Su cuenta sí ve a los demás.' : 'Sus compañeros ya lo ven.');
    });

    const short = nameInput(student().display_name_short ?? '');
    const preview = el('small', { 'aria-live': 'polite' });
    const paintPreview = () => {
        const row = student();
        const shown = classmateName({ ...row, display_name_short: cleanName(short) || null });
        preview.textContent = `Sus compañeros verán: ${shown}`;
    };
    short.addEventListener('input', paintPreview);
    const form = el('form', { class: 'form form-line', novalidate: true },
        field('Nombre corto (vacío = automático)', short, { hint: preview }),
        el('button', { type: 'submit', class: 'btn btn-solid' }, 'Guardar nombre corto'));
    onSubmit(form, say, async () => {
        const written = cleanName(short) || null;
        const shown = await setClassmateProfile(id, { hidden: student().hide_from_classmates, shortName: written });
        student().display_name_short = written;
        fill();
        say(`Listo: sus compañeros verán «${shown}».`);
    });

    function fill() {
        short.value = student().display_name_short ?? '';
        paintPreview();
    }
    function refresh() {
        const row = student();
        if (!row) return;
        const mine = groupOf(row.group_id);
        // el suyo sale también si está archivado; a uno archivado ya no se puede entrar
        const options = list.groups.filter((group) => !group.is_archived || group === mine);
        groups.replaceChildren(el('option', { value: '' }, 'Sin grupo'), ...options.map((group) => el('option', {
            value: group.id, selected: group === mine,
        }, `${group.code}, ${group.name}${group.is_archived ? ' (archivado)' : ''}`)));
        groupNote.textContent = !mine ? 'Sin grupo no ve compañeros, solo ve los videos de todos y solo recibe los mazos que le asignes aquí.'
            : mine.is_archived ? `${mine.code} está archivado: ya no le da mazos.`
                : `Ve a sus compañeros, los videos y los mazos de ${mine.code}. Cambiarlo de grupo no borra nada suyo.`;
        const focused = hidden.contains(document.activeElement);
        hidden.replaceChildren(switchButton({
            label: 'Ocultar de Compañeros', checked: row.hide_from_classmates, text: 'Ocultar de Compañeros', key: 'hide', onclick: hide,
        }), el('p', { class: 'section-hint' }, row.hide_from_classmates
            ? 'Está oculto: nadie de su grupo lo ve, pero su cuenta sí ve a los demás.'
            : 'Para tu cuenta de prueba o por privacidad: deja de aparecer ante su grupo.'));
        if (focused) $('.switch', hidden).focus({ preventScroll: true });
        paintPreview();
    }
    body.append(el('div', { class: 'form' }, field('Grupo', groups)), groupNote, form, hidden);
    fill();
    refresh();
    return Object.assign(refresh, { fill, isDirty: () => Boolean(student()) && cleanName(short) !== (student().display_name_short ?? '') });
}

/* ================= Arranque ================= */

function setState(state) {
    list.state = state;
    $('#student-state').value = state;
}

export const studentsAreDirty = () => Boolean(detail?.isDirty());

export function initStudents() {
    $('#student-search').addEventListener('input', (event) => {
        list.query = event.target.value;
        renderList();
    });
    $('#student-group').addEventListener('change', (event) => {
        list.group = event.target.value;
        renderList();
    });
    $('#student-state').addEventListener('change', (event) => {
        list.state = event.target.value;
        renderList();
    });
    $('#new-student').addEventListener('click', openNewStudent);
    bindDivider($('#student-split'));
    bindRows($('#student-rows'), {
        select: selectStudent,
        enter: focusTitle,
        async close() {
            if (!list.id || !await leaveDetail()) return false;
            closeDetail();
            renderList();
            return true;
        },
    });
}
