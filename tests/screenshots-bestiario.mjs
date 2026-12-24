/*
 * Revisa dev/bestiary-tour.html en Chrome: axe (WCAG 2.2 AA), desborde, consola y los controles. Deja
 * las capturas en .impeccable/capturas/bestiario/galeria-*.png.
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
const out = join(root, '.impeccable/capturas/bestiario');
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

const position = (page) => page.$eval('.is-pet .pixels', (node) => getComputedStyle(node).backgroundPositionX);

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
    ['360', { width: 360 }, async (page) => {
        assert.equal(await page.$eval('.is-pet', (node) => node.offsetWidth), 64, 'en el teléfono arranca a 1×');
    }],
    ['360-2x', { width: 360 }, async (page) => {
        await press(page, '2× (128 px)');
    }],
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
        await press(page, '3× (192 px)');
        await page.getByLabel('Fondo').selectOption('grid');
        await press(page, 'Cuadro 2');
        assert.equal(await position(page), '-192px');
        assert.equal(await page.$eval('.is-pet', (node) => node.offsetWidth), 192);
    }],
    ['1280-3x-242424-cuadro-3', { width: 1280 }, async (page) => {
        await press(page, '3× (192 px)');
        await page.getByLabel('Fondo').selectOption('242424');
        await press(page, 'Cuadro 3');
        assert.equal(await position(page), '-384px');
    }],
    ['1280-1x', { width: 1280 }, async (page) => {
        await press(page, '1× (64 px)');
        await press(page, 'Cuadro 1');
        assert.equal(await page.$eval('.is-pet', (node) => node.offsetWidth), 64);
    }],
    ['1280-cofres-abiertos', { width: 1280 }, async (page) => {
        for (const name of ['de pergamino', 'de cuarzo', 'astral', 'mítico']) {
            // con el teclado, como quien no usa el ratón
            await page.getByRole('button', { name: `Abrir cofre ${name}` }).focus();
            await page.keyboard.press('Enter');
        }
        assert.equal(await page.locator('[data-state="opening"]').count(), 4);
        await page.waitForFunction(() => document.querySelectorAll('[data-state="open"]').length === 4);
        await page.waitForTimeout(500);
    }],
    ['390-movimiento-reducido', { width: 390, reducedMotion: 'reduce' }, async (page) => {
        assert.equal(await page.$eval('.is-pet .pixels', (node) => getComputedStyle(node).animationName), 'none');
        await press(page, 'Abrir cofre mítico');
        assert.equal(await page.locator('[data-state="open"]').count(), 1, 'se abre sin sacudirse');
    }],
    ['1280-selector-reducido', { width: 1280 }, async (page) => {
        await page.getByLabel('Movimiento').selectOption('reduced');
        assert.equal(await page.$eval('.is-pet .pixels', (node) => getComputedStyle(node).animationName), 'none');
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
