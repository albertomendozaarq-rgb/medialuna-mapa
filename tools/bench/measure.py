"""Medición reproducible del mapa Media Luna (Playwright + Chrome headless).

Uso: python3 measure.py URL etiqueta [--mobile]
Expone el WebGLRenderer interceptando three.module.js (solo en la prueba;
no modifica el proyecto) y reporta tiempos, recursos y renderer.info.
"""
import json, sys, time
from playwright.sync_api import sync_playwright

url, tag = sys.argv[1], sys.argv[2]
mobile = "--mobile" in sys.argv

HOOK = "class WebGLRenderer {\n\n\tconstructor( parameters = {} ) {"

def patch(route):
    resp = route.fetch()
    body = resp.text()
    if HOOK in body:
        body = body.replace(HOOK, HOOK + "\n\tglobalThis.__mlRenderer = this;", 1)
    route.fulfill(response=resp, body=body)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=[
        "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist",
        "--enable-precise-memory-info"])
    ctx = b.new_context(**({"viewport": {"width": 390, "height": 700}, "device_scale_factor": 2,
                            "is_mobile": True, "has_touch": True} if mobile else
                           {"viewport": {"width": 960, "height": 600}}))
    page = ctx.new_page()
    errors, bytes_by = [], {}
    page.on("console", lambda m: m.type in ("error",) and errors.append(m.text))
    page.on("pageerror", lambda e: errors.append(str(e)))
    def on_resp(r):
        try:
            bytes_by[r.url.split("?")[0].split("/")[-1] or "/"] = len(r.body())
        except Exception:
            pass
    page.on("response", on_resp)
    page.on("requestfailed", lambda r: errors.append("FAIL "+r.url))
    page.on("response", lambda r: r.status >= 400 and errors.append(f"{r.status} {r.url}"))
    page.route("**/three.module.js*", patch)
    t0 = time.time()
    page.goto(url, wait_until="domcontentloaded")
    t_dom = time.time() - t0
    page.wait_for_function("document.querySelector('#loading')?.hidden === true", timeout=180000)
    t_ready = time.time() - t0
    page.wait_for_timeout(2500)
    stats = page.evaluate("""async () => {
      const r = globalThis.__mlRenderer;
      let sc = null; const orig = r.render.bind(r); r.render = (s, c) => { sc = s; return orig(s, c); };
      await new Promise(res => requestAnimationFrame(() => requestAnimationFrame(res)));
      let meshes = 0, inst = 0, instCount = 0, visibleMeshes = 0, lights = 0;
      sc?.traverse(o => { if (o.isMesh) { meshes++; let v = true, p = o; while (p) { if (!p.visible) { v = false; break; } p = p.parent; } if (v) visibleMeshes++; } if (o.isInstancedMesh) { inst++; instCount += o.count; } if (o.isLight) lights++; });
      const sceneStats = { meshes, visibleMeshes, instancedMeshes: inst, instances: instCount, lights };
      const frames = [];
      let last = performance.now();
      await new Promise(res => { let n = 0; function f(){ const t = performance.now(); frames.push(t-last); last = t; if (++n < 12) requestAnimationFrame(f); else res(); } requestAnimationFrame(f); });
      frames.sort((a,b)=>a-b);
      const info = r ? { calls: r.info.render.calls, triangles: r.info.render.triangles,
        geometries: r.info.memory.geometries, textures: r.info.memory.textures,
        programs: r.info.programs?.length, pixelRatio: r.getPixelRatio(),
        maxTextures: r.capabilities.maxTextures, shadowMap: r.shadowMap.enabled } : null;
      return { info, sceneStats, frameMedianMs: frames[Math.floor(frames.length/2)], frameP95Ms: frames[Math.floor(frames.length*0.95)],
        heapMB: performance.memory ? +(performance.memory.usedJSHeapSize/1048576).toFixed(1) : null,
        domNodes: document.getElementsByTagName('*').length };
    }""")
    out = {"tag": tag, "mobile": mobile, "domContentLoaded_s": round(t_dom, 2), "mapReady_s": round(t_ready, 2),
           "bytes_total": sum(bytes_by.values()), "largest": sorted(bytes_by.items(), key=lambda kv: -kv[1])[:6],
           **stats, "errors": errors[:5]}
    print(json.dumps(out, ensure_ascii=False, indent=1))
    b.close()
