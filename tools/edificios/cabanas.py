"""Cabañas sobre la cisterna: planta alta de teja con galería y dos escaleras dobles en T.
Uso: python3 tools/edificios/cabanas.py salida. Medidas deducidas de fotos, video y dron (puerta 2.1 m, auto 4.45 m).
Coordenadas de trabajo: x = 0 en el extremo izquierdo visto de frente, z = 0 en el barandal de la galería, frente +Z."""
from base import *
from spa import BLANCO, CON, VERDE, ROSA, follaje, maceta, fuente
from PIL import ImageDraw
LARGO, FONDO, PISO, ALERO, CUMBRE = 21.2, 7.5, 3.0, 5.12, 6.72          # cuerpo alto, nivel de cabañas, alero y cumbrera
MURO, VOL = -1.15, 1.0                                                   # muro de la galería; vuelo lateral sobre la planta baja
EJES, MEDIO, RAMAL, DESC = (4.5, 12.4), 1.25, 1.60, 1.62                 # ejes de escalera, medio descanso, largo de ramal, nivel de descanso
CX, CZ = -LARGO / 2, 1.8                                                 # traslado del origen al centro del edificio
TAB = tabique(nx=4, ny=9, seed=11, brillo=.92, pal=[[.66, .45, .32], [.60, .36, .27], [.68, .52, .36], [.52, .32, .26], [.62, .50, .40], [.70, .50, .36], [.46, .32, .28]])
MAD, RIP, ROJO, BLA = tablon(color=(.095, .062, .046), seed=12), ripio(), estuco((.37, .118, .112)), estuco((.88, .88, .86), seed=8)
def atlas():
    """Letreros pintados: Tirolesas, flecha y números de cabaña."""
    im = Image.new('RGB', (512, 512), (238, 234, 224)); d = ImageDraw.Draw(im); F = 'liberation/LiberationSerif-Bold'
    d.text((128, 34), 'TIROLESAS', font=fuente(F, 46), fill=(140, 40, 28), anchor='mm'); d.rectangle((14, 62, 242, 200), fill=(222, 168, 24)); d.ellipse((34, 78, 84, 128), fill=(245, 240, 225)); d.ellipse((50, 72, 98, 120), fill=(222, 168, 24)); d.polygon([(14, 200), (14, 176), (70, 160), (130, 178), (190, 156), (242, 172), (242, 200)], fill=(40, 30, 22)); d.polygon([(24, 226), (60, 210), (60, 219), (110, 219), (110, 233), (60, 233), (60, 242)], fill=(178, 40, 30))
    d.rectangle((256, 0, 512, 128), fill=(30, 26, 22)); d.polygon([(268, 64), (330, 12), (330, 38), (470, 38), (456, 64), (470, 90), (330, 90), (330, 116)], fill=(232, 190, 30)); d.polygon([(296, 64), (322, 42), (322, 52), (448, 52), (441, 64), (448, 76), (322, 76), (322, 86)], fill=(44, 36, 20))
    for k, t in enumerate(('#1', '#2', '#3', '#4')): x, y = 256 + 128 * (k % 2), 128 + 64 * (k // 2); d.rectangle((x, y, x + 128, y + 64), fill=(24, 22, 22)); d.text((x + 64, y + 32), t, font=fuente(F, 50), fill=(235, 232, 224), anchor='mm')
    return jpg(np.asarray(im) / 255., 90)
def liso(c, **k): return dict(tex=(BLANCO, None), color=c, **k)
MATS = {'Teja': dict(tex=(BLANCO, CON[1]), rug=.9, dos=True), 'Ripio rojo': dict(tex=RIP, rug=.95), 'Tabique grande': dict(tex=TAB, rug=.95), 'Aplanado rojo': dict(tex=ROJO, rug=.9), 'Aplanado blanco': dict(tex=BLA, rug=.92), 'Tablon viejo': dict(tex=MAD, rug=.85), 'Concreto': dict(tex=CON, rug=.95),
        'Marco oscuro': liso((.035, .026, .022), rug=.55), 'Ventana blanca': liso((.82, .84, .84), rug=.4), 'Vidrio ventana': dict(color=(.05, .07, .08), rug=.06, alfa=.45), 'Fondo': liso((.02, .018, .017), rug=1), 'Cortina': liso((.86, .85, .80), rug=.95, dos=True), 'Herreria': liso((.03, .028, .028), metal=.5, rug=.5), 'Lamina blanca': liso((.72, .74, .75), metal=.3, rug=.4, dos=True),
        'Letrero': dict(tex=(atlas(), None), rug=.75), 'Terracota': dict(tex=(BLANCO, CON[1]), rug=.85), 'Suelto': liso((1, 1, 1), rug=.8, dos=True), 'Tierra': dict(tex=(CON[0], CON[1]), color=(.11, .075, .05), rug=1)}
U = (1., 1., 1.); M_ = 'Tablon viejo'; GRIS, CAFE, NEGRO = (1.25, 1.12, 1.0), (1.35, .85, .66), (.62, .52, .48)
def col(c): return np.clip(np.array(c) * .70, 0, 1)
def v(M, a, b, w, d, c=GRIS, **k): M.viga(a, b, w, d, mat=M_, color=col(c) * M.r.uniform(.86, 1.06), **k)
def tejado(M):
    """Cuatro aguas con teja de barro modelada, caballetes y alero de madera."""
    e = .38; x0, x1, z0, z1 = -e, LARGO + e, -FONDO - e, e; d = (z1 - z0) / 2; zc = (z0 + z1) / 2; H = CUMBRE - ALERO; S = np.hypot(d, H); r = M.r; T = .30; A = .212; seg = np.linspace(0, np.pi, 6); caras = [((x0, z1), (1, 0), (0, -1), x1 - x0), ((x1, z0), (-1, 0), (0, 1), x1 - x0), ((x1, z1), (0, -1), (-1, 0), z1 - z0), ((x0, z0), (0, 1), (1, 0), z1 - z0)]
    for (ox, oz), u, w, L in caras:
        O = np.array([ox, ALERO, oz]); u = np.array([u[0], 0, u[1]], float); s = np.array([w[0] * d, H, w[1] * d]) / S; n = unit(np.cross(u, s)); tri = L < 2 * d + .1; P, N, C, I = [], [], [], []; nc = int(L / A); paso = L / nc
        fondo = np.array([O, O + u * L, O + u * (L - d) + s * S, O + u * d + s * S]) + n * .004; M.pon('Teja', fondo, np.tile(n, (4, 1)), np.zeros((4, 2)), (.17, .060, .036), [[0, 1, 2], [0, 2, 3]] if not tri else [[0, 1, 2]])
        for j in range(int(S / T) + 1):
            t0, t1 = j * T - .05, min(j * T + T + .05, S + .02); tm = (t0 + t1) / 2 * d / S
            for i in range(nc):
                c = (i + .5) * paso
                if c < tm + .02 or c > L - tm - .02: continue
                k = len(P) * 1; base = O + u * (c + r.normal() * .006); B, NB = [], []
                for t, R, al in ((t0, .100, .030), (t1, .083, .006)):
                    for a in seg: B.append(base + s * t + u * np.cos(a) * R + n * (np.sin(a) * R * .92 + al)); NB.append(u * np.cos(a) + n * np.sin(a))
                g = r.random(); tono = np.array([.40, .118, .062] if g < .62 else [.45, .165, .095] if g < .84 else [.30, .085, .05] if g < .97 else [.43, .25, .17]) * r.uniform(.78, 1.12); xx = base[0] + s[0] * tm; musgo = np.clip((xx - 15.4) / 1.2 + r.normal() * .35, 0, 1) * (w[1] == -1 or w[0] == -1); k_ = musgo * r.choice([.15, .55, .85, .95], p=[.22, .28, .3, .2]); tono = tono * (1 - k_) + np.array([.085, .075, .052]) * r.uniform(.6, 1.9) * k_
                P += B; N += NB; C += [tono * .92] * 6 + [tono] * 6; q = np.arange(5); I += [x for a in q for x in ((k + a, k + a + 6, k + a + 7), (k + a, k + a + 7, k + a + 1))]
                if j == 0: m = len(P); P += B[:6]; N += [-s] * 6; C += [(.05, .025, .018)] * 6; I += [(m, m + a + 1, m + a) for a in range(1, 5)]
        P, N = np.array(P), np.array(N); I = np.array(I); f = np.einsum('ij,ij->i', np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]), N[I[:, 0]]) < 0; I[f] = I[f][:, ::-1]; M.pon('Teja', P, N, P[:, [0, 2]] * 1.3, np.array(C), I)
    def caballete(a, b):
        a, b = np.array(a, float), np.array(b, float); n = int(np.linalg.norm(b - a) / .32); q = np.linspace(a, b, n + 1)
        for i in range(n): M.tubo([q[i] - (b - a) / n * .08, q[i + 1]], [.125, .108], 9, 'Teja', np.array([.38, .125, .068]) * r.uniform(.8, 1.15) * (.5 if q[i][0] > 16.5 and r.random() < .6 else 1), tapas=True)
    y = CUMBRE + .02
    for sx, x in ((1, x0), (-1, x1)): c = (x + sx * d, y, zc); caballete((x, ALERO + .02, z0), c); caballete((x, ALERO + .02, z1), c)
    caballete((x0 + d, y, zc), (x1 - d, y, zc))
    for a, b in (((x0, z1), (x1, z1)), ((x0, z0), (x1, z0)), ((x0, z0), (x0, z1)), ((x1, z0), (x1, z1))): v(M, (a[0], ALERO - .07, a[1]), (b[0], ALERO - .07, b[1]), .15 if a[1] == b[1] else .05, .05 if a[1] == b[1] else .15, CAFE)
    M.tabla(((x0 + x1) / 2, ALERO - .03, zc), ((x1 - x0) / 2 - .03, .012, d - .03), mat=M_, color=col(NEGRO), b=.002)
