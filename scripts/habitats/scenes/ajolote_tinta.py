"""Estanque de tinta dentro de un tintero de piedra: nenúfares, pluma y gotas que suben brillando."""

PALETTE = {
    'a': '#121a35', 'b': '#17223f', 'c': '#1c2b4b',  # noche
    'e': '#123244', 'f': '#184257', 'g': '#23586c',  # tinta
    'r': '#262c42', 's': '#363e58', 't': '#4b5573',  # piedra
    'v': '#1d4a4a', 'w': '#2b6660', 'x': '#428577',  # hojas
    'p': '#8b6fae', 'o': '#5fb4c4', 'q': '#b6e6e4',  # flor y gotas
}
RAMPS = ('abc', 'efg', 'rst', 'vwx')


def lily(p, x, y, w):
    """Hoja de nenúfar con su muesca."""
    leaf = p.fill(p.oval(x, y, w, w * 0.3), 'vwx', shade=1, shine=1)
    p.flat(leaf & p.hard((x, y), (x + w * 0.5, y - 4), (x + w, y - 4), (x + w * 0.9, y - 1)), 'f')


def drop(p, x, y, big=False):
    if big:
        p.stamp(x - 1, y - 3, '.o.\n.o.\noqo\noqo\n.o.')
    else:
        p.px('o', (x, y - 1), (x, y), (x, y + 1))
        p.px('q', (x, y))


def draw(p):
    p.sky(('a', 0), ('b', 14), ('c', 40))
    # la boca del tintero, al fondo: el cielo se ve por el hueco
    p.fill(p.everywhere() & ~p.oval(79.5, 34, 72, 40), 'rst', shade=0, shine=0)
    p.flat(p.oval(79.5, 34, 72, 40) & ~p.oval(79.5, 32, 69, 38), 'r')
    # tinta
    ink = p.fill(p.hard((-2, 58), (162, 58), (162, 98), (-2, 98)), 'efg', shade=0, shine=1)
    for x0, x1, y in ((4, 30, 65), (124, 152, 62), (12, 26, 72), (134, 156, 74), (34, 46, 60), (112, 122, 66)):
        p.flat(p.rect(x0, y, x1, y) & ink, 'g')
    # tintero chico con su pluma
    p.fill(p.tube((26, 50, 1), (21, 32, 2.6), (13, 14, 1), curved=True), 'st', shade=1)
    p.fill(p.blob((18, 62), (17, 53), (23, 49), (33, 49), (39, 53), (38, 62)), 'rst', shade=2)
    p.fill(p.rect(23, 45, 33, 49), 'rst', shade=1)
    lily(p, 18, 78, 14)
    lily(p, 45, 67, 8)
    lily(p, 121, 67, 11)
    lily(p, 146, 80, 13)
    p.fill(p.blob((117, 65), (119, 59), (123, 56), (127, 59), (129, 65)), 'p', shade=0)
    p.fill(p.blob((121, 65), (121, 59), (123, 55), (125, 59), (125, 65)), 'p', shade=0)
    p.px('q', (123, 58), (123, 59), (120, 61), (126, 61))
    # piedra plana donde descansa
    p.fill(p.blob((34, 86), (42, 78), (62, 75), (98, 75), (118, 78), (126, 86), (124, 100), (36, 100)), 'rst', shade=3)
    for x, y, big in ((50, 34, True), (111, 42, True), (54, 16, False), (108, 20, False), (34, 40, False), (128, 24, False), (66, 9, False), (96, 12, True), (143, 44, False)):
        drop(p, x, y, big)
