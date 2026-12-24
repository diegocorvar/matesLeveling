"""Hipogrifo Rúnico: castaño y marfil, con alas de acero azulado grabadas de runas."""

from ..parts import blade, eye, leg, twinkle, wave

NAME, RARITY, FLIES = 'Hipogrifo Rúnico', 'epic', False
PALETTE = {
    'k': '#2b1420', 'd': '#9c4f33', 'm': '#cf7f4c', 'f': '#cdb08e', 'i': '#fbf0d8',
    's': '#8fa6d0', 'S': '#e6effd', 'y': '#ffb733',
}


def head(c, x, y, k, f, cub=False):
    """Cabeza de águila hacia la izquierda: penacho, ceja y pico ganchudo."""
    def at(dx, dy):
        return x + dx * k, y + dy * k
    for dx, dy, p in ((12, -8, 0.0), (14, -2, 0.15), (13, 4, 0.3)) if not cub else ((9, -10, 0.0), (12, -5, 0.2)):
        blade(c, 'kfi', at(1, -2 + dy * 0.3), at(dx, dy + wave(f, p)), 2.8 * k)
    # pico: la mitad de arriba cae en gancho
    c.poly('kd', [at(-5, 3), at(-10, 3.4), at(-9, 6), at(-5, 7)], bevel=2)
    c.poly('ky', [at(-4, -3), at(-9, -3), at(-13, 0), at(-14, 5), at(-12.4, 7.4), at(-11, 4), at(-5, 4)], smooth=False)
    c.line('k', at(-8, 0), at(-7, 0))
    c.poly('kfi', [at(-7, -3), at(-3, -7.5), at(3, -7.5), at(8, -3), at(8, 4), at(3, 8), at(-3, 7.6), at(-6.4, 3)], smooth=True, bevel=5)
    c.line('k', at(4, 2), at(6, 4), at(5, 7))
    if cub:
        eye(c, at(-4, 0)[0], at(0, -3.4)[1], f, '.kkk.\nkiikk\nkikkk\nkkkyk\n.kkk.')
    else:
        eye(c, at(-5, 0)[0], at(0, -4)[1], f, 'kkk...\nkkkkk.\nkyikkk\n.kkkk.', '......\nkkk...\n..kkkk\n......')


def talon(c, *points):
    """Pata de águila: muslo de plumas, tarso dorado y tres dedos."""
    c.tube('kfi', points[:2], curve=False)
    x, y = points[-1][:2]
    c.tube('ky', [(*points[1][:2], 1.2), (x, y - 2, 1.1)], curve=False)
    for dx in (-4, 0, 3):
        c.tube('ky', [(x, y - 2, 1), (x + dx, y - 1, 0.9)], curve=False)
        c.stamp(round(x + dx - 0.5), round(y) - 1, 'k')


def hoof(c, ramp, *points):
    """Pata de caballo con su casco."""
    leg(c, ramp, *points, foot=False)
    x, y, r = points[-1]
    c.poly('kfi', [(x - r - 0.4, y - 3), (x + r + 0.4, y - 3), (x + r + 0.4, y - 0.6), (x - r - 0.4, y - 0.6)], bevel=2)
    c.poly('kd', [(x - r - 0.2, y), (x + r, y), (x + r + 1.2, y + 3), (x - r - 1.4, y + 3)], bevel=2)


def wing(c, ramp, root, wrist, tips, w, runes=(), f=0):
    """Remeras separadas, coberteras de acero y runas de oro que se encienden."""
    last = len(tips) - 1
    for i, tip in enumerate(tips):
        t = 1 - i / last * 0.8
        blade(c, ramp, (root[0] + (wrist[0] - root[0]) * t, root[1] + (wrist[1] - root[1]) * t), tip, w, belly=0.6)
    if not runes:
        return
    (x, y), (wx, wy) = root, wrist
    for i, tip in enumerate(tips[:-1]):
        t = 0.9 - i / last * 0.7
        bx, by = x + (wx - x) * t, y + (wy - y) * t
        blade(c, 'kdm', (bx, by), (bx + (tip[0] - bx) * 0.5, by + (tip[1] - by) * 0.5), w * 0.9, belly=0.6)
    blade(c, 'kdm', (x, y), (wx, wy), w * 0.95, belly=0.3)
    for i, (rx, ry) in enumerate(runes):
        c.stamp(rx, ry, ('y.y\n.y.', 'yy\ny.', '.y.\nyyy')[i % 3] if (i + f) % 4 else ('i.i\n.i.', 'ii\ni.', '.i.\niii')[i % 3])


def tail(c, root, tips, f):
    for i, tip in enumerate(tips):
        blade(c, 'kdm', root, (tip[0], tip[1] + wave(f, i * 0.15)), 2.7)


