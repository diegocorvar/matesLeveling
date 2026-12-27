"""Entre los bordes quemados de una página: la línea roja del margen, notas tachadas y ceniza dorada."""

from ..canvas import curve, shag

PALETTE = {
    'a': '#22141f', 'b': '#2f1824', 'c': '#3a1c27', 'd': '#54272b', 'e': '#74372d',  # cielo
    'p': '#38242a', 'q': '#5d4339', 'r': '#80624b', 's': '#a5835f',  # pergamino y su quemado
    'm': '#a03c3c', 'n': '#4f382f',  # margen y tinta
    'u': '#241a1f', 'v': '#302226', 'w': '#5c3e35',  # ceniza
    'f': '#f0a03c', 'g': '#ffe09a',
}
RAMPS = ('abcde', 'pqrs', 'uvw')


def notes(p, page, x, rows):
    """Renglones con su tachón."""
    for y, n, crossed in rows:
        p.patch(page, p.rect(x, y, x + n, y), 'n')
        if crossed:
            p.line('m', (x - 1, y + 2), (x + n + 1, y - 2), within=page)


def draw(p):
    p.sky(('a', 0), ('b', 26), ('c', 52), ('d', 66), sway=2.4)
    # el calor se junta en las orillas, junto al papel que arde
    for x in (38, 121):
        p.glow(x, 74, (26, 16), 'de')
    # orillas de la página, mordidas por el fuego
    left = curve((42, -3), (47, 14), (41, 30), (48, 46), (43, 62), (48, 80), (44, 98))
    right = curve((117, 98), (112, 82), (117, 64), (111, 48), (117, 32), (112, 14), (116, -3))
    for edge, corner in ((left, [(-2, 98), (-2, -3)]), (right, [(162, -3), (162, 98)])):
        p.flat(p.hard(shag([tuple(q) for q in edge], -2.4, 5, 0.2), corner), 'p')
    pages = []
    for edge, corner, dx in ((left, [(-2, 98), (-2, -3)], -3), (right, [(162, -3), (162, 98)], 3)):
        page = p.hard(shag([(x + dx, y) for x, y in edge], -2, 5, 0.2), corner)
        p.flat(page, 'q')
        inner = p.hard([(x + dx * 2.6, y) for x, y in edge], corner)
        p.flat(inner & page, 'r')
        pages.append(page)
    p.patch(pages[0], p.rect(24, 0, 24, 95), 'm')
    p.patch(pages[1], p.rect(135, 0, 135, 95), 'm')
    notes(p, pages[0], 5, ((8, 15, False), (14, 12, True), (20, 16, False), (32, 14, True), (38, 16, False), (44, 8, False), (56, 15, True), (62, 13, False)))
    notes(p, pages[1], 139, ((10, 14, True), (16, 16, False), (22, 9, False), (34, 15, True), (40, 13, False), (52, 16, False), (58, 14, True), (64, 8, False)))
    ash = p.ground('uvw', (-2, 80), (24, 78), (46, 74), (64, 76), (84, 74), (104, 76), (122, 75), (140, 79), (162, 80), shade=0)
    # brasas en el rescoldo y ceniza que sube por los lados
    for x, y in ((42, 81), (49, 79), (111, 80), (119, 82), (28, 85), (133, 86), (52, 93), (108, 93)):
        p.px('f', (x, y), (x + 1, y))
    for x, y, big in ((52, 60, 1), (55, 46, 0), (50, 36, 1), (56, 26, 0), (53, 12, 0), (60, 16, 1), (107, 58, 0), (105, 42, 1), (109, 30, 0), (104, 22, 1), (110, 8, 0), (102, 10, 0), (68, 6, 0), (88, 9, 0)):
        p.px('f', (x, y), *(((x, y - 1), (x + 1, y)) if big else ()))
        if big:
            p.px('g', (x, y))
