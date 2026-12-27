"""Desde el fondo del tintero: la boca abierta a la noche, una pluma enorme y la tinta que gotea hacia el estanque."""

from ..canvas import curve
from ..card import both, motes
from ..scenes import ajolote_tinta as home

PALETTE = {**home.PALETTE, 'd': '#24365c', 'h': '#2f7488', 'k': '#6a7694'}
RAMPS = ('abcd', 'efgh', 'rstk', 'vwx')


def draw(p):
    p.sky(('r', 0))
    # paredes del tintero en anillos de piedra, cada vez más hondos
    p.fill(p.everywhere(), 'rst', shade=0, shine=0)
    for y, w, tone in ((30, 58, 'r'), (34, 54, 's')):
        p.flat(p.oval(59.5, y, w, y - 2), tone)
    # la boca: noche con luna detrás de la pluma
    p.fill(p.oval(59.5, 27, 50, 24), 'k', shade=0)
    mouth = p.oval(59.5, 28, 47, 23)
    p.flat(mouth, 'b')
    p.flat(mouth & p.oval(59.5, 40, 50, 22), 'c')
    p.flat(mouth & p.oval(88, 18, 11, 11), 'c')
    p.fill(p.oval(88, 18, 7, 7) & ~p.oval(84.5, 16.5, 6, 6), 'oq', shade=1)
    # pared interior: penumbra, con el agua que la alumbra desde abajo
    p.flat(p.hard((14, 40), (105, 40), (112, 104), (7, 104)) & ~mouth, 'b')
    p.flat(p.hard((22, 48), (97, 48), (100, 104), (19, 104)) & ~mouth, 'a')
    for y in (62, 82):
        p.line('r', (0, y - 4), (10, y))
        p.line('r', (119, y - 4), (109, y))
    # pluma gigante que baja a la izquierda
    vane = p.fill(p.blob((2, -8), (22, -2), (30, 16), (27, 38), (20, 54), (14, 58), (8, 40), (2, 18)), 'stk', shade=2, shine=2)
    for x, y in ((26, 12), (27, 24), (25, 36), (6, 22), (8, 36), (11, 47)):
        p.flat(p.hard((x, y), (x + (4 if x > 15 else -4), y - 5), (x + (4 if x > 15 else -4), y - 2)) & vane, 'r')
    p.line('k', (10, 0), (15, 26), (17, 56))
    p.fill(p.hard((14.5, 56), (20, 56), (19.5, 66), (17, 73), (15, 66)), 'st', shade=0)
    p.px('q', (17, 66), (17, 67))
    p.px('o', (17, 75), (17, 76), (16, 77), (17, 77), (18, 77), (17, 78))
    # estanque
    ink = p.fill(p.hard((-2, 92), (122, 92), (122, 170), (-2, 170)), 'efg', shade=0, shine=1)
    p.flat(p.rect(0, 132, 119, 167), 'e')
    for x0, x1, y in ((2, 18, 97), (100, 116, 96), (4, 12, 117), (106, 118, 118), (30, 46, 128), (70, 92, 131)):
        p.flat(p.rect(x0, y, x1, y) & ink, 'g')
    p.flat(p.ring(17, 100, 11, 1.2, squash=0.3), 'h')
    home.lily(p, 104, 101, 13)
    home.lily(p, 14, 111, 12)
    home.lily(p, 112, 124, 14)
    home.lily(p, 8, 134, 13)
    with p.at(-19, 40):
        p.fill(p.blob((117, 65), (119, 59), (123, 56), (127, 59), (129, 65)), 'p', shade=0)
        p.fill(p.blob((121, 65), (121, 59), (123, 55), (125, 59), (125, 65)), 'p', shade=0)
        p.px('q', (123, 58), (123, 59), (120, 61), (126, 61))
    p.fill(p.blob((16, 107), (24, 99), (42, 95), (78, 95), (96, 99), (104, 107), (98, 120), (60, 125), (22, 120)), 'rst', shade=4)
    for x, y, big in ((103, 48, 1), (96, 70, 0), (108, 82, 1), (36, 44, 0), (78, 42, 1), (52, 40, 0), (6, 84, 0), (112, 62, 0), (24, 84, 1), (64, 20, 0), (48, 14, 0)):
        home.drop(p, x, y, big)
