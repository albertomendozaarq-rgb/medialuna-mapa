"""python3 tools/fauna/instalar.py <carpeta con GLB y JSON> : copia al mapa y actualiza la tabla de pc/animated-characters.js."""
import json, re, shutil, sys, pathlib
root = pathlib.Path(__file__).resolve().parents[2]; src = pathlib.Path(sys.argv[1]); dst = root / 'world/medialuna/procedural/animated'
# id: nombre, carpeta, alto en metros del mapa (se conserva el de los modelos anteriores), nota
FICHA = {
 'oveja': ('Oveja', 'Fauna de rancho', 1.12, 'Lana marfil rizada'), 'oveja-cara-negra': ('Oveja cara negra', 'Fauna de rancho', 1.12, 'Cara y patas negras'), 'cordero': ('Cordero', 'Fauna de rancho', .68, 'Cría de lana corta'),
 'chivoBarba': ('Chivo con barba', 'Fauna de rancho', 1.35, 'Cuernos largos y barba'), 'chiva': ('Chiva', 'Fauna de rancho', 1.3301, 'Tipo Boer, orejas caídas'), 'chivo-enano': ('Chivo enano', 'Fauna de rancho', 1.1567, 'Pelaje gris agutí'),
 'gallina': ('Gallina', 'Aves de corral', .7041, 'Colorada'), 'gallina-ponedora': ('Gallina ponedora', 'Aves de corral', .6619, 'Blanca, cresta grande'), 'gallo': ('Gallo', 'Aves de corral', .86, 'Golilla dorada y cola de hoces'), 'pollito': ('Pollito', 'Aves de corral', .2938, 'Plumón amarillo'),
 'pato': ('Pato', 'Aves de corral', .504, 'Pato de collar'), 'pata': ('Pata', 'Aves de corral', .504, 'Parda moteada'), 'patito': ('Patito', 'Aves de corral', .257, 'Plumón con antifaz')}
js = root / 'pc/animated-characters.js'; s = js.read_text(); rows = []
for k, (n, f, h, note) in FICHA.items():
    if (src / f'{k}.glb').exists(): shutil.copy(src / f'{k}.glb', dst / f'{k}.glb')
    old = re.search(r"^  '" + k + r"': \['[^']*', '[^']*', [\d.]+, ([\d.]+)", s, re.M); paso = json.load(open(src / f'{k}.json'))['paso'] if (src / f'{k}.json').exists() else float(old[1]); rows.append(f"  '{k}': ['{n}', '{f}', {h}, {paso}, '{note} · camina y come'],")
s = re.sub(r'(const farm = \{\n).*?(\n\};)', lambda m: m[1] + '\n'.join(rows) + m[2], s, flags=re.S); js.write_text(s); print(len(rows), 'animales en el catálogo')
