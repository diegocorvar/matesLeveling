"""
Dibuja el bestiario y los cofres: assets/pets/<especie>_s<1|2|3>.webp (4 cuadros, 256×64) y
assets/chests/<cofre>.webp (3 cuadros, 144×48), en WebP sin pérdida.

    python scripts/generate_bestiary.py                      todo
    python scripts/generate_bestiary.py fenix_margen         solo una especie o un cofre
    python scripts/generate_bestiary.py fenix_margen:3       solo una etapa
    python scripts/generate_bestiary.py --check              revisa sin escribir en assets/
    python scripts/generate_bestiary.py --compare 63f36c2    además, comparativa contra ese commit (o varios)
    (con --sheet NOMBRE se elige el nombre de esa hoja)

Las criaturas se dibujan con brush.py (64×64) y los cofres con engine.py (48×48). Un archivo solo se
reescribe si cambió algún píxel. Siempre deja hojas de contacto ampliadas en
.impeccable/capturas/bestiario-refs/ (fuera de git).
Necesita Python 3.10 o más, con Pillow y numpy.
"""

import argparse
import io
import os
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from importlib import import_module
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).parent))
from bestiary.brush import GROUND, SIZE, Brush  # noqa: E402
from bestiary.engine import FRAMES, Canvas  # noqa: E402
from bestiary.species import ORDER  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
PETS, CHESTS = ROOT / 'assets/pets', ROOT / 'assets/chests'
SHEETS = ROOT / '.impeccable/capturas/bestiario-refs'
BACKGROUNDS = {'191919': (0x19, 0x19, 0x19), '242424': (0x24, 0x24, 0x24)}
HEIGHTS = {1: (22, 38), 2: (32, 54), 3: (46, 60)}


