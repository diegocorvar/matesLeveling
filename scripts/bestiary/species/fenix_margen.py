"""Fénix del Margen: ámbar, carmesí y oro solar; las plumas son llamas y nunca están quietas."""

from ..engine import polar, wave

NAME, RARITY, FLIES = 'Fénix del Margen', 'epic', {3}
PALETTE = {
    'k': '#8c1d2c', 'r': '#d63a34', 'o': '#fb7a26', 'a': '#ffae33', 'y': '#ffdc62', 'w': '#fff8d6',
    's': '#3f2a6b',
}


def flame(c, x, y, tip_x, tip_y, w, f=0, phase=0.0, ramp='kroay'):
    """Lengua de fuego: ancha abajo, punta que se mueve con el cuadro."""
    sway = wave(f, phase, 1.2)
    mx, my = (x + tip_x) / 2, (y + tip_y) / 2
    dx, dy = tip_x - x, tip_y - y
    size = max(1.0, (dx * dx + dy * dy) ** 0.5)
    nx, ny = -dy / size, dx / size
    c.tube(ramp, [(x, y, w), (mx + nx * sway, my + ny * sway, w * 0.8), (tip_x - nx * sway * 0.6, tip_y - ny * sway * 0.6, 0.4)], seam='r')


def bird_eye(c, x, y, f, big=False, flip=False):
    if f == 3:
        c.line('k', (x, y + 1), (x + 2, y + 1))
    else:
        c.stamp(x, y, 'ss.\nswss\nssss\n.ss.' if big else 'sss\nsws\nsss', flip)


