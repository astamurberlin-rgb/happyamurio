/* Формы витаминов и эквиваленты (Астамур 22.12.2026, «Да, как на снимках»): форма стоит под своим витамином и идёт в его итог в счёте нормы.
   Числа — настоящие продукты настоящих каталогов ветки библиотек. Проверяет: витамин получает число из каждого каталога, где оно есть; витамин A
   в счёте EFSA сходится со своими частями; ничего не прибавлено дважды; пусто — это «нет данных»; карточка показывает число таблицы;
   в журнале каждая строка стоит один раз. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import vm from 'node:vm';

const app=new URL('../',import.meta.url),REF=process.env.HAPPY_LIBRARIES_REF||'origin/meal-libraries';
const show=p=>execFileSync('git',['show',REF+':'+p],{cwd:app,maxBuffer:512*1024*1024});
const M=JSON.parse(show('manifest.json')).libraries,lib=id=>{const e=M[id],b=show('data/'+e.url.split('/data/')[1]);return JSON.parse((b[0]===31&&b[1]===139?gunzipSync(b):b).toString('utf8'))};
const win={console,Intl};win.window=win;win.globalThis=win;const ctx=vm.createContext(win);
for(const f of ['shared/meal-products-model.js','report.js','substances.js','nutrient-forms.js','sources.js','portions.js','catalog.js','usda-measures.js','usda.js','kfct.js','ciqual.js','cofid.js'])vm.runInContext(await readFile(new URL(f,app),'utf8'),ctx,{filename:f});
const {MealProducts:P,MealForms:N,MealUSDA:U,MealKfct:K,MealCiqual:Q,MealCofid:C,MealCatalog:X}=win,F={},L=[];
win.DB={};X.ingest(lib('mext'));U.ingest(lib('usda'));K.ingest(lib('kfct'));Q.ingest(lib('ciqual'));C.ingest(lib('cofid'));
for(const m of [X,U,K,Q,C])m.append({},F,L);
/* BLS и блюда по нему — как в приложении: столбец b3 — ниациновый эквивалент */
const bls=lib('bls'),kav=JSON.parse(await readFile(new URL('../data/kav-1.2.json',app),'utf8')),B={};
for(const d of [bls,kav]){const keys=d.keys.map(k=>k==='b3'?'b3ne':k);d.f.forEach(r=>{B[r[0]]=Object.fromEntries(keys.map((k,i)=>[k,r[4+i]]))})}
const read=(c,k)=>B[c]&&B[c][k]!=null?B[c][k]:null,food=id=>{const f=id.startsWith('bls:')?B[id.slice(4)]&&{id,n:id,b:id.slice(4)}:F[id];assert.ok(f,'нет продукта '+id);return f};
const table=(id,k)=>P.value(food(id),k,read),day=(id,k)=>N.day(food(id),k,read);
const near=(y,x,what,d=0.01)=>assert.ok(y!=null&&Math.abs(y-x)<=d,what+': '+y+', ждали '+x);

