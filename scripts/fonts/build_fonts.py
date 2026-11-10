# /// script
# dependencies = ["fonttools", "brotli"]
# ///
"""Download and subset the self-hosted fonts into apps/web/public/fonts.

Run: uv run scripts/fonts/build_fonts.py
- Hanken Grotesk (SIL OFL 1.1): Latin + Latin-ext variable files from Google Fonts, used as-is.
- SolaimanLipi (SIL OFL 1.1, Ekushey): Regular and Bold, subset to the Bengali block so Latin
  text always falls through to Hanken Grotesk.
"""
import os
import urllib.request

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "apps/web/public/fonts")

HANKEN = "https://fonts.gstatic.com/s/hankengrotesk/v12/"
SOLAIMAN = "https://fonts.maateen.me/solaiman-lipi/"
BENGALI = (
    "U+0951-0952,U+0964-0965,U+0980-09FE,U+1CD0,U+1CD2,U+1CD5-1CD6,U+1CD8,U+1CE1,U+1CEA,"
    "U+1CED,U+1CF2,U+1CF5-1CF7,U+200C-200D,U+20B9,U+25CC,U+A8F1"
)

COPIES = [
    (HANKEN + "ieVn2YZDLWuGJpnzaiwFXS9tYtpd59A.woff2", "hanken-grotesk-latin.woff2"),
    (HANKEN + "ieVn2YZDLWuGJpnzaiwFXS9tYtpT59CjCQ.woff2", "hanken-grotesk-latin-ext.woff2"),
]
SUBSETS = [
    (SOLAIMAN + "solaimanlipi-normal-v1.0.woff2", "solaimanlipi-bengali-400.woff2"),
    (SOLAIMAN + "solaimanlipi-bold-v1.0.woff2", "solaimanlipi-bengali-700.woff2"),
]


def fetch(url: str, path: str) -> None:
    # the SolaimanLipi host refuses Python's default user agent
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (font build script)"})
    with urllib.request.urlopen(req) as r, open(path, "wb") as f:
        f.write(r.read())


os.makedirs(OUT, exist_ok=True)
for url, dst in COPIES:
    path = os.path.join(OUT, dst)
    fetch(url, path)
    print(f"{dst}: {os.path.getsize(path) // 1024} KB")

options = subset.Options()
options.layout_features = ["*"]
options.flavor = "woff2"
for url, dst in SUBSETS:
    src = os.path.join(OUT, "_" + dst)
    fetch(url, src)
    font = TTFont(src)
    sub = subset.Subsetter(options)
    sub.populate(unicodes=subset.parse_unicodes(BENGALI))
    sub.subset(font)
    path = os.path.join(OUT, dst)
    subset.save_font(font, path, options)
    os.remove(src)
    print(f"{dst}: {os.path.getsize(path) // 1024} KB")
