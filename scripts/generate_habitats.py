"""
Dibuja los 15 hábitats del bestiario: assets/habitats/<especie>.webp, 160×96, WebP sin pérdida y sin
animación.

    python scripts/generate_habitats.py                      todos
    python scripts/generate_habitats.py fenix_margen         solo uno
    python scripts/generate_habitats.py --check              revisa sin escribir en assets/

Cada escena está en scripts/habitats/scenes/<especie>.py y usa el pincel de las criaturas. Un archivo solo se
reescribe si cambió algún píxel. Al dibujarlos todos deja en .impeccable/capturas/bestiario-habitats/ (fuera
de git) habitats-15.png y habitats-con-bestias.png.
Necesita Python 3.10 o más, con Pillow y numpy.
"""

import argparse
import sys
from importlib import import_module
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, str(Path(__file__).parent))
from bestiary.species import ORDER  # noqa: E402
from generate_bestiary import ROOT, PETS, contrast, luminance  # noqa: E402
from habitats.canvas import FEET, HEIGHT, WIDTH, Habitat  # noqa: E402

HABITATS = ROOT / 'assets/habitats'
SHEETS = ROOT / '.impeccable/capturas/bestiario-habitats'
PLAIN = (0x2a, 0x2a, 0x2a)  # el pedestal sin hábitat
SPOT = (WIDTH // 2 - 32, FEET)  # dónde va la criatura: su orilla izquierda y la fila que pisa


def render(key):
    scene = import_module(f'habitats.scenes.{key}')
    canvas = Habitat(scene.PALETTE, scene.RAMPS)
    scene.draw(canvas)
    return canvas.close().rgba()


def beast(key, stage, frame=0):
    strip = Image.open(PETS / f'{key}_s{stage}.webp').convert('RGBA')
    return np.array(strip.crop((frame * 64, 0, frame * 64 + 64, 64)))


def box(spot):
    """El cuadro de 64×64 de la criatura en el lienzo."""
    left, feet = spot
    return slice(feet - 60, feet + 4), slice(left, left + 64)


def review(key, image, spot=SPOT, most=22):
    """Lo que se puede medir sin mirar: que esté lleno, que atrás sea oscuro y liso, y que la criatura se separe."""
    bad = []
    if not (image[..., 3] == 255).all():
        bad.append('hay huecos transparentes')
    colors = len(np.unique(image[..., :3].reshape(-1, 3), axis=0))
    if not 8 <= colors <= most:
        bad.append(f'{colors} colores')
    if (image[..., :3].max(axis=-1) < 14).any():
        bad.append('usa negro')
    behind = image[box(spot)][..., :3]
    light = luminance(behind)
    # cuántos píxeles vecinos cambian mucho de luz: es lo que hace ruido detrás de la criatura
    noise = (contrast(behind[:, 1:], behind[:, :-1]) > 1.25).mean()
    if np.quantile(light, 0.95) > 0.11:
        bad.append(f'muy claro atrás ({np.quantile(light, 0.95):.3f})')
    if noise > 0.09:
        bad.append(f'mucho detalle atrás ({noise:.0%})')
    seen = []
    for stage in (1, 2, 3):
        pet = beast(key, stage)
        behind = np.array(shaded(image, key, stage, spot).convert('RGB'))[box(spot)]
        solid = pet[..., 3] > 0
        pad = np.pad(solid, 1)
        rim = ~solid & (pad[:-2, 1:-1] | pad[2:, 1:-1] | pad[1:-1, :-2] | pad[1:-1, 2:])
        # cada píxel de la orilla contra lo que tiene al lado
        ys, xs = np.nonzero(rim)
        good = []
        for y, x in zip(ys, xs):
            for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
                if 0 <= y + dy < 64 and 0 <= x + dx < 64 and solid[y + dy, x + dx]:
                    edge = pet[y + dy, x + dx, :3]
                    good.append((contrast(edge, behind[y, x]) >= 1.4, contrast(edge, PLAIN) >= 1.4))
        good, plain = np.mean(good, axis=0)
        body = np.median(contrast(pet[solid][:, :3], behind[solid]))
        seen.append((good, body))
        # hay partes oscuras que tampoco se separan del pedestal liso: el fondo no debe empeorarlo
        if good < min(0.88, plain - 0.03):
            bad.append(f'etapa {stage}: se distingue el {good:.0%} de la orilla ({plain:.0%} en el pedestal liso)')
        if body < 2.4:
            bad.append(f'etapa {stage}: contraste mediano {body:.2f}')
    text = ', '.join(f'{edge:.0%}/{body:.1f}' for edge, body in seen)
    return bad, f'{colors:2d} colores, luz atrás {np.quantile(light, 0.95):.3f}, detalle {noise:3.0%}, orilla/cuerpo {text}'


def save(image, path):
    """Guarda sin pérdida, solo si cambió. Devuelve su peso."""
    want = image[..., :3]
    if not (path.exists() and np.array_equal(np.array(Image.open(path).convert('RGB')), want)):
        path.parent.mkdir(parents=True, exist_ok=True)
        Image.fromarray(want).save(path, 'WEBP', lossless=True, quality=100, method=6)
        assert np.array_equal(np.array(Image.open(path).convert('RGB')), want), path
    return path.stat().st_size


def shaded(image, key, stage, spot=SPOT):
    """El hábitat con la misma sombra que pone la página bajo la criatura."""
    out = Image.fromarray(image).convert('RGBA')
    species = import_module(f'bestiary.species.{key}')
    flies = species.FLIES is True or bool(species.FLIES) and stage in species.FLIES
    pet = beast(key, stage)
    solid = np.nonzero((pet[52:61, :, 3] > 0).any(axis=0))[0]
    middle, half = 32, 22
    if len(solid) and not flies:
        middle, half = (solid[0] + solid[-1]) / 2, (solid[-1] - solid[0]) / 2 + 2
    half, tall, dark = (half * 0.6, 3, 102) if flies else (half, 5, 140)
    shade = Image.new('RGBA', out.size, (0, 0, 0, 0))
    left, base = spot[0], spot[1] + 3
    ImageDraw.Draw(shade).ellipse((left + middle - half, base - tall + 1, left + middle + half, base), fill=(0, 0, 0, dark))
    out.alpha_composite(shade)
    return out


def pose(image, key, stage, spot=SPOT):
    out = shaded(image, key, stage, spot)
    out.alpha_composite(Image.fromarray(beast(key, stage)), (spot[0], spot[1] - 60))
    return out


def has_font(name):
    try:
        return bool(ImageFont.truetype(name, 17))
    except OSError:
        return False


def sheet(rows, names, path, scale=2, across=3, gap=12, line=26):
    """Láminas ampliadas sin suavizar, con el nombre debajo. rows: por especie, sus imágenes de arriba abajo."""
    SHEETS.mkdir(parents=True, exist_ok=True)
    w, h = WIDTH * scale, HEIGHT * scale * len(rows[0]) + line
    lines = -(-len(rows) // across)
    out = Image.new('RGB', (across * (w + gap) + gap, lines * (h + gap) + gap), '#191919')
    pen = ImageDraw.Draw(out)
    font = next((ImageFont.truetype(name, 17) for name in ('arial.ttf', 'DejaVuSans.ttf') if has_font(name)), None) or ImageFont.load_default(16)
    for i, (images, name) in enumerate(zip(rows, names)):
        x, y = gap + i % across * (w + gap), gap + i // across * (h + gap)
        for j, image in enumerate(images):
            big = image.convert('RGB').resize((w, HEIGHT * scale), Image.Resampling.NEAREST)
            out.paste(big, (x, y + j * HEIGHT * scale))
        pen.text((x + w / 2, y + h - line / 2), name, fill='#f2f2f2', font=font, anchor='mm')
    out.save(path, compress_level=6)


def main():
    parser = argparse.ArgumentParser(description='Dibuja los hábitats del bestiario.')
    parser.add_argument('keys', nargs='*', help='especies; sin ninguna, todas')
    parser.add_argument('--check', action='store_true', help='no escribe en assets/')
    args = parser.parse_args()
    unknown = set(args.keys) - set(ORDER)
    if unknown:
        parser.error(f'no existe: {", ".join(sorted(unknown))}')
    keys = args.keys or ORDER
    images, failed, sizes = {}, False, {}
    for key in keys:
        images[key] = render(key)
        bad, text = review(key, images[key])
        failed |= bool(bad)
        print(f'{"MAL" if bad else " ok"}  {key:18s} {text}{"  -> " + "; ".join(bad) if bad else ""}')
        if not args.check:
            sizes[key] = save(images[key], HABITATS / f'{key}.webp')
    if sizes:
        top = max(sizes, key=sizes.get)
        print(f'assets/habitats: {len(sizes)} archivos, {sum(sizes.values())} bytes, el mayor {top} ({sizes[top]})')
    names = [import_module(f'bestiary.species.{key}').NAME for key in keys]
    label = '' if len(keys) == len(ORDER) else f'-{keys[0]}'
    sheet([[Image.fromarray(images[k])] for k in keys], names, SHEETS / f'habitats-15{label}.png')
    sheet([[pose(images[k], k, 1), pose(images[k], k, 3)] for k in keys], names, SHEETS / f'habitats-con-bestias{label}.png')
    print(f'Láminas en {SHEETS.relative_to(ROOT).as_posix()}/')
    return 1 if failed else 0


if __name__ == '__main__':
    sys.exit(main())
