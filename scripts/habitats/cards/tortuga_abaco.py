"""Jardín del ábaco: un ábaco alto como un portal, sauces que cuelgan, una cascada y el estanque con piedras."""

from ..canvas import curve
from ..card import both, motes
from ..scenes import tortuga_abaco as home

PALETTE = {**home.PALETTE, 'd': '#28504e', 'h': '#5f97a3', 'i': '#a8d0cf', 'p': '#62996d'}
RAMPS = ('abcd', 'lmnop', 'efghi', 'rst', 'uvw')


def draw(p):
    p.sky(('b', 0), ('c', 20), ('d', 44), ('c', 66))
    # luz que baja entre las hojas
    p.lift(p.hard((64, -2), (82, -2), (52, 100), (24, 100)) & (p.grid != 'd'))
    for x, y, r in ((0, 70, 24), (118, 66, 24), (22, 80, 14), (98, 80, 14)):
        home.bush(p, x, y, r)
    # cascada al fondo, a la derecha
    fall = p.hard((101, 34), (112, 34), (114, 98), (99, 98))
    p.flat(p.hard((94, 40), (98, 30), (116, 30), (122, 38), (122, 98), (94, 98)), 's')
    p.flat(p.hard((94, 40), (98, 30), (100, 30), (98, 98), (94, 98)), 't')
    p.fill(fall, 'g', shade=0)
    for x, y0, y1, tone in ((103, 34, 92, 'h'), (106, 38, 96, 'f'), (109, 34, 80, 'h'), (111, 50, 98, 'f'), (104, 60, 98, 'i'), (109, 84, 98, 'i')):
        p.flat(p.rect(x, y0, x, y1), tone)
    # el hueco del ábaco queda en penumbra detrás de la criatura
    p.flat(p.rect(24, 24, 95, 98), 'b')
    p.flat(p.oval(59.5, 78, 30, 34) & p.rect(24, 24, 95, 98), 'a')
    rows = {30: 'kkk.wwww....kk.www', 42: 'yy.www....yyyy..ww', 54: 'k................k', 66: 'y................y', 78: 'w................w'}
    for y, row in rows.items():
        p.flat(p.rect(24, y, 95, y), 'u')
        for i, tone in enumerate(row):
            x = 26 + i * 4
            if tone != '.':
                p.flat(p.rect(x - 1, y - 3, x + 1, y + 3) | p.rect(x - 1, y - 2, x + 2, y + 2), tone)
                p.px('u', *[(x + 2, y + d) for d in range(-2, 3)])
    for x in (21, 98):
        p.fill(p.rect(x - 3, 14, x + 3, 100), 'uvw', shade=0, shine=0)
        p.flat(p.rect(x - 3, 14, x - 2, 100), 'w')
        p.flat(p.rect(x + 2, 14, x + 3, 100), 'u')
    p.fill(p.hard(curve((8, 14), (16, 8), (60, 11), (103, 8), (111, 14)), (107, 19), (12, 19)), 'uvw', shade=2)
    p.fill(p.rect(15, 22, 104, 25), 'uvw', shade=1)
    # sauce
    for x, n in ((2, 52), (6, 64), (10, 44), (14, 30), (28, 18), (108, 26), (113, 46), (117, 58), (92, 14), (36, 10)):
        p.line('n', (x, 0), (x + 1, n * 0.6), (x, n))
        p.px('o', *[(x + (-1 if k % 2 else 1), k) for k in range(4, n, 4)])
        p.px('p', (x, n), (x, n - 1))
    # agua y piedras
    p.fill(p.hard((-2, 96), (122, 96), (122, 170), (-2, 170)), 'efg', shade=0)
    p.flat(p.rect(0, 130, 119, 167), 'e')
    for x0, x1, y in ((2, 16, 100), (102, 117, 99), (1, 10, 121), (108, 119, 122), (22, 44, 130), (76, 96, 133), (98, 113, 102)):
        p.flat(p.rect(x0, y, x1, y), 'g')
    p.fill(p.oval(9, 111, 10, 4), 'rst', shade=2)
    p.fill(p.oval(111, 112, 10, 4), 'rst', shade=2)
    p.fill(p.oval(16, 138, 13, 5), 'rst', shade=3)
    stone = p.fill(p.blob((18, 108), (26, 99), (44, 96), (76, 96), (94, 99), (102, 108), (94, 122), (60, 126), (24, 122)), 'rst', shade=4)
    p.patch(stone, p.blob((16, 106), (22, 97), (38, 94), (36, 99), (28, 102), (24, 110)), 'n')
    p.patch(stone, p.blob((84, 95), (96, 98), (106, 108), (98, 110), (92, 103), (86, 100)), 'n')
    p.px('o', (26, 100), (27, 100), (32, 97), (92, 99), (98, 104), (97, 104))
    motes(p, 'p', 'i', (30, 36), (88, 48, 1), (44, 36), (76, 36), (28, 60), (90, 88), (31, 88, 1), (70, 6), (50, 4))
