"""Tortuga Ábaco: el caparazón es un ábaco; con cada etapa gana varillas y cuentas doradas."""

from ..engine import wave

NAME, RARITY, FLIES = 'Tortuga Ábaco', 'common', False
PALETTE = {
    'k': '#1f5b4c', 'd': '#4c9a78', 'm': '#83c794', 'l': '#c9edb4',
    's': '#2f7f6b', 'b': '#8a5426', 'B': '#c98a3c', 'g': '#f5b62e', 'G': '#ffec9e',
}


def rod(c, y, x1, x2, beads, shift=0):
    """Varilla con cuentas; shift las corre 1 px (así cuenta el ábaco)."""
    c.line('b', (x1, y), (x2, y))
    for i, x in enumerate(beads):
        x += shift if i % 2 else 0
        c.px('g', (x, y - 1), (x + 1, y - 1), (x, y), (x + 1, y), (x, y + 1), (x + 1, y + 1))
        c.px('G', (x, y - 1))
        c.px('B', (x + 1, y + 1))


def stage1(c, f):
    b, s, move = (0, 0, 1, 1)[f], wave(f), f in (1, 2)
    c.tube('kdm', [(36, 40, 1.8), (41, 39 + s, 0.8)])
    c.tube('kdm', [(33, 38, 2.4), (34, 42, 2.4)])
    c.tube('kdm', [(22, 38, 2.4), (22, 42, 2.4)])
    shell = c.poly('ksdm', [(18, 38.5), (19, 31 + b), (24, 25.5 + b), (30, 25 + b), (36, 30 + b), (38, 38.5)], smooth=True, bevel=6)
    c.poly('kbB', [(17, 37), (39, 37), (38.5, 40), (18, 40)], bevel=2)
    c.line('s', (24, 28 + b), (24, 36), within=shell)
    c.line('s', (33, 28 + b), (33, 36), within=shell)
    rod(c, 32 + b, 21, 36, (22, 26, 30, 34), move)
    c.tube('kdml', [(27.5, 40, 2.2), (27, 42, 2.4)])
    c.ellipse('kdml', 17.5, 42, 2.8, 1.8)
    with c.at(0, b):
        c.tube('kdml', [(18, 35, 3), (14, 32, 3)])
        c.ellipse('kdml', 13, 27.5, 7.6, 6.8)
        if f == 3:
            c.line('k', (8, 28), (10, 28))
            c.line('k', (14, 28), (17, 28))
        else:
            c.stamp(8, 26, 'kk\nGk\nkk\nkk')
            c.stamp(14, 26, 'kkk\nkGk\nkkk\nkkk')
        c.px('s', (7, 31), (17, 31), (18, 31))
        c.px('k', (10, 31), (11, 32), (12, 32), (13, 31))


def stage2(c, f):
    b, s, move = (0, 0, 1, 1)[f], wave(f), f in (1, 2)
    c.tube('kdm', [(39, 37, 2.2), (43, 39 + s, 1.6), (45, 38 + s, 0.6)])
    c.tube('kdm', [(37, 35, 3), (38, 42, 3)])
    c.tube('kdm', [(23, 36, 3), (24, 42, 2.8)])
    # caparazón alto con marco de madera
    c.poly('ksdm', [(16, 36), (17, 26 + b), (22, 18 + b), (29, 15 + b), (36, 19 + b), (41, 27 + b), (42, 36)], smooth=True, bevel=7)
    c.poly('kbB', [(20, 20 + b), (38, 20 + b), (39, 33 + b), (19, 33 + b)], bevel=2)
    c.poly('ksd', [(21.5, 22 + b), (36.5, 22 + b), (37.5, 31.5 + b), (20.5, 31.5 + b)], bevel=3, seam='b', outline=False)
    rod(c, 24 + b, 22, 36, (23, 26, 32), move)
    rod(c, 29 + b, 21, 37, (22, 28, 31, 35), -move)
    c.poly('ksd', [(14, 34), (43, 34), (43, 37.5), (38, 39), (18, 39)], bevel=3)
    for x in (18, 24, 30, 36):
        c.px('m', (x, 35), (x + 1, 35), (x + 1, 36))
    c.tube('kdml', [(33, 38, 3.4), (32.5, 42, 3)])
    c.ellipse('kdml', 31.5, 42.6, 3.8, 1.6)
    c.tube('kdml', [(18, 37, 3.6), (16.5, 42, 3)])
    c.ellipse('kdml', 15.5, 42.6, 3.8, 1.6)
    with c.at(0, b):
        c.tube('kdml', [(18, 33, 3.8), (13.5, 27, 3.4), (12, 21, 3.4)])
        c.line('s', (13, 30), (17, 28))
        c.line('s', (11, 26), (15, 25))
        c.poly('kdml', [(3.5, 18), (6, 12), (12, 10.5), (17, 13), (18, 18), (14, 21.5), (7, 22), (3.5, 21)], smooth=True)
        # una cuenta en la coronilla
        c.ellipse('bBgG', 13, 10, 2, 1.9)
        c.stamp(5, 15, 'kk\nGk\nkk')
        if f == 3:
            c.line('k', (11, 17), (14, 17))
        else:
            c.stamp(11, 15, 'kkk\nkGk\nkkk')
        c.px('k', (4, 20), (5, 20), (6, 20), (7, 20), (8, 20), (9, 19))