// 1. Витамин A. В карточке — число таблицы, в журнале — счёт EFSA: ретинол + бета-каротин / 6 + другие / 12
near(table('usda:170393','vA'),835,'морковь USDA, таблица');near(day('usda:170393','vA'),1670,'морковь USDA, норма');
near(day('bls:G620100','vA'),1890.2,'морковь BLS, норма',.1);near(table('bls:G620100','vA'),945,'морковь BLS, таблица');
near(day('mext:06212','vA'),1440,'морковь MEXT');near(day('kfct:F041000B090a','vA'),758,'морковь KFCT');near(day('ciqual:20009','vA'),2200,'морковь Ciqual');
near(day('cofid:17-685','vA'),1060,'масло CoFID: уже счёт EFSA');near(day('usda:171075','vA'),28,'курица: ретинол не удваивается');
near(day('bls:U010100','vA'),19,'говядина BLS');near(day('bls:U010100','ret'),19,'говядина BLS: весь витамин A — ретинол');near(day('bls:G620100','ret'),0,'морковь BLS: ретинола нет');
assert.equal(day('bls:ZMAM03','ret'),null,'бозбаш: каротин неизвестен — ретинол не выдумываем');
near(day('bls:ZG20','vA'),143.8,'чакапули: зелень даёт бета-каротин, в журнале вдвое больше таблицы',.1);near(table('bls:ZG20','vA'),70.16,'чакапули, таблица');near(day('bls:ZMAM05','vA'),325.5,'лепёшка с зеленью',.1);near(day('bls:ZMAM05','ret'),0,'лепёшка с зеленью: ретинола нет');
assert.ok(day('usda:172967','vA')<5000,'паштет USDA: числа таблицы не сходятся, ретинол не удваивается');
{const f=JSON.parse(JSON.stringify(food('usda:170393')));f.composition.fields=f.composition.fields.filter(x=>x.key!=='prop:usda:1106');near(N.day(f,'vA'),8.28*1000/6+3.48*1000/12,'нет готового числа, есть каротин',3)}
{const f=P.fromFood(null,[{key:'vA',title:'Витамин A',unit:'мкг',group:'vit'}],null,{name:'Своё'}),x=f.composition.fields[0];x.status='value';x.value=800;near(N.day(f,'vA'),800,'число человека с этикетки не пересчитывается')}
{const f=P.fromFood(food('bls:G620100'),win.MealReport.fields(),read,{copy:true,sourceInfo:{source:'BLS 4.0'}});near(N.day(f,'vA'),1890.2,'копия продукта BLS',.1)}
// 2. Итог равен сумме частей у всех каталогов; расходятся только продукты, у которых не сходится сама таблица
{let n=0;const bad=[];for(const f of L.filter(f=>f.composition).concat(bls.f.map(r=>({id:'bls:'+r[0],b:r[0]})))){const g=k=>N.day(f,k,read),a=g('vA'),r=g('ret'),b=g('bcar');if(!(a>=20)||r==null||b==null)continue;n++;
  const o=P.value(f,'bcar',read)==null&&P.value(f,'bceq',read)!=null?0:(g('acar')||0)+(g('bcry')||0)+(g('carx')||0),s=r+b*1000/6+o*1000/12;if(Math.abs(s-a)>Math.max(5,a*.1))bad.push(f.id)}
 assert.ok(n>8000,'сверено '+n);assert.ok(bad.length<=n*.006,'не сходятся '+bad.length+' из '+n+': '+bad.slice(0,8).join(', '))}
// 3. Витамин E — альфа-токоферол
near(day('usda:171411','vE'),8.18,'соевое масло');near(day('usda:171411','gtoc'),64.3,'гамма-токоферол рядом',.1);near(day('ciqual:20009','vE'),0.21,'Ciqual');near(day('kfct:F041000B090a','vE'),0.51,'KFCT');near(day('mext:06212','vE'),0.4,'MEXT');
// 4. Витамин D — итог каталога
near(day('ciqual:26036','vD'),4.92,'Ciqual');
// 5. Витамин K — K1, где он указан отдельно; одной суммой — сумма; K2 не прибавляется
near(day('usda:168462','vK'),482.9,'шпинат',.2);near(day('kfct:J0090001090a','vK'),0,'KFCT');assert.ok(day('kfct:J0090001090a','vK2')>=59);near(day('mext:04046','vK'),600,'натто MEXT');
// 6. B3 — ниацин + триптофан / 60; триптофана нет — известная часть; у BLS готовый ниацин — остаток
near(day('usda:171075','b3ne'),12.7+340/60,'курица USDA',.05);near(day('ciqual:20009','b3ne'),0.41,'Ciqual: один ниацин');assert.equal(table('ciqual:20009','b3ne'),null);
near(day('bls:U010100','b3'),6.227,'говядина BLS, готовый ниацин');near(day('bls:U010100','b3ne'),10.36,'говядина BLS');
// 7. B9 — фолатные эквиваленты
near(day('usda:171643','b9'),2760,'хлопья с фолиевой кислотой',1);near(day('usda:171643','fola'),1610,'фолиевая кислота',1);near(day('kfct:A0170082859a','b9'),125,'KFCT');near(day('ciqual:20009','b9'),11.2,'Ciqual');
// 8. Омега-3: итог — сумма частей, ALA к EPA и DHA не прибавляется; натрий и соль
near(day('usda:169414','ala3'),22.8,'льняное семя: 18:3 без разделения',.1);near(day('usda:169414','n3'),22.8,'льняное семя, всего',.1);near(day('usda:167702','epa'),0,'льняное масло EPA');near(day('usda:167702','dha'),0,'льняное масло DHA');
near(day('usda:170393','salt'),0.1725,'соль из натрия');near(day('usda:167680','cho'),15.6,'холин без бетаина',.1);
// 9. Добавки: этикетка с одним каротином, с одним EPA + DHA, пустая
near(N.row({bcar:6},'vA'),1000,'добавка с бета-каротином');near(N.row({vA:800,bcar:4.8},'vA'),800,'добавка: витамин A уже назван');near(N.row({epa:300,dha:200},'n3'),0.5,'добавка омега-3');assert.equal(N.row({},'vA'),null);near(N.row({b3:16},'b3ne'),16,'добавка с ниацином');
// 10. Доля продуктов с числом в строке витамина: не ниже
const share={usda:{vA:88,vE:71,vK:64,b9:87,b3ne:94,n3:70},mext:{vA:91,vE:90,vD:90,b9:95,b3ne:95},kfct:{vA:93,vE:68,vK:67,b9:70,b3ne:93},ciqual:{vA:54,vD:40,vE:61,vK:36,b9:65,b3ne:62},cofid:{vA:65,vD:75,vE:69,b9:82}};
for(const [s,o] of Object.entries(share)){const fs=L.filter(f=>f.id.startsWith(s+':')&&f.composition);assert.ok(fs.length>2000,s+' '+fs.length);
 for(const [k,min] of Object.entries(o)){const p=100*fs.filter(f=>N.day(f,k)!=null).length/fs.length;assert.ok(p>=min,s+' '+k+': '+p.toFixed(1)+' %, ждали не меньше '+min)}}
