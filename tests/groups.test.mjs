import test from 'node:test';
import assert from 'node:assert/strict';
import { byName, classmateName, groupLine, isGroupCode, normalizeCode, shortName } from '../assets/js/groups.js';

test('el código se escribe como sea y queda en mayúsculas, sin espacios', () => {
    assert.equal(normalizeCode(' grupo 09 01 27 '), 'GRUPO090127');
    assert.equal(normalizeCode('sab-am_2'), 'SAB-AM_2');
});

test('un código lleva de 3 a 32 letras sin acento, números, guion o guion bajo', () => {
    for (const code of ['GRUPO090127', 'ABC', 'A_B-1', 'G'.repeat(32)]) assert.ok(isGroupCode(code), code);
    for (const code of ['', 'AB', 'G'.repeat(33), 'grupo1', 'GRUPO 1', 'NIÑOS', 'G/1', 'ABC\n']) assert.ok(!isGroupCode(code), JSON.stringify(code));
});

test('del apellido solo sale la inicial', () => {
    const cases = {
        'Sofía Martínez': 'Sofía M.',
        'María de la Cruz': 'María C.',
        '  Ana   Ruiz ': 'Ana R.',
        'íñigo ávila': 'íñigo Á.',
        Zoe: 'Zoe',
        'Leo 7': 'Leo',
        'Leo 🦊': 'Leo',
    };
    for (const [name, short] of Object.entries(cases)) assert.equal(shortName(name), short);
});

test('el nombre corto que puso el profesor manda', () => {
    assert.equal(classmateName({ display_name: 'Sofía Martínez', display_name_short: null }), 'Sofía M.');
    assert.equal(classmateName({ display_name: 'Sofía Martínez', display_name_short: 'Sofi' }), 'Sofi');
});

test('orden alfabético en español: ni acentos ni mayúsculas separan, y la ñ va después de la n', () => {
    const names = ['Zoe', 'nora', 'Ñandú', 'Álvaro', 'Ana', 'Óscar', 'Nube'];
    assert.deepEqual(names.map((name) => ({ display_name: name })).sort(byName).map((row) => row.display_name),
        ['Álvaro', 'Ana', 'nora', 'Nube', 'Ñandú', 'Óscar', 'Zoe']);
    assert.ok(byName({ display_name: 'Ana', username: 'ana1' }, { display_name: 'Ana', username: 'ana2' }) < 0);
});

test('lo que dice la tarjeta del inicio', () => {
    const group = { code: 'GRUPO090127', name: 'Sábados', is_archived: false };
    const members = (n) => [{ is_self: true }, ...Array.from({ length: n }, () => ({ is_self: false }))];
    assert.equal(groupLine({ group: null, members: [] }), 'Aún sin grupo');
    assert.equal(groupLine({ group, members: members(0) }), 'GRUPO090127 · solo tú por ahora');
    assert.equal(groupLine({ group, members: members(1) }), 'GRUPO090127 · 1\u00a0compañero');
    assert.equal(groupLine({ group, members: members(8) }), 'GRUPO090127 · 8\u00a0compañeros');
});
