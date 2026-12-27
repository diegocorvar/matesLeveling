"""Umbral de una caverna de basalto: tres bocas al fondo, columnas a los lados y brasa en las grietas."""

from ..canvas import curve

PALETTE = {
    'a': '#15161f', 'b': '#1c1e2a', 'c': '#262937', 'd': '#343848', 'e': '#484d5e',  # basalto
    'p': '#3a2326', 'q': '#5a2f2a', 'r': '#8a4630', 's': '#c97a3c', 't': '#f0b45e',  # brasa
}
RAMPS = ('abcde', 'pqrst')


def column(p, x, top, w=8):
    """Columna de basalto: tapa de seis lados y tres caras."""
    p.flat(p.rect(x, top, x + w - 1, 96), 'c')
    p.flat(p.rect(x, top, x + 1, 96), 'd')
    p.flat(p.rect(x + w - 3, top, x + w - 1, 96), 'b')
    p.flat(p.hard((x - 0.5, top + 0.5), (x + 1.5, top - 2), (x + w - 2.5, top - 2), (x + w - 0.5, top + 0.5), (x + w - 2.5, top + 2.5), (x + 1.5, top + 2.5)), 'e')


def mouth(p, x, y, w, base):
    """Una de las tres salidas, con la brasa lejos."""
    hole = p.hard(curve((x - w, base), (x - w, y + w), (x, y), (x + w, y + w), (x + w, base)))
    p.fill(hole, 'a', shade=0)
    p.patch(hole, p.oval(x, base, w * 1.1, 14), 'p')
    p.patch(hole, p.oval(x, base, w * 0.8, 8), 'q')


def draw(p):
    p.sky(('b', 0))
    # techo con cantos
    p.fill(p.hard((-2, -2), (162, -2), (162, 14), (140, 9), (126, 15), (108, 8), (92, 12), (78, 7), (62, 12), (48, 8), (32, 15), (18, 9), (-2, 14)), 'c', shade=0)
    mouth(p, 42, 34, 11, 72)
    mouth(p, 118, 34, 11, 72)
    mouth(p, 80, 22, 16, 72)
    p.flat(p.hard(curve((62, 73), (64, 40), (80, 30), (96, 40), (98, 73))), 'a')
    for x, top in ((23, 58), (14, 44), (6, 30), (-2, 20), (17, 66), (8, 62)):
        column(p, x, top)
    for x, top in ((129, 58), (138, 44), (146, 30), (154, 20), (135, 66), (145, 62)):
        column(p, x, top)
    floor = p.ground('bcd', (-2, 77), (30, 74), (80, 73), (130, 74), (162, 77), shade=0)
    # grietas: brasa baja, sin acercarse a la criatura
    for path in (((2, 86), (12, 83), (20, 87), (31, 84), (38, 86)), ((12, 83), (15, 79), (22, 77)), ((158, 86), (147, 84), (139, 88), (128, 84), (121, 87)), ((147, 84), (143, 79), (136, 77)), ((20, 87), (24, 92), (30, 95)), ((139, 88), (135, 92), (130, 95))):
        p.line('r', *path)
    for x, y in ((12, 83), (20, 87), (147, 84), (139, 88), (31, 84), (128, 84)):
        p.px('s', (x, y), (x + 1, y))
    for path in (((10, 34), (11, 40), (9, 46), (11, 52)), ((150, 34), (149, 41), (151, 47), (149, 52))):
        p.line('q', *path)
    for x, y in ((36, 26), (52, 20), (108, 22), (125, 28), (30, 48), (130, 46)):
        p.px('s', (x, y))
