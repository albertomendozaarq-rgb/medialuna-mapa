"""Texturas de la flora: ramitas con hojas, flores y cortezas dibujadas por código."""
import numpy as np
from scipy.ndimage import gaussian_filter, distance_transform_edt, map_coordinates
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def hexc(h): return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
mix = lambda a, b, t: a + (b - a) * np.asarray(t)[..., None]
# forma de la hoja: medio ancho (0..1) según t a lo largo
FORMA = {
 'lanza': lambda t: np.sin(np.pi * np.clip(t, 0, 1) ** .75) ** .9, 'eliptica': lambda t: np.sin(np.pi * np.clip(t, 0, 1)) ** .62, 'ovada': lambda t: np.sin(np.pi * np.clip(t, 0, 1) ** .62) ** .7,
 'redonda': lambda t: np.sqrt(np.clip(1 - (2 * t - 1) ** 2, 0, 1)), 'corazon': lambda t: np.where(t < .28, np.sqrt(np.clip(1 - ((.28 - t) / .28) ** 2 * .75, 0, 1)), np.clip((1 - t) / .72, 0, 1) ** .72), 'aguja': lambda t: np.where(t > .96, (1 - t) / .04, 1.) * np.minimum(1, .5 + t * 6),
 'encino': lambda t: np.sin(np.pi * np.clip(t, 0, 1) ** .9) ** .55 * (1 - .13 * np.abs(np.sin(t * np.pi * 7))), 'petalo': lambda t: np.sin(np.pi * np.clip(t * .93, 0, 1) ** 1.6) ** .6, 'cinta': lambda t: np.clip((1 - t) * 3, 0, 1) ** .6, 'espatula': lambda t: np.sin(np.pi * np.clip(t, 0, 1) ** 1.5) ** .7}
