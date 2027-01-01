"""Ovejas y chivos: anatomía, pelaje y marcha de cuatro tiempos."""
from nucleo import *
WARM = {}
class Cuadrupedo(Animal):
    bounds = ((0, -.02, -.66), (.36, 1.32, 1.02)); voxel = .0042; faces = 7400; card_material = 'pelaje-largo'
    moving = ('Hips',); walk_speed = .95; cycle = .84; duty = .63
    D = dict(hip=(0, .60, -.27), spine=(0, .60, -.05), chest=(0, .59, .17), neck=(0, .66, .31), neck2=(0, .78, .41), head=(0, .90, .50), pitch=34, legx=.095, tail=(0, .66, -.42))
    iris = '#b98a3a'; mv = 1.; swish = (.05, 50, 26); tail_axis = 1       # balanceo del cuerpo; coleo: duración, ritmo, grados, eje
    def hl(self, x, a, u):
        """punto en coordenadas de la cabeza: a=hacia la nariz, u=arriba"""
        t = np.radians(self.D['pitch']); h = self.D['head']; return (x, h[1] - a * np.sin(t) + u * np.cos(t), h[2] + a * np.cos(t) + u * np.sin(t))
    def to_head(self, p):
        t = np.radians(self.D['pitch']); h = V(*self.D['head']); q = p - h; return np.abs(p[..., 0]), q[..., 2] * np.cos(t) - q[..., 1] * np.sin(t), q[..., 1] * np.cos(t) + q[..., 2] * np.sin(t)
    def __init__(self):
        D = self.D; x = D['legx']; fx = x * .92
        self.front = [(fx, .50, .215), (fx + .006, .385, .165), (fx, .235, .195), (fx, .088, .188), (fx, .022, .215)]
        self.back = [(x * .85, .555, -.27), (x + .006, .415, -.195), (x + .002, .268, -.335), (x, .088, -.315), (x, .022, -.288)]
        B = self.bones = {'Hips': (None, D['hip']), 'Spine': ('Hips', D['spine']), 'Chest': ('Spine', D['chest']), 'Neck1': ('Chest', D['neck']), 'Neck2': ('Neck1', D['neck2']), 'Head': ('Neck2', D['head']), 'Jaw': ('Head', self.hl(0, .01, -.03)), 'Beard': ('Jaw', self.hl(0, .125, -.040)), 'Tail1': ('Hips', D['tail']), 'Tail2': ('Tail1', self.tail2)}
        for s, m in (('.L', 1), ('.R', -1)):
            f = lambda q: (q[0] * m, q[1], q[2])
            B['Ear' + s] = ('Head', f(self.hl(*self.ear[0]))); B['EarTip' + s] = ('Ear' + s, f(self.hl(*self.ear[1])))
            for n, pts, pa in (('Front', self.front, 'Chest'), ('Back', self.back, 'Hips')):
                for i, j in enumerate(('Up', 'Low', 'Cannon', 'Foot')): B[n + j + s] = (pa if i == 0 else n + ('Up', 'Low', 'Cannon')[i - 1] + s, f(pts[i]))
        b = self.eye; self.eyes = [(self.hl(*b[0]), b[1], self.dirh(.90, .28, .22), 'bar')]
        self.prims = self.trunk() + self.headprims() + self.legs(); self.setup()
    def dirh(self, x, a, u): o = V(*self.D['head']); q = V(*self.hl(0, a, u)) - o; q[0] = x; return unit(q)
    def setup(self): pass
    def legs(self, t=1., fleece=None):
        F, K = self.front, self.back; up = fleece or 'pelo'; P = []; dn = (0, -1, -.1)
        P += [Ell((F[0][0] * .86, .53, .20), (.052 * t, .125, .085), 'FrontUp', up, .08, flow=dn), Cone(F[0], F[1], .056 * t, .047 * t, 'FrontUp', up, .04, dn), Cone(F[1], (F[2][0], F[2][1] + .03, F[2][2]), .044 * t, .0215 * t, 'FrontLow', up if fleece else 'pata', .025, dn), Ell((F[2][0], F[2][1], F[2][2] + .003), (.0225 * t, .030, .0235 * t), 'FrontLow', 'pata', .014, flow=dn),
              Cone(F[2], F[3], .0165 * t, .0150 * t, 'FrontCannon', 'pata', .014, dn), Ell(F[3], (.0200 * t, .0205, .0205 * t), 'FrontCannon', 'pata', .012, flow=dn), Cone(F[3], (F[4][0], .042, F[4][2] - .004), .0165 * t, .0175 * t, 'FrontFoot', 'pata', .012, dn)]
        P += [Ell((K[0][0] * .95, .50, -.245), (.062 * t, .145, .115), 'BackUp', up, .08, (10, 0, 0), dn), Cone(K[0], K[1], .068 * t, .046 * t, 'BackUp', up, .07, dn), Cone(K[1], (K[2][0], K[2][1] + .035, K[2][2] + .022), .044 * t, .019 * t, 'BackLow', up, .05, dn), Cone((K[2][0], K[2][1] + .085, K[2][2] - .010), (K[2][0], K[2][1] + .012, K[2][2] - .018), .0075, .0105, 'BackLow', 'pata', .016, dn), Ell(K[2], (.0195 * t, .030, .024 * t), 'BackLow', 'pata', .016, flow=dn),
              Cone(K[2], K[3], .0178 * t, .0150 * t, 'BackCannon', 'pata', .014, dn), Ell(K[3], (.0200 * t, .0205, .0205 * t), 'BackCannon', 'pata', .012, flow=dn), Cone(K[3], (K[4][0], .042, K[4][2] - .004), .0165 * t, .0175 * t, 'BackFoot', 'pata', .012, dn)]
        for q, n in ((F, 'Front'), (K, 'Back')):
            for s in (-1, 1):   # pezuña hendida y espolones
                cx = q[4][0] + s * .0125 * t; z = q[4][2]
                P += [Cone((cx, .036, z - .006), (cx + s * .002, .011, z + .012), .0115 * t, .0125 * t, n + 'Foot', 'hoof', .004, dn, (1, 1, 1.45)), Ell((q[3][0] + s * .012, .070, q[3][2] - .020), (.0055, .010, .0060), n + 'Foot', 'hoof', .005, flow=dn)]
            P.append(Ell((q[4][0], .008, q[4][2] + .040), (.0026, .034, .036), n + 'Foot', 'hoof', .004, cut=True))
        return P
    def eyeset(self, lid='cara'):
        c, r, o, _ = self.eyes[0]; c, o = V(*c), V(*o); up = V(*self.dirh(0, 0, 1)); fw = V(*self.dirh(0, 1, 0))
        return [Ell(c - o * r * .55, (r * 1.45, r * 1.35, r * 1.75), 'Head', lid, .012), Ell(c + o * r * .15 + up * r * .72, (r * .8, r * .42, r * 1.25), 'Head', 'parpado', .006, (self.D['pitch'], 0, 0)), Ell(c + o * r * .62 - up * r * .06, (r * .95, r * .60, r * .98), 'Head', lid, .0035, (self.D['pitch'] + 4, 0, 0), cut=True)]
    def muzzle_color(self, c, p, tags, skin, a0):
        x, a, u = self.to_head(p); head = self.tag(tags, 'cara', 'parpado', 'quijada', like=p)
        c = mix(c, skin, head * smooth(a0 - .03, a0 + .012, a) * .85)
        nos = np.exp(-(((x - .0125) / .0055) ** 2 + ((a - self.nose[0]) / .012) ** 2 + ((u - self.nose[1]) / .0065) ** 2) ** 2); mouth = np.exp(-((u - self.mouth(a)) / .0022) ** 2) * smooth(self.nose[0] - .075, self.nose[0] - .055, a) * head
        cleft = np.exp(-(x / .0016) ** 2) * smooth(self.nose[0] - .004, self.nose[0] + .004, a) * smooth(self.mouth(a), self.mouth(a) + .006, u) * head
        return mix(c, hexc('#1d1210'), np.clip(nos * head + mouth * .85 + cleft * .7, 0, 1))
    def eye_dark(self, c, p, r=1.55, color='#1a120e'):
        q = V(*self.eyes[0][0]); pp = p.copy(); pp[..., 0] = np.abs(pp[..., 0]); d = np.linalg.norm(pp - q, axis=-1) / self.eyes[0][1]; return mix(c, hexc(color), smooth(r, r * .72, d))
    # ---- movimiento
    def feet(self, pose, off, warm, swing=None):
        legs = {}; lean = sum(pose[b][0][0] for b in ('Hips', 'Spine', 'Chest', 'Neck1', 'Neck2', 'Head', 'Jaw') if b in pose); sway = sum(pose[b][0][0] for b in ('Neck1', 'Head') if b in pose); pose['Beard'] = ((-lean * .9 - 1.5 * sway * (abs(lean) < 20), 0, 0), (0, 0, 0))
        for n, pts in (('Front', self.front), ('Back', self.back)):
            for s, m in (('.L', 1), ('.R', -1)):
                k = n + s; tip = V(pts[4][0] * m, 0., pts[4][2]); dz, dy, fl = off.get(k, (0, 0, 0))
                want = (0, -55 * fl, 75 * fl, 8 * fl, 42 * fl) if n == 'Front' else (-10 * fl, 48 * fl, -52 * fl, 20 * fl, 40 * fl)
                want = want[:4]; legs[k] = ([n + j + s for j in ('Up', 'Low', 'Cannon', 'Foot')], tip, tip + V(0, dy, dz), list(want), (1.2, 1.6, 1.6, 2.2))
        return self.legs_ik(pose, legs, warm)
    def clips(self):
        v, T, du = self.walk_speed, self.cycle, self.duty; S = v * T * du; ph = {'Back.L': 0, 'Front.L': .25, 'Back.R': .5, 'Front.R': .75}; W1, W2 = {}, {}; sn = lambda a, p=0: np.sin(2 * np.pi * (a + p))
        def walk(f):
            off = {}
            for k, p in ph.items():
                u = (f + p) % 1
                if u < du: off[k] = (S * (.5 - u / du), 0, 0)
                else: w = (u - du) / (1 - du); e = w * w * (3 - 2 * w); off[k] = (S * (-.5 + e), self.lift * np.sin(np.pi * w) ** 1.2, np.sin(np.pi * min(w * 1.15, 1)) ** 1.1)
            pose = {'Hips': ((1.2 * sn(2 * f), 2.6 * sn(f, .1), 1.8 * sn(f)), (.006 * self.mv * sn(f, .2), (-.012 + .007 * sn(2 * f, .1)) * self.mv, 0)), 'Spine': ((-.8 * sn(2 * f), -2.4 * sn(f, .1), -1.4 * sn(f)), (0, 0, 0)), 'Chest': ((1.0 * sn(2 * f, .3), -2.0 * sn(f, .1), -1.6 * sn(f, .2)), (0, 0, 0)),
                    'Neck1': ((4 + 3.2 * sn(2 * f, .15), 1.2 * sn(f, .1), 0), (0, 0, 0)), 'Neck2': ((2 + 2.4 * sn(2 * f, .05), .8 * sn(f, .1), 0), (0, 0, 0)), 'Head': ((-4 - 4.0 * sn(2 * f, .1), 0, 1.2 * sn(f)), (0, 0, 0)), 'Tail1': ((4 * sn(2 * f), 12 * sn(f), 0) if self.tail_axis == 1 else (2 * sn(2 * f) - 3, 0, 5 * sn(f)), (0, 0, 0)), 'Tail2': ((4 * sn(2 * f, -.1), 16 * sn(f, -.12), 0) if self.tail_axis == 1 else (3 * sn(2 * f, -.15), 0, 7 * sn(f, -.15)), (0, 0, 0))}
            for s, m in (('.L', 1), ('.R', -1)): pose['Ear' + s] = ((3 * sn(2 * f, -.1), m * 4 * sn(2 * f, .2), m * (-3 + 6 * sn(2 * f, -.18))), (0, 0, 0)); pose['EarTip' + s] = ((0, 0, m * 8 * sn(2 * f, -.3)), (0, 0, 0))
            return self.feet(pose, off, W1)
        def bump(f, a, b, e=.03): return float(smooth(a - e, a + e, np.array(f)) * (1 - smooth(b - e, b + e, np.array(f))))
        gz = self.graze
        def idle(f):
            g = bump(f, .52, .90, .055); look = bump(f, .08, .24, .03) - .8 * bump(f, .30, .43, .03); chew = sn(f * 14) * bump(f, .56, .86, .02) + .6 * sn(f * 9) * bump(f, .05, .45, .03); br = sn(f * 4)
            pose = {'Hips': ((0, 0, .8 * sn(f)), (.004 * sn(f), -.006 - .010 * g, 0)), 'Spine': ((.35 * br + 3.0 * g, 0, 0), (0, 0, 0)), 'Chest': ((-.35 * br + gz[0] * g, 2 * look, 0), (0, 0, 0)), 'Neck1': ((gz[1] * g - 1 * br * .4, 9 * look, 0), (0, 0, 0)), 'Neck2': ((gz[2] * g, 11 * look, 0), (0, 0, 0)), 'Head': ((gz[3] * g + 2.5 * sn(f * 9) * g + 1.2 * br, 12 * look + 5 * sn(f * 5) * g, 4 * look), (0, 0, 0)), 'Jaw': ((3.2 + 3.2 * chew if abs(chew) > .01 else 0, 2.2 * sn(f * 14, .25) * g, 0), (0, 0, 0))}
            dt, hz, am = self.swish; tw, t2 = (sum(bump(f, c, c + dt, dt * .16) * np.sin((f - c) * 2 * np.pi * hz - lag) for c in (.15, .47, .75)) for lag in (0, .9 * (self.tail_axis == 2)))
            for b, v in (('Tail1', am * tw), ('Tail2', am * 1.15 * t2)): e = [0, 0, 0]; e[self.tail_axis] = v; pose[b] = (tuple(e), (0, 0, 0))
            for s, m, c in (('.L', 1, (.10, .40, .70)), ('.R', -1, (.13, .55, .82))):
                fl = sum(bump(f, q, q + .022, .008) * np.sin((f - q) * 2 * np.pi * 42) for q in c); pose['Ear' + s] = ((8 * look, m * (14 * look * m + 22 * fl), m * 12 * fl), (0, 0, 0)); pose['EarTip' + s] = ((0, m * 10 * fl, m * 16 * fl), (0, 0, 0))
            return self.feet(pose, {}, W2)
        return [self.clip('Idle', 10, 120, idle), self.clip('Walk', T, 24, walk)]

