"""Instala el portón optimizado en la galería: python3 tools/porton/instalar.py porton.lod0.glb
Restituye el nodo `variant-0`, que el optimizador elimina, y actualiza peso y huella del catálogo."""
import hashlib, json, re, struct, sys
from pathlib import Path
R = Path(__file__).resolve().parents[2]; T = 'porton-electrico-corredizo'
b = Path(sys.argv[1]).read_bytes(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n])
if not any(x.get('name') == 'variant-0' for x in J['nodes']):
    J['nodes'].append({'name': 'variant-0', 'children': J['scenes'][0]['nodes']}); J['scenes'][0]['nodes'] = [len(J['nodes']) - 1]
j = json.dumps(J, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); resto = b[20 + n:]
d = struct.pack('<III', 0x46546C67, 2, 20 + len(j) + len(resto)) + struct.pack('<II', len(j), 0x4E4F534A) + j + resto
(R / f'world/medialuna/procedural/rancho/{T}.glb').write_bytes(d)
f = R / 'world/medialuna/catalog-rancho.json'; s = f.read_text(); i = s.index(f'"{T}"'); k = s.index('\n', i); t = s[i:k]
t = re.sub(r'"bytes": \d+', f'"bytes": {len(d)}', t); t = re.sub(r'"sha256": "\w+"', f'"sha256": "{hashlib.sha256(d).hexdigest()}"', t)
s = s[:i] + t + s[k:]; json.loads(s); f.write_text(s); print(len(d), 'bytes', hashlib.sha256(d).hexdigest()[:12])
