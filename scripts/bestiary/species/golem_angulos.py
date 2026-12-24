"""Gólem de Ángulos: bloques de pizarra que un núcleo índigo mantiene juntos."""

from ..parts import crystal, wave

NAME, RARITY, FLIES = 'Gólem de Ángulos', 'epic', False
PALETTE = {
    'k': '#141a2c', 'd': '#46557e', 'm': '#7a8cb4', 'l': '#c0cde0',
    'c': '#4a55e6', 'C': '#8a97ff', 'e': '#e6eaff',
}
MID = 31.5


def block(c, x, y, w, h, deep=3, ramp='dml'):
    """Prisma con tres caras separadas por su línea: arriba luz, frente base, costado sombra."""
    dark, face, light = ramp
    c.poly('k' + dark, [(x + w - deep, y + deep), (x + w, y), (x + w, y + h - deep), (x + w - deep, y + h)])
    c.poly('k' + light, [(x + deep, y), (x + w, y), (x + w - deep, y + deep), (x, y + deep)])
    return c.poly('k' + face, [(x, y + deep), (x + w - deep, y + deep), (x + w - deep, y + h), (x, y + h)])


def facet(c, left, right, ramp='ml'):
    """Placa de dos caras: la izquierda con luz y la derecha en sombra."""
    dark, light = ramp
    c.poly('k' + light, left)
    c.poly('k' + dark, right)


def core(c, x, y, r, f):
    """Núcleo: rombo de cuatro facetas que late."""
    c.poly('kC', [(x, y - r), (x + r, y), (x, y + r), (x - r, y)])
    hot = f in (1, 2)
    c.poly('ke' if hot else 'kC', [(x, y - r), (x, y), (x - r, y)], outline=False, seam=None)
    c.poly('kc', [(x + r, y), (x, y + r), (x, y)], outline=False, seam=None)
    c.stamp(round(x) - 1, round(y) - 1, 'ee\nee')


def gem(c, x, y, r, kind):
    """Poliedro que flota."""
    if kind == 'tetra':
        c.poly('kC', [(x, y - r), (x + r, y + r * 0.8), (x - r, y + r * 0.8)])
        c.poly('kc', [(x, y - r), (x + r, y + r * 0.8), (x, y + r * 0.8)], outline=False, seam=None)
        c.line('e', (x - 1, y), (x - 2, y + 1))
    elif kind == 'octa':
        crystal(c, (x, y + r), (x, y - r), r * 0.8, 'C', 'c', None)
        c.poly('kc', [(x - r * 0.8, y), (x + r * 0.8, y), (x, y + r)])
        c.line('e', (x - 1, y - 2), (x - 1, y - 1))
    else:
        c.poly('kc', [(x, y), (x + r, y - r * 0.5), (x + r, y + r * 0.5), (x, y + r)])
        c.poly('kC', [(x, y), (x - r, y - r * 0.5), (x - r, y + r * 0.5), (x, y + r)])
        c.poly('ke', [(x, y - r), (x + r, y - r * 0.5), (x, y), (x - r, y - r * 0.5)])


def eyes(c, xs, y, f, w=3):
    for x in xs:
        if f == 3:
            c.line('c', (x, y + 1), (x + w - 1, y + 1))
        else:
            c.line('e', (x, y), (x + w - 1, y))
            c.line('C', (x, y + 1), (x + w - 1, y + 1))


