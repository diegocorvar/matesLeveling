"""Can Tricéfalo: carmesí y bronce; de cachorro con tres cabezas curiosas a cerbero guardián."""

from ..parts import blade, eye, flame, horn, leg, wave

NAME, RARITY, FLIES = 'Can Tricéfalo', 'rare', False
PALETTE = {
    'k': '#2a0c18', 'd': '#9c2437', 'm': '#dc4a4e', 'l': '#ff9f86',
    'b': '#a8642c', 'B': '#f0b867', 'w': '#fff3d8', 'r': '#ff2e6a',
}


def pup(c, x, y, k, f, side=0, late=0):
    """Cabeza de cachorro: orejas caídas, ojos grandes y hocico de bronce. side la gira."""
    def at(dx, dy):
        return x + dx * k, y + dy * k
    c.ellipse('kdml', x, y, 9.5 * k, 8.5 * k)
    for turn in (-1, 1):
        c.poly('kdm', [at(turn * 5, -8), at(turn * 10, -8), at(turn * 13, 0), at(turn * 10, 5), at(turn * 8, -1)], smooth=True, bevel=3)
    big = k > 0.9
    c.ellipse('kbB', *at(side * 3, 4.6), (4.6 if big else 3.8) * k, (3.6 if big else 2.8) * k)
    nose = at(side * 3.6, 1.6 if big else 2.6)
    c.stamp(round(nose[0]) - 1, round(nose[1]), 'kkk\n.k.' if big else 'kk')
    if big:
        c.line('k', at(-2, 5), at(0, 6), at(2, 5))
    phase = (f + late) % 4
    art = '.kkk.\nkwwkk\nkwkkk\nkkkkk\n.kkk.' if big else '.kk.\nkwkk\nkkkk\n.kk.'
    size = 5 if big else 4
    for turn in (-1, 1):
        px = at(side * 2.6 + turn * 4.2, 0)[0] - size / 2
        eye(c, px, at(0, -3.5)[1], phase, art)


def front(c, x, y, k, f):
    """Cabeza central, de frente: ceño marcado, hocico corto de bronce y colmillos."""
    def at(dx, dy):
        return x + dx * k, y + dy * k
    for side in (-1, 1):
        c.poly('kdm', [at(side * 2.6, -6), at(side * 8.4, -15), at(side * 10.4, -1)], bevel=2)
        c.poly('kB', [at(side * 6, -7), at(side * 7.8, -11.4), at(side * 8.6, -5)], outline=False, seam=None)
        for tip in ((14, 3), (11, 9)):
            blade(c, 'kdm', at(side * 6, 1), at(side * tip[0], tip[1]), 2.8 * k)
    c.poly('kdml', [at(-9.6, -2), at(-6, -8), at(6, -8), at(9.6, -2), at(9, 5), at(5, 9), at(-5, 9), at(-9, 5)], smooth=True, bevel=5)
    c.line('k', at(0, -8), at(0, -5))
    c.poly('kbB', [at(-2.6, 0.6), at(2.6, 0.6), at(5.6, 5), at(4.6, 9.4), at(-4.6, 9.4), at(-5.6, 5)], smooth=True, bevel=3)
    c.stamp(round(x) - 2, round(at(0, 1)[1]), 'kkkkk\nkwkkk\n.kkk.')
    c.line('k', at(-4, 7), at(0, 6), at(4, 7))
    for side in (-1, 1):
        fang = at(side * 3.2, 8)
        c.stamp(round(fang[0]), round(fang[1]), 'w\nw')
        left = at(-8.4, 0)[0] if side < 0 else at(8.4, 0)[0] - 6
        eye(c, left, at(0, -4.6)[1], f, 'kkk...\nkkkkk.\nkrrwkk\nkkrrk.\n.kkk..', '......\nkkk...\n.kkkkk\n......\n......', flip=side > 0)


def profile(c, x, y, k, f, side, late=0):
    """Cabeza lateral, de perfil y mirando hacia fuera, con las fauces abiertas."""
    def at(dx, dy):
        return x - side * dx * k, y + dy * k
    c.poly('kdm', [at(5, -5), at(11, -12), at(9, 0)], bevel=2)
    c.poly('kbB', [at(3, 4), at(-5, 7.4), at(-9, 8), at(-8, 10.6), at(-2, 11), at(4, 8)], smooth=True, bevel=2.5)
    c.poly('kr', [at(1, 3), at(-8, 3), at(-7, 7), at(-1, 7)], bevel=2)
    c.poly('kdml', [at(-3, -5), at(2, -7.5), at(8, -4), at(9, 3), at(5, 9), at(-1, 5)], smooth=True, bevel=5)
    c.poly('kdml', [at(1, -4), at(-5, -3), at(-11, -2), at(-12.6, 0.4), at(-11, 3.4), at(-4, 4), at(1, 3)], smooth=True, bevel=3)
    c.poly('kB', [at(-3, 1.6), at(-11.4, 1), at(-11, 3.4), at(-4, 4)], outline=False, seam=None)
    nose = at(-11.4, -1.6)
    c.stamp(round(nose[0]) - 1, round(nose[1]) - 1, 'kkk\nkkk')
    for dx in (-9, -5):
        fang = at(dx, 4)
        c.stamp(round(fang[0]), round(fang[1]), 'w\nw')
    c.poly('kdml', [at(1, -6), at(3.6, -14), at(7.5, -4)], bevel=2)
    left = at(-4, 0)[0] if side < 0 else at(-4, 0)[0] - 5
    eye(c, left, at(0, -5)[1], (f + late) % 4, 'kkk..\nkkkkk\nkrrwk\n.kkkk', '.....\nkkk..\n..kkk\n.....', flip=side > 0)


