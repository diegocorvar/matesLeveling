"""Búho de Papiro: plumas de pergamino con tinta cobre; adulto, abre las alas como dos rollos."""

from ..parts import blade, wave

NAME, RARITY, FLIES = 'Búho de Papiro', 'common', False
PALETTE = {
    'k': '#2a180f', 'd': '#a8713f', 'm': '#dcb478', 'l': '#f9e9c4',
    'o': '#c25f22', 'a': '#ffb81f', 'w': '#fffaf0',
}
OPEN = '..kkkk..\n.kaaaak.\nkaakkaak\nkakkwkak\nkakkkkak\nkaakkaak\n.kaaaak.\n..kkkk..'
SHUT = '........\n........\n........\nk......k\nkk....kk\n.kkkkkk.\n........\n........'


def feet(c, xs, y=60):
    for x in xs:
        c.tube('ka', [(x, y - 4, 1), (x, y - 1, 1)], curve=False)
        c.poly('koa', [(x - 3.5, y), (x - 3, y - 2.5), (x + 3, y - 2.5), (x + 3.5, y)], bevel=1.5)
        c.line('k', (x - 1, y - 1), (x - 1, y - 1))
        c.line('k', (x + 1, y - 1), (x + 1, y - 1))


def beak(c, x, y, size=1.0):
    c.poly('koa', [(x - 2.6 * size, y), (x + 2.6 * size, y), (x + 0.6, y + 5 * size), (x - 0.6, y + 5 * size)], bevel=2)


def bib(c, x, y, rows, within):
    """Plumas del pecho: filas de uves."""
    for i, n in enumerate(rows):
        for j in range(n):
            px = round(x + (j - (n - 1) / 2) * 5)
            c.stamp(px - 1, y + i * 4, 'o.o\n.o.')


def wing(c, side, root, wrist, tips, w):
    """Remeras anchas y separadas; encima, un rollo de papiro con renglones de tinta."""
    def at(x, y):
        return 32 + side * x, y
    last = len(tips) - 1
    for i, tip in enumerate(tips):
        t = 1 - i / last * 0.75
        start = (root[0] + (wrist[0] - root[0]) * t, root[1] + (wrist[1] - root[1]) * t)
        blade(c, 'kdm' if i % 2 else 'kdml', at(*start), at(*tip), w, belly=0.6)
    (x, y), (wx, wy) = root, wrist
    scroll = c.poly('kml', [at(x - 1, y - 5), at(wx - 3, wy - 4), at(wx + 4, wy), at(wx + 3, wy + 8), at(x + 5, y + 8), at(x, y + 5)], smooth=True, bevel=4)
    for i in (0, 1, 2):
        c.line('o', at(x + 3 + i * 1.6, y - 3 + i * 3.4), at(wx - 1 + i * 0.6, wy - 0.5 + i * 3.2), within=scroll)


def head(c, x, y, k, f, art=(OPEN, SHUT), tuft=(8, 7)):
    """Cabeza ancha, disco facial en dos lóbulos, orejas y pico."""
    for side in (-1, 1):
        c.poly('kdo', [(x + side * 4 * k, y - 6 * k), (x + side * (5 * k + tuft[0]), y - 7 * k - tuft[1]), (x + side * 11 * k, y - 1)], bevel=2)
    c.ellipse('kdm', x, y, 12.5 * k, 9.5 * k)
    for side in (-1, 1):
        c.ellipse('kml', x + side * 5.4 * k, y + 0.5, 6.4 * k, 6.8 * k, seam='d')
    c.poly('ko', [(x - 3.5 * k, y - 9 * k), (x + 3.5 * k, y - 9 * k), (x, y - 1)], outline=False)
    size = len(art[0].split('\n')[0])
    for side in (-1, 1):
        left = round(x + side * 5.6 * k - size / 2)
        c.stamp(left, round(y - size / 2 + 0.5), art[f == 3], flip=side > 0)
    beak(c, x, y + 2 * k, k)


def stage1(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    feet(c, (27, 37))
    with c.at(0, b):
        c.poly('kdo', [(29, 55), (35, 55), (36, 59), (28, 59)], bevel=2)
        c.ellipse('kdml', 32, 48, 11, 9.5)
        front = c.ellipse('kl', 32, 49, 7, 8, seam='d')
        bib(c, 32, 50, (2, 1), front)
        for side in (-1, 1):
            c.poly('kdm', [(32 + side * 8, 42), (32 + side * 14, 46), (32 + side * (15 + s), 54), (32 + side * 9, 55)], smooth=True, bevel=3)
            c.line('k', (32 + side * 11, 50), (32 + side * 12, 54))
        head(c, 32, 37, 1.05, f, tuft=(6, 3))


def stage2(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # percha: un rollo de papiro
    c.poly('kml', [(17, 54), (47, 54), (47, 60), (17, 60)], bevel=2.5)
    for x in (15, 49):
        c.ellipse('kdm', x, 57, 3, 3.6)
        c.stamp(x - 1, 56, 'kk\n.k')
    c.line('o', (22, 57), (28, 57))
    c.line('o', (36, 57), (42, 57))
    with c.at(0, b):
        for x, t in ((28, 0.0), (32, 0.1), (36, 0.2)):
            blade(c, 'kdo', (x, 46), (x + (x - 32) * 0.6, 58), 2.4)
        for side in (-1, 1):
            wing(c, side, (9, 29), (17, 28 + s), ((26, 38 + s), (23, 45 + s), (17, 49 + s)), 3.4)
        c.tube('kdml', [(32, 27, 9), (32, 38, 9.5), (32, 45, 6.5)])
        front = c.poly('kl', [(26, 28), (38, 28), (39, 38), (32, 49), (25, 38)], smooth=True, seam='d')
        bib(c, 32, 33, (3, 2, 1), front)
        head(c, 32, 23, 0.98, f, tuft=(6, 3.4))
    feet(c, (27, 37), 55)


def stage3(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    with c.at(0, b):
        for x in (-6, -2, 2, 6):
            blade(c, 'kdo', (32 + x * 0.5, 44), (32 + x * 1.5, 58 - abs(x) * 0.3), 2.5)
        for side in (-1, 1):
            wing(c, side, (7, 33), (17, 19 + s), ((17, 3 + s), (25, 5 + s), (29.5, 14 + s), (29.5, 25 + s), (25, 35 + s), (17, 41 + s)), 4)
        c.tube('kdml', [(32, 26, 9), (32, 38, 9.5), (32, 46, 6)])
        front = c.poly('kl', [(26, 27), (38, 27), (39, 38), (32, 50), (25, 38)], smooth=True, seam='d')
        bib(c, 32, 37, (3, 2, 1), front)
        # collar con medallón
        c.tube('koa', [(24, 32, 1), (32, 35, 1.2), (40, 32, 1)])
        head(c, 32, 21, 0.96, f, tuft=(5, 7))
        c.poly('koa', [(32, 32), (35, 35.5), (32, 39), (29, 35.5)], bevel=2)
        c.stamp(31, 35, 'w')
    for x in (27, 37):
        leg_top = 48 + b
        c.tube('kdm', [(x, leg_top, 3), (x, 53, 2)], curve=False)
    feet(c, (27, 37))
