/* Amurio Meal · новые умения бота, пачка M5 (решение Астамура 19.12.2026). Модуль крюка MealBotMore (bot.js, handle0 и tap).
   Журнал: открыть, вкладка «Замеры тела», звёздочка показателя (jrToggleFav), блок своих свойств за период.
   Приёмы пищи: дни фастинга, свой приём — добавить, переименовать, иконка, удалить, переставить; правила перекуса и проверка
   на примере — тем же путём, что «Сохранить» на экране «Настроить приёмы пищи» (MealPeriods.draft → apply).
   Отчёт: галочки состава, PDF, PNG, печать, CSV. Продукт: карточка и экспорт — открываю редактор, дальше рука.
   Настройки: профиль, связь с Happy Day и Sport, тема (HappyAppearance.choose), история обновлений, политика, язык (HappyI18n.set).
   match — чистая функция (строка и регулярные выражения, работает в Node); поиск по данным — в run. — Claude · 19.12.2026 */
(function(){'use strict';
var G=typeof window!=='undefined'?window:{}, A=null, W7=[1,2,3,4,5,6,7];
var LG='(английск\\S*|немецк\\S*|испанск\\S*|русск\\S*|english|german|deutsch|spanish|russian|язык\\S* телефона|как на телефоне)';
var R_L1=new RegExp('^(?:переключи(?:сь)?|поставь|включи|смени|поменяй|верни|сделай|выбери)\\s+(?:язык\\s+)?(?:приложения\\s+)?(?:на\\s+)?'+LG+'(?:\\s+язык)?$');
var R_L2=new RegExp('^язык\\s+(?:приложения\\s+)?(?:на\\s+)?'+LG+'$');
var R_SUG=/^(?:второй завтрак|полдник|ланч|бранч|поздний ужин|(?:[а-я]+(?:ый|ий|ой) )?перекус)$/;
var DW=[[/(^|\s)(пн|понедельник\S*)(?=\s|$)/,1],[/(^|\s)(вт|вторник\S*)(?=\s|$)/,2],[/(^|\s)(ср|сред(?:а|у|ы|е|ам|ой))(?=\s|$)/,3],[/(^|\s)(чт|четверг\S*)(?=\s|$)/,4],
  [/(^|\s)(пт|пятниц\S*)(?=\s|$)/,5],[/(^|\s)(сб|суббот\S*)(?=\s|$)/,6],[/(^|\s)(вс|воскресен\S*)(?=\s|$)/,7]];
var GRP=['vit','min','aa','fat','carb','phy','etc'];
var RK=[[/калори|ккал|энерги/,'energy'],[/бжу|белк|макро/,'macros'],[/витамин/,'vit'],[/минерал/,'min'],[/аминокисл/,'aa'],[/жирн\S* кислот|холестерин/,'fat'],
  [/сахар|крахмал|клетчатк/,'carb'],[/фито/,'phy'],[/друг\S* веществ|проч|алкогол/,'etc'],[/врем/,'time'],[/виджет|кольц/,'widget'],[/итог/,'summary'],
  [/(^|\s)(ед[ауы]|продукт\S*|порци\S*|добавк\S*)(\s|$)/,'foods']];
var R_F1=/^(?:добавь|поставь|закрепи|отметь|вынеси|выведи)\s+(?:показатель\s+)?(.+?)\s+в\s+избранн\S+\s+(?:показател\S*|журнала|в\s+журнале)$/;
var R_F2=/^(?:убери|удали|сними)\s+(?:показатель\s+)?(.+?)\s+из\s+избранн\S+\s+(?:показател\S*|журнала|в\s+журнале)$/;
var R_F3=/^(добавь|убери|удали|сними)\s+показатель\s+(.+?)\s+(?:в\s+избранное|из\s+избранного)$/;

function low(s){ return String(s==null?'':s).toLowerCase().replace(/ё/g,'е') }
function z2(n){ return (n<10?'0':'')+n }
function cap(s){ s=String(s||'').trim(); return s.charAt(0).toUpperCase()+s.slice(1) }
function add(o,p){ if(p) Object.keys(p).forEach(function(k){ o[k]=p[k] }); return o }
function okName(s){ return /^[а-яa-z0-9][а-яa-z0-9%-]*(?: [а-яa-z0-9%-]+){0,3}$/.test(s||'')&&!/(^| )(в|во|на|из|у|и|или|за|к|по|с|со|для|от|до|не)( |$)/.test(s) }
function per(t){ var m;
  if((m=t.match(/(?:^|\s)за\s+(\d{1,3})\s+(?:дн\S*|день|суток)/))) return +m[1]>=1&&+m[1]<=366?{per:'days',n:+m[1]}:null;
  if(/(?:^|\s)недел/.test(t)) return {per:'week'}; if(/(?:^|\s)месяц/.test(t)) return {per:'month'};
  if(/(?:^|\s)вчера/.test(t)) return {per:'yesterday'}; if(/(?:^|\s)(сегодня|за день)(\s|$)/.test(t)) return {per:'today'};
  return null }
function daysIn(s,noAll){
  if(!noAll&&/без выходных|кажд\S+ день|ежедневно|все дни|всю неделю/.test(s)) return W7.slice();
  var d=[]; if(/(^|\s)будн/.test(s)) d=[1,2,3,4,5]; if(/(^|\s)выходн/.test(s)) d=d.concat([6,7]);
  DW.forEach(function(x){ if(x[0].test(s)&&d.indexOf(x[1])<0) d.push(x[1]) }); return d.sort() }
function repKeys(t){ var k=/все\S* нутриент|все вещества|все группы/.test(t)?GRP.slice():[];
  RK.forEach(function(x){ if(x[0].test(t)&&k.indexOf(x[1])<0) k.push(x[1]) }); return k }
function langOf(w){ return /^(англ|engl)/.test(w)?'en':/^(немец|germ|deut)/.test(w)?'de':/^(испан|span)/.test(w)?'es':/^(русск|russ)/.test(w)?'ru':'' }
function appOf(w){ return /^(day|д)/.test(w)?'day':'sport' }

/* ═══════ match: только строка ═══════ */
function match(text){
  if(typeof text!=='string') return null;
  var s=low(text).replace(/[«»"“”„]/g,' ').replace(/(\d),(\d)/g,'$1.$2').replace(/\s[—–-]\s/g,' ').replace(/[,;]|:(?!\d)/g,' ').replace(/\s+/g,' ').trim().replace(/[?!.…\s]+$/,''), m, x, o, p;
  if(!s||s.length>160) return null;
  /* язык приложения */
  if((m=s.match(R_L1))||(m=s.match(R_L2))) return {kind:'m5_lang',lang:langOf(m[1])};
  /* связь с Happy Day и Happy Sport, соседнее приложение */
  if((m=s.match(/^(включи|верни|выключи|отключи|разорви|убери)\s+(?:связь|связку|синхронизацию)\s+с\s+(?:happy\s*|хэппи\s*)?(day|sport|дей|дэй|спорт)\S*$/))) return {kind:'m5_link',app:appOf(m[2]),on:/^(включи|верни)$/.test(m[1])};
  if((m=s.match(/^(?:открой|запусти|перейди в|зайди в)\s+(?:приложение\s+)?(?:happy\s*|хэппи\s*)(day|sport|дей|дэй|спорт)$/))) return {kind:'m5_app',app:appOf(m[1])};
  /* открыть экран */
  if((m=s.match(/^(?:открой|открыть|покажи|показать|перейди в|перейди на|зайди в)\s+(?:мне\s+)?(.+)$/))){ x=m[1];
    p=/^журнал$/.test(x)?'journal':/^(?:мои\s+|вкладку\s+|журнал\s+)?замер(?:ы|ов)(?:\s+тела)?$/.test(x)?'body':/^истори[юя]\s+обновлений$/.test(x)?'updates':
      /^политик[уа]\s+конфиденциальности$/.test(x)?'privacy':/^(?:мой\s+)?профиль$|^настройк[уи]\s+профиля$/.test(x)?'profile':'';
    if(p) return {kind:'m5_open',what:p};
    if(/^(?:настройк[уи]\s+)?(?:тем[ыу]|оформлени[ея])$/.test(x)) return {kind:'m5_theme'} }
  if(/^что\s+нового(?:\s+в\s+(?:приложении|meal|happy meal|обновлени\S+|этой версии))?$|^(?:какие|последние)\s+обновления$|^история\s+обновлений$|^что\s+изменилось\s+в\s+приложении$/.test(s)) return {kind:'m5_open',what:'updates'};
  if(/^(?:где\s+)?политика\s+конфиденциальности$/.test(s)) return {kind:'m5_open',what:'privacy'};
  if(/^(?:настрой|настроить)\s+(?:мой\s+)?профиль$/.test(s)) return {kind:'m5_open',what:'profile'};
  /* профиль: вес и рост одной фразой (по одному бот уже умеет) */
  if(/^(?:мой|мои|у меня|в профиль|запиши в профиль|сохрани в профиль|профиль)?\s*(?:вес|рост)(\s|$)/.test(s)&&(m=s.match(/(?:^|\s)вес\S*\s+(\d{2,3}(?:\.\d)?)/))&&(x=s.match(/(?:^|\s)рост\S*\s+(\d{2,3})/)))
    return {kind:'m5_profile',weight:+m[1],height:+x[1]};
  /* тема и главная кнопка */
  if(/^(?:настрой|настроить|смени|поменяй|выбери)\s+(?:тему|оформление)$/.test(s)) return {kind:'m5_theme'};
  if(/^(?:верни|поставь|включи)\s+(?:исходн\S+|обычн\S+|стандартн\S+)\s+(?:тему|оформление)$/.test(s)) return {kind:'m5_theme',def:true};
  if((m=s.match(/^(?:сделай\s+|поставь\s+|выбери\s+)?главн\S+\s+кнопк\S+\s+(.+)$/))){ x=m[1];
    if(/^(как у темы|как в теме|по теме)$/.test(x)) return {kind:'m5_theme',button:'theme'};
    if(/^(исходн|по умолчанию|обычн|стандартн)/.test(x)) return {kind:'m5_theme',button:'original'};
    x=x.replace(/^(?:как\s+(?:у|в)\s+)?(?:тем\S+\s+)?/,''); if(okName(x)) return {kind:'m5_theme',bname:x} }
  if((m=s.match(/^(?:поставь|включи|выбери|смени|поменяй|сделай|примени)\s+(?:тему|оформление)\s+(?:на\s+)?(.+)$/))||(x=s.match(/^тема\s+(.+)$/))){ o=m?m[1]:x[1];
    if(/^(по умолчанию|исходн\S*|обычн\S*|стандартн\S*)$/.test(o)) return {kind:'m5_theme',def:true};
    if(okName(o)&&!/\d/.test(o)) return m?{kind:'m5_theme',name:o}:{kind:'m5_theme',name:o,soft:true} }
  /* дни недели фастинга (часы и «настрой фастинг» — у гида) */
  if(/фастинг|голодан/.test(s)&&!/\d/.test(s)&&!/^(как|когда|сколько|почему|зачем|что|где|можно|настрой|хочу)\s/.test(s)){
    p=/(^|\s)кроме\s/.test(s); x=p?daysIn(s.split(' кроме ')[1]||'',true):daysIn(s);
    if(p) x=W7.filter(function(d){ return x.indexOf(d)<0 }).length<7?W7.filter(function(d){ return x.indexOf(d)<0 }):[];
    if(x.length){ o={kind:'m5_fast_days',mode:p?'set':/^(?:убери|сними|исключи|выключи|отключи)\s/.test(s)?'del':/^(?:добавь|отметь)\s/.test(s)?'add':'set',days:x};
      if(o.mode==='set'&&/^включи\s/.test(s)) o.on=true; return o } }
  /* проверить правила на примере */
  if(/^(?:проверь|проверить|проверим)\s+(?:правил\S*|на\s+примере)|^куда\s+(?:попадет|запишется|пойдет|запишешь)\s/.test(s)){ o={kind:'m5_rule_test'};
    if(((m=s.match(/(\d{1,2})[:.](\d{2})(?!\d)/))||(m=s.match(/(?:^|\s)в\s+(\d{1,2})(?=\s|$)/)))&&+m[1]<24&&+(m[2]||0)<60) o.time=z2(+m[1])+':'+z2(+(m[2]||0));
    if((m=s.match(/(\d{1,4})\s*(?:ккал|калори\S*)/))) o.kcal=+m[1];
    if((m=s.match(/через\s+(\d{1,3})\s*мин/))) o.after=+m[1];
    return o }
  /* правила перекуса («перекус меньше 200 ккал» бот уже умеет сам) */
  if(/перекус|пауз/.test(s)&&/\d/.test(s)){ o={kind:'m5_snack_rule'};
    if((m=s.match(/(?:считай\s+перекус\S*|перекусом\s+считай|порог\S*\s+перекуса)\D*?(\d{1,4})\s*(?:ккал|калори\S*)/))) o.kcal=+m[1];
    if(/перекус|прием|запис|правил/.test(s)&&(m=s.match(/пауз\S*\s+(?:перекуса\s+|между\s+\S+\s+|после\s+\S+\s+)?(?:больше\s+|более\s+|от\s+)?(\d{1,3})\s*мин\S*/))) o.gap=+m[1];
    if(o.kcal!=null||o.gap!=null) return o }
  /* отчёт: печать, PDF, PNG, галочки */
  if(/(^|\s)отчет/.test(s)){ p=per(s)||{};
    if(/^(?:рас|на)печатай\s+(?:мне\s+)?отчет|^печать\s+отчета|^(?:отправь\s+|выведи\s+)?отчет\S*\s+на\s+печать/.test(s)) return add({kind:'m5_report_out',how:'print'},p);
    if(/(^|\s)(png|пнг|картинк\S*)(\s|$)/.test(s)) return add({kind:'m5_report_out',how:'png'},p);
    if(/(^|\s)(pdf|пдф)(\s|$)/.test(s)&&(m=s.match(/^(сохрани|скачай|сделай|выгрузи|открой|покажи|отправь|поделись|перешли|скинь|пришли)\s/)))
      return add({kind:'m5_report_out',how:/^(откр|пока)/.test(m[1])?'open':/^(сохр|скач|сдел|выгр)/.test(m[1])?'pdf':'share'},p);
    x=null;
    if((m=s.match(/^(?:убери|исключи|сними)\s+из\s+отчета\s+(.+)$/))||(m=s.match(/^(?:в\s+)?отчет\S*\s+без\s+(.+)$/))) x=['del',m[1]];
    else if((m=s.match(/^(?:(?:включи|добавь|оставь|отметь)\s+)?(?:в|для)\s+отчет\S*\s+(.+)$/))||(m=s.match(/^отчет\S*\s+((?:только|с)\s+.+)$/))) x=[/(^|\s)только(\s|$)/.test(m[1])?'only':'add',m[1]];
    if(x&&(p=repKeys(x[1])).length) return {kind:'m5_report_opts',mode:x[0],keys:p};
    return null }
  /* CSV, экспорт продукта, таблица состава, карточка продукта */
  if((m=s.match(/^(?:выгрузи|экспортируй|сохрани|скачай|экспорт)\s+(?:мой\s+)?продукт\S*\s+(.+?)\s+в\s+(json|csv|джейсон)$/))&&okName(m[1])) return {kind:'m5_prod_export',name:m[1],fmt:m[2]==='csv'?'csv':'json'};
  if(/^(?:поделись|отправь|перешли|скинь)\s+таблиц\S+\s+состав\S*(?:\s.+)?$/.test(s)) return {kind:'m5_comp_share'};
  if(/(^|\s)(csv|цсв)(\s|$)/.test(s)&&/^(выгрузи|выгрузить|скачай|сохрани|экспортируй|сделай|отправь|поделись|экспорт|выгрузка)(\s|$)/.test(s)&&!/продукт|таблиц/.test(s)) return add({kind:'m5_csv'},per(s)||{});
  if((m=s.match(/^(поделись|отправь|перешли|скинь|распечатай|напечатай)\s+карточк\S+\s+(?:продукта\s+)?(?:мо(?:его|ей|их|й|ю)\s+)?(.+)$/))&&okName(m[2])) return {kind:'m5_card',name:m[2],how:/печат/.test(m[1])?'print':'share'};
  /* свои свойства за период */
  if((m=s.match(/^(?:покажи\s+|открой\s+)?(?:итог\S*\s+по\s+)?(?:мои\S*\s+|свои\S*\s+|пользовательск\S+\s+)свойств\S*(?:\s+(.+))?$/))){ p=m[1]?per(m[1]):{}; if(p) return add({kind:'m5_props'},p) }
  /* избранные показатели журнала (избранное продуктов — у основного бота) */
  if((m=s.match(R_F1))&&okName(m[1])) return {kind:'m5_fav',name:m[1],on:true};
  if((m=s.match(R_F2))&&okName(m[1])) return {kind:'m5_fav',name:m[1],on:false};
  if((m=s.match(R_F3))&&okName(m[2])) return {kind:'m5_fav',name:m[2],on:m[1]==='добавь'};
  /* свои приёмы пищи */
  if((m=s.match(/^(?:смени|поменяй|измени|поставь|выбери|сделай)\s+(?:друг\S+\s+)?иконк\S*\s+(?:у\s+|для\s+)?(?:прием\S*\s+(?:пищи\s+)?)?(.+?)(?:\s+на\s+(.+))?$/))&&okName(m[1])&&(!m[2]||okName(m[2]))){
    o={kind:'m5_meal_icon',name:m[1]}; if(m[2]) o.icon=m[2]; return o }
  if((m=s.match(/^(?:поставь|сделай)\s+(?:прием\S*\s+)?(.+?)\s+иконк\S*\s+(.+)$/))&&okName(m[1])&&okName(m[2])) return {kind:'m5_meal_icon',name:m[1],icon:m[2]};
  if((m=s.match(/^переименуй\s+(?:прием\s+(?:пищи\s+)?)?(.+?)\s+в\s+(.+)$/))&&okName(m[1])&&okName(m[2])&&m[2].length<=40) return {kind:'m5_meal_rename',from:m[1],to:m[2]};
  if(!/\d/.test(s)&&(m=s.match(/^(переставь|перемести|передвинь|подвинь|подними|опусти)\s+(прием\s+(?:пищи\s+)?)?(.+?)(?:\s+(после|перед|выше|ниже|над|под)\s+(?:прием\S*\s+)?(.+)|\s+(выше|ниже|вверх|вниз|наверх))?$/))&&okName(m[3])){
    x=m[6]||(!m[4]&&(m[1]==='подними'?'выше':m[1]==='опусти'?'ниже':''));
    if(m[4]&&okName(m[5])) return {kind:'m5_meal_move',name:m[3],rel:/после|ниже|под/.test(m[4])?'after':'before',ref:m[5],strict:!!m[2]};
    if(x) return {kind:'m5_meal_move',name:m[3],dir:/выше|вверх|наверх/.test(x)?'up':'down',strict:!!m[2]} }
  if(/^(?:добавь|создай|заведи)\s+(?:свой\s+|новый\s+)?прием(?:\s+пищи)?$/.test(s)) return {kind:'m5_meal_add'};
  if(!/\d/.test(s)&&(m=s.match(/^(?:добавь|создай|заведи|сделай)\s+(?:мне\s+)?(?:свой\s+|новый\s+|еще один\s+|еще\s+)?(прием(?: пищи)?\s+)?(.+?)(?:\s+после\s+(?:приема\s+)?(.+))?$/))&&(m[1]||R_SUG.test(m[2]))&&okName(m[2])&&(!m[3]||okName(m[3]))){
    o={kind:'m5_meal_add',name:m[2]}; if(m[3]) o.after=m[3]; return o }
  if(!/\d/.test(s)&&(m=s.match(/^(?:удали|убери|сотри)\s+(?:мой\s+|свой\s+)?(прием(?: пищи)?\s+)?(.+)$/))&&(m[1]||R_SUG.test(m[2]))&&okName(m[2])) return {kind:'m5_meal_del',name:m[2],strict:!!m[1]};
  return null;
}

/* ═══════ общее для run и tap (только в приложении) ═══════ */
function P(s){ return A.p(s) }
function E(s){ return A.esc(s) }
function hint(s){ return '<p class="mlHint">'+s+'</p>' }
function guard(){ try{ return typeof writeGuard==='function'&&writeGuard() }catch(e){ return true } }
function signIn(){ return P('Чтобы менять настройки, войди в аккаунт.') }
function say(msg){ try{ toast(msg) }catch(e){} }
function words(s){ return low(s).split(/[^а-яa-z0-9]+/).filter(Boolean) }
function same(a,b){ if(a===b) return true; var n=0; while(n<a.length&&n<b.length&&a[n]===b[n]) n++; return n>=Math.max(3,Math.max(a.length,b.length)-2) }
function hit(said,target){ var s=words(said), t=words(target); return s.length&&s.every(function(q){ return t.some(function(w){ return same(q,w) }) })?s.length*100-Math.min(t.length,90):0 }
function best(list,said,nameOf){ var b=null, bs=0; (list||[]).forEach(function(x){ var h=low(nameOf(x))===low(said)?1000:hit(said,nameOf(x)); if(h>bs){ b=x; bs=h } }); return b }
function reveal(el){ var box=el&&el.closest&&el.closest('.screen'); if(box) box.scrollTop+=el.getBoundingClientRect().top-box.getBoundingClientRect().top-12 }
function range(a){ var t=todayISO(), ad=function(n){ return jrIsoAdd(t,n) };
  return a.per==='week'?{a:ad(-6),b:t}:a.per==='month'?{a:ad(-29),b:t}:a.per==='today'?{a:t,b:t}:a.per==='yesterday'?{a:ad(-1),b:ad(-1)}:a.per==='days'?{a:ad(1-a.n),b:t}:jrRange() }
function setPer(r){ var t=todayISO();
  G.JR_PER=r.b===t&&r.a===jrIsoAdd(t,-6)?'week':r.b===t&&r.a===jrIsoAdd(t,-29)?'month':r.a===t&&r.b===t?'today':'custom';
  if(G.JR_PER==='custom') G.JR_RNG={a:r.a,b:r.b}; try{ renderJournal() }catch(e){} }
function empty(r){ try{ var d=jrCompute(r); return !d||d.empty }catch(e){ return false } }
function openChip(what,label){ return A.chips([['more:m5:open:'+what,label]]) }

/* ── открыть экран ── */
function openIt(w){ var el;
  if(w==='journal'){ go('journal'); if(G.MealMeasurements&&MealMeasurements.show) MealMeasurements.show(false); return P('Открыл «Журнал».') }
  if(w==='body'){ if(!G.MealMeasurements||!MealMeasurements.show) return P('Замеры тела — вкладка вверху «Журнала».')+openChip('journal','Открыть журнал');
    go('journal'); MealMeasurements.show(true); return P('Открыл «Журнал» → «Замеры тела».') }
  if(w==='updates'){ go('updates'); return P('Открыл «Историю обновлений».') }
  if(w==='periods'){ if(G.MealPeriods&&MealPeriods.open) MealPeriods.open(); return '' }
  if(w==='settings'){ go('settings'); reveal(document.querySelector('[data-happy-appearance-slot]')); return '' }
  if(w==='profile'){ go('settings'); el=document.querySelector('#happy-account-top [data-hp="profile"]'); if(el) el.click();
    return P(el?'Открыл «Настроить профиль».':'Открыл настройки: «Настроить профиль» — вверху.') }
  if(w==='privacy') return document.querySelector('a[href*="privacy"]')?P('Политика конфиденциальности — по кнопке ниже.')+A.chips([['more:m5:priv','Открыть политику']]):
    P('Ссылка на политику конфиденциальности — в профиле и в форме регистрации.')+openChip('profile','Открыть профиль');
  return null }

/* ── избранные показатели журнала: то же, что звёздочка после свайпа ── */
var VL={'а':'a','a':'a','б':'b','b':'b','с':'c','ц':'c','c':'c','д':'d','d':'d','е':'e','e':'e','к':'k','k':'k'};
function nutr(what){ var N=G.JR_N||{}, w=low(what).replace(/[-–]/g,' ').replace(/\s+/g,' ').trim(), m, id=null, b;
  if(/^омег\S*( 3)?$/.test(w)) return N.n3?'n3':N.epadha?'epadha':null;
  if((m=w.match(/^(?:витамин\S*\s+)?([a-zа-я])\s*(\d{0,2})$/))&&VL[m[1]]) id=VL[m[1]]==='b'?'b'+m[2]:m[2]?null:'v'+VL[m[1]].toUpperCase();
  if(id&&N[id]) return id;
  b=best(Object.keys(N),w,function(k){ return N[k].t }); return b||null }
function favSet(S,a){
  if(typeof jrFav!=='function'||typeof jrToggleFav!=='function') return null;
  var id=nutr(a.name), OM=typeof JR_OMEGA_IDS!=='undefined'?JR_OMEGA_IDS:[];
  if(!id) return P('Не нашёл показатель «'+E(a.name)+'» в журнале. Свои микроэлементы пока отмечает рука: свайп строки влево → звёздочка.')+openChip('journal','Открыть журнал');
  var om=OM.indexOf(id)>=0, before=jrFav().slice(), has=om?before.some(function(x){ return OM.indexOf(x)>=0 }):before.indexOf(id)>=0, t=om?'Омега-3':JR_N[id].t;
  if(has===a.on) return P('«'+E(t)+'» '+(a.on?'уже в избранном журнала.':'и так не в избранном журнала.'));
  if(guard()) return signIn();
  if(om&&!a.on&&typeof jrRemoveOmegaFav==='function') jrRemoveOmegaFav(); else jrToggleFav(id);
  var after=JSON.stringify(jrFav());
  return P('«'+E(t)+'» — '+(a.on?'в избранном журнала.':'убрал из избранного журнала.'))+A.actUndoChip(S,function(){
    if(guard()||JSON.stringify(jrFav())!==after) return false; DB.jrFav=before; save(); try{ renderJournal() }catch(e){} return true }) }
function props(a){
  if(typeof jrRange!=='function') return null;
  var r=range(a); setPer(r); go('journal'); if(G.MealMeasurements&&MealMeasurements.show) MealMeasurements.show(false);
  setTimeout(function(){ reveal(document.getElementById('jrCustomProperties')) },300);
  return P('Открыл журнал, '+E(jrRangeTxt(r))+'. Итоги по своим свойствам — блок «Пользовательские свойства» внизу; сам их пока не считаю.') }

/* ── «Настроить приёмы пищи»: черновик → «Сохранить», как на экране ── */
function MP(){ return typeof MealPeriods!=='undefined'&&MealPeriods.draft?MealPeriods:null }
function used(k){ return Object.keys(DB.days||{}).some(function(d){
  if(((DB.days[d]||{}).items||[]).some(function(x){ return x.sec===k })) return true;
  try{ return typeof supplementRows==='function'&&supplementRows(d).some(function(r){ return r.sectionKey===k }) }catch(e){ return false } }) }
function snap(){ return JSON.stringify([DB.sections,DB.mealRules||null]) }
/* mut(D) → html ответа, {stop:html} или null; post() — дописать после сохранения */
function change(S,mut,post){
  var D=MealPeriods.draft(DB), r=mut(D);
  if(!r||r.stop) return r?r.stop:null;
  if(guard()) return signIn();
  var before=snap(); MealPeriods.apply(DB,D,used,todayISO()); save(); renderAll();
  var after=snap();
  return P(r)+(post?post()||'':'')+A.actUndoChip(S,function(){
    if(guard()||snap()!==after) return false; var b=JSON.parse(before);
    DB.sections=b[0]; if(b[1]) DB.mealRules=b[1]; else delete DB.mealRules; save(); renderAll(); return true }) }
function rowIdx(rows,name){ var b=best(rows,name,function(r){ return r.t }); return b?rows.indexOf(b):-1 }
function names(rows){ return E(rows.map(function(r){ return r.t }).join(', ')) }
function span(r){ return MealPeriods.clock(r.a)+'–'+MealPeriods.clock(r.b) }
function taken(name,skip){ var n=low(name).trim();
  return MealPeriods.chain(DB).some(function(r,i){ return i!==skip&&low(r.t).trim()===n })||(DB.sections||[]).some(function(s){ return !MealPeriods.inChain(s)&&low(s.t).trim()===n }) }
var SHORT=['','Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
function dtxt(d){ return d.length===7?'каждый день':String(d)==='1,2,3,4,5'?'будни (Пн–Пт)':String(d)==='6,7'?'выходные (Сб, Вс)':d.map(function(x){ return SHORT[x] }).join(', ') }
function fastDays(S,a){
  if(!MP()) return null;
  var cur=MealPeriods.rules(DB).fast, base=cur.d||(cur.on?W7.slice():[]);
  var nd=MealPeriods.weekDays(a.mode==='add'?base.concat(a.days):a.mode==='del'?base.filter(function(x){ return a.days.indexOf(x)<0 }):a.days)||[];
  if(!nd.length) return P('Без единого дня фастинг выключится. Выключить совсем — «выключи фастинг».');
  if(String(nd)===String(base)&&(!a.on||cur.on)) return P('Дни фастинга и так: '+dtxt(nd)+'.');
  return change(S,function(D){ var f=D.rules.fast; f.d=nd; f.keep=true; if(a.on) f.on=true;
    return 'Дни фастинга: <b>'+dtxt(nd)+'</b>. Окно '+MealPeriods.clock(f.a)+'–'+MealPeriods.clock(f.b)+'.'+(f.on?'':' Фастинг сейчас выключен — скажи «включи фастинг».') },
    function(){ var n=''; try{ n=a.on&&!cur.on&&typeof MealFast!=='undefined'&&MealFast.startNote?MealFast.startNote(Date.now()):'' }catch(e){} return n?P(E(n)+'.'):'' }) }
function mealAdd(S,a){
  if(!MP()) return null;
  var rows=MealPeriods.chain(DB), ai=-1, fits=function(r){ return MealPeriods.hasWin(r)&&r.b-r.a>=120 };
  if(!a.name) return P('Как назвать приём?')+A.chips(['Второй завтрак','Полдник','Ночной перекус'].map(function(n){ return ['more:m5:an:'+n,n] }))+hint('Или скажи: «добавь приём чай после обеда».');
  var name=cap(a.name), snack=/перекус/i.test(name);
  if(taken(name,-1)) return P('Приём «'+E(name)+'» уже есть.');
  if(!snack){
    if(a.after==null){ S.m5.add=name; return P('После какого приёма поставить «'+E(name)+'»?')+A.chips(rows.map(function(r,i){ return fits(r)?['more:m5:aa:'+i,r.t]:null }).filter(Boolean)) }
    ai=typeof a.after==='number'?a.after:rowIdx(rows,a.after);
    if(ai<0||!rows[ai]) return P('Не нашёл приём «'+E(a.after)+'». Есть: '+names(rows)+'.');
    if(!fits(rows[ai])) return P('«'+E(rows[ai].t)+'» короче двух часов — новый приём туда не встанет. Назови другой.') }
  return change(S,function(D){ var R=D.rows, t=ai, L=null;
    if(snack){ R.forEach(function(r){ if(MealPeriods.hasWin(r)&&(!L||r.b-r.a>L.b-L.a)) L=r }); t=L?R.indexOf(L):-1 }
    var item={k:'s'+Date.now().toString(36),t:name,ic:/ноч/i.test(name)?'moon':snack?'carrot':'circle',kind:snack?'snack':'main'};
    if(t<0||!MealPeriods.addRow(R,item,t)) return {stop:P('На сутках не осталось места для нового приёма.')};
    return 'Добавил '+(snack?'перекус':'приём')+' «'+E(name)+'»: '+span(item)+', после «'+E(R[t].t)+'» ('+span(R[t])+'). Границу двигает «Настроить приёмы пищи».' }) }
function mealRename(S,a){
  if(!MP()) return null;
  var rows=MealPeriods.chain(DB), i=rowIdx(rows,a.from); if(i<0) return null;   // не приём — пусть разбирает бот
  var r=rows[i], to=cap(a.to).slice(0,40);
  if(MealPeriods.preset(r.k)) return P('«'+E(r.t)+'» — исходный приём, его название не меняется. Переименовать можно свои приёмы.');
  if(low(to)===low(r.t)) return P('Приём так и называется: «'+E(r.t)+'».');
  if(taken(to,i)) return P('Приём «'+E(to)+'» уже есть.');
  return change(S,function(D){ D.rows[i].t=to; return 'Переименовал приём: «'+E(r.t)+'» → «'+E(to)+'».' }) }
function iconSet(S,i,id){
  var ic=(G.ICONS||[]).filter(function(x){ return x[0]===id })[0], r=MealPeriods.chain(DB)[i];
  if(!ic||!r) return P('Такой иконки или приёма уже нет.');
  if(r.ic===id) return P('У приёма «'+E(r.t)+'» уже эта иконка.');
  return change(S,function(D){ D.rows[i].ic=id; return 'Иконка приёма «'+E(r.t)+'»: '+E(low(ic[1]))+'.' }) }
function mealIcon(S,a){
  if(!MP()) return null;
  var rows=MealPeriods.chain(DB), i=rowIdx(rows,a.name), IC=G.ICONS||[];
  if(i<0) return P('Не нашёл приём «'+E(a.name)+'». Есть: '+names(rows)+'.');
  var ic=a.icon?best(IC,a.icon,function(x){ return x[1] }):null;
  if(ic) return iconSet(S,i,ic[0]);
  var pick=['coffee','sun','moon','carrot','cutlery','egg','bowl','wine','cake','leaf','fish','star'].map(function(k){ return IC.filter(function(x){ return x[0]===k })[0] }).filter(Boolean);
  return P((a.icon?'Иконки «'+E(a.icon)+'» в наборе не нашёл. ':'')+'Какую иконку поставить приёму «'+E(rows[i].t)+'»?')+
    A.chips(pick.map(function(x){ return ['more:m5:ic:'+rows[i].k+':'+x[0],x[1]] }).concat([['more:m5:open:periods','Вся сетка иконок']]))+
    hint('Вся сетка: «Настроить приёмы пищи» → «Редактировать» → нажать на иконку.') }
function mealDel(S,a){
  if(!MP()) return null;
  var rows=MealPeriods.chain(DB), i=rowIdx(rows,a.name);
  if(i<0) return a.strict?P('Не нашёл приём «'+E(a.name)+'». Есть: '+names(rows)+'.'):null;
  var r=rows[i];
  if(MealPeriods.preset(r.k)) return a.strict?P('«'+E(r.t)+'» — исходный приём, он не удаляется. Удалить можно свои приёмы.'):null;
  return change(S,function(D){ if(!MealPeriods.removeRow(D.rows,i)) return {stop:P('Приём «'+E(r.t)+'» сейчас не удалить.')};
    return 'Удалил приём «'+E(r.t)+'». Его время отошло соседнему приёму.'+(used(r.k)?' Записи целы: приём виден в прошлых днях.':'') }) }
function mealMove(S,a){
  if(!MP()) return null;
  var rows=MealPeriods.chain(DB), i=rowIdx(rows,a.name), j, to;
  if(i<0) return a.strict?P('Не нашёл приём «'+E(a.name)+'». Есть: '+names(rows)+'.'):null;
  var r=rows[i];
  if(MealPeriods.preset(r.k)) return a.strict||a.dir?P('«'+E(r.t)+'» — исходный приём, он не переставляется. Переставить можно свои приёмы.'):null;
  if(a.dir) to=i+(a.dir==='up'?-1:1);
  else{ j=rowIdx(rows,a.ref); if(j<0) return P('Не нашёл приём «'+E(a.ref)+'». Есть: '+names(rows)+'.'); to=a.rel==='after'?(i<j?j:j+1):(i<j?j-1:j) }
  if(to===i||to<0||to>=rows.length) return P('«'+E(r.t)+'» уже там стоит.');
  return change(S,function(D){ if(!MealPeriods.reorder(D.rows,i,to)) return {stop:P('Приём «'+E(r.t)+'» сюда не переставить.')};
    var n=D.rows[to], pr=D.rows[to-1];
    return 'Переставил «'+E(n.t)+'»: теперь '+(pr?'после «'+E(pr.t)+'»':'первым в списке')+'. Время осталось у мест'+(MealPeriods.hasWin(n)?': «'+E(n.t)+'» — '+span(n):'')+'.' }) }
function snackRule(S,a){
  if(!MP()) return null;
  if(a.kcal!=null&&!(a.kcal>=1&&a.kcal<=1000)||a.gap!=null&&!(a.gap>=1&&a.gap<=180)) return P('Калории — от 1 до 1000, пауза — от 1 до 180 минут.');
  return change(S,function(D){ var R=D.rules, ch=[];
    if(a.kcal!=null&&a.kcal!==R.kcal){ ch.push('меньше '+a.kcal+' ккал (было '+R.kcal+')'); R.kcal=a.kcal }
    if(a.gap!=null&&a.gap!==R.gap){ ch.push('пауза больше '+a.gap+' мин (было '+R.gap+')'); R.gap=a.gap }
    if(!ch.length) return {stop:P('Так уже и стоит: меньше '+R.kcal+' ккал, пауза больше '+R.gap+' мин.')};
    return 'Правило перекуса: '+ch.join(', ')+'. Сейчас: меньше '+R.kcal+' ккал и пауза больше '+R.gap+' мин.' }) }
var WHY={named:'Название приёма важнее времени и калорий.',snackPeriod:'Время попадает в период перекуса. Калории не важны.',
  first:'Первая еда в этом периоде — основной приём, даже если калорий немного.',near:'Прошло не больше {gap} мин после прошлой записи — это продолжение.',
  small:'Меньше {kcal} ккал и прошло больше {gap} мин после прошлой записи.',period:'Идёт этот период, и запись не маленькая.'};
function ruleTest(a){
  if(!MP()) return null;
  if(!a.time||a.kcal==null) return P('Скажи время еды и калории: «проверь правило: еда в 15:00, 100 ккал». Можно добавить «через 10 минут после прошлой записи».')+openChip('periods','Настроить приёмы пищи');
  var rows=MealPeriods.chain(DB), R=MealPeriods.rules(DB), m=+a.time.slice(0,2)*60+ +a.time.slice(3), pm=a.after?m-a.after:-1, pp=pm>=0?MealPeriods.periodAt(rows,pm):null;
  var res=MealPeriods.classify(rows,R,{m:m,kcal:a.kcal,recs:pp?[{m:pm,k:pp.k}]:[]}), r=res&&rows.filter(function(x){ return x.k===res.k })[0];
  if(!r) return P('Для этого времени приём не определился.');
  return P('Еда в '+a.time+', '+a.kcal+' ккал'+(pp?', прошлая запись в '+MealPeriods.clock(pm)+' («'+E(pp.t)+'»)':', записей до неё нет')+' → <b>'+E(r.t)+'</b>.')+
    P(WHY[res.why].replace('{gap}',R.gap).replace('{kcal}',R.kcal))+hint('Проверка по правилам из «Настроить приёмы пищи». В дневник ничего не записал.') }

/* ── отчёт, CSV, продукт ── */
var RNM={widget:'виджет',summary:'итоги',foods:'еда и порции',time:'время записей',energy:'калории',macros:'БЖУ',vit:'витамины',min:'минералы',aa:'аминокислоты',fat:'жирные кислоты',carb:'сахара и клетчатка',phy:'фитонутриенты',etc:'другие вещества'};
function repOpts(a){
  var b=document.getElementById('mealReportOpen'), ALL=Object.keys(RNM), el=function(k){ return document.getElementById('mr-'+k) }, K=a.keys;
  if(!b||typeof jrRange!=='function') return P('Состав отчёта выбирается галочками: «Журнал» → «Выгрузить отчёт».');
  b.click(); if(!ALL.every(el)) return P('Окно отчёта не открылось. Оно в «Журнале»: «Выгрузить отчёт».');
  if(a.mode==='only'){ ALL.forEach(function(k){ el(k).checked=K.indexOf(k)>=0 });
    if(!K.some(function(k){ return /^(widget|summary|foods)$/.test(k) })){ if(K.indexOf('energy')>=0||K.indexOf('macros')>=0) el('summary').checked=true; if(K.indexOf('time')>=0) el('foods').checked=true } }
  else K.forEach(function(k){ el(k).checked=a.mode==='add' });
  el(K[0]).dispatchEvent(new Event('change',{bubbles:true}));
  var on=ALL.filter(function(k){ return el(k).checked }).map(function(k){ return RNM[k] });
  return P('Открыл окно отчёта. Отмечено: '+(on.length?E(on.join(', ')):'ничего')+'. Дальше — «Подготовить отчёт».') }
var HOW={pdf:'дальше — «Сохранить PDF»: файл сохраняется по нажатию',open:'дальше — «Открыть PDF»',share:'дальше — «Отправить PDF»: отправку телефон открывает только по нажатию',
  png:'листай «←» и «→» до нужной страницы и жми «PNG этой страницы»',print:'и откроет печать'};
function repOut(a){
  if(typeof jrRange!=='function'||!document.getElementById('mealReportOpen')) return P('Отчёт собирает «Журнал»: «Выгрузить отчёт» или «Печать».');
  var r=range(a); if(empty(r)) return P('За '+E(jrRangeTxt(r))+' в дневнике записей нет — отчёт не из чего собрать.');
  return P('Отчёт о питании, '+E(jrRangeTxt(r))+'. Кнопка ниже откроет окно отчёта и подготовит страницы, '+HOW[a.how]+'.')+
    A.chips([['more:m5:rep:'+a.how+':'+r.a+':'+r.b,a.how==='print'?'Напечатать отчёт':'Подготовить отчёт']]) }
function csvOut(a){
  if(typeof jrRange!=='function'||!document.getElementById('mealCsvExport')) return P('CSV выгружает кнопка «Выгрузить CSV» внизу журнала.');
  var r=range(a); if(empty(r)) return P('За '+E(jrRangeTxt(r))+' в дневнике записей нет — выгружать нечего.');
  return P('CSV, '+E(jrRangeTxt(r))+': еда, добавки и нутриенты. Кнопка ниже откроет журнал на этих датах и нажмёт «Выгрузить CSV».')+
    A.chips([['more:m5:csv:'+r.a+':'+r.b,'Выгрузить CSV']])+hint('Файл не появился — нажми «Выгрузить CSV» внизу журнала сам.') }
function prodHand(a){
  var L=(DB.foods||[]).filter(function(f){ return f&&f.id&&!f.supplement&&FOODS[f.id] }), f=best(L,a.name,function(x){ return x.n });
  if(!f) return P('Не нашёл «'+E(a.name)+'» среди своих продуктов.'+(L.length?' Есть: '+E(L.slice(0,8).map(function(x){ return x.n }).join(', '))+'.':''));
  var t=a.kind==='m5_prod_export'?'Файл '+(a.fmt==='csv'?'CSV':'JSON')+' пока выгружает только рука: в редакторе продукта инструменты Pro → «Экспорт продукта» → «'+(a.fmt==='csv'?'CSV':'JSON')+'».':
    'Карточку пока '+(a.how==='print'?'печатает':'отправляет')+' только рука: в редакторе продукта «Поделиться или распечатать» → «'+(a.how==='print'?'Печать / PDF':'Поделиться карточкой')+'».';
  return P(t)+A.chips([['more:m5:pe:'+f.id,'Открыть «'+f.n+'»']]) }

/* ── настройки: связь, тема, язык ── */
function link(S,a){
  var el=document.querySelector('input[data-app-link="'+a.app+'"]'), nm=a.app==='day'?'Happy Day':'Happy Sport';
  if(!el) return P('Переключатель связи — «Настройки» → «Связка с».');
  if(el.checked===a.on) return P('Связь с '+nm+' и так '+(a.on?'включена.':'выключена.'));
  if(guard()) return signIn();
  el.click(); if(el.checked!==a.on) return P('Переключатель не сработал. Он в «Настройках» → «Связка с».')+openChip('settings','Открыть настройки');
  return P('Связь с '+nm+' '+(a.on?'включена.':'выключена.'))+A.actUndoChip(S,function(){ if(el.checked!==a.on) return false; el.click(); return true }) }
function tname(id){ var t=(G.HappyAppearance.themes||[]).filter(function(x){ return x.id===id })[0]; return t?t.name:'' }
function themeSet(S,id,btn){
  var H=G.HappyAppearance, was=[H.selected,H.button];
  if((id===undefined||id===was[0])&&(btn===undefined||btn===was[1])) return P('Так уже и стоит.');
  H.choose(id,btn).catch(function(e){ say(e.message) });
  var t=btn===undefined?'Тема: <b>'+E(id?tname(id):'по умолчанию')+'</b>.':'Главная кнопка: <b>'+E(btn==='theme'?'как у темы':btn==='original'?'исходная':'как в теме «'+tname(btn)+'»')+'</b>.';
  return P(t+' Запомнил на этом устройстве.')+A.actUndoChip(S,function(){ H.choose(was[0],was[1]).catch(function(){}); return true }) }
function theme(S,a){
  var H=G.HappyAppearance, nm=function(t){ return t.name }, t;
  if(!H||!H.choose) return P('Тему меняет «Настройки» → «Настроить тему».')+openChip('settings','Открыть настройки');
  var T=H.themes||[], list=E(T.map(nm).join(', '));
  if(a.button) return themeSet(S,undefined,a.button);
  if(a.bname){ t=best(T,a.bname,nm); return t?themeSet(S,undefined,t.id):P('Не нашёл тему «'+E(a.bname)+'». Есть: '+list+'.') }
  if(a.def) return themeSet(S,'');
  if(!a.name) return P('Какую тему поставить?')+A.chips(T.map(function(x){ return ['more:m5:th:'+x.id,x.name] }).concat([['more:m5:th:def','По умолчанию'],['more:m5:open:settings','Открыть «Настроить тему»']]))+
    hint('Главная кнопка: «главная кнопка как у темы», «главная кнопка исходная».');
  t=best(T,a.name,nm); if(!t) return a.soft?null:P('Не нашёл тему «'+E(a.name)+'». Есть: '+list+'.');
  return themeSet(S,t.id) }
function lang(S,a){
  var I=G.HappyI18n, was='';
  if(!I||!I.set) return P('Язык выбирается в настройках, в профиле.')+openChip('profile','Открыть профиль');
  try{ was=localStorage.getItem('happy-language-v1')||'' }catch(e){}
  var eff=I.effective(a.lang), nm=a.lang?I.NAMES[a.lang]:'как на телефоне ('+I.NAMES[eff]+')';
  if(was===a.lang&&I.lang===eff) return P('Язык приложения и так: '+E(nm)+'.');
  I.set(a.lang);
  return P('Язык приложения: <b>'+E(nm)+'</b>. Экраны переведутся через пару секунд.')+hint('Запомнил на этом устройстве; в профиле аккаунта язык выбирается отдельно.')+
    A.actUndoChip(S,function(){ I.set(was); return true }) }

var M={id:'m5',match:match,
  run:function(a,chat,S,raw,api){
    A=api; if(typeof DB==='undefined'||typeof FOODS==='undefined') return null;
    S.m5=S.m5||{};
    switch(a.kind){
      case 'm5_open': return openIt(a.what);
      case 'm5_fav': return favSet(S,a);
      case 'm5_props': return props(a);
      case 'm5_fast_days': return fastDays(S,a);
      case 'm5_meal_add': return mealAdd(S,a);
      case 'm5_meal_rename': return mealRename(S,a);
      case 'm5_meal_icon': return mealIcon(S,a);
      case 'm5_meal_del': return mealDel(S,a);
      case 'm5_meal_move': return mealMove(S,a);
      case 'm5_snack_rule': return snackRule(S,a);
      case 'm5_rule_test': return ruleTest(a);
      case 'm5_report_opts': return repOpts(a);
      case 'm5_report_out': return repOut(a);
      case 'm5_csv': return csvOut(a);
      case 'm5_comp_share': return P('Таблицей состава делится кнопка «Поделиться» в листе «Состав на 100 г» — пока только рукой. Лист открывает сравнение: «сравни гречку и рис по витаминам» → «Открыть таблицу».');
      case 'm5_card': case 'm5_prod_export': return prodHand(a);
      case 'm5_profile': return P('Вес '+String(a.weight).replace('.',',')+' кг и рост '+a.height+' см разом в профиль пока вписывает рука — «Настроить профиль».')+
        openChip('profile','Открыть профиль')+hint('По одному умею сам: «мой рост '+a.height+'», «вес '+String(a.weight).replace('.',',')+' кг».');
      case 'm5_link': return link(S,a);
      case 'm5_app': return document.querySelector('a[data-happy-app="'+a.app+'"]')?P((a.app==='day'?'Happy Day':'Happy Sport')+' откроется в новой вкладке.')+A.chips([['more:m5:app:'+a.app,'Открыть '+(a.app==='day'?'Happy Day':'Happy Sport')]]):
        P('Соседнее приложение открывает строка в «Настройках» → «Связка с».');
      case 'm5_theme': return theme(S,a);
      case 'm5_lang': return lang(S,a);
    }
    return null;
  },
  tap:function(chat,S,a,api){
    A=api; if(typeof DB==='undefined') return null;
    S.m5=S.m5||{}; var k=a[2], x, i;
    if(k==='open'){ openIt(a[3]); return null }
    if(k==='th') return G.HappyAppearance&&HappyAppearance.choose?themeSet(S,a[3]==='def'?'':a.slice(3).join(':')):null;
    if(k==='an') return mealAdd(S,{name:a.slice(3).join(':')});
    if(k==='aa') return S.m5.add?mealAdd(S,{name:S.m5.add,after:+a[3]}):P('Скажи ещё раз, какой приём добавить.');
    if(k==='ic'){ if(!MP()) return null; x=MealPeriods.chain(DB); for(i=0;i<x.length;i++) if(x[i].k===a[3]) return iconSet(S,i,a[4]); return P('Этого приёма уже нет.') }
    if(k==='pe'){ x=(DB.foods||[]).filter(function(f){ return f.id===a.slice(3).join(':') })[0]; if(x&&G.MealProductEditor) MealProductEditor.edit(x); return null }
    if(k==='app'||k==='priv'){ x=document.querySelector(k==='app'?'a[data-happy-app="'+a[3]+'"]':'a[href*="privacy"]'); if(x) x.click(); return null }
    if(k==='rep'){ x=document.getElementById(a[3]==='print'?'mealReportPrint':'mealReportOpen'); if(!x) return P('Окно отчёта не открылось. Оно в «Журнале»: «Выгрузить отчёт».');
      if(a[4]&&a[5]) setPer({a:a[4],b:a[5]}); x.click(); x=document.getElementById('mrBuild'); if(x) x.click(); return null }
    if(k==='csv'){ x=document.getElementById('mealCsvExport'); if(!x||!a[3]||!a[4]) return P('CSV выгружает кнопка «Выгрузить CSV» внизу журнала.');
      setPer({a:a[3],b:a[4]}); go('journal'); if(G.MealMeasurements&&MealMeasurements.show) MealMeasurements.show(false);
      i=0; (function wait(){ if(x.getAttribute('href')&&x.dataset.from===a[3]&&x.dataset.to===a[4]){ reveal(x); x.click() } else if(i++<30) setTimeout(wait,200); else reveal(x) })();
      return null }
    return null;
  }};
/* Стык с основным ботом (Claude, 19.12.2026, сверка с фразами сценариев Meal): «открой журнал», «мои замеры», «настроить профиль»,
   «история обновлений» и «поменяй тему» без названия темы основной бот уже понимает сам — модуль их не берёт. */
var match0_m5=M.match;
M.match=function(text){
  var a=match0_m5(text); if(!a) return null;
  if(a.kind==='m5_open'&&/^(journal|body|profile|updates)$/.test(a.what)) return null;
  if(a.kind==='m5_theme'&&!a.def&&!a.name&&!a.theme&&!a.id&&!a.button&&!a.bname) return null;
  return a;
};
(G.MealBotMore=G.MealBotMore||[]).push(M);
if(typeof module!=='undefined') module.exports=M;
})();
