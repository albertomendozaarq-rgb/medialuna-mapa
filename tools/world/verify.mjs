#!/usr/bin/env node
// Verificación de ida y vuelta: World Data → avance del mapa → comparación
// campo por campo con el avance original del servidor. Sale con código 1 si
// algo se pierde o cambia.
// Uso: node tools/world/verify.mjs <carpeta-respaldo> [world/medialuna]
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { toLegacy } from './to-legacy.mjs';

const [snapDir, worldDir = 'world/medialuna'] = process.argv.slice(2);
const original = JSON.parse(await readFile(join(resolve(snapDir), 'principal/project-state.json'), 'utf8'));
const rebuilt = await toLegacy(resolve(worldDir));
const problems = [];
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const byId = new Map(rebuilt.objects.map(o => [o.id, o]));
for (const o of original.objects) {
  const r = byId.get(o.id);
  if (!r) { problems.push(`falta el objeto ${o.id} (${o.type})`); continue; }
  for (const k of Object.keys(o)) if (!eq(o[k], r[k])) problems.push(`objeto ${o.id}.${k}: ${JSON.stringify(o[k])} ≠ ${JSON.stringify(r[k])}`);
}
if (rebuilt.objects.length !== original.objects.length) problems.push(`conteo ${rebuilt.objects.length} ≠ ${original.objects.length}`);
for (const k of ['camera', 'target', 'environment', 'radius', 'blend', 'nextId'])
  if (k in original && !eq(original[k], rebuilt[k])) problems.push(`${k} distinto`);
const h = b => createHash('sha256').update(b).digest('hex');
for (const k of ['a', 'b', 'c']) {
  let orig;
  if (original.version === 5) orig = original.masks?.[k] ? gunzipSync(await readFile(join(snapDir, `principal/masks/${k}.mask`))) : Buffer.alloc(1024 * 1024 * 4);
  else orig = Buffer.from(original[k], 'base64');
  if (h(orig) !== h(rebuilt.masksRaw[k])) problems.push(`máscara ${k} distinta`);
}
const ok = !problems.length;
console.log(JSON.stringify({ ok, objetos: original.objects.length, reconstruidos: rebuilt.objects.length, mascaras: 'SHA-256 comparadas', problemas: problems.slice(0, 20), totalProblemas: problems.length }, null, 1));
process.exit(ok ? 0 : 1);