def ventana(M, xa, xb, ya, yb, z, n=2, marco='Marco oscuro', cortina=1, g=1, hueco=.35):
    """Corrediza de n hojas mirando a +Z·g. cortina: 1 a los lados, 2 persiana, 0 nada."""
    w = .045; cx, cy = (xa + xb) / 2, (ya + yb) / 2
    for y in (ya + w / 2, yb - w / 2): M.tabla((cx, y, z), ((xb - xa) / 2, w / 2, .035), mat=marco, color=U, b=.003)
    for x in (xa + w / 2, xb - w / 2): M.tabla((x, cy, z), (w / 2, (yb - ya) / 2, .035), mat=marco, color=U, b=.003)
    p = (xb - xa - 2 * w) / n
    for k in range(n):
        a = xa + w + p * k
        if k: M.tabla((a, cy, z), (.022, (yb - ya) / 2 - w, .022), mat=marco, color=U, b=.002)
        M.tabla((a + p / 2, cy, z - .004 * g), (p / 2, (yb - ya) / 2 - w, .002), mat='Vidrio ventana', color=U, b=.0005)
    zc = z - .10 * g
    if cortina == 1:
        for a, b in ((xa, xa + (xb - xa) * .30), (xb - (xb - xa) * .34, xb)): M.malla('Cortina', lambda u, t: np.stack([a + (b - a) * u, ya + (yb - ya) * t, zc + .016 * np.sin(u * 30)], 1), 26, 1, color=U)
    if cortina == 2:
        for k in range(int((yb - ya) / .17)): M.tabla((cx, ya + .09 + .17 * k, zc), ((xb - xa) / 2 - .05, .052, .003), mat='Cortina', color=U, b=.001)
    M.tabla((cx, cy, z - hueco * g), ((xb - xa) / 2 + .1, (yb - ya) / 2 + .1, .005), mat='Fondo', color=U)
