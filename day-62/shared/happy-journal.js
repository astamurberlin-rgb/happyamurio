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
 var out=[],S=src||{},L=root.HappyAppLinks,W=WORDS[lang()];
 function on(app,t){return app===self||!L||!Array.isArray(links)||L.eventOn(links,self,app,date,t||null)}
 if(S.day){
  var f=Array.isArray(S.day)?feed(S.day)[date]:S.day[date];
  (f||[]).forEach(function(x){if(on('day',x.t))out.push(Object.assign({app:'day',kind:'mark'},x))});
 }
 var M=S.meal&&S.meal.days?S.meal.days[date]:null;
 if(M){
  var names={},order=[];(S.meal.secs||[]).forEach(function(s){names[s.k]=s.t;order.push(s.k)});
  /* у перекусов каждый приём — своё событие (ev): раздел целиком рядом с ними показал бы ту же еду дважды */
  var single={};(M.ev||[]).forEach(function(e){single[e.s]=1});
  Object.keys(M.sec||{}).forEach(function(k){
   var s=M.sec[k];if(!s||!s.food||single[k])return;var t=hm(s.t0||s.t||s.t1);
   if(on('meal',t))out.push({app:'meal',kind:'meal',t:t,title:names[k]||W.meal,sub:num(s.k)?Math.round(s.k)+' '+W.kcal:''});
  });
  (M.ev||[]).forEach(function(e){var t=hm(e.t);if(on('meal',t))out.push({app:'meal',kind:'meal',t:t,title:names[e.s]||W.snack,sub:num(e.k)?Math.round(e.k)+' '+W.kcal:''})});
  supplements(M).forEach(function(x){if(on('meal',x.t))out.push({app:'meal',kind:'supplement',t:x.t||'',title:x.n,sub:W.supp+(dose(x)?' · '+dose(x):'')})});
 }
 if(S.sport){
  (S.sport||[]).forEach(function(r){
   var w=r&&r.value;if(!object(w)||typeof w.start!=='string'||w.start.slice(0,10)!==date)return;
   var t=hm(w.start.slice(11)),m=num(w.duration)&&w.duration>0?Math.round(w.duration/60):0;
   if(on('sport',t))out.push({app:'sport',kind:'workout',t:t,e:hm(String(w.end||'').slice(11))||undefined,title:str(w.title)||W.workout,
    sub:[m?m+' '+W.min:'',num(w.energyKcal)?Math.round(w.energyKcal)+' '+W.kcal:''].filter(Boolean).join(' · ')});
  });
 }
 out.forEach(function(x){if(!x.e)delete x.e;if(!x.sub)delete x.sub});
 return out.sort(function(a,b){var x=mins(a.t),y=mins(b.t);return (x==null?1e4:x)-(y==null?1e4:y)});
}

/* ── слова ответов на языке приложения (Астамур, 21.12.2026: «Today 21 декабря» — языки не смешивать). Язык — тот, что
   сейчас на экране (shared/happy-i18n.js), без него русский. Термины — по глоссарию переводов (i18n/glossary.csv). */
