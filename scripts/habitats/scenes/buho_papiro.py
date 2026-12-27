"""Estudio a la luz de una vela: anaqueles de pergaminos, mesa de madera y la noche en la ventana."""

from ..canvas import candle, curve

PALETTE = {
    'a': '#1f1720', 'b': '#2a1d25', 'c': '#38262a', 'd': '#4a3230',  # pared y resplandor
    'm': '#33222a', 'n': '#4b3230', 'o': '#664636',  # anaqueles
    'r': '#5b4636', 's': '#86694b', 't': '#ab8c64',  # pergamino
    'v': '#322527', 'w': '#40302e', 'x': '#7d5d46',  # mesa
    'y': '#191b2e', 'z': '#22253d',  # noche
    'k': '#7a3b3a', 'f': '#f0a94a', 'g': '#fff0c0',
}
RAMPS = ('abcd', 'mno', 'rst', 'vwx')


def scroll(p, x, y, r):
    """Pergamino enrollado, visto por la punta."""
    p.flat(p.oval(x, y, r, r), 's')
    p.flat(p.ring(x, y, r - 0.3, 1.2, 60, 190), 't')
    p.flat(p.ring(x, y, r - 0.3, 1.2, 225, 360), 'r')
    p.flat(p.ring(x, y, r - 2.2, 1, 0, 250), 'r')


def draw(p):
    p.sky(('b', 0))
    p.glow(128, 48, (44, 30, 17), 'bcd')
    # anaqueles a los dos lados; en medio, el hueco en penumbra
    for x0, x1 in ((-2, 47), (112, 162)):
        for y in (17, 38, 59):
            p.fill(p.rect(x0, y, x1, y + 2), 'mno', shade=1)
    p.flat(p.rect(48, 0, 111, 74), 'a')
    # ventana de arco: noche lisa detrás de la criatura
    pane = p.hard(curve((54, 74), (54, 42), (60, 29), (79.5, 23), (99, 29), (105, 42), (105, 74)))
    p.fill(pane, 'n', shade=0)
    p.flat(p.hard(curve((56, 74), (56, 43), (62, 31), (79.5, 25), (97, 31), (103, 43), (103, 74))), 'y')
    p.flat(p.hard(curve((56, 74), (56, 58), (66, 55), (80, 59), (92, 56), (103, 59), (103, 74))), 'z')
    p.px('t', (64, 38), (92, 34), (99, 45), (74, 31))
    p.fill(p.rect(46, 0, 49, 74), 'mno', shade=0, shine=0)
    p.fill(p.rect(110, 0, 113, 74), 'mno', shade=0, shine=0)
    p.flat(p.rect(46, 0, 46, 74), 'o')
    p.flat(p.rect(110, 0, 110, 74), 'o')
    p.fill(p.rect(46, 17, 113, 19), 'mno', shade=1)
    for x, y, r in ((5, 12, 4.4), (15, 12, 4.4), (10, 4, 4), (27, 13, 3.4), (36, 12, 4.4), (41, 4, 3.4),
                    (6, 33, 4.4), (16, 34, 3.4), (30, 33, 4.4), (40, 33, 4.4), (35, 25, 4), (8, 54, 4.4), (20, 54, 4.4),
                    (58, 13, 3.4), (66, 12, 4.4), (76, 13, 3.4), (92, 12, 4.4), (102, 12, 4.4), (97, 4, 4),
                    (119, 12, 4.4), (129, 12, 4.4), (124, 4, 4), (145, 13, 3.4), (154, 12, 4.4), (146, 33, 4.4), (155, 33, 4.4), (151, 54, 4.4)):
        scroll(p, x, y, r)
    # lomos entre los pergaminos
    for x, y0, y1, tone in ((22, 27, 37, 'k'), (25, 25, 37, 'n'), (28, 44, 58, 'k'), (32, 46, 58, 'n'), (36, 43, 58, 'r'), (117, 25, 37, 'k'), (136, 25, 37, 'n'), (140, 4, 16, 'k')):
        p.flat(p.rect(x, y0, x + 2, y1), tone)
    p.ground('vwx', (-2, 73), (80, 72), (162, 73), shade=0)
    p.flat(p.rect(0, 92, 159, 95), 'v')
    # hoja a medio leer y vela en su plato
    p.fill(p.hard((12, 84), (18, 77), (42, 77), (38, 84)), 'rst', shade=0, shine=0)
    p.flat(p.rect(20, 79, 36, 79) | p.rect(18, 81, 31, 81), 'r')
    p.fill(p.oval(128, 79, 9, 2.4), 'rst', shade=1)
    candle(p, 128, 78, 18, 'st', 'fg')
    p.flat(p.rect(127, 61, 129, 77), 't')
    p.flat(p.rect(129, 61, 129, 77), 's')
