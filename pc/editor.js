import { readDraft, writeDraft, writePreview } from './local-draft.js?v=20270101-3';
// Media Luna · Editor PlayCanvas (Fase 6 de la migración)
// ------------------------------------------------------------------------
// Construido con piezas de los repositorios oficiales de PlayCanvas que
// funcionan sin la nube de PlayCanvas (todas MIT, vendorizadas en pc/vendor):
//   · playcanvas (engine): render, gizmos de traslación/rotación/escala,
//     controles de cámara, lotes estáticos e instancing
//   · @playcanvas/pcui: paneles, inspector, botones, campos
//   · @playcanvas/observer: historial de deshacer/rehacer (History)
// Guarda en el servidor como BORRADOR (api/world.php) y publica cuando tú
// decides; el visualizador del cliente sólo muestra lo publicado.
import * as pc from 'playcanvas';
import { flightAltitude } from './animated-characters.js?v=20270101-20';
import { Panel, Button, Label, LabelGroup, VectorInput, NumericInput, TextInput, BooleanInput, Container, SelectInput } from '@playcanvas/pcui';
import { History } from '@playcanvas/observer';
import './vendor/pcui-styles.mjs';
import { MeshoptDecoder } from '../meshopt_decoder.module.js';
import { CameraControls } from './vendor/camera-controls.mjs';
import { mountShareButton } from './share-link.js?v=20270101-1';
import { createWorld, loadObjects, masksFor, eulerToQuat, quatToEuler } from './world-scene.js?v=20270102-5';
import { modelBounds, moduleEntry, thumbnailFile } from './catalog-assets.js?v=20270101-20';
import { mountMarkers, storyData } from './story.js?v=20270101-20';
import { MAX_WIND } from './wind.js';
import { inspectGLB } from '../module-format.js';
import { createContextToggle, RURAL_CONTEXT_LAYER } from './rural-context.js';
import { mountRain } from './rain.js?v=20261206-3';
import { createLighting } from './lighting.js?v=20270101-24';
import TOOL_FILES from './tools/index.js?v=20270101-24';

const WORLD = '../world/medialuna/';
const API = '../api/world.php';
const $ = s => document.querySelector(s);
const params = new URLSearchParams(location.search);

// ======================================================================= motor
const canvas = $('#app');
const device = await pc.createGraphicsDevice(canvas, { deviceTypes: [pc.DEVICETYPE_WEBGL2], antialias: true });
device.maxPixelRatio = Math.min(devicePixelRatio, 1.5);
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
app.setCanvasFillMode(pc.FILLMODE_NONE);
app.setCanvasResolution(pc.RESOLUTION_AUTO);
const fit = () => { const r = $('#view').getBoundingClientRect(); app.resizeCanvas(r.width, r.height); dirty(); };
new ResizeObserver(fit).observe($('#view'));
pc.meshoptInitialize({ decoder: MeshoptDecoder });
app.start();

// Render bajo demanda: el editor sólo dibuja cuando algo cambia.
app.autoRender = false;
let needs = 3;
const dirty = (n = 2) => { needs = Math.max(needs, n); };
// Agua y viento redibujan toda la escena 20 veces por segundo: se detienen si
// nadie usa el editor durante 30 s o si la ventana no está en primer plano.
let lastInput = performance.now();
for (const type of ['pointerdown', 'pointermove', 'wheel', 'keydown'])
  window.addEventListener(type, () => { lastInput = performance.now(); }, { passive: true, capture: true });
app.on('update', () => { app.ambientPaused = performance.now() - lastInput > 30000 || !document.hasFocus(); });
app.on('update', () => { if (needs > 0) { app.renderNextFrame = true; needs--; } });

app.scene.fog.type = pc.FOG_LINEAR;
app.scene.fog.color = new pc.Color(0.80, 0.85, 0.84);
app.scene.fog.start = 245; app.scene.fog.end = 820;
const camera = new pc.Entity('camara');
camera.addComponent('camera', { clearColor: new pc.Color(0.80, 0.85, 0.84), farClip: 4000, nearClip: 0.5, fov: 42 });
app.root.addChild(camera);

// ======================================================================= datos
const backup = await readDraft().catch(() => null);
const [serverDraft, masksUrls] = !navigator.onLine && backup ? [{source:'repositorio'},null] : await Promise.all([
  loadObjects(WORLD,'draft','../api/'), masksFor('draft','../api/'),
]).catch(error=>{if(backup)return [{source:'repositorio'},null];throw error;});
const restored = backup && (backup.pending || serverDraft.source === 'repositorio') ? backup : null;
const loaded = restored ? { objects: restored.data.objects, meta: restored.data, source: 'local' } : serverDraft;
let objects = loaded.objects.map(o => structuredClone(o));
$('#loading').textContent = `Cargando ${objects.length} elementos…`;
const story = storyData(loaded.meta?.storytelling);
const W = await createWorld(app, { worldBase: WORLD, objects, masksUrls, localMasks: restored?.masks, batchModules: false, windSettings: loaded.meta?.environment?.wind || loaded.meta?.wind, requestWindFrame: () => dirty(1), modbase: params.get('modbase') });
const { catalog, heightAt, records } = W;
// Sol, cielo y lámparas (la hora se guarda con el borrador).
let updateClimate = () => {};
const lighting = createLighting(app, {
  camera, catalog: W.catalog, settings: loaded.meta?.environment || W.env.environment,
  onChange: () => { dirty(3); updateClimate(); },
});
const rain = mountRain(canvas, (loaded.meta?.environment || W.env.environment)?.rain, () => W.wind.speed);
const climateSettings = () => ({ ...lighting.serialize(), rain: rain.mode });
let savedClimate = climateSettings();
lighting.sync(records.values());
const sun = lighting.sun;
let nextLegacyId = Math.max(0, ...objects.map(o => o.legacyId || 0)) + 1;

// ======================================================================= cámara
const home = { target: new pc.Vec3(-16, 59, 171), position: new pc.Vec3(-16, 118, 292) };
camera.setPosition(home.position);
camera.lookAt(home.target);
camera.addComponent('script');
const controls = camera.script.create(CameraControls, {
  properties: { enableFly: false, groundPan: true, zoomRange: new pc.Vec2(2.5, 1600), pitchRange: new pc.Vec2(-88, -4), rotateSpeed: 0.25, zoomSpeed: 0.0015 },
});
controls.leftButton = 'pan'; controls.middleButton = 'pan'; controls.rightButton = 'orbit';
// Tras una actualización se vuelve a la misma vista (ver prepareReload).
let resumed = null;
try { resumed = JSON.parse(sessionStorage.getItem('ml-resume')); sessionStorage.removeItem('ml-resume'); } catch {}
app.once('update', () => resumed
  ? controls.reset(new pc.Vec3(...resumed.target), new pc.Vec3(...resumed.position))
  : controls.reset(home.target, home.position));
const lastCam = new pc.Mat4();
app.on('update', () => {
  const p = camera.getPosition(), floor = heightAt(p.x, p.z) + 1.7;
  if (p.y < floor) camera.setPosition(p.x, floor, p.z);
  const m = camera.getWorldTransform().data, l = lastCam.data;
  for (let i = 0; i < 16; i++) if (Math.abs(m[i] - l[i]) > 1e-4) { lastCam.set(m); dirty(); break; }
});

// ======================================================================= gizmos
const gizmoLayer = pc.Gizmo.createLayer(app);
const gizmos = {
  move: new pc.TranslateGizmo(camera.camera, gizmoLayer),
  rotate: new pc.RotateGizmo(camera.camera, gizmoLayer),
  scale: new pc.ScaleGizmo(camera.camera, gizmoLayer),
};
let gizmoBusy = false;
for (const g of Object.values(gizmos)) {
  g.size = 1.4;
  g.coordSpace = 'world';
  g.on('render:update', () => dirty());
  // 'pointer:down' se emite en cualquier clic del lienzo; sólo un arrastre
  // sobre el gizmo empieza una transformación.
  g.on('transform:start', () => { gizmoBusy = true; controls.enabled = false; beginTransform(); });
  g.on('transform:move', delta => {
    if (g === gizmos.move) {
      if (delta?.lengthSq()) verticalMove = !!delta.y && Math.hypot(delta.x,delta.z) < 1e-7;
      if (!verticalMove) previewGroundSnap();
      else for (const previous of transformBefore || []) {
        const entity = selection.get(previous.id);
        if (entity) W.fitStructure(entity, {...previous, manualHeight:true});
      }
    }
    dirty();
    refreshInspector();
  });
  g.on('transform:end', () => { endTransform(g === gizmos.move); controls.enabled = true; setTimeout(() => { gizmoBusy = false; }, 50); });
}
if (gizmos.scale.uniform !== undefined) gizmos.scale.uniform = true;
let tool = 'select';
const tools = [];

// ======================================================================= selección
const selection = new Map(); // id -> pivot (entidad levantada)
const selHolder = new pc.Entity('seleccion');
app.root.addChild(selHolder);

