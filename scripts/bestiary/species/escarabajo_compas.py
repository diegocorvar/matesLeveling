"""Escarabajo Compás: coraza petróleo y un cuerno que se abre como compás; adulto, vuela con los élitros abiertos."""

from ..brush import curve, eye, quill, spark, wave

NAME, RARITY = 'Escarabajo Compás', 'common'
FLIES = {3}
PALETTE = {
    'k': '#1c4a66', 'd': '#22739a', 'm': '#35a9c4', 'l': '#8fe4e2', 'w': '#effdf6',
    'g': '#a8682f', 'G': '#efb04c', 'y': '#ffe08a', 'n': '#14213a', 'v': '#6f8fd8',
}
RAMPS = ('kdmlw', 'gGy')


def compass(p, x, y, open_, size, f, w=1.6):
    """Cuerno: bisagra redonda y dos brazos, uno con punta y otro con mina."""
    o = open_ + wave(f) * 0.6
    p.fill(p.tube((x, y, w), (x + size * 0.36, y - size * 0.4, w * 0.9), (x + size * 0.5 - o * 0.4, y - size, 0.6)), 'gG', shade=1)
    p.fill(p.tube((x, y, w), (x + size * 0.6, y - size * 0.24, w * 0.9), (x + size * 0.86 + o * 0.4, y - size * 0.72, 0.6)), 'gGy', shade=1, shine=1)
    p.fill(p.oval(x, y, w * 1.3, w * 1.3), 'y', shade=0)


def limb(p, tones, *pts):
    """Pata de insecto: fina, con rodilla y gancho."""
    p.fill(p.tube(*pts, curved=False), tones, shade=1)


def head(p, x, y, f, k=1.0, cub=False):
    s = wave(f)
    p.line('G', (x + 3 * k, y - 2 * k), (x + 7 * k, y - 4 * k + s * 0.6), (x + 9 * k, y - 3 * k + s))
    p.px('y', (x + 9 * k, y - 3 * k + s))
    p.fill(p.blob((x - 4.4 * k, y), (x - 2 * k, y - 4.4 * k), (x + 3 * k, y - 4 * k), (x + 6 * k, y), (x + 4.4 * k, y + 3.6 * k), (x - 2 * k, y + 4 * k)), 'dm', shade=1, shine=1)
    if cub:
        eye(p, x, y - 2, f, 'nnn\nwnn\nnnn', '...\n...\nnnn')
    else:
        eye(p, x + 1 * k, y - 2 * k, f, 'nnn\nwnn\n.nn', '...\nnnn')
    p.px('G', (x + 5 * k, y + 2 * k), (x + 4 * k, y + 3 * k))


def stage1(p, f):
    b = (0, 0, 1, 1)[f]
    for x, dx in ((24, -2), (32, 1), (40, 4)):
        limb(p, 'k', (x, 53, 1.3), (x + dx, 56, 1.1), (x + dx + 1, 59.4, 0.9))
    with p.at(0, b):
        body = p.fill(p.hard(curve((14, 55), (15, 45), (25, 39), (36, 43), (40, 51)), curve((39, 55), (28, 58), (16, 57))), 'dml', shade=3, shine=2)
        p.line('d', (19, 43), (28, 50), (39, 52), within=body)
        for x, y in ((22, 46), (29, 44), (34, 48)):
            p.stamp(x, y, 'yy\nyy', within=body)
        p.fill(p.blob((34, 53), (35, 44), (41, 43), (43, 51), (39, 55)), 'kdm', shade=1, shine=1)
        compass(p, 45, 44, 1, 9, f, 1.4)
        head(p, 44, 49, f, 1.1, True)
    for x, dx in ((20, -4), (29, -1), (38, 2)):
        limb(p, 'dm', (x, 55, 1.5), (x + dx, 57, 1.2), (x + dx + 1, 59.4, 1))


