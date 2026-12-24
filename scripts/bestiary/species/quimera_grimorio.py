"""Quimera del Grimorio: nace dentro de un libro, crece sobre él y termina con sus páginas por alas."""

from ..engine import wave

NAME, RARITY, FLIES = 'Quimera del Grimorio', 'mythic', False
PALETTE = {
    'k': '#51308a', 'd': '#7142b8', 'm': '#a26be4', 'l': '#d7aaff',
    'g': '#c78a2c', 'G': '#ffd970', 't': '#1fb5b5', 'T': '#90fff0', 'p': '#fff3d6',
}

CUB = """
.....kkkkkkk.....
...kklllllmmkk...
..klllllmmmmmdk..
.kllmmmlllmmmmdk.
.kmmmmmlllmmmmdk.
.kmmmmmlllmmmmdk.
.kmmmmmlllmmmmdk.
.kmmmmpppppmmmdk.
.kdmmppkkkppmddk.
..kdmpppkpppddk..
...kkpkkpkkpkk...
.....kkkkkkk.....
"""
LION = """
....kkkkkkkkk....
...kllllllmmmk...
..kllmmlllmmmdk..
.kmmmmmlllmmmmdk.
kmmmmmmlllmmmmmdk
kmmmmmmlllmmmmmdk
kmmmmmmlllmmmmmdk
kmmmmmpppppmmmddk
.kmmmppkkkppmmdk.
.kdmmpppkpppmddk.
..kdmpkkpkkpddk..
..kkpGkkkkkGpkk..
...kpppppppppk...
....kkppppkkk....
......kkkk.......
"""


def fire(c, x, y, tip_x, tip_y, w, f, phase=0.0):
    """Llama turquesa de la melena."""
    sway = wave(f, phase, 1.1)
    c.tube('ktT', [(x, y, w), ((x + tip_x) / 2 + sway, (y + tip_y) / 2, w * 0.8), (tip_x - sway * 0.5, tip_y, 0.4)], seam='t')


def horn(c, x, y, side, k=1.0):
    """Cuerno de carnero: sube, sale y se enrosca."""
    c.tube('kgG', [(x, y, 1.9 * k), (x + side * 3 * k, y - 4 * k, 1.8 * k), (x + side * 7 * k, y - 3 * k, 1.6 * k), (x + side * 7.5 * k, y + 2 * k, 1.2 * k),
                   (x + side * 4.5 * k, y + 2.5 * k, 0.6)])
    for i in (0.35, 0.6):
        c.px('g', (x + side * 7 * k * i, y - 4.6 * k * i - 1))


def snake(c, points, f, face=-1):
    """Cola con cabeza de serpiente."""
    c.tube('ktT', points)
    x, y, _ = points[-1]
    c.poly('ktT', [(x + 2.6, y - 2), (x, y - 2.6), (x + face * 4.6, y - 0.6), (x + face * 4.6, y + 1.6), (x, y + 2.4), (x + 2.6, y + 1.8)], smooth=True)
    c.px('k', (x + face, y - 1))
    c.px('G', (x + face, y - 2))
    if f in (1, 2):
        c.px('G', (x + face * 6, y + 1), (x + face * 7, y), (x + face * 7, y + 2))


def eyes(c, y, x1, x2, f, fierce=False):
    for x, flip in ((x1, False), (x2, True)):
        if f == 3:
            c.line('k', (x, y + 1), (x + 2, y + 1))
        elif fierce:
            c.stamp(x, y, 'kk..\nkTkk\nkTTk\n.kkk', flip)
        else:
            c.stamp(x, y, 'kkk\nkTk\nktk\nkkk')


def rune(c, x, y, kind, color='T'):
    c.stamp(x, y, ('T.T\n.T.\nTTT', '.T.\nT.T\n.T.', 'TT.\n.T.\n.TT')[kind].replace('T', color))


