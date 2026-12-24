"""Can Tricéfalo: carmesí y bronce; de cachorro con dos cabecitas asomadas a cerbero guardián."""

from ..engine import wave

NAME, RARITY, FLIES = 'Can Tricéfalo', 'rare', False
PALETTE = {
    'k': '#801a3c', 'd': '#b83048', 'm': '#ea5358', 'l': '#ff9680',
    'b': '#a8642c', 'B': '#eeb062', 'h': '#fff0cf', 'r': '#ff2e6a', 'n': '#4a1030',
}

# Las cabezas van a mano: a este tamaño, un hocico es cuestión de un píxel
PUP = """
.....kkkkkkk.....
..kkkllllmmmkkk..
.kddklllmmmmkddk.
kddkmllmmmmmmkddk
kddkmmmmmmmmmkddk
kddkmmmmmmmmmkddk
kddkmmmmmmmmmkddk
.kdkmmmBBBmmmkdk.
.kkkdmBnnnBmdkkk.
....kdBBnBBdk....
.....kkBBBkk.....
.......kkk.......
"""
PUP_SIDE = """
...kkkkkk...
..kllmmmmk..
.kllmmmmmmk.
kdkmmmmmmkdk
kdkmmmmmmkdk
kdkmmmmmmkdk
kdkmBBBmmkdk
.kkBnnBBmkk.
...kBnBBdk..
....kkkkk...
"""
HOUND = """
kk...........kk
kmkk.......kkmk
kmBmk.kkk.kmBmk
kdBmmkllmkmmBdk
.kdmmmllmmmmdk.
.kmmmmllmmmmmk.
kmmmmmllmmmmmmk
kmmmmmmmmmmmmmk
kdmmmmBBBmmmmdk
.kdmmBnnnBmmdk.
.kkdBBhnhBBdkk.
...kBBBnBBBk...
...kbnnnnnbk...
....kkkkkkk....
"""
HOUND_SIDE = """
.kk.....kk...
.kmk...kkmk..
.kBmkkkkmBk..
.kmmllmmmdk..
kmmllmmmmmdk.
kmmmmmmmmmdk.
kmmmmmmmmmdk.
kmBBBmmmmddk.
kBnnBBmmmdk..
kBBnBBmmddk..
.kbnnbbddk...
..kkkkkkk....
"""
CERBERUS = """
kk.............kk
kmkk.........kkmk
kmBmk..kkk..kmBmk
kdBBmkkllmkkmBBdk
.kdBmmlllmmmmBdk.
.kdmmmmllmmmmmdk.
kmmmmmmllmmmmmmmk
kmmmmmmllmmmmmmmk
kmmmmmmmmmmmmmmmk
kddmmmmBBBmmmmddk
.kddmmBnnnBmmddk.
.kkddBBhnhBBddkk.
...kdBBBnBBBdk...
...kbnhnnnhnbk...
...kbnnnnnnnbk...
....kbhBBBhbk....
.....kkkkkkk.....
"""
CERBERUS_SIDE = """
.kk.......kk...
.kmkk...kkmk...
.kBmk.k.kmBdk..
.kmBmkmkkmBdk..
..kmmllmmmmdk..
.kmmlllmmmmmdk.
.kmmllmmmmmmdk.
kmmmmmmmmmmmdk.
kmmmmmmmmmmddk.
kmBBBBmmmmmddk.
kBnnnBBmmmddk..
kBBnBBBmmddk...
kbnhnhnbbddk...
.knnnnnbddk....
.kbBhBhbdk.....
..kkkkkkk......
"""


def head(c, art, x, y, eyes, f, flip=False, late=0):
    """Pone una cabeza y sus ojos. eyes: (dibujo abierto, dibujo cerrado, dónde)."""
    x, y = round(x), round(y)
    c.stamp(x, y, art, flip)
    wide = max(len(row.strip()) for row in art.split('\n'))
    opened, closed, spots = eyes
    for ex, ey, turned in spots:
        shape = closed if f == (3 + late) % 4 else opened
        w = len(shape.split('\n')[0])
        c.stamp(x + (wide - w - ex if flip else ex), y + ey, shape, turned != flip)


BABY = ('nn\nhn\nnn', '..\nnn\n..')
FIERCE = ('nnn\nhrn', '...\nnnn')


