"""Zorro de Grafito: gris azulado con la punta de la cola clara; al crecer, sus colas arden en luz."""

from ..engine import spline, wave

NAME, RARITY, FLIES = 'Zorro de Grafito', 'common', False
PALETTE = {
    'k': '#34436b', 'd': '#566a90', 'm': '#8297b8', 'l': '#b9c8dc', 'h': '#f2f7fb',
    'a': '#ffb347', 'c': '#5cc8f2', 'e': '#c4f3ff',
}


def tail(c, points, tip, ramp='kdml', glow='keh'):
    """Cola ancha que termina en punta clara. tip: fracción donde empieza la punta."""
    path = spline(points, 10)
    cut = int(len(path) * tip)
    c.tube(ramp, points)
    c.tube(glow, [tuple(p) for p in path[cut::4]] + [tuple(path[-1])], seam=None)


def stage1(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    tail(c, [(29, 41, 2.4), (36, 40.5, 3.4), (40.5, 35 + s, 3.6), (39.5, 28 + s, 0.8)], 0.6, glow='klh')
    c.ellipse('kdml', 24.5, 38.5, 6.4, 5.2)
    c.tube('kdm', [(20, 37, 2), (19.5, 42, 1.7)])
    c.tube('kdm', [(25, 37, 2), (25, 42, 1.7)])
    c.ellipse('klh', 22, 35.5 + b, 3.6, 3.4, seam=None)
    with c.at(0, b):
        c.poly('kdml', [(12, 27), (11, 18.5), (15, 19.5), (20, 24)])
        c.poly('ka', [(13.5, 25), (13, 20.5), (17, 24)], seam=None, outline=False)
        c.poly('kdml', [(24, 24), (30, 18.5), (33, 19.5), (32, 28)])
        c.poly('ka', [(27, 24), (31, 20.5), (30.5, 26)], seam=None, outline=False)
        head = c.poly('kdml', [(11, 27), (16, 23), (22, 22.5), (28, 23), (33, 28), (34, 32), (29, 34), (21, 37), (13, 34), (9, 32)], smooth=True)
        c.poly('klh', [(8, 31), (13, 31), (18, 33), (19, 31), (21, 33), (27, 32), (35, 31), (30, 38), (12, 38)], within=head)
        for x in (13, 26):
            if f == 3:
                c.line('k', (x, 30), (x + 2, 30))
            else:
                c.stamp(x, 28, 'kk.\nkhk\nkkk' if x < 20 else '.kk\nkhk\nkkk')
        c.stamp(19, 32, 'kkk\n.k.')
        c.px('a', (20, 25), (21, 25), (20, 26), (21, 26))


def stage2(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    tail(c, [(33, 30, 2), (38.5, 30, 3.4), (42.5, 24 + s, 3.2), (42, 16 + s, 0.8)], 0.5)
    tail(c, [(32, 28, 2.2), (36, 23, 3.6), (36, 15 - s, 3.4), (32, 9 - s, 0.8)], 0.5)
    # patas del otro lado
    c.tube('kdm', [(21, 32, 2.2), (22, 37, 1.6), (21.5, 42, 1.6)])
    c.tube('kdm', [(32, 32, 2.8), (35, 37, 1.6), (34.5, 42, 1.6)])
    c.tube('kdml', [(17, 28 + b, 5.6), (24, 29.5, 5), (31, 30, 5)])
    # patas cercanas, con calcetín
    for pts in ([(16.5, 32, 2.6), (16.5, 37, 1.8), (15.5, 42, 1.8)], [(29.5, 32, 3.4), (31.5, 37, 2), (29.5, 42, 1.8)]):
        c.tube('kdml', pts, seam='d')
        c.tube('kkd', [(pts[-1][0], 40, 1.8), pts[-1]], seam=None, outline=False)
        c.ellipse('kkd', pts[-1][0] - 1, 42.4, 2.4, 1.2)
    c.poly('klh', [(9, 25 + b), (20, 24 + b), (21, 30 + b), (18, 32), (17, 36), (14, 32), (11, 31 + b)])
    with c.at(0, b):
        c.poly('kdml', [(8, 18), (5.5, 8), (8, 8.5), (15, 14)])
        c.poly('kdml', [(18, 14), (25, 8), (27, 8.5), (25.5, 20)])
        c.poly('ka', [(21, 14), (25, 9.5), (24, 17)], seam=None, outline=False)
        head = c.poly('kdml', [(8, 15), (13, 12), (19, 12), (25, 16), (27, 21), (23, 23), (17, 26), (10, 25), (3.5, 24), (3, 22), (6, 19)], smooth=True)
        c.poly('klh', [(2, 21), (7, 22), (11, 22), (14, 23), (20, 21), (28, 20), (20, 28), (2, 28)], within=head)
        c.px('k', (3, 22), (4, 22), (3, 23))
        c.px('k', (6, 25), (7, 25), (8, 24))
        if f == 3:
            c.line('k', (7, 19), (8, 19))
            c.line('k', (16, 19), (19, 19))
        else:
            c.stamp(7, 18, 'ak\nak')
            c.stamp(16, 17, 'kkk\nkhk\nkak\n.k.')
        c.px('e', (13, 13), (12, 14), (13, 14), (14, 14), (13, 15))


def stage3(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # cuatro colas de luz en abanico
    for x1, y1, x2, y2, phase in ((37, 40, 44.5, 34, 0), (41, 31, 44, 21, 0.2), (39, 21, 41, 8, 0.4), (33.5, 17, 33.5, 3, 0.6)):
        w = wave(f, phase, 1.3)
        tail(c, [(29, 38, 2), ((29 + x1) / 2 + 1, (38 + y1) / 2, 3), (x1, y1 + w * 0.4, 3.4), (x2 + w * 0.6, y2 + w * 0.6, 0.7)], 0.5, glow='kceh')
    # ancas, lomo y pecho
    c.ellipse('kdml', 28, 36, 7, 7)
    c.tube('kdml', [(17, 22 + b, 5), (20, 28, 6.4), (25, 34, 6.4)], seam=None)
    c.tube('kdml', [(27, 39, 3.4), (30, 42, 2)], seam='d')
    c.ellipse('kkd', 27.5, 42.2, 3.8, 1.5)
    for x in (20.5, 15.5):
        c.tube('kdml', [(x + 0.5, 30, 2.6), (x, 36, 2), (x - 0.5, 42, 1.8)], seam='d')
        c.tube('kkd', [(x - 0.5, 39, 1.8), (x - 0.5, 42, 1.8)], seam=None, outline=False)
        c.ellipse('kkd', x - 1.5, 42.3, 2.6, 1.3)
    c.poly('klh', [(9, 20 + b), (22, 19 + b), (23, 26 + b), (20, 30), (19, 34), (16, 31), (14, 36), (12, 30), (9, 28 + b)])
    c.line('l', (15, 27), (16, 30))
    with c.at(0, b):
        c.poly('kdml', [(8, 13), (4, 1.5), (9, 3), (15, 9)])
        c.poly('kdml', [(17, 9), (22, 1.5), (25, 3), (25, 15)])
        c.poly('ke', [(20, 9), (23, 4.5), (23, 13)], seam=None, outline=False)
        head = c.poly('kdml', [(7, 11), (12, 8), (18, 8), (24, 12), (27, 17), (23, 20), (16, 22), (9, 21.5), (3, 20), (2, 18), (5, 15)], smooth=True)
        c.poly('klh', [(1, 17), (7, 18), (11, 18), (14, 19), (20, 17), (28, 16), (20, 24), (1, 24)], within=head)
        c.px('k', (2, 18), (3, 18), (2, 19))
        c.px('k', (5, 21), (6, 21), (7, 20), (8, 20))
        c.stamp(6, 14, 'ak\nak')
        c.stamp(15, 13, 'kkk.\n.khk\n.kak\n..k.')
        # llama en la frente
        c.stamp(10, 8, '..c.\n.cc.\nceec\nceec\n.cc.')
