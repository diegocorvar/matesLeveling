/*
 * Recorrido local de los cofres y las evoluciones, con celebrations.js, sus estilos, los dibujos y los
 * sonidos de la app. En vez de open_chest(), lo que sale lo elige cada botón.
 *
 *     http://127.0.0.1:5501/dev/chests-tour.html (Live Server)
 */

import { sound, voiceEvents } from '../assets/js/audio.js';
import { VOICE_FOLDERS, celebrate } from '../assets/js/celebrations.js';

const $ = (selector) => document.querySelector(selector);

/* ---------- Datos de ejemplo: los mismos nombres que la migración ---------- */

const CHESTS = { pergamino: 'Cofre de Pergamino', cuarzo: 'Cofre de Cuarzo', astral: 'Cofre Astral', mitico: 'Cofre Mítico' };
const ESSENCE = { common: 10, rare: 20, epic: 40, mythic: 80 };
/** clave → nombre, rareza y sus tres etapas. */
const SPECIES = {
    ajolote_tinta: ['Ajolote de Tinta', 'common', 'Gota de Tinta', 'Ajolote Escriba', 'Ajolote del Tintero Eterno'],
    buho_papiro: ['Búho de Papiro', 'common', 'Polluelo de Papiro', 'Búho Lector', 'Búho de la Gran Biblioteca'],
    zorro_grafito: ['Zorro de Grafito', 'common', 'Cachorro de Grafito', 'Zorro Trazador', 'Zorro de la Línea Infinita'],
    tortuga_abaco: ['Tortuga Ábaco', 'common', 'Tortuguita Contadora', 'Tortuga Calculista', 'Tortuga de los Mil Cálculos'],
    escarabajo_compas: ['Escarabajo Compás', 'common', 'Escarabajo Aprendiz', 'Escarabajo Geómetra', 'Escarabajo del Gran Círculo'],
    can_tricefalo: ['Can Tricéfalo', 'rare', 'Cachorro de Tres Dudas', 'Can de Tres Miradas', 'Can de las Tres Respuestas'],
    murcielago_astral: ['Murciélago Astral', 'rare', 'Cría de la Penumbra', 'Murciélago Lunar', 'Murciélago del Eclipse'],
    tigre_cuarzo: ['Tigre de Cuarzo', 'rare', 'Cachorro de Cuarzo', 'Tigre Tallado', 'Tigre Prismático'],
    serpiente_fractal: ['Serpiente Fractal', 'rare', 'Cría de Espiral', 'Serpiente de Doble Espiral', 'Serpiente de Mil Espirales'],
    hipogrifo_runico: ['Hipogrifo Rúnico', 'epic', 'Potrillo Alado', 'Hipogrifo Mensajero', 'Hipogrifo de las Altas Runas'],
    fenix_margen: ['Fénix del Margen', 'epic', 'Polluelo de Brasa', 'Fénix de las Correcciones', 'Fénix de la Última Página'],
    golem_angulos: ['Gólem de Ángulos', 'epic', 'Golemito de Escuadra', 'Gólem de Ángulo Recto', 'Gólem del Gran Teorema'],
    manticora_algebra: ['Mantícora de Álgebra', 'epic', 'Cachorro de Incógnita', 'Mantícora Despejada', 'Mantícora Soberana'],
    dragon_infinito: ['Dragón del Infinito', 'mythic', 'Dragoncito del Cero', 'Dragón de las Series', 'Dragón Sin Final'],
    quimera_grimorio: ['Quimera del Grimorio', 'mythic', 'Borrador de Quimera', 'Quimera de Tres Tintas', 'Quimera de Todos los Folios'],
};
const badge = (rarity, key, title, description) => ({ key, icon_key: key, rarity, title, description });
const FIRST_PACT = badge('common', 'primer_pacto', 'Primer pacto', 'Abre tu primer cofre.');
const METAMORPHOSIS = badge('rare', 'metamorfosis', 'Metamorfosis', 'Evoluciona a una criatura por primera vez.');

let serial = 0;
/** Lo que open_chest() respondería por cada cofre de ejemplo. */
const inside = new Map();
/** Un cofre con esa criatura. Los campos de más se suman a la respuesta. */
function chest(type, key, { source = 'daily', failing = false, ...answer } = {}) {
    const id = `ejemplo-${++serial}`;
    const [name, rarity] = SPECIES[key];
    const essence = answer.is_duplicate ? ESSENCE[rarity] : 0;
    inside.set(id, { failing, found: { species_key: key, species_name: name, rarity, is_duplicate: false, essence, pity: null, is_equipped: false, new_achievements: [], ...answer } });
    return { kind: 'chest', source, amount: 1, awarded_on: ['2026-12-24'], title: CHESTS[type], icon_key: type, refs: [`chest:${id}`] };
}
/** Tarda como una red normal. Con «failing», la primera vez no contesta. */
async function openChest(id) {
    const box = inside.get(id);
    await new Promise((resolve) => { setTimeout(resolve, 250); });
    if (!box.failing) return box.found;
    box.failing = false;
    throw new Error('No hay conexión a internet.');
}
function evolution(stage) {
    const key = $('#species').value;
    return { kind: 'evolution', species_key: key, rarity: SPECIES[key][1], stage, title: SPECIES[key][1 + stage], refs: [] };
}
const award = (kind, source, amount) => ({ kind, source, amount, awarded_on: ['2026-12-24'], refs: [`ejemplo:${kind}`] });
const achievement = (row) => ({ ...row, kind: 'achievement', refs: [`achievement:${row.key}`] });

