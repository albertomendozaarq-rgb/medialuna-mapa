"""Jetta clásico del rancho, rehecho sobre la carrocería del modelo original de SketchUp.
Uso: python3 tools/jetta/generar.py original.json salida.glb   (original.json: mallas del módulo
mod:8483d2dc73446687032030a2 como [{mat, P, I}], ver README). Alto normalizado a 1, frente en +Z."""
import json, struct, sys
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
CENTRO = np.array([.9627, 0, -1.9677]); K = 4.385 / 4.8818; ALTO = 1.57 * K
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
MAT = {  # color lineal, metal, rugosidad, alfa, dos caras — mismos nombres que usa pc/vehicle-finish.js
    'Esmalte': ((.20, .215, .235), .5, .24, 1, 1), 'Moldura': ((.014, .015, .017), .06, .46, 1, 1), 'Caucho': ((.012, .012, .013), 0, .8, 1, 0),
    'Aluminio': ((.44, .46, .48), .78, .33, 1, 1), 'Cromo': ((.56, .59, .6), .94, .16, 1, 1), 'Asiento': ((.075, .07, .066), 0, .82, 1, 1),
    'Cristal': ((.02, .035, .045), 0, .06, .42, 1), 'Cristal trasero': ((.015, .025, .035), 0, .08, .7, 1), 'Faros': ((.82, .9, .96), .18, .14, 1, 1),
    'Pilotos': ((.33, .006, .01), .12, .2, 1, 1), 'Stop': ((.2, .006, .01), .12, .22, 1, 1), 'Ámbar': ((.72, .2, .012), .1, .2, 1, 1), 'Placa': ((.78, .8, .74), 0, .4, 1, 1)}
PZ = {}  # nodo -> material -> [(p, n, i)]
def pon(nodo, mat, p, n, i): PZ.setdefault(nodo, {}).setdefault(mat, []).append((np.asarray(p, float), np.asarray(n, float), np.asarray(i).reshape(-1, 3)))
# ------------------------------------------------------------ piezas del original
def piezas(ruta):
    S = {}
    for d in json.load(open(ruta)):
        P = (np.array(d['P']) - CENTRO) * K; I = np.array(d['I']).reshape(-1, 3); _, w = np.unique(np.round(P, 4), axis=0, return_inverse=True); w = w.ravel()
        V = np.zeros((w.max() + 1, 3)); V[w] = P; J = w[I]; J = J[(J[:, 0] != J[:, 1]) & (J[:, 1] != J[:, 2]) & (J[:, 0] != J[:, 2])]
        J = J[np.unique(np.sort(J, 1), axis=0, return_index=True)[1]]  # sin caras repetidas
        e = np.vstack([J[:, :2], J[:, 1:]]); _, l = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (len(V), len(V))), False); t = l[J[:, 0]]
        S[d['mat']] = [(V, J[t == c]) for c in np.unique(t)]
        S[d['mat']].sort(key=lambda q: -len(q[1]))
    return S
def orientar(V, J):
    """Caras vecinas con el mismo sentido y, en conjunto, hacia afuera."""
    J = J.copy(); E = {}
    for f, t in enumerate(J):
        for k in range(3): E.setdefault((min(t[k], t[k - 2]), max(t[k], t[k - 2])), []).append(f)
    visto = np.zeros(len(J), bool)
    for s in range(len(J)):
        if visto[s]: continue
        visto[s] = True; cola, grupo = [s], [s]
        while cola:
            f = cola.pop(); t = J[f]
            for k in range(3):
                a, b = t[k], t[k - 2]; vec = E[(min(a, b), max(a, b))]
                if len(vec) != 2: continue
                g = vec[0] if vec[1] == f else vec[1]
                if visto[g]: continue
                u = J[g]; mismo = any(u[q] == a and u[q - 2] == b for q in range(3))
                if mismo: J[g] = u[::-1]
                visto[g] = True; cola.append(g); grupo.append(g)
        G = V[J[grupo]]; n = np.cross(G[:, 1] - G[:, 0], G[:, 2] - G[:, 0]); c = G.mean(1)
        if (n * (c - np.array([0, .62, 0]))).sum() < 0: J[grupo] = J[grupo][:, ::-1]
    return J
