"""
Piezas de sintetizador para los efectos del Bestiario: osciladores de consola portátil, ruido, filtros,
envolventes y ecos. Todo se calcula a 4 veces 44,1 kHz y se baja al exportar: así las ondas cuadradas y de
sierra no meten frecuencias que no tocan (aliasing).

Las señales son arreglos de numpy. Una frecuencia puede ser un número o una curva de sweep().
"""

import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

SR = 44100 * 4
#: Una consola antigua cambia el tono 60 veces por segundo, no de forma continua.
FRAME = SR // 60


def samples(seconds):
    return int(round(seconds * SR))


def times(seconds):
    return np.arange(samples(seconds)) / SR


# ---------- Curvas ----------

def line(seconds, *points):
    """Volumen u otra cantidad que pasa por esos (segundo, valor), en línea recta."""
    at, values = zip(*points)
    return np.interp(times(seconds), at, values)


def sweep(seconds, *points, stepped=False):
    """Tono que pasa por esos (segundo, Hz). Con stepped, a saltos de 1/60 s, como una consola."""
    at, values = zip(*points)
    curve = np.exp(np.interp(times(seconds), at, np.log(values)))
    return np.repeat(curve[::FRAME], FRAME)[:curve.size] if stepped else curve


def vibrato(curve, hertz, semitones, after=0.0):
    """Hace oscilar un tono. Entra poco a poco desde «after»."""
    t = np.arange(curve.size) / SR
    depth = semitones * np.clip((t - after) / 0.08, 0, 1)
    return curve * 2 ** (depth * np.sin(2 * np.pi * hertz * t) / 12)


def adsr(seconds, attack=0.004, decay=0.08, sustain=0.6, release=0.08):
    """Entra, cae hasta «sustain» y se apaga justo al terminar."""
    end = max(seconds - release, attack + 0.001)
    return line(seconds, (0, 0), (attack, 1), (min(attack + decay, end), sustain), (end, sustain), (seconds, 0))


def fade(seconds, half, attack=0.002):
    """Golpe que se apaga solo: cada «half» segundos vale la mitad."""
    t = times(seconds)
    return np.minimum(t / attack, 1) * 0.5 ** (t / half) * np.clip((seconds - t) / 0.01, 0, 1)


# ---------- Osciladores ----------

def _phase(freq, seconds):
    if np.isscalar(freq):
        return freq * times(seconds)
    return np.cumsum(freq) / SR


def sine(freq, seconds, bend=0.0):
    """bend: modulación de fase (FM), en radianes."""
    return np.sin(2 * np.pi * _phase(freq, seconds) + bend)


def triangle(freq, seconds):
    return 2 * np.abs(2 * ((_phase(freq, seconds) + 0.25) % 1) - 1) - 1


def pulse(freq, seconds, duty=0.5):
    """Onda cuadrada. duty 0.5 es hueca, 0.25 nasal y 0.125 fina, como las de una portátil."""
    return np.where(_phase(freq, seconds) % 1 < duty, 1.0, -1.0) - (2 * duty - 1)


def saw(freq, seconds):
    return 2 * (_phase(freq, seconds) % 1) - 1


def fm(freq, seconds, ratio, index):
    """Dos osciladores: con ratio entero suena a campana dulce, y sin él, a metal."""
    carrier = freq if np.isscalar(freq) else np.asarray(freq)
    return sine(freq, seconds, bend=index * np.sin(2 * np.pi * _phase(carrier * ratio, seconds)))


def noise(rng, seconds, low=None, high=None):
    """Ruido entre esas frecuencias, con el mismo volumen sea cual sea la banda."""
    wave = band(rng.standard_normal(samples(seconds)), low, high)
    return wave / (wave.std() + 1e-9) * 0.35


def moving_noise(rng, center, width):
    """Ruido de «width» Hz de ancho alrededor de un tono que se mueve: soplos y siseos."""
    seconds = center.size / SR
    return noise(rng, seconds, high=width / 2) * np.cos(2 * np.pi * _phase(center, seconds)) * 1.4


# ---------- Filtros y carácter ----------

def band(wave, low=None, high=None, order=2):
    """Deja pasar entre «low» y «high» Hz."""
    if low and high:
        sos = butter(order, [low, high], 'bandpass', fs=SR, output='sos')
    elif low:
        sos = butter(order, low, 'highpass', fs=SR, output='sos')
    elif high:
        sos = butter(order, high, 'lowpass', fs=SR, output='sos')
    else:
        return wave
    return sosfilt(sos, wave)


