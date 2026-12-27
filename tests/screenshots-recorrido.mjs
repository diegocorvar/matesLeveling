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
 *     node tests/screenshots-recorrido.mjs tarjetas-clases   formatos de tarjeta y clases, en .impeccable/capturas/tarjetas-clases/
 *     node tests/screenshots-recorrido.mjs bestiario-vivo-sandbox   gestos y herramientas de prueba, en .impeccable/capturas/bestiario-vivo-sandbox/
 *     node tests/screenshots-recorrido.mjs bestiario-habitats   hábitats, ficha, experiencia y filtro, en .impeccable/capturas/bestiario-habitats/
 *     node tests/screenshots-recorrido.mjs inicio-familiar-niveles   familiar sin caja, Bestiario y niveles, en .impeccable/capturas/inicio-familiar-niveles/
 *     node tests/screenshots-recorrido.mjs inicio-escritorio   el inicio en tablet y computadora, y las demás páginas a 1280, en .impeccable/capturas/inicio-escritorio/
 *     node tests/screenshots-recorrido.mjs tienda-polvo-estelar   Tienda, canjes de 10 estrellas y panel, en .impeccable/capturas/tienda-polvo-estelar/
 *     node tests/screenshots-recorrido.mjs fullart-tienda   cartas del Bestiario y Tienda de un toque, en .impeccable/capturas/fullart-tienda/
 *     node tests/screenshots-recorrido.mjs fullart-desbloqueo-nivel   la carta al salir de un cofre y la subida de nivel, en .impeccable/capturas/fullart-desbloqueo-nivel/
 *     node tests/screenshots-recorrido.mjs grupos-companeros   grupos en el panel, Compañeros y lo que ve cada grupo, en .impeccable/capturas/grupos-companeros/
 *     node tests/screenshots-recorrido.mjs companeros-avatares   las fotos en Compañeros, en .impeccable/capturas/companeros-avatares/
 *     node tests/screenshots-recorrido.mjs panel-agil   listas largas del panel, estados de un tema y «Quitar foto», en .impeccable/capturas/panel-agil/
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
const { createTemplate, examples, starters, toPayload } = await import('../assets/js/templates.js');
const { mexicoDay } = await import('../assets/js/srs.js');
const { weekDays } = await import('../assets/js/gamification.js');
const { levelFor } = await import('../assets/js/levels.js');

