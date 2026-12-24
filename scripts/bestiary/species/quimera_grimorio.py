"""Quimera del Grimorio: león lavanda de frente, con cabra y serpiente a los lados y las alas hechas de páginas."""

from ..brush import curve, lerp, shag, spark, wave

NAME, RARITY, FLIES = 'Quimera del Grimorio', 'mythic', False
PALETTE = {
    'k': '#4b2c86', 'd': '#7446b8', 'm': '#a775e2', 'l': '#d9b6ff', 'p': '#fff3d6',
    'n': '#241440', 'g': '#c0893a', 'G': '#f7c95c', 't': '#1c9ea6', 'T': '#7cf0de',
}
RAMPS = ('kdmlp', 'tT', 'gG')


def lion(p, x, y, f, k=1.0, cub=False, late=0):
    """Cara de frente: orejas redondas, frente clara y hocico de papel."""
    for side in (-1, 1):
        ear = p.fill(p.oval(x + side * 6.6 * k, y - 4.4 * k, 3 * k, 3 * k), 'dm', shade=1)
        p.patch(ear, p.oval(x + side * 6.4 * k, y - 4 * k, 1.5 * k, 1.6 * k), 'l')
    skull = p.fill(p.blob((x - 8 * k, y), (x - 5.6 * k, y - 6 * k), (x, y - 7.4 * k), (x + 5.6 * k, y - 6 * k), (x + 8 * k, y), (x + 5 * k, y + 6 * k), (x, y + 7.6 * k), (x - 5 * k, y + 6 * k)), 'dml', shade=1, shine=1)
    p.patch(skull, p.hard((x - 2 * k, y - 8 * k), (x + 2 * k, y - 8 * k), (x + 1.4 * k, y + 1), (x - 1.4 * k, y + 1)), 'l')
    p.patch(skull, p.oval(x, y + 4.4 * k, 4.6 * k, 3.2 * k), 'p')
    top = round(y + 2 * k)
    p.stamp(x - 1, top, 'nnn\n.n.')
    p.px('n', (x - 2, top + 2), (x - 1, top + 3), (x + 1, top + 3), (x + 2, top + 2))
    shut = (f + late) % 4 == 3
    a, c = round(x - 5 * k), round(x + 5 * k) - 2
    if cub:
        for ex in (a, c):
            p.stamp(ex, y - 2, '...\n...\nnnn' if shut else 'pnn\nnnn\nnTn\n.n.')
    else:
        p.stamp(a, y - 2, '...\nnnn' if shut else 'nn.\nnTn\n.Tn')
        p.stamp(c, y - 2, '...\nnnn' if shut else '.nn\nnTn\nnT.')


def ram(p, x, y, side, k=1.0):
    """Cuerno de carnero: sube, sale hacia fuera y se enrosca bajo la oreja."""
    p.fill(p.tube(*[(x + side * dx * k, y + dy * k, r * k) for dx, dy, r in ((0, 0, 2), (3, -4, 2.2), (8, -4.4, 2.1), (11, 0, 1.8), (9.4, 4.6, 1.4), (6.4, 4, 0.8))]), 'gG', shade=1)


def snake(p, points, f, k=1.0):
    """Cola que acaba en cabeza de serpiente, hacia fuera."""
    s, n = wave(f), len(points) - 1
    pts = [(x + s * 0.8 * i / n, y + s * i / n, r) for i, (x, y, r) in enumerate(points)]
    p.fill(p.tube(*pts), 'tT', shade=1)
    x, y, _ = pts[-1]
    p.fill(p.blob((x - 3.4 * k, y), (x - 1 * k, y - 3.2 * k), (x + 3 * k, y - 2 * k), (x + 5 * k, y + 0.6 * k), (x + 2 * k, y + 2.6 * k), (x - 2.4 * k, y + 2.6 * k)), 'tT', shade=1)
    p.stamp(x, y - 1, '..\nnn' if f == 3 else 'pn\nnn')
    if f in (1, 2):
        p.line('G', (x + 5 * k, y + 1), (x + 6 * k, y + 1))


def leaf(p, root, top, out, low, tone='lp', edge='gG', lines=0, runes=False):
    """
    Media hoja de libro abierta: nace en el hombro (root), sube a top, llega al canto (out) y baja a low.
    El canto y el pie van dorados; los renglones siguen la curva de la hoja.
    """
    sag = lambda a, b, h: [(lerp(a, b, t)[0], lerp(a, b, t)[1] - h * 4 * t * (1 - t)) for t in (0, 0.2, 0.4, 0.6, 0.8, 1)]
    head, foot = sag(root[0], top, 2.4), sag(root[1], low, 2.4)
    gilt = p.fill(p.hard(head, out, low, foot[::-1]), edge, shade=1)
    page = p.fill(p.hard(*[[(x, y - 1.6) for x, y in foot[::-1]]], *[head], (out[0] + (root[0][0] - out[0]) * 0.07, out[1] + 1), (low[0] + (root[0][0] - low[0]) * 0.07, low[1] - 1.8)) & gilt, tone, shade=1, seam=False)
    for i in range(lines):
        t = (i + 1.2) / (lines + 1.2)
        row = [lerp(a, b, t) for a, b in zip(head, foot)]
        p.line('m' if i or not runes else 'd', *row[2:5], within=page)
    return page


