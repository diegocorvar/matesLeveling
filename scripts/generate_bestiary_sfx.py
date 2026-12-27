"""
Sintetiza los efectos del Bestiario y el de subir de nivel: assets/audio/sfx/<chest|evolution|level|pets>/<nombre>.mp3, en mono de
44,1 kHz y 80 kbps, a −17 LUFS y con el pico por debajo de −1,5 dBFS. No usa ninguna grabación.

    python scripts/generate_bestiary_sfx.py                       todos
    python scripts/generate_bestiary_sfx.py golem_angulos ...     solo esos
    python scripts/generate_bestiary_sfx.py --check               mide y revisa sin escribir en assets/

El mismo código da siempre el mismo sonido: el ruido usa una semilla por nombre. Un archivo solo se
reescribe si cambió. Siempre deja en .impeccable/capturas/sonidos-cofre/ (fuera de git) los espectrogramas
y medidas.md, con la duración, el volumen, el pico, el brillo y el peso de cada uno.

Los sonidos están en scripts/audio/: chests.py, evolutions.py, levels.py y cries.py, hechos con las piezas de synth.py.
Necesita Python 3.10 o más con numpy, scipy y Pillow, y ffmpeg.
"""

import argparse
import re
import subprocess
import sys
import tempfile
import zlib
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy.signal import resample_poly, spectrogram

sys.path.insert(0, str(Path(__file__).parent))
from audio import chests, cries, evolutions, levels  # noqa: E402
from audio.synth import SR  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
SFX = ROOT / 'assets/audio/sfx'
SHEETS = ROOT / '.impeccable/capturas/sonidos-cofre'
RATE = 44100
LUFS, LUFS_RANGE, PEAK = -17.0, (-18.0, -16.0), -1.5
GROUPS = {'chest': chests.SOUNDS, 'evolution': evolutions.SOUNDS, 'level': levels.SOUNDS, 'pets': cries.SOUNDS}
#: Duración permitida, en segundos.
LENGTHS = {'shake': (0.33, 0.57), 'reveal_common': (0.7, 0.95), 'reveal_rare': (1.0, 1.25), 'reveal_epic': (1.3, 1.65),
           'reveal_mythic': (1.8, 2.25), 'essence': (0.3, 0.5), 'evolve_s2': (1.4, 1.75), 'evolve_s3': (2.0, 2.45), 'level_up': (0.9, 1.2), '': (0.45, 1.0)}


def ffmpeg(*args, data=None):
    run = subprocess.run(['ffmpeg', '-hide_banner', '-nostdin' if data is None else '-y', *args], input=data, capture_output=True)
    if run.returncode:
        raise RuntimeError(run.stderr.decode(errors='replace'))
    return run


RAW = ('-f', 'f32le', '-ar', str(RATE), '-ac', '1')


def encode(wave):
    # a un archivo, no a una tubería: al final ffmpeg vuelve al principio para anotar cuánto silencio añadió
    # el MP3, y así el navegador lo descuenta
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder) / 'sfx.mp3'
        ffmpeg(*RAW, '-i', 'pipe:0', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact',
               '-c:a', 'libmp3lame', '-b:a', '80k', '-f', 'mp3', str(path), data=wave.astype('<f4').tobytes())
        return path.read_bytes()


def decode(mp3):
    return np.frombuffer(ffmpeg('-i', 'pipe:0', *RAW, 'pipe:1', data=mp3).stdout, '<f4').astype(float)


def measure(mp3):
    """Volumen percibido (EBU R128) y pico real del MP3 ya comprimido, según ffmpeg."""
    log = ffmpeg('-i', 'pipe:0', '-af', 'ebur128=peak=true:framelog=quiet', '-f', 'null', '-', data=mp3).stderr.decode()
    summary = log[log.rindex('Summary:'):]
    read = lambda label: float(re.search(rf'{label}:\s+(-?[\d.]+|-inf)', summary)[1])
    return read('I'), read('Peak')