def puerta(M, xa, xb, y, z, h=2.08):
    """Puerta de tablas en espiga con marco."""
    cx = (xa + xb) / 2; w = xb - xa
    for x in (xa + .035, xb - .035): v(M, (x, y, z + .02), (x, y + h, z + .02), .07, .10, CAFE)
    v(M, (xa, y + h, z + .02), (xb, y + h, z + .02), .08, .10, CAFE); M.tabla((cx, y + h / 2, z - .03), (w / 2 - .06, h / 2, .018), mat=M_, color=col(NEGRO), veta=1)
    for s in (1, -1):
        for k in range(9):
            yk = y + .12 + k * .215; a, b = np.array([cx + s * .015, yk, z]), np.array([cx + s * (w / 2 - .09), yk + .27, z])
            if b[1] < y + h - .04: M.viga(a, b, .135, .018, mat=M_, color=col(CAFE) * M.r.uniform(.62, .95))
    M.torno([(0, 0), (.022, 0), (.014, .02), (.028, .04), (0, .055)], (xa + .15, y + 1.0, z + .012), 10, 'Herreria', (4, 3.4, 2.2), R=rot('x', 90))
def baranda(M, pts, c=GRIS, h=.98, sep=1.5, extremos=(1, 1)):
    """Pasamanos de polines: postes y dos largueros siguiendo los puntos (nivel de piso)."""
    q = [np.array(p, float) for p in pts]
    for k, (a, b) in enumerate(zip(q[:-1], q[1:])):
        L = np.linalg.norm(b - a); n = max(1, round(L / sep))
        for y in (h, h * .54): M.tubo([a + [0, y, 0], (a + b) / 2 + [0, y + .006, 0], b + [0, y, 0]], .046 if y == h else .038, 8, M_, col(c) * M.r.uniform(.9, 1.1))
        for i in range(n + 1):
            if (i == 0 and k > 0) or (i == 0 and not extremos[0]) or (i == n and k == len(q) - 2 and not extremos[1]): continue
            p = a + (b - a) * i / n; v(M, p - [0, .16, 0], p + [0, h - .02, 0], .088, .088, c)
def tramo(M, p, d, s, run, alto, n, w, lados=(1, 1), c=GRIS):
    """Tramo recto de escalera: p = arranque al centro, d = avance, s = lado, huellas sin contrahuella."""
    p, d, s = (np.array(x, float) for x in (p, d, s)); hu, ph = run / n, alto / n
    for i in range(n):
        q = p + d * hu * (i + .5) + [0, ph * (i + 1) - .022, 0]; h = np.abs(s) * w / 2 + np.abs(d) * (hu / 2 + .015) + [0, .022, 0]; M.tabla(q, h, veta=int(np.argmax(np.abs(s))), mat=M_, color=col(c) * M.r.uniform(.8, 1.12), b=.005)
    for k, g in enumerate((1, -1)):
        a, b = p + s * g * (w / 2 + .02) + [0, .02, 0], p + s * g * (w / 2 + .02) + d * run + [0, alto - .06, 0]; x = abs(d[0]) > .5; v(M, a, b, .26 if x else .055, .055 if x else .26, c)
        if lados[k]: baranda(M, [p + s * g * (w / 2 + .05) + d * .04, p + s * g * (w / 2 + .05) + d * run + [0, alto, 0]], c, sep=1.35)