def suave(V, J, ang=34):
    """Normales suaves salvo en las aristas marcadas."""
    J = orientar(V, J); T = V[J]; fn = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); u = unit(fn); area = np.linalg.norm(fn, axis=1) + 1e-9; N = np.zeros((len(J), 3, 3)); C = {}
    for f, t in enumerate(J):
        for k in range(3): C.setdefault(t[k], []).append((f, k))
    cs = np.cos(np.radians(ang))
    for v, L in C.items():
        F = [f for f, _ in L]; W = []
        for f, k in L: a = unit(T[f][k - 2] - T[f][k]); b = unit(T[f][k - 1] - T[f][k]); W.append(np.arccos(np.clip(a @ b, -1, 1)) * area[f])
        D = u[F]; W = np.array(W)
        for j, (f, k) in enumerate(L): m = (D @ u[f]) > cs; N[f, k] = (D[m] * W[m, None]).sum(0)
    return T.reshape(-1, 3), unit(N).reshape(-1, 3), np.arange(len(J) * 3)
def original(mat, pz, ang=34, nodo='Carrocería', mover=(0, 0, 0)):
    p, n, i = suave(*pz, ang); pon(nodo, mat, p + np.array(mover), n, i)
def caja_de(pz): q = pz[0][pz[1]].reshape(-1, 3); return q.min(0), q.max(0)
def estriar(mat, pz, eje, paso, fuerza, niveles=4, mover=(0, 0, 0)):
    """Lente con estrías: divide las caras e inclina sus normales."""
    p, n, _ = suave(*pz, 30); T, N = p.reshape(-1, 3, 3), n.reshape(-1, 3, 3)
    for _ in range(niveles):
        a, b, c = T[:, 0], T[:, 1], T[:, 2]; x, y, z = (a + b) / 2, (b + c) / 2, (c + a) / 2; T = np.concatenate([np.stack(q, 1) for q in ((a, x, z), (x, b, y), (z, y, c), (x, y, z))])
        a, b, c = N[:, 0], N[:, 1], N[:, 2]; x, y, z = (a + b) / 2, (b + c) / 2, (c + a) / 2; N = np.concatenate([np.stack(q, 1) for q in ((a, x, z), (x, b, y), (z, y, c), (x, y, z))])
    p, n = T.reshape(-1, 3), unit(N.reshape(-1, 3)); n = n.copy(); n[:, eje] += np.sin(p[:, eje] * 2 * np.pi / paso) * fuerza
    pon('Carrocería', mat, p + np.array(mover), unit(n), np.arange(len(p)))
# ------------------------------------------------------------ piezas nuevas
def bloque(mat, c, h, r=.02, giro=0., m=4, nodo='Carrocería', eje=0, comba=None):
    """Caja acolchada centrada en c, medias medidas h; gira (grados) sobre el eje X."""
    c, h = np.array(c, float), np.array(h, float); r = min(r, h.min() * .98); g = np.linspace(-1, 1, 2 * m); A = np.radians(giro); R = np.array([[1, 0, 0], [0, np.cos(A), -np.sin(A)], [0, np.sin(A), np.cos(A)]])
    g = np.concatenate([-1 + np.linspace(0, 1, m) * 0, []]) if False else g
    for a in range(3):
        for s in (1, -1):
            u, v = [(1, 2), (2, 0), (0, 1)][a]
            def serie(q): t = np.linspace(0, np.pi / 2, m); b = (q - r + r * np.sin(t)) ; return np.concatenate([-b[::-1], b])
            X, Y = np.meshgrid(serie(h[u]), serie(h[v])); q = np.zeros((X.size, 3)); q[:, u] = X.ravel(); q[:, v] = Y.ravel(); q[:, a] = s * h[a]
            d = np.clip(q, -(h - r), h - r); n = unit(q - d); p = d + n * r; k = 2 * m
            if comba: p = comba(p)
            I = np.array([[j * k + i, j * k + i + 1, j * k + i + k + 1, j * k + i, j * k + i + k + 1, j * k + i + k] for j in range(k - 1) for i in range(k - 1)]).reshape(-1, 3)
            pon(nodo, mat, p @ R.T + c, n @ R.T, I if s > 0 else I[:, ::-1])
