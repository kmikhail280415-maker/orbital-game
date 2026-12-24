const V='orbita-v26',F=['./','index.html','manifest.webmanifest','clash.html','art/orbit.js','art/lans.css','art/front.css','art/clash.css','art/lans.png','art/alpine.jpg','art/iskra.jpg','art/worlds.png','art/russo.ttf','alpine/city-door.js','alpine/progress.js','alpine/city.html','alpine/city.css','alpine/drive-ui.css','alpine/race.css','alpine/drive-dial.js','alpine/drive-paint.js','alpine/steering.js','alpine/landscape.css','alpine/landscape.js','alpine/city-camera.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(F)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V&&/^orbita-v\d+$/.test(x)).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
const page=e.request.mode==='navigate'||/\.(html|js|webmanifest)$/.test(u.pathname)||u.pathname.endsWith('/');
const net=page?fetch(u.href,{cache:'no-cache',credentials:'same-origin'}):fetch(e.request);
e.respondWith(net.then(r=>{if(r.ok){const c=r.clone();caches.open(V).then(x=>x.put(e.request,c))}return r}).catch(()=>caches.match(e.request).then(m=>m||caches.match('index.html'))))});
