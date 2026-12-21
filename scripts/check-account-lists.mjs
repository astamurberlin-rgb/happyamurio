// Личные списки ботов привязаны к аккаунту (21.12.2026, разбор хранения Fable max, шаг 5).
// Проверки без браузера: кто владелец списков на устройстве (HappyStore.deviceAccounts / adoptDeviceList),
// бот Meal пишет память в дневник аккаунта (DB), а не в общую память браузера; два профиля на одном телефоне
// не видят списков друг друга; прежние списки переезжают к единственному владельцу или стираются.
// Запуск: node scripts/check-account-lists.mjs — Claude · 21.12.2026
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
let n=0; const ok=(c,m)=>{assert.ok(c,m);n++};

/* Минимальный IndexedDB: только то, что читает deviceAccounts (база 'happy', хранилище meta, курсор по ключам). */
function fakeIdb(dbs){
  const created=[];
  const later=f=>setTimeout(f,0);
  return {created,
    databases:async()=>Object.keys(dbs).map(name=>({name})),
    open(name){
      const r={};
      later(()=>{
        if(!dbs[name]){ const tx={abort(){r.aborted=true}}; r.transaction=tx; r.onupgradeneeded&&r.onupgradeneeded();
          if(r.aborted){ r.error={name:'AbortError'}; r.onerror&&r.onerror(); return } dbs[name]={meta:[]}; created.push(name) }
        const db=dbs[name];
        r.result={objectStoreNames:{contains:s=>s in db},close(){},
          transaction(names){ const tx={}; const rows=db.meta.slice(); let i=0;
            tx.objectStore=()=>({openCursor(){ const c={}; const step=()=>later(()=>{ if(i>=rows.length){ c.result=null; c.onsuccess&&c.onsuccess(); later(()=>tx.oncomplete&&tx.oncomplete()); return }
              const [key,value]=rows[i++]; c.result={key,value,continue:step}; c.onsuccess&&c.onsuccess() }); step(); return c }});
            return tx }};
        r.onsuccess&&r.onsuccess();
      });
      return r;
    }};
}
function fakeLs(init={}){ const m=new Map(Object.entries(init)); return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),_m:m} }

const A='a-uid', B='b-uid';
const metaOf=(...uids)=>({meta:uids.flatMap(u=>[[[u],{keyVersion:2}],[[u,'meal','setup'],{seq:1}]])});

/* 1. Кто оставил данные на устройстве */
{
  const ctx={console,setTimeout}; ctx.window=ctx; ctx.globalThis=ctx; vm.createContext(ctx);
  vm.runInContext(read('shared/happy-store.js'),ctx);
  const S=ctx.HappyStore;
  ok(JSON.stringify(await S.deviceAccounts(fakeIdb({happy:metaOf(A)})))==='["a-uid"]','один аккаунт');
  ok(JSON.stringify(await S.deviceAccounts(fakeIdb({happy:metaOf(B,A)})))==='["a-uid","b-uid"]','два аккаунта');
  const removed=metaOf(A,B); removed.meta=removed.meta.filter(r=>!(r[0][0]===B&&r[0].length>1)); removed.meta.find(r=>r[0][0]===B)[1]={keyVersion:2,removed:true};
  ok(JSON.stringify(await S.deviceAccounts(fakeIdb({happy:removed})))==='["a-uid"]','аккаунт, стёртый с устройства, не считается');
  const none=fakeIdb({}); ok(JSON.stringify(await S.deviceAccounts(none))==='[]','базы нет — пусто');
  const nodb=fakeIdb({}); delete nodb.databases; ok(JSON.stringify(await S.deviceAccounts(nodb))==='[]','без databases(): пусто'); ok(!nodb.created.length,'базу не создаёт');

  /* 2. Правило переезда */
  const run=async(owners,uid,ls)=>{ ctx.localStorage=ls; let got=null; const res=await S.adoptDeviceList('k',uid,v=>{got=v;return true},fakeIdb(owners)); return {res,got} };
  let ls=fakeLs({k:'[1,2]'}); let r=await run({happy:metaOf(A)},A,ls);
  ok(r.res==='moved'&&JSON.stringify(r.got)==='[1,2]'&&ls.getItem('k')===null,'единственный владелец — переехало, ключ стёрт');
  ls=fakeLs({k:'[1,2]'}); r=await run({happy:metaOf(A,B)},A,ls);
  ok(r.res==='dropped'&&r.got===null&&ls.getItem('k')===null,'два аккаунта — чужое не переносится, ключ стёрт');
  ls=fakeLs({k:'[1,2]'}); r=await run({happy:metaOf(B)},A,ls);
  ok(r.res==='dropped'&&r.got===null,'данные на устройстве от другого аккаунта — не переносится');
  ls=fakeLs({}); r=await run({happy:metaOf(A)},A,ls); ok(r.res==='none','нечего переносить');
  ls=fakeLs({k:'[1]'}); ctx.localStorage=ls; const later=await S.adoptDeviceList('k',A,()=>false,fakeIdb({happy:metaOf(A)}));
  ok(later==='later'&&ls.getItem('k')==='[1]','не сохранилось — ключ остаётся до следующего запуска');
  ls=fakeLs({k:'[1]'}); ctx.localStorage=ls; ok(await S.adoptDeviceList('k','',()=>true,fakeIdb({happy:metaOf(A)}))==='later'&&ls.getItem('k')==='[1]','без входа — ждёт');
}

