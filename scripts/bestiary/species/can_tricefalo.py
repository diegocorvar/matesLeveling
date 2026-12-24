"""Can Tricéfalo: carmesí de sombras frías y pelaje erizado; tres cabezas que miran al mismo lado."""

from ..brush import curve, eye, leg, shag, wave

NAME, RARITY, FLIES = 'Can Tricéfalo', 'rare', False
PALETTE = {
    'k': '#6a2b5c', 'd': '#a02c50', 'm': '#cc3f4a', 'l': '#f0805f', 'w': '#ffe2bd',
    'n': '#2c1236', 'y': '#ffd24a', 'b': '#f0b070',
}
RAMPS = ('kdml', 'mbw')


def hound(p, x, y, f, tones='dml', k=1.0, roar=0, late=0, ear=6):
    """Cabeza de lobo de perfil: ceño, hocico cuadrado, colmillo y nuca erizada."""
    dark, base = tones[0], tones[1]
    p.fill(p.hard((x + 0.6 * k, y - 4 * k), (x + 1.6 * k, y - 4 * k - ear), (x + 4.6 * k, y - 3 * k)), dark, shade=0)
    # mandíbula
    p.fill(p.hard((x - 1, y + 2 * k), (x + 9 * k, y + (3.6 + roar) * k), (x + 8 * k, y + (5.6 + roar) * k), (x + 1, y + 6 * k)), dark + base, shade=1)
    if roar:
        p.fill(p.hard((x + 3 * k, y + 2.4 * k), (x + 9 * k, y + 2.4 * k), (x + 8.4 * k, y + (3.6 + roar) * k), (x + 3 * k, y + 4 * k)), 'n', shade=0)
    # nuca erizada, cráneo y hocico
    skull = p.fill(p.hard(shag(curve((x - 7 * k, y + 7 * k), (x - 7.6 * k, y), (x - 3 * k, y - 5 * k)), 2 * k, 3 * k, -0.4), (x + 2 * k, y - 5.4 * k), (x + 5 * k, y - 2.6 * k), (x + 10.4 * k, y - 1.6 * k), (x + 11 * k, y + 1.6 * k), (x + 10 * k, y + 3 * k), (x + 3 * k, y + 3.4 * k), (x + 1, y + 7 * k)), tones, shade=2, shine=1)
    p.patch(skull, p.hard((x + 5 * k, y + 0.8 * k), (x + 12 * k, y + 0.4 * k), (x + 11 * k, y + 4 * k), (x + 3 * k, y + 4 * k)), 'b' if len(tones) > 2 else 'm')
    p.stamp(x + 9.6 * k, y - 2 * k, 'nn\nnn')
    p.px('w', (x + 8 * k, y + 3.6 * k), (x + 5 * k, y + 3.6 * k))
    near = p.fill(p.hard((x - 4 * k, y - 3 * k), (x - 3.4 * k, y - 4.6 * k - ear), (x + 1 * k, y - 4.4 * k)), tones, shade=0, shine=1)
    p.patch(near, p.hard((x - 2.8 * k, y - 4 * k), (x - 2.8 * k, y - 2.4 * k - ear), (x - 0.4 * k, y - 4.6 * k)), 'n')
    eye(p, x + 2.4 * k, y - 2 * k, (f + late) % 4, 'nn.\nnyn', '...\nnnn')


def pup(p, x, y, f, tones='dml', k=1.0, late=0):
    """Cachorro de perfil: orejas caídas, ojo grande, hocico corto."""
    skull = p.fill(p.blob((x - 5.4 * k, y), (x - 3 * k, y - 5 * k), (x + 2 * k, y - 5.4 * k), (x + 5 * k, y - 2 * k), (x + 8.6 * k, y + 0.4), (x + 8.4 * k, y + 3 * k), (x + 3 * k, y + 5 * k), (x - 3 * k, y + 4.6 * k)), tones, shade=2, shine=1)
    p.patch(skull, p.blob((x + 4 * k, y + 0.6), (x + 9 * k, y), (x + 9 * k, y + 4 * k), (x + 4 * k, y + 4.4 * k)), 'b' if len(tones) > 2 else 'm')
    p.stamp(x + 7.4 * k, y - 0.6, 'nn')
    p.line('n', (x + 5 * k, y + 3 * k), (x + 7 * k, y + 3 * k))
    p.fill(p.blob((x - 4 * k, y - 4.6 * k), (x - 0.4, y - 4.6 * k), (x - 1.4 * k, y + 2 * k), (x - 4 * k, y + 4.4 * k), (x - 6 * k, y + 1)), tones[0] + tones[1], shade=1)
    eye(p, x + 1.4 * k, y - 2.4 * k, (f + late) % 4, 'nn\nwn\nnn', '..\n..\nnn')


def bristle_tail(p, points, f, tones='kdm'):
    s = wave(f)
    pts = [(x + s * 0.3 * i, y + s * 0.4 * i, r) for i, (x, y, r) in enumerate(points)]
    p.fill(p.tube(*pts), tones, shade=1)
    x, y, r = pts[-1]
    for dx, dy in ((-3, -4), (0, -6), (2, -3)):
        p.fill(p.hard((x - r, y), (x + dx, y + dy), (x + r, y)), tones[1], shade=0, seam=False)


