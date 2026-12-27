"""Cañón al ocaso: el paso que custodia, entre pilares tallados con la incógnita, y sombras largas."""

PALETTE = {
    'a': '#22222f', 'b': '#2b2a3a', 'c': '#3b3345', 'd': '#5b4148', 'e': '#875844',  # cielo
    'p': '#3d2a32', 'q': '#5e3c38', 'r': '#84543f', 's': '#ab774c',  # cañón
    'k': '#252430', 'l': '#312c39', 'm': '#5b4a48',  # suelo
    'g': '#dcb878',
}
RAMPS = ('abcde', 'pqrs', 'klm')


# la x tallada: hueco oscuro y el filo de abajo con luz
INCOGNITA = 'pp...pp\nspp.pps\n.sppps.\n..ppp..\n.pppps.\npps.pps\nps...ps\ns.....s'


def wall(p, *steps):
    """Pared del cañón en capas: cada escalón (x, y) baja hacia el centro."""
    points = [(-2, 98), (-2, steps[0][1])]
    for (x, y), (_, after) in zip(steps, [*steps[1:], (0, 98)]):
        points += [(x, y), (x + 1.5, after)]
    return p.fill(p.hard(*points), 'qr', shade=0)


def carved(p, x, top, w):
    """Pilar tallado, con la x en la cara."""
    y0 = top + 9
    body = p.fill(p.hard((x - w, 84), (x - w + 1, top + 4), (x + w - 1, top + 4), (x + w, 84)), 'qrs', shade=0, shine=0)
    p.patch(body, p.hard((x - w - 1, 85), (x - w, top), (x - w + 2.5, top), (x - w + 2.5, 85)), 's')
    p.patch(body, p.hard((x + w - 3, 85), (x + w - 3, top), (x + w + 1, top), (x + w + 1, 85)), 'q')
    p.fill(p.rect(x - w - 2, top, x + w + 2, top + 4), 'qrs', shade=1)
    p.stamp(x - 3, y0, INCOGNITA)


def draw(p):
    p.sky(('a', 0), ('b', 12), ('c', 28), ('d', 44), ('e', 58))
    # el paso: al fondo todo queda en sombra fría
    p.flat(p.hard((44, 98), (46, 50), (56, 34), (68, 40), (80, 30), (92, 38), (104, 32), (114, 48), (116, 98)), 'b')
    p.flat(p.hard((50, 98), (52, 60), (66, 50), (82, 44), (98, 50), (108, 60), (110, 98)), 'a')
    left = ((14, 10), (24, 24), (34, 40), (42, 58))
    for side in (0, 1):
        def draw_wall():
            body = wall(p, *left)
            # estratos
            for y, tone in ((18, 'q'), (19, 'q'), (33, 'q'), (34, 'q'), (49, 'q'), (50, 'q'), (66, 'q'), (67, 'q')):
                p.patch(body, p.rect(0, y, 159, y), tone)
            for (x, y), low in zip(left, (24, 40, 58, 80)):
                p.patch(body, p.hard((x - 3, y), (x + 3, y), (x + 3, low), (x - 2, low)), 'q')
        if side:
            with p.mirror(79.5):
                draw_wall()
        else:
            draw_wall()
    # el sol da de un lado: la pared derecha queda en sombra
    p.dusk(p.rect(112, 0, 159, 95) & ((p.grid == 'r') | (p.grid == 's') | (p.grid == 'q')))
    floor = p.ground('klm', (-2, 80), (40, 77), (80, 75), (120, 77), (162, 80), shade=0)
    carved(p, 35, 28, 8)
    carved(p, 124, 34, 8)
    # sombras largas de los pilares
    p.patch(floor, p.hard((26, 84), (43, 84), (69, 98), (41, 98)), 'k')
    p.patch(floor, p.hard((116, 84), (132, 84), (162, 94), (162, 98), (142, 98)), 'k')
    for x0, x1, y in ((4, 18, 86), (8, 24, 91), (138, 154, 84)):
        p.patch(floor, p.rect(x0, y, x1, y), 'm')
