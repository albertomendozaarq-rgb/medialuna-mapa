"""Cuartos del spa: dos bóvedas de cascarón en silla de montar, con punta trasera. Uso: python3 tools/edificios/spa.py salida
Medidas deducidas de fotos y video de dron (puerta 2.05 m, auto 4.45 m). Frente en +Z, arco frontal en z = 0."""
from base import *
from PIL import ImageDraw, ImageFont
from scipy.interpolate import CubicSpline
W, LADO, PUNTA, G = 1.92, 4.0, 6.6, .065            # medio ancho, costado, fondo hasta la punta, grueso
ALTO = CubicSpline([-PUNTA, -5.0, -3.3, -1.5, 0], [2.98, 2.62, 2.40, 2.60, 3.10]); MURO = -.62
ANCHO = CubicSpline([-PUNTA, -4.0, -2.2, 0], [1.92, 1.90, 1.84, 1.92])
fin = lambda x: -PUNTA + (PUNTA - LADO) * np.clip(np.abs(x) / W, 0, 1)
def perfil(a, z, d=0.):
    """a ∈ [−π/2, π/2]: punto (x, y) de la sección; d la mete hacia adentro."""
    w, h = ANCHO(z) - .07 - d, ALTO(z) - d; c, s = np.cos(a), np.sin(a); n = 2 / 2.36; return np.sign(s) * (w * np.abs(s) ** n + .07 * (1 - c) ** 3), h * np.abs(c) ** n
_a = np.linspace(0, np.pi / 2, 400)
def techo(x, z, d=G): X, Y = perfil(_a, np.full(400, z), d); return float(np.interp(abs(x), X, Y))
BLANCO = jpg(np.ones((8, 8, 3)), 90)
def fuente(n, t): return ImageFont.truetype(f'/usr/share/fonts/truetype/{n}.ttf', t)
TAB, CAS, MAD, CON = tabique(), cascaron(), tablon(), concreto()
LETREROS = ['Spa', 'Masaje', 'Faciales', 'Aromaterapia', 'Reflexología', 'Exfoliación', 'Reiki']
def atlas():
    """Columna de letreros claros y, abajo, la placa oscura de la recepción."""
    im = Image.new('RGB', (512, 1024)); u, v = rejilla(512, 1024); veta = est(pf(u, v, 4, 90, 4, 3)); im = Image.fromarray((np.clip(np.array([.80, .64, .42]) * (1 + .07 * veta)[..., None], 0, 1) * 255).astype(np.uint8)); d = ImageDraw.Draw(im)
    for k, t in enumerate(LETREROS): d.text((256, 64 + 128 * k), t, font=fuente('liberation/LiberationSerif-BoldItalic', 78 if len(t) < 9 else 66), fill=(58, 36, 24), anchor='mm')
    d.rectangle((0, 896, 512, 1024), fill=(26, 24, 26)); d.text((256, 960), 'RECEPCIÓN SPA', font=fuente('liberation/LiberationSansNarrow-Bold', 66), fill=(226, 224, 216), anchor='mm'); return jpg(np.asarray(im) / 255., 88)
def mampara_tex():
    w, h = 1536, 680; u, v = rejilla(w, h); n = 30; f = np.floor(u * n).astype(int); r = np.random.default_rng(8); veta = est(pf(u * 1.0, v, 200, 2, 4, 6)); b = (np.array([.205, .150, .125]) * (1 + .16 * veta + r.uniform(-.14, .14, n + 1)[f])[..., None]); e = np.abs(u * n % 1 - .5) * 2; b *= np.where(e > .94, .35, 1)[..., None]; im = Image.fromarray((np.clip(b, 0, 1) * 255).astype(np.uint8)); d = ImageDraw.Draw(im)
    for o, c in ((3, (78, 60, 52)), (0, (12, 8, 7))):
        d.text((960 + o, 400 + o), 'Spa', font=fuente('liberation/LiberationSerif-Italic', 300), fill=c, anchor='mm'); t = np.linspace(0, 2 * np.pi, 80); R = 118
        q = [(600 + o + R * np.sin(a) * np.sin(a / 2) ** 1.4, 400 + o - 1.45 * R * np.cos(a)) for a in t]; d.line(q, fill=c, width=13, joint='curve'); q = [(600 + o + 62 * np.sin(a) * np.sin(a / 2) ** 1.4, 455 + o - 82 * np.cos(a)) for a in t[12:60]]; d.line(q, fill=c, width=9, joint='curve')
    return jpg(np.asarray(im) / 255., 88)
