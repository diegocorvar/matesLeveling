"""Dragón del Infinito: azul noche con crestas de oro viejo; adulto, lo rodea la energía del ∞."""

from ..brush import curve, eye, leg, polar, shift, wave, web

NAME, RARITY, FLIES = 'Dragón del Infinito', 'mythic', False
PALETTE = {
    'k': '#263d78', 'd': '#3563ad', 'm': '#4f93d9', 'l': '#97d3f2', 'w': '#eefaff',
    'g': '#b87a34', 'G': '#f5cd74', 'n': '#171a38', 'r': '#f0707c',
}
RAMPS = ('kdmlw', 'gG', 'cC')
# el mítico: escamas de cosmos más hondo y energía cian
PALETTES = {3: {**PALETTE, 'k': '#2b3790', 'd': '#3146b8', 'm': '#3f68e0', 'l': '#7db0ff', 'c': '#22c3e6', 'C': '#a4f7ff'}}

INFINITY = '''
.GGG.....GGG.
GG.GG...GG.GG
GG..GG.GG..GG
GG...GGG...GG
GG..gG.Gg..GG
gG.gg...gg.Gg
.ggg.....ggg.
'''.strip()

HALO = '''
.CCCC...CCCC.
C....C.C....C
C.....C.....C
C....c.c....C
.cccc...cccc.
'''.strip()

RUNE = '''
.CC.CC.
C..C..C
.CC.CC.
'''.strip()


def horn(p, x, y, dx, dy, w=1.6, tones='gG'):
    p.fill(p.tube((x, y, w), (x + dx * 0.5, y + dy * 0.75, w * 0.8), (x + dx, y + dy, 0.5)), tones, shade=1)


def great_horn(p, x, y, k, tones='gG'):
    """Cuerno largo que barre hacia atrás y vuelve a subir."""
    p.fill(p.tube((x, y, 2 * k), (x - 4 * k, y - 3.4 * k, 1.8 * k), (x - 10 * k, y - 3.8 * k, 1.4 * k), (x - 15 * k, y - 9 * k, 0.5)), tones, shade=1)


def head(p, x, y, f, k=1.0, roar=0, cub=False, mythic=False):
    """Hocico largo a la derecha, cresta de la ceja, cuernos hacia atrás y aleta en la mejilla."""
    if mythic:
        great_horn(p, x + 1 * k, y - 4 * k, k, 'kg')
    elif not cub:
        horn(p, x + 0.5 * k, y - 4 * k, -7 * k, -4.4 * k, 1.5 * k, 'kg')
    p.fill(p.hard((x - 1, y + 2 * k), (x + 10 * k, y + (3 + roar) * k), (x + 9 * k, y + (5 + roar) * k), (x + 1, y + 6 * k)), 'dm', shade=1)
    if roar:
        p.fill(p.hard((x + 2 * k, y + 2 * k), (x + 10 * k, y + 2 * k), (x + 9 * k, y + (3.4 + roar) * k), (x + 3 * k, y + 4.6 * k)), 'n', shade=0)
        p.line('r', (x + 4 * k, y + (2.6 + roar) * k), (x + 8 * k, y + (3 + roar) * k))
    skull = p.fill(p.blob((x - 5 * k, y + 1), (x - 3 * k, y - 4.4 * k), (x + 2 * k, y - 4.8 * k), (x + 5.4 * k, y - 2 * k), (x + 11 * k, y - 1.6 * k), (x + 12 * k, y + 1 * k), (x + 10 * k, y + 2.8 * k), (x + 3 * k, y + 3.2 * k), (x - 2 * k, y + 5.4 * k)), 'dml', shade=1, shine=2)
    p.px('n', (x + 10 * k, y - 0.6 * k))
    if roar:
        p.px('w', (x + 9 * k, y + 3 * k), (x + 6 * k, y + 3 * k), (x + 9 * k, y + 4 * k))
    # aleta de la mejilla
    for dx, dy in ((-8, 1), (-7, 5)):
        p.fill(p.hard((x - 2 * k, y), (x + dx * k, y + dy * k + wave(f, 0.2) * 0.5), (x - 1 * k, y + 4 * k)), 'gG', shade=1)
    if mythic:
        great_horn(p, x - 1.6 * k, y - 3.4 * k, k * 1.12)
    else:
        horn(p, x - 1.6 * k, y - 3.6 * k, (-5 if cub else -9) * k, (-3.4 if cub else -5.4) * k, (1.7 if cub else 2) * k)
    if cub:
        eye(p, x + 2, y - 2.4, f, 'nnn\nwnn\nnnn\n.nn', '...\n...\nnnn')
    else:
        eye(p, x + 2 * k, y - 2 * k, f, 'nnn\n.Gn', '...\nnnn')
    return skull


