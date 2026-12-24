"""Serpiente Fractal: cobra esmeralda de frente; su capucha y su corona repiten el mismo triángulo de oro."""

from ..brush import curve, polar, wave

NAME, RARITY, FLIES = 'Serpiente Fractal', 'rare', False
PALETTE = {
    'k': '#1d5a4a', 'd': '#26906e', 'm': '#43c78d', 'l': '#a6f0b6', 'w': '#f8f9d8',
    'g': '#cf8f30', 'y': '#ffd66e', 'T': '#4fdfe0', 'R': '#ff8a6b', 'n': '#15252c',
}
RAMPS = ('kdmlw', 'gy')


def fractal(p, x, y, r):
    """Triángulo de Sierpinski que flota: oro con el hueco invertido."""
    gold = p.fill(p.hard((x, y - r), (x + r, y + r * 0.8), (x - r, y + r * 0.8)), 'gy', shade=1)
    p.patch(gold, p.hard((x - r * 0.46, y), (x + r * 0.46, y), (x, y + r * 0.74)), '')


def coils(p, rings):
    """Rizos apilados, del suelo hacia arriba: (x, y, ancho, alto)."""
    masks = []
    for x, y, w, h in rings:
        masks.append(p.fill(p.oval(x, y, w, h), 'dml', shade=2, shine=1))
    return masks


def rhombs(p, inside, spots, tone='y'):
    for x, y, r in spots:
        p.patch(inside, p.hard((x, y - r), (x + r, y), (x, y + r), (x - r, y)), tone)


def spiral(cx, cy, r, turns, start, w, steps=26):
    """Puntos de una espiral que se cierra, cada vez más delgada."""
    out = []
    for i in range(steps + 1):
        t = i / steps
        x, y = polar(cx, cy, r * (1 - t * 0.86), start + turns * 360 * t)
        out.append((x, y, w * (1 - t * 0.66)))
    return out


def belly(p, x, top, low, w):
    """Vientre claro de placas."""
    skin = p.fill(p.hard((x - w, top), (x + w, top), (x + w * 0.8, low), (x - w * 0.8, low)), 'w', shade=0, seam=False)
    for y in range(round(top) + 2, round(low), 3):
        p.line('l', (x - w, y), (x + w, y), within=skin)


def cobra(p, x, y, f, k=1.0):
    """Cabeza de frente: frente ancha, hocico corto, ojos rasgados de oro y una sonrisa confiada."""
    if f in (1, 2):
        p.line('R', (x, y + 7 * k), (x, y + 9.4 * k))
        p.px('R', (x - 1, y + 10.4 * k), (x + 1, y + 10.4 * k))
    skull = p.fill(p.blob((x - 9 * k, y), (x - 6.6 * k, y - 6 * k), (x, y - 7.6 * k), (x + 6.6 * k, y - 6 * k), (x + 9 * k, y), (x + 6 * k, y + 5 * k), (x, y + 7 * k), (x - 6 * k, y + 5 * k)), 'dml', shade=2, shine=2)
    p.patch(skull, p.blob((x - 6 * k, y + 3 * k), (x, y + 1.6 * k), (x + 6 * k, y + 3 * k), (x + 4 * k, y + 6 * k), (x, y + 7.4 * k), (x - 4 * k, y + 6 * k)), 'l')
    a, c = round(x - 5.4 * k), round(x + 5.4 * k)
    if f == 3:
        p.line('n', (a - 1, y + 1), (a + 2, y + 1))
        p.line('n', (c - 2, y + 1), (c + 1, y + 1))
    else:
        p.stamp(a - 1, y - 2, 'nn..\nnynn\nnyyn\n.nn.')
        p.stamp(c - 2, y - 2, '..nn\nnnyn\nnyyn\n.nn.')
    p.px('k', (x - 1, y + 2 * k), (x + 1, y + 2 * k))
    p.line('k', (x - 4 * k, y + 3.6 * k), (x - 2 * k, y + 4.8 * k), (x + 2 * k, y + 4.8 * k), (x + 4 * k, y + 3.6 * k))
    return skull


def hood(p, x, y, w, h, low, tones='kdm'):
    """Capucha abierta detrás de la cabeza; se cierra en el cuello, a la altura low."""
    return p.fill(p.hard(curve((x - 5, low), (x - w * 0.86, y + h * 0.5), (x - w, y), (x - w * 0.72, y - h * 0.66), (x, y - h), (x + w * 0.72, y - h * 0.66), (x + w, y), (x + w * 0.86, y + h * 0.5), (x + 5, low))), tones, shade=2, shine=2)