class Oveja(Cuadrupedo):
    name = 'oveja'; lift = .06; faces = 11000; graze = (19, 58, 36, -48); blend = .013; ao = .06
    wool, facec, legc, skin, nosec, hoofc = '#e9e0cd', '#e8dccb', '#ded0bb', '#d9a796', '#c98f84', '#4a4038'
    ear = ((.050, -.022, .030), (.100, -.030, .018)); eye = ((.0475, .040, .016), .0125); tail2 = (0, .58, -.465); nose = (.172, .006); iris = '#b6883c'; wool_len = 1.
    D = dict(Cuadrupedo.D, head=(0, .865, .50), neck2=(0, .76, .40), pitch=40)
    def mouth(self, a): return -.022 + (a - .12) * .10
    def trunk(self):
        w = self.wool_len; d = (0, -.55, -.85)
        return [Ell((0, .575, -.265), (.170 * w, .185 * w, .185), 'Hips', 'lana', .06, flow=d), Ell((0, .545, -.05), (.196 * w, .200 * w, .24), 'Spine', 'lana', .09, flow=d), Ell((0, .565, .155), (.168 * w, .200 * w, .175), 'Chest', 'lana', .08, flow=d), Cone((0, .62, .26), (0, .735, .375), .135 * w, .105 * w, 'Neck1', 'lana', .07, (0, -.9, -.4)), Cone((0, .735, .375), (0, .845, .452), .102 * w, .076 * w, 'Neck2', 'lana', .05, (0, -.9, -.4)),
                Cone((0, .665, -.43), (0, .59, -.475), .038, .034, 'Tail1', 'lana', .03, (0, -1, 0)), Cone((0, .59, -.475), (0, .475, -.475), .034, .022, 'Tail2', 'lana', .02, (0, -1, 0))]
    def headprims(self):
        h = self.hl; f = self.dirh(0, -1, .1); P = [Ell(h(0, .005, .012), (.050, .050, .066), 'Head', 'cara', .03, (self.D['pitch'], 0, 0), f), Cone(h(0, .035, .006), h(0, .145, -.002), .046, .0295, 'Head', 'cara', .03, f, (.86, 1, 1)), Ell(h(0, .158, .000), (.0262, .0205, .022), 'Head', 'cara', .018, (self.D['pitch'], 0, 0), f), Ell(h(.022, .035, -.022), (.026, .036, .046), 'Head', 'cara', .025, (self.D['pitch'], 0, 0), f),
             Cone(h(0, .03, -.032), h(0, .140, -.027), .032, .0155, 'Jaw', 'quijada', .012, f), Ell(h(0, -.034, .034), (.050, .034, .040), 'Head', 'lana', .025, (self.D['pitch'], 0, 0), (0, .2, 1))]
        e0, e1 = V(*self.hl(*self.ear[0])), V(*self.hl(*self.ear[1])); m = (e0 + e1) / 2; tip = e1 + (e1 - e0) * .55
        P += chain([e0, e0 + (e1 - e0) * .45, e1, tip], [.016, .0225, .0205, .007], ['Ear', 'Ear', 'EarTip'], 'oreja', .010, squash=(1, 1, .42)) + [Cone(e0 + (e1 - e0) * .3 + V(0, -.004, .012), e1 + V(.004, -.003, .010), .0115, .0095, 'Ear', 'oreja', .006, squash=(1, 1, .6), cut=True)]
        return P + self.eyeset()
    def legs(self): return super().legs(1.05)
    def setup(self):
        for q in self.prims:
            if q.tag == 'pelo': q.tag = 'lana'
        lo, hi = V(0, -.02, -.7), V(.4, 1.1, .8); self.lumps = Cells(lo, hi, .036 * self.curl, 1); self.curls = Cells(lo, hi, .0125, 2); self.fine = Cells(lo, hi, .0065, 3)
    curl = 1.
    def displace(self, p, tags):
        w = self.tag(tags, 'lana', like=p); q = p.copy(); q[..., 0] = np.abs(q[..., 0]); q = q + .007 * np.stack([noise(q, 45, s) for s in (1, 2, 3)], -1); a, b, _ = self.lumps(q); c, d, _ = self.curls(q)
        edge = smooth(.0, .75, w); return edge * ((.5 - a * a * .9) * .0165 + (.45 - c * c) * .0042 + .010 * fbm(q, 12, 2, 9))
    def relief(self, p, n, fl, tags):
        w = self.tag(tags, 'lana', like=p); q = np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1); u = q + .0035 * np.stack([noise(q, 130, s) for s in (4, 5, 6)], -1); a, b, _ = self.fine(u); spiral = np.sin(a * 11 + 9 * noise(q, 60, 8)); h = smooth(.2, .8, w); hoof = self.tag(tags, 'hoof', like=p)
        return h * (.0016 * (b - a) + .0007 * spiral + .0004 * noise(q, 900, 4)) + (1 - h) * (1 - hoof) * .00055 * strands(q, fl * V(1, 1, 1), .0019, .018) + hoof * .0005 * np.sin(q[..., 1] * 900)
    def color(self, p, n, tags, fl, h):
        q = np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1); w = smooth(.3, .7, self.tag(tags, 'lana', like=p)); a, b, i = self.lumps(q); base = hexc(self.wool) * (1 + .05 * fbm(q, 9, 3))[..., None]; crev = smooth(.45, .95, a); base = mix(base, hexc(self.wool) * V(.80, .70, .55), crev * .55 + .25 * smooth(.48, .36, q[..., 1]))
        ca, cb, _ = self.fine(q); base = base * (1.04 - .20 * smooth(.3, .9, ca))[..., None]; s = strands(q, fl, .0024, .02) * .07; c = mix(hexc(self.facec) * (1 + s)[..., None], hexc(self.legc) * (1 + s)[..., None], self.tag(tags, 'pata', like=p)); x, al, u = self.to_head(p)
        er = self.tag(tags, 'oreja', like=p); inner = er * smooth(.2, .8, n[..., 2]); c = mix(c, hexc(self.skin), inner * .7); c = mix(c, hexc(self.legc) * V(.72, .62, .52), self.tag(tags, 'pata', like=p) * smooth(.14, .03, q[..., 1]) * .5)
        c = self.muzzle_color(c, p, tags, hexc(self.nosec), .150); c = self.eye_dark(c, p); c = mix(c, hexc(self.hoofc) * (1 + .10 * np.sin(q[..., 1] * 700))[..., None], smooth(.35, .65, self.tag(tags, 'hoof', like=p))); return mix(c, base, w)
