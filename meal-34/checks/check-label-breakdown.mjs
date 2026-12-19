/* Разбор продукта по фото этикетки (amurio.meal.label.v1). Haiku только читает этикетку; граммы ингредиентов на 100 г
   и вещества по ним считает label-breakdown.js. Правила: таблица этикетки — как есть; «менее N» — граница, не число;
   доля напечатана — это граммы; без доли — остаток, границы по порядку или оценка, если БЖУ и калории сходятся с этикеткой;
   вещества — MealProducts.sumKnown (пустое — не ноль, неполная сумма — partial в данных); расхождение по калориям больше 15 % —
   вещества не считаются. Этикетки и каталог придуманы (checks/label-fixtures.json, значения тестовые).
   Вещества пересчитываются здесь заново по ожидаемым граммам, независимо от кода приложения. */
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const app=new URL('../',import.meta.url);
const fx=JSON.parse(await readFile(new URL('checks/label-fixtures.json',app),'utf8'));
const win={};win.window=win;win.globalThis=win;for(const k of ['Intl','JSON','Number','Math','Object','Array','String','Set','Map','Promise','Error','RegExp','Date','console'])win[k]=globalThis[k];
const ctx=vm.createContext(win);
for(const f of ['shared/meal-products-model.js','label-breakdown.js'])vm.runInContext(await readFile(new URL(f,app),'utf8'),ctx,{filename:f});
const {MealProducts:P,MealLabel:L}=win;
const plain=x=>JSON.parse(JSON.stringify(x));
const near=(a,b,msg)=>{if(b==null)assert.equal(a,null,msg);else{assert.equal(typeof a,'number',msg);assert.ok(Math.abs(a-b)<=1e-6*Math.max(1,Math.abs(b)),msg+': '+a+' ≠ '+b)}};

// Тестовый каталог: имя на языке этикетки → продукт. Не нашёлся — null, без догадок
assert.equal(fx.catalog.test,true,'каталог помечен как тестовый');
const norm=s=>String(s).normalize('NFKC').toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ').trim();
const index={};
for(const it of fx.catalog.items)for(const [lang,names] of Object.entries(it.names))for(const n of names)index[lang+'|'+norm(n)]=it;
const lookup=(name,lang)=>{const it=index[lang+'|'+norm(name)];return it?{id:it.id,per100:it.per100}:null};
const FIELDS=[['kcal','Калории','ккал','main'],['prot','Белки','г','main'],['fat','Жиры','г','main'],['carb','Углеводы','г','main'],['sug','Сахара','г','main'],['fib','Клетчатка','г','main'],
  ['ca','Кальций','мг','minerals'],['fe','Железо','мг','minerals'],['vC','Витамин C','мг','vitamins']].map(x=>({key:x[0],title:x[1],unit:x[2],group:x[3]}));

assert.equal(L.schema,'amurio.meal.label.v1');
assert.equal(fx.schema,L.schema);
assert.equal(fx.labels.length,15,'пятнадцать этикеток');

