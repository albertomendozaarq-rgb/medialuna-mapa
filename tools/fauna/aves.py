"""Gallinas, gallos, patos y crías: plumaje por capas, pico, patas y marcha bípeda."""
from nucleo import *
class Ave(Animal):
    bounds = ((0, -.006, -.30), (.13, .50, .25)); voxel = .0018; faces = 4200; blend = .0045; coarse = .25; ao = .028; moving = ('Body',); bump = .8
    walk_speed = .48; cycle = .62; duty = .6; lift = .035; iris = '#c8641e'; roll = 2.5; yaw = 2; bob = 15; card_material = 'plumaje'; idle_peck = (34, 38, 34, 4); T10 = 10
    skin_tags = ('pico', 'pata', 'carne')
    def skeleton(self, body, neck1, neck2, head, jaw, tail, wing, leg):
        B = self.bones = {'Body': (None, body), 'Neck1': ('Body', neck1), 'Neck2': ('Neck1', neck2), 'Head': ('Neck2', head), 'Jaw': ('Head', jaw), 'Tail': ('Body', tail)}; self.leg = leg
        for s, m in (('.L', 1), ('.R', -1)):
            f = lambda q: (q[0] * m, q[1], q[2]); B['Wing' + s] = ('Body', f(wing)); pa = 'Body'
            for n, q in zip(('Thigh', 'Shin', 'Foot', 'Toes'), leg): B[n + s] = (pa, f(q)); pa = n + s
    def legprims(self, r=1., thigh=.036, webbed=False, toe=.048):
        h, k, a, t = [V(*q) for q in self.leg]; dn = (0, -1, -.2); P = [Cone(h, k, thigh, thigh * .62, 'Thigh', 'pluma', thigh * .8, dn), Cone(k, a + (k - a) * .12, thigh * .60, .0085 * r, 'Shin', 'muslo', .010, dn), Ell(a, (.0078 * r, .0090 * r, .0085 * r), 'Shin', 'pata', .005, flow=dn), Cone(a, t, .0062 * r, .0056 * r, 'Foot', 'pata', .005, dn), Ell(t, (.0072 * r, .006 * r, .0078 * r), 'Toes', 'pata', .004, flow=dn)]
        g = .0044 * r
        for ang, l in ((0, 1.), (34, .86), (-30, .84)):
            d = V(np.sin(np.radians(ang)), 0, np.cos(np.radians(ang))); a0 = V(t[0], g * 1.1, t[2]); m = a0 + d * toe * l * .5; e = a0 + d * toe * l
            P += [Cone(a0 + V(0, .003 * r, 0), m + V(0, .0012, 0), g * 1.15, g * .95, 'Toes', 'pata', .003), Cone(m + V(0, .0012, 0), e, g * 1.0, g * .72, 'Toes', 'pata', .0022), Cone(e, e + d * .009 * r - V(0, .0018 * r, 0), g * .55, g * .12, 'Toes', 'uña', .001)]
        if webbed:
            for q in (17, -15): d = V(np.sin(np.radians(q)), 0, np.cos(np.radians(q))); c = V(t[0], .0030, t[2]) + d * toe * .46; P.append(Ell(c, (.0105 * r, .0022, toe * .43), 'Toes', 'pata', .004, (0, q, 0)))
        d = V(-.15, .05, -1); P += [Cone(V(t[0], .011 * r, t[2] - .002), V(t[0], .0062 * r, t[2]) + d * toe * .40, g * .9, g * .5, 'Toes', 'pata', .003)]; return P
    def part(self, tags, p, *a): return self.tag(tags, *a, like=p)
    def feathered(self, p, tags): return 1 - self.part(tags, p, *self.skin_tags, 'uña', 'muslo')
    def relief(self, p, n, fl, tags):
        q = np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1); s = self.size; f = 1 - self.part(tags, p, *self.skin_tags, 'uña'); r = f * .0005 * s * strands(q, fl, .0012 * s, .010 * s)
        a, b, _ = self.scales(q); leg = self.part(tags, p, 'pata'); meat = self.part(tags, p, 'carne'); return r + leg * .0006 * s * (smooth(0, .35, b - a)) + meat * .0005 * s * noise(q, 900 / s, 3)
    size = 1.
    def setup(self): self.scales = Cells(V(0, -.01, -.2) * max(self.size, .4), V(.12, .5, .25), .0042 * self.size, 5, .5)
    legcol, beakcol, meatcol = '#b98f4c', '#b8935a', '#a32a22'
    def plumage(self, p, n, tags): return np.broadcast_to(hexc('#a65a2c'), p.shape)
    def color(self, p, n, tags, fl, h):
        q = np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1); T = lambda *a: self.part(tags, p, *a); c = self.plumage(q, n, tags) * (1 + .10 * strands(q, fl, .0014 * self.size, .012 * self.size))[..., None]; a, b, _ = self.scales(q)
        sc = (.80 + .26 * smooth(0, .3, b - a) + .06 * noise(q, 300 / self.size))[..., None]; c = mix(c, hexc(self.legcol) * sc, smooth(.35, .65, T('pata'))); c = mix(c, hexc(self.meatcol) * (1 + .13 * fbm(q, 260 / self.size, 2))[..., None], smooth(.3, .7, T('carne'))); c = self.beakpaint(c, q, smooth(.35, .65, T('pico')), T); c = mix(c, hexc('#4a3a2c'), smooth(.4, .6, T('uña')))
        e, r = V(*self.eyes[0][0]), self.eyes[0][1]; return mix(c, hexc(self.lidcol), smooth(1.5, 1.15, np.linalg.norm(q - e, axis=-1) / r) * .9)
    lidcol = '#3a2018'
    def beakpaint(self, c, q, w, T): return mix(c, hexc(self.beakcol) * (1 + .10 * noise(q, 500 / self.size))[..., None], w)
    def eyeprims(self, tag='pluma'):
        c, r, o, _ = self.eyes[0]; c, o = V(*c), V(*o); return [Ell(c - o * r * .7, (r * 1.5,) * 3, 'Head', tag, r), Ell(c + o * r * .62, (r * 1.0, r * .84, r * .98), 'Head', tag, r * .25, cut=True)]
    # ---- plumas explícitas
    def both(self, fn):
        for s, side in ((1, '_L'), (-1, '_R')): fn(V(s, 1, 1), side)
    def quill(self, pts, normal, width, tile, color, bone, m, side, rows=6, tip=None, taper=None, hug=None):
        P = curve(pts, rows)
        if hug is not None: Q = self.hug(P, hug); far = self.base(P)[0]; P = P + (Q - P) * smooth(.045, .022, far)[:, None]
        t = unit(np.gradient(P, axis=0)); n = unit(np.broadcast_to(V(*normal), P.shape) - t * (t * V(*normal)).sum(1, keepdims=True)); s = np.cross(n, t); w = width if taper is None else width * taper(np.linspace(0, 1, rows)); self.ribbon(P * m, s * m, n * m, w, tile, np.asarray(color), self.rigid(**{bone if bone in self.bones else bone + side: 1.}), tip, m[0] < 0)
    # ---- marcha
    def feet(self, pose, off, warm):
        legs = {}
        for s, m in (('.L', 1), ('.R', -1)):
            t = self.leg[3]; tip = V(t[0] * m, 0, t[2]); dz, dy, f = off.get(s, (0, 0, 0)); legs[s] = ([b + s for b in ('Thigh', 'Shin', 'Foot', 'Toes')], tip, tip + V(0, dy, dz), [-16 * f, 34 * f, -22 * f, 38 * f], (1.5, 1.2, 1.2, 2.4))
        return self.legs_ik(pose, legs, warm)
    def clips(self):
        v, T, du = self.walk_speed, self.cycle, self.duty; S = v * T * du; W1, W2 = {}, {}; sn = lambda a: np.sin(2 * np.pi * a); z = self.size; O = (0, 0, 0)
        def walk(f):
            off = {}
            for s, p in (('.L', 0), ('.R', .5)):
                u = (f + p) % 1
                if u < du: off[s] = (S * (.5 - u / du), 0, 0)
                else: w = (u - du) / (1 - du); e = w * w * (3 - 2 * w); off[s] = (S * (-.5 + e), self.lift * np.sin(np.pi * w) ** 1.2, np.sin(np.pi * min(w * 1.1, 1)))
            g = (2 * f + .15) % 1; hold = 1 - 2 * g / .68 if g < .68 else -1 + 2 * smooth(.68, 1, g); b = self.bob * float(hold)    # la cabeza queda fija y luego avanza
            pose = {'Body': ((1.5 * sn(2 * f), self.yaw * sn(f + .08), self.roll * sn(f - .05)), (.006 * z * sn(f - .05), (-.010 + .005 * sn(2 * f + .1)) * self.legk, 0)), 'Neck1': ((4 + b, -self.yaw * sn(f + .08), -self.roll * .6 * sn(f - .05)), O), 'Neck2': ((-2 - b * 1.5, 0, -self.roll * .4 * sn(f - .05)), O), 'Head': ((-2 + b * .5 - 1.5 * sn(2 * f), 0, 0), O), 'Tail': ((3 * sn(2 * f + .2), self.yaw * 1.8 * sn(f - .1), 0), O)}
            for s, m in (('.L', 1), ('.R', -1)): pose['Wing' + s] = ((1.2 * sn(2 * f + .2), 0, m * (1.5 + 1.2 * sn(2 * f))), O)
            return self.feet(pose, off, W1)
        bump = lambda f, a, b, e=.012: float(smooth(a - e, a + e, np.array(f)) * (1 - smooth(b - e, b + e, np.array(f)))); P = self.idle_peck
        def idle(f):
            look = 32 * bump(f, .06, .15) - 28 * bump(f, .17, .26) + 18 * bump(f, .29, .34) - 34 * bump(f, .86, .94); tilt = 14 * bump(f, .17, .26) - 10 * bump(f, .88, .94); d = bump(f, .40, .80, .035); hit = sum(np.exp(-((f - c) / .007) ** 2) for c in (.47, .50, .53, .61, .64, .72, .745)); br = sn(5 * f)
            shake = sum(bump(f, c, c + .04, .008) * np.sin((f - c) * 2 * np.pi * 90) for c in (.35, .965 - .04)); pose = {'Body': ((.5 * br + P[0] * d, 0, 1.2 * sn(f)), (.003 * z * sn(f), -.006 * self.legk, 0)), 'Neck1': ((P[1] * d + 5 * hit, look * .25, 0), O), 'Neck2': ((P[2] * d + 6 * hit, look * .35, tilt * .3), O), 'Head': ((P[3] * d + 6 * hit, look * .5, tilt), O), 'Jaw': ((11 * sum(bump(f, c, c + .012, .005) for c in (.10, .21, .225, .30)) + 9 * hit, 0, 0), O), 'Tail': ((-P[0] * .35 * d, 16 * shake, 0), O)}
            for s, m in (('.L', 1), ('.R', -1)): pose['Wing' + s] = ((3 * shake, 0, m * (.8 * br + 9 * abs(shake))), O)
            return self.feet(pose, {}, W2)
        return [self.clip('Idle', self.T10, 120, idle), self.clip('Walk', T, 20, walk)]
    legk = 1.

