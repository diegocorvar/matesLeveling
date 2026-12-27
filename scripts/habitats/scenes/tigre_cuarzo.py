"""Cueva de cristal: prismas de cuarzo a los lados y un muro de facetas al fondo."""

from ..canvas import shard

PALETTE = {
    'a': '#171c31', 'b': '#1e253d', 'c': '#28304c', 'd': '#363f5f',  # roca
    'p': '#3c3a6b', 'q': '#5a5596', 'r': '#8480bf', 's': '#c3c0ea',  # cuarzo violeta
    'u': '#2f5068', 'v': '#4a7a92', 'w': '#86b4c2',  # cuarzo azul
}
RAMPS = ('abcd', 'pqrs', 'uvw')


def draw(p):
    p.sky(('b', 0))
    # facetas de la pared: planos grandes de tono muy cercano
    for points, tone in ((((-2, -2), (40, -2), (24, 30), (-2, 44)), 'c'), (((40, -2), (76, -2), (60, 26), (24, 30)), 'b'), (((76, -2), (118, -2), (134, 28), (98, 24)), 'c'),
                         (((118, -2), (162, -2), (162, 40), (134, 28)), 'b'), (((24, 30), (60, 26), (40, 60), (10, 66)), 'c'), (((134, 28), (162, 40), (162, 70), (122, 62)), 'c'),
                         (((60, 26), (76, -2), (98, 24), (80, 44)), 'b')):
        p.flat(p.hard(*points), tone)
    p.flat(p.hard((46, 74), (44, 48), (60, 26), (80, 22), (98, 24), (114, 46), (112, 74)), 'a')

    # prismas del techo, chicos
    for x, tip, w, tones in ((52, 17, 3.4, 'qp'), (60, 11, 2.6, 'vu'), (104, 15, 3.2, 'vu'), (112, 9, 2.6, 'qp'), (30, 13, 3.4, 'vu'), (134, 14, 3.4, 'qp')):
        shard(p, (x, -3), (x + (1 if x < 80 else -1), tip), w, *tones)
    p.fill(p.hard((-2, 62), (20, 66), (44, 72), (116, 72), (140, 66), (162, 62), (162, 98), (-2, 98)), 'c', shade=0)

    def cluster():
        shard(p, (8, 84), (-2, 34), 6, 'q', 'p')
        shard(p, (34, 82), (42, 48), 4.4, 'v', 'u', 'w')
        shard(p, (14, 86), (13, 24), 7, 'r', 'q', 's')
        shard(p, (25, 86), (33, 34), 6, 'q', 'p', 'r')
        shard(p, (6, 90), (2, 58), 5, 'v', 'u', 'w')
        shard(p, (33, 88), (45, 68), 3.4, 'r', 'q')
        shard(p, (20, 90), (22, 64), 4.4, 'w', 'v')
    with p.at(6, 0):
        cluster()
    with p.mirror(79.5), p.at(-6, 0):
        cluster()
    shard(p, (2, 88), (-3, 40), 5, 'v', 'u')
    shard(p, (157, 88), (163, 40), 5, 'v', 'u')
    floor = p.ground('bcd', (-2, 84), (30, 80), (50, 76), (80, 75), (110, 76), (130, 80), (162, 84), shade=0)
    p.patch(floor, p.hard((8, 98), (26, 84), (36, 98)), 'd')
    p.patch(floor, p.hard((124, 98), (136, 85), (150, 98)), 'd')
    p.px('s', (19, 30), (39, 40), (140, 30), (120, 40), (52, 13), (106, 11))
