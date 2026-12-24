"""
Los cuatro cofres del Grimorio. Cada uno en tres cuadros: cerrado, sacudiéndose con la grieta de luz y abierto.
La caja está en el mismo sitio en los tres: solo se mueve la tapa, así que al animarlos no hay saltos.
"""

from math import cos, pi, sin

from .parts import crystal, twinkle

CLOSED, SHAKING, OPEN = range(3)
# caja compartida: bordes, boca y suelo
LEFT, RIGHT, MOUTH, FLOOR = 9, 54, 37, 60
MID = (LEFT + RIGHT) / 2

PALETTES = {
    'pergamino': {'k': '#241812', 'd': '#7d4722', 'm': '#b87539', 'l': '#e9b56a', 'P': '#d3ad78', 'p': '#fbecc8', 'r': '#cf3a3f', 'G': '#ffd766'},
    'cuarzo': {'k': '#1c2148', 'd': '#6d8cc6', 'm': '#a8cbee', 'l': '#f5fbff', 's': '#7c4fd0', 'S': '#c3a0ff', 'c': '#38c4e6', 'C': '#b5f5ff'},
    'astral': {'k': '#12142e', 'd': '#2f3590', 'm': '#4d5bd0', 'l': '#97a5ff', 'g': '#c4842a', 'G': '#ffd76a', 'c': '#7de8ff', 'w': '#fffbe6'},
    'mitico': {'k': '#1a0e2e', 'd': '#54269c', 'm': '#8447dc', 'l': '#c299ff', 'g': '#b56f1e', 'G': '#ffc748', 'w': '#fff4c4', 'c': '#5eeaff'},
}


def rect(c, ramp, x1, y1, x2, y2, bevel=2, **kw):
    return c.poly(ramp, [(x1, y1), (x2, y1), (x2, y2), (x1, y2)], bevel=bevel, **kw)


def rivets(c, color, *spots):
    for x, y in spots:
        c.stamp(round(x), round(y), color)


def plate(c, ramp, points, light=None):
    """Placa con canto: la luz dura va en el borde de arriba."""
    mask = c.poly(ramp, points, bevel=2)
    if light:
        (x1, y1), (x2, y2) = points[0], points[1]
        c.line(light, (x1 + 1, y1), (x2 - 1, y2), within=mask)


def box(c, wood, metal, shine, band=8, seams=(46, 52), inset=1.5):
    """Caja: tablas de frente, dos bandas gruesas, zócalo y labio."""
    rect(c, wood, LEFT + 1, MOUTH, RIGHT - 1, FLOOR - 1, 3)
    for y in seams:
        c.line('k', (LEFT + 1, y), (RIGHT - 1, y))
    for x in (LEFT, RIGHT - band):
        rect(c, metal, x, MOUTH, x + band, FLOOR)
        c.line(shine, (x + 1, MOUTH + 6), (x + 1, FLOOR - 7))
    plate(c, metal, [(LEFT - 1, FLOOR - 5), (RIGHT + 1, FLOOR - 5), (RIGHT + 1, FLOOR), (LEFT - 1, FLOOR)], shine)
    plate(c, metal, [(LEFT - 1, MOUTH), (RIGHT + 1, MOUTH), (RIGHT + 1, MOUTH + 4), (LEFT - 1, MOUTH + 4)], shine)
    rivets(c, 'k', (LEFT + band / 2, MOUTH + 2), (RIGHT - band / 2, MOUTH + 2), (LEFT + band / 2, FLOOR - 3), (RIGHT - band / 2, FLOOR - 3))


def lid_shape(top, base, flat, grow=0):
    """Contorno de la tapa. flat: cuánto mide el techo plano; el resto son hombros."""
    half = (RIGHT - LEFT) / 2 + grow
    height = base - top
    return [(MID - half, base), (MID - half, base - height * 0.45), (MID - half + (half - flat) * 0.45, top + height * 0.14), (MID - flat, top),
            (MID + flat, top), (MID + half - (half - flat) * 0.45, top + height * 0.14), (MID + half, base - height * 0.45), (MID + half, base)]