function setSelection(ids, compact = false) {
  finishGroupScale();
  // Devolver al lote lo que deja de estar seleccionado.
  const keep = new Set(ids);
  const leaving = [...selection.keys()].filter(id => !keep.has(id));
  for (const id of leaving) {
    if (!moduleEntityOf(id)) selection.get(id)?.destroy();
    selection.delete(id);
  }
  W.drop(leaving.filter(id => !moduleEntityOf(id)));
  const entering = ids.filter(id => records.has(id) && (!selection.has(id) || (!compact && selection.get(id) === null)));
  const remainingPreviews = Math.max(0, 24 - [...selection.values()].filter(Boolean).length);
  const lifted = compact ? entering.slice(0, remainingPreviews) : entering;
  W.lift(lifted);
  const highlighted = new Set(lifted);
  for (const id of entering) {
    const o = records.get(id);
    const e = !moduleEntityOf(id) && highlighted.has(id) ? W.standaloneEntity(o) : null;
    if (e) { e.enabled = !hiddenLayers.has(o.layer); selHolder.addChild(e); }
    selection.set(id, e || moduleEntityOf(id) || null);
  }
  attachGizmo();
  resetGroupScale();
  refreshSelectedModel();
  if (!library.hidden) revealSelectedInCatalog();
  refreshInspector();
  for (const t of tools) t.onSelection?.(ctx, ids);
  dirty();
}
function moduleEntityOf(id) { return W.moduleEntityOf(id); }
function attachGizmo() {
  for (const g of Object.values(gizmos)) g.detach();
  const nodes = [...selection.values()].filter(entity => entity?.enabled);
  if (tool === 'scale' && selection.size > 1) return;
  if (nodes.length && gizmos[tool]) gizmos[tool].attach(nodes);
}
const axes = [
  ['X', pc.Vec3.RIGHT, '#ff7573', new pc.Color(1, 0.23, 0.21)],
  ['Y', pc.Vec3.UP, '#a9ee87', new pc.Color(0.43, 0.87, 0.27)],
  ['Z', pc.Vec3.FORWARD.clone().mulScalar(-1), '#83bbff', new pc.Color(0.28, 0.57, 1)],
].map(([name, vector, textColor, color]) => {
  const label = document.createElement('span');
  label.textContent = name;
  label.style.color = textColor;
  label.hidden = true;
  $('#axis-labels').append(label);
  return { vector, color, label };
});
const selectionColor = new pc.Color(1, 0.83, 0.36);
const boxEdges = [[0,1],[0,2],[0,4],[1,3],[1,5],[2,3],[2,6],[3,7],[4,5],[4,6],[5,7],[6,7]];
app.on('prerender', () => {
  const visible = [...selection.values()].filter(entity => entity?.enabled);
  const pivot = visible[0]?.getPosition();
  for (const { vector, color, label } of axes) {
    label.hidden = true;
    if (!pivot) continue;
    const size = Math.max(0.6, camera.getPosition().distance(pivot) * 0.09);
    const end = pivot.clone().add(vector.clone().mulScalar(size));
    if (tool === 'select') app.drawLine(pivot, end, color, false);
    const point = camera.camera.worldToScreen(end);
    if (point.z <= 0) continue;
    label.hidden = false;
    label.style.transform = `translate(${point.x}px,${point.y}px)`;
  }
  for (const entity of visible.slice(0, 32)) {
    const bounds = modelBounds(entity);
    if (!bounds) continue;
    const lo = bounds.getMin(), hi = bounds.getMax();
    const points = Array.from({ length: 8 }, (_, i) =>
      new pc.Vec3(i & 1 ? hi.x : lo.x, i & 2 ? hi.y : lo.y, i & 4 ? hi.z : lo.z));
    for (const [a, b] of boxEdges) app.drawLine(points[a], points[b], selectionColor, false);
  }
});
let activeTool = null; // herramienta personalizada activa (pc/tools)
function setTool(t, keepPlacement = false) {
  finishGroupScale();
  placementRevision++;
  rowStart = null;
  const custom = tools.find(x => x.id === t) || null;
  if (activeTool && activeTool !== custom) { activeTool.deactivate?.(ctx); setSidebar(null); }
  if (!keepPlacement) placing = null;
  if (custom && custom !== activeTool) { placing = null; setSidebar(custom.box.dom); custom.activate?.(ctx); }
  activeTool = custom;
  tool = custom ? 'select' : t;
  if (tool === 'scale' && selection.size > 1) setSidebar(transformButtons.parentElement);
  if (gizmos[tool] && (tool !== 'scale' || selection.size === 1) && [...selection.values()].some(entity => !entity)) setSelection([...selection.keys()]);
  for (const [k, b] of Object.entries(toolButtons)) b.class[k === t ? 'add' : 'remove']('active');
  attachGizmo();
  resetGroupScale();
  $('#mode').textContent = placing ? placementHint() :
    custom ? `${custom.name} · ${custom.help || ''}` :
    { select: 'Seleccionar · clic en un elemento (Mayús suma a la selección)', move: 'Mover · arrastra las flechas o planos', rotate: 'Rotar · arrastra los anillos', scale: selection.size > 1 ? 'Escalar selección · ajusta el deslizador' : 'Escalar · arrastra los cubos' }[t];
  dirty();
}

// Puntero: un clic sin arrastre selecciona (o coloca, en modo colocar).
let down = null, lastClick = null;
// El rayo se calcula al PRESIONAR: los controles de cámara pueden moverla
// antes de soltar y el objeto ya no estaría bajo el puntero.
function rayAt(e) {
  const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  const from = camera.camera.screenToWorld(x, y, camera.camera.nearClip), to = camera.camera.screenToWorld(x, y, camera.camera.farClip);
  return { from, dir: to.clone().sub(from).normalize() };
}
let toolDrag = false;
const toolEvent = e => { const { from, dir } = rayAt(e); return { x: e.clientX, y: e.clientY, buttons: e.buttons, shiftKey: e.shiftKey, altKey: e.altKey, from, dir, hit: rayTerrain(from, dir), native: e }; };
canvas.addEventListener('pointerdown', e => {
  if (e.button === 0 && activeTool && !placing && activeTool.pointerDown?.(ctx, toolEvent(e))) {
    toolDrag = true; canvas.setPointerCapture(e.pointerId); return;
  }
  if (e.button === 0) down = { x: e.clientX, y: e.clientY, t: performance.now(), ray: rayAt(e) };
}, true);
let soilMove, soilFrame;
canvas.addEventListener('pointermove', e => {
  if (!activeTool?.pointerMove || (!toolDrag && e.buttons !== 0)) return;
  if (activeTool.id !== 'suelos') { activeTool.pointerMove(ctx, toolEvent(e)); return; }
  soilMove = e;
  if (soilFrame) return;
  soilFrame = requestAnimationFrame(() => {
    soilFrame = 0;
    if (soilMove && activeTool?.id === 'suelos') activeTool.pointerMove(ctx, toolEvent(soilMove));
    soilMove = null;
  });
});
canvas.addEventListener('pointerleave', () => { if (!toolDrag) { soilMove = null; activeTool?.pointerMove?.(ctx, { hit: null, buttons: 0 }); } });
canvas.addEventListener('pointercancel', () => { if (toolDrag) activeTool?.pointerCancel?.(ctx); soilMove = null; toolDrag = false; down = null; });
canvas.addEventListener('pointerup', e => {
  if (toolDrag) {
    if (soilMove && activeTool?.id === 'suelos') activeTool.pointerMove(ctx, toolEvent(soilMove));
    soilMove = null;
    toolDrag = false;
    activeTool?.pointerUp?.(ctx, toolEvent(e));
    return;
  }
  if (e.button !== 0 || !down) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
  const { from, dir } = down.ray;
  down = null;
  lastClick = { moved, gizmoBusy, placing };
  if (moved > 5 || gizmoBusy) return;
  if (!e.shiftKey && activeTool?.clickScene?.(ctx, e)) return;
  if (activeTool?.clickTerrain?.(ctx, rayTerrain(from, dir))) return;
  if (placing) { const hit = rayTerrain(from, dir); if (hit) placeAt(hit); return; }
  const id = pickObject(from, dir);
  lastClick.picked = id; lastClick.from = [from.x, from.y, from.z]; lastClick.dir = [dir.x, dir.y, dir.z];
  if (!id) { if (!e.shiftKey) setSelection([]); return; }
  if (e.shiftKey) setSelection(selection.has(id) ? [...selection.keys()].filter(k => k !== id) : [...selection.keys(), id]);
  else setSelection([id]);
});
function pickObject(from, dir) {
  let best = null, bestT = Infinity;
  const oc = new pc.Vec3(), hit = new pc.Vec3(), ray = new pc.Ray(from, dir);
  for (const o of records.values()) {
    if (hiddenLayers.has(o.layer)) continue;
    const module = moduleEntityOf(o.id);
    if (module) {
      const bounds = modelBounds(module);
      if (bounds?.intersectsRay(ray, hit)) {
        const distance = hit.distance(from);
        if (distance < bestT) { bestT = distance; best = o.id; }
      }
      continue;
    }
    const { center, radius } = W.pickSphere(o);
    oc.sub2(center, from);
    const t = oc.dot(dir);
    if (t < 0) continue;
    const d2 = oc.lengthSq() - t * t;
    if (d2 > radius * radius) continue;
    // El más cercano a la cámara; empate → el de centro más próximo al rayo.
    const score = t + Math.sqrt(d2) * 0.5;
    if (score < bestT) { bestT = score; best = o.id; }
  }
  return best;
}
function rayTerrain(from, dir) {
  let t = 0, prev = from.clone();
  let p = new pc.Vec3();
  for (let i = 0; i < 2000; i++) {
    t += 1.5;
    p.set(dir.x * t + from.x, dir.y * t + from.y, dir.z * t + from.z);
    if (p.y <= W.wheelHeightAt(p.x, p.z)) {
      // Afinar entre el paso anterior y éste.
      let a = prev, b = p;
      for (let k = 0; k < 12; k++) { const m = a.clone().lerp(a, b, 0.5); if (m.y <= W.wheelHeightAt(m.x, m.z)) b = m; else a = m; }
      return new pc.Vec3(b.x, W.wheelHeightAt(b.x, b.z), b.z);
    }
    [prev, p] = [p, prev];
  }
  return null;
}

// ======================================================================= edición + historial
const history = new History();
history.on('add', updateStatus); history.on('undo', updateStatus); history.on('redo', updateStatus);
let unsaved = !!restored?.pending;
let masksChanged = !!restored?.pending && !!restored.masks;
let revision = 0, localRevision = restored ? 0 : -1, autosave, writing = Promise.resolve();
let saving = false, sampledMasks = null;
function markDraftChanged(soil = false) {
  unsaved = true;
  masksChanged ||= soil;
  if (soil) sampledMasks = null;
  revision++;
  clearTimeout(autosave);
  autosave = setTimeout(() => { void keepDraft().catch(localSaveFailed); }, 600);
  updateStatus();
}
const snapshot = ids => ids.map(id => structuredClone(records.get(id)));
function applyRecord(o) {
  const cur = records.get(o.id);
  Object.assign(cur, structuredClone(o));
  if (!o.manualHeight) delete cur.manualHeight;
  if (!Object.hasOwn(o, 'surfaces')) delete cur.surfaces;
  if (!Object.hasOwn(o, 'motionRoute')) delete cur.motionRoute;
  const ent = selection.get(o.id);
  if (ent) { ent.setLocalPosition(...cur.position); ent.setLocalRotation(new pc.Quat(...cur.rotation.quaternion)); ent.setLocalScale(...cur.scale); }
  W.updateRecord(cur);
  if (ent && !moduleEntityOf(cur.id)) {
    W.applyMaterialEdits(ent, cur.surfaces);
    W.restOnSurface(ent, cur);
    W.fitStructure(ent, cur);
  }
}
function commit(name, before, after) {
  history.add({ name, undo: () => { before.forEach(applyRecord); after0(); }, redo: () => { after.forEach(applyRecord); after0(); } });
  after0();
}
function after0(preserveGroupScale = false) { if (!preserveGroupScale) resetGroupScale(); refreshLayers(); refreshInspector(); attachGizmo(); lighting.sync(records.values()); for (const t of tools) t.onSelection?.(ctx, [...selection.keys()]); dirty(3); markDraftChanged(); }

