"""Serpiente Fractal: esmeralda y oro; su cola se enrosca en una espiral que se repite."""

from math import cos, exp, pi, sin

from ..engine import polar, wave

NAME, RARITY, FLIES = 'Serpiente Fractal', 'rare', False
PALETTE = {
    'k': '#14604f', 'd': '#1f9a6e', 'm': '#45d291', 'l': '#aef7c6', 'h': '#f3ffe4',
    'g': '#d9952a', 'G': '#ffd866', 'r': '#ff6b7d',
}


def triangle(c, x, y, r, turn=0):
    """Triángulo flotante con su hueco: una pieza de Sierpinski."""
    c.poly('kgG', [polar(x, y, r, 90 + turn + i * 120) for i in range(3)], bevel=1.5)
    c.px('k', (x, y + r * 0.1))


def snake_eye(c, x, y, f, flip=False, wide=3):
    if f == 3:
        c.line('k', (x, y + 1), (x + wide - 1, y + 1))
    else:
        c.stamp(x, y, 'kkk\nkkh\nkkk\nkkk' if wide == 3 else 'kkkk\nkhkk\nkkGk\n.kk.', flip)


def stage1(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # un solo rollo con la cola parada
    c.tube('kdml', [(33, 40, 2.6), (39, 38, 2), (41, 33 + s, 1.4), (38, 30 + s, 1)])
    c.px('G', (38, 29 + s), (39, 30 + s), (37, 30 + s))
    c.ellipse('kdml', 25, 40, 11, 3.6)
    c.ellipse('kdml', 25, 36.5, 8, 3.2)
    for x in (18, 24, 30):
        c.px('G', (x, 41), (x + 1, 40), (x + 1, 42), (x + 2, 41), (x + 1, 41))
    for x in (22, 27):
        c.px('G', (x, 37), (x + 1, 37))
    with c.at(0, b):
        c.tube('kdml', [(25, 35, 3.6), (22, 32, 3.4)])
        head = c.ellipse('kdmlh', 21, 26, 9, 7.4)
        c.ellipse('klh', 19, 32, 6, 3, within=head)
        for x in (15, 23):
            if f == 3:
                c.line('k', (x, 27), (x + 2, 27))
            else:
                c.stamp(x, 25, 'kkk\nkhk\nkkk\nkkk')
        c.px('k', (18, 30), (19, 31), (20, 31), (21, 31), (22, 30))
        c.px('G', (20, 20), (22, 20), (21, 21), (21, 19))
        if f in (1, 2):
            c.px('r', (19, 32), (19, 33), (18, 34), (20, 34))


def stage2(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # cola que se riza hacia arriba
    c.tube('kdml', [(32, 40, 3), (40, 39, 2.4), (43, 33, 2), (41, 28 + s, 1.6), (37, 29 + s, 1.3), (37, 32 + s, 0.9)])
    c.ellipse('kdml', 25, 40, 13, 3.8)
    c.ellipse('kdml', 25.5, 35.5, 9.6, 3.6)
    for x in (15, 21, 27, 33):
        c.stamp(x, 39, '.G.\nGgG\n.G.')
    for x in (20, 26, 31):
        c.px('G', (x, 36), (x + 1, 36))
    # cuerpo erguido y capucha
    c.tube('kdml', [(27, 35, 4.4), (29, 29 + b, 4), (25, 23 + b, 4)])
    with c.at(0, b):
        c.poly('kdml', [(20, 9), (28, 9), (34, 16), (34, 24), (28, 30), (24, 31), (19, 30), (12, 24), (12, 16)], smooth=True, bevel=6)
        c.poly('klh', [(20, 21), (26, 21), (27, 26), (27, 33), (22, 33), (20, 27)], smooth=True, seam='d', outline=False)
        for y in (25, 28, 31):
            c.line('d', (21, y), (26, y))
        # espirales de la capucha
        for x, side in ((14, -1), (30, 1)):
            c.stamp(x, 19, 'gGGg\nG..G\nG.GG\ng...', side < 0)
        c.ellipse('kdmlh', 22, 16, 7.6, 6)
        for x, flip in ((16, False), (24, True)):
            snake_eye(c, x, 14, f, flip, 4)
        c.px('k', (18, 19), (19, 20), (20, 20), (21, 20), (22, 20), (23, 20), (24, 19))
        c.poly('kgG', [(22, 7.5), (24.5, 10), (22, 13), (19.5, 10)], bevel=1.5)
        if f in (1, 2):
            c.px('r', (21, 21), (21, 22), (21, 23), (20, 24), (22, 24))


def stage3(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # la cola es una espiral logarítmica: cada vuelta copia a la anterior
    spiral = []
    for i in range(30):
        t = i / 29 * 3.6 * pi
        r = 10.5 * exp(-0.17 * t)
        spiral.append((34 + r * cos(t + 1.3), 27 + s * 0.5 + r * sin(t + 1.3), max(0.7, 2.7 * exp(-0.13 * t))))
    c.tube('kdml', [(20, 40, 3.6), (30, 40.5, 3.2)] + spiral)
    for i in (3, 6, 9, 12, 15):
        x, y, r = spiral[i]
        c.px('G', (x, y), (x + 1, y))
    c.ellipse('kdml', 19, 40, 14, 3.8)
    c.ellipse('kdml', 18, 35.5, 10, 3.8)
    for x in (7, 13, 19, 25):
        c.stamp(x, 38, '..G..\n.G.G.\nG.g.G\n.GGG.')
    for x in (12, 18, 23):
        c.px('G', (x, 35), (x + 1, 36), (x + 2, 35))
    with c.at(0, b):
        c.tube('kdml', [(19, 35, 4.8), (22, 28, 4.4), (17, 20, 4.4)])
        c.poly('kdml', [(9, 7), (22, 7), (28, 14), (28, 22), (23, 28), (18, 30.5), (12, 28), (4, 22), (3.5, 14)], smooth=True, bevel=6)
        c.poly('klh', [(13, 19), (20, 19), (21, 25), (21, 32), (16, 33), (13, 26)], smooth=True, seam='d', outline=False)
        for y in (23, 26, 29):
            c.line('d', (14, y), (20, y))
        for x, side in ((5, -1), (23, 1)):
            c.stamp(x, 16, 'gGGg\nG..G\nG.GG\ng...\n.GG.', side < 0)
        # cuernos y corona
        for side in (-1, 1):
            c.tube('kgG', [(16 + side * 5, 10, 1.7), (16 + side * 9, 6, 1.3), (16 + side * 9, 2, 0.5)])
        c.ellipse('kdmlh', 16, 14.5, 8.4, 6.2)
        c.poly('kgG', [(16, 1.5), (19.5, 7), (16, 11.5), (12.5, 7)], bevel=1.5)
        c.px('k', (16, 7), (15, 6), (17, 6))
        for x, flip in ((9, False), (19, True)):
            if f == 3:
                c.line('k', (x, 14), (x + 3, 14))
            else:
                c.stamp(x, 12, 'kk..\nkGkk\nkkGk\n.kkk', flip)
        c.px('k', (11, 18), (12, 19), (13, 19), (14, 19), (15, 18), (16, 19), (17, 18), (18, 19), (19, 19), (20, 19), (21, 18))
        c.px('h', (13, 20), (19, 20))
        if f in (1, 2):
            c.px('r', (16, 20), (16, 21), (16, 22), (15, 23), (17, 23))
    # triángulos que orbitan
    triangle(c, 37, 7 + s, 3.4, 0)
    triangle(c, 43, 13 - s, 2.4, 180)
    c.px('G', (31, 4 - s), (45, 5 + s))