def lid(c, wood, metal, shine, top=19, flat=14, band=8, smooth=False, seams=(27,)):
    """Tapa cerrada, con las mismas bandas que la caja."""
    base = MOUTH - 1
    mask = c.poly(wood, lid_shape(top, base, flat, -1.6 if smooth else 0), smooth=smooth, bevel=4)
    for y in seams:
        c.line('k', (LEFT, y), (RIGHT, y), within=mask)
    for x in (LEFT, RIGHT - band):
        strip = c.poly(metal, [(x, top - 2), (x + band, top - 2), (x + band, base), (x, base)], bevel=2, within=mask)
        c.line(shine, (x + 1, top), (x + 1, base - 6), within=strip)
        c.line('k', (x + band if x == LEFT else x, top - 2), (x + band if x == LEFT else x, base), within=mask)
    plate(c, metal, [(LEFT - 1, base - 4), (RIGHT + 1, base - 4), (RIGHT + 1, base), (LEFT - 1, base)], shine)
    rivets(c, 'k', (LEFT + band / 2, base - 2), (RIGHT - band / 2, base - 2))


def crack(c, glow, core, y=MOUTH):
    """Grieta: dos franjas de luz limpias entre la tapa y la caja, y destellos a los lados."""
    rect(c, 'k' + glow, LEFT + 1, y - 5, RIGHT - 1, y, 1)
    c.line(core, (LEFT + 3, y - 3), (RIGHT - 3, y - 3))
    c.line(core, (LEFT + 3, y - 2), (RIGHT - 3, y - 2))
    for side, x in ((-1, LEFT - 2), (1, RIGHT + 2)):
        c.line(glow, (x, y - 3), (x + side * 3, y - 3))
        c.line(glow, (x, y - 6), (x + side * 2, y - 8))
        c.line(glow, (x, y), (x + side * 2, y + 2))


def back_lid(c, wood, metal, shine, top=8, flat=14, smooth=False):
    """Tapa abierta hacia atrás: se ve el forro oscuro dentro de su marco."""
    base = MOUTH - 5
    c.poly(metal, lid_shape(top, base, flat), smooth=smooth, bevel=3)
    inner = c.poly('k' + wood[1], lid_shape(top + 4, base + 1, flat - 2, -5), smooth=smooth, bevel=3)
    rivets(c, shine, (LEFT + 2, base - 5), (RIGHT - 2, base - 5), (MID - flat + 2, top + 1), (MID + flat - 2, top + 1))
    return inner


def mouth(c, glow, core):
    """Boca del cofre abierto: la luz sube desde dentro."""
    rect(c, 'k' + glow, LEFT + 1, MOUTH - 5, RIGHT - 1, MOUTH, 1)
    c.line(core, (LEFT + 4, MOUTH - 2), (RIGHT - 4, MOUTH - 2))


def rays(c, color, *spokes):
    """Rayos duros, separados, que salen de la boca."""
    for x, top, tip in spokes:
        c.poly('k' + color, [(x - 1.6, MOUTH - 5), (tip - 0.4, top), (tip + 0.4, top), (x + 1.6, MOUTH - 5)], outline=False, seam=None)


def pergamino(c, f):
    """Madera y cuerda: un lacre rojo lo cierra y guarda rollos."""
    wood, metal = 'kdm', 'kPp'

    def seal(y, broken=False):
        for side in (-1, 1):
            c.poly('kr', [(MID, y), (MID + side * 2, y + 9), (MID + side * 5, y + 8), (MID + side * 3, y)], bevel=2)
        c.ellipse('kr', MID, y, 4.6, 4.6)
        c.stamp(round(MID) - 2, round(y) - 1, 'G...G\n.GGG.\n..G..' if not broken else 'G..k.\n.Gk..\n..kG.')

    if f == OPEN:
        back_lid(c, wood, 'kml', 'k', 10, 15)
        for x, tilt, top in ((20, -3, 17), (43, 3, 16), (31, 0, 12)):
            c.tube('kPp', [(x, MOUTH, 4), (x + tilt, top, 4)], curve=False)
            c.ellipse('kPp', x + tilt, top, 4, 2.6)
            c.stamp(round(x + tilt) - 1, round(top), 'dd')
            c.line('r', (x + tilt * 0.4 - 4, 28), (x + tilt * 0.4 + 4, 28))
        mouth(c, 'G', 'p')
        twinkle(c, 10, 5, 'G', 'p')
        twinkle(c, 52, 4, 'G', 'p')
    box(c, wood, metal, 'l', 7, (48,))
    if f == SHAKING:
        crack(c, 'G', 'p')
        with c.at(0, -5):
            lid(c, wood, metal, 'l', 21, 15, 7, seams=(27,))
        with c.at(0, -1):
            seal(40)
    elif f == CLOSED:
        lid(c, wood, metal, 'l', 21, 15, 7, seams=(27,))
        seal(39)
    else:
        seal(46, True)


