// Media Luna · visor PlayCanvas (Fases 4–5 de la migración)
// ------------------------------------------------------------------------
// Lee EXCLUSIVAMENTE Media Luna World Data (../world/medialuna/), el formato
// independiente del motor: no depende del código Three.js del mapa actual.
//
// Rendimiento (objetivo: que la Mac no encienda ventiladores al diseñar):
//  · Render bajo demanda: sólo se dibuja un cuadro cuando la cámara o la
//    escena cambian. Con la vista quieta, la GPU queda en reposo.
//  · Límite de FPS configurable (30 / 60 / sin límite).
//  · Instancing: cada variante de cada especie se dibuja con UNA llamada
//    para todos sus ejemplares (y las hojas instanciadas, una por árbol).
//  · Pausa automática cuando la pestaña no está visible (requestAnimationFrame).
//  · Resolución configurable y sombras activables.
import * as pc from 'playcanvas';
import { MeshoptDecoder } from '../meshopt_decoder.module.js';
import { CameraControls } from './vendor/camera-controls.mjs';

const WORLD = '../world/medialuna/';
const $ = s => document.querySelector(s);
const params = new URLSearchParams(location.search);
const settings = {
  fpsCap: +(params.get('fps') ?? 60),            // 0 = sin límite
  pixelRatio: +(params.get('pr') ?? Math.min(devicePixelRatio, 1.5)),
  shadows: params.get('shadows') !== '0',
  onDemand: params.get('ondemand') !== '0',
};

// ---------------------------------------------------------------- motor
const canvas = $('#app');
const device = await pc.createGraphicsDevice(canvas, { deviceTypes: [pc.DEVICETYPE_WEBGL2], antialias: true, powerPreference: 'high-performance' });
device.maxPixelRatio = settings.pixelRatio;
const options = new pc.AppOptions();
options.graphicsDevice = device;
options.mouse = new pc.Mouse(canvas);
options.touch = new pc.TouchDevice(canvas);
options.keyboard = new pc.Keyboard(window);
options.componentSystems = [pc.RenderComponentSystem, pc.CameraComponentSystem, pc.LightComponentSystem, pc.ScriptComponentSystem];
options.resourceHandlers = [pc.TextureHandler, pc.ContainerHandler, pc.ScriptHandler];
options.batchManager = pc.BatchManager;
const app = new pc.AppBase(canvas);
app.init(options);
app.setCanvasFillMode(pc.FILLMODE_FILL_WINDOW);
app.setCanvasResolution(pc.RESOLUTION_AUTO);
window.addEventListener('resize', () => { app.resizeCanvas(); dirty(); });
pc.meshoptInitialize({ decoder: MeshoptDecoder });
app.start();

// Render bajo demanda con límite de FPS.
app.autoRender = !settings.onDemand;
let needsFrame = 2, lastRender = 0, framesRendered = 0;
const dirty = (n = 2) => { needsFrame = Math.max(needsFrame, n); };
app.on('update', () => {
  if (app.autoRender) return;
  const now = performance.now();
  const minGap = settings.fpsCap ? 1000 / settings.fpsCap - 1 : 0;
  if (needsFrame > 0 && now - lastRender >= minGap) {
    app.renderNextFrame = true;
    needsFrame--;
    lastRender = now;
  }
});
// 'framerender' se emite en cada cuadro aunque no se dibuje: se cuenta el
// dibujo real envolviendo app.render().
const renderOriginal = app.render.bind(app);
app.render = () => { framesRendered++; renderOriginal(); };

// ---------------------------------------------------------------- escena
app.scene.ambientLight = new pc.Color(0.42, 0.44, 0.42);
app.scene.exposure = 1.05;
app.scene.fog.type = pc.FOG_LINEAR;
app.scene.fog.color = new pc.Color(0.80, 0.85, 0.84);
app.scene.fog.start = 700;
app.scene.fog.end = 2400;

const sun = new pc.Entity('sol');
sun.addComponent('light', {
  type: 'directional', color: new pc.Color(1, 0.95, 0.86), intensity: 1.6,
  castShadows: settings.shadows, shadowDistance: 420, shadowResolution: 2048, numCascades: 2,
  shadowBias: 0.25, normalOffsetBias: 0.05, shadowType: pc.SHADOW_PCF3_32F,
});
sun.setEulerAngles(48, 32, 0);
app.root.addChild(sun);

const camera = new pc.Entity('camara');
camera.addComponent('camera', { clearColor: new pc.Color(0.80, 0.85, 0.84), farClip: 4000, nearClip: 0.5, fov: 42 });
app.root.addChild(camera);