def luminance(rgb):
    c = np.asarray(rgb, dtype=float) / 255
    c = np.where(c <= 0.03928, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return c @ [0.2126, 0.7152, 0.0722]


def contrast(a, b):
    a, b = luminance(a), luminance(b)
    return (np.maximum(a, b) + 0.05) / (np.minimum(a, b) + 0.05)


def render_chest(key):
    from bestiary import chests
    images = []
    for frame in range(3):
        canvas = Canvas(chests.PALETTES[key])
        chests.CHESTS[key](canvas, frame)
        canvas.frame()
        images.append(canvas.rgba())
    return images


def render_species(key):
    """Las tres etapas de una especie; cada especie se dibuja en su propio proceso."""
    species = import_module(f'bestiary.species.{key}')
    rows = []
    for stage in (1, 2, 3):
        flies = species.FLIES is True or bool(species.FLIES) and stage in species.FLIES
        images = []
        for frame in range(FRAMES):
            canvas = Brush(getattr(species, 'PALETTES', {}).get(stage, species.PALETTE), species.RAMPS)
            getattr(species, f'stage{stage}')(canvas, frame)
            canvas.frame(not flies)
            images.append(canvas.rgba())
        rows.append((flies, images))
    return rows


def review(name, frames, stage=None, flies=False):
    """Lo que se puede comprobar sin mirar. Devuelve la lista de problemas y las medidas."""
    bad = []
    size = frames[0].shape[0]
    colors = {tuple(c) for image in frames for c in image[image[..., 3] > 0][:, :3]}
    if not 5 <= len(colors) <= 11:
        bad.append(f'{len(colors)} colores')
    if len({image.tobytes() for image in frames}) < len(frames):
        bad.append('hay cuadros repetidos')
    for i, image in enumerate(frames):
        solid = image[..., 3] > 0
        if solid[0].any() or solid[-1].any() or solid[:, 0].any() or solid[:, -1].any():
            bad.append(f'cuadro {i + 1}: toca el borde del lienzo')
    solid = frames[0][..., 3] > 0
    ys = np.nonzero(solid.any(axis=1))[0]
    height, foot = int(ys[-1] - ys[0] + 1), int(ys[-1])
    if stage:
        low, high = HEIGHTS[stage]
        if not low <= height <= high:
            bad.append(f'mide {height} px de alto (se espera de {low} a {high})')
        if flies and not 52 <= foot <= GROUND or not flies and foot != GROUND:
            bad.append(f'los pies están en y = {foot}')
    # cuánto del dibujo se separa de cada fondo: el borde casi entero y el cuerpo en conjunto
    pad = np.pad(solid, 1)
    inner = pad[:-2, 1:-1] & pad[2:, 1:-1] & pad[1:-1, :-2] & pad[1:-1, 2:]
    edge, body = frames[0][solid & ~inner][:, :3], frames[0][solid][:, :3]
    seen = min((contrast(edge, bg) >= 1.3).mean() for bg in BACKGROUNDS.values())
    mean = min(np.median(contrast(body, bg)) for bg in BACKGROUNDS.values())
    if seen < 0.9:
        bad.append(f'solo se distingue el {seen:.0%} del borde')
    if mean < 2.6:
        bad.append(f'cuerpo con contraste mediano {mean:.2f}')
    return bad, f'{size} px, {len(colors):2d} colores, alto {height:2d}, borde {seen:.0%}, cuerpo {mean:.1f}'


def save_strip(frames, path):
    """Guarda la tira sin pérdida, solo si cambió. Devuelve su peso."""
    want = np.concatenate(frames, axis=1)

    def same():
        back = np.array(Image.open(path).convert('RGBA'))
        shown = want[..., 3] > 0
        return back.shape == want.shape and (back[..., 3] == want[..., 3]).all() and (back[shown] == want[shown]).all()

    if not (path.exists() and same()):
        path.parent.mkdir(parents=True, exist_ok=True)
        Image.fromarray(want).save(path, 'WEBP', lossless=True, quality=100, method=6, exact=False)
        assert same(), path
    return path.stat().st_size


def save_sheet(rows, name, scale=4):
    """Una fila por tira, ampliada sin suavizar, sobre cada fondo."""
    SHEETS.mkdir(parents=True, exist_ok=True)
    size = rows[0][0].shape[0]
    for label, color in BACKGROUNDS.items():
        out = Image.new('RGBA', (max(len(row) for row in rows) * size, len(rows) * size), (*color, 255))
        for y, row in enumerate(rows):
            for x, frame in enumerate(row):
                out.alpha_composite(Image.fromarray(frame), (x * size, y * size))
        out = out.resize((out.width * scale, out.height * scale), Image.Resampling.NEAREST)
        out.convert('RGB').save(SHEETS / f'{name}-{label}.png', compress_level=3)


def save_comparison(album, commits, name, scale=3):
    """
    Por especie, una fila con las tres etapas de cada commit y abajo las de ahora, a la misma escala. Con
    pocas especies va una por línea y sobre los dos fondos; con más, tres por línea y sobre el primero.
    """
    def before(commit, key, stage):
        data = subprocess.run(['git', 'show', f'{commit}:assets/pets/{key}_s{stage}.webp'], cwd=ROOT, check=True, capture_output=True).stdout
        strip = Image.open(io.BytesIO(data)).convert('RGBA')
        return np.array(strip.crop((0, 0, strip.height, strip.height)))

    backs = list(BACKGROUNDS.values())
    few = len(album) <= 5
    cells = [(key, back) for key in album for back in backs] if few else [(key, backs[0]) for key in album]
    across = 2 if few else 3
    rows = {key: [*([before(commit, key, stage) for stage in (1, 2, 3)] for commit in commits), album[key]] for key in album}
    # alto de cada fila: los cuadros de antes pueden ser de 48 o de 64
    sizes = [row[0].shape[0] for row in next(iter(rows.values()))]
    title, gap = 16, 24
    wide, tall = 3 * SIZE * scale, title + sum(sizes) * scale
    out = Image.new('RGBA', ((wide + gap) * across - gap, (tall + gap) * -(-len(cells) // across) - gap), (0x3a, 0x3a, 0x3a, 255))
    pen = ImageDraw.Draw(out)
    for i, (key, back) in enumerate(cells):
        left, top = i % across * (wide + gap), i // across * (tall + gap)
        pen.rectangle((left, top, left + wide - 1, top + tall - 1), fill=back)
        pen.rectangle((left, top, left + wide - 1, top + title - 1), fill=(0x33, 0x3b, 0xac))
        pen.text((left + 4, top + 2), f'{key}: {", ".join(commits)} y abajo ahora', fill='white')
        for i, row in enumerate(rows[key]):
            floor = top + title + sum(sizes[:i + 1]) * scale
            for stage, image in enumerate(row):
                art = Image.fromarray(image)
                art = art.resize((art.width * scale, art.height * scale), Image.Resampling.NEAREST)
                out.alpha_composite(art, (left + stage * SIZE * scale + (SIZE * scale - art.width) // 2, floor - art.height))
    out.convert('RGB').save(SHEETS / f'{name}.png', compress_level=3)


def main():
    parser = argparse.ArgumentParser(description='Dibuja el bestiario y los cofres.')
    parser.add_argument('names', nargs='*', help='especie, especie:etapa o cofre; vacío es todo')
    parser.add_argument('--check', action='store_true', help='no escribe en assets/')
    parser.add_argument('--compare', metavar='COMMIT', nargs='+', help='comparativa contra las criaturas de esos commits')
    parser.add_argument('--sheet', default='comparativa-vs-anterior', help='nombre de la hoja comparativa')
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

    strips, sheets, album = [], [], {}
    keys = [key for key in ORDER if any(chosen(key, stage) for stage in (1, 2, 3))]
    workers = max(1, (os.cpu_count() or 2) * 2 // 3)
    if len(keys) > 2:
        with ProcessPoolExecutor(max_workers=min(workers, len(keys))) as pool:
            drawn = list(pool.map(render_species, keys))
    else:
        drawn = [render_species(key) for key in keys]
    for key, stages in zip(keys, drawn):
        for stage, (flies, frames) in enumerate(stages, 1):
            if chosen(key, stage):
                strips.append((f'{key}_s{stage}', frames, PETS / f'{key}_s{stage}.webp', {'stage': stage, 'flies': flies}))
        sheets.append(([frames for _, frames in stages], key))
        album[key] = [frames[0] for _, frames in stages]
    rows = [(key, render_chest(key)) for key in chests.CHESTS if chosen(key)]
    strips += [(key, frames, CHESTS / f'{key}.webp', {}) for key, frames in rows]
    if rows:
        sheets.append(([frames for _, frames in rows], 'cofres'))
    if not wanted:
        # todas juntas, en color y en silueta: tres especies por fila
        def silhouette(image):
            out = image.copy()
            out[..., :3] = 0xb8
            return out
        stages = list(album.values())
        lines = [sum(stages[i:i + 3], []) for i in range(0, len(stages), 3)]
        sheets.append((lines, 'todas-referencias'))
        sheets.append(([[silhouette(image) for image in line] for line in lines], 'siluetas', 2))

    failed = 0
    for name, frames, _, facts in strips:
        bad, text = review(name, frames, **facts)
        failed += bool(bad)
        print(f'{"MAL" if bad else " ok"}  {name:24s} {text}{"  -> " + "; ".join(bad) if bad else ""}')
    # comprimir es lo lento y suelta el GIL: va en hilos
    with ThreadPoolExecutor(max_workers=workers) as pool:
        waiting = [pool.submit(save_sheet, *job) for job in sheets]
        if args.compare:
            waiting.append(pool.submit(save_comparison, album, args.compare, args.sheet))
        sizes = {} if args.check else dict(zip([s[2] for s in strips], pool.map(lambda s: save_strip(s[1], s[2]), strips)))
        for job in waiting:
            job.result()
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