MATS = {'Cascaron rojo': dict(tex=CAS, rug=.72, dos=True), 'Tabique recocido': dict(tex=TAB, rug=.95), 'Tablon oscuro': dict(tex=MAD, rug=.75), 'Concreto': dict(tex=CON, rug=.95), 'Herreria': dict(tex=(BLANCO, None), color=(.045, .035, .032), metal=.5, rug=.55), 'Ventana blanca': dict(tex=(BLANCO, None), color=(.82, .84, .84), rug=.4), 'Vidrio ventana': dict(color=(.05, .07, .08), rug=.06, alfa=.5), 'Fondo': dict(tex=(BLANCO, None), color=(.02, .018, .017), rug=1), 'Cortina': dict(tex=(BLANCO, None), color=(.62, .62, .58), rug=.95, dos=True), 'Terracota': dict(tex=(BLANCO, CON[1]), rug=.85), 'Letrero': dict(tex=(atlas(), None), rug=.7), 'Mampara': dict(tex=(mampara_tex(), None), rug=.8), 'Suelto': dict(tex=(BLANCO, None), rug=.8, dos=True), 'Tierra': dict(tex=(CON[0], CON[1]), color=(.11, .075, .05), rug=1)}
def lamina(M):
    """Cascarón: cara exterior hasta la proa, vuelo interior, canto y cejas."""
    def F(u, v): a = (u - .5) * np.pi; x0 = perfil(a, np.zeros_like(a))[0]; z = fin(x0) * (1 - v) * 1. ; x, y = perfil(a, z); return np.stack([x, y, z], 1)
    us = .5 + .5 * np.sin(np.linspace(-np.pi / 2, np.pi / 2, 73)) * .35 + np.linspace(-.5, .5, 73) * .65
    def col(U, V, P, N):
        r = est(pf(np.mod(P[:, 0] / 5 + .5, 1), np.mod(-P[:, 2] / 7, 1), 5, 7, 4, 3)); polvo = np.clip((np.abs(N[:, 1]) - .55) * 1.5 + .16 * r, 0, .55)[:, None]; pie = np.clip(1 - P[:, 1] / .35, 0, 1)[:, None] * .25; return (np.array([1., 1., 1.]) * (1 - polvo) + np.array([.92, .98, .86]) * .78 * polvo) * (1 - pie)
    uv = lambda U, V, P: np.stack([-P[:, 2] / 2.4, (U - .5) * 6.6 / 2.4], 1); M.malla('Cascaron rojo', F, 72, 44, uv, col, us=us)
    def I(u, v): a = (u - .5) * np.pi; z = (MURO - .05) * (1 - v); x, y = perfil(a, z, G); return np.stack([x, y, z], 1)
    M.malla('Cascaron rojo', I, 56, 5, lambda U, V, P: np.stack([-P[:, 2] / 2.4, U * 6.2 / 2.4], 1), .72, inv=True)
    def tira(d0, z0, d1, z1, c=.95, z=0.): M.malla('Cascaron rojo', lambda u, v: np.stack([*perfil((u - .5) * np.pi, np.zeros_like(u), d0 * (1 - v) + d1 * v), z0 * (1 - v) + z1 * v], 1), 64, 1, lambda U, V, P: np.stack([V * .04, U * 2.6], 1), c)
    tira(-.035, .035, G + .01, .035, .9); tira(-.035, -.05, -.035, .035, 1.); tira(0, -.05, -.035, -.05, .8); tira(G + .01, .035, G + .01, -.03, .7)
    for z in (-1.55, -2.55, -3.6):                                                        # uniones de la lámina
        q = np.array([(*perfil(a, np.array(z), -.003), z) for a in np.linspace(-np.pi / 2, np.pi / 2, 50)], float); M.tubo(q, .0065, 5, 'Cascaron rojo', (.72, .70, .70), tapas=False)