let transformBefore = null, verticalMove = false;
function beginTransform() { verticalMove = false; transformBefore = snapshot([...selection.keys()]); }
function translateMotionRoute(record, previous) {
  const points = record.motionRoute?.points;
  if (!points?.length || !previous.position) return;
  const dx = record.position[0]-previous.position[0], dz=record.position[2]-previous.position[2];
  if (Math.abs(dx)+Math.abs(dz)<.00001) return;
  record.motionRoute = {...record.motionRoute, points:points.map(([x,z])=>[+(x+dx).toFixed(4),+(z+dz).toFixed(4)])};
}
// La malla dibujada puede diferir de la interpolación del mapa de alturas.
// Un puente nunca debe tomar su propio tablero como apoyo.
function restHeight(type, x, z, previous) {
  const entry = catalog.procedural[type];
  if (entry?.flying) {
    const altitude = previous ? flightAltitude(previous, heightAt(previous.position[0], previous.position[2])) : entry.altitude;
    return +(heightAt(x, z) + altitude).toFixed(4);
  }
  const floor = W.isSupport(previous || {type}) ? W.terrainLayer.wheelHeightAt : W.wheelHeightAt;
  return +(floor(x, z) + (entry?.altitude || 0)).toFixed(4);
}

function previewGroundSnap() {
  for (const previous of transformBefore || []) {
    const entity = selection.get(previous.id);
    if (!entity) continue;
    const { x, z } = entity.getLocalPosition();
    const position = [x, restHeight(previous.type, x, z, previous), z];
    const preview = { ...previous, position, manualHeight:false };
    entity.setLocalPosition(...position);
    entity.setLocalRotation(new pc.Quat(...previous.rotation.quaternion));
    W.restOnSurface(entity, preview);
    W.fitStructure(entity, preview);
  }
}

function endTransform(moving) {
  const before = transformBefore;
  transformBefore = null;
  if (!before?.length) return;
  const changed = (original, current, digits) =>
    current.map((value, index) => Math.abs(original[index] - value) < 0.00001 ? original[index] : +value.toFixed(digits));
  for (const previous of before) {
    const e = selection.get(previous.id), o = records.get(previous.id);
    if (!e || !o) continue;
    const p = e.getLocalPosition(), q = e.getLocalRotation(), s = e.getLocalScale();
    o.position = changed(previous.position, [p.x, p.y, p.z], 4);
    if (moving && verticalMove) o.manualHeight = true;
    else if (moving || o.position[0] !== previous.position[0] || o.position[2] !== previous.position[2]) {
      delete o.manualHeight;
      o.position[1] = restHeight(o.type, o.position[0], o.position[2], previous);
    }
    // El cabeceo de la suspensión es visual, no un giro guardado por el usuario.
    const quaternion = moving ? previous.rotation.quaternion :
      changed(previous.rotation.quaternion, [q.x, q.y, q.z, q.w], 7);
    if (quaternion.some((value, index) => value !== previous.rotation.quaternion[index])) {
      o.rotation = { quaternion, euler: quatToEuler(quaternion).map(v => +v.toFixed(4)) };
    }
    o.scale = changed(previous.scale, [s.x, s.y, s.z], 4);
    translateMotionRoute(o,previous);
    applyRecord(o);
  }
  const after = snapshot(before.map(o => o.id));
  if (JSON.stringify(before) !== JSON.stringify(after)) commit('transformar', before, after);
}

function setField(mutator, name, snap = false) {
  const ids = [...selection.keys()];
  if (!ids.length) return;
  const before = snapshot(ids);
  for (const previous of before) {
    const record = records.get(previous.id);
    mutator(record);
    const [x, , z] = record.position;
    if (snap || x !== previous.position[0] || z !== previous.position[2]) {
      delete record.manualHeight;
      record.position[1] = restHeight(record.type, x, z, previous);
    } else if (record.position[1] !== previous.position[1]) record.manualHeight = true;
    translateMotionRoute(record, previous);
    applyRecord(record);
  }
  commit(name, before, snapshot(ids));
}

function snapToTerrain() {
  setField(() => {}, 'apoyar en terreno', true);
}
function deleteSelected() {
  const ids = [...selection.keys()];
  if (!ids.length) return;
  const removed = snapshot(ids);
  setSelection([]);
  const doRemove = () => { setSelection([]); W.changeRecords(removed, false); after0(); };
  const doAdd = () => { W.changeRecords(structuredClone(removed), true); after0(); };
  doRemove();
  history.add({ name: 'eliminar', undo: doAdd, redo: doRemove });
}
function duplicateSelected() {
  const ids = [...selection.keys()];
  if (!ids.length) return;
  const copies = snapshot(ids).map(o => {
    const legacyId = nextLegacyId++;
    const c = { ...o, id: `obj-${String(legacyId).padStart(6, '0')}`, legacyId, position: [o.position[0] + 2, o.position[1], o.position[2] + 2] };
    delete c.manualHeight;
    c.position[1] = restHeight(c.type, c.position[0], c.position[2], o);
    if (Array.isArray(c.motionRoute?.points)) {
      c.motionRoute = { ...c.motionRoute, points: c.motionRoute.points.map(([x,z]) => [x+2,z+2]) };
    }
    return c;
  });
  const doAdd = () => { for (const c of copies) W.addRecord(structuredClone(c)); after0(); };
  const doRemove = () => { setSelection([]); for (const c of copies) W.removeRecord(c.id); after0(); };
  doAdd();
  history.add({ name: 'duplicar', undo: doRemove, redo: doAdd });
  setSelection(copies.map(c => c.id));
}

// Colocar elementos nuevos desde el catálogo.
let placing = null;
let placementRevision = 0;
let rowStart = null;
function placementHint() {
  const action = !rowMode.checked ? 'clic en el terreno' : rowStart ? 'marca el extremo de la fila' : 'marca el inicio de la fila';
  return `Colocar ${nameOf(placing)} · ${action} · Esc para salir`;
}
const nameOf = type => (catalog.procedural[type] || catalog.modules[type])?.name || type;
function startPlacing(type) { placing = type; setSelection([]); setTool('select', true); }
async function placeAt(hit) {
  const type = placing;
  let points = [hit];
  if (rowMode.checked) {
    if (!rowStart) {
      rowStart = hit;
      $('#mode').textContent = placementHint();
      return;
    }
    const spacing = rowSpacing.valueAsNumber;
    if (!rowSpacing.validity.valid || !(spacing > 0)) { flash('Indica una separación válida.', true); return; }
    const dx = hit.x - rowStart.x, dz = hit.z - rowStart.z;
    const distance = Math.hypot(dx, dz);
    const count = Math.floor(distance / spacing) + 1;
    if (count > 200) { flash('La fila supera 200 elementos. Aumenta la separación o acorta el tramo.', true); return; }
    points = Array.from({ length: count }, (_, i) => {
      const ratio = distance ? i * spacing / distance : 0;
      const x = rowStart.x + dx * ratio, z = rowStart.z + dz * ratio;
      return { x, y: heightAt(x, z), z };
    });
    rowStart = null;
    $('#mode').textContent = placementHint();
  }
  const revision = placementRevision;
  try {
    await W.loadType(type);
  } catch (error) {
    console.error(error);
    if (revision === placementRevision) flash(`No se pudo cargar ${nameOf(type)}. Vuelve a intentar.`, true);
    return;
  }
  if (revision !== placementRevision) return;
  const entry = catalog.procedural[type];
  const layer = layerOfType(type);
  const placed = points.map(point => {
    const legacyId = nextLegacyId++;
    const yaw = entry ? Math.random() * Math.PI * 2 : 0;
    return {
      id: `obj-${String(legacyId).padStart(6, '0')}`, legacyId, type,
      layer, category: (entry || catalog.modules[type])?.category || 'otros',
      position: [point.x, restHeight(type, point.x, point.z), point.z].map(v => +v.toFixed(4)),
      rotation: { euler: [0, +yaw.toFixed(4), 0], quaternion: eulerToQuat([0, yaw, 0]).map(v => +v.toFixed(7)) },
      scale: [1, 1, 1], title: '', label: '', annotation: null, light: null,
      ...(entry ? { procedural: { seed: Math.floor(Math.random() * 99999), variant: Math.floor(Math.random() * entry.variants.length) } } : {}),
    };
  });
  const addedIds = new Set(placed.map(o => o.id));
  const doAdd = () => { W.changeRecords(structuredClone(placed), true); after0(); };
  const doRemove = () => {
    setSelection([...selection.keys()].filter(id => !addedIds.has(id)));
    W.changeRecords(placed, false);
    after0();
  };
  doAdd();
  history.add({ name: placed.length === 1 ? 'Colocar objeto' : 'Colocar fila', undo: doRemove, redo: doAdd });
  if (entry?.flying) flash(`${nameOf(type)} colocado a ${entry.altitude} m de altura. Su ruta se traza en el suelo y la recorre volando.`);
}
function layerOfType(type) {
  const preferred = (catalog.procedural[type] || catalog.modules[type])?.layer;
  if (preferred) return preferred;
  for (const o of records.values()) if (o.type === type) return o.layer;
  const entry = catalog.procedural[type] || catalog.modules[type];
  const cat = entry?.category;
  return { vegetation: 'vegetacion', plants: 'vegetacion', animals: 'fauna', vehicles: 'vehiculos', buildings: 'edificios', lighting: 'iluminacion' }[cat] || cat || 'otros';
}

