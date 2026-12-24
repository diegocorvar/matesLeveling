"""
Motor de pixel art del bestiario: figuras de color plano sobre un lienzo de 64×64.

Cada figura (elipse, polígono o tubo) se pinta con una rampa: una cadena de letras de la paleta donde
la primera es la línea y las demás van de sombra a luz ('kdml'). La luz es dura y viene de arriba a la
izquierda: un bloque de luz, uno de base y uno de sombra, sin degradados. Toda figura lleva su línea
oscura de 1 px por fuera y también sobre lo que ya había debajo, y así quedan separadas cabeza,
hombros, garras o placas. Lo pequeño (ojos, runas, hocicos) se pone a mano con px(), line() y stamp().

El centro del píxel (x, y) está en las coordenadas enteras (x, y). El origen es arriba a la izquierda.
"""

from contextlib import contextmanager
from math import cos, floor, pi, radians, sin

import numpy as np

SIZE = 64
FRAMES = 4
GROUND = 60  # fila de la línea de los pies

YY, XX = np.mgrid[0:SIZE, 0:SIZE].astype(float)
LIGHT = np.array([-0.40, -0.78, 0.48])
LIGHT = LIGHT / np.linalg.norm(LIGHT)

# Umbrales de luz según cuántos tonos tenga la rampa (sin contar el contorno)
STEPS = {1: [], 2: [0.14], 3: [0.12, 0.80], 4: [0.02, 0.50, 0.90]}


def cell(value):
    """Píxel de una coordenada; .5 siempre sube (round() alterna y deja huecos en los trazos)."""
    return floor(value + 0.5)


def wave(frame, phase=0.0, amount=1.0):
    """Vaivén de 4 cuadros: 0, 1, 0, -1 (desfasado si se pide)."""
    return amount * sin(2 * pi * (frame / FRAMES + phase))


def polar(cx, cy, radius, degrees):
    """Punto a cierta distancia y ángulo; 0° es la derecha y 90° es arriba."""
    return cx + radius * cos(radians(degrees)), cy - radius * sin(radians(degrees))


def spline(points, steps=10, closed=False):
    """Curva suave (Catmull-Rom) por todos los puntos; sirve con (x, y) y con (x, y, radio)."""
    pts = np.array(points, dtype=float)
    n = len(pts)
    if n < 3:
        t = np.linspace(0, 1, steps * 2)[:, None]
        return pts[0] * (1 - t) + pts[-1] * t
    out = []
    for i in range(n if closed else n - 1):
        if closed:
            p0, p1, p2, p3 = (pts[(i + j) % n] for j in (-1, 0, 1, 2))
        else:
            p0, p1, p2, p3 = (pts[min(max(i + j, 0), n - 1)] for j in (-1, 0, 1, 2))
        for t in np.linspace(0, 1, steps, endpoint=False):
            out.append(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t ** 2
                              + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    if not closed:
        out.append(pts[-1])
    return np.array(out)


def grow(mask):
    """Los vecinos de arriba, abajo y los lados (sin diagonales: contorno fino)."""
    out = mask.copy()
    out[1:] |= mask[:-1]
    out[:-1] |= mask[1:]
    out[:, 1:] |= mask[:, :-1]
    out[:, :-1] |= mask[:, 1:]
    return out


def _inside(points):
    """Máscara de un polígono, con 4×4 muestras por píxel."""
    pts = np.asarray(points, dtype=float)[:, :2]
    cover = np.zeros((SIZE, SIZE))
    for oy in (-0.375, -0.125, 0.125, 0.375):
        for ox in (-0.375, -0.125, 0.125, 0.375):
            x, y = XX + ox, YY + oy
            hit = np.zeros((SIZE, SIZE), dtype=bool)
            for (x1, y1), (x2, y2) in zip(pts, np.roll(pts, -1, axis=0)):
                if y1 == y2:
                    continue
                cross = (y1 > y) != (y2 > y)
                hit ^= cross & (x < (x2 - x1) * (y - y1) / (y2 - y1) + x1)
            cover += hit
    return cover >= 7


def _clusters(mask):
    """Grupos de píxeles que se tocan por un lado."""
    left = {tuple(p) for p in np.argwhere(mask)}
    while left:
        todo, group = [left.pop()], []
        while todo:
            y, x = todo.pop()
            group.append((y, x))
            for near in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if near in left:
                    left.remove(near)
                    todo.append(near)
        yield group


def _tidy(levels, mask, least=5):
    """Funde las manchas de luz o sombra de menos de `least` píxeles con el tono que las rodea."""
    out = levels.copy()
    if mask.sum() < least * 3:
        return out
    for level in np.unique(levels[mask]):
        for group in _clusters(mask & (levels == level)):
            if len(group) >= least:
                continue
            inside = set(group)
            near = [levels[j, i] for y, x in group for j, i in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1))
                    if 0 <= j < SIZE and 0 <= i < SIZE and mask[j, i] and (j, i) not in inside]
            if near:
                for y, x in group:
                    out[y, x] = max(sorted(set(near)), key=near.count)
    return out


