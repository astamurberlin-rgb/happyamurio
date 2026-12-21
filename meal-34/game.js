/* Amurio Meal · каталог «Дичь» — 1.0.0 утверждён Астамуром 11.12.2026 (131 позиция); 1.1.0 (16.12.2026) — плюс 10 расчётов копчёной дичи, 141 позиция. На 100 г съедобной части.
   Файл — запись манифеста «game» ветки meal-libraries (схема amurio-game-catalog/1.0), собран из открытых источников:
   BLS, USDA, MEXT, CoFID, Ciqual, Livsmedelsverket (Швеция), Matvaretabellen (Норвегия), две научные статьи (CC BY 4.0) и расчёты (блюда по рецепту, вяленая и копчёная дичь).
   Поле карточки aliases (с 1.1.0) — слова поиска: «кабан копчёный», «кабанчик копчёный» и т. п.
   Каталог платный (MealSources.paid): без покупки не читается, в поиске и настройках его нет.
   Позиции, которые уже есть в базах Meal (BLS, USDA, MEXT; Ciqual — когда он подключён), второго продукта не создают:
   существующая карточка получает слова поиска и отметку «Входит в «Дичь»», состав у неё прежний, из базы ничего не удаляется.
   Остальные позиции — свои карточки каталога HM-GAME. Числа одной базы продукту другой не присваиваются.
   Блюда-расчёты — по правилу 05.12.2026: сумма известных частей, неполные поля помечены partial только в данных.
   Поле flag (трихинеллёз, печень и витамин A) на экран не выводится: оно для бота и внутреннего документа.
   Неизвестное — не ноль. Аккаунт и дневник модуль не пишет. */
