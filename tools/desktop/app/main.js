// Media Luna Editor · aplicación de escritorio
// ------------------------------------------------------------------------
// Abre el mismo editor de /beta/pc/editor.html, pero sirve el programa, los
// modelos y las texturas desde el disco. Sólo api/ viaja al servidor, así que
// el borrador, la clave de diseño y Publicar son los mismos que en la web.
const { app, BrowserWindow, Menu, dialog, ipcMain, net, session, shell } = require('electron');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const { Updater, REPO } = require('./updater.js');

const HOST = 'mapamedialuna.albertovelasco.com.mx';
const BASE = '/beta/';
const EDITOR = `https://${HOST}${BASE}pc/editor.html`;
const CHECK_EVERY = 20000;
const API = process.env.MEDIALUNA_API; // servidor local, sólo para pruebas
const TYPES = {
  html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8', json: 'application/json; charset=utf-8', geojson: 'application/json; charset=utf-8',
  webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif', svg: 'image/svg+xml', glb: 'model/gltf-binary',
  txt: 'text/plain; charset=utf-8', wasm: 'application/wasm',
};

app.setName('Media Luna Editor');
if (process.env.MEDIALUNA_DATA) app.setPath('userData', process.env.MEDIALUNA_DATA); // pruebas
app.commandLine.appendSwitch('force_high_performance_gpu');
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=4096');

let win, updater, assets, ready = null, checking = false, closing = false, applying = false, lastError = '', retryAfter = 0;
const crashes = [];
const logFile = () => path.join(app.getPath('userData'), 'registro.log');
function log(text) {
  try {
    if (fs.existsSync(logFile()) && fs.statSync(logFile()).size > 1e6) fs.renameSync(logFile(), logFile() + '.anterior');
    fs.appendFileSync(logFile(), `${new Date().toISOString()} ${text}\n`);
  } catch {}
}

// ================================================================ archivos
const NO_STORE = { 'cache-control': 'no-store' };
const immutable = url => url.pathname.endsWith('/api/save.php') ? url.searchParams.has('module')
  : url.pathname.endsWith('/api/world.php') && (url.searchParams.has('mascot') || url.searchParams.has('story_photo'));
const cacheable = url => immutable(url) || (url.pathname.endsWith('/api/save.php') && (url.searchParams.has('modules') || url.searchParams.has('thumbnail')));

async function remote(ses, request, url) {
  const isGet = request.method === 'GET';
  const file = isGet && cacheable(url) && path.join(assets, crypto.createHash('sha256').update(url.pathname + url.search).digest('hex'));
  const cached = async () => {
    const [type, data] = await Promise.all([fsp.readFile(file + '.tipo', 'utf8'), fsp.readFile(file)]);
    return new Response(data, { headers: { ...NO_STORE, 'content-type': type } });
  };
  if (file && immutable(url)) try { return await cached(); } catch {}
  const headers = new Headers(request.headers);
  for (const name of ['origin', 'referer', 'host', 'content-length']) headers.delete(name);
  try {
    const response = await ses.fetch(API ? API + url.pathname.replace('/beta', '') + url.search : url.href, {
      method: request.method, headers, bypassCustomProtocolHandlers: true, cache: 'no-store',
      ...(isGet || request.method === 'HEAD' ? {} : { body: await request.arrayBuffer() }),
    });
    if (!file || !response.ok) return response;
    const data = Buffer.from(await response.arrayBuffer());
    const type = response.headers.get('content-type') || 'application/octet-stream';
    try {
      const tmp = `${file}.${crypto.randomUUID()}.tmp`;
      await fsp.writeFile(tmp, data);
      await fsp.writeFile(file + '.tipo', type);
      await fsp.rename(tmp, file);
    } catch (error) { log(`caché: ${error.message}`); }
    return new Response(data, { headers: { ...NO_STORE, 'content-type': type } });
  } catch (error) {
    if (file) try { return await cached(); } catch {}
    return Response.error();
  }
}

