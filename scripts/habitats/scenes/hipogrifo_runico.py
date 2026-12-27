"""Acantilado al atardecer: columnas antiguas con runas pálidas y el sol metiéndose entre nubes."""

from ..canvas import pillar

PALETTE = {
    'a': '#221d30', 'b': '#30243a', 'c': '#472f3f', 'd': '#6b4240', 'e': '#96603f', 'f': '#c78a4a',  # cielo
    'h': '#1f1c2c', 'i': '#292436', 'j': '#332b3d',  # montes
    'r': '#33303c', 's': '#4b4550', 't': '#6d6263',  # piedra
    'k': '#221f2a', 'l': '#2c2833', 'm': '#575059',  # acantilado
    'g': '#e8d9a8', 'y': '#a99a86',
}
RAMPS = ('abcdef', 'hij', 'rst', 'klm')

RUNES = ('x.x\nx.x\nxxx\nx..\nx..', '.x.\nxxx\n.x.\n.x.\nx.x', 'xx.\nx.x\nxx.\nx.x\nx.x', 'x..\nxx.\nx.x\nx..\nx..')


def rune(p, x, y, i, tone):
    p.stamp(x, y, RUNES[i % len(RUNES)].replace('x', tone))


def draw(p):
    p.sky(('a', 0), ('b', 10), ('c', 24), ('d', 38), ('e', 50), ('f', 60), sway=1)
    # sol bajo, a un lado
    p.flat(p.oval(125, 50, 13, 13), 'f')
    p.flat(p.oval(125, 50, 9, 9), 'g')
    for x0, x1, y, tone in ((104, 160, 42, 'c'), (112, 164, 56, 'd'), (-4, 40, 40, 'c'), (8, 52, 48, 'd'), (-4, 24, 55, 'e')):
        p.flat(p.oval((x0 + x1) / 2, y, (x1 - x0) / 2, 1.8), tone)
    # la mole de en medio deja a la criatura sobre fondo oscuro y frío
    p.fill(p.hard((28, 98), (40, 62), (46, 50), (50, 32), (58, 24), (66, 26), (74, 18), (88, 19), (98, 27), (106, 30), (110, 46), (116, 62), (128, 98)), 'i', shade=0)
    p.flat(p.hard((74, 18), (80, 18.5), (72, 30), (66, 46), (56, 74), (40, 74), (46, 50), (50, 32), (58, 24), (66, 26)), 'j')
    p.flat(p.hard((56, 74), (60, 52), (70, 40), (84, 34), (100, 42), (106, 60), (108, 74)), 'h')
    p.flat(p.hard((-2, 66), (22, 60), (44, 68), (44, 98), (-2, 98)), 'i')
    p.flat(p.hard((108, 72), (140, 66), (162, 69), (162, 98), (112, 98)), 'i')
    pillar(p, 14, 12, 80, 6, 'rst')
    pillar(p, 39, 34, 79, 5, 'rst', broken=7)
    pillar(p, 147, 20, 80, 6, 'rst', broken=9)
    for i, y in enumerate((20, 30, 40, 50, 60)):
        rune(p, 13, y, i, 'g' if i % 2 else 'y')
    for i, y in enumerate((46, 56, 66)):
        rune(p, 38, y, i + 1, 'y')
    for i, y in enumerate((36, 47, 58)):
        rune(p, 146, y, i + 2, 'g' if i % 2 else 'y')
    cliff = p.ground('klm', (-2, 78), (40, 76), (80, 75), (124, 76), (134, 78), (162, 80), shade=0)
    p.patch(cliff, p.rect(0, 93, 159, 95), 'k')
    for i, x in enumerate((6, 22, 38, 118, 134, 150)):
        rune(p, x, 85, i, 'y')
