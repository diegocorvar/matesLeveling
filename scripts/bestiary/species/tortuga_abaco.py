"""Tortuga Ábaco: jade con un ábaco de madera por caparazón; adulta, lleva un ábaco en abanico."""

from ..parts import eye, leg, twinkle, wave

NAME, RARITY, FLIES = 'Tortuga Ábaco', 'common', False
PALETTE = {
    'k': '#12261f', 'd': '#3f8f6c', 'm': '#78c98f', 'l': '#cdf0b2',
    's': '#2c6f5e', 'b': '#8a5426', 'B': '#d89a48', 'g': '#ffd050',
}
BEAD = '.kkk.\nkgggk\nkgBBk\n.kkk.'


def beads(c, x, y, xs, shift=0):
    for bx in xs:
        c.stamp(x + bx + shift, y, BEAD)


def head(c, x, y, k, f, cub=False):
    """Cabeza redonda hacia la izquierda, con pico y ceja."""
    def at(dx, dy):
        return x + dx * k, y + dy * k
    c.poly('kdml', [at(-8, -1), at(-5, -7), at(2, -8), at(7, -4), at(7, 3), at(2, 6), at(-6, 6), at(-9, 3)], smooth=True, bevel=5)
    c.line('k', at(-8, 3), at(-3, 3.4), at(1, 1.6))
    c.stamp(round(at(-7, 0)[0]), round(at(0, -0.5)[1]), 'k')
    if cub:
        eye(c, at(-6, 0)[0], at(0, -4.4)[1], f, 'kkk\nklk\nkkk\nkkk')
        eye(c, at(0, 0)[0], at(0, -5)[1], f, '.kkk.\nkllkk\nklkkk\nkkkkk\n.kkk.')
    else:
        eye(c, at(-1.6, 0)[0], at(0, -4)[1], f, 'kkkkk\nkglkk\nkkgkk\n.kkk.')
    c.stamp(round(at(3, 0)[0]), round(at(0, 2)[1]), 'd.d')