async function serve(ses, request) {
  const url = new URL(request.url);
  if (url.host !== HOST) return new Response('', { status: 403 });
  if (/^\/(?:beta\/)?api\/(?:save|world)\.php$/.test(url.pathname)) return remote(ses, request, url);
  if (!url.pathname.startsWith(BASE)) return new Response('', { status: 404 });
  let route;
  try { route = decodeURIComponent(url.pathname.slice(BASE.length)); } catch { return new Response('', { status: 400 }); }
  if (route.endsWith('/')) route += 'index.html';
  // Los archivos ya están en el disco: el modo sin conexión del navegador sobra.
  const file = route !== 'pc/editor-offline.js' && updater.file(route);
  if (!file) return new Response('', { status: 404 });
  return new Response(await fsp.readFile(file), {
    headers: { ...NO_STORE, 'content-type': TYPES[path.extname(route).slice(1).toLowerCase()] || 'application/octet-stream' },
  });
}

// ========================================================= actualizaciones
const inPage = (code, ms = 15000) => Promise.race([
  win.webContents.executeJavaScript(code, true),
  new Promise((_, reject) => setTimeout(() => reject(new Error('el editor no respondió')), ms)),
]);
const notice = (text = '', action = '') => { if (win && !win.isDestroyed()) win.webContents.send('notice', { text, action }); };
const describe = v => `${v.message} (${v.sha.slice(0, 7)}, ${v.author})`;

function idleTime() {
  return new Promise(resolve => {
    const id = crypto.randomUUID();
    const answer = (event, received, ms) => { if (received === id) finish(ms); };
    const finish = ms => { ipcMain.off('idle', answer); clearTimeout(timer); resolve(ms); };
    const timer = setTimeout(() => finish(0), 2000);
    ipcMain.on('idle', answer);
    win.webContents.send('idle?', id);
  });
}

// Conserva los cambios pendientes y la cámara. false = todavía no conviene recargar.
async function prepareReload() {
  return inPage(`(async () => {
    const editor = globalThis.__mleditor;
    if (!editor) return true;
    if (editor.prepareReload) return editor.prepareReload();
    return document.querySelector('[data-save-state]')?.dataset.saveState !== 'pending';
  })()`);
}

async function applyUpdate() {
  if (!ready || applying) return;
  applying = true;
  try {
    if (!await prepareReload().catch(error => { log(`preparar: ${error.message}`); return false; })) {
      notice('El editor está guardando. Vuelve a intentarlo en un momento.', 'Actualizar ahora');
      return;
    }
    const { version } = ready;
    ready = null;
    updater.activate(version);
    log(`versión ${version.sha}`);
    await loadEditor();
    buildMenu();
    notice(`Actualizado: ${describe(version)}`);
    updater.clean().catch(error => log(`limpieza: ${error.message}`));
  } finally { applying = false; }
}

async function loadEditor() {
  const version = updater.version;
  await win.loadURL(EDITOR).catch(error => log(`abrir: ${error.message}`));
  win.setTitle(`Media Luna Editor · ${version.message}`);
  // Si una versión recién publicada no arranca, ofrece regresar a la anterior.
  watchStart(version.sha);
}
let startTimer;
function watchStart(sha) {
  clearTimeout(startTimer);
  startTimer = setTimeout(async () => {
    if (win.isDestroyed() || updater.version.sha !== sha) return;
    if (await inPage('!!globalThis.__mleditor').catch(() => false)) return;
    log(`no arrancó ${sha}`);
    const canReturn = !!updater.state.previous;
    const { response } = await dialog.showMessageBox(win, {
      type: 'warning', message: 'El editor no terminó de abrir',
      detail: 'Puede ser la conexión con el servidor o un error en la última actualización. Tu trabajo guardado no se pierde.',
      buttons: canReturn ? ['Reintentar', 'Volver a la versión anterior'] : ['Reintentar'], defaultId: 0,
    });
    if (response === 1) await rollback(); else await loadEditor();
  }, 90000);
}

