import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import {gunzipSync} from 'node:zlib';

const app=new URL('../',import.meta.url);
const ref=process.env.HAPPY_LIBRARIES_REF||'origin/meal-libraries';
const show=path=>execFileSync('git',['show',ref+':'+path],{cwd:app,maxBuffer:64*1024*1024});
const entry=JSON.parse(show('manifest.json')).libraries.afcd;
const win={};win.window=win;
const ctx=vm.createContext(win);
for(const file of ['shared/meal-products-model.js','substances.js','sources.js','portions.js','report.js','afcd.js']){
 vm.runInContext(await readFile(new URL(file,app),'utf8'),ctx,{filename:file});
}
const C=win.MealAfcd,P=win.MealProducts,S=win.MealSources;
win.HappyFoodLibraries={manifest:async()=>({libraries:{}}),getJson:async()=>{throw Error('unexpected download')}};
assert.equal(await C.load(),0);
assert.equal(C.status(),'idle');
assert.equal(C.count(),0);
if(!entry){
 console.log('AFCD отсутствует в манифесте основы, ошибок нет');
}else{
 const bytes=gunzipSync(show('data/'+entry.url.split('/data/')[1]));
 assert.equal(bytes.length,entry.bytes);
 assert.equal(createHash('sha256').update(bytes).digest('hex'),entry.sha256);
 const data=JSON.parse(bytes);
 const ids=new Set(),names=new Set();
 assert.equal(data.foods.length,entry.foodCount);
 assert.equal(C.ingest(data),1588);
 const defs=Object.values(data.nutrientDefinitions),measures=[];
 assert.equal(defs.length,268);
 let present=0,missing=0,zeros=0,portions=0,added=0;
 const units={'г':1,'мг':1e-3,'мкг':1e-6};
 for(const row of data.foods){
  const f=C.food(row.id);
  assert.equal(row.id,'afcd:'+row.foodCode);
  assert.equal(row.metadata['Public Food Key'],row.foodCode);
  assert.equal(f.names.en,row.metadata['Food Name']);
  assert.ok(f.names.ru&&f.names.en&&C.owns(f));
  assert.equal(typeof row.newToMeal,'boolean');
  if(row.newToMeal)added++;
  ids.add(f.id);names.add(f.names.ru);
  assert.equal(P.value(f,'salt'),null);
  assert.ok(f.k!=null);
  const fields=new Map(f.composition.fields.map(field=>[field.key,field]));
  assert.equal(fields.size,f.composition.fields.length);
  assert.equal(fields.get('prop:afcd:E').value,row.sourceNutrients.E);
  let standard=0;
  for(const d of defs){
   const raw=row.sourceNutrients[d.id],field=fields.get(d.key);
   if(raw==null){
    missing++;
    assert.ok(!field||(field.status==='missing'&&field.value===null),d.id);
    if(d.standard)assert.ok(!(d.key in row.nut));
    continue;
   }
   present++;
   if(raw===0){zeros++;assert.equal(field.value,0)}
   assert.ok(Number.isFinite(raw)&&field&&field.status==='value',d.id);
   assert.equal(field.sourceIdentifier,d.id);
   assert.ok(Math.abs(field.value-raw*d.factor)<1e-8,d.id);
   if(d.standard){
    standard++;
    assert.ok(Math.abs(row.nut[d.key]-raw*d.factor)<1e-8,d.id);
   }else if(d.journal==='TECH')assert.ok(P.technical(d.key),d.key);
   else{
    assert.equal(P.aliasOf(d.key,f),d.journal);
    const target=P.fieldFor(f,d.journal);
    assert.equal(target.sourceIdentifier,d.id);
    const factor=target.unit===d.unit?1:units[d.unit]/units[target.unit];
    assert.ok(Math.abs(P.value(f,d.journal)-raw*factor)<1e-8,d.id);
   }
  }
  assert.equal(Object.keys(row.nut).length,standard);
  if(row.portions.length)portions++;
  for(const p of row.portions){
   assert.ok(p.ru&&p.en&&p.g>0&&['AFCD','AUSNUT 2023'].includes(p.source));
   assert.equal(f.por[p.ru],p.g);
   if(p.ru==='мл')assert.equal(p.g,row.specificGravity);
  }
  const m=win.MealPortions.match(f);
  if(m){
   assert.ok(/\braw\b/i.test(f.names.en),f.id);
   measures.push({id:f.id,name:f.names.ru,measures:m.measures});
  }
 }
 assert.equal(ids.size,1588);
 assert.equal(names.size,1588);
 assert.equal(present,182140);
 assert.equal(missing,243444);
 assert.equal(zeros,77355);
 assert.equal(added,70);
 assert.equal(portions,873);   // 213 «мл» по плотности AFCD + меры AUSNUT 2023 у 759 (решение Астамура 13.12.2026)
 assert.equal(data.foods.filter(r=>r.portions.some(p=>p.source==='AUSNUT 2023')).length,759);
 assert.equal(C.food('afcd:F000262').por['шт'],127.4);   // банан кавендиш, средний, FSANZ
 assert.equal(win.MealPortions.match(C.food('afcd:F000262')),null);   // своя штука FSANZ важнее общей меры
 assert.equal(measures.length,40);   // было 83: у 43 своя штука FSANZ
 assert.equal(win.MealPortions.match(C.food('afcd:F002266')),null);
 const apple=C.food('afcd:F000086');
 assert.equal(win.MealPortions.match(apple).measures['шт'],182);
 assert.ok(P.technical('prop:afcd:E'));
 const journal=win.HappySubstances.journal;
 assert.equal(new Set(journal.map(x=>x.title)).size,journal.length);
 const credit=C.settingsHTML().replace(/<[^>]*>/g,'');   // текст карточки согласован Астамуром 13.12.2026
 ['© Food Standards Australia New Zealand. Australian Food Composition Database – Release 3 (2025).','Данные изменены:','Данные австралийские и могут не подходить для других стран.','Оговорка FSANZ о данных:','Limitation of Data Statement: There are limitations','Порции: FSANZ, AUSNUT 2023 – Food measures'].forEach(s=>assert.ok(credit.includes(s),s));
 assert.ok(C.settingsHTML().includes('href="'+data.source.licenseUrl+'"'));
 const kangaroo=C.food('afcd:F004787');
 assert.equal(C.footer(kangaroo),'AFCD Release 3 · FSANZ (Австралия)');
 assert.ok(C.infoHTML(kangaroo).includes('href="'+data.source.url+'"'));
 assert.ok(kangaroo.w.includes('кенгурятина')&&kangaroo.w.includes('kangaroo'));
 const db={},old={id:'bls:original'},dict={[old.id]:old},list=[old];
 assert.ok(S.enabled(db,'AFCD')&&!S.paid('AFCD'));
 assert.equal(S.sourceOf({id:apple.id}),'AFCD');
 S.setEnabled(db,'AFCD',false);
 C.append(db,dict,list);
 assert.equal(list.length,1);
 assert.ok(!dict[apple.id]);
 S.setEnabled(db,'AFCD',true);
 C.append(db,dict,list);
 assert.equal(list.length,1589);
 assert.equal(list[0],old);
 assert.equal(dict[old.id],old);
 assert.ok(dict[apple.id]);
 console.log('MEASURES '+JSON.stringify(measures));
 console.log('AFCD', {present,missing,zeros,portions,added});
}
