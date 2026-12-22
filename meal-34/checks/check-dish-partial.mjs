/* Состав блюда по ингредиентам — правило Астамура 05.12.2026 (AGENTS.md, «Состав продуктов и своих блюд Meal»).
   «Нет данных» — только если показателя нет ни у одного ингредиента. Есть хотя бы у одного — сумма известных с пометкой
   «неполные данные» (поле partial в данных). На экране пометки нет: значки качества данных — для нас, во внутренней библиотеке
   (решение Астамура 05.12.2026). Пустое у ингредиента — не ноль.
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
assert.deepEqual(plain(P.sumKnown([0,null],[10,20])),{value:null,known:1,missing:[1],partial:false},'ноль (вода, соль) и пусто — «нет данных», а не 0 (Астамур 05.12.2026)');
assert.deepEqual(plain(P.sumKnown([0,2,null],[10,20,30])),{value:40,known:2,missing:[2],partial:true},'ноль, число и пусто — сумма известных');
assert.equal(P.sumKnown(['5',null],[1,1]).value,null,'строка — не число');

// 2. Девять блюд Happy Meal на настоящем MEXT: каждое поле пересчитано здесь заново
C.ingest(mext);C.addRecipes();
const dict={},list=[];C.append({},dict,list);
const dishes=list.filter(f=>f.catalogSource==='HM-JP');
assert.equal(dishes.length,9,'девять блюд: рамен, суши, поке');
const fieldOf=(food,def)=>def.kind==='standard'?P.value(food,def.key):(()=>{const x=food.composition.fields.find(y=>y.key===def.key&&y.unit===def.unit);return x&&x.status==='value'?x.value:null})();
const count={full:0,partial:0,none:0,zero:0};
for(const dish of dishes){
 P.validate(dish);assert.equal(dish.revision,3,dish.n+': ревизия 3 — прежние записи дневника хранят свой снимок');
 const parts=dish.recipe.ingredients.map(i=>({food:dict[i.id],grams:i.grams,name:i.name})),mass=parts.reduce((s,i)=>s+i.grams,0);
 assert.ok(parts.every(i=>i.food)&&mass===dish.recipe.yieldGrams,dish.n+': ингредиенты и выход');
 assert.equal(new Set(dish.composition.fields.map(f=>f.key)).size,dish.composition.fields.length,dish.n+': показатели не повторяются');
 for(const f of dish.composition.fields){
  const values=parts.map(i=>fieldOf(i.food,f)),known=values.filter(v=>v!=null).length,where=dish.n+' · '+f.name;
  const sum=values.reduce((s,v,j)=>v==null?s:s+v*parts[j].grams,0)/mass;
  const zero=known>0&&known<parts.length&&sum===0;   // известна только нулевая часть — «нет данных» (Астамур 05.12.2026)
  if(!known||zero){count.none++;if(zero)count.zero++;assert.equal(f.status,'missing',where+': нет ни у одного или сумма известных 0 — «нет данных»');assert.equal(f.value,null,where);assert.equal(f.partial,undefined,where);assert.equal(P.partial(dish,f.key),false,where)}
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
// 22.12.2026: витамин A у MEXT стоит в поле RAE — у блюда это готовое число (раньше строка была пустой); трансжиров нет ни у одного ингредиента
const nvA=nigiri.composition.fields.find(f=>f.key==='vA');assert.equal(nvA.status,'value');assert.ok(nvA.value>0);
assert.equal(nigiri.composition.fields.find(f=>f.key==='trans')?.status??'missing','missing','трансжиров нет ни у одного ингредиента MEXT — «нет данных»');

// 3. Карточка блюда: неполная сумма — обычным числом, без пометок и «≈»; где данных нет ни у одного ингредиента — прочерк
const html=V.factsHTML(nigiri,100,'На 100 г'),rows=[...html.matchAll(/<div><dt>([\s\S]*?)<\/dt><dd>([\s\S]*?)<\/dd><\/div>/g)].map(m=>({title:m[1],value:m[2]}));
const row=t=>rows.find(r=>r.title===t);
assert.equal(row('Углеводы').value,'22,4 г','углеводы — число без пометки: '+row('Углеводы').value);assert.equal(row('Витамин A').value,'4,5 мкг','витамин A — число таблицы');assert.equal(row('Хлорид').value,'—','нет данных — прочерк');
assert.ok(!/неполные|mc-partial|≈/.test(html),'на экране нет пометок качества данных');

// 4. Снимок записи дневника и своя копия блюда хранят пометку; число, вписанное человеком, — уже не сумма блюда
assert.equal(P.snapshot(nigiri).composition.fields.find(f=>f.key==='carb').partial,true,'снимок записи');
const copy=P.fromFood(nigiri,null,null,{copy:true});P.validate(copy);assert.equal(P.partial(copy,'carb'),true,'копия в «Мои продукты»');assert.equal(copy.c,carb.value);

// 5. Отчёт за период: неполная сумма входит в итог обычным числом; в CSV и PDF пометок нет
const db={sections:[{k:'am',t:'Завтрак'}],days:{'2026-12-05':{items:[{id:'a',sec:'am',fid:nigiri.id,g:124,q:2,u:'порция'},{id:'b',sec:'am',fid:'mext:01088',g:100,q:100,u:'г'}]}}};
const fs=R.fields(),recs=R.records(db,dict,{a:'2026-12-05',b:'2026-12-05'},()=>null),dishRow=recs.find(r=>r.foodId===nigiri.id),riceRow=recs.find(r=>r.foodId==='mext:01088');
assert.equal(dishRow.statuses.carb,'value');assert.equal(dishRow.statuses.vA,'value');assert.equal(dishRow.statuses.cl,'missing');assert.ok(Math.abs(dishRow.values.carb-carb.value*1.24)<1e-9);
const totals=R.aggregate(recs,fs);assert.ok(Math.abs(totals.carb.value-(dishRow.values.carb+riceRow.values.carb))<1e-9,'в сумму вошли обе записи');assert.equal(totals.cl.value,null,'нет ни у одной записи — пусто');
const csvText=R.csv(recs,fs);assert.ok(!/неполн/i.test(csvText),'CSV без пометок');

// 6. Свой рецепт («Мои рецепты»): калории и БЖУ по тому же правилу — настоящий код страницы
const page=await readFile(new URL('index.html',app),'utf8'),cut=(a,b)=>{const i=page.indexOf(a),j=page.indexOf(b,i);assert.ok(i>0&&j>i,a);return page.slice(i,j)};
const foods={beet:{id:'beet',n:'Свёкла',k:42,p:1.5,f:0.1,c:8.4},beef:{id:'beef',n:'Говядина',k:120,p:21,f:4,c:0},water:{id:'water',n:'Вода',k:0,p:0,f:0,c:0},
 spice:{id:'spice',n:'Приправа для борща',k:null,p:null,f:null,c:null},tuna:{id:'tuna',n:'Тунец',k:102,p:24.4,f:0.5,c:null},[nigiri.id]:nigiri};
const rc=vm.createContext({MealProducts:P,FOODS:foods,DB:{},Math,Object});
vm.runInContext(cut('function recipeSum(','function recipeNutAny(')+cut('function macroDots(','function renderCol('),rc);
const tidy=o=>{for(const k of ['k','p','f','c'])if(o[k]!=null)o[k]=Math.round(o[k]*1e6)/1e6;return o},sum=lines=>tidy(plain(vm.runInContext('recipeSum('+JSON.stringify(lines)+')',rc))),cap=(lines,min)=>vm.runInContext('recipeCap(recipeSum('+JSON.stringify(lines)+')'+(min?','+min:'')+')',rc),dots=lines=>vm.runInContext('macroDots(recipeSum('+JSON.stringify(lines)+'))',rc);
const borsch=[{fid:'beet',g:300},{fid:'beef',g:400},{fid:'water',g:1500}];
assert.deepEqual(sum(borsch),{k:606,p:88.5,f:16.3,c:25.2},'все продукты известны — полный итог, вода с нулём входит');assert.equal(cap(borsch),'606 ккал');assert.equal(cap(borsch,25),'25 мин · 606 ккал');
const spiced=borsch.concat([{fid:'spice',g:5}]);
assert.deepEqual(sum(spiced),{k:606,p:88.5,f:16.3,c:25.2},'у приправы пусто — те же суммы известных, без нуля и без пометки');
assert.equal(cap(spiced),'606 ккал');assert.ok(!dots(spiced).includes('—'));
assert.equal(sum([{fid:'tuna',g:100},{fid:'beet',g:100}]).c,8.4,'углеводов нет у тунца — сумма известных (свёкла)');
assert.deepEqual(sum([{fid:'spice',g:5}]),{k:null,p:null,f:null,c:null},'пусто у всех — «нет данных», не ноль');
assert.equal(cap([{fid:'spice',g:5}]),'нет данных');assert.equal((dots([{fid:'spice',g:5}]).match(/—/g)||[]).length,3,'БЖУ — прочерки, не нули');assert.match(dots([{fid:'spice',g:5}]),/белки нет данных, жиры нет данных, углеводы нет данных/);
assert.deepEqual(sum([{fid:'tuna',g:100}]),{k:102,p:24.4,f:0.5,c:null},'углеводов нет ни у одного — у них «нет данных», остальное полное');
assert.equal(sum([{fid:null,g:50},{fid:'beet',g:100}]).k,42,'строка без продукта — сумма известных');

// 7. Наши каталоги блюд по рецепту (05.12.2026): новые записи манифеста для 34.63 — uzbek2, home2, desserts3, kav2; прежние — для старых Meal
const L=manifest.libraries,fileOf=e=>{const b=show('data/'+e.url.split('/data/')[1]);return JSON.parse((e.encoding==='gzip'?gunzipSync(b):b).toString('utf8'))};
for(const id of ['uzbek2','home2','desserts3','kav2'])assert.ok(L[id],'в манифесте есть '+id+' (ветка '+REF+')');
const libsCode=await readFile(new URL('food-libraries.js',app),'utf8'),ed=vm.runInNewContext(libsCode.slice(libsCode.indexOf("const NEXT="),libsCode.indexOf('let manifestPending'))+';edition');
assert.equal(ed('uzbek',L),'uzbek2');assert.equal(ed('home',L),'home2');assert.equal(ed('desserts2',L),'desserts3');assert.equal(ed('kav',{...L,kav3:undefined}),'kav2');
assert.equal(ed('uzbek',{uzbek:{}}),'uzbek','новой записи нет — читаем прежнюю');
const near=(a,b)=>Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(a),Math.abs(b));
// 7a. Узбекская кухня: каждая сумма известных пересчитана здесь заново из ингредиентов самого файла
const uz=fileOf(L.uzbek2),uzOld=fileOf(L.uzbek),ING=Object.fromEntries(uz.ingredientCatalog.foods.map(x=>[x.id,x])),uzOldBy=Object.fromEntries(uzOld.foods.map(f=>[f.id,f]));
const ingVal=(i,k)=>{const s=ING[i.sourceId];if(!s)return null;let v=s.nutrients[k];if(v==null&&k==='carb'&&s.sourceNutrients&&s.sourceNutrients['1005']!=null&&s.sourceNutrients['1079']!=null)v=s.sourceNutrients['1005']-s.sourceNutrients['1079'];return v==null?null:v};
let uzPartial=0;
for(const f of uz.foods){
 P.validate(f);const r=f.recipe,calc=r.calculated&&typeof r.calculated==='object'?r.calculated:{},cf=Object.fromEntries((calc.fields||[]).map(x=>[x.key,x])),denom=calc.finishedMassGrams||r.yieldGrams;
 const known=k=>{let s=0,n=0;for(const i of r.ingredients){const v=ingVal(i,k);if(v==null||(cf[k]&&cf[k].missingIngredients.includes(i.sourceId)))continue;s+=v*i.grams/100;n++}return n?s/denom*100:null};
 for(const x of f.composition.fields){
  const o=uzOldBy[f.id].composition.fields.find(y=>y.key===x.key);
  if(!x.partial){assert.deepEqual([x.value,x.status],[o.value,o.status],'прежнее число не тронуто: '+f.id+' '+x.key);continue}
  uzPartial++;assert.equal(x.status,'value');assert.notEqual(x.value,0,'неполная сумма 0 — «нет данных»: '+f.id+' '+x.key);assert.match(x.notes,/^Неполные данные/);assert.ok(r.ingredients.length>1,'пометка только у блюд по рецепту');
  if(!f.id.startsWith('hmuz:nishalda'))assert.equal(o.status,'missing','суммой стало пустое число: '+f.id+' '+x.key);
  const v=x.key==='salt'&&calc.saltEquivalentMethod?known('na')*2.5/1000:known(x.key);assert.ok(near(v,x.value),'сумма известных '+f.id+' '+x.key+': '+x.value+' ≠ '+v);
  assert.equal(P.partial(f,x.key),true);
 }
 if(f.composition.fields.some(x=>x.partial))assert.ok(f.revision>uzOldBy[f.id].revision,'новая ревизия — записи дневника хранят прежний снимок: '+f.id);
}
assert.equal(uzPartial,1937,'узбекская кухня: 1937 сумм известных (неполная сумма 0 — «нет данных»)');
// 7b. Домашние блюда: ключи неполных сумм — в m[код].pt; прежние числа те же; приложение ставит пометку строке каталога
const home=fileOf(L.home2),homeOld=fileOf(L.home),HK=home.keys,hOld=Object.fromEntries(homeOld.f.map(r=>[r[0],r]));let homePartial=0;
for(const r of home.f){
 const pt=new Set((home.m[r[0]]||{}).pt||[]);
 HK.forEach((k,i)=>{const was=hOld[r[0]][4+i],now=r[4+i];
  if(pt.has(k)){homePartial++;assert.equal(was,null,'суммой стало пустое: '+r[0]+' '+k);assert.notEqual(now,0,'неполная сумма 0 — «нет данных»: '+r[0]+' '+k);assert.ok(Number.isFinite(now),'сумма — число: '+r[0]+' '+k)}
  else assert.equal(now,was,'прежнее число не тронуто: '+r[0]+' '+k)});
}
assert.equal(homePartial,318,'домашние блюда: 318 сумм известных');
const page7=await readFile(new URL('index.html',app),'utf8'),kav=vm.createContext({KAV_M:{ZRU51:home.m.ZRU51},Object});
vm.runInContext(page7.slice(page7.indexOf('function kavOf('),page7.indexOf('function blsVal(')),kav);
const soup=vm.runInContext("kavPor({id:'bls:ZRU51',b:'ZRU51',por:{}})",kav),HKI=Object.fromEntries(HK.map((k,i)=>[k,i])),homeRow=Object.fromEntries(home.f.map(r=>[r[0],r]));
assert.ok(soup.pt.includes('fe'),'железо супа — неполная сумма (у соли нет железа)');assert.ok(!soup.pt.includes('b3'),'b3 файла — b3ne приложения');
win.blsVal=(code,key)=>{const r=homeRow[code],i=HKI[key==='b3ne'?'b3':key];return r&&i!=null?r[4+i]:null};
const soupFood={...plain(soup),n:'Суп с фрикадельками',src:'BLS',k:win.blsVal('ZRU51','kcal'),p:win.blsVal('ZRU51','prot'),f:win.blsVal('ZRU51','fat'),c:win.blsVal('ZRU51','carb')};
assert.equal(P.partial(soupFood,'fe'),true);assert.equal(P.partial(soupFood,'kcal'),false);
const soupHtml=V.factsHTML(soupFood,300,'Тарелка'),soupRows=[...soupHtml.matchAll(/<div><dt>([\s\S]*?)<\/dt><dd>([\s\S]*?)<\/dd><\/div>/g)].map(m=>({title:m[1],value:m[2]}));
assert.match(soupRows.find(x=>x.title==='Железо').value,/^[\d,]+ мг$/,'карточка супа: железо — число без пометки');assert.ok(!/неполные|≈/.test(soupHtml));
const soupRec=R.records({sections:[{k:'am',t:'Обед'}],days:{'2026-12-05':{items:[{id:'s',sec:'am',fid:'bls:ZRU51',g:300,q:1,u:'тарелка'}]}}},{'bls:ZRU51':soupFood},{a:'2026-12-05',b:'2026-12-05'},win.blsVal)[0];
assert.ok(soupRec.values.fe>0,'отчёт: железо супа — сумма известных');
// 7d. Кавказская кухня 1.1: абхазская часть ZA по найденным рецептам; прежние числа те же, другие кухни не тронуты
const kv=fileOf(L.kav2),kvOld=fileOf(L.kav),KK=kv.keys,kOld=Object.fromEntries(kvOld.f.map(r=>[r[0],r])),kNew=Object.fromEntries(kv.f.map(r=>[r[0],r]));let kavFilled=0;
for(const r of kv.f){const o=kOld[r[0]];KK.forEach((k,i)=>{const was=o[4+i],now=r[4+i];
 if(was!=null)assert.equal(now,was,'прежнее число не тронуто: '+r[0]+' '+k);
 else if(now!=null){kavFilled++;if((kv.m[r[0]].pt||[]).includes(k))assert.notEqual(now,0,'неполная сумма 0 — «нет данных»: '+r[0]+' '+k);assert.ok(r[0].startsWith('ZA'),'заполнены только абхазские блюда: '+r[0]);assert.ok(Number.isFinite(now))}});
 if(!r[0].startsWith('ZA'))assert.deepEqual(kv.m[r[0]],kvOld.m[r[0]],'мета других кухонь та же: '+r[0]);}
assert.equal(kavFilled,422,'кавказская кухня: 422 пустых стали суммой известных');
const BLS=JSON.parse(show('data/bls40.json').toString('utf8')),BK=Object.fromEntries(BLS.keys.map((k,i)=>[k,i])),bls=(c,k)=>BLS.f.find(r=>r[0]===c)[4+BK[k]],kn=(c,k)=>kNew[c][4+KK.indexOf(k)];
assert.ok(near(kn('ZA39','fe'),+((bls('G554100','fe')*5+bls('G490100','fe')*0.5)/666.6*100).toPrecision(4)),'железо аджики: перец и чеснок (у соли и трав — нет данных)');
assert.equal(bls('G480100','ala'),null,'у лука в BLS нет аланина');
assert.ok(near(kn('ZA34A','ala'),+((bls('V122100','ala')*10+bls('Q320000','ala')*0.3+bls('N110000','ala')*3+kn('ZA39','ala')*0.3)/920*100).toPrecision(4)),'аланин тура тушёного: сумма известных без лука');
assert.ok(kv.m.ZA34A.pt.includes('ala')&&!kv.m.ZA34A.pt.includes('kcal'),'пометка — только у неполных сумм');
const kavCtx=vm.createContext({KAV_M:{ZA34A:kv.m.ZA34A},Object});vm.runInContext(page7.slice(page7.indexOf('function kavOf('),page7.indexOf('function blsVal(')),kavCtx);
assert.ok(vm.runInContext("kavPor({id:'bls:ZA34A',b:'ZA34A',por:{}})",kavCtx).pt.includes('ala'),'приложение переносит пометку кавказской кухни в продукт');
// 7c. Десерты: две сборки из готовых компонентов — сумма известных компонентов
const ds=fileOf(L.desserts3),dsCode=await readFile(new URL('desserts.js',app),'utf8'),dwin={...win};dwin.window=dwin;dwin.globalThis=dwin;const dctx=vm.createContext(dwin);
for(const f of ['shared/meal-products-model.js','report.js','sources.js'])vm.runInContext(await readFile(new URL(f,app),'utf8'),dctx,{filename:f});vm.runInContext(dsCode,dctx,{filename:'desserts.js'});
dwin.MealDesserts.ingest(structuredClone(ds));const cake=dwin.MealDesserts.foods().find(f=>f.id==='hmdessert:cheesecake-strawberry-90-10');
const cakePartial=cake.composition.fields.filter(x=>x.partial);assert.ok(cakePartial.length>0&&cakePartial.every(x=>x.status==='value'&&/^Неполные данные/.test(x.notes)),'чизкейк: суммы известных, пометка — в данных');
assert.ok(ds.foods.flatMap(r=>r.nutrients.filter(n=>n.partial)).every(n=>n.value!==0),'десерты: неполная сумма 0 — «нет данных»');assert.equal(ds.foods.flatMap(r=>r.nutrients.filter(n=>n.partial)).length,13,'десерты: 13 сумм известных');
console.log('Passed: catalogs by recipe — Uzbek '+uzPartial+', home dishes '+homePartial+', Caucasian (Abkhaz part) '+kavFilled+' and desserts 13 known-ingredient sums (marked partial in the data, not on screen), recomputed here, earlier values unchanged; Meal 34.63 reads uzbek2, home2, desserts3, kav2, older releases keep the previous entries.');
console.log('Passed: dish composition by ingredients — '+count.full+' complete, '+count.partial+' partial sums (flag in the data, plain numbers on screen), '+count.none+' «нет данных» across 9 Happy Meal dishes on real MEXT; card, diary snapshot, own copy, period report and own-recipe totals follow the same rule, no quality marks on screen.');
