"""Gólem de Ángulos: piedra pizarra; la cría lleva un brote y el adulto es un coloso con visor y núcleo de energía."""

from ..brush import eye, wave

NAME, RARITY, FLIES = 'Gólem de Ángulos', 'rare', False
PALETTE = {
    'k': '#465180', 'd': '#6777ab', 'm': '#92a5d0', 'l': '#cbdaf0', 'w': '#fff6e6',
    'g': '#5fa878', 'G': '#a3dd8e', 'v': '#4348c8', 'V': '#c3f0ff', 'n': '#272043', 'c': '#7c8bff',
}
RAMPS = ('kdmlw', 'gG', 'vV')


def block(p, top, front, side=None, tones='dml'):
    """Bloque de tres cuartos: tapa clara, frente medio y costado en sombra."""
    dark, mid, light = tones
    p.fill(p.hard(*front), mid, shade=0)
    if side:
        p.fill(p.hard(*side), dark, shade=0)
    p.fill(p.hard(*top), light, shade=0)


def slab(p, x, y, w, h, d=3, lean=0.0, tones='dml'):
    """Caja con frente w×h desde la esquina superior izquierda y costado de fondo d a la derecha."""
    L = lean
    block(p,
          ((x + L, y), (x + d + L, y - d * 0.7), (x + w + d + L, y - d * 0.7), (x + w + L, y)),
          ((x + L, y), (x + w + L, y), (x + w, y + h), (x, y + h)),
          ((x + w + L, y), (x + w + d + L, y - d * 0.7), (x + w + d, y + h - d * 0.7), (x + w, y + h)), tones)


def moss(p, *spots):
    for x, y, w in spots:
        p.fill(p.blob((x, y), (x + w * 0.5, y - 2), (x + w, y - 0.6), (x + w * 0.8, y + 1.6), (x + w * 0.4, y + 0.8), (x + w * 0.1, y + 2)), 'gG', shade=1)


def face(p, x, y, f, big=True):
    """Ojos de luz a la derecha del bloque, y una boca mínima."""
    art = 'vvv\nvVv\nvvv' if big else 'vvv\nvVv'
    shut = '...\nnnn' + ('\n...' if big else '')
    eye(p, x, y, f, art, shut)
    eye(p, x + 7, y, f, art, shut)
    p.line('n', (x + 4, y + 4), (x + 5, y + 4))


