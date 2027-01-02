"""Portón eléctrico corredizo: dos pilares de piedra, hoja de acero, riel, motor, sensores y baliza.
Uso: python3 tools/porton/generar.py salida.glb
Metros reales, origen al centro del paso, frente (+Z) hacia la calle. El nodo `hoja-corrediza`
se desliza hacia +X; las medidas del paso y del recorrido van en `gate` del catálogo."""
import io, json, struct, sys
from pathlib import Path
import numpy as np
from PIL import Image
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'flora'))
from pintura import pf
PASO, PILAR, ALTO = 6.0, .84, 2.28          # claro libre, lado del pilar y alto sin remate
ZH, LARGO, VIAJE = -.66, 6.86, 6.45          # plano de la hoja, su largo y lo que se recorre
rng = np.random.default_rng(21)
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)

class Pieza:
    def __init__(s): s.p, s.n, s.u, s.c, s.i, s.k = [], [], [], [], [], 0
    def add(s, p, n, u, c, i):
        s.p.append(p); s.n.append(n); s.u.append(u); s.c.append(np.broadcast_to(c, (len(p), 3))); s.i.append(np.asarray(i) + s.k); s.k += len(p)
CARAS = [(a, g) for a in range(3) for g in (1, -1)]
def caja(M, lo, hi, col=1., bisel=.006, omitir=(), uv=1.):
    """Caja con aristas biseladas (normales suaves sólo en el bisel)."""
    lo, hi = np.array(lo, float), np.array(hi, float); c, h = (lo + hi) / 2, (hi - lo) / 2; b = min(bisel, h.min() * .8)
    for a, g in CARAS:
        if (a, g) in omitir: continue
        r, t = [(1, 2), (2, 0), (0, 1)][a]; P, N, U = [], [], []
        for y in (-1, -.999, .999, 1):
            for x in (-1, -.999, .999, 1):
                p = np.zeros(3); n = np.zeros(3); bx, by = abs(x) == 1, abs(y) == 1
                p[r] = np.sign(x) * (h[r] - (0 if bx else b)); p[t] = np.sign(y) * (h[t] - (0 if by else b)); p[a] = g * (h[a] - (b * .5 if bx or by else 0))
                n[a] = 1. * g; n[r] = np.sign(x) * (.7 if bx else 0); n[t] = np.sign(y) * (.7 if by else 0)
                P.append(c + p); N.append(n); q = c + p; U.append([q[r] * uv, q[t] * uv] if a != 0 else [q[2] * uv, q[1] * uv])
        I = [[j * 4 + k, j * 4 + k + 1, j * 4 + k + 5, j * 4 + k, j * 4 + k + 5, j * 4 + k + 4] for j in range(3) for k in range(3)]
        I = np.array(I).reshape(-1, 3); I = I if g > 0 else I[:, ::-1]
        M.add(np.array(P), unit(np.array(N)), np.array(U), col, I)
def cilindro(M, c, r, h, eje=1, n=18, col=1., r2=None):
    r2 = r if r2 is None else r2; a = np.linspace(0, 2 * np.pi, n + 1); r_, t_ = [(1, 2), (2, 0), (0, 1)][eje]; c = np.array(c, float)
    def punto(R, y): p = np.zeros((n + 1, 3)); p[:, r_] = R * np.cos(a); p[:, t_] = R * np.sin(a); p[:, eje] = y; return p
    P = np.vstack([punto(r, -h / 2), punto(r2, h / 2)]); N = P.copy(); N[:, eje] = 0
    I = np.array([[k, k + 1, k + n + 2, k, k + n + 2, k + n + 1] for k in range(n)]).reshape(-1, 3)
    M.add(P + c, unit(N), np.stack([np.tile(a / 6.28, 2), np.repeat([0, h], n + 1)], 1), col, I)
    for g, R in ((-1, r), (1, r2)):
        P = np.vstack([punto(R, g * h / 2), [[0, 0, 0]]]); P[-1, eje] = g * h / 2; N = np.zeros_like(P); N[:, eje] = g
        I = np.array([[n + 1, k, k + 1] for k in range(n)]); M.add(P + c, N, P[:, [r_, t_]], col, I if g > 0 else I[:, ::-1])