var WORDS={
 ru:{today:'Сегодня',yesterday:'Вчера',dby:'Позавчера',meal:'Приём пищи',snack:'Перекус',workout:'Тренировка',supp:'добавка',min:'мин',kcal:'ккал',g:'г',p:'белки',f:'жиры',c:'углеводы',
  off:'Связь с {app} выключена в настройках, поэтому его записей я не вижу.',allNone:'{head}: в журналах пока пусто.',all:'{head} в журналах {apps}:',
  sleep:'{head} в Day:',sleepNone:'{head}: сна в Day не записано.',marks:'{head} в Day отмечено:',marksNone:'{head}: в Day ничего не отмечено.',
  supps:'{head} в Meal записаны добавки:',suppsNone:'{head}: добавок в Meal не записано.',food:'{head} в Meal',foodNone:'{head}: еды в Meal не записано.',
  sport:'{head} в Sport:',sportNone:'{head}: тренировок в Sport не записано.'},
 en:{today:'Today',yesterday:'Yesterday',dby:'The day before yesterday',meal:'Meal',snack:'Snack',workout:'Workout',supp:'supplement',min:'min',kcal:'kcal',g:'g',p:'protein',f:'fat',c:'carbs',
  off:'The link with {app} is off in settings, so I can\'t see its entries.',allNone:'{head}: nothing in the logs yet.',all:'{head} in the {apps} logs:',
  sleep:'{head} in Day:',sleepNone:'{head}: no sleep logged in Day.',marks:'{head}, logged in Day:',marksNone:'{head}: nothing logged in Day.',
  supps:'{head}, supplements logged in Meal:',suppsNone:'{head}: no supplements logged in Meal.',food:'{head} in Meal',foodNone:'{head}: no food logged in Meal.',
  sport:'{head} in Sport:',sportNone:'{head}: no workouts logged in Sport.'},
 de:{today:'Heute',yesterday:'Gestern',dby:'Vorgestern',meal:'Mahlzeit',snack:'Snack',workout:'Training',supp:'Supplement',min:'Min.',kcal:'kcal',g:'g',p:'Eiweiß',f:'Fett',c:'Kohlenhydrate',
  off:'Die Verbindung mit {app} ist in den Einstellungen aus, deshalb sehe ich die Einträge dort nicht.',allNone:'{head}: noch nichts in den Journalen.',all:'{head} in den Journalen von {apps}:',
  sleep:'{head} in Day:',sleepNone:'{head}: kein Schlaf in Day eingetragen.',marks:'{head} in Day eingetragen:',marksNone:'{head}: nichts in Day eingetragen.',
  supps:'{head}, Supplements in Meal:',suppsNone:'{head}: keine Supplements in Meal eingetragen.',food:'{head} in Meal',foodNone:'{head}: kein Essen in Meal eingetragen.',
  sport:'{head} in Sport:',sportNone:'{head}: kein Training in Sport eingetragen.'},
 es:{today:'Hoy',yesterday:'Ayer',dby:'Anteayer',meal:'Comida',snack:'Tentempié',workout:'Entrenamiento',supp:'suplemento',min:'min',kcal:'kcal',g:'g',p:'proteínas',f:'grasas',c:'carbohidratos',
  off:'La conexión con {app} está desactivada en los ajustes, así que no veo sus registros.',allNone:'{head}: aún no hay nada en los registros.',all:'{head} en los registros de {apps}:',
  sleep:'{head} en Day:',sleepNone:'{head}: no hay sueño registrado en Day.',marks:'{head}, registrado en Day:',marksNone:'{head}: no hay nada registrado en Day.',
  supps:'{head}, suplementos registrados en Meal:',suppsNone:'{head}: no hay suplementos registrados en Meal.',food:'{head} en Meal',foodNone:'{head}: no hay comida registrada en Meal.',
  sport:'{head} en Sport:',sportNone:'{head}: no hay entrenamientos registrados en Sport.'}
};
var forced=null;   // язык ответа бота на время answer(): ctx.lang (Day отвечает на языке фразы)
function lang(){var I=root.HappyI18n,l=forced||I&&I.lang;return WORDS[l]?l:'ru'}

