"""Murciélago Astral: marfil y lavanda; en las alas lleva el cielo y al pecho un orbe coral."""

from ..engine import wave

NAME, RARITY, FLIES = 'Murciélago Astral', 'rare', True
PALETTE = {
    'k': '#4d3c8c', 'd': '#9a86d0', 'm': '#cfc0f0', 'l': '#f4ecfa', 'h': '#fffbe9',
    'n': '#5a4bc0', 'N': '#7f70ea', 'y': '#ffe08a', 'c': '#ff7a6b',
}


def wing(c, side, bones, ramp='knN', stars=(), x0=23.5):
    """Ala de membrana: hombro, codo, y las puntas de los dedos con el borde festoneado."""
    def at(p):
        return x0 + side * p[0], p[1]
    shoulder, wrist, *tips, hip = bones
    outline = [shoulder, wrist, tips[0]]
    for a, b in zip(tips, tips[1:] + [hip]):
        mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
        outline += [(mx + (wrist[0] - mx) * 0.28, my + (wrist[1] - my) * 0.28), b]
    skin = c.poly(ramp, [at(p) for p in outline], bevel=2)
    for tip in tips[1:]:
        c.line('k', at(wrist), at(tip), within=skin)
    c.line('m', at(shoulder), at(wrist), at(tips[0]))
    c.px('h', at(wrist))
    for p in stars:
        c.px('y', at(p))


def stage1(c, f):
    lift = (0, -4, -1, 4)[f]
    b = (0, 1, 1, 0)[f]
    for side in (-1, 1):
        wing(c, side, [(6, 29 + b), (11, 24 + lift), (17, 26 + lift * 1.5), (15, 33 + lift), (11, 35 + lift * 0.5), (5, 34 + b)],
             stars=((13, 28 + lift),))
    with c.at(0, b):
        for x, side in ((19, -1), (28, 1)):
            c.tube('kd', [(x, 37, 1), (x, 39, 1)], curve=False)
            c.poly('kdml', [(x + side * -2.5, 24), (x + side * 1, 17), (x + side * 5.5, 15.5), (x + side * 5, 21), (x + side * 3, 26)], smooth=True)
            c.poly('kNc', [(x + side * 0, 23), (x + side * 2.4, 17.5), (x + side * 4, 17.5), (x + side * 3.4, 22)], seam=None, outline=False)
        c.ellipse('kdmlh', 23.5, 30, 8.8, 8.2)
        for x, y in ((19, 36), (23, 37), (27, 36), (21, 35), (25, 35)):
            c.px('l', (x, y), (x + 1, y))
        for x in (17, 27):
            if f == 3:
                c.line('k', (x, 30), (x + 2, 30))
            else:
                c.stamp(x, 28, 'kkk\nkhk\nkkk\nkNk')
        c.px('c', (15, 32), (16, 32), (31, 32), (32, 32))
        c.px('k', (23, 31), (24, 31), (22, 32), (25, 32), (23, 33), (24, 33))
        c.px('h', (22, 33), (25, 33))


def stage2(c, f):
    lift = (0, -5, -1, 5)[f]
    b = (0, 1, 1, 0)[f]
    for side in (-1, 1):
        wing(c, side, [(6, 23 + b), (12, 13 + lift), (21, 15 + lift * 1.4), (21, 25 + lift * 1.2), (16, 31 + lift * 0.7), (10, 33 + lift * 0.3), (5, 31 + b)],
             stars=((15, 18 + lift), (18, 22 + lift), (13, 25 + lift * 0.7)))
    with c.at(0, b):
        # cola con orbe
        c.tube('kdm', [(24, 34, 1.6), (26, 37, 1.2), (24, 39, 1)])
        c.ellipse('kc', 23.5, 39.4, 1.6, 1.5)
        for x in (20, 27):
            c.tube('kdm', [(x, 33, 1.6), (x, 37, 1.2)])
        c.ellipse('kdml', 23.5, 29, 6, 7.4)
        # pecho de felpa con el orbe
        c.poly('klh', [(18, 23), (29, 23), (29, 27), (26, 27), (23.5, 31), (21, 27), (18, 27)], bevel=2, seam=None, outline=False)
        c.ellipse('kc', 23.5, 28, 2, 2)
        c.px('h', (23, 27))
        for x, side in ((19, -1), (28, 1)):
            c.poly('kdml', [(x + side * -3, 14), (x + side * 0, 7), (x + side * 5, 5), (x + side * 5.5, 11.5), (x + side * 3, 17)], smooth=True)
            c.poly('kNc', [(x + side * 0, 13), (x + side * 1.5, 8.5), (x + side * 3.8, 8), (x + side * 3.6, 12)], seam=None, outline=False)
        c.ellipse('kdmlh', 23.5, 18.5, 8, 6.4)
        for x in (18, 26):
            if f == 3:
                c.line('k', (x, 18), (x + 2, 18))
            else:
                c.stamp(x, 16, 'kkk\nkhk\nkkk\nkNk')
        c.px('k', (23, 19), (24, 19), (21, 21), (22, 22), (23, 22), (24, 22), (25, 22), (26, 21))
        c.px('h', (22, 23), (25, 23))


