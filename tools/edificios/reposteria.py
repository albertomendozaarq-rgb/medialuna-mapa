"""Repostería: cuartito forrado de láminas viejas, enramada de varas al costado y carreta con capota en la azotea.
Uso: python3 tools/edificios/reposteria.py salida. x = 0 en la esquina izquierda vista de frente, z = 0 en la fachada, frente +Z.
Medidas deducidas de fotos: 4.5 × 4.0 m, 2.5 m al frente y 3.15 atrás."""
from arco import *
W_, D_, H0, H1 = 4.5, 4.0, 2.50, 3.15
alto = lambda z: H0 + (H1 - H0) * (-z / D_)                                # el techo cae hacia el frente
def lamina(c, w=512, h=512, seed=2, oxido=0., escurre=0., n=20):
    """Lámina acanalada de 1.6 m con manchas de óxido y escurrimientos."""
    u, v_ = rejilla(w, h); onda = np.sin(u * n * 2 * np.pi); a, b, d = est(pf(u, v_, 5, 5, 5, seed)), est(pf(u, v_, 46, 2, 4, seed + 3)), est(pf(u, v_, 70, 70, 3, seed + 7)); m = np.clip(a * .9 + b * .25 + d * .18 + oxido, 0, 1); e = np.clip(b * 1.3 + est(pf(u, v_, 6, 2, 4, seed + 9)) * .8 - 1.2 + escurre, 0, 1); k = np.clip(m + e, 0, 1)[..., None]
    ox = np.array([.39, .225, .155]) * (1 + .22 * b + .10 * d)[..., None]; g = np.array(c) * (1 + .05 * b + .04 * d)[..., None]; return jpg((g * (1 - k) + ox * k) * (1 + .13 * onda)[..., None], 86), jpg(normal(onda * 2.6 + d * .2 * k[..., 0], 1.1), 84)
def senal():
    """Cruce peatonal y entrada."""
    im = Image.new('RGB', (512, 1024), (238, 238, 234)); d = ImageDraw.Draw(im); F = 'liberation/LiberationSans-Bold'; K = (24, 24, 26)
    def peaton(x, y, s): d.ellipse((x - 20 * s, y - 120 * s, x + 20 * s, y - 80 * s), fill=K); [d.line([(x + a * s, y + b * s) for a, b in q], fill=K, width=int(w * s), joint='curve') for q, w in (([(0, -66), (-4, 0)], 44), ([(-4, -4), (22, 46), (20, 108)], 22), ([(-6, -4), (-22, 50), (-56, 100)], 22), ([(6, -58), (38, -24), (66, -10)], 15), ([(-6, -58), (-38, -26), (-44, 8)], 15))]
    d.rectangle((0, 0, 512, 510), fill=(222, 170, 20)); d.rectangle((14, 14, 498, 496), outline=K, width=9); d.text((256, 62), 'CRUCE', font=fuente(F, 62), fill=K, anchor='mm'); d.text((256, 450), 'PEATONAL', font=fuente(F, 62), fill=K, anchor='mm'); peaton(256, 260, 1.25)
    d.rectangle((14, 528, 498, 1010), outline=K, width=7); d.polygon([(256, 545), (222, 590), (246, 590), (246, 636), (266, 636), (266, 590), (290, 590)], fill=K); peaton(256, 800, 1.15); d.text((256, 974), 'ENTRADA', font=fuente(F, 60), fill=K, anchor='mm'); return jpg(np.asarray(im) / 255., 90)