def stage2(p, f):
    b = (0, 0, 1, 1)[f]
    for x, dx in ((20, -3), (31, 2), (40, 7)):
        limb(p, 'k', (x, 48, 1.7), (x + dx, 51, 1.4), (x + dx + 2, 59, 1))
    with p.at(0, b):
        # coraza alta, en cuesta: la cabeza carga hacia delante
        body = p.fill(p.hard(curve((7, 48), (9, 35), (20, 28), (33, 32), (38, 42)), curve((37, 49), (24, 54), (9, 52))), 'dml', shade=3, shine=2)
        p.line('d', (12, 34), (23, 42), (38, 45), within=body)
        for a, c in (((15, 31), (24, 38)), ((22, 29), (30, 38)), ((11, 40), (20, 46))):
            p.line('l', a, c, within=body)
        for x, y in ((17, 35), (26, 34), (31, 39)):
            p.stamp(x, y, '.y.\nyyy\n.y.', within=body)
        p.fill(p.blob((32, 48), (32, 36), (39, 33), (45, 39), (43, 48), (37, 50)), 'kdm', shade=1, shine=1)
        compass(p, 46, 37, 2, 15, f, 1.9)
        p.fill(p.tube((39, 35, 1.8), (42, 29, 1.3), (46, 27, 0.6)), 'gG', shade=1)
        head(p, 47, 43, f, 1.16)
    for x, dx in ((15, -8), (26, -3), (39, 4)):
        limb(p, 'dm', (x, 51, 2), (x + dx, 52.4, 1.7), (x + dx + 1, 59, 1.2))
        p.px('G', (x + dx + 2, 59))


def stage3(p, f):
    s = wave(f)
    # vuelo: élitros en alto, alas de gasa y el compás por delante
    with p.at(-3, 0):
        for tip, w in (((33, 3 - s), 3.4), ((26, 6 - s), 3)):
            quill(p, 'kv', (33, 34), tip, w, shade=1)
        with p.at(0, round(s * 0.7)):
            far = p.fill(p.hard(curve((36, 33), (37, 18), (46, 9)), curve((51, 14), (47, 26), (41, 34))), 'kd', shade=2)
            p.line('m', (47, 12), (40, 30), within=far)
            for x, dx, dy in ((26, -6, 12), (33, -3, 14), (40, 2, 12)):
                limb(p, 'k', (x, 44, 1.6), (x + dx * 0.4, 49, 1.3), (x + dx + wave(f, 0.25) * 1.2, 44 + dy, 0.9))
            abdomen = p.fill(p.hard(curve((8, 50), (15, 40), (27, 34), (37, 35)), curve((40, 42), (32, 48), (18, 53), (10, 53))), 'dm', shade=2, shine=1)
            for x in (15, 20, 25, 30):
                p.line('k', (x - 2, 38), (x + 2, 52), within=abdomen)
            for tip, w in (((6, 35 + s), 3.2), ((6, 26 + s), 3.6), ((9, 18 + s), 3.6)):
                quill(p, 'vlw', (32, 37), tip, w, shade=1, shine=1)
            near = p.fill(p.hard(curve((36, 37), (24, 31), (15, 18), (17, 7)), curve((25, 6), (35, 15), (40, 27), (40, 35))), 'dml', shade=3, shine=2)
            p.line('d', (20, 10), (27, 22), (37, 34), within=near)
            for x, y in ((21, 15), (28, 14), (26, 23), (33, 22), (33, 29)):
                p.stamp(x, y, '.y.\nyyy\n.y.', within=near)
            p.fill(p.blob((33, 42), (34, 33), (41, 30), (47, 35), (45, 43), (38, 46)), 'kdm', shade=1, shine=1)
            compass(p, 49, 32, 2, 16, f, 2.1)
            p.fill(p.tube((40, 32, 2), (44, 24, 1.5), (49, 22, 0.6)), 'gG', shade=1)
            head(p, 49, 39, f, 1.2)
            for x, dx, dy in ((21, -7, 9), (30, -5, 12), (39, -1, 13)):
                limb(p, 'dm', (x, 47, 1.8), (x + dx * 0.4, 52, 1.5), (x + dx + wave(f, 0.25) * 1.2, 47 + dy * 0.8, 1))
        spark(p, 57, 50 + s, 'y', 'w')
