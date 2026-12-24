"""
Dibuja el bestiario y los cofres: assets/pets/<especie>_s<1|2|3>.webp (4 cuadros, 192×48) y
assets/chests/<cofre>.webp (3 cuadros, 144×48), en WebP sin pérdida.

    python scripts/generate_bestiary.py                      todo
    python scripts/generate_bestiary.py fenix_margen         solo una especie o un cofre
    python scripts/generate_bestiary.py fenix_margen:3       solo una etapa
    python scripts/generate_bestiary.py --check              revisa sin escribir en assets/

Siempre deja hojas de contacto ampliadas en .impeccable/capturas/bestiario/ (fuera de git).
Necesita Python 3.10 o más, con Pillow y numpy.
"""

import argparse
import sys
from concurrent.futures import ProcessPoolExecutor
from importlib import import_module
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
from bestiary.engine import FRAMES, GROUND, SIZE, Canvas  # noqa: E402
from bestiary.species import ORDER  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
PETS, CHESTS = ROOT / 'assets/pets', ROOT / 'assets/chests'
SHEETS = ROOT / '.impeccable/capturas/bestiario'
BACKGROUNDS = {'191919': (0x19, 0x19, 0x19), '242424': (0x24, 0x24, 0x24)}
HEIGHTS = {1: (22, 28), 2: (32, 38), 3: (40, 46)}


