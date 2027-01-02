import { readPreview } from './local-draft.js?v=20270101-3';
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
import { createWorld, loadObjects, masksFor } from './world-scene.js?v=20270102-3';
import { createContextToggle, RURAL_CONTEXT_LAYER } from './rural-context.js';
import { mountRain } from './rain.js?v=20261206-3';
import { createLighting } from './lighting.js?v=20270101-24';

import { mountStoryVisitor, storyData } from './story.js?v=20270101-20';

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
options.componentSystems = [pc.RenderComponentSystem, pc.CameraComponentSystem, pc.LightComponentSystem, pc.ScriptComponentSystem, pc.AnimComponentSystem];
options.resourceHandlers = [pc.TextureHandler, pc.ContainerHandler, pc.ScriptHandler, pc.AnimationHandler];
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
app.scene.fog.type = pc.FOG_LINEAR;
app.scene.fog.color = new pc.Color(0.80, 0.85, 0.84);
app.scene.fog.start = 245;
app.scene.fog.end = 820;


const camera = new pc.Entity('camara');
camera.addComponent('camera', { clearColor: new pc.Color(0.80, 0.85, 0.84), farClip: 4000, nearClip: 0.5, fov: 42 });
app.root.addChild(camera);

// ---------------------------------------------------------------- datos
// El visualizador del cliente muestra sólo lo PUBLICADO (api/world.php).
const t0 = performance.now();
const previewMode = params.get('preview') === 'local';
let preview = null, loaded, masksUrls;
try {
  if (previewMode) {
    preview = await readPreview();
    if (!Array.isArray(preview?.data?.objects) || !preview.masks) throw Error('Abre la vista previa desde el editor para ver el borrador actual.');
    loaded = {objects:preview.data.objects,source:'vista previa local',meta:preview.data};
    masksUrls = null;
  } else [loaded,masksUrls] = await Promise.all([loadObjects(WORLD,'published','../api/'),masksFor('published','../api/')]);
} catch(error) {
  const overlay=$('#loading');overlay.replaceChildren();
  const message=document.createElement('p');message.textContent=`No se pudo cargar el mapa. ${error.message}`;
  const retry=document.createElement('button');retry.textContent='Reintentar';retry.onclick=()=>location.reload();
  const editor=document.createElement('a');editor.href='./editor.html?v=20270101-3';editor.textContent='Volver al editor';
  overlay.append(message,retry,editor);throw error;
}
const {objects,source,meta}=loaded;
$('#loading').textContent = `Cargando ${objects.length} elementos…`;
const W = await createWorld(app, { worldBase: WORLD, objects, masksUrls, localMasks:preview?.masks, batchModules:false, animateRoutes: true, windSettings: meta?.environment?.wind || meta?.wind, requestWindFrame: () => dirty(1), modbase: params.get('modbase'),
  onProgress: f => { $('#loading').textContent = `Cargando ${objects.length} elementos… ${Math.round(f * 100)} %`; } }).catch(error => {
  const overlay=$('#loading');overlay.textContent=`No se pudo cargar la escena. ${error.message}`;
  const retry=document.createElement('button');retry.textContent='Reintentar';retry.onclick=()=>location.reload();overlay.append(retry);throw error;
});
const { heightAt, env } = W;
if(preview){
  for(const layer of preview.hiddenLayers||[]) W.setLayerVisible(layer,false);
  const badge=document.createElement('span');badge.className='preview-badge';badge.textContent='Vista previa del borrador';document.querySelector('header').append(badge);
  const published=document.createElement('a');published.href='./';published.textContent='Ver publicado';document.querySelector('header').append(published);
}
if (objects.some(o => o.layer === RURAL_CONTEXT_LAYER)) {
  const toggle = createContextToggle(() => W.isLayerVisible(RURAL_CONTEXT_LAYER), visible => {
    W.setLayerVisible(RURAL_CONTEXT_LAYER, visible);
    dirty(2);
  });
  document.querySelector('header').append(toggle.button);
}
mountRain(canvas, (meta?.environment || env.environment)?.rain, () => W.wind.speed);
// Sol según la hora publicada (o la hora real del rancho) y lámparas.
// ?hora=21 fuerza una hora para revisar la noche.
const lighting = createLighting(app, { camera, catalog: W.catalog, settings: params.has('hora') ? { realTime: false, hour: +params.get('hora') } : (meta?.environment || env.environment), onChange: () => dirty(3) });
lighting.sync(W.records.values());
const sun = lighting.sun;
sun.light.castShadows = settings.shadows;
sun.light.shadowResolution = 4096;
const world = { source };
const stats = { get objectsPlaced() { return W.stats.objects; }, get missing() { return W.stats.missing; }, get instancedDraws() { return W.stats.batches; }, perObjectDraws: 0 };
const loadMs = performance.now() - t0;

// ---------------------------------------------------------------- cámara
// Encuadre de llegada al rancho. ?vista=guardada usa la última
// cámara guardada en el avance.
const saved = params.get('vista') === 'guardada';
const target = preview?.camera ? new pc.Vec3(...preview.camera.target) : saved ? new pc.Vec3(...env.camera.target) : new pc.Vec3(-16, 59, 171);
const position = preview?.camera ? new pc.Vec3(...preview.camera.position) : saved ? new pc.Vec3(...env.camera.position) : new pc.Vec3(-16, 81, 247);
camera.setPosition(position);
camera.lookAt(target);
camera.addComponent('script');
const controls = camera.script.create(CameraControls, {
  properties: { enableFly: true, groundPan: true, moveSpeed: 24, moveFastSpeed: 48, moveDamping: 0.92, rotateDamping: 0.9, zoomDamping: 0.9, zoomRange: new pc.Vec2(2.5, 1600), pitchRange: new pc.Vec2(-88, -4), rotateSpeed: 0.25, zoomSpeed: 0.0015 },
});
controls.leftButton = 'pan';
controls.middleButton = 'pan';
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

mountStoryVisitor(app, camera, canvas, controls, storyData(meta?.storytelling), W.records, dirty, W.catalog, heightAt);
$('#loading').hidden = true;
if(W.stats.missing){const notice=document.createElement('span');notice.className='preview-badge';notice.textContent=`${W.stats.missing} elementos no pudieron cargarse`;document.querySelector('header').append(notice);}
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
lotes instanciados <b>${stats.instancedDraws}</b> · datos: <b>${world.source}</b><br>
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
    sun.light.shadowResolution = 4096;
    sun.light.castShadows = settings.max || settings.shadows;
    app.resizeCanvas(); dirty(3);
  };
}
if (params.get('debug') === '1') {
  hud.hidden = false;
  setInterval(() => { if (!hud.matches(':hover')) renderHud(); }, 1000);
  renderHud();
}
globalThis.__mlpc = { app, stats, settings, world, W, wind: W.wind, routePlayers: W.routePlayers, loadMs, camera, controls, heightAt, framesRendered: () => framesRendered, drawCalls: () => drawCalls };
