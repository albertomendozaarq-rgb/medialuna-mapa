// TO.DO Landscape Engine · PERFORMANCE LAB
// ------------------------------------------------------------------------
// Panel de diagnóstico del modo diseñador. Separa siempre lo MEDIDO (lo que
// reporta el navegador o WebGL) de lo ESTIMADO (cálculos a partir del
// tamaño de buffers y texturas: WebGL no expone la memoria real de la GPU).
// No toca la escena: sólo lee. Mientras el panel está cerrado no calcula
// nada, salvo el registro ligero de tiempos por cuadro.
import { PROFILES, ORDER } from './quality.js?v=20261202-4';

const fmt = n => n == null || Number.isNaN(n) ? '—' : n >= 1e6 ? (n / 1e6).toFixed(2) + ' M' : n >= 1e4 ? (n / 1e3).toFixed(1) + ' k' : String(Math.round(n));
const mb = b => b == null ? '—' : (b / 1048576).toFixed(b < 10485760 ? 2 : 1) + ' MB';

function trianglesOf(mesh) {
  const g = mesh.geometry;
  if (!g) return 0;
  const n = g.index ? g.index.count : g.attributes.position?.count || 0;
  const per = mesh.isInstancedMesh ? mesh.count : 1;
  return (mesh.isPoints || mesh.isLine) ? 0 : Math.floor(n / 3) * per;
}
function textureBytes(t) {
  const img = t.image;
  if (!img) return 0;
  const w = img.width || img.videoWidth || 0, h = img.height || img.videoHeight || 0;
  return w * h * 4 * (t.generateMipmaps !== false ? 4 / 3 : 1);
}