class OvejaCaraNegra(Oveja): name = 'oveja-cara-negra'; facec, legc, skin, nosec, hoofc = '#2b2522', '#2d2724', '#4a3833', '#1f1a19', '#1d1917'; wool = '#e6ddca'
class Cordero(Oveja):
    """Cría: patas largas, cabeza grande, lana corta."""
    name = 'cordero'; wool = '#f3ece0'; facec = '#f2e8dc'; legc = '#eee3d4'; nosec = '#dda096'; wool_len = .80; curl = .62; walk_speed = .82; cycle = .72; faces = 9000; graze = (20, 52, 34, -44)
    D = dict(Oveja.D, neck=(0, .64, .25), neck2=(0, .725, .325), head=(0, .815, .405), pitch=36)
    def trunk(self):
        P = super().trunk(); D = self.D; P[3:5] = [Cone((0, .61, .20), (0, .715, .315), .098, .080, 'Neck1', 'lana', .06, (0, -.9, -.4)), Cone((0, .715, .315), (0, .790, .370), .078, .066, 'Neck2', 'lana', .04, (0, -.9, -.4))]
        for q in P[:3]: q.r = q.r * V(.92, .92, .96)
        return P
    def headprims(self):
        P = super().headprims(); o = V(*self.D['head']); g = 1.16
        for q in P:
            if isinstance(q, Ell): q.c = o + (q.c - o) * g; q.r = q.r * g
            else: q.a = o + (q.a - o) * g; q.ba = q.ba * g; q.r1 *= g; q.r2 *= g
        c, r, d, k = self.eyes[0]; self.eyes = [(tuple(o + (V(*c) - o) * g), r * g * 1.05, d, k)]; return P
    def to_head(self, p): x, a, u = super().to_head(p); return x / 1.16, a / 1.16, u / 1.16