const only = process.argv[2];
/** Grupos con su propia carpeta e índice. */
const ALBUMS = ['panel-agil', 'logros', 'celebraciones', 'bestiario-sistema', 'sonidos-cofre', 'tarjetas-clases', 'bestiario-vivo-sandbox', 'bestiario-habitats', 'inicio-familiar-niveles', 'tienda-polvo-estelar', 'fullart-tienda', 'fullart-desbloqueo-nivel', 'inicio-escritorio', 'grupos-companeros', 'companeros-avatares'];
const FOLDER = ALBUMS.includes(only) ? only : 'recorrido';
const OUT = fileURLToPath(new URL(`../.impeccable/capturas/${FOLDER}/`, import.meta.url));
const VIEWS = {
    360: { viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
    390: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
    768: { viewport: { width: 768, height: 1024 }, isMobile: true, hasTouch: true },
    1024: { viewport: { width: 1024, height: 768 } },
    1280: { viewport: { width: 1280, height: 800 } },
    1440: { viewport: { width: 1440, height: 900 } },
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

/** YouTube de mentira: las capturas no dependen de la red ni de videos de nadie. */
async function youtube(context) {
    await context.route('https://i.ytimg.com/vi/**', (route) => {
        const id = route.request().url().split('/')[4];
        const known = !id.startsWith('N0ex1ste');
        const hue = [...id].reduce((sum, letter) => sum + letter.charCodeAt(0) * 7, 0) % 360;
        route.fulfill({
            status: known ? 200 : 404,
            contentType: 'image/svg+xml',
            body: known ? `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360"><rect width="480" height="360"/><rect y="45" width="480" height="270" fill="hsl(${hue} 45% 32%)"/>
                <text x="40" y="130" font-size="54" font-family="serif" fill="#fff">a + b = c</text><path d="M40 250h400" stroke="#fff" stroke-width="4"/></svg>`
                : '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="90"><rect width="120" height="90" fill="#888"/></svg>',
        });
    });
    await context.route('https://www.youtube-nocookie.com/**', (route) => route.fulfill({
        contentType: 'text/html',
        body: '<!DOCTYPE html><html lang="es"><title>Reproductor de prueba</title><body style="margin:0;display:grid;place-items:center;height:100vh;background:#000;color:#fff;font:20px sans-serif"><main><h1 style="font-size:20px">Reproductor de YouTube (prueba)</h1></main></body></html>',
    }));
}
async function open(size, { reducedMotion = 'reduce', height, ...options } = {}) {
    const view = VIEWS[size];
    const context = await browser.newContext({ ...view, ...(height && { viewport: { ...view.viewport, height } }), reducedMotion, locale: 'es-MX', timezoneId: 'America/Mexico_City', ...options });
    await youtube(context);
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
/** ¿Es un cofre cerrado? Entonces no hay «Siguiente»: se abre tocándolo. */
const isSealed = async (page) => await page.locator('.chest-button').count() > 0;
/** ¿Es la última tarjeta, ya abierta si es un cofre? */
const atEnd = async (page) => !await isSealed(page) && await page.locator('.celebration-next').innerText() === 'Listo';
/** Pasa la tarjeta. Un cofre cerrado se abre primero: hace falta otro toque para seguir. */
async function pass(page) {
    if (!await isSealed(page)) return page.click('.celebration-next');
    await page.click('.chest-button');
    return page.waitForSelector('.celebration-step.is-found');
}
/** Pasa todas hasta quedar en la última. */
async function passAll(page) {
    while (!await atEnd(page)) await pass(page);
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
/** Espera a que no suene nada, ni quede otra encadenada. */
const quiet = (page) => page.waitForFunction(() => {
    const last = window.heard.at(-1);
    return last && last[0] === 'end' && performance.now() - last[2] > 500;
}, null, { timeout: 30000 });
/** Lo que sonó, en orden. Falla si dos sonidos se encimaron. */
async function played(page) {
    const heard = await page.evaluate(() => window.heard);
    if (heard.some(([type], i) => type !== (i % 2 ? 'end' : 'start'))) throw new Error(`se solapan: ${JSON.stringify(heard)}`);
    return heard.filter(([type]) => type === 'start').map(([, clip]) => clip);
}
/** Pasa las tarjetas dejando terminar cada voz: nada se solapa, y el logro va al final. */
async function chain(page) {
    for (;;) {
        await quiet(page);
        if (await atEnd(page)) break;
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
/** Un premio de cada tipo: dos de puntos (que lo suben al nivel 75), Perfect y estrella de los dos orígenes, rango y un logro. */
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
const ORDER = ['pts en clase', 'Perfect en la app', 'Perfect de clase', '¡Ganaste una estrella!', '¡Subiste de nivel!', '¡Subiste de rango!', '¡Nuevo logro!', '¡Nuevo logro!'];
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
    await expectText(page, '#news-digest', '+15 pts, 2 Perfects, 1 estrella, nivel 75, nuevo rango y 2 logros.');
    if (await page.locator(CELEBRATION).count()) fail('el diálogo se abrió solo');
    return page;
});
const STEPS = [
    ['puntos', 'Puntos de clase: dos premios juntos, con sus fechas y cuántos fueron.'],
    ['perfect-app', 'Perfect en la app: sello de tinta.'],
    ['perfect-clase', 'Perfect de clase: sello de lacre.'],
    ['estrella-semanal', 'Estrella semanal, de la app.'],
    ['nivel', 'Subida de nivel, del 74 al 75: más breve que la de rango, que viene después.'],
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
        await expectText(page, '.celebration-count', `${index + 1} / 8 Novedad ${index + 1} de 8`);
        const focused = await page.evaluate(() => document.activeElement.textContent);
        if (focused !== (index === 7 ? 'Listo' : 'Siguiente')) fail(`el foco está en «${focused}»`);
        if (name === 'logro-epico') await expectText(page, '.celebration-name', 'Nudo desatado');
        await page.waitForTimeout(2200);
        return page;
    });
}
scene('celebraciones', 'movimiento-reducido', [360, 390], 'La subida de rango con prefers-reduced-motion: sin giros, ondas ni chispas, solo un fundido.', async (size) => {
    const page = await home('novedades', size, { reducedMotion: 'reduce' });
    await openNews(page, 6);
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
    await openNews(page, 7);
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
    await openNews(page, 8);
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
    // la red no vuelve hasta salir de la página: ella misma reintenta, y lo anotaría
    const cut = page.waitForEvent('requestfailed', (request) => request.url().includes('acknowledge_celebrations'));
    await page.keyboard.press('Escape');
    await page.waitForSelector('#news', { state: 'hidden' });
    await cut;
    await page.goto(`${BASE}/index.html`);
    await page.unroute('**/rpc/acknowledge_celebrations');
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
    await page.click('.bestiary-link');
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
/** Pulsa el botón de rareza hasta llegar a esa. */
async function toRarity(page, name) {
    const text = () => page.locator('#filter-rarity-name').innerText();
    for (let i = 0; i < 5 && await text() !== name; i++) await page.click('#filter-rarity');
    if (await text() !== name) fail(`el botón de rareza no llega a «${name}»`);
}
const SISTEMA = 'bestiario-sistema';
const ALL_SIZES = [360, 390, 1280];

const emilia = await student('bestia.nueva', 'Emilia', { gender: 'female' });
await assignDeck(emilia, ALGEBRA);
scene(SISTEMA, 'inicio-sin-familiar', ALL_SIZES, 'Inicio de quien no tiene criaturas: el cofre de pergamino y qué hacer para abrir uno.', async (size) => {
    const page = await home('bestia.nueva', size);
    await expectText(page, '#familiar-hint', 'Termina tu primera sesión para conseguir tu primer familiar');
    if (await page.locator('.site-nav a').count() !== 3) fail('las pestañas ya no son tres');
    return page;
});
const flora = await collector('bestia.coleccion', 'Flora', { chests: [['cuarzo', 'perfect_upgrade'], ['pergamino', 'extended']] });
await unlock(flora, [...SOME, 'primer_pacto', 'metamorfosis', 'bestiario_en_marcha']);
scene(SISTEMA, 'inicio-familiar', ALL_SIZES, 'Inicio con el familiar equipado, su experiencia y el aviso de dos cofres por abrir.', async (size) => {
    const page = await home('bestia.coleccion', size, { reducedMotion: 'no-preference' });
    const text = await page.locator('#familiar').innerText();
    for (const part of ['Dragón de las Series', '420 / 700 XP', 'Tienes 2 cofres por abrir', 'Abrir Bestiario']) if (!text.includes(part)) fail(`falta «${part}»: ${text}`);
    return page;
});
await collector('bestia.lista', 'Gema', { pets: [['zorro_grafito', 1, 150, 1]], equipped: 'zorro_grafito' });
scene(SISTEMA, 'inicio-listo-para-evolucionar', 360, 'Inicio con el aviso «¡Lista para evolucionar!».', async (size) => {
    const page = await home('bestia.lista', size);
    if (!(await page.locator('#familiar').innerText()).includes('¡Lista para evolucionar!')) fail('no avisa');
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
    await toRarity(page, 'Rara');
    await page.click('#filter-state [data-state=unknown]');
    await expectText(page, '#collection-status', 'Rareza: Rara. 2 especies.');
    if (await page.locator('.pet').count() !== 2) fail('no filtra');
    return page;
});
scene(SISTEMA, 'pets-filtro-vacio', 360, 'Filtro sin resultados: míticas obtenidas, sin tener ninguna.', async (size) => {
    const page = await petsPage('bestia.lista', size);
    await toRarity(page, 'Mítica');
    await page.click('#filter-state [data-state=owned]');
    await expectText(page, '#collection-none-text', 'Aún no tienes especies míticas.');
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

scene(SISTEMA, 'cofre-cerrado', ALL_SIZES, 'Un cofre por abrir: su nombre, de dónde salió y la pista de tocarlo.', async (size) => {
    const page = await chestDialog('bestia.coleccion', size, { reducedMotion: 'no-preference' });
    await expectText(page, '.celebration-name', 'Cofre de Cuarzo');
    if (await page.evaluate(() => document.activeElement.getAttribute('aria-label')) !== 'Abrir Cofre de Cuarzo') fail('el foco no está en el cofre');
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
    await page.click('.chest-button');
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
    await page.click('.bestiary-link');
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
scene(SISTEMA, 'cofre-sin-conexion', 360, 'Sin internet al abrir: el cofre sigue cerrado y se puede volver a tocar.', async (size) => {
    const page = await chestDialog('cofre.sin.red', size);
    await page.route('**/rpc/open_chest', (route) => route.abort());
    await page.click('.chest-button');
    await page.waitForSelector('.celebration-error');
    await expectText(page, '.celebration-hint', 'Toca el cofre para reintentar');
    if (await visible(page, '.celebration-next')) fail('ofrece seguir sin haber abierto');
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
    while (!await atEnd(page)) {
        titles.push(await shownTitle(page));
        await pass(page);
    }
    if (!titles.includes('¡Ganaste un cofre!') || !/^(¡Nueva especie!|Ya la conocías)$/.test(titles[titles.indexOf('¡Ganaste un cofre!') + 1] ?? await shownTitle(page))) fail(`orden: ${titles}`);
    await dismiss(page, () => page.click('.celebration-next'));
    await page.click('#summary-home');
    await page.waitForURL(/index\.html/);
    await homeReady(page);
    if (await visible(page, '#news')) fail(`se celebra dos veces: ${await page.locator('#news').innerText()}`);
    await page.click('.bestiary-link');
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
scene(SISTEMA, 'recorrido-secuencia', 1280, 'Puntos → Perfect → Estrella → Nivel → Rango → Cofre → Logro, con sus sonidos en orden y sin solaparse.', async (size) => {
    const page = await chestTour(size, { reducedMotion: 'no-preference' });
    await listen(page);
    await page.click('#sequence');
    for (;;) {
        if (!await isSealed(page)) await quiet(page);
        const last = await atEnd(page);
        await pass(page);
        if (last) break;
        await page.waitForTimeout(150);
    }
    await page.waitForFunction(() => document.querySelector('#status').textContent);
    const status = await page.locator('#status').innerText();
    if (!status.includes('synth/chime → session/perfect/perfecto → milestone/star/estrella_ganada → sfx/level/level_up → milestone/rank_up/subiste_de_rango → sfx/chest/shake_cuarzo → sfx/chest/reveal_rare → sfx/pets/tigre_cuarzo@1 → milestone/achievement/logro')) fail(status);
    await played(page);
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
            await page.click('.chest-button');
            await page.waitForSelector('.celebration-error');
        }
        await passAll(page).catch((error) => fail(`${label}: ${error.message}`));
        await page.click('.celebration-next');
        await page.waitForSelector('dialog.celebration', { state: 'detached' });
        if (!(await page.locator('#status').innerText()).startsWith('No sonó nada')) fail(`${label}: sonó en silencio`);
    }
    return page;
});

// ---------- Sonidos del Bestiario y cofre que se toca ----------
const SONIDOS = 'sonidos-cofre';
/** Los efectos que la página ya descargó. */
const effectsAsked = (page) => page.evaluate(() => performance.getEntriesByType('resource').map(({ name }) => name).filter((name) => name.includes('/audio/sfx/')));
const same = (got, expected) => { if ([got].flat().join() !== [expected].flat().join()) fail(`salió ${[got].flat().join(' → ')}; debía ser ${[expected].flat().join(' → ')}`); };
for (const size of ALL_SIZES) {
    const id = await student(`toca.${size}`, 'Quique');
    await bestiary(id, { chests: [['cuarzo', 'daily']] });
    const owner = await student(`toca.repite.${size}`, 'Rita');
    await bestiary(owner, { pets: PETS.map((key) => [key]), equipped: PETS[0], chests: [['astral', 'daily']] });
    await fresh(`toca.estudia.${size}`);
}
scene(SONIDOS, 'cofre-cerrado', ALL_SIZES, 'El cofre es el botón: sin nada debajo, con la pista de tocarlo. La invitación dura menos de cinco segundos.', async (size) => {
    const page = await chestDialog('bestia.coleccion', size, { reducedMotion: 'no-preference' });
    const box = await page.locator('.chest-button').boundingBox();
    if (Math.min(box.width, box.height) < 160) fail(`mide ${box.width}×${box.height}`);
    if (await visible(page, '.celebration-next')) fail('hay un botón debajo');
    await expectText(page, '.celebration-hint', 'Toca el cofre para abrirlo');
    for (const selector of ['.celebration-skip', '.celebration-mute']) if (!await visible(page, selector)) fail(`falta ${selector}`);
    const ends = await page.evaluate(() => Math.max(...document.getAnimations().filter(({ effect }) => effect.target.closest('dialog')).map(({ effect }) => effect.getComputedTiming().endTime)));
    if (!(ends < 5000)) fail(`se mueve ${ends} ms`);
    await page.waitForTimeout(900);
    return page;
});
scene(SONIDOS, 'cofre-foco', ALL_SIZES, 'Llegando con el teclado: el foco cae en el cofre y su anillo se ve entero.', async (size) => {
    const page = await petsPage('bestia.coleccion', size);
    await page.focus('#chests-open');
    await page.keyboard.press('Enter');
    await page.waitForSelector(CELEBRATION);
    const ring = await page.evaluate(() => {
        const { outlineStyle, outlineWidth } = getComputedStyle(document.activeElement);
        return [document.activeElement.className, document.activeElement.matches(':focus-visible'), outlineStyle, outlineWidth].join(' ');
    });
    if (ring !== 'chest-button true solid 3px') fail(ring);
    const stops = [];
    for (let i = 0; i < 3; i++) {
        await page.keyboard.press('Tab');
        stops.push(await page.evaluate(() => document.activeElement.className));
    }
    if (stops.join() !== 'celebration-skip,celebration-mute,chest-button') fail(`tabulador: ${stops}`);
    await page.waitForTimeout(500);
    return page;
});
scene(SONIDOS, 'cofre-revelado', ALL_SIZES, 'Tres toques seguidos abren una sola vez: sacudida, fanfarria y grito, sin encimarse. Al revelarse aparece «Siguiente» y recibe el foco.', async (size) => {
    const page = await petsPage(`toca.${size}`, size, { reducedMotion: 'no-preference' });
    await listen(page);
    if ((await effectsAsked(page)).length) fail(`descarga efectos sin necesitarlos: ${await effectsAsked(page)}`);
    let calls = 0;
    page.on('request', (request) => { calls += request.method() === 'POST' && request.url().includes('/rpc/open_chest'); });
    await page.click('#chests-open');
    await page.waitForSelector(CELEBRATION);
    await page.click('.chest-button', { clickCount: 3, delay: 20 });
    await expectText(page, '.celebration-hint', 'Abriendo…');
    await page.keyboard.press('Enter');
    await page.waitForSelector('.celebration-step.is-found');
    if (await page.evaluate(() => document.activeElement.className) !== 'big-button celebration-next') fail('el foco no pasa a «Siguiente»');
    await quiet(page);
    if (calls !== 1) fail(`open_chest se llamó ${calls} veces`);
    const [rarity] = await page.locator('.celebration-step').evaluate((node) => /rarity-(\w+)/.exec(node.className).slice(1));
    const name = await page.locator('.celebration-name').innerText();
    const [{ key }] = await sql('select species_key as key from pet_species_stages where stage = 1 and name = $1', name);
    same(await played(page), ['sfx/chest/shake_cuarzo', `sfx/chest/reveal_${rarity}`, `sfx/pets/${key}@1`]);
    return page;
});
scene(SONIDOS, 'cofre-repetida', ALL_SIZES, 'Abierto con la barra espaciadora: una repetida suena a esencia en vez de a grito.', async (size) => {
    const page = await petsPage(`toca.repite.${size}`, size, { reducedMotion: 'no-preference' });
    await listen(page);
    await page.focus('#chests-open');
    await page.keyboard.press('Enter');
    await page.waitForSelector(CELEBRATION);
    await page.keyboard.press('Space');
    await page.waitForSelector('.celebration-step.is-found');
    await quiet(page);
    const heard = await played(page);
    if (heard[0] !== 'sfx/chest/shake_astral' || !heard[1].startsWith('sfx/chest/reveal_') || heard[2] !== 'sfx/chest/essence_gain') fail(`sonó ${heard}`);
    return page;
});
scene(SONIDOS, 'estudio', ALL_SIZES, 'Al terminar la sesión, el cofre espera a que lo toquen. Resultado, estrella, nivel, rango, cofre y logro suenan sin encimarse.', async (size) => {
    const page = await open(size, { reducedMotion: 'no-preference' });
    await signIn(page, `toca.estudia.${size}`);
    await page.waitForURL(/index\.html/);
    await homeReady(page);
    await page.goto(`${BASE}/study.html`);
    await screen(page);
    await listen(page);
    await finish(page, { celebrating: true });
    await page.waitForSelector(CELEBRATION);
    if ((await effectsAsked(page)).some((url) => url.includes('/pets/'))) fail('el estudio descarga gritos por adelantado');
    // sin esperar a nadie: cada toque corta lo anterior, y tampoco se encima
    while (!await isSealed(page)) await pass(page);
    await played(page);
    await pass(page);
    await quiet(page);
    await pass(page);
    await quiet(page);
    const heard = await played(page);
    const tail = heard.slice(heard.findIndex((clip) => clip.startsWith('sfx/chest/')));
    if (tail.length !== 4 || !tail[0].startsWith('sfx/chest/shake_') || !tail[1].startsWith('sfx/chest/reveal_') || !tail[2].startsWith('sfx/pets/') || tail[3] !== 'milestone/achievement/logro') fail(`sonó ${heard}`);
    return page;
});
scene(SONIDOS, 'inicio', [360, 1280], 'El mismo cofre desde el aviso del inicio.', async (size) => {
    const page = await home('reducido.aviso', size);
    await openNews(page);
    while (!await isSealed(page)) await pass(page);
    return page;
});
const avisada = await student('reducido.aviso', 'Sofía', { gender: 'female' });
await bestiary(avisada, { chests: [['mitico', 'perfect_upgrade']] });
withNews.add(avisada);
scene(SONIDOS, 'gritos', ALL_SIZES, 'En el Bestiario, tocar una criatura la hace sonar en su etapa: en la colección (y abre su ficha), en la ficha y en el familiar.', async (size) => {
    const page = await petsPage('bestia.coleccion', size, { reducedMotion: 'no-preference' });
    await listen(page);
    await watchGestures(page);
    await page.click('#companion-art .pet-cry');
    same((await gestures(page)).map(({ name }) => name), ['cheer']);
    await quiet(page);
    await page.click('[data-pet=zorro_grafito] .pet-face');
    await page.waitForSelector('#pet-dialog[open]');
    await quiet(page);
    await page.click('#pet-dialog-stages [data-stage="1"]');
    await quiet(page);
    if (await page.locator('#pet-dialog-stages button:not(:disabled)').count() !== 2) fail('suena una etapa sin alcanzar');
    same(await played(page), ['sfx/pets/dragon_infinito@2', 'sfx/pets/zorro_grafito@2', 'sfx/pets/zorro_grafito@1']);
    const length = await page.evaluate(() => window.heard.slice(-4).reduce((sum, [type, , at], i) => sum + (i < 2 ? 1 : -1) * (type === 'end' ? at : -at), 0));
    if (!(length > 0)) fail('la etapa 1 no suena más aguda (más corta) que la 2');
    return page;
});
scene(SONIDOS, 'gritos-silencio', 390, 'Con el silencio puesto en el Bestiario: la criatura salta y no suena nada.', async (size) => {
    const page = await petsPage('bestia.coleccion', size, { reducedMotion: 'no-preference' });
    await listen(page);
    await page.click('#pet-mute');
    await page.click('#companion-art .pet-cry');
    await page.waitForTimeout(400);
    if ((await played(page)).length) fail('sonó en silencio');
    if (await page.locator('#pet-mute').getAttribute('aria-pressed') !== 'true') fail('el botón no queda marcado');
    return page;
});
const crece = await student('crece', 'Tomás');
await bestiary(crece, { pets: [['zorro_grafito', 1, 150, 1]], equipped: 'zorro_grafito' });
scene(SONIDOS, 'evolucion', 390, 'Evolucionar: la fanfarria de la etapa 2 y después el grito, ya más grave.', async (size) => {
    const page = await petsPage('crece', size, { reducedMotion: 'no-preference' });
    await listen(page);
    await page.click('#evolve');
    await page.waitForSelector(CELEBRATION);
    await quiet(page);
    same(await played(page), ['sfx/evolution/evolve_s2', 'sfx/pets/zorro_grafito@2']);
    return page;
});
const soundTour = async (size, options) => {
    const page = await open(size, options);
    await page.goto(`${BASE}/dev/sfx-tour.html`);
    await page.waitForSelector('html[data-ready]');
    await listen(page);
    return page;
};
scene(SONIDOS, 'recorrido-sonidos', ALL_SIZES, 'dev/sfx-tour.html: cadena completa, cofres, rarezas, evoluciones y las 15 criaturas con su etapa.', (size) => soundTour(size, { reducedMotion: 'no-preference' }));
scene(SONIDOS, 'recorrido-sonidos-todo', 1280, 'Cada botón de dev/sfx-tour.html suena, la cadena va en orden y la etapa cambia la velocidad.', async (size) => {
    const page = await soundTour(size);
    await page.click('#chain');
    await quiet(page);
    same(await played(page), ['sfx/chest/shake_pergamino', 'sfx/chest/reveal_rare', 'sfx/pets/tigre_cuarzo@1', 'milestone/achievement/logro']);
    for (const button of await page.locator('.effects .play').all()) await button.click();
    await page.locator('#all button').nth(2).click();
    for (const button of await page.locator('.cries .cry').all()) await button.click();
    const heard = new Set(await played(page));
    // la cadena, once efectos, el del nivel con los dos que se le parecen y quince gritos: lo que se interrumpe también cuenta
    if (heard.size !== 4 + 11 - 2 + 3 + 15) fail(`sonaron ${heard.size}`);
    if (![...heard].filter((clip) => clip.endsWith('@3')).length) fail('la etapa 3 no suena');
    await page.click('#mute');
    const before = (await played(page)).length;
    await page.click('#chain');
    await page.waitForTimeout(300);
    if ((await played(page)).length !== before) fail('sonó en silencio');
    return page;
});
scene(SONIDOS, 'sin-web-audio', 360, 'Sin Web Audio: el mismo grito con <audio>, sin corregir el tono.', async (size) => {
    const page = await open(size);
    await page.addInitScript(() => {
        for (const name of ['AudioContext', 'webkitAudioContext', 'OfflineAudioContext', 'webkitOfflineAudioContext']) delete window[name];
        const { play } = HTMLMediaElement.prototype;
        window.rates = [];
        HTMLMediaElement.prototype.play = function record() {
            window.rates.push([this.playbackRate, this.preservesPitch]);
            return play.call(this);
        };
    });
    await page.goto(`${BASE}/dev/sfx-tour.html`);
    await page.waitForSelector('html[data-ready]');
    await listen(page);
    await page.locator('.cries .cry').first().click();
    await quiet(page);
    same(await page.evaluate(() => window.rates), [[1.14, false]]);
    return page;
});
scene(SONIDOS, 'recorrido-cofres', ALL_SIZES, 'dev/chests-tour.html, con el cofre que se toca.', async (size) => {
    const page = await chestTour(size);
    await page.getByRole('button', { name: 'Mítico', exact: true }).click();
    await page.waitForSelector(CELEBRATION);
    if (await visible(page, '.celebration-next')) fail('hay un botón debajo');
    return page;
});
scene(SONIDOS, 'recorrido-cofres-pagina', ALL_SIZES, 'dev/chests-tour.html, con sus botones.', (size) => chestTour(size));
scene(SONIDOS, 'cofre-reducido', 360, 'Con movimiento reducido el cofre no late ni salta, y la fanfarria espera a la sacudida.', async (size) => {
    const page = await chestTour(size);
    await listen(page);
    await page.getByRole('button', { name: 'Astral', exact: true }).click();
    await page.waitForSelector(CELEBRATION);
    await still(page);
    await pass(page);
    await still(page);
    await quiet(page);
    same(await played(page), ['sfx/chest/shake_astral', 'sfx/chest/reveal_epic', 'sfx/pets/fenix_margen@1']);
    return page;
});

// ---------- Tarjetas y clases ----------
const CLASES = 'tarjetas-clases';
const ADD = '#add-editor ';
const inEditor = (name) => `${ADD}[data-el=${name}]`;
await deck('Formatos');
/** Abre «Agregar» con el mazo de estas pruebas elegido. */
async function newCard(size, height = size === 1280 ? 900 : undefined) {
    const page = await admin(size, 'agregar', height);
    await page.waitForSelector(`${inEditor('deck')} option:text-is("Formatos")`, { state: 'attached' });
    await page.selectOption(inEditor('deck'), { label: 'Formatos' });
    return page;
}
/** La vista previa se actualiza un momento después de escribir: hay que esperarla. */
const statement = (page, text) => page.waitForFunction(([selector, wanted]) => document.querySelector(selector).textContent.includes(wanted), [inEditor('answerInfo'), text])
    .catch(async () => fail(`«${await page.locator(inEditor('answerInfo')).innerText()}» no dice «${text}»`));
/** Lo que el profesor escribe en cada una de las cuatro tarjetas. */
const AUTHORED = {
    async opciones(page) {
        await page.selectOption(inEditor('type'), 'static');
        await page.fill(inEditor('front'), '¿Cuál de estos números es primo?');
        await page.selectOption(inEditor('answerMode'), 'multiple_choice');
        await page.click(inEditor('addChoice'));
        for (const [index, text] of ['9', '11', '15'].entries()) await page.locator(`${inEditor('choices')} input[type=text]`).nth(index).fill(text);
        await page.locator(`${inEditor('choices')} input[type=radio]`).nth(1).check();
        await page.waitForSelector(`${inEditor('previewOptions')}:not([hidden]) li`);
        await statement(page, 'Correcta: 11');
    },
    async comparacion(page) {
        await page.selectOption(inEditor('type'), 'static');
        await page.fill(inEditor('front'), '5 _ 1');
        await page.selectOption(inEditor('answerMode'), 'comparison');
        await page.waitForSelector(`${inEditor('previewFront')} .comparison-slot`);
        await statement(page, 'Comparación');
    },
    async mixta(page) {
        await page.selectOption(inEditor('type'), 'static');
        await page.fill(inEditor('front'), 'Convierte a fracción impropia: $2 1/3$');
        await page.selectOption(inEditor('answerMode'), 'fraction');
        await page.waitForSelector(`${inEditor('previewFront')} [role=img][aria-label="dos enteros y un tercio"]`);
        await statement(page, 'Valida: 7/3');
    },
    async negativa(page) {
        await page.selectOption(inEditor('type'), 'static');
        await page.fill(inEditor('front'), 'Convierte a fracción impropia: $-2 1/3$');
        await page.selectOption(inEditor('answerMode'), 'fraction');
        await page.waitForSelector(`${inEditor('previewFront')} [role=img][aria-label="menos dos enteros y un tercio"]`);
        await statement(page, 'Valida: -7/3');
    },
};
const showsAnswer = (page) => page.click(inEditor('toggleAnswer'));
const inPreview = async (page) => {
    await page.locator(inEditor('previewFront')).scrollIntoViewIfNeeded();
    return page;
};
for (const [name, about] of [
    ['opciones', 'Agregar: tarjeta estática de opción múltiple con tres opciones y la correcta marcada.'],
    ['comparacion', 'Agregar: comparación «5 _ 1», con el hueco en la vista previa.'],
    ['mixta', 'Agregar: «2 1/3» se dibuja apilada mientras se escribe, y se valida 7/3.'],
    ['negativa', 'Agregar: «-2 1/3» vale −7/3.'],
]) scene(CLASES, `panel-${name}`, ALL_SIZES, about, async (size) => {
    const page = await newCard(size);
    await AUTHORED[name](page);
    await showsAnswer(page);
    return page;
});
scene(CLASES, 'panel-opciones-error', 390, 'Dos opciones iguales: dice cuál se repite y no guarda.', async (size) => {
    const page = await newCard(size);
    await AUTHORED.opciones(page);
    await page.locator(`${inEditor('choices')} input[type=text]`).nth(2).fill('11');
    await page.click(inEditor('save'));
    await page.waitForFunction((selector) => document.querySelector(selector).textContent.includes('iguales'), inEditor('status'));
    return page;
});
scene(CLASES, 'panel-plantillas', [360, 1280], 'Las plantillas dinámicas que se pueden cargar en el editor.', async (size) => {
    const page = await newCard(size);
    await page.click(inEditor('starters'));
    await page.waitForSelector('#starter-menu:popover-open button');
    return page;
});
for (const [name, label, mode] of [['mixta', 'Mixta a impropia, con negativos', 'Fracción en dos casillas'], ['comparacion', 'Comparar con negativos', 'Comparación']]) {
    scene(CLASES, `panel-plantilla-${name}`, 1280, `La plantilla «${label}» cargada, lista para ajustar.`, async (size) => {
        const page = await newCard(size);
        await page.click(inEditor('starters'));
        await page.click(`#starter-menu button:text-is("${label}")`);
        await statement(page, mode);
        for (let i = 0; i < 5; i++) await page.click(inEditor('regenerate'));
        if (await visible(page, inEditor('previewError'))) fail('la plantilla falla con otros números');
        await showsAnswer(page);
        return page;
    });
}

/** Una sola vez: el profesor crea las cuatro tarjetas en el panel. Devuelve sus id. */
let authoring = null;
const authored = () => authoring ??= (async () => {
    const page = await newCard(1280);
    for (const write of Object.values(AUTHORED)) {
        await write(page);
        await page.click(inEditor('save'));
        await page.waitForFunction((selector) => document.querySelector(selector).textContent.startsWith('Tarjeta agregada'), inEditor('status'));
    }
    if (page.problems.length) fail(page.problems.join('; '));
    await page.context().close();
    const rows = await sql(`select id, front from cards where deck_id = (select id from decks where name = 'Formatos')`);
    const idOf = (text) => rows.find(({ front }) => front.includes(text)).id;
    return { opciones: idOf('primo'), comparacion: idOf('5 _ 1'), mixta: idOf('$2 1/3$'), negativa: idOf('$-2 1/3$') };
})();
/** Un alumno nuevo con esas tarjetas del panel, ya dentro del estudio. */
async function solving(size, ...names) {
    const username = `formatos.${++serial}`;
    const ids = await authored();
    const id = await learner(username, 'Iris', names.map((name) => ids[name]));
    const page = await study(username, size);
    page.student = id;
    return page;
}
const answersOf = (page) => sql(`select a.outcome, a.answer_mode as mode, a.points_awarded as points, a.response
    from study_answers a join study_sessions s on s.id = a.session_id where s.student_id = $1 order by a.answered_at`, page.student);
/** La opción que dice eso; los signos se leen con palabras, pero se ven tal cual. */
const option = (page, text) => page.locator('.option').filter({ hasText: new RegExp(`^\\s*${text}`) });
/** En qué lugar quedó tras barajar, contando desde 1: es la tecla que la elige. */
const placeOf = async (page, text) => (await page.locator('.option').allInnerTexts()).findIndex((shown) => shown.trim().startsWith(text)) + 1;
const fraction = async (page, top, bottom) => {
    await page.fill('#fraction-top', top);
    await page.fill('#fraction-bottom', bottom);
    await page.press('#fraction-bottom', 'Enter');
};
const hinted = (page, text) => page.waitForFunction((wanted) => document.querySelector('#fraction-hint').textContent.includes(wanted), text);
scene(CLASES, 'estudio-opciones', ALL_SIZES, 'Opción múltiple de una estática, creada en el panel: sus tres opciones, barajadas.', async (size) => {
    const page = await solving(size, 'opciones');
    if (await page.locator('.option').count() !== 3) fail('no salen las 3 opciones');
    await option(page, '11').click();
    return page;
});
scene(CLASES, 'estudio-opciones-fallo', 390, 'La misma, fallada con el teclado: marca la elegida y la correcta.', async (size) => {
    const page = await solving(size, 'opciones');
    await page.keyboard.press(String(await placeOf(page, '15')));
    await page.keyboard.press('Enter');
    await saved(page);
    const [answer] = await answersOf(page);
    if (answer.outcome !== 'incorrect' || answer.response !== '15' || answer.mode !== 'multiple_choice') fail(JSON.stringify(answer));
    return page;
});
scene(CLASES, 'estudio-comparacion', ALL_SIZES, 'Comparación «5 _ 1»: el hueco vacío y los tres signos, siempre en ese orden.', async (size) => {
    const page = await solving(size, 'comparacion');
    const signs = await page.locator('.option').allInnerTexts();
    if (signs.map((text) => text.trim()[0]).join('') !== '<=>') fail(`salen ${signs}`);
    const box = await page.locator('.option').first().boundingBox();
    if (box.height < 44 || box.width < 44) fail(`cada signo mide ${box.width} × ${box.height}`);
    return page;
});
scene(CLASES, 'estudio-comparacion-elegida', ALL_SIZES, 'Al tocar un signo, se ve en el hueco; todavía se puede cambiar.', async (size) => {
    const page = await solving(size, 'comparacion');
    await option(page, '<').click();
    await option(page, '>').click();
    if ((await page.locator('#question .comparison-slot').innerText()).trim() !== '>') fail('el hueco no cambió');
    return page;
});
scene(CLASES, 'estudio-comparacion-acierto', 390, 'Resuelta solo con el teclado: «>» y Enter. Da los 3 puntos de siempre.', async (size) => {
    const page = await solving(size, 'comparacion');
    await page.keyboard.press('>');
    await page.keyboard.press('Enter');
    await saved(page);
    const [answer] = await answersOf(page);
    if (answer.outcome !== 'correct' || answer.points !== 3 || answer.response !== '>') fail(JSON.stringify(answer));
    return page;
});
scene(CLASES, 'estudio-comparacion-fallo', 390, 'Comparación fallada: la solución es la comparación completa.', async (size) => {
    const page = await solving(size, 'comparacion');
    await option(page, '=').click();
    await page.click('#choice-check');
    await saved(page);
    return page;
});
scene(CLASES, 'estudio-mixta', ALL_SIZES, 'Mixta → impropia: la fracción apilada y las dos casillas.', (size) => solving(size, 'mixta'));
scene(CLASES, 'estudio-mixta-casi', ALL_SIZES, '«14/6» equivale a 7/3: «casi», con la pista, y se puede corregir.', async (size) => {
    const page = await solving(size, 'mixta');
    await fraction(page, '14', '6');
    await hinted(page, 'Equivalente, pero simplifícala');
    return page;
});
scene(CLASES, 'estudio-mixta-corregida', 390, 'Después del «casi», 7/3: correcto, con los 2 puntos de siempre.', async (size) => {
    const page = await solving(size, 'mixta');
    await fraction(page, '14', '6');
    await hinted(page, 'Equivalente');
    await fraction(page, '7', '3');
    await saved(page);
    const answers = await answersOf(page);
    if (answers.map(({ outcome, mode, points }) => `${outcome} ${mode} ${points}`).join() !== 'almost input 0,correct input 2') fail(JSON.stringify(answers));
    return page;
});
scene(CLASES, 'estudio-mixta-aviso', 390, 'Denominador 0 y casilla vacía: aviso, sin contarlo como fallo.', async (size) => {
    const page = await solving(size, 'mixta');
    await fraction(page, '7', '');
    if (await page.locator('#fraction-bottom').getAttribute('aria-invalid') !== 'true') fail('no señala la casilla vacía');
    await fraction(page, '7', '0');
    if (!(await page.locator('#fraction-hint').innerText()).includes('0')) fail('no avisa del 0');
    if ((await answersOf(page)).length) fail('contó como respuesta');
    return page;
});
scene(CLASES, 'estudio-negativa', ALL_SIZES, '−2 1/3 con el botón ±, para el teclado numérico sin signo menos.', async (size) => {
    const page = await solving(size, 'negativa');
    await page.fill('#fraction-top', '7');
    await page.click('#fraction-sign');
    await page.fill('#fraction-bottom', '3');
    if (await page.inputValue('#fraction-top') !== '-7') fail('± no puso el signo');
    return page;
});
scene(CLASES, 'estudio-negativa-fallo', ALL_SIZES, '−5/3 es el error típico: la solución muestra −7/3 y el paso corto.', async (size) => {
    const page = await solving(size, 'negativa');
    await fraction(page, '-5', '3');
    await saved(page);
    if (!await page.locator('#solution .solution-steps').count()) fail('no muestra el paso');
    return page;
});
scene(CLASES, 'estudio-sesion-completa', 390, 'Las cuatro tarjetas del panel resueltas de principio a fin, hasta el resumen con Perfect.', async (size) => {
    const page = await solving(size, 'opciones', 'comparacion', 'mixta', 'negativa');
    while (await visible(page, '#card')) {
        const question = await page.locator('#question').textContent();
        if (await visible(page, '#fraction-form')) await fraction(page, await page.locator('#question [aria-label^=menos]').count() ? '-7' : '7', '3');
        else {
            await option(page, question.includes('primo') ? '11' : '>').click();
            await page.click('#choice-check');
        }
        await saved(page);
        await next(page);
    }
    await page.waitForSelector('#summary:not([hidden])');
    if (await visible(page, 'dialog.celebration')) await dismiss(page);
    if (!await visible(page, '#reward-perfect')) fail('sin Perfect');
    if ((await answersOf(page)).reduce((sum, { points }) => sum + points, 0) !== 12) fail('no suma 4 × 3 puntos');
    return page;
});
const dynamicCards = {};
for (const { key, card: fields } of starters()) dynamicCards[key] = await card(await deck('Formatos::Plantillas'), fields);
for (const [key, about] of [['compare-negative', 'Plantilla «Comparar con negativos», ya en el estudio.'], ['mixed-negative', 'Plantilla «Mixta a impropia, con negativos», ya en el estudio.']]) {
    scene(CLASES, `estudio-plantilla-${key}`, 360, about, async (size) => {
        const username = `plantilla.${++serial}`;
        await learner(username, 'Iris', [dynamicCards[key]]);
        return study(username, size);
    });
}

/* Clases: lo crea todo el profesor en el panel, y después lo ve un alumno. */
const VIDEOS = { mixtas: 'Mx2a1b3cDe4', repaso: 'Rp5s7t9uVw0', signos: 'Sg3n0sCmp4r', futuro: 'Ec9u4c10n_s', perdido: 'N0ex1ste-00' };
const lessonForm = (page) => page.locator('.lesson-form');
const lessonsSay = (page, text) => page.waitForFunction((wanted) => document.querySelector('#lessons-status').textContent.includes(wanted), text);
const topicRow = (page, title) => page.locator(`.lesson-topic:has(h2:has-text("${title}"))`);
const toggleOf = (page, title) => page.getByRole('switch', { name: `Habilitado: ${title}`, exact: true });
async function classes(size, height) {
    const page = await admin(size, 'clases', height);
    await page.waitForSelector('#lessons-body:not([hidden])');
    return page;
}
/** Los temas entran plegados: lo de dentro se construye al abrirlos. */
async function unfold(page, title) {
    const head = topicRow(page, title).locator('.lesson-head .section-toggle');
    if (await head.getAttribute('aria-expanded') !== 'true') await head.click();
}
/** El radio de un grupo en un tema abierto: none, hidden u on. */
const audienceBox = (page, title, code, state = 'on') => topicRow(page, title)
    .locator(`.assign-topics li:has(span:text-is("${code}")) input[value=${state}]`);
async function writeTopic(page, { title, description = '', deck: path = null }) {
    await page.click('#new-topic');
    const form = lessonForm(page);
    await form.getByLabel('Título del tema').fill(title);
    await form.getByLabel('Descripción (opcional)').fill(description);
    if (path) await form.getByLabel('Mazo relacionado (opcional)').selectOption({ label: path });
    await form.locator('[type=submit]').click();
    await lessonsSay(page, 'Tema creado');
}
async function writeVideo(page, topic, { link, title, duration = '', description = '' }) {
    await unfold(page, topic);
    await page.getByRole('button', { name: `+ Video en ${topic}`, exact: true }).click();
    const form = lessonForm(page);
    await form.getByLabel('Enlace de YouTube').fill(link);
    await form.locator('.lesson-thumb img').waitFor();
    await form.getByLabel('Título').fill(title);
    await form.getByLabel('Duración (opcional)').fill(duration);
    await form.getByLabel('Descripción (opcional)').fill(description);
    await form.locator('[type=submit]').click();
    await lessonsSay(page, 'Video agregado');
}
/** Un tema nuevo es solo de los grupos que se marquen: este lo ven todos. */
async function forAll(page, title) {
    await unfold(page, title);
    await page.getByLabel(`Quién ve ${title}`, { exact: true }).selectOption('all');
    await lessonsSay(page, `«${title}» es para todos`);
}
async function turn(page, title) {
    await toggleOf(page, title).click();
    await lessonsSay(page, `«${title}» quedó`);
}
let teaching = null;
/** Una sola vez, y con lo que cambia el orden o borra: las capturas solo leen. */
const taught = () => teaching ??= (async () => {
    const page = await classes(1280);
    if (!await visible(page, '#lessons-empty')) fail('no se ve que todavía no hay temas');
    await writeTopic(page, { title: 'Ecuaciones de primer grado', description: 'Lo vemos la próxima semana.' });
    await writeVideo(page, 'Ecuaciones de primer grado', { link: VIDEOS.futuro, title: 'Despejar la incógnita' });
    await turn(page, 'Despejar la incógnita');
    await writeTopic(page, { title: 'Comparar números', description: 'Cuál es mayor, cuál es menor y qué pasa con los negativos.' });
    await writeVideo(page, 'Comparar números', { link: `https://www.youtube.com/shorts/${VIDEOS.signos}?feature=share`, title: 'Comparar con la recta numérica', duration: '3:15' });
    await turn(page, 'Comparar con la recta numérica');
    await turn(page, 'Comparar números');
    await forAll(page, 'Comparar números');
    await writeTopic(page, { title: 'Fracciones mixtas', description: 'De mixta a impropia y de regreso.', deck: 'Fracciones' });
    await writeVideo(page, 'Fracciones mixtas', { link: `https://www.youtube.com/watch?v=${VIDEOS.repaso}&t=12s`, title: 'Repaso para el examen', duration: '1:02:30' });
    await writeVideo(page, 'Fracciones mixtas', { link: `https://youtu.be/${VIDEOS.mixtas}?si=abc`, title: 'De mixta a impropia', duration: '6:40', description: 'Multiplica el entero por el denominador y suma el numerador.' });
    await turn(page, 'De mixta a impropia');
    await turn(page, 'Fracciones mixtas');
    await forAll(page, 'Fracciones mixtas');

    // reordenar conserva el foco en el botón, o en el otro al llegar a la orilla
    await unfold(page, 'Fracciones mixtas');
    await page.getByRole('button', { name: 'Subir Fracciones mixtas', exact: true }).focus();
    for (const place of [2, 1]) {
        await page.keyboard.press('Enter');
        await lessonsSay(page, `es el ${place} de 3`);
    }
    if (await page.evaluate(() => document.activeElement.getAttribute('aria-label')) !== 'Bajar Fracciones mixtas') fail('reordenar perdió el foco');
    await page.click('[aria-label="Subir De mixta a impropia"]');
    await lessonsSay(page, 'es el 1 de 2');
    await unfold(page, 'Ecuaciones de primer grado');
    await page.click('[aria-label="Bajar Ecuaciones de primer grado"]');
    await lessonsSay(page, 'es el 3 de 3');

    // editar y borrar: la confirmación sale en el mismo botón
    await writeTopic(page, { title: 'Tema de prueba' });
    await writeVideo(page, 'Tema de prueba', { link: VIDEOS.signos, title: 'Video de prueba' });
    await page.click('[aria-label="Editar Tema de prueba"]');
    await lessonForm(page).getByLabel('Título del tema').fill('Tema por borrar');
    await lessonForm(page).locator('[type=submit]').click();
    await lessonsSay(page, 'Tema guardado');
    const remove = topicRow(page, 'Tema por borrar').locator('> .lesson-actions .btn-danger');
    await remove.click();
    if (await remove.innerText() !== '¿Eliminar con su video?') fail(`pregunta «${await remove.innerText()}»`);
    if ((await sql("select 1 from lesson_topics where title = 'Tema por borrar'")).length !== 1) fail('borró sin confirmar');
    await remove.click();
    await lessonsSay(page, 'se eliminó');

    const rows = await sql(`select t.title as topic, t.is_enabled as topic_on, v.title, v.youtube_video_id as id, v.is_enabled as on
        from lesson_topics t left join lesson_videos v on v.topic_id = t.id order by t.sort_order, v.sort_order`);
    const wantedRows = [
        ['Fracciones mixtas', true, 'De mixta a impropia', VIDEOS.mixtas, true], ['Fracciones mixtas', true, 'Repaso para el examen', VIDEOS.repaso, false],
        ['Comparar números', true, 'Comparar con la recta numérica', VIDEOS.signos, true], ['Ecuaciones de primer grado', false, 'Despejar la incógnita', VIDEOS.futuro, true],
    ];
    if (JSON.stringify(rows.map((row) => Object.values(row))) !== JSON.stringify(wantedRows)) fail(JSON.stringify(rows));
    if (page.problems.length) fail(page.problems.join('; '));
    await page.context().close();
})();
scene(CLASES, 'panel-clases', ALL_SIZES, 'Pestaña «Clases»: temas plegados en orden, con un tema abierto, sus videos y el aviso de un tema oculto.', async (size) => {
    await taught();
    const page = await classes(size, size === 1280 ? 1100 : 1700);
    await unfold(page, 'Fracciones mixtas');
    await unfold(page, 'Ecuaciones de primer grado');
    for (const image of await page.locator('.lesson-thumb img').all()) await image.evaluate((node) => node.decode());
    return page;
});
scene(CLASES, 'panel-clases-vacio', 390, 'Todavía sin temas.', async (size) => {
    const page = await open(size);
    await page.route('**/rest/v1/lesson_topics*', (route) => route.fulfill({ json: [] }));
    await page.goto(`${BASE}/admin.html#clases`);
    await page.fill('#gate-email', 'profe@taller.invalid');
    await page.fill('#gate-password', PASSWORD);
    await page.click('#gate-submit');
    await page.waitForSelector('#lessons-empty:visible');
    return page;
});
scene(CLASES, 'panel-tema', [360, 1280], 'Crear un tema: título, descripción y el mazo con el que se practica.', async (size) => {
    await taught();
    const page = await classes(size);
    await page.click('#new-topic');
    await lessonForm(page).getByLabel('Título del tema').fill('Potencias');
    return page;
});
const videoDraft = async (page, link) => {
    await unfold(page, 'Fracciones mixtas');
    await page.click('[aria-label="+ Video en Fracciones mixtas"]');
    await lessonForm(page).getByLabel('Enlace de YouTube').fill(link);
};
scene(CLASES, 'panel-video', ALL_SIZES, 'Agregar un video: al pegar el enlace sale su miniatura.', async (size) => {
    await taught();
    const page = await classes(size);
    await videoDraft(page, `https://m.youtube.com/watch?v=${VIDEOS.mixtas}`);
    await lessonForm(page).locator('.lesson-thumb img').evaluate((image) => image.decode());
    await lessonForm(page).getByLabel('Título').fill('De mixta a impropia');
    return page;
});
scene(CLASES, 'panel-video-invalido', [360, 1280], 'Un enlace que no es de YouTube: lo dice al momento y no se guarda.', async (size) => {
    await taught();
    const page = await classes(size);
    await videoDraft(page, 'https://youtube.com.sitio.example/watch?v=dQw4w9WgXcQ');
    await lessonForm(page).getByLabel('Título').fill('Otro video');
    await lessonForm(page).locator('[type=submit]').click();
    await page.waitForFunction(() => document.querySelector('.lesson-form > .status').textContent.includes('YouTube'));
    if (await lessonForm(page).locator('.lesson-thumb img').count()) fail('muestra una miniatura');
    return page;
});
scene(CLASES, 'panel-video-perdido', 390, 'El enlace está bien escrito, pero YouTube no tiene ese video.', async (size) => {
    await taught();
    const page = await classes(size);
    await videoDraft(page, VIDEOS.perdido);
    await page.waitForFunction(() => document.querySelector('#video-link-hint').textContent.includes('no encuentra'));
    // YouTube contesta con un 404 que trae una imagen gris
    page.problems = page.problems.filter((text) => !text.includes('status of 404'));
    return page;
});
scene(CLASES, 'panel-clases-sin-guardar', 1280, 'Con un formulario a medias no se abre otro: avisa y no pierde lo escrito.', async (size) => {
    await taught();
    const page = await classes(size);
    await videoDraft(page, VIDEOS.mixtas);
    await unfold(page, 'Comparar números');
    await page.click('[aria-label="Editar Comparar números"]');
    if (await lessonForm(page).getByLabel('Enlace de YouTube').inputValue() !== VIDEOS.mixtas) fail('perdió lo escrito');
    return page;
});

const paola = await student('paola.clases', 'Paola', { gender: 'female' });
await assignDeck(paola, FRACTIONS);
/** Entra a «Clases y repaso» desde la tarjeta del inicio. */
async function lessonsPage(size, options) {
    await taught();
    const page = await home('paola.clases', size, options);
    page.embeds = [];
    page.on('request', (request) => { if (request.resourceType() === 'document' && request.url().includes('youtube')) page.embeds.push(request.url()); });
    await page.click('#lessons-card');
    await page.waitForURL(/lessons\.html/);
    await page.waitForSelector('#lessons[aria-busy=false]');
    return page;
}
const openTopic = async (page, title) => {
    await page.click(`.topic summary:has-text("${title}")`);
    await page.waitForSelector(`.topic[open]:has-text("${title}") .topic-body`);
};
const playVideo = (page, title) => page.getByRole('button', { name: `Reproducir ${title}` }).click();
scene(CLASES, 'inicio-clases', ALL_SIZES, 'Inicio con la tarjeta «Clases y repaso» y cuántos temas hay; arriba siguen siendo tres pestañas.', async (size) => {
    await taught();
    const page = await home('paola.clases', size);
    if (await page.locator('#lessons-count').innerText() !== '2 temas disponibles') fail(await page.locator('#lessons-count').innerText());
    if (await page.locator('.site-nav a').count() !== 3) fail('no son tres pestañas');
    return page;
});
scene(CLASES, 'clases', ALL_SIZES, 'Los temas habilitados, plegados. Ni el tema oculto ni nada de YouTube han llegado al navegador.', async (size) => {
    const page = await lessonsPage(size);
    const text = await page.locator('#topics').innerHTML();
    if (/Ecuaciones|Repaso para el examen/.test(text)) fail('se ve algo oculto');
    if (await page.locator('.topic').count() !== 2 || await page.locator('iframe').count()) fail('temas o iframe de más');
    return page;
});
scene(CLASES, 'clases-tema', ALL_SIZES, 'Un tema abierto con el teclado: miniatura, duración, descripción y «Ver en YouTube». Todavía sin iframe.', async (size) => {
    const page = await lessonsPage(size);
    await page.locator('.topic summary').first().focus();
    await page.keyboard.press('Enter');
    await page.locator('.topic[open] .video-preview img').evaluate((image) => image.decode());
    if (await page.locator('iframe').count() || page.embeds.length) fail('cargó el reproductor sin pedirlo');
    if (await page.locator('.video').count() !== 2) fail('sale el video oculto');
    const link = page.locator('.topic[open] a.video-action');
    if (await link.getAttribute('rel') !== 'noopener noreferrer' || await link.getAttribute('target') !== '_blank') fail('enlace sin proteger');
    return page;
});
scene(CLASES, 'clases-video', ALL_SIZES, 'Al tocar la miniatura entra el reproductor de youtube-nocookie.com en su lugar.', async (size) => {
    const page = await lessonsPage(size);
    await openTopic(page, 'Fracciones mixtas');
    await playVideo(page, 'De mixta a impropia');
    await page.frameLocator('.video-player').locator('body').waitFor();
    const wantedUrl = `https://www.youtube-nocookie.com/embed/${VIDEOS.mixtas}?rel=0&autoplay=1`;
    if (page.embeds.join() !== wantedUrl) fail(`pidió ${page.embeds}`);
    if (await page.locator('iframe').getAttribute('title') !== 'Video: De mixta a impropia') fail('iframe sin nombre');
    return page;
});
scene(CLASES, 'clases-otro-video', 390, 'Abrir otro video cierra el anterior, que vuelve a su miniatura; plegar el tema también lo cierra.', async (size) => {
    const page = await lessonsPage(size, { reducedMotion: 'no-preference' });
    await openTopic(page, 'Fracciones mixtas');
    await openTopic(page, 'Comparar números');
    await playVideo(page, 'De mixta a impropia');
    await page.waitForSelector('iframe[title="Video: De mixta a impropia"]');
    await playVideo(page, 'Comparar con la recta numérica');
    if (await page.locator('iframe').count() !== 1) fail('hay dos reproductores');
    await page.click('.topic summary:has-text("Comparar números")');
    await page.waitForFunction(() => !document.querySelector('iframe'));
    await page.click('.topic summary:has-text("Comparar números")');
    await playVideo(page, 'Comparar con la recta numérica');
    await page.getByRole('button', { name: 'Cerrar video' }).click();
    if (await page.evaluate(() => document.activeElement.getAttribute('aria-label')) !== 'Reproducir Comparar con la recta numérica, dura 3:15') fail('cerrar perdió el foco');
    await playVideo(page, 'Comparar con la recta numérica');
    await page.frameLocator('.video-player').locator('body').waitFor();
    return page;
});
scene(CLASES, 'clases-sin-miniatura', 360, 'Si la miniatura no carga, queda el fondo con el botón: el video se puede abrir igual.', async (size) => {
    await taught();
    const page = await home('paola.clases', size);
    await page.route('https://i.ytimg.com/**', (route) => route.abort());
    await page.goto(`${BASE}/lessons.html`);
    await openTopic(page, 'Fracciones mixtas');
    await page.waitForFunction(() => !document.querySelector('.topic[open] .video-preview img'));
    page.problems = page.problems.filter((text) => !text.includes('ERR_FAILED'));
    return page;
});
scene(CLASES, 'clases-vacio', [360, 1280], 'Sin temas habilitados.', async (size) => {
    const page = await home('paola.clases', size);
    await page.route('**/rest/v1/lesson_topics*', (route) => route.fulfill({ json: [] }));
    await page.goto(`${BASE}/lessons.html`);
    await page.waitForSelector('#lessons[aria-busy=false]');
    if (await page.locator('#lessons-lead').innerText() !== 'Aquí aparecerán los videos de los temas que vayamos viendo en clase.') fail('otro texto');
    return page;
});
scene(CLASES, 'clases-error', 360, 'Sin conexión con el servidor: aviso y «Reintentar».', async (size) => {
    const page = await home('paola.clases', size);
    await page.route('**/rest/v1/lesson_topics*', (route) => route.abort());
    await page.goto(`${BASE}/lessons.html`);
    await page.waitForSelector('#load-error:not([hidden])');
    page.problems = page.problems.filter((text) => !text.includes('ERR_FAILED'));
    return page;
});
// en el recorrido completo, las demás pantallas del inicio salen siempre con los mismos temas
if (!only) await taught();

// ---------- Bestiario vivo y herramientas de prueba ----------
const VIVO = 'bestiario-vivo-sandbox';
const MOVING = { reducedMotion: 'no-preference' };
/** Anota cada gesto que empieza: qué hizo, dónde y con qué símbolo. */
const watchGestures = (page) => page.evaluate(() => {
    window.gestures = [];
    new MutationObserver((changes) => {
        for (const { target } of changes) {
            if (!target.matches('.sprite') || !target.dataset.gesture) continue;
            window.gestures.push({
                name: target.dataset.gesture,
                where: target.closest('#pet-grid, #companion, #pet-dialog, #familiar')?.id,
                emote: target.querySelector('.pet-emote')?.className.split('is-')[1] ?? null,
                together: document.querySelectorAll('#pet-grid [data-gesture]').length,
            });
        }
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-gesture'] });
});
const gestures = (page) => page.evaluate(() => window.gestures);
/** Todas quietas y en su rejilla: sin transform y sin símbolos olvidados. */
async function rested(page) {
    await page.waitForFunction(() => !document.querySelector('.sprite[data-gesture]'));
    const left = await page.evaluate(() => ({
        moved: [...document.querySelectorAll('.is-pet .pixels')].filter((node) => getComputedStyle(node).transform !== 'none').length,
        extras: document.querySelectorAll('.pet-emote, .pet-spark, .pet-flash').length,
    }));
    if (left.moved || left.extras) fail(`no volvió al reposo: ${JSON.stringify(left)}`);
}
/** Congela el gesto en ese instante, para la foto. */
const freeze = (page, ms) => page.evaluate((at) => {
    for (const animation of document.getAnimations()) {
        if (animation.animationName === 'pet-idle') continue;
        animation.pause();
        animation.currentTime = at;
    }
}, ms);
/** Con el reloj de la página en la mano: los 7 a 20 segundos entre gestos pasan al instante. */
async function live(username, size, options = MOVING, to = petsReady) {
    const page = await open(size, options);
    await page.clock.install();
    await signIn(page, username);
    await page.waitForURL(/index\.html/);
    await homeReady(page);
    if (to === petsReady) {
        await page.click('.bestiary-link');
        await petsReady(page);
    }
    // el ratón se queda donde estaba el enlace; que no cuente como tocar a una criatura
    await page.evaluate(() => scrollTo(0, 0));
    await watchGestures(page);
    return page;
}

for (const size of ALL_SIZES) {
    const id = await student(`prueba.${size}`, 'Prueba', { gender: 'male' });
    await assignDeck(id, ALGEBRA);
    withNews.add(id);
}
const sectionTitle = (page, key) => page.locator(`[aria-controls=student-${key}]`).innerText();
const said = async (page, text) => {
    await page.waitForFunction((wanted) => [...document.querySelectorAll('#student-detail .status')].some((node) => node.textContent.includes(wanted)), text)
        .catch(async () => fail(`no dice «${text}», sino «${await page.locator('#student-detail .status:not(:empty)').allInnerTexts()}»`));
    if (await page.locator('#student-detail .status.is-error:not(:empty)').count()) fail('sale como error');
};
/** El panel, con la sección de pruebas abierta. Un alert() o un confirm() harían fallar la captura. */
async function sandbox(username, size) {
    const page = await admin(size, 'alumnos', size === 1280 ? 900 : 1500);
    page.on('dialog', () => page.problems.push('se abrió un diálogo del navegador'));
    await openStudent(page, username);
    const toggle = page.locator('[aria-controls=student-sandbox]');
    await expectText(page, '[aria-controls=student-sandbox]', 'Pruebas / Vista previa');
    if (await toggle.getAttribute('aria-expanded') !== 'false') fail('la sección no empieza cerrada');
    await onlySection(page, 'sandbox');
    return page;
}
const press = (page, name) => page.locator('#student-sandbox').getByRole('button', { name, exact: true }).click();
/** El profesor le da todo a la cuenta de prueba de ese ancho: una sola vez, aunque la pidan varias escenas. */
const prepared = {};
const prepare = (size) => (prepared[size] ??= (async () => {
    const page = await sandbox(`prueba.${size}`, size);
    await page.selectOption('#student-sandbox select >> nth=0', { label: 'Etapa 3' });
    await press(page, 'Otorgar las 15 bestias');
    await said(page, 'Listo: 15 criaturas nuevas.');
    await press(page, 'Dar 4 cofres (1 de cada tipo)');
    await said(page, 'Tiene 4 cofres más por abrir.');
    await page.getByLabel('Esencia', { exact: true }).fill('250');
    await press(page, '+250 esencia');
    await said(page, '+250 de esencia. Ahora tiene 250.');
    await page.selectOption('#student-sandbox select >> nth=1', { label: 'Archimago Matemático (3500 puntos)' });
    await press(page, 'Aplicar rango');
    await said(page, 'Pasó de Novicio del Cero a Archimago Matemático (+3500 puntos).');
    await page.selectOption('#student-sandbox select >> nth=1', { label: 'Sabio Astral (2300 puntos)' });
    await press(page, 'Aplicar rango');
    await said(page, 'Pasó de Archimago Matemático a Sabio Astral (−1200 puntos).');
    // la ficha ya lo cuenta, sin recargar
    same([await sectionTitle(page, 'bestiary'), await sectionTitle(page, 'achievements')], ['Bestiario (15 / 15)', 'Logros (0 / 32)']);
    if (!(await page.locator('.student-facts').innerText()).includes('Sabio Astral')) fail('la ficha no dice el rango nuevo');
    const figures = await page.locator('#student-rewards .figures, #student-bestiary .figures').allTextContents();
    for (const part of ['Puntos totales2300', 'Esencia250', 'Cofres por abrir4']) if (!figures.join().includes(part)) fail(`falta «${part}»: ${figures}`);
    return page;
})());

scene(VIVO, 'panel-seccion', ALL_SIZES, 'Panel: la sección «Pruebas / Vista previa» recién abierta. Empieza cerrada y avisa que es para una cuenta de prueba.', async (size) => {
    const page = await sandbox('bestia.nueva', size);
    if (await page.getByLabel('Evaluar logros también').isChecked()) fail('evaluar logros empieza marcado');
    if (await page.locator('#student-sandbox select >> nth=1 >> option').count() !== 8) fail('no están los 8 rangos');
    return page;
});
scene(VIVO, 'panel-otorgado', ALL_SIZES, 'El profesor dio las 15 bestias en etapa 3, 4 cofres, 250 de esencia y el rango Sabio Astral. La ficha se actualiza sola, sin logros.', prepare);
const dana = await student('prueba.logros', 'Prueba con logros');
scene(VIVO, 'panel-evaluar', 390, 'Con «Evaluar logros también»: los seis del bestiario completo, al momento.', async (size) => {
    const page = await sandbox('prueba.logros', size);
    await page.selectOption('#student-sandbox select >> nth=0', { label: 'Etapa 3' });
    await page.getByLabel('Evaluar logros también').check();
    await press(page, 'Otorgar las 15 bestias');
    await said(page, 'Listo: 15 criaturas nuevas, 6 logros nuevos.');
    await expectText(page, '[aria-controls=student-achievements]', 'Logros (6 / 32)');
    return page;
});
withNews.add(dana);
scene(VIVO, 'panel-error', 360, 'Una cantidad imposible: se explica junto al formulario y no se manda nada.', async (size) => {
    const page = await sandbox('bestia.nueva', size);
    await page.getByLabel('Esencia', { exact: true }).fill('0');
    await press(page, 'Dar esencia');
    await expectText(page, '#student-detail .status.is-error', 'La esencia es un número entero de 1 a 10000.');
    return page;
});
for (const size of ALL_SIZES) {
    for (const name of ['borrar', 'limpia']) {
        const id = await student(`${name}.${size}`, 'Prueba usada');
        await asProfessor('select admin_grant_pets($1, 2::smallint, true, 80, true)', id);
        withNews.add(id);
    }
}
scene(VIVO, 'panel-limpiar-pregunta', ALL_SIZES, '«Limpiar bestiario» pide un segundo clic en el mismo botón: todavía no borra nada.', async (size) => {
    const page = await sandbox(`borrar.${size}`, size);
    await press(page, 'Limpiar bestiario');
    await said(page, 'Pulsa otra vez para borrar sus criaturas, cofres y esencia. No se puede deshacer.');
    // sin esperar a que se arrepienta solo, a los 3.5 segundos
    await page.evaluate(() => clearTimeout(Number(document.querySelector('#student-sandbox [data-armed]').dataset.armed)));
    await expectText(page, '#student-sandbox [data-armed]', '¿Seguro? Limpiar');
    const [{ n }] = await sql('select count(*)::integer as n from student_pets p join students s on s.id = p.student_id where s.username = $1', `borrar.${size}`);
    if (n !== 15) fail('borró con un solo clic');
    return page;
});
scene(VIVO, 'panel-limpio', ALL_SIZES, 'Con el segundo clic: «Bestiario (0 / 15)». Los logros que ya tenía siguen ahí.', async (size) => {
    const page = await sandbox(`limpia.${size}`, size);
    await expectText(page, '[aria-controls=student-bestiary]', 'Bestiario (15 / 15)');
    const before = await sectionTitle(page, 'achievements');
    await press(page, 'Limpiar bestiario');
    await press(page, '¿Seguro? Limpiar');
    await said(page, 'Bestiario limpio: se borraron 15 criaturas y 4 cofres. Sus logros y puntos siguen igual.');
    same([await sectionTitle(page, 'bestiary'), await sectionTitle(page, 'achievements')], ['Bestiario (0 / 15)', before]);
    if (before === 'Logros (0 / 32)') fail('no tenía logros que conservar');
    await expectText(page, '#student-sandbox .btn-quiet', 'Limpiar bestiario');
    // desde arriba: al final del desplazamiento, del primer título solo asomaba 1 px bajo el encabezado pegajoso y axe lo mide
    await page.locator('#student-detail').evaluate((node) => node.scrollTo(0, 0));
    return page;
});

scene(VIVO, 'alumno-inicio', ALL_SIZES, 'La misma cuenta, como alumno: Sabio Astral, el Dragón Sin Final y 4 cofres por abrir. El familiar hace un gesto por su cuenta.', async (size) => {
    await prepare(size);
    const page = await live(`prueba.${size}`, size, MOVING, homeReady);
    const text = await page.locator('#home').innerText();
    for (const part of ['Sabio Astral', 'Dragón Sin Final', '4 cofres por abrir']) if (!text.includes(part)) fail(`falta «${part}»`);
    // la API no deja que un alumno use esas funciones, ni consigo mismo
    const status = await page.evaluate(async () => {
        const { getClient } = await import('/assets/js/supabase-client.js');
        const db = getClient();
        const { data } = await db.auth.getUser();
        const me = { p_student_id: data.user.id };
        const calls = [['admin_grant_pets', me], ['admin_set_student_rank', { ...me, p_rank_id: 1 }], ['admin_reset_student_bestiary', me]];
        return Promise.all(calls.map(([name, args]) => db.rpc(name, args).then(({ error }) => error?.code)));
    });
    same(status, ['42501', '42501', '42501']);
    page.problems = page.problems.filter((problem) => !/status of 40[13]/.test(problem));
    await page.locator('#familiar').scrollIntoViewIfNeeded();
    await page.clock.fastForward(16000);
    await page.waitForFunction(() => window.gestures.length === 1);
    await rested(page);
    return page;
});
scene(VIVO, 'alumno-inicio-tocar', ALL_SIZES, 'Tocar al familiar en el inicio: su grito, un salto y un destello con el color de su rareza (congelado a medio salto).', async (size) => {
    const page = await live('bestia.coleccion', size, MOVING, homeReady);
    await listen(page);
    await page.getByRole('button', { name: 'Escuchar a Dragón de las Series' }).click();
    await quiet(page);
    same(await played(page), ['sfx/pets/dragon_infinito@2']);
    same((await gestures(page)).map((one) => one.name), ['cheer']);
    await rested(page);
    await page.click('#familiar-art .pet-cry');
    await freeze(page, 175);
    if (!await page.locator('#familiar-art .pet-flash').count()) fail('sin destello');
    return page;
});
scene(VIVO, 'alumno-bestiario', ALL_SIZES, 'Las 15 en etapa 3. El familiar hace gestos distintos cada vez, y en la colección se mueve una sola a la vez.', async (size) => {
    await prepare(size);
    const page = await live(`prueba.${size}`, size);
    await expectText(page, '.pets-count', '15 / 15 especies');
    const delays = await page.locator('#pet-grid .pixels').evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).animationDelay));
    if (new Set(delays).size < 10) fail(`respiran a compás: ${delays}`);
    const seen = [];
    for (let i = 0; i < 9; i++) {
        // como quien sigue ahí: así no le da sueño
        await page.keyboard.press('Shift');
        await page.clock.fastForward(20000);
        await page.waitForFunction((n) => window.gestures.filter(({ where }) => where === 'companion').length > n, i);
        await rested(page);
        seen.push(...await gestures(page).then((list) => list.slice(seen.length)));
    }
    const hero = seen.filter(({ where }) => where === 'companion').map(({ name }) => name);
    if (hero.some((name, i) => name === hero[i - 1]) || new Set(hero).size < 3) fail(`gestos repetidos: ${hero}`);
    const crowd = seen.filter(({ where }) => where === 'pet-grid');
    if (size === 1280 && !crowd.length) fail('nadie se movió en la colección');
    if (crowd.some(({ together, emote }) => together > 1 || emote)) fail(`demasiado movimiento en la colección: ${JSON.stringify(crowd)}`);
    return page;
});
scene(VIVO, 'bestiario-sueno', 390, 'Más de 45 segundos sin tocar nada: al familiar le da sueño («zZ», congelado).', async (size) => {
    const page = await live('bestia.coleccion', size);
    await page.clock.fastForward(16000);
    await page.waitForFunction(() => window.gestures.length > 0);
    await rested(page);
    if ((await gestures(page)).some(({ emote }) => emote === 'sleep')) fail('le dio sueño demasiado pronto');
    await page.clock.fastForward(46000);
    await page.waitForFunction(() => window.gestures.some(({ emote }) => emote === 'sleep'));
    await freeze(page, 450);
    return page;
});
scene(VIVO, 'bestiario-tocar', ALL_SIZES, 'Tocar al familiar en el Bestiario: grito, salto y destello.', async (size) => {
    const page = await live('bestia.coleccion', size);
    await listen(page);
    await page.click('#companion-art .pet-cry');
    await quiet(page);
    same(await played(page), ['sfx/pets/dragon_infinito@2']);
    await rested(page);
    await page.click('#companion-art .pet-cry');
    await freeze(page, 175);
    return page;
});
scene(VIVO, 'bestiario-ficha', ALL_SIZES, 'En la ficha se mueve la criatura del escenario, y lo de atrás se queda quieto.', async (size) => {
    const page = await live('bestia.coleccion', size);
    await page.click('[data-pet=zorro_grafito] .pet-face');
    await page.waitForSelector('#pet-dialog[open]');
    same((await gestures(page)).map(({ name, where }) => `${name}:${where}`), ['cheer:pet-dialog']);
    await rested(page);
    for (let i = 1; i <= 4; i++) {
        await page.clock.fastForward(20000);
        await page.waitForFunction((n) => window.gestures.length > n, i);
        await rested(page);
    }
    if ((await gestures(page)).some(({ where }) => where !== 'pet-dialog')) fail('se movió algo detrás de la ficha');
    return page;
});
scene(VIVO, 'bestiario-pausa', ALL_SIZES, 'En pausa no hay respiración ni gestos, tampoco al tocarla; el grito sí suena. Al quitarla, siguen.', async (size) => {
    const page = await live('bestia.coleccion', size);
    await page.click('#companion-art .pet-cry');
    await page.click('#pet-pause');
    // la pausa corta también el gesto a medias
    await rested(page);
    const before = (await gestures(page)).length;
    await listen(page);
    await page.click('#companion-art .pet-cry');
    await quiet(page);
    await page.clock.fastForward(60000);
    await page.clock.fastForward(60000);
    if ((await gestures(page)).length !== before) fail('hubo gestos en pausa');
    const running = await page.evaluate(() => document.getAnimations().filter((animation) => animation.playState === 'running').length);
    if (running) fail(`${running} animaciones en marcha en pausa`);
    await page.click('#pet-pause');
    await page.clock.fastForward(20000);
    await page.waitForFunction((n) => window.gestures.length > n, before);
    await page.click('#pet-pause');
    return page;
});
scene(VIVO, 'bestiario-segundo-plano', 390, 'Con la pestaña en segundo plano no corre nada; al volver, sigue sin juntar los gestos perdidos.', async (size) => {
    const page = await live('bestia.coleccion', size);
    const hide = (hidden) => page.evaluate((value) => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => value });
        document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
    await hide(true);
    for (let i = 0; i < 5; i++) await page.clock.fastForward(60000);
    if ((await gestures(page)).length) fail('hubo gestos con la pestaña oculta');
    await hide(false);
    await page.clock.fastForward(5000);
    if ((await gestures(page)).length) fail('los juntó al volver');
    await page.clock.fastForward(15000);
    await page.waitForFunction(() => window.gestures.length > 0);
    await rested(page);
    return page;
});
scene(VIVO, 'bestiario-reducido', ALL_SIZES, 'Con movimiento reducido: ni respiración, ni gestos, ni símbolos. Tocarla sigue sonando.', async (size) => {
    const page = await live('bestia.coleccion', size, { reducedMotion: 'reduce' });
    await listen(page);
    await page.click('#companion-art .pet-cry');
    await quiet(page);
    same(await played(page), ['sfx/pets/dragon_infinito@2']);
    for (let i = 0; i < 3; i++) await page.clock.fastForward(60000);
    if ((await gestures(page)).length) fail('hubo gestos con movimiento reducido');
    await still(page);
    const frames = await page.locator('.is-pet .pixels').evaluateAll((nodes) => [...new Set(nodes.map((node) => getComputedStyle(node).backgroundPositionX))]);
    same(frames, ['0px']);
    return page;
});
scene(VIVO, 'cofre-del-profe', 390, 'Un cofre dado desde el panel se abre como cualquiera y dice de dónde vino.', async (size) => {
    await prepare(size);
    const page = await live(`prueba.${size}`, size, { reducedMotion: 'reduce' });
    await page.click('#chests-open');
    await page.waitForSelector(CELEBRATION);
    if (!(await page.locator(CELEBRATION).innerText()).includes('Te lo dio el profe.')) fail('no dice de dónde vino');
    return page;
});
scene(VIVO, 'recorrido', ALL_SIZES, 'dev/bestiary-tour.html: los botones para disparar cada gesto y cada símbolo sobre cualquier especie y etapa.', async (size) => {
    const page = await open(size, MOVING);
    await page.goto(`${BASE}/dev/bestiary-tour.html`);
    await watchGestures(page);
    await page.getByLabel('Especie').selectOption('quimera_grimorio');
    for (const name of ['Saltito', 'Ladeo', 'Sacudida', 'Doble bote', 'Flotar', 'Al tocarla', 'Estrella', 'Corazón', 'Nota', 'Sueño']) {
        await page.getByRole('button', { name, exact: true }).click();
        await page.waitForSelector('#try-stage [data-gesture]');
        await rested(page);
    }
    if ((await gestures(page)).length !== 10) fail('algún botón no dispara nada');
    await page.getByRole('button', { name: 'Sacudida', exact: true }).click();
    await freeze(page, 210);
    return page;
});

// ---------- Hábitats, ficha, experiencia y filtro ----------
const HABITATS = 'bestiario-habitats';
// las cuatro rarezas y todos los momentos de la barra: creciendo, a punto, lista en la 1 y en la 2, y al máximo
await collector('habitat', 'Nadia', {
    pets: [['ajolote_tinta', 1, 0, 1], ['buho_papiro', 3, 700, 4], ['zorro_grafito', 2, 390, 2], ['tortuga_abaco', 1, 149, 1],
        ['can_tricefalo', 1, 150, 1], ['tigre_cuarzo', 3, 900, 2], ['serpiente_fractal', 2, 310, 1],
        ['fenix_margen', 1, 90, 1], ['golem_angulos', 2, 700, 1], ['dragon_infinito', 2, 420, 1]],
    chests: [],
});
const XP_TEXT = {
    ajolote_tinta: 'Faltan 150 XP', buho_papiro: 'Etapa máx.', zorro_grafito: 'Faltan 310 XP', tortuga_abaco: 'Falta 1 XP', can_tricefalo: '¡Evoluciona!',
    tigre_cuarzo: 'Etapa máx.', serpiente_fractal: 'Faltan 390 XP', fenix_margen: 'Faltan 60 XP', golem_angulos: '¡Evoluciona!', dragon_infinito: 'Faltan 280 XP',
};
/** Los fondos cargaron y van a la misma escala que la criatura. */
async function painted(page, where) {
    await page.waitForFunction((selector) => {
        const images = [...document.querySelectorAll(`${selector} .habitat img`)];
        return images.length && images.every((image) => image.complete && image.naturalWidth === 160);
    }, where);
    const off = await page.locator(`${where} .scene:has(.habitat), ${where}.scene:has(.habitat)`).evaluateAll((nodes) => nodes.filter((node) => {
        const unit = node.querySelector('.sprite').offsetWidth / 64;
        return node.querySelector('.habitat img').offsetWidth !== unit * 160 || !Number.isInteger(unit);
    }).length);
    if (off) fail(`${off} fondos a otra escala que su criatura`);
}
async function sheetOf(page, key) {
    await page.click(`[data-pet=${key}] .pet-face`);
    await page.waitForSelector('#pet-dialog[open]');
    return page.locator('#pet-dialog');
}
const inspected = (page) => page.locator('#pet-dialog-scene .sprite .pixels').evaluate((node) => /pets\/(\w+)\.webp/.exec(node.style.backgroundImage)[1]);

scene(HABITATS, 'coleccion', ALL_SIZES, 'La colección: hábitat y barra de experiencia solo en las que ya tiene, con el color de su rareza. Las que faltan, en su pedestal liso.', async (size) => {
    const page = await petsPage('habitat', size);
    await painted(page, '#pet-grid');
    const cells = await page.locator('.pet').evaluateAll((nodes) => nodes.map((node) => ({
        key: node.dataset.pet,
        owned: node.matches('.is-owned'),
        habitat: Boolean(node.querySelector('.habitat')),
        text: node.querySelector('.xp-text')?.textContent,
        bar: node.querySelector('[role=progressbar]')?.getAttribute('aria-valuetext'),
        width: node.querySelector('.xp-bar span') && Math.round(100 * node.querySelector('.xp-bar span').offsetWidth / node.querySelector('.xp-bar').offsetWidth),
        fill: node.querySelector('.xp-bar span') && getComputedStyle(node.querySelector('.xp-bar span')).backgroundColor,
        color: getComputedStyle(node.querySelector('.pet-rarity')).color,
        height: node.querySelector('.xp-bar')?.offsetHeight,
        nested: node.querySelectorAll('button button').length,
    })));
    for (const cell of cells) {
        if (cell.owned !== cell.habitat || cell.owned !== Boolean(cell.bar) || cell.nested) fail(`mal armada: ${JSON.stringify(cell)}`);
        if (!cell.owned) continue;
        if (cell.text !== XP_TEXT[cell.key]) fail(`${cell.key} dice «${cell.text}»`);
        if (cell.fill !== cell.color || cell.height !== 6) fail(`${cell.key}: barra ${cell.fill} de ${cell.height} px`);
        const said = /(\d+) %$/.exec(cell.bar)?.[1] ?? '100';
        if (Math.abs(cell.width - said) > 1) fail(`${cell.key}: la barra va al ${cell.width} % y dice ${said} %`);
    }
    if (cells.filter(({ owned }) => owned).length !== 10) fail('no son 10');
    return page;
});
scene(HABITATS, 'filtro-ciclo', ALL_SIZES, 'El botón de rareza en «Rara»: una vuelta completa sin que se mueva nada, y con el teclado.', async (size) => {
    const page = await petsPage('habitat', size);
    const place = () => page.locator('#filter-rarity, #filter-state button').evaluateAll((nodes) => nodes.map((node) => {
        const box = node.getBoundingClientRect();
        return [box.left, box.top + scrollY, box.width].map(Math.round).join();
    }).join(' '));
    const start = await place();
    await page.focus('#filter-rarity');
    const wanted = [['Común', 'Rara', 5], ['Rara', 'Épica', 4], ['Épica', 'Mítica', 4], ['Mítica', 'Todas', 2], ['Todas', 'Común', 15], ['Común', 'Rara', 5], ['Rara', 'Épica', 4]];
    for (const [now, next, n] of wanted) {
        await page.keyboard.press('Enter');
        same(await page.locator('#filter-rarity').getAttribute('aria-label'), `Filtrar por rareza: ${now}. Pulsa para cambiar a ${next}.`);
        await expectText(page, '#collection-status', `Rareza: ${now}. ${n} especies.`);
        if (await page.locator('.pet').count() !== n) fail(`${now}: no son ${n}`);
        if (await place() !== start) fail(`${now}: se movieron los filtros`);
    }
    await page.locator('#collection-title').scrollIntoViewIfNeeded();
    return page;
});
scene(HABITATS, 'filtro-mitica', ALL_SIZES, 'Míticas obtenidas: el botón de rareza junto con los de estado.', async (size) => {
    const page = await petsPage('habitat', size);
    await toRarity(page, 'Mítica');
    await page.click('#filter-state [data-state=owned]');
    await expectText(page, '#collection-status', 'Rareza: Mítica. 1 especie.');
    if (await page.locator('.pet').count() !== 1) fail('no filtra');
    return page;
});
scene(HABITATS, 'filtro-vacio', ALL_SIZES, 'Sin coincidencias: lo explica y ofrece «Ver todas» (al pulsarlo vuelven las 15).', async (size) => {
    const page = await petsPage('bestia.lista', size);
    const empty = async () => {
        await toRarity(page, 'Mítica');
        await page.click('#filter-state [data-state=owned]');
        await expectText(page, '#collection-none-text', 'Aún no tienes especies míticas.');
    };
    await empty();
    await page.click('#collection-reset');
    if (await page.locator('.pet').count() !== 15 || await page.locator('#filter-rarity-name').innerText() !== 'Todas') fail('no vuelve a todas');
    if (await page.evaluate(() => document.activeElement.id) !== 'filter-rarity') fail('pierde el foco');
    await empty();
    return page;
});
scene(HABITATS, 'ficha', ALL_SIZES, 'La carta de la equipada: la criatura en grande en su fondo vertical, en la etapa más alta que alcanzó, con su barra y la tira de etapas.', async (size) => {
    const page = await petsPage('habitat', size, MOVING);
    const sheet = await sheetOf(page, 'dragon_infinito');
    await page.waitForFunction(() => document.querySelector('.card-art').naturalWidth === 120);
    const text = await sheet.innerText();
    for (const part of ['Dragón de las Series', 'Dragón del Infinito', 'Mítica', 'todavía se está dibujando', 'Etapa 2', '420 / 700 XP', 'Encontrada 1 vez', 'Equipada']) {
        if (!text.includes(part)) fail(`falta «${part}»: ${text}`);
    }
    same(await inspected(page), 'dragon_infinito_s2');
    const wide = await page.locator('#pet-dialog-scene .sprite').evaluate((node) => node.offsetWidth);
    if (wide !== (size === 360 ? 160 : 192)) fail(`mide ${wide} px`);
    if (!await page.locator('#pet-dialog-stages [data-stage="3"]').isDisabled()) fail('deja elegir una etapa sin alcanzar');
    if (!await page.locator('#pet-dialog-equip').isDisabled()) fail('ofrece equipar a la equipada');
    if (await page.locator('#pet-dialog').getAttribute('aria-modal') !== 'true') fail('sin aria-modal');
    await rested(page);
    return page;
});
for (const stage of [1, 2, 3]) {
    scene(HABITATS, `ficha-etapa-${stage}`, ALL_SIZES, `La tira de etapas: al tocar la ${stage}, el escenario la enseña con su nombre y suena en su tono.`, async (size) => {
        const page = await petsPage('habitat', size, MOVING);
        await listen(page);
        await watchGestures(page);
        await sheetOf(page, 'tigre_cuarzo');
        await quiet(page);
        same(await inspected(page), 'tigre_cuarzo_s3');
        await page.click(`#pet-dialog-stages [data-stage="${stage}"]`);
        await quiet(page);
        same(await inspected(page), `tigre_cuarzo_s${stage}`);
        same(await page.locator('#pet-dialog-title').innerText(), ['Cachorro de Cuarzo', 'Tigre Tallado', 'Tigre Prismático'][stage - 1]);
        same(await page.locator('#pet-dialog-stages button').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('aria-pressed'))), [1, 2, 3].map((n) => String(n === stage)));
        // y tocar a la grande vuelve a sonar en esa misma etapa
        await page.click('#pet-dialog-scene .pet-cry');
        await quiet(page);
        same(await played(page), ['sfx/pets/tigre_cuarzo@3', `sfx/pets/tigre_cuarzo@${stage}`, `sfx/pets/tigre_cuarzo@${stage}`]);
        same((await gestures(page)).map(({ name, where }) => `${name}:${where}`), Array(3).fill('cheer:pet-dialog'));
        await expectText(page, '#pet-dialog-xp .xp-text', 'Etapa máxima');
        await rested(page);
        return page;
    });
}
scene(HABITATS, 'ficha-lista', ALL_SIZES, 'Ficha de una que ya puede evolucionar y no está equipada: aparece «Evolucionar».', async (size) => {
    const page = await petsPage('habitat', size);
    await sheetOf(page, 'golem_angulos');
    await page.waitForFunction(() => document.querySelector('.card-art').naturalWidth === 120);
    await expectText(page, '#pet-dialog-xp .xp-text', '¡Ya puede evolucionar!');
    if (!await page.locator('#pet-dialog-evolve').isVisible() || await page.locator('#pet-dialog-equip').isDisabled()) fail('faltan acciones');
    return page;
});
scene(HABITATS, 'ficha-sin-descubrir', ALL_SIZES, 'Ficha de una sin descubrir: silueta de la etapa 1 en la niebla, sin nombre, historia ni hábitat.', async (size) => {
    const page = await petsPage('habitat', size, MOVING);
    await listen(page);
    const sheet = await sheetOf(page, 'quimera_grimorio');
    const text = await sheet.innerText();
    if (/quimera|grimorio/i.test(text) || await sheet.locator('.card-art, .pet-cry').count()) fail(`revela algo: ${text}`);
    same(await inspected(page), 'quimera_grimorio_s1');
    for (const id of ['xp', 'stages', 'facts', 'equip', 'evolve']) if (await page.locator(`#pet-dialog-${id}`).isVisible()) fail(`sobra ${id}`);
    const [close, dialog] = await sheet.evaluate((node) => [node.querySelector('[data-close]').offsetWidth, node.querySelector('#pet-dialog .pet-card').offsetWidth]);
    if (close < dialog) fail('«Cerrar» queda a medias');
    await page.waitForTimeout(300);
    if ((await played(page)).length) fail('suena sin haberla descubierto');
    return page;
});
await collector('habitat.crece', 'Olga', { pets: [['can_tricefalo', 1, 150, 1], ['zorro_grafito', 1, 20, 1]], equipped: 'zorro_grafito', chests: [] });
scene(HABITATS, 'ficha-evoluciona', 390, 'Evolucionar desde la ficha a una que no está equipada: la celebra y la colección ya la enseña en la etapa 2.', async (size) => {
    const page = await petsPage('habitat.crece', size);
    await sheetOf(page, 'can_tricefalo');
    await page.click('#pet-dialog-evolve');
    await page.waitForSelector(CELEBRATION);
    if (!(await page.locator(CELEBRATION).innerText()).includes('Can de Tres Miradas')) fail('no dice en qué evolucionó');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.querySelector('[data-pet=can_tricefalo] .xp-text').textContent === 'Faltan 550 XP');
    if (!await page.locator('[data-pet=zorro_grafito].is-equipped').count()) fail('cambió de familiar');
    return page;
});
scene(HABITATS, 'ficha-teclado', [360, 1280], 'Con el teclado: Enter abre la ficha, el foco no sale de ella, Escape la cierra y vuelve a la misma criatura; «Equipar» es otro botón.', async (size) => {
    const page = await petsPage('habitat', size);
    const where = () => page.evaluate(() => document.activeElement.closest('dialog, [data-pet]')?.id || document.activeElement.className);
    await page.focus('[data-pet=zorro_grafito] .pet-face');
    await page.keyboard.press('Tab');
    same(await where(), 'button-secondary pet-equip');
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Enter');
    await page.waitForSelector('#pet-dialog[open]');
    for (let i = 0; i < 9; i++) {
        const now = await page.evaluate(() => document.activeElement === document.body || Boolean(document.activeElement.closest('#pet-dialog')));
        if (!now) fail('el foco se escapa de la ficha');
        await page.keyboard.press('Tab');
    }
    await page.keyboard.press('Escape');
    await page.waitForSelector('#pet-dialog[open]', { state: 'detached' }).catch(() => fail('Escape no la cierra'));
    if (!await page.evaluate(() => document.activeElement.matches('[data-pet=zorro_grafito] .pet-face'))) fail('no devuelve el foco');
    await page.keyboard.press('Enter');
    await page.waitForSelector('#pet-dialog[open]');
    await page.focus('#pet-dialog-stages [data-stage="1"]');
    await page.keyboard.press('Space');
    same(await inspected(page), 'zorro_grafito_s1');
    return page;
});
scene(HABITATS, 'inicio', ALL_SIZES, 'Inicio: el familiar en su hábitat, fundido con el fondo de la página.', async (size) => {
    const page = await home('habitat', size);
    await painted(page, '#familiar-art');
    return page;
});
for (const [name, key, stage] of [['claro', 'buho_papiro', 3], ['fuego', 'fenix_margen', 1]]) {
    await collector(`habitat.${name}`, 'Pía', { pets: [[key, stage, stage === 3 ? 700 : 90, 1]], equipped: key, chests: [] });
    scene(HABITATS, `inicio-${name}`, 360, `El mismo lugar del inicio con otra criatura: ${key}.`, async (size) => {
        const page = await home(`habitat.${name}`, size);
        await painted(page, '#familiar-art');
        return page;
    });
}
scene(HABITATS, 'galeria', ALL_SIZES, 'dev/bestiary-tour.html con «Con su hábitat» marcado: las 15 especies y sus tres etapas.', async (size) => {
    const page = await open(size);
    await page.goto(`${BASE}/dev/bestiary-tour.html`);
    await page.getByLabel('Con su hábitat').check();
    await painted(page, '#species');
    return page;
});

// ---------- Inicio: familiar sin caja, Bestiario y niveles ----------
const NIVELES = 'inicio-familiar-niveles';
/** Alumno con esos puntos y, si se dice, un familiar [clave, etapa, experiencia]. */
async function leveled(username, name, points, pet = null, { gender = 'female', chests = [] } = {}) {
    const id = await student(username, name, { gender });
    await assignDeck(id, ALGEBRA);
    if (points) await reward(id, 'points', points);
    if (pet) await bestiary(id, { pets: [pet], equipped: pet[0], chests });
    return id;
}
/** La placa, la barra y lo que se lee del nivel dicen lo mismo. */
async function expectLevel(page, level, hint, percent) {
    await expectText(page, '#level-badge', `Nivel ${level}`);
    await expectText(page, '#level-hint', hint);
    const bar = await page.locator('#level-bar').evaluate((node) => ({
        now: node.getAttribute('aria-valuenow'),
        text: node.getAttribute('aria-valuetext'),
        drawn: Math.round(100 * node.firstElementChild.offsetWidth / node.offsetWidth),
    }));
    if (Number(bar.now) !== percent || bar.text !== `Nivel ${level}. ${hint}` || Math.abs(bar.drawn - percent) > 1) fail(`la barra del nivel dice ${JSON.stringify(bar)}, no ${percent}`);
}
/**
 * El hábitat no deja ver su rectángulo: sin la criatura, todo su contorno es el color de la
 * página, y hacia adentro el color cambia poco a poco. Mide los píxeles de verdad.
 */
async function seamless(page, selector) {
    await page.addStyleTag({ content: '.familiar-art .pet-cry, .familiar > .pet-pause { visibility: hidden }' });
    const boxes = await page.locator(selector).all();
    for (const [index, box] of boxes.entries()) {
        const url = `data:image/png;base64,${(await box.screenshot({ animations: 'disabled' })).toString('base64')}`;
        const worst = await page.evaluate(async (src) => {
            const image = new Image();
            image.src = src;
            await image.decode();
            const { width, height } = image;
            const context = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d');
            context.drawImage(image, 0, 0);
            const { data } = context.getImageData(0, 0, width, height);
            const away = (x, y) => Math.max(...[0, 1, 2].map((i) => Math.abs(data[(y * width + x) * 4 + i] - 0x19)));
            const edge = Math.max(width, height) / 100;
            let [frame, near] = [0, 0];
            for (let y = 0; y < height; y++) {
                for (let x = 0; x < width; x++) {
                    const depth = Math.min(x, y, width - 1 - x, height - 1 - y);
                    if (depth < 1) frame = Math.max(frame, away(x, y));
                    else if (depth < edge) near = Math.max(near, away(x, y));
                }
            }
            return { frame, near };
        }, url);
        // 2 de 255: el redondeo cuando la caja cae en medio píxel
        if (worst.frame > 2 || worst.near > 8) fail(`se nota la orilla del hábitat ${index}: ${JSON.stringify(worst)}`);
    }
    await page.locator('style').last().evaluate((node) => node.remove());
}

await leveled('nivel.uno', 'Iker', 0, null, { gender: 'male' });
await leveled('nivel.tortuga', 'Renata', 120, ['tortuga_abaco', 1, 0], { chests: [['pergamino', 'daily']] });
await leveled('nivel.buho', 'Camila', 1180, ['buho_papiro', 3, 700]);
await leveled('nivel.quimera', 'Regina', 2900, ['quimera_grimorio', 3, 760], { chests: [['mitico', 'daily'], ['astral', 'daily'], ['cuarzo', 'daily']] });
await leveled('nivel.casi', 'Bruno', 3499, ['serpiente_fractal', 2, 700], { gender: 'male' });
await leveled('nivel.cien', 'Julia', 4120, ['dragon_infinito', 3, 900]);

scene(NIVELES, 'nuevo', ALL_SIZES, 'Alumno nuevo: Nivel 1 con la barra vacía, y el cofre de pergamino sin caja en lugar del familiar.', async (size) => {
    const page = await home('nivel.uno', size);
    await expectLevel(page, 1, 'Faltan 4 puntos para el nivel 2', 0);
    await expectText(page, '#familiar-hint', 'Termina tu primera sesión para conseguir tu primer familiar');
    for (const id of ['familiar-name', 'familiar-bar', 'familiar-chests', 'pet-pause']) if (await visible(page, `#${id}`)) fail(`sobra ${id}`);
    return page;
});
for (const [name, who, level, hint, percent, xp, pet, about] of [
    ['etapa-1', 'nivel.tortuga', 10, 'Faltan 6 puntos para el nivel 11', 66, '0 / 150 XP para la etapa 2', 'Tortuga Ábaco · Etapa 1 de 3', 'Trazadora Arcana, Nivel 10: familiar en la etapa 1, recién nacido, y un cofre por abrir.'],
    ['etapa-3', 'nivel.buho', 47, 'Faltan 8 puntos para el nivel 48', 77, 'Etapa máxima', 'Búho de Papiro · Etapa 3 de 3', 'Guardiana de la Ecuación, Nivel 47: familiar en su etapa máxima.'],
    ['etapa-3-mitica', 'nivel.quimera', 87, 'Faltan 2 puntos para el nivel 88', 95, 'Etapa máxima', 'Quimera del Grimorio · Etapa 3 de 3', 'Sabia Astral, Nivel 87: una mítica en la etapa 3 y tres cofres por abrir.'],
    ['nivel-99', 'nivel.casi', 99, 'Falta 1 punto para el nivel 100', 98, '¡Lista para evolucionar!', 'Serpiente Fractal · Etapa 2 de 3', 'A un punto del último rango: Nivel 99, y un familiar listo para evolucionar.'],
    ['nivel-100', 'nivel.cien', 100, 'Nivel máximo', 100, 'Etapa máxima', 'Dragón del Infinito · Etapa 3 de 3', 'Archimaga Matemática con 4120 puntos: el nivel se queda en 100, con la barra llena.'],
]) {
    scene(NIVELES, name, ALL_SIZES, about, async (size) => {
        const page = await home(who, size);
        await painted(page, '#familiar-art');
        await expectText(page, '#familiar-stage', pet);
        await expectText(page, '#familiar-hint', xp);
        await expectLevel(page, level, hint, percent);
        const side = size >= 960 ? 192 : 128;
        same(await page.locator('#familiar-art .sprite').evaluate((node) => [node.offsetWidth, node.offsetHeight]), [side, side]);
        // centrados de verdad: el dibujo, sus textos y el botón
        const off = await page.locator('#familiar-art, #familiar-name, #familiar-bar, .bestiary-link').evaluateAll((nodes) => nodes.map((node) => {
            const [box, main] = [node, document.querySelector('#familiar')].map((one) => one.getBoundingClientRect());
            return Math.abs(box.left + box.width / 2 - main.left - main.width / 2);
        }));
        if (Math.max(...off) > 1) fail(`descentrado: ${off}`);
        await seamless(page, '#familiar-art');
        return page;
    });
}
scene(NIVELES, 'tocar', ALL_SIZES, 'Tocar al familiar: su grito, un salto y el destello de su rareza sobre el hábitat (congelado a medio salto).', async (size) => {
    const page = await live('nivel.quimera', size, MOVING, homeReady);
    await listen(page);
    await page.click('#familiar-art .pet-cry');
    await quiet(page);
    same(await played(page), ['sfx/pets/quimera_grimorio@3']);
    await rested(page);
    await page.click('#familiar-art .pet-cry');
    await freeze(page, 175);
    if (!await page.locator('#familiar-art .pet-flash').count()) fail('sin destello');
    return page;
});
scene(NIVELES, 'pausa', ALL_SIZES, 'La pausa, en la esquina del hábitat: detiene la respiración y los gestos, y al tocarla la criatura solo suena.', async (size) => {
    const page = await live('nivel.buho', size, MOVING, homeReady);
    await page.click('#pet-pause');
    await listen(page);
    await page.click('#familiar-art .pet-cry');
    await quiet(page);
    same(await played(page), ['sfx/pets/buho_papiro@3']);
    await page.clock.fastForward(60000);
    if ((await gestures(page)).length) fail('hubo gestos en pausa');
    const [pause, art] = await page.evaluate(() => ['#pet-pause', '#familiar-art .sprite'].map((id) => document.querySelector(id).getBoundingClientRect().toJSON()));
    if (pause.left < art.right || pause.width < 44 || pause.height < 44) fail('la pausa estorba o es chica');
    return page;
});
scene(NIVELES, 'boton-foco', ALL_SIZES, 'El botón del Bestiario con el foco del teclado. Enter lleva a pets.html.', async (size) => {
    const page = await home('nivel.tortuga', size);
    const box = await page.locator('.bestiary-link').boundingBox();
    if (box.height < 44) fail(`mide ${box.height} px de alto`);
    await page.focus('#familiar-art .pet-cry');
    await page.keyboard.press('Tab');
    if (!await page.evaluate(() => document.activeElement.matches('.bestiary-link:focus-visible'))) fail('el foco no llega al botón');
    await page.keyboard.press('Enter');
    await petsReady(page);
    if (!page.url().endsWith('/pets.html')) fail(`llevó a ${page.url()}`);
    await page.goBack();
    await homeReady(page);
    await page.focus('#familiar-art .pet-cry');
    await page.keyboard.press('Tab');
    return page;
});
scene(NIVELES, 'habitats', ALL_SIZES, 'Los 15 hábitats con el fundido del inicio. Se mide que ningún contorno se distinga del fondo.', async (size) => {
    const page = await home('nivel.cien', size);
    await page.evaluate(async () => {
        const { SPECIES_KEYS, habitat, petSprite } = await import('/assets/js/bestiary.js');
        const list = document.createElement('div');
        list.style.cssText = 'display: grid; grid-template-columns: repeat(auto-fit, 320px); justify-content: center; gap: 8px; width: 100%';
        for (const [i, key] of SPECIES_KEYS.entries()) {
            list.insertAdjacentHTML('beforeend', `<div class="familiar-art scene" style="margin: 0">${habitat(key)}<span class="pet-cry">${petSprite(key, (i % 3) + 1)}</span></div>`);
        }
        document.querySelector('.site-nav').remove();
        document.querySelector('#home').replaceChildren(Object.assign(document.createElement('h1'), { textContent: 'Los 15 hábitats' }));
        document.body.append(list);
    });
    await page.waitForFunction(() => [...document.querySelectorAll('.habitat img')].every((image) => image.complete && image.naturalWidth === 160));
    await seamless(page, '.familiar-art');
    return page;
});
for (const [name, who, facts] of [
    ['panel', 'nivel.quimera', 'nivel.quimera, Sabia Astral, Nivel 87, 2900 puntos'],
    ['panel-nivel-100', 'nivel.cien', 'nivel.cien, Archimaga Matemática, Nivel 100, 4120 puntos'],
]) {
    scene(NIVELES, name, ALL_SIZES, `Panel, detalle del alumno: «${facts}».`, async (size) => {
        const page = await admin(size, 'alumnos', size === 1280 ? 900 : undefined);
        await openStudent(page, who);
        await expectText(page, '.student-facts', facts);
        return page;
    });
}
for (const size of ALL_SIZES) {
    withNews.add(await student(`nivel.prueba.${size}`, 'Prueba', { gender: 'male' }));
}
scene(NIVELES, 'de-1-a-100', ALL_SIZES, 'Con las herramientas de prueba, el profesor lo pasa a Archimago: el panel dice Nivel 100 al momento, y el alumno lo ve igual en su inicio.', async (size) => {
    const panel = await sandbox(`nivel.prueba.${size}`, size);
    await expectText(panel, '.student-facts', `nivel.prueba.${size}, Novicio del Cero, Nivel 1, 0 puntos`);
    await panel.selectOption('#student-sandbox select >> nth=1', { label: 'Archimago Matemático (3500 puntos)' });
    await press(panel, 'Aplicar rango');
    await said(panel, 'Pasó de Novicio del Cero a Archimago Matemático (+3500 puntos).');
    await expectText(panel, '.student-facts', `nivel.prueba.${size}, Archimago Matemático, Nivel 100, 3500 puntos`);
    if (panel.problems.length) fail(panel.problems.join());
    await panel.context().close();
    const page = await home(`nivel.prueba.${size}`, size);
    await expectLevel(page, 100, 'Nivel máximo', 100);
    return page;
});

// ---------- Inicio en tablet y computadora ----------
const ESCRITORIO = 'inicio-escritorio';
const WIDTHS = [360, 390, 768, 1024, 1280, 1440];

const escLider = await student('escritorio.lider', 'Alejandra', { gender: 'female' });
await assignCard(escLider, cards.sum);
await reviewed(escLider, cards.sum, 6, daysFrom(4));
await reward(escLider, 'points', 2900);
await reward(escLider, 'perfects', 3);
await reward(escLider, 'stars', 6);
await activeDays(escLider, week.slice(0, 4), 2);
await bothStars(escLider);
await unlock(escLider, SOME);
await bestiary(escLider, { pets: [['dragon_infinito', 3, 900]], equipped: 'dragon_infinito' });

/** Todo a la vez: aviso de novedades con cofre, cofre por abrir, 10 estrellas listas y tarjetas pendientes. */
const escOcupado = await student('escritorio.pendiente', 'Maximiliano', { gender: 'male' });
withNews.add(escOcupado);
for (const deckId of [FRACTIONS, ALGEBRA, THEORY]) await assignDeck(escOcupado, deckId);
await reward(escOcupado, 'points', 640, 'adjustment', 'Saldo inicial');
await reward(escOcupado, 'points', 15);
await reward(escOcupado, 'stars', 12);
await unlock(escOcupado, ['nudo_desatado']);
await bestiary(escOcupado, { pets: [['zorro_grafito', 2, 310]], equipped: 'zorro_grafito', chests: [['cuarzo', 'daily']] });

const escNovato = await student('escritorio.nuevo', 'Iker', { gender: 'male' });
await assignDeck(escNovato, ALGEBRA);
const escLargo = await student('escritorio.largo', 'María Fernanda Guadalupe', { gender: 'female' });
await assignDeck(escLargo, ALGEBRA);
await reward(escLargo, 'points', 3499);
await bestiary(escLargo, { pets: [['serpiente_fractal', 2, 700]], equipped: 'serpiente_fractal' });

/**
 * La composición que toca a ese ancho: una columna en el teléfono; parejas desde 700 px; dos columnas
 * desde 960, con la criatura a 3×.
 */
async function expectLayout(page) {
    const found = await page.evaluate(() => {
        const box = (selector) => {
            const node = document.querySelector(selector);
            const { left, right, top, width, height } = node?.getBoundingClientRect() ?? {};
            return width ? { left, right, top, width, height } : null;
        };
        const selectors = { main: '#home', identity: '.avatar', greeting: '#greeting', rank: '.rank-container', stars: '.total-stars-container',
            perfects: '.perfects-container', week: '.week-container', points: '.total-points-container', shop: '#shop-card', lessons: '#lessons-card',
            mates: '#classmates-card', latest: '#latest', familiar: '#familiar', news: '#news', sprite: '#familiar-art .sprite.is-pet' };
        return { width: innerWidth, ...Object.fromEntries(Object.entries(selectors).map(([name, selector]) => [name, box(selector)])) };
    });
    const { width, main, rank, stars, perfects, week, points, shop, lessons, mates, latest, familiar, news, sprite } = found;
    const near = (a, b) => Math.abs(a - b) <= 1;
    const wrong = [];
    const pair = (name, a, b) => {
        if (a && b && !(near(a.top, b.top) && near(a.height, b.height) && near(a.width, b.width) && b.left > a.right)) wrong.push(`${name} no van parejas`);
    };
    pair('estrellas y Perfects', stars, perfects);
    if (width < 700) {
        if (!(week.width > stars.width * 1.5 && points.top > week.top)) wrong.push('en el teléfono la semana y los puntos van a lo ancho');
        if (shop && lessons && !(lessons.top > shop.top)) wrong.push('en el teléfono la Tienda y las clases van apiladas');
    } else {
        pair('semana y puntos', week, points);
        pair('Tienda y clases', shop, lessons);
        if (mates && shop && lessons && !(near(mates.width, rank.width) && mates.top > shop.top)) wrong.push('Compañeros no ocupa su propia fila');
    }
    if (mates && lessons && !(mates.top > lessons.top)) wrong.push('Compañeros va después de las clases');
    if (sprite && sprite.width !== (width >= 960 ? 192 : 128)) wrong.push(`la criatura mide ${sprite.width}`);
    if (main.width > 1120) wrong.push(`el contenedor mide ${main.width}`);
    if (width >= 700 && width < 960 && !near(main.width, Math.min(width, 704))) wrong.push(`en tablet el contenedor mide ${main.width}`);
    if (width >= 960) {
        const gap = rank.left - (familiar?.right ?? found.greeting.right);
        if (gap < 31) wrong.push(`las columnas se juntan: ${gap}`);
        // rango, cifras, accesos y logros, de arriba abajo
        const order = [rank, stars, week, shop ?? week, latest ?? shop ?? week].map((one) => one.top);
        if (order.some((top, i) => i && top < order[i - 1])) wrong.push(`la columna derecha sale desordenada: ${order}`);
        if (news && !near(news.width, rank.right - (familiar?.left ?? found.greeting.left))) wrong.push('el aviso no va a todo lo ancho');
    } else if (shop && !(shop.top < rank.top)) {
        wrong.push('en una columna la Tienda va antes que el rango, como siempre');
    }
    if (wrong.length) fail(wrong.join('; '));
}
/** El inicio en viernes, con la criatura y su fondo ya pintados. */
async function desk(username, size, options) {
    const page = await open(size, options);
    await page.clock.setFixedTime(new Date(`${week[4]}T12:00:00-06:00`));
    await signIn(page, username);
    await page.waitForURL(/index\.html/);
    await homeReady(page);
    if (await page.locator('#familiar-art .habitat').count()) await painted(page, '#familiar-art');
    await expectLayout(page);
    return page;
}
/** Dónde caen las pestañas: deben ser las mismas en todas las páginas. */
const tabs = (page) => page.locator('.site-nav a').evaluateAll((links) => links.map((link) => {
    const { left, width, top, height } = link.getBoundingClientRect();
    return [left, width, top, height].map(Math.round).join(' ');
}));
scene(ESCRITORIO, 'sin-pendientes-etapa-3', WIDTHS, 'Sin tarjetas pendientes, familiar en la etapa 3, semana casi llena y últimos logros. Movimiento reducido: no hay botón de pausa.', async (size) => {
    const page = await desk('escritorio.lider', size);
    if (await visible(page, '#pet-pause')) fail('con movimiento reducido sobra la pausa');
    await seamless(page, '#familiar-art');
    return page;
});
scene(ESCRITORIO, 'pendientes-y-avisos', WIDTHS, 'Tarjetas pendientes con su botón, aviso de novedades arriba, un cofre por abrir y 10 estrellas listas en la Tienda.', async (size) => {
    const page = await desk('escritorio.pendiente', size);
    for (const id of ['news', 'start-study-session-btn', 'familiar-chests', 'shop-ready']) if (!await visible(page, `#${id}`)) fail(`falta ${id}`);
    return page;
});
scene(ESCRITORIO, 'nuevo-sin-mascota', WIDTHS, 'Alumno nuevo: Nivel 1, sin familiar (el cofre de pergamino) y sin logros.', async (size) => {
    const page = await desk('escritorio.nuevo', size);
    await expectText(page, '#level-badge', 'Nivel 1');
    return page;
});
scene(ESCRITORIO, 'nombre-largo', WIDTHS, 'Nombre de 24 letras: el saludo se parte por palabras y nada se sale.', async (size) => {
    const page = await desk('escritorio.largo', size);
    await seamless(page, '#familiar-art');
    return page;
});
scene(ESCRITORIO, 'pausa', WIDTHS, 'Con la pausa puesta: la criatura quieta y el botón en la esquina del hábitat.', async (size) => {
    const page = await desk('escritorio.lider', size, MOVING);
    await page.click('#pet-pause');
    if (await page.locator('#pet-pause').getAttribute('aria-pressed') !== 'true') fail('no quedó en pausa');
    await page.mouse.move(0, 0);
    return page;
});
scene(ESCRITORIO, 'vista-previa', [768, 1280], 'Vista previa de rango (?rank=7): sin familiar, Tienda ni clases; las columnas aguantan.', async (size) => {
    const page = await open(size);
    await page.goto(`${BASE}/index.html?rank=7`);
    await homeReady(page);
    return page;
});
for (const [name, path, ready] of [
    ['pets', 'pets.html', '#pets'], ['shop', 'shop.html', '#shop'], ['achievements', 'achievements.html', '#album'],
    ['lessons', 'lessons.html', '#lessons'], ['cards', 'cards.html', '#cards'],
]) {
    scene(ESCRITORIO, `otras-${name}`, 1280, `${path}: el header que comparte con el inicio, sin cambios y con las pestañas en el mismo sitio.`, async (size) => {
        const page = await desk('escritorio.lider', size);
        const before = await tabs(page);
        await page.goto(`${BASE}/${path}`);
        await page.waitForSelector(`${ready}[aria-busy=false]`);
        same(await tabs(page), before);
        if ((await page.locator('.site-nav').boundingBox()).width > 416) fail('la barra se ensanchó fuera del inicio');
        return page;
    });
}
scene(ESCRITORIO, 'teclado', WIDTHS, 'Orden de Tab, con aviso, estudiar, pausa, familiar, Bestiario, Tienda, clases, Compañeros y «Ver todos»: baja por la columna izquierda y luego por la derecha. La foto queda con el foco en la Tienda.', async (size) => {
    const page = await desk('escritorio.pendiente', size, MOVING);
    const names = ['Inicio', 'Logros', 'Mis tarjetas', 'news-open', 'avatar', 'start-study-session-btn', 'pet-pause', 'pet-cry', 'bestiary-link', 'shop-card', 'lessons-card', 'classmates-card', 'latest-all'];
    const seen = [];
    for (let i = 0; i < names.length; i++) {
        await page.keyboard.press('Tab');
        seen.push(await page.evaluate(() => {
            const node = document.activeElement;
            const { left, top } = node.getBoundingClientRect();
            const name = node.closest('.site-nav') ? node.textContent : node.id || node.classList[0];
            return { name, left: left + scrollX, top: top + scrollY, column: node.closest('.home-progress') ? 1 : 0, ring: getComputedStyle(node).outlineStyle };
        }));
    }
    same(seen.map((one) => one.name), names);
    if (seen.some((one) => one.ring === 'none')) fail('algo recibe el foco sin que se vea');
    // lo que se ve va en el mismo orden: en dos columnas, cada una de arriba abajo
    const columns = size >= 960 ? [0, 1] : [null];
    for (const column of columns) {
        const part = seen.slice(3).filter((one) => column === null || one.column === column);
        if (part.some((one, i) => i && one.top < part[i - 1].top - 1)) fail(`el foco salta hacia arriba: ${part.map((one) => `${one.name}@${Math.round(one.top)}`)}`);
    }
    for (let i = 0; i < 3; i++) await page.keyboard.press('Shift+Tab');
    if (!await page.evaluate(() => document.activeElement.id === 'shop-card')) fail('hacia atrás no vuelve a la Tienda');
    return page;
});
scene(ESCRITORIO, 'anchos-limite', 1280, 'El mismo inicio pasando por 320, 699, 700, 959, 960, 1199, 1200 y 1920 px: en cada uno, su composición y sin desbordes.', async (size) => {
    const page = await desk('escritorio.pendiente', size);
    for (const width of [320, 699, 700, 959, 960, 1199, 1200, 1920]) {
        await page.setViewportSize({ width, height: 900 });
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        if (overflow > 0) fail(`a ${width} px se desborda ${overflow}`);
        await expectLayout(page).catch((error) => fail(`a ${width} px: ${error.message}`));
    }
    await page.setViewportSize({ width: 1280, height: 800 });
    return page;
});
scene(ESCRITORIO, 'habitats-3x', [1024, 1280], 'Los 15 hábitats a 3× y recortados a la columna: se mide que ninguno deje ver su orilla.', async (size) => {
    const page = await desk('escritorio.lider', size);
    const keys = await page.evaluate(async () => (await import('/assets/js/bestiary.js')).SPECIES_KEYS);
    for (const [i, key] of keys.entries()) {
        await page.evaluate(async ([species, stage]) => {
            const { habitat, petSprite } = await import('/assets/js/bestiary.js');
            document.querySelector('#familiar-art').innerHTML = `${habitat(species)}<span class="pet-cry">${petSprite(species, stage)}</span>`;
        }, [key, (i % 3) + 1]);
        await painted(page, '#familiar-art');
        await seamless(page, '#familiar-art').catch((error) => fail(`${key}: ${error.message}`));
    }
    return page;
});

// ---------- Tienda, Polvo Estelar y tarjetas de 10 estrellas ----------
const TIENDA = 'tienda-polvo-estelar';
/** Cuenta con esas estrellas de clase, Polvo Estelar regalado y tarjetas ya canjeadas, en orden. */
async function shopper(username, { stars = 0, dust = 0, blocks = [], name = 'Sara', beasts = null } = {}) {
    const id = await student(username, name, { gender: 'female' });
    await assignDeck(id, ALGEBRA);
    if (beasts) await bestiary(id, beasts);
    if (stars) await reward(id, 'stars', stars);
    if (dust) await asProfessor('select admin_grant_stardust($1, $2)', id, dust);
    for (const [choice, note] of blocks) {
        const [{ r }] = await asUser(id, 'select redeem_star_block($1) as r', choice);
        if (note !== undefined) await asProfessor('select admin_settle_star_redemption($1, $2)', r.id, note);
    }
    return id;
}
const shopReady = (page) => page.waitForSelector('#shop[aria-busy=false]');
async function shopPage(username, size, options) {
    const page = await home(username, size, options);
    await page.goto(`${BASE}/shop.html`);
    await shopReady(page);
    return page;
}
const tap = (page, name, root = '#shop') => page.locator(root).getByRole('button', { name, exact: true }).click();
/** El aviso que se ve: el del diálogo abierto, si lo hay, o el de la página. */
const toasted = (page, text) => page.waitForFunction((wanted) => document.querySelector('.toast.is-shown')?.textContent === wanted, text)
    .catch(async () => fail(`el aviso dice «${await page.locator('.toast').allInnerTexts()}», no «${text}»`));
/** Toca el precio de un artículo; purchase() además confirma. */
const tapPrice = (page, key, root = '#shop') => page.locator(`${root} #buy-${key}`).click();
const purchase = async (page, key) => {
    await tapPrice(page, key);
    await page.click('.shop-dialog #buy-yes');
};
const balance = async (page, amount) => {
    await expectText(page, '#stardust-balance', `${amount} de Polvo Estelar`);
    // el saldo, arriba a la derecha: entero, sin tocar el título ni salirse
    const [pill, title] = await page.evaluate(() => ['#stardust-balance', '#shop-title'].map((id) => document.querySelector(id).getBoundingClientRect().toJSON()));
    const width = page.viewportSize().width;
    if (pill.left < title.right + 8 || pill.right > width || pill.height > 52 || pill.top < 0) fail(`el saldo se encima: ${JSON.stringify([pill, title])}`);
};
const focused = (page) => page.evaluate(() => document.activeElement.textContent.trim());
const perSize = async (name, options) => { for (const size of ALL_SIZES) await shopper(`${name}.${size}`, options); };

await shopper('tienda.nueva', { stars: 7 });
scene(TIENDA, 'inicio', ALL_SIZES, 'Inicio de quien lleva 7 estrellas: la tarjeta «Tienda» con su saldo, sin aviso.', async (size) => {
    const page = await home('tienda.nueva', size);
    await expectText(page, '#shop-card', 'Tienda 0 de Polvo Estelar');
    await expectText(page, '#stars-hint', '7 en tu tarjeta');
    if (await page.locator('.site-nav a').count() !== 3) fail('hay otra pestaña');
    return page;
});
await shopper('tienda.lista', { stars: 12, dust: 35 });
scene(TIENDA, 'inicio-listo', ALL_SIZES, 'Inicio con 12 estrellas: «¡Tienes 10 estrellas listas! Elige tu premio», y el toque lleva a la Tienda.', async (size) => {
    const page = await home('tienda.lista', size);
    await expectText(page, '#shop-ready', '¡Tienes 10 estrellas listas! Elige tu premio');
    await page.click('#shop-card');
    await shopReady(page);
    if (!await visible(page, '#ready')) fail('la Tienda no ofrece la tarjeta');
    await page.goBack();
    await homeReady(page);
    return page;
});
await shopper('tienda.historia', { stars: 34, blocks: [['physical_reward', 'Paleta y calcomanía'], ['stardust', null], ['stardust']] });
scene(TIENDA, 'inicio-canjeadas', ALL_SIZES, 'Inicio de quien ya canjeó 3 tarjetas: «Estrellas totales» sigue en 34 y el detalle dice cuántas canjeó.', async (size) => {
    const page = await home('tienda.historia', size);
    await expectText(page, '#stars-amount', '34');
    await expectText(page, '#stars-hint', '4 en tu tarjeta, 30 canjeadas');
    return page;
});
scene(TIENDA, 'sin-saldo', ALL_SIZES, 'La Tienda sin Polvo: 7 de 10 estrellas, y los precios apagados pero legibles.', async (size) => {
    const page = await shopPage('tienda.nueva', size);
    await balance(page, 0);
    await expectText(page, '.growing-figure', 'Tarjeta #1 7 / 10 estrellas');
    await expectText(page, '#growing-note', 'Te faltan 3 estrellas para elegir entre 100 de Polvo Estelar y un premio en clase.');
    const labels = await page.locator('.price-button').evaluateAll((all) => all.map((one) => `${one.textContent}|${one.getAttribute('aria-label')}|${one.disabled || one.hasAttribute('aria-disabled')}`));
    same(labels, [['Cofre de Pergamino', 25], ['Cofre de Cuarzo', 40], ['Cofre Astral', 60], ['Cofre Mítico', 100], ['5 de Esencia', 5], ['30 de Esencia', 25], ['150 de Esencia', 100]]
        .map(([name, price]) => `${price}|Comprar ${name} por ${price} de Polvo Estelar. Te faltan ${price}.|false`));
    return page;
});
scene(TIENDA, 'tarjeta-lista', ALL_SIZES, '12 estrellas: la tarjeta #1 completa con sus dos opciones, y la #2 empezada.', async (size) => {
    const page = await shopPage('tienda.lista', size);
    await balance(page, 35);
    await expectText(page, '#ready h3', '¡Juntaste 10 estrellas! (Tarjeta #1)');
    await expectText(page, '.growing-figure', 'Tarjeta #2 2 / 10 estrellas');
    return page;
});
for (const [key, name, question, detail] of [
    ['polvo', 'Convertir en 100 Polvo Estelar', '¿Convertir la tarjeta #1 en 100 de Polvo Estelar?', 'Al convertirla, esta tarjeta física #1 ya no vale por premio en clase.'],
    ['premio', 'Pedir premio real', '¿Pedir el premio real de la tarjeta #1?', 'Tu profesor verá tu solicitud para entregarte el premio en clase.'],
]) {
    scene(TIENDA, `confirmar-${key}`, ALL_SIZES, `«${name}» pide confirmar ahí mismo. «Cancelar» devuelve el foco a la opción.`, async (size) => {
        const page = await shopPage('tienda.lista', size);
        await tap(page, name);
        await expectText(page, '#ready .confirm-question', question);
        await expectText(page, '#ready .shop-note', detail);
        await tap(page, 'Cancelar');
        same(await focused(page), name);
        await tap(page, name);
        return page;
    });
}
await perSize('tienda.polvo', { stars: 10 });
const converted = async (size) => {
    const page = await shopPage(`tienda.polvo.${size}`, size, { reducedMotion: 'no-preference' });
    if (await visible(page, '#ready')) {
        await tap(page, 'Convertir en 100 Polvo Estelar');
        // doble toque: una sola tarjeta
        await page.locator('#ready-yes').dblclick();
        await toasted(page, '+100 de Polvo Estelar. Tu profe tachará la tarjeta #1.');
    }
    await balance(page, 100);
    return page;
};
scene(TIENDA, 'convertida', ALL_SIZES, 'Con 10 estrellas y doble toque en «Sí, convertir»: 100 de Polvo Estelar arriba a la derecha, una sola tarjeta, por tachar en clase.', async (size) => {
    const page = await converted(size);
    await expectText(page, '#redeemed-list li', 'Tarjeta #1 100 de Polvo Estelar Canjeada en la app — tachar tarjeta');
    await expectText(page, '.growing-figure', 'Tarjeta #2 0 / 10 estrellas');
    return page;
});
await shopper('tienda.cien', { dust: 100, beasts: { pets: [['zorro_grafito', 1, 60]], equipped: 'zorro_grafito', essence: 40 } });
scene(TIENDA, 'confirmar-mitico', ALL_SIZES, 'Tocar el precio del Cofre Mítico pregunta antes de gastar los 100, con el saldo de antes y el de después. Cancelar devuelve el foco al precio.', async (size) => {
    const page = await shopPage('tienda.cien', size);
    await tapPrice(page, 'chest_mitico');
    await expectText(page, '.shop-dialog h2', 'Cofre Mítico');
    await expectText(page, '.shop-dialog .bill', '−100 Polvo Estelar');
    await expectText(page, '.shop-dialog .shop-note', 'Tu saldo: 100 → pasa a 0');
    same(await focused(page), 'Cancelar');
    await tap(page, 'Cancelar', '.shop-dialog');
    await page.waitForFunction(() => document.activeElement.id === 'buy-chest_mitico');
    await balance(page, 100);
    await tapPrice(page, 'chest_mitico');
    return page;
});
scene(TIENDA, 'confirmar-esencia', ALL_SIZES, 'Lo mismo con la esencia.', async (size) => {
    const page = await shopPage('tienda.cien', size);
    await tapPrice(page, 'essence_30');
    await expectText(page, '.shop-dialog .bill', '−25 Polvo Estelar');
    await expectText(page, '.shop-dialog .shop-note', 'Tu saldo: 100 → pasa a 75');
    return page;
});
scene(TIENDA, 'probabilidades', ALL_SIZES, 'La «i» de Cofres: la misma tabla que en el Bestiario, letra por letra.', async (size) => {
    const page = await home('tienda.cien', size);
    await page.goto(`${BASE}/pets.html`);
    await petsReady(page);
    await page.click('#odds-open');
    const there = await page.locator('.odds-dialog').innerText();
    await page.goto(`${BASE}/shop.html`);
    await shopReady(page);
    await page.click('#odds-open');
    await page.waitForSelector('.odds-dialog[open]');
    if (await page.locator('.odds-dialog').innerText() !== there) fail('no dice lo mismo');
    return page;
});
await perSize('tienda.abre', { stars: 10, blocks: [['stardust']] });
scene(TIENDA, 'recorrido', ALL_SIZES, 'Compra Cuarzo y luego Astral con sus 100: cada uno se abre en ese momento, tocándolo y con sus sonidos. Se comprueba en la base.', async (size) => {
    const who = `tienda.abre.${size}`;
    const page = await shopPage(who, size, MOVING);
    await listen(page);
    for (const [key, left] of [['chest_cuarzo', 60], ['chest_astral', 0]]) {
        await purchase(page, key);
        await page.waitForSelector(CELEBRATION);
        await balance(page, left);
        await expectText(page, '#celebration-title', 'Tu cofre está listo');
        const before = (await played(page)).length;
        await page.click('.chest-button');
        await page.waitForSelector('.celebration-step.is-found');
        await quiet(page);
        const [found] = await sql(`select c.result_species_key as key, c.result_is_duplicate as again, s.rarity from student_chests c join students t on t.id = c.student_id
            join pet_species s on s.key = c.result_species_key where t.username = $1 order by c.opened_at desc limit 1`, who);
        same((await played(page)).slice(before, before + 3), [`sfx/chest/shake_${key.slice(6)}`, `sfx/chest/reveal_${found.rarity}`, found.again ? 'sfx/chest/essence_gain' : `sfx/pets/${found.key}@1`]);
        if (left) {
            await passAll(page);
            await page.click('.celebration-next');
            await page.waitForFunction((id) => document.activeElement.id === id, `buy-${key}`);
        }
    }
    const rows = await sql('select c.chest_type, c.source::text, c.opened_at is not null as opened from student_chests c join students t on t.id = c.student_id where t.username = $1 order by 1', who);
    same(rows.map((row) => `${row.chest_type}:${row.source}:${row.opened}`), ['astral:shop:true', 'cuarzo:shop:true']);
    return page;
});
await perSize('tienda.esencia', { dust: 130 });
scene(TIENDA, 'esencia', ALL_SIZES, 'Compra 30 de Esencia por 25: el saldo de Esencia del título y el de Polvo cambian al momento.', async (size) => {
    const page = await shopPage(`tienda.esencia.${size}`, size);
    await purchase(page, 'essence_30');
    await toasted(page, '+30 de Esencia');
    await balance(page, 105);
    await expectText(page, '#essence-owned', 'Tienes 30 de Esencia');
    return page;
});
await perSize('tienda.teclado', { stars: 10, dust: 25 });
scene(TIENDA, 'teclado', ALL_SIZES, 'Todo con el teclado: pedir el premio real, ver un cofre, comprarlo y abrirlo, con el foco siempre a la vista bajo el encabezado.', async (size) => {
    const page = await shopPage(`tienda.teclado.${size}`, size);
    await page.focus('#choice-physical_reward');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await toasted(page, 'Listo: pediste el premio de la tarjeta #1. Te lo dan en clase.');
    await page.focus('#info-chest_pergamino');
    await page.keyboard.press('Enter');
    await page.waitForSelector('.shop-dialog[open]');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.activeElement.id === 'info-chest_pergamino');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    same(await focused(page), 'Cancelar');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await page.waitForSelector(CELEBRATION);
    if (!await page.evaluate(() => document.activeElement.matches('.chest-button'))) fail('el foco no llega al cofre');
    await page.keyboard.press('Enter');
    await page.waitForSelector('.celebration-step.is-found');
    await passAll(page);
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.activeElement.id === 'buy-chest_pergamino');
    // al recorrerla al revés, el encabezado fijo no tapa lo enfocado
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    for (let i = 0; i < 12; i++) {
        await page.keyboard.press('Shift+Tab');
        const hidden = await page.evaluate(() => {
            const [box, head] = [document.activeElement, document.querySelector('.shop-head')].map((node) => node.getBoundingClientRect());
            return document.activeElement.closest('.shop') && box.top < head.bottom - 1 && box.bottom > 0;
        });
        if (hidden) fail(`el encabezado tapa «${await focused(page)}»`);
    }
    await page.focus('#buy-chest_pergamino');
    return page;
});
await perSize('tienda.corte', { dust: 60 });
scene(TIENDA, 'sin-conexion', ALL_SIZES, 'Se corta la respuesta justo al comprar: lo dice, y repetir no cobra dos veces.', async (size) => {
    const who = `tienda.corte.${size}`;
    const page = await shopPage(who, size);
    let lost = 0;
    await page.route('**/rpc/buy_shop_item', async (route) => {
        if (lost++) return route.continue();
        await route.fetch(); // llegó al servidor, pero la respuesta no volvió
        return route.abort('internetdisconnected');
    });
    await purchase(page, 'essence_30');
    await page.waitForSelector('.shop-dialog .toast.is-error.is-shown');
    await page.waitForFunction(() => !document.querySelector('#buy-yes').hasAttribute('aria-disabled'));
    await page.click('#buy-yes');
    await toasted(page, '+30 de Esencia');
    await balance(page, 35);
    const [{ n }] = await sql('select count(*)::int as n from shop_purchases p join students t on t.id = p.student_id where t.username = $1', who);
    same(n, 1);
    page.problems = page.problems.filter((text) => !text.includes('ERR_INTERNET_DISCONNECTED'));
    return page;
});
await shopper('tienda.mucho', { stars: 25, dust: 10000 });
scene(TIENDA, 'saldo-grande', ALL_SIZES, 'Con 10000 de Polvo y dos tarjetas listas: el saldo cabe entero junto al título.', async (size) => {
    const page = await shopPage('tienda.mucho', size);
    await balance(page, 10000);
    await expectText(page, '#ready .shop-note', 'Tienes 2 tarjetas completas. Se canjean de una en una.');
    return page;
});
scene(TIENDA, 'historial', ALL_SIZES, 'Tres tarjetas canjeadas: entregada con la nota del profe, tachada, y una por tachar.', async (size) => {
    const page = await shopPage('tienda.historia', size);
    same(await page.locator('.redeemed-state').allTextContents(), ['Canjeada en la app — tachar tarjeta', 'Tarjeta tachada', 'Entregado']);
    return page;
});
scene(TIENDA, 'bestiario', ALL_SIZES, 'El Bestiario, con la entrada a la Tienda junto a la Esencia y las probabilidades.', async (size) => {
    const page = await petsPage('tienda.cien', size);
    await page.click('#shop-link');
    await shopReady(page);
    await page.goBack();
    await petsReady(page);
    return page;
});
scene(TIENDA, 'mis-tarjetas', ALL_SIZES, '«Mis tarjetas» con las canjeadas en la app dentro de su historial.', async (size) => {
    const page = await cardsPage('tienda.historia', size);
    same(await page.locator('#redemptions .redemption-prize').allTextContents(), ['Tarjeta #3: 100 de Polvo Estelar', 'Tarjeta #2: 100 de Polvo Estelar', 'Tarjeta #1: Premio real']);
    return page;
});
scene(TIENDA, 'mis-tarjetas-lista', 360, '«Mis tarjetas» con una completa: lleva a la Tienda a elegir.', async (size) => {
    const page = await cardsPage('tienda.lista', size);
    if (!await visible(page, '#star-shop')) fail('no ofrece la Tienda');
    return page;
});

const openShopSection = async (username, size) => {
    const page = await admin(size, 'alumnos', size === 1280 ? 900 : 1100);
    await openStudent(page, username);
    await onlySection(page, 'shop');
    return page;
};
await shopper('canjes.dos', { stars: 27, name: 'Tomás', blocks: [['physical_reward'], ['stardust']] });
scene(TIENDA, 'panel-pendientes', ALL_SIZES, 'Panel: un premio real por entregar y una tarjeta por tachar, cada uno con su etiqueta y su botón.', async (size) => {
    const page = await openShopSection('canjes.dos', size);
    same(await page.locator('#student-shop .badge').allTextContents(), ['Premio real por entregar', 'Canjeada en la app — tachar tarjeta física']);
    same(await page.locator('#student-shop .tasks button').allTextContents(), ['Marcar entregado', 'Tarjeta tachada']);
    await expectText(page, '[aria-controls=student-shop]', 'Tienda y canjes (Polvo Estelar): 2 por atender');
    const figures = (await page.locator('#student-shop .figures').textContent());
    for (const part of ['Polvo Estelar100', 'Estrellas históricas27', 'Canjeadas en la app20', 'Tarjetas listas0', 'Para la siguiente7 / 10', 'Por atender2']) if (!figures.includes(part)) fail(`falta «${part}»: ${figures}`);
    return page;
});
await perSize('canjes.cierra', { stars: 10 });
scene(TIENDA, 'panel-atendidos', ALL_SIZES, 'De punta a punta: el alumno pide su premio real, el profesor lo ve, lo marca entregado con una nota, tacha otra tarjeta, y el alumno lo lee en su Tienda.', async (size) => {
    const who = `canjes.cierra.${size}`;
    const [{ id }] = await sql('select id from students where username = $1', who);
    const pupil = await shopPage(who, size);
    await tap(pupil, 'Pedir premio real');
    await tap(pupil, 'Sí, pedirlo');
    await toasted(pupil, 'Listo: pediste el premio de la tarjeta #1. Te lo dan en clase.');
    await balance(pupil, 0);
    await reward(id, 'stars', 10);
    await pupil.reload();
    await shopReady(pupil);
    await tap(pupil, 'Convertir en 100 Polvo Estelar');
    await tap(pupil, 'Sí, convertir');
    await balance(pupil, 0).catch(() => {});
    await toasted(pupil, '+100 de Polvo Estelar. Tu profe tachará la tarjeta #2.');

    const page = await openShopSection(who, size);
    await page.locator('.tasks input').first().fill('Audífonos');
    await page.getByRole('button', { name: 'Marcar entregado: tarjeta #1' }).click();
    await said(page, 'Premio de la tarjeta #1 entregado.');
    await page.getByRole('button', { name: 'Tarjeta tachada: tarjeta #2' }).click();
    await said(page, 'Tarjeta #2 tachada.');
    await expectText(page, '[aria-controls=student-shop]', 'Tienda y canjes (Polvo Estelar)');
    if (await page.locator('#student-rows tr.is-selected .is-owed, #student-rows [aria-selected=true] .is-owed').count()) fail('la lista sigue avisando');
    await page.locator('.past summary').click();

    await pupil.reload();
    await shopReady(pupil);
    await balance(pupil, 100);
    await pupil.locator('#redeemed summary').click();
    same(await pupil.locator('.redeemed-state').allTextContents(), ['Tarjeta tachada', 'Entregado']);
    await expectText(pupil, '.redeemed-note', 'Nota del profe: Audífonos');
    if (pupil.problems.length) fail(pupil.problems.join());
    await pupil.context().close();
    return page;
});
scene(TIENDA, 'panel-lista', ALL_SIZES, 'La lista de alumnos marca solo a quien tiene un canje por atender.', async (size) => {
    const page = await admin(size, 'alumnos');
    await page.fill('#student-search', 'tienda.histo');
    await expectText(page, '#student-rows .is-owed', '1 canje');
    await page.fill('#student-search', 'tienda.lista');
    if (await page.locator('.is-owed').count()) fail('marca a quien no debe');
    await page.fill('#student-search', 's.');
    await page.waitForSelector('#student-rows .is-owed');
    return page;
});
await perSize('tienda.regalo', {});
scene(TIENDA, 'panel-prueba', ALL_SIZES, '«Pruebas / Vista previa»: +100 Polvo Estelar sin gastar estrellas.', async (size) => {
    const page = await sandbox(`tienda.regalo.${size}`, size);
    await press(page, '+100 Polvo Estelar');
    await said(page, '+100 de Polvo Estelar. Ahora tiene 100.');
    if (!(await page.locator('#student-shop .figures').textContent()).includes('Polvo Estelar100')) fail('la sección de la Tienda no se actualizó');
    return page;
});

// ---------- Cartas del Bestiario ----------
const FULLART = 'fullart-tienda';
await collector('carta', 'Inés', {
    pets: [['ajolote_tinta', 3, 700, 5], ['buho_papiro', 1, 0, 1], ['zorro_grafito', 2, 390, 2], ['can_tricefalo', 1, 150, 1], ['tigre_cuarzo', 3, 900, 2],
        ['hipogrifo_runico', 3, 700, 1], ['fenix_margen', 3, 760, 1], ['golem_angulos', 2, 700, 1], ['dragon_infinito', 3, 700, 1], ['quimera_grimorio', 3, 820, 1]],
    equipped: 'quimera_grimorio', chests: [],
});
await collector('carta.todas', 'Inés', { pets: PETS.map((key) => [key, 3, 700, 12]), equipped: PETS[0], chests: [] });
/** La carta entera y sus acciones se ven sin deslizar, y conserva su proporción de 5 a 7. */
async function cardFits(page) {
    await page.waitForFunction(() => document.getAnimations().every((one) => !/^card-/.test(one.animationName ?? '')));
    const at = await page.evaluate(() => {
        const box = (selector) => document.querySelector(selector).getBoundingClientRect().toJSON();
        const dialog = document.querySelector('#pet-dialog');
        const { offsetWidth, offsetHeight } = document.querySelector('#pet-dialog .pet-card');
        const beastBox = box('#pet-dialog-scene .sprite');
        return { gap: box('#pet-dialog-lore').top - (beastBox.top + beastBox.height * 61 / 64), ratio: offsetWidth / offsetHeight, card: box('#pet-dialog .pet-card'), actions: box('.pet-card-actions'), beast: document.querySelector('#pet-dialog-scene .sprite').offsetWidth,
            slack: dialog.scrollHeight - dialog.clientHeight, width: innerWidth, height: innerHeight };
    });
    if (Math.abs(at.ratio - 5 / 7) > 0.002) fail(`la carta mide ${at.card.width}×${at.card.height}`);
    if (at.slack > 0 || at.actions.bottom > at.height || at.card.top < 0 || at.card.left < 0 || at.card.right > at.width) fail(`no cabe: ${JSON.stringify(at)}`);
    if (at.gap < 0) fail(`la leyenda pisa a la criatura: ${at.gap} px`);
    if (at.beast !== (at.width < 384 ? 160 : 192)) fail(`la criatura mide ${at.beast} px`);
}
for (const [rarity, key, name, about] of [
    ['comun', 'ajolote_tinta', 'Ajolote del Tintero Eterno', 'marco gris mate'],
    ['rara', 'tigre_cuarzo', 'Tigre Prismático', 'marco de zafiro'],
    ['epica', 'fenix_margen', 'Fénix de la Última Página', 'marco prismático'],
    ['epica-hipogrifo', 'hipogrifo_runico', 'Hipogrifo de las Altas Runas', 'marco prismático'],
    ['mitica', 'quimera_grimorio', 'Quimera de Todos los Folios', 'marco de oro y magenta con halo'],
    ['mitica-dragon', 'dragon_infinito', 'Dragón Sin Final', 'marco de oro y magenta con halo'],
]) {
    scene(FULLART, `carta-${rarity}`, ALL_SIZES, `La carta de «${name}»: ${about}, con su fondo vertical y las acciones debajo.`, async (size) => {
        const page = await petsPage('carta', size);
        await sheetOf(page, key);
        await expectText(page, '#pet-dialog-title', name);
        await expectText(page, '#pet-dialog-stage', 'Etapa 3');
        await expectText(page, '#pet-dialog-xp .xp-text', 'Etapa máxima');
        await page.waitForFunction(() => document.querySelector('.card-art').naturalWidth === 120);
        await cardFits(page);
        return page;
    });
}
scene(FULLART, 'carta-desconocida', ALL_SIZES, 'Una sin descubrir: marco de su rareza, niebla oscura, la silueta y «???». No dice nombre ni lugar, y no suena.', async (size) => {
    const page = await petsPage('carta', size, MOVING);
    await listen(page);
    const sheet = await sheetOf(page, 'manticora_algebra');
    await expectText(page, '#pet-dialog-title [aria-hidden]', '???');
    if (/mant|algebra|álgebra/i.test(await sheet.innerText()) || await sheet.locator('.card-art, .pet-cry').count()) fail('revela algo');
    await cardFits(page);
    await page.waitForTimeout(1000);
    if ((await played(page)).length) fail('suena sin haberla descubierto');
    return page;
});
scene(FULLART, 'carta-desconocida-comun', 360, 'Lo mismo en una común.', async (size) => {
    const page = await petsPage('carta', size);
    await sheetOf(page, 'escarabajo_compas');
    await cardFits(page);
    return page;
});
scene(FULLART, 'carta-etapas', ALL_SIZES, 'Etapa 2 de una que llegó a la 2: la 3 es una silueta que no se puede tocar. Se pasó por la 1 y se volvió, con su grito en cada tono, salto y destello.', async (size) => {
    const page = await petsPage('carta', size, MOVING);
    await listen(page);
    await watchGestures(page);
    await sheetOf(page, 'zorro_grafito');
    await quiet(page);
    for (const stage of [1, 2]) {
        await page.click(`#pet-dialog-stages [data-stage="${stage}"]`);
        await expectText(page, '#pet-dialog-stage', `Etapa ${stage}`);
        await quiet(page);
        same(await inspected(page), `zorro_grafito_s${stage}`);
    }
    await page.click('#pet-dialog-scene .pet-cry');
    if (!await page.locator('#pet-dialog .pet-card.is-shining').count()) fail('no destella al tocarla');
    await quiet(page);
    same(await played(page), [2, 1, 2, 2].map((stage) => `sfx/pets/zorro_grafito@${stage}`));
    same((await gestures(page)).map(({ name }) => name).slice(0, 4), Array(4).fill('cheer'));
    if (!await page.locator('#pet-dialog-stages [data-stage="3"]').isDisabled()) fail('deja elegir la 3');
    await expectText(page, '#pet-dialog-xp .xp-text', '390 / 700 XP');
    await rested(page);
    await page.waitForFunction(() => !document.querySelector('.is-shining'));
    await cardFits(page);
    return page;
});
scene(FULLART, 'carta-evoluciona', ALL_SIZES, 'Una que ya puede evolucionar: «Evolucionar» bajo la carta, sin tapar «Cerrar» ni «Equipar».', async (size) => {
    const page = await petsPage('carta', size);
    await sheetOf(page, 'golem_angulos');
    await expectText(page, '#pet-dialog-xp .xp-text', '¡Ya puede evolucionar!');
    if (!await page.locator('#pet-dialog-evolve').isVisible()) fail('no ofrece evolucionar');
    await cardFits(page);
    return page;
});
await collector('carta.equipa', 'Olga', { pets: [['can_tricefalo', 1, 20, 1], ['zorro_grafito', 1, 20, 1]], equipped: 'zorro_grafito', chests: [] });
scene(FULLART, 'carta-equipar', 390, '«Equipar» desde la carta: la cierra, cambia de familiar y al volver a abrirla dice «Equipada».', async (size) => {
    const page = await petsPage('carta.equipa', size);
    await sheetOf(page, 'can_tricefalo');
    await page.click('#pet-dialog-equip');
    await toasted(page, 'Cachorro de Tres Dudas es tu familiar.');
    await sheetOf(page, 'can_tricefalo');
    await expectText(page, '#pet-dialog-equip', 'Equipada');
    return page;
});
scene(FULLART, 'carta-destello', ALL_SIZES, 'El destello a media carta, 0.4 s después de abrirla. Cruza una vez y desaparece.', async (size) => {
    const page = await petsPage('carta', size, MOVING);
    await sheetOf(page, 'dragon_infinito');
    await page.evaluate(() => {
        for (const animation of document.getAnimations()) {
            if (/^card-(in|actions)$/.test(animation.animationName)) animation.finish();
            if (animation.animationName !== 'card-sweep') continue;
            animation.pause();
            animation.currentTime = 430;
        }
    });
    return page;
});
scene(FULLART, 'carta-inclinada', 1280, 'Con el ratón en la esquina de arriba a la izquierda: se inclina hasta 6° con su reflejo, y al salir vuelve a quedar plana.', async (size) => {
    const page = await petsPage('carta', size, MOVING);
    await sheetOf(page, 'dragon_infinito');
    await cardFits(page);
    const { left, top, right, bottom } = await page.locator('#pet-dialog .pet-card').evaluate((node) => node.getBoundingClientRect().toJSON());
    const tilt = () => page.locator('#pet-dialog .pet-card').evaluate((node) => [getComputedStyle(node).transform, node.style.getPropertyValue('--tilt-x'), node.style.getPropertyValue('--tilt-y')]);
    for (const [x, y] of [[left + 10, top + 10], [right - 10, bottom - 10]]) {
        await page.mouse.move(x, y, { steps: 4 });
        const [, a, b] = await tilt();
        if (![a, b].every((angle) => Math.abs(parseFloat(angle)) > 5 && Math.abs(parseFloat(angle)) <= 6)) fail(`se inclina ${a} ${b}`);
    }
    await page.mouse.move(5, 5);
    await page.waitForTimeout(600);
    same(await tilt(), ['matrix(1, 0, 0, 1, 0, 0)', '', '']);
    await page.mouse.move(left + 40, top + 60, { steps: 4 });
    await page.waitForTimeout(500);
    return page;
});
scene(FULLART, 'carta-quieta', ALL_SIZES, 'Con movimiento reducido: ni entrada, ni destello, ni inclinación, y la criatura en su primer cuadro.', async (size) => {
    const page = await petsPage('carta', size);
    await sheetOf(page, 'dragon_infinito');
    if (size === 1280) await page.mouse.move(500, 200, { steps: 3 });
    const moving = await page.evaluate(() => document.getAnimations().filter((one) => one.playState === 'running' && document.querySelector('#pet-dialog').contains(one.effect.target)).length);
    if (moving || await page.locator('.is-shining, .is-tilting').count()) fail('algo se mueve');
    same(await page.locator('#pet-dialog-scene .pixels').evaluate((node) => getComputedStyle(node).backgroundPositionX), '0px');
    return page;
});
scene(FULLART, 'cartas-15', ALL_SIZES, 'Las 15 cartas en la etapa 3, una tras otra: todas caben y conservan su proporción (en la foto, la última).', async (size) => {
    const page = await petsPage('carta.todas', size);
    for (const key of PETS) {
        await sheetOf(page, key);
        await cardFits(page);
        const lines = await page.locator('#pet-dialog-title').evaluate((node) => node.offsetHeight / parseFloat(getComputedStyle(node).lineHeight));
        if (lines > 1.2) fail(`${key}: el nombre ocupa ${lines} renglones`);
        await page.click('#pet-dialog [data-close]');
    }
    await sheetOf(page, PETS.at(-1));
    return page;
});

// ---------- Tienda de un toque ----------
await perSize('toque.poco', { stars: 7, dust: 30 });
await shopper('toque.nada', { stars: 7, name: 'Teo' });
await shopper('toque.rica', { stars: 7, dust: 120, name: 'Teo', beasts: { pets: [['zorro_grafito', 1, 60]], equipped: 'zorro_grafito', essence: 40, pity: [4, 12] } });
/** La Tienda con el aviso breve detenido cuando se le pida, para que salga en la foto. */
async function holdable(username, size, options) {
    const page = await home(username, size, options);
    await page.addInitScript(() => {
        const real = window.setTimeout;
        window.setTimeout = (run, ms, ...rest) => real(run, window.holdNotice && ms === 2200 ? 60000 : ms, ...rest);
    });
    await page.goto(`${BASE}/shop.html`);
    await shopReady(page);
    return page;
}
const hold = (page) => page.evaluate(() => { window.holdNotice = true; });
for (const [name, who, about] of [['tienda', 'toque.rica', 'La Tienda con 120 de Polvo: nombre, cofre y un solo botón con el precio.'], ['tienda-sin-saldo', 'toque.nada', 'La misma sin saldo: los precios se apagan, pero se leen y responden.']]) {
    scene(FULLART, name, ALL_SIZES, about, async (size) => {
        const page = await shopPage(who, size);
        same(await page.locator('.item').evaluateAll((all) => all.map((one) => `${one.querySelectorAll('button').length}${one.querySelectorAll('button button').length}`)), Array(7).fill('20'));
        const shelf = await page.locator('#chest-grid .item').evaluateAll((all) => all.map((one) => Math.round(one.getBoundingClientRect().top)));
        same(new Set(shelf).size, size === 1280 ? 1 : 2);
        const small = await page.locator('.chest-grid .sprite').first().evaluate((node) => node.offsetWidth);
        if (small < 96) fail(`el cofre mide ${small} px`);
        for (const box of await page.locator('#shop button').evaluateAll((all) => all.map((one) => one.getBoundingClientRect().toJSON()))) if (box.height < 44 || box.width < 44) fail(`un botón mide ${box.width}×${box.height}`);
        if (await page.locator('.item p').count()) fail('hay texto de más en una tarjeta');
        return page;
    });
}
scene(FULLART, 'te-faltan', ALL_SIZES, 'Tocar un cofre sin saldo: «Te faltan 10». Tocarlo varias veces no amontona avisos, y se va solo a los 2.2 s.', async (size) => {
    const page = await holdable(`toque.poco.${size}`, size, MOVING);
    for (let i = 0; i < 4; i++) await tapPrice(page, 'chest_cuarzo');
    const start = Date.now();
    await toasted(page, 'Te faltan 10');
    if (await page.locator('.toast.is-shown').count() !== 1 || await page.locator('dialog').count()) fail('sobra algo');
    await page.waitForTimeout(1500);
    await toasted(page, 'Te faltan 10');
    await page.waitForFunction(() => !document.querySelector('.toast.is-shown') && !document.querySelector('#toast').textContent);
    const lasted = Date.now() - start;
    if (lasted < 2100 || lasted > 4000) fail(`duró ${lasted} ms`);
    await tapPrice(page, 'chest_astral');
    await toasted(page, 'Te faltan 30');
    await hold(page);
    await tapPrice(page, 'chest_cuarzo');
    await toasted(page, 'Te faltan 10');
    const box = await page.locator('#toast').evaluate((node) => node.getBoundingClientRect().toJSON());
    if (box.top < 0 || box.left < 0 || box.right > page.viewportSize().width || box.bottom > page.viewportSize().height) fail(`fuera de la pantalla: ${JSON.stringify(box)}`);
    await page.evaluate(() => window.scrollTo(0, 0));
    return page;
});
for (const [type, phrase, parts, sizes] of [
    ['pergamino', '7 de cada 10 criaturas son comunes.', ['Común: 70 %', 'Rara: 24 %', 'Épica: 5 %', 'Mítica: 1 %'], ALL_SIZES],
    ['cuarzo', 'Más de la mitad son raras o mejores.', ['Común: 45 %', 'Rara: 38 %', 'Épica: 14 %', 'Mítica: 3 %'], [390]],
    ['astral', '4 de cada 10 son épicas o míticas.', ['Común: 20 %', 'Rara: 40 %', 'Épica: 32 %', 'Mítica: 8 %'], [390]],
    ['mitico', 'Nunca trae comunes.', ['Común: 0 %', 'Rara: 30 %', 'Épica: 50 %', 'Mítica: 20 %'], ALL_SIZES],
]) {
    scene(FULLART, `info-${type}`, sizes, `Tocar el nombre o el dibujo del cofre: «${phrase}», sus cuatro probabilidades, el seguro y su propio botón de compra.`, async (size) => {
        const page = await shopPage('toque.rica', size);
        await page.click(`#info-chest_${type}`);
        await page.waitForSelector('.shop-dialog[open]');
        await expectText(page, '.shop-dialog .item-phrase', phrase);
        same((await page.locator('.odds-list li').allTextContents()).map((text) => text.trim()), parts);
        await expectText(page, '.shop-dialog .shop-note', 'Con el seguro, épica garantizada en 6 cofres y mítica en 23.');
        const { bottom, top } = await page.locator('.shop-dialog').evaluate((node) => node.getBoundingClientRect().toJSON());
        if (top < 0 || bottom > page.viewportSize().height) fail('la ventana no cabe');
        return page;
    });
}
scene(FULLART, 'info-te-faltan', ALL_SIZES, 'El precio dentro de la información sigue la misma regla: el aviso se ve y se anuncia en la ventana.', async (size) => {
    const page = await holdable(`toque.poco.${size}`, size);
    await page.click('#info-chest_mitico');
    await page.waitForSelector('.shop-dialog[open]');
    await hold(page);
    await page.click('.shop-dialog .price-button');
    await toasted(page, 'Te faltan 70');
    if (await page.locator('.shop-dialog .toast.is-shown').count() !== 1 || await page.locator('#toast').textContent()) fail('el aviso no sale en la ventana');
    return page;
});
scene(FULLART, 'info-esencia', ALL_SIZES, 'Tocar la esencia: «1 de Esencia = 1 XP en el Bestiario» y a qué equivale.', async (size) => {
    const page = await shopPage('toque.rica', size);
    await page.click('#info-essence_30');
    await expectText(page, '.shop-dialog .item-note', '+20 % de Esencia por el mismo Polvo');
    await tap(page, 'Cerrar', '.shop-dialog');
    await page.click('#info-essence_150');
    await expectText(page, '.shop-dialog .item-phrase', '1 de Esencia = 1 XP en el Bestiario');
    await expectText(page, '.shop-dialog .item-note', 'Equivale a Etapa 1 → 2');
    return page;
});
scene(FULLART, 'confirmar', ALL_SIZES, 'La confirmación, abierta desde la información del cofre: dibujo, costo y saldo de antes y después.', async (size) => {
    const page = await shopPage('toque.rica', size);
    await page.click('#info-chest_mitico');
    await page.waitForSelector('.shop-dialog[open]');
    await page.click('.shop-dialog .price-button');
    await expectText(page, '.shop-dialog.is-confirm .bill', '−100 Polvo Estelar');
    await expectText(page, '.shop-dialog .shop-note', 'Tu saldo: 120 → pasa a 20');
    if (await page.locator('dialog').count() !== 1) fail('quedó otra ventana debajo');
    same(await page.locator('.shop-dialog button').allTextContents(), ['Cancelar', 'Confirmar compra']);
    return page;
});
await perSize('toque.abre', { dust: 120, name: 'Teo' });
scene(FULLART, 'abre-al-momento', ALL_SIZES, 'Doble toque en «Confirmar compra»: se cobra una vez y el cofre aparece enseguida para tocarlo. Sin «Saltar», sin «Dejar para después», y Escape no lo pospone.', async (size) => {
    const who = `toque.abre.${size}`;
    const page = await shopPage(who, size, MOVING);
    await tapPrice(page, 'chest_mitico');
    await page.locator('#buy-yes').dblclick();
    await page.waitForSelector(CELEBRATION);
    if (await page.locator('.shop-dialog[open]').count()) fail('sigue la confirmación');
    await expectText(page, '#celebration-title', 'Tu cofre está listo');
    await balance(page, 20);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    if (await page.locator(CELEBRATION).count() !== 1) fail('Escape lo pospone');
    const offered = await page.locator(`${CELEBRATION} button:visible`).evaluateAll((all) => all.map((one) => one.className));
    if (offered.some((name) => /skip|next/.test(name))) fail(`ofrece ${offered}`);
    if (/después|saltar/i.test(await page.locator(CELEBRATION).innerText())) fail('ofrece dejarlo');
    same((await sql('select count(*)::int as n from shop_purchases p join students t on t.id = p.student_id where t.username = $1', who))[0].n, 1);
    return page;
});
await perSize('toque.abierto', { dust: 120, name: 'Teo' });
scene(FULLART, 'abierto', ALL_SIZES, 'El mismo cofre, ya abierto con su toque: la criatura que salió. Al cerrar, el saldo ya bajó y el foco vuelve a su precio.', async (size) => {
    const page = await shopPage(`toque.abierto.${size}`, size);
    await purchase(page, 'chest_mitico');
    await page.waitForSelector(CELEBRATION);
    await page.click('.chest-button');
    await page.waitForSelector('.celebration-step.is-found');
    return page;
});
await perSize('toque.falla', { dust: 100, name: 'Teo' });
scene(FULLART, 'abrir-sin-conexion', [360, 1280], 'Se cae la conexión al abrirlo: lo dice, y ahora sí se puede salir. El cofre sigue en el Bestiario.', async (size) => {
    const page = await shopPage(`toque.falla.${size}`, size);
    await page.route('**/rpc/open_chest', (route) => route.abort('internetdisconnected'));
    await purchase(page, 'chest_cuarzo');
    await page.waitForSelector(CELEBRATION);
    await page.click('.chest-button');
    await page.waitForSelector('.celebration-error');
    if (!await visible(page, '.celebration-skip')) fail('no deja salir');
    same((await sql('select count(*)::int as n from student_chests c join students t on t.id = c.student_id where t.username = $1 and c.opened_at is null', `toque.falla.${size}`))[0].n, 1);
    page.problems = page.problems.filter((text) => !text.includes('ERR_INTERNET_DISCONNECTED'));
    return page;
});
await perSize('toque.esencia', { dust: 120, name: 'Teo' });
scene(FULLART, 'esencia-comprada', ALL_SIZES, 'Compra 150 de Esencia: los dos saldos cambian al momento, con «+150 de Esencia».', async (size) => {
    const page = await shopPage(`toque.esencia.${size}`, size);
    await purchase(page, 'essence_150');
    await toasted(page, '+150 de Esencia');
    await balance(page, 20);
    await expectText(page, '#essence-owned', 'Tienes 150 de Esencia');
    return page;
});

// ---------- Carta al salir de un cofre y subida de nivel ----------
const DESBLOQUEO = 'fullart-desbloqueo-nivel';
/** Decide lo que saldrá del cofre por abrir de ese alumno: queda como abierto con eso, y open_chest() lo repite tal cual. */
async function rig(username, key) {
    const [{ id }] = await sql('select id from students where username = $1', username);
    const [{ repeated }] = await sql('select exists (select 1 from student_pets where student_id = $1 and species_key = $2) as repeated', id, key);
    const [{ essence }] = await sql('select r.duplicate_essence as essence from pet_species s join pet_rarities r on r.key = s.rarity where s.key = $1', key);
    await sql(`insert into student_pets as p (student_id, species_key) values ($1, $2)
        on conflict (student_id, species_key) do update set times_obtained = p.times_obtained + 1`, id, key);
    await sql(`insert into student_bestiary_state as b (student_id, equipped_species_key) values ($1, $2)
        on conflict (student_id) do update set equipped_species_key = coalesce(b.equipped_species_key, excluded.equipped_species_key)`, id, key);
    const done = await sql(`update student_chests set opened_at = now(), result_species_key = $2, result_is_duplicate = $3, result_essence = $4
        where student_id = $1 and opened_at is null returning id`, id, key, repeated, repeated ? essence : 0);
    if (done.length !== 1) fail(`tenía ${done.length} cofres por abrir`);
    return key;
}
const DRAWN = Object.fromEntries((await sql(`select s.key, s.name, s.rarity, s.description, g.name as stage from pet_species s
    join pet_species_stages g on g.species_key = s.key and g.stage = 1`)).map((row) => [row.key, row]));
/** La carta entera entre la fila de arriba y «Siguiente», sin deslizar, con lo de esa especie y nada de la ficha. */
async function revealFits(page, key) {
    await page.waitForSelector('.celebration-step.is-card');
    await page.waitForFunction(() => document.querySelector('.celebration .card-art')?.naturalWidth === 120
        && document.getAnimations().every((one) => !/^card-/.test(one.animationName ?? '')));
    const { name, stage, description, rarity } = DRAWN[key];
    await expectText(page, '#celebration-title', '¡Nueva especie!');
    await expectText(page, '.celebration-name', stage);
    await expectText(page, '.celebration .pet-card-species', `${name}, etapa 1`);
    await expectText(page, '.celebration .pet-card-lore', description);
    await expectText(page, '.celebration .pet-card-rarity', { common: 'Común', rare: 'Rara', epic: 'Épica', mythic: 'Mítica' }[rarity]);
    const at = await page.evaluate(() => {
        const dialog = document.querySelector('.celebration');
        const box = (selector) => dialog.querySelector(selector).getBoundingClientRect().toJSON();
        const { offsetWidth, offsetHeight } = dialog.querySelector('.pet-card');
        const beast = box('.pet-card-scene .sprite');
        return {
            ratio: offsetWidth / offsetHeight, card: box('.pet-card'), head: box('.celebration-head'), next: box('.celebration-next'), dialog: dialog.getBoundingClientRect().toJSON(),
            names: box('.pet-card-species').bottom - beast.top, lore: box('.pet-card-lore').top - (beast.top + beast.height * 61 / 64), beast: beast.width,
            slack: Math.max(dialog.scrollHeight - dialog.clientHeight, dialog.querySelector('.celebration-step').scrollHeight - dialog.querySelector('.celebration-step').clientHeight),
            sideways: Math.max(dialog.scrollWidth - dialog.clientWidth, dialog.querySelector('.celebration-step').scrollWidth - dialog.querySelector('.celebration-step').clientWidth),
            sharp: Number.isInteger(offsetWidth / 120 * 2), width: innerWidth, height: innerHeight,
        };
    });
    if (Math.abs(at.ratio - 5 / 7) > 0.002 || !at.sharp) fail(`la carta mide ${at.card.width}×${at.card.height}`);
    if (at.slack > 1 || at.sideways > 0) fail(`hay que deslizar: ${JSON.stringify(at)}`);
    if (at.head.bottom > at.card.top + 1 || at.card.bottom > at.next.top || at.next.bottom > at.dialog.bottom) fail(`se encima: ${JSON.stringify(at)}`);
    if (at.dialog.top < 0 || at.dialog.bottom > at.height || at.card.left < 0 || at.card.right > at.width) fail(`se sale: ${JSON.stringify(at)}`);
    if (at.names > 0 || at.lore < 0) fail(`los textos pisan a la criatura: ${JSON.stringify(at)}`);
    if (await page.locator('.celebration').locator('[id$=-stages], [id$=-xp], [id$=-equip], .chest-button').count()) fail('sobra algo de la ficha');
    if (await page.evaluate(() => document.activeElement.className) !== 'big-button celebration-next') fail('el foco no está en el botón de avanzar');
}
/** Respira con sus cuatro cuadros. */
const breathes = async (page) => same(await page.locator('.celebration .pixels').evaluate((node) => {
    const { animationName, animationTimingFunction, animationPlayState } = getComputedStyle(node);
    return [animationName, animationTimingFunction, animationPlayState].join(' ');
}), 'pet-idle steps(4) running');
/** Abre el inicio y va a la sesión, con movimiento si se pide. */
async function studyWith(username, size, options) {
    const page = await home(username, size, options);
    await page.goto(`${BASE}/study.html`);
    await screen(page);
    return page;
}
/** Avanza hasta la tarjeta con ese título; devuelve los que pasó. */
async function advance(page, title) {
    const seen = [];
    for (;;) {
        const now = await shownTitle(page);
        if (now === title) return seen;
        if (await atEnd(page) || await isSealed(page)) fail(`no sale «${title}»: ${[...seen, now]}`);
        seen.push(now);
        await page.click('.celebration-next');
    }
}

for (const size of ALL_SIZES) {
    const first = await student(`carta.sale.${size}`, 'Nadia', { gender: 'female' });
    await bestiary(first, { chests: [['pergamino', 'daily']] });
    const second = await student(`carta.inicio.${size}`, 'Nadia', { gender: 'female' });
    await bestiary(second, { pets: [['zorro_grafito', 1, 10, 1]], equipped: 'zorro_grafito', chests: [['cuarzo', 'admin_grant']] });
    withNews.add(second);
    await bestiary(await learner(`carta.estudia.${size}`, 'Nadia', [cards.minus]), { pets: [['zorro_grafito', 1, 10, 1]], equipped: 'zorro_grafito' });
    await shopper(`carta.compra.${size}`, { dust: 120, name: 'Nadia', beasts: { pets: [['zorro_grafito', 1, 10, 1]], equipped: 'zorro_grafito' } });
    for (const [name, chest] of [['quieta', 'pergamino'], ['repite', 'pergamino'], ['repite.m', 'mitico'], ['destella', 'mitico']]) {
        const id = await student(`carta.${name}.${size}`, 'Nadia', { gender: 'female' });
        await bestiary(id, { pets: [['zorro_grafito', 1, 10, 1], ['dragon_infinito', 1, 0, 1]], equipped: 'zorro_grafito', chests: [[chest, 'daily']] });
    }
}
scene(DESBLOQUEO, 'carta-comun', ALL_SIZES, 'Especie nueva desde el Bestiario: la carta entera, marco de plata, y «Es tu familiar» porque es la primera. Suena la sacudida, su rareza y su grito.', async (size) => {
    const who = `carta.sale.${size}`;
    const page = await chestDialog(who, size, MOVING);
    await listen(page);
    await rig(who, 'ajolote_tinta');
    await pass(page);
    if (!await page.locator('.celebration .pet-card.is-shining').count()) fail('no destella al salir');
    await revealFits(page, 'ajolote_tinta');
    await breathes(page);
    await expectText(page, '.pet-card-note', 'Es tu familiar: tus puntos nuevos la harán crecer.');
    await quiet(page);
    same(await played(page), ['sfx/chest/shake_pergamino', 'sfx/chest/reveal_common', 'sfx/pets/ajolote_tinta@1']);
    return page;
});
scene(DESBLOQUEO, 'carta-rara', ALL_SIZES, 'Desde el aviso del inicio: marco de zafiro.', async (size) => {
    const who = `carta.inicio.${size}`;
    const page = await home(who, size, MOVING);
    await openNews(page);
    await rig(who, 'tigre_cuarzo');
    await pass(page);
    await revealFits(page, 'tigre_cuarzo');
    await breathes(page);
    await expectText(page, '.pet-card-note', 'Ya está en tu Bestiario.');
    return page;
});
scene(DESBLOQUEO, 'carta-epica', ALL_SIZES, 'Al terminar la sesión en study.html: marco prismático.', async (size) => {
    const who = `carta.estudia.${size}`;
    const page = await studyWith(who, size, MOVING);
    await finish(page, { celebrating: true });
    await page.waitForSelector(CELEBRATION);
    while (!await isSealed(page)) await page.click('.celebration-next');
    await rig(who, 'golem_angulos');
    await pass(page);
    await revealFits(page, 'golem_angulos');
    await breathes(page);
    return page;
});
scene(DESBLOQUEO, 'carta-mitica', ALL_SIZES, 'Cofre comprado en la Tienda y abierto al momento: marco de oro y magenta con halo. Al cerrar, el foco vuelve a su precio.', async (size) => {
    const who = `carta.compra.${size}`;
    const page = await shopPage(who, size, MOVING);
    await listen(page);
    await purchase(page, 'chest_mitico');
    await page.waitForSelector(CELEBRATION);
    await rig(who, 'quimera_grimorio');
    await pass(page);
    await revealFits(page, 'quimera_grimorio');
    await breathes(page);
    await quiet(page);
    same(await played(page), ['sfx/chest/shake_mitico', 'sfx/chest/reveal_mythic', 'sfx/pets/quimera_grimorio@1']);
    return page;
});
scene(DESBLOQUEO, 'carta-destello', ALL_SIZES, 'El destello de una mítica a media carta. Cruza una vez al salir y otra cada vez que se toca.', async (size) => {
    const who = `carta.destella.${size}`;
    const page = await chestDialog(who, size, MOVING);
    await rig(who, 'quimera_grimorio');
    await pass(page);
    await page.waitForFunction(() => document.querySelector('.celebration .card-art')?.naturalWidth === 120);
    await page.evaluate(() => {
        for (const animation of document.getAnimations()) {
            if (/^(card-in|celebration)/.test(animation.animationName ?? '')) animation.finish();
            if (!/^card-(sweep|flare)$/.test(animation.animationName ?? '')) continue;
            animation.pause();
            animation.currentTime = animation.effect.getComputedTiming().endTime * 0.45;
        }
    });
    if (!await page.locator('.celebration .pet-card.is-shining').count()) fail('el destello ya se había ido');
    return page;
});
for (const name of ['toca', 'inclina', 'teclas', 'corta']) {
    await bestiary(await student(`carta.${name}`, 'Nadia', { gender: 'female' }), { pets: [['zorro_grafito', 1, 10, 1]], equipped: 'zorro_grafito', chests: [['astral', 'daily']] });
}
scene(DESBLOQUEO, 'carta-tocar', 390, 'Tocar a la recién llegada: su grito otra vez, salto, destello de su rareza y otro paso del reflejo.', async (size) => {
    const page = await chestDialog('carta.toca', size, MOVING);
    await listen(page);
    await watchGestures(page);
    await rig('carta.toca', 'fenix_margen');
    await pass(page);
    await revealFits(page, 'fenix_margen');
    await quiet(page);
    await page.click('.celebration .pet-cry');
    if (!await page.locator('.celebration .pet-card.is-shining').count()) fail('no destella al tocarla');
    same((await gestures(page)).map(({ name }) => name).at(-1), 'cheer');
    await quiet(page);
    same((await played(page)).slice(-2), ['sfx/pets/fenix_margen@1', 'sfx/pets/fenix_margen@1']);
    await rested(page);
    await page.click('.celebration .pet-cry');
    await freeze(page, 175);
    if (!await page.locator('.celebration .pet-flash').count()) fail('sin destello');
    return page;
});
scene(DESBLOQUEO, 'carta-inclinada', 1280, 'Con el ratón: se inclina hasta 6° y vuelve a quedar plana al salir.', async (size) => {
    const page = await chestDialog('carta.inclina', size, MOVING);
    await rig('carta.inclina', 'fenix_margen');
    await pass(page);
    await page.mouse.move(5, 5);
    await revealFits(page, 'fenix_margen');
    const { left, top, right, bottom } = await page.locator('.celebration .pet-card').evaluate((node) => node.getBoundingClientRect().toJSON());
    const tilt = () => page.locator('.celebration .pet-card').evaluate((node) => ['--tilt-x', '--tilt-y'].map((name) => node.style.getPropertyValue(name)));
    for (const [x, y] of [[left + 10, top + 10], [right - 10, bottom - 10]]) {
        await page.mouse.move(x, y, { steps: 4 });
        if (!(await tilt()).every((angle) => Math.abs(parseFloat(angle)) > 5 && Math.abs(parseFloat(angle)) <= 6)) fail(`se inclina ${await tilt()}`);
    }
    await page.mouse.move(5, 5);
    same(await tilt(), ['', '']);
    await page.mouse.move(left + 40, top + 60, { steps: 4 });
    await page.waitForTimeout(500);
    return page;
});
scene(DESBLOQUEO, 'carta-teclado', 1280, 'Con el teclado: pausa, silencio, la criatura y «Listo», en ese orden y sin salirse. La pausa la detiene. Enter la hace sonar.', async (size) => {
    const page = await chestDialog('carta.teclas', size, MOVING);
    await listen(page);
    await rig('carta.teclas', 'fenix_margen');
    await page.keyboard.press('Enter');
    await revealFits(page, 'fenix_margen');
    await quiet(page);
    const stops = [];
    for (let i = 0; i < 4; i++) {
        await page.keyboard.press('Tab');
        stops.push(await page.evaluate(() => document.activeElement.className));
    }
    same(stops, ['pet-pause', 'celebration-mute', 'pet-cry', 'big-button celebration-next']);
    await page.focus('.celebration .pet-pause');
    await page.keyboard.press('Space');
    same(await page.locator('.celebration .pixels').evaluate((node) => getComputedStyle(node).animationPlayState), 'paused');
    await page.focus('.celebration .pet-cry');
    await page.keyboard.press('Enter');
    await quiet(page);
    same((await played(page)).at(-1), 'sfx/pets/fenix_margen@1');
    const ring = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
    if (ring === 'none') fail('el foco no se ve en la criatura');
    return page;
});
scene(DESBLOQUEO, 'carta-telefono-corto', 360, 'En un teléfono de 360×640 también cabe entera.', async (size) => {
    const page = await chestDialog('carta.corta', size, { ...MOVING, height: 640 });
    await rig('carta.corta', 'hipogrifo_runico');
    await pass(page);
    await revealFits(page, 'hipogrifo_runico');
    return page;
});
scene(DESBLOQUEO, 'carta-quieta', ALL_SIZES, 'Con movimiento reducido: ni entrada, ni destello, ni inclinación, y la criatura en su primer cuadro. Tocarla solo suena.', async (size) => {
    const who = `carta.quieta.${size}`;
    const page = await chestDialog(who, size);
    await listen(page);
    await rig(who, 'buho_papiro');
    await pass(page);
    await revealFits(page, 'buho_papiro');
    await still(page);
    if (size === 1280) await page.mouse.move(640, 300, { steps: 3 });
    await quiet(page);
    await page.click('.celebration .pet-cry');
    await still(page);
    if (await page.locator('.celebration').locator('.is-shining, .is-tilting, [data-gesture]').count()) fail('algo se mueve');
    same(await page.locator('.celebration .pixels').evaluate((node) => getComputedStyle(node).backgroundPositionX), '0px');
    await quiet(page);
    same((await played(page)).slice(-2), ['sfx/pets/buho_papiro@1', 'sfx/pets/buho_papiro@1']);
    if (await visible(page, '.celebration .pet-pause')) fail('ofrece pausar lo que no se mueve');
    return page;
});
for (const [name, key, essence, about] of [['repetida', 'zorro_grafito', 10, 'común'], ['repetida-mitica', 'dragon_infinito', 80, 'mítica']]) {
    scene(DESBLOQUEO, name, ALL_SIZES, `Una ${about} repetida sigue en su tarjeta compacta, sin carta: «+${essence} de Esencia».`, async (size) => {
        const who = `carta.${name === 'repetida' ? 'repite' : 'repite.m'}.${size}`;
        const page = await chestDialog(who, size, MOVING);
        await rig(who, key);
        await pass(page);
        await expectText(page, '#celebration-title', 'Ya la conocías');
        await expectText(page, '.celebration-essence', `+${essence} de Esencia`);
        if (await page.locator('.celebration .pet-card').count()) fail('sale en carta');
        await page.waitForTimeout(1500);
        return page;
    });
}

/** La subida que se ve ahora mismo. */
async function risesTo(page, from, to, { max = false } = {}) {
    await expectText(page, '#celebration-title', max ? '¡Nivel máximo!' : '¡Subiste de nivel!');
    await expectText(page, '.celebration-name', `Nivel ${from} → Nivel ${to}`);
    same(await page.locator('.level-to').textContent(), to);
    if (await page.locator('.celebration-step.is-max').count() !== Number(max)) fail('el oro es solo del nivel máximo');
}
for (const size of ALL_SIZES) {
    await learner(`nivel.estudia.${size}`, 'Bruno', [cards.minus, cards.power], { gender: 'male' });
    const taught = await student(`nivel.clase.${size}`, 'Bruno', { gender: 'male' });
    await reward(taught, 'points', 7);
    await reward(taught, 'points', 6);
    withNews.add(taught);
    const top = await student(`nivel.cien.${size}`, 'Bruno', { gender: 'male' });
    await reward(top, 'points', 3455, 'adjustment', 'Saldo inicial');
    await sql("update students set celebrated_rank_id = (select id from ranks where min_points = 2300) where id = $1", top);
    await reward(top, 'points', 50);
    withNews.add(top);
}
scene(DESBLOQUEO, 'nivel-1-2', ALL_SIZES, 'Dos aciertos en la sesión (6 puntos) suben del 1 al 2: después del Perfect y antes del cofre, con su propio sonido. Lo que falta para el 3, en la barra.', async (size) => {
    const page = await studyWith(`nivel.estudia.${size}`, size, MOVING);
    await listen(page);
    await finish(page, { celebrating: true });
    await page.waitForSelector(CELEBRATION);
    const before = await advance(page, '¡Subiste de nivel!');
    if (before.at(-1) !== 'Perfect en la app') fail(`antes salió: ${before}`);
    await risesTo(page, 1, 2);
    await quiet(page);
    same((await played(page)).at(-1), 'sfx/level/level_up');
    await page.waitForTimeout(900);
    return page;
});
scene(DESBLOQUEO, 'nivel-1-3', ALL_SIZES, 'El profe dio 13 puntos en dos veces: en el inicio, un solo paso del 1 al 3.', async (size) => {
    const page = await home(`nivel.clase.${size}`, size, MOVING);
    await expectText(page, '#news-digest', '+13 pts y nivel 3.');
    await openNews(page);
    const before = await advance(page, '¡Subiste de nivel!');
    if (before.length !== 1 || !before[0].includes('13 puntos más en clase')) fail(`antes salió: ${before}`);
    await risesTo(page, 1, 3);
    await page.waitForTimeout(1600);
    return page;
});
scene(DESBLOQUEO, 'nivel-99-100', ALL_SIZES, 'El 100: «¡Nivel máximo!» en oro, con la barra llena. Después sigue el rango.', async (size) => {
    const page = await home(`nivel.cien.${size}`, size, MOVING);
    await openNews(page);
    await advance(page, '¡Nivel máximo!');
    await risesTo(page, 99, 100, { max: true });
    await page.waitForTimeout(1600);
    const filled = await page.locator('.level-track').evaluate((track) => track.firstElementChild.getBoundingClientRect().width / track.clientWidth);
    if (filled < 0.97) fail(`la barra va al ${filled}`);
    return page;
});
await learner('nivel.quieto', 'Bruno', [cards.minus, cards.power], { gender: 'male' });
scene(DESBLOQUEO, 'nivel-quieto', 360, 'Con movimiento reducido: el nivel nuevo directo, sin salto ni aro.', async (size) => {
    const page = await studyWith('nivel.quieto', size);
    await finish(page, { celebrating: true });
    await page.waitForSelector(CELEBRATION);
    await advance(page, '¡Subiste de nivel!');
    await still(page);
    same(await page.locator('.level-from').evaluate((node) => getComputedStyle(node).opacity), '0');
    return page;
});
const once = await learner('nivel.una.vez', 'Bruno', [cards.minus, cards.power], { gender: 'male' });
await reward(once, 'points', 13);
withNews.add(once);
scene(DESBLOQUEO, 'nivel-sin-repetir', 360, 'Una sesión y puntos de clase sin ver: cada tramo se celebra en su lugar y una sola vez. Al recargar, el inicio ya no avisa.', async (size) => {
    const page = await studyWith('nivel.una.vez', size);
    await finish(page, { celebrating: true });
    await page.waitForSelector(CELEBRATION);
    await advance(page, '¡Subiste de nivel!');
    // en el estudio, solo lo de la sesión: 6 puntos
    await risesTo(page, 1, 2);
    await passAll(page);
    await dismiss(page, () => page.click('.celebration-next'));
    await page.goto(`${BASE}/study.html`);
    await screen(page);
    if (await page.locator(CELEBRATION).count()) fail('al recargar el estudio se repite');
    await page.goto(`${BASE}/index.html`);
    await homeReady(page);
    await expectText(page, '#news-digest', '+13 pts y nivel 3.');
    await openNews(page);
    await advance(page, '¡Subiste de nivel!');
    await risesTo(page, 2, 3);
    await passAll(page);
    await dismiss(page, () => page.click('.celebration-next'));
    await noNews(page);
    await expectText(page, '#level-badge', 'Nivel 3');
    return page;
});
const adjusted = await student('nivel.ajuste', 'Prueba', { gender: 'male' });
await assignDeck(adjusted, ALGEBRA);
withNews.add(adjusted);
scene(DESBLOQUEO, 'nivel-ajuste', 390, 'El profe le puso Sabio Astral desde «Pruebas»: el inicio enseña el nivel nuevo y no celebra ninguna subida de nivel.', async (size) => {
    const panel = await sandbox('nivel.ajuste', 1280);
    await panel.selectOption('#student-sandbox select >> nth=1', { label: 'Sabio Astral (2300 puntos)' });
    await press(panel, 'Aplicar rango');
    await said(panel, 'Pasó de Novicio del Cero a Sabio Astral (+2300 puntos).');
    if (panel.problems.length) fail(panel.problems.join());
    await panel.context().close();
    const page = await home('nivel.ajuste', size);
    await expectText(page, '#level-badge', 'Nivel 75');
    if (await visible(page, '#news')) {
        if (/nivel/.test(await page.locator('#news-digest').innerText())) fail('el ajuste se celebra');
        await openNews(page);
        for (;;) {
            if (/nivel/i.test(await shownTitle(page))) fail('el ajuste se celebra');
            if (await atEnd(page)) break;
            await pass(page);
        }
        await dismiss(page, () => page.click('.celebration-next'));
        await noNews(page);
    }
    return page;
});
await fresh('nivel.cadena');
scene(DESBLOQUEO, 'cadena-estudio', 390, 'Una sesión con todo: Perfect, estrella (entre semana), nivel, rango, cofre y logros, en ese orden y sin encimar sonidos.', async (size) => {
    const page = await studyWith('nivel.cadena', size, MOVING);
    await listen(page);
    await finish(page, { celebrating: true });
    await page.waitForSelector(CELEBRATION);
    const seen = [];
    for (;;) {
        await quiet(page).catch(() => {});
        seen.push(await shownTitle(page));
        if (await atEnd(page)) break;
        await pass(page);
    }
    const at = ['Perfect en la app', '¡Ganaste una estrella!', '¡Subiste de nivel!', '¡Subiste de rango!', '¡Ganaste un cofre!', '¡Nueva especie!'].map((title) => seen.indexOf(title));
    const places = at.filter((place) => place >= 0);
    if (places.length < 5 || places.some((place, i) => i && place < places[i - 1]) || !/logros? nuevos?!|¡Nuevo logro!/.test(seen.at(-1))) fail(`orden: ${seen}`);
    const heard = await played(page);
    const [level, rankUp, chest] = ['sfx/level/level_up', 'milestone/rank_up/subiste_de_rango', 'sfx/chest/shake_pergamino'].map((clip) => heard.findIndex((one) => one === clip || (clip.includes('shake') && one.includes('shake'))));
    if (level < 0 || !(level < rankUp && rankUp < chest)) fail(`sonó ${heard}`);
    console.log(`    ${seen.join(' → ')}\n    ${heard.join(' → ')}`);
    return page;
});
scene(DESBLOQUEO, 'recorrido-cofres', ALL_SIZES, 'dev/chests-tour.html: cartas por rareza, repetidas, subidas de nivel y la cadena completa.', (size) => chestTour(size));
scene(DESBLOQUEO, 'recorrido-cofres-nivel', 1280, 'Los botones de nivel del recorrido: 1 → 2, 1 → 3, 24 → 25 y 99 → 100 (en la foto), cada uno con su sonido.', async (size) => {
    const page = await chestTour(size, MOVING);
    await listen(page);
    for (const [from, to] of [[1, 2], [1, 3], [24, 25], [99, 100]]) {
        await page.getByRole('button', { name: `Nivel ${from} → ${to}`, exact: true }).click();
        await page.waitForSelector(CELEBRATION);
        await risesTo(page, from, to, { max: to === 100 });
        await quiet(page);
        same((await played(page)).at(-1), 'sfx/level/level_up');
        if (to === 100) break;
        await page.click('.celebration-next');
        await page.waitForSelector('dialog.celebration', { state: 'detached' });
    }
    await page.waitForTimeout(800);
    return page;
});
scene(DESBLOQUEO, 'recorrido-efectos', ALL_SIZES, 'dev/sfx-tour.html: «Subir de nivel», al lado de los sonidos con los que no se debe confundir.', (size) => soundTour(size));
scene(DESBLOQUEO, 'recorrido-efectos-nivel', 390, 'El botón de level_up suena, y al pulsar otro se corta sin encimarse.', async (size) => {
    const page = await soundTour(size);
    const play = (clip) => page.locator(`[data-file="${clip}"] .play`).click();
    await play('sfx/level/level_up');
    await page.waitForTimeout(150);
    await play('milestone/rank_up/subiste_de_rango');
    await quiet(page);
    await play('sfx/level/level_up');
    await quiet(page);
    same(await played(page), ['sfx/level/level_up', 'milestone/rank_up/subiste_de_rango', 'sfx/level/level_up']);
    await page.locator('[data-file="sfx/level/level_up"]').scrollIntoViewIfNeeded();
    return page;
});

/* ---------- Grupos y compañeros: lo arma el profesor en el panel y después lo ve cada alumno ---------- */

const GRUPOS = 'grupos-companeros';
const FOUR_SIZES = [360, 390, 768, 1280];
/** [usuario, nombre, puntos, criatura [llave, etapa] o null] */
const COHORT = [
    ['grupo.zoe', 'Zoe Vidal', 0, null], ['grupo.sofia', 'Sofía Martínez López', 640, ['zorro_grafito', 2]],
    ['grupo.angel', 'Ángel Núñez', 2450, ['dragon_infinito', 3]], ['grupo.bruno', 'Bruno Díaz', 40, ['ajolote_tinta', 1]],
    ['grupo.camila', 'Camila Reyes', 1044, ['fenix_margen', 2]], ['grupo.elena', 'Elena Salas', 180, ['buho_papiro', 1]],
    ['grupo.prueba', 'Prueba Profe', 3600, ['quimera_grimorio', 3]],
];
const OTHERS = [
    ['otro.hector', 'Héctor Luna', 300, ['golem_angulos', 2]], ['otro.irene', 'Irene Paz', 90, ['tortuga_abaco', 1]],
    ['viejo.karla', 'Karla Mora', 700, ['tigre_cuarzo', 2]], ['viejo.luis', 'Luis Peña', 120, null],
    ['libre.marta', 'Marta Gil', 60, ['ajolote_tinta', 1]], ['solo.nico', 'Nico Ríos', 60, ['zorro_grafito', 1]],
];
const cohortIds = {};
for (const [username, name, points, pet] of [...COHORT, ...OTHERS]) {
    const who = await student(username, name, { gender: ['Bruno Díaz', 'Ángel Núñez'].includes(name) ? 'male' : 'female' });
    cohortIds[username] = who;
    if (points) await reward(who, 'points', points, 'adjustment', 'Saldo inicial');
    if (pet) await bestiary(who, { pets: [[...pet, 30, 1]], equipped: pet[0] });
}
// fotos de varias formas: la app siempre las guarda cuadradas, pero la base solo limita el tipo y el peso
for (const [username, shape] of Object.entries({
    'grupo.angel': [256, 256, 28], 'grupo.camila': [480, 160, 330], 'grupo.bruno': [160, 480, 150], 'grupo.sofia': [256, 256, 265],
    'grupo.zoe': [200, 256, 200], 'grupo.prueba': [256, 256, 0], 'otro.hector': [256, 256, 100],
})) await addPhoto(cohortIds[username], await drawPortrait(...shape));
await sql("insert into groups (id, code, name) values ($1, 'TALLER-UNO', 'Clase particular')", uuid());
await sql("update students set group_id = (select id from groups where code = 'TALLER-UNO') where id = $1", cohortIds['solo.nico']);

/** Espera a que ahí se lea eso, aunque haya más texto. */
const reads = (page, selector, text) => page.waitForFunction(([where, wanted]) => [...document.querySelectorAll(where)]
    .some((node) => node.innerText.replace(/\s+/g, ' ').includes(wanted)), [selector, text])
    .catch(() => fail(`${selector} no dice «${text}»`));
const groupsSay = (page, text) => reads(page, '#group-detail .status', text);
async function groupsTab(size, height) {
    const page = await admin(size, 'grupos', height);
    await page.waitForSelector('#group-rows tr, #groups-empty:not([hidden])');
    return page;
}
async function openGroup(page, code) {
    await page.click(`#group-rows tr:has(.group-code:text-is("${code}"))`);
    await page.waitForSelector(`#group-detail h2:text-is("${code}")`);
}
async function writeGroup(page, { code, name, starts, ends }) {
    await page.click('#new-group');
    const form = page.locator('#group-detail .form');
    await form.getByLabel('Código').fill(code);
    await form.getByLabel('Nombre').fill(name);
    if (starts) await form.getByLabel('Empieza (opcional)').fill(starts);
    if (ends) await form.getByLabel('Termina (opcional)').fill(ends);
    await form.locator('[type=submit]').click();
    await groupsSay(page, 'Grupo creado');
}
const candidate = (page, name) => page.locator(`.group-add li:has-text("${name}") button`);
async function addMember(page, name) {
    await page.fill('.group-add input', name);
    await candidate(page, name).click();
    await groupsSay(page, `${name} ya está en`);
}

let grouping = null;
/** Una sola vez, todo desde el panel. Las capturas de después solo leen. */
const grouped = () => grouping ??= (async () => {
    // «Clases» se llena primero: sus capturas cuentan los temas
    await taught();
    const page = await groupsTab(1280);
    await writeGroup(page, { code: 'grupo 090127', name: 'Sábados Enero 2027', starts: '2027-01-09', ends: '2027-03-06' });
    await reads(page, '#group-detail h2', 'GRUPO090127');

    // un código repetido o mal escrito se explica y no se guarda
    await page.click('#new-group');
    await page.locator('#group-detail').getByLabel('Código').fill('GRUPO090127');
    await page.locator('#group-detail').getByLabel('Nombre').fill('Otro');
    await page.click('#group-detail [type=submit]');
    await groupsSay(page, 'Ya existe un grupo con el código GRUPO090127.');
    page.problems = page.problems.filter((text) => !text.includes('status of 400'));
    await page.locator('#group-detail').getByLabel('Código').fill('grupo ñ');
    await page.click('#group-detail [type=submit]');
    await groupsSay(page, 'De 3 a 32 letras');
    await page.click('#group-detail button:text-is("Cancelar")');
    await writeGroup(page, { code: 'GRUPO150827', name: 'Domingos Agosto 2027' });
    for (const name of ['Héctor Luna', 'Irene Paz', 'Bruno Díaz']) await addMember(page, name);
    await writeGroup(page, { code: 'GRUPO050926', name: 'Sábados Septiembre 2026' });
    for (const name of ['Karla Mora', 'Luis Peña']) await addMember(page, name);
    await page.locator('#group-detail .check-row input').nth(0).check();
    await groupsSay(page, 'ya llega a GRUPO050926');

    await openGroup(page, 'GRUPO090127');
    for (const [, name] of COHORT) {
        if (name !== 'Bruno Díaz') await addMember(page, name);
    }
    // ya estaba en otro: pide confirmarlo en el mismo botón
    await page.fill('.group-add input', 'bruno d');
    await candidate(page, 'Bruno Díaz').click();
    same(await candidate(page, 'Bruno Díaz').innerText(), '¿Mover de GRUPO150827?');
    if ((await sql("select g.code from students s join groups g on g.id = s.group_id where s.username = 'grupo.bruno'"))[0].code !== 'GRUPO150827') fail('lo movió sin confirmar');
    await candidate(page, 'Bruno Díaz').click();
    await groupsSay(page, 'pasó de GRUPO150827 a GRUPO090127');
    await page.fill('.group-add input', '');

    // un mazo: sus sub-mazos salen marcados y no se pueden quitar aparte
    const deckBox = (name) => page.locator(`#group-detail .check-row:has(span:text-is("${name}")) input`);
    await deckBox('Fracciones').focus();
    await page.keyboard.press('Space');
    await groupsSay(page, '«Fracciones» ya llega a GRUPO090127');
    if (await page.evaluate(() => document.activeElement.type) !== 'checkbox') fail('marcar un mazo perdió el foco');
    if (!await deckBox('Suma y resta').isChecked() || !await deckBox('Suma y resta').isDisabled()) fail('el sub-mazo no viene con el suyo');

    // un tema solo para este grupo; los que ya había son de todos
    await page.click('[data-tab=clases]');
    await page.waitForSelector('#lessons-body:not([hidden])');
    await writeTopic(page, { title: 'Fracciones de la cohorte', description: 'Lo que vimos el sábado.', deck: 'Fracciones' });
    await writeVideo(page, 'Fracciones de la cohorte', { link: VIDEOS.mixtas, title: 'Sumar fracciones', duration: '6:40' });
    await turn(page, 'Sumar fracciones');
    await turn(page, 'Fracciones de la cohorte');
    if (!/Ningún grupo lo ve/.test(await topicRow(page, 'Fracciones de la cohorte').innerText())) fail('no avisa que nadie lo ve');
    const cohort = (code, state) => audienceBox(page, 'Fracciones de la cohorte', code, state);
    if (await cohort('GRUPO050926').count() !== 1) fail('falta un grupo activo');
    await cohort('GRUPO150827').check();
    await lessonsSay(page, 'habilitado para GRUPO150827');
    await cohort('GRUPO150827', 'hidden').check();
    await lessonsSay(page, 'oculto para GRUPO150827');

    await page.click('[data-tab=grupos]');
    await page.waitForSelector('#group-detail h2:text-is("GRUPO090127")');
    await page.locator('#group-detail .assign-topics li:has-text("Fracciones de la cohorte") input[value=on]').check();
    await groupsSay(page, 'habilitado para GRUPO090127');

    // archivar pregunta ahí mismo
    await openGroup(page, 'GRUPO050926');
    await page.click('#group-detail button:text-is("Archivar grupo")');
    if ((await sql("select is_archived from groups where code = 'GRUPO050926'"))[0].is_archived) fail('archivó sin confirmar');
    await page.click('#group-detail button:text-is("Sí, archivar")');
    await groupsSay(page, 'Grupo archivado');
    same(await page.locator('#group-state').inputValue(), 'archived');
    if (await page.locator('.group-add').isVisible()) fail('un archivado deja agregar alumnos');

    // la cuenta de prueba se oculta en su detalle
    await page.click('[data-tab=alumnos]');
    await page.waitForSelector('#student-rows tr');
    await openStudent(page, 'grupo.prueba');
    await page.getByRole('switch', { name: 'Ocultar de Compañeros' }).click();
    await reads(page, '#student-detail .status', 'Ya no aparece');
    // y un nombre corto distinto
    await openStudent(page, 'grupo.elena');
    await page.fill('#student-companions .form-line input', 'Ele S.');
    await page.click('button:text-is("Guardar nombre corto")');
    await reads(page, '#student-detail .status', 'verán «Ele S.»');

    if (page.problems.length) fail(page.problems.join('; '));
    await page.context().close();
})();

scene(GRUPOS, 'panel-grupos', FOUR_SIZES, 'Pestaña «Grupos»: código, nombre, alumnos, mazos y temas de cada grupo activo. En computadora, con uno abierto.', async (size) => {
    await grouped();
    const page = await groupsTab(size);
    await reads(page, '#group-count', '3 grupos');
    if (size === 1280) await openGroup(page, 'GRUPO090127');
    return page;
});
scene(GRUPOS, 'panel-grupo', FOUR_SIZES, 'El detalle de un grupo: sus datos y archivar; sus alumnos con el buscador; sus mazos con los sub-mazos que arrastran; y sus temas, cada uno habilitado u oculto.', async (size) => {
    await grouped();
    const page = await groupsTab(size, size === 1280 ? 1900 : 2500);
    await openGroup(page, 'GRUPO090127');
    await reads(page, '#group-members', 'grupo.prueba');
    return page;
});
scene(GRUPOS, 'panel-grupo-nuevo', [360, 1280], 'Crear un grupo: dice cómo quedará el código antes de guardarlo.', async (size) => {
    await grouped();
    const page = await groupsTab(size);
    await page.click('#new-group');
    await page.locator('#group-detail').getByLabel('Código').fill('grupo 100428');
    await reads(page, '#group-detail .field small', 'Se guardará como GRUPO100428');
    return page;
});
scene(GRUPOS, 'panel-grupo-archivar', [360, 1280], 'Archivar pregunta en su lugar y explica qué se conserva y qué se detiene.', async (size) => {
    await grouped();
    const page = await groupsTab(size);
    await openGroup(page, 'GRUPO150827');
    await page.click('#group-detail button:text-is("Archivar grupo")');
    await reads(page, '#group-archive', 'conservan todo su historial');
    return page;
});
scene(GRUPOS, 'panel-grupo-mover', [360, 1280], 'Agregar a quien ya está en otro grupo: avisa de cuál se va a mover.', async (size) => {
    await grouped();
    const page = await groupsTab(size, 1200);
    await openGroup(page, 'GRUPO150827');
    await page.fill('.group-add input', 'camila');
    await candidate(page, 'Camila Reyes').click();
    same(await candidate(page, 'Camila Reyes').innerText(), '¿Mover de GRUPO090127?');
    return page;
});
scene(GRUPOS, 'panel-archivados', FOUR_SIZES, 'Los grupos archivados, en su propio filtro. Conservan sus alumnos.', async (size) => {
    await grouped();
    const page = await groupsTab(size, 1100);
    await page.selectOption('#group-state', 'archived');
    await openGroup(page, 'GRUPO050926');
    await reads(page, '#group-members', 'Karla Mora');
    return page;
});
scene(GRUPOS, 'panel-alumnos', FOUR_SIZES, '«Alumnos» filtrado por un grupo, con su código en cada fila.', async (size) => {
    await grouped();
    const page = await admin(size, 'alumnos');
    await page.waitForSelector('#student-rows tr');
    await page.selectOption('#student-group', { label: 'GRUPO090127' });
    await reads(page, '#student-count', '7 alumnos');
    await page.selectOption('#student-group', 'none');
    if (/GRUPO/.test(await page.locator('#student-rows').innerText())) fail('«Sin grupo» enseña a alguien con grupo');
    await page.selectOption('#student-group', { label: 'GRUPO090127' });
    return page;
});
scene(GRUPOS, 'panel-alumno-grupo', FOUR_SIZES, 'En el detalle del alumno: su grupo, cómo lo ven sus compañeros y «Ocultar de Compañeros». Debajo, sus asignaciones cuentan los mazos del grupo.', async (size) => {
    await grouped();
    const page = await admin(size, 'alumnos', 1500);
    await page.waitForSelector('#student-rows tr');
    await openStudent(page, 'grupo.prueba');
    for (const key of ['profile', 'rewards', 'shop', 'packs']) await page.click(`#student-detail [aria-controls=student-${key}]`);
    await reads(page, '#student-detail', 'Sus compañeros verán: Prueba P.');
    await reads(page, '#student-assignments', 'Incluido (grupo)');
    return page;
});
scene(GRUPOS, 'panel-clases', FOUR_SIZES, '«Clases»: quién ve cada tema. Uno es de todos; otro, solo de los grupos marcados, y en uno de ellos sigue oculto.', async (size) => {
    await grouped();
    const page = await classes(size, 2300);
    await unfold(page, 'Fracciones de la cohorte');
    await unfold(page, 'Fracciones mixtas');
    await reads(page, '#lesson-topics', 'Lo ven: GRUPO090127');
    for (const image of await page.locator('.lesson-thumb img').all()) await image.evaluate((node) => node.decode());
    return page;
});

/** Entra desde la tarjeta del inicio. */
async function matesPage(username, size, options) {
    await grouped();
    const page = await home(username, size, options);
    const answered = page.waitForResponse((response) => response.url().includes('get_classmates') && response.request().method() === 'POST');
    await page.click('#classmates-card');
    await page.waitForURL(/classmates\.html/);
    page.payload = await (await answered).json();
    await page.waitForSelector('#classmates[aria-busy=false]');
    return page;
}
const matesShown = (page) => page.locator('.mate-name').allInnerTexts().then((names) => names.map((name) => name.replace(/\s+/g, ' ').trim()));
/** Ni una llave de más en lo que llegó, ni una palabra que compare en lo que se ve. */
async function nothingLeaks(page) {
    const allowed = ['avatar_path', 'display_name', 'equipped_pet', 'is_self', 'level', 'rank_name', 'theme_key'];
    for (const mate of page.payload.members) {
        same(Object.keys(mate).sort(), allowed);
        if (mate.equipped_pet) same(Object.keys(mate.equipped_pet).sort(), ['description', 'rarity', 'species_key', 'species_name', 'stage', 'stage_name']);
    }
    const text = await page.locator('#classmates').innerText();
    if (/#\d|punto|estrella|racha|Perfect|XP|@|lugar/i.test(text)) fail(`compara o cuenta de más: ${text}`);
}
scene(GRUPOS, 'inicio', [360, 390, 768, 1024, 1280, 1440], 'El inicio con las tres tarjetas de acceso: Tienda y clases a la par, y Compañeros en su fila con el código y cuántos son. Siguen siendo tres pestañas.', async (size) => {
    await grouped();
    const page = await home('grupo.sofia', size);
    await reads(page, '#classmates-count', 'GRUPO090127 · 5 compañeros');
    await reads(page, '#lessons-count', '3 temas disponibles');
    await reads(page, '#pending-cards', 'pendiente');
    if (await page.locator('.site-nav a').count() !== 3) fail('no son tres pestañas');
    await expectLayout(page);
    return page;
});
scene(GRUPOS, 'inicio-sin-grupo', [360, 1280], 'Sin grupo, la tarjeta lo dice.', async (size) => {
    await grouped();
    const page = await home('libre.marta', size);
    await reads(page, '#classmates-count', 'Aún sin grupo');
    return page;
});
scene(GRUPOS, 'clases', FOUR_SIZES, '«Clases y repaso» de alguien de GRUPO090127: los temas de todos y el de su grupo.', async (size) => {
    await grouped();
    const page = await home('grupo.sofia', size);
    await page.goto(`${BASE}/lessons.html`);
    await page.waitForSelector('#lessons[aria-busy=false]');
    same(await page.locator('.topic').count(), 3);
    await openTopic(page, 'Fracciones de la cohorte');
    return page;
});
scene(GRUPOS, 'clases-otro-grupo', [360, 1280], 'En GRUPO150827 el tema está asignado pero oculto; sin grupo tampoco se ve. Su título no llega al navegador.', async (size) => {
    await grouped();
    const page = await home(size === 360 ? 'otro.hector' : 'libre.marta', size);
    await page.goto(`${BASE}/lessons.html`);
    await page.waitForSelector('#lessons[aria-busy=false]');
    if (/cohorte|Sumar fracciones/.test(await page.content())) fail('ve un tema de otro grupo');
    same(await page.locator('.topic').count(), 2);
    return page;
});
scene(GRUPOS, 'estudio', FOUR_SIZES, 'El estudio de GRUPO090127: las tarjetas del mazo del grupo, sin ninguna asignación propia.', async (size) => {
    await grouped();
    const page = await study('grupo.sofia', size);
    if (!await visible(page, '#card')) fail('no le llegó ninguna tarjeta');
    return page;
});
scene(GRUPOS, 'mis-tarjetas', [360, 1280], '«Mis tarjetas» no cambia con el grupo: son sus estrellas y sus paquetes.', async (size) => {
    await grouped();
    return cardsPage('grupo.sofia', size);
});
scene(GRUPOS, 'estudio-archivado', [360, 1280], 'Con el grupo archivado ya no hay tarjetas del grupo.', async (size) => {
    await grouped();
    const page = await home('viejo.karla', size);
    await reads(page, '#pending-cards', 'Todavía no hay tarjetas');
    return page;
});
scene(GRUPOS, 'companeros', FOUR_SIZES, 'Compañeros de GRUPO090127 en orden alfabético, con nombre corto, familiar, rango y nivel. No sale la cuenta de prueba, ni nadie de otro grupo, ni una sola cifra que compare.', async (size) => {
    const page = await matesPage('grupo.sofia', size);
    same(await matesShown(page), ['Ángel N.', 'Bruno D.', 'Camila R.', 'Ele S.', 'Sofía L. Tú', 'Zoe V.']);
    await nothingLeaks(page);
    const images = page.locator('#mates .habitat img');
    for (const image of await images.all()) await image.evaluate((node) => node.decode());
    return page;
});
scene(GRUPOS, 'companeros-cuenta-oculta', 390, 'La cuenta de prueba, oculta para los demás, sí ve a todo el grupo y a sí misma.', async (size) => {
    const page = await matesPage('grupo.prueba', size);
    const names = await matesShown(page);
    same(names.length, 7);
    same(names[4], 'Prueba P. Tú');
    return page;
});
scene(GRUPOS, 'companeros-otro-grupo', [360, 1280], 'GRUPO150827 solo ve a los suyos: Bruno ya no está aquí.', async (size) => {
    const page = await matesPage('otro.hector', size);
    same(await matesShown(page), ['Héctor L. Tú', 'Irene P.']);
    return page;
});
scene(GRUPOS, 'companeros-archivado', FOUR_SIZES, 'Un grupo archivado: «Grupo finalizado». Se siguen viendo entre ellos y a nadie más.', async (size) => {
    const page = await matesPage('viejo.karla', size);
    await reads(page, '#group-done', 'Grupo finalizado');
    same(await matesShown(page), ['Karla M. Tú', 'Luis P.']);
    return page;
});
scene(GRUPOS, 'companeros-sin-grupo', FOUR_SIZES, 'Sin grupo: dice qué falta y quién lo hace.', async (size) => {
    const page = await matesPage('libre.marta', size);
    await reads(page, '#note', 'Tu profe aún no te asigna a un grupo.');
    same(JSON.stringify(page.payload), '{"group":null,"members":[]}');
    if (await visible(page, '#switches')) fail('ofrece pausar y callar sin criaturas');
    return page;
});
scene(GRUPOS, 'companeros-solo', [360, 1280], 'Una sola persona en el grupo.', async (size) => {
    const page = await matesPage('solo.nico', size);
    await reads(page, '#note', 'Por ahora solo estás tú.');
    return page;
});
scene(GRUPOS, 'companeros-anchos', 1280, 'La cuadrícula pasando por 320, 359, 703, 704, 895, 896 y 1920 px, y con el texto al doble: ningún nombre ni rango se sale de su tarjeta.', async (size) => {
    const page = await matesPage('grupo.sofia', size);
    const columns = { 320: 2, 359: 2, 703: 2, 704: 3, 895: 3, 896: 4, 1920: 4 };
    const spills = () => page.evaluate(() => document.documentElement.scrollWidth > innerWidth
        || [...document.querySelectorAll('.mate')].some((mate) => [...mate.querySelectorAll('.mate-name, .mate-rank, .level-badge')].some((node) => {
            const [inner, outer] = [node.getBoundingClientRect(), mate.getBoundingClientRect()];
            return inner.left < outer.left - 1 || inner.right > outer.right + 1;
        })));
    for (const [width, wanted] of Object.entries(columns)) {
        await page.setViewportSize({ width: Number(width), height: 800 });
        same(await page.locator('#mates').evaluate((node) => getComputedStyle(node).gridTemplateColumns.split(' ').length), wanted);
        if (await spills()) fail(`a ${width} px algo se sale`);
    }
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.addStyleTag({ content: 'html { font-size: 200% }' });
    if (await spills()) fail('con el texto al doble algo se sale');
    return page;
});
const openMate = (page, name) => page.locator(`.mate:has-text("${name}") button`).click();
scene(GRUPOS, 'carta', FOUR_SIZES, 'Al tocar a un compañero: su familiar en la carta del Bestiario, solo para mirar. Dice de quién es, su rango y su nivel. Al abrir y al tocarlo suena.', async (size) => {
    const page = await matesPage('grupo.sofia', size, MOVING);
    await listen(page);
    await openMate(page, 'Ángel N.');
    await page.waitForSelector('#mate-dialog[open]');
    await reads(page, '#mate-owner', 'Familiar de Ángel N.');
    await reads(page, '#mate-rank', `Sabio Astral, nivel ${levelFor(2450, 3500).level}`);
    if (await page.locator('#mate-dialog').locator('.xp-bar, .stage-pick, :text("Equipar"), :text("Evolucionar")').count()) fail('deja hacer algo');
    await quiet(page);
    await page.click('#mate-dialog .pet-cry');
    if (!await page.locator('#mate-dialog [data-gesture]').count()) fail('no salta');
    await quiet(page);
    same(await played(page), ['sfx/pets/dragon_infinito@3', 'sfx/pets/dragon_infinito@3']);
    const fits = await page.locator('#mate-dialog').evaluate((node) => node.scrollHeight <= node.clientHeight + 1);
    if (!fits) fail('la carta no cabe entera');
    await page.waitForTimeout(900);
    return page;
});
scene(GRUPOS, 'carta-propia', [360, 1280], 'La propia dice «Tu familiar». Con movimiento reducido no hay entrada ni destello.', async (size) => {
    const page = await matesPage('grupo.sofia', size);
    await page.locator('.mate:has-text("Sofía L.") button').focus();
    await page.keyboard.press('Enter');
    await reads(page, '#mate-owner', 'Tu familiar');
    await still(page);
    // Escape la cierra y el foco vuelve a su tarjeta
    await page.keyboard.press('Escape');
    if (!await page.evaluate(() => document.activeElement.matches('.mate-face'))) fail('perdió el foco al cerrar');
    await page.keyboard.press('Enter');
    return page;
});
scene(GRUPOS, 'companeros-movimiento', [390, 1280], 'Con movimiento: cada criatura respira a destiempo; en pausa se quedan quietas y al ocultar la pestaña no queda ningún gesto. Quien no tiene familiar no es un botón.', async (size) => {
    const page = await matesPage('grupo.sofia', size, MOVING);
    const delays = await page.locator('#mates .pixels').evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).animationDelay));
    if (new Set(delays).size < 3) fail(`respiran a la vez: ${delays}`);
    if (await page.locator('.mate:has-text("Zoe V.") button').count()) fail('sin familiar abre algo');
    await page.click('#pet-pause');
    same(await page.locator('#mates .pixels').first().evaluate((node) => getComputedStyle(node).animationPlayState), 'paused');
    return page;
});

