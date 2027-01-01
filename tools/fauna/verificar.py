"""Comprueba los GLB: esqueleto, clips, pesos, alto 1 m, suelo y patas sin patinar."""
import json, struct, sys, numpy as np
from scipy.spatial.transform import Rotation as R
bad = 0
for f in sys.argv[1:]:
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n]); B = b[28 + n:]; err = []
    def A(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; w = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]; t = {5120: 'i1', 5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']]; w0 = v.get('byteStride', 0) // np.dtype(t).itemsize or w; return np.frombuffer(B, t, a['count'] * w0, v['byteOffset']).reshape(-1, w0)[:, :w]
    N = g['nodes']; par = {c: i for i, x in enumerate(N) for c in x.get('children', [])}; J = g['skins'][0]['joints']; an = {a['name']: a for a in g['animations']}
    if set(an) != {'Idle', 'Walk'}: err.append('clips')
    prims = g['meshes'][0]['primitives']; P = [A(p['attributes']['POSITION']) for p in prims]; y = np.vstack(P)[:, 1]
    if abs(y.max() - 1) > .01 or abs(y.min()) > (.05 if any(x.get('name') == 'WingMid.L' for x in N) else .02): err.append(f'alto {y.min():.3f}..{y.max():.3f}')
    for p in prims:
        if not (A(p['attributes']['WEIGHTS_0']).astype(int).sum(1) == 255).all(): err.append('pesos')
        if not all(np.isfinite(A(i)).all() for i in p['attributes'].values()): err.append('NaN')
    def sample(a, t):
        L = {}
        for c in a['channels']:
            s = a['samplers'][c['sampler']]; T = A(s['input'])[:, 0]; o = A(s['output']); i = int(np.clip(np.searchsorted(T, t) - 1, 0, len(T) - 2)); u = np.clip((t - T[i]) / (T[i + 1] - T[i]), 0, 1); q = o[i] * (1 - u) + o[i + 1] * u; L.setdefault(c['target']['node'], {})[c['target']['path']] = q
        M = {}
        def w(i):
            if i in M: return M[i]
            m = np.eye(4); l = L.get(i, {}); m[:3, :3] = R.from_quat(l.get('rotation', N[i].get('rotation', [0, 0, 0, 1]))).as_matrix(); m[:3, 3] = l.get('translation', N[i].get('translation', [0, 0, 0])); M[i] = (w(par[i]) if i in par else np.eye(4)) @ m; return M[i]
        ib = A(g['skins'][0]['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1); return np.stack([w(j) @ ib[k] for k, j in enumerate(J)])
    if 'WingMid.L' in [N[j]['name'] for j in J]:                                         # ave en vuelo: mide el aleteo, no las patas
        k = [N[j]['name'] for j in J].index('WingTip.L'); z = [sample(an['Walk'], t)[k] @ np.array([*-A(g['skins'][0]['inverseBindMatrices'])[k][12:15], 1]) for t in np.linspace(0, 1.5, 60)]; z = np.array(z)[:, 1]; w = np.vstack(P)[:, 0].max() * 2; r = np.ptp(z) / w
        if r < .15: err.append('no aletea')
        print(('OK   ' if not err else 'FALLA'), f.split('/')[-1], f'{len(b) / 1e6:.2f} MB', f'{len(J)} huesos', f'recorrido de la muñeca {r:.0%} de la envergadura', *err); bad += bool(err); continue
    p = prims[0]; pos = P[0]; jj = A(p['attributes']['JOINTS_0']).astype(int); ww = A(p['attributes']['WEIGHTS_0']) / 255; names = [N[j]['name'] for j in J]; a = an['Walk']; T = A(a['samplers'][0]['input'])[-1, 0]
    soles = [np.nonzero((pos[:, 1] < .035) & (jj[:, 0] == k))[0] for k, nm in enumerate(names) if nm.startswith(('FrontFoot', 'BackFoot', 'Toes'))]; ts = np.linspace(0, T, 41); tr = []; low = []
    for t in ts:
        S = sample(a, t); pp = np.c_[pos, np.ones(len(pos))]; w = lambda ix: np.einsum('nk,nkij,nj->ni', ww[ix], S[jj[ix]], pp[ix])[:, :3]; tr.append([w(ix).mean(0) for ix in soles]); low.append(min(w(ix)[:, 1].min() for ix in soles))
    tr = np.array(tr); v = np.diff(tr[:, :, 2], axis=0) / np.diff(ts)[:, None]; rest = np.array([pos[ix].mean(0)[1] for ix in soles]); ground = (tr[1:, :, 1] < rest + .006) & (tr[:-1, :, 1] < rest + .006) & (v < 0); paso = json.load(open(f[:-3] + 'json'))['paso'] if __import__('os').path.exists(f[:-3] + 'json') else -v[ground].mean(); slip = np.abs(v[ground] + paso) / paso
    if np.median(slip) > .12: err.append('patina')
    if min(low) < -.03: err.append(f'se hunde {min(low):.3f}')
    print(('OK   ' if not err else 'FALLA'), f.split('/')[-1], f'{len(b) / 1e6:.2f} MB', f'{len(J)} huesos', f'{sum(g["accessors"][q["indices"]]["count"] for q in prims) // 3} triángulos', f'deslizamiento {np.median(slip):.1%}', f'suelo {min(low):+.3f}', *err); bad += bool(err)
sys.exit(bad)
