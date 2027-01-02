// Media Luna · sol, cielo y lámparas (PlayCanvas)
// ------------------------------------------------------------------------
// Port de lighting.js del mapa original:
//  · Posición real del sol para el rancho (lat 32.1, lon −116.59) según la
//    hora: amanecer, mediodía, atardecer y noche con luna.
//  · Lámparas (farol, luz cálida, sendero, proyector, poste) con luz REAL:
//    se encienden al oscurecer. Con iluminación en clústeres todas pueden
//    estar encendidas a la vez (el mapa anterior sólo encendía 8).
//  · Cada lámpara guarda su color, intensidad, alcance y, en reflectores,
//    ángulo y penumbra (campo «light» del objeto).
import * as pc from 'playcanvas';

const LAT = 32.1, LON = -116.59;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const FIXTURE_TYPES = new Set(['farol', 'luzCalida', 'luzSendero', 'luzProyector', 'luzPoste']);
const DEFAULTS = {
  farol: { kind: 'point', intensity: 22, distance: 22, color: '#ffc46b' },
  luzCalida: { kind: 'point', intensity: 30, distance: 30, color: '#ffd08a' },
  luzSendero: { kind: 'point', intensity: 12, distance: 12, color: '#ffbd68' },
  luzProyector: { kind: 'spot', intensity: 55, distance: 38, color: '#ffd7a0', angle: 32, penumbra: 0.35 },
  luzPoste: { kind: 'spot', intensity: 70, distance: 52, color: '#fff1cf', angle: 55, penumbra: 0.5 },
};
// Centros de las micas en metros locales. El brazo de los tres postes
// apunta hacia +X; sus pantallas proyectan hacia abajo y hacia la calle.
const LAMPS = {
  posteVial: { x: 1.37, y: 4.97, tilt: 22 },
  posteMadera: { x: .64, y: 4.14, tilt: 14 },
  luzPoste: { x: .825, y: 4.5, tilt: 28 },
  farol: { y: 1.42 }, luzCalida: { y: 2.11 }, luzSendero: { y: .465 },
  farolPlaza: { y: 2.85 }, balizaUrbana: { y: .815 }, luzProyector: { y: .7 },
};

export function fixturePose(o, height) {
  const lamp = LAMPS[o.type];
  const q = o.rotation?.quaternion;
  const rotation = q ? new pc.Quat(...q) : new pc.Quat().setFromEulerAngles(
    ...(o.rotation?.euler || [0,0,0]).map(a => a * pc.math.RAD_TO_DEG));
  const scale = o.scale || [1,1,1];
  const offset = new pc.Vec3((lamp?.x || 0)*scale[0], height*scale[1], 0);
  const position = rotation.transformVector(offset).add(new pc.Vec3(...o.position));
  // Los reflectores orientables conservan el frente local +Z.
  const aim = lamp?.tilt ? new pc.Quat().setFromEulerAngles(0,0,lamp.tilt)
    : new pc.Quat().setFromEulerAngles(-72.3,0,0);
  return { position, rotation: rotation.mul(aim) };
}
export const lightDefaults = type => ({ ...(DEFAULTS[type] || DEFAULTS.farol) });
export function validLight(v) {
  return v && ['point', 'spot'].includes(v.kind) && Number.isFinite(v.intensity) && v.intensity >= 0 && v.intensity <= 200 &&
    Number.isFinite(v.distance) && v.distance >= 2 && v.distance <= 100 && /^#[0-9a-f]{6}$/i.test(v.color) &&
    (v.kind === 'point' || (Number.isFinite(v.angle) && v.angle >= 5 && v.angle <= 100 && Number.isFinite(v.penumbra) && v.penumbra >= 0 && v.penumbra <= 1));
}
const hex = (h, out = new pc.Color()) => out.set(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
const mix = (a, b, t) => new pc.Color(a.r + (b.r - a.r) * t, a.g + (b.g - a.g) * t, a.b + (b.b - a.b) * t);

function solar(date) {
  const start = new Date(date.getFullYear(), 0, 0), day = Math.floor((date - start) / 86400000);
  const hour = date.getHours() + date.getMinutes() / 60;
  const g = 2 * Math.PI / 365 * (day - 1 + (hour - 12) / 24);
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  // Hora del rancho (Pacífico): UTC−8 en invierno, UTC−7 en verano.
  const zone = (day > 68 && day < 306) ? -7 : -8;
  const tst = hour * 60 + eq + 4 * LON - 60 * zone, ha = (tst / 4 - 180) * Math.PI / 180, lat = LAT * Math.PI / 180;
  const elevation = Math.asin(Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(ha));
  const azimuth = Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(lat) - Math.tan(decl) * Math.cos(lat)) + Math.PI;
  return { elevation, azimuth };
}

