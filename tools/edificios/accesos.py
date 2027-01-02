"""Acceso principal de piedra, puerta del jardín de lavandas y puesto de plantas.
Uso: python3 tools/edificios/accesos.py salida [modelo…]. Medidas deducidas de fotos.
Acceso: +Z hacia el camino; cuatro machones, losa de piedra y cúpula de cuatro paños."""

from puestos import *
import arco as mod_arco
mod_arco.ROCAS[:] = [tuple(np.array(srgb(*c)) * 1.38) for c in ((.62, .47, .41), (.66, .54, .47), (.54, .41, .37), (.70, .60, .50), (.50, .50, .46), (.58, .55, .49), (.62, .45, .38), (.44, .36, .34), (.70, .57, .44), (.58, .46, .44), (.64, .49, .43))]
HX, HZ, PX, PZ, CL, LO = 4.0, 2.65, 1.45, 1.65, 4.40, 1.0                  # medio ancho y fondo, machón, claro libre, canto de la losa
VX, VZ, DX, DZ, DH = 4.22, 2.98, 3.98, 2.68, 2.80                          # losa volada y arranque y flecha de la cúpula
def atlas():
    S = 1024; im = Image.new('RGB', (S, S), (46, 36, 34)); d = ImageDraw.Draw(im); r = np.random.default_rng(6); B = (238, 236, 226); SI, SB = 'liberation/LiberationSerif-Italic', 'liberation/LiberationSansNarrow-BoldItalic'
    for _ in range(420): x, y, l = r.integers(0, S), r.integers(0, 700), r.integers(60, 420); q = int(r.integers(-10, 16)); d.line([(x, y), (x + l, y + int(r.integers(-2, 3)))], fill=(46 + q, 36 + q, 34 + q), width=int(r.integers(1, 4)))
    d.text((512, 52), '”', font=fuente('liberation/LiberationSerif-Bold', 120), fill=B, anchor='mt'); d.text((512, 190), 'El eco de lo que hacemos ahora,', font=fuente(SI, 68), fill=B, anchor='mm'); d.text((512, 330), 'resuena en la eternidad.', font=fuente(SI, 72), fill=B, anchor='mm'); d.text((760, 430), '"Marco Aurelio"', font=fuente('liberation/LiberationSans-Regular', 36), fill=B, anchor='mm')
    d.rectangle((0, 512, 620, 700), fill=(32, 32, 34)); d.text((310, 606), 'PLANTAS', font=fuente(SB, 150), fill=B, anchor='mm')
    d.rectangle((0, 720, 640, S), fill=(228, 226, 212)); G = (34, 118, 74); [d.text((320 + 26 * (k == 1), 776 + 92 * k), t, font=fuente(LB, 74), fill=G, anchor='mm') for k, t in enumerate(('ZONA', 'DE', 'ABEJAS'))]
    for x, y, e in ((140, 860, 1.), (540, 886, .6)):
        d.ellipse((x - 46 * e, y - 54 * e, x - 4 * e, y - 12 * e), fill=(250, 250, 250), outline=(60, 60, 60), width=3); d.ellipse((x - 10 * e, y - 58 * e, x + 34 * e, y - 12 * e), fill=(250, 250, 250), outline=(60, 60, 60), width=3); d.ellipse((x - 58 * e, y - 26 * e, x + 54 * e, y + 28 * e), fill=(226, 172, 30), outline=(40, 34, 26), width=3); [d.line([(x + a * e, y - 24 * e), (x + a * e, y + 26 * e)], fill=(40, 34, 26), width=int(11 * e)) for a in (-26, 0, 26)]
    return jpg(np.asarray(im) / 255., 92)
MATS = MATS | {k: q for k, q in mod_arco.MATS.items() if k in ('Roca arco', 'Bloque arco', 'Mezcla', 'Terracota')} | {'Rotulos puestos': dict(tex=(atlas(), None), rug=.7), 'Puerta vieja': dict(tex=tablon(color=(.135, .095, .074), seed=91, contraste=.42), rug=.92), 'Durmiente': dict(tex=tablon(color=(.060, .042, .032), seed=93, contraste=1.1), rug=.95), 'Cedro': dict(tex=tablon(color=(.30, .135, .065), seed=95, contraste=.40), rug=.75), 'Terracota': dict(tex=(BLANCO, None), rug=.85)}
MZ = srgb(.56, .45, .385)
# ---------- mampostería ----------
class Tabiques:
    """Tabiques y lajas delgadas: cajas de cinco caras, baratas."""
    def __init__(s, seed): s.r = np.random.default_rng(seed); s.L = []
    def pon(s, c, R, h, color):
        r = s.r; v_ = np.array([(a, b, e) for a in (-1, 1) for b in (-1, 1) for e in (-1, 1)], float); v_ = v_ * (1 + r.normal(size=(8, 3)) * [.03, .07, .05]) * h
        for idx, n in (((1, 5, 7, 3), (0, 0, 1)), ((4, 6, 7, 5), (1, 0, 0)), ((0, 1, 3, 2), (-1, 0, 0)), ((2, 3, 7, 6), (0, 1, 0)), ((0, 4, 5, 1), (0, -1, 0))):
            P = v_[list(idx)]; uv = P[:, [k for k in range(3) if n[k] == 0][:2]] / .42 + r.uniform(0, 1, 2); s.L.append((P @ R.T + c, np.tile(R @ np.array(n, float), (4, 1)), uv, np.tile(np.array(color) * (1 if n[2] else .72 if n[1] >= 0 else .5), (4, 1))))
    def cierra(s, M):
        n = len(s.L); P, N, W, K = (np.concatenate([q[i] for q in s.L]) for i in range(4)); I = np.arange(n)[:, None, None] * 4 + np.array([[0, 1, 2], [0, 2, 3]]); M.pon('Roca arco', P, N, W, K, I.reshape(-1, 3))
