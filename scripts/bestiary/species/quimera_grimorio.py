"""Quimera del Grimorio: león violeta, cabra que nace del lomo y serpiente por cola, entre páginas sueltas."""

from ..brush import curve, eye, leg, lerp, quill, shag, spark, wave

NAME, RARITY, FLIES = 'Quimera del Grimorio', 'mythic', False
PALETTE = {
    'k': '#4b2c86', 'd': '#7446b8', 'm': '#a775e2', 'l': '#d9b6ff', 'p': '#fff1d2',
    'n': '#241440', 'g': '#b9803a', 'G': '#f7c95c', 't': '#1c9ea6', 'T': '#7cf0de',
}
RAMPS = ('kdmlp', 'tT', 'gG')


def horns(p, x, y, k, size=1.0, far=False, cub=False):
    """Cuerno de carnero: sale de la frente y da la vuelta dejando ver el hueco."""
    s = size * k
    if cub:
        p.fill(p.tube((x + 1, y + 1, 1.8), (x - 2, y - 2.4, 1.6), (x - 5.4, y - 1.6, 1.1), (x - 5.4, y + 1, 0.5)), 'g' if far else 'gG', shade=1)
        return
    if far:
        p.fill(p.tube((x, y, 1.8 * k), (x - 3 * s, y - 4 * s, 1.6 * k), (x - 8 * s, y - 4 * s, 1 * k)), 'g', shade=0)
        return
    p.fill(p.tube((x, y, 2 * k), (x - 4 * s, y - 5 * s, 1.9 * k), (x - 10 * s, y - 3 * s, 1.7 * k), (x - 11 * s, y + 3 * s, 1.5 * k), (x - 6.6 * s, y + 5 * s, 1.2 * k), (x - 5 * s, y + 1.6 * s, 0.7)), 'gG', shade=1)


def lion(p, x, y, f, k=1.0, roar=0, cub=False):
    if not cub:
        ring = curve((x, y + 11 * k), (x - 8 * k, y + 8 * k), (x - 10.4 * k, y - 1), (x - 5 * k, y - 8 * k), (x + 3 * k, y - 8 * k))
        p.fill(p.hard(shag(ring, 2.6 * k, 3.4 * k, -0.2), (x + 5 * k, y - 3 * k), (x + 3 * k, y + 6 * k)), 'dl', shade=2)
    p.fill(p.hard((x + 1, y + 3 * k), (x + 8 * k, y + (3.6 + roar) * k), (x + 7.4 * k, y + (6 + roar) * k), (x + 2 * k, y + 7 * k)), 'dm', shade=1)
    if roar:
        p.fill(p.hard((x + 2 * k, y + 2.6 * k), (x + 8 * k, y + 2.6 * k), (x + 7.4 * k, y + (4 + roar) * k), (x + 3 * k, y + 5 * k)), 'n', shade=0)
    skull = p.fill(p.blob((x - 5 * k, y + 1), (x - 3.4 * k, y - 4.4 * k), (x + 2 * k, y - 5.4 * k), (x + 6 * k, y - 2.4 * k), (x + 9 * k, y - 0.4 * k), (x + 9 * k, y + 2.8 * k), (x + 3 * k, y + 4 * k), (x - 2 * k, y + 5 * k)), 'dml', shade=1, shine=2)
    p.patch(skull, p.blob((x + 4 * k, y + 0.8 * k), (x + 10 * k, y), (x + 10 * k, y + 4 * k), (x + 3 * k, y + 4.4 * k)), 'p')
    p.stamp(x + 8 * k, y - 1 * k, 'nn\n.n')
    if roar:
        p.px('p', (x + 7 * k, y + 4 * k), (x + 7 * k, y + 5 * k), (x + 4 * k, y + 4 * k))
    if cub:
        eye(p, x + 2, y - 2, f, 'nn\npn\nnn', '..\n..\nnn')
    else:
        eye(p, x + 3 * k, y - 2 * k, f, 'nn.\n.Tn', '...\nnnn')


