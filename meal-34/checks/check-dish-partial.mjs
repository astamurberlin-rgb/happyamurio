/* Состав блюда по ингредиентам — правило Астамура 05.12.2026 (AGENTS.md, «Состав продуктов и своих блюд Meal»).
   «Нет данных» — только если показателя нет ни у одного ингредиента. Есть хотя бы у одного — сумма известных с пометкой
   «неполные данные» (поле partial); за полный итог она не выдаётся. Пустое у ингредиента — не ноль.
   Проверяется на настоящем каталоге MEXT (девять блюд Happy Meal: рамен, суши, поке — их состав считает само приложение),
   на карточке блюда, на отчёте за период и на своём рецепте с продуктом без состава. Числа пересчитываются здесь заново,
   независимо от кода приложения. Каталог — из ветки библиотек (HAPPY_LIBRARIES_REF, по умолчанию origin/meal-libraries). */
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {gunzipSync} from 'node:zlib';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const app=new URL('../',import.meta.url),repo=new URL('../',app);
const REF=process.env.HAPPY_LIBRARIES_REF||'origin/meal-libraries';
const show=p=>execFileSync('git',['show',REF+':'+p],{cwd:repo,maxBuffer:512*1024*1024});
const manifest=JSON.parse(show('manifest.json').toString('utf8'));
const mext=JSON.parse(gunzipSync(show('data/'+manifest.libraries.mext.url.split('/data/')[1])).toString('utf8'));

