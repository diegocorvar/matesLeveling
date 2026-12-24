"""Quimera del Grimorio: león violeta, cuernos de cabra y cola de serpiente; adulta, sus alas son páginas."""

from ..parts import blade, eye, horn, leg, twinkle, wave

NAME, RARITY, FLIES = 'Quimera del Grimorio', 'mythic', False
PALETTE = {
    'k': '#1f1038', 'd': '#6a3cb0', 'm': '#a672ea', 'l': '#e0c0ff',
    'G': '#ffcf5e', 't': '#1ba7ac', 'T': '#8dfff0', 'p': '#fff1d2',
}


def lion(c, x, y, k, f, cub=False):
    """León de frente: melena clara en puntas y cuernos de carnero enroscados."""
    def at(dx, dy):
        return x + dx * k, y + dy * k
    tufts = ((9, -8), (14, -3), (14.5, 4), (11, 10), (5, 14)) if not cub else ((11, -2), (11.5, 4), (8, 9))
    for side in (-1, 1):
        for i, (dx, dy) in enumerate(tufts):
            blade(c, 'kml' if not cub else 'kl', at(side * dx * 0.3, dy * 0.3), at(side * dx, dy + wave(f, i * 0.1) * 0.6), 3.4 * k)
    c.poly('kdm', [at(-9, -1), at(-6.5, -7), at(0, -8.4), at(6.5, -7), at(9, -1), at(7, 5), at(3, 8.4), at(-3, 8.4), at(-7, 5)], smooth=True, bevel=4)
    c.poly('kp', [at(-4, 3.4), at(0, 1.8), at(4, 3.4), at(3.4, 7.6), at(0, 8.8), at(-3.4, 7.6)], smooth=True, seam='d', outline=False)
    c.stamp(round(x) - 2, round(at(0, 1)[1]), 'kkkkk\n.kkk.')
    c.line('k', at(-3, 6), at(-1, 6.6), at(0, 4.4), at(1, 6.6), at(3, 6))
    for side in (-1, 1):
        if cub:
            eye(c, round(x + side * 4.6 * k - 2.5), at(0, -3.6)[1], f, '.kkk.\nkppkk\nkpkkk\nkkkTk\n.kkk.')
            horn(c, 'kG', (*at(side * 4, -7), 2.1 * k), (*at(side * 7, -11), 1.7 * k), (*at(side * 11, -9), 0.8), rings=1)
        else:
            left = at(-7.6, 0)[0] if side < 0 else at(7.6, 0)[0] - 5
            eye(c, left, at(0, -3.8)[1], f, 'kk...\nkkkk.\nkTTpk\n.kkkk', '.....\nkk...\n.kkkk\n.....', flip=side > 0)
            horn(c, 'kG', (*at(side * 4, -7), 2.3 * k), (*at(side * 9, -13), 2.2 * k), (*at(side * 15, -10), 1.9 * k), (*at(side * 14, -4.6), 0.8), rings=3)
    c.stamp(round(x) - 1, round(at(0, -7)[1]), '.G.\nGGG\n.G.')


def snake(c, points, f, k=1.0, side=1):
    """Cola de serpiente con su propia cabeza mirando hacia fuera."""
    c.tube('ktT', points)
    x, y, _ = points[-1]
    def at(dx, dy):
        return x + side * dx * k, y + dy * k
    if f in (1, 2):
        c.line('G', at(6, 2.4), at(8.6, 3))
    c.poly('ktT', [at(-3.6, -1), at(-1, -4), at(4, -2.6), at(7, 0.6), at(6, 3), at(0, 4), at(-3.4, 3)], smooth=True, bevel=3)
    c.line('k', at(6, 2), at(1, 1.8))
    ex = at(0.4, 0)[0] if side > 0 else at(0.4, 0)[0] - 2
    c.stamp(round(ex), round(at(0, -2.2)[1]), 'kkk' if f == 3 else 'kGk\nkkk', side < 0)


