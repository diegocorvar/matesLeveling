/* La entrada usa la misma regla de usuario que el alta (functions/_shared/username.ts). */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as app from '../assets/js/auth.js';
import * as server from '../supabase/functions/_shared/username.ts';
import { configProblem, toApiError } from '../assets/js/supabase-client.js';

const SAMPLES = [
    'ana', '  Ana.López ', 'ÑOÑO', 'josé_luis', 'maría-j', 'ab', 'a'.repeat(20), 'a'.repeat(21), 'a b', '.ana', 'ana.',
    'a..b', 'a._b', 'ana@correo.com', '', '   ', '123', 'Ａna', 'ana\u0301', 'güero', 'ça va', null, undefined, 42,
];

test('normaliza igual que el servidor', () => {
    for (const sample of SAMPLES) assert.equal(app.normalizeUsername(sample), server.normalizeUsername(sample), String(sample));
    assert.equal(app.normalizeUsername('  Áña.Núñez '), 'ana.nunez');
});

test('arma el mismo correo interno', () => {
    assert.equal(app.internalEmail('ana'), 'ana@alumnos.matesleveling.invalid');
    assert.equal(app.internalEmail('ana'), server.internalEmail('ana'));
});

test('cada rechazo tiene su mensaje', () => {
    assert.match(app.signInMessage({ code: 'invalid_credentials', status: 400 }), /incorrectos/);
    assert.match(app.signInMessage({ code: 'user_banned', status: 400 }), /desactivada/);
    assert.match(app.signInMessage({ status: 429 }), /Espera un minuto/);
    assert.match(app.signInMessage({ name: 'AuthRetryableFetchError', status: 0 }), /internet/);
});

test('clasifica los errores según qué hacer', () => {
    assert.equal(toApiError({ message: 'TypeError: Failed to fetch' }, 0).kind, 'network');
    assert.equal(toApiError({ name: 'TimeoutError', message: 'signal timed out' }).kind, 'network');
    assert.equal(toApiError({ code: 'PGRST303', message: 'JWT expired' }, 401).kind, 'session');
    assert.equal(toApiError({ code: '42501', message: 'permission denied' }, 401).kind, 'session');
    assert.equal(toApiError({ code: '42501', message: 'Esta cuenta no puede estudiar.' }, 403).kind, 'account');
    assert.equal(toApiError({ code: 'XX000', message: 'x' }, 500).kind, 'server');
});

test('rechaza la configuración sin llenar y las llaves secretas', () => {
    const url = 'https://abcdefghijklmnopqrst.supabase.co';
    const jwt = (role) => `x.${Buffer.from(JSON.stringify({ role })).toString('base64url')}.x`;
    assert.match(configProblem('https://TU-PROYECTO.supabase.co', 'sb_publishable_x'), /supabase-config/);
    assert.match(configProblem(url, 'PEGA-AQUI-TU-LLAVE-PUBLICA'), /supabase-config/);
    assert.match(configProblem(url, 'sb_secret_x'), /secreta/);
    assert.match(configProblem(url, jwt('service_role')), /secreta/);
    assert.equal(configProblem(url, jwt('anon')), null);
    assert.equal(configProblem(url, 'sb_publishable_x'), null);
});