def crest(p, points, size=3.0):
    """Púas de oro a lo largo del lomo: (x, y, hacia dónde en grados)."""
    for x, y, angle in points:
        tip = polar(x, y, size, angle)
        a, b = polar(x, y, size * 0.6, angle + 90), polar(x, y, size * 0.6, angle - 90)
        p.fill(p.hard(a, tip, b), 'G', shade=0, seam=False)


def stage1(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # cría sentada que se mira la cola
    p.fill(p.tube((26, 55, 4), (17, 57, 3.4), (10, 52, 2.8), (10, 45 + s * 0.6, 2.2), (15, 43 + s, 1.5)), 'dml', shade=2, shine=1)
    p.fill(p.hard((13, 44 + s), (17, 39 + s), (19, 44 + s)), 'gG', shade=1)
    leg(p, 'k', (38, 53, 2.6), (41, 59, 1.8), paw=(2.8, 2))
    with p.at(0, b):
        web(p, (31, 47), (24, 37 - s), ((16, 37 - s), (18, 43 - s)), (26, 49), 'kd', 'm')
        body = p.fill(p.blob((24, 55), (25, 48), (31, 42), (39, 45), (40, 53), (35, 59), (27, 59)), 'dml', shade=3, shine=1)
        p.patch(body, p.blob((36, 45), (42, 46), (42, 55), (37, 59), (33, 55)), 'l')
        for y in (50, 53, 56):
            p.line('m', (35, y), (41, y), within=body)
    p.fill(p.blob((23, 56), (27, 51), (32, 54), (32, 59), (25, 60)), 'dm', shade=2)
    leg(p, 'dm', (28, 57, 2.4), (30, 59, 2), paw=(3.4, 2.2), toes='G')
    leg(p, 'dm', (35, 52, 2.3), (37, 59, 1.8), paw=(3, 2), toes='G')
    with p.at(0, b):
        head(p, 36, 38, f, 1.12, 0, True)


def haunches(p, b, near=False):
    if near:
        p.fill(p.blob((17, 46), (22, 41), (29, 44), (29, 51), (23, 55), (18, 52)), 'dml', shade=2, shine=1)
        leg(p, 'dm', (23, 51, 3.4), (19, 55, 2.3), (22, 59, 2.1), paw=(4, 2.4), toes='G')
        leg(p, 'dm', (39, 47, 3.4), (37, 53, 2.4), (41, 59, 2.1), paw=(4, 2.4), toes='G')
    else:
        leg(p, 'k', (28, 48, 3.2), (33, 54, 2.1), (31, 59, 1.9), paw=(3.4, 2.2))
        leg(p, 'k', (43, 46, 2.8), (45, 53, 2.2), (49, 59, 1.9), paw=(3.4, 2.2))


def stage2(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # cola larga que se riza hacia arriba
    p.fill(p.tube((22, 49, 4), (13, 53, 3.2), (6, 47, 2.6), (7, 39 + s * 0.5, 2.1), (13, 38 + s, 1.5)), 'dml', shade=1, shine=1)
    p.fill(p.hard((11, 39 + s), (15, 33 + s), (17, 40 + s)), 'gG', shade=1)
    with p.at(0, b):
        web(p, (37, 39), (38, 21 + s), ((30, 12 + s), (23, 17 + s), (21, 26 + s)), (29, 41), 'kd', 'dm', claw='G')
    haunches(p, b)
    with p.at(0, b):
        trunk = p.fill(p.hard(curve((17, 47), (23, 41), (32, 41), (39, 37)), curve((46, 41), (45, 49), (38, 52)), curve((29, 51), (21, 53))), 'dml', shade=3, shine=1)
        neck = p.fill(p.tube((40, 44, 5.4), (45, 36, 4.4), (43, 28, 4), (44, 23, 3.6)), 'dml', shade=1, shine=1, seam=False)
        p.patch(neck, p.tube((45, 47, 3), (50, 37, 2.6), (47.6, 29, 2)), 'l')
        crest(p, ((38, 33, 165), (38, 27, 175), (34, 38, 130)))
        web(p, (33, 43), (30, 24 + s), ((20, 16 + s), (11, 22 + s), (10, 32 + s)), (22, 45), 'dm', 'ml', claw='G')
    haunches(p, b, True)
    with p.at(0, b):
        head(p, 45, 21, f, 1.0)


def rim(p, skin, tone='c', core='C'):
    """Canto encendido de la membrana: el borde de fuera, más claro en las puntas."""
    out = shift(skin, 1, -1)
    p.patch(skin, ~out, tone)
    p.patch(skin, ~out & ~shift(skin, 1, 0) & ~shift(skin, 0, -1), core)


def stage3(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # la cola sube y sostiene el sello de oro
    p.fill(p.tube((26, 50, 4.8), (18, 55.4, 4), (9, 55, 3.2), (5, 50, 2.5), (8.4, 45 + s, 1.6)), 'dml', shade=1, shine=1)
    with p.at(0, b):
        # ala lejana, abierta detrás de la cabeza
        with p.mirror(46):
            far = web(p, (50, 36), (42, 5 + s), ((30.4, 2.6 + s), (29.4, 14 + s), (30, 27 + s), (34, 37 + s)), (46, 40), 'kd', 'dl', 0.16)
        p.patch(far, ~shift(far, -1, -1), 'c')
    haunches(p, b)
    with p.at(0, b):
        body = p.fill(p.hard(curve((17, 47), (22, 39), (31, 38), (38, 33)), curve((49, 38), (48, 48), (39, 53)), curve((30, 51), (21, 53))), 'dml', shade=3, shine=1)
        # melena de energía, cuello y placas del pecho
        for x, y, size in ((41, 25, 8), (41, 29, 9), (41, 33, 9), (39, 37, 7)):
            tip = (x - size, y - size * 0.5 + wave(f, y * 0.03) * 0.6)
            p.fill(p.hard((x, y - 2.4), tip, (x + 1, y + 2.4)), 'cC', shade=1, seam=False)
        neck = p.fill(p.tube((41, 44, 6.6), (47, 37, 5.6), (46, 30, 5), (44, 25, 4.6)), 'dml', shade=1, shine=1, seam=False)
        plates = p.patch(body | neck, p.tube((45, 51, 3.2), (53, 40, 3.4), (51.4, 31, 2.6)), 'G')
        for y in (33, 37, 41, 45, 49):
            p.line('g', (40, y + 1), (56, y - 1), within=plates)
        # ala cercana: ocupa todo el costado
        near = web(p, (33, 42), (27, 12 + s), ((23, 2 + s), (9, 3 + s), (2, 12 + s), (1.6, 24 + s), (7, 34 + s)), (21, 45), 'dm', 'mC', 0.18, 'G')
        rim(p, near)
        p.stamp(12, 18 + round(s), RUNE, within=near)
    p.stamp(1, 38 + round(s), INFINITY)
    haunches(p, b, True)
    with p.at(0, b):
        head(p, 45, 21, f, 1.14, 1.6, mythic=True)
    # halo que late sobre los cuernos
    p.stamp(30, 3 + (f in (1, 2)), HALO)