def stage1(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # piedra curiosa con pies cortos y un brote
    slab(p, 33, 56, 6, 4, 2, tones='kdm')
    slab(p, 22, 56, 7, 4.6, 2)
    with p.at(0, b):
        block(p, ((19, 40), (25, 35), (41, 35), (44, 38), (39, 41)),
              ((19, 40), (39, 41), (40, 53), (36, 56), (21, 56), (17, 52)),
              ((39, 41), (44, 38), (46, 50), (40, 56), (36, 56), (40, 53)))
        p.fill(p.tube((29, 37, 0.8), (29, 33, 0.8), (31 + s * 0.6, 30, 0.7)), 'g', shade=0)
        p.fill(p.blob((31 + s * 0.6, 31), (33 + s, 26), (39 + s, 25), (37 + s, 30)), 'gG', shade=1)
        p.fill(p.blob((29, 32), (26 + s * 0.6, 28), (22 + s * 0.6, 28), (24, 32)), 'gG', shade=1)
        moss(p, (19, 41, 7))
        face(p, 26, 45, f)
    # manos sueltas
    slab(p, 11, 47 + s, 4.6, 5, 1.6)
    slab(p, 48, 45 - s, 4, 5, 1.6)


def slate(p, *points, tones='dml', bevel=0.3, side=0.24):
    """Placa de pizarra: silueta angular, bisel de luz arriba y canto de sombra a la derecha."""
    dark, mid, light = tones
    xs, ys = [x for x, _ in points], [y for _, y in points]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    w, h = x1 - x0, y1 - y0
    stone = p.fill(p.hard(*points), mid, shade=0)
    p.patch(stone, p.hard((x1 - w * side, y0 + h * bevel), (x1 + 1, y0 - 1), (x1 + 1, y1 + 1), (x1 - w * side * 1.6, y1 + 1)), dark)
    p.patch(stone, p.hard((x0 - 1, y0 - 1), (x1 + 1, y0 - 1), (x1 - w * side, y0 + h * bevel), (x0 + w * 0.14, y0 + h * bevel), (x0 - 1, y0 + h * (bevel + 0.14))), light)
    return stone


def cube(p, x, y, w, h, c=1.6, **kw):
    """Placa rectangular de esquinas cortadas."""
    return slate(p, (x + c, y), (x + w - c, y), (x + w, y + c), (x + w, y + h - c), (x + w - c, y + h), (x + c, y + h), (x, y + h - c), (x, y + c), **kw)


def core(p, x, y, w, h, f):
    """Rombo de energía en su engaste; late."""
    glow = 0.7 if f in (1, 2) else 0
    p.fill(p.hard((x, y - h - 1.6), (x + w + 1.6, y), (x, y + h + 1.6), (x - w - 1.6, y)), 'k', shade=0, seam=False)
    p.fill(p.hard((x, y - h), (x + w, y), (x, y + h), (x - w, y)), 'c', shade=0, seam=False)
    p.fill(p.hard((x + 0.6, y + 0.6), (x + w, y), (x, y + h)), 'v', shade=0, seam=False)
    p.fill(p.hard((x, y - h * 0.55 - glow), (x + w * 0.45 + glow, y), (x, y + h * 0.35 + glow), (x - w * 0.55 - glow, y)), 'V', shade=0, seam=False)


def visor(p, x, y, f, half=5):
    """Mirada de coloso: ranura en sombra y dos luces que se inclinan hacia el centro."""
    p.stamp(x - half, y, '\n'.join(['k' * (half * 2 + 1)] * 3))
    if f == 3:
        p.line('c', (x - half + 1, y + 2), (x - 2, y + 2))
        p.line('c', (x + 2, y + 2), (x + half - 1, y + 2))
        return
    p.stamp(x - half, y, 'cc..\ncVVc\n.ccc')
    p.stamp(x + half - 3, y, '..cc\ncVVc\nccc.')


def gem(p, x, y, w, h):
    """Octaedro que flota: cuatro caras."""
    p.fill(p.hard((x, y - h), (x + w, y), (x, y + h), (x - w, y)), 'c', shade=0)
    p.fill(p.hard((x, y - h), (x, y + 0.4), (x - w, y)), 'V', shade=0, seam=False)
    p.fill(p.hard((x + 0.6, y + 0.6), (x + w, y), (x, y + h)), 'v', shade=0, seam=False)


def spine(p, x, a, b, w, f):
    """Articulación de energía entre dos piedras."""
    p.fill(p.hard((x - w, a), (x + w, a), (x + w, b), (x - w, b)), 'c', shade=0)
    p.fill(p.hard((x - w * 0.4, a), (x + w * 0.4, a), (x + w * 0.4, b), (x - w * 0.4, b)), 'V' if f in (1, 2) else 'c', shade=0)


def stage2(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # centinela de frente: hombros anchos, visor y puños pesados
    for x in (24, 40):
        spine(p, x, 46, 55, 2.4, f)
        cube(p, x - 5, 46 + b * 0.5, 10, 7)
    slate(p, (17, 60.4), (17.6, 55), (20, 53), (28, 53), (30, 55), (30, 60.4))
    slate(p, (34, 60.4), (34, 55), (36, 53), (44, 53), (46.4, 55), (47, 60.4))
    with p.at(0, b):
        for x in (10, 54):
            spine(p, x, 30, 44, 2.2, f)
        slate(p, (17, 27), (24, 23), (40, 23), (47, 27), (46, 36), (40, 47), (36, 49), (28, 49), (24, 47), (18, 36), bevel=0.2, side=0.2)
        # pliegues del pecho hacia el núcleo
        p.line('d', (20, 30), (26, 35))
        p.line('k', (44, 30), (38, 35))
        p.line('d', (28, 46), (36, 46))
        core(p, 32, 36, 4, 5.4, f)
        # hombreras de una pieza
        slate(p, (3, 26), (7, 20), (14, 18.6), (19, 23), (19, 30), (15, 34), (6, 34), (3, 31))
        slate(p, (45, 23), (50, 18.6), (57, 20), (61, 26), (61, 31), (58, 34), (49, 34), (45, 30))
    with p.at(0, b + s * 0.5):
        for x in (4, 48):
            cube(p, x, 38, 12, 15, 2, bevel=0.26)
            for dx in (3, 6):
                p.line('d', (x + dx, 49), (x + dx, 51))
    with p.at(0, b):
        cube(p, 27, 20, 10, 6, tones='kdm')
        slate(p, (24, 12), (27, 8), (37, 8), (40, 12), (40, 20), (37, 24), (27, 24), (24, 20), bevel=0.24, side=0.2)
        slate(p, (30, 9.6), (32, 6.6), (34, 9.6), (33.4, 13), (30.6, 13), side=0.4)
        visor(p, 32, 14, f)


def stage3(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # coloso: hombreras en pico, peto claro y el núcleo a plena luz
    for x in (23, 41):
        spine(p, x, 44, 54, 3, f)
        cube(p, x - 6, 45 + b * 0.5, 12, 8, 2)
    slate(p, (13, 60.4), (14, 54.4), (17, 52), (28, 52), (30.4, 55), (30.4, 60.4))
    slate(p, (33.6, 60.4), (33.6, 55), (36, 52), (47, 52), (50, 54.4), (51, 60.4))
    with p.at(0, b):
        for x in (9, 55):
            spine(p, x, 30, 43, 2.8, f)
        slate(p, (15, 25), (24, 21), (40, 21), (49, 25), (47, 36), (41, 47), (36, 50), (28, 50), (23, 47), (17, 36), bevel=0.1, side=0.2, tones='kdm')
        # petos claros que enmarcan el núcleo
        slate(p, (16, 25), (24, 21.4), (31, 27), (25, 34), (21, 41), (17, 35), bevel=0.4, side=0.16)
        slate(p, (48, 25), (40, 21.4), (33, 27), (39, 34), (43, 41), (47, 35), bevel=0.4, side=0.3)
        slate(p, (26, 45), (32, 42), (38, 45), (35, 49.4), (29, 49.4), bevel=0.3)
        p.line('c', (24, 26), (28, 30))
        p.line('c', (40, 26), (36, 30))
        core(p, 32, 34.6, 5.6, 6.6, f)
        # hombreras blindadas: dos placas, la de arriba en pico
        for flip in (False, True):
            def at(*spots, flip=flip):
                return [(64 - x if flip else x, y) for x, y in spots]
            slate(p, *at((1.6, 29), (5, 24), (17, 24), (20.4, 29), (17, 34.4), (5, 34.4)), side=0.24)
            slate(p, *at((2.6, 27), (8.4, 12.6), (12, 15), (20, 24), (18, 28), (5, 29)), bevel=0.36, side=0.36)
    with p.at(0, b + s * 0.5):
        for x in (1.6, 47.4):
            cube(p, x, 38, 15, 17, 2.4, bevel=0.24)
            for dx in (4, 7, 10):
                p.line('d', (x + dx, 51), (x + dx, 53))
    with p.at(0, b):
        cube(p, 26, 18, 12, 6, tones='kdm')
        slate(p, (22.6, 12), (26, 6.4), (38, 6.4), (41.4, 12), (40.6, 19), (36, 23.4), (28, 23.4), (23.4, 19), bevel=0.24, side=0.2)
        p.fill(p.hard((32, 2), (34.4, 7), (32, 12), (29.6, 7)), 'c', shade=0)
        p.fill(p.hard((32, 2), (32, 10), (29.6, 7)), 'V', shade=0, seam=False)
        visor(p, 32, 13, f, 6)
        p.line('d', (30, 20), (34, 20))
    gem(p, 18, 7 + s * 1.2, 2.8, 4.4)
    gem(p, 46, 7 - s * 1.2, 2.8, 4.4)
