const V='bv-v10';
const FILES=['./','index.html','css/app.css','js/app.js','js/data.js','assets/vendor/leaflet/leaflet.js','assets/vendor/leaflet/leaflet.css','manifest.json','assets/icons/icon-192.png','assets/icons/icon-512.png','assets/icons/apple-touch-icon.png',
'assets/fonts/bricolage-grotesque-latin-400-normal.woff2','assets/fonts/bricolage-grotesque-latin-500-normal.woff2','assets/fonts/bricolage-grotesque-latin-600-normal.woff2','assets/fonts/bricolage-grotesque-latin-700-normal.woff2','assets/fonts/bricolage-grotesque-latin-800-normal.woff2','assets/fonts/caveat-latin-700-normal.woff2'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
e.respondWith(fetch(e.request).then(r=>{const c=r.clone();caches.open(V).then(ca=>ca.put(e.request,c));return r}).catch(()=>caches.match(e.request).then(m=>m||caches.match('index.html'))))});
