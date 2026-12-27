"""Mesa de dibujo: plano azul con arcos de compás, una escuadra y el compás abierto."""

from ..canvas import polar

PALETTE = {
    'a': '#0e2231', 'b': '#12293a', 'c': '#183548', 'd': '#214a60', 'e': '#35708a',  # plano
    'r': '#1c2b38', 's': '#2a3f4e', 't': '#3d5868',  # mesa
    'm': '#4d5f6c', 'n': '#7d929e',  # metal
    'u': '#6e5a34', 'v': '#8f7541', 'w': '#ffd87a',  # latón
}
RAMPS = ('abcde', 'rst', 'mn', 'uvw')


def draw(p):
    p.sky(('b', 0))
    # cuadrícula del plano, apenas
    for x in range(7, 160, 12):
        p.flat(p.rect(x, 0, x, 74), 'c')
    for y in range(4, 74, 12):
        p.flat(p.rect(0, y, 159, y), 'c')
    # círculos perfectos: alrededor de la criatura, no detrás
    p.flat(p.oval(79.5, 56, 39, 39), 'a')
    p.flat(p.ring(79.5, 56, 39, 1.4), 'd')
    p.flat(p.ring(79.5, 56, 47, 1.2, 15, 165), 'e')
    p.flat(p.ring(79.5, 56, 55, 1.2, 40, 82), 'd')
    p.flat(p.ring(79.5, 56, 55, 1.2, 110, 150), 'd')
    for turn in range(20, 161, 20):
        a, b = polar(79.5, 56, 47, turn), polar(79.5, 56, 50, turn)
        p.line('e', a, b)
    # escuadra de latón con su hueco
    tri = p.hard((8, 72), (8, 30), (42, 72)) & ~p.hard((14, 66), (14, 45), (31, 66))
    p.fill(tri, 'uv', shade=1)
    for y in range(36, 70, 5):
        p.px('u', (9, y), (10, y))
    # compás abierto
    p.fill(p.tube((134, 22, 1.2), (124, 50, 1.2), (118, 72, 0.6), curved=False), 'mn', shade=1)
    p.fill(p.tube((134, 22, 1.2), (143, 50, 1.2), (148, 72, 0.6), curved=False), 'mn', shade=1)
    p.flat(p.ring(133.5, 22, 30, 1.6, 252, 289), 'u')
    p.fill(p.oval(134, 21, 3.4, 3.4), 'uv', shade=1)
    p.fill(p.rect(133, 12, 135, 17), 'uv', shade=1)
    top = p.ground('rst', (-2, 74), (80, 73), (162, 74), shade=2)
    # hoja extendida sobre la mesa
    p.fill(p.hard((28, 90), (40, 77), (120, 77), (132, 90)), 'abd', shade=0)
    p.flat((p.ring(80, 86, 46, 1.6, squash=0.2)) & top & ~p.rect(46, 0, 114, 95), 'e')
    for x, y in ((46, 22), (113, 22), (79, 9), (31, 82), (129, 82), (134, 21)):
        p.px('w', (x, y))
        p.px('v', (x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1))


