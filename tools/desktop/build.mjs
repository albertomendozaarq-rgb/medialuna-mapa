// Construye la app: node tools/desktop/build.mjs [darwin-arm64|linux-x64]
// Incluye como versión inicial el último commit publicado de la rama; después
// la app se actualiza sola desde GitHub. Sólo hace falta reconstruirla cuando
// cambia tools/desktop/app.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { packager } from '@electron/packager';
const { RUNTIME, DEFAULT_BRANCH } = createRequire(import.meta.url)('./app/updater.js');

const here = import.meta.dirname, repo = path.resolve(here, '../..'), out = path.join(here, 'dist');
const [platform, arch] = (process.argv[2] || 'darwin-arm64').split('-');
const git = (...args) => execFileSync('git', ['-C', repo, ...args], { maxBuffer: 1 << 28 });
const sha = git('rev-parse', process.env.SEED_REF || `origin/${DEFAULT_BRANCH}`).toString().trim();

const seed = path.join(out, 'seed');
fs.rmSync(seed, { recursive: true, force: true });
fs.mkdirSync(path.join(seed, 'blobs'), { recursive: true });
const files = {};
for (const line of git('ls-tree', '-r', '-z', sha).toString().split('\0').filter(Boolean)) {
  const [, blob, route] = line.match(/^\d+ blob ([0-9a-f]{40})\t(.+)$/s) || [];
  if (!blob || !RUNTIME.test(route)) continue;
  files[route] = blob;
  fs.writeFileSync(path.join(seed, 'blobs', blob), git('cat-file', 'blob', blob));
}
const [date, author, message] = git('log', '-1', '--format=%cI%n%an%n%s', sha).toString().trim().split('\n');
fs.writeFileSync(path.join(seed, 'version.json'), JSON.stringify({ sha, branch: DEFAULT_BRANCH, date: new Date(date).toISOString().replace('.000', ''), author, message, files }));

const [folder] = await packager({
  dir: path.join(here, 'app'), out, overwrite: true, platform, arch, asar: true, prune: false,
  electronVersion: '45.8.3', ...(process.env.ELECTRON_ZIP_DIR ? { electronZipDir: process.env.ELECTRON_ZIP_DIR } : {}),
  name: 'Media Luna Editor', appBundleId: 'com.todoarquitectura.medialuna-editor', appCategoryType: 'public.app-category.graphics-design',
  icon: path.join(here, 'icono.icns'), extraResource: [seed],
});
if (platform === 'darwin') {
  // Firma local (ad hoc). En Mac usa codesign; en Linux, rcodesign.
  const bundle = path.join(folder, 'Media Luna Editor.app');
  if (process.platform === 'darwin') execFileSync('codesign', ['--force', '--deep', '--sign', '-', bundle], { stdio: 'inherit' });
  else execFileSync(process.env.RCODESIGN || 'rcodesign', ['sign', bundle], { stdio: ['ignore', 'ignore', 'inherit'] });
}
console.log(folder, sha, Object.keys(files).length, 'archivos');
