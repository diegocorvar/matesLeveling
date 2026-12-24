"""Búho de Papiro: plumaje de pergamino con tinta en las puntas; adulto, planea con las garras por delante."""

from ..brush import curve, quill, shag, wave, wing

NAME, RARITY, FLIES = 'Búho de Papiro', 'common', {3}
PALETTE = {
    'k': '#6a4028', 'd': '#a8703f', 'm': '#d9a869', 'l': '#f3d9a0', 'w': '#fff6dc',
    'n': '#2c1c30', 'a': '#ffb81f', 'i': '#4a6aa8',
}
RAMPS = ('kdmlw',)


def face(p, x, y, f, k=1.0, tuft=5):
    """Cabeza ancha a tres cuartos: disco claro en dos lóbulos, cejas en uve y pico corto."""
    for side, dx, tones in ((-1, -6.4, 'dm'), (1, 6.4, 'km')):
        p.fill(p.hard((x + dx * 0.35 * k, y - 6 * k), (x + dx * k + side * 2.4, y - 5.6 * k - tuft), (x + dx * 1.3 * k, y - 1 * k)), tones, shade=1)
    skull = p.fill(p.blob((x - 9.6 * k, y), (x - 6.6 * k, y - 6.6 * k), (x, y - 7.4 * k), (x + 7 * k, y - 6.4 * k), (x + 9.4 * k, y), (x + 6 * k, y + 6.6 * k), (x, y + 7.6 * k), (x - 6.4 * k, y + 6.6 * k)), 'dml', shade=2, shine=1)
    lobes = p.oval(x - 3.4 * k, y + 0.8 * k, 4.8 * k, 5 * k) | p.oval(x + 5 * k, y + 0.8 * k, 4 * k, 4.8 * k)
    p.patch(skull, lobes, 'w')
    p.patch(skull, p.hard((x - 1, y - 8 * k), (x + 3, y - 8 * k), (x + 1.4, y - 0.5)), 'd')
    if f == 3:
        p.line('k', (x - 5, y + 1), (x - 2, y + 1))
        p.line('k', (x + 4, y + 1), (x + 6, y + 1))
    else:
        p.stamp(x - 5, y - 1, 'aaaa\nanna\nanwa\naaaa')
        p.stamp(x + 4, y - 1, 'aaa\nnna\nnwa\naaa')
    p.stamp(x + 1, y + 2 * k, 'aa\naa\n.a')
    return skull


def flecks(p, body, spots):
    for x, y in spots:
        p.px('d', (x, y), (x + 1, y + 1), (x + 2, y), within=body)


def toes(p, x, y=60):
    p.line('a', (x - 1, y), (x + 3, y))
    p.px('a', (x, y - 1), (x + 1, y - 1), (x + 2, y - 1))
    p.px('n', (x + 3, y), (x + 1, y))


