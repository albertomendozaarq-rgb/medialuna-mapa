"""Base para edificios: texturas propias, muros con vanos y exportación a GLB. Metros, frente +Z."""
import io, json, struct, sys
from pathlib import Path
import numpy as np
from PIL import Image
T = Path(__file__).resolve().parents[1]; sys.path[:0] = [str(T / 'gente'), str(T / 'flora')]
from formas import Mueble, rot, unit
from pintura import pf
def jpg(a, q=86): o = io.BytesIO(); Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(o, 'JPEG', quality=q); return o.getvalue()
def normal(h, f): gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2; return unit(np.stack([-gx * f, gy * f, np.ones_like(h)], -1)) * .5 + .5
def rejilla(w, h): return np.meshgrid(np.arange(w) / w, np.arange(h) / h)
def est(x): return (x - x.mean()) / (x.std() + 1e-6)
def tabique(w=1024, h=820, nx=6, ny=16, seed=4, pal=None, brillo=1.22):
    """Tabique recocido de colores mezclados con junta ancha. Cubre 1.60 × 1.28 m y se repite."""
    r = np.random.default_rng(seed); u, v = rejilla(w, h); g1, g2, g3 = est(pf(u, v, 8, 8, 5, 3)), est(pf(u, v, 60, 50, 3, 9)), est(pf(u, v, 24, 20, 3, 5))
    U, V = u + .0035 * g1 / nx * 2 + .0006 * g2, v + .0035 * est(pf(u, v, 10, 9, 4, 12)) / 2; f = np.floor(V * ny).astype(int) % ny; fx = U * nx + np.where(f % 2, .5, 0) + r.uniform(-.09, .09, ny)[f]; c = np.floor(fx).astype(int) % nx; dx, dy = np.abs(fx % 1 - .5) * 2, np.abs(V * ny % 1 - .5) * 2
    tam = r.uniform(-.03, .03, (ny, nx)); px, py = 1 / nx * 1.6, 1.28 / ny; d = np.minimum((1 - dx) * px / 2 - .010 + tam[f, c] * .08, (1 - dy) * py / 2 - .0095 + r.uniform(-.002, .003, (ny, nx))[f, c]) + .0022 * g3; m = np.clip(d / .006, 0, 1); m = m * m * (3 - 2 * m)
    P = np.array([[.58, .36, .29], [.52, .31, .26], [.64, .44, .35], [.45, .30, .27], [.64, .50, .41], [.40, .31, .29], [.57, .39, .32], [.51, .42, .37]]); col = P[r.choice(8, (ny, nx), p=[.2, .16, .15, .12, .11, .08, .1, .08])] * r.uniform(.82, 1.14, (ny, nx, 1)) if pal is None else np.array(pal)[r.integers(len(pal), size=(ny, nx))] * r.uniform(.82, 1.14, (ny, nx, 1)); b = col[f, c] * (1 + .10 * g1 + .07 * g2 + .05 * g3)[..., None]; manch = np.clip(est(pf(u, v, 30, 24, 4, 21)) - 1.0, 0, 1)[..., None]; b = b * (1 - .5 * manch) + np.array([.63, .58, .52]) * .5 * manch
    j = np.array([.60, .56, .50]) * (1 + .07 * g2 + .05 * g1)[..., None]; a = j * (1 - m[..., None]) + b * m[..., None]; a *= (1 - .22 * np.exp(-(d / .0045) ** 2))[..., None]
    return jpg(a * brillo, 86), jpg(normal(m * 3.2 + .35 * g2 * m + .35 * g3 + .3 * g1, 1.15), 84)
def cascaron(w=1024, h=1024):
    """Pintura roja asoleada, con zonas deslavadas y descarapeladas. Cubre 2.4 m."""
    u, v = rejilla(w, h); a, b, c = est(pf(u, v, 4, 4, 6, 2)), est(pf(u, v, 22, 22, 4, 8)), est(pf(u, v, 70, 70, 3, 11)); esc = np.array([.54, .275, .285]) * (1 + .08 * a + .035 * b + .03 * c)[..., None]
    lav = np.clip((a * .7 + b * .55 - .75) * 2.2, 0, 1)[..., None]; r = esc * (1 - lav * .55) + np.array([.66, .42, .43]) * lav * .55; des = np.clip((b * .8 + est(pf(u, v, 9, 9, 5, 31)) * .9 - 2.75) * 3, 0, 1)[..., None]; r = r * (1 - des * .8) + np.array([.66, .47, .45]) * des * .8; esc_ = est(pf(u, v, 40, 3, 4, 17)); r *= (1 - .05 * np.clip(esc_, 0, 2))[..., None]
    return jpg(r, 85), jpg(normal(a * .5 + b * .22 + c * .10 - des[..., 0] * .8, .9), 82)