(function(root){
'use strict';
var SCHEMA='amurio-game-catalog/1.0', LIBRARY='game', REVISION=20261211, TITLE='Дичь', LIB={version:'',date:'',author:''};
var BASE={BLS:'bls:',USDA:'usda:',MEXT:'mext:',CIQUAL:'ciqual:'};   // позиции этих баз — отметки на их карточках
var FALLBACK={CIQUAL:1};   // база может быть ещё не подключена: тогда позиция — своей карточкой
var OWN={ash:['Зола','г'],se:['Селен','мкг']};   // полей Meal для них нет — своими строками
var state='idle', pending=null, foods=[], spare={}, members={}, memberIds=[], taggedRows=-1, sources={};
function esc(x){return String(x==null?'':x).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function norm(x){return String(x||'').normalize('NFKC').toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ').trim()}
function words(s){return norm(s).split(/[^\p{L}\p{N}]+/u).filter(function(w){return w.length>1})}
function finite(x){return typeof x==='number'&&Number.isFinite(x)?x:null}
function cap(s){s=String(s||'');return s.charAt(0).toUpperCase()+s.slice(1)}
function ruDate(x){var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(x||''));return m?(+m[3])+' '+['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'][+m[2]-1]+(m[1]!==String(new Date().getFullYear())?' '+m[1]:''):String(x||'')}
function P(){return root.MealProducts}
function hidden(flag){return !flag||flag==='расчёт'||/трихинел|витамин\S* а(?:\s|$)|печен/i.test(flag)}   // решение Астамура 11.12.2026
function fields(c){
 var calc=c.status==='calc',label='Amurio Meal · '+TITLE+' '+LIB.version+' · '+c.source,partial=c.pt||[],std={},custom=[];
 Object.keys(c.nut).forEach(function(k){
  var v=finite(c.nut[k]),field={value:v,status:v==null?'missing':'value',origin:calc?'calculated':'copied',source:label,
   notes:v==null?(calc?'Нет данных ни у одной части блюда.':'В источнике нет значения: неизвестно, не ноль.'):partial.indexOf(k)>=0?'Неполные данные: сумма известных значений.':calc?'Расчёт по рецепту.':''};
  if(v!=null&&partial.indexOf(k)>=0)field.partial=true;
  if(OWN[k]){if(v!=null)custom.push(Object.assign({key:'prop:game:'+k,kind:'custom',name:OWN[k][0],unit:OWN[k][1],canonicalUnit:OWN[k][1],category:'custom'},field))}
  else std[k]=field;
 });
 var known={};
 var out=root.MealReport.fields().map(function(d){known[d.key]=1;return Object.assign({key:d.key,kind:'standard',name:d.title,unit:d.unit,canonicalUnit:d.unit,category:d.group},std[d.key]||{value:null,status:'missing',origin:calc?'calculated':'copied',source:label,notes:'В источнике нет значения: неизвестно, не ноль.'})});
 Object.keys(std).forEach(function(k){if(!known[k])throw Error('Unknown game nutrient '+k)});
 return out.concat(custom);
}
function makeFood(c,input){
 var s=sources[c.src]||{},title=String(c.name).trim(),calc=c.calc||null,note=!hidden(c.flag)?cap(c.flag)+'.':'';
 var f={id:'hmgame:'+c.id.split(':')[1],n:title,names:{ru:title},catalogSource:'HM-GAME',catalogCode:c.code,revision:REVISION,src:TITLE+' · '+(c.status==='calc'?'расчёт':s.base||c.source),por:{},porG:1,porNote:'',
  composition:{version:1,basisGrams:100,fields:fields(c)},
  sourceInfo:{source:'Amurio Meal · '+TITLE,version:input.version,date:input.date,author:input.author,group:c.group,form:c.form,regions:(c.regions||[]).slice(),origin:c.origin||'',
   flag:c.flag||'',base:s.base||c.source,licence:c.licence||s.lic||'',cite:s.cite||'',code:c.code,sourceName:c.source_name||null,
   recipe:calc?calc.recipe:null,method:calc?calc.method:null,calibration:calc?calc.calibration:null,note:note},
  sourceNotes:'На 100 г съедобной части. '+(c.status==='calc'?'Расчёт по рецепту. ':(s.base||c.source)+'. ')+note};
 P().project(f);
 f.w=words(title+' дичь '+c.group+' '+(c.source_name||'')+' '+(Array.isArray(c.aliases)?c.aliases.join(' '):''));
 return f;
}
function ingest(input){
 if(!input||input.schema!==SCHEMA||input.library!==LIBRARY||!Array.isArray(input.cards)||!input.sources||typeof input.version!=='string')throw Error('Invalid game library');
 var ids=new Set(),own=[],alt={},mem={},memIds=[];
 LIB={version:input.version.split('.').slice(0,2).join('.'),date:ruDate(input.date),author:String(input.author||'')};sources=input.sources;
 input.cards.forEach(function(c){
  if(!c||!/^game:\d{3}$/.test(c.id||'')||ids.has(c.id)||!String(c.name||'').trim()||!c.nut||typeof c.nut!=='object'||!input.sources[c.src]||!String(c.code||'').trim())throw Error('Invalid game record');
  ids.add(c.id);
  var prefix=BASE[c.src];
  if(prefix){
   var id=prefix+c.code;if(mem[id])throw Error('Game record marked twice: '+id);
   mem[id]={id:id,titleRu:String(c.name).trim(),group:c.group,note:c.origin?cap(c.origin)+'.':'',flag:c.flag||'',aliases:['дичь',c.group]};memIds.push(id);
   if(FALLBACK[c.src]){var g=makeFood(c,input);P().validate(g);alt[id]=g}
  }else{var f=makeFood(c,input);P().validate(f);own.push(f)}
 });
 foods=own;spare=alt;members=mem;memberIds=memIds;taggedRows=-1;state='ok';return own.length;
}
function owns(f){return !!(f&&f.catalogSource==='HM-GAME'&&/^hmgame:/.test(f.id)&&f.composition)}
function member(f){return f&&!owns(f)&&members[f.id]||null}
/* Отметка существующей карточки: без второго продукта и без изменения её состава. */
function mark(f,m){
 if(!f||f.gameCollection)return;
 f.gameCollection={title:m.titleRu,group:m.group};
 f.w=(f.w||[]).slice();words(m.titleRu+' '+m.aliases.join(' ')).forEach(function(w){if(f.w.indexOf(w)<0)f.w.push(w)});
}
/* Строки BLS ищутся по своим массивам: слова названия в каталоге — в строку синонимов BLS_X (как у десертов и заготовок). */
function tagBls(){
 var B=root.BLS,X=root.BLS_X;if(state!=='ok'||!B||!Array.isArray(B.f)||!Array.isArray(X)||B.f.length===taggedRows)return;
 var index={};B.f.forEach(function(r,i){index[r[0]]=i});
 memberIds.forEach(function(id){
  if(!/^bls:/.test(id))return;var i=index[id.slice(4)];if(i==null||typeof X[i]!=='string')return;
  var have=words(B.f[i][1]+' '+X[i]),add=words(members[id].titleRu+' '+members[id].aliases.join(' ')).filter(function(w){return have.indexOf(w)<0});
  if(add.length)X[i]=(X[i]+' '+add.join(' ')).trim();
 });
 taggedRows=B.f.length;
}
function on(){return !root.MealSources||root.MealSources.enabled(root.DB,'GAME')}
function put(saved,dict,list){var f=P().clone(saved);dict[f.id]=f;var i=list.findIndex(function(x){return x.id===f.id});if(i<0)list.push(f);else list[i]=f}
function append(db,dict,list){
 if(state!=='ok'||!on())return;
 foods.forEach(function(saved){put(saved,dict,list)});
 memberIds.forEach(function(id){var f=dict[id];if(f)mark(f,members[id]);else if(spare[id])put(spare[id],dict,list)});
 tagBls();
}
function refresh(){if(root.MealRefreshSoon)return root.MealRefreshSoon();if(root.rebuildLib)root.rebuildLib();if(root.renderAll)root.renderAll();if(root.FIND&&root.paintFind)root.paintFind();if(root.MealCatalog)root.MealCatalog.renderSettings()}   // 21.12.2026: одна пересборка на несколько каталогов (шаг 5)
function load(force){
 if(pending)return pending;if(state==='ok'&&!force)return Promise.resolve(foods.length);
 if(!on())return Promise.resolve(0);
 state='loading';if(root.MealCatalog)root.MealCatalog.renderSettings();
 pending=Promise.resolve().then(function(){return root.HappyFoodLibraries.getJson(LIBRARY)}).then(function(input){var n=ingest(input);return Promise.resolve(refresh()).then(function(){return n})}).catch(function(){state='fail';if(root.MealCatalog)root.MealCatalog.renderSettings();return 0}).finally(function(){pending=null});
 return pending;
}
function counts(){var extra=Object.keys(spare).length;return {own:foods.length,members:memberIds.length-extra,later:extra,total:foods.length+memberIds.length}}
function settingsHTML(){
 var c=counts(),status=state==='ok'?c.total+' позиция: оленина, косуля, лось, северный олень, кабан, заяц, утка, фазан, куропатка, вальдшнеп, копчёная дичь и блюда из дичи.':state==='loading'?'Загрузка каталога…':state==='fail'?'Каталог не загрузился. Сохранённые записи доступны.':'Каталог загрузится при первом поиске.';
 return '<h3>'+TITLE+'</h3><p>Вся дичь в одном месте. '+status+'</p><p>'+(LIB.version?'Версия '+esc(LIB.version)+' ('+esc([LIB.author,LIB.date].filter(Boolean).join(', '))+'). ':'')+'Источники: BLS (Германия), USDA (США), MEXT (Япония), CoFID (Великобритания), Ciqual (Франция), Livsmedelsverket (Швеция), Matvaretabellen (Норвегия), две научные статьи с открытой лицензией и расчёты: блюда по рецепту, вяленая и копчёная дичь. Значения на 100 г съедобной части. Неизвестное значение — не ноль.</p>';
}
function membershipHTML(f){var m=member(f);return m&&on()&&state==='ok'?'<p class="happy-note">Входит в «'+TITLE+'»'+(norm(m.titleRu)!==norm(f.n)?' как «'+esc(m.titleRu)+'»':'')+'.'+(m.note?' '+esc(m.note):'')+'</p>':''}
function infoHTML(f){
 if(!owns(f))return '';
 var i=f.sourceInfo||{},calc=!!i.recipe;
 return '<section class="happy-card mc-catalog-info"><span class="mc-source-tag">'+TITLE+' · '+esc(calc?(/^копчение/.test(i.method||'')?'расчёт копчения':'расчёт по рецепту'):i.base)+'</span>'+
  (i.origin?'<p class="happy-note">'+esc(cap(i.origin))+'.</p>':'')+
  (i.note?'<p class="happy-note">'+esc(i.note)+'</p>':'')+
  (calc?'<p>'+esc(i.recipe)+'</p>':'<p>'+esc(i.cite)+'</p>'+(i.licence&&i.licence!=='—'?'<p class="happy-note">Лицензия: '+esc(i.licence)+'.</p>':''))+'</section>';
}
function footer(f){if(!owns(f))return null;var by=[LIB.author,LIB.date].filter(Boolean).join(', ');return 'Каталог «'+TITLE+'»'+(by?' · '+by:'')}
root.MealGame={ingest:ingest,append:append,load:load,owns:owns,member:member,membershipHTML:membershipHTML,infoHTML:infoHTML,footer:footer,settingsHTML:settingsHTML,counts:counts,status:function(){return state},foods:function(){return foods.slice()},spare:function(){return Object.keys(spare).map(function(k){return spare[k]})},memberIds:function(){return memberIds.slice()}};
if(root.document)load();   // как preserves.js: модуль стоит после catalog.js и стартует сам; без покупки ничего не читает
})(typeof window!=='undefined'?window:globalThis);