def tidy(wave):
    """Quita el silencio de los extremos y evita chasquidos al empezar y al terminar."""
    wave = wave - wave.mean()
    loud = np.flatnonzero(np.abs(wave) > np.abs(wave).max() * 10 ** (-46 / 20))
    wave = wave[max(0, loud[0] - 40):loud[-1] + 400].copy()
    start, end = int(RATE * 0.0015), int(RATE * 0.015)
    wave[:start] *= np.linspace(0, 1, start)
    wave[-end:] *= np.linspace(1, 0, end)
    return wave


def limit(wave, ceiling):
    """Redondea los picos que pasan de 0.6 del techo, sin cortarlos en seco."""
    knee = 0.6 * ceiling
    over = np.maximum(np.abs(wave) - knee, 0) / (ceiling - knee)
    return np.where(np.abs(wave) <= knee, wave, np.sign(wave) * (knee + (ceiling - knee) * np.tanh(over)))


def master(wave):
    """Busca la ganancia que deja el MP3 a −17 LUFS, midiéndolo ya comprimido."""
    wave = wave / np.abs(wave).max()
    gain, ceiling = 0.5, 10 ** (-2.6 / 20)
    for _ in range(9):
        mp3 = encode(limit(wave * gain, ceiling))
        loudness, peak = measure(mp3)
        if abs(loudness - LUFS) < 0.25 and peak <= PEAK - 0.1:
            break
        if peak > PEAK - 0.1:
            ceiling *= 10 ** ((PEAK - 0.3 - peak) / 20)
        gain *= 10 ** (np.clip(LUFS - loudness, -12, 12) / 20)
    return mp3, loudness, peak


def features(wave):
    """Huella para comparar gritos: cómo se reparte la energía entre 24 bandas a lo largo de 12 momentos."""
    f, _, power = spectrogram(wave, RATE, nperseg=1024, noverlap=768)
    edges = np.geomspace(80, 9000, 25)
    bands = np.stack([power[(f >= a) & (f < max(b, a + 45))].sum(0) for a, b in zip(edges, edges[1:])])
    moments = np.stack([part.mean(1) for part in np.array_split(bands, 12, axis=1)], 1)
    level = 10 * np.log10(moments / moments.max() + 1e-5)
    return level


