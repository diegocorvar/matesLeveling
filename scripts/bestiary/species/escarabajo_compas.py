"""Escarabajo Compás: metal turquesa y bronce; el cuerno es un compás que se abre y traza."""

from ..engine import polar, wave

NAME, RARITY, FLIES = 'Escarabajo Compás', 'common', False
PALETTE = {
    'k': '#175a66', 'd': '#1f8f96', 'm': '#36c4b6', 'l': '#9cf2d8', 'h': '#effff4',
    'n': '#7a4420', 'b': '#b87333', 'B': '#eab05c', 'e': '#ffe08a',
}


def compass(c, base, hinge, left, right, size, r=1.1):
    """Cuerno: un mango desde la frente, la bisagra y dos brazos finos con punta de metal."""
    c.tube('nbB', [(*base, r + 0.7), (*hinge, r + 0.2)], curve=False)
    for angle in (right, left):
        c.tube('nbB', [(*hinge, r), (*polar(*hinge, size * 0.6, angle), r), (*polar(*hinge, size, angle), 0.4)], curve=False)
        c.px('h', polar(*hinge, size, angle), polar(*hinge, size - 1, angle))
    c.ellipse('nBe', *hinge, r + 0.9, r + 0.9)


def leg(c, *points, r=1.1):
    """Pata de insecto: tramos rectos y pie en punta."""
    c.tube('nbB', [(x, y, r) for x, y in points], curve=False)