async function check(manual = false) {
  if (checking || applying || (!manual && Date.now() < retryAfter) || !win || win.isDestroyed()) return;
  checking = true;
  try {
    if (manual) updater.clearSkip();
    const found = await updater.prepare((done, total) => win.setProgressBar(done / total), ready?.version.sha);
    if (found) ready = found;
    lastError = '';
    if (!ready) { if (manual) notice(`Ya tienes la última versión: ${describe(updater.version)}`); return; }
    const status = await inPage('globalThis.__mleditor?.status?.() ?? null').catch(() => null);
    // Sin cambios pendientes y sin nadie usando el editor: entra sola.
    if (manual || (status && !status.unsaved && !status.saving && await idleTime() > 4000)) setImmediate(applyUpdate);
    else if (found) notice(`Nueva versión: ${ready.version.message}. Tus cambios se conservan.`, 'Actualizar ahora');
  } catch (error) {
    if (error.message !== lastError) log(`actualización: ${error.message}`);
    lastError = error.message;
    retryAfter = Date.now() + 120000; // GitHub limita las consultas
    if (manual) notice(`No se pudo buscar la actualización: ${error.message}`);
  } finally {
    checking = false;
    if (!win.isDestroyed()) win.setProgressBar(-1);
  }
}

async function rollback() {
  if (await prepareReload().catch(() => true) === false) return;
  const previous = updater.rollback();
  if (!previous) { notice('No hay una versión anterior guardada.'); return; }
  ready = null;
  log(`regreso a ${previous.sha}`);
  await loadEditor();
  buildMenu();
  notice(`Regresaste a: ${describe(previous)}. La siguiente actualización entrará normalmente.`);
}