def cuarzo(c, f):
    """Geoda tallada: tapa de facetas, bandas amatista y puntas de cristal."""
    wood, metal = 'kdml', 'ksS'

    def spikes(dy=0):
        for x, tip, w, color in ((20, (15, 13), 2.8, 'cC'), (43, (48, 13), 2.8, 'cC'), (26, (25, 11), 2.6, 'sS'), (37, (38, 11), 2.6, 'sS'), (31.5, (31.5, 6), 3.4, 'cC')):
            crystal(c, (x, 24 + dy), (tip[0], tip[1] + dy), w, color[1], color[0], 'l')

    def facets(top):
        base = MOUTH - 1
        lid(c, wood, metal, 'l', top, 12, 7, seams=())
        for x1, x2 in ((21, 27), (42, 36)):
            c.line('d', (x1, top + 1), (x2, base - 5))
        c.poly('kl', [(27, top + 1), (36, top + 1), (34, top + 6), (29, top + 6)], outline=False, seam=None)

    def lock(y):
        c.poly('ksS', [(MID, y - 6), (MID + 5, y - 2), (MID + 5, y + 3), (MID, y + 7), (MID - 5, y + 3), (MID - 5, y - 2)], bevel=2)
        c.poly('kcC', [(MID, y - 3), (MID + 2.6, y), (MID, y + 4), (MID - 2.6, y)], bevel=2)
        c.stamp(round(MID) - 1, round(y) - 1, 'l')

    if f == OPEN:
        back_lid(c, wood, metal, 'l', 12, 12)
        for x, tip, w, color in ((19, (14, 19), 3, 'sS'), (44, (49, 19), 3, 'sS'), (25, (23, 12), 3.2, 'cC'), (38, (40, 12), 3.2, 'cC'), (31.5, (31.5, 4), 4.2, 'cC')):
            crystal(c, (x, MOUTH), tip, w, color[1], color[0], 'l')
        mouth(c, 'C', 'l')
    box(c, wood, metal, 'l', 7, ())
    for a, z in (((20, 42), (26, 54)), ((43, 42), (37, 54))):
        c.line('d', a, z)
    if f == SHAKING:
        crack(c, 'C', 'l')
        with c.at(0, -5):
            spikes()
            facets(21)
    elif f == CLOSED:
        spikes()
        facets(21)
    lock({CLOSED: 40, SHAKING: 41, OPEN: 47}[f])


def astral(c, f):
    """Cúpula celeste: media esfera con su constelación, aros de oro y luna por candado."""
    wood, metal = 'kdm', 'kgG'

    def dome():
        lid(c, wood, metal, 'w', 15, 7, 6, True, ())
        # constelación: puntos y sus trazos
        c.line('l', (21, 28), (27, 22), (33, 25), (40, 21), (43, 28))
        for x, y in ((21, 28), (27, 22), (33, 25), (40, 21), (43, 28)):
            c.stamp(x - 1, y - 1, '.w.\nwww\n.w.' if x in (27, 40) else 'ww\nww')
        # remate: un planeta con anillo
        c.ellipse('kdml', MID, 11, 4.4, 4.4)
        c.tube('kG', [(MID - 7, 13, 0.9), (MID, 12, 0.9), (MID + 7, 9, 0.9)])

    def moon(y):
        c.ellipse('kgG', MID, y, 6, 6)
        c.ellipse('kd', MID, y, 4, 4)
        c.stamp(round(MID) - 2, round(y) - 2, '.ww.\nww..\nww..\n.www')

    if f == OPEN:
        back_lid(c, wood, metal, 'w', 8, 7, True)
        for x, y in ((18, 20), (44, 18), (24, 14), (40, 27)):
            c.stamp(x, y, 'w')
        rays(c, 'c', (22, 21, 17), (41, 21, 46))
        # galaxia: un sol con dos órbitas
        c.ellipse('kc', MID, 23, 7, 7)
        c.ellipse('kw', MID - 1, 22, 4, 4, seam=None, outline=False)
        c.tube('kG', [(MID - 13, 27, 1), (MID - 4, 27, 1), (MID + 5, 23, 1), (MID + 13, 17, 1)])
        c.ellipse('kml', MID + 13, 16, 2.6, 2.6)
        c.ellipse('kgG', MID - 13, 28, 2.4, 2.4)
        mouth(c, 'c', 'w')
    box(c, wood, metal, 'w', 6, ())
    for x, y in ((20, 45), (43, 51), (23, 52), (40, 44)):
        c.stamp(x, y, 'l')
    if f == SHAKING:
        crack(c, 'c', 'w')
        with c.at(0, -5):
            dome()
    elif f == CLOSED:
        dome()
    moon({CLOSED: 41, SHAKING: 42, OPEN: 47}[f])