def torno(nodo, mat, perfil, c, lado=1, n=48, ang=40):
    """Revoluciona (x hacia afuera, radio) alrededor del eje X."""
    q = np.array(perfil, float); d = np.diff(q, axis=0); t = np.linspace(0, 2 * np.pi, n + 1)
    for k in range(len(d)):
        def nn(j): return unit(np.array([d[j][1], -d[j][0]]))
        f = nn(k); a = unit(f + nn(k - 1)) if k and f @ nn(k - 1) > np.cos(np.radians(ang)) else f; b = unit(f + nn(k + 1)) if k + 1 < len(d) and f @ nn(k + 1) > np.cos(np.radians(ang)) else f
        P, N = [], []
        for (x, r), m in ((q[k], a), (q[k + 1], b)):
            P.append(np.stack([np.full(n + 1, x * lado), r * np.cos(t), r * np.sin(t)], 1)); N.append(np.stack([np.full(n + 1, -m[0] * lado), -m[1] * np.cos(t), -m[1] * np.sin(t)], 1))
        I = np.array([[j, j + 1, j + n + 2, j, j + n + 2, j + n + 1] for j in range(n)]).reshape(-1, 3); P, N = np.vstack(P) + np.array(c), np.vstack(N)
        T = P[I[0]]; w = np.cross(T[1] - T[0], T[2] - T[0]); pon(nodo, mat, P, N, I if w @ N[I[0][0]] > 0 else I[:, ::-1])
def tubo(mat, pts, r, n=8, cerrado=False, nodo='Carrocería'):
    p = np.array(pts, float); t = unit(np.roll(p, -1, 0) - np.roll(p, 1, 0)) if cerrado else unit(np.gradient(p, axis=0)); ref = np.array([0, 1, 0]) if abs(t[0][1]) < .9 else np.array([1, 0, 0]); u = unit(np.cross(t, ref)); v = np.cross(t, u); a = np.linspace(0, 2 * np.pi, n + 1)
    N = (u[:, None] * np.cos(a)[None, :, None] + v[:, None] * np.sin(a)[None, :, None]); P = p[:, None] + N * r; m = len(p); k = n + 1; S = m if cerrado else m - 1
    I = np.array([[i * k + j, ((i + 1) % m) * k + j, ((i + 1) % m) * k + j + 1, i * k + j, ((i + 1) % m) * k + j + 1, i * k + j + 1] for i in range(S) for j in range(n)]).reshape(-1, 3)
    pon(nodo, mat, P.reshape(-1, 3), N.reshape(-1, 3), I[:, ::-1] if np.cross(P[1, 0] - P[0, 0], P[1, 1] - P[0, 0]) @ N[0, 0] < 0 else I)
def rueda(k, x, z, tapon):
    R = .309 * K * 1.0; nodo = f'wheel-x-{R / ALTO:.5f}-{k}'; lado = np.sign(x); c = (0, 0, 0); w = .088
    L = [(-w * .78, .182), (-w * .98, .20), (-w * 1.04, .235), (-w * .98, .258), (-w * .84, R - .008), (-w * .70, R)]
    dibujo = []
    for a in (-.62, -.22, .18, .58): dibujo += [(w * (a - .05), R), (w * (a - .03), R - .009), (w * (a + .03), R - .009), (w * (a + .05), R)]
    torno(nodo, 'Caucho', L + dibujo + [(-q, r) for q, r in L[::-1]], c, lado, 56)
    torno(nodo, 'Moldura', [(w * .2, .0), (w * .2, .14), (w * .55, .186)], c, lado, 40); torno(nodo, 'Moldura', [(-w * .8, .186), (-w * .8, .05), (-w * .5, 0)], c, lado, 32)
    torno(nodo, 'Aluminio', [(w * .40, .165), (w * .84, .176), (w * .98, .185), (w * .99, .191), (w * .86, .193)], c, lado, 56)
    V, J = tapon; cen = (caja_de(tapon)[0] + caja_de(tapon)[1]) / 2; p, n, i = suave(V, J, 30); p = p - cen; p[:, 0] += lado * (w * .86); e = .178 / (np.abs(p[:, 1:]).max()); p[:, 1:] *= e; pon(nodo, 'Aluminio', p, n, i)
    torno(nodo, 'Cromo', [(w * 1.13, .0), (w * 1.12, .018), (w * 1.04, .029), (w * .9, .031)], c, lado, 28)
    PZ[nodo]['_pos'] = (x, R, z)
