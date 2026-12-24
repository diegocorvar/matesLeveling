"""Can Tricéfalo: carmesí de frente, con tres cabezas en abanico; adulto, lleva cuernos y peto dorado."""

from ..brush import leg, wave

NAME, RARITY, FLIES = 'Can Tricéfalo', 'rare', False
PALETTE = {
    'k': '#6a2b5c', 'd': '#a02c50', 'm': '#cc3f4a', 'l': '#f0805f', 'w': '#ffe2bd',
    'n': '#2c1236', 'y': '#ffd24a', 'b': '#f0b070',
}
RAMPS = ('kdml', 'mbyw')


def wolf(p, x, y, f, turn=0, k=1.0, late=0, roar=0, ear=6):
    """Lobo de frente: orejas en punta, mejillas erizadas y ceño. turn: hacia dónde mira, -1, 0 o 1."""
    for side in (-1, 1):
        lobe = p.fill(p.hard((x + side * 6.4 * k, y - 1 * k), (x + side * (6.2 * k + 1.4), y - 5 * k - ear), (x + side * 1.6 * k, y - 5 * k)), 'dm', shade=1)
        p.patch(lobe, p.hard((x + side * 5.4 * k, y - 3 * k), (x + side * 5.8 * k, y - 3.4 * k - ear), (x + side * 3 * k, y - 4.6 * k)), 'k')
    skull = p.fill(p.hard((x - 5 * k, y - 4.6 * k), (x - 2.4 * k, y - 6 * k), (x + 2.4 * k, y - 6 * k), (x + 5 * k, y - 4.6 * k), (x + 6.4 * k, y - 0.6 * k), (x + 8 * k, y + 2.6 * k), (x + 5.4 * k, y + 2.8 * k), (x + 6 * k, y + 5.4 * k), (x + 3 * k, y + 5.4 * k), (x, y + 8 * k),
                          (x - 3 * k, y + 5.4 * k), (x - 6 * k, y + 5.4 * k), (x - 5.4 * k, y + 2.8 * k), (x - 8 * k, y + 2.6 * k), (x - 6.4 * k, y - 0.6 * k)), 'dml', shade=1, shine=1)
    nose = round(x + turn * 1.6 * k)
    p.patch(skull, p.hard((nose - 1, y - 6 * k), (nose + 1, y - 6 * k), (nose, y + 1)), 'l')
    snout = p.fill(p.oval(nose, y + (4 + roar * 0.3) * k, 3.7 * k, (3 + roar * 0.4) * k), 'b', shade=0, seam=False)
    top = round(y + 1.6 * k)
    p.stamp(nose - 1, top, 'nnn\n.n.')
    if roar:
        p.stamp(nose - 2, top + 3, 'nnnnn\nwnnnw\nwdddw\n.nnn.', within=skull | snout)
    else:
        p.stamp(nose - 2, top + 3, 'nnnnn\n.w.w.', within=skull | snout)
    shut = (f + late) % 4 == 3
    # ceño en uve sobre los ojos de ámbar
    mid, e = round(x + turn * 0.8), round(2.4 * k)
    p.stamp(mid - e - 3, y - 3, '....\n....\n.nnn' if shut else 'nn..\nnnnn\n.yyn')
    p.stamp(mid + e, y - 3, '....\n....\nnnn.' if shut else '..nn\nnnnn\nnyy.')


def pup(p, x, y, f, turn=0, k=1.0, late=0):
    """Cachorro de frente: orejas caídas, ojos grandes y hocico claro. turn: hacia dónde mira, -1, 0 o 1."""
    skull = p.fill(p.oval(x, y - 0.6 * k, 6.4 * k, 6.4 * k) | p.oval(x + turn, y + 2.4 * k, 5 * k, 4 * k), 'dml', shade=1, shine=1)
    for side in (-1, 1):
        p.fill(p.blob((x + side * 4 * k, y - 5.6 * k), (x + side * 7 * k, y - 4.4 * k), (x + side * 8 * k, y + 1 * k), (x + side * 6.8 * k, y + 3.4 * k), (x + side * 5.6 * k, y - 1 * k)), 'kd', shade=1)
    nose = round(x + turn * 1.6)
    p.patch(skull, p.oval(nose, y + 3.6 * k, 3.7 * k, 2.8 * k) | p.hard((nose - 1, y + 2), (nose, y - 4 * k), (nose + 1, y + 2)), 'b')
    p.stamp(nose - 1, y + 2, 'nnn\n.n.')
    p.px('d', (nose - 1, y + 5), (nose + 1, y + 5))
    shut = (f + late) % 4 == 3
    for dx in (-4, 3):
        p.stamp(nose + dx, y - 2, '..\n..\nnn' if shut else 'wn\nnn\nnn')


def bristle_tail(p, points, f, tones='kdm'):
    s = wave(f)
    pts = [(x + s * 0.3 * i, y + s * 0.4 * i, r) for i, (x, y, r) in enumerate(points)]
    p.fill(p.tube(*pts), tones, shade=1)
    x, y, r = pts[-1]
    for dx, dy in ((-3, -4), (0, -6), (2, -3)):
        p.fill(p.hard((x - r, y), (x + dx, y + dy), (x + r, y)), tones[1], shade=0, seam=False)


