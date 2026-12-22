/* Public standalone catalogs. Never reads or writes account or diary data.
   Meal 28 — работа без интернета. Скачанные каталоги лежат на устройстве в Cache Storage «happy-meal-libraries-v1»:
   файлы библиотек — под своими неизменяемыми адресами (адрес содержит коммит), рядом — список скачанного
   (какая библиотека, какой адрес, размер, контрольная сумма). Сохранённая копия читается первой — и без сети,
   и в сети (те же байты, без трафика) — и проверяется так же, как скачанная: размер и SHA-256.
   Повреждённая копия удаляется, дальше — сеть. Без сети описание каталогов берётся из списка скачанного.
   Без скачанных копий всё работает, как в 27.4. */
(function(root){
'use strict';
const manifestURL='https://raw.githubusercontent.com/astamurberlin-rgb/happyamurio/meal-libraries/manifest.json';
const sourceURL=/^https:\/\/raw\.githubusercontent\.com\/astamurberlin-rgb\/happyamurio\/[a-f0-9]{40}\/data\/[a-z0-9.-]+$/;
const STORE='happy-meal-libraries-v1',INDEX=manifestURL+'?happy-saved=1',LOCK='happy-meal-libraries';
/* каталог в настройках → его библиотеки */
const CATALOGS={BLS:['bls'],USDA:['usda','usdaf'],MEXT:['mext'],KFCT:['kfct'],CIQUAL:['ciqual'],COFID:['cofid'],HM:['kav','uzbek','home'],DESSERT:['desserts2'],PRESERVE:['sweet-preserves'],GAME:['game'],SUPP:['supplements']};   // Meal 29: каталог БАДов
const OPTIONAL=['home','usdaf','game','cofid'];   // Библиотеки без записи в манифесте пропускаются
function included(id,libraries){return !OPTIONAL.includes(id)||Object.prototype.hasOwnProperty.call(libraries,id)}
/* Не заменяем прежние записи: их читают старые Meal. sweet-preserves2 — новые нутриенты; uzbek2, home2, desserts3 (05.12.2026) —
   суммы известных ингредиентов (пометка partial — в данных, на экране её нет): новые числа приходят вместе с выпуском Meal, а не раньше. Новой записи нет — читаем прежнюю. */
const NEXT={'sweet-preserves':'sweet-preserves2',uzbek:'uzbek2',home:'home2',desserts2:'desserts3',kav:['kav3','kav2']};   // kav2 — абхазская часть по найденным рецептам (05.12.2026); kav3 — остальные кухни (22.12.2026). Первая, что есть в манифесте
function editions(id){return [].concat(NEXT[id]||[],id)}   // все издания библиотеки, новые первыми
function edition(id,libraries){return editions(id).find(x=>libraries[x])||id}
let manifestPending;const pending=new Map();
function checkManifest(m){
 if(!m||m.schema!=='happy.food-libraries.v1'||!m.libraries||typeof m.libraries!=='object')throw Error('Каталог библиотек не подходит к этой версии. Обнови приложение.');
 return m;
}
function validEntry(entry){
 return !!entry&&sourceURL.test(entry.url)&&['json','gzip'].includes(entry.encoding)&&/^[a-f0-9]{64}$/.test(entry.sha256)&&Number.isSafeInteger(entry.bytes)&&entry.bytes>0&&entry.bytes<=64*1024*1024;
}
async function liveManifest(){
 const r=await root.fetch(manifestURL+'?opened='+Date.now(),{cache:'no-store',credentials:'omit',mode:'cors'});
 if(!r.ok)throw Error('Каталог библиотек недоступен');
 const m=checkManifest(await r.json());
 rememberManifest(m);
 return m;
}
/* 21.12.2026, ускорение (шаг 5, его «Все 7 шагов»): каждая библиотека при каждом открытии сначала ждала свежий список
   каталогов из сети, даже если сам файл уже лежал на устройстве. Теперь последний полученный список хранится рядом с
   копиями, по нему открываемся сразу; свежий список приходит в фоне и действует со следующего открытия. Адреса файлов в
   списке содержат коммит и не меняются, поэтому прежний список всегда указывает на целые файлы. */
const LAST=manifestURL+'?happy-last=1',LAST_STORE='happy-meal-manifest-v1';   // отдельно от скачанных каталогов: без скачивания каталогов на устройстве нет
function rememberManifest(m){
 if(!available())return;
 root.caches.open(LAST_STORE).then(c=>c.put(LAST,new Response(JSON.stringify(m),{headers:{'content-type':'application/json'}}))).catch(()=>{});
}
async function lastManifest(){
 try{if(!available())return null;const r=await (await root.caches.open(LAST_STORE)).match(LAST);return r?checkManifest(await r.json()):null}catch(e){return null}
}
/* ── сохранённые копии ── */
function available(){return !!(root.caches&&root.caches.open)}
async function store(){if(!available())throw Error('Это устройство не даёт сохранять каталоги');return root.caches.open(STORE)}
async function readIndex(){
 try{
  if(!available())return {libraries:{}};
  const r=await (await store()).match(INDEX);if(!r)return {libraries:{}};
  const x=await r.json();if(!x||x.schema!=='happy.food-libraries.saved.v1'||!x.libraries||typeof x.libraries!=='object')return {libraries:{}};
  for(const id of Object.keys(x.libraries))if(!validEntry(x.libraries[id]))delete x.libraries[id];
  return x;
 }catch(e){return {libraries:{}}}
}
async function writeIndex(x){
 await (await store()).put(INDEX,new Response(JSON.stringify({schema:'happy.food-libraries.saved.v1',updated:new Date().toISOString(),libraries:x.libraries}),{headers:{'content-type':'application/json'}}));
}
function locked(work){return root.navigator&&root.navigator.locks&&root.navigator.locks.request?root.navigator.locks.request(LOCK,work):work()}
async function savedBytes(entry){
 try{if(!available())return null;const r=await (await store()).match(entry.url);return r?new Uint8Array(await r.arrayBuffer()):null}catch(e){return null}
}
async function forget(url){try{await (await store()).delete(url)}catch(e){}}
/* описание каталогов: из сети; нет сети — из списка скачанного (только скачанные библиотеки) */
async function manifest(){
 if(!manifestPending)manifestPending=(async()=>{
  const last=await lastManifest();
  if(last){liveManifest().catch(()=>{});return last}
  try{return await liveManifest()}
  catch(e){
   const saved=await readIndex();
   if(Object.keys(saved.libraries).length)return {schema:'happy.food-libraries.v1',offline:true,libraries:saved.libraries};
   throw e;
  }
 })().catch(e=>{manifestPending=null;throw e});
 return manifestPending;
}
/* bytes — как пришли из сети (gzip или json); проверка — по распакованному, как в 27.4 */
async function decode(entry,raw){
 let bytes=raw;
 if(entry.encoding==='gzip'&&bytes[0]===31&&bytes[1]===139){
  if(!root.DecompressionStream)throw Error('Обнови браузер для загрузки библиотеки');
  bytes=new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new root.DecompressionStream('gzip'))).arrayBuffer());
 }
 if(bytes.length!==entry.bytes)throw Error('Библиотека загружена не полностью');
 const hash=Array.from(new Uint8Array(await root.crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 if(hash!==entry.sha256)throw Error('Библиотека загрузилась с ошибкой. Загрузи её снова.');
 return bytes;
}
const parse=bytes=>JSON.parse(new TextDecoder().decode(bytes));
/* 21.12.2026, ускорение (шаг 5): раньше все каталоги распаковывались, проверялись и разбирались одновременно, сразу при
   открытии, и немецкий BLS ждал в общей очереди с японским MEXT (45 МБ). Теперь первыми идут BLS, USDA и мелкие файлы;
   остальные скачиваются как прежде, а распаковка и разбор — по одному, после первых и после первого кадра. */
const FIRST=new Set(['bls','usda','usdaf','kav','kav2','kav3','home','home2','portions','supplements','cooking','recipes']);
const firstWave=[];let line=Promise.resolve(),queued=0,second=false;
const later=typeof setTimeout==='function'?setTimeout:(f=>Promise.resolve().then(f));   // в песочнице проверок таймера нет
const pause=ms=>new Promise(r=>later(r,ms));
const painted=new Promise(r=>{const d=root.document;if(!d||!d.addEventListener||d.readyState!=='loading')return later(r,0);d.addEventListener('DOMContentLoaded',()=>later(r,0),{once:true})});
function heavy(id,fn){
 if(FIRST.has(String(id).replace(/\d+$/,''))||FIRST.has(id)){const p=Promise.resolve().then(fn);firstWave.push(p.catch(()=>{}));return p}
 queued++;
 const p=line.then(async()=>{await painted;await Promise.race([Promise.all(firstWave),pause(4000)]);second=true;await pause(16);return fn()});
 line=p.catch(()=>{}).then(()=>{queued--});
 return p;
}
/* идёт вторая волна: каталог за каталогом; пересборку списка поиска лучше отложить до её конца (catalog.js) */
function busy(){return second&&queued>0}
async function fromSaved(entry,id){
 const raw=await savedBytes(entry);if(!raw)return null;
 try{return await heavy(id||'',async()=>parse(await decode(entry,raw)))}catch(e){await forget(entry.url);return null}
}
/* Русские правки названий поверх каталога (name-fixes.js, решение Астамура 08.12.2026): «обжаренный без жира» → «без масла».
   Файл каталога не меняется — меняется только прочитанная копия, по id продукта. */
function overlay(id,d){
 const fx=root.MealNameFixes;if(!fx||!d)return d;
 if(id==='bls'&&fx.bls&&Array.isArray(d.f))for(const r of d.f)if(fx.bls[r[0]])r[1]=fx.bls[r[0]];
 const ui=fx['uzbek-ingredients'],ic=d.ingredientCatalog;
 if(ui&&ic&&Array.isArray(ic.foods))for(const f of ic.foods)if(ui[f.id]&&f.names)f.names.ru=ui[f.id];
 return d;
}
async function getJson(id){
 if(pending.has(id))return pending.get(id);
 const work=(async()=>{
  const m=await manifest(),selected=edition(id,m.libraries),entry=m.libraries[selected];
  if(!validEntry(entry))throw Error('Библиотека повреждена. Загрузи её снова.');
  const saved=await fromSaved(entry,id);if(saved)return saved;
  try{
   const r=await root.fetch(entry.url,{cache:'force-cache',credentials:'omit',mode:'cors'});
   if(!r.ok)throw Error('Библиотека недоступна');
   const raw=new Uint8Array(await r.arrayBuffer());
   return await heavy(id,async()=>parse(await decode(entry,raw)));
  }catch(e){
   /* сеть не отдала новую версию — прежняя скачанная версия той же библиотеки, если есть */
   const saved=(await readIndex()).libraries,old=saved[selected];
   if(old&&old.url!==entry.url){const previous=await fromSaved(old);if(previous)return previous}
   /* и прежние издания: сначала скачанные, потом из сети */
   const older=editions(id).slice(editions(id).indexOf(selected)+1);
   for(const x of older){const previous=saved[x]&&await fromSaved(saved[x]);if(previous)return previous}
   for(const x of older){
    const base=m.libraries[x];if(!validEntry(base))continue;
    const r=await root.fetch(base.url,{cache:'force-cache',credentials:'omit',mode:'cors'});
    if(r.ok)return parse(await decode(base,new Uint8Array(await r.arrayBuffer())));
   }
   throw e;
  }
 })().then(d=>overlay(id,d));
 pending.set(id,work);
 /* Meal 33.1: разобранный файл отдаётся модулю каталога и дальше в памяти не держится (полная MEXT — 45 МБ JSON).
    Одновременные запросы ждут одну загрузку; повторный запрос (кнопка «Повторить», включение каталога) читает файл заново. */
 try{const data=await work;pending.delete(id);return data}catch(e){pending.delete(id);throw e}
}
/* ── скачивание для работы без интернета ── */
function librariesOf(catalog){return (CATALOGS[catalog]||[]).slice()}
/* состояние каталога: none — не скачан; saved — скачан; update — скачана прежняя версия; size — байт на устройстве */
async function status(catalog,live){
 const ids=librariesOf(catalog);if(!ids.length||!available())return {state:'none',size:0,downloadable:!!ids.length&&available()};
 const saved=(await readIndex()).libraries;let size=0,all=true,outdated=false;
 for(const id of ids){
  if(id==='cofid'&&live&&!included(id,live.libraries))return {state:'none',size:0,downloadable:false};
  if(id==='usdaf'&&!included(id,live?live.libraries:saved))continue;
  const next=edition(id,live?live.libraries:saved),e=saved[next]||saved[edition(id,saved)];
  if(!e){if(!(id==='home'&&live&&!live.libraries[id]))all=false;continue}
  size+=e.stored||0;
  if(live&&live.libraries[next]&&live.libraries[next].url!==e.url)outdated=true;
 }
 return {state:!all?'none':outdated?'update':'saved',size:size,downloadable:true};
}
/* читает тело ответа частями, сообщает долю; signal — отмена */
async function readBody(response,expected,onBytes,signal){
 if(!response.body||!response.body.getReader){const b=new Uint8Array(await response.arrayBuffer());onBytes(b.length,b.length);return b}
 const reader=response.body.getReader(),parts=[];let got=0;
 const total=parseInt(response.headers.get('content-length')||'',10)||expected;
 try{for(;;){if(signal&&signal.aborted)throw new DOMException('Отменено','AbortError');const r=await reader.read();if(r.done)break;parts.push(r.value);got+=r.value.length;onBytes(got,Math.max(total,got))}}
 catch(e){try{await reader.cancel()}catch(x){}throw e}
 const out=new Uint8Array(got);let at=0;for(const p of parts){out.set(p,at);at+=p.length}return out;
}
/* Всё скачивается и проверяется в памяти; на устройство пишется только целиком проверенный каталог.
   Отмена или ошибка до записи ничего не оставляют. onProgress(0..1). */
async function download(catalog,onProgress,signal){
 const ids=librariesOf(catalog);if(!ids.length)throw Error('Этот каталог уже на устройстве');
 if(!available())throw Error('Это устройство не даёт сохранять каталоги');
 const m=await liveManifest(),entries=ids.filter(id=>included(id,m.libraries)).map(id=>edition(id,m.libraries)).map(id=>[id,m.libraries[id]]);
 if(entries.some(([,e])=>!validEntry(e)))throw Error('Библиотека повреждена. Загрузи её снова.');
 const weight=entries.reduce((s,[,e])=>s+e.bytes,0),share={};
 const tell=()=>{if(onProgress)onProgress(entries.reduce((s,[id,e])=>s+e.bytes*(share[id]||0),0)/weight)};
 const ready=[];
 for(const [id,e] of entries){
  if(signal&&signal.aborted)throw new DOMException('Отменено','AbortError');
  const have=await savedBytes(e);
  if(have){try{await decode(e,have);ready.push([id,e,have,false]);share[id]=1;tell();continue}catch(x){}}
  const r=await root.fetch(e.url,{cache:'no-store',credentials:'omit',mode:'cors',signal:signal});
  if(!r.ok)throw Error('Библиотека недоступна');
  const raw=await readBody(r,e.encoding==='json'?e.bytes:0,(got,total)=>{share[id]=total?Math.min(.99,got/total):0;tell()},signal);
  await decode(e,raw);share[id]=1;tell();ready.push([id,e,raw,true]);
 }
 if(signal&&signal.aborted)throw new DOMException('Отменено','AbortError');
 await locked(async()=>{
  const c=await store(),index=await readIndex();
  for(const [id,e,raw,fresh] of ready){
   if(fresh)await c.put(e.url,new Response(raw,{headers:{'content-type':'application/octet-stream'}}));
   const before=index.libraries[id];
   index.libraries[id]={version:e.version,url:e.url,encoding:e.encoding,bytes:e.bytes,sha256:e.sha256,stored:raw.length,saved:new Date().toISOString()};
   if(before&&before.url!==e.url)await c.delete(before.url);
  }
  await writeIndex(index);
 });
 try{if(root.navigator&&root.navigator.storage&&root.navigator.storage.persist)root.navigator.storage.persist()}catch(e){}
 return status(catalog,m);
}
/* убрать скачанное: библиотеки каталога удаляются с устройства, поиск по ним дальше — из сети */
async function remove(catalog){
 const ids=librariesOf(catalog).flatMap(editions);if(!ids.length||!available())return;   // со всеми изданиями: скачанное лежит под именем издания
 await locked(async()=>{
  const c=await store(),index=await readIndex();
  for(const id of ids){const e=index.libraries[id];if(e){await c.delete(e.url);delete index.libraries[id]}}
  if(Object.keys(index.libraries).length)await writeIndex(index);else await c.delete(INDEX);
 });
}
root.HappyFoodLibraries={getJson,manifest,manifestURL,busy,offline:{catalogs:Object.keys(CATALOGS),librariesOf,available,status,download,remove,liveManifest,store:STORE}};
})(globalThis);
