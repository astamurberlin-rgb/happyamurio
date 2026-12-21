/* Amurio Meal · Ciqual 2025, Anses. */
(function(root){
'use strict';
var ID='CIQUAL',LIBRARY='ciqual',TITLE='Ciqual · Франция';
var state='idle',pending=null,foods={},list=[];
function norm(x){return String(x||'').normalize('NFKC').toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ').trim()}
function words(s){return norm(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean)}
function esc(x){return root.escH?root.escH(x):String(x==null?'':x).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function lang(){var l=root.DB&&root.DB.catalogLang;return l==='en'?'en':'ru'}
function name(f){return f.names[lang()]||f.names.ru||f.names.en}

function ingest(input){
 if(!input || input.source.id!==ID || input.basisGrams!==100 || !Array.isArray(input.foods))throw Error('Invalid Ciqual library');
 var next={},ids=[],standard=root.MealReport.fields();
 var units={g:'г',mg:'мг',ug:'мкг','µg':'мкг','μg':'мкг',kJ:'кДж',kcal:'ккал'};
 input.foods.forEach(function(r){
  if(next[r.id] || r.id!=='ciqual:'+r.code)throw Error('Invalid Ciqual ID');
  var std={},custom=[];
  Object.values(input.nutrientDefinitions).forEach(function(d){
   var raw=r.sourceNutrients[d.id],q=r.sourceMarks[d.id]||null;
   if(raw==null&&!q)return;
   if(q&&q.state==='less_than')q=Object.assign({},q,{bound:q.bound*d.factor});
   var x={key:d.key,value:raw==null?null:raw*d.factor,status:raw==null?'missing':'value',sourceQualifier:q,origin:'copied',source:'Ciqual 2025',sourceIdentifier:d.id};
   if(d.standard)std[d.key]=x;
   else custom.push(Object.assign(x,{name:d.nameRu,names:{ru:d.nameRu,en:d.name.en,fr:d.name.fr},kind:'custom',category:'custom',unit:units[d.unit]||d.unit,canonicalUnit:units[d.unit]||d.unit}));
  });
  var fields=standard.map(function(d){return Object.assign({key:d.key,kind:'standard',name:d.title,category:d.group,unit:d.unit,canonicalUnit:d.unit,value:null,status:'missing',origin:'copied',source:'Ciqual 2025'},std[d.key])}).concat(custom);
  var f={id:r.id,n:r.names.ru,names:r.names,aliases:r.aliases,catalogSource:ID,src:ID,catalogCode:r.code,revision:input.source.revision,por:{},porG:1,sourceInfo:{source:'Ciqual 2025',group:input.groups[r.group],url:input.source.url},sourceNotes:'На 100 г съедобной части.',composition:{version:1,basisGrams:100,fields:fields}};
  root.MealProducts.project(f);
  f.w=words(Object.values(f.names).concat(r.aliases).join(' '));f.n=name(f);next[f.id]=f;ids.push(f.id);
 });
 foods=next;list=ids;state='ok';return ids.length;
}
function owns(f){return !!(f&&f.catalogSource==='CIQUAL'&&/^ciqual:/.test(String(f.id||'')))}
/* Как MEXT (Meal 33.1): копия в списке поиска делит состав и источник с каталогом, меры, названия и слова — свои. */
function append(db,dict,arr){
 if(state!=='ok'||(root.MealSources&&!root.MealSources.enabled(db,ID)))return;
 var have=new Set(arr.map(function(x){return x.id}));
 list.forEach(function(id){var saved=foods[id],f=Object.assign({},saved);f.por=Object.assign({},saved.por||{});f.names=Object.assign({},saved.names);f.w=saved.w.slice();f.n=name(f);dict[id]=f;if(!have.has(id)){have.add(id);arr.push(f)}else{var i=arr.findIndex(function(x){return x.id===id});arr[i]=f}});
}
function refresh(){if(root.MealRefreshSoon)return root.MealRefreshSoon();if(root.rebuildLib)root.rebuildLib();if(root.renderAll)root.renderAll();if(root.FIND&&root.paintFind)root.paintFind();if(root.MealCatalog)root.MealCatalog.renderSettings()}   // 21.12.2026: одна пересборка на несколько каталогов (шаг 5)
function load(force){
 if(pending)return pending;if(state==='ok'&&!force)return Promise.resolve(list.length);
 if(root.MealSources&&!root.MealSources.enabled(root.DB,ID)){state='idle';return Promise.resolve(0)}
 state='loading';if(root.MealCatalog)root.MealCatalog.renderSettings();
 pending=Promise.resolve().then(function(){return root.HappyFoodLibraries.manifest().then(function(m){return m.libraries[LIBRARY]?root.HappyFoodLibraries.getJson(LIBRARY):null})}).then(function(input){if(!input){state='idle';return 0}var n=ingest(input);return Promise.resolve(refresh()).then(function(){return n})}).catch(function(){state='fail';if(root.MealCatalog)root.MealCatalog.renderSettings();return 0}).finally(function(){pending=null});
 return pending;
}

function settingsHTML(){return '<h3>'+TITLE+'</h3><p>Anses · Ciqual 2025. Данные от 19 ноября 2025 года. 3 484 продукта. Licence Ouverte / Open Licence 2.0.</p><p>Русские названия и сопоставление показателей — Amurio Meal. Anses их не проверяло и не одобряло.</p><a href="https://doi.org/10.57745/RDMHWY">Исходная таблица Ciqual</a>'}
function infoHTML(f){
 if(!owns(f))return '';
 var n=f.names||{},i=f.sourceInfo||{},g=i.group||{};
 return '<section class="happy-card mc-catalog-info"><span class="mc-source-tag">'+TITLE+'</span><dl class="mc-names">'+
  [['Русский','ru'],['English','en'],['Français','fr']].map(function(x){return '<div><dt>'+x[0]+'</dt><dd lang="'+x[1]+'">'+esc(n[x[1]]||'—')+'</dd></div>'}).join('')+'</dl>'+
  (g.ru?'<p class="happy-note">Группа: '+esc(g.ru)+'.'+(i.scientificName?' '+esc(i.scientificName)+'.':'')+'</p>':'')+
  '<p class="happy-note">'+esc(f.sourceNotes||'На 100 г съедобной части.')+'</p>'+
  '<a href="https://doi.org/10.57745/RDMHWY" target="_blank" rel="noopener noreferrer">Таблица Ciqual ↗</a></section>';
}

function footer(f){return owns(f)?'Ciqual 2025 · Anses (Франция)':null}
root.MealCiqual={ingest,append,load,owns,infoHTML,footer,settingsHTML,status:function(){return state},count:function(){return list.length},food:function(id){return foods[id]||null}};
if(root.document)load();
})(typeof window!=='undefined'?window:globalThis);
