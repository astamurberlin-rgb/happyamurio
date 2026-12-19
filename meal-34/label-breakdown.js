/* Amurio Meal · разбор продукта по этикетке (amurio.meal.label.v1). Модуль без экрана.
   Haiku только читает этикетку и отдаёт JSON; граммы ингредиентов на 100 г и вещества считает этот модуль.
   Таблица этикетки берётся как есть и ничем не перезаписывается. «менее N» — граница (lt), не число. Пустое — «нет данных», не ноль.
   Граммы: напечатанная доля; остаток, если без доли один ингредиент; границы по порядку в списке; оценка — только если
   калории, белки, жиры и углеводы из ингредиентов сходятся с этикеткой. Иначе ингредиент остаётся без граммов.
   Вещества — MealProducts.sumKnown по ингредиентам с известными граммами. Пометки (partial, mismatch, flags) — только в данных. */
(function(root){
'use strict';
var SCHEMA='amurio.meal.label.v1';
var TABLE=['kcal','prot','fat','sat','carb','sugar','fiber','salt'],MACROS=['kcal','prot','fat','carb'];
var STATUS=['ok','not_label','unreadable'],TOP=['schema','status','lang','name','basis','claims','table','ingredients'],ING=['name','percent','from_concentrate','detail'];
var KEYS={sat:'sfa',sugar:'sug',fiber:'fib',salt:'salt'};   // ключи журнала для строк таблицы; настоящие передаются в options.keys
var TITLES={kcal:['Калории','ккал'],prot:['Белки','г'],fat:['Жиры','г'],carb:['Углеводы','г']};
var EPS=0.05,TOL=0.5,ENERGY=0.15;
function fin(x){return typeof x==='number'&&Number.isFinite(x)}
function r1(x){return Math.round(x*10)/10||0}
function text(x,n){return typeof x==='string'&&x.trim()?x.trim().slice(0,n):null}

/* Ответ Haiku по схеме. Всё, что не по схеме, отбрасывается (список — в dropped). errors — то, с чем ответ не годится. */
function validate(json){
 var errors=[],dropped=[];
 if(!json||typeof json!=='object'||Array.isArray(json))return {ok:false,errors:['not_object'],dropped:dropped,label:null};
 if(json.schema!==SCHEMA)errors.push('schema');
 Object.keys(json).forEach(function(k){if(TOP.indexOf(k)<0)dropped.push(k)});
 var out={schema:SCHEMA,status:STATUS.indexOf(json.status)>=0?json.status:null};
 if(!out.status)errors.push('status');
 out.lang=typeof json.lang==='string'&&/^[a-z]{2}$/.test(json.lang)?json.lang:null;if(json.lang!=null&&!out.lang)dropped.push('lang');
 out.name=text(json.name,200);if(json.name!=null&&!out.name)dropped.push('name');
 out.basis=json.basis==='per100g'||json.basis==='per100ml'?json.basis:null;if(json.basis!=null&&!out.basis)dropped.push('basis');
 out.claims=[];
 if(Array.isArray(json.claims))json.claims.slice(0,10).forEach(function(c,i){var s=text(c,160);if(s)out.claims.push(s);else dropped.push('claims['+i+']')});
 else if(json.claims!=null)dropped.push('claims');
 var t=json.table;
 if(t!=null&&(typeof t!=='object'||Array.isArray(t))){errors.push('table');t=null}
 if(t)Object.keys(t).forEach(function(k){if(TABLE.indexOf(k)<0)dropped.push('table.'+k)});
 out.table={};var cells=0;
 TABLE.forEach(function(k){
   var c=t?t[k]:null,ok=!!c&&typeof c==='object'&&fin(c.value)&&c.value>=0&&c.value<=(k==='kcal'?900:100)&&typeof c.lt==='boolean';
   if(ok&&!out.basis)ok=false;   // таблица не на 100 г и не на 100 мл — не читаем
   out.table[k]=ok?{value:c.value,lt:c.lt}:null;if(ok)cells++;
   if(c!=null&&!ok)dropped.push('table.'+k);
 });
 out.ingredients=[];
 if(!Array.isArray(json.ingredients))errors.push('ingredients');
 else{
   if(json.ingredients.length>60)dropped.push('ingredients[60+]');
   json.ingredients.slice(0,60).forEach(function(x,i){
     var name=x&&typeof x==='object'?text(x.name,120):null;
     if(!name){dropped.push('ingredients['+i+']');return}
     Object.keys(x).forEach(function(k){if(ING.indexOf(k)<0)dropped.push('ingredients['+i+'].'+k)});
     var p=null;
     if(x.percent!=null){if(fin(x.percent)&&x.percent>0&&x.percent<=100)p=x.percent;else dropped.push('ingredients['+i+'].percent')}
     out.ingredients.push({name:name,percent:p,from_concentrate:x.from_concentrate===true,detail:text(x.detail,300)});
   });
 }
 if(!errors.length&&out.status==='ok'&&!cells&&!out.ingredients.length)errors.push('empty');
 return {ok:!errors.length,errors:errors,dropped:dropped,label:errors.length?null:out};
}

/* Наименьшие квадраты: rows·x≈rhs, m неизвестных. null — данных не хватает (система вырождена). */
function lsq(rows,rhs,m){
 var A=[],b=[],i,j,r,top=0;
 for(i=0;i<m;i++){A.push([]);b.push(0);for(j=0;j<m;j++)A[i].push(0)}
 rows.forEach(function(row,q){for(var a=0;a<m;a++){b[a]+=row[a]*rhs[q];for(var c=0;c<m;c++)A[a][c]+=row[a]*row[c]}});
 for(i=0;i<m;i++)top=Math.max(top,A[i][i]);
 if(!(top>0))return null;
 for(i=0;i<m;i++){
   var p=i;for(r=i+1;r<m;r++)if(Math.abs(A[r][i])>Math.abs(A[p][i]))p=r;
   if(Math.abs(A[p][i])<1e-8*top)return null;
   var t=A[i];A[i]=A[p];A[p]=t;t=b[i];b[i]=b[p];b[p]=t;
   for(r=i+1;r<m;r++){var f=A[r][i]/A[i][i];b[r]-=f*b[i];for(j=i;j<m;j++)A[r][j]-=f*A[i][j]}
 }
 var x=[];for(i=m-1;i>=0;i--){var s=b[i];for(j=i+1;j<m;j++)s-=A[i][j]*x[j];x[i]=s/A[i][i]}
 return x;
}

/* Оценка ингредиентов без доли: калории, белки, жиры, углеводы из ингредиентов должны сойтись с этикеткой.
   Нужны данные каталога у всех участников и уравнений больше, чем свободных неизвестных. Оценка — целые граммы. */
function estimate(ings,open,table,flags){
 var k=open.length,last=open[k-1],fixed=ings.filter(function(x){return x.grams!=null}),need=fixed.concat(open);
 if(need.some(function(x){return !x.per100})){flags.push('estimate_no_data');return}
 var rest=100;fixed.forEach(function(x){rest-=x.grams});
 var rows=[],rhs=[],eqs=[],info=0;
 MACROS.forEach(function(m){
   var t=table[m];if(!t||t.lt||need.some(function(x){return !fin(x.per100[m])}))return;
   var b=t.value-rest*last.per100[m]/100,s=1/Math.max(t.value,m==='kcal'?50:5),row=[],any=false;
   fixed.forEach(function(x){b-=x.grams*x.per100[m]/100});
   for(var j=0;j<k-1;j++){var c=(open[j].per100[m]-last.per100[m])/100;if(Math.abs(c)>1e-9)any=true;row.push(c*s)}
   rows.push(row);rhs.push(b*s);eqs.push(m);if(any)info++;
 });
 var sol=info>=k?lsq(rows,rhs,k-1):null;
 if(!sol){flags.push('estimate_no_data');return}
 var g=[],sum=0,ok=true;
 for(var j=0;j<k-1;j++){g.push(Math.round(sol[j])||0);sum+=g[j]}
 g.push(r1(rest-sum));
 open.forEach(function(x,j){if(g[j]<x.min-TOL||g[j]>x.max+TOL||(j&&g[j]>g[j-1]+TOL))ok=false});
 eqs.forEach(function(m){
   var calc=0,lab=table[m].value;
   fixed.forEach(function(x){calc+=x.grams*x.per100[m]/100});open.forEach(function(x,j){calc+=g[j]*x.per100[m]/100});
   if(Math.abs(calc-lab)>Math.max(0.08*lab,m==='kcal'?8:0.7))ok=false;
 });
 if(!ok){flags.push('estimate_mismatch');return}   // не сходится — без граммов
 open.forEach(function(x,j){x.grams=g[j];x.method='estimate'});
}

/* Граммы на 100 г. method: label — доля напечатана; remainder — остаток до 100; bounds — границы сошлись в точку;
   estimate — оценка по таблице; trace — доли уже дают 100, количество неизвестно; null — граммов нет, есть только min и max. */
function solve(ings,table){
 var flags=[],n=ings.length,K=0,unk=[];
 ings.forEach(function(x){if(x.percent!=null){x.grams=x.percent;x.method='label';x.min=x.max=x.percent;K+=x.percent}else unk.push(x)});
 var R=100-K,k=unk.length;
 if(R<-EPS){flags.push('percent_over_100');return flags}
 if(!k){if(n&&R>1)flags.push('percent_under_100');return flags}
 var sLo=0,sHi=0;
 unk.forEach(function(x,q){
   // не больше предыдущего и не меньше следующего; i-й по счёту — не больше 100/(i+1); q-й из неизвестных — не больше R/(q+1)
   var i=x.index,hi=Math.min(100/(i+1),R/(q+1)),lo=0,j;
   for(j=i-1;j>=0;j--)if(ings[j].percent!=null){hi=Math.min(hi,ings[j].percent);break}
   for(j=i+1;j<n;j++)if(ings[j].percent!=null){lo=ings[j].percent;break}
   x.lo=lo;x.hi=Math.max(hi,0);sLo+=x.lo;sHi+=x.hi;
 });
 var pre=0,conflict=false;
 unk.forEach(function(x,q){
   x.min=Math.max(x.lo,R-(sHi-x.hi),(R-pre)/(k-q));x.max=Math.min(x.hi,R-(sLo-x.lo));pre+=x.hi;
   if(x.min>x.max+EPS)conflict=true;
 });
 unk.forEach(function(x){delete x.lo;delete x.hi});
 if(conflict){unk.forEach(function(x){x.min=x.max=null});flags.push('bounds_conflict');return flags}
 var open=[];
 unk.forEach(function(x){
   if(x.max<=EPS)x.method='trace';   // количество неизвестно — не ноль
   else if(x.max-x.min<=EPS){x.grams=r1((x.min+x.max)/2);x.method=k===1?'remainder':'bounds'}
   else open.push(x);
 });
 if(open.length===1){
   var rest=100,o=open[0];ings.forEach(function(x){if(x.grams!=null)rest-=x.grams});
   if(rest>=o.min-EPS&&rest<=o.max+EPS){o.grams=r1(rest);o.method='remainder'}
 }else if(open.length)estimate(ings,open,table,flags);
 unk.forEach(function(x){x.min=Math.floor(x.min*10+1e-9)/10||0;x.max=Math.ceil(x.max*10-1e-9)/10||0});
 return flags;
}

/* Калории из ингредиентов против этикетки. full — граммы и калории есть у всех; partial — сумма неполная (нижняя граница).
   mismatch — расходится больше чем на 15 % (и больше чем на 2 ккал); неполная сумма — только если уже выше этикетки. */
function energy(ings,table){
 var t=table.kcal,sum=0,mass=0,any=false,full=true;
 ings.forEach(function(x){
   if(x.method==='trace')return;
   var a=x.per100&&fin(x.per100.kcal)?x.per100.kcal:null;
   if(x.grams==null||a==null){full=false;return}
   sum+=x.grams*a/100;mass+=x.grams;any=true;
 });
 var out={label:t&&!t.lt?t.value:null,calc:any?r1(sum):null,full:any&&full&&mass>=99,diffPct:null,status:'unchecked'};
 if(out.label==null||!any)return out;
 var tol=Math.max(ENERGY*out.label,2),d=sum-out.label;
 if(out.label>0)out.diffPct=r1(d/out.label*100);
 out.status=out.full?(Math.abs(d)>tol?'mismatch':'ok'):(d>tol?'mismatch':'partial');
 return out;
}

/* Черновик своего продукта (состав v1). Сохраняет приложение по кнопке: MealProducts.fromFood(draft,null,null,{name:draft.n}) → upsert.
   Таблица этикетки — origin user; посчитанное по составу — origin calculated, неполная сумма — partial. Названия и единицы — из options.fields. */
function draft(L,nutrients,pub,en,mismatch,flags,options,keys){
 var defs={},fields=[],seen={};
 (options.fields||[]).forEach(function(d){if(d&&d.key)defs[d.key]=d});
 function push(key,cell,title,unit,group){
   if(seen[key])return;seen[key]=1;
   var num=!!cell&&!cell.lt,f={key:key,kind:'standard',name:title,unit:unit,canonicalUnit:unit,category:group,value:num?cell.value:null,status:num?'value':'missing',origin:'user',source:'Этикетка',notes:''};
   if(cell&&cell.lt){f.bound={lt:cell.value};f.notes='На этикетке: менее '+String(cell.value).replace('.',',')+' '+unit}   // граница, не число
   fields.push(f);
 }
 MACROS.forEach(function(k){var d=defs[k];push(k,L.table[k],d?d.title:TITLES[k][0],d?d.unit:TITLES[k][1],d&&d.group||'main')});
 ['sat','sugar','fiber','salt'].forEach(function(k){var d=defs[keys[k]];if(d&&L.table[k])push(d.key,L.table[k],d.title,d.unit,d.group||'main')});
 if(nutrients)Object.keys(nutrients).forEach(function(k){
   var d=defs[k],s=nutrients[k];if(!d||seen[k]||s.value==null)return;seen[k]=1;
   var f={key:k,kind:'standard',name:d.title,unit:d.unit,canonicalUnit:d.unit,category:d.group||'main',value:s.value,status:'value',origin:'calculated',source:'Расчёт по составу с этикетки',notes:''};
   if(s.partial)f.partial=true;
   fields.push(f);
 });
 return {n:L.name||'',composition:{version:1,basisGrams:100,fields:fields},label:{schema:SCHEMA,lang:L.lang,basis:L.basis,claims:L.claims,ingredients:pub,energy:en,mismatch:mismatch,flags:flags}};
}

/* label — ответ Haiku; lookup(name, lang) → {id, per100:{ключ: число|null}} | null; options: fields — описания показателей
   [{key,title,unit,group}], keys — ключи журнала для насыщенных, сахаров, клетчатки и соли. */
function breakdown(label,lookup,options){
 options=options||{};
 var v=validate(label);
 if(!v.ok)return {ok:false,schema:SCHEMA,errors:v.errors,dropped:v.dropped};
 var L=v.label;
 if(L.status!=='ok')return {ok:false,schema:SCHEMA,errors:[L.status],dropped:v.dropped};
 var P=root.MealProducts;if(!P||typeof P.sumKnown!=='function')throw Error('Не загружен shared/meal-products-model.js');
 var keys={};Object.keys(KEYS).forEach(function(k){keys[k]=options.keys&&options.keys[k]||KEYS[k]});
 var ings=L.ingredients.map(function(x,i){
   var hit=null;try{hit=typeof lookup==='function'?lookup(x.name,L.lang):null}catch(e){hit=null}
   if(!hit||hit.id==null||!hit.per100||typeof hit.per100!=='object')hit=null;   // не нашёлся — без догадок
   return {index:i,name:x.name,percent:x.percent,fromConcentrate:x.from_concentrate,detail:x.detail,productId:hit?hit.id:null,per100:hit?hit.per100:null,grams:null,method:null,min:null,max:null};
 });
 var flags=solve(ings,L.table),en=energy(ings,L.table);
 var mismatch=en.status==='mismatch'?{kind:'energy',label:en.label,calc:en.calc,diffPct:en.diffPct}:null;
 var nutrients=null;
 if(!mismatch){   // расхождение по калориям — витамины и минералы не считаются
   var skip={kcal:1,prot:1,fat:1,carb:1},all={};nutrients={};
   ['sat','sugar','fiber','salt'].forEach(function(k){if(L.table[k])skip[keys[k]]=1});   // что есть в таблице, по составу не считается
   ings.forEach(function(x){if(x.per100)Object.keys(x.per100).forEach(function(k){if(!skip[k])all[k]=1})});
   var w=ings.map(function(x){return x.grams==null?0:x.grams/100});
   Object.keys(all).sort().forEach(function(k){
     var vals=ings.map(function(x){return x.grams!=null&&x.per100&&fin(x.per100[k])?x.per100[k]:null});
     var s=P.sumKnown(vals,w);
     nutrients[k]={value:s.value==null?null:Number(s.value.toPrecision(12)),partial:s.partial,known:s.known,missing:s.missing};
   });
 }
 var pub=ings.map(function(x){return {name:x.name,percent:x.percent,fromConcentrate:x.fromConcentrate,detail:x.detail,productId:x.productId,grams:x.grams,method:x.method,min:x.min,max:x.max}});
 return {ok:true,schema:SCHEMA,name:L.name,lang:L.lang,basis:L.basis,claims:L.claims,table:L.table,ingredients:pub,energy:en,mismatch:mismatch,nutrients:nutrients,flags:flags,dropped:v.dropped,
   product:draft(L,nutrients,pub,en,mismatch,flags,options,keys)};
}

root.MealLabel={schema:SCHEMA,validate:validate,breakdown:breakdown};
})(typeof globalThis!=='undefined'?globalThis:this);
