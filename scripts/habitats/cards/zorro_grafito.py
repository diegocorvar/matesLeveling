"""La montaña del lápiz: una aguja rayada a mano que rompe la noche, pinos a los lados y bruma en los bajos."""

from ..card import motes
from ..scenes import zorro_grafito as home

PALETTE = {**home.PALETTE, 'f': '#9c7f80', 'k': '#7b859a', 'y': '#46506a'}
RAMPS = ('abcdef', 'rstyuk', 'pqv')


def draw(p):
    p.sky(('a', 0), ('b', 18), ('c', 32), ('d', 46), ('e', 58), ('f', 70), sway=2)
    motes(p, 'n', 'w', (12, 10, 1), (24, 26), (8, 34), (98, 12), (110, 24, 1), (102, 36), (88, 6), (40, 8), (30, 42), (116, 46), (18, 52))
    # luna detrás de la cumbre
    p.flat(p.oval(83, 26, 15, 15), 'b')
    p.flat(p.oval(83, 26, 10, 10), 'n')
    p.flat(p.oval(81, 24.5, 7.5, 7.5), 'w')
    # sierras lejanas
    p.fill(p.hard((-2, 74), (8, 68), (16, 75), (28, 62), (36, 74), (36, 104), (-2, 104)), 't', shade=0)
    p.fill(p.hard((122, 70), (112, 66), (104, 74), (92, 60), (84, 72), (84, 104), (122, 104)), 't', shade=0)
    # la aguja
    peak = p.fill(p.hard((16, 110), (26, 82), (32, 70), (36, 52), (44, 38), (48, 26), (55, 12), (60, 18), (66, 30), (74, 42), (80, 56), (90, 72), (96, 86), (106, 110)), 's', shade=0)
    p.patch(peak, p.hard((55, 12), (52, 26), (45, 42), (42, 58), (30, 84), (22, 110), (14, 110), (26, 82), (32, 70), (36, 52), (44, 38), (48, 26)), 'y')
    p.patch(peak, p.hard((55, 12), (57, 24), (52, 28), (49, 38), (45, 36), (42, 46), (38, 48), (48, 26)), 'k')
    p.patch(peak, p.hard((55, 12), (60, 18), (62, 24), (57, 24)), 'n')
    # rayado de lápiz en la cara de la luz y en la sombra
    for x, y, n in ((44, 48, 9), (40, 56, 10), (36, 66, 10), (33, 74, 11), (29, 84, 9), (47, 42, 7)):
        p.line('u', (x, y), (x - n * 0.5, y + n), within=peak)
    for x, y, n in ((74, 48, 9), (80, 60, 8), (86, 72, 9), (92, 84, 10), (68, 38, 8)):
        p.line('t', (x, y), (x - n * 0.5, y + n), within=peak)
    # bruma
    for x0, x1, y, h, tone in ((-6, 36, 88, 3, 'd'), (88, 126, 84, 3, 'd'), (-8, 26, 94, 3, 'n'), (98, 128, 91, 3, 'n')):
        p.fill(p.oval((x0 + x1) / 2, y, (x1 - x0) / 2, h), tone, shade=0)
    for x, base, tall, w in ((4, 102, 58, 13), (112, 103, 64, 14), (20, 104, 40, 9), (97, 104, 36, 8), (28, 105, 22, 6)):
        home.pine(p, x, base, tall, w)
    rock = p.ground('rst', (-2, 106), (18, 102), (40, 98), (80, 97), (102, 101), (122, 106), shade=0)
    p.patch(rock, p.rect(0, 128, 119, 167), 'r')
    p.patch(rock, p.hard((-2, 136), (20, 126), (52, 124), (96, 128), (122, 124), (122, 140), (-2, 140)), 'r')
    for x, y, n in ((12, 108, 8), (18, 107, 9), (24, 109, 8), (30, 112, 7), (104, 107, 8), (98, 106, 9), (110, 109, 8), (92, 112, 6)):
        p.line('u', (x, y), (x - n * 0.6, y + n), within=rock)
