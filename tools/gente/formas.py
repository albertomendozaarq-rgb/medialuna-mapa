"""Mallas de muebles y utensilios: tablas biseladas, piezas torneadas, tubos y tejido. Metros, UV a lo largo de la veta."""
import numpy as np
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def rot(eje, g):
    a = np.radians(g); c, s = np.cos(a), np.sin(a); return np.array({'x': [[1, 0, 0], [0, c, -s], [0, s, c]], 'y': [[c, 0, s], [0, 1, 0], [-s, 0, c]], 'z': [[c, -s, 0], [s, c, 0], [0, 0, 1]]}[eje], float)
class Mueble:
    def __init__(s, seed=1): s.g, s.r = {}, np.random.default_rng(seed)
    def pon(s, mat, p, n, u, c, i): s.g.setdefault(mat, []).append((np.asarray(p, float), np.asarray(n, float), np.asarray(u, float), np.broadcast_to(c, (len(p), 3)).copy(), np.asarray(i).reshape(-1, 3)))
    def suma(s, o, R=np.eye(3), t=(0, 0, 0)):
        for m, L in o.g.items():
            for p, n, u, c, i in L: s.pon(m, p @ R.T + np.array(t), n @ R.T, u, c, i)
        return s
    def tabla(s, c, h, R=np.eye(3), veta=None, mat='Madera', tono=1., b=.005, color=None):
        """Tabla de medias medidas h con cantos biselados; la veta sigue el lado más largo."""
        c, h = np.array(c, float), np.array(h, float); veta = int(np.argmax(h)) if veta is None else veta; b = min(b, h.min() * .6)
        col = np.ones(3) * tono * s.r.uniform(.84, 1.1) * (1 + s.r.normal(size=3) * .015) if color is None else np.array(color); du = s.r.uniform(0, 3, 2)
        for a in range(3):
            r, t = [(1, 2), (2, 0), (0, 1)][a]
            for g in (1, -1):
                P, N = [], []
                for y in (-1, -.999, .999, 1):
                    for x in (-1, -.999, .999, 1):
                        bx, by = abs(x) == 1, abs(y) == 1; p = np.zeros(3); n = np.zeros(3); p[r] = np.sign(x) * (h[r] - (0 if bx else b)); p[t] = np.sign(y) * (h[t] - (0 if by else b)); p[a] = g * (h[a] - (b * .5 if bx or by else 0)); n[a] = g; n[r] = np.sign(x) * (.7 if bx else 0); n[t] = np.sign(y) * (.7 if by else 0); P.append(p); N.append(n)
                P, N = np.array(P), unit(np.array(N)); otro = [q for q in (r, t) if q != veta][0]; U = np.stack([P[:, otro], P[:, veta] if veta != a else P[:, t if otro == r else r]], 1) + du
                I = np.array([[j * 4 + k, j * 4 + k + 1, j * 4 + k + 5, j * 4 + k, j * 4 + k + 5, j * 4 + k + 4] for j in range(3) for k in range(3)]).reshape(-1, 3)
                s.pon(mat, P @ R.T + c, N @ R.T, U, col, I if g > 0 else I[:, ::-1])
    def viga(s, a, b, w, d, tono=1., mat='Madera', giro=0., **k):
        """Tabla de a hasta b; w ancho, d grueso."""
        a, b = np.array(a, float), np.array(b, float); y = unit(b - a); ref = np.array([0, 0, 1.]) if abs(y[2]) < .9 else np.array([0, 1., 0]); x = unit(np.cross(y, ref)); z = np.cross(x, y); R = np.stack([x, y, z], 1) @ rot('y', giro)
        s.tabla((a + b) / 2, (w / 2, np.linalg.norm(b - a) / 2, d / 2), R, 1, mat, tono, **k)
    def torno(s, perfil, c=(0, 0, 0), n=20, mat='Madera', color=None, tono=1., R=np.eye(3), ang=38, caras=False):
        """Revoluciona [(radio, y)] sobre Y."""
        q = np.array(perfil, float); d = np.diff(q, axis=0); t = np.linspace(0, 2 * np.pi, n + 1); col = np.ones(3) * tono * s.r.uniform(.88, 1.08) if color is None else np.array(color); cs = np.cos(np.radians(ang)); nn = unit(np.stack([d[:, 1], -d[:, 0]], 1))
        for k in range(len(d)):
            A = unit(nn[k] + nn[k - 1]) if k and nn[k] @ nn[k - 1] > cs else nn[k]; B = unit(nn[k] + nn[k + 1]) if k + 1 < len(d) and nn[k] @ nn[k + 1] > cs else nn[k]; P, N, U = [], [], []
            for (r, y), m in ((q[k], A), (q[k + 1], B)): P.append(np.stack([r * np.cos(t), np.full(n + 1, y), r * np.sin(t)], 1)); N.append(np.stack([m[0] * np.cos(t), np.full(n + 1, m[1]), m[0] * np.sin(t)], 1)); U.append(np.stack([t * max(r, .02), np.full(n + 1, y)], 1))
            I = np.array([[j, j + n + 2, j + 1, j, j + n + 1, j + n + 2] for j in range(n)]).reshape(-1, 3); s.pon(mat, np.vstack(P) @ R.T + np.array(c), np.vstack(N) @ R.T, np.vstack(U), col, I)
    def tubo(s, pts, r, n=8, mat='Madera', color=None, tono=1., cerrado=False, tapas=True):
        p = np.array(pts, float); T = unit(np.roll(p, -1, 0) - np.roll(p, 1, 0)) if cerrado else unit(np.gradient(p, axis=0)); ref = np.array([0, 1., 0]) if abs(T[0][1]) < .9 else np.array([1., 0, 0]); u = unit(np.cross(T, ref)); v = np.cross(T, u); a = np.linspace(0, 2 * np.pi, n + 1); rr = np.broadcast_to(r, (len(p),))[:, None, None]
        N = u[:, None] * np.cos(a)[None, :, None] + v[:, None] * np.sin(a)[None, :, None]; P = p[:, None] + N * rr; l = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]); U = np.stack(np.broadcast_arrays(a[None] * float(np.mean(r)), l[:, None]), -1); m, k = len(p), n + 1; S = m if cerrado else m - 1
        I = np.array([[i * k + j, i * k + j + 1, ((i + 1) % m) * k + j + 1, i * k + j, ((i + 1) % m) * k + j + 1, ((i + 1) % m) * k + j] for i in range(S) for j in range(n)]).reshape(-1, 3); col = np.ones(3) * tono * s.r.uniform(.88, 1.08) if color is None else np.array(color)
        s.pon(mat, P.reshape(-1, 3), N.reshape(-1, 3), U.reshape(-1, 2), col, I)
        if tapas and not cerrado:
            for e, g in ((0, -1), (m - 1, 1)): q = np.vstack([P[e], p[e][None]]); s.pon(mat, q, np.tile(T[e] * g, (k + 1, 1)), np.zeros((k + 1, 2)), col, np.array([[k, j, j + 1] if g > 0 else [k, j + 1, j] for j in range(n)]))
