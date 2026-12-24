"""Ajolote de Tinta: rosa coral con branquias de tinta violeta que crecen hasta ser una corona astral."""

from ..engine import polar, wave

NAME, RARITY, FLIES = 'Ajolote de Tinta', 'common', False
PALETTE = {
    'k': '#7a2456', 'd': '#d65a80', 'm': '#f78f9d', 'l': '#ffbcb5', 'h': '#ffe6d8',
    'v': '#6d3fb0', 'u': '#a873ee', 'w': '#fffaf2',
}

EYE = """
kwk
kkk
kkk
"""


def gill(c, x, y, angle, size, sway, tips='u'):
    """Branquia: un tallo curvo con plumas a los dos lados."""
    side = 1 if -90 < angle < 90 else -1
    mid = polar(x, y, size * 0.55, angle)
    tip = polar(x, y, size, angle + side * (12 + sway * 7))
    c.tube('kvu', [(x, y, 2.1), (*mid, 1.9), (*tip, 1.0)])
    if size > 6:
        for t in range(1, int(size // 2.4)):
            px, py = polar(x, y, 1.5 + t * 2.4, angle + side * t * (12 + sway * 7) / (size / 2.4))
            for turn in (-90, 90):
                c.px(tips, polar(px, py, 2.6, angle + turn * 0.75))
    c.px('w' if size > 9 else 'l', tip)


def stage1(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    c.poly('kvu', [(29, 37), (35, 33 + s), (40, 28 + s), (41, 34 + s), (37, 41), (30, 42)], smooth=True)
    c.tube('kdml', [(27, 39.5, 3), (34, 38.5, 2.3), (38.5, 32.5 + s, 1)])
    c.ellipse('kdml', 23.5, 38.5, 6.5, 4.6)
    c.ellipse('kdm', 19, 41.6, 2.2, 1.9)
    c.ellipse('kdm', 28, 41.6, 2.2, 1.9)
    with c.at(0, b):
        for x, side in ((14, -1), (33, 1)):
            for i, angle in enumerate((52, 12, -28)):
                a = angle + s * 5
                gill(c, x + side * (0.5 if i == 1 else 0), 24.5 + i * 3.4, a if side > 0 else 180 - a, 5.6, s)
        c.ellipse('kdmlh', 23.5, 28, 10.6, 7.2)
        c.px('v', (22, 22), (25, 22), (23, 23), (24, 24))
        if f == 3:
            c.line('k', (16, 29), (18, 29))
            c.line('k', (29, 29), (31, 29))
        else:
            c.stamp(16, 27, EYE)
            c.stamp(29, 27, EYE)
        c.px('d', (15, 31), (16, 31), (31, 31), (32, 31))
        c.px('k', (21, 30), (22, 31), (23, 31), (24, 31), (25, 31), (26, 30))


def stage2(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # cola con aleta de tinta
    c.poly('kvu', [(29, 33), (34, 31), (38, 24 + s), (42, 17 + s), (45, 24 + s), (45, 33), (40, 41), (31, 43)], smooth=True)
    c.tube('kdml', [(27, 39, 4.6), (35, 38.5, 3.4), (40.5, 32, 2.2), (42, 23 + s, 0.9)])
    c.tube('kdm', [(29, 38, 3), (31.5, 42, 2)])
    c.ellipse('kdm', 30.5, 42, 3.4, 1.8)
    c.tube('kdml', [(22, 27 + b, 5), (23.5, 33, 6.4), (24.5, 38, 6)])
    c.ellipse('klh', 20.5, 35, 4.2, 6.2, seam=None, outline=False)
    c.tube('kdm', [(20, 38, 2.8), (19.5, 42, 2)])
    c.ellipse('kdm', 18, 42, 3.2, 1.8)
    c.px('v', (28, 31), (29, 31), (28, 32), (30, 35), (27, 28), (30, 36), (29, 36))
    with c.at(0, b):
        c.tube('kdml', [(25.5, 29, 2), (24, 33 + s, 1.8), (20.5, 34 + s, 1.7)])
        c.tube('kdm', [(16.5, 29, 1.8), (13, 32, 1.6), (11, 30 + s, 1.5)])
        for x, y, a, n in ((27.5, 15.5, 60, 7.5), (29, 18.5, 30, 10.5), (28.5, 22, -4, 8.5)):
            gill(c, x, y, a + s * 5, n, s)
        for x, y, a, n in ((12.5, 15.5, 120, 6.5), (10.5, 19, 158, 7.5), (11, 23, 196, 5.6)):
            gill(c, x, y, a - s * 5, n, s)
        c.ellipse('kdmlh', 19.5, 19.5, 10.4, 7.6)
        c.px('v', (19, 13), (22, 13), (20, 14), (21, 14), (20, 15), (18, 12), (23, 12))
        if f == 3:
            c.line('k', (12, 20), (14, 20))
            c.line('k', (23, 20), (25, 20))
        else:
            c.stamp(12, 18, EYE)
            c.stamp(23, 18, EYE)
        c.px('d', (10, 22), (11, 22), (26, 22), (27, 22))
        c.px('k', (15, 22), (16, 23), (17, 23), (18, 23), (19, 23), (20, 23), (21, 22))


def stage3(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # cola larga en espiral
    c.poly('kvu', [(26, 38), (34, 34), (37, 28), (38, 20 + s), (44, 15 + s), (46, 24 + s), (45, 35), (40, 42), (30, 43)], smooth=True)
    c.tube('kdml', [(24, 38, 5), (33, 39, 4.2), (40, 34, 3.2), (42, 26 + s, 2.2), (42, 19 + s, 0.8)])
    c.line('v', (36, 38), (39, 41))
    c.line('v', (41, 31), (45, 32))
    # patas
    for x in (15.5, 28):
        c.tube('kdml', [(x + (1.5 if x < 20 else -1), 37, 3.4), (x, 41, 2.4)])
        c.ellipse('kdml', x - 1, 42, 3.6, 1.8)
    # corona de branquias
    with c.at(0, b):
        for x, side in ((14, -1), (30, 1)):
            for y, a, n in ((14, 66, 12.5), (17, 32, 12.5), (21, -2, 10.5)):
                a += s * 5
                gill(c, x, y, a if side > 0 else 180 - a, n, s)
    c.tube('kdml', [(22, 25 + b, 5.4), (22.5, 32, 7.4), (22, 37.5, 7)])
    c.ellipse('klh', 21.5, 34, 4.6, 7, seam=None, outline=False)
    c.line('d', (19, 36), (24, 36))
    c.line('d', (19, 39), (24, 39))
    with c.at(0, b):
        # brazos con la gota de tinta
        c.tube('kdml', [(15.5, 27, 2.2), (13, 31, 2), (17, 33, 1.8)])
        c.tube('kdml', [(28.5, 27, 2.2), (31, 31, 2), (26.5, 33, 1.8)])
        c.poly('kvu', [(22, 26.5), (25, 31), (25, 34), (22, 36), (19, 34), (19, 31)], smooth=True)
        c.px('w', (21, 31), (21, 32))
        c.ellipse('kdmlh', 22, 18.5, 10.4, 7.2)
        # marca de tinta en la frente
        c.px('v', (22, 12), (21, 13), (22, 13), (23, 13), (20, 14), (22, 14), (24, 14), (22, 15), (22, 16))
        for x in (14, 27):
            if f == 3:
                c.line('k', (x, 19), (x + 3, 19))
            else:
                c.stamp(x, 17, 'kkkk\nkwkk\nkkkk\n.kk.')
        c.px('d', (12, 21), (13, 21), (31, 21), (32, 21))
        c.px('k', (17, 21), (18, 22), (19, 22), (20, 23), (21, 23), (22, 23), (23, 23), (24, 23), (25, 22), (26, 22), (27, 21))
    c.spark('u', 22, 3 + (f % 2), 1, 'w')
    c.px('w' if f % 2 else 'u', (6, 34), (38, 9))
