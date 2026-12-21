/* Офлайн-копия веб-версий Day и Sport. Область worker ограничена папкой выпуска.
   В копию попадают только страница, файлы её оформления и код приложения.
   С 21.12.2026 копия отдаётся первой: страница и файлы с ?v= — с устройства, сайт сверяется в фоне (refresh). */
'use strict';
const scope=new URL(self.registration.scope);
const index=new URL('index.html',scope);
const prefix='happy-shell:'+scope.pathname+':';
const name=prefix+(new URL(self.location.href).searchParams.get('v')||'1');

function staticUrl(ref,base){
 try{
  const url=new URL(ref,base);
  if(url.origin===scope.origin&&url.pathname.startsWith(scope.pathname)&&
    /\.(?:js|css|webmanifest|svg|png|jpg|jpeg|webp|woff2?)$/i.test(url.pathname)&&
    [...url.searchParams.keys()].every(key=>key==='v'))return url.href;
 }catch{}
 return null;
}
/* Адреса файлов страницы: скрипты, стили, значки и картинки из стилей. */
function versioned(url){const keys=[...url.searchParams.keys()];return keys.length===1&&keys[0]==='v'&&!!url.searchParams.get('v')}
async function collect(source,cache){
 const urls=new Set();
 // Пропускаем тело каждого скрипта: внутри встречаются фрагменты HTML из интерфейса.
 for(const tag of source.matchAll(/<script\b([^>]*)>[\s\S]*?<\/script>|<link\b([^>]*)>/gi)){
  const ref=(tag[1]||tag[2]||'').match(/\b(?:src|href)="([^"]+)"/i);
  const url=ref&&staticUrl(ref[1],index);if(url)urls.add(url);
 }
 await fill(cache,urls);
 const nested=new Set();
 for(const url of urls){
  if(!new URL(url).pathname.endsWith('.css'))continue;
  const css=await (await cache.match(url)).text();
  for(const match of css.matchAll(/url\(\s*["']?([^"')\s]+)["']?\s*\)/g)){
   const asset=staticUrl(match[1],url);if(asset)nested.add(asset);
  }
 }
 await fill(cache,nested);
}
/* Файлы с ?v= неизменяемы внутри выпуска: уже скачанные не качаем снова. */
async function fill(cache,urls){
 const need=[];
 for(const url of urls)if(!versioned(new URL(url))||!await cache.match(url))need.push(url);
 await cache.addAll(need.map(url=>new Request(url,{cache:'reload'})));
}
async function install(){
 const cache=await caches.open(name);
 const page=await fetch(index,{cache:'reload'});
 if(!page.ok)throw Error('Страница недоступна');
 await collect(await page.clone().text(),cache);
 await cache.put(index,page);
 await self.skipWaiting();
}
/* 21.12.2026, ускорение (шаг 2, его «Все 7 шагов»): страница открывается из копии сразу, сеть не ждём.
   В фоне сверяем страницу с сайтом (запрос с проверкой, неизменённая страница приходит коротким ответом 304).
   Новая страница кладётся в копию только после того, как скачаны все её файлы — тогда следующее открытие
   покажет новую версию целиком, в том числе без сети. Значит, новая версия видна со второго открытия. */
let refreshing=null;
function refresh(){
 if(refreshing)return refreshing;
 return refreshing=(async()=>{
  const cache=await caches.open(name);
  const page=await fetch(index,{cache:'no-cache'});
  if(!page.ok||page.type!=='basic')return;
  const source=await page.clone().text(),old=await cache.match(index);
  if(old&&await old.text()===source)return;
  await collect(source,cache);
  await cache.put(index,page);
 })().catch(()=>{}).finally(()=>{refreshing=null});
}
self.addEventListener('install',event=>event.waitUntil(install()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const previous of await caches.keys())if(previous.startsWith(prefix)&&previous!==name)await caches.delete(previous);
 await self.clients.claim();
})()));
/* 21.12.2026, ускорение: общие картинки выпусков лежат вне папки выпуска, в неизменяемых папках с номером
   (assets/sport-icons/v2/, assets/exercise-media/v1/). Раньше их держал только кэш браузера на 10 минут, потом каждая
   иконка проверялась по сети, а без сети не показывалась. Теперь — сначала копия на устройстве, сеть только в первый раз.
   Копия общая для выпусков и при смене версии не удаляется: файлы по этим адресам не меняются. */
const ASSETS='happy-assets:v1';
const assetPath=/\/assets\/(?:sport-icons|exercise-media)\/v\d+\/[^?]+\.(?:webp|png|jpe?g)$/i;
function assetUrl(url){return url.origin===scope.origin&&assetPath.test(url.pathname)&&!url.search}
async function fromAssets(request){
 const cache=await caches.open(ASSETS),hit=await cache.match(request);if(hit)return hit;
 const response=await fetch(request);
 if(response.ok&&response.type==='basic')cache.put(request,response.clone()).catch(()=>{});
 return response;
}
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method==='GET'&&assetUrl(url)){event.respondWith(fromAssets(request));return}
 if(request.method!=='GET'||url.origin!==scope.origin||url.pathname.endsWith('/sw.js'))return;
 const navigate=request.mode==='navigate';
 // Включая адреса возврата Google: запрос с параметрами не сохраняется и не подменяется.
 if(navigate?(url.search||(url.pathname!==index.pathname&&url.pathname!==scope.pathname)):!staticUrl(url.href,scope))return;
 event.respondWith((async()=>{
  const cache=await caches.open(name);
  if(navigate){
   const page=await cache.match(index);
   if(page){event.waitUntil(refresh());return page}
  }else if(versioned(url)){
   const hit=await cache.match(request);if(hit)return hit;
   const response=await fetch(request);
   if(response.ok&&response.type==='basic')cache.put(request,response.clone()).catch(()=>{});
   return response;
  }
  try{return await fetch(request)}
  catch(error){
   const cached=await cache.match(navigate?index:request);
   if(cached)return cached;
   throw error;
  }
 })());
});