class Gallina(Ave):
    name = 'gallina'; up = 0.; combk = 1.; plume, neckc, breastc, tailc, dark = '#7f4022', '#9a5a2e', '#8c4b28', '#2c1a14', '#4e2616'; lace = ('contorno', 'contorno2')
    def __init__(self):
        u = self.up; self.hd = V(0, .372 + u, .128 + u * .15); H = self.hd; self.skeleton((0, .215, -.01), (0, .255, .075), (0, .315 + u * .6, .108), tuple(H - V(0, .012, .008)), tuple(H + V(0, -.010, .016)), (0, .255, -.095), (.066, .250, .045), [(.036, .185, 0), (.044, .135, .030), (.043, .088, -.018), (.043, .010, .002)])
        self.eyes = [(tuple(H + V(.0168, .004, .010)), .0056, V(.97, .05, .22), 'round')]; bk = (0, -.3, -1); nk = (0, -1, -.35)
        P = [Ell((0, .215, -.030), (.073, .074, .105), 'Body', 'pluma', .03, (-14, 0, 0), bk), Ell((0, .212, .050), (.066, .074, .068), 'Body', 'pluma', .04, flow=(0, -.8, -.6)), Ell((0, .180, -.02), (.060, .055, .075), 'Body', 'pluma', .03, flow=bk), Cone((0, .235, -.080), (0, .285, -.140), .046, .020, 'Tail', 'pluma', .03, (0, .55, -1), (.62, 1, 1)),
             Cone((0, .240, .062), (0, .318 + u * .6, .108), .046, .0285, 'Neck1', 'cuello', .035, nk), Cone((0, .318 + u * .6, .108), H - V(0, .006, .004), .028, .0205, 'Neck2', 'cuello', .018, nk), Ell(H, (.0190, .0205, .0255), 'Head', 'cabeza', .012, flow=(0, -.5, -1)), Ell((.064, .228, -.018), (.015, .044, .074), 'Wing', 'ala', .008, (-10, 0, 0), (0, -.15, -1))]
        P += [Cone(H + V(0, .001, .022), H + V(0, -.004, .040), .0098, .0042, 'Head', 'pico', .004, squash=(.82, 1, 1)), Cone(H + V(0, -.004, .040), H + V(0, -.0095, .046), .0042, .0012, 'Head', 'pico', .003), Cone(H + V(0, -.0075, .020), H + V(0, -.0095, .038), .0062, .0020, 'Jaw', 'pico', .0016, squash=(.9, .8, 1))] + self.eyeprims('carne') + [Ell(H + V(.0135, -.001, .012), (.0060, .0125, .0135), 'Head', 'carne', .004)]
        k = self.combk                                                            # cresta aserrada y barbillas
        for z0, l, a in ((.022, .012, 10), (.014, .019, 4), (.005, .024, -6), (-.005, .023, -16), (-.014, .016, -30)):
            b = H + V(0, .016, z0); d = V(0, np.cos(np.radians(a)), np.sin(np.radians(a))); P.append(Cone(b, b + d * l * k, .0085, .0026, 'Head', 'carne', .005, squash=(.34, 1, 1)))
        P += [Ell(H + V(.0085, -.027 - .008 * (k - 1), .018), (.0036, .0155 * (.6 + .4 * k), .0088 * (.7 + .3 * k)), 'Jaw', 'carne', .004, (0, 0, 6)), Ell(H + V(.0175, -.011, -.004), (.0028, .0070, .0052), 'Head', 'orejuela', .002)]
        self.prims = P + self.legprims() + self.extra(); self.setup()
    def extra(self): return []
    def plumage(self, p, n, tags):
        T = lambda *a: self.part(tags, p, *a); j = fbm(p, 60, 2, 4); c = np.broadcast_to(hexc(self.plume), p.shape) * (1 + .12 * j)[..., None]; c = mix(c, hexc(self.breastc), smooth(.0, .07, p[..., 2]) * smooth(.26, .2, p[..., 1])); c = mix(c, hexc(self.neckc) * (1 + .1 * j)[..., None], T('cuello', 'cabeza')); c = mix(c, hexc(self.dark), smooth(-.10, -.135, p[..., 2]) * .8); return mix(c, hexc(self.lobe), T('orejuela'))
    lobe = '#c8483a'
    def cards(self):
        T = lambda p, t, *a: self.part(t, p, *a); D = lambda f: (lambda p, t, c: c * f)
        self.coat(330, lambda p, t: smooth(.6, .9, T(p, t, 'pluma')) * smooth(.105, .135, p[:, 1]), list(self.lace), lambda p, t: .026 + .014 * smooth(.05, -.08, p[:, 2]), lambda p, t: .021 + .006 * smooth(.05, -.08, p[:, 2]), lift=.10, turn=.16, tip=D(self.tipk))
        self.coat(130, lambda p, t: T(p, t, 'ala'), list(self.lace), .030, .020, lift=.06, turn=.10, seed=4, tip=D(self.tipk))
        self.coat(70, lambda p, t: smooth(.5, .8, T(p, t, 'pluma', 'muslo')) * smooth(.135, .125, p[:, 1]) * smooth(.09, .10, p[:, 1]), ['pelusa', 'contorno'], .026, .020, lift=.18, droop=.2, seed=8)
        self.tailfeathers(); self.wingfeathers()
        self.coat(260, lambda p, t: smooth(.80, .95, T(p, t, 'cuello')), 'cuello', lambda p, t: (.024 + .026 * smooth(.35, .27, p[:, 1])) * self.hackle, .0125, lift=.07, turn=.12, seed=9, tip=D(self.hacktip)); self.coat(110, lambda p, t: smooth(.6, .9, T(p, t, 'cabeza')), 'contorno', .011, .0085, lift=.08, seed=10)
    covert = None; tipk = .82; taill = 1.; hackle = 1.; hacktip = .78; flight = '#65301a'
    def wingfeathers(self):
        c0, c1 = hexc(self.flight), hexc(self.plume); c2 = hexc(self.covert or self.plume)
        def one(m, s):
            for i in range(9): u = i / 8; self.quill([(.0790 - .004 * u, .222 + .022 * u, -.005 - .012 * u), (.0800 - .006 * u, .212 + .024 * u, -.055 - .010 * u), (.066 - .010 * u, .206 + .026 * u, -.118 - .012 * (1 - u))], (1, .20 + .2 * u, -.12), .022, 'vuelo', c0 * (.85 + .25 * u), 'Wing', m, s, 5, hug=.0016 + .0005 * i)
            for k, z0 in enumerate((-.004, .018)):
                for i in range(8): u = i / 7; z = z0 + .014 * np.sin(np.pi * u) + .004 * (i % 2); self.quill([(.0795, .200 + .056 * u, z), (.0830 - .003 * u, .197 + .054 * u, z - .022), (.0815 - .005 * u, .193 + .052 * u, z - .046)], (1, .1 + .5 * u, 0), .019, self.lace[i % 2], c2 * (1.06 - .12 * (i % 2)), 'Wing', m, s, 4, tip=c2 * self.tipk, hug=.0060 + .0004 * i + .002 * k)
        self.both(one)
    def tailfeathers(self):
        c = hexc(self.tailc)
        def one(m, s):
            for i in range(7): u = i / 6; a = np.radians(58 - 36 * u); l = (.115 - .012 * u) * self.taill; d = V(0, np.sin(a), -np.cos(a)); b = V(.006 + .010 * u, .272 - .012 * u, -.118); self.quill([b, b + d * l * .5 + V(.006 + .012 * u, 0, 0), b + d * l + V(.008 + .020 * u, -.004, -.006)], (1, .25, .1), .030, 'vuelo', c * (1 + .1 * (i % 2)), 'Tail', m, s, 5)
            for i in range(6): u = i / 5; a = np.radians(56 - 44 * u); d = V(0, np.sin(a), -np.cos(a)); b = V(.014 + .012 * u, .268 - .022 * u, -.095); self.quill([b, b + d * .040 + V(.006, .002, 0), b + d * .078 + V(.006, 0, 0)], (1, .35, .1), .030, self.lace[0], hexc(self.plume) * .92, 'Tail', m, s, 4, tip=hexc(self.plume) * self.tipk)
        self.both(one)