def throat(wave, *formants, dry=0.25):
    """Resonancias de garganta: (Hz, volumen). Es lo que convierte un zumbido en un gruñido."""
    return dry * wave + sum(level * band(wave, hertz / 1.22, hertz * 1.22) * 1.6 for hertz, level in formants)


def rough(seconds, hertz, depth=0.7):
    """Aspereza: el volumen tiembla «hertz» veces por segundo, sin quedar regular del todo."""
    t = times(seconds)
    wobble = hertz * t + 0.35 * np.sin(2 * np.pi * hertz * 0.37 * t)
    return 1 - depth * (0.5 + 0.5 * np.sin(2 * np.pi * wobble)) ** 1.5


def drive(wave, amount):
    """Satura con suavidad: añade armónicos, que son lo que se oye de un grave en un teléfono."""
    return np.tanh(wave * amount) / np.tanh(amount)


def crush(wave, bits=6, rate=16000, mix=0.5):
    """Sonido de consola: menos escalones de volumen y menos muestras. mix es cuánto se nota."""
    peak = np.abs(wave).max() + 1e-9
    hold = max(1, int(SR / rate))
    steps = 2 ** (bits - 1)
    held = np.repeat(wave[::hold], hold)[:wave.size]
    dirty = band(np.round(held / peak * steps) / steps * peak, high=rate * 0.55)
    return (1 - mix) * wave + mix * dirty


# ---------- Espacio y mezcla ----------

def mix(seconds, *layers):
    """Junta capas (segundo en que entra, volumen, señal). Lo que sobre al final se corta."""
    out = np.zeros(samples(seconds))
    for at, level, wave in layers:
        start = samples(at)
        piece = wave[:out.size - start]
        out[start:start + piece.size] += level * piece
    return out


def echo(wave, delay, level=0.4, repeats=3, tone=3500):
    """Repeticiones cada vez más bajas y opacas. No alarga la señal."""
    out, copy = wave.copy(), wave
    for i in range(1, repeats + 1):
        copy = band(copy, high=tone) * level
        shift = samples(delay * i)
        if shift >= wave.size:
            break
        out[shift:] += copy[:-shift]
    return out


def reverb(wave, rng, seconds=0.35, level=0.2, tone=4500):
    """Sala corta. No alarga la señal: deja aire al final si quieres oír la cola."""
    room = band(rng.standard_normal(samples(seconds)), 250, tone) * 0.5 ** (times(seconds) / (seconds / 6))
    room /= np.sqrt((room ** 2).sum())
    return wave + level * fftconvolve(wave, room)[:wave.size]


# ---------- Música ----------

SEMITONES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def hz(name):
    """«C5», «Ab3», «F#4» → Hz."""
    accidental = {'b': -1, '#': 1}.get(name[1], 0)
    octave = int(name[2:] if accidental else name[1:])
    return 440 * 2 ** ((SEMITONES[name[0]] + accidental + 12 * (octave + 1) - 69) / 12)


def lead(name, seconds, duty=0.25, high=5200, attack=0.004, sustain=0.65, release=0.06, shake=0.18):
    """Melodía: onda cuadrada nasal con un vibrato que entra tarde."""
    tone = vibrato(np.full(samples(seconds), hz(name)), 5.6, shake, after=0.14)
    return band(pulse(tone, seconds, duty), high=high) * adsr(seconds, attack, 0.09, sustain, release)


def bass(name, seconds, release=0.08):
    """Bajo: triángulo con una cuadrada tenue una octava arriba, para que un teléfono lo note."""
    body = triangle(hz(name), seconds) + 0.3 * band(pulse(hz(name) * 2, seconds), high=1400)
    return drive(body, 1.4) * adsr(seconds, 0.004, 0.12, 0.7, release)


def pad(names, seconds, attack=0.03, release=0.3, high=2600):
    """Acorde sostenido: dos sierras apenas desafinadas por nota, sin filo."""
    tones = sum(saw(hz(n) * 1.003, seconds) + saw(hz(n) * 0.997, seconds) for n in names)
    return band(tones / (2 * len(names)) ** 0.5, high=high) * adsr(seconds, attack, 0.15, 0.75, release)


def bell(name, seconds, half=0.16, bright=1.6):
    """Campanita de FM."""
    index = bright * 0.5 ** (times(seconds) / 0.08)
    return fm(hz(name), seconds, 2, index) * fade(seconds, half)
