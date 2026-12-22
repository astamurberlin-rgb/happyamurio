/* Кавказская кухня 1.2 (Астамур 22.12.2026: «Мы можем исправить? И почему нет бета-каротина?», «Посмотри, что ещё не посчитано»).
   data/kav-1.2.json собран scripts/kav/build_kav12.py из чисел каталога 1.0, BLS 4.0 и восстановленных рецептов (kav12-recipes.json).
   Проверяет здесь заново, без сборщика: ни одно число 1.0 не изменилось; рецепт повторяет прежние числа своего блюда; каждое заполненное
   число — сумма известных ингредиентов; неполная сумма помечена в m[код].pt и не бывает нулём; бета-каротин есть у 17 из 19 блюд и не
   больше витамина A блюда; что не посчитано — пусто, а не ноль. Файл каталога — байт в байт результат сборщика. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {existsSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../../',import.meta.url)),REF=process.env.HAPPY_LIBRARIES_REF||'origin/meal-libraries';
const lib=p=>JSON.parse(execFileSync('git',['show',REF+':data/'+p],{cwd:root,maxBuffer:512*1024*1024}).toString('utf8'));
const raw=readFileSync(join(root,'data/kav-1.2.json')),N=JSON.parse(raw),O=lib('kav.json'),V=lib('kav-1.1.json'),BLS=lib('bls40.json'),K=N.keys;
const by=d=>Object.fromEntries(d.f.map(r=>[r[0],Object.fromEntries(d.keys.map((k,i)=>[k,r[4+i]]))])),n=by(N),o=by(O),v=by(V),b=by(BLS),pt=c=>N.m[c].pt||[];
assert.deepEqual(N.f.map(r=>r.slice(0,4)),O.f.map(r=>r.slice(0,4)),'коды, названия и порядок прежние');assert.equal(N.f.length,103);

// 1. Числа 1.0 те же; заполненное в 1.1 не пропало, а изменилось только там, где добавились травы, — и всегда в большую сторону
let empty=0,was=0,filled=0,refined=0;
for(const c in n)for(const k of K){const x=n[c][k];
 if(x==null)empty++;if(v[c][k]==null)was++;
 if(o[c][k]!=null){assert.equal(x,o[c][k],'число 1.0 изменилось: '+c+' '+k);continue}
 if(v[c][k]!=null){assert.ok(x!=null,'пропало: '+c+' '+k);if(x!==v[c][k]){refined++;assert.ok(c.startsWith('ZA')&&x>v[c][k]*.999,'уточнение не от трав: '+c+' '+k+' '+v[c][k]+' → '+x)}}
 else if(x!=null)filled++;
 if(x!=null){assert.ok(Number.isFinite(x)&&x>=0,c+' '+k);if(pt(c).includes(k))assert.notEqual(x,0,'неполная сумма 0 — «нет данных»: '+c+' '+k)}}
assert.deepEqual([was,filled,refined,empty],[678,379,126,299]);
for(const c in n){const {pt:_,...m}=N.m[c],{pt:__,...old}=O.m[c];assert.deepEqual(m,old,'порции и варианты прежние: '+c)}

// 2. Восстановленные рецепты: прежние числа повторяются, новые — сумма известных. Коэффициенты сохранности — по сборщику 1.0
const R=JSON.parse(readFileSync(join(root,'scripts/kav/kav12-recipes.json'),'utf8')),own=R['строки'],dry=b.R231000;
own['хмели-сунели']=Object.fromEntries(K.map(k=>[k,own['кориандр'][k]==null||dry[k]==null?null:.4*own['кориандр'][k]+.6*dry[k]]));
own['сушёные травы']=dry;own['сода']={...Object.fromEntries(K.map(k=>[k,0])),na:27370,salt:68.4};
const LOSS=new Set(['b1','b2','b3','b5','b6','b7','b9','b12','vC','vA','vE','bcar','alc','kcal','water']),close=(x,y)=>Math.abs(x-y)<=.0051*Math.abs(y)+1e-9;
let dishes=0,summed=0;
for(const [c,r] of Object.entries(R['рецепты'])){dishes++;
 const old=[],now=[];for(const [i,g] of Object.entries(r['граммы на 100 г готового'])){old.push([own[i]||o[i]||b[i],g]);now.push([own[i]||n[i]||b[i],g])}
 const sum=(items,k)=>{let s=0,q=0;for(const [x,g] of items)if(x[k]!=null){s+=x[k]*g/100;q++}return q?s:null};
 let err=0,q=0;for(const k of K)if(!LOSS.has(k)&&!['vD','vK','carx'].includes(k)&&o[c][k]!=null){const e=Math.abs((sum(old,k)||0)-o[c][k])/Math.max(o[c][k],.002);assert.ok(e<.03,'рецепт не повторяет блюдо: '+c+' '+k+' '+e);err+=e;q++}
 assert.ok(q>20&&err/q<.005,'рецепт не повторяет блюдо: '+c+' '+err/q);
 for(const k of K)if(o[c][k]==null&&k!=='water'){const s=sum(now,k),all=now.every(([x])=>x[k]!=null);
  if(s==null||s===0&&!all)assert.equal(n[c][k],null,'взять неоткуда — пусто: '+c+' '+k);
  else{summed++;assert.equal(pt(c).includes(k),!all,'пометка неполной суммы: '+c+' '+k);if(!LOSS.has(k))assert.ok(close(n[c][k],s),c+' '+k+': '+n[c][k]+' ≠ '+s);else assert.ok(n[c][k]<=s*1.005&&n[c][k]>=s*.14,'потери при готовке: '+c+' '+k)}}
}
assert.equal(dishes,35);

// 3. Бета-каротин: 19 блюд были с витамином A без него
const bare=Object.keys(v).filter(c=>v[c].vA>0&&v[c].bcar==null),still=bare.filter(c=>n[c].bcar==null);
assert.equal(bare.length,19);assert.deepEqual(still.sort(),['ZA30','ZMAM03'],'копчёное мясо — в таблице нет, бозбаш — рецепт не восстановлен');
for(const c of bare)if(n[c].bcar!=null)assert.ok(n[c].bcar*1000/12<=n[c].vA*1.08+.5,'каротина не больше витамина A: '+c);
assert.equal(n.ZMAM05.bcar,2);assert.equal(n.ZG20.bcar,.855);assert.equal(n.ZMDG04.bcar,.585);
for(const c of ['ZG07','ZMAM03','ZMAM01','ZG12'])assert.deepEqual(n[c],o[c],'рецепт не восстановлен — блюдо прежнее: '+c);

// 4. Файл — результат сборщика; запись для лаборатории указывает на него
const dir=mkdtempSync(join(tmpdir(),'kav-'));
try{execFileSync('python3',['-I',join(root,'scripts/kav/build_kav12.py'),join(dir,'kav.json')],{cwd:root,stdio:'pipe'});assert.ok(readFileSync(join(dir,'kav.json')).equals(raw),'data/kav-1.2.json собран не этим сборщиком')}finally{rmSync(dir,{recursive:true})}
const extra=join(root,'scripts/lab/meal-libraries.extra.json');
if(existsSync(extra)){const e=JSON.parse(readFileSync(extra,'utf8')).kav3;if(e){assert.equal(e.bytes,raw.length);assert.equal(e.sha256,createHash('sha256').update(raw).digest('hex'));
 const [,commit,path]=e.url.match(/happyamurio\/([a-f0-9]{40})\/(data\/kav-1\.2\.json)$/);assert.ok(execFileSync('git',['show',commit+':'+path],{cwd:root,maxBuffer:64*1024*1024}).equals(raw),'по адресу записи лежит тот же файл')}}
console.log('Passed: Caucasian catalog 1.2 — '+filled+' empty numbers filled, '+refined+' refined, '+empty+' stay empty (no data); catalog 1.0 numbers unchanged; '+dishes+' recovered recipes repeat their dishes ('+summed+' numbers recomputed here); beta-carotene in 17 of 19 dishes.');