class GallinaPonedora(Gallina): name = 'gallina-ponedora'; plume, neckc, breastc, tailc, dark = '#ece5d8', '#f2ecdf', '#efe8dc', '#e4dccd', '#e2d9c8'; flight = '#e9e1d2'; lobe = '#f0e8dc'; combk = 1.25; tipk = .95; hacktip = .96; legcol = '#d3a544'; beakcol = '#d8b462'
class Gallo(Gallina):
    name = 'gallo'; taill = 1.5; covert = '#15352c'; up = .075; combk = 1.75; plume, neckc, breastc, tailc, dark = '#1b1f1d', '#c0702a', '#17191a', '#10231f', '#12201c'; flight = '#7d3a18'; lace = ('contorno', 'contorno2'); hackle = 1.55; hacktip = 1.35; tipk = 1.25; walk_speed = .55; cycle = .66; lobe = '#c24a3e'; bounds = ((0, -.006, -.30), (.13, .56, .25)); legcol = '#c79a3c'
    def plumage(self, p, n, tags):
        c = super().plumage(p, n, tags); back = smooth(.235, .262, p[..., 1]) * smooth(.06, .02, p[..., 2]) * self.part(tags, p, 'pluma'); c = mix(c, hexc('#8e3a16'), back); return mix(c, hexc('#7a2c12'), self.part(tags, p, 'ala') * smooth(.235, .25, p[..., 1]))
    def extra(self): a = V(*self.leg[2]); t = V(*self.leg[3]); b = t + (a - t) * .35; return [Cone(b + V(-.003, 0, -.004), b + V(-.012, .004, -.020), .0038, .0008, 'Foot', 'uña', .002)]
    def cards(self):
        super().cards(); gold, red, green = hexc('#c77a2e'), hexc('#8f3a16'), hexc('#123a30'); rng = np.random.default_rng(2)
        def one(m, s):
            for i in range(20): u = i / 19; b = V(.020 + .046 * rng.random(), .276 - .014 * rng.random(), -.035 - .070 * u); self.quill([b, b + V(.018, -.014, -.030), b + V(.022, -.058, -.050 - .01 * u)], (1, .6, -.2), .013, 'cuello', mix(red, gold, np.array(rng.random())), 'Body', m, s, 5, tip=gold * 1.2, hug=.0035)      # silla
            for i in range(13):                                                       # hoces, de la mayor a las cobijas
                u = i / 12; h = .200 - .150 * u; l = .170 - .065 * u; drop = .135 - .060 * u + .02 * rng.random(); b = V(.005 + .012 * u, .288 - .030 * u, -.108 - .012 * (1 - u)); x = .005 + .026 * u + .006 * rng.random()
                self.quill([b, b + V(x * .5, h * .66, -l * .22), b + V(x, h, -l * .64), b + V(x * 1.4, h - drop * .32, -l * .98), b + V(x * 1.7, h - drop, -l * 1.14)], (1, .1, .05), .036 - .010 * u, 'hoz', green * (.75 + .5 * rng.random()), 'Tail', m, s, 9, tip=hexc('#16403a'))
        self.both(one)

