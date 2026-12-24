"""Fénix del Margen: alas en abanico de fuego, pecho claro y cintas por cola. Adulto, siempre en el aire."""

from ..brush import blade_tail, curve, eye, quill, shag, wave, wing

NAME, RARITY, FLIES = 'Fénix del Margen', 'epic', {3}
PALETTE = {
    'k': '#7d1a12', 'r': '#b8350f', 'o': '#e4601c', 'a': '#f59a3c', 'y': '#f8cd6a', 'w': '#fff1b8',
    'n': '#2b1230', 'e': '#f0281e',
}
RAMPS = ('kroayw',)


def head(p, x, y, f, k=1.0, crest=10):
    """Cabeza hacia la derecha: tres plumas de copete, antifaz rojo y pico de marfil."""
    for i, (dx, dy) in enumerate(((-0.55, -0.95), (-0.95, -0.6), (-1.05, -0.1))):
        quill(p, 'oa' if i else 'ay', (x - 1.5 * k, y - 2 * k + i), (x + dx * crest, y + dy * crest + wave(f, i * 0.15) * 0.7), 1.7 * k, shade=1)
    skull = p.fill(p.blob((x - 5 * k, y), (x - 3 * k, y - 5 * k), (x + 1.5 * k, y - 5.6 * k), (x + 5 * k, y - 2), (x + 4.6 * k, y + 2.4 * k), (x, y + 5 * k), (x - 4 * k, y + 4 * k)), 'oay', shade=2, shine=2)
    p.patch(skull, p.hard((x + 1, y - 1.6), (x + 6, y - 2), (x + 6, y + 1), (x + 3, y + 2.4)), 'e')
    # el pico es lo más claro de la cara: la base roja lo separa del plumaje
    p.stamp(x + 4 * k, y - 2, 'eww..\newwww\neywww\n.eyyw\n...yy')
    return skull


def talons(p, x, y=60):
    p.line('a', (x, y - 4), (x, y - 1))
    p.line('a', (x - 1, y - 1), (x + 3, y - 1))
    p.px('n', (x - 2, y), (x + 1, y), (x + 4, y))


def stage1(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # pollo regordete con las alas en alto y brasas por cola
    for tip, w in (((9, 42 + s), 2.4), ((8, 49 + s * 0.6), 2.6), ((12, 55), 2.4)):
        quill(p, 'ro', (24, 50), tip, w)
    talons(p, 27)
    talons(p, 34)
    with p.at(0, b):
        quill(p, 'kr', (24, 46), (15, 33 - s), 3.4)
        quill(p, 'kr', (25, 46), (20, 30 - s), 3)
        body = p.fill(p.blob((20, 48), (24, 40), (33, 37), (41, 42), (42, 50), (36, 57), (27, 57)), 'roa', shade=3, shine=2)
        p.patch(body, p.blob((35, 43), (43, 43), (43, 53), (37, 57), (33, 51)), 'y')
        p.patch(body, p.blob((38, 45), (43, 44), (42, 51), (38, 52)), 'w')
        head(p, 36, 39, f, 1.12, 10)
        eye(p, 37, 36, f, 'nn\nwn\nnn', '..\n..\nnn')
        # ala cercana, corta y encendida
        quill(p, 'roa', (32, 47), (18, 41 - s), 3.6, shine=1)
        quill(p, 'roa', (32, 49), (20, 48 - s), 3.2, shine=1)


def stage2(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # cola baja en cintas
    for tip, w in (((9, 58), 2.4), ((13, 53 + s * 0.5), 2.2), ((21, 60), 2.4)):
        quill(p, 'kr', (29, 49), tip, w)
    with p.at(0, b):
        # ala lejana, recogida hacia arriba
        wing(p, (29, 41), (21, 18 + s), ((22, 9 + s), (15, 12 + s), (9, 18 + s), (6, 26 + s), (6, 34 + s)), ((11, 43 + s * 0.5), (20, 50)), 'kr', 'r', 'o', w=1.8)
        body = p.fill(p.blob((26, 42), (30, 34), (38, 32), (42, 38), (41, 46), (35, 53), (28, 53)), 'roa', shade=3, shine=1)
        p.patch(body, p.hard((34, 32), (43, 34), shag(curve((43, 42), (39, 47), (34, 44), (32, 38)), 1.6, 2.4, 0)), 'y')
        p.patch(body, p.blob((37, 34), (42, 35), (41, 40), (37, 40)), 'w')
    talons(p, 30)
    talons(p, 38)
    with p.at(0, b):
        # ala cercana, abierta: dedos largos con aire entre ellos
        wing(p, (40, 44), (49, 25 - s), ((62, 17 - s), (62.4, 23 - s), (61.6, 29 - s), (59, 35 - s), (55, 40 - s)), ((51, 46 - s * 0.5), (43, 51)), 'ro', 'o', 'a', w=1.9)
        head(p, 34, 27, f, 1.05, 12)
        eye(p, 35, 24, f, 'nn\nwn', '..\nnn')


def stage3(p, f):
    b, s = (0, 1, 1, 0)[f], wave(f)
    lift = (0, -2, 0, 2)[f]
    # cintas de la cola, en curva
    blade_tail(p, 'ro', [(29, 40 + b), (25, 49), (33, 55 + s), (49, 54 + s)], 3, 'a')
    blade_tail(p, 'kr', [(27, 40 + b), (20, 47), (19, 55 - s), (27, 59 - s)], 2.6, 'o')
    # ala lejana
    wing(p, (29, 31 + b), (17, 15 + lift), ((14, 4 + lift), (7, 7 + lift), (3, 13 + lift), (2, 20 + lift), (4, 27 + lift), (8, 33 + lift * 0.6)), ((16, 38), (25, 40)), 'kr', 'r', 'o', w=2)
    with p.at(0, b):
        body = p.fill(p.blob((26, 38), (28, 29), (36, 24), (41, 29), (39, 38), (32, 44), (26, 43)), 'roa', shade=3, shine=1)
        p.patch(body, p.hard((35, 24), (42, 27), shag(curve((41, 35), (36, 41), (32, 37), (32, 30)), 1.6, 2.4, 0)), 'y')
        p.patch(body, p.blob((37, 27), (41, 29), (39, 35), (36, 34)), 'w')
        # garras recogidas
        for x, y in ((34, 42), (38, 40)):
            p.line('a', (x, y), (x + 3, y + 3))
            p.px('n', (x + 2, y + 5), (x + 4, y + 5), (x + 5, y + 3))
    # ala cercana
    wing(p, (40, 35 + b), (50, 17 + lift), ((54, 4 + lift), (58, 7 + lift), (62, 13 + lift), (62, 20 + lift), (59, 27 + lift), (55, 33 + lift * 0.6)), ((51, 39), (43, 42 + b)), 'ro', 'o', 'a', w=2.1)
    with p.at(0, b):
        head(p, 36, 21, f, 1.05, 14)
        eye(p, 37, 18, f, 'nn\nwn', '..\nnn')
    for x, y in ((10, 47 - f), (50, 48 - f * 2), (56, 43 + f)):
        p.px('a', (x, y))