def stage3(c, f):
    b, s, move = (0, 0, 1, 1)[f], wave(f), f in (1, 2)
    c.tube('kdm', [(40, 36, 3), (44, 39 + s, 1.8), (45.5, 37 + s, 0.6)])
    c.tube('kdm', [(38, 34, 3.6), (40, 42, 3.4)])
    c.tube('kdm', [(23, 36, 3.2), (24.5, 42, 3)])
    # torre del ábaco sobre el lomo
    c.poly('ksdm', [(14, 35), (16, 27 + b), (22, 22 + b), (30, 20 + b), (38, 22 + b), (43, 28 + b), (44, 35)], smooth=True, bevel=6)
    with c.at(0, b):
        c.poly('kbB', [(20, 7), (40, 7), (42, 28), (18, 28)], bevel=2)
        c.poly('ksd', [(22, 9), (38, 9), (39.5, 26.5), (20.5, 26.5)], bevel=3, seam='b', outline=False)
        c.poly('kBgG', [(16.5, 6.5), (20, 3), (24, 4.5), (30, 1.5), (36, 4.5), (40, 3), (43.5, 6.5), (40, 8), (20, 8)], bevel=3)
        c.px('s', (30, 4), (30, 5))
        rod(c, 11, 22, 38, (23, 26, 29, 36), move)
        rod(c, 15, 22, 38, (22, 28, 31, 34), move)
        rod(c, 19, 21, 39, (22, 25, 34, 37), -move)
        rod(c, 23, 21, 39, (21, 27, 30, 33, 36), move)
    c.poly('ksd', [(12, 32), (45, 32), (45.5, 36), (40, 39), (16, 39)], bevel=3)
    for x in (18, 24, 30, 36, 41):
        c.px('g', (x, 34), (x + 1, 34), (x, 35))
    c.tube('kdml', [(34, 37, 4.4), (33.5, 42, 3.8)])
    c.ellipse('kdml', 32.5, 42.6, 4.8, 1.8)
    c.tube('kdml', [(18, 36, 4.6), (16.5, 42, 3.8)])
    c.ellipse('kdml', 15.5, 42.6, 4.8, 1.8)
    for x in (13, 16, 30, 33):
        c.px('G', (x, 43))
    with c.at(0, b):
        c.tube('kdml', [(17, 34, 4.8), (12, 28, 4), (10.5, 21, 3.8)])
        for y in (24, 27, 30):
            c.line('s', (10 + (y - 24) // 3, y), (15 + (y - 24) // 3, y - 1))
        c.poly('kdml', [(2, 18), (4, 11.5), (10, 9.5), (15.5, 12), (17, 18), (13, 21.5), (6, 22), (2.5, 21)], smooth=True)
        # cejas y barba de sabio
        c.poly('kml', [(4, 21), (11, 21), (10, 27 + s), (7.5, 31 + s), (5, 27 + s)], bevel=2)
        c.poly('kbg', [(9, 11), (9.5, 7.5), (13.5, 3), (13.5, 7), (15, 12)], bevel=2)
        c.line('l', (2, 13), (5, 14))
        c.stamp(3, 15, 'kk\nGk\nkk')
        c.line('l', (8, 13), (13, 14))
        if f == 3:
            c.line('k', (9, 17), (12, 17))
        else:
            c.stamp(9, 15, 'kkkk\nkGgk\n.kk.')
        c.px('k', (3, 20), (4, 20), (5, 20), (6, 20), (7, 20), (8, 20), (9, 19))
