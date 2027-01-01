"""Atlas de mechones y plumas: luminancia + transparencia, dibujados por código."""
import numpy as np
from scipy.ndimage import gaussian_filter
W, H = 128, 512
def clump(seed, n, wave, spread, taper=.6, start=.34, soft=1.):
    rng = np.random.default_rng(seed); S = 2; w, h = W * S, H * S; A = np.zeros((h, w)); L = np.full((h, w), .62); y = np.arange(h); t = y / h
    for i in range(n):
        x0 = rng.normal(0, .14); x1 = x0 * .6 + rng.uniform(-spread, spread); end = rng.uniform(.55, 1) * (1 - .3 * abs(x1) / max(spread, .01)); ph = rng.uniform(0, 6.3); lum = rng.uniform(.62, 1.05)
        x = .5 + x0 * (1 - t) * 1.4 + x1 * t + wave * np.sin(t * (9 + 5 * rng.random()) + ph) * t; r = np.maximum(.030 * rng.uniform(.7, 1.3) * soft * (1 - (t / end) ** 2 * taper) * (t < end), 0); r = np.where(t < end, np.maximum(r, .009), 0)
        for j in np.nonzero(r > 0)[0]:
            a, b = int((x[j] - r[j]) * w), int((x[j] + r[j]) * w) + 1; a, b = max(a, 3), min(b, w - 3)
            if b > a: A[j, a:b] = 1; u = np.linspace(-1, 1, b - a); L[j, a:b] = lum * (1 - .28 * u * u) * (.74 + .34 * t[j])
    A = A.reshape(H, S, W, S).mean((1, 3)); L = gaussian_filter(L, .8).reshape(H, S, W, S).mean((1, 3)); return L, A
def feather(shape, seed, lace=0., barb=46, split=6, shaft=.5):
    rng = np.random.default_rng(seed); y, x = np.mgrid[:H, :W]; t = (y + .5) / H; u = ((x + .5) / W - .5) * 2
    prof = {'contorno': np.minimum(.5 + 1.1 * t, 1) * np.sqrt(np.clip(1 - ((t - .55) / .45).clip(0) ** 2.4, 0, 1)), 'cuello': (.55 + .5 * np.sin(np.pi * np.clip(t * .9, 0, 1))) * np.clip(1 - t, 0, 1) ** .55, 'vuelo': np.minimum(.55 + 1.6 * t, .96) * np.sqrt(np.clip(1 - ((t - .84) / .16).clip(0) ** 2, 0, 1)), 'hoz': np.minimum(.5 + 1.2 * t, .95) * np.clip(1 - t, 0, 1) ** .35}[shape] * .95
    r = np.abs(u) / np.maximum(prof, 1e-3); a = (r < 1).astype(float)
    s = t - np.abs(u) * .17                                                       # barbas inclinadas
    fib = .5 + .5 * np.sin(s * barb * 6.283 + 1.3 * np.sin(u * 3 + seed)); fine = gaussian_filter(rng.random((H, W)), (.7, 2.2)); fine = (fine - fine.mean()) / fine.std()
    for _ in range(split):                                                       # pequeñas aberturas del borde
        c = rng.uniform(.35, .95); side = rng.choice([-1, 1]); a *= ~((np.abs(s - c) < .006 * (r - .55).clip(0) * 4) & (u * side > 0) & (r > .55))
    L = .80 + .10 * fib + .035 * fine - .22 * smooth(.72, 1., r) * (1 - lace) + .1 * t; L *= .72 + .28 * smooth(0, .35, t)
    if lace: L = L * (1 - lace * smooth(.66, .8, np.maximum(r, (t - .72) / .28 * 1.0)))
    L = L + .16 * shaft * np.exp(-(u / .035) ** 2) * (1 - t * .7); L -= .10 * shaft * np.exp(-((u - .07) / .04) ** 2)
    return L, np.clip(gaussian_filter(a, .6), 0, 1)
def barred():
    L, A = feather('vuelo', 7, barb=70, split=5, shaft=1); y = (np.arange(H) + .5) / H; x = np.abs((np.arange(W) + .5) / W - .5) * 2; s = y[:, None] - x[None] * .05
    return L * (1 - .42 * smooth(.35, .75, np.sin(s * 44)) * smooth(.12, .25, y)[:, None] - .30 * smooth(.90, .95, y)[:, None]), A
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
MAKE = {
    'pelo': lambda: clump(1, 26, .02, .30), 'pelo2': lambda: clump(2, 20, .035, .34), 'largo': lambda: clump(3, 30, .05, .24, .5), 'rizo': lambda: clump(4, 17, .13, .26, .3, soft=1.5),
    'rizo2': lambda: clump(8, 15, .15, .30, .3, soft=1.6),
    'pelusa': lambda: clump(5, 34, .03, .40, .75, soft=.62), 'pelusa2': lambda: clump(6, 30, .045, .40, .75, soft=.62),
    'contorno': lambda: feather('contorno', 1), 'contorno2': lambda: feather('contorno', 2, split=10), 'orlada': lambda: feather('contorno', 3, lace=.55), 'barrada': lambda: barred(), 'cuello': lambda: feather('cuello', 4, barb=34), 'vuelo': lambda: feather('vuelo', 5, barb=70, split=8, shaft=1), 'hoz': lambda: feather('hoz', 6, barb=80, split=9, shaft=.7)}
_cache = {}
def tile(n):
    if n not in _cache:
        L, A = MAKE[n](); m = A > .5; L = np.clip(L / L[m].mean() * .91, .30, 1); _cache[n] = (L, A, float((((L[m] + .055) / 1.055) ** 2.4).mean()))
    return _cache[n]
def gain(n): return tile(n)[2]
def atlas(tiles):
    out = np.zeros((H, W * len(tiles), 4))
    for i, n in enumerate(tiles): L, A, _ = tile(n); out[:, i * W:(i + 1) * W, :3] = np.clip(L, 0, 1)[..., None]; A = A.copy(); A[:, :2] = A[:, -2:] = 0; A[-2:] = 0; out[:, i * W:(i + 1) * W, 3] = A
    return out