// ======================================================================= interfaz (pcui)
const toolbar = $('#toolbar');
toolbar.append(Object.assign(document.createElement('span'), { className: 'brand', textContent: 'MEDIA LUNA · EDITOR' }));
const left = $('#left'), flyouts = $('#left-panels'), library = $('#library');
const toolButtons = {};
const railButtons = new Map();
const railOrderKey = 'ml-editor-rail-order';
let railOrder = [];
try {
  const saved = JSON.parse(localStorage.getItem(railOrderKey));
  if (Array.isArray(saved)) railOrder = [...new Set(saved.map(id => ['tool:Transformar','tool:Edición'].includes(id) ? 'tool:Edición y transformación' : id))];
} catch {}
const organizeRail = document.createElement('button');
organizeRail.type = 'button';
organizeRail.className = 'rail-button rail-organize';
organizeRail.textContent = '↕ Organizar barra';
organizeRail.setAttribute('aria-pressed', 'false');
left.append(organizeRail);
organizeRail.onclick = () => {
  const organizing = left.classList.toggle('organizing');
  organizeRail.textContent = organizing ? '✓ Terminar orden' : '↕ Organizar barra';
  organizeRail.setAttribute('aria-pressed', String(organizing));
};
function arrangeRail() {
  const rows = [...left.querySelectorAll('.rail-row')];
  const byId = new Map(rows.map(row => [row.dataset.railId, row]));
  for (const id of railOrder) {
    if (byId.has(id)) left.append(byId.get(id));
    byId.delete(id);
  }
  left.append(...byId.values());
}
function moveRailRow(row, direction, control) {
  const neighbor = direction < 0 ? row.previousElementSibling : row.nextElementSibling;
  if (!neighbor?.matches('.rail-row')) return;
  if (direction < 0) neighbor.before(row);
  else neighbor.after(row);
  control.focus();
  row.scrollIntoView({ block: 'nearest' });
  railOrder = [...left.querySelectorAll('.rail-row')].map(item => item.dataset.railId);
  try { localStorage.setItem(railOrderKey, JSON.stringify(railOrder)); } catch {}
}
let sidebar = null;
let modelManagementPanel = null;
function setSidebar(panel) {
  sidebar = panel;
  library.hidden = panel !== library;
  flyouts.hidden = !panel || panel === library;
  for (const node of flyouts.children) node.hidden = node !== panel;
  for (const { dom, panel: target } of railButtons.values()) {
    const expanded = target === panel || (target === library && panel && panel === modelManagementPanel);
    dom.setAttribute('aria-expanded', String(Boolean(expanded)));
  }
  if (panel === library) revealSelectedInCatalog();
}
function toggleSidebar(panel) {
  if (activeTool) setTool('select');
  setSidebar(sidebar === panel ? null : panel);
}
function addButton(label, action, title = label, key, parent = toolbar, icon) {
  const button = new Button({ text: icon || label, size: 'small' });
  button.dom.title = title + (key ? ` (${key})` : '');
  if (icon) button.dom.setAttribute('aria-label', label);
  button.on('click', action);
  parent.append(button.dom);
  return button;
}
function railButton(label, icon, panel, action = () => toggleSidebar(panel), id = `tool:${label}`) {
  const element = document.createElement('button');
  element.className = 'rail-button';
  element.type = 'button';
  const symbol = document.createElement('span');
  symbol.className = 'rail-icon';
  symbol.setAttribute('aria-hidden', 'true');
  symbol.textContent = icon;
  element.append(symbol, document.createTextNode(label));
  element.addEventListener('click', action);
  const row = document.createElement('div');
  row.className = 'rail-row';
  row.dataset.railId = id;
  row.append(element);
  for (const [direction, arrow, verb] of [[-1, '↑', 'Subir'], [1, '↓', 'Bajar']]) {
    const control = document.createElement('button');
    control.type = 'button';
    control.className = 'rail-move';
    control.textContent = arrow;
    control.title = `${verb} ${label}`;
    control.setAttribute('aria-label', control.title);
    control.onclick = () => moveRailRow(row, direction, control);
    row.append(control);
  }
  left.append(row);
  const button = { dom: element, class: element.classList, panel };
  if (!panel.id) panel.id = `herramienta-${railButtons.size + 1}`;
  button.dom.setAttribute('aria-controls', panel.id);
  button.dom.setAttribute('aria-expanded', 'false');
  railButtons.set(id, button);
  return button;
}
function commandPanel(label, icon) {
  const section = document.createElement('section');
  section.hidden = true;
  const header = document.createElement('header');
  header.className = 'flyout-head';
  header.textContent = label;
  section.append(header);
  const buttons = document.createElement('div');
  buttons.className = 'command-group';
  section.append(buttons);
  flyouts.append(section);
  railButton(label, icon, section);
  return buttons;
}
const transformButtons = commandPanel('Edición y transformación', '✥');
toolButtons.select = addButton('Seleccionar', () => setTool('select'), 'Seleccionar', 'Q', transformButtons);
toolButtons.move = addButton('Mover', () => setTool('move'), 'Mover en XYZ', 'W', transformButtons);
toolButtons.rotate = addButton('Rotar', () => setTool('rotate'), 'Rotar en XYZ', 'E', transformButtons);
toolButtons.scale = addButton('Escalar', () => setTool('scale'), 'Escalar', 'R', transformButtons);
const groupScalePanel = document.createElement('div');
groupScalePanel.className = 'group-scale wide-command';
groupScalePanel.hidden = true;
groupScalePanel.innerHTML = `
  <label>Escala de la selección <output>100%</output>
    <input type="range" min="25" max="300" step="1" value="100" aria-label="Escala de la selección">
  </label>
  <small></small>`;
transformButtons.append(groupScalePanel);
const groupScaleSlider = groupScalePanel.querySelector('input');
const groupScaleValue = groupScalePanel.querySelector('output');
let scaleBaseline = new Map();
let scaleBefore = null;

function selectedScales() {
  return new Map([...selection.keys()].map(id => [id, [...records.get(id).scale]]));
}

function resetGroupScale() {
  const visible = tool === 'scale' && selection.size > 1;
  groupScalePanel.hidden = !visible;
  scaleBaseline = visible ? selectedScales() : new Map();
  groupScaleSlider.value = '100';
  groupScaleSlider.setAttribute('aria-valuetext', '100%');
  groupScaleValue.textContent = '100%';
  groupScalePanel.querySelector('small').textContent = `${selection.size} objetos · cada uno conserva su posición`;
}

function applyGroupScales(scales) {
  W.updateScales(scales);
  for (const [id, scale] of scales) {
    const entity = selection.get(id);
    if (entity && !moduleEntityOf(id)) entity.setLocalScale(...scale);
  }
  refreshInspector();
  dirty(2);
}

groupScaleSlider.oninput = () => {
  if (!scaleBaseline.size) return;
  scaleBefore ||= selectedScales();
  const percent = groupScaleSlider.valueAsNumber;
  const factor = percent / 100;
  groupScaleValue.textContent = `${percent}%`;
  groupScaleSlider.setAttribute('aria-valuetext', groupScaleValue.textContent);
  applyGroupScales(new Map([...scaleBaseline].map(([id, scale]) =>
    [id, factor === 1 ? scale : scale.map(axis => axis * factor)])));
};

function finishGroupScale() {
  const before = scaleBefore;
  if (!before) return;
  scaleBefore = null;
  const after = selectedScales();
  if ([...before].every(([id, scale]) => scale.every((axis, i) => axis === after.get(id)?.[i]))) return;
  const restore = values => { applyGroupScales(values); after0(); };
  history.add({ name: 'Escalar selección', undo: () => restore(before), redo: () => restore(after) });
  after0(true);
}
groupScaleSlider.onchange = finishGroupScale;
const similarButton = addButton('Seleccionar similares', selectSimilar, 'Seleccionar todos los objetos del mismo modelo', null, transformButtons);
similarButton.dom.classList.add('wide-command');
function selectSimilar() {
  const types = new Set([...selection.keys()].map(id => records.get(id)?.type));
  if (!types.size) { flash('Primero selecciona un objeto en el mapa.', true); return; }
  setTool('select');
  setSelection([...records.values()].filter(o => types.has(o.type)).map(o => o.id), true);
  flash(`${selection.size} elementos similares seleccionados`);
}
addButton('Deshacer', () => history.undo(), 'Deshacer', '⌘Z', transformButtons);
addButton('Rehacer', () => history.redo(), 'Rehacer', '⌘⇧Z', transformButtons);
addButton('Duplicar', duplicateSelected, 'Duplicar la selección', '⌘D', transformButtons);
const insertModels = railButton('Insertar modelos', '▦', library, () => {
  const wasOpen = sidebar === library || sidebar === modelManagementPanel && modelManagementPanel !== null;
  if (activeTool) setTool('select');
  setSidebar(wasOpen ? null : library);
}, 'catalog:');
$('#close-library').addEventListener('click', () => {
  setSidebar(null);
  insertModels.dom.focus();
});
const climate = document.createElement('fieldset');
climate.id = 'climate';
climate.innerHTML = `
  <legend>Clima</legend>
  <button type="button" data-hour="12">Día</button>
  <button type="button" data-hour="21.5">Noche</button>
  <button type="button" data-hour="real">Hora real</button>
  <label><span class="visually-hidden">Hora del día</span><input type="range" min="0" max="23.75" step=".25"></label>
  <output></output>
  <label>Lluvia <select name="rain"><option value="off">Apagada</option><option value="auto">Ocasional</option><option value="on">Encendida</option></select></label>
  <label class="climate-preview"><input type="checkbox"> Solo edición</label>`;
toolbar.append(climate);
const hourSlider = climate.querySelector('[type=range]');
const previewClimate = climate.querySelector('[type=checkbox]');
const hourOutput = climate.querySelector('output');
const hourButtons = climate.querySelectorAll('[data-hour]');
const rainSelect = climate.querySelector('[name=rain]');
rainSelect.value = rain.mode;
updateClimate = () => {
  const hour = lighting.hourNow();
  const minutes = Math.round(hour * 60) % 1440;
  const time = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  hourSlider.value = hour;
  hourSlider.setAttribute('aria-valuetext', time);
  hourOutput.textContent = time;
  for (const button of hourButtons) {
    const active = lighting.state.realTime ? button.dataset.hour === 'real' : Number(button.dataset.hour) === lighting.state.hour;
    button.setAttribute('aria-pressed', String(active));
  }
};
function rememberClimate() {
  if (previewClimate.checked) return;
  savedClimate = climateSettings();
  markDraftChanged();
}
hourSlider.oninput = () => {
  lighting.setHour(hourSlider.valueAsNumber);
  rememberClimate();
};
for (const button of hourButtons) button.onclick = () => {
  if (button.dataset.hour === 'real') lighting.setRealTime(true);
  else lighting.setHour(Number(button.dataset.hour));
  rememberClimate();
};
rainSelect.onchange = () => { rain.setMode(rainSelect.value); rememberClimate(); };
previewClimate.onchange = () => {
  if (previewClimate.checked) return;
  lighting.restore(savedClimate);
  rain.setMode(savedClimate.rain);
  rainSelect.value = rain.mode;
};
updateClimate();