// 11. Карточка: число таблицы без пометки, посчитанное — с тем, из чего оно
assert.deepEqual({...N.card(food('usda:170393'),'vA',read)},{v:835,how:''});assert.equal(N.card(food('usda:171075'),'b3ne',read).how,'ниацин и триптофан вместе');assert.equal(N.card(food('ciqual:20009'),'b3ne',read).v,null,'без триптофана эквивалент в карточке — «нет данных»');
for(const id of ['vA','vD','vE','vK','b3ne','b9','epadha','ala3'])assert.ok(N.why(id).length>20&&N.why(id).length<190,'пояснение '+id);

// 12. Журнал: каждая строка стоит один раз — в группе, под своим веществом, в свёрнутом списке или внутри другой строки
const page=await readFile(new URL('index.html',app),'utf8'),cut=(a,b)=>{const i=page.indexOf(a),j=page.indexOf(b,i);assert.ok(i>0&&j>i,a);return page.slice(i,j)};
vm.runInContext(cut('var JR_MAC=[','function jrFav()')+cut('var JR_GROUPS=[','function jrFine(')+cut('var JR_BLS={','function jrBlsOf('),ctx);
const code=await readFile(new URL('supplement-nutrition.js',app),'utf8'),i=code.indexOf('  function extendJournal(){'),j=code.indexOf('\n  }\n',i)+5;
vm.runInContext('(function(root){'+code.slice(i,j)+'extendJournal()})(window)',ctx);
const kin=Object.values(win.JR_KIN).flatMap(k=>k.parts.flatMap(p=>[...p[1]])).filter(id=>id!=='trp');
const rows=[...win.JR_GROUPS.flatMap(g=>g.rows.filter(r=>typeof r==='string')),...kin,...Object.values(win.JR_SUB).flatMap(s=>[...s.ids]),...win.JR_INSIDE].map(String);
assert.deepEqual(rows.filter((r,n)=>rows.indexOf(r)!==n),[],'строка стоит дважды');
assert.deepEqual(Object.keys(win.JR_N).filter(id=>!rows.includes(id)),[],'строка не стоит нигде');
for(const [old,now] of Object.entries({vArae:'vA',atoc:'vE',cofid_vitd:'vD',fdfe:'b9'}))assert.equal(win.JR_FAV_NOW[old],now,'звёздочка '+old);
assert.ok(!Object.keys(win.JR_FAV_NOW).some(k=>win.JR_N[k]),'прежние строки ушли из журнала');
console.log('Passed: nutrient forms — every form under its vitamin and counted once; vitamin A in EFSA units, E alpha-tocopherol, K1, DFE, niacin equivalents; table numbers kept on the product card.');
