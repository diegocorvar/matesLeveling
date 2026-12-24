"""
Los cuatro cofres. Cada uno son 3 cuadros: cerrado, sacudiéndose con una grieta de luz, y abierto.
Todos comparten armazón (caja, tapa y resplandor) y cambian de silueta, material y cierre.
"""

from .engine import polar

PALETTES = {
    'pergamino': {
        'k': '#5e3a22', 'd': '#8f5b33', 'm': '#bd8248', 'l': '#e0ad6c', 'p': '#f7e8c4', 'q': '#d3b27c',
        'r': '#d2473f', 'y': '#ffdf7e', 'w': '#fffbe6',
    },
    'cuarzo': {
        'k': '#3b4a80', 'd': '#566690', 'm': '#8093b8', 'l': '#b4c4dc', 'i': '#7c8bff', 'c': '#35bfe0',
        'C': '#9befff', 'w': '#f6ffff',
    },
    'astral': {
        'k': '#453a9c', 'd': '#5b3fb8', 'm': '#7f5be0', 'l': '#b596ff', 's': '#8f9fc8', 'S': '#e6ecfb',
        'y': '#ffe187', 'w': '#ffffff',
    },
    'mitico': {
        'k': '#5b3a78', 'd': '#3f3a63', 'm': '#5c5690', 'l': '#8b86c4', 'g': '#d08a24', 'G': '#ffcf55',
        'r': '#ff4f7b', 't': '#4ff0d8', 'w': '#fffbe0',
    },
}

CLOSED, SHAKING, OPEN = 0, 1, 2


def beam(c, glow, core, top=9, spread=9):
    """Haz de luz que sube de la boca y se abre dentro de la tapa."""
    c.poly('k' + glow, [(18, 23), (29, 23), (23.5 + spread, top), (23.5 - spread, top)], seam=None, outline=False)
    c.poly('k' + core, [(20.5, 23), (26.5, 23), (23.5 + spread * 0.5, top), (23.5 - spread * 0.5, top)], seam=None, outline=False)


def halo(c, cx, cy, points, outer, inner, ramp):
    """Resplandor en picos detrás del cofre."""
    tips = [polar(0, 0, outer if i % 2 == 0 else inner, 90 + i * 180 / points) for i in range(points * 2)]
    c.poly(ramp, [(cx + x, min(cy + y * 0.84, 30)) for x, y in tips], bevel=5)


def mouth(c, y, left, right, glow, core, dark):
    """La boca abierta, llena de luz."""
    c.poly('k' + dark, [(left, y - 3), (right, y - 3), (right, y + 2), (left, y + 2)])
    c.poly('k' + glow, [(left + 2, y - 2), (right - 2, y - 2), (right - 1, y + 2), (left + 1, y + 2)], seam=None, outline=False)
    c.poly('k' + core, [(left + 6, y - 1), (right - 6, y - 1), (right - 4, y + 2), (left + 4, y + 2)], seam=None, outline=False)


def crack(c, y, left, right, glow, core):
    """Grieta de luz entre la caja y la tapa."""
    for x in range(left, right + 1):
        c.px(core if (x * 7) % 5 < 3 else glow, (x, y))
        if x % 4 == 1:
            c.px(glow, (x, y - 1))