def tarima(M, x0, x1, z0, z1, y, c=GRIS):
    n = max(2, round((z1 - z0) / .145)); a = (z1 - z0) / n
    for k in range(n): M.tabla(((x0 + x1) / 2, y - .02, z0 + a * (k + .5)), ((x1 - x0) / 2, .02, a / 2 - .004), mat=M_, color=col(c) * M.r.uniform(.8, 1.12), b=.004)
    for z in (z0 + .03, z1 - .03): v(M, (x0, y - .13, z), (x1, y - .13, z), .19, .06, c)
    for x in (x0 + .03, x1 - .03): v(M, (x, y - .13, z0), (x, y - .13, z1), .06, .19, c)
def torre(M, x0, x1, z0, z1, y):
    """Apoyo de un descanso alto: cuatro postes, travesaños y crucetas."""
    X, Z = (x0 + .06, x1 - .06), (z0 + .06, z1 - .06)
    for x in X:
        for z in Z: v(M, (x, -.45, z), (x, y - .2, z), .12, .12)
    for z in Z:
        for h in (.42, y * .55): v(M, (X[0], h, z), (X[1], h, z), .12, .05)
        v(M, (X[0], .5, z + .03), (X[1], y * .55 - .05, z + .03), .10, .04); v(M, (X[1], y * .55 + .05, z + .03), (X[0], y - .28, z + .03), .10, .04)
    for x in X: v(M, (x, .42, Z[0]), (x, .42, Z[1]), .05, .12); v(M, (x, .5, Z[0]), (x, y - .4, Z[1]), .04, .09)
def escaleras(M):
    a, b = .10, 1.25; e1, e2 = EJES; altos = [(e1 - MEDIO - RAMAL - 1.5, e1 - MEDIO - RAMAL), (e1 + MEDIO + RAMAL, e2 - MEDIO - RAMAL), (e2 + MEDIO + RAMAL, e2 + MEDIO + RAMAL + 1.35)]; zc = (a + b) / 2
    for i, (x0, x1) in enumerate(altos):
        tarima(M, x0, x1, a, b, PISO); torre(M, x0, x1, a, b, PISO); baranda(M, {0: [(x0 + .05, PISO, a), (x0 + .05, PISO, b - .05), (x1, PISO, b - .05)], 1: [(x0, PISO, b - .05), (x1, PISO, b - .05)], 2: [(x0, PISO, b - .05), (x1 - .05, PISO, b - .05), (x1 - .05, PISO, a)]}[i])
    for e in EJES:
        tarima(M, e - MEDIO, e + MEDIO, a, b, DESC); n = 8
        for s in (1, -1): tramo(M, (e + s * MEDIO, DESC, zc), (s, 0, 0), (0, 0, 1), RAMAL, PISO - DESC, n, b - a - .14, (1, 1))
        for x in (e - MEDIO + .06, e, e + MEDIO - .06):
            for z in (a + .06, b - .06): v(M, (x, -.45, z), (x, DESC - .2, z), .11, .11)
        baranda(M, [(e - MEDIO, DESC, a + .03), (e + MEDIO, DESC, a + .03)]); w = MEDIO - .10
        for s in (1, -1): tramo(M, (e + s * (MEDIO / 2 + .01), 0, 4.25), (0, 0, -1), (1, 0, 0), 3.0, DESC, 10, w, (s > 0, True) if s > 0 else (False, True))
        for s in (1, -1): reja(M, e + s * (MEDIO / 2 + .01), w - .06, 4.30)
        for x in (e - MEDIO + .0, e, e + MEDIO): v(M, (x, -.4, 4.30), (x, 1.12, 4.30), .12, .12, CAFE)
def reja(M, x, w, z):
    """Puertita de herrería con volutas al pie de la escalera."""
    H = 'Herreria'
    for y in (.10, .78, .92): M.tubo([(x - w / 2, y, z), (x + w / 2, y, z)], .012, 6, H, U)
    for k in np.linspace(-w / 2, w / 2, 9): M.tubo([(x + k, .10, z), (x + k, .92, z)], .014 if abs(abs(k) - w / 2) < .01 else .0075, 6, H, U)
    for s in (1, -1):
        for c, r in ((.14, .09), (.34, .065)): t = np.linspace(0, 8.5, 26); q = r * (1 - .7 * t / 8.5); M.tubo([(x + s * (c + a * np.cos(b)), 1.0 + a * np.sin(b), z) for a, b in zip(q, t)], .008, 5, H, U)
