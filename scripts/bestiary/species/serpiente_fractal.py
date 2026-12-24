"""Serpiente Fractal: jade y coral; su cola se enrosca en una espiral que se repite más pequeña."""

from ..brush import eye, polar, spark, wave

NAME, RARITY, FLIES = 'Serpiente Fractal', 'rare', False
PALETTE = {
    'k': '#1d5348', 'd': '#25856a', 'm': '#40bd86', 'l': '#a0ecab', 'w': '#f8f6d2',
    'r': '#c2444f', 'R': '#ff8a6b', 'y': '#ffd66e', 'n': '#15252c',
}
RAMPS = ('kdmlw', 'rR')

CURL = '''
.RRRR.
Rr..rR
R.RR.R
R.R..R
R.rRRr
Rr....
.Rr...
'''.strip()


def bands(p, inside, spots, tone='y'):
    """Triángulos anidados del lomo."""
    for x, y, size in spots:
        p.patch(inside, p.hard((x - size, y + size * 0.7), (x, y - size), (x + size, y + size * 0.7)), tone)
        if size > 2:
            p.patch(inside, p.hard((x - size * 0.45, y + size * 0.6), (x, y - size * 0.35), (x + size * 0.45, y + size * 0.6)), 'R')


def head(p, x, y, f, k=1.0, cub=False, crown=False, roar=0):
    if crown:
        for i, (dx, dy) in enumerate(((-5, -8), (-9, -5), (-10, 0))):
            p.fill(p.hard((x - 1 * k, y - 4 * k + i * 2), (x + dx * k, y + dy * k + wave(f, i * 0.1) * 0.6), (x - 4 * k, y + i * 2)), 'rR', shade=1)
    if f in (1, 2):
        tx, ty = x + (9.6 if crown else 11 if not cub else 9) * k, y + (2 + roar * 0.5) * k
        p.line('R', (tx - 2, ty), (tx + 1, ty), (tx + 2, ty - 1))
        p.px('R', (tx + 2, ty + 1))
    if roar:
        p.fill(p.hard((x - 1, y + 2 * k), (x + 8 * k, y + (3 + roar) * k), (x + 6 * k, y + (5 + roar) * k), (x - 1 * k, y + 5 * k)), 'dm', shade=1)
        p.fill(p.hard((x + 1 * k, y + 1.6 * k), (x + 9 * k, y + 1.6 * k), (x + 7 * k, y + (3 + roar) * k), (x + 1 * k, y + 3.6 * k)), 'r', shade=0)
    skull = p.fill(p.blob((x - 6 * k, y + 1), (x - 4 * k, y - 4.4 * k), (x + 2 * k, y - 5 * k), (x + 8 * k, y - 1.4 * k), (x + 9.6 * k, y + 1.2 * k), (x + 6 * k, y + 3 * k), (x - 2 * k, y + 4.4 * k)), 'dml', shade=1, shine=2)
    p.patch(skull, p.blob((x, y + 2 * k), (x + 10 * k, y + 0.8 * k), (x + 7 * k, y + 4 * k), (x, y + 5 * k)), 'w')
    if roar:
        p.px('w', (x + 7 * k, y + 3 * k), (x + 7 * k, y + 4 * k))
    p.px('n', (x + 8 * k, y - 0.6 * k))
    bands(p, skull, ((x - 1 * k, y - 4 * k, 1.8 * k),))
    if cub:
        eye(p, x + 2, y - 2, f, 'nnn\nwnn\nnnn', '...\n...\nnnn')
    else:
        eye(p, x + 2 * k, y - 2 * k, f, 'nnn\nyyn', '...\nnnn')


def neck(p, points, bright, throat):
    mask = p.fill(p.tube(*points), 'dml', shade=1, shine=1)
    p.patch(mask, p.tube(*throat), 'w')
    for x, y in bright:
        p.line('l', (x - 2, y), (x + 2, y), within=mask)
    return mask