MATS = {k: q for k, q in {**C.MATS, **MATS}.items() if k in ('Tablon viejo', 'Terracota', 'Suelto', 'Tierra', 'Herreria', 'Vidrio ventana', 'Fondo', 'Ventana blanca', 'Gris viejo')} | {
    'Lamina gris': dict(tex=lamina((.64, .62, .56), seed=4, oxido=-1.75, escurre=-.75), rug=.75, metal=.1, dos=True), 'Lamina parda': dict(tex=lamina((.60, .55, .47), seed=12, oxido=1.5, escurre=.5), rug=.9, dos=True), 'Lamina escurrida': dict(tex=lamina((.63, .60, .53), seed=23, oxido=-1.5, escurre=.95), rug=.85, dos=True),
    'Lamina roja': dict(tex=lamina((.40, .195, .175), seed=31, oxido=-2.6, escurre=-2., n=12), rug=.6, dos=True), 'Fajilla': dict(tex=tablon(color=(.30, .165, .085), seed=15, contraste=.7), rug=.8), 'Negro viejo': liso((1, 1, 1), rug=.6), 'Cuero capota': dict(tex=(BLANCO, None), rug=.72, dos=True), 'Senal': dict(tex=(senal(), None), rug=.6)}
VF = [(.32, 1.36, 1.14, 2.06), (2.02, 2.98, 1.16, 2.04)]; VI = [(.32, 1.50, 1.12, 2.04), (2.20, 3.62, 1.10, 2.06)]   # costado: medido desde el fondo
def forro(M, L, techo, vanos, seed, bandas=(1.10, 2.08)):
    """Retazos de lámina traslapados sobre el plano z = 0 mirando a +Z."""
    r = np.random.default_rng(seed); tipos = ['Lamina gris', 'Lamina parda', 'Lamina escurrida']
    def polvo(x, y): return 1.
    x = 0.
    while x < L - .01:
        w = min(r.uniform(.28, .78), L - x); w = L - x if L - x - w < .22 else w; cortes = [-.3] + [b + r.uniform(-.05, .03) for b in bandas if r.random() < .8] + [9.]
        for a, b in zip(cortes[:-1], cortes[1:]):
            m = tipos[r.choice(3, p=(.48, .28, .24))]; z = r.uniform(.004, .026); x0, x1 = max(0, x - .03), min(L, x + w + .03); top = (lambda q, b=b: np.minimum(techo(q), b)); va = [(max(p, x0), min(q, x1), max(s, a), min(t, b)) for p, q, s, t in vanos if p < x1 and q > x0 and s < b and t > a]; va = [q for q in va if q[1] - q[0] > .004]; k = r.uniform(.84, 1.08); K = Edificio(int(r.integers(99)))
            if top(x0) - a < .01 and top(x1) - a < .01: continue
            K.muro(m, z, 1, x0, x1, top, va, esc=1.6, base=a); q = K.g[m][0]; P = np.array(q[0])
            if not len(P): continue                                                  # la ventana ocupa todo el retazo
            C0 = np.ones((len(P), 3)) * k; t = np.clip(1 - P[:, 1:2] / .75, 0, 1) ** 1.3; C0 = C0 * (1 - t) + np.array([.78, .60, .42]) * .85 * t; UV = np.array(q[2]) + [r.integers(20) / 20, r.uniform(0, 1)]; K.g[m] = [(q[0], q[1], UV, C0, q[4])] + [w_ for w_ in K.g[m][1:] if len(w_[0])]; M.suma(K)
        x += w
    for v4 in vanos: K = Edificio(1); ventana(K, *v4, .03, 2, 'Ventana blanca', 0, hueco=.30); M.suma(K)