TONOS = np.array([[.80, .70, .55], [.72, .63, .50], [.62, .57, .49], [.86, .76, .60], [.66, .52, .38], [.55, .52, .47], [.78, .66, .47]])
def piedra(M, lo, hi, fuera, radio=.035, m=5, rug=.011):
    """Piedra labrada: caja redondeada con relieve propio. `fuera` = caras visibles."""
    lo, hi = np.array(lo, float), np.array(hi, float); c, h = (lo + hi) / 2, (hi - lo) / 2; r = min(radio, h.min() * .75)
    f = rng.uniform(0, 50, 3); w = rng.uniform(3, 6, (4, 3)); giro = rng.uniform(0, 6, 4); tono = TONOS[rng.integers(len(TONOS))] * rng.uniform(.84, 1.1) * (1 + rng.normal(size=3) * .02); du = rng.uniform(0, .45, 2)
    def forma(q):
        d = np.clip(q, -(h - r), h - r); n = unit(q - d + 1e-7 * np.sign(q)); p = d + n * r
        e = sum(np.sin((p + c + f) @ w[k] * (1 + k) * 1.5 + giro[k]) / (1 + k) for k in range(4)) * rug; return p + n * e[:, None]
    g = np.linspace(-1, 1, m); g = np.sign(g) * np.abs(g) ** .6
    for a, s in fuera:
        R, T = [(1, 2), (2, 0), (0, 1)][a]; Y, X = np.meshgrid(g, g, indexing='ij'); q = np.zeros((m * m, 3)); q[:, a] = s * h[a]; q[:, R] = X.ravel() * h[R]; q[:, T] = Y.ravel() * h[T]
        e = 1e-3; p = forma(q); A, B = q.copy(), q.copy(); A[:, R] += e; B[:, T] += e; A2, B2 = q.copy(), q.copy(); A2[:, R] -= e; B2[:, T] -= e
        n = unit(np.cross(forma(A) - forma(A2), forma(B) - forma(B2))) * s
        borde = np.maximum(np.abs(X), np.abs(Y)).ravel() ** 6; col = tono * (1 - .34 * borde)[:, None]
        h_, v_ = (2, 1) if a == 0 else (0, 2) if a == 1 else (0, 1)
        I = np.array([[j * m + k, j * m + k + 1, j * m + k + m + 1, j * m + k, j * m + k + m + 1, j * m + k + m] for j in range(m - 1) for k in range(m - 1)]).reshape(-1, 3)
        M.add(p + c, n, np.stack([(p[:, h_] + h[h_]) * .8 + du[0], (p[:, v_] + h[v_]) * .8 + du[1]], 1), col, I if s > 0 else I[:, ::-1])
def pilar(R, C, x):
    L, j = PILAR / 2, .012; caja(C, (x - L + .05, -.6, -L + .05), (x + L - .05, ALTO, L - .05), (.66, .62, .55), uv=.8)
    caja(C, (x - L - .05, -.6, -L - .05), (x + L + .05, .07, L + .05), (.70, .68, .63), bisel=.02, uv=.8)
    y, k = .075, 0
    while y < ALTO - .09:
        alto = min(rng.uniform(.17, .29), ALTO - y); alto = ALTO - y if ALTO - y - alto < .12 else alto
        # Cada hilada rodea el pilar y traba la esquina alternando el sentido.
        for cara in range(4):
            ini, fin = (-L, L - .2) if k % 2 == 0 else (-L + .2, L); n = rng.choice([1, 2, 2, 3]) if alto > .2 else rng.choice([2, 2, 3]); cortes = np.linspace(ini, fin, n + 1); cortes[1:-1] += rng.uniform(-.06, .06, n - 1)
            for a, b in zip(cortes[:-1], cortes[1:]):
                s = rng.uniform(-.008, .018); esquina_a, esquina_b = a <= -L + .001, b >= L - .001
                la, lb = a - (s if esquina_a else -j / 2), b + (s if esquina_b else -j / 2)
                # marco local: u a lo largo de la cara, w hacia afuera
                u0, u1, w0, w1 = la, lb, L - .2, L + s
                if cara == 0: lo, hi, f = (x + u0, y, w0), (x + u1, y + alto - j, w1), [(2, 1), (0, -1), (0, 1)]
                elif cara == 1: lo, hi, f = (x + w0, y, -u1), (x + w1, y + alto - j, -u0), [(0, 1), (2, 1), (2, -1)]
                elif cara == 2: lo, hi, f = (x - u1, y, -w1), (x - u0, y + alto - j, -w0), [(2, -1), (0, -1), (0, 1)]
                else: lo, hi, f = (x - w1, y, u0), (x - w0, y + alto - j, u1), [(0, -1), (2, 1), (2, -1)]
                piedra(R, lo, hi, f + [(1, 1), (1, -1)], m=5)
        y += alto; k += 1
    piedra(R, (x - L - .085, ALTO + .005, -L - .085), (x + L + .085, ALTO + .125, L + .085), CARAS, radio=.03, m=11, rug=.006)
    piedra(R, (x - L + .10, ALTO + .115, -L + .10), (x + L - .10, ALTO + .215, L - .10), CARAS, radio=.045, m=9, rug=.005)