def proa(M):
    """Dos muros diagonales que se juntan en la punta, con ceja de acero sobre el borde."""
    L = np.hypot(W, PUNTA - LADO); ang = np.degrees(np.arctan2(PUNTA - LADO, W))
    for s in (1, -1):
        N = Edificio(3); h = lambda l, d=G: techo(W * l / L, -PUNTA + (PUNTA - LADO) * l / L, d) if l < L - .02 else 0.
        H = lambda x: h(x * s) if x * s > 0 else h(0.)
        a, b = (0, L) if s > 0 else (-L, 0); van = [(s * .95 - .32, s * .95 + .32, 1.62, 2.10)] if s > 0 else []
        N.muro('Tabique recocido', 0, 1, a, b, H, van, fondo=.14, base=-.55, color=lambda x, y: .80 + .2 * min(y / .5, 1))
        if van: ventana(N, *van[0], -.08)
        l = np.linspace(0, L - .03, 46); y = np.array([h(k, 0) for k in l]); q = np.stack([s * l, y, 0 * l], 1); t = unit(np.gradient(q, axis=0)); n = np.stack([-t[:, 1], t[:, 0], 0 * l], 1) * s; n = np.where((n[:, 1] < 0)[:, None], -n, n); A, B, C = q + n * .02 + [0, 0, .03], q - n * .10 + [0, 0, .03], q + n * .02 + [0, 0, -.05]
        for P, Q, nn in ((A, B, np.array([0, 0, 1.])), (A, C, None)):
            V = np.vstack([P, Q]); k = len(l); I = np.array([[j, j + 1, j + k + 1, j, j + k + 1, j + k] for j in range(k - 1)]).reshape(-1, 3); NN = np.tile(nn, (2 * k, 1)) if nn is not None else np.vstack([n, n]); w = np.cross(V[I[0][1]] - V[I[0][0]], V[I[0][2]] - V[I[0][0]]); N.pon('Cascaron rojo', V, NN, V[:, :2] / 2.4, .78, I if w @ NN[I[0][0]] > 0 else I[:, ::-1])
        # el muro local mira a +Z; se gira para mirar hacia afuera y atrás
        d = np.array([s * W, 0, PUNTA - LADO]) / L * s; z = np.array([s * (PUNTA - LADO), 0, -W]) / L; x = np.cross([0, 1, 0], z); R = np.stack([x, [0, 1, 0], z], 1); K = R
        if (x @ d) < 0: N.g = {m: [(p * [-1, 1, 1], n_ * [-1, 1, 1], u, c, i[:, ::-1]) for p, n_, u, c, i in Lq] for m, Lq in N.g.items()}
        M.suma(N, K, (0, 0, -PUNTA))
    M.tubo([(0, -.55, -PUNTA - .01), (0, ALTO(-PUNTA) - .04, -PUNTA - .01)], .03, 6, 'Concreto', (.8, .78, .75))