const win={};win.window=win;win.globalThis=win;for(const k of ['Intl','JSON','Number','Math','Object','Array','String','Set','Map','Promise','Error','RegExp','Date','console'])win[k]=globalThis[k];
win.escH=x=>String(x==null?'':x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ctx=vm.createContext(win);
for(const f of ['shared/meal-products-model.js','report.js','catalog.js','controls.js'])vm.runInContext(await readFile(new URL(f,app),'utf8'),ctx,{filename:f});
const {MealProducts:P,MealReport:R,MealCatalog:C,MealControls:V}=win;
const plain=x=>JSON.parse(JSON.stringify(x));

// 1. Само правило: сумма известных, пустое — не ноль
assert.deepEqual(plain(P.sumKnown([1,2,3],[10,20,30])),{value:140,known:3,missing:[],partial:false},'все известны — полный итог');
assert.deepEqual(plain(P.sumKnown([1,null,3],[10,20,30])),{value:100,known:2,missing:[1],partial:true},'у одного пусто — сумма известных, неполная');
assert.deepEqual(plain(P.sumKnown([null,undefined,NaN],[10,20,30])),{value:null,known:0,missing:[0,1,2],partial:false},'пусто у всех — «нет данных», не ноль');
assert.deepEqual(plain(P.sumKnown([0,0],[10,20])),{value:0,known:2,missing:[],partial:false},'ноль из базы — это число');
assert.deepEqual(plain(P.sumKnown([0,null],[10,20])),{value:0,known:1,missing:[1],partial:true},'ноль и пусто — 0 с пометкой, а не полный ноль');
assert.equal(P.sumKnown(['5',null],[1,1]).value,null,'строка — не число');

// 2. Девять блюд Happy Meal на настоящем MEXT: каждое поле пересчитано здесь заново
C.ingest(mext);C.addRecipes();
const dict={},list=[];C.append({},dict,list);
const dishes=list.filter(f=>f.catalogSource==='HM-JP');
assert.equal(dishes.length,9,'девять блюд: рамен, суши, поке');
const fieldOf=(food,def)=>def.kind==='standard'?P.value(food,def.key):(()=>{const x=food.composition.fields.find(y=>y.key===def.key&&y.unit===def.unit);return x&&x.status==='value'?x.value:null})();
const count={full:0,partial:0,none:0};
for(const dish of dishes){
 P.validate(dish);assert.equal(dish.revision,3,dish.n+': ревизия 3 — прежние записи дневника хранят свой снимок');
 const parts=dish.recipe.ingredients.map(i=>({food:dict[i.id],grams:i.grams,name:i.name})),mass=parts.reduce((s,i)=>s+i.grams,0);
 assert.ok(parts.every(i=>i.food)&&mass===dish.recipe.yieldGrams,dish.n+': ингредиенты и выход');
 assert.equal(new Set(dish.composition.fields.map(f=>f.key)).size,dish.composition.fields.length,dish.n+': показатели не повторяются');
 for(const f of dish.composition.fields){
  const values=parts.map(i=>fieldOf(i.food,f)),known=values.filter(v=>v!=null).length,where=dish.n+' · '+f.name;
  const sum=values.reduce((s,v,j)=>v==null?s:s+v*parts[j].grams,0)/mass;
  if(!known){count.none++;assert.equal(f.status,'missing',where+': нет ни у одного — «нет данных»');assert.equal(f.value,null,where);assert.equal(f.partial,undefined,where);assert.equal(P.partial(dish,f.key),false,where)}
  else{
   assert.equal(f.status,'value',where+': есть хотя бы у одного — число');assert.ok(Math.abs(f.value-sum)<=1e-12*Math.max(1,Math.abs(sum)),where+': сумма известных '+f.value+' ≠ '+sum);
   if(known===parts.length){count.full++;assert.equal(f.partial,undefined,where+': все известны — без пометки')}
   else{count.partial++;assert.equal(f.partial,true,where+': пометка «неполные данные»');
    assert.match(f.notes,/^Неполные данные: сумма известных значений\. Нет данных: /,where);
    for(const [j,v] of values.entries())assert.equal(f.notes.includes(parts[j].name),v==null,where+': в примечании названы ингредиенты без данных, и только они')}
  }
 }
}
assert.ok(count.full>0&&count.partial>0&&count.none>0,'есть и полные, и неполные, и пустые показатели');
// пример «было → стало»: у нигири с лососем углеводов нет только у рисового уксуса (2 г из 62 г)
const nigiri=dict['hmjp:salmon-nigiri'],carb=nigiri.composition.fields.find(f=>f.key==='carb');
assert.equal(carb.partial,true);assert.equal(Math.round(carb.value*100)/100,22.35,'углеводы нигири — сумма риса и лосося');assert.match(carb.notes,/Уксус рисовый/);
assert.equal(nigiri.c,carb.value,'углеводы карточки — та же сумма');assert.equal(P.partial(nigiri,'carb'),true);assert.equal(P.partial(nigiri,'kcal'),false,'калории известны у всех — без пометки');
assert.equal(nigiri.composition.fields.find(f=>f.key==='vA').status,'missing','витамина A (RE) нет ни у одного ингредиента MEXT — «нет данных»');

// 3. Карточка блюда: под неполной суммой — подпись «неполные данные», у полного числа и у прочерка её нет
const html=V.factsHTML(nigiri,100,'На 100 г'),rows=[...html.matchAll(/<div><dt>([\s\S]*?)<\/dt><dd>([\s\S]*?)<\/dd><\/div>/g)].map(m=>({title:m[1],value:m[2]}));
const row=t=>rows.find(r=>r.title===t),MARK='<small class="mc-partial">неполные данные</small>';
assert.ok(row('Углеводы').value.endsWith(MARK)&&/^22,4 г/.test(row('Углеводы').value),'углеводы: число и подпись: '+row('Углеводы').value);
assert.ok(!row('Калории').value.includes('mc-partial'),'калории — без подписи');assert.equal(row('Витамин A').value,'—','нет данных — прочерк без подписи');
const shown=nigiri.composition.fields.filter(f=>f.partial&&(f.kind==='standard'||!P.aliasOf(f.key))).length;
assert.equal(rows.filter(r=>r.value.includes('mc-partial')).length,shown,'подпись — у каждого неполного показателя карточки и только у них');
assert.equal((html.match(/mc-partial/g)||[]).length,shown);

// 4. Снимок записи дневника и своя копия блюда хранят пометку; число, вписанное человеком, — уже не сумма блюда
assert.equal(P.snapshot(nigiri).composition.fields.find(f=>f.key==='carb').partial,true,'снимок записи');
const copy=P.fromFood(nigiri,null,null,{copy:true});P.validate(copy);assert.equal(P.partial(copy,'carb'),true,'копия в «Мои продукты»');assert.equal(copy.c,carb.value);

// 5. Отчёт за период: неполная сумма входит в итог, но запись не считается «состав известен»
const db={sections:[{k:'am',t:'Завтрак'}],days:{'2026-12-05':{items:[{id:'a',sec:'am',fid:nigiri.id,g:124,q:2,u:'порция'},{id:'b',sec:'am',fid:'mext:01088',g:100,q:100,u:'г'}]}}};
const fs=R.fields(),recs=R.records(db,dict,{a:'2026-12-05',b:'2026-12-05'},()=>null),dishRow=recs.find(r=>r.foodId===nigiri.id),riceRow=recs.find(r=>r.foodId==='mext:01088');
assert.equal(dishRow.statuses.carb,'partial');assert.equal(dishRow.statuses.kcal,'value');assert.equal(dishRow.statuses.vA,'missing');
assert.ok(Math.abs(dishRow.values.carb-carb.value*1.24)<1e-9);assert.equal(riceRow.statuses.carb,'value');
const totals=R.aggregate(recs,fs);
assert.equal(totals.carb.known,1,'углеводы: состав известен у одной записи из двух');assert.equal(totals.carb.total,2);assert.ok(Math.abs(totals.carb.value-(dishRow.values.carb+riceRow.values.carb))<1e-9,'а в сумму вошли обе');
assert.equal(totals.kcal.known,2);assert.equal(totals.vA.value,null,'нет ни у одной записи — пусто');
assert.equal(R.aggregate([dishRow],fs).carb.value,dishRow.values.carb,'одна неполная запись — число есть');assert.equal(R.aggregate([dishRow],fs).carb.known,0);
// CSV: число остаётся числом, а в последней колонке названы показатели с неполной суммой; у обычного продукта она пустая
const table=R.csv(recs,fs).replace(/^﻿/,'').trim().split('\r\n').map(line=>line.match(/("(?:[^"]|"")*"|[^;]*)(;|$)/g).map(c=>c.replace(/;$/,'').replace(/^"|"$/g,'').replace(/""/g,'"'))),head=table[0],col=n=>head.indexOf(n);
const note=col('Неполные данные (сумма известных)'),carbCol=head.findIndex(h=>h.endsWith('[carb]')),dishLine=table.find(l=>l[col('ID продукта')]===nigiri.id),riceLine=table.find(l=>l[col('ID продукта')]==='mext:01088');
assert.equal(note,col('Состав добавки (снимок JSON)')+1,'новая колонка — в конце, прежние на своих местах');
assert.equal(dishLine[carbCol],String(Math.round(dishRow.values.carb*1e6)/1e6).replace('.',','),'в колонке углеводов — число');
assert.ok(dishLine[note].split('; ').includes('Углеводы'),'углеводы названы неполными');assert.ok(!dishLine[note].split('; ').includes('Калории'),'калории — нет');assert.equal(riceLine[note],'','у риса колонка пустая');

// 6. Свой рецепт («Мои рецепты»): калории и БЖУ по тому же правилу — настоящий код страницы
const page=await readFile(new URL('index.html',app),'utf8'),cut=(a,b)=>{const i=page.indexOf(a),j=page.indexOf(b,i);assert.ok(i>0&&j>i,a);return page.slice(i,j)};
const foods={beet:{id:'beet',n:'Свёкла',k:42,p:1.5,f:0.1,c:8.4},beef:{id:'beef',n:'Говядина',k:120,p:21,f:4,c:0},water:{id:'water',n:'Вода',k:0,p:0,f:0,c:0},
 spice:{id:'spice',n:'Приправа для борща',k:null,p:null,f:null,c:null},tuna:{id:'tuna',n:'Тунец',k:102,p:24.4,f:0.5,c:null},[nigiri.id]:nigiri};
const rc=vm.createContext({MealProducts:P,FOODS:foods,DB:{},Math,Object});
vm.runInContext(cut('function recipeSum(','function recipeNutAny(')+cut('function macroDots(','function renderCol('),rc);
const tidy=o=>{for(const k of ['k','p','f','c'])if(o[k]!=null)o[k]=Math.round(o[k]*1e6)/1e6;return o},sum=lines=>tidy(plain(vm.runInContext('recipeSum('+JSON.stringify(lines)+')',rc))),cap=(lines,min)=>vm.runInContext('recipeCap(recipeSum('+JSON.stringify(lines)+')'+(min?','+min:'')+')',rc),dots=lines=>vm.runInContext('macroDots(recipeSum('+JSON.stringify(lines)+'))',rc);
const borsch=[{fid:'beet',g:300},{fid:'beef',g:400},{fid:'water',g:1500}];
assert.deepEqual(sum(borsch),{part:{},k:606,p:88.5,f:16.3,c:25.2},'все продукты известны — полный итог, вода с нулём входит');assert.equal(cap(borsch),'606 ккал');assert.equal(cap(borsch,25),'25 мин · 606 ккал');
const spiced=borsch.concat([{fid:'spice',g:5}]);
assert.deepEqual(sum(spiced),{part:{k:true,p:true,f:true,c:true},k:606,p:88.5,f:16.3,c:25.2},'у приправы пусто — те же суммы известных, все четыре неполные');
assert.equal(cap(spiced),'606 ккал · неполные данные');assert.ok(!dots(spiced).includes('—'));
assert.deepEqual(sum([{fid:'tuna',g:100},{fid:'beet',g:100}]).part,{c:true},'углеводов нет у одного продукта — неполные только углеводы');
assert.deepEqual(sum([{fid:'spice',g:5}]),{part:{},k:null,p:null,f:null,c:null},'пусто у всех — «нет данных», не ноль');
assert.equal(cap([{fid:'spice',g:5}]),'нет данных');assert.equal((dots([{fid:'spice',g:5}]).match(/—/g)||[]).length,3,'БЖУ — прочерки, не нули');assert.match(dots([{fid:'spice',g:5}]),/белки нет данных, жиры нет данных, углеводы нет данных/);
assert.deepEqual(sum([{fid:'tuna',g:100}]),{part:{},k:102,p:24.4,f:0.5,c:null},'углеводов нет ни у одного — у них «нет данных», остальное полное');
assert.deepEqual(sum([{fid:null,g:50},{fid:'beet',g:100}]).part,{k:true,p:true,f:true,c:true},'строка без продукта — сумма неполная');
assert.deepEqual(sum([{fid:nigiri.id,g:62},{fid:'beet',g:100}]).part,{c:true},'в рецепте блюдо с неполными углеводами — сумма рецепта тоже неполная');

console.log('Passed: dish composition by ingredients — '+count.full+' complete, '+count.partial+' partial sums marked «неполные данные», '+count.none+' «нет данных» across 9 Happy Meal dishes on real MEXT; card caption, diary snapshot, own copy, period report (with the CSV column) and own-recipe totals follow the same rule.');