/* ── ответы ботов ── */
/* темы вопросов: узкие, чтобы не перехватить запись или вопрос, на который у бота приложения есть свой ответ */
var TOPIC={
 all:/^(что (у меня )?было|что я делал\S*|мой день|как прош[её]л (мой )?день|покажи (мой )?(день|журнал|ленту)|журнал (дня|за)|лента (дня|за)|что в журнал\S*|что в лент\S*)( |$)/,
 supps:/(какие|что за|сколько) (я )?(сегодня |вчера )?(пил\S* |выпил\S* |принял\S* )?(добавк|бад|витамин)|(пил|выпил|принял|принимал)[аи]? ли (я )?(сегодня |вчера |утром )?(креатин|добавк|бад|витамин|омег|магни|протеин|мелатонин|железо|цинк)|добавки в meal/,
 sport:/(был[аи]? ли|были ли) (у меня )?(сегодня |вчера )?(тренировк|заняти)|(тренировал\S*|потренировал\S*|занимал\S*) ли|как(ая|ие)? (у меня )?(был[аи]? )?(сегодня |вчера )?тренировк|как прош(ла|ли) (моя |мои )?(сегодня |вчера )?тренировк|был[аи]? ли я (в|на) (зал|спортзал|трениров)|что (я )?делал на тренировк|сколько (я )?(тренировал|занимал)|что в sport|что в спорт|в sport (сегодня|вчера|за)/,
 sleep:/^(как|сколько) (я )?(спал|поспал|сплю)|^(во сколько|когда) (я )?(лег|лёг|легла|проснул|встал)|^как (мой |был |у меня )?(сон|спалось)|^(какой|сколько) (был |у меня )?(сон|сна)/,
 food:/^(сколько) (я )?(сегодня |вчера )?(съел\S*|поел\S*|ккал|калори\S*|белк\S*|жир\S*|углевод\S*)( (сегодня|вчера|позавчера|за день|я съел|съел\S*))*$|^сколько (я )?((съел|поел|ел)а? )(ккал|калори|белк|жир|углевод)\S*$|^сколько (ккал|калори|белк|жир|углевод)\S* (было|вышло|получилось)$|^(что|чего) (я )?(сегодня |вчера )?(ел|ела|съел\S*|поел\S*)|^(ел|ела|ели) ли|^(по)?(завтракал|обедал|ужинал|перекусил)[аи]? ли|^был ли (у меня )?(сегодня |вчера )?(завтрак|обед|ужин|перекус)|^что в meal|^как я (сегодня |вчера )?поел/,
 marks:/^что (я )?(сегодня |вчера )?(отмечал\S*|отметил\S*)|^как(ое|им)? (у меня )?(было |был )?(сегодня |вчера )?(самочувстви|настроени)|^как(ая|ой|ое|ие)? (у меня |был[аои]? |сегодня |вчера )+(самочувстви|настроени|энерги|тревожност|мотиваци|сонливост|усталост|бодрост|фокус)[а-я]*$|^как я (сегодня |вчера )?(себя )?чувствовал|^что в (day|дэй|дей)|^мои отметки/
};
/* «Я ел сегодня?», «уже завтракал?» — вопрос только со знаком: без него это рассказ */
var MARKED={food:/^(я |уже )*(по)?(ел|завтракал|обедал|ужинал|перекусил)[аи]?( я| уже)*$/};
var OWNER={sleep:'day',marks:'day',food:'meal',supps:'meal',sport:'sport'};
function clean(t){return String(t||'').toLowerCase().replace(/ё/g,'е').replace(/[?!.,;:«»"“”()]+/g,' ').replace(/\s+/g,' ').trim()}
var MON=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
var WDAY=['воскресенье','понедельник','вторник','среду','четверг','пятницу','субботу'],COUNT={'два':2,'три':3,'четыре':4,'пять':5,'шесть':6,'семь':7};
/* Названный день: ago — сдвиг от сегодня, rest — вопрос без слов о дне. «В воскресенье», «20 декабря», «три дня назад» — последний
   такой день; неделя, месяц и день вперёд — null: ответ о сегодняшнем дне был бы неверным (23.12.2026) */
function dayIn(t,today){
 var m,d,ago=0,far=true;
 if(m=/(^|\s)(позавчера|вчера|сегодня)(?=\s|$)/.exec(t))ago=m[2]==='позавчера'?-2:m[2]==='вчера'?-1:0,far=false;
 else if(m=/(^|\s)(?:(?:в|во|за|про) )?(?:(?:эт\S+|прошл\S+|минувш\S+) )?(воскресенье|понедельник|вторник|среду|четверг|пятницу|субботу)(?=\s|$)/.exec(t)){
  d=(new Date(today+'T12:00:00Z').getUTCDay()-WDAY.indexOf(m[2])+7)%7;ago=-(d||7);
 }else if(m=/(^|\s)(?:за |про )?(\d{1,2})(?:-?(?:го|е))? (января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря)(?=\s|$)/.exec(t)){
  d=today.slice(0,4)+'-'+('0'+(MON.indexOf(m[3])+1)).slice(-2)+'-'+('0'+m[2]).slice(-2);if(!validDate(d))return null;
  if(d>today)d=(+d.slice(0,4)-1)+d.slice(4);
  ago=Math.round((Date.parse(d+'T12:00:00Z')-Date.parse(today+'T12:00:00Z'))/864e5);
 }else if(m=/(^|\s)(?:(\d+|два|три|четыре|пять|шесть|семь) (?:дня|дней)|день|неделю) назад(?=\s|$)/.exec(t))ago=m[2]?-(COUNT[m[2]]||+m[2]):/неделю/.test(m[0])?-7:-1;
 else if(/(^|\s)(недел|месяц|завтра|послезавтра|квартал|полгода|год(а|у)?(\s|$)|лето|зим|осень|весн)/.test(t))return null;
 else far=false;
 return ago<=-DAYS?null:{ago:ago,far:far,rest:m?t.replace(m[0],' ').replace(/\s+/g,' ').trim():t};
}
function when(t,today){
 var d=dayIn(t,today);
 return d&&d.far&&!/(^|\s)(лег|\S*[а-я](л|ла|ло|ли|лся|лась|лись))(\s|$)|журнал|лент/.test(t)?null:d;   // «какая тренировка в пятницу» — о будущем
}
/* «А в субботу?» после вопроса о записях — тот же вопрос о другом дне; хвост о другом — null */
function again(asked,said,self,today){
 if(!validDate(today)||!topicOf(asked,self,today))return null;
 var t=clean(said).replace(/^((а|и|ну) )+/,''),d=dayIn(t,today),q=clean(asked);
 if(!d||d.rest||t===clean(said)&&!/\?\s*$/.test(String(said)))return null;
 return dayIn(q,today).rest+' '+t;
}
function dateText(date,ago){
 var W=WORDS[lang()],d=new Date(date+'T12:00:00Z'),s;
 if(lang()==='ru')s=d.getUTCDate()+' '+MON[d.getUTCMonth()];
 else{try{s=new Intl.DateTimeFormat(lang(),{day:'numeric',month:'long',timeZone:'UTC'}).format(d)}catch(e){s=date}}
 return ago===0?W.today+', '+s:ago===-1?W.yesterday+', '+s:ago===-2?W.dby+', '+s:s;
}
/* название или подпись соседа на языке приложения: словарь выпуска (shared/happy-i18n.js); своё слово человека остаётся как есть */
function tr(x){var I=root.HappyI18n;if(lang()==='ru'||!I||typeof I.t!=='function'||!x)return x;return String(x).split(' · ').map(function(p){return I.t(p)}).join(' · ')}
function line(x){return (x.t?x.t+(x.e?'–'+x.e:'')+' · ':'')+tr(x.title)+(x.sub?' — '+tr(x.sub):'')+(x.pills&&x.pills.length?': '+x.pills.map(tr).join(', '):'')}
function say(key,o){var w=WORDS[lang()][key];return w.replace(/\{(\w+)\}/g,function(m,k){return o&&o[k]!=null?o[k]:m})}
/* какой вопрос: тема и день; не вопрос о записях соседей — null */
function topicOf(text,self,today){
 var t=clean(text);if(!t||/\d+\s*(г|гр|грамм\S*|мл|кг|шт\S*|раз|подход\S*)(\s|$)/.test(t))return null;
 if(/(калори\S*|ккал|белк\S*|белок|жир\S*|углевод\S*) (в|во|у) /.test(t))return null;   // «сколько калорий в банане» — вопрос о продукте
 if(/(^|\s)(по)?влия|(^|\s)связ(ь|ан)|завис(ит|ят)|помога(ет|ют)|меша(ет|ют)/.test(t))return null;   // «как тренировки влияют на энергию» — о связи, а не о записях дня
 var names=['all','supps','sport','sleep','food','marks'],day=when(t,today);if(!day)return null;
 var need=/(^|\s)(мне|можно|нужн[оы]|надо|стоит|лучше|полезн\S*)(\s|$)/.test(t);   // «сколько витамина д мне пить» — о дозе, а не о записанных добавках
 for(var i=0;i<names.length;i++){var k=names[i];if(k==='supps'&&need)continue;if(TOPIC[k].test(t)||TOPIC[k].test(day.rest)||MARKED[k]&&/\?\s*$/.test(String(text))&&MARKED[k].test(day.rest)){if(OWNER[k]===self)return null;return {topic:k,ago:day.ago}}}
 return null;
}
/* ctx — {self:'day'|'meal'|'sport', today:'ГГГГ-ММ-ДД', hour — час по местным часам, events(дата) → лента дня (day() выше), linked(app) → связь включена}
   → {title, lines:[строки]} или null — вопрос не о записях соседей */
function answer(text,ctx){
 var c=ctx||{};forced=WORDS[c.lang]?c.lang:null;
 try{return answer0(text,c)}finally{forced=null}
}
var PICK={
 all:function(){return true},
 sleep:function(x){return x.app==='day'&&(/^подъ[её]м$/i.test(x.title)||/(^|\s)сон(\s|$)/i.test(x.sub||'')||/(^|\s)сон/i.test(x.title))},
 marks:function(x){return x.app==='day'},
 supps:function(x){return x.kind==='supplement'},
 food:function(x){return x.kind==='meal'},
 sport:function(x){return x.kind==='workout'}
};
function answer0(text,c){
 if(!validDate(c.today)||typeof c.events!=='function')return null;
 var q=topicOf(text,c.self,c.today);if(!q)return null;
 // до утра «сегодня» — ещё прошедший день, пока о спрошенном в новом дне записей нет
 if(q.ago===0&&num(c.hour)&&c.hour<5&&!(c.events(c.today)||[]).some(PICK[q.topic]))q.ago=-1;
 var date=shift(c.today,q.ago),head=dateText(date,q.ago),owner=OWNER[q.topic];
 if(owner&&typeof c.linked==='function'&&!c.linked(owner))return {title:say('off',{app:NAME[owner]}),lines:[]};
 var pick=(c.events(date)||[]).filter(PICK[q.topic]);
 if(q.topic==='all'){
  if(!pick.length)return {title:say('allNone',{head:head}),lines:[]};
  return {title:say('all',{head:head,apps:APPS.filter(function(a){return a===c.self||pick.some(function(x){return x.app===a})}).map(function(a){return NAME[a]}).join(', ')}),
   lines:pick.map(function(x){return line(x)+(x.app!==c.self?' ('+NAME[x.app]+')':'')})};
 }
 if(q.topic==='sleep'){
  return pick.length?{title:say('sleep',{head:head}),lines:pick.map(line)}:{title:say('sleepNone',{head:head}),lines:[]};
 }
 if(q.topic==='marks'){
  return pick.length?{title:say('marks',{head:head}),lines:pick.map(line)}:{title:say('marksNone',{head:head}),lines:[]};
 }
 if(q.topic==='supps'){
  return pick.length?{title:say('supps',{head:head}),lines:pick.map(line)}:{title:say('suppsNone',{head:head}),lines:[]};
 }
 if(q.topic==='food'){
  if(!pick.length)return {title:say('foodNone',{head:head}),lines:[]};
  var W=WORDS[lang()],day=c.mealDay&&c.mealDay(date),tot=day&&num(day.k)?[Math.round(day.k)+' '+W.kcal,num(day.p)?W.p+' '+Math.round(day.p)+' '+W.g:'',num(day.f)?W.f+' '+Math.round(day.f)+' '+W.g:'',num(day.c)?W.c+' '+Math.round(day.c)+' '+W.g:''].filter(Boolean).join(', '):'';
  return {title:say('food',{head:head})+(tot?': '+tot+'.':':'),lines:pick.map(line)};
 }
 if(q.topic==='sport'){
  return pick.length?{title:say('sport',{head:head}),lines:pick.map(line)}:{title:say('sportNone',{head:head}),lines:[]};
 }
 return null;
}

var api={WORDS:WORDS,FORMAT:FORMAT,DOC:DOC,DAYS:DAYS,event:event,dayRecord:dayRecord,feed:feed,supplementsOut:supplementsOut,supplements:supplements,day:day,answer:answer,topicOf:topicOf,again:again};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
root.HappyJournal=api;
})(typeof window!=='undefined'?window:globalThis);
