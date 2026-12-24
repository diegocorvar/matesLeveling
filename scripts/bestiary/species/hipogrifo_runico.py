"""Hipogrifo Rúnico: crema y castaño, con penachos largos como orejas y runas que brillan en el ala."""

from ..brush import curve, eye, leg, quill, shag, wave, wing

NAME, RARITY, FLIES = 'Hipogrifo Rúnico', 'epic', False
PALETTE = {
    'k': '#5c2f2a', 'd': '#925236', 'm': '#c48350', 'l': '#e6bd8c', 's': '#cdb8a4', 'i': '#f6ead4', 'w': '#fffdf4',
    'n': '#2b1a2c', 'y': '#ffb733',
}
RAMPS = ('kdml', 'dsiw')


def head(p, x, y, f, k=1.0, plume=13, cub=False):
    """Águila de perfil: dos penachos con el revés castaño, ceja y pico en gancho."""
    s = wave(f, 0.15)
    for dx, lean, tones in ((1, -0.35, 'km'), (-3, -0.75, 'si')):
        root, tip = (x + dx * k, y - 3 * k), (x + dx * k + lean * plume, y - 4 * k - plume * (0.95 + lean * 0.3) + s * 0.6)
        ear = quill(p, tones, root, tip, 2.7 * k, shade=1, belly=0.5)
        if tones == 'si':
            p.line('m', (x + (dx + lean * 3) * k, y - 7 * k), ((root[0] + tip[0] * 3) / 4, (root[1] + tip[1] * 3) / 4), within=ear)
    skull = p.fill(p.blob((x - 5.4 * k, y + 1), (x - 3.6 * k, y - 4.6 * k), (x + 1.5 * k, y - 5.4 * k), (x + 5.6 * k, y - 2 * k), (x + 5 * k, y + 2.6 * k), (x + 1, y + 5 * k), (x - 3.6 * k, y + 5 * k)), 'siw', shade=2, shine=1)
    p.fill(p.hard((x + 4 * k, y - 2.6 * k), (x + 8 * k, y - 2 * k), (x + 10.4 * k, y + 0.6 * k), (x + 10 * k, y + 4.4 * k), (x + 8 * k, y + 2.2 * k), (x + 4 * k, y + 2.6 * k)), 'y', shade=0)
    p.line('m', (x + 5 * k, y + 1.6 * k), (x + 8 * k, y + 1.4 * k))
    p.px('d', (x + 6 * k, y - 1 * k))
    if cub:
        eye(p, x + 1, y - 2, f, 'nn\nwn\nnn', '..\n..\nnn')
    else:
        eye(p, x + 0.6, y - 2, f, 'nnn\n.yn', '...\nnnn')
    return skull


def foreleg(p, tones, *points):
    """Pata de águila: muslo emplumado, tarso dorado y dedos."""
    p.fill(p.tube(*points[:2], curved=False), tones, shade=1, seam=False)
    (x1, y1, _), (x, y) = points[1], points[2]
    p.fill(p.tube((x1, y1, 1), (x, y - 1, 0.9), curved=False), 'y', shade=0, seam=False)
    p.line('y', (x - 1, y), (x + 3, y))
    p.px('n', (x + 3, y), (x + 1, y))


def hoof(p, tones, *points):
    leg(p, tones, *points, paw=(2.2, 2), lead=0.6)
    x, y, _ = points[-1]
    p.px('n', *[(x + i, y + j) for i in (-1, 0, 1, 2) for j in (0, 1)])


def brush_tail(p, root, tips, f):
    for i, tip in enumerate(tips):
        quill(p, 'kd' if i == 0 else 'dm', root, (tip[0], tip[1] + wave(f, i * 0.15)), 2.4)


def runes(p, inside, spots, f):
    """Runas que se encienden por turnos."""
    for i, (x, y) in enumerate(spots):
        p.stamp(x, y, ('y.y\n.y.', '.y\nyy', 'yy\ny.')[i % 3].replace('y', 'w' if (i + f) % 4 == 0 else 'y'), within=inside)


