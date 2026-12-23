"""Ringrider, the lettering for Space Cowboy.

A wood-type slab from a saloon poster, heavy at top and bottom and thin up the middle, with the
round corners of a porthole. Two weights: 600 for menus, 900 for titles, where every O is a ringed
planet, the A has a star in it, and an orbit has been cut through the rest.

    pip install fonttools brotli shapely && python3 tools/font/make.py
"""
import math, pathlib
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from shapely import affinity
from shapely.geometry import MultiPolygon, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

OUT = pathlib.Path(__file__).resolve().parents[2] / 'src/ui'
CAP, SMALL = 700, 560


def U(*s): return unary_union([q for q in s if q is not None])
def ell(x, y, rx, ry, turn=0): return affinity.rotate(affinity.scale(Point(x, y).buffer(1, 24), rx, ry), turn, origin=(x, y))
def poly(*p): return Polygon(p).buffer(0)
def star(x, y, r, n=5, k=0.42, turn=90): return Polygon([(x + (r if i % 2 == 0 else r * k) * math.cos(math.radians(turn + i * 180 / n)), y + (r if i % 2 == 0 else r * k) * math.sin(math.radians(turn + i * 180 / n))) for i in range(n * 2)])


def rr(x0, y0, x1, y1, r=0, corners='abcd'):
    """A box with chosen corners rounded: a top left, b top right, c bottom right, d bottom left."""
    r = max(0, min(r, (x1 - x0) / 2, (y1 - y0) / 2)); b = box(x0, y0, x1, y1)
    if r < 1: return b
    for c, (x, y, sx, sy) in {'a': (x0, y1, 1, -1), 'b': (x1, y1, -1, -1), 'c': (x1, y0, -1, 1), 'd': (x0, y0, 1, 1)}.items():
        if c in corners: b = b.difference(box(min(x, x + sx * r), min(y, y + sy * r), max(x, x + sx * r), max(y, y + sy * r)).difference(ell(x + sx * r, y + sy * r, r, r)))
    return b