def ventana(M, xa, xb, ya, yb, z, cortina=True):
    w = .026; blanco = 'Ventana blanca'; cx, cy = (xa + xb) / 2, (ya + yb) / 2; c = (1, 1, 1)
    for y in (ya + w / 2, yb - w / 2): M.tabla((cx, y, z), ((xb - xa) / 2, w / 2, .03), mat=blanco, color=c, b=.003)
    for x in (xa + w / 2, xb - w / 2): M.tabla((x, cy, z), (w / 2, (yb - ya) / 2, .03), mat=blanco, color=c, b=.003)
    for k, (x0, x1, q) in enumerate(((xa + w, cx + .015, .012), (cx - .015, xb - w, -.012))):
        for y in (ya + w + .012, yb - w - .012): M.tabla(((x0 + x1) / 2, y, z + q), ((x1 - x0) / 2, .013, .009), mat=blanco, color=c, b=.002)
        for x in (x0 + .012, x1 - .012): M.tabla((x, cy, z + q), (.013, (yb - ya) / 2 - w, .009), mat=blanco, color=c, b=.002)
        M.tabla(((x0 + x1) / 2, cy, z + q), ((x1 - x0) / 2, (yb - ya) / 2 - w, .002), mat='Vidrio ventana', color=c, b=.0005)
    if cortina: q = np.linspace(xa, cx + .06, 22); M.malla('Cortina', lambda u, v: np.stack([xa + (cx + .06 - xa) * u, ya + (yb - ya) * v, z - .07 + .012 * np.sin(u * 46)], 1), 40, 1, color=(1, 1, 1))
    M.tabla((cx, cy, z - .32), ((xb - xa) / 2 + .1, (yb - ya) / 2 + .1, .005), mat='Fondo', color=c)
def cuarto(recepcion=False, seed=5):
    M = Edificio(seed); lamina(M); proa(M); z = MURO; P, V = (.14, 1.00, 0, 2.06), (-1.16, -.36, 1.12, 1.76); a = W - .09
    M.muro('Tabique recocido', z, 1, -a, a, lambda x: techo(x, z, G - .005), [(*P[:2], -.3, P[3]), V], fondo=.16, base=-.4, color=lambda x, y: (.84 + .16 * min(y / .4, 1)) * (.80 + .2 * min((techo(x, z) - y) / .35 + .2, 1)))
    M.tabla((0, .045, z + .05), (W - .12, .045, .05), mat='Terracota', color=(.30, .09, .05), b=.008)            # zoclo de barro
    # puerta entablada, marco y poste central hasta el arco
    for x in (P[0] + .03, P[1] - .03): M.viga((x, 0, z - .02), (x, 2.06, z - .02), .07, .13, mat='Tablon oscuro', color=(.8, .8, .8))
    M.viga((P[0], 2.03, z - .02), (P[1], 2.03, z - .02), .07, .13, mat='Tablon oscuro', color=(.8, .8, .8)); n = 7; w = (P[1] - P[0] - .12) / n
    for k in range(n): M.viga((P[0] + .06 + w * (k + .5), .02, z - .06), (P[0] + .06 + w * (k + .5), 2.0, z - .06), w - .004, .035, mat='Tablon oscuro', color=(.9, .9, .9))
    M.viga((P[0] - .035, 0, z + .005), (P[0] - .035, techo(P[0] - .035, z), z + .005), .075, .05, mat='Tablon oscuro', color=(.75, .75, .75))
    M.torno([(0, 0), (.022, 0), (.024, .03), (.014, .045), (.03, .06), (.028, .085), (0, .09)], (P[0] + .11, 1.0, z - .045), 16, 'Herreria', (4, 4, 4), R=rot('x', 90))
    M.tabla((.57, .006, z + .55), (.30, .006, .20), mat='Suelto', color=(.05, .04, .04))                          # tapete
    cx, cy = (V[0] + V[1]) / 2, (V[2] + V[3]) / 2
    for y in (V[2] - .03, V[3] + .03): M.viga((V[0] - .06, y, z + .004), (V[1] + .06, y, z + .004), .06, .05, mat='Tablon oscuro', color=(.9, .9, .9))
    for x in (V[0] - .03, V[1] + .03): M.viga((x, V[2], z + .004), (x, V[3], z + .004), .06, .05, mat='Tablon oscuro', color=(.9, .9, .9))
    ventana(M, *V, z - .05)
    # farol
    x, y, H = -.10, 2.10, 'Herreria'; M.torno([(0, 0), (.045, 0), (.045, .012), (.02, .02), (0, .02)], (x, y, z), 14, H, (1, 1, 1), R=rot('x', 90)); M.tubo([(x, y, z + .01), (x, y - .03, z + .07), (x, y + .02, z + .13), (x, y + .06, z + .13)], .009, 7, H, (1, 1, 1))
    M.torno([(0, .0), (.03, .0), (.035, .012), (.04, .016)], (x, y + .05, z + .13), 6, H, (1, 1, 1)); M.torno([(.038, .016), (.058, .17)], (x, y + .05, z + .13), 6, 'Cortina', (1, .92, .7)); M.torno([(.072, .17), (.06, .19), (.03, .225), (.012, .235), (.01, .26), (0, .262)], (x, y + .05, z + .13), 6, H, (1, 1, 1))
    for k in range(6): a_ = k * np.pi / 3; M.tubo([(x + .039 * np.cos(a_), y + .066, z + .13 + .039 * np.sin(a_)), (x + .06 * np.cos(a_), y + .22, z + .13 + .06 * np.sin(a_))], .004, 5, H, (1, 1, 1))
    if recepcion: placa(M, (.57, 2.165, z + .03), .40, .075, 7)
    else:                                                                                                          # extintor
        x = -1.38; M.torno([(0, 0), (.055, .0), (.058, .02), (.058, .33), (.045, .375), (.018, .39), (.018, .42), (0, .42)], (x, .72, z + .07), 16, 'Suelto', (.55, .02, .02)); M.tubo([(x, 1.13, z + .07), (x + .05, 1.10, z + .10), (x + .06, .92, z + .12)], .009, 6, H, (1, 1, 1)); M.tabla((x, 1.38, z + .008), (.085, .13, .004), mat='Suelto', color=(.70, .03, .03)); M.tabla((x, 1.44, z + .013), (.035, .05, .001), mat='Suelto', color=(.9, .9, .9)); M.tabla((x, 1.29, z + .013), (.06, .012, .001), mat='Suelto', color=(.9, .9, .9))
    return M
