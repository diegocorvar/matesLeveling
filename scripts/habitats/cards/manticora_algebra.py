"""El paso del cañón: paredes en capas que se cierran en lo alto, un filo de cielo encendido y las equis talladas."""

from ..card import both, motes
from ..scenes import manticora_algebra as home

PALETTE = {**home.PALETTE, 'f': '#c07a48', 'h': '#f2d9a0', 't': '#c9935c', 'n': '#1a1a26'}
RAMPS = ('nabcdef', 'pqrst', 'klm')


def draw(p):
    p.sky(('b', 0), ('c', 10), ('d', 24), ('e', 38), ('f', 52), sway=1)
    # sol en la rendija
    p.flat(p.oval(52, 38, 15, 15), 'f')
    p.flat(p.oval(52, 38, 10, 10), 'g')
    p.flat(p.oval(51, 37, 7, 7), 'h')
    for x0, x1, y, tone in ((40, 78, 20, 'e'), (44, 66, 24, 'f'), (56, 80, 40, 'd'), (36, 60, 46, 'e')):
        p.flat(p.oval((x0 + x1) / 2, y, (x1 - x0) / 2, 1.5), tone)
    # fondo del paso en sombra, detrás de la criatura
    p.flat(p.hard((12, 112), (18, 70), (24, 43), (37, 41), (47, 52), (60, 44), (72, 51), (82, 42), (96, 45), (102, 74), (108, 112)), 'b')
    p.flat(p.hard((28, 112), (30, 76), (36, 60), (50, 57), (61, 50), (72, 56), (84, 60), (90, 78), (92, 112)), 'a')

    def cliff(steps):
        body = home.wall(p, *steps)
        for y, tone in ((8, 'p'), (20, 'q'), (21, 'q'), (34, 'p'), (35, 'q'), (48, 'q'), (60, 'p'), (61, 'q'), (74, 'q'), (88, 'p'), (89, 'q')):
            p.patch(body, p.rect(0, y, 119, y), tone)
        for (x, y), low in zip(steps, [*(y for _, y in steps[1:]), 108]):
            p.patch(body, p.hard((x - 4, y), (x + 3, y), (x + 3, low), (x - 2, low)), 'p')
            p.patch(body, p.hard((x - 12, y), (x - 9, y), (x - 9, low), (x - 11, low)), 'q')
            p.patch(body, p.rect(0, y, x, y + 1), 's')
        return body
    with p.mirror(59.5):
        right = cliff([(40, -2), (33, 18), (26, 44), (18, 70)])
    p.dusk(p.rect(60, 0, 119, 112) & ((p.grid == 'r') | (p.grid == 's') | (p.grid == 'q')))
    cliff([(44, -2), (36, 14), (28, 36), (20, 64)])
    # haz del sol que cruza hacia la derecha
    p.lift(p.hard((60, 36), (122, 60), (122, 84), (56, 44)) & ((p.grid == 'p') | (p.grid == 'q') | (p.grid == 'r')))

    # pilares con la incógnita
    def carved(x, top, w, base):
        body = p.fill(p.hard((x - w, base), (x - w + 1, top + 4), (x + w - 1, top + 4), (x + w, base)), 'rst', shade=0, shine=0)
        p.patch(body, p.hard((x - w - 1, base + 1), (x - w, top), (x - w + 3, top), (x - w + 3, base + 1)), 't')
        p.patch(body, p.hard((x + w - 3, base + 1), (x + w - 3, top), (x + w + 1, top), (x + w + 1, base + 1)), 'r')
        p.fill(p.rect(x - w - 2, top, x + w + 2, top + 4), 'rst', shade=1)
        p.fill(p.rect(x - w - 1, top - 3, x + w + 1, top - 1), 'qrs', shade=1)
        for y in range(top + 11, base - 8, 16):
            p.stamp(x - 3, y, home.INCOGNITA)
    carved(12, 46, 8, 108)
    carved(108, 56, 8, 108)
    p.dusk(p.rect(98, 53, 119, 110) & ((p.grid == 's') | (p.grid == 't')))
    floor = p.ground('klm', (-2, 106), (28, 101), (60, 99), (92, 101), (122, 106), shade=0)
    p.patch(floor, p.rect(0, 130, 119, 167), 'k')
    p.patch(floor, p.hard((4, 110), (20, 108), (56, 132), (24, 132)), 'k')
    p.patch(floor, p.hard((100, 108), (117, 110), (126, 132), (110, 132)), 'k')
    for x0, x1, y in ((2, 10, 116), (74, 94, 118), (84, 100, 125), (0, 14, 126)):
        p.patch(floor, p.rect(x0, y, x1, y), 'm')
    motes(p, 'f', 'h', (30, 58), (88, 56, 1), (34, 44, 1), (76, 36), (68, 28), (29, 78), (91, 86), (62, 12), (54, 6), (44, 30))
