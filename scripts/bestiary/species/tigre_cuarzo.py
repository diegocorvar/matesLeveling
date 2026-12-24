"""Tigre de Cuarzo: blanco azulado con rayas amatista; los cristales le nacen del lomo."""

from ..parts import blade, eye, leg, twinkle, wave
from ..parts import crystal as spire

NAME, RARITY, FLIES = 'Tigre de Cuarzo', 'rare', False
PALETTE = {
    'k': '#1c2148', 'd': '#86a8d8', 'm': '#c9e2f5', 'l': '#fbfeff',
    's': '#7c4fd0', 'S': '#c3a0ff', 'c': '#38c4e6', 'C': '#b5f5ff',
}


def crystal(c, root, tip, w, light, dark, shine='l'):
    spire(c, root, tip, w, light, dark, shine)


def head(c, x, y, k, f, cub=False):
    """Cabeza de frente: orejas redondas, patillas en punta, rayas y hocico corto."""
    def at(dx, dy):
        return x + dx * k, y + dy * k
    for side in (-1, 1):
        c.poly('kdml', [at(side * 3, -7), at(side * 6.5, -12.5), at(side * 10.5, -11), at(side * 11, -3)], smooth=True, bevel=2.5)
        c.poly('ks', [at(side * 6, -7), at(side * 7.4, -10), at(side * 9, -9), at(side * 9, -5)], outline=False, seam=None)
        if not cub:
            for tip in ((15, 1), (14.5, 7), (10, 11)):
                blade(c, 'kdm', at(side * 6, 2), at(side * tip[0], tip[1]), 3 * k)
    c.poly('kdml', [at(-11, 0), at(-8, -8), at(0, -9.6), at(8, -8), at(11, 0), at(9, 6), at(4, 9), at(-4, 9), at(-9, 6)], smooth=True, bevel=5)
    # rayas: tres en la frente y dos en cada mejilla
    c.line('s', at(0, -9), at(0, -5))
    for side in (-1, 1):
        c.line('s', at(side * 3, -8.6), at(side * 2.4, -5.6))
        c.line('s', at(side * 10.4, 0), at(side * 7.6, 1))
        c.line('s', at(side * 9.4, 4), at(side * 7, 4.2))
    c.poly('kl', [at(-4.6, 4), at(0, 2), at(4.6, 4), at(4, 8.4), at(0, 9.4), at(-4, 8.4)], smooth=True, seam='d', outline=False)
    c.stamp(round(x) - 2, round(at(0, 2)[1]), 'ksssk\n.ksk.')
    c.line('k', at(-3, 7), at(-1, 7.4), at(0, 5), at(1, 7.4), at(3, 7))
    for side in (-1, 1):
        if cub:
            left = round(x + side * 5 * k - 2.5)
            eye(c, left, at(0, -3.6)[1], f, '.kkk.\nkllkk\nklkkk\nkkkck\n.kkk.')
        else:
            left = at(-8, 0)[0] if side < 0 else at(8, 0)[0] - 5
            eye(c, left, at(0, -4)[1], f, 'kk...\nkkkk.\nkcClk\n.kkkk', '.....\nkk...\n.kkkk\n.....', flip=side > 0)
            fang = at(side * 3, 8)
            c.stamp(round(fang[0]) - (side > 0), round(fang[1]), 'CC\nCc\nc.' if side < 0 else 'CC\nCc\n.c')


def stripes(c, spots):
    for x, y, h in spots:
        c.poly('ks', [(x, y), (x + 3, y), (x + 2.4, y + h)], outline=False, seam=None)


