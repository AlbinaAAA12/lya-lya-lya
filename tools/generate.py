"""Generate high-resolution lettering PNGs from this site's episodes.js."""
from __future__ import annotations

import ast
import json
import math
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
    """Keep authored breaks; balance wrapped lines and avoid dangling joiners."""
    forbidden_end = {
        "в", "к", "с", "у", "из", "над", "на", "по", "о", "об", "от", "за", "под",
        "при", "без", "для", "до", "про", "через", "перед", "после", "около", "среди",
        "кроме", "и", "а", "но", "или", "либо", "что", "чтобы", "если", "когда", "как",
        "потому", "хотя", "так", "где", "да", "ни", "же", "ли", "бы", "то",
    }

    def forbidden(word: str) -> bool:
        cleaned = word.strip(".,!?;:…—-()[]{}«»\"'“”„")
        return cleaned.lower().replace("ё", "е") in forbidden_end

    def wrap_paragraph(paragraph: str) -> list[str]:
        words = paragraph.split()
        if not words:
            return []
        total_width = sum(measure(word, face, tracking) for word in words)
        target_lines = max(1, math.ceil(total_width / max_width))
        target = min(max_width, total_width / target_lines)
        best: list[tuple[int, float, list[str]] | None] = [None] * (len(words) + 1)
        best[0] = (0, 0.0, [])
        for end in range(1, len(words) + 1):
            for start in range(end):
                previous = best[start]
                if previous is None:
                    continue
                count = end - start
                candidate = " ".join(words[start:end])
                width = measure(candidate, face, tracking)
                if width > max_width or forbidden(words[end - 1]):
                    continue
                if count == 1 and len(words) > 1:
                    continue
                proposal = (previous[0] + 1, previous[1] + (target - width) ** 2,
                            previous[2] + [candidate])
                current = best[end]
                if current is None or proposal[:2] < current[:2]:
                    best[end] = proposal
        if best[-1] is None:
            raise ValueError(f"Can't wrap segment without dangling words: {paragraph!r}")
        return best[-1][2]

    lines: list[str] = []
    for paragraph in text.split("\n"):
        lines.extend(wrap_paragraph(paragraph))
    return lines


def uniform_lines(items: list[tuple[Path, str]], size: float, height: float,
                  stroke: float, tracking: float = 0, padding: float = 4) -> dict[str, float]:
    face = font(size)
    extents = [vertical_extents(text, face, stroke) for _, text in items]
    max_ascent = max((item[0] for item in extents), default=0)
    max_descent = max((item[1] for item in extents), default=0)
    required = max_ascent + max_descent + padding
    canvas_height = max(height, required)
    baseline = (canvas_height - max_ascent - max_descent) / 2 + max_ascent
    result: dict[str, float] = {}
    for path, text in items:
        width = max(1, round((measure(text, face, tracking) + 6) * SCALE))
        image = Image.new("RGBA", (width, round(canvas_height * SCALE)), (0, 0, 0, 0))
        draw = ImageDraw.Draw(image)
        draw_tracked(draw, 3, baseline, text, face, tracking, stroke)
        image.save(path, optimize=True)
        result[path.name] = width / SCALE
    if required > height:
        print(f"Canvas height increased from {height}px to {canvas_height:.2f}px to avoid clipping.")
    return result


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


def load_quotes() -> list[str]:
    source = (SITE / "app.js").read_text(encoding="utf-8")
    match = re.search(r"const\s+quotes\s*=\s*\[(.*?)\]\s*;", source, re.S)
    if not match:
        raise ValueError("Couldn't find the quotes array in app.js")
    values = [ast.literal_eval("'" + item + "'")
              for item in re.findall(r"'((?:\\.|[^'\\])*)'", match.group(1))]
    if len(values) < 14:
        raise ValueError(f"Expected at least 14 quote strings, found {len(values)}")
    return values[:14]


def main() -> None:
    if not FONT_PATH.is_file():
        raise FileNotFoundError(f"Ink Free font not found. Set INK_FREE_FONT to its local file: {FONT_PATH}")
    episodes = load_episodes()
    quotes = load_quotes()
    OUT.mkdir(parents=True, exist_ok=True)
    tight_line(OUT / "title.png", "а я Никита ля-ля-ля", 68, 78, 1, -3)
    hint_widths = uniform_lines([(OUT / "drag.png", "Потяни, чтобы рассмотреть"),
                                 (OUT / "scroll.png", "Всякое из 2026")], 16, 22.66, .5)
    uniform_lines([(OUT / f"quote-{index}.png", quote) for index, quote in enumerate(quotes)],
                  16, 22.66, .5)

    ids = set()
    date_items = []
    name_items = []
    body_lines = {}
    for episode in episodes:
        item_id = int(episode["id"])
        ids.add(item_id)
        date_items.append((OUT / f"date-{item_id}.png", episode["date"]))
        name_items.append((OUT / f"name-{item_id}.png", episode["title"]))
        lines = fixed_multiline(OUT / f"text-{item_id}.png", episode["text"], 32, 36.8, 496, 1, -.32)
        body_lines[item_id] = lines
        for line in lines:
            if measure(line, font(32), -.32) > 488:
                raise ValueError(f"Episode {item_id} overflows 496px: {line!r}")

    date_widths = uniform_lines(date_items, 17.3, 27.65, .5)
    name_widths = uniform_lines(name_items, 16.3, 17.95, .5, padding=.5)

    tight_line(OUT / "footer.png", "Время приключений и 2027...", 21.6, 34.56, 1)
    tight_line(OUT / "number.png", "67", 21.6, 34.56, 1)

    expected = {f"{stem}-{item_id}.png" for item_id in ids for stem in ("date", "name", "text")}
    expected |= {"title.png", "drag.png", "scroll.png", "footer.png", "number.png"}
    expected |= {f"quote-{index}.png" for index in range(14)}
    actual = {item.name for item in OUT.glob("*.png")}
    if actual != expected:
        raise ValueError(f"Generated names mismatch. Missing {expected - actual}, extra {actual - expected}")
    print(f"Rendered {len(actual)} transparent PNGs at {SCALE}x for {len(episodes)} episodes.")
    print("Label widths in CSS pixels:")
    for key, width in hint_widths.items():
        print(f"  {key}: {width:.2f}")
    print("Date widths:", json.dumps(date_widths, ensure_ascii=False))
    print("Title widths:", json.dumps(name_widths, ensure_ascii=False))
    print("Body line breaks:")
    for item_id, lines in body_lines.items():
        print(f"  {item_id}: " + " / ".join(lines))


if __name__ == "__main__":
    main()
