"""
Un grito por especie, en su etapa 2. audio.js lo acelera para la cría y lo frena para la etapa 3.
Cada uno junta una voz (de qué animal) y una textura (de qué está hecho): agua, papel, cristal, piedra…
"""

import numpy as np

from .synth import (adsr, band, crush, drive, echo, fade, fm, hz, line, mix, moving_noise, noise, pulse, reverb,
                    rough, saw, sine, sweep, throat, times, triangle, vibrato)


def ajolote_tinta(rng):
    """Cuatro burbujas y un gorjeo redondo."""
    def bubble(low, high):
        return sine(sweep(0.075, (0, low), (0.075, high)), 0.075) * line(0.075, (0, 0), (0.012, 1), (0.05, 0.7), (0.075, 0))
    chirp = vibrato(sweep(0.3, (0, 560), (0.09, 900), (0.19, 760), (0.3, 840), stepped=True), 13, 0.5)
    voice = band(triangle(chirp, 0.3) + 0.2 * pulse(chirp, 0.3, 0.5), high=2300) * adsr(0.3, 0.02, 0.1, 0.7, 0.12)
    return mix(0.66, (0, 0.8, bubble(240, 520)), (0.085, 0.9, bubble(300, 680)), (0.16, 0.8, bubble(260, 600)),
               (0.23, 0.9, bubble(380, 860)), (0.32, 0.9, voice), (0.55, 0.45, bubble(420, 900)))


def buho_papiro(rng):
    """Dos ululares: uno corto y otro largo que baja."""
    def hoot(seconds, *path):
        tone = vibrato(sweep(seconds, *path), 5.5, 0.35, after=0.1)
        body = triangle(tone, seconds) + 0.35 * sine(tone * 2, seconds)
        breath = moving_noise(rng, tone * 2, 260) * 0.35
        return band(body + breath, high=1500) * adsr(seconds, 0.035, 0.1, 0.8, 0.12)
    return mix(0.86, (0, 0.8, hoot(0.24, (0, 370), (0.08, 415), (0.24, 392))),
               (0.32, 1, hoot(0.52, (0, 392), (0.1, 440), (0.3, 392), (0.52, 330))))


def zorro_grafito(rng):
    """Dos chillidos rápidos y una cola de aire, como un trazo."""
    def yip(seconds, low, high, end):
        tone = sweep(seconds, (0, low), (seconds * 0.35, high), (seconds, end), stepped=True)
        return throat(pulse(tone, seconds, 0.25) + 0.25 * noise(rng, seconds, 900, 4000), (1100, 1), (2300, 0.5)) * adsr(seconds, 0.006, 0.04, 0.8, 0.05)
    tail = moving_noise(rng, sweep(0.3, (0, 3200), (0.3, 1300)), 1400) * fade(0.3, 0.09, 0.02)
    return crush(mix(0.62, (0, 0.8, yip(0.13, 520, 1050, 640)), (0.16, 1, yip(0.17, 600, 1250, 480)), (0.3, 0.7, tail)), 6, 15000, 0.45)


def tortuga_abaco(rng):
    """Un pulso hueco y tres cuentas de madera."""
    tone = sweep(0.34, (0, 175), (0.08, 156), (0.34, 139), stepped=True)
    voice = throat(pulse(tone, 0.34, 0.5), (420, 1.1), (840, 0.5), dry=0.35)
    voice = band(voice, high=1500) * adsr(0.34, 0.03, 0.08, 0.75, 0.12)
    def bead(pitch):
        click = sine(pitch, 0.07) * fade(0.07, 0.011, 0.0006) + 0.6 * sine(pitch * 1.52, 0.07) * fade(0.07, 0.007, 0.0006)
        return click + 0.3 * noise(rng, 0.07, 1500, 5000) * fade(0.07, 0.003, 0.0006)
    return mix(0.76, (0, 1, voice), (0.38, 1.3, bead(980)), (0.49, 1.3, bead(1180)), (0.6, 1.4, bead(880)))


