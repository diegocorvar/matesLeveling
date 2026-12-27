"""
Pincel de las criaturas: masas de color sin contorno sobre un lienzo de 64×64.

Una figura es una máscara (blob, hard, tube, oval) que fill() rellena con tonos de sombra a luz ('dml'):
base plana, sombra abajo y luz arriba, en bloques. No hay línea negra: donde una parte pasa por delante de
otra del mismo color, lo de atrás se oscurece un paso. Los pasos salen de RAMPS, las rampas de cada especie.

El centro del píxel (x, y) está en las coordenadas enteras. El origen es arriba a la izquierda y las
criaturas miran a la derecha.
"""

from contextlib import contextmanager
from math import cos, hypot, radians, sin

import numpy as np
from PIL import Image, ImageDraw

from .engine import FRAMES, cell, polar, spline, wave  # noqa: F401

SIZE = 64
GROUND = 60  # última fila que pisan los pies
FINE = 4  # muestras por lado de cada píxel


def curve(*points, steps=8):
    """Curva abierta por esos puntos, para armar contornos con hard()."""
    return [tuple(p) for p in spline(points, steps)]


def lerp(a, b, t):
    return a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t


def shag(points, depth=2.0, step=3.0, lean=0.6):
    """
    Convierte un trazo en pelo: dientes de sierra hacia la izquierda del recorrido (afuera, si el contorno
    va como las manecillas del reloj). lean: cuánto se inclinan hacia donde va el trazo.
    """
    out, since = [points[0]], 0.0
    for (x1, y1), (x2, y2) in zip(points[:-1], points[1:]):
        size = hypot(x2 - x1, y2 - y1)
        if not size:
            continue
        ux, uy, along = (x2 - x1) / size, (y2 - y1) / size, 0.0
        while since + size - along >= step:
            along += step - since
            since = 0.0
            x, y = x1 + ux * along, y1 + uy * along
            back = step * 0.35
            out += [(x - ux * back + uy * depth + ux * depth * lean, y - uy * back - ux * depth + uy * depth * lean), (x, y)]
        since += size - along
    return out + [points[-1]]


def shift(mask, dx, dy):
    """La máscara movida; lo que entra por los bordes es falso."""
    out = np.zeros_like(mask)
    h, w = mask.shape
    out[max(dy, 0):h + min(dy, 0), max(dx, 0):w + min(dx, 0)] = mask[max(-dy, 0):h + min(-dy, 0), max(-dx, 0):w + min(-dx, 0)]
    return out


def around(mask):
    return shift(mask, 1, 0) | shift(mask, -1, 0) | shift(mask, 0, 1) | shift(mask, 0, -1)