COCIDO = [srgb(.57, .40, .34), srgb(.50, .34, .30), srgb(.62, .46, .38), srgb(.42, .31, .29), srgb(.66, .51, .39)]
def hilera(S, T, a, b, y, h, base, ladr=.13, sol=.03):
    """Hilada mixta: piedra bola, paños de tabique acostado y sardineles."""
    r = S.r; s = a + r.uniform(-.02, .02); gir = lambda: rot('z', r.normal() * 4) @ rot('x', r.normal() * 6) @ rot('y', r.normal() * 6)
    while s < b - .03:
        q = r.random(); tb = lambda: np.array(COCIDO[r.integers(5)]) * r.uniform(.85, 1.5)
        if q < ladr:
            l = min(r.uniform(.20, .46), b - s); n = max(2, int(round(h / .078)))
            for k in range(n):
                m = 1 if l < .26 else 2 if r.random() < .6 else 1; cor = [0, 1] if m == 1 else [0, r.uniform(.35, .65), 1]
                for c0, c1 in zip(cor[:-1], cor[1:]): p, R = base(s + l * (c0 + c1) / 2, y + h * (k + .5) / n); sal = r.uniform(.03, .085); T.pon(p + R[:, 2] * sal * .35, R @ gir(), (l * (c1 - c0) / 2 * .96, h / n / 2 * .84, sal), tb())
        elif q < ladr + sol:
            m = int(r.integers(3, 7)); l = min(m * .062, b - s)
            for k in range(m): p, R = base(s + l * (k + .5) / m, y + h / 2); sal = r.uniform(.04, .08); T.pon(p + R[:, 2] * sal * .35, R @ gir(), (l / m / 2 * .82, h / 2 * .94, sal), tb())
        else:
            l = min(max(.10, h * r.uniform(.8, 1.8)), b - s); cor = [0, r.uniform(.35, .65), 1] if h > .20 and r.random() < .38 else [0, 1]
            for c0, c1 in zip(cor[:-1], cor[1:]): hh = h * (c1 - c0); p, R = base(s + l / 2, y + h * c0 + hh / 2); sal = r.uniform(.06, .15); S.pon(p + R[:, 2] * sal * .15, R @ gir(), (l / 2 * .99, hh / 2 * .99, sal), 'amarillo' if r.random() < .05 else 'roca', r.uniform(.24, .58))
        s += l
def filas(r, y0, y1, a=.12, b=.27):
    y = y0
    while y < y1 - .03: h = min(r.uniform(a, b), y1 - y); h = y1 - y if y1 - y - h < .07 else h; yield y, h; y += h
