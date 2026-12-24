"""Murciélago Astral: una bola de crema y lavanda que flota; yemas coral y constelaciones en las alas."""

from ..brush import eye, wave, web

NAME, RARITY, FLIES = 'Murciélago Astral', 'rare', True
PALETTE = {
    'k': '#4a3a78', 'd': '#8f76bd', 'm': '#bfa4dc', 'l': '#ffeccf', 'w': '#fffaf0',
    'c': '#ff7a70', 'r': '#b8405c', 'n': '#2c1a3e', 'y': '#ffe08a',
}
RAMPS = ('kdmlw', 'rc')


def ears(p, x, y, k, f, tall=11):
    for dx, lean, tones in ((-6, -3.4, 'dm'), (6, 3.4, 'ml')):
        tip = (x + (dx + lean) * k, y - tall * k + wave(f, 0.1) * 0.6)
        ear = p.fill(p.blob((x + (dx - 4.4) * k, y + 3), (x + (dx + lean - 3.4) * k, y - tall * 0.5 * k), tip, (x + (dx + lean + 3.4) * k, y - tall * 0.5 * k), (x + (dx + 4.4) * k, y + 2)), tones, shade=1)
        p.patch(ear, p.blob((x + (dx - 1.4) * k, y + 1), (x + (dx + lean - 0.8) * k, y - tall * 0.5 * k), (x + (dx + lean) * k, y - tall * 0.8 * k), (x + (dx + 1.6) * k, y)), 'c' if dx > 0 else 'r')


def face(p, x, y, f):
    """Antifaz coral en dos lóbulos, hocico chato y ojos grandes; mira un poco a la derecha."""
    p.fill(p.oval(x - 3.6, y - 1, 3.8, 3.6) | p.oval(x + 3.8, y - 1, 3.6, 3.4) | p.oval(x + 0.6, y + 2, 3.4, 2.4), 'rc', shade=1, seam=False)
    for dx in (-5, 3):
        eye(p, x + dx, y - 2, f, 'nnn\nwnn\nnnn', '...\nnnn')
    p.stamp(x, y + 1, 'nn')
    p.px('w', (x - 1, y + 5), (x + 2, y + 5))


def pads(p, points, r=1.7):
    """Yemas coral con su aro claro."""
    for x, y in points:
        x, y = round(x), round(y)
        if r < 1.3:
            p.stamp(x - 1, y - 1, '.ll.\nlccl\nlccl\n.ll.')
        else:
            p.stamp(x - 2, y - 2, '.lll.\nlcccl\nlcccl\nlcccl\n.lll.')


def feet(p, x, y, f):
    """Patitas recogidas, cada una para su lado."""
    s = wave(f, 0.3) * 0.6
    for dx, reach in ((0, 0), (6, 3)):
        p.fill(p.tube((x + dx, y, 1.8), (x + dx + reach, y + 4 + s, 1.2), curved=False), 'dm', shade=1)
        for t in (-1.6, 0.6, 2.4):
            p.line('c', (x + dx + reach, y + 5 + s), (x + dx + reach + t, y + 7 + s))


def stage1(p, f):
    b, s = (0, 1, 2, 1)[f], wave(f)
    with p.at(0, b):
        web(p, (24, 40), (15, 33 + s * 2), ((8, 38 + s * 2.5), (10, 44 + s * 2), (17, 46 + s)), (26, 48), 'dm', 'kl')
        pads(p, ((8, 38 + s * 2.5), (10, 45 + s * 2), (17, 47 + s)), 1.1)
        feet(p, 28, 51, f)
        web(p, (41, 41), (50, 35 + s * 2), ((57, 40 + s * 2.5), (55, 46 + s * 2), (48, 48 + s)), (40, 49), 'ml', 'dl')
        pads(p, ((57, 40 + s * 2.5), (55, 47 + s * 2), (48, 49 + s)), 1.1)
        ears(p, 33, 35, 0.8, f, 11)
        body = p.fill(p.oval(33, 42, 11.4, 11), 'dml', shade=4, shine=0)
        p.patch(body, p.oval(34, 39, 9, 7.6), 'l')
        p.patch(body, p.blob((26, 38), (29, 33), (35, 32), (30, 36)), 'w')
        face(p, 35, 41, f)


