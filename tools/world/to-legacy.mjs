// World Data → avance del mapa Three.js (formato v4). Sirve para verificar
// que el formato no pierde nada y para regresar al mapa actual si hiciera falta.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';

export async function toLegacy(dir) {
  const objects = JSON.parse(await readFile(join(dir, 'objects.json'), 'utf8'));
  const env = JSON.parse(await readFile(join(dir, 'environment.json'), 'utf8'));
  const world = JSON.parse(await readFile(join(dir, 'world.json'), 'utf8'));
  const masksRaw = {};
  for (const k of ['a', 'b', 'c']) masksRaw[k] = await sharp(join(dir, `terrain/masks/${k}.png`)).ensureAlpha().raw().toBuffer();
  const legacy = objects.map(o => {
    const r = { id: o.legacyId, type: o.type };
    if (o.procedural && o.procedural.seed !== null) r.seed = o.procedural.seed;
    r.position = o.position;
    r.rotation = o.rotation.euler;
    r.scale = o.scale[0] === o.scale[1] && o.scale[1] === o.scale[2] ? o.scale[0] : o.scale;
    r.title = o.title; r.label = o.label;
    if (o.annotation !== null) r.annotation = o.annotation;
    if (o.light !== null) r.light = o.light;
    return { ...r, ...(o.extra || {}) };
  });
  return {
    version: 4, objects: legacy, camera: env.camera.position, target: env.camera.target, environment: env.environment,
    radius: env.brush.radius, blend: env.brush.blend, nextId: world.source.nextId, masksRaw,
    a: masksRaw.a.toString('base64'), b: masksRaw.b.toString('base64'), c: masksRaw.c.toString('base64'),
  };
}