def construir():
    F = {k: Pieza() for k in ('roca', 'mortero', 'acero', 'caja', 'negro', 'baliza')}; H = {k: Pieza() for k in ('acero', 'negro')}
    X = PASO / 2 + PILAR / 2; fin = -PASO / 2 - .36 + LARGO + VIAJE + .12; G = (.62, .62, .62)
    for x in (-X, X): pilar(F['roca'], F['mortero'], x)
    # Cimiento corrido y riel
    caja(F['mortero'], (-X - .30, -.55, ZH - .17), (fin + .15, .035, ZH + .17), (.72, .71, .67), bisel=.015, uv=.8)
    caja(F['acero'], (-X - .25, .03, ZH - .035), (fin + .1, .042, ZH + .035), G, bisel=.002); caja(F['acero'], (-X - .25, .04, ZH - .008), (fin + .1, .062, ZH + .008), G, bisel=.003)
    # Hoja: marco, barrotes, refuerzos y ruedas
    a, b, y0, y1, A = -PASO / 2 - .36, -PASO / 2 - .36 + LARGO, .15, 1.98, H['acero']
    marco = lambda lo, hi: caja(A, lo, hi, 1., bisel=.007)
    marco((a, y0, ZH - .04), (b, y0 + .11, ZH + .04)); marco((a, y1 - .07, ZH - .032), (b, y1, ZH + .032))
    for x in np.linspace(a, b - .08, 5): marco((x, y0 + .1, ZH - .034), (x + .08, y1 - .06, ZH + .034))
    for y in (.62, .735, 1.72): marco((a + .07, y, ZH - .016), (b - .07, y + .035, ZH + .016))
    for x in np.arange(a + .165, b - .1, .118): caja(A, (x - .0105, y0 + .1, ZH - .0105), (x + .0105, y1 - .06, ZH + .0105), 1., bisel=.003, omitir=((1, 1), (1, -1)))
    for x in np.arange(a + .106, b - .1, .118):  # refuerzo inferior más cerrado
        caja(A, (x - .008, y0 + .1, ZH - .008), (x + .008, .63, ZH + .008), 1., bisel=.002, omitir=((1, 1), (1, -1)))
    caja(A, (a + .1, y0 - .022, ZH - .062), (b - .1, y0 + .018, ZH - .04), .8, bisel=.002)            # cremallera
    for x in np.arange(a + .12, b - .12, .06): caja(A, (x, y0 - .04, ZH - .06), (x + .028, y0 - .02, ZH - .042), .8, bisel=.002, omitir=((1, 1),))
    for x in (a + .55, (a + b) / 2, b - .55): cilindro(H['negro'], (x, .124, ZH), .066, .036, eje=2, n=24); cilindro(A, (x, .124, ZH), .03, .05, eje=2)
    caja(H['negro'], (a - .03, y0 + .05, ZH - .03), (a, y1 - .05, ZH + .03), bisel=.012)               # banda de contacto
    # Poste guía con rodillos, tope y recibidor
    for x in (X + .05, X + .75):
        for z in (-.13, .13): caja(F['acero'], (x - .035, -.3, ZH + z - .035), (x + .035, 2.16, ZH + z + .035), 1.) if z < 0 or x > X + .3 else None
        caja(F['acero'], (x - .035, 2.09, ZH - .165), (x + .035, 2.16, ZH + .165), 1.)
        for z in (-.062, .062): cilindro(F['negro'], (x, 2.02, ZH + z), .028, .13)
    caja(F['acero'], (fin, -.3, ZH - .04), (fin + .08, 1.25, ZH + .04), 1.); caja(F['negro'], (fin - .03, .5, ZH - .03), (fin, .62, ZH + .03))
    for z in (-.075, .055): caja(F['acero'], (-PASO / 2 - .40, .3, ZH + z), (-PASO / 2 - .22, 1.9, ZH + z + .02), 1.)
    caja(F['acero'], (-PASO / 2 - .42, .3, ZH - .075), (-PASO / 2 - .398, 1.9, ZH + .24), 1.)
    # Motor, tablero, fotoceldas y baliza
    mx, mz = X + .40, ZH - .30
    caja(F['mortero'], (mx - .24, -.5, mz - .18), (mx + .24, .07, mz + .18), (.72, .71, .67), bisel=.015, uv=.8)
    caja(F['caja'], (mx - .17, .07, mz - .12), (mx + .17, .40, mz + .12), (.80, .80, .78), bisel=.03); caja(F['negro'], (mx - .175, .30, mz - .125), (mx + .175, .315, mz + .125), bisel=.004)
    cilindro(F['acero'], (mx, .13, ZH - .10), .045, .07, eje=2, n=16)
    for s in (-1, 1):
        for z in (.18,):
            xi = s * (PASO / 2 - .012); caja(F['negro'], (min(xi, xi - s * .045), .50, z - .035), (max(xi, xi - s * .045), .62, z + .035), bisel=.01); cilindro(F['baliza'], (xi - s * .048, .575, z), .013, .008, eje=0, n=12)
    caja(F['caja'], (PASO / 2 + .28, 1.18, PILAR / 2 + .012), (PASO / 2 + .46, 1.46, PILAR / 2 + .075), (.34, .35, .36), bisel=.012)   # intercomunicador
    caja(F['negro'], (PASO / 2 + .305, 1.34, PILAR / 2 + .07), (PASO / 2 + .435, 1.43, PILAR / 2 + .079), bisel=.003)
    cilindro(F['baliza'], (PASO / 2 + .37, 1.25, PILAR / 2 + .077), .014, .01, eje=2, n=14)
    t = ALTO + .21; cilindro(F['negro'], (X, t + .02, 0), .075, .05, n=24); cilindro(F['baliza'], (X, t + .10, 0), .062, .12, n=24, r2=.052); cilindro(F['negro'], (X, t + .17, 0), .056, .02, n=24, r2=.03)
    return F, H
