"""Recepción de cabañas: cisterna blanca abajo, dos cabañas arriba con galería perimetral, bodega de lámina al frente, escalera a cada lado y torre de tinaco.
Uso: python3 tools/edificios/recepcion.py salida. Medidas deducidas de fotos y video (barandal 1.0 m, piso a alero 2.1 m).
x = 0 en el extremo izquierdo visto de frente, z = 0 en el barandal frontal, frente +Z."""
import cabanas as C
from cabanas import *
LARGO, FONDO, PISO, ALERO, CUMBRE = 11.5, 6.2, 2.85, 5.02, 6.62
MURO, XA, XB = -1.2, 1.65, 9.65                                         # cuerpo de las cabañas dentro de la galería
BUH, ANB, ALB = (4.05, 6.62), .76, 1.42                                  # buhardillas: ejes, medio claro y alto
TORRE = dict(x=12.75, z=-7.5, a=1.0, b=1.45, y0=7.15, y1=8.95)           # centro, medio claro de patas y de caja, niveles de la caja
CX, CZ = -LARGO / 2, 2.4
def oxido(color, w=512, h=512, seed=2, blanco=0.):
    """Lámina acanalada oxidada. Cubre 1.6 m; las crestas van a lo alto."""
    u, v_ = rejilla(w, h); n = 16; c = np.sin(u * n * 2 * np.pi); a, b, d = est(pf(u, v_, 30, 2, 4, seed)), est(pf(u, v_, 7, 3, 5, seed + 3)), est(pf(u, v_, 60, 60, 3, seed + 7)); m = np.clip(a * .55 + b * .6 + .1, 0, 1)[..., None]
    k = np.array(color) * (1 - .5 * m) + np.array([.36, .17, .09]) * .45 * m; z = np.clip(est(pf(u, v_, 9, 2, 4, seed + 11)) - 1.15, 0, 1)[..., None] * blanco; k = k * (1 - z) + np.array([.60, .55, .48]) * z
    return jpg(k * (1 + .16 * c + .05 * d)[..., None], 86), jpg(normal(c * 2.6 + .25 * d, 1.1), 84)
