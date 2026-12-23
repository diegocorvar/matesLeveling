/* Entrada del alumno: usuario y contraseña. Las cuentas las da de alta el profesor. */

import { REASONS, currentStudent, normalizeUsername, signInStudent } from './auth.js';
import { toApiError } from './supabase-client.js';
import { THEME_KEYS, emblemSvg } from './ranks-theme.js';

const $ = (selector) => document.querySelector(selector);
const HOME = './index.html';

const username = $('#username');
const password = $('#password');
const submit = $('#login-submit');
const toggle = $('#password-toggle');

function setFieldError(field, message) {
    $(`#${field.id}-error`).textContent = message;
    if (message) field.setAttribute('aria-invalid', 'true');
    else field.removeAttribute('aria-invalid');
}

function showError(message) {
    $('#login-error').textContent = message;
    if (message) $('#login-reason').textContent = '';
}

function setBusy(busy) {
    submit.disabled = busy;
    submit.textContent = busy ? 'Entrando…' : 'Entrar';
}

function showPassword(visible) {
    password.type = visible ? 'text' : 'password';
    toggle.setAttribute('aria-pressed', visible);
}

/** El usuario normalizado, o null después de señalar qué falta. */
function readForm() {
    const user = normalizeUsername(username.value);
    let userError = '';
    if (!username.value.trim()) userError = 'Escribe tu usuario.';
    else if (!user) userError = 'Ese usuario no es válido: son de 3 a 20 letras o números, sin espacios.';
    setFieldError(username, userError);
    setFieldError(password, password.value ? '' : 'Escribe tu contraseña.');
    if (userError) username.focus();
    else if (!password.value) password.focus();
    return userError || !password.value ? null : user;
}

$('#login-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    showError('');
    const user = readForm();
    if (!user) return;

    setBusy(true);
    try {
        await signInStudent(user, password.value);
        location.replace(HOME);
    } catch (error) {
        setBusy(false);
        showError(toApiError(error).message);
        if (error.code === 'invalid_credentials') {
            password.focus();
            password.select();
        } else {
            submit.focus();
        }
    }
});

toggle.addEventListener('click', () => showPassword(password.type === 'password'));
username.addEventListener('input', () => setFieldError(username, ''));
password.addEventListener('input', () => setFieldError(password, ''));

async function start() {
    // el camino de rangos, del primero al último
    $('#login-path').innerHTML = THEME_KEYS.map((key) => emblemSvg(key)).join('');

    const reason = new URLSearchParams(location.search).get('motivo');
    if (Object.hasOwn(REASONS, reason ?? '')) $('#login-reason').textContent = REASONS[reason];
    // que recargar no repita un aviso viejo
    if (location.search) history.replaceState(null, '', location.pathname);

    try {
        if (await currentStudent()) location.replace(HOME);
    } catch (error) {
        // sin internet se puede intentar entrar igual; una cuenta sin acceso o la falta de configuración, se avisan
        if (error.kind !== 'network') showError(error.message);
    }
}

// al volver con «atrás» puede haber ya una sesión, o un botón a medias
window.addEventListener('pageshow', (event) => { if (event.persisted) location.reload(); });

start();