def luminance(rgb):
    c = np.asarray(rgb, dtype=float) / 255
    c = np.where(c <= 0.03928, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return c @ [0.2126, 0.7152, 0.0722]


def contrast(a, b):
    a, b = luminance(a), luminance(b)
    return (np.maximum(a, b) + 0.05) / (np.minimum(a, b) + 0.05)


def blobs(solid):
    """Trozos separados de un dibujo (contando diagonales), de mayor a menor."""
    left, out = {tuple(p) for p in np.argwhere(solid)}, []
    while left:
        todo, blob = [left.pop()], []
        while todo:
            y, x = todo.pop()
            blob.append((y, x))
            for near in [(y + j, x + i) for j in (-1, 0, 1) for i in (-1, 0, 1)]:
                if near in left:
                    left.remove(near)
                    todo.append(near)
        out.append(blob)
    return sorted(out, key=len, reverse=True)


def render(draw, palette, frames, ground=True):
    images = []
    for frame in range(frames):
        canvas = Canvas(palette)
        draw(canvas, frame)
        lost = canvas.frame(ground)
        if lost > 12:
            print(f'     {draw.__module__}.{draw.__name__}, cuadro {frame + 1}: se cortan {lost} px')
        images.append(canvas.rgba())
    return images


def render_species(key):
    """Las tres etapas de una especie; cada especie se dibuja en su propio proceso."""
    species = import_module(f'bestiary.species.{key}')
    flies = [species.FLIES is True or bool(species.FLIES) and stage in species.FLIES for stage in (1, 2, 3)]
    return flies, [render(getattr(species, f'stage{stage}'), species.PALETTE, FRAMES, ground=not flies[stage - 1])
                   for stage in (1, 2, 3)]


def review(name, frames, stage=None, flies=False):
    """Lo que se puede comprobar sin mirar. Devuelve la lista de problemas y las medidas."""
    bad = []
    colors = {tuple(c) for image in frames for c in image[image[..., 3] > 0][:, :3]}
    if not 5 <= len(colors) <= 9:
        bad.append(f'{len(colors)} colores')
    if min(sum(int(v) for v in c) for c in colors) < 60:
        bad.append('hay un color casi negro')
    if len({image.tobytes() for image in frames}) < len(frames):
        bad.append('hay cuadros repetidos')
    for i, image in enumerate(frames):
        solid = image[..., 3] > 0
        if solid[0].any() or solid[-1].any() or solid[:, 0].any() or solid[:, -1].any():
            bad.append(f'cuadro {i + 1}: toca el borde del lienzo')
    body = np.zeros((SIZE, SIZE), dtype=bool)
    for y, x in blobs(frames[0][..., 3] > 0)[0]:
        body[y, x] = True
    rows = np.nonzero(body.any(axis=1))[0]
    height, foot = int(rows[-1] - rows[0] + 1), int(rows[-1])
    if stage:
        low, high = HEIGHTS[stage]
        if not low <= height <= high:
            bad.append(f'mide {height} px de alto (se espera de {low} a {high})')
        if flies and not 36 <= foot <= GROUND or not flies and foot != GROUND:
            bad.append(f'los pies están en y = {foot}')
    # contraste del contorno exterior y del cuerpo contra los dos fondos
    pixels = frames[0][body][:, :3]
    edge = body & ~(np.roll(body, 1, 0) & np.roll(body, -1, 0) & np.roll(body, 1, 1) & np.roll(body, -1, 1))
    worst = min(contrast(frames[0][edge][:, :3], bg).min() for bg in BACKGROUNDS.values())
    mean = min(np.median(contrast(pixels, bg)) for bg in BACKGROUNDS.values())
    if worst < 1.3:
        bad.append(f'contorno con contraste {worst:.2f}')
    if mean < 2.6:
        bad.append(f'cuerpo con contraste mediano {mean:.2f}')
    return bad, f'{len(colors)} colores, {height:2d} px, contorno {worst:.2f}, cuerpo {mean:.1f}'


def save_strip(frames, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(np.concatenate(frames, axis=1)).save(path, 'WEBP', lossless=True, quality=100, method=6, exact=False)
    back = np.array(Image.open(path).convert('RGBA'))
    want = np.concatenate(frames, axis=1)
    assert back.shape == want.shape and (back[..., 3] == want[..., 3]).all(), path
    assert (back[want[..., 3] > 0] == want[want[..., 3] > 0]).all(), path
    return path.stat().st_size


def sheet(rows, name, scale=4):
    """Una fila por tira, ampliada sin suavizar, sobre cada fondo."""
    SHEETS.mkdir(parents=True, exist_ok=True)
    for label, color in BACKGROUNDS.items():
        width = max(len(row) for row in rows) * SIZE
        out = Image.new('RGBA', (width, len(rows) * SIZE), (*color, 255))
        for y, row in enumerate(rows):
            for x, frame in enumerate(row):
                out.alpha_composite(Image.fromarray(frame), (x * SIZE, y * SIZE))
        out = out.resize((out.width * scale, out.height * scale), Image.Resampling.NEAREST)
        out.convert('RGB').save(SHEETS / f'{name}-{label}.png')


def main():
    parser = argparse.ArgumentParser(description='Dibuja el bestiario y los cofres.')
    parser.add_argument('names', nargs='*', help='especie, especie:etapa o cofre; vacío es todo')
    parser.add_argument('--check', action='store_true', help='no escribe en assets/')
    args = parser.parse_args()
    sys.stdout.reconfigure(encoding='utf-8')
    from bestiary import chests
    wanted = [name.partition(':')[::2] for name in args.names]
    known = {*ORDER, *chests.CHESTS}
    for name, stage in wanted:
        if name not in known or stage not in ('', '1', '2', '3'):
            parser.error(f'no existe «{name}{":" + stage if stage else ""}». Opciones: {", ".join(sorted(known))}')

    def chosen(name, stage=''):
        return not wanted or any(n == name and s in ('', str(stage)) for n, s in wanted)

    failed, sizes, album = 0, {}, []

    def report(name, frames, path, **kw):
        nonlocal failed
        bad, facts = review(name, frames, **kw)
        failed += bool(bad)
        if not args.check:
            sizes[path] = save_strip(frames, path)
        print(f'{"MAL" if bad else " ok"}  {name:24s} {facts}{"  -> " + "; ".join(bad) if bad else ""}')

    keys = [key for key in ORDER if any(chosen(key, stage) for stage in (1, 2, 3))]
    if len(keys) > 2:
        with ProcessPoolExecutor(max_workers=4) as pool:
            drawn = list(pool.map(render_species, keys))
    else:
        drawn = [render_species(key) for key in keys]
    for key, (flies, rows) in zip(keys, drawn):
        for stage, frames in enumerate(rows, 1):
            if chosen(key, stage):
                report(f'{key}_s{stage}', frames, PETS / f'{key}_s{stage}.webp', stage=stage, flies=flies[stage - 1])
        sheet(rows, key)
        album.append([row[0] for row in rows])

    rows = []
    for key, draw in chests.CHESTS.items():
        if chosen(key):
            rows.append(render(draw, chests.PALETTES[key], 3))
            report(key, rows[-1], CHESTS / f'{key}.webp')
    if rows:
        sheet(rows, 'cofres')

    if not wanted:
        # todas juntas, en color y en silueta: 5 especies por fila
        def silhouette(image):
            out = image.copy()
            out[..., :3] = 0xb8
            return out
        lines = [sum(album[i:i + 5], []) for i in range(0, len(album), 5)]
        sheet(lines, 'todas', 3)
        sheet([[silhouette(image) for image in line] for line in lines], 'siluetas', 2)
    for folder in (PETS, CHESTS):
        files = {p: s for p, s in sizes.items() if p.parent == folder}
        if files:
            top = max(files, key=files.get)
            print(f'{folder.relative_to(ROOT).as_posix()}: {len(files)} archivos, {sum(files.values())} bytes, '
                  f'promedio {sum(files.values()) // len(files)}, el mayor {top.name} ({files[top]})')
    print(f'Hojas de contacto en {SHEETS.relative_to(ROOT).as_posix()}/')
    return 1 if failed else 0


if __name__ == '__main__':
    sys.exit(main())
