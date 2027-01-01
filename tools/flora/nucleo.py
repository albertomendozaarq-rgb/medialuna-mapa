"""Núcleo de la flora Media Luna: crecimiento de ramas, mallas en dos detalles, atributo de
viento y exportación GLB. Metros, Y arriba, tallo en el origen. TEXCOORD_1 = (flexión de la
rama, temblor de la hoja); 0 en lo que nace del suelo, para que la base nunca se mueva."""
import io, json, struct
import numpy as np
from scipy.spatial import cKDTree
from PIL import Image
from pintura import *
V = lambda *a: np.array(a, float)
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
lin = lambda c: np.where(c <= .04045, c / 12.92, ((np.maximum(c, 0) + .055) / 1.055) ** 2.4)
def curva(P, n):
    P = np.array(P, float); P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); out = []
    for u in np.linspace(0, len(P) - 3 - 1e-6, n): i = int(u); t = u - i; a, b, c, d = P[i:i + 4]; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t ** 3))
    return np.array(out)
class Malla:
    def __init__(s): s.p, s.n, s.uv, s.c, s.w, s.f, s.k = [], [], [], [], [], [], 0
    def add(s, P, N, UV, C, W, F):
        m = len(P); s.p.append(P); s.n.append(np.broadcast_to(N, (m, 3))); s.uv.append(UV); s.c.append(np.broadcast_to(C, (m, 3))); s.w.append(np.broadcast_to(W, (m, 2))); s.f.append(np.asarray(F) + s.k); s.k += m
    def get(s): return [np.concatenate(a) for a in (s.p, s.n, s.uv, s.c, s.w, s.f)] if s.k else None
    @property
    def tris(s): return sum(len(f) for f in s.f)
def marco(t, ref=None):
    """base perpendicular a t"""
    a = V(0, 0, 1) if ref is None else ref; x = np.cross(a, t); x = np.where(np.linalg.norm(x, axis=-1, keepdims=True) < 1e-3, np.cross(V(1, .01, 0), t), x); x = unit(x); return x, np.cross(t, x)
def tubo(M, P, R, lados, vv=1., uu=1., col=1., flex=None, perfil=None, v0=0., tapa=False, uvx=(0, 1)):
    """P (n,3) R (n). perfil(ang, i) multiplica el radio."""
    n = len(P); T = unit(np.gradient(P, axis=0)); X = np.empty_like(P); x, _ = marco(T[0]); X[0] = x
    for i in range(1, n): x = X[i - 1] - T[i] * (X[i - 1] @ T[i]); X[i] = unit(x)
    Y = np.cross(T, X); a = np.linspace(0, 2 * np.pi, lados + 1); ca, sa = np.cos(a), np.sin(a); r = np.repeat(R[:, None], lados + 1, 1)
    if perfil is not None: r = r * perfil(a[None], np.arange(n)[:, None] / (n - 1))
    D = X[:, None] * ca[None, :, None] + Y[:, None] * sa[None, :, None]; Q = P[:, None] + D * r[..., None]; dr = np.gradient(r, axis=0) / np.maximum(np.linalg.norm(np.gradient(P, axis=0), axis=1), 1e-6)[:, None]; da = np.gradient(r, axis=1) / (a[1] * np.maximum(r, 1e-6)); N = unit(D - T[:, None] * dr[..., None] - (-X[:, None] * sa[None, :, None] + Y[:, None] * ca[None, :, None]) * da[..., None]); N[:, -1] = N[:, 0]
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; U = np.broadcast_to(uvx[0] + (uvx[1] - uvx[0]) * a / (2 * np.pi) * uu, (n, lados + 1)); W = np.broadcast_to(((s / vv) + v0)[:, None], (n, lados + 1)); F = []
    for i in range(n - 1):
        for j in range(lados): k = i * (lados + 1) + j; F += [[k, k + 1, k + lados + 1], [k + 1, k + lados + 2, k + lados + 1]]
    F = np.array(F); c = np.ones((n, lados + 1, 3)) * (np.asarray(col)[:, None, None] if np.ndim(col) == 1 else np.asarray(col)); w = np.zeros((n, lados + 1, 2)) if flex is None else np.repeat(np.stack([flex, flex * 0], -1)[:, None], lados + 1, 1)
    M.add(Q.reshape(-1, 3), N.reshape(-1, 3), np.stack([U, W], -1).reshape(-1, 2), c.reshape(-1, 3), w.reshape(-1, 2), F); return s[-1] / vv + v0
