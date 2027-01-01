"""python3 tools/fauna/instalar.py <carpeta con GLB y JSON> : copia al mapa y actualiza la tabla de pc/animated-characters.js."""
import json, re, shutil, sys, pathlib
root = pathlib.Path(__file__).resolve().parents[2]; src = pathlib.Path(sys.argv[1]); dst = root / 'world/medialuna/procedural/animated'
# id: nombre, carpeta, alto en metros del mapa (se conserva el de los modelos anteriores), nota
FICHA = {
 'oveja': ('Oveja', 'Fauna de rancho', 1.12, 'Lana marfil rizada'), 'oveja-cara-negra': ('Oveja cara negra', 'Fauna de rancho', 1.12, 'Cara y patas negras'), 'cordero': ('Cordero', 'Fauna de rancho', .68, 'Cría de lana corta'),
 'chivoBarba': ('Chivo con barba', 'Fauna de rancho', 1.35, 'Cuernos largos y barba'), 'chiva': ('Chiva', 'Fauna de rancho', 1.3301, 'Tipo Boer, orejas caídas'), 'chivo-enano': ('Chivo enano', 'Fauna de rancho', 1.1567, 'Pelaje gris agutí'),
 'gallina': ('Gallina', 'Aves de corral', .7041, 'Colorada'), 'gallina-ponedora': ('Gallina ponedora', 'Aves de corral', .6619, 'Blanca, cresta grande'), 'gallo': ('Gallo', 'Aves de corral', .86, 'Golilla dorada y cola de hoces'), 'pollito': ('Pollito', 'Aves de corral', .2938, 'Plumón amarillo'),
 'pato': ('Pato', 'Aves de corral', .504, 'Pato de collar'), 'pata': ('Pata', 'Aves de corral', .504, 'Parda moteada'), 'patito': ('Patito', 'Aves de corral', .257, 'Plumón con antifaz'),
 'caballo': ('Caballo', 'Fauna de rancho', 2.2116, 'Alazán, crin oscura'), 'yegua': ('Yegua', 'Fauna de rancho', 2.2116, 'Palomina, crin arena'), 'burrita': ('Burrita mamá', 'Fauna de rancho', 2.1266, 'Gris con cruz en el lomo'), 'burrito': ('Burrito hijo', 'Fauna de rancho', 1.5826, 'Cría de patas largas'), 'vaca': ('Vaca', 'Fauna de rancho', 1.75, 'Roja de cara blanca'), 'perro-ranchero': ('Perro ranchero', 'Fauna de rancho', .834, 'Café, pecho crema'),
 # En las aves en vuelo la medida es la envergadura en metros; el alto se calcula con ella.
 'gavilan': ('Gavilán', 'Aves en vuelo', 2.2, 'Cola rojiza'), 'gavilan-vuelo': ('Gavilán en vuelo', 'Aves en vuelo', 2.2, 'Cola rojiza'), 'gorrion-vuelo': ('Gorrión en vuelo', 'Aves en vuelo', .9, 'Aleteo rápido'), 'golondrina-vuelo': ('Golondrina en vuelo', 'Aves en vuelo', 1.0, 'Cola ahorquillada')}
MISMO = {'gavilan-vuelo': 'gavilan'}
js = root / 'pc/animated-characters.js'; s = js.read_text(); rows = []
for k, (n, f, h, note) in FICHA.items():
    a = MISMO.get(k, k); ficha = src / f'{a}.json'
    if (src / f'{a}.glb').exists(): shutil.copy(src / f'{a}.glb', dst / f'{a}.glb')
    old = re.search(r"^  '" + k + r"': \['[^']*', '[^']*', ([\d.]+), ([\d.]+)", s, re.M)
    if ficha.exists():
        d = json.load(open(ficha)); paso = d['paso']
        if d.get('vuela'): h = round(h * d['alto'] / d['ancho'], 4)
    else: paso = float(old[2]); h = float(old[1]) if 'vuelo' in k or k == 'gavilan' else h
    rows.append(f"  '{k}': ['{n}', '{f}', {h}, {paso}, '{note} · {'vuela a 20 m' if 'vuelo' in k or k == 'gavilan' else 'camina y come'}'],")
s = re.sub(r'(const farm = \{\n).*?(\n\};)', lambda m: m[1] + '\n'.join(rows) + m[2], s, flags=re.S); js.write_text(s); print(len(rows), 'animales en el catálogo')
