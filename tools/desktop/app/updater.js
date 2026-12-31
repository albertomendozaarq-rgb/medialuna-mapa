// Actualizador: compara la rama de GitHub con lo que hay en este equipo y baja
// sólo los archivos que cambiaron. El repositorio es público: no usa claves.
//
// Cada archivo se guarda por su huella (blob sha1 de git) y se verifica al
// bajar; una versión es una lista ruta → huella. Cambiar de versión o regresar
// es cambiar de lista, así que nunca queda una instalación a medias.
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');

const REPO = 'albertomendozaarq-rgb/medialuna-mapa';
const DEFAULT_BRANCH = 'evolucion/landscape-playcanvas';
// Archivos que usa el editor. Lo demás (documentación, api, sitio anterior) no
// provoca una actualización.
const RUNTIME = /^(?:(?:pc|world|catalogo)\/.+|(?:meshopt_decoder\.module|module-format)\.js)$/;
const KEEP_VERSIONS = 6;

const blobSha = data => crypto.createHash('sha1').update(`blob ${data.length}\0`).update(data).digest('hex');
const readJSON = file => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };

class Updater {
  constructor({ dir, seedDir, fetch, log = () => {} }) {
    Object.assign(this, { dir, seedDir, fetch, log });
    this.blobs = path.join(dir, 'blobs');
    this.versions = path.join(dir, 'versions');
    fs.mkdirSync(this.blobs, { recursive: true });
    fs.mkdirSync(this.versions, { recursive: true });
    this.state = { branch: DEFAULT_BRANCH, current: null, previous: null, skip: null, ...readJSON(path.join(dir, 'state.json')) };
    const seed = readJSON(path.join(seedDir, 'version.json'));
    this.version = this.load(this.state.current);
    // Primera vez, o app reinstalada con una versión incluida más reciente.
    if (seed && (!this.version || (seed.branch === this.state.branch && seed.date > this.version.date))) this.activate(seed);
    if (!this.version) throw new Error('La aplicación no contiene una versión del editor.');
  }

  load(sha) { return sha ? readJSON(path.join(this.versions, sha + '.json')) : null; }

  writeAtomic(file, data) {
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, data);
    fs.renameSync(tmp, file);
  }
  saveState() { this.writeAtomic(path.join(this.dir, 'state.json'), JSON.stringify(this.state, null, 1)); }

  activate(version) {
    this.writeAtomic(path.join(this.versions, version.sha + '.json'), JSON.stringify(version));
    if (this.state.current && this.state.current !== version.sha) this.state.previous = this.state.current;
    this.state.current = version.sha;
    this.version = version;
    this.saveState();
  }

  locate(sha) {
    for (const dir of [this.blobs, path.join(this.seedDir, 'blobs')]) {
      const file = path.join(dir, sha);
      if (fs.existsSync(file)) return file;
    }
    return null;
  }
  // Archivo local de una ruta del proyecto, o null si no pertenece a la versión.
  file(route) {
    const sha = Object.hasOwn(this.version.files, route) ? this.version.files[route] : null;
    return sha && this.locate(sha);
  }

  async get(url, options = {}) {
    const response = await this.fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(60000), ...options });
    if (!response.ok) throw new Error(`${new URL(url).hostname} respondió ${response.status}`);
    return response;
  }

  // Mismo dato que «git ls-remote»: no gasta el límite de la API de GitHub.
  async branches() {
    const text = await (await this.get(`https://github.com/${REPO}.git/info/refs?service=git-upload-pack`, { signal: AbortSignal.timeout(15000) })).text();
    return new Map([...text.matchAll(/([0-9a-f]{40}) refs\/heads\/([^\n\0]+)/g)].map(m => [m[2], m[1]]));
  }

  async download(route, blob, commit) {
    const url = `https://raw.githubusercontent.com/${REPO}/${commit}/${route.split('/').map(encodeURIComponent).join('/')}`;
    for (let attempt = 0; ; attempt++) {
      try {
        const data = Buffer.from(await (await this.get(url)).arrayBuffer());
        if (blobSha(data) !== blob) throw new Error(`${route} llegó incompleto`);
        this.writeAtomic(path.join(this.blobs, blob), data);
        return;
      } catch (error) { if (attempt === 2) throw error; }
    }
  }

  // Deja lista la versión más reciente. Devuelve null si no hay nada nuevo.
  async prepare(onProgress = () => {}, known = null) {
    const branches = await this.branches();
    const sha = branches.get(this.state.branch);
    if (!sha) throw new Error(`La rama ${this.state.branch} ya no existe en GitHub`);
    if (sha === this.version.sha || sha === this.state.skip || sha === known) return null;
    const api = `https://api.github.com/repos/${REPO}`;
    const [tree, commit] = await Promise.all([`${api}/git/trees/${sha}?recursive=1`, `${api}/commits/${sha}`]
      .map(async url => (await this.get(url)).json()));
    if (tree.truncated) throw new Error('GitHub devolvió la lista de archivos incompleta');
    const files = Object.create(null);
    for (const item of tree.tree) if (item.type === 'blob' && RUNTIME.test(item.path)) files[item.path] = item.sha;
    if (!files['pc/editor.html']) throw new Error('Esa rama no contiene el editor');
    const pending = Object.entries(files).filter(([, blob]) => !this.locate(blob));
    let cursor = 0, done = 0;
    await Promise.all(Array.from({ length: 8 }, async () => {
      while (cursor < pending.length) {
        const [route, blob] = pending[cursor++];
        await this.download(route, blob, sha);
        onProgress(++done, pending.length);
      }
    }));
    const old = this.version.files, routes = new Set([...Object.keys(old), ...Object.keys(files)]);
    const version = {
      sha, branch: this.state.branch, date: commit.commit.committer.date,
      author: commit.commit.author.name, message: commit.commit.message.split('\n')[0], files: { ...files },
    };
    const changed = [...routes].filter(route => old[route] !== files[route]).length;
    // Un commit que no toca el editor se registra sin interrumpir el trabajo.
    if (!changed) { this.activate(version); return null; }
    return { version, changed };
  }

  rollback() {
    const previous = this.load(this.state.previous);
    if (!previous) return null;
    this.state.skip = this.version.sha; // no reinstalarla; el siguiente commit sí entra
    this.activate(previous);
    this.state.previous = null;
    this.saveState();
    return previous;
  }

  setBranch(branch) { this.state.branch = branch; this.state.skip = null; this.saveState(); }
  clearSkip() { this.state.skip = null; this.saveState(); }

  async clean() {
    const files = (await fsp.readdir(this.versions)).filter(name => name.endsWith('.json'));
    const dated = await Promise.all(files.map(async name => ({ name, time: (await fsp.stat(path.join(this.versions, name))).mtimeMs })));
    const keep = new Set([this.state.current, this.state.previous].filter(Boolean).map(sha => sha + '.json'));
    for (const { name } of dated.sort((a, b) => b.time - a.time)) if (keep.size < KEEP_VERSIONS) keep.add(name);
    const used = new Set();
    for (const name of keep) for (const blob of Object.values(readJSON(path.join(this.versions, name))?.files || {})) used.add(blob);
    for (const name of files) if (!keep.has(name)) await fsp.rm(path.join(this.versions, name), { force: true });
    for (const blob of await fsp.readdir(this.blobs)) if (!used.has(blob)) await fsp.rm(path.join(this.blobs, blob), { force: true });
  }
}

module.exports = { Updater, REPO, DEFAULT_BRANCH, RUNTIME, blobSha };