def atlas():
    """Letreros pintados: recepción, check in y cajón accesible."""
    S = 1024; im = Image.new('RGB', (S, S), (40, 26, 22)); d = ImageDraw.Draw(im); r = np.random.default_rng(3); A, B = 'liberation/LiberationSansNarrow-Bold', 'liberation/LiberationSans-Regular'
    for _ in range(420): x, y, l = r.integers(0, S), r.integers(0, 330), r.integers(60, 420); q = int(r.integers(-16, 34)); d.line([(x, y), (x + l, y + int(r.integers(-3, 4)))], fill=(44 + q, 27 + q // 2, 23 + q // 2), width=int(r.integers(1, 4)))
    d.ellipse((18, 30, 282, 300), fill=(112, 190, 214)); im.paste(im.crop((400, 0, 660, 300)).resize((232, 236)), (74, 14), Image.new('L', (232, 236), 0) if 0 else (lambda m: (ImageDraw.Draw(m).ellipse((0, 0, 231, 235), fill=255), m)[1])(Image.new('L', (232, 236), 0)))
    d.polygon([(112, 222), (128, 142), (226, 142), (244, 222)], fill=(190, 52, 46)); d.rectangle((196, 120, 220, 146), fill=(168, 46, 40)); d.rectangle((118, 222, 240, 256), fill=(226, 176, 104)); [d.line([(118 + (k % 2) * 5, 150 + k * 12), (240, 150 + k * 12)], fill=(140, 32, 30), width=2) for k in range(6)]
    for x in (134, 168, 204): d.rectangle((x, 230, x + 20, 256), fill=(250, 226, 170))
    d.line([(208, 112), (222, 92), (202, 72), (206, 44), (170, 34), (140, 46)], fill=(236, 226, 206), width=13, joint='curve')
    for t, y in (('RECEPCION', 88), ('CABAÑAS', 236)):
        f = fuente(A, 132 if len(t) < 9 else 122); x = 318; w = sum(d.textlength(c, font=f) for c in t); sp = (674 - w) / 8 if len(t) > 8 else 9
        for c in t: d.text((x + 4, y + 5), c, font=f, fill=(120, 62, 10), anchor='lm'); d.text((x, y), c, font=f, fill=(240, 172, 34), anchor='lm'); x += d.textlength(c, font=f) + sp
    d.rectangle((0, 340, 380, 760), fill=(38, 36, 38)); [d.text((190, 420 + 115 * k), t, font=fuente(B, 72 if k else 66), fill=(236, 234, 228), anchor='mm') for k, t in enumerate(('Huéspedes', 'Check in', '15 min.'))]
    d.rectangle((400, 340, 1000, 640), fill=(104, 178, 204)); d.rectangle((560, 362, 840, 618), outline=(236, 244, 246), width=7); W = (240, 246, 248)
    d.ellipse((672, 388, 704, 420), fill=W); d.line([(690, 424), (696, 490), (756, 490), (778, 556)], fill=W, width=15, joint='curve'); d.line([(694, 452), (742, 452)], fill=W, width=12); d.arc((636, 446, 748, 560), 30, 250, fill=W, width=12); d.text((700, 592), 'USO EXCLUSIVO', font=fuente(A, 30), fill=W, anchor='mm')
    return jpg(np.asarray(im) / 255., 90)
MATS = {k: q for k, q in C.MATS.items() if k not in ('Letrero', 'Tabique grande', 'Aplanado rojo', 'Ventana blanca', 'Lamina blanca')} | {'Aplanado blanco': dict(tex=estuco((.84, .83, .79), seed=8), rug=.95), 'Lamina oxidada': dict(tex=oxido((.36, .225, .155), blanco=.35), rug=.8, metal=.1, dos=True), 'Rotulo': dict(tex=(atlas(), None), rug=.7)}
def faldon(M, O, u, s, L, S, dentro, A=.30, T=.37, R=(.128, .108), viejo=.0, pal=None):
    """Hileras de teja de barro sobre un plano: O esquina baja, u a lo largo, s hacia arriba; dentro(c, t) recorta."""
    O, u, s = np.array(O, float), np.array(u, float), unit(np.array(s, float)); n = unit(np.cross(u, s)); n = n if n[1] > 0 else -n; r = M.r; nc = max(1, int(round(L / A))); paso = L / nc; seg = np.linspace(0, np.pi, 7); P, N, K, I = [], [], [], []
    for i in range(nc):
        c = (i + .5) * paso; desv = r.normal() * .008
        for j in range(int(np.ceil(S / T))):
            t0, t1 = j * T - .05, min(j * T + T + .05, S + .02)
            if not dentro(c, min((t0 + t1) / 2, S)): continue
            k = len(P); g = r.normal() * .008; f = r.random(); tono = np.array([.42, .135, .07] if f < .6 else [.47, .175, .10] if f < .84 else [.33, .10, .055] if f < .96 else [.45, .24, .15]) * r.uniform(.8, 1.14) * (1 - viejo * r.uniform(0, .6)); tono = tono if pal is None else np.array(pal[r.integers(len(pal))]) * r.uniform(.86, 1.1)
            for t, Q, al in ((t0, R[0], .032), (t1, R[1], .004)):
                for a in seg: P.append(O + u * (c + desv + g + np.cos(a) * Q) + s * t + n * (np.sin(a) * Q * .9 + al)); N.append(u * np.cos(a) + n * np.sin(a))
            K += [tono * .9] * 7 + [tono] * 7; I += [x for a in range(6) for x in ((k + a, k + a + 7, k + a + 8), (k + a, k + a + 8, k + a + 1))]
            if j == 0:
                m = len(P)
                for q, al in ((R[0], .032), (R[0] * .84, .018)): P += [O + u * (c + desv + g + np.cos(a) * q) + s * t0 + n * (np.sin(a) * q * .9 + al) for a in seg]; N += [-s] * 7; K += [tono * 1.1] * 7
                I += [x for a in range(6) for x in ((m + a, m + a + 1, m + a + 8), (m + a, m + a + 8, m + a + 7))]; b = len(P); P += P[m + 7:m + 14]; N += [-s] * 7; K += [(.03, .016, .012)] * 7; I += [(b, b + a, b + a + 1) for a in range(1, 6)]
    P, N, I = np.array(P), np.array(N), np.array(I); f = np.einsum('ij,ij->i', np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]), N[I[:, 0]]) < 0; I[f] = I[f][:, ::-1]; M.pon('Teja', P, N, P[:, [0, 2]] * 1.3, np.array(K), I)
