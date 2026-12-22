/* Happy: общий модуль хранения и обмена для Day, Meal и Sport.
 *
 * Приложение только называет свои документы. Документ — набор записей; у записи есть номер (id),
 * время правки (rev) и значение. Правила одни на всех:
 *  - записывать можно только после входа; запись сразу ложится на устройство, в область своего аккаунта;
 *  - в облако документ уходит зашифрованным на устройстве (AES-GCM, личный ключ аккаунта);
 *  - запись в облако условная: если документ за это время поменяло другое устройство, модуль читает его
 *    заново, сводит и повторяет — чужая свежая правка не затирается;
 *  - правки сводятся по записям: разные записи остаются обе, у одной и той же побеждает поздняя;
 *    удаление — тоже правка, поэтому удалённое не возвращается;
 *  - приложение пишет только свои документы, документы соседей только читает;
 *  - сосед видит только витрину — документы из списка PUBLIC ниже; остальное приложение хранит для себя;
 *  - общий документ (замеры тела, профиль, свитчи связи) пишут несколько приложений: он назван в PUBLIC поимённо;
 *  - у документа есть номер формата. Версия приложения, которая видит номер новее своего, этот документ
 *    не читает и не пишет и говорит открыть последнюю версию: старое не затирает то, чего не понимает;
 *  - другая вкладка получает запись сразу, без сообщений.
 *
 * На модуле работают Sport с выпуска 42, Day с выпуска 59 и Meal с выпуска 32.
 * — Claude · 14.11.2026 */