def stage1(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # bebé enrollada: carita redonda y la punta de la cola en alto
    p.fill(p.tube((42, 57, 3.4), (51, 56, 3), (55, 49, 2.3), (51, 43 + s, 1.3)), 'dml', shade=1, shine=1)
    p.stamp(49, 40 + round(s), '.y.\nyyy\n.g.')
    low, high = coils(p, ((29, 55.4, 19, 5), (28, 50.4, 12.4, 4.4)))
    rhombs(p, low, ((15, 56, 1.6), (22, 57.4, 1.8), (30, 58, 1.8), (38, 57.4, 1.8)), 'l')
    with p.at(0, b):
        skull = p.fill(p.oval(28, 38, 12, 11), 'dml', shade=3, shine=2)
        p.patch(skull, p.blob((19, 43), (24, 40), (32, 40), (37, 43), (34, 48), (28, 49.4), (22, 48)), 'w')
        p.patch(skull, p.oval(23, 31.4, 4, 2.4, -24), 'w')
        for x in (20, 32):
            p.stamp(x, 36, '....\n....\nn..n\n.nn.' if f == 3 else '.nn.\nnwnn\nnnnn\n.nn.')
        p.px('R', (19, 41), (20, 41), (36, 41), (37, 41))
        p.line('k', (25, 43), (27, 45), (29, 45), (31, 43))
        # gema de la frente
        p.fill(p.hard((28, 28), (30.6, 31.4), (28, 35), (25.4, 31.4)), 'gy', shade=1, seam=False)
        p.px('w', (27, 31))


def stage2(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # cobra erguida: capucha abierta con su marca de oro y cola en espiral
    p.fill(p.tube((40, 57, 3.6), (51, 57, 3.2), (58, 51, 2.6), (59.4, 43, 2.2)), 'dml', shade=1, shine=1)
    with p.at(0, s * 0.5):
        p.fill(p.tube(*spiral(52, 41, 7.8, 1.45, 10, 2.2), curved=False), 'dml', shade=1, shine=1)
    low, high = coils(p, ((28, 55.4, 21, 5), (28, 50, 14, 4.6)))
    rhombs(p, low, ((13, 56, 1.8), (20, 57.6, 2), (28, 58, 2), (36, 57.6, 2)))
    with p.at(0, b):
        back = hood(p, 28, 25, 16 + s * 0.4, 16, 48)
        for side in (-1, 1):
            x = 28 + side * 11.6
            p.patch(back, p.hard((x, 23.4), (x + 3.4, 29), (x, 34.6), (x - 3.4, 29)), 'y')
            p.patch(back, p.hard((x, 26.4), (x + 1.7, 29), (x, 31.6), (x - 1.7, 29)), 'k')
        p.fill(p.tube((28, 30, 6), (28, 40, 5.6), (28, 48, 6.4), curved=False), 'dm', shade=1, seam=False)
        belly(p, 28, 30, 49, 4)
        cobra(p, 28, 21, f, 1.06)
        p.fill(p.hard((28, 9.4), (31, 13.4), (28, 17.4), (25, 13.4)), 'gy', shade=1, seam=False)


def stage3(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # reina: corona, capucha enorme con el fractal y la espiral de la cola a su altura
    p.fill(p.tube((40, 56.4, 4.2), (52, 57, 3.8), (59, 51, 3), (60.2, 35, 2.2)), 'dml', shade=1, shine=1)
    with p.at(0, s * 0.6):
        whirl = p.fill(p.tube(*spiral(52, 34, 8.4, 1.75, 10, 2.2), curved=False), 'dml', shade=1, shine=1)
        rhombs(p, whirl, ((52, 26, 1.4), (44.4, 33, 1.4), (60, 33, 1.4), (52, 42, 1.4)))
    low, high = coils(p, ((27, 55, 23, 5.4), (26, 49, 15.4, 5)))
    rhombs(p, low, ((9, 55, 2), (17, 57.4, 2.4), (26, 58, 2.4), (35, 57.4, 2.4)))
    with p.at(0, b):
        back = hood(p, 25, 27, 21 + s * 0.4, 19, 49)
        # triángulos anidados: oro, turquesa y oro otra vez
        for side in (-1, 1):
            x = 25 + side * 15
            for size, tone in ((6.4, 'y'), (4.2, 'k'), (2.6, 'T')):
                p.patch(back, p.hard((x - side * size * 0.75, 28 - size * 0.9), (x + side * size * 0.75, 28), (x - side * size * 0.75, 28 + size * 0.9)), tone)
            for dx, y in ((-3, 17.4), (-5.4, 37.6)):
                rhombs(p, back, ((x + side * dx, y, 1.8),), 'T')
        p.fill(p.tube((25, 32, 7), (25, 41, 6.4), (25, 48, 7.4), curved=False), 'dm', shade=1, seam=False)
        belly(p, 25, 32, 50, 4.8)
        cobra(p, 25, 23, f, 1.2)
        # corona de tres puntas
        p.fill(p.hard((14.6, 17.4), (13, 6), (19, 11.4), (25, 2.6), (31, 11.4), (37, 6), (35.4, 17.4), (25, 14.6)), 'gy', shade=2)
        p.fill(p.hard((25, 8), (27, 11), (25, 14), (23, 11)), 'T', shade=0, seam=False)
        p.px('w', (13, 6), (25, 3), (37, 6))
    # fractales sueltos
    fractal(p, 50, 7 + (f in (1, 2)), 5)
    fractal(p, 58, 17 - (f in (1, 2)), 3.4)
    fractal(p, 47, 17 + (f in (2, 3)), 2.6)