def caballete(M, a, b, r0=.145):
    a, b = np.array(a, float), np.array(b, float); n = max(1, int(np.linalg.norm(b - a) / .36)); q = np.linspace(a, b, n + 1)
    for i in range(n): M.tubo([q[i] - (b - a) / n * .08, q[i + 1]], [r0, r0 * .86], 10, 'Teja', np.array([.43, .145, .078]) * M.r.uniform(.82, 1.12), tapas=True)
def plano(M, pts, c=(.20, .068, .04), mat='Teja'):
    p = np.array(pts, float); n = unit(np.cross(p[1] - p[0], p[2] - p[0])); n = n if n[1] >= 0 else -n; M.pon(mat, p, np.tile(n, (len(p), 1)), p[:, [0, 2]], c, [[0, k, k + 1] for k in range(1, len(p) - 1)])
def tejado(M):
    """Cuatro aguas con dos buhardillas triangulares al frente."""
    e = .40; x0, x1, z0, z1 = -e, LARGO + e, -FONDO - e, e; d = (z1 - z0) / 2; zc = (z0 + z1) / 2; H = CUMBRE - ALERO; S = np.hypot(d, H); pr = ALB / (H / d)                  # pr: fondo de la buhardilla hasta morir en el faldón
    lib = lambda c, t: all(abs(x0 + c - b) > ANB * (1 - t * d / S / pr) + .06 for b in BUH)
    tri = lambda L: (lambda c, t: t * d / S + .05 < c < L - t * d / S - .05)
    for O, u, w, L, g in (((x0, ALERO, z1), (1, 0, 0), (0, 0, -1), x1 - x0, lib), ((x1, ALERO, z0), (-1, 0, 0), (0, 0, 1), x1 - x0, None), ((x1, ALERO, z1), (0, 0, -1), (-1, 0, 0), z1 - z0, None), ((x0, ALERO, z0), (0, 0, 1), (1, 0, 0), z1 - z0, None)):
        s = np.array(w, float) * d + [0, H, 0]; q = tri(L); faldon(M, O, u, s, L, S, (lambda c, t, q=q: q(c, t) and lib(c, t)) if g else q); O, u = np.array(O, float), np.array(u, float)
        plano(M, [O, O + u * L, O + u * (L - d) + s, O + u * d + s] if L > 2 * d + .1 else [O, O + u * L, O + u * L / 2 + s])
    y = CUMBRE + .03; a, b = (x0 + d, y, zc), (x1 - d, y, zc); caballete(M, a, b)
    for x, c in ((x0, a), (x1, b)):
        for z in (z0, z1): caballete(M, (x, ALERO + .05, z), c)
    for b in BUH:
        Sd = np.hypot(ANB, ALB); zf = z1 + .10; Y = ALERO + ALB
        for g in (1, -1):
            s = np.array([-g * ANB, ALB, 0]); O = np.array([b + g * ANB, ALERO, zf]); faldon(M, O, (0, 0, -1), s, pr + .05, Sd, lambda c, t: t / Sd > (c - .15) / pr, A=.29, T=.40)
            plano(M, [(b + g * ANB, ALERO, zf), (b, Y, zf), (b, Y, zf - pr - .1)]); caballete(M, (b + g * (ANB + .02), ALERO + .03, zf + .02), (b, Y + .03, zf + .02), .115)
            v(M, (b + g * (ANB - .02), ALERO - .10, zf + .03), (b + g * .03, Y - .13, zf + .03), .07, .20, CAFE); v(M, (b + g * (ANB - .02), ALERO - .12, zf - .1), (b + g * (ANB - .02), ALERO - .12, -1.1), .12, .16, CAFE)
        caballete(M, (b, Y + .06, zf), (b, Y + .06, zf - pr)); M.pon('Fondo', np.array([(b - ANB, ALERO - .06, zf - .22), (b + ANB, ALERO - .06, zf - .22), (b, Y - .04, zf - .22)]), np.tile([0, 0, 1.], (3, 1)), np.zeros((3, 2)), .15, [[0, 1, 2]])
    fx = [x0] + [b + g * ANB for b in BUH for g in (-1, 1)] + [x1]
    for a, b in zip(fx[::2], fx[1::2]): v(M, (a, ALERO - .09, z1 - .04), (b, ALERO - .09, z1 - .04), .20, .07, CAFE)
    for a, b in (((x0, z0), (x1, z0)), ((x0, z0), (x0, z1)), ((x1, z0), (x1, z1))): v(M, (a[0], ALERO - .09, a[1]), (b[0], ALERO - .09, b[1]), .20 if a[1] == b[1] else .07, .07 if a[1] == b[1] else .20, CAFE)
    M.tabla(((x0 + x1) / 2, ALERO - .03, zc), ((x1 - x0) / 2 - .03, .012, d - .03), mat=M_, color=col(NEGRO), b=.002)
