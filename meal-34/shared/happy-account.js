/* Happy: вход в аккаунт для Day, Meal и Sport — один код, вход у каждого приложения свой.
 *
 * Аккаунт один на три приложения, а вход — раздельный (решение Астамура 09.11.2026, возвращено 15.11.2026):
 * у каждого приложения своя ячейка входа happy-account:<приложение>. Вход, выход и обновление входа в одном
 * приложении другие не трогают; выход закрывает на сервере только вход этого приложения (scope=local).
 * Записи общие: под одним аккаунтом приложения видят одни и те же записи и витрину друг друга.
 * У новых аккаунтов случайный ключ записей выдаёт сервис account-key по сессии Supabase.
 * На устройстве он завёрнут ключом Web Crypto из IndexedDB. До добровольного перехода у старых аккаунтов
 * остаётся прежний ключ из пароля. Оба ключа доступны во время переноса. Пароль не сохраняется.
 * Прежняя общая ячейка happy-account (Sport 42–43, Day 59, Meal 32) хранила ключ шифрования; при запуске
 * она удаляется — после этого выпуска в каждое приложение входят заново.
 *
 * create({app:'day'|'meal'|'sport', …}) — вход приложения app; без app не создаётся.
 * Письма и ссылки для экранов входа (shared/happy-welcome.js): resend — повторить письмо регистрации; recover — письмо для
 * нового пароля; user — почта и ожидающая новая почта с сервера; changeEmail — смена почты по подтверждению;
 * linkUser / setPassword — по ключу из ссылки письма (это не вход приложения).
 * permits / permit — разрешения человека (shared/happy-privacy.js, 02.01.2027): согласие на записи о здоровье и помощник Amurio.
 * Лежат в аккаунте (user_metadata), копия — в ячейке входа: известны без сети, данное без сети уходит в аккаунт позже.
 * У каждого ответа своё время; из двух ответов с разных устройств действует поздний.
 * — Claude · 14.11.2026, раздельный вход — 15.11.2026, письма и ссылки — 16.11.2026 */
