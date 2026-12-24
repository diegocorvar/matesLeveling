"""
Dibuja el bestiario y los cofres: assets/pets/<especie>_s<1|2|3>.webp (4 cuadros, 256×64) y
assets/chests/<cofre>.webp (3 cuadros, 192×64), en WebP sin pérdida.

    python scripts/generate_bestiary.py                      todo
    python scripts/generate_bestiary.py fenix_margen         solo una especie o un cofre
    python scripts/generate_bestiary.py fenix_margen:3       solo una etapa
    python scripts/generate_bestiary.py --check              revisa sin escribir en assets/

Siempre deja hojas de contacto ampliadas en .impeccable/capturas/bestiario/ (fuera de git).
Necesita Python 3.10 o más, con Pillow y numpy.
"""

import argparse
import os
import sys
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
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
HEIGHTS = {1: (28, 36), 2: (40, 48), 3: (50, 60)}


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
        if lost:
            print(f'     {draw.__module__}.{draw.__name__}, cuadro {frame + 1}: {lost} px pegados al borde')
        images.append(canvas.rgba())
    return images


def render_chest(key):
    from bestiary import chests
    return render(chests.CHESTS[key], chests.PALETTES[key], 3)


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
    if not 5 <= len(colors) <= 8:
        bad.append(f'{len(colors)} colores')
    line = min(colors, key=luminance)
    if sum(int(v) for v in line) < 50 or luminance(line) > 0.02:
        bad.append('la línea debe ser muy oscura, sin llegar a negro')
    if len({image.tobytes() for image in frames}) < len(frames):
        bad.append('hay cuadros repetidos')
    for i, image in enumerate(frames):
        solid = image[..., 3] > 0
        if solid[0].any() or solid[-1].any() or solid[:, 0].any() or solid[:, -1].any():
            bad.append(f'cuadro {i + 1}: toca el borde del lienzo')
        if any(len(blob) == 1 for blob in blobs(solid)):
            bad.append(f'cuadro {i + 1}: píxel suelto')
    body = np.zeros((SIZE, SIZE), dtype=bool)
    for y, x in blobs(frames[0][..., 3] > 0)[0]:
        body[y, x] = True
    rows = np.nonzero(body.any(axis=1))[0]
    height, foot = int(rows[-1] - rows[0] + 1), int(rows[-1])
    if stage:
        low, high = HEIGHTS[stage]
        if not low <= height <= high:
            bad.append(f'mide {height} px de alto (se espera de {low} a {high})')
        if flies and not GROUND - 9 <= foot <= GROUND or not flies and foot != GROUND:
            bad.append(f'los pies están en y = {foot}')
    # cuánta línea hay por dentro, y cuánto resalta el color contra la línea y contra los dos fondos
    dark = (frames[0][..., :3] == line).all(axis=2) & body
    inner = np.zeros_like(body)
    inner[1:-1, 1:-1] = body[1:-1, 1:-1] & body[:-2, 1:-1] & body[2:, 1:-1] & body[1:-1, :-2] & body[1:-1, 2:]
    share = (dark & inner).sum() / inner.sum()
    paint = frames[0][body & ~dark][:, :3]
    mean = min(np.median(contrast(paint, bg)) for bg in (*BACKGROUNDS.values(), line))
    if share < 0.08:
        bad.append(f'solo {share:.0%} de línea interna')
    if mean < 3:
        bad.append(f'color con contraste mediano {mean:.1f}')
    return bad, f'{len(colors)} colores, {height:2d} px, línea interna {share:3.0%}, contraste {mean:.1f}'


def save_strip(frames, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(np.concatenate(frames, axis=1)).save(path, 'WEBP', lossless=True, quality=100, method=6, exact=False)
    back = np.array(Image.open(path).convert('RGBA'))
    want = np.concatenate(frames, axis=1)
    assert back.shape == want.shape and (back[..., 3] == want[..., 3]).all(), path
    assert (back[want[..., 3] > 0] == want[want[..., 3] > 0]).all(), path
    return path.stat().st_size


def sheet(rows, name, scale=3):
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

    failed, strips, album = 0, {}, []

    def report(name, frames, path, **kw):
        nonlocal failed
        bad, facts = review(name, frames, **kw)
        failed += bool(bad)
        if not args.check:
            strips[path] = frames
        print(f'{"MAL" if bad else " ok"}  {name:24s} {facts}{"  -> " + "; ".join(bad) if bad else ""}')

    keys = [key for key in ORDER if any(chosen(key, stage) for stage in (1, 2, 3))]
    workers = max(1, (os.cpu_count() or 2) * 2 // 3)  # deja libre un tercio del equipo
    boxes = [key for key in chests.CHESTS if chosen(key)]
    if len(keys) + len(boxes) > 2:
        with ProcessPoolExecutor(max_workers=workers) as pool:
            drawn, opened = pool.map(render_species, keys), pool.map(render_chest, boxes)
            drawn, opened = list(drawn), list(opened)
    else:
        drawn, opened = [render_species(key) for key in keys], [render_chest(key) for key in boxes]
    for key, (flies, rows) in zip(keys, drawn):
        for stage, frames in enumerate(rows, 1):
            if chosen(key, stage):
                report(f'{key}_s{stage}', frames, PETS / f'{key}_s{stage}.webp', stage=stage, flies=flies[stage - 1])
        sheet(rows, key)
        album.append([row[0] for row in rows])

    for key, frames in zip(boxes, opened):
        report(key, frames, CHESTS / f'{key}.webp')
    if boxes:
        sheet(opened, 'cofres')

    if not wanted:
        # todas juntas, en color y en silueta: 5 especies por fila
        def silhouette(image):
            out = image.copy()
            out[..., :3] = 0xb8
            return out
        lines = [sum(album[i:i + 5], []) for i in range(0, len(album), 5)]
        sheet(lines, 'todas', 2)
        sheet([[silhouette(image) for image in line] for line in lines], 'siluetas', 2)
    # comprimir es lo más lento y no depende de nada más
    with ThreadPoolExecutor(max_workers=workers) as pool:
        sizes = dict(zip(strips, pool.map(save_strip, strips.values(), strips)))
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
