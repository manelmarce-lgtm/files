/* Cuaderno Pencil: caché para usar la app sin conexión. Sube el número de versión al actualizar los archivos. */
const V='cuaderno-v3',SHELL=['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png','./apple-touch-icon.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
 const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
 if(!(u.origin===location.origin||/(^|\.)(googleapis|gstatic)\.com$|^cdnjs\.cloudflare\.com$/.test(u.hostname)))return;
 const isHtml=r.mode==='navigate'||u.pathname.endsWith('/')||u.pathname.endsWith('/index.html');
 if(isHtml){
  e.respondWith(fetch(r).then(res=>{if(res&&res.ok){const copy=res.clone();caches.open(V).then(c=>c.put(r,copy))}return res}).catch(()=>caches.match(r).then(hit=>hit||caches.match('./index.html'))));
  return;
 }
 e.respondWith(caches.match(r).then(hit=>{
  const net=fetch(r).then(res=>{if(res&&(res.ok||res.type==='opaque'))caches.open(V).then(c=>c.put(r,res.clone()));return res}).catch(()=>hit);
  return hit||net;
 }));
});