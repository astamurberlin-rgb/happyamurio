/* Meal · каталоги по очереди (шаг 5 ускорения, 21.12.2026, его «Все 7 шагов»): BLS, USDA и мелкие файлы разбираются
   первыми, даже если MEXT, CIQUAL и другие запрошены раньше; остальные — по одному, после первых; открытие идёт по
   последнему сохранённому списку каталогов и не ждёт сеть, свежий список приходит в фоне.
   Запуск: node meal-34/checks/check-libraries-order.mjs */
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const code=await readFile(new URL('../food-libraries.js',import.meta.url),'utf8');
const MANIFEST='https://raw.githubusercontent.com/astamurberlin-rgb/happyamurio/meal-libraries/manifest.json';
const C='c'.repeat(40),libs={};
for(const id of ['bls','usda','mext','ciqual','cofid','kfct','game','desserts3']){const json=Buffer.from(JSON.stringify({id}));
 libs[id]={json,entry:{url:'https://raw.githubusercontent.com/astamurberlin-rgb/happyamurio/'+C+'/data/'+id+'.json',encoding:'json',bytes:json.length,sha256:createHash('sha256').update(json).digest('hex')}}}
const manifest=()=>({schema:'happy.food-libraries.v1',libraries:Object.fromEntries(Object.entries(libs).map(([k,v])=>[k,v.entry]))});
let manifestDelay=0;const log=[];
async function fakeFetch(u){u=String(u);
 if(u.startsWith(MANIFEST)){log.push('manifest');await new Promise(r=>setTimeout(r,manifestDelay));return new Response(JSON.stringify(manifest()),{status:200})}
 const hit=Object.values(libs).find(x=>x.entry.url===u);await new Promise(r=>setTimeout(r,hit.entry.url.includes('mext')?1:15));return new Response(hit.json,{status:200})}
const stores=new Map();
const caches={async open(n){if(!stores.has(n))stores.set(n,new Map());const m=stores.get(n);return {async match(k){const x=m.get(String(k));return x?new Response(x.slice(),{status:200}):undefined},async put(k,r){m.set(String(k),new Uint8Array(await r.arrayBuffer()))},async delete(k){return m.delete(String(k))}}}};
function page(){const order=[];const win={fetch:fakeFetch,caches,crypto:globalThis.crypto,Response,Blob,TextDecoder:class extends TextDecoder{decode(b){const s=super.decode(b);order.push(JSON.parse(s).id);return s}},DecompressionStream,DOMException,navigator:{},Date,JSON,Math,setTimeout};
 win.globalThis=win;vm.createContext(win);vm.runInContext(code,win);return {F:win.HappyFoodLibraries,order}}
// 1. Первое открытие: списка на устройстве нет — ждём его из сети, как раньше; MEXT и другие запрошены раньше BLS и USDA
let {F,order}=page();
const later=['mext','ciqual','cofid','kfct','game','desserts3'].map(id=>F.getJson(id));
const first=[F.getJson('usda'),F.getJson('bls')];
await Promise.all([...later,...first]);
assert.deepEqual(order.slice(0,2).sort(),['bls','usda'],'первыми разобраны BLS и USDA: '+order.join(','));
assert.deepEqual(order.slice(2),['mext','ciqual','cofid','kfct','game','desserts3'],'остальные — по одному, в порядке запроса');
// 2. Второе открытие: сеть медленная — список с устройства, файл не ждёт сеть
manifestDelay=3000;({F,order}=page());log.length=0;
const t=Date.now();await F.getJson('bls');assert.ok(Date.now()-t<1000,'BLS открылся, не дожидаясь списка из сети ('+(Date.now()-t)+' мс)');
assert.equal(log[0],'manifest','свежий список запрошен в фоне');
console.log('Passed: BLS и USDA первыми, остальные каталоги по одному; открытие по последнему списку каталогов, не дожидаясь сети.');
process.exit(0);