addButton('Apoyar en terreno', snapToTerrain, 'Pone la selección sobre el suelo', 'T');
addButton('Eliminar', deleteSelected, 'Eliminar la selección', 'Supr');
addButton('Vista general', () => controls.reset(home.target, home.position), 'Volver a la vista general', 'H');
toolbar.append(Object.assign(document.createElement('span'), { className: 'spacer' }));
const designButton = addButton('Modo diseño', authenticateDesign, 'Validar clave de diseño');
const saveButton = addButton('Guardar borrador', () => save(), 'Guarda el borrador en el equipo y lo sincroniza cuando hay conexión', '⌘S');
addButton('Publicar', () => publish(), 'Hace visible el borrador en el visualizador del cliente');
addButton('Ver como cliente', () => openClientPreview(), 'Abre una vista previa de los cambios actuales sin publicar');
mountShareButton(addButton('Compartir', () => {}, 'Copia el enlace del mapa publicado para enviarlo').dom, {
  flash: (message, warn) => flash(message, warn),
  status: async () => {
    try {
      const response = await fetch(API + '?doc=published', { cache: 'no-store', signal: AbortSignal.timeout(15000) });
      if (response.status === 404) return { publishedAt: null };
      if (!response.ok) throw Error(response.status);
      const live = await response.json();
      lastPublished = live.publishedAt || lastPublished;
      updateStatus();
      return { publishedAt: lastPublished, pending: unsaved || live.savedAt !== lastSaved };
    } catch { return { publishedAt: lastPublished, error: true }; }
  },
});

const catPanel = new Container();
library.append(catPanel.dom);
const catalogOptions = new Container({ class: 'catalog-options' });
catPanel.append(catalogOptions);
const categoryPicker = document.createElement('select');
categoryPicker.setAttribute('aria-label', 'Categoría de modelos');
categoryPicker.onchange = () => openCatalog(categoryPicker.value);
catalogOptions.dom.append(categoryPicker);
const filter = new TextInput({ placeholder: 'Buscar modelo…' });
catalogOptions.append(filter);
filter.dom.querySelector('input').setAttribute('aria-label', 'Buscar modelo');
const folders = document.createElement('select');
folders.setAttribute('aria-label', 'Carpeta');
catalogOptions.dom.append(folders);
const favoritesOnly = new BooleanInput({ value: false });
catalogOptions.append(new LabelGroup({ text: 'Favoritos', field: favoritesOnly }));
const placementOptions = document.createElement('div');
placementOptions.className = 'placement-options';
placementOptions.innerHTML = '<label><input type="checkbox"> Colocar en fila</label><label hidden>Separación (m) <input type="number" min="0.1" step="any" value="3" required></label>';
catPanel.dom.append(placementOptions);
const [rowMode, rowSpacing] = placementOptions.querySelectorAll('input');
rowMode.addEventListener('change', () => {
  rowSpacing.parentElement.hidden = !rowMode.checked;
  placementRevision++;
  rowStart = null;
  if (placing) $('#mode').textContent = placementHint();
});
const catList = new Container({ class: 'catalog-list' });
catPanel.append(catList);
for (const button of library.querySelectorAll('[data-scroll-catalog]')) {
  button.addEventListener('click', () => catList.dom.scrollBy({
    left: Number(button.dataset.scrollCatalog) * catList.dom.clientWidth * 0.8,
    behavior: 'smooth',
  }));
}
const catalogGroups = {
  vegetation: ['Vegetación', '🌿'], buildings: ['Edificios', '⌂'], playground: ['Juegos', '🛝'],
  lighting: ['Iluminación', '☼'], decorations: ['Decoración', '◇'], ranch: ['Rancho', '✦'],
  animals: ['Animales', '🐾'], people: ['Personas', '♟'], vehicles: ['Vehículos', '🚙'],
  water: ['Agua', '≈'], markers: ['Señalización', '⚑'], services: ['Servicios', '⚒'], other: ['Otros', '▦'],
};
const catalogAliases = new Map([
  ['plants', 'vegetation'], ['life', 'people'], ['decor', 'decorations'], ['otros', 'other'],
]);
const categoryOf = entry => catalogAliases.get(entry?.category) || entry?.category || 'other';
const groupOf = category => Object.hasOwn(catalogGroups, category) ? catalogGroups[category] :
  [category.charAt(0).toLocaleUpperCase('es') + category.slice(1), '▦'];
const libraryTitle = $('#library-title');
let catalogCategory = '';
function openCatalog(category) {
  if (activeTool) setTool('select');
  if (catalogCategory !== category) {
    catalogCategory = category;
    filter.value = '';
    folders.value = '';
  }
  setSidebar(library);
  catList.dom.scrollLeft = 0;
}
function updateCatalogCategories(entries) {
  const categories = [...new Set([...entries.values()].map(categoryOf))]
    .sort((a, b) => groupOf(a)[0].localeCompare(groupOf(b)[0], 'es'));
  if (!categories.includes(catalogCategory)) catalogCategory = '';
  categoryPicker.replaceChildren(new Option('Todas las categorías', ''), ...categories.map(category => {
    const [label, icon] = groupOf(category);
    return new Option(`${icon} ${label}`, category);
  }));
  categoryPicker.value = catalogCategory;
}
const favoriteKey = 'ml-catalog-favorites';
const favorites = new Set();
try {
  for (const type of JSON.parse(localStorage.getItem(favoriteKey) || '[]')) favorites.add(type);
} catch { /* El catálogo también funciona con el almacenamiento deshabilitado. */ }
const folderOf = entry => entry.folder || groupOf(categoryOf(entry))[0].toLocaleLowerCase('es');
const searchKey = value => value.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');


const preview = $('#model-preview');
let previewFrame = null;
let previewTrigger = null;
function openPreview(type, name, trigger) {
  const query = new URLSearchParams({ type });
  if (params.has('modbase')) query.set('modbase', params.get('modbase'));
  const frame = document.createElement('iframe');
  frame.title = `Vista 3D de ${name}`;
  frame.src = `./model-preview.html?${query}`;
  previewFrame = frame;
  previewTrigger = trigger;
  $('#preview-title').textContent = name;
  $('#preview-frame').replaceChildren(frame);
  preview.showModal();
}
preview.addEventListener('close', () => {
  if (preview.open) return;
  previewFrame?.remove();
  previewFrame = null;
  if (previewTrigger?.isConnected) previewTrigger.focus();
  previewTrigger = null;
});
window.addEventListener('message', event => {
  if (event.source === previewFrame?.contentWindow && event.origin === location.origin && event.data === 'ml-close-preview') preview.close();
});

const legacyImages = new Map();
let imageQueue = Promise.resolve();
const legacyImageObserver = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting) continue;
    legacyImageObserver.unobserve(target);
    const type = target.dataset.model;
    imageQueue = imageQueue.then(async () => {
      if (!target.isConnected) return;
      let url = legacyImages.get(type);
      if (!legacyImages.has(type)) {
        const response = await fetch(catalog.modules[type].server);
        if (!response.ok) throw new Error('Modelo sin miniatura');
        const data = await renderImportPreview(await response.blob(), false);
        url = data?.thumbnail ? URL.createObjectURL(data.thumbnail) : null;
        legacyImages.set(type, url);
      }
      if (url && target.isConnected) {
        const image = target.querySelector('img');
        image.hidden = false;
        image.src = url;
      }
    }).catch(() => { legacyImages.set(type, null); });
  }
}, { root: catList.dom });

function selectedTypes() {
  return new Set([...selection.keys()].map(id => records.get(id)?.type).filter(Boolean));
}

const selectedModelButton = $('#selected-model');
selectedModelButton.onclick = () => {
  const categories = new Set([...selectedTypes()].map(type =>
    categoryOf(catalog.modules[type] || catalog.procedural[type])));
  filter.value = '';
  folders.value = '';
  favoritesOnly.value = false;
  openCatalog(categories.size === 1 ? categories.values().next().value : '');
};

function refreshSelectedModel() {
  const names = [...selectedTypes()].map(nameOf);
  selectedModelButton.hidden = names.length === 0;
  if (!names.length) return;
  const name = names[0] + (names.length > 1 ? ` (+${names.length - 1} modelos)` : '');
  selectedModelButton.textContent = name;
  selectedModelButton.title = `${names.join(', ')} · Ver en biblioteca`;
  selectedModelButton.setAttribute('aria-label', `Ver en biblioteca: ${name}`);
}

function revealSelectedInCatalog() {
  renderCatalog();
  if (selection.size) catList.dom.scrollLeft = 0;
}

function renderCatalog() {
  legacyImageObserver.disconnect();
  catList.clear();
  const selected = selectedTypes();
  const entries = new Map([...Object.entries(catalog.procedural), ...Object.entries(catalog.modules)]);
  for (const type of selected) if (!entries.has(type)) entries.set(type, { missing: true });
  const visibleEntries = new Map([...entries].filter(([type, entry]) =>
    selected.has(type) || (!entry.missing && !entry.hidden)));
  updateCatalogCategories(visibleEntries);
  libraryTitle.textContent = catalogCategory ? groupOf(catalogCategory)[0] : 'Insertar modelos';
  const catalogEntries = [...visibleEntries].filter(([, entry]) =>
    !catalogCategory || categoryOf(entry) === catalogCategory)
    .sort(([a, left], [b, right]) => Number(selected.has(b)) - Number(selected.has(a)) ||
      (left.name || a).localeCompare(right.name || b, 'es'));
  const query = searchKey(filter.value || '');
  const folder = folders.value;
  const names = [...new Set(catalogEntries.map(([, entry]) => folderOf(entry)))].sort((a, b) => a.localeCompare(b, 'es'));
  folders.replaceChildren(new Option('Todas las carpetas', ''), ...names.map(name => new Option(name, name)));
  folders.value = names.includes(folder) ? folder : '';
  for (const [type, entry] of catalogEntries) {
    const name = entry.name || type;
    const matchesFilters = (!folders.value || folders.value === folderOf(entry)) &&
      (!favoritesOnly.value || favorites.has(type)) &&
      searchKey(`${name} ${folderOf(entry)} ${type}`).includes(query);
    if (!matchesFilters) continue;
    const card = new Container({ class: 'catalog-card' });
    card.dom.dataset.type = type;
    if (selected.has(type)) card.dom.classList.add('map-selected');
    const image = document.createElement('img');
    image.className = 'catalog-thumb';
    image.alt = '';
    image.loading = 'lazy';
    image.decoding = 'async';
    image.width = 320;
    image.height = 200;
    const thumbnail = thumbnailFile(type, entry);
    const inspect = document.createElement('button');
    inspect.type = 'button';
    inspect.className = 'catalog-preview';
    inspect.setAttribute('aria-label', `Vista 3D de ${name}`);
    inspect.title = 'Vista 3D';
    inspect.innerHTML = '<span class="preview-label">Vista 3D</span>';
    if (entry.missing || entry.hidden) {
      inspect.disabled = true;
      inspect.textContent = entry.missing ? 'Modelo no disponible' : 'Modelo retirado';
      inspect.title = entry.retiredReason || inspect.textContent;
    }
    inspect.addEventListener('click', () => openPreview(type, name, inspect));
    if (!inspect.disabled && (thumbnail || entry.thumbnail || entry.dynamic)) {
      image.addEventListener('load', () => { image.hidden = false; inspect.classList.add('has-thumb'); });
      image.addEventListener('error', () => { image.hidden = true; inspect.classList.remove('has-thumb'); });
      image.hidden = true;
      inspect.prepend(image);
      if (thumbnail || entry.thumbnail) {
        image.hidden = false;
        inspect.classList.add('has-thumb');
        image.src = entry.thumbnail || `./thumbnails/${thumbnail}`;
      }
      else {
        inspect.dataset.model = type;
        legacyImageObserver.observe(inspect);
      }
    }
    const place = new Button({ text: name, size: 'small', class: 'catalog-item' });
    place.dom.title = entry.retiredReason || `Colocar ${name} · ${folderOf(entry)}`;
    place.enabled = !entry.missing && !entry.hidden;
    place.on('click', () => startPlacing(type));
    const favorite = new Button({ size: 'small', class: 'catalog-favorite' });
    const updateFavorite = () => {
      const selected = favorites.has(type);
      favorite.text = selected ? '★' : '☆';
      favorite.dom.setAttribute('aria-label', `Favorito: ${name}`);
      favorite.dom.setAttribute('aria-pressed', String(selected));
    };
    updateFavorite();
    favorite.on('click', () => {
      if (favorites.has(type)) favorites.delete(type);
      else favorites.add(type);
      try { localStorage.setItem(favoriteKey, JSON.stringify([...favorites])); } catch {}
      if (favoritesOnly.value) renderCatalog();
      else updateFavorite();
    });
    card.dom.append(inspect);
    card.append(place);
    card.append(favorite);
    catList.append(card);
  }
  if (!catList.dom.firstElementChild) catList.append(new Label({ text: 'Sin resultados' }));
}
filter.dom.addEventListener('input', renderCatalog);
favoritesOnly.on('change', renderCatalog);
folders.addEventListener('change', renderCatalog);
renderCatalog();

