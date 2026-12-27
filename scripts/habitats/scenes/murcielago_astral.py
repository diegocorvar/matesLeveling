"""Noche índigo con luna creciente y constelaciones; una de ellas dibuja el signo menos."""

PALETTE = {
    'a': '#121231', 'b': '#19183d', 'c': '#22204b', 'd': '#2e2a5c', 'e': '#403a73',  # noche y nubes
    'r': '#1d1c33', 's': '#2b2a47', 't': '#403f62',  # cornisa
    'm': '#a99fd0', 'n': '#efe6ff', 'k': '#5a5590',
}
RAMPS = ('abcde', 'rst')


def cloud(p, x, y, w, tones):
    p.fill(p.blob((x - w, y), (x - w * 0.6, y - w * 0.2), (x - w * 0.2, y - w * 0.32), (x + w * 0.3, y - w * 0.2), (x + w * 0.7, y - w * 0.12), (x + w, y), (x + w * 0.4, y + w * 0.08), (x - w * 0.5, y + w * 0.08)), tones, shade=1)


def constellation(p, *points):
    for a, b in zip(points[:-1], points[1:]):
        p.line('k', a, b)
    p.px('n', *points)


def draw(p):
    p.sky(('a', 0), ('b', 20), ('c', 56), sway=2.5)
    # luna
    p.flat(p.oval(107, 27, 17, 17), 'c')
    moon = p.oval(107, 27, 12, 12) & ~p.oval(101.5, 24, 10.5, 10.5)
    p.fill(moon, 'mn', shade=2, sun=(-1, -0.4))
    cloud(p, 30, 58, 26, 'de')
    cloud(p, 134, 54, 26, 'de')
    cloud(p, 4, 44, 16, 'cd')
    cloud(p, 154, 66, 20, 'de')
    constellation(p, (10, 12), (18, 20), (30, 17), (36, 28), (28, 36), (18, 20))
    constellation(p, (142, 10), (150, 18), (146, 30))
    # el signo menos
    constellation(p, (48, 14), (64, 14))
    p.line('m', (50, 14), (62, 14))
    for x, y in ((82, 6), (86, 14), (4, 30), (42, 6), (74, 24), (134, 40), (44, 44), (118, 9), (22, 6), (130, 5), (156, 6), (40, 34)):
        p.px('m', (x, y))
    # cornisa de una torre
    top = p.fill(p.rect(-2, 78, 161, 98), 'rst', shade=0)
    p.patch(top, p.rect(-2, 91, 161, 98), 'r')
    for x in (14, 38, 122, 146):
        p.flat(p.rect(x, 80, x, 90), 'r')
    for x in (0, 26, 118, 144):
        p.fill(p.rect(x, 68, x + 15, 78), 'rst', shade=1)