def construir(ruta):
    S = piezas(ruta); B = 'Carrocería'
    negro, gris, cromados = S['*5'], S['*4'], S['*7']
    # Carrocería, marcos, molduras y defensas del original
    for pz in gris:
        a, b = caja_de(pz); tr = len(pz[1])
        if tr == 168: continue                                        # emblema: se sustituye por uno liso
        original('Esmalte' if tr > 200 or tr in (56, 53) else 'Cromo' if tr == 5 or tr == 96 or tr == 28 else 'Asiento' if tr == 10 else 'Moldura', pz)
    for pz in negro:
        if len(pz[1]) != 370: original('Moldura', pz)                   # las llantas se rehacen
    for pz in cromados:
        if len(pz[1]) < 100: original('Moldura', pz, 30)                # manijas
    for pz in S['*2']: original('Cromo', pz, 20)
    # Cristales
    for pz in S['vidrios']:
        a, b = caja_de(pz); original('Cristal trasero' if b[2] < -.16 * 1 and a[2] < -.6 else 'Cristal', pz, 25)
    # Luces
    for pz in S['*3']: estriar('Faros', pz, 0, .019, .34, 4, (0, 0, .004))
    for pz in S['*6']: estriar('Ámbar', pz, 0, .016, .3, 4, (0, 0, .004 if caja_de(pz)[0][2] > 0 else -.004))
    for pz in S['*8']: estriar('Stop', pz, 1, .012, .32, 4, (0, 0, -.004))
    for pz in S['Material10']: estriar('Pilotos', pz, 1, .012, .32, 4, (0, 0, -.004))
    # Ruedas y pasos de rueda
    tap = {(np.sign(caja_de(q)[0][0]), np.sign(caja_de(q)[0][2])): q for q in cromados if len(q[1]) > 700}
    for k, (sx, sz, z) in enumerate([(1, 1, 1.52 * K), (-1, 1, 1.52 * K), (1, -1, -1.25 * K), (-1, -1, -1.25 * K)]):
        rueda(k, sx * .803 * K, z, tap[(sx, sz)])
        t = np.linspace(-.25, np.pi + .25, 22); r = .335; P, N = [], []
        for x in (.80 * K * sx, .50 * K * sx): P.append(np.stack([np.full(22, x), .30 + r * np.sin(t) * .98, z + r * np.cos(t)], 1)); N.append(np.stack([np.zeros(22), -np.sin(t), -np.cos(t)], 1))
        I = np.array([[j, j + 1, j + 23, j, j + 23, j + 22] for j in range(21)]).reshape(-1, 3); pon(B, 'Caucho', np.vstack(P), np.vstack(N), np.vstack([I, I[:, ::-1]]))
        cc = np.array([[.50 * K * sx, .42, z]]); d = np.vstack([P[1], cc]); I = np.array([[22, j, j + 1] for j in range(21)]); pon(B, 'Caucho', d, np.tile([sx, 0, 0], (23, 1)), np.vstack([I, I[:, ::-1]]))
    return S
def interior():
    A, M = 'Asiento', 'Moldura'
    bloque(M, (0, .335, -.05), (.66, .02, 1.02), .015)                                                            # piso
    bloque(M, (0, .86, .71), (.64, .085, .17), .06); bloque(M, (.34, .945, .66), (.17, .035, .09), .03)            # tablero
    bloque(M, (0, .50, .18), (.085, .13, .46), .03); tubo('Cromo', [(0, .6, .33), (0, .72, .28)], .007); bloque(M, (0, .735, .275), (.021, .024, .021), .02)   # consola y palanca
    for x in (.335, -.335):
        bloque(A, (x, .505, .10), (.235, .075, .25), .055, -6); bloque(A, (x, .80, -.185), (.225, .285, .062), .055, -14); bloque(A, (x, 1.135, -.275), (.12, .065, .042), .038, -12)
        for s in (-1, 1): bloque(A, (x + s * .205, .78, -.15), (.03, .22, .05), .028, -14); tubo('Cromo', [(x + s * .06, 1.05, -.25), (x + s * .06, 1.11, -.265)], .006)
    bloque(A, (0, .515, -.66), (.60, .085, .25), .06, -5); bloque(A, (0, .82, -.935), (.60, .28, .065), .055, -20)
    for x in (.34, -.34): bloque(A, (x, 1.10, -1.045), (.12, .045, .035), .03, -18)
    t = np.linspace(0, 2 * np.pi, 33)[:-1]; c = np.array([.335, .865, .44]); u, v = np.array([1, 0, 0]), np.array([0, np.cos(.42), np.sin(.42)]) ; v = np.array([0, .90, .43])
    tubo(M, [c + .172 * (np.cos(q) * u + np.sin(q) * v) for q in t], .0125, 8, True)
    for q in (np.pi * 1.08, -np.pi * .08, np.pi * 1.5): tubo(M, [c, c + .17 * (np.cos(q) * u + np.sin(q) * v)], .011)
    bloque(M, c + np.array([0, -.005, .02]), (.055, .045, .018), .016, 25); tubo(M, [c, c + np.array([0, -.10, .24])], .02)
    bloque(M, (0, 1.245, .43), (.105, .028, .012), .011); bloque('Cromo', (0, 1.245, .419), (.097, .022, .002), .0015)  # retrovisor interior
    for s in (1, -1): bloque(M, (s * .30, 1.305, .46), (.17, .006, .07), .005, 22)
