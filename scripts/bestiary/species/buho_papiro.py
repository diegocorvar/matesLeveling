"""Búho de Papiro: erudito de ojos ámbar. El joven se posa en un pergamino; el adulto es de papiro, runas y oro."""

from ..brush import curve, lerp, quill, shag, spark, wave, wing

NAME, RARITY, FLIES = 'Búho de Papiro', 'common', {3}
PALETTE = {
    'k': '#6e4229', 'd': '#a86f3e', 'm': '#d6a466', 'l': '#f3d9a0', 'w': '#fff8e4',
    'n': '#3a2230', 'a': '#ffb81f', 'g': '#d9742a', 'i': '#5f7fb8',
}
RAMPS = ('kdmlw', 'ga')
# el adulto: papiro claro y oro
PALETTES = {3: {**PALETTE, 'k': '#8a5236', 'd': '#c98f52', 'm': '#ecc68a', 'l': '#fae5b4', 'w': '#fffdf2'}}


def gaze(p, x, y, f, gap, big=True):
    """Ojos ámbar enormes, con aro y brillo."""
    for side in (-1, 1):
        ex = x + side * gap - 2
        if f == 3:
            p.line('k', (ex, y + 3), (ex + 1, y + 4), (ex + 3, y + 4), (ex + 4, y + 3))
        elif big:
            p.stamp(ex, y, '.aaa.\nannwa\nannna\nannna\n.aaa.')
        else:
            p.stamp(ex, y, 'aaaaa\naanwa\naanna\n.aaa.')


def face(p, x, y, f, k=1.0, big=True):
    """Cabeza ancha de frente: disco claro en dos lóbulos, frente en pico y pico de ámbar."""
    skull = p.fill(p.blob((x - 10.4 * k, y), (x - 7.4 * k, y - 7 * k), (x, y - 8 * k), (x + 7.4 * k, y - 7 * k), (x + 10.4 * k, y), (x + 7 * k, y + 7 * k), (x, y + 8.2 * k), (x - 7 * k, y + 7 * k)), 'dml', shade=2, shine=1)
    p.patch(skull, p.oval(x - 4.4 * k, y + 0.8 * k, 5 * k, 5.4 * k) | p.oval(x + 4.4 * k, y + 0.8 * k, 5 * k, 5.4 * k), 'w')
    p.patch(skull, p.hard((x - 3 * k, y - 9 * k), (x + 3 * k, y - 9 * k), (x + 0.4, y + 1)), 'd')
    gaze(p, x, round(y - 2 * k), f, round(4.4 * k), big)
    top = round(y + 2.6 * k)
    p.stamp(x - 1, top, 'aaa\naag\n.g.')
    return skull


def toes(p, x, y=60):
    p.line('a', (x - 1, y), (x + 3, y))
    p.px('a', (x, y - 1), (x + 1, y - 1), (x + 2, y - 1))
    p.px('g', (x, y), (x + 2, y))


def flecks(p, body, spots):
    for x, y in spots:
        p.px('d', (x, y), (x + 1, y + 1), (x + 2, y), within=body)