def page_wing(c, root, wrist, tips, w, ramp='klp', ink=True):
    """Ala de páginas: hojas anchas con renglones, separadas entre sí."""
    last = len(tips) - 1
    (x, y), (wx, wy) = root, wrist
    for i, (tx, ty) in enumerate(tips):
        t = 1 - i / last * 0.8
        sx, sy = x + (wx - x) * t, y + (wy - y) * t
        dx, dy = tx - sx, ty - sy
        size = (dx * dx + dy * dy) ** 0.5
        nx, ny = -dy / size * w, dx / size * w
        # página: rectángulo con la esquina doblada
        mask = c.poly(ramp, [(sx + nx * 0.4, sy + ny * 0.4), (tx - dx * 0.12 + nx, ty - dy * 0.12 + ny), (tx, ty), (tx - nx, ty - ny), (sx - nx * 0.4, sy - ny * 0.4)], bevel=2)
        if ink:
            for j in (0.62, 0.8):
                c.line('m', (sx + dx * j + nx * 0.5, sy + dy * j + ny * 0.5), (sx + dx * j - nx * 0.6, sy + dy * j - ny * 0.6), within=mask)
    c.tube('kG', [(x, y, w * 0.6), ((x + wx) / 2, (y + wy) / 2, w * 0.5), (wx, wy, w * 0.36)])


def goat(c, x, y, k, f):
    """Cabeza de cabra hacia la derecha, con cuernos hacia atrás y barba."""
    def at(dx, dy):
        return x + dx * k, y + dy * k
    for dx in (0, 3):
        horn(c, 'kG', (*at(dx, -4), 1.8 * k), (*at(dx - 2, -10), 1.6 * k), (*at(dx - 7, -13), 0.7), rings=1)
    c.poly('kl', [at(4, 5), at(7, 5), at(6, 11 + wave(f) * 0.6), at(4, 8)], bevel=2)
    c.poly('kdl', [at(-4, 0), at(-9, 1.6), at(-4, 3)], bevel=2)
    c.poly('kml', [at(-4, -3), at(1, -5), at(5, -3), at(11, 2), at(11, 5), at(7, 6.4), at(1, 5), at(-3, 4)], smooth=True, bevel=4)
    c.stamp(round(at(9, 0)[0]), round(at(0, 2.6)[1]), 'k')
    c.line('k', at(10, 4.6), at(7, 4.4))
    eye(c, at(1, 0)[0], at(0, -2.4)[1], f, 'kkk\nkGk\nkkk')


def book(c, y, x1=8, x2=56, h=8):
    """Grimorio cerrado: tapa, canto de hojas y cantoneras de oro."""
    c.poly('kdm', [(x1, y), (x2, y), (x2, y + 3), (x1, y + 3)], bevel=2)
    c.poly('kp', [(x1 + 3, y + 3), (x2 - 1, y + 3), (x2 - 1, y + h - 2), (x1 + 3, y + h - 2)])
    c.line('l', (x1 + 5, y + 5), (x2 - 3, y + 5))
    c.poly('kd', [(x1, y + h - 2), (x2, y + h - 2), (x2, y + h), (x1, y + h)], bevel=1)
    c.poly('kdm', [(x1 - 1, y), (x1 + 3, y), (x1 + 3, y + h), (x1 - 1, y + h)], smooth=False, bevel=2)
    for x in (x1 + 7, x2 - 4):
        c.poly('kG', [(x - 2, y - 0.5), (x + 2, y - 0.5), (x + 2, y + 3), (x - 2, y + 3)])


