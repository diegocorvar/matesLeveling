/*
 * Levanta un PostgreSQL 17 temporal, aplica la migración y la semilla, corre las pruebas en
 * paralelo (cada una en su copia de la base) y lo borra todo.
 *
 *   cd supabase/tests && npm install && npm test
 */
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PORT, buildTemplate } from './db.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const platform = { win32: 'windows', darwin: 'darwin', linux: 'linux' }[process.platform];
const bin = join(here, 'node_modules', '@embedded-postgres', `${platform}-${process.arch}`, 'native', 'bin');
const dir = mkdtempSync(join(tmpdir(), 'mates-pg-'));
const data = join(dir, 'data');
const log = join(dir, 'postgres.log');
// sin heredar la salida: en Windows, el servidor la dejaría abierta y esto no terminaría
const pgCtl = (...args) => execFileSync(join(bin, 'pg_ctl'), ['-D', data, '-w', ...args], { stdio: 'ignore' });

const ALL = [
    ['rls.mjs'], ['rules.mjs'], ['prizes.mjs'], ['packs.mjs'], ['points.mjs'], ['limits.mjs'], ['classroom.mjs'], ['docs.mjs'], ['functions.mjs'], ['assignments.mjs'], ['anki.mjs'], ['upgrade.mjs'], ['achievements.mjs'], ['celebrations.test.mjs'], ['bestiary.test.mjs'], ['formats.mjs'], ['lessons.mjs'], ['sandbox.mjs'], ['shop.test.mjs'], ['groups_classmates.test.mjs'],
    ['parity.mjs', '1'], ['parity.mjs', '2'], ['parity.mjs', '3'],
];
/** «npm test -- anki limits» corre solo esas. */
const wanted = process.argv.slice(2);
const SUITES = ALL.filter(([file]) => !wanted.length || wanted.includes(file.replace(/(\.test)?\.mjs$/, '')));

const run = ([file, ...args]) => new Promise((resolve) => {
    // la app corta el día con la hora del dispositivo: aquí, la de los alumnos
    const child = spawn(process.execPath, [join(here, file), ...args], { env: { ...process.env, TZ: 'America/Mexico_City' } });
    let output = '';
    child.stdout.on('data', (chunk) => { output += chunk; });
    child.stderr.on('data', (chunk) => { output += chunk; });
    child.on('close', (code) => {
        console.log(`${code ? '✗' : '✓'} ${output.trim()}`);
        resolve(code);
    });
});

let failed = true;
try {
    execFileSync(join(bin, 'initdb'), ['-D', data, '-U', 'postgres', '-A', 'trust', '-E', 'UTF8', '--locale=C', '--no-sync'], { stdio: 'ignore' });
    pgCtl('-l', log, '-o', `-p ${PORT} -c listen_addresses=127.0.0.1 -c fsync=off`, 'start');
    await buildTemplate();
    failed = (await Promise.all(SUITES.map(run))).some(Boolean);
    // sola, para que las demás no le roben tiempo
    if (!wanted.length || wanted.includes('perf')) failed = Boolean(await run(['perf.mjs'])) || failed;
} catch (error) {
    console.error(error.message);
    try { console.error(readFileSync(log, 'utf8').split('\n').slice(-5).join('\n')); } catch { /* no llegó a arrancar */ }
} finally {
    try { pgCtl('-m', 'immediate', 'stop'); } catch { /* no llegó a arrancar */ }
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
process.exitCode = failed ? 1 : 0;
