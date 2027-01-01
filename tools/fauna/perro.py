"""Perro ranchero. Misma escala de trabajo que los animales mayores (cruz ~1.5); el GLB se normaliza a 1 m."""
from mayores import *
class Perro(Mayor):
    """Mestizo café con pecho, hocico y calcetas crema; orejas caídas y cola en alto."""
    name = 'perro-ranchero'; voxel = .0066; blend = .022; faces = 10400; iris = '#5a3418'; pupil = 'round'; eye = ((.067, .098, .040), .0268); eyeout = (.66, .70, .26); nosea = .335; nostril = (.022, .378, .004); skink = 0; graze = (16, 58, 34, -46); walk_speed = 1.95; cycle = .72; duty = .60; lift = .12; mv = 2.0; swish = (.20, 34, 30); tail_axis = 1; fuzz = .55; tone = 1.5; waves = .28; veins = 0; lt = 1.; earface = (.9, .1, .3); innerk = 0; bounds = ((0, -.02, -1.30), (.36, 2.10, 1.45))
    D = dict(hip=(0, 1.088, -.52), spine=(0, 1.108, -.10), chest=(0, 1.048, .26), neck=(0, 1.168, .42), neck2=(0, 1.348, .56), head=(0, 1.553, .680), pitch=20, tail=(0, 1.223, -.735)); tail2 = (0, 1.448, -.960)
    F = [(.135, 0.934, .375), (.150, 0.713, .215), (.140, 0.315, .245), (.140, 0.129, .262), (.140, 0.050, .330)]; K = [(.125, 0.970, -.525), (.150, 0.700, -.330), (.135, 0.372, -.690), (.135, 0.129, -.655), (.135, 0.050, -.590)]
    def mouth(self, a): return -.046 - .10 * np.maximum(.32 - a, 0) * .3
    def mouthline(self, a, u): return np.exp(-((u - self.mouth(a)) / .0050) ** 2) * smooth(.14, .18, a)
    def earpts(self): h = self.hl; return [V(*h(.078, .010, .078)), V(*h(.142, .030, .000)), V(*h(.140, .055, -.105))]
    def trunk(self):
        d = (0, -.45, -.9); E = self.E; n1, n2, h = V(*self.D['neck']), V(*self.D['neck2']), V(*self.D['head']); nk = (0, -.75, -.65); t, t2 = V(*self.D['tail']), V(*self.tail2)
        P = [E((0, 1.170, -.535), (.192, .215, .235), 'Hips', flow=d), E((0, 1.150, -.24), (.212, .240, .310), 'Spine', k=.12, flow=d), E((0, 1.045, .165), (.228, .305, .310), 'Chest', k=.14, flow=d), Cone((0, 1.330, .18), (0, 1.300, -.50), .085, .095, 'Spine', 'pelo', .10, (0, -.1, -1)), E((0, 1.020, .385), (.125, .180, .110), 'Chest', k=.08, flow=(0, -1, .1)),
             Cone(n1 + V(0, -.055, -.06), n2, .180, .138, 'Neck1', 'pelo', .11, nk, (.84, 1, 1)), Cone(n2, h + V(0, -.020, -.020), .136, .112, 'Neck2', 'pelo', .08, nk, (.88, 1, 1))]
        P = self.lower(P); m = (t + t2) / 2 + V(0, -.018, -.018); tip = t2 + V(0, .170, -.085); return P + [Cone(t + V(0, -.02, .05), m, .050, .040, 'Tail1', 'pelo', .06, (0, .5, -1)), Cone(m, t2, .040, .033, 'Tail1', 'pelo', .03, (0, .7, -.7)), Cone(t2, tip, .033, .012, 'Tail2', 'pelo', .02, (0, 1, -.4))]
    def lower(self, P):
        for q in P[:5]:
            if isinstance(q, Ell): q.c = q.c - V(0, .112, 0)
            else: q.a = q.a - V(0, .112, 0)
        return P
    def headprims(self):
        H, C = self.H, self.HC
        P = [H((0, .020, .020), (.108, .104, .120)), H((.050, .070, .002), (.055, .075, .080), k=.05), C((0, .100, .000), (0, .265, -.008), .084, .057, sq=(.92, 1, 1), k=.05), C((0, .130, .022), (0, .315, .014), .038, .033, k=.03), H((0, .300, -.014), (.061, .049, .058), k=.035), H((.035, .265, -.030), (.032, .033, .060), k=.03), H((.058, .072, .070), (.032, .022, .040), k=.03), H((0, .357, .012), (.037, .030, .026), 'trufa', k=.012), H((.0240, .380, .009), (.0080, .0085, .0110), k=.005, cut=True),
             C((0, .080, -.066), (0, .262, -.064), .052, .034, 'quijada', .018, 'Jaw'), H((0, .288, -.064), (.038, .024, .036), 'quijada', .010, 'Jaw')]
        g = self.hs; e0, e1, e2 = self.earpts(); P += chain([e0, (e0 + e1) / 2 + V(.006, .012, 0), e1, (e1 + e2) / 2 + V(.006, 0, .010), e2], [.030, .046, .060, .056, .022], ['Ear', 'Ear', 'EarTip', 'EarTip'], 'oreja', .014, squash=(.36, 1, 1)); return P + self.eyeset()
    def legs(self):
        F, K, dn = [V(*q) for q in self.front], [V(*q) for q in self.back], self.dn; y = lambda q, dy=0, dz=0, dx=0: V(q[0] + dx, q[1] + dy, q[2] + dz); P = []
        P += [Ell(y(F[0], .09, -.05, -.020), (.0814, .2316, .125), 'FrontUp', 'pelo', .07, (-14, 0, 0), dn), Cone(F[0], F[1], .1040, .0791, 'FrontUp', 'pelo', .07, dn), Cone(F[1], y(F[2], .02), .0723, .0475, 'FrontLow', 'pata', .05, dn), Ell(y(F[2], 0, .003), (.0486, .0565, .0508), 'FrontLow', 'pata', .03, flow=dn), Cone(F[2], F[3], .0452, .0452, 'FrontCannon', 'pata', .025, dn)]
        P += [Ell(y(K[0], -.09, .030), (.100, .225, .190), 'BackUp', 'pelo', .09, (16, 0, 0), dn), Cone(K[0], K[1], .140, .074, 'BackUp', 'pelo', .13, dn), Cone(K[1], y(K[2], .05, .025), .0881, .0407, 'BackLow', 'pelo', .08, dn), Cone(K[2] * .5 + K[1] * .5 + V(0, 0, -.050), y(K[2], .030, -.030), .020, .020, 'BackLow', 'pelo', .035, dn), Ell(y(K[2], .005, -.004), (.0407, .0565, .0497), 'BackLow', 'pata', .03, flow=dn), Cone(K[2], K[3], .0407, .0429, 'BackCannon', 'pata', .025, dn)]
        for q, n in ((F, 'Front'), (K, 'Back')):
            f = n + 'Foot'; h = q[4]; P += [Cone(y(q[3], -.02), V(h[0], .062, h[2] - .030), .041, .048, f, 'pata', .03, dn), Ell((h[0], .030, h[2] - .035), (.040, .030, .046), f, 'pata', .02, flow=dn)]
            for dx, dz in ((-.045, .012), (-.0165, .040), (.0165, .040), (.045, .012)): c = V(h[0] + dx, .040, h[2] + dz); P += [Ell(c, (.0225, .036, .044), f, 'pata', .008, flow=(0, -.3, 1)), Cone(c + V(dx * .08, .000, .034), c + V(dx * .10, -.022, .064), .0085, .0035, f, 'hoof', .003)]
        return P
    main, cream, saddle, earc, hoofc, lid = '#8a5836', '#e3d3b8', '#4a2f20', '#45291b', '#2c2420', '#1b120e'
    def coatcolor(self, q, p, n, tags, T, jit, head):
        x, a, u = head; c = super().coatcolor(q, p, n, tags, T, jit, head); y, z = q[..., 1], q[..., 2]; e = .05 * jit; c = mix(c, hexc(self.saddle), smooth(1.10, 1.24, y + e) * smooth(.50, .30, z + e) * smooth(-.95, -.80, z) * T('pelo') * .75); cr = hexc(self.cream) * (1 + .05 * jit)[..., None]; hd = T('cara', 'quijada', 'parpado')
        w = np.maximum.reduce([smooth(.34, .24, y + e) * T('pata', 'pelo'), smooth(.28, .40, z + e) * smooth(1.24, 1.08, y - (z - .4) * .9 + e) * T('pelo'), smooth(.88, .74, y + e) * smooth(.105, .05, q[..., 0]) * T('pelo'), smooth(1.50, 1.60, y) * (z < -.85) * T('pelo'), hd * smooth(.17, .24, a + e * .4), hd * smooth(.018, .008, x + .003 * noise(q, 30)) * smooth(.01, .04, u), T('quijada') * smooth(.10, .20, a)]); c = mix(c, cr, np.clip(w, 0, 1)); c = mix(c, hexc(self.earc) * (1 + .1 * jit)[..., None], T('oreja')); return mix(c, hexc('#17110f') * (1 + .15 * noise(q, 260))[..., None], smooth(.35, .6, T('trufa')))
    def cards(self):
        T = lambda p, t, *a: self.tag(t, *a, like=p)
        self.coat(360, lambda p, t: smooth(.8, 1, T(p, t, 'pelo')) * np.maximum(smooth(.92, .84, p[:, 1]) * (p[:, 2] > -.28), smooth(.36, .44, p[:, 2]) * smooth(1.28, 1.14, p[:, 1])) * smooth(.58, .66, p[:, 1]), ['largo'], .095, .048, lift=.03, droop=.25, turn=.16, jitter=.02, seed=12)     # pecho y vientre
        self.coat(190, lambda p, t: smooth(-.80, -.86, p[:, 2]) * smooth(1.24, 1.30, p[:, 1]), ['largo'], .12, .050, lift=.22, droop=.25, turn=.25, jitter=.05, seed=5)                                                                       # cola
        self.coat(90, lambda p, t: T(p, t, 'pelo') * smooth(-.58, -.66, p[:, 2]) * smooth(1.0, .9, p[:, 1]) * smooth(.66, .74, p[:, 1]), ['largo'], .095, .046, lift=.10, droop=.45, jitter=.05, seed=7)