// 1. Этикетки: граммы, способ, сверка калорий, вещества
const foods={};
for(const f of fx.labels){
  const e=f.expect,tag=f.id+': ';
  const v=plain(L.validate(f.label));
  assert.equal(v.ok,true,tag+'ответ по схеме');
  assert.deepEqual(v.errors,[],tag+'без ошибок');
  assert.deepEqual(v.dropped,[],tag+'ничего не отброшено');
  const r=plain(L.breakdown(f.label,lookup,{fields:FIELDS}));
  assert.equal(r.ok,true,tag+'разбор');
  assert.deepEqual(r.table,f.label.table,tag+'таблица этикетки — как есть');
  assert.deepEqual(r.ingredients.map(x=>x.grams),e.grams,tag+'граммы на 100 г');
  assert.deepEqual(r.ingredients.map(x=>x.method),e.methods,tag+'способ');
  if(e.min)assert.deepEqual(r.ingredients.map(x=>x.min),e.min,tag+'нижние границы');
  if(e.max)assert.deepEqual(r.ingredients.map(x=>x.max),e.max,tag+'верхние границы');
  for(const fl of e.flags||[])assert.ok(r.flags.includes(fl),tag+'пометка '+fl);
  r.ingredients.forEach((x,i)=>{
    const ing=f.label.ingredients[i],hit=lookup(ing.name,f.label.lang);
    assert.equal(x.productId,hit?hit.id:null,tag+ing.name+' — продукт каталога или ничего');
    if(ing.percent!=null)assert.equal(x.grams,ing.percent,tag+'напечатанная доля — граммы');
    if(x.grams!=null&&x.min!=null)assert.ok(x.grams>=x.min-0.5&&x.grams<=x.max+0.5,tag+ing.name+' — в границах');
  });
  assert.equal(r.energy.status,e.energy,tag+'сверка калорий');
  if(e.calc!=null)near(r.energy.calc,e.calc,tag+'калории из ингредиентов');
  if(e.nutrients===null){
    assert.equal(r.nutrients,null,tag+'при расхождении вещества не считаются');
    assert.equal(r.mismatch.kind,'energy',tag+'расхождение записано в данные');
    assert.equal(r.mismatch.label,f.label.table.kcal.value);near(r.mismatch.calc,e.calc,tag+'расхождение: расчёт');
    assert.ok(Math.abs(r.mismatch.calc-r.mismatch.label)>0.15*r.mismatch.label,tag+'больше 15 %');
  }else{
    assert.equal(r.mismatch,null,tag+'расхождения нет');
    for(const [k,want] of Object.entries(e.nutrients)){near(r.nutrients[k].value,want.value,tag+k);assert.equal(r.nutrients[k].partial,want.partial,tag+k+' partial')}
    for(const k of ['ca','fe','vC']){   // независимый пересчёт: сумма известных, пустое — не ноль
      let sum=0,known=0,miss=0;
      f.label.ingredients.forEach((ing,i)=>{const hit=lookup(ing.name,f.label.lang),g=e.grams[i],val=hit&&g!=null?hit.per100[k]:null;if(typeof val==='number'){sum+=val*g/100;known++}else miss++});
      const zero=known>0&&miss>0&&sum===0;
      near(r.nutrients[k].value,known&&!zero?sum:null,tag+k+' заново');
      assert.equal(r.nutrients[k].partial,known>0&&miss>0&&!zero,tag+k+' partial заново');
    }
    for(const k of ['kcal','prot','fat','carb','sug','fib'])assert.ok(!(k in r.nutrients),tag+k+' из таблицы не пересчитывается по составу');
  }
  // черновик сохраняется как свой продукт существующей моделью
  const food=P.fromFood(r.product,null,null,{name:r.product.n,at:'2026-12-20T10:00:00.000Z'});
  assert.equal(P.validate(food),true,tag+'черновик проходит проверку своего продукта');
  assert.equal(food.src,'Мои');assert.equal(food.n,f.label.name);
  const kc=f.label.table.kcal;assert.equal(food.k,kc&&!kc.lt?kc.value:null,tag+'калории продукта — с этикетки');
  foods[f.id]=plain(food);
}

// 2. Черновик: этикетка — как есть, расчёт помечен, граница — не число
const field=(id,key)=>foods[id].composition.fields.find(x=>x.key===key);
assert.equal(field('nut-paste','kcal').origin,'user');assert.equal(field('nut-paste','kcal').source,'Этикетка');
assert.equal(field('nut-paste','sug').value,51,'сахара — из таблицы');
assert.equal(field('nut-paste','ca').origin,'calculated');near(field('nut-paste','ca').value,152.26,'кальций в черновике');
assert.equal(P.partial(foods['nut-paste'],'ca'),false);
assert.equal(P.partial(foods['ready-meal'],'ca'),true,'неполная сумма помечена в данных');
assert.equal(field('sausage','vC'),undefined,'нет данных — поля нет, не ноль');
assert.deepEqual([field('less-than','prot').status,field('less-than','prot').value,field('less-than','prot').bound],['missing',null,{lt:0.5}],'«менее 0,5 г» — граница');
assert.equal(foods['less-than'].p,null,'белки по границе — не число');
assert.equal(foods['mismatch'].composition.fields.length,6,'при расхождении в черновике только таблица');
assert.equal(foods['mismatch'].label.mismatch.kind,'energy');