def stage1(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # recién salida: un solo rizo y el cuello estirado
    p.fill(p.tube((20, 53, 2.8), (14, 50, 2.2), (13, 44 + s * 0.6, 1.6), (17, 41 + s, 0.8)), 'dm', shade=1)
    p.fill(p.oval(29, 53, 13, 4.8), 'kd', shade=1)
    coil = p.fill(p.tube((40, 54, 3.4), (31, 56.4, 3.6), (20, 54.6, 3.4)), 'dml', shade=1, shine=1)
    bands(p, coil, ((25, 54.4, 2), (33, 55.4, 2)))
    with p.at(0, b):
        body = p.fill(p.tube((32, 53, 3.8), (28, 47, 3.5), (33, 41, 3.3), (37, 39, 3.3)), 'dml', shade=1, shine=1)
        bands(p, body, ((27, 47, 1.8),))
        head(p, 39, 37, f, 1.12, True)


def stage2(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # cola con espiral pequeña y cuello en ese
    p.fill(p.tube((17, 51, 3.4), (9, 48, 2.8), (6, 40, 2.4), (11, 34 + s * 0.5, 2.1), (16, 38 + s * 0.6, 1.8), (13, 41.6 + s * 0.6, 1.2)), 'dml', shade=1, shine=1)
    p.fill(p.oval(29, 49, 17, 5.6), 'kd', shade=1)
    a = p.fill(p.tube((45, 48, 4), (32, 51, 4.6), (15, 50, 4.2)), 'dm', shade=1)
    bands(p, a, ((22, 49.6, 2.2), (31, 50, 2.2)))
    c = p.fill(p.tube((49, 53, 4), (33, 56, 4.4), (13, 54.6, 4)), 'dml', shade=1, shine=1)
    bands(p, c, ((20, 54, 2.6), (29, 55, 2.6), (38, 54.6, 2.6)))
    with p.at(0, b):
        body = neck(p, ((35, 49, 5), (28, 41, 4.8), (31, 32, 4.4), (40, 28, 4), (42, 24, 3.8)), (), ((41, 48, 2.4), (33.6, 41, 2.2), (36, 34, 2), (44, 30, 1.8)))
        bands(p, body, ((26, 42, 2.4), (28, 34, 2.4), (34, 28, 2.2)))
        head(p, 44, 23, f, 1.16)


def spiral(cx, cy, r, turns, start, w, steps=22):
    """Puntos de una espiral que se cierra, cada vez más delgada."""
    out = []
    for i in range(steps + 1):
        t = i / steps
        x, y = polar(cx, cy, r * (1 - t * 0.86), start + turns * 360 * t)
        out.append((x, y, w * (1 - t * 0.72)))
    return out


def stage3(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # la cola dibuja la gran espiral; de ella nacen otras dos
    with p.at(0, round(s * 0.6)):
        p.fill(p.tube(*spiral(17.4, 24, 11.4, 1.7, 100, 3.6), curved=False), 'dml', shade=1, shine=1)
        p.stamp(26, 5, CURL)
        p.stamp(5, 7, CURL, True)
        p.px('y', (17, 24), (18, 24))
    p.fill(p.tube((14, 36, 3.8), (8, 41, 4), (9, 48, 4.2)), 'dm', shade=1)
    p.fill(p.oval(29, 48, 19, 6), 'kd', shade=1)
    a = p.fill(p.tube((48, 46, 4.4), (33, 50, 5), (12, 48, 4.6)), 'dm', shade=1)
    bands(p, a, ((20, 48, 2.6), (30, 49, 2.6)))
    c = p.fill(p.tube((53, 52.4, 4.6), (34, 55, 5), (10, 53.6, 4.6)), 'dml', shade=1, shine=1)
    bands(p, c, ((17, 53, 3.2), (28, 54, 3.2), (39, 53.6, 3.2)))
    with p.at(0, b):
        body = neck(p, ((38, 48, 6), (31, 40, 5.8), (36, 30, 5.4), (46, 25, 5), (46, 17, 4.6)), (), ((46, 48, 3), (38, 40, 2.8), (42, 33, 2.6), (51.6, 26, 2.4), (51, 18, 1.8)))
        bands(p, body, ((28, 41, 2.8), (32, 32, 2.8), (40, 25.6, 2.6)))
        head(p, 48, 14, f, 1.2, False, True, 1.4)
    spark(p, 59, 34 - s, 'y', 'w')
