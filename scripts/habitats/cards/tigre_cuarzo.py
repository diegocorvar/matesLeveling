"""Catedral de cuarzo: agujas que se cruzan en lo alto, un haz de luz y el suelo pulido que las repite."""

from ..canvas import shard
from ..card import both, motes
from ..scenes import tigre_cuarzo as home

PALETTE = {**home.PALETTE, 'e': '#4a5479', 't': '#ece9ff', 'x': '#c4e6ea'}
RAMPS = ('abcde', 'pqrst', 'uvwx')


def draw(p):
    p.sky(('b', 0))
    # muro de facetas que converge arriba
    for points, tone in ((((-2, -2), (30, -2), (20, 40), (-2, 60)), 'c'), (((30, -2), (59, -2), (50, 30), (20, 40)), 'd'), (((59, -2), (90, -2), (100, 40), (68, 28)), 'c'),
                         (((90, -2), (122, -2), (122, 60), (100, 40)), 'b'), (((20, 40), (50, 30), (36, 70), (12, 92)), 'c'), (((100, 40), (122, 60), (122, 100), (86, 70)), 'c'),
                         (((50, 30), (59, -2), (68, 28), (59, 50)), 'e'), (((-2, 60), (20, 40), (12, 92), (-2, 104)), 'b')):
        p.flat(p.hard(*points), tone)
    # haz de luz desde la clave
    p.lift(p.hard((54, -2), (66, -2), (84, 100), (36, 100)))
    p.flat(p.hard((30, 102), (28, 72), (38, 54), (50, 46), (70, 46), (82, 54), (92, 72), (90, 102)), 'a')
    p.flat(p.hard((40, 102), (46, 60), (59, 48), (72, 60), (80, 102)), 'b')

    # agujas que cuelgan: la bóveda
    def vault():
        shard(p, (2, -4), (10, 34), 6, 'v', 'u', 'w')
        shard(p, (14, -6), (24, 44), 7, 'r', 'q', 's')
        shard(p, (27, -6), (33, 26), 5, 'q', 'p', 'r')
        shard(p, (38, -6), (43, 34), 5, 'w', 'v', 'x')
        shard(p, (49, -6), (51, 18), 4, 'r', 'q', 's')
    both(p, vault)

    def cluster():
        shard(p, (4, 106), (-6, 48), 7, 'q', 'p')
        shard(p, (24, 106), (31, 72), 4.4, 'v', 'u', 'w')
        shard(p, (10, 108), (11, 44), 8, 'r', 'q', 's')
        shard(p, (19, 108), (25, 58), 6, 'q', 'p', 'r')
        shard(p, (1, 112), (0, 76), 6, 'v', 'u', 'w')
        shard(p, (15, 112), (17, 84), 5, 'w', 'v', 'x')
        shard(p, (25, 110), (35, 90), 3.6, 'r', 'q')
    both(p, cluster)
    floor = p.ground('bcd', (-2, 110), (20, 104), (40, 99), (60, 98), (80, 99), (100, 104), (122, 110), shade=0)
    # suelo pulido: planos y el reflejo de las agujas
    p.patch(floor, p.hard((-2, 112), (22, 108), (34, 124), (20, 146), (-2, 150)), 'd')
    p.patch(floor, p.hard((122, 112), (98, 108), (86, 124), (100, 146), (122, 150)), 'd')
    p.patch(floor, p.hard((8, 112), (14, 110), (18, 128), (14, 140)), 'p')
    p.patch(floor, p.hard((111, 112), (105, 110), (101, 128), (105, 140)), 'p')
    p.patch(floor, p.hard((34, 124), (86, 124), (100, 146), (90, 170), (30, 170), (20, 146)), 'b')
    motes(p, 'r', 't', (24, 34, 1), (95, 34, 1), (11, 54, 1), (108, 54, 2), (43, 24), (76, 24), (59, 30, 1), (34, 60), (86, 62), (30, 92), (90, 94), (59, 12), (52, 40), (68, 42))
