"""Mantícora de Álgebra: índigo y oro, melena oscura, alas de cuero y un aguijón que brilla."""

from ..engine import polar, wave

NAME, RARITY, FLIES = 'Mantícora de Álgebra', 'epic', False
PALETTE = {
    'k': '#3f3a94', 'd': '#5a55c8', 'm': '#8585f0', 'l': '#bcc1ff', 'n': '#6a2f78',
    'N': '#9a4a94', 'g': '#d98f2b', 'G': '#ffd564', 't': '#7dfbe0',
}


def sting(c, points, tip, f, r=1.6):
    """Cola de escorpión: segmentos y un aguijón encendido."""
    c.tube('kdml', points)
    for x, y, rr in points[1:]:
        c.line('k', (x - rr * 0.6, y - rr * 0.6), (x + rr * 0.6, y + rr * 0.6)) if rr > 1.5 else None
    x, y, _ = points[-1]
    c.ellipse('kgG', x, y, r + 0.8, r + 0.6)
    c.tube('kt', [(x, y, r * 0.6), (*tip, 0.4)], curve=False)
    c.px('t', tip)
    if f in (1, 2):
        c.px('t', (tip[0] - 1, tip[1] + 2), (tip[0] + 2, tip[1] - 1))


def wing(c, wrist, root, tips, hip):
    """Ala de cuero: membrana entre dedos dorados."""
    shape = [root, wrist, tips[0]]
    for a, b in zip(tips, tips[1:] + [hip]):
        mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
        shape += [(mx + (wrist[0] - mx) * 0.3, my + (wrist[1] - my) * 0.3), b]
    skin = c.poly('kdm', shape, bevel=3)
    for tip in tips[1:]:
        c.line('k', wrist, tip, within=skin)
    c.tube('kgG', [(*root, 1.1), (*wrist, 1), (*tips[0], 0.4)], curve=False)


def mane(c, x, y, radius, spikes, f, start=0, stop=360):
    """Melena de mechones; los de arriba se mueven con el cuadro."""
    pts = []
    for i in range(spikes):
        a = start + (stop - start) * i / spikes
        step = (stop - start) / spikes
        pts += [polar(x, y, radius + 0.7 * wave(f, i * 0.31), a), polar(x, y, radius * 0.76, a + step / 2)]
    c.poly('knN', pts, bevel=3)


def lion(c, x, y, f, size=1.0, roar=False):
    """Cara de león de tres cuartos hacia la izquierda."""
    def at(dx, dy):
        return x + dx * size, y + dy * size
    face = c.poly('kdml', [at(-6, -2), at(-3, -6), at(3, -6), at(6.5, -2), at(6, 3), at(2, 6.5), at(-4, 6.5), at(-7, 3)], smooth=True)
    c.poly('kml', [at(-8, 1.5), at(-1, 0), at(3, 3), at(2, 7), at(-6, 7)], smooth=True, within=face)
    ex, ey = round(at(1, 0)[0]), round(at(0, -2.2)[1])
    lx = round(at(-6, 0)[0])
    if f == 3:
        c.line('k', (lx, ey + 1), (lx + 1, ey + 1))
        c.line('k', (ex, ey + 1), (ex + 3, ey + 1))
    else:
        c.stamp(lx, ey, 'k.\nGk\nkk' if size > 1 else 'kk\nGk\nkk')
        c.stamp(ex, ey, '...k\nkkGk\n.kkk' if size > 1 else 'kkk\nkGk\nkkk')
    nx, ny = round(at(-4, 0)[0]), round(at(0, 1.4)[1])
    c.px('n', (nx, ny), (nx + 1, ny), (nx + 2, ny), (nx + 1, ny + 1))
    if roar:
        c.stamp(nx - 2, ny + 2, 'knnnnnk\nkGnnnGk\n.knnnk.\n.kGnGk.\n..kkk..')
    else:
        c.px('k', (nx + 1, ny + 2), (nx, ny + 3), (nx - 1, ny + 3), (nx + 2, ny + 3), (nx + 3, ny + 3))