def stage1(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # asoma de un libro abierto
    c.poly('kgG', [(5, 36), (42, 36), (43, 44), (4, 44)], bevel=2)
    with c.at(0, b):
        snake(c, [(31, 38, 1.8), (36, 34, 1.7), (37, 29 + s, 1.5)], f, 1)
        for x, side in ((15, -1), (32, 1)):
            c.poly('kdml', [(x - side * 3, 27), (x + side * 2, 23), (x + side * 3.5, 27), (x, 31)], smooth=True)
            c.px('l', (x + side, 26), (x + side, 27))
        for x, tx, p in ((20, 18.5, 0), (27, 28.5, 0.5), (23.5, 23.5, 0.25)):
            fire(c, x, 23, tx, 18.4 + abs(tx - 23.5) * 0.12, 1.7, f, p)
        c.stamp(15, 22, CUB)
        eyes(c, 25, 18, 26, f)
        horn(c, 18, 23.5, -1, 0.55)
        horn(c, 29, 23.5, 1, 0.55)
    # páginas por delante, con las patas encima
    c.poly('kgp', [(6, 35), (14, 33.5), (23.5, 37), (23.5, 43), (14, 40), (6, 41)], bevel=1.5, bias=0.5)
    c.poly('kgp', [(24, 37), (33, 33.5), (41, 35), (41, 41), (33, 40), (24, 43)], bevel=1.5, bias=0.5)
    for y in (37, 39):
        c.line('g', (9, y - 0.4), (15, y - 1), (19, y + 0.6))
        c.line('g', (28, y + 0.6), (32, y - 1), (38, y - 0.4))
    for x in (18.5, 28.5):
        c.ellipse('kml', x, 35 + b * 0.5, 2.5, 1.9)
        c.px('k', (x - 0.5, 36 + b * 0.5))


def book(c, y=37):
    """Grimorio cerrado, acostado: tapas, lomo, canto de páginas y broche."""
    c.poly('kdml', [(7, y - 0.5), (41, y - 0.5), (41, y + 6.5), (7, y + 6.5)], bevel=2)
    c.poly('kp', [(10, y + 1), (42.4, y + 1), (42.4, y + 5), (10, y + 5)], bevel=1)
    c.line('g', (11, y + 2), (41, y + 2))
    c.line('g', (11, y + 4), (41, y + 4))
    c.poly('kgG', [(28, y - 1), (33, y - 1), (33, y + 7), (28, y + 7)], bevel=1.5)
    c.px('T', (30, y + 2), (30, y + 3))
    c.px('t', (31, y + 2), (31, y + 3))


def stage2(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    snake(c, [(31, 34, 2.4), (39, 34, 2.3), (42, 28 + s, 2), (38, 22 + s, 1.8), (40, 17 + s, 1.7)], f, 1)
    book(c)
    # sentada sobre el libro
    c.ellipse('kdml', 29.5, 31, 5.4, 5)
    c.ellipse('kdml', 17.5, 31, 5.4, 5)
    c.poly('kdml', [(17, 20 + b), (30, 20 + b), (31, 30), (28, 36), (19, 36), (16, 30)], smooth=True)
    c.poly('ktT', [(18, 23 + b), (29, 23 + b), (27, 29 + b), (25, 27 + b), (23.5, 33 + b), (22, 27 + b), (20, 29 + b)], bevel=2, seam='t', outline=False)
    for x in (19.5, 27.5):
        c.tube('kdml', [(x, 28, 2.4), (x, 34, 2)], seam='d')
        c.ellipse('kdml', x, 35.5, 2.9, 1.6)
        c.px('G', (x - 1.5, 36), (x + 0.5, 36))
    with c.at(0, b):
        for x, tx, ty, p in ((16, 9.5, 17, 0), (31, 37, 18, 0.4), (16, 10.5, 23, 0.2), (31, 36, 24, 0.7), (20, 19, 9.6, 0.5), (27, 28, 9.6, 0.1), (23.5, 23.5, 8.8, 0.3)):
            fire(c, x, 17 if ty > 10 else 13, tx, ty, 2.5, f, p)
        horn(c, 18, 12.5, -1, 0.85)
        horn(c, 29, 12.5, 1, 0.85)
        c.stamp(15, 11, LION.replace('kkpGkkkkkGpkk', 'kkpppppppppkk'))
        eyes(c, 14, 18, 26, f)
        c.px('G', (23, 11), (22, 12), (23, 12), (24, 12), (23, 13))


def page(c, side, root, tip, width, tilt):
    """Una página del ala, con sus renglones."""
    (rx, ry), (tx, ty) = root, tip
    dx, dy = tx - rx, ty - ry
    size = (dx * dx + dy * dy) ** 0.5
    nx, ny = -dy / size * side, dx / size * side
    mask = c.poly('kgp', [(rx, ry), (tx, ty), (tx + nx * width, ty + ny * width + tilt), (rx + nx * width * 0.8, ry + ny * width * 0.8)], bevel=1.3, bias=0.55)
    for t in (0.35, 0.62):
        a = (rx + dx * 0.45 + nx * width * t, ry + dy * 0.45 + ny * width * t)
        z = (rx + dx * 0.86 + nx * width * t, ry + dy * 0.86 + ny * width * t + tilt * t)
        c.line('g', a, z, within=mask)


def stage3(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f, amount=1.3)
    # alas de páginas, de atrás hacia delante
    for side in (-1, 1):
        def at(x, y, side=side):
            return 23.5 + side * x, y
        for x, y in ((20, 24 + s * 0.6), (21, 15 + s * 0.8), (18.5, 7 + s)):
            page(c, side, at(6, 24 + b), at(x, y), 6.5, 0.5)
        c.tube('kgG', [(*at(6, 24 + b), 1.5), (*at(14, 11 + b + s * 0.5), 1.3), (*at(20, 4 + s), 0.7)])
    snake(c, [(32, 39, 2.6), (40, 40.5, 2.3), (43, 36 + s, 1.9), (39.5, 32.5 + s, 1.7)], f, 1)
    # ancas, torso y brazos
    for x in (15.5, 31.5):
        c.ellipse('kdml', x, 37.5, 5.6, 5.4)
        c.ellipse('kdml', x + (-1 if x < 20 else 1), 42.4, 4, 1.7)
    c.poly('kdml', [(15, 24 + b), (32, 24 + b), (33, 32), (29, 41), (18, 41), (14, 32)], smooth=True, bevel=6)
    for x in (19, 28):
        c.tube('kdml', [(x, 32, 3.2), (x, 38, 2.4), (x, 42, 2.4)], seam='d')
        c.ellipse('kdml', x, 42.4, 3.5, 1.8)
        c.px('G', (x - 2, 43), (x, 43), (x + 2, 43))
    with c.at(0, b):
        # melena de fuego
        for x, y, tx, ty, p in ((17, 22, 11, 26, 0.1), (30, 22, 36, 26, 0.6), (18, 25, 15, 31, 0.3), (29, 25, 32, 31, 0.8), (16, 17, 10, 18, 0.4),
                                (31, 17, 37, 18, 0.9), (17, 12, 12, 4, 0.2), (30, 12, 35, 4, 0.7), (21, 10, 19, 2.4, 0.5), (26, 10, 28, 2.4, 0.0)):
            fire(c, x, y, tx, ty, 3, f, p)
        c.poly('ktT', [(16, 22), (31, 22), (29, 31), (26.5, 28), (23.5, 36 + s * 0.5), (20.5, 28), (18, 31)], bevel=3, seam='t')
        horn(c, 18.5, 11, -1, 1.15)
        horn(c, 28.5, 11, 1, 1.15)
        c.stamp(15, 10, LION)
        eyes(c, 13, 17, 26, f, True)
        # tercer ojo del grimorio
        c.poly('kgG', [(23.5, 5.5), (26, 9), (23.5, 13), (21, 9)], bevel=1.5)
        c.px('T', (23, 8), (23, 9), (23, 10))
    rune(c, 2 + (f in (1, 2)), 38 - (f in (2, 3)), 0)
    c.px('G', (7, 35 + s), (3, 33 - s))
