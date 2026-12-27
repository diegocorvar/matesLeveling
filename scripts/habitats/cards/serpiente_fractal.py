"""Templo esmeralda: cada arco guarda otro igual, y en lo alto brilla un triángulo hecho de triángulos."""

from ..canvas import curve
from ..card import both, motes
from ..scenes import serpiente_fractal as home

PALETTE = {**home.PALETTE, 'd': '#26494a', 'p': '#7fb897', 'h': '#e6d48c'}
RAMPS = ('abcd', 'lmnop', 'rst', 'gh')


def triangle(p, x, y, size, depth, tone):
    """Triángulo de Sierpinski con el vértice en (x, y)."""
    if depth == 0:
        for k in range(size):
            p.flat(p.rect(x - k / 2, y + k, x + k / 2, y + k), tone)
        return
    half = size // 2
    triangle(p, x, y, half, depth - 1, tone)
    triangle(p, x - half / 2, y + half, half, depth - 1, tone)
    triangle(p, x + half / 2, y + half, half, depth - 1, tone)


def gate(p, x, base, w, top, thick, tones, inside):
    """Portal ojival."""
    def shape(w, top):
        return p.hard(curve((x - w, base), (x - w, top + w * 1.1), (x - w * 0.6, top + w * 0.42), (x, top)), curve((x, top), (x + w * 0.6, top + w * 0.42), (x + w, top + w * 1.1), (x + w, base)))
    p.fill(shape(w, top), tones, shade=0, shine=2)
    p.flat(shape(w - thick, top + thick * 1.6), inside)
    return shape(w - thick, top + thick * 1.6)


def draw(p):
    p.sky(('b', 0))
    for i, y in enumerate(range(0, 104, 8)):
        p.flat(p.rect(0, y, 119, y), 'c')
        for x in range(4 + i % 2 * 8, 120, 16):
            p.flat(p.rect(x, y, x, y + 7), 'c')
    # arcos chicos a los lados, uno dentro de otro y sobre otro
    def side():
        gate(p, 9, 104, 13, 60, 3, 'lmn', 'b')
        gate(p, 9, 104, 8, 74, 2, 'lmn', 'a')
        gate(p, 9, 104, 4, 87, 1, 'lm', 'a')
        gate(p, 6, 52, 8, 26, 2, 'lmn', 'a')
        gate(p, 6, 52, 4, 37, 1, 'lm', 'a')
        p.fill(p.rect(-2, 53, 20, 56), 'lmn', shade=1)
    both(p, side)
    # el portal grande y los que guarda
    gate(p, 59.5, 104, 44, 2, 7, 'mno', 'c')
    inner = gate(p, 59.5, 104, 36, 14, 3, 'lmn', 'b')
    # vidriera: triángulo que contiene triángulos
    p.flat(p.oval(59.5, 40, 20, 20) & inner, 'c')
    p.flat(p.oval(59.5, 40, 15, 15) & inner, 'd')
    triangle(p, 59.5, 24, 24, 2, 'g')
    triangle(p, 59.5, 24, 12, 1, 'h')
    gate(p, 59.5, 104, 31, 51, 2, 'l', 'a')
    # dovelas
    def joints():
        for a, b in (((16, 60), (22, 62)), ((17, 46), (24, 50)), ((22, 33), (28, 38)), ((30, 21), (35, 27)), ((41, 12), (45, 18)), ((16, 76), (22, 76)), ((16, 90), (22, 90))):
            p.line('l', a, b)
    both(p, joints)
    p.fill(p.hard((55, -2), (64, -2), (62, 11), (57, 11)), 'mno', shade=1)
    p.fill(p.rect(-2, 97, 121, 101), 'rst', shade=1)
    floor = p.ground('rst', (-2, 102), (122, 102), shade=0)
    p.patch(floor, p.rect(0, 126, 119, 167), 'r')
    for y in (106, 113, 124):
        p.patch(floor, p.rect(0, y, 119, y), 'r')
    for y0, y1, step in ((102, 105, 8), (107, 112, 15), (114, 123, 27)):
        for k in range(-9, 10):
            p.patch(floor, p.rect(59.5 + k * step + step / 2, y0, 59.5 + k * step + step / 2, y1), 'r')
    # hiedra
    for x, y, n in ((17, 0, 34), (13, 0, 20), (22, 0, 14), (102, 0, 30), (106, 0, 44), (97, 0, 12), (2, 56, 18), (18, 56, 14), (117, 56, 22), (101, 56, 12), (28, 101, 8), (92, 101, 9)):
        p.line('n', (x, y), (x, y + n))
        p.px('o', *[(x + (1 if k % 6 else -1), y + k) for k in range(2, n, 3)])
        p.px('p', (x, y + n))
    motes(p, 'g', 'h', (34, 50), (84, 48, 1), (30, 72), (90, 78), (40, 34), (79, 32), (29, 90, 1))
