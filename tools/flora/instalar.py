"""python3 tools/flora/instalar.py <carpeta generada> : copia los GLB y escribe la tabla de pc/flora.js"""
import json, re, shutil, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent)); from catalogo import FLORA
root = pathlib.Path(__file__).resolve().parents[2]; src = pathlib.Path(sys.argv[1]); dst = root / 'world/medialuna/procedural/flora'; dst.mkdir(parents=True, exist_ok=True)
NOTA = {'Nativas de Baja California': 'Planta de Baja California'}
# modelos subidos al mapa que se sustituyen: id -> (especie, alto en metros con escala 1)
VIEJOS = {'mod:1492d39644c48abd1ffa42bd': ('washingtonia', 3), 'mod:b5e70eb5c9e5fcc532003dc5': ('washingtonia-alta', 3), 'mod:62594018c6b01307f6b704c2': ('lavanda', 3), 'mod:7411fe1274ff9e368183365b': ('jacarandaJoven', 3.6740431)}
js = root / 'pc/flora.js'; s = js.read_text(); rows = []
for k, e in FLORA.items():
    f = src / f'{k}.json'
    if f.exists():
        d = json.load(open(f)); shutil.copy(src / f'{k}.glb', dst / f'{k}.glb'); v = d['viento']
        rows.append(f"  '{k}': {{ name: '{e['nombre']}', folder: '{e['clase']}', heightM: {d['h']}, widthM: {d['ancho']}, variants: {e['variantes']}, viento: [{v['sway']}, {v['rama']}, {v['hoja']}], note: '{NOTA.get(e['clase'], '')}' }},")
    else: rows.append(re.search(r"^  '" + re.escape(k) + r"': \{.*$", s, re.M)[0])
s = re.sub(r'(export const flora = \{\n).*?(\n\};)', lambda m: m[1] + '\n'.join(rows) + m[2], s, flags=re.S)
s = re.sub(r'(const replaced = \{\n).*?(\n\};)', lambda m: m[1] + '\n'.join(f"  '{a}': {{ type: '{b}', height: {h} }}," for a, (b, h) in VIEJOS.items()) + m[2], s, flags=re.S); js.write_text(s); print(len(rows), 'especies')
