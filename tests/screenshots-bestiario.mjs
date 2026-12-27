/*
 * Revisa dev/bestiary-tour.html en Chrome: axe (WCAG 2.2 AA), desborde, consola y los controles. Deja
 * las capturas en .impeccable/capturas/bestiario-refs/galeria-*.png.
 *
 *     node tests/screenshots-bestiario.mjs
 *
 * No necesita base de datos: sirve la carpeta del proyecto en 127.0.0.1. Usa el Chrome y el axe de
 * tests/arnes (npm install una vez ahí).
 */

import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = join(root, '.impeccable/capturas/bestiario-refs');
const require = createRequire(new URL('arnes/package.json', import.meta.url));
const { chromium } = require('playwright-core');
const axe = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.ttf': 'font/ttf' };

const server = createServer(async (request, response) => {
    const path = normalize(decodeURIComponent(new URL(request.url, 'http://x').pathname)).replace(/^[\\/]+/, '');
    try {
        const body = await readFile(join(root, path));
        response.writeHead(200, { 'Content-Type': TYPES[extname(path)] ?? 'application/octet-stream' }).end(body);
    } catch {
        response.writeHead(404).end();
    }
});
await new Promise((ready) => { server.listen(0, '127.0.0.1', ready); });
const url = `http://127.0.0.1:${server.address().port}/dev/bestiary-tour.html`;

mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
let failed = 0;

const position = (page) => page.$eval('#species .is-pet .pixels', (node) => getComputedStyle(node).backgroundPositionX);

/** Cada vista en su propia página, para poder revisarlas a la vez. */
async function view(name, { width, height = 900, reducedMotion = 'no-preference' }, act = async () => {}) {
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion });
    const page = await context.newPage();
    const problems = [];
    page.on('console', (message) => { if (message.type() === 'error') problems.push(`consola: ${message.text()}`); });
    page.on('pageerror', (error) => problems.push(`página: ${error.message}`));
    page.on('requestfailed', (request) => problems.push(`red: ${request.url()}`));
    try {
        await page.goto(url, { waitUntil: 'networkidle' });
        await act(page);
        const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        if (wide > 0) problems.push(`se desborda ${wide} px`);
        await page.evaluate(axe);
        problems.push(...await page.evaluate(async () => (await globalThis.axe.run(document, {
            runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'],
        })).violations.map((v) => `axe ${v.id}: ${v.nodes.map((node) => node.target).join(', ')}`)));
        await page.screenshot({ path: join(out, `galeria-${name}.png`), fullPage: true });
    } catch (error) {
        problems.push(error.message);
    }
    await context.close();
    failed += problems.length > 0;
    console.log(`${problems.length ? 'MAL' : ' ok'}  ${name}${problems.map((p) => `\n       ${p}`).join('')}`);
}

const press = (page, name) => page.getByRole('button', { name, exact: true }).click();

