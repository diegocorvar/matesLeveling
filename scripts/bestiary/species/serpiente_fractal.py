"""Serpiente Fractal: esmeralda y oro; su cola se enrosca en una espiral que se repite."""

from math import cos, exp, pi, sin

from ..parts import eye, horn, polar, serpent, wave

NAME, RARITY, FLIES = 'Serpiente Fractal', 'rare', False
PALETTE = {
    'k': '#0d2b27', 'd': '#1d8f69', 'm': '#46d093', 'l': '#c2fbd2',
    'g': '#d08c22', 'G': '#ffd764', 'r': '#ff6b7d',
}


def triangle(c, x, y, r, turn=0):
    """Triángulo flotante con su hueco: una pieza de Sierpinski."""
    pts = [polar(x, y, r, 90 + turn + i * 120) for i in range(3)]
    c.poly('kgG', pts, bevel=2)
    c.poly('kk', [polar(x, y, r * 0.42, 270 + turn + i * 120) for i in range(3)], outline=False, seam=None)


def coil(c, x, y, rx, ry, marks):
    """Rollo visto de lado, con rombos de oro."""
    c.ellipse('kdml', x, y, rx, ry)
    for mx in marks:
        c.stamp(mx - 2, y - 1, '..G..\n.GgG.\n..G..')


def tongue(c, x, y, f):
    if f in (1, 2):
        c.line('r', (x, y), (x, y + 3))
        c.stamp(x - 1, y + 4, 'r.r')


def stage1(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    serpent(c, 'kdml', None, [(42, 55, 4), (51, 53, 3.2), (55, 46 + s, 2.6), (51, 41 + s, 1.8)])
    c.poly('kgG', [(49, 42 + s), (50, 36 + s), (54, 40 + s)])
    coil(c, 32, 55, 16, 5, (22, 31, 40))
    coil(c, 32, 49, 11.5, 4.6, (27, 36))
    with c.at(0, b):
        c.tube('kdml', [(32, 48, 5), (29, 43, 4.6)])
        c.ellipse('kdml', 27, 35, 12, 9.5)
        c.poly('kl', [(17, 39), (28, 41), (37, 39), (32, 46), (21, 46)], smooth=True, seam='d', outline=False)
        c.line('k', (19, 40), (22, 42), (27, 42), (31, 41), (33, 39))
        eye(c, 18, 32, f, '.kk.\nkGGk\nkGkk\nkkkk\n.kk.')
        eye(c, 29, 32, f, '.kkk.\nkGGkk\nkGkkk\nkkkkk\n.kkk.')
        c.poly('kgG', [(26, 25), (29, 28), (26, 31), (23, 28)])
        tongue(c, 25, 43, f)


def hood(c, x, y, k, f):
    """Capucha abierta con una espiral cuadrada a cada lado y el vientre de placas."""
    def at(dx, dy):
        return x + dx * k, y + dy * k
    c.poly('kdm', [at(-4, -11), at(4, -11), at(13, -3), at(14, 6), at(8, 15), at(4, 19), at(-4, 19), at(-8, 15), at(-14, 6), at(-13, -3)], smooth=True, bevel=5)
    front = c.poly('kl', [at(-4, 2), at(4, 2), at(5, 12), at(4, 22), at(-4, 22), at(-5, 12)], smooth=True)
    for i in range(4):
        c.line('d', at(-6, 8 + i * 3.5), at(6, 8 + i * 3.5), within=front)
    for side in (-1, 1):
        cx, cy = at(side * 9, 3)
        c.stamp(round(cx) - 2, round(cy) - 2, 'GGGGG\nG...G\nG.G.G\nG.GGG\nG....', side > 0)


def stage2(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # la cola se riza lejos del cuerpo
    serpent(c, 'kdml', None, [(42, 55, 4.4), (52, 54, 3.8), (58, 46, 3.2), (55, 38 + s, 2.7), (49, 38 + s, 2.2), (49, 43 + s, 1.6)])
    coil(c, 30, 55, 19, 5, (17, 27, 37))
    coil(c, 31, 48.5, 13.5, 5, (25, 35))
    c.tube('kdml', [(33, 47, 5.6), (35, 41 + b * 0.5, 5.2), (30, 34 + b, 5)])
    with c.at(0, b):
        hood(c, 28, 26, 1.0, f)
        c.ellipse('kdml', 28, 22, 9.5, 7.5)
        c.poly('kdm', [(21, 24), (28, 22), (35, 24), (33, 29), (28, 31), (23, 29)], smooth=True, bevel=2)
        c.line('k', (23, 27), (28, 28), (33, 27))
        for x, flip in ((20, False), (31, True)):
            eye(c, x - 1, 17, f, 'kk...\nkGkk.\nkGkGk\n.kkkk', flip=flip)
        c.poly('kgG', [(28, 13), (31, 17), (28, 21), (25, 17)])
        tongue(c, 28, 31, f)


def stage3(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # la cola es una espiral logarítmica: cada vuelta copia a la anterior
    spiral = []
    for i in range(34):
        t = i / 33 * 3.7 * pi
        r = 14.5 * exp(-0.155 * t)
        spiral.append((46 + r * cos(t + 1.35), 37 + s * 0.5 + r * sin(t + 1.35) * 1.05, max(1.0, 3.4 * exp(-0.12 * t))))
    c.tube('kdml', [(28, 55, 4.6), (40, 55.4, 4.2)] + spiral)
    for i in (2, 6, 10, 14, 18):
        x, y, _ = spiral[i]
        c.stamp(x - 1, y - 1, 'GG\nGg')
    coil(c, 24, 55, 19, 5, (12, 22, 32))
    coil(c, 24, 48.5, 13.5, 5, (18, 28))
    c.tube('kdml', [(25, 47, 6.2), (28, 38 + b * 0.5, 5.8), (22, 28 + b, 5.6)])
    with c.at(0, b):
        hood(c, 21, 20, 1.15, f)
        for side in (-1, 1):
            horn(c, 'kgG', (21 + side * 6, 12, 2.2), (21 + side * 12, 8, 1.9), (21 + side * 12.5, 2, 0.6), rings=2)
        c.ellipse('kdml', 21, 17, 10.5, 8)
        c.poly('kdm', [(13, 19), (21, 17), (29, 19), (27, 25), (21, 27), (15, 25)], smooth=True, bevel=2)
        c.line('k', (15, 22), (18, 24), (24, 24), (27, 22))
        c.stamp(17, 24, 'l')
        c.stamp(17, 25, 'l')
        c.stamp(25, 24, 'l\nl')
        for x, flip in ((11, False), (26, True)):
            eye(c, x, 13, f, 'kkk...\nkGGkk.\nkGkGGk\n.kkkk.', flip=flip)
        # corona de tres picos
        c.poly('kgG', [(14, 12), (14, 6), (18, 9), (21, 2), (24, 9), (28, 6), (28, 12)], bevel=2)
        c.stamp(20, 8, 'rr\nrr')
        tongue(c, 21, 28, f)
    triangle(c, 45, 11 + s, 5.5)
    triangle(c, 57, 17 - s, 4, 180)
