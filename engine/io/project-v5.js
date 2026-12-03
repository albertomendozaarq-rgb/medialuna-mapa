// TO.DO Landscape Engine · Formato de proyecto v5
// ------------------------------------------------------------------------
// Hasta v4 el avance compartido era UN JSON con las tres máscaras de suelo
// (RGBA 1024²) en base64: ~16.8 MB de texto que el navegador debía leer y
// decodificar completo. En v5:
//   · El JSON lleva sólo objetos, cámara, ambiente y una referencia a las
//     máscaras (KB en lugar de MB).
//   · Cada máscara viaja como binario comprimido (gzip) y por separado.
//   · Una máscara vacía no se envía ni se guarda.
//   · Las máscaras se publican con una revisión en la URL, así el navegador
//     puede guardarlas en caché sin riesgo de mostrar una versión vieja.
// Los proyectos v2–v4 se siguen leyendo igual que antes.

export const MASK_KEYS = ['a', 'b', 'c'];

const hasCompression = typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';

async function gzip(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
async function gunzip(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
function isEmpty(bytes) {
  // Recorrido por palabras de 32 bits: 1 M de comparaciones por máscara.
  const words = new Uint32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength >> 2);
  for (let i = 0; i < words.length; i++) if (words[i]) return false;
  return true;
}

// Prepara el envío: devuelve el JSON (sin máscaras) y los archivos binarios.
export async function encodeV5(snapshot) {
  const meta = { ...snapshot, version: 5, masks: {} };
  const files = {};
  for (const k of MASK_KEYS) {
    delete meta[k];
    const bytes = snapshot[k];
    if (!bytes || isEmpty(bytes)) { meta.masks[k] = null; continue; }
    const encoding = hasCompression ? 'gzip' : 'raw';
    files[k] = encoding === 'gzip' ? await gzip(bytes) : bytes;
    meta.masks[k] = { encoding, length: bytes.length };
  }
  return { meta, files };
}

// Completa un proyecto v5 descargando sus máscaras. `url(k, rev)` construye
// la dirección de cada una. Devuelve el proyecto con a/b/c como Uint8Array.
export async function hydrateV5(s, { url, length }) {
  const rev = s.masks?.rev;
  await Promise.all(MASK_KEYS.map(async k => {
    const spec = s.masks?.[k];
    if (!spec) { s[k] = new Uint8Array(length); return; }
    const response = await fetch(url(k, rev));
    if (!response.ok) throw Error(`No se pudo descargar la máscara ${k} (${response.status})`);
    let bytes = new Uint8Array(await response.arrayBuffer());
    if (spec.encoding === 'gzip') {
      if (!hasCompression) throw Error('Este navegador no puede descomprimir el avance (actualízalo)');
      bytes = await gunzip(bytes);
    }
    if (bytes.length !== length) throw Error(`La máscara ${k} no tiene el tamaño esperado`);
    s[k] = bytes;
  }));
  return s;
}
