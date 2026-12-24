"""Gólem de Ángulos: piedra pizarra con musgo y corazón índigo; sus bloques flotan sin tocarse y se inclina al andar."""

from ..brush import eye, spark, wave

NAME, RARITY, FLIES = 'Gólem de Ángulos', 'rare', False
PALETTE = {
    'k': '#465180', 'd': '#6777ab', 'm': '#92a5d0', 'l': '#cbdaf0', 'w': '#fff6e6',
    'g': '#5fa878', 'G': '#a3dd8e', 'v': '#4348c8', 'V': '#c3f0ff', 'n': '#272043',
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


def core(p, x, y, r, f):
    """Corazón índigo que late."""
    glow = 0.5 if f in (1, 2) else 0
    p.fill(p.hard((x, y - r - glow), (x + r + glow, y), (x, y + r + glow), (x - r - glow, y)), 'v', shade=0)
    p.fill(p.hard((x, y - r * 0.5), (x + r * 0.5, y), (x, y + r * 0.5), (x - r * 0.5, y)), 'V', shade=0)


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


def stage2(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # paso largo: tronco inclinado hacia la derecha
    slab(p, 39, 53, 8, 7, 2.6, tones='kdm')
    slab(p, 38, 46, 6, 5, 2, tones='kdm')
    slab(p, 17, 53.4, 9.6, 7, 3)
    slab(p, 21, 46, 7, 5.4, 2.4)
    with p.at(0, b):
        # puño lejano adelantado
        slab(p, 49, 35 - s, 6.6, 7.6, 2.6, tones='kdm')
        slab(p, 47, 28 - s * 0.5, 5, 5, 2, tones='kdm')
        block(p, ((21, 27), (27, 23), (46, 23), (41, 27)),
              ((21, 27), (41, 27), (39, 40), (34, 44), (24, 44), (20, 38)),
              ((41, 27), (46, 23), (45, 36), (38, 44), (34, 44), (39, 40)))
        core(p, 31, 35, 4.4, f)
        # cabeza baja y adelantada
        block(p, ((31, 13), (36, 9.6), (50, 9.6), (46, 13)),
              ((31, 13), (46, 13), (46.4, 21), (43, 23), (33, 23), (31, 20)),
              ((46, 13), (50, 9.6), (50.4, 18.6), (43, 23), (46.4, 21)))
        face(p, 35, 15, f, False)
        moss(p, (30, 13, 7), (20, 27.4, 8))
        # hombro y puño cercanos, colgando atrás
        slab(p, 11, 26 + s * 0.4, 8, 7, 3)
        slab(p, 8, 37 + s, 8.6, 9, 3)
        p.line('d', (11, 41 + s), (11, 44 + s))
        p.line('d', (14, 41 + s), (14, 44 + s))


def stage3(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # coloso a media zancada, puño en alto y esquirlas en órbita
    slab(p, 41, 52, 9, 7.4, 3, tones='kdm')
    slab(p, 39, 44, 7, 6, 2.4, tones='kdm')
    slab(p, 13, 52.4, 11, 7.4, 3.4)
    slab(p, 18, 44, 8, 6.4, 2.8)
    with p.at(0, b):
        slab(p, 50, 22 - s, 6, 7, 2.6, tones='kdm')
        slab(p, 48, 8 - s * 1.4, 9, 10, 3.4, tones='dml')
        p.line('d', (51, 12 - s * 1.4), (51, 16 - s * 1.4))
        p.line('d', (54, 12 - s * 1.4), (54, 16 - s * 1.4))
        block(p, ((17, 22), (24, 17), (49, 17), (43, 22)),
              ((17, 22), (43, 22), (41, 35), (34, 42), (24, 42), (17, 34)),
              ((43, 22), (49, 17), (47.6, 31), (39, 42), (34, 42), (41, 35)))
        core(p, 30, 31, 5.6, f)
        for a, c in (((23, 25), (26, 28)), ((37, 25), (34, 28)), ((30, 38), (30, 40))):
            p.line('v', a, c)
        block(p, ((26, 7), (31, 3.4), (46, 3.4), (42, 7)),
              ((26, 7), (42, 7), (42.4, 15), (39, 18), (29, 18), (26, 14)),
              ((42, 7), (46, 3.4), (46.4, 12.6), (39, 18), (42.4, 15)))
        face(p, 31, 9, f, False)
        # cristales del hombro
        for root, tip in (((13, 19), (9, 8)), ((16, 18), (16, 5)), ((19, 19), (22, 10))):
            (x, y), (tx, ty) = root, tip
            p.fill(p.hard((x - 2, y), (tx, ty), (x + 2, y)), 'v', shade=0)
            p.fill(p.hard((x, y), (tx, ty), (x + 2, y)), 'V', shade=0)
        slab(p, 7, 21 + s * 0.4, 11, 9, 3.6)
        slab(p, 4, 34 + s, 11, 11.6, 3.6)
        for x in (7, 10, 13):
            p.line('d', (x, 39.6 + s), (x, 43 + s))
        moss(p, (7, 21.4 + s * 0.4, 9), (27, 7, 6), (18, 22.4, 6))
    spark(p, 57, 42 + s, 'v', 'V')
    spark(p, 7, 51 - s, 'v', 'V')