// ---------------------------------------------------------------- datos
const getJSON = p => fetch(WORLD + p).then(r => { if (!r.ok) throw Error(`${p}: ${r.status}`); return r.json(); });
const t0 = performance.now();
const [world, objects, catalog, heightmap, env] = await Promise.all(
  ['world.json', 'objects.json', 'catalog.json', 'terrain/heightmap.json', 'environment.json'].map(getJSON));

// ---------------------------------------------------------------- terreno
const H = heightmap, { x0, x1, z0, z1 } = H.bounds;
function heightAt(x, z) {
  const fx = pc.math.clamp((x - x0) / (x1 - x0) * (H.NX - 1), 0, H.NX - 1), fz = pc.math.clamp((z - z0) / (z1 - z0) * (H.NZ - 1), 0, H.NZ - 1);
  const ix = Math.min(H.NX - 2, Math.floor(fx)), iz = Math.min(H.NZ - 2, Math.floor(fz)), tx = fx - ix, tz = fz - iz;
  const e = (i, j) => H.elev[j * H.NX + i];
  return (e(ix, iz) * (1 - tx) + e(ix + 1, iz) * tx) * (1 - tz) + (e(ix, iz + 1) * (1 - tx) + e(ix + 1, iz + 1) * tx) * tz - (H.elevBase ?? 0);
}
{
  // Malla a 2× la resolución INEGI (interpolación bilineal) para suavizar luz.
  const SX = (H.NX - 1) * 2 + 1, SZ = (H.NZ - 1) * 2 + 1;
  const positions = [], uvs = [], indices = [];
  for (let j = 0; j < SZ; j++) for (let i = 0; i < SX; i++) {
    const u = i / (SX - 1), v = j / (SZ - 1), x = x0 + u * (x1 - x0), z = z0 + v * (z1 - z0);
    positions.push(x, heightAt(x, z), z);
    uvs.push(u, 1 - v);
  }
  for (let j = 0; j < SZ - 1; j++) for (let i = 0; i < SX - 1; i++) {
    const a = j * SX + i, b = a + 1, c = a + SX, d = c + 1;
    indices.push(a, c, b, b, c, d);
  }
  const mesh = new pc.Mesh(device);
  mesh.setPositions(positions);
  mesh.setUvs(0, uvs);
  mesh.setIndices(indices);
  mesh.setNormals(pc.calculateNormals(positions, indices));
  mesh.update(pc.PRIMITIVE_TRIANGLES);
  const mat = new pc.StandardMaterial();
  mat.diffuse = new pc.Color(1, 1, 1);
  mat.gloss = 0.08;
  mat.metalness = 0;
  mat.useMetalness = true;
  const tex = await loadTexture(WORLD + 'terrain/albedo.png');
  tex.anisotropy = 8;
  mat.diffuseMap = tex;
  mat.update();
  const terrain = new pc.Entity('terreno');
  terrain.addComponent('render', { meshInstances: [new pc.MeshInstance(mesh, mat)], castShadows: false, receiveShadows: true });
  app.root.addChild(terrain);
}
function loadTexture(url) {
  return new Promise((ok, fail) => {
    const asset = new pc.Asset(url, 'texture', { url }, { srgb: true });
    asset.on('load', () => ok(asset.resource));
    asset.on('error', fail);
    app.assets.add(asset);
    app.assets.load(asset);
  });
}
function loadContainer(url) {
  return new Promise((ok, fail) => {
    const asset = new pc.Asset(url, 'container', { url });
    asset.on('load', () => ok(asset.resource));
    asset.on('error', e => fail(Error(`${url}: ${e}`)));
    app.assets.add(asset);
    app.assets.load(asset);
  });
}

// ---------------------------------------------------------------- objetos
const mat4 = (pos, q, s) => new pc.Mat4().setTRS(new pc.Vec3(...pos), new pc.Quat(...q), new pc.Vec3(...s));
const stats = { instancedDraws: 0, perObjectDraws: 0, objectsPlaced: 0, missing: 0, types: 0 };
const byTypeVariant = new Map();
for (const o of objects) {
  const k = `${o.type}|${o.procedural?.variant ?? 0}`;
  if (!byTypeVariant.has(k)) byTypeVariant.set(k, []);
  byTypeVariant.get(k).push(o);
}
const instancingFormat = pc.VertexFormat.getDefaultInstancingFormat(device);
// Modelos GLB (edificios, vehículos): lote estático; une las piezas que
// comparten material para reducir llamadas de dibujo.
const modulesBatch = app.batcher.addGroup('modelos', false, 400);
const holder = new pc.Entity('vegetacion-y-rancho');
app.root.addChild(holder);

