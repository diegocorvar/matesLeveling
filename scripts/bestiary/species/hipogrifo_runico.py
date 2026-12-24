"""Hipogrifo Rúnico: plumas de marfil, ancas castañas y cuerno de plata; las alas crecen con él."""

from ..engine import wave

NAME, RARITY, FLIES = 'Hipogrifo Rúnico', 'epic', False
PALETTE = {
    'k': '#6b3030', 'd': '#a25538', 'm': '#cf7f4d', 'f': '#d3b592', 'i': '#f8ecd2', 'h': '#fffef8',
    's': '#93a9cf', 'S': '#e3eefc', 'y': '#ffb733',
}


def horn(c, x, y, tip_x, tip_y, r=1.5):
    c.tube('ksS', [(x, y, r), (tip_x, tip_y, 0.4)], curve=False)
    c.px('h', (tip_x, tip_y))


def wing(c, root, joint, feathers, ramp='kfih', w=2.5):
    """Ala emplumada: cada pluma va de la articulación a su punta, de atrás hacia delante."""
    for i, (x, y) in enumerate(feathers):
        t = i / max(1, len(feathers) - 1)
        base = (joint[0] + (root[0] - joint[0]) * t, joint[1] + (root[1] - joint[1]) * t)
        mid = ((base[0] * 0.45 + x * 0.55), (base[1] * 0.45 + y * 0.55))
        c.tube(ramp[:1] + 'fi', [(*base, w * 0.8), (*mid, w), (x, y, w * 0.5)], seam='f')
    c.tube(ramp, [(*root, 2.6), ((root[0] + joint[0]) / 2, (root[1] + joint[1]) / 2 - 0.6, 2.4), (*joint, 1.8)], seam='f')


def eagle(c, x, y, f, size=1.0):
    """Cabeza de águila hacia la izquierda: ceja, ojo ámbar y pico de gancho."""
    def at(dx, dy):
        return x + dx * size, y + dy * size
    c.poly('kfih', [at(-6, -1), at(-4, -5), at(1, -6.5), at(6, -4), at(8, 1), at(6, 6), at(0, 6), at(-4, 4.5)], smooth=True, bevel=5)
    c.poly('kmy', [at(-4, -1), at(-7.5, -1.5), at(-10, 1), at(-10.5, 5.5), at(-8.5, 3.6), at(-4, 4)], bevel=2, bias=0.25)
    c.px('k', at(-6.5, 0.4))
    c.line('m', at(-7.5, 2.6), at(-4, 2.6))
    ex, ey = at(-2.5, -1.6)
    if f == 3:
        c.line('k', (ex, ey + 1), (ex + 2, ey + 1))
    else:
        c.stamp(round(ex), round(ey), 'kkkk\n.ykk\n.kk.')