def stage3(c, f):
    lift = (0, -4, -1, 4)[f]
    b, s = (0, 1, 1, 0)[f], wave(f)
    for side in (-1, 1):
        wing(c, side, [(6, 22 + b), (10, 9 + lift), (18, 4 + lift), (22.4, 14 + lift), (22.4, 25 + lift), (19, 34 + lift * 0.6),
                       (12, 38 + lift * 0.3), (5, 33 + b)],
             stars=((14, 10 + lift), (18, 14 + lift), (19, 22 + lift), (15, 18 + lift), (15, 28 + lift * 0.6), (10, 27 + lift * 0.3), (11, 33 + lift * 0.3)))
        # constelación
        def at(x, y, side=side):
            return 23.5 + side * x, y
        c.px('h', at(18, 14 + lift), at(15, 28 + lift * 0.6))
        c.px('y', at(17, 14 + lift), at(19, 14 + lift), at(18, 13 + lift), at(18, 15 + lift))
        # garras de coral
        c.px('c', at(10, 8 + lift), at(10, 7 + lift))
    with c.at(0, b):
        for side in (-1, 1):
            c.tube('kdm', [(23.5 + side * 3, 35, 1.8), (23.5 + side * 4.5, 39, 1.2)])
            c.px('c', (23.5 + side * 5, 40.5), (23.5 + side * 3, 40.5))
        # cola que cuelga con tres orbes
        c.tube('kdm', [(23.5, 36, 1.8), (23.5 + s, 41, 1)])
        c.ellipse('kc', 23.5 + s, 42.4, 1.7, 1.6)
        c.ellipse('kdml', 23.5, 30, 6.4, 8)
        c.poly('klh', [(16, 21), (31, 21), (31.5, 26), (28, 25.5), (27, 29), (23.5, 33), (20, 29), (19, 25.5), (15.5, 26)], bevel=2, seam='d', outline=False)
        c.ellipse('kNc', 23.5, 27.5, 3, 3)
        c.px('h', (22, 26), (23, 26), (22, 27))
        for x, side in ((19, -1), (28, 1)):
            c.poly('kdml', [(x + side * -3.5, 13), (x + side * -2, 6), (x + side * 2.4, 1.5), (x + side * 5, 8), (x + side * 3, 16)], smooth=True)
            c.poly('kNc', [(x + side * -1, 12), (x + side * 0, 7.5), (x + side * 2.2, 5), (x + side * 2.6, 11)], seam=None, outline=False)
        c.ellipse('kdmlh', 23.5, 16.5, 8.4, 6.4)
        # luna en la frente
        c.stamp(21, 10, '.y..y.\n.yyyy.\n..yy..')
        for x, flip in ((17, False), (26, True)):
            if f == 3:
                c.line('k', (x, 17), (x + 3, 17))
            else:
                c.stamp(x, 15, 'kk..\nkykk\nkcyk\n.kk.', flip)
        c.px('k', (23, 18), (24, 18), (20, 20), (21, 20), (22, 21), (23, 21), (24, 21), (25, 21), (26, 20), (27, 20))
        c.px('h', (21, 21), (21, 22), (26, 21), (26, 22))