def volumen(M):
    R, B = 'Ripio rojo', 'Aplanado blanco'; techo = ALERO - .05; alt = lambda x: techo; y0, y1 = PISO + .62, PISO + 1.66; zt = -FONDO + .15
    vf = [(1.95, 3.40), (4.05, 5.20), (6.05, 7.55), (8.00, 9.45)]; M.muro(R, MURO, 1, XA, XB, alt, [(*q, y0, y1) for q in vf], fondo=.14, base=PISO)
    def marco(K, q, z=0, c=1):
        ventana(K, *q, y0, y1, z - .03, 2, cortina=c)
        for x in q: v(K, (x, PISO, z + .01), (x, techo, z + .01), .11, .07, CAFE)
        for y in (y0 - .02, y1 + .02): v(K, (q[0] - .04, y, z + .01), (q[1] + .04, y, z + .01), .08, .07, CAFE)
    for q in vf: marco(M, q, MURO)
    L = MURO - zt
    for g, x in ((1, XB), (-1, XA)):                                                 # costados: ventana al frente y puerta junto al descanso
        K = Edificio(3); m = lambda a, b: (a, b) if g > 0 else (L - b, L - a); w, p = m(.75, 2.35), m(3.35, 4.25); K.muro(R, 0, 1, 0, L, alt, [(*w, y0, y1), (*p, PISO, PISO + 2.02)], fondo=.14, base=PISO); marco(K, w); puerta(K, *p, PISO, -.03, 2.02)
        if g > 0: K.torno([(0, 0), (.062, 0), (.065, .36), (.03, .42), (.02, .46), (0, .46)], (2.72, PISO + .95, .09), 12, 'Suelto', (.42, .02, .015)); K.tabla((2.72, PISO + 1.62, .02), (.09, .13, .006), mat='Suelto', color=(.42, .02, .015))
        M.suma(K, rot('y', 90 * g), (x, 0, MURO if g > 0 else zt))
    K = Edificio(4); va = [(1.2, 2.4, PISO + .95, PISO + 1.62), (5.6, 6.8, PISO + .95, PISO + 1.62)]; K.muro(B, 0, 1, 0, XB - XA, alt, va, fondo=.12, base=PISO); [ventana(K, *q, -.05, 2, cortina=1) for q in va]; M.suma(K, rot('y', 180), (XB, 0, zt))
    # galería: piso, canto de piedra, postes y machón
    M.losa('Concreto', [(0, 0), (0, -FONDO), (LARGO, -FONDO), (LARGO, 0)][::-1], PISO - .16, PISO, 2., (.62, .50, .44))
    for a, b, y, t in ((0, LARGO, 0, (0, 0, .10)), (0, FONDO + .1, 90, (LARGO + .10, 0, .10)), (0, FONDO + .1, -90, (-.10, 0, -FONDO))):
        K = Edificio(5); K.muro(R, 0, 1, a - .1, b, lambda x: PISO + .10, base=PISO - .17); K.tabla(((a + b) / 2, PISO + .095, -.07), ((b - a) / 2 + .1, .012, .07), mat='Suelto', color=(.17, .065, .04), b=.002); M.suma(K, rot('y', y), t)
        n = int((b - a) / .085)
        for i in range(n): r = M.r; s_ = r.uniform(.022, .062); p = rot('y', y) @ np.array([a + .05 + i * .085 + r.uniform(-.03, .03), PISO + .085 + r.uniform(0, .03), r.uniform(-.06, 0)]) + np.array(t); M.tabla(p, (s_, s_ * .7, s_ * .8), rot('y', r.uniform(0, 90)) @ rot('x', r.uniform(-50, 50)) @ rot('z', r.uniform(-45, 45)), 0, 'Suelto', color=np.array([.17, .062, .038]) * r.uniform(.45, 1.5), b=.016)   # piedra suelta del canto
    for x in (.06, 1.66, 3.36, 7.36, 9.32, LARGO - .06): v(M, (x, PISO, -.02), (x, techo, -.02), .13, .13, CAFE)
    for x in (.06, LARGO - .06):
        for z in (-2.1, -3.75, -FONDO + .08): v(M, (x, PISO, z), (x, techo, z), .13, .13, CAFE)
    a, b = 5.22, 5.60; M.muro(R, .06, 1, a, b, alt, base=PISO)
    for x, s in ((a, -1), (b, 1)): K = Edificio(1); K.muro(R, 0, 1, 0, .42, alt, base=PISO); M.suma(K, rot('y', 90 * s), (x, 0, .06 if s > 0 else -.36))
    M.muro(R, -.36, -1, a, b, alt, base=PISO)
    for p, q in ((.06, a), (b, LARGO - .06)): baranda(M, [(p, PISO, -.02), (q, PISO, -.02)], CAFE, sep=1.9)
    for x in (.06, LARGO - .06): baranda(M, [(x, PISO, -.02), (x, PISO, -4.02)], CAFE, sep=1.9); baranda(M, [(x, PISO, -5.2), (x, PISO, -FONDO + .08)], CAFE)
    baranda(M, [(.06, PISO, -FONDO + .08), (XA, PISO, -FONDO + .08)], CAFE); baranda(M, [(XB, PISO, -FONDO + .08), (LARGO - .06, PISO, -FONDO + .08)], CAFE)
    # cisterna con aplanado blanco grueso, apenas ataluzado
    h = PISO - .15; P = [(0, 0), (LARGO, 0), (LARGO, -FONDO), (0, -FONDO)]; k = .11
    for i in range(4):
        (ax, az), (bx, bz) = P[i], P[(i + 1) % 4]; u = np.array([bx - ax, bz - az]); l = np.linalg.norm(u); u /= l; n = np.array([-u[1], u[0]])
        n = n if n @ (np.array([ax, az]) - [LARGO / 2, -FONDO / 2]) > 0 else -n
        def F(s, t): f = k * (1 - t) ** 1.5 + .012 * np.sin(s * 23 + i) * np.sin(t * 9); c = (s - .5) * 2 * f; return np.stack([ax + u[0] * (l * s + c) + n[0] * f, -.6 + (h + .6) * t, az + u[1] * (l * s + c) + n[1] * f], 1)
        q = F(np.array([.5, .6, .5]), np.array([.5, .5, .6])); inv = np.cross(q[1] - q[0], q[2] - q[0]) @ [n[0], 0, n[1]] < 0; M.malla(B, F, 30, 8, uv=lambda s, t, P: np.stack([s * l / 1.6, t * (h + .6) / 1.6], 1), color=U, inv=bool(inv))
