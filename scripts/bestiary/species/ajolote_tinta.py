"""Ajolote de Tinta: rosa y sonriente, con branquias de pluma y pecas de tinta; adulto, nada en ese."""

from ..brush import curve, eye, leg, spark, wave

NAME, RARITY = 'Ajolote de Tinta', 'common'
FLIES = {3}
PALETTE = {
    'd': '#c95c93', 'm': '#f394bd', 'l': '#ffc7dc', 'w': '#fff1f4',
    'v': '#6a4fc4', 'V': '#a58bf5', 'n': '#2c1c55', 'k': '#8d3f7c',
}
RAMPS = ('kdmlw', 'vV')


def gill(p, x, y, dx, dy, f, w=1.6, k=0.0):
    """Branquia: tallo curvo con flecos violetas que ondulan."""
    s = wave(f, k)
    tx, ty = x + dx + s * 0.4, y + dy + s
    mx, my = x + dx * 0.55, y + dy * 0.55 + (1 if dy < 0 else -1)
    p.fill(p.tube((x, y, w * 1.25), (mx, my, w * 1.35), (tx, ty, w * 0.7)), 'vV', shade=1)
    p.fill(p.tube((x, y, w * 0.7), (mx, my, w * 0.5)), 'm', shade=0, seam=False)


def face(p, x, y, f, k=1.0):
    """Cabeza ancha de tres cuartos: ojos separados y sonrisa."""
    head = p.fill(p.blob((x - 9 * k, y + 1 * k), (x - 7 * k, y - 5 * k), (x, y - 7 * k), (x + 7.6 * k, y - 4.6 * k), (x + 9.6 * k, y + 1.6 * k), (x + 5 * k, y + 5.6 * k), (x - 4 * k, y + 5.6 * k)), 'dml', shade=1, shine=2)
    p.patch(head, p.blob((x - 3 * k, y + 2.4 * k), (x + 3 * k, y + 1.4 * k), (x + 9 * k, y + 2 * k), (x + 5 * k, y + 5 * k), (x - 2 * k, y + 5 * k)), 'l')
    a, c = round(x - 3.4 * k), round(x + 5.4 * k)
    for ex, art in ((a, 'nnn\nwnn\nnnn'), (c, 'nn\nwn\nnn')):
        eye(p, ex, y - 2, f, art, '...\n...\nnnn' if len(art) > 9 else '..\n..\nnn')
    m = round((a + c) / 2) + 1
    p.px('n', (m - 1, y + 2), (m, y + 3), (m + 1, y + 3), (m + 2, y + 2))
    p.px('d', (a - 2, y + 2), (a - 1, y + 2), (c + 2, y + 2))
    return head


def freckles(p, inside, *spots):
    for x, y in spots:
        p.line('v', (x, y), (x + 1, y), within=inside)


def tail(p, points, f, fin=2.4):
    """Cola de renacuajo: carne al centro y aleta clara alrededor."""
    s, n = wave(f), len(points) - 1
    pts = [(x, y + s * 1.6 * i / n, r) for i, (x, y, r) in enumerate(points)]
    p.fill(p.tube(*[(x, y, r + fin * min(1, i / 1.5)) for i, (x, y, r) in enumerate(pts)]), 'l', shade=0)
    p.fill(p.tube(*pts), 'dm', shade=1)


def stage1(p, f):
    b = (0, 0, 1, 1)[f]
    # cría tumbada con la cola enroscada al lado
    tail(p, ((26, 53, 4), (18, 55, 3), (12, 52, 2), (11, 46, 1)), f, 2)
    p.fill(p.blob((20, 55), (25, 48), (35, 48), (43, 53), (41, 59), (26, 59)), 'dml', shade=2, shine=1)
    with p.at(0, b):
        for i, (dx, dy) in enumerate(((-9, -7), (-11, -1), (-9, 5))):
            gill(p, 32, 45 + i * 2, dx, dy, f, 1.6, i * 0.12)
        gill(p, 45, 43, 6, -7, f, 1.5, 0.1)
        gill(p, 47, 46, 8, -2, f, 1.4, 0.2)
        face(p, 39, 47, f, 1.02)
    for x in (33, 44):
        p.fill(p.blob((x - 2.4, 58), (x, 55.6), (x + 3, 56), (x + 4, 59.4), (x - 2, 59.6)), 'dm', shade=1)