def cuarto(M):
    forro(M, W_, lambda x: H0 + 0 * np.asarray(x), VF, 11)
    K = Edificio(2); forro(K, D_, lambda s: alto(s - D_), VI, 14); M.suma(K, rot('y', -90), (0, 0, -D_))
    K = Edificio(3); forro(K, D_, lambda s: alto(-np.asarray(s)), [], 17); y = 0
    for x in (1.55, 2.45): v(K, (x, 0, .05), (x, 2.05, .05), .08, .05, CAFE)
    v(K, (1.5, 2.08, .05), (2.5, 2.08, .05), .08, .05, CAFE); K.tabla((2.0, 1.02, .04), (.41, 1.02, .015), mat='Suelto', color=srgb(.42, .36, .32), b=.004); K.torno([(0, 0), (.02, 0), (.014, .03), (.03, .05), (0, .065)], (2.32, 1.0, .055), 10, 'Herreria', (4, 4, 4), R=rot('x', 90)); M.suma(K, rot('y', 90), (W_, 0, 0))
    K = Edificio(4); forro(K, W_, lambda x: H1 + 0 * np.asarray(x), [(1.6, 2.6, 1.5, 2.1)], 19); M.suma(K, rot('y', 180), (W_, 0, -D_))
    for x, z in ((0, 0), (W_, 0), (0, -D_), (W_, -D_)): M.viga((x, -.3, z), (x, alto(z), z), .07, .07, mat='Lamina gris', color=(.9, .9, .88))
    e = .32; L = W_ + 2 * e; z1, z0 = e, -D_ - .2; yt = lambda z: alto(z) + .15                # techo rojo con fajillas
    n = 12 * 20; M.malla('Lamina roja', lambda u, t: np.stack([-e + L * u, yt(z1 + .05 + (z0 - z1 - .05) * t) + .018 * np.sin(u * L / .19 * 2 * np.pi), z1 + .05 + (z0 - z1 - .05) * t], 1), n, 1, uv=lambda u, t, P: np.stack([P[:, 0] / 2.28, P[:, 2] / 1.6], 1), color=1.)
    M.pon('Tablon viejo', np.array([(-e, yt(z1) - .06, z1), (W_ + e, yt(z1) - .06, z1), (W_ + e, yt(z0) - .06, z0), (-e, yt(z0) - .06, z0)]), np.tile([0, -1., 0], (4, 1)), np.array([(0, 0), (4, 0), (4, 4), (0, 4)]), col(CAFE), [[0, 2, 1], [0, 3, 2]])
    f = lambda a, b: M.viga(a, b, .19, .045, mat='Fajilla', color=np.ones(3) * M.r.uniform(.85, 1.1))
    f((-e, yt(z1) - .11, z1), (W_ + e, yt(z1) - .11, z1)); f((-e, yt(z0) - .11, z0), (W_ + e, yt(z0) - .11, z0))
    for x in (-e, W_ + e): M.viga((x, yt(z1) - .11, z1), (x, yt(z0) - .11, z0), .045, .19, mat='Fajilla', color=np.ones(3) * M.r.uniform(.8, 1.05)); M.viga((x, yt(z1) + .005, z1), (x, yt(z0) + .005, z0), .07, .03, mat='Suelto', color=srgb(.50, .20, .18))
    for y in (2.30, 2.22): M.tubo([(2.05, y, .07), (W_ - .05, y - .05, .07)], .016, 8, 'Suelto', srgb(.45, .44, .42))
    M.tabla((2.12, 2.33, .08), (.10, .03, .03), mat='Suelto', color=srgb(.62, .62, .60), b=.01)
def enramada(M):
    r = M.r; x0, zs = -1.75, (-.12, -D_ + .15); P = CAFE
    for z in zs: v(M, (x0, -.5, z), (x0, 1.86, z), .13, .13, P)
    v(M, (x0, 1.93, .35), (x0, 1.93, -D_ - .35), .15, .09, P); v(M, (-.07, 2.28, .22), (-.07, 2.28, -D_ - .1), .14, .07, P)
    for z in zs: v(M, (x0 - .1, 1.90, z + .05), (-.02, 2.26, z + .05), .05, .13, P)
    n = 86
    for i in range(n):
        z = .42 - (D_ + .85) * (i + r.uniform(-.3, .3)) / n; a = r.uniform(-.62, -.15); b = r.uniform(-.18, .02); dz = r.normal() * .05; R = r.uniform(.016, .034); xs = np.linspace(x0 + a, b, 7); ys = np.interp(xs, [x0 - .6, x0, 0], [1.84, 2.02, 2.38]) + R + r.uniform(0, .05) + r.normal(size=7) * .014; zz = z + dz * np.linspace(-1, 1, 7) + np.cumsum(r.normal(size=7)) * .016
        M.tubo(list(zip(xs, ys, zz)), list(R * np.linspace(.62, 1.15, 7)), 6, 'Gris viejo', np.array((.50, .46, .42)) * r.uniform(.7, 1.25), tapas=True)
    for z, d in ((-.9, .5), (-2.2, -.6), (-3.1, .5)): M.tubo([(x0 - .2, 2.10, z), (-.9, 2.32, z + d * .6), (-.1, 2.50, z + d)], [.03, .036, .024], 7, 'Gris viejo', (.52, .48, .43))