def placa(M, c, h, v, k, borde='recto', R=np.eye(3)):
    """Tablero con el renglón k del atlas en las dos caras."""
    c = np.array(c, float); pts = {'recto': [(-1, -1), (1, -1), (1, 1), (-1, 1)], 'cola': [(-1, -1), (.94, -1), (1.06, 0), (.94, 1), (-1, 1), (-.9, 0)], 'flecha': [(-.9, -1), (.9, -1), (1.06, 0), (.9, 1), (-.9, 1), (-1.06, 0)], 'suave': [(-.94, -1), (.94, -1), (1.02, -.5), (1.02, .5), (.94, 1), (-.94, 1), (-1.02, .5), (-1.02, -.5)]}[borde]; q = np.array(pts); n = len(q)
    for g in (1, -1): P = np.stack([q[:, 0] * h, q[:, 1] * v, np.full(n, g * .009)], 1); U = np.stack([.5 + g * q[:, 0] * .46, (k + .5 - q[:, 1] * .46) / 8], 1); M.pon('Letrero', P @ R.T + c, np.tile(R @ [0, 0, g], (n, 1)), U, 1., np.array([[0, j, j + 1][::g] for j in range(1, n - 1)]))
    for j in range(n): a, b = q[j] * [h, v], q[(j + 1) % n] * [h, v]; nn = unit(np.array([b[1] - a[1], a[0] - b[0], 0])); P = np.array([(*a, -.009), (*b, -.009), (*b, .009), (*a, .009)]); M.pon('Letrero', P @ R.T + c, np.tile(R @ nn, (4, 1)), np.tile([.03, (k + .5) / 8], (4, 1)), .6, [[0, 1, 2], [0, 2, 3]])