def acceso():
    """Cuatro machones, losa volada y cúpula de cuatro paños, toda de piedra y tabique."""
    M = Edificio(41); S, T = Piedras(43), Tabiques(44); r = S.r; RY = [rot('y', g) for g in (0, 90, 180, 270)]
    for sx in (1, -1):
        for sz in (1, -1):
            cx, cz = sx * (HX - PX / 2), sz * (HZ - PZ / 2); M.tabla((cx, CL / 2 - .45, cz), (PX / 2 - .03, CL / 2 + .45, PZ / 2 - .03), mat='Mezcla', color=MZ, b=.002)
            for i, R in enumerate(RY):
                m, f = (PX / 2, PZ / 2) if i % 2 == 0 else (PZ / 2, PX / 2); fa = r.uniform(0, 6)
                def base(s, t, R=R, f=f, fa=fa, cx=cx, cz=cz): e = .10 * max(0, 1 - t / 1.1) ** 2 + .035 * np.sin(t * 2.1 + fa); return R @ np.array([s, 0, f + e]) + [cx, t, cz], R @ rot('x', r.normal() * 2)
                for y, h in filas(r, -.9, CL + .05, .15, .38): hilera(S, T, -m - .04, m + .04, y, h, base)
    M.tabla((0, CL + LO / 2, 0), (VX - .05, LO / 2 - .02, VZ - .05), mat='Mezcla', color=MZ, b=.002)                            # losa: cantos, lecho bajo y repisa
    for i, R in enumerate(RY):
        m, f = (VX, VZ) if i % 2 == 0 else (VZ, VX)
        def base(s, t, R=R, f=f): return R @ np.array([s, 0, f - .07 * np.clip((CL + .35 - t) / .35, 0, 1)]) + [0, t, 0], R
        for y, h in filas(r, CL - .04, CL + LO, .12, .26): hilera(S, T, -m - .03, m + .03, y, h, base, .30, .12)
        hilera(S, T, -m + .05, m - .05, -.17, .30, lambda s, t, R=R, f=f: (R @ np.array([s, 0, f - .15 - t]) + [0, CL + LO - .03, 0], R @ rot('x', -90)), .15, 0)
    dentro = lambda x, z: abs(x) > HX - PX - .05 and abs(z) > HZ - PZ - .05
    z = -VZ + .12
    while z < VZ - .1:
        h = r.uniform(.22, .42); x = -VX + .12
        while x < VX - .12:
            l = min(r.uniform(.28, .70), VX - .06 - x); c = (x + l / 2, z + h / 2); x += l
            if not (dentro(*c) and abs(c[0]) < HX - .1 and abs(c[1]) < HZ - .1): S.pon([c[0], CL + .03, c[1]], rot('x', 90) @ rot('z', r.normal() * 8), (l / 2 * .97, h / 2 * .97, r.uniform(.05, .15)), 'roca', r.uniform(.15, .4))
        z += h
    th = np.linspace(0, np.pi / 2, 400); k = np.cos(th) ** .92; Y = CL + LO - .03 + DH * np.sin(th)                                       # cúpula
    for i, R in enumerate(RY):
        a, b = (DX, DZ) if i % 2 == 0 else (DZ, DX); L = np.concatenate([[0], np.cumsum(np.hypot(np.diff(Y), b * np.diff(k)))])
        M.malla('Mezcla', lambda u, t, R=R, a=a, b=b: np.stack([(u * 2 - 1) * (a * np.cos(t * np.pi / 2) ** .92 - .02), CL + LO - .06 + DH * np.sin(t * np.pi / 2), b * np.cos(t * np.pi / 2) ** .92 - .05], 1) @ R.T, 10, 16, color=MZ, inv=False)
        for y, h in filas(r, 0, L[-1] - .10, .16, .36):
            t = y + h / 2; kk, yy = np.interp(t, L, k), np.interp(t, L, Y); k2, y2 = np.interp(t + .02, L, k), np.interp(t + .02, L, Y); tg = unit(np.array([0, y2 - yy, b * (k2 - kk)])); Q = np.stack([np.array([1., 0, 0]), tg, np.cross([1., 0, 0], tg)], 1); m = a * kk
            hilera(S, T, -m - .03, m + .03, 0, h, lambda s, q, Q=Q, kk=kk, yy=yy, R=R, h=h, b=b: (R @ (np.array([s, yy, b * kk]) + Q[:, 1] * (q - h / 2)), R @ Q), .15, .04)
        for t in np.arange(.15, L[-1] - .1, .24): kk, yy = np.interp(t, L, k), np.interp(t, L, Y); S.pon(R @ np.array([a * kk, yy, b * kk]), R @ rot('y', 45) @ rot('x', -np.degrees(np.interp(yy, Y, th)) * .8), (.13, .13, .11), 'roca', r.uniform(.25, .45))          # aristas
    for _ in range(9): S.pon([r.normal() * .22, Y[-1] - .02, r.normal() * .16], rot('x', -90) @ rot('z', r.uniform(0, 180)), (.15, .11, .09), 'roca', .35)
    S.cierra(M); T.cierra(M); y = CL + LO + .03; OC = srgb(.78, .47, .17)                                                                   # macetas ocre amarradas
    for x, z in ((1.55, VZ - .10), (-1.55, VZ - .10), (1.55, .10 - VZ), (-1.55, .10 - VZ), (VX - .08, 0), (.08 - VX, 0)):
        M.torno([(0, 0), (.145, 0), (.195, .30), (.215, .30), (.222, .38), (.19, .38), (.18, .33)], (x, y, z), 24, 'Terracota', np.array(OC) * M.r.uniform(.9, 1.1), ang=40); M.torno([(.185, .33), (0, .34)], (x, y, z), 18, 'Mezcla', MEZ)
        n = np.array([np.sign(x) if abs(z) < .1 else 0, 0, np.sign(z) if abs(z) > .1 else 0]); s = np.array([n[2], 0, -n[0]]); c = np.array([x, y + .22, z]); M.tubo([tuple(c - s * .55 - n * .30 + [0, .12, 0]), tuple(c - s * .18 + n * .10), tuple(c + n * .20), tuple(c + s * .18 + n * .10), tuple(c + s * .55 - n * .30 + [0, .12, 0])], .006, 5, 'Herreria', NE_)
    V_ = (.006, .075, .05)                                                                                                                   # rejas verdes abiertas y laterales
    def reja_(p, d, w, h, y0=.12):
        p, d = np.array(p, float), np.array(d, float); q = lambda s, t: tuple(p + d * s + [0, y0 + t, 0])
        for a, b in ((q(0, 0), q(w, 0)), (q(0, h), q(w, h)), (q(0, 0), q(0, h)), (q(w, 0), q(w, h)), (q(0, h * .55), q(w, h * .55))): M.viga(a, b, .05, .05, mat='Suelto', color=V_)
        for s in np.arange(.13, w - .05, .125): M.tubo([q(s, 0), q(s, h)], .010, 5, 'Suelto', V_)
    for s in (1, -1):
        M.viga((s * (HX - PX - .10), -.6, HZ + .16), (s * (HX - PX - .10), 2.45, HZ + .16), .09, .09, mat='Suelto', color=V_); reja_((s * (HX - PX - .06), 0, HZ + .22), (s * .16, 0, .987), 2.45, 2.15); reja_((s * (HX - PX / 2), 0, -(HZ - PZ) + .03), (0, 0, 1), 2 * (HZ - PZ) - .06, 2.05)
        for g in (1, -1): M.tabla((s * (VX + .02), CL + LO + .11, g * (VZ - .30)), (.02, .11, .10), mat='Suelto', color=srgb(.25, .25, .25), b=.006); M.tabla((s * (VX - .32), CL + LO + .11, g * (VZ - .0)), (.10, .11, .02), mat='Suelto', color=srgb(.25, .25, .25), b=.006)
    return M
