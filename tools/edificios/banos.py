"""Módulo de baños: cabina a dos aguas con teja, entradas a ambos lados y mural en el hastial del frente.
Uso: python3 tools/edificios/banos.py salida (el mural sale de fuentes/, ver mural.py).
x = 0..W_, mural en z = 0 mirando a +Z, el cuerpo corre hacia -Z. Medidas deducidas: 3.8 × 7.0 m, 2.5 m al alero, 3.7 m a la cumbrera."""
from arco import *
W_, L_, H_, SUBE, VUELO = 3.8, 7.0, 2.50, 1.05, .58
AQUI = Path(__file__).parent / 'fuentes'; foto = lambda n: (AQUI / n).read_bytes()
def barro(w=512, h=512):
    """Aplanado café pulido con nubes y veta. Cubre 1.6 m."""
    u, v_ = rejilla(w, h); a, b, c = est(pf(u, v_, 3, 3, 5, 61)), est(pf(u, v_, 16, 5, 4, 67)), est(pf(u, v_, 80, 80, 2, 71)); return jpg(np.array([.43, .285, .225]) * (1 + .05 * a + .05 * b + .03 * c)[..., None], 86), jpg(normal(b * .3 + c * .25, 1.0), 82)
def lengua():
    u, v_ = rejilla(128, 512); b = est(pf(u, v_, 3, 26, 3, 81)); k = np.clip(.5 + .5 * b, 0, 1)[..., None]; c = np.array([.22, .33, .23]) * (1 - k) + np.array([.46, .55, .40]) * k; o = (np.abs(u - .5) > .41)[..., None]; return jpg(c * (1 - o) + np.array([.68, .66, .36]) * o, 86)
def rotulos():
    im = Image.new('RGBA', (512, 256), (110, 73, 57, 255)); d = ImageDraw.Draw(im); F = 'liberation/LiberationSansNarrow-BoldItalic'; d.text((256, 42), 'DAMAS', font=fuente(F, 78), fill=(232, 228, 220), anchor='mm'); d.text((210, 128), 'FAMILIAR', font=fuente(F, 78), fill=(232, 228, 220), anchor='mm'); d.text((256, 214), 'CABALLEROS', font=fuente(F, 78), fill=(232, 228, 220), anchor='mm'); W = (232, 228, 220); d.ellipse((398, 92, 414, 108), fill=W); d.line([(406, 110), (408, 134), (428, 134), (436, 156)], fill=W, width=6); d.arc((386, 118, 426, 160), 30, 260, fill=W, width=5); return jpg(np.asarray(im.convert('RGB')) / 255., 90)
MATS = {k: q for k, q in {**C.MATS, **MATS}.items() if k in ('Teja', 'Tablon viejo', 'Terracota', 'Suelto', 'Tierra', 'Herreria', 'Fondo', 'Concreto', 'Tabique grande')} | {'Muro cafe': dict(tex=barro(), rug=.85), 'Mural': dict(tex=(foto('mural-banos.jpg'), None), rug=.9), 'Cuadro damas': dict(tex=(foto('cuadro-damas.jpg'), None), rug=.7), 'Cuadro familiar': dict(tex=(foto('cuadro-familiar.jpg'), None), rug=.7), 'Letras': dict(tex=(rotulos(), None), rug=.85), 'Blanco barda': liso(srgb(.90, .89, .86), rug=.85), 'Foco ambar': dict(tex=(BLANCO, None), color=srgb(.80, .46, .14), rug=.4), 'Hoja lengua': dict(tex=(lengua(), None), rug=.55, dos=True), 'Soga': liso((1, 1, 1), rug=1)}
CREMA = [srgb(.66, .58, .48), srgb(.62, .53, .43), srgb(.70, .63, .53), srgb(.57, .48, .39)]; GUINDA = [srgb(.38, .185, .16), srgb(.345, .165, .145), srgb(.41, .21, .18)]; CAFE_ = srgb(.34, .225, .18)
pend = lambda x: H_ + SUBE * (1 - np.abs(2 * np.asarray(x, float) / W_ - 1))
def cuadro(M, mat, c, w, h, uv=((0, 0), (1, 1)), marco=True):
    (a, b), (p, q) = uv; P = np.array([(-w, -h, 0), (w, -h, 0), (w, h, 0), (-w, h, 0)]) + c; M.pon(mat, P, np.tile([0, 0, 1.], (4, 1)), [(a, q), (p, q), (p, b), (a, b)], 1., [[0, 1, 2], [0, 2, 3]])
    if marco: M.tabla((c[0], c[1], c[2] - .012), (w + .015, h + .015, .010), mat='Suelto', color=srgb(.42, .36, .28), b=.003)
