"""Fénix del Margen: del rojo brasa al oro; adulto, vuela con las alas abiertas y tres plumas largas."""

from ..parts import blade, eye, flame, twinkle, wave

NAME, RARITY, FLIES = 'Fénix del Margen', 'epic', {3}
PALETTE = {
    'k': '#3a0d1c', 'r': '#c9302f', 'o': '#f7762a', 'a': '#ffae38',
    'y': '#ffe07a', 'w': '#fff8dc',
}


def head(c, x, y, k, f, cub=False):
    """Cabeza hacia la izquierda, con cresta de llamas y pico corvo."""
    def at(dx, dy):
        return x + dx * k, y + dy * k
    crest = ((3, -11, 0.0), (8, -9, 0.2)) if cub else ((4, -14, 0.0), (10, -12, 0.15), (14, -7, 0.3))
    for dx, dy, p in crest:
        flame(c, 'kray', at(dx * 0.3, -4), at(dx, dy + wave(f, p)), 2.6 * k, f, p)
    c.poly('kr', [at(-5, 2), at(-9, 3), at(-8, 5.6), at(-4, 6)], bevel=2)
    c.poly('kay', [at(-4, -3), at(-9, -2), at(-12, 1.4), at(-12, 5.6), at(-10, 3.4), at(-4, 3.6)], bevel=2)
    c.poly('kroa', [at(-6, -2), at(-3, -7), at(3, -7), at(7, -2), at(6, 5), at(1, 7.6), at(-4, 6)], smooth=True, bevel=5)
    c.poly('kw', [at(-5, 1), at(-1, 2), at(2, 5), at(-1, 7), at(-4, 5.6)], smooth=True, seam=None, outline=False)
    if cub:
        eye(c, at(-4, 0)[0], at(0, -3.6)[1], f, '.kkk.\nkwwkk\nkwkkk\nkkkkk\n.kkk.')
    else:
        eye(c, at(-4.4, 0)[0], at(0, -3.6)[1], f, 'kk...\nkkkkk\nkywkk\n.kkk.', '.....\nkk...\n.kkkk\n.....')


def claws(c, x, y):
    c.tube('ka', [(x, y - 5, 1), (x, y - 2, 1)], curve=False)
    for dx in (-3, 0, 3):
        c.tube('ka', [(x, y - 2, 0.9), (x + dx, y - 0.8, 0.8)], curve=False)


def plume(c, *points, f=0, eyelet=True):
    """Pluma larga de la cola, con su ojo de oro en la punta."""
    c.tube('kro', points)
    x, y, r = points[-1]
    if eyelet:
        c.ellipse('kay', x, y, r + 2.2, r + 2.2)
        c.stamp(round(x) - 1, round(y) - 1, 'rr\nrr' if f != 2 else 'ww\nww')


def wing(c, root, wrist, tips, w, s=0):
    """Tres capas: remeras rojas, coberteras naranjas y brazo de oro."""
    last = len(tips) - 1
    (x, y), (wx, wy) = root, wrist
    for i, tip in enumerate(tips):
        t = 1 - i / last * 0.85
        blade(c, 'kro', (x + (wx - x) * t, y + (wy - y) * t), tip, w, belly=0.62)
    for i, tip in enumerate(tips[:-1]):
        t = 0.95 - i / last * 0.75
        bx, by = x + (wx - x) * t, y + (wy - y) * t
        blade(c, 'koa', (bx, by), (bx + (tip[0] - bx) * 0.55, by + (tip[1] - by) * 0.55), w * 0.95, belly=0.6)
    blade(c, 'kay', (x, y), (wx, wy), w * 0.95, belly=0.3)


