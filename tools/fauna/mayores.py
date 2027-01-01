"""Caballo, yegua, burros y vaca: pelo corto, musculatura, cascos, crin y cola. Medidas reales en metros."""
from cuadrupedos import *
class Mayor(Cuadrupedo):
    voxel = .0075; faces = 10400; tex = 1536; blend = .024; ao = .15; eyeclear = 1.4; card_material = 'crin'; mv = 2.3; swish = (.17, 13, 17); tail_axis = 2; lift = .11; walk_speed = 1.35; cycle = 1.12; duty = .63; bounds = ((0, -.02, -1.15), (.44, 2.35, 1.75))
    zs = 1.; gx = gy = 1.; lt = 1.; hs = 1.; cloven = False; dn = (0, -1, -.08); pupil = 'bar'; eyeout = (.93, .24, .14); hoofw = 1.
    def z(self, q): return (q[0], q[1], q[2] * self.zs)
    def __init__(self):
        self.front = [self.z(q) for q in self.F]; self.back = [self.z(q) for q in self.K]; D = self.D
        B = self.bones = {'Hips': (None, D['hip']), 'Spine': ('Hips', D['spine']), 'Chest': ('Spine', D['chest']), 'Neck1': ('Chest', D['neck']), 'Neck2': ('Neck1', D['neck2']), 'Head': ('Neck2', D['head']), 'Jaw': ('Head', self.hl(0, .07, -.07)), 'Beard': ('Jaw', self.hl(0, .40, -.12)), 'Tail1': ('Hips', D['tail']), 'Tail2': ('Tail1', self.tail2)}
        for s, m in (('.L', 1), ('.R', -1)):
            f = lambda q: (q[0] * m, q[1], q[2]); e = self.earpts(); B['Ear' + s] = ('Head', f(e[0])); B['EarTip' + s] = ('Ear' + s, f(e[1]))
            for n, pts, pa in (('Front', self.front, 'Chest'), ('Back', self.back, 'Hips')):
                for i, j in enumerate(('Up', 'Low', 'Cannon', 'Foot')): B[n + j + s] = (pa if i == 0 else n + ('Up', 'Low', 'Cannon')[i - 1] + s, f(pts[i]))
        o = V(*self.eyeout); d0 = V(*self.hl(0, o[1], o[2])) - V(*self.D['head']); d0[0] = o[0]; self.eyes = [(self.hl(*self.eye[0]), self.eye[1] * self.hs, unit(d0), self.pupil)]; self.prims = self.trunk() + self.headprims() + self.legs() + [Suelo()]; self.setup()
    def hl(self, x, a, u): g = self.hs; return super().hl(x * g, a * g, u * g)
    def to_head(self, p): x, a, u = super().to_head(p); g = self.hs; return x / g, a / g, u / g
    def E(self, c, r, bone, tag='pelo', k=.08, rot=(0, 0, 0), flow=(0, -.35, -1)): return Ell(self.z(c), (r[0] * self.gx, r[1] * self.gy, r[2] * self.zs), bone, tag, k, rot, flow)
    def H(self, c, r, tag='cara', k=.03, bone='Head', rot=0, cut=False): g = self.hs; return Ell(self.hl(*c), (r[0] * g, r[1] * g, r[2] * g), bone, tag, k * g, (self.D['pitch'] + rot, 0, 0), self.dirh(0, -1, .1), cut)
    def HC(self, a, b, r1, r2, tag='cara', k=.03, bone='Head', sq=(1, 1, 1)): g = self.hs; return Cone(self.hl(*a), self.hl(*b), r1 * g, r2 * g, bone, tag, k * g, self.dirh(0, -1, .1), sq)
    def legs(self):
        F, K, t, dn, P = [V(*q) for q in self.front], [V(*q) for q in self.back], self.lt, self.dn, []; y = lambda q, dy=0, dz=0, dx=0: V(q[0] + dx, q[1] + dy, q[2] + dz); r = self.R
        P += [Ell(y(F[0], .07, -.06, -.028), (.095 * r['s'], .225, .150), 'FrontUp', 'pelo', .07, (-14, 0, 0), dn), Cone(F[0], F[1], .105 * r['s'], .088 * r['s'], 'FrontUp', 'pelo', .07, dn), Ell(y(F[1], .03, -.035), (.050, .085, .062), 'FrontUp', 'pelo', .05, flow=dn),
              Cone(y(F[1], -.02, .012), y(F[2], .05), .080 * r['f'], .040 * t, 'FrontLow', 'pata', .05, dn), Ell(y(F[1], -.10, .035), (.052 * r['f'], .105, .055 * r['f']), 'FrontLow', 'pata', .04, flow=dn), Ell(y(F[2], 0, .006), (.043 * t, .056, .046 * t), 'FrontLow', 'pata', .03, flow=dn)]
        P += [Ell(y(K[0], -.10, .045, .0), (.112 * r['s'], .250, .215 * self.zs), 'BackUp', 'pelo', .09, (14, 0, 0), dn), Cone(K[0], K[1], .150 * r['s'], .080 * r['s'], 'BackUp', 'pelo', .12, dn), Ell(y(K[0], -.15, -.095, -.008), (.080 * r['s'], .205, .090), 'BackUp', 'pelo', .12, (-14, 0, 0), dn), Ell(K[1], (.058, .075, .064), 'BackUp', 'pelo', .09, flow=dn),
              Cone(y(K[1], -.02, -.01), y(K[2], .06, .030), .102 * r['f'], .043 * t, 'BackLow', 'pelo', .10, dn), Ell(y(K[1] * .62 + K[2] * .38, 0, -.012), (.055 * r['f'], .120, .070 * r['f']), 'BackLow', 'pelo', .04, (24, 0, 0), dn), Cone(K[2] * .42 + K[1] * .58 + V(0, 0, -.050), y(K[2], .045, -.040), .022, .024, 'BackLow', 'pata', .022, dn), Ell(y(K[2], 0, .002), (.039 * t, .066, .052 * t), 'BackLow', 'pata', .03, (-12, 0, 0), dn)]
        for q, n in ((F, 'Front'), (K, 'Back')):
            a, b, h = q[2], q[3], q[4]; c = n + 'Cannon'; f = n + 'Foot'; w = self.hoofw
            P += [Cone(a, b, .0320 * t, .0285 * t, c, 'pata', .025, dn, (.88, 1, 1)), Cone(y(a, -.05, -.030), y(b, .03, -.026), .0165 * t, .0165 * t, c, 'pata', .014, dn), Ell(y(b, 0, -.005), (.038 * t, .042, .043 * t), c, 'pata', .022, flow=dn)]
            top = V(h[0], .098, h[2] - .030); P.append(Cone(y(b, -.01), top, .0320 * t, .0370 * t, f, 'pata', .022, dn))
            if self.cloven:
                for s in (-1, 1): P += [Cone(V(h[0] + s * .029, .078, h[2] - .018), V(h[0] + s * .034, .018, h[2] + .012), .030 * w, .037 * w, f, 'hoof', .008, dn, (.86, 1, 1.45)), Ell(y(b, -.045, -.045, s * .022), (.013, .019, .014), f, 'hoof', .008, flow=dn)]
                P.append(Ell((h[0], .02, h[2] + .075), (.0065, .085, .085), f, 'hoof', .006, cut=True))
            else: P += [Cone(V(h[0], .076, h[2] - .020), V(h[0], .010, h[2] + .010), .0500 * w, .0660 * w, f, 'hoof', .007, dn, (.94, 1, 1.10)), Ell(V(h[0], .078, h[2] - .020), (.0470 * w, .0120, .0520 * w), f, 'pata', .010, (10, 0, 0), dn)]
        return P
    def ears(self, r, bone=('Ear', 'Ear', 'EarTip'), sq=(1, 1, .46), face=(0, .1, 1)):
        g = self.hs; e0, e1, e2 = [V(*q) for q in self.earpts()]; d = e1 - e0; f = unit(V(*face)); w = r * g; pts = [e0, e0 + d * .5, e1, e2]
        return chain(pts, [.62 * w, w, .84 * w, .16 * w], list(bone), 'oreja', .014, squash=sq) + [Cone(e0 + d * .28 + f * w * .52, e1 + (e2 - e1) * .15 + f * w * .46, .50 * w, .42 * w, 'Ear', 'oreja', .007, squash=tuple(1 if q == 1 else .75 for q in sq), cut=True)]
    def eyeset(self, lid='cara'):
        c, r, o, _ = self.eyes[0]; c, o = V(*c), V(*o); up = V(*self.dirh(0, 0, 1)); t = self.D['pitch']
        return [Ell(c - o * r * .75, (r * 1.5, r * 1.5, r * 1.9), 'Head', lid, .022), Ell(c + o * r * .10 + up * r * .86, (r * .9, r * .40, r * 1.45), 'Head', 'parpado', .010, (t - 6, 0, 0)), Ell(c + o * r * .08 - up * r * .84, (r * .7, r * .26, r * 1.2), 'Head', 'parpado', .010, (t + 4, 0, 0)), Ell(c + o * r * .70, (r * 1.0, r * .66, r * 1.06), 'Head', lid, .005, (t, 0, 0), cut=True)]
    fuzz = .5; tone = 1.; waves = .10
    def relief(self, p, n, fl, tags):
        q = np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1); hf = smooth(.35, .65, self.tag(tags, 'hoof', like=p)); hn = smooth(.4, .6, self.tag(tags, 'horn', like=p)); wav = fl + self.waves * np.stack([noise(q, 14, s) for s in (1, 2, 3)], -1); x, a, u = self.to_head(p); nose = self.tag(tags, 'cara', 'quijada', like=p) * smooth(self.nosea - .05, self.nosea + .02, a)
        h = (strands(q, wav, .0050, .040) * .00055 + strands(q, wav, .0030, .022, 0, 5) * .00040) * self.fuzz * (1 - .8 * nose); vein = .0016 * np.exp(-(noise(q, 11, 4) / .05) ** 2) * self.tag(tags, 'cara', 'pata', like=p) * self.veins
        return (1 - hf) * (1 - hn) * (h + vein + nose * .0006 * noise(q, 260, 6)) + hf * (.0006 * np.sin(q[..., 1] * 520 + 2 * noise(q, 20)) + .0003 * noise(q * V(1, .15, 1), 260, 3)) + hn * self.hornrelief(q)
    veins = .5
    def hornrelief(self, q): return 0
    def mouthline(self, a, u): return np.exp(-((u - self.mouth(a)) / .0038) ** 2) * smooth(self.nosea - .09, self.nosea - .055, a)
    def coatcolor(self, q, p, n, tags, T, jit, head): return np.broadcast_to(hexc(self.main), q.shape) * (1 + .08 * jit)[..., None]
    main, skin, inner, hoofc, lid = '#6b3a1f', '#2a1d18', '#8b6a58', '#3a322b', '#17100c'
    def color(self, p, n, tags, fl, h):
        q = np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1); T = lambda *a: self.tag(tags, *a, like=p); head = self.to_head(p); x, a, u = head; jit = .6 * fbm(q, 6, 3, 3) + .4 * fbm(q, 26, 2, 5); c = self.coatcolor(q, p, n, tags, T, jit, head)
        c = c * (1 + self.tone * (strands(q, fl, .0050, .045) * .055 + strands(q, fl, .0030, .022, 0, 5) * .035))[..., None]; hd = T('cara', 'quijada', 'parpado'); c = mix(c, hexc(self.skin) * (1 + .10 * noise(q, 180))[..., None], hd * smooth(self.nosea - .07, self.nosea + .03, a + .012 * jit) * self.skink)
        c = mix(c, hexc(self.inner), T('oreja') * smooth(.35, .85, (n * unit(V(*self.earface))).sum(-1)) * self.innerk); nz = np.linalg.norm((np.stack([x, a, u], -1) - V(*self.nostril)) / V(.016, .019, .017), axis=-1); c = mix(c, hexc('#0d0808'), np.clip(smooth(1.25, .7, nz) + .8 * self.mouthline(a, u), 0, 1) * hd)
        c = self.eye_dark(c, p, 1.75, self.lid); hf = smooth(.35, .65, T('hoof')); c = mix(c, hexc(self.hoofc) * (1 + .12 * np.sin(q[..., 1] * 420 + 2 * noise(q, 20)) + .10 * noise(q * V(1, .12, 1), 160, 2))[..., None], hf); return self.hornpaint(c, q, T)
    skink = .9; innerk = .6; earface = (0, .1, 1)
    def hornpaint(self, c, q, T): return c
    # ---- pelo largo
    def outside(self, P, off):
        """saca del cuerpo los puntos que queden dentro"""
        P = P.copy()
        for _ in range(3): d = self.base(P)[0]; P += self.grad(P, self.voxel * 2, lambda q: self.base(q)[0]) * np.maximum(off - d, 0)[:, None]
        return P
    def mane(self, count, length, width, col, side=-1, other=.10, upright=False, seed=4):
        rng = np.random.default_rng(seed); C = curve(self.crest, 60)
        for i in range(count):
            u = rng.random(); r = C[int(u * 59)] + V(rng.normal() * .007, 0, 0); s = side if rng.random() > other else -side; l = length * rng.uniform(.62, 1.12) * (.62 + .38 * np.sin(np.pi * min(u * .9 + .12, 1))); w = self.weights(r[None]); c = hexc(col) * rng.uniform(.72, 1.28)
            if upright: n = unit(np.array([0, .62, -.50])); t = np.linspace(0, 1, 4)[:, None]; path = r - n * .02 + n * l * t + V(rng.normal() * .10, 0, rng.normal() * .12) * l * t * t; side3 = unit(V(rng.normal() * .5, .55, .7)); self.ribbon(path, side3, unit(V(s, .25, 0)), width * (1 - .35 * t[:, 0]), 'largo', c, (w[0][0], w[1][0]), flip=rng.random() < .5); continue
            lag = rng.normal() * .035; pts = [r + V(0, -.012, 0), r + V(s * .030, .012, -.006), r + V(s * .075, -l * .28, -.012 + lag * .3), r + V(s * .100, -l * .64, lag * .7), r + V(s * .108, -l, lag + .012)]; path = curve(pts, 7); path[1:] = self.outside(path[1:], .006 + .010 * rng.random()); nr = unit(self.grad(path, self.voxel * 3, lambda q: self.base(q)[0]) + rng.normal(size=3) * .28 + V(0, .10, 0)); self.ribbon(path, V(0, .35, .94), nr, width * rng.uniform(.8, 1.2) * np.linspace(1, .72, 7), 'largo', c, (w[0][0], w[1][0]), flip=rng.random() < .5)
    def forelock(self, count, length, col, seed=6):
        rng = np.random.default_rng(seed); w = self.rigid(Head=1.); up = V(*self.dirh(0, 0, 1)); f = V(*self.dirh(0, 1, 0))
        for i in range(count):
            x = rng.normal() * .020; b = V(*self.hl(x, -.02 + rng.normal() * .012, .085)); l = length * rng.uniform(.6, 1.1) * self.hs; pts = [b - up * .012, b + up * .016 + f * .030, b + f * l * .5 + V(x * .6, 0, 0), b + f * l - up * .02 + V(x * 1.3, 0, 0)]; path = curve(pts, 6); path[1:] = self.outside(path[1:], .006 + .006 * rng.random()); self.ribbon(path, V(1, 0, 0), unit(up + f * .2), .045 * rng.uniform(.7, 1.1), 'largo', hexc(col) * rng.uniform(.75, 1.25), w, flip=rng.random() < .5)
    def tailhair(self, count, y0, y1, spread, width, col, start=0., seed=8, back=.05):
        """mechones de y0 a y1; el peso pasa de Tail1 a Tail2 hacia la punta"""
        rng = np.random.default_rng(seed); D1, D2 = V(*self.D['tail']), V(*self.tail2); names = list(self.bones); J = np.array([names.index('Tail1'), names.index('Tail2'), 0, 0])
        for i in range(count):
            a = rng.uniform(0, 2 * np.pi); o = V(np.cos(a), 0, np.sin(a)); s = start + (1 - start) * rng.random() * .55; b = D1 + (D2 - D1) * s + o * .014; l = (b[1] - y1) * rng.uniform(.72, 1.02); pts = [b - o * .01, b + o * spread * .45 + V(0, -l * .22, -back * .7), b + o * spread + V(0, -l * .55, -back), b + o * spread * .55 + V(0, -l, -back * .4)]; path = curve(pts, 8); w2 = smooth(D1[1], D2[1] - .05, path[:, 1]); WT = np.stack([1 - w2, w2, 0 * w2, 0 * w2], -1)
            self.ribbon(path, unit(np.cross(o, V(0, 1, 0))), unit(o + V(0, .15, 0)), width * rng.uniform(.75, 1.2) * np.array([.55, .85, 1, 1, 1, .95, .85, .6]), 'largo', hexc(col) * rng.uniform(.70, 1.28), (np.repeat(J[None], 8, 0), WT), flip=rng.random() < .5)

