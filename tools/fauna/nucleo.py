"""Núcleo del generador de fauna Media Luna.
Campo de distancia (anatomía) -> malla -> UV -> texturas horneadas -> piel,
pelo o plumas en tarjetas -> esqueleto con pesos -> clips Idle y Walk -> GLB.
Convención: metros, Y arriba, frente en +Z, lado derecho del modelo en x>0 (sufijo .L),
el modelo se describe sólo en x>=0 y se refleja."""
import io, json, struct
import numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter, distance_transform_edt
from scipy.optimize import least_squares
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation as R
from skimage.measure import marching_cubes
from PIL import Image, ImageFile; ImageFile.MAXBLOCK = 2 ** 24
import fast_simplification, xatlas

V = lambda *a: np.array(a, float)
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, t: a + (b - a) * np.asarray(t)[..., None]
def hexc(h): return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
lin = lambda c: np.where(c <= .04045, c / 12.92, ((np.maximum(c, 0) + .055) / 1.055) ** 2.4)

# ------------------------------------------------------------------ ruido
_rng = np.random.default_rng(7)
_vol = _rng.random((96, 96, 96)).astype(np.float32)
def noise(p, freq, seed=0):
    q = (np.asarray(p) * freq + seed * 13.37).reshape(-1, 3).T % 96
    return map_coordinates(_vol, q, order=1, mode='grid-wrap').reshape(np.shape(p)[:-1]) * 2 - 1
def fbm(p, freq, octaves=3, seed=0):
    return sum(noise(p, freq * 2 ** i, seed + i) * .5 ** i for i in range(octaves)) / 1.75
def strands(p, flow, width, length, steps=0, seed=0):
    """Hebras: ruido promediado a lo largo de la dirección del pelo."""
    total = 0; steps = max(steps, int(length / width * 2))
    for t in np.linspace(-.5, .5, steps): total = total + noise(p + flow * (t * length), 1 / width, seed)
    return total / np.sqrt(steps) * 1.4
class Cells:
    """Celdas (mechones de lana, escamas)."""
    def __init__(self, lo, hi, size, seed=1, jitter=.8):
        rng = np.random.default_rng(seed)
        g = np.stack(np.meshgrid(*[np.arange(a - size, b + size, size) for a, b in zip(lo, hi)], indexing='ij'), -1).reshape(-1, 3)
        self.points = g + (rng.random(g.shape) - .5) * size * jitter; self.tree = cKDTree(self.points); self.size = size
    def __call__(self, p):
        d, i = self.tree.query(p.reshape(-1, 3), k=2, workers=-1)
        s = p.shape[:-1]
        return (d[:, 0] / self.size).reshape(s), (d[:, 1] / self.size).reshape(s), i[:, 0].reshape(s)

# ------------------------------------------------------------- primitivas
class Prim:
    def __init__(self, bone, tag, k, flow, cut=False): self.bone, self.tag, self.k, self.flow, self.cut = bone, tag, k, flow, cut
class Cone(Prim):
    def __init__(self, a, b, r1, r2, bone, tag='body', k=.02, flow=None, squash=(1, 1, 1), cut=False):
        a, b = V(*a), V(*b); super().__init__(bone, tag, k, unit(b - a) if flow is None else unit(V(*flow)), cut)
        self.a, self.s = a, V(*squash); self.ba = (b - a) / self.s; self.r1, self.r2 = r1, r2
    def d(self, p):
        q = (p - self.a) / self.s; l2 = self.ba @ self.ba; rr = self.r1 - self.r2; a2 = l2 - rr * rr; il2 = 1 / l2
        y = q @ self.ba; z = y - l2; x2 = ((q * l2 - y[..., None] * self.ba) ** 2).sum(-1); y2 = y * y * l2; z2 = z * z * l2
        k = np.sign(rr) * rr * rr * x2
        d = (np.sqrt(np.maximum(x2 * a2 * il2, 0)) + y * rr) * il2 - self.r1
        d = np.where(np.sign(y) * a2 * y2 < k, np.sqrt(x2 + y2) * il2 - self.r1, d)
        d = np.where(np.sign(z) * a2 * z2 > k, np.sqrt(x2 + z2) * il2 - self.r2, d)
        return d * self.s.min()
class Ell(Prim):
    def __init__(self, c, r, bone, tag='body', k=.03, rot=(0, 0, 0), flow=(0, -.35, -1), cut=False):
        super().__init__(bone, tag, k, unit(V(*flow)), cut); self.c, self.r = V(*c), V(*r); self.m = R.from_euler('xyz', rot, degrees=True).as_matrix()
    def d(self, p):
        q = (p - self.c) @ self.m; k0 = np.linalg.norm(q / self.r, axis=-1); k1 = np.linalg.norm(q / self.r ** 2, axis=-1)
        return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
