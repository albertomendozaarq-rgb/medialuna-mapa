import { fenceMesh, followsSlope } from './fence-terrain.js?v=20270102-5';
import { foundation, floorProfile, levelRotation } from './foundations.js?v=20270102-5';
import { createBridgeFloor } from './bridge-floor.js?v=20270101-22';
import { vehicleWheels, groundVehicle } from './vehicle-ground.js?v=20270101-20';
import { parkLights } from './vehicle-lights.js?v=20270101-22';
import { mountCharacter, characterMotion, flightAltitude, isFlying } from './animated-characters.js?v=20270101-20';
// Media Luna · escena PlayCanvas a partir de Media Luna World Data
// ------------------------------------------------------------------------
// Compartido por el visualizador (pc/index.html) y el editor (pc/editor.html).
//
//  · Terreno INEGI con 12 suelos pintables (terrain-layer.js).
//  · Especies procedurales: un LOTE por (tipo, variante). Cada lote dibuja
//    todos sus ejemplares con instancing (una llamada por pieza).
//  · Modelos GLB publicados: una entidad por ejemplar, en un lote estático.
//  · Los lotes se reconstruyen en milisegundos cuando un objeto entra o sale
//    (el editor «levanta» los objetos seleccionados para moverlos).
import { replaceOldModels } from './replacements.js?v=20270102-5';
import { replaceOldPlants, swayMaterial } from './flora.js?v=20270101-2';
import { createRoutePlayer, defaultHeading, footprint, motionKind, trafficKind } from './motion-route.js?v=20270101-22';
import { createTraffic } from './traffic.js?v=20270101-22';
import { createGate, slideGate } from './gates.js?v=20270101-1';
import { createWind, windPart } from './wind.js?v=20270101-2';
import { applySurfaces } from './surfaces.js?v=20270101-23';
import { createReliefLibrary } from './relief-textures.js?v=20261230-7';
import { finishRanchModel, animateRanchWater } from './ranch-finish.js?v=20270101-23';
import * as pc from 'playcanvas';
import { loadCatalog, modelBounds, moduleUrl } from './catalog-assets.js?v=20270101-20';
import { createTerrain } from './terrain-layer.js?v=20270101-24';

export const SERVER = 'https://mapamedialuna.albertovelasco.com.mx';

// Objetos: publicado / borrador del servidor; si no hay, la exportación
// inicial del repositorio.
// Máscaras de suelo guardadas en el servidor (borrador/publicado); si no hay,
// las del repositorio.
async function worldResponse(url) {
  let failure;
  for (let attempt=0; attempt<2; attempt++) {
    try {
      const response=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(15000)});
      if (response.ok || response.status===404) return response;
      failure=Error(`El servidor respondió ${response.status}.`);
      if(response.status<500 && response.status!==429) break;
    } catch(error) { failure=error; }
  }
  throw failure || Error('No se pudo consultar el mapa.');
}
export async function masksFor(doc = 'published', apiBase = '../api/') {
  const response=await worldResponse(`${apiBase}world.php?masks=${doc}`);
  if(response.status===404)return null;
  const data=await response.json();
  if(!data?.a||!data?.b||!data?.c)throw Error('El servidor no devolvió las máscaras de suelo completas.');
  return {a:apiBase+data.a,b:apiBase+data.b,c:apiBase+data.c,...(data.d?{d:apiBase+data.d}:{}),source:doc};
}
export async function loadObjects(worldBase, doc = 'published', apiBase = '../api/') {
  const response=await worldResponse(`${apiBase}world.php?doc=${doc}`);
  if(response.ok){
    const data=await response.json();
    if(!Array.isArray(data.objects))throw Error('El servidor no devolvió una lista válida de elementos.');
    return {objects:removeOverlappingEntrance(data),source:doc,meta:data};
  }
  const initial=await fetch(worldBase+'objects.json');
  if(!initial.ok)throw Error('No se pudo abrir el mapa inicial.');
  return {objects:await initial.json(),source:'repositorio',meta:null};
}

function removeOverlappingEntrance(data) {
  const old = data.objects.find(o => o.id === 'obj-001073' && o.type === 'mod:5feedec3b0350d925a1e6d73');
  const current = data.objects.find(o => o.id === 'obj-001282' && o.type === 'mod:1ff0c7adae95a98eaeb5ff21');
  if (!old || !current || old.motionRoute || old.light || Object.keys(old.surfaces || {}).length ||
      (old.title && current.title) || (old.label && current.label) ||
      (old.annotation && current.annotation)) return data.objects;
  const subjects = [...(data.storytelling?.markers || []), ...(data.storytelling?.stories || [])];
  if (subjects.some(item => item.objectId === old.id)) return data.objects;
  const distance = Math.hypot(...old.position.map((coordinate, axis) => coordinate - current.position[axis]));
  if (distance >= 0.75) return data.objects;
  return data.objects.filter(o => o !== old).map(o => o === current ? {
    ...current,
    title: current.title || old.title,
    label: current.label || old.label,
    annotation: current.annotation || old.annotation,
  } : o);
}

const ROUTES_RESTART_MS = 60 * 60 * 1000;

