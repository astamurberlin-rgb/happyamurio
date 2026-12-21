/* USDA FoodData Central: SR Legacy and Foundation Foods. */
(function(root){
'use strict';
var data=null,state='idle',pending=null,records=[],definitions={},source={};
var foundation=null,foundationState='idle',foundationPending=null;
function norm(x){return String(x||'').normalize('NFKC').toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ').trim()}
function esc(x){return String(x==null?'':x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function selectedName(r){var l=root.DB&&root.DB.catalogLang||'ru';return r.names[l]||r.names.ru||r.names.en}
function displayUnit(u){return ({g:'г',mg:'мг','µg':'мкг',ug:'мкг',kcal:'ккал',kJ:'кДж',IU:'МЕ','sp gr':'отн.'})[u]||u}
function finite(x){return typeof x==='number'&&Number.isFinite(x)?x:null}
/* Meal 33.5 (Астамур 17.11.2026): углеводы для дневника — готовое значение без клетчатки, если оно есть; иначе углеводы по разности
   (USDA 1005, вместе с клетчаткой) минус клетчатка (1079), если известны оба (≈, расчёт; не меньше нуля); иначе прочерк.
   Так же, как «Углеводы» BLS, MEXT и KFCT — без клетчатки. Ревизия продуктов USDA — 20261117: состав изменился, прежние записи
   дневника хранят свои снимки (@20180401) и не пересчитываются. */
var REVISION=20261117;
function carbs(r){
 var ready=finite(r.nut&&r.nut.carb);if(ready!=null)return {value:ready,derived:null};
 var s=r.sourceNutrients||{},total=finite(s['1005']),fib=finite(s['1079']);
 if(total==null||fib==null)return {value:null,derived:null,total:total};
 return {value:Math.round(Math.max(0,total-fib)*1e6)/1e6,derived:'USDA_total_minus_fiber',total:total,fib:fib};
}
function fields(r,dataset){
 var defs=dataset?dataset.nutrientDefinitions:definitions;
 var label='USDA · '+(dataset?'Foundation Foods':'SR Legacy')+' · FDC '+r.code,cb=carbs(r);
 var standard=root.MealReport.fields().map(function(d){
  if(d.key==='carb'&&cb.derived)return {key:d.key,kind:'standard',name:d.title,unit:d.unit,canonicalUnit:d.unit,category:d.group,value:cb.value,status:'value',origin:'calculated',source:label+' · '+r.sourceUrl,sourceQualifier:{state:'value',estimated:true,derived:cb.derived},notes:'Рассчитано: углеводы по разности '+cb.total+' г минус клетчатка '+cb.fib+' г (USDA).'};
  var v=finite(r.nut[d.key]),notes=v==null?(d.key==='carb'&&cb.total!=null?'Клетчатка в USDA не указана: углеводы без неё не посчитать.':'В источнике нет сопоставимого числового результата.'):'';
  var original=d.key==='kcal'&&dataset&&defs[r.nutOrigins.kcal];
  return {key:d.key,kind:'standard',name:d.title,unit:d.unit,canonicalUnit:d.unit,category:d.group,value:v,status:v==null?'missing':'value',origin:'copied',source:label+' · '+r.sourceUrl,notes:original?original.nameRu:notes};
 });
 Object.keys(r.sourceNutrients||{}).forEach(function(id){var def=defs[id];if(!def||def.standard)return;var v=finite(r.sourceNutrients[id]);standard.push({key:def.key||'prop:usda:'+id,kind:'custom',name:def.nameRu||def.name,unit:displayUnit(def.unit),canonicalUnit:displayUnit(def.unit),originalUnit:def.unit,category:'custom',value:v,status:v==null?'missing':'value',origin:'copied',source:label+' · '+r.sourceUrl,notes:'Исходное определение USDA; не подменяет показатель с другим определением.'})});
 return standard;
}
function portionMap(r){
 var out={};(r.portions||[]).forEach(function(p){if(!(p.gramWeight>0))return;var unit=p.measure||p.modifier||p.measureUnit||'serving';if(typeof unit==='object')unit=unit.name||'serving';var label=(p.amount&&p.amount!==1?p.amount+' ':'')+unit;label=label.trim().slice(0,80);if(!label||label==='г')return;if(out[label]&&out[label]!==p.gramWeight)label=(label.slice(0,65)+' ('+p.gramWeight+' g)').slice(0,80);out[label]=p.gramWeight});return out;
}
/* Meal 33.10: подписи мер по-русски (usda-measures.js). Ключ меры (f.por) — прежний, английский: по нему записи дневника
   находят свою меру; меняется только то, что видно на экране. Единицы еды — из профиля: 'metric' или 'oz'. */
var UNITS='metric';
function isUsda(f,fid){return !!(f&&(f.catalogSource==='USDA'||/^usdaf?:/.test(String(f.id||''))))||/^usdaf?:/.test(String(fid||''))}
function measureOf(f,u,fid){
 var M=root.MealUSDAMeasures;if(!M||!u||u==='г'||!isUsda(f,fid)||!/[A-Za-z]/.test(u))return null;
 if(f&&f.own&&f.own[u])return null;
 /* ключ собран portionMap: «количество модификатор», при совпадении подписей — « (N g)» в конце */
 var m=String(u).match(/^(\d*\.?\d+) (.+)$/),p=m?{amount:+m[1],modifier:m[2]}:{amount:1,modifier:u};
 if(/^usdaf:/.test(String(fid||f&&f.id||'')))p.foundation=true;
 return p;
}
function unitLabel(f,u,fid){var p=measureOf(f,u,fid);if(!p)return null;try{return root.MealUSDAMeasures.label(p,UNITS)}catch(e){return null}}
/* слово после числа, коротко — для строки дневника: «2 чашки США» (объём чашки — на кнопке меры); склонять нечего — «2 × банка (298 г)» */
function unitWord(f,u,q,fid){
 var p=measureOf(f,u,fid);if(!p)return null;
 try{var M=root.MealUSDAMeasures,lab=M.label(p,UNITS,true);if(q===1)return lab;return M.phrase(p,q,UNITS,true)||'× '+lab}catch(e){return null}
}
/* мера — только объём или масса («30 мл», «3 oz»): в дневнике — общим количеством, «61 мл», а не «2 × 30 мл» */
function amountText(f,u,q,fid){
 var lab=unitLabel(f,u,fid);if(!lab||!(q>0)||!/^[\d,]+ (мл|л|oz|fl oz|lb)$/.test(lab))return null;
 var p=measureOf(f,u,fid);try{return root.MealUSDAMeasures.label({amount:p.amount*q,modifier:p.modifier,foundation:p.foundation},UNITS)}catch(e){return null}
}
function setUnits(u){u=u==='oz'?'oz':'metric';if(u===UNITS)return false;UNITS=u;return true}
function makeFood(r,dataset){
 var f={id:r.id,n:selectedName(r),names:Object.assign({},r.names),catalogSource:'USDA',catalogCode:String(r.code),catalogGroup:String(r.category||''),revision:REVISION,src:'USDA',por:portionMap(r),porG:1,k:finite(r.nut.kcal),p:finite(r.nut.prot),f:finite(r.nut.fat),c:carbs(r).value,w:r.searchWords.slice(),
 sourceInfo:{source:'USDA · FoodData Central · SR Legacy',nameOrigins:r.nameOrigins||null,version:'April 2018',url:r.sourceUrl,code:String(r.code),ndbNumber:r.ndbNumber,publicationDate:r.publicationDate,license:'CC0',archiveUrl:source.downloadUrl||source.url,originalNutrients:r.sourceNutrients},
 sourceNotes:'На 100 г съедобной части. SR Legacy, выпуск апреля 2018; публикация записи FDC: '+(r.publicationDate==='4/1/2019'?'01.04.2019':r.publicationDate||'не указана')+'. Это не новые измерения 2026 года. Углеводы — по разности минус клетчатка (≈, расчёт Happy Meal); углеводы с клетчаткой, витамин A RAE и α-токоферол показаны отдельно: определения отличаются от BLS. Порции — меры USDA в граммах; подписи переведены на русский и пересчитаны в граммы и миллилитры (в профиле можно выбрать унции), американская чашка — 237 мл.'};
 if(dataset){
  var edition=dataset.source;
  f.catalogDataset='foundation';
  f.revision=edition.revision;
  f.sourceInfo={source:'USDA FoodData Central · Foundation Foods',nameOrigins:r.nameOrigins||null,version:edition.releaseDate,url:r.sourceUrl,code:String(r.code),ndbNumber:r.ndbNumber,publicationDate:r.publicationDate,license:edition.license,archiveUrl:edition.downloadUrl,originalNutrients:r.sourceNutrients,nutOrigins:r.nutOrigins};
  f.sourceNotes='На 100 г съедобной части. Foundation Foods, выпуск '+dateLabel(edition.releaseDate)+'. Источник каждого значения указан в составе. Вес меры относится к указанному количеству.';
 }
 // Only selected/inspected foods allocate full composition fields. Snapshot JSON
 // evaluates this enumerable getter and persists independent plain data.
 var composition;Object.defineProperty(f,'composition',{enumerable:true,configurable:true,get:function(){return composition||(composition={version:1,basisGrams:100,fields:fields(r,dataset)})},set:function(v){composition=v}});
 return f;
}
function ingest(input){
 if(!input||!Array.isArray(input.foods)||!input.source||!input.nutrientDefinitions)throw Error('Invalid USDA dataset');
 var ids=new Set();input.foods.forEach(function(r){if(!/^usda:\d+$/.test(r.id)||ids.has(r.id)||!r.names||!r.names.en||!r.nut)throw Error('Invalid USDA record');ids.add(r.id);if(root.MealSearchNames)root.MealSearchNames.localizeUsda(r);/* Update 27: русские названия 15 записей — наша локализация, не зависит от коллекции «Десерты» */r.searchWords=norm(Object.values(r.names).join(' ')+' '+(r.aliases||[]).join(' ')).split(/[^\p{L}\p{N}]+/u).filter(Boolean)});
 data=input;source=input.source;definitions=input.nutrientDefinitions;records=input.foods;state='ok';return records.length;
}
function ingestFoundation(input){
 if(!input||!input.source||input.source.dataType!=='Foundation'||!Number.isSafeInteger(input.source.revision)||!/^\d{4}-\d{2}-\d{2}$/.test(input.source.releaseDate)||!input.nutrientDefinitions||!Array.isArray(input.foods))throw Error('Invalid Foundation Foods dataset');
 var ids=new Set();
 input.foods.forEach(function(r){
  if(!r||!/^usdaf:\d+$/.test(r.id)||ids.has(r.id)||!r.names||!r.names.en||!r.names.ru||!r.nut||!r.nutOrigins)throw Error('Invalid Foundation Foods record');
  ids.add(r.id);
  r.searchWords=norm(Object.values(r.names).join(' ')+' '+(r.aliases||[]).join(' ')).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
 });
 foundation=input;
 foundationState='ok';
 return ids.size;
}
/* Meal 34.8x (решение Астамура 09.12.2026): меры не теряются. У продукта Foundation с надёжной парой в SR Legacy
   (по ссылке или номеру NDB — тот же продукт в том же состоянии) недостающие меры берутся из пары: у сортовых яблок
   в Foundation только порция с этикетки (RACC 140 г), а вес среднего плода — в SR (Гренни Смит 167 г). Своя мера
   Foundation с тем же названием важнее. Переносится только вес меры, состав — из Foundation. */
/* одинаковая мера — по русской подписи без граммов в скобках: «tbsp» и «tablespoon», «fruit, medium» и «medium» — одна кнопка */
function measureHead(k){
 var M=root.MealUSDAMeasures,m=String(k).match(/^(\d*\.?\d+) (.+)$/),p=m?{amount:+m[1],modifier:m[2]}:{amount:1,modifier:String(k)},lab='';
 try{lab=M?M.label(p,'metric'):''}catch(e){lab=''}
 // «средняя штука», «средний плод», «средний (длина 18–20 см)» — одна и та же мера: средний плод
 return String(lab||k).toLowerCase().replace(/ё/g,'е').replace(/\s*\([^)]*\)/g,'').replace(/^1 /,'').replace(/(^|\s)(штука|плод)(?=\s|$)/g,' ').replace(/(средн|маленьк|больш|крупн)[а-я]*/g,'$1').replace(/\s+/g,' ').trim();
}
function carryPortions(f,r,byId){
 var m=foundation.srLegacyMatches&&foundation.srLegacyMatches[r.id];if(!m||(m.by!=='link'&&m.by!=='ndb'))return;
 var sr=byId[m.sr];if(!sr)return;
 var have=new Set(Object.keys(f.por).map(measureHead)),from=[],own=portionMap(sr);
 Object.keys(own).forEach(function(k){
  // порция с этикетки — своя у Foundation (RACC); этикеточная мера SR вторую кнопку «порция с этикетки» не добавляет
  if(/RACC|NLEA/i.test(k)||f.por[k])return;
  var h=measureHead(k);if(have.has(h))return;
  have.add(h);f.por[k]=own[k];from.push(k);
 });
 if(!from.length)return;
 f.porFrom={};from.forEach(function(k){f.porFrom[k]=m.sr});
 f.sourceNotes+=' Меры без пары в Foundation ('+from.length+') — вес из USDA SR Legacy, тот же продукт ('+m.sr+').';
}
function append(db,dict,list){
 var have=new Set(list.map(function(f){return f.id}));
 function place(f){dict[f.id]=f;if(!have.has(f.id)){list.push(f);have.add(f.id)}else{var i=list.findIndex(function(x){return x.id===f.id});list[i]=f}}
 records.forEach(function(r){place(makeFood(r))});
 if(foundation){
  var byId={};records.forEach(function(r){byId[r.id]=r});
  foundation.foods.forEach(function(r){var f=makeFood(r,foundation);carryPortions(f,r,byId);place(f)});
 }
}
function refresh(){if(root.MealRefreshSoon)return root.MealRefreshSoon();if(root.rebuildLib)root.rebuildLib();if(root.renderAll)root.renderAll();if(root.FIND&&root.paintFind)root.paintFind();if(root.MealCatalog)root.MealCatalog.renderSettings()}   // 21.12.2026: одна пересборка на несколько каталогов (шаг 5)
function loadFoundation(force){
 if(foundationPending)return foundationPending;
 if(!force&&(foundationState==='ok'||foundationState==='missing'))return Promise.resolve();
 foundationPending=root.HappyFoodLibraries.manifest().then(function(m){
  if(!Object.prototype.hasOwnProperty.call(m.libraries,'usdaf')){foundationState='missing';return}
  foundationState='loading';
  if(root.MealCatalog)root.MealCatalog.renderSettings();
  return root.HappyFoodLibraries.getJson('usdaf').then(function(input){ingestFoundation(input);return refresh()});
 }).catch(function(){foundationState='fail'}).finally(function(){
  foundationPending=null;
  if(root.MealCatalog)root.MealCatalog.renderSettings();
 });
 return foundationPending;
}
function load(force){
 if(root.MealSources&&!root.MealSources.enabled(root.DB,'USDA'))return Promise.resolve(0);
 if(!pending&&(state!=='ok'||force)){
  state='loading';if(root.MealCatalog)root.MealCatalog.renderSettings();
  pending=Promise.resolve().then(function(){return root.HappyFoodLibraries.getJson('usda')}).then(function(input){var n=ingest(input);return Promise.resolve(refresh()).then(function(){return n})}).catch(function(){state='fail';if(root.MealCatalog)root.MealCatalog.renderSettings();return 0}).finally(function(){pending=null});
 }
 // Foundation — после SR: меры из пары SR переносятся при сборке списка, без SR у сортового яблока осталась бы одна RACC (09.12.2026)
 return Promise.resolve(pending||records.length).then(function(n){return loadFoundation(force).then(function(){return n})});
}
function dateLabel(iso){return iso.split('-').reverse().join('.')}
function settingsHTML(){
 var extra=foundation?'<p>Foundation Foods · выпуск '+dateLabel(foundation.source.releaseDate)+'. Количество записей — '+foundation.foods.length+'.</p>':'';
 if(foundationState==='loading')extra+='<p>Загрузка Foundation Foods…</p>';
 if(foundationState==='fail')extra+='<p>Foundation Foods сейчас недоступен.</p>';
 return '<h3>USDA · США</h3><p>FoodData Central · SR Legacy, выпуск апреля 2018. '+(state==='ok'?records.length+' записей.':state==='loading'?'Загрузка справочника…':state==='fail'?'Справочник не загрузился. Сохранённые продукты доступны.':'Справочник загрузится при включении USDA.')+'</p>'+extra+'<p>Полный набор SR Legacy из официальной выгрузки; не все типы FoodData Central, без отдельного набора Branded. Дата публикации записи FDC (обычно 2019) не означает дату измерения состава.</p><p>Русские названия у всех продуктов, оригинальные английские доступны для поиска. Меры порций — по-русски, в граммах и миллилитрах (единицы еды — в профиле); американская чашка — 237 мл, не наша 200 мл. Неизвестные и несопоставимые нутриенты не заменяются нулями.</p><p>USDA: общественное достояние, CC0. Значения и меры на карточке относятся к конкретному продукту и его состоянию.</p><a href="https://fdc.nal.usda.gov/download-datasets/" target="_blank" rel="noopener noreferrer">Официальная выгрузка ↗</a>'+ ((state==='fail'||foundationState==='fail')?'<button class="happy-button" data-usda-retry>Повторить загрузку USDA</button>':'');
}
function carbHTML(f,grams){
 if(!f||f.catalogSource!=='USDA')return '';
 var field=(f.composition&&f.composition.fields||[]).find(function(x){return x.key==='prop:usda:1005'}),v=field&&field.status==='value'?field.value*grams/f.composition.basisGrams:null;
 // Meal 31.1: одной строкой, без методики — углеводы USDA считаны вместе с клетчаткой
 return v==null?'':'<section class="happy-card"><h3>Углеводы с клетчаткой</h3><p><strong>'+new Intl.NumberFormat('ru-RU',{maximumFractionDigits:1}).format(v)+' г</strong></p></section>';
}
function infoHTML(f){var info=f.sourceInfo||{},names=f.names||{},url=info.url,first=String(f.sourceNotes||'На 100 г съедобной части.').match(/^[^.]*\./);return '<section class="happy-card mc-catalog-info"><span class="mc-source-tag">USDA · США</span>'+(names.ru&&names.en&&names.en!==f.n?'<dl class="mc-names"><div><dt>Оригинал</dt><dd lang="en">'+esc(names.en)+'</dd></div></dl>':'')+'<p class="happy-note">'+esc(first?first[0]:'На 100 г съедобной части.')+'</p>'+(/^https:\/\/fdc\.nal\.usda\.gov\//.test(url||'')?'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">Запись USDA ↗</a>':'')+'</section>'}
function legacyReplacement(id){
 var legacy=data&&data.legacySearchReplacements, newer=foundation&&foundation.legacySearchReplacements;
 return legacy&&legacy[id]||newer&&newer[id]||null;
}
function srMatch(id){
 var match=foundation&&foundation.srLegacyMatches&&foundation.srLegacyMatches[id];
 var replacements=foundation&&foundation.legacySearchReplacements;
 return match&&(!replacements||replacements[match.sr]===id)?match:null;
}
root.MealUSDA={unitLabel:unitLabel,unitWord:unitWord,amountText:amountText,setUnits:setUnits,units:function(){return UNITS},carbHTML:carbHTML,legacyReplacement:legacyReplacement,srMatch:srMatch,pairOf:function(id){return foundation&&foundation.srLegacyMatches&&foundation.srLegacyMatches[id]||null},ingest:ingest,ingestFoundation:ingestFoundation,append:append,load:load,settingsHTML:settingsHTML,infoHTML:infoHTML,count:function(){return records.length},status:function(){return state}};
if(root.document)root.document.addEventListener('click',function(ev){if(ev.target.closest('[data-usda-retry]'))load(true)});
})(typeof window!=='undefined'?window:globalThis);
