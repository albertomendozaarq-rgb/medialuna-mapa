"""python3 tools/flora/generar.py <salida> [especie ...]"""
import sys, os, json, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from catalogo import FLORA
from nucleo import exportar, np
out, nm = sys.argv[1], sys.argv[2:] or list(FLORA); os.makedirs(out, exist_ok=True)
for n in nm:
    t = time.time(); e = FLORA[n]; vs = [e['gen'](11 + 7 * i) for i in range(e['variantes'])]
    alto = float(np.mean([max(np.concatenate(m[0].p)[:, 1].max() for m in v.values() if m[0].k) for v in vs])); ancho = float(np.mean([max(np.abs(np.concatenate(m[0].p)[:, [0, 2]]).max() for m in v.values() if m[0].k) for v in vs]) * 2); k = e['h'] / alto
    for v in vs:
        for a, b in v.values():
            for m in (a, b): m.p = [p * k for p in m.p]
    r = exportar(f'{out}/{n}.glb', vs, e['mats']()); r.update(h=e['h'], ancho=round(ancho * k, 2), escala=round(k, 3), viento=e['viento'], nombre=e['nombre'], clase=e['clase'], nuevo=bool(e.get('nuevo')), seg=round(time.time() - t, 1)); json.dump(r, open(f'{out}/{n}.json', 'w')); print(n, json.dumps({q: r[q] for q in ('bytes', 'tris', 'h', 'ancho', 'escala', 'seg')}), flush=True)
