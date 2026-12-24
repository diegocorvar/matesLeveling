"""Cofres: el toque y la sacudida de cada uno, lo que suena al revelarse cada rareza, y la esencia."""

import numpy as np

from .synth import (adsr, band, bass, bell, crush, drive, echo, fade, fm, hz, lead, line, mix, moving_noise,
                    noise, pad, pulse, reverb, rough, sine, sweep, triangle, vibrato)


def knock(rng, seconds, pitch, half=0.03, grit=0.5):
    """Golpe seco: un tono que cae y un chasquido."""
    body = sine(sweep(seconds, (0, pitch * 1.7), (0.02, pitch), (seconds, pitch * 0.85)), seconds)
    return body * fade(seconds, half) + grit * noise(rng, seconds, pitch * 2, pitch * 9) * fade(seconds, half / 3)


# ---------- Toque y sacudida ----------

def shake_pergamino(rng):
    """Dos golpes de tapa de madera y un roce de papel."""
    t = 0.46
    rustle = noise(rng, 0.26, 1500, 5200) * line(0.26, (0, 0), (0.04, 1), (0.1, 0.35), (0.16, 0.9), (0.26, 0))
    return crush(mix(t, (0, 1, knock(rng, 0.16, 235)), (0.13, 0.75, knock(rng, 0.16, 290)),
                     (0.27, 0.6, knock(rng, 0.14, 250)), (0.12, 0.3, rustle)), 6, 15000, 0.4)


def shake_cuarzo(rng):
    """Cristal que resuena y se tensa hacia arriba."""
    t = 0.5
    ring = sum(level * sine(f, t) * fade(t, half) for f, level, half in
               ((880, 1, 0.13), (1328, 0.6, 0.1), (2210, 0.3, 0.06)))
    rise = sweep(0.38, (0, hz('A4')), (0.38, hz('E5')), stepped=True)
    tension = band(triangle(rise, 0.38) + 0.35 * pulse(rise, 0.38, 0.25), high=3200) * line(0.38, (0, 0), (0.3, 1), (0.38, 0))
    return crush(mix(t, (0, 0.9, ring), (0.15, 0.4, ring), (0, 0.5, knock(rng, 0.1, 420)), (0.1, 0.5, tension)), 7, 18000, 0.35)


def shake_astral(rng):
    """Pulso con vibrato que asciende: algo respira dentro."""
    t = 0.52
    rise = vibrato(sweep(t, (0, 196), (0.2, 247), (t, 587)), 11, 0.7)
    voice = band(pulse(rise, t, 0.5) * 0.6 + triangle(rise * 1.5, t) * 0.5, high=2400) * line(t, (0, 0), (0.05, 0.8), (0.44, 1), (t, 0))
    air = moving_noise(rng, sweep(t, (0, 900), (t, 3000)), 700) * line(t, (0, 0), (0.42, 0.6), (t, 0))
    return echo(mix(t, (0, 1, voice), (0, 0.5, air), (0, 0.8, knock(rng, 0.14, 150, 0.04))), 0.07, 0.35, 2)


def shake_mitico(rng):
    """Piedra y oro: impacto grave y un brillo que se tensa."""
    t = 0.52
    fall = sweep(0.32, (0, 260), (0.06, 122), (0.32, 92))
    # el triángulo dos octavas arriba es lo que un teléfono alcanza a tocar del golpe
    impact = drive(sine(fall, 0.32) + 0.7 * triangle(fall * 3.98, 0.32) * fade(0.32, 0.05), 2.2) * fade(0.32, 0.06)
    stone = noise(rng, 0.2, 350, 1900) * fade(0.2, 0.04)
    grow = line(0.45, (0, 0), (0.38, 1), (0.45, 0)) * rough(0.45, 26, 0.45)
    shimmer = sum(level * sine(hz(n), 0.45) for n, level in (('C5', 1), ('G5', 0.8), ('Db6', 0.4), ('G6', 0.2))) * grow
    return mix(t, (0, 0.55, impact), (0, 1.1, stone), (0.23, 0.35, impact), (0.23, 0.5, stone), (0.07, 0.42, shimmer))


# ---------- Revelación por rareza ----------

def reveal_common(rng):
    """Do mayor, tres notas casi juntas."""
    t = 0.86
    warm = dict(duty=0.5, high=2400, release=0.3, sustain=0.5, shake=0.1)
    chord = [(i * 0.075, 0.5, lead(n, 0.82 - i * 0.075, **warm)) for i, n in enumerate(('C5', 'E5', 'G5'))]
    return crush(mix(t, *chord, (0, 0.45, bass('C3', 0.5, 0.25)), (0.15, 0.35, bell('G5', 0.6))), 7, 18000, 0.3)