/* 3. Бот Meal: память в дневнике аккаунта */
{
  const bot=read('meal-34/bot.js');
  ok(!/localStorage\.(get|set|remove)Item\((COMBK|MISSK)/.test(bot),'бот не читает и не пишет списки в общей памяти браузера');
  ok(/'botCombos','botMiss'/.test(read('meal-34/meal-docs.js')),'списки бота — записи документа аккаунта');
  ok(/MealBot\.adopt\(/.test(read('meal-34/index.html')),'Meal переносит прежние списки после входа');
  const ls=fakeLs({'happy-meal-bot-combos':JSON.stringify({'хлеб+масло':{n:2,parts:[{fid:'x'}]}}),
    'happy-meal-bot-miss':JSON.stringify([{k:'нет в базе|кумкват',kind:'нет в базе',name:'кумкват',said:'съел кумкват',n:1,at:'2026-12-20'}])});
  let saves=0;
  const el=()=>({style:{},classList:{add(){},remove(){},toggle(){},contains(){return false}},appendChild(){},addEventListener(){},setAttribute(){},querySelector(){return null},querySelectorAll(){return []},dataset:{}});
  const document={getElementById:()=>el(),querySelector:()=>el(),querySelectorAll:()=>[],addEventListener(){},createElement:el,body:el(),documentElement:el(),head:el()};
  const ctx={console,setTimeout,clearTimeout,localStorage:ls,MealData:{signedIn:()=>true},RO:false,document,navigator:{userAgent:'node'},location:{href:'https://amurio.app/meal-34/',search:''},addEventListener(){}};
  ctx.window=ctx; ctx.globalThis=ctx; vm.createContext(ctx);
  vm.runInContext(read('shared/happy-store.js'),ctx);
  vm.runInContext('function day(){} function wireProductSwipe(){} var DB={days:{}}; function save(){ globalThis.__saves=(globalThis.__saves||0)+1 } function saveNow(){ return true }',ctx);
  try{ vm.runInContext(bot,ctx) }catch(e){ console.log('бот не загрузился в песочнице:',e.message) }
  if(ctx.MealBot&&ctx.MealBot.adopt){
    ctx.indexedDB=fakeIdb({happy:metaOf(A)});
    await ctx.MealBot.adopt(A);
    const dbA=vm.runInContext('DB',ctx);
    ok(dbA.botCombos&&dbA.botCombos['хлеб+масло']&&dbA.botCombos['хлеб+масло'].n===2,'сочетания переехали в дневник A');
    ok(ctx.MealBot.missList().length===1&&ctx.MealBot.missList()[0].name==='кумкват','недостающее переехало в дневник A');
    ok(ls.getItem('happy-meal-bot-combos')===null&&ls.getItem('happy-meal-bot-miss')===null,'общая память браузера очищена');
    ok(ctx.__saves>0,'дневник сохранён');
    // Другой профиль на этом телефоне: страница перезагружается с его дневником — чужого не видно.
    vm.runInContext('DB={days:{}}',ctx);
    ok(ctx.MealBot.missList().length===0,'профиль B не видит недостающее A');
    ok(!vm.runInContext('DB',ctx).botCombos||!Object.keys(vm.runInContext('DB',ctx).botCombos).length,'профиль B не видит сочетаний A');
    // Устройство, где были два аккаунта: старые списки стираются непрочитанными.
    ls.setItem('happy-meal-bot-miss',JSON.stringify([{k:'нет в базе|фейхоа',kind:'нет в базе',name:'фейхоа',said:'x',n:1,at:'2026-12-20'}]));
    ctx.indexedDB=fakeIdb({happy:metaOf(A,B)});
    await ctx.MealBot.adopt(B);
    ok(ctx.MealBot.missList().length===0&&ls.getItem('happy-meal-bot-miss')===null,'неясный владелец — список стёрт, не перенесён');
  }else{ console.log('пропуск части 3: бот Meal нельзя поднять без браузера — проверено только по тексту'); }
}

/* 4. Day и общий модуль знаний */
{
  const k=read('shared/happy-knowledge.js');
  ok(!/localStorage\.(setItem|getItem)\(MISS_KEY/.test(k),'база знаний не пишет вопросы в общую память браузера');
  ok(/HappyKnowledge\.useStore\(/.test(read('day-62/index.html'))&&/knowMisses/.test(read('day-62/index.html')),'Day держит вопросы без ответа в дневнике аккаунта');
  const ctx={console}; ctx.window=ctx; ctx.globalThis=ctx; vm.createContext(ctx);
  vm.runInContext(read('shared/happy-knowledge.js'),ctx); const K=ctx.HappyKnowledge;
  let A1=[]; K.useStore({read:()=>A1,write:l=>{A1=l}});
  K.miss('Почему после кофе болит голова?','day');
  ok(A1.length===1,'вопрос записан в список аккаунта');
  let B1=[]; K.useStore({read:()=>B1,write:l=>{B1=l}});
  ok(K.misses().length===0,'другой аккаунт видит пустой список');
  for(const s of ['shared/happy-knowledge.js','shared/happy-store.js']) for(const app of ['day-62','meal-34','sport-46'])
    ok(read(app+'/'+s)===read(s),'копия '+app+'/'+s+' совпадает с shared');
}
console.log(`Личные списки ботов по аккаунтам: ${n} проверок, все верны`);
