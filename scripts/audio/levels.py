"""
Subir de nivel: un arpegio corto de campana y triángulo que salta hacia arriba y se deshace en chispas.

Es ágil y sin bajo a propósito, para no confundirse con los cofres (cuadrada y golpe), las evoluciones (acorde ancho)
ni el rango (una voz). Para retocarlo basta con las cuatro constantes de abajo.
"""

from .synth import band, bell, echo, fade, hz, mix, reverb, sine, triangle

#: Las notas que suben. La última es el remate: más larga y con octava.
NOTES = ('A4', 'D5', 'F#5', 'A5', 'D6')
#: Segundos entre nota y nota: menos es más ágil. El número nuevo entra con la última (level-in en celebrations.css).
STEP = 0.085
#: Las chispas del final, y qué tanto se oyen (0 las quita).
SPARKLE, SPARKLE_LEVEL = ('F#6', 'A6', 'D7', 'A6'), 0.2
#: Qué tan metálica es la campana: 0.6 es casi un silbido, 2 ya suena a vidrio.
BRIGHT = 1.0
#: Duración total.
LENGTH = 1.08


def pluck(name, seconds, half):
    """Triángulo con una campana encima: el cuerpo lo da el primero y el brillo, la segunda."""
    body = band(triangle(hz(name), seconds) + 0.25 * sine(hz(name) * 2, seconds), high=6000) * fade(seconds, half)
    return body + 0.5 * bell(name, seconds, half * 0.8, BRIGHT)


def level_up(rng):
    """Cuatro peldaños iguales, el remate y las chispas."""
    top = STEP * (len(NOTES) - 1)
    layers = [(i * STEP, 0.62 + 0.05 * i, pluck(n, 0.2, 0.05)) for i, n in enumerate(NOTES[:-1])]
    layers += [(top, 0.95, pluck(NOTES[-1], LENGTH - top, 0.15)), (top, 0.4, pluck('F#5', LENGTH - top, 0.13))]
    layers += [(top + 0.12 + i * 0.075, SPARKLE_LEVEL * 0.85 ** i, bell(n, 0.3, 0.05, 0.7)) for i, n in enumerate(SPARKLE)]
    return reverb(echo(mix(LENGTH, *layers), 0.11, 0.22, 2, 5000), rng, 0.3, 0.12, 7000)


SOUNDS = {'level_up': level_up}