# ============================================================ muebles (frente +Z, origen al centro, en el suelo)
ASIENTO = .45
def tejido(M, w0, w1, d, y):
    """Asiento de tule: cordones de los cuatro lados que se cruzan en diagonal."""
    paja = np.array([.50, .34, .155]); n = 15; zf, zb = d / 2, -d / 2
    for k in range(n):
        e = (k + .5) / n; r = d / 2 / n * .98; z = zf - e * d / 2; x = (w0 / 2) * (1 - e); hunde = -.010 * np.sin(e * np.pi / 2)
        for s, W in ((1, w0), (-1, w1)):
            X = W / 2 * (1 - e) + .004; Z = s * (d / 2) * (1 - e) ; c = paja * M.r.uniform(.8, 1.1)
            M.tubo([(-X, y + hunde, Z), (0, y + hunde * 1.2 - .003, Z), (X, y + hunde, Z)], r, 6, 'Tule', c, tapas=False)
        for s in (1, -1):
            Xf, Xb = s * w0 / 2 * (1 - e), s * w1 / 2 * (1 - e); Z = d / 2 * (1 - e); c = paja * M.r.uniform(.78, 1.05); M.tubo([(Xf, y + hunde - .001, Z), ((Xf + Xb) / 2, y + hunde - .004, 0), (Xb, y + hunde - .001, -Z)], r * w0 / d, 6, 'Tule', c, tapas=False)
    M.tabla((0, y - .022, 0), (min(w0, w1) / 2 - .01, .008, d / 2 - .01), mat='Tule', color=paja * .55)
