"""Zorro de Grafito: gris azulado con fuego en la cola; adulto, cinco colas en abanico."""

from ..parts import blade, eye, flame, leg, twinkle, wave

NAME, RARITY, FLIES = 'Zorro de Grafito', 'common', False
PALETTE = {
    'k': '#161b2e', 'd': '#4d5f85', 'm': '#7f95ba', 'l': '#c3d0e2',
    'w': '#f6f9fc', 'a': '#ffb347', 'c': '#58c8f5',
}


def head(c, x, y, k, f, cub=False, ear=11):
    """Cabeza a tres cuartos hacia la izquierda: orejas altas, mejillas blancas y hocico fino."""
    def at(dx, dy):
        return x + dx * k, y + dy * k
    # oreja lejana y cercana
    c.poly('kdm', [at(-6, -4), at(-7, -5 - ear), at(1, -6)], bevel=2)
    c.poly('kk', [at(-5, -6), at(-5.8, -2 - ear), at(-2, -6.5)], outline=False, seam=None)
    c.poly('kdml', [at(1, -5), at(8, -6 - ear), at(10, 0)], bevel=3)
    c.poly('kk', [at(4, -5), at(7.4, -2.6 - ear), at(8, -2)], outline=False, seam=None)
    # cráneo, mejilla de tres puntas y hocico
    c.poly('kdml', [at(-8, -3), at(-3, -7), at(4, -7), at(9, -3), at(10, 3), at(5, 7), at(-4, 7), at(-9, 3)], smooth=True, bevel=5)
    c.poly('kw', [at(10, 0), at(12, 5), at(8, 5.5), at(8, 9), at(3, 8), at(-3, 8), at(1, 3), at(6, 3)], seam='d')
    c.poly('kw', [at(-1, 4), at(-7, 5), at(-12, 6), at(-10, 8.6), at(-4, 9), at(1, 7)], seam=None)
    c.poly('kml', [at(1, 0), at(-5, 0.5), at(-12, 3.6), at(-12.6, 6), at(-5, 6.4), at(0, 5)], bevel=2.5)
    nose = at(-13, 3)
    c.stamp(round(nose[0]) - 1, round(nose[1]), 'kkk\nkkk\n.k.')
    c.line('k', at(-11, 7), at(-6, 7.4), at(-2, 5.6))
    # frente
    c.poly('kc', [at(-3, -7), at(-1, -2.5), at(1, -7)], outline=False)
    if cub:
        eye(c, at(-7, 0)[0], at(0, -3.4)[1], f, '.kk\nkwk\nkkk\n.kk')
        eye(c, at(1, 0)[0], at(0, -3.4)[1], f, '.kkk.\nkwwkk\nkwkkk\nkkkkk\n.kkk.')
    else:
        eye(c, at(-6.4, 0)[0], at(0, -2)[1], f, 'kk.\nkak\n.kk')
        eye(c, at(0.6, 0)[0], at(0, -2.4)[1], f, '..kkk\nkkaak\nkakkk\n.kkk.', '.....\n...kk\nkkkk.\n.....')


