// RasterRelay only. No user images, Blob URLs, uploads or unrelated origin caches.
importScripts('./assets/pwa-release.js');
const scope=new URL(self.registration.scope),prefix='rasterrelay:'+scope.pathname+':',name=prefix+RELEASE.version;
const absolute=p=>new URL(p,scope).href;
const core=new Set(RELEASE.core.map(absolute)),pages=new Set(RELEASE.pages.map(absolute));
function pageKey(href){const u=new URL(href);u.search='';u.hash='';u.pathname=u.pathname.replace(/\/index\.html$/,'/');return pages.has(u.href)?u.href:null;}
const marker='<meta name="rasterrelay-release" content="'+RELEASE.version+'">';
async function sameRelease(response){return response.ok&&(await response.clone().text()).includes(marker);}
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(name);
 try{
  await c.addAll([...core].map(url=>new Request(url,{cache:'reload'})));
  for(const route of ['./','convert/','gif-maker/','gif-splitter/']){
   const res=await c.match(absolute(route));
   if(!res||!await sameRelease(res))throw new Error('Deployment changed during offline install');
  }
 }catch(error){await caches.delete(name);throw error;}
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==name)await caches.delete(key);await self.clients.claim();})()));
async function put(cache,key,res){if(res.ok&&res.type!=='opaque')try{await cache.put(key,res.clone());}catch{}}
async function navigate(req,key){
 const c=await caches.open(name);
 try{
  const res=await fetch(req);
  if(await sameRelease(res))await put(c,key,res);
  if(res.status>=500)return await c.match(key)||res;
  return res;
 }catch{return await c.match(key)||Response.redirect(absolute('offline.html'),302);}
}
async function resource(req){const c=await caches.open(name),hit=await c.match(req);if(hit)return hit;const res=await fetch(req);await put(c,req,res);return res;}
self.addEventListener('fetch',e=>{const req=e.request,u=new URL(req.url);if(req.method!=='GET'||(req.cache==='only-if-cached'&&req.mode!=='same-origin'))return;
 if(req.mode==='navigate'){if(u.href===absolute('offline.html')){e.respondWith(resource(req));return;}const key=pageKey(u.href);if(key)e.respondWith(navigate(req,key));return;}
 if(core.has(u.href))e.respondWith(resource(req));
});
self.addEventListener('message',e=>{if(e.data?.type!=='CACHE_PAGE'||!e.source?.url)return;const key=pageKey(e.source.url);if(!key)return;e.waitUntil((async()=>{const c=await caches.open(name);if(!await c.match(key))try{const res=await fetch(key);if(await sameRelease(res))await put(c,key,res);}catch{}})());});
