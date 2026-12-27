"""La página que arde: el papel se abre en una grieta de fuego, y las notas tachadas suben hechas ceniza dorada."""

from ..canvas import curve, shag
from ..card import motes
from ..scenes import fenix_margen as home

PALETTE = {**home.PALETTE, 'h': '#1a0f18', 'i': '#a8472f', 'j': '#d9722f'}
RAMPS = ('habcdeij', 'pqrs', 'uvw', 'fg')


def flame(p, x, base, tall, w, tones, lean=0):
    """Lengua de fuego en capas."""
    for i, tone in enumerate(tones):
        k = 1 - i * 0.28
        h, r = tall * k, w * k
        tip = x + lean * k
        p.flat(p.hard(curve((x - r, base), (x - r * 0.9, base - h * 0.3), (x - r * 0.35 + lean * 0.3 * k, base - h * 0.62), (tip, base - h)),
                      curve((tip, base - h), (x + r * 0.55 + lean * 0.3 * k, base - h * 0.55), (x + r, base - h * 0.25), (x + r, base))), tone)


def draw(p):
    p.sky(('b', 0), ('a', 20), ('b', 74), ('c', 88), sway=2.4)
    # la claridad del fuego sube por detrás del papel
    for y, r, tone in ((30, 40, 'c'), (26, 30, 'd'), (20, 20, 'e'), (14, 11, 'i')):
        p.flat(p.oval(59.5, y - 14, r, r), tone)
    # papel mordido por el fuego a los dos lados: se cierra arriba y abajo
    left = curve((34, -3), (30, 12), (22, 26), (26, 40), (17, 56), (22, 72), (16, 88), (24, 112))
    right = curve((96, 112), (104, 90), (98, 74), (103, 58), (94, 42), (99, 28), (90, 12), (85, -3))
    for edge, corner in ((left, [(-2, 112), (-2, -3)]), (right, [(122, -3), (122, 112)])):
        side = 1 if edge is left else -1
        p.flat(p.hard(shag([(x + 5 * side, y) for x, y in edge], -3, 6, 0.3), corner), 'i')
        p.flat(p.hard(shag([(x + 3 * side, y) for x, y in edge], -2.6, 5, 0.2), corner), 'j')
        p.flat(p.hard(shag([tuple(q) for q in edge], -2.4, 5, 0.2), corner), 'p')
        page = p.hard(shag([(x - 3 * side, y) for x, y in edge], -2, 5, 0.2), corner)
        p.flat(page, 'q')
        p.flat(p.hard([(x - 8 * side, y) for x, y in edge], corner) & page, 'r')
        p.patch(page, p.rect(11, 0, 11, 111) if side == 1 else p.rect(108, 0, 108, 111), 'm')
        x = -2 if side == 1 else 111
        home.notes(p, page, x, [(y, n, n % 3 == 0) for y, n in ((8, 11), (14, 9), (20, 12), (32, 10), (38, 9), (50, 11), (56, 12), (68, 9), (74, 10), (86, 12))])
    # hojas sueltas que vuelan
    for x, y, turn in ((40, 14, 1), (76, 20, -1), (62, 34, 1)):
        p.fill(p.hard((x, y), (x + 9, y - 3 * turn), (x + 11, y + 4), (x + 2, y + 7)), 'pqr', shade=1, shine=0)
        p.line('n', (x + 3, y + 2), (x + 8, y + 2 - turn))
        p.px('f', (x, y), (x + 11, y + 4), (x + 10, y + 5))
    # detrás de la criatura, humo oscuro
    p.flat(p.blob((30, 104), (28, 76), (34, 56), (48, 46), (59.5, 43), (72, 46), (86, 56), (92, 76), (90, 104)), 'h')
    p.flat(p.ring(59.5, 78, 36, 1.2, 60, 120), 'c')
    # llamas en el suelo, a los lados
    for x, tall, w, lean in ((6, 38, 9, 3), (19, 24, 7, -2), (113, 42, 9, -3), (100, 26, 7, 2)):
        flame(p, x, 106, tall, w, 'ijfg', lean)
    ash = p.ground('uvw', (-2, 104), (18, 102), (38, 98), (60, 99), (82, 98), (102, 102), (122, 104), shade=0)
    p.patch(ash, p.rect(0, 126, 119, 167), 'u')
    for x, y in ((8, 108), (16, 112), (27, 108), (93, 109), (104, 112), (112, 107), (22, 119), (98, 120), (40, 122), (78, 121)):
        p.px('j', (x, y), (x + 1, y), (x + 2, y))
        p.px('f', (x + 1, y))
    motes(p, 'f', 'g', (32, 60, 1), (88, 62, 1), (36, 42), (84, 38, 1), (48, 30), (54, 12, 1), (70, 8), (46, 4), (30, 84), (90, 88), (64, 22), (34, 24), (80, 6), (28, 50))
