/* Paquetes de 8 clases de un alumno: comprarlos, sellar sus casillas y mover su vencimiento. */

import { createPack, deletePack, getPacks, removeStamp, saveStamp, setPackExpiry } from './admin-students-api.js';
import { createAttempt } from './admin-client.js';
import { addDays, ask, busy, el, icon, longDay, plural, shortDay } from './admin-ui.js';
import { mexicoDay } from './srs.js';
import { sortPacks } from './student-api.js';
import { field, loader, onSubmit } from './admin-forms.js';

const SLOTS = 8;
const STATES = { activa: 'activo', agotada: 'agotado', vencida: 'vencido' };
const TITLES = {
    activa: (pack) => (pack.remaining === 1 ? 'Queda 1 clase' : `Quedan ${pack.remaining} clases`),
    agotada: () => 'Usó las 8 clases',
    vencida: (pack) => (pack.remaining === 1 ? 'Quedó 1 clase sin usar' : `Quedaron ${pack.remaining} clases sin usar`),
};

export function packsSection(body, say, student, settings, changed) {
    const attempt = createAttempt();
    const packs = el('div', {});
    /** Casilla abierta: { packId, slot }. */
    let editing = null;
    let shown = [];
    let refresh = () => {};
    const done = async (message) => {
        editing = null;
        await Promise.all([refresh(), changed()]);
        say(message);
    };

    /* ---------- Paquete nuevo ---------- */

    const starts = el('input', { type: 'date', required: true });
    const expires = el('input', { type: 'date', required: true });
    const hint = el('small', {});
    let expiresTouched = false;
    const propose = () => { if (!expiresTouched && starts.value) expires.value = addDays(starts.value, settings().class_pack_days); };
    starts.addEventListener('input', propose);
    expires.addEventListener('input', () => { expiresTouched = true; });

    const add = el('button', { type: 'button', class: 'btn btn-solid' }, '+ Nuevo paquete');
    const form = el('form', { class: 'form', novalidate: true, hidden: true },
        field('Inicio', starts),
        field('Último día', expires, { hint }),
        el('div', { class: 'form-actions' },
            el('button', { type: 'submit', class: 'btn btn-solid' }, 'Crear paquete'),
            el('button', { type: 'button', class: 'btn', onclick: () => toggleForm(false) }, 'Cancelar')));
    function toggleForm(show) {
        form.hidden = !show;
        add.hidden = show;
        if (show) {
            expiresTouched = false;
            hint.textContent = `Propone ${plural(settings().class_pack_days, 'día')}.`;
            starts.value = mexicoDay();
            propose();
        }
        (show ? starts : add).focus();
    }
    add.addEventListener('click', () => toggleForm(true));
    onSubmit(form, say, async () => {
        if (!starts.value || !expires.value) return say('Faltan las fechas del paquete.', true);
        if (expires.value < starts.value) return say('El último día no puede ser anterior al inicio.', true);
        const data = { startsOn: starts.value, expiresOn: expires.value };
        await createPack(attempt.id(data), student.id, data);
        attempt.done();
        toggleForm(false);
        await done('Paquete creado.');
    });

    /* ---------- Casillas ---------- */

    function slotButton(pack, slot) {
        const stamp = pack.stamps.find((s) => s.slot === slot);
        const isOpen = editing?.packId === pack.pack_id && editing.slot === slot;
        const day = stamp?.attended_on;
        const label = stamp ? `Clase ${slot}, sellada${day ? ` el ${longDay(day)}` : ' sin fecha'}. Editar` : `Clase ${slot}, libre. Sellar`;
        return el('button', {
            type: 'button', class: `slot${stamp ? ' is-stamped' : ''}`, 'aria-label': label, 'aria-expanded': String(isOpen),
            'data-key': `${pack.pack_id}-${slot}`,
            onclick: () => {
                editing = isOpen ? null : { packId: pack.pack_id, slot };
                paint();
                const next = body.querySelector(isOpen ? `[data-key="${pack.pack_id}-${slot}"]` : '.stamp-form button[type=submit]');
                next?.focus();
            },
        }, el('span', { class: 'slot-mark' }, stamp ? icon('check') : String(slot)), el('small', {}, stamp ? (day ? shortDay(day) : 's/f') : ''));
    }

    function stampForm(pack) {
        const { slot } = editing;
        const stamp = pack.stamps.find((s) => s.slot === slot);
        const today = mexicoDay();
        const last = pack.expires_on < today ? pack.expires_on : today;
        const date = el('input', {
            type: 'date', min: pack.starts_on, max: last, value: stamp ? stamp.attended_on : (last < pack.starts_on ? '' : last),
        });
        const note = el('input', { type: 'text', maxlength: 200, value: stamp?.note, autocomplete: 'off' });
        const node = el('form', { class: 'form stamp-form', novalidate: true, 'aria-label': `Clase ${slot}` },
            field(`Fecha de la clase ${slot}`, date, { hint: 'Vacía si no se sabe.' }),
            field('Nota', note, { hint: 'Opcional. El alumno sí la ve.', wide: true }),
            el('div', { class: 'form-actions' },
                el('button', { type: 'submit', class: 'btn btn-solid' }, stamp ? 'Guardar sello' : `Sellar clase ${slot}`),
                ...(stamp ? [removeButton(pack, slot)] : []),
                el('button', {
                    type: 'button', class: 'btn',
                    onclick: () => {
                        editing = null;
                        paint();
                        body.querySelector(`[data-key="${pack.pack_id}-${slot}"]`).focus();
                    },
                }, 'Cancelar')));
        onSubmit(node, say, async () => {
            if (date.validity.badInput) return say('Esa fecha no es válida.', true);
            if (date.value && (date.value < pack.starts_on || date.value > last)) {
                return say(`La fecha va del ${longDay(pack.starts_on)} al ${longDay(last)}. Para una clase posterior, amplía antes el último día.`, true);
            }
            try {
                await saveStamp(pack.pack_id, slot, { date: date.value, note: note.value.trim() }, !stamp);
            } catch (error) {
                if (error.code === 'stamped') await refresh();
                throw error;
            }
            await done(stamp ? `Clase ${slot} corregida.` : `Clase ${slot} sellada.`);
            focusSlot(pack.pack_id, slot);
        });
        return node;
    }

    const focusSlot = (packId, slot) => body.querySelector(`[data-key="${packId}-${slot}"]`)?.focus();

    function removeButton(pack, slot) {
        const button = el('button', { type: 'button', class: 'btn btn-danger' }, 'Quitar sello');
        button.addEventListener('click', () => busy(button, say, async () => {
            await removeStamp(pack.pack_id, slot);
            await done(`La clase ${slot} vuelve a estar libre.`);
            focusSlot(pack.pack_id, slot);
        }));
        return button;
    }

    /* ---------- Cada paquete ---------- */

    function expiryForm(pack) {
        const input = el('input', { type: 'date', min: pack.starts_on, value: pack.expires_on, 'aria-label': 'Último día del paquete' });
        const save = el('button', { type: 'submit', class: 'btn btn-solid', hidden: true }, 'Guardar fecha');
        input.addEventListener('input', () => { save.hidden = !input.value || input.value === pack.expires_on; });
        const node = el('form', { class: 'expiry', novalidate: true },
            el('span', {}, `Empieza el ${longDay(pack.starts_on)}, último día`), input, save);
        onSubmit(node, say, async () => {
            if (!input.value || input.value === pack.expires_on) return;
            if (input.value < pack.starts_on) return say('El último día no puede ser anterior al inicio.', true);
            await setPackExpiry(pack.pack_id, input.value);
            await done(`Ahora vence el ${longDay(input.value)}.`);
        });
        return node;
    }

    function deleteButton(pack) {
        const button = el('button', { type: 'button', class: 'btn btn-quiet' }, 'Eliminar paquete');
        button.addEventListener('click', () => busy(button, say, async () => {
            if (!await ask({
                title: 'Eliminar paquete',
                body: `Empieza el ${longDay(pack.starts_on)}. Se borra con ${pack.used ? plural(pack.used, 'sello') : 'sus casillas'} y no se puede deshacer. Úsalo solo si se creó por error.`,
                ok: 'Eliminar paquete',
                danger: true,
            })) return;
            await deletePack(pack.pack_id);
            await done('Paquete eliminado.');
        }));
        return button;
    }

    function packNode(pack) {
        const notes = pack.stamps.filter((stamp) => stamp.note);
        return el('article', { class: `pack-item is-${pack.status}` },
            el('div', { class: 'pack-top' }, el('h4', {}, TITLES[pack.status](pack)), el('span', { class: 'pack-state' }, STATES[pack.status])),
            expiryForm(pack),
            el('div', { class: 'slots', role: 'group', 'aria-label': 'Casillas' },
                ...Array.from({ length: SLOTS }, (_, i) => slotButton(pack, i + 1))),
            ...(editing?.packId === pack.pack_id ? [stampForm(pack)] : []),
            ...(notes.length ? [el('ul', { class: 'pack-notes' }, ...notes.map((s) => el('li', {}, `Clase ${s.slot}: ${s.note}`)))] : []),
            deleteButton(pack));
    }

    function paint() {
        packs.replaceChildren(...(shown.length ? shown.map(packNode) : [el('p', { class: 'auto-note' }, 'Todavía no tiene paquetes.')]));
    }

    body.append(add, form, packs);
    refresh = loader(body, () => getPacks(student.id), (data) => {
        shown = sortPacks(data);
        paint();
    });
    return refresh;
}