async function placeProcedural(type, entry) {
  const container = await loadContainer(WORLD + entry.file);
  const root = container.instantiateRenderEntity();
  root.syncHierarchy?.();
  for (let n = 0; n < entry.variants.length; n++) {
    const list = byTypeVariant.get(`${type}|${n}`);
    if (!list?.length) continue;
    const variant = root.findByName(`variant-${n}`);
    if (!variant) continue;
    const inv = variant.getWorldTransform().clone().invert();
    const objMats = list.map(o => mat4(o.position, o.rotation.quaternion, o.scale));
    const renders = variant.findComponents('render');
    for (const r of renders) {
      const local = new pc.Mat4().mul2(inv, r.entity.getWorldTransform());
      for (const mi of r.meshInstances) {
        const preInstanced = !!mi.instancingData;
        if (preInstanced) {
          // Hojas ya instanciadas dentro del árbol: un clon por ejemplar que
          // comparte el búfer de instancias (no se duplica memoria).
          for (const m of objMats) {
            const e = new pc.Entity();
            const clone = new pc.MeshInstance(mi.mesh, mi.material);
            clone.setInstancing(mi.instancingData.vertexBuffer, false);
            e.addComponent('render', { meshInstances: [clone], castShadows: true, receiveShadows: true });
            const w = new pc.Mat4().mul2(m, local);
            e.setLocalPosition(w.getTranslation()); e.setLocalRotation(new pc.Quat().setFromMat4(w)); e.setLocalScale(w.getScale());
            holder.addChild(e);
            stats.perObjectDraws++;
          }
        } else {
          // Todas las copias en UNA llamada de dibujo.
          const data = new Float32Array(objMats.length * 16);
          objMats.forEach((m, i) => data.set(new pc.Mat4().mul2(m, local).data, i * 16));
          const vb = new pc.VertexBuffer(device, instancingFormat, objMats.length, { data });
          const inst = new pc.MeshInstance(mi.mesh, mi.material);
          inst.setInstancing(vb, false);
          const e = new pc.Entity();
          e.addComponent('render', { meshInstances: [inst], castShadows: true, receiveShadows: true });
          holder.addChild(e);
          stats.instancedDraws++;
        }
      }
    }
    stats.objectsPlaced += list.length;
  }
  // La raíz del contenedor no se agrega a la escena, pero NO se destruye:
  // destruirla liberaría los búferes de instancias que comparten las hojas.
  stats.types++;
}

async function placeModule(id, entry) {
  const list = byTypeVariant.get(`${id}|0`) || [];
  if (entry.missing || !entry.server) { stats.missing += list.length; return; }
  // ?modbase=… permite probar con una copia local de los modelos (respaldo).
  const url = params.get('modbase') ? params.get('modbase') + id.slice(4) + '.glb' : entry.server;
  const container = await loadContainer(url);
  const nz = entry.normalization;
  for (const o of list) {
    const pivot = new pc.Entity(o.id);
    pivot.setLocalPosition(...o.position);
    pivot.setLocalRotation(new pc.Quat(...o.rotation.quaternion));
    pivot.setLocalScale(...o.scale);
    const wrap = new pc.Entity();
    wrap.setLocalEulerAngles(0, nz.yawDeg, 0);
    wrap.setLocalScale(nz.scale, nz.scale, nz.scale);
    const model = container.instantiateRenderEntity({ castShadows: true, receiveShadows: true, batchGroupId: modulesBatch.id });
    model.setLocalPosition(...nz.offset);
    wrap.addChild(model); pivot.addChild(wrap); holder.addChild(pivot);
    stats.objectsPlaced++;
  }
  stats.types++;
}

const jobs = [
  ...Object.entries(catalog.procedural).map(([t, e]) => placeProcedural(t, e).catch(err => console.error(t, err))),
  ...Object.entries(catalog.modules).map(([t, e]) => placeModule(t, e).catch(err => { console.error(t, err); stats.missing++; })),
];
$('#loading').textContent = `Cargando ${objects.length} elementos…`;
await Promise.all(jobs);
app.batcher.generate();
const loadMs = performance.now() - t0;