def letrero():
    M = Edificio(9); H = 'Herreria'; c = (1.2, .9, .8); M.tubo([(0, 0, 0), (0, 2.28, 0)], .034, 10, H, c); M.torno([(0, 0), (.07, 0), (.07, .02), (.045, .03), (.045, .06), (.08, .07), (.08, .085), (0, .11)], (0, 2.26, 0), 12, H, c)
    def rizo(x, y, r, v, g): t = np.linspace(0, v * 2 * np.pi, 34); q = r * (1 - .72 * t / t[-1]); return [(x + g * a * np.cos(b), y + a * np.sin(b), 0) for a, b in zip(q, t)]
    M.tubo([(0, 2.05, 0), (.25, 2.13, 0), (.5, 2.04, 0), (.72, 2.10, 0)], .012, 7, H, c)
    for x, y, r, g in ((.13, 1.96, .085, 1), (.30, 2.02, .075, -1), (.47, 1.95, .08, 1), (.66, 2.03, .07, -1)): M.tubo(rizo(x, y, r, 1.4, g), .010, 6, H, c)
    b = ['cola', 'recto', 'cola', 'suave', 'suave', 'flecha', 'cola']
    for k in range(7):
        y = 1.72 - .235 * k; placa(M, (.36, y, 0), .235, .062, k, b[k], rot('z', [4, 3, 5, 2, 3, 2, 0][k]))
        for s in (-.15, .15): M.tubo([(.36 + s, y + .055, 0), (.36 + s, y + .18 if k else 1.95, 0)], .0035, 5, H, (3, 3, 3), tapas=False)
    return M
def mampara(L=4.5, H=1.70):
    """Retirada del conjunto a petición de Albert (se quitará en la realidad); se conserva por si vuelve."""
    M = Edificio(12); a = L / 2 - .46; c = (.85, .85, .85)
    for g in (1, -1): P = np.array([(-a, .05, .02 * g), (a, .05, .02 * g), (a, H - .03, .02 * g), (-a, H - .03, .02 * g)]); M.pon('Mampara', P, np.tile([0, 0, g], (4, 1)), [(0, 1), (1, 1), (1, 0), (0, 0)], 1., [[0, 1, 2], [0, 2, 3]] if g > 0 else [[0, 2, 1], [0, 3, 2]])
    M.viga((-L / 2, H - .02, 0), (L / 2, H - .02, 0), .05, .09, mat='Tablon oscuro', color=c); M.viga((-L / 2, .05, 0), (L / 2, .05, 0), .06, .07, mat='Tablon oscuro', color=c)
    for s in (1, -1):
        for x in (L / 2 - .03, L / 2 - .235, L / 2 - .44): M.viga((s * x, 0, 0), (s * x, H, 0), .055, .08, mat='Tablon oscuro', color=c)
        for x in (L / 2 - .133, L / 2 - .337):
            for k in range(13): M.tabla((s * x, .16 + .118 * k, 0), (.082, .027, .018), rot('z', 38 if (k % 2) else -38), 0, 'Tablon oscuro', color=c)
    return M
def maceta(r=.26, h=.42, c=(.30, .105, .055)):
    M = Edificio(4); M.torno([(0, 0), (r * .62, 0), (r * .80, h * .16), (r * 1.02, h * .50), (r * .96, h * .74), (r * .80, h * .88), (r * .90, h * .96), (r * .92, h), (r * .80, h), (r * .74, h * .9)], n=28, mat='Terracota', color=c, ang=50); M.torno([(r * .76, h * .9), (0, h * .92)], n=18, mat='Tierra', color=(1, 1, 1)); return M
def follaje(M, centros, n, tam, paleta, r, normales=None, flor=None, aplasta=1.):
    """Hojas sueltas de cinco lados alrededor de cada centro (o pegadas a una superficie)."""
    rg = np.random.default_rng(int(abs(centros[0][0] * 91 + centros[0][2] * 57 + n)) + 3); P, N, C, I = [], [], [], []
    for q, c in enumerate(centros):
        for k in range(n):
            d = unit(rg.normal(size=3)); d[1] = abs(d[1]) if normales is None else d[1]; R = r * rg.uniform(.55, 1) ** .5; o = np.array(c, float) + d * [R, R * aplasta, R] if normales is None else np.array(c, float) + d * r; nn = d if normales is None else unit(np.array(normales[q]) + .5 * rg.normal(size=3)); t = unit(np.cross(nn, rg.normal(size=3))); b = np.cross(nn, t); s = tam * rg.uniform(.7, 1.25); col = np.array(paleta[rg.integers(len(paleta))]) * rg.uniform(.75, 1.2) * (.55 + .45 * R / r if normales is None else 1)
            if flor and rg.random() < flor[1]: col = np.array(flor[0]) * rg.uniform(.8, 1.2); s *= .75
            j = len(P); P += [o - t * s, o - t * s * .1 + b * s * .5 + nn * s * .10, o + t * s * .9, o - t * s * .1 - b * s * .5 + nn * s * .10]; N += [nn] * 4; C += [col * .8, col, col * 1.1, col]; I += [(j, j + 1, j + 2), (j, j + 2, j + 3)]
    M.pon('Suelto', np.array(P), np.array(N), np.zeros((len(P), 2)), np.array(C), np.array(I)[:, ::-1])