class Pollito(Ave):
    name = 'pollito'; eyeclear = 2.1; size = .36; bounds = ((0, -.002, -.060), (.045, .125, .062)); voxel = .00062; faces = 2600; blend = .0015; coarse = .09; ao = .010; legk = .4; walk_speed = .26; cycle = .40; lift = .012; bob = 9; roll = 3.5; iris = '#1c120c'; lidcol = '#5a4020'; idle_peck = (30, 26, 24, 6); tex = 512
    plume, backc, legcol, beakcol = '#edc35a', '#d9a640', '#d9a066', '#d8a070'; bill = False
    def __init__(self):
        H = self.hd = V(0, .0935, .0215); self.skeleton((0, .056, -.002), (0, .070, .012), (0, .080, .016), (0, .088, .018), (0, .088, .034), (0, .062, -.032), (.026, .064, .010), [(.0125, .040, .000), (.0150, .032, .008), (.0148, .022, -.004), (.0148, .003, .001)]); self.eyes = [(tuple(H + V(.0158, .0025, .0095)), .0033, V(.94, .08, .32), 'round')]
        bk = (0, -.35, -1); P = [Ell((0, .055, -.004), (.0290, .0275, .0345), 'Body', 'pluma', .012, (-8, 0, 0), bk), Ell((0, .057, .013), (.0240, .0250, .0220), 'Body', 'pluma', .012, flow=(0, -1, -.4)), Cone((0, .060, -.026), (0, .067, -.040), .012, .005, 'Tail', 'pluma', .010, (0, .2, -1)), Cone((0, .068, .012), (0, .086, .019), .0200, .0180, 'Neck1', 'cuello', .012, (0, -1, -.3)), Ell(H, (.0182, .0178, .0195), 'Head', 'cabeza', .008, flow=(0, -.45, -1)), Ell((.0268, .056, -.006), (.0052, .0125, .0190), 'Wing', 'ala', .004, (-12, 0, 0), (0, -.2, -1))]
        P += self.beak(H) + self.eyeprims('cabeza') + self.legprims(.42, .0125, self.bill, .0185 * (1.15 if self.bill else 1)); self.prims = P; self.setup()
    def beak(self, H): return [Cone(H + V(0, -.001, .017), H + V(0, -.0045, .0285), .0046, .0009, 'Head', 'pico', .002, squash=(.85, 1, 1)), Cone(H + V(0, -.0042, .0165), H + V(0, -.0058, .0255), .0030, .0008, 'Jaw', 'pico', .0007)]
    def plumage(self, p, n, tags): j = fbm(p, 170, 2, 4); c = np.broadcast_to(hexc(self.plume), p.shape) * (1 + .07 * j)[..., None]; c = mix(c, hexc(self.backc), smooth(.2, .9, n[..., 1]) * .8); return self.mark(c, p, n, tags)
    def mark(self, c, p, n, tags): return c
    def cards(self):
        T = lambda p, t, *a: self.part(t, p, *a); F = ['pelusa', 'pelusa2']; lt = lambda p, t, c: c * 1.08
        self.coat(560, lambda p, t: T(p, t, 'pluma', 'cuello') * smooth(.030, .035, p[:, 1]), F, .0135, .0125, lift=.34, turn=.35, tip=lt); self.coat(230, lambda p, t: smooth(.9, 1, T(p, t, 'cabeza')) * smooth(.034, .029, p[:, 2]), F, .0085, .0085, lift=.30, turn=.35, seed=5, tip=lt); self.coat(70, lambda p, t: T(p, t, 'ala'), F, .0125, .0100, lift=.16, seed=6, tip=lt)
        self.coat(50, lambda p, t: T(p, t, 'pluma', 'muslo') * smooth(.036, .032, p[:, 1]) * smooth(.022, .027, p[:, 1]), F, .009, .009, lift=.2, droop=.2, seed=8, tip=lt)
