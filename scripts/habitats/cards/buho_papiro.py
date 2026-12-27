"""Torre de los pergaminos: anaqueles que suben hasta perderse, un ventanal con luna y velas encendidas."""

from ..canvas import candle, curve
from ..card import both, motes
from ..scenes import buho_papiro as home

PALETTE = {**home.PALETTE, 'l': '#2e3352', 'e': '#6a4a38', 'p': '#8b7f9c'}
RAMPS = ('abcde', 'mno', 'rst', 'vwx', 'yzl')


def draw(p):
    p.sky(('b', 0))
    # ventanal
    frame = curve((30, 104), (30, 44), (38, 22), (59.5, 6), (81, 22), (89, 44), (89, 104))
    p.fill(p.hard(frame), 'no', shade=0, shine=2)
    pane = p.hard(curve((33, 104), (33, 45), (41, 25), (59.5, 10), (78, 25), (86, 45), (86, 104)))
    p.flat(pane, 'y')
    p.flat(pane & p.oval(66, 32, 21, 21), 'z')
    p.flat(pane & p.oval(66, 32, 15, 15), 'l')
    p.flat(pane & p.oval(66, 32, 9, 9), 't')
    p.flat(pane & p.oval(63, 30, 5.5, 5.5), 'g')
    p.flat(pane & p.hard(curve((30, 104), (30, 86), (46, 80), (60, 86), (76, 80), (90, 86), (90, 104))), 'z')
    p.px('t', (40, 40), (45, 28), (82, 50), (38, 56), (50, 20))
    p.flat(p.rect(59, 6, 60, 26), 'n')
    p.flat(p.rect(33, 48, 86, 49) & pane, 'n')
    # anaqueles: se estrechan hacia arriba
    for x0, x1, inner in ((-2, 24, 24), (95, 122, 95)):
        for y in (3, 23, 43, 63, 83):
            p.fill(p.rect(x0, y, x1, y + 2), 'mno', shade=1)
        p.fill(p.rect(inner - 1, -2, inner + 2, 104), 'mno', shade=0, shine=0)
        p.flat(p.rect(inner - 1, -2, inner - 1, 104), 'o')
    for x, y, r in ((4, 18, 4.4), (14, 18, 4.4), (9, 10, 4), (20, 19, 3.2), (3, 38, 4.4), (20, 38, 3.4), (6, 58, 4.4), (17, 58, 4.4), (11, 50, 4), (4, 78, 4.4), (14, 78, 4.4), (18, 98, 4.4),
                    (101, 19, 3.4), (110, 18, 4.4), (117, 11, 4), (103, 38, 4.4), (113, 38, 4.4), (108, 30, 4), (101, 58, 3.4), (117, 58, 4.4), (104, 78, 4.4), (115, 79, 3.4), (102, 98, 4.4)):
        home.scroll(p, x, y, r)
    for x, y0, y1, tone in ((9, 27, 42, 'k'), (12, 29, 42, 'r'), (15, 26, 42, 'n'), (20, 69, 82, 'k'), (106, 49, 62, 'k'), (109, 47, 62, 'r'), (112, 50, 62, 'n'), (110, 68, 82, 'k'), (2, 88, 103, 'k'), (6, 90, 103, 'n'), (112, 88, 103, 'r'), (116, 90, 103, 'k')):
        p.flat(p.rect(x, y0, x + 2, y1), tone)
    # el resplandor de las velas sube por los anaqueles
    p.lift(p.oval(108, 92, 20, 26) & p.rect(97, 0, 119, 104) & ((p.grid == 'b') | (p.grid == 'c')), 2)
    p.lift(p.oval(10, 92, 20, 26) & p.rect(0, 0, 22, 104) & ((p.grid == 'b') | (p.grid == 'c')), 1)
    # mesa
    p.ground('vwx', (-2, 99), (60, 97), (122, 99), shade=0)
    p.flat(p.rect(0, 122, 119, 167), 'v')
    p.flat(p.rect(0, 121, 119, 121), 'm')
    p.fill(p.hard((22, 114), (32, 99), (88, 99), (98, 114)), 'rst', shade=0, shine=0)
    p.dusk(p.hard((22, 114), (32, 99), (88, 99), (98, 114)))
    for x0, x1, y in ((38, 80, 102), (34, 70, 105), (31, 88, 108), (28, 62, 111)):
        p.swap(p.rect(x0, y, x1, y), r='x', s='r')
    p.fill(p.oval(108, 107, 9, 2.4), 'rst', shade=1)
    candle(p, 108, 106, 20, 'st', 'fg')
    p.fill(p.oval(10, 109, 8, 2.2), 'rst', shade=1)
    candle(p, 10, 108, 12, 'st', 'fg')
    # pergaminos sueltos que flotan y polvo a la luz
    motes(p, 'f', 'g', (92, 70), (30, 72), (98, 52, 1), (25, 48), (93, 34), (27, 30, 1), (76, 16), (90, 88), (28, 92))
