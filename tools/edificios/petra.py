"""Café Petra: cafetería de madera elevada, a dos aguas, semiabierta, con rampa y jardinera-barra al centro.
Uso: python3 tools/edificios/petra.py salida. Nivel de piso en F_; x = 0 en el poste izquierdo del pórtico, z = 0 al frente (+Z, lado de la rampa).
El costado izquierdo (-X) es el abierto, con vista al minigolf. Medidas deducidas de una sola foto: 6.6 m de frente techado × 9.3 m de fondo."""
from reposteria import *
import subprocess
from PIL import ImageFont
F_, XI, XC, XD, ZF = .55, -2.4, 2.1, 4.2, -7.0                             # piso, postes izquierdo, centro y derecho, fondo del salón
TEJ = lambda x: F_ + 3.58 - .31 * np.abs(np.asarray(x, float) - XC)        # cara alta de la techumbre
ZP = (0., -2.35, -4.70, ZF)
LETRA = subprocess.run(['fc-match', '-f', '%{file}', 'Z003'], capture_output=True, text=True).stdout
def manus(n): return ImageFont.truetype(LETRA, n)
def rotulos():
    im = Image.new('RGB', (1024, 1024), (196, 208, 196)); d = ImageDraw.Draw(im); K = (52, 56, 52)
    d.rectangle((0, 0, 1024, 400), fill=(214, 219, 208)); d.text((512, 150), 'petra', font=manus(230), fill=K, anchor='mm'); d.text((512, 268), 'C A F É   B A R', font=fuente('liberation/LiberationSans-Regular', 34), fill=(110, 116, 108), anchor='mm')
    for k in range(-9, 10): x = 512 + k * 22; y = 330 + 10 * np.sin(k * .8); d.line([(x - 12, y), (x + 12, y + 3)], fill=(110, 116, 108), width=3); d.ellipse((x - 4, y - 15, x + 6, y - 4), outline=(110, 116, 108), width=2)
    d.rectangle((0, 400, 500, 1024), fill=(232, 230, 222)); d.text((250, 460), 'Menú', font=manus(80), fill=K, anchor='mm'); r = np.random.default_rng(2)
    for k in range(13): y = 540 + 34 * k; d.line([(60, y), (60 + int(r.integers(140, 260)), y)], fill=(90, 92, 90), width=6); d.line([(400, y), (440, y)], fill=(90, 92, 90), width=6)
    d.rectangle((500, 400, 1024, 680), fill=(58, 44, 36)); d.text((762, 530), 'Coffee', font=manus(190), fill=(255, 255, 255), anchor='mm', stroke_width=5, stroke_fill=(190, 190, 185)); d.text((762, 530), 'Coffee', font=manus(190), fill=(255, 255, 255), anchor='mm', stroke_width=2)
    return jpg(np.asarray(im) / 255., 90)
def tabla_t1():
    """Panel de madera café con ranuras cada 20 cm. Cubre 1.6 m."""
    u, v_ = rejilla(512, 512); a, b = est(pf(u, v_, 60, 3, 4, 91)), est(pf(u, v_, 3, 2, 4, 95)); g = np.clip(1 - np.abs(((u * 8) % 1) - .5) * 40, 0, 1); return jpg(np.array([.33, .215, .175]) * (1 + .10 * a + .06 * b)[..., None] * (1 - .75 * g)[..., None], 86), jpg(normal(a * .5 - g * 4, 1.2), 84)