def collar(c, x1, y1, x2, y2, studs=()):
    c.tube('kbB', [(x1, y1, 1.5), ((x1 + x2) / 2, (y1 + y2) / 2 + 1.4, 1.7), (x2, y2, 1.5)])
    for x, y in studs:
        c.stamp(round(x), round(y), 'w')


def stage1(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    c.tube('kdml', [(40, 55, 2.6), (47, 57, 2.4), (52, 53 + s, 2), (51, 49 + s, 1.2)])
    c.ellipse('kdml', 32, 54, 10.5, 7.5)
    c.ellipse('kB', 32, 55, 5, 6, seam='b')
    for side in (-1, 1):
        leg(c, 'kdml', (32 + side * 8, 53, 3), (32 + side * 8, 58, 2.4), w=4, h=3.4, shift=0)
    with c.at(0, b):
        for side in (-1, 1):
            c.tube('kdm', [(32 + side * 6, 50, 3.4), (32 + side * 13, 47, 3)])
    pup(c, 15.5, 43 + (f in (1, 2)), 0.82, f, -1, 1)
    pup(c, 48.5, 43 + (f in (2, 3)), 0.82, f, 1, 2)
    with c.at(0, b):
        collar(c, 26, 47, 38, 47)
        pup(c, 32, 37.5, 1.02, f)


def body_legs(c, xs, r, y, b, near):
    for x, side in xs:
        ramp = 'kdml' if near else 'kd'
        leg(c, ramp, (x - side, y + b, r * 1.6), (x + side * 1.5, y + 8, r), (x, 58, r * 0.85), w=r + 2.2, h=4, toes=3 if near else 0, claw='w' if near else None, shift=side * 0.8)


def stage2(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    c.tube('kdml', [(42, 48, 2.6), (51, 50, 2.4), (57, 45 + s, 2), (56, 38 + s, 1)])
    body_legs(c, ((21, -1), (43, 1)), 2.4, 46, b, False)
    with c.at(0, b):
        c.poly('kdml', [(19, 38), (26, 34), (38, 34), (45, 38), (44, 48), (38, 52), (26, 52), (20, 48)], smooth=True, bevel=6)
        for side in (-1, 1):
            c.tube('kdml', [(32 + side * 8, 42, 4.6), (32 + side * 15, 36, 4)])
    body_legs(c, ((25, -1), (39, 1)), 2.7, 46, b, True)
    profile(c, 14, 32 + (f == 1), 0.88, f, -1, 1)
    profile(c, 50, 32 + (f == 2), 0.88, f, 1, 2)
    with c.at(0, b):
        chest = c.poly('kB', [(27, 38), (37, 38), (36, 45), (32, 49), (28, 45)], smooth=True, seam='b')
        c.line('b', (29, 44), (32, 46), (35, 44), within=chest)
        collar(c, 25, 37, 39, 37, ((28, 38), (32, 39), (36, 38)))
        front(c, 32, 26.4, 0.9, f)


def stage3(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # cola que arde
    c.tube('kdml', [(44, 46, 3), (53, 51, 2.6), (57, 47 + s, 2)])
    flame(c, 'krB', (57, 49 + s), (58 - s, 38 + s), 3.2, f)
    body_legs(c, ((15, -1), (49, 1)), 3, 43, b, False)
    with c.at(0, b):
        # melena de llamas entre los cuellos
        for side in (-1, 1):
            for x, y, p in ((12, 9, 0.0), (17, 14, 0.2)):
                flame(c, 'krB', (32 + side * x * 0.8, 30), (32 + side * x, y + wave(f, p)), 3.6, f, p)
        c.poly('kdml', [(14, 36), (22, 29), (42, 29), (50, 36), (49, 46), (42, 51), (22, 51), (15, 46)], smooth=True, bevel=7)
        for side in (-1, 1):
            c.tube('kdml', [(32 + side * 10, 38, 5.6), (32 + side * 17, 29, 4.6)])
    body_legs(c, ((22, -1), (42, 1)), 3.5, 43, b, True)
    for x in (22, 42):
        c.poly('kbB', [(x - 4.6, 51), (x + 4.6, 51), (x + 4, 55), (x - 4, 55)], bevel=2)
        c.stamp(x - 1, 53, 'ww')
    profile(c, 14, 25 + (f == 1), 0.92, f, -1, 1)
    profile(c, 50, 25 + (f == 2), 0.92, f, 1, 2)
    with c.at(0, b):
        chest = c.poly('kB', [(25, 34), (39, 34), (38, 43), (32, 49), (26, 43)], smooth=True, seam='b')
        for y in (40, 44):
            c.line('b', (27, y), (32, y + 2), (37, y), within=chest)
        collar(c, 23, 33, 41, 33, ((26, 34), (38, 34)))
        c.poly('krB', [(32, 32), (35.5, 36), (32, 40), (28.5, 36)], bevel=2)
        for side in (-1, 1):
            horn(c, 'kbB', (32 + side * 4, 11, 2.2), (32 + side * 7, 6, 1.8), (32 + side * 4, 1.8, 0.7), rings=1)
        front(c, 32, 19, 1.0, f)
