"""La cumbre del cosmos: la lemniscata enciende el cielo, a medio dibujar, entre dos columnas de nebulosa."""

from math import cos, pi, sin

from ..card import both, motes
from ..scenes import dragon_infinito as home

PALETTE = {**home.PALETTE, 'h': '#3c8a9c', 'i': '#2a1c44', 'j': '#45285c', 'k': '#6e3a78', 'l': '#a65590', 'o': '#ffe7a8', 'p': '#8a6a3a'}
RAMPS = ('abcdefh', 'cijkl', 'rstu', 'pgo')


def loop(t, w=51, h=13, cy=37):
    a = 2 * pi * t
    k = 1 + sin(a) ** 2
    return 59.5 + w * cos(a) / k, cy + h * 2 * sin(a) * cos(a) / k


def draw(p):
    p.sky(('b', 0), ('a', 48))
    # nebulosa: una columna magenta y otra turquesa que se abrazan arriba
    for tone, k in (('i', 1.0), ('j', 0.72), ('k', 0.44), ('l', 0.2)):
        p.flat(p.tube((-8, 100, 14 * k), (6, 74, 20 * k), (14, 48, 15 * k), (6, 22, 16 * k), (24, -4, 18 * k)), tone)
    for tone, k in (('c', 1.0), ('d', 0.76), ('e', 0.52), ('f', 0.3), ('h', 0.13)):
        p.flat(p.tube((130, 96, 14 * k), (114, 78, 20 * k), (104, 54, 15 * k), (114, 26, 17 * k), (96, -6, 20 * k)), tone)
    # planeta con anillo, lejos
    p.fill(p.oval(103, 64, 6, 6), 'jkl', shade=3, shine=2)
    p.flat(p.ring(103, 64, 11, 1.4, 170, 370, squash=0.28) | p.ring(103, 64, 11, 1.4, 0, 12, squash=0.28), 'g')
    # la lemniscata: trazo grueso con filo de luz; una parte todavía son puntos
    path = [loop(i / 240) for i in range(241)]
    for x, y in path[:188] + path[226:]:
        p.flat(p.oval(x, y, 2.6, 2.6), 'p')
    for x, y in path[:186] + path[228:]:
        p.flat(p.oval(x, y, 1.5, 1.5), 'g')
    for i, (x, y) in enumerate(path):
        if i < 184 or i > 229:
            p.px('o', (x, y))
        elif i % 6 == 0 and 190 < i < 226:
            p.px('n', (x, y), (x + 1, y))
    motes(p, 'm', 'n', (path[187][0], path[187][1], 2), (path[227][0], path[227][1], 1))
    # detrás de la criatura, el vacío
    p.flat(p.oval(59.5, 78, 31, 31), 'a')
    motes(p, 'm', 'n', (59, 18, 1), (34, 8), (84, 6), (30, 54, 1), (90, 50), (46, 48), (74, 46), (6, 40), (113, 40, 1), (22, 84), (98, 88), (4, 60, 1), (44, 4), (70, 18), (26, 66), (92, 74, 1), (116, 8), (4, 8))
    # picos y la cumbre
    p.fill(p.hard((-2, 116), (-2, 84), (6, 74), (13, 88), (20, 80), (32, 104), (34, 116)), 'rs', shade=0)
    p.flat(p.hard((6, 74), (13, 88), (18, 116), (8, 116)), 'r')
    p.fill(p.hard((86, 116), (90, 100), (102, 82), (109, 92), (116, 78), (122, 86), (122, 116)), 'rs', shade=0)
    p.flat(p.hard((102, 82), (109, 92), (112, 116), (102, 116)), 'r')
    p.px('u', (6, 74), (5, 75), (102, 82), (101, 83), (116, 78), (115, 79), (20, 80))
    top = p.fill(p.hard((-2, 170), (-2, 122), (12, 112), (24, 102), (40, 98), (80, 98), (96, 102), (108, 113), (122, 122), (122, 170)), 'rst', shade=0)
    p.patch(top, p.hard((24, 102), (40, 98), (44, 99), (30, 106), (16, 116), (-2, 128), (-2, 122), (12, 112)), 't')
    p.patch(top, p.hard((-2, 130), (24, 122), (60, 126), (96, 122), (122, 130), (122, 170), (-2, 170)), 'r')
    p.px('u', (26, 101), (30, 100), (34, 99), (38, 98), (84, 99), (90, 100), (95, 102))
    # el trazo toca la cumbre: polvo dorado en las grietas
    for path in (((14, 118), (24, 113), (30, 116), (38, 112)), ((106, 118), (97, 113), (90, 117), (82, 113))):
        p.line('p', *path)
        p.px('o', path[1], path[-1])