def stage1(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    for x in (33, 27, 21):
        leg(c, (x - 1, 38), (x + 2, 40), (x + (3 if x > 25 else 0), 43))
    # élitros
    shell = c.ellipse('kdmlh', 27.5, 34 + b * 0.5, 10.4, 7.8)
    c.line('k', (18, 32 + b), (24, 30 + b), (31, 30 + b), (37, 33 + b), within=shell)
    for x, y in ((25, 34), (31, 35), (27, 38), (29, 28)):
        c.px('B', (x, y + b), (x + 1, y + b), (x, y + 1 + b), (x + 1, y + 1 + b))
    with c.at(0, b):
        compass(c, (13.5, 31), (12.5, 25.5), 128 + s * 6, 58 - s * 6, 7.5, 0.9)
        c.ellipse('kdml', 14.5, 35.5, 6.6, 6)
        for x in (10, 16):
            if f == 3:
                c.line('k', (x, 36), (x + 2, 36))
            else:
                c.stamp(x, 34, 'kkk\nkhk\nkkk\nkkk')
        c.px('e', (9, 38), (19, 38))
        # mandíbulas
        c.px('n', (12, 40), (15, 40), (11, 41), (16, 41))


def stage2(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # erguido, de tres cuartos; élitros a la espalda, terminados en punta
    leg(c, (28, 35), (34, 37), (33, 43), r=1.4)
    c.line('n', (35, 36), (37, 35))
    c.poly('kdmlh', [(22, 24 + b), (28, 21 + b), (34, 24 + b), (39, 32), (41, 41), (34, 38), (27, 34)], smooth=True, bevel=5)
    c.line('k', (28, 23 + b), (33, 29), (39, 39))
    for x, y in ((30, 32), (35, 29)):
        c.px('B', (x, y), (x + 1, y), (x, y + 1), (x + 1, y + 1))
    # vientre de bronce por anillos
    c.poly('nbBe', [(18, 27), (27, 27), (28, 33), (25, 38), (21, 39), (18, 34)], smooth=True)
    for y in (31, 34, 37):
        c.line('n', (18 + (y - 31) // 3, y), (26 - (y - 31) // 3, y))
    leg(c, (22, 37), (17, 38), (18, 43), r=1.5)
    c.line('n', (16, 37), (14, 36))
    for x in (17, 32):
        c.line('n', (x - 3, 43), (x, 43))
    # brazos con garra
    c.tube('kdml', [(26, 28 + b, 1.8), (29, 32 + b, 1.4), (23, 34 + b + s, 1.2)], curve=False)
    c.px('h', (21, 34 + b + s), (22, 35 + b + s))
    c.tube('kdml', [(17, 28 + b, 1.7), (12, 32 + b, 1.4), (9, 28 + b - s, 1.1)], curve=False)
    c.px('h', (8, 26 + b - s), (10, 26 + b - s))
    with c.at(0, b):
        compass(c, (17, 20), (14.5, 15.5), 132 + s * 5, 52 - s * 5, 8.8, 1.1)
        c.poly('kdmlh', [(10, 21), (14, 17.5), (21, 17.5), (26, 21), (26, 26), (20, 29), (13, 28.5), (10, 26)], smooth=True)
        if f == 3:
            c.line('k', (11, 24), (13, 24))
            c.line('k', (18, 24), (22, 24))
        else:
            c.stamp(11, 21, 'kk.\nkek\nkek\n.kk')
            c.stamp(18, 21, '..kk\nkkek\nkeek\n.kk.')
        c.px('n', (13, 27), (17, 27), (12, 28), (12, 29), (18, 28), (18, 29))
        # antenas
        c.line('B', (23, 18), (27, 15), (29, 16))


def stage3(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # alas de gasa y élitros abiertos como dos escudos
    for side in (-1, 1):
        def at(x, y, side=side):
            return 23.5 + side * x, y
        c.poly('klh', [at(4, 25), at(13, 27 + s), at(20, 32 + s), at(21, 36 + s), at(15, 37), at(6, 32)], smooth=True)
        c.line('m', at(7, 27), at(19, 34 + s))
        c.line('m', at(7, 30), at(14, 35))
        c.poly('kdmlh', [at(3, 25 + b), at(4, 19 + b), at(11, 13.5 - s), at(19, 11 - s), at(22, 12.5 - s), at(20, 20 - s), at(14, 26),
                         at(7, 28 + b)], smooth=True, bevel=5)
        c.line('k', at(7, 24), at(20, 14 - s))
        for x, y in ((12, 17), (15, 21)):
            gx, gy = at(x, y - s * 0.5)
            c.px('B', (gx, gy), (gx + 1, gy), (gx, gy + 1), (gx + 1, gy + 1))
        # patas de en medio y de atrás, con espolón
        leg(c, at(4, 35), at(10, 36), at(9, 43), r=1.8)
        c.line('B', at(11, 35), at(13, 34))
        c.line('n', at(9, 43), at(12, 43))
        c.tube('kdml', [(*at(6, 28 + b), 2.4), (*at(12, 31 + b), 1.8), (*at(14, 27 + b + side * s), 1.4)], curve=False)
        c.px('h', at(13, 24 + b + side * s), at(15, 25 + b + side * s), at(13, 25 + b + side * s))
    # vientre y peto
    c.poly('nbBe', [(17, 26), (30, 26), (31, 33), (27, 40), (23.5, 42), (20, 40), (16, 33)], smooth=True)
    for y, w in ((33, 6), (36, 5), (39, 3)):
        c.line('n', (24 - w, y), (23 + w, y))
    c.poly('kdmlh', [(15, 25 + b), (32, 25 + b), (29, 30 + b), (23.5, 32.5 + b), (18, 30 + b)], bevel=2)
    c.stamp(22, 27 + b, '.nn.\nneen\nneen\n.nn.')
    with c.at(0, b):
        # el compás abierto y el arco que va trazando
        a = 50 + s * 3
        for t in range(int(a) + 8, int(180 - a), 9):
            c.px('e', polar(23.5, 13, 11.5, t))
        compass(c, (23.5, 19), (23.5, 12.5), 180 - a, a, 14.5, 1.3)
        c.poly('kdmlh', [(16, 20), (20, 16.5), (27, 16.5), (31, 20), (30, 25), (26, 27.5), (21, 27.5), (17, 25)], smooth=True)
        for x, flip in ((17, False), (26, True)):
            if f == 3:
                c.line('k', (x, 22), (x + 3, 22))
            else:
                c.stamp(x, 20, 'kk..\nkekk\nkeek\n.kkk', flip)
        c.line('k', (23, 21), (23, 25))
        c.px('B', (21, 27), (20, 28), (21, 29), (26, 27), (27, 28), (26, 29))
