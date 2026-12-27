"""La luna creciente abraza a la criatura sobre las agujas de una torre; el cielo tiene dibujado el signo menos."""

from ..card import both, motes
from ..scenes import murcielago_astral as home

PALETTE = {**home.PALETTE, 'f': '#5a4f94', 'l': '#cfc4ee'}
RAMPS = ('abcdef', 'rst', 'mln')


def spire(p, x, top, base, w):
    """Aguja de torre con su ventana encendida."""
    body = p.fill(p.rect(x - w, top + 16, x + w, base), 'rst', shade=0, shine=0)
    p.patch(body, p.rect(x - w, top, x - w + 1, base), 't')
    p.fill(p.hard((x - w - 2, top + 16), (x, top), (x + w + 2, top + 16)), 'rst', shade=0, shine=0)
    p.flat(p.hard((x - w - 2, top + 16), (x, top), (x - 1, top + 16)), 't')
    p.flat(p.rect(x - 1, top + 22, x, top + 26), 'l')
    p.px('m', (x - 1, top + 26), (x, top + 26))


def draw(p):
    p.sky(('a', 0), ('b', 30), ('c', 64), ('d', 86), sway=2.5)
    # la luna: un aro grande con el lado izquierdo lleno
    p.flat(p.oval(59.5, 62, 52, 52), 'c')
    p.flat(p.oval(59.5, 62, 48, 48), 'd')
    disc = p.oval(59.5, 62, 43, 43)
    moon = disc & ~p.oval(67.5, 66, 40.5, 40.5)
    p.flat(disc, 'a')
    p.fill(moon, 'mln', shade=0, shine=0)
    p.patch(moon, ~p.oval(63.5, 64, 42, 42), 'n')
    p.patch(moon, p.oval(66, 65.5, 40.5, 40.5), 'm')
    for x, y, r in ((31, 38, 2.2), (22, 56, 2), (43, 27, 1.6), (24, 74, 1.6)):
        p.patch(moon, p.oval(x, y, r, r), 'm')
    # nubes
    home.cloud(p, 8, 84, 24, 'de')
    home.cloud(p, 112, 78, 26, 'de')
    home.cloud(p, 104, 32, 17, 'cd')
    home.cloud(p, 2, 46, 14, 'cd')
    # constelaciones
    home.constellation(p, (8, 10), (16, 18), (12, 30), (4, 34))
    home.constellation(p, (92, 8), (102, 14), (112, 10), (115, 22), (102, 14))
    home.constellation(p, (47, 10), (72, 10))
    p.line('m', (50, 10), (69, 10))
    motes(p, 'f', 'n', (27, 8), (84, 16), (20, 24, 1), (100, 48), (109, 56, 1), (8, 62), (17, 70), (38, 5), (80, 4), (118, 42), (62, 26), (88, 60))
    spire(p, 8, 74, 110, 5)
    spire(p, 112, 68, 110, 5)
    spire(p, 98, 86, 110, 3)
    spire(p, 21, 86, 110, 3)
    # cornisa
    top = p.fill(p.rect(-2, 100, 121, 170), 'rst', shade=0)
    p.patch(top, p.rect(-2, 118, 121, 170), 'r')
    p.flat(p.rect(0, 117, 119, 117), 't')
    for x in (12, 34, 85, 107):
        p.flat(p.rect(x, 102, x, 116), 'r')
    for x in (4, 26, 48, 70, 92, 114):
        p.flat(p.rect(x, 119, x, 134), 's')
    p.flat(p.rect(0, 134, 119, 134), 's')
    for x in (-6, 102):
        p.fill(p.rect(x, 92, x + 23, 102), 'rst', shade=1)