def mitico(c, f):
    """El mayor: bandas gruesas de oro, garras, cuernos en la tapa y un candado de cristal."""
    wood, metal = 'kdml', 'kgG'

    def crown():
        lid(c, wood, metal, 'w', 18, 15, 9, seams=(25,))
        # banda central y cuernos de las esquinas
        rect(c, metal, MID - 5, 16, MID + 5, MOUTH - 1)
        c.line('w', (MID - 4, 18), (MID - 4, MOUTH - 7))
        for side in (-1, 1):
            c.tube('kgG', [(MID + side * 17, 20, 3), (MID + side * 23, 15, 2.4), (MID + side * 22, 8, 0.8)])
        c.poly('kgG', [(MID - 7, 18), (MID - 8, 10), (MID - 3, 13.4), (MID, 7), (MID + 3, 13.4), (MID + 8, 10), (MID + 7, 18)], bevel=2)
        c.stamp(round(MID) - 1, 14, 'cc\ncc')

    def lock(y, lit):
        c.poly('kgG', [(MID, y - 9), (MID + 8, y - 4), (MID + 8, y + 4), (MID, y + 10), (MID - 8, y + 4), (MID - 8, y - 4)], bevel=2.5)
        c.poly('kc', [(MID, y - 6), (MID + 4.6, y), (MID, y + 6.6), (MID - 4.6, y)], bevel=2)
        c.poly('kw' if lit else 'kl', [(MID, y - 5), (MID, y), (MID - 3.6, y)], outline=False, seam=None)
        c.poly('km', [(MID + 0.6, y + 0.6), (MID + 4, y + 0.6), (MID + 0.6, y + 5.4)], outline=False, seam=None)

    if f == OPEN:
        back_lid(c, wood, metal, 'w', 9, 15)
        rays(c, 'G', (15, 22, 14), (48, 22, 49))
        # el infinito de cristal que guardaba
        loop = [2 * pi * i / 40 for i in range(41)]
        curve = [(MID + 13 * cos(t) / (1 + sin(t) ** 2), 20 + 15 * sin(t) * cos(t) / (1 + sin(t) ** 2), 1.5) for t in loop]
        c.tube('kc', curve, curve=False)
        # el trazo que baja pasa por encima en el cruce
        c.tube('kc', curve[8:13], curve=False)
        for i in (3, 4, 5, 6, 16, 17):
            c.stamp(round(curve[i][0] - 0.5), round(curve[i][1] - 0.5), 'w')
        mouth(c, 'G', 'w')
    box(c, wood, metal, 'w', 9, (49,))
    # garras del zócalo
    for side in (-1, 1):
        for dx in (0, 4):
            c.poly('kgG', [(MID + side * (19 + dx) - 2, FLOOR - 5), (MID + side * (19 + dx) + 2, FLOOR - 5), (MID + side * (19 + dx) + 1.4, FLOOR), (MID + side * (19 + dx) - 1.4, FLOOR)], bevel=2)
    if f == SHAKING:
        crack(c, 'c', 'w')
        with c.at(0, -5):
            crown()
    elif f == CLOSED:
        crown()
    lock({CLOSED: 41, SHAKING: 42, OPEN: 47}[f], f != CLOSED)
    if f == OPEN:
        twinkle(c, 6, 6, 'c', 'w')
        twinkle(c, 57, 6, 'c', 'w')


CHESTS = {'pergamino': pergamino, 'cuarzo': cuarzo, 'astral': astral, 'mitico': mitico}
