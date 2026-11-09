# /// script
# dependencies = ["fonttools", "brotli"]
# ///
"""Instance and subset the self-hosted variable fonts into public/fonts.

Run: uv run scripts/fonts/build_fonts.py
- Anek Bangla: width pinned to 87.5 (semi-condensed), weight 500–700 (headings).
- Noto Sans Bengali: Bengali subset only, weight 400–700 (Bangla body text + Bangla digits).
- Atkinson Hyperlegible Next: Latin + Latin-ext, weight 400–700 (Latin body text).
"""
import os
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
NM = os.path.join(ROOT, "apps/web/node_modules/@fontsource-variable")
OUT = os.path.join(ROOT, "apps/web/public/fonts")

JOBS = [
    ("anek-bangla/files/anek-bangla-bengali-standard-normal.woff2", "anek-bangla-bengali.woff2", {"wdth": 87.5, "wght": (500, 700)}),
    ("anek-bangla/files/anek-bangla-latin-standard-normal.woff2", "anek-bangla-latin.woff2", {"wdth": 87.5, "wght": (500, 700)}),
    ("noto-sans-bengali/files/noto-sans-bengali-bengali-standard-normal.woff2", "noto-sans-bengali.woff2", {"wdth": 100, "wght": (400, 700)}),
    ("atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-wght-normal.woff2", "atkinson-latin.woff2", {"wght": (400, 700)}),
    ("atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-ext-wght-normal.woff2", "atkinson-latin-ext.woff2", {"wght": (400, 700)}),
]

os.makedirs(OUT, exist_ok=True)
for src, dst, axes in JOBS:
    font = TTFont(os.path.join(NM, src))
    present = {a.axisTag for a in font["fvar"].axes}
    limits = {k: v for k, v in axes.items() if k in present}
    inst = instancer.instantiateVariableFont(font, limits)
    inst.flavor = "woff2"
    path = os.path.join(OUT, dst)
    inst.save(path)
    print(f"{dst}: {os.path.getsize(path) // 1024} KB")
