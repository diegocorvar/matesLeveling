"""Lo alto del acantilado: un arco de runas roto, el sol metiéndose detrás de la peña y nubes encendidas."""

from ..canvas import curve, pillar, polar
from ..card import both, motes
from ..scenes import hipogrifo_runico as home

PALETTE = {**home.PALETTE, 'w': '#f0c070', 'u': '#8f8079', 'n': '#171522'}
RAMPS = ('abcdefw', 'nhij', 'rstu', 'klm')


def streak(p, x0, x1, y, h, tone):
    p.flat(p.oval((x0 + x1) / 2, y, (x1 - x0) / 2, h), tone)


def draw(p):
    p.sky(('a', 0), ('b', 14), ('c', 30), ('d', 48), ('e', 62), ('f', 76), sway=1.5)
    # sol bajo, asomado a la derecha de la peña
    p.flat(p.oval(94, 62, 19, 19), 'f')
    p.flat(p.oval(94, 62, 14, 14), 'w')
    p.flat(p.oval(94, 62, 10, 10), 'g')
    for x0, x1, y, h, tone in ((70, 126, 26, 2.4, 'd'), (84, 124, 30, 1.8, 'e'), (-6, 38, 38, 2.6, 'd'), (-4, 26, 42, 1.8, 'e'), (80, 126, 56, 2, 'd'), (92, 124, 69, 2, 'e'), (-6, 30, 60, 2.4, 'e'), (-6, 20, 70, 2, 'w'), (4, 50, 14, 2, 'c'), (66, 112, 10, 2, 'c')):
        streak(p, x0, x1, y, h, tone)
    # la peña, oscura y fría detrás de la criatura
    p.flat(p.hard((14, 112), (22, 86), (25, 66), (30, 52), (38, 44), (46, 46), (56, 37), (66, 40), (76, 46), (84, 56), (92, 74), (98, 90), (108, 112)), 'h')
    p.flat(p.hard((56, 37), (50, 48), (44, 62), (38, 84), (34, 112), (14, 112), (22, 86), (25, 66), (30, 52), (38, 44), (46, 46)), 'i')
    p.flat(p.hard((56, 37), (46, 46), (38, 44), (30, 52), (28, 58), (38, 50), (45, 52), (54, 43)), 'j')
    p.flat(p.oval(62, 80, 26, 30) & (p.grid == 'h'), 'n')
    p.flat(p.hard((-2, 92), (14, 86), (28, 94), (28, 112), (-2, 112)), 'i')
    p.flat(p.hard((92, 98), (108, 90), (122, 94), (122, 112), (92, 112)), 'i')
    # columnas
    pillar(p, 11, 22, 106, 7, 'stu', cap=2)
    pillar(p, 109, 44, 106, 7, 'stu', broken=10)
    # el arco que salía de la columna, partido
    arch = p.ring(59.5, 22, 48, 7, 118, 178) & p.rect(0, 0, 119, 24)
    p.fill(arch, 'stu', shade=1)
    for i, turn in enumerate((172, 158, 144, 130)):
        x, y = polar(59.5, 22, 48, turn)
        p.px('g', (x, y), (x + 1, y), (x, y + 1))
    # trozos que flotan, sostenidos por las runas
    for x, y, w, h in ((44, -1, 9, 7), (62, 4, 8, 6), (79, 9, 9, 7), (95, 22, 8, 7), (103, 34, 6, 5)):
        p.fill(p.hard((x, y + 1), (x + w * 0.4, y), (x + w, y + 2), (x + w - 1, y + h), (x + w * 0.3, y + h + 1), (x + 1, y + h - 1)), 'stu', shade=2)
        p.px('g', (x + w // 2, y + 3), (x + w // 2, y + 4))
    for i, y in enumerate((30, 41, 52, 63, 74, 85)):
        home.rune(p, 9, y, i, 'g' if i % 2 else 'y')
    for i, y in enumerate((62, 73, 84)):
        home.rune(p, 107, y, i + 2, 'g' if i % 2 else 'y')
    cliff = p.ground('klm', (-2, 104), (28, 100), (60, 98), (92, 100), (122, 105), shade=0)
    p.patch(cliff, p.rect(0, 126, 119, 167), 'k')
    p.patch(cliff, p.hard((-2, 118), (16, 124), (40, 120), (70, 126), (100, 120), (122, 125), (122, 140), (-2, 140)), 'k')
    for i, x in enumerate((6, 20, 94, 108)):
        home.rune(p, x, 110, i, 'y')
    motes(p, 'e', 'g', (30, 40), (22, 54, 1), (92, 82), (24, 78), (74, 30), (52, 26, 1), (86, 40), (36, 18))