class Canvas:
    """Un cuadro. Guarda letras de la paleta; '' es transparente."""

    def __init__(self, palette):
        self.palette = palette
        self.grid = np.full((SIZE, SIZE), '', dtype='<U1')
        self.hand = np.zeros((SIZE, SIZE), dtype=bool)  # lo puesto a mano no se limpia
        self.dx = self.dy = 0.0

    @contextmanager
    def at(self, dx=0, dy=0):
        """Todo lo que se dibuje dentro queda desplazado."""
        self.dx, self.dy = self.dx + dx, self.dy + dy
        try:
            yield self
        finally:
            self.dx, self.dy = self.dx - dx, self.dy - dy

    # ---------- Figuras ----------

    def ellipse(self, ramp, cx, cy, rx, ry, rot=0, **kw):
        cx, cy, a = cx + self.dx, cy + self.dy, radians(rot)
        u = ((XX - cx) * cos(a) - (YY - cy) * sin(a)) / rx
        v = ((XX - cx) * sin(a) + (YY - cy) * cos(a)) / ry
        mask = u ** 2 + v ** 2 <= 1.0
        # de vuelta a los ejes del lienzo
        return self._paint(ramp, mask, u * cos(a) + v * sin(a), -u * sin(a) + v * cos(a), **kw)

    def poly(self, ramp, points, smooth=False, bevel=4.0, **kw):
        """Polígono; con smooth pasa por los puntos en curva. bevel: ancho del borde que se redondea."""
        pts = np.array(points, dtype=float) + (self.dx, self.dy)
        if smooth:
            pts = spline(pts, 8, closed=True)
        mask = _inside(pts)
        nx, ny = np.zeros((SIZE, SIZE)), np.zeros((SIZE, SIZE))
        edge = np.argwhere(grow(mask) & ~mask).astype(float)
        if len(edge) and mask.any():
            # cada píxel mira hacia el borde más cercano, y más cuanto más cerca está
            gap = edge[None] - np.argwhere(mask)[:, None]
            dist = np.hypot(gap[..., 0], gap[..., 1])
            least = dist.min(axis=1, keepdims=True)
            near = dist <= least + 0.8
            pull = (gap * near[..., None]).sum(axis=1) / near.sum(axis=1, keepdims=True)
            size = np.hypot(pull[:, 0], pull[:, 1])
            tilt = np.clip(1 - (least[:, 0] - 1) / bevel, 0, None) / np.where(size == 0, 1, size)
            ny[mask], nx[mask] = pull[:, 0] * tilt, pull[:, 1] * tilt
        return self._paint(ramp, mask, nx, ny, **kw)

    def tube(self, ramp, points, curve=True, **kw):
        """Cuerpo alargado: puntos (x, y, radio). Cuellos, colas, patas y serpientes."""
        pts = np.array(points, dtype=float) + (self.dx, self.dy, 0)
        path = spline(pts, 12) if curve else np.concatenate([
            a + (b - a) * np.linspace(0, 1, 16)[:, None] for a, b in zip(pts[:-1], pts[1:])])
        gap = np.hypot(XX[..., None] - path[:, 0], YY[..., None] - path[:, 1]) / np.maximum(path[:, 2], 0.3)
        best = gap.argmin(axis=-1)
        mask = np.take_along_axis(gap, best[..., None], -1)[..., 0] <= 1.0
        # el camino mismo siempre se ve, por fino que sea
        for x, y, _ in path:
            i, j = cell(x), cell(y)
            if 0 <= i < SIZE and 0 <= j < SIZE:
                mask[j, i] = True
        r = np.maximum(path[best, 2], 0.6)
        return self._paint(ramp, mask, np.clip((XX - path[best, 0]) / r, -1, 1),
                           np.clip((YY - path[best, 1]) / r, -1, 1), **kw)

    def _paint(self, ramp, mask, nx, ny, seam='line', within=None, over=None, bias=0.0, outline=True):
        """
        seam: cómo se separa de lo que ya había: 'line' (contorno), una letra de la paleta o None (se
        funde). within: solo pinta dentro de esa máscara y sin contorno. bias: más luz o más sombra.
        """
        line, tones = ramp[0], ramp[1:]
        if within is not None:
            mask, seam, outline = mask & within, None, False
        size = np.hypot(nx, ny)
        nx, ny = np.where(size > 1, nx / np.maximum(size, 1), nx), np.where(size > 1, ny / np.maximum(size, 1), ny)
        light = nx * LIGHT[0] + ny * LIGHT[1] + np.sqrt(np.clip(1 - nx ** 2 - ny ** 2, 0, 1)) * LIGHT[2] + bias
        levels = np.zeros((SIZE, SIZE), dtype=int)
        for limit in STEPS[len(tones)]:
            levels += light >= limit
        levels = _tidy(levels, mask)
        if outline:
            ring = grow(mask) & ~mask
            self.grid[ring & (self.grid == '')] = line
            if seam:
                self.grid[ring & (self.grid != '') & (self.grid != line)] = line if seam == 'line' else seam
        self.grid[mask] = np.array(list(tones))[levels[mask]]
        self.hand &= ~(mask | (ring if outline else mask))
        return mask

    # ---------- A mano ----------

    def px(self, color, *points):
        for x, y in points:
            i, j = cell(x + self.dx), cell(y + self.dy)
            if 0 <= i < SIZE and 0 <= j < SIZE:
                self.grid[j, i] = color
                self.hand[j, i] = True

    def line(self, color, *points, within=None):
        """Trazo de 1 px entre los puntos."""
        for (x1, y1), (x2, y2) in zip(points[:-1], points[1:]):
            steps = int(max(abs(x2 - x1), abs(y2 - y1), 1))
            for t in range(steps + 1):
                x = x1 + (x2 - x1) * t / steps
                y = y1 + (y2 - y1) * t / steps
                i, j = cell(x + self.dx), cell(y + self.dy)
                if 0 <= i < SIZE and 0 <= j < SIZE and (within is None or within[j, i]):
                    self.grid[j, i] = color
                    self.hand[j, i] = True

    def stamp(self, x, y, art, flip=False):
        """Dibujo de letras; el punto y el espacio dejan ver lo de abajo, '_' borra."""
        rows = [row.strip() for row in art.strip('\n').split('\n')]
        rows = [row for row in rows if row]
        for j, row in enumerate(rows):
            for i, char in enumerate(row[::-1] if flip else row):
                if char not in '. ':
                    self.px('' if char == '_' else char, (x + i, y + j))

    def spark(self, color, x, y, size=1, core=None):
        """Chispa en cruz, sin contorno."""
        for r in range(1, size + 1):
            self.px(color, (x - r, y), (x + r, y), (x, y - r), (x, y + r))
        self.px(core or color, (x, y))

    def dither(self, color, x, y, pairs=2, within=None):
        """Damero de unos pocos píxeles (de 2 a 6) para dar grano a piedra, metal o escamas."""
        for i in range(pairs):
            for dx, dy in ((i * 2, 0), (i * 2 + 1, 1)):
                self.line(color, (x + dx, y + dy), (x + dx, y + dy), within=within)

    def frame(self, ground=True):
        """
        Cierra el cuadro: quita píxeles huérfanos y, si pisa el suelo, corta las plantas en GROUND.
        Devuelve cuántos píxeles de color se salen por arriba o por los lados.
        """
        if ground:
            below = np.zeros((SIZE, SIZE), dtype=bool)
            below[GROUND + 1:] = True
            cut = below & (self.grid != '')
            self.grid[below] = ''
            self.grid[~below & grow(cut) & (self.grid != '')] = 'k'
        for y in range(1, SIZE - 1):
            for x in range(1, SIZE - 1):
                color = self.grid[y, x]
                if not color or self.hand[y, x]:
                    continue
                around = self.grid[y - 1:y + 2, x - 1:x + 2].flatten().tolist()
                around.pop(4)
                if color not in around:
                    solid = [c for c in around if c]
                    self.grid[y, x] = max(sorted(set(solid)), key=solid.count) if solid else ''
        edge = np.ones((SIZE, SIZE), dtype=bool)
        edge[1:-1, 1:-1] = False
        return int((edge & (self.grid != '') & (self.grid != 'k')).sum())

    def rgba(self):
        out = np.zeros((SIZE, SIZE, 4), dtype=np.uint8)
        for char in np.unique(self.grid):
            if char:
                value = self.palette[char].lstrip('#')
                out[self.grid == char] = [int(value[i:i + 2], 16) for i in (0, 2, 4)] + [255]
        return out
