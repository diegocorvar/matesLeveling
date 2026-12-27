"""Cumbre sobre el cosmos: una lemniscata en el horizonte que por un lado todavía son puntos."""

from math import cos, pi, sin

PALETTE = {
    'a': '#090d20', 'b': '#0d132b', 'c': '#121b39', 'd': '#18274a', 'e': '#1d3a5c', 'f': '#2b5f78',  # cosmos
    'r': '#161b30', 's': '#21273f', 't': '#3b4567', 'u': '#56638a',  # roca
    'm': '#7fb8c8', 'n': '#e6f7ff', 'g': '#c9a458',
}
RAMPS = ('abcdef', 'rstu')


def loop(t, w=70, h=19):
    """Punto de la lemniscata; t de 0 a 1."""
    a = 2 * pi * t
    k = 1 + sin(a) ** 2
    return 79.5 + w * cos(a) / k, 36 + h * 2 * sin(a) * cos(a) / k


def draw(p):
    p.sky(('b', 0), ('a', 60))
    # nebulosa en dos brazos
    for tone, k in (('c', 1.0), ('d', 0.72), ('e', 0.42)):
        p.flat(p.tube((-6, 60, 16 * k), (22, 40, 19 * k), (44, 20, 13 * k), (78, -14, 9 * k)), tone)
        p.flat(p.tube((166, 20, 15 * k), (140, 38, 18 * k), (122, 60, 12 * k), (108, 92, 9 * k)), tone)
    # la curva sin final
    path = [loop(i / 160) for i in range(161)]
    for i, (x, y) in enumerate(path):
        drawn = not 118 < i < 156
        if drawn and i < 160:
            p.line('f' if abs(x - 79.5) > 30 else 'e', (x, y), path[i + 1])
        elif i % 4 == 0:
            p.px('m', (x, y))
    p.px('n', path[118], path[156])
    for x, y, tone in ((8, 10, 'n'), (30, 8, 'm'), (52, 26, 'm'), (100, 8, 'n'), (118, 14, 'm'), (150, 8, 'm'), (142, 56, 'n'), (18, 62, 'm'), (6, 34, 'm'), (84, 12, 'm'), (62, 12, 'n'), (128, 62, 'm'), (154, 50, 'm'), (38, 52, 'n'), (112, 46, 'm'), (46, 40, 'm')):
        p.px(tone, (x, y))
    # picos lejanos y la cumbre
    p.fill(p.hard((-2, 98), (-2, 72), (8, 62), (16, 70), (26, 58), (40, 76), (44, 98)), 'rs', shade=0)
    p.patch(p.hard((26, 58), (40, 76), (44, 98), (28, 98)), p.everywhere(), 'r')
    p.fill(p.hard((116, 98), (120, 76), (134, 60), (143, 70), (152, 64), (162, 74), (162, 98)), 'rs', shade=0)
    p.patch(p.hard((134, 60), (143, 70), (146, 98), (134, 98)), p.everywhere(), 'r')
    top = p.fill(p.hard((22, 98), (30, 86), (40, 79), (56, 75), (104, 75), (120, 79), (130, 87), (138, 98)), 'rst', shade=0)
    p.patch(top, p.hard((40, 79), (56, 75), (60, 76), (47, 82), (38, 90), (32, 92)), 't')
    p.px('u', (44, 78), (48, 77), (52, 76), (112, 77), (116, 78))