class Lienzo:
    """Mosaico RGBA cuadrado. (0.5,0) es el arranque de la ramita; y crece hacia la punta."""
    def __init__(s, size=512, ss=2, seed=1): s.n = size * ss; s.out = size; s.ss = ss; s.C = np.zeros((s.n, s.n, 3)); s.A = np.zeros((s.n, s.n)); s.rng = np.random.default_rng(seed)
    def _box(s, pts, pad):
        lo = np.floor((pts.min(0) - pad) * s.n).astype(int); hi = np.ceil((pts.max(0) + pad) * s.n).astype(int); m = int(s.n * .012); lo = np.clip(lo, m, s.n - m); hi = np.clip(hi, m, s.n - m)
        if (hi <= lo).any(): return None
        X, Y = np.meshgrid(np.arange(lo[0], hi[0]), np.arange(lo[1], hi[1])); return (slice(lo[1], hi[1]), slice(lo[0], hi[0])), (X + .5) / s.n, (Y + .5) / s.n
    def hoja(s, x, y, ang, L, W, forma='eliptica', col='#4d6b2f', rib=.18, veins=0, fold=.10, edge=None, shade=.78, tip=None, curva=0., alpha=None):
        """ang en grados desde +y (arriba), positivo a la derecha"""
        col = hexc(col) if isinstance(col, str) else np.asarray(col); a = np.radians(ang); d = np.array([np.sin(a), np.cos(a)]); e = np.array([d[1], -d[0]]); p0 = np.array([x, y]); b = s._box(np.stack([p0, p0 + d * L, p0 + d * L * .5 + e * (W / 2 + abs(curva) * L), p0 + d * L * .5 - e * (W / 2 + abs(curva) * L)]), W / 2 + .004)
        if b is None: return
        sl, X, Y = b; t = ((X - x) * d[0] + (Y - y) * d[1]) / L; q = ((X - x) * e[0] + (Y - y) * e[1] - curva * L * np.clip(t, 0, 1) ** 2) / (W / 2); ok = (t > 0) & (t < 1); pr = np.where(ok, FORMA[forma](t), 0); r = np.abs(q) / np.maximum(pr, 1e-4); m = smooth(1.03, .97, r) * ok
        if alpha is not None: m = m * alpha(t, q)
        sh = smooth(1.6, .8, r) * ok * (1 - shade); s.C[sl] *= (1 - sh * s.A[sl])[..., None]                                  # sombra sobre lo de abajo
        c = col * (1 + fold * np.sign(q) * np.minimum(1, np.abs(q) * 6))[..., None]; c = c * (1 - .16 * smooth(.6, 1, r))[..., None]
        if tip is not None: c = mix(c, hexc(tip) if isinstance(tip, str) else tip, smooth(.45, 1, t))
        if veins: c = c * (1 + .09 * np.cos((t * veins - np.abs(q) * 1.5) * 2 * np.pi) * (1 - r * .5))[..., None]
        if rib: c = mix(c, np.minimum(col * 1.55 + .05, 1), rib * 2.2 * smooth(.13, .03, np.abs(q)) * (1 - t * .6))
        if edge is not None: c = mix(c, hexc(edge), smooth(.78, .95, r))
        s.C[sl] = mix(s.C[sl], c, m); s.A[sl] = s.A[sl] + (1 - s.A[sl]) * m
    def tallo(s, pts, w0, w1, col):
        pts = np.array(pts, float); n = 24; u = np.linspace(0, len(pts) - 1.001, n); i = u.astype(int); P = pts[i] + (pts[i + 1] - pts[i]) * (u - i)[:, None]; col = hexc(col) if isinstance(col, str) else col
        for k in range(n - 1):
            w = w0 + (w1 - w0) * k / n; b = s._box(P[k:k + 2], w)
            if b is None: continue
            sl, X, Y = b; d = P[k + 1] - P[k]; t = np.clip(((X - P[k, 0]) * d[0] + (Y - P[k, 1]) * d[1]) / (d @ d + 1e-9), 0, 1); q = np.hypot(X - P[k, 0] - t * d[0], Y - P[k, 1] - t * d[1]); m = smooth(w * .55, w * .42, q); c = col * (1.15 - .5 * np.clip(q / w * 2, 0, 1))[..., None]; s.C[sl] = mix(s.C[sl], c, m); s.A[sl] = s.A[sl] + (1 - s.A[sl]) * m
    def disco(s, x, y, r, col, luz=.25, shade=.8):
        col = hexc(col) if isinstance(col, str) else col; b = s._box(np.array([[x, y]]), r * 1.4)
        if b is None: return
        sl, X, Y = b; q = np.hypot(X - x, Y - y) / r; s.C[sl] *= (1 - (1 - shade) * smooth(1.4, .9, q) * s.A[sl])[..., None]; m = smooth(1.04, .94, q); l = 1 - .35 * q * q + luz * np.exp(-(((X - x) / r + .3) ** 2 + ((Y - y) / r - .35) ** 2) * 6); s.C[sl] = mix(s.C[sl], np.clip(col * l[..., None], 0, 1), m); s.A[sl] = s.A[sl] + (1 - s.A[sl]) * m
    def flor(s, x, y, r, col, petalos=5, centro='#e7c84a', forma='petalo', ancho=.75, rot=None, tip=None):
        k = s.rng.uniform(0, 360) if rot is None else rot; c = hexc(col) if isinstance(col, str) else col
        for i in range(petalos): s.hoja(x, y, k + 360 / petalos * i, r, r * ancho, forma, c * s.rng.uniform(.88, 1.08), rib=.06, fold=.05, shade=.88, tip=tip)
        if centro: s.disco(x, y, r * .2, centro)
    def final(s):
        A = s.A; S, n = s.ss, s.out; ix = distance_transform_edt(A < .5, return_distances=False, return_indices=True); C = s.C[tuple(ix)]; f = lambda M: M.reshape(n, S, n, S, -1).mean((1, 3)); return np.dstack([np.clip(f(C), 0, 1), f(A[..., None])])[::-1]