export class PerformanceLab {
  constructor({ renderer, scene, camera, objects, streaming, pendingRecords, quality, sun, terrain }) {
    Object.assign(this, { renderer, scene, camera, objects, streaming, pendingRecords, quality, sun, terrain });
    this.frames = [];
    this.last = performance.now();
    this.open = false;
    const loop = () => {
      const now = performance.now(), d = now - this.last;
      this.last = now;
      this.frames.push(d);
      if (this.frames.length > 240) this.frames.shift();
      quality?.tick(d);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  mount() {
    document.querySelector('header .actions')?.insertAdjacentHTML('afterbegin',
      '<button id="perfLabBtn" class="perf-lab-btn" aria-expanded="false" title="Diagnóstico de rendimiento">PERFORMANCE LAB</button>');
    document.body.insertAdjacentHTML('beforeend', `
<section id="perfLab" class="perf-lab" hidden aria-label="Performance Lab">
 <div class="perf-head"><strong>PERFORMANCE LAB</strong><span id="perfProfile"></span>
  <button id="perfExport" title="Descargar informe JSON">Informe</button><button id="perfClose" aria-label="Cerrar">×</button></div>
 <div class="perf-legend"><span class="m">● medido</span><span class="e">◌ estimado</span></div>
 <div id="perfGrid" class="perf-grid"></div>
 <h4>Recursos más costosos</h4><div id="perfTop" class="perf-top"></div>
 <h4>Sugerencias</h4><ul id="perfTips" class="perf-tips"></ul>
</section>`);
    this.panel = document.querySelector('#perfLab');
    this.btn = document.querySelector('#perfLabBtn');
    this.btn.onclick = () => this.toggle();
    document.querySelector('#perfClose').onclick = () => this.toggle(false);
    document.querySelector('#perfExport').onclick = () => this.download();
    // El panel sólo existe para el diseñador: si sale del modo diseño se cierra.
    new MutationObserver(() => {
      if (!document.body.classList.contains('design-mode')) this.toggle(false);
    }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }

  toggle(force) {
    this.open = force ?? !this.open;
    this.panel.hidden = !this.open;
    this.btn.setAttribute('aria-expanded', this.open);
    clearInterval(this.timer);
    if (this.open) { this.render(); this.timer = setInterval(() => this.render(), 700); }
  }

  // ---------- recolección ----------
  measure() {
    const r = this.renderer, info = r.info;
    const f = [...this.frames].sort((a, b) => a - b);
    const median = f[Math.floor(f.length / 2)] || 0, p95 = f[Math.floor(f.length * 0.95)] || 0;
    const res = performance.getEntriesByType('resource');
    const nav = performance.getEntriesByType('navigation')[0];
    let transfer = 0, decoded = 0, biggest = [];
    for (const e of res) {
      transfer += e.transferSize || 0;
      decoded += e.decodedBodySize || 0;
      biggest.push([e.name.split('?')[0].split('/').pop() || e.name, e.transferSize || e.encodedBodySize || 0, e.decodedBodySize || 0]);
    }
    if (nav) { transfer += nav.transferSize || 0; decoded += nav.decodedBodySize || 0; }
    biggest.sort((a, b) => b[2] - a[2]);
    const mark = n => performance.getEntriesByName(n)[0]?.startTime ?? null;
    const ready = mark('ml:ready'), fetchStart = mark('ml:state-fetch'), parsed = mark('ml:state-parsed');
    let visibleObjects = 0;
    for (const o of this.objects.children) if (o.visible) visibleObjects++;
    return {
      fps: median ? 1000 / median : null, frameMedianMs: median, frameP95Ms: p95,
      drawCalls: info.render.calls, triangles: info.render.triangles,
      geometries: info.memory.geometries, textures: info.memory.textures, programs: info.programs?.length ?? null,
      objectsLoaded: this.objects.children.length, objectsPending: this.pendingRecords.size, visibleObjects,
      sectorsActive: this.streaming.stats.cells, pixelRatio: r.getPixelRatio(),
      canvas: [r.domElement.width, r.domElement.height],
      transferBytes: transfer, decodedBytes: decoded, biggest: biggest.slice(0, 5),
      readyMs: ready, stateDownloadParseMs: fetchStart != null && parsed != null ? parsed - fetchStart : null,
      heapBytes: performance.memory?.usedJSHeapSize ?? null,
    };
  }

  estimate() {
    const geos = new Set(), texs = new Set();
    this.scene.traverse(o => {
      if (o.geometry) geos.add(o.geometry);
      for (const m of o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [])
        for (const k in m) if (m[k]?.isTexture) texs.add(m[k]);
      if (o.material?.uniforms) for (const u of Object.values(o.material.uniforms)) if (u.value?.isTexture) texs.add(u.value);
    });
    // El terreno inyecta sus texturas en el shader (onBeforeCompile), por
    // eso no aparecen en el material: se suman explícitamente.
    const t = this.terrain;
    if (t) for (const x of [t.ta, t.tb, t.tc, ...(t.textures || []).map(e => e.tex)]) if (x?.isTexture) texs.add(x);
    let geoBytes = 0, texBytes = 0;
    for (const g of geos) {
      for (const a of Object.values(g.attributes)) geoBytes += a.array?.byteLength || 0;
      geoBytes += g.index?.array.byteLength || 0;
    }
    for (const t of texs) texBytes += textureBytes(t);
    const s = this.sun.shadow.mapSize.x, shadowBytes = this.renderer.shadowMap.enabled ? s * s * 4 : 0;
    const [w, h] = [this.renderer.domElement.width, this.renderer.domElement.height];
    const framebuffer = w * h * 4 * 3; // color + profundidad + MSAA aproximado
    return { geoBytes, texBytes, shadowBytes, framebuffer, gpuTotal: geoBytes + texBytes + shadowBytes + framebuffer };
  }

  // Costo por tipo de elemento colocado en el mapa.
  costByType() {
    const by = new Map();
    for (const o of this.objects.children) {
      const type = o.userData.type || 'sin tipo';
      const e = by.get(type) || { type, count: 0, meshes: 0, triangles: 0, materials: new Set(), geometries: new Set(), visible: 0 };
      e.count++;
      if (o.visible) e.visible++;
      o.traverse(n => {
        if (!n.isMesh) return;
        e.meshes++;
        e.triangles += trianglesOf(n);
        e.geometries.add(n.geometry);
        for (const m of Array.isArray(n.material) ? n.material : [n.material]) e.materials.add(m);
      });
      by.set(type, e);
    }
    return [...by.values()].map(e => ({ ...e, materials: e.materials.size, geometries: e.geometries.size,
      meshesPerItem: e.meshes / e.count, trianglesPerItem: e.triangles / e.count }));
  }

  tips(m, est, costs) {
    const p = this.quality?.profile, tips = [];
    if (p && m.drawCalls > p.budget.drawCalls) tips.push(`Draw calls (${m.drawCalls}) por encima del presupuesto del perfil ${p.label} (${p.budget.drawCalls}).`);
    if (p && m.triangles > p.budget.triangles) tips.push(`Triángulos (${fmt(m.triangles)}) por encima del presupuesto ${p.label} (${fmt(p.budget.triangles)}).`);
    const heavyMeshes = costs.filter(c => c.meshesPerItem >= 8).sort((a, b) => b.meshes - a.meshes).slice(0, 3);
    for (const c of heavyMeshes) tips.push(`«${c.type}»: ${c.meshesPerItem.toFixed(0)} mallas por ejemplar (${c.meshes} en total). Compartir geometría y material por especie y dibujar con InstancedMesh (Fase 04) reduciría estas llamadas a unas pocas por especie.`);
    const uniqueMats = costs.filter(c => c.count > 1 && c.materials >= c.count * 2).slice(0, 2);
    for (const c of uniqueMats) tips.push(`«${c.type}»: ${c.materials} materiales para ${c.count} ejemplares. Reutilizar materiales evita recompilar y cambiar estado en la GPU.`);
    for (const c of costs.filter(c => c.type.startsWith('mod:') && c.trianglesPerItem > 150000).slice(0, 2))
      tips.push(`Módulo «${c.type.slice(4)}» con ${fmt(c.trianglesPerItem)} triángulos: procésalo con tools/glb (npm run glb:optimize) para generar LOD y compresión Meshopt.`);
    const state = m.biggest.find(b => b[0] === 'save.php');
    if (state && state[2] > 5e6) tips.push(`El avance compartido pesa ${mb(state[2])} sin comprimir (máscaras de suelo en base64 dentro del JSON). Guardarlas como imagen binaria reduciría la descarga y el tiempo de lectura (propuesta en docs/engine-2/03-plan.md).`);
    if (m.frameMedianMs > 33 && this.quality && this.quality.id !== 'mobile') tips.push('Más de 33 ms por fotograma: prueba un perfil gráfico menor.');
    if (!tips.length) tips.push('Sin alertas con el perfil actual.');
    return tips;
  }

  snapshot() {
    const m = this.measure(), est = this.estimate(), costs = this.costByType();
    return { m, est, costs, tips: this.tips(m, est, costs) };
  }

  render() {
    const { m, est, costs, tips } = this.snapshot();
    const q = this.quality;
    document.querySelector('#perfProfile').textContent = q ? `Perfil ${q.profile.label}${q.manual ? ' (manual)' : ' (auto)'} · escala ${this.renderer.getPixelRatio().toFixed(2)}` : '';
    const row = (label, value, kind = 'm') => `<div class="${kind}"><span>${label}</span><b>${value}</b></div>`;
    document.querySelector('#perfGrid').innerHTML = [
      row('FPS', m.fps ? m.fps.toFixed(0) : '—'),
      row('Tiempo por fotograma', `${m.frameMedianMs.toFixed(1)} ms · p95 ${m.frameP95Ms.toFixed(1)}`),
      row('Draw calls', fmt(m.drawCalls)),
      row('Triángulos renderizados', fmt(m.triangles)),
      row('Objetos activos / en mapa', `${m.visibleObjects} / ${m.objectsLoaded + m.objectsPending}`),
      row('Modelos cargados · pendientes', `${m.objectsLoaded} · ${m.objectsPending}`),
      row('Sectores activos', m.sectorsActive),
      row('Geometrías · texturas · shaders', `${m.geometries} · ${m.textures} · ${m.programs ?? '—'}`),
      row('Descargado (red)', mb(m.transferBytes)),
      row('Descomprimido', mb(m.decodedBytes)),
      row('Tiempo hasta mapa listo', m.readyMs != null ? (m.readyMs / 1000).toFixed(2) + ' s' : '—'),
      row('Descarga + lectura del avance', m.stateDownloadParseMs != null ? (m.stateDownloadParseMs / 1000).toFixed(2) + ' s' : '—'),
      row('Memoria JS', m.heapBytes ? mb(m.heapBytes) : 'no disponible'),
      row('Memoria GPU (geometría)', mb(est.geoBytes), 'e'),
      row('Memoria GPU (texturas)', mb(est.texBytes), 'e'),
      row('Memoria GPU (sombras + pantalla)', mb(est.shadowBytes + est.framebuffer), 'e'),
      row('LOD', 'sin niveles todavía (Fase 03–04)', 'e'),
    ].join('');
    const top = [...costs].sort((a, b) => b.meshes - a.meshes).slice(0, 6);
    document.querySelector('#perfTop').innerHTML = '<table><thead><tr><th>Tipo</th><th>Uds.</th><th>Mallas</th><th>Triáng.</th><th>Mat.</th></tr></thead><tbody>' +
      top.map(c => `<tr><td>${c.type}</td><td>${c.count}</td><td>${c.meshes}</td><td>${fmt(c.triangles)}</td><td>${c.materials}</td></tr>`).join('') + '</tbody></table>';
    document.querySelector('#perfTips').innerHTML = tips.map(t => `<li>${t.replace(/[<>]/g, '')}</li>`).join('');
  }

  download() {
    const { m, est, costs, tips } = this.snapshot();
    const report = { at: new Date().toISOString(), userAgent: navigator.userAgent, profile: this.quality?.id,
      detected: this.quality?.detected, measured: m, estimated: est,
      costs: costs.map(({ type, count, meshes, triangles, materials, geometries }) => ({ type, count, meshes, triangles, materials, geometries })), tips };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(report, null, 1)], { type: 'application/json' }));
    a.download = `performance-lab-${Date.now()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
}

// Selector de calidad dentro del panel «Sol y noche» (visible para todos).
export function mountQualitySelect(quality) {
  const panel = document.querySelector('#environmentPanel');
  if (!panel) return;
  const rec = quality.detected;
  panel.insertAdjacentHTML('beforeend', `<label class="quality-select">Calidad gráfica
   <select id="qualitySelect"><option value="auto">Automática · ${PROFILES[rec.id].label}</option>
   ${ORDER.map(id => `<option value="${id}">${PROFILES[id].label} — ${PROFILES[id].note}</option>`).join('')}</select>
   <small id="qualityReason">Recomendado: ${PROFILES[rec.id].label} · ${rec.reason}</small></label>`);
  const sel = panel.querySelector('#qualitySelect');
  const sync = () => { sel.value = quality.manual || 'auto'; };
  sync();
  const prev = quality.onchange;
  quality.onchange = id => { prev?.(id); sync(); }; // también si el perfil cambia desde otro lugar
  sel.onchange = () => quality.choose(sel.value);
}
