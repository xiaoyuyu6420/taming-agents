#!/usr/bin/env python3
"""生成插件图标 .claude-plugin/icon.png。

图案是“一个大圆牵着三个小圆”：强模型出题、判卷，便宜模型执行。
不依赖字体，免得换台机器画出来不一样。

需要 Pillow：
    uvx --with pillow python scripts/make_icon.py
"""

from __future__ import annotations

import math
from pathlib import Path

from PIL import Image, ImageDraw

SIZE = 1024
OUT = Path(__file__).resolve().parent.parent / ".claude-plugin" / "icon.png"

INK = (15, 17, 21, 255)
AMBER = (245, 165, 36, 255)
TEAL = (45, 212, 191, 255)

BIG = (392, 384, 196)
SMALL = ((700, 724, 96), (384, 796, 78), (812, 428, 78))
STROKE = 26


def main() -> None:
    img = Image.new("RGBA", (SIZE, SIZE), INK)
    draw = ImageDraw.Draw(img)
    cx, cy, r = BIG

    for x, y, rr in SMALL:
        angle = math.atan2(y - cy, x - cx)
        sx, sy = cx + (r + STROKE / 2) * math.cos(angle), cy + (r + STROKE / 2) * math.sin(angle)
        ex, ey = x - (rr + STROKE / 2) * math.cos(angle), y - (rr + STROKE / 2) * math.sin(angle)
        draw.line((sx, sy, ex, ey), fill=TEAL, width=STROKE)

    draw.ellipse((cx - r, cy - r, cx + r, cy + r), fill=AMBER)
    draw.line(
        [(cx - 84, cy + 6), (cx - 22, cy + 68), (cx + 104 - 24, cy - 62)],
        fill=INK, width=38, joint="curve",
    )
    for x, y, rr in SMALL:
        draw.ellipse((x - rr, y - rr, x + rr, y + rr), fill=INK, outline=TEAL, width=STROKE)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    img.save(OUT, optimize=True)
    print(f"  生成 {OUT}（{OUT.stat().st_size // 1024} KB）")


if __name__ == "__main__":
    main()
