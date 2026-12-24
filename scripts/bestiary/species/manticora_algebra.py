"""Mantícora de Álgebra: índigo, con melena ciruela, alas de cuero y un aguijón turquesa."""

from ..parts import blade, eye, horn, leg, skin_wing, twinkle, wave

NAME, RARITY, FLIES = 'Mantícora de Álgebra', 'epic', False
PALETTE = {
    'k': '#17123a', 'd': '#4a45b8', 'm': '#7d7df0', 'l': '#c4c8ff',
    'n': '#6a2a76', 'N': '#b0569f', 'G': '#ffce52', 't': '#7dfbe0',
}


def head(c, x, y, k, f, cub=False):
    """Cara de león de frente, con la melena en mechones y una equis de oro."""
    def at(dx, dy):
        return x + dx * k, y + dy * k
    tufts = ((6, -13), (12, -9), (15, -2), (14, 6), (10, 12), (4, 15)) if not cub else ((9, -8), (12.5, -1), (11, 7))
    for side in (-1, 1):
        for i, (dx, dy) in enumerate(tufts):
            blade(c, 'knN', at(side * dx * 0.3, dy * 0.3), at(side * dx, dy + wave(f, i * 0.1) * 0.6), 3.3 * k)
        c.poly('kdm', [at(side * 4, -6), at(side * 7.4, -11.6), at(side * 10, -9), at(side * 9.4, -3)], smooth=True, bevel=2.5)
        c.stamp(round(at(side * 7.4, 0)[0]) - 1, round(at(0, -8)[1]), 'NN')
    c.poly('kdml', [at(-9, -1), at(-6.5, -7), at(0, -8.4), at(6.5, -7), at(9, -1), at(7, 5), at(3, 8.4), at(-3, 8.4), at(-7, 5)], smooth=True, bevel=4)
    c.poly('kl', [at(-4, 3.6), at(0, 2), at(4, 3.6), at(3.4, 7.6), at(0, 8.6), at(-3.4, 7.6)], smooth=True, seam='d', outline=False)
    c.stamp(round(x) - 2, round(at(0, 1.2)[1]), 'kNNNk\n.kNk.')
    c.line('k', at(-3, 6), at(-1, 6.6), at(0, 4.4), at(1, 6.6), at(3, 6))
    c.stamp(round(x) - 1, round(at(0, -7)[1]), 'G.G\n.G.\nG.G')
    for side in (-1, 1):
        if cub:
            eye(c, round(x + side * 4.6 * k - 2.5), at(0, -3.4)[1], f, '.kkk.\nkllkk\nklkkk\nkkkGk\n.kkk.')
        else:
            left = at(-7.6, 0)[0] if side < 0 else at(7.6, 0)[0] - 5
            eye(c, left, at(0, -3.6)[1], f, 'kk...\nkkkk.\nkGGlk\n.kkkk', '.....\nkk...\n.kkkk\n.....', flip=side > 0)
            fang = at(side * 2.6, 7.4)
            c.stamp(round(fang[0]) - (side > 0), round(fang[1]), 'l\nl')


def sting(c, points, tip, w=2.6):
    """Cola de escorpión: artejos separados por su línea y un aguijón en gancho."""
    for i, (x, y, r) in enumerate(points):
        c.ellipse('kdml' if i % 2 else 'kdm', x, y, r, r)
    x, y, r = points[-1]
    c.ellipse('kt', x, y, r * 0.95, r * 0.95)
    c.poly('kt', [(x - w * 0.6, y - w * 0.4), tip, (x + w * 0.6, y + w * 0.6)], seam=None)
    c.stamp(round(x) - 1, round(y) - 1, 'l')