class Brush:
    """Un cuadro. Guarda letras de la paleta; '' es transparente. Los hábitats cambian WIDTH y HEIGHT."""

    WIDTH = HEIGHT = SIZE

    def __init__(self, palette, ramps):
        self.palette = palette
        self.darker = {light: dark for ramp in ramps for dark, light in zip(ramp[:-1], ramp[1:])}
        self.grid = np.full((self.HEIGHT, self.WIDTH), '', dtype='<U1')
        self.hand = np.zeros((self.HEIGHT, self.WIDTH), dtype=bool)
        self.dx = self.dy = 0.0
        self.axis = None

    @contextmanager
    def mirror(self, axis):
        """Todo lo que se dibuje dentro mira al otro lado, reflejado en la columna axis."""
        self.axis = axis
        try:
            yield self
        finally:
            self.axis = None

    def _x(self, x):
        return (x if self.axis is None else 2 * self.axis - x) + self.dx

    @contextmanager
    def at(self, dx=0, dy=0):
        """Todo lo que se dibuje dentro queda desplazado."""
        self.dx, self.dy = self.dx + dx, self.dy + dy
        try:
            yield self
        finally:
            self.dx, self.dy = self.dx - dx, self.dy - dy

    # ---------- Máscaras ----------

    def _cover(self, draw, least=7):
        image = Image.new('L', (self.WIDTH * FINE, self.HEIGHT * FINE), 0)
        draw(ImageDraw.Draw(image))
        grid = np.asarray(image).reshape(self.HEIGHT, FINE, self.WIDTH, FINE).astype(int)
        return grid.sum(axis=(1, 3)) >= least

    def _fine(self, x, y):
        return (self._x(x) + 0.5) * FINE, (y + self.dy + 0.5) * FINE

    def hard(self, *points):
        """Polígono de lados rectos (o de trozos de curve() y shag())."""
        flat = [q for p in points for q in (p if isinstance(p, list) else [p])]
        return self._cover(lambda d: d.polygon([self._fine(*p) for p in flat], fill=1))

    def blob(self, *points):
        """Mancha cerrada y curva que pasa por los puntos."""
        return self.hard([tuple(p) for p in spline(points, 8, closed=True)])

    def tube(self, *points, curved=True):
        """Cuerpo alargado: puntos (x, y, radio)."""
        pts = np.array(points, dtype=float)
        path = spline(pts, 14) if curved and len(pts) > 2 else np.concatenate(
            [a + (b - a) * np.linspace(0, 1, 24)[:, None] for a, b in zip(pts[:-1], pts[1:])])

        def draw(d):
            for x, y, r in path:
                (cx, cy), r = self._fine(x, y), max(r, 0.5) * FINE
                d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=1)
        return self._cover(draw)

    def oval(self, cx, cy, rx, ry, turn=0):
        a = radians(turn)
        spots = [(cx + rx * cos(radians(t)) * cos(a) - ry * sin(radians(t)) * sin(a),
                  cy + rx * cos(radians(t)) * sin(a) + ry * sin(radians(t)) * cos(a)) for t in range(0, 360, 10)]
        return self.hard(spots)

    # ---------- Color ----------

    def fill(self, mask, tones, shade=2, shine=1, sun=(-0.5, -1.0), seam=True):
        """
        tones: 1 letra (plano), 2 (sombra y base) o 3 (sombra, base y luz). shade y shine: grosor en
        píxeles de la sombra de abajo y de la luz de arriba. Devuelve la máscara.
        """
        base = tones[min(1, len(tones) - 1)]
        paint = np.full((self.HEIGHT, self.WIDTH), base, dtype='<U1')
        if len(tones) > 1 and shade:
            paint[mask & ~shift(mask, round(sun[0] * shade), round(sun[1] * shade))] = tones[0]
        if len(tones) > 2 and shine:
            paint[mask & ~shift(mask, -round(sun[0] * shine), -round(sun[1] * shine))] = tones[2]
        if seam:
            # lo de atrás, si es del mismo color que lo que tapa, baja un tono
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                near = shift(mask, dx, dy) & ~mask & (self.grid != '') & ~self.hand
                for y, x in np.argwhere(near):
                    if self.grid[y, x] == paint[y - dy, x - dx]:
                        self.grid[y, x] = self.darker.get(self.grid[y, x], self.grid[y, x])
        self.grid[mask] = paint[mask]
        self.hand &= ~mask
        return mask

    def patch(self, inside, mask, tone):
        """Mancha plana recortada a otra figura: luces, sombras, vientres."""
        self.grid[inside & mask] = tone
        return inside & mask

    # ---------- A mano ----------

    def px(self, color, *points, within=None):
        for x, y in points:
            i, j = cell(self._x(x)), cell(y + self.dy)
            if 0 <= i < self.WIDTH and 0 <= j < self.HEIGHT and (within is None or within[j, i]):
                self.grid[j, i] = color
                self.hand[j, i] = bool(color)

    def line(self, color, *points, within=None):
        """Trazo de 1 px entre los puntos."""
        for (x1, y1), (x2, y2) in zip(points[:-1], points[1:]):
            steps = int(max(abs(x2 - x1), abs(y2 - y1), 1))
            for t in range(steps + 1):
                self.px(color, (x1 + (x2 - x1) * t / steps, y1 + (y2 - y1) * t / steps), within=within)

    def stamp(self, x, y, art, flip=False, within=None):
        """Dibujo de letras; el punto deja ver lo de abajo."""
        rows = [row.strip() for row in art.strip('\n').split('\n')]
        for j, row in enumerate(rows):
            for i, char in enumerate(row[::-1] if flip else row):
                if char != '.':
                    self.px(char, (x + i, y + j), within=within)

    def tufts(self, color, points, within, flip=False):
        """Mechones sueltos dentro de una masa: tres píxeles en coma, para sugerir pelo o pluma."""
        for x, y in points:
            self.stamp(x, y, f'{color}.\n{color}{color}', flip, within)

    # ---------- Cierre ----------

    def frame(self, ground=True):
        """
        Quita píxeles sueltos, corta por debajo del suelo y pone el contorno suave: el borde de abajo de la
        silueta baja un tono de su propia rampa. Devuelve cuántos píxeles tocan la orilla del lienzo.
        """
        if ground:
            self.grid[GROUND + 1:] = ''
        solid = self.grid != ''
        self.grid[solid & ~around(solid) & ~self.hand] = ''
        solid = self.grid != ''
        low = solid & ~shift(solid, 0, -1) & shift(solid, 0, 1) & ~self.hand
        for y, x in np.argwhere(low):
            self.grid[y, x] = self.darker.get(self.grid[y, x], self.grid[y, x])
        edge = np.ones((self.HEIGHT, self.WIDTH), dtype=bool)
        edge[1:-1, 1:-1] = False
        return int((edge & solid).sum())

    def rgba(self):
        out = np.zeros((self.HEIGHT, self.WIDTH, 4), dtype=np.uint8)
        for char in np.unique(self.grid):
            if char:
                value = self.palette[char].lstrip('#')
                out[self.grid == char] = [int(value[i:i + 2], 16) for i in (0, 2, 4)] + [255]
        return out


