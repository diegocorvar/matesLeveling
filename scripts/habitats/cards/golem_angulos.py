"""El transportador de piedra hace de portal; a los lados, monolitos cortados a escuadra con su línea de energía."""

from ..canvas import polar, slab
from ..card import both, motes
from ..scenes import golem_angulos as home

PALETTE = {**home.PALETTE, 'd': '#2f3850', 'i': '#4f5cb8', 'j': '#c3caff', 'v': '#7b869c'}
RAMPS = ('abcd', 'rstuv', 'klm', 'gihj')


def draw(p):
    p.sky(('a', 0), ('b', 24), ('c', 52), ('d', 80))
    # rayos paralelos de luz, a 45°
    for x in (-30, 6, 64):
        p.lift(p.hard((x + 100, -2), (x + 116, -2), (x + 6, 108), (x - 10, 108)))
    # transportador
    cx, cy = 59.5, 62
    half = p.oval(cx, cy, 51, 51) & p.rect(0, 0, 119, cy)
    p.fill(half, 'stu', shade=0, shine=2)
    p.flat(p.oval(cx, cy, 38, 38) & p.rect(0, 0, 119, cy), 'r')
    hole = p.oval(cx, cy, 35, 35) & p.rect(0, 0, 119, cy)
    p.flat(hole, 'b')
    for turn in range(0, 181, 5):
        p.line('v' if turn % 45 == 0 else 'u' if turn % 15 == 0 else 'r', polar(cx, cy, 41 if turn % 15 == 0 else 45, turn), polar(cx, cy, 48, turn))
    for turn in (45, 90, 135):
        p.line('h', polar(cx, cy, 39, turn), polar(cx, cy, 49, turn))
    p.flat(p.ring(cx, cy, 31, 1.2, 20, 70) | p.ring(cx, cy, 31, 1.2, 110, 160), 'g')
    # jambas
    def jamb():
        slab(p, 9, 62, 22, 108, 'rst', cut=0)
        p.flat(p.rect(9, 62, 10, 108), 'u')
        p.flat(p.rect(9, 78, 22, 78) | p.rect(9, 93, 22, 93), 'r')
    both(p, jamb)
    p.flat(p.rect(24, 62, 95, 104), 'b')
    p.flat(p.hard((30, 104), (30, 58), (42, 44), (77, 44), (89, 58), (89, 104)), 'a')
    # monolitos cortados y bloques que flotan en ángulo
    p.fill(p.hard((-2, 108), (-2, 34), (6, 26), (9, 108)), 'rst', shade=0)
    p.fill(p.hard((121, 108), (121, 28), (113, 38), (110, 108)), 'rst', shade=0)
    for x, y, s in ((6, 12, 6), (108, 10, 7), (98, 0, 5), (18, 2, 5)):
        p.fill(p.hard((x, y - s), (x + s, y), (x, y + s), (x - s, y)), 'stu', shade=2)
        p.px('h', (x, y), (x, y - 1), (x - 1, y), (x + 1, y), (x, y + 1))
    slab(p, 14, 90, 30, 110, 'stu')
    slab(p, -2, 96, 14, 110, 'rst')
    slab(p, 91, 94, 108, 110, 'stu')
    slab(p, 106, 86, 121, 110, 'rst')
    for path in (((3, 108), (3, 62), (6, 59), (6, 40)), ((116, 108), (116, 66), (113, 63), (113, 48)), ((15, 90), (15, 72), (18, 69), (18, 64)), ((104, 92), (104, 80), (101, 77), (101, 66)), ((26, 108), (26, 97), (20, 97)), ((95, 108), (95, 101), (102, 101))):
        p.line('i', *path)
        x, y = path[-1]
        p.px('j', (x, y))
        p.px('h', (x, y + 1) if path[-2][0] == x else (x + (1 if path[-2][0] > x else -1), y))
    floor = p.ground('klm', (-2, 102), (122, 102), shade=0)
    p.patch(floor, p.rect(0, 128, 119, 167), 'k')
    for x in (-60, -10, 26, 93, 130, 180):
        p.line('k', (59.5 + (x - 59.5) * 0.5, 102), (x, 128), within=floor)
    p.line('k', (0, 112), (119, 112), within=floor)
    both(p, lambda: (p.line('i', (0, 118), (12, 118), (18, 112), (28, 112)), p.px('j', (28, 112))))
    motes(p, 'i', 'j', (30, 42), (88, 50), (28, 72, 1), (91, 78), (40, 8), (78, 6), (92, 30), (27, 30), (59, 30))