def costado(M, puertas):
    """Costado en coordenadas locales: s = 0..L_ de izquierda a derecha, mirando a +Z."""
    tinte = lambda x, y: float(np.clip(1.0 + .25 * np.clip(.45 - y, 0, .45) / .45, .8, 1.25)); M.muro('Muro cafe', 0, 1, 0, L_, lambda x: H_ + .03, [(a, b, 0, 2.12) for a, b, *_ in puertas], esc=1.6, color=tinte, base=-.4, fondo=.16)
    for a, b, t, cu, lado in puertas:
        cx = (a + b) / 2; w = b - a
        for x in (a + .035, b - .035): M.viga((x, 0, -.06), (x, 2.12, -.06), .07, .12, mat='Tablon viejo', color=col(NEGRO) * .8)
        M.viga((a, 2.085, -.06), (b, 2.085, -.06), .07, .12, mat='Tablon viejo', color=col(NEGRO) * .8); M.tabla((cx, 1.03, -.13), (w / 2 - .06, 1.02, .02), mat='Tablon viejo', color=col(NEGRO) * .7, veta=1); [M.tabla((cx + k * w * .15, 1.03, -.105), (.012, 1.0, .008), mat='Tablon viejo', color=col(NEGRO) * .9, veta=1) for k in (-1, 0, 1)]
        M.torno([(0, 0), (.022, 0), (.014, .02), (.026, .04), (0, .055)], (cx + lado * (w / 2 - .14), 1.0, -.105), 10, 'Herreria', (4, 3.6, 3), R=rot('x', 90)); x = (b if lado > 0 else a) + lado * .34; f = (a if lado > 0 else b) - lado * .17
        if cu: cuadro(M, cu, (x, 1.72, .022), .125, .21)
        k = dict(DAMAS=0, FAMILIAR=1, CABALLEROS=2)[t]; cuadro(M, 'Letras', (x, 1.38 if cu else 1.62, .006), .25, .034, ((.02, k / 3 + .03), (.98, (k + 1) / 3 - .03)), False)
        M.tabla((f, 1.05, .006), (.03, .05, .005), mat='Suelto', color=srgb(.86, .85, .80), b=.003)                                          # apagador y farol
        for sx in (1, -1):
            for sz in (1, -1): M.tabla((f + sx * .075, 1.78, .12 + sz * .075), (.011, .17, .011), mat='Herreria', color=U, b=.002)
        for y, r_ in ((1.61, .09), (1.95, .095), (2.0, .06)): M.tabla((f, y, .12), (r_, .012, r_), mat='Herreria', color=U, b=.003)
        M.torno([(0, 0), (.035, 0), (.04, .10), (.03, .19), (0, .20)], (f, 1.64, .12), 12, 'Foco ambar', U); M.tubo([(f, 2.0, .12), (f, 2.10, .11), (f, 2.10, 0)], .010, 6, 'Herreria', U)
def cuerpo(M):
    xs = np.linspace(0, W_, 21); m = .30; esc = 1024 / W_; Hm = 892 / esc                # mural: muro y hastial con una sola imagen
    P = np.array([(x, y, 0) for x in xs for y in (m, float(pend(x)))]); I = [t for i in range(20) for t in ((2 * i, 2 * i + 2, 2 * i + 3), (2 * i, 2 * i + 3, 2 * i + 1))]; M.pon('Mural', P, np.tile([0, 0, 1.], (len(P), 1)), np.stack([P[:, 0] / W_, 1 - (P[:, 1] - m) / Hm], 1), 1., I); M.muro('Muro cafe', 0, 1, 0, W_, lambda x: m, esc=1.6, base=-.4)
    K = Edificio(2); K.muro('Muro cafe', 0, 1, 0, W_, lambda x: float(pend(x)), [(1.5, 2.3, 2.45, 2.85)], esc=1.6, base=-.4, fondo=.12); K.tabla((1.9, 2.65, -.1), (.42, .22, .01), mat='Fondo', color=U); [K.tabla((1.9, y, -.04), (.4, .03, .01), rot('x', 35), 0, 'Suelto', color=CAFE_) for y in np.linspace(2.5, 2.8, 5)]; M.suma(K, rot('y', 180), (W_, 0, -L_))
    K = Edificio(3); costado(K, [(.95, 1.85, 'FAMILIAR', 'Cuadro familiar', 1), (3.75, 4.60, 'DAMAS', 'Cuadro damas', 1)]); M.suma(K, rot('y', -90), (0, 0, -L_))
    K = Edificio(4); costado(K, [(2.40, 3.25, 'CABALLEROS', None, -1)]); M.suma(K, rot('y', 90), (W_, 0, 0))