def bodega(M):
    """Cuarto de lámina al frente con tejadito de una sola agua."""
    a, b, z, y, yt = 1.55, LARGO + .05, 1.45, 2.26, PISO - .16; X = 'Lamina oxidada'; r = M.r
    M.muro(X, z, 1, a, b, lambda x: y, esc=1.6, base=-.35)
    for x in np.arange(a + .05, b, .0 + (b - a - .1) / 7): v(M, (x, -.3, z + .02), (x, y, z + .02), .075, .035, (1.5, 1.15, .95) if r.random() < .6 else GRIS)
    for x in (a + 1.35, a + 4.1, a + 6.75, a + 8.1): M.tabla((x, 1.02, z + .025), (.03, .05, .02), mat='Herreria', color=U)
    for x, g in ((a, -1), (b, 1)):
        K = Edificio(2); w = z; K.muro(X, 0, 1, 0, w, lambda q: (y + (yt - y) * (q / w if g > 0 else 1 - q / w)) - .02, esc=1.6, base=-.35, color=lambda p, q: 1.12); M.suma(K, rot('y', 90 * g), (x, 0, z if g > 0 else 0))
        v(M, (x, -.3, z), (x, y, z), .10, .10, CAFE)
    e0, e1, zf = a - .28, b + .30, z + .32; H = yt - y + .02; D = zf; s = np.array([0, H, -D]); S = np.hypot(H, D); O = (e0, y - .0, zf); faldon(M, O, (1, 0, 0), s, e1 - e0, S, lambda c, t: True, A=.305, T=.33, R=(.112, .098), viejo=.35)
    plano(M, [O, (e1, y, zf), (e1, y + H, 0), (e0, y + H, 0)], (.10, .05, .035)); [caballete(M, (x, y + .05, zf), (x, y + H + .05, .05), .13) for x in (e0, e1)]
    v(M, (e0, y - .05, zf - .03), (e1, y - .05, zf - .03), .03, .09, (1.6, 1.3, 1.0)); [v(M, (x, y - .10, zf + .02), (x, y + H - .10, .1), .085, .085, (1.5, 1.2, .95)) for x in np.linspace(e0 + .2, e1 - .2, 12)]
