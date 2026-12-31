"""Draws the glass shapes in the banner: light is followed through each solid, one ray per point.
Original artwork, made only by this file.   python3 glass.py <folder for the pictures>"""
import sys, pathlib
import numpy as np
from PIL import Image, ImageFilter
out = pathlib.Path(sys.argv[1]); SS = 2
N = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def rot(ax, ay, az):
    cx, sx, cy, sy, cz, sz = np.cos(ax), np.sin(ax), np.cos(ay), np.sin(ay), np.cos(az), np.sin(az)
    return np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]) @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
def torus(p, R, r): q = np.hypot(p[:, 0], p[:, 1]) - R; return np.hypot(q, p[:, 2]) - r
def disc(p, R, h, e):
    d0 = np.hypot(p[:, 0], p[:, 1]) - R + e; d1 = np.abs(p[:, 2]) - h + e
    return np.minimum(np.maximum(d0, d1), 0) + np.hypot(np.maximum(d0, 0), np.maximum(d1, 0)) - e
def box(p, b, e):
    q = np.abs(p) - np.array(b) + e
    return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - e
def capsule(p, L, r): q = p.copy(); q[:, 0] -= np.clip(q[:, 0], -L, L); return np.linalg.norm(q, axis=1) - r

def env(d, tint):
    """A dark studio: deep blue below, violet above, and three long soft lights."""
    x, y, z = d[:, 0], d[:, 1], d[:, 2]
    t = (y * .5 + .5)[:, None]
    c = np.array([.05, .03, .30]) * (1 - t) + np.array([.17, .13, .72]) * t
    def strip(a, w, col, s): return (np.exp(-(a / w) ** 2) * s)[:, None] * np.array(col)
    c = c + strip(y - .62 - .25 * x, .075, [.92, .96, 1.], 1.9) * (z < .55)[:, None]
    c = c + strip(x + .74 + .2 * y, .10, [.36, .78, 1.], 1.35)
    c = c + strip(x - .80, .09, [.80, .36, 1.], 1.25)
    c = c + strip(y + .78 - .3 * x, .13, [1., .38, .70], .75)
    return c * (0.75 + .25 * np.array(tint))