const views = [
    ['360', { width: 360 }],
    ['390', { width: 390 }],
    ['1280', { width: 1280 }, async (page) => {
        const seen = new Set();
        for (let i = 0; i < 30 && seen.size < 4; i++) {
            seen.add(await position(page));
            await page.waitForTimeout(90);
        }
        assert.deepEqual([...seen].sort(), ['-128px', '-256px', '-384px', '0px'], 'la animación pasa por los 4 cuadros');
        await press(page, 'Pausar');
        const held = await position(page);
        await page.waitForTimeout(600);
        assert.equal(await position(page), held, 'en pausa no se mueve');
        await press(page, 'Animar');
    }],
    ['360-3x-cuadricula', { width: 360 }, async (page) => {
        await press(page, '3×');
        await page.getByLabel('Fondo').selectOption('grid');
        await press(page, 'Cuadro 2');
        assert.equal(await position(page), '-192px');
        assert.equal(await page.$eval('#species .is-pet', (node) => node.offsetWidth), 192);
    }],
    ['1280-3x-242424-cuadro-3', { width: 1280 }, async (page) => {
        await press(page, '3×');
        await page.getByLabel('Fondo').selectOption('242424');
        await press(page, 'Cuadro 3');
        assert.equal(await position(page), '-384px');
    }],
    ['1280-1x', { width: 1280 }, async (page) => {
        await press(page, '1×');
        await press(page, 'Cuadro 1');
        assert.equal(await page.$eval('#species .is-pet', (node) => node.offsetWidth), 64);
        assert.equal(await page.$eval('.is-chests .sprite', (node) => node.offsetWidth), 48, 'los cofres siguen a 48');
    }],
    ['1280-cofres-abiertos', { width: 1280 }, async (page) => {
        for (const name of ['de pergamino', 'de cuarzo', 'astral', 'mítico']) {
            // con el teclado, como quien no usa el ratón
            await page.getByRole('button', { name: `Abrir cofre ${name}` }).focus();
            await page.keyboard.press('Enter');
        }
        assert.equal(await page.locator('.chest-live [data-state="opening"]').count(), 4);
        await page.waitForFunction(() => document.querySelectorAll('.chest-live [data-state="open"]').length === 4);
        await page.waitForTimeout(500);
    }],
    ...[360, 390, 1280].map((width) => [`${width}-gestos`, { width }, async (page) => {
        await page.getByLabel('Especie').selectOption('murcielago_astral');
        await press(page, 'Etapa 3');
        const sprite = page.locator('#try-stage .sprite');
        // en la página, no en la ventana: pulsar un botón la desplaza
        const place = () => sprite.evaluate((node) => [node.getBoundingClientRect().top + scrollY, node.getBoundingClientRect().left, document.body.scrollHeight]);
        const box = await place();
        for (const name of ['Saltito', 'Ladeo', 'Sacudida', 'Doble bote', 'Flotar', 'Al tocarla', 'Estrella', 'Corazón', 'Nota', 'Sueño']) {
            await press(page, name);
            await page.waitForTimeout(200);
            assert.ok(await sprite.getAttribute('data-gesture'), `${name}: se mueve`);
            await page.waitForFunction(() => !document.querySelector('#try-stage .sprite').dataset.gesture);
            assert.equal(await sprite.locator('.pixels').evaluate((node) => getComputedStyle(node).transform), 'none', `${name}: vuelve al reposo`);
            assert.equal(await sprite.locator('> *').count(), 1, `${name}: no deja nada`);
            assert.deepEqual(await place(), box, `${name}: no empuja nada`);
        }
        await press(page, 'Corazón');
        await page.waitForTimeout(350);
        await page.screenshot({ path: join(out, `gestos-${width}.png`) });
    }]),
    ...[[360, '1×'], [390, '2×'], [1280, '2×'], [1280, '3×']].map(([width, scale]) => [`${width}-habitat-${scale[0]}x`, { width }, async (page) => {
        assert.equal(await page.locator('.habitat:visible').count(), 0, 'empieza sin hábitat');
        await press(page, scale);
        await page.getByLabel('Con su hábitat').check();
        assert.equal(await page.locator('#species .habitat:visible').count(), 45);
        await page.waitForFunction(() => [...document.querySelectorAll('.habitat img')].every((image) => image.naturalWidth === 160));
        const wide = await page.$$eval('.habitat img', (images) => images.map((image) => image.offsetWidth / 160 / parseInt(getComputedStyle(image).getPropertyValue('--u'), 10)));
        assert.deepEqual([...new Set(wide)], [1], 'misma escala que la criatura');
    }]),
    ['390-movimiento-reducido', { width: 390, reducedMotion: 'reduce' }, async (page) => {
        await press(page, 'Saltito');
        assert.equal(await page.locator('.sprite[data-gesture], .pet-emote').count(), 0, 'sin gestos');
        assert.equal(await page.locator('#status').textContent(), 'Con movimiento reducido no hay gestos.');
        assert.equal(await page.$eval('#species .is-pet .pixels', (node) => getComputedStyle(node).animationName), 'none');
        await press(page, 'Abrir cofre mítico');
        assert.equal(await page.locator('.chest-live [data-state="open"]').count(), 1, 'se abre sin sacudirse');
    }],
    ['1280-selector-reducido', { width: 1280 }, async (page) => {
        await page.getByLabel('Movimiento').selectOption('reduced');
        assert.equal(await page.$eval('#species .is-pet .pixels', (node) => getComputedStyle(node).animationName), 'none');
    }],
];

// de tres en tres: rápido sin saturar el equipo
const queue = [...views];
await Promise.all([1, 2, 3].map(async () => {
    while (queue.length) await view(...queue.shift());
}));
await browser.close();
server.close();
console.log(failed ? `${failed} vistas con problemas` : 'Sin problemas');
process.exitCode = failed ? 1 : 0;
