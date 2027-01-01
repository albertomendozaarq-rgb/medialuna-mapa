"""Aves en vuelo: alas abiertas con plumas por capas que baten. Frente +Z, envergadura en X."""
from aves import *
class AveVuelo(Ave):
    bounds = ((0, -.16, -.42), (.56, .16, .36)); voxel = .0022; faces = 5200; blend = .006; coarse = .3; ao = .03; volador = True; iris = '#d9a21e'; card_material = 'plumaje'
    hz = 2.2; seconds = 6.; glide = (.62, .94); amp = (34, 15, 17); bodyr = (.060, .056, .135); headk = 1.; headz = .190; neckr = .040; beakl = 1.; hooked = True; taill = .215; tailn = 6; tailspan = 20; fork = 0.
    S, E, W, HT = (.034, .026, .070), (.155, .030, .022), (.290, .032, .088), (.395, .032, .078); prim = (.275, .20); sec = (.205, .185); nprim = 10; nsec = 12; sweep = 78; round_ = .0
    def __init__(self):
        b = self.bodyr; g = self.headk; H = self.hd = V(0, .020, self.headz); S, E, W = self.S, self.E, self.W
        B = self.bones = {'Body': (None, (0, 0, 0)), 'Neck1': ('Body', (0, .006, b[2] * .62)), 'Neck2': ('Neck1', tuple(V(0, .012, (b[2] * .62 + H[2]) / 2))), 'Head': ('Neck2', tuple(H - V(0, .002, .012 * g))), 'Jaw': ('Head', tuple(H + V(0, -.008 * g, .014 * g))), 'Tail': ('Body', (0, .004, -b[2] * .88))}
        for s, m in (('.L', 1), ('.R', -1)):
            f = lambda q: (q[0] * m, q[1], q[2]); B['Wing' + s] = ('Body', f(S)); B['WingMid' + s] = ('Wing' + s, f(E)); B['WingTip' + s] = ('WingMid' + s, f(W))
        self.eyes = [(tuple(H + V(.0225, .007, .013) * g), .0072 * g, V(.93, .10, .34), 'round')]; bk = (0, -.05, -1); r = self.neckr
        P = [Ell((0, 0, -.006), b, 'Body', 'pluma', .03, (-2, 0, 0), bk), Ell((0, -.006, b[2] * .36), (b[0] * .92, b[1] * .98, b[2] * .52), 'Body', 'pluma', .04, flow=bk), Cone((0, 0, -b[2] * .60), (0, .004, -b[2] * 1.22), b[1] * .66, .012, 'Tail', 'pluma', .03, bk, (1.15, .8, 1)), Cone((0, .004, b[2] * .58), H - V(0, .006, .012) * g, r, r * .74, 'Neck1', 'cuello', .035, (0, -.05, -1)), Ell(H, (.0275 * g, .0270 * g, .0345 * g), 'Head', 'cabeza', .014, flow=(0, -.05, -1)),
             Cone(S, E, .024, .015, 'Wing', 'ala', .018, (.2, 0, -1), (1, .8, 1)), Cone(E, W, .015, .010, 'WingMid', 'ala', .010, (.2, 0, -1), (1, .8, 1)), Cone(W, self.HT, .010, .005, 'WingTip', 'ala', .008, (.4, 0, -1), (1, .8, 1))]
        if self.hooked: P += [Cone(H + V(0, -.001, .026) * g, H + V(0, -.004, .044) * g, .0125 * g, .0078 * g, 'Head', 'pico', .006, squash=(.78, 1, 1)), Cone(H + V(0, -.004, .044) * g, H + V(0, -.016, .0545) * g, .0078 * g, .0016 * g, 'Head', 'pico', .003, squash=(.7, 1, 1)), Cone(H + V(0, -.0115, .024) * g, H + V(0, -.0135, .042) * g, .0070 * g, .0030 * g, 'Jaw', 'pico', .0016)]
        else: P += [Cone(H + V(0, -.001, .026) * g, H + V(0, -.0045, .026 + .026 * self.beakl) * g, .0105 * g, .0014 * g, 'Head', 'pico', .006, squash=(.9, .9, 1)), Cone(H + V(0, -.0085, .024) * g, H + V(0, -.0080, .024 + .022 * self.beakl) * g, .0070 * g, .0014 * g, 'Jaw', 'pico', .0014)]
        ft = b[1] * .86; P += [Cone((.020, -ft * .80, -b[2] * .42), (.019, -ft * .80, -b[2] * .86), .015, .0065, 'Body', 'pluma', .012, bk), Cone((.019, -ft * .80, -b[2] * .86), (.018, -ft * .64, -b[2] * 1.18), .0058, .0052, 'Body', 'pata', .004)] + [Cone((.018, -ft * .64, -b[2] * 1.18), (.018 + d, -ft * .60 - .006, -b[2] * 1.18 - .028), .0044, .0022, 'Body', 'pata', .002) for d in (-.008, 0, .008)]; self.prims = P + self.eyeprims('cabeza'); self.leg = None; self.setup()
    def setup(self): self.scales = Cells(V(0, -.12, -.25), V(.45, .12, .30), .0042, 5, .5)
    upper, under, headc, flightc, underc, tailc, tailu, bars, belt = '#5a4030', '#e6d8c2', '#6b4a35', '#4a3527', '#d8cbb8', '#6a3822', '#d9b79c', .55, .6; legcol, beakcol, lidcol = '#d8ac3a', '#3a3632', '#2c2018'; tiles = ('barrada', 'vuelo')
    def plumage(self, p, n, tags):
        j = fbm(p, 50, 2, 4); up = smooth(-.25, .25, n[..., 1] + .15 * j); c = mix(hexc(self.under) * (1 + .06 * j)[..., None], hexc(self.upper) * (1 + .12 * j)[..., None], up); return self.mark(mix(c, hexc(self.headc) * (1 + .08 * j)[..., None], self.part(tags, p, 'cabeza', 'cuello') * smooth(-.5, .1, n[..., 1])), p, n, tags)
    def mark(self, c, p, n, tags):
        st = smooth(.25, .55, noise(p * V(1, 1, .30), 150, 6)) * self.belt * np.exp(-((p[..., 2] - .0) / .045) ** 2) * smooth(.1, -.3, n[..., 1]) * self.part(tags, p, 'pluma'); return mix(c, hexc('#5a3a28'), st)
    def cards(self):
        T = lambda p, t, *a: self.part(t, p, *a); D = lambda f: (lambda p, t, c: c * f); S, E, W, HT = (V(*q) for q in (self.S, self.E, self.W, self.HT)); arm = curve([S, S + (E - S) * .5 + V(0, .002, .012), E, W, HT], 80); up = V(0, 1, 0)
        self.coat(300, lambda p, t: T(p, t, 'pluma') * smooth(.95, .8, T(p, t, 'pata')), ['contorno', 'contorno2'], .034, .025, lift=.05, turn=.12, jitter=.04, tip=D(.88)); self.coat(150, lambda p, t: smooth(.4, .8, T(p, t, 'cuello', 'cabeza')) * (p[:, 2] < self.hd[2] + .018 * self.headk), 'contorno', .019, .0135, lift=.05, turn=.12, jitter=.05, seed=9, tip=D(.9))
        names = list(self.bones); ff, fu = self.tiles
        def wt(x, side):
            """peso repartido según la posición a lo largo del ala"""
            a = float(smooth(E[0] - .028, E[0] + .028, np.array(x))); b = float(smooth(W[0] - .024, W[0] + .024, np.array(x))); return self.rigid(**{'Wing' + side: 1 - a, 'WingMid' + side: a * (1 - b), 'WingTip' + side: a * b + 1e-6})
        def plume(root, ang, l, w, y, nrm, tile, col, m, side, tip=None, rows=5, bend=.010):
            d = V(np.sin(ang), 0, -np.cos(ang)); c = V(np.cos(ang), 0, np.sin(ang)); u = np.linspace(0, 1, rows)[:, None]; path = root + V(0, y, 0) + d * l * u - c * l * .07 * u * u + V(0, 1, 0) * (bend * u * u - .004 * u); self.ribbon(path * m, c * m, unit(nrm) * m, w, tile, col, wt(root[0], side), tip, m[0] < 0)
        def one(m, side):
            n1, n2 = self.nprim, self.nsec; rows = []
            for i in range(n1):                                                                     # rémiges primarias
                u = i / (n1 - 1); r = W + (HT - W) * (u * .98); a = np.radians(12 + (self.sweep - 12) * u ** 1.15); l = self.prim[1] + (self.prim[0] - self.prim[1]) * np.sin(np.pi * min(.12 + .62 * u, 1)) ** .8 * (1 - self.round_ * u); rows.append((r, a, l, .047 - .012 * u, .010 + .014 * u))
            for i in range(n2):                                                                     # secundarias y terciarias
                u = i / (n2 - 1); q = arm[int((1 - u) * 58)]; rows.append((V(q[0], q[1], q[2] - .004), np.radians(11 - 9 * u), self.sec[0] + (self.sec[1] - self.sec[0]) * u, .050, .006))
            for k, (r, a, l, w, bd) in enumerate(rows):
                s = 1 + .07 * (k % 2); plume(r, a, l, w, .0015 + .0004 * (k % 3), V(.05, 1, -.05), ff, hexc(self.flightc) * s, m, side, bend=bd); plume(r, a, l * .985, w, -.0022 - .0004 * (k % 3), V(0, -1, 0), ff, hexc(self.underc) * s, m, side, tip=hexc(self.underc) * (.62 if k < n1 else .9), bend=bd)
            for lay, (cnt, l, w, y, back) in enumerate([(22, .094, .034, .0060, .006), (22, .066, .030, .0100, .000), (20, .044, .026, .0130, -.006)]):    # cobertoras
                for i in range(cnt):
                    u = (i + .5) / cnt; q = arm[int(u * 79)]; a = np.radians(4 + 52 * smooth(.62, 1, u)); r = V(q[0], q[1], q[2] - back); s = 1 + .10 * ((i + lay) % 2) + .05 * lay; plume(r, a, l * (1 - .28 * smooth(.7, 1, u)), w, y, V(.05, 1, .05), 'contorno' if i % 2 else 'contorno2', hexc(self.upper) * s, m, side, tip=hexc(self.covt) * s, rows=4, bend=-.004)
                    if lay < 2: plume(r, a, l * .9 * (1 - .28 * smooth(.7, 1, u)), w, -y * .8, V(0, -1, .05), 'contorno' if i % 2 else 'contorno2', hexc(self.under) * (1 - .05 * (i % 2)), m, side, tip=hexc(self.under) * .88, rows=4, bend=.004)
        self.both(one); bz = -self.bodyr[2] * .98
        for s in (1, -1):                                                                          # timoneras en abanico
            for i in range(self.tailn):
                u = (i + .5) / self.tailn; a = np.radians(self.tailspan * u) * s; l = self.taill * (1 + self.fork * (u - .5)); d = V(np.sin(a), 0, -np.cos(a)); c = V(np.cos(a), 0, np.sin(a)); r = V(.012 * u * s, .006 - .0012 * i, bz + .02); t = np.linspace(0, 1, 5)[:, None]; w = self.rigid(Tail=1.)
                path = r + d * l * t + V(0, .006, 0) * t * t; self.ribbon(path, c, V(0, 1, 0), .036, self.tailtile, hexc(self.tailc) * (1 + .06 * (i % 2)), w, tip=hexc(self.tailtip)); self.ribbon(path - V(0, .003, 0), c, V(0, -1, 0), .036, self.tailtile, hexc(self.tailu), w, tip=hexc(self.tailu) * .9)
    covt = '#745540'; tailtile = 'vuelo'; tailtip = '#7a4226'
    # ---- vuelo: rachas de aleteo y planeo
    def clips(self):
        n = max(1, round(self.hz * self.seconds * self.glide[0])); g0, g1 = self.glide; A, O = self.amp, (0, 0, 0); sn = lambda a: np.sin(2 * np.pi * a)
        def fly(strong):
            def f(t):
                beat = t / g0 * n if t < g0 else 0; e = float(smooth(0, .05, np.array(t)) * (1 - smooth(g0 - .05, g0, np.array(t)))) if g1 > g0 else 1.; gl = 1 - e; q = 2 * np.pi * beat; k = strong * e
                w = A[0] * k * np.cos(q) + 5 * e + gl * (8 + 1.5 * sn(3 * t)); mid = A[1] * k * np.cos(q - .75) - 2 * gl; tip = A[2] * k * np.cos(q - 1.35) + gl * (5 + 1.5 * sn(4 * t + .2)); rise = np.sin(q); fold = 15 * k * max(0., float(-np.sin(q)))    # al subir recoge la punta
                pose = {'Body': ((-3 * e + 1.5 * sn(t), 0, 2.2 * gl * sn(2 * t)), (0, -.014 * k * np.cos(q - .5), 0)), 'Neck1': ((1.5 * e, 5 * sn(t), 0), O), 'Neck2': ((1.0 * e, 7 * sn(t + .05), 0), O), 'Head': ((1.5 * e - 3 * gl, 9 * sn(t + .1), -2.0 * gl * sn(2 * t)), O), 'Tail': ((-3 * k * np.cos(q - .8) + 2 * sn(2 * t), 0, 5 * gl * sn(2 * t + .1)), O)}
                for s, m in (('.L', 1), ('.R', -1)): pose['Wing' + s] = ((7 * k * rise, m * fold * .35, m * w), O); pose['WingMid' + s] = ((3 * k * rise, -m * fold * .55, m * mid), O); pose['WingTip' + s] = ((4 * k * rise, m * fold * 1.3, m * tip), O)
                return pose
            return f
        fr = int(round(self.seconds * self.hz * 12)); return [self.clip('Idle', self.seconds, fr, fly(.82)), self.clip('Walk', self.seconds, fr, fly(1.))]
