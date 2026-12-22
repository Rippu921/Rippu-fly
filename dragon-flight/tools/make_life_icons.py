#!/usr/bin/env python3
"""Cut the lives icons (and the app-icon head) out of the white-background artwork.

Sources (copied from the user's images into assets/lives/src/):
  life1_src.jpg   3/4 view, happy        -> assets/lives/life1.png   (slot 1, left)
  life2_src.jpg   front view, calm       -> assets/lives/life2.png   (slot 2, middle)
                                           assets/lives/head_front.png (same head, full size, for the app icon)
  life3_src.jpg   front view, eyes shut  -> assets/lives/life3.png   (slot 3, right)

The background is removed by labelling the pure-white regions (scipy.ndimage) and dropping every region that
touches the image border. The faces are enclosed by the black outline, so they are never reached (their
off-white is darker than the threshold anyway). Each head is cropped, scaled and centred on a transparent
square. life1 keeps only its largest connected part, which drops the three floating sparkles that the crop
would otherwise cut in half.

Usage (bundled Python with Pillow + numpy + scipy):  python tools/make_life_icons.py
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

HERE = Path(__file__).resolve().parent
ASSETS = HERE.parent / "assets" / "lives"
SRC = ASSETS / "src"

# name, source file, crop box (left, top, right, bottom) in the 1000x1000 source, keep only the largest part
JOBS = [
    ("life1", "life1_src.jpg", (145, 25, 855, 735), True),
    ("life2", "life2_src.jpg", (110, 40, 890, 820), False),
    ("life3", "life3_src.jpg", (150, 50, 850, 750), False),
]
SIZE = 128          # lives icon edge in px (shown at 44 / 34 CSS px)
FILL = 0.84         # head occupies this fraction of the square
FADE = 0.13         # the cropped neck / chest dissolves over this fraction of the height (no hard cut line)


def cutout(im: Image.Image, largest_only: bool = False) -> Image.Image:
    """White background -> transparent (every white region that touches the border is background)."""
    a = np.asarray(im.convert("RGB")).astype(int)
    mn, mx = a.min(axis=2), a.max(axis=2)
    white = (mn >= 250) & (mx - mn <= 6)
    lab, _ = ndimage.label(white)
    border = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    fg = ~np.isin(lab, border[border > 0])
    if largest_only:
        parts, n = ndimage.label(fg)
        if n > 1:
            sizes = ndimage.sum(fg, parts, range(1, n + 1))
            fg = parts == 1 + int(np.argmax(sizes))
    out = im.convert("RGBA")
    out.putalpha(Image.fromarray(np.where(fg, 255, 0).astype(np.uint8), "L"))
    return out


def fade_bottom(im: Image.Image, frac: float = FADE) -> Image.Image:
    """Ramp the alpha to 0 over the bottom `frac` of the image so the crop line never shows."""
    a = np.asarray(im.split()[3]).astype(float)
    h = a.shape[0]
    y = np.arange(h, dtype=float)
    t = np.clip((h - 1 - y) / max(1.0, h * frac), 0, 1)
    ramp = t * t * (3 - 2 * t)
    out = im.copy()
    out.putalpha(Image.fromarray(np.clip(a * ramp[:, None], 0, 255).astype(np.uint8), "L"))
    return out


def icon(head: Image.Image, size: int = SIZE, fill: float = FILL) -> Image.Image:
    s = size * fill
    k = min(s / head.width, s / head.height)
    small = fade_bottom(head.resize((max(1, round(head.width * k)), max(1, round(head.height * k))), Image.LANCZOS))
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    canvas.alpha_composite(small, ((size - small.width) // 2, (size - small.height) // 2))
    return canvas


def main() -> None:
    heads = {}
    for name, src, box, largest_only in JOBS:
        im = Image.open(SRC / src)
        assert im.size == (1000, 1000), (src, im.size)
        head = cutout(im, largest_only).crop(box)
        heads[name] = head
        icon(head).save(ASSETS / f"{name}.png", optimize=True)
        print(f"{name}: {src} crop {box} -> {name}.png {SIZE}x{SIZE}")
    fade_bottom(heads["life2"]).save(ASSETS / "head_front.png", optimize=True)
    print(f"head_front.png {heads['life2'].size} (app icon source)")

    # contact sheet: the three badges as the HUD shows them (white disc, ink ring) plus the bare cut-outs
    W = SIZE * 3 + 40
    sheet = Image.new("RGBA", (W, SIZE * 2 + 30), (246, 241, 228, 255))
    for i, (name, _, _, _) in enumerate(JOBS):
        ic = Image.open(ASSETS / f"{name}.png")
        x = 10 + i * (SIZE + 10)
        d = ImageDraw.Draw(sheet)
        d.ellipse([x, 10, x + SIZE - 1, 10 + SIZE - 1], fill=(255, 255, 255, 255), outline=(42, 34, 56, 255), width=4)
        sheet.alpha_composite(ic, (x, 10))
        d.rectangle([x, SIZE + 20, x + SIZE - 1, SIZE * 2 + 19], fill=(60, 70, 90, 255))
        sheet.alpha_composite(ic, (x, SIZE + 20))
    sheet.save(ASSETS / "preview.png", optimize=True)
    print("preview.png written")


if __name__ == "__main__":
    main()