def texturas():
    n = 512; u, v = np.meshgrid(np.arange(n) / n, np.arange(n) / n); a = pf(u, v, 5, 7, o=6, seed=3); b = pf(u, v, 24, 30, o=4, seed=9); veta = pf(u, v, 2, 16, o=4, seed=14)
    a, b, veta = [(x - x.mean()) / (x.std() + 1e-6) for x in (a, b, veta)]; h = a * .55 + b * .35 + veta * .3; picos = np.clip((b - 1.3) * .5, 0, 1)
    base = np.clip(.86 + .07 * a[..., None] * [1, .95, .85] + .045 * b[..., None] + .05 * veta[..., None] * [1, .9, .7] - .30 * picos[..., None], .2, 1)
    def normal(h, f): gy, gx = np.gradient(h); k = unit(np.stack([-gx * f, gy * f, np.ones_like(h)], -1)); return k * .5 + .5
    grano = pf(u, v, 60, 60, o=3, seed=30); grano = (grano - grano.mean()) / grano.std(); m = np.clip(.88 + .05 * grano + .05 * a, .3, 1)[..., None] * np.ones(3)
    im = lambda x, q: (lambda o: (Image.fromarray((np.clip(x, 0, 1) * 255 + .5).astype(np.uint8)).save(o, 'JPEG', quality=q), o.getvalue())[1])(io.BytesIO())
    return [im(base, 84), im(normal(h, 1.5), 86), im(m, 80), im(normal(grano * .5 + a * .4, .8), 84)]