def detalles():
    M = 'Moldura'; zf, zt = 2.355 * K, -2.335 * K
    for y in np.linspace(.655, .815, 7): bloque('Moldura', (0, y * K, 2.358 * K), (.395 * K, .0035, .009), .003)                # parrilla
    for y in (.644, .828): bloque('Cromo', (0, y * K, 2.352 * K), (.735 * K, .0035, .006), .003)
    PZ_disco = [(0, .044), (.006, .044), (.010, .039), (.007, .036), (.007, 0)]                                       # emblema liso
    t = np.linspace(0, 2 * np.pi, 33); c = np.array([0, .735 * K, 2.372 * K]); tubo('Cromo', [c + .040 * np.array([np.cos(q), np.sin(q), 0]) for q in t[:-1]], .0045, 8, True)
    d = np.vstack([[c + np.array([0, 0, .001])], [c + .038 * np.array([np.cos(q), np.sin(q), 0]) for q in t]]); pon('Carrocería', M, d, np.tile([0, 0, 1], (34, 1)), [[0, j, j + 1] for j in range(1, 33)])
    for s, z, y in ((1, 2.452 * K, .515 * K), (-1, -2.338 * K, .885 * K)):                                            # placas
        bloque('Placa', (0, y, z), (.152, .077, .004), .003); bloque(M, (0, y, z - s * .003), (.160, .085, .004), .003)
        for q in np.linspace(-.105, .105, 7):
            if abs(q) > .01: bloque(M, (q, y - .008, z + s * .0042), (.0095, .026, .0006), .0004, m=2)
        bloque(M, (0, y + .052, z + s * .0042), (.075, .008, .0006), .0004, m=2)
    tubo('Cromo', [(-.40, .235, -1.9), (-.40, .232, -2.03)], .018, 14); tubo('Caucho', [(-.40, .235, -1.9), (-.40, .232, -2.034)], .014, 12)
    tubo(M, [(-.60, 1.0, .98), (-.615, 1.22, .90), (-.63, 1.42, .82)], .0028, 6)                                      # antena
    for x0 in (.46, -.12):                                                                                         # limpiaparabrisas
        a = np.array([x0, .965, 1.068]); b = np.array([x0 - .36, 1.045, .985]); tubo(M, [a, (a + b) / 2 + np.array([0, .018, .012]), b + np.array([0, .01, .008])], .0055, 6)
        tubo(M, [b + np.array([-.13, -.016, .012]), b + np.array([.20, .012, .012])], .004, 6)
    bloque(M, (0, .225, -.1), (.60, .035, 1.55), .03); bloque(M, (0, .30, 1.52), (.40, .09, .32), .04); bloque(M, (0, .30, -1.55), (.44, .06, .38), .04)   # bajos
    for z in (1.52 * K, -1.25 * K): tubo('Caucho', [(-.66, .277, z), (.66, .277, z)], .03, 10)