const hiddenLayers = new Set();
const layerPanel = new Panel({ headerText: 'Capas', collapsible: false });
flyouts.append(layerPanel.dom);
railButton('Capas', '▱', layerPanel.dom);
const layerCounts = () => { const c = Object.create(null); for (const o of records.values()) c[o.layer] = (c[o.layer] || 0) + 1; return c; };
const layerControls = new Map();
let contextInput;
const contextToggle = createContextToggle(() => W.isLayerVisible(RURAL_CONTEXT_LAYER),
  visible => { if (contextInput) contextInput.value = visible; });
toolbar.append(contextToggle.button);

function refreshLayers() {
  const counts = layerCounts();
  contextToggle.button.hidden = !counts[RURAL_CONTEXT_LAYER];
  contextToggle.refresh();
  for (const [layer, count] of Object.entries(counts).sort((a, b) => b[1] - a[1])) {
    let group = layerControls.get(layer);
    if (!group) {
      const input = new BooleanInput({ value: !hiddenLayers.has(layer) });
      if (layer === RURAL_CONTEXT_LAYER) contextInput = input;
      input.on('change', visible => {
        if (visible) hiddenLayers.delete(layer);
        else hiddenLayers.add(layer);
        W.setLayerVisible(layer, visible);
        if (layer === RURAL_CONTEXT_LAYER) contextToggle.refresh();
        if (!visible) setSelection([...selection.keys()].filter(id => records.get(id)?.layer !== layer));
        dirty();
      });
      group = new LabelGroup({ text: layer, field: input });
      layerControls.set(layer, group);
      layerPanel.append(group);
    }
    group.text = `${layer === RURAL_CONTEXT_LAYER ? 'Edificios de contexto' : layer} (${count})`;
  }
  for (const [layer, group] of layerControls) {
    if (counts[layer]) continue;
    group.destroy();
    if (layer === RURAL_CONTEXT_LAYER) contextInput = null;
    layerControls.delete(layer);
  }
}
refreshLayers();

async function placeRuralContext() {
  const response = await fetch('./ranch-buildings/layout.json?v=20261230-7');
  if (!response.ok) throw new Error('No se pudo cargar la propuesta de edificios.');
  const sites = await response.json();
  await Promise.all([...new Set(sites.map(site => site.type))].map(type => W.loadType(type)));
  const occupied = [...records.values()];
  const placed = [];
  for (const site of sites) {
    const { id, type, x, z, yaw, scale = 1 } = site;
    if (records.has(id) || occupied.some(o => Math.hypot(o.position[0]-x,o.position[2]-z)<7)) continue;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const halfWidth = scale * (site.scale ? 7 : 6.5);
    const halfDepth = scale * (site.scale ? 6 : 5.5);
    const samples = [-1, -.5, 0, .5, 1];
    const lot = samples.every(u => samples.every(v =>
      W.terrainLayer.surfaceAt(x+c*u*halfWidth+s*v*halfDepth, z-s*u*halfWidth+c*v*halfDepth) === 1));
    if (!lot) continue;
    const legacyId = nextLegacyId++;
    placed.push({ id, legacyId, type, layer: RURAL_CONTEXT_LAYER, category:'buildings',
      position:[x,heightAt(x,z),z], rotation:{euler:[0,yaw,0],quaternion:eulerToQuat([0,yaw,0])},
      scale:[scale,scale,scale], procedural:{seed:legacyId,variant:0}, title:'', label:'', annotation:null, light:null });
  }
  if (!placed.length) return 0;
  const ids = new Set(placed.map(o => o.id));
  const add = () => { W.changeRecords(structuredClone(placed), true); after0(); };
  const remove = () => {
    setSelection([...selection.keys()].filter(id => !ids.has(id)));
    W.changeRecords(placed, false);
    after0();
  };
  add();
  history.add({ name:'Colocar edificios de contexto', undo:remove, redo:add });
  return placed.length;
}

// Herramientas personalizadas: cada archivo de pc/tools/ (ver index.js).
function changeStory(name, patch) {
  const initial = structuredClone(story);
  const next = structuredClone({ ...story, ...patch });
  const apply = value => {
    Object.assign(story, structuredClone(value));
    for (const t of tools) t.onStoryChange?.();
    after0();
  };
  apply(next);
  history.add({ name, undo: () => apply(initial), redo: () => apply(next) });
}

const ctx = {
  app, pc, W, records, heightAt, camera, controls, lighting, terrain: W.terrainLayer, catalog, story, changeStory, nameOf,
  ui: { Panel, Button, Label, LabelGroup, NumericInput, SelectInput, BooleanInput, TextInput, Container, VectorInput },
  dirty, history, selection, setSelection, startPlacing, setField, importModel, replaceModels, placeRuralContext,
  openStorySite: id => {
    if (!id) setSelection([]);
    setTool('numerales');
    activeTool?.selectMarker?.(id);
  },
  openReplacement: () => { setTool('modelos'); activeTool?.openReplace?.(); },
  markUnsaved: markDraftChanged,
  post, flash: m => flash(m),
};
const toolIcons = { espacios: '≡', animacion: '▶', suelos: '◩', iluminacion: '☼', numerales: '№', storytelling: '★', materiales: '◈' };
for (const file of TOOL_FILES) {
  try {
    const def = (await import(`./tools/${file.replace('./', '')}?v=20270101-20`)).default;
    const t = Object.assign(Object.create(def), def);
    t.box = new Panel({ headerText: def.name, collapsible: false });
    t.panel?.call(t, { ...ctx, panel: t.box });
    flyouts.append(t.box.dom);
    if (t.id === 'modelos') {
      modelManagementPanel = t.box.dom;
      modelManagementPanel.id = 'model-management';
      insertModels.dom.setAttribute('aria-controls', 'library model-management');
      addButton('Cargar o reemplazar', () => setTool('modelos'), 'Cargar o reemplazar modelos', null, catalogOptions.dom);
      addButton('Volver a insertar modelos', () => {
        openCatalog(catalogCategory);
        insertModels.dom.focus();
      }, 'Volver a la biblioteca de modelos', null, t.box.content.dom);
    } else toolButtons[t.id] = railButton(def.name, toolIcons[t.id] || '◇', t.box.dom, () => {
      if (activeTool === t) setTool('select');
      else setTool(t.id);
    });
    tools.push(t);
  } catch (err) { console.error('Herramienta', file, err); }
}

const qPanel = new Panel({ headerText: 'Calidad de trabajo', collapsible: false });
flyouts.append(qPanel.dom);
railButton('Calidad de trabajo', '⚙', qPanel.dom);
const windPanel = new Panel({ headerText: 'Viento', collapsible: false });
const windControls = document.createElement('div');
windControls.className = 'ml-hour';
windControls.innerHTML = `<div class="ml-gallery-title">Oeste → Este <output></output></div>
  <label>Velocidad del viento <input type="range" min="0" max="${MAX_WIND}" step="1"></label>`;
windPanel.content.dom.append(windControls);
flyouts.append(windPanel.dom);
railButton('Viento', '≈', windPanel.dom);
const windSlider = windControls.querySelector('input');
const windValue = windControls.querySelector('output');
function applyWind(speed) {
  W.wind.setSpeed(speed);
  windSlider.value = W.wind.speed;
  windValue.textContent = `${W.wind.speed} km/h`;
  windSlider.setAttribute('aria-valuetext', windValue.textContent);
}
applyWind(W.wind.speed);
let previousWind = W.wind.speed;
windSlider.oninput = () => applyWind(windSlider.valueAsNumber);
windSlider.onchange = () => {
  const before = previousWind, after = W.wind.speed;
  if (before === after) return;
  const change = speed => { previousWind = speed; applyWind(speed); markDraftChanged(); };
  history.add({ name: 'Velocidad del viento', undo: () => change(before), redo: () => change(after) });
  change(after);
};

arrangeRail();
setSidebar(null);
const shadows = new BooleanInput({ value: true });
sun.light.castShadows = true;
sun.light.shadowResolution = 4096;
shadows.on('change', v => { sun.light.castShadows = v; dirty(); });
qPanel.append(new LabelGroup({ text: 'Sombras', field: shadows }));
const res = new SelectInput({ options: [0.75, 1, 1.5, 2].map(v => ({ v, t: `${v}×` })), value: 1.5 });
res.on('change', v => { device.maxPixelRatio = +v; fit(); });
qPanel.append(new LabelGroup({ text: 'Resolución', field: res }));