def stage1(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    sting(c, [(30, 40, 2), (37, 40, 1.9), (40, 35, 1.7), (38, 30 + s, 1.4)], (35, 27.5 + s), f, 1.2)
    c.ellipse('kdml', 25.5, 38, 7, 5.4)
    # muñones de ala
    c.poly('kdm', [(28, 33 + b), (31, 27 + b - s), (35, 28 + b - s), (34, 32 + b), (31, 35)], bevel=2)
    c.line('G', (28, 32 + b), (31, 27 + b - s))
    for x in (20, 27):
        c.ellipse('kdml', x, 41.8, 2.8, 2)
        c.px('G', (x - 1, 43), (x + 1, 43))
    with c.at(0, b):
        mane(c, 20.5, 28, 10.6, 11, f)
        for x in (14, 27):
            c.ellipse('kdml', x, 21.5, 2.4, 2.2)
            c.px('N', (x, 22))
        c.ellipse('kdml', 20, 28.5, 7.6, 6.4)
        c.ellipse('kml', 19, 32, 4, 2.6, seam=None, outline=False)
        for x in (15, 22):
            if f == 3:
                c.line('k', (x, 28), (x + 2, 28))
            else:
                c.stamp(x, 26, 'kkk\nkGk\nkkk\nkkk')
        c.px('n', (18, 30), (19, 30), (20, 30), (19, 31))
        c.px('k', (18, 32), (17, 32), (20, 32), (21, 32))
        c.px('G', (19, 23), (19, 24), (18, 24), (20, 24))


def stage2(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    sting(c, [(35, 32, 2.6), (41.5, 31, 2.2), (44, 24, 2), (42.5, 17 + s, 1.7)], (39.5, 11.5 + s), f, 1.4)
    c.tube('kdm', [(23, 32, 2.6), (24, 37, 1.9), (23.5, 42, 1.9)])
    c.tube('kdm', [(33, 32, 3), (37, 37, 1.9), (36.5, 42, 1.9)])
    c.tube('kdml', [(19, 29 + b * 0.5, 5.4), (26, 30, 5.2), (33, 31, 5.4)])
    c.tube('kdml', [(18, 32, 3.4), (17, 37, 2.2), (16, 42, 2.2)], seam='d')
    c.tube('kdml', [(33, 34, 3.6), (32, 38, 2.1), (31, 42, 2.1)], seam='d')
    for x in (15, 30):
        c.ellipse('kdml', x, 42.4, 3.2, 1.6)
        c.px('G', (x - 2, 43), (x, 43), (x + 2, 43))
    for x in (22.5, 35.5):
        c.px('G', (x - 1, 43), (x + 1, 43))
    # ala cercana
    wing(c, (28, 12 + b - s), (23, 27 + b), [(36, 10 - s), (38, 18 - s), (36, 26)], (30, 31))
    with c.at(0, b):
        mane(c, 15, 20, 11.6, 13, f)
        for x in (9, 21):
            c.ellipse('kdml', x, 13, 2.6, 2.4)
            c.px('N', (x, 13))
        lion(c, 14, 20.5, f)
        for x, tx in ((11.5, 9.5), (17.5, 19)):
            c.tube('kgG', [(x, 13.5, 1.2), (tx, 9, 0.4)], curve=False)


def stage3(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f, amount=1.2)
    # cola en arco detrás de las ancas
    sting(c, [(37, 34, 3), (43, 32, 2.4), (45, 24, 2.2), (44, 15 + s, 1.9)], (41, 7 + s), f, 1.6)
    c.tube('kdm', [(23, 33, 3.4), (25, 38, 2.4), (25, 42, 2.4)])
    c.tube('kdm', [(35, 33, 3.6), (39.5, 38, 2.4), (39.5, 42, 2.4)])
    c.tube('kdml', [(18, 28 + b * 0.5, 7), (26, 30, 6.6), (34, 31, 6.6)])
    c.tube('kdml', [(17, 32, 4.6), (16, 37, 3), (15, 42, 3)], seam='d')
    c.tube('kdml', [(35, 34, 4.8), (33.5, 38, 2.7), (32.5, 42, 2.7)], seam='d')
    for x in (13.5, 31):
        c.ellipse('kdml', x, 42.4, 4.2, 1.8)
        c.px('G', (x - 3, 43), (x - 1, 43), (x + 1, 43))
    for x in (24, 39):
        c.px('G', (x - 1, 43), (x + 1, 43))
    # brazaletes
    for x, y in ((15.5, 38), (33.5, 38)):
        c.tube('kgG', [(x - 2.6, y, 0.9), (x + 2.6, y, 0.9)], seam='k')
    # ala cercana, enorme
    wing(c, (28.5, 4 + b - s), (23, 26 + b), [(37, 2.5 - s), (40.5, 10 - s), (40, 19 - s), (37, 27)], (30, 32))
    with c.at(0, b):
        mane(c, 14, 19, 13.4, 15, f)
        for x in (7, 21.5):
            c.ellipse('kdml', x, 10, 2.6, 2.6)
            c.px('N', (x, 10), (x, 11))
        lion(c, 13, 18, f, 1.15, True)
        # cuernos de oro
        c.tube('kgG', [(9, 9, 1.8), (6, 5, 1.4), (7.5, 1.5, 0.5)])
        c.tube('kgG', [(17.5, 9, 1.8), (20.5, 5, 1.4), (18.5, 1.5, 0.5)])
        c.px('t', (13, 10), (12, 11), (13, 11), (14, 11), (13, 12))
