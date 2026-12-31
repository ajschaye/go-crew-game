// The previous release stays active until every window using it closes, or the game asks for the new one between drives.
// Cache only the known, same-origin game assets, never personal files.
self.addEventListener('install', (event) =>
  event.waitUntil(
    (async () => {
      const storage = await caches.open(release);
      for (let n = 0; n < files.length; n += 8) {
        // A download that was cut off goes on from here the next time.
        const wanted = [];
        for (const path of files.slice(n, n + 8)) if (!(await storage.match(path))) wanted.push(path);
        await storage.addAll(wanted.map((path) => new Request(path, { cache: 'reload' })));
      }
    })(),
  ),
);
self.addEventListener('message', (event) => {
  if (event.data === 'update') void self.skipWaiting();
});
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      await self.clients.claim();
      const old = (await caches.keys()).filter((key) => key.startsWith('go-crew-') && key !== release);
      await Promise.all(old.map((key) => caches.delete(key)));
    })(),
  ),
);
self.addEventListener('fetch', (event) => {
  const request = event.request,
    url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  const path = url.pathname === '/' ? '/index.html' : url.pathname;
  if (!files.includes(path)) return;
  event.respondWith(
    (async () => {
      const stored = await (await caches.open(release)).match(path);
      if (!stored) return fetch(request);
      const range = request.headers.get('Range')?.match(/^bytes=(\d+)-(\d*)$/);
      if (!range) return stored;
      const full = await stored.blob(),
        start = Number(range[1]),
        end = range[2] ? Math.min(full.size - 1, Number(range[2])) : full.size - 1;
      if (start > end) return new Response(null, { status: 416 });
      return new Response(full.slice(start, end + 1, full.type), {
        status: 206,
        headers: {
          'Content-Range': 'bytes ' + start + '-' + end + '/' + full.size,
          'Accept-Ranges': 'bytes',
          'Content-Length': String(end - start + 1),
          'Content-Type': full.type,
        },
      });
    })(),
  );
});