def silla(brazos=False, seed=3):
    M = Mueble(seed); wf, wb, d, H = .44, .38, .40, .98; y = ASIENTO
    pata = lambda h: [(0, 0), (.014, 0), (.017, .02), (.021, .10), (.019, .17), (.023, .18), (.023, .195), (.019, .205), (.021, h - .03), (.019, h - .008), (.011, h), (0, h)]
    for s in (1, -1):
        M.torno(pata(y + .012 if not brazos else .665), (s * wf / 2, 0, d / 2), 14); M.tubo([(s * wb / 2, 0, -d / 2 - .015), (s * wb / 2, .2, -d / 2), (s * wb / 2, y, -d / 2), (s * wb / 2, .74, -d / 2 - .035), (s * wb / 2, H, -d / 2 - .085)], [.016, .019, .021, .020, .015], 12)
        M.torno([(0, 0), (.017, .004), (.022, .018), (.017, .034), (0, .040)], (s * wb / 2, H - .006, -d / 2 - .085), 12)
        for q in (.16, .29): M.tubo([(s * wf / 2, q, d / 2), (s * wb / 2, q, -d / 2)], .0105, 8)
        if brazos: M.tubo([(s * wf / 2, .665, d / 2 + .03), (s * (wf / 2 + .012), .672, .05), (s * (wb / 2 + .004), .665, -d / 2 - .02)], [.021, .024, .018], 10)
    for q in (.14, .26): M.tubo([(-wf / 2, q + .02, d / 2), (wf / 2, q + .02, d / 2)], .0115, 8)
    M.tubo([(-wb / 2, .22, -d / 2), (wb / 2, .22, -d / 2)], .0105, 8)
    for z, w in ((d / 2, wf), (-d / 2, wb)): M.tubo([(-w / 2, y - .008, z), (w / 2, y - .008, z)], .014, 8)
    for s in (1, -1): M.tubo([(s * wf / 2, y - .008, d / 2), (s * wb / 2, y - .008, -d / 2)], .014, 8)
    tejido(M, wf + .005, wb + .005, d + .01, y - .004)
    for k, (q, a) in enumerate(((.60, .052), (.735, .056), (.875, .066))):   # travesaños curvos del respaldo
        z0 = -d / 2 - np.interp(q, [.45, .74, .98], [0, .035, .085]); x = np.linspace(-wb / 2, wb / 2, 11); cur = -.022 * (1 - (x / (wb / 2)) ** 2); tono = M.r.uniform(.86, 1.08); P, N, U, I = [], [], [], []
        alto = a / 2 * (1 + .35 * (1 - (x / (wb / 2)) ** 2) * (k == 2)); m = len(x)
        for zz, g in ((.007, 1), (-.007, -1)):
            b0 = sum(len(q_) for q_ in P); P.append(np.vstack([np.stack([x, q - a / 2 + 0 * x, z0 + cur + zz], 1), np.stack([x, q + alto, z0 + cur + zz], 1)])); N.append(np.tile([0, .04, g], (2 * m, 1))); U.append(np.vstack([np.stack([0 * x, x], 1), np.stack([0 * x + a, x], 1)])); I += [[b0 + j, b0 + j + 1, b0 + j + m + 1, b0 + j, b0 + j + m + 1, b0 + j + m][::g] for j in range(m - 1)]
        for o, g in ((0, -1), (m, 1)):
            b0 = sum(len(q_) for q_ in P); P.append(np.vstack([P[0][o:o + m], P[1][o:o + m]])); N.append(np.tile([0, g, 0], (2 * m, 1))); U.append(np.vstack([np.stack([0 * x, x], 1), np.stack([0 * x + .014, x], 1)])); I += [[b0 + j, b0 + j + 1, b0 + j + m + 1, b0 + j, b0 + j + m + 1, b0 + j + m][::-g] for j in range(m - 1)]
        M.pon('Madera', np.vstack(P), unit(np.vstack(N).astype(float)), np.vstack(U), np.ones(3) * tono, np.array(I).reshape(-1, 3))
    return M