def stage1(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    bristle_tail(p, ((21, 54, 2.4), (14, 52, 2.2), (11, 46, 1.8)), f, 'dm')
    leg(p, 'k', (25, 52, 2.6), (27, 59, 1.8), paw=(2.8, 2))
    leg(p, 'k', (39, 52, 2.4), (41, 59, 1.8), paw=(2.8, 2))
    # cabezas lejanas: la de atrás mira arriba
    with p.mirror(25):
        pup(p, 27, 39 + (f in (1, 2)), f, 'kd', 0.92, 1)
    p.fill(p.tube((30, 47, 3.4), (34, 38, 3)), 'dm', shade=1)
    pup(p, 35, 34 + (f in (2, 3)), f, 'dm', 0.96, 2)
    with p.at(0, b):
        body = p.fill(p.hard(shag(curve((18, 54), (19, 47), (26, 44), (36, 43)), 1.6, 3, -0.2), curve((42, 47), (43, 53), (38, 57)), curve((28, 57), (20, 57))), 'dml', shade=3, shine=1)
        p.patch(body, p.blob((36, 48), (43, 46), (43, 55), (38, 58)), 'b')
    leg(p, 'dm', (22, 53, 3), (21, 59, 2), paw=(3, 2.2), toes='k')
    leg(p, 'dm', (36, 53, 2.6), (36, 59, 2), paw=(3, 2.2), toes='k')
    with p.at(0, b):
        pup(p, 42, 44, f, 'dml', 1.05)


def beast(p, f, b, top, girth):
    """Cuerpo robusto de perfil: cruz alta y erizada, ancas bajas, patas gruesas."""
    leg(p, 'k', (23, top + 13, 4), (27, top + 19, 2.6), (25, 59, 2.2), paw=(3.6, 2.4))
    leg(p, 'k', (39, top + 13, 3.6), (38, top + 19, 2.6), (41, 59, 2.2), paw=(3.6, 2.4))


def stage2(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    bristle_tail(p, ((17, 41, 2.8), (9, 41, 2.6), (6, 34, 2)), f)
    beast(p, f, b, 32, 14)
    with p.mirror(25):
        p.fill(p.tube((22, 33, 5), (26, 26, 4)), 'kd')
        hound(p, 29, 23 + (f in (1, 2)), f, 'kd', 0.96, 1, 1)
    with p.at(0, b):
        body = p.fill(p.hard(shag(curve((13, 45), (15, 37), (24, 33), (32, 28), (40, 29)), 2.6, 3.4, -0.3), curve((46, 36), (45, 46), (39, 51)), curve((29, 48), (20, 51), (14, 49))), 'kdm', shade=3, shine=0)
        p.patch(body, p.hard(shag(curve((40, 33), (32, 36), (26, 42), (30, 48)), 2, 3, 0), (44, 50), (48, 36)), 'm')
        p.tufts('l', ((33, 38), (37, 36), (35, 43)), body)
    p.fill(p.tube((33, 34, 5.4), (37, 25, 4.4)), 'dm')
    hound(p, 40, 18 + (f in (2, 3)), f, 'dm', 0.96, 0, 2)
    p.fill(p.blob((12, 45), (16, 38), (23, 40), (24, 48), (19, 53), (13, 51)), 'dm', shade=2)
    leg(p, 'dm', (18, 49, 3.8), (15, 54, 2.4), (17, 59, 2.2), paw=(3.8, 2.6), toes='k')
    leg(p, 'dm', (37, 47, 4), (39, 53, 2.8), (39, 59, 2.4), paw=(3.8, 2.6), toes='k')
    with p.at(0, b):
        hound(p, 46, 34, f, 'dml', 1.05, 1)


def stage3(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    bristle_tail(p, ((14, 40, 3.2), (6.6, 38, 3), (5, 30, 2.4)), f)
    beast(p, f, b, 30, 16)
    with p.mirror(23):
        p.fill(p.tube((18, 32, 6), (24, 22, 5)), 'kd')
        hound(p, 28, 19 + (f in (1, 2)), f, 'kd', 1.08, 1, 1, 7)
    with p.at(0, b):
        body = p.fill(p.hard(shag(curve((10, 45), (12, 35), (20, 31), (28, 24), (38, 23)), 3.4, 4, -0.3), curve((47, 32), (47, 45), (41, 51)), curve((30, 48), (20, 52), (12, 50))), 'kdm', shade=3, shine=0)
        p.patch(body, p.hard(shag(curve((40, 28), (31, 32), (24, 39), (28, 48)), 2.4, 3.4, 0), (44, 52), (50, 34)), 'm')
        p.tufts('l', ((31, 36), (36, 33), (33, 42), (38, 40)), body)
        p.tufts('m', ((17, 38), (21, 35)), body)
    p.fill(p.tube((33, 31, 6.4), (37, 21, 5.2)), 'dm')
    hound(p, 41, 14 + (f in (2, 3)), f, 'dm', 1.02, 1, 2, 7)
    p.fill(p.blob((9, 45), (13, 37), (21, 39), (23, 48), (18, 54), (11, 52)), 'dm', shade=2)
    leg(p, 'dm', (16, 49, 4.4), (12, 54, 2.8), (14, 59, 2.6), paw=(4.4, 2.8), toes='w')
    leg(p, 'dm', (37, 46, 4.8), (39, 53, 3.2), (39, 59, 2.8), paw=(4.4, 2.8), toes='w')
    with p.at(0, b):
        # la cabeza guía, baja y rugiendo
        hound(p, 46.6, 31, f, 'dml', 1.18, 2, 0, 7)
        # collar de púas
        p.fill(p.tube((38, 26, 1.3), (39.6, 33, 1.5), (43, 39.6, 1.3)), 'b', shade=0)
        for x, y in ((37, 28), (38, 34), (41, 39)):
            p.px('w', (x, y))