def goat(p, x, y, f, k=1.0):
    """Cabra que mira hacia atrás: se dibuja dentro de mirror()."""
    p.fill(p.tube((x + 1, y - 3 * k, 1.5 * k), (x - 1 * k, y - 9 * k, 1.2 * k), (x - 6 * k, y - 13 * k, 0.7)), 'G', shade=0)
    p.fill(p.hard((x + 6 * k, y + 4 * k), (x + 9 * k, y + 4 * k), (x + 6.4 * k, y + 9 * k + wave(f) * 0.6)), 'l', shade=0)
    p.fill(p.blob((x - 3.4 * k, y), (x, y - 4 * k), (x + 4 * k, y - 2.4 * k), (x + 10 * k, y + 2 * k), (x + 9.4 * k, y + 5 * k), (x + 3 * k, y + 4.4 * k), (x - 2 * k, y + 4 * k)), 'mlp', shade=1, shine=1)
    quill(p, 'dm', (x - 1 * k, y), (x - 7 * k, y + 2 * k), 1.6 * k)
    p.px('n', (x + 9 * k, y + 2 * k))
    eye(p, x + 2.4 * k, y - 1.6 * k, (f + 1) % 4, 'nn\nGn', '..\nnn')


def snake(p, points, f, k=1.0, left=True):
    """Cola que acaba en cabeza de serpiente."""
    s = wave(f)
    n = len(points) - 1
    pts = [(x + s * i / n, y + s * 1.2 * i / n, r) for i, (x, y, r) in enumerate(points)]
    p.fill(p.tube(*pts), 'tT', shade=1)
    x, y, _ = pts[-1]
    way = -1 if left else 1
    p.fill(p.blob((x - way * 2.6 * k, y), (x, y - 3 * k), (x + way * 4 * k, y - 1.6 * k), (x + way * 6.4 * k, y + 1), (x + way * 3 * k, y + 2.8 * k), (x - way * 2 * k, y + 2.4 * k)), 'tT', shade=1)
    p.stamp(x + (way * 1.6 if left else 1), y - 1.4, 'n' if f == 3 else 'nn\nnG'.replace('G', 'p'))
    if f in (1, 2):
        p.line('G', (x + way * 6 * k, y + 1.4), (x + way * 7.6 * k, y + 2))


def page(p, root, tip, w, tone='lp', ink=True):
    """Página del grimorio: hoja ancha con renglones."""
    (x, y), (tx, ty) = root, tip
    size = max(1, ((tx - x) ** 2 + (ty - y) ** 2) ** 0.5)
    ux, uy = (tx - x) / size, (ty - y) / size
    nx, ny = -uy * w, ux * w
    a = lerp(root, tip, 0.86)
    mask = p.fill(p.hard((x + nx * 0.4, y + ny * 0.4), (a[0] + nx, a[1] + ny), (tx + nx * 0.2, ty + ny * 0.2), (tx - nx, ty - ny), (x - nx * 0.4, y - ny * 0.4)), tone, shade=1)
    if ink:
        for t in (0.62, 0.8):
            c = lerp(root, tip, t)
            p.line('m', (c[0] + nx * 0.4, c[1] + ny * 0.4), (c[0] - nx * 0.5, c[1] - ny * 0.5), within=mask)


