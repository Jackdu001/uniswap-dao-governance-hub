"""Builds the app's three text weights from the source outlines of Selawik, Microsoft's open font.

Selawik is under the SIL Open Font License 1.1, which allows changed versions under another name.
This one is called "Hub Sans". Changes: only the letters the app needs, three weights between Selawik's
regular and bold, and spacing between letter pairs, which the original leaves out.

    python3 build.py <folder that holds "Source files" from github.com/microsoft/Selawik>
"""
import sys, pathlib
from fontTools.ufoLib import UFOReader
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.recordingPen import RecordingPen, DecomposingRecordingPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.cu2quPen import Cu2QuMultiPen
from fontTools.pens.cu2quPen import Cu2QuPen

src = pathlib.Path(sys.argv[1]) / "Source files" / "UFO"
out = pathlib.Path(__file__).parent
sets = {}
for w in ("Regular", "Bold"):
    r = UFOReader(src / f"Selawik-{w}.ufo", validate=False)
    sets[w] = r.getGlyphSet()

class Dummy: pass

def pen_adapter(pen):
    from fontTools.pens.pointPen import PointToSegmentPen
    return PointToSegmentPen(pen)

# DecomposingRecordingPen asks the glyph set for a drawable glyph
class GS(dict):
    def __init__(self, gs): self.gs = gs
    def __getitem__(self, n):
        gs = self.gs
        class G:
            def draw(self, pen): gs.readGlyph(n, Dummy(), pen_adapter(pen))
        return G()
    def __contains__(self, n): return n in self.gs

def rec(w, name):
    gs = sets[w]; pen = DecomposingRecordingPen(GS(gs)); g = Dummy()
    gs.readGlyph(name, g, pen_adapter(pen))
    return pen.value, g.width if hasattr(g, "width") else 0, getattr(g, "unicodes", [])

def mix(a, b, t):
    if [x[0] for x in a] != [x[0] for x in b]: return None
    res = []
    for (op, p), (_, q) in zip(a, b):
        if len(p) != len(q): return None
        res.append((op, tuple(None if u is None else (u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t) for u, v in zip(p, q))))
    return res

def pieces(v):
    r = []
    for x in v:
        if x[0] == "moveTo": r.append([])
        r[-1].append(x)
    return r

def stroke(a, b, t):
    A, B = pieces(a), pieces(b)
    rest = mix(sum(A[1:], []), sum(B[2:], []), t)
    xs = [p[0] for _, ps in A[0] for p in ps]; c = (min(xs) + max(xs)) / 2
    return rest and [(op, tuple((c + (p[0] - c) * (1 + .75 * t), p[1]) for p in ps)) for op, ps in A[0]] + rest

ROUND = "a c d e g o q s".split()
KERN = {}
def k(ls, rs, v):
    for l in ls:
        for r in rs: KERN[(l, r)] = v
k(["T"], ROUND, -150); k(["T"], "m n p r u v w x y z".split(), -105); k("T V W Y P F".split(), ["period", "comma"], -190)
k(["V"], ROUND, -65); k(["W"], ROUND, -42); k(["Y"], ROUND, -130); k(["Y"], "m n p r u v x z".split(), -85)
k(["A"], ["V", "Y"], -110); k(["A"], ["T"], -135); k(["A"], ["W"], -70); k(["A"], ["v", "w", "y"], -35)
k(["V", "Y"], ["A"], -110); k(["T"], ["A"], -135); k(["W"], ["A"], -70); k(["P", "F"], ["A"], -100); k(["F", "P"], ["a", "o", "e"], -30)
k(["L"], ["T", "Y", "V"], -140); k(["L"], ["W", "y", "v"], -75); k(["L"], ["quoteright", "quotedblright", "quotesingle"], -150)
k(["r", "v", "w", "y"], ["period", "comma"], -105); k(["r"], ROUND, -14); k(["R"], ["T", "V", "Y"], -35)
k(["k", "x"], ["c", "e", "o"], -22); k(["D", "O", "Q"], ["A", "V", "Y", "T"], -38); k("T V W Y".split(), ["hyphen", "endash"], -90)

for name, wt, t in (("Regular", 400, .1), ("Medium", 500, .27), ("SemiBold", 600, .6)):
    glyphs, widths, cmap, bad = {}, {}, {}, []
    names = [n for n in sets["Regular"].keys()]
    order = [".notdef"]
    data = {}
    for n in names:
        a, wa, uni = rec("Regular", n); v, w = a, wa
        if t:
            b, wb, _ = rec("Bold", n); m = mix(a, b, t)
            if m is None: m = stroke(a, b, t)  # $, cent and o-slash are drawn in a different number of pieces
            if m is None: bad.append(n); continue
            v, w = m, wa + (wb - wa) * t
        if not uni and n != ".notdef": continue
        data[n] = (v, w, uni)
    if bad: print(name, "cannot be mixed:", bad)
    order += sorted(n for n in data if n != ".notdef")
    for n in order:
        v, w, uni = data.get(n, ([], 1024, []))
        tt = TTGlyphPen(None); q = Cu2QuPen(tt, 1.0, reverse_direction=True)
        for op, args in v: getattr(q, op)(*args)
        g = tt.glyph(); glyphs[n] = g; widths[n] = (round(w), 0)
        for u in uni: cmap[u] = n
    fb = FontBuilder(2048, isTTF=True)
    fb.setupGlyphOrder(order); fb.setupCharacterMap(cmap); fb.setupGlyf(glyphs)
    gt = fb.font["glyf"]
    for n in order:
        g = gt[n]
        if g.numberOfContours > 0: g.flags[0] |= 0x40  # shapes may overlap
        widths[n] = (widths[n][0], g.xMin if g.numberOfContours > 0 else 0)
    fb.setupHorizontalMetrics(widths)
    fb.setupHorizontalHeader(ascent=2210, descent=-514)
    lic = "Copyright 2015, Microsoft Corporation, with Reserved Font Name Selawik. Modified version under another name."
    fb.setupNameTable(dict(copyright=lic, familyName="Hub Sans", styleName=name, uniqueFontIdentifier=f"HubSans-{name}", fullName=f"Hub Sans {name}", psName=f"HubSans-{name}", version="Version 1.000", licenseDescription="This Font Software is licensed under the SIL Open Font License, Version 1.1.", licenseInfoURL="https://openfontlicense.org"))
    fb.setupOS2(sTypoAscender=1491, sTypoDescender=-431, sTypoLineGap=307, usWinAscent=2210, usWinDescent=514, sxHeight=974, sCapHeight=1434, usWeightClass=wt, fsType=0)
    fb.setupPost()
    pairs = {}
    for (l, r), v in KERN.items():
        if l in data and r in data: pairs.setdefault(l, []).append((r, v))
    fea = "languagesystem DFLT dflt; languagesystem latn dflt; feature kern {\n" + "\n".join(f"pos {l} {r} {v};" for l, rs in pairs.items() for r, v in rs) + "\n} kern;"
    fb.addOpenTypeFeatures(fea)
    fb.font.flavor = "woff2"
    p = out / f"hub-sans-{wt}.woff2"; fb.save(p)
    dig = {widths[n][0] for n in "zero one two three four five six seven eight nine".split()}
    print(p.name, p.stat().st_size, "bytes,", len(order), "letters, digit widths", dig, "missing", [hex(x) for x in range(32, 127) if x not in cmap])
