/* Read-only reference foods. MEXT identifiers never enter the BLS namespace. */
(function(root){
'use strict';
var P=root.MealProducts, foods={}, source=null, state='loading';
var LANGS={ru:'Русский',en:'English',ja:'日本語'},libraryQuery='',selectedSource='BLS',expandedSource=null;
function esc(x){return root.escH?root.escH(x):String(x==null?'':x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function norm(x){return String(x||'').normalize('NFKC').toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ').trim()}
function lang(){var l=root.DB&&LANGS[root.DB.catalogLang]?root.DB.catalogLang:'ru';return l==='ja'&&root.MealSources&&!root.MealSources.enabled(root.DB,'MEXT')?'ru':l}
function name(f){return f.names&&(f.names[lang()]||f.names.ru||f.names.en)||f.n}
// A saved composition is evidence for its diary entry, not a new library product.
// Verify against the actually loaded native catalog; prefixes alone are not proof.
function verifiedReference(f){
 if(!f||typeof f.b!=='string'||f.id!=='bls:'+f.b)return null;
 if((root.DB&&root.DB.foods||[]).some(x=>x&&x.id===f.id))return null;
 var code=f.b,by=root.BLS_BY;
 if(!by||!Object.prototype.hasOwnProperty.call(by,code)||!Array.isArray(by[code])||by[code][0]!==code)return null;
 var regional=!!(root.KAV_M&&Object.prototype.hasOwnProperty.call(root.KAV_M,code))||!!(root.KAV&&Array.isArray(root.KAV.f)&&root.KAV.f.some(r=>r[0]===code));
 var n=typeof root.blsName==='function'?root.blsName(code):by[code][1];
 return {code:code,kind:regional?'KAV':'BLS',name:n,regional:regional};
}
function normalizeReference(f){
 if(!f||(f.catalogSource!=='BLS'&&f.catalogSource!=='HM'))return f;
 var ref=verifiedReference(f);if(!ref)return f;
 var view=P.clone(f);delete view.catalogSource;view.n=ref.name;view.src='BLS';
 if(ref.regional&&typeof root.kavLabel==='function')view.kav=root.kavLabel(ref.code);
 return view;
}
function mextRecipe(f){return !!(f&&f.catalogSource==='HM-JP'&&f.recipe&&Array.isArray(f.recipe.ingredients)&&f.recipe.ingredients.length&&f.sourceInfo&&f.sourceInfo.source==='Happy Meal · расчёт по MEXT')}
function nativeWrapper(f){return !!(f&&typeof f.b==='string'&&f.id==='bls:'+f.b&&(f.catalogSource==='BLS'||f.catalogSource==='HM'))}
function qualifierNote(q){return !q?'':q.state==='trace'?'Tr — следовое количество, не числовой ноль.':q.estimated?'В скобках в MEXT: оценённое значение.':q.state==='missing'?'В источнике нет числового результата.':''}
function makeFood(r,src){
 var fs=root.MealReport.fields(), label='MEXT · '+r.code, fields=fs.map(d=>{
   var q=r.qualifiers&&r.qualifiers[d.key],v=r.nut[d.key];
   return {key:d.key,kind:'standard',name:d.title,unit:d.unit,canonicalUnit:d.unit,category:d.group,value:typeof v==='number'?v:null,status:typeof v==='number'?'value':'missing',origin:'copied',source:label+' · '+r.sourceUrl,sourceQualifier:P.clone(q)||null,notes:qualifierNote(q)};
 });
 (r.extraProperties||[]).forEach(x=>fields.push(Object.assign({kind:'custom',origin:'copied',source:label+' · '+r.sourceUrl,status:x.value==null?'missing':'value',category:'custom',notes:''},P.clone(x))));
 // Meal 31.1: «… первого сорта по MEXT» — без «по MEXT»: каталог и так подписан (Астамур 13.11 00:22)
 // Meal 33.3: джемы и соки — обычный русский порядок слов («Клубничный джем», search-names.js); прежнее название — в словах поиска
 var loc=root.MealSearchNames&&root.MealSearchNames.mext?root.MealSearchNames.mext(r.code):null,variant=P.clone(r.variant);
 var ru=loc?loc.ru:String(r.names.ru||'').replace(/ по MEXT$/,''),names=P.clone(r.names);names.ru=ru;if(names.en)names.en=String(names.en).replace(/ in MEXT$/,'');
 if(loc&&loc.variant&&variant)variant.ru=loc.variant;
 var f={id:r.id,n:ru,names:names,catalogSource:'MEXT',catalogCode:r.code,catalogFamily:r.family,catalogVariant:variant,revision:src.revision||20260327,src:'MEXT',por:{},porG:1,sourceInfo:{source:'MEXT · Standard Tables of Food Composition in Japan',version:src.edition,url:r.sourceUrl,code:r.code,attribution:src.attribution,tables:P.clone(src.downloads),originalValues:P.clone(r.sourceRaw),fieldTables:P.clone(r.sourceTables),notesJa:r.notesJa},sourceNotes:r.sourceNotesRu||'На 100 г съедобной части. '+(r.notesRu||''),ediblePortion:P.clone(r.ediblePortion),composition:{version:1,basisGrams:100,fields:fields}};
 P.project(f);f.w=norm(Object.values(r.names).join(' ')+' '+(loc?loc.ru+' '+loc.words.join(' '):'')+' '+(r.aliases||[]).join(' ')).split(/[^\p{L}\p{N}]+/u).filter(Boolean);f.n=name(f);return f;
}
function ingest(data){source=data.source;foods={};data.foods.forEach(r=>{foods[r.id]=makeFood(r,source)});state='ok';return foods}
function append(db,dict,list){
 var cached=Object.assign({},db.referenceFoods||{});
 Object.values(db.productSnapshots||{}).forEach(f=>{if(f.catalogSource&&!nativeWrapper(f)&&!verifiedReference(f)&&!cached[f.id])cached[f.id]=f});
 // Meal 33.1: полная MEXT — 2538 продуктов. Полная копия каждого при каждой пересборке списка стоила около секунды и держала второй экземпляр
 // составов в памяти. Состав и источник у копии общие с каталогом (на месте их никто не меняет); меры, названия и слова поиска — свои.
 var have=new Set(list.map(x=>x.id));
 Object.values(Object.assign(cached,foods)).forEach(saved=>{if(!saved.catalogSource||nativeWrapper(saved)||verifiedReference(saved))return;var f=Object.assign({},saved);f.por=Object.assign({},saved.por||{});if(saved.names)f.names=Object.assign({},saved.names);if(saved.w)f.w=saved.w.slice();f.n=name(f);if(!f.w)f.w=norm(Object.values(f.names||{ru:f.n}).join(' ')).split(/[^\p{L}\p{N}]+/u).filter(Boolean);dict[f.id]=f;if(!have.has(f.id)){have.add(f.id);list.push(f)}});
 if(root.MealUSDA)root.MealUSDA.append(db,dict,list);
 if(root.MealUzbek)root.MealUzbek.append(db,dict,list);
 if(root.MealDesserts)root.MealDesserts.append(db,dict,list);
 if(root.MealKfct)root.MealKfct.append(db,dict,list);   // Meal 33.4: Корея — свои ID kfct:, отдельно от MEXT
 if(root.MealCiqual)root.MealCiqual.append(db,dict,list);
 if(root.MealCofid)root.MealCofid.append(db,dict,list);
 if(root.MealGame)root.MealGame.append(db,dict,list);   // 11.12.2026: «Дичь» — после всех баз: отметки ставятся на уже собранные карточки
 if(root.MealPreserves)root.MealPreserves.append(db,dict,list);   // Meal 33.3: «Сладкие заготовки» — так же, после USDA и кухонь   // после USDA и кухонь: отметки коллекции ставятся на уже собранные карточки
}
function cacheUsed(db,dict){
 // Diary records already carry versioned composition snapshots; avoid storing them twice.
 var ids=new Set(db.favs||[]);(db.taps||[]).forEach(c=>ids.add(c.fid));
 (db.recipes||[]).forEach(r=>(r.items||r.lines||[]).forEach(i=>ids.add(i.fid)));
 ids.forEach(id=>{var f=dict[id];if(f&&f.catalogSource)(db.referenceFoods||(db.referenceFoods={}))[id]=P.snapshot(f)});
}
function coverage(items,key){
 var known=0,missing=0;(items||[]).forEach(i=>{if(!(i.g>0))return;var f=P.forItem(i,root.FOODS,root.DB);if(P.value(f,key,root.blsVal)==null)missing++;else known++});return {known:known,missing:missing};
}
function totalText(items,key,v){var c=coverage(items,key);return c.missing?(c.known?root.fmt(v):'—'):root.fmt(v)}   // Meal 28: без «≥» — сумма известных значений, как в прототипе
/* 21.12.2026, ускорение поиска (шаг 4): строка для поиска у продукта собиралась заново на каждую букву для всех ~20 тыс.
   продуктов. Теперь она запоминается у самого продукта и собирается заново, только если поменялись название, имена,
   слова или синонимы. */
var HAY=new WeakMap();
function hayOf(f){var h=HAY.get(f),names=f.names||null,ru=names?(names.ru+'\u0001'+names.en+'\u0001'+names.ja):f.n;
 if(h&&h.names===names&&h.ru===ru&&h.n===f.n&&h.w===f.w&&h.wl===(f.w||[]).length&&h.a===f.aliases)return h.hay;
 var hay=norm(Object.values(names||{ru:f.n}).join(' ')+' '+(f.w||[]).join(' ')+' '+(Array.isArray(f.aliases)?f.aliases.join(' '):''));
 HAY.set(f,{names:names,ru:ru,n:f.n,w:f.w,wl:(f.w||[]).length,a:f.aliases,hay:hay});return hay}
function matches(f,q){var query=norm(q),hay=hayOf(f);var hit=root.MealSources&&root.MealSources.textHit?root.MealSources.textHit:function(t,h){return h.includes(t)};return query.split(/\s+/).filter(Boolean).every(t=>hit(t,hay))}   // 16.12.2026: слово — с начала слова, «нут» ≠ «внутренняя»
function search(q,list){
 if(!norm(q))return [];
 return list.filter(f=>f.catalogSource&&(!root.MealSources||root.MealSources.available(root.DB,f))&&matches(f,q)).sort((a,b)=>Number(norm(name(b))===norm(q))-Number(norm(name(a))===norm(q))).slice(0,30);
}
function variants(f){return f&&f.catalogFamily?Object.values(root.FOODS||foods).filter(x=>x.catalogSource===f.catalogSource&&x.catalogFamily===f.catalogFamily&&(!root.MealSources||root.MealSources.available(root.DB,x))).sort((a,b)=>String(a.catalogCode).localeCompare(String(b.catalogCode))):[]}
function variantHTML(f,preview){
 var all=variants(f);if(all.length<2)return '';
 return '<div class="mlVar mc-catalog-variants" role="group" aria-label="Варианты продукта">'+all.map(v=>'<button class="chip'+(v.id===f.id?' on':'')+'" '+(preview?'data-catalog-preview':'data-catalog-variant')+'="'+esc(v.id)+'" aria-pressed="'+(v.id===f.id)+'">'+esc(v.catalogVariant&&(v.catalogVariant[lang()]||v.catalogVariant.ru)||name(v))+'</button>').join('')+'</div>';
}
function infoHTML(f){
 var dessert=root.MealDesserts?root.MealDesserts.membershipHTML(f):'',preserve=root.MealPreserves?root.MealPreserves.membershipHTML(f):'',game=root.MealGame?root.MealGame.membershipHTML(f):'';
 if(root.MealGame&&root.MealGame.owns(f))return root.MealGame.infoHTML(f);
 if(root.MealDesserts&&root.MealDesserts.owns(f))return root.MealDesserts.infoHTML(f);
 if(root.MealPreserves&&root.MealPreserves.owns(f))return root.MealPreserves.infoHTML(f);
 return infoHTMLBase(f)+dessert+preserve+game;
}
function firstSentence(t){t=String(t||'');var m=t.match(/^[^.]*\./);return m?m[0]:t}
function infoHTMLBase(f){
 var ref=verifiedReference(f);
 if(ref)return '';   // Meal 31.1: BLS и региональная библиотека — только строка источника внизу карточки
 if(!f.catalogSource)return '';
 if(f.catalogSource==='USDA'&&root.MealUSDA)return root.MealUSDA.infoHTML(f);
 if(root.MealKfct&&root.MealKfct.owns(f))return root.MealKfct.infoHTML(f);
 if(root.MealCiqual&&root.MealCiqual.owns(f))return root.MealCiqual.infoHTML(f);
 if(root.MealCofid&&root.MealCofid.owns(f))return root.MealCofid.infoHTML(f);
 if(root.MealUzbek&&root.MealUzbek.owns(f))return root.MealUzbek.infoHTML(f);
 if(f.catalogSource!=='MEXT'&&!mextRecipe(f))return '';
 var names=f.names||{},isMext=f.catalogSource==='MEXT',url=f.sourceInfo&&f.sourceInfo.url;
 return '<section class="happy-card mc-catalog-info"><span class="mc-source-tag">'+esc(isMext?'MEXT · Япония':'Happy Meal · рецепт')+'</span><dl class="mc-names">'+Object.keys(LANGS).map(l=>'<div><dt>'+LANGS[l]+'</dt><dd lang="'+l+'">'+esc(names[l]||'—')+'</dd></div>').join('')+'</dl>'+
 (isMext?'<p class="happy-note">'+esc(firstSentence(f.sourceNotes||'На 100 г съедобной части.'))+'</p>':'')+(url&&/^https:\/\/(?:www\.mext\.go\.jp|fooddb\.mext\.go\.jp)\//.test(url)?'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">Таблицы MEXT ↗</a>':'')+
 (f.recipe?'<details><summary>Ингредиенты</summary><ul>'+f.recipe.ingredients.map(i=>'<li>'+esc(i.name)+' — '+i.grams+' г</li>').join('')+'</ul><p class="happy-note">Выход: '+f.recipe.yieldGrams+' г.</p></details>':'')+'</section>';
}
function sourceFooter(f){
 if(f.catalogSource==='USDA'&&f.catalogDataset==='foundation')return 'USDA FoodData Central · Foundation Foods ('+String(f.sourceInfo.version).slice(0,4)+')';
 if(root.MealKfct&&root.MealKfct.owns(f))return root.MealKfct.footer(f);
 if(root.MealCiqual&&root.MealCiqual.owns(f))return root.MealCiqual.footer(f);
 if(root.MealCofid&&root.MealCofid.owns(f))return root.MealCofid.footer(f);
 if(root.MealDesserts&&root.MealDesserts.owns(f))return root.MealDesserts.footer(f);
 if(root.MealPreserves&&root.MealPreserves.owns(f))return root.MealPreserves.footer(f);
 if(root.MealGame&&root.MealGame.owns(f))return root.MealGame.footer(f);
 if(root.MealUzbek&&root.MealUzbek.owns(f))return root.MealUzbek.footer(f);
 var ref=verifiedReference(f);
 if(ref)return ref.kind==='KAV'?'Happy Meal · региональная библиотека':'BLS 4.0 · Max Rubner-Institut (2025)';
 return f.catalogSource==='USDA'?'USDA FoodData Central · SR Legacy (2018)':f.catalogSource==='MEXT'?'MEXT · таблицы 2023':mextRecipe(f)?'Happy Meal · состав по ингредиентам MEXT':f.catalogSource?'Источник не указан':null;
}
/* Meal 31.1: значения без лишних знаков — ккал целыми, от 100 — целыми, от 1 — до десятых, меньше 1 — две значащие цифры */
function num(v,unit){var a=Math.abs(v),o=/ккал|kcal/i.test(unit||'')||a>=100?{maximumFractionDigits:0}:a>=1?{maximumFractionDigits:1}:{maximumSignificantDigits:2};return new Intl.NumberFormat('ru-RU',o).format(v)}
function amount(v,unit,field,scale){
 var q=field&&field.sourceQualifier;
 if(q&&q.state==='trace'&&field.status!=='value')return 'следы';
 if(q&&q.state==='less_than'&&v==null&&Number.isFinite(q.bound))return '< '+num(q.bound*(scale==null?1:scale),unit)+' '+esc(unit);
 if(q&&q.state==='less_than'&&v!=null)return '< '+num(v,unit)+' '+esc(unit);
 if(field&&field.status==='not_detected')return 'Не обнаружено';
 if(v==null){if(q&&q.reason==='MEXT_RAE_not_equivalent_to_BLS_RE')return 'См. RAE ниже';if(q&&q.reason==='MEXT_alpha_tocopherol_not_equivalent_to_BLS_vitamin_E_equivalent')return 'См. α-токоферол ниже';if(q&&q.reason==='KFCT_RAE')return 'См. RAE ниже';if(q&&q.reason==='KFCT_vitamin_E')return 'См. витамин E (KFCT) ниже';return '—'}
 return num(v,unit)+' '+esc(unit);   // оценка (estimated) — в данных; на экране без «≈» (решение Астамура 05.12.2026)
}
function renderSettings(){
 var el=root.document&&root.document.getElementById('mealSources');if(!el)return;
 var bodies={BLS:'<h3>BLS · Германия</h3><p>Max Rubner-Institut (2025): Bundeslebensmittelschlüssel (BLS), Version 4.0 — Deutsche Nährstoffdatenbank. Karlsruhe. DOI 10.25826/Data20251217-134202-0. Лицензия CC BY 4.0. Русские названия — перевод Happy Meal.</p><a href="https://www.blsdb.de/" target="_blank" rel="noopener noreferrer">BLS ↗</a>',
 MEXT:'<h3>MEXT · Япония</h3><p>Standard Tables of Food Composition in Japan, 2023. Исправления от 27.03.2026. '+(state==='ok'?Object.values(foods).filter(f=>f.catalogSource==='MEXT').length+' продуктов и вариантов.':state==='loading'?'Загрузка каталога…':'Каталог не загрузился. Сохранённые записи доступны.')+'</p><p>Японские названия — оригинал. Английский и русский — переводы Happy Meal. Значения на 100 г съедобной части; состояние и отходы указаны в карточке.</p><p>Коммерческое использование и переработка разрешены условиями MEXT. Переводы и сопоставление показателей — Happy Meal, без подтверждения со стороны MEXT.</p><a href="https://www.mext.go.jp/a_menu/syokuhinseibun/mext_00001.html" target="_blank" rel="noopener noreferrer">Исходные таблицы ↗</a> · <a href="https://www.mext.go.jp/b_menu/1351168.htm" target="_blank" rel="noopener noreferrer">Условия использования ↗</a>'+ (state==='fail'?'<button class="happy-button" data-catalog-retry>Повторить загрузку</button>':''),
 HM:'<h3>Happy Meal · рецепты</h3><p>Узбекская кухня: адаптированные плов, шурпа, манты и самса по BLS + USDA; выход учтён, потери нутриентов ещё не откалиброваны. Суши и поке: расчёт по указанным массам ингредиентов MEXT. Кавказская кухня: расчёты по рецептам и BLS 4.0; сулугуни — по справочнику И. М. Скурихина и соавторов.</p><p>Неизвестное значение сохраняется пустым. Отсутствие числа не означает отсутствие вещества. Рецепт и источник видны в карточке.</p>'};
 bodies.USDA=root.MealUSDA?root.MealUSDA.settingsHTML():'<p>USDA: справочник не загрузился. Сохранённые записи не изменены.</p>';
 bodies.DESSERT=root.MealDesserts?root.MealDesserts.settingsHTML():'<p>Десерты: библиотека не загрузилась. Сохранённые записи не изменены.</p>';
 bodies.COFID=root.MealCofid?root.MealCofid.settingsHTML():'';
 bodies.KFCT=root.MealKfct?root.MealKfct.settingsHTML():'<p>KFCT: каталог не загрузился. Сохранённые записи не изменены.</p>';
 bodies.CIQUAL=root.MealCiqual?root.MealCiqual.settingsHTML():'';
 bodies.PRESERVE=root.MealPreserves?root.MealPreserves.settingsHTML():'<p>Сладкие заготовки: каталог не загрузился. Сохранённые записи не изменены.</p>';
 bodies.GAME=root.MealGame?root.MealGame.settingsHTML():'<p>Дичь: каталог не загрузился. Сохранённые записи не изменены.</p>';
 bodies.OWN='<p>Созданные тобой продукты и копии. Отключение скрывает их из нового поиска, но сохраняет продукты, рецепты и записи дневника.</p>';
 /* Meal 29: каталог БАДов (текст прототипа H068); число шаблонов — из скачанного каталога */
 var supp=root.HappySupplementsLibrary,n=supp?supp.templates.length:0,suppCount=n?n+' '+(n%10===1&&n%100!==11?'небрендовый шаблон':n%10>=2&&n%10<=4&&(n%100<12||n%100>14)?'небрендовых шаблона':'небрендовых шаблонов'):'Небрендовые шаблоны';
 bodies.SUPP='<p>'+suppCount+' и твои сохранённые варианты. Состав заполняется по этикетке. Отключение скрывает их из обычного поиска, но не удаляет варианты и записи.</p>'+(supp&&supp.version?'<p>Версия каталога '+esc(supp.version)+'. Шаблоны — примеры по этикеткам, не рекомендации приёма.</p>':'');
 /* Meal 28 (прототип Михалыча и Астамура, 11.11.2026): вместо ряда пилюль — карусель карточек каталогов, листается вбок.
    У каждой карточки свитч «Подключено / Отключено» (то же состояние MealSources, что и раньше) и кнопка загрузки для
    работы без интернета (catalog-offline.js; у «Моих продуктов» её нет — они и так на устройстве). Длинный текст —
    «Показать больше / меньше». */
 var prefs=root.MealSources.preferences(root.DB),cards=root.MealSources.catalog.filter(function(s){return !root.MealSources.purchased||root.MealSources.purchased(s.id)}),   /* Meal 30: не купленный платный набор в настройках не показываем */count=cards.filter(s=>prefs[s.id]).length,off=root.HappyCatalogOffline;
 el.innerHTML='<div class="mc-source-carousel" role="region" aria-roledescription="карусель" aria-label="Каталоги: листай вбок или используй стрелки клавиатуры" tabindex="0">'+cards.map(function(src,i){
  var on=prefs[src.id],last=on&&count===1,body=bodies[src.id].replace(/<h3>.*?<\/h3>/,''),dl=off?off.markup(src.id):'';
  return '<article class="happy-card mc-source-body" data-source-slide="'+src.id+'" role="group" aria-roledescription="слайд" aria-label="'+(i+1)+' из '+cards.length+' · '+esc(src.name)+'">'+
   '<div class="mc-source-head"><div><h3>'+esc(src.name)+'</h3><small>'+(last?'Последний включённый каталог':'')+'</small></div><div class="mc-source-actions">'+
   (dl?'<div class="mc-download-control">'+dl+'<span class="mc-control-caption" data-i18n-ctx="cancel" id="catalogDownloadCaption-'+src.id+'">'+off.caption(src.id)+'</span></div>':'')+
   '<label class="mc-switch-control"><input class="happy-switch" type="checkbox" role="switch" id="mealSource-'+src.id+'" data-food-source="'+src.id+'" aria-label="'+esc(src.name)+'" aria-describedby="mealSourceHelp" '+(on?'checked ':'')+(last?'disabled ':'')+'><span class="mc-control-caption">'+(on?'Подключено':'Отключено')+'</span></label></div></div>'+
   '<div class="mc-source-full" id="sourceFull-'+src.id+'">'+body+'</div><button type="button" class="mc-source-more" data-source-more="'+src.id+'" aria-expanded="false" aria-controls="sourceFull-'+src.id+'" hidden>Показать больше</button>'+
   (dl?'<p class="mc-offline-note" id="catalogOffline-'+src.id+'" role="status">'+esc(off.note(src.id))+'</p>':'')+'</article>';
 }).join('')+'</div>'+
 '<p class="happy-note mc-source-help" id="mealSourceHelp">Хотя бы один каталог всегда включён. Переключатель включает каталог в поиск. Записанная еда и рецепты сохраняются.</p>'+
 '<p class="happy-note">Язык названий MEXT, KFCT, CoFID и переведённой части USDA</p><div class="mc-source-pills" role="group" aria-label="Язык названий MEXT">'+Object.keys(LANGS).map(l=>'<button class="chip'+(lang()===l?' on':'')+'" data-catalog-lang="'+l+'" aria-pressed="'+(lang()===l)+'" '+(l==='ja'&&!prefs.MEXT?'disabled ':'')+'>'+LANGS[l]+'</button>').join('')+'</div><p class="happy-note">'+(!prefs.MEXT?'Японский станет доступен после включения MEXT. ':'')+'Этот выбор меняет названия MEXT и переведённой части USDA, а не язык всех каталогов. Включённая MEXT поддерживает поиск по русским, английским и японским названиям. BLS не переведена на японский; поиск в других каталогах использует имеющиеся названия и синонимы.</p>';
 var carousel=el.querySelector('.mc-source-carousel'),slides=Array.from(carousel.children);
 function disclosure(){slides.forEach(function(card){var open=card.dataset.sourceSlide===expandedSource,full=card.querySelector('.mc-source-full'),button=card.querySelector('[data-source-more]');card.classList.toggle('is-expanded',open);button.hidden=true;if(!card.clientWidth)return;var needed=open||full.scrollHeight>full.clientHeight+1;button.hidden=!needed;button.setAttribute('aria-expanded',String(open));button.textContent=open?'Показать меньше':'Показать больше';full.classList.toggle('is-clipped',needed&&!open);full.inert=needed&&!open;});}
 disclosure();
 if(root.ResizeObserver){if(root._catalogResize)root._catalogResize.disconnect();root._catalogResize=new root.ResizeObserver(disclosure);root._catalogResize.observe(carousel);}
 carousel.addEventListener('click',function(ev){var button=ev.target.closest('[data-source-more]');if(!button)return;expandedSource=expandedSource===button.dataset.sourceMore?null:button.dataset.sourceMore;disclosure();});
 function index(){return slides.reduce(function(best,card,i){return Math.abs(card.offsetLeft-slides[0].offsetLeft-carousel.scrollLeft)<Math.abs(slides[best].offsetLeft-slides[0].offsetLeft-carousel.scrollLeft)?i:best;},0);}
 function to(i){i=Math.max(0,Math.min(slides.length-1,i));selectedSource=cards[i].id;carousel.scrollTo({left:slides[i].offsetLeft-slides[0].offsetLeft,behavior:root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});}
 var selected=slides.find(x=>x.dataset.sourceSlide===selectedSource);if(selected)carousel.scrollLeft=selected.offsetLeft-slides[0].offsetLeft;
 carousel.addEventListener('scroll',function(){selectedSource=cards[index()].id;if(expandedSource&&expandedSource!==selectedSource){expandedSource=null;disclosure();}},{passive:true});
 carousel.addEventListener('keydown',function(ev){if(ev.target!==carousel)return;var i=index();if(ev.key==='ArrowRight')to(i+1);else if(ev.key==='ArrowLeft')to(i-1);else if(ev.key==='Home')to(0);else if(ev.key==='End')to(slides.length-1);else return;ev.preventDefault();});
 if(off)off.refresh();
}
/* 21.12.2026, ускорение (шаг 5, его «Все 7 шагов»): каждый каталог после загрузки пересобирал весь список поиска
   (~25 тыс. продуктов) и перерисовывал экран — до девяти раз подряд при открытии. Теперь пересборка одна на все каталоги,
   что пришли подряд: ждём, пока очередь разбора каталогов опустеет (не дольше 2,5 с), и пересобираем один раз. */
var soon=null;
function refreshSoon(){
 if(soon)return soon;
 return soon=(async()=>{
  var started=Date.now();
  await new Promise(r=>setTimeout(r,60));
  while(root.HappyFoodLibraries&&root.HappyFoodLibraries.busy&&root.HappyFoodLibraries.busy()&&Date.now()-started<2500)await new Promise(r=>setTimeout(r,120));
  soon=null;
  if(root.rebuildLib)root.rebuildLib();if(root.renderAll)root.renderAll();if(root.paintFind&&root.FIND)root.paintFind();renderSettings();
 })();
}
root.MealRefreshSoon=refreshSoon;
async function load(){
 state='loading';renderSettings();
 if(root.MealUSDA)root.MealUSDA.load();
 if(root.MealDesserts)root.MealDesserts.load();
 if(root.MealPreserves)root.MealPreserves.load();
 if(root.MealGame)root.MealGame.load();
 if(root.MealKfct)root.MealKfct.load();
 if(root.MealCiqual)root.MealCiqual.load();
 if(root.MealCofid)root.MealCofid.load();
 try{ingest(await root.HappyFoodLibraries.getJson('mext'));addRecipes();await refreshSoon()}
 catch(e){state='fail'}renderSettings();
}
/* Explicit, editable sample recipes. Cooked rice mass is used; no hidden cooking yield. */
function addRecipes(){
 var definitions=[
  ['shoyu-ramen','ramen-recipe',{ru:'Рамен сёю с курицей',en:'Chicken shoyu ramen',ja:'鶏しょうゆラーメン'},{ru:'Сёю с курицей',en:'Chicken shoyu',ja:'鶏しょうゆ'},[['01048',180],['17024',300],['11288',70],['12005',50],['17007',15],['06227',10]]],
  ['miso-ramen','ramen-recipe',{ru:'Рамен мисо с курицей',en:'Chicken miso ramen',ja:'鶏みそラーメン'},{ru:'Мисо с курицей',en:'Chicken miso',ja:'鶏みそ'},[['01048',180],['17024',300],['11288',70],['12005',50],['17045',25],['06227',10]]],
  ['mushroom-ramen','ramen-recipe',{ru:'Рамен с шиитаке и шпинатом',en:'Shiitake and spinach ramen',ja:'しいたけとほうれん草のラーメン'},{ru:'Шиитаке и шпинат',en:'Shiitake and spinach',ja:'しいたけ・ほうれん草'},[['01048',180],['17022',300],['06268',60],['17007',15],['05018',5],['06227',10]]],

  ['salmon-nigiri','sushi-nigiri',{ru:'Суши нигири с лососем',en:'Salmon nigiri',ja:'サーモンにぎり'},{ru:'Лосось',en:'Salmon',ja:'サーモン'},[['01088',40],['10438',20],['17016',2]]],
  ['tuna-nigiri','sushi-nigiri',{ru:'Суши нигири с тунцом',en:'Tuna nigiri',ja:'まぐろにぎり'},{ru:'Тунец',en:'Tuna',ja:'まぐろ'},[['01088',40],['10252',20],['17016',2]]],
  ['cucumber-maki','sushi-maki',{ru:'Суши маки с огурцом',en:'Cucumber maki',ja:'かっぱ巻き'},{ru:'Огурец',en:'Cucumber',ja:'きゅうり'},[['01088',120],['06065',40],['09004',3],['17016',6]]],
  ['salmon-maki','sushi-maki',{ru:'Суши маки с лососем',en:'Salmon maki',ja:'サーモン巻き'},{ru:'Лосось',en:'Salmon',ja:'サーモン'},[['01088',120],['10438',50],['09004',3],['17016',6]]],
  ['salmon-poke','poke',{ru:'Поке с лососем',en:'Salmon poke bowl',ja:'サーモンポキ丼'},{ru:'Лосось',en:'Salmon',ja:'サーモン'},[['01088',150],['10438',90],['07006',50],['06065',60],['06016',40],['17007',12],['05018',5]]],
  ['tuna-poke','poke',{ru:'Поке с тунцом',en:'Tuna poke bowl',ja:'まぐろポキ丼'},{ru:'Тунец',en:'Tuna',ja:'まぐろ'},[['01088',150],['10252',90],['07006',50],['06065',60],['06016',40],['17007',12],['05018',5]]]
 ];
 definitions.forEach(d=>{
   var ingredients=d[4].map(i=>({food:foods['mext:'+i[0]],grams:i[1]}));if(ingredients.some(i=>!i.food))return;
   var grams=ingredients.map(i=>i.grams),mass=grams.reduce((s,g)=>s+g,0);
   /* Правило Астамура 05.12.2026 (было: пусто хоть у одного ингредиента — у блюда «нет данных»). Теперь «нет данных» — только если показателя
      нет ни у одного ингредиента. Есть хотя бы у одного — сумма известных; у кого-то пусто — поле помечено partial (это не полный итог;
      пометка — в данных и во внутренней библиотеке, на экране её нет — решение Астамура 05.12.2026). Пустое у ингредиента — не ноль. Сам расчёт — MealProducts.sumKnown. */
   function field(base,values,full){
     var s=P.sumKnown(values,grams),lack=s.missing.map(j=>ingredients[j].food.names.ru);
     var f=Object.assign(base,{value:s.value==null?null:s.value/mass,status:s.value==null?'missing':'value',origin:'calculated',source:'Happy Meal · рецепт 1 · ингредиенты MEXT',
       notes:s.value==null?'Нет данных ни у одного ингредиента.':s.partial?'Неполные данные: сумма известных значений. Нет данных: '+lack.join('; ')+'.':full});
     if(s.partial)f.partial=true;
     return f;
   }
   var fields=root.MealReport.fields().map(def=>field({key:def.key,kind:'standard',name:def.title,unit:def.unit,canonicalUnit:def.unit,category:def.group},ingredients.map(i=>P.value(i.food,def.key)),'Расчёт по массам готовых ингредиентов.'));
   // свои показатели источника — те, что есть хотя бы у одного ингредиента (раньше — только у первого и только если есть у всех)
   var custom=[];ingredients.forEach(i=>i.food.composition.fields.forEach(x=>{if(x.kind==='custom'&&!custom.some(c=>c.key===x.key))custom.push(x)}));
   custom.forEach(def=>fields.push(field({key:def.key,kind:'custom',name:def.name,unit:def.unit,category:def.category},ingredients.map(i=>{var x=i.food.composition.fields.find(y=>y.key===def.key&&y.unit===def.unit);return x&&x.status==='value'?x.value:null}),'Расчёт по готовым съедобным ингредиентам.')));
   // Meal 31.1: названия без «— рецепт» (Астамур 13.11 00:22); revision 2 — новые записи берут новое название, старые хранят прежнее.
   // revision 3 — состав по правилу 05.12.2026 (сумма известных); записи дневника, сделанные раньше, хранят свой снимок
   var f={id:'hmjp:'+d[0],n:d[2].ru,names:d[2],catalogSource:'HM-JP',catalogFamily:d[1],catalogVariant:d[3],catalogCode:d[0],revision:3,src:'Happy Meal · расчёт',por:{'порция':mass},porG:1,composition:{version:1,basisGrams:100,fields:fields},sourceInfo:{source:'Happy Meal · расчёт по MEXT',version:1},sourceNotes:'Пример рецепта Happy Meal. Масса готовых съедобных ингредиентов; состав рассчитан, не измерен в лаборатории.',recipe:{yieldGrams:mass,ingredients:ingredients.map(i=>({id:i.food.id,name:i.food.names.ru,grams:i.grams,source:i.food.sourceInfo}))}};
   P.project(f);f.w=norm(Object.values(f.names).join(' ')).split(/[^\p{L}\p{N}]+/u).filter(Boolean);foods[f.id]=f;
 });
}
root.MealCatalog={ingest:ingest,append:append,cacheUsed:cacheUsed,coverage:coverage,totalText:totalText,search:search,matches:matches,name:name,variants:variants,variantHTML:variantHTML,infoHTML:infoHTML,sourceFooter:sourceFooter,verifiedReference:verifiedReference,normalizeReference:normalizeReference,amount:amount,renderSettings:renderSettings,status:function(){return state},load:load,addRecipes:addRecipes};
if(root.document){
 root.document.addEventListener('change',function(ev){
   var b=ev.target.closest('[data-food-source]');if(!b)return;
   var id=b.dataset.foodSource,open=Array.from(root.document.querySelectorAll('#mealSources details')).map(d=>d.open);
   if(!root.MealSources.setEnabled(root.DB,id,b.checked)){b.checked=true;if(root.toast)root.toast('Оставь включённым хотя бы один каталог');return}
   if(id==='USDA'&&b.checked&&root.MealUSDA)root.MealUSDA.load();
   if(id==='DESSERT'&&b.checked&&root.MealDesserts)root.MealDesserts.load();
   if(id==='PRESERVE'&&b.checked&&root.MealPreserves)root.MealPreserves.load();
   if(id==='GAME'&&b.checked&&root.MealGame)root.MealGame.load();
   if(id==='KFCT'&&b.checked&&root.MealKfct)root.MealKfct.load();
   if(id==='CIQUAL'&&b.checked&&root.MealCiqual)root.MealCiqual.load();
   if(id==='COFID'&&b.checked&&root.MealCofid)root.MealCofid.load();
   root.rebuildLib();root.save();root.renderAll();if(root.FIND&&root.paintFind)root.paintFind();
   root.document.querySelectorAll('#mealSources details').forEach((d,i)=>{d.open=!!open[i]});
   var next=root.document.getElementById('mealSource-'+id);if(next&&!next.disabled)next.focus({preventScroll:true});
 });
 root.document.addEventListener('click',function(ev){
   var b=ev.target.closest('[data-catalog-lang],[data-catalog-variant],[data-catalog-retry]');if(!b)return;
   if(b.dataset.catalogLang){if(b.dataset.catalogLang==='ja'&&!root.MealSources.enabled(root.DB,'MEXT'))return;root.DB.catalogLang=b.dataset.catalogLang;root.rebuildLib();root.save();root.renderAll()}
   if(b.hasAttribute('data-catalog-retry'))load();
   if(b.dataset.catalogVariant){var card=b.closest('.mlItem');if(!card)return;var w=card.dataset.w,l=root.lineOf(w,card.dataset.id),g=l.g;root.setFood(l,b.dataset.catalogVariant);l.q=g;l.u='г';l.g=g;root.keep(w);root.rer(w)}
 });
 load();
}
})(typeof window!=='undefined'?window:globalThis);