/* ---------- La foto de cada quien en Compañeros ---------- */

const FOTOS = 'companeros-avatares';
/** Espera a que cada círculo tenga su dibujo, y dice cuáles son fotos y cuáles la silueta. */
async function photosShown(page, scope = '#mates') {
    const images = page.locator(`${scope} .mate-photo img`);
    for (const image of await images.all()) await image.scrollIntoViewIfNeeded();
    await page.waitForFunction((where) => [...document.querySelectorAll(`${where} .mate-photo img`)]
        .every((image) => image.src && image.complete && image.naturalWidth), scope).catch(() => fail('una foto quedó a medias'));
    return images.evaluateAll((nodes) => nodes.map((node) => {
        const { width, height } = node.getBoundingClientRect();
        if (node.alt !== '') throw new Error('la foto repite el nombre en voz alta');
        return `${node.classList.contains('is-photo') ? 'foto' : 'silueta'}${Math.abs(width - height) > 0.5 ? ' deformada' : ''}`;
    }));
}
/** Los dos círculos de una foto: ni la criatura queda debajo ni el nombre se corta. */
const nothingCovered = (page) => page.evaluate(() => [...document.querySelectorAll('.mate')].every((mate) => {
    const [disc, scene, name] = ['.mate-photo', '.scene', '.mate-name'].map((part) => mate.querySelector(part).getBoundingClientRect());
    return disc.top >= scene.bottom && disc.right <= name.left && name.right <= mate.getBoundingClientRect().right + 1;
}));
scene(FOTOS, 'companeros', FOUR_SIZES, 'Cada foto junto a su nombre, con el metal de su rango. Ángel, cuadrada; Bruno, vertical; Camila, panorámica (las dos recortadas al centro); Elena, sin foto; Sofía, la propia; Zoe, con foto y sin familiar.', async (size) => {
    const page = await matesPage('grupo.sofia', size);
    await nothingLeaks(page);
    same(await photosShown(page), ['foto', 'foto', 'foto', 'silueta', 'foto', 'foto']);
    if (!await nothingCovered(page)) fail('una foto tapa algo');
    return page;
});
scene(FOTOS, 'cuenta-oculta', 390, 'La cuenta oculta ve las fotos de su grupo y la suya; a los demás no les llega ni su ruta.', async (size) => {
    const page = await matesPage('grupo.prueba', size);
    same((await photosShown(page)).filter((kind) => kind === 'foto').length, 6);
    return page;
});
scene(FOTOS, 'otro-grupo', [360, 1280], 'Otro grupo: solo sus fotos. Pedir el enlace de una ajena no lo da, ni sabiendo su ruta.', async (size) => {
    const page = await matesPage('otro.hector', size);
    same(await photosShown(page), ['foto', 'silueta']);
    const [{ avatar_path: foreign }] = await sql('select avatar_path from students where id = $1', cohortIds['grupo.angel']);
    const answer = await page.evaluate(async (path) => {
        const { getPhotoUrl, getPhotoUrls } = await import('./assets/js/student-api.js');
        return [(await getPhotoUrls([path])).size, await getPhotoUrl(path)];
    }, foreign);
    same(answer, [0, null]);
    page.problems = page.problems.filter((text) => !text.includes('status of 400'));
    return page;
});
scene(FOTOS, 'foto-que-falla', [360, 1280], 'La foto de Ángel no se descarga: se pide otro enlace una vez y queda la silueta, nunca una imagen rota. Las demás siguen.', async (size) => {
    await grouped();
    const page = await home('grupo.sofia', size);
    let asked = 0;
    const [{ avatar_path: broken }] = await sql('select avatar_path from students where id = $1', cohortIds['grupo.angel']);
    await page.route(`**/${broken}?**`, (route) => { asked += 1; return route.fulfill({ status: 404, body: '' }); });
    await page.goto(`${BASE}/classmates.html`);
    await page.waitForSelector('#classmates[aria-busy=false]');
    await page.waitForFunction(() => document.querySelector('.mate-photo img').src.includes('user-profile-photo'));
    same(await photosShown(page), ['silueta', 'foto', 'foto', 'silueta', 'foto', 'foto']);
    if (asked > 2) fail(`insistió ${asked} veces`);
    page.problems = page.problems.filter((text) => !text.includes('status of 404'));
    return page;
});
scene(FOTOS, 'enlace-vencido', 390, 'Si el enlace venció antes de llegar a esa foto, se pide otro y la foto sale.', async (size) => {
    await grouped();
    const page = await home('grupo.sofia', size);
    const seen = new Set();
    await page.route('**/storage/v1/object/sign/avatars/**', (route) => {
        const url = route.request().url();
        if (route.request().method() !== 'GET' || seen.has(url)) return route.continue();
        seen.add(url);
        return route.fulfill({ status: 400, body: '' });
    });
    await page.goto(`${BASE}/classmates.html`);
    await page.waitForSelector('#classmates[aria-busy=false]');
    await page.waitForFunction(() => document.querySelectorAll('.mate-photo img.is-photo').length === 5);
    same(await photosShown(page), ['foto', 'foto', 'foto', 'silueta', 'foto', 'foto']);
    page.problems = page.problems.filter((text) => !text.includes('status of 400'));
    return page;
});
scene(FOTOS, 'sin-enlaces', 360, 'Si Storage no responde, la página sale completa y con siluetas.', async (size) => {
    await grouped();
    const page = await home('grupo.sofia', size);
    await page.route('**/storage/v1/**', (route) => route.abort());
    await page.goto(`${BASE}/classmates.html`);
    await page.waitForSelector('#classmates[aria-busy=false]');
    await page.waitForFunction(() => [...document.querySelectorAll('.mate-photo img')].every((image) => image.src));
    same(new Set(await photosShown(page)).size, 1);
    page.problems = page.problems.filter((text) => !text.includes('ERR_FAILED'));
    return page;
});
const cardPhoto = (name, title, sizes, about, wanted) => scene(FOTOS, name, sizes, about, async (size) => {
    const page = await matesPage('grupo.sofia', size);
    await openMate(page, title);
    await page.waitForSelector('#mate-dialog[open]');
    same(await photosShown(page, '#mate-dialog'), [wanted]);
    if (!await page.locator('#mate-dialog').evaluate((node) => node.scrollHeight <= node.clientHeight + 1)) fail('la carta no cabe entera');
    return page;
});
cardPhoto('carta', 'Ángel N.', FOUR_SIZES, 'En la carta: su foto, de quién es, su rango y su nivel.', 'foto');
cardPhoto('carta-rango-largo', 'Camila R.', [360, 1280], 'El rango más largo, con una foto panorámica.', 'foto');
cardPhoto('carta-sin-foto', 'Ele S.', [360, 1280], 'Quien no tiene foto, con la misma silueta.', 'silueta');
scene(FOTOS, 'anchos', 1280, 'A 320, 359, 703, 704, 895, 896 y 1920 px, y con el texto al doble: ninguna foto tapa a la criatura ni saca al nombre de su tarjeta.', async (size) => {
    const page = await matesPage('grupo.sofia', size);
    await photosShown(page);
    const check = async (when) => {
        if (!await nothingCovered(page) || await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) fail(`${when} algo se encima o se sale`);
    };
    for (const width of [320, 359, 703, 704, 895, 896, 1920]) {
        await page.setViewportSize({ width, height: 800 });
        await check(`a ${width} px`);
    }
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.addStyleTag({ content: 'html { font-size: 200% }' });
    await check('con el texto al doble');
    return page;
});