def rueda(M, c, R, n=14):
    """Rueda de rayos en el plano x-y, con maza y cincho de hierro."""
    c = np.array(c, float); r = M.r; N = np.array(srgb(.19, .185, .18)); q = np.linspace(0, 2 * np.pi, 41); g = .040
    for (a, za), (b, zb) in (((R, g * .8), (R, -g * .8)), ((R, -g * .8), (R - .055, -g * .55)), ((R - .055, -g * .55), (R - .055, g * .55)), ((R - .055, g * .55), (R, g * .8))):
        ca, sa = np.cos(q), np.sin(q); P = np.concatenate([np.stack([a * ca, a * sa, 0 * q + za], 1), np.stack([b * ca, b * sa, 0 * q + zb], 1)]) + c; t = np.array([b - a, zb - za]); nn = np.array([-t[1], t[0]]); nn = nn / np.linalg.norm(nn); m_ = np.array([(a + b) / 2 - (R - .027), (za + zb) / 2]); nn = nn if nn @ m_ > 0 else -nn; Nn = np.tile(np.stack([nn[0] * ca, nn[0] * sa, 0 * q + nn[1]], 1), (2, 1)); I = np.array([x for i in range(40) for x in ((i, i + 1, i + 42), (i, i + 42, i + 41))])
        if np.cross(P[I[0][1]] - P[I[0][0]], P[I[0][2]] - P[I[0][0]]) @ Nn[0] < 0: I = I[:, ::-1]
        M.pon('Negro viejo', P, Nn, np.zeros((82, 2)), N * (1.5 if za * zb < 0 and a == R else 1.15), I)
    for k in range(n): a = 2 * np.pi * k / n + .1; d = np.array([np.cos(a), np.sin(a), 0]); M.tubo([c + d * .05 + [0, 0, .012 * (-1) ** k], c + d * R * .45, c + d * (R - .045)], [.021, .017, .014], 6, 'Negro viejo', N * r.uniform(.8, 1.5))
    M.torno([(0, -.12), (.035, -.12), (.05, -.10), (.055, -.05), (.078, -.04), (.078, .04), (.055, .05), (.05, .10), (.038, .125), (.03, .15), (0, .15)], c, 16, 'Negro viejo', N * 1.1, R=rot('x', 90))
