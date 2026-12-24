"""Tigre de Cuarzo: menta helada con rayas amatista; los cristales le brotan del lomo y la cola."""

from ..brush import curve, eye, leg, shag, shard, wave

NAME, RARITY, FLIES = 'Tigre de Cuarzo', 'rare', False
PALETTE = {
    'k': '#3f5f7a', 'd': '#74a0ac', 'm': '#a9d8cc', 'l': '#d9f6e4', 'w': '#fbfff6',
    'n': '#232048', 's': '#7e58c8', 'S': '#c6a6ff', 'c': '#ffa9b8',
}
RAMPS = ('kdmlw', 'nsS')


def head(p, x, y, f, k=1.0, cub=False):
    short = 1.6 * k if cub else 0
    """Felino de perfil: frente corta, hocico cuadrado, patilla en picos y orejas redondas."""
    p.fill(p.oval(x + 1.6 * k, y - 5.4 * k, 2.4 * k, 2.6 * k), 'kd', shade=0)
    skull = p.fill(p.blob((x - 6 * k, y), (x - 4 * k, y - 5 * k), (x + 1 * k, y - 6 * k), (x + 5.6 * k, y - 3 * k), (x + 8.6 * k - short, y - 0.4 * k), (x + 8.4 * k - short, y + 3.6 * k), (x + 3 * k, y + 5.4 * k), (x - 4 * k, y + 5 * k)), 'dml', shade=2, shine=2)
    p.patch(skull, p.blob((x + 2.4 * k, y + 1 * k), (x + 9 * k, y + 0.4 * k), (x + 9 * k, y + 5 * k), (x + 1 * k, y + 6 * k)), 'w')
    # patilla
    p.fill(p.hard((x - 3 * k, y - 1), (x - 1.4 * k, y + 2 * k), shag(curve((x - 1.6 * k, y + 5 * k), (x - 5 * k, y + 5.4 * k), (x - 6.6 * k, y + 1 * k)), 1.4 * k, 2.4 * k, 0.4)), 'ml', shade=1)
    ear = p.fill(p.oval(x - 3.6 * k, y - 5 * k, 2.2 * k, 2.4 * k), 'dml', shade=0, shine=1)
    p.patch(ear, p.oval(x - 3.2 * k, y - 4.6 * k, 0.9 * k, 1.1 * k), 's')
    for ax, ay, bx, by in ((-0.8, -6, -0.2, -3), (1.4, -6, 1.6, -3.4), (3.4, -5, 3.4, -3.6), (-5.6, 0.2, -1.4, 0.8), (-5.2, 2.6, -1.4, 2.8)):
        p.line('s', (x + ax * k, y + ay * k), (x + bx * k, y + by * k), within=p.grid != '')
    p.stamp(x + 7.6 * k - short, y - 0.6 * k, 'cc')
    p.line('d', (x + 5 * k, y + 3.4 * k), (x + 8 * k - short, y + 3 * k))
    if cub:
        eye(p, x + 2.4, y - 2, f, 'nn\nwn\nnn', '..\n..\nnn')
    else:
        eye(p, x + 2.4 * k, y - 2 * k, f, 'nn.\n.Sn', '...\nnnn')
        p.px('w', (x + 6 * k, y + 5 * k), (x + 6 * k, y + 6 * k))


def stripes(p, inside, marks):
    """Rayas en cuña que caen del lomo."""
    for x, y, h in marks:
        p.patch(inside, p.hard((x - 1.3, y - 1), (x + 1.7, y - 1), (x + 0.2, y + h)), 's')


def ringed_tail(p, points, f, phase=0.0, crystal=0):
    """Cola larga con anillos y una aguja en la punta."""
    s = wave(f, phase)
    pts = [(x + s * 0.3 * i, y + s * 0.4 * i, r) for i, (x, y, r) in enumerate(points)]
    mask = p.fill(p.tube(*pts), 'dml', shade=1, shine=1)
    for (x1, y1, r), (x2, y2, _) in zip(pts[1:-1], pts[2:]):
        dx, dy = x2 - x1, y2 - y1
        size = max(1, (dx * dx + dy * dy) ** 0.5)
        nx, ny = -dy / size * (r + 1), dx / size * (r + 1)
        p.line('s', (x1 - nx, y1 - ny), (x1 + nx, y1 + ny), within=mask)
    if crystal:
        (x1, y1, _), (x2, y2, _) = pts[-2], pts[-1]
        size = max(1, ((x2 - x1) ** 2 + (y2 - y1) ** 2) ** 0.5)
        shard(p, (x2, y2), (x2 + (x2 - x1) / size * crystal, y2 + (y2 - y1) / size * crystal), 2, 'S', 's', 'w')


def ridge(p, spikes, f):
    """Cristales del lomo; brillan por turnos."""
    for i, ((x, y), tip, w, tone) in enumerate(spikes):
        shard(p, (x + (x - tip[0]) * 0.25, y + (y - tip[1]) * 0.25), tip, w, *(('S', 's') if tone else ('l', 'd')), 'w' if (i + f) % 4 < 2 else '')


