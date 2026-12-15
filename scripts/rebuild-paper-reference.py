"""Prepare an editable fixed-layout manuscript from a supplied reference PDF.

Uses PDFium to recover ordinary text and render the remaining artwork. Place
the source and its image assets in the same VibeNotes project. This is a local
authoring utility, separate from the PDF generation server.
"""

import argparse
import ctypes as ct
import json
from math import hypot
from contextlib import closing
from pathlib import Path

import pypdfium2 as pdfium
import pypdfium2_raw as raw


FONT_NAMES = {
    "NimbusRomNo9L-Regu": "roman",
    "NimbusRomNo9L-Medi": "bold",
    "NimbusRomNo9L-ReguItal": "italic",
    "NimbusRomNo9L-MediItal": "bold-italic",
    "Times-Roman": "roman",
    "Times-Bold": "bold",
    "Times-Italic": "italic",
    "Times-BoldItalic": "bold-italic",
    "NimbusMonL-Regu": "mono",
    "Courier": "mono",
    "Helvetica": "sans",
}
SCALE = 3


def address(pointer):
    return ct.cast(pointer, ct.c_void_p).value


def number(value):
    return round(value, 3)


def extract_text(page, height):
    objects = {
        address(obj.raw): obj
        for obj in page.get_objects(filter=[raw.FPDF_PAGEOBJ_TEXT], max_depth=0)
    }
    groups = {}
    with closing(page.get_textpage()) as text_page:
        for index in range(text_page.count_chars()):
            pointer = address(raw.FPDFText_GetTextObject(text_page, index))
            if pointer not in objects:
                continue
            groups.setdefault(pointer, []).append(index)
        runs, editable = [], []
        for pointer, indices in groups.items():
            first = indices[0]
            name = ct.create_string_buffer(128)
            raw.FPDFText_GetFontInfo(text_page, first, name, len(name), None)
            font = FONT_NAMES.get(name.value.decode("latin1"))
            if not font or abs(raw.FPDFText_GetCharAngle(text_page, first)) > 0.001:
                continue
            matrix = raw.FS_MATRIX()
            if not raw.FPDFText_GetMatrix(text_page, first, matrix):
                continue
            horizontal, vertical = hypot(matrix.a, matrix.b), hypot(matrix.c, matrix.d)
            if not 0.85 * vertical <= horizontal <= 1.15 * vertical:
                continue
            size = raw.FPDFText_GetFontSize(text_page, first) * vertical
            if not 2 <= size <= 90:
                continue
            rgba = [ct.c_uint() for _ in range(4)]
            if not raw.FPDFText_GetFillColor(text_page, first, *rgba) or rgba[3].value != 255:
                continue
            rgb = "#" + "".join(f"{channel.value:02x}" for channel in rgba[:3])
            chars, locations = [], []
            for index in indices:
                character = chr(raw.FPDFText_GetUnicode(text_page, index))
                if raw.FPDFText_IsGenerated(text_page, index) and character != " ":
                    continue
                if not character.isprintable() or character == "\ufffd":
                    chars = []
                    break
                x, y = ct.c_double(), ct.c_double()
                if not raw.FPDFText_GetCharOrigin(text_page, index, x, y):
                    chars = []
                    break
                chars.append(character)
                locations.append((number(x.value), number(height - y.value)))
            if not chars or not "".join(chars).strip():
                continue
            y = locations[0][1]
            offsets = [position[0] for position in locations]
            if any(abs(at - y) > 0.02 for _, at in locations) or offsets != sorted(offsets):
                continue
            runs.append(["".join(chars), offsets[0], y, number(size), font, rgb, offsets])
            editable.append(objects[pointer])
    for obj in editable:
        page.remove_obj(obj)
        obj.close()
    return runs


def artwork(page, prefix, index, assets):
    with closing(page.render(scale=SCALE, fill_color=(255, 255, 255, 0))) as bitmap:
        image = bitmap.to_pil().convert("RGBA")
    alpha = image.getchannel("A")
    # Use the outer bounds of each column-independent artwork band. Treat
    # nearby marks (equations, rules and subfigures) as one plot or figure.
    flags = [alpha.crop((0, row, image.width, row + 1)).getbbox() is not None
             for row in range(image.height)]
    bands = []
    for row, ink in enumerate(flags):
        if not ink:
            continue
        if bands and row < bands[-1][1] + 5 * SCALE:
            bands[-1][1] = row + 1
        else:
            bands.append([row, row + 1])
    result = []
    for ordinal, (top, bottom) in enumerate(bands, 1):
        band = image.crop((0, top, image.width, bottom))
        bounds = band.getchannel("A").getbbox()
        if not bounds:
            continue
        left, relative_top, right, relative_bottom = bounds
        name = f"{prefix}-p{index:02}-{ordinal:02}.webp"
        band.crop(bounds).save(assets / name, "WEBP", lossless=True, method=4)
        result.append([f"assets/{name}", number(left / SCALE),
                       number((top + relative_top) / SCALE),
                       number((right - left) / SCALE),
                       number((relative_bottom - relative_top) / SCALE)])
    return result


def write_pages(input_file, output_file, assets, prefix, limit):
    assets.mkdir(parents=True, exist_ok=True)
    pages = []
    count, editable = 0, 0
    with pdfium.PdfDocument(input_file) as document:
        for index in range(min(len(document), limit)):
            with closing(document[index]) as page:
                width, height = page.get_size()
                text = extract_text(page, height)
                figures = artwork(page, prefix, index + 1, assets)
                if not text:
                    raise ValueError(f"Page {index + 1} has no native text")
                parts = [
                    "```paper-page",
                    "{",
                    f'  "size": {json.dumps([number(width), number(height)])},',
                    '  "text": [',
                    ",\n".join("    " + json.dumps(row, ensure_ascii=False, separators=(",", ":")) for row in text),
                    "  ],",
                    '  "artwork": [',
                    ",\n".join("    " + json.dumps(row, ensure_ascii=False) for row in figures),
                    "  ]",
                    "}",
                    "```",
                ]
                pages.append("\n".join(parts))
                count += len(figures)
                editable += sum(len(row[0]) for row in text)
    output_file.write_text("\n\n".join(pages) + "\n", encoding="utf-8")
    print(f"{len(pages)} pages, {editable} editable characters, {count} artwork crops")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("reference", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("assets", type=Path)
    parser.add_argument("--prefix", required=True)
    parser.add_argument("--limit", type=int, default=200)
    args = parser.parse_args()
    if not args.prefix.isascii() or not args.prefix.isalnum():
        parser.error("prefix must contain only ASCII letters and digits")
    write_pages(args.reference, args.output, args.assets, args.prefix, args.limit)
