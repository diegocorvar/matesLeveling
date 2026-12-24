"""Gólem de Ángulos: bloques de pizarra que un núcleo índigo mantiene juntos."""

from ..engine import wave

NAME, RARITY, FLIES = 'Gólem de Ángulos', 'epic', False
PALETTE = {
    'k': '#36436e', 'd': '#54648f', 'm': '#7d90b4', 'l': '#b3c2d8', 'h': '#e9f0f8',
    'c': '#5b66ee', 'C': '#7c8bff', 'e': '#cdd4ff', 'w': '#ffffff',
}


def block(c, left, top, w, h, cut=0.0, depth=2.0, ramp='dmlh'):
    """Prisma visto de frente: cara, canto de arriba con luz y canto derecho en sombra."""
    dark, face, light, shine = ramp
    r, bottom = left + w, top + h
    shape = [(left + cut, top), (r - cut, top), (r, top + cut), (r, bottom - cut), (r - cut, bottom), (left + cut, bottom), (left, bottom - cut), (left, top + cut)]
    mask = c.poly('k' + face, shape)
    c.poly('k' + light, [(left, top - 1), (r, top - 1), (r - depth, top + depth), (left + depth * 0.4, top + depth)], within=mask)
    c.poly('k' + dark, [(r + 1, top), (r + 1, bottom + 1), (left, bottom + 1), (left + depth, bottom - depth * 0.6), (r - depth, bottom - depth * 0.6), (r - depth, top + depth)], within=mask)
    c.px(shine, (left + cut + 1, top + 1), (left + cut + 2, top + 1))
    return mask


def solid(c, x, y, r, kind, ramp='dmlh'):
    """Poliedro que flota: 'octa', 'tetra' o 'cubo', con una cara por tono."""
    dark, face, light, _ = ramp
    if kind == 'octa':
        c.poly('k' + face, [(x, y - r), (x + r * 0.8, y), (x, y + r), (x - r * 0.8, y)])
        mask = c.poly('k' + light, [(x, y - r), (x, y), (x - r * 0.8, y)], outline=False, seam=None)
        c.poly('k' + dark, [(x, y + r), (x, y), (x + r * 0.8, y)], outline=False, seam=None)
        return mask
    if kind == 'tetra':
        c.poly('k' + light, [(x, y - r), (x + r, y + r * 0.8), (x - r, y + r * 0.8)])
        return c.poly('k' + dark, [(x, y - r), (x + r, y + r * 0.8), (x + r * 0.1, y + r * 0.8)], outline=False, seam=None)
    c.poly('k' + face, [(x, y - r), (x + r, y - r * 0.45), (x + r, y + r * 0.5), (x, y + r), (x - r, y + r * 0.5), (x - r, y - r * 0.45)])
    c.poly('k' + light, [(x, y - r), (x + r, y - r * 0.45), (x, y), (x - r, y - r * 0.45)], outline=False, seam=None)
    return c.poly('k' + dark, [(x + r, y - r * 0.45), (x + r, y + r * 0.5), (x, y + r), (x, y)], outline=False, seam=None)


def core(c, x, y, r, f):
    """Núcleo: rombo encendido que late."""
    c.poly('kcC', [(x, y - r), (x + r, y), (x, y + r), (x - r, y)], bevel=1.5)
    c.px('e', (x, y), (x - 1, y), (x, y - 1), (x - 1, y - 1)) if r > 2 else c.px('e', (x, y))
    if f in (1, 2):
        c.px('w', (x, y), (x - 1, y - 1))
        c.px('e', (x - 2, y), (x + 1, y), (x, y + 1), (x, y - 2)) if r > 2.5 else None


def glow_eyes(c, x1, x2, y, f, w=2, h=2):
    for x in (x1, x2):
        if f == 3:
            c.line('C', (x, y + 1), (x + w - 1, y + 1))
        else:
            for j in range(h):
                c.line('e' if j == 0 else 'C', (x, y + j), (x + w - 1, y + j))