(function(root){
'use strict';
const FORMAT='happy-store',ROW_VERSION=2,MANAGED_ROW=3,APPS=['day','meal','sport'],NAME=/^[a-z][a-z0-9_]{0,31}$/;
const CIPHER_LIMIT=2900000;   // предел шифра одного документа, байт: в таблице облака помещается с запасом
/* Витрина: что приложения показывают друг другу. Значение — кто пишет документ. Документ, которого здесь нет,
   сосед назвать не может: это внутреннее дело приложения, и оно меняет его свободно. Общий документ пишут несколько
   приложений; живёт он в строке одного из них (в таблице облака приложений только три). Формат каждого документа
   витрины читает и пишет один файл в shared/, одинаковый во всех текущих выпусках. */
const PUBLIC={
 'sport/summary':['sport'],             // прошедшие тренировки — shared/happy-sport-summary.js
 'sport/plans':['sport'],               // плановые тренировки — shared/happy-sport-summary.js
 'sport/body':['day','meal','sport'],   // замеры тела, общий — shared/happy-measurements.js
 'sport/profile':['day','meal','sport'],// личные данные профиля (дата рождения, рост, пол, единицы, фото), общий — shared/happy-person.js
 'day/pairs':['day','meal','sport'],    // свитчи связи приложений, общий — shared/happy-app-links.js
 'day/feed':['day'],                    // записи журнала Day для соседей (21.12.2026) — shared/happy-journal.js
 /* нажатия на счётчики еды: лежат у приложения, где нажали; число на счётчике — одно на три приложения, поэтому
    читают и убирают нажатия все три — shared/happy-food.js */
 'day/foodtaps':['day','meal','sport'],
 'meal/foodtaps':['day','meal','sport'],
 'sport/foodtaps':['day','meal','sport'],
 'meal/summary':['meal'],               // съедено по дням — shared/happy-food.js
 'meal/foods':['meal']                  // счётчики еды из продуктов Meal — shared/happy-food.js
};
const NEWER='Записано более новой версией приложения. Открой последнюю версию.';
const formatOf=n=>Number.isSafeInteger(n)&&n>0?n:1;

const object=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const copy=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x));
const stable=x=>JSON.stringify(x,(_,v)=>object(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const order=(a,b)=>a<b?-1:a>b?1:0;
function fail(code,message){const e=Error(message);e.code=code;return e}
function b64(u8){let s='';for(let i=0;i<u8.length;i+=0x8000)s+=String.fromCharCode.apply(null,u8.subarray(i,i+0x8000));return btoa(s)}
function unb64(t){const s=atob(t),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u}
const utf=t=>new TextEncoder().encode(t);
const randomId=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>b.toString(16).padStart(2,'0')).join('');

/* ── Запись и сведение ─────────────────────────────────────────────────────────────────────────── */
function validId(id){return typeof id==='string'&&id.length>0&&id.length<=200}
function valid(r){
 return object(r)&&validId(r.id)&&Number.isSafeInteger(r.rev)&&r.rev>0&&typeof r.writer==='string'&&r.writer.length<=80&&
  (r.deleted===true?!Object.hasOwn(r,'value'):r.deleted===undefined&&r.value!==undefined);
}
const clean=r=>r.deleted?{id:r.id,rev:r.rev,writer:r.writer,deleted:true}:{id:r.id,rev:r.rev,writer:r.writer,value:r.value};
/* Какая из двух правок одной записи остаётся: поздняя; при равном времени — удаление, затем по автору и значению,
   чтобы на всех устройствах выбор был одинаковым. */
function compare(a,b){return a.rev-b.rev||Number(!!a.deleted)-Number(!!b.deleted)||order(a.writer,b.writer)||order(stable(a.value),stable(b.value))}
/* Служебная отметка документа на устройстве: iv — с какой копией облака он уже сведён; dirty — есть неотправленное;
   seq — счётчик своих записей, по нему видно, не появилось ли новое, пока шла отправка; format — самый новый номер
   формата, которым этот документ писали (нет — первый). Номер только растёт. met — устройство уже сверялось с облаком
   по этому документу (даже если в облаке его не оказалось). */
function nextMeta(old,o,won){
 const m=Object.assign({iv:null,dirty:false,seq:0},old);
 if(o.local&&won){m.seq++;m.dirty=true}
 if(o.format>formatOf(m.format)){m.format=o.format;if(o.local){m.seq++;m.dirty=true}}
 if(Object.hasOwn(o,'iv'))m.iv=o.iv;
 if(o.met)m.met=true;
 if(o.settle!==undefined&&m.seq===o.settle)m.dirty=false;
 return m;
}
/* Места в списке. Список приложение хранит по записям; у записи списка есть место — число i, записи читаются по
   возрастанию i, при равных — по ключу. Место ставится один раз и не меняется, пока запись не переставили: вставка и
   удаление не трогают соседей. Иначе правка одной записи переписывала бы соседние — и затирала бы то, что с ними в это
   время сделало другое устройство, и возвращала бы удалённое им.
   keys — ключи записей в нынешнем порядке; was — их прежние места (нет места — запись новая). Возвращает места:
   записям, которые уже стоят по порядку, — прежние; новым и переставленным — между соседями (в конец: +1). */
function place(keys,was){
 const n=keys.length,old=keys.map((_,x)=>typeof (was&&was[x])==='number'&&Number.isFinite(was[x])?was[x]:null);
 const before=(a,b,x,y)=>a<b||(a===b&&keys[x]<keys[y]);
 const tails=[],back=new Array(n).fill(-1);          // самая длинная цепочка записей, уже стоящих по порядку
 for(let x=0;x<n;x++){
  if(old[x]===null)continue;
  let lo=0,hi=tails.length;
  while(lo<hi){const mid=(lo+hi)>>1;if(before(old[tails[mid]],old[x],tails[mid],x))lo=mid+1;else hi=mid}
  back[x]=lo?tails[lo-1]:-1;tails[lo]=x;
 }
 const keep=new Set();for(let x=tails.length?tails[tails.length-1]:-1;x>=0;x=back[x])keep.add(x);
 const out=new Array(n);
 for(let x=0;x<n;){
  if(keep.has(x)){out[x]=old[x];x++;continue}
  let end=x;while(end<n&&!keep.has(end))end++;
  const lo=x>0?out[x-1]:null,hi=end<n?old[end]:null,m=end-x;
  for(let j=0;j<m;j++)out[x+j]=lo===null&&hi===null?j:hi===null?Math.floor(lo)+1+j:lo===null?Math.ceil(hi)-m+j:lo+(hi-lo)*(j+1)/(m+1);
  x=end;
 }
 /* между соседями не осталось чисел (места совпали или кончилась точность) — нумеруем список заново */
 for(let x=1;x<n;x++)if(!before(out[x-1],out[x],x-1,x))return keys.map((_,i)=>i);
 return out;
}
const model={valid,validId,clean,compare,nextMeta,stable,copy,place};

/* ── Хранилище на устройстве: IndexedDB, одна база на три приложения ───────────────────────────────
   Область документа — [аккаунт, приложение, документ]. */
/* До добровольного перехода формат записей прежний. У управляемого аккаунта в sealed лежит
   один шифротекст на документ (включая идентификаторы записей). В meta остаются только
   отметки обмена. Версия базы 2 не пускает старые клиенты, пишущие без проверки ключа. */
function idbBackend(factory,name,managed){
 const idb=factory||root.indexedDB;let opening;const pendingWrites=new Map();
 const storageError=e=>fail(e?.name==='QuotaExceededError'?'full':'storage',e?.message||'Не удалось сохранить на устройстве');
 const keyChanged=()=>fail('key_changed','Ключ аккаунта обновлён. Подключись к сети и повтори открытие.');
 const range=scope=>root.IDBKeyRange.bound(scope,scope.concat([[]]));
 function open(){
  if(!opening)opening=new Promise((resolve,reject)=>{
   if(!idb){reject(fail('storage','Хранилище на устройстве недоступно'));return}
   let blocked=false;
   const r=managed?idb.open(name||'happy',2):idb.open(name||'happy');
   r.onupgradeneeded=()=>{
    const db=r.result;
    for(const store of ['records','meta',...(managed?['sealed']:[])])
     if(!db.objectStoreNames.contains(store))db.createObjectStore(store);
   };
   r.onsuccess=()=>{
    const db=r.result;
    if(blocked){db.close();return}
    db.onversionchange=()=>{db.close();opening=null};db.onclose=()=>{opening=null};resolve(db);
   };
   r.onerror=()=>reject(storageError(r.error));
   r.onblocked=()=>{blocked=true;reject(fail('storage','Закрой другие вкладки Happy и повтори открытие.'))};
  }).catch(e=>{opening=null;throw e});
  return opening;
 }
 // Все проверки владельца и условные изменения выполняются внутри той же транзакции.
 async function transaction(stores,mode,work){
  const db=await open();
  return new Promise((resolve,reject)=>{
   let tx,result,problem;
   try{tx=db.transaction(stores||Array.from(db.objectStoreNames),mode)}catch(e){opening=null;reject(storageError(e));return}
   const abort=e=>{problem=e;tx.abort()};
   work(tx,value=>{result=value},abort);
   tx.oncomplete=()=>resolve(result);
   tx.onabort=()=>reject(problem||storageError(tx.error));
  });
 }
 function withScope(scope,stores,mode,work){
  return transaction(stores,mode,(tx,done,abort)=>{
   if(managed&&scope[0]!==managed.uid){abort(fail('account','Аккаунт изменился'));return}
   const marker=tx.objectStore('meta').get([scope[0]]);
   marker.onsuccess=()=>{
    if(marker.result?.removed){abort(fail('account_removed','Аккаунт удалён.'));return}
    if(!managed&&marker.result?.keyVersion){abort(keyChanged());return}
    work(tx,done,abort);
   };
  });
 }
 async function checkOwner(uid){
  await withScope([uid],['meta'],'readonly',()=>{});
 }
 function plainLoad(scope){
  return withScope(scope,['records','meta'],'readonly',(tx,done)=>{
   const records=tx.objectStore('records').getAll(range(scope)),meta=tx.objectStore('meta').get(scope);
   meta.onsuccess=()=>done({records:records.result,meta:nextMeta(meta.result,{},0)});
  });
 }
 function plainWrite(scope,list,o={}){
  return withScope(scope,['records','meta'],'readwrite',(tx,done)=>{
   const records=tx.objectStore('records'),metas=tx.objectStore('meta'),won=[];let left=list.length;
   const finish=()=>{const read=metas.get(scope);read.onsuccess=()=>{
    const meta=nextMeta(read.result,o,won.length);metas.put(meta,scope);done({won,meta});
   }};
   if(!left)finish();
   for(const given of list){
    const key=scope.concat([given.id]),read=records.get(key);
    read.onsuccess=()=>{
     const old=read.result,r=winner(given,old,o.local);
     if(r){records.put(r,key);won.push(r)}
     if(!--left)finish();
    };
   }
  });
 }
 const aad=scope=>utf(JSON.stringify(['happy-local',2,...scope]));
 async function seal(scope,records){
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(scope)},managed.key,
   await gzip(utf(JSON.stringify(records))));
  return {v:2,iv:b64(iv),data};
 }
 async function unseal(scope,box){
  if(!box)return [];
  if(box.v!==2)throw fail('newer','Обнови приложение, чтобы открыть записи устройства.');
  try{
   const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(box.iv),additionalData:aad(scope)},managed.key,box.data);
   return JSON.parse(new TextDecoder().decode(await gunzip(new Uint8Array(bytes))));
  }catch(e){throw fail('unreadable','Не удалось расшифровать записи на устройстве. Они сохранены.')}
 }
 function readBox(scope){
  return withScope(scope,['sealed','meta'],'readonly',(tx,done)=>{
   const box=tx.objectStore('sealed').get(scope),meta=tx.objectStore('meta').get(scope);
   meta.onsuccess=()=>done({box:box.result,meta:nextMeta(meta.result,{},0)});
  });
 }
 async function sealedLoad(scope){
  await pendingWrites.get(JSON.stringify(scope));
  const {box,meta}=await readBox(scope);return {records:await unseal(scope,box),meta};
 }
 function winner(given,old,local){
  if(local&&old&&old.rev>=given.rev)return {...given,rev:old.rev+1};
  return !old||compare(given,old)>0?given:null;
 }
 function sealedWrite(scope,list,o={}){
  // WebCrypto завершается в произвольном порядке. Две последовательные правки из одной
  // вкладки должны применяться ровно в порядке, в котором их сделал человек.
  const id=JSON.stringify(scope),run=() => commitSealed(scope,list,o);
  const next=(pendingWrites.get(id)||Promise.resolve()).then(run,run);
  pendingWrites.set(id,next);
  const done=()=>{if(pendingWrites.get(id)===next)pendingWrites.delete(id)};
  next.then(done,done);return next;
 }
 async function commitSealed(scope,list,o){
  for(;;){
   let before,after;const won=[];
   if(list.length){
    before=(await readBox(scope)).box;
    const records=new Map((await unseal(scope,before)).map(r=>[r.id,r]));
    for(const given of list){
     const r=winner(given,records.get(given.id),o.local);
     if(r){records.set(r.id,r);won.push(r)}
    }
    if(won.length)after=await seal(scope,[...records.values()]);
   }
   // WebCrypto не удерживает транзакцию IDB. CAS по IV связывает прочитанное состояние
   // с записью шифра и очереди, даже если другую вкладку разбудили во время шифрования.
   const result=await withScope(scope,['sealed','meta'],'readwrite',(tx,done)=>{
    const boxes=tx.objectStore('sealed'),metas=tx.objectStore('meta');
    const finish=()=>{
     if(after)boxes.put(after,scope);
     const read=metas.get(scope);read.onsuccess=()=>{
      const meta=nextMeta(read.result,o,won.length);metas.put(meta,scope);done({won,meta});
     };
    };
    if(!list.length){finish();return}
    const current=boxes.get(scope);
    current.onsuccess=()=>{if(current.result?.iv===before?.iv)finish()};
   });
   if(result)return result;
  }
 }
 async function prepare(){
  const owner=[managed.uid];
  const ready=await withScope(owner,['meta'],'readwrite',(tx,done,abort)=>{
   const metas=tx.objectStore('meta'),read=metas.get(owner);
   read.onsuccess=()=>{
    if(read.result&&read.result.keyVersion!==2){abort(fail('newer','Обнови приложение, чтобы открыть записи устройства.'));return}
    if(!read.result)metas.put({keyVersion:2,ready:false},owner);
    done(read.result?.ready);
   };
  });
  if(ready)return;
  // После отметки ни одна вкладка не может записать открытый текст этого UID.
  // Перечисляются только ключи: имена и значения записей не копируются в meta.
  const scopes=await withScope(owner,['records','meta'],'readonly',(tx,done)=>{
   const found=[],read=tx.objectStore('records').openKeyCursor(range(owner));
   read.onsuccess=()=>{
    const cursor=read.result;if(!cursor){done(found);return}
    const scope=cursor.key.slice(0,3);found.push(scope);cursor.continue(scope.concat([[]]));
   };
  });
  for(const scope of scopes){
   const records=await withScope(scope,['records','meta'],'readonly',(tx,done)=>{
    const read=tx.objectStore('records').getAll(range(scope));read.onsuccess=()=>done(read.result);
   });
   if(!records.length)continue;
   const box=await seal(scope,records);
   await withScope(scope,['records','sealed','meta'],'readwrite',(tx,done)=>{
    const sealed=tx.objectStore('sealed'),existing=sealed.get(scope);
    existing.onsuccess=()=>{
     if(!existing.result)sealed.put(box,scope);
     tx.objectStore('records').delete(range(scope));
    };
   });
  }
  await withScope(owner,['meta'],'readwrite',tx=>tx.objectStore('meta').put({keyVersion:2,ready:true},owner));
 }
 async function pendingScopes(uid){
  return withScope([uid],['meta'],'readonly',(tx,done)=>{
   const found=[],read=tx.objectStore('meta').openCursor(range([uid]));
   read.onsuccess=()=>{
    const cursor=read.result;if(!cursor){done(found);return}
    if(cursor.value.dirty)found.push(cursor.key);
    cursor.continue();
   };
  });
 }
 // Одна транзакция очищает весь UID, включая очередь и отметки первого обмена.
 // Минимальная отметка закрывает уже начатые записи и шифрование в соседних вкладках.
 async function removeLocalAccount(uid){
  if(typeof uid!=='string'||!uid||(managed&&managed.uid!==uid))throw fail('account','Не удалось проверить аккаунт.');
  await transaction(null,'readwrite',tx=>{
   for(const name of ['records','meta','sealed']){
    if(tx.objectStoreNames.contains(name))tx.objectStore(name).delete(range([uid]));
   }
   tx.objectStore('meta').put({keyVersion:2,removed:true},[uid]);
  });
 }
 async function close(){
  if(opening){const db=await opening;db.close();opening=null}
 }
 return {load:managed?sealedLoad:plainLoad,write:managed?sealedWrite:plainWrite,pendingScopes,
  checkOwner,prepare:managed?prepare:null,removeLocalAccount,close};
}
async function removeLocalAccount(o){
 const backend=o.backend||idbBackend(o.indexedDB);
 try{await backend.removeLocalAccount(o.uid)}finally{if(!o.backend)await backend.close()}
}
async function prepareLocal(o){
 const backend=o.backend||idbBackend(o.indexedDB,undefined,{uid:o.uid,key:o.cipherKey});
 try{if(backend.prepare)await backend.prepare()}finally{if(!o.backend)await backend.close()}
}
/* Вкладки одного устройства сообщают друг другу о новых записях. */
function tabChannel(){
 if(root.BroadcastChannel){
  const c=new root.BroadcastChannel('happy-store');
  return {post:m=>c.postMessage(m),listen:fn=>c.addEventListener('message',e=>fn(e.data)),close:()=>c.close()};
 }
 const KEY='happy-store-ping';let handler;
 return {
  post(m){try{root.localStorage.setItem(KEY,JSON.stringify({scope:m.scope,from:m.from,reload:true,n:randomId()}))}catch(e){}},
  listen(fn){handler=e=>{if(e.key===KEY&&e.newValue){try{fn(JSON.parse(e.newValue))}catch(_){}}};root.addEventListener('storage',handler)},
  close(){if(handler)root.removeEventListener('storage',handler)}
 };
}