# ---------- puerta del jardín ----------
def placa_(M, c, w, h, rad, uv, R=np.eye(3), g=.018, dorso='Durmiente'):
    """Tabla de esquinas redondas con rótulo al frente."""
    a = np.linspace(0, np.pi / 2, 6); q = np.concatenate([np.stack([sx * (w - rad) + rad * np.cos(a + o), sy * (h - rad) + rad * np.sin(a + o)], 1) for sx, sy, o in ((1, 1, 0), (-1, 1, np.pi / 2), (-1, -1, np.pi), (1, -1, 1.5 * np.pi))]); n = len(q); a0, b0, a1, b1 = np.array(uv) / 1024; UV = np.stack([a0 + (q[:, 0] / w + 1) / 2 * (a1 - a0), b1 - (q[:, 1] / h + 1) / 2 * (b1 - b0)], 1); f = lambda z: np.column_stack([q, np.full(n, z)]) @ R.T + np.array(c, float); I = np.array([(0, i, i + 1) for i in range(1, n - 1)])
    M.pon('Rotulos puestos', f(g), np.tile(R @ [0, 0, 1.], (n, 1)), UV, 1., I); M.pon(dorso, f(-g), np.tile(R @ [0, 0, -1.], (n, 1)), q, 1., I[:, ::-1]); A, B = f(g), f(-g)
    for i in range(n): j = (i + 1) % n; P = np.array([B[i], B[j], A[j], A[i]]); nn = unit(np.cross(P[1] - P[0], P[2] - P[0])); M.pon(dorso, P, np.tile(nn, (4, 1)), np.zeros((4, 2)), .8, [[0, 1, 2], [0, 2, 3]])
def puerta_jardin():
    M = Edificio(45); W, H = 1.12, 2.42; r = M.r; m = 'Puerta vieja'; t = lambda c, h, R=np.eye(3), v_=1, k=1., b=.005: M.tabla(c, h, R, v_, m, color=np.ones(3) * k * r.uniform(.88, 1.12), b=b)
    for s in (1, -1): t((s * (W / 2 + .02), H / 2 - .20, 0), (.02, H / 2 + .20, .09), k=1.15)
    t((0, H + .02, 0), (W / 2 + .045, .02, .10), v_=0, k=.9); t((0, .05, 0), (W / 2, .05, .09), v_=0, k=1.1)
    def hoja(w):
        """Hoja entablerada con bisagra en x = 0."""
        K = Edificio(int(r.integers(99))); h = 1.96; e = .019; p = lambda c, q, v_=1, k=1., b=.004: K.tabla(c, q, np.eye(3), v_, m, color=np.ones(3) * k * r.uniform(.86, 1.14), b=b)
        for x in (.05, w - .05): p((x, h / 2, 0), (.05, h / 2, e))
        for y, a in ((.06, .06), (.845, .045), (1.16, .05), (h - .07, .055)): p((w / 2, y, 0), (w / 2 - .1, a, e), 0, .92)
        for a, b in ((.12, .80), (.89, 1.11), (1.21, h - .125)): p((w / 2, (a + b) / 2, 0), (w / 2 - .1, (b - a) / 2, .006), 1, .78); p((w / 2, (a + b) / 2, 0), (w / 2 - .135, (b - a) / 2 - .035, .015), 1, 1.0, .012); [p((x, (a + b) / 2, 0), (.008, (b - a) / 2, .017), 1, .7, .004) for x in (.107, w - .107)]
        for y in (.30, 1.0, 1.72): K.tabla((.0, y, 0), (.012, .05, .024), mat='Suelto', color=srgb(.38, .23, .17), b=.003)
        K.tabla((w - .05, 1.13, .021), (.025, .03, .002), mat='Inox', color=(.8, .8, .8), b=.001); return K
    M.suma(hoja(.53), rot('y', -24), (-W / 2 + .02, .20, -.02)); M.suma(hoja(.53), rot('y', 180 + 82), (W / 2 - .02, .20, -.02)); placa_(M, (0, H + .03, .125), .36, .18, .075, (0, 0, 1024, 512)); return M