def lineas(S):
    """Juntas de puertas, cofre y cajuela: se proyectan sobre la lámina original."""
    V, J = max(S['*4'], key=lambda q: len(q[1])); T = V[J]; a, e1, e2 = T[:, 0], T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]
    def toca(o, d):
        h = np.cross(d, e2); q = (e1 * h).sum(1); q = np.where(np.abs(q) < 1e-9, np.nan, q); s = o - a; u = (s * h).sum(1) / q; w = np.cross(s, e1); v = (d * w).sum(1) / q; t = (e2 * w).sum(1) / q
        t = np.where((u >= -1e-4) & (v >= -1e-4) & (u + v <= 1.0001) & (t > 0), t, np.inf); k = np.nanmin(np.where(np.isnan(t), np.inf, t)); return o + d * k if np.isfinite(k) else None
    def traza(ruta, lanza):
        q = np.array(ruta, float); L = []
        for p0, p1 in zip(q[:-1], q[1:]):
            n = max(2, int(np.linalg.norm(p1 - p0) / .03)); L += [p0 + (p1 - p0) * k / n for k in range(n)]
        L.append(q[-1]); tramo = []
        for p in L + [None]:
            x = lanza(p) if p is not None else None
            if x is None or (tramo and np.linalg.norm(x - tramo[-1]) > .12):
                if len(tramo) > 2: tubo('Moldura', tramo, .0026, 5)
                tramo = []
            if x is not None: tramo.append(x)
    for s in (1, -1):
        lado = lambda p: toca(np.array([s * 1.5, p[1], p[0]]), np.array([-s, 0., 0.]))
        traza([(.635, .905), (.648, .70), (.648, .33)], lado); traza([(-.075, .895), (-.075, .33)], lado); traza([(-1.07, .925), (-1.05, .80), (-.95, .725)], lado); traza([(.648, .33), (-.74, .33)], lado)
    arriba = lambda p: toca(np.array([p[0], 2., p[1]]), np.array([0., -1., 0.]))
    traza([(-.66, 2.02), (-.69, 1.55), (-.70, 1.02)], arriba); traza([(.66, 2.02), (.69, 1.55), (.70, 1.02)], arriba); traza([(-.70, 1.02), (.70, 1.02)], lambda p: toca(np.array([p[0], 2., p[1] + .05 - .1 * (p[0] / .7) ** 2]), np.array([0., -1., 0.])))
    traza([(-.64, -1.58), (-.66, -1.98)], arriba); traza([(.64, -1.58), (.66, -1.98)], arriba)
def exportar(ruta):
    Bf, V, A = bytearray(), [], []; orden = list(MAT)
    def acc(x, tipo, comp, t, **k):
        while len(Bf) % 4: Bf.append(0)
        d = x.tobytes(); V.append({'buffer': 0, 'byteOffset': len(Bf), 'byteLength': len(d), 'target': t}); Bf.extend(d); A.append({'bufferView': len(V) - 1, 'componentType': comp, 'count': x.size if tipo == 'SCALAR' else len(x), 'type': tipo, **k}); return len(A) - 1
    nodos, mallas = [{'name': 'variant-0', 'children': []}], []
    for nombre, G in PZ.items():
        pos = G.pop('_pos', None); pr = []
        for mat, L in G.items():
            k = 0; P, N, I = [], [], []
            for p, n, i in L: P.append(p); N.append(n); I.append(i + k); k += len(p)
            P, N, I = (np.vstack(P) / ALTO).astype('<f4'), np.vstack(N).astype('<f4'), np.vstack(I)
            q, inv = np.unique(np.round(np.hstack([P, N * .5]), 4), axis=0, return_inverse=True); F = np.zeros((len(q), 6), '<f4'); F[inv.ravel()] = np.hstack([P, N]); I = inv.ravel()[I]; P, N = F[:, :3].copy(), F[:, 3:].copy()
            pr.append({'attributes': {'POSITION': acc(P, 'VEC3', 5126, 34962, min=P.min(0).tolist(), max=P.max(0).tolist()), 'NORMAL': acc(N, 'VEC3', 5126, 34962)}, 'indices': acc(I.ravel().astype('<u4'), 'SCALAR', 5125, 34963), 'material': orden.index(mat)})
            if not nombre.startswith('wheel') or nombre.endswith('-0'): print(nombre, mat, len(I))
        mallas.append({'name': nombre, 'primitives': pr}); nodos.append({'name': nombre, 'mesh': len(mallas) - 1, **({'translation': [float(v) / ALTO for v in pos]} if pos else {})}); nodos[0]['children'].append(len(nodos) - 1)
    mats = [{'name': m, 'doubleSided': bool(d), 'pbrMetallicRoughness': {'baseColorFactor': [*c, a], 'metallicFactor': me, 'roughnessFactor': ro}, **({'alphaMode': 'BLEND'} if a < 1 else {})} for m, (c, me, ro, a, d) in MAT.items()]
    while len(Bf) % 4: Bf.append(0)
    J = json.dumps({'asset': {'version': '2.0', 'generator': 'Media Luna jetta'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': nodos, 'meshes': mallas, 'materials': mats, 'bufferViews': V, 'accessors': A, 'buffers': [{'byteLength': len(Bf)}]}, separators=(',', ':'), ensure_ascii=False).encode(); J += b' ' * (-len(J) % 4)
    open(ruta, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(J) + len(Bf)) + struct.pack('<II', len(J), 0x4E4F534A) + J + struct.pack('<II', len(Bf), 0x004E4942) + Bf)
if __name__ == '__main__': S = construir(sys.argv[1]); lineas(S); interior(); detalles(); exportar(sys.argv[2])
