/* Amurio · общий журнал дня: что каждое приложение видит у двух других. Формат, номер 1.
 * Решение Астамура 21.12.2026: «Если журнал подключен, то да. Друг между другом… видны все отметки всех 3 приложений».
 * Правило прежнее: чужое приложение читает, пишет только своё.
 *
 * day/feed — витрина Day: пишет только Day, читают Meal и Sport. Запись на день, номер записи — дата:
 *   'ГГГГ-ММ-ДД' → {ev:[{t:'ЧЧ:ММ' или '', e?:'ЧЧ:ММ' — конец, title, sub?, pills?:[строки]}]} —
 *   то, что человек отметил в Day: шкалы, теги, сон, счётчики, время занятий, практики, «Как ты сейчас», заметки.
 *   Функции и настройки Day сюда не идут. Day кладёт последние DAYS дней.
 * Добавки Meal — поле sp дня в витрине meal/summary (shared/happy-food.js; новое поле, номер формата прежний):
 *   [{n — название, t — 'ЧЧ:ММ' или null, q? — сколько, u? — чего}].
 * day(дата, источники) — одна лента дня из трёх приложений, по времени. Из неё берут журналы Day и Sport и боты всех
 *   трёх. Источник соседа, с которым связь выключена, не берётся: событие после выключения не показывается
 *   (shared/happy-app-links.js), что было до — остаётся.
 * answer(фраза, ctx) — ответ бота на вопрос о записях соседей. Только правила; про своё приложение не отвечает —
 *   это делает его собственный бот. Ничего не пишет и не оценивает: только что записано.
 * Только чистые функции: без хранилища, сети и экрана, поэтому тот же файл работает в проверках Node.
 * Меняется устройство записей — растёт FORMAT, и три приложения выходят одним выпуском.
 * — Claude · 21.12.2026 */
(function(root){
'use strict';
var FORMAT=1,DOC={app:'day',name:'feed'},DAYS=60,TIME=/^([01]\d|2[0-3]):[0-5]\d$/,MAXEV=200,MAXPILLS=40;
var APPS=['day','meal','sport'],NAME={day:'Day',meal:'Meal',sport:'Sport'};
function object(x){return !!x&&typeof x==='object'&&!Array.isArray(x)}
function str(x,n){return typeof x==='string'&&x.trim()?x.trim().slice(0,n||200):''}
function num(x){return typeof x==='number'&&isFinite(x)}
function validDate(d){
 if(typeof d!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d))return false;
 var t=new Date(d+'T12:00:00Z');return !isNaN(t)&&t.toISOString().slice(0,10)===d;
}
function hm(t){var m=/^(\d{1,2}):(\d{2})/.exec(String(t||''));if(!m)return '';var h=+m[1];return h<24&&+m[2]<60?(h<10?'0':'')+h+':'+m[2]:''}
function mins(t){return t?parseInt(t,10)*60+parseInt(t.slice(3),10):null}
function shift(date,days){var d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10)}

/* ── day/feed: Day пишет ── */
/* событие журнала Day (как его строит лента Day: {t:'ЧЧ:ММ' или 'ЧЧ:ММ\nЧЧ:ММ', title, sub, pills}) → запись витрины или null */
function event(o){
 if(!object(o))return null;var title=str(o.title,120);if(!title)return null;
 var parts=String(o.t||'').split('\n'),out={t:hm(parts[0]),title:title};
 var e=hm(parts[1]);if(e)out.e=e;
 var sub=str(o.sub,200);if(sub)out.sub=sub;
 var pills=(Array.isArray(o.pills)?o.pills:[]).map(function(p){return str(p,160)}).filter(Boolean).slice(0,MAXPILLS);
 if(pills.length)out.pills=pills;
 return out;
}
/* записи дня (события ленты Day) → значение записи day/feed или null, если отмечать нечего */
function dayRecord(list){
 var ev=(Array.isArray(list)?list:[]).map(event).filter(Boolean).slice(0,MAXEV);
 return ev.length?{ev:ev}:null;
}
/* ── day/feed: Meal и Sport читают ── */
function validEvent(x){
 return object(x)&&!!str(x.title)&&(x.t===undefined||x.t===''||TIME.test(x.t))&&(x.e===undefined||TIME.test(x.e))&&
  (x.sub===undefined||typeof x.sub==='string')&&(x.pills===undefined||Array.isArray(x.pills)&&x.pills.every(function(p){return typeof p==='string'}));
}
/* записи документа day/feed (doc.all()) → {'ГГГГ-ММ-ДД': [событие…]}; негодная запись дня пропускается одна */
function feed(records){
 var out=Object.create(null);
 (records||[]).forEach(function(r){
  if(!r||!validDate(r.id)||!object(r.value)||!Array.isArray(r.value.ev))return;
  var ev=r.value.ev.filter(validEvent).map(function(x){var o={t:x.t||'',title:x.title};if(x.e)o.e=x.e;if(x.sub)o.sub=x.sub;if(x.pills&&x.pills.length)o.pills=x.pills.slice();return o});
  if(ev.length)out[r.id]=ev;
 });
 return out;
}

