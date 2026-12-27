"""Cresta de montaña al anochecer, dibujada con lápiz: pinos de trazos, bruma y lados rayados."""

PALETTE = {
    'a': '#1f2431', 'b': '#2a3040', 'c': '#3a4052', 'd': '#544f63', 'e': '#7a6470',  # cielo
    'r': '#191d27', 's': '#1f2430', 't': '#30374a', 'u': '#4a5264',  # montaña
    'p': '#171c25', 'q': '#232a35', 'v': '#333c49',  # pinos
    'n': '#5f677a', 'w': '#aab2c2',
}
RAMPS = ('abcde', 'rstu', 'pqv')


def pine(p, x, base, tall, w):
    """Pino de tres triángulos, con el lado de la luz rayado."""
    for i in range(3):
        top = base - tall + i * tall * 0.24
        low = base - tall * (0.5 - i * 0.22)
        k = w * (0.55 + i * 0.22)
        tier = p.fill(p.hard((x - k, low), (x, top), (x + k, low)), 'pqv', shade=0, shine=0)
        p.patch(tier, p.hard((x - k, low), (x, top), (x - k * 0.25, low)), 'v')
    p.flat(p.rect(x, base - tall * 0.06, x + 1, base + 1), 'p')


def draw(p):
    p.sky(('a', 0), ('b', 18), ('c', 34), ('d', 46), ('e', 55))
    for x, y in ((20, 8), (52, 14), (104, 9), (138, 13), (76, 6), (120, 26), (36, 26)):
        p.px('w', (x, y))
    # la cumbre de en medio tapa la luz del horizonte detrás del zorro
    far = p.fill(p.hard((-2, 60), (14, 50), (24, 55), (44, 38), (58, 28), (66, 20), (74, 26), (84, 22), (100, 38), (112, 44), (126, 56), (142, 48), (162, 60), (162, 98), (-2, 98)), 't', shade=0)
    p.patch(far, p.hard((66, 20), (74, 26), (70, 40), (78, 58), (70, 98), (162, 98), (162, 60), (142, 48), (126, 56), (112, 44), (100, 38), (84, 22), (80, 24), (74, 26)), 's')
    p.patch(far, p.hard((58, 28), (66, 20), (71, 24), (66, 29), (63, 27), (60, 31)), 'u')
    # trazos de lápiz en la ladera
    for x, y, n in ((44, 44, 7), (49, 42, 9), (40, 50, 6), (110, 50, 6), (105, 46, 7), (115, 54, 5), (22, 60, 5), (140, 54, 6)):
        p.line('u', (x, y), (x - n * 0.6, y + n), within=far)
    # bruma pálida en los bajos, solo a los lados
    for x0, x1, y in ((-4, 38, 64), (-4, 26, 68), (120, 164, 62), (132, 164, 67)):
        p.fill(p.oval((x0 + x1) / 2, y, (x1 - x0) / 2, 2.4), 'n', shade=0)
    for x, base, tall, w in ((8, 78, 34, 9), (24, 80, 26, 7), (38, 78, 18, 5), (150, 79, 36, 9), (134, 80, 27, 7), (121, 78, 17, 5)):
        pine(p, x, base, tall, w)
    rock = p.ground('rst', (-2, 80), (20, 78), (46, 76), (80, 74), (114, 76), (140, 79), (162, 80), shade=0)
    for x, y, n in ((12, 84, 6), (17, 84, 5), (22, 85, 6), (138, 84, 6), (144, 85, 5), (149, 84, 6), (34, 82, 4), (124, 82, 4)):
        p.line('u', (x, y), (x - n * 0.6, y + n), within=rock)
