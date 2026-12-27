"""
Dibuja el fondo vertical de las 15 cartas del bestiario: assets/habitats-card/<especie>.webp, 120×168, WebP sin
pérdida y sin animación.

    python scripts/generate_card_art.py                      todas
    python scripts/generate_card_art.py fenix_margen         solo una
    python scripts/generate_card_art.py --check              revisa sin escribir en assets/

Cada escena está en scripts/habitats/cards/<especie>.py y reutiliza la paleta y las piezas de su hábitat; los de
assets/habitats/ los dibuja generate_habitats.py. Un archivo solo se reescribe si cambió algún píxel. Al dibujarlas
todas deja en .impeccable/capturas/fullart-tienda/ (fuera de git) fullart-15.png, con la etapa 3 encima y el marco
de su rareza, y fullart-fondos.png, sin nada encima.
Necesita Python 3.10 o más, con Pillow y numpy.
"""

import argparse
import sys
from importlib import import_module

from PIL import Image, ImageDraw, ImageFont

from generate_habitats import ORDER, ROOT, has_font, pose, review, save
from habitats.card import HEIGHT, SPOT, WIDTH, Card

CARDS = ROOT / 'assets/habitats-card'
SHEETS = ROOT / '.impeccable/capturas/fullart-tienda'
# los mismos metales que el marco de pets.css, de luz a sombra. La rareza es la de la base, no la de cada módulo
FRAMES = {
    'common': ('#c3c9d6', '#7f8798', '#555c6b'),
    'rare': ('#a9d0ff', '#3f7fe0', '#1f3f8f'),
    'epic': ('#e3ccff', '#9a63ee', '#4f2a9c'),
    'mythic': ('#fff0b8', '#e2a93a', '#c2457f'),
}
RARITY = dict.fromkeys(ORDER, 'common') | dict.fromkeys(('can_tricefalo', 'murcielago_astral', 'tigre_cuarzo', 'serpiente_fractal'), 'rare') \
    | dict.fromkeys(('hipogrifo_runico', 'fenix_margen', 'golem_angulos', 'manticora_algebra'), 'epic') \
    | dict.fromkeys(('dragon_infinito', 'quimera_grimorio'), 'mythic')


def render(key):
    scene = import_module(f'habitats.cards.{key}')
    canvas = Card(scene.PALETTE, scene.RAMPS)
    scene.draw(canvas)
    return canvas.close().rgba()


def framed(image, rarity, scale):
    """La lámina ampliada sin suavizar, con el marco de su rareza."""
    out = image.convert('RGB').resize((WIDTH * scale, HEIGHT * scale), Image.Resampling.NEAREST)
    pen = ImageDraw.Draw(out)
    light, middle, dark = FRAMES[rarity]
    for i, tone in enumerate((dark, middle, middle, light, middle, dark)):
        pen.rectangle((i, i, out.width - 1 - i, out.height - 1 - i), outline=tone)
    return out


def sheet(images, names, path, across=5, gap=14, line=26):
    w, h = images[0].size
    lines = -(-len(images) // across)
    out = Image.new('RGB', (across * (w + gap) + gap, lines * (h + line + gap) + gap), '#191919')
    pen = ImageDraw.Draw(out)
    font = next((ImageFont.truetype(name, 17) for name in ('arial.ttf', 'DejaVuSans.ttf') if has_font(name)), None) or ImageFont.load_default(16)
    for i, (image, name) in enumerate(zip(images, names)):
        x, y = gap + i % across * (w + gap), gap + i // across * (h + line + gap)
        out.paste(image, (x, y))
        pen.text((x + w / 2, y + h + line / 2), name, fill='#f2f2f2', font=font, anchor='mm')
    path.parent.mkdir(parents=True, exist_ok=True)
    out.save(path, compress_level=6)


def main():
    parser = argparse.ArgumentParser(description='Dibuja el fondo de las cartas del bestiario.')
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
        bad, text = review(key, images[key], SPOT, most=30)
        failed |= bool(bad)
        print(f'{"MAL" if bad else " ok"}  {key:18s} {text}{"  -> " + "; ".join(bad) if bad else ""}')
        if not args.check:
            sizes[key] = save(images[key], CARDS / f'{key}.webp')
    if sizes:
        top = max(sizes, key=sizes.get)
        print(f'assets/habitats-card: {len(sizes)} archivos, {sum(sizes.values())} bytes, el mayor {top} ({sizes[top]})')
    names = [import_module(f'bestiary.species.{key}').NAME for key in keys]
    label = '' if len(keys) == len(ORDER) else f'-{keys[0]}'
    sheet([framed(pose(images[k], k, 3, SPOT), RARITY[k], 3) for k in keys], names, SHEETS / f'fullart-15{label}.png')
    sheet([Image.fromarray(images[k]).convert('RGB').resize((WIDTH * 2, HEIGHT * 2), Image.Resampling.NEAREST) for k in keys], names, SHEETS / f'fullart-fondos{label}.png')
    print(f'Láminas en {SHEETS.relative_to(ROOT).as_posix()}/')
    return 1 if failed else 0


if __name__ == '__main__':
    sys.exit(main())
