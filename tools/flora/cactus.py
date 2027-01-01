"""Cactáceas y suculentas altas del desierto de Baja California."""
from nucleo import *
from arboles import COR, HOJ
CAC = 'Cactus flora'
def costilla_tex(base, claro, espina, seed=1, nar=26, largo=.34):
    """un mosaico = una costilla; cresta al centro con areolas y espinas"""
    h, w = 1024, 128; v, u = (np.mgrid[:h, :w] + .5) / np.array([h, w])[:, None, None]; x = np.abs(u - .5) * 2; c = mix(hexc(claro), hexc(base), smooth(.05, .6, x)) * (1 + .07 * pf(u, v, 4, 24, 4, seed))[..., None]; c = c * (1 - .38 * smooth(.6, 1, x))[..., None]; g = np.random.default_rng(seed)
    for i in range(nar):
        y = (i + .5) / nar; dy = (v - y + .5) % 1 - .5; X, Y = (u - .5), dy * h / w; r = np.hypot(X, Y); a = np.arctan2(Y, X); k = 9; sp = np.abs(np.sin(a * k / 2 + g.uniform(0, 6))); lin_ = smooth(.13, .03, sp * r / .25 * 1.2) * smooth(largo, largo * .8, r) * (r > .03); c = mix(c, hexc(espina), lin_ * .92); c = mix(c, hexc('#e9dfc6'), smooth(.060, .035, r)); 
    H = np.zeros_like(x); return np.clip(c, 0, 1), np.full((8, 8, 3), (.5, .5, 1.))
