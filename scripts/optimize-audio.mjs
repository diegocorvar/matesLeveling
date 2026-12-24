/*
 * Optimiza las voces de assets/audio/ con ffmpeg: recorta el silencio de los extremos,
 * pasa a mono 44,1 kHz MP3 de 64 kbps e iguala el volumen (loudnorm en dos pasadas).
 *
 *     node scripts/optimize-audio.mjs
 *
 * Los originales quedan en .audio-originals/ (fuera de git) y siempre se codifica desde
 * ahí, así que ejecutarlo dos veces no degrada el audio. Para cambiar una voz, copia la
 * grabación nueva sobre la de assets/audio/ y vuelve a ejecutarlo.
 *
 * assets/audio/sfx/ no pasa por aquí: lo escribe generate_bestiary_sfx.py, ya recortado e igualado.
 */

import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const AUDIO = join(ROOT, 'assets', 'audio');
/** Lo sintetizado, que se vuelve a generar en vez de optimizarse. */
const SYNTHESIZED = join(AUDIO, 'sfx');
const ORIGINALS = join(ROOT, '.audio-originals');
/** Marca en los metadatos: distingue un archivo ya procesado de una grabación nueva. */
const MARK = 'matesleveling-optimizado';

const TARGET_LUFS = -16;
const LOUDNESS = `I=${TARGET_LUFS}:TP=-1.5:LRA=11`;
// se recorta el inicio y, dando la vuelta al audio, el final (con algo más de cola)
const TRIM = [
    'aformat=channel_layouts=mono',
    'silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.02',
    'areverse',
    'silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.08',
    'areverse',
].join(',');

const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return path === SYNTHESIZED ? [] : walk(path);
    return entry.name.endsWith('.mp3') ? [path] : [];
});

function ffmpeg(args) {
    const run = spawnSync('ffmpeg', ['-hide_banner', '-nostdin', '-y', ...args], { encoding: 'utf8' });
    if (run.status !== 0) throw new Error(run.stderr || run.error?.message);
    return run.stderr;
}

const isOptimized = (path) => execFileSync('ffprobe', [
    '-v', 'error', '-show_entries', 'format_tags=comment', '-of', 'default=nw=1:nk=1', path,
], { encoding: 'utf8' }).trim() === MARK;

/** Volumen percibido (EBU R128) de un archivo. */
const integrated = (path) => Number(
    ffmpeg(['-i', path, '-af', 'ebur128=framelog=quiet', '-f', 'null', '-']).match(/^\s+I:\s+(-?[\d.]+)/gm)
        .at(-1).replace(/[^\d.-]/g, ''),
);

function encode(source, target) {
    const report = ffmpeg(['-i', source, '-af', `${TRIM},loudnorm=${LOUDNESS}:print_format=json`, '-f', 'null', '-']);
    const m = JSON.parse(report.slice(report.lastIndexOf('{'), report.lastIndexOf('}') + 1));
    const measured = `measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}`
        + `:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`;
    const temp = `${target}.tmp`;
    const write = (filters) => ffmpeg([
        '-i', source, '-af', filters,
        '-map_metadata', '-1', '-metadata', `comment=${MARK}`,
        '-ac', '1', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '64k', '-f', 'mp3', temp,
    ]);
    const chain = `${TRIM},loudnorm=${LOUDNESS}:${measured}`;
    write(chain);

    // en clips muy cortos con picos secos loudnorm se queda corto: se compensa y se limita
    const gap = TARGET_LUFS - integrated(temp);
    if (Math.abs(gap) > 1) {
        write(`${chain},volume=${gap.toFixed(1)}dB,alimiter=limit=0.84:level=false:attack=2:release=40`);
    }
    rmSync(target, { force: true });
    renameSync(temp, target);
}

if (spawnSync('ffmpeg', ['-version']).status !== 0) {
    console.error('No se encontró ffmpeg. Instálalo (winget install Gyan.FFmpeg) y vuelve a ejecutar.');
    process.exit(1);
}

let before = 0;
let after = 0;
const files = walk(AUDIO);
for (const file of files) {
    const name = relative(AUDIO, file);
    const original = join(ORIGINALS, name);
    if (!isOptimized(file)) {
        mkdirSync(dirname(original), { recursive: true });
        copyFileSync(file, original);
    }
    if (!existsSync(original)) {
        console.log(`sin original, se deja como está: ${name}`);
        before += statSync(file).size;
        after += statSync(file).size;
        continue;
    }
    encode(original, file);
    before += statSync(original).size;
    after += statSync(file).size;
}

const kb = (bytes) => `${(bytes / 1024).toFixed(0)} KB`;
console.log(`${files.length} archivos: ${kb(before)} (${before} bytes) → ${kb(after)} (${after} bytes)`);