def pergamino(c, f):
    dx = 1 if f == SHAKING else 0
    with c.at(dx, 0):
        if f == OPEN:
            # tapa echada atrás: se ve por dentro
            c.poly('kdm', [(9, 23), (8, 13), (11, 9), (36, 9), (39, 13), (38, 23)], bevel=3)
            c.poly('kd', [(12, 22), (11.5, 14), (14, 12), (33, 12), (35.5, 14), (35, 22)], bevel=1, seam='k')
            mouth(c, 25, 9, 38, 'y', 'w', 'd')
        body = c.poly('kdml', [(8, 27), (39, 27), (38, 43.6), (9, 43.6)], bevel=3)
        for y in (32, 38):
            c.line('k', (8, y), (39, y), within=body)
        for x, y in ((14, 30), (30, 35), (18, 41), (34, 41), (12, 35)):
            c.line('d', (x, y), (x + 3, y), within=body)
        if f != OPEN:
            up = -2 if f == SHAKING else 0
            lid = c.poly('kdml', [(7, 26 + up), (7, 20 + up), (11, 15 + up), (17, 13 + up), (30, 13 + up), (36, 15 + up), (40, 20 + up), (40, 26 + up)], bevel=4)
            c.line('k', (7, 20 + up), (40, 20 + up), within=lid)
            c.line('d', (13, 17 + up), (17, 17 + up), within=lid)
            c.line('d', (29, 23 + up), (34, 23 + up), within=lid)
            if f == SHAKING:
                crack(c, 26, 8, 39, 'y', 'w')
        # cuerdas
        for x in (13, 34):
            top = 27 if f == OPEN else (13.5 if f == CLOSED else 11.5)
            c.tube('kqp', [(x, top, 1.1), (x, 43, 1.1)], curve=False)
            for y in range(int(top) + 2, 43, 4):
                c.line('d', (x - 1, y + 1), (x + 1, y - 1))
        # pergamino con sello de lacre
        if f != OPEN:
            up = -2 if f == SHAKING else 0
            c.poly('kqp', [(19, 17 + up), (28, 17 + up), (28, 35), (19, 35)], bevel=1.5, bias=0.3)
            c.tube('kqp', [(18, 17 + up, 1.4), (29, 17 + up, 1.4)], curve=False)
            c.line('q', (21, 21), (26, 21))
            c.line('q', (21, 32), (25, 32))
            c.ellipse('kr', 23.5, 26.5, 2.7, 2.7)
            c.px('l', (22, 25), (23, 25))
        else:
            c.poly('kqp', [(20, 28), (27, 28), (27, 37), (23.5, 35), (20, 37)], bevel=1.5, bias=0.3)
            c.px('r', (23, 30), (24, 30), (23, 31), (24, 31), (22, 33), (25, 34))
    if f == SHAKING:
        for p in ((4, 22), (3, 26), (44, 20), (45, 24)):
            c.px('y', p)
    if f == OPEN:
        beam(c, 'y', 'w', 12, 8)
        # el pergamino sale enrollado
        c.tube('kqp', [(18, 15, 2.2), (29, 12, 2.2)], curve=False)
        c.px('r', (23, 13), (24, 13), (23, 14), (24, 14))
        c.spark('y', 7, 6, 1, 'w')
        c.spark('y', 41, 5, 1, 'w')
        c.px('w', (15, 4), (34, 3), (4, 16), (44, 15))


def shard(c, x, y, height, lean=0.0, w=2.0):
    tip = (x + lean, y - height)
    c.poly('kcC', [(x - w, y), (x - w + lean * 0.7, y - height * 0.6), tip, (x + w + lean * 0.7, y - height * 0.55), (x + w, y)], bevel=2)
    c.line('w', (x + lean * 0.2, y - 2), (x + lean * 0.7, y - height * 0.65))


def cuarzo(c, f):
    dx = -1 if f == SHAKING else 0
    with c.at(dx, 0):
        if f == OPEN:
            shard(c, 11, 14, 8, -3)
            shard(c, 36, 14, 8, 3)
            c.poly('kdm', [(8, 23), (5, 14), (12, 8), (35, 8), (42, 14), (39, 23)], bevel=3)
            c.poly('kd', [(11, 22), (9, 15), (14, 11), (33, 11), (38, 15), (36, 22)], bevel=1, seam='i')
            mouth(c, 25, 9, 38, 'C', 'w', 'd')
        # racimos a los lados
        for x, h, lean in ((6.5, 11, -2), (41, 11, 2)):
            shard(c, x, 43.5, h, lean, 2.2)
        body = c.poly('kdml', [(7, 27), (40, 27), (37, 43.6), (10, 43.6)], bevel=2.5)
        c.line('l', (9, 28), (16, 42), within=body)
        c.line('d', (31, 28), (27, 43), within=body)
        c.line('i', (7, 28), (40, 28), within=body)
        c.line('i', (10, 42), (37, 42), within=body)
        if f != OPEN:
            up = -2 if f == SHAKING else 0
            shard(c, 16, 16 + up, 8, -2, 2)
            shard(c, 31, 16 + up, 8, 2, 2)
            shard(c, 23.5, 15 + up, 12, 0, 2.8)
            lid = c.poly('kdml', [(6, 26 + up), (9, 17 + up), (14, 13 + up), (33, 13 + up), (38, 17 + up), (41, 26 + up)], bevel=3)
            c.line('l', (14, 14 + up), (10, 25 + up), within=lid)
            c.line('k', (18, 13 + up), (16, 25 + up), within=lid)
            c.line('k', (29, 13 + up), (31, 25 + up), within=lid)
            c.line('i', (6, 25 + up), (41, 25 + up), within=lid)
            if f == SHAKING:
                crack(c, 26, 8, 39, 'C', 'w')
        # cierre: un rombo de cuarzo
        y = 31 if f == OPEN else 28
        c.poly('kcC', [(23.5, y - 5), (28, y), (23.5, y + 6), (19, y)], bevel=1.5)
        c.px('w', (22, y - 1), (23, y - 2), (22, y))
    if f == SHAKING:
        for p in ((3, 19), (2, 24), (44, 20), (45, 25)):
            c.px('C', p)
    if f == OPEN:
        beam(c, 'i', 'C', 11, 9)
        shard(c, 23.5, 21, 15, 0, 2.6)
        c.spark('C', 7, 4, 1, 'w')
        c.spark('C', 41, 3, 1, 'w')
        c.px('w', (15, 3), (32, 4), (3, 10), (44, 9))