def techo(M):
    e = VUELO; k = SUBE / (W_ / 2); zf, zb = .24, -L_ - .35; D = W_ / 2 + e; y0 = H_ - e * k + .17; H = D * k; S = np.hypot(D, H); cx = W_ / 2
    for g in (1, -1):
        x0 = cx + g * D; u = (0, 0, -1) if g > 0 else (0, 0, 1); O = (x0, y0, zf if g > 0 else zb); s = (-g * D, H, 0); n = zf - zb
        faldon(M, O, u, s, n, S, lambda c, t: .18 < (c if g > 0 else n - c) < n - .18, A=.205, T=.345, R=(.100, .088), pal=CREMA); plano(M, [(x0, y0, zf), (x0, y0, zb), (cx, y0 + H, zb), (cx, y0 + H, zf)], srgb(.42, .33, .26))
        for z in (zf, zb):                                                               # teja guinda del remate
            p = np.array([x0, y0 + .03, z]); q = np.array([cx, y0 + H + .03, z]); N = 8; t = np.linspace(0, 1, N + 1)
            for i in range(N): a, b = p + (q - p) * (t[i] - .012), p + (q - p) * t[i + 1]; M.tubo([a, b], [.135, .115], 10, 'Teja', np.array(GUINDA[i % 3]) * M.r.uniform(.9, 1.1), tapas=True)
        M.viga((x0 - g * .03, y0 - .09, zf), (x0 - g * .03, y0 - .09, zb), .05, .17, mat='Suelto', color=CAFE_); P = np.array([(x0, y0 - .05, zf), (x0, y0 - .05, zb), (cx, y0 + H - .05, zb), (cx, y0 + H - .05, zf)]); nn = unit(np.array([g * H, -D, 0])) * 1.; I = np.array([[0, 1, 2], [0, 2, 3]]); I = I if np.cross(P[1] - P[0], P[2] - P[0]) @ nn > 0 else I[:, ::-1]; M.pon('Suelto', P, np.tile(nn, (4, 1)), P[:, [0, 2]], CAFE_, I)
        a, b = np.array([cx + g * (W_ / 2 + .13), 0, 0]), np.array([cx, 0, 0]); y = lambda x: y0 - .06 + (D - abs(x - cx)) * k                                  # cenefa blanca del hastial
        for z, m_, c_ in ((zf - .05, 'Blanco barda', U), (zb + .05, 'Suelto', CAFE_)):
            Q = np.array([(a[0], y(a[0]) - .23, z), (a[0], y(a[0]), z), (cx, y(cx), z), (cx, y(cx) - .23, z)]); sg = 1 if z > -1 else -1
            for d, nz in ((.03 * sg, sg), (-.03 * sg, -sg)): R_ = Q + [0, 0, d]; I = np.array([[0, 1, 2], [0, 2, 3]]); I = I if np.cross(R_[1] - R_[0], R_[2] - R_[0])[2] * nz > 0 else I[:, ::-1]; M.pon(m_, R_, np.tile([0, 0, nz * 1.], (4, 1)), R_[:, :2], c_, I)
            B = np.array([Q[0] + [0, 0, .03], Q[3] + [0, 0, .03], Q[3] - [0, 0, .03], Q[0] - [0, 0, .03]]); nn = unit(np.array([g * k, -1, 0])); I = np.array([[0, 1, 2], [0, 2, 3]]); I = I if np.cross(B[1] - B[0], B[2] - B[0]) @ nn > 0 else I[:, ::-1]; M.pon(m_, B, np.tile(nn, (4, 1)), B[:, [0, 2]], c_, I)
            M.viga((a[0], y(a[0]) - .09, z), (x0, y(x0) - .09, z), .05, .15, mat='Suelto', color=CAFE_)
    n = 21; z = np.linspace(zf + .06, zb - .06, n + 1)
    for i in range(n): M.tubo([(cx, y0 + H + .05, z[i] + .03), (cx, y0 + H + .05, z[i + 1])], [.14, .12], 10, 'Teja', np.array(CREMA[i % 4]) * M.r.uniform(.75, .95), tapas=True)