def stage2(p, f):
    b, s = (0, 1, 2, 1)[f], wave(f)
    with p.at(0, b):
        far = web(p, (25, 32), (15, 13 + s * 2), ((5, 23 + s * 3), (4, 34 + s * 2.4), (13, 40 + s * 1.4)), (24, 42), 'dm', 'kl')
        pads(p, ((5, 24 + s * 3), (4, 35 + s * 2.4), (13, 41 + s * 1.4)), 1.4)
        # cola corta y rizada
        p.fill(p.tube((28, 45, 3), (24, 51, 2.4), (28, 55, 1.8), (32, 53 + s, 1.3)), 'dm', shade=1)
        feet(p, 32, 45, f)
        near = web(p, (41, 33), (50, 14 + s * 2), ((60, 25 + s * 3), (59, 36 + s * 2.4), (51, 42 + s * 1.4)), (41, 43), 'ml', 'dl')
        pads(p, ((60, 26 + s * 3), (59, 37 + s * 2.4), (51, 43 + s * 1.4)), 1.4)
        p.px('y', (54, 24 + s * 2), (52, 31 + s * 2), within=near)
        ears(p, 33, 26, 0.95, f, 13)
        body = p.fill(p.oval(33, 35, 12, 12), 'dml', shade=4, shine=0)
        p.patch(body, p.oval(34.4, 31.6, 9.6, 8.4), 'l')
        p.patch(body, p.blob((25, 31), (28, 25), (35, 24), (29, 29)), 'w')
        p.tufts('m', ((30, 40), (35, 42), (39, 39)), body)
        face(p, 35, 33, f)


def stage3(p, f):
    b, s = (0, 1, 2, 1)[f], wave(f)
    with p.at(0, b):
        far = web(p, (25, 28), (16, 6 + s * 2), ((4.6, 14 + s * 3), (4, 27 + s * 3), (8, 37 + s * 2), (17, 41 + s)), (25, 38), 'kd', 'nm')
        for i, (x, y) in enumerate(((13, 15), (8, 21), (13, 27), (18, 33))):
            p.px('w' if (i + f) % 4 == 0 else 'y', (x, y + s * 2), within=far)
        pads(p, ((5, 15 + s * 3), (4.6, 28 + s * 3), (8, 38 + s * 2), (17, 42 + s)), 1.4)
        # cola larga que acaba en luna
        p.fill(p.tube((27, 41, 3.6), (22, 48, 3), (25, 55, 2.4), (32, 56 + s * 0.6, 1.8)), 'kdm', shade=1)
        p.fill(p.oval(36, 55 + s * 0.6, 4, 4) & ~p.oval(34, 53.6 + s * 0.6, 3.4, 3.4), 'y', shade=0)
        feet(p, 32, 42, f)
        near = web(p, (41, 29), (49, 6 + s * 2), ((59, 15 + s * 3), (59, 28 + s * 3), (56, 38 + s * 2), (48, 42 + s)), (41, 39), 'dm', 'kl')
        lit = [(52, 15), (56, 21), (51, 25), (55, 31), (48, 33)]
        for a, z in zip(lit[:-1], lit[1:]):
            p.line('d', (a[0], a[1] + s * 2), (z[0], z[1] + s * 2), within=near)
        for i, (x, y) in enumerate(lit):
            p.px('w' if (i + f) % 4 == 1 else 'y', (x, y + s * 2), within=near)
        pads(p, ((58.6, 16 + s * 3), (58.6, 29 + s * 3), (56, 39 + s * 2), (48, 43 + s)), 1.4)
        ears(p, 33, 21, 1.05, f, 15)
        body = p.fill(p.oval(33, 31, 12.4, 12.6), 'dml', shade=4, shine=0)
        p.patch(body, p.oval(34.6, 27.6, 10, 9), 'l')
        p.patch(body, p.blob((25, 27), (28, 21), (35, 20), (29, 25)), 'w')
        p.tufts('m', ((29, 36), (34, 39), (39, 36)), body)
        face(p, 35, 29, f)
        # luna en la frente
        p.stamp(34, 20, 'y..y\nyyyy\n.yy.')