class Face:
    def __init__(s, h, V, H, title): s.h, s.V, s.H, s.title = h, V, H, title; s.T = H * 0.78; s.o = 30

    # Parts
    def ring(s, x0, y0, x1, y1, r=165, corners='abcd', H=None):
        H = H or s.H; r = min(r, (y1 - y0) * 0.42)
        return rr(x0, y0, x1, y1, r, corners).difference(rr(x0 + s.V, y0 + H, x1 - s.V, y1 - H, max(18, r - s.V * 0.75), corners))
    def foot(s, x, y, w=None):
        """A slab across the end of a stem centred on x, sitting on y or hanging from it."""
        w = w or s.V / 2 + s.o; up = y < s.h / 2; t = s.T; k = 26
        return poly((x - w, y), (x + w, y), (x + w, y + t if up else y - t), (x + s.V / 2, y + t + k if up else y - t - k), (x - s.V / 2, y + t + k if up else y - t - k), (x - w, y + t if up else y - t))
    def stem(s, x, y0=0, y1=None): return box(x - s.V / 2, y0, x + s.V / 2, s.h if y1 is None else y1)
    def post(s, x, top=True, foot=True): return U(s.stem(x), s.foot(x, s.h) if top else None, s.foot(x, 0) if foot else None)
    def leg(s, x0, y0, x1, y1, w=None):
        w = w or s.V; d = w / 2 * math.hypot(x1 - x0, y1 - y0) / abs(y1 - y0)
        return poly((x0 - d, y0), (x0 + d, y0), (x1 + d, y1), (x1 - d, y1))
    def spur(s, x, y, up, l=None):
        """The point on the end of a bar."""
        l = l or s.H * 1.55; w = s.V * 0.72; q = 1 if up else -1
        return poly((x - w, y), (x, y), (x, y + q * l), (x - w * 0.45, y + q * l))

    def glyph(s, c):
        h, V, H, T, o = s.h, s.V, s.H, s.T, s.o; f = getattr(s, '_' + c, None); return f() if f else s.other(c)

    def _A(s):
        h, V, H = s.h, s.V, s.H; w = 450; m = w / 2
        if s.title:
            body = poly((62, 0), (w - 62, 0), (m + 92, h), (m - 92, h)); g = U(body.difference(box(m - 62, -1, m + 62, h * 0.24)), box(0, 0, m - 62, s.T), box(m + 62, 0, w, s.T))
            return g.difference(star(m, h * 0.5, 92)), w
        g = U(s.leg(62, 0, m - 32, h), s.leg(w - 62, 0, m + 32, h), box(m - 104, h - H, m + 104, h), box(95, h * 0.2, w - 95, h * 0.2 + H * 0.62), box(0, 0, 138, s.T), box(w - 138, 0, w, s.T)); return g, w
    def _B(s):
        h = s.h; m = h * 0.53; x = s.o; a = s.ring(x, m - s.H * 0.42, 385, h, 150, 'bc'); b = s.ring(x, 0, 410, m + s.H * 0.42, 165, 'bc'); return U(a, b, box(0, 0, x + 9, s.T), box(0, h - s.T, x + 9, h)), 410
    def _C(s):
        h = s.h; g = s.ring(0, 0, 400, h).difference(box(400 - s.V - 1, h * 0.36, 401, h * 0.64)); return U(g, s.spur(400, h - s.H * 0.8, False, h * 0.36 - s.H * 0.8 + 10), None), 400
    def _D(s): h = s.h; return U(s.ring(s.o, 0, 425, h, 200, 'bc'), box(0, 0, s.o + 9, s.T), box(0, h - s.T, s.o + 9, h)), 425
    def _E(s, low=True):
        h, H, V = s.h, s.H, s.V; x = s.o; y = h * 0.52
        g = U(box(x, 0, x + V, h), box(0, h - H, 375, h), s.spur(375, h - H + 2, False, H * 0.62), box(x, y - H * 0.34, 282, y + H * 0.34), poly((282 - V * 0.6, y - H * 0.8), (282, y - H * 0.8), (282, y + H * 0.8), (282 - V * 0.6, y + H * 0.8)))
        return (U(g, box(0, 0, 385, H), s.spur(385, H - 2, True, H * 0.62)), 385) if low else (U(g, box(0, 0, x + V + s.o + 6, s.T)), 375)
    def _F(s): return s._E(False)
    def _G(s):
        h, V, H = s.h, s.V, s.H; g, _ = s._C(); return U(g, box(410 - V, 0, 410, h * 0.42), box(235, h * 0.42 - H * 0.7, 435, h * 0.42)), 435
    def _H(s): a, b = s.V / 2 + s.o, 445 - s.V / 2 - s.o; h = s.h; return U(s.post(a), s.post(b), box(a, h * 0.5 - s.H * 0.36, b, h * 0.5 + s.H * 0.36)), 445
    def _I(s): w = s.V + 2 * s.o + 14; return s.post(w / 2), w
    def _J(s): h = s.h; g = s.ring(0, 0, 330, h * 1.2).intersection(box(0, 0, 331, h)).difference(box(-1, h * 0.38, 330 - s.V - 1, h + 1)); return U(g, s.foot(330 - s.V / 2, h), None), 330 + s.o
    def _K(s):
        h = s.h; a = s.V / 2 + s.o; return U(s.post(a), s.leg(a + 50, h * 0.36, 345, h, s.V * 1.02).intersection(box(a, 0, 500, h)), s.leg(360, 0, a + 115, h * 0.56, s.V * 1.12), box(262, h - s.T, 425, h), box(275, 0, 440, s.T)), 440
    def _L(s): h = s.h; return U(s.stem(s.o + s.V / 2), s.foot(s.o + s.V / 2, h), box(0, 0, 370, s.H), s.spur(370, s.H - 2, True, s.H * 0.75)), 370
    def _M(s):
        h = s.h; w = 570; a = s.V / 2 + s.o; return U(s.post(a, False), s.post(w - a, False), s.leg(w / 2, h * 0.22, a + 14, h, s.V * 1.15), s.leg(w / 2, h * 0.22, w - a - 14, h, s.V * 1.15), box(0, h - s.T, a + 50, h), box(w - a - 50, h - s.T, w, h)), w
    def _N(s):
        h = s.h; w = 465; a = s.V / 2 + s.o; return U(s.post(a, False), s.post(w - a, True, False), s.leg(w - a, 0, a, h, s.V * 1.25).intersection(box(a - s.V / 2, 0, w - a + s.V / 2, h)), box(0, h - s.T, a + 40, h)), w
    def _O(s):
        h = s.h
        if not s.title: return s.ring(0, 0, 425, h, 200), 425
        # A planet, seen from the saddle.
        w = 600; m = w / 2; y = h / 2; r = h * 0.455; a = 17; big, hole = ell(m, y, m * 1.06, h * 0.185, a), ell(m, y, m * 0.8, h * 0.083, a); ring = big.difference(hole); disc = ell(m, y, r, h * 0.5)
        front = affinity.rotate(box(-200, y - 400, w + 200, y), a, origin=(m, y)); near = ring.intersection(front); far = ring.difference(front).difference(disc.buffer(1))
        return U(disc.difference(U(big.intersection(front), hole.intersection(front)).difference(hole.intersection(front)).buffer(17)), near, far.difference(disc.buffer(17))), w
    def _P(s): h = s.h; x = s.o; return U(s.ring(x, h * 0.36, 405, h, 165, 'bc'), s.stem(x + s.V / 2), s.foot(x + s.V / 2, 0), box(0, h - s.T, x + 9, h)), 405
    def _Q(s): h = s.h; g = s.ring(0, 0, 425, h, 200); return U(g, poly((215, h * 0.28), (300, h * 0.28), (455, -60), (330, -60))), 445
    def _R(s): h = s.h; x = s.o; return U(s.ring(x, h * 0.4, 400, h, 165, 'bc'), s.stem(x + s.V / 2), s.foot(x + s.V / 2, 0), box(0, h - s.T, x + 9, h), s.leg(362, 0, 245, h * 0.45, s.V * 1.1), box(290, 0, 438, s.T)), 438
    def _S(s):
        h, V, H = s.h, s.V, s.H; w = 390; m = h * 0.51; q = H * 0.4; gap = h * 0.62
        a = s.ring(4, m - q, w - 8, h, 165); a = a.difference(box(w * 0.5, m - q - 1, w, h * 0.72)).difference(box(w - 8 - V * 1.1, m, w, h * 0.72))
        b = s.ring(0, 0, w, m + q, 165); b = b.difference(box(-1, h * 0.28, w * 0.5, m + q + 1)).difference(box(-1, h * 0.28, V * 1.1, m))
        mid = poly((w * 0.36, m + q), (w * 0.36, m - q), (w * 0.64, m - q), (w * 0.64, m + q))
        return U(a, b, mid, box(w - 8 - V * 0.7, h * 0.68, w - 8, h - 40), box(0, 40, V * 0.7, h * 0.32)), w
    def _T(s): h = s.h; w = 420; m = w / 2; return U(s.stem(m), s.foot(m, 0), box(0, h - s.H, w, h), s.spur(w, h - s.H + 2, False, s.H * 0.72), affinity.scale(s.spur(w, h - s.H + 2, False, s.H * 0.72), -1, 1, origin=(m, 0))), w
    def _U(s): h = s.h; w = 450; x = s.o; g = s.ring(x, 0, w - x, h * 1.3, 185).intersection(box(0, 0, w, h)); return U(g, s.foot(x + s.V / 2, h), s.foot(w - x - s.V / 2, h)), w
    def _V(s): h = s.h; w = 455; m = w / 2; return U(s.leg(m - 22, 0, 74, h, s.V * 1.05), s.leg(m + 22, 0, w - 74, h, s.V * 1.05), box(m - 76, 0, m + 76, s.H * 0.8), box(0, h - s.T, 152, h), box(w - 152, h - s.T, w, h)), w
    def _W(s):
        h = s.h; w = 660; g = []
        for x0, x1 in ((185, 70), (185, w / 2), (w - 185, w / 2), (w - 185, w - 70)): g.append(s.leg(x0 + (18 if x1 > x0 else -18), 0, x1, h, s.V))
        return U(*g, box(122, 0, 248, s.H * 0.8), box(w - 248, 0, w - 122, s.H * 0.8), box(0, h - s.T, 146, h), box(w - 146, h - s.T, w, h), box(w / 2 - 62, h - s.T, w / 2 + 62, h)), w
    def _X(s): h = s.h; w = 440; return U(s.leg(68, 0, w - 78, h, s.V * 1.05), s.leg(w - 68, 0, 78, h, s.V * 1.15), *[box(x, y, x + 150, y + s.T) for x, y in ((0, 0), (w - 150, 0), (8, h - s.T), (w - 158, h - s.T))]), w
    def _Y(s): h = s.h; w = 440; m = w / 2; return U(s.stem(m, 0, h * 0.45), s.foot(m, 0), s.leg(m - 6, h * 0.36, 72, h, s.V), s.leg(m + 6, h * 0.36, w - 72, h, s.V), box(0, h - s.T, 148, h), box(w - 148, h - s.T, w, h)), w
    def _Z(s): h = s.h; w = 390; return U(box(0, h - s.H, w, h), box(0, 0, w, s.H), poly((0, s.H - 30), (V := 0, 0), (120, 0), (w, h - s.H + 30), (w, h), (w - 120, h)), affinity.scale(s.spur(w, h - s.H + 2, False, s.H * 0.55), -1, 1, origin=(w / 2, 0)), s.spur(w, s.H - 2, True, s.H * 0.55)), w

    def other(s, c):
        h, V, H, T = s.h, s.V, s.H, s.T; W = 400  # Figures are all one width.
        fit = lambda g: affinity.translate(g, (W - g.bounds[2] - g.bounds[0]) / 2)
        if c == '0': return fit(s.ring(0, 0, 390, h, 190)), W
        if c == '1': return fit(U(s.stem(150), box(20, 0, 280, H * 0.85), poly((40, h - H * 1.1), (150, h), (150, h - H * 1.5), (40, h - H * 2)))), W
        if c == '2': return fit(U(s.ring(0, h * 0.42, 385, h, 165).difference(box(-1, 0, 200, h - H * 1.5)), box(0, h - H * 1.75, V * 0.9, h - H * 0.9), poly((0, 0), (0, H), (385 - V - 10, h * 0.62), (385, h * 0.62), (385 - 12, h * 0.52), (160, H)), box(0, 0, 390, H), s.spur(390, H - 2, True, H * 0.5))), W
        if c == '3': m = h * 0.52; q = H * 0.4; return fit(U(s.ring(0, m - q, 375, h, 150), s.ring(0, 0, 390, m + q, 165)).difference(box(-1, H * 1.6, V + 30, h - H * 1.6)).difference(box(-1, m - q, 130, m + q))), W
        if c == '4': return fit(U(s.stem(290), box(180, 0, 372, T), box(0, h * 0.24, 400, h * 0.24 + H * 0.82), poly((0, h * 0.24 + 20), (0, h * 0.4), (215, h), (290, h), (290, h - 40), (118, h * 0.36)))), W
        if c == '5': return fit(U(s.ring(0, 0, 390, h * 0.62, 165).difference(box(-1, H * 1.5, V + 1, h * 0.62 - H)).difference(box(-1, h * 0.4, 60, h * 0.7)), box(20, h * 0.62 - H, 200, h * 0.62), box(20, h * 0.62 - H, 20 + V, h), box(20, h - H, 372, h))), W
        if c == '6': return fit(U(s.ring(0, 0, 390, h * 0.62, 165), box(0, 160, V, h - 200), s.ring(0, 0, 380, h, 180).difference(box(200, 0, 400, h - H * 1.6)).difference(box(V, 0, 400, h * 0.5)))), W
        if c == '9': g, _ = s.other('6'); return affinity.rotate(g, 180, origin=(W / 2, h / 2)), W
        if c == '7': return fit(U(box(0, h - H, 385, h), s.leg(150, 0, 385 - V * 0.75, h - 20, V * 1.2), box(68, 0, 262, T * 0.9), affinity.scale(s.spur(385, h - H + 2, False, H * 0.6), -1, 1, origin=(192.5, 0)))), W
        if c == '8': m = h * 0.53; q = H * 0.38; return fit(U(s.ring(12, m - q, 378, h, 150), s.ring(0, 0, 390, m + q, 165))), W
        d = V * 1.15
        if c == '.': return ell(d / 2, d / 2, d / 2, d / 2), d
        if c == ',': return U(ell(d / 2, d / 2, d / 2, d / 2), poly((d * 0.4, 10), (d, d * 0.5), (d * 0.35, -90), (0, -90))), d
        if c == ':': return U(ell(d / 2, d / 2, d / 2, d / 2), ell(d / 2, h * 0.62, d / 2, d / 2)), d
        if c in "'’‘": return poly((0, h), (d, h), (d * 0.72, h - 210), (d * 0.28, h - 210)), d
        if c == '"': return U(poly((0, h), (d * .8, h), (d * 0.6, h - 190), (d * 0.2, h - 190)), poly((d, h), (d * 1.8, h), (d * 1.6, h - 190), (d * 1.2, h - 190))), d * 1.8
        if c == '!': return U(poly((0, h), (d * 1.2, h), (d * 0.85, h * 0.3), (d * 0.35, h * 0.3)), star(d * 0.6, 62, 88)), d * 1.2
        if c == '?': return U(s.ring(0, h * 0.42, 350, h, 150).difference(box(-1, 0, 175, h - H * 1.4)), box(0, h - H * 1.6, V * 0.9, h - H * 0.8), box(128, h * 0.28, 128 + V, h * 0.42 + H), star(128 + V / 2, 62, 88)), 350
        if c in '-–−': w = {'-': 210, '–': 320, '−': 330}[c]; return rr(0, h * 0.5 - H * 0.36, w, h * 0.5 + H * 0.36, 30), w
        if c == '—': return rr(0, h * 0.5 - H * 0.3, 520, h * 0.5 + H * 0.3, 30), 520
        if c == '+': return U(rr(0, h * 0.5 - H * 0.36, 330, h * 0.5 + H * 0.36, 30), rr(165 - V / 2, h * 0.5 - 165, 165 + V / 2, h * 0.5 + 165, 30)), 330
        if c == '/': return s.leg(45, -40, 285, h + 40, V * 0.85), 330
        if c == '%': return U(s.ring(0, h * 0.56, 210, h, 100, H=H * 0.55), s.ring(270, 0, 480, h * 0.44, 100, H=H * 0.55), s.leg(110, 0, 370, h, V * 0.7)), 480
        if c == '&': return U(star(150, h * 0.5, 170)), 300
        if c in '()': g = s.ring(0, -50, 420, h + 50, 200).intersection(box(0, -50, 165, h + 50)); return (g if c == '(' else affinity.scale(g, -1, 1, origin=(82.5, 0))), 165
        if c == '×': return U(affinity.rotate(rr(0, h * 0.45 - 45, 330, h * 0.45 + 45, 20), 45), affinity.rotate(rr(0, h * 0.45 - 45, 330, h * 0.45 + 45, 20), -45)), 330
        if c == '★': return star(190, h * 0.48, 230), 380
        raise KeyError(c)


CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,:\'’‘"!?-–−—+/%&()×★'
KERN = {('A', 'V'): -70, ('A', 'W'): -50, ('A', 'Y'): -60, ('A', 'T'): -50, ('V', 'A'): -70, ('W', 'A'): -50, ('Y', 'A'): -60, ('T', 'A'): -50, ('L', 'T'): -50, ('L', 'Y'): -50, ('L', 'V'): -45, ('P', 'A'): -60, ('F', 'A'): -45, ('O', 'W'): -16, ('W', 'O'): -16, ('O', 'Y'): -22, ('T', 'O'): -10, ('R', 'T'): -14, ('R', 'Y'): -18}


def face(weight, V, H, title):
    glyphs, widths, cmap = {'.notdef': TTGlyphPen(None).glyph(), 'space': TTGlyphPen(None).glyph()}, {'.notdef': (400, 0), 'space': (270 if title else 190, 0)}, {32: 'space', 160: 'space'}
    side = 20 if title else 25
    big, small = Face(CAP, V, H, title), Face(SMALL, V * 0.95, H * 0.88, title)
    def add(name, F, c):
        g, w = F.glyph(c); k = 1 if F is big else 0.9
        if k != 1: g = affinity.scale(g, k, 1, origin=(0, 0)); w *= k
        # Round every corner a little, the way worn wood does, and then take the orbit out.
        g = g.buffer(7, 5).buffer(-15, 5).buffer(8, 5)
        if title and c.isalnum() and c not in 'OA':
            y = F.h * 0.5; m = w / 2; R = 1500; arc = Point(m - 40, y - R).buffer(R + 9, 90).difference(Point(m - 40, y - R).buffer(R - 9, 90)); g = g.difference(affinity.rotate(arc, 7, origin=(m, y)))
        g = affinity.translate(g, side).simplify(0.6); pen = TTGlyphPen(None)
        for p in (g.geoms if isinstance(g, MultiPolygon) else [g]):
            if p.area < 60: continue
            p = orient(p, -1)
            for ringed in (p.exterior, *p.interiors):
                pts = [(round(x), round(y)) for x, y in ringed.coords[:-1]]; pts = [q for i, q in enumerate(pts) if q != pts[i - 1]]
                if len(pts) < 3: continue
                pen.moveTo(pts[0]); [pen.lineTo(q) for q in pts[1:]]; pen.closePath()
        glyphs[name] = pen.glyph(); widths[name] = (round(w + 2 * side), 0)
    for c in CHARS:
        n = c if c.isalpha() else f'uni{ord(c):04X}'; add(n, big, c); cmap[ord(c)] = n
        if c.isalpha(): add(c + '.sc', small, c); cmap[ord(c.lower())] = c + '.sc'
    fb = FontBuilder(1000, isTTF=True); fb.setupGlyphOrder(list(glyphs)); fb.setupCharacterMap(cmap); fb.setupGlyf(glyphs)
    fb.setupHorizontalMetrics({n: (w, getattr(glyphs[n], 'xMin', 0) or 0) for n, (w, _) in widths.items()}); fb.setupHorizontalHeader(ascent=860, descent=-160)
    fb.setupNameTable({'familyName': 'Ringrider', 'styleName': 'Title' if title else 'Regular'}); fb.setupOS2(sTypoAscender=860, sTypoDescender=-160, usWinAscent=880, usWinDescent=180, usWeightClass=weight, sCapHeight=CAP, sxHeight=SMALL); fb.setupPost()
    pairs = ''.join(f'pos {a}{x} {b}{y} {k};' for (a, b), k in KERN.items() for x in ('', '.sc') for y in ('', '.sc') if not (y == '' and x == '.sc')); fb.addOpenTypeFeatures('feature kern { ' + pairs + ' } kern;')
    fb.font.flavor = 'woff2'; f = OUT / f'ringrider-{weight}.woff2'; fb.save(f); print(f.name, f.stat().st_size)


face(600, 92, 142, False)
face(900, 112, 176, True)
