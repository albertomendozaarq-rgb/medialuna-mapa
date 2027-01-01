"""Rosetas: magueyes, yuca, formio, y zacates."""
from nucleo import *
from arboles import COR, HOJ
PEN = 'Penca flora'
def penca_tex(base, bordo='#c9b98a', espina='#4a2c1e', marca='#dfe6dc', seed=1, liso=False):
    """u a lo ancho, v de la base (abajo) a la punta (arriba)"""
    h, w = 1024, 256; v, u = (np.mgrid[:h, :w] + .5) / np.array([h, w])[:, None, None]; t = 1 - v; x = np.abs(u - .5) * 2; B = hexc(base); n = pf(u, v, 6, 14, 4, seed); c = B * (1 + .10 * n + .05 * pf(u, v, 60, 6, 2, seed + 4))[..., None]; c = mix(c, np.minimum(B * 1.25 + .10, 1), smooth(.22, .0, t) * .75)
    if not liso:                                                                   # huellas de otras pencas
        for k in range(4): y = t + .16 * x ** 2 * (1 + .2 * k) - (.16 + .19 * k); band = np.exp(-(y / .012) ** 2) * .55 + np.exp(-((y - .030) / .018) ** 2) * .22; tooth = .5 + .5 * np.cos(x * 3.14 * 5); c = mix(c, hexc(marca), band * .55 * (.6 + .4 * tooth)); c = c * (1 - .13 * smooth(-.05, 0, y) * smooth(.02, 0, y))[..., None]
    c = mix(c, hexc(bordo), smooth(.90, .97, x) * .8); c = mix(c, hexc(espina), smooth(.972, .985, t)); c = c * (1 - .10 * smooth(.3, .0, np.abs(u - .5)))[..., None]; seca = smooth(.35, .7, pn(u, v, 5, 9, seed + 7)) * smooth(.75, 1., x); c = mix(c, hexc('#a08a62'), seca * .5)
    H = .25 * pf(u, v, 50, 5, 2, seed + 9) + .1 * n; dx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) * 1.2; N = np.dstack([-dx, 0 * dx, np.ones_like(H)]); N /= np.linalg.norm(N, axis=2, keepdims=True); return np.clip(c, 0, 1), N * .5 + .5
