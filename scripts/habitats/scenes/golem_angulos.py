"""Ruinas trazadas con escuadra: bloques en ángulo, un transportador de piedra y líneas de energía."""

from ..canvas import polar, slab

PALETTE = {
    'a': '#141825', 'b': '#1a1f2f', 'c': '#232a3d',  # noche
    'r': '#222837', 's': '#30384a', 't': '#434d62', 'u': '#5c677d',  # pizarra
    'k': '#1c212e', 'l': '#2a3040', 'm': '#3e4659',  # suelo
    'g': '#343c78', 'h': '#7c8bff',
}
RAMPS = ('abc', 'rstu', 'klm')


def draw(p):
    p.sky(('a', 0), ('b', 22), ('c', 48))
    # transportador: medio disco con sus marcas, detrás de todo
    half = p.oval(79.5, 70, 58, 58) & p.rect(0, 0, 159, 70)
    p.fill(half, 'rst', shade=0)
    p.flat(p.oval(79.5, 70, 48, 48) & p.rect(0, 0, 159, 70), 'b')
    p.flat(p.oval(79.5, 70, 46, 46) & p.rect(0, 0, 159, 70), 'a')
    for turn in range(15, 166, 15):
        p.line('u' if turn % 45 == 0 else 't', polar(79.5, 70, 51, turn), polar(79.5, 70, 56 if turn % 45 else 57, turn))
    # escuadras y bloques derrumbados
    p.fill(p.hard((-2, 80), (-2, 26), (12, 14), (24, 80)), 'rst', shade=0)
    p.patch(p.hard((-2, 80), (-2, 26), (12, 14), (24, 80)), p.hard((12, 14), (24, 80), (14, 80)), 'r')
    p.fill(p.hard((162, 80), (162, 34), (150, 20), (134, 80)), 'rst', shade=0)
    p.patch(p.hard((162, 80), (162, 34), (150, 20), (134, 80)), p.hard((150, 20), (162, 34), (162, 80), (152, 80)), 'r')
    slab(p, 18, 56, 36, 80, 'rst')
    slab(p, 28, 66, 46, 82, 'stu')
    slab(p, 124, 60, 142, 80, 'rst')
    p.fill(p.hard((112, 82), (120, 64), (134, 70), (130, 84)), 'stu', shade=1)
    # energía: siempre en ángulos rectos o de 45°
    for path in (((6, 80), (6, 48), (12, 42), (12, 28)), ((27, 80), (27, 62), (32, 62)), ((150, 80), (150, 52), (145, 47), (145, 36)), ((131, 80), (131, 66), (137, 66))):
        p.line('g', *path)
    p.px('h', (12, 28), (12, 29), (6, 48), (6, 49), (32, 62), (31, 62), (145, 36), (145, 37), (150, 52), (150, 53), (137, 66), (136, 66))
    floor = p.ground('klm', (-2, 78), (162, 78), shade=0)
    # losas que salen de un vértice
    for x in (-60, -10, 30, 130, 170, 220):
        p.line('k', (80 + (x - 80) * 0.45, 78), (x, 97), within=floor)
    p.line('g', (0, 92), (24, 92), (28, 88), (40, 88), within=floor)
    p.line('g', (159, 92), (136, 92), (132, 88), (120, 88), within=floor)
    p.px('h', (40, 88), (39, 88), (120, 88), (121, 88))
