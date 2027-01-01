// The games offline. What was played once is kept: the pages come from the network first (a new version shows at once),
// the built files have their hash in the name so the kept copy is always right, and models, textures and fonts are served
// from the copy while a fresh one is fetched behind it.
const VERSION = 'v2';
const PAGES = `nj-pages-${VERSION}`;
const BUILT = `nj-built-${VERSION}`;
const MEDIA = `nj-media-${VERSION}`;
const SHELL = ['./', './manifest.webmanifest'];
const MEDIA_FILE = /\.(glb|bin|hdr|webp|png|jpg|json|txt|woff2|wasm|mp3|ogg)$/;
/** old builds' files pile up: the oldest go first past this many */
const MAX_BUILT = 500;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(PAGES);
    await Promise.all(SHELL.map((path) => cache.add(new Request(path, { cache: 'reload' })).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => event.waitUntil((async () => {
  const keep = [PAGES, BUILT, MEDIA];
  for (const key of await caches.keys()) if (/^(apex-shell|nj)-/.test(key) && !keep.includes(key)) await caches.delete(key);
  await self.clients.claim();
})()));

/** kept if it is whole; a full disk only means it is fetched again next time */
async function keep(name, req, res) {
  if (res.status !== 200 || res.type !== 'basic') return;
  try {
    const cache = await caches.open(name);
    await cache.put(req, res);
    if (name === BUILT) {
      const all = await cache.keys();
      for (const old of all.slice(0, Math.max(0, all.length - MAX_BUILT))) await cache.delete(old);
    }
  } catch { /* no room */ }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  const scope = new URL(self.registration.scope).pathname;
  if (req.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith(scope) || req.headers.has('range')) return;
  const fresh = async (name, key = req) => {
    const res = await fetch(req);
    event.waitUntil(keep(name, key, res.clone()));
    return res;
  };
  if (req.mode === 'navigate') {
    // (one copy a page, whatever its ?options)
    const page = url.origin + url.pathname;
    event.respondWith(fresh(PAGES, page).catch(async () => (await caches.match(page)) || (await caches.match('./')) || Response.error()));
  } else if (url.pathname.startsWith(scope + 'assets/')) {
    event.respondWith(caches.match(req).then((hit) => hit || fresh(BUILT)));
  } else if (MEDIA_FILE.test(url.pathname)) {
    event.respondWith(caches.match(req).then((hit) => {
      if (!hit) return fresh(MEDIA);
      event.waitUntil(fresh(MEDIA).catch(() => {}));
      return hit;
    }));
  }
});