/* ── Облако: таблица app_sync, одна строка — один документ ──────────────────────────────────────── */
async function gzip(bytes){
 if(!root.CompressionStream)return bytes;
 return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new root.CompressionStream('gzip'))).arrayBuffer());
}
async function gunzip(bytes){
 if(bytes[0]!==31||bytes[1]!==139)return bytes;
 if(!root.DecompressionStream)throw fail('unreadable','Обнови браузер: документ в облаке сжат');
 return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new root.DecompressionStream('gzip'))).arrayBuffer());
}
function cloud(c){   // c: {url,key,fetch,account,app,uid,cipherKey,limit,now}
 const table=c.url+'/rest/v1/app_sync',mine='&user_id=eq.'+encodeURIComponent(c.uid);
 const row=(app,kind)=>mine+'&app=eq.'+app+'&kind=eq.'+kind;
 const managed=c.keyVersion===2,version=managed?MANAGED_ROW:ROW_VERSION;
 const aad=(app,kind,v)=>utf(c.uid+'|'+app+'|'+kind+(v===MANAGED_ROW?'|key:2':''));
 const checkOwner=()=>{if(c.account.current()?.uid!==c.uid)throw fail('account','Аккаунт изменился. Открой приложение снова.')};
 async function rest(method,query,body,prefer,refused){
  checkOwner();const token=await c.account.token(refused);checkOwner();
  const headers={apikey:c.key,Authorization:'Bearer '+token,'Content-Type':'application/json'};if(prefer)headers.Prefer=prefer;
  let r;try{r=await c.fetch(table+query,{method,headers,body:body?JSON.stringify(body):undefined})}catch(e){throw fail('offline','Нет связи с сервером')}
  if(r.status===401&&!refused)return rest(method,query,body,prefer,token);
  if(!r.ok){let j=null;try{j=await r.json()}catch(e){}throw fail(j&&j.code==='HAP01'?'key_changed':'server',(j&&j.message)||('Сервер ответил ошибкой '+r.status))}
  if(r.status===204)return null;
  const text=await r.text();return text?JSON.parse(text):null;
 }
 /* Отметки всех документов аккаунта одним запросом: узнать, что изменилось, ничего не скачивая. */
 async function list(){
  const rows=await rest('GET','?select=app,kind,iv,at'+mine)||[],out=new Map();
  for(const r of rows)out.set(r.app+'/'+r.kind,{iv:r.iv,at:r.at});return out;
 }
 async function fetchRow(app,kind){
  const rows=await rest('GET','?select=v,iv,data,at'+row(app,kind));return rows&&rows[0];
 }
 async function decrypt(r,app,kind,key,legacyMigration=false){
  try{return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(r.iv),additionalData:aad(app,kind,r.v)},key,unb64(r.data)))}
  catch(e){
   if(legacyMigration)throw fail('legacy_password','Для этих записей нужен прежний пароль Happy.');
   throw fail('unreadable','Документ в облаке не удалось расшифровать. Он не заменён.');
  }
 }
 // До согласия сервер ничего не меняет. Одного подлинного шифротекста достаточно,
 // чтобы проверить ключ. На устройство не записываются ни документ, ни результат расшифровки.
 async function verifyLegacyKey(legacyKey){
  const fields=legacyKey?'user_id,app,kind,v,iv,data':'user_id,app,kind,v';
  const rows=await rest('GET','?select='+fields+'&v=eq.2'+mine+'&order=app,kind&limit=1');
  checkOwner();
  if(!Array.isArray(rows))throw fail('server','Не удалось проверить записи аккаунта.');
  if(!rows.length)return {verified:false,empty:true};
  const r=rows[0];
  if(r.user_id!==c.uid||r.v!==ROW_VERSION||!APPS.includes(r.app)||!NAME.test(r.kind))
   throw fail('unreadable','Не удалось проверить документ аккаунта.');
  if(!legacyKey)throw fail('legacy_password','Для этих записей нужен прежний пароль Happy.');
  const proof=await decrypt(r,r.app,r.kind,legacyKey,true);
  proof.fill(0);checkOwner();
  return {verified:true};
 }
 async function get(app,kind){
  const r=await fetchRow(app,kind);if(!r)return null;
  if(r.v===MANAGED_ROW&&!managed)throw fail('key_changed','Для этого аккаунта обновился ключ.');
  if(r.v!==version)throw fail('unreadable','В облаке лежит документ другого формата. Он не заменён.');
  const bytes=await decrypt(r,app,kind,c.cipherKey);
  let d;try{d=JSON.parse(new TextDecoder().decode(await gunzip(bytes)))}catch(e){if(e.code)throw e;throw fail('unreadable','Документ в облаке повреждён. Он не заменён.')}
  const ids=new Set();
  if(!object(d)||d.f!==FORMAT||d.v!==1||d.owner!==c.uid||d.app!==app||d.doc!==kind||!Array.isArray(d.records)||
   (d.schema!==undefined&&formatOf(d.schema)!==d.schema)||
   !d.records.every(x=>valid(x)&&!ids.has(x.id)&&ids.add(x.id)))throw fail('unreadable','Документ в облаке другого формата или чужой. Он не заменён.');
  return {iv:r.iv,at:r.at,schema:formatOf(d.schema),records:d.records.map(clean)};
 }
 /* Условная запись. expected — копия облака, с которой документ уже сведён; null — строки ещё нет.
    Возвращает отметку новой копии или null, если строку за это время поменяли. */
 async function put(app,kind,records,expected,schema){
  if(app!==c.app&&!(PUBLIC[app+'/'+kind]||[]).includes(c.app))throw fail('foreign','Приложение пишет только свои документы');
  return putRecords(app,kind,records,expected,schema);
 }
 async function putRecords(app,kind,records,expected,schema){
  const plain=utf(JSON.stringify({f:FORMAT,v:1,owner:c.uid,app,doc:kind,schema:formatOf(schema),records}));
  return writeCiphertext(app,kind,await gzip(plain),expected);
 }
 async function writeCiphertext(app,kind,bytes,expected){
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const data=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(app,kind,version)},c.cipherKey,bytes));
  if(data.length>c.limit)throw fail('large','Документ больше предела облака. Записи на устройстве сохранены.');
  const next={user_id:c.uid,app,kind,v:version,iv:b64(iv),data:b64(data),at:Math.max(c.now(),((expected&&expected.at)||0)+1)};
  const result=expected
   ?await rest('PATCH','?iv=eq.'+encodeURIComponent(expected.iv)+row(app,kind),next,'return=representation')
   :await rest('POST','?on_conflict=user_id,app,kind',next,'resolution=ignore-duplicates,return=representation');
  return result&&result.length?{iv:next.iv,at:next.at}:null;
 }
 // Массовый перенос не выдаёт приложению содержимое соседних документов. Локальные записи
 // и очередь остаются на месте. Строка v3 с новым IV сама служит отметкой завершённого шага.
 async function migrate(legacyKey,backend){
  for(;;){
   const heads=await rest('GET','?select=app,kind,iv,at&v=eq.2'+mine+'&limit=16');
   if(!Array.isArray(heads))throw fail('server','Не удалось прочитать список записей для переноса');
   if(!heads.length)break;
   if(!legacyKey)throw fail('legacy_password','Для этих записей нужен прежний пароль Happy.');
   let progress=false;
   for(const {app,kind} of heads){
    if(!APPS.includes(app)||!NAME.test(kind))throw fail('unreadable','Неизвестный документ в аккаунте');
    const r=await fetchRow(app,kind);
    if(!r||r.v===MANAGED_ROW){progress=true;continue}
    if(r.v!==ROW_VERSION)throw fail('unreadable','Неизвестная версия шифрования');
    const bytes=await decrypt(r,app,kind,legacyKey,true);
    const saved=await writeCiphertext(app,kind,bytes,r);
    if(saved||(await fetchRow(app,kind))?.v===MANAGED_ROW)progress=true;
   }
   if(!progress)throw fail('retry','Записи меняются на другом устройстве. Продолжи переход ещё раз.');
  }
  // Очереди трёх приложений лежат в одной базе. Включаем незагруженные записи
  // этого устройства в переход, даже если приложение-владелец сейчас закрыто.
  for(const scope of await backend.pendingScopes(c.uid)){
   const [uid,app,kind]=scope;
   if(uid!==c.uid||!APPS.includes(app)||!NAME.test(kind))throw fail('storage','Неизвестный документ на устройстве');
   const local=await backend.load(scope);if(!local.meta.dirty)continue;
   const remote=await get(app,kind),schema=formatOf(local.meta.format);
   if(remote&&remote.schema!==schema)throw fail('newer','Разные форматы записей на устройстве и в облаке. Заверши обмен в последней версии приложения.');
   const records=new Map((remote?.records||[]).map(r=>[r.id,r]));
   for(const r of local.records){
    if(!valid(r))throw fail('storage','Не удалось прочитать запись на устройстве');
    const other=records.get(r.id);
    if(!other||compare(r,other)>0)records.set(r.id,r);
   }
   const merged=[...records.values()],stored=await putRecords(app,kind,merged,remote,schema);
   if(!stored)throw fail('retry','Записи изменились на другом устройстве. Продолжи переход ещё раз.');
   // При одновременной правке seq уже другой: транзакция оставит новую запись в очереди.
   await backend.write(scope,merged,{iv:stored.iv,settle:local.meta.seq});
  }
 }
 return {list,get,put,migrate,verifyLegacyKey};
}

