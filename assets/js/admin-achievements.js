/* Logros de un alumno: solo se miran. Los desbloquea el servidor, no el profesor. */

import { getAchievements } from './admin-students-api.js';
import { el, longDay } from './admin-ui.js';
import { loader } from './admin-forms.js';
import { mexicoDay } from './srs.js';
import { RARITIES, recentFirst } from './achievement-emblems.js';

/** «rename» pone el título de la sección, con cuántos lleva. Devuelve cómo refrescarla. */
export function achievementsSection(body, student, rename) {
    const list = el('div', {});
    body.append(list);
    return loader(body, () => getAchievements(student.id), (catalog) => {
        const unlocked = recentFirst(catalog);
        rename(`Logros (${unlocked.length} / ${catalog.length})`);
        if (!unlocked.length) return list.replaceChildren(el('p', { class: 'auto-note' }, 'Todavía no ha desbloqueado ninguno.'));
        list.replaceChildren(el('table', { class: 'grid history badges' },
            el('thead', {}, el('tr', {}, ...['Obtenido', 'Logro', 'Rareza'].map((name) => el('th', { scope: 'col' }, name)))),
            el('tbody', {}, ...unlocked.map((row) => el('tr', {},
                el('td', {}, longDay(mexicoDay(new Date(row.unlocked_at)))),
                el('td', { class: 'badge-name' }, el('strong', {}, row.title), el('span', {}, row.description)),
                el('td', {}, RARITIES[row.rarity]))))));
    });
}