def star(c, x, y, color, core):
    c.stamp(x - 2, y - 2, '..a..\n.aba.\nabbba\n.aba.\n..a..'.replace('a', color).replace('b', core))


def astral(c, f):
    dx = 1 if f == SHAKING else 0
    with c.at(dx, 0):
        if f == OPEN:
            c.ellipse('kdm', 23.5, 16, 17, 12.5)
            c.ellipse('kd', 23.5, 17, 13.5, 9.6, seam='S')
            for x, y in ((14, 14), (19, 10), (28, 11), (34, 15)):
                c.px('y', (x, y))
            c.poly('kd', [(6, 22), (41, 22), (41, 28), (6, 28)])
            mouth(c, 25, 9, 38, 'l', 'w', 'd')
        for x in (11, 36):
            c.ellipse('ksS', x, 42.6, 2.8, 1.6)
        body = c.poly('kdml', [(7, 27), (40, 27), (40, 36), (36, 42), (11, 42), (7, 36)], smooth=False, bevel=4)
        c.line('S', (7, 28), (40, 28), within=body)
        c.line('s', (7, 29), (40, 29), within=body)
        # constelación
        for a, z in (((11, 33), (15, 37)), ((33, 37), (37, 32))):
            c.line('l', a, z, within=body)
        for p in ((11, 33), (15, 37), (33, 37), (37, 32)):
            c.px('y', p)
        if f != OPEN:
            up = -2 if f == SHAKING else 0
            lid = c.poly('kdmlw', [(6, 26 + up), (7, 18 + up), (12, 11 + up), (23.5, 7.5 + up), (35, 11 + up), (40, 18 + up), (41, 26 + up)], smooth=True, bevel=7)
            c.poly('kS', [(4, 24 + up), (43, 24 + up), (43, 26 + up), (4, 26 + up)], within=lid)
            for x, y in ((14, 16), (33, 17), (19, 12), (29, 21), (11, 21)):
                c.px('y', (x, y + up))
            c.px('w', (33, 16 + up), (33, 18 + up), (32, 17 + up), (34, 17 + up))
            if f == SHAKING:
                crack(c, 26, 8, 39, 'y', 'w')
        # cierre: luna creciente de plata
        y = 33 if f == OPEN else 28
        c.ellipse('ksS', 23.5, y, 5, 5)
        c.ellipse('kd', 25, y - 0.6, 3.1, 3.1, seam='s')
        c.px('y', (25, y - 1), (25, y - 2), (25, y), (24, y - 1), (26, y - 1))
    if f == SHAKING:
        for p in ((3, 18), (2, 23), (45, 18), (45, 23)):
            c.px('y', p)
    if f == OPEN:
        beam(c, 'm', 'l', 10, 8)
        star(c, 23, 13, 'y', 'w')
        c.spark('y', 5, 5, 1, 'w')
        c.spark('y', 42, 4, 1, 'w')
        c.px('w', (12, 2), (33, 2), (3, 13), (45, 13))