function accountCloud(o){
 const uid=o.account.current()?.uid;
 if(!uid)throw fail('account','Не удалось проверить вход в аккаунт.');
 return cloud({uid,account:o.account,cipherKey:o.cipherKey,keyVersion:o.keyVersion,
  url:o.url||root.HappyAccount.CLOUD.url,key:o.key||root.HappyAccount.CLOUD.key,
  fetch:o.fetch||((...a)=>root.fetch(...a)),limit:CIPHER_LIMIT,now:Date.now});
}
async function verifyLegacyKey(o){
 return accountCloud(o).verifyLegacyKey(o.legacyKey);
}
async function migrateAccount(o){
 if(o.keyVersion!==2||!o.cipherKey)throw fail('account','Для переноса нужен ключ аккаунта.');
 const transport=accountCloud(o);
 const backend=o.backend||idbBackend(o.indexedDB);
 try{await transport.migrate(o.legacyKey,backend)}finally{if(!o.backend)await backend.close()}
}

/* ── Хранилище приложения ──────────────────────────────────────────────────────────────────────────
   open({app, account, own:[названия своих документов], reads:{сосед:[названия]}, shared:{сосед:[названия]},
         formats:{'приложение/название': номер формата, который понимает эта версия}})
   firstSync: мс — сколько ждать первого обмена с облаком на устройстве, где у аккаунта ещё нет записей.
   doc(название) — свой документ: get, all, put, remove, putMany, subscribe.
   neighbor(приложение, название) — документ соседа, только чтение: get, all, subscribe.
   shared(приложение, название) — общий документ в строке соседа: чтение и запись, как у своего.
   Сосед называет только документы витрины (PUBLIC); писать чужой может, только если назван там автором. */
