"""Dragón del Infinito: azul cosmos con crestas de oro; adulto, su cuerpo se cruza en un ∞."""

from math import hypot

from ..engine import spline, wave

NAME, RARITY, FLIES = 'Dragón del Infinito', 'mythic', False
PALETTE = {
    'k': '#24479c', 'd': '#2f6bdc', 'm': '#4aa3f7', 'l': '#8fe0ff', 'h': '#e4fdff',
    'g': '#dc962c', 'G': '#ffe07a', 'c': '#ff7f8f',
}


def serpent(c, points, over=(), spikes=(), side=1, belly=True, steps=8):
    """
    Cuerpo de serpiente. over: tramos (de 0 a 1) que pasan por encima de otros. spikes: dónde lleva
    cresta. side: hacia qué lado del camino mira el lomo.
    """
    path = [tuple(p) for p in spline(points, steps)]
    last = len(path) - 1

    def normal(i):
        (x1, y1, _), (x2, y2, _) = path[max(i - 1, 0)], path[min(i + 1, last)]
        size = hypot(x2 - x1, y2 - y1) or 1
        return (y2 - y1) / size * side, -(x2 - x1) / size * side

    def crest(first, end):
        for t in spikes:
            if first <= t <= end:
                i = round(t * last)
                x, y, r = path[i]
                nx, ny = normal(i)
                c.poly('kgG', [(x - ny * 1.8 + nx * r * 0.6, y + nx * 1.8 + ny * r * 0.6), (x + nx * (r + 3), y + ny * (r + 3)),
                               (x + ny * 1.8 + nx * r * 0.6, y - nx * 1.8 + ny * r * 0.6)], bevel=1.5)

    def skin(first, end, seam):
        a, z = round(first * last), max(round(end * last), round(first * last) + 1)
        mask = c.tube('kdml', path[a:z + 1], curve=False, seam=seam)
        if belly:
            under = [(x - normal(i)[0] * r * 0.75, y - normal(i)[1] * r * 0.75, max(r * 0.4, 0.5)) for i, (x, y, r) in enumerate(path) if a <= i <= z and r > 1.8]
            if len(under) > 1:
                c.tube('klh', under, curve=False, within=mask)

    crest(0, 1)
    skin(0, 1, 'line')
    for first, end in over:
        crest(first, end)
        skin(first, end, 'line')
        # borra la costura de las puntas del tramo
        skin(max(0, first - 0.06), first + 0.02, None)
        skin(end - 0.02, min(1, end + 0.06), None)
    return path


def dragon_head(c, x, y, f, k=1.0, mouth=True):
    """Cabeza de tres cuartos hacia la izquierda: cuernos, melena, hocico largo y bigotes."""
    def at(dx, dy):
        return x + dx * k, y + dy * k
    s = wave(f)
    # melena dorada
    for dx, dy, p in ((10, -3, 0.0), (11.5, 1.5, 0.2), (9.5, 6, 0.4)):
        c.poly('kgG', [at(3, dy * 0.5 - 2.4), at(dx, dy + wave(f, p, 0.8)), at(3, dy * 0.5 + 2.4)], bevel=2)
    # cuerno del fondo
    c.tube('kgG', [(*at(-1, -5), 1.3 * k), (*at(1.5, -9), 1.1 * k), (*at(5, -11.5), 0.5)])
    c.poly('kdmlh', [at(-4, -5), at(2, -6), at(6, -2.5), at(6, 3), at(2, 6), at(-4, 5)], smooth=True, bevel=5)
    if mouth:
        c.poly('kdm', [at(-1, 4), at(-7, 5), at(-9, 6.5), at(-6, 8), at(0, 7)], smooth=True)
        c.line('c', at(-6, 5.2), at(-2, 5))
    c.poly('kdmlh', [at(-1, -3.5), at(-7, -2), at(-11, -1.5), at(-12, 1), at(-10, 3.6), at(-4, 4.4), at(0, 4)], smooth=True, bevel=4)
    c.line('l', at(-9, 3), at(-3, 3.6))
    c.px('k', at(-10, -0.2))
    c.px('G', at(-9.5, -2), at(-8.5, -2))
    if mouth:
        c.px('h', at(-9, 4.6), at(-6.5, 4.8))
    # cuerno cercano
    c.tube('kgG', [(*at(2.5, -4.5), 1.5 * k), (*at(5.5, -8), 1.3 * k), (*at(10, -9.5), 0.5)])
    # el ojo va al final: es lo primero que se busca
    ex, ey = at(-1.6, -3)
    if f == 3:
        c.line('k', (ex, ey + 2), (ex + 3, ey + 2))
    else:
        c.stamp(ex, ey, 'kkk..\nkGGkk\nkGhGk\n.kkkk' if k > 1.1 else 'kkk.\nkGGk\nkhGk\n.kkk')
    # bigotes
    c.line('G', at(-10, 2), at(-11.5, 5 + s * 0.6), at(-10.5, 9 + s))


