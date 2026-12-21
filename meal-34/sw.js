/* Happy Meal 33 · работа без интернета: копия файлов этого выпуска на устройстве.
   С 21.12.2026 сначала копия: страница и файлы с ?v= — с устройства, сайт сверяется в фоне (refresh), новая версия —
   со следующего открытия. Раньше было «сначала сеть» и каждое открытие ждало около ста ответов сайта.
   Картинки выпуска (обложки, магазин, иконки) — сначала из копии: внутри выпуска они не меняются, а с новой версией
   копия собирается заново (VERSION). Без этого «Сборники» на мобильной сети каждый раз заново качали все картинки.
   Только файлы внутри meal-34/ этого сайта: облако, каталоги библиотек (их скачивает food-libraries.js),
   shared/apps.json и соседние приложения сюда не попадают и идут мимо. Свои копии — под именем
   happy-meal-34-shell-<версия>; прежние копии этого выпуска удаляются при обновлении, чужие не трогаются. */
'use strict';
const VERSION='34.103',PREFIX='happy-meal-34-shell-',CACHE=PREFIX+VERSION;
const SCOPE=new URL('./',self.location).href,INDEX=new URL('./index.html',SCOPE).href;
const EXTRA=['./','./images/desserts.jpg','./images/preserves.jpg','./images/game.jpg','./images/kfct.jpg','./images/supplements.jpg','./images/kav.jpg','./meal-img/r7.jpg','./meal-img/cover-tl-2.jpg','./meal-img/cover-bf-1.jpg','./meal-img/cover-sn-1.jpg','./meal-img/cover-dn-1.jpg','./app-icons/happy-meal-20261125-banana-glass-192.png','./app-icons/happy-meal-20261125-banana-glass-512.png'];
function local(u){return !/^(?:[a-z]+:|\/\/|\.\.\/|#|')/i.test(u)&&!u.includes("'")}
async function precache(){
 const c=await caches.open(CACHE),r=await fetch(INDEX,{cache:'no-store'});
 if(!r.ok)throw Error('index.html: '+r.status);
 const html=await r.clone().text(),urls=new Set(EXTRA);
 for(const m of html.matchAll(/(?:src|href)="([^"#]+)"/g))if(local(m[1]))urls.add(m[1]);
 for(const m of html.matchAll(/"(\.\/(?:meal-img|images|app-icons)\/[^"']+)"/g))urls.add(m[1]);
 await c.put(INDEX,r);
 await Promise.all([...urls].map(u=>fetch(new URL(u,SCOPE).href,{cache:'no-store'}).then(x=>{if(x.ok)return c.put(new URL(u,SCOPE).href,x)}).catch(()=>{})));
}
self.addEventListener('install',e=>{e.waitUntil(precache().then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith(PREFIX)&&k!==CACHE)await caches.delete(k);
 await self.clients.claim();
})())});
/* 21.12.2026, ускорение (шаг 2, его «Все 7 шагов»): страница и файлы с ?v= открываются из копии сразу, сеть не ждём.
   В фоне страница сверяется с сайтом (запрос с проверкой: неизменённая приходит коротким ответом 304). Новая страница
   кладётся в копию только вместе со всеми своими файлами — следующее открытие покажет новую версию целиком, и без сети. */
function versioned(u){const k=[...u.searchParams.keys()];return k.length===1&&k[0]==='v'&&!!u.searchParams.get('v')}
let refreshing=null;
function refresh(){
 if(refreshing)return refreshing;
 return refreshing=(async()=>{
  const c=await caches.open(CACHE),r=await fetch(INDEX,{cache:'no-cache'});
  if(!r.ok||r.type!=='basic')return;
  const html=await r.clone().text(),old=await c.match(INDEX);
  if(old&&await old.text()===html)return;
  const urls=new Set();
  for(const m of html.matchAll(/(?:src|href)="([^"#]+)"/g))if(local(m[1]))urls.add(new URL(m[1],SCOPE).href);
  const got=[];
  for(const u of urls){
   if(versioned(new URL(u))&&await c.match(u))continue;
   const x=await fetch(u,{cache:'no-cache'});if(!x.ok)return;   // недокачанный выпуск в копию не кладём
   got.push([u,x]);
  }
  for(const [u,x] of got)await c.put(u,x);
  await c.put(INDEX,r);
 })().catch(()=>{}).finally(()=>{refreshing=null});
}
self.addEventListener('fetch',e=>{
 const req=e.request;if(req.method!=='GET')return;
 const url=new URL(req.url);if(url.origin!==self.location.origin||!url.href.startsWith(SCOPE)||url.pathname.endsWith('/sw.js'))return;
 // Адрес возврата Google содержит одноразовый код. Копия страницы уже лежит по адресу INDEX.
 if(req.mode==='navigate'&&(url.searchParams.has('code')||url.searchParams.has('error')))return;
 const picture=/\.(?:jpe?g|png|webp|gif|svg)$/i.test(url.pathname);
 e.respondWith((async()=>{
  const c=await caches.open(CACHE).catch(()=>null);
  if(c&&req.mode==='navigate'&&!url.search&&(url.href===SCOPE||url.href===INDEX)){
   const page=await c.match(INDEX);if(page){e.waitUntil(refresh());return page}
  }
  if(c&&(picture||versioned(url))){const hit=await c.match(req).catch(()=>null);if(hit)return hit}
  try{
   const r=await fetch(req);
   if(r&&r.ok&&r.type==='basic'){const copy=r.clone();caches.open(CACHE).then(c=>c.put(req,copy)).catch(()=>{})}
   return r;
  }catch(err){
   const c=await caches.open(CACHE);
   const hit=await c.match(req)||(req.mode==='navigate'?await c.match(INDEX)||await c.match(req,{ignoreSearch:true}):null);
   if(hit)return hit;
   throw err;
  }
 })());
});
