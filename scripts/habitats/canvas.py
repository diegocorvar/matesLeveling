"""
Lienzo de los hábitats: 160×96, con el mismo pincel que las criaturas (bestiary/brush.py). Masas de color
planas, sin línea negra ni tramado.

La criatura ocupa 64×64 en el centro de abajo: columnas 48 a 111, con los pies en la fila FEET. En la
colección solo se ven unas 75 columnas y 74 filas del centro, así que lo que identifica a cada lugar va entre
x = 30 y x = 130, a los lados y por arriba. Detrás de la criatura: oscuro y casi liso.
"""

import sys
from math import cos, hypot, pi, radians, sin
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from bestiary.brush import Brush, curve, lerp, polar, shag, shard, spark  # noqa: E402,F401

WIDTH, HEIGHT = 160, 96
FEET = 88  # fila que pisan los pies: 60 del cuadro de 64, con 4 filas de aire abajo


class Habitat(Brush):
    WIDTH, HEIGHT = WIDTH, HEIGHT

    def everywhere(self):
        return np.ones((self.HEIGHT, self.WIDTH), dtype=bool)

    def rect(self, x0, y0, x1, y1):
        """Rectángulo con las dos orillas incluidas."""
        out = np.zeros((self.HEIGHT, self.WIDTH), dtype=bool)
        out[max(round(y0), 0):max(round(y1) + 1, 0), max(round(x0), 0):max(round(x1) + 1, 0)] = True
        return out

    def flat(self, mask, tone):
        """Mancha de un solo tono, sin costuras con lo de atrás."""
        self.grid[mask] = tone
        self.hand &= ~mask
        return mask

    def sky(self, *bands, sway=1.5, period=70):
        """Cielo en franjas planas: (tono, fila donde empieza), con la orilla ondulada."""
        rows = np.arange(self.HEIGHT)[:, None]
        cols = np.arange(self.WIDTH)[None, :]
        for i, (tone, top) in enumerate(bands):
            edge = top + sway * np.sin(cols / period * 2 * pi + i * 2.1) if top > 0 else np.zeros_like(cols)
            self.grid[np.broadcast_to(rows >= np.round(edge), self.grid.shape)] = tone

    def ground(self, tones, *points, shade=3, shine=1):
        """Suelo: de esa línea hacia abajo, con canto de luz."""
        return self.fill(self.hard(curve(*points), (self.WIDTH + 2, self.HEIGHT + 2), (-2, self.HEIGHT + 2)), tones, shade=shade, shine=shine)

    def dusk(self, mask, times=1):
        """Baja un tono de su rampa a todo lo de la máscara."""
        for _ in range(times):
            out = self.grid.copy()
            for tone in np.unique(self.grid[mask]):
                if tone in self.darker:
                    out[mask & (self.grid == tone)] = self.darker[tone]
            self.grid = out
        return mask

    def ring(self, cx, cy, r, width=1.0, start=0, end=360, squash=1.0):
        """Aro o arco de compás; 0° es la derecha y 90° arriba."""
        yy, xx = np.mgrid[0:self.HEIGHT, 0:self.WIDTH].astype(float)
        dx, dy = xx - self._x(cx), (yy - cy - self.dy) / squash
        far = np.hypot(dx, dy)
        turn = np.degrees(np.arctan2(-dy, dx)) % 360
        return (abs(far - r) <= width / 2) & ((turn >= start) & (turn <= end))

    def glow(self, cx, cy, radii, tones, within=None):
        """Resplandor en discos planos, del más grande y tenue al más chico."""
        for r, tone in zip(radii, tones):
            disc = self.oval(cx, cy, r, r)
            self.flat(disc if within is None else disc & within, tone)

    def close(self):
        """Quita los píxeles sueltos que no se hayan puesto a mano."""
        g = self.grid
        pad = np.pad(g, 1, mode='edge')
        near = np.stack([pad[:-2, 1:-1], pad[2:, 1:-1], pad[1:-1, :-2], pad[1:-1, 2:]])
        alone = ~(near == g).any(axis=0) & ~self.hand
        g[alone] = near[0][alone]
        return self


# ---------- Piezas que comparten varias escenas ----------

def both(p, draw, axis=79.5):
    """Lo mismo a los dos lados."""
    draw()
    with p.mirror(axis):
        draw()


def slab(p, x0, y0, x1, y1, tones, cut=2):
    """Bloque de piedra con las esquinas de arriba cortadas: cara, canto de luz y sombra."""
    return p.fill(p.hard((x0 - 0.5, y1 + 0.5), (x0 - 0.5, y0 + cut), (x0 + cut, y0 - 0.5), (x1 - cut, y0 - 0.5), (x1 + 0.5, y0 + cut), (x1 + 0.5, y1 + 0.5)), tones, shade=2)


def pillar(p, x, top, base, w, tones, cap=2, broken=0):
    """Columna con capitel y basa; broken: cuánto cae la punta rota."""
    dark, mid, light = tones
    shaft = p.hard((x - w, base), (x - w, top + broken), (x - w * 0.2, top + broken * 0.2), (x + w * 0.3, top + broken * 0.7), (x + w, top), (x + w, base))
    p.fill(shaft, tones, shade=0, shine=0)
    p.patch(shaft, p.rect(p._x(x) - w, 0, p._x(x) - w + 1, base), light)
    p.patch(shaft, p.rect(p._x(x) + w * 0.35, 0, p._x(x) + w + 1, base), dark)
    if cap and not broken:
        p.fill(p.rect(p._x(x) - w - cap, top - 3, p._x(x) + w + cap, top), tones, shade=1)
    p.fill(p.rect(p._x(x) - w - 2, base - 3, p._x(x) + w + 2, base), tones, shade=1)
    return shaft


def candle(p, x, base, tall, wax, flame):
    """Vela con su llama: wax son los tonos de la cera; flame, llama y corazón."""
    p.fill(p.rect(p._x(x) - 1, base - tall, p._x(x) + 1, base), wax, shade=0, shine=0)
    p.px(wax[0], *[(x + 1, base - i) for i in range(tall)])
    y = base - tall
    p.px(flame[0], (x, y - 1), (x - 1, y - 2), (x, y - 2), (x + 1, y - 2), (x - 1, y - 3), (x, y - 3), (x + 1, y - 3), (x, y - 4), (x, y - 5))
    p.px(flame[1], (x, y - 2), (x, y - 3))