async function open(options){
 const o=options||{},app=o.app,account=o.account;
 if(!APPS.includes(app))throw Error('Неизвестное приложение: '+app);
 if(!account)throw Error('Нужен общий вход (HappyAccount)');
 const who=account.current(),uid=who?who.uid:null,cipherKey=account.cipherKey();
 const managed=who?.keyVersion===2;
 const backend=o.backend||idbBackend(o.indexedDB,undefined,managed?{uid,key:cipherKey}:null);
 try{
  if(managed&&backend.prepare)await backend.prepare();
  else if(uid&&backend.checkOwner)await backend.checkOwner(uid);
 }catch(e){
  if(!o.backend)await backend.close().catch(()=>{});
  if(e.code==='key_changed'&&account.refreshKey&&await account.refreshKey()&&account.current()?.uid===uid)
   return open(options);
  throw e;
 }
 if((account.current()?.uid||null)!==uid||account.cipherKey()!==cipherKey){
  if(!o.backend)await backend.close();
  throw fail('account','Аккаунт изменился. Открой приложение снова.');
 }
 const channel=o.channel||tabChannel(),now=o.now||Date.now;
 const events=o.events||root,auto=o.auto!==false,tab=randomId(),docs=new Map();
 const transport=uid?cloud({url:o.url||root.HappyAccount.CLOUD.url,key:o.key||root.HappyAccount.CLOUD.key,fetch:o.fetch||((...a)=>root.fetch(...a)),
  account,app,uid,cipherKey,keyVersion:who.keyVersion,limit:o.limit||CIPHER_LIMIT,now}):null;
 let closed=false,busy=null,again=false,timer=null,ticker=null,status={state:uid?'cloud':'signin',detail:''};
 const statusListeners=new Set(),closeListeners=new Set(),cleanups=[];

 /* own — этот документ здесь пишут: свой или общий. */
 function declare(a,name,own){
  if(!APPS.includes(a)||!NAME.test(String(name)))throw Error('Недопустимое название документа: '+a+'/'+name);
  const key=a+'/'+name;if(docs.has(key))throw Error('Документ назван дважды: '+key);
  if(a!==app){
   const writers=PUBLIC[key];
   if(!writers)throw Error('Документ соседа не для чтения: '+key);
   if(own&&!writers.includes(app))throw Error('Документ соседа не общий: '+key);
  }
  const format=o.formats&&Object.hasOwn(o.formats,key)?o.formats[key]:1;
  if(formatOf(format)!==format)throw Error('Недопустимый номер формата: '+key);
  docs.set(key,{app:a,name,own,format,newer:false,scope:[uid,a,name],records:new Map(),meta:nextMeta(null,{},0),maxRev:0,saving:new Set(),subs:new Set()});
 }
 for(const name of o.own||[])declare(app,name,true);
 for(const a of Object.keys(o.reads||{})){if(a===app)throw Error('Свои документы называются в own');for(const name of o.reads[a])declare(a,name,false)}
 for(const a of Object.keys(o.shared||{})){if(a===app)throw Error('Свои документы называются в own');for(const name of o.shared[a])declare(a,name,true)}
 for(const key of Object.keys(o.formats||{}))if(!docs.has(key))throw Error('Номер формата у неназванного документа: '+key);

 const guard=()=>{if(closed)throw fail('account','Аккаунт изменился. Открой приложение снова.')};
 const snapshot=()=>Object.assign({},status,{newer:[...docs.values()].filter(d=>d.newer).map(d=>d.app+'/'+d.name)});
 function tell(){const s=snapshot();for(const fn of [...statusListeners]){try{fn(s)}catch(e){}}}
 function setStatus(state,detail){
  if(status.state===state&&status.detail===(detail||''))return;
  status={state,detail:detail||''};tell();
 }
 const unsent=()=>[...docs.values()].some(d=>d.own&&!d.newer&&d.meta.dirty);
 /* Номер формата. Документ записан более новой версией — эта версия его не читает и не пишет. */
 function relock(d){
  const newer=formatOf(d.meta.format)>d.format;if(newer===d.newer)return newer;
  d.newer=newer;notify(d,[...d.records.keys()],'format');tell();return newer;
 }
 async function seeFormat(d,n){   // номер формата, которым документ записан в облаке
  if(n>formatOf(d.meta.format)){const r=await backend.write(d.scope,[],{format:n});guard();adoptMeta(d,r.meta);announce(d,[],r.meta)}
  return relock(d);
 }
 function restStatus(){if(!uid)setStatus('signin');else if(unsent()){if(status.state!=='offline'&&status.state!=='error')setStatus('saving')}else setStatus('cloud')}
 function notify(d,ids,origin){for(const fn of [...d.subs]){try{fn({ids,origin})}catch(e){}}}
 function adoptMeta(d,m){if(m&&m.seq>=d.meta.seq)d.meta=m}
 function take(d,list){   // принять в память записи, которые новее имеющихся
  const ids=[];
  for(const r of list){if(!valid(r))continue;if(r.rev>d.maxRev)d.maxRev=r.rev;const cur=d.records.get(r.id);if(!cur||compare(r,cur)>0){d.records.set(r.id,r);ids.push(r.id)}}
  return ids;
 }
 async function load(d){
  /* Пока устройство читалось, человек мог записать ещё. Прочитанное этого не знает, поэтому записи, появившиеся
     в памяти за время чтения или ещё не дошедшие до устройства, остаются, если они новее прочитанных. */
  const before=new Map(d.records),s=await backend.load(d.scope),next=new Map(),ids=[];guard();
  for(const r of s.records){next.set(r.id,r);if(r.rev>d.maxRev)d.maxRev=r.rev}
  for(const [id,r] of d.records)if((before.get(id)!==r||d.saving.has(r))&&(!next.has(id)||compare(r,next.get(id))>0))next.set(id,r);
  for(const [id,r] of next){const old=d.records.get(id);if(!old||compare(r,old)!==0)ids.push(id)}
  for(const id of d.records.keys())if(!next.has(id))ids.push(id);
  d.records=next;adoptMeta(d,s.meta);relock(d);return ids;
 }
 function announce(d,won,meta){
  try{channel.post(managed||won.length>200?{scope:d.scope,from:tab,reload:true}:{scope:d.scope,from:tab,records:won,meta})}catch(e){}
 }

 /* Запись своего документа: сразу в память и на устройство, потом в очередь на облако. */
 async function write(d,list){
  guard();if(!uid)throw fail('signin','Войди в аккаунт Happy, чтобы записывать');
  if(d.newer)throw fail('newer',NEWER);
  const rev=Math.max(now(),d.maxRev+1),batch=new Map();
  for(const x of list){
   if(!object(x)||!validId(x.id))throw fail('value','У записи нет номера');
   const cur=d.records.get(x.id);
   if(x.deleted){if(cur&&!cur.deleted)batch.set(x.id,{id:x.id,rev,writer:tab,deleted:true});else batch.delete(x.id);continue}
   const value=copy(x.value);if(value===undefined)throw fail('value','У записи нет значения');
   if(cur&&!cur.deleted&&stable(cur.value)===stable(value))batch.delete(x.id);else batch.set(x.id,{id:x.id,rev,writer:tab,value});
  }
  if(!batch.size)return;
  const records=[...batch.values()],ids=records.map(r=>r.id);
  d.maxRev=rev;for(const r of records){d.records.set(r.id,r);d.saving.add(r)}
  notify(d,ids,'local');
  let result;
  try{result=await backend.write(d.scope,records,{local:true})}
  catch(e){
   for(const r of records)d.saving.delete(r);
   if(e.code==='account_removed'){close();throw e}
   try{await load(d)}catch(_){}notify(d,ids,'local');setStatus('error',e.code==='full'?'нет места на устройстве':'');throw e;
  }
  for(const r of records)d.saving.delete(r);
  guard();
  for(const r of result.won){if(r.rev>d.maxRev)d.maxRev=r.rev;const cur=d.records.get(r.id);if(!cur||compare(r,cur)>=0)d.records.set(r.id,r)}
  adoptMeta(d,result.meta);announce(d,result.won,result.meta);
  if(!closed){if(status.state!=='offline')setStatus('saving');queue()}
 }
 const reader=d=>({
  get(id){if(closed||d.newer)return undefined;const r=d.records.get(id);return r&&!r.deleted?copy(r.value):undefined},
  all(){const out=[];if(closed||d.newer)return out;for(const r of d.records.values())if(!r.deleted)out.push({id:r.id,value:copy(r.value),at:r.rev});return out.sort((a,b)=>order(a.id,b.id))},
  subscribe(fn){d.subs.add(fn);return ()=>d.subs.delete(fn)},
  get newer(){return d.newer}
 });
 const writer=d=>Object.assign(reader(d),{put:(id,value)=>write(d,[{id,value}]),remove:id=>write(d,[{id,deleted:true}]),putMany:list=>write(d,list)});
 /* kind: 'own' — свой документ; 'shared' — общий в строке соседа (пишется); 'neighbor' — любой названный документ соседа (чтение). */
 function find(a,name,kind){
  const d=docs.get(a+'/'+name);
  if(kind==='own'?!d:kind==='shared'?(!d||a===app||!d.own):(!d||a===app))
   throw Error((kind==='own'?'Свой документ не назван: ':kind==='shared'?'Общий документ не назван: ':'Документ соседа не назван: ')+a+'/'+name);
  return d;
 }

 /* Сообщение от другой вкладки этого устройства. */
 channel.listen(m=>{
  if(closed||!uid||!m||m.from===tab||!Array.isArray(m.scope)||m.scope[0]!==uid)return;
  const d=docs.get(m.scope[1]+'/'+m.scope[2]);if(!d)return;
  if(m.reload){load(d).then(ids=>{if(closed)return;if(ids.length)notify(d,ids,'tab');restStatus();if(d.own&&d.meta.dirty)queue()}).catch(()=>{});return}
  const ids=take(d,Array.isArray(m.records)?m.records:[]);adoptMeta(d,m.meta);
  if(relock(d))return;
  if(ids.length)notify(d,ids,'tab');restStatus();if(d.own&&d.meta.dirty)queue();
 });

 /* Свести записи из облака с записями на устройстве. */
 async function merge(d,remote){
  for(const r of remote.records)if(r.rev>d.maxRev)d.maxRev=r.rev;
  const better=remote.records.filter(r=>{const cur=d.records.get(r.id);return !cur||compare(r,cur)>0});
  const result=await backend.write(d.scope,better,{iv:remote.iv});guard();
  const ids=take(d,result.won);adoptMeta(d,result.meta);announce(d,result.won,result.meta);
  if(ids.length)notify(d,ids,'cloud');
 }
 function ahead(d,remote){
  if(d.records.size>remote.records.length)return true;
  const map=new Map(remote.records.map(r=>[r.id,r]));
  for(const r of d.records.values()){const other=map.get(r.id);if(!other||compare(r,other)>0)return true}
  return false;
 }
 async function syncDoc(d,head){
  let copyInCloud=head||null,fetched=null;
  for(let attempt=0;attempt<4;attempt++){
   guard();
   if(d.newer)return;   // записан более новой версией: не сводим и не отправляем, его обменяет новая версия
   if(copyInCloud&&copyInCloud.iv!==d.meta.iv){
    if(!fetched||fetched.iv!==copyInCloud.iv){fetched=await transport.get(d.app,d.name);guard()}
    if(fetched){if(await seeFormat(d,fetched.schema))return;copyInCloud={iv:fetched.iv,at:fetched.at};await merge(d,fetched)}else copyInCloud=null;
   }
   if(!copyInCloud&&d.meta.iv!==null){const r=await backend.write(d.scope,[],{iv:null});guard();adoptMeta(d,r.meta)}
   if(!d.own)return;
   const need=copyInCloud?(d.meta.dirty||(!!fetched&&fetched.iv===copyInCloud.iv&&ahead(d,fetched))):(d.meta.dirty||d.records.size>0);
   if(!need)return;
   const seq=d.meta.seq,records=[...d.records.values()].sort((a,b)=>order(a.id,b.id));
   const stored=await transport.put(d.app,d.name,records,copyInCloud,Math.max(d.format,formatOf(d.meta.format)));guard();
   if(stored){
    const r=await backend.write(d.scope,[],{iv:stored.iv,settle:seq});guard();adoptMeta(d,r.meta);announce(d,[],r.meta);
    if(!d.meta.dirty)return;
    const ids=await load(d);guard();if(ids.length)notify(d,ids,'tab');   // пока шла отправка, появилась новая запись — отправим и её
    copyInCloud=stored;fetched=null;continue;
   }
   fetched=await transport.get(d.app,d.name);guard();copyInCloud=fetched?{iv:fetched.iv,at:fetched.at}:null;   // строку поменяло другое устройство
   if(fetched&&await seeFormat(d,fetched.schema))return;
  }
  throw fail('retry','Документ меняется на другом устройстве, повторяем обмен');
 }
 /* Один проход обмена по всем документам. true — всё своё подтверждено облаком. */
 function sync(){
  if(closed||!uid)return Promise.resolve(false);
  if(busy){again=true;return busy}
  const run=busy=(async()=>{
   let problem=null;
   try{
    if(unsent()&&status.state!=='offline')setStatus('saving');
    const heads=await transport.list();guard();
    const results=await Promise.allSettled([...docs.values()].map(d=>syncDoc(d,heads.get(d.app+'/'+d.name))));
    for(const r of results)if(r.status==='rejected'&&(!problem||problem.code==='retry'))problem=r.reason;
   }catch(e){problem=e}
   if(closed)return false;
   if(problem?.code==='key_changed'&&account.refreshKey){
    try{await account.refreshKey()}catch(e){problem=e}
    if(closed)return false;
   }
   if(problem&&problem.code==='retry'){again=true;setStatus('saving');return false}
   if(problem){setStatus(problem.code==='offline'?'offline':'error',problem.code==='offline'?'':problem.message);return false}
   /* обмен прошёл: устройство сверилось с облаком по каждому документу — в следующий раз приложение его не ждёт */
   for(const d of docs.values())if(!d.meta.met){try{const r=await backend.write(d.scope,[],{met:true});if(closed)return false;adoptMeta(d,r.meta);announce(d,[],r.meta)}catch(e){}}
   if(unsent()){again=true;setStatus('saving');return false}
   setStatus('cloud');return true;
  })();
  const done=()=>{if(busy===run)busy=null;if(again&&!closed){again=false;queue()}};run.then(done,done);
  return run;
 }
 function queue(delay){if(!auto||closed||!uid)return;clearTimeout(timer);timer=setTimeout(()=>{sync()},delay===undefined?900:delay)}
 /* Дождаться, пока своё уйдёт в облако (например, перед выходом). true — подтверждено сервером. */
 async function flush(ms){
  const deadline=Date.now()+(ms===undefined?15000:ms);
  for(;;){
   if(closed||!uid)return false;
   const ok=await sync();if(ok&&!unsent())return true;
   if(status.state==='offline'||Date.now()>=deadline)return false;
   await new Promise(r=>setTimeout(r,300));
  }
 }
 async function refresh(){   // вернулись в приложение: перечитать устройство и обменяться
  if(closed||!uid)return;
  for(const d of docs.values()){try{const ids=await load(d);if(closed)return;if(ids.length)notify(d,ids,'tab')}catch(e){}}
  restStatus();sync();
 }
 function close(){
  if(closed)return;closed=true;clearTimeout(timer);clearInterval(ticker);
  for(const fn of cleanups){try{fn()}catch(e){}}
  try{channel.close&&channel.close()}catch(e){}
  if(!o.backend)backend.close().catch(()=>{});
  for(const d of docs.values()){d.records=new Map();d.subs.clear()}
  setStatus('signin');for(const fn of [...closeListeners]){try{fn()}catch(e){}}
  statusListeners.clear();closeListeners.clear();
 }
 /* Вход поменялся (здесь, в другой вкладке или в соседнем приложении) — это хранилище больше не пишет и не читает. */
 cleanups.push(account.onChange(()=>{const a=account.current();if((a?a.uid:null)!==uid||account.cipherKey()!==cipherKey)close()}));

 if(uid){
  await Promise.all([...docs.values()].map(load));
  /* Эта версия пишет документ новым форматом: отметить номер, чтобы прежние версии перестали его писать. */
  for(const d of docs.values())if(d.own&&!d.newer&&d.format>formatOf(d.meta.format)){const r=await backend.write(d.scope,[],{format:d.format,local:true});adoptMeta(d,r.meta);announce(d,[],r.meta)}
  restStatus();
  /* Первый запуск аккаунта на устройстве: с облаком ещё ни разу не сверялись и своих записей нет. Приложение, которое
     назвало firstSync (мс), ждёт первого обмена не дольше этого времени: иначе оно открылось бы с пустого и первой же
     записью положило бы своё начальное (разделы, счётчики) поверх того, что уже лежит в аккаунте, — поздняя правка
     побеждает. Ждёт один раз: после удачного обмена у документов стоит отметка met. Нет связи или обмен не успел —
     прежний режим допускает отложенный обмен. Для управляемого аккаунта первый обмен обязателен. */
  const baselineScope=[uid,'baseline',app];
  const markBaseline=o.firstSync>0&&managed&&!(await backend.load(baselineScope)).meta.met;
  const baselineMissing=managed?markBaseline&&[...docs.values()].some(d=>!d.meta.met):
   [...docs.values()].every(d=>d.meta.iv===null&&!d.meta.met&&!d.records.size);
  if(o.firstSync>0&&baselineMissing){
   let timeout;
   try{
    const ok=await Promise.race([sync(),new Promise(resolve=>{timeout=setTimeout(()=>resolve(false),o.firstSync)})]);
    if(managed&&(!ok||[...docs.values()].some(d=>!d.meta.met))){
     const detail=status.detail;close();
     throw fail('first_sync',detail||'Для первого открытия загрузи записи аккаунта. Проверь соединение и повтори.');
    }
   }finally{clearTimeout(timeout)}
  }
  // Завершённый первый обмен — свой для каждой пары аккаунт/приложение.
  // Он действует и при добавлении нового документа в следующей версии приложения.
  if(markBaseline&&!closed)await backend.write(baselineScope,[],{met:true});
  if(closed)throw fail('account','Аккаунт изменился. Открой приложение снова.');
  if(auto){
   const listen=(target,type,fn)=>{if(target&&target.addEventListener){target.addEventListener(type,fn);cleanups.push(()=>target.removeEventListener(type,fn))}};
   const doc=events.document;
   listen(events,'online',()=>queue(0));
   listen(events,'focus',()=>queue(0));
   listen(doc,'visibilitychange',()=>{if(!doc.hidden)refresh()});
   ticker=setInterval(()=>{if(!doc||!doc.hidden)sync()},o.interval||15000);
   queue(0);
  }
 }
 return {
  app,uid,
  doc:name=>writer(find(app,name,'own')),
  neighbor:(a,name)=>reader(find(a,name,'neighbor')),
  shared:(a,name)=>writer(find(a,name,'shared')),
  sync,flush,close,
  status:snapshot,
  onStatus(fn){statusListeners.add(fn);return ()=>statusListeners.delete(fn)},
  onClose(fn){closeListeners.add(fn);return ()=>closeListeners.delete(fn)},
  get closed(){return closed}
 };
}
/* Какие аккаунты оставили данные на этом устройстве (21.12.2026): uid из меток базы 'happy', кроме удалённых
   с устройства. Только список uid, без данных. Базы нет — пустой список; ничего не создаёт. Ошибка — null. */
