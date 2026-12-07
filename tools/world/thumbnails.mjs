// Genera WebP a partir de los GLB del catálogo y del respaldo de módulos.
import { mkdir, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import sharp from 'sharp';
import { thumbnailFile } from '../../pc/catalog-assets.js';

const [backup, chrome = process.env.CHROME] = process.argv.slice(2);
if (!backup) throw new Error('Uso: npm run world:thumbnails -- <carpeta-respaldo> [ruta a Chrome]');
const root = fileURLToPath(new URL('../../', import.meta.url));
const world = 'world/medialuna';
const catalog = JSON.parse(await readFile(join(root, world, 'catalog.json'), 'utf8'));
const ranch = JSON.parse(await readFile(join(root, world, 'catalog-rancho.json'), 'utf8'));
Object.assign(catalog.procedural, ranch.procedural);
Object.assign(catalog.modules, ranch.modules);
const output = join(root, 'pc/thumbnails');
const origin = 'http://localhost:4173';
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary' };
await mkdir(output, { recursive: true });

const browser = await chromium.launch({ executablePath: chrome, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 200 }, deviceScaleFactor: 1 });
  await page.route(`${origin}/**`, async route => {
    const path = new URL(route.request().url()).pathname;
    const module = path.match(/^\/modules\/([a-f0-9]+\.glb)$/);
    const file = module ? resolve(backup, 'principal/modules', module[1]) : join(root, path);
    try {
      await route.fulfill({ path: file, contentType: mime[extname(file)] });
    } catch {
      await route.fulfill({ status: 404, body: 'Archivo no disponible' });
    }
  });
  let count = 0;
  const entries = [...Object.entries(catalog.procedural), ...Object.entries(catalog.modules)];
  for (const [type, entry] of entries) {
    if (entry.missing || entry.hidden || Object.hasOwn(ranch.retired, type)) continue;
    const name = thumbnailFile(type, entry);
    if (!name) throw new Error(`Falta SHA-256 para ${type}`);
    const file = entry.bundled ? join(root, 'pc', entry.server) :
      entry.file ? join(root, world, entry.file) : resolve(backup, 'principal/modules', type.slice(4) + '.glb');
    const sha = createHash('sha256').update(await readFile(file)).digest('hex');
    if (sha !== entry.sha256) throw new Error(`El GLB de ${type} difiere del catálogo`);
    const params = new URLSearchParams({ type, thumbnail: '1', modbase: '/modules/' });
    await page.goto(`${origin}/pc/model-preview.html?${params}`);
    await page.waitForFunction(() => !!document.body.dataset.preview);
    if (await page.locator('body').getAttribute('data-preview') !== 'ready') throw new Error(`No se pudo renderizar ${type}`);
    const screenshot = await page.screenshot();
    await sharp(screenshot).webp({ quality: 83 }).toFile(join(output, name));
    count++;
  }
  console.log(`${count} miniaturas WebP de 320 × 200 en pc/thumbnails`);
} finally {
  await browser.close();
}