def volumen(M):
    """Muros de las dos plantas, pilares y galería."""
    g = .18; techo = ALERO - .06; alt = lambda x: techo; R, B = 'Ripio rojo', 'Aplanado blanco'; y0, y1 = PISO + .88, PISO + 1.84
    vanos = {'p': [(.45, 1.38), (6.62, 7.48), (8.32, 9.22), (14.66, 15.52), (15.95, 16.85)], 'v': [(1.62, 2.62), (2.70, 3.68), (4.34, 5.36), (5.44, 6.44), (9.40, 10.36), (10.44, 11.34), (12.14, 13.16), (13.24, 14.26), (17.75, 19.0), (19.25, 20.5)]}
    M.muro(R, MURO, 1, 0, LARGO, alt, [(*p, PISO, PISO + 2.1) for p in vanos['p']] + [(*q, y0, y1) for q in vanos['v']], fondo=.14, base=PISO)
    for p in vanos['p']: puerta(M, *p, PISO, MURO - .03)
    for k, q in enumerate(vanos['v']):
        ventana(M, *q, y0, y1, MURO - .03, 2, cortina=2 if k < 2 else 1)
        for x in q: v(M, (x, y0 - .03, MURO + .01), (x, y1 + .03, MURO + .01), .07, .07, CAFE)
        for y in (y0 - .02, y1 + .02): v(M, (q[0] - .04, y, MURO + .01), (q[1] + .04, y, MURO + .01), .07, .07, CAFE)
    for p in vanos['p']:                                                             # entrepaños de tabla junto a las puertas
        for x in (p[0] - .07, p[1] + .07): v(M, (x, PISO, MURO + .015), (x, techo, MURO + .015), .13, .03, NEGRO)
    def pilar(x0, x1, z0=MURO, z1=.02):                                              # machones de piedra de la galería
        for n, z in ((1, z1),): M.muro(R, z, n, x0, x1, alt, base=PISO - .02)
        for x, s in ((x0, -1), (x1, 1)): K = Edificio(1); K.muro(R, 0, 1, 0, z1 - z0, alt, base=PISO - .02); M.suma(K, rot('y', 90 * s), (x, 0, z1 if s > 0 else z0))
    for x in (3.9, 7.72, 11.62): pilar(x - .20, x + .20)
    pilar(LARGO - .34, LARGO)
    v(M, (15.72, PISO, -.02), (15.72, techo, -.02), .14, .14, CAFE); v(M, (.07, PISO, -.02), (.07, techo, -.02), .14, .14, CAFE)
    # piso de la galería: canto de piedra y viga corrida
    M.tabla((LARGO / 2, PISO - .06, MURO / 2 + .02), (LARGO / 2, .06, -MURO / 2 + .06), mat='Concreto', color=(.62, .50, .44), b=.01)
    M.muro(R, .09, 1, 0, LARGO, lambda x: PISO + .03, base=PISO - .13); M.tabla((LARGO / 2, PISO + .025, .055), (LARGO / 2, .008, .035), mat='Suelto', color=(.15, .055, .035), b=.002)
    v(M, (0, PISO - .26, .03), (LARGO, PISO - .26, .03), .26, .10, NEGRO)
    for x in np.arange(.3, LARGO, .62): v(M, (x, PISO - .22, MURO - .5), (x, PISO - .22, 0), .06, .16, NEGRO)
    ab = [(0.14, EJES[0] - MEDIO - RAMAL - 1.5), (EJES[0] - MEDIO - RAMAL, EJES[0] + MEDIO + RAMAL), (EJES[1] - MEDIO - RAMAL, EJES[1] + MEDIO + RAMAL), (EJES[1] + MEDIO + RAMAL + 1.35, LARGO - .08)]
    for a, b in ab:
        if b - a > .3: baranda(M, [(a, PISO, -.02), (b, PISO, -.02)], CAFE, sep=1.55)
    # laterales y fondo de la planta alta
    zf = -FONDO; L = FONDO + MURO; K = Edificio(2); va = [(2.05, 3.35, PISO + .80, PISO + 1.78), (3.55, 4.85, PISO + .80, PISO + 1.78)]; K.muro('Aplanado rojo', 0, 1, 0, L, alt, va, fondo=.12, base=PISO - .32)
    for q in va: ventana(K, *q, -.05, 2, cortina=2)
    for x in (1.95, 3.45, 4.95): v(K, (x, PISO - .28, .02), (x, techo, .02), .15, .07, CAFE)
    for y in (PISO + .74, PISO + 1.84): v(K, (1.95, y, .02), (4.95, y, .02), .10, .07, CAFE)
    toldo(K, 1.35, 5.25, PISO + 1.98, .95); M.suma(K, rot('y', -90), (0, 0, zf))
    K = Edificio(3); K.muro('Aplanado rojo', 0, 1, 0, L, alt, base=PISO - .32); M.suma(K, rot('y', 90), (LARGO, 0, MURO))
    K = Edificio(4); va = [(1.0, 2.1, PISO + .95, PISO + 1.72), (2.9, 3.8, PISO + .95, PISO + 1.72), (6.3, 7.0, PISO + 1.2, PISO + 1.75), (8.6, 9.9, PISO + .95, PISO + 1.72), (11.8, 13.1, PISO + .95, PISO + 1.72), (15.6, 16.9, PISO + .95, PISO + 1.72), (18.4, 19.5, PISO + .95, PISO + 1.72)]
    va = [(LARGO - q[1], LARGO - q[0], q[2], q[3]) for q in va][::-1]; K.muro(B, 0, 1, 0, LARGO, alt, va, fondo=.12, base=PISO - .32)
    for q in va: ventana(K, *q, -.05, 2, cortina=1)
    toldo(K, LARGO - 4.1, LARGO - .8, PISO + 1.92, .85); toldo(K, LARGO - 13.6, LARGO - 7.1, PISO + 1.92, .85)
    x = LARGO - 5.3; M_l = 'Suelto'                                                  # clóset exterior de lámina en el fondo
    for a, b, R_, t in ((0, 1.7, rot('y', 0), (x - .85, 0, 1.75)), (0, 1.75, rot('y', 90), (x + .85, 0, 1.75)), (0, 1.75, rot('y', -90), (x - .85, 0, 0))): Q = Edificio(5); Q.malla('Suelto', lambda u, t_: np.stack([a + (b - a) * u, PISO - .35 + 2.15 * t_, .018 * np.sin(u * (b - a) * 62)], 1), 84, 1, color=(.19, .155, .125)); K.suma(Q, R_, t)
    K.malla('Lamina blanca', lambda u, t_: np.stack([x - 1.0 + 2.0 * u, PISO + 1.92 - .14 * t_ + .014 * np.sin(u * 120), 1.95 * t_], 1), 96, 1, color=U, inv=True)
    for s in (-.78, .78): v(K, (x + s, -.3, 1.66), (x + s, PISO - .3, 1.66), .11, .11)
    M.suma(K, rot('y', 180), (LARGO, 0, zf))
    M.tabla((LARGO / 2, PISO - .30, (MURO - FONDO) / 2), (LARGO / 2 - .02, .02, (FONDO + MURO) / 2 - .02), mat=M_, color=col(NEGRO), b=.002)
    # planta baja: cisterna roja y cuarto de tabique
    X = 16.35; zc = -1.0; h = lambda x: PISO - .30; C = 'Aplanado rojo'; M.muro(C, zc, 1, VOL, X, h, base=-.6)
    K = Edificio(6); K.muro(C, 0, 1, 0, FONDO + zc - .15, h, base=-.6); M.suma(K, rot('y', -90), (VOL, 0, -FONDO + .15)); K = Edificio(7); K.muro(C, 0, 1, 0, LARGO - VOL - .1, h, base=-.6); M.suma(K, rot('y', 180), (LARGO - .1, 0, -FONDO + .15))
    for k in np.arange(0, FONDO + zc, .2): M.torno([(.0, 0), (.095, 0), (.08, .32), (0, .32)], (.16, PISO - .50, -FONDO + .12 + k), 8, 'Teja', (.07, .022, .018), R=rot('z', -62))        # fleco de teja bajo el volado
    for x in (1.35, 2.35): M.tabla((x, 1.0, zc + .05), (.09, 1.5, .05), mat=C, color=(1.1, 1.1, 1.1), veta=1)
    M.tabla((1.95, 1.25, zc + .12), (.24, .36, .09), mat='Suelto', color=(.16, .17, .175), b=.01)                    # tablero eléctrico
    for k in (-.1, 0, .1): M.tubo([(1.95 + k, 1.6, zc + .1), (1.95 + k, PISO - .35, zc + .1)], .014, 6, 'Suelto', (.10, .09, .09))
    T = 'Tabique grande'; z = -.12; va = [(18.15, 19.35, 1.90, 2.28), (18.20, 19.0, .35, 1.75), (19.85, 20.85, 0, 2.18)]; M.muro(T, z, 1, X, LARGO - .1, lambda x: PISO - .39, va, fondo=.22, base=-.6)
    for a, b, y, p in ((0, FONDO + z - .15, rot('y', 90), (LARGO - .1, 0, z)), (0, 1.0, rot('y', -90), (X, 0, zc - .1))): K = Edificio(8); K.muro(T, 0, 1, a, b, lambda x: PISO - .39, base=-.6); M.suma(K, y, p)
    for a, b in ((X, X + .35), (19.42, 19.80), (20.92, LARGO - .06)): M.muro(T, z + .09, 1, a, b, lambda x: PISO - .39, base=-.6, color=lambda x, y: .95); [M.suma((lambda K: (K.muro(T, 0, 1, 0, .09, lambda x: PISO - .39, base=-.6), K)[1])(Edificio(9)), rot('y', 90 * s), (x, 0, z + .09 if s > 0 else z)) for x, s in ((a, -1), (b, 1))]
    ventana(M, *va[0], z - .06, 2, 'Ventana blanca', 0); ventana(M, *va[1], z - .1, 1, 'Marco oscuro', 0); a, b = va[2][:2]
    M.tabla(((a + b) / 2, 1.09, z - .10), (.5, 1.09, .01), mat='Herreria', color=(1.6, 1.3, 1.2)); [M.tubo([(x, .03, z - .07), (x, 2.15, z - .07)], .010, 5, 'Herreria', U) for x in np.linspace(a + .04, b - .04, 11)]; [M.tubo([(a, y, z - .07), (b, y, z - .07)], .016, 6, 'Herreria', U) for y in (.03, 1.0, 2.15)]
    M.losa('Concreto', [(X - .1, -.1), (X - .1, .55), (LARGO + .1, .55), (LARGO + .1, -.1)], -.5, .07, 2., (.78, .62, .54))