async function chooseBranch() {
  try {
    const names = [...(await updater.branches()).keys()].filter(name => /^(evolucion|migration)\//.test(name)).slice(0, 8);
    const { response } = await dialog.showMessageBox(win, {
      message: 'Rama de GitHub que sigue la aplicación', detail: `Ahora: ${updater.state.branch}`,
      buttons: [...names, 'Cancelar'], cancelId: names.length, defaultId: Math.max(0, names.indexOf(updater.state.branch)),
    });
    if (!names[response] || names[response] === updater.state.branch) return;
    updater.setBranch(names[response]);
    ready = null;
    await check(true);
  } catch (error) { notice(`No se pudieron leer las ramas: ${error.message}`); }
}

// ================================================================= ventana
async function reload() {
  if (await prepareReload().catch(() => true)) await loadEditor();
  else notice('El editor está guardando. Vuelve a intentarlo en un momento.');
}

function recover(kind, detail) {
  log(`${kind}: ${detail}`);
  if (closing || win.isDestroyed()) return;
  const now = Date.now();
  crashes.push(now);
  while (crashes[0] < now - 120000) crashes.shift();
  if (crashes.length <= 3) {
    setTimeout(async () => {
      if (kind === 'Gráficos') await prepareReload().catch(() => {});
      await loadEditor(); notice('El editor se recuperó. Se abrió tu última copia guardada en este equipo.');
    }, 800);
    return;
  }
  crashes.length = 0;
  dialog.showMessageBox(win, {
    type: 'error', message: 'El editor se cerró varias veces seguidas',
    detail: `${kind}: ${detail}\nEl detalle quedó en el registro (menú Versión).`,
    buttons: ['Reintentar', 'Volver a la versión anterior'],
  }).then(({ response }) => response === 1 ? rollback() : loadEditor());
}

function createWindow(ses) {
  win = new BrowserWindow({
    width: 1500, height: 950, minWidth: 900, minHeight: 600, backgroundColor: '#2a2f2b', title: 'Media Luna Editor',
    webPreferences: { session: ses, preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false },
  });
  const contents = win.webContents;
  win.on('page-title-updated', event => event.preventDefault());
  contents.setWindowOpenHandler(({ url }) => {
    if (url === 'about:blank' || url.startsWith(`https://${HOST}/`)) {
      return { action: 'allow', overrideBrowserWindowOptions: { width: 1280, height: 820, title: 'Vista del cliente' } };
    }
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  contents.on('will-navigate', event => { if (!event.url.startsWith(`https://${HOST}/`)) event.preventDefault(); });
  // La copia local ya se guardó en prepareReload; no bloquear la recarga.
  contents.on('will-prevent-unload', event => event.preventDefault());
  contents.on('render-process-gone', (event, details) => { if (details.reason !== 'clean-exit') recover('Editor', `${details.reason} (${details.exitCode})`); });
  win.on('unresponsive', () => log('sin respuesta'));
  win.on('close', event => {
    if (closing) return;
    event.preventDefault();
    closing = true;
    prepareReload().then(async ok => {
      if (ok === false) await new Promise(resolve => setTimeout(resolve, 4000));
    }).catch(error => log(`cerrar: ${error.message}`)).finally(() => { win.destroy(); app.quit(); });
  });
}

function buildMenu() {
  const { version } = updater;
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'Media Luna Editor', submenu: [
      { role: 'about', label: 'Acerca de Media Luna Editor' }, { type: 'separator' },
      { role: 'hide', label: 'Ocultar' }, { role: 'hideOthers', label: 'Ocultar otros' }, { type: 'separator' },
      { role: 'quit', label: 'Salir' },
    ] },
    { label: 'Edición', submenu: [
      { role: 'cut', label: 'Cortar' }, { role: 'copy', label: 'Copiar' }, { role: 'paste', label: 'Pegar' }, { role: 'selectAll', label: 'Seleccionar todo' },
    ] },
    { label: 'Ver', submenu: [
      { label: 'Recargar el editor', accelerator: 'CmdOrCtrl+R', click: reload },
      { role: 'togglefullscreen', label: 'Pantalla completa' }, { type: 'separator' },
      { role: 'resetZoom', label: 'Tamaño normal' }, { role: 'zoomIn', label: 'Interfaz más grande' }, { role: 'zoomOut', label: 'Interfaz más pequeña' },
      { type: 'separator' }, { role: 'toggleDevTools', label: 'Herramientas de desarrollo' },
    ] },
    { label: 'Versión', submenu: [
      { label: `${version.sha.slice(0, 7)} · ${version.message}`.slice(0, 90), enabled: false },
      { label: `${new Date(version.date).toLocaleString('es-MX')} · ${version.author}`, enabled: false }, { type: 'separator' },
      { label: 'Buscar actualización ahora', accelerator: 'CmdOrCtrl+U', click: () => check(true) },
      { label: 'Volver a la versión anterior', enabled: !!updater.state.previous, click: rollback },
      { label: 'Elegir rama de GitHub…', click: chooseBranch }, { type: 'separator' },
      { label: 'Ver historial en GitHub', click: () => shell.openExternal(`https://github.com/${REPO}/commits/${updater.state.branch}`) },
      { label: 'Abrir registro de fallos', click: () => { log('registro abierto'); shell.openPath(logFile()); } },
    ] },
    { role: 'windowMenu', label: 'Ventana' },
  ]));
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.on('window-all-closed', () => app.quit());
  app.on('child-process-gone', (event, details) => {
    if (details.type === 'GPU' && details.reason !== 'clean-exit') recover('Gráficos', `${details.reason} (${details.exitCode})`);
  });
  ipcMain.on('apply-update', event => { if (event.sender === win?.webContents) applyUpdate(); });
  app.whenReady().then(async () => {
    const root = app.getPath('userData');
    assets = path.join(root, 'modelos-servidor');
    fs.mkdirSync(assets, { recursive: true });
    updater = new Updater({ dir: path.join(root, 'editor'), seedDir: path.join(process.resourcesPath, 'seed'), fetch: (url, options) => net.fetch(url, options), log });
    log(`inicio ${updater.version.sha} · Electron ${process.versions.electron}`);
    const ses = session.fromPartition('persist:medialuna');
    ses.setPermissionRequestHandler((contents, permission, callback) => callback(['clipboard-sanitized-write', 'fullscreen', 'pointerLock'].includes(permission)));
    ses.protocol.handle('https', request => serve(ses, request).catch(error => { log(`${request.url}: ${error.message}`); return new Response('', { status: 500 }); }));
    createWindow(ses);
    buildMenu();
    // Primero la última versión, para no abrir dos veces; sin red, la guardada.
    try {
      const found = await Promise.race([updater.prepare(), new Promise(resolve => setTimeout(resolve, 12000))]);
      if (found) { updater.activate(found.version); buildMenu(); }
    } catch (error) { log(`actualización: ${error.message}`); }
    await loadEditor();
    setInterval(check, CHECK_EVERY);
    win.on('focus', () => check());
  }).catch(error => { log(error.stack); dialog.showErrorBox('Media Luna Editor', error.message); app.exit(1); });
}