# ---------- Piezas ----------

def eye(p, x, y, f, art, shut):
    """Ojo hecho a mano; se cierra en el último cuadro."""
    p.stamp(x, y, shut if f == 3 else art)


def leg(p, tones, *points, paw=(3.2, 2.2), toes='', lead=1.4, shade=1, seam=False):
    """Pata de tramos (x, y, radio) con el pie adelantado; toes: letra de las marcas entre dedos."""
    p.fill(p.tube(*points, curved=False), tones, shade=shade, shine=0, seam=seam)
    x, y, _ = points[-1]
    w, h = paw
    foot = p.fill(p.blob((x - w + lead, y), (x - w * 0.6 + lead, y - h), (x + w * 0.4 + lead, y - h), (x + w + lead, y - h * 0.4), (x + w + lead, y + 0.4), (x - w + lead, y + 0.4)), tones, shade=0, shine=0, seam=False)
    if toes:
        for i in (0, 2):
            p.px(toes, (x + lead + i, y), within=foot)


def quill(p, tones, root, tip, w, shade=1, shine=0, belly=0.55):
    """Pluma o mechón: ancha en medio y en punta."""
    (x, y), (tx, ty) = root, tip
    size = hypot(tx - x, ty - y) or 1
    nx, ny = -(ty - y) / size * w, (tx - x) / size * w
    a, b = lerp(root, tip, belly), lerp(root, tip, 0.88)
    return p.fill(p.hard((x + nx * 0.6, y + ny * 0.6), (a[0] + nx, a[1] + ny), (b[0] + nx * 0.6, b[1] + ny * 0.6), tip,
                         (b[0] - nx * 0.6, b[1] - ny * 0.6), (a[0] - nx, a[1] - ny), (x - nx * 0.6, y - ny * 0.6)), tones, shade=shade, shine=shine)


def wing(p, root, wrist, tips, trail, tones, cover, lead, w=1.7, lead_w=1.3, depth=1.6, grain=True):
    """
    Ala de plumas en tres masas: remeras separadas en la punta (tones), cuerpo del ala con el borde en
    dientes, y coberteras claras (cover) bajo un canto de luz (lead). tips va del canto hacia atrás.
    """
    n = len(tips)
    bases = [lerp(wrist, root, i / n * 0.6) for i in range(n)]
    for i in reversed(range(n)):
        quill(p, tones, bases[i], tips[i], w)
    mid = [lerp(b, t, 0.42) for b, t in zip(bases, tips)]
    body = p.fill(p.hard(root, wrist, mid[0], shag(curve(*mid, *trail, steps=6), depth, 2.6, 0.2)), tones, shade=1)
    inner = [lerp(b, t, 0.24) for b, t in zip(bases, tips)]
    half = [lerp(root, t, 0.55) for t in trail]
    p.patch(body | p.tube((*root, 1), (*wrist, 1)), p.hard(root, wrist, shag(curve(*inner, *half, steps=6), depth * 0.7, 2.4, 0.2)), cover)
    # raíces de las remeras: trazos cortos que siguen a cada pluma
    if grain:
        for i, (b, t) in enumerate(zip(bases, tips)):
            p.line(p.darker.get(tones[-1], tones[0]), lerp(b, t, 0.3), lerp(b, t, 0.5), within=body)
        for i, t in enumerate(trail):
            a = lerp(root, wrist, 0.45 - 0.3 * i / max(1, len(trail) - 1))
            p.line(p.darker.get(tones[-1], tones[0]), lerp(a, t, 0.62), lerp(a, t, 0.86), within=body)
    if lead:
        p.fill(p.tube((*root, lead_w), (*lerp(root, wrist, 0.6), lead_w), (*wrist, lead_w * 0.9), (*lerp(wrist, tips[0], 0.5), 0.6)), lead, shade=0, shine=0, seam=False)
    return body