def escarabajo_compas(rng):
    """Zumbido de élitros metálicos y dos chasquidos en ángulo recto."""
    t = 0.4
    tone = sweep(t, (0, 233), (0.12, 311), (0.3, 311), (t, 277), stepped=True)
    wings = fm(tone, t, 2.76, 2.2) * 0.7 + 0.5 * saw(tone, t)
    wings = band(wings * (0.35 + 0.65 * (np.sin(2 * np.pi * 52 * times(t)) > 0)), 420, 4600) * adsr(t, 0.03, 0.08, 0.85, 0.05)
    def snap(pitch):
        return pulse(pitch, 0.05, 0.5) * fade(0.05, 0.007, 0.0006) + 0.8 * noise(rng, 0.05, 2000, 7000) * fade(0.05, 0.005, 0.0006)
    return crush(mix(0.6, (0, 1, wings), (0.42, 1, snap(1480)), (0.5, 1.1, snap(990))), 5, 13000, 0.5)


def can_tricefalo(rng):
    """Tres ladridos seguidos, uno por cabeza, cada vez más graves."""
    def bark(seconds, pitch, formant):
        tone = sweep(seconds, (0, pitch * 0.8), (0.03, pitch * 1.35), (seconds, pitch * 0.65))
        source = saw(tone, seconds) * rough(seconds, 47, 0.45) + 0.7 * noise(rng, seconds, 300, 2600)
        return drive(throat(source, (formant, 1.2), (formant * 2.1, 0.6)), 1.8) * adsr(seconds, 0.005, 0.05, 0.7, 0.06)
    return crush(mix(0.72, (0, 0.8, bark(0.12, 255, 720)), (0.155, 0.9, bark(0.13, 205, 610)), (0.32, 1, bark(0.36, 160, 500))), 6, 14000, 0.4)


def murcielago_astral(rng):
    """Trino de sonar, muy rápido, que rebota."""
    t = 0.24
    trill = np.where(np.sin(2 * np.pi * 27 * times(t)) > 0, 1.0, 2 ** (4 / 12)) * sweep(t, (0, 1650), (t, 2050))
    chatter = band(triangle(trill, t) + 0.25 * pulse(trill, t, 0.25), high=5200) * adsr(t, 0.008, 0.05, 0.8, 0.05)
    ping = sine(sweep(0.16, (0, 2700), (0.16, 2350)), 0.16) * fade(0.16, 0.035)
    return echo(mix(0.7, (0, 0.8, chatter), (0.28, 0.9, ping)), 0.095, 0.5, 4, 4200)


def tigre_cuarzo(rng):
    """Gruñido de felino que termina en un destello de cristal."""
    t = 0.56
    tone = sweep(t, (0, 92), (0.18, 138), (0.36, 122), (t, 82))
    growl = saw(tone, t) * rough(t, 27, 0.8) + 0.5 * noise(rng, t, 200, 1800) * rough(t, 27, 0.9)
    growl = drive(throat(growl, (520, 1.2), (1250, 0.7)), 2) * adsr(t, 0.07, 0.1, 0.85, 0.2)
    glass = sum(level * sine(f, 0.42) * fade(0.42, half) for f, level, half in
                ((1568, 1, 0.09), (2349, 0.6, 0.07), (3322, 0.3, 0.05)))
    return mix(0.84, (0, 1, growl), (0.34, 0.8, glass), (0.46, 0.55, glass))


def serpiente_fractal(rng):
    """Siseo que late cada vez más rápido y un silbido que baja."""
    t = 0.5
    pace = np.cumsum(line(t, (0, 9), (t, 26)))/ (len(times(1)))
    hiss = moving_noise(rng, sweep(t, (0, 4600), (0.25, 3600), (t, 4300)), 2600)
    hiss *= (0.45 + 0.55 * np.cos(2 * np.pi * pace) ** 2) * adsr(t, 0.05, 0.1, 0.9, 0.1)
    whistle = vibrato(sweep(0.4, (0, 1500), (0.4, 620)), 8, 0.25)
    whistle = (sine(whistle, 0.4) + 0.12 * triangle(whistle * 2, 0.4)) * adsr(0.4, 0.04, 0.1, 0.8, 0.15)
    return mix(0.82, (0, 0.9, hiss), (0.4, 0.7, whistle))