class Caballo(Mayor):
    """Alazán tostado de crin oscura."""
    name = 'caballo'; graze = (18, 62, 32, -62); iris = '#3b2312'; eye = ((.073, .150, .020), .0225); nosea = .465; nostril = (.046, .512, -.014); R = dict(s=1., f=1.)
    D = dict(hip=(0, 1.30, -.50), spine=(0, 1.30, -.08), chest=(0, 1.25, .32), neck=(0, 1.32, .50), neck2=(0, 1.57, .70), head=(0, 1.795, .855), pitch=50, tail=(0, 1.400, -.765)); tail2 = (0, 1.02, -.86)
    F = [(.150, 1.08, .42), (.165, .895, .245), (.155, .500, .270), (.150, .225, .262), (.150, .055, .325)]; K = [(.130, 1.18, -.50), (.166, .955, -.315), (.150, .600, -.605), (.150, .235, -.590), (.150, .055, -.530)]
    crest = [(0, 1.505, .300), (0, 1.625, .470), (0, 1.765, .640), (0, 1.880, .800), (0, 1.905, .860)]; earl = .185
    def mouth(self, a): return -.078 + (a - .46) * .12
    def earpts(self):
        g = self.hs; b = V(*self.hl(.044, -.012, .072)); d = unit(V(.16, 1, .10)) * self.earl * g; return [b, b + d * .58, b + d + V(-.012, 0, .012) * g]
    def trunk(self):
        d = (0, -.5, -.9); dn = (0, -1, -.3); E = self.E; z = self.z; n1, n2, h = V(*self.D['neck']), V(*self.D['neck2']), V(*self.D['head']); nk = self.nk
        P = [E((0, 1.225, -.47), (.245, .265, .315), 'Hips', flow=d), E((.070, 1.345, -.47), (.155, .135, .270), 'Hips', flow=d), E((0, 1.145, -.06), (.268, .275, .430), 'Spine', k=.14, flow=d), E((0, 1.130, .320), (.215, .295, .265), 'Chest', k=.12, flow=d),
             Cone(z((0, 1.470, .285)), z((0, 1.400, -.02)), .058, .085, 'Chest', 'pelo', .09, (0, -.2, -1)), Cone(z((0, 1.395, -.02)), z((0, 1.420, -.40)), .095, .110, 'Spine', 'pelo', .09, (0, -.1, -1)), E((.082, 1.085, .520), (.092, .135, .090), 'Chest', k=.05, flow=(0, -1, .2)), E((0, 1.37, -.70), (.070, .070, .085), 'Hips', k=.07, flow=(0, -.8, -.6)),
             Cone(n1 + V(0, -.075, -.08), n2 + V(0, -.012, -.010), .205 * nk, .142 * nk, 'Neck1', 'pelo', .12, (0, -.75, -.65), (.58, 1, 1)), Cone(n2 + V(0, -.012, -.010), h + V(0, -.030, -.020), .140 * nk, .100 * nk, 'Neck2', 'pelo', .07, (0, -.75, -.65), (.62, 1, 1))]
        c = [V(*q) for q in self.crest]; P += [Cone(c[0] - V(0, .035, 0), c[2] - V(0, .040, -.01), .050, .036, 'Neck1', 'pelo', .07, (0, -.5, -.9)), Cone(c[2] - V(0, .040, -.01), c[3] - V(0, .040, -.01), .036, .034, 'Neck2', 'pelo', .06, (0, -.5, -.9)), Cone(n1 + V(0, -.20, .02), h + V(0, -.145, -.035), .060, .040, 'Neck1', 'pelo', .07, (0, -.8, -.6))]
        t, t2 = V(*self.D['tail']), V(*self.tail2); return P + [Cone(t + V(0, .0, .03), t + (t2 - t) * .30 + V(0, 0, -.02), .036, .026, 'Tail1', 'pelo', .035, (0, -1, -.3)), Cone(t + (t2 - t) * .30 + V(0, 0, -.02), t2, .026, .012, 'Tail2', 'pelo', .02, (0, -1, 0))]
    nk = 1.; earr = .036
    def headprims(self):
        H, C = self.H, self.HC
        P = [H((0, .060, -.008), (.078, .088, .115)), C((0, .110, .002), (0, .430, -.022), .080, .047, sq=(.80, 1, 1)), C((0, .130, .040), (0, .440, .010), .036, .031, k=.03), H((.042, .135, -.088), (.040, .088, .108), k=.035), C((.066, .205, -.030), (.046, .330, -.034), .013, .009, k=.016), H((0, .475, -.030), (.052, .054, .066), k=.03), H((.034, .498, -.012), (.021, .026, .034), k=.016), H((0, .540, -.052), (.036, .032, .030), k=.02),
             C((0, .150, -.118), (0, .430, -.100), .050, .026, 'quijada', .022, 'Jaw', (.9, 1, 1)), H((0, .490, -.098), (.031, .024, .036), 'quijada', .012, 'Jaw'), H((.064, .105, .050), (.022, .020, .045), k=.02), H((.050, .514, -.014), (.013, .0155, .0215), k=.006, cut=True, rot=25)]
        return P + self.ears(self.earr) + self.eyeset()
    crin, ptsc, star = '#1c1310', '#1e1512', '#e9e1d4'; sock = 0.; points = 1.; dapple = 0.; belly = '#8a5a38'; blaze = 1.
    def coatcolor(self, q, p, n, tags, T, jit, head):
        c = super().coatcolor(q, p, n, tags, T, jit, head); x, a, u = head; c = mix(c, hexc(self.belly), smooth(1.05, .86, q[..., 1] + .03 * jit) * T('pelo') * .65); c = mix(c, hexc(self.main) * .78, smooth(.35, .9, n[..., 1]) * smooth(1.30, 1.42, q[..., 1]) * T('pelo') * .5)
        if self.dapple: d, e, _ = self.dap(q + .02 * np.stack([noise(q, 9, s) for s in (1, 2, 3)], -1)); c = mix(c, hexc(self.belly) * 1.06, smooth(.55, .30, d) * self.dapple * T('pelo') * smooth(.75, .95, q[..., 1]))
        c = mix(c, hexc(self.ptsc) * (1 + .1 * jit)[..., None], self.points * smooth(.66, .44, q[..., 1] + .05 * jit) * T('pata', 'pelo')); c = mix(c, hexc(self.star), self.sock * smooth(.27, .22, q[..., 1] + .03 * jit) * smooth(-.1, -.3, q[..., 2]) * T('pata')); w = .009 + .020 * np.exp(-((a - .15) / .055) ** 2) + .003 * noise(q, 30); return mix(c, hexc(self.star), self.blaze * T('cara') * smooth(w + .004, w - .004, x) * smooth(.0, .02, u) * smooth(.085, .11, a) * smooth(.44, .40, a))
    def setup(self): self.dap = Cells(V(0, .5, -1.1), V(.4, 1.9, 1.), .075, 9)
    def cards(self): self.mane(270, .31, .062, self.crin, side=1, other=.30); self.forelock(22, .24, self.crin); self.tailhair(120, 1.35, .34, .062, .060, self.crin)