/* ── добавки Meal: поле sp дня витрины meal/summary ── */
/* Meal пишет: строки добавок дня (supplement-nutrition.js: name, time, quantity, unit) → sp */
function supplementsOut(rows){
 return (rows||[]).map(function(r){
  var n=object(r)&&str(r.name,120);if(!n)return null;
  var o={n:n,t:hm(r.time)||null};if(num(r.quantity)&&r.quantity>0)o.q=Math.round(r.quantity*100)/100;var u=str(r.unit,40);if(u)o.u=u;return o;
 }).filter(Boolean).slice(0,MAXEV);
}
/* день витрины meal/summary → [{n,t,q?,u?}] — принятые добавки */
function supplements(day){
 if(!object(day)||!Array.isArray(day.sp))return [];
 return day.sp.filter(function(x){return object(x)&&!!str(x.n)&&(x.t==null||TIME.test(x.t))}).map(function(x){
  var o={n:str(x.n,120),t:x.t||null};if(num(x.q)&&x.q>0)o.q=x.q;if(str(x.u))o.u=str(x.u,40);return o;
 });
}
function dose(x){return x.q?String(x.q).replace('.',',')+(x.u?' '+x.u:''):x.u||''}

/* ── лента дня из трёх приложений ──
   src — {day: записи day/feed, meal: HappyFood.summary(записи meal/summary), sport: записи sport/summary} — что не нужно или не
   читается, не называть (своё приложение показывает своё само — его источник обычно не передают);
   links — список переключений связи (HappyAppLinks.fromRecords), self — приложение, которое показывает ленту.
   → [{app, t:'ЧЧ:ММ' или '', e?, kind:'mark'|'meal'|'supplement'|'workout', title, sub?, pills?}] по времени; без времени — в конце. */
function day(date,src,links,self){
 var out=[],S=src||{},L=root.HappyAppLinks;
 function on(app,t){return app===self||!L||!Array.isArray(links)||L.eventOn(links,self,app,date,t||null)}
 if(S.day){
  var f=Array.isArray(S.day)?feed(S.day)[date]:S.day[date];
  (f||[]).forEach(function(x){if(on('day',x.t))out.push(Object.assign({app:'day',kind:'mark'},x))});
 }
 var M=S.meal&&S.meal.days?S.meal.days[date]:null;
 if(M){
  var names={},order=[];(S.meal.secs||[]).forEach(function(s){names[s.k]=s.t;order.push(s.k)});
  Object.keys(M.sec||{}).forEach(function(k){
   var s=M.sec[k];if(!s||!s.food)return;var t=hm(s.t0||s.t||s.t1);
   if(on('meal',t))out.push({app:'meal',kind:'meal',t:t,title:names[k]||'Приём пищи',sub:num(s.k)?Math.round(s.k)+' ккал':''});
  });
  (M.ev||[]).forEach(function(e){var t=hm(e.t);if(on('meal',t))out.push({app:'meal',kind:'meal',t:t,title:names[e.s]||'Перекус',sub:num(e.k)?Math.round(e.k)+' ккал':''})});
  supplements(M).forEach(function(x){if(on('meal',x.t))out.push({app:'meal',kind:'supplement',t:x.t||'',title:x.n,sub:'добавка'+(dose(x)?' · '+dose(x):'')})});
 }
 if(S.sport){
  (S.sport||[]).forEach(function(r){
   var w=r&&r.value;if(!object(w)||typeof w.start!=='string'||w.start.slice(0,10)!==date)return;
   var t=hm(w.start.slice(11)),m=num(w.duration)&&w.duration>0?Math.round(w.duration/60):0;
   if(on('sport',t))out.push({app:'sport',kind:'workout',t:t,e:hm(String(w.end||'').slice(11))||undefined,title:str(w.title)||'Тренировка',
    sub:[m?m+' мин':'',num(w.energyKcal)?Math.round(w.energyKcal)+' ккал':''].filter(Boolean).join(' · ')});
  });
 }
 out.forEach(function(x){if(!x.e)delete x.e;if(!x.sub)delete x.sub});
 return out.sort(function(a,b){var x=mins(a.t),y=mins(b.t);return (x==null?1e4:x)-(y==null?1e4:y)});
}

