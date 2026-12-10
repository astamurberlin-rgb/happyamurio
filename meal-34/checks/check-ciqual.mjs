import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import vm from 'node:vm';

const app = new URL('../', import.meta.url);
const ref = process.env.HAPPY_LIBRARIES_REF || 'origin/meal-libraries';
const show = path => execFileSync('git', ['show', ref + ':' + path], {cwd:app, maxBuffer:32*1024*1024});
const entry = JSON.parse(show('manifest.json')).libraries.ciqual;
if (!entry) {
  console.log('Ciqual отсутствует в выбранном манифесте');
  process.exit(0);
}
const data = JSON.parse(gunzipSync(show('data/' + entry.url.split('/data/')[1])));
const ctx = vm.createContext({});
for (const file of ['shared/meal-products-model.js','report.js','sources.js','ciqual.js']) {
  vm.runInContext(await readFile(new URL(file, app), 'utf8'), ctx, {filename:file});
}
const C = ctx.MealCiqual, P = ctx.MealProducts;
assert.equal(C.ingest(data),3484);
assert.equal(new Set(data.foods.map(r=>r.id)).size,3484);
let numbers=0, traces=0, bounds=0;
for (const r of data.foods) {
  const f=C.food(r.id);
  for(const lang of ['fr','en','ru'])assert.ok(f.names[lang]);
  const fields=new Map(f.composition.fields.map(x=>[x.key,x]));
  for(const [code,d] of Object.entries(data.nutrientDefinitions)){
    const raw=r.sourceNutrients[code], q=r.sourceMarks[code], field=fields.get(d.key);
    if(raw!=null){
      assert.equal(field.value,raw*d.factor,r.id+'/'+code);
      if(d.standard)assert.equal(r.nut[d.key],field.value);
      numbers++;
    }else{
      assert.equal(field?.value??null,null);
      if(q){
        assert.equal(field.sourceQualifier.state,q.state);
        assert.equal(P.value(f,d.key),null);
        if(q.state==='trace')traces++;
        else {assert.equal(field.sourceQualifier.bound,q.bound*d.factor);bounds++}
      }
    }
  }
  assert.equal(P.value(f,'leu'),null);
}
assert.deepEqual([numbers,traces,bounds],[151981,2514,20075]);
const other={id:'existing'},dict={existing:other},list=[other];
C.append({},dict,list);
assert.equal(dict.existing,other);
assert.equal(list.length,1+data.foods.length);
const hidden=[];
C.append({foodSources:{CIQUAL:false}}, {}, hidden);
assert.equal(hidden.length,0);
console.log('Ciqual:',numbers,'чисел,',traces,'следов,',bounds,'границ');
