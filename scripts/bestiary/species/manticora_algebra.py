"""Mantícora de Álgebra: bronce y vino, siempre agazapada; alas de cuero en arco y aguijón turquesa."""

from ..brush import curve, eye, leg, shag, wave, web

NAME, RARITY, FLIES = 'Mantícora de Álgebra', 'epic', False
PALETTE = {
    'k': '#6b3150', 'd': '#8a4639', 'm': '#c47e45', 'l': '#edbd74', 'w': '#fdebc2',
    'r': '#8e2c4c', 'R': '#c84c55', 'n': '#26132c', 't': '#6ff0d0',
}
RAMPS = ('kdmlw', 'krR')


def head(p, x, y, f, k=1.0, roar=0, cub=False, mane=1.0):
    """León de perfil dentro de su melena; frente con una equis de luz."""
    if not cub:
        ring = curve((x - 1 * k, y + 11 * k * mane), (x - 9 * k * mane, y + 7 * k * mane), (x - 11 * k * mane, y - 2 * k), (x - 6 * k * mane, y - 10 * k * mane), (x + 3 * k, y - 9 * k * mane))
        p.fill(p.hard(shag(ring, 2.4 * k, 3.4 * k, -0.2), (x + 5 * k, y - 3 * k), (x + 3 * k, y + 6 * k)), 'krR', shade=3, shine=1)
        inner = curve((x + 1 * k, y + 8 * k), (x - 5 * k, y + 5 * k), (x - 6.4 * k, y - 2 * k), (x - 2 * k, y - 7 * k))
        p.fill(p.hard(shag(inner, 1.6 * k, 3 * k, -0.2), (x + 4 * k, y - 4 * k), (x + 3 * k, y + 5 * k)), 'rR', shade=2)
    p.fill(p.hard((x + 1, y + 3 * k), (x + 8 * k, y + (3.6 + roar) * k), (x + 7.4 * k, y + (6 + roar) * k), (x + 2 * k, y + 7 * k)), 'dm', shade=1)
    if roar:
        p.fill(p.hard((x + 2 * k, y + 2.6 * k), (x + 8 * k, y + 2.6 * k), (x + 7.4 * k, y + (4 + roar) * k), (x + 3 * k, y + 5 * k)), 'n', shade=0)
    skull = p.fill(p.blob((x - 4.4 * k, y + 1), (x - 3 * k, y - 4.4 * k), (x + 2 * k, y - 5.4 * k), (x + 6 * k, y - 2.4 * k), (x + 9 * k, y - 0.4 * k), (x + 9 * k, y + 2.8 * k), (x + 3 * k, y + 3.8 * k), (x - 2 * k, y + 4.4 * k)), 'dml', shade=1, shine=2)
    p.patch(skull, p.blob((x + 4 * k, y + 0.8 * k), (x + 10 * k, y), (x + 10 * k, y + 4 * k), (x + 3 * k, y + 4 * k)), 'w')
    p.stamp(x + 8 * k, y - 1 * k, 'nn\n.n')
    if roar:
        p.px('w', (x + 7 * k, y + 4 * k), (x + 7 * k, y + 5 * k), (x + 4 * k, y + 4 * k))
    ear = p.fill(p.oval(x - 3 * k, y - 4.6 * k, 2.2 * k, 2.4 * k), 'dm', shade=0)
    p.patch(ear, p.oval(x - 2.6 * k, y - 4 * k, 1 * k, 1.2 * k), 'r')
    p.stamp(x + 0.4 * k, y - 5 * k, 'w.w\n.w.\nw.w', within=skull)
    if cub:
        eye(p, x + 2, y - 2, f, 'nn\nwn\nnn', '..\n..\nnn')
    else:
        eye(p, x + 3 * k, y - 2 * k, f, 'nn.\n.tn', '...\nnnn')


def sting(p, points, f, reach=(4, 3)):
    """Cola de escorpión: cuentas que se achican y un garfio brillante."""
    s = wave(f)
    n = len(points)
    for i, (x, y, r) in enumerate(points):
        t = i / (n - 1)
        x, y = x + s * 0.8 * t, y + s * 1.2 * t
        p.fill(p.oval(x, y, r, r), 'rR' if i % 2 else 'kr', shade=1)
    dx, dy = reach
    p.fill(p.oval(x, y, r * 0.95, r * 0.95), 't', shade=0)
    p.fill(p.hard((x - 1.4, y - r * 0.6), (x + dx, y + dy), (x + 0.6, y + r * 0.8)), 't', shade=0)
    p.px('w', (x - 1, y - 1))