def var(rng, c, dv=.14, dh=.022): c = hexc(c) if isinstance(c, str) else np.asarray(c); return np.clip(c * rng.uniform(1 - dv, 1 + dv) * (1 + rng.normal(size=3) * dh), 0, 1)
# --------------------------------------------------------------- ramitas
def ramita(seed, col, L=.17, W=.07, forma='eliptica', pares=8, ang=52, tallo='#6b5a38', lados=3, rib=.18, veins=0, tip=None, opuestas=True, cuelga=0., curva=.0, extra=None, largo=.80, nuevas=None, rizo=10, edge=None):
    """rama principal con ramillas laterales y hojas a ambos lados"""
    s = Lienzo(seed=seed); r = s.rng; ejes = [((.5, .0), (.5 + r.normal() * .03, .5), (.5 + r.normal() * .05, largo))]
    for i in range(lados):
        for m in (-1, 1): y = .10 + .58 * (i + r.random() * .5) / max(lados, 1); x = .5; l = (.38 - .18 * y) * r.uniform(.85, 1.15); a = np.radians(m * r.uniform(38, 62)); ejes.append(((x, y), (x + np.sin(a) * l * .55, y + np.cos(a) * l * .5 - cuelga * .05), (x + np.sin(a) * l, y + np.cos(a) * l - cuelga * .18)))
    for e in ejes: s.tallo(e, .012 if e is ejes[0] else .008, .004, tallo)
    items = []
    for k, e in enumerate(ejes):
        P = np.array(e); n = pares if k == 0 else max(3, int(pares * .62)); d0 = np.degrees(np.arctan2(*(P[2] - P[0])))
        for i in range(n):
            u = (i + .6) / n; q = P[0] * (1 - u) ** 2 + 2 * P[1] * u * (1 - u) + P[2] * u * u
            if k == 0 and u < .16: continue
            for m in ((-1, 1) if opuestas else ((-1) ** i,)):
                a = d0 + m * ang * r.uniform(.7, 1.25) * (1 - .45 * u); a = a + cuelga * np.clip((180 * np.sign(a if a else m) - a), -150, 150) * .6; items.append((u + r.random() * .2, q, a + r.normal() * rizo))
        items.append((1.2, P[2], d0 + r.normal() * 8))
    for u, q, a in sorted(items, key=lambda z: z[0]):
        c = var(r, nuevas if nuevas and u > .8 and r.random() < .38 else col); s.hoja(q[0], q[1], a, L * r.uniform(.78, 1.15), W * r.uniform(.8, 1.15), forma, c, rib=rib, veins=veins, tip=tip, curva=curva * r.normal(), edge=edge)
    if extra: extra(s, r)
    return s.final()
def helecho(seed, col, pinnas=11, foliolos=15, L=.42, W=.085, n=3, tallo='#7d8a3c', extra=None):
    """hojas bipinnadas: jacaranda, flamboyán, mezquite"""
    s = Lienzo(seed=seed); r = s.rng; c0 = hexc(col)
    for h in range(n):
        a0 = np.radians((-34, 30, 0)[h % 3] + r.normal() * 5); l = (.80, .78, .92)[h % 3]; f = lambda u: np.array([.5 + np.sin(a0) * l * u, .02 + np.cos(a0) * l * u - .10 * abs(np.sin(a0)) * u * u]); s.tallo([f(0), f(.5), f(1)], .009, .004, tallo)
        for i in range(pinnas):
            u = .16 + .84 * i / pinnas; q = f(u); ll = L * np.sin(np.pi * (.18 + .76 * u)) * .62
            for m in (-1, 1): fol = lambda t, z, N=foliolos: smooth(-.35, .05, np.sin((t * N - np.abs(z) * .35) * 2 * np.pi)) * np.where(np.abs(z) < .07, 1, 1); s.hoja(q[0], q[1], np.degrees(a0) + m * (64 - 22 * u) + r.normal() * 3, ll, W, 'cinta', var(r, c0, .12, .04), rib=.10, fold=.07, alpha=lambda t, z: np.maximum(fol(t, z), np.abs(z) < .08))
        
    if extra: extra(s, r)
    return s.final()