class Yegua(Caballo):
    """Palomina de crin arena, cuello más fino."""
    name = 'yegua'; main, belly, crin, skin, hoofc = '#c9a06a', '#e0c79c', '#e6d8ba', '#6b5348', '#6a5a48'; points = 0.; sock = 1.; dapple = .35; nk = .92; gx = 1.05; inner = '#a58470'; lid = '#3a2a20'; blaze = 1.2; skink = .75
    def cards(self): self.mane(270, .35, .062, self.crin, side=-1, other=.32); self.forelock(24, .26, self.crin); self.tailhair(125, 1.35, .28, .064, .060, self.crin)
class Burra(Caballo):
    """Gris rata con cruz en el lomo, hocico claro y orejas largas."""
    name = 'burrita'; main, belly, skin, hoofc, crin, inner, lid = '#857a70', '#d6ccbe', '#4a403b', '#3b342f', '#2c2522', '#b8a79a', '#2a211d'; hs = 1.13; zs = .90; gx = .98; gy = 1.02; lt = .92; hoofw = .80; R = dict(s=.88, f=.86); nk = .88; fuzz = .95; tone = 1.5; waves = .22; veins = 0; blaze = 0; points = 0; earr = .046; earl = .315; graze = (14, 58, 30, -58); belly2 = 1.; walk_speed = 1.2; cycle = 1.08; skink = .25; faces = 10000
    D = dict(hip=(0, 1.30, -.45), spine=(0, 1.30, -.07), chest=(0, 1.25, .29), neck=(0, 1.31, .44), neck2=(0, 1.51, .625), head=(0, 1.690, .765), pitch=52, tail=(0, 1.385, -.690)); tail2 = (0, .98, -.765); crest = [(0, 1.480, .27), (0, 1.575, .420), (0, 1.690, .580), (0, 1.785, .715), (0, 1.800, .765)]
    def coatcolor(self, q, p, n, tags, T, jit, head):
        x, a, u = head; c = np.broadcast_to(hexc(self.main), q.shape) * (1 + .09 * jit)[..., None]; pl = T('pelo'); c = mix(c, hexc(self.belly), smooth(1.04, .90, q[..., 1] + .03 * jit) * pl * smooth(.75, .6, np.abs(q[..., 2])) * .9); c = mix(c, hexc(self.belly), T('pata', 'pelo') * smooth(.30, .12, q[..., 0] + .9 * n[..., 0]) * smooth(.95, .8, q[..., 1]) * .6)
        dark = smooth(.030, .014, q[..., 0] + .006 * jit) * smooth(.2, .7, n[..., 1]) * pl; cross = smooth(.042, .006, np.abs(q[..., 2] - .215 * self.zs / .9 - .05 * (1.45 - q[..., 1])) + .006 * jit) * smooth(1.06, 1.16, q[..., 1]) * pl; c = mix(c, hexc('#2c2420'), np.maximum(dark * .85, cross * .55 * (.75 + .5 * jit)))
        bars = smooth(.2, .7, np.sin(q[..., 1] * 62 + 2.5 * noise(q, 9))) * smooth(.44, .52, q[..., 1]) * smooth(.84, .72, q[..., 1]) * T('pata') * .28; c = mix(c, hexc('#3a302b'), bars); hd = T('cara', 'quijada', 'parpado'); c = mix(c, hexc('#e4dccf'), hd * smooth(.335, .40, a + .02 * jit) * smooth(.535, .50, a)); e = V(*self.eyes[0][0]); ring = np.linalg.norm(q - e, axis=-1) / self.eyes[0][1]; c = mix(c, hexc('#cbc1b3'), hd * smooth(3.0, 2.0, ring + .3 * jit) * .55); return mix(c, hexc('#2a221e'), T('oreja') * smooth(.72, .9, (q[..., 1] - self.earpts()[0][1]) / (self.earl * self.hs)))
    def cards(self):
        T = lambda p, t, *a: self.tag(t, *a, like=p); self.mane(210, .115, .046, self.crin, upright=True); self.forelock(12, .10, self.crin); self.tailhair(54, 1.0, .42, .032, .046, self.crin, start=.72, back=.01)
        self.coat(420, lambda p, t: T(p, t, 'pelo') * smooth(1.08, .96, p[:, 1]) * smooth(.80, .88, p[:, 1]), ['largo', 'pelo2'], .066, .046, lift=.04, droop=.3, turn=.18, jitter=.03, seed=12)