def stage1(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    tail(c, (43, 53), ((54, 46), (55, 52), (52, 57)), f)
    c.ellipse('kdm', 36, 53, 9.5, 7.5)
    leg(c, 'kdm', (41, 55, 3.4), (38, 58, 2.2), foot=False)
    c.poly('kd', [(33, 57), (38, 57), (38, 60), (32, 60)], bevel=2)
    talon(c, (30, 51, 2.6), (30, 54, 2), (30, 60))
    talon(c, (23, 51, 2.6), (22, 54, 2), (22, 60))
    with c.at(0, b):
        c.poly('kfi', [(21, 43), (32, 43), (34, 50), (29, 56), (23, 55), (20, 49)], smooth=True, bevel=4)
        # alita corta
        for tip in ((49, 40), (48, 45), (44, 49)):
            blade(c, 'ksS', (35, 47), (tip[0], tip[1] + s), 2.8)
        c.ellipse('kfi', 36, 47, 3.4, 3)
        head(c, 27, 37.4, 1.1, f, True)


def stage2(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    tail(c, (50, 40), ((59, 36), (60, 45), (57, 53), (52, 56)), f)
    hoof(c, 'kd', (45, 42 + b, 3.6), (42, 49, 2.1), (44, 57, 1.7))
    talon(c, (28, 43 + b, 3.4), (30, 50, 2), (31, 60))
    with c.at(0, b):
        c.poly('kdm', [(23, 36), (34, 35), (46, 35), (52, 40), (50, 47), (42, 46), (34, 47), (26, 49), (22, 45)], smooth=True, bevel=6)
    hoof(c, 'kdm', (48, 43 + b, 4.8), (52, 50, 2.6), (50, 57, 1.9))
    with c.at(0, b):
        c.tube('kfi', [(18, 26, 4.6), (21, 33, 5.4), (24, 41, 6.4)])
        for tip in ((17, 47), (23, 50), (29, 48)):
            blade(c, 'kfi', (22, 38), tip, 3)
    talon(c, (22, 46 + b, 3.6), (20, 51, 2.2), (19, 60))
    with c.at(0, b):
        # ala entreabierta hacia atrás
        wing(c, 'ksS', (30, 39), (35, 25 + s), ((44, 14 + s), (52, 17 + s), (57, 23 + s), (57, 30 + s), (52, 37 + s)), 3.2, ((38, 24), (42, 27), (41, 32)), f)
        head(c, 18, 23, 0.98, f)


def stage3(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # encabritado: apoya las patas traseras y abre las dos alas
    tail(c, (44, 46), ((55, 41), (58, 48), (57, 55), (51, 58)), f)
    with c.at(0, b):
        wing(c, 'ks', (30, 30), (36, 15 + s), ((29, 2.6 + s), (36, 3 + s), (43, 6 + s), (47, 13 + s)), 3)
    hoof(c, 'kd', (38, 47 + b, 3.8), (33, 51, 2.2), (35, 57, 1.8))
    with c.at(0, b):
        c.poly('kdm', [(25, 31), (33, 29), (41, 36), (47, 43), (46, 50), (39, 52), (33, 47), (26, 42)], smooth=True, bevel=6)
    hoof(c, 'kdm', (43, 48 + b, 5), (49, 52, 2.7), (46, 57, 2))
    with c.at(0, b):
        # garras al aire
        for x, y, tx, ty in ((26, 41, 15, 47), (23, 36, 10, 38)):
            c.tube('kfi', [(x, y, 3.4), ((x + tx) / 2, (y + ty) / 2 - 1.6, 2.6)], curve=False)
            c.tube('ky', [((x + tx) / 2, (y + ty) / 2 - 1.6, 1.2), (tx, ty + s * 0.6, 1.1)], curve=False)
            for dx, dy in ((-3.4, -1), (-3, 2), (0, 3.4)):
                c.tube('ky', [(tx, ty + s * 0.6, 0.9), (tx + dx, ty + dy + s * 0.6, 0.7)], curve=False)
        c.tube('kfi', [(20, 20, 4.8), (24, 27, 5.8), (27, 35, 6.8)])
        for tip in ((22, 42), (28, 45), (34, 42)):
            blade(c, 'kfi', (26, 33), tip, 3.2)
        wing(c, 'ksS', (33, 34), (43, 18 + s), ((48, 3.4 + s), (55, 8 + s), (60, 16 + s), (60, 25 + s), (55, 33 + s), (47, 38 + s)), 3.7, ((44, 16), (48, 21), (47, 27)), f)
        head(c, 19, 16, 1.04, f)
        # frontal con runa
        c.poly('ky', [(16, 7), (20, 4), (24, 7), (20, 10)], bevel=2)
        c.stamp(19, 6, 'ii\ni.')
    twinkle(c, 6, 26 - s, 'y', 'i')
