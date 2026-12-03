// Cache only the fixed shell. R, packages and user files have their own lifecycles.
const scope = self.registration.scope;
const prefix = 'lab-r-shell-' + new URL(scope).pathname + ':';
const cacheName = prefix + '2.1.0-workbench';
const paths = [
  './', 'index.html', 'manifest.webmanifest', 'assets/app.mjs', 'assets/core.mjs',
  'assets/security.mjs', 'assets/storage.mjs', 'assets/zip.mjs', 'assets/advanced.mjs',
  'assets/workbench.css', 'assets/workspace.css', 'assets/workspace.mjs', 'assets/mark.svg', 'assets/icon-192.png', 'assets/icon-512.png',
];
const shellURLs = new Set(paths.map(path => new URL(path, scope).href));
let loadingShell;

function populateShell(cache) {
  if (!loadingShell) {
    const fresh = [...shellURLs].map(url => new Request(url, {cache: 'reload'}));
    loadingShell = cache.addAll(fresh).finally(() => { loadingShell = undefined; });
  }
  return loadingShell;
}

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(populateShell));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key))
  )));
});

async function serveShell(request) {
  try {
    const cache = await caches.open(cacheName);
    const stored = await cache.match(request);
    if (stored) return stored;
    // An explicit local purge or browser eviction may remove the cache of an active worker.
    await populateShell(cache);
    const restored = await cache.match(request);
    if (restored) return restored;
  } catch {
    // Online access should still work when browser storage is unavailable.
  }
  return fetch(request);
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method === 'GET' && shellURLs.has(request.url)) {
    event.respondWith(serveShell(request));
  }
});