def stage1(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    brush_tail(p, (22, 50), ((14, 45), (12, 51), (16, 56)), f)
    hoof(p, 'k', (27, 52, 2.4), (29, 58.4, 1.6))
    hoof(p, 'dm', (23, 52, 3), (22, 58.4, 1.7))
    foreleg(p, 's', (37, 50, 2.4), (38, 55, 1.6), (39, 60))
    with p.at(0, b):
        p.fill(p.blob((20, 49), (23, 44), (32, 44), (37, 49), (34, 55), (24, 56)), 'dml', shade=2, shine=1)
    foreleg(p, 'si', (33, 50, 3), (32, 55, 1.8), (32, 60))
    with p.at(0, b):
        p.fill(p.hard((28, 44), (38, 42), (41, 48), shag(curve((39, 53), (33, 54), (28, 50)), 1.4, 2.6, 0)), 'siw', shade=2, shine=0)
        # alita abierta, más ganas que fuerza
        for tip in ((14, 36), (13, 41), (17, 46)):
            quill(p, 'dm', (29, 46), (tip[0], tip[1] - s), 2.6, shine=0)
        p.fill(p.blob((22, 41 - s * 0.5), (29, 43), (30, 48), (24, 47)), 'ml', shade=1)
        head(p, 36, 38, f, 1.18, 9, True)


def stage2(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    brush_tail(p, (16, 40), ((7, 38), (5, 46), (9, 53)), f)
    hoof(p, 'k', (23, 45, 3.2), (27, 51, 1.8), (25, 58.4, 1.5))
    foreleg(p, 's', (40, 43, 2.8), (42, 51, 1.8), (43, 60))
    with p.at(0, b):
        # ala lejana, asomada
        wing(p, (32, 36), (24, 24 + s), ((18, 15 + s), (13, 18 + s), (10, 23 + s)), ((13, 30 + s), (24, 38)), 'kd', 'd', 'd', w=2)
        p.fill(p.hard(curve((14, 41), (20, 36.6), (30, 37), (40, 35)), curve((44, 42), (38, 48)), curve((28, 46), (20, 49), (15, 47))), 'dml', shade=3, shine=1)
    p.fill(p.blob((13, 42), (17, 37.6), (24, 40), (24, 47), (19, 50), (14, 48)), 'dml', shade=2, shine=1)
    hoof(p, 'dm', (18, 46, 3.2), (15, 52, 1.9), (17, 58.4, 1.6))
    foreleg(p, 'si', (37, 44, 3.2), (36, 51, 2), (36, 60))
    with p.at(0, b):
        # cuello en ese con pechera de plumas
        p.fill(p.hard(curve((31, 38), (36, 31), (37, 24)), curve((46, 26), (48, 35), (45, 43)), shag(curve((45, 43), (39, 48), (31, 43)), 2, 3, 0.2)), 'siw', shade=2, shine=0)
        near = wing(p, (35, 40), (25, 27 + s), ((14, 17 + s), (8, 21 + s), (5, 27 + s), (6, 33 + s)), ((12, 38 + s * 0.6), (24, 45)), 'dm', 'm', 'l', w=2.1)
        runes(p, near, ((23, 32), (17, 29), (22, 37)), f)
        head(p, 43, 24, f, 1.02, 13)


def stage3(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    lift = (0, 1.4, 0, -1.4)[f]
    # se alza sobre las patas traseras con las dos alas arriba
    brush_tail(p, (15, 47), ((5, 45), (3, 53), (8, 58)), f)
    hoof(p, 'k', (24, 49, 3.4), (29, 53, 1.9), (27, 58.4, 1.6))
    with p.at(0, b):
        wing(p, (33, 33), (30, 16 + lift), ((31, 3.4 + lift), (25, 5 + lift), (20, 10 + lift)), ((20, 20 + lift), (27, 34)), 'kd', 'd', 'd', w=2.2)
        foreleg(p, 's', (44, 36, 2.8), (50, 36 - s * 0.6, 1.7), (54, 41 - s * 0.6))
        p.fill(p.hard(curve((13, 47), (18, 41), (27, 37), (35, 30)), curve((44, 38), (38, 46), (29, 50)), curve((24, 54), (15, 53))), 'dml', shade=3, shine=1)
    p.fill(p.blob((12, 48), (17, 43), (25, 45), (26, 52), (20, 55), (13, 54)), 'dml', shade=2, shine=1)
    hoof(p, 'dm', (19, 51, 3.4), (16, 55, 2), (19, 58.4, 1.7))
    with p.at(0, b):
        foreleg(p, 'si', (41, 40, 3.2), (47, 44 + s * 0.6, 1.9), (50, 50 + s * 0.6))
        p.fill(p.hard(curve((30, 36), (37, 28), (39, 20)), curve((49, 23), (50, 32), (46, 40)), shag(curve((46, 40), (39, 46), (30, 41)), 2.4, 3, 0.2)), 'siw', shade=2, shine=0)
        p.tufts('s', ((42, 32), (45, 36), (39, 38)), p.grid == 'i')
        near = wing(p, (35, 38), (22, 20 + lift), ((16, 4 + lift), (9, 6 + lift), (4, 12 + lift), (2.4, 19 + lift), (3, 26 + lift), (6, 33 + lift)), ((14, 39 + lift * 0.4), (26, 43)), 'dm', 'm', 'l', w=2.3)
        runes(p, near, ((21, 26), (14, 20), (17, 31), (25, 33)), f)
        head(p, 45, 19, f, 1.08, 16)
