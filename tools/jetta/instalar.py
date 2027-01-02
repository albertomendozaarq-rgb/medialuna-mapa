"""Instala el Jetta optimizado en la galería: python3 tools/jetta/instalar.py jetta.lod0.glb"""
import hashlib, json, re, struct, sys
from pathlib import Path
R = Path(__file__).resolve().parents[2]; T = 'jetta-clasico'; f = R / 'world/medialuna/catalog-rancho.json'
b = Path(sys.argv[1]).read_bytes(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n])
if not any(x.get('name') == 'variant-0' for x in J['nodes']):
    J['nodes'].append({'name': 'variant-0', 'children': J['scenes'][0]['nodes']}); J['scenes'][0]['nodes'] = [len(J['nodes']) - 1]
j = json.dumps(J, separators=(',', ':'), ensure_ascii=False).encode(); j += b' ' * (-len(j) % 4); resto = b[20 + n:]
d = struct.pack('<III', 0x46546C67, 2, 20 + len(j) + len(resto)) + struct.pack('<II', len(j), 0x4E4F534A) + j + resto
(R / f'world/medialuna/procedural/rancho/{T}.glb').write_bytes(d); h = hashlib.sha256(d).hexdigest()
e = {'name': 'Jetta clásico', 'category': 'vehicles', 'layer': 'vehiculos', 'folder': 'Vehículos', 'heightM': 1.41, 'file': f'procedural/rancho/{T}.glb', 'variants': [{'node': 'variant-0'}], 'animated': True, 'bytes': len(d), 'sha256': h}
s = f.read_text(); linea = f'"{T}": ' + json.dumps(e, ensure_ascii=False)
s = re.sub(rf'"{T}": \{{.*\}}(?=,?\n)', lambda m: linea, s) if f'"{T}"' in s else s.replace('"procedural": {', '"procedural": {\n    ' + linea + ',', 1)
json.loads(s); f.write_text(s); print(len(d), h[:12], [x.get('scale') for x in J['nodes'] if x['name'].startswith('wheel')][:1], [x['name'] for x in J['nodes']])
