/*
 * Recorrido de capturas: levanta el arnés local con datos variados, visita cada escenario de la
 * app y guarda una imagen de cada uno en .impeccable/capturas/recorrido/, con INDICE.md. En cada
 * pantalla comprueba además axe (WCAG 2.2 AA), que nada se desborde y que la consola no tenga errores.
 *
 *     node tests/screenshots-recorrido.mjs              todo
 *     node tests/screenshots-recorrido.mjs estudio      solo los grupos o nombres que lo contengan
 *     node tests/screenshots-recorrido.mjs logros       solo los logros, en .impeccable/capturas/logros/
 *     node tests/screenshots-recorrido.mjs celebraciones   el aviso y el diálogo, en .impeccable/capturas/celebraciones/
 *     node tests/screenshots-recorrido.mjs bestiario-sistema   cofres y criaturas, en .impeccable/capturas/bestiario-sistema/
 *
 * Lo que hace falta está en tests/arnes/arnes.mjs. No toca el proyecto real de Supabase. La estrella
 * semanal solo se puede ganar de lunes a viernes: en fin de semana esa captura sale sin ella.
 */
import { randomUUID as uuid } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { BASE, startHarness } from './arnes/arnes.mjs';

const require = createRequire(new URL('./arnes/', import.meta.url));
const { chromium } = require('playwright-core');
const axe = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
globalThis.math = createRequire(new URL('../supabase/tests/', import.meta.url))('mathjs');
const { createTemplate, examples, toPayload } = await import('../assets/js/templates.js');
const { mexicoDay } = await import('../assets/js/srs.js');
const { weekDays } = await import('../assets/js/gamification.js');