// 3. Частные случаи расчёта
const cell=v=>v==null?null:{value:v,lt:false};
const mk=(ings,kcal)=>({schema:L.schema,status:'ok',lang:'ru',name:'Проба',basis:'per100g',claims:[],table:{kcal:cell(kcal),prot:null,fat:null,sat:null,carb:null,sugar:null,fiber:null,salt:null},ingredients:ings.map(([name,percent])=>({name,percent,from_concentrate:false,detail:null}))});
let r=plain(L.breakdown(mk([['апельсиновый сок',100],['витамин C',null]],44),lookup));
assert.deepEqual(r.ingredients.map(x=>[x.grams,x.method]),[[100,'label'],[null,'trace']],'доли уже дают 100: добавка без граммов, не ноль');
assert.deepEqual([r.nutrients.vC.value,r.nutrients.vC.partial],[50,true],'сумма известных, неполная');
r=plain(L.breakdown(mk([['фундук',40],['сахар',null],['какао-порошок обезжиренный',8],['пальмовое масло',null]],500),lookup));
assert.ok(r.flags.includes('bounds_conflict'),'доли и порядок противоречат друг другу');
assert.deepEqual(r.ingredients.map(x=>x.grams),[40,null,8,null],'при противоречии — только напечатанные доли');
r=plain(L.breakdown(mk([['фундук',70],['сахар',50]],500),lookup));
assert.ok(r.flags.includes('percent_over_100'),'доли в сумме больше 100');
r=plain(L.breakdown(mk([['фундук',60],['сахар',40]],null),lookup));
assert.equal(r.energy.status,'unchecked','калорий на этикетке нет — сверять не с чем');
assert.equal(r.product.composition.fields.find(x=>x.key==='kcal').status,'missing','нет в таблице — «нет данных»');
r=plain(L.breakdown(mk([['фундук',60],['сахар',40]],550),()=>({id:'x'})));
assert.deepEqual(r.ingredients.map(x=>x.productId),[null,null],'ответ каталога без состава — как не найден');
r=plain(L.breakdown(mk([['фундук',60],['сахар',40]],550),()=>{throw Error('сбой')}));
assert.equal(r.ok,true,'сбой поиска не роняет разбор');
assert.deepEqual(r.nutrients,{},'ничего не нашлось — веществ нет');

// 4. validate на плохих ответах
const good=fx.labels[0].label;
assert.deepEqual(plain(L.validate(null)),{ok:false,errors:['not_object'],dropped:[],label:null});
assert.equal(L.validate('{}').ok,false,'строка — не ответ');
assert.equal(L.validate([good]).ok,false,'массив — не ответ');
assert.deepEqual(plain(L.validate({...good,schema:'amurio.meal.label.v0'})).errors,['schema']);
assert.ok(plain(L.validate({...good,ingredients:'сахар, фундук'})).errors.includes('ingredients'));
assert.ok(plain(L.validate({...good,status:'fine'})).errors.includes('status'));
assert.ok(plain(L.validate({...good,table:'500 ккал'})).errors.includes('table'));
assert.deepEqual(plain(L.validate({schema:L.schema,status:'ok',lang:null,name:null,basis:null,claims:[],table:null,ingredients:[]})).errors,['empty'],'пустой ответ со статусом ok');
const dirty=plain(L.validate({...good,brand:'X',advice:'полезно',
  table:{...good.table,kcal:{value:-5,lt:false},prot:{value:'10',lt:false},vitC:{value:1,lt:false}},
  ingredients:[{name:'сахар',percent:140,from_concentrate:false,detail:null,grams:50},{name:'  ',percent:null},{name:'фундук',percent:40,from_concentrate:'yes',detail:7}]}));
assert.equal(dirty.ok,true,'лишнее отброшено, ответ годится');
for(const k of ['brand','advice','table.kcal','table.prot','table.vitC','ingredients[0].percent','ingredients[0].grams','ingredients[1]'])assert.ok(dirty.dropped.includes(k),'отброшено: '+k);
assert.ok(!('brand' in dirty.label)&&!('vitC' in dirty.label.table),'чего нет в схеме — нет в данных');
assert.equal(dirty.label.table.kcal,null);assert.equal(dirty.label.table.prot,null);
assert.deepEqual(dirty.label.ingredients,[{name:'сахар',percent:null,from_concentrate:false,detail:null},{name:'фундук',percent:40,from_concentrate:false,detail:null}]);
const portion=plain(L.validate({...good,basis:'per_portion'}));
assert.ok(portion.dropped.includes('basis')&&portion.dropped.includes('table.kcal'),'таблица не на 100 г — не читается');
assert.equal(portion.label.table.kcal,null);
const notLabel={schema:L.schema,status:'not_label',lang:null,name:null,basis:null,claims:[],table:null,ingredients:[]};
assert.equal(L.validate(notLabel).ok,true);
assert.deepEqual(plain(L.breakdown(notLabel,lookup)),{ok:false,schema:L.schema,errors:['not_label'],dropped:[]});
assert.equal(L.breakdown({...good,schema:'x'},lookup).ok,false,'ответ не по схеме не разбирается');

console.log('label-breakdown: ok · '+fx.labels.length+' этикеток');