def stage1(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # la cola ya hace medio ∞
    serpent(c, [(27, 39, 4), (35, 41, 2.8), (41, 37, 2.3), (39, 31 + s, 1.9), (34, 32 + s, 1.6), (34, 36 + s, 1)], spikes=(0.35, 0.55, 0.72), side=1, belly=False)
    c.ellipse('kdml', 24.5, 37.5, 6.8, 6)
    c.ellipse('klh', 22, 38.5, 4, 4.6, seam=None, outline=False)
    for y in (37, 39):
        c.line('l', (19, y), (24, y))
    for x in (19.5, 28):
        c.ellipse('kdml', x, 42, 2.9, 1.8)
        c.px('G', (x - 1.5, 43), (x + 0.5, 43))
    with c.at(0, b):
        c.tube('kgG', [(24, 21, 1.4), (27, 18.5, 0.5)], curve=False)
        c.tube('kgG', [(16.5, 21, 1.3), (17, 18.3, 0.5)], curve=False)
        c.poly('kgG', [(28, 23), (34, 24), (31, 27), (33, 31), (27, 32)], bevel=2)
        c.ellipse('kdmlh', 21.5, 27, 8.8, 6.8)
        c.poly('kmlh', [(10, 28), (14, 26.5), (20, 28), (20, 32), (14, 33), (10, 31.5)], smooth=True, seam=None)
        c.px('k', (12, 28), (14, 32), (15, 32), (16, 32), (17, 31))
        for x in (15, 23):
            if f == 3:
                c.line('k', (x, 26), (x + 2, 26))
            else:
                c.stamp(x, 24, 'kkk\nkhk\nkkk\nkGk')
        c.px('c', (25, 30), (26, 30))


def arm(c, *points):
    """Brazo corto con tres garras de oro hacia arriba."""
    c.tube('kdml', points)
    x, y, _ = points[-1]
    for dx, dy in ((-2, -1), (0, -2), (2, -1)):
        c.px('G', (x + dx, y + dy), (x + dx, y + dy - 1))
        c.px('k', (x + dx, y + dy - 2))


def stage2(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # cuello en S y la cola enroscada: todavía no cierra el ∞
    arm(c, (28, 27, 1.7), (32, 28, 1.5), (34, 25 - s, 1.2))
    serpent(c, [(21, 20 + b, 3.4), (26, 23.5 + b * 0.5, 4), (25, 29.5, 4.2), (18, 33.5, 4.2), (13.5, 38.5, 3.9), (21, 40.8, 3.5), (30, 40.5, 3.2),
                (38, 38, 2.8), (41, 32 + s * 0.5, 2.4), (37, 28 + s, 2), (33.5, 31 + s, 1.6), (35.5, 33.5 + s, 0.8)],
            spikes=(0.09, 0.16, 0.23), side=1)
    with c.at(0, b):
        dragon_head(c, 19, 19.5, f, 1.0, mouth=False)


def stage3(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # el cuello baja, da la vuelta a la izquierda, se cruza y cierra a la derecha
    arm(c, (29, 22 + b, 2), (34, 23 + b, 1.8), (37, 19 + b - s, 1.5))
    serpent(c, [(18, 14 + b, 3.6), (25, 15 + b, 4), (28.5, 20 + b * 0.5, 4.1), (27.5, 26, 4), (22.5, 32, 3.9), (16, 38, 3.8), (9.5, 40, 3.6), (5.3, 34.5, 3.3),
                (9.5, 28.5, 3.2), (16.5, 29, 3.2), (23.5, 34, 3.2), (30, 39, 3.1), (37, 40.4, 2.9), (42.6, 34.5, 2.6), (38.5, 28 + s * 0.5, 2.3), (31, 29, 2)],
            over=((0.1, 0.36),), spikes=(0.12, 0.18, 0.24), side=1)
    # crestas por fuera de los dos lazos
    for x, y, tx, ty in ((9.5, 25.2, 8, 22.5), (14, 25.2, 14.5, 22.2), (37, 25.5, 38, 22.3), (42, 28.5, 44.5, 26)):
        c.poly('kgG', [(x - 1.8, y), (tx, ty), (x + 1.8, y)], bevel=1.5)
    with c.at(0, b):
        dragon_head(c, 17.5, 12.6, f, 1.15)
    # astros
    c.spark('G', 42, 9 + s, 1, 'h')
    c.px('h', (45, 17 - s), (35, 4 + s), (3, 22 - s))
