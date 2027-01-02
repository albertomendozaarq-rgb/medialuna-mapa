"""Arco «Ojos de búho»: dos ojos de mampostería, pico de ladrillo al centro, techito de teja, macetones, troncos y poste de letreros.
Uso: python3 tools/edificios/arco.py salida. Las piedras son geometría, no dibujo. Frente (lado del patio) +Z; x = 0 al centro.
Medidas deducidas de fotos: 6.85 m de cuerpo, 3.5 m de alto, ojos de 2.26 × 2.44 m."""
from recepcion import *
ANCHO, GRUESO, TOPE, EX = 3.42, .31, 2.82, 1.46                          # medio ancho, medio grueso, remate del muro, eje de cada ojo
A, B_, YC, NE = 1.13, 1.32, 1.12, 2.25                                    # semiejes del ojo, altura del centro y exponente
srgb = lambda *c: tuple(np.array(c) ** 2.2)
def medio(y, e=0.):
    """Medio claro del ojo a la altura y (0 fuera), ensanchado e."""
    k = 1 - np.abs((np.asarray(y, float) - YC) / (B_ + e)) ** NE; return (A + e) * np.clip(k, 0, 1) ** (1 / NE)
pie = lambda y: np.clip(1 - np.asarray(y, float) / .75, 0, 1.3) ** 2       # la base se abre como raíz
def roca(w=512, h=512):
    u, v_ = rejilla(w, h); a, b, c = est(pf(u, v_, 4, 4, 5, 21)), est(pf(u, v_, 22, 22, 4, 27)), est(pf(u, v_, 70, 70, 3, 33)); poro = np.clip(b - .9, 0, 1); k = .80 + .09 * a + .06 * b + .05 * c - .28 * poro
    return jpg(np.stack([k, k * .985, k * .96], -1), 86), jpg(normal(a * .8 + b * .8 + c * .35 - poro * 2.2, 1.5), 84)
def bloque(w=512, h=512):
    """Tabique con pintura amarilla descarapelada y ahumado."""
    u, v_ = rejilla(w, h); a, b, c = est(pf(u, v_, 5, 5, 5, 41)), est(pf(u, v_, 8, 8, 5, 47)), est(pf(u, v_, 60, 60, 3, 53)); m = np.clip(a * 1.4 + .75, 0, 1)[..., None]; q = np.clip(b * 1.5 - 1.1, 0, .85)[..., None]
    k = np.array([.66, .52, .33]) * m + np.array([.47, .345, .29]) * (1 - m); k = k * (1 - q) + np.array([.20, .16, .15]) * q; return jpg(k * (1 + .06 * c)[..., None], 86), jpg(normal(m[..., 0] * .9 + c * .4, 1.2), 84)