def mesa_rectangular(L=1.9, W=.9, seed=5):
    M = Mueble(seed); H = .755; n = 6; a = (W) / n
    for k in range(n): M.tabla((0, H - .019, -W / 2 + a * (k + .5)), (L / 2 - .09, .019, a / 2 - .0012))
    for s in (1, -1): M.tabla((s * (L / 2 - .045), H - .019, 0), (.0438, .019, W / 2), veta=2)
    for sx in (1, -1):
        for sz in (1, -1): M.torno([(0, 0), (.030, 0), (.034, .03), (.030, .06), (.040, .12), (.046, .24), (.040, .38), (.030, .45), (.044, .47), (.044, .50), (.034, .515), (.045, .54), (.045, .56)], (sx * (L / 2 - .12), 0, sz * (W / 2 - .11)), 20); M.tabla((sx * (L / 2 - .12), .637, sz * (W / 2 - .11)), (.047, .080, .047), veta=1)
    for s in (1, -1): M.tabla((0, .665, s * (W / 2 - .11)), (L / 2 - .165, .050, .012)); M.tabla((s * (L / 2 - .12), .665, 0), (.012, .050, W / 2 - .155))
    return M
def mesa_redonda(D=1.05, seed=7):
    M = Mueble(seed); H = .755; n = 8; R = D / 2; a = D / n
    for k in range(n):
        x0, x1 = -R + a * k + .001, -R + a * (k + 1) - .001; xs = np.linspace(x0, x1, 9); z = np.sqrt(np.maximum(R * R - xs ** 2, 0)); tono = M.r.uniform(.84, 1.1); du = M.r.uniform(0, 3); m = 9
        for y, g in ((H, 1), (H - .036, -1)): M.pon('Madera', np.vstack([np.stack([xs, 0 * xs + y, -z], 1), np.stack([xs, 0 * xs + y, z], 1)]), np.tile([0, g, 0], (18, 1)), np.vstack([np.stack([xs + du, -z], 1), np.stack([xs + du, z], 1)]), tono, np.array([[j, j + m + 1, j + 1, j, j + m, j + m + 1][::g] for j in range(m - 1)]))
    M.torno([(R - .004, H - .036), (R + .003, H - .031), (R + .003, H - .005), (R - .004, H)], (0, 0, 0), 64)
    M.torno([(.05, .10), (.075, .13), (.085, .20), (.06, .28), (.045, .36), (.055, .46), (.075, .52), (.05, .56), (.055, .66), (.16, .70), (.16, .719)], (0, 0, 0), 28)
    for k in range(4):
        A = rot('y', 45 + 90 * k); q = np.array([(.04, .20, 0), (.16, .165, 0), (.30, .075, 0), (.40, .03, 0), (.44, .028, 0)]); M.tubo(q @ A.T, [.034, .034, .030, .026, .022], 10); M.viga(np.array([.03, .70, 0]) @ A.T, np.array([R - .10, .70, 0]) @ A.T, .045, .035)
    return M
