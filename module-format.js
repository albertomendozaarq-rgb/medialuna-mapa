// Formato de módulos compartido entre los dos editores.
export const MAX_BYTES = 80 * 1024 * 1024;
export const CATEGORIES = {
  decor: 'Decoración', buildings: 'Edificios', animals: 'Animales', people: 'Personas',
  vehicles: 'Autos', ranch: 'Corrales', plants: 'Vegetación',
};

export function inspectGLB(buffer) {
  if (!(buffer instanceof ArrayBuffer) || buffer.byteLength < 20 || buffer.byteLength > MAX_BYTES) {
    throw new Error('Usa un GLB de hasta 80 MB');
  }
  const view = new DataView(buffer);
  if (view.getUint32(0, true) !== 0x46546c67 || view.getUint32(4, true) !== 2 ||
      view.getUint32(8, true) !== buffer.byteLength || view.getUint32(16, true) !== 0x4e4f534a) {
    throw new Error('El archivo no es un GLB 2 válido');
  }
  const length = view.getUint32(12, true);
  if (length + 20 > buffer.byteLength) throw new Error('GLB incompleto');
  let gltf;
  try {
    gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, length)).trim());
  } catch {
    throw new Error('El GLB contiene una ficha glTF dañada');
  }
  for (const resource of [...(gltf.buffers || []), ...(gltf.images || [])]) {
    if (resource.uri && !/^data:(image\/|application\/octet-stream)/.test(resource.uri)) {
      throw new Error('El GLB debe incluir sus texturas y recursos, sin archivos externos');
    }
  }
  if (gltf.skins?.length) throw new Error('Exporta este módulo estático sin esqueleto o rig');
  if (gltf.extensionsRequired?.some(key => ['KHR_draco_mesh_compression', 'KHR_texture_basisu'].includes(key))) {
    throw new Error('Para este mapa, exporta el GLB sin Draco ni KTX2. Puedes usar compresión Meshopt.');
  }
  return gltf;
}
