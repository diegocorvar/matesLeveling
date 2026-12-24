"""Dragón del Infinito: azul cosmos con crestas de oro; adulto, su cuerpo se cruza en un ∞."""

from ..parts import blade, eye, horn, leg, serpent, twinkle, wave

NAME, RARITY, FLIES = 'Dragón del Infinito', 'mythic', False
PALETTE = {
    'k': '#0f1b40', 'd': '#2560cc', 'm': '#45a0f5', 'l': '#9be6ff', 'w': '#f2feff',
    'g': '#cf8a24', 'G': '#ffdc6e', 'r': '#f0607c',
}


def dragon_head(c, x, y, f, k=1.0, roar=True):
    """Cabeza hacia la izquierda: melena, cuernos, ceja, hocico largo y mandíbula con dientes."""
    def at(dx, dy):
        return x + dx * k, y + dy * k
    for dx, dy, p in ((15, -5, 0.0), (17, 2, 0.2), (14, 9, 0.4)):
        blade(c, 'kgG', at(3, dy * 0.4), at(dx, dy + wave(f, p)), 2.6 * k)
    horn(c, 'kg', (*at(-1, -6), 1.8 * k), (*at(2, -11), 1.6 * k), (*at(8, -14.5), 0.6))
    # mandíbula y boca
    if roar:
        c.poly('kdm', [at(1, 4), at(-7, 7), at(-12, 7.5), at(-13, 10), at(-7, 12), at(2, 10)], smooth=True, bevel=3)
        c.poly('kr', [at(-1, 4), at(-11, 4), at(-10, 7), at(-2, 7)])
    else:
        c.poly('kdm', [at(1, 4), at(-7, 5), at(-12, 5), at(-11, 7.5), at(-5, 9), at(2, 9)], smooth=True, bevel=3)
    # cráneo y mejilla
    c.poly('kdml', [at(-4, -6), at(2, -7), at(8, -3), at(8, 4), at(3, 9), at(-2, 7)], smooth=True, bevel=5)
    c.line('k', at(3, 1), at(4, 4), at(2, 7))
    # hocico
    c.poly('kdml', [at(0, -4), at(-7, -4), at(-13, -3.5), at(-16, -0.5), at(-15, 3), at(-9, 4.5), at(-2, 5)], smooth=True, bevel=4)
    c.stamp(at(-14, 0)[0], at(0, -1)[1], 'kk')
    c.line('w', at(-11, -3), at(-6, -3))
    if roar:
        for dx in (-13, -9, -5):
            c.stamp(at(dx, 0)[0], at(0, 5)[1], 'w\nw')
    # ceja y ojo
    eye(c, at(-3, 0)[0], at(0, -4)[1], f, 'kkkkk\nkGGwk\nkkGGk\n..kkk', '.....\nkkkkk\n..kkk')
    horn(c, 'kgG', (*at(3, -5), 2.2 * k), (*at(8, -9.5), 1.9 * k), (*at(15, -11), 0.6), rings=2)
    # bigote
    c.tube('kG', [(*at(-13, 3), 0.6), (*at(-16, 7 + wave(f)), 0.6), (*at(-14, 12 + wave(f)), 0.6)])


def arm(c, *points):
    """Brazo con tres garras de oro."""
    x, y, _ = points[-1]
    dx, dy = (1 if x > points[0][0] else -1), -1
    for ox, oy in ((-2, -2.6), (0.4, -3.4), (2.8, -2.4)):
        c.tube('kG', [(x, y, 0.8), (x + ox, y + oy, 0.5)], curve=False)
    c.tube('kdml', points)
    return dx, dy