def penca(M, b, az, el, L, W, gr, dobla, flex, col=1., hondo=.22, dientes=0, filas=11, det=True, perfil=None, giro=0., onda=0., rng=None):
    """hoja carnosa: cara superior acanalada, revés redondeado, espina y dientes"""
    h = V(np.cos(az), 0, np.sin(az)); lado = V(-h[2], 0, h[0]); t = np.linspace(0, 1, filas + 1); a = el + dobla * t ** 1.5; st = L / filas; T = h * np.cos(a)[:, None] + V(0, 1, 0) * np.sin(a)[:, None]; P = b + np.vstack([np.zeros(3), np.cumsum((T[1:] + T[:-1]) / 2 * st, 0)])
    P[:, 1] = np.where(t > .12, np.maximum(P[:, 1], .012 + .03 * W), P[:, 1])
    if onda: P += lado * (onda * L * np.sin(t * 5 + az * 3) * t ** 2)[:, None]
    N = np.cross(T, lado) * -1; N = N * np.sign((N * (V(0, 1, 0) * np.cos(a)[:, None] - h * np.sin(a)[:, None])).sum(1))[:, None]; S = lado * np.cos(giro * t)[:, None] + N * np.sin(giro * t)[:, None]; w = W / 2 * (perfil(t) if perfil else (.60 + .40 * np.sin(np.pi * np.clip(t * 1.05 + .02, 0, 1)) ** .9) * np.clip((1 - t) / .58, 0, 1) ** .72 * np.where(t < .12, 1.06 - .5 * t, 1)); w[-1] = W * .006; g = gr * (1 - .75 * t); ss = np.array([-1, -.55, 0, .55, 1]) if det else np.array([-1, 0, 1]); rs = np.array([.62, 0, -.62]) if det else np.array([0.])
    up = np.stack([P + S * (w * s)[:, None] + N * (hondo * w * (s * s - .35) * 1.0 + g * .30)[:, None] for s in ss], 1); dn = np.stack([P + S * (w * s)[:, None] - N * (g * (1 - s * s * .6) + hondo * w * .25 * (1 - s * s))[:, None] for s in rs], 1); Q = np.concatenate([up, dn], 1); m = Q.shape[1]; Q = np.concatenate([Q, Q[:, :1]], 1); uu = np.r_[(ss + 1) / 2, (rs + 1) / 2, 0]; X = np.r_[ss, rs, ss[0]]; side = np.r_[np.ones(len(ss)), -np.ones(len(rs)), 1]
    nn = unit(N[:, None] * side[None, :, None] + S[:, None] * (np.where(side > 0, -hondo * 1.6 * X, .75 * X))[None, :, None]); F = []
    for i in range(filas):
        for j in range(m): k = i * (m + 1) + j; F += [[k, k + m + 1, k + 1], [k + 1, k + m + 1, k + m + 2]]
    F = np.array(F); fn = np.cross(Q.reshape(-1, 3)[F[:, 1]] - Q.reshape(-1, 3)[F[:, 0]], Q.reshape(-1, 3)[F[:, 2]] - Q.reshape(-1, 3)[F[:, 0]])
    if (fn * nn.reshape(-1, 3)[F[:, 0]]).sum() < 0: F = F[:, ::-1]
    U = np.stack([np.broadcast_to(uu * .98 + .01, (filas + 1, m + 1)), np.broadcast_to((1 - t * .996 - .002)[:, None], (filas + 1, m + 1))], -1); so = (.58 + .42 * smooth(0, .35, t)) * col; M.add(Q.reshape(-1, 3), nn.reshape(-1, 3), U.reshape(-1, 2), np.repeat(so, m + 1)[:, None] * np.ones(3), np.repeat(np.stack([flex * t ** 2, 0 * t], -1), m + 1, 0), F)
    if dientes and det:
        tt = np.linspace(.10, .90, dientes); Pi = lambda A, q: np.stack([np.interp(q, t, A[:, k]) for k in range(3)], -1)
        for s in (-1, 1):
            c = Pi(up[:, 0 if s < 0 else -1], tt); tg = Pi(T, tt); sd = Pi(S, tt) * s; z = W * .078 * (1.15 - tt)[:, None]; a_, b_, p_ = c - tg * z * .55, c + tg * z * .55, c + sd * z * 1.05 - tg * z * .35 + Pi(N, tt) * z * .25; Q = np.stack([a_, b_, p_], 1).reshape(-1, 3); k = np.arange(dientes)[:, None] * 3; M.add(Q, np.repeat(Pi(N, tt), 3, 0), np.full((3 * dientes, 2), (.5, .006)), (1.,) * 3, np.repeat(np.stack([flex * tt ** 2, 0 * tt], -1), 3, 0), np.vstack([k + [0, 1, 2], k + [0, 2, 1]]))