/** Por grupo: nombre de cada variante → sus eventos. */
const VARIANTS = {
    'Los cuatro cofres': {
        Pergamino: () => [chest('pergamino', 'zorro_grafito')],
        Cuarzo: () => [chest('cuarzo', 'tigre_cuarzo')],
        Astral: () => [chest('astral', 'fenix_margen', { source: 'perfect_upgrade' })],
        Mítico: () => [chest('mitico', 'dragon_infinito')],
    },
    'Nueva especie, por rareza': {
        Común: () => [chest('pergamino', 'ajolote_tinta', { is_equipped: true })],
        Rara: () => [chest('pergamino', 'serpiente_fractal')],
        Épica: () => [chest('cuarzo', 'golem_angulos')],
        Mítica: () => [chest('astral', 'quimera_grimorio')],
        'Mítica por el seguro': () => [chest('pergamino', 'dragon_infinito', { pity: 'mythic' })],
    },
    'Repetida, que se vuelve esencia': {
        'Común, +10': () => [chest('pergamino', 'buho_papiro', { is_duplicate: true })],
        'Rara, +20': () => [chest('cuarzo', 'can_tricefalo', { is_duplicate: true })],
        'Épica, +40': () => [chest('astral', 'hipogrifo_runico', { is_duplicate: true })],
        'Mítica, +80': () => [chest('mitico', 'quimera_grimorio', { is_duplicate: true })],
    },
    'Evolución (la criatura del selector)': {
        'De la etapa 1 a la 2': () => [evolution(2)],
        'De la etapa 2 a la 3': () => [evolution(3)],
        'Con un logro': () => [evolution(2), achievement(METAMORPHOSIS)],
    },
    'Casos especiales': {
        'Cofre con un logro': () => [chest('pergamino', 'zorro_grafito', { is_equipped: true, new_achievements: [FIRST_PACT] })],
        'Tres cofres seguidos': () => [chest('pergamino', 'tortuga_abaco'), chest('pergamino', 'tortuga_abaco', { source: 'extended', is_duplicate: true }), chest('cuarzo', 'murcielago_astral', { source: 'perfect_upgrade' })],
        'Sin internet al abrir': () => [chest('pergamino', 'escarabajo_compas', { failing: true })],
    },
};
/** Puntos → Perfect → Estrella → Rango → Cofre → Logro (el logro lo da el cofre). */
const sequence = () => [
    award('points_class', 'class', 15), award('perfect', 'app', 1), award('star', 'app', 1),
    { kind: 'rank_up', title: 'Tejedora de Cifras', theme_key: 'weaver', refs: ['ejemplo:rank'] },
    chest('cuarzo', 'tigre_cuarzo', { is_equipped: true, new_achievements: [FIRST_PACT] }),
];

/* ---------- Controles ---------- */

let heard = [];
voiceEvents.addEventListener('start', ({ detail }) => heard.push(detail));

const renderMute = () => $('#mute').setAttribute('aria-pressed', sound.muted);
$('#mute').addEventListener('click', () => {
    sound.muted = !sound.muted;
    renderMute();
});

async function play(events) {
    heard = [];
    $('#status').textContent = '';
    const refs = await celebrate(events, { openChest, reducedMotion: $('#motion').value === 'reduced' });
    renderMute();
    const voices = heard.length ? `Sonó: ${heard.join(' → ')}` : 'No sonó nada';
    $('#status').textContent = `${voices}. Pasaron ${refs.length} ${refs.length === 1 ? 'novedad' : 'novedades'}.`;
}

function button(label, onclick) {
    const element = document.createElement('button');
    element.type = 'button';
    element.textContent = label;
    element.addEventListener('click', onclick);
    return element;
}

$('#species').append(...Object.entries(SPECIES).map(([key, [name]]) => new Option(name, key)));
$('#species').value = 'dragon_infinito';
$('#groups').append(...Object.entries(VARIANTS).map(([name, variants]) => {
    const section = document.createElement('section');
    const title = document.createElement('h2');
    title.textContent = name;
    const row = document.createElement('div');
    row.className = 'variants';
    row.append(...Object.entries(variants).map(([label, events]) => button(label, () => play(events()))));
    section.append(title, row);
    return section;
}));
$('#sequence').addEventListener('click', () => play(sequence()));

sound.init(VOICE_FOLDERS);
renderMute();
document.documentElement.dataset.ready = 'true';