class Chivo(Cuadrupedo):
    name = 'chivoBarba'; lift = .065; graze = (21, 60, 40, -56); blend = .011; ao = .07; walk_speed = 1.0; cycle = .84
    ear = ((.046, -.018, .030), (.108, -.020, .020)); eye = ((.0425, .042, .020), .0125); tail2 = (0, .745, -.475); nose = (.186, .008); iris = '#c89a3c'; lop = False; horns = 1.; beard = 1.; udder = 0; shag = 1.; girth = 1.
    D = dict(Cuadrupedo.D, hip=(0, .63, -.27), tail=(0, .685, -.405), neck=(0, .69, .28), neck2=(0, .815, .375), head=(0, .945, .45), pitch=42)
    def mouth(self, a): return -.020 + (a - .12) * .06
    def trunk(self):
        d = (0, -.55, -.85); g = self.girth
        P = [Ell((0, .595, -.265), (.118 * g, .145 * g, .175), 'Hips', 'pelo', .06, (-6, 0, 0), d), Ell((0, .555, -.05), (.142 * g, .175 * g, .225), 'Spine', 'pelo', .09, flow=d), Ell((0, .575, .155), (.118 * g, .180 * g, .170), 'Chest', 'pelo', .08, flow=d), Cone((0, .700, .10), (0, .705, -.26), .040, .044, 'Spine', 'pelo', .07, (0, -.1, -1)), Ell((0, .52, .265), (.066, .100, .060), 'Chest', 'pelo', .09, flow=(0, -1, 0)),
             Cone((0, .635, .235), (0, .785, .345), .092, .068, 'Neck1', 'pelo', .07, (0, -.9, -.5), (.82, 1, 1)), Cone((0, .785, .345), (0, .920, .425), .066, .050, 'Neck2', 'pelo', .05, (0, -.9, -.5), (.85, 1, 1)), Cone((0, .675, -.41), (0, .745, -.465), .026, .020, 'Tail1', 'pelo', .025, (0, .6, -1)), Cone((0, .745, -.465), (0, .795, -.530), .020, .009, 'Tail2', 'pelo', .012, (0, .5, -1))]
        if self.udder: P += [Ell((.030, .385, -.215), (.052, .070, .070), 'Hips', 'ubre', .03, flow=(0, -1, 0)), Cone((.040, .335, -.205), (.046, .285, -.195), .013, .008, 'Hips', 'ubre', .012, (0, -1, 0))]
        return P
    def headprims(self):
        h = self.hl; f = self.dirh(0, -1, .1); rt = (self.D['pitch'], 0, 0)
        P = [Ell(h(0, .004, .014), (.045, .046, .062), 'Head', 'cara', .03, rt, f), Cone(h(0, .035, .010), h(0, .158, .000), .0425, .0265, 'Head', 'cara', .03, f, (.82, 1, 1)), Ell(h(0, .172, .001), (.0235, .0190, .0215), 'Head', 'cara', .016, rt, f), Ell(h(.020, .034, -.018), (.022, .034, .046), 'Head', 'cara', .022, rt, f), Cone(h(0, .03, -.028), h(0, .152, -.024), .028, .0135, 'Jaw', 'quijada', .012, f), Ell(h(0, .075, .030), (.014, .012, .045), 'Head', 'cara', .02, rt, f)]
        e0, e1 = V(*h(*self.ear[0])), V(*h(*self.ear[1])); tip = e1 + (e1 - e0) * .62 + (V(0, -.03, 0) if self.lop else V(0, .004, 0)); sq = (.45, 1, 1) if self.lop else (1, 1, .42)
        P += chain([e0, e0 + (e1 - e0) * .45, e1, tip], [.013, .0225, .0215, .007], ['Ear', 'Ear', 'EarTip'], 'oreja', .010, squash=sq) + [Cone(e0 + (e1 - e0) * .3 + (V(.010, 0, .002) if self.lop else V(0, -.003, .011)), e1 + (V(.009, 0, .002) if self.lop else V(.006, -.002, .010)), .0125, .0115, 'Ear', 'oreja', .006, squash=(.6, 1, 1) if self.lop else (1, 1, .6), cut=True)]
        if self.horns:
            g = self.horns; c = curve([h(.019, -.005, .045), h(.026, -.012, .045 + .060 * g), h(.040, -.050 * g, .045 + .125 * g), h(.062, -.125 * g, .045 + .165 * g), h(.082, -.205 * g, .045 + .150 * g)], 11); r = np.linspace(.0175, .0040, 11) * (.55 + .45 * g); P += chain(c, r, 'Head', 'horn', .004, squash=(.78, 1, 1)); self.hornc = c
        return P + self.eyeset()
    def legs(self): return super().legs(.92)
    main, belly, dark, facec, legc, hoofc, hornc_ = '#8d6747', '#bfa07c', '#2a1d16', '#74503a', '#2e211a', '#2b2420', '#7a6d5a'; stripe = 1.; patches = None
    def relief(self, p, n, fl, tags):
        q = np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1); pl = self.tag(tags, 'pelo', like=p); hoof = self.tag(tags, 'hoof', like=p); horn = smooth(.4, .6, self.tag(tags, 'horn', like=p)); wav = fl + .22 * np.stack([noise(q, 26, s) for s in (1, 2, 3)], -1)
        r = strands(q, wav, .0042, .045, 11) * .0011 + strands(q, wav, .0019, .024, 9, 5) * .0005; ring = 0
        if self.horns: d, i = cKDTree(self.hornd).query(q.reshape(-1, 3)); ring = (np.sin(i.reshape(q.shape[:-1]) * .42) * .0009 + .0005 * noise(q * V(1, 1, 1), 260, 2))
        return (1 - hoof) * (1 - horn) * r * (.45 + .55 * pl) + horn * ring + hoof * .0005 * np.sin(q[..., 1] * 900)
    def setup(self):
        if self.horns: self.hornd = curve(self.hornc, 400)
    def mark(self, c, q, tags, n): return c
    def color(self, p, n, tags, fl, h):
        q = np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1); T = lambda *a: self.tag(tags, *a, like=p); x, a, u = self.to_head(p); jit = .5 * fbm(q, 14, 2, 3) + .5 * fbm(q, 40, 2, 5)
        c = np.broadcast_to(hexc(self.main), q.shape) * (1 + .10 * jit)[..., None]; c = mix(c, hexc(self.belly), smooth(.52, .41, q[..., 1] + .03 * jit) * T('pelo') * .9); c = mix(c, hexc(self.dark), self.stripe * smooth(.030, .012, q[..., 0] + .010 * jit) * smooth(.3, .8, n[..., 1]) * T('pelo')); c = mix(c, hexc(self.facec) * (1 + .1 * jit)[..., None], T('cara', 'quijada', 'parpado', 'oreja')); c = mix(c, hexc(self.legc) * (1 + .1 * jit)[..., None], T('pata') * smooth(.40, .24, q[..., 1]))
        c = self.mark(c, q, tags, n); inner = T('oreja') * smooth(.25, .8, n[..., 0] if self.lop else n[..., 2]); c = mix(c, hexc('#b98774'), inner * .6); c = mix(c, hexc('#d9a594'), smooth(.3, .7, T('ubre')) * .85)
        st = strands(q, fl, .0032, .035, 9) * .13 + strands(q, fl, .0016, .02, 7, 5) * .07; c = c * (1 + st)[..., None]; c = self.muzzle_color(c, p, tags, hexc(self.nosec), .172); c = self.eye_dark(c, p); c = mix(c, hexc(self.hoofc) * (1 + .10 * np.sin(q[..., 1] * 700))[..., None], smooth(.35, .65, T('hoof')))
        hn = hexc(self.hornc_) * (1 + .16 * fbm(q, 90, 2))[..., None]; return mix(c, hn, smooth(.35, .6, T('horn')))
    nosec = '#3a2a25'
    def cards(self):
        g = self.shag; T = lambda p, t, *a: self.tag(t, *a, like=p); z = lambda p: p[:, 2]; y = lambda p: p[:, 1]
        self.coat(760, lambda p, t: smooth(.7, .97, T(p, t, 'pelo')) * smooth(.36, .42, y(p)) * smooth(.60, .50, y(p)), ['pelo', 'pelo2'], lambda p, t: (.040 + .030 * smooth(.60, .42, y(p)) + .02 * smooth(.25, .4, z(p))) * g, .030, lift=.05, droop=.10, turn=.25, jitter=.04)
        self.coat(int(260 * g), lambda p, t: smooth(.030, .012, np.abs(p[:, 0])) * smooth(.64, .70, y(p)) * T(p, t, 'pelo'), ['largo', 'pelo2'], .050 * g, .034, lift=.22, droop=.05, seed=5)                  # cruz y lomo
        self.coat(int(170 * g), lambda p, t: smooth(.47, .42, y(p)) * (np.abs(p[:, 0]) < .12) * (z(p) > -.16) * T(p, t, 'pelo'), ['largo'], .085 * g, .034, lift=.1, droop=.9, seed=6)        # vientre
        self.coat(60, lambda p, t: smooth(-.47, -.50, z(p)), ['largo', 'pelo'], .065, .022, lift=.25, droop=.05, seed=7)
        if self.beard:
            rng = np.random.default_rng(4); w = self.rigid(Beard=1.); f = V(*self.dirh(0, 1, 0))
            for i in range(54):
                a = rng.uniform(.095, .150); x = rng.normal() * .009; b = V(*self.hl(x, a, -.038)); l = .135 * self.beard * rng.uniform(.6, 1.05) * (1 - 5 * abs(a - .125)); u = np.linspace(0, 1, 5)[:, None]; an = rng.uniform(0, np.pi); s = V(np.cos(an), 0, np.sin(an)); nn = unit(V(x * 60, 0, .6 + (a - .12) * 20)); self.ribbon(b + V(0, -1, 0) * l * u + V(x * .9, 0, -.022 * self.beard) * u * u + V(0, .004, 0), s, nn, .024 * (1 - u[:, 0] * .45), 'largo', hexc(self.beardc) * rng.uniform(.8, 1.25), w, flip=rng.random() < .5)
    beardc = '#33241b'