def maguey(e, seed):
    rng = np.random.default_rng(seed); M, B = Malla(), Malla(); n = e['n']; gr = np.pi * (3 - 5 ** .5); L0, W0 = e['L'], e['W']
    for i in range(n):
        q = (i + .5) / n; el = np.radians(e.get('bajo', 6) + (88 - e.get('bajo', 6)) * q ** e.get('exp', .82) + rng.normal() * 3); az = i * gr + rng.normal() * .07; h = V(np.cos(az), 0, np.sin(az)); L = L0 * rng.uniform(.92, 1.06) * (1 - .22 * q) * (.86 + .14 * smooth(0, .15, q)); W = W0 * rng.uniform(.92, 1.06) * (1 - .55 * smooth(.55, 1, q)); b = h * W0 * .42 * (1 - q) * e.get('base', 1) + V(0, -.05 + e.get('cuello', .22) * W0 * 2 * q, 0); db = np.radians(e.get('dobla', -14) * (1 - q) + rng.normal() * 5 + (e.get('quiebra', -60) if rng.random() < e.get('caidas', .0) and q < .5 else 0)); col = np.clip(rng.uniform(.88, 1.04) * (.80 + .20 * smooth(0, .4, q)), 0, 1)
        kw = dict(hondo=e.get('hondo', .24), perfil=e.get('perfil'), onda=e.get('onda', 0)); penca(M, b, az, el, L, W, W0 * e.get('grueso', .20), db, .6 * (1 - q) + .15, col, dientes=e.get('dientes', 0), filas=e.get('filas', 11), **kw)
        if i % e.get('red', 1) == 0: penca(B, b, az, el, L, W * e.get('redw', 1.0), W0 * e.get('grueso', .2), db, .6 * (1 - q) + .15, col, filas=4, det=False, **kw)
    out = {PEN: (M, B)}
    if e.get('quiote'):                                                              # vara floral
        H = e['quiote']; ML, BL = Malla(), Malla(); P = np.stack([np.linspace(0, 1, 12) ** 2 * H * .03, np.linspace(0, H * .96, 12), 0 * np.linspace(0, 1, 12)], -1); R = np.linspace(.075, .022, 12); tubo(M, P, R, 9, H, 1, .95, np.linspace(0, 1, 12) ** 1.5 * .3); tubo(B, P[ralo(12, 3)], R[ralo(12, 3)], 5, H, 1, .95, np.linspace(0, 1, 5) ** 1.5 * .3)
        for i in range(22):
            q = .58 + .40 * i / 22; a = i * 2.4; h = V(np.cos(a), 0, np.sin(a)); p = V(np.interp(q * H, P[:, 1], P[:, 0]), q * H, 0); l = H * .17 * (1.15 - (q - .58) * 1.9); d = unit(h + V(0, .32, 0)); e1 = p + d * l; tubo(M, np.array([p, p + d * l * .5, e1]), np.array([.022, .018, .012]), 5, H, 1, .9, np.array([.3, .4, .5]))
            for k in range(5): nz = unit(rng.normal(size=3) * .5 + V(0, 1, 0)); s, _ = marco(nz, unit(rng.normal(size=3))); z = l * .62; (carta(ML, e1 - nz * z * .3 + rng.normal(size=3) * l * .10, nz, s, z, z, k % 2, unit(h * .4 + V(0, 1, 0)), (rng.uniform(.85, 1),) * 3, .5, 1)); 
            carta(BL, e1 - V(0, l * .4, 0), V(0, 1, 0), V(-h[2], 0, h[0]), l, l, 0, unit(h * .4 + V(0, 1, 0)), (.9,) * 3, .5, 1)
        out[HOJ] = (ML, BL)
    return out
def quiote_tex():
    def f(seed):
        def p(s, g, x, y): a = g.uniform(-50, 50); s.hoja(x, y, a, .12, .030, 'espatula', var(g, '#c9c26a'), rib=.1); q = np.radians(a); [s.disco(x + np.sin(q) * .13 + g.normal() * .012, y + np.cos(q) * .13 + g.normal() * .012, .010, var(g, '#eed25a'), .2) for _ in range(4)]
        return racimo(seed, p, 70, (.12, .88, .1, .80), lambda s, g: [s.tallo([(.5, 0), (g.uniform(.3, .7), .3), (g.uniform(.2, .8), .6)], .012, .006, '#a8a860') for _ in range(5)])
    return [f(1), f(2), f(3), f(4)]
def pmat(*a, hoj=None, **k):
    def g():
        c, n = penca_tex(*a, **k); d = {PEN: dict(albedo=c, normal=n)}
        if hoj: d[HOJ] = dict(albedo=atlas(hoj()), alpha=True)
        return d
    return g
