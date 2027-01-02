// Integra plantas de la galería en un edificio: node tools/edificios/plantar.mjs <carpeta>  (usa `plantas` de ficha.json)
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { mergeDocuments, unpartition } from '@gltf-transform/functions'; import { readFile } from 'node:fs/promises';
const dir = process.argv[2], root = new URL('../../', import.meta.url).pathname, io = new NodeIO().registerExtensions(ALL_EXTENSIONS), F = JSON.parse(await readFile(dir + '/ficha.json'));
for (const [id, f] of Object.entries(F)) {
  if (!f.plantas?.length) continue;
  const doc = await io.read(`${dir}/${id}.glb`), base = doc.getRoot().listScenes()[0], raiz = base.listChildren()[0], mallas = {};
  for (const t of new Set(f.plantas.map(p => p[0]))) { const src = await io.read(`${root}world/medialuna/procedural/flora/${t}.glb`), n = doc.getRoot().listScenes().length; mergeDocuments(doc, src); const sc = doc.getRoot().listScenes()[n]; sc.traverse(node => { const v = node.getParentNode()?.getName(); if (node.getName() === 'lod-alta') mallas[`${t}|${v.split('-')[1]}`] = node.getMesh(); }); sc.dispose(); }
  for (const [t, v, x, y, z, e, g] of f.plantas) { const a = g * Math.PI / 360; raiz.addChild(doc.createNode(`planta ${t}`).setMesh(mallas[`${t}|${v}`]).setTranslation([x, y, z]).setScale([e, e, e]).setRotation([0, Math.sin(a), 0, Math.cos(a)])); }
  const usados = new Set(raiz.listChildren().map(n => n.getMesh())); for (const n of doc.getRoot().listNodes()) if (n !== raiz && n.getParentNode() !== raiz) n.dispose(); for (const m of doc.getRoot().listMeshes()) if (!usados.has(m)) m.dispose();
  const { prune } = await import('@gltf-transform/functions'); await doc.transform(prune({ keepAttributes: true, keepSolidTextures: true }), unpartition()); await io.write(`${dir}/${id}.glb`, doc); console.log(id, f.plantas.length, 'plantas');
}