def abejas():
    M = Edificio(46); M.viga((0, -.4, -.03), (0, 1.02, -.03), .09, .05, mat='Puerta vieja', color=U); w, h = .30, .17; n = 4; q = [(-w + (.045 if k % 2 else 0), -h + 2 * h * k / (2 * n)) for k in range(2 * n + 1)][::-1]; q = q + [(w - (.045 if k % 2 == 0 else 0), -h + 2 * h * k / (2 * n)) for k in range(2 * n + 1)]; q = np.array(q); R = rot('z', -4); c = np.array([0, .86, .012]); I = []
    for k in range(2 * n): a, b = 2 * n - k, 2 * n - k - 1; d, e = 2 * n + 1 + k, 2 * n + 2 + k; I += [(a, d, e), (a, e, b)]
    for z, g in ((.010, 1), (-.010, -1)): M.pon('Rotulos puestos' if g > 0 else 'Suelto', np.column_stack([q, np.full(len(q), z)]) @ R.T + c, np.tile([0, 0, g * 1.], (len(q), 1)), np.stack([(q[:, 0] / w + 1) / 2 * 640 / 1024, (1024 - (q[:, 1] / h + 1) / 2 * 304) / 1024], 1), 1. if g > 0 else srgb(.80, .79, .72), np.array(I)[:, ::g])
    return M
# ---------- puesto de plantas ----------
def hojota(M, p, ang, l, w, c, sube=.5, cae=.55):
    d, s = np.array([np.cos(ang), 0, np.sin(ang)]), np.array([-np.sin(ang), 0, np.cos(ang)]); p = np.array(p, float)
    def F(u, t): a = w * np.sin(np.pi * np.clip(t, 0, 1) ** .62) * (u - .5) * 2; return p + d * (l * t)[:, None] + s * a[:, None] + np.array([0, 1, 0]) * (l * (sube * t - cae * t * t) + .10 * np.abs(u - .5) * w * 4)[:, None]
    M.malla('Hoja suculenta', F, 4, 6, color=np.array(c) * M.r.uniform(.8, 1.2))
def mata(M, p, alto, n, l, w, pal):
    r = M.r; p = np.array(p, float)
    for k in range(n): a = k * 2.4 + r.normal() * .3; y = alto * r.uniform(.25, 1.); q = p + [np.cos(a) * .05 * l / .2, y, np.sin(a) * .05 * l / .2]; M.tubo([tuple(p), tuple((p + q) / 2 + [0, .02, 0]), tuple(q)], .005, 4, 'Suelto', srgb(.34, .46, .22)); hojota(M, q, a, l * r.uniform(.7, 1.2), w * r.uniform(.75, 1.15), pal[r.integers(len(pal))])