def columna(M, B, P, R, ribs, hondo, flex, vv=1.3, col=1., esp=None, rng=None, punta=True):
    n = len(P)
    if punta:                                                                         # remate redondeado
        q = np.linspace(0, np.pi / 2, 6)[1:]; T = unit(P[-1] - P[-2]); r = R[-1]; P = np.vstack([P, P[-1] + T * (np.sin(q) * r * 1.1)[:, None]]); R = np.r_[R, np.maximum(r * np.cos(q), r * .04)]; flex = np.r_[flex, np.full(5, flex[-1])]
    pf_ = lambda a, t: 1 - hondo * (.5 + .5 * np.cos(a * ribs)) ** 1.5; lv = ribs * (4 if ribs < 10 else 3); tubo(M, P, R, lv, vv, ribs, col, flex, pf_); s = sorted(set(list(range(0, len(P), 3)) + [len(P) - 1])); tubo(B, P[s], R[s] * (1 - hondo * .35), max(7, ribs // 2), vv, ribs, np.asarray(col)[s] if np.ndim(col) else col, flex[s])
def espinas(M, P, R, ribs, flex, dens, L, cel, rng, col=(1, 1, 1)):
    """estrellas de espinas sobre las costillas"""
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; T = unit(np.gradient(P, axis=0)); X = np.empty_like(P); X[0] = marco(T[0])[0]
    for i in range(1, len(P)): x = X[i - 1] - T[i] * (X[i - 1] @ T[i]); X[i] = unit(x)
    for k in range(ribs):
        a = 2 * np.pi * (k + .5) / ribs
        for d in np.arange(dens * rng.random(), s[-1], dens): i = min(np.searchsorted(s, d), len(P) - 1); D = X[i] * np.cos(a) + np.cross(T[i], X[i]) * np.sin(a); p = np.array([np.interp(d, s, P[:, c]) for c in range(3)]) + D * np.interp(d, s, R) * .98; u = unit(rng.normal(size=3)); S, U = marco(D, u); carta(M, p - U * L / 2 + D * L * .12, U, S, L, L, cel, unit(D + V(0, .2, 0)), col, flex[i], 1, 0, 0, temblor=0)
def estrella(seed, col, n=16, largo=.44):
    s = Lienzo(seed=seed); g = s.rng
    for i in range(n): a = 360 / n * i + g.normal() * 8; l = largo * g.uniform(.6, 1); s.hoja(.5, .5, a, l, .015, 'aguja', var(g, col), rib=.3, fold=.1)
    s.disco(.5, .5, .05, '#efe6cf'); return s.final()
def corona(seed, col, centro='#f0e2a0', n=18): s = Lienzo(seed=seed); s.flor(.5, .5, .44, col, n, None, 'petalo', .30, 0); s.flor(.5, .5, .33, col, n, None, 'petalo', .30, 10, tip='#fff6e0'); s.disco(.5, .5, .12, centro); return s.final()
def organo(e, seed):
    rng = np.random.default_rng(seed); M, B, ML, BL = Malla(), Malla(), Malla(), Malla(); H = e['h']; br = []
    def brazo(P, R, f0=0.): P = np.array(P); n = len(P); fl = f0 + (1 - f0) * np.linspace(0, 1, n) ** 2 * .6; col = (.74 + .26 * smooth(0, .25, (P[:, 1]) / H)); columna(M, B, P, R, e['ribs'], e['hondo'], fl, e.get('vv', 1.2), np.r_[col, np.full(5, col[-1])]); espinas(ML, P, R, e['ribs'], fl, e.get('dens', .22), e.get('esp', .10), 0, rng); br.append((P, R, fl))
    if e.get('tronco', True): n = 18; t = np.linspace(-.04, 1, n); ht = H * rng.uniform(.93, 1.0) - e['r']; P = np.stack([np.sin(t * 2) * H * .012, t * ht, 0 * t], -1); R = e['r'] * (.86 + .14 * np.sin(np.pi * np.clip(t, 0, 1)) + .12 * np.exp(-np.clip(t, 0, 1) * 9)); brazo(P, R)
    k = e['brazos'] + rng.integers(-1, 2)
    for i in range(k):
        a = 2 * np.pi * (i + rng.uniform(-.2, .2)) / k; h = V(np.cos(a), 0, np.sin(a)); rb = e['r'] * rng.uniform(.62, .84)
        if e.get('tronco', True): y0 = H * rng.uniform(.16, .36); y1 = H * rng.uniform(.58, .92); off = e['r'] * rng.uniform(2.1, 3.0); pts = curva([V(0, y0, 0) + h * e['r'] * .5, V(0, y0 + off * .10, 0) + h * off * .72, V(0, y0 + off * .75, 0) + h * off, V(0, (y0 + y1) / 2, 0) + h * off * 1.03, V(0, y1, 0) + h * off * 1.05], 16)
        else: r_ = e['r'] * rng.uniform(1.0, 3.6) * (i > 0); y1 = H * rng.uniform(.5, 1.0) if i else H - e['r']; pts = curva([h * r_ * .8 + V(0, -.1, 0), h * r_ * 1.05 + V(0, y1 * .4, 0), h * r_ * 1.25 + V(0, y1, 0)], 15); rb = e['r'] * rng.uniform(.85, 1.1)
        brazo(pts, np.full(len(pts), rb) * np.r_[.8, np.linspace(.95, 1, len(pts) - 1)], .05)
    for P, R, fl in br:
        for _ in range(e.get('flores', 3)): a = rng.uniform(0, 6.28); D = V(np.cos(a), .9, np.sin(a)); D = unit(D); p = P[-1] + D * R[-1] * .9; s, u = marco(D); z = e['r'] * .9; carta(ML, p - u * z / 2, u, s, z, z, 1, D, (1,) * 3, fl[-1], 1, temblor=0); esfera(ML, p - D * z * .16, z * .17, (.9,) * 3, fl[-1], 6, (1, 1, 1), (.02, .52, .48, .98))
    return {CAC: (M, B), HOJ: (ML, BL)}
def cmat(a, tiles): return lambda: {CAC: dict(albedo=(z := costilla_tex(*a))[0], normal=z[1]), HOJ: dict(albedo=atlas(tiles(), 2, 256), alpha=True, corte=.3)}
CV = dict(sway=.004, rama=.0, hoja=0)
def esp(nombre, e, m, f=organo, viento=CV, variantes=2, **k): return dict(nombre=nombre, h=e['h'], gen=lambda s: f(e, s), mats=m, viento=viento, variantes=variantes, **k)
verde = lambda: piel_cactus('#6d8a4a', '#86a05a')
def piel_cactus(a, b, s=3): v, u = (np.mgrid[:256, :256] + .5) / 256; return np.dstack([mix(hexc(a), hexc(b), smooth(-.3, .5, pf(u, v, 4, 4, 4, s))), np.ones((256, 256))])
C = {}
C['cactus'] = esp('Cactus columnar', dict(h=3.4, r=.15, ribs=8, hondo=.30, brazos=7, tronco=False, flores=1, dens=.19, esp=.11), cmat(('#5d8056', '#86a878', '#e6d8b0', 1, 20), lambda: [estrella(1, '#e9dcb8', 12), corona(2, '#f6f0e4'), verde(), verde()]), clase='Cactáceas')
C['cardon'] = esp('Cardón', dict(h=7.5, r=.34, ribs=14, hondo=.20, brazos=7, flores=4, dens=.36, esp=.13, vv=1.6), cmat(('#627d5c', '#8ba182', '#cfc6b0', 2, 24), lambda: [estrella(1, '#cfc4ac', 18), corona(2, '#f4eedd'), verde(), verde()]), clase='Nativas de Baja California', nuevo=True)
C['pitaya'] = esp('Pitaya agria', dict(h=2.0, r=.075, ribs=8, hondo=.28, brazos=14, tronco=False, flores=1, dens=.20, esp=.11), cmat(('#5c7a58', '#7f9a74', '#b8a898', 3, 22), lambda: [estrella(1, '#c9b8a8', 14), corona(2, '#d86a9a'), verde(), verde()]), clase='Nativas de Baja California', nuevo=True)
def biznaga(e, seed):
    rng = np.random.default_rng(seed); M, B, ML, BL = Malla(), Malla(), Malla(), Malla(); H = e['h'] * rng.uniform(.85, 1.1); r = e['r'] * rng.uniform(.92, 1.08); t = np.linspace(0, 1, 15); P = np.stack([0 * t, -.04 + t * H, 0 * t], -1); R = r * np.clip(np.sin(np.pi * (.14 + .80 * t)), .05, 1) ** .55 * np.where(t > .97, .55, 1); f = np.zeros(15); columna(M, B, P, R, e['ribs'], .22, f, .9, .8 + .2 * t, punta=False); espinas(ML, P, R, e['ribs'], f, e['dens'], e['esp'], 0, rng); tp = P[-1]; esfera(M, tp - V(0, r * .05, 0), r * .5, (1.,) * 3, 0, 10, (1, .35, 1), (.4, 0, .6, .2)); esfera(B, tp - V(0, r * .05, 0), r * .55, (1.,) * 3, 0, 6, (1, .35, 1), (.4, 0, .6, .2))
    for i in range(e.get('flores', 9)): a = i * 2.4; D = unit(V(np.cos(a) * .7, 1, np.sin(a) * .7)); p = tp + V(np.cos(a), 0, np.sin(a)) * r * .42; s, u = marco(D); z = r * .46; carta(ML, p - u * z / 2 + D * r * .10, u, s, z, z, 1, D, (1,) * 3, 0, 1, temblor=0); carta(BL, p - u * z / 2 + D * r * .1, u, s, z, z, 1, D, (1,) * 3, 0, 1, temblor=0) if i % 2 == 0 else None
    return {CAC: (M, B), HOJ: (ML, BL)}
C['biznaga'] = esp('Biznaga', dict(h=.75, r=.30, ribs=18, dens=.065, esp=.105), cmat(('#55774a', '#7d9c62', '#c8563c', 4, 18, .42), lambda: [estrella(1, '#cf6a48', 12), corona(2, '#eec232', '#d8761e'), verde(), verde()]), biznaga, clase='Nativas de Baja California', nuevo=True)
C['asiento-de-suegra'] = esp('Asiento de suegra', dict(h=.62, r=.36, ribs=26, dens=.055, esp=.10, flores=5), cmat(('#6d9050', '#8fb060', '#f0d468', 5, 22, .46), lambda: [estrella(1, '#f2d566', 14), corona(2, '#f0c93a'), verde(), verde()]), biznaga, clase='Cactáceas', nuevo=True)
def paleta_tex(base, claro, espina, seed=1, ne=12, esp_=.030):
    h = w = 768; y, x = (np.mgrid[:h, :w] + .5) / h; c = mix(hexc(base), hexc(claro), smooth(-.4, .6, pf(x, y, 3, 3, 4, seed))) * (1 + .05 * pf(x, y, 40, 40, 2, seed + 3))[..., None]; g = np.random.default_rng(seed); r0 = np.hypot(x - .5, y - .5); c = c * (1 - .18 * smooth(.36, .5, r0))[..., None]
    for i in range(ne + 1):
        for j in range(ne + 1):
            px = (i + .5 * (j % 2)) / ne + g.normal() * .004; py = j / ne + g.normal() * .004; s = .05; a0, a1, b0, b1 = [int(np.clip(q * h, 0, h)) for q in (py - s, py + s, px - s, px + s)]
            if a1 <= a0 or b1 <= b0: continue
            sl = (slice(a0, a1), slice(b0, b1)); X, Y = x[sl] - px, y[sl] - py; r = np.hypot(X, Y); c[sl] = c[sl] * (1 - .22 * smooth(.022, .004, np.hypot(X, Y - .006)))[..., None]; a = np.arctan2(Y, X); sp = np.abs(np.sin(a * 2.5 + g.uniform(0, 6))) * r; c[sl] = mix(c[sl], hexc(espina), smooth(.0026, .0008, sp) * smooth(esp_, esp_ * .8, r) * .95); c[sl] = mix(c[sl], hexc('#d8c89a'), smooth(.0095, .005, r))
    return np.clip(c, 0, 1), np.full((8, 8, 3), (.5, .5, 1.))
def nopal(e, seed):
    rng = np.random.default_rng(seed); M, B, ML, BL = Malla(), Malla(), Malla(), Malla(); pal = []
    def paleta(b, d, lado, L, W, g, niv):
        d = unit(d); lado = unit(lado - d * (lado @ d)); nz = np.cross(d, lado); col = np.clip(rng.uniform(.84, 1.02) * (.78 + .22 * smooth(0, .5, b[1] / e['h'])), 0, 1); fx = min(1, .15 * niv)
        for Mz, nu, nv in ((M, 12, 7), (B, 6, 3)):
            a, v = np.meshgrid(np.linspace(0, 2 * np.pi, nu + 1), np.linspace(0, 1, nv + 1)); pr = np.sin(np.pi * np.clip(v, 0, 1) ** .78) ** .55 * (1 - .15 * (1 - v)); pr[0] = .16; pr[-1] = .02; x, z = np.cos(a) * pr * W / 2, np.sin(a) * pr ** .8 * g / 2; Q = b + d * (v * L)[..., None] + lado * x[..., None] + nz * z[..., None]; N = unit(lado * (np.cos(a) * g / W * 1.4)[..., None] + nz * np.sin(a)[..., None] + d * ((v - .5) * .5)[..., None]); F = []
            for i in range(nv):
                for j in range(nu): k = i * (nu + 1) + j; F += [[k, k + 1, k + nu + 1], [k + 1, k + nu + 2, k + nu + 1]]
            F = np.array(F); q = Q.reshape(-1, 3); fn = np.cross(q[F[:, 1]] - q[F[:, 0]], q[F[:, 2]] - q[F[:, 0]])
            if (fn * N.reshape(-1, 3)[F[:, 0]]).sum() < 0: F = F[:, ::-1]
            Mz.add(q, N.reshape(-1, 3), np.stack([.5 + x / W * .96, .98 - v * .96], -1).reshape(-1, 2), (col,) * 3, (fx, 0), F)
        pal.append((b, d, lado, nz, L, W, g, niv, fx))
        for _ in range(e.get('esp_n', 20)): u, s = rng.uniform(.15, .95), rng.choice([-1, 1]); w = np.sin(np.pi * u ** .78) ** .55 * W / 2; x = rng.uniform(-.95, .95) * w; p = b + d * L * u + lado * x + nz * s * g / 2 * (1 - (x / W * 2) ** 2) ** .5; D = unit(nz * s + lado * x / W); S, U = marco(D, unit(rng.normal(size=3))); z = e['esp']; carta(ML, p - U * z / 2 + D * z * .1, U, S, z, z, 0, D, (1,) * 3, fx, 1, temblor=0)
    frente = []
    for i in range(e['bases']): a = rng.uniform(0, 6.28); h = V(np.cos(a), 0, np.sin(a)); L = e['L'] * rng.uniform(.95, 1.15); g = unit(V(rng.normal(), 0, rng.normal())); paleta(h * e['L'] * .45 * (i > 0) + V(0, -.06, 0), unit(h * .30 * (i > 0) + V(0, 1, 0)), g, L, L * .66, L * .17, 0); frente.append(len(pal) - 1)
    for niv in range(1, e['niveles'] + 1):
        nu = []
        for j in frente:
            b, d, l, nz, L, W, g, _, _ = pal[j]; n = rng.integers(2, 4) if niv < 3 else rng.integers(1, 3)
            for k in range(n): a = (k - (n - 1) / 2) * .95 + rng.normal() * .22; u = .5 + .5 * np.cos(a); p = b + d * L * (.52 + .46 * np.cos(a)) + l * np.sin(a) * W * .46; dd = unit(d * np.cos(a * .8) + l * np.sin(a * .8) + nz * rng.normal() * .35 + V(0, .30, 0)); L2 = L * rng.uniform(.80, .96); paleta(p - dd * L2 * .04, dd, unit(l * np.cos(.5 * rng.normal()) + nz * rng.normal() * .8), L2, L2 * rng.uniform(.60, .70), L2 * .14, niv); nu.append(len(pal) - 1)
        frente = nu
    for j in frente:
        b, d, l, nz, L, W, g, niv, fx = pal[j]
        for k in range(rng.integers(0, e.get('tunas', 5) + 1)):
            a = rng.uniform(-.85, .85); p = b + d * L * (.52 + .47 * np.cos(a)) + l * np.sin(a) * W * .47; dd = unit(d * np.cos(a) + l * np.sin(a)); z = L * .14
            if rng.random() < .72: esfera(ML, p + dd * z * .75, z * .46, (rng.uniform(.9, 1),) * 3, fx, 8, (1, 1.5, 1), (.02, .52, .48, .98)); k % 2 or esfera(BL, p + dd * z * .75, z * .6, (1,) * 3, fx, 4, (1, 1.5, 1), (.02, .52, .48, .98))
            else: s, u = marco(dd); q = z * 1.5; carta(ML, p + dd * z * .5 - u * q / 2, u, s, q, q, 1, dd, (1,) * 3, fx, 1, temblor=0)
    return {CAC: (M, B), HOJ: (ML, BL)}
def nmat(a, tuna='#a8283a', es='#eadfc2'): return lambda: {CAC: dict(albedo=(z := paleta_tex(*a))[0], normal=z[1]), HOJ: dict(albedo=atlas([estrella(1, es, 7), corona(2, '#f0cf3a', '#e0902a', 12), piel_cactus(tuna, '#c2503c'), verde()], 2, 256), alpha=True, corte=.3)}
_n = lambda h, L, ni, ba, **k: dict(h=h, L=L, niveles=ni, bases=ba, esp=L * .22, **k); NV = dict(sway=.006, rama=.012, hoja=0)
C['nopal'] = esp('Nopal', _n(2.3, .52, 3, 4, esp_n=5), nmat(('#6f9258', '#8fae6c', '#ece2c6', 1)), nopal, NV, clase='Cactáceas')
C['nopal-con-tunas'] = esp('Nopal con tunas', _n(1.28, .34, 3, 3, tunas=6, esp_n=7), nmat(('#749660', '#94b074', '#ece2c6', 2)), nopal, NV, clase='Cactáceas')
C['nopal-cultivo-adulto'] = esp('Nopal cultivo adulto', _n(1.23, .36, 2, 3, tunas=2, esp_n=4), nmat(('#6a9a50', '#8cb868', '#d8dcae', 3, 9, .012)), nopal, NV, clase='Cactáceas')
C['nopal-cultivo-joven'] = esp('Nopal cultivo joven', _n(.84, .32, 1, 2, tunas=0, esp_n=3), nmat(('#74a856', '#98c270', '#d8dcae', 4, 9, .012)), nopal, NV, clase='Cactáceas')
C['nopal-morado'] = esp('Nopal morado', _n(1.1, .26, 3, 4, tunas=3, esp_n=8), nmat(('#7d7a86', '#a08a98', '#3a2a2c', 5), '#8a2a5a', '#4a3434'), nopal, NV, clase='Nativas de Baja California', nuevo=True)
def cholla(e, seed):
    rng = np.random.default_rng(seed); M, B, ML, BL = Malla(), Malla(), Malla(), Malla()
    def seg(b, d, L, r, niv):
        P = b + d * np.linspace(0, L, 6)[:, None]; R = r * np.array([.7, 1, 1.05, 1.02, .9, .55]); f = np.full(6, min(1, .12 * niv)); tubo(M, P, R, 8, .5, 3, .85, f); tubo(B, P[[0, 2, 5]], R[[0, 2, 5]] * 1.5, 5, .5, 3, 1., f[:3]); n = int(e['dens'] * L / .1)
        for i in range(n): u = rng.random(); a = rng.uniform(0, 6.28); x, y = marco(d); D = unit(x * np.cos(a) + y * np.sin(a) + d * (.25 if u < .9 else 1)); p = b + d * L * u + D * r * .9; S, U = marco(D, unit(rng.normal(size=3))); z = r * 2.6; carta(ML, p - U * z / 2 + D * r * .35, U, S, z, z, 0, unit(D + V(0, .3, 0)), (rng.uniform(.85, 1),) * 3, f[0], 1, temblor=0)
        if niv < e['niv']:
            for k in range(rng.integers(2, 5) if niv else 7): a = rng.uniform(0, 6.28); x, y = marco(d); t = rng.uniform(.45, 1.0) if niv else rng.uniform(.42, 1); dd = unit(d * rng.uniform(.3, .8) + (x * np.cos(a) + y * np.sin(a)) * .9 + V(0, .25, 0)); seg(b + d * L * t, dd, L * rng.uniform(.5, .72) if niv else e['h'] * .24, r * .82, niv + 1)
    seg(V(0, -.05, 0), unit(V(.05, 1, .03)), e['h'] * .62, e['r'], 0); return {CAC: (M, B), HOJ: (ML, BL)}
C['cholla'] = esp('Cholla güera', dict(h=1.5, r=.055, dens=9, niv=3), cmat(('#8a9a68', '#a8b480', '#f0e6bc', 6, 30, .5), lambda: [estrella(1, '#f2e8c0', 26, .48), corona(2, '#d8c860'), verde(), verde()]), cholla, dict(sway=.004, rama=.006, hoja=0), clase='Nativas de Baja California', nuevo=True)
def ocotillo(e, seed):
    rng = np.random.default_rng(seed); MC, BC, ML, BL = Malla(), Malla(), Malla(), Malla(); H = e['h']
    for i in range(e['varas']):
        a = i * 2.4; q = (i + .5) / e['varas']; h = V(np.cos(a), 0, np.sin(a)); L = H * rng.uniform(.82, 1.05); t = np.linspace(0, 1, 12); ab = .10 + .50 * q; P = V(0, -.05, 0) + h * (L * ab * (t ** .8) + .04)[:, None] + V(0, 1, 0) * (L * t * (1 - .16 * ab))[:, None] + rng.normal(size=3) * L * .012 * np.sin(t * 7)[:, None]; R = np.linspace(.026, .009, 12); f = t ** 1.5; tubo(MC, P, R, 6, .6, 1, .9, f); tubo(BC, P[ralo(12, 4)], R[ralo(12, 4)] * 1.2, 3, .6, 1, .9, f[ralo(12, 4)]); n = e['hojas']
        for j in range(n): u = rng.uniform(.10, .96); k = u * 11; p = np.array([np.interp(k, range(12), P[:, c]) for c in range(3)]); D = unit(rng.normal(size=3) * V(1, .3, 1) + V(0, .5, 0)); S, _ = marco(D, unit(rng.normal(size=3))); z = e['lh']; carta(ML, p, D, S, z, z, 0, unit(D + V(0, .5, 0)), (rng.uniform(.8, 1),) * 3, u ** 1.5, 1)
        for M, k in ((ML, 3), (BL, 1)):
            for j in range(k): D = unit(P[-1] - P[-3] + rng.normal(size=3) * .08); S, _ = marco(D, unit(rng.normal(size=3))); carta(M, P[-1] - D * .03, D, S, L * .11, L * .07, 1, unit(h + V(0, .6, 0)), (1,) * 3, 1., 1)
    return {COR: (MC, BC), HOJ: (ML, BL)}
def omat(cor, tiles): return lambda: {COR: dict(albedo=(k := corteza(*cor))[0], normal=k[1]), HOJ: dict(albedo=atlas(tiles(), 2, 384), alpha=True)}
def antorcha(seed, col): 
    s = Lienzo(seed=seed); g = s.rng; s.tallo([(.5, 0), (.5, .5), (.5, .95)], .03, .012, '#9a4a2e')
    for i in range(70): u = i / 70; s.hoja(.5, .12 + .76 * u, g.choice([-1, 1]) * g.uniform(20, 70) * (1.1 - u), .20 * (1.15 - u * .7), .045, 'espatula', var(g, col), rib=.1)
    return s.final()
C['ocotillo'] = esp('Ocotillo', dict(h=4.0, varas=17, hojas=46, lh=.085), omat(('fisurada', '#87806a', '#4a4436', '#a8a088', 256, 512, 24), lambda: [ramita(1, '#6f9440', L=.30, W=.13, forma='espatula', pares=4, lados=0), antorcha(2, '#de3a1e'), verde(), verde()]), ocotillo, dict(sway=.035, rama=.10, hoja=.006), clase='Nativas de Baja California', nuevo=True)
def cirio(e, seed):
    rng = np.random.default_rng(seed); MC, BC, ML, BL = Malla(), Malla(), Malla(), Malla(); H = e['h'] * rng.uniform(.9, 1.05); n = 22; t = np.linspace(-.02, 1, n); b = rng.normal(size=2) * .05 * H; P = np.stack([b[0] * np.clip(t, 0, 1) ** 2.5, t * H, b[1] * np.clip(t, 0, 1) ** 2.5], -1); R = e['r'] * (1 - .90 * np.clip(t, 0, 1) ** 1.1) * (1 + .12 * np.sin(np.pi * np.clip(t * 2.2, 0, 1))); f = np.clip(t, 0, 1) ** 2 * .5; tubo(MC, P, R, 16, 1.6, 2, .95, f); tubo(BC, P[ralo(n, 4)], R[ralo(n, 4)], 7, 1.6, 2, .95, f[ralo(n, 4)])
    for i in range(e['n']):
        u = .05 + .93 * i / e['n']; a = i * 2.4 + rng.normal() * .3; h = V(np.cos(a), 0, np.sin(a)); k = (u + .02) / 1.02 * (n - 1); p = np.array([np.interp(k, range(n), P[:, c]) for c in range(3)]); D = unit(h + V(0, .12 + .4 * u, 0)); S, _ = marco(D, unit(rng.normal(size=3))); z = e['lr'] * (1.1 - .62 * u) * rng.uniform(.8, 1.15); carta(ML, p + h * R[int(k)] * .8, D, S, z, z * .6, i % 2, unit(h + V(0, .5, 0)), (rng.uniform(.85, 1),) * 3, .3 + .4 * u, 1)
        if i % 4 == 0: carta(BL, p + h * R[int(k)] * .8, D, S, z, z * 1.2, 0, unit(h + V(0, .5, 0)), (.95,) * 3, .3 + .4 * u, 1)
    for i in range(7): D = unit(V(rng.normal() * .4, 1, rng.normal() * .4)); S, _ = marco(D); carta(ML, P[-1], D, S, H * .07, H * .05, 2, V(0, 1, 0), (1,) * 3, 1, 1)
    return {COR: (MC, BC), HOJ: (ML, BL)}
C['cirio'] = esp('Cirio', dict(h=8.0, r=.24, n=330, lr=.62), omat(('lisa', '#d2c8a4', '#8a7f5e', '#e6dfc2', 512, 1024, 25), lambda: [ramita(1, '#8aa05a', L=.09, W=.045, pares=10, lados=1, tallo='#8d7a5e'), ramita(2, '#7d9450', L=.085, W=.04, pares=11, lados=1, tallo='#8d7a5e'), flores(3, '#f0e2a0', .05, 50), verde()]), cirio, dict(sway=.02, rama=.03, hoja=.008), clase='Nativas de Baja California', nuevo=True)
from arboles import flores