def stage1(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # un cubo con piernas y dos puños sueltos
    block(c, 20, 51, 10, 9, 2)
    block(c, 33, 51, 10, 9, 2)
    with c.at(0, b):
        block(c, 7, 41 + s, 9, 10, 3)
        block(c, 48, 41 - s, 9, 10, 3)
        block(c, 19, 31, 26, 20, 5)
        # cara hundida en la piedra
        c.poly('kd', [(21, 38), (38, 38), (38, 44), (21, 44)])
        c.poly('kk', [(22, 39), (37, 39), (37, 43), (22, 43)], outline=False, seam=None)
        eyes(c, (23, 33), 40, f, 4)
        c.line('k', (25, 48), (27, 47))
        c.line('k', (27, 47), (28, 49))
        c.dither('d', 32, 47, 2)
        crystal(c, (32, 32), (32, 25 + (f not in (1, 2))), 2.6, 'C', 'c', None)


def stage2(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    for x in (18, 35):
        block(c, x, 48, 11, 12, 3)
        c.line('k', (x, 56), (x + 7, 56))
    with c.at(0, b):
        # abdomen de dos losas
        c.poly('kd', [(25, 40), (38, 40), (37, 47), (26, 47)])
        c.line('k', (26, 43), (37, 43))
        # torso: dos placas de pecho y las costillas
        c.poly('kdm', [(17, 25), (46, 25), (43, 37), (38, 41), (25, 41), (20, 37)], bevel=2)
        facet(c, [(17, 24), (31, 24), (28, 34), (20, 32)], [(32, 24), (46, 24), (43, 32), (35, 34)], 'ml')
        core(c, MID, 33, 5, f)
        for x, side in ((3, -1), (47, 1)):
            t = s * 0.7 * side
            block(c, x + 3, 32 + t, 8, 7, 2)
            block(c, x, 41 + t, 13, 12, 3)
            c.line('k', (x + 3, 49 + t), (x + 3, 52 + t))
            c.line('k', (x + 6, 49 + t), (x + 6, 52 + t))
            block(c, x + (0 if side < 0 else -1), 20 + t, 14, 11, 4)
        # yelmo
        c.poly('kdm', [(24, 16), (39, 16), (39, 22), (36, 25), (27, 25), (24, 22)], bevel=2)
        facet(c, [(23, 17), (25, 14), (31, 14), (31, 17)], [(32, 14), (38, 14), (40, 17), (32, 17)], 'ml')
        c.poly('kk', [(25, 18), (38, 18), (38, 21), (25, 21)], outline=False, seam=None)
        eyes(c, (26, 35), 19, f)


def stage3(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # piernas abiertas, con rodillera
    for side in (-1, 1):
        def at(x, y, side=side):
            return MID + side * x, y
        c.poly('kdm', [at(4, 41), at(12, 41), at(14, 49), at(5, 49)], bevel=2)
        c.poly('kdml', [at(4, 50), at(15, 50), at(17.5, 60), at(3.5, 60)], bevel=3)
        c.line('k', at(4, 56), at(16, 56))
        crystal(c, at(9.5, 53), at(9.5, 45), 2.6, 'C', 'c', None)
    with c.at(0, b):
        c.poly('kd', [(25, 36), (38, 36), (36, 44), (27, 44)])
        c.line('k', (26, 40), (37, 40))
        # torso en V
        c.poly('kd', [(16, 18), (47, 18), (48, 24), (39, 38), (24, 38), (15, 24)])
        facet(c, [(16, 17), (31, 17), (25, 32), (15, 24)], [(32, 17), (47, 17), (48, 24), (38, 32)], 'ml')
        facet(c, [(16, 17), (31, 17), (31, 20), (20, 21)], [(32, 17), (47, 17), (43, 21), (32, 20)], 'ml')
        c.dither('d', 18, 25, 2)
        # venas de luz que llegan al núcleo
        c.line('C', (20, 27), (24, 30))
        c.line('C', (43, 27), (39, 30))
        core(c, MID, 31, 7, f)
        for side in (-1, 1):
            t = s * 0.8 * side
            x = 9 if side < 0 else 54
            block(c, x - 4, 27 + t, 9, 7, 2)
            # puño de tres dedos
            block(c, x - 7, 36 + t, 14, 13, 3)
            for dx in (-4, -1):
                c.line('k', (x + dx, 44 + t), (x + dx, 48 + t))
            c.line('C', (x - 5, 41 + t), (x + 1, 41 + t))
            # hombrera en pirámide
            facet(c, [(x + side, 9 + t), (x + side * 0.4, 25 + t), (x - 7, 25 + t)], [(x + side, 9 + t), (x + 7, 25 + t), (x + side * 0.4, 25 + t)], 'dl')
            c.line('k', (x - 4, 20 + t), (x, 20 + t))
        # yelmo con cresta de cristal
        c.poly('kdm', [(24, 9), (39, 9), (39, 16), (35, 21), (28, 21), (24, 16)], bevel=2)
        crystal(c, (MID, 9), (MID, 1 + (f in (1, 2))), 3, 'C', 'c', None)
        facet(c, [(23, 11), (27, 6), (31, 9), (31, 12)], [(40, 11), (36, 6), (32, 9), (32, 12)], 'ml')
        c.poly('kk', [(25, 13), (38, 13), (38, 16), (25, 16)], outline=False, seam=None)
        eyes(c, (26, 35), 14, f)
        c.line('k', (29, 19), (34, 19))
    gem(c, 17, 9 + s, 4.4, 'tetra')
    gem(c, 47, 9 - s, 4.4, 'cubo')
