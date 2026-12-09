const cacheName = 'medialuna-editor-assets-v1:' + self.registration.scope;
const root = new URL('../', self.registration.scope);
function eligible(url) {
  if (url.origin !== root.origin) return false;
  const own = url.pathname.startsWith(root.pathname);
  const path = url.pathname.slice(own ? root.pathname.length : 1);
  if (own && (/^(pc|world|catalogo)\//.test(path) || /^(meshopt_decoder\.module|module-format)\.js$/.test(path))) return true;
  if (path === 'api/save.php') return ['modules', 'module', 'thumbnail'].some(key => url.searchParams.has(key));
  return path === 'api/world.php' && ['mask', 'mascot', 'story_photo'].some(key => url.searchParams.has(key));
}

function cacheKey(url) {
  return url.pathname.endsWith('/pc/editor.html') ? new URL('editor.html', self.registration.scope).href : url.href;
}

self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(cacheName);
  await cache.add(new URL('editor.html', self.registration.scope).href);
})()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  const request = event.request, url = new URL(request.url);
  if (request.method !== 'GET' || !eligible(url)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const key = cacheKey(url);
    if (!['document', ''].includes(request.destination) && url.searchParams.has('v')) {
      const cached = await cache.match(key);
      if (cached) return cached;
    }
    try {
      const response = await fetch(request);
      if (response.ok) event.waitUntil(cache.put(key, response.clone()).catch(() => {}));
      return response;
    } catch {
      return await cache.match(key) || Response.error();
    }
  })());
});

self.addEventListener('message', event => {
  if (event.data?.type !== 'prepare-editor' || !Array.isArray(event.data.urls)) return;
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    const urls = [...new Set(event.data.urls)].map(url => new URL(url)).filter(eligible);
    let cursor = 0;
    let missing = 0;
    await Promise.all(Array.from({ length: 4 }, async () => {
      while (cursor < urls.length) {
        const url = urls[cursor++], key = cacheKey(url);
        try {
          if (await cache.match(key)) continue;
          const response = await fetch(url);
          if (response.ok) await cache.put(key, response);
          else missing++;
        } catch { missing++; }
      }
    }));
    event.ports[0]?.postMessage({ missing });
  })());
});
