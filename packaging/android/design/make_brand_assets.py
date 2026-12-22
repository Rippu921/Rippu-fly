#!/usr/bin/env python3
"""Generate the launcher icons for the Android wrapper.

Source (round 9): the user's front-view head, cut out by
dragon-flight/tools/make_life_icons.py into dragon-flight/assets/lives/head_front.png
(white background removed, bottom faded).

Outputs (checked in):
  app/src/main/res/drawable-xxxhdpi/ic_launcher_foreground.png   adaptive foreground (432x432)
  app/src/main/res/drawable-xxxhdpi/ic_launcher_background.png   adaptive background (432x432, plain white)
  app/src/main/res/drawable-xxxhdpi/ic_launcher_monochrome.png   themed icon layer (432x432)
  app/src/main/res/mipmap-{mdpi,hdpi,xhdpi,xxhdpi,xxxhdpi}/ic_launcher[_round].png
  design/preview/app_icon_512.png, design/preview/adaptive_icon_circle_512.png

Round 10 removed the splash wordmark (drawable-nodpi/splash_logo.png and design/title_art.webp):
the app now opens on a black curtain, so this script no longer needs fonts, numpy or title art.

Usage (bundled Python with Pillow):
  <bundled-python> design/make_brand_assets.py
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
ANDROID = HERE.parent
RES = ANDROID / "app" / "src" / "main" / "res"
HEAD = ANDROID.parent.parent / "dragon-flight" / "assets" / "lives" / "head_front.png"
PREVIEW = HERE / "preview"


def fit(im: Image.Image, width: int, height: int) -> Image.Image:
    scale = min(width / im.width, height / im.height)
    return im.resize((max(1, round(im.width * scale)), max(1, round(im.height * scale))), Image.LANCZOS)


def rounded_mask(size: int, radius: int) -> Image.Image:
    m = Image.new("L", (size, size), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=255)
    return m


def circle_mask(size: int) -> Image.Image:
    m = Image.new("L", (size, size), 0)
    ImageDraw.Draw(m).ellipse([0, 0, size - 1, size - 1], fill=255)
    return m


def head_legacy_icon(head: Image.Image, size: int, round_icon: bool) -> Image.Image:
    """Legacy launcher icon at `size` px: the head on plain white, rounded square or circular."""
    s = 1024
    canvas = Image.new("RGBA", (s, s), (255, 255, 255, 255))
    h = fit(head, int(s * 0.80), int(s * 0.80))
    canvas.alpha_composite(h, ((s - h.width) // 2, (s - h.height) // 2))
    mask = circle_mask(s) if round_icon else rounded_mask(s, 215)
    canvas.putalpha(mask)
    return canvas.resize((size, size), Image.LANCZOS)


def main() -> None:
    head = Image.open(HEAD).convert("RGBA")         # the user's front-view head
    PREVIEW.mkdir(parents=True, exist_ok=True)
    (RES / "drawable-xxxhdpi").mkdir(parents=True, exist_ok=True)

    # --- adaptive icon layers (108dp x 108dp at xxxhdpi = 432px) ---
    S = 432
    bg = Image.new("RGBA", (S, S), (255, 255, 255, 255))      # plain white, like the source image
    bg.save(RES / "drawable-xxxhdpi" / "ic_launcher_background.png", optimize=True)

    # The head stays inside the 66dp safe zone of the 108dp canvas (236px of 432px), so no mask clips it.
    fg = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    dh = fit(head, 236, 236)
    fg.alpha_composite(dh, ((S - dh.width) // 2, (S - dh.height) // 2))
    fg.save(RES / "drawable-xxxhdpi" / "ic_launcher_foreground.png", optimize=True)

    mono = Image.new("RGBA", (S, S), (255, 255, 255, 0))
    solid = Image.new("RGBA", dh.size, (255, 255, 255, 255))
    solid.putalpha(dh.split()[3])
    mono.alpha_composite(solid, ((S - dh.width) // 2, (S - dh.height) // 2))
    mono.save(RES / "drawable-xxxhdpi" / "ic_launcher_monochrome.png", optimize=True)

    # --- legacy mipmap icons ---
    for name, size in [("mdpi", 48), ("hdpi", 72), ("xhdpi", 96), ("xxhdpi", 144), ("xxxhdpi", 192)]:
        d = RES / f"mipmap-{name}"
        d.mkdir(parents=True, exist_ok=True)
        head_legacy_icon(head, size, False).save(d / "ic_launcher.png", optimize=True)
        head_legacy_icon(head, size, True).save(d / "ic_launcher_round.png", optimize=True)

    # --- previews ---
    head_legacy_icon(head, 512, False).save(PREVIEW / "app_icon_512.png", optimize=True)
    ad = Image.alpha_composite(bg, fg).resize((512, 512), Image.LANCZOS)
    vis = 512 * 72 / 108                               # launchers show the central 72dp of the 108dp canvas
    c0 = (512 - vis) / 2
    ad = ad.crop((c0, c0, c0 + vis, c0 + vis)).resize((512, 512), Image.LANCZOS)
    ad.putalpha(circle_mask(512))
    ad.save(PREVIEW / "adaptive_icon_circle_512.png", optimize=True)

    print("Launcher icons generated under", RES)


if __name__ == "__main__":
    main()