def mitico(c, f):
    dx = -1 if f == SHAKING else 0
    if f == OPEN:
        # halo intenso detrás de todo
        halo(c, 23.5, 20, 9, 22.5, 16.5, 'gGw')
    with c.at(dx, 0):
        up = -2 if f == SHAKING else 0
        lift = -1 if f == OPEN else up
        # alas de oro a los lados de la tapa
        for side in (-1, 1):
            def at(x, y, side=side):
                return 23.5 + side * x, y + lift
            c.poly('kgG', [at(13, 23), at(15, 15), at(21, 8), at(20, 14), at(22, 14), at(20, 19), at(21.5, 20), at(18, 25)], bevel=2)
        if f == OPEN:
            c.poly('kdm', [(8, 23), (7, 13), (12, 7), (35, 7), (40, 13), (39, 23)], bevel=3)
            c.poly('kd', [(11, 22), (10.5, 14), (14, 10), (33, 10), (36.5, 14), (36, 22)], bevel=1, seam='G')
            mouth(c, 25, 9, 38, 'G', 'w', 'd')
        for x in (10, 37):
            c.poly('kgG', [(x - 3, 39), (x + 3, 39), (x + 4, 43.6), (x - 4, 43.6)], bevel=1.5)
        body = c.poly('kdml', [(7, 27), (40, 27), (39, 41), (8, 41)], bevel=3)
        c.poly('kgG', [(6, 27), (41, 27), (41, 29.5), (6, 29.5)], bevel=1.5, seam=None)
        c.poly('kgG', [(8, 39), (39, 39), (39, 41.5), (8, 41.5)], bevel=1.5, seam=None)
        for x in (14, 33):
            c.poly('kgG', [(x - 1.5, 29), (x + 1.5, 29), (x + 1.5, 40), (x - 1.5, 40)], bevel=1.2, seam=None)
        c.stamp(9, 33, '.t.\ntwt\n.t.')
        c.stamp(36, 33, '.t.\ntwt\n.t.')
        if f != OPEN:
            c.poly('kdml', [(7, 26 + up), (7, 18 + up), (12, 12 + up), (35, 12 + up), (40, 18 + up), (40, 26 + up)], bevel=4)
            c.poly('kgG', [(6, 23.5 + up), (41, 23.5 + up), (41, 26 + up), (6, 26 + up)], bevel=1.5, seam=None)
            for x in (14, 33):
                c.poly('kgG', [(x - 1.5, 12 + up), (x + 1.5, 12 + up), (x + 1.5, 24 + up), (x - 1.5, 24 + up)], bevel=1.2, seam=None)
            # corona
            c.poly('kgG', [(15, 13 + up), (13.5, 6 + up), (18.5, 9 + up), (23.5, 3 + up), (28.5, 9 + up), (33.5, 6 + up), (32, 13 + up)], bevel=2)
            c.px('r', (23, 9 + up), (24, 9 + up), (23, 10 + up), (24, 10 + up))
            c.px('t', (17, 11 + up), (30, 11 + up))
            if f == SHAKING:
                crack(c, 26, 8, 39, 'G', 'w')
        # gema del cierre
        y = 34 if f == OPEN else 27
        c.poly('kgG', [(23.5, y - 6), (29.5, y), (23.5, y + 7), (17.5, y)], bevel=2)
        c.poly('kr', [(23.5, y - 3), (26.5, y), (23.5, y + 3.5), (20.5, y)], seam='g')
        c.px('w', (22, y - 1), (23, y - 2))
    if f == SHAKING:
        for p in ((2, 26), (2, 30), (45, 27), (44, 31)):
            c.px('G', p)
    if f == OPEN:
        beam(c, 'G', 'w', 10, 10)
        star(c, 23, 6, 't', 'w')
        for x, y, color in ((13, 14, 't'), (33, 13, 'r'), (16, 18, 'r'), (31, 18, 't')):
            c.px(color, (x, y), (x + 1, y), (x, y + 1), (x + 1, y + 1))


CHESTS = {'pergamino': pergamino, 'cuarzo': cuarzo, 'astral': astral, 'mitico': mitico}