class Gavilan(AveVuelo): name = 'gavilan'; walk_speed = 2.4
class Gorrion(AveVuelo):
    """Cuerpo redondo, pico cónico, alas cortas y aleteo rápido con pausas breves."""
    name = 'gorrion-vuelo'; hooked = False; beakl = .85; headk = 1.42; headz = .165; neckr = .050; bodyr = (.068, .066, .125); S, E, W, HT = (.040, .030, .062), (.120, .034, .030), (.205, .034, .070), (.275, .034, .060); prim = (.215, .165); sec = (.170, .155); nprim = 9; nsec = 9; sweep = 66; taill = .190; tailn = 5; tailspan = 13; hz = 6.5; seconds = 2.; glide = (.84, .96); amp = (46, 14, 15); iris = '#1e120a'; walk_speed = 2.2; tiles = ('vuelo', 'vuelo'); belt = 0
    upper, under, headc, flightc, underc, tailc, tailu, covt, tailtip = '#8a5a38', '#d8ccb8', '#7d7468', '#4d3a2b', '#b9ab98', '#5a4535', '#a89a88', '#c49a6c', '#6a5340'; legcol, beakcol, lidcol = '#b98a72', '#3a332e', '#1d1613'
    def mark(self, c, p, n, tags):
        H = self.hd; q = (p - H) / self.headk; hd = self.part(tags, p, 'cabeza', 'cuello'); c = mix(c, hexc('#7c4528'), hd * smooth(.008, .014, np.abs(q[..., 0])) * smooth(.004, .010, q[..., 1]) * smooth(.022, .012, q[..., 2]) * .9); c = mix(c, hexc('#d9d0c2'), hd * np.exp(-((q[..., 1] + .006) / .008) ** 2) * smooth(.014, .020, np.abs(q[..., 0])) * .8); c = mix(c, hexc('#231b17'), hd * smooth(-.008, -.014, q[..., 1]) * smooth(-.012, .004, q[..., 2])); c = mix(c, hexc('#231b17'), hd * np.exp(-((q[..., 1] - .003) / .0045) ** 2) * smooth(.012, .020, q[..., 2]) * .85)
        st = smooth(.15, .5, noise(p * V(1, 1, .18), 170, 3)) * smooth(.2, .6, n[..., 1]) * self.part(tags, p, 'pluma'); return mix(c, hexc('#33241a'), st * .8)