function deviceAccounts(factory){
 const idb=factory||root.indexedDB;if(!idb)return Promise.resolve(null);
 const look=()=>new Promise(res=>{
  let r;try{r=idb.open('happy')}catch(e){res(null);return}
  let fresh=false;
  r.onupgradeneeded=()=>{fresh=true;try{r.transaction.abort()}catch(e){}};
  r.onblocked=()=>res(null);
  r.onerror=()=>res(fresh?[]:null);
  r.onsuccess=()=>{
   const db=r.result;
   if(!db.objectStoreNames.contains('meta')){db.close();res([]);return}
   const seen=new Map(),tx=db.transaction(['meta'],'readonly'),cur=tx.objectStore('meta').openCursor();
   cur.onsuccess=()=>{const c=cur.result;if(!c)return;const k=c.key;
    if(Array.isArray(k)&&typeof k[0]==='string'&&k[0]){
     if(k.length===1&&c.value&&c.value.removed)seen.set(k[0],false);
     else if(!seen.has(k[0]))seen.set(k[0],true);
    }
    c.continue()};
   tx.oncomplete=()=>{db.close();res([...seen].filter(x=>x[1]).map(x=>x[0]).sort())};
   tx.onerror=tx.onabort=()=>{db.close();res(null)};
  };
 });
 if(typeof idb.databases==='function')
  return idb.databases().then(list=>list.some(d=>d&&d.name==='happy')?look():[],()=>look());
 return look();
}
/* Переезд личного списка из общей памяти браузера (localStorage) в дневник аккаунта (21.12.2026).
   Чей список, видно только если на устройстве данные оставил ровно один аккаунт и это тот, кто вошёл:
   тогда adopt(value) кладёт список в дневник и сохраняет. Иначе (два аккаунта и больше) список стирается непрочитанным:
   чужие фразы в чужой аккаунт не попадают. Ключ стирается, только если за это время его никто не переписал.
   Старая копия страницы может ещё раз дописать в ключ — тогда при следующем запуске то же правило. */
async function adoptDeviceList(key,uid,adopt,factory){
 let ls=null,raw=null;try{ls=root.localStorage;raw=ls?ls.getItem(key):null}catch(e){return 'none'}
 if(raw==null)return 'none';
 if(typeof uid!=='string'||!uid)return 'later';
 const owners=await deviceAccounts(factory);
 if(owners===null)return 'later';
 const mine=owners.length===1&&owners[0]===uid;
 if(mine){
  let value;try{value=JSON.parse(raw)}catch(e){value=null}
  if(value!=null){try{if((await adopt(value))===false)return 'later'}catch(e){return 'later'}}
 }
 try{if(ls.getItem(key)===raw)ls.removeItem(key)}catch(e){}
 return mine?'moved':'dropped';
}
root.HappyStore={deviceAccounts,adoptDeviceList,open,verifyLegacyKey,migrateAccount,prepareLocal,removeLocalAccount,idbBackend,tabChannel,model,FORMAT,ROW_VERSION,PUBLIC,NEWER};
})(typeof globalThis!=='undefined'?globalThis:this);
