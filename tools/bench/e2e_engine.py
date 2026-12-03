"""Prueba funcional de la rama: perfiles gráficos + PERFORMANCE LAB.
Uso: python3 -I e2e_engine.py URL TOKEN OUTDIR"""
import json, sys, time
from playwright.sync_api import sync_playwright

url, token, out = sys.argv[1], sys.argv[2], sys.argv[3]
res = {"errors": []}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=[
        "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    pg = b.new_page(viewport={"width": 960, "height": 600})
    pg.set_default_timeout(120000)
    pg.on("pageerror", lambda e: res["errors"].append(str(e)))
    pg.on("console", lambda m: m.type == "error" and res["errors"].append(m.text))
    pg.goto(url, wait_until="domcontentloaded")
    pg.wait_for_function("document.querySelector('#loading')?.hidden === true", timeout=240000)
    E = "globalThis.__landscapeEngine"
    res["detected"] = pg.evaluate(f"{E}.quality.detected")
    res["autoProfile"] = pg.evaluate(f"{E}.quality.id")
    res["visitorSeesPerfBtn"] = pg.evaluate("getComputedStyle(document.querySelector('#perfLabBtn')).display !== 'none'")
    # Cambiar perfiles y comprobar que se aplican
    prof = {}
    for pid in ["ultra", "high", "balanced", "mobile"]:
        pg.evaluate(f"{E}.quality.choose('{pid}')")
        pg.wait_for_timeout(600)
        prof[pid] = pg.evaluate(f"""(() => {{ const e={E}; return {{ id:e.quality.id, caps:e.adaptiveResolution.caps,
          pixelRatio:e.renderer.getPixelRatio(), shadowMap:e.sun.shadow.mapSize.x, shadowType:e.renderer.shadowMap.type,
          radiusMax:e.streaming.radiusMax, stored:localStorage.getItem('ml-quality-profile') }} }})()""")
    res["profiles"] = prof
    pg.evaluate(f"{E}.quality.choose('auto')")
    res["afterAuto"] = pg.evaluate(f"[{E}.quality.id, localStorage.getItem('ml-quality-profile')]")
    # Persistencia de la elección manual tras recargar
    pg.evaluate(f"{E}.quality.choose('high')")
    pg.reload(wait_until="domcontentloaded")
    pg.wait_for_function("document.querySelector('#loading')?.hidden === true", timeout=240000)
    res["afterReload"] = pg.evaluate(f"[{E}.quality.id, document.querySelector('#qualitySelect').value]")
    pg.evaluate(f"{E}.quality.choose('balanced')")
    # Modo diseñador → Performance Lab
    pg.evaluate("document.querySelector(\'#designAccess\').click()")
    pg.evaluate("t => document.querySelector('#accessKey').value = t", token)
    pg.evaluate("document.querySelector(\'#accessSubmit\').click()")
    pg.wait_for_function("document.body.classList.contains('design-mode')", timeout=30000)
    res["designerSeesPerfBtn"] = pg.evaluate("getComputedStyle(document.querySelector('#perfLabBtn')).display !== 'none'")
    pg.evaluate("document.querySelector(\'#perfLabBtn\').click()")
    pg.wait_for_timeout(4000)
    res["lab"] = pg.evaluate(f"(() => {{ const s={E}.lab.snapshot(); return {{ measured: {{...s.m, biggest: s.m.biggest.slice(0,3)}}, estimated: s.est, tips: s.tips, top: s.costs.sort((a,b)=>b.meshes-a.meshes).slice(0,5).map(c=>({{type:c.type,count:c.count,meshes:c.meshes,triangles:c.triangles,materials:c.materials}})) }} }})()")
    pg.screenshot(path=f"{out}/perf-lab-desktop.png")
    pg.evaluate("document.querySelector(\'#environmentBtn\').click()")
    pg.wait_for_timeout(1200)
    pg.screenshot(path=f"{out}/calidad-selector.png")
    pg.evaluate("document.querySelector(\'#designAccess\').click()")  # salir de diseño
    pg.wait_for_timeout(800)
    res["labClosedOnExit"] = pg.evaluate("document.querySelector('#perfLab').hidden")
    b.close()
print(json.dumps(res, ensure_ascii=False, indent=1, default=str))
