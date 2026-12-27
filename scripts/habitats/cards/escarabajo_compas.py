"""El compás gigante: sus dos brazos hacen de arco y, detrás, una rosa de círculos trazada en el plano."""

from ..canvas import polar
from ..card import both, motes
from ..scenes import escarabajo_compas as home

PALETTE = {**home.PALETTE, 'f': '#5fa3bd', 'o': '#b4c4cb', 'x': '#c29a52'}
RAMPS = ('abcdef', 'rst', 'mno', 'uvxw')


def draw(p):
    p.sky(('b', 0))
    for x in range(5, 120, 10):
        p.flat(p.rect(x, 0, x, 98), 'c')
    for y in range(8, 98, 10):
        p.flat(p.rect(0, y, 119, y), 'c')
    # rosa de círculos en lo alto
    for turn in range(0, 360, 60):
        x, y = polar(59.5, 34, 19, turn)
        p.flat(p.ring(x, y, 19, 1.1), 'd')
    p.flat(p.ring(59.5, 34, 19, 1.4), 'e')
    p.flat(p.ring(59.5, 34, 38, 1.4), 'e')
    p.flat(p.ring(59.5, 34, 42, 1), 'd')
    for turn in range(0, 360, 15):
        p.line('e', polar(59.5, 34, 38, turn), polar(59.5, 34, 42 if turn % 45 else 45, turn))
    # la criatura, sobre un disco liso
    p.flat(p.oval(59.5, 78, 36, 36) & p.rect(0, 0, 119, 98), 'a')
    p.flat(p.ring(59.5, 78, 36, 1.4) & p.rect(0, 0, 119, 98), 'd')
    p.flat(p.ring(59.5, 78, 40, 1.2, 15, 60) | p.ring(59.5, 78, 40, 1.2, 120, 165), 'e')

    # compás: brazos de metal, bisagra y arco de latón
    def leg():
        p.fill(p.hard((56, 14), (61, 14), (24, 74), (17, 74)), 'mno', shade=0, shine=0)
        p.patch(p.hard((56, 14), (61, 14), (24, 74), (17, 74)), p.hard((58, 14), (62, 14), (25, 74), (21, 74)), 'm')
        p.line('o', (55, 16), (17, 72))
        p.fill(p.hard((16, 72), (25, 72), (22, 80), (15, 80)), 'uvx', shade=1)
        p.fill(p.hard((16, 80), (21, 80), (13, 102), (12, 102)), 'mno', shade=0)
    both(p, leg)
    p.flat(p.ring(59.5, 14, 40, 2.2, 234, 306), 'u')
    p.flat(p.ring(59.5, 14, 41, 1, 234, 306), 'v')
    p.fill(p.oval(59.5, 14, 8, 8), 'uvx', shade=2, shine=2)
    p.flat(p.oval(59.5, 14, 3.4, 3.4), 'u')
    p.fill(p.rect(57, -2, 62, 6), 'uvx', shade=0)
    # escuadra apoyada
    tri = p.hard((106, 98), (118, 98), (118, 62)) & ~p.hard((111, 95), (115, 95), (115, 80))
    p.fill(tri, 'uv', shade=1)
    # mesa con la hoja
    top = p.ground('rst', (-2, 98), (60, 97), (122, 98), shade=0)
    p.patch(top, p.rect(0, 124, 119, 167), 'r')
    p.fill(p.hard((10, 118), (24, 99), (96, 99), (110, 118)), 'abd', shade=0)
    p.flat(p.ring(59.5, 107, 40, 1.4, squash=0.2) & ~p.rect(30, 0, 90, 110), 'e')
    p.flat(p.ring(59.5, 107, 34, 1.2, 190, 350, squash=0.2), 'd')
    motes(p, 'x', 'w', (12, 103, 1), (107, 103, 1), (59, 14, 1), (20, 34), (99, 34), (32, 8), (87, 8), (8, 52, 1), (111, 48), (5, 78), (30, 58), (89, 58))