def hipogrifo_runico(rng):
    """Graznido de rapaz y, debajo, dos notas nobles en quinta."""
    t = 0.42
    tone = sweep(t, (0, 900), (0.07, 1420), (0.22, 1300), (t, 780), stepped=True)
    screech = pulse(tone, t, 0.125) * rough(t, 74, 0.55) + 0.5 * moving_noise(rng, tone * 2, 1500)
    screech = band(throat(screech, (1500, 1), (2700, 0.5)), high=5000) * adsr(t, 0.015, 0.08, 0.8, 0.16)
    noble = drive(triangle(hz('G3'), 0.44) + 0.7 * triangle(hz('D4'), 0.44) + 0.25 * pulse(hz('G3'), 0.44, 0.25), 1.6)
    noble = band(noble, high=1800) * adsr(0.44, 0.02, 0.12, 0.7, 0.24)
    return crush(mix(0.92, (0, 0.8, screech), (0.45, 0.8, noble)), 6, 16000, 0.35)


def fenix_margen(rng):
    """Canto que asciende por cuatro notas ligadas, sobre brasas."""
    t = 0.72
    song = sweep(t, (0, 587), (0.1, 587), (0.14, 740), (0.24, 740), (0.28, 880), (0.38, 880), (0.44, 1175), (t, 1245))
    song = vibrato(song, 9, 0.55, after=0.42)
    voice = band(triangle(song, t) + 0.4 * pulse(song, t, 0.25), high=4200) * adsr(t, 0.02, 0.1, 0.85, 0.24)
    sparks = np.zeros(times(0.9).size)
    for at in np.sort(rng.uniform(0, 0.82, 34)):
        size = int(at * len(times(1)))
        crack = noise(rng, 0.012, rng.uniform(900, 2500), 7000) * fade(0.012, 0.002, 0.0004)
        sparks[size:size + crack.size] += rng.uniform(0.4, 1) * crack[:sparks.size - size]
    flame = noise(rng, 0.9, 200, 900) * line(0.9, (0, 0), (0.2, 0.35), (0.6, 0.5), (0.9, 0))
    return reverb(mix(0.92, (0, 0.8, voice), (0.04, 1.2, sparks), (0, 0.4, flame)), rng, 0.3, 0.18)


def golem_angulos(rng):
    """Un bloque que cae y el cristal que lo mueve, resonando."""
    drop = sweep(0.3, (0, 230), (0.05, 104), (0.3, 72))
    fall = drive(sine(drop, 0.3) + 0.6 * triangle(drop * 4.02, 0.3) * fade(0.3, 0.04), 2.4) * fade(0.3, 0.05)
    rubble = noise(rng, 0.22, 300, 1500) * fade(0.22, 0.045) + 0.5 * noise(rng, 0.22, 900, 2600) * fade(0.22, 0.012)
    core = sum(level * fm(f, 0.6, 1.5, 1.4 * 0.5 ** (times(0.6) / 0.12)) for f, level in ((330, 1), (495, 0.6)))
    core *= line(0.6, (0, 0), (0.05, 1), (0.6, 0)) * (0.72 + 0.28 * np.sign(np.sin(2 * np.pi * 10 * times(0.6))))
    return crush(mix(0.88, (0, 0.6, fall), (0, 1.1, rubble), (0.2, 0.3, fall), (0.24, 0.62, band(core, high=2800))), 6, 14000, 0.4)


