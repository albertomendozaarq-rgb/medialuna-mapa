import { loadRanchEnvironment } from './lighting.js?v=20270101-24';
import { finishVehicleSurface } from './vehicle-finish.js?v=20270101-8';
import { mountCharacter } from './animated-characters.js?v=20270101-20';
import * as pc from 'playcanvas';
import { MeshoptDecoder } from '../meshopt_decoder.module.js';
import { finishFlora } from './flora.js?v=20270101-2';
import { loadCatalog, modelBounds, moduleUrl } from './catalog-assets.js?v=20270101-20';

const world = '../world/medialuna/';
const params = new URLSearchParams(location.search);
const canvas = document.querySelector('#preview');
const status = document.querySelector('#status');
const type = params.get('type');
const local = params.get('local');

async function loadModel(app, url) {
  const asset = new pc.Asset(type || 'GLB', 'container', { url, filename: local ? 'model.glb' : undefined });
  app.assets.add(asset);
  await new Promise((resolve, reject) => {
    asset.once('load', resolve);
    asset.once('error', reject);
    app.assets.load(asset);
  });
  return { model: asset.resource.instantiateRenderEntity(), container: asset.resource };
}

async function showModel() {
  if (local && (window.parent === window || !local.startsWith(`blob:${location.origin}/`))) {
    throw new Error('Archivo local fuera del editor');
  }
  const catalog = local ? { procedural: {}, modules: {} } : await loadCatalog(world);
  const procedural = Object.hasOwn(catalog.procedural, type) ? catalog.procedural[type] : null;
  const module = Object.hasOwn(catalog.modules, type) ? catalog.modules[type] : null;
  const url = local || (procedural ? world + procedural.file :
    module?.server && !module.hidden && !module.missing ? moduleUrl(type, module, params.get('modbase')) : null);
  if (!url) throw new Error('Entrada de catálogo no disponible');

  const device = await pc.createGraphicsDevice(canvas, {
    deviceTypes: [pc.DEVICETYPE_WEBGL2], antialias: true, preserveDrawingBuffer: !!local,
  });
  device.maxPixelRatio = local ? 1 : Math.min(devicePixelRatio, 1.5);
  const app = new pc.AppBase(canvas);
  const options = new pc.AppOptions();
  options.graphicsDevice = device;
  options.componentSystems = [pc.RenderComponentSystem, pc.CameraComponentSystem, pc.LightComponentSystem, pc.AnimComponentSystem];
  options.resourceHandlers = [pc.TextureHandler, pc.ContainerHandler, pc.AnimationHandler];
  app.init(options);
  try {
    pc.meshoptInitialize({ decoder: MeshoptDecoder });
    const { model, container } = await loadModel(app, url);
    const pivot = new pc.Entity();
    app.root.addChild(pivot);
    pivot.addChild(model);
    const vehicle = procedural?.category === 'vehicles';
    if (vehicle) {
      for (const render of model.findComponents('render')) {
        for (const mesh of render.meshInstances) finishVehicleSurface(mesh.material);
      }
      try {
        await loadRanchEnvironment(app);
        app.scene.skyboxIntensity = .45;
        app.scene.layers.getLayerById(pc.LAYERID_SKYBOX).enabled = false;
      } catch (error) { console.warn('Reflejos del vehículo:', error); }
    }
    if (procedural) {
      const first = model.findByName(procedural.variants[0]?.node || 'variant-0');
      if (!first) throw new Error('Variante no disponible');
      for (const child of first.parent.children) child.enabled = child === first;
      if (procedural.flora) {
        for (const node of model.find(n => n.name === 'lod-baja')) node.enabled = false;
        for (const render of model.findComponents('render')) for (const mesh of render.meshInstances) finishFlora(mesh.material, type, app.graphicsDevice);
      }
      if(procedural.animated){mountCharacter(pivot,model,container,{type},true);app.update(.2);}
    } else if (module) {
      pivot.setLocalEulerAngles(0, module.normalization?.yawDeg || module.yawDeg || 0, 0);
    }
    app.root.syncHierarchy();
    const bounds = modelBounds(model);
    let hasVisibleMaterial = false;
    for (const render of model.findComponents('render')) {
      if (!render.entity.enabled) continue;
      for (const mesh of render.meshInstances) {
        hasVisibleMaterial ||= mesh.material.opacity > 0.01;
      }
    }
    if (procedural?.category === 'markers' && !hasVisibleMaterial) {
      // Las etiquetas virtuales del mapa antiguo usan un GLB de anclaje transparente.
      const badge = document.createElement('strong');
      badge.textContent = procedural.name;
      status.replaceChildren(badge);
      status.classList.add('marker');
      if (!params.has('thumbnail')) {
        const help = document.createElement('span');
        help.textContent = 'La etiqueta usa un anclaje transparente en el mapa.';
        status.append(help);
      }
      canvas.hidden = true;
      document.body.dataset.preview = 'ready';
      app.destroy();
      return;
    }
    if (!bounds) throw new Error('El modelo no tiene superficies visibles');

    const camera = new pc.Entity('Cámara');
    camera.addComponent('camera', { clearColor: new pc.Color(0.19, 0.23, 0.20), fov: 38 });
    app.root.addChild(camera);
    app.scene.ambientLight = vehicle ? new pc.Color(.26, .26, .26) : new pc.Color(0.64, 0.64, 0.64);
    for (const [rotation, intensity] of [[[-38, 38, 0], 1.4], [[-25, 205, 0], 0.65]]) {
      const light = new pc.Entity('Luz');
      light.addComponent('light', { type: 'directional', intensity });
      light.setEulerAngles(...rotation);
      app.root.addChild(light);
    }

    const radius = Math.max(bounds.halfExtents.length(), 0.0001);
    const center = bounds.center;
    let yaw = Math.PI / 4, pitch = vehicle ? Math.PI / 12 : Math.PI / 9, zoom = 1;
    function draw() {
      const width = canvas.clientWidth, height = canvas.clientHeight;
      if (!width || !height) return;
      device.resizeCanvas(width, height);
      const vertical = camera.camera.fov * Math.PI / 360;
      const halfFov = Math.min(vertical, Math.atan(Math.tan(vertical) * width / height));
      const distance = Math.max(radius * 1.05, radius / Math.sin(halfFov) * 1.08 * zoom);
      camera.camera.nearClip = Math.max(radius / 1000, distance - radius * 1.04);
      camera.camera.farClip = distance + radius * 1.05;
      const flat = distance * Math.cos(pitch);
      camera.setPosition(center.x + flat * Math.sin(yaw), center.y + distance * Math.sin(pitch), center.z + flat * Math.cos(yaw));
      camera.lookAt(center);
      app.render();
    }
    if (local) {
      draw();
      const thumbnail = canvas.toDataURL('image/webp', 0.82);
      window.parent.postMessage({ kind: 'ml-import-preview', height: bounds.halfExtents.y * 2, thumbnail }, location.origin);
      app.destroy();
      return;
    }
    const orbit = (x, y) => {
      yaw += x;
      pitch = pc.math.clamp(pitch + y, -1.5, 1.5);
      draw();
    };
    const zoomBy = factor => { zoom = pc.math.clamp(zoom * factor, 0.25, 4); draw(); };
    const reset = () => { yaw = Math.PI / 4; pitch = vehicle ? Math.PI / 12 : Math.PI / 9; zoom = 1; draw(); };

    let pointer = null;
    canvas.addEventListener('pointerdown', event => {
      if (pointer !== null || event.button !== 0) return;
      pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
      canvas.setPointerCapture(pointer.id);
    });
    canvas.addEventListener('pointermove', event => {
      if (pointer?.id !== event.pointerId) return;
      orbit((pointer.x - event.clientX) * 0.01, (event.clientY - pointer.y) * 0.01);
      pointer.x = event.clientX;
      pointer.y = event.clientY;
    });
    canvas.addEventListener('lostpointercapture', () => { pointer = null; });
    canvas.addEventListener('wheel', event => {
      event.preventDefault();
      zoomBy(Math.exp(pc.math.clamp(event.deltaY, -300, 300) * 0.002));
    }, { passive: false });
    canvas.addEventListener('keydown', event => {
      const actions = {
        ArrowLeft: () => orbit(-0.15, 0), ArrowRight: () => orbit(0.15, 0),
        ArrowUp: () => orbit(0, 0.15), ArrowDown: () => orbit(0, -0.15),
        '+': () => zoomBy(0.85), '-': () => zoomBy(1 / 0.85), Home: reset,
      };
      if (Object.hasOwn(actions, event.key)) { event.preventDefault(); actions[event.key](); }
    });
    document.querySelector('#closer').onclick = () => zoomBy(0.85);
    document.querySelector('#farther').onclick = () => zoomBy(1 / 0.85);
    document.querySelector('#reset').onclick = reset;
    document.querySelector('#controls').hidden = params.has('thumbnail');
    draw();
    if(procedural?.animated && !params.has('thumbnail')) app.start();
    status.hidden = true;
    document.body.dataset.preview = 'ready';
    const resize = new ResizeObserver(draw);
    resize.observe(canvas);
    window.addEventListener('pagehide', () => { resize.disconnect(); app.destroy(); }, { once: true });
  } catch (error) {
    app.destroy();
    throw error;
  }
}

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && window.parent !== window) {
    window.parent.postMessage('ml-close-preview', location.origin);
  }
});
showModel().catch(error => {
  console.error(error);
  if (local) window.parent.postMessage({ kind: 'ml-import-preview', error: true }, location.origin);
  status.textContent = 'No se pudo abrir este modelo.';
  document.body.dataset.preview = 'error';
});
