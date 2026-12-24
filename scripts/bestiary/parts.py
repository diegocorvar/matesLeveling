"""Piezas que comparten varias bestias: ojos, garras, plumas, membranas, cristales y llamas."""

from math import hypot

from .engine import polar, spline, wave


def eye(c, x, y, f, art, shut=None, flip=False):
    """Ojo a mano; en el cuadro 4 parpadea. shut: dibujo cerrado (por defecto, una raya)."""
    if f == 3:
        width = len(art.split('\n')[0])
        c.stamp(x, y + (0 if shut else art.count('\n') // 2), shut or 'k' * width, flip)
    else:
        c.stamp(x, y, art, flip)


def paw(c, ramp, x, y=60, w=4.5, h=4, toes=2, claw=None):
    """Pie de planta plana con los dedos separados por una línea. x: centro; y: fila de la línea."""
    c.poly(ramp, [(x - w, y), (x - w, y - h * 0.55), (x - w + 1.6, y - h), (x + w - 1.2, y - h), (x + w, y - h * 0.6), (x + w, y)], bevel=2)
    for i in range(toes):
        tx = round(x - w + 1 + (i + 1) * (2 * w - 1.5) / (toes + 1))
        c.line('k', (tx, y - 2), (tx, y - 1))
    if claw:
        for i in range(toes + 1):
            tx = round(x - w + 0.5 + i * (2 * w - 1.5) / (toes + 1))
            c.px(claw, (tx, y - 1))


def leg(c, skin, *points, foot=None, **kw):
    """Pata de tramos (x, y, radio) con su pie; foot: argumentos de paw() más allá del centro."""
    c.tube(skin, points, curve=False)
    if foot is not False:
        kw = {'w': points[-1][2] + 2, **kw}
        c_ramp = kw.pop('ramp', skin)
        paw(c, c_ramp, points[-1][0] + kw.pop('shift', -0.8), **kw)


def blade(c, ramp, root, tip, w, belly=0.45, **kw):
    """Hoja que va de root a tip: pluma o mechón. Ancha en `belly` y con la punta afilada."""
    (x, y), (tx, ty) = root, tip
    size = hypot(tx - x, ty - y) or 1
    nx, ny = -(ty - y) / size * w, (tx - x) / size * w
    mx, my = x + (tx - x) * belly, y + (ty - y) * belly
    ex, ey = x + (tx - x) * 0.86, y + (ty - y) * 0.86
    return c.poly(ramp, [(x + nx * 0.6, y + ny * 0.6), (mx + nx, my + ny), (ex + nx * 0.62, ey + ny * 0.62), (tx, ty),
                         (ex - nx * 0.62, ey - ny * 0.62), (mx - nx, my - ny), (x - nx * 0.6, y - ny * 0.6)], bevel=2.5, **kw)


def skin_wing(c, skin, bone, root, wrist, tips, hip, scallop=0.34):
    """Ala de murciélago: membrana recortada entre los dedos, y los dedos por encima."""
    shape = [root, wrist, tips[0]]
    for a, b in zip(tips, [*tips[1:], hip]):
        mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
        shape += [(mx + (wrist[0] - mx) * scallop, my + (wrist[1] - my) * scallop), b]
    mask = c.poly(skin, shape, bevel=3)
    for tip in tips[1:]:
        c.line('k', wrist, tip, within=mask)
    c.tube(bone, [(*root, 1.6), (*wrist, 1.5)], curve=False)
    c.tube(bone, [(*wrist, 1.4), (*tips[0], 0.6)], curve=False)
    return mask


def crystal(c, root, tip, w, light, dark, shine='w'):
    """Prisma de dos caras: una clara y una oscura, partidas por la arista."""
    (x, y), (tx, ty) = root, tip
    size = hypot(tx - x, ty - y) or 1
    ux, uy = (tx - x) / size, (ty - y) / size
    nx, ny = -uy * w, ux * w
    if nx > 0 or (nx == 0 and ny > 0):
        nx, ny = -nx, -ny
    sx, sy = tx - ux * w * 1.5, ty - uy * w * 1.5
    mask = c.poly('k' + dark, [(x + nx * 0.7, y + ny * 0.7), (sx + nx, sy + ny), (tx, ty), (sx - nx, sy - ny), (x - nx * 0.7, y - ny * 0.7)])
    c.poly('k' + light, [(x + nx, y + ny), (sx + nx * 1.4, sy + ny * 1.4), (tx, ty), (sx + nx * 0.1, sy + ny * 0.1), (x + nx * 0.1, y + ny * 0.1)], within=mask)
    if shine and size > 7:
        c.line(shine, (x + ux * size * 0.45 + nx * 0.6, y + uy * size * 0.45 + ny * 0.6), (sx + nx * 0.6, sy + ny * 0.6), within=mask)
    return mask


def flame(c, ramp, root, tip, w, f=0, phase=0.0, curl=0.0):
    """Lengua de fuego de borde duro, con la punta que se mece."""
    (x, y), (tx, ty) = root, tip
    size = hypot(tx - x, ty - y) or 1
    nx, ny = -(ty - y) / size, (tx - x) / size
    sway = wave(f, phase, 1.4) + curl
    mx, my = (x + tx) / 2 + nx * sway, (y + ty) / 2 + ny * sway
    ex, ey = tx - nx * sway, ty - ny * sway
    return c.poly(ramp, [(x + nx * w * 0.8, y + ny * w * 0.8), (mx + nx * w, my + ny * w), (ex, ey), (mx - nx * w, my - ny * w),
                         (x - nx * w * 0.8, y - ny * w * 0.8)], smooth=True, bevel=2.5)


def horn(c, ramp, *points, rings=0):
    """Cuerno curvo que acaba en punta, con anillos marcados."""
    c.tube(ramp, points)
    for i in range(rings):
        t = (i + 1) / (rings + 1.5) * (len(points) - 1)
        a, b = points[int(t)], points[min(int(t) + 1, len(points) - 1)]
        x, y, r = (a[j] + (b[j] - a[j]) * (t - int(t)) for j in range(3))
        size = hypot(b[0] - a[0], b[1] - a[1]) or 1
        nx, ny = -(b[1] - a[1]) / size, (b[0] - a[0]) / size
        c.line('k', (x, y), (x + nx * r, y + ny * r))


def twinkle(c, x, y, color, core):
    """Destello de cinco píxeles: nada de puntos sueltos."""
    c.stamp(round(x) - 1, round(y) - 1, f'.{color}.\n{color}{core}{color}\n.{color}.')



def serpent(c, ramp, belly, points, over=(), side=1, ticks=0, steps=10):
    """
    Cuerpo de serpiente con vientre de placas. over: tramos (de 0 a 1) que pasan por encima de otros.
    side: hacia qué lado del camino mira el lomo. ticks: placas del vientre.
    """
    path = [tuple(p) for p in spline(points, steps)]
    last = len(path) - 1

    def normal(i):
        (x1, y1, _), (x2, y2, _) = path[max(i - 1, 0)], path[min(i + 1, last)]
        size = hypot(x2 - x1, y2 - y1) or 1
        return (y2 - y1) / size * side, -(x2 - x1) / size * side

    def skin(first, end, seam):
        a, z = round(first * last), max(round(end * last), round(first * last) + 1)
        mask = c.tube(ramp, path[a:z + 1], curve=False, seam=seam)
        if not belly:
            return
        under = [(i, x - normal(i)[0] * r * 0.78, y - normal(i)[1] * r * 0.78, r) for i, (x, y, r) in enumerate(path) if a <= i <= z and r > 2.2]
        if len(under) < 2:
            return
        band = c.tube(belly, [(x, y, r * 0.5) for _, x, y, r in under], curve=False, within=mask)
        for i, x, y, r in under:
            if ticks and i % ticks == 0:
                nx, ny = normal(i)
                c.line(ramp[1], (x + nx * r * 0.5, y + ny * r * 0.5), (x - nx * r * 0.4, y - ny * r * 0.4), within=band)

    skin(0, 1, 'line')
    for first, end in over:
        skin(first, end, 'line')
        # borra la costura de las puntas del tramo
        skin(max(0, first - 0.07), first + 0.02, None)
        skin(end - 0.02, min(1, end + 0.07), None)
    return path


def frond(c, ramp, root, tip, w, teeth=3, side=1):
    """Pluma o branquia con el borde de abajo en dientes de sierra."""
    x, y = root
    dx, dy = tip[0] - x, tip[1] - y
    size = hypot(dx, dy) or 1
    nx, ny = -dy / size * side, dx / size * side
    edge = [(x - nx * w * 0.4, y - ny * w * 0.4), (x + dx * 0.55 - nx * w * 0.6, y + dy * 0.55 - ny * w * 0.6), tip]
    for i in range(teeth, 0, -1):
        far, near = i / teeth, (i - 0.75) / teeth
        reach = w * (1.15 - 0.35 * far)
        if i < teeth:
            edge.append((x + dx * far + nx * reach, y + dy * far + ny * reach))
        edge.append((x + dx * near + nx * w * 0.25, y + dy * near + ny * w * 0.25))
    return c.poly(ramp, edge, bevel=2)
