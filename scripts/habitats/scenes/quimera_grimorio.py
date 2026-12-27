"""Cámara del Grimorio: lomos de libros gigantes, velas y polvo mágico en las orillas."""

from ..canvas import candle

PALETTE = {
    'a': '#1c151d', 'b': '#271b22', 'c': '#38252a', 'd': '#503431',  # cámara
    'h': '#2e2226', 'i': '#3f2c2c', 'j': '#6b4a3c',  # madera
    'k': '#3a2030', 'l': '#5a2f3c', 'm': '#7e4548',  # lomo vino
    'n': '#1f3338', 'o': '#2e4c50', 'p': '#46696a',  # lomo petróleo
    'q': '#46371f', 'r': '#6b5230', 's': '#94764a',  # lomo ocre y oros
    'w': '#d9c49a', 'f': '#f0a94a', 'g': '#fff0c0', 'z': '#8fd3c8',
}
RAMPS = ('abcd', 'hij', 'klm', 'nop', 'qrs')


def book(p, x, y, w, base, tones, mark=''):
    """Lomo gigante: redondo, con nervios dorados y una marca."""
    spine = p.fill(p.hard((x - 0.5, base), (x - 0.5, y + 2), (x + 2, y - 0.5), (x + w - 3, y - 0.5), (x + w - 0.5, y + 2), (x + w - 0.5, base)), tones, shade=0)
    p.patch(spine, p.rect(x, y, x + 1, base), tones[2])
    p.patch(spine, p.rect(x + w - 3, y, x + w - 1, base), tones[0])
    for at in (5, 8, base - y - 9, base - y - 6):
        p.patch(spine, p.rect(x, y + at, x + w - 2, y + at), 's')
    if mark:
        p.stamp(round(x + w / 2 - 3), round((y + base) / 2 - 4), mark.replace('x', 's'), within=spine)


INFINITY = '.xx.xx.\nx..x..x\n.xx.xx.'
DELTA = '...x...\n..x.x..\n.x...x.\nxxxxxxx'
ROOT = '...xxxx\n...x...\nx..x...\n.x.x...\n..xx...\n...x...'


def draw(p):
    p.sky(('b', 0))
    p.glow(40, 58, (34, 22, 12), 'bcd')
    p.glow(121, 56, (34, 22, 12), 'bcd')
    p.flat(p.hard((52, 76), (50, 34), (58, 18), (80, 10), (102, 18), (110, 34), (108, 76)), 'a')
    # estante de arriba, lejos
    p.fill(p.rect(-2, 13, 161, 15), 'hij', shade=1)
    for x, w, top, tones in ((44, 6, 3, 'klm'), (51, 5, 1, 'nop'), (57, 7, 4, 'qrs'), (65, 5, 2, 'klm'), (71, 6, 3, 'nop'), (84, 7, 2, 'klm'), (92, 5, 4, 'qrs'), (98, 6, 1, 'nop'), (105, 6, 3, 'klm'), (112, 5, 2, 'qrs')):
        p.fill(p.rect(x, top, x + w - 1, 12), tones[:2], shade=0)
        p.flat(p.rect(x + w - 1, top, x + w - 1, 12), tones[0])
    for x, y, w, tones, mark in ((-4, 6, 15, 'klm', ''), (11, 14, 13, 'nop', DELTA), (24, 24, 12, 'qrs', '')):
        book(p, x, y, w, 80, tones, mark)
    for x, y, w, tones, mark in ((148, 8, 16, 'nop', ''), (135, 16, 13, 'klm', ROOT), (124, 26, 11, 'qrs', '')):
        book(p, x, y, w, 80, tones, mark)
    floor = p.ground('hij', (-2, 77), (162, 77), shade=0)
    p.patch(floor, p.rect(0, 91, 159, 95), 'h')
    # velas en libros acostados
    for x in (43, 117):
        p.fill(p.rect(x - 7, 76, x + 7, 80), 'klm' if x < 80 else 'nop', shade=1)
        p.flat(p.rect(x - 6, 78, x + 7, 78), 'w')
        candle(p, x, 75, 11 if x < 80 else 15, 'sw', 'fg')
    for x, y, tone in ((40, 44, 'z'), (46, 30, 'g'), (37, 20, 'z'), (120, 40, 'g'), (114, 26, 'z'), (122, 20, 'g'), (55, 22, 'z'), (104, 22, 'g'), (8, 84, 'z'), (150, 85, 'g'), (24, 86, 'g'), (136, 87, 'z')):
        p.px(tone, (x, y))
