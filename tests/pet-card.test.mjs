// La inclinación de la carta del Bestiario.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_TILT, tiltAt } from '../assets/js/pet-card.js';

test('en el centro queda plana y en las orillas llega al tope, sin pasarse', () => {
    const flat = ({ x, y }) => [x + 0, y + 0];
    assert.deepEqual(flat(tiltAt(0.5, 0.5)), [0, 0]);
    assert.deepEqual(flat(tiltAt(0, 0)), [MAX_TILT, -MAX_TILT]);
    assert.deepEqual(flat(tiltAt(1, 1)), [-MAX_TILT, MAX_TILT]);
    assert.deepEqual(tiltAt(-3, 9), tiltAt(0, 1), 'fuera de la carta no gira más');
    assert.equal(MAX_TILT, 6);
});

test('el reflejo cruza de una esquina a la otra', () => {
    assert.deepEqual([tiltAt(0, 0), tiltAt(0.5, 0.5), tiltAt(1, 1)].map(({ shine }) => shine), [0, 50, 100]);
});