def stage1(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # cachorro que asoma de un libro abierto
    snake(c, [(38, 52, 2.4), (45, 50, 2.2), (49, 45 + s * 0.5, 2), (50, 40 + s, 1.8)], f, 0.8)
    with c.at(0, b):
        c.ellipse('kdm', 31, 50, 9, 8)
        c.ellipse('kl', 31, 51, 4.6, 6, seam='d')
        lion(c, 31, 40.4, 1.06, f, True)
    for side in (-1, 1):
        def at(x, y, side=side):
            return 31 + side * x, y
        c.poly('kd', [at(0, 56), at(22, 52), at(23, 58), at(0, 60)], bevel=2)
        page = c.poly('klp', [at(0, 53), at(6, 50.5), at(14, 50), at(21, 49), at(21, 56), at(12, 56), at(5, 57), at(0, 59)], bevel=2)
        for y in (52, 54):
            c.line('m', at(9, y), at(18, y - 0.6), within=page)
        c.ellipse('kdm', *at(6, 51.4), 3.2, 2.5)
        c.stamp(round(at(6, 0)[0]) - 1, 52, 'k.k')


def stage2(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    book(c, 53)
    snake(c, [(44, 40, 2.8), (52, 41, 2.6), (56, 35 + s * 0.4, 2.4), (52, 29 + s * 0.7, 2.2), (54, 22 + s, 2)], f, 0.9)
    leg(c, 'kd', (31, 41 + b, 3), (33, 46, 2.2), (31, 51, 1.9), foot=False)
    leg(c, 'kd', (41, 41 + b, 3), (39, 46, 2.2), (41, 51, 1.9), foot=False)
    with c.at(0, b):
        page_wing(c, (32, 36), (36, 26 + s), ((36, 14.6 + s), (43, 17 + s), (47, 24 + s), (46, 31 + s)), 2.7)
        c.poly('kdm', [(19, 33), (29, 33), (40, 35), (47, 36), (47, 41), (42, 44), (33, 42), (27, 45), (20, 43)], smooth=True, bevel=5)
    for x, shift in ((43, 2), (25, -1)):
        c.tube('kdm', [(x, 41 + b, 4), (x + shift, 46, 2.6), (x - 1, 51, 2.2)], curve=False)
        c.poly('kml', [(x - 5, 50), (x + 1, 49), (x + 2, 53), (x - 6, 53)], smooth=True, bevel=2)
        c.line('k', (x - 3, 51), (x - 3, 52))
    with c.at(0, b):
        lion(c, 20, 29, 0.88, f)


def stage3(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    snake(c, [(48, 43, 3.2), (55, 47, 2.9), (59.4, 43 + s * 0.4, 2.6), (56.6, 37 + s * 0.7, 2.4), (55, 31 + s, 2.2)], f, 0.84)
    leg(c, 'kd', (31, 42 + b, 3.4), (34, 49, 2.3), (32, 58, 2), w=4.4, h=3.6, toes=0)
    leg(c, 'kd', (45, 42 + b, 3.4), (42, 49, 2.3), (45, 58, 2), w=4.4, h=3.6, toes=0)
    with c.at(0, b):
        # páginas en abanico: el ala lejana en sombra y la cercana escrita
        page_wing(c, (30, 33), (27, 17 - s), ((21, 4.6 - s), (28, 3.4 - s), (34, 6 - s)), 3, 'kl', False)
        page_wing(c, (34, 34), (39, 18 + s), ((41, 3.4 + s), (49, 4.4 + s), (55.5, 9.6 + s), (59, 17 + s)), 3.4)
        c.poly('kdm', [(17, 33), (29, 32), (42, 35), (52, 36), (53, 43), (47, 48), (35, 45), (27, 49), (17, 45)], smooth=True, bevel=6)
        # la cabeza de cabra nace del lomo
        c.tube('kml', [(37.5, 38, 4.4), (38, 31, 3.4)])
        goat(c, 38.6, 27.4, 0.9, f)
    leg(c, 'kdm', (48, 42 + b, 5), (52, 50, 3), (49, 57.4, 2.5), w=5.2, h=4.4, toes=3, claw='G')
    leg(c, 'kdm', (23, 42 + b, 4.8), (21, 50, 3), (19, 57.4, 2.5), w=5.2, h=4.4, toes=3, claw='G')
    with c.at(0, b):
        lion(c, 18.5, 25, 0.98, f)
    twinkle(c, 6, 6 + s, 'T', 'p')