def stage1(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # agazapado, listo para saltar sobre algo
    ringed_tail(p, ((19, 51, 1.8), (13, 48, 1.8), (10, 41, 1.7), (14, 36, 1.5)), f, 0, 5)
    leg(p, 'k', (26, 53, 2.6), (28, 59, 1.8), paw=(2.8, 2))
    leg(p, 'k', (40, 54, 2.4), (44, 59, 1.8), paw=(2.8, 2))
    with p.at(0, b):
        ridge(p, (((25, 47), (22, 39), 2, 1), ((30, 48), (30, 42), 1.7, 0)), f)
        body = p.fill(p.blob((17, 52), (20, 46), (28, 47), (37, 49), (41, 53), (36, 58), (23, 59)), 'dml', shade=3, shine=1)
        stripes(p, body, ((20, 46, 7), (25, 46, 7), (30, 47, 6)))
    p.fill(p.blob((16, 53), (20, 49), (26, 52), (26, 58), (18, 59)), 'dml', shade=2, shine=0)
    leg(p, 'dm', (20, 56, 2.6), (22, 59, 1.9), paw=(3.4, 2.2), toes='s')
    leg(p, 'dm', (36, 54, 2.8), (38, 59, 2), paw=(3.4, 2.2), toes='s')
    with p.at(0, b):
        head(p, 40, 44, f, 1.18, True)


def body(p, b, top):
    """Tronco esbelto de perfil, con el vientre recogido."""
    leg(p, 'k', (22, top + 9, 3.6), (26, top + 16, 2), (24, 59, 1.7), paw=(3, 2.1))
    leg(p, 'k', (39, top + 9, 3), (38, top + 16, 2), (42, 59, 1.7), paw=(3, 2.1))
    with p.at(0, b):
        return p.fill(p.hard(curve((14, top + 6), (20, top + 1), (30, top + 1.6), (41, top - 1)), curve((47, top + 4), (45, top + 11), (40, top + 14)), curve((30, top + 9), (22, top + 12), (15, top + 11))), 'dml', shade=3, shine=1)


def near_legs(p, top, step=0):
    p.fill(p.blob((13, top + 7), (17, top + 2), (24, top + 4), (24, top + 11), (19, top + 14), (14, top + 12)), 'dml', shade=2, shine=1)
    leg(p, 'dm', (18, top + 11, 3.3), (15, top + 17, 2), (17 - step, 59, 1.8), paw=(3.4, 2.2), toes='s')
    leg(p, 'dm', (40, top + 9, 3.6), (41, top + 16, 2.2), (42 + step, 59, 1.9), paw=(3.4, 2.2), toes='s')


def marks(p, y):
    """Rayas del muslo y del hombro."""
    for a, z in (((14, y), (19, y + 1)), ((13, y + 4), (18, y + 4)), ((14, y + 8), (17, y + 7)), ((38, y + 5), (42, y + 6)), ((39, y + 9), (42, y + 10))):
        p.line('s', a, z)
        p.line('s', (a[0] - 1, a[1] + 1), (a[0] + 1, a[1] + 1), within=p.grid != '')


def stage2(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    ringed_tail(p, ((15, 40, 2.2), (8, 40, 2.1), (4.4, 32, 2), (8, 24, 1.8)), f, 0, 7)
    with p.at(0, b):
        ridge(p, (((22, 37), (18, 23), 2.6, 0), ((28, 37), (27, 21), 2.8, 1), ((34, 37), (36, 26), 2.3, 0)), f)
    trunk = body(p, b, 35)
    stripes(p, trunk, ((21, 35 + b, 7), (26, 35 + b, 9), (31, 35 + b, 8), (36, 34 + b, 8)))
    near_legs(p, 35)
    marks(p, 41)
    with p.at(0, b):
        p.fill(p.hard(curve((36, 36), (39, 30)), (48, 32), shag(curve((49, 37), (45, 45), (38, 43)), 1.8, 2.8, 0.2)), 'mw', shade=2)
        head(p, 45, 29, f, 1.1)


def stage3(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    ringed_tail(p, ((14, 39, 2.4), (7, 42, 2.3), (4.6, 50, 2.1), (9, 55, 1.9)), f, 0, 7)
    with p.at(0, b):
        # penacho de cuarzo: abanico desde la grupa hasta la cruz
        ridge(p, (((18, 38), (5, 28), 2.6, 0), ((20, 36), (9, 15), 3, 1), ((24, 35), (18, 5), 3.4, 0), ((29, 35), (28, 9), 3, 1), ((34, 34), (36, 17), 2.4, 0)), f)
    trunk = body(p, b, 34)
    stripes(p, trunk, ((21, 34 + b, 7), (26, 34 + b, 10), (31, 34 + b, 9), (36, 33 + b, 9)))
    near_legs(p, 34)
    marks(p, 40)
    # cristal del codo
    shard(p, (40, 48), (35, 40), 2, 'S', 's', 'w')
    with p.at(0, b):
        # pechera de escarcha
        p.fill(p.hard(curve((37, 35), (39, 28), (42, 23)), (50, 26), shag(curve((50, 32), (47, 40), (42, 45), (38, 40)), 2.4, 3.2, 0.2)), 'mw', shade=2)
        p.tufts('l', ((44, 34), (42, 39)), p.grid == 'w')
        shard(p, (43, 17), (40, 6), 1.9, 'S', 's', 'w')
        shard(p, (46, 16), (47, 4), 2.1, 'S', 's', 'w')
        head(p, 46, 22, f, 1.2)
