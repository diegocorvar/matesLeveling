"""Búho de Papiro: plumas de pergamino, ojos ámbar; al ascender lleva un manto de páginas con runas."""

from ..engine import wave

NAME, RARITY, FLIES = 'Búho de Papiro', 'common', False
PALETTE = {
    'k': '#6b3f22', 'd': '#b9854c', 'm': '#e2bf85', 'l': '#f6e3b8', 'h': '#fffaea',
    'o': '#d0762a', 'a': '#ffbe1a', 'y': '#ffe680',
}

EYE = """
.kkkk.
kahkak
kakkak
kakkak
kyaayk
.kkkk.
"""
BLINK = """
......
kllllk
.kkkk.
"""


def eyes(c, x1, x2, y, f):
    for x in (x1, x2):
        c.stamp(x, y + (2 if f == 3 else 0), BLINK if f == 3 else EYE)


def feet(c, *xs):
    for x in xs:
        c.ellipse('koa', x, 42.6, 2.6, 1.3)
        c.px('k', (x - 1, 43), (x + 1, 43))


def stage1(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    feet(c, 19.5, 27.5)
    c.ellipse('kdmlh', 23.5, 33.5 + b * 0.5, 9.8, 8.8)
    c.poly('kdml', [(14, 31 + b), (11 - s, 37 + b), (13, 41), (17, 37)], smooth=True)
    c.poly('kdm', [(33, 31 + b), (36 + s, 37 + b), (34, 41), (30, 37)], smooth=True)
    for x, y in ((21, 38), (25, 38), (23, 40), (27, 40), (19, 40)):
        c.px('d', (x, y), (x + 1, y + 1), (x + 2, y))
    with c.at(0, b):
        c.poly('kdm', [(14, 26), (13, 18), (21, 23)])
        c.poly('kdm', [(33, 26), (34, 18), (26, 23)])
        c.ellipse('kdmlh', 23.5, 27.5, 10.4, 6.6, seam=None)
        c.ellipse('klh', 18.5, 28, 4.8, 4.8, seam='d')
        c.ellipse('klh', 28.5, 28, 4.8, 4.8, seam='d')
        eyes(c, 16, 26, 25, f)
        c.stamp(22, 29, 'kook\nkook\n.kk.')


def stage2(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # cola y alas de papel doblado
    c.poly('kdm', [(27, 36), (38, 40), (36, 43), (26, 42)])
    c.poly('kdml', [(32, 21 + b), (39, 24 + s), (44, 31 + s), (40, 31 + s), (42, 36 + s), (37, 35 + s), (37, 40), (31, 37)])
    c.line('d', (34, 25 + b), (39, 31 + s))
    c.line('d', (33, 28 + b), (37, 35 + s))
    feet(c, 19.5, 28)
    c.ellipse('kdmlh', 24, 31 + b * 0.5, 9.4, 11)
    # renglones escritos en el pecho
    for y, x1, x2 in ((31, 18, 23), (33, 19, 26), (35, 18, 22), (37, 20, 26), (39, 21, 24)):
        c.line('d', (x1, y), (x2, y))
    c.px('m', (21, 33), (23, 37))
    c.poly('kdml', [(15, 24 + b), (10, 28 - s), (7, 35 - s), (11, 34 - s), (11, 39 - s), (15, 36), (18, 30)])
    c.line('d', (14, 28 + b), (12, 34 - s))
    with c.at(0, b):
        c.poly('kdml', [(12, 18), (6, 8), (13, 9), (19, 13)])
        c.line('d', (8, 9), (14, 14))
        c.poly('kdml', [(33, 18), (39, 8), (32, 9), (26, 13)])
        c.line('d', (37, 9), (31, 14))
        c.ellipse('kdmlh', 22.5, 19, 11, 7.6)
        c.ellipse('klh', 17, 20, 5.2, 5.2, seam='d')
        c.ellipse('klh', 27, 20, 5.2, 5.2, seam='d')
        eyes(c, 14, 24, 17, f)
        c.poly('koa', [(20.5, 20), (23.5, 20), (22, 26)], bevel=2)


def wing(c, side, lift):
    """Ala abierta como una página con plumas en el borde. side: -1 izquierda, 1 derecha."""
    def at(x, y):
        return 23.5 + side * x, y
    tip = 7 + lift
    c.poly('kdml', [at(6, 20), at(12, 13 + lift * 0.5), at(21, tip), at(22, tip + 6), at(20, tip + 9), at(22, tip + 14),
                    at(18.5, tip + 16), at(19.5, tip + 21), at(15.5, tip + 21), at(15, 34 + lift * 0.5),
                    at(11, 32), at(8, 34)], bevel=3)
    for (x1, y1), (x2, y2) in (((20, tip + 9), (17, tip + 11)), ((19, tip + 16), (16, tip + 17)), ((15, tip + 21), (13, tip + 19))):
        c.line('d', at(x1, y1), at(x2, y2))
    # una runa por pluma
    for x, y, rune in ((18, tip + 4, 'o.o\nooo\n.o.'), (15.5, tip + 11, 'ooo\n.o.\nooo'), (13, tip + 18, '.o.\nooo\no.o')):
        gx, gy = at(x, y)
        c.stamp(round(gx) - 1, gy - 1, rune)


def stage3(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f, amount=1.4)
    # cola en abanico
    c.poly('kdm', [(17, 35), (13, 42), (17, 41), (19, 43), (23.5, 41), (28, 43), (30, 41), (34, 42), (30, 35)])
    wing(c, -1, s)
    wing(c, 1, s)
    feet(c, 19, 28)
    c.ellipse('kdmlh', 23.5, 30, 8, 11)
    # manto escrito
    for y, x in ((29, 3), (32, 4), (35, 4), (38, 2)):
        c.line('d', (24 - x, y), (22, y))
        c.line('d', (25, y), (23 + x, y))
    c.px('o', (23, 30), (24, 30), (23, 33), (24, 33), (23, 36), (24, 36))
    with c.at(0, b):
        # cresta de papel y cuernos de pluma
        c.poly('kdml', [(13, 15), (7, 2.5), (14, 4), (20, 9)])
        c.poly('kdml', [(34, 15), (40, 2.5), (33, 4), (27, 9)])
        c.line('o', (9, 4), (15, 10))
        c.line('o', (38, 4), (32, 10))
        c.ellipse('kdmlh', 23.5, 15, 10.6, 7.6)
        c.poly('koa', [(23.5, 3), (26.5, 8), (23.5, 12), (20.5, 8)], bevel=2)
        c.px('y', (23, 6), (23, 7))
        c.ellipse('klh', 18, 16.5, 5.2, 5, seam='d')
        c.ellipse('klh', 29, 16.5, 5.2, 5, seam='d')
        eyes(c, 15, 26, 14, f)
        c.poly('koa', [(22, 17), (25, 17), (23.5, 23)], bevel=2)