class Chiva(Chivo):
    """Tipo Boer: cuerpo blanco, cabeza rojiza, orejas caídas."""
    name = 'chiva'; main, belly, dark, facec, legc, nosec, hornc_ = '#ece3d3', '#e6dac6', '#ece3d3', '#7b3a1d', '#e7dccb', '#b98678', '#8a7a62'; stripe = 0; lop = True; horns = .62; beard = .42; beardc = '#e8dcc8'; udder = 1; shag = .72; girth = 1.06; ear = ((.044, -.014, .022), (.064, .016, -.045)); iris = '#b88a3a'
    def mark(self, c, q, tags, n):
        x, a, u = self.to_head(q); red = hexc('#7b3a1d') * (1 + .12 * fbm(q, 20, 2))[..., None]; nk = self.tag(tags, 'pelo', like=q) * smooth(.79, .84, q[..., 1] + .035 * fbm(q, 16, 2, 4)) * smooth(.24, .30, q[..., 2]); c = mix(c, red, nk); blaze = self.tag(tags, 'cara', 'parpado', like=q) * smooth(.016, .009, x + .003 * noise(q, 60)) * smooth(0, .02, u); return mix(c, hexc('#f0e6d8'), blaze)
class ChivoEnano(Chivo):
    """Pigmeo: compacto, agutí gris con marcas oscuras."""
    name = 'chivo-enano'; main, belly, dark, facec, legc, beardc = '#77706a', '#4b4541', '#1c1917', '#6b645f', '#1e1a18', '#2b2624'; horns = .55; beard = .62; girth = 1.16; shag = .9; walk_speed = .88; cycle = .74
    def mark(self, c, q, tags, n):
        x, a, u = self.to_head(q); g = noise(q, 330, 3) * .5 + noise(q, 170, 7) * .5; c = mix(c, hexc('#cfc8be'), np.clip(g, 0, 1) * .55 * self.tag(tags, 'pelo', like=q)); f = self.tag(tags, 'cara', 'quijada', like=q); c = mix(c, hexc('#d8d0c4'), f * smooth(.12, .15, a) * .7); return mix(c, hexc('#1c1917'), f * smooth(.018, .010, x) * smooth(.01, .03, u) * smooth(.14, .11, a))