export async function createWorld(app, { worldBase, objects, modbase = null, masksUrls = null, localMasks = null, batchModules = true, windSettings, requestWindFrame, animateRoutes = false, onProgress = () => {} }) {
  const device = app.graphicsDevice;
  const getJSON = p => fetch(worldBase + p).then(r => { if (!r.ok) throw Error(`${p}: ${r.status}`); return r.json(); });
  const [catalog, heightmap, env] = await Promise.all([loadCatalog(worldBase), getJSON('terrain/heightmap.json'), getJSON('environment.json')]);
  const H = heightmap, { x0, x1, z0, z1 } = H.bounds;

  const isOnTerrain = (x, z) => x >= x0 && x <= x1 && z >= z0 && z <= z1;
  const isLayerVisible = layer => !layerHidden.has(layer);

  function heightAt(x, z) {
    const fx = pc.math.clamp((x - x0) / (x1 - x0) * (H.NX - 1), 0, H.NX - 1), fz = pc.math.clamp((z - z0) / (z1 - z0) * (H.NZ - 1), 0, H.NZ - 1);
    const ix = Math.min(H.NX - 2, Math.floor(fx)), iz = Math.min(H.NZ - 2, Math.floor(fz)), tx = fx - ix, tz = fz - iz;
    const e = (i, j) => H.elev[j * H.NX + i];
    return (e(ix, iz) * (1 - tx) + e(ix + 1, iz) * tx) * (1 - tz) + (e(ix, iz + 1) * (1 - tx) + e(ix + 1, iz + 1) * tx) * tz - (H.elevBase ?? 0);
  }

  const loadAsset = (url, type, data = {}, filename) => new Promise((ok, fail) => {
    const asset = new pc.Asset(url, type, { url, filename }, data);
    asset.once('load', () => ok(asset));
    asset.once('error', e => {
      app.assets.remove(asset);
      fail(Error(`${url}: ${e}`));
    });
    app.assets.add(asset);
    app.assets.load(asset);
  });

  const load = async (url, type) => (await loadAsset(url, type)).resource;

  function measureModel(container) {
    const entity = container.instantiateRenderEntity();
    app.root.addChild(entity);
    try {
      const bounds = modelBounds(entity);
      const height = bounds?.halfExtents.y * 2;
      if (!(height > 0.00001) || !Number.isFinite(height)) throw new Error('El GLB no tiene una altura válida');
      const { x, y, z } = bounds.center;
      return { height, offset: [-x, height / 2 - y, -z] };
    } finally {
      entity.destroy();
    }
  }

  async function inspectModel(file) {
    const url = URL.createObjectURL(file);
    let asset;
    try {
      asset = await loadAsset(url, 'container', {}, file.name);
      return measureModel(asset.resource);
    } finally {
      if (asset) { app.assets.remove(asset); asset.unload(); }
      URL.revokeObjectURL(url);
    }
  }

  // ------------------------------------------------------------ terreno
  // 12 suelos pintables con textura real (ver terrain-layer.js).
  const terrainLayer = await createTerrain(app, { worldBase, heightmap: H, masksUrls, localMasks });
  const terrain = terrainLayer.entity;
  const bridges = createBridgeFloor(isLayerVisible);
  const floors = new Map(), profiles = new Map();
  const isSupport = o => o.type === 'puente' || isBuilding(o);
  const changedFloors = new Set();
  let loadingObjects = true;
  function registerFloor(o) {
    const key = keyOf(o);
    if (!profiles.has(key)) {
      const parts = batches.get(key)?.parts;
      if (!parts) return;
      profiles.set(key, floorProfile(parts));
    }
    const profile = profiles.get(key);
    if (!profile) return;
    const matrix = objectMatrix(o);
    if (!loadingObjects && floors.has(o.id)) changedFloors.add(floors.get(o.id));
    floors.set(o.id, { profile, layer:o.layer, inverse:matrix.clone().invert().data,
      y:matrix.data[13] + profile.y*matrix.data[5] });
    if (!loadingObjects) changedFloors.add(floors.get(o.id));
  }
  function covers({profile,inverse:m},x,z) {
    return profile.contains(m[0]*x+m[8]*z+m[12], m[2]*x+m[10]*z+m[14]);
  }
  function buildingAt(x,z) {
    let top;
    for (const floor of floors.values()) {
      const {layer,y} = floor;
      if (!isLayerVisible(layer) || y <= top) continue;
      if (covers(floor,x,z)) top = y;
    }
    return top;
  }
  const routeHeightAt = (x, z) => bridges.at(x, z, buildingAt(x,z) ?? heightAt(x, z));
  const wheelHeightAt = (x, z) => bridges.at(x, z, buildingAt(x,z) ?? terrainLayer.wheelHeightAt(x, z));
  const fenceGround = {grid:terrainLayer.grid, wheelHeightAt};
  function restOnSurface(entity, record) {
    if (record.manualHeight || isSupport(record) || isFlying(record.type)) return;
    const kind = trafficKind(record, motionKind(record, catalog));
    if (kind !== 'vehicle') {
      const [x, y, z] = record.position;
      entity.setLocalPosition(x, bridges.at(x, z, buildingAt(x,z) ?? y), z);
    }
    if (kind !== 'vehicle') return;
    groundVehicle(entity, vehicleWheels(entity, record.type), wheelHeightAt);
  }
  const getRelief = createReliefLibrary(device, worldBase, terrainLayer.soils);
  const textureFor = key => getRelief(key)?.then(maps => {
    app.renderNextFrame = true;
    return maps;
  });
  // ------------------------------------------------------------ objetos
  const instancingFormat = pc.VertexFormat.getDefaultInstancingFormat(device);
  const holder = new pc.Entity('objetos');
  app.root.addChild(holder);
  animateRanchWater(app, requestWindFrame);
  const wind = createWind(app, windSettings ?? env.environment?.wind, requestWindFrame);
  const batches = new Map();   // "tipo|variante" -> { parts, members:Set(id), entities:[] }
  const modules = new Map();
  const characters = new Map();
  const characterContainers = new Map();   // id de tipo -> { container, entry }
  const records = new Map();   // id de objeto -> registro World Data
  const styled = new Map(); // objetos procedurales con materiales propios
  const lifted = new Set();    // ids sacados de su lote (selección del editor)
  const moduleEntities = new Map(); // id de objeto -> entidad (modelos GLB)
  const modulesBatch = batchModules && app.batcher ? app.batcher.addGroup('modelos', false, 400) : null;
  const assetLoads = new Map();
  const layerHidden = new Set();
  const stats = { batches: 0, objects: 0, missing: 0 };

  const keyOf = o => `${o.type}|${(o.procedural?.variant ?? 0) % (catalog.procedural[o.type]?.variants?.length || 1)}`;
  function isBuilding(o) {
    if (followsSlope(o.type) || o.type === 'letrero-servicios-spa') return false;
    const entry = catalog.procedural[o.type] || catalog.modules[o.type];
    return o.type === 'banos' || entry?.category === 'buildings' || o.category === 'buildings' ||
      o.layer === 'edificios' || o.layer === 'edificios-contexto';
  }
  function objectMatrix(o) {
    const rotation = new pc.Quat(...o.rotation.quaternion);
    return new pc.Mat4().setTRS(new pc.Vec3(...o.position),
      isBuilding(o) || followsSlope(o.type) ? levelRotation(rotation) : rotation, new pc.Vec3(...o.scale));
  }
  const footings = new WeakMap();
  function fitStructure(entity, record) {
    if (followsSlope(record.type)) {
      entity.setLocalRotation(levelRotation(entity.getLocalRotation()));
      const matrix = entity.getWorldTransform();
      const batch = batches.get(keyOf(record));
      if (!batch) return;
      const renders = entity.findComponents('render');
      batch.parts.forEach((part, i) => {
        const render = renders[i];
        render.entity.setLocalPosition(0,0,0);
        render.entity.setLocalEulerAngles(0,0,0);
        render.entity.setLocalScale(1,1,1);
        render.meshInstances[0].mesh = fenceMesh(device, part, [matrix], fenceGround, true, [record.manualHeight]);
      });
      return;
    }
    footings.get(entity)?.destroy();
    footings.delete(entity);
    if (!isBuilding(record)) return;
    entity.setLocalRotation(levelRotation(entity.getLocalRotation()));
    const matrix = entity.getWorldTransform(), inv = matrix.clone().invert();
    const parts = entity.findComponents('render').flatMap(render => render.meshInstances.map(mi => ({
      mesh: mi.mesh, material: mi.material, local: new pc.Mat4().mul2(inv, mi.node.getWorldTransform()),
    })));
    if (record.type.startsWith('mod:') && !profiles.has(keyOf(record))) profiles.set(keyOf(record),floorProfile(parts));
    const base = foundation(device, parts, [matrix], terrainLayer.wheelHeightAt, true);
    if (base) { entity.addChild(base); footings.set(entity, base); }
  }


  async function loadProceduralType(type, entry) {
    // Conservar los pivotes de las ruedas también al estacionar.
    if (entry.animated || entry.category === 'vehicles') {
      if (!characterContainers.has(entry.file)) characterContainers.set(entry.file, load(worldBase + entry.file, 'container').then(async container => {
        const model = container.instantiateRenderEntity();
        await finishRanchModel(model, type, device, textureFor, entry.category);
        model.destroy();
        return container;
      }).catch(error => { characterContainers.delete(entry.file); throw error; }));
      characters.set(type, await characterContainers.get(entry.file));
      return;
    }
    const container = await load(worldBase + entry.file, 'container');
    const root = container.instantiateRenderEntity();
    await finishRanchModel(root, type, device, textureFor, entry.category);
    if (type === 'vid') for (const material of new Set(root.findComponents('render').flatMap(r => r.meshInstances.map(mi => mi.material)))) {
      swayMaterial(material, device, { sway: .05, height: entry.heightM, branch: .05, flex: false });
      material.update();
    }
    for (let n = 0; n < entry.variants.length; n++) {
      const variant = root.findByName(`variant-${n}`);
      if (!variant) continue;
      const inv = variant.getWorldTransform().clone().invert();
      const parts = [];
      for (const r of variant.findComponents('render')) {
        const local = new pc.Mat4().mul2(inv, r.entity.getWorldTransform());
        const response = entry.flora ? null : windPart(type, entry, variant, r.entity, local, inv);
        const lod = r.entity.name === 'lod-alta' ? 0 : r.entity.name === 'lod-baja' ? 1 : undefined;
        for (const mi of r.meshInstances) {
          parts.push({ mesh: mi.mesh, material: mi.material, name: r.entity.name, local, aabb: mi.aabb.clone(), wind: response, lod });
        }
      }
      batches.set(`${type}|${n}`, { type, variant: n, parts, members: new Set(), entities: [], windParts: [] });
    }
    // La raíz no se agrega a la escena ni se destruye: comparte mallas.
  }

  async function loadModuleType(id, entry) {
    if (entry.missing || !entry.server) return;
    const url = moduleUrl(id, entry, modbase);
    const container = await load(url, 'container');
    const model = container.instantiateRenderEntity();
    await finishRanchModel(model, id, device, textureFor, entry.category);
    model.destroy();
    let normalization = entry.normalization;
    if (!normalization) {
      const measured = measureModel(container);
      normalization = { offset: measured.offset, scale: entry.heightM / measured.height, yawDeg: entry.yawDeg };
    }
    modules.set(id, { container, normalization, dynamic: entry.dynamic, keepSeparate: entry.keepSeparate });
  }

  // La escena sólo precarga tipos colocados. Las solicitudes simultáneas
  // de un mismo tipo comparten su carga, incluso durante la colocación.
  function loadType(type) {
    const module = catalog.modules[type];
    const procedural = catalog.procedural[type];
    if (!procedural && (!module?.server || module.missing)) {
      return Promise.reject(new Error(`Recurso no disponible: ${type}`));
    }
    if (!assetLoads.has(type)) {
      const request = procedural ? loadProceduralType(type, procedural) : loadModuleType(type, module);
      assetLoads.set(type, request.catch(error => {
        assetLoads.delete(type);
        throw error;
      }));
    }
    return assetLoads.get(type);
  }

  // (Re)construye el lote: una instancia por miembro no levantado y visible.
  function rebuild(key) {
    const b = batches.get(key);
    if (!b) return;
    for (const e of b.entities) e.destroy();
    b.entities = [];
    for (const part of b.windParts) wind.parts.delete(part);
    b.windParts = [];
    const list = [...b.members].filter(id => !lifted.has(id) && !styled.has(id) && !layerHidden.has(records.get(id)?.layer)).map(id => records.get(id));
    b.lod = null;
    if (!list.length) return;
    const mats = list.map(o => {
      const matrix = objectMatrix(o);
      if (!isSupport(o) && !o.manualHeight && !isFlying(o.type)) {
        const [x,y,z] = o.position;
        matrix.data[13] = bridges.at(x,z,buildingAt(x,z) ?? y);
      }
      return matrix;
    });
    if (followsSlope(b.type)) {
      // Las secciones ya no son idénticas: agrupar por material en lotes
      // acotados para no duplicar una entidad por cada metro de cerca.
      for (let i=0; i<mats.length; i+=24) {
        const group = mats.slice(i,i+24);
        const entity = new pc.Entity(b.type);
        const meshInstances = b.parts.map(part =>
          new pc.MeshInstance(fenceMesh(device, part, group, fenceGround, false, list.slice(i,i+24).map(o=>o.manualHeight)), part.material));
        entity.addComponent('render', { meshInstances, castShadows: true, receiveShadows: true });
        holder.addChild(entity);
        b.entities.push(entity);
      }
      return;
    }
    const detail = b.parts.some(part => part.lod !== undefined) ? { mats, near: null, levels: [[], []],
      reach: list.map(o => nearDistance(catalog.procedural[o.type].heightM * Math.max(...o.scale))) } : null;
    for (const part of b.parts) {
      const data = new Float32Array(mats.length * 16);
      const rest = mats.map(m => new pc.Mat4().mul2(m, part.local));
      rest.forEach((m, i) => data.set(m.data, i * 16));
      const vb = new pc.VertexBuffer(device, instancingFormat, mats.length, {
        data, usage: part.wind || detail ? pc.BUFFER_DYNAMIC : pc.BUFFER_STATIC,
      });
      if (part.wind) {
        const dynamic = { buffer: vb, data, rest, degrees: part.wind.degrees,
          pivots: mats.map(matrix => matrix.transformPoint(part.wind.pivot)) };
        b.windParts.push(dynamic);
        wind.parts.add(dynamic);
      }
      const inst = new pc.MeshInstance(part.mesh, part.material);
      inst.setInstancing(vb, false);
      // The directional shadow renderer fits its depth range to caster AABBs.
      // Instanced meshes otherwise report only the untransformed source mesh.
      const bounds = new pc.BoundingBox();
      const instanceBounds = new pc.BoundingBox();
      for (let i = 0; i < rest.length; i++) {
        instanceBounds.setFromTransformedAabb(part.mesh.aabb, rest[i]);
        if (i === 0) bounds.copy(instanceBounds);
        else bounds.add(instanceBounds);
      }
      if (part.wind) bounds.halfExtents.addScalar(2);
      inst.setCustomAabb(bounds);
      const e = new pc.Entity();
      e.addComponent('render', { meshInstances: [inst], castShadows: true, receiveShadows: true });
      holder.addChild(e);
      b.entities.push(e);
      if (part.lod !== undefined) detail.levels[part.lod].push({ inst, entity: e, buffer: vb, data, rest });
    }
    const buildings = mats.filter((_,i) => isBuilding(list[i]));
    if (buildings.length) {
      const base = foundation(device, b.parts, buildings, terrainLayer.wheelHeightAt);
      if (base) { holder.addChild(base); b.entities.push(base); }
    }
    b.lod = detail;
    if (detail) updateDetail(b, true);
  }

  // Cerca de la cámara se dibuja la planta completa; lejos, su versión ligera.
  const coarse = matchMedia('(pointer: coarse)').matches;
  const nearDistance = height => Math.min(coarse ? 24 : 46, Math.max(coarse ? 7 : 12, height * (coarse ? 3 : 5)));
  const eye = new pc.Vec3(Infinity, 0, 0);
  function updateDetail(b, force = false) {
    const { mats, near, reach, levels } = b.lod;
    const next = mats.map((m, i) => {
      const dx = m.data[12] - eye.x, dy = m.data[13] - eye.y, dz = m.data[14] - eye.z, limit = reach[i] * (near?.[i] ? 1.12 : 1);
      return dx * dx + dy * dy + dz * dz < limit * limit;
    });
    if (!force && next.every((value, i) => value === near[i])) return false;
    b.lod.near = next;
    levels.forEach((parts, level) => {
      for (const part of parts) {
        let count = 0;
        for (let i = 0; i < mats.length; i++) if (next[i] === (level === 0)) part.data.set(part.rest[i].data, count++ * 16);
        part.entity.enabled = count > 0;
        part.inst.instancingCount = count;
        if (count) part.buffer.setData(part.data.buffer);
      }
    });
    return true;
  }
  app.on('update', () => {
    const camera = app.root.findComponent('camera')?.entity;
    if (!camera || camera.getPosition().distance(eye) < 2.5) return;
    eye.copy(camera.getPosition());
    let changed = false;
    for (const b of batches.values()) if (b.lod && updateDetail(b)) changed = true;
    if (changed) requestWindFrame ? requestWindFrame() : app.renderNextFrame = true;
  });

  const articulatedTypes = new Set(['persona', 'sombrero', 'caballo', 'yegua', 'burrita', 'burrito', 'suv', 'pickup', 'guayin', 'utv', 'tractor']);
  const articulatedModels = new Map();
  async function prepareMotion(type) {
    if (characters.has(type) || !articulatedTypes.has(type)) return null;
    if (!articulatedModels.has(type)) {
      const loading = load(`./motion-models/${type}.glb?v=20270101-7`, 'container').then(async container => {
        const model=container.instantiateRenderEntity(); await finishRanchModel(model,type,device,textureFor,catalog.procedural[type]?.category); model.destroy(); return container;
      }).catch(error => {
        articulatedModels.delete(type);
        console.warn('Modelo articulado:', error);
        return null;
      });
      articulatedModels.set(type, loading);
    }
    return articulatedModels.get(type);
  }

  // Entidad independiente de un objeto (modelos GLB siempre; especies
  // cuando el editor las selecciona para moverlas).
  function standaloneEntity(o, articulated = null) {
    const pivot = new pc.Entity(o.id);
    pivot.setLocalPosition(...o.position);
    pivot.setLocalRotation(new pc.Quat(...o.rotation.quaternion));
    pivot.setLocalScale(...o.scale);
    if (characters.has(o.type)) {
      const container = characters.get(o.type), entry = catalog.procedural[o.type];
      const model = container.instantiateRenderEntity({ castShadows: true, receiveShadows: true });
      // Los modelos articulados antiguos ya usan metros.
      if (entry.animated) {
        model.setLocalScale(model.getLocalScale().clone().mulScalar(entry.heightM));
        model.setLocalPosition(model.getLocalPosition().clone().mulScalar(entry.heightM));
      }
      pivot.addChild(model);
      mountCharacter(pivot, model, container, o, animateRoutes);
    } else if (articulated) {
      pivot.addChild(articulated.instantiateRenderEntity({ castShadows: true, receiveShadows: true }));
    } else if (o.type.startsWith('mod:')) {
      const m = modules.get(o.type);
      if (!m) return pivot;
      const nz = m.normalization, wrap = new pc.Entity();
      wrap.setLocalEulerAngles(0, nz.yawDeg, 0);
      wrap.setLocalScale(nz.scale, nz.scale, nz.scale);
      const moving = animateRoutes && o.motionRoute?.points?.length >= 2;
      const batchGroupId = moving || m.keepSeparate || Object.keys(o.surfaces || {}).length ? -1 : modulesBatch?.id;
      const model = m.container.instantiateRenderEntity({ castShadows: true, receiveShadows: true, batchGroupId });
      if (m.dynamic) model.setLocalPosition(model.getLocalPosition().clone().add(new pc.Vec3(...nz.offset)));
      else model.setLocalPosition(...nz.offset);
      wrap.addChild(model); pivot.addChild(wrap);
      if(m.container.animations?.length) mountCharacter(pivot,model,m.container,o,animateRoutes);
      if (wind.addModel(model)) {
        for (const render of model.findComponents('render')) render.batchGroupId = -1;
      }
    } else {
      const b = batches.get(keyOf(o));
      for (const part of b?.parts || []) {
        if (part.lod === 1) continue;
        const e = new pc.Entity(part.name || part.material.name || 'Superficie');
        e.addComponent('render', { meshInstances: [new pc.MeshInstance(part.mesh, part.material)], castShadows: true, receiveShadows: true });
        const t = part.local;
        e.setLocalPosition(t.getTranslation()); e.setLocalRotation(new pc.Quat().setFromMat4(t)); e.setLocalScale(t.getScale());
        pivot.addChild(e);
      }
    }
    applySurfaces(pivot, o.surfaces, textureFor);
    if (trafficKind(o, motionKind(o, catalog)) === 'vehicle') parkLights(pivot);
    restOnSurface(pivot, o);
    fitStructure(pivot, o);
    return pivot;
  }

  function refreshStyled(o) {
    const previous = styled.get(o.id);
    const parkedVehicle = catalog.procedural[o.type]?.category === 'vehicles' &&
      !(animateRoutes && o.motionRoute?.points?.length >= 2);
    const gate = !!catalog.procedural[o.type]?.gate; // su hoja se mueve aparte
    if (lifted.has(o.id) || (!parkedVehicle && !gate && !Object.keys(o.surfaces || {}).length)) {
      previous?.destroy();
      styled.delete(o.id);
      return;
    }
    const entity = previous || standaloneEntity(o);
    if (!previous) {
      holder.addChild(entity);
      styled.set(o.id, entity);
    } else {
      entity.setLocalPosition(...o.position);
      entity.setLocalRotation(new pc.Quat(...o.rotation.quaternion));
      entity.setLocalScale(...o.scale);
      applySurfaces(entity, o.surfaces, textureFor);
      restOnSurface(entity, o);
      fitStructure(entity, o);
    }
    entity.enabled = !layerHidden.has(o.layer);
  }

  function refreshDeckUsers() {
    // Al elevar, trasladar o quitar un edificio, actualizar sólo los objetos
    // de su huella anterior y nueva. No modificar el mapa al cargar u ocultar.
    if (changedFloors.size) {
      const affected = new Set();
      for (const o of records.values()) {
        if (o.manualHeight || isSupport(o) || isFlying(o.type) || activeRoutes.has(o.id)) continue;
        const [x,,z] = o.position;
        for (const floor of changedFloors) {
          if (!covers(floor,x,z)) continue;
          o.position[1] = +wheelHeightAt(x,z).toFixed(4);
          if (!moduleEntities.has(o.id)) affected.add(keyOf(o));
          break;
        }
      }
      changedFloors.clear();
      affected.forEach(rebuild);
    }
    for (const [id, entity] of styled) {
      if (!activeRoutes.has(id)) restOnSurface(entity, records.get(id));
    }
    for (const [id, entity] of moduleEntities) {
      if (!activeRoutes.has(id)) restOnSurface(entity, records.get(id));
    }
  }

  function addRecord(o, { rebuildNow = true } = {}) {
    records.set(o.id, o);
    if (o.type.startsWith('mod:') || characters.has(o.type)) {
      if (!modules.has(o.type) && !characters.has(o.type)) { stats.missing++; return; }
      const e = standaloneEntity(o);
      moduleEntities.set(o.id, e);
      holder.addChild(e);
      e.enabled = !layerHidden.has(o.layer);
    } else {
      const b = batches.get(keyOf(o));
      if (!b) { stats.missing++; return; }
      b.members.add(o.id);
      if (o.type === 'puente') {
        bridges.set(o, objectMatrix(o));
        if (rebuildNow) refreshDeckUsers();
      }
      refreshStyled(o);
      if (rebuildNow) rebuild(keyOf(o));
    }
    if (isBuilding(o)) {
      registerFloor(o);
      if (rebuildNow) refreshDeckUsers();
    }
    stats.objects++;
  }

  function removeRecord(id, { rebuildNow = true } = {}) {
    const o = records.get(id);
    if (!o) return;
    records.delete(id);
    if (isSupport(o)) {
      if (floors.has(id)) changedFloors.add(floors.get(id));
      floors.delete(id);
      bridges.remove(id);
      if (rebuildNow) refreshDeckUsers();
    }
    lifted.delete(id);
    styled.get(id)?.destroy();
    styled.delete(id);
    if (moduleEntities.has(id)) {
      moduleEntities.get(id).destroy();
      moduleEntities.delete(id);
    } else {
      const batch = batches.get(keyOf(o));
      if (!batch?.members.delete(id)) { stats.missing--; return; }
      if (rebuildNow) rebuild(keyOf(o));
    }
    stats.objects--;
  }

  function changeRecords(items, add) {
    for (const object of items) {
      if (add) addRecord(object, { rebuildNow: false });
      else removeRecord(object.id, { rebuildNow: false });
    }
    new Set(items.map(keyOf)).forEach(rebuild);
    if (items.some(isSupport)) refreshDeckUsers();
  }

  // Aplica a la escena el registro ya modificado (posición, rotación…).
  function updateRecord(o) {
    if (isSupport(o)) {
      if (isBuilding(o)) registerFloor(o);
      else bridges.set(o, objectMatrix(o));
      refreshDeckUsers();
    }
    if (moduleEntities.has(o.id)) {
      const e = moduleEntities.get(o.id);
      e.setLocalPosition(...o.position); e.setLocalRotation(new pc.Quat(...o.rotation.quaternion)); e.setLocalScale(...o.scale);
      applySurfaces(e, o.surfaces, textureFor);
      restOnSurface(e, o);
      fitStructure(e, o);
    } else if (!lifted.has(o.id)) { refreshStyled(o); rebuild(keyOf(o)); }
  }

  function updateScales(scales) {
    const changed = new Set();
    let deckChanged = false;
    for (const [id, scale] of scales) {
      const record = records.get(id);
      if (!record) continue;
      record.scale = [...scale];
      if (isSupport(record)) {
        if (isBuilding(record)) registerFloor(record);
        else bridges.set(record, objectMatrix(record));
        deckChanged = true;
      }
      const module = moduleEntities.get(id) || styled.get(id);
      if (module) {
        module.setLocalScale(...scale);
        restOnSurface(module, record);
        fitStructure(module, record);
      }
      else if (!lifted.has(id)) changed.add(keyOf(record));
    }
    changed.forEach(rebuild);
    if (deckChanged) refreshDeckUsers();
  }

  function lift(ids) {
    const keys = new Set();
    for (const id of ids) { const o = records.get(id); if (o && !moduleEntities.has(id) && !o.type.startsWith('mod:')) { lifted.add(id); refreshStyled(o); keys.add(keyOf(o)); } }
    keys.forEach(rebuild);
  }
  function drop(ids) {
    const keys = new Set();
    for (const id of ids) { const o = records.get(id); if (o && lifted.delete(id)) { refreshStyled(o); keys.add(keyOf(o)); } }
    keys.forEach(rebuild);
  }

  function setLayerVisible(layer, visible) {
    if (visible) layerHidden.delete(layer); else layerHidden.add(layer);
    for (const [id, e] of moduleEntities) e.enabled = !layerHidden.has(records.get(id)?.layer);
    for (const [id, e] of styled) e.enabled = !layerHidden.has(records.get(id)?.layer);
    for (const key of batches.keys()) rebuild(key);
    refreshDeckUsers();
  }

  // Radio aproximado para seleccionar con el puntero.
  function pickSphere(o) {
    const c = catalog.procedural[o.type] || catalog.modules[o.type] || {};
    const h = (c.heightM || 2) * Math.max(...o.scale);
    return { center: new pc.Vec3(o.position[0], (o.manualHeight || isSupport(o) || isFlying(o.type) ? o.position[1] : buildingAt(o.position[0],o.position[2]) ?? o.position[1]) + h * 0.45, o.position[2]), radius: Math.max(0.6, h * 0.55) };
  }

  replaceOldPlants(objects);
  replaceOldModels(objects, catalog);
  // Un ave en vuelo guardada a ras de suelo sube a su altura de vuelo.
  for (const o of objects) if (isFlying(o.type)) {
    const ground = heightAt(o.position[0], o.position[2]);
    o.position[1] = +(ground + flightAltitude(o, ground)).toFixed(4);
  }

  // Carga.
  const types = new Set(objects.map(o => o.type));
  const jobs = [...types].map(type => loadType(type).catch(err => console.error(type, err)));
  let done = 0;
  jobs.forEach(j => j.then(() => onProgress(++done / jobs.length)));
  await Promise.all(jobs);

  const routePlayers = [];
  const activeRoutes = new Set();
  for (const o of objects) if (isSupport(o)) addRecord(o, { rebuildNow: false });
  for (const o of objects) if (!isSupport(o)) addRecord(o, { rebuildNow: false });
  loadingObjects = false;
  if (animateRoutes) {
    const animated = objects.filter(o => o.motionRoute?.points?.length >= 2 &&
      motionKind(o, catalog));
    const models = await Promise.all(animated.map(o => prepareMotion(o.type)));
    for (const [index, o] of animated.entries()) {
      const kind = motionKind(o, catalog);
      const isModule = moduleEntities.has(o.id);
      if (!isModule && !batches.has(keyOf(o))) continue;
      const custom = models[index] ? null : styled.get(o.id);
      const entity = isModule ? moduleEntities.get(o.id) : custom || standaloneEntity(o, models[index]);
      if (!isModule && !custom) holder.addChild(entity);
      const player = createRoutePlayer(entity, o, kind, heightAt, { isOnTerrain, isLayerVisible, wheelHeightAt, routeHeightAt, restOnSurface });
      if (!player) { if (!isModule && !custom) entity.destroy(); continue; }
      if (!isModule) {
        lifted.add(o.id);
        if (!custom) refreshStyled(o);
      }
      routePlayers.push(player);
      activeRoutes.add(o.id);
    }
  }
  if (animateRoutes && moduleEntities.size) {
    let elapsed = 0, frame = 0;
    app.on('update', dt => {
      if (document.hidden) return;
      elapsed += dt; frame += dt;
      if (frame < .05) return;
      frame = 0;
      let animated=false;
      for (const [id, entity] of moduleEntities) {
        const record = records.get(id);
        if (entity.enabled && !activeRoutes.has(id)) { if(characterMotion(entity,false,1,elapsed+id.length)) animated=true; }
      }
      if(animated) requestWindFrame?.();
    });
  }
  // Portones automáticos colocados en el mapa.
  function gatesInScene() {
    const gates = [];
    for (const o of records.values()) {
      const settings = catalog.procedural[o.type]?.gate;
      if (!settings || !batches.has(keyOf(o))) continue;
      const axis = new pc.Quat(...o.rotation.quaternion).transformVector(new pc.Vec3(1, 0, 0));
      const size = Math.hypot(axis.x, axis.z) || 1;
      gates.push(createGate(settings, { x: o.position[0], z: o.position[2], dx: axis.x / size, dz: axis.z / size, scale: o.scale[0] }, {
        present: () => isLayerVisible(o.layer), show: (distance, moving) => slideGate(styled.get(o.id), distance, moving),
      }));
    }
    return gates;
  }
  function trafficFor(players) {
    const gates = gatesInScene();
    const agents = players.filter(player => !player.flying).map(player => player.agent);
    const moving = new Set(players.map(player => player.record.id));
    const obstacles = [];
    if (!agents.some(a => a.kind === 'vehicle')) return createTraffic(agents, [], gates);
    for (const o of records.values()) {
      if (moving.has(o.id) || isFlying(o.type)) continue;
      const kind = trafficKind(o, motionKind(o, catalog));
      if (!['vehicle', 'animal', 'person'].includes(kind)) continue;
      const [x, , z] = o.position;
      if (!isOnTerrain(x, z)) continue;
      const entity = moduleEntities.get(o.id);
      if (!entity && !batches.has(keyOf(o))) continue;
      const heading = defaultHeading(o.type);
      const rotation = new pc.Quat(...o.rotation.quaternion);
      const direction = rotation.transformVector(new pc.Quat().setFromEulerAngles(0, -heading, 0)
        .transformVector(new pc.Vec3(0, 0, 1)));
      const half = entity ? footprint(entity, heading, kind, o.category) :
        { l: (kind === 'vehicle' ? 2.5 : .65) * o.scale[0], w: (kind === 'vehicle' ? 1 : .35) * o.scale[2] };
      obstacles.push({
        fixed: true, body: { x, z, dx: direction.x, dz: direction.z },
        agent: { kind, half, speed: 0, get present() { return isLayerVisible(o.layer); } },
      });
    }
    return createTraffic(agents, obstacles, gates, bridges);
  }
  const traffic = trafficFor(routePlayers);
  if (routePlayers.length) {
    for (const player of routePlayers) player.step(0);
    requestWindFrame?.();
    // Cada hora todos vuelven a empezar, aunque hayan terminado su ruta, para
    // que una visita larga no acabe con el rancho quieto.
    let started = performance.now();
    app.on('update', dt => {
      if (document.hidden) return;
      let moved = traffic.moving;
      if (performance.now() - started >= ROUTES_RESTART_MS) {
        started = performance.now();
        traffic.reset();
        for (const player of routePlayers) player.restart();
      }
      traffic.update(dt);
      for (const player of routePlayers) {
        if (player.finished) continue;
        player.step(dt);
        moved = true;
      }
      if (moved) requestWindFrame?.();
    });
  }
  for (const key of batches.keys()) rebuild(key);
  stats.batches = [...batches.values()].reduce((a, b) => a + b.entities.length, 0);
  if (modulesBatch) app.batcher.generate();

  return {
    catalog, env, wind, routePlayers, traffic, trafficFor, heightAt, wheelHeightAt, routeHeightAt, restOnSurface, isOnTerrain, isLayerVisible, terrain, terrainLayer, records, batches, stats, standaloneEntity, addRecord, removeRecord, updateRecord, updateScales,
    lift, drop, setLayerVisible, pickSphere, keyOf, holder, loadType, inspectModel, changeRecords,
    moduleEntityOf: id => moduleEntities.get(id), prepareMotion,
    fitStructure, isSupport,
    applyMaterialEdits: (entity, overrides) => applySurfaces(entity, overrides, textureFor),
    regenerateModules: () => modulesBatch && app.batcher.generate(),
  };
}