def stage1(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # polluelo en su ascua
    for tip, p in (((50, 44), 0.0), ((53, 50), 0.2), ((49, 56), 0.4)):
        flame(c, 'kray', (40, 52), (tip[0], tip[1] + wave(f, p)), 3, f, p)
    claws(c, 28, 60)
    claws(c, 36, 60)
    with c.at(0, b):
        c.ellipse('kroa', 33, 49.5, 10.5, 8)
        c.poly('kyw', [(24, 45), (31, 45), (33, 51), (30, 57), (25, 54)], smooth=True, seam='o', outline=False)
        for tip in ((47, 45), (46, 50), (41, 54)):
            blade(c, 'kro', (34, 47), (tip[0], tip[1] + s), 2.8)
        c.ellipse('koa', 35, 47, 3.6, 3)
        head(c, 28, 39, 1.18, f, True)


def stage2(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    plume(c, (40, 44, 2.6), (50, 47, 2), (57, 54 + s, 1.2), f=f)
    plume(c, (40, 42, 2.6), (51, 40, 2), (58, 43 + s, 1.2), f=f)
    claws(c, 26, 60)
    claws(c, 34, 60)
    c.tube('kro', [(26, 50 + b, 3), (26, 54, 2)], curve=False)
    c.tube('kro', [(34, 50 + b, 3), (34, 54, 2)], curve=False)
    with c.at(0, b):
        c.poly('kroa', [(21, 33), (28, 30), (38, 36), (43, 43), (38, 50), (29, 53), (22, 48), (19, 40)], smooth=True, bevel=6)
        c.tube('kroa', [(21, 26, 4.2), (23, 33, 5.4)])
        front = c.poly('kyw', [(19, 34), (25, 35), (29, 43), (26, 50), (21, 46)], smooth=True, seam='o', outline=False)
        for y in (39, 43, 47):
            c.stamp(22, y, 'a.a\n.a.')
        # ala alzada hacia atrás, con aire entre remeras
        wing(c, (30, 39), (36, 26 + s), ((43, 14 + s), (51, 16 + s), (57, 22 + s), (57, 29 + s), (51, 36 + s)), 3.3)
        head(c, 21, 26, 0.9, f)


def stage3(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f, 0, 2)
    # tres plumas que cuelgan y se rizan
    plume(c, (30, 40 + b, 2.6), (24, 48 + b, 2), (17, 51 + s * 0.5, 1.2), f=f)
    plume(c, (35, 40 + b, 2.6), (41, 48 + b, 2), (49, 50 - s * 0.5, 1.2), f=f)
    plume(c, (32, 41 + b, 2.8), (33, 49 + b, 2.1), (32, 55 - s * 0.4, 1.3), f=f)
    for side in (-1, 1):
        def at(x, y, side=side):
            return 32 + side * x, y
        wing(c, at(5, 31 + b), at(16, 17 + s), [at(*t) for t in ((15, 3.6 + s), (22.5, 5 + s), (28, 11 + s), (29.5, 20 + s), (27, 29 + s), (21, 36 + s), (13, 40 + s))], 3.7)
    with c.at(0, b):
        for side in (-1, 1):
            c.tube('ka', [(32 + side * 3, 42, 1), (32 + side * 5, 46, 1)], curve=False)
            for dx in (-2, 1):
                c.tube('ka', [(32 + side * 5, 46, 0.8), (32 + side * 5 + dx, 48, 0.7)], curve=False)
        c.poly('kroa', [(27, 25), (37, 25), (40, 33), (36, 42), (32, 45), (28, 42), (24, 33)], smooth=True, bevel=5)
        c.poly('kyw', [(28, 28), (36, 28), (37, 34), (32, 42), (27, 34)], smooth=True, seam='o', outline=False)
        for x, y in ((29, 31), (33, 31), (31, 35)):
            c.stamp(x, y, 'a.a\n.a.')
        c.tube('kroa', [(31, 21, 4), (32, 27, 4.8)])
        head(c, 31, 18, 0.95, f)
    twinkle(c, 5, 46 - s, 'y', 'w')
    twinkle(c, 58, 44 + s, 'y', 'w')