MATS = {k: q for k, q in MATS.items() if k not in ('Senal', 'Negro viejo', 'Cuero capota', 'Lamina roja', 'Ventana blanca')} | {'Teja': C.MATS['Teja'], 'Lamina lisa': dict(tex=lamina((.66, .68, .69), seed=42, oxido=-1.7, escurre=-.5, n=0), rug=.5, metal=.45, dos=True), 'Lamina azulada': dict(tex=lamina((.37, .385, .39), seed=47, oxido=-1.6, escurre=-.6, n=0), rug=.6, metal=.35, dos=True), 'Panel cafe': dict(tex=tabla_t1(), rug=.85), 'Rotulo petra': dict(tex=(rotulos(), None), rug=.6), 'Plastico': dict(color=(.62, .60, .46), rug=.25, alfa=.48, dos=True), 'Soga': liso((1, 1, 1), rug=1), 'Fajilla': dict(tex=tablon(color=(.26, .125, .060), seed=15, contraste=.42), rug=.8), 'Piso viejo': dict(tex=tablon(color=(.20, .135, .10), seed=61, contraste=.42), rug=.88), 'Inox': liso((.66, .67, .68), metal=.85, rug=.25), 'Verde trailer': dict(tex=estuco((.64, .70, .65), seed=51), rug=.6), 'Foco': dict(tex=(BLANCO, None), color=(.95, .74, .42), rug=.2), 'Cubierta': dict(tex=tablon(color=(.075, .062, .056), seed=33, contraste=.6), rug=.6)}
PINO = np.ones(3) * .92; RO = np.array(srgb(.56, .47, .36)); NE_ = (.018, .018, .020)
def pino(M, a, b, w, d, k=1.): M.viga(a, b, w, d, mat='Fajilla', color=PINO * k * M.r.uniform(.8, 1.1))
def greca(M, mat, p, L, alto, seed=1, paso=.19, prof=.028, color=1.):
    """Lámina troquelada sobre una línea: p(s) → (x, z, nx, nz); alto(s) → (y0, y1)."""
    t = np.array([0, .30, .42, .72, .84]); n = int(np.ceil(L / paso)); s = np.clip((np.arange(n)[:, None] + t).ravel() * paso, 0, L); d = np.tile([0, 0, 1, 1, 0.], n) * prof; s, d = np.append(s, L), np.append(d, 0); r = np.random.default_rng(seed); tono = np.repeat(r.uniform(.82, 1.12, n // 5 + 2), 25)[:len(s)]
    for i in range(len(s) - 1):
        q = []
        for a, e in ((s[i], d[i]), (s[i + 1], d[i + 1])): x, z, nx, nz = p(a); y0, y1 = alto(a); q += [(x + nx * e, y0, z + nz * e), (x + nx * e, y1, z + nz * e)]
        if s[i + 1] - s[i] < 1e-5: continue
        P = np.array([q[0], q[2], q[3], q[1]]); x, z, nx, nz = p((s[i] + s[i + 1]) / 2); tg = unit(P[1] - P[0]); nn = np.cross(tg, [0, 1, 0]); nn = nn if nn @ [nx, 0, nz] > 0 else -nn; I = np.array([[0, 1, 2], [0, 2, 3]]); I = I if np.cross(P[1] - P[0], P[2] - P[0]) @ nn > 0 else I[:, ::-1]
        M.pon(mat, P, np.tile(nn, (4, 1)), [(s[i] / 1.6, P[0][1] / 1.6), (s[i + 1] / 1.6, P[1][1] / 1.6), (s[i + 1] / 1.6, P[2][1] / 1.6), (s[i] / 1.6, P[3][1] / 1.6)], np.array([1., 1, 1]) * tono[i] * color, I)
def enrolla(M, x, z, y0, y1, r=.118):
    """Soga enrollada en un poste."""
    n = int((y1 - y0) / .034); p = [(r * .7, 0)]
    for i in range(n): p += [(r - .007, (i + .05) * .034), (r + .002, (i + .25) * .034), (r + .005, (i + .5) * .034), (r + .002, (i + .75) * .034)]
    M.torno(p + [(r * .7, n * .034)], (x, y0, z), 14, 'Soga', RO * M.r.uniform(.9, 1.05), ang=60)
def poste_(M, x, z, rope=(1.0, 1.42), k=1.):
    pino(M, (x, 0, z), (x, float(TEJ(x)) - .32, z), .145, .145, k); enrolla(M, x, z, F_ + rope[0], F_ + rope[1]) if rope else None
def estructura(M):
    for z in ZP:
        for x in (XI, 0, XD): poste_(M, x, z, k=.8 if z < 0 else 1.)
        poste_(M, XC, z, (.0, .56), .8 if z < 0 else 1.) if z > ZF else None
        y = F_ + 2.65; pino(M, (-.1, y + .10, z + .09 * (z == 0)), (XD + .35, y + .10, z + .09 * (z == 0)), .20, .075, 1. if z == 0 else .7); pino(M, (0, float(TEJ(0)) - .30, z), (XI - .2, float(TEJ(XI - .2)) - .30, z), .17, .07, .75)
    for x in (XI, 0, XC, XD): pino(M, (x, float(TEJ(x)) - .30, .30), (x, float(TEJ(x)) - .30, -9.15), .09, .17, .72)
    for x in (0, XD):                                                               # tornapuntas en zigzag
        y = float(TEJ(x)) - .36
        for a, b in zip(ZP[:-1], ZP[1:]): m = (a + b) / 2; pino(M, (x, y - .62, a - .05), (x, y, m + .28), .07, .15, .78); pino(M, (x, y - .62, b + .05), (x, y, m - .28), .07, .15, .78)
    for g, x0 in ((-1, -2.95), (1, 4.85)):                                          # faldones: teja, entablado y cenefa de lámina
        y0 = float(TEJ(x0)); D = abs(XC - x0); H = float(TEJ(XC)) - y0; zf, zb = .42, -9.45; S = np.hypot(D, H); faldon(M, (x0, y0, zf if g > 0 else zb), (0, 0, -g), (-g * D, H, 0), zf - zb, S, lambda c, t: True, A=.262, T=.38, R=(.122, .104), viejo=.45)
        plano(M, [(x0, y0, zf), (x0, y0, zb), (XC, y0 + H, zb), (XC, y0 + H, zf)], (.05, .04, .035)); Q = np.array([(x0, y0 - .05, zf), (x0, y0 - .05, zb), (XC, y0 + H - .05, zb), (XC, y0 + H - .05, zf)]); nn = unit(np.array([g * H, -D, 0])); I = np.array([[0, 1, 2], [0, 2, 3]]); I = I if np.cross(Q[1] - Q[0], Q[2] - Q[0]) @ nn > 0 else I[:, ::-1]; M.pon('Fajilla', Q, np.tile(nn, (4, 1)), np.array([(0, 0), (0, 10), (S / .5, 10), (S / .5, 0)]), PINO * .62, I)
        for z in np.arange(zf - .25, zb, -.61): pino(M, (x0 + g * .0, y0 - .12, z), (XC, y0 + H - .12, z), .13, .045, .62)
        for z in (zf + .02, zb - .02): M.viga((x0, y0 - .03, z), (XC, y0 + H - .03, z), .17, .03, mat='Lamina lisa', color=(1.15, 1.15, 1.15)); pino(M, (x0, y0 - .15, z - .03 * np.sign(z + 1)), (XC, y0 + H - .15, z - .03 * np.sign(z + 1)), .10, .05, 1.); caballete(M, (x0, y0 + .05, z), (XC, y0 + H + .05, z), .12)
        pino(M, (x0, y0 - .11, zf), (x0, y0 - .11, zb), .17, .045, .8)
    caballete(M, (XC, float(TEJ(XC)) + .05, .5), (XC, float(TEJ(XC)) + .05, -9.5), .16)
    y = F_ + 2.84; greca(M, 'Lamina lisa', lambda s: (s - .05, .10, 0, 1), XD + .55, lambda s: (y, max(y + .02, float(TEJ(s - .05)) - .10)), 3); greca(M, 'Lamina lisa', lambda s: (4.7 - s, -9.3, 0, -1), 7.5, lambda s: (0., float(TEJ(4.7 - s)) - .10), 5)
def piso(M):
    n = int(9.5 / .145); z0, z1 = .25, -9.25
    for k in range(n): z = z0 - .145 * (k + .5); M.tabla(((XI + XD) / 2, F_ - .02, z), ((XD - XI) / 2 + .12, .02, .069), mat='Piso viejo', color=np.ones(3) * .8 * M.r.uniform(.78, 1.15), b=.004)
    R_ = 4.6; L = np.hypot(R_, F_); m = int(L / .145)                               # rampa que se abre un poco hacia abajo
    for k in range(m): t = (k + .5) / m; M.tabla((XC + .25 * t, F_ * (1 - t) - .012, z0 + R_ * t), (XC + .05 + .45 * t, .02, .070), rot('x', np.degrees(np.arctan(F_ / R_))), 0, 'Piso viejo', color=np.ones(3) * M.r.uniform(.78, 1.15), b=.004)
    for x0, x1 in ((.0, -.2), (4.25, 4.8)): v(M, (x0, F_ - .13, z0), (x1, -.13, z0 + R_), .20, .06, GRIS)
    for x in (XI - .1, XD + .1): v(M, (x, F_ - .14, z0), (x, F_ - .14, z1), .20, .06, GRIS); [v(M, (x, -.5, z), (x, F_ - .05, z), .14, .14, GRIS) for z in np.linspace(.1, -9.1, 6)]; greca(M, 'Lamina azulada', lambda s, x=x: (x, .2 - s, np.sign(x), 0), 9.4, lambda s: (-.3, F_ - .2), 7, color=.8)
def barandas(M):
    y = F_ + 1.06                                                                    # frente bajo de la crujía izquierda y costado al minigolf
    greca(M, 'Lamina azulada', lambda s: (XI - .08 + s, .08, 0, 1), -XI + .16, lambda s: (-.3, y - .02), 11); greca(M, 'Lamina azulada', lambda s: (XI - .09, .08 - s, -1, 0), -ZF + .2, lambda s: (F_ - .05, y - .02), 13)
    for a, b, c, d in ((XI - .16, .08, .20, -.24), (XI - .16, XI + .30, .20, ZF - .1)): M.tabla(((a + b) / 2, y + .015, (c + d) / 2), ((b - a) / 2, .028, abs(c - d) / 2), None if 0 else np.eye(3), 0 if b - a > 1 else 2, 'Cubierta', color=U, b=.012)
    M.tabla((XI / 2, F_ + .52, .03), (-XI / 2, .50, .012), mat='Panel cafe', color=.8 * np.ones(3)); M.tabla((XI - .03, F_ + .52, ZF / 2), (.012, .50, -ZF / 2), mat='Panel cafe', color=.8 * np.ones(3))
    K = Edificio(3); K.muro('Panel cafe', 0, -1, 0, 9.2, lambda x: 1.05, base=0, esc=1.6); K.muro('Lamina azulada', .07, 1, 0, 9.2, lambda x: 1.05, base=-.1, esc=1.6); M.suma(K, rot('y', 90), (XD, F_, .1)); pino(M, (XD + .03, F_ + 1.07, .12), (XD + .03, F_ + 1.07, -9.1), .05, .15, .8)
    for a, b in zip(ZP[:-1], ZP[1:]):                                                # cortinas de plástico
        top = F_ + 2.42; f = lambda s, t, a=a, b=b: np.stack([XD + .02 + .03 * np.sin(s * 21 + 3 * t) * (.4 + .6 * t) + .02 * np.sin(s * 57), F_ + 1.10 + (top - F_ - 1.10) * t * (1 - .14 * (2 * s - 1) ** 4), a - .08 + (b - a + .16) * s], 1); M.malla('Plastico', f, 30, 6, color=U)
    for x in np.arange(.5, 8.5, 1.9): M.tabla((XD - .02, F_ + .78, -x), (.006, .06, .04), mat='Suelto', color=srgb(.80, .77, .68), b=.003)
def roseta(M, c, r, n, tono, ancho=.42, alza=.5, seed=0):
    """Suculenta en roseta: hojas en espiral."""
    rg = np.random.default_rng(seed); P, N, K, I = [], [], [], []; c = np.array(c, float)
    for i in range(n):
        f = (i + 1) / n; a = i * 2.39996 + rg.normal() * .08; e = (1 - f) * 1.15 + .12 + rg.normal() * .05; l = r * (.35 + .65 * f); d = np.array([np.cos(a) * np.cos(e), np.sin(e) * alza * 1.6, np.sin(a) * np.cos(e)]); s = np.array([-np.sin(a), 0, np.cos(a)]); w = l * ancho; q = [c, c + d * l * .55 + s * w * .5, c + d * l + [0, .02 * r, 0], c + d * l * .55 - s * w * .5]; nn = unit(np.cross(s, d)); nn = nn if nn[1] > 0 else -nn; k = len(P); P += q; N += [nn, unit(nn + s * .5), unit(nn + d * .4), unit(nn - s * .5)]; t = np.array(tono) * rg.uniform(.8, 1.15); K += [t * .55, t, t * 1.15, t]; I += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
    P, N, I = np.array(P), np.array(N), np.array(I); f = np.einsum('ij,ij->i', np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]), N[I[:, 0]]) < 0; I[f] = I[f][:, ::-1]; M.pon('Hoja suculenta', P, N, np.zeros((len(P), 2)), np.array(K), I)