def reveal_rare(rng):
    """Arpegio que sube y se queda arriba, con eco."""
    t = 1.15
    run = [(i * 0.075, 0.5, lead(n, 0.12, high=4200)) for i, n in enumerate(('G4', 'C5', 'E5', 'G5'))]
    top = (0.3, 0.6, lead('C6', 0.5, high=3600, release=0.3))
    under = (0.3, 0.3, pad(('E4', 'G4', 'C5'), 0.75))
    dry = mix(t, *run, top, under, (0, 0.36, bass('C3', 0.28)), (0.3, 0.32, bass('C3', 0.6, 0.35)), (0.34, 0.3, bell('G6', 0.5)))
    return crush(echo(dry, 0.13, 0.33, 3), 7, 20000, 0.25)


def reveal_epic(rng):
    """La bemol, si bemol, do: bajo marcado, arpegio a dos voces y acorde ancho."""
    t = 1.55
    layers = []
    for step, (root, notes) in enumerate(((('Ab2'), ('C5', 'Eb5', 'Ab5')), (('Bb2'), ('D5', 'F5', 'Bb5')))):
        at = step * 0.24
        layers += [(at, 0.62, bass(root, 0.23)), (at, 0.5, knock(rng, 0.12, 130, 0.035))]
        for i, n in enumerate(notes):
            layers += [(at + i * 0.08, 0.42, lead(n, 0.1, high=4200)), (at + i * 0.08, 0.3, lead(n[:-1] + str(int(n[-1]) - 1), 0.1, 0.5, 2600))]
    at = 0.5
    layers += [(at, 0.55, bass('C3', 0.95, 0.6)), (at, 0.7, knock(rng, 0.2, 110, 0.05)), (at, 0.55, pad(('G4', 'C5', 'E5'), 1.0, 0.01, 0.6)),
               (at, 0.42, lead('G5', 0.95, high=3600, release=0.5)), (at + 0.02, 0.28, lead('C6', 0.9, high=3400, release=0.5)),
               (at + 0.05, 0.25, bell('E6', 0.8, 0.2))]
    return reverb(crush(mix(t, *layers), 7, 20000, 0.2), rng, 0.4, 0.2)


def reveal_mythic(rng):
    """Redoble, tres peldaños y un do ancho con cristales que siguen brillando."""
    t = 2.15
    layers = []
    for i in range(9):
        level = 0.25 + 0.07 * i
        layers += [(i * 0.052, level, knock(rng, 0.1, 118 + 6 * i, 0.03, 0.9))]
    climb = sweep(0.47, (0, 131), (0.47, 392), stepped=True)
    layers += [(0, 0.4, band(pulse(climb, 0.47, 0.25), high=2200) * line(0.47, (0, 0.1), (0.44, 1), (0.47, 0)))]
    for at, root, notes in ((0.48, 'Ab2', ('C5', 'Eb5', 'Ab5')), (0.7, 'Bb2', ('D5', 'F5', 'Bb5'))):
        layers += [(at, 0.68, bass(root, 0.21)), (at, 0.7, knock(rng, 0.14, 105, 0.04))]
        layers += [(at, 0.33, lead(n, 0.2, high=4000)) for n in notes]
    at = 0.94
    layers += [(at, 0.62, bass('C2', 1.1, 0.8)), (at, 0.5, bass('C3', 1.1, 0.8)), (at, 1, knock(rng, 0.3, 88, 0.08)),
               (at, 0.6, pad(('C4', 'G4', 'C5', 'E5'), 1.18, 0.01, 0.8)),
               (at, 0.42, lead('E5', 1.1, high=3400, release=0.7)), (at, 0.42, lead('G5', 1.1, high=3400, release=0.7)),
               (at + 0.03, 0.3, lead('C6', 1.05, high=3200, release=0.7))]
    layers += [(at + 0.08 + i * 0.1, 0.27, bell(n, 0.7, 0.2)) for i, n in enumerate(('G5', 'C6', 'E6', 'G6', 'E6', 'C6'))]
    return reverb(crush(mix(t, *layers), 8, 22000, 0.15), rng, 0.5, 0.24)


def essence_gain(rng):
    """Dos gotas de cristal, discretas."""
    t = 0.46
    drop = band(fm(hz('E5'), 0.2, 2, 0.8 * fade(0.2, 0.04)) * fade(0.2, 0.06), high=3500)
    second = band(fm(hz('B5'), 0.34, 2, 0.8 * fade(0.34, 0.05)) * fade(0.34, 0.09), high=3500)
    return echo(mix(t, (0, 0.9, drop), (0.09, 1, second)), 0.08, 0.25, 2)


# clave → función, en el orden en que se listan
SOUNDS = {f.__name__: f for f in (shake_pergamino, shake_cuarzo, shake_astral, shake_mitico,
                                  reveal_common, reveal_rare, reveal_epic, reveal_mythic, essence_gain)}
