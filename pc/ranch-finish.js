import * as pc from 'playcanvas';
import { applyRelief, enhanceExistingTexture, stoneTexture, woodTexture } from './relief-textures.js?v=20261230-1';

const woodTypes = new Set(['ruedaCarreta', 'barril', 'cerca', 'cercaPalos', 'cerca-madera-rustica-3m', 'cerca-palos-rusticos-3m']);
const rocks = new Set(['piedraS','piedraM','piedraL']);
const projected = new WeakMap();

function normalizedStream(mesh, semantic, values) {
  const element = mesh.vertexBuffer.format.elements.find(item => item.name === semantic);
  if (!element?.normalize) return;
  const limits = new Map([[pc.TYPE_INT8, 127], [pc.TYPE_UINT8, 255],
    [pc.TYPE_INT16, 32767], [pc.TYPE_UINT16, 65535]]);
  const maximum = limits.get(element.dataType);
  if (maximum) for (let i = 0; i < values.length; i++) values[i] = Math.max(-1, values[i] / maximum);
}

// Legacy rigid props may have only positions and normals. Give each mesh a
// reusable local UV projection while preserving the original geometry.
function withSurfaceUV(mesh, device) {
  if (mesh.vertexBuffer.format.elements.some(element => element.name === 'TEXCOORD0')) return mesh;
  if (mesh.skin || mesh.morph) return null;
  if (projected.has(mesh)) return projected.get(mesh);
  const positions = [], normals = [], indices = [], colors = [];
  if (!mesh.getPositions(positions) || !mesh.getNormals(normals)) return null;
  normalizedStream(mesh, 'POSITION', positions);
  normalizedStream(mesh, 'NORMAL', normals);
  mesh.getIndices(indices);
  const uv = [];
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i], y = positions[i + 1], z = positions[i + 2];
    const nx = Math.abs(normals[i]), ny = Math.abs(normals[i + 1]), nz = Math.abs(normals[i + 2]);
    if (ny > nx && ny > nz) uv.push(x, z);
    else uv.push(nx > nz ? z : x, y);
  }
  const result = new pc.Mesh(device);
  result.setPositions(positions); result.setNormals(normals); result.setUvs(0, uv);
  if (mesh.vertexBuffer.format.elements.some(element => element.name === 'COLOR') && mesh.getColors(colors)) {
    normalizedStream(mesh, 'COLOR', colors);
    result.setColors(colors);
  }
  if (indices.length) result.setIndices(indices);
  result.update(pc.PRIMITIVE_TRIANGLES);
  projected.set(mesh, result);
  return result;
}

export async function finishRanchModel(root, type, device, textureFor, category) {
  const visited = new Set();
  for (const render of root.findComponents('render')) for (const instance of render.meshInstances) {
    const material = instance.material;
    const name = material.name || '';
    const isMetal = /metal|hierro|acero|chrome|cromado/i.test(name);
    const namedWood = /madera|wood|bark|tronco/i.test(name);
    const namedStone = name === 'piedra';
    const brown = material.diffuse.r > material.diffuse.b * 1.18 && material.diffuse.g > material.diffuse.b * 1.06;
    const wood = namedWood || (woodTypes.has(type) && !isMetal && brown);
    if (!type.startsWith('mod:') && (wood || namedStone)) {
      const mesh = withSurfaceUV(instance.mesh, device);
      if (!mesh) continue;
      instance.mesh = mesh;
      if (visited.has(material)) continue;
      try {
        const maps = await textureFor(wood ? woodTexture : stoneTexture);
        if (!maps) continue;
        material.diffuse.set(wood ? .87 : 1, wood ? .72 : 1, wood ? .54 : 1);
        material.useMetalness = true; material.metalness = 0; material.metalnessMap = null;
        applyRelief(material, maps, { uvScale: wood ? 2 : 1.4, bump: wood ? 1.15 : 1.3, relief: wood ? .035 : .065 });
      } catch (error) { console.warn('Acabado de rancho:', error); }
    } else if (!visited.has(material)) {
      for (const map of ['diffuseMap','normalMap','glossMap','aoMap']) {
        if (material[map]) material[map].anisotropy = Math.min(16, device.maxAnisotropy || 1);
      }
      if (category === 'vegetation') {
        material.useMetalness = true; material.metalness = 0;
        material.glossMap = null; material.glossInvert = false; material.gloss = .22;
        material.update();
      }
      if (rocks.has(type) || /piedra|barro|ladrillo/i.test(name)) {
        enhanceExistingTexture(device, material, 1.1, .045);
      }
    }
    visited.add(material);
  }
}