class Patito(Pollito):
    """Plumón amarillo con corona y lomo pardos, antifaz y pico plano."""
    name = 'patito'; bill = True; plume, backc, legcol, beakcol = '#ecc95c', '#7d5d30', '#6d5a3c', '#7c6650'; roll = 7; yaw = 5; bob = 5; bounds = ((0, -.002, -.070), (.045, .125, .080)); idle_peck = (26, 24, 20, 8)
    def beak(self, H): return [Cone(H + V(0, -.0025, .014), H + V(0, -.0065, .0285), .0066, .0054, 'Head', 'pico', .004, squash=(1, .50, 1)), Ell(H + V(0, -.0070, .0305), (.0062, .0022, .0052), 'Head', 'pico', .002), Cone(H + V(0, -.0065, .013), H + V(0, -.0098, .0295), .0052, .0046, 'Jaw', 'pico', .0007, squash=(1, .28, 1))]
    def mark(self, c, p, n, tags): h = self.part(tags, p, 'cabeza'); e = V(*self.eyes[0][0]); q = p - e; c = mix(c, hexc('#7d5d30'), h * smooth(.006, .011, p[..., 1] - self.hd[1])); return mix(c, hexc('#5d4323'), h * smooth(.0022, .0010, np.abs(q[..., 1] + q[..., 2] * .12)) * smooth(-.030, -.02, q[..., 2]))

