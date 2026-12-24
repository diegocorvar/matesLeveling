"""Gólem de Ángulos: piedra pizarra con ojos de luz; el brote de la cría crece hasta ser corona de cristal y hiedra."""

from ..brush import eye, spark, wave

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


def boulder(p, x, y, w, h, tones='dml', flip=False):
    """Roca tallada: frente, bisel de luz arriba y faceta de sombra a un lado."""
    def at(*spots):
        return [(x + (w * (1 - u) if flip else w * u), y + h * v) for u, v in spots]
    dark, mid, light = tones
    rock = p.fill(p.hard(at((0, 0.36), (0.2, 0.02), (0.74, 0), (1, 0.26), (0.97, 0.76), (0.74, 1), (0.2, 1), (0.02, 0.8))), mid, shade=0)
    p.patch(rock, p.hard(at((0.96, 0.24), (1.1, 0.3), (1.1, 0.8), (0.74, 1.1), (0.62, 0.84), (0.72, 0.32))), dark)
    p.patch(rock, p.hard(at((-0.05, 0.36), (0.2, -0.05), (0.76, -0.05), (1.02, 0.26), (0.7, 0.3), (0.26, 0.28))), light)
    return rock


def joint(p, a, b, r, f):
    """Articulación encendida con la luz del núcleo."""
    p.fill(p.tube((*a, r), (*b, r), curved=False), 'c', shade=0)
    p.line('V' if f in (1, 2) else 'c', a, b)


def heart(p, x, y, r, f):
    """El corazón de la cría, ya engastado en el pecho."""
    glow = 0.6 if f in (1, 2) else 0
    p.fill(p.hard((x, y - r - 1.4), (x + r + 1.4, y), (x, y + r + 1.4), (x - r - 1.4, y)), 'd', shade=0, seam=False)
    p.fill(p.hard((x, y - r), (x + r, y), (x, y + r), (x - r, y)), 'c', shade=0, seam=False)
    p.fill(p.hard((x, y - r * 0.4 - glow), (x + r * 0.4 + glow, y), (x, y + r * 0.4 + glow), (x - r * 0.4 - glow, y)), 'V', shade=0, seam=False)


def visage(p, x, y, f, gap=8):
    """La mirada de la cría: ojos grandes y brillantes, ceja de piedra y media sonrisa."""
    for ex in (x, x + gap):
        eye(p, ex, y, f, 'vvv\nvVV\nvcV\nvvv', '...\n...\nvvv\n...')
    p.line('d', (x - 1, y - 2), (x + 2, y - 1))
    p.line('d', (x + gap, y - 1), (x + gap + 3, y - 2))
    mid = x + gap / 2 + 1
    p.px('n', (mid - 1, y + 5), (mid, y + 6), (mid + 1, y + 6), (mid + 2, y + 5))


def fringe(p, y, *drips):
    """Musgo que escurre por el bisel: (x, largo)."""
    for x, size in drips:
        p.line('G', (x, y), (x, y + size - 1))
        p.px('g', (x, y + size))


def leaf(p, root, tip, w):
    """Hoja del brote: la misma de la cría, con su nervio."""
    (x, y), (tx, ty) = root, tip
    nx, ny = -(ty - y) * w, (tx - x) * w
    mx, my = x + (tx - x) * 0.55, y + (ty - y) * 0.55
    p.fill(p.blob((x, y), (mx + nx, my + ny), (tx, ty), (mx - nx, my - ny)), 'gG', shade=1)


def gem(p, x, y, w, h):
    """Octaedro que flota: cuatro caras."""
    p.fill(p.hard((x, y - h), (x + w, y), (x, y + h), (x - w, y)), 'c', shade=0)
    p.fill(p.hard((x, y - h), (x, y + 0.4), (x - w, y)), 'V', shade=0, seam=False)
    p.fill(p.hard((x + 0.6, y + 0.6), (x + w, y), (x, y + h)), 'v', shade=0, seam=False)


def spike(p, root, tip, w):
    """Cristal del núcleo: prisma con punta, una cara de luz y otra en sombra."""
    (x, y), (tx, ty) = root, tip
    size = max(1, ((tx - x) ** 2 + (ty - y) ** 2) ** 0.5)
    nx, ny = -(ty - y) / size * w, (tx - x) / size * w
    a = (tx - (tx - x) / size * w * 1.7, ty - (ty - y) / size * w * 1.7)
    p.fill(p.hard((x - nx, y - ny), (a[0] - nx, a[1] - ny), (tx, ty), (a[0] + nx, a[1] + ny), (x + nx, y + ny)), 'c', shade=0)
    side = -1 if nx > 0 else 1
    p.fill(p.hard((x + side * nx, y + side * ny), (a[0] + side * nx, a[1] + side * ny), (tx, ty), (x + side * nx * 0.1, y + side * ny * 0.1)), 'V', shade=0, seam=False)


def ivy(p, *points):
    """Hiedra que cuelga: tallo y hojitas alternas."""
    p.line('g', *points)
    for i, (x, y) in enumerate(points[1:]):
        p.stamp(x - 1 + i % 2, y, 'GG\nGg')