def mesa_picnic(L=1.85, seed=9, esc=1.):
    """Mesa de parque con bancas unidas por patas en A. Las personas se sientan en z = ±0.70."""
    M = Mueble(seed); H, y = .755, ASIENTO
    for k in range(5): M.tabla((0, H - .019, -.30 + .15 * k), (L / 2, .019, .0715))
    for s in (1, -1):
        for o in (-.073, .073): M.tabla((0, y - .019, s * .70 + o), (L / 2, .019, .0705))
    for s in (1, -1):
        x = s * (L / 2 - .30)
        M.tabla((x, y - .019 - .019 - .045, 0), (.019, .045, .86)); M.tabla((x, H - .038 - .04, 0), (.019, .040, .36)); M.tabla((x - s * .045, H - .038 - .04, 0), (.019, .040, .36))
        for z in (1, -1): M.viga((x - s * .040 + s * .019, 0, z * .66), (x - s * .040 + s * .019, H - .040, z * .24), .038, .095)
        M.viga((x - s * .05, y - .08, 0), (s * .18, H - .045, 0), .07, .036)
        for z in (.57, .47, -.57, -.47): M.torno([(0, .012), (.008, .011), (.011, .004), (.011, 0)], (x + s * .019, y - .083, z * .93), 8, 'Herraje', (.28, .28, .29), R=rot('z', -90 * s))
    M.tabla((0, H - .050, 0), (.036, .012, .36), veta=2)
    return M
def banca_larga(L=1.5, seed=11):
    M = Mueble(seed); y = ASIENTO
    for o in (-.083, .083): M.tabla((0, y - .02, o), (L / 2, .02, .081))
    for s in (1, -1):
        x = s * (L / 2 - .2); M.tabla((x, y - .06, 0), (.022, .02, .15))
        for z in (1, -1): M.viga((x + s * .05, 0, z * .165), (x, y - .05, z * .085), .05, .05)
        M.tabla((x + s * .032, .17, 0), (.016, .025, .135))
    M.viga((-L / 2 + .18, .17, 0), (L / 2 - .18, .17, 0), .05, .028)
    return M
def banca_respaldo(L=1.5, seed=13):
    M = Mueble(seed); y = ASIENTO
    for k in range(4): M.tabla((0, y - .016, -.165 + .11 * k), (L / 2, .016, .0525))
    R = rot('x', -11)
    for k in range(4): M.tabla(np.array([0, .575 + .105 * k, -.232 - .0205 * k]), (L / 2, .049, .013), R)
    for s in (1, -1):
        x = s * (L / 2 - .07); M.tabla((x, (y - .03) / 2, .19), (.03, (y - .03) / 2, .03), veta=1); M.viga((x, 0, -.20), (x, y, -.215), .06, .06); M.viga((x, y - .02, -.222), (x, .945, -.318), .055, .05); M.tabla((x, y - .06, 0), (.022, .032, .20)); M.tabla((x, y + .11, .19), (.025, .11, .025), veta=1); M.tabla((x, y + .233, -.01), (.040, .015, .25))
    M.tabla((0, y - .06, .19), (L / 2 - .1, .03, .014)); return M
def mecedora(seed=15):
    M = silla(True, seed); N = Mueble(seed)
    for s in (1, -1):
        a = np.linspace(-.56, .50, 15); N.tubo([(s * .205, .018 + (z - .0) ** 2 * .34, z) for z in a], .0175, 8); 
    return N.suma(M, t=(0, .036, 0))
