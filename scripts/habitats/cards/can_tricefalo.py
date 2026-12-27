"""La caverna de las tres bocas: columnas de basalto como un órgano, coladas de brasa y ceniza encendida que sube."""

from ..canvas import curve
from ..card import both, motes
from ..scenes import can_tricefalo as home

PALETTE = {**home.PALETTE, 'f': '#646b80', 'u': '#ffdf9a'}
RAMPS = ('abcdef', 'pqrstu')


def organ(p, x, top, w, base):
    """Columna de basalto que cuelga o que sube, con su tapa."""
    p.flat(p.rect(x, top, x + w - 1, base), 'c')
    p.flat(p.rect(x, top, x + 1, base), 'd')
    p.flat(p.rect(x + w - 3, top, x + w - 1, base), 'b')
    p.flat(p.hard((x - 0.5, top + 0.5), (x + 1.5, top - 2), (x + w - 2.5, top - 2), (x + w - 0.5, top + 0.5), (x + w - 2.5, top + 2.5), (x + 1.5, top + 2.5)), 'e')


def mouth(p, x, y, w, base, deep=1.0):
    hole = p.hard(curve((x - w, base), (x - w, y + w), (x, y), (x + w, y + w), (x + w, base)))
    p.fill(hole, 'a', shade=0)
    for k, tall, tone in ((1.1, 0.75, 'p'), (0.85, 0.5, 'q'), (0.6, 0.3, 'r'), (0.35, 0.14, 's')):
        p.patch(hole, p.oval(x, base, w * k, (base - y) * tall * deep), tone)
    return hole


def draw(p):
    p.sky(('b', 0))
    p.flat(p.oval(59.5, 40, 56, 40), 'c')
    p.flat(p.oval(59.5, 44, 46, 34), 'b')
    # tres bocas: la de en medio arriba, dos a los lados
    mouth(p, 59.5, 10, 15, 46)
    mouth(p, 21, 32, 11, 74)
    mouth(p, 98, 32, 11, 74)
    p.fill(p.hard((40, 46), (79, 46), (84, 52), (36, 52)), 'cde', shade=2)
    # techo
    for x, low, w in ((-2, 26, 8), (6, 16, 7), (13, 22, 6), (30, 12, 6), (36, 20, 6), (42, 9, 6), (72, 9, 6), (78, 18, 6), (84, 12, 6), (101, 20, 6), (107, 14, 7), (114, 28, 8)):
        p.flat(p.hard((x, -2), (x + w, -2), (x + w, low - 4), (x + w / 2, low), (x, low - 4)), 'c')
        p.flat(p.rect(x, 0, x + 1, low - 5), 'd')
        p.flat(p.rect(x + w - 1, 0, x + w - 1, low - 4), 'a')
    # detrás de la criatura, sombra
    p.flat(p.hard(curve((26, 100), (27, 72), (36, 54), (59.5, 50), (83, 54), (92, 72), (93, 100))), 'a')
    # columnas en escalera a los lados
    for x, top in ((18, 84), (11, 70), (4, 56), (-3, 44), (14, 94), (7, 90)):
        organ(p, x, top, 8, 110)
    for x, top in ((94, 84), (101, 70), (108, 56), (115, 44), (98, 94), (105, 90)):
        organ(p, x, top, 8, 110)
    # coladas de brasa entre las columnas
    for x, y0, y1 in ((10, 72, 104), (108, 74, 104), (3, 58, 92), (115, 60, 88)):
        p.flat(p.rect(x, y0, x + 1, y1), 'r')
        p.flat(p.rect(x, y0, x, y1 - 8), 's')
        p.flat(p.rect(x, y0, x, y0 + 5), 't')
    floor = p.ground('bcd', (-2, 106), (26, 100), (60, 98), (94, 100), (122, 106), shade=0)
    p.patch(floor, p.rect(0, 128, 119, 167), 'b')
    # grietas
    def cracks():
        p.line('r', (0, 112), (10, 108), (18, 113), (28, 111), (34, 117))
        p.line('r', (10, 108), (12, 104))
        p.line('r', (18, 113), (16, 122), (24, 128), (22, 138))
        p.line('q', (22, 138), (30, 146), (28, 156))
        p.px('t', (10, 108), (11, 108), (18, 113), (18, 114), (24, 128))
        p.px('s', (28, 111), (16, 122), (16, 121), (9, 109))
    both(p, cracks)
    motes(p, 's', 'u', (24, 60, 1), (30, 46), (95, 62, 1), (90, 48), (36, 36), (84, 34), (12, 48), (108, 46), (59, 38), (52, 30), (67, 26), (28, 84), (92, 80), (21, 68), (99, 70))
