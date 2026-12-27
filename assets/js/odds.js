/* La tabla de probabilidades de los cofres, igual en el Bestiario y en la Tienda. Los datos son los de get_bestiary(). */

import { rankSpan } from './bestiary.js';

function create(tag, className = '', text = '') {
    const element = document.createElement(tag);
    if (className) element.className = className;
    element.textContent = text;
    return element;
}

function heading(text, scope, className = '') {
    const cell = create('th', className, text);
    cell.scope = scope;
    return cell;
}

function table({ odds, rarities }) {
    const element = create('table', 'odds');
    const head = create('tr');
    head.append(heading('Cofre', 'col'), ...rarities.map(({ key, name }) => heading(name, 'col', `rarity-${key}`)));
    const rows = odds.map((chest, i) => {
        const row = create('tr');
        const name = heading(chest.name.replace(/^Cofre (de )?/, ''), 'row');
        name.append(create('small', '', rankSpan(odds, i)));
        row.append(name, ...rarities.map(({ key }) => create('td', '', `${chest.weights[key]} %`)));
        return row;
    });
    const [thead, tbody] = [create('thead'), create('tbody')];
    tbody.id = 'odds-body';
    thead.append(head);
    tbody.append(...rows);
    element.append(create('caption', 'sr-only', 'Qué tan probable es cada rareza según el cofre'), thead, tbody);
    return element;
}

function rules({ rarities, pity_epic_threshold: epic, pity_mythic_threshold: mythic }) {
    const element = create('div', 'odds-rules');
    const essence = rarities.map(({ name, duplicate_essence: value }) => `${name.toLowerCase()} ${value}`).join(', ');
    element.append(
        create('h3', '', 'El seguro'),
        create('p', '', `Si llevas ${epic - 1} cofres sin una épica o mítica, el siguiente trae al menos una épica. Y si llevas ${mythic - 1} sin una mítica, el siguiente la trae.`),
        create('h3', '', 'Las repetidas'),
        create('p', '', `Se vuelven esencia: ${essence}.`),
        create('h3', '', 'Qué cofre te toca'),
        create('p', '', 'La sesión diaria da el de tu rango, y con Perfect, uno mejor. «Seguir estudiando» da uno de Pergamino al día si aciertas 7 de cada 10 a la primera. En la Tienda eliges cuál comprar.'),
    );
    return element;
}

/** Abre el diálogo con esos datos. Se arma cada vez y se quita al cerrarlo. */
export function showOdds(book) {
    const dialog = create('dialog', 'profile-dialog odds-dialog');
    dialog.id = 'odds-dialog';
    dialog.setAttribute('aria-labelledby', 'odds-title');
    dialog.setAttribute('aria-modal', 'true');
    const title = create('h2', '', 'Probabilidades');
    title.id = 'odds-title';
    // se abre por el principio: con el foco en «Cerrar», en un teléfono aparecía ya desplazado
    title.tabIndex = -1;
    title.autofocus = true;
    const close = create('button', 'button-secondary', 'Cerrar');
    close.type = 'button';
    dialog.append(title, table(book), rules(book), close);
    dialog.addEventListener('click', ({ target }) => {
        // fuera del contenido, el clic llega al propio diálogo
        if (target === dialog || target === close) dialog.close();
    });
    dialog.addEventListener('close', () => dialog.remove());
    document.body.append(dialog);
    dialog.showModal();
}
