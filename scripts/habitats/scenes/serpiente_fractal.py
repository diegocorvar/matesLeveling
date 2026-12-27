"""Terraza de un templo esmeralda: un arco guarda otro igual, y ese, otro."""

from ..canvas import curve, polar

PALETTE = {
    'a': '#0f1f24', 'b': '#152a2f', 'c': '#1b363a',  # penumbra
    'l': '#1d3c3b', 'm': '#285049', 'n': '#38695b', 'o': '#558a74',  # piedra
    'r': '#192e30', 's': '#223c40', 't': '#36585a',  # losas
    'g': '#a58f4c',
}
RAMPS = ('abc', 'lmno', 'rst')


def arch(p, x, base, w, tall, thick, tones, inside):
    """Arco de medio punto: dovelas y hueco."""
    def shape(w, top):
        return p.hard(curve((x - w, base - tall * 0.5), (x - w * 0.72, top + w * 0.34), (x, top), (x + w * 0.72, top + w * 0.34), (x + w, base - tall * 0.5)), (x + w, base + 0.5), (x - w, base + 0.5))
    p.fill(shape(w, base - tall), tones, shade=0, shine=1)
    p.flat(shape(w - thick, base - tall + thick), inside)


def draw(p):
    p.sky(('b', 0))
    for y in range(8, 72, 9):
        p.flat(p.rect(0, y, 159, y), 'c')
    for i, y in enumerate(range(0, 72, 9)):
        for x in range(4 + i % 2 * 9, 160, 18):
            p.flat(p.rect(x, y, x, y + 8), 'c')
    # a los lados, la misma figura a la mitad y a la cuarta parte
    for x in (17, 142):
        arch(p, x, 73, 17, 46, 4, 'lmn', 'b')
        arch(p, x, 73, 11, 32, 3, 'lmn', 'a')
        arch(p, x, 73, 6, 19, 2, 'lm', 'a')
    arch(p, 79.5, 73, 44, 69, 7, 'lmn', 'b')
    arch(p, 79.5, 73, 34, 57, 3, 'l', 'a')
    arch(p, 79.5, 73, 24, 41, 2, 'c', 'a')
    # dovelas de la portada
    for turn in range(24, 157, 12):
        x, y = polar(79.5, 47, 43, turn)
        x2, y2 = polar(79.5, 47, 38, turn)
        p.line('l', (x, y), (x2, y2))
    p.fill(p.hard((75, 2), (84, 2), (83, 13), (76, 13)), 'mno', shade=1)
    # triángulo que contiene triángulos, en la clave
    p.px('g', (79, 5), (80, 5), (78, 9), (81, 9), (77, 10), (78, 10), (81, 10), (82, 10), (79, 6), (80, 6))
    p.fill(p.rect(-2, 70, 161, 74), 'rst', shade=1)
    floor = p.ground('rst', (-2, 76), (162, 76), shade=0)
    # losas que se repiten cada vez más chicas hacia el fondo
    for y in (79, 84, 91):
        p.patch(floor, p.rect(0, y, 159, y), 'r')
    for y0, y1, step in ((76, 78, 8), (80, 83, 14), (85, 90, 24), (92, 95, 40)):
        for k in range(-12, 13):
            p.patch(floor, p.rect(80 + k * step + step / 2, y0, 80 + k * step + step / 2, y1), 'r')
    # musgo que cuelga
    for x, n in ((36, 7), (39, 4), (121, 8), (124, 5), (2, 6), (157, 7), (30, 4)):
        p.line('n', (x, 74), (x, 74 + n))
        p.px('o', (x, 74 + n))