def manticora_algebra(rng):
    """Rugido en dos tiempos y el aguijón."""
    def roar(seconds, *path):
        tone = sweep(seconds, *path)
        source = saw(tone, seconds) * rough(seconds, 36, 0.75) + 0.9 * noise(rng, seconds, 400, 2800) * rough(seconds, 36, 0.6)
        return drive(throat(source, (780, 1.2), (1700, 0.8)), 2.4) * adsr(seconds, 0.03, 0.08, 0.85, 0.1)
    sting = pulse(sweep(0.07, (0, 1500), (0.07, 2900)), 0.07, 0.25) * fade(0.07, 0.02)
    sting = band(sting, high=4800) + 0.7 * noise(rng, 0.07, 2500, 7000) * fade(0.07, 0.005, 0.0005)
    return crush(mix(0.88, (0, 0.8, roar(0.26, (0, 150), (0.26, 240))), (0.27, 1, roar(0.46, (0, 270), (0.12, 235), (0.46, 120))),
                     (0.76, 0.9, sting)), 6, 15000, 0.35)


def dragon_infinito(rng):
    """Bramido muy grave cuya boca se abre y se cierra, y se pierde en el espacio."""
    t = 0.78
    tone = sweep(t, (0, 70), (0.2, 104), (0.5, 92), (t, 62))
    source = saw(tone, t) + saw(tone * 1.012, t) + 0.6 * pulse(tone * 0.5, t, 0.5) + 0.15 * noise(rng, t, 150, 1500)
    source *= rough(t, 19, 0.35)
    shut, half, wide = (throat(source, *f, dry=0.08) for f in (((320, 1.3),), ((650, 1.2), (1300, 0.5)), ((1250, 1.9), (2700, 1.5))))
    mouth = line(t, (0, 0), (0.3, 1), (0.45, 1), (t, 0))
    near = 1 - np.abs(2 * mouth - 1)
    roar = drive(shut * np.clip(1 - 2 * mouth, 0, 1) + half * near + wide * np.clip(2 * mouth - 1, 0, 1), 2) * adsr(t, 0.08, 0.1, 0.9, 0.25)
    cosmos = vibrato(sweep(0.55, (0, hz('A3')), (0.55, hz('E4'))), 6, 0.3)
    cosmos = band(triangle(cosmos, 0.55) + triangle(cosmos * 1.5, 0.55), high=2000) * line(0.55, (0, 0), (0.2, 0.6), (0.55, 0))
    return reverb(mix(0.95, (0, 1, roar), (0.4, 0.4, cosmos)), rng, 0.5, 0.4)


def quimera_grimorio(rng):
    """León, cabra y serpiente en la misma página, y el eco del hechizo."""
    lion = saw(sweep(0.24, (0, 105), (0.1, 150), (0.24, 110)), 0.24) * rough(0.24, 31, 0.75)
    lion = drive(throat(lion, (560, 1.2), (1150, 0.6)), 2) * adsr(0.24, 0.02, 0.05, 0.9, 0.05)
    tone = sweep(0.27, (0, 520), (0.05, 610), (0.27, 540), stepped=True)
    goat = throat(pulse(tone, 0.27, 0.25), (1250, 1), (2100, 0.4)) * adsr(0.27, 0.015, 0.05, 0.9, 0.05)
    goat *= 0.3 + 0.7 * (np.sin(2 * np.pi * 16 * times(0.27)) > -0.2)
    snake = moving_noise(rng, sweep(0.2, (0, 3400), (0.2, 4600)), 2200) * adsr(0.2, 0.03, 0.05, 0.8, 0.08)
    spell = sum(level * fm(hz(n), 0.4, 3.01, 1.6 * fade(0.4, 0.08)) for n, level in (('D5', 1), ('Ab5', 0.6))) * fade(0.4, 0.09, 0.01)
    dry = mix(0.95, (0, 1, lion), (0.2, 0.75, goat), (0.44, 0.75, snake), (0.56, 0.6, spell))
    return reverb(echo(crush(dry, 6, 16000, 0.3), 0.11, 0.3, 3), rng, 0.4, 0.2)


SOUNDS = {f.__name__: f for f in (
    ajolote_tinta, buho_papiro, zorro_grafito, tortuga_abaco, escarabajo_compas,
    can_tricefalo, murcielago_astral, tigre_cuarzo, serpiente_fractal,
    hipogrifo_runico, fenix_margen, golem_angulos, manticora_algebra,
    dragon_infinito, quimera_grimorio)}