def stage2(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # guardián joven: hombros anchos, puños grandes y el brote hecho cresta
    boulder(p, 33, 47, 13, 14, 'kdm')
    boulder(p, 18, 47, 14, 14)
    with p.at(0, 3 + b):
        joint(p, (52, 38), (52, 43), 2.4, f)
        joint(p, (11, 38), (11, 43), 2.6, f)
        boulder(p, 46, 41 - s * 0.6, 12, 13, 'kdm')
        # torso de una sola pieza, con el pecho en facetas
        torso = p.fill(p.hard((13, 32), (20, 27), (44, 27), (51, 32), (48, 43), (41, 51), (23, 51), (16, 43)), 'm', shade=0)
        p.patch(torso, p.hard((44, 26), (52, 32), (48, 44), (41, 52), (37, 52), (42, 41)), 'd')
        p.patch(torso, p.hard((23, 52), (28, 46), (38, 46), (41, 52)), 'd')
        p.patch(torso, p.hard((12, 32), (20, 26), (24, 33), (20, 41), (16, 43)), 'l')
        heart(p, 31, 41, 3.4, f)
        boulder(p, 44, 26, 14, 13, 'kdm')
        boulder(p, 4, 25, 16, 14)
        boulder(p, 3, 41 + s * 0.6, 15, 15)
        for x in (7, 10):
            p.line('d', (x, 51 + s * 0.6), (x, 53 + s * 0.6))
        # cabeza hundida entre los hombros
        skull = p.fill(p.hard((19, 18), (23, 13), (39, 13), (44, 18), (43, 28), (37, 34), (25, 34), (19, 28)), 'm', shade=0)
        p.patch(skull, p.hard((39, 12), (45, 18), (43, 29), (37, 35), (35, 33), (40, 27), (40, 18)), 'd')
        p.patch(skull, p.hard((18, 18), (23, 12), (39, 12), (41, 17), (23, 18)), 'l')
        visage(p, 23, 21, f)
        # cresta: musgo, dos cristales y las hojas de la cría
        spike(p, (26, 15), (22, 7), 2.4)
        spike(p, (38, 15), (42, 8), 2.1)
        p.fill(p.tube((32, 14, 1), (32 + s * 0.5, 10, 0.8)), 'g', shade=0)
        leaf(p, (32 + s * 0.5, 11), (38 + s, 5.6), 0.26)
        leaf(p, (32 + s * 0.5, 11), (27 + s, 5), 0.24)
        moss(p, (20, 15, 9), (27, 14, 9), (35, 15, 8))
        fringe(p, 16, (21, 2), (24, 1), (34, 1), (40, 2))
        moss(p, (6, 27, 11))
        fringe(p, 28, (8, 2), (12, 1))


def stage3(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # coloso amable: corona de cristal, hiedra en los hombros y dos octaedros que lo siguen
    boulder(p, 34, 46, 15, 15, 'kdm')
    boulder(p, 15, 46, 17, 15)
    with p.at(0, b):
        for root, tip, w in (((8, 28), (4, 16), 2.4), ((14, 26), (12.6, 12), 3), ((51, 26), (52.4, 13), 2.9), ((56, 28), (60, 18), 2.3)):
            spike(p, root, tip, w)
        joint(p, (55, 38), (55, 43), 2.8, f)
        joint(p, (9, 38), (9, 43), 3, f)
        boulder(p, 47, 41 - s * 0.6, 15, 16, 'kdm')
        torso = p.fill(p.hard((11, 30), (19, 24), (46, 24), (54, 30), (51, 42), (43, 51), (21, 51), (14, 42)), 'm', shade=0)
        p.patch(torso, p.hard((46, 23), (55, 30), (51, 43), (43, 52), (38, 52), (44, 40)), 'd')
        p.patch(torso, p.hard((21, 52), (27, 46), (38, 46), (43, 52)), 'd')
        p.patch(torso, p.hard((10, 30), (19, 23), (24, 32), (19, 41), (14, 42)), 'l')
        heart(p, 32, 41, 4.4, f)
        for a, z in (((25, 41), (21, 38)), ((39, 41), (43, 38))):
            p.line('c', a, z)
        boulder(p, 45, 23, 17, 16, 'kdm')
        boulder(p, 2, 23, 19, 17)
        boulder(p, 1, 41 + s * 0.6, 18, 18)
        for x in (5, 8, 11):
            p.line('d', (x, 53 + s * 0.6), (x, 56 + s * 0.6))
        # corona, detrás de la frente
        for root, tip, w in (((23, 15), (17.6, 7), 2.2), ((28, 14), (25, 2), 2.7), ((38, 14), (41, 2), 2.7), ((43, 15), (48, 7.4), 2.2)):
            spike(p, root, tip, w)
        skull = p.fill(p.hard((19, 16), (23, 11), (41, 11), (46, 16), (45, 27), (39, 34), (26, 34), (19, 27)), 'm', shade=0)
        p.patch(skull, p.hard((41, 10), (47, 16), (45, 28), (39, 35), (36, 33), (42, 26), (42, 16)), 'd')
        p.patch(skull, p.hard((18, 16), (23, 10), (41, 10), (43, 15), (23, 16)), 'l')
        visage(p, 23, 20, f, 9)
        leaf(p, (33, 12), (37.4 + s, 4), 0.26)
        leaf(p, (33, 12), (29.4 + s, 5), 0.26)
        moss(p, (20, 14, 9), (28, 13, 9), (36, 14, 9))
        fringe(p, 15, (21, 3), (25, 1), (36, 1), (42, 2))
        moss(p, (4, 25, 13), (47, 25, 11))
        ivy(p, (15, 26), (16, 30), (15, 34 + s * 0.4), (17, 38 + s * 0.6))
        ivy(p, (49, 26), (48, 30), (50, 34 + s * 0.4))
    gem(p, 6, 8 + s * 1.4, 3.4, 5)
    gem(p, 58, 8 - s * 1.4, 3.2, 4.8)
