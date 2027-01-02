"""Personas sentadas, muebles de madera y conjuntos. Uso: python3 tools/gente/generar.py salida [id...]"""
import json, struct, sys, functools
from pathlib import Path
import numpy as np
import formas as f
from cuerpo import Figura, Pose, sentar, locales, piel, marco, q2r, r2q, eje
from formas import Mueble, rot, unit
MESA = .757
figura = functools.lru_cache(None)(Figura)
hexl = lambda h: [round(((int(h[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 if int(h[i:i + 2], 16) > 10 else int(h[i:i + 2], 16) / 255 / 12.92, 4) for i in (1, 3, 5)]
def sombrero(color=(.62, .46, .24), ala=.20):
    M = Mueble(21); M.torno([(0, .125), (.045, .128), (.075, .110), (.088, .03), (.092, .0), (ala * .75, -.012), (ala, .006), (ala * .995, .0), (ala * .74, -.019), (.088, -.008)], n=30, mat='Tule', color=color, ang=55); M.torno([(.0915, .030), (.0945, .004)], n=30, mat='Comida', color=(.22, .05, .03)); return M
OBJETOS = {'taza': (f.taza, .09, .038), 'vaso': (f.vaso, .125, .034), 'jamaica': (lambda: f.vaso((.42, .02, .05)), .125, .034), 'limonada': (lambda: f.vaso((.72, .74, .30)), .125, .034), 'copa': (f.copa, .20, .032), 'taco': (f.taco, .05, .012)}
# ------------------------------------------------------------ personas
# base, alto de pie (m), tamaño de cabeza, {material o malla:material → color}, sombrero
def gente(b, alto, cab=1., sombr=None, **c): return dict(b=b, alto=alto, cab=cab, som=sombr, c=c)
PIEL = {'clara': '#d9a07a', 'media': '#b97a52', 'morena': '#8f5a3a'}
def hombre(alto, piel, camisa, pantalon, pelo='#1d1512', zapato='#3a2a1e', **k): return gente('man', alto, Skin=PIEL.get(piel, piel), Shirt=camisa, Pants=pantalon, Hair=pelo, Socks=zapato, Eyes='#140e0b', **k)
def mujer(alto, piel, blusa, pantalon, pelo='#2a1a12', zapato='#5a3a28', **k): return gente('woman', alto, Skin=PIEL.get(piel, piel), White=blusa, Orange=pantalon, Hair_Blond=pelo, Hair_Brown=pelo, Brown='#1c120d', Grey=zapato, **k)
def vestido(alto, piel, tela, pelo='#3a2116', detalle='#7a4a2a', **k): return gente('woman2', alto, Skin=PIEL.get(piel, piel), LimeGreen=tela, Red=pelo, Brown='#1c120d', Gold=detalle, **{'Formal_Feet:Red': detalle}, **k)
def ranchero(alto, piel, camisa, overol, sombrero_='#c9ad7a', pelo='#1d1512', **k): return gente('farmer', alto, Skin=PIEL.get(piel, piel), Brown2=camisa, Brown=camisa, LightBlue=overol, Beige=sombrero_, Eyebrows=pelo, Red='#6a2a1c', Eye='#140e0b', **{'Farmer_Feet:Brown': '#4a3222', 'Farmer_Feet:Brown2': '#3a281b'}, **k)
G = {
    'abuelo': ranchero(1.68, 'media', '#8c7a5c', '#4c4a46', '#d8c08c', '#b9b4ac'), 'abuela': mujer(1.55, 'media', '#9a5a6c', '#54405a', '#c4beb6', '#4a3830'),
    'papa': hombre(1.52, 'media', '#5f7f92', '#5a4a3a'), 'mama': mujer(1.64, 'clara', '#2f7f78', '#3e4a5e', '#3a2116'), 'joven': vestido(1.66, 'clara', '#c9a13e'),
    'ranchero': ranchero(1.74, 'morena', '#a04a34', '#3f5878'), 'amigo': hombre(1.53, 'morena', '#7c8a54', '#3a3f4a', '#120d0a'), 'amiga': mujer(1.66, 'morena', '#e0d2b4', '#6a7a5c', '#140e0b', '#8a5a3a'),
    'visitante': hombre(1.52, 'clara', '#e2dccb', '#6b6046', '#5a3a20', sombr=True), 'paseante': vestido(1.64, 'media', '#5b8a8c', '#1c130e', sombr=True),
    'nina': vestido(1.20, 'clara', '#d9738a', '#4a2a18', cab=1.24), 'nino': hombre(1.10, 'media', '#d98a34', '#3e5470', cab=1.22), 'chico': hombre(1.30, 'morena', '#4f8a6a', '#4a4440', cab=1.16), 'chica': mujer(1.34, 'media', '#7a6ab0', '#4a5a70', '#1c130e', cab=1.14)}
paso = lambda a, b, t: (lambda x: x * x * (3 - 2 * x))(np.clip((t - a) / (b - a), 0, 1))
def mezcla(A, B, e): q0, q1 = r2q(A), r2q(B); q1 = q1 if q0 @ q1 >= 0 else -q1; d = np.clip(q0 @ q1, -1, 1); a = np.arccos(d); return A if a < 1e-4 else q2r((np.sin((1 - e) * a) * q0 + np.sin(e * a) * q1) / np.sin(a))
@functools.lru_cache(None)
def labios(b):
    F = figura(b); H = F.P0[F.id['Head']]; e = F.P0[F.id['Head_end']][1] - H[1]; S = Pose(F); [S.hueso(i) for i in F.orden]
    c = -.02 if b == 'man' else .035; V = np.vstack([v for m, v, _ in piel(F, S) if m == 'Skin']); q = V[(abs(V[:, 0] - H[0]) < .02) & (abs(V[:, 1] - H[1] - c * e) < .1 * e)]; return np.array([0, c * e, (q[:, 2].max() if len(q) else H[2] + .06) - H[2]])
def en_mano(F, lado, alto, obj):
    """Centro del objeto respecto a la muñeca en el marco (dedos, palma, pulgar)."""
    l = np.linalg.norm(F.P0[F.id[f'{F.dedo1}.{lado}']] - F.P0[F.id[f'{F.mano}.{lado}']]) * alto; d = l + (.022 if obj != 'taco' else .045); return np.array([d, .036 + (.016 if obj in ('vaso', 'jamaica', 'limonada', 'taza') else -.004), 0])
def actuar(p, accion, mesa=False, mira=0., obj=None, fase=0., asiento=.45, recarga=6, T=10., postura='muslos', baja=0., cadera=None):
    """Función t → Pose, periódica en T."""
    F, H = figura(p['b']), p['alto']; kid = H < 1.45; esc = H / 1.68; cz = cadera if cadera is not None else (-.10 if not kid else -.02); base = dict(alto=H, cab=p['cab'], asiento=asiento, inclina=recarga, muslo=.034 if p['b'] == 'man' else .052, cadera=(0, cz)); w = 2 * np.pi / T
    hx = (.135 if p['b'] != 'man' else .088) * esc
    def reposo(l, g):
        y = asiento + (.165 if p['b'] != 'man' else .098) * (esc if kid else 1) + baja + (.030 if p['b'] == 'woman2' else 0); z = cz + (.29 if p['b'] != 'man' else .25) * esc
        if postura == 'regazo': return dict(p=(g * .055 * esc, y + .01, z - .05), f=(-g * 1, -.28, .55), n=(0, -1, -.1), dedos=16, codo=(g, -.5, -.6))
        if postura == 'brazos': return dict(p=(g * .30, .70, .10), f=(g * .02, -.18, 1), n=(0, -1, 0), dedos=20, codo=(g * .9, -.3, -.8))
        return dict(p=(g * hx, y, z), f=(-g * .18, -.30, 1), n=(0, -1, -.15), dedos=12, codo=(g, -.6, -.5))
    def en_mesa(l, g): return dict(p=(g * .19 * esc, MESA + .045, cz + .36 * (esc if not kid else 1.06)), f=(-g * .75, -.06, 1), n=(0, -1, .1), dedos=14, codo=(g, -.6, -.3))
    def pose(t):
        t = (t + fase * T) % T; res = 1.1 * np.sin(w * 3 * t); cabeza = [3 + 1.2 * np.sin(w * 2 * t), mira + 3 * np.sin(w * t)]; m = {'L': reposo('L', 1), 'R': reposo('R', -1)}; tronco = [0, 0]
        if accion == 'contemplar': cabeza = [-3 + 2.5 * np.sin(w * t + 1), mira + 17 * np.sin(w * t) + 4 * np.sin(2 * w * t)]; tronco = [0, 3 * np.sin(w * t)]
        if accion == 'platicar':
            e = paso(.4, 1.4, t) * (1 - paso(6.6, 7.8, t)); R0 = (en_mesa if mesa else reposo)('R', -1); g1 = np.array([-.20 * esc, MESA + .17, cz + .36]); q = np.array(R0['p']) * (1 - e) + (g1 + e * np.array([.035 * np.sin(w * 4 * t), .045 * np.sin(w * 5 * t), .03 * np.sin(w * 3 * t)])) * e; M = mezcla(marco(R0['f'], R0['n']), marco((.35, .35 + .12 * np.sin(w * 5 * t), 1), (.75, .65, -.1)), e); m['R'] = dict(p=q, f=M[:, 0], n=M[:, 1], dedos=14, codo=(-1, -.8, -.3)); cabeza = [2 + 4 * np.sin(w * 5 * t) * e, mira + 6 * np.sin(w * 2 * t)]; tronco = [3 * e, mira * .15]
            if mesa: m['L'] = en_mesa('L', 1)
        if accion in ('beber', 'comer'):
            o = OBJETOS[obj]; h, r = o[1], o[2]; desde, hasta = ((2.4, 3.9), (5.6, 7.2)) if accion == 'beber' else ((1.2, 2.3), (3.3, 4.5)); e = paso(*desde, t) * (1 - paso(*hasta, t)); masca = paso(4.2, 4.8, t) * (1 - paso(8.6, 9.4, t)) if accion == 'comer' else 0
            agacha = 15 if accion == 'comer' else 5; cabeza = [agacha * (1 - e) + (-9 if accion == 'beber' else 7) * e + masca * (1.8 * np.sin(w * 11 * t) - 6), (mira + 4 * np.sin(w * t)) * (1 - e) + 4 * e]; tronco = [5 * e if accion == 'comer' else -1.5 * e, 0]
            S = sentar(F, cabeza=cabeza, tronco=tronco, respira=res, **base); G = S.D[F.id['Head']]; lab = (S.pos('Head') + G @ labios(p['b']) * p['cab']) * H; rel = en_mano(F, 'R', H, obj)
            M0 = marco((.55, 0, 1), (1, 0, -.55)) if accion == 'beber' else marco((.55, -.62, .75), (.9, 0, -.55)); c0 = np.array([-.13 * esc, (MESA + h / 2 + .004) if mesa else .735 * (esc if kid else 1) + asiento * (1 - esc if kid else 0) + .02, cz + (.47 if mesa else .33) * (1 if mesa else esc)]) if accion == 'beber' else np.array([-.03, (MESA if mesa else .74) + .062, cz + .44 * (1 if mesa else esc)])
            M1 = marco((1, .10, .50), (-.45, .0, -1)); tilt = rot('x', -34 * paso(3.5, 4.3, t) * (1 - paso(5.2, 5.8, t))) if accion == 'beber' else rot('z', 14); M1 = tilt @ M1; u = M1[:, 2]; haciacara = unit(np.array([0, 0, -1.]) - u * (-u[2])); c1 = lab - u * (h / 2 - .004) * (accion == 'beber') - haciacara * (r + .002 if accion == 'beber' else .050) + (G @ np.array([0, 0, .006]) if accion == 'beber' else 0)
            c = c0 * (1 - e) + c1 * e + np.array([-.05, 0, .03]) * np.sin(np.pi * e) * (0 < e < 1); M = mezcla(M0, M1, e); m['R'] = dict(p=c - M @ rel, f=M[:, 0], n=M[:, 1], dedos=46 if accion == 'beber' else 30, codo=(-1, -.85, -.1 + .2 * e))
            if mesa: m['L'] = en_mesa('L', 1)
            elif accion == 'comer': M_ = marco((-.35, .04, 1), (0, 1, 0)); m['L'] = dict(p=(.075 * esc, .715 - (0 if not kid else .0), cz + .27 * esc), f=M_[:, 0], n=M_[:, 1], dedos=10, codo=(1, -.9, -.3))
        return sentar(F, cabeza=cabeza, tronco=tronco, respira=res, manos=m, **base)
    return pose, T
# ------------------------------------------------------------ escenas
def persona(q, accion, pos=(0, 0, 0), yaw=0, **k): return dict(q=q, accion=accion, pos=pos, yaw=yaw, k=k)
def sobre(M, *cosas):
    for o, (x, z) in cosas: M.suma(o, rot('y', (x * 977 + z * 313) % 360), (x, MESA - .001, z))
    return M
def escena_picnic(personas, comida=True):
    M = f.mesa_picnic(); P = []
    for (q, a, x, l, k) in personas: P.append(persona(q, a, (x, 0, -.70 * l), 0 if l > 0 else 180, mesa=True, **k))
    for d in P:
        if d['accion'] == 'comer': s = 1 if d['yaw'] == 0 else -1; cz = -.10 if G[d['q']]['alto'] > 1.45 else -.02; sobre(M, (f.plato(), (d['pos'][0] - s * .03, d['pos'][2] + s * (cz + .44))))
    if comida: sobre(M, (f.jarra(), (.05, .03)), (f.canasta(), (-.30, -.02)), (f.fruta(), (.62, .02)), (f.salsa(), (-.02, -.13)))
    return M, P
def conjunto_cafe():
    M = f.mesa_redonda(.95); S = f.silla(seed=31)
    M.suma(S, rot('y', 90), (-.66, 0, 0)).suma(f.silla(seed=32), rot('y', -90), (.66, 0, 0)); sobre(M, (f.plato(.07), (-.16, .13)), (f.plato(.07), (.16, -.13)), (f.canasta(), (0, .22)))
    return M, [persona('joven', 'beber', (-.66, 0, 0), 90, mesa=True, obj='taza', mira=4), persona('visitante', 'platicar', (.66, 0, 0), -90, mesa=True, mira=-3, fase=.5)]
def conjunto_comida():
    M = f.mesa_rectangular(1.9); P = []
    for k, (x, l, q, a, o) in enumerate([(-.47, 1, 'abuelo', 'beber', 'jamaica'), (.47, 1, 'mama', 'comer', 'taco'), (-.47, -1, 'abuela', 'platicar', None), (.47, -1, 'papa', 'comer', 'taco')]):
        M.suma(f.silla(seed=40 + k), rot('y', 0 if l > 0 else 180), (x, 0, -l * .62)); P.append(persona(q, a, (x, 0, -l * .62), 0 if l > 0 else 180, mesa=True, obj=o, mira=(-14 if x * l < 0 else 14) * (a != 'comer') * .8, fase=k * .23))
        if a == 'comer': sobre(M, (f.plato(), (x - l * .03, -l * .62 + l * .34)))
    for s in (1, -1): M.suma(f.silla(seed=50 + s), rot('y', -90 * s), (s * 1.16, 0, 0))
    P.append(persona('chica', 'contemplar', (-1.16, 0, 0), 90, mira=0, postura='muslos', fase=.4))
    return sobre(M, (f.jarra((.42, .02, .05)), (.02, .05)), (f.canasta(), (-.28, .02)), (f.salsa(), (.26, -.02)), (f.fruta(), (-.62, .02)), (f.plato(), (-.47, .30)), (f.plato(), (-.50, -.30))), P
def conjunto_banca(a, b, acc=('contemplar', 'contemplar'), **k): return f.banca_respaldo(), [persona(a, acc[0], (.36, 0, 0), 0, mira=-8, cadera=-.07, **k), persona(b, acc[1], (-.36, 0, 0), 0, mira=14, postura='regazo', fase=.45, cadera=-.07)]
def conjunto_vino():
    M = f.mesa_redonda(.95, 8); M.suma(f.silla(True, 33), rot('y', 60), (-.60, 0, -.35)).suma(f.silla(True, 34), rot('y', -60), (.60, 0, -.35)); sobre(M, (f.canasta(), (0, -.10)), (f.fruta(), (.02, .22)))
    return M, [persona('amiga', 'beber', (-.60, 0, -.35), 60, mesa=True, obj='copa'), persona('amigo', 'beber', (.60, 0, -.35), -60, mesa=True, obj='copa', fase=.55)]
MUEBLES = {
    'mesa-madera-rectangular': ('Mesa de madera · 6 personas', f.mesa_rectangular, 'Patas torneadas · 1.90 × 0.90 m'), 'mesa-madera-redonda': ('Mesa redonda de madera', f.mesa_redonda, 'Pie central · 1.05 m'),
    'silla-madera': ('Silla de madera y tule', f.silla, 'Asiento tejido'), 'silla-madera-brazos': ('Silla con brazos y tule', lambda: f.silla(True, 4), 'Asiento tejido'), 'mecedora-madera': ('Mecedora de madera', f.mecedora, 'Asiento tejido'),
    'mesa-picnic': ('Mesa de picnic de madera', f.mesa_picnic, 'Con bancas unidas · 1.85 m'), 'banca-madera': ('Banca de madera sin respaldo', f.banca_larga, '1.50 m'), 'banca-parque': ('Banca de parque con respaldo', f.banca_respaldo, '1.50 m'), 'silla-jardin': ('Silla de jardín reclinada', f.adirondack, 'Para contemplar el paisaje')}
def solo(q, a, **k): return lambda: (Mueble() if a != 'comer' else Mueble().suma(f.plato(), t=(.015, .742, (-.10 if G[q]['alto'] > 1.45 else -.02) + .41 * (G[q]['alto'] / 1.68))), [persona(q, a, **k)])
PERSONAS = {
    'persona-sentada-abuelo': ('Abuelo contemplando', solo('abuelo', 'contemplar')), 'persona-sentada-abuela': ('Abuela contemplando', solo('abuela', 'contemplar', postura='regazo')),
    'persona-sentada-visitante': ('Visitante contemplando', solo('visitante', 'contemplar', postura='muslos', recarga=9)), 'persona-sentada-paseante': ('Paseante contemplando', solo('paseante', 'contemplar', postura='regazo')), 'persona-sentada-nina': ('Niña sentada mirando', solo('nina', 'contemplar')),
    'persona-sentada-come-hombre': ('Hombre comiendo', solo('papa', 'comer', obj='taco')), 'persona-sentada-come-mujer': ('Mujer comiendo', solo('mama', 'comer', obj='taco')), 'persona-sentada-come-nino': ('Niño comiendo', solo('nino', 'comer', obj='taco')),
    'persona-sentada-cafe': ('Mujer tomando café', solo('joven', 'beber', obj='taza')), 'persona-sentada-limonada': ('Hombre con limonada', solo('amigo', 'beber', obj='limonada')), 'persona-sentada-vino': ('Mujer con copa de vino', solo('amiga', 'beber', obj='copa')), 'persona-sentada-ranchero': ('Ranchero tomando agua fresca', solo('ranchero', 'beber', obj='jamaica'))}
GRUPOS = {
    'grupo-familia-picnic': ('Familia en mesa de picnic', lambda: escena_picnic([('papa', 'comer', .42, 1, dict(obj='taco')), ('nina', 'comer', -.38, 1, dict(obj='taco', fase=.4)), ('mama', 'beber', -.42, -1, dict(obj='vaso', fase=.2)), ('nino', 'comer', .38, -1, dict(obj='taco', fase=.7))])),
    'grupo-amigos-picnic': ('Amigos en mesa de picnic', lambda: escena_picnic([('ranchero', 'platicar', .40, 1, dict(mira=-8)), ('amiga', 'beber', -.40, 1, dict(obj='limonada', fase=.3)), ('amigo', 'beber', 0, -1, dict(obj='jamaica', fase=.65))])),
    'grupo-comida-familiar': ('Comida familiar', conjunto_comida), 'grupo-pareja-cafe': ('Pareja tomando café', conjunto_cafe), 'grupo-pareja-vino': ('Pareja con vino', conjunto_vino),
    'grupo-abuelos-banca': ('Abuelos en la banca', lambda: conjunto_banca('abuelo', 'abuela')), 'grupo-visitantes-banca': ('Visitantes contemplando', lambda: conjunto_banca('visitante', 'paseante')),
    'grupo-abuela-mecedora': ('Abuela en mecedora', lambda: (f.mecedora(), [persona('abuela', 'contemplar', (0, 0, -.02), asiento=.486, postura='regazo', recarga=9)]))}
TODO = {**{k: (v[0], lambda v=v: (v[1](), [])) for k, v in MUEBLES.items()}, **PERSONAS, **GRUPOS}
# ------------------------------------------------------------ GLB
def falda(F, S, X, JJ, W, sk, alto, asiento):
    """Acuesta la falda sobre los muslos: corrige cada vértice en la postura y lo regresa al reposo."""
    G = {i: np.vstack([np.hstack([S.D[i] @ F.R0[i] * F.S0[i], S.P[i][:, None]]), [0, 0, 0, 1]]) for i in F.orden}; ib = F.leer(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1); M = np.einsum('vk,vkij->vij', W, np.array([G[j] @ ib[k] for k, j in enumerate(sk['joints'])])[JJ.astype(int)]); p = np.einsum('vij,vj->vi', M, np.hstack([X, np.ones((len(X), 1))]))[:, :3]
    a = [S.pos(f'UpperLeg.{l}') for l in 'LR']; b = [S.pos(f'LowerLeg.{l}') for l in 'LR']; piso = (asiento + .006) / alto; fin = (b[0][2] + b[1][2]) / 2 - .020; q = p.copy()
    for k, v in enumerate(p):
        if v[2] < a[0][2] + .01: q[k, 1] = max(v[1], piso); continue
        z = min(v[2], fin); e = np.clip((z - a[0][2]) / (b[0][2] - a[0][2]), 0, 1); R = .053 - .016 * e; C = [A + (B - A) * e for A, B in zip(a, b)]; xs = sorted(c[0] for c in C); x = np.clip(v[0], xs[0] - R + .010 * e, xs[1] + R - .010 * e)
        t = max(c[1] + np.sqrt(max(R * R - (x - c[0]) ** 2, 0)) for c in C); t = max(t, C[0][1] + R * .45) if xs[0] < x < xs[1] else t
        q[k] = [x, min(max(v[1], C[0][1] - R * .4), t + .007) if v[1] > C[0][1] - .03 else max(v[1], piso, C[0][1] - R - .004), z]
    return np.array([np.linalg.solve(M[k, :3, :3], q[k] - M[k, :3, 3]) for k in range(len(X))])
ACABADO = {'Madera': (0, .8, 1), 'Tule': (0, .9, 1), 'Herraje': (.8, .45, 1), 'Loza': (0, .25, 1), 'Comida': (0, .7, 1), 'Cristal': (0, .05, .28), 'Bebida': (0, .2, .82), 'Vino': (0, .1, .95)}
NOMBRE = {'Cristal': 'Vaso'}
def exportar(ruta, M, P, fps=10):
    B, V, A = bytearray(), [], []; cache = {}
    def acc(x, tipo, comp, t=None, **k):
        while len(B) % 4: B.append(0)
        d = x.tobytes(); V.append({'buffer': 0, 'byteOffset': len(B), 'byteLength': len(d), **({'target': t} if t else {})}); B.extend(d); A.append({'bufferView': len(V) - 1, 'componentType': comp, 'count': x.size if tipo == 'SCALAR' else len(x), 'type': tipo, **k}); return len(A) - 1
    mats, mid, nodos, mallas, skins, canales, muest = [], {}, [{'name': 'variant-0', 'children': []}], [], [], [], []
    def material(n, color, me=0, ro=.8, al=1, dos=False):
        k = (n, tuple(color), al)
        if k not in mid: mid[k] = len(mats); mats.append({'name': n, 'pbrMetallicRoughness': {'baseColorFactor': [*color, al], 'metallicFactor': me, 'roughnessFactor': ro}, **({'alphaMode': 'BLEND'} if al < 1 else {}), **({'doubleSided': True} if dos else {})})
        return mid[k]
    def malla(o, nombre):
        pr = []
        for m, L in o.g.items():
            k = 0; I = []
            for q in L: I.append(q[4] + k); k += len(q[0])
            p, n, u, c = [np.vstack([q[j] for q in L]) for j in range(4)]; I = np.vstack(I); me, ro, al = ACABADO[m]; pr.append({'attributes': {'POSITION': acc(p.astype('<f4'), 'VEC3', 5126, 34962, min=p.astype('<f4').min(0).tolist(), max=p.astype('<f4').max(0).tolist()), 'NORMAL': acc(unit(n).astype('<f4'), 'VEC3', 5126, 34962), 'TEXCOORD_0': acc(u.astype('<f4'), 'VEC2', 5126, 34962), 'COLOR_0': acc(np.hstack([np.clip(c, 0, 1) * 255, np.full((len(c), 1), 255)]).astype('u1'), 'VEC4', 5121, 34962, normalized=True)}, 'indices': acc(I.ravel().astype('<u4'), 'SCALAR', 5125, 34963), 'material': material(NOMBRE.get(m, m), (.30, .155, .065) if m == 'Madera' else (1, 1, 1), me, ro, al, m in ('Comida', 'Cristal', 'Tule'))})
        mallas.append({'name': nombre, 'primitives': pr}); return len(mallas) - 1
    alto = 0
    if M.g: alto = max(q[0][:, 1].max() for L in M.g.values() for q in L); nodos.append({'name': 'muebles', 'mesh': malla(M, 'muebles')}); nodos[0]['children'].append(1)
    for np_, d in enumerate(P):
        p = G[d['q']]; F = figura(p['b']); pose, T = actuar(p, d['accion'], **{**d['k'], 'asiento': d['k'].get('asiento', .45)}); S0 = pose(0); base0 = len(nodos); H = p['alto']; sk = piel(F, S0); alto = max(alto, max(v[:, 1].max() for _, v, _ in sk) * H + (.06 if p['som'] else 0))
        raiz = len(nodos); nodos.append({'name': f'persona-{np_}', 'translation': [float(x) for x in d['pos']], 'rotation': [float(x) for x in r2q(rot('y', d['yaw']))], 'scale': [H] * 3, 'children': []}); nodos[0]['children'].append(raiz); ids = {}
        L0 = locales(F, S0)
        for i in F.orden: ids[i] = len(nodos); nodos.append({'name': f"{F.J['nodes'][i].get('name', f'n{i}')}-p{np_}"})   # el motor busca los huesos por nombre
        for i in F.orden:
            x = F.J['nodes'][i]; n = nodos[ids[i]]; t, q, e = L0[i]; n.update(translation=[float(v) for v in t], rotation=[float(v) for v in q], scale=[float(e)] * 3)
            if x.get('children'): n['children'] = [ids[c] for c in x['children']]
            if F.padre.get(i) is None: nodos[raiz]['children'].append(ids[i])
            if 'mesh' in x:
                pr = []; ml = F.J['meshes'][x['mesh']]
                for g in ml['primitives']:
                    mn = F.J['materials'][g['material']]['name']; tela = p['b'] == 'woman2' and ml.get('name') == 'Formal_Legs' and mn == 'LimeGreen'; key = (p['b'], g['attributes']['POSITION'], g['indices'], np_ if tela else 0)
                    if key not in cache:
                        a = g['attributes']; X = F.leer(a['POSITION']).astype('<f4'); W = F.leer(a['WEIGHTS_0']).astype(float); W /= W.sum(1, keepdims=True); JJ = F.leer(a['JOINTS_0']).astype('<u2' if F.leer(a['JOINTS_0']).max() > 255 else 'u1'); ii = F.leer(g['indices']).ravel()
                        if tela: X = falda(F, S0, X, JJ, W, F.J['skins'][x['skin']], H, d['k'].get('asiento', .45)).astype('<f4')
                        cache[key] = ({'POSITION': acc(X, 'VEC3', 5126, 34962, min=X.min(0).tolist(), max=X.max(0).tolist()), 'NORMAL': acc(F.leer(a['NORMAL']).astype('<f4'), 'VEC3', 5126, 34962), 'JOINTS_0': acc(JJ, 'VEC4', 5121 if JJ.dtype == np.uint8 else 5123, 34962), 'WEIGHTS_0': acc(W.astype('<f4'), 'VEC4', 5126, 34962)}, acc(ii.astype('<u2' if len(X) < 65535 else '<u4'), 'SCALAR', 5123 if len(X) < 65535 else 5125, 34963))
                    col = p['c'].get(f"{ml.get('name')}:{mn}", p['c'].get(mn, '#808080')); tipo = 'Piel' if mn == 'Skin' or col == p['c']['Skin'] else 'eye' if mn in ('Eyes', 'Eye') or (mn == 'Brown' and p['b'] != 'farmer') else 'Cabello' if 'Hair' in mn or mn in ('Eyebrows',) else 'Tela'; pr.append({'attributes': cache[key][0], 'indices': cache[key][1], 'material': material(tipo, hexl(col), 0, .75)})
                    if p['b'] == 'farmer' and ml.get('name') == 'Farmer_Body' and mn == 'Brown':     # los guantes pasan a ser manos
                        km = key + ('mano',)
                        if km not in cache:
                            sj = F.J['skins'][x['skin']]['joints']; jj = F.leer(g['attributes']['JOINTS_0']).astype(int); ww = F.leer(g['attributes']['WEIGHTS_0']).astype(float); noms = np.array([F.J['nodes'][j]['name'][:-2] for j in sj]); dom = noms[jj[np.arange(len(jj)), ww.argmax(1)]]; mano = ~np.isin(dom, ['UpperArm', 'LowerArm', 'Shoulder', 'Che', 'Tor', 'Abdom', 'Ne', 'Hi', 'Bo', 'Ro']); ii = F.leer(g['indices']).reshape(-1, 3); m3 = mano[ii].all(1); cache[km] = [acc(u.ravel().astype('<u2'), 'SCALAR', 5123, 34963) for u in (ii[~m3], ii[m3])]
                        pr[-1]['indices'] = cache[km][0]; pr.append({'attributes': cache[key][0], 'indices': cache[km][1], 'material': material('Piel', hexl(p['c']['Skin']), 0, .75)})
                mallas.append({'name': ml.get('name', 'cuerpo'), 'primitives': pr}); n['mesh'] = len(mallas) - 1; n['name'] = f"{ml.get('name', 'cuerpo')}"; s0 = F.J['skins'][x['skin']]; kib = (p['b'], 'ib', s0['inverseBindMatrices'])
                if kib not in cache: cache[kib] = acc(F.leer(s0['inverseBindMatrices']).astype('<f4'), 'MAT4', 5126)
                skins.append({'joints': [ids[j] for j in s0['joints']], 'inverseBindMatrices': cache[kib]}); n['skin'] = len(skins) - 1
        def colgar(o, hueso, R, c, escala=1.):
            """Cuelga un objeto (en metros, mundo de la persona) de un hueso."""
            i = F.id[hueso]; Rg = S0.D[i] @ F.R0[i]; sg = F.S0[i] * (S0.cab if hueso == 'Head' else 1) * H; nodos.append({'name': 'objeto', 'mesh': malla(o, 'objeto'), 'translation': [float(v) for v in Rg.T @ (np.asarray(c) - S0.P[i] * H) / sg], 'rotation': [float(v) for v in r2q(Rg.T @ R)], 'scale': [float(escala / sg)] * 3}); nodos[ids[i]].setdefault('children', []).append(len(nodos) - 1)
        o = d['k'].get('obj')
        if o:
            W = F.id[f'{F.mano}.R']; f0 = unit(F.P0[F.id[f'{F.dedo1}.R']] - F.P0[W]); Mh = S0.D[W] @ marco(f0, (1, 0, .12)); colgar(OBJETOS[o][0](), f'{F.mano}.R', np.stack([-Mh[:, 1], Mh[:, 2], -Mh[:, 0]], 1) @ rot('y', 0) if o != 'taco' else np.stack([Mh[:, 1], Mh[:, 2], Mh[:, 0]], 1), S0.P[W] * H + Mh @ en_mano(F, 'R', H, o))
        if p['som']:
            i = F.id['Head']; top = F.P0[F.id['Head_end']] - F.P0[i]; colgar(sombrero(), 'Head', S0.D[i] @ rot('x', -5), (S0.P[i] + S0.D[i] @ (top * .70 + np.array([0, 0, -.002])) * S0.cab) * H, 1.06 if p['b'] == 'man' else 1.13)
        ts = np.linspace(0, T, int(T * fps) + 1); K = [locales(F, pose(t if k < len(ts) - 1 else 0)) for k, t in enumerate(ts)]; kt = ('t', len(ts)); cache.setdefault(kt, None)
        if cache[kt] is None: cache[kt] = acc(ts.astype('<f4'), 'SCALAR', 5126, min=[0.], max=[float(T)])
        for i in F.orden:
            Q = np.array([k[i][1] for k in K]); 
            for j in range(1, len(Q)): Q[j] *= -1 if Q[j] @ Q[j - 1] < 0 else 1
            X = np.array([k[i][0] for k in K]); esc = np.linalg.norm(X).clip(1e-9)
            if np.abs(Q - Q[0]).max() > 4e-4: muest.append({'input': cache[kt], 'output': acc(Q.astype('<f4'), 'VEC4', 5126), 'interpolation': 'LINEAR'}); canales.append({'sampler': len(muest) - 1, 'target': {'node': ids[i], 'path': 'rotation'}})
            if np.abs(X - X[0]).max() * F.S0.get(F.padre.get(i), 1) > 2e-4: muest.append({'input': cache[kt], 'output': acc(X.astype('<f4'), 'VEC3', 5126), 'interpolation': 'LINEAR'}); canales.append({'sampler': len(muest) - 1, 'target': {'node': ids[i], 'path': 'translation'}})
    if P: nodos[0]['scale'] = [1 / alto] * 3
    while len(B) % 4: B.append(0)
    J = {'asset': {'version': '2.0', 'generator': 'Media Luna gente', 'copyright': 'Figuras base: Quaternius, CC0 1.0. Muebles, posturas y objetos: Media Luna'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': nodos, 'meshes': mallas, 'materials': mats, 'bufferViews': V, 'accessors': A, 'buffers': [{'byteLength': len(B)}], **({'skins': skins} if skins else {}), **({'animations': [{'name': 'Idle', 'samplers': muest, 'channels': canales}]} if canales else {})}
    j = json.dumps(J, separators=(',', ':'), ensure_ascii=False).encode(); j += b' ' * (-len(j) % 4); Path(ruta).write_bytes(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(B)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(B), 0x004E4942) + B); return round(float(alto), 3)
if __name__ == '__main__':
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True); fi = out / 'ficha.json'; ficha = json.loads(fi.read_text()) if fi.exists() else {}
    for k in sys.argv[2:] or TODO:
        M, P = TODO[k][1](); h = exportar(out / f'{k}.glb', M, P); ficha[k] = dict(name=TODO[k][0], heightM=h, personas=len(P)); print(k, h, (out / f'{k}.glb').stat().st_size // 1024, 'K', flush=True)
    fi.write_text(json.dumps(ficha, ensure_ascii=False, indent=1))