// Euler XYZ (radianes) ↔ cuaternión, misma convención que World Data.
export function eulerToQuat([x, y, z]) {
  const c1 = Math.cos(x / 2), c2 = Math.cos(y / 2), c3 = Math.cos(z / 2), s1 = Math.sin(x / 2), s2 = Math.sin(y / 2), s3 = Math.sin(z / 2);
  return [s1 * c2 * c3 + c1 * s2 * s3, c1 * s2 * c3 - s1 * c2 * s3, c1 * c2 * s3 + s1 * s2 * c3, c1 * c2 * c3 - s1 * s2 * s3];
}
export function quatToEuler(q) {
  // Cuaternión → Euler XYZ (como THREE.Euler.setFromQuaternion, orden XYZ)
  const [x, y, z, w] = q;
  const m11 = 1 - 2 * (y * y + z * z), m12 = 2 * (x * y - z * w), m13 = 2 * (x * z + y * w);
  const m22 = 1 - 2 * (x * x + z * z), m23 = 2 * (y * z - x * w), m32 = 2 * (y * z + x * w), m33 = 1 - 2 * (x * x + y * y);
  const ey = Math.asin(Math.max(-1, Math.min(1, m13)));
  if (Math.abs(m13) < 0.9999999) return [Math.atan2(-m23, m33), ey, Math.atan2(-m12, m11)];
  return [Math.atan2(m32, m22), ey, 0];
}
