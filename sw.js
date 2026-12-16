// RasterRelay only. No user images, Blob URLs, uploads or unrelated origin caches.
importScripts('./assets/pwa-release.js');
const scope=new URL(self.registration.scope),prefix='rasterrelay:'+scope.pathname+':',name=prefix+RELEASE.version;
const absolute=p=>new URL(p,scope).href;
const core=new Set(RELEASE.core.map(absolute)),pages=new Set(RELEASE.pages.map(absolute));
function pageKey(href){const u=new URL(href);u.search='';u.hash='';u.pathname=u.pathname.replace(/\/index\.html$/,'/');return pages.has(u.href)?u.href:null;}
self.addEventListener('install',e=>e.waitUntil(caches.open(name).then(c=>c.addAll([...core].map(url=>new Request(url,{cache:'reload'}))))));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==name)await caches.delete(key);await self.clients.claim();})()));
async function put(cache,key,res){if(res.ok&&res.type!=='opaque')try{await cache.put(key,res.clone());}catch{}}
async function navigate(req,key){const c=await caches.open(name);try{const res=await fetch(req);await put(c,key,res);return res;}catch{return await c.match(key)||Response.redirect(absolute('offline.html'),302);}}
async function resource(req){const c=await caches.open(name),hit=await c.match(req);if(hit)return hit;const res=await fetch(req);await put(c,req,res);return res;}
self.addEventListener('fetch',e=>{const req=e.request,u=new URL(req.url);if(req.method!=='GET'||(req.cache==='only-if-cached'&&req.mode!=='same-origin'))return;
 if(req.mode==='navigate'){if(u.href===absolute('offline.html')){e.respondWith(resource(req));return;}const key=pageKey(u.href);if(key)e.respondWith(navigate(req,key));return;}
 if(core.has(u.href))e.respondWith(resource(req));
});
self.addEventListener('message',e=>{if(e.data?.type!=='CACHE_PAGE'||!e.source?.url)return;const key=pageKey(e.source.url);if(!key)return;e.waitUntil((async()=>{const c=await caches.open(name);if(!await c.match(key))try{await put(c,key,await fetch(key));}catch{}})());});