def stage2(p, f):
    b = (0, 0, 1, 1)[f]
    # camina con la cola en alto
    tail(p, ((22, 47, 4.4), (14, 47, 3.6), (8, 42, 2.8), (7, 34, 2), (11, 28, 1)), f, 2.8)
    leg(p, 'k', (24, 50, 2.6), (28, 59, 1.7), paw=(3, 1.9))
    leg(p, 'k', (39, 50, 2.4), (45, 59, 1.7), paw=(3, 1.9))
    with p.at(0, b):
        body = p.fill(p.blob((15, 47), (21, 41), (32, 41), (42, 44), (43, 52), (34, 55), (20, 54)), 'dml', shade=2, shine=1)
        p.patch(body, p.blob((24, 52), (34, 51), (42, 50), (40, 56), (26, 56)), 'l')
        # aleta del lomo
        p.fill(p.hard(curve((15, 45), (21, 36 + wave(f) * 0.5), (31, 41))), 'V', shade=0)
        freckles(p, body, (20, 46), (25, 44), (28, 48))
    leg(p, 'dm', (20, 51, 3), (15, 59, 1.9), paw=(3.4, 2), toes='v')
    leg(p, 'dm', (35, 51, 2.8), (35, 59, 1.9), paw=(3.4, 2), toes='v')
    with p.at(0, b):
        for i, (dx, dy) in enumerate(((-9, -11), (-13, -5), (-12, 2))):
            gill(p, 38, 33 + i * 2.4, dx, dy, f, 1.9, i * 0.12)
        for i, (dx, dy) in enumerate(((5, -11), (9, -6))):
            gill(p, 49, 32 + i * 2, dx, dy, f, 1.7, i * 0.12 + 0.1)
        face(p, 45, 37, f, 1.1)


def stage3(p, f):
    s = wave(f)
    # nada en ese, con velos y burbujas
    tail(p, ((23, 40, 5), (15, 45, 4.2), (9, 42, 3.4), (7, 34, 2.8), (11, 27, 2), (17, 25, 1)), f, 3.4)
    with p.at(0, round(s * 0.8)):
        # velo del lomo y aletas lejanas
        p.fill(p.hard(curve((17, 39), (21, 26 - s), (30, 23 - s), (28, 30)), curve((33, 27), (38, 30), (34, 38))), 'vV', shade=2)
        p.fill(p.hard(curve((38, 41), (47, 46 + s), (52, 54 + s)), curve((44, 52 + s), (37, 48))), 'vV', shade=2)
        body = p.fill(p.blob((15, 42), (21, 34), (32, 32), (43, 30), (45, 38), (37, 46), (24, 48)), 'dml', shade=3, shine=1)
        p.patch(body, p.blob((24, 45), (34, 42), (44, 36), (44, 42), (34, 49), (24, 50)), 'l')
        freckles(p, body, (21, 40), (26, 36), (29, 40), (33, 36))
        # aletas cercanas, largas como cintas de tinta
        p.fill(p.hard(curve((33, 41), (35, 50 - s), (31, 58 - s)), curve((27, 52 - s), (28, 42))), 'vV', shade=2)
        p.fill(p.hard(curve((22, 45), (21, 53 + s), (15, 57 + s)), curve((15, 51), (18, 43))), 'vV', shade=2)
        for i, (dx, dy) in enumerate(((-6, -16), (-13, -12), (-16, -4))):
            gill(p, 42, 22 + i * 2.6, dx, dy, f, 2.3, i * 0.12)
        for i, (dx, dy) in enumerate(((3, -14), (8, -9), (8, -2))):
            gill(p, 52, 20 + i * 2, dx, dy, f, 2, i * 0.12 + 0.1)
        face(p, 47, 26, f, 1.16)
        # corona de tinta
        p.fill(p.oval(45, 18, 1.4, 2), 'n', shade=0)
        p.px('V', (45, 17))
    for x, y in ((57, 42), (53, 47)):
        p.stamp(x, y - (f % 4), '.V.\nV.V\n.V.')
    spark(p, 24, 15 + s, 'V', 'w')