class Burrito(Burra):
    """Cría: tronco corto, patas largas, cabeza grande y pelo esponjado."""
    name = 'burrito'; main, belly = '#94877a', '#ded4c6'; hs = 1.10; zs = .66; gx = .76; gy = .80; lt = .95; hoofw = .74; R = dict(s=.70, f=.74); nk = .74; fuzz = 1.2; tone = 1.8; waves = .34; earl = .32; walk_speed = 1.0; cycle = .94; graze = (16, 50, 28, -46)
    D = dict(hip=(0, 1.30, -.33), spine=(0, 1.30, -.05), chest=(0, 1.25, .215), neck=(0, 1.29, .325), neck2=(0, 1.455, .470), head=(0, 1.600, .580), pitch=48, tail=(0, 1.345, -.500)); tail2 = (0, 1.06, -.560); crest = [(0, 1.425, .20), (0, 1.505, .310), (0, 1.595, .430), (0, 1.690, .535), (0, 1.710, .580)]
    def trunk(self):
        P = super().trunk()
        for q in P[:8]:                                                           # sube el tronco: patas largas de cría
            if isinstance(q, Ell): q.c = q.c + V(0, .030, 0)
        return P
    def cards(self):
        T = lambda p, t, *a: self.tag(t, *a, like=p); self.mane(190, .10, .046, self.crin, upright=True); self.forelock(18, .11, self.crin); self.tailhair(44, 1.1, .74, .030, .042, self.crin, start=.5, back=.01)
        self.coat(200, lambda p, t: smooth(.8, 1, T(p, t, 'pelo')) * smooth(1.06, .98, p[:, 1]) * smooth(.86, .92, p[:, 1]), ['largo', 'pelo2'], .060, .046, lift=.05, droop=.3, turn=.2, jitter=.03, seed=12)

