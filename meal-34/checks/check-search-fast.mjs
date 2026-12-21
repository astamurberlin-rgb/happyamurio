/* Meal · ускорение поиска (шаг 4, 21.12.2026, его «Все 7 шагов»): searchPool отдаёт в оценку только продукты, где для
   каждого слова запроса нашлось подходящее слово. Проверка: на настоящих каталогах ветки meal-libraries (MEXT, USDA,
   CIQUAL, CoFID, KFCT…) и базовом списке Meal выдача searchLib — те же продукты в том же порядке, что полным перебором,
   на 400 запросах (1500 проверены 21.12.2026) (начала слов длиной 1–7, слова целиком, другие формы, пары слов, «сыр/сырой»), и быстрее.
   Запуск: node meal-34/checks/check-search-fast.mjs */
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {gunzipSync} from 'node:zlib';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const app=new URL('../',import.meta.url),repo=new URL('../',app);
const REF=process.env.HAPPY_LIBRARIES_REF||'origin/meal-libraries';
const show=p=>execFileSync('git',['show',REF+':'+p],{cwd:repo,maxBuffer:512*1024*1024});
const html=await readFile(new URL('index.html',app),'utf8');
const cut=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);assert.ok(i>=0&&j>i,'нет куска '+a);return html.slice(i,j)};
const manifest=JSON.parse(show('manifest.json'));
const lib=id=>{const e=manifest.libraries[id];if(!e)return null;const p=e.url.split('/data/')[1];let b=execFileSync('git',['show',e.url.match(/\/([a-f0-9]{40})\//)[1]+':data/'+p],{cwd:repo,maxBuffer:512*1024*1024});if(e.encoding==='gzip')b=gunzipSync(b);return JSON.parse(b)};
/* правила слов — настоящие, из index.html и sources.js; функции в одном контексте, как на странице */
const src=await readFile(new URL('sources.js',app),'utf8');
const code=`var window={};${src}
var MealSources=window.MealSources;
function norm(s){ return String(s).toLowerCase().replace(/ё/g,'е') }
${cut('/* ── сравнение слов ──','/* в библиотеке: 2 — то же слово')}
function sim(a,b){ var r=wRel(a,b); return r>=3?2:r>=2.7?1.8:r>=1.6?1:0 }
${cut('var SEARCH_IX=null;','function searchLib(q){')}
function score(f,toks){
    if(f.req&&!f.req.every(function(alt){ return toks.some(function(t){ return alt.some(function(a){ return t.indexOf(a)===0||(t.length>=2&&a.indexOf(t)===0) }) }) })) return {f:f,s:0};
    var s=0, ok=true;
    toks.forEach(function(t){
      var v=0;
      var pre=function(w){ return w.indexOf(t)===0&&(typeof MealSources==='undefined'||MealSources.wordHit(t,w)) };
      f.w.forEach(function(w){ var x=w===t?3:pre(w)?2:sim(t,w)>=1.8?1.5:0; if(x>v) v=x });
      if(!v&&norm(f.n).split(/[^a-zа-я0-9%]+/).some(pre)) v=2;
      if(!v) ok=false; s+=v;
    });
    return ok?{f:f,s:s+(f.src==='Мои'?0.5:0)}:{f:f,s:0};
}
function run(list,q){ q=norm(q||'').trim(); var toks=q.split(/[^a-zа-я0-9%]+/).filter(Boolean);
  return list.map(function(f){return score(f,toks)}).filter(function(x){ return x.s>=1 }).sort(function(a,b){ return b.s-a.s }).slice(0,12).map(function(x){ return x.f.id }) }
function full(q){ return run(LIST,q) }
function fast(q){ q=norm(q||'').trim(); var toks=q.split(/[^a-zа-я0-9%]+/).filter(Boolean); return run(searchPool(toks),q) }
return {full:full,fast:fast,setList:function(l){LIST=l;SEARCH_IX=null}};`;
/* сам кусок поиска в index.html действительно зовёт searchPool и оценивает тем же правилом */
const sl=cut('function searchLib(q){','/* дальше — база BLS');
assert.ok(sl.includes('var lib=searchPool(toks).map(function(f){'),'searchLib берёт продукты из searchPool');
assert.ok(sl.includes("f.w.forEach(function(w){ var x=w===t?3:pre(w)?2:sim(t,w)>=1.8?1.5:0; if(x>v) v=x });"),'правило оценки в searchLib прежнее');
const ctx=new Function('var LIST=[];'+code)();
/* список как после пересборки: базовые продукты Meal, свои, каталоги */
const base=vm.runInContext('('+cut('var BASE=[','\n];').slice(9)+'\n])',vm.createContext({}));
const norm=s=>String(s).toLowerCase().replace(/ё/g,'е'),split=s=>norm(s).split(/[^a-zа-я0-9%]+/).filter(w=>w.length>1);
const LIST=[];
base.forEach(r=>{const ws=r[2].split(' '),req=ws.filter(w=>w[0]==='!').map(w=>norm(w.slice(1)).split('|'));const w=[];
 ws.filter(x=>x[0]!=='!').concat(norm(r[1]).split(/[^a-zа-я0-9%]+/)).forEach(x=>{x=norm(x);if(x.length>1&&!w.includes(x))w.push(x)});
 LIST.push({id:r[0],n:r[1],w,req:req.length?req:null,src:r[8]})});
LIST.push({id:'own1',n:'Сырники мамины',w:['сырники','мамины'],src:'Мои'},{id:'own2',n:'Творог мой',w:['творог','мой'],src:'Мои'});
let catalogs=0;
for(const id of ['mext','usda','ciqual','cofid','kfct','usdaf','game']){const d=lib(id);if(!d)continue;catalogs++;
 for(const f of (d.foods||[])){const n=(f.names&&(f.names.ru||f.names.en))||'';if(!n)continue;
  LIST.push({id:id+':'+(f.code||f.id),n,w:[...new Set(split(n).concat((f.aliases||[]).flatMap(split)))],src:id.toUpperCase()})}}
ctx.setList(LIST);
assert.ok(LIST.length>15000&&catalogs>=5,'каталоги загружены: '+LIST.length);
/* запросы */
const qs=new Set(['т','тв','тво','твор','творо','творог','сыр','сыро','сырой','сырок','сырники','сыр твердый','банан','бананы','яблоко зеленое','гречка вареная','куриная грудка','молоко 3','рис','лук зеленый','лук','перец','перца','утку','сливы','нут','мёд','медовик','кофе','9','%']);
const words=[...new Set(LIST.flatMap(f=>f.w))].sort();let seed=7;const rnd=n=>{seed=(seed*1103515245+12345)%2147483648;return seed%n};
while(qs.size<300){const w=words[rnd(words.length)];qs.add(w.slice(0,1+rnd(Math.min(7,w.length))))}
while(qs.size<400){const a=words[rnd(words.length)],b=words[rnd(words.length)];qs.add(a+' '+b.slice(0,2+rnd(5)))}
let tFull=0,tFast=0,n=0;
for(const q of qs){let t=performance.now();const a=ctx.full(q);tFull+=performance.now()-t;t=performance.now();const b=ctx.fast(q);tFast+=performance.now()-t;
 assert.equal(JSON.stringify(b),JSON.stringify(a),'выдача та же: «'+q+'»');n++}
console.log('Passed: '+n+' запросов на '+LIST.length+' продуктах ('+catalogs+' каталогов) — та же выдача в том же порядке; перебор '+(tFull/n).toFixed(1)+' мс на запрос, словарь '+(tFast/n).toFixed(1)+' мс (средн., этот компьютер).');