def stage1(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # la cola ya hace medio ∞
    serpent(c, 'kdml', None, [(35, 54, 5), (45, 56, 3.8), (53, 52, 3.2), (53, 44 + s, 2.8), (46, 42 + s, 2.3), (43, 47 + s, 1.6)], side=1)
    c.ellipse('kdml', 32, 50, 8.5, 8.5)
    belly = c.poly('klw', [(24, 45), (32, 44), (33, 52), (31, 58), (25, 58), (23, 52)], smooth=True, seam='d', outline=False)
    for y in (49, 53):
        c.line('d', (22, y), (34, y), within=belly)
    leg(c, 'kdml', (38, 52, 4.5), (38, 57, 3.4), w=5, claw='G')
    leg(c, 'kdml', (25, 55, 3), (25, 57, 2.6), w=4.5, claw='G')
    with c.at(0, b):
        c.tube('kdm', [(26, 45, 2.2), (21, 48, 2), (19, 46 + s, 1.6)])
        for dy, tx, ty in ((-3, 49, 31), (2, 50, 38), (6, 46, 44)):
            blade(c, 'kgG', (37, 38 + dy * 0.6), (tx, ty + s * 0.5), 2.6)
        horn(c, 'kgG', (26, 31, 1.9), (24, 26, 0.7))
        c.ellipse('kdml', 30, 37.5, 11, 9)
        c.poly('kdml', [(25, 37), (17, 37), (14, 40), (15, 44), (21, 45.5), (28, 45)], smooth=True, bevel=4)
        c.stamp(16, 39, 'kk')
        c.line('k', (17, 43), (21, 44), (25, 43))
        horn(c, 'kgG', (35, 31, 2.1), (40, 26, 0.7))
        eye(c, 22, 32, f, '.kk.\nkwwk\nkwkk\nkkkk\n.kk.')
        eye(c, 31, 32, f, '.kkk.\nkwwkk\nkwkkk\nkkkGk\n.kkk.')
        c.stamp(36, 39, 'rr')


def stage2(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # cuello en S y la cola enroscada: todavía no cierra el ∞
    arm(c, (38, 36, 2.4), (44, 36, 2.1), (47, 31 - s, 1.8))
    serpent(c, 'kdml', 'klw', [(28, 28 + b, 4.6), (35, 32 + b, 5.2), (35, 39, 5.6), (26, 45, 5.6), (17, 51, 5.2), (22, 55.6, 4.6), (34, 55.6, 4.2),
                               (46, 54, 3.8), (55, 48 + s * 0.5, 3.2), (52, 42 + s, 2.6), (46, 43 + s, 1.6)], side=1, ticks=5)
    arm(c, (31, 37, 2.4), (23, 39, 2.1), (19, 36 + s, 1.8))
    with c.at(0, b):
        dragon_head(c, 25, 27, f, 0.92, False)


def stage3(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    arm(c, (40, 30 + b, 2.8), (48, 31 + b, 2.4), (52, 25 + b - s, 2))
    # el cuello baja, da la vuelta a la izquierda, se cruza y cierra a la derecha
    serpent(c, 'kdml', 'klw',
            [(24, 19 + b, 4.8), (33, 20 + b, 5.2), (38.5, 27 + b * 0.5, 5.3), (37, 35, 5.2), (30, 43, 5), (21, 52, 4.9), (12, 54.6, 4.6), (6.5, 47, 4.3),
             (12, 39, 4.1), (21, 39.5, 4.1), (31, 46.5, 4.1), (40, 53.5, 4), (50, 55, 3.8), (57, 47, 3.4), (52, 38.5 + s * 0.5, 3), (43, 40, 2.4)],
            over=((0.1, 0.37),), side=1, ticks=5)
    # crestas por fuera de los dos lazos
    for root, tip in (((11, 36), (8, 31)), ((17, 36), (17, 31)), ((51, 36), (53, 31)), ((57, 41), (61.5, 37))):
        blade(c, 'kgG', root, tip, 2.4)
    with c.at(0, b):
        dragon_head(c, 23, 16.5, f, 1.0)
    twinkle(c, 55, 13 + s, 'G', 'w')
    twinkle(c, 47, 6 - s, 'G', 'w')