def stage1(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    c.tube('kdml', [(41, 56, 2.6), (49, 57, 2.6), (54, 52 + s, 2.4), (53, 47 + s, 2)])
    crystal(c, (53, 48 + s), (55, 40 + s), 2.6, 'C', 'c')
    crystal(c, (42, 48 + b), (49, 39 + b), 2.6, 'S', 's')
    c.ellipse('kdml', 33, 53, 10.5, 8)
    stripes(c, ((38, 47, 4), (41, 50, 3)))
    c.poly('kl', [(27, 47), (37, 47), (37, 53), (32, 58), (27, 53)], smooth=True, seam='d', outline=False)
    for x in (26, 38):
        leg(c, 'kdml', (x, 52, 3.4), (x, 57, 2.8), w=4.4, h=4, toes=3, shift=0)
    with c.at(0, b):
        head(c, 31, 40, 1.02, f, True)
        crystal(c, (31, 32), (31, 26), 1.9, 'C', 'c')


def side_body(c, f, b, y, long=0):
    """Cuerpo de lado, patas con rodilla y rayas."""
    leg(c, 'kd', (30, y + 9 + b, 3.6), (33, y + 16, 2.3), (31, 58, 2), w=4.4, h=3.6, toes=0)
    leg(c, 'kd', (46, y + 9 + b, 3.6), (43, y + 16, 2.3), (46, 58, 2), w=4.4, h=3.6, toes=0)
    with c.at(0, b):
        c.poly('kdml', [(16, y + 1), (28, y), (42, y + 2), (52, y + 3), (54, y + 9), (48, y + 14), (36, y + 11), (28, y + 15), (17, y + 11)], smooth=True, bevel=6)
        stripes(c, ((33, y + 1, 7), (38, y + 2, 6), (43, y + 3, 7)))


def near_legs(c, f, b, y):
    leg(c, 'kdml', (49, y + 9 + b, 5), (53, y + 17, 3), (50, 57.4, 2.4), w=5.2, h=4.4, toes=3, claw='c')
    leg(c, 'kdml', (22, y + 10 + b, 4.8), (21, y + 17, 3), (18, 57.4, 2.4), w=5.2, h=4.4, toes=3, claw='c')
    stripes(c, ((49, y + 11 + b, 4), (52, y + 12 + b, 4), (22, y + 13 + b, 4)))


def stage2(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # al acecho: el lomo alto, la cabeza baja y la cola en gancho
    c.tube('kdml', [(51, 36, 2.6), (58, 33, 2.4), (59, 24 + s, 2.2), (54, 19 + s, 1.9)])
    c.line('s', (57, 28 + s), (60, 28 + s))
    crystal(c, (54, 20 + s), (48, 14 + s), 2.2, 'C', 'c')
    with c.at(0, b):
        crystal(c, (31, 34), (29, 19), 3.4, 'C', 'c')
        crystal(c, (37, 35), (39, 22), 3.2, 'S', 's')
        crystal(c, (43, 36), (47, 28), 2.6, 'C', 'c')
    side_body(c, f, b, 32)
    near_legs(c, f, b, 32)
    with c.at(0, b):
        head(c, 17, 34, 0.92, f)
        crystal(c, (17, 27), (17, 21), 1.9, 'S', 's')


def stage3(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    c.tube('kdml', [(50, 38, 3), (56, 41, 2.6), (58.5, 48 + s, 2.2), (57, 53 + s, 1.8)])
    crystal(c, (57.5, 51 + s), (57, 58.4), 2.2, 'C', 'c')
    with c.at(0, b):
        # abanico de cuarzo: cinco agujas con aire entre ellas
        for i, (root, tip, w, light, dark) in enumerate((((31, 32), (28, 6), 3.4, 'C', 'c'), ((36, 33), (38, 3), 3.8, 'S', 's'), ((41, 34), (47, 9), 3.4, 'C', 'c'),
                                                          ((45, 36), (55, 18), 3, 'S', 's'), ((48, 38), (59, 28), 2.6, 'C', 'c'))):
            crystal(c, root, (tip[0], tip[1] + (0.6 if i % 2 else -0.6) * s), w, light, dark, 'l')
    side_body(c, f, b, 31)
    near_legs(c, f, b, 31)
    with c.at(0, b):
        # pechera de cuarzo
        c.tube('kdml', [(21, 27, 6.5), (22, 36, 7)])
        for tip in ((14, 40), (19, 45), (25, 44), (30, 39)):
            blade(c, 'kml', (21, 30), tip, 3.2)
        head(c, 19, 22, 1.06, f)
        for dx, h in ((-5, 5), (0, 9), (5, 5)):
            crystal(c, (19 + dx, 14), (19 + dx * 1.5, 13 - h), 2, 'S' if dx else 'C', 's' if dx else 'c')
    twinkle(c, 6, 9 + s, 'C', 'l')