def web(p, root, wrist, tips, hip, tones, bone, scoop=0.22, claw=''):
    """Ala de membrana: paño recortado entre los dedos, dedos finos y un garfio en la muñeca."""
    shape = [root, wrist, tips[0]]
    for a, b in zip(tips, [*tips[1:], hip]):
        middle = lerp(a, b, 0.5)
        shape += [lerp(middle, wrist, scoop), b]
    skin = p.fill(p.hard(*shape), tones[-1], shade=0, shine=0)
    # la sombra cae detrás de cada dedo
    for a, b in zip(tips, [*tips[1:], hip]):
        p.patch(skin, p.hard(wrist, a, lerp(a, b, 0.42), lerp(wrist, lerp(a, b, 0.3), 0.3)), tones[0])
    for tip in tips[1:]:
        p.line(bone[0], wrist, tip, within=skin)
    p.fill(p.tube((*root, 1.5), (*lerp(root, wrist, 0.5), 1.2), (*wrist, 1)), bone[-1], shade=0, seam=False)
    p.line(bone[-1], wrist, tips[0])
    if claw:
        p.line(claw, (wrist[0], wrist[1] - 1), (wrist[0] + 1, wrist[1] - 3))
    return skin


def shard(p, root, tip, w, light, dark, shine=''):
    """Aguja de cristal de dos caras, sin línea."""
    (x, y), (tx, ty) = root, tip
    size = hypot(tx - x, ty - y) or 1
    nx, ny = -(ty - y) / size * w, (tx - x) / size * w
    a, b = lerp(root, tip, 0.62), lerp(root, tip, 0.12)
    left = p.hard((x, y), (a[0] - nx, a[1] - ny), tip, (a[0] + nx * 0.1, a[1] + ny * 0.1))
    right = p.hard((x, y), (a[0] + nx * 0.1, a[1] + ny * 0.1), tip, (a[0] + nx, a[1] + ny))
    p.fill(left | right, dark, shade=0)
    p.patch(left | right, left if nx * -1 - ny > 0 else right, light)
    if shine:
        p.line(shine, lerp(b, a, 0.6), a, within=left | right)


def spark(p, x, y, color, core):
    p.px(color, (x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1))
    p.px(core, (x, y))


def blade_tail(p, tones, points, w, tip=''):
    """Cinta que se ensancha hacia la punta y acaba en flecos."""
    path = curve(*points, steps=8)
    n = len(path) - 1
    left, right = [], []
    for i, (x, y) in enumerate(path):
        (x1, y1), (x2, y2) = path[max(i - 1, 0)], path[min(i + 1, n)]
        size = hypot(x2 - x1, y2 - y1) or 1
        t = i / n
        r = w * (0.4 + t) if t < 0.72 else w * 1.12 * ((1 - t) / 0.28) ** 0.6
        nx, ny = (y2 - y1) / size * r, -(x2 - x1) / size * r
        left.append((x + nx, y + ny))
        right.append((x - nx, y - ny))
    mask = p.fill(p.hard(shag(left, 1.4, 3.2, -0.6), shag(right[::-1], 1.4, 3.2, 0.6)), tones, shade=2)
    if tip:
        x, y = path[-1]
        x0, y0 = path[int(n * 0.72)]
        p.patch(mask, p.hard(shag([(x0 + (y - y0), y0 - (x - x0)), (x0 - (y - y0), y0 + (x - x0))], 2, 2, 0), (x0 - (y - y0) + (x - x0) * 2, y0 + (x - x0) + (y - y0) * 2), (x0 + (y - y0) + (x - x0) * 2, y0 - (x - x0) + (y - y0) * 2)), tip)
    return mask