class Pato(Ave):
    """Pato de collar: cabeza verde, collar blanco, pecho castaño, flancos grises."""
    name = 'pato'; bounds = ((0, -.006, -.30), (.125, .42, .32)); faces = 4200; iris = '#2a1a10'; roll = 7.5; yaw = 5.5; bob = 6; walk_speed = .42; cycle = .58; lift = .028; legk = .8; legcol, beakcol = '#d8742a', '#b9a83e'; lidcol = '#15241c'; idle_peck = (22, 52, 44, -6); male = True
    def __init__(self):
        H = self.hd = V(0, .332, .172); self.skeleton((0, .165, -.005), (0, .205, .120), (0, .268, .150), (0, .322, .160), (0, .318, .192), (0, .175, -.130), (.078, .200, .060), [(.044, .125, -.004), (.050, .092, .022), (.050, .060, -.018), (.050, .008, .002)]); self.eyes = [(tuple(H + V(.0235, .008, .014)), .0056, V(.95, .10, .25), 'round')]
        bk = (0, -.15, -1); nk = (0, -1, -.3); P = [Ell((0, .160, -.030), (.084, .070, .130), 'Body', 'pluma', .03, (4, 0, 0), bk), Ell((0, .168, .070), (.074, .072, .080), 'Body', 'pluma', .05, flow=(0, -.7, -.7)), Cone((0, .165, -.130), (0, .182, -.190), .046, .016, 'Tail', 'pluma', .03, (0, .15, -1), (1, .62, 1)),
            Cone((0, .198, .105), (0, .268, .148), .048, .0290, 'Neck1', 'cuello', .04, nk), Cone((0, .268, .148), (0, .318, .160), .0285, .0250, 'Neck2', 'cuello', .018, nk), Ell(H, (.0255, .0275, .0350), 'Head', 'cabeza', .016, flow=(0, -.4, -1)), Ell((0, .322, .190), (.0195, .0195, .0200), 'Head', 'cabeza', .012, flow=(0, -.4, -1)), Ell((.070, .182, -.030), (.020, .044, .105), 'Wing', 'ala', .010, (4, 0, 0), (0, -.08, -1))]
        P += [Cone((0, .3240, .198), (0, .3135, .232), .0160, .0125, 'Head', 'pico', .010, squash=(.92, .62, 1)), Ell((0, .3105, .243), (.0148, .0050, .0200), 'Head', 'pico', .007, (12, 0, 0)), Ell((0, .3080, .2625), (.0042, .0022, .0030), 'Head', 'uña', .002), Cone((0, .3130, .200), (0, .3040, .250), .0120, .0115, 'Jaw', 'pico', .0015, squash=(1, .26, 1)), Ell((.0062, .3262, .222), (.0016, .0016, .0045), 'Head', 'pico', .0012, cut=True)] + self.eyeprims('cabeza')
        self.prims = P + self.legprims(1.02, .034, True, .056); self.setup()
    def beakpaint(self, c, q, w, T): return mix(c, hexc(self.beakcol) * (1 + .08 * noise(q, 400) - .25 * smooth(.3115, .3090, q[..., 1]) * smooth(.2, .21, q[..., 2]))[..., None], w)
    def plumage(self, p, n, tags):
        T = lambda *a: self.part(tags, p, *a); j = fbm(p, 60, 2, 4); y, z = p[..., 1], p[..., 2]; along = y * .92 + z * .4; verm = np.sin(900 * (z + .004 * noise(p, 150, 2))) * .06; c = np.broadcast_to(hexc('#a9a59b'), p.shape) * (1 + verm + .06 * j)[..., None]
        c = mix(c, hexc('#6b6157'), smooth(.19, .222, y) * .85); c = mix(c, hexc('#5a2f1f') * (1 + .1 * j)[..., None], np.maximum(smooth(.065, .10, z + .010 * j), T('cuello'))); c = mix(c, hexc('#191b1c'), smooth(-.118, -.135, z)); g = mix(hexc('#0f4a35'), hexc('#1c3f5a'), smooth(-.1, .8, n[..., 2]) * .45); c = mix(c, hexc('#eeebe4'), smooth(.283, .286, along) * T('cuello', 'cabeza')); return mix(c, g, smooth(.298, .302, along) * smooth(.25, .5, T('cuello', 'cabeza')))
    flight, tert, mirror, tailc = '#6a6058', '#9a9286', '#1f3f8c', '#ddd8cd'; lace = ('contorno', 'contorno2'); tipk = .9
    def cards(self):
        T = lambda p, t, *a: self.part(t, p, *a); D = lambda f: (lambda p, t, c: c * f)
        self.coat(620, lambda p, t: smooth(.85, 1, T(p, t, 'pluma')) * smooth(.100, .112, p[:, 1]), list(self.lace), lambda p, t: .034 + .012 * smooth(.08, -.06, p[:, 2]), lambda p, t: .025 + .007 * smooth(.08, -.06, p[:, 2]), lift=.045, turn=.10, jitter=.045, tip=D(self.tipk)); self.coat(150, lambda p, t: T(p, t, 'ala'), list(self.lace), .038, .027, lift=.04, turn=.08, jitter=.045, seed=4, tip=D(self.tipk))