def stage1(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    c.tube('kdml', [(30, 40, 1.8), (36, 41, 1.7), (40, 38 + s, 1.4), (40, 35 + s, 0.8)])
    c.ellipse('kdml', 23.5, 38, 7.6, 5.4)
    # dos hermanas asomadas; la izquierda dormita
    for side in (-1, 1):
        c.tube('kdm', [(23.5 + side * 5, 35, 3), (23.5 + side * 9, 32, 2.6)])
    head(c, PUP_SIDE, 5, 26 + (f in (1, 2)), ('nn', 'nn', ((3, 5, False), (7, 5, False))), f)
    head(c, PUP_SIDE, 30, 26 + (f in (2, 3)), ('nh\nnn', '..\nnn', ((3, 4, False), (7, 4, False))), f, True, 2)
    c.ellipse('bBh', 23.5, 37.5, 4, 4.2, seam=None, outline=False)
    for x in (18.5, 28.5):
        c.ellipse('kdml', x, 42, 2.9, 2)
        c.px('B', (x - 1, 43), (x + 1, 43))
    head(c, PUP, 15, 19 + b, (*BABY, ((5, 5, False), (10, 5, True))), f)
    c.line('b', (20, 32 + b), (26, 32 + b))
    c.px('B', (23, 32 + b), (23, 33 + b))


def legs(c, back, front, r):
    for x in back:
        inner = 1.5 if x < 24 else -1.5
        c.tube('kdm', [(x + inner, 33, r * 1.7), (x - inner * 0.4, 38, r), (x, 42, r)])
        c.ellipse('kdm', x, 42.6, r + 1.2, 1.5)
    for x in front:
        c.tube('kdml', [(x, 32, r * 1.6), (x, 38, r), (x, 42, r)], seam='k')
        c.ellipse('kdml', x, 42.4, r + 1.3, 1.7)


def collar(c, x1, y1, x2, y2):
    c.tube('kbBh', [(x1, y1, 1), ((x1 + x2) / 2, (y1 + y2) / 2 + 1, 1.2), (x2, y2, 1)])


def stage2(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    c.tube('kdml', [(33, 34, 2), (39, 34, 1.8), (43, 30 + s, 1.5), (43, 25 + s, 0.8)])
    legs(c, (14.5, 32.5), (), 1.9)
    c.ellipse('kdml', 23.5, 32 + b * 0.5, 9.4, 7)
    legs(c, (), (19, 28), 2)
    for x in (18, 20, 27, 29):
        c.px('B', (x, 43))
    with c.at(0, b):
        for side in (-1, 1):
            c.tube('kdml', [(23.5 + side * 6, 32, 4), (23.5 + side * 12, 26, 3.4)])
            collar(c, 23.5 + side * 8, 29, 23.5 + side * 15, 28)
        head(c, HOUND_SIDE, 2, 16 + (f == 1), (*FIERCE, ((1, 5, False), (6, 5, True))), f, late=1)
        head(c, HOUND_SIDE, 32, 16 + (f == 2), (*FIERCE, ((1, 5, False), (6, 5, True))), f, True, 2)
        c.poly('bBh', [(19, 25), (28, 25), (26, 31), (23.5, 34), (21, 31)], smooth=True, seam='d', outline=False)
        c.tube('kdml', [(23.5, 27, 4.4), (23.5, 20, 4.2)])
        collar(c, 18, 24, 29, 24)
        head(c, HOUND, 16, 9, (*FIERCE, ((3, 6, False), (9, 6, True))), f)


def stage3(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # cola con punta de llama
    c.tube('kdml', [(35, 34, 2.4), (42, 37, 2), (45, 32 + s, 1.5), (44, 28 + s, 1)])
    c.poly('kml', [(42, 29 + s), (41.5, 24 - s), (44, 25.5), (46, 22 + s), (46, 29 + s), (44, 31 + s)], bevel=2)
    legs(c, (10.5, 36.5), (), 2.5)
    c.poly('kdml', [(9, 27 + b), (15, 22 + b), (32, 22 + b), (38, 27 + b), (37, 34), (30, 39), (17, 39), (10, 34)], smooth=True, bevel=7)
    legs(c, (), (17, 30), 2.8)
    for x in (17, 30):
        c.tube('kbBh', [(x - 2.6, 37.5, 1.1), (x + 2.6, 37.5, 1.1)])
        c.px('h', (x - 2, 43), (x, 43), (x + 2, 43))
    with c.at(0, b):
        for side in (-1, 1):
            # melena que arde detrás de cada cuello
            for dx, h in ((9, 13), (6, 11)):
                c.poly('kdml', [(23.5 + side * (dx - 3), 25), (23.5 + side * (dx + 1), 25 - h + s * side), (23.5 + side * (dx + 5), 25)], bevel=2)
            c.tube('kdml', [(23.5 + side * 6, 29, 4.4), (23.5 + side * 11, 23, 3.6)])
            collar(c, 23.5 + side * 8, 28, 23.5 + side * 17, 27.5)
        head(c, CERBERUS_SIDE, 1, 11 + (f == 1), (*FIERCE, ((1, 7, False), (7, 7, True))), f, late=1)
        head(c, CERBERUS_SIDE, 32, 11 + (f == 2), (*FIERCE, ((1, 7, False), (7, 7, True))), f, True, 2)
        c.poly('bBh', [(18, 25), (29, 25), (28, 31), (23.5, 37), (19, 31)], smooth=True, seam='d', outline=False)
        c.line('B', (21, 31), (23, 33), (26, 31))
        collar(c, 17, 22, 30, 22)
        c.stamp(22, 22, 'nnn\nnrn\n.n.')
        # cuernos de bronce del guardián
        for side in (-1, 1):
            c.tube('kbBh', [(23.5 + side * 3.5, 9, 1.7), (23.5 + side * 4.5, 5, 1.3), (23.5 + side * 2.5, 1.5, 0.5)])
        head(c, CERBERUS, 15, 5, (*FIERCE, ((4, 7, False), (10, 7, True))), f)