def render(name, sdf, M, size, tint, absorb, view=1.32, blur=0, ior=1.36, mark=None):
    n = size * SS
    g = (np.arange(n) + .5) / n * 2 - 1
    X, Y = np.meshgrid(g * view, -g * view)
    o = np.stack([X.ravel(), Y.ravel(), np.full(n * n, 3.2)], 1); d = np.tile([0., 0., -1.], (n * n, 1))
    f = lambda p: sdf(p @ M)
    def march(o, d, sign, far, steps=90):
        t = np.full(len(o), .02 if sign < 0 else 0.); alive = np.ones(len(o), bool)
        for _ in range(steps):
            i = np.where(alive)[0]
            if not len(i): break
            s = f(o[i] + d[i] * t[i, None]) * sign; t[i] += np.maximum(s, 0) * .92 + 1e-5
            alive[i] = (s > 7e-4) & (t[i] < far)
        return t
    def normal(p):
        e = 1.5e-3; return N(np.stack([f(p + v) - f(p - v) for v in np.eye(3) * e], 1))
    t = march(o, d, 1, 6.4); hit = t < 6.3
    p = o[hit] + d[hit] * t[hit, None]; di = d[hit]; n1 = normal(p)
    def refr(i, nn, eta):
        c = -(i * nn).sum(1); k = 1 - eta ** 2 * (1 - c ** 2)
        return np.where(k[:, None] > 0, eta * i + (eta * c - np.sqrt(np.maximum(k, 0)))[:, None] * nn, i + 2 * c[:, None] * nn)
    refl = lambda i, nn: i - 2 * (i * nn).sum(1)[:, None] * nn
    fres = .04 + .96 * (1 - np.clip(-(di * n1).sum(1), 0, 1)) ** 5
    col = np.zeros((len(p), 3))
    for ch, k in enumerate((ior - .018, ior, ior + .018)):  # the three colours bend a little differently
        r = N(refr(di, n1, 1 / k)); a = p - n1 * 4e-3; L = march(a, r, -1, 5); q = a + r * L[:, None]; n2 = -normal(q); r2 = N(refr(r, n2, k))
        body = env(r2, tint)[:, ch] * np.exp(-absorb[ch] * L)
        col[:, ch] = body + .10 * tint[ch] * np.clip(1 - np.exp(-1.4 * L), 0, 1)
    rl = env(refl(di, n1), [1, 1, 1])
    col = col * (1 - fres[:, None]) + rl * (fres[:, None] * 1.0 + .05)
    rim = (1 - np.clip(-(di * n1).sum(1), 0, 1)) ** 3
    col += rim[:, None] * np.array([.30, .42, .95]) * .55
    if mark is not None: col = mark(p @ M, n1 @ M, col)
    col = np.clip(col, 0, None); col = 1 - np.exp(-1.55 * col)
    img = np.zeros((n * n, 4)); img[hit, :3] = np.clip(col, 0, 1) ** (1 / 1.35); img[hit, 3] = 1
    im = img.reshape(n, n, 4); a = im[..., 3:]; im[..., :3] *= a
    im = im.reshape(size, SS, size, SS, 4).mean((1, 3)); a = im[..., 3:]; im[..., :3] = np.where(a > 0, im[..., :3] / np.maximum(a, 1e-6), 0)
    I = Image.fromarray((im * 255).round().astype("uint8"), "RGBA")
    if blur:
        pre = np.asarray(I).astype(float); pre[..., :3] *= pre[..., 3:] / 255
        b = np.stack([np.asarray(Image.fromarray(pre[..., c].astype("uint8")).filter(ImageFilter.GaussianBlur(blur))) for c in range(4)], -1).astype(float)
        b[..., :3] = np.where(b[..., 3:] > 0, b[..., :3] * 255 / np.maximum(b[..., 3:], 1), 0); I = Image.fromarray(np.clip(b, 0, 255).astype("uint8"), "RGBA")
    I.save(out / f"{name}.webp", quality=82, alpha_quality=90, method=6); I.save(out / f"{name}.png")
    print(name, (out / f"{name}.webp").stat().st_size)

def dots(p, n, col):
    "A fine grid of points set into the flat face."
    g = .085; u = np.mod(p[:, 0], g) - g / 2; v = np.mod(p[:, 1], g) - g / 2
    k = np.clip((.021 - np.hypot(u, v)) / .008, 0, 1) * (np.abs(n[:, 2]) > .96) * (np.hypot(p[:, 0], p[:, 1]) < .80)
    return col * (1 - .55 * k[:, None]) + np.array([.55, .95, 1.]) * .75 * k[:, None]

WHICH = sys.argv[2].split(",") if len(sys.argv) > 2 else None
def go(name, *a, **k):
    if not WHICH or name in WHICH: render(name, *a, **k)
go("ring", lambda p: torus(p, .86, .30), rot(.95, .42, .2), 400, [.62, .70, 1.], [.55, .42, .10])
go("coin", lambda p: np.minimum(disc(p, .98, .17, .10), disc(p - np.array([0, 0, -.46]), .98, .17, .10)), rot(-.98, .42, -.25), 380, [.40, .95, 1.], [.95, .28, .16], mark=dots)
go("links", lambda p: np.minimum(torus(p - np.array([-.42, 0, 0]), .52, .15), torus((p - np.array([.42, 0, 0]))[:, [0, 2, 1]], .52, .15)), rot(.6, .5, .55), 420, [.92, .55, 1.], [.20, .80, .12])
go("bar", lambda p: capsule(p, .72, .27), rot(.2, .5, .62), 300, [.55, .62, 1.], [.65, .50, .08], blur=2.2)
