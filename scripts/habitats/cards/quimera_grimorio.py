"""El Grimorio abierto en lo alto derrama su luz por la cámara; a los lados, torres de libros y velas."""

from ..canvas import candle, curve
from ..card import both, motes
from ..scenes import quimera_grimorio as home

PALETTE = {**home.PALETTE, 'e': '#6d4438', 'x': '#b45a78', 'y': '#5fa79c'}
RAMPS = ('abcde', 'hij', 'klm', 'nop', 'qrsw')


def draw(p):
    p.sky(('b', 0))
    # la luz del libro
    p.glow(59.5, 34, (54, 42, 30), 'cde')
    p.flat(p.hard((34, 30), (85, 30), (100, 104), (19, 104)), 'c')
    p.flat(p.hard((28, 104), (31, 66), (42, 50), (77, 50), (88, 66), (91, 104)), 'a')

    # torres de libros
    for x, y, w, tones, mark in ((-5, 30, 14, 'klm', home.ROOT), (9, 46, 11, 'nop', home.DELTA), (18, 66, 8, 'qrs', '')):
        home.book(p, x, y, w, 104, tones, mark)
    for x, y, w, tones, mark in ((111, 26, 14, 'nop', home.DELTA), (100, 44, 11, 'klm', home.INFINITY), (93, 64, 8, 'qrs', '')):
        home.book(p, x, y, w, 104, tones, mark)
    for x0, x1, y, tones in ((-2, 15, 24, 'nop'), (0, 12, 18, 'qrs'), (-2, 10, 12, 'klm'), (105, 121, 20, 'klm'), (108, 121, 14, 'qrs'), (106, 119, 8, 'nop')):
        p.fill(p.rect(x0, y, x1, y + 5), tones, shade=1)
        p.flat(p.rect(x0 + 1, y + 2, x1 - 1, y + 2), 'w')

    # el Grimorio: dos páginas abiertas, tapas y lomo, visto desde abajo. Queda bajo el nombre de la carta
    with p.at(0, 10):
        grimoire(p)
    # hojas que caen del libro
    for x, y, t in ((27, 56, 1), (87, 52, -1), (91, 66, 1)):
        p.fill(p.hard((x, y), (x + 6, y - 2 * t), (x + 7, y + 3), (x + 1, y + 5)), 'sw', shade=1)
    chamber(p)


def grimoire(p):
    def half():
        p.fill(p.hard(curve((60, 36), (46, 30), (30, 30), (18, 36)), (16, 22), curve((18, 12), (32, 6), (48, 7), (60, 14))), 'klm', shade=2)
        page = p.fill(p.hard(curve((60, 32), (47, 26), (33, 26), (22, 31)), curve((20, 14), (33, 8), (48, 9), (60, 16))), 'rsw', shade=2, shine=2)
        p.swap(page, s='w')
        for y, a, b in ((14, 30, 50), (18, 27, 45), (22, 30, 51)):
            p.line('s', (a, y - 1), ((a + b) / 2, y - 2), (b, y))
    both(p, half)
    p.fill(p.hard((59, 14), (60.5, 14), (60.5, 35), (59, 35)), 'r', shade=0)


def chamber(p):
    floor = p.ground('hij', (-2, 101), (122, 101), shade=0)
    p.patch(floor, p.rect(0, 126, 119, 167), 'h')
    for y in (112, 126):
        p.flat(p.rect(0, y, 119, y), 'h')
    # círculo de invocación en la tarima
    p.flat(p.ring(59.5, 109, 46, 1.6, squash=0.2) & floor, 's')
    p.flat(p.ring(59.5, 109, 40, 1.4, squash=0.2) & floor, 'r')
    for x, tall in ((22, 14), (97, 18), (6, 22), (113, 13)):
        p.fill(p.rect(x - 6, 104, x + 6, 108), 'klm' if x < 60 else 'nop', shade=1)
        p.flat(p.rect(x - 5, 106, x + 6, 106), 'w')
        candle(p, x, 103, tall, 'sw', 'fg')
    motes(p, 'y', 'z', (30, 60, 1), (88, 74), (38, 44), (28, 88), (16, 38, 1), (104, 38), (72, 46), (48, 46))
    motes(p, 'x', 'g', (91, 62, 1), (34, 76), (26, 52), (80, 50, 1), (92, 90), (59, 14, 1), (32, 10), (90, 8), (102, 14), (18, 8, 1))
