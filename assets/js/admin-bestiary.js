/* Bestiario de un alumno: solo se mira. Los cofres, la esencia y las evoluciones son cosa suya. */

import { getBestiary } from './admin-students-api.js';
import { el } from './admin-ui.js';
import { loader } from './admin-forms.js';
import { nextStage } from './bestiary.js';

const figure = ([name, value]) => el('div', {}, el('dt', {}, name), el('dd', {}, String(value)));

/** «rename» pone el título de la sección, con cuántas especies lleva. Devuelve cómo refrescarla. */
export function bestiarySection(body, student, rename) {
    const companion = el('p', { class: 'pet-companion' });
    const figures = el('dl', { class: 'figures' });
    const rarities = el('dl', { class: 'figures' });
    const content = el('div', { hidden: true }, companion, figures, el('h4', {}, 'Especies por rareza'), rarities);
    body.append(content);
    return loader(body, () => getBestiary(student.id), ({ species, pets, equipped, essence, chests, rules, ...book }) => {
        rename(`Bestiario (${pets.length} / ${species.length})`);
        content.hidden = false;
        if (equipped) {
            const next = nextStage(equipped, rules);
            companion.replaceChildren(el('strong', {}, equipped.stage_name),
                el('span', {}, `${equipped.name}, etapa ${equipped.stage}. ${equipped.xp} XP${next ? ` de ${next.goal}` : ', etapa máxima'}.`));
        } else {
            companion.replaceChildren(el('span', {}, 'Todavía no tiene familiar: sale del primer cofre que abra.'));
        }
        figures.replaceChildren(...[['Esencia', essence], ['Cofres abiertos', chests.opened], ['Cofres por abrir', chests.pending]].map(figure));
        rarities.replaceChildren(...book.rarities.map(({ key, name }) => {
            const of = (list) => list.filter((pet) => pet.rarity === key).length;
            return figure([name, `${of(pets)} / ${of(species)}`]);
        }));
    });
}
