"""Compara base vs rama: misma hora (12:00), misma cámara, perfil BALANCED.
Mide tiempo por fotograma (SwiftShader: sólo comparativo) y diferencia de píxeles.
Uso: python3 -I compare.py URL_BASE URL_NUEVA OUTDIR"""
import json, sys
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops
import numpy as np

base, new, out = sys.argv[1:4]
NOON = """(() => { const R = Date, off = new R(2026,11,2,12,0,0) - R.now();
  class D extends R { constructor(...a){ super(...(a.length ? a : [R.now()+off])); } static now(){ return R.now()+off; } }
  globalThis.Date = D; try { localStorage.setItem('ml-quality-profile','balanced'); } catch {} })();"""
FRAMES = """async () => { const f=[]; let l=performance.now(); await new Promise(r=>{let n=0; function s(){const t=performance.now(); f.push(t-l); l=t; if(++n<10) requestAnimationFrame(s); else r();} requestAnimationFrame(s)}); f.shift(); f.sort((a,b)=>a-b); return f[Math.floor(f.length/2)]; }"""
res = {}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=[
        "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    for tag, url in (("base", base), ("rama", new)):
        ctx = b.new_context(viewport={"width": 800, "height": 500})
        ctx.add_init_script(NOON)
        pg = ctx.new_page()
        pg.set_default_timeout(240000)
        pg.goto(url, wait_until="domcontentloaded")
        pg.wait_for_function("document.querySelector('#loading')?.hidden === true")
        pg.wait_for_timeout(3000)
        res[tag] = {"frameMedianMs": pg.evaluate(FRAMES)}
        pg.screenshot(path=f"{out}/{tag}.png")
        ctx.close()
    b.close()
a = np.asarray(Image.open(f"{out}/base.png").convert("RGB")).astype(int)
c = np.asarray(Image.open(f"{out}/rama.png").convert("RGB")).astype(int)
d = np.abs(a - c)
res["pixelDiff"] = {"maxChannel": int(d.max()), "meanChannel": round(float(d.mean()), 4),
                    "pctPixelsOver8": round(float((d.max(2) > 8).mean() * 100), 3)}
Image.fromarray((np.clip(d * 8, 0, 255)).astype("uint8")).save(f"{out}/diff-x8.png")
print(json.dumps(res, indent=1))
