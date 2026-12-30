"""Generate high-resolution lettering PNGs from this site's episodes.js."""
from __future__ import annotations

import json
import os
import re
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

SITE = Path(__file__).resolve().parents[1]
OUT = SITE / "lettering"
FONT_PATH = Path(os.environ.get(
    "INK_FREE_FONT",
    str(Path.home() / "AppData/Local/Microsoft/Windows/Fonts/Ink Free Regular 2.00.otf"),
))
FALLBACK_PATH = Path(os.environ.get("SYMBOL_FONT", "C:/Windows/Fonts/seguisym.ttf"))
SCALE = 4
COLOR = (242, 239, 234, 255)


def font(size: float, fallback: bool = False) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(FALLBACK_PATH if fallback else FONT_PATH), round(size * SCALE))


def measure(text: str, face: ImageFont.FreeTypeFont, tracking: float = 0) -> float:
    return face.getlength(text) / SCALE + max(0, len(text) - 1) * tracking


def glyph_face(character: str, face: ImageFont.FreeTypeFont) -> ImageFont.FreeTypeFont:
    if character == "❤":
        return ImageFont.truetype(str(FALLBACK_PATH), face.size)
    return face


def vertical_extents(text: str, face: ImageFont.FreeTypeFont, stroke: float) -> tuple[float, float]:
    """Return the greatest ascent and descent of a run around its baseline."""
    stroke_px = round(stroke * SCALE)
    top = 0
    bottom = 0
    for character in text:
        if character == "\ufe0f":
            continue
        bbox = glyph_face(character, face).getbbox(character, anchor="ls", stroke_width=stroke_px)
        top = min(top, bbox[1])
        bottom = max(bottom, bbox[3])
    return -top / SCALE, bottom / SCALE


def draw_tracked(draw: ImageDraw.ImageDraw, x: float, baseline: float, text: str,
                 face: ImageFont.FreeTypeFont, tracking: float, stroke: float) -> None:
    """Draw per glyph on one shared baseline, retaining pair kerning in advances."""
    for index, character in enumerate(text):
        if character == "\ufe0f":
            continue
        face_for_char = glyph_face(character, face)
        prefix_width = face.getlength(text[:index]) / SCALE
        draw.text((round((x + prefix_width + index * tracking) * SCALE), round(baseline * SCALE)),
                  character, font=face_for_char, fill=COLOR,
                  stroke_width=round(stroke * SCALE), stroke_fill=COLOR, anchor="ls")


def tight_line(path: Path, text: str, size: float, line_height: float,
               stroke: float = .5, tracking: float = 0) -> None:
    face = font(size)
    width = max(1, round((measure(text, face, tracking) + 6) * SCALE))
    ascent, descent = vertical_extents(text, face, stroke)
    padding = 4
    baseline = padding + ascent
    height = round((baseline + descent + padding) * SCALE)
    image = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    draw_tracked(draw, 3, baseline, text, face, tracking, stroke)
    bbox = image.getbbox()
    if bbox:
        image = image.crop((max(0, bbox[0] - 3 * SCALE), max(0, bbox[1] - 3 * SCALE),
                            min(width, bbox[2] + 3 * SCALE), min(height, bbox[3] + 3 * SCALE)))
    image.save(path, optimize=True)


def wrap(text: str, face: ImageFont.FreeTypeFont, tracking: float, max_width: float) -> list[str]:
    lines: list[str] = []
    current = ""
    for word in text.split():
        candidate = word if not current else f"{current} {word}"
        if current and measure(candidate, face, tracking) > max_width:
            lines.append(current)
            current = word
        else:
            current = candidate
    if current:
        lines.append(current)
    return lines


def fixed_multiline(path: Path, text: str, size: float, line_height: float,
                    width: float, stroke: float, tracking: float) -> list[str]:
    face = font(size)
    lines = wrap(text, face, tracking, width - 8)
    extents = [vertical_extents(line, face, stroke) for line in lines]
    ascent = max((item[0] for item in extents), default=0)
    descent = max((item[1] for item in extents), default=0)
    padding = 4
    first_baseline = padding + ascent
    height = round((first_baseline + descent + max(0, len(lines) - 1) * line_height + padding) * SCALE)
    image = Image.new("RGBA", (round(width * SCALE), height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    for row, line in enumerate(lines):
        x = (width - measure(line, face, tracking)) / 2
        baseline = first_baseline + row * line_height
        draw_tracked(draw, x, baseline, line, face, tracking, stroke)
    image.save(path, optimize=True)
    return lines


def load_episodes() -> list[dict]:
    source = (SITE / "episodes.js").read_text(encoding="utf-8")
    match = re.search(r"export\s+const\s+episodes\s*=\s*(\[.*?\])\s*;", source, re.S)
    if not match:
        raise ValueError("Couldn't find the exported episodes array")
    episodes = json.loads(match.group(1))
    ids = [int(episode["id"]) for episode in episodes]
    if len(ids) != len(set(ids)):
        raise ValueError("Episode IDs must be unique because they name the artwork files")
    return episodes


def main() -> None:
    if not FONT_PATH.is_file():
        raise FileNotFoundError(f"Ink Free font not found. Set INK_FREE_FONT to its local file: {FONT_PATH}")
    episodes = load_episodes()
    OUT.mkdir(parents=True, exist_ok=True)
    tight_line(OUT / "title.png", "а я Никита ля-ля-ля", 68, 78, 1, -3)
    tight_line(OUT / "drag.png", "Потяни, чтобы рассмотреть", 16, 22.66, .5)
    tight_line(OUT / "scroll.png", "Всякое из 2026", 16, 22.66, .5)

    ids = set()
    for episode in episodes:
        item_id = int(episode["id"])
        ids.add(item_id)
        tight_line(OUT / f"date-{item_id}.png", episode["date"], 17.3, 27.65, .5)
        tight_line(OUT / f"name-{item_id}.png", episode["title"], 16.3, 17.95, .5)
        lines = fixed_multiline(OUT / f"text-{item_id}.png", episode["text"], 32, 36.8, 448, 1, -.32)
        for line in lines:
            if measure(line, font(32), -.32) > 440:
                raise ValueError(f"Episode {item_id} overflows 448px: {line!r}")

    tight_line(OUT / "footer.png", "Время приключений и 2027...", 21.6, 34.56, 1)
    tight_line(OUT / "number.png", "67", 21.6, 34.56, 1)

    expected = {f"{stem}-{item_id}.png" for item_id in ids for stem in ("date", "name", "text")}
    expected |= {"title.png", "drag.png", "scroll.png", "footer.png", "number.png"}
    actual = {item.name for item in OUT.glob("*.png")}
    if actual != expected:
        raise ValueError(f"Generated names mismatch. Missing {expected - actual}, extra {actual - expected}")
    print(f"Rendered {len(actual)} transparent PNGs at {SCALE}x for {len(episodes)} episodes.")


if __name__ == "__main__":
    main()
