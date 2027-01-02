"""Puestos y portal: caseta de churros, caseta de artesanías (para repetir), Punto Matcha y portal con vid.
Uso: python3 tools/edificios/puestos.py salida. Frente +Z en todos. Medidas deducidas de fotos."""
from petra import *
LB, LN = 'liberation/LiberationSans-Bold', 'liberation/LiberationSansNarrow-Bold'
def pinta():
    """Todos los letreros en una sola imagen de 1024."""
    im = Image.new('RGB', (1024, 1024), (58, 36, 26)); d = ImageDraw.Draw(im); r = np.random.default_rng(4); B = (238, 236, 228)
    for _ in range(520): x, y, l = r.integers(0, 1024), r.integers(0, 620), r.integers(60, 380); q = int(r.integers(-16, 20)); d.line([(x, y), (x + l, y + int(r.integers(-2, 3)))], fill=(58 + q, 36 + q // 2, 26 + q // 2), width=int(r.integers(1, 4)))
    d.text((340, 120), 'CHURROS', font=fuente(LN, 138), fill=B, anchor='mm'); d.text((340, 268), 'AZUCARADOS', font=fuente(LN, 76), fill=B, anchor='mm'); [d.line([(a, 268), (a + 74, 268)], fill=B, width=9) for a in (40, 566)]
    d.text((852, 90), 'Churros', font=manus(96), fill=B, anchor='mm'); d.text((340, 460), 'ARTESANÍAS', font=fuente(LN, 104), fill=B, anchor='mm')
    d.rectangle((700, 180, 1024, 760), fill=(20, 19, 19)); d.text((862, 228), 'Churros', font=manus(74), fill=B, anchor='mm'); d.text((862, 290), 'Azucarados', font=manus(58), fill=B, anchor='mm'); [d.text((862, 372 + 78 * k), t, font=fuente(LN, 60), fill=B, anchor='mm') for k, t in enumerate(('CLASICO', 'CAJETA', 'NUTELLA', 'LECHERA', 'NIEVE'))]
    d.rectangle((0, 620, 400, 1024), fill=(240, 240, 236)); d.text((200, 772), 'PUNTO', font=fuente(LB, 92), fill=(22, 22, 24), anchor='mm', stroke_width=3, stroke_fill=(22, 22, 24)); d.text((200, 866), 'MATCHA', font=fuente(LB, 84), fill=(22, 22, 24), anchor='mm', stroke_width=3, stroke_fill=(22, 22, 24))
    return jpg(np.asarray(im) / 255., 90)
def sarape():
    c = [(.62, .14, .12), (.86, .52, .12), (.16, .36, .42), (.84, .78, .62), (.14, .14, .17), (.34, .48, .20), (.70, .24, .36)]; r = np.random.default_rng(8); a = np.zeros((256, 256, 3)); x = 0
    while x < 256: w = int(r.integers(4, 22)); a[:, x:x + w] = c[r.integers(7)]; x += w
    u, v_ = rejilla(256, 256); return jpg(a * (1 + .10 * np.sin(v_ * 400))[..., None], 88)
MATS = {k: q for k, q in MATS.items() if k not in ('Rotulo petra', 'Verde trailer', 'Panel cafe')} | {'Concreto': C.MATS['Concreto'], 'Panel cafe': dict(tex=tabla_t1(), rug=.85), 'Rotulos puestos': dict(tex=(pinta(), None), rug=.7), 'Sarape': dict(tex=(sarape(), None), rug=.95, dos=True), 'Repisa roja': dict(tex=tablon(color=(.13, .042, .032), seed=71, contraste=.5), rug=.6), 'Viga quemada': dict(tex=tablon(color=(.055, .036, .027), seed=73, contraste=.8), rug=.9),
        'Verde matcha': liso(srgb(.68, .825, .585), rug=.75), 'Tablero claro': dict(tex=tablon(color=(.30, .165, .085), seed=79, contraste=.35), rug=.75), 'Barniz': dict(tex=tablon(color=(.17, .080, .042), seed=83, contraste=.6), rug=.65), 'Poste rollizo': dict(tex=tablon(color=(.155, .098, .066), seed=87, contraste=.55), rug=.9)}
def letra_(M, c, w, h, uv, R=np.eye(3), marco=None):
    a0, b0, a1, b1 = np.array(uv) / 1024; P = np.array([(-w, -h, .014), (w, -h, .014), (w, h, .014), (-w, h, .014)]); M.pon('Rotulos puestos', P @ R.T + np.array(c, float), np.tile(R @ [0, 0, 1.], (4, 1)), [(a0, b1), (a1, b1), (a1, b0), (a0, b0)], 1., [[0, 1, 2], [0, 2, 3]]); M.tabla(c, (w, h, .011), R, 0, 'Barniz', color=U, b=.002)
    if marco:
        for s in (1, -1): M.tabla(np.array(c) + R @ [0, s * h, .008], (w + marco, marco, .022), R, 0, 'Barniz', color=U * 1 if 0 else U, b=.003); M.tabla(np.array(c) + R @ [s * w, 0, .008], (marco, h, .022), R, 1, 'Barniz', color=U, b=.003)
def cadena(M, a, b):
    a, b = np.array(a, float), np.array(b, float); n = max(3, int(np.linalg.norm(b - a) / .05)); d = (b - a) / n
    for i in range(n): c = a + d * (i + .5); M.viga(c - d * .62, c + d * .62, .016 if i % 2 else .005, .005 if i % 2 else .016, mat='Inox', color=(.7, .7, .7))
def lam(M, x0, x1, y0, y1, z, k=1., seed=1, mat='Lamina lisa'): greca(M, mat, lambda s: (x0 + s, z, 0, 1), x1 - x0, (lambda s: (y0, y1)) if np.isscalar(y1) else (lambda s: (y0, float(y1(x0 + s)))), seed, paso=.15, prof=.022, color=k)
W_, D_ = 2.0, 1.75; TE = lambda z: 2.42 + .30 * (-z)                        # caseta: frente, fondo y altura del alero según z
def tapa(M, x0, x1, y, z, h, ang=72, seed=3, mat='Lamina lisa'):
    """Tapa levantada, abisagrada arriba y sostenida por cadenas."""
    K = Edificio(seed); greca(K, mat, lambda s: (x0 + .03 + s, .02, 0, 1), x1 - x0 - .06, lambda s: (-h, 0.), seed, paso=.15, prof=.02); R = rot('x', -ang)
    for a, b in (((x0, 0, 0), (x1, 0, 0)), ((x0, -h, 0), (x1, -h, 0)), ((x0, 0, 0), (x0, -h, 0)), ((x1, 0, 0), (x1, -h, 0)), (((x0 + x1) / 2, 0, 0), ((x0 + x1) / 2, -h, 0))): K.viga(a, b, .05, .03, mat='Barniz', color=U)
    M.suma(K, R, (0, y, z)); q = R @ np.array([0, -h * .92, 0]) + [0, y, z]
    for x in (x0 + .12, x1 - .12): cadena(M, (x, y + .42, z + .30), (x, q[1], q[2]))
def caseta(M, seed, lado_cerrado=True):
    g = .11; z1 = -D_
    for x in (g, W_ - g):
        for z in (-g, z1 + g): M.viga((x, -.5, z), (x, TE(z) - .05, z), .22, .22, mat='Viga quemada', color=np.ones(3) * M.r.uniform(.9, 1.3)); M.tabla((x, .02, z), (.15, .035, .15), mat='Suelto', color=srgb(.50, .48, .45), b=.01)
    a, b = .22, W_ - .22; y0, y1 = .98, 2.02
    lam(M, a, b, -.25, y0, -.10, seed=seed); lam(M, a, b, y1, TE(0) - .02, -.10, seed=seed + 1)                                                     # frente: antepecho, vano y cabezal
    for y in (y0 - .03, y1 + .03): M.viga((a, y, -.12), (b, y, -.12), .07, .07, mat='Barniz', color=U)
    M.tabla((W_ / 2, y0 + .03, .06), (W_ / 2 - .16, .022, .17), mat='Repisa roja', color=U, b=.005); tapa(M, a + .02, b - .02, y1, -.04, y1 - y0 - .06, 70, seed + 5)
    for x, s in ((.10, -1), (W_ - .10, 1)):                                          # costados
        K = Edificio(seed + 9); L = D_ - .44; f = (lambda q: TE(-(.22 + q)) - .02) if s > 0 else (lambda q: TE(-(.22 + L - q)) - .02); lam(K, 0, L, -.25, 1.02, 0, seed=seed + 11, k=.9); lam(K, 0, L, .99, 2.05, .018, seed=seed + 12); lam(K, 0, L, 2.02, f, .006, seed=seed + 13, k=.95)
        if s < 0: K.viga((L * .46, 0, .035), (L * .46, 2.04, .035), .04, .03, mat='Tablero claro', color=(1.2, .9, .8)); K.tabla((L * .52, 1.0, .05), (.03, .05, .015), mat='Herreria', color=U, b=.004)          # puerta lateral
        M.suma(K, rot('y', 90 * s), (x, 0, -.22 if s > 0 else -.22 - L))
    K = Edificio(seed + 20); lam(K, 0, W_ - .44, -.25, TE(z1) - .02, 0, seed=seed + 21, mat='Lamina azulada', k=1.5); M.suma(K, rot('y', 180), (W_ - .22, 0, z1 + .10))
    for s, P in ((1, (.215, -1)), (-1, (W_ - .215, 1))): M.tabla((P[0], 1.1, -D_ / 2), (.012, 1.1, D_ / 2 - .2), mat='Barniz', color=(.7, .7, .7), b=.002)
    M.tabla((W_ / 2, 1.2, z1 + .16), (W_ / 2 - .2, 1.2, .012), mat='Barniz', color=(.75, .75, .75), b=.002); M.tabla((W_ / 2, .03, -D_ / 2), (W_ / 2 - .2, .03, D_ / 2 - .15), mat='Piso viejo', color=(.7, .7, .7), b=.004); M.tabla((W_ / 2, y0 - .03, -.34), (W_ / 2 - .22, .02, .20), mat='Tablero claro', color=U, b=.004)
    e, zf, zb = .30, .42, z1 - .22; yt = lambda z: TE(z) + .10; H = yt(zb) - yt(zf); S = (0, H, zb - zf); L = W_ + 2 * e                            # techo de una agua: sube hacia el fondo
    faldon(M, (-e, yt(zf) + .03, zf), (1, 0, 0), S, L, np.hypot(H, zb - zf), lambda c, t: .1 < c < L - .1, A=.20, T=.36, R=(.096, .084), viejo=.35); plano(M, [(-e, yt(zf) + .03, zf), (W_ + e, yt(zf) + .03, zf), (W_ + e, yt(zb) + .03, zb), (-e, yt(zb) + .03, zb)], srgb(.34, .27, .24))
    for x in (-e, W_ + e): caballete(M, (x, yt(zf) + .07, zf), (x, yt(zb) + .07, zb), .125); pino(M, (x, yt(zf) - .05, zf), (x, yt(zb) - .05, zb), .05, .13, 1.)
    pino(M, (-e, yt(zf) - .04, zf), (W_ + e, yt(zf) - .04, zf), .11, .045); M.tabla((W_ / 2, (yt(zf) + yt(zb)) / 2 - .01, (zf + zb) / 2), (L / 2 - .03, .008, np.hypot(H, zb - zf) / 2 - .03), rot('x', np.degrees(np.arctan2(H, zf - zb))), 2, 'Fajilla', color=PINO * .6, b=.002)
    for x in np.linspace(-e + .15, W_ + e - .15, 5): pino(M, (x, yt(zf) - .05, zf - .05), (x, yt(zb) - .05, zb), .06, .09, .6)
    M.torno([(0, -.16), (.03, -.15), (.04, -.11), (.02, -.06), (0, -.05)], (W_ / 2, 2.32, -.75), 10, 'Foco', U); M.tubo([(W_ / 2, 2.27, -.75), (W_ / 2, 2.60, -.75)], .005, 4, 'Herreria', NE_)
def colgante(M, x, uv, w, h):
    for g in (0, 180): letra_(M, (x, 1.86, .30), w, h, uv, rot('y', 90 + g))
    M.tubo([(x, 1.97, .05), (x, 1.99, .52)], .010, 6, 'Herreria', NE_)
def churros():
    E = Edificio(21); caseta(E, 31); r = E.r; letra_(E, (.93, .52, -.045), .52, .235, (20, 20, 664, 330), marco=.025); colgante(E, .05, (700, 20, 1010, 170), .20, .085)
    cu = lambda: srgb(.68, .42, .19) if r.random() < .6 else srgb(.60, .35, .15)                                                                   # vitrina con churros
    def churro(a, b): E.tubo([a, tuple((np.array(a) + b) / 2 + [0, .006, 0]), b], .013, 7, 'Suelto', cu(), tapas=True)
    E.tabla((.72, 1.03, -.30), (.28, .012, .14), mat='Inox', color=U, b=.003)
    for k in range(34): x, z = .72 + r.uniform(-.16, .16), -.30 + r.uniform(-.10, .10); a = r.normal() * .18; churro((x - .09 * np.cos(a), 1.055 + .024 * (k // 12), z - .09 * np.sin(a)), (x + .09 * np.cos(a), 1.055 + .024 * (k // 12), z + .09 * np.sin(a)))
    for k, c in enumerate((srgb(.52, .27, .10), srgb(.26, .13, .08), srgb(.88, .82, .66), srgb(.70, .12, .12))): E.torno([(0, 0), (.035, 0), (.037, .13), (.015, .16), (.010, .20), (0, .20)], (1.15 + .11 * k, 1.02, -.32), 12, 'Suelto', c)
    for k in range(5):                                                               # conos de papel
        x = .36; E.torno([(0, 0), (.045, .14), (.04, .14), (0, .02)], (x, 1.02, -.24 - .0 * k), 10, 'Suelto', srgb(.86, .80, .68)) if k == 0 else churro((x + .01 * k - .02, 1.06, -.24), (x + .022 * (k - 2.5), 1.26, -.24 + .012 * k))
    x0, x1, z0, z1, y = W_ + .03, W_ + 1.55, -.25, -1.18, .98; lam(E, x0 + .08, x1 - .06, -.25, y - .06, z0 - .04, seed=61)                             # barra lateral
    K = Edificio(5); lam(K, 0, z0 - z1 - .1, -.25, y - .06, 0, seed=63); E.suma(K, rot('y', 90), (x1 - .04, 0, z0 - .05)); K = Edificio(5); lam(K, 0, x1 - x0 - .1, -.25, y - .06, 0, seed=64, mat='Lamina azulada', k=1.6); E.suma(K, rot('y', 180), (x1 - .05, 0, z1 + .04))
    for x in (x0 + .05, x1 - .05):
        for z in (z0 - .05, z1 + .05): E.viga((x, -.4, z), (x, y - .03, z), .12, .12, mat='Barniz', color=U)
    for a, b in (((x0, y - .06, z0 - .02), (x1, y - .06, z0 - .02)), ((x1 - .02, y - .06, z0), (x1 - .02, y - .06, z1)), ((x0, y - .06, z1 + .02), (x1, y - .06, z1 + .02))): E.viga(a, b, .09, .05, mat='Barniz', color=U)
    E.tabla(((x0 + x1) / 2, y, z0 - .09), ((x1 - x0) / 2 + .04, .024, .13), mat='Repisa roja', color=U, b=.005); E.tabla((x0 + .36, y, (z0 + z1) / 2 - .10), (.40, .024, .36), mat='Repisa roja', color=U, b=.005); E.tabla((x1 - .37, y - .05, (z0 + z1) / 2 - .10), (.36, .012, .36), mat='Inox', color=(.5, .5, .5), b=.003)
    cx, cz = x1 - .40, (z0 + z1) / 2 - .11; E.torno([(.30, -.02), (.34, -.02), (.34, .03), (.30, .03), (.28, -.03), (.10, -.05), (0, -.05)], (cx, y, cz), 28, 'Herreria', NE_); E.torno([(.285, -.012), (0, -.010)], (cx, y, cz), 28, 'Suelto', srgb(.40, .24, .08))     # cazo
    q = np.linspace(0, 1, 90); a = 2 * np.pi * 3.2 * q; R_ = .05 + .19 * q; E.tubo([(cx + b * np.cos(c), y + .002, cz + b * np.sin(c)) for b, c in zip(R_, a)], .014, 6, 'Suelto', srgb(.70, .45, .20))
    E.viga((x1 - .10, y, z1 + .10), (x1 - .10, y + .22, z1 + .10), .08, .08, mat='Herreria', color=(.03, .03, .03)); K = Edificio(5); K.tabla((0, 0, 0), (.30, .012, .085), mat='Repisa roja', color=(1.2, 1, 1), b=.003); [K.tabla((0, .03, s * .09), (.30, .04, .010), mat='Herreria', color=(.03, .03, .03), b=.002) for s in (1, -1)]; E.suma(K, rot('z', 12), (x1 - .04, y + .25, z1 + .10))
    letra_(E, (x1 + .03, .47, (z0 + z1) / 2), .27, .37, (712, 190, 1012, 750), rot('y', 90), .025); K = Edificio(6); K.tabla((0, 0, .08), (.50, .022, .12), mat='Repisa roja', color=U, b=.005); E.suma(K, rot('y', 90), (W_ - .09, 1.04, -.78))
    cadena(E, (W_ + .02, 2.35, -.5), (W_ + .05, 1.35, -.5)); return Edificio(1).suma(E, t=(-1.5, 0, D_ / 2))
def artesanias():
    E = Edificio(23); caseta(E, 41); r = E.r; letra_(E, (1.0, .56, -.045), .50, .135, (30, 385, 650, 535), marco=.022); colgante(E, .05, (30, 385, 650, 535), .30, .075); zb = -D_ + .20
    for y in (1.10, 1.48, 1.84): E.tabla((1.0, y, zb + .13), (.74, .014, .13), mat='Tablero claro', color=U, b=.003)
    def olla(x, y, z, s, c): E.torno([(0, 0), (.05 * s, 0), (.095 * s, .07 * s), (.085 * s, .13 * s), (.045 * s, .17 * s), (.058 * s, .20 * s), (.045 * s, .20 * s), (.03 * s, .17 * s), (0, .16 * s)], (x, y, z), 14, 'Terracota', c)
    CO = [srgb(.60, .36, .26), srgb(.28, .40, .46), srgb(.72, .56, .36), srgb(.46, .24, .20), srgb(.36, .44, .34), srgb(.78, .72, .62), srgb(.56, .33, .25)]
    for y in (1.115, 1.495, 1.855):
        for x in np.arange(.36, 1.70, .21): olla(x + r.uniform(-.02, .02), y, zb + .13, r.uniform(.8, 1.15), CO[r.integers(7)])
    for k, x in enumerate((.42, .72)):                                               # sarapes doblados y colgados
        for j in range(4): E.tabla((x, 1.02 + .035 * j, -.34), (.12, .017, .13), mat='Sarape', color=np.ones(3) * r.uniform(.8, 1.1), b=.008)
    for x in (1.70, .30): E.malla('Sarape', lambda u, t, x=x: np.stack([0 * u + x + (.02 if x < 1 else -.02) * np.sin(u * 14), 1.95 - .85 * t, -.45 - .55 * u], 1), 12, 2, uv=lambda u, t, P: np.stack([u, t], 1), color=U)
    for x, z, c in ((1.02, -.33, srgb(.80, .68, .44)), (1.34, -.31, srgb(.70, .55, .32))):                                                          # sombreros y canasta
        E.torno([(0, .012), (.10, .006), (.175, .02), (.185, .035), (.17, .028), (.095, .018), (.088, .10), (.05, .125), (0, .115)], (x, 1.0, z), 20, 'Suelto', c); E.torno([(.096, .02), (.098, .02), (.095, .042), (.092, .042)], (x, 1.0, z), 20, 'Suelto', srgb(.28, .14, .10))
    for k in range(9): x = .42 + .145 * k; E.tubo([(x, 1.93, -.16), (x - .03, 1.72, -.15), (x, 1.66, -.15), (x + .03, 1.72, -.15), (x, 1.93, -.16)], .006, 5, 'Suelto', CO[k % 6])
    for x in (.45, 1.1, 1.55): olla(x, 1.02 - .0, .08, .75, CO[r.integers(7)])
    return Edificio(1).suma(E, t=(-W_ / 2, 0, D_ / 2))
def matcha():
    """Cabina verde con pérgola a ambos lados y techo de lámina levantado."""
    E = Edificio(25); W, D, H, VI, VD = 3.0, 2.5, 2.52, 1.95, 1.90; r = E.r; a, b, y0, y1 = .86, 2.46, .96, 1.90
    E.muro('Verde matcha', 0, 1, 0, W, lambda x: H, [(a, b, y0, y1)], esc=1.6, base=.06, fondo=.08); [E.tabla((x, H / 2 + .03, .003), (.0035, H / 2 - .03, .003), mat='Suelto', color=srgb(.46, .59, .38), b=.0005) for x in (1.34, 2.18) if 0]
    for x, ya, yb in ((1.36, 1.95, H), (2.16, 1.95, H), (1.36, .08, .88)): E.tabla((x, (ya + yb) / 2, .002), (.003, (yb - ya) / 2, .002), mat='Suelto', color=srgb(.45, .58, .38), b=.0005)
    for g, x in ((-1, 0), (1, W)):
        K = Edificio(3); va = [(.14, .98, .06, 2.06)] if g < 0 else []; K.muro('Panel cafe', 0, 1, 0, D, lambda s: H, va, esc=1.6, base=.06, fondo=.08, color=lambda p, q: 1.15)
        if g < 0: K.tabla((.56, 1.06, -.06), (.41, 1.0, .02), mat='Suelto', color=srgb(.17, .17, .16), b=.004); [K.viga(p, q, .07, .05, mat='Barniz', color=U) for p, q in (((.12, .06, .02), (.12, 2.10, .02)), ((1.0, .06, .02), (1.0, 2.10, .02)), ((.10, 2.09, .02), (1.02, 2.09, .02)))]; K.torno([(0, 0), (.022, 0), (.014, .03), (.028, .05), (0, .06)], (.88, 1.05, -.04), 10, 'Inox', U, R=rot('x', 90))
        E.suma(K, rot('y', 90 * g), (x, 0, -D if g < 0 else 0))
    K = Edificio(3); K.muro('Panel cafe', 0, 1, 0, W, lambda s: H, esc=1.6, base=.06); E.suma(K, rot('y', 180), (W, 0, -D)); E.tabla((W / 2, -.12, -D / 2), (W / 2 + .03, .19, D / 2 + .03), mat='Concreto', color=(.9, .88, .84), b=.01); E.losa('Concreto', [(W, .05), (W, -D), (W + VD, -D), (W + VD, .05)], -.3, .05, 2., (.95, .88, .84))
    for p, q in (((a, y0, .01), (a, y1, .01)), ((b, y0, .01), (b, y1, .01)), ((a, y1, .01), (b, y1, .01)), ((a, y0, .01), (b, y0, .01))): E.viga(p, q, .05, .05, mat='Tablero claro', color=(1.2, 1.1, 1.))
    E.tabla(((a + b) / 2, y0 - .01, .15), ((b - a) / 2 + .10, .022, .18), mat='Tablero claro', color=(1.5, 1.35, 1.2), b=.006); K = Edificio(4); h = y1 - y0 - .05; K.tabla((0, -h / 2, .0), ((b - a) / 2 - .03, h / 2, .012), mat='Panel cafe', color=(1.9, 1.75, 1.5), b=.002, veta=1)        # tapa levantada
    for x in (-.55, 0, .55): K.tabla((x, -.01, .018), (.035, .03, .004), mat='Inox', color=U, b=.001)
    E.suma(K, rot('x', -98), ((a + b) / 2, y1 + .02, .05)); [E.tubo([(x, y1 - .28, .03), (x, y1 + .11, .60)], .009, 6, 'Inox', U) for x in (a + .06, b - .06)]
    for x in (.52, 2.72): E.torno([(0, 0), (.038, 0), (.038, .13), (0, .13)], (x, 1.68, .055), 14, 'Herreria', NE_)
    E.tabla((W / 2, 1.3, -1.35), (W / 2 - .05, 1.22, .01), mat='Suelto', color=srgb(.70, .74, .62), b=.002); E.tabla((W / 2, 2.40, -.7), (W / 2 - .04, .01, .66), mat='Tablero claro', color=(.8, .8, .8), b=.002); [E.tabla((x, 1.3, -.7), (.01, 1.22, .66), mat='Suelto', color=srgb(.62, .66, .55), b=.002) for x in (.06, W - .06)]
    for y in (1.30, 1.65): E.tabla((1.66, y, -1.24), (.76, .014, .10), mat='Tablero claro', color=(1.3, 1.2, 1.1), b=.003)
    for i in range(9): x = 1.0 + .165 * i; E.torno([(0, 0), (.036, 0), (.045, .09), (.041, .09), (.034, .02), (0, .02)], (x, 1.315, -1.24), 12, 'Suelto', srgb(.90, .90, .86)); E.torno([(0, 0), (.042, 0), (.042, .11), (.034, .125), (0, .125)], (x, 1.665, -1.24), 12, 'Suelto', [srgb(.36, .50, .22), srgb(.84, .82, .74), srgb(.20, .20, .20)][i % 3])
    E.tabla((1.66, .90, -.32), (.80, .03, .26), mat='Tablero claro', color=(1.3, 1.2, 1.1), b=.004)
    for x in (1.1, 1.3, 2.1): E.torno([(0, 0), (.032, 0), (.042, .14), (.036, .14), (.030, .125), (0, .125)], (x, .93, -.22), 12, 'Suelto', srgb(.58, .72, .38))      # bebidas
    E.torno([(0, 0), (.05, 0), (.085, .055), (.08, .06), (.045, .012), (0, .012)], (1.68, .93, -.26), 16, 'Suelto', srgb(.30, .29, .27)); E.torno([(0, .0), (.022, 0), (.026, .05), (.012, .06), (.012, .11), (0, .11)], (1.82, .93, -.26), 10, 'Suelto', srgb(.80, .68, .44)); E.tabla((2.28, 1.02, -.34), (.10, .10, .09), mat='Inox', color=U, b=.01)
    for g in (0, 180):                                                               # disco luminoso a dos caras
        R_ = rot('y', 90 + g) if 0 else rot('y', g); n = 32; q = np.linspace(0, 2 * np.pi, n, endpoint=False); c = np.array([-.36, 1.93, .05]); P = np.concatenate([[[0, 0, .066]], np.stack([.245 * np.cos(q), .245 * np.sin(q), 0 * q + .066], 1)]); UV = np.concatenate([[[200, 822]], np.stack([200 + 196 * np.cos(q), 822 - 196 * np.sin(q)], 1)]) / 1024; E.pon('Rotulos puestos', P @ R_.T + c, np.tile(R_ @ [0, 0, 1.], (n + 1, 1)), UV, 1., [[0, 1 + i, 1 + (i + 1) % n] for i in range(n)])
    E.torno([(.245, -.07), (.262, -.07), (.262, .07), (.245, .07)], (-.36, 1.93, .05), 32, 'Suelto', srgb(.14, .14, .14), R=rot('x', 90)); E.torno([(.24, -.064), (.258, -.064), (.258, .064), (.24, .064)], (-.36, 1.93, .05), 32, 'Suelto', srgb(.86, .86, .83), R=rot('x', 90)); E.tubo([(-.10, 1.93, .05), (.03, 1.93, .03)], .014, 7, 'Suelto', srgb(.85, .85, .83)); E.tabla((.04, 1.93, .012), (.02, .06, .01), mat='Suelto', color=srgb(.85, .85, .83), b=.002)
    bz = lambda p, q, w, d, k=1.: E.viga(p, q, w, d, mat='Barniz', color=np.ones(3) * k * r.uniform(.85, 1.15)); x0, x1 = -VI, W + VD                  # pérgola
    for x in (x0 + .07, x1 - .07):
        for z in (.10, -D - .05): bz((x, -.5, z), (x, H, z), .11, .11)
    for z in (.10, -D - .05): bz((x0 - .35, H + .07, z), (x1 + .35, H + .07, z), .15, .05, 1.5); [E.tabla((x, H + .035, z), (.055, .035, .026), rot('z', 0), 0, 'Barniz', color=U, b=.01) for x in (x0 - .2, x1 + .2) if 0]
    for x in (x0 + .07, W + .02, W + .95, x1 - .07): bz((x, H + .07, .38), (x, H + .07, -D - .33), .05, .15, 1.2)
    ys = lambda z: H + .17 + .20 * (z + D + .05) / (D + .15); xa, xb = x0 - .28, W + .28                                                            # techo levantado: cae hacia el fondo
    for z in (.16, -D - .10): bz((xa, ys(z) + .05, z), (xb, ys(z) + .05, z), .11, .045, 1.5)
    for x in np.linspace(xa + .2, xb - .2, 7): bz((x, ys(.10) + .0, .32), (x, ys(-D) + .0, -D - .30), .045, .09, .9); bz((x, H + .12, .11), (x, ys(.1) + .0, .11), .05, .05, 1.3)
    n = int((xb - xa) / .076 * 8); E.malla('Lamina azulada', lambda u, t: np.stack([xa + (xb - xa) * u, ys(.36 - (D + .78) * t) + .115 + .012 * np.sin(u * (xb - xa) / .076 * 2 * np.pi), .36 - (D + .78) * t], 1), n, 1, uv=lambda u, t, P: P[:, [0, 2]] / 1.6, color=srgb(.66, .62, .60), inv=True)
    E.tabla(((x0 + 0) / 2, H + .0, -D / 2), (VI / 2 - .05, .008, D / 2 + .08), mat='Tablero claro', color=(.85, .8, .75), b=.002); return Edificio(1).suma(E, t=(-W / 2, 0, D / 2))
def portal():
    """Portal de acceso: seis postes rollizos, armaduras, malla y vid."""
    E = Edificio(27); r = E.r; X, Z, H, N = 2.2, (0., -2.7, -5.4), 3.2, 6; zf, zb = .30, -5.75
    for s in (1, -1):
        for z in Z:
            q = np.linspace(0, 1, 9); R_ = .195 * (1 - .10 * q) * (1 + .02 * np.sin(q * 9 + z)); per = [(0, -.5)] + [(.20, -.5)] + [(float(a), float(H * b)) for a, b in zip(R_, q)] + [(0, H)]; P0 = len(E.g.get('Poste rollizo', [])); E.torno(per, (s * X, 0, z), 20, 'Poste rollizo', np.ones(3) * r.uniform(.8, 1.15), ang=60)
            L_ = E.g['Poste rollizo'][P0:]; E.g['Poste rollizo'][P0:] = [(p, n, np.stack([np.arctan2(p[:, 2] - z, p[:, 0] - s * X) / np.pi * 1.2, p[:, 1]], 1), c, i) for p, n, u, c, i in L_]
            E.tubo([(s * X + .19 * np.cos(a), 2.25, z + .19 * np.sin(a)) for a in np.linspace(0, 2 * np.pi, 17)], .004, 4, 'Herreria', NE_)
        E.viga((s * (X - .02), H + .07, zf), (s * (X - .02), H + .07, zb), .06, .15, mat='Gris viejo', color=(.55, .42, .33))
    col_ = lambda k=1.: np.array((.60, .46, .36)) * k * r.uniform(.85, 1.12); ver = H + .72; ale = X + .30
    for z in np.linspace(zf - .03, zb + .03, N):
        E.viga((-X - .18, H + .20, z), (X + .18, H + .20, z), .13, .045, mat='Gris viejo', color=col_()); E.viga((0, H + .14, z), (0, ver, z), .10, .05, mat='Gris viejo', color=col_())
        for s in (1, -1): E.viga((0, ver + .02, z), (s * ale, H + .24, z), .08, .04, mat='Gris viejo', color=col_())
    E.viga((0, ver - .02, zf), (0, ver - .02, zb), .045, .12, mat='Gris viejo', color=col_()); yt = lambda x: ver + .065 - (ver - H - .22) * np.abs(x) / ale
    for x in np.arange(-ale, ale + .01, .155): E.viga((x, yt(x), zf + .02), (x, yt(x) + .0, zb), .0045, .0045, mat='Herreria', color=(.10, .08, .07))                    # malla
    for z in np.arange(zf, zb, -.155): [E.viga((0, yt(0), z), (s * ale, yt(ale), z), .0045, .0045, mat='Herreria', color=(.10, .08, .07)) for s in (1, -1)]
    TR = np.array((.62, .48, .38)); hojas = [srgb(.44, .58, .20), srgb(.52, .64, .24), srgb(.36, .50, .17), srgb(.62, .64, .26), srgb(.66, .56, .26), srgb(.46, .33, .18)]; verde = hojas[:4]; C0, C1 = [], []
    for s in (1, -1):
        for z in (-.55, -1.35, -3.3, -4.6):                                          # troncos de vid que suben y se reparten
            n = 11; t = np.linspace(0, 1, n); x = s * (X - .28 - .10 * np.sin(t * 7 + z)) + np.cumsum(r.normal(size=n)) * .012; zz = z + .10 * np.sin(t * 5 + 2 * z) + np.cumsum(r.normal(size=n)) * .014; E.tubo(list(zip(x, (H + .80) * t - .5, zz)), list(.030 * (1 - .55 * t)), 7, 'Gris viejo', TR * .8)
            for k in range(5):
                m = 12; p = np.array([x[-1], zz[-1]]); d = np.array([-s * r.uniform(.5, 1.), r.uniform(-1, 1)]); pts = []
                for j in range(m): p = p + d / np.linalg.norm(d) * .27 + r.normal(size=2) * .05; d = d + r.normal(size=2) * .35; p = np.clip(p, [-ale, zb], [ale, zf]); pts.append((p[0], float(yt(p[0])) + r.uniform(-.05, .05), p[1])); C0.append(pts[-1])
                E.tubo(pts, list(np.linspace(.012, .004, m)), 5, 'Gris viejo', np.array((.60, .36, .26)))
    def parra(cs, n, tam, pal, rad, caida):
        """Hojas de vid de cinco lóbulos."""
        A = np.radians([-90, -52, -28, 8, 32, 58, 90, 122, 148, 172, 208, 232]); Q = np.array([.30, .78, .52, .98, .60, .86, 1.12, .86, .60, .98, .52, .78]); P, Nn, K, I = [], [], [], []
        for c in cs:
            for _ in range(n):
                o = np.array(c) + r.normal(size=3) * [rad, rad * caida, rad]; e = unit(np.array([r.normal() * .55, 1., r.normal() * .55])); a = unit(np.cross(e, [np.cos(r.uniform(0, 6.3)), 0, np.sin(r.uniform(0, 6.3))])); b = np.cross(e, a); g = tam * r.uniform(.6, 1.25); k = len(P); tono = np.array(pal[r.integers(len(pal))]) * r.uniform(.75, 1.2); P.append(o); Nn.append(e); K.append(tono * .8)
                for q, l in zip(A, Q): P.append(o + (a * np.cos(q) + b * np.sin(q)) * g * l - e * g * .22 * l * l); Nn.append(unit(e + (a * np.cos(q) + b * np.sin(q)) * .35)); K.append(tono)
                I += [(k, k + 1 + j, k + 1 + (j + 1) % 12) for j in range(12)]
        P, Nn, I = np.array(P), np.array(Nn), np.array(I); f = np.einsum('ij,ij->i', np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]), Nn[I[:, 0]]) < 0; I[f] = I[f][:, ::-1]; E.pon('Hoja suculenta', P, Nn, np.zeros((len(P), 2)), np.array(K), I)
    parra([C0[i] for i in range(len(C0))], 7, .088, hojas, .13, .45)
    for _ in range(26):                                                              # guías colgantes y brotes
        x, z = r.uniform(-ale, ale), r.choice([zb, r.uniform(zb, zf)]); l = r.uniform(.25, .8); y = float(yt(x)); E.tubo([(x, y, z), (x + .04, y - l * .5, z + .03), (x + .02, y - l, z)], .004, 4, 'Gris viejo', TR); parra([(x + .03, y - l * q, z) for q in (.3, .55, .8, 1.)], 2, .065, hojas, .04, .6)
    for _ in range(20): x, z = r.uniform(-ale, ale), r.uniform(zb, zf); y = float(yt(x)); parra([(x, y + .10 + .10 * k, z) for k in range(3)], 2, .07, verde, .05, .5)
    K = Edificio(7); K.tabla((0, 0, 0), (.26, .36, .17), None if 0 else np.eye(3), 1, 'Tablero claro', color=(1.2, 1.15, 1.1), b=.01)                    # bocina sobre el poste derecho
    for y, q in ((.13, .15), (-.15, .085)): K.torno([(0, .03), (q * .35, .03), (q * .9, .0), (q, .012), (q, 0)][::-1], (0, y, .165), 22, 'Herreria', NE_, R=rot('x', 90))
    E.suma(K, rot('x', 8), (X, H - .32, .36)); az = [srgb(.50, .64, .54), srgb(.44, .58, .48), srgb(.74, .48, .24), srgb(.38, .22, .28)]
    for i in range(26): x, z = -X - .15 + r.normal() * .38, .55 + abs(r.normal()) * .30; roseta(E, (x, r.uniform(.05, .28), z), r.uniform(.10, .17), 30, az[r.choice(4, p=(.42, .33, .15, .10))], .32, .8, 300 + i)
    return Edificio(1).suma(E, t=(0, 0, 2.7))
TODO = {'caseta-churros': churros, 'caseta-artesanias': artesanias, 'punto-matcha': matcha, 'portal-vid': portal}
if __name__ == '__main__':
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True); ficha = {}; solo = sys.argv[2:] or TODO
    for k in solo: M = TODO[k](); n = exportar(out / f'{k}.glb', M, {m: q for m, q in MATS.items() if m in M.g}); h = max(q[0][:, 1].max() for L in M.g.values() for q in L); ficha[k] = dict(heightM=round(float(h), 3), personas=0, tris=n, plantas=[]); print(k, round(float(h), 2), n, 'triángulos', (out / f'{k}.glb').stat().st_size // 1024, 'K', set(M.g) - set(MATS))
    (out / 'ficha.json').write_text(json.dumps(ficha))