/* ── ответы ботов ── */
/* темы вопросов: узкие, чтобы не перехватить запись или вопрос, на который у бота приложения есть свой ответ */
var TOPIC={
 all:/^(что (у меня )?было|что я делал\S*|мой день|как прош[её]л (мой )?день|покажи (мой )?(день|журнал|ленту)|журнал (дня|за)|лента (дня|за)|что в журнал\S*|что в лент\S*)( |$)/,
 supps:/(какие|что за|сколько) (я )?(сегодня |вчера )?(пил\S* |выпил\S* |принял\S* )?(добавк|бад|витамин)|(пил|выпил|принял)[аи]? ли (я )?(сегодня |вчера |утром )?(креатин|добавк|бад|витамин|омег|магни|протеин|мелатонин|железо|цинк)|добавки в meal/,
 sport:/(был[аи]? ли|были ли) (у меня )?(сегодня |вчера )?(тренировк|заняти)|(тренировал\S*|потренировал\S*|занимал\S*) ли|как(ая|ие)? (у меня )?(был[аи]? )?(сегодня |вчера )?тренировк|как прош(ла|ли) (моя |мои )?(сегодня |вчера )?тренировк|что (я )?делал на тренировк|сколько (я )?(тренировал|занимал)|что в sport|что в спорт|в sport (сегодня|вчера|за)/,
 sleep:/^(как|сколько) (я )?(спал|поспал|сплю)|^(во сколько|когда) (я )?(лег|лёг|легла|проснул|встал)|^как (мой |был |у меня )?(сон|спалось)|^(какой|сколько) (был |у меня )?(сон|сна)/,
 food:/^(сколько) (я )?(сегодня |вчера )?(съел\S*|поел\S*|ккал|калори\S*|белк\S*|жир\S*|углевод\S*)( (сегодня|вчера|позавчера|за день|я съел|съел\S*))*$|^(что|чего) (я )?(сегодня |вчера )?(ел|ела|съел\S*|поел\S*)|^(ел|ела|ели) ли|^был ли (у меня )?(сегодня |вчера )?(завтрак|обед|ужин|перекус)|^что в meal|^как я (сегодня |вчера )?поел/,
 marks:/^что (я )?(сегодня |вчера )?(отмечал\S*|отметил\S*)|^как(ое|им)? (у меня )?(было |был )?(сегодня |вчера )?(самочувстви|настроени)|^как я (сегодня |вчера )?(себя )?чувствовал|^что в (day|дэй|дей)|^мои отметки/
};
var OWNER={sleep:'day',marks:'day',food:'meal',supps:'meal',sport:'sport'};
function clean(t){return String(t||'').toLowerCase().replace(/ё/g,'е').replace(/[?!.,;:«»"“”()]+/g,' ').replace(/\s+/g,' ').trim()}
function when(t){return /(^|\s)позавчера(\s|$)/.test(t)?-2:/(^|\s)вчера(\s|$)/.test(t)?-1:0}
var DAYW=['вс','пн','вт','ср','чт','пт','сб'],MON=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
function dateText(date,ago){var d=new Date(date+'T12:00:00Z'),s=d.getUTCDate()+' '+MON[d.getUTCMonth()];return ago===0?'Сегодня, '+s:ago===-1?'Вчера, '+s:ago===-2?'Позавчера, '+s:s}
function line(x){return (x.t?x.t+(x.e?'–'+x.e:'')+' · ':'')+x.title+(x.sub?' — '+x.sub:'')+(x.pills&&x.pills.length?': '+x.pills.join(', '):'')}
/* какой вопрос: тема и день; не вопрос о записях соседей — null */
function topicOf(text,self){
 var t=clean(text);if(!t||/\d+\s*(г|гр|грамм\S*|мл|кг|шт\S*|раз|подход\S*)(\s|$)/.test(t))return null;
 if(/(калори\S*|ккал|белк\S*|белок|жир\S*|углевод\S*) (в|во|у) /.test(t))return null;   // «сколько калорий в банане» — вопрос о продукте
 var names=['all','supps','sport','sleep','food','marks'];
 for(var i=0;i<names.length;i++){var k=names[i];if(TOPIC[k].test(t)){if(OWNER[k]===self)return null;return {topic:k,ago:when(t)}}}
 return null;
}
/* ctx — {self:'day'|'meal'|'sport', today:'ГГГГ-ММ-ДД', events(дата) → лента дня (day() выше), linked(app) → связь включена}
   → {title, lines:[строки]} или null — вопрос не о записях соседей */
function answer(text,ctx){
 var c=ctx||{},q=topicOf(text,c.self);if(!q||!validDate(c.today)||typeof c.events!=='function')return null;
 var date=shift(c.today,q.ago),head=dateText(date,q.ago),owner=OWNER[q.topic];
 if(owner&&typeof c.linked==='function'&&!c.linked(owner))return {title:'Связь с '+NAME[owner]+' выключена в настройках, поэтому его записей я не вижу.',lines:[]};
 var ev=c.events(date)||[],pick;
 if(q.topic==='all'){
  pick=ev;
  if(!pick.length)return {title:head+': в журналах пока пусто.',lines:[]};
  return {title:head+' в журналах '+APPS.filter(function(a){return a===c.self||pick.some(function(x){return x.app===a})}).map(function(a){return NAME[a]}).join(', ')+':',
   lines:pick.map(function(x){return line(x)+(x.app!==c.self?' ('+NAME[x.app]+')':'')})};
 }
 if(q.topic==='sleep'){
  pick=ev.filter(function(x){return x.app==='day'&&(/^подъ[её]м$/i.test(x.title)||/(^|\s)сон(\s|$)/i.test(x.sub||'')||/(^|\s)сон/i.test(x.title))});
  return pick.length?{title:head+' в Day:',lines:pick.map(line)}:{title:head+': сна в Day не записано.',lines:[]};
 }
 if(q.topic==='marks'){
  pick=ev.filter(function(x){return x.app==='day'});
  return pick.length?{title:head+' в Day отмечено:',lines:pick.map(line)}:{title:head+': в Day ничего не отмечено.',lines:[]};
 }
 if(q.topic==='supps'){
  pick=ev.filter(function(x){return x.kind==='supplement'});
  return pick.length?{title:head+' в Meal записаны добавки:',lines:pick.map(line)}:{title:head+': добавок в Meal не записано.',lines:[]};
 }
 if(q.topic==='food'){
  pick=ev.filter(function(x){return x.kind==='meal'});
  if(!pick.length)return {title:head+': еды в Meal не записано.',lines:[]};
  var day=c.mealDay&&c.mealDay(date),tot=day&&num(day.k)?[Math.round(day.k)+' ккал',num(day.p)?'белки '+Math.round(day.p)+' г':'',num(day.f)?'жиры '+Math.round(day.f)+' г':'',num(day.c)?'углеводы '+Math.round(day.c)+' г':''].filter(Boolean).join(', '):'';
  return {title:head+' в Meal'+(tot?': '+tot+'.':':'),lines:pick.map(line)};
 }
 if(q.topic==='sport'){
  pick=ev.filter(function(x){return x.kind==='workout'});
  return pick.length?{title:head+' в Sport:',lines:pick.map(line)}:{title:head+': тренировок в Sport не записано.',lines:[]};
 }
 return null;
}

var api={FORMAT:FORMAT,DOC:DOC,DAYS:DAYS,event:event,dayRecord:dayRecord,feed:feed,supplementsOut:supplementsOut,supplements:supplements,day:day,answer:answer,topicOf:topicOf};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
root.HappyJournal=api;
})(typeof window!=='undefined'?window:globalThis);