def stage1(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # bola de plumón, casi toda cabeza
    toes(p, 26)
    toes(p, 35)
    with p.at(0, b):
        body = p.fill(p.hard(shag(curve((22, 56), (21, 49), (26, 44)), 1, 2.6, -0.2), curve((38, 44), (43, 49), (42, 56)), curve((37, 59), (27, 59))), 'dml', shade=2, shine=1)
        p.patch(body, p.blob((26, 49), (38, 49), (38, 55), (32, 58), (26, 55)), 'l')
        flecks(p, body, ((28, 53), (33, 53)))
        for side in (0, 1):
            with p.mirror(32) if side else p.at():
                # alitas que se despegan al respirar
                p.fill(p.hard((23, 46), (26, 49), shag(curve((25, 54), (20, 57 - s), (17, 55 - s)), 1.2, 2.4, 0), (19, 49)), 'dm', shade=1)
        for side in (-1, 1):
            p.fill(p.hard((32 + side * 5, 32.4), (32 + side * 11, 28), (32 + side * 11, 36)), 'dm', shade=1)
        face(p, 32, 40, f, 1.1)
        # mechón despeinado
        p.stamp(31, 29, '.l.\nl.l')


def scroll(p, y, f):
    """Pergamino enrollado que hace de percha, con sus dos volutas."""
    sheet = p.fill(p.hard((9, y), (55, y), (55, y + 8), (9, y + 8)), 'mlw', shade=2, shine=2)
    for x in (15, 20, 43, 48):
        p.line('i', (x, y + 4), (x + 2, y + 4), within=sheet)
    p.fill(p.hard((29, y), (35, y), (35, y + 8), (29, y + 8)), 'ga', shade=2)
    for x in (9, 55):
        p.fill(p.oval(x, y + 4, 3.8, 4.6), 'dl', shade=1)
        p.stamp(x - 2, y + 2, '.ddd\nd..d\nd.dd\nd...\n.ddd')


def stage2(p, f):
    b, s = (0, 0, 1, 1)[f], wave(f)
    # posado en su pergamino, con las alas caídas como una capa
    for tip in ((27, 56), (37, 56), (32, 58)):
        quill(p, 'kd', (32, 46), tip, 2.6)
    scroll(p, 52, f)
    with p.at(0, b):
        for side in (0, 1):
            with p.mirror(32) if side else p.at():
                cape = p.fill(p.hard((27, 28), (28, 40), shag(curve((25, 47), (17, 50 - s), (9.4, 47 - s)), 2, 3.4, 0.1), curve((9.4, 47 - s), (12, 38), (18, 31))), 'kd', shade=2)
                p.patch(cape, p.hard((27, 27), (28, 36), shag(curve((25, 41), (19, 43 - s * 0.6), (13, 41 - s * 0.6)), 1.6, 3, 0.1), curve((13, 41 - s * 0.6), (15, 34), (19, 29))), 'm')
        body = p.fill(p.hard(curve((23, 44), (22, 36), (25, 28)), curve((39, 28), (42, 36), (41, 44)), curve((37, 52), (32, 53), (27, 52))), 'dml', shade=2, shine=1)
        p.patch(body, p.blob((26, 32), (38, 32), (39, 42), (32, 51), (25, 42)), 'l')
        flecks(p, body, ((27, 36), (31, 36), (35, 36), (29, 40), (33, 40), (31, 44)))
        # orejas barridas hacia fuera
        for side in (-1, 1):
            quill(p, 'dm', (32 + side * 6, 17), (32 + side * 16, 9 + s * 0.4), 2.8)
        face(p, 32, 22, f, 1.06, False)
    for x in (26, 35):
        p.fill(p.oval(x + 1, 50.6, 2.6, 2), 'dm', shade=0)
        toes(p, x, 53)


def stage3(p, f):
    b, s = (0, 1, 1, 0)[f], wave(f)
    lift = (0, 2, 0, -2)[f]
    # cola de abanico con puntas claras
    for tip in ((19, 54), (45, 54), (25, 58), (39, 58), (32, 60)):
        quill(p, 'kd', (32, 43 + b), (tip[0], tip[1] + s * 0.4), 2.8)
        p.patch(p.grid != '', p.oval(tip[0], tip[1], 2.6, 2.6), 'w')
    for side in (0, 1):
        with p.mirror(32) if side else p.at():
            tips = ((9, 5 + lift), (4, 9 + lift), (2, 15 + lift), (1.6, 22 + lift), (2.4, 29 + lift), (5, 36 + lift), (10, 42 + lift * 0.6))
            wing(p, (26, 31 + b), (15, 17 + lift), tips, ((17, 45), (25, 45 + b)), 'dm', 'd', 'l', w=3.3, lead_w=1.5, depth=2, grain=False)
            blade = p.grid != ''
            for x, y in tips:
                p.patch(blade, p.oval(x + (15 - x) * 0.12, y + (22 - y) * 0.12, 3, 3), 'w')
            # franja lisa de papiro, escrita con runas de oro
            hub = (21, 25 + lift * 0.5)
            p.patch(blade, p.hard([lerp(hub, t, 0.78) for t in tips], [lerp(hub, t, 0.4) for t in tips[::-1]]), 'l')
            for i, art in ((1, 'g.g\nggg\n.g.\n.g.'), (3, 'gg.\n.gg\ngg.'), (5, '.g.\nggg\ng.g')):
                x, y = lerp(hub, tips[i], 0.6)
                p.stamp(round(x) - 1, round(y) - 1, art, within=blade)
    with p.at(0, b):
        body = p.fill(p.hard(curve((23, 42), (22, 34), (26, 27)), curve((38, 27), (42, 34), (41, 42)), curve((37, 49), (32, 51), (27, 49))), 'dml', shade=2, shine=1)
        p.patch(body, p.blob((26, 32), (38, 32), (38, 42), (32, 49), (26, 42)), 'w')
        flecks(p, body, ((28, 42), (33, 42), (31, 45)))
        # garras libres
        for x in (27, 37):
            p.fill(p.tube((x, 46, 3), (x, 50, 2), curved=False), 'ml', shade=1)
            for dx in (-2, 0, 2):
                p.line('a', (x, 52), (x + dx, 53), (x + dx, 55 - abs(dx) * 0.5))
                p.px('n', (x + dx, 56 - abs(dx) * 0.5))
        # corona de penachos: tres por lado, altos y curvos
        for side in (-1, 1):
            for dx, y, w, tones in ((15, 9.4, 2, 'dm'), (11, 4, 2.4, 'dm'), (5.4, 2.4, 2.2, 'ml')):
                quill(p, tones, (32 + side * 4, 17), (32 + side * dx, y + s * 0.4), w)
        face(p, 32, 21, f, 1.06, False)
        p.fill(p.hard((32, 8), (34.4, 12), (32, 16.4), (29.6, 12)), 'ga', shade=1, seam=False)
        # manto con gema de ámbar
        p.fill(p.hard((21.6, 30), (25, 29), (32, 31.4), (39, 29), (42.4, 30), (39, 35), (32, 38.4), (25, 35)), 'ga', shade=1)
        p.stamp(30, 32, '.ggg.\ngwaag\ngaaag\n.gag.\n..g..')
    # chispas de oro en arco
    for i, (x, y) in enumerate(((12, 53), (18, 58), (46, 58), (52, 53))):
        if (i + f) % 2:
            spark(p, x, y, 'a', 'w')
        else:
            p.px('a', (x, y))