class Golondrina(AveVuelo):
    """Azul acero, garganta rojiza, alas en hoz y cola ahorquillada."""
    name = 'golondrina-vuelo'; hooked = False; beakl = .55; headk = 1.15; headz = .158; neckr = .046; bodyr = (.052, .049, .118); S, E, W, HT = (.032, .024, .060), (.100, .028, .036), (.190, .030, .078), (.285, .030, .050); prim = (.330, .165); sec = (.130, .118); nprim = 10; nsec = 8; sweep = 58; taill = .230; tailn = 5; tailspan = 17; fork = .95; hz = 4.5; seconds = 3.; glide = (.66, .94); amp = (40, 14, 16); iris = '#1a100a'; walk_speed = 2.6; tiles = ('vuelo', 'vuelo'); belt = 0
    upper, under, headc, flightc, underc, tailc, tailu, covt, tailtip = '#17253f', '#e9d9c2', '#17253f', '#23252e', '#8f8a86', '#20242f', '#7d7a78', '#22365a', '#1b1e28'; legcol, beakcol, lidcol = '#3a302c', '#1b1a1c', '#121216'
    def mark(self, c, p, n, tags): H = self.hd; q = (p - H) / self.headk; hd = self.part(tags, p, 'cabeza', 'cuello'); c = mix(c, hexc('#8a3a20'), hd * smooth(-.004, -.012, q[..., 1]) * smooth(-.045, -.03, q[..., 2])); c = mix(c, hexc('#8a3a20'), hd * smooth(.016, .024, q[..., 2]) * smooth(.004, .010, q[..., 1])); return mix(c, hexc('#1b2a48'), smooth(.012, .002, np.abs(p[..., 2] - self.bodyr[2] * .62)) * smooth(.1, -.4, n[..., 1]) * .8)