def adirondack(seed=17):
    """Silla de jardín reclinada, para contemplar."""
    M = Mueble(seed); R = rot('x', 12)
    for k in range(7): z = .30 - .083 * k; M.tabla((0, .400 - (.30 - z) * np.tan(np.radians(12)) * 1., z), (.275, .010, .038), R)
    for s in (1, -1):
        M.viga((s * .255, .385, .335), (s * .255, .045, -.62), .024, .095); M.tabla((s * .285, .29, .255), (.016, .29, .05), veta=1); M.tabla((s * .315, .593, -.02), (.068, .012, .38)); M.viga((s * .27, .20, -.33), (s * .27, .585, -.37), .03, .06)
    M.tabla((0, .36, .345), (.285, .045, .011)); nl = 7
    for k in range(nl):
        u = (k - (nl - 1) / 2) / ((nl - 1) / 2); H = .80 - .10 * u * u; d = np.array([0, np.cos(np.radians(24)), -np.sin(np.radians(24))]); a = np.array([u * .222, .245, -.285]); M.viga(a, a + d * H + np.array([u * .05, 0, 0]), .066, .016, giro=0)
    M.tabla((0, .52, -.428), (.27, .03, .012), rot('x', -24)); M.tabla((0, .80, -.553), (.24, .025, .012), rot('x', -24)); return M
# ============================================================ utensilios y comida
def plato(r=.115, color=(.86, .84, .78)):
    M = Mueble(1); M.torno([(0, .006), (r * .62, .006), (r * .74, .010), (r * .99, .022), (r, .025), (r * .97, .0225), (r * .72, .006), (r * .58, 0), (0, 0)][::-1], n=32, mat='Loza', color=color, ang=60); M.tubo([(r * .965 * np.cos(t), .0235, r * .965 * np.sin(t)) for t in np.linspace(0, 2 * np.pi, 33)[:-1]], .0026, 5, 'Loza', (.10, .25, .42), cerrado=True); return M
def taco():
    M = Mueble(2); t = np.linspace(-1.25, 1.25, 13); m = len(t)
    for s in (1, -1):
        for g in (1, -1): r = .058; P = np.vstack([np.stack([r * np.sin(t), r * np.cos(t) - .030, s * (.003 + .016 * np.cos(t * .9)) + g * s * .0014], 1), np.stack([r * .98 * np.sin(t), 0 * t - .030 + .004 * np.cos(t), 0 * t + g * s * .0014], 1)]); M.pon('Comida', P, np.tile([0, .3, s * g], (2 * m, 1)) / 1.044, np.zeros((2 * m, 2)), (.82, .60, .27), np.array([[j, j + 1, j + m + 1, j, j + m + 1, j + m][::-1 if s * g > 0 else 1] for j in range(m - 1)]))
    for k in range(16): a = M.r.uniform(-1, 1); c = [(.33, .15, .07), (.18, .36, .09), (.62, .09, .05), (.72, .68, .55)][k % 4]; M.tabla((.046 * np.sin(a), .046 * np.cos(a) - .030, M.r.uniform(-.007, .007)), (.008, .006, .006), rot('z', M.r.uniform(0, 90)), mat='Comida', color=c, b=.003)
    return M
def taza(color=(.55, .20, .11)):
    M = Mueble(3); M.torno([(0, .004), (.030, .004), (.037, .012), (.040, .045), (.039, .088), (.0365, .090), (.0355, .086), (.036, .045), (.033, .015), (0, .012)], (0, -.045, 0), 24, 'Loza', color, ang=50); M.torno([(0, .0), (.0355, .0)][::-1], (0, .030, 0), 20, 'Comida', (.07, .032, .015)); t = np.linspace(-1.35, 1.35, 9); M.tubo([(-.038 - .026 * np.cos(q), .027 * np.sin(q), 0) for q in t], .0055, 7, 'Loza', color); return M
def vaso(color=(.80, .36, .22), hielo=True):
    M = Mueble(4); M.torno([(0, 0), (.029, 0), (.031, .004), (.037, .125), (.0355, .125), (.030, .008), (0, .008)], (0, -.06, 0), 24, 'Cristal', (.85, .92, .95), ang=50); M.torno([(0, .010), (.0292, .010), (.0345, .100), (0, .100)], (0, -.06, 0), 20, 'Bebida', color, ang=50); M.tubo([(.012, -.04, 0), (-.024, .105, .004)], .0032, 6, 'Loza', (.86, .30, .22)); M.torno([(0, -.003), (.022, -.003), (.022, .003), (0, .003)], (.030, .066, 0), 16, 'Comida', (.55, .68, .16), R=rot('z', 90)); return M