def stage1(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # cachorro echado sobre un grimorio abierto
    snake(p, ((22, 47, 2), (14, 47, 1.9), (11, 41, 1.8), (15, 36, 1.7)), f, 0.8)
    with p.at(0, b):
        p.fill(p.hard(curve((17, 52), (21, 43), (31, 41), (39, 45)), curve((42, 50), (38, 54), (20, 54))), 'dml', shade=3, shine=1)
        horns(p, 41, 34, 1.0, 1.0, True, True)
        lion(p, 39, 40, f, 1.14, 0, True)
        p.fill(p.hard(shag(curve((37, 51), (31, 49), (29, 43), (31, 37)), 1.8, 3, -0.2), (35, 38), (36, 46), (40, 49)), 'ml', shade=2)
        horns(p, 36, 35, 1.0, 1.0, False, True)
    # tapas, y hojas que se levantan a cada lado
    p.fill(p.hard((5, 56), (57, 56), (56, 60), (6, 60)), 'kd', shade=1)
    for outer, inner in ((4, 31), (58, 31)):
        way = 1 if outer < inner else -1
        leaf = p.fill(p.hard(curve((outer, 51 - (s > 0.5)), (outer + way * 8, 50), (outer + way * 18, 53), (inner, 56)), (inner, 59), curve((outer + way * 16, 56.6), (outer + way * 1, 57))), 'lp', shade=2)
        for y in (0, 2):
            p.line('m', (outer + way * 4, 52.6 + y), (outer + way * 11, 53 + y), within=leaf)
    p.stamp(29, 57, '.GG.\nGGGG\n.GG.')
    for x in (33, 43):
        p.fill(p.blob((x - 3, 55), (x - 1, 51.4), (x + 3, 51.6), (x + 4.6, 55.4)), 'dml', shade=1)


def stage2(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    snake(p, ((16, 43, 2.6), (9, 44, 2.5), (6.4, 37, 2.3), (11, 32, 2.2), (10.8, 26, 2)), f)
    # lomo de páginas
    with p.at(0, b):
        for tip in ((14, 22), (19, 17), (26, 15)):
            page(p, (28, 41), (tip[0], tip[1] + s), 2.8)
    leg(p, 'k', (25, 46, 3.4), (29, 53, 2.1), (27, 59, 1.9), paw=(3.4, 2.2))
    leg(p, 'k', (41, 46, 3), (40, 53, 2.2), (45, 59, 1.9), paw=(3.4, 2.2))
    with p.at(0, b):
        p.fill(p.hard(curve((14, 45), (19, 39), (29, 40), (38, 36)), curve((46, 41), (45, 50), (38, 53)), curve((28, 49), (17, 51))), 'dml', shade=3, shine=1)
    p.fill(p.blob((13, 46), (18, 40), (25, 42), (26, 50), (20, 54), (15, 52)), 'dml', shade=2, shine=1)
    leg(p, 'dm', (19, 50, 3.6), (15, 55, 2.3), (18, 59, 2.1), paw=(3.8, 2.4), toes='k')
    leg(p, 'dm', (38, 48, 3.6), (38, 54, 2.5), (40, 59, 2.2), paw=(3.8, 2.4), toes='k')
    with p.at(0, b):
        horns(p, 46, 26, 1.0, 1.0, True)
        lion(p, 44, 33, f, 1.04)
        horns(p, 42, 27, 1.0, 1.0)


def stage3(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    snake(p, ((14, 46, 3), (7, 49, 2.9), (5.4, 43, 2.7), (8.6, 39, 2.5), (10, 34, 2.3)), f, 1.1)
    with p.at(0, b):
        # alas de páginas: la lejana en sombra, la cercana escrita
        for tip in ((41, 6), (46, 10), (50, 15)):
            page(p, (33, 37), (tip[0], tip[1] - s), 3, 'dl', False)
        for tip in ((28, 4.6), (34, 4)):
            page(p, (31, 41), (tip[0], tip[1] + s), 3.3)
    leg(p, 'k', (25, 47, 3.8), (30, 54, 2.3), (28, 59, 2.1), paw=(3.6, 2.4))
    leg(p, 'k', (43, 46, 3.4), (44, 53, 2.5), (49, 59, 2.1), paw=(3.8, 2.4))
    with p.at(0, b):
        body = p.fill(p.hard(curve((12, 46), (17, 38), (27, 39), (37, 34)), curve((46, 39), (46, 49), (39, 54)), curve((28, 51), (16, 53))), 'dml', shade=3, shine=1)
        # la cabra nace del lomo y vigila la espalda
        with p.mirror(24):
            p.fill(p.tube((22, 41, 4.4), (22, 33, 3.4), (25, 28, 3)), 'ml', shade=1)
            goat(p, 26, 26 + (f in (2, 3)), f, 0.96)
    p.fill(p.blob((11, 47), (16, 40), (24, 42), (26, 50), (20, 55), (13, 53)), 'dml', shade=2, shine=1)
    leg(p, 'dm', (18, 51, 4), (14, 55, 2.6), (17, 59, 2.3), paw=(4.2, 2.6), toes='G')
    leg(p, 'dm', (39, 48, 4), (38, 54, 2.8), (42, 59, 2.5), paw=(4.2, 2.6), toes='G')
    with p.at(0, b):
        horns(p, 50, 24, 1.1, 1.0, True)
        lion(p, 47.6, 32, f, 1.16, 2)
        horns(p, 45, 25, 1.14, 1.0)
    spark(p, 57, 12 + s, 'T', 'p')
