/* CoFID 2021, Public Health England. */
(function(root){
'use strict';
var ID='COFID', LIBRARY='cofid', TITLE='CoFID · Великобритания';
var PAGE='https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid';
var state='idle', pending=null, foods={}, list=[];
function norm(x){return String(x||'').normalize('NFKC').toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ').trim()}
function words(s){return [...new Set(norm(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean))]}
function esc(x){return root.escH?root.escH(x):String(x==null?'':x).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function lang(){var l=root.DB&&root.DB.catalogLang;return l==='en'?'en':'ru'}
function name(f){return f.names[lang()]||f.names.ru||f.names.en}

function makeFood(r, data){
 var defs=data.nutrientDefinitions, standard={}, custom=[];
 var fields=root.MealReport.fields(), label='CoFID 2021 · '+r.foodCode;
 Object.values(defs).forEach(function(d){
  var raw=r.sourceNutrients[d.id], mark=r.sourceMarks[d.id]||null;
  if(raw==null&&!mark)return;
  var q=mark, notes='';
  if(d.key==='carb'&&raw!=null){
   q=Object.assign({},mark,{estimated:true,derived:'monosaccharide_equivalents'});
   notes='Доступные углеводы в моносахаридных эквивалентах.';
  }
  var field={key:d.key,value:raw==null?null:(d.standard?r.nut[d.key]:raw),status:raw==null?'missing':'value',
   sourceQualifier:q,sourceIdentifier:d.id,source:label,notes:notes,origin:'copied'};
  if(d.standard)standard[d.key]=field;
  else custom.push(Object.assign(field,{kind:'custom',category:'custom',unit:d.unit,canonicalUnit:d.unit,name:d.nameRu,names:{ru:d.nameRu,en:d.name}}));
 });
 var basisGrams=r.basis.unit==='g'?100:(r.specificGravity>0?100*r.specificGravity:null);
 var f={id:r.id,src:ID,catalogSource:ID,catalogCode:r.foodCode,revision:data.source.revision,names:r.names,aliases:r.aliases,
  ediblePortion:r.ediblePortion,basis:r.basis,por:{},porG:1,sourceInfo:{group:data.groups[r.group],url:PAGE},
  sourceNotes:r.basis.unit==='ml'?'На 100 мл.':(/weighed with/i.test(r.names.en)?'На 100 г продукта с учётом указанного в названии веса.':'На 100 г съедобной части.')};
 var searchWords=words([r.names.ru,r.names.en].concat(r.aliases).join(' '));
 f.n=name(f);
 if(basisGrams===null){f.volumeOnly=true;f.sourceRecord=r;f.w=searchWords;return f}
 f.composition={version:1,basisGrams:basisGrams,fields:fields.map(function(d){
  return Object.assign({key:d.key,kind:'standard',category:d.group,name:d.title,unit:d.unit,canonicalUnit:d.unit,
   status:'missing',value:null,sourceQualifier:null,origin:'copied',source:label},standard[d.key]);
 }).concat(custom)};
 root.MealProducts.project(f);
 f.w=searchWords;
 return f;
}
function ingest(data){
 if(!data||!data.source||data.source.id!==ID||!Array.isArray(data.foods))throw Error('Invalid CoFID library');
 var out={},ids=[];
 data.foods.forEach(function(r){
  if(!/^cofid:[0-9]+-[0-9]+$/.test(r.id)||out[r.id]||!r.names.ru||!r.names.en)throw Error('Invalid CoFID record');
  out[r.id]=makeFood(r,data);ids.push(r.id);
 });
 foods=out;list=ids;state='ok';return ids.length;
}
function owns(f){return !!(f&&f.catalogSource==='COFID'&&/^cofid:/.test(String(f.id||'')))}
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
 pending=Promise.resolve().then(function(){return root.HappyFoodLibraries.manifest()})
  .then(function(m){return m.libraries[LIBRARY]?root.HappyFoodLibraries.getJson(LIBRARY):null})
  .then(function(input){if(!input){state='idle';return 0}var n=ingest(input);return Promise.resolve(refresh()).then(function(){return n})})
  .catch(function(){state='fail';if(root.MealCatalog)root.MealCatalog.renderSettings();return 0}).finally(function(){pending=null});
 return pending;
}

function settingsHTML(){
 return '<h3>'+TITLE+'</h3><p>Public Health England, CoFID 2021. '+(state==='ok'?list.length+' продуктов.':'')+
 ' Русские названия — перевод Amurio Meal.</p><p>Contains public sector information licensed under the Open Government Licence v3.0.</p>'+
 '<a href="'+PAGE+'" target="_blank" rel="noopener noreferrer">Таблицы CoFID ↗</a>';
}
function infoHTML(f){
 if(!owns(f))return '';
 return '<section class="happy-card mc-catalog-info"><span class="mc-source-tag">'+TITLE+'</span><dl class="mc-names">'+
 [['Русский','ru'],['English','en']].map(function(x){return '<div><dt>'+x[0]+'</dt><dd lang="'+x[1]+'">'+esc(f.names[x[1]])+'</dd></div>'}).join('')+
 '</dl><p>'+esc(f.sourceInfo.group.ru)+'</p><p>'+esc(f.sourceNotes)+(f.ediblePortion!=null?' Съедобная доля: '+esc(String(f.ediblePortion).replace('.',','))+'.':'')+
 '</p><a href="'+PAGE+'" target="_blank" rel="noopener noreferrer">Таблицы CoFID ↗</a></section>';
}
function footer(f){return owns(f)?'CoFID 2021 · McCance and Widdowson (Великобритания)':null}
root.MealCofid={ingest:ingest,append:append,load:load,owns:owns,infoHTML:infoHTML,footer:footer,settingsHTML:settingsHTML,
 status:function(){return state},count:function(){return list.length},food:function(id){return foods[id]||null}};
if(root.document)load();
})(typeof window!=='undefined'?window:globalThis);