def stage1(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # pelusa redonda que se inclina a un lado
    quill(p, 'kd', (25, 53), (17, 58), 2.6)
    toes(p, 28)
    toes(p, 35)
    with p.at(0, b):
        body = p.fill(p.hard(shag(curve((21, 52), (21, 45), (26, 40)), 1.2, 2.6, -0.2), curve((38, 40), (43, 46), (42, 53), (37, 58)), curve((27, 58), (21, 53))), 'dml', shade=3, shine=1)
        p.patch(body, p.blob((30, 46), (39, 45), (42, 51), (38, 57), (31, 56)), 'l')
        flecks(p, body, ((33, 50), (37, 50), (35, 53)))
        # alita que se despega del cuerpo
        p.fill(p.hard((26, 45), (29, 49), shag(curve((28, 55), (22, 57 - s), (17, 54 - s)), 1.4, 2.6, 0), (20, 48)), 'kdm', shade=1, shine=1)
        face(p, 33, 39, f, 0.98, 3)


def stage2(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # de pie y de frente, ensaya el vuelo: las dos alas a medio abrir, en uve
    with p.at(-2, 0):
        for tip in ((30, 59), (40, 59), (35, 60)):
            quill(p, 'kd', (35, 46), tip, 2.6)
        with p.at(0, b):
            wing(p, (28, 34), (19, 28 + s), ((11, 19 + s), (7.4, 24 + s), (6.6, 30 + s), (8, 36 + s), (12, 42 + s)), ((19, 46 + s * 0.5), (26, 47)), 'kd', 'd', 'm', w=2)
            near = wing(p, (42, 34), (51, 28 + s), ((59, 19 + s), (62.6, 24 + s), (63, 30 + s), (62, 36 + s), (58, 42 + s)), ((51, 46 + s * 0.5), (44, 47)), 'dm', 'm', 'l', w=2)
            for a, z in (((48, 33), (53, 29)), ((48, 37), (54, 34)), ((48, 41), (52, 39))):
                p.line('i', (a[0], a[1] + s * 0.4), (z[0], z[1] + s * 0.7), within=near)
            body = p.fill(p.hard(curve((26, 46), (26, 36), (30, 29)), curve((41, 29), (45, 37), (44, 47), (36, 55)), curve((30, 53), (26, 47))), 'dml', shade=3, shine=1)
            p.patch(body, p.blob((30, 33), (41, 33), (42, 43), (36, 52), (30, 45)), 'l')
            flecks(p, body, ((32, 38), (36, 38), (34, 42), (38, 42), (32, 46), (36, 46)))
            for x in (31, 39):
                p.fill(p.tube((x, 50, 2.8), (x, 56, 1.8), curved=False), 'dm', shade=1)
            face(p, 35, 24, f, 1.06, 6)
        toes(p, 30)
        toes(p, 39)


def stage3(p, f):
    b, s = (0, 1, 1, 0)[f], wave(f)
    lift = (0, 2, 0, -2)[f]
    # cola abierta
    for tip in ((17, 53), (21, 57 + s * 0.5), (27, 58 + s * 0.5)):
        quill(p, 'kd', (28, 41 + b), tip, 2.9)
    wing(p, (28, 28 + b), (16, 15 + lift), ((9, 5 + lift), (4, 10 + lift), (2.4, 17 + lift), (2.4, 24 + lift), (5, 31 + lift), (10, 37 + lift * 0.6)), ((17, 40), (25, 42 + b)), 'kd', 'd', 'm', w=2.3)
    with p.at(0, b):
        body = p.fill(p.hard(curve((26, 42), (26, 31), (32, 24)), curve((42, 25), (45, 33), (41, 42), (34, 48)), curve((29, 47), (26, 43))), 'dml', shade=3, shine=1)
        p.patch(body, p.blob((33, 28), (43, 28), (42, 38), (36, 46), (31, 41)), 'l')
        flecks(p, body, ((34, 33), (38, 33), (36, 37), (40, 36), (35, 41)))
        # garras al frente
        for x, y in ((35, 44), (41, 41)):
            p.fill(p.tube((x, y, 2.8), (x + 4, y + 5, 1.8), curved=False), 'dm', shade=1)
            for dx, dy in ((4, 2), (3, 4), (0, 4)):
                p.line('a', (x + 4, y + 6), (x + 4 + dx, y + 6 + dy))
                p.px('n', (x + 4 + dx, y + 6 + dy))
    near = wing(p, (41, 29 + b), (50, 14 + lift), ((55, 3.4 + lift), (60, 8 + lift), (62, 15 + lift), (61.6, 22 + lift), (59, 29 + lift), (54, 35 + lift * 0.6)), ((50, 38), (44, 40 + b)), 'dm', 'm', 'l', w=2.3)
    for a, z in (((47, 25), (53, 20)), ((47, 29), (54, 25)), ((47, 33), (52, 30))):
        p.line('i', (a[0], a[1] + lift * 0.4), (z[0], z[1] + lift * 0.7), within=near)
    with p.at(0, b):
        face(p, 35, 20, f, 1.08, 8)
