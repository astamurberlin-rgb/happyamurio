/* Australian Food Composition Database – Release 3 (2025), © Food Standards Australia New Zealand. */
(function(root){
'use strict';
var ID='AFCD', LIBRARY='afcd', TITLE='AFCD · Австралия';
var PAGE='https://www.foodstandards.gov.au/science-data/food-nutrient-databases/afcd';
var state='idle', pending=null, foods={}, list=[];
function norm(x){return String(x||'').normalize('NFKC').toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ').trim()}
function words(s){return [...new Set(norm(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean))]}
function esc(x){return root.escH?root.escH(x):String(x==null?'':x).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function lang(){var l=root.DB&&root.DB.catalogLang;return l==='en'?'en':'ru'}
function name(f){return f.names[lang()]||f.names.ru||f.names.en}

function makeFood(r, data){
 var defs=data.nutrientDefinitions, standard={}, custom=[];
 var fields=root.MealReport.fields(), label='AFCD Release 3 · '+r.foodCode;
 Object.values(defs).forEach(function(d){
  var raw=r.sourceNutrients[d.id], mark=r.sourceMarks[d.id]||null;
  if(raw==null)return;
  var field={key:d.key,value:raw*d.factor,status:'value',sourceQualifier:mark,sourceIdentifier:d.id,source:label,origin:'copied'};
  if(d.standard)standard[d.key]=field;
  // При переводе в ккал сохраняем в карточке также исходное значение в кДж.
  if(!d.standard||d.derived==='unit')custom.push(Object.assign({},field,{
   key:'prop:afcd:'+d.id,value:raw,sourceQualifier:null,kind:'custom',category:'custom',unit:d.unit,canonicalUnit:d.unit,
   name:d.nameRu,names:{ru:d.nameRu,en:d.name}}));
 });
 var basisGrams=r.basis.unit==='g'?100:(r.specificGravity>0?100*r.specificGravity:null);
 var f={id:r.id,src:ID,catalogSource:ID,catalogCode:r.foodCode,revision:data.source.revision,names:r.names,aliases:r.aliases,
  newToMeal:r.newToMeal,specificGravity:r.specificGravity,ediblePortion:r.ediblePortion,basis:r.basis,por:{},porG:1,sourceInfo:{group:data.groups[r.group],url:PAGE},
  sourceNotes:'На 100 г съедобной части.'};
 r.portions.forEach(function(p){f.por[p.ru]=p.g});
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
 if(!data||!data.source||data.source.id!==ID||!Array.isArray(data.foods))throw Error('Invalid AFCD library');
 var out={},ids=[];
 data.foods.forEach(function(r){
  if(!/^afcd:F[0-9]{6}$/.test(r.id)||out[r.id]||!r.names.ru||!r.names.en)throw Error('Invalid AFCD record');
  out[r.id]=makeFood(r,data);ids.push(r.id);
 });
 foods=out;list=ids;state='ok';return ids.length;
}
function owns(f){return !!(f&&f.catalogSource==='AFCD'&&/^afcd:/.test(String(f.id||'')))}
/* Как MEXT (Meal 33.1): копия в списке поиска делит состав и источник с каталогом, меры, названия и слова — свои. */
function append(db,dict,arr){
 if(state!=='ok'||(root.MealSources&&!root.MealSources.enabled(db,ID)))return;
 var have=new Set(arr.map(function(x){return x.id}));
 list.forEach(function(id){var saved=foods[id],f=Object.assign({},saved);f.por=Object.assign({},saved.por||{});f.names=Object.assign({},saved.names);f.w=saved.w.slice();f.n=name(f);dict[id]=f;if(!have.has(id)){have.add(id);arr.push(f)}else{var i=arr.findIndex(function(x){return x.id===id});arr[i]=f}});
}
function refresh(){if(root.rebuildLib)root.rebuildLib();if(root.renderAll)root.renderAll();if(root.FIND&&root.paintFind)root.paintFind();if(root.MealCatalog)root.MealCatalog.renderSettings()}
function load(force){
 if(pending)return pending;if(state==='ok'&&!force)return Promise.resolve(list.length);
 if(root.MealSources&&!root.MealSources.enabled(root.DB,ID)){state='idle';return Promise.resolve(0)}
 state='loading';if(root.MealCatalog)root.MealCatalog.renderSettings();
 pending=Promise.resolve().then(function(){return root.HappyFoodLibraries.manifest()})
  .then(function(m){return m.libraries[LIBRARY]?root.HappyFoodLibraries.getJson(LIBRARY):null})
  .then(function(input){if(!input){state='idle';return 0}var n=ingest(input);refresh();return n})
  .catch(function(){state='fail';if(root.MealCatalog)root.MealCatalog.renderSettings();return 0}).finally(function(){pending=null});
 return pending;
}

var MEASURES='https://www.foodstandards.gov.au/science-data/food-nutrient-databases/ausnut/food-measures';
var LICENCE='https://www.foodstandards.gov.au/science-data/monitoringnutrients/afcd/datauserlicenceagreement';
/* Атрибуция по лицензии FSANZ (Data User Licence Agreement): правообладатель и название базы, ссылка на лицензию,
   оговорка о данных (Limitation of Data Statement, пункт 1), пометка об изменениях (4C), австралийские данные (4A). Логотипа FSANZ нет. */
function settingsHTML(){
 return '<h3>'+TITLE+'</h3><p>© Food Standards Australia New Zealand. Australian Food Composition Database – Release 3 (2025).'+(state==='ok'?' '+list.length.toLocaleString('ru-RU')+' продуктов.':'')+'</p>'+
 '<p>Данные изменены: русские названия, порции и сопоставление показателей добавил Amurio Meal. FSANZ их не проверял и не одобрял.</p>'+
 '<p>Данные австралийские и могут не подходить для других стран.</p>'+
  '<p>Порции: FSANZ, AUSNUT 2023 – Food measures (<a href="'+MEASURES+'" target="_blank" rel="noopener">таблица мер ↗</a>).</p>'+
 '<p>Оговорка FSANZ о данных: у баз состава продуктов есть ограничения. Число может быть средним составом конкретного образца на момент анализа. Состав разных партий и марок может заметно различаться из-за сезона, обработки, происхождения ингредиентов и способа расчёта.</p>'+
 '<p lang="en">Limitation of Data Statement: There are limitations associated with food composition databases. Food composition data used in the database or databases may represent an average of the nutrient content of a particular sample of foods and ingredients, determined at a particular time. The nutrient composition of foods and ingredients can vary substantially between batches and brands because of a number of factors, including changes in season, processing practices and ingredient source, and methods of calculation.</p>'+
 '<p><a href="'+LICENCE+'" target="_blank" rel="noopener noreferrer">Лицензия FSANZ ↗</a> · <a href="'+PAGE+'" target="_blank" rel="noopener noreferrer">Таблицы AFCD ↗</a></p>';
}
function infoHTML(f){
 if(!owns(f))return '';
 return '<section class="happy-card mc-catalog-info"><span class="mc-source-tag">'+TITLE+'</span><dl class="mc-names">'+
 [['Русский','ru'],['English','en']].map(function(x){return '<div><dt>'+x[0]+'</dt><dd lang="'+x[1]+'">'+esc(f.names[x[1]])+'</dd></div>'}).join('')+
 '</dl><p>'+esc(f.sourceInfo.group.ru)+'</p><p>'+esc(f.sourceNotes)+(f.ediblePortion!=null?' Съедобная доля: '+esc(String(f.ediblePortion).replace('.',','))+' %.':'')+
 '</p><a href="'+PAGE+'" target="_blank" rel="noopener noreferrer">Таблицы AFCD ↗</a></section>';
}
function footer(f){return owns(f)?'AFCD Release 3 · FSANZ (Австралия)':null}
root.MealAfcd={ingest:ingest,append:append,load:load,owns:owns,infoHTML:infoHTML,footer:footer,settingsHTML:settingsHTML,
 status:function(){return state},count:function(){return list.length},food:function(id){return foods[id]||null}};
if(root.document)load();
})(typeof window!=='undefined'?window:globalThis);
