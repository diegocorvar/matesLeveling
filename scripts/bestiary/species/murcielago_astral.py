"""Murciélago Astral: lila y crema con yemas coral; en las alas lleva su constelación."""

from ..parts import blade, eye, horn, skin_wing, twinkle, wave

NAME, RARITY, FLIES = 'Murciélago Astral', 'rare', {2, 3}
PALETTE = {
    'k': '#1e1638', 'd': '#8a76c4', 'm': '#cdbdf0', 'l': '#fff3e2',
    'n': '#4f42b5', 'N': '#7c6df0', 'y': '#ffe08a', 'c': '#ff7a6b',
}


def ears(c, x, y, k, f, spread=8, tall=15):
    for side in (-1, 1):
        t = wave(f, 0.1) * 0.6
        c.poly('kdml', [(x + side * 2 * k, y - 5 * k), (x + side * spread * k, y - tall * k + t), (x + side * (spread + 5) * k, y - (tall - 5) * k + t), (x + side * 9 * k, y - 1 * k)], bevel=3)
        c.poly('kc', [(x + side * 4.4 * k, y - 6 * k), (x + side * (spread + 0.6) * k, y - (tall - 4) * k + t), (x + side * (spread + 2) * k, y - (tall - 7) * k + t), (x + side * 7.6 * k, y - 4 * k)], outline=False, seam='d')


def face(c, x, y, k, f, cub=False):
    """Cara crema en corazón, con naricita coral, colmillos y luna en la frente."""
    c.ellipse('kdml', x, y, 10 * k, 8.8 * k)
    c.poly('kl', [(x, y - 3 * k), (x + 5 * k, y - 5 * k), (x + 8 * k, y), (x + 5 * k, y + 6 * k), (x, y + 7.4 * k), (x - 5 * k, y + 6 * k), (x - 8 * k, y), (x - 5 * k, y - 5 * k)], smooth=True, seam='d', outline=False)
    big = '.kkk.\nkwwkk\nkwkkk\nkkkNk\n.kkk.'.replace('w', 'l')
    sharp = 'kk...\nkkkk.\nkylkk\nkkykk\n.kkk.'
    for side in (-1, 1):
        left = round(x + side * 4.6 * k - 2.5)
        eye(c, left, round(y - 3 * k), f, big if cub else sharp, flip=side > 0 and not cub)
    c.stamp(round(x) - 1, round(y + 2.4 * k), 'cc')
    c.line('k', (x - 3, y + 4.6 * k), (x - 1, y + 5.4 * k), (x, y + 5.4 * k), (x + 2, y + 4.6 * k))
    c.stamp(round(x) - 3, round(y + 5.6 * k), 'l' if not cub else '.')
    c.stamp(round(x) + 2, round(y + 5.6 * k), 'l' if not cub else '.')


def wing(c, side, root, wrist, tips, hip, stars, f):
    def at(p):
        return 32 + side * p[0], p[1]
    skin_wing(c, 'knN', 'kdm', at(root), at(wrist), [at(t) for t in tips], at(hip))
    lit = [tuple(round(v) for v in at(p)) for p in stars]
    for i, (x, y) in enumerate(lit):
        c.stamp(x, y, 'l' if (i + f) % 3 == 0 else 'y')
    # yemas coral en la punta de cada dedo y el pulgar
    for tip in tips:
        x, y = at(tip)
        c.stamp(round(x) - 3, round(y) - 2, '..kk..\n.kcck.\nkcccck\n.kcck.\n..kk..')
    x, y = at(wrist)
    c.tube('kc', [(x, y - 1, 1.2), (x + side, y - 4, 0.8)], curve=False)


def stage1(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    for side in (-1, 1):
        c.ellipse('kc', 32 + side * 4, 59, 3, 2)
        # alitas recogidas, con tres dedos
        wing(c, side, (6, 47 + b), (15, 43 + b + s), ((20, 50 + b + s), (17, 55 + b + s), (12, 57 + b)), (6, 55 + b), ((14, 49 + b),), f)
    with c.at(0, b):
        c.ellipse('kdml', 32, 51, 8.5, 7)
        c.poly('kl', [(27, 47), (37, 47), (37, 52), (32, 57), (27, 52)], smooth=True, seam='d', outline=False)
        ears(c, 32, 41, 1.0, f, 7, 13)
        face(c, 32, 41, 1.02, f, True)


def stage2(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f, 0, 2)
    for side in (-1, 1):
        wing(c, side, (6, 32 + b), (17, 21 + s), ((27, 24 + s), (26.5, 36 + s), (18, 43 + s)), (5, 44 + b),
             ((16, 27 + s), (22, 26 + s), (23, 32 + s), (17, 35 + s)), f)
        c.tube('kdm', [(32 + side * 3, 46 + b, 2), (32 + side * 4, 52 + b, 1.4)])
        c.ellipse('kc', 32 + side * 4, 54 + b, 2.2, 1.7)
    with c.at(0, b):
        c.tube('kdml', [(32, 34, 6.6), (32, 42, 6), (32, 47, 3.4)])
        # pechera de mechones
        for tip in ((27, 41), (32, 45), (37, 41)):
            blade(c, 'kl', (32, 33), tip, 2.8)
        ears(c, 32, 27, 0.88, f, 8, 15)
        face(c, 32, 27, 0.92, f)


def stage3(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f, 0, 2)
    for side in (-1, 1):
        wing(c, side, (6, 30 + b), (16, 12 + s), ((26, 7 + s), (27.5, 21 + s), (27, 35 + s), (19, 46 + s)), (5, 44 + b),
             ((16, 18 + s), (22, 13 + s), (24, 21 + s), (17, 27 + s), (23, 31 + s), (16, 37 + s)), f)
    with c.at(0, b):
        # cola con luna
        c.tube('kdm', [(32, 46, 2.4), (33, 52, 1.6), (31, 55, 1.1)])
        c.poly('ky', [(27, 53), (29, 57), (33, 57.6), (36, 53), (32, 55)], bevel=2)
        for side in (-1, 1):
            c.tube('kdml', [(32 + side * 4, 43, 2.8), (32 + side * 7, 48, 2), (32 + side * 7, 51, 1.6)])
            for dx in (-2, 0, 2):
                c.stamp(round(32 + side * 7 + dx - (side > 0)), 53, 'c\nc')
        c.tube('kdml', [(32, 32, 7.4), (32, 40, 6.6), (32, 46, 3.6)])
        for tip in ((25, 39), (39, 39), (28, 44), (36, 44), (32, 48)):
            blade(c, 'kl', (32, 31), tip, 2.8)
        # collar de noche con su estrella
        c.poly('kNy', [(32, 32), (36, 35.5), (32, 40), (28, 35.5)], bevel=2)
        ears(c, 32, 24, 0.94, f, 8, 18)
        face(c, 32, 24, 0.96, f)
        # luna creciente en la frente
        c.stamp(29, 14, 'ky..yk\nkyyyyk\n.kyyk.')
    twinkle(c, 4, 52 - s, 'y', 'l')
    twinkle(c, 59, 53 + s, 'y', 'l')
