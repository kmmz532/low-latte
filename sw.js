// Bump the version and update the asset URLs when changing the offline shell.
const prefix = 'markdown-studio:' + self.registration.scope + ':';
const cacheName = prefix + '17';
const url = path => new URL(path, self.registration.scope).href;
const shell = [
  "./index.html",
  "./manifest.webmanifest",
  "./assets/icon.svg",
  "./assets/style.css?v=17",
  "./app.js?v=17",
  "./assets/ui.js?v=9",
  "./assets/render.js?v=15",
  "./assets/emoji.js?v=15",
  "./assets/files.js?v=17",
  "./assets/scroll.js?v=13",
  "./assets/pwa.js?v=16",
  "./assets/toolbar.js?v=17"
].map(url);
const dependencies = [
  "https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css",
  "https://cdnjs.cloudflare.com/ajax/libs/font-awesome/4.7.0/css/font-awesome.min.css",
  "https://cdn.jsdelivr.net/npm/easymde@2.21.0/dist/easymde.min.css",
  "https://cdnjs.cloudflare.com/ajax/libs/github-markdown-css/5.8.1/github-markdown-light.min.css",
  "https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.11.1/styles/github.min.css",
  "https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.11.1/styles/github-dark.min.css",
  "https://cdnjs.cloudflare.com/ajax/libs/github-markdown-css/5.8.1/github-markdown-dark.min.css",
  "https://cdn.jsdelivr.net/npm/katex@0.19.1/dist/katex.min.css",
  "https://cdn.jsdelivr.net/npm/codemirror@5.65.21/theme/material-darker.min.css",
  "https://unpkg.com/tippy.js@6.3.7/dist/tippy.css",
  "https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js",
  "https://cdn.jsdelivr.net/npm/easymde@2.21.0/dist/easymde.min.js",
  "https://cdn.jsdelivr.net/npm/marked@15.0.12/lib/marked.umd.js",
  "https://cdn.jsdelivr.net/npm/dompurify@3.5.1/dist/purify.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.11.1/highlight.min.js",
  "https://cdn.jsdelivr.net/npm/file-saver@2.0.5/dist/FileSaver.min.js",
  "https://cdn.jsdelivr.net/npm/lodash@4.17.21/lodash.min.js",
  "https://cdn.jsdelivr.net/npm/katex@0.19.1/dist/katex.min.js",
  "https://cdn.jsdelivr.net/npm/katex@0.19.1/dist/contrib/auto-render.min.js",
  "https://unpkg.com/@popperjs/core@2.11.8/dist/umd/popper.min.js",
  "https://unpkg.com/tippy.js@6.3.7/dist/tippy.umd.min.js"
];
const assets = new Set([...shell, ...dependencies]);
const index = url('./index.html');
const request = path => new Request(path, { mode: 'cors', credentials: 'omit', cache: 'reload' });

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    try {
      await cache.addAll([...assets].map(request));
      const html = await (await cache.match(index, { ignoreVary: true })).text();
      const app = shell.find(path => new URL(path).pathname.endsWith('/app.js'));
      if (!html.includes('./app.js' + new URL(app).search)) throw new Error('Offline shell version mismatch');
      // WOFF2 fonts referenced by the pinned stylesheets are part of the offline shell.
      const fontStyles = dependencies.filter(path => /(?:font-awesome|katex).*\.css$/.test(path));
      const fonts = new Set();
      for (const path of fontStyles) {
        const response = await cache.match(path, { ignoreVary: true });
        const css = await response.text();
        for (const match of css.matchAll(/url\(\s*['"]?([^)'"]+\.woff2(?:\?[^)'"]*)?)['"]?\s*\)/g)) {
          const font = new URL(match[1], path);
          if (font.origin === new URL(path).origin) fonts.add(font.href);
        }
      }
      await cache.addAll([...fonts].map(request));
    } catch (error) {
      await caches.delete(cacheName);
      throw error;
    }
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const navigation = req.mode === 'navigate' && [url('./'), index].includes(req.url);
  const known = assets.has(req.url);
  if (!navigation && !known && req.destination !== 'font') return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(navigation ? index : req.url, { ignoreVary: true });
    // Never add user-supplied images, links, documents or arbitrary network responses.
    return cached || fetch(req);
  })());
});
