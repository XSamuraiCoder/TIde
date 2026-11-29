# Turns one bitmap strike of a TrueType font (EBDT/EBLC) into square-pixel outlines browsers can draw.
import sys
from fontTools.ttLib import TTFont
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

src, out, family, ppem = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4])
bold = "--bold" in sys.argv   # Windows' own bold for bitmap fonts: every pixel doubled to the right, one pixel wider
P = 128                      # font units per pixel
t = TTFont(src)
idx = [i for i, s in enumerate(t['EBLC'].strikes) if s.bitmapSizeTable.ppemX == ppem][0]
size = t['EBLC'].strikes[idx].bitmapSizeTable
strike = t['EBDT'].strikeData[idx]
order = t.getGlyphOrder()
shared = {}   # glyphs whose metrics live in the index subtable (formats 2 and 5)
for sub in t['EBLC'].strikes[idx].indexSubTables:
    if hasattr(sub, "metrics"):
        for n in sub.names: shared[n] = sub.metrics
cmap = t.getBestCmap()
glyphs, metrics = {}, {}
for name in order:
    pen = TTGlyphPen(None)
    bm = strike.get(name)
    adv = 0
    if bm is not None:
        if hasattr(bm, "ensureDecompiled"): bm.ensureDecompiled()
        m = bm.__dict__.get("metrics") or shared[name]
        bx = getattr(m, "horiBearingX", getattr(m, "BearingX", 0))
        by = getattr(m, "horiBearingY", getattr(m, "BearingY", 0))
        adv = getattr(m, "horiAdvance", getattr(m, "Advance", 0))
        for y in range(m.height):
            row = bm.getRow(y, bitDepth=1, metrics=m)
            bits = [(row[x // 8] >> (7 - x % 8)) & 1 for x in range(m.width)] + [0]
            if bold: bits = [b | (bits[x - 1] if x else 0) for x, b in enumerate(bits)]
            top = (by - y) * P
            x = 0
            w = len(bits)
            while x < w:
                if bits[x]:
                    x0 = x
                    while x < w and bits[x]: x += 1
                    l, r = (bx + x0) * P, (bx + x) * P
                    pen.moveTo((l, top)); pen.lineTo((r, top)); pen.lineTo((r, top - P)); pen.lineTo((l, top - P)); pen.closePath()
                else:
                    x += 1
        if bold and adv: adv += 1
    glyphs[name] = pen.glyph()
    metrics[name] = (adv * P, glyphs[name].xMin if hasattr(glyphs[name], "xMin") else 0)

asc, desc = size.hori.ascender * P, size.hori.descender * P
fb = FontBuilder(ppem * P, isTTF=True)
fb.setupGlyphOrder(order)
fb.setupCharacterMap(cmap)
fb.setupGlyf(glyphs)
fb.setupHorizontalMetrics({n: (metrics[n][0], getattr(glyphs[n], "xMin", 0) or 0) for n in order})
fb.setupHorizontalHeader(ascent=asc, descent=desc)
fb.setupOS2(sTypoAscender=asc, sTypoDescender=desc, sTypoLineGap=0, usWinAscent=asc, usWinDescent=-desc, fsType=0, usWeightClass=700 if bold else 400)
fb.setupNameTable({"familyName": family, "styleName": "Bold" if bold else "Regular",
                   "copyright": t['name'].getDebugName(0) or "",
                   "licenseDescription": "GNU LGPL 2.1 or later. Converted to outlines from Wine's bitmap font (https://gitlab.winehq.org/wine/wine/-/tree/master/fonts)."})
fb.setupPost()
fb.font.flavor = "woff2"
fb.save(out)
print(out, len(cmap), "chars")