def escaleras(M):
    for x, g in ((LARGO + .72, 1), (-.72, -1)):
        zr, zd = .55, -4.05; w = .98; tramo(M, (x, 0, zr), (0, 0, -1), (1, 0, 0), zr - zd, PISO, 15, w, (1, 1) if g > 0 else (1, 1)); a, b = x - w / 2 - .06, x + w / 2 + .06
        tarima(M, a, b, -5.15, zd, PISO); o = b - .05 if g > 0 else a + .05; i = a + .05 if g > 0 else b - .05; baranda(M, [(o, PISO, zd), (o, PISO, -5.10), (i, PISO, -5.10)])
        for px in (a + .07, b - .07):
            for z in (zd - .07, -5.08): v(M, (px, -.45, z), (px, PISO - .2, z), .13, .13)
            v(M, (px, .5, -5.08), (px, PISO - .35, zd - .07), .04, .10); v(M, (px, 1.25, -5.08), (px, 1.25, zd - .07), .05, .12); v(M, (px, -.45, -1.7), (px, PISO * .46, -1.7), .11, .11); v(M, (px, .15, -1.0), (px, 1.25, -1.7), .05, .09)
        M.losa('Concreto', [(a - .1, .35), (a - .1, 1.5), (b + .2, 1.5), (b + .2, .35)], -.3, .04, 2., .85)
def torre(M):
    """Torre de madera con caja de lámina oxidada, tinaco, escaleras marinas y leñero abajo."""
    t = TORRE; X, Z, a, b, y0, y1 = t['x'], t['z'], t['a'], t['b'], t['y0'], t['y1']; N = GRIS; f = lambda y: a + .28 * (1 - y / y0); E = [(1, 1), (1, -1), (-1, -1), (-1, 1)]; q = lambda i, y: np.array([X + E[i % 4][0] * f(y), y, Z + E[i % 4][1] * f(y)])
    for i in range(4): v(M, q(i, -.6), q(i, y0), .25, .25, N)
    for i in range(4):
        fx = i % 2 == 1; sec = lambda g: ((g, .06) if fx else (.06, g))
        for y in (2.45, 4.75): v(M, q(i, y), q(i + 1, y), .20, .07, N)
        for p, r_ in ((q(i, 2.6), q(i + 1, 4.6)), (q(i + 1, 4.9), q(i, y0 - .15)), (q(i, 5.6), np.array([X + E[i][0] * b * .9 * (1 if not fx else 0) + (0 if not fx else E[i][0] * b * .0), y0 - .05, Z + (E[i][1] * b * .9 if fx else 0)]))): v(M, p, r_, .06, .15, N)
    for z in np.linspace(-b, b, 5): v(M, (X - b - .08, y0 + .05, Z + z), (X + b + .08, y0 + .05, Z + z), .17, .10, N)
    for x in (-a, a): v(M, (X + x, y0 - .10, Z - b - .05), (X + x, y0 - .10, Z + b + .05), .20, .14, N)
    tarima(M, X - b, X + b, Z - b, Z + b, y0 + .19, N)
    for i, ry in enumerate((0, 90, 180, 270)):                                       # caja: láminas entre montantes
        K = Edificio(i + 11); xs = np.linspace(-b, b, 4)
        for k, (p, r_) in enumerate(zip(xs[:-1], xs[1:])): o = .02 * M.r.uniform(-1, 1); dy = M.r.uniform(-.10, .03); K.muro('Lamina oxidada', o, 1, p + .01, r_ - .01, lambda x: y1 - .08 + dy, esc=1.6, base=y0 + .22 + dy / 2, color=lambda x, y, g=M.r.uniform(.72, 1.1): g); K.muro('Lamina oxidada', o - .01, -1, p + .01, r_ - .01, lambda x: y1 - .08 + dy, esc=1.6, base=y0 + .22 + dy / 2, color=lambda x, y: .6)
        for x in xs: v(K, (x, y0 + .02, .05), (x, y1 + M.r.uniform(-.02, .08), .05), .08, .07, N)
        for y in (y0 + .30, (y0 + y1) / 2 + .1, y1 - .06): v(K, (-b - .05, y, .07), (b + .05, y, .07), .10, .05, N)
        M.suma(K, rot('y', ry), np.array([X, 0, Z]) + rot('y', ry) @ np.array([0, 0, b]))
    M.torno([(0, 0), (.95, 0), (1.0, .06), (1.0, 1.30), (.94, 1.42), (.40, 1.62), (.40, 1.72), (.34, 1.76), (0, 1.77)], (X, y0 + .20, Z), 26, 'Suelto', (.055, .055, .058), ang=40)
    def marina(p, r_, w, n, eje):                                                    # escalera de mano
        p, r_, w = np.array(p, float), np.array(r_, float), np.array(eje, float) * w / 2
        for g in (1, -1): v(M, p + w * g, r_ + w * g, .07, .05, N)
        for k in range(n): c = p + (r_ - p) * (k + .5) / n; v(M, c - w * 1.25, c + w * 1.25, .075, .035, GRIS)
    c = q(3, 0); marina((X - f(3) - .0, PISO + .0, Z + f(3) + .62), (X - f(5) + .0, 5.25, Z + f(5) + .20), .46, 9, (1, 0, 0))
    tarima(M, X - a - .55, X - a + .35, Z - .2, Z + a + .2, 5.0, N); marina((X - a - .55, 5.0, Z + .75), (X - b - .22, y1 - .1, Z - b + .35), .5, 13, (1, 0, 0)); M.tubo([(X - a - .85, 5.9, Z + .75), (X - b - .50, y1 + .42, Z - b + .5)], .04, 8, M_, col(N))
    # leñero con techo de lámina
    zf = Z + a + .55; y = 2.30; M.malla('Lamina oxidada', lambda s, t_: np.stack([X - 1.45 + 2.9 * s, y - .18 * t_ + .012 * np.sin(s * 150), Z - 1.3 + (zf - Z + 1.4) * t_], 1), 90, 1, uv=lambda s, t, P: np.stack([s * 1.8, t * 1.8], 1), color=.8, inv=True)
    for x in (X - 1.38, X + 1.38): v(M, (x, -.4, zf), (x, y - .2, zf), .11, .11)
    v(M, (X - 1.45, y - .24, zf), (X + 1.45, y - .24, zf), .12, .09)
    for fila in range(4):
        for k in range(8 - fila):
            r = M.r; R = r.uniform(.065, .10); x = X - .95 + fila * .11 + k * .235; l = r.uniform(.5, .75); g = r.normal() * .12; M.tubo([(x - g, .10 + fila * .17, Z + .1), (x + g, .11 + fila * .17, Z + .1 + l)], [R, R * .9], 8, M_, col(GRIS) * r.uniform(.9, 1.8), tapas=True)