def carreta(M):
    """Carreta ligera (buggy) con capota de cuero plegable; avanza hacia -X, apoyada en y = 0."""
    N = np.array(srgb(.17, .17, .165)); xa, xb, ra, rb, t = -.72, .72, .53, .60, .68; caja = lambda c, h, k=1., R=np.eye(3): M.tabla(c, h, R, 0, 'Negro viejo', color=N * k, b=.008)
    for x, r_ in ((xa, ra), (xb, rb)):
        for s in (1, -1): rueda(M, (x, r_, s * t), r_)
        M.tubo([(x, r_, -t), (x, r_ - .03, 0), (x, r_, t)], .022, 8, 'Negro viejo', N); q = np.linspace(0, np.pi, 11)
        for s in (.34, -.34) if x > 0 else (0,):                                     # muelles elípticos
            for g in (1, -1): M.tubo([(x + (0 if x < 0 else .36 * np.cos(a)), r_ + .11 + g * .075 * np.sin(a), s + (.40 * np.cos(a) if x < 0 else 0)) for a in q], .012, 6, 'Negro viejo', N * 1.2)
    M.tubo([(xa, ra - .02, 0), (0, .50, 0), (xb, rb - .02, 0)], .024, 8, 'Negro viejo', N)
    for s in (1, -1): M.tubo([(xa, ra + .02, s * .05), (.1, .52, s * .25), (xb, rb, s * .42)], .014, 6, 'Negro viejo', N); M.tubo([(xa, ra, s * .38), (xa - .28, ra + .02, s * .36), (xa - .42, ra + .10, s * .36)], .019, 7, 'Negro viejo', N)
    caja((-.04, .84, 0), (.80, .125, .37)); caja((-.04, .965, 0), (.81, .012, .385), 1.5); q = np.linspace(0, 1, 7)
    M.malla('Cuero capota', lambda u, v__: np.stack([-.80 - .16 * np.sin(v__ * 1.7) + .10 * v__ ** 2, .94 + .34 * v__, (u - .5) * .76], 1), 4, 6, color=N * 1.1)   # guardafango delantero
    caja((.34, 1.08, 0), (.30, .11, .42), 1.1); caja((.62, 1.27, 0), (.035, .20, .42), 1.0, rot('z', -12)); [caja((.34, 1.25, s * .41), (.28, .07, .02), 1.0) for s in (1, -1)]
    for z in np.linspace(-.34, .34, 7): M.malla('Cuero capota', lambda u, v__: np.stack([.05 + .54 * u, 1.19 + .055 * np.sin(np.pi * v__) + .02 * np.sin(np.pi * u), z - .057 + .114 * v__], 1), 4, 4, color=srgb(.20, .15, .13), inv=True)
    Bx, By = [.10, .15, .22, .38, .54, .62, .66], [1.62, 1.24, 1.20, 1.16, 1.14, 1.13, 1.12]; T = np.array([(-.10, 1.90), (.08, 2.16), (.25, 2.15), (.62, 1.96), (.93, 1.72), (.90, 1.44), (.74, 1.16)]); tk = np.linspace(0, 1, 7)
    def capota(u, s, e=0.):
        a = np.pi * u; rad = np.clip(np.sin(a), 0, 1) ** .42; lat = -np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .55; px, py = np.interp(s, tk, Bx), np.interp(s, tk, By); X, Y = np.interp(s, tk, T[:, 0]), np.interp(s, tk, T[:, 1]); f = (s * 6) % 1; h = 1 - .05 * np.sin(np.pi * f) * np.sin(a) - e; w = .50 * (1 - .05 * np.sin(np.pi * f)) - e; return np.stack([px + (X - px) * rad * h, py + (Y - py) * rad * h + .012 * np.sin(u * 31 + s * 17), lat * w], 1)
    M.malla('Cuero capota', capota, 26, 24, color=srgb(.17, .175, .17), inv=True); M.malla('Cuero capota', lambda u, s: capota(u, s, .030), 26, 24, color=srgb(.33, .17, .12))
    for k in (0, 2, 4): u = np.linspace(0, 1, 15); q = capota(u, np.full(15, max(tk[k], 1e-4)), -.008); M.tubo([tuple(a) for a in q], .011, 6, 'Negro viejo', srgb(.34, .24, .20))
    for s in (1, -1): M.tubo([(.20, 1.86, s * .505), (.55, 1.76, s * .515), (.78, 1.60, s * .50)], .011, 6, 'Negro viejo', srgb(.36, .25, .20)); M.tubo([(.20, 1.86, s * .505), (.30, 1.60, s * .525), (.44, 1.28, s * .52)], .011, 6, 'Negro viejo', srgb(.36, .25, .20)); M.tubo([(-.02, 1.84, s * .46), (.06, 1.5, s * .46), (.12, 1.2, s * .43)], .010, 6, 'Negro viejo', N)
