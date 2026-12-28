/* Amurio Sport · бот, пачка S8: распознавание команд — расписание (длительность, конец серии, пояс, вернуть, удалить, заменить,
   местами, повтор, статус, факт, серия, создать и запланировать, связать, календарь, поделиться), журнал (открыть, период, вид,
   пропуски, сортировка истории, пульс, круги таймера, поделиться, удалить запись), замеры (удалить, восстановить, масштаб силуэта).
   Только правила, только {kind:'s8_…'} или null. Дата — плоскими полями: rel (дней от сегодня, вчера = -1), weekday (1–7),
   day ('ММ-ДД'); сам день считает обработчик. Claude · 19.12.2026 */
(function(root){
'use strict';
const WEEK=['понедельник','вторник','сред[ауые]','четверг','пятниц','суббот','воскресень'];
const MONTHS=['январ','феврал','март','апрел','ма[яй]','июн','июл','август','сентябр','октябр','ноябр','декабр'];
const SMALL=new Set(['и','на','в','во','с','со','для','по','к']);
const STOP=/^(?:трениров|расписан|занят|календар|сери|повтор|журнал)/;
const ZONES=[['москв','Europe/Moscow'],['берлин','Europe/Berlin'],['тбилис','Asia/Tbilisi'],['лондон','Europe/London'],['стамбул','Europe/Istanbul'],
 ['ереван','Asia/Yerevan'],['дуба','Asia/Dubai'],['utc|гринвич','UTC'],['телефон','phone']];
const pad=n=>String(n).padStart(2,'0');

function norm(text,h){
 const s=String(text||'').toLowerCase().replaceAll('ё','е').replace(/(\d),(\d)/g,'$1.$2').replace(/[^а-яa-z0-9.:\s]/g,' ')
  .replace(/\.(?!\d)|(?<!\d)\./g,' ').replace(/:(?!\d)|(?<!\d):/g,' ').replace(/\s+/g,' ').trim().replace(/(^| )полтор\S*/g,(m,a)=>a+'1.5');
 return s?h.textOf(h.tokenize(s)):'';
}
/* дата из фразы: позавчера…послезавтра, «3 дня назад», «3 марта», день недели */
function when(P){
 const o={rel:null,weekday:null,day:null};let m;
 if(/ позавчера\S* /.test(P))o.rel=-2;else if(/ вчера\S* /.test(P))o.rel=-1;else if(/ послезавтра\S* /.test(P))o.rel=2;
 else if(/ завтра\S* /.test(P))o.rel=1;else if(/ сегодня\S* /.test(P))o.rel=0;
 else if((m=P.match(/ (\d+) (?:дн\S*|день) назад /)))o.rel=-m[1];
 else if((m=P.match(new RegExp(' (\\d{1,2}) ('+MONTHS.join('|')+')\\S* '))))o.day=pad(MONTHS.findIndex(x=>new RegExp('^'+x).test(m[2]))+1)+'-'+pad(m[1]);
 else o.weekday=WEEK.findIndex(w=>new RegExp(' '+w+'\\S* ').test(P))+1||null;
 return o;
}
const dated=d=>d.rel!=null||!!d.weekday||!!d.day;
function alike(a,b){
 if(a===b)return true;if(a.length<3||b.length<3)return false;
 let p=0;while(p<a.length&&p<b.length&&a[p]===b[p])p++;
 return p>=3&&p>=Math.min(a.length,b.length)-1;
}
/* своя программа, названная во фразе: больше совпавших слов названия — лучше, при равенстве — короче название; спор — null */
function tpl(ctx,str){
 const w=str.split(' ').filter(x=>x&&!SMALL.has(x)&&!STOP.test(x));let best=null,tie=false;
 for(const p of ctx.programs||[]){
  const t=String(p.title||'').toLowerCase().replaceAll('ё','е').split(/[^а-яa-z0-9]+/).filter(x=>x&&!SMALL.has(x));
  const n=t.filter(x=>w.some(y=>alike(x,y))).length;if(!n)continue;
  const sc=n*100-t.length;
  if(!best||sc>best.sc){best={id:p.id,sc};tie=false;}else if(sc===best.sc)tie=true;
 }
 return best&&!tie?best.id:null;
}
function minsOf(P){
 let t=0,m;if(/ полчаса /.test(P))t+=30;
 if((m=P.match(/ (?:(\d+(?:\.\d+)?) )?час(?:а|ов|ик)? /)))t+=(m[1]?+m[1]:1)*60;
 if((m=P.match(/ (\d+) мин\S* /)))t+=+m[1];
 return t?Math.round(t):null;
}
function clockOf(P){
 const m=P.match(/ (?:в|к) (\d{1,2})(?::(\d\d))?(?: час\S*)?(?: (утра|вечера|дня))? /);if(!m)return null;
 let hh=+m[1];if(m[3]&&m[3]!=='утра'&&hh<12)hh+=12;
 return hh>23?null:pad(hh)+':'+(m[2]||'00');
}
/* «вместо А поставь Б», «поставь Б вместо А», «замени А на Б» → программы */
function swapOf(s,ctx){
 let a,b,i=s.indexOf(' вместо ');
 if(i>=0){const head=s.slice(0,i),tail=s.slice(i+8),v=tail.match(/^(.*?) (?:поставь|сделай|будет|пусть будет|пусть|хочу) (.*)$/);if(v){a=v[1];b=v[2];}else{a=tail;b=head;}}
 else{i=s.lastIndexOf(' на ');a=s.slice(0,i);b=s.slice(i+4);}
 return {fromId:tpl(ctx,a),toId:tpl(ctx,b)};
}

(root.HappySportBotCommandsMore=root.HappySportBotCommandsMore||[]).push(function(text,ctx,h){
 ctx=ctx||{};
 const raw=String(text||''),s=norm(raw,h);if(!s)return null;
 const P=' '+s+' ',d=when(P),D={rel:d.rel,weekday:d.weekday,day:d.day},T=tpl(ctx,s),has=re=>re.test(P),A=(kind,o)=>({kind,...o});
 let m;
 /* часовой пояс */
 if(has(/ часов\S* пояс\S* /)){
  const iana=raw.match(/[A-Za-z]+\/[A-Za-z_]+/),z=ZONES.find(x=>new RegExp(' (?:'+x[0]+')\\S* ').test(P));
  return A('s8_schedZone',{zone:iana?iana[0]:z?z[1]:null,templateId:T});
 }
 /* замеры: удалить, восстановить, масштаб силуэта */
 if(has(/ замер\S* /)&&!/\d+(?:\.\d+)? (?:см|кг)/.test(s)){
  if(has(/ (восстанов\S*|верни|вернуть) /))return A('s8_measureRestore',D);
  if(has(/ (удали|удалить|убери|сотри|стереть) /))return A('s8_measureDelete',D);
 }
 if(has(/ (разниц\S*|силуэт\S*) /)){
  const one=has(/ (1 к 1|1:1|один к одному|натуральн\S*|как есть|мельче|обычн\S*|без усилени\S*) /),big=has(/ (крупн\S*|усил\S*|увелич\S*|заметн\S*|3 раза|х3|x3) /)||raw.includes('×3');
  if(one||big)return A('s8_silhouetteScale',{scale:one?1:3});
 }
 /* запись тренировки: пульс, круги таймера, сортировка истории */
 if(has(/ пульс\S* /)&&has(/ (какой|какая|покажи|показать|средн\S*|график\S*|был|открой) /)&&!has(/ (включи|выключи|демо) /))return A('s8_pulse',D);
 if(has(/ (круг\S*|отсечк\S*) /)&&has(/ (тренировк\S*|запис\S*) /)&&has(/ (покажи|показать|открой|разверни|результат\S*|какие) /))return A('s8_timerResults',D);
 if(has(/ (отсортир\S*|сортир\S*|упорядоч\S*) /)){
  const mode=has(/ (результат\S*|рекорд\S*) /)?'best':has(/ (длительност\S*|времени|время) /)?'duration':has(/ (дате|дата|датам|дням) /)?'date':null;
  if(mode)return A('s8_historySort',{exerciseId:h.exerciseIn(s)||null,mode});
 }
 /* календарь и «поделиться» */
 const sched=has(/ (расписани\S*|план|планом|планами) /),share=has(/ (поделись|поделиться|отправ\S*|перешли|скинь) /);
 if(sched&&has(/ (выгруз\S*|экспорт\S*|скачай|скачать|файл\S*) /))return A('s8_calendar',{templateId:T});
 if(sched&&share)return A('s8_shareSchedule',{templateId:T});
 const per=has(/ (сегодня\S*|день) /)?'today':has(/ недел\S* /)?'week':has(/ месяц\S* /)?'month':null;
 if(share&&has(/ трениров\S* /)&&!has(/ тренировк(ой|у) /)&&per)return A('s8_sharePeriod',{per});
 /* пропущенное и перенесённое: занятия, а не таблетка и не завтрак («пропустил таблетку, что делать», 25.12.2026) */
 if(has(/ (пропустил\S*|пропущен\S*|пропуск\S*|перенесенн\S*) /)&&has(/ (что|какие|какое|покажи|открой|сколько|были) /)&&!has(/ (отметь|пометь) /)&&(!has(/ (таблет|лекарств|антибиотик|препарат|укол|капсул|витамин|доз[уы]|завтрак|обед|ужин|перекус)\S* /)||has(/ (трениров|заняти)\S* /)))
  return A('s8_missed',{per,which:has(/ перенес/)?(has(/ пропу/)?'all':'moved'):'skipped'});
 /* удалить запись тренировки */
 const del=has(/ (удали|удалить|сотри|стереть|убери) /);
 if(del&&has(/ тренировк\S* /)&&!has(/ (заняти\S*|расписани\S*|программ\S*|упражнени\S*|из тренировк\S*) /)&&((dated(d)&&d.rel!==1&&d.rel!==2)||has(/ (последн\S*|эту) /))){
  // «удали второй подход жима во вчерашней тренировке», «убери жим из вчерашней» — не вся запись (аудит 22.12.2026)
  if(has(/ (подход\S*|сет\S*|повтор\S*) /)||(h.options?.(s)||[]).length)return h.pastSet?h.pastSet(s,P):null;
  return A('s8_deleteWorkout',D);
 }
 // «удали вчерашнюю пробежку» — запись с этим занятием
 if(del&&dated(d)&&d.rel<0&&!has(/ (заняти\S*|расписани\S*|программ\S*|подход\S*|сет\S*|замер\S*|вес|заметк\S*|отметк\S*) /)&&!/\d/.test(s)){
  const ids=h.options?.(s)||[];if(ids.length)return A('s8_deleteWorkout',{...D,exerciseIds:ids});
 }
 /* создать тренировку и сразу запланировать */
 if((m=s.match(/^(?:создай|создать|заведи|сделай) (?:мне )?(?:нов\S+ )?тренировк\S* (.*)$/))&&dated(d)){
  const title=(raw.match(/[«"“„]([^»"”]+)[»"”]/)||[])[1]||(' '+m[1]+' ').split(/ (?:и|на|в|во|завтра\S*|послезавтра\S*|сегодня\S*) /)[0].trim();
  return A('s8_createAndPlan',{title:title||null,...D,time:clockOf(P)});
 }
 if(has(/ (привяж\S*|свяж\S*|прикреп\S*) /)&&has(/ (заняти\S*|расписани\S*) /))return A('s8_linkWorkout',{...D,partial:has(/ частичн\S* /),templateId:T});
 /* занятие расписания */
 const occ=has(/ заняти\S* /);
 if(occ&&has(/ (отметь|пометь|считай|сделай) /)){
  const st=has(/ пропу\S* /)?'skipped':has(/ частичн\S* /)?'partial':has(/ (выполнен\S*|сделан\S*) /)?'completed':has(/ (по плану|запланирован\S*) /)?'planned':null;
  if(st)return A('s8_occStatus',{status:st,...D,templateId:T});
 }
 if(occ&&has(/ (сделал\S*|выполнил\S*|факт\S*|запись) /)&&has(/ (покажи|показать|открой|что) /))return A('s8_occFact',{...D,templateId:T});
 if(has(/ (верни|вернуть|восстанов\S*) /)&&(occ||(has(/ (отмененн\S*|перенесенн\S*) /)&&has(/ тренировк\S* /))))
  return A('s8_occRestore',{which:has(/ перенес/)?'moved':has(/ отмен/)?'cancelled':'any',...D,templateId:T});
 if(has(/ местами /)&&(occ||has(/ тренировки /)))return A('s8_occSwap',D);
 if(dated(d)&&((has(/ вместо /)&&has(/ (поставь|сделай|будет|пусть|хочу) /))||(/^(?:замени|поменяй) /.test(s)&&has(/ на /)))){
  const r=swapOf(s,ctx);if(r.fromId||r.toId)return A('s8_occReplace',{...r,...D});
 }
 /* серия: повтор и дата окончания */
 if(has(/ повтор\S* /)&&!/\d/.test(s)&&(d.weekday||has(/ (недел\S*|сери\S*|расписани\S*|заняти\S*) /))){
  if(has(/ (убери|убрать|отмени|выключи|удали|сними) /))return A('s8_weeklyRepeat',{on:false,weekday:d.weekday,templateId:T});
  if(has(/ (верни|вернуть|включи|восстанов\S*) /))return A('s8_weeklyRepeat',{on:true,weekday:d.weekday,templateId:T});
 }
 if(has(/ (повтор\S*|сери\S*|расписани\S*) /)){
  const U=o=>A('s8_schedUntil',{clear:false,day:null,monthEnd:null,...o,templateId:T});
  if(has(/ (бессрочн\S*|без даты окончания|без конца|без окончания) /))return U({clear:true});
  if((m=P.match(new RegExp(' до конца (месяца|года|'+MONTHS.join('|')+')\\S* '))))
   return m[1]==='года'?U({day:'12-31'}):U({monthEnd:m[1]==='месяца'?0:MONTHS.findIndex(x=>new RegExp('^'+x).test(m[1]))+1});
  if(has(/ до /)&&d.day)return U({day:d.day});
 }
 if(occ&&del)return A('s8_occDelete',{...D,templateId:T});
 if((has(/ (открой|покажи|показать|перейди) /)&&has(/ расписани\S* /)&&!dated(d)&&!has(/ на главн\S* /)&&(T||has(/ сери\S* /)))||has(/ (измени|изменить|поменяй) (всю )?сери\S* /))return A('s8_openSeries',{templateId:T});
 /* длительность и конец занятия */
 const mins=minsOf(P),end=P.match(/ (?:до|конец в|закончится в|заканчивается в) (\d{1,2}):(\d\d) /);
 if(occ&&(mins||end)&&!has(/ напомин\S* /)&&!has(/ (перенес\S*|запланир\S*|назнач\S*|начал\S*|закончил\S*) /))return A('s8_schedDuration',{minutes:mins,end:end?pad(end[1])+':'+end[2]:null,templateId:T});
 /* журнал */
 const show=has(/ (покажи|показать|открой|выведи|оставь) /),kind=has(/ (зал\S*|тренажерн\S*) /)?'gym':has(/ (мор\S*|плавани\S*) /)?'sea':has(/ турник\S* /)?'bars':null;
 if(has(/ трениров\S* /)&&show&&!dated(d)&&!/\d/.test(s)){
  if(kind)return A('s8_journalFilter',{filter:kind});
  if(has(/ все тренировки /))return A('s8_journalFilter',{filter:'all'});
 }
 if((show||has(/ журнал\S* /))&&has(/ (трениров\S*|журнал\S*) /)&&per&&has(/ за /))return A('s8_journalPeriod',{per});
 if(/^(?:(?:открой|покажи|перейди в|зайди в) )?(?:журнал(?: тренировок)?|историю тренировок)$/.test(s))return A('s8_openJournal',{});
 return null;
});
})(typeof window!=='undefined'?window:globalThis);