def stage1(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    slide = (0, 1, 2, 1)[f]
    c.poly('kdm', [(47, 52), (54, 54 + s), (48, 57)], bevel=2)
    for x, far in ((30, True), (43, True), (25, False), (46, False)):
        leg(c, 'ks' if far else 'kdml', (x, 51, 3.4), (x, 57, 2.8), w=4.2, h=4, toes=0 if far else 2)
    with c.at(0, b):
        # caparazón: marco de madera con dos varillas
        c.poly('kbB', [(21, 53), (23, 38), (29, 32), (43, 32), (49, 38), (51, 53)], bevel=3)
        c.poly('ks', [(25, 50), (27, 39), (31, 35), (41, 35), (45, 39), (47, 50)])
        for y in (40, 46):
            c.line('B', (26, y), (46, y))
        beads(c, 27, 38, (0, 4), slide)
        beads(c, 27, 38, (12,), -slide + 2)
        beads(c, 26, 44, (0,), slide)
        beads(c, 26, 44, (10, 14), -slide + 2)
        c.poly('kbB', [(20, 51), (52, 51), (52, 55), (20, 55)], bevel=2)
        head(c, 20, 40, 1.0, f, True)


def stage2(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    slide = (0, 1, 2, 1)[f]
    c.tube('kdm', [(50, 48, 2.6), (57, 50, 1.8), (61, 46 + s, 0.8)])
    leg(c, 'ks', (30, 47, 3.6), (32, 57, 3.2), w=4.6, h=4, toes=0, ramp='ks')
    leg(c, 'ks', (43, 47, 3.6), (41, 57, 3.2), w=4.6, h=4, toes=0, ramp='ks')
    with c.at(0, b):
        # caparazón alto de tres varillas, con remates
        for x in (27, 38, 49):
            c.poly('kbB', [(x - 2.5, 22), (x, 14.6), (x + 2.5, 22)], bevel=2)
        c.poly('kbB', [(19, 48), (21, 27), (28, 19), (47, 19), (54, 27), (56, 48)], bevel=3)
        c.poly('ks', [(23, 45), (25, 29), (30, 23), (45, 23), (50, 29), (52, 45)])
        for y, left, right in ((28, 27, 49), (35, 25, 50), (42, 24, 51)):
            c.line('B', (left, y), (right, y))
        beads(c, 28, 26, (0, 4), slide)
        beads(c, 28, 26, (13,), 2 - slide)
        beads(c, 25, 33, (0,), slide)
        beads(c, 25, 33, (13, 17), 2 - slide)
        beads(c, 25, 40, (0, 4, 8), slide)
        beads(c, 25, 40, (19,), 2 - slide)
        c.poly('kbB', [(18, 46), (57, 46), (56, 51), (19, 51)], bevel=2)
        for x in (25, 37, 49):
            c.stamp(x, 48, 'g')
    leg(c, 'kdml', (24, 50, 4.4), (22, 56, 3.8), w=5.6, h=4.5, toes=3, claw='l')
    leg(c, 'kdml', (50, 50, 4.4), (51, 56, 3.8), w=5.6, h=4.5, toes=3, claw='l')
    with c.at(0, b):
        c.tube('kdml', [(24, 44, 4.4), (17, 40, 4), (15, 34, 3.8)])
        head(c, 14, 30, 1.02, f)


def stage3(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    slide = (0, 1, 2, 1)[f]
    with c.at(0, b):
        # ábaco de tres varillas sobre el caparazón, con el aire a la vista
        for y in (13, 19, 25):
            c.line('k', (28, y - 1), (55, y - 1))
            c.line('B', (28, y), (55, y))
            c.line('k', (28, y + 1), (55, y + 1))
        for y, near, far in ((11, (0, 4), (17,)), (17, (0,), (12, 16)), (23, (0, 4, 8), (18,))):
            beads(c, 30, y, near, slide)
            beads(c, 30, y, far, 2 - slide)
        for x in (28, 55):
            c.poly('kbB', [(x - 1.6, 8), (x + 1.6, 8), (x + 2, 43), (x - 2, 43)], bevel=2)
        c.poly('kbB', [(21, 4), (27, 6), (41.5, 7), (56, 6), (62, 4), (59, 10.5), (41.5, 11), (24, 10.5)], bevel=2)
        c.poly('kBg', [(38, 7), (41.5, 2.4), (45, 7), (41.5, 11)], bevel=2)
    leg(c, 'ks', (30, 48, 4), (32, 57, 3.6), w=5, h=4, toes=0, ramp='ks')
    leg(c, 'ks', (45, 48, 4), (43, 57, 3.6), w=5, h=4, toes=0, ramp='ks')
    c.tube('kdm', [(51, 50, 3), (57, 53, 2), (61, 49 + s, 0.8)])
    with c.at(0, b):
        # caparazón de placas hexagonales
        c.poly('kbB', [(18, 50), (21, 38), (28, 31), (45, 31), (53, 38), (56, 50)], smooth=True, bevel=4)
        for x, y, r in ((28, 39, 5), (36, 36, 5), (44, 40, 5), (24, 46, 4), (36, 46, 5), (48, 47, 4)):
            c.poly('ksd', [(x - r * 0.9, y), (x - r * 0.45, y - r * 0.8), (x + r * 0.45, y - r * 0.8), (x + r * 0.9, y), (x + r * 0.45, y + r * 0.8), (x - r * 0.45, y + r * 0.8)], bevel=2)
        c.poly('kbB', [(16, 48), (56, 48), (54, 53), (18, 53)], bevel=2)
        for x in (23, 31, 40, 49):
            c.stamp(x, 50, 'gg')
    leg(c, 'kdml', (23, 51, 5.4), (21, 56, 4.8), w=6.6, h=5, toes=3, claw='l')
    leg(c, 'kdml', (50, 51, 5.4), (51, 56, 4.8), w=6.6, h=5, toes=3, claw='l')
    with c.at(0, b):
        c.tube('kdml', [(24, 45, 5.4), (15, 42, 4.8), (12, 34, 4.4)])
        for y in (37, 41):
            c.line('d', (10, y), (13, y + 1))
        head(c, 12, 27, 1.12, f)
        # barba de sabia
        c.poly('klg', [(8, 33), (13, 33), (12, 40 + s), (10, 43 + s), (8, 39)], bevel=2)
    twinkle(c, 9, 10 + s, 'g', 'l')
