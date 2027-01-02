// Extrae las mallas del módulo original: node tools/jetta/preparar.mjs original.glb original.json
import fs from 'node:fs'; import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
const d = await new NodeIO().registerExtensions(ALL_EXTENSIONS).read(process.argv[2]), out = [];
for (const n of d.getRoot().listNodes()) for (const p of n.getMesh()?.listPrimitives() || []) {
  const w = n.getWorldMatrix(), a = p.getAttribute('POSITION'), v = [], P = [];
  for (let k = 0; k < a.getCount(); k++) { a.getElement(k, v); P.push([0, 1, 2].map(r => w[r] * v[0] + w[4 + r] * v[1] + w[8 + r] * v[2] + w[12 + r])); }
  out.push({ mat: p.getMaterial()?.getName(), P, I: [...(p.getIndices()?.getArray() || P.keys())] });
}
fs.writeFileSync(process.argv[3], JSON.stringify(out));