def stage1(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # sentado de frente: tres cabezas en abanico, con aire entre ellas
    p.fill(p.tube((40, 58, 2), (47, 58, 2), (52, 56.4 + s * 0.5, 1.5), (56, 53.6 + s, 0.7)), 'dm', shade=1)
    with p.at(0, b * 0.5):
        for turn in (-1, 1):
            p.fill(p.tube((32 + turn * 5, 52, 4), (32 + turn * 14, 46, 3.4)), 'dm', shade=1)
        p.fill(p.tube((32, 48, 4.4), (32, 37, 4)), 'dm', shade=1)
        body = p.fill(p.blob((21, 58), (23, 48), (28, 43), (36, 43), (41, 48), (43, 58), (32, 61)), 'dml', shade=2, shine=1)
        p.patch(body, p.hard((27, 45), (37, 45), (37, 50), (34.4, 53), (32, 56), (29.6, 53), (27, 50)), 'b')
    for x in (23, 41):
        p.fill(p.blob((x - 4, 60), (x - 3.4, 54), (x + 3.4, 54), (x + 4, 60)), 'dm', shade=1)
    for x in (29, 35):
        leg(p, 'dm', (x, 54, 2.2), (x, 59, 2.2), paw=(3, 2), toes='k', lead=0, seam=True)
    pup(p, 13, 42 + (f in (1, 2)), f, -1, 1.12, 1)
    pup(p, 51, 42 + (f in (2, 3)), f, 1, 1.12, 2)
    pup(p, 32, 32 + b, f, 0, 1.18)


def ruff(p, a, b, r, tones='dm'):
    """Cuello erizado entre dos puntos."""
    p.fill(p.tube((*a, r * 1.15), (*b, r), curved=False), tones, shade=2)


def stand(p, b, wide, top, thick):
    """Cuerpo de frente: ancas detrás, pecho ancho y dos patas plantadas."""
    for side in (-1, 1):
        x = 32 + side * wide
        p.fill(p.blob((x - side * 5, top + 9), (x + side * 2, top + 8), (x + side * 3, 54), (x + side * 2.4, 60), (x - side * 5, 60)), 'kd', shade=1)
    with p.at(0, b):
        chest = p.fill(p.hard((32 - wide * 0.55, top), (32 + wide * 0.55, top), (32 + wide, top + 7), (32 + wide * 0.9, top + 15), (32 + wide * 0.45, 55), (32 - wide * 0.45, 55), (32 - wide * 0.9, top + 15), (32 - wide, top + 7)), 'dml', shade=2, shine=1)
    for side in (-1, 1):
        x = 32 + side * wide * 0.56
        p.fill(p.tube((x + side, top + 12, thick * 1.35), (x, 52, thick), (x, 58, thick * 0.92), curved=False), 'dml', shade=1)
        foot = p.fill(p.blob((x - thick - 1.4, 60), (x - thick - 0.6, 56.6), (x + thick + 0.6, 56.6), (x + thick + 1.4, 60)), 'dm', shade=0)
        for dx in (-2, 1):
            p.px('w', (round(x) + dx, 60), (round(x) + dx + 1, 60), within=foot)
    return chest


def stage2(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # de frente y plantado, como la cría pero ya lobo: la cabeza del centro manda
    bristle_tail(p, ((44, 50, 2.8), (53, 50, 2.6), (57, 44, 2)), f, 'dm')
    with p.at(0, b * 0.5):
        for side in (-1, 1):
            ruff(p, (32 + side * 7, 41), (32 + side * 18, 34), 4)
        ruff(p, (32, 38), (32, 27), 5.6)
    chest = stand(p, b * 0.5, 14, 35, 3.6)
    p.patch(chest, p.hard((26, 36), (38, 36), (35, 42), (32, 47), (29, 42)), 'b')
    p.tufts('l', ((23, 41), (39, 41)), chest)
    wolf(p, 12, 29 + (f in (1, 2)), f, -1, 0.98, 1, ear=5)
    wolf(p, 52, 29 + (f in (2, 3)), f, 1, 0.98, 2, ear=5)
    wolf(p, 32, 21 + b, f, 0, 1.16)


def stage3(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    bristle_tail(p, ((46, 51, 3.2), (56, 52, 2.8), (60, 47, 2)), f, 'dm')
    with p.at(0, b * 0.5):
        for side in (-1, 1):
            ruff(p, (32 + side * 8, 42), (32 + side * 18, 36), 5)
        ruff(p, (32, 40), (32, 29), 7.4)
    stand(p, b * 0.5, 16.4, 37, 4.4)
    with p.at(0, b * 0.5):
        # pechera de pelo claro bajo el collar dorado
        p.fill(p.hard((24, 41), (40, 41), (37, 47), (34.4, 48), (32, 54), (29.6, 48), (27, 47)), 'bw', shade=1, seam=False)
        p.fill(p.hard((20.6, 36.4), (43.4, 36.4), (41, 41), (32, 44.6), (23, 41)), 'by', shade=1)
        p.stamp(30, 39, '.nnn.\nnmmmn\nnmlmn\n.nmn.\n..n..')
    for side in (-1, 1):
        x = 32 + side * 9.2
        p.fill(p.hard((x - 5, 52), (x + 5, 52), (x + 4.4, 55), (x - 4.4, 55)), 'by', shade=1)
    wolf(p, 11.6, 31 + (f in (1, 2)), f, -1, 1.1, 1, 1, 5)
    wolf(p, 52.4, 31 + (f in (2, 3)), f, 1, 1.1, 2, 1, 5)
    with p.at(0, b):
        # cuernos de la cabeza guía
        for side in (-1, 1):
            p.fill(p.tube((32 + side * 4, 15, 2.2), (32 + side * 8, 9, 1.9), (32 + side * 5.4, 3, 0.7)), 'bw', shade=1)
        wolf(p, 32, 22, f, 0, 1.32, 0, 1, 5)
