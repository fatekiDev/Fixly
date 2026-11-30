"""Convierte la salida real de los scripts (database/output/*.txt) en capturas PNG para docs/img/.

Uso (desde database/):  python tools/render_captures.py
Cada bloque "=== título ===" de las consultas se guarda como una imagen separada.
"""
import re
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "database" / "output"
IMG = ROOT / "docs" / "img"
FONT_PATHS = ["C:/Windows/Fonts/consola.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"]
BG, FG, TITLE_BG, ACCENT = "#0F172A", "#E2E8F0", "#1E293B", "#38BDF8"


def font(size):
    for path in FONT_PATHS:
        if Path(path).exists():
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def render(command, text, target):
    body = font(15)
    head = font(14)
    lines = text.rstrip().splitlines() or [""]
    width = max(body.getlength(line) for line in lines + [command]) + 48
    line_height = 20
    height = 44 + line_height * len(lines) + 28
    image = Image.new("RGB", (int(max(width, 520)), height), BG)
    draw = ImageDraw.Draw(image)
    draw.rectangle([0, 0, image.width, 32], fill=TITLE_BG)
    for i, color in enumerate(["#F87171", "#FBBF24", "#34D399"]):
        draw.ellipse([14 + i * 20, 10, 26 + i * 20, 22], fill=color)
    draw.text((84, 8), f"$ {command}", font=head, fill=ACCENT)
    y = 44
    for line in lines:
        color = ACCENT if line.startswith("===") else FG
        if "✔" in line:
            color = "#34D399"
        if "⚠" in line or "✘" in line:
            color = "#FBBF24"
        line = line.replace("✔", "[OK]").replace("⚠", "[!]").replace("✘", "[X]")
        draw.text((20, y), line, font=body, fill=color)
        y += line_height
    target.parent.mkdir(parents=True, exist_ok=True)
    image.save(target)
    print(f"  {target.relative_to(ROOT)}")


def slug(text):
    text = text.lower()
    for a, b in zip("áéíóúñ", "aeioun"):
        text = text.replace(a, b)
    return re.sub(r"[^a-z0-9]+", "-", text).strip("-")[:60]


def main():
    whole = {
        "schema": "npm run schema",
        "seed-1": "npm run seed   (primera ejecución)",
        "seed-2": "npm run seed   (segunda ejecución: no duplica)",
        "schema-invalid": "npm run schema:invalid",
        "indexes": "npm run indexes",
    }
    for name, command in whole.items():
        source = OUTPUT / f"{name}.txt"
        if source.exists():
            render(command, source.read_text(encoding="utf-8"), IMG / f"{name}.png")

    for name, command in {"queries": "npm run queries", "aggregations": "npm run aggregations"}.items():
        source = OUTPUT / f"{name}.txt"
        if not source.exists():
            continue
        blocks = re.split(r"\n(?==== )", source.read_text(encoding="utf-8"))
        for index, block in enumerate(b for b in blocks if b.startswith("=== ")):
            title = block.splitlines()[0].strip("= ")
            render(command, block, IMG / f"{name}-{index + 1:02d}-{slug(title)}.png")


if __name__ == "__main__":
    sys.exit(main())