def tablon(w=512, h=1024, color=(.050, .034, .026), seed=6, contraste=1.):
    """Madera oscura con veta vertical. Cubre 0.5 × 1 m."""
    u, v = rejilla(w, h); o = est(pf(u, v, 3, 2, 4, seed)); veta = est(pf(u + .006 * o, v, 46, 2, 4, seed + 3)); fina = est(pf(u, v, 120, 5, 3, seed + 5)); k = 1 + contraste * (.26 * veta + .13 * fina + .10 * o); return jpg(np.array(color) ** (1 / 2.2) * k[..., None], 84), jpg(normal(veta * .7 + fina * .4, 1.1), 82)
def concreto(w=1024, h=1024):
    u, v = rejilla(w, h); a, b, c = est(pf(u, v, 3, 3, 6, 5)), est(pf(u, v, 28, 28, 4, 7)), est(pf(u, v, 120, 120, 2, 13)); r = np.array([.66, .62, .56]) * (1 + .07 * a + .035 * b + .04 * c)[..., None]; g = np.clip(1 - np.abs(est(pf(u, v, 5, 5, 5, 44))) * 26, 0, 1); return jpg(r * (1 - .22 * g)[..., None], 84), jpg(normal(a * .3 + b * .25 + c * .22 - g * .7, .8), 82)
def estuco(color, w=512, h=512, seed=3):
    """Aplanado rugoso de color. Cubre 1.6 m."""
    u, v = rejilla(w, h); a, b, c = est(pf(u, v, 3, 3, 5, seed)), est(pf(u, v, 34, 34, 4, seed + 4)), est(pf(u, v, 90, 90, 2, seed + 9)); return jpg(np.array(color) * (1 + .05 * a + .045 * b + .04 * c)[..., None], 84), jpg(normal(b * .55 + c * .35, 1.5), 84)
def ripio(w=1024, h=820, n=620, seed=5):
    """Recubrimiento de trozos de piedra rojiza sin junta. Cubre 1.60 × 1.28 m y se repite."""
    from scipy.spatial import cKDTree
    r = np.random.default_rng(seed); p = r.uniform(0, 1, (n, 2)) * [1.6, 1.28]; g = np.array([(i * 1.6, j * 1.28) for i in (-1, 0, 1) for j in (-1, 0, 1)]); ang = r.uniform(-.5, .5, n); q = (p[None] + g[:, None]).reshape(-1, 2); ide = np.tile(np.arange(n), 9)
    u, v = rejilla(w, h); x, y = u * 1.6 + .006 * est(pf(u, v, 20, 16, 4, 8)), v * 1.28 + .005 * est(pf(u, v, 20, 16, 4, 9)); d, i = cKDTree(q * [1, 1.55]).query(np.stack([x, y * 1.55], -1).reshape(-1, 2), k=2); e = (d[:, 1] - d[:, 0]).reshape(h, w); k = ide[i[:, 0]].reshape(h, w)
    P = np.array([[.50, .27, .19], [.42, .22, .16], [.58, .34, .24], [.36, .20, .16], [.54, .30, .20], [.46, .29, .22]]); col = (P[r.integers(6, size=n)] * r.uniform(.78, 1.18, (n, 1)))[k]; f = est(pf(u, v, 70, 56, 3, 4)); m = np.clip(e / .016, 0, 1); tilt = (r.normal(size=n)[k] * (x - p[k, 0]) * 8 + r.normal(size=n)[k] * (y - p[k, 1]) * 8); tilt = np.clip(tilt, -1, 1)
    return jpg(col * (1 + .09 * f)[..., None] * (.16 + .84 * m)[..., None] * 1.12, 86), jpg(normal(m * 4.2 + tilt * .6 + .3 * f, 1.2), 84)