VE = [srgb(.30, .48, .20), srgb(.40, .58, .24), srgb(.24, .40, .19), srgb(.52, .66, .28)]
def maceta_(M, p, r_, h, c, mat='Suelto'): M.torno([(0, 0), (r_ * .78, 0), (r_, h * .95), (r_, h), (r_ * .88, h), (r_ * .85, h * .88), (0, h * .86)], p, 16, mat, c, ang=40)
def plantas():
    E = Edificio(47); r = E.r; W, D = 2.75, 1.95; T_ = lambda z: 2.50 + .22 * (-z); z1 = -D; y0, y1 = 1.02, 2.06; g = .13
    for x in (g, W - g):
        for z in (-g, z1 + g): c = (x, z) == (g, -g); E.viga((x, -.5, z), (x, T_(z) - .04, z), .27 if c else .22, .27 if c else .22, mat='Durmiente', color=np.ones(3) * r.uniform(.95, 1.3)); E.tabla((x + .05, .10, z + (.14 if c else .115)), (.022, .12, .003), mat='Inox', color=(.6, .6, .6), b=.001)
    lam(E, .27, W - .24, -.25, y0 - .03, -.06, seed=71); lam(E, .27 + 1.35, W - .24, -.25, y0 - .03, -.045, seed=77, mat='Lamina azulada', k=srgb(.98, .86, .76) if 0 else 1.7)
    K = Edificio(5); L = D - .50; lam(K, 0, L, -.25, y0 - .03, 0, seed=73); E.suma(K, rot('y', -90), (.06, 0, -.26 - L))
    K = Edificio(5); lam(K, 0, L, -.25, T_(-1) - .10, 0, seed=74, mat='Lamina azulada', k=1.6); E.suma(K, rot('y', 90), (W - .08, 0, -.25)); K = Edificio(5); lam(K, 0, W - .48, -.25, T_(z1) - .06, 0, seed=75, mat='Lamina azulada', k=1.5); E.suma(K, rot('y', 180), (W - .24, 0, z1 + .08))
    ce = lambda p, q, w, d, k=1.: E.viga(p, q, w, d, mat='Cedro', color=np.ones(3) * k * r.uniform(.88, 1.12)); tc = lambda c, h, R=np.eye(3), v_=0, k=1.: E.tabla(c, h, R, v_, 'Cedro', color=np.ones(3) * k * r.uniform(.9, 1.1), b=.003)
    for x in np.arange(.30, W - .30, .145): tc((x + .07, (y1 + T_(0)) / 2, -.10), (.069, (T_(0) - y1) / 2, .012), v_=1, k=1.05)                 # cabezales de duela
    for z in np.arange(-.30, z1 + .30, -.145): tc((.10, (y1 + T_(z)) / 2 - .02, z - .07), (.012, (T_(z) - y1) / 2, .069), v_=1, k=1.0)
    for x in (.30, W - .27): ce((x, y0, -.10), (x, y1, -.10), .05, .05)
    for z in (-.30, z1 + .30): ce((.10, y0, z), (.10, y1, z), .05, .05)
    ce((.28, y1, -.10), (W - .25, y1, -.10), .06, .05); ce((.10, y1, -.28), (.10, y1, z1 + .28), .05, .06)
    tc((W / 2 + .12, y0, .03), (W / 2 - .15 + .12, .018, .20)); tc((.0, y0, (z1 - .0) / 2 - .02), (.20, .018, D / 2 - .24), v_=2)                 # repisas con ménsulas
    def mensula(p, R): K = Edificio(1); P = [(0, 0), (.15, 0), (.13, -.03), (.015, -.20), (0, -.20)]; [K.pon('Cedro', np.array([(s * .02, b, a) for a, b in P]), np.tile([s * 1., 0, 0], (5, 1)), np.array(P) * 2, 1.1, (np.array([[0, 1, 2], [0, 2, 3], [0, 3, 4]]))[:, ::-s]) for s in (1, -1)]; K.pon('Cedro', np.array([(-.02, 0, .15), (.02, 0, .15), (.02, -.03, .13), (-.02, -.03, .13), (-.02, -.20, .015), (.02, -.20, .015)]), np.tile(unit(np.array([0, -.5, 1.])), (6, 1)), np.zeros((6, 2)), 1.1, [[0, 2, 1], [0, 3, 2], [3, 5, 2], [3, 4, 5]]); E.suma(K, R, p)
    for x in (.36, 1.05, 1.72, 2.38): mensula((x, y0 - .02, -.035), np.eye(3))
    for z in (-.42, -1.0, z1 + .40): mensula((.035, y0 - .02, z), rot('y', -90))
    def ala(w, l, R, p, cad):
        """Tapa de madera abierta, vista por debajo."""
        K = Edificio(2); K.tabla((0, .03, l / 2), (w / 2, .006, l / 2), mat='Cedro', color=(.85, .85, .85), b=.001); [K.viga(a, b, .05, .05, mat='Cedro', color=np.ones(3) * 1.15) for a, b in (((-w / 2, 0, 0), (w / 2, 0, 0)), ((-w / 2, 0, l), (w / 2, 0, l)), ((-w / 2, 0, 0), (-w / 2, 0, l)), ((w / 2, 0, 0), (w / 2, 0, l)), ((0, 0, 0), (0, 0, l)))]
        Q = R @ rot('x', -4); E.suma(K, Q, p); [cadena(E, tuple(np.array(p) + R @ np.array([s * (w / 2 - .12), cad, .36])), tuple(np.array(p) + Q @ np.array([s * (w / 2 - .12), .05, l - .05]))) for s in (1, -1)]
    ala(W - .62, .98, np.eye(3), (W / 2 + .02, y1 + .02, -.05), .40); ala(D - .66, .92, rot('y', -90), (.05, y1 + .02, z1 / 2), .44)
    for p, g_ in (((.16, 2.20, .17), 22),): letra_(E, p, .36, .105, (6, 516, 614, 696), rot('y', -22))                                              # letrero en la esquina
    e, zf, zb = .30, .42, z1 - .25; yt = lambda z: T_(z) + .12; H = yt(zb) - yt(zf); LL = W + 2 * e; faldon(E, (-e, yt(zf) + .03, zf), (1, 0, 0), (0, H, zb - zf), LL, np.hypot(H, zb - zf), lambda c, t: .1 < c < LL - .1, A=.235, T=.38, R=(.112, .096), viejo=.4); plano(E, [(-e, yt(zf) + .03, zf), (W + e, yt(zf) + .03, zf), (W + e, yt(zb) + .03, zb), (-e, yt(zb) + .03, zb)], srgb(.34, .27, .24))
    for x in (-e, W + e): caballete(E, (x, yt(zf) + .07, zf), (x, yt(zb) + .07, zb), .13); E.viga((x, yt(zf) - .05, zf), (x, yt(zb) - .05, zb), .05, .13, mat='Puerta vieja', color=(1.2, 1.1, 1.))
    E.viga((-e, yt(zf) - .04, zf), (W + e, yt(zf) - .04, zf), .13, .05, mat='Puerta vieja', color=(1.2, 1.1, 1.)); E.tabla((W / 2, (yt(zf) + yt(zb)) / 2 - .01, (zf + zb) / 2), (LL / 2 - .03, .008, np.hypot(H, zb - zf) / 2 - .03), rot('x', np.degrees(np.arctan2(H, zf - zb))), 2, 'Cedro', color=(.55, .55, .55), b=.002); E.viga((g, T_(0) - .02, .36), (g, T_(z1) - .02, z1 - .2), .16, .14, mat='Durmiente', color=(1.5, 1.4, 1.3))
    # mercancía: escalerilla de suculentas, macetas de color, follaje, joyería y colgantes
    TC = srgb(.68, .42, .30); su = [srgb(.44, .58, .44), srgb(.52, .64, .40), srgb(.38, .52, .46), srgb(.62, .46, .40)]; y = y0 + .02
    for k in range(4): tc((.62, y + .05 + .10 * k, -.10 - .11 * k), (.27, .010, .055), k=.9); [(maceta_(E, (.42 + .10 * j, y + .06 + .10 * k, -.10 - .11 * k), .038, .065, np.array(TC) * r.uniform(.85, 1.15), 'Terracota'), roseta(E, (.42 + .10 * j, y + .125 + .10 * k, -.10 - .11 * k), r.uniform(.04, .065), 16, su[r.integers(4)], .5, .9, 50 + 9 * k + j)) for j in range(5)]
    AM, RO_, AZ, BL, VD_ = srgb(.88, .68, .10), srgb(.82, .64, .66), srgb(.46, .68, .74), srgb(.90, .89, .85), srgb(.16, .48, .36)
    for x, z, a, h, c, al, n, l, w in ((-.02, -.52, .075, .13, AM, .18, 9, .15, .045), (-.02, -.80, .05, .13, srgb(.62, .68, .86), .0, 0, 0, 0), (-.0, -1.02, .095, .19, RO_, .62, 22, .17, .065), (2.56, .06, .085, .15, AM, .30, 20, .18, .022), (1.16, -.06, .06, .10, BL, .22, 9, .13, .035)):
        maceta_(E, (x, y, z), a, h, c); mata(E, (x, y + h * .85, z), al, n, l, w, VE) if n else None
    for x, z, al, l, w in ((.45, -1.45, .55, .34, .13), (.95, -1.50, .45, .30, .11), (.35, -1.10, .35, .26, .10), (1.55, -1.45, .5, .28, .09)): maceta_(E, (x, .72, z), .13, .24, srgb(.30, .28, .26)); mata(E, (x, .90, z), al, 13, l, w, VE)
    tc((1.2, .70, z1 + .42), (1.05, .02, .24), k=.8); [tc((W / 2 + .35, q, z1 + .28), (.75, .014, .11), k=.85) for q in (1.35, 1.72)]
    for k in range(10): x = 1.08 + .155 * k; q = 1.365 if k % 2 else 1.735; c = [BL, TC, AZ, RO_, VD_, AM][k % 6]; maceta_(E, (x, q, z1 + .28), .05, .09, c); roseta(E, (x, q + .09, z1 + .28), .075, 18, su[k % 4], .5, .9, 80 + k)
    x0, x1 = 1.80, 2.22; [ce((x, y, -.06), (x, y + .48, -.10), .022, .022) for x in (x0, x1)]; [ce((x0, y + q, -.07 - .0 * q), (x1, y + q, -.07), .018, .03) for q in (.12, .22, .32, .42, .48)]                # exhibidor de aretes
    for q in (.12, .22, .32, .42):
        for j in range(6): x = x0 + .045 + .066 * j; E.tabla((x, y + q - .035, -.05), (.020, .026, .0015), mat='Suelto', color=srgb(.92, .91, .87), b=.0005); E.tabla((x, y + q - .055, -.047), (.006, .016, .002), mat='Suelto', color=[srgb(.80, .62, .25), srgb(.20, .42, .60), srgb(.60, .16, .16)][(j + int(q * 10)) % 3], b=.0005)
    for x, z, c in ((.10, -.38, srgb(.06, .52, .26)), (.55, .10, srgb(.05, .55, .28)), (1.95, .12, srgb(.08, .14, .62)), (1.35, .10, srgb(.60, .30, .12))):                         # atrapasueños
        E.tubo([(x, y1 - .02, z), (x, 1.86, z)], .003, 4, 'Suelto', srgb(.5, .4, .3)); q = np.linspace(0, 2 * np.pi, 17); E.tubo([(x + .045 * np.sin(a), 1.815 + .045 * np.cos(a), z) for a in q], .005, 5, 'Suelto', srgb(.45, .28, .18))
        for a in (-.03, 0, .03): E.tubo([(x + a, 1.78, z), (x + a * 1.2, 1.70, z), (x + a * 1.5, 1.60, z)], [.004, .014, .002], 6, 'Suelto', np.array(c) * r.uniform(.8, 1.2))
    for z in (-.62, -1.15): E.torno([(0, 0), (.05, .01), (.07, .06), (.06, .11), (.05, .11), (0, .10)], (.10, 1.72, z), 14, 'Suelto', srgb(.84, .74, .64)); [E.tubo([(.10 + a, 1.82, z), (.10, 2.04, z)], .003, 4, 'Suelto', srgb(.6, .5, .4)) for a in (-.05, .05)]; mata(E, (.10, 1.81, z), .10, 7, .13, .035, VE)
    E.tubo([(1.35, 2.45, -.75), (1.35, 2.05, -.75)], .016, 7, 'Soga', U); E.torno([(0, -.07), (.03, -.05), (.035, -.02), (.018, .02), (0, .02)], (1.35, 1.99, -.75), 12, 'Foco', U)
    tc((W + .03, 1.62, -.20), (.13, .014, .16)); [(maceta_(E, (W + .06, 1.634, z), a, h, BL), mata(E, (W + .06, 1.634 + h * .8, z), .05, 7, .08, .018, VE)) for z, a, h in ((-.12, .045, .11), (-.28, .05, .07))]
    gz = lambda c, h, v_=0: E.tabla(c, h, np.eye(3), v_, 'Puerta vieja', color=np.ones(3) * r.uniform(.7, .95), b=.004)                      # banca escalonada con macetas
    for yb, zc in ((.42, -.32), (.66, -.66)):
        for q in (-.10, .0, .10): gz((W + .62, yb, zc + q), (.42, .018, .046))
        for a in (.27, .97):
            for q in (-.11, .11): gz((W + a, yb / 2 - .12, zc + q), (.03, yb / 2 + .10, .03), 1)
    for x, yb, z, c in ((.34, .44, -.32, BL), (.60, .44, -.32, srgb(.10, .10, .10)), (.86, .44, -.32, BL), (.30, .68, -.66, AZ), (.54, .68, -.66, RO_), (.76, .68, -.66, AZ), (.96, .68, -.66, RO_)): maceta_(E, (W + x, yb, z), .08, .15, c); mata(E, (W + x, yb + .13, z), .16, 10, .13, .04, VE + [srgb(.50, .26, .34)])
    return Edificio(1).suma(E, t=(-W / 2 - .2, 0, D / 2))
TODO = {'acceso-principal': acceso, 'puerta-jardin-lavandas': puerta_jardin, 'letrero-zona-abejas': abejas, 'puesto-plantas': plantas}
PLANTAS = {'acceso-principal': [['agave-atenuado', i % 2, x, CL + LO + .34, z, .42, 60 * i] for i, (x, z) in enumerate(((1.55, VZ - .1), (-1.55, VZ - .1), (1.55, .1 - VZ), (-1.55, .1 - VZ), (VX - .08, 0), (.08 - VX, 0)))]}
if __name__ == '__main__':
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True); ficha = {}
    for k in sys.argv[2:] or TODO: M = TODO[k](); n = exportar(out / f'{k}.glb', M, {m: q for m, q in MATS.items() if m in M.g}); h = max(q[0][:, 1].max() for L in M.g.values() for q in L); ficha[k] = dict(heightM=round(float(h), 3), personas=0, tris=n, plantas=PLANTAS.get(k, [])); print(k, round(float(h), 2), n, 'triángulos', (out / f'{k}.glb').stat().st_size // 1024, 'K', set(M.g) - set(MATS))
    (out / 'ficha.json').write_text(json.dumps(ficha))
