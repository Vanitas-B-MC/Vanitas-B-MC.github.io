"""Convertit les calques PNG du Personnage en WebP sans perte (rendu identique au pixel près, ~3 fois plus léger).

Usage : python scripts/perso-webp.py mon-calque.png [autre.png ...]
Les fichiers .webp sont écrits dans easter-egg/img/personnage/ (il faut Pillow : pip install pillow).
"""
import sys
from pathlib import Path
from PIL import Image

OUT = Path(__file__).resolve().parent.parent / "easter-egg" / "img" / "personnage"

for name in sys.argv[1:]:
    src = Path(name)
    dst = OUT / (src.stem + ".webp")
    Image.open(src).convert("RGBA").save(dst, "WEBP", lossless=True, quality=100, method=6)
    print(f"{src.name} → {dst.relative_to(OUT.parent.parent.parent)} ({src.stat().st_size} → {dst.stat().st_size} octets)")
