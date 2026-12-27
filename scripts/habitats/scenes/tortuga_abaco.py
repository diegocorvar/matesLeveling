"""Jardín con estanque: musgo, piedras planas y un ábaco de madera que hace de cerca al fondo."""

PALETTE = {
    'a': '#14272c', 'b': '#1a3336', 'c': '#1e393c',  # aire del jardín
    'l': '#14302c', 'm': '#193a33', 'n': '#26523f', 'o': '#40785b',  # musgo y hojas
    'e': '#173743', 'f': '#1a3d4a', 'g': '#35697a',  # agua
    'r': '#1f2b30', 's': '#28373b', 't': '#4a5e5d',  # piedra
    'u': '#3d2f2b', 'v': '#5c4535', 'w': '#7d6046',  # madera
    'k': '#8a4a3e', 'y': '#a98a4a',
}
RAMPS = ('abc', 'lmno', 'efg', 'rst', 'uvw')


def bush(p, x, y, r):
    p.fill(p.blob((x - r, y), (x - r * 0.8, y - r * 0.7), (x - r * 0.2, y - r), (x + r * 0.5, y - r * 0.85), (x + r, y - r * 0.2), (x + r, y + 6), (x - r, y + 6)), 'lmn', shade=2, shine=1)


def draw(p):
    p.sky(('b', 0), ('c', 22), ('b', 50))
    for x, y, r in ((2, 30, 20), (28, 42, 13), (158, 28, 22), (134, 42, 13)):
        bush(p, x, y, r)
    # ábaco: dos postes, travesaños y cuentas en grupos desiguales
    for y in (20, 33, 46):
        p.flat(p.rect(36, y, 123, y), 'u')
    beads = {20: 'kkk..wwwww...kk....www', 33: 'yy....www..yyyy...ww.y', 46: 'www.kk.......kk..wwwkk'}
    for y, row in beads.items():
        for i, tone in enumerate(row):
            x = 37 + i * 4
            if tone != '.' and not (56 < x < 100 and y > 24):
                p.flat(p.rect(x - 1, y - 2, x + 1, y + 2) | p.rect(x - 1, y - 1, x + 1, y + 1), tone)
                p.px('u', (x + 1, y - 1), (x + 1, y), (x + 1, y + 1), (x + 1, y + 2), (x + 1, y - 2))
    for x in (33, 126):
        p.fill(p.rect(x - 2, 10, x + 2, 66), 'uvw', shade=0, shine=0)
        p.flat(p.rect(x - 2, 10, x - 2, 66), 'w')
        p.flat(p.rect(x + 2, 10, x + 2, 66), 'u')
    p.fill(p.hard((24, 13), (28, 8), (131, 8), (135, 13)), 'uvw', shade=1)
    p.fill(p.hard((-2, 58), (30, 56), (130, 56), (162, 58), (162, 66), (-2, 66)), 'lmn', shade=0)
    # agua quieta
    p.fill(p.hard((-2, 64), (162, 64), (162, 98), (-2, 98)), 'efg', shade=0)
    for x0, x1, y in ((6, 28, 70), (132, 154, 69), (2, 14, 79), (146, 158, 80), (40, 52, 67), (108, 120, 67)):
        p.flat(p.rect(x0, y, x1, y), 'g')
    # piedras de paso y losa con musgo
    p.fill(p.oval(16, 88, 13, 4.5), 'rst', shade=2)
    p.fill(p.oval(146, 88, 12, 4.5), 'rst', shade=2)
    p.fill(p.oval(140, 75, 7, 2.6), 'rst', shade=1)
    p.fill(p.oval(22, 77, 7, 2.6), 'rst', shade=1)
    stone = p.fill(p.blob((36, 86), (44, 78), (64, 75), (96, 75), (116, 78), (124, 86), (122, 100), (38, 100)), 'rst', shade=2)
    p.patch(stone, p.blob((34, 84), (42, 75), (56, 74), (54, 78), (47, 80), (42, 86)), 'n')
    p.patch(stone, p.blob((104, 74), (116, 76), (126, 84), (120, 85), (113, 80), (106, 78)), 'n')
    p.px('o', (44, 78), (45, 78), (50, 76), (114, 78), (119, 81), (118, 81))
