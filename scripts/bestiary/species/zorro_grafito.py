"""Zorro de Grafito: perfil fino en gris azulado; cada etapa suma colas y las puntas se vuelven cristal."""

from ..brush import curve, eye, leg, lerp, shag, shard, wave

NAME, RARITY, FLIES = 'Zorro de Grafito', 'common', False
PALETTE = {
    'k': '#36446b', 'd': '#5b7198', 'm': '#8ea8c6', 'l': '#c4d8e6', 'w': '#f4fbff',
    'n': '#1d2140', 'c': '#4fc3ee', 'C': '#b4f0ff', 'a': '#ffb347',
}
RAMPS = ('kdmlw', 'dcC')


def head(p, x, y, f, k=1.0, ear=9, cub=False):
    """Perfil a la derecha: hocico afilado, mejilla blanca en punta y orejas altas."""
    p.fill(p.hard((x - 1, y - 3 * k), (x + 1.5 * k, y - 4 * k - ear), (x + 4.4 * k, y - 3 * k)), 'kd', shade=0)
    skull = p.fill(p.blob((x - 6 * k, y + 1), (x - 4 * k, y - 4.6 * k), (x + 1, y - 5.6 * k), (x + 5 * k, y - 3 * k), (x + 10.5 * k, y + 1.4 * k), (x + 10 * k, y + 3.4 * k), (x + 4 * k, y + 4.6 * k), (x - 3 * k, y + 5 * k)), 'dml', shade=1, shine=2)
    p.patch(skull, p.hard((x - 7 * k, y + 2), (x - 1, y + 0.6), (x + 4 * k, y + 2.2 * k), (x + 11 * k, y + 2.4 * k), (x + 9 * k, y + 6), (x - 5 * k, y + 7)), 'w')
    # oreja cercana, por delante
    near = p.fill(p.hard((x - 5 * k, y - 2.4 * k), (x - 4.4 * k, y - 4 * k - ear), (x + 0.6 * k, y - 4.4 * k)), 'dml', shade=0, shine=1)
    p.patch(near, p.hard((x - 3.4 * k, y - 4 * k), (x - 3.6 * k, y - 1.6 * k - ear), (x - 0.6, y - 4.6 * k)), 'k')
    p.px('n', (x + 10 * k, y + 1 * k), (x + 11 * k, y + 1 * k), (x + 10.4 * k, y + 2 * k))
    if cub:
        eye(p, x + 2, y - 2, f, 'nn\nwn\nnn', '..\n..\nnn')
    else:
        eye(p, x + 1.4, y - 2, f, 'nn.\n.an', '...\nnnn')
    p.px('c', (x - 1, y - 4 * k), (x, y - 4 * k), (x - 1, y - 3 * k))


def tail(p, points, tones, tip_tones, w, f, phase=0.0, crystal=False):
    """Cola tupida: huso con el borde en mechones y la punta clara o de cristal."""
    s = wave(f, phase)
    path = [(px + s * 0.2 * i, py + s * 0.4 * i, r * w) for i, (px, py, r) in enumerate(points)]
    p.fill(p.tube(*path), tones, shade=2, shine=0 if len(tones) < 3 else 1)
    (x1, y1, _), (x2, y2, r) = path[-2], path[-1]
    dx, dy = x2 - x1, y2 - y1
    size = max(1, (dx * dx + dy * dy) ** 0.5)
    dx, dy = dx / size, dy / size
    if crystal:
        shard(p, (x2 - dx * 2, y2 - dy * 2), (x2 + dx * 10, y2 + dy * 10), r + 0.6, 'C', 'c', 'w')
    else:
        nx, ny = -dy * r * 1.15, dx * r * 1.15
        spot = lambda a, c: (x2 + dx * a + nx * c, y2 + dy * a + ny * c)
        p.fill(p.hard(spot(-1, 1), spot(3, 1.1), spot(5, 0.9), spot(5.4, 0.5), spot(9.5, 0.1), spot(6, -0.4), spot(4.6, -1), spot(1.6, -1.15), spot(-1, -1), spot(0.8, -0.4), spot(-1.4, 0), spot(0.8, 0.5)), tip_tones, shade=1, seam=False)


def mane(p, points, tones='lw', depth=2.6):
    """Pechera blanca de mechones: trazo de afuera y cierre recto."""
    return p.fill(p.hard(points[0], shag(curve(*points[1:]), depth, 3, 0.3)), tones, shade=1)


