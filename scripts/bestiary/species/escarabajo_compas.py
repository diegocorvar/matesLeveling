"""Escarabajo Compás: turquesa metálico; su cuerno es un compás de bronce que se abre al crecer."""

from ..parts import eye, skin_wing, twinkle, wave

NAME, RARITY, FLIES = 'Escarabajo Compás', 'common', False
PALETTE = {
    'k': '#0f2530', 'd': '#1b8088', 'm': '#36c4b4', 'l': '#aff7de',
    'b': '#a8622c', 'B': '#f0b860', 'w': '#fff6d6',
}


def compass(c, x, y, h, opening, f):
    """Cuerno en compás: la bisagra en la frente y dos patas con punta de acero hacia arriba."""
    s = wave(f) * 0.6
    for side in (-1, 1):
        tip = x + side * (opening + s)
        c.poly('kbB', [(x + side * 0.5 - 1.6, y), (x + side * (opening * 0.75) - 1.7, y - h * 0.62), (tip - 0.4, y - h),
                       (tip + 0.4, y - h), (x + side * (opening * 0.75) + 1.7, y - h * 0.62), (x + side * 0.5 + 1.6, y)], bevel=2)
        c.line('w', (tip, y - h), (tip - side * 0.3, y - h * 0.82))
    c.ellipse('kbB', x, y, 3, 3)
    c.stamp(round(x) - 1, round(y) - 1, 'w')


def bug_leg(c, *points, hook=1):
    """Pata de insecto: dos tramos y una garra de bronce."""
    x, y = points[-1]
    c.tube('kdm', [(*points[0], 1.9), (*points[1], 1.7)], curve=False)
    c.tube('kdm', [(*points[1], 1.7), (x, y - 3, 1.5)], curve=False)
    c.poly('kbB', [(x - 1.6, y - 3), (x + 1.6, y - 3), (x + 1.6 + hook * 1.8, y), (x - 1.6 + hook * 0.8, y)], bevel=2)