def rotulo(M, c, w, h, uv, R=np.eye(3), g=.014, doble=False):
    a0, b0, a1, b1 = np.array(uv) / 1024; P = np.array([(-w, -h, g), (w, -h, g), (w, h, g), (-w, h, g)])
    for Q in (R, R @ rot('y', 180))[:2 if doble else 1]: M.pon('Rotulo', P @ Q.T + np.array(c, float), np.tile(Q @ [0, 0, 1], (4, 1)), [(a0, b1), (a1, b1), (a1, b0), (a0, b0)], 1., [[0, 1, 2], [0, 2, 3]])
    M.tabla(c, (w, h, g * .8), R, 0, M_, color=col(CAFE), b=.002)
def maceton(R, h):
    K = Edificio(2); K.torno([(0, 0), (R * .68, 0), (R * .95, h * .84), (R * 1.04, h * .85), (R * 1.06, h), (R * .94, h), (R * .90, h * .88)], n=26, mat='Terracota', color=(.34, .115, .06), ang=40); K.torno([(R * .92, h * .9), (0, h * .92)], n=16, mat='Tierra', color=U); return K
def contexto(M):
    r = M.r; rotulo(M, (10.42, PISO + .74, .075), 1.03, .325, (0, 0, 1010, 330))
    K = Edificio(6)                                                                  # bocina de madera en la esquina
    for s in (1, -1): K.tabla((s * .17, 0, .0), (.015, .26, .17), rot('y', 8 * s), 1, 'Suelto', color=(.42, .27, .12))
    for s in (1, -1): K.tabla((0, s * .25, 0), (.19, .015, .17), rot('x', 10 * s), 0, 'Suelto', color=(.36, .22, .10))
    K.tabla((0, 0, .04), (.16, .24, .01), mat='Fondo', color=U); K.malla('Suelto', lambda s, t: np.stack([.15 * (s * 2 - 1), .10 * (t * 2 - 1), .05 + .10 * (1 - (s * 2 - 1) ** 2)], 1), 8, 3, color=(.03, .03, .035)); M.suma(K, rot('y', 40) @ rot('x', 12), (LARGO + .12, ALERO - .46, .16))
    hoja = [(.17, .24, .035), (.24, .28, .045), (.11, .18, .03), (.30, .30, .07)]
    for x, e, h in ((.75, 1., .60), (2.55, 1.1, .62), (4.55, 1.05, .66), (6.45, 1.2, .72), (8.1, 1.05, .70), (10.1, 1.1, .85)):        # macetones con arbusto de hoja fina
        z = -.34; M.suma(maceton(.25 * e, .42 * e), t=(x, PISO, z)); y = PISO + .38 * e; cs = []
        for k in range(13): a = r.uniform(0, 6.28); q = np.array([x + np.cos(a) * r.uniform(.12, .52), y + h * r.uniform(.3, 1.2), z + np.sin(a) * r.uniform(.05, .30) + .08]); M.tubo([(x, y - .05, z), (x + (q[0] - x) * .4, y + h * .35, z + (q[2] - z) * .4), q], [.012, .008, .003], 5, M_, col(GRIS)); cs.append(tuple(q))
        follaje(M, cs, 62, .048, hoja, .19); follaje(M, [(x, y + h * .35, z)], 90, .06, hoja, .24)
    M.suma(maceton(.18, .30), t=(9.0, PISO, -.3)); follaje(M, [(9.0, PISO + .34, -.3)], 26, .09, VERDE, .15); M.suma(maceta(.22, .32), t=(12.95, 0, -1.4))
    Y = 'Suelto'
    for a, b, d in ((4.3, 7.5, 0), (7.55, 10.75, .0), (10.8, 14.0, .0)): M.tabla(((a + b) / 2, .07, 2.35), ((b - a) / 2, .075, .075), mat=Y, color=(.50, .28, .035), b=.02)        # topes amarillos
    M.tubo([(6.85, -.1, 2.05), (7.15, 1.12, 1.95)], .055, 10, Y, (.72, .71, .66)); M.torno([(0, 0), (.065, 0), (.065, .07), (0, .07)], (7.15, 1.11, 1.95), 10, Y, (.72, .71, .66))
    v(M, (8.75, -.4, 1.95), (8.75, .95, 1.95), .11, .06, CAFE); rotulo(M, (8.68, 1.32, 2.0), .37, .405, (0, 340, 380, 760))
    v(M, (12.35, -.4, 2.0), (12.35, 1.55, 2.0), .11, .07, CAFE); rotulo(M, (12.35, 1.42, 2.06), .36, .18, (400, 340, 1000, 640))
    for s in (1, -1): P = np.array([(s * .36, -.17, 0), (s * .47, -.17, 0), (s * .41, -.085, 0), (s * .47, 0, 0), (s * .41, .085, 0), (s * .47, .17, 0), (s * .36, .17, 0)]) + [12.35, 1.42, 2.065]; M.pon('Suelto', P, np.tile([0, 0, 1.], (7, 1)), np.zeros((7, 2)), (.14, .44, .60), [[0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 5], [0, 5, 6]] if s > 0 else [[0, 2, 1], [0, 3, 2], [0, 4, 3], [0, 5, 4], [0, 6, 5]])
def recepcion():
    E = Edificio(9); tejado(E); volumen(E); bodega(E); escaleras(E); torre(E); contexto(E); return Edificio(1).suma(E, t=(CX, 0, CZ - 1.0))
Zc = CZ - 1.0; PLANTAS = {'recepcion-cabanas': [['maguey', 0, 13.9 + CX, 0, -3.6 + Zc, .8, 40], ['maguey', 1, 12.95 + CX, .30, -1.4 + Zc, .28, 100], ['arbusto', 1, 13.5 + CX, 0, -2.9 + Zc, .6, 10], ['arbusto', 2, 14.3 + CX, 0, -4.3 + Zc, .5, 200]]}
if __name__ == '__main__':
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True); M = recepcion(); k = 'recepcion-cabanas'; n = exportar(out / f'{k}.glb', M, MATS); h = max(q[0][:, 1].max() for L in M.g.values() for q in L)
    (out / 'ficha.json').write_text(json.dumps({k: dict(heightM=round(float(h), 3), personas=0, tris=n, plantas=PLANTAS[k])})); print(k, round(float(h), 2), n, 'triángulos', (out / f'{k}.glb').stat().st_size // 1024, 'K')