class Vaca(Mayor):
    """Hereford criolla: roja, cara, pecho, vientre y calcetas blancas."""
    name = 'vaca'; cloven = True; iris = '#3a2415'; eye = ((.094, .130, .018), .0225); eyeout = (.95, .20, .10); nosea = .375; nostril = (.047, .440, -.004); R = dict(s=1.02, f=.98); lt = 1.10; graze = (17, 48, 28, -44); fuzz = .7; tone = 1.2; waves = .32; veins = 0; walk_speed = 1.15; cycle = 1.24; lift = .09; earface = (.1, -.1, 1); faces = 11000; main, skin, inner, hoofc, lid = '#7a3a22', '#c99a8a', '#c9998a', '#51463a', '#4a3026'; skink = .95
    D = dict(hip=(0, 1.16, -.52), spine=(0, 1.16, -.06), chest=(0, 1.10, .38), neck=(0, 1.13, .58), neck2=(0, 1.235, .790), head=(0, 1.335, .985), pitch=52, tail=(0, 1.315, -.840)); tail2 = (0, .80, -.895); bounds = ((0, -.02, -1.15), (.46, 1.75, 1.60))
    F = [(.165, .96, .46), (.185, .775, .310), (.172, .430, .335), (.165, .180, .325), (.165, .050, .378)]; K = [(.150, 1.04, -.55), (.195, .810, -.385), (.170, .535, -.690), (.165, .190, -.655), (.165, .050, -.600)]
    def mouth(self, a): return -.062 + (a - .38) * .10
    def earpts(self): h = self.hl; return [V(*h(.088, -.005, .030)), V(*h(.170, -.018, .014)), V(*h(.245, -.020, -.014))]
    def trunk(self):
        d = (0, -.6, -.8); E = self.E; n1, n2, h = V(*self.D['neck']), V(*self.D['neck2']), V(*self.D['head']); nk = (0, -.85, -.45)
        P = [E((0, 1.09, -.55), (.250, .245, .290), 'Hips', flow=d), E((.150, 1.265, -.430), (.085, .055, .120), 'Hips', k=.16, flow=d), E((.095, 1.235, -.790), (.048, .055, .060), 'Hips', k=.08, flow=d), E((0, .955, -.06), (.325, .340, .510), 'Spine', k=.16, flow=d), E((0, .960, .390), (.235, .335, .270), 'Chest', k=.14, flow=d), Cone((0, 1.325, .380), (0, 1.315, -.10), .060, .070, 'Chest', 'pelo', .09, (0, -.2, -1)), Cone((0, 1.315, -.10), (0, 1.325, -.66), .070, .085, 'Spine', 'pelo', .10, (0, -.2, -1)), Cone((0, 1.325, -.66), (0, 1.315, -.800), .080, .050, 'Hips', 'pelo', .07, (0, -.3, -1)),
             Ell((0, .735, .565), (.105, .120, .140), 'Chest', 'pelo', .09, flow=(0, -1, 0)), Cone((0, .700, .600), (0, .930, .800), .085, .065, 'Neck1', 'pelo', .07, (0, -1, -.1), (.36, 1, 1)), Cone((0, .930, .800), (0, 1.110, .955), .065, .045, 'Neck2', 'pelo', .06, (0, -1, -.1), (.36, 1, 1)), Cone(n1 + V(0, -.040, -.06), n2 + V(0, -.025, 0), .215, .165, 'Neck1', 'pelo', .12, nk, (.66, 1, 1)), Cone(n2 + V(0, -.025, 0), h + V(0, -.050, -.02), .162, .118, 'Neck2', 'pelo', .08, nk, (.72, 1, 1)), Cone((0, 1.325, .400), (0, 1.395, .840), .060, .060, 'Neck1', 'pelo', .08, (0, -.3, -1)),
             Ell((.068, .665, -.395), (.118, .125, .165), 'Hips', 'ubre', .06, flow=(0, -1, 0))]
        for z in (-.32, -.455): P.append(Cone((.078, .575, z), (.082, .495, z + .006), .019, .013, 'Hips', 'ubre', .016, (0, -1, 0)))
        t, t2 = V(*self.D['tail']), V(*self.tail2); m = V(0, 1.16, -.900); return P + [Cone(t + V(0, .005, .05), t + V(0, -.035, -.045), .042, .030, 'Tail1', 'pelo', .05, (0, -1, -.3)), Cone(t + V(0, -.035, -.045), m, .030, .021, 'Tail1', 'pelo', .02, (0, -1, 0)), Cone(m, t2, .021, .015, 'Tail2', 'pelo', .02, (0, -1, 0)), Cone(t2, t2 - V(0, .18, 0), .015, .008, 'Tail2', 'pelo', .01, (0, -1, 0))]
    def headprims(self):
        H, C = self.H, self.HC; h = self.hl
        P = [H((0, .045, -.005), (.092, .090, .112)), H((0, -.040, .050), (.070, .048, .050), k=.04), C((0, .090, .000), (0, .350, -.012), .090, .060, sq=(.90, 1, 1)), C((0, .110, .040), (0, .360, .022), .042, .036, k=.03), H((.048, .130, -.082), (.042, .090, .085), k=.04), H((0, .395, -.018), (.066, .052, .062), k=.03), H((.040, .420, -.002), (.026, .028, .034), k=.02), H((0, .445, -.022), (.052, .024, .036), k=.016),
             C((0, .120, -.100), (0, .350, -.082), .052, .030, 'quijada', .024, 'Jaw'), H((0, .398, -.080), (.044, .025, .034), 'quijada', .012, 'Jaw'), H((.084, .085, .046), (.024, .022, .050), k=.025), H((.053, .446, -.003), (.014, .013, .0155), k=.006, cut=True, rot=20)]
        c = curve([h(.066, -.030, .066), h(.120, -.032, .085), h(.180, -.020, .105), h(.222, .012, .150), h(.232, .030, .215)], 12); r = np.linspace(.030, .0065, 12); self.hornc = c; P += chain(c, r, 'Head', 'horn', .006); return P + self.ears(.052, sq=(1, 1, .40), face=self.earface) + self.eyeset()
    def setup(self): self.hornd = curve(self.hornc, 400)
    def hornrelief(self, q): _, i = cKDTree(self.hornd).query(q.reshape(-1, 3)); i = i.reshape(q.shape[:-1]); return .0006 * np.sin(i * .5) * smooth(220, 60, i)
    def hornpaint(self, c, q, T):
        _, i = cKDTree(self.hornd).query(q.reshape(-1, 3)); i = i.reshape(q.shape[:-1]) / 400; h = mix(hexc('#cdbf9f'), hexc('#3a2f27'), smooth(.55, .95, i)) * (1 + .08 * noise(q, 60))[..., None]; c = mix(c, hexc('#d8a898') * (1 + .06 * noise(q, 40))[..., None], smooth(.3, .7, T('ubre')) * .9); return mix(c, h, smooth(.35, .6, T('horn')))
    def coatcolor(self, q, p, n, tags, T, jit, head):
        x, a, u = head; c = super().coatcolor(q, p, n, tags, T, jit, head); c = mix(c, hexc('#5c2916'), smooth(.4, .9, n[..., 1]) * .35 * T('pelo')); w = hexc('#eee5d6') * (1 + .04 * jit)[..., None]; y, z = q[..., 1], q[..., 2]; e = .05 * fbm(q, 5, 3, 2)
        white = np.maximum.reduce([smooth(.700, .665, y + e * .8) * T('pelo'), smooth(.34, .28, y + e) * T('pata', 'pelo'), smooth(.54, .60, z + e) * smooth(.98, .90, y - (z - .55) * .75 + e) * T('pelo'), smooth(.055, .035, q[..., 0] + e * .5) * smooth(.30, .36, z + e) * smooth(1.28, 1.34, y) * T('pelo'), smooth(-.055, -.02, a + e * .5) * T('cara', 'quijada', 'parpado'), smooth(.95, .85, y) * (z < -.86) * T('pelo')]); return mix(c, w, np.clip(white, 0, 1))
    def cards(self):
        T = lambda p, t, *a: self.tag(t, *a, like=p); self.tailhair(60, .85, .38, .045, .050, '#e6dccb', start=.86, back=.01); rng = np.random.default_rng(3); w = self.rigid(Head=1.); up = V(*self.dirh(0, 0, 1)); f = V(*self.dirh(0, 1, 0))
        for i in range(30): x = rng.normal() * .034; b = V(*self.hl(x, -.045 + rng.normal() * .018, .088)); l = rng.uniform(.035, .065); path = curve([b - up * .01, b + up * .018 + f * l * .3, b + f * l + V(x * .3, 0, 0)], 4); path[1:] = self.outside(path[1:], .005 + .006 * rng.random()); self.ribbon(path, V(1, 0, 0), unit(up + f * .3), .046, 'rizo' if i % 2 else 'pelo', hexc('#ddd0bc') * rng.uniform(.86, 1.05), w, flip=rng.random() < .5)   # copete
        self.coat(200, lambda p, t: T(p, t, 'pelo') * smooth(.70, .64, p[:, 1]) * smooth(.58, .62, p[:, 1]) * (p[:, 2] > -.25), ['pelo', 'pelo2'], .05, .046, lift=.06, droop=.2, turn=.25, jitter=.04, seed=12)