def agujas(seed, col, L=.40, n=150, tallo='#7a5236', largo=.62, w=.0075):
    """ramilla de pino con fascículos"""
    s = Lienzo(seed=seed); r = s.rng; s.tallo([(.5, 0), (.5, .3), (.5 + r.normal() * .03, largo)], .022, .014, tallo)
    for i in range(n): u = (i / n) ** .8; y = .05 + (largo - .05) * u; a = r.choice([-1, 1]) * r.uniform(8, 74) * (1.1 - .55 * u); s.hoja(.5 + r.normal() * .006, y, a, L * r.uniform(.72, 1.05), w * r.uniform(.8, 1.3), 'aguja', var(r, col, .24, .05), rib=0, fold=.15, curva=r.normal() * .06, shade=.9)
    return s.final()
def racimo(seed, pinta, n=40, caja=(.10, .90, .08, .92), fondo=None):
    s = Lienzo(seed=seed); r = s.rng
    if fondo: fondo(s, r)
    for i in range(n): a = r.uniform(0, 2 * np.pi); q = np.sqrt(r.random()); x = .5 + (caja[1] - caja[0]) / 2 * q * np.cos(a); y = (caja[2] + caja[3]) / 2 + (caja[3] - caja[2]) / 2 * q * np.sin(a); pinta(s, r, x, y)
    return s.final()
def abanico(seed, col, seco=False, segs=46, abre=142, corte=.40):
    """hoja de palma washingtonia o azul: segmentos plegados, puntas abiertas con hilos"""
    s = Lienzo(1024, 1, seed=seed); r = s.rng; c = hexc(col); o = np.array([.5, .36])
    for i in np.argsort(np.abs(np.arange(segs) - segs / 2))[::-1]:
        a = -abre + 2 * abre * i / (segs - 1); l = (.60 - .13 * (abs(a) / abre) ** 1.6) * r.uniform(.94, 1.03); w = .060; k = var(r, c, .09, .025); s.hoja(o[0], o[1], a, l, w, 'cinta', k, rib=.16, fold=.17, shade=.86, curva=(r.normal() * (.10 if seco else .025)), tip=np.clip(k * (.82 if seco else 1.12) + (.0 if seco else .03), 0, 1), alpha=lambda t, z: np.where(t < corte, 1, smooth(1.0, .9, np.abs(z) / np.clip(1.06 - (t - corte) * .95, .05, 1))))
        for _ in range(2): q = o + np.array([np.sin(np.radians(a + 2)), np.cos(np.radians(a + 2))]) * l * r.uniform(.55, .9); s.tallo([q, q + r.normal(size=2) * .02, q + r.normal(size=2) * .045], .0022, .0012, '#d9cfae' if not seco else '#b59c74')
    s.tallo([(.5, 0), (.5, .2), tuple(o)], .026, .034, '#8f9a4c' if not seco else '#9a7a50'); return s.final()
# --------------------------------------------------------------- cortezas
_r = np.random.default_rng(5); _n2 = _r.random((64, 64, 16)).astype(np.float32)
def pn(u, v, fu, fv, seed=0):
    """ruido periódico en u y v (0..1)"""
    fu, fv = int(fu), int(fv); g = np.random.default_rng(seed * 977 + fu * 31 + fv).random((fv, fu)); return map_coordinates(g, [np.mod(v * fv, fv), np.mod(u * fu, fu)], order=3, mode='grid-wrap') * 2 - 1