def stage1(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # rabadilla en llamas
    flame(c, 31, 38, 39, 30, 2.4, f, 0.0)
    flame(c, 31, 40, 41, 37, 2.2, f, 0.3)
    for x in (20.5, 27):
        c.ellipse('ka', x, 42.6, 2, 1.2)
    c.ellipse('kroay', 24, 34 + b * 0.5, 9, 7.6)
    c.ellipse('kyw', 21, 36.5, 5, 4.4, seam=None, outline=False)
    c.poly('kroa', [(27, 32 + b), (34, 30 + b - s), (36, 35 - s), (32, 38), (28, 37)], smooth=True)
    with c.at(0, b):
        # copete
        flame(c, 21, 24, 17, 18.5, 1.6, f, 0.2)
        flame(c, 25, 24, 30, 19, 1.7, f, 0.7)
        flame(c, 23, 24, 23.5, 18, 2.2, f, 0.4)
        c.ellipse('kroay', 22, 28, 8.4, 6.6, seam='r')
        c.ellipse('kyw', 18, 29.5, 4.4, 3.6, seam=None, outline=False)
        c.stamp(15, 26 + (f == 3), 'ss' if f == 3 else 'ss\nws\nss')
        bird_eye(c, 21, 26, f)
        c.poly('ka', [(17.5, 28.6), (20, 28.6), (19, 31.6), (18, 31.6)], bevel=1)
        c.px('o', (24, 30), (25, 30))


def stage2(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # cola de tres plumas de fuego
    for x, y, w, p in ((45, 30, 2.6, 0.0), (45, 37, 2.8, 0.3), (40, 42, 2.4, 0.6)):
        flame(c, 30, 34, x, y, w, f, p)
    c.px('w', (42, 31), (42, 37), (38, 41))
    for x in (20.5, 27):
        c.tube('ka', [(x, 38, 1.2), (x - 0.5, 43, 0.9)], curve=False)
        c.px('a', (x - 2, 43), (x + 1, 43), (x - 1, 43))
    c.tube('kroay', [(19, 23 + b, 4.4), (22, 30, 6.6), (27, 35, 5)])
    c.ellipse('kyw', 18.5, 30, 3.4, 6, seam=None, outline=False)
    for y in (28, 31, 34):
        c.px('a', (17, y), (19, y + 1), (21, y))
    # ala plegada que se levanta
    for i, (x, y) in enumerate(((34, 9.5 - s), (40, 12.5 - s), (42, 18.5 - s), (39, 25 - s * 0.5))):
        flame(c, 25 + i * 0.4, 25 + i * 1.6 + b, x, y, 2.8, f, 0.15 * i)
    c.tube('koay', [(24, 25 + b, 2.6), (28, 20 + b - s, 2.4), (30.5, 15 + b - s, 1.2)], seam='r')
    with c.at(0, b):
        for x, y, p in ((13, 9, 0.1), (24, 9.5, 0.8), (18.5, 8.6, 0.4)):
            flame(c, 18 + (x - 18) * 0.35, 14, x, y, 2, f, p)
        c.ellipse('kroay', 17.5, 17, 6.8, 5.8, seam='r')
        c.poly('kyw', [(11, 17), (16, 18), (17, 22), (13, 22)], smooth=True, seam=None, outline=False)
        c.poly('kay', [(12, 16), (8.5, 16), (6.5, 18.5), (6.5, 22), (8.5, 20.4), (12.5, 20.5)], bevel=2)
        bird_eye(c, 15, 15, f)
        c.line('k', (14, 14), (17, 14))


def stage3(c, f):
    b, s = (0, 1, 1, 0)[f], wave(f)
    lift = (0, -2.5, -0.5, 2.5)[f]
    # cola larga: tres plumas con ojo de sol
    for dx, tx, ty, p in ((-2, 12, 40, 0.0), (2, 36, 40, 0.5), (0, 24, 42, 0.25)):
        flame(c, 23.5 + dx, 31, tx + s, ty, 2.7, f, p)
        ex, ey = (23.5 + dx) * 0.25 + (tx + s) * 0.75, 31 * 0.25 + ty * 0.75
        c.px('w', (ex, ey), (ex + 1, ey))
        c.px('s', (ex, ey + 1))
    # alas: abanico de llamas
    for side in (-1, 1):
        def at(x, y, side=side):
            return 23.5 + side * x, y
        tips = [(9, 34), (14, 33 + lift * 0.4), (18.5, 29.5 + lift * 0.7), (21.5, 24 + lift), (22, 17 + lift), (21, 10 + lift), (17.5, 4 + lift * 0.9)]
        for i, tip in enumerate(tips):
            t = i / (len(tips) - 1)
            flame(c, *at(5 + 7 * t, 25 - 10 * t + lift * t * 0.6), *at(*tip), 2.7, f, 0.13 * i)
        c.tube('koayw', [(*at(4, 24 + b), 3.2), (*at(9, 17 + lift * 0.4), 3), (*at(14, 11 + lift * 0.7), 1.8)], seam='o')
    c.ellipse('kroay', 23.5, 25.5 + b * 0.5, 6.4, 8.6)
    c.ellipse('kyw', 23.5, 26, 3.8, 6, seam=None, outline=False)
    for y in (23, 26, 29):
        c.px('a', (21, y), (23, y + 1), (24, y + 1), (26, y))
    for x in (21, 26):
        c.px('a', (x, 34), (x, 35), (x - 1, 36), (x + 1, 36), (x, 36))
        c.px('k', (x - 1, 34), (x + 1, 34), (x - 1, 35), (x + 1, 35), (x, 37))
    with c.at(0, b):
        # corona
        for a, n, p in ((145, 9.5, 0.1), (118, 11.5, 0.5), (62, 11.5, 0.9), (35, 9.5, 0.3), (90, 12.5, 0.7)):
            flame(c, *polar(23, 14, 3, a), *polar(23, 14, n, a), 1.8, f, p)
        c.ellipse('kroay', 23, 15, 6.6, 6, seam='r')
        c.poly('kyw', [(17, 14), (22, 16), (22, 20.5), (18, 20)], smooth=True, seam=None, outline=False)
        c.poly('kay', [(17, 14), (14, 14), (12, 16.5), (12, 20), (14, 18.6), (17.5, 18.5)], bevel=2)
        c.stamp(20, 12, 'kkkk\nswsk\nsss.') if f != 3 else c.line('k', (20, 14), (23, 14))
    c.px('y', (6, 38 - f * 2), (41, 40 - f * 3))
    c.px('w', (9, 44 - f * 3), (38, 34 - f))