class Edificio(Mueble):
    """Mueble con superficies por malla paramétrica y muros con vanos."""
    def malla(s, mat, F, nu, nv, uv=None, color=1., inv=False, us=None, vs=None):
        """F(u, v) → puntos; normales por diferencias."""
        us = np.linspace(0, 1, nu + 1) if us is None else np.asarray(us); vs = np.linspace(0, 1, nv + 1) if vs is None else np.asarray(vs); nu, nv = len(us) - 1, len(vs) - 1; U, V = np.meshgrid(us, vs); U, V = U.ravel(), V.ravel(); e = 1e-4; P = F(U, V); a, b = np.clip(U - e, 0, 1), np.clip(U + e, 0, 1); c, d = np.clip(V - e, 0, 1), np.clip(V + e, 0, 1); N = unit(np.cross(F(b, V) - F(a, V), F(U, d) - F(U, c))); N = -N if inv else N
        k = nu + 1; I = np.array([[j * k + i, j * k + i + 1, j * k + i + k + 1, j * k + i, j * k + i + k + 1, j * k + i + k] for j in range(nv) for i in range(nu)]).reshape(-1, 3); W = uv(U, V, P) if uv else np.stack([U, V], 1); C = color(U, V, P, N) if callable(color) else np.ones((len(P), 3)) * np.array(color); s.pon(mat, P, N, W, C, I[:, ::-1] if inv else I); return P, N
    def muro(s, mat, z, n, x0, x1, techo, vanos=(), esc=1.6, paso=.06, color=None, base=0., fondo=0.):
        """Muro en el plano z = cte mirando a n (±1), hasta techo(x), con vanos (xa, xb, ya, yb) y jambas de `fondo`."""
        xs = np.unique(np.round(np.concatenate([np.arange(x0, x1, paso), [x1], [q for v in vanos for q in v[:2]]]), 5)); P, N, U, C, I = [], [], [], [], []
        for a, b in zip(xs[:-1], xs[1:]):
            m = (a + b) / 2; h = sorted((v[2], v[3]) for v in vanos if v[0] < m < v[1]); ya = base; tr = []
            for lo, hi in h: tr.append((ya, ya, lo, lo)); ya = hi
            tr.append((ya, ya, techo(a), techo(b)))
            for p, q, r, t in tr:
                if max(r - p, t - q) < .002: continue
                k = len(P); v = [(a, p), (b, q), (b, t), (a, r)]; P += [(x, y, z) for x, y in v]; U += [(x * n / esc, y / 1.28) for x, y in v]; C += [color(x, y) if color else 1. for x, y in v]; I += [(k, k + 1, k + 2), (k, k + 2, k + 3)] if n > 0 else [(k, k + 2, k + 1), (k, k + 3, k + 2)]
        P = np.array(P, float); s.pon(mat, P, np.tile([0, 0, n], (len(P), 1)), np.array(U), np.array(C)[:, None] * np.ones(3), I)
        for xa, xb, ya, yb in vanos:
            for p, q, nn in (((xa, ya), (xa, yb), (1, 0)), ((xb, yb), (xb, ya), (-1, 0)), ((xa, yb), (xb, yb), (0, -1)), ((xb, ya), (xa, ya), (0, 1))):
                v = np.array([(*p, z), (*q, z), (*q, z - n * fondo), (*p, z - n * fondo)]); l = np.hypot(q[0] - p[0], q[1] - p[1]); i = np.array([[0, 1, 2], [0, 2, 3]]); w = np.cross(v[1] - v[0], v[2] - v[0]); i = i if w @ np.array([*nn, 0]) > 0 else i[:, ::-1]; s.pon(mat, v, np.tile([*nn, 0], (4, 1)), [(0, 0), (l / esc, 0), (l / esc, fondo / esc), (0, fondo / esc)], .8, i)
    def losa(s, mat, pts, y0, y1, esc=1., color=1.):
        """Prisma de contorno cualquiera (antihorario visto desde arriba en x, −z)."""
        from matplotlib.path import Path as Ruta
        from scipy.spatial import Delaunay
        q = np.array(pts, float); d = []
        for a, b in zip(q, np.roll(q, -1, 0)): n = max(1, int(np.linalg.norm(b - a) / .35)); d += [a + (b - a) * k / n for k in range(n)]
        d = np.array(d); R = Ruta(np.vstack([d, d[:1]])); g = np.array([(x, z) for x in np.arange(q[:, 0].min(), q[:, 0].max(), .4) for z in np.arange(q[:, 1].min(), q[:, 1].max(), .4)]); g = g[R.contains_points(g, radius=-.12) & R.contains_points(g)] if len(g) else g; A = np.vstack([d, g]); t = Delaunay(A).simplices; t = t[R.contains_points(A[t].mean(1))]; P = np.stack([A[:, 0], np.full(len(A), y1), A[:, 1]], 1); w = np.cross(P[t[:, 1]] - P[t[:, 0]], P[t[:, 2]] - P[t[:, 0]])[:, 1]; t[w < 0] = t[w < 0][:, ::-1]; s.pon(mat, P, np.tile([0, 1, 0], (len(P), 1)), A / esc, color, t)
        area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(d, np.roll(d, -1, 0))); l = 0
        for a, b in zip(d, np.roll(d, -1, 0)):
            e = np.linalg.norm(b - a); n = unit(np.array([b[1] - a[1], 0, -(b[0] - a[0])]) * (1 if area > 0 else -1)); v = np.array([(a[0], y0, a[1]), (b[0], y0, b[1]), (b[0], y1, b[1]), (a[0], y1, a[1])]); i = np.array([[0, 1, 2], [0, 2, 3]]); i = i if np.cross(v[1] - v[0], v[2] - v[0]) @ n > 0 else i[:, ::-1]; s.pon(mat, v, np.tile(n, (4, 1)), np.array([(l, y0), (l + e, y0), (l + e, y1), (l, y1)]) / esc, .86 * np.ones(3) * color, i); l += e