// en las demás pantallas las novedades no vienen al caso
for (const { id } of await sql('select id from students where deactivated_at is null')) {
    if (!withNews.has(id)) await asUser(id, `select acknowledge_celebrations(array(select unnest(refs) from ${RPC}()))`);
}

/** Un retrato de muestra de esas medidas: una figura al centro, con franjas que solo se ven si no se recorta. */
async function drawPortrait(width, height, hue) {
    const page = await browser.newPage();
    const url = await page.evaluate(([w, h, tone]) => {
        const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
        const draw = canvas.getContext('2d');
        const side = Math.min(w, h);
        const circle = (x, y, r, color) => { draw.fillStyle = color; draw.beginPath(); draw.arc(x, y, r, 0, 7); draw.fill(); };
        draw.fillStyle = '#ff00ff';
        draw.fillRect(0, 0, w, h);
        draw.fillStyle = `hsl(${tone} 45% 55%)`;
        draw.fillRect((w - side) / 2, (h - side) / 2, side, side);
        draw.save();
        draw.beginPath();
        draw.rect((w - side) / 2, (h - side) / 2, side, side);
        draw.clip();
        circle(w / 2, h / 2 + side * 0.52, side * 0.34, `hsl(${tone} 50% 28%)`);
        circle(w / 2, h / 2 - side * 0.06, side * 0.24, '#3a2620');
        circle(w / 2, h / 2, side * 0.2, '#e0a981');
        draw.restore();
        return canvas.toDataURL('image/webp', 0.9);
    }, [width, height, hue]);
    await page.close();
    return Buffer.from(url.split(',')[1], 'base64');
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

/* ---------- El panel ágil: listas largas, estados honestos y «Quitar foto» ---------- */

const AGIL = 'panel-agil';
const HIDDEN_TOPIC = 'Proporciones del sábado';
let agileSetup = null;
/** Sobre los grupos de arriba: un tema oculto, un mazo con sub-mazos y alguien con foto a quien quitársela. */
const agile = () => agileSetup ??= (async () => {
    await grouped();
    const group = uuid();
    await sql("insert into groups (id, code, name) values ($1, 'GRUPO310127', 'Domingos Enero 2027')", group);
    const ids = {};
    for (const [username, name, pet, hue] of [['foto.pablo', 'Pablo Ortiz', 'golem_angulos', 200], ['foto.rita', 'Rita Sol', 'ajolote_tinta', 20]]) {
        ids[username] = await student(username, name, { gender: username === 'foto.pablo' ? 'male' : 'female' });
        await reward(ids[username], 'points', 120, 'adjustment', 'Saldo inicial');
        await bestiary(ids[username], { pets: [[pet, 1, 30, 1]], equipped: pet });
        await addPhoto(ids[username], await drawPortrait(256, 256, hue));
        await sql('update students set group_id = $2 where id = $1', ids[username], group);
    }
    const page = await classes(1280);
    await writeTopic(page, { title: HIDDEN_TOPIC });
    await page.click('[data-tab=grupos]');
    await openGroup(page, 'GRUPO150827');
    await page.locator('#group-detail .check-row:has(span:text-is("Álgebra")) input').check();
    await groupsSay(page, '«Álgebra» ya llega a GRUPO150827');
    await page.context().close();
    return ids;
})();
/** Lo que de verdad se puede tocar y mide menos de 44 px. */
const smallTargets = (page) => page.evaluate(() => [...document.querySelectorAll('#panel :is(button, a[href], select, input, summary, textarea)')]
    .map((node) => {
        // una casilla o un radio se tocan también por su etiqueta
        const target = node.matches('[type=checkbox], [type=radio]') ? node.closest('label') ?? node : node;
        const { width, height } = target.getBoundingClientRect();
        const shown = width > 1 && height > 1 && getComputedStyle(target).visibility !== 'hidden';
        return shown && (height < 43.5 || width < 43.5) ? `${target.tagName}.${target.className} «${target.textContent.trim().slice(0, 30)}» ${Math.round(width)}×${Math.round(height)}` : null;
    }).filter(Boolean));
async function reachable(page) {
    if (page.viewportSize().width >= 768) return;
    const found = await smallTargets(page);
    if (found.length) fail(`miden menos de 44 px: ${[...new Set(found)].slice(0, 6).join(' | ')}`);
}
/** El encabezado del detalle está a la vista, por más que se haya bajado. */
async function headStays(page, scope, title) {
    const head = page.locator(`${scope} .detail-head`);
    const { top, bottom } = await head.evaluate((node) => node.getBoundingClientRect().toJSON());
    if (top < -1 || bottom > page.viewportSize().height) fail(`el encabezado se fue: ${top}`);
    same(await head.locator('h2').innerText(), title);
}
const scrolled = (page, selector) => page.locator(selector).evaluate((node) => node.scrollTop);
/** El panel desliza por dentro: la captura es de lo que se ve, con la ventana tal cual. */
const windowOnly = (page) => { page.viewportShot = true; return page; };

scene(AGIL, 'segundo-grupo', [360, 390], 'En el teléfono, el segundo grupo abre desde arriba aunque el primero quedara abajo, con el foco en su código; al bajar, el código y «Volver a la lista» siguen ahí.', async (size) => {
    await agile();
    const page = await groupsTab(size);
    await openGroup(page, 'GRUPO090127');
    await page.locator('#group-detail').evaluate((node) => node.scrollTo(0, node.scrollHeight));
    await page.click('#back-to-groups');
    await openGroup(page, 'GRUPO150827');
    same(await scrolled(page, '#group-detail'), 0);
    if (!await page.evaluate(() => document.activeElement.matches('#group-detail h2'))) fail('el foco no quedó en el encabezado');
    const { height } = await page.locator('#back-to-groups').boundingBox();
    if (height < 44) fail(`«Volver a la lista» mide ${height}`);
    await page.locator('#group-detail').evaluate((node) => node.scrollTo(0, 420));
    await headStays(page, '#group-detail', 'GRUPO150827');
    await reachable(page);
    return windowOnly(page);
});
for (const [size, code] of [[360, 'GRUPO150827'], [390, 'TALLER-UNO'], [1280, 'GRUPO310127']]) {
    scene(AGIL, 'oculto-en-clases', size, 'Un tema oculto en «Clases» se puede asignar, y lo dice: en su renglón y en el aviso, con el enlace para ir a encenderlo.', async () => {
        await agile();
        const page = await groupsTab(size);
        await openGroup(page, code);
        const row = page.locator(`#group-topics li:has(span:text-is("${HIDDEN_TOPIC}"))`);
        await row.locator('input[value=on]').check();
        await groupsSay(page, 'oculto en Clases');
        await reads(page, '#group-topics', 'Asignado, pero oculto en Clases');
        same(await row.locator('input[value=on] + *').innerText(), 'En espera');
        await row.evaluate((node) => node.scrollIntoView({ block: 'center' }));
        await reachable(page);
        return windowOnly(page);
    });
}
scene(AGIL, 'estados-de-un-tema', 360, 'Tres estados a la vista: sin asignar, oculto y habilitado. Ocultar no quita el tema, y al volver a la pestaña sigue oculto.', async (size) => {
    await agile();
    const page = await groupsTab(size);
    await openGroup(page, 'GRUPO310127');
    const row = page.locator('#group-topics li:has(span:text-is("Fracciones de la cohorte"))');
    await row.locator('input[value=on]').check();
    await groupsSay(page, 'quedó habilitado');
    await row.locator('input[value=hidden]').check();
    await groupsSay(page, 'oculto para GRUPO310127');
    await page.click('[data-tab=clases]');
    await page.click('[data-tab=grupos]');
    if (!await row.locator('input[value=hidden]').isChecked()) fail('volvió a encenderse solo');
    await row.evaluate((node) => node.scrollIntoView({ block: 'center' }));
    await reachable(page);
    return windowOnly(page);
});
scene(AGIL, 'clases-plegada', [360, 390, 1280], '«Clases» entra plegada: cada tema en un renglón, con el buscador, los filtros y cuántos se muestran arriba.', async (size) => {
    await agile();
    const page = await classes(size);
    if (await page.locator('.lesson-video, .lesson-thumb').count()) fail('construyó videos sin abrirlos');
    await reads(page, '#lessons-tools', 'Mostrando');
    await reachable(page);
    return page;
});
scene(AGIL, 'clases-busqueda', [360, 1280], 'Buscar sin acentos ni mayúsculas, en el título del tema y en los de sus videos, combinado con un filtro.', async (size) => {
    await agile();
    const page = await classes(size);
    await page.getByRole('searchbox').fill('SUMAR FRACCIONES');
    await reads(page, '#lessons-tools', 'Mostrando 1 de');
    await reads(page, '#lesson-topics', 'video: «Sumar fracciones»');
    await unfold(page, 'Fracciones de la cohorte');
    await reachable(page);
    return page;
});
scene(AGIL, 'mazos-del-grupo', [360, 390, 1280], 'Un mazo sin tarjetas propias dice cuántas reparten sus sub-mazos, con buscador y filtro.', async (size) => {
    await agile();
    const page = await groupsTab(size);
    await openGroup(page, 'GRUPO150827');
    const row = page.locator('#group-detail .check-row:has(span:text-is("Álgebra"))');
    const said = await row.evaluate((node) => node.closest('li').innerText);
    if (!/en sub-mazos/.test(said) || /\b0 tarjetas/.test(said)) fail(`Álgebra dice «${said}»`);
    await row.evaluate((node) => node.closest('.section').scrollIntoView());
    await reachable(page);
    return windowOnly(page);
});
scene(AGIL, 'origen-de-tarjeta', [360, 390, 1280], 'En el detalle del alumno, cada tarjeta dice de dónde le llega, en texto y en dos líneas.', async (size) => {
    await agile();
    const page = await admin(size, 'alumnos');
    await openStudent(page, 'otro.irene');
    await onlySection(page, 'assignments');
    for (const deck of ['Álgebra', 'Ecuaciones de primer grado']) {
        await page.locator(`.assign-tree button.assign-name:has-text("${deck}")`).click();
    }
    await reads(page, '.assign-tree', 'Del mazo «Álgebra» de GRUPO150827');
    // desde el título de la sección: nada queda a medias debajo del encabezado pegajoso
    await page.locator('#student-detail .section-toggle[aria-controls="student-assignments"]').evaluate((node) => node.closest('.section').scrollIntoView());
    await reachable(page);
    return windowOnly(page);
});
scene(AGIL, 'mazos-botones', [360, 390], 'En el teléfono, los botones de abrir y cerrar mazos miden 44 px y la tabla no se sale.', async (size) => {
    await agile();
    const page = await admin(size, 'mazos');
    await page.waitForSelector('[data-view=mazos] .twisty');
    await reachable(page);
    return page;
});
scene(AGIL, 'quitar-foto', 390, '«Quitar foto» pide un segundo toque en el mismo botón.', async (size) => {
    await agile();
    const page = await admin(size, 'alumnos');
    await openStudent(page, 'foto.pablo');
    await page.click('#student-detail .unphoto');
    same(await page.locator('#student-detail .unphoto').innerText(), '¿Quitar su foto?');
    await reachable(page);
    return windowOnly(page);
});
/** De punta a punta: la ve su compañera, el profesor la quita y ya nadie la ve. Escribe, por eso va en una sola captura. */
scene(AGIL, 'foto-quitada', 390, 'Después de confirmar, Compañeros enseña la silueta (en el panel: [panel-sin-foto-390.png](panel-sin-foto-390.png)). El archivo y la referencia ya no existen, y su dueño puede seguir guardando su nombre.', async (size) => {
    const ids = await agile();
    const mate = await matesPage('foto.rita', size);
    same(await photosShown(mate), ['foto', 'foto']);
    // su propia pantalla ya estaba abierta cuando se la quitaron
    const own = await home('foto.pablo', size);
    const photoOf = (node) => node.locator('#avatar .profile-photo').getAttribute('src');
    await own.waitForFunction(() => document.querySelector('#avatar .profile-photo').src.includes('token='));
    const page = await admin(size, 'alumnos');
    await openStudent(page, 'foto.pablo');
    const button = page.locator('#student-detail .unphoto');
    await button.click();
    if ((await sql('select avatar_path from students where id = $1', ids['foto.pablo']))[0].avatar_path === null) fail('la quitó sin confirmar');
    await button.click();
    await reads(page, '#student-detail', 'Se quitó su foto');
    if (await button.isVisible()) fail('el botón sigue sin haber foto');
    const [{ avatar_path: path }] = await sql('select avatar_path from students where id = $1', ids['foto.pablo']);
    same(path, null);
    const [{ count }] = await sql("select count(*)::int as count from storage.objects where bucket_id = 'avatars' and name like $1", `${ids['foto.pablo']}/%`);
    same(count, 0);

    await own.click('.avatar');
    await own.fill('#profile-name', 'Pablito');
    await own.click('#profile-save');
    await own.waitForSelector('#profile-dialog[open]', { state: 'detached' }).catch(() => fail('su diálogo no se cerró al guardar'));
    same((await sql('select display_name from students where id = $1', ids['foto.pablo']))[0].display_name, 'Pablito');
    // guardar ya repinta su inicio, y al volver a entrar sigue la silueta
    same((await photoOf(own)).includes('user-profile-photo'), true);
    await own.reload();
    await homeReady(own);
    same((await photoOf(own)).includes('user-profile-photo'), true);
    // el primer intento de guardar se rechaza porque la foto ya no existe: ese 400 es el esperado
    const extra = own.problems.filter((text) => !text.includes('status of 400'));
    await own.context().close();

    await mate.reload();
    await mate.waitForSelector('#classmates[aria-busy=false]');
    same(await photosShown(mate), ['silueta', 'foto']);
    mate.problems.push(...extra);
    await page.screenshot({ path: `${OUT}panel-sin-foto-390.png` });
    await page.context().close();
    return mate;
});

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
// los espectrogramas de generate_bestiary_sfx.py y las láminas de generate_habitats.py viven en la misma carpeta y no llevan número
if (complete) for (const file of readdirSync(OUT)) if (/^\d.*\.png$|^INDICE\.md$/.test(file)) rmSync(`${OUT}${file}`);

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
        const fullPage = !page.viewportShot && await page.locator('dialog[open]').count() === 0;
        await page.screenshot({ path: `${OUT}${item.file}`, fullPage });
    } catch (error) {
        const line = /recorrido\.mjs:(\d+)/.exec(error.stack)?.[1];
        item.problems = [`no se pudo capturar: ${error.message.split('\n')[0]}${line ? ` (línea ${line})` : ''}`];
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
    logros: 'Logros', celebraciones: 'Celebraciones', 'bestiario-sistema': 'Bestiario y cofres', 'sonidos-cofre': 'Sonidos y cofre que se toca',
    'tarjetas-clases': 'Formatos de tarjeta, y clases y repaso',
    'bestiario-vivo-sandbox': 'Bestiario vivo y herramientas de prueba',
    'bestiario-habitats': 'Hábitats, ficha, experiencia y filtro de rareza',
    'inicio-familiar-niveles': 'Familiar sin caja, botón al Bestiario y niveles',
    'tienda-polvo-estelar': 'Tienda, Polvo Estelar y tarjetas de 10 estrellas',
    'fullart-tienda': 'Cartas del Bestiario y Tienda de un toque',
    'fullart-desbloqueo-nivel': 'Carta al salir de un cofre y subida de nivel',
    'inicio-escritorio': 'Inicio en tablet y computadora',
    'grupos-companeros': 'Grupos, Compañeros y lo que ve cada grupo',
    'companeros-avatares': 'La foto de cada quien en Compañeros',
    'panel-agil': 'Panel: listas largas, estados de un tema y «Quitar foto»',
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