export async function loadRanchEnvironment(app, url = '../world/medialuna/materials/photographic/kloofendal-sky.hdr') {
  const asset = new pc.Asset('Cielo rural HDR', 'texture', { url });
  app.assets.add(asset);
  await new Promise((resolve, reject) => {
    asset.once('load', resolve); asset.once('error', reject); app.assets.load(asset);
  });
  const source = pc.EnvLighting.generateLightingSource(asset.resource, { size: 64 });
  const atlas = pc.EnvLighting.generateAtlas(source, { size: 512, numReflectionSamples: 128, numAmbientSamples: 256 });
  app.scene.skybox = pc.EnvLighting.generateSkyboxCubemap(asset.resource, 256);
  app.scene.envAtlas = atlas;
  source.destroy();
  return true;
}

export function createLighting(app, { camera, catalog, settings = { realTime: true, hour: 12 }, onChange = () => {} }) {
  const scene = app.scene;
  scene.clusteredLightingEnabled = true;
  const ls = scene.lighting;
  ls.cells = new pc.Vec3(12, 4, 12);
  ls.maxLightsPerCell = 12;
  ls.shadowsEnabled = false;
  ls.cookiesEnabled = false;
  ls.areaLightsEnabled = false;
  camera.camera.toneMapping = pc.TONEMAP_ACES;
  scene.exposure = .92;
  let environmentReady = false;

  const sun = new pc.Entity('sol');
  sun.addComponent('light', {
    type: 'directional', color: new pc.Color(1, 0.95, 0.86), intensity: 2.2, castShadows: false,
    shadowDistance: 260, shadowResolution: 4096, numCascades: 3, cascadeDistribution: 0.55, shadowBias: 0.055, normalOffsetBias: 0.012, shadowIntensity: 1,
    shadowType: pc.SHADOW_PCF3_32F,
  });
  app.root.addChild(sun);
  const moon = new pc.Entity('luna');
  moon.addComponent('light', { type: 'directional', color: hex('#9fb9df'), intensity: 0, castShadows: false });
  moon.setEulerAngles(-58, 140, 0);
  app.root.addChild(moon);

  const state = { realTime: settings.realTime !== false, hour: clamp(Number.isFinite(settings.hour) ? settings.hour : 12, 0, 24), night: 0 };
  const fixtures = new Map(); // id → { entity, record }

  function date() {
    const d = new Date();
    if (!state.realTime) d.setHours(Math.floor(state.hour), Math.round((state.hour % 1) * 60), 0, 0);
    return d;
  }

  function apply() {
    const { elevation, azimuth } = solar(date());
    const day = clamp((elevation + 0.08) / 0.42, 0, 1), twilight = clamp(1 - Math.abs(elevation) / 0.22, 0, 1);
    // Dirección hacia el sol (Y arriba); la luz apunta al revés.
    const dir = new pc.Vec3(Math.sin(azimuth) * Math.cos(elevation), Math.max(0.035, Math.sin(elevation)), Math.cos(azimuth) * Math.cos(elevation)).normalize();
    sun.lookAt(sun.getPosition().clone().sub(dir));
    sun.rotateLocal(90, 0, 0); // las luces de PlayCanvas apuntan hacia −Y local
    sun.light.intensity = day * 2.35;
    sun.light.color = mix(hex('#fff0d6'), hex('#ff9a62'), twilight * 0.62);
    sun.enabled = day > 0.01;
    state.night = 1 - day;
    moon.light.intensity = state.night * 0.35;
    const amb = mix(hex('#1b2740'), hex('#697580'), day);
    scene.ambientLight = mix(amb, hex('#b48a74'), twilight * 0.15);
    const sky = mix(mix(hex('#10192b'), hex('#d4d2c3'), day), hex('#d49b78'), twilight * 0.22);
    camera.camera.clearColor = sky;
    scene.fog.color = sky;
    if (environmentReady) {
      scene.skyboxIntensity = .025 + day * .30;
      const skyLayer = scene.layers.getLayerById(pc.LAYERID_SKYBOX);
      if (skyLayer) skyLayer.enabled = day > .22;
    }
    for (const f of fixtures.values()) updateFixture(f);
    onChange(state);
  }

  // ------------------------------------------------------------ lámparas
  const fixtureOf = type => catalog?.procedural[type];
  const isFixture = o => FIXTURE_TYPES.has(o.type) || !!fixtureOf(o.type)?.light || validLight(o.light);
  const defaultsOf = type => ({ ...(fixtureOf(type)?.light || lightDefaults(type)) });
  function cfgOf(o) { return validLight(o.light) ? o.light : defaultsOf(o.type); }
  const emitterOf = (type, cfg) => Number.isFinite(cfg.emitterHeight)
    ? clamp(cfg.emitterHeight, 0, 50) : LAMPS[type]?.y ?? fixtureOf(type)?.emitterHeight ?? 1.5;
  function updateFixture(f) {
    const o = f.record, cfg = cfgOf(o), e = f.entity;
    const kind = cfg.kind === 'spot' ? 'spot' : 'omni';
    if (e.light.type !== kind) e.light.type = kind;
    e.light.color = hex(cfg.color);
    // Three usa candelas con decaimiento físico; PlayCanvas, intensidad
    // relativa con caída lineal hasta el alcance. 1/9 da un brillo parecido.
    e.light.intensity = cfg.intensity / 9 * state.night;
    e.light.range = cfg.distance;
    e.enabled = state.night > 0.04 && f.visible !== false;
    const pose = fixturePose(o, emitterOf(o.type, cfg));
    e.setPosition(pose.position);
    if (kind === 'spot') {
      e.light.outerConeAngle = cfg.angle;
      e.light.innerConeAngle = cfg.angle * (1 - cfg.penumbra);
      e.setRotation(pose.rotation);
    }
  }
  function sync(records) {
    const seen = new Set();
    for (const o of records) {
      if (!isFixture(o)) continue;
      seen.add(o.id);
      let f = fixtures.get(o.id);
      if (!f) {
        const entity = new pc.Entity('lampara-' + o.id);
        entity.addComponent('light', { type: 'omni', castShadows: false, falloffMode: pc.LIGHTFALLOFF_INVERSESQUARED });
        app.root.addChild(entity);
        f = { entity, record: o };
        fixtures.set(o.id, f);
      }
      f.record = o;
      updateFixture(f);
    }
    for (const [id, f] of fixtures) if (!seen.has(id)) { f.entity.destroy(); fixtures.delete(id); }
  }
  function setFixtureVisible(visible) { for (const f of fixtures.values()) { f.visible = visible; updateFixture(f); } }

  // En tiempo real se revisa cada minuto.
  let lastMinute = -1;
  app.on('update', () => {
    if (!state.realTime) return;
    const m = Math.floor(Date.now() / 60000);
    if (m !== lastMinute) { lastMinute = m; apply(); }
  });

  loadRanchEnvironment(app).then(() => { environmentReady = true; apply(); })
    .catch(error => console.warn('Entorno HDR:', error));
  apply();
  return {
    sun, moon, state, sync, apply, setFixtureVisible, fixtures, isFixture, defaultsOf, emitterOf,
    setHour(h) { state.hour = clamp(Number(h) || 0, 0, 24); state.realTime = false; apply(); },
    setRealTime(on) { state.realTime = !!on; apply(); },
    serialize: () => ({ realTime: state.realTime, hour: state.hour }),
    restore(v) { if (v) { state.realTime = v.realTime !== false; state.hour = clamp(Number.isFinite(v.hour) ? v.hour : 12, 0, 24); } apply(); },
    hourNow: () => { const d = date(); return d.getHours() + d.getMinutes() / 60; },
  };
}
