import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import {gunzipSync} from 'node:zlib';

const app=new URL('../',import.meta.url);
const ref=process.env.HAPPY_LIBRARIES_REF||'origin/meal-libraries';
const show=path=>execFileSync('git',['show',ref+':'+path],{cwd:app,maxBuffer:64*1024*1024});
const entry=JSON.parse(show('manifest.json')).libraries.cofid;
const win={};win.window=win;
const ctx=vm.createContext(win);
for(const file of ['shared/meal-products-model.js','substances.js','sources.js','portions.js','report.js','cofid.js']){
 vm.runInContext(await readFile(new URL(file,app),'utf8'),ctx,{filename:file});
}
const C=win.MealCofid,P=win.MealProducts,S=win.MealSources;
if(!entry){
 assert.equal(C.count(),0);
 assert.equal(await C.load(),0);
 console.log('CoFID отсутствует в манифесте основы, список пуст');
}else{
 const bytes=gunzipSync(show('data/'+entry.url.split('/data/')[1]));
 assert.equal(bytes.length,entry.bytes);
 assert.equal(createHash('sha256').update(bytes).digest('hex'),entry.sha256);
 const data=JSON.parse(bytes);
 assert.equal(C.ingest(data),2887);
 const ids=new Set(),names=new Set(),counts={trace:0,missing:0,estimated:0};
 const measures=[];
 for(const row of data.foods){
  const f=C.food(row.id);
  assert.ok(f.names.ru&&f.names.en);
  ids.add(f.id);names.add(f.names.ru);
  for(const mark of Object.values(row.sourceMarks))counts[mark.state]++;
  if(f.volumeOnly){
   assert.equal(row.basis.unit,'ml');assert.equal(row.specificGravity,undefined);
   assert.equal(f.composition,undefined);continue;
  }
  for(const d of Object.values(data.nutrientDefinitions)){
   const raw=row.sourceNutrients[d.id],mark=row.sourceMarks[d.id];
   if(d.standard&&raw!=null)assert.ok(Math.abs(row.nut[d.key]-raw*d.factor)<1e-8);
   if(raw==null&&!mark)continue;
   const field=f.composition.fields.find(x=>x.key===d.key);
   assert.ok(field,d.id);
   if(raw!=null)assert.ok(Math.abs(field.value-raw*d.factor)<1e-8,d.id);
   else {assert.equal(field.value,null);assert.equal(field.sourceQualifier.state,mark.state);if(d.key!=='vE')assert.equal(P.value(f,d.key),null)}   // витамин E без числа берётся из альфа-токоферола (22.12.2026)
  }
  const measure=win.MealPortions.match(f);
  if(measure)measures.push({id:f.id,name:f.names.ru,source:measure.id,measures:measure.measures});
 }
 assert.equal(ids.size,2887);assert.equal(names.size,2887);
 assert.deepEqual(counts,{trace:23709,missing:11625,estimated:14});
 const cases=[['13-669',62,2.1,3.8,5.2],['13-653',10,1.9,.3,null],['18-377',128,27.6,2,0],['19-132',310,10.7,21.7,19.2],['11-1146',211,6.7,9.8,25.8]];
 for(const [code,k,p,f,c] of cases){
  const food=C.food('cofid:'+code);
  assert.deepEqual([food.k,food.p,food.f,food.c],[k,p,f,c]);
  for(const key of ['salt','leu','lys'])assert.equal(P.value(food,key),null);
 }
 const haggis=C.food('cofid:19-132');
 assert.ok(haggis.w.includes('haggis'));
 assert.ok(haggis.composition.fields.find(x=>x.key==='carb').sourceQualifier.estimated);
 assert.equal(P.value(haggis,'fib'),null);
 assert.equal(P.value(C.food('cofid:13-669'),'fib'),5.1);
 const mappings=[
  ['ALCO','alc'],['LUT','lutein'],['FOD16:0','fa16_0'],['CITA','citric'],['MALA','malic']
 ];
 const units={'г':1,'мг':.001,'мкг':.000001};
 for(const [code,key] of mappings){
  const row=data.foods.find(r=>r.basis.unit==='g'&&r.sourceNutrients[code]>0);
  assert.ok(row,code);
  const food=C.food(row.id),field=P.fieldFor(food,key),def=data.nutrientDefinitions[code];
  assert.equal(P.aliasOf(def.key,food),key);
  assert.equal(field.sourceIdentifier,code);
  assert.ok(Math.abs(P.value(food,key)-row.sourceNutrients[code]*units[def.unit]/units[field.unit])<1e-8,code);
 }
 assert.ok(P.technical('prop:cofid:KJ'));
 assert.ok(P.technical('prop:cofid:TOTNIT'));
 assert.equal(new Set(win.HappySubstances.journal.map(x=>x.title)).size,win.HappySubstances.journal.length);
 assert.equal(measures.length,18,'у продуктов сохранились справочные меры З29');
 const db={},dict={'bls:original':{}},list=[{id:'bls:original'}];
 S.setEnabled(db,'COFID',false);C.append(db,dict,list);assert.equal(list.length,1);
 S.setEnabled(db,'COFID',true);C.append(db,dict,list);assert.equal(list.length,2888);
 const cherry=measures.find(m=>m.id==='cofid:13-519');
 assert.equal(cherry.source,'cherry-tomato');
 assert.equal(cherry.measures['шт'],17);
 console.log('MEASURES '+JSON.stringify(measures));
 console.log('CoFID: 2887 уникальных продуктов, 177 показателей, N и Tr проверены; мер:',measures.length);
}
