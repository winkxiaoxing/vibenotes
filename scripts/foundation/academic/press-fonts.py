"""Offline A0 release tooling only. No font is installed or shipped separately.

Use the bundled SIL OFL CJK faces. Chromium normally writes CFF glyphs as
Type 3 operators, which some prepress tools mishandle. Convert the printed
subset to quadratic outlines, with a maximum error of 0.75 units per em
of 1000. Retain the source attribution, license and vertical metrics.
"""
import sys
from pathlib import Path

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[3] / "vendor" / "fonts"


def emit(family, weight, chars, output):
    style = "Bold" if weight == 700 else "Regular"
    file = ROOT / f"Noto{family}CJKSC-{style}.woff2"
    with TTFont(file) as source:
        cmap = {k: v for k, v in source.getBestCmap().items() if k in chars}
        # Blink may shape a full-width space as U+2003.
        if 0x3000 in cmap:
            cmap[0x2003] = cmap[0x3000]
        names = [".notdef", *sorted(set(cmap.values()) - {".notdef"})]
        outlines, glyphs = source.getGlyphSet(), {}
        for name in names:
            pen = TTGlyphPen(None)
            outlines[name].draw(Cu2QuPen(pen, 0.75, reverse_direction=True))
            glyphs[name] = pen.glyph()
        face = FontBuilder(source["head"].unitsPerEm, isTTF=True)
        face.setupGlyphOrder(names)
        face.setupCharacterMap(cmap)
        face.setupGlyf(glyphs)
        face.setupHorizontalMetrics({name: source["hmtx"][name] for name in names})
        hhea = source["hhea"]
        face.setupHorizontalHeader(ascent=hhea.ascent, descent=hhea.descent,
                                   lineGap=hhea.lineGap)
        label = "VN Press " + family
        postscript = label.replace(" ", "") + "-" + style
        info = {i: source["name"].getDebugName(i) for i in (0, 7, 8, 9, 11, 12, 13, 14)}
        info.update({1: label, 2: style, 3: postscript, 4: label + " " + style,
                     5: "Version 1.0", 6: postscript,
                     10: f"Print subset derived from Noto {family} CJK SC"})
        face.setupNameTable(info, mac=False)
        metrics = source["OS/2"]
        attrs = ("sTypoAscender", "sTypoDescender", "sTypoLineGap", "usWinAscent",
                 "usWinDescent", "sxHeight", "sCapHeight", "fsSelection", "fsType")
        face.setupOS2(usWeightClass=weight,
                      **{key: getattr(metrics, key) for key in attrs})
        face.font["head"].macStyle = source["head"].macStyle
        face.setupPost(keepGlyphNames=False)
        face.save(output / (postscript + ".ttf"))


if __name__ == "__main__":
    chars = {ord(c) for c in sys.argv[1]}
    for family, weight in [("Sans", 400), ("Sans", 700), ("Serif", 700)]:
        emit(family, weight, chars, Path(sys.argv[2]))