def build(job):
    group, name = job
    rng = np.random.default_rng(zlib.crc32(name.encode()))
    mp3, loudness, peak = master(tidy(resample_poly(GROUPS[group][name](rng), 1, SR // RATE)))
    wave = decode(mp3)
    power = np.abs(np.fft.rfft(wave)) ** 2
    f = np.fft.rfftfreq(wave.size, 1 / RATE)
    return dict(group=group, name=name, mp3=mp3, lufs=loudness, peak=peak, wave=wave, seconds=wave.size / RATE,
                centroid=(f * power).sum() / power.sum(), sharp=power[f > 4000].sum() / power.sum(),
                phone=power[f > 300].sum() / power.sum(), features=features(wave))


def problems(sound):
    found = []
    low, high = next(value for key, value in LENGTHS.items() if sound['name'].startswith(key))
    if not low <= sound['seconds'] <= high:
        found.append(f"dura {sound['seconds']:.2f} s, no de {low} a {high}")
    if not LUFS_RANGE[0] <= sound['lufs'] <= LUFS_RANGE[1]:
        found.append(f"{sound['lufs']} LUFS")
    if sound['peak'] > PEAK:
        found.append(f"pico de {sound['peak']} dBFS")
    if sound['phone'] < 0.25:
        found.append(f"solo {sound['phone']:.0%} por encima de 300 Hz: en un teléfono casi no se oye")
    return found


def sheet(sounds, path):
    """Espectrogramas: tiempo de izquierda a derecha y tono de abajo (60 Hz) arriba (12 kHz)."""
    width, height, cols = 330, 190, 5
    rows = -(-len(sounds) // cols)
    out = Image.new('RGB', (cols * width, rows * (height + 24)), (25, 25, 25))
    draw = ImageDraw.Draw(out)
    rows_hz = np.geomspace(12000, 60, height)
    for i, sound in enumerate(sounds):
        x, y = i % cols * width, i // cols * (height + 24)
        f, t, power = spectrogram(np.pad(sound['wave'], (0, 2048)), RATE, nperseg=2048, noverlap=1920, window='hann')
        level = 10 * np.log10(power / power.max() + 1e-9)
        picture = np.clip((level[np.searchsorted(f, rows_hz).clip(0, f.size - 1)] + 62) / 62, 0, 1) ** 1.3
        # 2.4 s de ancho para todos los largos y 1 s para los demás
        shown = min(width - 12, int((width - 12) * sound['seconds'] / (2.4 if sound['seconds'] > 1 else 1)))
        colors = np.stack([picture * 255, picture ** 2 * 220, 60 + picture * 120 - picture ** 2 * 90], -1).astype('uint8')
        out.paste(Image.fromarray(colors).resize((shown, height)), (x, y + 20))
        draw.text((x + 2, y + 4), f"{sound['name']}  {sound['seconds']:.2f}s", fill=(240, 240, 240))
    path.parent.mkdir(parents=True, exist_ok=True)
    out.save(path)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('names', nargs='*')
    parser.add_argument('--check', action='store_true')
    options = parser.parse_args()
    jobs = [(group, name) for group, sounds in GROUPS.items() for name in sounds if not options.names or name in options.names]
    unknown = set(options.names) - {name for _, name in jobs}
    if unknown:
        parser.error(f"no existe: {', '.join(sorted(unknown))}")
    with ProcessPoolExecutor(8) as pool:
        sounds = list(pool.map(build, jobs))

    table = ['| Archivo | Duración | LUFS | Pico (dBFS) | Centro | >300 Hz | >4 kHz | Peso |', '|---|---|---|---|---|---|---|---|']
    failed = False
    for sound in sounds:
        path = SFX / sound['group'] / f"{sound['name']}.mp3"
        found = problems(sound)
        failed |= bool(found)
        old = path.read_bytes() if path.exists() else None
        if not options.check and old != sound['mp3']:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(sound['mp3'])
        table.append(f"| {sound['group']}/{sound['name']}.mp3 | {sound['seconds']:.2f} s | {sound['lufs']:.1f} | {sound['peak']:.1f} "
                     f"| {sound['centroid']:.0f} Hz | {sound['phone']:.0%} | {sound['sharp']:.0%} | {len(sound['mp3']) / 1024:.1f} KB |")
        print(f"{'✗' if found else '✓'} {table[-1]}{' '.join(['', *found])}{'' if old == sound['mp3'] else '  (cambió)'}")
    total = sum(len(sound['mp3']) for sound in sounds) / 1024
    print(f'{len(sounds)} archivos, {total:.0f} KB')

    voices = [sound for sound in sounds if sound['group'] == 'pets']
    pairs = sorted((float(np.sqrt(((a['features'] - b['features']) ** 2).mean())), a['name'], b['name'])
                   for i, a in enumerate(voices) for b in voices[i + 1:])
    if pairs:
        print('Los gritos más parecidos entre sí (dB de diferencia media):')
        for distance, a, b in pairs[:4]:
            print(f'  {distance:.1f}  {a} y {b}')
    if not options.names:
        sheet(voices, SHEETS / 'espectros-gritos.png')
        sheet([sound for sound in sounds if sound['group'] != 'pets'], SHEETS / 'espectros-cofres.png')
        (SHEETS / 'medidas.md').write_text('\n'.join([*table, '', f'{len(sounds)} archivos, {total:.0f} KB']) + '\n', encoding='utf-8')
    sys.exit(failed)


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    main()