// Inspector flotante sobre el visor.
const inspector = new Container();
$('#inspector-fields').append(inspector.dom);
const fType = new Label({ text: '—' }), fId = new Label({ text: '—' });
const fPos = new VectorInput({ dimensions: 3, precision: 2 });
const fRot = new VectorInput({ dimensions: 3, precision: 1, step: 5 });
const fScale = new NumericInput({ precision: 2, step: 0.05, min: 0.05 });
const fTitle = new TextInput(), fLabel = new TextInput();
for (const [t, f] of [['Tipo', fType], ['ID', fId], ['Posición (m)', fPos], ['Giro XYZ (°)', fRot], ['Escala', fScale], ['Título', fTitle], ['Etiqueta', fLabel]])
  inspector.append(new LabelGroup({ text: t, field: f }));
const help = new Label({ text: 'Selecciona un elemento con clic. Mayús+clic suma a la selección. Botón derecho gira la vista, arrastre desplaza, rueda acerca.' });
help.style.whiteSpace = 'normal';
inspector.append(help);
let syncing = false;
function refreshInspector() {
  syncing = true;
  const ids = [...selection.keys()], o = records.get(ids[0]);
  const e = selection.get(ids[0]);
  const on = !!o;
  for (const f of [fPos, fRot, fScale, fTitle, fLabel]) f.enabled = on;
  if (!o) { fType.text = '—'; fId.text = 'sin selección'; syncing = false; return; }
  fType.text = nameOf(o.type) + (ids.length > 1 ? ` (+${ids.length - 1})` : '');
  fId.text = o.id;
  const p = e ? e.getLocalPosition() : new pc.Vec3(...o.position);
  fPos.value = [p.x, p.y, p.z];
  const eul = e ? e.getLocalEulerAngles() : new pc.Quat(...o.rotation.quaternion).getEulerAngles();
  fRot.value = [eul.x, eul.y, eul.z].map(value => +value.toFixed(1));
  fScale.value = e ? e.getLocalScale().x : o.scale[0];
  fTitle.value = o.title || ''; fLabel.value = o.label || '';
  syncing = false;
}
fPos.on('change', v => { if (!syncing && selection.size === 1) setField(o => { o.position = v.map(n => +n.toFixed(4)); }, 'posición'); });
fRot.on('change', values => {
  if (syncing || !values.every(Number.isFinite)) return;
  const q = new pc.Quat().setFromEulerAngles(...values);
  const quaternion = [q.x, q.y, q.z, q.w];
  const rotation = { quaternion: quaternion.map(n => +n.toFixed(7)), euler: quatToEuler(quaternion).map(n => +n.toFixed(4)) };
  setField(o => { o.rotation = rotation; }, 'giro XYZ');
});
fScale.on('change', v => { if (!syncing) setField(o => { o.scale = [v, v, v]; }, 'escala'); });
fTitle.on('change', v => { if (!syncing) setField(o => { o.title = v; }, 'título'); });
fLabel.on('change', v => { if (!syncing) setField(o => { o.label = v; }, 'etiqueta'); });

// Teclado.
window.addEventListener('keydown', e => {
  if (preview.open || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) return;
  const mod = e.metaKey || e.ctrlKey;
  if (activeTool?.keyDown?.(ctx, e)) { e.preventDefault(); return; }
  const byKey = !mod && tools.find(t => t.key === e.key.toLowerCase());
  if (byKey) { setTool(activeTool === byKey ? 'select' : byKey.id); return; }
  if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? history.redo() : history.undo(); }
  else if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); save(); }
  else if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicateSelected(); }
  else if (e.key === 'Delete' || e.key === 'Backspace') deleteSelected();
  else if (e.key === 'Escape') { placing = null; setSelection([]); setTool('select'); setSidebar(null); }
  else if (!mod && e.key === 'q') setTool('select');
  else if (!mod && e.key === 'w') setTool('move');
  else if (!mod && e.key === 'e') setTool('rotate');
  else if (!mod && e.key === 'r') setTool('scale');
  else if (!mod && e.key === 't') snapToTerrain();
  else if (!mod && e.key === 'h') controls.reset(home.target, home.position);
});
window.addEventListener('beforeunload', e => { if (unsaved && revision !== localRevision) { e.preventDefault(); e.returnValue = ''; } });

// ======================================================================= servidor
let token = sessionStorage.getItem('ml-admin-token') || '';
let authInProgress = null;
function showDesignState() {
  designButton.text = token ? 'Diseño activo' : 'Modo diseño';
  designButton.dom.setAttribute('aria-pressed', String(!!token));
}
showDesignState();
async function authenticateDesign() {
  if (authInProgress) return authInProgress;
  authInProgress = (async () => {
    const entered = await askToken();
    if (!entered) return false;
    try {
      const response = await fetch('../api/save.php?auth=1', { method: 'POST', headers: { 'X-Admin-Token': entered } });
      const result = await response.json();
      if (!response.ok || !result.ok) { flash('Clave incorrecta o acceso no disponible.', true); return false; }
      token = entered;
      sessionStorage.setItem('ml-admin-token', token);
      showDesignState();
      flash('Modo diseño activo');
      return true;
    } catch { flash('No se pudo validar la clave.', true); return false; }
  })();
  try { return await authInProgress; } finally { authInProgress = null; }
}
let lastSaved = restored?.baseSavedAt ?? loaded.meta?.savedAt ?? null, lastPublished = loaded.meta?.publishedAt || null;
function askToken() {
  return new Promise(resolve => {
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;inset:0;background:#000a;display:grid;place-items:center;z-index:20';
    box.innerHTML = `<form style="background:#262c26;color:#e8ecdf;padding:18px;border-radius:10px;min-width:280px;font:14px system-ui">
      <div style="font:600 15px Georgia,serif;margin-bottom:8px">Clave de diseño</div>
      <input type="password" autocomplete="current-password" style="width:100%;padding:8px;box-sizing:border-box" aria-label="Clave">
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px"><button type="button">Cancelar</button><button type="submit">Entrar</button></div></form>`;
    document.body.append(box);
    const input = box.querySelector('input');
    input.focus();
    box.querySelector('button[type=button]').onclick = () => { box.remove(); resolve(null); };
    box.querySelector('form').onsubmit = ev => { ev.preventDefault(); box.remove(); resolve(input.value); };
  });
}
async function replaceModels(source, target, layer, scope) {
  if (!source || !target || source === target) throw new Error('Elige dos modelos distintos.');
  await W.loadType(target);
  const originals = [...records.values()].filter(record => record.type === source && (!scope || scope.has(record.id))).map(record => structuredClone(record));
  if (!originals.length) throw new Error('Ese modelo ya no tiene instancias en el mapa.');
  const entry = catalog.procedural[target] || catalog.modules[target];
  const replacements = originals.map(original => {
    const changed = { ...original, type: target, category: entry.category || original.category, layer: layer || original.layer };
    if (entry.variants) {
      const seed = original.procedural?.seed ?? original.legacyId ?? 0;
      changed.procedural = { seed, variant: Math.abs(seed) % entry.variants.length };
    } else delete changed.procedural;
    delete changed.surfaces;
    return changed;
  });
  const ids = new Set(originals.map(record => record.id));
  function apply(remove, add) {
    const selected = [...selection.keys()];
    setSelection(selected.filter(id => !ids.has(id)));
    W.changeRecords(remove, false);
    W.changeRecords(structuredClone(add), true);
    setSelection(selected, selected.length > 32);
    after0();
  }
  apply(originals, replacements);
  history.add({
    name: 'Reemplazar modelos',
    undo: () => apply(replacements, originals),
    redo: () => apply(originals, replacements),
  });
  flash(`${originals.length} elementos reemplazados · guarda el borrador para conservarlos`);
  return originals.length;
}

async function renderImportPreview(file, measureFallback = true) {
  const url = URL.createObjectURL(file);
  const frame = document.createElement('iframe');
  frame.src = './model-preview.html?' + new URLSearchParams({ local: url });
  frame.className = 'import-preview-frame';
  frame.tabIndex = -1;
  frame.setAttribute('aria-hidden', 'true');
  try {
    const data = await new Promise(resolve => {
      const finish = value => {
        window.removeEventListener('message', receive);
        clearTimeout(timeout);
        resolve(value);
      };
      const receive = event => {
        if (event.source === frame.contentWindow && event.origin === location.origin &&
            event.data?.kind === 'ml-import-preview') finish(event.data.error ? null : event.data);
      };
      const timeout = setTimeout(() => finish(null), 25000);
      window.addEventListener('message', receive);
      document.body.append(frame);
    });
    if (!data?.height) return measureFallback ? W.inspectModel(file) : null;
    const thumbnail = data.thumbnail?.startsWith('data:image/webp;') ? await fetch(data.thumbnail).then(r => r.blob()) : null;
    return { height: data.height, thumbnail };
  } finally {
    frame.remove();
    URL.revokeObjectURL(url);
  }
}

async function importModel(file, fields, source = '') {
  if (!fields.name) throw new Error('Escribe un nombre para el modelo.');
  const buffer = await file.arrayBuffer();
  inspectGLB(buffer);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', buffer));
  const id = 'mod:' + Array.from(digest.slice(0, 12), byte => byte.toString(16).padStart(2, '0')).join('');
  if (source === id) throw new Error('El archivo ya es el modelo que quieres sustituir.');
  const existing = catalog.modules[id];
  if (!existing || existing.missing || (existing.dynamic && !existing.thumbnail) || (fields.folder && fields.folder !== existing.folder) || (fields.layer && fields.layer !== existing.layer)) {
    const measured = await renderImportPreview(file);
    const height = existing && !existing.missing ? existing.heightM : Number.isFinite(fields.height) ? fields.height : measured.height;
    if (height < 0.05 - 0.00001 || height > 100) throw new Error('Indica una altura entre 0.05 y 100 m.');
    const record = {
      ...fields, id, height: Math.max(0.05, height), yaw: existing?.yawDeg || 0, bytes: file.size,
      folder: fields.folder || existing?.folder, layer: fields.layer || existing?.layer,
    };
    const body = new FormData();
    body.append('meta', new Blob([JSON.stringify(record)], { type: 'application/json' }), 'modulo.json');
    body.append('glb', file, id.slice(4) + '.glb');
    if (measured.thumbnail) body.append('thumbnail', measured.thumbnail, 'miniatura.webp');
    const saved = await writeRequest('../api/save.php?module=1', body);
    if (!saved) return false;
    if (saved.id !== id) throw new Error('El servidor devolvió otro identificador para el modelo.');
    record.thumbnail = saved.thumbnail;
    catalog.modules[id] = existing && !existing.dynamic && !existing.missing
      ? { ...existing, folder: record.folder, layer: record.layer } : moduleEntry(record);
    renderCatalog();
  }
  if (source) {
    await replaceModels(source, id, fields.layer);
    return true;
  }
  if (activeTool?.id === 'modelos') {
    if (rowMode.checked) {
      rowMode.checked = false;
      rowMode.dispatchEvent(new Event('change'));
    }
    startPlacing(id);
  }
  flash(`${nameOf(id)} · disponible en la biblioteca`);
  return true;
}