AV = dict(sway=.0, rama=.05, hoja=0)
def esp(nombre, e, m, viento=AV, f=maguey, h=None, **k): return dict(nombre=nombre, h=h or e['h'], gen=lambda s: f(e, s), mats=m, viento=viento, variantes=k.pop('variantes', 3), **k)
G = {}
_m = dict(h=2.16, n=36, L=2.0, W=.50, dientes=17, dobla=-16, caidas=.16, quiebra=-52, hondo=.26, onda=.012, exp=.80, bajo=8)
G['maguey'] = esp('Maguey', _m, pmat('#7d9a94', '#b8a878', '#3f261a', '#c3d2cc', 2), clase='Agaves y yucas')
G['maguey-quiote'] = esp('Maguey con quiote', dict(_m, h=7.5, quiote=6.8), pmat('#82998c', '#b8a878', '#3f261a', '#c3d2cc', 3, hoj=quiote_tex), dict(sway=.03, rama=.10, hoja=.012), clase='Agaves y yucas', nuevo=True, variantes=3)
_rec = lambda t: (.72 + .28 * np.sin(np.pi * np.clip(t + .1, 0, 1))) * np.clip((1 - t) / .9, 0, 1) ** .55
G['maguey-azul'] = esp('Maguey azul', dict(h=1.35, n=64, L=1.30, W=.125, dientes=13, dobla=-3, hondo=.20, grueso=.20, exp=.80, bajo=10, perfil=_rec, red=2, redw=1.4, filas=7), pmat('#8fb0bc', '#a89a78', '#4a2418', '#c9dbe0', 4), dict(sway=0, rama=.025, hoja=0), clase='Agaves y yucas')
G['agave-shaw'] = esp('Agave de Shaw', dict(h=.85, n=46, L=.66, W=.22, dientes=12, dobla=6, hondo=.20, grueso=.22, exp=.75, bajo=12, filas=8), pmat('#5f8450', '#8a4a2e', '#5a2416', '#9ab886', 5), dict(sway=0, rama=.01, hoja=0), clase='Nativas de Baja California', nuevo=True)
G['agave-atenuado'] = esp('Agave cuello de cisne', dict(h=1.1, n=34, L=.72, W=.21, dobla=-10, hondo=.16, grueso=.14, exp=.8, bajo=10, cuello=.9, filas=8), pmat('#a3bfae', '#c3d2b8', '#a8b88a', '#c9dccf', 6, liso=True), dict(sway=.01, rama=.03, hoja=0), clase='Agaves y yucas', nuevo=True)
G['sabila'] = esp('Sábila', dict(h=.72, n=30, L=.62, W=.115, dientes=14, dobla=16, hondo=.30, grueso=.34, exp=.8, bajo=26, filas=7, perfil=lambda t: np.clip(1 - t, 0, 1) ** .75), pmat('#7fa06a', '#d0c090', '#a8643c', '#c9dab8', 7, liso=True), dict(sway=0, rama=.012, hoja=0), clase='Agaves y yucas', nuevo=True)
def yuca(e, seed):
    rng = np.random.default_rng(seed); M, B, MC, BC = Malla(), Malla(), Malla(), Malla(); k = e.get('cabezas', 1); gr = np.pi * (3 - 5 ** .5)
    for c in range(k):
        a = c * 2.5 + rng.random(); ht = e['tallo'] * rng.uniform(.6, 1.05) if k > 1 else e['tallo']; top = V(np.cos(a), 0, np.sin(a)) * ht * (.30 if k > 1 else .03) + V(0, ht, 0); P = curva([V(0, -.15, 0), top * V(.3, .4, .3), top], 8); R = np.full(8, e['r']) * np.linspace(1.15, .9, 8); tubo(MC, P, R, 12, .9, 1); tubo(BC, P[ralo(8, 3)], R[ralo(8, 3)], 6, .9, 1)
        for i in range(e['n'] + e.get('secas', 0)):
            seca = i < e.get('secas', 0); q = (i - e.get('secas', 0) + .5) / e['n']; q = max(q, 0); az = i * gr; el = np.radians(rng.uniform(-78, -50) if seca else -22 + 108 * q ** .85 + rng.normal() * 3); L = e['L'] * rng.uniform(.9, 1.06) * (.75 if seca else 1 - .25 * q); b = top + V(np.cos(az), 0, np.sin(az)) * e['r'] * .7 * (1 - q) + V(0, .10 * q * e['L'] - (.25 * e['L'] * (1 - i / max(1, e.get('secas', 1))) if seca else 0), 0); col = (1.0, .70, .42) if seca else (rng.uniform(.88, 1),) * 3
            penca(M, b, az, el, L, e['W'], e['W'] * .10, np.radians(-4 if not seca else 8), .35, 1., .22, 0, 4, True if False else False, lambda t: np.clip((1 - t) / .85, 0, 1) ** .6 * (.8 + .2 * np.sin(np.pi * t))); M.c[-1] = M.c[-1] * np.array(col)
            if i % 2 == 0: penca(B, b, az, el, L, e['W'] * 1.9, e['W'] * .1, np.radians(-4), .35, 1., .2, 0, 1, False, lambda t: np.array([1., .1])); B.c[-1] = B.c[-1] * np.array(col)
    return {PEN: (M, B), COR: (MC, BC)}