def luminaria(M, x, z):
    """Poste de madera con lámpara solar y señales de cruce peatonal."""
    v(M, (x, -.5, z), (x, 4.25, z), .13, .13, GRIS); G = srgb(.36, .37, .38); M.tubo([(x, 4.05, z), (x - .22, 4.22, z), (x - .42, 4.28, z)], .024, 8, 'Suelto', G); M.tubo([(x, 3.90, z), (x - .16, 4.02, z), (x - .24, 4.22, z)], .014, 6, 'Suelto', G)
    M.torno([(0, 0), (.07, .01), (.115, .06), (.125, .13), (.10, .18), (.05, .21), (0, .21)], (x - .44, 4.06, z), 18, 'Suelto', srgb(.80, .82, .82)); M.tabla((x - .42, 4.42, z), (.34, .018, .21), rot('z', 18), 0, 'Suelto', color=srgb(.14, .16, .22), b=.006); M.tubo([(x - .42, 4.26, z), (x - .42, 4.42, z)], .02, 7, 'Suelto', G)
    for y, a, b in ((2.10, 0., .5), (1.60, .5, 1.)): P = np.array([(-.19, -.235, 0), (.19, -.235, 0), (.19, .235, 0), (-.19, .235, 0)]) + [x, y, z + .085]; M.pon('Senal', P, np.tile([0, 0, 1.], (4, 1)), [(0, b), (1, b), (1, a), (0, a)], 1., [[0, 1, 2], [0, 2, 3]]); M.tabla((x, y, z + .074), (.19, .235, .008), mat='Suelto', color=srgb(.7, .7, .7), b=.002)
def reposteria():
    E = Edificio(8); cuarto(E); enramada(E); K = Edificio(3); carreta(K); z = -1.05; a = np.degrees(np.arctan((H1 - H0) / D_)); E.suma(K, rot('x', a), (1.45, alto(z) + .17, z)); luminaria(E, -2.15, .55); g = ((.62, .03, .02), .10)
    for x, z, r_ in ((-.45, .05, .24), (-.50, -.75, .22)):                            # geranios en maceta
        E.suma(maceton(r_, .36), t=(x, 0, z)); follaje(E, [(x + .17 * np.cos(k * 1.3), .55 + .11 * (k % 4), z + .17 * np.sin(k * 1.3)) for k in range(8)], 34, .085, VERDE, .15, flor=g)
    return Edificio(1).suma(E, t=(-W_ / 2, 0, D_ / 2))
def sola(): E = Edificio(3); carreta(E); return E
o = np.array([-W_ / 2, 0, D_ / 2])
TODO = {'reposteria': reposteria, 'carreta-con-capota': sola}
PLANTAS = {'reposteria': [[e, k, x + o[0], 0, z + o[2], s, g] for e, k, x, z, s, g in (('zacate-verde', 0, -.55, -1.6, .9, 0), ('zacate-verde', 1, -.60, -2.4, .95, 80), ('zacate-verde', 0, -.55, -3.2, .9, 150), ('zacate-verde', 1, -1.2, -2.0, .7, 200), ('maguey-azul', 0, -1.55, -1.3, .5, 30), ('sabila', 0, -1.45, -3.0, .9, 90), ('agave-atenuado', 1, -2.25, -2.2, .4, 10))]}
if __name__ == '__main__':
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True); ficha = {}
    for k, f in TODO.items(): M = f(); n = exportar(out / f'{k}.glb', M, {m: q for m, q in MATS.items() if m in M.g}); h = max(q[0][:, 1].max() for L in M.g.values() for q in L); ficha[k] = dict(heightM=round(float(h), 3), personas=0, tris=n, plantas=PLANTAS.get(k, [])); print(k, round(float(h), 2), n, 'triángulos', (out / f'{k}.glb').stat().st_size // 1024, 'K')
    (out / 'ficha.json').write_text(json.dumps(ficha))