def paws(c, f, b, y, r, near=True):
    if near:
        leg(c, 'kdml', (48, y + 9 + b, r * 1.9), (52, y + 17, r * 1.15), (49, 57.4, r), w=r + 2.8, h=4.4, toes=3, claw='l')
        leg(c, 'kdml', (24, y + 9 + b, r * 1.8), (22, y + 17, r * 1.15), (20, 57.4, r), w=r + 2.8, h=4.4, toes=3, claw='l')
    else:
        leg(c, 'kd', (31, y + 9 + b, 3.4), (34, y + 16, r * 0.95), (32, 58, r * 0.8), w=r + 2, h=3.6, toes=0)
        leg(c, 'kd', (45, y + 9 + b, 3.4), (42, y + 16, r * 0.95), (45, 58, r * 0.8), w=r + 2, h=3.6, toes=0)


def stage1(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    sting(c, ((41, 56, 3), (46, 55, 2.9), (50, 52, 2.8), (52, 47.6 + s * 0.4, 2.7), (51, 43 + s * 0.7, 2.6), (47.6, 39.6 + s, 2.8)), (42, 38 + s))
    c.ellipse('kdml', 32, 53, 9.5, 8)
    c.poly('kl', [(27, 47), (36, 47), (36, 53), (31.5, 58), (27, 53)], smooth=True, seam='d', outline=False)
    for x in (25, 38):
        leg(c, 'kdml', (x, 52, 3.2), (x, 57, 2.6), w=4.2, h=4, toes=3, shift=0)
    with c.at(0, b):
        head(c, 31.5, 39.6, 1.06, f, True)


def stage2(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    sting(c, ((52, 41, 3.2), (56, 38, 3.1), (58, 33.4, 3), (58, 28.6 + s * 0.4, 2.9), (55.4, 24.4 + s * 0.6, 2.8), (51, 22 + s * 0.8, 2.8), (46.4, 22.4 + s, 2.9)), (40, 28 + s))
    paws(c, f, b, 34, 2.2, False)
    with c.at(0, b):
        # ala corta de cuero
        skin_wing(c, 'knN', 'kdm', (31, 38), (33, 21 + s), [(39, 14.4 + s), (47, 20 + s), (49, 30 + s)], (43, 39), 0.16)
        c.poly('kdml', [(19, 36), (30, 35), (43, 37), (53, 38), (53, 44), (47, 48), (36, 46), (28, 49), (19, 46)], smooth=True, bevel=6)
    paws(c, f, b, 34, 2.3)
    with c.at(0, b):
        head(c, 19, 32, 0.92, f)


def stage3(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    sting(c, ((52, 41, 3.6), (56.6, 38, 3.4), (58.6, 33, 3.3), (58.4, 27.8 + s * 0.4, 3.2), (56.4, 23 + s * 0.6, 3.1)), (56, 23))
    paws(c, f, b, 32, 2.6, False)
    with c.at(0, b):
        # alas de cuero abiertas y altas
        skin_wing(c, 'kn', 'kd', (28, 33), (29, 9 - s), [(35, 3.4 - s), (43, 6 - s), (46, 14 - s)], (38, 34), 0.1)
        skin_wing(c, 'knN', 'kdm', (33, 36), (34, 15 + s), [(41, 8 + s), (49, 13 + s), (52, 23 + s), (50, 33 + s)], (43, 38), 0.16)
        c.stamp(41, 16 + round(s), 'G.G\n.G.\nG.G')
        c.stamp(38, 27 + round(s), '.G.\nGGG\n.G.')
        c.poly('kdml', [(18, 34), (30, 33), (43, 35), (54, 36), (55, 43), (48, 48), (36, 45), (28, 49), (18, 46)], smooth=True, bevel=6)
    paws(c, f, b, 32, 2.8)
    # la última curva de la cola pasa por delante del ala
    sting(c, ((56.4, 23 + s * 0.6, 3.1), (57, 18.4 + s * 0.8, 3), (55.4, 13.6 + s, 3.2)), (53.6, 5.6 + s), 3)
    with c.at(0, b):
        for side in (-1, 1):
            horn(c, 'kGl', (20 + side * 4, 16, 2), (20 + side * 9, 11, 1.7), (20 + side * 9, 5, 0.7), rings=1)
        head(c, 20, 26, 1.02, f)
    twinkle(c, 5, 8 + s, 't', 'l')
