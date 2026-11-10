# /// script
# dependencies = ["pillow", "numpy", "scipy"]
# ///
"""Recolour the Jotno logo to the app palette (light and dark variants) and build the app icons.

Run: uv run scripts/icons/recolor_logo.py, then bun run scripts/icons.ts
Source: docs/assets/logo-source.png (the original teal artwork). The artwork's shapes are found as
connected regions: the folder with the hand, the paper behind it, and the person and lines on the card.
Each gets one flat colour; anti-aliased edges keep their alpha and take the nearest shape's colour.
"""
import os

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ASSETS = os.path.join(ROOT, "docs/assets")

INK, VIOLET, CORAL = "#16151b", "#7e4ed7", "#f56f57"
INK_DARK, VIOLET_DARK, CORAL_DARK = "#ecebf2", "#b48cf0", "#fb8a74"
ICON_BG = "#e3d6fe"  # lilac


def hex_rgb(h: str) -> np.ndarray:
    return np.array([int(h[i : i + 2], 16) for i in (1, 3, 5)], dtype=float)


src = np.array(Image.open(os.path.join(ASSETS, "logo-source.png")).convert("RGBA")).astype(float)
alpha = src[..., 3]
rgb = src[..., :3]
solid = (alpha > 128) & (rgb.mean(axis=2) > 40)
labels, n = ndimage.label(solid)
sizes = ndimage.sum(solid, labels, range(1, n + 1))
order = list(np.argsort(-sizes) + 1)
folder, paper = order[0], order[1]  # largest: folder + hand; second: the paper behind the card
# every visible pixel takes the colour of the nearest shape
_, (iy, ix) = ndimage.distance_transform_edt(labels == 0, return_indices=True)
nearest = labels[iy, ix]


def render(ink: str, violet: str, coral: str) -> Image.Image:
    out = np.zeros_like(src)
    out[..., :3] = hex_rgb(coral)  # person and lines on the card
    out[nearest == folder, :3] = hex_rgb(ink)
    out[nearest == paper, :3] = hex_rgb(violet)
    out[..., 3] = np.where(alpha > 0, np.clip(alpha, 0, 255), 0)
    return Image.fromarray(out.astype(np.uint8), "RGBA")


light = render(INK, VIOLET, CORAL)
dark = render(INK_DARK, VIOLET_DARK, CORAL_DARK)
light.save(os.path.join(ASSETS, "logo.png"))
dark.save(os.path.join(ASSETS, "logo-dark.png"))


def icon(size: int, scale: float, rounded: bool) -> Image.Image:
    bg = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    plate = Image.new("RGBA", (size, size), tuple(int(c) for c in hex_rgb(ICON_BG)) + (255,))
    if rounded:
        m = Image.new("L", (size, size), 0)
        from PIL import ImageDraw

        ImageDraw.Draw(m).rounded_rectangle((0, 0, size - 1, size - 1), radius=int(size * 0.22), fill=255)
        bg.paste(plate, (0, 0), m)
    else:
        bg = plate
    h = int(size * scale)
    w = int(light.width * h / light.height)
    logo = light.resize((w, h), Image.LANCZOS)
    bg.alpha_composite(logo, ((size - w) // 2, (size - h) // 2))
    return bg


icon(512, 0.72, True).save(os.path.join(ASSETS, "icon-512.png"))
icon(512, 0.72, True).resize((192, 192), Image.LANCZOS).save(os.path.join(ASSETS, "icon-192.png"))
icon(512, 0.56, False).save(os.path.join(ASSETS, "icon-maskable-512.png"))  # safe zone: inner 80 %
icon(512, 0.72, False).convert("RGB").resize((180, 180), Image.LANCZOS).save(os.path.join(ASSETS, "apple-touch-icon.png"))
for s in (32, 48):
    icon(512, 0.8, True).resize((s, s), Image.LANCZOS).save(os.path.join(ASSETS, f"favicon-{s}.png"))
print("logo, logo-dark and icons written to", ASSETS)