VERDE = [(.075, .14, .030), (.10, .18, .045), (.14, .20, .05), (.055, .10, .03)]; OTONO = [(.09, .13, .03), (.20, .10, .035), (.24, .075, .03), (.13, .14, .04)]; ROSA = ((.72, .02, .16), .55)
def enredadera(M, x0, lado, z0, alto, seed, t=(0, 0, 0)):
    """Guía que trepa por el cascarón, pegada a su curva."""
    r = np.random.default_rng(seed); C, N = [], []; a = np.pi / 2 * .98; z = z0
    while a > np.pi / 2 - alto:
        x, y = perfil(np.array(a * lado), np.array(z), -.03); x1, y1 = perfil(np.array((a - .02) * lado), np.array(z), -.03); n = unit(np.array([(y1 - y) * lado, -(x1 - x) * lado, 0.])); n = n if n[0] * lado >= -.2 and n[1] >= -.1 else -n; C.append((float(x) + t[0], float(y) + t[1], z + t[2])); N.append(n); a -= .042; z += r.normal() * .09
    follaje(M, C, 9, .062, OTONO, .10, N); M.tubo(np.array(C), .008, 5, 'Suelto', (.16, .11, .07), tapas=False)
def conjunto():
    M = Edificio(1); y = .16; A, B = (2.9, .35), (-2.9, 0.)
    M.suma(cuarto(True, 5), t=(A[0], y, A[1])).suma(cuarto(False, 6), t=(B[0], y, B[1]))
    # andador de concreto y lengüeta de acceso (contorno tomado del video de dron)
    M.losa('Concreto', [(-5.6, -4.6), (-5.6, 1.15), (4.7, 1.25), (4.7, 2.60), (5.75, 2.65), (6.25, 2.25), (6.40, 1.2), (6.28, 0), (5.65, -.75), (5.55, -4.6)], -.55, y, 2.0, .80); M.losa('Concreto', [(-6.0, -.1), (-6.0, 1.10), (-5.55, 1.10), (-5.55, -.1)], -.5, y - .08, 2., .78)
    # jardinera con bordillo de tabique
    from scipy.interpolate import splprep, splev
    q = np.array([(-5.75, 1.10), (-6.10, 1.35), (-5.95, 2.0), (-5.1, 2.60), (-3.6, 2.52), (-2.2, 2.48), (-1.0, 2.75), (.4, 2.80), (1.5, 2.62), (2.7, 2.66), (4.68, 2.78)]); t, _ = splprep(q.T, s=0); b = np.array(splev(np.linspace(0, 1, 90), t)).T
    M.losa('Tierra', [*b[::3], (4.68, 2.72), (4.68, 1.22), (-5.6, 1.14)], -.45, .10, 1.2, (1, 1, 1)); d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(b, axis=0), axis=1))]); r = np.random.default_rng(3)
    for h, fase in ((-.06, 0), (.035, .11), (.13, .04)):
        for l in np.arange(fase, d[-1] - .1, .232):
            p0, p1 = [np.array([np.interp(l + e, d, b[:, j]) for j in (0, 1)]) for e in (0, .218)]; m = (p0 + p1) / 2; g = np.degrees(np.arctan2(-(p1 - p0)[1], (p1 - p0)[0])); M.tabla((m[0], h, m[1]), (.107, .042, .062), rot('y', g + r.normal() * 2), 0, 'Suelto', color=np.array([(.30, .15, .10), (.36, .22, .15), (.42, .30, .21), (.24, .13, .10)][r.integers(4)]) * r.uniform(.85, 1.15), b=.008)
    M.suma(letrero(), rot('y', 12), (4.35, y - .05, 1.55))
    # macetas, guías y flores
    def planta(x, z, R=.26, h=.42, n=150, pal=OTONO, flor=None, rr=.34, base=y): M.suma(maceta(R, h), t=(x, base, z)); follaje(M, [(x, base + h + rr * .45, z)], n, .075, pal, rr, flor=flor, aplasta=.85)
    for x, z, R in ((5.12, -3.2, .25), (5.15, -2.4, .27), (5.15, -1.5, .25), (.72, -2.9, .24), (.70, -1.3, .28), (-.78, -2.9, .27), (-.74, -1.7, .29), (-.78, -.7, .25), (-5.12, -2.2, .25), (-5.1, -.9, .25)): planta(x, z, R)
    for x, z, f in ((-4.75, 1.0, ROSA), (-3.8, .95, None), (-3.0, .95, ROSA), (5.3, .15, None), (4.95, 1.0, None)): planta(x, z, .23, .38, 130, VERDE, f, .28)
    for s, x, z, h, k in ((1, 2.9, -2.0, 1.15, 1), (1, 2.9, -2.9, 1.25, 2), (-1, 2.9, -1.5, 1.0, 3), (-1, 2.9, -2.6, 1.3, 4), (1, -2.9, -2.0, .8, 5)): enredadera(M, 0, s, z, h, k, (x, y, A[1] if x > 0 else B[1]))
    for x, z, R in ((-5.3, 2.05, .34), (-4.85, 2.2, .22), (-2.9, 2.2, .2), (.0, 2.45, .26), (2.3, 2.35, .36), (2.75, 2.3, .30), (4.1, 2.2, .40), (4.4, 2.45, .28)): follaje(M, [(x, .09, z)], 330, .038, VERDE[:2], R, flor=((.70, .015, .17), .80), aplasta=.5)
    for x, z, R in ((-3.9, 1.9, .24), (-.6, 1.75, .22), (1.05, 2.2, .24), (3.0, 1.75, .34)): follaje(M, [(x, .10, z)], 240, .05, VERDE, R, aplasta=.5)
    for x in np.linspace(-5.6, 4.3, 14): follaje(M, [(x, .09, 2.15 + .25 * np.sin(x * 2.1))], 60, .05, VERDE, .30, aplasta=.25)
    return M
