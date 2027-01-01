"""Uso: python3 tools/fauna/generar.py <salida> [animal ...]   (sin nombres: todos)"""
import sys, time, json, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from catalogo import ANIMALES
def main():
    out, names = sys.argv[1], sys.argv[2:] or list(ANIMALES); os.makedirs(out, exist_ok=True)
    for n in names:
        t = time.time(); a = ANIMALES[n](); a.build_body(); r = a.export(f'{out}/{n}.glb', a.clips())
        r['ancho'] = round(float(2 * max(a.P[:, 0].max(), *(abs(q[:, 0]).max() for q in a.C['P']))), 3); r['vuela'] = bool(getattr(a, 'volador', False))
        # m/s que recorre el clip Walk cuando el modelo mide 1 m de alto
        r['paso'] = round(a.walk_speed / r['alto'], 3); r['seg'] = round(time.time() - t, 1); json.dump(r, open(f'{out}/{n}.json', 'w')); print(n, json.dumps(r), flush=True)
main()
