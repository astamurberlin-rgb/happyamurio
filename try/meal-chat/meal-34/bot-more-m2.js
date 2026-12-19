/* Amurio Meal · новые умения бота, пачка M2 (решение Астамура 19.12.2026). Модуль крюка MealBotMore (bot.js, handle0 и tap).
   Счётчики: «убери один стакан воды» (как «−»), «сколько воды я сегодня выпил» (как нажатие на название).
   Добавки: количество и мера, дата и время, удаление приёма — та же запись, что у экрана БАДов (MealSupplementsStore.write).
   Рецепты: записать свой рецепт (лист «Подобрано»), собрать новый одной фразой (лист «Мой рецепт»), правка состава.
   Свои продукты: «нет данных» у калорий и БЖУ (MealProductEditor.quickEdit); единица и «не обнаружено» — только руками.
   Журнал: период, сортировка «от дефицита», показатель и его норма. Фастинг: отмена идущего окна. Отчёт: открыть и подготовить.
   match — чистая функция (строка и регулярные выражения, работает в Node); поиск по данным — в run. — Claude · 19.12.2026 */
(function(){'use strict';
var G=typeof window!=='undefined'?window:{}, A=null;
var NUM={'один':1,'одна':1,'одну':1,'одно':1,'два':2,'две':2,'три':3,'четыре':4,'пять':5,'шесть':6,'семь':7,'восемь':8,'девять':9,'десять':10,'полторы':1.5,'полтора':1.5,'половину':0.5,'пол':0.5};
var NWS='\\d+(?:\\.\\d+)?|'+Object.keys(NUM).join('|');
var UN='(?:капсул[а-я]*|таблет[а-я]*|драже|мерн[а-я]*\\s+ложк[а-я]*|скуп[а-я]*|саше|пастил[а-я]*|капл[а-я]+|капель|стик[а-я]*)';
var SUPW=/(^|\s)(витамин|мультивитамин|омег|магни|цинк|кальци|желез|креатин|протеин|коллаген|мелатонин|рыбий жир|рыбьего жира|пробиотик|селен|куркум|коэнзим|глицин|ашваганд|спирулин|бцаа|bcaa|b12|б12|d3|д3|бада?(\s|$)|добавк)/;
var NUTR=/(калори|ккал|белк|белок|жир|углевод|клетчатк|сахар|сол[иь]|витамин|желез|кальци|магни|кофеин|бжу|омег|цинк|йод|кали[йяю]|еды|запис)/;
var NUTW='(калори[а-я]*|ккал|белк[а-я]*|белок|жир[а-я]*|углевод[а-я]*)', RES='(нет данных|неизвестн[а-я]*|не указан[а-я]*|не обнаружен[а-я]*)', MY='(?:мо(?:их|его|ей|и|й|ю)\\s+)?';
var MON=[/^январ[ьяе]$/,/^феврал[ьяе]$/,/^март[ае]?$/,/^апрел[ьяе]$/,/^ма[йяе]$/,/^июн[ьяе]$/,/^июл[ьяе]$/,/^август[ае]?$/,/^сентябр[ьяе]$/,/^октябр[ьяе]$/,/^ноябр[ьяе]$/,/^декабр[ьяе]$/];
var R_MINUS=new RegExp('^(?:убери|убрать|сними|снять|отмени|удали)\\s+(?:(последн[а-я]+|'+NWS+')\\s+)?(?:стакан[а-я]*|чашк[а-я]*|кружк[а-я]*|порци[а-я]*|бокал[а-я]*)\\s+(.+?)(?:\\s+(?:со\\s+счетчика|из\\s+счетчика|по\\s+счетчику|за\\s+сегодня|сегодня))?$');
var R_Q1=new RegExp('^(?:(исправь|поменяй|измени|поправь)\\s+)?(?:прием\\s+)?(.+?)\\s+(?:(?:был[аио]?|принял[аи]?|выпил[аи]?)\\s+)?(?:на\\s+)?('+NWS+')\\s+('+UN+')(\\s+а\\s+не\\s+.+)?$');
var R_Q2=new RegExp('^(?:нет\\s+)?(.+?)\\s+не\\s+(?:'+NWS+')\\s+(?:'+UN+'\\s+)?а\\s+('+NWS+')\\s+('+UN+')$');
var R_PORT=new RegExp('^(.+?)\\s+(?:('+NWS+')\\s*)?(г|гр|грамм[а-я]*|тарелк[а-я]*|порци[а-я]*|стакан[а-я]*|чашк[а-я]*|миск[а-я]*)$');
var R_OWN1=new RegExp('^(?:(?:поставь|поменяй|измени|исправь|сделай|отметь)\\s+)?'+NUTW+'\\s+у\\s+'+MY+'(.+?)(?:\\s+(?:на|как))?\\s+'+RES+'$');
var R_OWN2=new RegExp('^у\\s+'+MY+'(.+?)\\s+'+NUTW+'(?:\\s+(?:на|как))?\\s+'+RES+'$');
var R_OWN3=new RegExp('^(?:убери|сотри)\\s+'+NUTW+'\\s+у\\s+'+MY+'(.+)$');

function low(s){ return String(s==null?'':s).toLowerCase().replace(/ё/g,'е') }
function num(w){ return NUM[w]!=null?NUM[w]:parseFloat(w) }
function z2(n){ return (n<10?'0':'')+n }
function mon(w){ for(var i=0;i<12;i++) if(MON[i].test(w||'')) return i+1; return 0 }
function okName(s){ return /^[а-яa-z][а-яa-z0-9-]*(?: [а-яa-z0-9-]+){0,2}$/.test(s)&&!/(^| )(в|во|на|из|у|и|или|за)( |$)/.test(s)&&!/(продукт|счетчик|рецепт|фастинг|запис|слов)/.test(s) }
function nk(w){ return /^(калори|ккал)/.test(w)?'kcal':/^бел/.test(w)?'prot':/^жир/.test(w)?'fat':'carb' }
function hour(h,pt){ if(!pt||h<1||h>12) return h; return pt==='утра'?(h===12?0:h):pt==='дня'?(h<8?h+12:h):pt==='вечера'?(h<12?h+12:h):(h===12?0:h>=8?h+12:h) }
function add(o,p){ if(p) Object.keys(p).forEach(function(k){ o[k]=p[k] }); return o }
/* период словами: {per:'week'|'month'|'today'|'yesterday'|'days'|'custom'|'mname', …} или null; bare — годится и «неделя» без «за» */
function per(t,bare){
  var m=t.match(/(?:^|\s)с\s+(\d{1,2})(?:\.(\d{1,2})|\s+([а-я]+))?\s+по\s+(\d{1,2})(?:\.(\d{1,2})|\s+([а-я]+))(?=\s|$)/);
  if(m){ var m2=+m[5]||mon(m[6]), m1=+m[2]||mon(m[3])||m2; if(m1>=1&&m1<=12&&m2>=1&&m2<=12) return {per:'custom',d1:+m[1],m1:m1,d2:+m[4],m2:m2} }
  if((m=t.match(/(?:^|\s)за\s+(\d{1,3})\s+(?:дн[а-я]*|день|суток)(?=\s|$)/))){ var n=+m[1]; return n===7?{per:'week'}:n===30?{per:'month'}:n>=1&&n<=366?{per:'days',n:n}:null }
  if(/(?:^|\s)за\s+(?:две|2)\s+недели(?=\s|$)/.test(t)) return {per:'days',n:14};
  if(/(?:^|\s)(?:за|на)\s+(?:эту\s+|последн[а-я]+\s+|всю\s+)?недел[а-я]*(?=\s|$)/.test(t)||bare&&/(?:^|\s)недел[а-я]*(?=\s|$)/.test(t)) return {per:'week'};
  if(/(?:^|\s)(?:за|на)\s+(?:этот\s+|последн[а-я]+\s+|весь\s+)?месяц[а-я]*(?=\s|$)/.test(t)||bare&&/(?:^|\s)месяц[а-я]*(?=\s|$)/.test(t)) return {per:'month'};
  if((m=t.match(/(?:^|\s)за\s+([а-я]+)(?=\s|$)/))&&mon(m[1])) return {per:'mname',m:mon(m[1])};
  if(/(?:^|\s)(?:за\s+)?вчера(?=\s|$)/.test(t)) return {per:'yesterday'};
  if(/(?:^|\s)(?:за\s+)?сегодня(?=\s|$)/.test(t)||/(?:^|\s)за\s+день(?=\s|$)/.test(t)||bare&&/(?:^|\s)день(?=\s|$)/.test(t)) return {per:'today'};
  return null;
}

/* ═══════ match: только строка ═══════ */
function match(text){
  if(typeof text!=='string') return null;
  var s=low(text).replace(/[«»"“”„]/g,' ').replace(/(\d),(\d)/g,'$1.$2').replace(/\s+/g,' ').trim().replace(/[?!.…\s]+$/,''), m, x, p;
  if(!s) return null;
  var t=s.replace(/(\d):(\d)/g,'$1.$2').replace(/[,;:]/g,' ').replace(/\s[—–-]\s/g,' ').replace(/\s+/g,' ').trim();
  /* свой рецепт одной фразой: «сохрани рецепт Название: состав» */
  m=s.match(/^(?:сохрани|создай|запомни|добавь|запиши|заведи)\s+(?:мой\s+|свой\s+|новый\s+)?рецепт\s*[:—-]?\s*(.+?)\s*(?::|—|\s-\s)\s*(.+)$/);
  if(m&&/[а-яa-z]/.test(m[2])&&m[1].length<=60) return {kind:'m2_recipe_new',name:m[1].trim(),body:m[2].trim()};
  /* идущий фастинг */
  if(/^(?:отмени|отменить|прерви|прервать|останови|остановить|заверши|закончи)\s+(?:(?:сегодняшн\S+|текущ\S+|идущ\S+|этот|это|мой|мое)\s+)?(?:окно\s+)?(?:фастинг\S*|голодани\S*)(?:\s+(?:на\s+)?сегодня|\s+сейчас)?$/.test(t)) return {kind:'m2_fast_cancel'};
  /* правка своего рецепта */
  m=t.match(/^(?:в|во)\s+(?:мо(?:ем|ей|их|й|ю|е|и)|свое[мй]|свой|свою)\s+(?:рецепт[еа]?\s+)?(.+?)\s+(замени|поменяй|убери|удали|добавь|положи)\s+(.+)$/);
  if(m){ if(/^(замени|поменяй)$/.test(m[2])){ x=m[3].match(/^(.+?)\s+на\s+(.+)$/); if(x) return {kind:'m2_recipe_edit',name:m[1],op:'swap',from:x[1],to:x[2]} }
    else return {kind:'m2_recipe_edit',name:m[1],op:/^(убери|удали)$/.test(m[2])?'del':'add',what:m[3]} }
  m=t.match(/^(?:замени|поменяй)\s+в\s+мо(?:ем|ей|их)\s+(?:рецепте\s+)?(\S+)\s+(.+?)\s+на\s+(.+)$/);
  if(m) return {kind:'m2_recipe_edit',name:m[1],op:'swap',from:m[2],to:m[3]};
  /* свой продукт: «нет данных», «не обнаружено», единица */
  function own(name,nut,res){ return /^не обнаруж/.test(res)?{kind:'m2_own_hand',why:'not_detected',name:name}:{kind:'m2_own_nodata',name:name,key:nk(nut)} }
  if((m=t.match(R_OWN1))) return own(m[2],m[1],m[3]);
  if((m=t.match(R_OWN2))) return own(m[1],m[2],m[3]);
  if((m=t.match(R_OWN3))) return {kind:'m2_own_nodata',name:m[2],key:nk(m[1]),soft:true};
  if((m=t.match(/^(?:поменяй|измени|поставь|смени|выбери)\s+единиц[а-я]*\s+(.+)$/))) return {kind:'m2_own_hand',why:'unit',name:m[1]};
  /* отчёт */
  m=t.match(/^(отправь|отправить|поделись|поделиться|перешли|скинь|пришли|подготовь|подготовить|сделай|собери|сформируй|составь|выгрузи)\s+(?:мне\s+|мой\s+)?(?:pdf\s+|пдф\s+)?отчет[а-я]*(?:\s+о\s+питании)?(?:\s+(.+))?$/);
  if(m){ p=m[2]?per(m[2],true):null; if(!m[2]||p) return add({kind:/^(отправ|подел|переш|скин|приш)/.test(m[1])?'m2_report_share':'m2_report_build'},p) }
  /* сортировка журнала */
  if(/^чего\s+(?:мне\s+|у\s+меня\s+)?(?:больше|сильнее)\s+всего\s+не\s+хватает(?:\s+сегодня)?$/.test(t)) return {kind:'m2_jr_sort',sort:'def'};
  m=t.match(/^(?:отсортируй|сортируй|сортировка|сортировку|покажи|поставь|переключи|включи|сделай)\s+(?:(?:журнал|в\s+журнале|показатели|сортировку|сортировка)\s+)*(от\s+дефицита|по\s+дефициту|по\s+группам)$/)||t.match(/^(?:журнал|показатели)\s+(от\s+дефицита|по\s+группам)$/);
  if(m) return {kind:'m2_jr_sort',sort:/групп/.test(m[1])?'grp':'def'};
  /* период журнала */
  m=t.match(/^(?:(?:покажи|открой|поставь|выбери|переключи|включи|сделай)\s+)?(?:в\s+)?(?:период\s+)?журнал[а-я]*\s+(?:период\s+)?(.+)$/)||t.match(/^(?:поставь\s+|выбери\s+)?период\s+(?:журнала\s+|в\s+журнале\s+)?(.+)$/);
  if(m&&!/замер|отчет/.test(m[1])&&(p=per(m[1],true))) return add({kind:'m2_jr_period'},p);
  /* показатель: за период или с нормой */
  if(/^сколько\s/.test(t)&&!/в\s+среднем/.test(t)){
    p=per(t,false); var heavy=p&&p.per!=='today'&&p.per!=='yesterday', nrm=/\sи\s+как(?:ая|ова|ую)\s+(?:у\s+меня\s+|моя\s+)?норм/.test(t);
    if(heavy||nrm){ m=t.match(/^сколько\s+(.+?)\s+(?:у\s+меня|я|мне|набрал[аи]?|набралось|съел[аи]?|получил[аи]?|было|вышло|за|с\s+\d|и\s+как)(?=\s|$)/);
      if(m&&okName(m[1])) return add({kind:'m2_jr_value',what:m[1]},heavy?p:{per:'today'}) }
  }
  m=t.match(/^(?:покажи\s+|открой\s+)?показател[а-я]*\s+(.+?)(?:\s+в\s+журнале)?$/)||t.match(/^(?:из\s+чего\s+(?:состоит|складывается)|что\s+входит\s+в)\s+(омег[а-я]*(?:[\s-]*3)?)$/)||t.match(/^(омег[а-я]*(?:[\s-]*3)?)\s+(?:в\s+том\s+числе|подробн[а-я]*|по\s+частям)$/);
  if(m&&okName(m[1])) return {kind:'m2_jr_value',what:m[1],per:'today',detail:true};
  /* счётчик: убрать порцию */
  if((m=t.match(R_MINUS))){ var n=m[1]&&!/^последн/.test(m[1])?num(m[1]):1; if(n===Math.floor(n)&&n>=1&&n<=10&&okName(m[2])) return {kind:'m2_tap_minus',name:m[2],n:n} }
  /* счётчик: сколько порций за день */
  if(/^сколько\s/.test(t)&&!/норм/.test(t)){
    var c=t.replace(/(^|\s)(у меня|я|мне|уже|сегодня|за сегодня|за день|вчера|за вчера|всего)(?=\s|$)/g,' ').replace(/\s+/g,' ').trim();
    m=c.match(/^сколько (?:раз |порций |стаканов |чашек |кружек |штук )?(.+?) (?:выпил[аи]?|выпито|съел[аи]?|съедено|было|был[аи]?|принял[аи]?|нажато)$/)||c.match(/^сколько (?:раз |порций |стаканов |чашек |кружек )?(?:выпил[аи]?|выпито|съел[аи]?|нажато|на счетчике|по счетчику) (.+)$/);
    if(m&&okName(m[1])&&!NUTR.test(m[1])){ x={kind:'m2_tap_count',name:m[1]}; if(/(^|\s)вчера(\s|$)/.test(t)) x.shift=-1; return x }
  }
  /* добавка: количество и мера */
  if((m=t.match(R_Q1))&&(m[1]||m[5])&&okName(m[2])) return {kind:'m2_sup_qty',name:m[2],q:num(m[3]),unit:m[4]};
  if((m=t.match(R_Q2))&&okName(m[1])) return {kind:'m2_sup_qty',name:m[1],q:num(m[2]),unit:m[3]};
  /* добавка: дата и время */
  m=t.match(/^(?:(исправь|поменяй|измени|поставь|перенеси)\s+(?:время\s+)?(?:приема\s+)?)?(.+?)\s+(?:я\s+)?(?:(выпил[аи]?|принял[аи]?|пил[аи]?|был[аио]?)\s+)?(?:(вчера|позавчера|сегодня)\s+)?(?:на|в)\s+(\d{1,2})(?:[:.](\d{2}))?(?:\s+час[а-я]*)?(?:\s+(утра|дня|вечера|ночи))?$/);
  if(m&&(m[1]||m[3])&&SUPW.test(m[2])&&okName(m[2])){ var hh=hour(+m[5],m[7]), mm=+(m[6]||0);
    if(hh<24&&mm<60) return {kind:'m2_sup_time',name:m[2],time:z2(hh)+':'+z2(mm),shift:m[4]==='вчера'?-1:m[4]==='позавчера'?-2:0} }
  /* добавка: удалить приём */
  m=t.match(/^(?:убери|удали|сотри|отмени)\s+(?:прием\s+|запись\s+)?(?:(добавк[иу]|бада?)\s+)?(.+?)(?:\s+(?:за\s+)?(сегодня|вчера|позавчера))?$/);
  if(m&&(m[1]||SUPW.test(m[2]))&&okName(m[2])&&!new RegExp('(^| )'+UN+'( |$)').test(m[2])) return {kind:'m2_sup_del',name:m[2],shift:m[3]==='вчера'?-1:m[3]==='позавчера'?-2:0};
  /* свой рецепт в дневник */
  m=t.match(/^(?:запиши|запишем|добавь|внеси|съел[аи]?|поел[аи]?)\s+(?:в\s+дневник\s+)?(?:(мо[йюеи]|свой|свою|свое|свои)\s+)?(?:(рецепт|по\s+рецепту)\s+)?(.+)$/);
  if(m&&(m[1]||m[2])){ var rest=m[3], o={kind:'m2_recipe_log'};
    if((x=rest.match(R_PORT))){ rest=x[1]; if(x[2]) o.q=num(x[2]); o.unit=/^г/.test(x[3])?'г':/^тарел/.test(x[3])?'тарелка':/^порци/.test(x[3])?'порция':/^стакан/.test(x[3])?'стакан':/^чашк/.test(x[3])?'чашка':'миска' }
    if(okName(rest)&&!/\d/.test(rest)&&!/^(вес|рост|замер|возраст|порци|завтрак|обед|ужин|перекус|прием)/.test(rest)){ o.name=rest; return o } }
  return null;
}

/* ═══════ общее для run и tap (только в приложении) ═══════ */
function P(s){ return A.p(s) }
function E(s){ return A.esc(s) }
function hint(s){ return '<p class="mlHint">'+s+'</p>' }
function nf(n){ return typeof fmt==='function'?fmt(n):String(n) }
function cap1(s){ s=String(s||''); return s.charAt(0).toUpperCase()+s.slice(1) }
function guard(){ try{ return typeof writeGuard==='function'&&writeGuard() }catch(e){ return true } }
function signIn(){ return P('Чтобы менять записи, войди в аккаунт.') }
function say(msg){ try{ toast(msg) }catch(e){} }
var LET={'д':'d','с':'c','ц':'c','а':'a','е':'e','к':'k','б':'b','д3':'d3','б12':'b12','б6':'b6'};
function wordsOf(s){ return low(s).replace(/(^|[^а-яa-z])яиц(?=[^а-яa-z]|$)/g,'$1яйц').split(/[^а-яa-z0-9]+/).filter(Boolean).map(function(w){ return LET[w]||w }) }
function same(a,b){
  if(a===b) return true;
  if(a.length<3||b.length<3) return /^[a-z]$/.test(a)&&b.indexOf(a)===0&&/^[a-z]\d+$/.test(b)||/^[a-z]$/.test(b)&&a.indexOf(b)===0&&/^[a-z]\d+$/.test(a);
  var n=0; while(n<a.length&&n<b.length&&a[n]===b[n]) n++; return n>=Math.max(3,Math.max(a.length,b.length)-2);
}
/* все сказанные слова есть в названии: чем меньше в названии лишнего, тем выше */
function hit(said,target){
  var s=wordsOf(said).filter(function(w){ return w.length>=3||/^[a-z]\d*$/.test(w)||/^\d+$/.test(w) }), t=wordsOf(target);
  return s.length&&s.every(function(q){ return t.some(function(w){ return same(q,w) }) })?s.length*100-Math.min(t.length,90):0;
}
function best(list,said,nameOf){ var b=null, bs=0; list.forEach(function(x){ var h=hit(said,nameOf(x)); if(h>bs){ b=x; bs=h } }); return b }
function dayIso(shift){ var d=new Date(A.curDay()+'T12:00:00'); d.setDate(d.getDate()+(shift||0)); return isoOf(d) }
function fname(fid){ return FOODS[fid]?FOODS[fid].n:'продукт' }

/* ── счётчики ── */
function taps(){ return (DB.taps||[]).filter(function(c){ return c&&c.k }) }
function tapsBy(name){
  var L=taps().map(function(c){ return {c:c,h:hit(name,c.t+' '+(FOODS[c.fid]?FOODS[c.fid].n:''))} }).filter(function(x){ return x.h }), mx=0;
  L.forEach(function(x){ if(x.h>mx) mx=x.h }); return L.filter(function(x){ return x.h===mx }).map(function(x){ return x.c });
}
function cnt(c,date){ return A.day(date).items.filter(function(x){ return x.tap===c.k }).length }
function port(c){ try{ return typeof portTxt==='function'?portTxt(c):c.q+' '+c.u }catch(e){ return c.q+' '+c.u } }
function tapInfo(c,date){
  var n=cnt(c,date), when=date===todayISO()?'сегодня':'за '+ruDate(date);
  return P('<b>'+E(c.t)+'</b>: '+(n?n+' × '+E(port(c))+' '+E(when):E(when)+' порций не было')+'.');
}
function tapMinus(S,c,n){
  if(guard()) return signIn();
  var date=A.curDay(), items=function(){ return A.day(date).items };
  if(!cnt(c,date)) return P('«'+E(c.t)+'»: за этот день порций нет — убирать нечего.');
  var before=items().slice(), i, left={};
  for(i=0;i<n&&cnt(c,date);i++) tapUndo(c.k);
  items().forEach(function(x){ left[x.id]=1 });
  var gone=before.filter(function(x){ return !left[x.id] });
  if(!gone.length) return P('Порцию «'+E(c.t)+'» сейчас не убрать.');
  return P('Убрал со счётчика «'+E(c.t)+'»: '+gone.length+' × '+E(port(c))+'. За день осталось: '+cnt(c,date)+'.')+A.actUndoChip(S,function(){
    if(guard()||gone.some(function(x){ return items().some(function(y){ return y.id===x.id }) })) return false;
    gone.forEach(function(x){ items().splice(Math.min(before.indexOf(x),items().length),0,x) }); save(); renderDay(); return true });
}

/* ── добавки: записи приёмов меняются тем же хранилищем, что экран БАДов ── */
function supOK(){ return typeof HappySupplements!=='undefined'&&typeof MealSupplementsStore!=='undefined'&&typeof HappySupplementsModel!=='undefined' }
function supFind(name,date){
  var L=[], b=null, bs=0; try{ L=HappySupplements.getEntries({a:date,b:date})||[] }catch(e){}
  L.forEach(function(r){ var h=hit(name,r.name+' '+(r.form||'')); if(h&&h>=bs){ b=r; bs=h } });   // из равных — последний по времени
  return b;
}
function supWrite(mut){ try{ MealSupplementsStore.write(mut).catch(function(e){ say(e.message) }) }catch(e){ say(e.message) } }
function supRow(d,id){ var x=d.entries.filter(function(r){ return r.id===id })[0]; if(!x) throw Error('Запись добавки не найдена'); return x }
function supPort(p){ return typeof MealSupplementCounters!=='undefined'?MealSupplementCounters.portionText(p.quantity,p.measure):nf(p.quantity)+' '+p.measure }
function supQty(S,a){
  if(!supOK()) return null;
  var r=supFind(a.name,A.curDay()); if(!r) return P('Не нашёл приём «'+E(a.name)+'» за этот день — менять нечего.');
  var M=HappySupplementsModel, u=wordsOf(a.unit)[0], opts=M.measureOptions(r.snapshot), m=opts.filter(function(o){ return same(u,wordsOf(o.name)[0]||'') })[0], por;
  if(!m) return P('У «'+E(r.name)+'» такой меры нет. Есть: '+E(opts.map(function(o){ return o.name }).join(', '))+'.');
  try{ por=M.portion(r.snapshot,a.q,m.id) }catch(e){ return P(E(e.message)) }
  if(por.quantity===r.portion.quantity&&por.measure===r.portion.measure) return P('Так и записано: «'+E(r.name)+'» — '+E(supPort(por))+'.');
  if(guard()) return signIn();
  var id=r.id, was=r.portion;
  supWrite(function(d){ supRow(d,id).portion=por });
  return P('Поправил приём «'+E(r.name)+'»: '+E(supPort(por))+' (было '+E(supPort(was))+').')+A.actUndoChip(S,function(){ if(guard()) return false; supWrite(function(d){ supRow(d,id).portion=was }); return true });
}
function supTime(S,a){
  if(!supOK()) return null;
  var nd=a.shift?dayIso(a.shift):null, r=supFind(a.name,A.curDay())||(nd&&supFind(a.name,nd)); if(!r) return null;   // приёма нет — это новая запись, её пишет бот
  nd=nd||r.date;
  if(r.date===nd&&r.time===a.time) return P('Так и записано: «'+E(r.name)+'» — '+E(a.time)+'.');
  if(guard()) return signIn();
  var id=r.id, was={date:r.date,time:r.time,src:r.timeSource};
  supWrite(function(d){ var x=supRow(d,id); x.date=nd; x.time=a.time; x.timeSource='manual' });
  return P('Приём «'+E(r.name)+'»: '+E(ruDate(nd))+', '+E(a.time)+' (было '+E(ruDate(was.date))+', '+E(was.time||'без времени')+').')+A.actUndoChip(S,function(){
    if(guard()) return false; supWrite(function(d){ var x=supRow(d,id); x.date=was.date; x.time=was.time; x.timeSource=was.src }); return true });
}
function supDel(S,a){
  if(!supOK()) return null;
  var r=supFind(a.name,dayIso(a.shift||0)); if(!r) return null;   // такой добавки в дне нет — пусть ищет удаление еды
  if(guard()) return signIn();
  supWrite(function(d){ d.entries=d.entries.filter(function(x){ return x.id!==r.id }) });
  return P('Убрал приём: «'+E(r.name)+'» — '+E(supPort(r.portion))+(r.time?', '+E(r.time):'')+'.')+A.actUndoChip(S,function(){
    if(guard()) return false; supWrite(function(d){ if(!d.entries.some(function(x){ return x.id===r.id })) d.entries.push(r) }); return true });
}

/* ── рецепты ── */
function recipes(){ return DB.recipes||[] }
function rcById(id){ return recipes().filter(function(r){ return r.id===id })[0]||null }
function comp(r){ return (r.lines||[]).filter(function(l){ return FOODS[l.fid] }).map(function(l){ return fname(l.fid)+' '+nf(Math.round(l.g))+' г' }).join(', ') }
function use(fid){ if(String(fid).indexOf('bls:')===0&&typeof blsUse==='function') blsUse(fid) }
function rcLog(S,a){
  var r=best(recipes(),a.name,function(x){ return x.t }); if(!r) return null;   // своего рецепта с таким названием нет — обычная запись еды
  var ls=recipeLinesAny(r), total=ls.reduce(function(s,l){ return s+(l.g||0) },0), g=null;
  if(!ls.length||!(total>0)) return P('В рецепте «'+E(r.t)+'» нет продуктов из библиотеки — записывать нечего.');
  if(a.unit==='г'&&a.q>0) g=a.q; else if(a.unit&&typeof DEF!=='undefined'&&DEF[a.unit]>0) g=(a.q||1)*DEF[a.unit];
  S.m2.log={id:r.id,k:g?g/total:1};
  return P('<b>'+E(r.t)+'</b> — твой рецепт. '+(g?'Порция '+nf(g)+' г из '+nf(Math.round(total))+' г'+(a.unit!=='г'?' ('+E(a.unit)+' — '+nf(DEF[a.unit])+' г)':''):'Весь состав, '+nf(Math.round(total))+' г'+(a.unit?': вес меры «'+E(a.unit)+'» не знаю':''))+'.')+
    P('Состав: '+E(comp(r))+'.')+A.chips([['more:m2:rlog','Записать в дневник']])+hint('Откроется «Подобрано»: проверь и нажми «Добавить в дневник». Другая порция — скажи граммы: «запиши мой '+E(low(r.t))+' 300 г».');
}
function rcNew(S,a){
  var ls=(G.MealBot&&MealBot.linesOf?MealBot.linesOf(a.body):null)||[];
  if(!ls.length) return P('Не разобрал состав. Скажи так: «сохрани рецепт Название: продукт и вес, продукт и вес».');
  var lines=ls.map(function(l){ return {raw:l.name||'',q:l.q!=null?l.q:100,u:l.u||'г',g:l.g>0?l.g:100,fid:l.fid,alts:[],st:l.fid?'ok':'none',name:l.name||''} }), miss=lines.filter(function(l){ return !l.fid });
  S.m2.rc={name:cap1(a.name),lines:lines};
  return P('Рецепт «'+E(S.m2.rc.name)+'»:')+'<div class="mlRows">'+lines.filter(function(l){ return l.fid }).map(function(l){ return MealBot.rowHTML(l) }).join('')+'</div>'+
    (miss.length?P('Нет в библиотеке: '+E(miss.map(function(l){ return l.name }).join(', '))+' — выберешь в списке.'):'')+
    A.chips([['more:m2:rnew','Собрать рецепт · '+lines.length]])+hint('Откроется «Мой рецепт»: проверь состав и нажми «Сохранить в мои рецепты».');
}
function rcChange(S,r,mut,what){
  if(guard()) return signIn();
  var id=r.id, before=JSON.stringify(r.lines||[]), L=JSON.parse(before); mut(L); r.lines=L; delete r._n; A.touch();
  var after=JSON.stringify(L);
  return P('В рецепте «'+E(r.t)+'»: '+E(what)+'.')+A.actUndoChip(S,function(){ var x=rcById(id); if(guard()||!x||JSON.stringify(x.lines)!==after) return false; x.lines=JSON.parse(before); delete x._n; A.touch(); return true });
}
function rcSwap(S,r,i,fid){ var old=r.lines[i]; if(!old||!FOODS[fid]) return P('Состав рецепта уже другой. Скажи замену ещё раз.');
  return rcChange(S,r,function(L){ use(fid); L[i]={fid:fid,q:old.g,u:'г',g:old.g} },fname(old.fid)+' → '+fname(fid)+', '+nf(old.g)+' г') }
function rcEdit(S,a){
  var r=best(recipes(),a.name,function(x){ return x.t });
  if(!r) return P('Не нашёл «'+E(a.name)+'» в «Моих рецептах».'+(recipes().length?' Есть: '+E(recipes().slice(0,8).map(function(x){ return x.t }).join(', '))+'.':''));
  function idx(t){ var b=-1, bs=0; (r.lines||[]).forEach(function(l,i){ var h=FOODS[l.fid]?hit(t,FOODS[l.fid].n):0; if(h>bs){ b=i; bs=h } }); return b }
  if(a.op==='add'){ var ls=((G.MealBot&&MealBot.linesOf?MealBot.linesOf(low(a.what)):null)||[]).filter(function(l){ return l.fid&&l.g>0 });
    if(!ls.length) return P('Не нашёл «'+E(a.what)+'» в базе. Рецепт не менял.');
    return rcChange(S,r,function(L){ ls.forEach(function(l){ use(l.fid); L.push({fid:l.fid,q:l.q,u:l.u,g:l.g}) }) },'добавил '+ls.map(function(l){ return fname(l.fid)+' '+nf(l.g)+' г' }).join(', ')) }
  var said=a.op==='swap'?a.from:a.what, i=idx(said);
  if(i<0) return P('В «'+E(r.t)+'» не нашёл «'+E(said)+'». В составе: '+E(comp(r))+'.');
  if(a.op==='del'){ if(r.lines.length<2) return P('В «'+E(r.t)+'» один продукт. Весь рецепт убирает кнопка «Убрать» в «Моих рецептах».');
    var gone=fname(r.lines[i].fid); return rcChange(S,r,function(L){ L.splice(i,1) },'убрал '+gone) }
  var f=G.MealBot&&MealBot.foodOf?MealBot.foodOf(low(a.to)):null;
  if(!f) return P('Не нашёл «'+E(a.to)+'» в базе. Рецепт не менял.');
  if(f.fid) return rcSwap(S,r,i,f.fid);
  S.m2.sw={id:r.id,i:i,alts:f.alts};
  return P('На что заменить «'+E(fname(r.lines[i].fid))+'»?')+A.chips(f.alts.map(function(id,j){ return ['more:m2:rsw:'+j,fname(id)] }));
}

/* ── свои продукты ── */
var OWNK={kcal:['k','калории','ккал'],prot:['p','белки','г'],fat:['f','жиры','г'],carb:['c','углеводы','г']};
function ownBy(text){
  var ws=wordsOf(text), b=null, bs=0;
  (DB.foods||[]).forEach(function(f){ if(!f||!f.id||f.supplement||!FOODS[f.id]) return;
    var nw=wordsOf(f.n).filter(function(w){ return w.length>=3 }), h=nw.filter(function(w){ return ws.some(function(q){ return same(q,w) }) }).length;
    if(nw.length&&(h===nw.length||h>=2&&h>=nw.length-1)&&h*100+f.n.length>bs){ b=f; bs=h*100+f.n.length } });
  return b;
}
function ownNoData(S,a){
  var f=ownBy(a.name); if(!f) return a.soft?null:P('Не нашёл «'+E(a.name)+'» среди своих продуктов. Продукты базы не правлю.');
  var o=OWNK[a.key], cur=FOODS[f.id][o[0]], ch={}, back={};
  if(cur==null) return P('У «'+E(f.n)+'» '+o[1]+' и так «нет данных».');
  if(!G.MealProductEditor||!MealProductEditor.quickEdit) return null;
  if(guard()) return signIn();
  ch[a.key]=null; back[a.key]=cur;
  try{ if(!MealProductEditor.quickEdit(f.id,ch)) return signIn() }catch(e){ return P(E(e.message)) }
  return P('«'+E(f.n)+'»: '+o[1]+' — нет данных (было '+nf(cur)+' '+o[2]+' на 100 г). Уже записанное в дневнике не меняется.')+A.actUndoChip(S,function(){
    if(guard()) return false; try{ return !!MealProductEditor.quickEdit(f.id,back) }catch(e){ return false } });
}
function ownHand(a){
  var f=ownBy(a.name);
  return P(a.why==='unit'?'Единицу показателя пока меняет только рука: карандаш у продукта → «Единица» → «Сохранить».':
    'Результат «не обнаружено» пока ставит только рука: карандаш у продукта → «Результат» → «Сохранить». «Нет данных» поставлю сам: «у сырников жиры — нет данных».')+
    (f?A.chips([['more:m2:ownedit:'+f.id,'Открыть «'+f.n+'»']]):'');
}

/* ── журнал ── */
function range(a){
  if(!a.per) return jrRange();
  var t=todayISO(), y=+t.slice(0,4), cm=+t.slice(5,7), ad=function(n){ return jrIsoAdd(t,n) }, iso=function(m,d){ return (m>cm?y-1:y)+'-'+z2(m)+'-'+z2(d) }, r=null, s;
  if(a.per==='week') r={a:ad(-6),b:t}; else if(a.per==='month') r={a:ad(-29),b:t}; else if(a.per==='today') r={a:t,b:t};
  else if(a.per==='yesterday') r={a:ad(-1),b:ad(-1)}; else if(a.per==='days') r={a:ad(1-a.n),b:t};
  else if(a.per==='custom') r={a:iso(a.m1,a.d1),b:iso(a.m2,a.d2)};
  else if(a.per==='mname'){ s=iso(a.m,1); r={a:s,b:isoOf(new Date(+s.slice(0,4),a.m,0))} }
  if(!r||isNaN(new Date(r.a+'T12:00:00'))||isNaN(new Date(r.b+'T12:00:00'))) return null;
  if(r.b>t) r.b=t; return r.a<=r.b?r:null;
}
function setPeriod(r){ var t=todayISO();
  G.JR_PER=r.b===t&&r.a===jrIsoAdd(t,-6)?'week':r.b===t&&r.a===jrIsoAdd(t,-29)?'month':r.a===t&&r.b===t?'today':'custom';
  if(G.JR_PER==='custom') G.JR_RNG={a:r.a,b:r.b};
  try{ renderJournal() }catch(e){} }
var BADPER='Не понял период. Скажи, например: «за месяц» или «с 1 по 10 ноября».';
var MAC=[[/^(калори|ккал|энерги)/,'k','Калории','ккал'],[/^(белк|белок|протеин)/,'p','Белки','г'],[/^жир/,'f','Жиры','г'],[/^углевод/,'c','Углеводы','г'],[/^клетчатк/,'fib','Клетчатка','г']];
var VL={'а':'a','a':'a','б':'b','b':'b','с':'c','ц':'c','c':'c','д':'d','d':'d','е':'e','e':'e','к':'k','k':'k'};
function nutr(what){
  var w=low(what).trim(), N=G.JR_N||{}, id=null, i, m;
  if(w.indexOf(' ')<0) for(i=0;i<MAC.length;i++) if(MAC[i][0].test(w)) return {mac:MAC[i][1],t:MAC[i][2],u:MAC[i][3]};
  if(/^омег/.test(w)) id=N.n3?'n3':'epadha';
  else if((m=w.match(/^(?:витамин[а-я]*\s+)?([a-zа-я])\s*(\d{0,2})$/))&&VL[m[1]]) id=VL[m[1]]==='b'?'b'+m[2]:m[2]?null:'v'+VL[m[1]].toUpperCase();
  if(!id||!N[id]) id=Object.keys(N).filter(function(k){ return !N[k].ch&&hit(w,N[k].t) })[0]||null;
  return id&&N[id]?{id:id,t:N[id].t,u:N[id].u,x:N[id]}:null;
}
function valueHTML(a){
  var n=nutr(a.what); if(!n||typeof jrCompute!=='function') return null;
  if(!n.mac&&typeof BLS_ST!=='undefined'&&BLS_ST!=='ok'){ try{ blsLoad() }catch(e){} return P('Загружаю базу продуктов, без неё не посчитать. Спроси ещё раз через пару секунд.') }
  var r=range(a); if(!r) return P(BADPER);
  var d=jrCompute(r), txt=jrRangeTxt(r), one=r.a===r.b, btn=A.chips([['more:m2:jr:'+r.a+':'+r.b,'Открыть журнал']]);
  if(!d||d.empty) return P('За '+E(txt)+' в дневнике записей нет.')+btn;
  var N=G.JR_N||{}, v=n.mac?d.mac[n.mac]:d.v[n.id], g=n.mac?goalOf(n.mac):0, x=n.x||(G.JR_MAC||[]).filter(function(q){ return q.id===n.mac })[0]||{}, nv=g>0?g:(x.rec!=null?x.rec:null), key=n.mac?(n.mac==='fib'?'fib':null):n.id;
  var h=P('<b>'+E(n.t)+'</b>, '+E(txt)+': '+(v==null?'нет данных':(one?'':'в среднем в день ')+'<b>'+jrNum(v)+'\u00a0'+E(n.u)+'</b>')+(one?'':' (дней с записями: '+d.days+')')+'.');
  h+=P(nv==null?'Нормы для этого показателя в журнале нет.':(g>0?'Своя норма — ':x.lim?'Предел — до ':'Рекомендуемая норма — ')+jrNum(nv)+'\u00a0'+E(n.u)+(g>0||!x.src?'':' ('+E(x.src)+')')+(v==null?'':': '+Math.round(v/nv*100)+' %')+'.');
  if(n.id==='n3'||n.id==='epadha'){ var parts=['ala3','epa','dpa','dha'].filter(function(k){ return N[k]&&d.v[k]!=null }).map(function(k){ return E(N[k].t)+' '+jrNum(d.v[k])+'\u00a0'+E(N[k].u) });
    if(parts.length) h+=P('В том числе: '+parts.join('; ')+'.') }
  if(key&&d.miss&&d.miss[key]>=0.05) h+=hint('У части еды этого показателя в базе нет — на самом деле больше.');
  return h+btn+hint('Считаю так же, как «Журнал». В дневник ничего не записал.');
}
function periodHTML(a){
  if(typeof jrRange!=='function') return null;
  var r=range(a), d=null; if(!r) return P(BADPER);
  setPeriod(r); try{ d=jrCompute(r) }catch(e){}
  return P('Журнал: '+E(jrRangeTxt(r))+'.'+(d&&!d.empty?' Дней с записями: '+d.days+(d.mac.k!=null?', '+Math.round(d.mac.k)+' ккал'+(r.a===r.b?'':' в день в среднем'):'')+'.':' Записей за эти дни нет.'))+A.chips([['more:m2:jr','Открыть журнал']]);
}
function sortHTML(a){
  if(typeof renderJournal!=='function'||typeof jrSorted!=='function') return null;
  G.JR_SORT=a.sort; try{ renderJournal() }catch(e){ return null }
  var open=['more:m2:jr','Открыть журнал'];
  if(a.sort==='grp') return P('Журнал: показатели по группам.')+A.chips([open,['more:m2:sort:def','От дефицита']]);
  var D=G.JR_DATA, txt=E(jrRangeTxt(jrRange())), other=['more:m2:sort:grp','По группам'];
  if(!D||D.empty) return P('Журнал: показатели от дефицита. За '+txt+' записей нет — показывать нечего.')+A.chips([open,other]);
  var top=jrSorted().t.filter(function(id){ return !(D.miss&&D.miss[id]>=0.3) }).slice(0,5).map(function(id){ var x=JR_N[id];
    return E(x.t)+' — '+Math.round(jrPctOf(x,id))+' % ('+jrNum(jrV(x,id))+' из '+jrNum(jrNorm(x))+'\u00a0'+E(x.u)+')' });
  return P('Журнал: показатели от дефицита, '+txt+'.'+(top.length?' Меньше всего от нормы:':''))+(top.length?'<p class="mbSum">'+top.join('<br>')+'</p>':'')+A.chips([open,other])+
    hint('Показатели, у которых у трети еды нет данных, здесь пропустил; в журнале они видны. В дневник ничего не записал.');
}
function reportHTML(a,share){
  if(typeof jrRange!=='function'||!document.getElementById('mealReportShare')) return P('Отчёт собирает экран «Журнал»: «Выгрузить отчёт» → «Подготовить отчёт».');
  var r=range(a), d=null; if(!r) return P(BADPER);
  try{ d=jrCompute(r) }catch(e){}
  var txt=E(jrRangeTxt(r));
  if(!d||d.empty) return P('За '+txt+' в дневнике записей нет — отчёт не из чего собрать.');
  return P('Отчёт о питании: '+txt+'. Кнопка ниже откроет окно отчёта и подготовит страницы'+(share?'; отправить — «Отправить PDF» там же: телефон открывает отправку только по нажатию.':'; листать — «←» и «→», там же PDF и печать.'))+
    A.chips([['more:m2:rep:'+r.a+':'+r.b,'Подготовить отчёт']]);
}
/* ── фастинг: то же, что «Отменить» на плашке ── */
function fastCancel(S){
  if(typeof MealFast==='undefined'||!MealFast.live) return null;
  var st=null, now=Date.now(); try{ st=MealFast.live(DB,now,MealFast.rows) }catch(e){}
  if(!st||st.state!=='run') return P('Сейчас окно фастинга не идёт — отменять нечего.')+(A.fastStatus?A.fastStatus()||'':'');
  if(!A.fastSet) return P('Идущее окно пока отменяет только кнопка «Отменить» на плашке «Фастинг до …».');
  return P('Окно шло до '+E(MealFast.progress(st,now).till)+'. Отменяю, как кнопка «Отменить» на плашке: фастинг выключен, следующее окно начнётся, когда включишь снова.')+(A.fastSet(S,false)||'');
}

var M={id:'m2',match:match,
  run:function(a,chat,S,raw,api){
    A=api; if(typeof DB==='undefined'||typeof FOODS==='undefined') return null;
    S.m2=S.m2||{}; var L, d;
    switch(a.kind){
      case 'm2_tap_minus': L=tapsBy(a.name); if(!L.length) return null;
        return L.length>1?P('Какой счётчик?')+A.chips(L.slice(0,6).map(function(c){ return ['more:m2:tm:'+a.n+':'+c.k,c.t] })):tapMinus(S,L[0],a.n);
      case 'm2_tap_count': L=tapsBy(a.name); if(!L.length) return null; d=dayIso(a.shift||0);
        return L.length>1?P('Какой счётчик?')+A.chips(L.slice(0,6).map(function(c){ return ['more:m2:tc:'+d+':'+c.k,c.t] })):tapInfo(L[0],d);
      case 'm2_sup_qty': return supQty(S,a);
      case 'm2_sup_time': return supTime(S,a);
      case 'm2_sup_del': return supDel(S,a);
      case 'm2_recipe_log': return rcLog(S,a);
      case 'm2_recipe_new': return rcNew(S,a);
      case 'm2_recipe_edit': return rcEdit(S,a);
      case 'm2_own_nodata': return ownNoData(S,a);
      case 'm2_own_hand': return ownHand(a);
      case 'm2_jr_period': return periodHTML(a);
      case 'm2_jr_value': return valueHTML(a);
      case 'm2_jr_sort': return sortHTML(a);
      case 'm2_fast_cancel': return fastCancel(S);
      case 'm2_report_share': return reportHTML(a,true);
      case 'm2_report_build': return reportHTML(a,false);
    }
    return null;
  },
  tap:function(chat,S,a,api){
    A=api; if(typeof DB==='undefined') return null;
    var k=a[2], st=S.m2||{}, c, r, f, b;
    if(k==='tm'||k==='tc'){ c=taps().filter(function(x){ return x.k===a.slice(4).join(':') })[0]; if(!c) return null; return k==='tm'?tapMinus(S,c,+a[3]||1):tapInfo(c,a[3]) }
    if(k==='rlog'){ r=st.log&&rcById(st.log.id); if(!r) return P('Этого рецепта уже нет.');
      var kf=st.log.k; openMatchLines(recipeLinesAny(r).map(function(l){ if(kf!==1){ var g=Math.max(1,Math.round(l.g*kf)); l.q=g; l.u='г'; l.g=g } return l }),{back:'chat',from:'recipe'}); return null }
    if(k==='rnew'){ if(!st.rc) return P('Черновика рецепта уже нет. Скажи состав ещё раз.'); openRecipeEdit({name:st.rc.name,lines:st.rc.lines},{back:'chat'}); return null }
    if(k==='rsw'){ r=st.sw&&rcById(st.sw.id); f=r&&st.sw.alts[+a[3]]; if(!f) return P('Этого рецепта уже нет.'); var i=st.sw.i; st.sw=null; return rcSwap(S,r,i,f) }
    if(k==='ownedit'){ f=(DB.foods||[]).filter(function(x){ return x.id===a.slice(3).join(':') })[0]; if(f&&G.MealProductEditor) MealProductEditor.edit(f); return null }
    if(k==='jr'){ if(a[3]&&a[4]) setPeriod({a:a[3],b:a[4]}); go('journal'); return null }
    if(k==='sort'){ G.JR_SORT=a[3]==='grp'?'grp':'def'; try{ renderJournal() }catch(e){} return P('Журнал: показатели '+(a[3]==='grp'?'по группам':'от дефицита')+'.') }
    if(k==='rep'){ b=document.getElementById('mealReportShare'); if(!b||!a[3]||!a[4]) return P('Окно отчёта не открылось. Оно на экране «Журнал»: «Выгрузить отчёт».');
      setPeriod({a:a[3],b:a[4]}); b.click(); b=document.getElementById('mrBuild'); if(b) b.click(); return null }
    return null;
  }};
/* Стык с основным ботом (Claude, 19.12.2026, сверка с фразами сценариев Meal): «сохрани рецепт …: …», «выгрузи отчёт» и
   «сколько воды я выпил» основной бот уже понимает сам — модуль их не берёт. Счётчик — только со словом «счётчик», «нажатий», «порций». */
var match0=M.match;
M.match=function(text){
  var a=match0(text); if(!a) return null;
  var t=String(text||'').toLowerCase().replace(/ё/g,'е');
  if(a.kind==='m2_recipe_new') return null;
  if(a.kind==='m2_report_build'&&/выгруз/.test(t)&&!a.per) return null;
  if(a.kind==='m2_tap_count'&&!/сч[её]тчик|нажат|порци/.test(t)) return null;
  return a;
};
if(typeof window!=='undefined') (window.MealBotMore=window.MealBotMore||[]).push(M);
if(typeof module!=='undefined') module.exports=M;
})();