def toldo(K, a, b, y, vuelo): 
    """Toldo de lámina acanalada sobre ménsulas, en el plano local z = 0."""
    n = int((b - a) / .012); K.malla('Lamina blanca', lambda u, t: np.stack([a + (b - a) * u, y - .34 * t + .012 * np.sin(u * (b - a) * 62), .03 + vuelo * t], 1), min(n, 260), 1, color=U, inv=True)
    for x in np.linspace(a + .08, b - .08, 4): K.tubo([(x, y - .02, .03), (x, y - .36, vuelo)], .013, 5, 'Herreria', U); K.tubo([(x, y - .62, .02), (x, y - .30, vuelo * .8)], .011, 5, 'Herreria', U)
def jardinera(M, pts, y=.48, seed=1, corona=True):
    """Arriate con muro de tabique grande siguiendo el contorno cerrado pts (x, z), antihorario."""
    from scipy.interpolate import interp1d
    q = np.array([*pts, pts[0]], float); l = 0; M.losa('Tierra', pts, -.3, y - .08, 1.2, U)
    for a, b in zip(q[:-1], q[1:]):
        L = np.linalg.norm(b - a); u = (b - a) / L; n = np.array([-u[1], u[0]]); c = q[:-1].mean(0); n = n if n @ ((a + b) / 2 - c) > 0 else -n; K = Edificio(3); s = np.degrees(np.arctan2(n[0], n[1])); K.muro('Tabique grande', .12, 1, -.06, L + .06, lambda x: y, base=-.55); R = rot('y', s); o = a if R @ [1, 0, 0] @ np.array([u[0], 0, u[1]]) > 0 else b; M.suma(K, R, (o[0], 0, o[1]))
        K = Edificio(3); K.muro('Tabique grande', .10, -1, -.06, L + .06, lambda x: y, base=y - .2); M.suma(K, R, (o[0] - n[0] * .2, 0, o[1] - n[1] * .2))
        k = max(1, round(L / .30)); [M.tabla((*(lambda p: (p[0], y + .02, p[1]))(a + u * L * (i + .5) / k + n * .0),), (L / k / 2 - .006, .028, .145), rot('y', s), 0, 'Suelto', color=np.array([(.40, .25, .15), (.34, .17, .11), (.46, .33, .21)][M.r.integers(3)]) * M.r.uniform(.85, 1.1), b=.008) for i in range(k)]