# cuello y cabeza: pluma corta y sedosa, sólo en la textura
        fl, te, mi, tl = map(hexc, (self.flight, self.tert, self.mirror, self.tailc))
        def one(m, s):
            for i in range(8): u = i / 7; self.quill([(.086 - .010 * u, .168 + .040 * u, -.050), (.083 - .018 * u, .168 + .042 * u, -.110), (.056 - .026 * u, .176 + .034 * u, -.172 - .012 * u)], (1, .15 + .9 * u, -.1), .026, 'vuelo', fl * (.85 + .2 * u), 'Wing', m, s, 5, hug=.0015 + .0005 * i)
            for i in range(5): u = i / 4; self.quill([(.0905 - .001 * i, .160 + .011 * i, -.030), (.0915 - .002 * i, .158 + .011 * i, -.055), (.0890 - .002 * i, .157 + .011 * i, -.082)], (1, .1 + .2 * u, 0), .016, 'contorno', mi * (1 + .2 * (i % 2)), 'Wing', m, s, 4, tip=hexc('#e9e6df'), hug=.0050 + .0005 * i)
            for i in range(7): u = i / 6; self.quill([(.085 - .018 * u, .186 + .032 * u, .030), (.086 - .024 * u, .188 + .032 * u, -.020), (.080 - .030 * u, .188 + .032 * u, -.072)], (1, .4 + .9 * u, 0), .026, self.lace[0], te * (1 - .08 * (i % 2)), 'Wing', m, s, 5, tip=te * self.tipk, hug=.0070 + .0006 * i)
            for i in range(6): a = np.radians(4 + 7 * i); d = V(np.sin(a), .10, -np.cos(a)); b = V(.004 + .004 * i, .184 - .002 * i, -.170); self.quill([b, b + d * .034, b + d * .070], (0, 1, .1), .022, 'vuelo', tl * (1 - .06 * (i % 2)), 'Tail', m, s, 4)
            if self.male:
                for i in range(2): b = V(.004 + .006 * i, .192, -.168); self.quill([b, b + V(.002, .008, -.022), b + V(.003, .024, -.029), b + V(.003, .030, -.017), b + V(.003, .023, -.011)], (1, .1, 0), .010, 'hoz', hexc('#16181a'), 'Tail', m, s, 8)
        self.both(one)
class Pata(Pato):
    """Hembra parda moteada."""
    name = 'pata'; male = False; flight, tert, mirror, tailc = '#4f3c2b', '#7a5c3e', '#27408a', '#a98a63'; lace = ('orlada', 'contorno'); beakcol = '#b5713a'; lidcol = '#2c1e14'; tipk = 1.35; legcol = '#cf7430'
    def plumage(self, p, n, tags):
        T = lambda *a: self.part(tags, p, *a); j = fbm(p, 60, 2, 4); m = smooth(.0, .5, noise(p, 190, 6)); c = np.broadcast_to(hexc('#8d6a45'), p.shape) * (1 + .1 * j)[..., None]; c = mix(c, hexc('#4b3623'), m * .6); h = T('cuello', 'cabeza'); c = mix(c, mix(hexc('#a98a62'), hexc('#5b442d'), smooth(.1, .5, noise(p, 420, 3))), h * .9); top = T('cabeza') * smooth(.014, .020, p[..., 1] - self.hd[1]); e = V(*self.eyes[0][0]); q = p - e; return mix(c, hexc('#35261a'), np.maximum(top, T('cabeza') * smooth(.0045, .002, np.abs(q[..., 1] + q[..., 2] * .2))))