class Suelo(Prim):
    """corte plano: deja lisa la base de los cascos"""
    def __init__(self, y=0.): super().__init__('', 'corte', .003, V(0, -1, 0), True); self.y = y
    def d(self, p): return p[..., 1] - self.y
def chain(points, radii, bones, tag='body', k=.02, **kw):
    """Tubo por varios puntos; bones puede ser uno o uno por tramo."""
    n = len(points) - 1; bones = [bones] * n if isinstance(bones, str) else bones
    return [Cone(points[i], points[i + 1], radii[i], radii[i + 1], bones[i], tag, k, **kw) for i in range(n)]
def curve(points, n):
    """Catmull-Rom."""
    P = np.array(points, float); P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); out = []
    for u in np.linspace(0, len(P) - 3 - 1e-6, n):
        i = int(u); t = u - i; a, b, c, d = P[i:i + 4]
        out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t ** 3))
    return np.array(out)

# ----------------------------------------------------------------- modelo
class Animal:
    """Hereda y define: prims, bones{nombre:(padre,pos)}, color(), relief(), cards(), eyes, pose()."""
    voxel = .004; faces = 5200; tex = 1024; blend = .012; coarse = 1.; name = 'animal'; ao = .1; bump = 1.
    eyeclear = 1.5; eyes = []; extra_tiles = (); body_material = 'cuerpo'; card_material = 'plumaje'
    def base(self, p):
        q = p.copy(); q[..., 0] = np.abs(q[..., 0]); ds = np.stack([pr.d(q) for pr in self.prims], -1); d = None
        for i, pr in enumerate(self.prims):
            e = ds[..., i]
            if d is None: d = e.copy(); continue
            k = pr.k
            if pr.cut: h = np.clip(.5 - .5 * (d + e) / k, 0, 1); d = d + (-e - d) * h + k * h * (1 - h)
            else: h = np.clip(.5 + .5 * (e - d) / k, 0, 1); d = e + (d - e) * h - k * h * (1 - h)
        return d, ds
    def info(self, p, ds=None):
        """pesos por etiqueta y flujo del pelo"""
        if ds is None: _, ds = self.base(p)
        solid = [i for i, q in enumerate(self.prims) if not q.cut]; e = ds[..., solid]
        w = np.exp(-np.clip((e - e.min(-1, keepdims=True)) / self.blend, 0, 40)); w /= w.sum(-1, keepdims=True)
        tags = {}
        for j, i in enumerate(solid): t = self.prims[i].tag; tags[t] = tags.get(t, 0) + w[..., j]
        flow = np.stack([self.prims[i].flow for i in solid]); f = w @ flow; f[..., 0] *= np.where(p[..., 0] < 0, -1, 1)
        return tags, f
    def tag(self, tags, *names, like): return sum((tags.get(n, 0) for n in names), np.zeros(like.shape[:-1]))
    def displace(self, p, tags): return 0.                       # relieve geométrico (m)
    def sdf(self, p, chunk=400000):
        s = p.shape[:-1]; p = p.reshape(-1, 3); out = np.empty(len(p))
        for i in range(0, len(p), chunk):
            q = p[i:i + chunk]; d, ds = self.base(q); near = np.abs(d) < .05 * self.coarse
            if near.any(): t, _ = self.info(q[near], ds[near]); d[near] -= self.displace(q[near], t)
            out[i:i + chunk] = d
        return out.reshape(s)
    def grad(self, p, e=None, f=None):
        e = e or self.voxel * .5; f = f or self.sdf; k = np.array([[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1.]])
        return unit(sum(f(p + e * q)[..., None] * q for q in k))
    def relief(self, p, n, flow, tags): return 0.                # relieve fino sólo en textura (m)
    def weights(self, p):
        q = p.copy(); q[:, 0] = np.abs(q[:, 0]); _, ds = self.base(q); names = list(self.bones); W = np.zeros((len(p), len(names)))
        solid = [i for i, a in enumerate(self.prims) if not a.cut]; e = ds[:, solid]
        w = np.exp(-np.clip((e - e.min(1, keepdims=True)) / self.blend, 0, 40))
        for j, i in enumerate(solid):
            b = self.prims[i].bone
            if b in self.bones: W[:, names.index(b)] += w[:, j]
            else:
                side = np.clip(p[:, 0] / (self.blend * 1.5) * .5 + .5, 0, 1)
                W[:, names.index(b + '.L')] += w[:, j] * side; W[:, names.index(b + '.R')] += w[:, j] * (1 - side)
        return self.top4(W)
    @staticmethod
    def top4(W):
        idx = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, idx, 1); w /= w.sum(1, keepdims=True); return idx, w
    # -------------------------------------------------------------- cuerpo
    def build_body(self):
        lo, hi = self.bounds; v = self.voxel; lo = V(0, lo[1], lo[2]); n = np.ceil((V(*hi) - lo) / v).astype(int) + 1
        grid = np.stack(np.meshgrid(*[lo[i] + np.arange(n[i]) * v for i in range(3)], indexing='ij'), -1).astype(np.float32).astype(float)
        f = self.sdf(grid); verts, faces, *_ = marching_cubes(f, 0, spacing=(v,) * 3, gradient_direction='ascent'); verts += lo
        faces = self.largest(verts, faces)
        verts, faces = fast_simplification.simplify(verts.astype(np.float32), faces.astype(np.int32), target_count=self.faces // 2, agg=3)
        verts = verts.astype(float); faces = self.largest(verts, faces)
        e = np.sort(faces[:, [0, 1, 1, 2, 2, 0]].reshape(-1, 2), 1); u, c = np.unique(e, axis=0, return_counts=True); rim = np.unique(u[c == 1])
        rim = rim[verts[rim, 0] < v * 3]; verts[:, 0] = np.maximum(verts[:, 0], 0); verts[rim, 0] = 0
        used = np.unique(faces); m = -np.ones(len(verts), int); m[used] = np.arange(len(used)); verts = verts[used]; faces = m[faces]; rim = m[rim]; rim = rim[rim >= 0]
        for _ in range(2): d = self.sdf(verts); g = self.grad(verts); verts -= g * np.clip(d, -v, v)[:, None]; verts[rim, 0] = 0
        a, b, c = (verts[faces[:, i]] for i in range(3)); fn = np.cross(b - a, c - a)
        if (fn * self.grad((a + b + c) / 3)).sum(1).mean() < 0: faces = faces[:, ::-1]
        atlas = xatlas.Atlas(); atlas.add_mesh(verts.astype(np.float32), faces.astype(np.uint32)); po = xatlas.PackOptions(); po.padding = 5; po.resolution = self.tex; po.bilinear = True; po.bruteForce = False
        co = xatlas.ChartOptions(); co.max_cost = 4.; atlas.generate(co, po); vm, fc, uv = atlas[0]
        uv = uv * np.array([atlas.width, atlas.height]) / max(atlas.width, atlas.height)
        P = verts[vm]; N = self.grad(P, v * 2.5, lambda q: self.base(q)[0]); onrim = np.isin(vm, rim); N[onrim, 0] = 0; N = unit(N)
        self.P, self.N, self.F, self.UV = P, N, fc.astype(int), uv
        # tangentes
        T = np.zeros_like(P); B = np.zeros_like(P); tri = self.F; e1, e2 = P[tri[:, 1]] - P[tri[:, 0]], P[tri[:, 2]] - P[tri[:, 0]]; d1, d2 = uv[tri[:, 1]] - uv[tri[:, 0]], uv[tri[:, 2]] - uv[tri[:, 0]]
        det = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]; det[np.abs(det) < 1e-12] = 1e-12
        t = (e1 * d2[:, 1:] - e2 * d1[:, 1:]) / det[:, None]; b = (e2 * d1[:, :1] - e1 * d2[:, :1]) / det[:, None]
        for i in range(3): np.add.at(T, tri[:, i], t); np.add.at(B, tri[:, i], b)
        T = unit(T - N * (T * N).sum(1, keepdims=True)); self.T = T; self.W4 = np.where((np.cross(N, T) * B).sum(1) < 0, -1., 1.)
        self.bake(); return self
    @staticmethod
    def largest(v, f):
        from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
        n = len(v); i = f[:, [0, 1, 2]].ravel(); j = f[:, [1, 2, 0]].ravel(); _, l = connected_components(coo_matrix((np.ones(len(i)), (i, j)), (n, n)), False)
        c = np.bincount(l[f[:, 0]]); return f[c[l[f[:, 0]]] > c.max() * .004]
    def bake(self):
        S = self.tex; tri = np.full((S, S), -1, int); bary = np.zeros((S, S, 3)); uv = self.UV * S - .5
        for k, f in enumerate(self.F):
            a, b, c = uv[f]; x0, y0 = np.floor(np.minimum(np.minimum(a, b), c)).astype(int); x1, y1 = np.ceil(np.maximum(np.maximum(a, b), c)).astype(int) + 1
            x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, S), min(y1, S); det = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
            if abs(det) < 1e-9 or x1 <= x0 or y1 <= y0: continue
            X, Y = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1)); v = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / det; w = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / det; u = 1 - v - w
            m = (u >= -.02) & (v >= -.02) & (w >= -.02); tri[Y[m], X[m]] = k; bary[Y[m], X[m]] = np.stack([u[m], v[m], w[m]], -1)
        mask = tri >= 0; f = self.F[tri[mask]]; bc = bary[mask][..., None]; it = lambda A: (A[f] * bc).sum(1)
        p = it(self.P); n = unit(it(self.N)); t = it(self.T); t = unit(t - n * (t * n).sum(1, keepdims=True)); b = np.cross(n, t) * self.W4[f[:, 0]][:, None]
        for _ in range(3): p = p - self.grad(p) * np.clip(self.sdf(p), -self.voxel * 2, self.voxel * 2)[:, None]
        g = self.grad(p, self.voxel * .35); tags, fl = self.info(p); fl = unit(fl - g * (fl * g).sum(1, keepdims=True))
        e = self.voxel * .22; h0 = self.relief(p, g, fl, tags)
        if not np.isscalar(h0):
            tb = np.cross(g, fl); hs = (self.relief(p + tb * e, g, fl, tags) - h0) / e; hf = (self.relief(p + fl * e, g, fl, tags) - h0) / e
            g = unit(g - self.bump * (tb * np.clip(hs, -1.6, 1.6)[:, None] + fl * np.clip(hf, -1.6, 1.6)[:, None]))
        occ = 0
        for q in (.25, .55, 1.): r = self.ao * q; occ = occ + np.clip((r - self.sdf(p + n * r)) / r, 0, 1) / 3
        ao = 1 - .62 * occ
        col = np.clip(self.color(p, n, tags, fl, h0), 0, 1) * (ao[:, None] ** np.array([.8, 1., 1.1]))
        nm = np.stack([(g * t).sum(1), (g * b).sum(1), (g * n).sum(1)], -1); nm[:, 2] = np.maximum(nm[:, 2], .25); nm = unit(nm)
        # glTF: +Y de la normal hacia V creciente del espacio de tangentes
        A = np.zeros((S, S, 3)); M = np.zeros((S, S, 3)); M[...] = (0, 0, 1); A[mask] = col; M[mask] = nm
        ix = distance_transform_edt(~mask, return_distances=False, return_indices=True); self.albedo = A[tuple(ix)]; self.normalmap = M[tuple(ix)]
    def mirrored(self):
        P, N, T, W = self.P, self.N, self.T, self.W4; m = V(-1, 1, 1); n = len(P)
        return dict(P=np.vstack([P, P * m]), N=np.vstack([N, N * m]), T=np.vstack([np.c_[T, W], np.c_[T * m, -W]]), UV=np.vstack([self.UV] * 2), F=np.vstack([self.F, self.F[:, ::-1] + n]))
    # ------------------------------------------------------------ tarjetas
    def scatter(self, count, keep, seed=3):
        """Puntos repartidos sobre la superficie (ambos lados), densidad según keep(p,tags)."""
        rng = np.random.default_rng(seed); M = self.mirrored(); a, b, c = (M['P'][M['F'][:, i]] for i in range(3)); area = np.linalg.norm(np.cross(b - a, c - a), axis=1)
        n = count * 14; t = rng.choice(len(area), n, p=area / area.sum()); u, v = rng.random((2, n)); f = u + v > 1; u[f], v[f] = 1 - u[f], 1 - v[f]
        p = a[t] + (b - a)[t] * u[:, None] + (c - a)[t] * v[:, None]; tags, fl = self.info(p); k = np.clip(keep(p, tags), 0, 1); ok = rng.random(n) < k; p, k = p[ok], k[ok]
        # eliminación tipo Poisson
        rad = np.sqrt(area.sum() * (ok.mean()) / max(count, 1)) * .78; tree = cKDTree(p); alive = np.ones(len(p), bool); order = []
        for i in range(len(p)):
            if not alive[i]: continue
            order.append(i); alive[tree.query_ball_point(p[i], rad)] = False
            if len(order) >= count * 1.3: break
        p = p[order]; n = self.grad(p, self.voxel * 3, lambda q: self.base(q)[0]); tags, fl = self.info(p); fl = unit(fl - n * (fl * n).sum(1, keepdims=True)); return p, n, fl, tags, rng
    @staticmethod
    def boost(c, g):
        """compensa la luminancia media de la textura para igualar el color del cuerpo"""
        l = lin(np.maximum(np.asarray(c, float), 0)) / g; l = l / np.maximum(l.max(-1, keepdims=True), 1); return np.where(l <= .0031308, l * 12.92, 1.055 * np.maximum(l, 1e-6) ** (1 / 2.4) - .055)
    def begin_cards(self): self.C = dict(P=[], N=[], UV=[], COL=[], F=[], J=[], WT=[]); self.cn = 0; self.tiles = []
    def tile(self, name):
        if name not in self.tiles: self.tiles.append(name)
        return self.tiles.index(name)
    def ribbon(self, path, side, normal, width, tile, color, weights, tip=None, flip=False):
        """Cinta de n puntos. path (n,3), side/normal (3) o (n,3), width (n,) o número."""
        n = len(path); side = np.broadcast_to(side, (n, 3)); normal = np.broadcast_to(normal, (n, 3)); width = np.broadcast_to(width, n)
        P = np.stack([path - side * width[:, None] / 2, path + side * width[:, None] / 2], 1).reshape(-1, 3); N = np.repeat(normal, 2, 0)
        from tarjetas import gain; t = self.tile(tile); color = self.boost(color, gain(tile)); tip = None if tip is None else self.boost(tip, gain(tile)); u0, u1 = (1, 0) if flip else (0, 1); v = np.linspace(0, 1, n); UV = np.stack([np.stack([np.full(n, t + u0 * .96 + .02), v], -1), np.stack([np.full(n, t + u1 * .96 + .02), v], -1)], 1).reshape(-1, 2)
        col = np.broadcast_to(color, (n, 3)) if tip is None else np.stack([mix(np.asarray(color), np.asarray(tip), np.array(s ** 1.5)) for s in v])
        F = [];
        for i in range(n - 1): a = 2 * i; F += [[a, a + 1, a + 2], [a + 1, a + 3, a + 2]]
        F = np.array(F); fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
        if (fn * N[F[:, 0]]).sum() < 0: F = F[:, ::-1]
        C = self.C; C['P'].append(P); C['N'].append(N); C['UV'].append(UV); C['COL'].append(np.repeat(lin(np.clip(col, 0, 1)), 2, 0)); C['F'].append(F + self.cn); self.cn += len(P)
        C['J'].append(np.repeat(weights[0] if weights[0].ndim == 2 else weights[0][None], 2 if weights[0].ndim == 2 else len(P), 0)); C['WT'].append(np.repeat(weights[1] if weights[1].ndim == 2 else weights[1][None], 2 if weights[1].ndim == 2 else len(P), 0))
    def hug(self, P, off):
        """pega puntos a la superficie visible, a la altura off"""
        s = P.shape; P = P.reshape(-1, 3).copy(); off = np.broadcast_to(off, s[:-1]).reshape(-1)
        for _ in range(2): d = self.sdf(P); g = self.grad(P, self.voxel * 2, lambda q: self.base(q)[0]); P -= g * (d - off)[:, None]
        return P.reshape(s)
    def coat(self, count, keep, tile, length, width, lift=.25, droop=.0, rows=3, jitter=.12, turn=.25, seed=3, sink=.1, colorfn=None, tip=None):
        """Siembra mechones o plumas siguiendo el flujo. length/width: número o función(p,tags)."""
        clear = lambda p, t: keep(p, t) * smooth(self.eyes[0][1] * self.eyeclear, self.eyes[0][1] * self.eyeclear * 1.4, np.linalg.norm(p * V(1, 1, 1) * np.where(p[:, :1] < 0, V(-1, 1, 1), V(1, 1, 1)) - V(*self.eyes[0][0]), axis=1)); p, n, fl, tags, rng = self.scatter(count, clear, seed); m = len(p); val = lambda x: x(p, tags) if callable(x) else np.full(m, x)
        L, Wd, lf = val(length), val(width), val(lift); J, Wt = self.weights(p); pc = p.copy(); pc[:, 0] = np.abs(pc[:, 0]); nc = n.copy(); nc[:, 0] *= np.where(p[:, 0] < 0, -1, 1); fc = fl.copy(); fc[:, 0] *= np.where(p[:, 0] < 0, -1, 1)
        col = (colorfn or self.color)(pc, nc, tags, fc, np.zeros(m)); tc = None if tip is None else tip(pc, tags, col)
        tl = tile if isinstance(tile, (list, tuple)) else [tile]
        a = rng.normal(size=m) * turn; S = np.cross(n, fl); Dr = fl * np.cos(a)[:, None] + S * np.sin(a)[:, None]; L = L * rng.uniform(.8, 1.2, m); lf = lf * rng.uniform(.7, 1.3, m); u = np.linspace(0, 1, rows); raw = p[:, None] + Dr[:, None] * (L[:, None] * u)[..., None]
        paths = self.hug(raw, (L * lf)[:, None] * u - (L * sink)[:, None] * (1 - u) ** 2 * .35 + self.voxel * .4); paths[..., 1] -= (L * droop)[:, None] * u * u
        for i in range(m):
            d = Dr[i]; s = np.cross(n[i], d); path = paths[i]; j = 1 + rng.normal() * jitter; self.ribbon(path, s, unit(n[i] + d * .15), Wd[i] * rng.uniform(.85, 1.15), tl[rng.integers(len(tl))], col[i] * j, (J[i], Wt[i]), None if tc is None else tc[i] * j, rng.random() < .5)
    def cards(self): pass
    def rigid(self, **w):
        names = list(self.bones); W = np.zeros((1, len(names)))
        for b, v in w.items(): W[0, names.index(b.replace('_L', '.L').replace('_R', '.R'))] = v
        j, x = self.top4(W); return j[0], x[0]
    # --------------------------------------------------------------- ojos
    def build_eyes(self):
        P, N, UV, F, J, WT = [], [], [], [], [], []; n0 = 0
        for c, r, out, kind in self.eyes:
            for s in (1, -1):
                o = unit(V(*out)); up = unit(V(0, 1, 0) - o * o[1]); rt = np.cross(up, o); nu, nv = 18, 9; th = np.linspace(0, 2 * np.pi, nu + 1); ph = np.linspace(0, np.pi * .56, nv + 1); TH, PH = np.meshgrid(th, ph)
                bulge = 1 + .10 * np.exp(-(PH / .45) ** 2); d = (np.cos(PH)[..., None] * o + np.sin(PH)[..., None] * (np.cos(TH)[..., None] * rt + np.sin(TH)[..., None] * up)).reshape(-1, 3)
                p = V(*c) + d * r * bulge.reshape(-1, 1); rr = (PH / np.pi * .85).ravel(); uv = np.stack([.5 + rr * np.cos(TH.ravel()), .5 - rr * np.sin(TH.ravel())], -1)
                f = []
                for i in range(nv):
                    for j in range(nu): a = i * (nu + 1) + j; f += [[a, a + nu + 1, a + 1], [a + 1, a + nu + 1, a + nu + 2]]
                f = np.array(f); m = V(s, 1, 1); p = p * m; d = d * m
                fn = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]]); f = f[np.linalg.norm(fn, axis=1) > 1e-14]; q = p[f].mean(1) - V(*c) * m
                if (np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]]) * q).sum() < 0: f = f[:, ::-1]
                P.append(p); N.append(d); UV.append(uv); F.append(f + n0); n0 += len(p); w = self.rigid(Head=1.); J.append(np.repeat(w[0][None], len(p), 0)); WT.append(np.repeat(w[1][None], len(p), 0))
        return dict(P=np.vstack(P), N=np.vstack(N), UV=np.vstack(UV), F=np.vstack(F), J=np.vstack(J), WT=np.vstack(WT))
    def eye_texture(self, S=128):
        iris, kind = hexc(self.iris), self.eyes[0][3]; y, x = (np.mgrid[:S, :S] + .5) / S - .5; r = np.hypot(x, y) / .425 * np.pi; a = np.arctan2(y, x)
        fib = .5 + .5 * np.sin(a * 37 + 3 * np.sin(a * 11)); c = iris * (.75 + .45 * smooth(.25, .9, r) * fib + .1)[..., None]
        pup = smooth(.44, .38, r) if kind == 'round' else smooth(.06, 0, np.maximum(np.abs(x) - .105, np.abs(y) - .035) * 4)
        c = mix(c, hexc('#050404'), pup); c = mix(c, hexc('#120c08'), smooth(.95, 1.12, r)); return np.clip(c, 0, 1)
    # ---------------------------------------------------------- animación
    def rest(self, b): return V(*self.bones[b][1])
    def clip(self, name, seconds, frames, fn):
        """fn(fase 0..1) -> {hueso: (euler xyz grados, desplazamiento m)}"""
        ts = np.linspace(0, seconds, frames + 1); tracks = {b: [] for b in self.bones}; moves = {b: [] for b in self.bones}
        for i in range(frames + 1):
            pose = fn((i % frames) / frames)
            for b in self.bones:
                e, t = pose.get(b, ((0, 0, 0), (0, 0, 0))); tracks[b].append(R.from_euler('YXZ', [e[1], e[0], e[2]], degrees=True).as_quat()); moves[b].append(t)
        return dict(name=name, t=ts, rot=tracks, mov=moves)
    def fk(self, pose, upto):
        """posición global de un hueso bajo una pose"""
        path = []; b = upto
        while b: path.append(b); b = self.bones[b][0]
        G = R.identity(); x = V(0, 0, 0); prev = V(0, 0, 0)
        for b in path[::-1]:
            e, t = pose.get(b, ((0, 0, 0), (0, 0, 0))); x = x + G.apply(self.rest(b) - prev + V(*t)); G = G * R.from_euler('YXZ', [e[1], e[0], e[2]], degrees=True); prev = self.rest(b)
        return x, G
    def legs_ik(self, pose, legs, warm):
        """legs: {clave: (huesos[, ...], punta reposo, objetivo, desviación deseada°, pesos)} ajusta rotaciones X."""
        for key, (bones, tip, target, want, wt) in legs.items():
            parent = self.bones[bones[0]][0]; x0, G0 = self.fk(pose, bones[0]); G0i = G0.inv(); goal = G0i.apply(V(*target) - x0); pts = [self.rest(b) for b in bones] + [V(*tip)]; segs = np.diff(pts, axis=0); want = np.radians(want); pitch0 = G0.as_euler('YXZ')[1]
            def tipof(a):
                y, z = 0., 0.; c = 0.
                for s, q in zip(segs, a): c += q; y += s[1] * np.cos(c) - s[2] * np.sin(c); z += s[1] * np.sin(c) + s[2] * np.cos(c)
                return y, z, c
            L = np.abs(segs).sum()
            def cost(a): y, z, c = tipof(a); return np.r_[(y - goal[1]) / L * 60, (z - goal[2]) / L * 60, (c + pitch0 - want[-1]) * wt[-1], (a[:-1] - want[:-1]) * wt[:-1]]
            r = least_squares(cost, warm.get(key, want * .5), method='lm'); warm[key] = r.x
            e0 = pose.get(bones[0], ((0, 0, 0), (0, 0, 0)))
            for b, q in zip(bones, r.x): e, t = pose.get(b, ((0, 0, 0), (0, 0, 0))); pose[b] = ((np.degrees(q), e[1], e[2]), t)
        return pose
    # ---------------------------------------------------------------- GLB
    def export(self, path, clips):
        M = self.mirrored(); J, W = self.weights(M['P']); self.begin_cards(); self.cards(); allP = [M['P']] + self.C['P']; eye = self.build_eyes()
        pts = np.vstack(allP); lo, hi = M['P'][:, 1].min(), pts[:, 1].max(); H = hi - lo; k = 1 / H; off = V(0, -lo, 0); tr = lambda p: (p + off) * k; self.height = H
        g = dict(asset=dict(version='2.0', generator='Media Luna fauna'), scene=0, scenes=[dict(nodes=[0])], nodes=[], meshes=[], materials=[], textures=[], images=[], samplers=[dict(magFilter=9729, minFilter=9987, wrapS=33071, wrapT=33071)], accessors=[], bufferViews=[], skins=[], animations=[]); buf = bytearray()
        def view(b, target=None):
            while len(buf) % 4: buf.append(0)
            d = dict(buffer=0, byteOffset=len(buf), byteLength=len(b)); buf.extend(b)
            if target: d['target'] = target
            g['bufferViews'].append(d); return len(g['bufferViews']) - 1
        def acc(a, ct, ty, target=None, mm=False, norm=False):
            a = np.ascontiguousarray(a); d = dict(bufferView=view(a.tobytes(), target), componentType=ct, count=len(a), type=ty)
            if norm: d['normalized'] = True
            if mm: d['min'] = np.atleast_1d(a.min(0)).tolist(); d['max'] = np.atleast_1d(a.max(0)).tolist()
            g['accessors'].append(d); return len(g['accessors']) - 1
        def image(arr, kind):
            arr = (np.clip(arr, 0, 1) * 255 + .5).astype(np.uint8); o = io.BytesIO()
            if kind == 'png': Image.fromarray(arr).save(o, 'PNG', optimize=True)
            else: Image.fromarray(arr).save(o, 'JPEG', quality=kind, subsampling=0, optimize=True)
            g['images'].append(dict(bufferView=view(o.getvalue()), mimeType='image/png' if kind == 'png' else 'image/jpeg')); g['textures'].append(dict(sampler=0, source=len(g['images']) - 1)); return len(g['textures']) - 1
        def mat(name, tex, nm=None, rough=.9, **kw): g['materials'].append(dict(name=name, pbrMetallicRoughness=dict(baseColorTexture=dict(index=tex), metallicFactor=0, roughnessFactor=rough), **({'normalTexture': dict(index=nm)} if nm is not None else {}), **kw)); return len(g['materials']) - 1
        def prim(P, N, UV, F, J, W, m, T=None, C=None):
            w = (W * 255 + .5).astype(int); w[:, 0] += 255 - w.sum(1); at = dict(POSITION=acc(tr(P).astype('<f4'), 5126, 'VEC3', 34962, True), NORMAL=acc(np.c_[np.round(unit(N) * 127), np.zeros(len(N))].astype('i1'), 5120, 'VEC3', 34962, norm=True), TEXCOORD_0=acc(UV.astype('<f4'), 5126, 'VEC2', 34962), JOINTS_0=acc(J.astype('u1'), 5121, 'VEC4', 34962), WEIGHTS_0=acc(w.astype('u1'), 5121, 'VEC4', 34962, norm=True))
            g['bufferViews'][g['accessors'][at['NORMAL']]['bufferView']]['byteStride'] = 4
            if T is not None: at['TANGENT'] = acc(T.astype('<f4'), 5126, 'VEC4', 34962)
            if C is not None: at['COLOR_0'] = acc((np.c_[C, np.ones(len(C))] * 65535).astype('<u2'), 5123, 'VEC4', 34962, norm=True)
            return dict(attributes=at, indices=acc(F.ravel().astype('<u2' if len(P) < 65535 else '<u4'), 5123 if len(P) < 65535 else 5125, 'SCALAR', 34963), material=m)
        prims = [prim(M['P'], M['N'], M['UV'], M['F'], J, W, mat(self.body_material, image(self.albedo, 84), image(self.normalmap * .5 + .5, 80)), T=M['T'])]; self.tris = dict(cuerpo=len(M['F']))
        if self.cn:
            from tarjetas import atlas
            C = {a: np.concatenate(b) for a, b in self.C.items()}; C['UV'][:, 0] /= len(self.tiles)
            prims.append(prim(C['P'], C['N'], C['UV'], C['F'], C['J'], C['WT'], mat(self.card_material, image(atlas(self.tiles), 'png'), doubleSided=True, alphaMode='MASK', alphaCutoff=.42), C=C['COL'])); self.tris['tarjetas'] = len(C['F'])
        prims.append(prim(eye['P'], eye['N'], eye['UV'], eye['F'], eye['J'], eye['WT'], mat('ojo-eye', image(self.eye_texture(), 92), rough=.15))); self.tris['ojos'] = len(eye['F'])
        names = list(self.bones); nb = 2; g['meshes'].append(dict(name=self.name, primitives=prims)); g['nodes'] = [dict(name='variant-0', children=[1] + [nb + i for i, b in enumerate(names) if not self.bones[b][0]]), dict(name=self.name, mesh=0, skin=0)]
        for b in names:
            pa = self.bones[b][0]; t = (self.rest(b) - self.rest(pa)) * k if pa else tr(self.rest(b)); d = dict(name=b, translation=t.tolist()); ch = [nb + i for i, c in enumerate(names) if self.bones[c][0] == b]
            if ch: d['children'] = ch
            g['nodes'].append(d)
        ib = np.tile(np.eye(4, dtype='<f4'), (len(names), 1, 1))
        for i, b in enumerate(names): ib[i, 3, :3] = -tr(self.rest(b))
        g['skins'].append(dict(joints=[nb + i for i in range(len(names))], skeleton=nb, inverseBindMatrices=acc(ib.reshape(-1, 16), 5126, 'MAT4')))
        for c in clips:
            an = dict(name=c['name'], channels=[], samplers=[]); ti = acc(c['t'].astype('<f4'), 5126, 'SCALAR', mm=True)
            for i, b in enumerate(names):
                q = np.array(c['rot'][b]);
                for j in range(1, len(q)):
                    if q[j] @ q[j - 1] < 0: q[j] *= -1
                # Todos los clips tocan los mismos huesos: nada queda con la pose del clip anterior.
                flat = np.ptp(q, 0).max() < 1e-4; an['samplers'].append(dict(input=ti if not flat else acc(c['t'][[0, -1]].astype('<f4'), 5126, 'SCALAR', mm=True), output=acc((q if not flat else q[[0, -1]]).astype('<f4'), 5126, 'VEC4'), interpolation='LINEAR')); an['channels'].append(dict(sampler=len(an['samplers']) - 1, target=dict(node=nb + i, path='rotation')))
                if b in self.moving:
                    t = np.array(c['mov'][b]) * k + np.array(g['nodes'][nb + i]['translation']); an['samplers'].append(dict(input=ti, output=acc(t.astype('<f4'), 5126, 'VEC3'), interpolation='LINEAR')); an['channels'].append(dict(sampler=len(an['samplers']) - 1, target=dict(node=nb + i, path='translation')))
            g['animations'].append(an)
        while len(buf) % 4: buf.append(0)
        g['buffers'] = [dict(byteLength=len(buf))]; js = json.dumps(g, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
        out = struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x4E4942) + bytes(buf); open(path, 'wb').write(out)
        return dict(bytes=len(out), triangulos=self.tris, alto=H)
