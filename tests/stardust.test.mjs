import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
    STARDUST_ICON, STARS_PER_CARD, affordable, buyLabel, essenceNote, oddsPhrase, readyNotice, redemptionGain, redemptionState, starBlocks, starsHint, teacherTask,
} from '../assets/js/stardust.js';
import { ESSENCE_ICON } from '../assets/js/bestiary.js';

const migration = readFileSync(new URL('../supabase/migrations/20261228120000_tienda_polvo_estelar.sql', import.meta.url), 'utf8');
const prize = (status) => ({ choice: 'physical_reward', status, stardust_granted: 0 });
const dust = (status) => ({ choice: 'stardust', status, stardust_granted: 100 });

test('las estrellas se parten en tarjetas de 10, sin perder ni inventar ninguna', () => {
    assert.deepEqual(starBlocks(0), { ready: 0, current: 0, missing: 10 });
    assert.deepEqual(starBlocks(9), { ready: 0, current: 9, missing: 1 });
    assert.deepEqual(starBlocks(10), { ready: 1, current: 0, missing: 10 });
    assert.deepEqual(starBlocks(25), { ready: 2, current: 5, missing: 5 });
    for (let stars = 0; stars < 200; stars++) {
        const { ready, current, missing } = starBlocks(stars);
        assert.equal(ready * STARS_PER_CARD + current, stars);
        assert.equal(current + missing, STARS_PER_CARD);
    }
});

test('si el profesor corrige y quedan menos ganadas que canjeadas, se ve 0 y no una deuda', () => {
    assert.deepEqual(starBlocks(-7), { ready: 0, current: 0, missing: 10 });
    assert.equal(starsHint({ on_card: -7, pending_delivery: 0, spent: 20 }), '0 en tu tarjeta, 20 canjeadas');
});

test('el tamaño de la tarjeta es el de la base', () => {
    assert.equal(Number(migration.match(/add column star_block_size\s+smallint not null default (\d+)/)[1]), STARS_PER_CARD);
});

test('cuánto falta para comprar', () => {
    assert.deepEqual(affordable(40, 25), { ok: false, missing: 15, left: 0, label: 'Te faltan 15' });
    assert.deepEqual(affordable(25, 24), { ok: false, missing: 1, left: 0, label: 'Te falta 1' });
    assert.deepEqual(affordable(25, 25), { ok: true, missing: 0, left: 0, label: '' });
    assert.equal(affordable(100, 120).left, 20);
    assert.equal(affordable(5, 1000).ok, true);
});

test('el alumno lee en qué va cada tarjeta canjeada', () => {
    assert.equal(redemptionState(prize('pending')), 'Premio por entregar');
    assert.equal(redemptionState(prize('settled')), 'Entregado');
    assert.equal(redemptionState(dust('pending')), 'Canjeada en la app — tachar tarjeta');
    assert.equal(redemptionState(dust('settled')), 'Tarjeta tachada');
    assert.equal(redemptionGain(prize('pending')), 'Premio real');
    assert.equal(redemptionGain(dust('pending')), '100 de Polvo Estelar');
});

test('el profesor distingue entregar un premio de tachar una tarjeta', () => {
    assert.deepEqual(teacherTask(prize('pending')), { label: 'Premio real por entregar', action: 'Marcar entregado' });
    assert.deepEqual(teacherTask(dust('pending')), { label: 'Canjeada en la app — tachar tarjeta física', action: 'Tarjeta tachada' });
    assert.equal(teacherTask(prize('settled')).action, null);
    assert.equal(teacherTask(dust('settled')).action, null);
});

test('el inicio avisa solo si hay una tarjeta completa', () => {
    assert.equal(readyNotice(0), '');
    assert.equal(readyNotice(1), '¡Tienes 10 estrellas listas! Elige tu premio');
    assert.equal(readyNotice(3), '¡Tienes 30 estrellas listas! Elige tu premio');
});

test('bajo «Estrellas totales» se dice dónde están, y lo canjeado solo si lo hay', () => {
    assert.equal(starsHint({ on_card: 7, pending_delivery: 0 }), '7 en tu tarjeta');
    assert.equal(starsHint({ on_card: 7, pending_delivery: 2 }), '7 en tu tarjeta, 2 por entregar');
    assert.equal(starsHint({ on_card: 4, pending_delivery: 1, spent: 30 }), '4 en tu tarjeta, 1 por entregar, 30 canjeadas');
    assert.equal(starsHint({ on_card: 0, pending_delivery: 0, spent: 1 }), '0 en tu tarjeta, 1 canjeada');
});

test('el icono es propio: violeta y dorado, sin el celeste de la Esencia y oculto al lector', () => {
    assert.match(STARDUST_ICON, /aria-hidden="true"/);
    const colors = (svg) => new Set(svg.match(/#[0-9a-f]{6}/g));
    const shared = [...colors(STARDUST_ICON)].filter((color) => colors(ESSENCE_ICON).has(color));
    assert.deepEqual(shared, []);
});

test('el botón que solo enseña el precio se lee completo', () => {
    const chest = { title: 'Cofre de Pergamino', price_stardust: 25 };
    assert.equal(buyLabel(chest, 0), 'Comprar Cofre de Pergamino por 25 de Polvo Estelar. Te faltan 25.');
    assert.equal(buyLabel(chest, 24), 'Comprar Cofre de Pergamino por 25 de Polvo Estelar. Te falta 1.');
    assert.equal(buyLabel(chest, 25), 'Comprar Cofre de Pergamino por 25 de Polvo Estelar.');
});

test('las probabilidades de los cuatro cofres, en una frase que no exagera', () => {
    const phrase = (common, rare, epic, mythic) => oddsPhrase({ common, rare, epic, mythic });
    assert.equal(phrase(70, 24, 5, 1), '7 de cada 10 criaturas son comunes.');
    assert.equal(phrase(45, 38, 14, 3), 'Más de la mitad son raras o mejores.');
    assert.equal(phrase(20, 40, 32, 8), '4 de cada 10 son épicas o míticas.');
    assert.equal(phrase(0, 30, 50, 20), 'Nunca trae comunes.');
    // si algún día cambian los pesos, la frase cambia con ellos
    assert.equal(phrase(65, 30, 4, 1), 'Casi 7 de cada 10 criaturas son comunes.');
    assert.equal(phrase(50, 40, 8, 2), '5 de cada 10 criaturas son comunes.');
});

test('la nota de cada paquete de esencia sale de su descripción', () => {
    assert.equal(essenceNote({ description: 'Un puñado' }), '');
    assert.equal(essenceNote({ description: '+20 %' }), '+20 % de Esencia por el mismo Polvo');
    assert.equal(essenceNote({ description: 'Etapa 1 → 2' }), 'Equivale a Etapa 1 → 2');
});