MATS['Hoja suculenta'] = liso((1, 1, 1), rug=.6, dos=True)
def jardin(M):
    """Jardinera de lámina que también es barra de apoyo."""
    w, z0, z1 = .30, .28, -5.9; L = z0 - z1; per = 2 * (L - 2 * w) + 2 * np.pi * w; y0, y1 = F_ + .56, F_ + .99
    def p(s, e=0.):
        a = L - 2 * w; R = w + e; s = s % per
        if s < np.pi * w: q = s / w; return XC - R * np.cos(q), z0 - w + R * np.sin(q), -np.cos(q), np.sin(q)
        s -= np.pi * w
        if s < a: return XC + R, z0 - w - s, 1, 0
        s -= a
        if s < np.pi * w: q = s / w; return XC + R * np.cos(q), z1 + w - R * np.sin(q), np.cos(q), -np.sin(q)
        s -= np.pi * w; return XC - R, z1 + w + s, -1, 0
    greca(M, 'Lamina lisa', p, per - .001, lambda s: (y0, y1), 17, paso=.12, prof=.020); c = [(p(s)[0], p(s)[1]) for s in np.linspace(0, per, 60, endpoint=False)]; M.losa('Tierra', c[::-1], y0, y1 - .05, 1.2, U)
    n = 64
    for i in range(n):                                                               # aro de madera para apoyar vasos
        a, b = per * i / n, per * (i + 1) / n; A_, B = p(a, .035), p(b, .035); a_, b_ = p(a, -.10), p(b, -.10); P = np.array([(A_[0], y1 + .03, A_[1]), (B[0], y1 + .03, B[1]), (b_[0], y1 + .03, b_[1]), (a_[0], y1 + .03, a_[1])]); M.pon('Cubierta', P, np.tile([0, 1., 0], (4, 1)), [(0, a), (0, b), (.27, b), (.27, a)], (1.9, 1.6, 1.35), [[0, 2, 1], [0, 3, 2]] if np.cross(P[1] - P[0], P[2] - P[0])[1] < 0 else [[0, 1, 2], [0, 2, 3]]); nn = np.array([A_[2], 0, A_[3]]); Q = np.array([P[0], P[1], P[1] - [0, .045, 0], P[0] - [0, .045, 0]]); I = np.array([[0, 1, 2], [0, 2, 3]]); M.pon('Cubierta', Q, np.tile(nn, (4, 1)), [(0, a), (0, b), (.1, b), (.1, a)], (1.6, 1.35, 1.15), I if np.cross(Q[1] - Q[0], Q[2] - Q[0]) @ nn > 0 else I[:, ::-1])
    r = M.r; ver = [srgb(.50, .66, .30), srgb(.42, .58, .30), srgb(.34, .48, .28), srgb(.52, .68, .62), srgb(.36, .52, .36)]
    for i, z in enumerate(np.arange(.02, -5.7, -.235)):
        if min(abs(z - q) for q in ZP) < .12: continue
        roseta(M, (XC + r.uniform(-.11, .11), y1 + r.uniform(.06, .17), z), r.uniform(.19, .29), 34, ver[r.integers(5)], seed=i)
    for z in np.arange(-.6, -5.6, -.52):                                             # colgantes
        g = r.choice([-1, 1]); follaje(M, [(XC + g * (.27 + .03 * k), y1 + .04 - .085 * k, z + .05 * np.sin(k * 2 + z)) for k in range(int(r.integers(3, 7)))], 9, .07, [srgb(.30, .42, .28), srgb(.42, .50, .40), srgb(.38, .26, .34)], .07)