def stage1(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # potrillo-polluelo sentado
    c.tube('kdm', [(31, 40, 1.6), (37, 40, 1.8), (40, 36 + s, 1.6), (39, 33 + s, 0.8)])
    c.ellipse('kdm', 27, 38.5, 7, 5)
    c.ellipse('kdm', 30, 42, 3, 1.7)
    c.poly('kfih', [(16, 30), (27, 30), (27, 38), (22, 42), (17, 39)], smooth=True)
    for x in (18, 23.5):
        c.tube('ky', [(x, 40, 1), (x, 43, 1)], curve=False)
        c.px('y', (x - 1.5, 43), (x + 1.5, 43))
    c.poly('kfih', [(25, 32), (30, 28 - s), (35, 28 - s), (33, 32), (34, 35), (28, 36)], smooth=True)
    c.line('f', (28, 33), (33, 32))
    with c.at(0, b):
        c.poly('kfi', [(25, 24), (32, 20), (31, 25), (34, 26), (28, 31)], bevel=2)
        c.ellipse('kfih', 21, 26.5, 8.6, 7.4)
        c.poly('kmy', [(14, 27), (11, 27), (9.5, 29), (9.5, 32), (11.5, 31), (14.5, 31)], bevel=2, bias=0.25)
        if f == 3:
            c.line('k', (18, 26), (20, 26))
        else:
            c.stamp(18, 24, 'kkk\nkhk\nkkk\nkyk')
        c.px('m', (23, 29), (24, 29))
        horn(c, 19, 19.5, 17.5, 17.6, 1.2)
        c.poly('kfi', [(24, 20.5), (27, 17.6), (28, 22)], bevel=2)


def stage2(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # cola de caballo
    c.poly('kdm', [(37, 28), (42, 28), (45, 33 + s), (44, 40 + s), (41, 37 + s), (39, 33)], smooth=True)
    # ala del otro lado
    wing(c, (22, 25 + b), (27, 16 + b - s), [(37, 9 - s), (38, 14 - s), (36, 19)], 'kfi')
    c.tube('kdm', [(33, 32, 3), (37, 36, 1.8), (36, 42, 1.6)])
    c.tube('kf', [(19, 32, 2.2), (20.5, 37, 1.4), (20, 42, 1.2)])
    c.tube('kdm', [(20, 29 + b * 0.5, 5), (27, 30, 5.2), (34, 30, 5.6)])
    # patas de águila delante, de caballo detrás
    c.tube('kdm', [(34, 34, 3.6), (31.5, 38, 1.9), (32, 42, 1.7)], seam='d')
    c.ellipse('ksS', 31.5, 42.7, 2.4, 1.3)
    c.ellipse('ksS', 36, 42.7, 2.2, 1.2)
    c.poly('kfih', [(11, 23 + b), (22, 22 + b), (24, 29), (21, 35), (17, 37), (14, 34), (12, 29)], smooth=True)
    c.tube('ky', [(16, 36, 1.4), (14.5, 42, 1.2)], curve=False)
    for x in (12, 14.5, 17):
        c.px('y', (x, 43))
        c.px('k', (x, 44))
    c.px('y', (19, 43), (21, 43))
    # runa en el anca
    c.stamp(33, 29, 'S.S\n.S.\nSSS\n.S.')
    wing(c, (24, 28 + b), (31, 20 + b - s), [(43, 17 - s), (43, 22 - s), (39, 27), (34, 31)])
    with c.at(0, b):
        c.tube('kfih', [(18, 27, 4.6), (16, 21, 4.4)])
        c.poly('kfi', [(18, 11), (25, 9), (23, 13), (27, 15), (23, 18), (26, 22), (19, 23)], bevel=2)
        eagle(c, 15, 15.5, f)
        horn(c, 13, 10, 9.5, 7.5, 1.3)


def stage3(c, f):
    b, s = (0, 0, 1, 1)[f], wave(f, amount=1.3)
    # encabritado, con las alas abiertas de lado a lado
    c.poly('kdm', [(33, 34), (38, 32), (43, 35 + s), (45, 42), (40, 43), (37, 39)], smooth=True)
    wing(c, (17, 22 + b), (9, 10 + b + s), [(3, 4 + s), (2.5, 11 + s), (3.5, 17 + s), (7, 23), (12, 27)])
    wing(c, (28, 22 + b), (35, 10 + b + s), [(41, 3 + s), (44, 9 + s), (44.5, 16 + s), (42, 22 + s), (37, 27), (31, 30)])
    # ancas y patas traseras plantadas
    c.tube('kdm', [(25, 36, 4), (22, 39, 2), (23.5, 42, 1.8)])
    c.ellipse('ksS', 22.5, 42.8, 2.8, 1.3)
    c.tube('kdm', [(23, 28 + b * 0.5, 6), (26, 32, 6.2), (30, 35, 6.4)])
    c.tube('kdm', [(32, 36, 5), (34.5, 40, 2.3), (33, 42, 2)], seam='d')
    c.ellipse('ksS', 32, 42.8, 3.2, 1.4)
    c.stamp(28, 31, 'S.S.S\n.SSS.\n..S..\n.S.S.')
    # pechera
    c.poly('kfih', [(15, 20 + b), (28, 19 + b), (29, 26), (25, 32), (20, 35), (16, 31), (14, 26)], smooth=True)
    for x, y in ((18, 27), (22, 28), (20, 31), (24, 25)):
        c.px('f', (x, y), (x + 1, y + 1), (x + 2, y))
    # garras al aire
    c.tube('kmy', [(17, 28, 1.7), (12, 31 + s * 0.6, 1.4), (9.5, 28 + s * 0.6, 1.1)], curve=False)
    c.stamp(7, 24 + s * 0.6, 'y.y.y\n.yyy.')
    c.tube('kmy', [(19, 33, 1.7), (15, 38 - s * 0.6, 1.4), (10.5, 36.5 - s * 0.6, 1.1)], curve=False)
    c.stamp(7, 34 - s * 0.6, 'y..\n.yy\nyyy\n.y.\ny..')
    with c.at(0, b):
        c.tube('kfih', [(22, 23, 5), (21, 17, 4.8)])
        c.poly('kfi', [(22, 7), (30, 4), (28, 9), (32, 11), (28, 14), (31, 18), (27, 19), (28, 24), (22, 21)], bevel=2)
        eagle(c, 20.5, 12, f, 1.05)
        horn(c, 18.5, 6, 13.5, 1.5, 1.6)
        c.line('s', (17, 6), (18, 5))
        c.line('s', (15, 4), (16, 3))
    c.px('S', (6, 38 + s), (40, 30 - s))