def stage1(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # cola esponjosa separada del cuerpo
    c.tube('kdml', [(38, 56, 2.6), (47, 56, 4.6), (53, 49 + s, 4.6), (52, 42 + s, 2.6)])
    flame(c, 'kaw', (52, 46 + s), (50 - s, 35 + s), 5, f)
    c.poly('kdml', [(28, 43), (37, 43), (42, 52), (41, 60), (26, 60), (25, 50)], smooth=True, bevel=5)
    c.ellipse('kdml', 37, 54, 5.5, 6)
    leg(c, 'kdm', (37, 58, 2.5), (35, 58, 2.5), w=4.5, h=3.5, ramp='kdc')
    for x in (24, 30):
        leg(c, 'kdml', (x + 1, 48, 2.8), (x, 57, 2), w=3.6, h=3.5, ramp='kdc')
    c.poly('kw', [(23, 44), (33, 44), (33, 48), (30, 49), (28, 53), (26, 49), (22, 49)], bevel=3)
    with c.at(0, b):
        head(c, 29, 39, 0.98, f, True, 7)


def stage2(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    step = (0, 1, 1, 0)[f]
    # patas lejanas
    leg(c, 'kd', (29, 41, 3), (33, 48, 2), (31, 58, 1.7), w=3.6, h=3, ramp='kd')
    leg(c, 'kd', (44, 41, 3), (42, 49, 2), (45, 58, 1.7), w=3.6, h=3, ramp='kd')
    # cola en alto que acaba en llama
    c.tube('kdml', [(48, 38, 2.6), (55, 36, 4.4), (57, 28 + s, 4.6), (54, 22 + s, 2.6)])
    flame(c, 'kaw', (55, 25 + s), (52 - s, 14.4 + s), 5.4, f)
    with c.at(0, b):
        c.poly('kdml', [(20, 33), (30, 32), (42, 34), (51, 36), (51, 43), (45, 46), (36, 44), (28, 48), (20, 44)], smooth=True, bevel=6)
        c.line('c', (34, 36), (37, 39))
        c.line('c', (38, 36), (41, 39))
    # patas cercanas, largas y con calcetín celeste
    leg(c, 'kdml', (47, 41, 4.6), (51, 49, 2.6), (48 + step, 58, 1.9), w=4, h=3.5, ramp='kdc')
    leg(c, 'kdml', (24, 42, 4), (23, 49, 2.6), (20 - step, 58, 1.9), w=4, h=3.5, ramp='kdc')
    with c.at(0, b):
        c.poly('kw', [(17, 33), (30, 33), (31, 38), (28, 39), (27, 43), (24, 41), (22, 47), (19, 41), (16, 40)], bevel=3)
        head(c, 22, 29.5, 0.98, f, False, 7)


def stage3(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # cinco colas, cada una con su llama y aire entre ellas
    tails = (((41, 34), (38, 18), (33, 9)), ((44, 34), (46, 18), (45, 6)), ((47, 35), (52, 24), (55, 13)), ((48, 38), (55, 32), (58, 25)), ((48, 41), (54, 43), (57.5, 38)))
    for i, (root, mid, tip) in enumerate(tails):
        t = wave(f, i * 0.15)
        c.tube('kdml', [(*root, 2), (mid[0], mid[1] + t, 3.4), ((mid[0] + tip[0]) / 2, (mid[1] + tip[1]) / 2 + t, 2.4)])
        flame(c, 'kac', ((mid[0] * 0.7 + tip[0] * 0.3), (mid[1] * 0.7 + tip[1] * 0.3) + t), (tip[0], tip[1] + t), 3.8, f, i * 0.2)
    leg(c, 'kd', (29, 41, 3.4), (32, 49, 2.1), (31, 58, 1.8), w=3.8, h=3, ramp='kd')
    leg(c, 'kd', (44, 42, 3.4), (41, 50, 2.1), (43, 58, 1.8), w=3.8, h=3, ramp='kd')
    with c.at(0, b):
        c.poly('kdml', [(20, 29), (30, 30), (40, 33), (50, 35), (51, 43), (46, 47), (37, 45), (28, 49), (20, 44)], smooth=True, bevel=6)
        for x in (33, 37, 41):
            c.line('c', (x, 36), (x + 3, 39))
    leg(c, 'kdml', (47, 41, 5), (51, 50, 2.7), (48, 58, 2), w=4.4, h=4, ramp='kdc')
    leg(c, 'kdml', (24, 42, 4.4), (22, 50, 2.7), (20, 58, 2), w=4.4, h=4, ramp='kdc')
    with c.at(0, b):
        # melena blanca en puntas
        c.tube('kdml', [(24, 24, 5.5), (24, 33, 7)])
        for tip in ((36, 30), (35, 38), (29, 45), (22, 48), (16, 43)):
            blade(c, 'klw', (24, 29), tip, 3.4)
        c.poly('kw', [(17, 27), (31, 27), (30, 35), (24, 39), (18, 35)], smooth=True, seam=None, outline=False)
        head(c, 21, 21, 1.02, f, False, 11)
    twinkle(c, 7, 40 - s, 'a', 'w')
    twinkle(c, 11, 8 + s, 'c', 'w')