def stage1(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # cachorro redondo de lado, con la cara grande
    for x, hook in ((27, -1), (37, 1), (47, 1)):
        bug_leg(c, (x, 51), (x + hook * 2, 55), (x + hook * 2, 60), hook=hook)
    with c.at(0, b):
        shell = c.poly('kdml', [(27, 36), (36, 32), (46, 34), (53, 43), (53, 52), (44, 55), (28, 55)], smooth=True, bevel=6)
        c.line('k', (34, 34), (41, 41), (45, 54), within=shell)
        for x, y in ((48, 42), (49, 49)):
            c.stamp(x, y, 'BB\nBB')
        c.poly('kdml', [(13, 45), (16, 38), (24, 35), (32, 39), (34, 47), (30, 54), (18, 54)], smooth=True, bevel=5)
        compass(c, 23, 36, 8, 4, f)
        eye(c, 15, 43, f, '.kkk.\nkwwkk\nkwkkk\nkkkkk\n.kkk.')
        eye(c, 25, 43, f, '.kkk.\nkwwkk\nkwkkk\nkkkkk\n.kkk.')
        c.line('k', (20, 50), (22, 51), (24, 50))
        for x, side in ((17, -1), (30, 1)):
            c.stamp(x - 1, 50, 'BB')


def armor(c, x, y, k):
    """Peto de placas de bronce, por segmentos."""
    for i, w in enumerate((8, 7.4, 6.2, 4.6)):
        c.poly('kbB', [(x - w * k, y + i * 4 * k), (x + w * k, y + i * 4 * k), (x + (w - 1) * k, y + (i * 4 + 4) * k), (x - (w - 1) * k, y + (i * 4 + 4) * k)], bevel=2)


def helm(c, x, y, k, f, jaws=0):
    """Cabeza de frente: placa ancha, ojos rasgados y pinzas."""
    def at(dx, dy):
        return x + dx * k, y + dy * k
    for side in (-1, 1):
        if jaws:
            c.tube('kbB', [(*at(side * 4, 5), 1.5), (*at(side * 6.5, 8.5), 1.3), (*at(side * 2, 10.5), 0.7)])
        c.tube('kb', [(*at(side * 7, -3), 0.7), (*at(side * 12, -6 + wave(f)), 0.7), (*at(side * 14, -10 + wave(f)), 0.9)])
    c.poly('kdml', [at(-9, -2), at(-5, -7), at(5, -7), at(9, -2), at(8, 4), at(4, 7), at(-4, 7), at(-8, 4)], smooth=True, bevel=4)
    c.line('k', at(0, 2), at(0, 6))
    for side in (-1, 1):
        left = at(-7, 0)[0] if side < 0 else at(7, 0)[0] - 5
        eye(c, left, at(0, -2)[1], f, 'kkk..\nkwwkk\nkwkwk\n.kkkk', flip=side > 0)


def stage2(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # erguido, con los élitros cerrados a la espalda
    for side in (-1, 1):
        def at(x, y, side=side):
            return 32 + side * x, y
        bug_leg(c, at(5, 48), at(11, 51), at(10, 60), hook=side)
        bug_leg(c, at(9, 42 + b), at(18, 43 + b), at(20, 52), hook=side)
    with c.at(0, b):
        c.poly('kdml', [(32, 28), (43, 30), (47, 41), (42, 52), (32, 55), (22, 52), (17, 41), (21, 30)], smooth=True, bevel=6)
        armor(c, 32, 36, 0.98)
        for side in (-1, 1):
            c.tube('kdml', [(32 + side * 11, 33, 2.8), (32 + side * 18, 36, 2.4), (32 + side * 20, 30 + s * side, 1.8)])
            c.tube('kB', [(32 + side * 20, 30 + s * side, 0.8), (32 + side * 18, 26 + s * side, 0.6)], curve=False)
            c.tube('kB', [(32 + side * 20, 30 + s * side, 0.8), (32 + side * 23, 27 + s * side, 0.6)], curve=False)
        helm(c, 32, 30, 1.0, f)
        compass(c, 32, 24, 10, 6, f)


def stage3(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    for side in (-1, 1):
        def at(x, y, side=side):
            return 32 + side * x, y
        # ala membranosa y élitro levantado: tres capas con aire entre ellas
        skin_wing(c, 'kml', 'kbB', at(6, 34 + b), at(20, 25 + s), [at(29, 32 + s), at(28, 41 + s), at(22, 48 + s)], at(7, 45 + b))
        c.poly('kdml', [at(5, 33 + b), at(10, 22 + b + s), at(20, 12 + s), at(27, 12 + s), at(27, 19 + s), at(18, 28 + b + s)], smooth=True, bevel=5)
        c.line('B', at(12, 26 + b + s), at(24, 14 + s))
        bug_leg(c, at(5, 50), at(12, 52), at(12, 60), hook=side)
    with c.at(0, b):
        c.poly('kdml', [(32, 30), (42, 33), (44, 42), (39, 53), (32, 56), (25, 53), (20, 42), (22, 33)], smooth=True, bevel=5)
        armor(c, 32, 38, 1.0)
        for side in (-1, 1):
            t = s * side
            c.ellipse('kbB', 32 + side * 11, 35, 4, 3.6)
            c.tube('kdml', [(32 + side * 12, 38, 2.6), (32 + side * 18, 42, 2.4), (32 + side * 18, 48 + t, 1.8)])
            for dx in (-2, 2):
                c.tube('kB', [(32 + side * 18, 49 + t, 0.8), (32 + side * 18 + dx, 53 + t, 0.6)], curve=False)
        helm(c, 32, 31, 1.08, f, True)
        # el compás abierto, con su arco graduado
        c.tube('kB', [(25, 12, 0.7), (32, 9.6, 0.7), (39, 12, 0.7)])
        compass(c, 32, 25, 23, 9.5, f)
    twinkle(c, 11, 6 - s, 'B', 'w')
    twinkle(c, 53, 6 + s, 'B', 'w')