def exportar(ruta):
    F, H = construir(); B, V, ACC = bytearray(), [], []
    def vista(d, t=None):
        while len(B) % 4: B.append(0)
        V.append({'buffer': 0, 'byteOffset': len(B), 'byteLength': len(d), **({'target': t} if t else {})}); B.extend(d); return len(V) - 1
    def acc(x, tipo, comp, t, **k): ACC.append({'bufferView': vista(x.tobytes(), t), 'componentType': comp, 'count': len(x) if tipo != 'SCALAR' else x.size, 'type': tipo, **k}); return len(ACC) - 1
    img = [{'bufferView': vista(d), 'mimeType': 'image/jpeg'} for d in texturas()]
    pbr = lambda c, m, r, t=None: {'baseColorFactor': [*c, 1], 'metallicFactor': m, 'roughnessFactor': r, **({'baseColorTexture': {'index': t}} if t is not None else {})}
    MAT = {'roca': {'name': 'Roca labrada', 'pbrMetallicRoughness': pbr((1, 1, 1), 0, .93, 0), 'normalTexture': {'index': 1}},
           'mortero': {'name': 'Concreto', 'pbrMetallicRoughness': pbr((.9, .9, .9), 0, .96, 2), 'normalTexture': {'index': 3}},
           'acero': {'name': 'Acero pintado grafito', 'pbrMetallicRoughness': pbr((.055, .06, .065), .5, .5)},
           'caja': {'name': 'Gabinete esmaltado', 'pbrMetallicRoughness': pbr((.75, .75, .73), 0, .5)},
           'negro': {'name': 'Caucho negro', 'pbrMetallicRoughness': pbr((.02, .02, .022), 0, .75)},
           'baliza': {'name': 'Baliza ambar', 'pbrMetallicRoughness': pbr((.95, .36, .03), 0, .3), 'emissiveFactor': [.35, .11, .005]}}
    orden = list(MAT)
    def malla(nombre, S):
        pr = []
        for k, M in S.items():
            p = np.vstack(M.p).astype('<f4'); i = np.vstack(M.i).ravel(); c = np.vstack(M.c)
            pr.append({'attributes': {'POSITION': acc(p, 'VEC3', 5126, 34962, min=p.min(0).tolist(), max=p.max(0).tolist()), 'NORMAL': acc(np.vstack(M.n).astype('<f4'), 'VEC3', 5126, 34962), 'TEXCOORD_0': acc(np.vstack(M.u).astype('<f4'), 'VEC2', 5126, 34962),
                **({'COLOR_0': acc(np.hstack([np.clip(c * 255, 0, 255), np.full((len(c), 1), 255)]).astype('u1'), 'VEC4', 5121, 34962, normalized=True)} if k in ('roca', 'mortero') else {})},
                'indices': acc(i.astype('<u4'), 'SCALAR', 5125, 34963), 'material': orden.index(k)})
            print(nombre, k, len(i) // 3)
        return {'name': nombre, 'primitives': pr}
    J = {'asset': {'version': '2.0', 'generator': 'Media Luna porton'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'name': 'variant-0', 'children': [1, 2]}, {'name': 'porton-fijo', 'mesh': 0}, {'name': 'hoja-corrediza', 'mesh': 1}],
         'meshes': [malla('porton-fijo', F), malla('hoja-corrediza', H)], 'materials': list(MAT.values()), 'textures': [{'source': i, 'sampler': 0} for i in range(4)], 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}], 'images': img, 'bufferViews': V, 'accessors': ACC}
    while len(B) % 4: B.append(0)
    J['buffers'] = [{'byteLength': len(B)}]; j = json.dumps(J, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    Path(ruta).write_bytes(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(B)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(B), 0x004E4942) + B)
if __name__ == '__main__': exportar(sys.argv[1])