def carta(M, base, d, lado, L, W, cel, nrm, col, flex, filas=2, caida=0., pliegue=0., nc=2, flip=False, temblor=1.):
    """tarjeta con una ramita; cel = índice de mosaico en rejilla nc×nc; arranque en base"""
    u = np.linspace(0, 1, filas + 1); P = base + d * (L * u)[:, None] + V(0, -1, 0) * (caida * L * u * u)[:, None]; cx, cy = (cel % nc) / nc, (cel // nc) / nc; e = .006 / nc; xs = (0, 1) if not pliegue else (0, .5, 1); cn = len(xs); Q = np.stack([P + lado * W * (x - .5) + nrm0(d, lado) * (pliegue * W * (abs(x - .5) - .25)) for x in xs], 1).reshape(-1, 3)
    uv = np.array([[cx + e + (1 / nc - 2 * e) * ((1 - x) if flip else x), cy + e + (1 / nc - 2 * e) * (1 - t)] for t in u for x in xs]); F = []
    for i in range(filas):
        for j in range(cn - 1): a = i * cn + j; F += [[a, a + 1, a + cn], [a + 1, a + cn + 1, a + cn]]
    w = np.array([[flex, temblor * t] for t in u for _ in xs]); M.add(Q, nrm, uv, col, w, F)
def nrm0(d, lado): return unit(np.cross(lado, d))
def ralo(n, k): return sorted(set(list(range(0, n, k)) + [n - 1]))
def esfera(M, c, r, col, flex, n=8, esc=(1, 1, 1), uv=(0, 0, 1, 1), eje=None):
    a, b = np.meshgrid(np.linspace(0, 2 * np.pi, n + 1), np.linspace(0, np.pi, n // 2 + 1)); D = np.stack([np.sin(b) * np.cos(a), np.cos(b), np.sin(b) * np.sin(a)], -1).reshape(-1, 3); UV = np.stack([uv[0] + (uv[2] - uv[0]) * a / 2 / np.pi, uv[1] + (uv[3] - uv[1]) * b / np.pi], -1).reshape(-1, 2); F = []
    for i in range(n // 2):
        for j in range(n): k = i * (n + 1) + j; F += [[k, k + n + 1, k + 1], [k + 1, k + n + 1, k + n + 2]]
    F = np.array(F)[:, ::-1]; M.add(c + D * r * V(*esc), unit(D / V(*esc)), UV, col, (flex, .0), F)
# --------------------------------------------------------------- crecimiento
def crecer(rng, troncos, atr, paso, alcance, mata, tropismo=(0, .12, 0), iteraciones=140, suave=.35):
    """colonización del espacio: los troncos buscan los puntos de la copa y se ramifican"""
    P, pa = [], []
    for t in troncos:
        for i, q in enumerate(t): pa.append(-1 if i == 0 else len(P) - 1); P.append(q)
    P = [V(*q) for q in P]; D = [unit(P[i] - P[pa[i]]) if pa[i] >= 0 else V(0, 1, 0) for i in range(len(P))]; A = np.array(atr); tr = V(*tropismo); hijos = {}
    for it in range(iteraciones):
        if not len(A): break
        tree = cKDTree(np.array(P)); d, i = tree.query(A); ok = d < alcance * (3 if it < 4 else 1)
        if not ok.any(): break
        S = {}
        for a, j in zip(A[ok], i[ok]): S.setdefault(j, []).append(unit(a - P[j]))
        nuevos = 0
        for j, v in S.items():
            g = unit(unit(np.sum(v, 0)) + D[j] * suave + tr + rng.normal(size=3) * .10); q = P[j] + g * paso
            if hijos.get(j, 0) > 3 or any(np.linalg.norm(q - P[c]) < paso * .35 for c in range(max(0, len(P) - 60), len(P))): continue
            pa.append(j); P.append(q); D.append(g); hijos[j] = hijos.get(j, 0) + 1; nuevos += 1
        d, _ = cKDTree(np.array(P)).query(A); A = A[d > mata]
        if not nuevos: break
    return np.array(P), np.array(pa)
def radios(pa, r_tronco, punta, e=2.35):
    n = len(pa); s = np.zeros(n); ch = np.bincount(pa[pa >= 0], minlength=n); s[ch == 0] = 1.
    for i in range(n - 1, -1, -1):
        if pa[i] >= 0: s[pa[i]] += s[i]
    r = s ** (1 / e); raiz = r[pa < 0].max(); return np.maximum(punta, punta + (r - 1) / (raiz - 1 + 1e-9) * (r_tronco - punta)), ch
def cadenas(P, pa, r):
    """descompone el árbol en tramos continuos siguiendo el hijo más grueso"""
    n = len(pa); H = [[] for _ in range(n)]
    for i in range(n):
        if pa[i] >= 0: H[pa[i]].append(i)
    out, pila = [], [i for i in range(n) if pa[i] < 0]
    while pila:
        i = pila.pop(); c = [pa[i], i] if pa[i] >= 0 else [i]
        while H[i]: o = sorted(H[i], key=lambda k: -r[k]); pila += o[1:]; i = o[0]; c.append(i)
        out.append(c)
    return out
# ---------------------------------------------------------------- GLB
def webp(a, q=86): o = io.BytesIO(); Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(o, 'WEBP', quality=q, method=5, **({'exact': True} if a.shape[2] == 4 else {})); return o.getvalue()
def jpg(a, q=84): o = io.BytesIO(); Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(o, 'JPEG', quality=q); return o.getvalue()
def atlas(tiles, nc=2, px=512):
    o = np.zeros((nc * px, nc * px, 4))
    for i, t in enumerate(tiles):
        if t.shape[0] != px: t = np.asarray(Image.fromarray((t * 255).astype(np.uint8)).resize((px, px), Image.LANCZOS)) / 255.
        o[i // nc * px:(i // nc + 1) * px, i % nc * px:(i % nc + 1) * px] = t
    return o
def exportar(path, variantes, mats):
    """variantes: lista de {material: (Malla alta, Malla baja)}; mats: {nombre: dict(albedo, normal?, alpha?)}"""
    g = dict(asset=dict(version='2.0', generator='Media Luna flora'), extensionsUsed=['EXT_texture_webp'], scene=0, scenes=[dict(nodes=[0])], nodes=[dict(name='flora', children=[])], meshes=[], materials=[], textures=[], images=[], samplers=[dict(magFilter=9729, minFilter=9987, wrapS=10497, wrapT=10497), dict(magFilter=9729, minFilter=9987, wrapS=33071, wrapT=33071)], accessors=[], bufferViews=[]); buf = bytearray()
    def view(b, t=None, stride=None):
        while len(buf) % 4: buf.append(0)
        d = dict(buffer=0, byteOffset=len(buf), byteLength=len(b)); buf.extend(b)
        if t: d['target'] = t
        if stride: d['byteStride'] = stride
        g['bufferViews'].append(d); return len(g['bufferViews']) - 1
    def acc(a, ct, ty, t=34962, norm=False, mm=False, stride=None):
        d = dict(bufferView=view(np.ascontiguousarray(a).tobytes(), t, stride), componentType=ct, count=len(a), type=ty)
        if norm: d['normalized'] = True
        if mm: d['min'] = a.min(0).tolist(); d['max'] = a.max(0).tolist()
        g['accessors'].append(d); return len(g['accessors']) - 1
    def tex(a, samp, alpha=False): g['images'].append(dict(bufferView=view(webp(a)), mimeType='image/webp')); g['textures'].append(dict(sampler=samp, extensions=dict(EXT_texture_webp=dict(source=len(g['images']) - 1)))); return len(g['textures']) - 1
    idx = {}
    for nm, m in mats.items():
        d = dict(name=nm, pbrMetallicRoughness=dict(baseColorTexture=dict(index=tex(m['albedo'], 1 if m.get('alpha') else 0)), metallicFactor=0, roughnessFactor=m.get('rough', .85)))
        if 'normal' in m: d['normalTexture'] = dict(index=tex(m['normal'], 0))
        if m.get('alpha'): d.update(doubleSided=True, alphaMode='MASK', alphaCutoff=m.get('corte', .38))
        elif m.get('doble'): d['doubleSided'] = True
        idx[nm] = len(g['materials']); g['materials'].append(d)
    info = []
    for v, vm in enumerate(variantes):
        kids = []
        for lod, suf in enumerate(('alta', 'baja')):
            pr = []; tot = 0
            for nm, par in vm.items():
                a = par[lod].get()
                if a is None: continue
                P, N, UV, C, W, F = a; tot += len(F); big = len(P) > 65535; C = np.c_[np.clip(lin(np.clip(C, 0, 1)), 0, 1), np.ones(len(C))]
                pr.append(dict(attributes=dict(POSITION=acc(P.astype('<f4'), 5126, 'VEC3', mm=True), NORMAL=acc(np.c_[np.round(unit(N) * 127), 0 * P[:, :1]].astype('i1'), 5120, 'VEC3', norm=True, stride=4), TEXCOORD_0=acc(UV.astype('<f4'), 5126, 'VEC2'), TEXCOORD_1=acc((np.clip(W, 0, 1) * 65535).astype('<u2'), 5123, 'VEC2', norm=True), COLOR_0=acc((C * 255 + .5).astype('u1'), 5121, 'VEC4', norm=True)), indices=acc(F.ravel().astype('<u4' if big else '<u2'), 5125 if big else 5123, 'SCALAR', 34963), material=idx[nm]))
            g['meshes'].append(dict(name=suf, primitives=pr)); g['nodes'].append(dict(name=f'lod-{suf}', mesh=len(g['meshes']) - 1)); kids.append(len(g['nodes']) - 1); info.append(tot)
        g['nodes'].append(dict(name=f'variant-{v}', children=kids)); g['nodes'][0]['children'].append(len(g['nodes']) - 1)
    while len(buf) % 4: buf.append(0)
    g['buffers'] = [dict(byteLength=len(buf))]; js = json.dumps(g, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); out = struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x4E4942) + bytes(buf); open(path, 'wb').write(out); return dict(bytes=len(out), tris=info)