def letra(M, c, w, h, uv, R=np.eye(3), g=.012):
    a0, b0, a1, b1 = np.array(uv) / 512; P = np.array([(-w, -h, g), (w, -h, g), (w, h, g), (-w, h, g)]); M.pon('Letrero', P @ R.T + np.array(c, float), np.tile(R @ [0, 0, 1], (4, 1)), [(a0, b1), (a1, b1), (a1, b0), (a0, b0)], 1., [[0, 1, 2], [0, 2, 3]]); M.tabla(c, (w, h, g * .8), R, 0, M_, color=col(CAFE), b=.002)
def contexto(M):
    a = 1.55; t = np.linspace(0, np.pi / 2, 7); izq = [(2.95, a), (2.95, 4.05)] + [(.1 + 2.5 * np.cos(q + np.pi / 2) * .0 + 2.4 - 2.9 * np.sin(q), 4.05 - 2.4 * (1 - np.cos(q)) ) for q in t[1:]] + [(-.45, a)]; der = [(14.0, a), (17.0, a), (16.9, 2.3), (16.4, 3.1), (15.5, 3.7), (14.6, 4.0), (14.0, 4.05)][::-1]
    jardinera(M, izq, seed=1); jardinera(M, [(6.1, a), (6.1, 4.0), (10.8, 4.0), (10.8, a)]); jardinera(M, der)
    M.losa('Concreto', [(11.0, 4.4), (11.0, 5.9), (13.9, 5.9), (13.9, 4.4)], -.3, .05, 2., .85)
    r = M.r
    for x, z, R, f in ((.9, 2.3, .42, None), (1.7, 2.9, .45, ((.72, .30, .02), .12)), (2.3, 2.1, .40, None), (.3, 1.9, .3, ROSA), (6.8, 3.2, .34, None), (7.6, 2.3, .30, None), (8.5, 3.4, .28, ((.45, .40, .55), .2)), (9.6, 2.2, .30, None), (10.3, 3.3, .36, None), (14.6, 2.4, .34, None), (15.5, 2.9, .30, None), (16.3, 2.2, .38, None)): follaje(M, [(x, .42, z)], 190, .065, VERDE, R, flor=f, aplasta=.7)
    for x, z, h in ((.75, 3.1, 1.5), (9.3, 3.1, 1.6), (15.3, 2.4, 1.5)):                # arbolitos jóvenes de hoja amarilla
        M.tubo([(x, .4, z), (x + .03, .4 + h * .5, z), (x - .02, .4 + h, z)], [.016, .013, .006], 6, M_, col(GRIS)); follaje(M, [(x + .04 * np.sin(k * 3), .4 + h * (.35 + .11 * k), z + .05 * np.cos(k * 2)) for k in range(7)], 16, .085, [(.52, .42, .04), (.42, .40, .05), (.30, .33, .05)], .17)
    for x, z in ((3.15, -.28), (6.3, -.30), (11.1, -.3), (12.6, -.3), (20.3, -.35)): M.suma(maceta(.19, .34), t=(x, PISO, z))
    for x, z in ((6.3, -.30), (12.6, -.3)): follaje(M, [(x, PISO + .42, z)], 90, .06, VERDE, .2)
    v(M, (6.0, -.5, 4.5), (6.0, 5.3, 4.5), .15, .15); M.tubo([(6.0, 5.1, 4.5), (5.75, 5.2, 4.62), (5.6, 5.1, 4.7)], .018, 6, 'Herreria', (4, 4, 4)); M.torno([(0, .0), (.09, .01), (.10, .05), (.06, .14), (0, .16)], (5.6, 4.97, 4.7), 14, 'Ventana blanca', U)   # poste con luminaria
    for x, n in ((3.0, (0,)), (10.85, (1,)), (14.05, (2, 3))):
        v(M, (x, -.5, 4.62), (x, 1.62, 4.62), .12, .12, CAFE)
        for j, k in enumerate(n): letra(M, (x, 1.50 - .20 * j, 4.70), .105, .085, (256 + 128 * (k % 2), 128 + 64 * (k // 2), 384 + 128 * (k % 2), 192 + 64 * (k // 2)))
    x = EJES[0] - MEDIO - RAMAL - 1.5; letra(M, (x + .28, 2.02, 1.34), .40, .40, (0, 0, 256, 256)); letra(M, (x + .45, 1.28, 1.34), .42, .20, (256, 0, 512, 128))
    # tanque de gas, hidroneumático y tubería junto a la cisterna
    zt = -FONDO + 2.0; q = np.linspace(0, np.pi, 9); L = 1.0; per = [(0, -L - .18)] + [(.37 * np.sin(s), -L - .18 * np.cos(s)) for s in q[1:5]] + [(.37 * np.sin(s), L - .18 * np.cos(s)) for s in q[4:-1]] + [(0, L + .18)]; M.torno(per, (.10, .78, zt), 22, 'Suelto', (.80, .81, .80), R=rot('x', 90), ang=45)
    for z in (zt - .6, zt + .6): M.tabla((.10, .22, z), (.24, .24, .05), mat='Suelto', color=(.55, .10, .09)); 
    M.torno([(.05, 0), (.06, .12), (.20, .16), (.24, .26), (.24, .86), (.19, .98), (.06, 1.05), (0, 1.06)], (.45, .05, -3.0), 20, 'Suelto', (.72, .13, .015), ang=50)
    for p in ([(.45, .1, -3.0), (.45, .1, -2.3), (.45, 1.6, -2.3), (.45, 1.6, -2.75), (.45, 1.12, -2.75)], [(.9, .35, -FONDO + .6), (.9, .35, -2.3)]):
        for s0, s1 in zip(p[:-1], p[1:]): M.tubo([s0, s1], .02, 7, 'Suelto', (.78, .78, .75))
def cabanas():
    E = Edificio(7); tejado(E); volumen(E); escaleras(E); contexto(E); return Edificio(1).suma(E, t=(CX, 0, CZ))
PLANTAS = {'cabanas-cisterna': [['arbusto', 1, .6 + CX, .40, 2.6 + CZ, .55, 30], ['arbusto', 2, 1.9 + CX, .40, 2.3 + CZ, .5, 160], ['lavanda', 0, 8.9 + CX, .40, 2.9 + CZ, .8, 0], ['salvia-blanca', 1, 7.3 + CX, .40, 3.3 + CZ, .55, 70], ['agave-atenuado', 1, 10.0 + CX, .40, 2.9 + CZ, .5, 20], ['arbusto', 0, 16.0 + CX, .40, 2.5 + CZ, .45, 220]]}
if __name__ == '__main__':
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True); M = cabanas(); k = 'cabanas-cisterna'; n = exportar(out / f'{k}.glb', M, MATS); h = max(q[0][:, 1].max() for L in M.g.values() for q in L)
    (out / 'ficha.json').write_text(json.dumps({k: dict(heightM=round(float(h), 3), personas=0, tris=n, plantas=PLANTAS[k])})); print(k, round(float(h), 2), n, 'triángulos', (out / f'{k}.glb').stat().st_size // 1024, 'K')
    for m, L in sorted(M.g.items(), key=lambda t: -sum(len(q[4]) for q in t[1]))[:6]: print('  ', m, sum(len(q[4]) for q in L))
