#!/usr/bin/env python3
"""Generate crisp editorial PWA icons (192x192 and 512x512) with Cyrillic monogram 'Л'."""
from __future__ import annotations

from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

OUT_DIR = Path(__file__).resolve().parent.parent / "frontend" / "public"
OUT_DIR.mkdir(parents=True, exist_ok=True)

FONT_CANDIDATES = [
    "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf",
    "/usr/share/fonts/truetype/freefont/FreeSerifBold.ttf",
]


def load_font(size: int):
    for p in FONT_CANDIDATES:
        if Path(p).exists():
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def make_icon(size: int, filename: str):
    img = Image.new("RGBA", (size, size), (14, 17, 22, 255))
    draw = ImageDraw.Draw(img)

    # Subtle outer frame + terracotta accent bar
    pad = int(size * 0.08)
    radius = int(size * 0.2)
    draw.rounded_rectangle(
        [pad, pad, size - pad, size - pad],
        radius=radius,
        fill=(21, 25, 34, 255),
        outline=(42, 49, 66, 255),
        width=max(2, size // 64),
    )

    # Subtle acute stress mark accent above letter
    font = load_font(int(size * 0.56))
    glyph = "Л"
    bbox = draw.textbbox((0, 0), glyph, font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    tx = (size - tw) / 2 - bbox[0]
    ty = (size - th) / 2 - bbox[1] + size * 0.04
    draw.text((tx, ty), glyph, font=font, fill=(237, 234, 226, 255))

    # Terracotta acute stroke top-right
    sx = size * 0.56
    sy = size * 0.24
    stroke_w = max(4, size // 28)
    draw.line(
        [(sx - size * 0.05, sy + size * 0.05), (sx + size * 0.06, sy - size * 0.04)],
        fill=(217, 107, 67, 255),
        width=stroke_w,
    )

    img.save(OUT_DIR / filename, "PNG")
    print(f"Wrote {OUT_DIR / filename}")


if __name__ == "__main__":
    make_icon(192, "icon-192.png")
    make_icon(512, "icon-512.png")