def soga(M, a, b, cae=.16, r=.018):
    a, b = np.array(a, float), np.array(b, float); t = np.linspace(0, 1, 15); q = a + (b - a) * t[:, None]; q[:, 1] -= cae * 4 * t * (1 - t); L = np.linalg.norm(b - a); w = 2 * np.pi * L / .11; d = unit(np.cross(b - a, [0, 1, 0])); T = np.linspace(0, 1, int(L / .022) + 2)
    for f in (0, np.pi): p = a + (b - a) * T[:, None]; p[:, 1] += -cae * 4 * T * (1 - T) + np.sin(T * w + f) * r * .55; p = p + d * (np.cos(T * w + f) * r * .55)[:, None]; M.tubo([tuple(x) for x in p], r * .75, 5, 'Soga', np.array(srgb(.66, .55, .40)) * M.r.uniform(.9, 1.1))
def contexto(M):
    a = np.linspace(0, 1, 7); frente = [(W_ + .12 - (W_ + .24) * t, .10 + .62 * np.sin(np.pi * (.12 + .76 * t)) ** .6) for t in a]; jardinera(M, [*frente, (-.12, .06), (W_ + .12, .06)][::1], y=.34, seed=2)
    M.losa('Concreto', [(-1.9, -L_ + .2), (-1.9, 1.0), (-.9, 2.25), (W_ + .9, 2.25), (W_ + 1.5, 1.0), (W_ + 1.5, -L_ + .2), (W_, -L_ + .2), (W_, 0), (0, 0), (0, -L_ + .2)], -.3, .05, 2., .85)
    ps = [(-1.75, .55), (-.95, 2.05), (.95, 2.1), (2.85, 2.1), (W_ + .95, 2.05)]
    for x, z in ps: v(M, (x, -.4, z), (x, 1.02, z), .19, .19, (.62, .44, .38)); M.tabla((x, .06, z), (.16, .012, .05), mat='Herreria', color=U)
    for (x0, z0), (x1, z1) in zip(ps[:-1], ps[1:]):
        for y in (.90, .60): soga(M, (x0, y, z0), (x1, y, z1))
    for x, n in ((.55, 60), (1.25, 70), (1.9, 55), (2.55, 70), (3.25, 60)): follaje(M, [(x, .46, .34), (x + .12, .60, .30), (x - .14, .55, .36)], n, .05, VERDE, .15, flor=((.62, .30, .30), .05))
    jardinera(M, [(-1.55, -5.9), (-1.55, -6.9), (-.55, -6.9), (-.55, -5.9)][::-1], y=.34, seed=5)
    for i in range(46):                                                              # lengua de suegra
        r = M.r; x, z = -1.05 + r.uniform(-.34, .34), -6.4 + r.uniform(-.34, .34); h = r.uniform(.45, .95); w = r.uniform(.026, .04); a = r.uniform(0, 6.28); dx, dz = r.normal(size=2) * .07; t = r.uniform(-.5, .5)
        def F(u, v__): b = a + t * v__; g = w * (1 - v__ ** 5) * (.75 + .5 * v__ * (1 - v__)); q = (u - .5) * 2; return np.stack([x + dx * v__ ** 2 + np.cos(b) * q * g - np.sin(b) * q * q * .01, .24 + h * v__, z + dz * v__ ** 2 + np.sin(b) * q * g + np.cos(b) * q * q * .01], 1)
        M.malla('Hoja lengua', F, 4, 6, uv=lambda u, v__, P: np.stack([u, v__ * h * 1.2], 1), color=r.uniform(.8, 1.15))
    for x, z in ((-.35, -1.25), (W_ + .45, -.9)): M.suma(maceton(.24, .38), t=(x if x < 0 else x, .05, z))
def banos():
    E = Edificio(6); cuerpo(E); techo(E); contexto(E); return Edificio(1).suma(E, t=(-W_ / 2, 0, L_ / 2))
o = np.array([-W_ / 2, 0, L_ / 2])
PLANTAS = {'banos-mural': [[e, k, x + o[0], y, z + o[2], s, g] for e, k, x, y, z, s, g in (('formio', 0, W_ + .45, .38, -.9, .45, 20), ('sabila', 0, -.35, .38, -1.25, .6, 40))]}
if __name__ == '__main__':
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True); k = 'banos-mural'; M = banos(); n = exportar(out / f'{k}.glb', M, {m: q for m, q in MATS.items() if m in M.g}); h = max(q[0][:, 1].max() for L in M.g.values() for q in L)
    (out / 'ficha.json').write_text(json.dumps({k: dict(heightM=round(float(h), 3), personas=0, tris=n, plantas=PLANTAS[k])})); print(k, round(float(h), 2), n, 'triángulos', (out / f'{k}.glb').stat().st_size // 1024, 'K')