def silla(M, x, z, g, c=NE_):
    K = Edificio(2); K.tabla((0, .45, 0), (.18, .012, .18), mat=M_, color=col((2.2, 1.7, 1.3)), b=.01)
    for s in (1, -1): K.tubo([(s * .16, .44, .15), (s * .20, 0, .21)], .011, 6, 'Herreria', c); K.tubo([(s * .16, .44, -.15), (s * .20, 0, -.22)], .011, 6, 'Herreria', c); K.tubo([(s * .165, .44, -.16), (s * .165, .70, -.20), (s * .13, .84, -.22), (0, .87, -.225)], .012, 6, 'Herreria', c)
    K.tabla((0, .66, -.20), (.045, .19, .006), rot('x', -8), 1, 'Herreria', color=c, b=.003); K.tubo([(-.18, .20, .18), (.18, .20, .18)], .007, 5, 'Herreria', c); M.suma(K, rot('y', g), (x, F_, z))
def mesa(M, x, z, a=.42, b=.38): M.tabla((x, F_ + .745, z), (a, .02, b), mat=M_, color=col((2.4, 1.9, 1.45)), b=.006); M.tabla((x, F_ + .37, z), (.035, .36, .035), mat='Herreria', color=NE_, b=.004); M.tabla((x, F_ + .02, z), (.24, .015, .24), mat='Herreria', color=NE_, b=.006)
def rot_(M, c, w, h, uv, R=np.eye(3)):
    a0, b0, a1, b1 = np.array(uv) / 1024; P = np.array([(-w, -h, 0), (w, -h, 0), (w, h, 0), (-w, h, 0)]); M.pon('Rotulo petra', P @ R.T + np.array(c, float), np.tile(R @ [0, 0, 1.], (4, 1)), [(a0, b1), (a1, b1), (a1, b0), (a0, b0)], 1., [[0, 1, 2], [0, 2, 3]])