def copa(color=(.20, .012, .030)):
    M = Mueble(5); M.torno([(0, 0), (.033, 0), (.030, .003), (.006, .008), (.0035, .02), (.0035, .085), (.012, .095), (.032, .125), (.036, .155), (.030, .195), (.029, .195), (.034, .155), (.030, .128), (0, .100)], (0, -.095, 0), 24, 'Cristal', (.88, .93, .95), ang=50); M.torno([(0, .102), (.028, .129), (.0335, .152), (0, .152)], (0, -.095, 0), 20, 'Vino', color, ang=50); return M
def jarra(color=(.80, .30, .22)):
    M = Mueble(6); M.torno([(0, 0), (.060, 0), (.068, .01), (.082, .07), (.078, .13), (.055, .18), (.053, .215), (.060, .232), (.056, .230), (.050, .214), (.052, .18), (.074, .13), (.078, .07), (.062, .012), (0, .010)], n=28, mat='Cristal', color=(.85, .92, .95), ang=50); M.torno([(0, .012), (.061, .014), (.0765, .07), (.0725, .13), (.056, .165), (0, .165)], n=24, mat='Bebida', color=color, ang=50); t = np.linspace(-1.3, 1.3, 10); M.tubo([(.060 + .050 * np.cos(q), .13 + .062 * np.sin(q), 0) for q in t], .008, 8, 'Cristal', (.85, .92, .95)); return M
def canasta():
    M = Mueble(8); paja = np.array([.44, .26, .10])
    for k in range(7): M.tubo([((.085 + .006 * k) * np.cos(t), .008 + .011 * k, (.085 + .006 * k) * np.sin(t)) for t in np.linspace(0, 2 * np.pi, 25)[:-1]], .0068, 6, 'Tule', paja * M.r.uniform(.8, 1.15), cerrado=True)
    M.torno([(.09, .006), (0, .006)], n=20, mat='Tule', color=paja * .7)
    for k in range(6): a = k * 1.05; M.torno([(0, -.024), (.022, -.020), (.036, 0), (.027, .020), (0, .028)], (.055 * np.cos(a) * (k > 0), .052 + .018 * (k == 0), .055 * np.sin(a) * (k > 0)), 12, 'Comida', np.array([.66, .36, .13]) * M.r.uniform(.85, 1.15), ang=90)
    return M
def fruta():
    M = Mueble(9); M.torno([(0, .012), (.07, .016), (.125, .055), (.13, .06), (.122, .052), (.065, .006), (.045, 0), (0, 0)][::-1], n=28, mat='Loza', color=(.60, .24, .12), ang=60)
    for k, (c, r) in enumerate([((.80, .30, .03), .034), ((.62, .05, .04), .034), ((.80, .30, .03), .034), ((.42, .55, .08), .030), ((.62, .05, .04), .033), ((.84, .62, .07), .032)]): a = k * 1.256; M.torno([(r * np.sin(q), -r * np.cos(q)) for q in np.linspace(0, np.pi, 9)], (.062 * np.cos(a) * (k < 5), .052 + .042 * (k == 5), .062 * np.sin(a) * (k < 5)), 14, 'Comida', c, ang=90)
    return M
def salsa():
    M = Mueble(10); M.torno([(0, .018), (.040, .020), (.056, .046), (.064, .048), (.060, .030), (.046, .012), (0, .010)][::-1], n=20, mat='Loza', color=(.10, .10, .105), ang=60); M.torno([(.047, .034), (0, .036)], n=18, mat='Comida', color=(.50, .05, .02))
    for k in range(3): a = k * 2.094; M.torno([(0, 0), (.010, 0), (.014, .018), (0, .018)], (.036 * np.cos(a), 0, .036 * np.sin(a)), 8, 'Loza', (.10, .10, .105))
    return M
