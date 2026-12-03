// TO.DO Landscape Engine · Perfiles gráficos adaptativos
// ------------------------------------------------------------------------
// Cuatro perfiles (ULTRA, HIGH, BALANCED, MOBILE). BALANCED reproduce
// exactamente el comportamiento anterior a esta rama, para que el perfil
// por defecto no cambie la imagen que ya estaba aprobada.
//
// La elección manual del visitante se guarda en localStorage: es una
// preferencia del dispositivo, no un dato del proyecto.
import * as T from 'three';

export const PROFILES = {
  ultra: {
    label: 'ULTRA', note: 'Tarjeta gráfica dedicada',
    pixel: { moving: 1.5, idle: 2 }, dynamicFloor: 1,
    shadowMap: 4096, shadowType: T.PCFSoftShadowMap,
    streamBias: 1, streamMax: 4,
    budget: { drawCalls: 2500, triangles: 6e6 },
  },
  high: {
    label: 'HIGH', note: 'Laptop o PC de buenas prestaciones',
    pixel: { moving: 1.25, idle: 1.5 }, dynamicFloor: 0.9,
    shadowMap: 2048, shadowType: T.PCFSoftShadowMap,
    streamBias: 0, streamMax: 3,
    budget: { drawCalls: 1500, triangles: 3e6 },
  },
  balanced: {
    label: 'BALANCED', note: 'Equipo convencional (comportamiento original)',
    pixel: { moving: 1, idle: 1.25 }, dynamicFloor: 0.8,
    shadowMap: 1024, shadowType: T.PCFSoftShadowMap,
    streamBias: 0, streamMax: 3,
    budget: { drawCalls: 800, triangles: 1.5e6 },
  },
  mobile: {
    label: 'MOBILE', note: 'Teléfonos y tablets',
    pixel: { moving: 0.85, idle: 1.1 }, dynamicFloor: 0.6,
    shadowMap: 1024, shadowType: T.PCFShadowMap,
    // Teléfonos: sólo el sector cercano y se descarga lo que queda fuera.
    streamBias: 0, streamMax: 1, unloadMargin: 0, maxLoaded: 350,
    budget: { drawCalls: 300, triangles: 6e5 },
  },
};
export const ORDER = ['ultra', 'high', 'balanced', 'mobile'];
const KEY = 'ml-quality-profile';

// Detección: sólo señales que el navegador expone. Se informa el motivo
// para que el diseñador vea por qué se recomendó un perfil.
export function detectProfile(renderer) {
  const gl = renderer.getContext();
  let gpu = '';
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    gpu = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  } catch { /* algunos navegadores ocultan el GPU */ }
  const ua = navigator.userAgent || '';
  const coarse = matchMedia?.('(pointer: coarse)').matches;
  const small = Math.min(screen.width, screen.height) < 900;
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (coarse && small) ||
    (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1); // iPadOS
  const memory = navigator.deviceMemory || null, cores = navigator.hardwareConcurrency || null;
  const software = /swiftshader|llvmpipe|software|basic render/i.test(gpu);
  const discrete = /nvidia|geforce|rtx|gtx|quadro|radeon\s?(rx|pro)|\brx\s?\d{3,4}|apple m\d\s?(pro|max|ultra)/i.test(gpu);
  const capable = /apple m\d|intel.*(arc|iris xe)|radeon/i.test(gpu);
  const facts = { gpu: gpu || 'no disponible', memoryGB: memory, cores, mobile, software,
    maxTexture: renderer.capabilities.maxTextureSize };
  let id = 'balanced', reason = 'Equipo sin señales de GPU dedicada';
  if (software) { id = 'mobile'; reason = 'Render por software (sin aceleración gráfica)'; }
  else if (mobile) { id = 'mobile'; reason = 'Dispositivo táctil o móvil'; }
  else if (discrete && (memory ?? 8) >= 8 && (cores ?? 8) >= 8) { id = 'ultra'; reason = 'GPU dedicada, ≥8 GB y ≥8 núcleos'; }
  else if (discrete || capable) { id = 'high'; reason = 'GPU de buenas prestaciones'; }
  return { id, reason, facts };
}

export class QualityController {
  constructor({ renderer, scene, sun, streaming, adaptiveResolution }) {
    Object.assign(this, { renderer, scene, sun, streaming, adaptiveResolution });
    this.detected = detectProfile(renderer);
    let saved = null;
    try { saved = localStorage.getItem(KEY); } catch { /* modo privado */ }
    this.manual = PROFILES[saved] ? saved : null;
    this.id = null;
    this.frameTimes = [];
    this.lastAdjust = performance.now();
    this.apply(this.manual || this.detected.id);
  }
  get profile() { return PROFILES[this.id]; }
  choose(id) {
    if (id === 'auto') {
      this.manual = null;
      try { localStorage.removeItem(KEY); } catch { /* sin almacenamiento */ }
      this.apply(this.detected.id);
      return;
    }
    if (!PROFILES[id]) return;
    this.manual = id;
    try { localStorage.setItem(KEY, id); } catch { /* sin almacenamiento */ }
    this.apply(id);
  }
  apply(id) {
    const p = PROFILES[id], prev = this.id && PROFILES[this.id];
    this.id = id;
    const ar = this.adaptiveResolution;
    ar.caps = { ...p.pixel };
    ar.scale = 1;
    ar.current = 0; // obliga a reaplicar el pixel ratio en el siguiente cuadro
    this.streaming.radiusBias = p.streamBias;
    this.streaming.radiusMax = p.streamMax;
    this.streaming.unloadMargin = p.unloadMargin ?? 1;
    this.streaming.maxLoaded = p.maxLoaded ?? null; // tope de elementos cargados (los más cercanos primero)
    this.streaming.last = '';
    const shadow = this.sun.shadow;
    if (shadow.mapSize.x !== p.shadowMap) {
      shadow.mapSize.set(p.shadowMap, p.shadowMap);
      shadow.map?.dispose();
      shadow.map = null;
    }
    if (!prev || prev.shadowType !== p.shadowType) {
      this.renderer.shadowMap.type = p.shadowType;
      if (prev) this.scene.traverse(o => {
        if (!o.material) return;
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) m.needsUpdate = true;
      });
    }
    this.renderer.shadowMap.needsUpdate = true;
    document.documentElement.dataset.quality = id;
    this.onchange?.(id);
  }
  // Resolución dinámica: llamada una vez por cuadro con el delta medido.
  // Reduce la escala sólo si la mediana supera 40 ms durante ~2 s y la
  // recupera cuando baja de 24 ms. ULTRA no reduce (dynamicFloor = 1).
  tick(deltaMs) {
    if (!(deltaMs > 0 && deltaMs < 1000) || document.hidden) return;
    const f = this.frameTimes;
    f.push(deltaMs);
    if (f.length > 60) f.shift();
    const now = performance.now();
    if (f.length < 60 || now - this.lastAdjust < 2000) return;
    const median = [...f].sort((a, b) => a - b)[30];
    const ar = this.adaptiveResolution, floor = this.profile.dynamicFloor;
    if (median > 40 && ar.scale > floor) ar.scale = Math.max(floor, +(ar.scale - 0.1).toFixed(2));
    else if (median < 24 && ar.scale < 1) ar.scale = Math.min(1, +(ar.scale + 0.1).toFixed(2));
    else return;
    this.lastAdjust = now;
  }
}