def ymat(a, k): return lambda: {PEN: dict(albedo=(z := penca_tex(*a, liso=True))[0], normal=z[1]), COR: dict(albedo=(c := corteza(*k))[0], normal=c[1])}
G['yuca-de-rancho'] = esp('Yuca de rancho', dict(h=1.58, tallo=.45, r=.075, n=86, secas=26, L=.80, W=.040), ymat(('#7d9468', '#a89868', '#5a3a22', '#fff'), ('anillos', '#85725c', '#43352a', '#a09078', 512, 1024, 22)), dict(sway=.02, rama=.03, hoja=0), yuca, clase='Nativas de Baja California')
G['datilillo'] = esp('Datilillo', dict(h=4.2, tallo=3.2, r=.11, n=74, secas=40, L=.72, W=.045, cabezas=5), ymat(('#8aa070', '#a89868', '#5a3a22', '#fff'), ('anillos', '#8a7a66', '#4a3c30', '#a89a84', 512, 1024, 23)), dict(sway=.02, rama=.04, hoja=0), yuca, clase='Nativas de Baja California', nuevo=True, variantes=3)
def formio(e, seed):
    rng = np.random.default_rng(seed); M, B = Malla(), Malla()
    for i in range(e['n']):
        az = rng.uniform(0, 6.28); q = rng.random() ** .6; b = V(np.cos(az), 0, np.sin(az)) * e['r'] * q + V(0, -.05, 0); el = np.radians(88 - 32 * q + rng.normal() * 4); L = e['L'] * rng.uniform(.62, 1.05); db = np.radians(-(12 + 52 * rng.random() ** 2.2) * (.4 + q)); c = np.ones(3) * rng.uniform(.80, 1.02); penca(M, b, az + rng.normal() * .5, el, L, e['W'], e['W'] * .05, db, 1., 1., .30, 0, 7, False, lambda t: (.55 + .45 * np.sin(np.pi * np.clip(t + .12, 0, 1))) * np.clip((1 - t) / .25, 0, 1) ** .6, rng.normal() * .4); M.c[-1] = np.clip(M.c[-1] * c, 0, 1)
        if i % 3 == 0: penca(B, b, az, el, L, e['W'] * 2.2, e['W'] * .05, db, 1., .9, .2, 0, 3, False, lambda t: np.array([.7, 1, .8, .1]))
    return {PEN: (M, B)}