def stage1(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # cachorro juguetón: cola arriba, codos en el suelo
    sting(p, ((18, 45, 2.6), (14, 41, 2.5), (12, 36, 2.4), (14, 31.4, 2.3), (18, 29, 2.4)), f, (5, 2))
    leg(p, 'k', (24, 49, 3), (28, 59, 1.9), paw=(2.8, 2))
    leg(p, 'k', (38, 53, 2.4), (45, 59, 1.8), paw=(2.8, 2))
    with p.at(0, b * 0.5):
        web(p, (29, 47), (25, 37 + s), ((18, 38 + s), (19, 44 + s)), (26, 49), 'kr', 'dm')
        p.fill(p.hard(curve((16, 50), (19, 43), (27, 44), (38, 49)), curve((41, 54), (33, 58)), curve((25, 55), (18, 55))), 'dml', shade=3, shine=1)
    leg(p, 'dm', (20, 50, 3.6), (20, 59, 2.1), paw=(3.2, 2.2), toes='k')
    leg(p, 'dm', (35, 54, 2.8), (40, 59, 2), paw=(3.2, 2.2), toes='k')
    with p.at(0, b):
        p.fill(p.hard(shag(curve((40, 55), (32, 53), (31, 44), (36, 38)), 1.6, 3, -0.2), (43, 42)), 'rR', shade=2)
        head(p, 40, 46, f, 1.12, 0, True)


def crouch(p, f, b, near=False):
    """Agazapada: ancas altas y brazos doblados por delante."""
    if near:
        p.fill(p.blob((12, 46), (16, 39), (24, 41), (26, 49), (21, 55), (14, 53)), 'dml', shade=2, shine=1)
        leg(p, 'dm', (19, 51, 4), (15, 55, 2.6), (18, 59, 2.3), paw=(4.2, 2.6), toes='k')
        p.fill(p.blob((33, 42), (40, 40), (43, 47), (39, 53), (34, 50)), 'dml', shade=2, shine=1)
        leg(p, 'dm', (38, 49, 3.6), (36, 54, 2.8), (41, 59, 2.5), paw=(4.4, 2.6), toes='k')
    else:
        leg(p, 'k', (25, 48, 3.8), (30, 54, 2.4), (28, 59, 2.1), paw=(3.6, 2.4))
        leg(p, 'k', (43, 47, 3.2), (45, 53, 2.6), (50, 59, 2.2), paw=(3.8, 2.4))


def stage2(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    with p.at(0, b):
        web(p, (34, 38), (35, 22 + s), ((27, 14 + s), (20, 20 + s), (19, 29 + s)), (25, 40), 'kr', 'kd', claw='l')
    crouch(p, f, b)
    with p.at(0, b):
        p.fill(p.hard(curve((12, 46), (17, 39), (26, 40), (36, 37)), curve((44, 42), (44, 50), (38, 53)), curve((28, 51), (17, 52))), 'dml', shade=3, shine=1)
        web(p, (32, 42), (28, 25 + s), ((18, 18 + s), (11, 26 + s), (13, 36 + s)), (22, 44), 'rR', 'dm', claw='l')
    # la cola pasa por delante del ala
    sting(p, ((13, 43, 3), (8, 40, 2.9), (5.4, 35, 2.8), (5.4, 29.6, 2.7), (8.4, 25, 2.6), (13, 23, 2.7)), f, (5.4, 3))
    crouch(p, f, b, True)
    with p.at(0, b):
        head(p, 44, 38, f, 1.0, 0, mane=0.86)


def stage3(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    with p.at(0, b):
        # ala lejana en alto, como vela
        web(p, (36, 34), (43, 12 + s), ((36, 3 + s), (27, 5 + s), (22, 13 + s), (23, 23 + s)), (28, 36), 'kr', 'kd', 0.2, 'l')
    crouch(p, f, b)
    with p.at(0, b):
        body = p.fill(p.hard(curve((11, 46), (16, 37), (26, 38), (37, 33)), curve((46, 38), (46, 49), (39, 54)), curve((28, 51), (16, 53))), 'dml', shade=3, shine=1)
        p.tufts('d', ((27, 42), (31, 44)), body)
        web(p, (32, 40), (30, 19 + s), ((22, 7 + s), (12, 12 + s), (8, 21 + s), (12, 31 + s)), (21, 43), 'rR', 'dm', 0.2, 'l')
    # la cola pasa por delante del ala
    sting(p, ((11, 44, 3.4), (6, 41, 3.2), (4, 35.6, 3.1), (4.4, 30, 3), (7.4, 25, 2.9), (12, 22, 2.9), (17, 22.4, 3)), f, (5.6, 4.4))
    crouch(p, f, b, True)
    with p.at(0, b):
        # cuernos y cabeza baja que ruge
        for x, y in ((49, 21), (44, 22)):
            p.fill(p.tube((x, y + 4, 1.7), (x - 2.6, y - 2, 1.4), (x - 7, y - 4.4, 0.7)), 'dl' if x < 46 else 'kd', shade=1)
        head(p, 47, 33, f, 1.2, 2, mane=0.95)