const only = process.argv[2];
/** Grupos con su propia carpeta e índice. */
const ALBUMS = ['logros', 'celebraciones', 'bestiario-sistema'];
const FOLDER = ALBUMS.includes(only) ? only : 'recorrido';
const OUT = fileURLToPath(new URL(`../.impeccable/capturas/${FOLDER}/`, import.meta.url));
const VIEWS = {
    360: { viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
    390: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
    1280: { viewport: { width: 1280, height: 800 } },
};
const PASSWORD = 'secreta1';
const DAY = 86400000;
const today = mexicoDay();
const daysFrom = (n) => mexicoDay(new Date(Date.now() + n * DAY));

const harness = await startHarness();
const { sql, asUser, addAccount, addPhoto } = harness;
let browser = null;
/** Pase lo que pase, no quedan servidores encendidos ni carpetas temporales. */
async function close(code) {
    await browser?.close();
    await harness.stop();
    process.exit(code);
}
process.once('uncaughtException', (error) => { console.error(error); close(1); });
process.once('SIGINT', () => close(1));
browser = await chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required'] });

/* ================= Datos ================= */

const email = (username) => `${username}@alumnos.matesleveling.invalid`;
const professor = await addAccount('profe@taller.invalid', PASSWORD);
await sql("insert into admins (id, display_name) values ($1, 'Profe')", professor);
const asProfessor = (text, ...params) => asUser(professor, text, ...params);

async function student(username, name, { gender = 'unspecified', limit = null, banned = false } = {}) {
    const id = await addAccount(email(username), PASSWORD, { banned });
    await sql(`insert into students (id, username, display_name, gender, daily_card_limit, deactivated_at)
        values ($1, $2, $3, $4, $5, case when $6 then now() end)`, id, username, name, gender, limit, banned);
    return id;
}
async function deck(path) {
    let parent = null;
    for (const name of path.split('::')) {
        const [found] = await sql('select id from decks where name = $1 and parent_id is not distinct from $2', name, parent);
        parent = found?.id ?? (await sql('insert into decks (name, parent_id) values ($1, $2) returning id', name, parent))[0].id;
    }
    return parent;
}
let serial = 0;
async function card(deckId, fields) {
    const id = uuid();
    await asProfessor('select save_card($1)', JSON.stringify(toPayload({ ...createTemplate(fields), id, deckId })));
    // un segundo de diferencia: las nuevas salen en el orden en que se crearon
    await sql('update cards set created_at = $2 where id = $1', id, new Date(Date.UTC(2026, 8, 1, 12, 0, ++serial)));
    return id;
}
const assignDeck = (who, deckId) => sql('insert into deck_assignments (student_id, deck_id) values ($1, $2)', who, deckId);
const assignCard = (who, cardId, access = 'included') => sql('insert into card_assignments (student_id, card_id, access) values ($1, $2, $3)', who, cardId, access);
const reward = (who, kind, amount, origin = 'class', note = null) => asProfessor('select grant_reward($1, $2, $3, $4, $5, $6)', uuid(), who, kind, amount, origin, note);
async function pack(who, startsOn, stamps, expiresOn = null) {
    const id = uuid();
    await sql('insert into class_packs (id, student_id, starts_on, expires_on) values ($1, $2, $3, $4)', id, who, startsOn, expiresOn);
    for (const [index, [day, note]] of stamps.entries()) {
        await sql('insert into class_stamps (pack_id, slot, attended_on, note) values ($1, $2, $3, $4)', id, index + 1, day, note ?? null);
    }
}
/** Estrellas de la app en semanas pasadas; «delivered» = ya están en la tarjetita. */
async function weeklyStars(who, count, delivered) {
    const monday = Date.parse(`${weekDays(today)[0]}T18:00:00Z`);
    for (let i = 0; i < count; i++) {
        const at = new Date(monday - (Math.floor(i / 2) + 1) * 7 * DAY + (i % 2 ? 4 : 2) * DAY);
        await sql('insert into weekly_star_awards (student_id, milestone, awarded_at, delivered_at) values ($1, $2, $3, $4)',
            who, i % 2 ? 'constancy' : 'habit', at, i < delivered ? new Date(+at + DAY) : null);
    }
}
/** Días de esta semana ya activos, con o sin Perfect. */
async function activeDays(who, days, perfects = 0) {
    for (const [index, day] of days.entries()) {
        await sql('insert into study_days (student_id, study_date) values ($1, $2)', who, day);
        if (index >= perfects) continue;
        const [{ id }] = await sql('insert into study_sessions (student_id, started_at, completed_at) values ($1, $2, $2) returning id', who, new Date(`${day}T18:00:00Z`));
        await sql('insert into perfect_awards (student_id, study_date, session_id) values ($1, $2, $3)', who, day, id);
    }
}
/** Las dos estrellas de esta semana, que se ganan con 4 días activos si 2 fueron Perfect. */
const bothStars = (who) => sql(`insert into weekly_star_awards (student_id, milestone, awarded_at)
    values ($1, 'habit', $2), ($1, 'constancy', $3)`, who, ...[2, 3].map((i) => new Date(`${weekDays(today)[i]}T18:00:00Z`)));
/** Un día de repaso ya hecho: la tarjeta queda en repaso con ese intervalo. */
const reviewed = (who, cardId, interval, dueOn, ease = 2.5) => sql(`insert into card_progress
    (student_id, card_id, status, repetitions, interval_days, ease_factor, due_on) values ($1, $2, 'review', 3, $3, $4, $5)`, who, cardId, interval, ease, dueOn);

const FRACTIONS = await deck('Fracciones::Suma y resta');
const ALGEBRA = await deck('Álgebra::Ecuaciones de primer grado');
const THEORY = await deck('Conceptos');
const BROKEN = await deck('Geometría::Perímetros');
/** Cada tarjeta empieza con una palabra distinta: así se sabe cuál está en pantalla. */
const ANSWERS = { Suma: '3/4', Producto: '12', Resta: '5', Potencia: '9', Raíz: '7', Doble: '16', Mitad: '21', Resuelve: '4' };
const cards = {
    sum: await card(FRACTIONS, { front: 'Suma y simplifica:\n$frac(1, 2) + frac(1, 4)$' }),
    product: await card(ALGEBRA, { front: 'Producto de dos enteros:\n$3*4$', answerMode: 'multiple_choice' }),
    minus: await card(FRACTIONS, { front: 'Resta con signos:\n$2 - (-3)$' }),
    power: await card(ALGEBRA, { front: 'Potencia de un negativo:\n$(-3)^2$' }),
    root: await card(ALGEBRA, { front: 'Raíz exacta:\n$sqrt(49)$' }),
    twice: await card(ALGEBRA, { front: 'Doble de ocho:\n$2*8$' }),
    half: await card(ALGEBRA, { front: 'Mitad de cuarenta y dos:\n$42/2$' }),
    equation: await card(ALGEBRA, { front: 'Resuelve la ecuación:\n$3x + 5 = 17$', backMode: 'manual', back: '$3x = 12$\n$x = 4$', answerValue: '4' }),
    prime: await card(THEORY, { type: 'static', backMode: 'manual', front: '¿Qué es un número primo?', back: 'Un entero mayor que 1 que solo se divide entre 1 y él mismo.' }),
    area: await card(THEORY, { type: 'static', backMode: 'manual', front: '¿Cómo se calcula el área de un triángulo?', back: 'Con $A = frac(b*h, 2)$: base por altura entre dos.' }),
    broken: await card(BROKEN, { front: 'Perímetro de un cuadrado de lado {{a}}:\n$4*{{a}}$', variables: [{ name: 'a', type: 'int', min: 3, max: 3, step: 1, excludeZero: false }], constraints: 'a > 5' }),
};

/* ================= Navegador ================= */

async function open(size, { reducedMotion = 'reduce', height, ...options } = {}) {
    const view = VIEWS[size];
    const context = await browser.newContext({ ...view, ...(height && { viewport: { ...view.viewport, height } }), reducedMotion, locale: 'es-MX', timezoneId: 'America/Mexico_City', ...options });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    page.problems = [];
    page.on('console', (message) => { if (message.type() === 'error') page.problems.push(message.text()); });
    page.on('pageerror', (error) => page.problems.push(error.message));
    return page;
}
async function signIn(page, username, password = PASSWORD) {
    await page.goto(`${BASE}/login.html`);
    await page.fill('#username', username);
    await page.fill('#password', password);
    await page.click('#login-submit');
}
const homeReady = (page) => page.waitForSelector('#home[aria-busy=false]');
async function home(username, size, options) {
    const page = await open(size, options);
    await signIn(page, username);
    await page.waitForURL(/index\.html/);
    await homeReady(page);
    return page;
}
async function study(username, size, query = '') {
    const page = await home(username, size);
    await page.goto(`${BASE}/study.html${query}`);
    await screen(page);
    return page;
}
async function admin(size, hash, height) {
    const page = await open(size, { height });
    page.on('dialog', (dialog) => dialog.accept());
    await page.goto(`${BASE}/admin.html#${hash}`);
    await page.fill('#gate-email', 'profe@taller.invalid');
    await page.fill('#gate-password', PASSWORD);
    await page.click('#gate-submit');
    await page.waitForSelector('#panel:not([hidden])');
    return page;
}

/* ---------- Estudio ---------- */

const visible = (page, selector) => page.locator(selector).isVisible();
/** Hasta que haya algo que hacer: una tarjeta, el resumen, un aviso… */
const screen = (page) => page.waitForFunction(() => ['#card', '#summary', '#empty', '#broken', '#retry']
    .some((id) => !document.querySelector(id).hidden) && document.querySelector('#loading').hidden);
const saved = (page) => page.waitForFunction(() => {
    const next = document.querySelector('#next');
    return !next.hidden && next.getAttribute('aria-disabled') !== 'true';
});
async function respond(page, right = true) {
    const word = (await page.locator('#question').textContent()).trim().split(/\s/)[0];
    if (await visible(page, '#self-box')) {
        await page.click('#reveal');
        await page.click(`[data-rate=${right ? 'good' : 'again'}]`);
        return page.waitForFunction(() => document.querySelector('#card').hidden || !document.querySelector('#reveal').hidden);
    }
    if (await visible(page, '#choice-form')) {
        const labels = await page.locator('#options input').evaluateAll((inputs) => inputs.map((input) => input.getAttribute('aria-label')));
        await page.locator('.option').nth(labels.findIndex((label) => (label === ANSWERS[word]) === right)).click();
        await page.click('#choice-check');
    } else {
        await page.fill('#answer', right ? ANSWERS[word] : '99');
        await page.click('.key-check');
    }
    return saved(page);
}
async function next(page) {
    await page.click('#next');
    await page.waitForFunction(() => document.querySelector('#feedback').hidden || document.querySelector('#dock').hidden);
    await screen(page);
}
/** Responde bien todo lo que quede y llega al resumen; con celebrating, sin cerrar el diálogo. */
async function finish(page, { celebrating = false } = {}) {
    while (await visible(page, '#card')) {
        const selfGraded = await visible(page, '#self-box');
        await respond(page);
        if (!selfGraded) await next(page);
        else await screen(page);
    }
    await page.waitForSelector('#summary:not([hidden])');
    if (celebrating) return;
    // lo que ganó se celebra encima del resumen, que es lo que aquí interesa
    if (await visible(page, 'dialog.celebration')) await dismiss(page);
}

/* ---------- Celebraciones ---------- */

const CELEBRATION = 'dialog.celebration[open]';
/** Cierra el diálogo y espera a que el servidor lo anote. */
async function dismiss(page, close = () => page.keyboard.press('Escape')) {
    const noted = page.waitForResponse((response) => response.url().includes('acknowledge_celebrations'));
    await close();
    await noted;
    if (await page.locator(CELEBRATION).count()) throw new Error('el diálogo no se cerró');
}
/** Pasa la tarjeta. Un cofre cerrado se abre primero: hace falta otro toque para seguir. */
async function pass(page) {
    const sealed = await page.locator('.celebration-next').innerText() === 'Abrir cofre';
    await page.click('.celebration-next');
    if (sealed) await page.waitForSelector('.celebration-step.is-found');
}
/** Pasa todas hasta quedar en la última, ya abierta si es un cofre. */
async function passAll(page) {
    while (await page.locator('.celebration-next').innerText() !== 'Listo') await pass(page);
}
const shownTitle = (page) => page.locator('#celebration-title').innerText().then((text) => text.replace(/\s+/g, ' '));

/* ---------- Panel ---------- */

async function openStudent(page, username) {
    await page.click(`#student-rows tr:has(.student-user:text-is("${username}"))`);
    await page.waitForFunction(() => {
        const detail = document.querySelector('#student-detail');
        return detail?.querySelector('.figures dd') && detail.querySelector('.assign-tree')
            && ![...detail.querySelectorAll('.auto-note')].some((note) => !note.hidden && note.textContent === 'Cargando…');
    });
}
/** Deja abierta solo esa sección del detalle. */
async function onlySection(page, key) {
    for (const toggle of await page.locator('#student-detail .section-toggle').all()) {
        const open = await toggle.getAttribute('aria-expanded') === 'true';
        const wanted = await toggle.getAttribute('aria-controls') === `student-${key}`;
        if (open !== wanted) await toggle.click();
    }
}

/* ================= Escenarios ================= */

/** { group, name, size, about, run() → página } */
const scenes = [];
const scene = (group, name, sizes, about, run) => {
    for (const size of [sizes].flat()) scenes.push({ group, name, size, about, run: () => run(size) });
};

// ---------- Entrada ----------
await student('baja', 'Raúl', { banned: true });
scene('login', 'inicial', [360, 390, 1280], 'Entrada del alumno, sin nada escrito.', async (size) => {
    const page = await open(size);
    await page.goto(`${BASE}/login.html`);
    return page;
});
const rejected = (name, who, about) => scene('login', name, 360, about, async (size) => {
    const page = await open(size);
    await signIn(page, who, name === 'contrasena-mal' ? 'otra-clave' : PASSWORD);
    await page.waitForFunction(() => /\S/.test(document.querySelector('[role=alert]')?.textContent ?? ''));
    // Auth rechaza con un 400, y el navegador siempre lo anota
    page.problems = page.problems.filter((text) => !text.includes('status of 400'));
    return page;
});
rejected('contrasena-mal', 'nadie', 'Usuario o contraseña incorrectos.');
rejected('cuenta-de-baja', 'baja', 'Cuenta dada de baja: dice con quién hablar.');
scene('login', 'profesor-como-alumno', 360, 'El profesor intenta entrar por la página del alumno: se le rechaza y no queda sesión.', async (size) => {
    const page = await open(size);
    // la app busca <usuario>@…; su cuenta real tiene otro correo, así que se le hace una sesión de profesor
    await page.route('**/auth/v1/token*', async (route) => {
        const response = await route.fetch({ postData: JSON.stringify({ email: 'profe@taller.invalid', password: PASSWORD }) });
        await route.fulfill({ response });
    });
    await signIn(page, 'profe');
    await page.waitForFunction(() => /\S/.test(document.querySelector('[role=alert]')?.textContent ?? ''));
    return page;
});

// ---------- Inicio ----------
const leo = await student('leo.nuevo', 'Leo', { gender: 'male' });
for (const deckId of [FRACTIONS, ALGEBRA, THEORY]) await assignDeck(leo, deckId);
scene('inicio', 'alumno-nuevo', [360, 390, 1280], 'Alumno nuevo: Novicio del Cero, 0 puntos y la sesión diaria pendiente.', (size) => home('leo.nuevo', size));

const week = weekDays(today);
const sofia = await student('sofia.astral', 'Sofía', { gender: 'female' });
await assignDeck(sofia, ALGEBRA);
await reward(sofia, 'points', 2900);
await reward(sofia, 'perfects', 5);
await activeDays(sofia, week.slice(0, 4), 3);
await weeklyStars(sofia, 5, 5);
await bothStars(sofia);
const valeria = await student('valeria.archimaga', 'Valeria', { gender: 'female' });
await assignDeck(valeria, ALGEBRA);
await reward(valeria, 'points', 4120);
await activeDays(valeria, week.slice(0, 4), 2);
await bothStars(valeria);
const photo = await drawPhoto();
await addPhoto(sofia, photo);
await addPhoto(valeria, photo);
/** El navegador cree que es viernes a mediodía: así se ve la semana casi llena en cualquier día. */
async function onFriday(username, size) {
    const page = await open(size);
    await page.clock.setFixedTime(new Date(`${week[4]}T12:00:00-06:00`));
    await signIn(page, username);
    await page.waitForURL(/index\.html/);
    await homeReady(page);
    await page.waitForFunction(() => document.querySelector('#avatar img')?.naturalWidth === 256);
    return page;
}
scene('inicio', 'sabia-astral', [360, 390, 1280], 'Alumna avanzada (Sabia Astral, en femenino) con foto, 4 de 5 días activos, las dos estrellas de la semana y Perfects de la app y de clase por separado. El navegador está puesto en viernes.', (size) => onFriday('sofia.astral', size));
scene('inicio', 'archimaga', 360, 'Rango máximo, Archimaga Matemática, con foto.', (size) => onFriday('valeria.archimaga', size));

const diego = await student('mateo.sigue', 'Mateo', { gender: 'male', limit: 2 });
await assignDeck(diego, ALGEBRA);
scene('inicio', 'diaria-terminada', 360, 'Terminó la sesión diaria y todavía quedan tarjetas extra: botón «Seguir estudiando».', async (size) => {
    const page = await study('mateo.sigue', size);
    if (await visible(page, '#card')) await finish(page);
    await page.goto(`${BASE}/index.html`);
    await homeReady(page);
    return page;
});
const ines = await student('ines.aldia', 'Inés', { gender: 'female' });
await assignCard(ines, cards.sum);
await reviewed(ines, cards.sum, 6, daysFrom(4));
scene('inicio', 'sin-pendientes', 360, 'No hay tarjetas pendientes hoy.', (size) => home('ines.aldia', size));
scene('inicio', 'perfil', [360, 1280], 'Diálogo de perfil: nombre, vista previa con el marco del rango, «Quitar foto» y «Cerrar sesión».', async (size) => {
    const page = await onFriday('sofia.astral', size);
    await page.click('#avatar');
    await page.waitForSelector('#profile-dialog[open]');
    return page;
});

// ---------- Estudio ----------
/** Alumno con esas tarjetas; cada captura usa el suyo, para que ninguna dependa de otra. */
async function learner(username, name, ids, options) {
    const id = await student(username, name, options);
    for (const cardId of ids) await assignCard(id, cardId);
    return id;
}
for (const size of [360, 390, 1280]) await learner(`teclado.${size}`, 'Ana', [cards.sum, cards.minus, cards.power]);
scene('estudio', 'teclado', [360, 390, 1280], 'Teclado matemático con la vista previa de lo escrito.', async (size) => {
    const page = await study(`teclado.${size}`, size);
    for (const key of ['(', '-', '3', ')', '/', '4']) await page.click(`[data-key="${key}"]`);
    return page;
});
await learner('avance', 'Ana', [cards.minus, cards.power, cards.root]);
scene('estudio', 'a-media-sesion', 360, 'A media sesión: la barra avanza con cada paso, y «Quedan» baja cuando una tarjeta termina por hoy.', async (size) => {
    const page = await study('avance', size);
    for (let i = 0; i < 4; i++) {
        await respond(page);
        await next(page);
    }
    const [done, goal] = await page.locator('#progress').evaluate((bar) => [bar.getAttribute('aria-valuenow'), bar.getAttribute('aria-valuemax')]);
    if (`${done}/${goal}` !== '4/6') throw new Error(`la barra va en ${done}/${goal}, no en 4/6`);
    return page;
});
await learner('casi.aviso', 'Beto', [cards.sum, cards.minus]);
scene('estudio', 'casi', 360, '«Casi»: el valor es correcto, falta simplificar. Se puede corregir sin ver la solución.', async (size) => {
    const page = await study('casi.aviso', size);
    await page.fill('#answer', '6/8');
    await page.click('.key-check');
    return page;
});
await learner('casi.corregido', 'Beto', [cards.sum, cards.minus]);
scene('estudio', 'casi-corregido', 360, '«Casi» corregido: +2, y como es nueva la verá otra vez para afianzarla.', async (size) => {
    const page = await study('casi.corregido', size);
    await page.fill('#answer', '6/8');
    await page.click('.key-check');
    await respond(page);
    return page;
});
await learner('fallo.doble', 'Caro', [cards.equation]);
scene('estudio', 'segundo-fallo', 360, 'Segundo fallo seguido de la misma tarjeta: solución con pasos, y la voz es un ánimo (session/retry).', async (size) => {
    const page = await study('fallo.doble', size);
    await respond(page, false);
    await next(page);
    await respond(page, false);
    const { last } = await page.evaluate(() => JSON.parse(localStorage.getItem('matesLeveling.audio')));
    if (!last['session/retry']) throw new Error('no sonó session/retry');
    return page;
});
await learner('opciones', 'Dani', [cards.product]);
scene('estudio', 'opciones', 360, 'Opción múltiple con una respuesta elegida.', async (size) => {
    const page = await study('opciones', size);
    await page.locator('.option').first().click();
    return page;
});
await learner('opciones.mal', 'Dani', [cards.product]);
scene('estudio', 'opciones-fallo', 360, 'Opción múltiple fallada: marca la correcta y la elegida.', async (size) => {
    const page = await study('opciones.mal', size);
    await respond(page, false);
    return page;
});
for (const size of [360, 390, 1280]) await learner(`botones.${size}`, 'Eva', [cards.prime]);
scene('estudio', 'cuatro-botones', [360, 390, 1280], 'Autoevaluación de una tarjeta nueva: los cuatro botones de Anki con su próximo intervalo.', async (size) => {
    const page = await study(`botones.${size}`, size);
    await page.click('#reveal');
    return page;
});
const fer = await learner('botones.repaso', 'Fer', [cards.area]);
await reviewed(fer, cards.area, 24, daysFrom(-60));
scene('estudio', 'cuatro-botones-atrasada', 360, 'La misma pantalla con un repaso que lleva 60 días de atraso: no caducó, y el atraso cuenta en «Bien» y «Fácil».', async (size) => {
    const page = await study('botones.repaso', size);
    await page.click('#reveal');
    return page;
});
await learner('remontada', 'Gabo', [cards.minus, cards.power, cards.root], { gender: 'male', limit: 1 });
scene('estudio', 'resumen-corregido', 360, 'Fin de la diaria con un fallo corregido (voz session/comeback) y «Seguir estudiando». Con tope de 1 tarjeta, para que sea el único resultado.', async (size) => {
    const page = await study('remontada', size);
    await respond(page, false);
    await next(page);
    await finish(page);
    const { last } = await page.evaluate(() => JSON.parse(localStorage.getItem('matesLeveling.audio')));
    if (!last['session/comeback']) throw new Error('no sonó session/comeback');
    return page;
});
const hana = await learner('perfecta', 'Hana', [cards.minus, cards.power, cards.root], { gender: 'female' });
await reward(hana, 'points', 95);
await activeDays(hana, week.slice(0, 5).filter((day) => day !== today).slice(0, 2));
scene('estudio', 'resumen-perfect', 360, 'Fin de la diaria perfecta: subida de rango en femenino, estrella semanal y Perfect.', async (size) => {
    const page = await study('perfecta', size);
    await finish(page);
    return page;
});
await learner('extendida', 'Iván', [cards.minus, cards.power], { gender: 'male', limit: 1 });
scene('estudio', 'resumen-extendida', 360, 'Fin de la sesión extra: sin mencionar Perfect aunque no hubo fallos.', async (size) => {
    const page = await study('extendida', size);
    await finish(page);
    await page.goto(`${BASE}/study.html?mode=extended`);
    await screen(page);
    await finish(page);
    if (await visible(page, '#reward-perfect')) throw new Error('la extendida menciona Perfect');
    return page;
});
await learner('rota', 'Julia', [cards.broken, cards.minus]);
scene('estudio', 'tarjeta-rota', 360, 'Una tarjeta que no se puede abrir: se avisa con su mazo y su texto, no se omite en silencio.', async (size) => {
    const page = await study('rota', size);
    // las nuevas salen por fecha de creación: primero la resta
    if (await visible(page, '#card')) {
        await respond(page);
        await next(page);
    }
    await page.waitForSelector('#broken:not([hidden])');
    return page;
});
await learner('sin.red', 'Kike', [cards.minus]);
scene('estudio', 'sin-conexion', 360, 'Se cortó internet al responder: la respuesta queda por enviar y «Reintentar» la repite sin duplicarla.', async (size) => {
    const page = await study('sin.red', size);
    await page.context().setOffline(true);
    await page.fill('#answer', '5');
    await page.click('.key-check');
    await page.waitForSelector('#retry:not([hidden])');
    page.problems = page.problems.filter((text) => !text.includes('ERR_INTERNET_DISCONNECTED'));
    return page;
});

// ---------- Mis tarjetas ----------
const lalo = await student('pocas.estrellas', 'Lalo');
await weeklyStars(lalo, 5, 3);
await reward(lalo, 'stars', 3);
await pack(lalo, daysFrom(-12), [[daysFrom(-12)], [daysFrom(-9), 'Repasamos fracciones'], [daysFrom(-5)]]);
const cardsPage = async (username, size) => {
    const page = await home(username, size);
    await page.goto(`${BASE}/cards.html`);
    await page.waitForSelector('#cards[aria-busy=false]');
    return page;
};
scene('mis-tarjetas', 'por-entregar', 360, 'Menos de 10 estrellas, dos de ellas por entregar en clase.', (size) => cardsPage('pocas.estrellas', size));
const mia = await student('lista.canjear', 'Mía', { gender: 'female' });
await reward(mia, 'stars', 43);
for (const prize of ['Audífonos', 'Juego de geometría']) await asProfessor('select redeem_prize($1, $2, $3, 10)', uuid(), mia, prize);
await pack(mia, daysFrom(-100), Array.from({ length: 8 }, (_, i) => [daysFrom(-100 + i * 4)]));
await pack(mia, daysFrom(-55), [[daysFrom(-55)], [daysFrom(-50)], [daysFrom(-40)], [daysFrom(-33)], [daysFrom(-30)]]);
await pack(mia, daysFrom(-10), [[daysFrom(-10), 'Primera clase del paquete'], [daysFrom(-8)], [daysFrom(-3), 'Ecuaciones: muy bien'], [daysFrom(-1)]]);
scene('mis-tarjetas', 'lista-para-canjear', [360, 390, 1280], '25 estrellas disponibles e historial de canjes; paquete activo con sellos, fechas y notas, y uno agotado y otro vencido en el historial.', (size) => cardsPage('lista.canjear', size));
await student('sin.paquetes', 'Nico');
scene('mis-tarjetas', 'vacio', 360, 'Sin estrellas ni paquetes todavía.', (size) => cardsPage('sin.paquetes', size));

// ---------- Panel ----------
for (const { deck: path, ...example } of examples()) await card(await deck(path), example);
await sql('update cards set archived_at = now() where id = $1', cards.half);
await assignDeck(mia, FRACTIONS);
await assignDeck(mia, ALGEBRA);
await assignCard(mia, cards.equation, 'excluded');
await weeklyStars(mia, 3, 2);
await reward(mia, 'perfects', 2, 'class', 'Participó en el pizarrón');
await reward(mia, 'points', 640);

scene('panel', 'acceso', [1280, 390], 'Acceso del profesor.', async (size) => {
    const page = await open(size);
    await page.goto(`${BASE}/admin.html`);
    await page.waitForSelector('#gate-form:not([hidden])');
    return page;
});
scene('panel', 'acceso-alumno', 1280, 'Un alumno intenta entrar al panel: rechazo y «Cerrar sesión».', async (size) => {
    const page = await open(size);
    await page.goto(`${BASE}/admin.html`);
    await page.fill('#gate-email', email('leo.nuevo'));
    await page.fill('#gate-password', PASSWORD);
    await page.click('#gate-submit');
    await page.waitForSelector('#gate-signout:not([hidden])');
    return page;
});
scene('panel', 'mazos', 1280, 'Mazos con sub-mazos (Padre::Hijo) y los ejemplos cargados.', async (size) => {
    const page = await admin(size, 'mazos');
    await page.waitForSelector('#deck-rows tr');
    return page;
});
scene('panel', 'agregar', 1280, 'Editor de una tarjeta dinámica con variables, vista previa y verificación.', async (size) => {
    const page = await admin(size, 'agregar', 1000);
    const editor = '#add-editor ';
    await page.fill(`${editor}[data-el=front]`, '');
    // «+ Random» declara cada variable; después se escribe el anverso que las usa
    for (let i = 0; i < 3; i++) await page.click(`${editor}[data-el=addVariable]`);
    await page.fill(`${editor}[data-el=front]`, 'Calcula y simplifica:\n$frac({{a}}, {{b}}) * frac({{c}}, 4)$');
    await page.waitForSelector(`${editor}[data-el=previewFront] .katex`);
    await page.waitForTimeout(700);
    return page;
});
scene('panel', 'explorar', 1280, 'Explorar: tarjetas activas y una abierta en el editor.', async (size) => {
    const page = await admin(size, 'explorar', 900);
    await page.click('#card-rows tr:has-text("Suma y simplifica")');
    await page.waitForSelector('#edit-pane:not([hidden]) .katex');
    return page;
});
scene('panel', 'explorar-archivadas', 1280, 'Explorar con el filtro «Archivadas»: la tarjeta archivada.', async (size) => {
    const page = await admin(size, 'explorar');
    await page.selectOption('#state-filter', 'archived');
    await page.waitForSelector('#card-rows tr:has-text("Mitad")');
    return page;
});
scene('panel', 'alumnos', 1280, 'Lista de alumnos, con activos y dados de baja.', async (size) => {
    const page = await admin(size, 'alumnos');
    await page.selectOption('#student-state', 'all');
    await page.waitForSelector('#student-rows tr:has-text("baja")');
    return page;
});
const detail = (key, height, about, sizes = 1280) => scene('panel', `alumno-${key}`, sizes, about, async (size) => {
    const page = await admin(size, 'alumnos', size === 390 ? height + 400 : height);
    await openStudent(page, 'lista.canjear');
    await onlySection(page, key);
    return page;
});
detail('profile', 900, 'Detalle del alumno, sección Cuenta.');
detail('assignments', 1000, 'Asignaciones: mazos incluidos y una tarjeta excluida porque faltó a esa clase.');
detail('rewards', 1500, 'Premios y tarjetita: Perfects de clase aparte de los de la app, una estrella por entregar y canjes.', [1280, 390]);
detail('packs', 1500, 'Paquetes de 8 clases con sus sellos.', [1280, 390]);
const settings = async (size, height) => {
    const page = await admin(size, 'ajustes', height);
    await page.waitForSelector('#settings-body:not([hidden])');
    return page;
};
scene('panel', 'ajustes', 1280, 'Ajustes completos: general, puntajes 3/2/1/1, repetición espaciada (Anki) y clase cancelada. «Vista alumno» y «Cerrar sesión» solo aparecen arriba.', (size) => settings(size, 1560));
scene('panel', 'ajustes-movil', 390, 'Ajustes en el teléfono: «Vista alumno» y «Cerrar sesión» solo aparecen al final.', (size) => settings(size, 2200));
scene('panel', 'ajustes-error', 1280, 'Unos pasos mal escritos: dice cómo se escriben y no guarda.', async (size) => {
    const page = await settings(size, 1420);
    await page.fill('#srs-learning_steps', '10 minutos');
    await page.click('#srs-form [type=submit]');
    await page.waitForFunction(() => document.querySelector('#srs-status').textContent);
    return page;
});
scene('panel', 'recorrer-paquetes', 1280, 'Confirmación de «Clase cancelada»: a cuántos paquetes alcanza y que no se puede deshacer.', async (size) => {
    const page = await settings(size, 900);
    await page.fill('#extend-reason', 'Puente');
    await page.click('#extend-form [type=submit]');
    await page.waitForSelector('#confirm[open]');
    return page;
});

// ---------- Recorrido de audios ----------
const tour = async (size) => {
    const page = await open(size);
    await page.goto(`${BASE}/dev/audio-tour.html`);
    await page.waitForSelector('html[data-ready]');
    return page;
};
scene('audios', 'vista-general', [1280, 390], 'Herramienta local de audios: secuencias y los 31 audios con su duración.', tour);
scene('audios', 'secuencias-correctas', 1280, 'Las diez secuencias reproducidas: cada una dice qué sonó y si coincide.', async (size) => {
    const page = await tour(size);
    const items = await page.locator('#sequences li').all();
    for (const item of items) {
        await item.locator('button').click();
        await item.locator('.is-ok, .is-bad').waitFor({ timeout: 20000 });
    }
    if (await page.locator('.is-bad').count()) throw new Error('una secuencia no coincide');
    return page;
});

// ---------- Logros ----------
const unlock = async (who, keys) => {
    for (const [index, key] of keys.entries()) {
        await sql('insert into student_achievements (student_id, achievement_key, unlocked_at) values ($1, $2, $3) on conflict do nothing',
            who, key, new Date(Date.now() - (keys.length - index) * 2 * DAY));
    }
};
const SOME = ['mente_del_alba', 'mas_alla_del_margen', 'pluma_del_maestro', 'cosecha_de_estrellas', 'fenix_del_abaco', 'nudo_desatado', 'llama_perenne', 'pentasello'];
const coleccion = await student('coleccion', 'Olivia', { gender: 'female' });
await assignDeck(coleccion, ALGEBRA);
await unlock(coleccion, SOME);
const todos = await student('todos.sellos', 'Pablo', { gender: 'male' });
await unlock(todos, (await sql('select key from achievements order by sort_order desc')).map((row) => row.key));
const secreto = await student('con.secreto', 'Quique');
await unlock(secreto, ['pentasello', 'alquimista_mixto']);
await student('sin.sellos', 'Rita');

const album = async (username, size) => {
    const page = await home(username, size);
    await page.click('.site-nav a[href$="achievements.html"]');
    await page.waitForSelector('#album[aria-busy=false]');
    return page;
};
const expectText = async (page, selector, expected) => {
    const found = (await page.locator(selector).first().innerText()).replace(/\s+/g, ' ').trim();
    if (found !== expected) throw new Error(`${selector} dice «${found}», no «${expected}»`);
};
scene('logros', 'album', [360, 390, 1280], 'Álbum con 8 de 32: obtenidos con su color y fecha, pendientes apagados y el secreto como «??? · Logro secreto».', async (size) => {
    const page = await album('coleccion', size);
    await expectText(page, '.album-count', '8 de 32 desbloqueados');
    const text = await page.locator('#album').innerText();
    if (!text.includes('??? · Logro secreto') || text.includes('Alquimista')) throw new Error('el secreto no está enmascarado');
    const nav = await page.locator('.site-nav a').evaluateAll((links) => links.map((link) => link.getClientRects()[0].height));
    if (new Set(nav).size !== 1 || nav[0] > 52) throw new Error(`las pestañas se envuelven: ${nav}`);
    return page;
});
scene('logros', 'album-completo', [360, 1280], 'Los 32 obtenidos, secreto incluido: se ven todos los emblemas y las cuatro formas de sello.', async (size) => {
    const page = await album('todos.sellos', size);
    await expectText(page, '.album-count', '32 de 32 desbloqueados');
    return page;
});
scene('logros', 'album-pendientes', 360, 'Filtro «Pendientes».', async (size) => {
    const page = await album('coleccion', size);
    await page.click('[data-filter=locked]');
    if (await page.locator('.badge').count() !== 24) throw new Error('no hay 24 pendientes');
    await expectText(page, '#album-status', '24 logros');
    return page;
});
scene('logros', 'album-secreto', 360, 'Con el secreto ya descubierto, filtro «Obtenidos»: aparece con su nombre y su condición.', async (size) => {
    const page = await album('con.secreto', size);
    await page.click('[data-filter=unlocked]');
    if (!(await page.locator('#album').innerText()).includes('Alquimista mixto')) throw new Error('no se reveló el secreto');
    return page;
});
scene('logros', 'album-vacio', [360, 1280], 'Sin ningún logro todavía: invitación a estudiar y los 32 como pendientes.', (size) => album('sin.sellos', size));
scene('logros', 'album-vacio-obtenidos', 360, 'Sin logros, filtro «Obtenidos».', async (size) => {
    const page = await album('sin.sellos', size);
    await page.click('[data-filter=unlocked]');
    await expectText(page, '#album-none', 'Aún no hay ninguno obtenido.');
    return page;
});
scene('logros', 'inicio', [360, 390, 1280], 'Inicio con la franja «Últimos logros»: los tres más recientes y el enlace al álbum.', async (size) => {
    const page = await home('coleccion', size);
    await expectText(page, '#latest-all', 'Ver todos (8 / 32)');
    await expectText(page, '#latest-list li', 'Pentasello');
    return page;
});
scene('logros', 'inicio-sin-logros', 360, 'La franja cuando todavía no hay ninguno.', (size) => home('sin.sellos', size));

/** Anota qué voces suenan en la página, con la hora de inicio y fin de cada una. */
const listen = (page) => page.evaluate(async () => {
    const { voiceEvents } = await import('/assets/js/audio.js');
    window.heard = [];
    for (const type of ['start', 'end']) {
        voiceEvents.addEventListener(type, ({ detail }) => window.heard.push([type, detail, performance.now()]));
    }
});
/** Pasa las tarjetas dejando terminar cada voz: nada se solapa, y el logro va al final. */
async function chain(page) {
    for (;;) {
        // sin voces nuevas durante la pausa entre dos encadenadas, ya acabó la de esta tarjeta
        await page.waitForFunction(() => {
            const last = window.heard.at(-1);
            return last && last[0] === 'end' && performance.now() - last[2] > 500;
        }, null, { timeout: 30000 });
        if (await page.locator('.celebration-next').innerText() === 'Listo') break;
        await pass(page);
    }
    await dismiss(page, () => page.click('.celebration-next'));
    const heard = await page.evaluate(() => window.heard);
    const from = heard.findLastIndex(([type, clip]) => type === 'start' && clip.startsWith('session/'));
    const tail = heard.slice(from);
    tail.forEach(([type], i) => {
        if (type !== (i % 2 ? 'end' : 'start')) throw new Error(`voces solapadas: ${JSON.stringify(tail)}`);
    });
    const played = tail.filter(([type]) => type === 'start').map(([, clip]) => clip.slice(0, clip.lastIndexOf('/')));
    if (played.at(-1) !== 'milestone/achievement') throw new Error(`el logro no suena al final: ${played}`);
    if (played.filter((clip) => clip.startsWith('session/')).length !== 1) throw new Error(`el resultado se repite: ${played}`);
    console.log(`    voces: ${played.join(' → ')}`);
}

const FIVE = [cards.sum, cards.minus, cards.power, cards.root, cards.twice];
/** Termina la diaria de cinco tarjetas sin fallos: Perfect, estrella, subida de rango y dos o tres logros. */
async function endSession(username, size, { muted = false, reducedMotion } = {}) {
    const page = await open(size, { reducedMotion });
    await signIn(page, username);
    await page.waitForURL(/index\.html/);
    await homeReady(page);
    await page.goto(`${BASE}/study.html`);
    await screen(page);
    await listen(page);
    if (muted) await page.click('#mute');
    await finish(page, { celebrating: true });
    await page.waitForSelector('#unlocked:not([hidden])');
    await page.waitForSelector(CELEBRATION);
    const text = await page.locator('#unlocked').innerText();
    for (const title of ['Pentasello', 'Folio intacto']) if (!text.includes(title)) throw new Error(`falta ${title}: ${text}`);
    return page;
}
const fresh = async (username) => {
    const id = await learner(username, 'Sara', FIVE, { gender: 'female', limit: 5 });
    await reward(id, 'points', 95);
    await activeDays(id, week.slice(0, 5).filter((day) => day !== today).slice(0, 2));
};
for (const size of [360, 390, 1280]) await fresh(`celebra.${size}`);
scene('logros', 'estudio-celebracion', [360, 390, 1280], 'Resumen con logros nuevos, subida de rango y estrella; «logro» suena al final, después de las demás voces y sin solaparse.', async (size) => {
    const page = await endSession(`celebra.${size}`, size);
    await chain(page);
    return page;
});
await fresh('celebra.movimiento');
scene('logros', 'estudio-celebracion-animada', 390, 'La misma celebración con movimiento permitido, ya asentada: los sellos quedan en su sitio.', async (size) => {
    const page = await endSession('celebra.movimiento', size, { reducedMotion: 'no-preference' });
    await dismiss(page);
    const names = await page.locator('#unlocked .emblem').first().evaluate((node) => getComputedStyle(node).animationName);
    if (names !== 'stamp') throw new Error(`animación: ${names}`);
    await page.waitForTimeout(1500);
    return page;
});
await fresh('celebra.silencio');
scene('logros', 'estudio-silencio', 360, 'Con el silencio puesto (aria-pressed): la celebración se ve y no suena nada.', async (size) => {
    const page = await endSession('celebra.silencio', size, { muted: true });
    await passAll(page);
    await dismiss(page, () => page.click('.celebration-next'));
    await page.waitForTimeout(600);
    const heard = await page.evaluate(() => window.heard.filter(([type]) => type === 'start').map(([, clip]) => clip));
    if (heard.length) throw new Error(`sonó estando en silencio: ${heard}`);
    if (await page.locator('#mute').getAttribute('aria-pressed') !== 'true') throw new Error('el botón no quedó marcado');
    return page;
});
await learner('sello.extra', 'Toño', [cards.minus, cards.power], { gender: 'male', limit: 1 });
scene('logros', 'estudio-extendida', 360, 'La sesión extra también celebra: «Más allá del margen».', async (size) => {
    const page = await study('sello.extra', size);
    await finish(page);
    await page.goto(`${BASE}/study.html?mode=extended`);
    await screen(page);
    await listen(page);
    await finish(page, { celebrating: true });
    await page.waitForSelector('#unlocked:not([hidden])');
    if (!(await page.locator('#unlocked').innerText()).includes('Más allá del margen')) throw new Error('falta el logro de la extra');
    await chain(page);
    return page;
});
scene('logros', 'recorrido-audios', 1280, 'Las dos secuencias de logros del recorrido de audios, reproducidas y correctas.', async (size) => {
    const page = await tour(size);
    for (const name of ['Acierto y logro nuevo', 'dos logros']) {
        const item = page.locator('#sequences li', { hasText: name });
        await item.locator('button').click();
        await item.locator('.is-ok, .is-bad').waitFor({ timeout: 30000 });
        if (!await item.locator('.is-ok').count()) throw new Error(`no coincide: ${name}`);
    }
    return page;
});

const openBadges = async (username, size, height) => {
    const page = await admin(size, 'alumnos', height);
    await openStudent(page, username);
    const toggle = page.locator('[aria-controls=student-achievements]');
    if (await toggle.getAttribute('aria-expanded') !== 'false') throw new Error('la sección no empieza cerrada');
    await onlySection(page, 'achievements');
    return page;
};
scene('logros', 'panel', [1280, 390, 360], 'Panel: sección «Logros (8 / 32)» del alumno, del más reciente al más antiguo.', async (size) => {
    const page = await openBadges('coleccion', size, size === 1280 ? 1000 : 1400);
    await expectText(page, '[aria-controls=student-achievements]', 'Logros (8 / 32)');
    await expectText(page, '#student-achievements .badge-name strong', 'Pentasello');
    return page;
});
const uriel = await student('premiado', 'Uriel', { gender: 'male' });
await assignDeck(uriel, ALGEBRA);
scene('logros', 'panel-al-instante', 1280, 'El profesor otorga un Perfect de clase y el logro «Pluma del maestro» aparece sin recargar.', async (size) => {
    const page = await openBadges('premiado', size, 1000);
    await expectText(page, '[aria-controls=student-achievements]', 'Logros (0 / 32)');
    await onlySection(page, 'rewards');
    await page.locator('#student-rewards form select').first().selectOption('perfects');
    await page.locator('#student-rewards button[type=submit]', { hasText: 'Otorgar' }).click();
    await page.waitForFunction(() => document.querySelector('[aria-controls=student-achievements]').textContent === 'Logros (1 / 32)');
    await onlySection(page, 'achievements');
    return page;
});

// ---------- Celebraciones ----------
/** Quienes conservan sus novedades; a los demás se les dan por vistas al terminar de preparar los datos. */
const withNews = new Set();
const RPC = 'get_pending_celebrations';
const pendingOf = (id) => asUser(id, `select * from ${RPC}()`);
/** Un premio de cada tipo: dos de puntos, Perfect y estrella de los dos orígenes, rango y un logro. */
async function gifted(username, name, gender) {
    const id = await student(username, name, { gender });
    withNews.add(id);
    await assignDeck(id, ALGEBRA);
    await reward(id, 'points', 2290, 'adjustment', 'Saldo inicial');
    await sql("update students set celebrated_rank_id = (select id from ranks where theme_key = 'arcane') where id = $1", id);
    await reward(id, 'points', 5, 'class', 'nota privada');
    await reward(id, 'points', 10, 'class', 'otra nota privada');
    await reward(id, 'perfects', 1);
    await activeDays(id, week.slice(0, 1), 1);
    await sql("insert into weekly_star_awards (student_id, milestone, awarded_at) values ($1, 'habit', $2)", id, new Date(`${week[0]}T18:00:00Z`));
    await sql("insert into student_achievements (student_id, achievement_key) values ($1, 'nudo_desatado')", id);
    return id;
}
const ORDER = ['pts en clase', 'Perfect en la app', 'Perfect de clase', '¡Ganaste una estrella!', '¡Subiste de rango!', '¡Nuevo logro!', '¡Nuevo logro!'];
/** Abre el aviso y avanza hasta esa tarjeta (desde 1). */
async function openNews(page, card = 1) {
    await page.click('#news-open');
    await page.waitForSelector(CELEBRATION);
    for (let i = 1; i < card; i++) await page.click('.celebration-next');
}
/** Vuelve a cargar el inicio y comprueba que ya no avisa. */
async function noNews(page) {
    await page.goto(`${BASE}/index.html`);
    await homeReady(page);
    if (await visible(page, '#news')) throw new Error(`el aviso sigue: ${await page.locator('#news').innerText()}`);
}
const fail = (message) => { throw new Error(message); };

await gifted('novedades', 'Sofía', 'female');
scene('celebraciones', 'aviso', [360, 390, 1280], 'Inicio con el aviso «Tienes novedades en tu Grimorio»: resumen y botón «Abrir». Nada se abre ni suena solo.', async (size) => {
    const page = await home('novedades', size);
    await expectText(page, '#news-digest', '+15 pts, 2 Perfects, 1 estrella, nuevo rango y 2 logros.');
    if (await page.locator(CELEBRATION).count()) fail('el diálogo se abrió solo');
    return page;
});
const STEPS = [
    ['puntos', 'Puntos de clase: dos premios juntos, con sus fechas y cuántos fueron.'],
    ['perfect-app', 'Perfect en la app: sello de tinta.'],
    ['perfect-clase', 'Perfect de clase: sello de lacre.'],
    ['estrella-semanal', 'Estrella semanal, de la app.'],
    ['rango-femenino', 'Subida de rango en femenino: Sabia Astral.'],
    ['logro-comun', 'Logro común: Pluma del maestro.'],
    ['logro-epico', 'Logro épico, la última tarjeta: marco, dibujo y rareza.'],
];
for (const [index, [name, about]] of STEPS.entries()) {
    scene('celebraciones', name, [360, 390, 1280], about, async (size) => {
        const page = await home('novedades', size, { reducedMotion: 'no-preference' });
        // la captura es la tarjeta ya asentada
        await openNews(page, index + 1);
        const title = await shownTitle(page);
        if (!title.includes(ORDER[index])) fail(`en la tarjeta ${index + 1} dice «${title}»`);
        await expectText(page, '.celebration-count', `${index + 1} / 7 Novedad ${index + 1} de 7`);
        const focused = await page.evaluate(() => document.activeElement.textContent);
        if (focused !== (index === 6 ? 'Listo' : 'Siguiente')) fail(`el foco está en «${focused}»`);
        if (name === 'logro-epico') await expectText(page, '.celebration-name', 'Nudo desatado');
        await page.waitForTimeout(2200);
        return page;
    });
}
scene('celebraciones', 'movimiento-reducido', [360, 390], 'La subida de rango con prefers-reduced-motion: sin giros, ondas ni chispas, solo un fundido.', async (size) => {
    const page = await home('novedades', size, { reducedMotion: 'reduce' });
    await openNews(page, 5);
    const names = await page.evaluate(() => document.getAnimations().map((animation) => animation.animationName));
    if (names.some((name) => name !== 'celebration-fade')) fail(`se mueve: ${names}`);
    return page;
});
scene('celebraciones', 'silencio', 360, 'Con el silencio puesto desde el diálogo (aria-pressed): las tarjetas pasan sin sonar.', async (size) => {
    const page = await home('novedades', size);
    await listen(page);
    await openNews(page);
    await page.click('.celebration-mute');
    const before = await page.evaluate(() => window.heard.filter(([type]) => type === 'start').length);
    for (let i = 0; i < 4; i++) await page.click('.celebration-next');
    const after = await page.evaluate(() => window.heard.filter(([type]) => type === 'start').length);
    if (after !== before || await page.locator('.celebration-mute').getAttribute('aria-pressed') !== 'true') fail('sonó en silencio');
    return page;
});
const novato = await gifted('novedades.el', 'Mateo', 'male');
await sql("insert into student_achievements (student_id, achievement_key, unlocked_at) values ($1, 'llama_perenne', now() - interval '1 day')", novato);
await reward(novato, 'stars', 2);
scene('celebraciones', 'rango-masculino', [360, 1280], 'La misma subida en masculino: Sabio Astral.', async (size) => {
    const page = await home('novedades.el', size);
    await openNews(page, 6);
    await expectText(page, '.celebration-name', 'Sabio Astral');
    return page;
});
scene('celebraciones', 'estrella-clase', 360, 'Dos estrellas otorgadas en clase.', async (size) => {
    const page = await home('novedades.el', size);
    await openNews(page, 5);
    await expectText(page, '.celebration-tag', 'Otorgadas en clase');
    return page;
});
scene('celebraciones', 'logro-legendario', [360, 390], 'Logro legendario.', async (size) => {
    const page = await home('novedades.el', size);
    await openNews(page, 7);
    await expectText(page, '.celebration-tag', 'Legendario');
    return page;
});
const montones = await student('novedades.muchas', 'Olga', { gender: 'female' });
withNews.add(montones);
await unlock(montones, SOME);
scene('celebraciones', 'muchos-logros', [360, 1280], 'Ocho logros a la vez: una sola tarjeta con la lista, que se desplaza también con teclado.', async (size) => {
    const page = await home('novedades.muchas', size);
    await openNews(page);
    await expectText(page, '#celebration-title', '¡8 logros nuevos!');
    if (await page.locator('.celebration-step').getAttribute('tabindex') !== '0') fail('la lista no recibe el foco');
    return page;
});

const completa = await gifted('secuencia', 'Vera', 'female');
scene('celebraciones', 'secuencia-completa', 360, 'Después de la secuencia completa: sin aviso, también al recargar. Un premio que el profe dio con el diálogo abierto sí vuelve a avisar.', async (size) => {
    const page = await home('secuencia', size, { reducedMotion: 'no-preference' });
    await listen(page);
    await openNews(page);
    const titles = [];
    for (;;) {
        titles.push(await shownTitle(page));
        await page.waitForFunction(() => window.heard.at(-1)?.[0] === 'end', null, { timeout: 15000 });
        if (await page.locator('.celebration-next').innerText() === 'Listo') break;
        await page.click('.celebration-next');
    }
    if (titles.length !== ORDER.length || titles.some((title, i) => !title.includes(ORDER[i]))) fail(`orden: ${titles}`);
    const heard = await page.evaluate(() => window.heard);
    if (heard.some(([type], i) => type !== (i % 2 ? 'end' : 'start'))) fail(`voces solapadas: ${JSON.stringify(heard)}`);
    const played = heard.filter(([type]) => type === 'start').map(([, clip]) => clip);
    console.log(`    voces: ${played.join(' → ')}`);
    if (played.length !== ORDER.length || played[0] !== 'synth/chime' || played.at(-1) !== 'milestone/achievement/logro') fail(`voces: ${played}`);
    await reward(completa, 'points', 3);
    const before = Number(await page.locator('#points-amount').innerText());
    await dismiss(page, () => page.click('.celebration-next'));
    await page.waitForFunction((points) => Number(document.querySelector('#points-amount').textContent) === points + 3, before);
    await expectText(page, '#news-digest', '+3 pts.');
    await openNews(page);
    await dismiss(page, () => page.click('.celebration-next'));
    if (await page.evaluate(() => document.activeElement.id) !== 'greeting') fail('el foco no vuelve al inicio');
    await noNews(page);
    if ((await pendingOf(completa)).length) fail('quedó algo pendiente');
    return page;
});
await gifted('saltar', 'Wendy', 'female');
scene('celebraciones', 'saltar', 390, '«Saltar» en la primera tarjeta da todo por visto: el aviso no vuelve.', async (size) => {
    const page = await home('saltar', size);
    await openNews(page);
    await dismiss(page, () => page.click('.celebration-skip'));
    await noNews(page);
    return page;
});
await gifted('escape', 'Ximena', 'female');
scene('celebraciones', 'escape', 1280, 'Escape hace lo mismo que «Saltar». El tabulador no sale del diálogo.', async (size) => {
    const page = await home('escape', size);
    await openNews(page);
    const stops = [];
    for (let i = 0; i < 4; i++) {
        await page.keyboard.press('Tab');
        stops.push(await page.evaluate(() => document.activeElement.className.split(' ').at(-1)));
    }
    if (stops.join() !== 'celebration-skip,celebration-mute,celebration-next,celebration-skip') fail(`tabulador: ${stops}`);
    await page.keyboard.press('Shift+Tab');
    if (!await page.evaluate(() => document.activeElement.matches('.celebration-next'))) fail('Mayús+Tab sale del diálogo');
    await dismiss(page);
    await noNews(page);
    return page;
});
await gifted('sin.anotar', 'Yago', 'male');
scene('celebraciones', 'sin-conexion', 360, 'Sin internet al cerrar: el aviso se oculta, y como no se pudo anotar, vuelve al recargar. Nada se pierde.', async (size) => {
    const page = await home('sin.anotar', size);
    await openNews(page);
    await page.route('**/rpc/acknowledge_celebrations', (route) => route.abort());
    await page.keyboard.press('Escape');
    await page.waitForSelector('#news', { state: 'hidden' });
    await page.unroute('**/rpc/acknowledge_celebrations');
    await page.goto(`${BASE}/index.html`);
    await homeReady(page);
    if (!await visible(page, '#news')) fail('se perdieron las novedades');
    page.problems = page.problems.filter((text) => !text.includes('ERR_FAILED'));
    return page;
});

/** Tarjetas y días para que la sesión dé Perfect, estrella, rango y logros, más un premio de clase sin ver. */
async function ready(username) {
    await fresh(username);
    const [{ id }] = await sql('select id from students where username = $1', username);
    await asUser(id, `select acknowledge_celebrations(array(select unnest(refs) from ${RPC}()))`);
    await reward(id, 'perfects', 2);
    withNews.add(id);
}
for (const size of [360, 390, 1280]) await ready(`estudia.${size}`);
scene('celebraciones', 'estudio', [360, 390, 1280], 'Al terminar la sesión, el mismo diálogo encima del resumen. Solo lo ganado en ella: lo de clase espera al inicio.', async (size) => {
    const page = await endSession(`estudia.${size}`, size);
    if (await shownTitle(page) !== 'Perfect en la app') fail(await shownTitle(page));
    return page;
});
await ready('estudia.vuelve');
scene('celebraciones', 'estudio-sin-repetir', 360, 'Tras celebrarlo en el estudio, el inicio solo avisa de lo que dio el profe.', async (size) => {
    const page = await endSession('estudia.vuelve', size);
    await passAll(page);
    // sin esperar a que se anote: salir tiene que aguardar por su cuenta
    await page.click('.celebration-next');
    await page.click('#summary-home');
    await page.waitForURL(/index\.html/);
    await homeReady(page);
    await expectText(page, '#news-digest', '2 Perfects y 1 logro.');
    return page;
});
await ready('estudia.cierra');
scene('celebraciones', 'estudio-pestana-cerrada', 360, 'Cerró la pestaña con el diálogo abierto: el inicio avisa de todo lo que no alcanzó a ver.', async (size) => {
    const page = await endSession('estudia.cierra', size);
    await page.goto(`${BASE}/index.html`);
    await homeReady(page);
    const digest = await page.locator('#news-digest').innerText();
    for (const part of ['3 Perfects', 'nuevo rango', 'logros']) if (!digest.includes(part)) fail(`falta «${part}»: ${digest}`);
    return page;
});

const partyTour = async (size, options) => {
    const page = await open(size, options);
    await page.goto(`${BASE}/dev/celebrations-tour.html`);
    await page.waitForSelector('html[data-ready]');
    return page;
};
scene('celebraciones', 'recorrido', [1280, 390], 'Herramienta local: cada animación por separado, la secuencia completa, silencio y movimiento reducido.', (size) => partyTour(size));
scene('celebraciones', 'recorrido-secuencia', 1280, 'La secuencia de cinco pasos del recorrido, con sus cinco sonidos en orden.', async (size) => {
    const page = await partyTour(size, { reducedMotion: 'no-preference' });
    await page.click('#sequence');
    for (let i = 0; i < 5; i++) {
        await page.waitForTimeout(150);
        await page.click('.celebration-next');
    }
    await page.waitForFunction(() => document.querySelector('#status').textContent);
    const status = await page.locator('#status').innerText();
    if (!status.includes('synth/chime → session/perfect/perfecto → milestone/star/estrella_ganada → milestone/rank_up/subiste_de_rango → milestone/achievement/logro')) fail(status);
    return page;
});
scene('celebraciones', 'recorrido-reducido', 1280, 'El selector «Reducido» del recorrido quita el movimiento aunque el sistema lo permita.', async (size) => {
    const page = await partyTour(size, { reducedMotion: 'no-preference' });
    await page.selectOption('#motion', 'reduced');
    await page.getByRole('button', { name: 'Legendario', exact: true }).click();
    const names = await page.evaluate(() => document.getAnimations().map((animation) => animation.animationName));
    if (names.some((name) => name !== 'celebration-fade')) fail(`se mueve: ${names}`);
    return page;
});

// ---------- Bestiario y cofres ----------
const PETS = (await sql('select key from pet_species order by sort_order')).map((row) => row.key);
/** Criaturas [clave, etapa, experiencia, veces], familiar, esencia, seguros y cofres por abrir [tipo, origen]. */
async function bestiary(who, { pets = [], equipped = null, essence = 0, pity = [0, 0], chests = [] }) {
    for (const [index, [key, stage = 1, xp = 0, times = 1]] of pets.entries()) {
        const at = new Date(Date.now() - (pets.length - index) * 3 * DAY);
        await sql(`insert into student_pets (student_id, species_key, stage, xp, times_obtained, first_obtained_at, evolved_s2_at, evolved_s3_at)
            values ($1, $2, $3::smallint, $4, $5, $6, case when $3::smallint >= 2 then $6::timestamptz end, case when $3::smallint = 3 then $6::timestamptz end)`, who, key, stage, xp, times, at);
        for (let i = 0; i < times; i++) {
            await sql(`insert into student_chests (student_id, chest_type, source, awarded_on, opened_at, result_species_key, result_is_duplicate, result_essence)
                values ($1, 'pergamino', 'daily', $2, $3, $4, $5, $6)`, who, mexicoDay(at), at, key, i > 0, i > 0 ? 10 : 0);
        }
    }
    await sql(`insert into student_bestiary_state (student_id, equipped_species_key, essence_balance, pity_epic_counter, pity_mythic_counter)
        values ($1, $2, $3, $4, $5)`, who, equipped, essence, ...pity);
    if (essence) await sql("insert into essence_ledger (student_id, reason, delta, species_key) values ($1, 'chest_duplicate', $2, $3)", who, essence, equipped);
    for (const [type, source] of chests) {
        await sql('insert into student_chests (student_id, chest_type, source, awarded_on) values ($1, $2, $3, $4)', who, type, source, today);
    }
}
const petsReady = (page) => page.waitForSelector('#pets[aria-busy=false]');
/** Llega al Bestiario como el alumno: por la tarjeta del familiar. */
async function petsPage(username, size, options) {
    const page = await home(username, size, options);
    await page.click('.familiar-link');
    await petsReady(page);
    return page;
}
/** Abre el diálogo de los cofres desde el Bestiario. */
async function chestDialog(username, size, options) {
    const page = await petsPage(username, size, options);
    await page.click('#chests-open');
    await page.waitForSelector(CELEBRATION);
    return page;
}
const SOME_PETS = [['ajolote_tinta', 1, 40, 3], ['zorro_grafito', 2, 310, 2], ['tortuga_abaco', 1, 0, 1], ['can_tricefalo', 1, 20, 1],
    ['tigre_cuarzo', 1, 0, 1], ['golem_angulos', 1, 0, 1], ['dragon_infinito', 2, 420, 1]];
const collector = async (username, name, fields) => {
    const id = await student(username, name, { gender: 'female' });
    await assignDeck(id, ALGEBRA);
    await bestiary(id, { pets: SOME_PETS, equipped: 'dragon_infinito', essence: 60, pity: [4, 12], ...fields });
    return id;
};
const SISTEMA = 'bestiario-sistema';
const ALL_SIZES = [360, 390, 1280];

const emilia = await student('bestia.nueva', 'Emilia', { gender: 'female' });
await assignDeck(emilia, ALGEBRA);
scene(SISTEMA, 'inicio-sin-familiar', ALL_SIZES, 'Inicio de quien no tiene criaturas: el cofre de pergamino y qué hacer para abrir uno.', async (size) => {
    const page = await home('bestia.nueva', size);
    await expectText(page, '#familiar-hint', 'Termina tu primera sesión para abrir un cofre.');
    if (await page.locator('.site-nav a').count() !== 3) fail('las pestañas ya no son tres');
    return page;
});
const flora = await collector('bestia.coleccion', 'Flora', { chests: [['cuarzo', 'perfect_upgrade'], ['pergamino', 'extended']] });
await unlock(flora, [...SOME, 'primer_pacto', 'metamorfosis', 'bestiario_en_marcha']);
scene(SISTEMA, 'inicio-familiar', ALL_SIZES, 'Inicio con el familiar equipado, su experiencia y el aviso de dos cofres por abrir.', async (size) => {
    const page = await home('bestia.coleccion', size, { reducedMotion: 'no-preference' });
    const text = await page.locator('#familiar').innerText();
    for (const part of ['Dragón de las Series', '420 / 700 XP', '2 cofres por abrir', 'Ver Bestiario']) if (!text.includes(part)) fail(`falta «${part}»: ${text}`);
    return page;
});
await collector('bestia.lista', 'Gema', { pets: [['zorro_grafito', 1, 150, 1]], equipped: 'zorro_grafito' });
scene(SISTEMA, 'inicio-listo-para-evolucionar', 360, 'Inicio con el aviso «¡Listo para evolucionar!».', async (size) => {
    const page = await home('bestia.lista', size);
    if (!(await page.locator('#familiar').innerText()).includes('¡Listo para evolucionar!')) fail('no avisa');
    return page;
});

scene(SISTEMA, 'pets-vacio', ALL_SIZES, 'Bestiario de quien empieza: 0 / 15, siluetas con su rareza y el botón para ir a estudiar.', async (size) => {
    const page = await petsPage('bestia.nueva', size);
    await expectText(page, '.pets-count', '0 / 15 especies');
    if ((await page.locator('main:not([hidden])').innerText()).includes('Ajolote')) fail('revela una especie sin descubrir');
    return page;
});
scene(SISTEMA, 'pets-coleccion', ALL_SIZES, 'Bestiario con 7 especies: familiar, cofres por abrir, esencia, seguro y colección.', async (size) => {
    const page = await petsPage('bestia.coleccion', size, { reducedMotion: 'no-preference' });
    await expectText(page, '.pets-count', '7 / 15 especies');
    await expectText(page, '#pity', 'Épica garantizada en 6 cofres, mítica en 23.');
    return page;
});
scene(SISTEMA, 'pets-filtros', [360, 1280], 'Filtros de rareza y estado combinados: raras por descubrir.', async (size) => {
    const page = await petsPage('bestia.coleccion', size);
    await page.click('[data-rarity=rare]');
    await page.click('#filter-state [data-state=unknown]');
    await expectText(page, '#collection-status', '2 especies');
    if (await page.locator('.pet').count() !== 2) fail('no filtra');
    return page;
});
scene(SISTEMA, 'pets-filtro-vacio', 360, 'Filtro sin resultados: míticas obtenidas, sin tener ninguna.', async (size) => {
    const page = await petsPage('bestia.lista', size);
    await page.click('[data-rarity=mythic]');
    await page.click('#filter-state [data-state=owned]');
    await expectText(page, '#collection-none', 'Todavía no tienes ninguna aquí.');
    return page;
});
scene(SISTEMA, 'pets-probabilidades', ALL_SIZES, 'Modal «Probabilidades»: los cuatro cofres, el seguro y las repetidas.', async (size) => {
    const page = await petsPage('bestia.coleccion', size);
    await page.click('#odds-open');
    await page.waitForSelector('#odds-dialog[open]');
    const rows = await page.locator('#odds-body tr').evaluateAll((list) => list.map((row) => [...row.cells].slice(1).reduce((sum, cell) => sum + parseInt(cell.textContent, 10), 0)));
    if (rows.join() !== '100,100,100,100') fail(`no suman 100: ${rows}`);
    return page;
});
scene(SISTEMA, 'pets-ficha', ALL_SIZES, 'Ficha de una especie: su historia, las tres etapas (la que falta, en silueta) y las veces encontrada.', async (size) => {
    const page = await petsPage('bestia.coleccion', size);
    await page.click('[data-pet=zorro_grafito] .pet-face');
    await page.waitForSelector('#pet-dialog[open]');
    if (!(await page.locator('#pet-dialog-facts').innerText()).includes('Encontrada 2 veces')) fail('no dice cuántas veces');
    return page;
});
scene(SISTEMA, 'pets-invertir', ALL_SIZES, '«Invertir esencia» abierto, con la confirmación en la misma página.', async (size) => {
    const page = await petsPage('bestia.coleccion', size);
    await page.click('#invest-toggle');
    await page.click('#invest-options button');
    await expectText(page, '#invest-question', '¿Invertir 10 de esencia en Dragón de las Series?');
    if (await page.evaluate(() => document.activeElement.id) !== 'invest-go') fail('el foco no va a confirmar');
    return page;
});
await collector('bestia.maxima', 'Helena', { pets: [['fenix_margen', 3, 700, 1]], equipped: 'fenix_margen' });
scene(SISTEMA, 'pets-etapa-maxima', 360, 'Familiar en su etapa máxima: sugiere equipar otro.', async (size) => {
    const page = await petsPage('bestia.maxima', size);
    await expectText(page, '#companion-hint', 'Etapa máxima. Equipa otro familiar para aprovechar los puntos nuevos.');
    if (await visible(page, '#companion-actions')) fail('todavía ofrece invertir');
    return page;
});
scene(SISTEMA, 'pets-sin-conexion', 360, 'Sin internet al equipar: lo dice y no cambia nada.', async (size) => {
    const page = await petsPage('bestia.coleccion', size);
    await page.route('**/rpc/equip_pet', (route) => route.abort());
    await page.click('[data-pet=zorro_grafito] .pet-equip');
    await page.waitForSelector('.toast.is-error:not(:empty)');
    if (!await page.locator('[data-pet=dragon_infinito].is-equipped').count()) fail('cambió de familiar');
    page.problems = page.problems.filter((text) => !text.includes('ERR_FAILED'));
    return page;
});

scene(SISTEMA, 'cofre-cerrado', ALL_SIZES, 'Un cofre por abrir: su nombre, de dónde salió y «Abrir cofre».', async (size) => {
    const page = await chestDialog('bestia.coleccion', size, { reducedMotion: 'no-preference' });
    await expectText(page, '.celebration-name', 'Cofre de Cuarzo');
    if (await page.evaluate(() => document.activeElement.textContent) !== 'Abrir cofre') fail('el foco no está en «Abrir cofre»');
    await page.waitForTimeout(1200);
    return page;
});
for (const size of ALL_SIZES) {
    const id = await student(`cofre.abierto.${size}`, 'Irma');
    await bestiary(id, { chests: [['mitico', 'daily']] });
    const first = await student(`cofre.primero.${size}`, 'Jana');
    await bestiary(first, { chests: [['pergamino', 'daily']] });
    const owner = await student(`cofre.repetido.${size}`, 'Kiara');
    await bestiary(owner, { pets: PETS.map((key) => [key]), equipped: PETS[0], chests: [['astral', 'daily']] });
    const grown = await student(`evoluciona.${size}`, 'Lucía');
    await bestiary(grown, { pets: [['zorro_grafito', 1, 150, 1]], equipped: 'zorro_grafito' });
    const last = await student(`evoluciona.tres.${size}`, 'Mara');
    await bestiary(last, { pets: [['dragon_infinito', 2, 700, 1]], equipped: 'dragon_infinito' });
}
scene(SISTEMA, 'cofre-abierto', ALL_SIZES, 'El instante en que se abre, con el destello en el color de la rareza que salió.', async (size) => {
    const page = await chestDialog(`cofre.abierto.${size}`, size, { reducedMotion: 'no-preference' });
    // se queda en ese cuadro: el temporizador que sigue a la revelación no corre
    await page.evaluate(() => {
        const real = window.setTimeout;
        window.setTimeout = (run, ms, ...rest) => (ms === 420 ? 0 : real(run, ms, ...rest));
    });
    await page.click('.celebration-next');
    await page.waitForSelector('.is-bursting .is-chest[data-state=open]');
    return page;
});
scene(SISTEMA, 'cofre-nueva-especie', ALL_SIZES, 'Revelación de una especie nueva: queda equipada por ser la primera.', async (size) => {
    const page = await chestDialog(`cofre.primero.${size}`, size, { reducedMotion: 'no-preference' });
    await pass(page);
    await expectText(page, '#celebration-title', '¡Nueva especie!');
    if (await page.locator('.celebration-next').innerText() !== 'Siguiente') fail('no encadena el logro «Primer pacto»');
    await page.waitForTimeout(1500);
    return page;
});
scene(SISTEMA, 'cofre-repetida', ALL_SIZES, 'Criatura repetida: se vuelve esencia.', async (size) => {
    const page = await chestDialog(`cofre.repetido.${size}`, size, { reducedMotion: 'no-preference' });
    await pass(page);
    await expectText(page, '#celebration-title', 'Ya la conocías');
    await page.waitForTimeout(1500);
    return page;
});
const evolve = async (username, size, options) => {
    const page = await petsPage(username, size, options);
    await page.click('#evolve');
    await page.waitForSelector(CELEBRATION);
    return page;
};
scene(SISTEMA, 'evolucion-etapa-2', ALL_SIZES, 'Evolución a la etapa 2.', async (size) => {
    const page = await evolve(`evoluciona.${size}`, size, { reducedMotion: 'no-preference' });
    await expectText(page, '.celebration-name', 'Zorro Trazador');
    await page.waitForTimeout(2500);
    return page;
});
scene(SISTEMA, 'evolucion-etapa-3', ALL_SIZES, 'Evolución de una mítica a su etapa máxima.', async (size) => {
    const page = await evolve(`evoluciona.tres.${size}`, size, { reducedMotion: 'no-preference' });
    await expectText(page, '.celebration-tag', 'Etapa 3 de 3');
    await page.waitForTimeout(2500);
    return page;
});
const still = async (page) => {
    const moving = await page.evaluate(() => document.getAnimations().map((animation) => animation.animationName).filter((name) => name && name !== 'celebration-fade'));
    if (moving.length) fail(`se mueve: ${moving}`);
};
const quieta = await student('reducido', 'Nora');
await bestiary(quieta, { pets: [['zorro_grafito', 1, 150, 1]], equipped: 'zorro_grafito', chests: [['pergamino', 'daily']] });
scene(SISTEMA, 'movimiento-reducido', 360, 'Con prefers-reduced-motion: criaturas, cofre y evolución quietos.', async (size) => {
    const page = await home('reducido', size);
    await still(page);
    await page.click('.familiar-link');
    await petsReady(page);
    await still(page);
    await page.click('#chests-open');
    await still(page);
    await pass(page);
    await still(page);
    await passAll(page);
    await page.click('.celebration-next');
    await page.waitForSelector('dialog.celebration', { state: 'detached' });
    await page.waitForFunction(() => document.activeElement.id === 'pets-title');
    await page.click('#evolve');
    await page.waitForSelector(CELEBRATION);
    await still(page);
    return page;
});
scene(SISTEMA, 'pausa', 390, 'El botón de pausa detiene a las criaturas, y se recuerda al volver al inicio.', async (size) => {
    const page = await petsPage('bestia.coleccion', size, { reducedMotion: 'no-preference' });
    const states = () => page.evaluate(() => [...new Set([...document.querySelectorAll('.is-pet:not(.is-unknown) .pixels')].map((node) => getComputedStyle(node).animationPlayState))].join());
    if (await states() !== 'running') fail('no se mueven');
    await page.click('#pet-pause');
    if (await states() !== 'paused') fail('no se detienen');
    await page.goto(`${BASE}/index.html`);
    await homeReady(page);
    if (await states() !== 'paused') fail('se olvida al cambiar de página');
    return page;
});
await collector('cofre.sin.red', 'Ofelia', { chests: [['pergamino', 'daily']] });
scene(SISTEMA, 'cofre-sin-conexion', 360, 'Sin internet al abrir: el cofre sigue cerrado y «Reintentar» lo vuelve a pedir.', async (size) => {
    const page = await chestDialog('cofre.sin.red', size);
    await page.route('**/rpc/open_chest', (route) => route.abort());
    await page.click('.celebration-next');
    await page.waitForSelector('.celebration-error');
    if (await page.locator('.celebration-next').innerText() !== 'Reintentar') fail('no deja repetir');
    page.problems = page.problems.filter((text) => !text.includes('ERR_FAILED'));
    return page;
});

const ruta = await learner('ruta.completa', 'Paula', FIVE, { gender: 'female', limit: 5 });
await bestiary(ruta, { pets: [['ajolote_tinta', 1, 0, 1], ['zorro_grafito', 1, 100, 1]], equipped: 'ajolote_tinta', essence: 60 });
scene(SISTEMA, 'ruta-completa', 390, 'Estudio → cofre → Bestiario (equipar, invertir, evolucionar, probabilidades) → inicio sin repetir → Logros. La captura es el álbum al final.', async (size) => {
    const page = await study('ruta.completa', size);
    await finish(page, { celebrating: true });
    await page.waitForSelector(CELEBRATION);
    const titles = [];
    while (await page.locator('.celebration-next').innerText() !== 'Listo') {
        titles.push(await shownTitle(page));
        await pass(page);
    }
    if (!titles.includes('¡Ganaste un cofre!') || !/^(¡Nueva especie!|Ya la conocías)$/.test(titles[titles.indexOf('¡Ganaste un cofre!') + 1] ?? await shownTitle(page))) fail(`orden: ${titles}`);
    await dismiss(page, () => page.click('.celebration-next'));
    await page.click('#summary-home');
    await page.waitForURL(/index\.html/);
    await homeReady(page);
    if (await visible(page, '#news')) fail(`se celebra dos veces: ${await page.locator('#news').innerText()}`);
    await page.click('.familiar-link');
    await petsReady(page);
    if (await visible(page, '#chests')) fail('el cofre sigue por abrir');
    await page.click('[data-pet=zorro_grafito] .pet-equip');
    await page.waitForSelector('[data-pet=zorro_grafito].is-equipped');
    await page.click('#invest-toggle');
    await page.getByRole('button', { name: 'Completar etapa (+50)' }).click();
    await page.click('#invest-go');
    await page.waitForSelector('#evolve:not([hidden])');
    await page.click('#evolve');
    await page.waitForSelector(CELEBRATION);
    await expectText(page, '.celebration-name', 'Zorro Trazador');
    await passAll(page);
    if (!(await page.locator('.celebration-step').innerText()).includes('Metamorfosis')) fail('no encadena el logro de evolucionar');
    await dismiss(page, () => page.click('.celebration-next'));
    await page.waitForFunction(() => document.querySelector('#companion-stage').textContent.includes('etapa 2'));
    await page.click('#odds-open');
    await page.keyboard.press('Escape');
    if (await page.evaluate(() => document.activeElement.id) !== 'odds-open') fail('el foco no vuelve a «Probabilidades»');
    await page.click('.site-nav a[href$="index.html"]');
    await homeReady(page);
    if (await visible(page, '#news')) fail('la evolución se celebra otra vez en el inicio');
    await expectText(page, '#familiar-name', 'Zorro Trazador');
    await page.click('.site-nav a[href$="achievements.html"]');
    await page.waitForSelector('#album[aria-busy=false]');
    if (!/^\d+ de 32 desbloqueados$/.test(await page.locator('.album-count').innerText())) fail(await page.locator('.album-count').innerText());
    return page;
});
scene(SISTEMA, 'logros', ALL_SIZES, 'Álbum con 11 de 32: los del Bestiario en su propio grupo.', async (size) => {
    const page = await album('bestia.coleccion', size);
    await expectText(page, '.album-count', '11 de 32 desbloqueados');
    return page;
});
scene(SISTEMA, 'panel', [1280, 390, 360], 'Panel: «Bestiario (7 / 15)» junto a «Logros (11 / 32)», de solo lectura.', async (size) => {
    const page = await admin(size, 'alumnos', size === 1280 ? 900 : 1500);
    await openStudent(page, 'bestia.coleccion');
    const toggle = page.locator('[aria-controls=student-bestiary]');
    if (await toggle.getAttribute('aria-expanded') !== 'false') fail('la sección no empieza cerrada');
    await onlySection(page, 'bestiary');
    await expectText(page, '[aria-controls=student-bestiary]', 'Bestiario (7 / 15)');
    await expectText(page, '[aria-controls=student-achievements]', 'Logros (11 / 32)');
    await expectText(page, '.pet-companion', 'Dragón de las Series Dragón del Infinito, etapa 2. 420 XP de 700.');
    return page;
});
scene(SISTEMA, 'panel-sin-criaturas', 1280, 'Panel de quien todavía no abre ningún cofre.', async (size) => {
    const page = await admin(size, 'alumnos', 900);
    await openStudent(page, 'bestia.nueva');
    await onlySection(page, 'bestiary');
    await expectText(page, '[aria-controls=student-bestiary]', 'Bestiario (0 / 15)');
    return page;
});

const chestTour = async (size, options) => {
    const page = await open(size, options);
    await page.goto(`${BASE}/dev/chests-tour.html`);
    await page.waitForSelector('html[data-ready]');
    return page;
};
scene(SISTEMA, 'recorrido', ALL_SIZES, 'Herramienta local: los cuatro cofres, cada rareza, repetidas, evoluciones y casos especiales.', (size) => chestTour(size));
scene(SISTEMA, 'recorrido-secuencia', 1280, 'Puntos → Perfect → Estrella → Rango → Cofre → Logro, con sus seis sonidos en orden y sin solaparse.', async (size) => {
    const page = await chestTour(size, { reducedMotion: 'no-preference' });
    await listen(page);
    await page.click('#sequence');
    for (;;) {
        const sealed = await page.locator('.celebration-next').innerText() === 'Abrir cofre';
        if (!sealed) await page.waitForFunction(() => window.heard.at(-1)?.[0] === 'end', null, { timeout: 15000 });
        const last = await page.locator('.celebration-next').innerText() === 'Listo';
        await pass(page);
        if (last) break;
        await page.waitForTimeout(150);
    }
    await page.waitForFunction(() => document.querySelector('#status').textContent);
    const status = await page.locator('#status').innerText();
    if (!status.includes('synth/chime → session/perfect/perfecto → milestone/star/estrella_ganada → milestone/rank_up/subiste_de_rango → synth/chest → milestone/achievement/logro')) fail(status);
    const heard = await page.evaluate(() => window.heard);
    if (heard.some(([type], i) => type !== (i % 2 ? 'end' : 'start'))) fail(`se solapan: ${JSON.stringify(heard)}`);
    return page;
});
scene(SISTEMA, 'recorrido-todo', 1280, 'Cada botón del recorrido se abre y se cierra; con el silencio puesto no suena nada y en «Reducido» nada se mueve.', async (size) => {
    const page = await chestTour(size, { reducedMotion: 'no-preference' });
    await page.click('#mute');
    await page.selectOption('#motion', 'reduced');
    for (const button of await page.locator('.variants button').all()) {
        const label = await button.innerText();
        await button.click();
        await page.waitForSelector(CELEBRATION);
        await still(page);
        if (label === 'Sin internet al abrir') {
            await page.click('.celebration-next');
            await page.getByRole('button', { name: 'Reintentar' }).click();
            await page.waitForSelector('.celebration-step.is-found');
        }
        await passAll(page).catch((error) => fail(`${label}: ${error.message}`));
        await page.click('.celebration-next');
        await page.waitForSelector('dialog.celebration', { state: 'detached' });
        if (!(await page.locator('#status').innerText()).startsWith('No sonó nada')) fail(`${label}: sonó en silencio`);
    }
    return page;
});

// en las demás pantallas las novedades no vienen al caso
for (const { id } of await sql('select id from students where deactivated_at is null')) {
    if (!withNews.has(id)) await asUser(id, `select acknowledge_celebrations(array(select unnest(refs) from ${RPC}()))`);
}

/** Foto de muestra dibujada aquí mismo: nadie real. */
async function drawPhoto() {
    const page = await browser.newPage();
    const url = await page.evaluate(async () => {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#2f6f8f"/>
            <circle cx="196" cy="58" r="26" fill="#ffd27a"/><path d="M0 190 70 96l52 66 40-46 94 100v40H0z" fill="#1c3f58"/>
            <path d="M0 216c60-26 120 18 256-10v50H0z" fill="#3fa37c"/></svg>`;
        const image = new Image();
        image.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
        await image.decode();
        const canvas = Object.assign(document.createElement('canvas'), { width: 256, height: 256 });
        canvas.getContext('2d').drawImage(image, 0, 0);
        return canvas.toDataURL('image/webp', 0.9);
    });
    await page.close();
    return Buffer.from(url.split(',')[1], 'base64');
}

/* ================= Ejecución ================= */

async function audit(page) {
    await page.evaluate(axe);
    const violations = await page.evaluate(async () => (await globalThis.axe.run(document, {
        runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
    })).violations.map((v) => `axe ${v.id}: ${v.nodes.map((node) => node.target).join(', ')}`));
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    return [...violations, ...(overflow > 0 ? [`desborde de ${overflow}px`] : []), ...page.problems.map((text) => `consola: ${text}`)];
}

const wanted = scenes.filter(({ group, name }) => !only || `${group}/${name}`.includes(only));
mkdirSync(OUT, { recursive: true });
const complete = !only || ALBUMS.includes(only);
if (complete) for (const file of readdirSync(OUT)) if (/\.png$|^INDICE\.md$/.test(file)) rmSync(`${OUT}${file}`);

const pad = (n) => String(n).padStart(2, '0');
for (const item of scenes) item.file = `${pad(scenes.indexOf(item) + 1)}-${item.group}-${item.name}-${item.size}.png`;

async function shoot(item) {
    let page = null;
    try {
        page = await item.run();
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(250);
        item.problems = await audit(page);
        await page.evaluate(() => window.scrollTo(0, 0));
        // un diálogo solo cubre la ventana: la página entera saldría a medio oscurecer
        const fullPage = await page.locator('dialog[open]').count() === 0;
        await page.screenshot({ path: `${OUT}${item.file}`, fullPage });
    } catch (error) {
        item.problems = [`no se pudo capturar: ${error.message.split('\n')[0]}`];
    }
    await page?.context().close();
    console.log(`${item.problems.length ? '✗' : '✓'} ${item.file}${item.problems.map((text) => `\n    ${text}`).join('')}`);
}

const pendingScenes = [...wanted];
// de seis en seis; dos capturas del mismo alumno no se estorban, porque ninguna de esas escribe
await Promise.all(Array.from({ length: 6 }, async () => {
    while (pendingScenes.length) await shoot(pendingScenes.shift());
}));
const TITLES = {
    login: 'login.html', inicio: 'index.html', estudio: 'study.html', 'mis-tarjetas': 'cards.html', panel: 'admin.html', audios: 'dev/audio-tour.html',
    logros: 'Logros', celebraciones: 'Celebraciones', 'bestiario-sistema': 'Bestiario y cofres',
};
const bad = wanted.filter((item) => item.problems.length);
if (complete) {
    writeFileSync(`${OUT}INDICE.md`, [
        '# Recorrido de capturas', '',
        `${wanted.length} capturas del ${today}, con datos de ejemplo en una base local. El número final es el ancho en píxeles.`,
        `Cada una pasó por axe (WCAG 2.2 AA), desborde y consola: ${bad.length ? `${bad.length} con problemas` : 'sin problemas'}.`,
        ...Object.entries(TITLES).filter(([group]) => wanted.some((item) => item.group === group))
            .flatMap(([group, title]) => ['', `## ${title}`, '', '| Captura | Qué muestra |', '|---|---|',
            ...wanted.filter((item) => item.group === group)
                .map((item) => `| [${item.file}](${item.file}) | ${item.about}${item.problems.length ? ` **${item.problems.join('; ')}**` : ''} |`)]),
        '',
    ].join('\n'));
}
console.log(`${wanted.length - bad.length} de ${wanted.length} sin problemas, en ${OUT}`);
await close(bad.length ? 1 : 0);