def exportar(ruta, M, mats):
    """mats: nombre → dict(color, metal, rug, tex=(jpg color, jpg normal|None), alfa, dos, luz)."""
    B, V, A, im, tx = bytearray(), [], [], [], []
    def vista(d, t=None):
        while len(B) % 4: B.append(0)
        V.append({'buffer': 0, 'byteOffset': len(B), 'byteLength': len(d), **({'target': t} if t else {})}); B.extend(d); return len(V) - 1
    def acc(x, tipo, comp, t, **k): A.append({'bufferView': vista(x.tobytes(), t), 'componentType': comp, 'count': x.size if tipo == 'SCALAR' else len(x), 'type': tipo, **k}); return len(A) - 1
    hechas = {}
    def textura(d):
        if d not in hechas: im.append({'bufferView': vista(d), 'mimeType': 'image/jpeg'}); tx.append({'source': len(im) - 1, 'sampler': 0}); hechas[d] = len(tx) - 1
        return {'index': hechas[d]}
    ms, mallas, nodos = [], [], [{'name': 'variant-0', 'children': []}]
    for n, L in M.g.items():
        m = mats[n]; t = m.get('tex'); ms.append({'name': n, 'pbrMetallicRoughness': {'baseColorFactor': [*m.get('color', (1, 1, 1)), m.get('alfa', 1)], 'metallicFactor': m.get('metal', 0), 'roughnessFactor': m.get('rug', .9), **({'baseColorTexture': textura(t[0])} if t else {})}, **({'normalTexture': textura(t[1])} if t and t[1] else {}), **({'alphaMode': 'BLEND'} if m.get('alfa', 1) < 1 else {}), **({'doubleSided': True} if m.get('dos') else {}), **({'emissiveFactor': m['luz']} if m.get('luz') else {})})
        k = 0; I = []
        for q in L: I.append(q[4] + k); k += len(q[0])
        p, nn, u, c = [np.vstack([q[j] for q in L]) for j in range(4)]; I = np.vstack(I); p = p.astype('<f4'); c = np.clip(c, 0, 1)
        mallas.append({'name': n, 'primitives': [{'attributes': {'POSITION': acc(p, 'VEC3', 5126, 34962, min=p.min(0).tolist(), max=p.max(0).tolist()), 'NORMAL': acc(unit(nn).astype('<f4'), 'VEC3', 5126, 34962), 'TEXCOORD_0': acc(u.astype('<f4'), 'VEC2', 5126, 34962), 'COLOR_0': acc(np.hstack([c * 255, np.full((len(c), 1), 255)]).astype('u1'), 'VEC4', 5121, 34962, normalized=True)}, 'indices': acc(I.ravel().astype('<u4'), 'SCALAR', 5125, 34963), 'material': len(ms) - 1}]}); nodos.append({'name': n, 'mesh': len(mallas) - 1}); nodos[0]['children'].append(len(nodos) - 1)
    while len(B) % 4: B.append(0)
    J = {'asset': {'version': '2.0', 'generator': 'Media Luna edificios'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': nodos, 'meshes': mallas, 'materials': ms, 'textures': tx, 'images': im, 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}], 'bufferViews': V, 'accessors': A, 'buffers': [{'byteLength': len(B)}]}
    j = json.dumps(J, separators=(',', ':'), ensure_ascii=False).encode(); j += b' ' * (-len(j) % 4); Path(ruta).write_bytes(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(B)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(B), 0x004E4942) + B); return sum(len(q[4]) for L in M.g.values() for q in L)
