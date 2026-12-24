"""Tigre de Cuarzo: blanco hielo con franjas de amatista; los cristales le brotan de los hombros."""

from ..engine import wave

NAME, RARITY, FLIES = 'Tigre de Cuarzo', 'rare', False
PALETTE = {
    'k': '#3f4f90', 'd': '#8fb2dd', 'm': '#cde6f6', 'l': '#f6fdff',
    's': '#8b5cd6', 'S': '#c4a0ff', 'c': '#3fc4e4', 'C': '#b0f3ff', 'r': '#ffa9b8',
}


def crystal(c, x, y, height, lean=0, w=2.2, ramp='kcC'):
    """Prisma de cuarzo: dos caras y una arista de luz."""
    tip = (x + lean, y - height)
    c.poly(ramp, [(x - w, y), (x - w + lean * 0.7, y - height * 0.66), tip, (x + w + lean * 0.7, y - height * 0.6), (x + w, y)], bevel=2)
    c.line('l', (x - w * 0.2 + lean * 0.2, y - 2), (x - w * 0.2 + lean * 0.7, y - height * 0.7))


def stage1(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    c.tube('kdml', [(30, 41, 1.8), (37, 41, 1.9), (40, 36 + s, 1.8), (38, 32 + s, 1.6)])
    for p in ((35, 40), (35, 41), (35, 42), (39, 37 + s), (40, 37 + s), (41, 37 + s)):
        c.px('s', p)
    c.ellipse('kdml', 24.5, 38, 7, 5.4)
    c.line('s', (29, 34), (28, 37))
    c.line('s', (31, 37), (29, 39))
    for x in (20, 26):
        c.ellipse('kdml', x, 41.6, 2.8, 2)
        c.px('s', (x - 1, 43), (x + 1, 43))
    with c.at(0, b):
        for x in (14, 31):
            c.ellipse('kdml', x, 22, 3.4, 3.2)
            c.px('r', (x - 0.4, 22), (x + 0.6, 22), (x - 0.4, 23), (x + 0.6, 23))
        c.ellipse('kdml', 22.5, 28, 10.6, 7.6)
        # franjas
        c.line('s', (22, 21), (22, 24))
        c.line('s', (18, 21), (19, 23))
        c.line('s', (26, 21), (25, 23))
        c.line('s', (12, 28), (14, 28))
        c.line('s', (13, 31), (15, 30))
        c.line('s', (32, 28), (30, 28))
        c.line('s', (31, 31), (29, 30))
        for x in (16, 26):
            if f == 3:
                c.line('k', (x, 28), (x + 2, 28))
            else:
                c.stamp(x, 26, 'kkk\nklk\nkck\nkkk')
        c.stamp(20, 29, '.rrr.\n..r..\nk.k.k\n..k..')
        crystal(c, 22, 21.5, 4.5, 0, 1.6)


def stage2(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # cola en alto
    c.tube('kdml', [(36, 29, 2), (41, 26, 2), (43, 19 + s, 1.9), (40, 14 + s, 1.7)])
    for x, y in ((40, 26), (42, 21 + s), (41, 15 + s)):
        c.line('s', (x - 1, y), (x + 1, y + (1 if y > 24 else 0)))
    # patas del fondo
    c.tube('kdm', [(22, 32, 2.8), (24, 37, 1.9), (24, 42, 2)])
    c.tube('kdm', [(33, 32, 3), (37, 37, 2), (37.5, 42, 2)])
    for x in (23, 36.5):
        c.ellipse('kdm', x, 42.6, 2.6, 1.4)
    c.tube('kdml', [(16, 27 + b, 6), (25, 29, 5.6), (33, 29, 5.6)])
    c.ellipse('kdml', 33.5, 32, 5, 5, seam='d')
    for x, y in ((21, 23), (25, 23), (29, 23)):
        c.line('s', (x, y + 0.5), (x - 1, y + 4), (x, y + 6))
    c.line('s', (36, 29), (33, 31))
    c.line('s', (38, 32), (34, 34))
    c.tube('kdml', [(16, 32, 3.4), (15, 37, 2.2), (14, 42, 2.2)], seam='d')
    c.tube('kdml', [(33, 35, 3.2), (32, 39, 2), (30.5, 42, 2)], seam='d')
    for x in (12.5, 29.5):
        c.ellipse('kdml', x, 42.4, 3.2, 1.6)
        c.px('s', (x - 1.5, 43), (x + 0.5, 43))
    c.line('s', (16, 36), (18, 35))
    c.line('s', (15, 39), (17, 38))
    # cristales en el hombro
    crystal(c, 25, 23 + b, 9, 3, 1.8, 'ksS')
    crystal(c, 20.5, 24 + b, 13, 1, 2.3)
    with c.at(0, b):
        for x, side in ((6.5, -1), (18.5, 1)):
            c.poly('kdml', [(x - 3, 17), (x + side * 1.5 - 1.5, 10.5), (x + side * 1.5 + 1.5, 10.5), (x + 3, 17)], smooth=True)
            c.px('r', (x, 14), (x, 15))
        head = c.ellipse('kdml', 12, 20.5, 9, 7)
        c.poly('kml', [(4, 21), (12, 20), (19, 23), (16, 28), (9, 28.5), (4, 26)], smooth=True, within=head)
        for a, z in (((11, 14), (11, 17)), ((8, 14), (9, 16)), ((14, 14), (13, 16)), ((20, 20), (18, 20)), ((20, 23), (17, 22)), ((3, 20), (4, 20))):
            c.line('s', a, z)
        if f == 3:
            c.line('k', (5, 20), (7, 20))
            c.line('k', (13, 20), (16, 20))
        else:
            c.stamp(5, 18, 'k..\nkkk\nckk')
            c.stamp(13, 18, '...k\nkkkk\nkkck')
        c.stamp(8, 22, 'rrr\n.r.')
        c.px('k', (9, 24), (8, 25), (7, 25), (10, 25), (11, 25), (12, 25), (13, 24), (6, 24))
        c.px('l', (7, 26), (12, 26))
        c.px('d', (7, 27), (12, 27))


def stage3(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # cola rematada en cristal
    c.tube('kdml', [(35, 37, 2.6), (42, 38, 2.4), (44, 31 + s, 2), (42, 26 + s, 1.6)])
    c.line('s', (39, 36), (40, 39))
    c.line('s', (42, 33 + s), (45, 34 + s))
    crystal(c, 42, 25.5 + s, 8, 0, 1.7, 'ksS')
    # sentado y erguido: ancas, lomo y pecho
    c.ellipse('kdml', 30, 36, 8, 7.4)
    c.tube('kdml', [(20, 24 + b, 7), (22, 30, 8), (27, 35, 7)], seam=None)
    c.tube('kdml', [(31, 39, 3.8), (31, 42, 2.6)], seam='d')
    c.ellipse('kdml', 29.5, 42.4, 4.6, 1.8)
    for a, z in (((33, 30), (29, 32)), ((36, 33), (31, 35)), ((37, 37), (33, 38)), ((29, 25), (26, 28)), ((31, 28), (27, 30))):
        c.line('s', a, z)
    # cristales en los hombros y el lomo
    crystal(c, 35, 29 + b, 10, 4, 1.9, 'ksS')
    crystal(c, 31, 27 + b, 16, 4, 2.4)
    crystal(c, 26, 23 + b, 18, 2, 2.4, 'ksS')
    for x in (23.5, 15):
        c.tube('kdml', [(x + 0.5, 30, 4), (x, 37, 2.8), (x - 0.5, 42, 2.8)], seam='d')
        c.ellipse('kdml', x - 1.5, 42.4, 4, 1.8)
        c.px('s', (x - 3.5, 43), (x - 1.5, 43), (x + 0.5, 43))
        c.line('s', (x + 0.5, 34), (x + 2.5, 33))
        c.line('s', (x, 37), (x + 2, 36))
    # melena de hielo
    c.poly('kml', [(5, 20 + b), (24, 19 + b), (24, 25 + b), (21, 25 + b), (20, 30 + b), (17, 28 + b), (14.5, 34 + b), (12, 28 + b), (9, 29 + b), (8.5, 25 + b), (5, 25 + b)], bevel=2)
    with c.at(0, b):
        for x, side in ((6, -1), (21, 1)):
            c.poly('kdml', [(x - 3.5, 12), (x + side * 2 - 2, 4), (x + side * 2 + 1.5, 4), (x + 3.5, 12)], smooth=True)
            c.px('r', (x, 8), (x, 9), (x + side, 8))
        head = c.ellipse('kdml', 13, 15.5, 11, 8.4)
        c.poly('kml', [(3, 17), (13, 15), (22, 18), (19, 24.5), (10, 25), (4, 22)], smooth=True, within=head)
        for a, z in (((13, 7), (13, 10)), ((10, 8), (11, 11)), ((16, 8), (15, 11)), ((23, 14), (20, 15)), ((23, 18), (19, 18)), ((22, 21), (19, 20)), ((3, 15), (4, 15)), ((3, 18), (4, 18))):
            c.line('s', a, z)
        if f == 3:
            c.line('k', (5, 15), (8, 15))
            c.line('k', (15, 15), (18, 15))
        else:
            c.stamp(5, 13, 'k...\nkkkk\nklck')
            c.stamp(15, 13, '...k\nkkkk\nklck')
        c.stamp(10, 17, 'rrr\n.r.')
        c.px('k', (11, 19), (10, 20), (9, 20), (8, 20), (7, 20), (12, 20), (13, 20), (14, 20), (15, 20), (6, 19), (16, 19))
        # colmillos de sable
        for x in (7, 14):
            c.stamp(x, 21, 'll\nll\n.l' if x < 10 else 'll\nll\nl.')
            c.line('d', (x + (2 if x < 10 else -1), 21), (x + (2 if x < 10 else -1), 22))
        crystal(c, 13, 8, 5.5, 0, 1.5)
