/* Копия на устройстве для Day и Sport (shared/happy-shell-worker.js), 21.12.2026 — шаги ускорения 1 и 2:
   страница и файлы с ?v= открываются из копии без ожидания сети; новая страница с сайта попадает в копию в фоне и
   только вместе со всеми своими файлами (следующее открытие — новая версия, и без сети тоже); адрес возврата Google
   с параметрами не подменяется; общие картинки assets/sport-icons/vN и assets/exercise-media/vN — сначала из копии.
   Запуск: node scripts/check-shell-worker.mjs */
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const code=await readFile(new URL('../shared/happy-shell-worker.js',import.meta.url),'utf8');
const ORIGIN='https://amurio.app',SCOPE=ORIGIN+'/day-62/';
function site(pages){
 const calls=[];let online=true;
 const fetch=async(input,init={})=>{
  const url=String(typeof input==='string'?input:input.url||input);calls.push(url);
  if(!online)throw new TypeError('offline');
  const body=pages[url.split('#')[0]];
  if(body==null)return {ok:false,status:404,type:'basic',clone(){return this},text:async()=>''};
  const r={ok:true,status:200,type:'basic',url,body,clone(){return {...r}},text:async()=>body};return r;
 };
 return {fetch,calls,set online(v){online=v},pages};
}
function worker(net){
 const stores=new Map(),listeners={};
 const caches={open:async n=>{if(!stores.has(n))stores.set(n,new Map());const m=stores.get(n);return {
  match:async r=>{const u=typeof r==='string'?r:r.url||r.href||String(r);const x=m.get(u);return x?{...x,clone(){return {...x}},text:async()=>x.body}:undefined},
  put:async(r,res)=>{m.set(typeof r==='string'?r:r.url||r.href||String(r),res)},
  addAll:async reqs=>{for(const q of reqs){const res=await net.fetch(q.url);if(!res.ok)throw Error('addAll '+q.url);m.set(q.url,res)}}}},
  keys:async()=>[...stores.keys()],delete:async n=>stores.delete(n)};
 const self={registration:{scope:SCOPE},location:{href:SCOPE+'sw.js?v=62.30-7'},addEventListener:(t,f)=>listeners[t]=f,skipWaiting:async()=>{},clients:{claim:async()=>{}}};
 new Function('self','caches','fetch','Request','URL',code)(self,caches,net.fetch,class{constructor(u){this.url=u}},URL);
 const run=async(type,ev)=>{const waits=[];let resp;ev.waitUntil=p=>waits.push(p);ev.respondWith=p=>{resp=p};listeners[type](ev);await Promise.all(waits);return {resp:resp&&await resp,waits}};
 return {stores,run,
  open:async(url,mode='no-cors')=>{const waits=[];let resp=null;const ev={request:{method:'GET',url,mode},waitUntil:p=>waits.push(p),respondWith:p=>{resp=p}};listeners.fetch(ev);return {resp:resp?await resp:null,settle:()=>Promise.all(waits)}}};
}
let n=0;const ok=(name)=>{n++;console.log('ok · '+name)};
const page=v=>`<!doctype html><link rel="stylesheet" href="./a.css?v=${v}"><script src="./app.js?v=${v}"></script><script src="./shared/x.js?v=${v}"></script>`;
const pages={[SCOPE+'index.html']:page('62.30'),[SCOPE+'a.css?v=62.30']:'body{}',[SCOPE+'app.js?v=62.30']:'1',[SCOPE+'shared/x.js?v=62.30']:'2',
 [ORIGIN+'/assets/sport-icons/v2/base/01_barbell.webp']:'IMG'};
const net=site(pages),w=worker(net);
await w.run('install',{});await w.run('activate',{});
ok('установка: страница и её файлы в копии');

net.calls.length=0;
let r=await w.open(SCOPE,'navigate');assert.equal(r.resp.body,page('62.30'));
assert.equal(net.calls.length,1,'страница отдана из копии, в сеть ушла только фоновая сверка');await r.settle();
r=await w.open(SCOPE+'app.js?v=62.30');assert.equal(r.resp.body,'1');
r=await w.open(SCOPE+'a.css?v=62.30');assert.equal(r.resp.body,'body{}');
assert.equal(net.calls.length,1,'файлы с ?v= — из копии, без сети');
ok('повторное открытие: страница и файлы с ?v= из копии, в сети одна фоновая сверка страницы');

net.online=false;r=await w.open(SCOPE,'navigate');assert.equal(r.resp.body,page('62.30'));await r.settle();
r=await w.open(SCOPE+'shared/x.js?v=62.30');assert.equal(r.resp.body,'2');
ok('без сети открывается так же');net.online=true;

/* выпуск 62.31 на сайте */
pages[SCOPE+'index.html']=page('62.31');pages[SCOPE+'a.css?v=62.31']='body{color:red}';pages[SCOPE+'app.js?v=62.31']='3';pages[SCOPE+'shared/x.js?v=62.31']='4';
r=await w.open(SCOPE,'navigate');assert.equal(r.resp.body,page('62.30'),'это открытие — прежняя версия, без ожидания');await r.settle();
net.online=false;
r=await w.open(SCOPE,'navigate');assert.equal(r.resp.body,page('62.31'),'следующее открытие — новая');await r.settle();
for(const [f,b] of [['a.css?v=62.31','body{color:red}'],['app.js?v=62.31','3'],['shared/x.js?v=62.31','4']]){r=await w.open(SCOPE+f);assert.equal(r.resp.body,b,'новая версия целиком в копии: '+f)}
net.online=true;
ok('новый выпуск: в фоне скачан целиком, виден со следующего открытия, работает без сети');

/* сайт отдал страницу, а один файл — 404: в копии остаётся прежняя целая версия */
pages[SCOPE+'index.html']=page('62.32');pages[SCOPE+'a.css?v=62.32']='x';
r=await w.open(SCOPE,'navigate');await r.settle();r=await w.open(SCOPE,'navigate');assert.equal(r.resp.body,page('62.31'));await r.settle();
ok('недокачанный выпуск в копию не попадает');

net.calls.length=0;r=await w.open(SCOPE+'?code=abc','navigate');assert.equal(r.resp,null,'адрес возврата Google — мимо копии');
ok('вход через Google не подменяется копией');

net.calls.length=0;r=await w.open(ORIGIN+'/assets/sport-icons/v2/base/01_barbell.webp');assert.equal(r.resp.body,'IMG');
r=await w.open(ORIGIN+'/assets/sport-icons/v2/base/01_barbell.webp');assert.equal(net.calls.length,1,'иконка второй раз — из копии');
net.online=false;r=await w.open(ORIGIN+'/assets/sport-icons/v2/base/01_barbell.webp');assert.equal(r.resp.body,'IMG');net.online=true;
ok('иконки Sport: сеть только в первый раз, потом и без сети');
console.log('Копия на устройстве: '+n+' проверок прошли.');
