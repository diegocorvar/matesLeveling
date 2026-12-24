"""Tortuga Ábaco: jade de paso lento; su caparazón guarda varillas con cuentas y, adulta, un jardín de cálculo."""

from ..brush import curve, eye, leg, spark, wave

NAME, RARITY, FLIES = 'Tortuga Ábaco', 'common', False
PALETTE = {
    'k': '#1f5a4c', 'd': '#36876a', 'm': '#5fbc8a', 'l': '#a6e6b0', 'w': '#f3fbdc',
    'b': '#7a4a2c', 'B': '#b87a42', 'y': '#e9b968', 'r': '#f0705c', 'n': '#1a2c2b',
}
RAMPS = ('kdmlw', 'bBy')


def head(p, x, y, f, k=1.0, cub=False):
    p.fill(p.blob((x - 5 * k, y + 1), (x - 3.4 * k, y - 4.4 * k), (x + 2 * k, y - 5 * k), (x + 6.6 * k, y - 2 * k), (x + 7.6 * k, y + 1.6 * k), (x + 3 * k, y + 4 * k), (x - 3 * k, y + 4.4 * k)), 'dml', shade=1, shine=2)
    if cub:
        eye(p, x + 1, y - 2, f, 'nnn\nwnn\nnnn', '...\n...\nnnn')
    else:
        eye(p, x + 1.6 * k, y - 2 * k, f, 'nnn\n.wn', '...\nnnn')
    p.line('k', (x + 3 * k, y + 2 * k), (x + 7 * k, y + 1.4 * k))
    if cub:
        p.px('r', (x - 1 * k, y + 2 * k), (x - 2 * k, y + 2 * k))


def shell(p, cx, base, w, h, rods, f, beads=2):
    """Domo de madera con varillas curvas y cuentas de color."""
    dome = p.fill(p.hard(curve((cx - w, base), (cx - w * 0.86, base - h * 0.6), (cx - w * 0.2, base - h), (cx + w * 0.5, base - h * 0.84), (cx + w, base))), 'bBy', shade=3, shine=2)
    inner = p.hard(curve((cx - w * 0.82, base - 2), (cx - w * 0.7, base - h * 0.52), (cx - w * 0.16, base - h * 0.84), (cx + w * 0.42, base - h * 0.7), (cx + w * 0.8, base - 2)))
    p.patch(dome, inner, 'd')
    for i in range(rods):
        t = (i + 0.5) / rods * 2 - 1
        x = cx + t * w * 0.72
        top = base - h * (0.84 - 0.5 * abs(t + 0.14) ** 1.6)
        p.line('y', (x, top), (x + t * 0.8, base - 2), within=inner)
        for j in range(beads):
            # las cuentas suben y bajan de a una
            slip = 1 if f in (1, 2) and (i + j) % 3 == 0 else 0
            y = base - 4 - j * 4 - (i % 2) * 2 - slip
            if y - 1 > top:
                p.stamp(x - 1, y - 1, 'rrr\nrrr' if (i + j) % 2 else 'www\nlll', within=inner)
    rim = p.fill(p.tube((cx - w - 1, base, 1.6), (cx, base + 1.6, 2), (cx + w + 1, base, 1.6)), 'By', shade=1)
    return dome, rim


def stage1(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    p.fill(p.hard((17, 54), (9, 57 + s * 0.6), (18, 58)), 'dm', shade=1)
    leg(p, 'k', (25, 55, 2.4), (27, 59, 1.9), paw=(2.8, 1.9))
    leg(p, 'k', (40, 54, 2.2), (44, 59, 1.8), paw=(2.8, 1.9))
    p.fill(p.blob((17, 55), (26, 51), (38, 51), (41, 56), (28, 59)), 'dm', shade=1)
    p.fill(p.tube((36, 53, 3.6), (42, 49, 3.2)), 'dm', shade=1)
    with p.at(0, b):
        shell(p, 27, 53, 13, 15, 3, f, 2)
        head(p, 45, 45, f, 1.12, True)
    leg(p, 'dm', (20, 55, 2.6), (19, 59, 2.2), paw=(3.2, 2.1), toes='w')
    leg(p, 'dm', (36, 55, 2.6), (37, 59, 2.2), paw=(3.2, 2.1), toes='w')


def stage2(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    p.fill(p.hard((12, 50), (3, 54 + s * 0.6), (13, 55)), 'dm', shade=1)
    leg(p, 'k', (22, 52, 3), (25, 59, 2.3), paw=(3.4, 2.2))
    leg(p, 'k', (41, 51, 3), (46, 59, 2.2), paw=(3.4, 2.2))
    p.fill(p.blob((11, 51), (24, 47), (40, 46), (45, 51), (30, 56)), 'dm', shade=1)
    # cuello estirado, curioso
    p.fill(p.tube((39, 50, 4.6), (47, 46, 3.8), (50, 39, 3.4)), 'dml', shade=1, shine=1)
    with p.at(0, b):
        shell(p, 25, 49, 17, 20, 4, f, 3)
        head(p, 52, 34, f, 1.06)
    leg(p, 'dm', (15, 52, 3.4), (13, 59, 2.6), paw=(3.8, 2.4), toes='w')
    leg(p, 'dm', (36, 52, 3.4), (37, 59, 2.6), paw=(3.8, 2.4), toes='w')


def stage3(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    p.fill(p.tube((11, 50, 3), (5, 52 + s * 0.4, 2.2), (3, 48 + s, 1)), 'dm', shade=1)
    leg(p, 'k', (22, 51, 4), (25, 59, 2.8), paw=(3.8, 2.5))
    leg(p, 'k', (42, 50, 3.8), (48, 59, 2.6), paw=(3.8, 2.5))
    p.fill(p.blob((9, 51), (22, 46), (41, 44), (46, 50), (30, 56)), 'dm', shade=1)
    p.fill(p.tube((39, 49, 5.6), (48, 44, 4.8), (50, 35, 4.2)), 'dml', shade=1, shine=1)
    with p.at(0, b):
        # árbol del cálculo, inclinado por el viento
        p.fill(p.tube((21, 26, 2.2), (19, 19, 1.6), (23, 13, 1.2)), 'bB', shade=1)
        p.fill(p.tube((20, 20, 1), (14, 16, 0.8)), 'b', shade=0)
        for x, y, rx, ry in ((13, 15, 5, 3.6), (30, 12, 6, 4), (21, 8.6, 7.4, 4.6)):
            p.fill(p.oval(x + s * 0.6, y, rx, ry), 'dml', shade=2, shine=1)
        for x, y in ((12, 17), (20, 11), (27, 14), (32, 10)):
            p.stamp(x + s * 0.6, y, 'rr\nrr')
        shell(p, 25, 48, 19, 24, 5, f, 4)
        # musgo que cae sobre el borde
        p.fill(p.blob((11, 31), (17, 25), (27, 23), (37, 27), (34, 30), (28, 28), (23, 32), (18, 29), (14, 34)), 'ml', shade=1)
        head(p, 52, 29, f, 1.16)
        # barba de sabio
        p.fill(p.hard((51, 33), (58, 32), (56, 38 + s * 0.6), (53, 41 + s)), 'lw', shade=1)
    leg(p, 'dm', (15, 51, 4.6), (13, 59, 3.4), paw=(4.4, 2.8), toes='w')
    leg(p, 'dm', (37, 51, 4.6), (38, 59, 3.4), paw=(4.4, 2.8), toes='w')
    spark(p, 41, 16 - s, 'y', 'w')