CELDAS = [('RESTAURANT', 1, 'n'), ('SPA', -1, 't'), ('GRANJITA', -1, 't'), ('TIROLESAS', -1, 'n'), ('CHICHARRON', -1, 'g'), ('PETRA CAFE', 0, 't'), ('MINI GOLF', 0, 't')]
def letreros():
    im = Image.new('RGB', (1024, 1024), (236, 236, 230)); d = ImageDraw.Draw(im); N, T = (38, 42, 50), (24, 122, 128); F = 'liberation/LiberationSansNarrow-Bold'; r = np.random.default_rng(5)
    for _ in range(900): x, y = r.integers(0, 1024, 2); q = int(r.integers(205, 232)); d.line([(x, y), (x + int(r.integers(4, 40)), y)], fill=(q, q, q - 6), width=1)
    for i, (t, s, c) in enumerate(CELDAS):
        x0, y0 = 512 * (i % 2), 256 * (i // 2); f = lambda u, v_: (x0 + (u if s <= 0 else 1 - u) * 512, y0 + v_ * 256)
        if c == 'n': d.polygon([f(.075, .5), (f(.255, .14)), f(.255, .28), f(.955, .28), f(.90, .5), f(.955, .72), f(.255, .72), f(.255, .86)], fill=N)
        ink = (240, 240, 236) if c == 'n' else T if c == 't' else (52, 54, 60); a, b = ((.20, .90) if s < 0 else (.10, .80)) if s else (.20, .96); w = (b - a) * 512; fu = fuente(F, 200); q = Image.new('L', (int(d.textlength(t, font=fu)) + 20, 260), 0); ImageDraw.Draw(q).text((10, 130), t, font=fu, fill=255, anchor='lm'); q = q.crop(q.getbbox()); alto = 96 if s else 92; ancho = int(min(w, q.width * alto / q.height * 1.25)); q = q.resize((ancho, alto), Image.LANCZOS)
        capa = Image.new('L', (512, 256), 0); capa.paste(q, (int((a + b) / 2 * 512 - ancho / 2), 128 - alto // 2)); ImageDraw.Draw(capa)
        im.paste(Image.new('RGB', (512, 256), ink), (x0, y0), capa)
        if t == 'PETRA CAFE': d.line([(x0 + 452, y0 + 78), (x0 + 466, y0 + 66)], fill=ink, width=7)
        if not s: d.polygon([(x0 + 62, y0 + 66), (x0 + 88, y0 + 108), (x0 + 73, y0 + 108), (x0 + 73, y0 + 192), (x0 + 51, y0 + 192), (x0 + 51, y0 + 108), (x0 + 36, y0 + 108)], fill=ink)
    return jpg(np.asarray(im) / 255., 90)
MATS = {k: q for k, q in C.MATS.items() if k in ('Teja', 'Tablon viejo', 'Terracota', 'Suelto', 'Tierra', 'Herreria')} | {'Roca arco': dict(tex=roca(), rug=.95), 'Bloque arco': dict(tex=bloque(), rug=.92), 'Gris viejo': dict(tex=tablon(color=(.34, .32, .29), seed=17, contraste=.9), rug=.95), 'Mezcla': dict(tex=(CON[0], CON[1]), rug=1), 'Flechas': dict(tex=(letreros(), None), rug=.65)}
MEZ = srgb(.36, .25, .21); TIERRA = srgb(.56, .45, .375)
ROCAS = [srgb(*c) for c in ((.50, .415, .39), (.45, .355, .34), (.56, .48, .435), (.40, .325, .315), (.58, .52, .455), (.51, .485, .47), (.53, .405, .36), (.34, .295, .29), (.58, .49, .44))]
LADR = [srgb(*c) for c in ((.56, .385, .32), (.50, .33, .285), (.60, .435, .36))]
_n = 3; _g = np.linspace(-1, 1, _n); _CARAS = []
for _e in range(3):
    for _s in (1, -1):
        if (_e, _s) == (2, -1): continue
        _a, _b = np.meshgrid(_g, _g); _q = np.zeros((_n * _n, 3)); _o = [k for k in range(3) if k != _e]; _q[:, _e] = _s; _q[:, _o[0]] = _a.ravel(); _q[:, _o[1]] = _b.ravel(); _i = np.array([(j * _n + i, j * _n + i + 1, (j + 1) * _n + i + 1, j * _n + i, (j + 1) * _n + i + 1, (j + 1) * _n + i) for j in range(_n - 1) for i in range(_n - 1)]).reshape(-1, 3); _c = np.cross(_q[_i[0][1]] - _q[_i[0][0]], _q[_i[0][2]] - _q[_i[0][0]])
        _CARAS.append((_q, _i if _c[_e] * _s > 0 else _i[:, ::-1], _e, _s))
class Piedras:
    """Acumula piedras: cajas irregulares de cinco caras con aristas comidas."""
    def __init__(s, seed): s.r = np.random.default_rng(seed); s.g = {}
    def pon(s, c, R, h, tipo=None, filo=None):
        """c: centro de la cara vista; R: columnas (a lo largo, arriba, afuera); h: medios (largo, alto, saliente)."""
        r = s.r; f = r.random(); t = tipo or ('roca' if f < .70 else 'amarillo' if f < .80 else 'ladrillo' if f < .94 else 'oscura'); rec = t in ('amarillo', 'ladrillo'); k = filo if filo is not None else (r.uniform(.05, .14) if rec else r.uniform(.20, .46)); h = np.array(h, float); R = np.asarray(R)
        col_ = (np.array(ROCAS[r.integers(len(ROCAS))]) * r.uniform(.72, 1.22) if t == 'roca' else np.array(LADR[r.integers(3)]) * r.uniform(.7, 1.15) if t == 'ladrillo' else np.array(srgb(.27, .22, .22)) if t == 'oscura' else np.ones(3) * r.uniform(.55, 1.0)); m = 'Bloque arco' if t == 'amarillo' else 'Roca arco'; esq = r.normal(size=(2, 2, 2, 3)) * (.05 if rec else .16); P, N, U_, K, I = s.g.setdefault(m, ([], [], [], [], [])); cuad = r.uniform(0, 1, 2)
        for q, i, e, g in _CARAS:
            l = np.linalg.norm(q, axis=1, keepdims=True); p = q * (1 - k) + q / l * k * 1.18; w = (q + 1) / 2; d = sum(esq[a, b, c_] * (np.abs(1 - a - w[:, :1]) * np.abs(1 - b - w[:, 1:2]) * np.abs(1 - c_ - w[:, 2:3])) for a in (0, 1) for b in (0, 1) for c_ in (0, 1)); p = p + d; v3 = p * h
            n = np.zeros(3); n[e] = g; n = n + q / l * (1.5 * k + .15) + d * .4; n = n / h * h.min(); n /= np.linalg.norm(n, axis=1, keepdims=True); o = [x for x in range(3) if x != e]; b0 = sum(len(x) for x in P)
            P.append(v3 @ R.T + c); N.append(n @ R.T); U_.append(v3[:, o] / .42 + cuad); som = .80 + .20 * (q[:, 2:3] + 1) / 2; K.append(col_ * som * (1 - .12 * (q[:, 1:2] < 0))); I.append(i + b0)
    def cierra(s, M):
        for m, (P, N, U_, K, I) in s.g.items(): M.pon(m, np.concatenate(P), np.concatenate(N), np.concatenate(U_), np.concatenate(K), np.concatenate(I))
def hilada(S, a, b, y, h, base, largo=(.13, .36)):
    """Llena de a a b una hilada de alto h. base(s, t) → (punto, R) sobre la superficie."""
    r = S.r; s = a + r.uniform(-.01, .01)
    while s < b - .02:
        l = r.uniform(*largo) * (1.0 if h > .09 else .9); l = b - s if b - s - l < .08 else l; partes = [(0, 1)]
        if h > .105 and r.random() < .55: q = r.uniform(.36, .64); partes = [(0, q), (q, 1)]
        for p, q in partes:
            hh = h * (q - p); cortes = [(0, 1)] if l < .24 or r.random() < .5 or len(partes) == 1 else [(0, r.uniform(.4, .6))]; cortes = cortes if cortes[0][1] == 1 else [cortes[0], (cortes[0][1], 1)]
            for c0, c1 in cortes:
                ll = l * (c1 - c0); pt, R = base(s + l * (c0 + c1) / 2, y + h * p + hh / 2); sal = r.uniform(.035, .085); g = rot('z', r.normal() * 3.5) @ rot('x', r.normal() * 5) @ rot('y', r.normal() * 5); S.pon(pt + R[:, 2] * sal * .22, R @ g, (ll / 2 * .97, hh / 2 * .95, sal))
        s += l
def muro_arco(M):
    S = Piedras(31); r = S.r; D = GRUESO; ring = .18; pico = (-.25, .25, 1.72, 2.26)
    gr = lambda y: D + .17 * pie(y)
    bordes = []; y = -.22
    while y < TOPE: h = r.uniform(.085, .165); bordes.append((y, min(h, TOPE - y + .02))); y += h
    for cara in (1, -1):
        def base(s, t, cara=cara): R = np.array([[cara, 0, 0], [0, 1, 0], [0, 0, cara]], float); i = .17 * 2 * pie(t) ** .5 / .75 if t < .75 else 0; return np.array([s * cara, t, cara * gr(t)]), R @ rot('x', -np.degrees(np.arctan(i)))
        for y, h in bordes:
            if cara < 0: y += r.uniform(-.02, .02)
            t = y + h / 2; lim = ANCHO + .10 * float(pie(t)) + r.uniform(-.03, .03); w = float(medio(t, ring if t > YC + .30 else .0)); w = 0 if w < .05 else w; tr = [(-lim, -EX - w), (-EX + w, EX - w), (EX + w, lim)] if w else [(-lim, lim)]
            if cara > 0 and pico[2] < t < pico[3]: tr = [z for a, b in tr for z in ([(a, pico[0]), (pico[1], b)] if a < pico[0] and b > pico[1] else [(a, b)])]
            for a, b in tr:
                if b - a > .05: hilada(S, a, b, y, h, base)
        for ex in (-EX, EX):                                                         # dovelas inclinadas alrededor del ojo
            th = np.radians(20)
            while th < np.radians(160):
                c_, s_ = np.cos(th), np.sin(th); q = 1 / (np.abs(c_) ** NE + np.abs(s_) ** NE) ** (1 / NE); px, py = A * c_ * q, B_ * s_ * q; n = unit(np.array([c_ / A, s_ / B_, 0])); l = r.uniform(.10, .30); al = r.uniform(.075, .11); g = rot('z', np.degrees(np.arctan2(n[1], n[0])) - 90 + r.normal() * 7)
                for k in ((.055, al), (.155, .09)) if r.random() < .6 else ((.10, .18),): e = np.array([ex + px, YC + py, 0]) + n * k[0]; S.pon([e[0], e[1], cara * (D + .015)], np.array([[1, 0, 0], [0, 1, 0], [0, 0, 1.]]) @ g if cara > 0 else np.diag([-1., 1, -1]) @ rot('z', -np.degrees(np.arctan2(n[1], n[0])) + 90), (l / 2 * .96, k[1] / 2, r.uniform(.05, .10)), r.choice(['amarillo', 'ladrillo', 'roca', 'roca', 'roca']))
                th += l / 1.22
    for lado in (1, -1):                                                             # cantos del muro
        def canto(s, t, lado=lado): return np.array([lado * (ANCHO + .10 * float(pie(t))), t, -lado * s]), rot('y', 90 * lado) @ rot('x', -10 * float(pie(t)))
        for y, h in bordes: k = float(gr(y + h / 2)); hilada(S, -k - .02, k + .02, y + r.uniform(-.02, .02), h, canto)
    for ex in (-EX, EX):                                                             # intradós: hiladas siguiendo el ojo
        q = np.linspace(np.radians(-64), np.radians(244), 700); k = 1 / (np.abs(np.cos(q)) ** NE + np.abs(np.sin(q)) ** NE) ** (1 / NE); X, Y = ex + A * np.cos(q) * k, YC + B_ * np.sin(q) * k; L = np.concatenate([[0], np.cumsum(np.hypot(np.diff(X), np.diff(Y)))]); s = 0
        while s < L[-1] - .05:
            h = r.uniform(.07, .15); m = s + h / 2; x, yy = np.interp(m, L, X), np.interp(m, L, Y); x1, y1 = np.interp(m + .01, L, X), np.interp(m + .01, L, Y); t = unit(np.array([x1 - x, y1 - yy, 0])); n = np.array([-t[1], t[0], 0]); R = np.stack([np.cross(t, n), t, n], 1); k = float(gr(yy))
            hilada(S, -k + .01, k - .01, 0, h, lambda a, b, p=np.array([x, yy, 0]), R=R: (p + R[:, 0] * a + R[:, 1] * (b - h / 2), R), (.14, .34)); s += h
    # el pico: tres ladrillos parados sobre una roca oscura
    z = D; e = np.eye(3)
    for x in (-.155, .0, .155): S.pon([x + .01, 2.05, z + .005], rot('z', r.normal() * 1.5), (.040, .165, .065), 'ladrillo', .06)
    S.pon([.01, 1.80, z - .01], e, (.235, .085, .10), 'oscura', .55); S.pon([-.245, 2.02, z], e, (.05, .19, .07), 'roca'); S.pon([.255, 2.0, z], e, (.05, .2, .07), 'roca')
    for x in (-.24, -.13, -.03, .08, .20): S.pon([x + .01, 2.31, z + .01], rot('z', r.normal() * 3), (.045, .075, .07), r.choice(['ladrillo', 'amarillo', 'ladrillo']), .1)
    for x in (-.47, -.37): S.pon([x, 2.42, z + .015], e, (.045, .17, .075), 'amarillo', .08)
    for x, y, g in ((-2.45, 2.28, 32), (-1.95, 2.52, 20), (1.05, 2.58, -24), (1.75, 2.60, -8), (3.05, 1.45, 0), (2.9, 1.0, 0), (2.75, 1.95, 4)): S.pon([x, y, z + .03], rot('z', g), (r.uniform(.12, .17), .085, .09), 'amarillo' if r.random() < .6 else 'roca', .14)
    for x in np.concatenate([np.linspace(-3.5, -2.25, 9), np.linspace(-.85, .85, 12), np.linspace(2.25, 3.5, 9)]):     # piedras grandes sueltas al pie
        for c in (1, -1): a = r.uniform(.07, .15); S.pon([x + r.normal() * .04, r.uniform(-.02, .10), c * (D + .24 + r.uniform(-.05, .10))], rot('y', r.uniform(-40, 40) + (0 if c > 0 else 180)) @ rot('x', -30) @ rot('z', r.normal() * 20), (a * 1.3, a * .8, a * .8), 'roca')
    S.cierra(M)
    ys = np.arange(-.4, TOPE + .001, .07); f = .03                                    # alma de mezcla detrás de las piedras
    for c in (1, -1):
        for a, b in zip(ys[:-1], ys[1:]):
            wa, wb = float(medio(a)) + f, float(medio(b)) + f; la, lb = ANCHO + .1 * float(pie(a)) - f, ANCHO + .1 * float(pie(b)) - f; fa, fb = wa <= f + .001, wb <= f + .001; za, zb = c * (float(gr(a)) - f), c * (float(gr(b)) - f)
            tr = [(-la, la, -lb, lb)] if fa and fb else [(-la, -EX - (0 if fa else wa), -lb, -EX - (0 if fb else wb)), (-EX + (0 if fa else wa), EX - (0 if fa else wa), -EX + (0 if fb else wb), EX - (0 if fb else wb)), (EX + (0 if fa else wa), la, EX + (0 if fb else wb), lb)]
            for p, q, s, t in tr: P = np.array([(p, a, za), (q, a, za), (t, b, zb), (s, b, zb)]); M.pon('Mezcla', P, np.tile([0, 0, c * 1.], (4, 1)), P[:, :2], MEZ, [[0, 1, 2], [0, 2, 3]] if c > 0 else [[0, 2, 1], [0, 3, 2]])
    for ex in (-EX, EX):
        def F(u, t): q = np.radians(-66 + 312 * u); k = 1 / (np.abs(np.cos(q)) ** NE + np.abs(np.sin(q)) ** NE) ** (1 / NE); y = YC + (B_ + f) * np.sin(q) * k; return np.stack([ex + (A + f) * np.cos(q) * k, y, (t - .5) * 2 * (gr(y) - f)], 1)
        M.malla('Mezcla', F, 60, 1, color=MEZ); M.malla('Mezcla', F, 60, 1, color=MEZ, inv=True)
    for l in (1, -1): M.tabla((l * (ANCHO - .05), TOPE / 2 - .1, 0), (.03, TOPE / 2 + .1, D - .02), mat='Mezcla', color=MEZ, b=.002)
def suelo(M):
    """Tierra rosada apisonada que sube hacia el pie de cada machón."""
    P = [(-3.45, -2.55), (-.36, .36), (2.55, 3.45)]
    def F(u, t): x, z = -4.3 + 8.6 * u, -1.35 + 2.7 * t; d = np.min([np.hypot(np.clip(np.maximum(a - x, x - b), 0, 9), np.clip(np.abs(z) - GRUESO * .8, 0, 9) * 1.25) for a, b in P], 0); return np.stack([x, -.10 + .36 * np.exp(-(d / .50) ** 1.4) + .075 * np.exp(-(z / .55) ** 2) * (np.abs(x) < 3.3) + .008 * np.sin(x * 9) * np.sin(z * 11), z], 1)
    M.malla('Mezcla', F, 74, 24, uv=lambda u, t, p: p[:, [0, 2]] * .8, color=TIERRA, inv=True); q = M.g['Mezcla'][-1]; P_, I_ = np.array(q[0]), np.array(q[4]); M.g['Mezcla'][-1] = (*q[:4], I_[P_[I_, 1].max(1) > -.03])
def techo(M):
    y0, e, H, D = TOPE + .17, .17, .50, GRUESO + .33; L = ANCHO + e; S = np.hypot(D, H); r = M.r; viejo = [srgb(*c) for c in ((.64, .46, .385), (.61, .49, .43), (.50, .45, .41), (.35, .33, .29), (.41, .375, .29), (.46, .385, .16), (.51, .425, .17), (.58, .40, .36))]; peso = np.array([.27, .17, .14, .14, .12, .06, .04, .06])
    for c in (1, -1):
        faldon(M, (-L if c > 0 else L, y0, c * D), (c, 0, 0), (0, H, -c * D), 2 * L, S, lambda a, t: True, A=.212, T=.37, R=(.098, .086)); plano(M, [(-L, y0, c * D), (L, y0, c * D), (L, y0 + H, 0), (-L, y0 + H, 0)], srgb(.40, .31, .27)); v(M, (-L + .03, y0 - .085, c * (D - .05)), (L - .03, y0 - .085, c * (D - .05)), .18, .06, (.95, .72, .62))
        M.malla('Mezcla', lambda u, t, c=c: np.stack([-L + .02 + 2 * (L - .02) * u, y0 + H * .74 + (H * .32) * t + .012 * np.sin(u * 150), c * (D * .275 * (1 - t) + .02)], 1), 110, 1, color=srgb(.55, .40, .37), inv=c < 0)
    q = M.g['Teja']                                                                  # recolorea cada teja con sal, musgo y liquen
    for k in range(len(q)):
        K = np.array(q[k][3]); n = 0
        if len(K) < 400: continue
        ini = 0; ant = None; lista = []
        for i in range(0, len(K), 7):
            b = np.round(K[i] / max(K[i].max(), 1e-6), 3)
            if ant is None or np.abs(b - ant).max() > .004 or i - ini >= 35: lista.append((ini, i)); ini = i; ant = b
        lista.append((ini, len(K)))
        for a, b in lista:
            if b > a: m = K[a:b].max(1, keepdims=True) / max(K[a:b].max(), 1e-6); K[a:b] = np.array(viejo[r.choice(8, p=peso)]) * np.where(m < .2, .05, m) * r.uniform(.82, 1.12)
        q[k] = (*q[k][:3], K, *q[k][4:])
    n = 16; dx = 2 * L / n
    for i in range(n): a = -L + dx * i; M.tabla((a + dx / 2, y0 + H + .055 + .012 * (i % 2), 0), (dx / 2 + .05, .018, .115), rot('z', 1.6), 0, 'Suelto', color=np.array(srgb(.58, .41, .37)) * r.uniform(.8, 1.1), b=.012)
    M.tabla((0, y0 - .02, 0), (L - .06, .015, D - .06), mat=M_, color=col(NEGRO), b=.002)
    for l in (1, -1): P = np.array([(l * (L - .05), y0, D - .04), (l * (L - .05), y0, -D + .04), (l * (L - .05), y0 + H, 0)]); M.pon('Mezcla', P, np.tile([l * 1., 0, 0], (3, 1)), P[:, [2, 1]], srgb(.60, .44, .40), [[0, 1, 2]] if l > 0 else [[0, 2, 1]])
    for x in (-2.95, .05, 2.78):                                                     # reflectores
        M.tabla((x, 2.60, GRUESO + .14), (.065, .04, .03), rot('x', 35), 0, 'Suelto', color=(.30, .31, .31), b=.008); M.tubo([(x, 2.63, GRUESO), (x, 2.64, GRUESO + .12)], .012, 6, 'Suelto', (.2, .2, .2))
def poste(M, x=0., z=0.):
    """Poste de siete letreros pintados."""
    v(M, (x, -.5, z), (x, 3.02, z), .15, .13, (1.25, .85, .68)); ys = (2.98, 2.66, 2.30, 1.92, 1.54, 1.20, .96)
    for i, ((t, s, c), y) in enumerate(zip(CELDAS, ys)):
        w, h = (.70, .36) if s else (.76, .36); R = rot('z', M.r.normal() * 1.1); x0, y0 = .5 * (i % 2), .25 * (i // 2); tip = [(.0, .5), (.25, .02), (.25, .2), (.99, .2), (.93, .5), (.99, .8), (.25, .8), (.25, .98)] if s else [(.02, .5), (.03, .32), (.07, .22), (.93, .22), (.97, .32), (.98, .5), (.97, .68), (.93, .78), (.07, .78), (.03, .68)]
        tri = [(0, 7, 1), (3, 2, 4), (2, 6, 4), (4, 6, 5)] if s else [(0, k + 1, k) for k in range(1, 9)]; q = np.array(tip); q = np.where([[True, False]], 1 - q, q) if s > 0 else q; P = np.stack([(q[:, 0] - .5) * w, (.5 - q[:, 1]) * h, np.zeros(len(q))], 1); cx = np.array([x + (.03 if s else .04), y, z + .085])
        def tapa(zz, n, uv): I = np.array(tri); a = P[I[:, 0], :2]; b = P[I[:, 1], :2] - a; d_ = P[I[:, 2], :2] - a; f = (b[:, 0] * d_[:, 1] - b[:, 1] * d_[:, 0]) * n < 0; I[f] = I[f][:, ::-1]; M.pon('Flechas', (P + [0, 0, zz]) @ R.T + cx, np.tile([0, 0, n * 1.], (len(P), 1)), uv, 1., I)
        tapa(.012, 1, np.stack([x0 + q[:, 0] * .5, y0 + q[:, 1] * .25], 1)); tapa(-.012, -1, np.full((len(P), 2), (.75, .93)) + P[:, :2] * .05)
        for k in range(len(P)): a, b = P[k], P[(k + 1) % len(P)]; Q = np.array([a + [0, 0, .012], b + [0, 0, .012], b - [0, 0, .012], a - [0, 0, .012]]); n = np.array([a[1] - b[1], b[0] - a[0], 0]); n = unit(n if n @ ((a + b) / 2) > 0 else -n); I = np.array([[0, 1, 2], [0, 2, 3]]); I = I if np.cross(Q[1] - Q[0], Q[2] - Q[0]) @ n > 0 else I[:, ::-1]; M.pon('Flechas', Q @ R.T + cx, np.tile(R @ n, (4, 1)), np.full((4, 2), (.75, .93)), .8, I)
def tronco(M, pts, R, seed):
    """Tronco de playa gris, retorcido, con corte redondo."""
    r = np.random.default_rng(seed); p = np.array(pts, float); t = np.linspace(0, 1, len(p)); u = np.linspace(0, 1, 15); q = np.stack([np.interp(u, t, p[:, k]) for k in range(3)], 1) + r.normal(size=(15, 3)) * .018; M.tubo([tuple(a) for a in q], list(R * (1 + .16 * np.sin(u * 11 + seed) + r.normal(size=15) * .05)), 12, 'Gris viejo', (.52, .50, .47), tapas=True)
def contexto(M):
    g = [srgb(.34, .50, .40), srgb(.42, .58, .45), srgb(.28, .42, .33)]; mor = [srgb(.34, .18, .22), srgb(.42, .24, .26), srgb(.26, .15, .18)]; r = M.r
    M.torno([(0, 0), (.14, 0), (.27, .20), (.295, .36), (.25, .50), (.21, .55), (.235, .59), (.21, .59), (.18, .53), (0, .53)], (-2.86, .03, .78), 26, 'Terracota', srgb(.66, .50, .42), ang=45)
    for k in range(6): a = k * 1.05; follaje(M, [(-2.86 + .15 * np.cos(a), .68 + .05 * (k % 3), .78 + .15 * np.sin(a))], 34, .085, mor, .10)
    M.tubo([(-2.84, .62, .76), (-2.84, .72, .76), (-2.83, .88, .76), (-2.82, 1.02, .76), (-2.81, 1.08, .76)], [.02, .06, .085, .06, .015], 10, 'Suelto', srgb(.38, .50, .32))
    M.tabla((.22, .07, .80), (.19, .05, .12), mat='Suelto', color=srgb(.60, .42, .34), b=.01); M.torno([(0, 0), (.15, 0), (.25, .18), (.285, .34), (.25, .44), (.255, .49), (.31, .545), (.29, .55), (.23, .48), (0, .47)], (.22, .12, .80), 26, 'Terracota', srgb(.66, .38, .28), ang=45)
    for s in (1, -1): M.tubo([(.22 + s * .25, .62, .80), (.22 + s * .345, .58, .80), (.22 + s * .335, .48, .80), (.22 + s * .27, .45, .80)], .024, 8, 'Terracota', srgb(.64, .37, .27))
    tronco(M, [(-5.6, .20, .55), (-4.7, .26, .45), (-3.95, .18, .55)], .17, 2); tronco(M, [(-5.3, .52, .20), (-4.6, .60, .10), (-3.85, .50, .18)], .14, 5); tronco(M, [(-5.7, .05, .95), (-5.25, .50, .75), (-5.0, .62, .5)], .15, 9)
    tronco(M, [(4.75, .0, .65), (4.95, .42, .45), (5.1, .85, .15)], .17, 4); tronco(M, [(4.55, .14, .15), (5.2, .20, -.1), (5.8, .15, .0)], .16, 7)
    for x, y, z, k in ((-4.9, .22, .95, .24), (-4.45, .20, .92, .26), (-4.1, .18, .85, .20), (-4.2, .74, .2, .15), (-5.0, .78, .15, .15), (5.35, .30, .45, .24), (5.0, .18, .85, .20), (5.5, .55, .1, .2)):
        for i in range(7): a = i * .9; follaje(M, [(x + k * .7 * np.cos(a), y + .03 * (i % 3), z + k * .55 * np.sin(a))], 30, .075, g if x < 0 or i % 2 else [srgb(.66, .58, .42), srgb(.55, .55, .40)], .10)
def arco():
    E = Edificio(5); muro_arco(E); suelo(E); techo(E); contexto(E); poste(E, 4.02, .25); return E
def senales(): E = Edificio(6); poste(E); return E
TODO = {'arco-ojos-de-buho': arco, 'poste-letreros-rancho': senales}
PLANTAS = {'arco-ojos-de-buho': [['romero', 0, .22, .58, .80, .5, 30], ['agave-atenuado', 0, -5.35, .0, .15, .5, 60]]}
if __name__ == '__main__':
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True); ficha = {}
    for k, f in TODO.items(): M = f(); n = exportar(out / f'{k}.glb', M, {m: q for m, q in MATS.items() if m in M.g}); h = max(q[0][:, 1].max() for L in M.g.values() for q in L); ficha[k] = dict(heightM=round(float(h), 3), personas=0, tris=n, plantas=PLANTAS.get(k, [])); print(k, round(float(h), 2), n, 'triángulos', (out / f'{k}.glb').stat().st_size // 1024, 'K')
    (out / 'ficha.json').write_text(json.dumps(ficha))