// ---------------------------------------------------------------- cámara
// Vista general (la misma del mapa actual). ?vista=guardada usa la última
// cámara guardada en el avance.
const saved = params.get('vista') === 'guardada';
const target = saved ? new pc.Vec3(...env.camera.target) : new pc.Vec3(-16, 59, 171);
const position = saved ? new pc.Vec3(...env.camera.position) : new pc.Vec3(-16, 118, 292);
camera.setPosition(position);
camera.lookAt(target);
camera.addComponent('script');
const controls = camera.script.create(CameraControls, {
  properties: { enableFly: false, groundPan: true, zoomRange: new pc.Vec2(2.5, 1600), pitchRange: new pc.Vec2(-88, -4), rotateSpeed: 0.25, zoomSpeed: 0.0015 },
});
controls.leftButton = 'pan';
controls.middleButton = 'orbit';
controls.rightButton = 'orbit';
// reset() después del primer cuadro: el script se inicializa en ese momento.
app.once('update', () => controls.reset(target, position));
let lastCam = new pc.Mat4();
app.on('update', () => {
  // Suelo: la cámara nunca entra en el relieve.
  const p = camera.getPosition(), floor = heightAt(p.x, p.z) + 1.7;
  if (p.y < floor) camera.setPosition(p.x, floor, p.z);
  // Sólo se redibuja si la cámara se movió de verdad (no por residuos del
  // amortiguamiento): así la GPU descansa con la vista quieta.
  const m = camera.getWorldTransform().data, l = lastCam.data;
  let moved = false;
  for (let i = 0; i < 16; i++) if (Math.abs(m[i] - l[i]) > 1e-4) { moved = true; break; }
  if (moved) { lastCam.set(m); dirty(); }
});

$('#loading').hidden = true;
dirty(4);

// ---------------------------------------------------------------- panel
const drawCallsNow = () => device._drawCallsPerFrame ?? null;
let lastFrames = 0, lastT = performance.now(), fps = 0, drawCalls = 0;
app.on('frameend', () => { const d = drawCallsNow(); if (d) drawCalls = d; });
const hud = $('#hud');
function renderHud() {
  const now = performance.now();
  fps = (framesRendered - lastFrames) * 1000 / (now - lastT); lastFrames = framesRendered; lastT = now;
  hud.innerHTML = `<b>PERFORMANCE LAB · PlayCanvas</b><br>
cuadros dibujados/s <b>${fps.toFixed(0)}</b> ${settings.onDemand ? '(bajo demanda)' : ''}<br>
draw calls <b>${drawCalls || '—'}</b><br>
objetos <b>${stats.objectsPlaced}</b> / ${objects.length}${stats.missing ? ` · <span class="e">${stats.missing} sin modelo</span>` : ''}<br>
lotes instanciados <b>${stats.instancedDraws}</b> · por ejemplar <b>${stats.perObjectDraws}</b><br>
carga <b>${(loadMs / 1000).toFixed(1)} s</b> · resolución <b>${device.width}×${device.height}</b>
<label>Límite FPS <select id="fpsCap">${[30, 60, 0].map(v => `<option value="${v}" ${v === settings.fpsCap ? 'selected' : ''}>${v || 'sin límite'}</option>`).join('')}</select></label>
<label>Resolución <select id="pr">${[0.75, 1, 1.5, 2].map(v => `<option ${v === settings.pixelRatio ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
<label>Sombras <input type="checkbox" id="shadows" ${settings.shadows ? 'checked' : ''}></label>
<label>Render bajo demanda <input type="checkbox" id="ondemand" ${settings.onDemand ? 'checked' : ''}></label>
<label>Vista de máxima calidad <input type="checkbox" id="maxq" ${settings.max ? 'checked' : ''}></label>`;
  $('#fpsCap').onchange = e => { settings.fpsCap = +e.target.value; dirty(); };
  $('#pr').onchange = e => { settings.pixelRatio = +e.target.value; device.maxPixelRatio = settings.pixelRatio; app.resizeCanvas(); dirty(); };
  $('#shadows').onchange = e => { settings.shadows = e.target.checked; sun.light.castShadows = settings.shadows; dirty(); };
  $('#ondemand').onchange = e => { settings.onDemand = e.target.checked; app.autoRender = !settings.onDemand; dirty(); };
  // Previsualización de máxima calidad: resolución nativa, sombras 4096 y
  // sin límite de FPS. Al desactivarla vuelve a la configuración de trabajo.
  $('#maxq').onchange = e => {
    settings.max = e.target.checked;
    device.maxPixelRatio = settings.max ? devicePixelRatio : settings.pixelRatio;
    sun.light.shadowResolution = settings.max ? 4096 : 2048;
    sun.light.castShadows = settings.max || settings.shadows;
    app.resizeCanvas(); dirty(3);
  };
}
setInterval(() => { if (!hud.matches(':hover')) renderHud(); }, 1000);
renderHud();
globalThis.__mlpc = { app, stats, settings, world, loadMs, camera, controls, heightAt, framesRendered: () => framesRendered, drawCalls: () => drawCalls };