def stage1(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    tail(p, ((22, 56, 0.7), (14, 55, 1), (9, 49, 1.05), (9, 44, 0.8)), 'dm', 'lw', 4.4, f)
    # sentado, con el lomo en curva
    leg(p, 'k', (37, 50, 2), (39, 58, 1.6), paw=(2.6, 1.8))
    with p.at(0, b * 0.5):
        p.fill(p.blob((21, 57), (21, 49), (27, 42), (35, 41), (39, 47), (37, 55), (32, 60), (24, 60)), 'dml', shade=2, shine=1)
    p.fill(p.blob((20, 58), (21, 51), (27, 50), (30, 55), (29, 60), (22, 60)), 'dm', shade=2)
    leg(p, 'dm', (34, 48, 2.4), (35, 59, 1.7), paw=(2.8, 1.8), toes='d')
    p.fill(p.blob((25, 60), (26, 57.6), (31, 57.6), (32, 60)), 'dm', shade=0)
    with p.at(0, b):
        mane(p, [(30, 40), (40, 42), (40, 47), (36, 52), (32, 46)])
        head(p, 35, 38, f, 1.2, 6, True)


def stage2(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    step = (0, 1, 1, 0)[f]
    tail(p, ((18, 42, 0.6), (11, 39, 1), (6, 31, 1.1), (8, 25, 0.8)), 'kd', 'ml', 3.8, f, 0.2)
    tail(p, ((18, 41, 0.6), (13, 34, 1), (14, 24, 1.1), (18, 19, 0.8)), 'dm', 'lw', 3.8, f)
    # patas lejanas, en sombra
    leg(p, 'k', (22, 44, 3.4), (26, 51, 1.8), (24, 59, 1.4), paw=(2.6, 1.8))
    leg(p, 'k', (38, 44, 2.6), (36, 51, 1.7), (40 + step, 59, 1.4), paw=(2.6, 1.8))
    with p.at(0, b):
        # tronco: pecho hondo y cintura fina
        body = p.fill(p.hard(curve((16, 41), (22, 36.4), (30, 37), (40, 34)), curve((45, 38), (44, 46), (39, 49)), curve((30, 45), (22, 47), (17, 46))), 'dml', shade=3, shine=1)
        p.tufts('d', ((27, 40), (33, 41)), body)
    p.fill(p.blob((15, 42), (19, 37), (25, 40), (25, 47), (20, 50), (16, 47)), 'dml', shade=2, shine=1)
    leg(p, 'dm', (19, 46, 3), (17, 52, 1.8), (18 - step, 59, 1.5), paw=(2.9, 1.9), toes='d')
    leg(p, 'dm', (40, 44, 3), (41, 51, 1.9), (43, 59, 1.5), paw=(2.9, 1.9), toes='d')
    with p.at(0, b):
        mane(p, [(38, 30), (49, 34), (48, 41), (42, 48), (38, 41), (36, 34)])
        head(p, 43, 27, f, 1.0, 9)


def stage3(p, f):
    with p.at(2, 0):
        b, s = (0, 0, 1, 1)[f], wave(f)
        # cinco colas en abanico: de sombra a luz, con aire entre las puntas
        fan = (((17, 42), (9, 42), (6.6, 40.6)), ((17, 40), (9, 33), (5, 28)), ((18, 39), (13, 26), (9.6, 19)), ((20, 38), (20, 23), (19, 15)), ((22, 38), (28, 25), (30, 17)))
        for i in (0, 4, 1, 3, 2):
            a, m, t = fan[i]
            tail(p, ((*a, 0.5), (*m, 1), (*lerp(m, t, 0.5), 0.8)), 'kd' if i in (0, 4) else 'dm', 'lw', 3, f, i * 0.12, True)
        leg(p, 'k', (24, 44, 3.6), (28, 51, 1.8), (26, 59, 1.4), paw=(2.8, 1.9))
        leg(p, 'k', (41, 43, 2.8), (40, 51, 1.7), (43, 59, 1.4), paw=(2.8, 1.9))
        with p.at(0, b):
            body = p.fill(p.hard(curve((16, 41), (22, 36), (32, 36.4), (43, 31)), curve((48, 36), (47, 45), (42, 49)), curve((32, 44), (24, 47), (17, 46))), 'dml', shade=3, shine=1)
            p.tufts('d', ((29, 39), (35, 40), (32, 42)), body)
        p.fill(p.blob((15, 42), (19, 36.6), (26, 39), (26, 47), (21, 50), (16, 48)), 'dml', shade=2, shine=1)
        leg(p, 'dm', (20, 46, 3.2), (17, 52, 1.8), (19, 59, 1.5), paw=(3.1, 2), toes='c')
        leg(p, 'dm', (43, 43, 3.2), (45, 51, 1.9), (46, 59, 1.5), paw=(3.1, 2), toes='c')
        with p.at(0, b):
            # cuello erguido y pechera larga
            mane(p, [(39, 24), (51, 28), (52, 36), (46, 47), (41, 40), (37, 30)], depth=3)
            p.tufts('l', ((44, 34), (47, 38), (43, 40)), p.grid == 'w')
            head(p, 45, 20, f, 1.0, 11)
            # cornamenta de grafito, fina
            for x, y, tips in ((43, 13, ((38, 6), (42, 3))), (46, 13, ((50, 3), (53, 7)))):
                mid = ((x + tips[0][0]) / 2, 8)
                p.line('l', (x, y), mid)
                for t in tips:
                    p.line('c', mid, t)
