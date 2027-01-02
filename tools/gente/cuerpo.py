"""Postura y animación de las figuras con esqueleto de Quaternius (CC0) que ya usa el mapa."""
import json, struct
from pathlib import Path
import numpy as np
from formas import unit, rot
BASE = Path(__file__).resolve().parents[2] / 'world/medialuna/procedural/animated'
_cache = {}
def q2r(q): a, b, c, d = q; return np.array([[1 - 2 * (b * b + c * c), 2 * (a * b - c * d), 2 * (a * c + b * d)], [2 * (a * b + c * d), 1 - 2 * (a * a + c * c), 2 * (b * c - a * d)], [2 * (a * c - b * d), 2 * (b * c + a * d), 1 - 2 * (a * a + b * b)]])
def r2q(R):
    K = np.array([[R[0, 0] - R[1, 1] - R[2, 2], 0, 0, 0], [R[1, 0] + R[0, 1], R[1, 1] - R[0, 0] - R[2, 2], 0, 0], [R[2, 0] + R[0, 2], R[2, 1] + R[1, 2], R[2, 2] - R[0, 0] - R[1, 1], 0], [R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1], R.trace()]]); w, v = np.linalg.eigh(K); q = v[:, -1]; return q if q[3] >= 0 else -q
def entre(a, b):
    """Giro mínimo de a hacia b."""
    a, b = unit(np.asarray(a, float)), unit(np.asarray(b, float)); v = np.cross(a, b); c = a @ b
    if c < -.9999: v = unit(np.cross(a, [1, 0, 0] if abs(a[0]) < .9 else [0, 1, 0])); return 2 * np.outer(v, v) - np.eye(3)
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
def eje(v, g): v = unit(np.asarray(v, float)); a = np.radians(g); K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K
class Figura:
    def __init__(s, nombre):
        b = (BASE / f'{nombre}.glb').read_bytes(); L = struct.unpack('<I', b[12:16])[0]; s.J, s.B, s.nombre = json.loads(b[20:20 + L]), b[28 + L:], nombre; N = s.J['nodes']; s.padre = {c: i for i, x in enumerate(N) for c in x.get('children', [])}; s.id = {}
        for i, x in enumerate(N):
            if 'mesh' not in x: s.id.setdefault(x.get('name', f'n{i}'), i)
        s.orden = []; 
        def rec(i): s.orden.append(i); [rec(c) for c in N[i].get('children', [])]
        for r in s.J['scenes'][0]['nodes']: rec(r)
        s.S0, s.R0, s.P0, s.Ls = {}, {}, {}, {}
        for i in s.orden:
            x = N[i]; t, R, e = np.array(x.get('translation', [0, 0, 0]), float), q2r(x.get('rotation', [0, 0, 0, 1])), float(np.mean(x.get('scale', [1, 1, 1]))); s.Ls[i] = e; p = s.padre.get(i)
            if p is None: s.P0[i], s.R0[i], s.S0[i] = t, R, e
            else: s.P0[i], s.R0[i], s.S0[i] = s.P0[p] + s.S0[p] * s.R0[p] @ t, s.R0[p] @ R, s.S0[p] * e
        s.hombre = 'Palm.L' in s.id; s.mano = 'Palm' if s.hombre else 'Wrist'
        s.dedo1 = 'MiddleHand' if s.hombre else 'Middle1'
    def leer(s, a):
        A = s.J['accessors'][a]; V = s.J['bufferViews'][A['bufferView']]; t = {5126: '<f4', 5121: 'u1', 5123: '<u2', 5125: '<u4'}[A['componentType']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[A['type']]; z = np.dtype(t).itemsize; o = V.get('byteOffset', 0) + A.get('byteOffset', 0); r = np.ndarray((A['count'], k), t, s.B, o, (V.get('byteStride', z * k), z)).copy(); return r / 255. if A.get('normalized') and t == 'u1' else r
class Pose:
    """Giros globales D (respecto al reposo) y posiciones de cada hueso, en unidades de figura (alto 1)."""
    def __init__(s, F): s.F, s.D, s.P = F, {}, {}; s.cab = 1.
    def pos(s, n): return s.P[s.F.id[n]]
    def hueso(s, n, D=None, giro=None, P=None):
        """Coloca un hueso heredando de su padre; giro multiplica, D sustituye."""
        F = s.F; i = F.id[n] if isinstance(n, str) else n; p = F.padre.get(i); Dp = s.D.get(p, np.eye(3)) if p is not None else np.eye(3); e = s.cab if F.J['nodes'][p if p is not None else i].get('name') == 'Head' else 1.
        s.D[i] = D if D is not None else (giro @ Dp if giro is not None else Dp)
        s.P[i] = np.asarray(P, float) if P is not None else (F.P0[i] if p is None else s.P.get(p, F.P0.get(p)) + Dp @ (F.P0[i] - F.P0[p]) * e); return s.P[i]
    def apuntar(s, n, hijo, punto):
        F = s.F; i, h = F.id[n], F.id[hijo]; s.hueso(n); d = s.D[i] @ (F.P0[h] - F.P0[i]); s.D[i] = entre(d, np.asarray(punto) - s.P[i]) @ s.D[i]; return s.hueso(hijo)
    def dos(s, a, b, c, meta, polo):
        """Cadena de dos huesos: a→b→c llega a meta con el codo o rodilla hacia polo."""
        F = s.F; A = s.hueso(a); l1, l2 = np.linalg.norm(F.P0[F.id[b]] - F.P0[F.id[a]]), np.linalg.norm(F.P0[F.id[c]] - F.P0[F.id[b]]); v = np.asarray(meta, float) - A; d = np.clip(np.linalg.norm(v), abs(l1 - l2) + .004, l1 + l2 - .002); v = unit(v); x = (l1 * l1 - l2 * l2 + d * d) / (2 * d); h = np.sqrt(max(l1 * l1 - x * x, 0)); q = np.asarray(polo, float); q = unit(q - v * (q @ v)); m = A + v * x + q * h; s.apuntar(a, b, m); s.apuntar(b, c, A + v * d); return A + v * d
def marco(f, n): f = unit(np.asarray(f, float)); n = np.asarray(n, float); n = unit(n - f * (n @ f)); return np.stack([f, n, np.cross(f, n)], 1)
def sentar(F, alto, cadera=(0, -.10), asiento=.45, pies=None, inclina=6, cabeza=(0, 0), respira=0., manos=None, cab=1., tronco=(0, 0), junta=.095, muslo=.052, cruza=False):
    """Devuelve la Pose. Medidas en metros; manos = {'L': dict(p, f, n, dedos, codo), 'R': ...}."""
    k = 1 / alto; S = Pose(F); S.cab = cab; ids = F.id
    for n in ('variant-0', 'RootNode', 'CharacterArmature', 'HumanArmature', 'Bone', 'Root'):
        if n in ids: S.hueso(n)
    for i in F.orden:                                                   # cualquier nodo anterior a Body
        if F.J['nodes'][i].get('name') == 'Body': break
        if i not in S.D: S.hueso(i)
    hy = asiento * k + muslo; pelvis = F.P0[ids['Body']]; hip = (F.P0[ids['UpperLeg.L']] + F.P0[ids['UpperLeg.R']]) / 2; D = rot('x', -inclina * .6); obj = np.array([cadera[0] * k, hy, cadera[1] * k]); S.hueso('Body', D=D, P=obj - D @ (hip - pelvis)); S.hueso('Hips')
    S.hueso('Abdomen', giro=rot('x', inclina * .25 + tronco[0] * .5) @ rot('y', tronco[1] * .5)); S.hueso('Torso', giro=rot('x', inclina * .2 + tronco[0] * .5 - respira * .8) @ rot('y', tronco[1] * .5))
    if 'Chest' in ids: S.hueso('Chest', giro=rot('x', -respira * .8))
    G = rot('y', cabeza[1]) @ rot('x', cabeza[0]); S.hueso('Neck', D=rot('y', cabeza[1] * .45) @ rot('x', cabeza[0] * .4 + 4)); S.hueso('Head', D=G)
    for l, g in (('L', 1), ('R', -1)):
        tob = F.P0[ids[f'LowerLeg.{l}_end']]; L1 = np.linalg.norm(F.P0[ids[f'LowerLeg.{l}']] - F.P0[ids[f'UpperLeg.{l}']]); L2 = np.linalg.norm(tob - F.P0[ids[f'LowerLeg.{l}']]); cad = S.hueso(f'UpperLeg.{l}'); pz, px, py = (pies or {}).get(l, (cadera[1] + L1 * alto * .96 + .015, .10, 0))
        ty = max(tob[1] + py * k, cad[1] - .05 - L2 * .985); meta = np.array([g * px * k, ty, pz * k])
        if meta[1] > tob[1] + .03 and not cruza: meta[2] = min(meta[2], cad[2] + L1 * .99 + .02)
        polo = (g * .10, 1, .55); fin = S.dos(f'UpperLeg.{l}', f'LowerLeg.{l}', f'LowerLeg.{l}_end', meta, polo); i = ids[f'Foot.{l}']; df = F.P0[ids[f'Foot.{l}_end']] - F.P0[i]; df[1] = 0; colg = meta[1] > tob[1] + .03
        D = entre(df, (g * .16, 0, 1)); D = (rot('x', 24 if colg else 0)) @ D; S.hueso(f'Foot.{l}', D=D, P=fin)
    for l, g in (('L', 1), ('R', -1)):
        m = (manos or {}).get(l) or {}; W = f'{F.mano}.{l}'; S.hueso(f'Shoulder.{l}', giro=eje((0, 0, 1), g * m.get('hombro', 0))); p = np.array(m.get('p', (g * .13, .60, .16))) * k; S.dos(f'UpperArm.{l}', f'LowerArm.{l}', W, p, m.get('codo', (g * .9, -.7, -.5)))
        f0 = F.P0[ids[f'{F.dedo1}.{l}']] - F.P0[ids[W]]; f0 = unit(f0); f0 = unit(f0 * [1, 1, 1]); M0 = marco(f0, (-g, 0, .12)); M1 = marco(m.get('f', (-g * .25, -.25, 1)), m.get('n', (0, -1, 0))); Dm = M1 @ M0.T; S.hueso(W, D=Dm); cur = m.get('dedos', 14); ax = np.cross(M1[:, 0], M1[:, 1])
        for i in F.orden:
            n = F.J['nodes'][i].get('name', '')
            if not n.endswith(f'.{l}') or n[:-2] in ('Shoulder', 'UpperArm', 'LowerArm', F.mano, 'UpperLeg', 'LowerLeg', 'Foot', 'PT', 'PoleTarget'): continue
            if F.padre[i] not in S.D: continue
            S.hueso(i, giro=eje(M1[:, 1], g * 22 * (cur > 30)) @ eje(ax, cur * .30) if 'Thumb1' in n else eje(ax, cur * (.45 if 'Thumb' in n else 1.)))
    for i in F.orden:
        if i not in S.D: S.hueso(i)
    return S
def locales(F, S):
    """TRS local de cada nodo."""
    out = {}
    for i in F.orden:
        p = F.padre.get(i); R = S.D[i] @ F.R0[i]; e = F.S0[i]
        if p is None: out[i] = (S.P[i], r2q(R), F.Ls[i]); continue
        Rp = S.D[p] @ F.R0[p]; sp = F.S0[p] * (S.cab if F.J['nodes'][p].get('name') == 'Head' else 1); esc = F.Ls[i] * (S.cab if F.J['nodes'][i].get('name') == 'Head' else 1); out[i] = (Rp.T @ (S.P[i] - S.P[p]) / sp, r2q(Rp.T @ R), esc)
    return out
def piel(F, S):
    """Vértices deformados (para medir y comprobar), por primitiva."""
    G = {}
    for i in F.orden: M = np.eye(4); M[:3, :3] = S.D[i] @ F.R0[i] * F.S0[i] * (S.cab if F.J['nodes'][i].get('name') == 'Head' else 1); M[:3, 3] = S.P[i]; G[i] = M
    out = []
    for i, x in enumerate(F.J['nodes']):
        if 'mesh' not in x: continue
        sk = F.J['skins'][x['skin']]; ib = F.leer(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1); M = np.array([G[j] @ ib[k] for k, j in enumerate(sk['joints'])])
        for p in F.J['meshes'][x['mesh']]['primitives']:
            a = p['attributes']; P = F.leer(a['POSITION']); J = F.leer(a['JOINTS_0']).astype(int); W = F.leer(a['WEIGHTS_0']).astype(float); W /= W.sum(1, keepdims=True); H = np.hstack([P, np.ones((len(P), 1))]); out.append((F.J['materials'][p['material']]['name'], np.einsum('vk,vkij,vj->vi', W, M[J], H)[:, :3], F.leer(p['indices']).ravel().astype(int)))
    return out