def stage1(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # un cubo con piernas
    for x in (16, 26):
        block(c, x, 39, 5.5, 4.6, 0, 1.4)
    with c.at(0, b):
        block(c, 8.5, 31 + s * 0.6, 5, 6.5, 0, 1.5)
        block(c, 33.5, 31 - s * 0.6, 5, 6.5, 0, 1.5)
        block(c, 14, 23, 19, 16, 2, 3)
        c.poly('kdk', [(16.5, 27), (30, 27), (30, 33), (16.5, 33)], bevel=9, bias=1, seam=None, outline=False)
        glow_eyes(c, 18, 26, 28, f, 3, 3)
        c.px('w', (18, 28), (26, 28)) if f != 3 else None
        c.line('d', (28, 35), (30, 37))
        c.line('d', (16, 24), (18, 25))
        core(c, 23, 36, 2, f)
        solid(c, 23.5, 20 - (f in (1, 2)) * 0.6, 2.9, 'octa', 'cCee')


def stage2(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # bloques separados: hombros, brazos y puños sueltos
    for x in (13.5, 26.5):
        block(c, x + 1, 33.5, 5.5, 5, 0, 1.4)
        block(c, x, 38.5, 7.5, 5.2, 0, 1.8)
    with c.at(0, b):
        block(c, 15, 28, 17, 5.5, 1.5, 2)
        c.poly('kdml', [(12, 17), (35, 17), (33, 28), (28, 31), (19, 31), (14, 28)], bevel=3.5)
        c.poly('kl', [(13, 17), (34, 17), (31, 19.5), (16, 19.5)], outline=False, seam=None)
        c.line('k', (15, 21), (18, 24))
        c.line('k', (32, 21), (29, 24))
        core(c, 23.5, 25, 3.6, f)
        for x, side in ((8, -1), (39, 1)):
            solid(c, x, 18 + s * 0.5 * side, 4.4, 'cubo')
            block(c, x - 2.6, 24 + s * 0.5 * side, 5, 4.5, 0, 1.4)
            block(c, x - 3.8, 30 + s * side, 7.5, 7, 0.6, 2)
            c.px('C', (x - 1, 26 + s * 0.5 * side), (x, 26 + s * 0.5 * side))
        block(c, 17.5, 9.5, 12, 8, 1, 2)
        c.line('k', (18, 13), (29, 13))
        glow_eyes(c, 19, 26, 13, f)
        c.poly('kdml', [(18, 10), (23.5, 7.4), (29, 10)], bevel=1)


def stage3(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # piernas en pirámide truncada
    for x, side in ((15.5, -1), (31.5, 1)):
        c.poly('kdml', [(x - 3, 31), (x + 3, 31), (x + 5, 43.6), (x - 5, 43.6)], bevel=2.5)
        c.line('k', (x - 4, 38), (x + 4, 38))
        c.px('C', (x - 1, 35), (x, 35), (x - 0.5, 36))
    with c.at(0, b):
        # torso facetado
        c.poly('kdml', [(11, 14), (36, 14), (37, 20), (31, 31), (27, 34), (20, 34), (16, 31), (10, 20)], bevel=4)
        c.poly('kl', [(12, 14), (35, 14), (29, 18), (18, 18)], outline=False, seam=None)
        c.poly('kd', [(36.5, 19), (30, 31), (27, 33), (29, 23)], outline=False, seam=None)
        c.line('k', (13, 19), (18, 23), (17, 29))
        c.line('k', (34, 19), (29, 23), (30, 29))
        # núcleo con tres vértices de luz
        core(c, 23.5, 24, 5, f)
        c.line('C', (18, 18), (20, 20))
        c.line('C', (29, 18), (27, 20))
        c.line('C', (23.5, 31), (23.5, 32))
        for x, side in ((6.5, -1), (40.5, 1)):
            # brazo de bloques y puño enorme
            block(c, x - 2.6, 22 + s * 0.4 * side, 5.4, 5, 0, 1.5)
            c.px('C', (x - 1, 24 + s * 0.4 * side), (x, 24 + s * 0.4 * side))
            block(c, x - 4.8, 29 + s * side * 0.8, 9.6, 9, 1, 2.4)
            c.line('d', (x - 2, 34 + s * side * 0.8), (x - 2, 36 + s * side * 0.8))
            c.line('d', (x + 1, 34 + s * side * 0.8), (x + 1, 36 + s * side * 0.8))
            # hombreras de pirámide
            c.poly('kl', [(x + side, 10), (x + 5.5, 20), (x - 5.5, 20)])
            c.poly('km', [(x + side, 10), (x + 5.5, 20), (x - 1, 20)], outline=False, seam=None)
            c.poly('kd', [(x + side, 11), (x + 5.5, 20), (x + 2.5, 20)], outline=False, seam=None)
        # cabeza con visera y cresta
        c.poly('kdml', [(17, 9), (20, 5), (27, 5), (30, 9), (29, 15), (26, 17.5), (21, 17.5), (18, 15)], bevel=2.5)
        c.line('k', (18, 10), (29, 10))
        c.line('k', (18, 11), (29, 11))
        glow_eyes(c, 19, 26, 10, f, 3)
        c.px('w', (19, 10), (28, 10)) if f != 3 else None
        c.line('k', (23, 14), (24, 14))
        solid(c, 23.5, 4 - (f in (1, 2)) * 0.6 + 0.6, 3, 'octa', 'cCee')
    # poliedros en órbita
    solid(c, 12, 6 + s, 3.6, 'tetra', 'cCee')
    solid(c, 35.5, 6 - s, 3.6, 'cubo', 'cCee')