# plantas de la galería que se integran al conjunto: especie, variante, x, y, z, escala, giro
PLANTAS = {'conjunto-spa': [['agave-atenuado', 0, -1.75, .08, 1.95, .78, 20], ['agave-atenuado', 1, -.15, .08, 2.1, .74, 130], ['agave-atenuado', 2, .75, .08, 1.95, .84, 250], ['agave-atenuado', 0, 1.95, .08, 2.0, .72, 300], ['arbusto', 1, 3.25, .05, 1.95, .62, 40], ['arbusto', 2, 3.95, .05, 1.95, .55, 160], ['agave-atenuado', 1, 2.75, .08, 2.15, .6, 80]]}
TODO = {'cuarto-cascaron-recepcion': lambda: cuarto(True), 'cuarto-cascaron': lambda: cuarto(False), 'letrero-servicios-spa': letrero, 'conjunto-spa': conjunto}
if __name__ == '__main__':
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True); F = {}
    for k in sys.argv[2:] or TODO: M = TODO[k](); n = exportar(out / f'{k}.glb', M, MATS); h = max(q[0][:, 1].max() for L in M.g.values() for q in L); F[k] = dict(heightM=round(float(h), 3), personas=0, tris=n, plantas=PLANTAS.get(k, [])); print(k, F[k], (out / f'{k}.glb').stat().st_size // 1024, 'K')
    (out / 'ficha.json').write_text(json.dumps(F))