def paws(p, y, spots, toes='k'):
    for x in spots:
        foot = p.fill(p.blob((x - 4, y), (x - 3.2, y - 4), (x + 3.2, y - 4), (x + 4, y)), 'dml', shade=0, shine=1)
        for dx in (-1, 1):
            p.px(toes, (x + dx, y), (x + dx, y - 1), within=foot)


def stage1(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # el grimorio abierto
    p.fill(p.hard((4, 51), (60, 51), (60, 60), (4, 60)), 'kd', shade=2)
    p.line('G', (4, 60), (60, 60))
    for side in (0, 1):
        with p.mirror(32) if side else p.at():
            sheet = p.fill(p.hard(curve((6, 50), (13, 46), (23, 46), (32, 50.6)), (32, 59), curve((32, 59), (23, 57), (13, 57), (6, 58.4))), 'lp', shade=2)
            for y in (50, 52.6):
                p.line('g', *[(x, y + dy) for x, dy in ((9, 0), (13, -1), (17, -1))], within=sheet)
    p.line('l', (32, 51), (32, 58))
    p.px('l', (31, 57), (33, 57))
    # echada encima: la cola nace de la cadera y el pecho, los hombros y los brazos son una sola masa
    snake(p, ((40, 47, 2.8), (48, 48, 2.6), (53, 44, 2.3), (51, 39, 2), (54, 34, 1.9)), f, 0.9)
    body = p.hard(curve((17, 54), (18, 47), (22, 41), (32, 38), (42, 41), (46, 47), (47, 54)), (38, 54), (26, 54))
    body = p.fill(body, 'dml', shade=1, shine=1)
    p.patch(body, p.hard((28, 44), (36, 44), (35, 50), (32, 53), (29, 50)), 'l')
    # pliegue entre el brazo y el pecho
    for side in (-1, 1):
        p.line('d', (32 + side * 7, 49), (32 + side * 6, 53), within=body)
    # sombra de contacto sobre la hoja y, encima, las patas
    for x in (21, 43):
        p.fill(p.hard((x - 4, 53), (x + 4, 53), (x + 3.4, 55), (x - 3.4, 55)), 'd', shade=0, seam=False)
    paws(p, 54, (21, 43))
    with p.at(0, b):
        # copete turquesa
        for dx, dy in ((-6, -3), (6, -3), (0, -5.4)):
            p.fill(p.hard((32 + dx * 0.5 - 3, 31), (32 + dx, 28 + dy + s * 0.4), (32 + dx * 0.5 + 3, 31)), 'tT', shade=1)
        lion(p, 32, 37, f, 1.22, True)
        for side in (-1, 1):
            ram(p, 32 + side * 5, 31.6, side, 0.62)


def stage2(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    snake(p, ((40, 47, 2.6), (48, 49, 2.5), (55, 48.4, 2.3), (54, 42, 2)), f)
    with p.at(0, b):
        # primeros brotes: dos hojas por lado
        for side in (0, 1):
            with p.mirror(32) if side else p.at():
                leaf(p, ((25, 34), (25, 40)), (10, 26 - s), (7.4, 27 - s), (9, 35.4 - s), 'lp', 'gG', 1)
                leaf(p, ((26, 31), (26, 38)), (9, 15.4 - s), (6, 17 - s), (8.4, 28 - s), 'lp', 'gG', 2)
    # grimorio cerrado como pedestal
    p.fill(p.hard((7, 51), (57, 51), (57, 61), (7, 61)), 'kdm', shade=2, shine=1)
    block = p.fill(p.hard((11, 53.6), (57.6, 53.6), (57.6, 58), (11, 58)), 'lp', shade=1)
    p.line('g', (12, 56), (56, 56), within=block)
    p.fill(p.hard((29, 51), (35, 51), (35, 61), (29, 61)), 'gG', shade=1)
    p.stamp(31, 55, 'TT\ntT')
    with p.at(0, b * 0.5):
        for x in (22, 42):
            p.fill(p.blob((x - 5, 50), (x - 3.4, 42), (x + 3.4, 42), (x + 5, 50), (x, 52)), 'dm', shade=1)
        chest = p.fill(p.blob((22, 48), (24, 36), (32, 32), (40, 36), (42, 48), (32, 52)), 'dml', shade=2, shine=1)
        p.patch(chest, p.hard((27, 34), (37, 34), (35.4, 42), (32, 46), (28.6, 42)), 'l')
        for x in (28, 36):
            p.fill(p.tube((x, 42, 2.8), (x, 50, 2.6), curved=False), 'dm', shade=1)
    paws(p, 52, (27.4, 36.6), 'G')
    with p.at(0, b):
        # melena incipiente
        for side in (-1, 1):
            p.fill(p.hard((32 + side * 4, 16), shag([(32 + side * 12, 20), (32 + side * 11, 29), (32 + side * 5, 35)][::side], 1.6, 3, 0), (32 + side * 3, 30)), 'tT', shade=1)
        for dx, dy in ((-5, -2.4), (5, -2.4), (0, -5)):
            p.fill(p.hard((32 + dx * 0.5 - 3, 18), (32 + dx, 13 + dy + s * 0.4), (32 + dx * 0.5 + 3, 18)), 'tT', shade=1)
        lion(p, 32, 24, f, 1.16)
        for side in (-1, 1):
            ram(p, 32 + side * 4.6, 17.6, side, 0.86)


def goat(p, x, y, f, k=1.0):
    """Cabra que mira al frente desde el hombro izquierdo: cara larga, orejas caídas y barba."""
    for side in (-1, 1):
        p.fill(p.tube((x + side * 1.8 * k, y - 4 * k, 1.3 * k), (x + side * 2.8 * k, y - 8 * k, 1.1 * k), (x + side * 5 * k, y - 10.4 * k, 0.5)), 'gG', shade=0)
        p.fill(p.hard((x + side * 2.6 * k, y - 3 * k), (x + side * 7 * k, y - 1.4 * k), (x + side * 6 * k, y + 1 * k), (x + side * 2.6 * k, y)), 'dm', shade=0)
    p.fill(p.hard((x - 1.6, y + 5 * k), (x + 1.6, y + 5 * k), (x, y + 10 * k + wave(f) * 0.6)), 'l', shade=0)
    p.fill(p.blob((x - 3.6 * k, y - 3 * k), (x, y - 5 * k), (x + 3.6 * k, y - 3 * k), (x + 2.8 * k, y + 3 * k), (x, y + 6 * k), (x - 2.8 * k, y + 3 * k)), 'lp', shade=1)
    shut = (f + 1) % 4 == 3
    for ex in (round(x - 3 * k), round(x + 3 * k) - 1):
        p.stamp(ex, y - 1, '..\nnn' if shut else 'nn\nnG')
    p.px('n', (x - 1, y + 4 * k), (x + 1, y + 4 * k))


def stage3(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # las alas: dos pares de hojas abiertas detrás de los hombros
    with p.at(0, b):
        for side in (0, 1):
            with p.mirror(32) if side else p.at():
                leaf(p, ((24, 24), (24, 38)), (5, 11 - s), (1.6, 13 - s), (3.4, 32.4 - s), 'ml', 'gG')
                leaf(p, ((25, 20), (25, 35)), (6, 3.6 - s), (2, 5.4 - s), (4, 27.6 - s), 'lp', 'gG', 5, True)
    # serpiente alzada a la derecha y cabra a la izquierda
    snake(p, ((42, 55, 3.4), (51, 57, 3.3), (58.6, 52, 3), (54.6, 46, 2.7), (55, 40, 2.4)), f, 1.1)
    with p.at(0, b * 0.5):
        for x in (20, 44):
            p.fill(p.blob((x - 6, 60), (x - 5, 50), (x + 3, 48), (x + 6, 54), (x + 5, 60)), 'dm', shade=1)
        p.fill(p.tube((22, 52, 4.4), (16, 52, 3.8), (11, 48, 3.2)), 'dm', shade=1)
        p.fill(p.blob((20, 54), (21, 42), (32, 36), (43, 42), (44, 54), (32, 60)), 'dml', shade=2, shine=1)
        for x in (26.6, 37.4):
            p.fill(p.tube((x, 48, 3.8), (x, 58, 3.2), curved=False), 'dm', shade=1)
    paws(p, 60, (26, 38), 'G')
    with p.at(0, b):
        # melena de tinta turquesa, en dos capas
        mane = curve((32, 53), (24, 48), (18.6, 40), (17, 30), (20, 20), (32, 13), (44, 20), (47, 30), (45.4, 40), (40, 48), (32, 53))
        fur = p.fill(p.hard(shag(mane, 2, 4, 0)), 'tT', shade=3)
        p.patch(fur, p.hard(shag(curve((32, 45), (25, 42), (22, 33), (24, 23), (32, 18), (40, 23), (42, 33), (39, 42), (32, 45)), 1.6, 3, 0)), 't')
        lion(p, 32, 28, f, 1.2)
        for side in (-1, 1):
            ram(p, 32 + side * 5, 20, side, 1.06)
        # llama de la frente
        for dx, y in ((-6, 11), (6, 11), (0, 7)):
            p.fill(p.hard((32 + dx * 0.4 - 3.4, 21), (32 + dx, y + s * 0.5), (32 + dx * 0.4 + 3.4, 21)), 'tT', shade=1)
        p.fill(p.hard((32, 17), (33.8, 20), (32, 23), (30.2, 20)), 'gG', shade=1, seam=False)
    goat(p, 10, 46 + (f in (1, 2)), f, 1.04)
    spark(p, 32, 4 + (f in (1, 2)), 'T', 'p')