def barra(M):
    """Cuerpo verde del fondo, barra de preparación, vitrina y máquina de espresso."""
    X0, X1, Z = -1.75, 3.55, ZF - .95; y1 = F_ + 2.42; k = .30; L = X1 - X0 - k
    def F(u, t): s = u * (L + np.pi / 2 * k); q = np.clip((np.pi / 2 * k - s) / k, 0, np.pi / 2); return np.stack([np.where(s < np.pi / 2 * k, X0 + k - k * np.sin(q), X0 + k + s - np.pi / 2 * k), F_ + (y1 - F_) * t, np.where(s < np.pi / 2 * k, Z - k + k * np.cos(q), Z)], 1)
    M.malla('Verde trailer', F, 50, 6, uv=lambda u, t, P: np.stack([u * 3.3, t * 1.5], 1), color=U); M.tabla((X0, (F_ + y1) / 2, Z - 1.0), (.012, (y1 - F_) / 2, .72), mat='Verde trailer', color=U)
    zt = Z + .012; T = lambda a, b: M.viga(a, b, .05, .02, mat=M_, color=col((1.3, .95, .75)))
    for y in (F_ + 1.05, F_ + 2.18): T((X0 + .9, y, zt), (X1, y, zt))
    for x in (X0 + .9, .55, 2.45): T((x, F_ + 1.05, zt), (x, F_ + 2.18, zt))
    rot_(M, (1.5, F_ + 1.66, zt + .01), .90, .36, (0, 0, 1024, 400)); rot_(M, (3.0, F_ + 1.62, zt + .05), .27, .38, (0, 400, 500, 1024)); M.tabla((3.0, F_ + 1.62, zt + .03), (.29, .40, .01), mat='Suelto', color=srgb(.35, .28, .22), b=.004)
    M.tabla((-.25, F_ + 1.58, zt + .05), (.04, .09, .04), mat='Herreria', color=NE_, b=.01); M.torno([(0, 0), (.045, .02), (.06, .14), (.03, .18), (0, .2)], (-.25, F_ + 1.42, zt + .15), 10, 'Foco', U); M.tubo([(-.25, F_ + 1.60, zt + .05), (-.25, F_ + 1.68, zt + .12), (-.25, F_ + 1.60, zt + .15)], .01, 6, 'Herreria', NE_)
    zb = ZF - .18; greca(M, 'Lamina lisa', lambda s: (-.55 + s, zb, 0, 1), 3.9, lambda s: (F_, F_ + 1.0), 23, paso=.12, prof=.02, color=.9); M.tabla((1.4, F_ + 1.03, zb - .30), (2.05, .03, .40), mat='Cubierta', color=(1.6, 1.35, 1.15), b=.01); M.tabla((-.55, F_ + .5, zb - .3), (.02, .5, .30), mat='Panel cafe', color=U)
    y = F_ + 1.06; I_ = lambda c, h, m='Inox', k_=1., R=np.eye(3): M.tabla(c, h, R, 0, m, color=np.ones(3) * k_ if m == 'Inox' else k_, b=.008); x = 2.35; z = zb - .28   # máquina de dos grupos
    for a in (-.36, .36):
        for b in (-.18, .18): M.torno([(0, 0), (.022, 0), (.018, .07), (0, .07)], (x + a, y, z + b), 8, 'Inox', U)
    I_((x, y + .10, z), (.42, .035, .25)); I_((x, y + .30, z + .05), (.42, .17, .15)); I_((x, y + .44, z - .02), (.43, .045, .25)); I_((x, y + .44, z + .225), (.40, .035, .01), 'Suelto', srgb(.50, .07, .06)); I_((x, y + .145, z - .12), (.38, .008, .11), 'Herreria', NE_)
    for b in (-.27, .0, .27): I_((x + b, y + .37, z - .15), (.05, .05, .06)) if b else None
    for b in (-.27, .27): M.torno([(0, 0), (.038, 0), (.040, .035), (0, .035)], (x + b, y + .285, z - .15), 12, 'Inox', U); M.tubo([(x + b, y + .30, z - .17), (x + b, y + .285, z - .34)], .013, 7, 'Herreria', NE_); M.tubo([(x + b * 1.45, y + .42, z - .2), (x + b * 1.5, y + .30, z - .27), (x + b * 1.5, y + .16, z - .25)], .007, 6, 'Inox', U)
    for i in range(9): M.torno([(0, 0), (.022, 0), (.036, .055), (.032, .055), (.02, .01), (0, .01)], (x - .30 + .15 * (i % 5), y + .485, z - .12 + .14 * (i // 5)), 10, 'Suelto', srgb(.92, .91, .88))
    for b in (.62,): I_((x + b, y + .16, z), (.07, .16, .11), 'Herreria', NE_); M.torno([(0, 0), (.04, 0), (.085, .17), (.085, .19), (0, .2)], (x + b, y + .32, z), 14, 'Vidrio ventana', U)      # molino
    x = .55; I_((x, y + .03, z), (.42, .03, .26), 'Herreria', NE_)                     # vitrina de repostería
    for yy in (.22, .40): I_((x, y + yy, z), (.40, .006, .24), 'Inox')
    I_((x, y + .58, z), (.42, .015, .26), 'Herreria', NE_); [I_((x + a * .41, y + .31, z + b * .25), (.01, .27, .01), 'Herreria', NE_) for a in (-1, 1) for b in (-1, 1)]; I_((x, y + .31, z + .25), (.40, .26, .003), 'Vidrio ventana', 1.); g = M.r
    for i in range(14): M.torno([(0, 0), (.045, 0), (.052, .03), (.03, .055), (0, .06)], (x - .32 + .105 * (i % 7), y + (.065 if i < 7 else .23), z + g.uniform(-.08, .12)), 9, 'Suelto', [srgb(.62, .40, .20), srgb(.34, .20, .13), srgb(.78, .58, .34)][i % 3])
    for i in range(3): M.torno([(0, 0), (.05, 0), (.05, .15), (.02, .19), (.02, .21), (0, .21)], (-.15 + .13 * i, y, z), 10, 'Suelto', [srgb(.30, .18, .12), srgb(.66, .48, .26), srgb(.82, .78, .70)][i])
def craneo(M, c, g=0., s=1.):
    """Cráneo de res con cuernos."""
    K = Edificio(2); H = srgb(.80, .75, .66); t = np.array([0, .12, .25, .42, .62, .82, 1.]); w = np.array([.04, .115, .135, .085, .062, .070, .02]); h = np.array([.04, .085, .10, .075, .055, .045, .015])
    K.malla('Suelto', lambda u, q: np.stack([np.interp(q, t, w) * np.cos(u * 2 * np.pi), .20 - .52 * q, np.interp(q, t, h) * np.sin(u * 2 * np.pi)], 1), 16, 14, color=H); K.malla('Suelto', lambda u, q: np.stack([np.interp(q, t, w) * np.cos(u * 2 * np.pi), .20 - .52 * q, np.interp(q, t, h) * np.sin(u * 2 * np.pi)], 1), 16, 14, color=H, inv=True)
    for a in (1, -1): K.torno([(0, 0), (.032, 0), (.036, .012), (0, .014)], (a * .085, .065, .065), 10, 'Suelto', srgb(.16, .13, .11), R=rot('x', 80)); K.tubo([(a * .09, .17, 0), (a * .22, .19, .02), (a * .32, .27, .05), (a * .34, .40, .06)], [.034, .030, .020, .004], 9, 'Suelto', srgb(.34, .29, .24))
    K.tabla((0, -.20, .055), (.014, .06, .01), mat='Suelto', color=srgb(.20, .16, .13), b=.004); M.suma(K, rot('y', g) * s, c)
def contexto(M):
    q = np.linspace(0, 1, 40); x = .95 + 2.95 * q; y = F_ + 2.63 + .24 * np.sin(np.pi * q) ** 1.5 - .05 * np.cos(4 * np.pi * q); z = .24; I = (.05, .052, .055)      # perchero de herrería
    M.tubo([(a, b, z) for a, b in zip(x, y)], .016, 7, 'Herreria', I)
    for s, e in ((-1, 0), (1, -1)): a = np.linspace(0, 8., 26); R_ = .075 * (1 - .8 * a / 8); M.tubo([(x[e] + s * .0 + s * R_[i] * np.sin(a[i]), y[e] + .075 - R_[i] * np.cos(a[i]), z) for i in range(26)], .012, 6, 'Herreria', I)
    for k in range(2, 38, 3): a, b = x[k], y[k]; M.tubo([(a, b, z), (a, b - .06, z + .005), (a + .012, b - .085, z + .03), (a + .02, b - .065, z + .055)], .006, 5, 'Herreria', I)
    M.tubo([(1.7, y[10], z), (1.7, y[10], .1)], .01, 5, 'Herreria', I); M.tubo([(3.2, y[30], z), (3.2, y[30], .1)], .01, 5, 'Herreria', I)
    def serie(a, b, n, cae=.10):
        a, b = np.array(a, float), np.array(b, float); t = np.linspace(0, 1, 21); p = a + (b - a) * t[:, None]; p[:, 1] -= cae * 4 * t * (1 - t); M.tubo([tuple(c) for c in p], .006, 5, 'Herreria', NE_)
        for k in range(n): s = (k + .5) / n; c = a + (b - a) * s - [0, cae * 4 * s * (1 - s), 0]; M.torno([(0, 0), (.018, 0), (.018, -.07), (0, -.07)][::-1], tuple(c), 8, 'Herreria', NE_); M.torno([(0, -.165), (.022, -.155), (.030, -.125), (.022, -.09), (.014, -.07), (0, -.07)], tuple(c), 10, 'Foco', U)
    yb = F_ + 2.60; serie((.1, yb, -.05), (4.1, yb, -.05), 5, .03); serie((.1, yb, -.2), (4.1, yb, -2.3), 5); serie((4.1, yb, -2.4), (.1, yb, -4.6), 5); serie((.1, yb, -4.7), (4.1, yb, -6.9), 5); serie((-.1, yb - .1, -.3), (-2.2, F_ + 2.05, -2.3), 3, .05); serie((-2.2, F_ + 2.05, -2.4), (-.1, yb - .1, -4.6), 3, .05)
    rot_(M, (XC, F_ + 1.72, .09), .21, .115, (500, 400, 1024, 680)); M.tabla((XC, F_ + 1.72, .082), (.215, .12, .006), mat='Suelto', color=srgb(.25, .19, .15), b=.003)
    for x in (4.38, 4.72): v(M, (x, F_ + .98, .26), (x, F_ + 2.62, .16), .09, .05, (1.9, 1.7, 1.4))                                                    # escalerita de adorno
    for k in range(5): M.tubo([(4.33, F_ + 1.16 + .31 * k, .25 - .019 * k), (4.77, F_ + 1.18 + .31 * k, .25 - .019 * k)], .017, 7, M_, col((2., 1.7, 1.4)))
    craneo(M, (4.45, F_ + .78, .22), 10, .85); craneo(M, (XI - .55, .95, .32), -12, 1.15); greca(M, 'Lamina azulada', lambda s: (XI - 1.5 + s, .16, 0, 1), 1.35, lambda s: (-.3, .98 + .06 * np.sin(s * 3)), 29, color=.85)
    for x, z in ((-1.25, -1.35), (-1.25, -3.3), (-1.25, -5.3)): mesa(M, x, z); silla(M, x - .15, z + .62, 180 + M.r.uniform(-12, 12)); silla(M, x + .1, z - .62, M.r.uniform(-12, 12))
    silla(M, .55, -.95, 250); silla(M, .62, -2.9, 275); K = (.20, .12, .08)
    for z in (-.9, -2.0, -3.4, -4.5): M.torno([(0, 0), (.17, 0), (.18, .03), (.16, .06), (0, .06)], (3.0, F_ + .70, z), 16, 'Suelto', srgb(.45, .28, .18)); M.torno([(0, 0), (.20, 0), (.19, .02), (.03, .035), (.025, .70), (0, .70)], (3.0, F_, z), 14, 'Herreria', NE_)         # bancos altos
    M.tabla((-.0, F_ + 1.55, -1.2), (.015, .20, .17), mat='Suelto', color=srgb(.50, .40, .18), b=.01); M.tubo([(-.0, F_ + 1.75, -1.2), (0, F_ + 2.4, -1.2)], .005, 4, 'Herreria', NE_); [M.tabla((g * .017, F_ + 1.55, -1.2), (.002, .16, .13), mat='Inox', color=U, b=.0005) for g in (1, -1)]
    r = M.r; az = [srgb(.42, .58, .58), srgb(.36, .52, .53), srgb(.48, .64, .62)]; mac = []                                                                # macizo azul al frente
    for i in range(46): x, z, h = r.uniform(XI - .1, .10), r.uniform(.40, 1.35), r.uniform(.22, .62); M.tubo([(x, 0, z), (x + .03, h, z)], .012, 5, 'Gris viejo', (.5, .48, .42)); roseta(M, (x + .03, h, z), r.uniform(.19, .27), 64, az[i % 3], .11, 1.0, 100 + i)
    follaje(M, [(r.uniform(XI - .2, .25), .10 + r.uniform(0, .10), r.uniform(.5, 1.9)) for _ in range(34)], 46, .05, VERDE, .17)
    M.torno([(0, 0), (.25, 0), (.31, .22), (.325, .42), (.31, .62), (.26, .84), (0, .84)], (XI - .95, 0, 1.0), 22, M_, col((1.6, 1.2, .95)), ang=50); [M.torno([(R_ - .002, 0), (R_ + .006, 0), (R_ + .006, .05), (R_ - .002, .05)], (XI - .95, yy, 1.0), 22, 'Herreria', (.10, .10, .10)) for yy, R_ in ((.10, .283), (.27, .318), (.55, .320), (.72, .292))]
def petra():
    E = Edificio(12); estructura(E); piso(E); barandas(E); jardin(E); barra(E); contexto(E); return Edificio(1).suma(E, t=(-.9, 0, 3.0))
PLANTAS = {'cafe-petra': [['lavanda', 0, -4.3, 0, 1.0, .8, 0], ['lavanda', 1, -4.4, 0, -.4, .8, 90], ['formio', 0, -4.3, 0, -2.0, .5, 40]]}
if __name__ == '__main__':
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True); k = 'cafe-petra'; M = petra(); n = exportar(out / f'{k}.glb', M, {m: q for m, q in MATS.items() if m in M.g}); h = max(q[0][:, 1].max() for L in M.g.values() for q in L)
    (out / 'ficha.json').write_text(json.dumps({k: dict(heightM=round(float(h), 3), personas=0, tris=n, plantas=PLANTAS[k])})); print(k, round(float(h), 2), n, 'triángulos', (out / f'{k}.glb').stat().st_size // 1024, 'K', set(M.g) - set(MATS))
