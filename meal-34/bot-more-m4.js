/* Amurio Meal · новые умения бота, пачка M4 (решение Астамура 19.12.2026). Модуль крюка MealBotMore (bot.js, handle0 и tap).
   Свои продукты: описание, напиток/еда, копия состава, порции, масса основы, свойства (добавить, убрать, источник, своё свойство),
   найти показатель, коэффициент и история (Pro), убрать продукт, забыть своё слово.
   Каталоги: поиск, просмотр каталога, загрузка для работы без интернета, язык названий, ссылки на источник.
   Продукт сохраняется теми же шагами, что «Сохранить» редактора и quickEdit (MealProducts.fromFood → upsert → snapshotItems), с «Отменить».
   match — чистая функция (строка и регулярные выражения, работает в Node); поиск по данным — в run. — Claude · 19.12.2026 */
(function(){'use strict';
var G=typeof window!=='undefined'?window:{}, A=null, MP=null;
var MYO='(?:мо(?:его|ему|ей|ем|их|им|и|й|ю|я|е) )?', PRD='(?:продукт[а-я]* )?', N='(\\d+(?:\\.\\d+)?)', GR=' ?(?:г|гр|грамм[а-я]*)';
var VERB='(?:(?:запиши|укажи|поставь|впиши|добавь|измени|поменяй) )?', TXF='(сорт|регион(?: происхождения)?|состояние|описание|заметк[а-я]*)', MTF='(источник|примечание|лаборатори[яю]|метод|дат[ау] измерения)';
var LNG='(русск|английск|японск)[а-я]*', LV='(?:(?:покажи|поставь|сделай|включи|переключи|выбери) )?';
function rx(s){ return new RegExp(s) }
var R={
  del:/^(?:удали|убери|сотри) (?:из )?(?:мой|свой|моих|мои|своих) продукт[а-я]* (.+)$/,
  forget:/^забудь что (.+?) (?:это|значит|означает) (.+)$/,
  ren:/^переименуй (?:свойство|показатель) (.+?) у (?:мо[а-я]+ )?(.+?) в (.+)$/,
  cat:rx('^(?:(?:поставь|смени|измени|выбери) )?категори[яю] (?:свойства |показателя )?(.+?) у '+MYO+'(.+?)(?: :)? (.+)$'),
  map:rx('^сопоставь (?:свойство |показатель )?(.+?) у '+MYO+'(.+?) с (.+)$'),
  unmap:rx('^(?:сними|убери) сопоставление (?:свойства |показателя )?(.+?) у '+MYO+'(.+)$'),
  txt1:rx('^'+VERB+'у '+MYO+'(.+?) '+TXF+'(?: :)? (.+)$'),
  txt2:rx('^'+VERB+TXF+' (?:у|для|к) '+MYO+'(.+?) : (.+)$'),
  txt3:/^переименуй (?:мо[йеи] |свой )?продукт (.+?) в (.+)$/,
  meta1:rx('^(?:(?:запиши|укажи|поставь) )?'+MTF+' (?:показателя |для )?(.+?) у '+MYO+'(.+?)(?: :)? (.+)$'),
  meta2:rx('^у '+MYO+'(.+?) '+MTF+' (.+?) : (.+)$'),
  drink:rx('^(?:(?:отметь|считай|запомни) )?(?:что )?'+MYO+'(.+?)( :)? ((?:это|как) )?(напит[а-я]*|ед[ауыой]{1,2})$'),
  copy1:rx('^(?:возьми|скопируй|перенеси) (?:для|в) '+MYO+PRD+'(.+?) (?:состав|свойства) (?:из |от |у )?(.+)$'),
  copy2:rx('^(?:возьми|скопируй|перенеси) (?:состав|свойства) (?:из |от |у )?(.+?) (?:в|для) '+MYO+PRD+'(.+)$'),
  por1:rx('^((?:одна|один|одно) )?(мо[яйе] )?(.+?)( :| это| весит)? '+N+GR+'$'),
  por2:rx('^(?:добавь|поставь|запиши|измени|поменяй|сделай) порци[юя] (.+?) '+N+GR+' (?:к|у|для) '+MYO+PRD+'(.+)$'),
  por3:rx('^'+VERB+'у '+MYO+'(.+?) порци[юя] (.+?) '+N+GR+'$'),
  pordel:rx('^(?:убери|удали) порцию (.+?) (?:у|из|от) '+MYO+'(.+)$'),
  base1:rx('^пересчита(?:й|ть) (?:состав |значения |показатели )?'+MYO+PRD+'(.+?) на '+N+GR+'(?: основы)?$'),
  base2:rx('^(?:(?:поставь|измени|поменяй) )?масс[ау] основы (?:у )?'+MYO+'(.+?) (?:на )?'+N+GR+'$'),
  add:rx('^добавь (?:к|в|для) (?:мо(?:ему|ей|им|его|их|и|й|ю|е)|сво(?:ему|ей|им|й|и|ю)) '+PRD+'(.+) '+N+' ?(мкг|мг|г|%|ккал)$'),
  pdel1:rx('^(?:убери|удали|сотри) (?:показатель|свойство) (.+?) (?:у|из) '+MYO+PRD+'(.+)$'),
  pdel2:rx('^(?:убери|удали|сотри) у '+MYO+PRD+'(.+)$'),
  find1:/^(?:сколько|есть ли) (.+?) в мо(?:их|ем|ей) (.+)$/,
  find2:rx('^найди (?:показатель|свойство) (.+?) (?:у|в) '+MYO+PRD+'(.+)$'),
  coef:rx('^умножь (?:у '+MYO+PRD+'(.+?) )?(.+?) (?:у '+MYO+PRD+'(.+?) )?на '+N+'$'),
  hist:rx('^(?:покажи |открой )?истори[яю] (?:(?:изменений|правок|версий) (?:продукта |у )?|продукта )'+MYO+'(.+)$'),
  lang1:rx('^'+LV+'(?:язык )?(?:названи[яей]|имена) (?:каталогов |продуктов |в каталогах |баз )*(?:на |по[- ]?)'+LNG+'(?: язык[а-я]*)?$'),
  lang2:rx('^'+LV+'язык (?:названий )?(?:каталогов|баз) (?:на |по[- ]?)?'+LNG+'$'),
  off1:/^(скачай|скачать|загрузи|повтори загрузку|останови загрузку|отмени загрузку) (?:каталог[а-я]* |баз[уы] |сборник[а-я]* )?(.+)$/,
  off2:/^(?:убери|удали) (?:каталог[а-я]* |баз[уы] )?(.+?) с (?:телефона|устройства|айфона)$/,
  link:/^(?:открой |покажи |дай |где )?(сайт|ссылк[а-я]*|условия использования|лицензи[яю]|источник) (.+)$/,
  show:/^(?:что (?:есть|лежит|входит) в|что в|покажи|открой|посмотри) (.+)$/,
  list:/^(?:какие (?:есть |у тебя |у меня )?(?:каталоги|сборники)|покажи (?:все )?(?:каталоги|сборники|магазин(?: каталогов)?)|что (?:есть )?в магазине|открой магазин(?: каталогов)?)$/,
  search:/^(?:найди|поищи|ищи|отыщи) (?:мне )?(?:в (?:каталог|сборник|баз)[а-я]* )?(.+?)(?: в (?:каталог|сборник|баз|магазин)[а-я]*)?( и (?:скажи|покажи|назови) (?:его |ее )?состав)?$/
};
var CATRX=[['MEXT',/япон|mext|мекст/],['BLS',/немец|герман|bls|блс/],['USDA',/америк|сша|usda/],['KFCT',/коре[йя]|kfct/],['CIQUAL',/франц|ciqual/],['COFID',/британ|англи|cofid/],['UZBEK',/узбек/],['KAV',/кавказ/],['HOME',/домашн/],['DESSERT',/десерт/],['PRESERVE',/заготов|варень/],['GAME',/дич/],['SUPP',/(^| )бад|добавк/],['HM',/happy meal|хэппи мил/]];
var BADW=/(обед|завтрак|ужин|перекус|дневник|счетчик|рецепт|запис|сегодня|вчера|рацион)/;
function low(s){ return String(s==null?'':s).toLowerCase().replace(/ё/g,'е') }
function ok(s){ return !!s&&/^[а-яa-z0-9][а-яa-z0-9%.-]*(?: [а-яa-z0-9%.-]+){0,3}$/.test(s)&&!/(^| )(в|во|на|из|у|и|или|за|с|со|к|что|это|как|меня|мне|я)( |$)/.test(s)&&!BADW.test(s) }
function catOf(s){ for(var i=0;i<CATRX.length;i++) if(CATRX[i][1].test(s)) return CATRX[i][0]; return null }
function tf(w){ return /^сорт/.test(w)?'variety':/^регион/.test(w)?'region':/^состоян/.test(w)?'state':/^описан/.test(w)?'description':'notes' }
function mf(w){ return /^источ/.test(w)?'source':/^примеч/.test(w)?'notes':/^лабор/.test(w)?'lab':/^метод/.test(w)?'method':'measuredAt' }
function un(w){ return /^(шт|штук)/.test(w)?'шт':w }

/* ═══════ match: только строка ═══════ */
function match(text){
  if(typeof text!=='string') return null;
  var O=text.replace(/[«»"“”„]/g,' ').replace(/(\d),(\d)/g,'$1.$2').replace(/\s+[—–-]\s+|\s*:\s+/g,' : ').replace(/\s+/g,' ').trim().replace(/[?!.…\s]+$/,'');
  var L=low(O), t=L.replace(/ : /g,' ').replace(/[,;]/g,' ').replace(/\s+/g,' ').trim(), m, x, c;
  if(!t||t.length>300) return null;
  function tail(s){ return O.slice(O.length-s.length).trim() }   // значение с исходными заглавными буквами: оно в конце фразы
  if((m=t.match(R.del))&&ok(m[1])) return {kind:'m4_own_del',name:m[1]};
  if((m=t.match(R.forget))&&m[1].length<=40) return {kind:'m4_word_forget',word:m[1],to:m[2]};
  /* своё свойство: название, категория, сопоставление */
  if((m=L.match(R.ren))&&ok(m[2])) return {kind:'m4_prop_cfg',what:'name',prop:m[1],name:m[2],value:tail(m[3])};
  if((m=L.match(R.cat))&&ok(m[2])) return {kind:'m4_prop_cfg',what:'cat',prop:m[1],name:m[2],value:m[3]};
  if((m=t.match(R.map))&&ok(m[2])) return {kind:'m4_prop_cfg',what:'map',prop:m[1],name:m[2],value:m[3]};
  if((m=t.match(R.unmap))&&ok(m[2])) return {kind:'m4_prop_cfg',what:'unmap',prop:m[1],name:m[2]};
  /* описание продукта */
  if((m=L.match(R.txt1))&&ok(m[1])) return {kind:'m4_own_text',field:tf(m[2]),name:m[1],value:tail(m[3])};
  if((m=L.match(R.txt2))&&ok(m[2])) return {kind:'m4_own_text',field:tf(m[1]),name:m[2],value:tail(m[3])};
  if((m=L.match(R.txt3))&&ok(m[1])) return {kind:'m4_own_text',field:'n',name:m[1],value:tail(m[2])};
  /* источник, примечание, лабораторные данные показателя */
  if((m=L.match(R.meta1))&&ok(m[3])) return {kind:'m4_prop_meta',field:mf(m[1]),what:m[2],name:m[3],value:tail(m[4])};
  if((m=L.match(R.meta2))&&ok(m[1])) return {kind:'m4_prop_meta',field:mf(m[2]),what:m[3],name:m[1],value:tail(m[4])};
  /* напиток или еда */
  if((m=L.match(R.drink))&&(m[2]||m[3])&&ok(m[1])) return {kind:'m4_own_drink',name:m[1],drink:/^напит/.test(m[4])};
  /* копия состава */
  if((m=t.match(R.copy1))&&ok(m[1])) return {kind:'m4_own_copy',name:m[1],src:m[2]};
  if((m=t.match(R.copy2))&&ok(m[2])) return {kind:'m4_own_copy',name:m[2],src:m[1]};
  /* порции */
  if((m=L.match(R.por1))&&(m[1]&&(m[2]||m[4])||m[2]&&m[4])&&ok(m[3])) return {kind:'m4_por_set',name:m[3],unit:'шт',g:+m[5],soft:true};
  if((m=t.match(R.por2))&&ok(m[3])) return {kind:'m4_por_set',name:m[3],unit:un(m[1]),g:+m[2]};
  if((m=t.match(R.por3))&&ok(m[1])) return {kind:'m4_por_set',name:m[1],unit:un(m[2]),g:+m[3]};
  if((m=t.match(R.pordel))&&ok(m[2])) return {kind:'m4_por_del',name:m[2],unit:un(m[1])};
  /* масса основы */
  if((m=t.match(R.base1)||t.match(R.base2))&&ok(m[1])) return {kind:'m4_own_basis',name:m[1],g:+m[2]};
  /* свойства: добавить, убрать, найти */
  if((m=t.match(R.add))&&m[1].indexOf(' ')>0&&!BADW.test(m[1])) return {kind:'m4_prop_add',rest:m[1],v:+m[2],unit:m[3]};
  if((m=t.match(R.pdel1))&&ok(m[2])) return {kind:'m4_prop_del',name:m[2],what:m[1],strict:true};
  if((m=t.match(R.pdel2))&&m[1].indexOf(' ')>0&&!BADW.test(m[1])&&!/^(меня|нас|тебя) /.test(m[1])) return {kind:'m4_prop_del',rest:m[1]};
  if((m=t.match(R.find1))&&ok(m[1])&&ok(m[2])) return {kind:'m4_own_find',what:m[1],name:m[2]};
  if((m=t.match(R.find2))&&ok(m[2])) return {kind:'m4_own_find',what:m[1],name:m[2],strict:true};
  /* инструменты Pro */
  if((m=t.match(R.coef))){ var nm=m[1]||m[3]||'', wh=m[2];
    if(!nm&&(x=wh.match(/^(все(?: числовые)?(?: показатели| значения)?) (?:у )?(.+)$/))){ wh=x[1]; nm=x[2] }
    if(nm&&ok(nm)) return {kind:'m4_own_coef',name:nm,what:wh,k:+m[4]} }
  if((m=t.match(R.hist))&&ok(m[1])) return {kind:'m4_own_history',name:m[1]};
  /* каталоги */
  if((m=t.match(R.lang1)||t.match(R.lang2))) return {kind:'m4_cat_lang',lang:m[1]==='русск'?'ru':m[1]==='японск'?'ja':'en'};
  if((m=t.match(R.off1))&&(c=catOf(m[2]))) return {kind:'m4_cat_offline',cat:c,op:/^(останови|отмени)/.test(m[1])?'stop':'get'};
  if((m=t.match(R.off2))&&(c=catOf(m[1]))) return {kind:'m4_cat_offline',cat:c,op:'drop'};
  if((m=t.match(R.link))&&(c=catOf(m[2]))) return {kind:'m4_cat_link',cat:c,terms:/услов|лиценз/.test(m[1])};
  if(R.list.test(t)) return {kind:'m4_cat_list'};
  if((m=t.match(R.show))&&/(каталог|сборник|кухн|набор)/.test(m[1])&&(c=catOf(m[1]))) return {kind:'m4_cat_show',cat:c};
  if((m=t.match(R.search))&&ok(m[1])&&!/^(мо(ю|й|и|е|я|его|их) |рецепт|где )/.test(m[1])) return {kind:'m4_cat_find',q:m[1],facts:!!m[2]};
  return null;
}

/* ═══════ общее для run и tap (только в приложении) ═══════ */
function P(s){ return A.p(s) }
function E(s){ return A.esc(s) }
function hint(s){ return '<p class="mlHint">'+s+'</p>' }
function num(v){ return new Intl.NumberFormat('ru-RU',{maximumFractionDigits:3}).format(v) }
function cl(v){ return v===undefined?v:JSON.parse(JSON.stringify(v)) }
function z2(n){ return ('0'+(+n)).slice(-2) }
function cap1(s){ s=String(s||''); return s.charAt(0).toUpperCase()+s.slice(1) }
function guard(){ try{ return typeof writeGuard==='function'&&writeGuard() }catch(e){ return true } }
function signIn(){ return P('Чтобы менять продукты и настройки, войди в аккаунт.') }
function wordsOf(s){ return low(s).split(/[^а-яa-z0-9%]+/).filter(Boolean) }
function same(a,b){
  if(a===b) return true; if(Math.min(a.length,b.length)<3) return false;
  var n=0, mx=Math.max(a.length,b.length); while(n<a.length&&n<b.length&&a[n]===b[n]) n++;
  return n>=Math.max(3,mx-2)||mx<=4&&n>=mx-1;
}
/* все сказанные слова есть в названии: чем меньше в названии лишнего, тем выше */
function hit(said,target){
  var s=wordsOf(said).filter(function(w){ return w.length>=3||/\d/.test(w) }), t=wordsOf(target);
  return s.length&&s.every(function(q){ return t.some(function(w){ return same(q,w) }) })?s.length*100-Math.min(t.length,90):0;
}
function best(list,said,nameOf){ var b=null, bs=0; list.forEach(function(x){ var h=hit(said,nameOf(x)); if(h>bs){ b=x; bs=h } }); return b }
function ownBy(text){
  var ws=wordsOf(text), b=null, bs=0;
  (DB.foods||[]).forEach(function(f){ if(!f||!f.id||f.supplement||!FOODS[f.id]) return;
    var nw=wordsOf(f.n).filter(function(w){ return w.length>=3 }), h=nw.filter(function(w){ return ws.some(function(q){ return same(q,w) }) }).length;
    if(nw.length&&(h===nw.length||h>=2&&h>=nw.length-1)&&h*100+f.n.length>bs){ b=f; bs=h*100+f.n.length } });
  return b;
}
/* «чаю кофеин» → продукт «Чай» и остаток «кофеин»: в названии продукта — только его слова */
function splitOwn(rest){ var w=rest.split(' '), i, f, nm; for(i=1;i<w.length;i++){ nm=w.slice(0,i).join(' '); f=ownBy(nm); if(f&&hit(nm,f.n)) return {f:f,rest:w.slice(i).join(' ')} } return null }
function stored(id){ return (DB.foods||[]).filter(function(x){ return x&&x.id===id })[0]||null }
function noOwn(name){ var L=(DB.foods||[]).filter(function(f){ return f&&!f.supplement }).slice(0,8).map(function(f){ return f.n });
  return P('Не нашёл «'+E(name)+'» среди своих продуктов.'+(L.length?' Есть: '+E(L.join(', '))+'.':' Своих продуктов пока нет.')+' Продукты базы не правлю.') }
function edChip(f){ return A.chips([['more:m4:ed:'+f.id,'Открыть редактор']]) }
function proOnly(f){ return P('Это инструмент Pro. Включи «Включить Pro без оплаты» в редакторе продукта и скажи ещё раз.')+edChip(f) }
function wait(){ return P('Состав продукта сейчас не прочитать: каталог состава ещё загружается. Скажи ещё раз чуть позже.') }

/* ── свой продукт: черновик и запись — как quickEdit и «Сохранить» редактора (user-products.js) ── */
var KEYS=['n','variety','region','state','description','notes','drink','por','defU','composition','copiedFrom'];
var AL={kcal:'калории калорийность ккал энергия',prot:'белки белок',fat:'жиры жир',carb:'углеводы',fib:'клетчатка',caf:'кофеин'};
function cat(food){ var more=Object.keys(MP.aliases||{}); if(food) more=more.filter(function(k){ return MP.value(food,k,blsVal)!=null }); return MealReport.fields((G.BLS&&BLS.keys||[]).concat(more)) }
function draftOf(food){
  if(food.b&&G.BLS_ST!=='ok') throw Error('Дождись загрузки каталога состава.');
  var d=MP.fromFood(food,cat(food),blsVal,{copy:false,name:'',sourceInfo:food.sourceInfo||null});
  d.por=Object.assign({},d.por,(DB.units||{})[d.id]||{}); delete d.porG; delete d.porOwn; delete d.own; return d;
}
function peek(f){ try{ return draftOf(FOODS[f.id]) }catch(e){ return null } }
function fld(d,said){ return best(d.composition.fields,said,function(x){ return x.name+' '+(AL[x.key]||'') }) }
function byKey(d,key){ return d.composition.fields.filter(function(x){ return x.key===key })[0] }
function valTxt(x){ return x.status==='value'?num(x.value)+' '+x.unit:x.status==='not_detected'?'не обнаружено':'нет данных' }
function write(id,mut){
  if(DB.productsVersion>1) throw Error('Продукты сохранены в более новой версии приложения. Открой последнюю версию.');
  adoptRemote(true);
  var st=stored(id), food=FOODS[id]; if(!st||!food) throw Error('Этого продукта уже нет в «Моих продуктах».');
  var d=draftOf(food), before=cl(d), all; d=mut(d)||d; MP.validate(d);
  var next=MP.upsert(DB,d,{expectedRevision:st.revision||0}); next.db.productToolsPro=!!DB.productToolsPro; if(next.db.units) delete next.db.units[d.id];
  all=Object.assign({},FOODS); all[next.food.id]=next.food; MP.snapshotItems(next.db,all);
  DB=next.db; rebuildLib(); save(); if(saveNow()===false) throw Error('Не удалось сохранить продукт.');
  renderAll(); return before;
}
/* сохранить правку и дать «Отменить»: откат — та же запись с прежними полями, если продукт с тех пор не меняли */
function change(S,f,mut,msg){
  if(guard()) return signIn();
  var id=f.id, before, rev;
  try{ before=write(id,mut) }catch(e){ return P(E(e.message)) }
  rev=(stored(id)||{}).revision;
  return P((typeof msg==='function'?msg():msg)+' Уже записанное в дневнике не меняется.')+A.actUndoChip(S,function(){
    var st=stored(id); if(guard()||!st||st.revision!==rev) return false;
    try{ write(id,function(d){ KEYS.forEach(function(k){ if(before[k]===undefined) delete d[k]; else d[k]=cl(before[k]) }); MP.project(d) }); return true }catch(e){ return false } });
}

var TXT={n:['название',200],variety:['сорт',150],region:['регион',150],state:['состояние',150],description:['описание',3000],notes:['заметки',5000]};
function ownText(S,a){
  var f=ownBy(a.name), T=TXT[a.field], v=String(a.value||'').trim(); if(!f) return noOwn(a.name);
  if(!v||v.length>T[1]) return P('Для поля «'+T[0]+'» нужен текст до '+T[1]+' знаков.');
  if(a.field==='n') v=cap1(v);
  var was=String(stored(f.id)[a.field]||'');
  if(was===v) return P('Так и записано: '+T[0]+' — «'+E(v)+'».');
  return change(S,f,function(d){ d[a.field]=v },'«'+E(f.n)+'»: '+T[0]+' — «'+E(v)+'»'+(was&&a.field!=='n'?' (было «'+E(was)+'»)':'')+'.');
}
function drink(S,a){
  var f=ownBy(a.name); if(!f) return null;   // не свой продукт — разбор идёт дальше
  if(!!f.drink===a.drink) return P('«'+E(f.n)+'» и так '+(a.drink?'напиток':'еда')+'.');
  return change(S,f,function(d){ d.drink=a.drink },'«'+E(f.n)+'» — '+(a.drink?'напиток':'еда')+'. Запись больше 4 ккал приём пищи открывает в любом случае.');
}
function label(f){ return typeof catLabel==='function'?catLabel(f):String(f.src||'') }
function copyAsk(S,a){
  var f=ownBy(a.name), q=a.src.replace(/^(обычн[а-я]*|просто[а-я]*|продукта?) /,''), L; if(!f) return noOwn(a.name);
  L=searchLib(q).filter(function(x){ return x.id!==f.id }).slice(0,4);
  if(!L.length) return P('Не нашёл «'+E(q)+'» в каталогах — копировать не из чего.');
  S.m4.cp={id:f.id,list:L};
  return P('Чей состав взять для «'+E(f.n)+'»? Нынешние показатели заменятся; название, порции и заметки останутся.')+A.chips(L.map(function(x,i){ return ['more:m4:cp:'+i,x.n+' · '+label(x)] }));
}
function copyDo(S,i){
  var c=S.m4.cp, f=c&&stored(c.id), src=c&&c.list[i], info, kav; if(!f||!src) return P('Этот выбор уже закрыт. Скажи ещё раз.');
  if(src.b&&G.BLS_ST!=='ok') return wait();
  info=src.sourceInfo||src.copiedFrom&&src.copiedFrom.sourceInfo;
  if(src.b){ kav=typeof kavOf==='function'&&kavOf(src.b); info=kav?{source:kav.src||G.KAV&&KAV.src,record:cl(kav),code:src.b}:{source:G.BLS&&BLS.src,url:G.BLS&&BLS.url,version:G.BLS&&BLS.v,code:src.b} }
  S.m4.cp=null;
  return change(S,f,function(d){ var n=MP.fromFood(src,cat(src),blsVal,{copy:true,sourceInfo:info}); d.composition=n.composition; d.copiedFrom=n.copiedFrom; MP.project(d) },
    '«'+E(f.n)+'»: состав скопирован из «'+E(src.n)+'». Показатели другого продукта требуют проверки.');
}
function porKey(d,u){ return Object.keys(d.por).filter(function(k){ return MP.norm(k)===MP.norm(u) })[0] }
function porSet(S,a){
  var f=ownBy(a.name), u=String(a.unit||'').trim(), d, key, was; if(!f) return a.soft?null:noOwn(a.name);
  if(!u||u==='г'||u.length>80||/^(__proto__|prototype|constructor)$/.test(u)||!(a.g>0)) return P('Скажи название порции и массу больше нуля: «у сырников порция штука 60 г».');
  d=peek(f); if(!d) return wait(); key=porKey(d,u); was=key&&d.por[key];
  if(was===a.g) return P('Так и записано: «'+E(f.n)+'», '+E(key)+' — '+num(a.g)+' г.');
  return change(S,f,function(d){ d.por[porKey(d,u)||u]=a.g },'«'+E(f.n)+'»: порция «'+E(key||u)+'» — '+num(a.g)+' г'+(was?' (было '+num(was)+' г)':'')+'.');
}
function porDel(S,a){
  var f=ownBy(a.name), d, key; if(!f) return noOwn(a.name);
  d=peek(f); if(!d) return wait(); key=porKey(d,a.unit);
  if(!key) return P('У «'+E(f.n)+'» нет порции «'+E(a.unit)+'».'+(Object.keys(d.por).length?' Есть: '+E(Object.keys(d.por).join(', '))+'.':''));
  return change(S,f,function(d){ var k=porKey(d,a.unit); delete d.por[k]; if(d.defU===k) delete d.defU },'«'+E(f.n)+'»: порция «'+E(key)+'» ('+num(d.por[key])+' г) убрана.');
}
function basis(S,a){
  var f=ownBy(a.name), d, was; if(!f) return noOwn(a.name);
  if(!(a.g>0)) return P('Масса основы — число больше нуля, в граммах.');
  d=peek(f); if(!d) return wait(); was=d.composition.basisGrams;
  if(was===a.g) return P('Основа у «'+E(f.n)+'» и так '+num(a.g)+' г.');
  return change(S,f,function(d){ return MP.rebase(d,a.g) },'«'+E(f.n)+'»: значения пересчитаны на '+num(a.g)+' г основы (было '+num(was)+' г). Состав на 100 г прежний.');
}
function defs(){ return cat().map(function(d){ return {key:d.key,kind:'standard',name:d.title,unit:d.unit,canonicalUnit:d.unit,category:d.group} }).concat(DB.propertyDefs||[]) }
function uk(from,to){ return from===to?1:MP.unitFactor(from,to) }
function propAdd(S,a){
  var own=/(^| )(свойство|показатель)( |$)/.test(a.rest), sp=splitOwn(a.rest.replace(/(^| )(свойство|показатель)(?= |$)/g,' ').replace(/\s+/g,' ').trim()), said, d0, known, info='';
  if(!sp||!sp.rest) return null;   // не свой продукт — это запись еды или другая команда
  said=sp.rest; d0=peek(sp.f); if(!d0) return wait();
  known=fld(d0,said)||best(defs(),said,function(n){ return n.name });
  if(!known&&!own) return a.unit==='г'?null:P('В библиотеке свойств нет «'+E(said)+'». Создать своё: «добавь к моему продукту '+E(low(sp.f.n))+' свойство '+E(said)+' '+num(a.v)+' '+E(a.unit)+'».');
  return change(S,sp.f,function(d){
    var x=fld(d,said), def, k, v=a.v;
    if(x){ k=uk(a.unit,x.unit); if(k==null) throw Error('У «'+x.name+'» единица '+x.unit+' — '+a.unit+' в неё не перевести.');
      info=x.name+' — '+num(a.v)+' '+a.unit+' (было '+valTxt(x)+')';
      x.value=Number((a.v*k).toPrecision(12)); x.status='value'; x.origin='user'; delete x.copiedFrom; delete x.sourceQualifier; delete x.partial }
    else { def=best(defs(),said,function(n){ return n.name });
      if(def){ k=uk(a.unit,def.unit); if(k==null) throw Error('У «'+def.name+'» единица '+def.unit+' — '+a.unit+' в неё не перевести.'); v=Number((a.v*k).toPrecision(12)) }
      else def={key:MP.uid('prop:'),kind:'custom',name:cap1(said),unit:a.unit,category:'phy'};
      d.composition.fields.push(Object.assign(cl(def),{value:v,status:'value',origin:'user',source:'',notes:''}));
      info=(def.kind==='custom'?'своё свойство ':'')+def.name+' — '+num(a.v)+' '+a.unit }
    info+=' на '+num(d.composition.basisGrams)+' г'; MP.project(d);
  },function(){ return '«'+E(sp.f.n)+'»: '+E(info)+'.' });
}
function noField(f,w){ return P('У «'+E(f.n)+'» нет показателя «'+E(w)+'».') }
function propDel(S,a){
  var strict=a.strict||/(^| )(показатель|свойство)( |$)/.test(a.rest||''), f, sp, d, x, key;
  if(a.rest) sp=splitOwn(a.rest.replace(/(^| )(показатель|свойство)(?= |$)/g,' ').replace(/\s+/g,' ').trim());
  else { f=ownBy(a.name); sp=f&&{f:f,rest:a.what} }
  if(!sp||!sp.rest) return strict?noOwn(a.name||a.rest):null;
  d=peek(sp.f); if(!d) return wait(); x=fld(d,sp.rest); if(!x) return strict?noField(sp.f,sp.rest):null;
  key=x.key;
  return change(S,sp.f,function(d){ var i=d.composition.fields.indexOf(byKey(d,key)); if(i<0) throw Error('Показателя уже нет.'); d.composition.fields.splice(i,1); MP.project(d) },
    '«'+E(sp.f.n)+'»: показатель «'+E(x.name)+'» убран (было '+E(valTxt(x))+').');
}
var META={source:['источник',1000],notes:['примечание',2000],lab:['лаборатория',300,1],method:['метод',1000,1],measuredAt:['дата измерения',10,1]};
function meta(S,a){
  var f=ownBy(a.name), M=META[a.field], v=String(a.value||'').trim(), d, x, dm, key, was; if(!f) return noOwn(a.name);
  d=peek(f); if(!d) return wait(); x=fld(d,a.what); if(!x) return noField(f,a.what);
  if(M[2]&&!DB.productToolsPro) return proOnly(f);
  if(a.field==='measuredAt'){ dm=v.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/); if(dm) v=dm[3]+'-'+z2(dm[2])+'-'+z2(dm[1]); if(!/^\d{4}-\d{2}-\d{2}$/.test(v)) return P('Дату скажи так: 12.11.2026.') }
  if(!v||v.length>M[1]) return P('Для поля «'+M[0]+'» нужен текст до '+M[1]+' знаков.');
  key=x.key; was=String(x[a.field]||'');
  if(was===v) return P('Так и записано.');
  return change(S,f,function(d){ byKey(d,key)[a.field]=v },'«'+E(f.n)+'», '+E(x.name)+': '+M[0]+' — «'+E(a.value)+'»'+(was?' (было «'+E(was)+'»)':'')+'.');
}
function cfg(S,a){
  var f=ownBy(a.name), d, x, key, v=String(a.value||'').trim(), g, T, groups; if(!f) return noOwn(a.name);
  d=peek(f); if(!d) return wait(); x=fld(d,a.prop); if(!x) return noField(f,a.prop);
  if(x.kind!=='custom') return P('«'+E(x.name)+'» — стандартный показатель. Название, категория и сопоставление есть только у своих свойств.');
  key=x.key;
  if(a.what==='name'){ v=cap1(v); if(!v||v.length>150) return P('Название свойства — до 150 знаков.');
    return change(S,f,function(d){ byKey(d,key).name=v },'«'+E(f.n)+'»: свойство «'+E(x.name)+'» теперь «'+E(v)+'».') }
  if(a.what==='cat'){ groups=[['main','Калории и БЖУ']].concat(MealReport.groups.map(function(q){ return q[0]==='phy'?['phy','Фитонутриенты']:q })).concat([['custom','Другие свойства']]);
    g=best(groups,v,function(q){ return q[1] }); if(!g) return P('Такой категории нет. Есть: '+E(groups.map(function(q){ return q[1] }).join(', '))+'.');
    return change(S,f,function(d){ byKey(d,key).category=g[0] },'«'+E(f.n)+'»: «'+E(x.name)+'» — категория «'+E(g[1])+'».') }
  if(a.what==='unmap'){ if(!x.mapsTo) return P('У «'+E(x.name)+'» сопоставления и так нет.');
    return change(S,f,function(d){ var y=byKey(d,key); y.mapsTo=''; delete y.canonicalUnit },'«'+E(f.n)+'»: сопоставление у «'+E(x.name)+'» снято.') }
  T=best(cat().filter(function(q){ return MP.unitFactor(x.unit,q.unit)!=null }),v,function(q){ return q.title });
  if(!T) return P('Не нашёл показатель «'+E(v)+'» с единицей, совместимой с '+E(x.unit)+'.');
  return change(S,f,function(d){ var y=byKey(d,key); y.mapsTo=T.key; y.canonicalUnit=T.unit },'«'+E(f.n)+'»: «'+E(x.name)+'» сопоставлено с «'+E(T.title)+'» и считается вместе с ним.');
}
function find(a){
  var f=ownBy(a.name), d, x; if(!f) return a.strict?noOwn(a.name):null;
  d=peek(f); if(!d) return a.strict?wait():null; x=fld(d,a.what); if(!x) return a.strict?noField(f,a.what):null;
  return P('<b>'+E(x.name)+'</b> в «'+E(f.n)+'»: '+(x.status==='value'?'<b>'+num(x.value)+' '+E(x.unit)+'</b> на '+num(d.composition.basisGrams)+' г':E(valTxt(x)))+'.'+(x.source?' Источник: '+E(x.source)+'.':''))+
    edChip(f)+hint('В дневник ничего не записано.');
}
function coef(S,a){
  var f=ownBy(a.name), d, keys=[], bad=[]; if(!f) return noOwn(a.name);
  if(!DB.productToolsPro) return proOnly(f);
  if(!(a.k>0)||a.k>100) return P('Коэффициент — число больше нуля, например 1,2.');
  d=peek(f); if(!d) return wait();
  if(/^все/.test(a.what)) keys=d.composition.fields.filter(function(x){ return x.status==='value' }).map(function(x){ return x.key });
  else a.what.split(/ и /).forEach(function(w){ var x=fld(d,w); if(x) keys.push(x.key); else w.split(' ').forEach(function(q){ x=fld(d,q); if(x) keys.push(x.key); else bad.push(q) }) });
  if(bad.length||!keys.length) return P('Не нашёл у «'+E(f.n)+'» показатели: '+E(bad.join(', ')||a.what)+'.');
  return change(S,f,function(d){ return MP.coefficient(d,keys,a.k) },'«'+E(f.n)+'»: числовые значения ('+keys.length+') умножены на '+num(a.k)+'.');
}
var HN={n:'название',variety:'сорт',region:'регион',state:'состояние',description:'описание',notes:'заметки',drink:'напиток',por:'меры порции',basisGrams:'масса основы'};
function history(a){
  var f=ownBy(a.name), H; if(!f) return noOwn(a.name);
  if(!DB.productToolsPro) return proOnly(f);
  H=(stored(f.id).history||[]).slice(-5).reverse();
  if(!H.length) return P('У «'+E(f.n)+'» изменений пока нет: история появляется после сохранения.');
  return P('История «'+E(f.n)+'», последние версии:')+'<p class="mbSum">'+H.map(function(h){ var t=new Date(h.at);
    return 'Версия '+h.revision+' · '+E(isNaN(t)?'':t.toLocaleString('ru-RU',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'}))+' — '+
      E((h.changes||[]).map(function(c){ return HN[c.path]||(c.after||c.before||{}).name||c.path }).join(', ')) }).join('<br>')+'</p>'+edChip(f)+hint('Подробно «было → стало» — в редакторе: «История изменений».');
}
function wordForget(S,a){
  var W=G.MealBotWords, L=W&&W.list?W.list():[], x, undo; if(!W||typeof W.forget!=='function') return null;
  x=L.filter(function(q){ return low(q.word)===a.word||same(low(q.word),a.word) })[0];
  if(!x) return P('Слова «'+E(a.word)+'» в «Моих словах» нет.'+(L.length?' Есть: '+E(L.slice(0,8).map(function(q){ return q.word }).join(', '))+'.':''));
  if(guard()) return signIn();
  undo=W.forget(x.word);
  return P('Забыто: «'+E(x.word)+'» → '+E(x.to)+'.')+(typeof undo==='function'?A.actUndoChip(S,function(){ undo(); return true }):'');
}

/* ── каталоги и сборники ── */
var CATS={SUPP:['БАДы'],UZBEK:['Узбекская кухня','uzbek','HM'],KAV:['Кавказская кухня','kav','HM'],HOME:['Домашние блюда','home','HM'],DESSERT:['Десерты мира','desserts'],PRESERVE:['Сладкие заготовки','preserves'],GAME:['Дичь','game'],
  HM:['Happy Meal'],BLS:['BLS · Германия'],USDA:['USDA · США'],MEXT:['MEXT · Япония'],KFCT:['KFCT · Южная Корея'],CIQUAL:['Ciqual · Франция'],COFID:['CoFID · Великобритания']};
function n1(v){ return v==null?'—':String(Math.round(v*10)/10).replace('.',',') }
function catFind(S,a){
  if(typeof searchLib!=='function') return null;
  var L=searchLib(a.q).slice(0,5), Rc=(DB.recipes||[]).filter(function(r){ return low(r.t).indexOf(a.q)>=0 }).slice(0,3), C=Object.keys(CATS).filter(function(id){ return low(CATS[id][0]).indexOf(a.q)>=0 }), h='';
  if(!L.length&&!Rc.length&&!C.length) return P('По «'+E(a.q)+'» ничего не нашлось в подключённых каталогах и твоих записях.'+(G.BLS_ST==='loading'?' Основная база ещё загружается — спроси чуть позже.':''))+A.chips([['more:m4:shop','Открыть «Сборники»']]);
  S.m4.found=L;
  if(L.length) h=P('Нашлось по «'+E(a.q)+'», на 100 г:')+'<p class="mbSum">'+L.map(function(f){ return E(f.n)+' — '+(f.k==null?'—':Math.round(f.k))+' ккал, Б '+n1(f.p)+' · Ж '+n1(f.f)+' · У '+n1(f.c)+' · '+E(label(f)) }).join('<br>')+'</p>';
  if(Rc.length) h+=P('Мои рецепты: '+E(Rc.map(function(r){ return r.t }).join(', '))+'.');
  return h+A.chips(L.map(function(f,i){ return ['more:m4:card:'+i,'Состав: '+(f.n.length>28?f.n.slice(0,27)+'…':f.n)] }).concat(C.map(function(id){ return ['more:m4:cat:'+id,CATS[id][0]] })))+
    hint('Кнопка открывает карточку с полным составом. В дневник ничего не записано.');
}
function catShow(a){
  var c=CATS[a.cat], src=c[2]||a.cat, MS=G.MealSources, O=G.HappyCatalogOffline, pv=c[1]&&G.MealCatalogPreview&&MealCatalogPreview[c[1]], foods, h, chips=[['more:m4:cat:'+a.cat,'Открыть каталог']], st;
  if(typeof pv==='function'){ try{ pv=pv(c[1]==='home'?G.HOME:G.KAV) }catch(e){ pv=null } }
  foods=pv&&pv.foods||[];
  h=P('<b>'+E(c[0])+'</b>'+(MS&&MS.catalog.some(function(s){ return s.id===src })?' · '+(MS.enabled(DB,src)?'в поиске':'выключен'):'')+(foods.length?'. Позиций: '+foods.length:'')+'.');
  if(foods.length) h+='<p class="mbSum">'+foods.slice(0,8).map(function(f){ return E(f.name)+(f.kcal==null?'':' — '+Math.round(f.kcal)+' ккал') }).join('<br>')+'</p>'+(foods.length>8?hint('Первые 8, на 100 г. Остальные — в каталоге.'):'');
  else h+=hint(c[1]?'Список блюд ещё загружается — открой каталог.':'Продукты этого каталога — в обычном поиске: «найди киноа».');
  if(O&&O.downloadable(src)){ st=O.state(src); h+=hint(E(O.note(src))); if(st!=='saved'&&st!=='loading') chips.push(['more:m4:dl:'+a.cat,'Скачать']) }
  return h+A.chips(chips);
}
function catList(){ return P('Каталоги «Сборников»:')+A.chips(Object.keys(CATS).map(function(id){ return ['more:m4:cat:'+id,CATS[id][0]] }))+A.chips([['more:m4:shop','Открыть магазин']]) }
function dlBtn(src){ var q='[data-catalog-download="'+src+'"]', b=document.querySelector(q); if(!b&&typeof renderSettings==='function'){ try{ renderSettings() }catch(e){} b=document.querySelector(q) } return b }
/* загрузка — нажатием той же кнопки, что на карточке каталога в настройках (catalog-offline.js) */
function offline(S,a){
  var src=CATS[a.cat][2]||a.cat, O=G.HappyCatalogOffline, nm='«'+E(CATS[src][0])+'»', b, st, stop=A.chips([['more:m4:dlstop:'+a.cat,'Остановить загрузку']]);
  if(a.op==='get'&&a.cat==='MEXT'&&G.MealCatalog&&MealCatalog.status()==='fail'){ MealCatalog.load(); return P('Повторяю загрузку каталога MEXT.') }
  if(!O||!O.downloadable(src)) return P(nm+': кнопки загрузки у этого каталога нет — скачивать нечего.');
  b=dlBtn(src); if(!b) return P('Кнопка загрузки — в Настройках → «Каталоги», на карточке каталога.')+A.chips([['more:m4:set','Открыть каталоги']]);
  st=O.state(src);
  if(a.op==='stop'){ if(st!=='loading') return P(nm+' сейчас не скачивается.'); b.click(); return P('Загрузка '+nm+' остановлена.') }
  if(a.op==='drop'){ if(st!=='saved') return P(nm+' на телефоне не лежит — убирать нечего.'); b.click();
    return P(nm+' убран с телефона. Поиск по нему снова идёт через интернет.')+A.actUndoChip(S,function(){ var x=dlBtn(src); if(!x||O.state(src)==='saved'||O.state(src)==='loading') return false; x.click(); return true }) }
  if(st==='saved') return P(nm+' уже на телефоне. '+E(O.note(src))+'.');
  if(st==='loading') return P(nm+' уже скачивается. '+E(O.note(src))+'.')+stop;
  b.click(); return P('Скачиваю '+nm+' для работы без интернета. Ход загрузки — в Настройках → «Каталоги».')+stop;
}
function lang(S,a){
  var LN={ru:'русском',en:'английском',ja:'японском'}, MS=G.MealSources, was=DB.catalogLang, cur=LN[was]?was:'ru';
  if(a.lang==='ja'&&MS&&!MS.enabled(DB,'MEXT')) return P('Японские названия доступны после включения каталога MEXT: «включи японскую базу».');
  if(cur===a.lang) return P('Названия каталогов и так на '+LN[cur]+'.');
  if(guard()) return signIn();
  function set(v){ if(v===undefined) delete DB.catalogLang; else DB.catalogLang=v; rebuildLib(); save(); renderAll() }
  set(a.lang);
  return P('Названия MEXT, KFCT, CoFID и переведённой части USDA — на '+LN[a.lang]+'. Язык приложения прежний.')+A.actUndoChip(S,function(){ if(guard()) return false; set(was); return true });
}
function link(a){
  function l(u,t){ return '<a href="'+u+'" target="_blank" rel="noopener noreferrer">'+t+' ↗</a>' }
  if(a.cat==='BLS') return P('Источник BLS 4.0 (Max Rubner-Institut): '+l('https://www.blsdb.de/','BLS')+'. Лицензия CC BY 4.0.');
  if(a.cat==='MEXT') return P('MEXT, Япония: '+l('https://www.mext.go.jp/a_menu/syokuhinseibun/mext_00001.html','Исходные таблицы')+' · '+l('https://www.mext.go.jp/b_menu/1351168.htm','Условия использования'));
  return P('Ссылки на источник «'+E(CATS[a.cat][0])+'» — на карточке каталога: Настройки → «Каталоги» → «Показать больше».')+A.chips([['more:m4:set','Открыть каталоги']]);
}

var M={id:'m4',match:match,
  run:function(a,chat,S,raw,api){
    A=api; MP=G.MealProducts; if(typeof DB==='undefined'||typeof FOODS==='undefined'||!MP) return null;
    S.m4=S.m4||{};
    switch(a.kind){
      case 'm4_own_text': return ownText(S,a);
      case 'm4_own_drink': return drink(S,a);
      case 'm4_own_copy': return copyAsk(S,a);
      case 'm4_por_set': return porSet(S,a);
      case 'm4_por_del': return porDel(S,a);
      case 'm4_own_basis': return basis(S,a);
      case 'm4_prop_add': return propAdd(S,a);
      case 'm4_prop_del': return propDel(S,a);
      case 'm4_prop_meta': return meta(S,a);
      case 'm4_prop_cfg': return cfg(S,a);
      case 'm4_own_find': return find(a);
      case 'm4_own_coef': return coef(S,a);
      case 'm4_own_history': return history(a);
      case 'm4_own_del': return G.MealBotMine&&MealBotMine.say?MealBotMine.say(chat,S,'удали мой продукт '+a.name):null;   // вопрос «Убрать?» и проверки — как в bot-mine.js
      case 'm4_word_forget': return wordForget(S,a);
      case 'm4_cat_find': return catFind(S,a);
      case 'm4_cat_show': return catShow(a);
      case 'm4_cat_list': return catList();
      case 'm4_cat_offline': return offline(S,a);
      case 'm4_cat_lang': return lang(S,a);
      case 'm4_cat_link': return link(a);
    }
    return null;
  },
  tap:function(chat,S,a,api){
    A=api; MP=G.MealProducts; if(typeof DB==='undefined'||!MP) return null;
    S.m4=S.m4||{}; var k=a[2], f, b;
    if(k==='ed'){ f=stored(a.slice(3).join(':')); if(f&&G.MealProductEditor) MealProductEditor.edit(f); return null }
    if(k==='card'){ f=(S.m4.found||[])[+a[3]]; if(!f) return P('Этот поиск уже закрыт. Скажи ещё раз.'); if(!FOODS[f.id]) FOODS[f.id]=f; MealControls.product({fid:f.id,g:100}); return null }
    if(k==='cat'){ go('recipes'); if(G.HappyCollections&&CATS[a[3]]) HappyCollections.openCatalog(a[3]); return null }
    if(k==='shop'){ go('recipes'); b=document.querySelector('[data-cc-route="shop"]'); if(b) b.click(); return null }
    if(k==='set'){ go('settings'); b=document.getElementById('mealSources'); if(b) b.scrollIntoView({block:'start'}); return null }
    if((k==='dl'||k==='dlstop')&&CATS[a[3]]) return offline(S,{cat:a[3],op:k==='dl'?'get':'stop'});
    if(k==='cp') return copyDo(S,+a[3]);
    return null;
  }};
/* Стык с основным ботом (Claude, 19.12.2026, сверка с 12 752 фразами сценариев Meal): вес штуки («моя пачка весит 178 г»), удаление своего продукта и «найди ресторан» основной бот понимает сам. */
var match0_m4=M.match;
M.match=function(text){
  var a=match0_m4(text); if(!a) return null;
  var t=String(text||'').toLowerCase().replace(/ё/g,'е');
  if(a.kind==='m4_own_del') return null;
  if(a.kind==='m4_por_set'&&a.soft) return null;
  if(a.kind==='m4_cat_find'&&/ресторан|кафе|рядом|магазин|аптек/.test(t)) return null;
  return a;
};
if(typeof window!=='undefined') (window.MealBotMore=window.MealBotMore||[]).push(M);
if(typeof module!=='undefined') module.exports=M;
})();