(function(root){
'use strict';
const APPS=['day','meal','sport'],LEGACY='happy-account',cellOf=app=>LEGACY+':'+app;
const CLOUD={url:'https://geqziziycpclhnucnsyx.supabase.co',key:'sb_publishable_I8tmZHGlz7CJn9SavbApCg_gg1G890r'};
const ITERATIONS=600000,SALT='happyday-sync-v1:';

function b64(u8){let s='';for(let i=0;i<u8.length;i+=0x8000)s+=String.fromCharCode.apply(null,u8.subarray(i,i+0x8000));return btoa(s)}
function unb64(t){const s=atob(t),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u}
const utf=t=>new TextEncoder().encode(t);
function fail(code,message){const e=Error(message);e.code=code;return e}

/* понятные слова вместо ответов сервера */
const registeredEmail='Эта почта уже зарегистрирована. Войди в аккаунт.';
function errorText(m,status){
 if(/invalid login|invalid[ _]credentials|invalid grant/i.test(m))return 'Неверная почта или пароль';
 if(/already (been )?registered|user_already_exists|already exists/i.test(m))return registeredEmail;
 if(/not confirmed|email_not_confirmed/i.test(m))return 'Почта не подтверждена. Перейди по ссылке в письме.';
 if(/refresh token/i.test(m))return 'Вход устарел. Войди заново.';
 if(/signups? (are )?(not allowed|disabled)/i.test(m))return 'Новые аккаунты сейчас закрыты';
 if(/address .*invalid|invalid email|email_address_invalid/i.test(m))return 'Проверь адрес почты';
 if(/should be different|same_password/i.test(m))return 'Новый пароль должен отличаться от прежнего';
 if(/password/i.test(m))return 'Пароль не подходит: нужно не меньше 8 знаков';
 if(/expired|otp_expired|invalid.*(token|link)|token.*invalid/i.test(m))return 'Ссылка больше не действует. Запроси новую.';
 if(status===429)return 'Слишком много попыток. Подожди минуту.';
 return m||('Сервер ответил ошибкой '+status);
}

const PERMITS={consent:'happy_consent',assistant:'happy_assistant'},permitNames=Object.keys(PERMITS);
const permitsOf=meta=>Object.fromEntries(permitNames.map(n=>[n,meta?.[PERMITS[n]]]).filter(([,p])=>p?.at));
function newest(a,b){
 const next={...a};
 for(const n of permitNames)if((b?.[n]?.at||0)>(next[n]?.at||0))next[n]=b[n];
 return next;
}

async function importKey(raw){return crypto.subtle.importKey('raw',unb64(raw),{name:'AES-GCM'},false,['encrypt','decrypt'])}
async function deriveKey(password,uid){
 const base=await crypto.subtle.importKey('raw',utf(password),'PBKDF2',false,['deriveKey']);
 const k=await crypto.subtle.deriveKey({name:'PBKDF2',salt:utf(SALT+uid),iterations:ITERATIONS,hash:'SHA-256'},base,{name:'AES-GCM',length:256},true,['encrypt','decrypt']);
 const raw=b64(new Uint8Array(await crypto.subtle.exportKey('raw',k)));
 return {raw,key:await importKey(raw)};
}

/* A readwrite transaction orders all credential writes with logout, even in separate
   browser processes. The logout counter contains no secret and survives an empty cell.
   Callbacks are synchronous: network and Web Crypto work happens outside the transaction. */
function deviceState(factory,cell,visit){
 return new Promise((resolve,reject)=>{
  const open=factory.open('happy-account-device',1);
  open.onupgradeneeded=()=>open.result.createObjectStore('keys');
  open.onerror=()=>reject(open.error);
  open.onsuccess=()=>{
   const db=open.result,tx=db.transaction('keys','readwrite'),store=tx.objectStore('keys');
   const marker=cell+':logout',counter=store.get(marker),key=store.get(cell);
   let result,error;
   key.onsuccess=()=>{
    const logout=counter.result||0;
    try{result=visit({logout,key:key.result,put:k=>store.put(k,cell),
     clear(next){store.delete(cell);store.put(next,marker)}})}
    catch(e){error=e;tx.abort()}
   };
   tx.oncomplete=()=>{db.close();resolve(result)};
   tx.onabort=()=>{db.close();reject(error||tx.error||fail('storage','Не удалось сохранить вход на устройстве'))};
  };
 });
}
const base64url=bytes=>b64(bytes).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');

function create(options){
 const o=options||{},url=o.url||CLOUD.url,apikey=o.key||CLOUD.key,now=o.now||Date.now;
 if(!APPS.includes(o.app))throw Error('Вход нужен для приложения: day, meal или sport');
 const CELL=cellOf(o.app);
 const storage=o.storage||root.localStorage,events=o.events||root,request=o.fetch||((...a)=>root.fetch(...a));
 try{storage.removeItem(LEGACY)}catch(e){}   // прежняя общая ячейка входа: в ней лежал ключ шифрования
 let session=null,kraw=null,key=null,generation=0,refreshing=null,migration=null,stopped=false;
 const listeners=new Set(),location=o.location||root.location,history=o.history||root.history;
 const oauthCell=CELL+':google',recoveryCell=CELL+':google-recovery';
 let recoveryRun=null,recoveryRefresh=null;
 const oauthStorage=()=>o.oauthStorage||root.sessionStorage;
 const removalPrefix='happy-account:removed:'+url+':';
 const removalKey=uid=>removalPrefix+uid;
 const deletionConfirmed=uid=>['cleanup','done'].includes(storage.getItem(removalKey(uid)));
 let deletionRun=null;
 // A legacy password session can be closed even when IndexedDB is unavailable.
 // Keep just the logout count until the device key can be removed.
 function withoutKeyStore(app,visit){
  const cell=cellOf(app),marker=cell+':logout';
  const run=()=>visit({logout:Number(storage.getItem(marker))||0,key:null,
   put(){throw fail('storage','Для сохранения ключа нужно разрешить хранилище браузера')},
   clear(next){storage.setItem(marker,String(next))}});
  return locks?locks.request(cell+'-write',run):Promise.resolve().then(run);
 }
 async function device(app,visit){
  const factory=o.indexedDB||root.indexedDB,cell=cellOf(app),marker=cell+':logout';
  if(!o.deviceState&&!factory)return withoutKeyStore(app,visit);
  let pending;
  function apply(slot){
   pending=storage.getItem(marker);
   const logout=Number(pending)||0;
   if(logout>slot.logout){slot.clear(logout);slot.logout=logout;slot.key=null}
   return visit(slot);
  }
  const result=o.deviceState?await o.deviceState(app,apply):await deviceState(factory,cell,apply);
  if(pending&&storage.getItem(marker)===pending)storage.removeItem(marker);
  return result;
 }
 const local=visit=>device(o.app,visit);
 const logoutCount=()=>local(slot=>slot.logout);
 function checkLogout(slot,owner){if(slot.logout!==(owner.logoutCount||0))throw changed()}
 const binding=(app,uid,legacy)=>utf(JSON.stringify(['happy-account',url,app,uid,2,legacy||'']));
 async function wrap(owner,raw,app=o.app,legacy){
  const candidate=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  const wrapping=await device(app,slot=>{
   checkLogout(slot,owner);
   if(slot.key)return slot.key;
   slot.put(candidate);return candidate;
  });
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:binding(app,owner.uid,legacy)},wrapping,unb64(raw));
  return b64(iv)+'.'+b64(new Uint8Array(data));
 }
 async function unwrap(uid,k,legacy){
  const [iv,data]=k.split('.'),wrapping=await local(slot=>slot.key);
  return crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(iv),additionalData:binding(o.app,uid,legacy)},wrapping,unb64(data));
 }
 async function cachedKey(s,k){
  if((s.keyVersion||1)===1)return importKey(k);
  if(s.keyVersion!==2)throw fail('version','Открой актуальную версию Happy');
  return crypto.subtle.importKey('raw',await unwrap(s.uid,k),{name:'AES-GCM'},false,['encrypt','decrypt']);
 }
 /* Обновлять токен может одно окно этого приложения за раз: остальные дождутся и возьмут готовый из ячейки входа. */
 const locks=o.locks||(root.navigator&&root.navigator.locks)||null;
 const exclusive=fn=>locks?locks.request(CELL+'-refresh',fn):fn();
 const parse=raw=>{try{const a=JSON.parse(raw||'null');return a&&a.s&&typeof a.s.uid==='string'&&a.s.uid&&typeof a.k==='string'&&a.k?a:null}catch(e){return null}};
 const identity=a=>a?[a.s.uid,a.s.loginId||'',a.k].join('|'):'';
 const mine=()=>session?identity({s:session,k:kraw}):'';
 const disk=()=>parse(storage.getItem(CELL));
 const offerCell=app=>cellOf(app)+':key-upgrade';
 // A second app may already be signed in and later reopen offline. Its offer
 // requires both its own device wrapping key and its own cached legacy key.
 // No session or tokens are copied between apps.
 async function offerToSignedInApps(uid,legacy,raw,previous){
  if(!legacy&&!previous)return;
  await Promise.all(APPS.filter(app=>app!==o.app).map(async app=>{
   const cell=cellOf(app),a=parse(storage.getItem(cell));
   if(!a||a.s.uid!==uid||(a.s.keyVersion||1)!==1||(a.k!==legacy&&a.k!==previous))return;
   let k;
   try{k=await wrap(a.s,raw,app,a.k)}catch(e){if(e.code==='account')return;throw e}
   await device(app,slot=>{
    if(slot.logout===(a.s.logoutCount||0)&&!deletionConfirmed(uid)&&identity(parse(storage.getItem(cell)))===identity(a))
     storage.setItem(offerCell(app),JSON.stringify({uid,k}));
   });
  }));
 }
 async function acceptOffer(){
  if(!session||session.keyVersion===2)return false;
  const text=storage.getItem(offerCell(o.app));if(!text)return false;
  const who=mine(),offer=JSON.parse(text);
  if(offer.uid!==session.uid)return false;
  let raw;
  try{raw=b64(new Uint8Array(await unwrap(session.uid,offer.k,kraw)))}catch(e){return false}
  await commit(()=>({...guard(who),keyVersion:2,migrating:false}),raw);return true;
 }
 function emit(){for(const fn of [...listeners]){try{fn(current())}catch(e){}}}
 function current(){return session?{uid:session.uid,email:session.email||'',name:session.name||'',
  keyVersion:session.keyVersion||1,migrating:!!session.migrating,google:!!session.google}:null}

 function persist(slot,next,raw){
  checkLogout(slot,next);
  if(deletionConfirmed(next.uid))throw fail('deleted','Этот аккаунт уже удалён.');
  const text=JSON.stringify({s:next,k:raw});storage.setItem(CELL,text);
  if(storage.getItem(CELL)!==text)throw fail('storage','Не удалось сохранить вход на устройстве');
 }
 /* Принять то, что лежит в ячейке: при запуске и когда вход поменяло другое окно или приложение. */
 async function adopt(){
  const mark=++generation,before=mine();
  const {a,logout}=await local(slot=>{
   let a=disk();
   if(a&&(deletionConfirmed(a.s.uid)||slot.logout!==(a.s.logoutCount||0))){storage.removeItem(CELL);a=null}
   return {a,logout:slot.logout};
  });
  if(stopped||mark!==generation)return;
  if(!a){session=null;kraw=null;key=null}
  else if(identity(a)===before)session=a.s;                       // тот же вход, свежий токен
  else{
   let k;
   try{k=await cachedKey(a.s,a.k)}
   catch(e){if(mark===generation){session=null;kraw=null;key=null;if(before)emit()}throw e}
   if(mark!==generation||stopped)return;
   const latest=disk();if(identity(latest)!==identity(a))return adopt();
   session=latest.s;kraw=a.k;key=k;
  }
  const pending=readRecovery();
  if(pending&&(session||logout!==(pending.s.logoutCount||0)))await cancelRecovery();
  if(mine()!==before)emit();
 }
 async function auth(path,body,token,method){
  let r;const verb=method||'POST';
  try{r=await request(url+'/auth/v1/'+path,{method:verb,headers:Object.assign({apikey,'Content-Type':'application/json'},token?{Authorization:'Bearer '+token}:{}),body:verb==='GET'?undefined:JSON.stringify(body||{})})}
  catch(e){throw fail('offline','Нет связи с сервером')}
  let j=null;try{j=await r.json()}catch(e){}
  if(!r.ok){
   if(r.status>=500||r.status===408)throw fail('offline','Сервер временно недоступен. Повтори позже.');
   const msg=String(j?.msg||j?.error_description||j?.message||j?.error||''),code=j?.error_code||j?.code;
   if(path.split('?')[0]==='signup'&&r.status!==429&&
      (code==='user_already_exists'||code==='email_exists'||/\b(?:user|email)\b.*\balready (?:been )?(?:registered|exists)\b/i.test(msg))){
    throw fail('user_already_exists',registeredEmail);
   }
   throw fail(r.status===429?'busy':'auth',errorText(msg,r.status));
  }
  return j;
 }
 function hasGoogle(u,previous){
  if(Array.isArray(u.identities))return u.identities.some(i=>i.provider==='google');
  if(Array.isArray(u.app_metadata?.providers))return u.app_metadata.providers.includes('google');
  return !!previous;
 }
 function sessionFrom(j,old){
  const u=j.user||{},meta=u.user_metadata||{};
  return Object.assign({},old,{at:j.access_token,rt:j.refresh_token,exp:now()+(j.expires_in||3600)*1000,
   uid:u.id||(old&&old.uid),email:u.email||(old&&old.email)||'',
   name:String(meta.display_name||meta.full_name||(old&&old.name)||''),
   google:hasGoogle(u,old?.google),permits:newest(old?.permits,permitsOf(meta))});
 }
 async function broker(action,access){
  let r;
  try{r=await request(url+'/functions/v1/account-key',{method:'POST',cache:'no-store',
   headers:{apikey,Authorization:'Bearer '+access,'Content-Type':'application/json'},body:JSON.stringify({action})})}
  catch(e){throw fail('offline','Нет связи с сервером. Подключись к интернету и повтори.')}
  if(!r.ok){
   const detail=await r.json().catch(()=>null);
   if(r.status===409&&detail?.code==='legacy_password')throw fail('legacy_password','Чтобы открыть прежние записи, введи пароль, которым они были зашифрованы.');
   throw fail(r.status===401?'session':'key-service','Не удалось получить ключ аккаунта. Повтори вход или попробуй позже.');
  }
  const j=await r.json();
  if(j.state==='legacy')return j;
  if(!['migrating','active'].includes(j.state)||j.keyVersion!==2||typeof j.key!=='string'||unb64(j.key).length!==32)
   throw fail('key-service','Неизвестная версия ключа аккаунта. Открой актуальную версию Happy.');
  return j;
 }
 function changed(){return fail('account','Вход изменился. Повтори.')}
 // nextSession validates the owner again after crypto, inside the transaction that saves the cell.
 async function commit(nextSession,raw){
  const next=nextSession(),cipher=await importKey(raw);
  const stored=next.keyVersion===2?await wrap(next,raw):raw;
  await local(slot=>{
   const fresh=nextSession();
   if(fresh.keyVersion===2)delete fresh.migrationKey;
   persist(slot,fresh,stored);session=fresh;kraw=stored;key=cipher;
   if(fresh.keyVersion===2)storage.removeItem(offerCell(o.app));
  });
  emit();return cipher;
 }
 async function update(who,edit,notify=true){
  const saved=await local(slot=>{
   const next=edit(guard(who));
   if(!next)return false;
   persist(slot,next,kraw);session=next;return true;
  });
  if(saved&&notify)emit();
 }
 // consent — согласие, отмеченное на экране перед этим входом: в аккаунте такого же или более нового ещё нет — уйдёт туда.
 async function enter(j,password,expectedUid,mark,previous,logout,signal,consent){
  if(signal?.aborted)throw changed();
  if(!j||!j.access_token)return 'confirm';
  const next=sessionFrom(j);next.logoutCount=logout;
  if(consent&&!(next.permits.consent?.v>=consent.v)){next.permits.consent=consent;next.unsent=true}
  next.loginId=base64url(crypto.getRandomValues(new Uint8Array(16)));
  if(!next.uid||!next.rt||(expectedUid&&next.uid!==expectedUid))throw changed();
  const state=await broker('open',next.at);
  if(signal?.aborted)throw changed();
  let raw;
  if(state.state==='active'){
   const cached=disk();
   const legacy=cached?.s.uid===next.uid&&(cached.s.keyVersion||1)===1?cached.k:null;
   await offerToSignedInApps(next.uid,legacy,state.key);
   next.keyVersion=2;raw=state.key;
  }else{
   const saved=disk();
   if(saved&&saved.s.uid===next.uid&&(saved.s.keyVersion||1)===1){
    raw=saved.k;if(saved.s.migrationKey)next.migrationKey=saved.s.migrationKey;
   }else if(password)raw=(await deriveKey(password,next.uid)).raw;
   if(!raw){
    await local(slot=>{
     checkLogout(slot,next);
     if(signal?.aborted||stopped||generation!==mark||session||disk()||previous)throw changed();
     saveRecovery({id:base64url(crypto.getRandomValues(new Uint8Array(24))),url,s:next,migrating:state.state==='migrating'});
    });
    return 'recovery';
   }
   next.keyVersion=1;next.migrating=state.state==='migrating';
  }
  await commit(()=>{
   if(signal?.aborted||stopped||generation!==mark||identity(disk())!==previous)throw changed();
   return next;
  },raw);
  if(next.unsent)sendPermits().catch(()=>{});
  if(next.migrating)await beginMigration();
  return 'ok';
 }
 async function passwordEntry(path,body,password,signal,consent){
  const mark=++generation,previous=identity(disk()),logout=await logoutCount();
  await cancelRecovery();
  if(signal?.aborted||stopped||generation!==mark)throw changed();
  return enter(await auth(path,body),password,null,mark,previous,logout,signal,consent);
 }
 const signIn=(email,password,signal,consent)=>passwordEntry('token?grant_type=password',{email,password},password,signal,consent);
 const signUp=(email,password,name,consent)=>passwordEntry(withBack('signup'),{email,password,data:{display_name:String(name||'').trim().slice(0,60),happy_key_mode:'managed-v1',
  ...(consent&&{[PERMITS.consent]:consent})}},password,undefined,consent);
 async function signOut(){
  const owner=session,previous=owner?.logoutCount||readRecovery()?.s.logoutCount||0;++generation;
  const pending=cancelRecovery();
  let token;
  function clear(slot){
   const saved=disk()?.s;
   if(saved&&(saved.uid!==owner?.uid||saved.loginId!==owner?.loginId))return false;
   token=saved?.at||owner?.at;
   if(owner&&storage.getItem(removalKey(owner.uid))==='requested')storage.removeItem(removalKey(owner.uid));
   slot.clear(Math.max(slot.logout,previous)+1);storage.removeItem(CELL);storage.removeItem(offerCell(o.app));
   session=null;kraw=null;key=null;try{oauthStorage().removeItem(oauthCell)}catch(e){}
   return true;
  }
  let cleared;
  try{cleared=await local(clear)}catch(e){cleared=await withoutKeyStore(o.app,clear)}
  if(cleared){if(token)logoutToken(token);emit()}else await adopt();
  await pending;
 }
 // A lost network response is inconclusive. The next explicit confirmation
 // retries against the same UID. Only a matching server receipt permits a wipe.
 function clearDeletedSessions(uid){
  for(const app of APPS){
   const cell=cellOf(app);
   if(parse(storage.getItem(cell))?.s.uid===uid)storage.removeItem(cell);
   const offer=storage.getItem(offerCell(app));
   if(offer){try{if(JSON.parse(offer).uid===uid)storage.removeItem(offerCell(app))}catch(e){}}
   for(const name of [cell+':google',cell+':google-recovery']){
    try{
     const pending=JSON.parse(oauthStorage()?.getItem(name)||'null');
     if((pending?.uid||pending?.s?.uid)===uid)oauthStorage().removeItem(name);
    }catch(e){}
   }
  }
  if(session?.uid===uid){++generation;session=null;kraw=null;key=null;emit()}
 }
 async function finishRemoval(uid){
  try{
   await root.HappyStore.removeLocalAccount({uid,backend:o.backend,indexedDB:o.indexedDB});
   clearDeletedSessions(uid);
   storage.setItem(removalKey(uid),'done');
  }catch(e){
   clearDeletedSessions(uid);
   throw fail('cleanup','Аккаунт удалён. Не удалось очистить записи на устройстве. Happy повторит очистку при открытии.');
  }
 }
 async function resumeRemoval(){
  // Enumerate individual receipts: simultaneous deletions in separate tabs
  // must not overwrite a shared queue. No network request is made on startup.
  const uids=new Set();
  for(let i=0;i<storage.length;i++){
   const name=storage.key(i);
   if(name?.startsWith(removalPrefix)&&storage.getItem(name)==='cleanup')uids.add(name.slice(removalPrefix.length));
  }
  const uid=disk()?.s.uid;
  if(uid&&storage.getItem(removalKey(uid))==='cleanup')uids.add(uid);
  for(const owner of uids)await finishRemoval(owner).catch(()=>{});
 }
 function deleteAccount(expectedUid){
  if(!expectedUid||session?.uid!==expectedUid||disk()?.s.uid!==expectedUid)return Promise.reject(changed());
  if(deletionRun?.uid===expectedUid)return deletionRun.promise;
  const who=mine();
  const promise=(async()=>{
   const marker=removalKey(expectedUid);
   if(deletionConfirmed(expectedUid)){await finishRemoval(expectedUid);return}
   if(root.navigator?.onLine===false)throw fail('offline','Для удаления аккаунта подключись к интернету.');
   // Keep using an unexpired access token after an ambiguous reply, even if the
   // previous request removed the Auth session. No extra token is persisted.
   const access=now()<session.exp?session.at:await token();
   guard(who);
   if(deletionConfirmed(expectedUid)){await finishRemoval(expectedUid);return}
   storage.setItem(marker,'requested'); // reserve space before sending the irreversible request
   let r;
   try{
    r=await request(url+'/rest/v1/rpc/happy_delete_my_account',{method:'POST',cache:'no-store',redirect:'error',
     headers:{apikey,Authorization:'Bearer '+access,'Content-Type':'application/json'},
     body:JSON.stringify({p_expected_uid:expectedUid})});
   }catch(e){throw fail('offline','Не удалось подтвердить удаление. Проверь подключение и повтори.')}
   if(!r.ok){
    if(r.status===401||r.status===403)throw fail('auth','Сервер не подтвердил удаление. Войди в аккаунт снова.');
    throw fail('delete','Сервер не подтвердил удаление аккаунта. Повтори позже.');
   }
   const receipt=await r.json().catch(()=>null);
   if(receipt?.deleted!==true||receipt.uid!==expectedUid)throw fail('delete','Сервер не подтвердил удаление этого аккаунта.');
   storage.setItem(marker,'cleanup');
   await finishRemoval(expectedUid);
  })();
  deletionRun={uid:expectedUid,promise};
  const done=()=>{if(deletionRun?.promise===promise)deletionRun=null};
  promise.then(done,done);return promise;
 }
 /* Токен доступа. Обновление — одно за раз; если его уже обновило другое окно тем же входом, берём готовый. */
 async function token(refused){   // refused — токен, который сервер только что не принял
  if(!session)throw fail('signin','Нужно войти в аккаунт');
  const who=mine();guard(who);
  if(refused?session.at!==refused:now()<session.exp-60000)return session.at;
  if(!refreshing){
   const used=session.rt,old=session;
   const fromOtherWindow=()=>{const a=disk();if(a&&identity(a)===who&&a.s.rt!==used){if(mine()===who)session=a.s;return true}return false};
   const run=refreshing=exclusive(async()=>{
    if(fromOtherWindow())return;
    let j;
    try{j=await auth('token?grant_type=refresh_token',{refresh_token:used})}
    catch(e){
     if(fromOtherWindow())return;
     if(e.code==='auth'&&mine()===who&&identity(disk())===who)await signOut();
     throw e;
    }
    await update(who,s=>{
     const next=sessionFrom(j,s);if(!next.at||next.uid!==old.uid)throw fail('auth','Не удалось обновить вход');
     return next;
    },false);
   });
   const done=()=>{if(refreshing===run)refreshing=null};run.then(done,done);
  }
  await refreshing;return guard(who).at;
 }
 async function rename(name){
  const who=mine(),clean=String(name||'').trim().slice(0,60);
  const j=await auth('user',{data:{display_name:clean}},await token(),'PUT');
  await update(who,s=>({...s,name:String(j?.user_metadata?.display_name||clean)}));
 }
 /* Разрешения. Ответ сохраняется сразу на устройстве и уходит в аккаунт; нет связи — уйдёт, когда она появится. Перед отправкой
    читаем, что в аккаунте сейчас: на другом устройстве человек мог ответить позже. */
 const permits=()=>(session||disk()?.s)?.permits||{};
 let sending=null;
 async function permit(name,answer){
  if(!PERMITS[name])throw Error('Такого разрешения нет: '+name);
  // новый ответ всегда позже прежнего, даже если часы на другом устройстве спешили: иначе отказ потерялся бы
  await update(mine(),s=>({...s,permits:{...s.permits,[name]:{...answer,at:Math.max(answer.at,(s.permits?.[name]?.at||0)+1)}},unsent:true}));
  sendPermits().catch(()=>{});
 }
 function sendPermits(){
  if(sending)return sending;
  const who=mine();
  const run=sending=(async()=>{
   while(guard(who).unsent){
    const server=permitsOf((await auth('user',null,await token(),'GET'))?.user_metadata);
    const now=newest(server,guard(who).permits),data={};
    for(const n of permitNames)if(now[n]&&now[n].at!==server[n]?.at)data[PERMITS[n]]=now[n];
    if(Object.keys(data).length)await auth('user',{data},await token(),'PUT');
    await update(who,s=>{
     const next={...s,permits:newest(s.permits,now)};
     if(permitNames.every(n=>next.permits[n]?.at===now[n]?.at))delete next.unsent;   // пока отправляли, нового ответа не дали
     return next;
    });
   }
  })();
  const done=()=>{if(sending===run)sending=null};run.then(done,done);return run;
 }
 /* Письма и ссылки (экраны входа — shared/happy-welcome.js, 16.11.2026). Адрес возврата — страница приложения. */
 const back=()=>{try{const b=new URL(location.href);return ['https:','http:'].includes(b.protocol)?b.origin+b.pathname:''}catch(e){return ''}};
 const withBack=path=>{const b=back();return b?path+(path.includes('?')?'&':'?')+'redirect_to='+encodeURIComponent(b):path};
 /* A verifier belongs to this tab and this app. Supabase keeps the OAuth state
    and exchanges its single-use code for the same Happy user's session. */
 /* Один переход к Google на страницу (25.11.2026). Переход начинается не мгновенно: пока страница ещё жива, второе нажатие
    записало бы новый проверочный код поверх кода уже начатого входа, и сервер отказал бы: «code challenge does not match».
    Пока переход идёт, повторные вызовы ничего не делают. Вернулись на страницу кнопкой «назад» (pageshow) — можно снова. */
 let googleLeaving=null;
 async function startGoogle(link,password,signal,consent){
  if(googleLeaving&&!googleLeaving.signal?.aborted&&
    (googleLeaving.sent===null||now()-googleLeaving.sent<30000))return;
  const attempt={signal,sent:null},owner=mine();
  function check(){
   if(googleLeaving!==attempt||signal?.aborted)throw fail('cancelled','Действие отменено.');
   if(link)guard(owner);
  }
  googleLeaving=attempt;
  try{
   await beginGoogle(link,password,check,consent);
   attempt.sent=now();
  }catch(e){if(googleLeaving===attempt)googleLeaving=null;throw e}
 }
 async function beginGoogle(link,password,check,consent){
  check();const logout=await logoutCount();await cancelRecovery();check();
  if(link&&current()?.keyVersion!==2)
   throw fail('legacy','Сначала включи восстановление ключа в настройках аккаунта.');
  const uid=session?.uid||null,verifier=base64url(crypto.getRandomValues(new Uint8Array(48)));
  const challenge=base64url(new Uint8Array(await crypto.subtle.digest('SHA-256',utf(verifier))));
  const redirect=back();if(!redirect)throw fail('auth','Открой веб-версию приложения, чтобы войти через Google.');
  const params=new URLSearchParams({provider:'google',redirect_to:redirect,code_challenge:challenge,
   code_challenge_method:'s256',prompt:'select_account'});
  let destination=url+'/auth/v1/authorize?'+params;
  if(link){
   check();
   if(!password)throw fail('auth','Введи текущий пароль Happy.');
   // The password grant proves ownership. Never adopt it as the app session or derive keys from it.
   const proof=await auth('token?grant_type=password',{email:session.email,password});
   if(proof?.access_token&&proof.access_token!==session?.at)await logoutToken(proof.access_token);
   check();
   if(!proof?.access_token||proof.user?.id!==uid)throw changed();
   const access=await token();check();
   params.set('skip_http_redirect','true');
   const j=await auth('user/identities/authorize?'+params,null,access,'GET');
   const target=new URL(j.url);
   if(target.origin!==new URL(url).origin&&target.origin!=='https://accounts.google.com')throw fail('auth','Не удалось открыть Google.');
   destination=target.href;
  }
  check();if((session?.uid||null)!==uid)throw changed();
  oauthStorage().setItem(oauthCell,JSON.stringify({uid,link,logoutCount:logout,verifier,redirect,created:now(),consent}));
  if(o.navigate)o.navigate(destination);else location.assign(destination);
 }
 async function finishGoogle(){
  googleLeaving=null;   // вернулись от Google (или страница открыта заново): переход закончен
  if(!location?.href)return null;
  const page=new URL(location.href),params=page.searchParams,hash=new URLSearchParams(page.hash.slice(1));
  const code=params.get('code'),error=params.get('error')||hash.get('error');
  if(!code&&!error)return null;
  const saved=oauthStorage().getItem(oauthCell);
  if(!saved&&!code)return null;  // An email link can carry its own error.
  oauthStorage().removeItem(oauthCell);
  for(const name of ['code','error','error_code','error_description'])params.delete(name);
  if(hash.has('error'))page.hash='';
  history.replaceState(history.state,'',page.href);
  const pending=saved&&JSON.parse(saved);
  if(!pending||pending.redirect!==back()||now()-pending.created>15*60*1000||!pending.verifier)
   throw fail('auth','Ссылка входа истекла. Выбери Google ещё раз.');
  if(error)throw fail('auth','Вход через Google отменён или недоступен. Попробуй ещё раз.');
  if((session?.uid||null)!==pending.uid||(pending.logoutCount||0)!==await logoutCount())throw changed();
  if(pending.link)guard(mine());
  const mark=++generation,previous=identity(disk());
  const j=await auth('token?grant_type=pkce',{auth_code:code,code_verifier:pending.verifier});
  if(!j?.access_token)throw fail('auth','Не удалось подтвердить вход через Google.');
  const result=await enter(j,null,pending.link?pending.uid:null,mark,previous,pending.logoutCount||0,undefined,pending.consent);
  return pending.link?'linked':result;
 }

 function guard(who){
  const a=disk();if(stopped||!a||mine()!==who||identity(a)!==who)throw changed();
  return a.s;
 }
 async function keyRequest(action,accessToken,check){
  check();const access=await accessToken();check();
  let state;
  try{state=await broker(action,access)}
  catch(e){
   if(e.code!=='session')throw e;
   check();const fresh=await accessToken(access);check();state=await broker(action,fresh);
  }
  check();return state;
 }
 const ownedRequest=(action,who)=>keyRequest(action,token,()=>guard(who));
 // Verify an old ciphertext before the server fences old writers. begin_empty
 // repeats the empty check under the server's lock in case another device wrote.
 async function migrateWith(client,requestKey,legacy,checkpoint){
  let state=await requestKey('open');
  if(state.state==='active')return state;
  const options={account:client,url,key:apikey,fetch:request,backend:o.backend,indexedDB:o.indexedDB};
  const proof=await root.HappyStore.verifyLegacyKey({...options,legacyKey:legacy});
  await checkpoint(proof.verified);
  state=await requestKey(proof.empty?'begin_empty':'begin');
  if(state.state==='migrating'){
   const cipher=await importKey(state.key);
   await root.HappyStore.migrateAccount({...options,legacyKey:legacy,cipherKey:cipher,keyVersion:2});
   state=await requestKey('finish');
  }
  if(state.state!=='active')throw fail('key-service','Перенос ещё не завершён. Повтори.');
  return state;
 }
 async function activate(state,who,previous){
  if(state.state!=='active')throw fail('key-service','Перенос ещё не завершён. Повтори.');
  guard(who);
  const uid=session.uid;await offerToSignedInApps(uid,kraw,state.key,previous);
  const cipher=await commit(()=>({...guard(who),keyVersion:2,migrating:false}),state.key);
  await root.HappyStore.prepareLocal({uid,cipherKey:cipher,backend:o.backend,indexedDB:o.indexedDB});
 }
 function beginMigration(previousPassword){
  if(!session)return Promise.reject(fail('signin','Нужно войти в аккаунт'));
  if(session.keyVersion===2)return Promise.resolve();
  if(migration)return migration;
  const who=mine();
  const run=migration=(async()=>{
   guard(who);
   const uid=session.uid,purpose='legacy-migration';
   const previous=await recoveryKey(previousPassword,uid,session.migrationKey,purpose);
   const state=await migrateWith(api,action=>ownedRequest(action,who),previous?.key||key,async verified=>{
    const saved=guard(who);
    const newBox=verified&&previousPassword?await wrap(saved,previous.raw,o.app,purpose):null;
    await update(who,s=>{
     if(s.migrating&&!newBox)return;
     const next={...s,migrating:true};if(newBox)next.migrationKey=newBox;
     return next;
    });
   });
   await activate(state,who,previous?.raw);
  })();
  const done=()=>{if(migration===run)migration=null};run.then(done,done);return run;
 }
 // An authenticated Google user can still lack the legacy decryption key.
 // Keep this grant in the callback tab only, separate from the app's usable account.
 function readRecovery(){
  try{
   const p=JSON.parse(oauthStorage().getItem(recoveryCell)||'null');
   if(p?.s?.uid&&deletionConfirmed(p.s.uid)){oauthStorage().removeItem(recoveryCell);return null}
   return p?.url===url&&p.id&&p.s?.uid&&p.s.at&&p.s.rt?p:null;
  }catch(e){return null}
 }
 function saveRecovery(p){
  if(deletionConfirmed(p.s.uid))throw changed();
  oauthStorage().setItem(recoveryCell,JSON.stringify(p));
 }
 function pendingRecovery(){
  const p=readRecovery();
  return p&&!session&&!disk()?{uid:p.s.uid,email:p.s.email,migrating:!!p.migrating}:null;
 }
 async function logoutToken(access){
  // Start before listeners reload the page; the request may finish after navigation.
  try{return await request(url+'/auth/v1/logout?scope=local',{method:'POST',keepalive:true,headers:{apikey,Authorization:'Bearer '+access}})}catch(e){}
 }
 async function cancelRecovery(){
  const p=readRecovery();if(!p)return;
  oauthStorage().removeItem(recoveryCell);
  const normal=disk()?.s;
  if(session?.at===p.s.at||normal?.at===p.s.at||normal?.rt===p.s.rt)return;
  const result=await logoutToken(p.s.at);
  if(result?.status===401){
   // The access token may have expired while the consent screen was open.
   // Refresh only this tab's grant, then close that Supabase session.
   try{
    const j=await auth('token?grant_type=refresh_token',{refresh_token:p.s.rt});
    if(j?.user?.id===p.s.uid&&j.access_token)await logoutToken(j.access_token);
   }catch(e){}
  }
 }
 async function recoveryKey(password,uid,box,purpose){
  if(password)return deriveKey(password,uid);
  if(!box)return null;
  const raw=b64(new Uint8Array(await unwrap(uid,box,purpose)));
  return {raw,key:await importKey(raw)};
 }
 function recoveryContext(pending){
  const mark=generation;
  function record(){
   const p=readRecovery();
   if(stopped||generation!==mark||!pending||p?.id!==pending.id||session||disk())throw changed();
   return p;
  }
  async function refresh(old){
   let j;
   try{j=await auth('token?grant_type=refresh_token',{refresh_token:old.rt})}
   catch(e){if(e.code==='auth'){record();oauthStorage().removeItem(recoveryCell)}throw e}
   const s=sessionFrom(j,old);
   if(s.uid!==old.uid||!s.at||!s.rt)throw changed();
   await local(slot=>{checkLogout(slot,s);saveRecovery({...record(),s})});
  }
  async function accessToken(refused){
   const old=record().s;await local(slot=>checkLogout(slot,old));
   if(refused?old.at!==refused:now()<old.exp-60000)return old.at;
   // The display check and the consent action may overlap. Rotate a refresh
   // token only once and re-check which pending account owns the result.
   if(recoveryRefresh?.id!==pending.id){
    const promise=refresh(old);
    recoveryRefresh={id:pending.id,promise};
    const done=()=>{if(recoveryRefresh?.promise===promise)recoveryRefresh=null};
    promise.then(done,done);
   }
   await recoveryRefresh.promise;return record().s.at;
  }
  return {record,client:{current:()=>({uid:record().s.uid}),token:accessToken}};
 }
 async function recoveryNeedsPassword(){
  const context=recoveryContext(readRecovery());
  if(context.record().box)return false;
  try{
   await root.HappyStore.verifyLegacyKey({account:context.client,legacyKey:null,url,key:apikey,fetch:request});
   context.record();return false;
  }catch(e){
   context.record();if(e.code==='legacy_password')return true;throw e;
  }
 }
 function completeRecovery(previousPassword){
  const pending=readRecovery();
  if(stopped||!pending||session||disk())return Promise.reject(changed());
  if(recoveryRun?.id===pending.id)return recoveryRun.promise;
  const {record,client}=recoveryContext(pending);
  const purpose='recovery:'+pending.id;
  const promise=(async()=>{
   const uid=record().s.uid;
   const old=await recoveryKey(previousPassword,uid,pending.box,purpose);
   const state=await migrateWith(client,action=>keyRequest(action,client.token,record),old?.key||null,async verified=>{
    // Only a verified passphrase is cached for a retry; the passphrase itself
    // never travels to Auth or the key service and is never written to disk.
    const box=verified?await wrap(record().s,old.raw,o.app,purpose):null;
    await local(slot=>{const p=record();checkLogout(slot,p.s);saveRecovery({...p,box,consent:true,migrating:true})});
   });
   record();await offerToSignedInApps(uid,old?.raw,state.key);
   const cipher=await commit(()=>({...record().s,keyVersion:2,migrating:false}),state.key);
   oauthStorage().removeItem(recoveryCell);
   await root.HappyStore.prepareLocal({uid,cipherKey:cipher,backend:o.backend,indexedDB:o.indexedDB});
   return 'ok';
  })();
  recoveryRun={id:pending.id,promise};
  const done=()=>{if(recoveryRun?.promise===promise)recoveryRun=null};
  promise.then(done,done);return promise;
 }
 async function refreshKey(){
  if(!session||session.keyVersion===2)return false;
  const who=mine();
  if(await acceptOffer())return true;
  const state=await ownedRequest('open',who);
  if(state.state==='legacy')return false;
  if(state.state==='migrating')await beginMigration();else await activate(state,who);
  return true;
 }
 function resume(){
  if(stopped)return;
  if(session&&deletionConfirmed(session.uid)){clearDeletedSessions(session.uid);return}
  if(session?.unsent)sendPermits().catch(()=>{});
  if(session?.migrating)return beginMigration().catch(()=>{});
  if(!session&&readRecovery()?.consent)return completeRecovery().catch(()=>{});
 }
 async function load(){await resumeRemoval();await adopt();await acceptOffer();await resume()}

 /* повторить письмо подтверждения регистрации */
 const resend=email=>auth('resend',{type:'signup',email});
 /* письмо со ссылкой для нового пароля */
 const recover=email=>auth(withBack('recover'),{email});
 /* сведения аккаунта с сервера: почта, ожидающая подтверждения новая почта, имя, разрешения, когда создан */
 async function user(){
  const who=mine(),j=await auth('user',null,await token(),'GET');
  if(session&&mine()===who&&identity(disk())===who&&j?.id===session.uid){
   await update(who,s=>{
    const next={...s,email:j.email||s.email,name:String(j.user_metadata?.display_name||s.name||''),google:hasGoogle(j,s.google),permits:newest(s.permits,permitsOf(j.user_metadata))};
    if(next.email!==s.email||next.name!==s.name||next.google!==!!s.google||permitNames.some(n=>next.permits[n]!==s.permits?.[n]))return next;
   });
  }
  return {email:(j&&j.email)||'',newEmail:(j&&j.new_email)||'',created:Date.parse(j?.created_at)||0};
 }
 /* смена почты: прежняя действует, пока новую не подтвердят по ссылке */
 async function changeEmail(email){const j=await auth(withBack('user'),{email},await token(),'PUT');return {email:(j&&j.email)||'',newEmail:(j&&j.new_email)||''}}
 /* по ссылке из письма: кто это и новый пароль (ключ ссылки — не вход приложения) */
 const linkUser=async access=>{const j=await auth('user',null,access,'GET');return {email:(j&&j.email)||'',id:(j&&j.id)||''}};
 const setPassword=(access,password)=>auth('user',{password},access,'PUT');
 function onStorage(e){
  if(stopped)return;
  if(e.key?.startsWith(removalPrefix)&&['cleanup','done'].includes(e.newValue)){
   clearDeletedSessions(e.key.slice(removalPrefix.length));return;
  }
  if(e.key===offerCell(o.app)&&e.newValue){acceptOffer().catch(()=>{});return}
  if(e.key===null||e.key===CELL)adopt().catch(()=>{});
 }
 function onPageShow(e){googleLeaving=null;if(e.persisted)load().catch(()=>{});else resume()}
 if(events&&events.addEventListener){events.addEventListener('storage',onStorage);events.addEventListener('online',resume);events.addEventListener('pageshow',onPageShow)}
 const api={
  load,current,permits,permit,signInGoogle:consent=>startGoogle(false,undefined,undefined,consent),linkGoogle:(password,signal)=>startGoogle(true,password,signal),finishGoogle,pendingRecovery,recoveryNeedsPassword,completeRecovery,cancelRecovery,beginMigration,refreshKey,signIn,signUp,signOut,deleteAccount,token,rename,resend,recover,user,changeEmail,linkUser,setPassword,
  app:o.app,cell:CELL,
  keyVersion:()=>current()?.keyVersion||0,
  cipherKey:version=>(version===undefined||current()?.keyVersion===version)?key:null,
  onChange(fn){listeners.add(fn);return ()=>listeners.delete(fn)},
  close(){stopped=true;listeners.clear();if(events&&events.removeEventListener){events.removeEventListener('storage',onStorage);events.removeEventListener('online',resume);events.removeEventListener('pageshow',onPageShow)}}
 };
 return api;
}
root.HappyAccount={create,deriveKey,cellOf,LEGACY,APPS,CLOUD,ITERATIONS};
})(typeof globalThis!=='undefined'?globalThis:this);