def pf(u, v, fu, fv, o=4, seed=0): return sum(pn(u, v, fu * 2 ** i, fv * 2 ** i, seed + i) * .55 ** i for i in range(o)) / 1.9
def corteza(tipo, c1, c2, c3='#ffffff', w=512, h=1024, seed=1):
    """(albedo, normal). c1 base, c2 grietas, c3 acento"""
    v, u = (np.mgrid[:h, :w] + .5) / np.array([h, w])[:, None, None]; A, B, C = map(hexc, (c1, c2, c3)); n = lambda *a, **k: pf(u, v, *a, seed=seed + k.get('s', 0), o=k.get('o', 4))
    uw = u + .035 * pn(u, v, 4, 6, seed + 50); vw = v + .02 * pn(u, v, 6, 6, seed + 51)
    if tipo == 'fisurada': r = np.abs(pf(uw, vw, 17, 9, 4, seed + 3)); H = smooth(.01, .20, r) * .8 + .2 * n(24, 20, s=7); c = mix(B, A, smooth(.1, .8, H)); c = c * (1 + .22 * n(5, 7, s=9) + .10 * n(40, 60, s=11))[..., None]; c = mix(c, C, smooth(.15, .5, n(6, 10, s=13)) * .25); k = 2.6
    elif tipo == 'placas': # pino
        g = np.random.default_rng(seed); pts = (np.stack(np.meshgrid(np.arange(9), np.arange(14)), -1).reshape(-1, 2) + g.random((126, 2)) * .8) / [9, 14]; from scipy.spatial import cKDTree; P = np.vstack([pts + [i, j] for i in (-1, 0, 1) for j in (-1, 0, 1)]) * [1, 1.15]; d, i = cKDTree(P).query(np.stack([uw, vw * 1.15], -1).reshape(-1, 2), k=2); e = (d[:, 1] - d[:, 0]).reshape(h, w) * 9; idx = (i[:, 0] % 126).reshape(h, w); H = smooth(.04, .42, e) * (.8 + .2 * n(20, 14, s=5)); c = mix(B, A * 1., smooth(.1, .6, H)) * (1 + .30 * (g.random(126)[idx] - .5) + .14 * n(30, 50, s=8))[..., None]; c = mix(c, C, smooth(.1, .5, n(8, 12, s=3)) * .35 * H); k = 3.2
    elif tipo == 'manchas': # eucalipto: se desprende en tiras
        m = pf(uw, vw, 4, 2, 4, seed + 2); m2 = pf(uw + .3, vw, 7, 3, 4, seed + 8); c = mix(A, C, smooth(.02, .10, m)); c = mix(c, B, smooth(.16, .22, m2)); c = c * (1 + .07 * n(30, 14, s=9))[..., None]; H = .5 + .28 * smooth(.02, .06, m) + .35 * smooth(.16, .19, m2) + .05 * n(40, 20, s=4); k = 1.1
    elif tipo == 'anillos': # tronco de palma
        y = v * 26 + .5 * pn(u, v, 5, 8, seed); f = y % 1; H = smooth(0, .16, f) * smooth(1, .75, f) * .6 + .35 * pf(u, v, 60, 6, 3, seed + 4); cr = np.abs(pn(u, v, 26, 9, seed + 6)); c = mix(B, A, smooth(.0, .6, H)) * (1 + .16 * n(8, 10, s=2) + .16 * pf(u, v, 90, 10, 2, seed + 3))[..., None]; c = mix(c, B * .7, smooth(.06, .0, cr) * .6); c = mix(c, C, smooth(.2, .5, n(7, 9, s=12)) * .3); k = 1.9
    elif tipo == 'lisa': H = .5 + .10 * n(6, 30, s=1) + .05 * n(50, 50, s=5); le = smooth(.35, .6, pn(u, v, 40, 90, seed + 2)); c = A * (1 + .12 * n(5, 6, s=3) + .05 * n(30, 40, s=4))[..., None]; c = mix(c, B, le * .5); c = mix(c, C, smooth(.15, .45, n(6, 8, s=9)) * .45); H = H + .15 * le; k = 1.
    dx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) * w / 200 * k; dy = (np.roll(H, -1, 0) - np.roll(H, 1, 0)) * h / 400 * k; N = np.dstack([-dx, dy * 1., np.ones_like(H)]); N /= np.linalg.norm(N, axis=2, keepdims=True); return np.clip(c, 0, 1), N * .5 + .5
