/* Amurio Meal · новые умения бота, пачка M3 (решение Астамура 19.12.2026). Модуль крюка MealBotMore (bot.js, handle0 и tap).
   Диалог: фото, подсказка в строку, стоп записи голоса, очистка переписки. Поиск: последние, избранное, «во всех продуктах».
   Дневник: выбрать день, открыть приём пищи, убрать свою меру. Счётчики: название, порция, удаление, показ в Day и Sport.
   Добавки: состав варианта и записи приёма, своя мера, окно голодания, просмотр состава, избранное, шаблон в «Мои добавки».
   Рецепты: подборка, раскрыть рецепт, избранное, «в мои рецепты», убрать свой. Порядок счётчиков и продукт счётчика — руками.
   match — чистая функция (строка и регулярные выражения, работает в Node); поиск по данным — в run. — Claude · 19.12.2026 */
(function(){'use strict';
var G=typeof window!=='undefined'?window:{}, A=null;
var NW='(\\d+(?:\\.\\d+)?)', MU='(мг|мкг|г|ме|мл|ккал)', MEAL='(завтрак|обед|ужин|перекус|полдник)', APP='(?:happy\\s+)?(day|sport|дэй|дей|спорт)', MY='мо(?:его|ей|их|ем|ему|й|я|е|ю|и)';
var SUPW=/(^|\s)(витамин|мультивитамин|поливитамин|омег|магни|цинк|кальци|желез|креатин|протеин|коллаген|мелатонин|рыбий жир|рыбьего жира|пробиотик|селен|куркум|коэнзим|глицин|ашваганд|спирулин|бцаа|bcaa|b12|б12|d3|д3|йод|биотин|таурин|карнитин|бада?(\s|$)|добавк)/;
var NOTM=/^(калори|ккал|белк|белок|жир|углевод|клетчатк|норм|цел|состав|источник|время)/;
var MON=[/^январ[ьяе]$/,/^феврал[ьяе]$/,/^март[ае]?$/,/^апрел[ьяе]$/,/^ма[йяе]$/,/^июн[ьяе]$/,/^июл[ьяе]$/,/^август[ае]?$/,/^сентябр[ьяе]$/,/^октябр[ьяе]$/,/^ноябр[ьяе]$/,/^декабр[ьяе]$/];
var R_PHOTO=/^(?:(?:запиши|добавь|внеси|распознай|посчитай)\s+(?:еду\s+|то\s+что\s+|это\s+)?(?:по|на|с)\s+(?:фото[а-я]*|снимк[а-я]+|картинк[а-я]+)|распознай\s+(?:еду|фото[а-я]*|снимок|картинку)|что\s+(?:у\s+меня\s+)?на\s+(?:фото|снимке|картинке)|(?:открой|включи)\s+камеру|(?:сделай\s+)?фото\s+еды|(?:хочу\s+)?сфотографир[а-я]+\s+(?:еду|тарелку|блюдо))$/;
/* то же своими словами: «вот фото моей тарелки», «сейчас скину фотку», «сфоткал обед», «а по фото можешь?» (карта ситуаций, 23.12.2026) */
var PH='(?:фото(?:графи(?:я|ю|и))?|фотк[уаие]|снимок|снимк[уае]|картинк[уаие])', PH_OF='(?:\\s+(?:мо(?:ей|его|их)\\s+)?(?:еды|тарелки|блюда|обеда|завтрака|ужина|перекуса|чека|упаковки|этикетки))?',
  PH_CAN='(?:можешь|умеешь|можно|сможешь|получится)', PH_DO='(?:распозна[а-я]+|определ[а-я]+|узна[а-я]+|посчита[а-я]+|счита[а-я]+|запис[а-я]+|поня[а-я]+|понима[а-я]+|чита[а-я]+)';
var R_PHOTO2=[
  new RegExp('^(?:(?:а|и|ну|вот|тут|смотри|посмотри|глянь|держи|лови|это|сейчас|щас|я|могу|можно|давай|тебе)\\s+)*(?:на\\s+)?(?:(?:скину|скинул[аи]?|пришлю|прислал[аи]?|отправлю|отправил[аи]?|прислать|отправить|скинуть|прикрепить|прикрепил[аи]?|загрузить|загрузил[аи]?|сделал[аи]?|сделаю|приложил[аи]?)\\s+)?(?:тебе\\s+)?'+PH+PH_OF+'$'),
  /^(?:(?:а|и|ну|вот|я|уже|сейчас|щас|давай)\s+)*(?:сфотографиру[а-я]+|сфотографировал[аи]?|сфотка[а-я]+)(?:\s+(?:тебе\s+)?(?:сво[а-я]+\s+|мо[а-я]+\s+)?(?:еду|тарелку|блюдо|обед|завтрак|ужин|перекус|чек|упаковку|этикетку))?$/,
  new RegExp('^(?:(?:а|и|ну|ты|'+PH_CAN+'|'+PH_DO+'|еду|калории|блюдо|что\\s+на\\s+тарелке)\\s+)*(?:по|с|на)\\s+'+PH+'(?:\\s+(?:ты|'+PH_CAN+'|'+PH_DO+'|еду|калории|блюдо))*$')
];
function isPhoto(t){ return R_PHOTO.test(t)||R_PHOTO2.some(function(r){ return r.test(t) }) }
var R_TSYNC=new RegExp('^(показывай|покажи|включи|добавь|выведи|скрой|убери|выключи|спрячь|не\\s+показывай)\\s+счетчик\\s+(.+?)\\s+(?:в|из|для|на)\\s+'+APP+'(?:\\s+и\\s+(?:в\\s+|из\\s+)?'+APP+')?$');
var R_ENTRY=new RegExp('^в\\s+(?:этой|этом|той|том|последней|последнем)\\s+(?:капсуле|таблетке|порции|приеме|добавке|саше|ложке|дозе)\\s+(?:(.+?)\\s+)?был[оаи]?\\s+'+NW+'\\s*'+MU+'\\s+(.+)$');
var R_CADD=new RegExp('^(?:добавь|положи|впиши)\\s+(?:в|к)\\s+'+MY+'\\s+(?:добавк[уе]\\s+)?(.+?)\\s+'+NW+'\\s*'+MU+'\\s+(.+)$');
var R_CSET=new RegExp('^в\\s+мо(?:ем|ей|их)\\s+(?:добавке\\s+)?(.+?)\\s+'+NW+'\\s*'+MU+'\\s+(.+)$');
var R_SRC=new RegExp('^(источник|заметка)\\s+(?:у\\s+|к\\s+|для\\s+)?(?:'+MY+'\\s+|добавк[иеу]\\s+)(.+?)(?:\\s*[—–:]\\s*|\\s+-\\s+)(.+)$');
var R_MEAS=new RegExp('^у\\s+(?:'+MY+'\\s+)?(.+?)\\s+(мерн[а-я]+\\s+ложк[а-я]+|[а-я]+)(?:\\s*[—–=:]\\s*|\\s+-\\s+|\\s+это\\s+|\\s+равна?\\s+)'+NW+'\\s*([а-я][а-я. ]*)$');
var R_UDEL=new RegExp('^(?:забудь|убери|удали)\\s+(?:мою\\s+|свою\\s+)?меру\\s+(.+?)(?:\\s+(?:у|для)\\s+(?:'+MY+'\\s+)?(.+))?$');
var R_VIEW=new RegExp('^(?:что\\s+(?:входит\\s+)?в\\s+составе?|покажи\\s+состав|открой\\s+состав|состав|из\\s+чего\\s+состоит)\\s+('+MY+'|добавки|бада)\\s+(.+)$');

function low(s){ return String(s==null?'':s).toLowerCase().replace(/ё/g,'е') }
function z2(n){ return (n<10?'0':'')+n }
function mon(w){ for(var i=0;i<12;i++) if(MON[i].test(w||'')) return i+1; return 0 }
function app(x){ return /^(day|д)/.test(x)?'day':'sport' }
function dayOf(r){ var m;
  if(/^(вчера|вчерашн[а-я]+)$/.test(r)) return {shift:-1};
  if(/^(позавчера|позавчерашн[а-я]+)$/.test(r)) return {shift:-2};
  if(/^(сегодня|сегодняшн[а-я]+)$/.test(r)) return {shift:0};
  if((m=r.match(/^(\d{1,2})\s+([а-я]+)$/))&&mon(m[2])&&+m[1]>=1&&+m[1]<=31) return {d:+m[1],m:mon(m[2])};
  if((m=r.match(/^(\d{1,2})\.(\d{1,2})$/))&&+m[1]>=1&&+m[1]<=31&&+m[2]>=1&&+m[2]<=12) return {d:+m[1],m:+m[2]};
  return null }

/* ═══════ match: только строка ═══════ */
function match(text){
  if(typeof text!=='string') return null;
  var s=low(text).replace(/[«»"“”„]/g,' ').replace(/(\d),(\d)/g,'$1.$2').replace(/\s+/g,' ').trim().replace(/[?!.…\s]+$/,''), m, x, on;
  if(!s) return null;
  var t=s.replace(/[,;:]/g,' ').replace(/\s[—–-]\s/g,' ').replace(/\s+/g,' ').trim();
  /* диалог */
  if(isPhoto(t)) return {kind:'m3_photo'};
  if((m=t.match(/^(?:вставь|подставь|впиши|напиши)\s+в\s+(?:строку|поле)(?:\s+ввода)?\s+(.+)$/))) return {kind:'m3_hint',text:m[1]};
  if(/^(?:покажи|включи|где)\s+подсказки(?:\s+ввода|\s+над\s+полем|\s+в\s+строке)?$/.test(t)) return {kind:'m3_hint'};
  if(/^(?:останови|выключи|прекрати|заверши|стоп|хватит|перестань)\s+(?:запись(?:\s+голоса)?|записывать(?:\s+голос)?|слушать|микрофон|диктовку)$/.test(t)) return {kind:'m3_voice_stop'};
  if(/^(?:очисти|очистить|сотри|удали)\s+(?:всю\s+)?(?:переписку|диалог|чат|историю\s+чата|сообщения)$/.test(t)) return {kind:'m3_chat_clear'};
  /* поиск: последние, избранное, все продукты */
  if(/^(?:покажи|открой|выведи)\s+(?:мо[еи]\s+)?(?:избранное|избранные(?:\s+продукты)?)$/.test(t)) return {kind:'m3_food_list',mode:'fav'};
  if(/^(?:покажи|открой|выведи)\s+(?:мои\s+)?(?:последние|недавние)(?:\s+продукты)?$/.test(t)) return {kind:'m3_food_list',mode:'recent'};
  if((m=t.match(/^(?:поищи|ищи|искать|найди)\s+(?:(.+?)\s+)?(?:во\s+всех\s+(?:каталогах|продуктах|базах)|по\s+всем\s+(?:каталогам|продуктам|базам))$/))){ x={kind:'m3_search_all'}; if(m[1]) x.q=m[1]; return x }
  /* счётчики */
  if((m=t.match(R_TSYNC))) return {kind:'m3_tap_sync',name:m[2],on:/^(показывай|покажи|включи|добавь|выведи)$/.test(m[1]),apps:[m[3],m[4]].filter(Boolean).map(app)};
  if((m=t.match(/^переименуй\s+счетчик\s+(.+?)\s+в\s+(.+)$/))) return {kind:'m3_tap_rename',name:m[1],to:m[2]};
  if((m=t.match(/^(?:поменяй|измени|поставь|сделай|смени)\s+порци[юя]\s+(?:у\s+)?счетчик[ауе]?\s+(.+?)\s+на\s+(.+)$/)||t.match(/^порция\s+счетчика\s+(.+?)\s+(\d.*)$/))) return {kind:'m3_tap_portion',name:m[1],portion:m[2]};
  if((m=t.match(/^(?:поменяй|измени|смени|выбери)\s+продукт\s+(?:у\s+)?счетчик[ауе]?\s+(.+?)(?:\s+на\s+.+)?$/))) return {kind:'m3_tap_open',name:m[1]};
  if(/^(?:поставь|перемести|передвинь|подними|опусти|поменяй)\s+(?:порядок\s+)?(?:счетчиков|счетчики|счетчик)(?:\s|$)/.test(t)&&/(перв|последн|выше|ниже|вверх|вниз|порядок|перед|после|начало|конец|местами)/.test(t)) return {kind:'m3_tap_order'};
  if((m=t.match(/^(?:удали|убери|убрать|удалить|сотри)\s+счетчик\s+(.+?)(?:\s+(?:с\s+главной|из\s+дневника|совсем))?$/))) return {kind:'m3_tap_del',name:m[1]};
  if((m=t.match(/^(?:измени|настрой|отредактируй|поправь|открой)\s+счетчик\s+(.+)$/))) return {kind:'m3_tap_open',name:m[1]};
  /* избранное: добавка или рецепт */
  m=t.match(/^(добавь|сохрани|положи|убери|удали)\s+(?:(добавк[уи]|бад|этот\s+рецепт|рецепт)\s*)?(.*?)\s*(в|из)\s+избранн[а-я]+$/);
  if(m&&(on=m[4]==='в')===/^(добавь|сохрани|положи)$/.test(m[1])){
    if(/рецепт/.test(m[2]||'')) return {kind:'m3_fav',what:'recipe',on:on,name:m[3]};
    if(m[3]&&(m[2]||SUPW.test(m[3]))) return {kind:'m3_fav',what:'sup',on:on,name:m[3]} }
  /* рецепты */
  if((m=t.match(/^(?:сохрани|добавь|возьми|скопируй)\s+(?:этот\s+|это\s+)?рецепт\s*(.*?)\s*(?:себе|в\s+мои\s+рецепты|в\s+свои(?:\s+рецепты)?|ко\s+мне)$/))) return {kind:'m3_rc_mine',name:m[1]};
  if((m=t.match(/^(?:удали|убери|сотри)\s+(?:мой\s+|свой\s+)?рецепт\s+(.+)$/))) return {kind:'m3_rc_del',name:m[1]};
  if((m=t.match(/^(?:раскрой|открой|покажи)\s+рецепт\s+(.+)$/))) return {kind:'m3_rc_open',name:m[1]};
  if((m=t.match(/^(?:покажи|открой|раскрой)\s+(?:подборк[уи]\s+(.+)|(быстрые\s+завтраки|обед\s+в\s+день\s+тренировки|закрыть\s+углеводное\s+окно|перекус\s+за\s+2\s+минуты|легкий\s+ужин|идеи\s+рецептов))$/))) return {kind:'m3_rc_col',name:m[1]||m[2]};
  /* добавки */
  if((m=t.match(R_ENTRY))){ x={kind:'m3_sup_entry',q:+m[2],unit:m[3],sub:m[4]}; if(m[1]) x.name=m[1]; return x }
  if((m=t.match(R_CADD)||t.match(R_CSET))&&SUPW.test(t)&&SUPW.test(m[1])) return {kind:'m3_sup_comp',op:'set',name:m[1],q:+m[2],unit:m[3],sub:m[4]};
  if((m=t.match(/^(?:убери|удали)\s+из\s+(?:состава\s+)?мо(?:его|ей|их)\s+(?:добавки\s+)?(.+\s.+)$/))&&SUPW.test(m[1])&&!/^(обед|завтрак|ужин|перекус|дневник|рецепт|избранн|счетчик|списк)/.test(m[1])) return {kind:'m3_sup_comp',op:'del',rest:m[1]};
  if((m=s.match(R_SRC))&&SUPW.test(s)) return {kind:'m3_sup_comp',op:m[1]==='заметка'?'note':'source',name:m[2],text:m[3]};
  if((m=s.match(R_MEAS))&&SUPW.test(m[1])&&!NOTM.test(m[2])) return {kind:'m3_sup_measure',name:m[1],measure:m[2],q:+m[3],unit:m[4].trim()};
  m=t.match(/^(?:мо[йяеи]\s+)?(.+?)\s+(не\s+)?(?:прерывает|прерывают|сбрасывает|сбрасывают|ломает|нарушает)\s+(?:окно\s+)?(?:фастинг[а-я]*|голодани[а-я]*)(\s+(?:только\s+)?если\s+больше\s+4\s+ккал|\s+по\s+калориям)?$/);
  if(m&&SUPW.test(m[1])&&!/(^|\s)(ли|что|почему|как|когда|чем)(\s|$)/.test(t)) return {kind:'m3_sup_fast',name:m[1],mode:m[3]?'auto':m[2]?'no':'yes'};
  if((m=t.match(R_VIEW))&&(/^(добавки|бада)$/.test(m[1])||SUPW.test(m[2]))) return {kind:'m3_sup_view',name:m[2]};
  m=t.match(/^(?:добавь|сохрани|возьми|перенеси)\s+(?:шаблон\s+)?(.+?)\s+(?:из\s+каталога(?:\s+бадов)?(?:\s+в\s+мои\s+добавки)?|в\s+мои\s+добавки)$/);
  if(m&&SUPW.test(t)&&!/рецепт/.test(m[1])) return {kind:'m3_sup_tpl',name:m[1]};
  /* своя мера продукта (и мера добавки) */
  if((m=t.match(R_UDEL))){ x={kind:'m3_unit_del',unit:m[1]}; if(m[2]) x.food=m[2]; return x }
  if((m=t.match(/^(?:забудь|убери|удали)\s+(?:мо[юйе]|свою|свой)\s+((?:кружк|чашк|тарелк|стакан|миск|ложк|пиал|бокал|банк|бутылк|половник)[а-я]*)(?:\s+(?:у|для)\s+(.+))?$/))){ x={kind:'m3_unit_del',unit:m[1]}; if(m[2]) x.food=m[2]; return x }
  /* приём пищи */
  if((m=t.match(new RegExp('^(?:открой|раскрой|покажи)\\s+(?:прием\\s+(?:пищи\\s+)?|раздел\\s+)?'+MEAL+'$'))||t.match(new RegExp('^что\\s+(?:я\\s+)?(?:ел[аи]?|съел[аи]?|было|записано)\\s+(?:сегодня\\s+)?на\\s+'+MEAL+'(?:\\s+сегодня)?$')))) return {kind:'m3_meal_open',name:m[1]};
  if((m=t.match(/^(?:открой|покажи)\s+(?:прием\s+пищи|раздел)\s+(.+)$/))) return {kind:'m3_meal_open',name:m[1]};
  /* день дневника */
  m=t.match(/^(?:покажи|открой|выбери|поставь|перейди\s+на|переключи\s+на|переключись\s+на|вернись\s+на)\s+(?:дневник\s+(?:за|на)\s+|день\s+)?(.+?)(\s+день)?$/);
  if(m&&(x=dayOf(m[1]))&&(m[2]||x.d||/(день|дневник|перейди|переключи|вернись|выбери)/.test(t))){ x.kind='m3_day'; return x }
  return null;
}

/* ═══════ общее для run и tap (только в приложении) ═══════ */
function P(s){ return A.p(s) }
function E(s){ return A.esc(s) }
function hint(s){ return '<p class="mlHint">'+s+'</p>' }
function sum(list){ return '<p class="mbSum">'+list.join('<br>')+'</p>' }
function nf(n){ return typeof fmt==='function'?fmt(n):String(n) }
function nq(n){ return String(Math.round(n*1000)/1000).replace('.',',') }
function cap1(s){ s=String(s||''); return s.charAt(0).toUpperCase()+s.slice(1) }
function guard(){ try{ return typeof writeGuard==='function'&&writeGuard() }catch(e){ return true } }
function signIn(){ return P('Чтобы менять записи, войди в аккаунт.') }
function say(msg){ try{ toast(msg) }catch(e){} }
function el(id){ return document.getElementById(id) }
function redraw(){ try{ renderAll() }catch(e){} }
function undo(S,fn){ return A.actUndoChip(S,fn) }
function orig(raw,v){ var i=low(raw).lastIndexOf(v); return i<0?v:String(raw).substr(i,v.length) }
var LET={'д':'d','ц':'c','д3':'d3','б12':'b12','б6':'b6'};
function wordsOf(s){ return low(s).split(/[^а-яa-z0-9]+/).filter(Boolean).map(function(w){ return LET[w]||w }) }
function same(a,b){
  if(a===b) return true;
  if(a.length<3||b.length<3) return /^[a-z]$/.test(a)&&b.indexOf(a)===0&&/^[a-z]\d+$/.test(b)||/^[a-z]$/.test(b)&&a.indexOf(b)===0&&/^[a-z]\d+$/.test(a);
  var n=0; while(n<a.length&&n<b.length&&a[n]===b[n]) n++; return n>=Math.max(3,Math.max(a.length,b.length)-2);
}
function hit(said,target){
  var s=wordsOf(said).filter(function(w){ return w.length>=3||/^[a-z]\d*$/.test(w)||/^\d+$/.test(w) }), t=wordsOf(target);
  return s.length&&s.every(function(q){ return t.some(function(w){ return same(q,w) }) })?s.length*100-Math.min(t.length,90):0;
}
function best(list,said,nameOf){ var b=null, bs=0; (list||[]).forEach(function(x){ var h=hit(said,nameOf(x)); if(h>bs){ b=x; bs=h } }); return b }
function fname(fid){ return FOODS[fid]?FOODS[fid].n:'продукт' }

/* ── день, приём пищи, поиск ── */
function dayGo(a){ var t=todayISO(), iso, d;
  if(a.d){ iso=t.slice(0,4)+'-'+z2(a.m)+'-'+z2(a.d); d=new Date(iso+'T12:00:00'); if(isNaN(d)||d.getDate()!==a.d) return P('Такой даты нет.'); if(iso>t) iso=(+t.slice(0,4)-1)+iso.slice(4) }
  else { d=new Date(t+'T12:00:00'); d.setDate(d.getDate()+a.shift); iso=isoOf(d) }
  return dayShow(iso) }
function dayShow(iso){ var t=todayISO(), it, c=[['more:m3:go:day','Открыть дневник']];
  if(!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  curDate=iso; try{ renderDay() }catch(e){}
  it=A.day(iso).items; if(iso!==t) c.push(['more:m3:day:'+t,'Вернуться на сегодня']);
  return P('Дневник: <b>'+E(ruDate(iso))+'</b>. '+(it.length?'Записей: '+it.length+', '+Math.round(sumOf(it).k)+' ккал.':'Записей нет.')+(iso!==t?' Новые записи пойдут в этот день.':''))+A.chips(c) }
function mealOpen(a){ var d=A.curDay(), nm=a.name==='полдник'?'перекус':a.name, s=best(sectionsForDate(d),nm,function(x){ return x.t })||best(DB.sections,nm,function(x){ return x.t }), it;
  if(!s) return null;
  it=A.day(d).items.filter(function(x){ return x.sec===s.k });
  return P('<b>'+E(s.t)+'</b>, '+E(ruDate(d))+': '+(it.length?'записей: '+it.length+', '+Math.round(sumOf(it).k)+' ккал.':'записей нет.'))+
    (it.length?sum(it.slice(0,10).map(function(x){ return E(fname(x.fid)+' — '+amtShort(x)) }).concat(it.length>10?['…']:[])):'')+A.chips([['more:m3:sec:'+s.k,'Открыть «'+s.t+'»']]) }
function foodList(a){ var fav=a.mode==='fav', L=(fav?(DB.favs||[]):recentIds()).map(function(id){ return FOODS[id] }).filter(Boolean);
  return (L.length?P('<b>'+(fav?'Избранное':'Последние продукты')+'</b> · '+L.length+':')+sum(L.slice(0,12).map(function(f){ return E(f.n) }).concat(L.length>12?['…']:[])):
    P(fav?'В избранном продуктов пока нет. Звёздочка у продукта кладёт его туда.':'Последних пока нет: здесь появится то, что уже записано в дневник.'))+A.chips([['more:m3:pick:'+a.mode,'Открыть в поиске']]) }
function searchAll(S,a){ var was=DB.pick||'all', h, L;
  if(was!=='all'){ DB.pick='all'; save() }
  h=P('Поиск — во всех продуктах'+(was!=='all'?' (было: «'+(was==='fav'?'Избранное':'Последние')+'»)':'')+'.');
  S.m3.q=a.q||'';
  if(a.q){ L=searchLib(a.q).slice(0,6); h+=L.length?sum(L.map(function(f){ return E(f.n)+(f.k==null?'':' · '+Math.round(f.k)+' ккал / 100 г') })):P('По «'+E(a.q)+'» ничего не нашёл.') }
  return h+A.chips([['more:m3:find','Открыть поиск']])+(was!=='all'?undo(S,function(){ DB.pick=was; save(); return true }):'') }
function openFind(q){ openSec((typeof SECK!=='undefined'&&SECK)||autoSec()); if(q&&typeof FIND!=='undefined'&&FIND){ FIND.q=q; renderSec() } }

/* ── своя мера продукта ── */
function unitDel(S,a){ var U=DB.units||{}, L=[], F, v, i;
  Object.keys(U).forEach(function(fid){ Object.keys(U[fid]||{}).forEach(function(u){ if(hit(a.unit,u)) L.push({fid:fid,u:u,fm:!!(a.food&&FOODS[fid]&&hit(a.food,FOODS[fid].n))}) }) });
  F=L.filter(function(x){ return x.fm }); if(F.length) L=F;
  if(!L.length&&a.food&&supOK()&&(v=vBy(a.food))){ i=(v.measures||[]).findIndex(function(m){ return hit(a.unit,m.name) });
    if(i<0) return P('У «'+E(v.name)+'» своей меры «'+E(a.unit)+'» нет.');
    return varSave(S,v,function(x){ x.measures.splice(i,1) },'убрал меру «'+E(v.measures[i].name)+'»') }
  if(!L.length) return P('Своей меры «'+E(a.unit)+'» не нашёл. Список — «покажи мои меры».');
  if(L.length>1){ S.m3.ud=L; return P('У какого продукта убрать меру?')+A.chips(L.slice(0,6).map(function(x,j){ return ['more:m3:ud:'+j,fname(x.fid)+' · '+x.u] })) }
  return unitDrop(S,L[0]) }
function unitDrop(S,x){ var U=DB.units||{}, g=U[x.fid]&&U[x.fid][x.u], fid=x.fid, u=x.u;
  if(g==null) return P('Этой меры уже нет.');
  if(guard()) return signIn();
  delete U[fid][u]; if(!Object.keys(U[fid]).length) delete U[fid]; rebuildLib(); save(); redraw();
  return P('Убрал твою меру «'+E(u)+'» ('+nf(g)+' г) у «'+E(fname(fid))+'». Записанное в дневнике остаётся с прежним весом.')+undo(S,function(){
    if(guard()) return false; DB.units=DB.units||{}; DB.units[fid]=DB.units[fid]||{}; DB.units[fid][u]=g; rebuildLib(); save(); redraw(); return true }) }

/* ── счётчики ── */
function taps(){ return (DB.taps||[]).filter(function(c){ return c&&c.k }) }
function tapK(k){ return taps().filter(function(c){ return c.k===k })[0] }
function tapsBy(name){ var L=taps().map(function(c){ return {c:c,h:hit(name,c.t+' '+(FOODS[c.fid]?FOODS[c.fid].n:''))} }).filter(function(x){ return x.h }), mx=0;
  L.forEach(function(x){ if(x.h>mx) mx=x.h }); return L.filter(function(x){ return x.h===mx }).map(function(x){ return x.c }) }
function port(c){ try{ return portTxt(c) }catch(e){ return c.q+' '+c.u } }
function tapEdit(c){ return A.chips([['more:m3:te:'+c.k,'Открыть «'+c.t+'»']]) }
function tapPick(S,a,raw){ var L=tapsBy(a.name);
  if(a.kind==='m3_tap_rename') a.toRaw=orig(raw,a.to);
  if(!L.length) return P('Счётчика «'+E(a.name)+'» нет.'+(taps().length?' Есть: '+E(taps().map(function(c){ return c.t }).join(', '))+'.':''));
  if(L.length>1){ S.m3.ta=a; return P('Какой счётчик?')+A.chips(L.slice(0,6).map(function(c){ return ['more:m3:tc:'+c.k,c.t] })) }
  return tapAct(S,a,L[0]) }
function tapSet(S,c,next,msg){
  if(guard()) return signIn();
  var was={};
  function put(o){ Object.keys(o).forEach(function(k){ if(o[k]===undefined) delete c[k]; else c[k]=o[k] }); save(); redraw() }
  Object.keys(next).forEach(function(k){ was[k]=c[k] }); put(next);
  return P(msg)+undo(S,function(){ if(guard()||DB.taps.indexOf(c)<0) return false; put(was); return true }) }
function tapSync(S,c,a){ var L=G.MealAppLinks, nm={day:'Happy Day',sport:'Happy Sport'}, cur=c.targets||{}, t={day:cur.day===true,sport:cur.sport===true}, r;
  var names=a.apps.map(function(x){ return nm[x] }).join(' и '), off=a.apps.filter(function(x){ return a.on&&L&&L.on&&!L.on(x) });
  if(off.length) return P('Связь с '+off.map(function(x){ return nm[x] }).join(' и ')+' выключена в настройках — сначала включи её там.')+A.chips([['more:m3:go:settings','Открыть настройки']]);
  if(a.apps.every(function(x){ return t[x]===a.on })) return P('Так и стоит: счётчик «'+E(c.t)+'» '+(a.on?'показан':'не показан')+' в '+names+'.');
  if(guard()) return signIn();
  a.apps.forEach(function(x){ t[x]=a.on });
  r=tapSet(S,c,{targets:t.day||t.sport?t:undefined},'Счётчик «'+E(c.t)+'» '+(a.on?'теперь показан в ':'скрыт в ')+names+'. Записанные порции сохранятся.');
  if(a.on) a.apps.forEach(function(x){ try{ var F=G.HappyFood, doc=MealData.store.shared(x,F.TAPS_NAME), mark=F.hide(c.k).id; if(!doc.newer&&doc.get(mark)) doc.remove(mark).catch(MealData.report) }catch(e){} });   // как в окне счётчика: снять отметку «убран со страницы»
  return r }
function tapAct(S,a,c){ var f=FOODS[c.fid], p, g, to;
  switch(a.kind){
    case 'm3_tap_rename': to=cap1(String(a.toRaw||a.to).trim()).slice(0,100);
      if(to===c.t) return P('Счётчик уже так называется.');
      if(nameTaken(DB.taps,to,DB.taps.indexOf(c))) return P('Счётчик с названием «'+E(to)+'» уже есть.');
      return tapSet(S,c,{t:to},'Счётчик «'+E(c.t)+'» теперь «'+E(to)+'». Записанные порции остаются.');
    case 'm3_tap_portion':
      if(!f||f.supplement||c.food) return P('Порцию этого счётчика пока меняет только рука: окно счётчика → количество и мера → «Сохранить».')+tapEdit(c);
      p=parsePortion(a.portion,c.fid); g=(p.u==='г'||f.por&&f.por[p.u]>0)?gramsFor(c.fid,p.q,p.u):0;
      if(!(g>0)) return P('У «'+E(f.n)+'» меры «'+E(p.u)+'» нет. Скажи порцию в граммах или мерой продукта.');
      if(p.q===c.q&&p.u===c.u) return P('Так и стоит: '+E(port(c))+'.');
      return tapSet(S,c,{q:p.q,u:p.u,g:g},'Счётчик «'+E(c.t)+'»: порция '+E(nf(p.q)+' '+p.u)+(p.u==='г'?'':' ('+nf(g)+' г)')+', было '+E(port(c))+'. Записанные порции не меняются.');
    case 'm3_tap_sync': return tapSync(S,c,a);
    case 'm3_tap_del': return P('Убрать счётчик «'+E(c.t)+'»? Записанные порции останутся в дневнике.')+A.chips([['more:m3:tdok:'+c.k,'Убрать'],['more:m3:tdno:'+c.k,'Оставить']]);
    case 'm3_tap_open': return P('Продукт счётчика «'+E(c.t)+'» пока меняет только рука: окно счётчика → «Выбрать другой продукт» → «Сохранить». Название и порцию поменяю сам: «переименуй счётчик … в …», «поменяй порцию счётчика … на …».')+tapEdit(c);
  }
  return null }
function tapDrop(S,c){ var i=DB.taps.indexOf(c); if(i<0) return null;
  if(guard()) return signIn();
  DB.taps.splice(i,1); save(); redraw();
  return P('Убрал счётчик «'+E(c.t)+'». Записанные порции остались в дневнике.')+undo(S,function(){
    if(guard()||DB.taps.some(function(x){ return x.k===c.k })) return false; DB.taps.splice(Math.min(i,DB.taps.length),0,c); save(); redraw(); return true }) }

/* ── добавки: вариант и запись приёма меняются тем же хранилищем, что экран БАДов ── */
function supOK(){ return typeof HappySupplements!=='undefined'&&typeof MealSupplementsStore!=='undefined'&&typeof HappySupplementsModel!=='undefined' }
function vars(){ try{ return HappySupplements.getVariants()||[] }catch(e){ return [] } }
function vBy(name){ return best(vars(),name,function(v){ return v.name+' '+(v.form||'') }) }
function supWrite(mut){ try{ MealSupplementsStore.write(mut).catch(function(e){ say(e.message) }) }catch(e){ say(e.message) } }
function bare(s){ return String(s).replace(/(^|\s)витамин[а-я]*\s+(?=\S)/,'$1') }
function uN(u){ return u==='ме'?'МЕ':u }
function basis(x){ return 'на '+nq(x.basis.quantity)+' '+x.basis.unit }
function compIdx(x,sub){ var b=-1, bs=0; (x.components||[]).forEach(function(c,i){ var h=hit(sub,c.name)||hit(bare(sub),c.name); if(h>bs){ b=i; bs=h } }); return b }
/* количество вещества: есть в составе — правка, нет — вещество из каталога; per — «в одной штуке», иначе на основу */
function setComp(x,a,per){ var S=G.HappySubstances, i=compIdx(x,a.sub), q=a.q*(per?x.basis.quantity:1), k, b=bare(a.sub);
  if(i>=0){ x.components[i].amount=q; x.components[i].unit=uN(a.unit); return x.components[i].name }
  k=S&&(S.exact(a.sub)||S.exact(b)||(S.search(b,8)||[]).filter(function(z){ return hit(b,z.title) })[0]);
  if(!k||!k.key) throw Error('NOSUB');
  x.components.push({id:'c'+Date.now().toString(36),name:k.title,amount:q,unit:uN(a.unit),substanceId:k.key}); return k.title }
function supErr(e,a){ return P(e.message==='NOSUB'?'Вещества «'+E(a.sub)+'» нет в составе и в каталоге веществ. Своё вещество пока создаёт только рука: «Редактировать» → «+ Добавить вещество» → «Создать своё».':E(e.message)) }
function varSave(S,v,mut,what,a){ var M=HappySupplementsModel, x=M.clone(v), was=M.clone(v);
  try{ mut(x); x=M.normalize(x); M.validateNames(x,v,vars()) }catch(e){ return supErr(e,a||{}) }
  if(guard()) return signIn();
  function put(n){ supWrite(function(d){ var i=d.variants.findIndex(function(q){ return q.id===n.id }); if(i<0) throw Error('Добавка не найдена');
    n.revision=(d.variants[i].revision||0)+1; n.updatedAt=new Date().toISOString(); d.variants[i]=n }) }
  put(x);
  return P('«'+E(v.name)+'»: '+(typeof what==='function'?what(x):what)+'. Уже записанные приёмы не меняются.')+undo(S,function(){ if(guard()) return false; put(M.clone(was)); return true }) }
function supComp(S,a,raw){ var v=null, w, i, n, txt, key;
  if(a.op==='del'){ w=a.rest.split(' '); for(i=w.length-1;i>=1&&!v;i--){ v=vBy(w.slice(0,i).join(' ')); if(v) a={op:'del',sub:w.slice(i).join(' ')} } }
  else v=vBy(a.name);
  if(!v) return null;   // такой своей добавки нет — пусть разбирает основной бот
  if(a.op==='del'){ i=compIdx(v,a.sub);
    if(i<0) return P('В составе «'+E(v.name)+'» нет «'+E(a.sub)+'». Есть: '+E(v.components.map(function(c){ return c.name }).join(', '))+'.');
    if(v.components.length<2) return P('В составе «'+E(v.name)+'» одно вещество — последнее не убираю.');
    n=v.components[i].name; return varSave(S,v,function(x){ x.components.splice(i,1) },'убрал из состава: '+E(n)) }
  if(a.op==='source'||a.op==='note'){ key=a.op==='note'?'notes':'source'; txt=orig(raw,a.text).slice(0,a.op==='note'?2000:300);
    return varSave(S,v,function(x){ x[key]=txt },(a.op==='note'?'заметка':'источник')+' — '+E(txt)) }
  return varSave(S,v,function(x){ n=setComp(x,a,false) },function(x){ return E(n)+' — '+nq(a.q)+'\u00a0'+E(uN(a.unit))+' '+E(basis(x)) },a) }
function entryComp(S,a){ var M=HappySupplementsModel, d=A.curDay(), r=null, x, n, m, por, id, was;
  (HappySupplements.getEntries({a:d,b:d})||[]).forEach(function(e){ if(!a.name||hit(a.name,e.name)) r=e });   // последний по времени
  if(!r) return P('Не нашёл приём добавки за '+E(ruDate(d))+' — менять нечего.');
  x=M.clone(r.snapshot);
  try{ n=setComp(x,a,true); x=M.normalize(x); m=M.measureOptions(x).filter(function(o){ return o.name===r.portion.measure })[0]; if(!m) throw Error('Мера записи не найдена в составе'); por=M.portion(x,r.portion.quantity,m.id) }
  catch(e){ return supErr(e,a) }
  if(guard()) return signIn();
  id=r.id; was={s:r.snapshot,p:r.portion};
  function put(s,p){ supWrite(function(dd){ var e=dd.entries.filter(function(q){ return q.id===id })[0]; if(!e) throw Error('Запись добавки не найдена'); e.snapshot=s; e.portion=p }) }
  put(x,por);
  return P('Запись «'+E(r.name)+'»'+(r.time?', '+E(r.time):'')+': '+E(n)+' — '+nq(a.q)+'\u00a0'+E(uN(a.unit))+' в одной штуке. Поменял только эту запись; сама добавка в «Моих добавках» прежняя.')+undo(S,function(){ if(guard()) return false; put(was.s,was.p); return true }) }
function measAdd(S,a){ var v=vBy(a.name), b, amt=null, u; if(!v) return null;
  b=v.basis; u=wordsOf(a.unit)[0]||'';
  if(u===wordsOf(b.unit)[0]||same(u,wordsOf(b.unit)[0]||'')) amt=a.q; else if(u==='г'&&b.gramsPerUnit>0) amt=a.q/b.gramsPerUnit;
  if(amt==null) return P('Основа у «'+E(v.name)+'» — '+E(b.unit)+'. Скажи меру в этих единицах: «у '+E(a.name)+' '+E(a.measure)+' — 2 '+E(b.unit)+'».');
  return varSave(S,v,function(x){ x.measures.push({id:'m'+Date.now().toString(36),name:a.measure,amount:amt}) },'мера «'+E(a.measure)+'» = '+nq(amt)+' '+E(b.unit)) }
function supFast(S,a){ var v=vBy(a.name), cur, T={yes:'всегда сбрасывает окно голодания',no:'не сбрасывает окно голодания',auto:'сбрасывает окно голодания, если в приёме больше 4 ккал'}; if(!v) return null;
  cur=v.opensMeal===true?'yes':v.opensMeal===false?'no':'auto';
  if(cur===a.mode) return P('Так и стоит: «'+E(v.name)+'» '+T[cur]+'.');
  return varSave(S,v,function(x){ if(a.mode==='auto') delete x.opensMeal; else x.opensMeal=a.mode==='yes' },T[a.mode]) }
function supView(a){ var M=HappySupplementsModel, v=vBy(a.name), t=v?null:best(HappySupplements.templates||[],a.name,function(x){ return x.name+' '+(x.form||'') }), x=v, o, src;
  if(!v&&t){ try{ x=M.draft(t) }catch(e){ x=null } }
  if(!x) return null;
  o=x.opensMeal; src=String(x.source||''); if(src.indexOf('Оценочный пример')===0) src='';
  return P('<b>'+E(x.name)+'</b>'+(x.form?' · '+E(x.form):'')+(v?'':' — шаблон каталога, типичный состав')+'. Состав '+E(basis(x))+':')+
    sum(x.components.map(function(c){ return E(c.name)+' — '+(c.amount==null?'нет данных':nq(c.amount)+'\u00a0'+E(c.unit)) }))+
    P((src?'Источник: '+E(src)+'. ':'')+(x.measures&&x.measures.length?'Свои меры: '+E(x.measures.map(function(m){ return m.name+' = '+nq(m.amount)+' '+x.basis.unit }).join(', '))+'. ':'')+
      'Окно голодания сбрасывает: '+(o===true?'да':o===false?'нет':'если больше 4 ккал')+'.')+
    A.chips([v?['more:m3:sv:'+v.id,'Открыть карточку']:['more:m3:cat','Открыть каталог БАДов']]) }
function supTpl(S,a){ var T=HappySupplements.templates||[], t=best(T,a.name,function(x){ return x.name+' '+(x.form||'') }), C=G.HappyCollections, cat=A.chips([['more:m3:cat','Открыть каталог БАДов']]), vid=null, v;
  if(!t) return P('Не нашёл «'+E(a.name)+'» в каталоге БАДов.'+(T.length?'':' Каталог ещё загружается — спроси чуть позже.'))+cat;
  v=vars().filter(function(x){ return x.templateId===t.id })[0];
  if(v) return P('«'+E(v.name)+'» уже есть в «Моих добавках».')+A.chips([['more:m3:sv:'+v.id,'Открыть карточку']]);
  if(!C||C.canUseSupplements()!==true) return P('Шаблоны сохраняются после покупки каталога БАДов. Купить за тебя не могу — открою каталог.')+cat;
  if(!t.example) return P('У шаблона «'+E(t.name)+'» нет примера состава: его заполняет рука по своей этикетке.')+cat;
  if(guard()) return signIn();
  HappySupplements.saveTemplate(t.id).then(function(x){ vid=x.id; say('«'+x.name+'» — в «Моих добавках»') },function(e){ say(e.message) });
  return P('Сохраняю «'+E(t.name)+'» в «Мои добавки» с типичным составом из каталога. Сверь его со своей этикеткой.')+A.chips([['more:m3:mine','Открыть «Мои добавки»']])+
    undo(S,function(){ if(!vid||guard()) return false; HappySupplements.removeOwn(vid).catch(function(e){ say(e.message) }); return true }) }
function supFav(S,a){ var v=vBy(a.name), f, id, cur; if(!v) return null;
  try{ f=G.MealBot&&MealBot.foodOf?MealBot.foodOf(a.name):null }catch(e){}
  if(f&&f.fid&&!/(добавк|бад)/.test(a.name)&&hit(a.name,fname(f.fid))>=hit(a.name,v.name)) return null;   // это продукт — его избранное ведёт основной бот
  id=v.id; cur=(MealSupplementsStore.state().favoriteIds||[]).indexOf(id)>=0;
  if(cur===a.on) return P('«'+E(v.name)+'» '+(cur?'уже в избранном.':'и так не в избранном.'));
  if(guard()) return signIn();
  function put(on){ supWrite(function(d){ var ids=(d.favoriteIds||[]).filter(function(q){ return q!==id }); d.favoriteIds=on?ids.concat(id):ids }) }
  put(a.on);
  return P(a.on?'Добавка «'+E(v.name)+'» — в избранном.':'Убрал добавку «'+E(v.name)+'» из избранного.')+undo(S,function(){ if(guard()) return false; put(!a.on); return true }) }

/* ── рецепты ── */
function rcAll(){ var L=[]; (typeof COLS!=='undefined'?COLS:[]).forEach(function(c){ c.items.forEach(function(r){ L.push({r:r,col:c}) }) }); (DB.recipes||[]).forEach(function(r){ L.push({r:r,col:null}) }); return L }
function rcFind(name){ return best(rcAll(),name,function(x){ return x.r.t }) }
function rcCur(S){ var id=S.m3.rc||(typeof ROPEN!=='undefined'&&ROPEN)||(typeof FOPEN!=='undefined'&&FOPEN)||(typeof MOPEN!=='undefined'&&MOPEN); return id?findRecipe(id):null }
function rcCap(r){ var n=recipeNutAny(r); return (r.min?r.min+' мин · ':'')+(n.k==null?'нет данных':Math.round(n.k)+' ккал') }
function rcShow(S,x){ var r=x.r, n=recipeNutAny(r), c=[['more:m3:ro','Открыть']];
  S.m3.rc=r.id; if(x.col) c.push(['more:m3:rm','Добавить в мои рецепты']); c.push(['more:m3:rf',rIsFav(r.id)?'Убрать из избранного':'В избранное']);
  return P('<b>'+E(r.t)+'</b> — '+(x.col?'подборка «'+E(x.col.t)+'»':'твой рецепт')+', '+E(rcCap(r))+'.')+
    P('Состав: '+E(n.lines.map(function(l){ return (FOODS[l.fid]?FOODS[l.fid].n:l.name)+' '+amtShort(l) }).join(', '))+'.')+(r.st?P(E(r.st)):'')+A.chips(c) }
function rcCol(S,a){ var C=typeof COLS!=='undefined'?COLS:[], c=best(C,a.name,function(x){ return x.t+' '+(x.sub||'') });
  if(!c) return C.length?P('Подборки в «Идеях»:')+A.chips(C.map(function(x){ return ['more:m3:col:'+x.k,x.t] })):null;
  return P('<b>'+E(c.t)+'</b>'+(c.sub?' · '+E(c.sub):'')+':')+sum(c.items.map(function(r){ return E(r.t)+' — '+E(rcCap(r)) }))+
    A.chips(c.items.slice(0,6).map(function(r){ return ['more:m3:rc:'+r.id,r.t] }).concat([['more:m3:col:'+c.k,'Открыть подборку']])) }
function rcFav(S,x,on){ var id=x.r.id;
  if(rIsFav(id)===on) return P('«'+E(x.r.t)+'» '+(on?'уже в избранном.':'и так не в избранном.'));
  if(guard()) return signIn();
  rFavToggle(id);
  return P(on?'Рецепт «'+E(x.r.t)+'» — в избранном.':'Убрал рецепт «'+E(x.r.t)+'» из избранного.')+undo(S,function(){ if(guard()||rIsFav(id)!==on) return false; rFavToggle(id); return true }) }
function rcMine(S,a){ var x=a.name?rcFind(a.name):rcCur(S);
  if(!x) return P(a.name?'Не нашёл рецепт «'+E(a.name)+'» в подборках.':'Какой рецепт? Назови его: «сохрани рецепт … себе».');
  if(!x.col) return P('«'+E(x.r.t)+'» уже в «Моих рецептах».');
  S.m3.rc=x.r.id;
  return P('«'+E(x.r.t)+'» из подборки «'+E(x.col.t)+'» — в свои рецепты.')+A.chips([['more:m3:rm','Добавить в мои рецепты']])+hint('Откроется «Мой рецепт»: проверь состав и нажми «Сохранить в мои рецепты».') }
function rcDel(S,a){ var L=DB.recipes||[], r=best(L,a.name,function(x){ return x.t }), i;
  if(!r) return P(rcFind(a.name)?'Это рецепт подборки — он не убирается. Убираю только свои рецепты.':'Не нашёл «'+E(a.name)+'» в «Моих рецептах».'+(L.length?' Есть: '+E(L.slice(0,8).map(function(x){ return x.t }).join(', '))+'.':''));
  if(guard()) return signIn();
  i=L.indexOf(r); L.splice(i,1); save(); try{ renderMine() }catch(e){}
  return P('Убрал рецепт «'+E(r.t)+'» из «Моих рецептов». Записанное в дневнике остаётся.')+undo(S,function(){
    if(guard()||(DB.recipes||[]).some(function(x){ return x.id===r.id })) return false; DB.recipes=DB.recipes||[]; DB.recipes.splice(Math.min(i,DB.recipes.length),0,r); save(); try{ renderMine() }catch(e){} return true }) }

var M={id:'m3',match:match,
  run:function(a,chat,S,raw,api){
    A=api; if(typeof DB==='undefined'||typeof FOODS==='undefined') return null;
    S.m3=S.m3||{}; var x;
    switch(a.kind){
      case 'm3_photo': return P('По фото еду пока не узнаю. Скажи или напиши, что на тарелке и сколько, и запишу.');
      case 'm3_hint': if(!a.text) return P('Подсказки — плашки над полем ввода: начни печатать слово или число, появятся слово, «г», «шт», «ст. л.». Нажми плашку — она допишется в строку.');
        x=orig(raw,a.text); setTimeout(function(){ try{ TA.value=x+' '; syncInput() }catch(e){} },0);
        return P('Вставил в строку ввода: «'+E(x)+'». Проверь и нажми «Отправить».');
      case 'm3_voice_stop': if(typeof REC!=='undefined'&&REC){ stopRec(); return P('Остановил запись голоса.') }
        return P('Сейчас запись голоса не идёт. Во время «Слушаю…» её останавливает кнопка «стоп» на месте «Отправить».');
      case 'm3_chat_clear': return P('Очистить переписку? Записи в дневнике останутся. Во всплывающем сообщении можно вернуть.')+A.chips([['more:m3:clear','Очистить']]);
      case 'm3_food_list': return foodList(a);
      case 'm3_search_all': return searchAll(S,a);
      case 'm3_day': return dayGo(a);
      case 'm3_meal_open': return mealOpen(a);
      case 'm3_unit_del': return unitDel(S,a);
      case 'm3_tap_order': return P('Порядок счётчиков пока меняет только рука: «Настройки» → «Счётчики» → перетащи строку за значок с чёрточками.')+A.chips([['more:m3:go:settings','Открыть настройки']]);
      case 'm3_tap_rename': case 'm3_tap_portion': case 'm3_tap_sync': case 'm3_tap_del': case 'm3_tap_open': return tapPick(S,a,raw);
      case 'm3_fav': if(a.what==='sup') return supOK()?supFav(S,a):null;
        x=a.name?rcFind(a.name):rcCur(S);
        return x?rcFav(S,x,a.on):P(a.name?'Не нашёл рецепт «'+E(a.name)+'».':'Какой рецепт? Назови его: «добавь рецепт … в избранное».');
      case 'm3_rc_col': return rcCol(S,a);
      case 'm3_rc_open': x=rcFind(a.name); return x?rcShow(S,x):null;
      case 'm3_rc_mine': return rcMine(S,a);
      case 'm3_rc_del': return rcDel(S,a);
    }
    if(!supOK()) return null;
    switch(a.kind){
      case 'm3_sup_entry': return entryComp(S,a);
      case 'm3_sup_comp': return supComp(S,a,raw);
      case 'm3_sup_measure': return measAdd(S,a);
      case 'm3_sup_fast': return supFast(S,a);
      case 'm3_sup_view': return supView(a);
      case 'm3_sup_tpl': return supTpl(S,a);
    }
    return null;
  },
  tap:function(chat,S,a,api){
    A=api; if(typeof DB==='undefined') return null;
    S.m3=S.m3||{}; var k=a[2], id=a.slice(3).join(':'), st=S.m3, c, x;
    switch(k){
      case 'photo': el('mlCam').click(); return null;
      case 'clear': setTimeout(function(){ if(typeof clearChat==='function') clearChat() },0); return null;   // кнопки «Очистить» больше нет (19.12.2026)
      case 'go': go(a[3]==='settings'?'settings':'day'); return null;
      case 'day': return dayShow(a[3]);
      case 'sec': openSec(id); return null;
      case 'pick': DB.pick=a[3]==='fav'?'fav':'recent'; save(); openFind(''); return null;
      case 'find': openFind(st.q); return null;
      case 'ud': x=(st.ud||[])[+a[3]]; st.ud=null; return x?unitDrop(S,x):P('Скажи ещё раз, какую меру убрать.');
      case 'tc': c=tapK(id); x=st.ta; st.ta=null; return c&&x?tapAct(S,x,c):null;
      case 'te': c=tapK(id); if(c&&G.HappyMealCounters) HappyMealCounters.edit(DB.taps.indexOf(c)); return null;
      case 'tdok': c=tapK(id); return c?tapDrop(S,c):P('Этого счётчика уже нет.');
      case 'tdno': c=tapK(id); return c?P('Оставил счётчик «'+E(c.t)+'».'):null;
      case 'sv': if(supOK()) HappySupplements.openVariant(id); return null;
      case 'cat': case 'mine': if(G.HappyCollections) HappyCollections.openSupplements(k==='mine'?'mine':'catalog'); return null;
      case 'col': if(typeof openCol==='function') openCol(id); return null;
      case 'rc': x=findRecipe(id); return x?rcShow(S,x):P('Этого рецепта уже нет.');
    }
    x=st.rc&&findRecipe(st.rc); if(!x) return k==='ro'||k==='rm'||k==='rf'?P('Этого рецепта уже нет.'):null;
    if(k==='ro'){ if(x.col){ openCol(x.col.k); ROPEN=x.r.id; renderCol() } else { go('recipes'); MOPEN=x.r.id; renderMine() } return null }
    if(k==='rm'){ openRecipeEdit({name:x.r.t,lines:recipeNutAny(x.r).lines,src:x.r.id},{back:'chat'}); return null }
    if(k==='rf') return rcFav(S,x,!rIsFav(x.r.id));
    return null;
  }};
/* Стык с основным ботом (Claude, 19.12.2026, сверка с 12 752 фразами сценариев Meal): показ приёма и дня («что было на обед», «покажи завтрак», «покажи дневник») и «покажи избранное» основной бот делает сам. */
var match0_m3=M.match;
M.match=function(text){
  var a=match0_m3(text); if(!a) return null;
  var t=String(text||'').toLowerCase().replace(/ё/g,'е');
  if(a.kind==='m3_day'||a.kind==='m3_meal_open') return /^(?:открой|перейди|переключи|верни)/.test(t)?a:null;
  if(a.kind==='m3_food_list'&&/избранн/.test(t)) return null;
  return a;
};
if(typeof window!=='undefined') (window.MealBotMore=window.MealBotMore||[]).push(M);
if(typeof module!=='undefined') module.exports=M;
})();
