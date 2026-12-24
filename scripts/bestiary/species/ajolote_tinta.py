"""Ajolote de Tinta: rosa coral con branquias violeta; adulto, nada erguido con una aleta de tinta."""

from ..parts import eye, frond, leg, polar, serpent, twinkle, wave

NAME, RARITY, FLIES = 'Ajolote de Tinta', 'common', False
PALETTE = {
    'k': '#2a1030', 'd': '#c4527e', 'm': '#f28aa0', 'l': '#ffc8c0',
    'v': '#6a3fb5', 'u': '#ab7cf2', 'w': '#fff6ee',
}


def gills(c, x, y, spread, size, f, angles):
    """Tres branquias por lado, con aire entre ellas."""
    for side in (-1, 1):
        for i, angle in enumerate(angles):
            a = angle + wave(f, i * 0.15) * 4
            dx, dy = polar(0, 0, size * (1 - 0.1 * i), a)
            frond(c, 'kvu', (x + side * spread, y - 4 + i * 4), (x + side * (spread + dx), y - 4 + i * 4 + dy), 4, 2, side)


def face(c, x, y, f, gap, big=False):
    art = '.kkk.\nkwwkk\nkwkkk\nkkkkk\n.kkk.' if big else '.kk.\nkwwk\nkwkk\nkkkk\n.kk.'
    size = 5 if big else 4
    eye(c, x - gap - size, y, f, art)
    eye(c, x + gap, y, f, art)
    c.line('k', (x - 3, y + 6), (x - 2, y + 7), (x + 1, y + 7), (x + 2, y + 6))
    for side in (-1, 1):
        c.stamp(round(x + side * (gap + size - 1)) - 1, y + size + 1, 'dd')


def stage1(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # cola con aleta
    c.poly('kvu', [(38, 53), (46, 45), (53, 41 + s), (55, 47 + s), (50, 56), (41, 58)], smooth=True, bevel=3)
    c.tube('kdm', [(36, 55, 3.6), (45, 53, 2.6), (51, 45 + s, 1.2)])
    c.ellipse('kdml', 32, 52, 8.5, 8.5)
    c.poly('kw', [(28, 47), (36, 47), (37, 54), (32, 59), (27, 54)], smooth=True, seam='d', outline=False)
    for side in (-1, 1):
        leg(c, 'kdml', (31.5 + side * 7, 54, 3), (31.5 + side * 8, 57, 2.4), w=4.5, h=3.5)
    with c.at(0, b):
        for side in (-1, 1):
            c.tube('kdm', [(32 + side * 6, 47, 2.2), (32 + side * 10, 50 + s * side * 0.5, 2)])
        gills(c, 32, 38, 11, 11.5, f, (40, 6, -26))
        c.ellipse('kdml', 32, 37, 14.5, 9.8)
        face(c, 32, 35, f, 5, True)


def stage2(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    c.poly('kvu', [(38, 50), (47, 41), (52, 30 + s), (60, 28 + s), (61, 40 + s), (55, 52), (42, 58)], smooth=True, bevel=3)
    for y in (36, 42, 47):
        c.line('v', (56, y + s - 1), (59, y + s - 3))
    c.tube('kdml', [(35, 49, 5), (46, 52, 3.8), (54, 45, 2.6), (57, 34 + s, 1)])
    # piernas separadas
    leg(c, 'kdml', (36, 49, 4.5), (39, 54, 3.4), (39, 58, 2.6), w=5, h=4, toes=3)
    leg(c, 'kdml', (25, 49, 4.5), (21, 54, 3.4), (21, 58, 2.6), w=5, h=4, toes=3)
    with c.at(0, b):
        body = c.tube('kdml', [(29, 34, 6), (30, 41, 7.5), (30, 48, 8.5)])
        c.poly('kw', [(25, 36), (33, 36), (35, 47), (30, 55), (25, 47)], smooth=True, seam='d', within=body, outline=False)
        for y in (42, 46, 50):
            c.line('d', (28, y), (32, y))
        c.tube('kdm', [(36, 39, 2.7), (42, 43, 2.4), (45, 39 - s, 2)])
        c.tube('kdm', [(23, 39, 2.7), (17, 43, 2.4), (13, 39 + s, 2)])
        gills(c, 29, 28, 11, 14, f, (50, 14, -18))
        c.ellipse('kdml', 29, 28, 14, 9)
        c.poly('kvu', [(26, 20), (29, 16), (32, 20), (29, 23)], bevel=2)
        face(c, 29, 26, f, 5, True)


def stage3(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # aleta de la cola: un abanico alto separado del cuerpo
    c.poly('kvu', [(41, 56), (47, 47), (47, 38 + s), (51, 28 + s), (58, 22 + s), (60, 31 + s), (59.5, 44 + s), (55, 55), (46, 60)], smooth=True, bevel=4)
    for a, z in (((55, 31), (59, 27)), ((56, 37), (60, 35)), ((56, 43), (60, 42)), ((53, 49), (58, 51))):
        c.line('k', (a[0], a[1] + s), (z[0], z[1] + s))
    # cresta de tinta del lomo
    for y, t in ((29, 0.0), (35, 0.2), (41, 0.4)):
        frond(c, 'kvu', (32, y + b), (43, y - 5 + b + wave(f, t)), 2.8, 2)
    leg(c, 'kdml', (33, 48, 5), (39, 53, 3.6), (38, 58, 2.8), w=5.5, h=4, toes=3)
    serpent(c, 'kdml', None, [(28, 26 + b, 5.6), (30, 33 + b, 7), (29, 42, 7.4), (32, 51, 6.6), (42, 55.4, 4.8), (52, 50, 3.4), (55, 38 + s, 2.2), (57, 28 + s, 0.8)])
    with c.at(0, b):
        front = c.poly('kw', [(22, 28), (30, 28), (31, 38), (28, 50), (23, 46), (21, 38)], smooth=True, seam='d', outline=False)
        for y in (36, 40, 44):
            c.line('d', (20, y), (31, y), within=front)
    leg(c, 'kdml', (27, 49, 5), (20, 53, 3.8), (20, 58, 2.8), w=5.5, h=4, toes=3)
    with c.at(0, b):
        c.tube('kdml', [(34, 32, 3), (40, 37, 2.6), (41, 43 - s, 2.2)])
        c.tube('kdml', [(22, 33, 3), (14, 38, 2.6), (9, 34 + s, 2.2)])
        for dx, dy in ((-3, -1), (-1, -3), (2, -3)):
            c.tube('kl', [(9, 34 + s, 0.6), (9 + dx, 34 + s + dy, 0.6)], curve=False)
        gills(c, 26, 18, 10, 16, f, (54, 18, -16))
        c.ellipse('kdml', 26, 18, 13, 8.6)
        # corona: gota de tinta en la frente
        c.poly('kvu', [(26, 4.4), (29, 10), (26, 13), (23, 10)], smooth=True, bevel=2)
        c.stamp(25, 9, 'w')
        face(c, 26, 16, f, 4, True)
    # gota de tinta que flota sobre la mano
    y = 24 - s
    c.poly('kvu', [(8, y - 5), (11.5, y + 1), (8, y + 4), (4.5, y + 1)], smooth=True, bevel=2)
    c.stamp(7, round(y), 'w')
    twinkle(c, 48, 12 + s, 'u', 'w')
