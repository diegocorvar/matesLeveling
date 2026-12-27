"""
Lienzo de las cartas: 120×168 (5 a 7), con el mismo pincel y las mismas paletas que los hábitats.

La criatura ocupa 64×64: columnas 28 a 91, con los pies en la fila FEET. Encima van el nombre (filas 0 a 32) y
abajo la leyenda (de la 112 en adelante): ahí, masas grandes y tranquilas. Lo que cuenta el lugar va a los lados
(x < 28 y x > 91) y en lo alto, entre las filas 12 y 50. Detrás de la criatura: oscuro y casi liso.
"""

import numpy as np

from .canvas import Habitat, both as mirrored

WIDTH, HEIGHT = 120, 168
FEET = 104
MIDDLE = 59.5
SPOT = (28, FEET)


class Card(Habitat):
    WIDTH, HEIGHT = WIDTH, HEIGHT

    def lift(self, mask, times=1):
        """Sube un tono de su rampa a todo lo de la máscara: un haz o un resplandor sobre lo ya pintado."""
        lighter = {dark: light for light, dark in self.darker.items()}
        for _ in range(times):
            out = self.grid.copy()
            for tone in np.unique(self.grid[mask]):
                if tone in lighter:
                    out[mask & (self.grid == tone)] = lighter[tone]
            self.grid = out
        return mask

    def swap(self, mask, **tones):
        """Cambia unos tonos por otros dentro de la máscara."""
        out = self.grid.copy()
        for old, new in tones.items():
            out[mask & (self.grid == old)] = new
        self.grid = out
        return mask


def both(p, draw):
    mirrored(p, draw, MIDDLE)


def motes(p, tone, core, *points):
    """Partículas: (x, y) un punto; (x, y, 1) una chispa en cruz; (x, y, 2) un destello largo."""
    for x, y, *size in points:
        size = size[0] if size else 0
        if size:
            p.px(tone, *[(x + d, y) for d in range(-size, size + 1)], *[(x, y + d) for d in range(-size, size + 1)])
        p.px(core, (x, y))