async function post(action, extra = {}, options) {
  const body = new FormData();
  body.append('action', action);
  for (const [k, v] of Object.entries(extra)) body.append(k, v);
  return writeRequest(API, body, options);
}
async function writeRequest(url, body, { reportError = false } = {}) {
  function reject(message) {
    flash(message, true);
    if (reportError) throw new Error(message);
    return null;
  }
  if (!token && !await authenticateDesign()) {
    return reportError ? reject('Activa el modo diseño para subir la foto.') : null;
  }
  let r;
  try {
    r = await fetch(url, { method: 'POST', headers: { 'X-Admin-Token': token }, body, signal: AbortSignal.timeout(25000) });
  } catch {
    return reject('No se pudo conectar con el servidor.');
  }
  const d = await r.json().catch(() => ({ ok: false, error: `HTTP ${r.status}` }));
  if (r.status === 401) {
    token = '';
    sessionStorage.removeItem('ml-admin-token');
    showDesignState();
    return reject(reportError ? 'La clave ya no es válida. Vuelve a entrar en modo diseño y reintenta.' : 'Clave incorrecta');
  }
  if (!d.ok) return reject(reportError && r.status === 413 ? 'El servidor rechazó la foto por su tamaño.' : d.error || 'Error del servidor');
  sessionStorage.setItem('ml-admin-token', token);
  return d;
}
function draftData() {
  return { format: 'medialuna-world-objects', formatVersion: '1.0.0',
    environment: { ...savedClimate, wind: W.wind.serialize() }, storytelling: story,
    objects: [...records.values()], savedAt: lastSaved, publishedAt: lastPublished };
}
async function openClientPreview() {
  const tab = window.open('about:blank', '_blank');
  if (!tab) { flash('Permite abrir una pestaña para la vista previa.', true); return; }
  try {
    finishGroupScale();
    const data = structuredClone(draftData());
    const masks = Object.fromEntries(Object.entries(W.terrainLayer.masks).map(([key,value]) => [key,value.slice()]));
    const position = camera.getPosition(), target = controls.focusPoint;
    await writePreview({ data, masks, hiddenLayers:[...hiddenLayers], camera:{position:[position.x,position.y,position.z],target:[target.x,target.y,target.z]} });
    tab.location.href = './?preview=local';
  } catch(error) {
    tab.close(); flash(`No se pudo abrir la vista previa · ${error.message}`, true);
  }
}
function keepDraft() {
  clearTimeout(autosave);
  const version = revision;
  const pending = unsaved;
  const data = structuredClone(draftData());
  const masks = sampledMasks ??= Object.fromEntries(Object.entries(W.terrainLayer.masks).map(([key, value]) => [key, value.slice()]));
  const entry = { data, masks, pending, masksChanged, baseSavedAt: lastSaved };
  writing = writing.catch(() => {}).then(() => writeDraft(entry));
  return writing.then(() => {
    localRevision = version;
    updateStatus();
    return { ...entry, version };
  });
}
function localSaveFailed() {
  flash('El navegador no pudo guardar la copia local. Mantén abierto el editor.', true);
}
// La app de escritorio lo llama antes de recargar con una versión nueva:
// conserva los cambios pendientes en este equipo y la vista de la cámara.
async function prepareReload() {
  if (saving) return false;
  finishGroupScale();
  if (unsaved) await keepDraft();
  const p = camera.getPosition(), t = controls.focusPoint;
  sessionStorage.setItem('ml-resume', JSON.stringify({ position: [p.x, p.y, p.z], target: [t.x, t.y, t.z] }));
  return true;
}
async function save() {
  if (saving) return;
  finishGroupScale();
  saving = true;
  updateStatus();
  try {
    let entry;
    try { entry = await keepDraft(); }
    catch { localSaveFailed(); }
    if (!navigator.onLine) {
      if (entry) flash('Borrador guardado en este equipo. Pendiente de sincronizar.');
      return;
    }
    const data = entry?.data || structuredClone(draftData());
    const version = entry?.version ?? revision;
    const remote = await fetch(API + '?doc=draft', { cache: 'no-store', signal: AbortSignal.timeout(7000) });
    if (!remote.ok && remote.status !== 404) throw new Error('El servidor no pudo comprobar la versión del borrador.');
    const current = remote.ok ? (await remote.json()).savedAt || null : null;
    if (current !== lastSaved) {
      flash('Hay un borrador distinto en el servidor. Tu copia local sigue guardada.', true);
      return;
    }
    if (masksChanged) {
      const masks = entry?.masks || W.terrainLayer.masks;
      const files = {};
      for (const [key, bytes] of Object.entries(masks)) {
        const gzip = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));
        files[key] = await new Response(gzip).blob();
      }
      if (!await post('save_masks', files)) return;
    }
    const d = await post('save', { payload: new Blob([JSON.stringify(data)], { type: 'application/json' }) });
    if (!d) return;
    lastSaved = d.savedAt;
    if (revision === version) { unsaved = false; masksChanged = false; }
    await keepDraft().catch(localSaveFailed);
    flash(`Borrador guardado en el servidor · ${d.objects} elementos`);
  } catch (error) {
    flash(`Sin sincronizar · ${error.message}`, true);
  } finally {
    saving = false;
    updateStatus();
  }
}
function askToSync() {
  updateStatus();
  // En la app de escritorio basta la barra de estado: un diálogo la detendría.
  if (navigator.userAgent.includes('Electron/')) return;
  if (navigator.onLine && unsaved && !saving &&
      window.confirm('Hay cambios guardados en este equipo. ¿Quieres guardar el borrador en el servidor ahora?')) void save();
}
window.addEventListener('online', askToSync);
window.addEventListener('offline', updateStatus);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && unsaved && revision !== localRevision) void keepDraft().catch(localSaveFailed);
});
async function publish() {
  if (!navigator.onLine || saving) return;
  if (unsaved) await save();
  if (unsaved) return;
  try {
    const remote=await fetch(API+'?doc=draft',{cache:'no-store',signal:AbortSignal.timeout(10000)});
    if(!remote.ok || (await remote.json()).savedAt!==lastSaved){flash('El borrador del servidor cambió. Vuelve a guardar antes de publicar.',true);return;}
  } catch(error){flash(`No se pudo comprobar el borrador · ${error.message}`,true);return;}
  const d = await post('publish');
  if (d) { lastPublished = d.publishedAt; flash('Publicado: el cliente ya ve esta versión'); }
  updateStatus();
}
let flashMsg = '', flashWarn = false;
function flash(m, warn = false) { flashMsg = m; flashWarn = warn; updateStatus(); setTimeout(() => { if (flashMsg === m) { flashMsg = ''; updateStatus(); } }, 5000); }
const fmt = t => t ? new Date(t).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' }) : '—';
function updateStatus() {
  const stored = unsaved && localRevision === revision;
  const state = saving ? 'saving' : !unsaved && lastSaved ? 'saved' : stored ? 'local' : 'pending';
  saveButton.dom.dataset.saveState = state;
  saveButton.dom.setAttribute('aria-label', 'Guardar borrador · ' + ({
    saving: 'guardando', saved: 'guardado en servidor', local: 'guardado en este equipo', pending: 'pendiente',
  })[state]);
  $('#status').innerHTML = `<span>${records.size} elementos · ${selection.size} seleccionados</span>
  <span class="${unsaved ? 'warn' : ''}">${stored ? 'Guardado en este equipo · pendiente de sincronizar' : unsaved ? 'Cambios sin guardar' : 'Sin cambios pendientes'}${navigator.onLine ? '' : ' · Sin conexión'}</span>
  <span>Borrador: ${fmt(lastSaved)}</span><span>Publicado: ${fmt(lastPublished)}</span><span>Fuente: ${loaded.source}</span>
  <span id="status-message" class="${flashWarn ? 'warn' : ''}" ${flashMsg ? '' : 'hidden'}></span>`;
  $('#status-message').textContent = flashMsg;
}

mountMarkers(app, camera, canvas, story, records, (marker, position, isStory) => {
  if (isStory) {
    setTool('storytelling');
    activeTool?.selectArticle?.(marker.id);
  } else {
    setTool('numerales');
    activeTool?.selectMarker?.(marker.id);
  }
});
$('#loading').hidden = true;
setTool('select');
updateStatus();
fit();
if (navigator.onLine && params.get('modo') === 'diseno' && !token) void authenticateDesign();
globalThis.__mleditor = { prepareReload, status: () => ({ unsaved, saving }), tools, ctx, lighting, setActive: id => setTool(id), get lastClick() { return lastClick; }, pickObject, app, W, records, selection, setSelection, history, save, publish, replaceModels, setTool, controls, camera, gizmos, startPlacing, placeAt, duplicateSelected, deleteSelected };

if (restored?.pending) {
  masksChanged = restored.masksChanged ?? !!restored.masks;
  if (navigator.onLine && !resumed) setTimeout(askToSync, 0);
} else if (navigator.onLine && !restored) {
  void keepDraft().catch(localSaveFailed);
}
if ('serviceWorker' in navigator && navigator.onLine) {
  navigator.serviceWorker.register('./editor-offline.js').then(async () => {
    const registration = await navigator.serviceWorker.ready;
    const urls = [location.href, ...performance.getEntriesByType('resource')
      .filter(entry => entry.responseStatus !== 404).map(entry => entry.name)];
    if (masksUrls) for (const key of ['a', 'b', 'c', 'd']) if (masksUrls[key]) urls.push(new URL(masksUrls[key], location.href).href);
    if (!registration.active) return;
    const channel = new MessageChannel();
    channel.port1.onmessage = ({ data }) => {
      document.documentElement.dataset.offlineReady = data.missing === 0 ? 'true' : 'partial';
      channel.port1.close();
    };
    registration.active.postMessage({ type: 'prepare-editor', urls }, [channel.port2]);
  }).catch(() => {});
}