def ftex():
    h, w = 1024, 256; v, u = (np.mgrid[:h, :w] + .5) / np.array([h, w])[:, None, None]; x = np.abs(u - .5) * 2; c = mix(hexc('#93a052'), hexc('#a85a42'), smooth(-.2, .5, pn(u, v, 6, 2, 3)) * .55); c = mix(c, hexc('#b03a32'), smooth(.74, .84, x)); c = mix(c, hexc('#d2a070'), np.exp(-((x - .58) / .07) ** 2) * .5); c = c * (1 + .10 * pf(u, v, 60, 4, 2, 6))[..., None]; return np.clip(c, 0, 1), np.full((8, 8, 3), (.5, .5, 1.))
G['formio'] = esp('Formio', dict(h=1.7, n=74, L=1.72, W=.060, r=.16), lambda: {PEN: dict(albedo=(z := ftex())[0], normal=z[1], doble=True)}, dict(sway=.06, rama=.10, hoja=0), formio, clase='Arbustos')
def zacate(e, seed):
    rng = np.random.default_rng(seed); M, B = Malla(), Malla(); n = e['n']
    for i in range(n):
        az = i * 2.4 + rng.normal() * .3; q = ((i + .5) / n) ** .6; h = V(np.cos(az), 0, np.sin(az)); d = unit(h * (.16 + e.get('abre', .55) * q) + V(0, 1, 0)); s = unit(V(-h[2], 0, h[0]) + h * rng.normal() * .5); L = e['L'] * rng.uniform(.75, 1.08); b = h * e['r'] * q + V(0, -.03, 0); nn = unit(h * .45 + V(0, .8, 0)); c = np.ones(3) * rng.uniform(.80, 1.); carta(M, b, d, s, L, L * e.get('ancho', .62), i % 4, nn, c, 1., 3, .20 + .35 * q * rng.random(), .12, flip=rng.random() < .5)
        if i % 3 == 0: carta(B, b, d, s, L, L * 1.0, i % 4, nn, c, 1., 1, .15)
    return {HOJ: (M, B)}
def ztex(col, flor, espigas=7):
    def f(seed):
        s = Lienzo(seed=seed); g = s.rng
        for i in range(64): x = .5 + g.normal() * .05; a = g.normal() * 15; s.hoja(x, 0, a, g.uniform(.45, .88), .010, 'aguja', var(g, col, .2, .03), rib=.0, fold=.15, curva=g.normal() * .22, shade=.92)
        for i in range(espigas):
            a = np.radians(g.normal() * 11); l = g.uniform(.72, .96); tip = np.array([.5 + np.sin(a) * l, np.cos(a) * l]); s.tallo([(.5, 0), tuple(tip * .5 + [.25, 0]), tuple(tip)], .005, .003, var(g, col))
            for j in range(40): u = g.random() * .24; p = tip * (1 - u) + np.array([.5, 0]) * u; s.hoja(p[0], p[1], np.degrees(a) + g.uniform(-34, 34), .036, .009, 'eliptica', var(g, flor, .15), rib=0, shade=.95)
        return s.final()
    return lambda: {HOJ: dict(albedo=atlas([f(i) for i in (1, 2, 3, 4)]), alpha=True, corte=.3)}
ZV = dict(sway=.10, rama=.07, hoja=.012)
G['zacate-seco'] = esp('Zacate seco', dict(h=.986, n=26, L=1.02, r=.09), ztex('#c9a866', '#d8b878'), ZV, zacate, clase='Zacates')
G['zacate-verde'] = esp('Zacate de venado', dict(h=1.15, n=30, L=1.2, r=.11, abre=.75), ztex('#8a9a68', '#cdb888'), ZV, zacate, clase='Nativas de Baja California', nuevo=True)
G['cola-de-zorra'] = esp('Zacate cola de zorra', dict(h=1.1, n=26, L=1.15, r=.10, abre=.65), ztex('#8f6a5a', '#d2a6a8', 11), ZV, zacate, clase='Zacates', nuevo=True)
