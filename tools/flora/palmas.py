"""Palmas de abanico (Washingtonia, Brahea) y de pluma (Phoenix)."""
from nucleo import *
from arboles import COR, HOJ
def hoja_abanico(M, base, d, up, lp, S, cel, col, nrm, flex, caida, det=True, nc=2):
    """peciolo + abanico con las coordenadas del mosaico: centro del abanico en (0.5, 0.36)"""
    lado = unit(np.cross(d, up)); up = unit(np.cross(lado, d)); cx, cy = (cel % nc) / nc, (cel // nc) / nc; uv = lambda x, y: np.stack([cx + np.clip(x, .004, .996) / nc, cy + (1 - np.clip(y, .004, .996)) / nc], -1); o = base + d * lp + V(0, -1, 0) * caida * lp * .25
    n = 7 if det else 3; u = np.linspace(0, 1, n); P = base + d * (lp * u)[:, None] + V(0, -1, 0) * (caida * lp * .25 * u * u)[:, None]; w = np.linspace(.058, .030, n) * S * .8; Q = np.stack([P - lado * w[:, None] / 2, P + up * w[:, None] * .22, P + lado * w[:, None] / 2], 1).reshape(-1, 3); T = np.stack([uv(np.array([.478, .5, .522]), np.full(3, .03 + .30 * t)) for t in u]).reshape(-1, 2); F = [[3 * i + j, 3 * i + j + 1, 3 * i + j + 3] for i in range(n - 1) for j in (0, 1)] + [[3 * i + j + 1, 3 * i + j + 4, 3 * i + j + 3] for i in range(n - 1) for j in (0, 1)]; W = np.stack([np.repeat(flex * u, 3), np.zeros(3 * n)], -1); M.add(Q, unit(up * .7 + nrm * .5), T, np.asarray(col) * .9, W, F)
    na, nr = (17, 5) if det else (5, 2); a = np.radians(np.linspace(-147, 147, na)); r = np.linspace(0, .655, nr); R, Aa = np.meshgrid(r, a, indexing='ij'); x, y = np.sin(Aa) * R, np.cos(Aa) * R
    if not det: x, y = x * 1.02, y * 1.02
    q = R / .655; z = .16 * np.abs(x) - .05 * q - caida * .34 * q ** 2.4 * .655 + (.012 * np.cos(np.arange(na) * np.pi)[None] * q if det else 0); P = o + (lado * x[..., None] + d * y[..., None] + up * z[..., None]) * S; P[..., 1] -= caida * .20 * S * q ** 3; G = np.stack([P.reshape(-1, 3)[:, i] for i in range(3)], -1); F = []
    for i in range(nr - 1):
        for j in range(na - 1): k = i * na + j; F += [[k, k + 1, k + na], [k + 1, k + na + 1, k + na]]
    N = unit(up[None] * .9 + nrm[None] * .45 + (lado[None] * np.sign(x).reshape(-1, 1) * -.18)); W = np.stack([flex * (1 + .35 * q).ravel() / 1.35, (q ** 2).ravel()], -1); M.add(G, N, uv(.5 + x, .36 + y).reshape(-1, 2), np.asarray(col) * (.80 + .20 * q.reshape(-1, 1)), W, F)
def palma(e, seed):
    rng = np.random.default_rng(seed); H = e['h'] * rng.uniform(.93, 1.06); MC, ML, BC, BL = Malla(), Malla(), Malla(), Malla(); S = e['abanico']; ht = H - S * e.get('alza', .95); r0 = e['r']; ln = rng.normal(size=2) * e.get('inclina', .02) * ht; n = 24; t = np.linspace(-.25 / ht, 1, n); P = np.stack([ln[0] * np.clip(t, 0, 1) ** 2, t * ht, ln[1] * np.clip(t, 0, 1) ** 2], -1); R = r0 * (1 - (1 - e.get('punta', .62)) * smooth(0, .9, t)) * (1 + .38 * np.exp(-np.clip(t, 0, 1) * ht / (r0 * 1.9))); f = rng.uniform(0, 6, 2); u = max(1, round(2 * np.pi * r0 / .95)); tubo(MC, P, R, 22, e.get('vt', 1.9), u, .92 + .08 * np.sin(t * 9), None, lambda a, tt: 1 + .035 * np.sin(a * 3 + f[0]) + .02 * np.sin(a * 7 + f[1])); tubo(BC, P[ralo(n, 4)], R[ralo(n, 4)], 8, e.get('vt', 1.9), u); c = P[-1]; nf = e['hojas']; gr = np.pi * (3 - 5 ** .5)
    for i in range(nf):
        q = (i + .5) / nf; el = np.radians(84 - 112 * q ** .92 + rng.normal() * 4); a = i * gr + rng.normal() * .12; h = V(np.cos(a), 0, np.sin(a)); d = h * np.cos(el) + V(0, 1, 0) * np.sin(el); b = c + h * R[-1] * .6 + V(0, .30 * S * (1 - q) - .05, 0) * .6; s = S * rng.uniform(.88, 1.08) * (.72 + .28 * smooth(0, .22, q)); lp = e['peciolo'] * rng.uniform(.9, 1.1) * (.55 + .45 * smooth(0, .3, q)); cel = 0 if i % 2 else 2; col = (.78 + .22 * (1 - q)) * (1 + rng.normal(size=3) * .02) * (1 + rng.normal() * .05); nn = unit(h * .55 + V(0, .75, 0)); ca = .25 + .95 * q; up = V(0, 1, 0) if abs(d[1]) < .97 else -h
        hoja_abanico(ML, b, d, up, lp, s, cel, np.clip(col, 0, 1), nn, .55 + .35 * q, ca)
        if i % 2 == 0: hoja_abanico(BL, b, d, up, lp, s * 1.22, cel, np.clip(col, 0, 1), nn, .55 + .35 * q, ca, False)
    nm = e.get('falda', 0); lf = e.get('largo_falda', 1.4)
    for i in range(nm):                                                              # hojas secas colgando junto al tronco
        q = i / max(nm - 1, 1); y = c[1] - .04 - lf * q; a = i * gr + rng.normal() * .2; h = V(np.cos(a), 0, np.sin(a)); k = np.interp(y, P[:, 1], np.arange(n)); pc = P[int(k)]; rt = R[int(k)]; d = unit(h * (.42 - .22 * q + rng.normal() * .05) + V(0, -1, 0)); b = V(pc[0], y, pc[2]) + h * rt * .9; col = np.clip(rng.uniform(.68, 1.) * (1 - .22 * q) * (1 + rng.normal(size=3) * .02), 0, 1) * np.ones(3); nn = unit(h + V(0, .15, 0))
        hoja_abanico(ML, b, d, h, e['peciolo'] * .42, S * rng.uniform(.62, .84), 1, col, nn, .12 + .12 * (1 - q), .05)
        if i % 3 == 0: hoja_abanico(BL, b, d, h, e['peciolo'] * .42, S * 1.05, 1, col, nn, .15, .05, False)
    for i in range(e.get('flor', 3)):
        a = rng.uniform(0, 6.28); h = V(np.cos(a), 0, np.sin(a)); d = unit(h + V(0, .75, 0)); s, _ = marco(d); carta(ML, c + h * R[-1] * .5, d, s, S * 1.7, S * .8, 3, unit(h + V(0, .8, 0)), (.95,) * 3, .9, 4, .85)
    return {COR: (MC, BC), HOJ: (ML, BL)}
def panicula(seed, col='#e9dcb4'):
    s = Lienzo(1024, 1, seed=seed); g = s.rng; s.tallo([(.5, 0), (.5, .5), (.53, .96)], .016, .006, '#a8a05c')
    for i in range(22):
        y = .25 + .7 * i / 22; m = (-1) ** i; x1 = .5 + m * (.34 - .22 * i / 22); s.tallo([(.5, y), ((.5 + x1) / 2, y + .05), (x1, y + .015)], .006, .003, '#b5ab66')
        for j in range(26): u = g.random(); s.disco(.5 + (x1 - .5) * u + g.normal() * .008, y + .05 * np.sin(np.pi * u) + .015 * u - g.random() * .05, .0085, var(g, col, .1, .02), .2, .92)
    return s.final()
def palma_pluma(e, seed):
    rng = np.random.default_rng(seed); H = e['h'] * rng.uniform(.94, 1.05); MC, ML, BC, BL = Malla(), Malla(), Malla(), Malla(); L = e['fronda']; ht = H - L * .62; r0 = e['r']; n = 20; t = np.linspace(-.25 / ht, 1, n); P = np.stack([0 * t, t * ht, 0 * t], -1); R = r0 * (1 + .25 * np.exp(-np.clip(t, 0, 1) * ht / (r0 * 2))) * np.where(t > .93, 1.12, 1); u = max(1, round(2 * np.pi * r0 / .7)); tubo(MC, P, R, 22, 1.2, u); tubo(BC, P[ralo(n, 4)], R[ralo(n, 4)], 8, 1.2, u); c = P[-1]; nf = e['hojas']; gr = np.pi * (3 - 5 ** .5)
    for i in range(nf):
        q = (i + .5) / nf; el = np.radians(86 - 104 * q ** .9 + rng.normal() * 4); a = i * gr; h = V(np.cos(a), 0, np.sin(a)); d = h * np.cos(el) + V(0, 1, 0) * np.sin(el); l = L * rng.uniform(.9, 1.06) * (.75 + .25 * smooth(0, .2, q)); lado = V(-h[2], 0, h[0]); col = np.clip((.80 + .20 * (1 - q)) * (1 + rng.normal() * .05), 0, 1) * np.ones(3); nn = unit(h * .45 + V(0, .85, 0))
        for M, fi in ((ML, 9), (BL, 3)):
            if M is BL and i % 2: continue
            uu = np.linspace(0, 1, fi + 1); ca = .35 + .55 * q; Q = c + d * (l * uu)[:, None] + V(0, -1, 0) * (ca * l * .55 * uu ** 2.2)[:, None]; T = unit(np.gradient(Q, axis=0)); N = unit(np.cross(lado, T)); N *= np.sign(N[:, 1:2] + 1e-6); w = L * .36 * (1.3 if M is BL else 1); X = np.stack([Q - lado * w / 2 + N * w * .17, Q, Q + lado * w / 2 + N * w * .17], 1).reshape(-1, 3); cel = 0 if i % 2 else 2; cx, cy = cel % 2 / 2, cel // 2 / 2; uv = np.array([[cx + .5 * x, cy + .5 * (1 - v)] for v in np.linspace(.004, .996, fi + 1) for x in (.01, .5, .99)]); F = [[3 * k + j, 3 * k + j + 1, 3 * k + j + 3] for k in range(fi) for j in (0, 1)] + [[3 * k + j + 1, 3 * k + j + 4, 3 * k + j + 3] for k in range(fi) for j in (0, 1)]; M.add(X, nn, uv, col, np.stack([np.repeat(uu * .9, 3), np.repeat(uu, 3) * np.tile([1, .1, 1], fi + 1)], -1), F)
    for i in range(e.get('datiles', 5)): a = i * 1.26 + .3; h = V(np.cos(a), 0, np.sin(a)); d = unit(h + V(0, .2, 0)); s, _ = marco(d); carta(ML, c, d, s, L * .42, L * .24, 3, unit(h + V(0, .4, 0)), (.95,) * 3, .3, 4, 1.5)
    return {COR: (MC, BC), HOJ: (ML, BL)}
def pluma(seed, col):
    s = Lienzo(1024, 1, seed=seed); g = s.rng
    for i in range(62):
        y = .05 + .90 * i / 62; l = .46 * np.sin(np.pi * (.16 + .80 * i / 62)) ** .6
        for m in (-1, 1): s.hoja(.5, y, m * (68 - 34 * i / 62 + g.normal() * 3), l * g.uniform(.94, 1.04), .017, 'lanza', var(g, col, .12), rib=.25, fold=.16, shade=.9)
    s.tallo([(.5, 0), (.5, .5), (.5, .97)], .018, .005, '#9aa05a'); return s.final()
def pm(cor, tiles): return lambda: {COR: dict(albedo=(k := corteza(*cor))[0], normal=k[1]), HOJ: dict(albedo=atlas(tiles(), 2, 768), alpha=True, corte=.35)}
_ab = lambda v, s='#a98a5e': lambda: [abanico(1, v), abanico(2, s, seco=True), abanico(3, v), panicula(4)]
def esp(nombre, e, cor, tiles, viento, f=palma, **k): return dict(nombre=nombre, h=e['h'], gen=lambda s: f(e, s), mats=pm(cor, tiles), viento=viento, variantes=3, **k)
PV = dict(sway=.012, rama=.30, hoja=.03)
P = {}
P['washingtonia'] = esp('Palma washingtonia', dict(h=5.4, r=.27, abanico=1.30, peciolo=.82, hojas=36, falda=44, largo_falda=1.35, punta=.72, alza=1.15), ('anillos', '#8d7c69', '#46382c', '#a89b88'), _ab('#84a04c'), PV, clase='Palmas')
P['washingtonia-alta'] = esp('Palma washingtonia alta', dict(h=12, r=.24, abanico=1.25, peciolo=.80, hojas=34, falda=40, largo_falda=1.5, punta=.55, alza=1.15, inclina=.035), ('anillos', '#94836f', '#4b3c30', '#ada18e', 512, 1024, 2), _ab('#7d9c46'), dict(sway=.030, rama=.32, hoja=.03), clase='Palmas', nuevo=True)
P['palma-azul'] = esp('Palma azul', dict(h=4.6, r=.24, abanico=1.25, peciolo=.90, hojas=38, falda=22, largo_falda=.6, punta=.85, alza=1.1, flor=5), ('anillos', '#857a6e', '#443a32', '#a09688', 512, 1024, 3), _ab('#a4bcb8', '#b0a080'), PV, clase='Nativas de Baja California', nuevo=True)
P['palma-datilera'] = esp('Palma datilera', dict(h=7.5, r=.24, fronda=3.0, hojas=46), ('placas', '#85705a', '#3f3226', '#a08c74', 512, 1024, 4), lambda: [pluma(1, '#7d9878'), pluma(2, '#7d9878'), pluma(3, '#86a07c'), panicula(4, '#c97a2c')], dict(sway=.018, rama=.38, hoja=.03), palma_pluma, clase='Palmas', nuevo=True)
