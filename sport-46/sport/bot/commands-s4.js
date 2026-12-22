/* Amurio Sport · бот, пачка S4 (решение Астамура 19.12.2026): распознавание команд расписания и журнала.
   Только правила. Вызывается из bot/parse.js после bot/commands-ru.js (если тот вернул null).
   Возвращает {kind:'s4_…'} или null; ничего не записывает. Выполнение — src/bot-extra-s4.js.
   День в действии: relative ('today','tomorrow','aftertomorrow','yesterday','beforeyesterday'), weekday 1–7, day 'ММ-ДД'.
   — Claude · 19.12.2026 */
(function(root){
'use strict';
const WEEK=['понедельни[кч]','вторни[кч]','сред[ауые]','четверг','пятни[цч]','суббот','воскрес(?:ень|н)'];   // и «пятничную тренировку»
const MONTHS=['январ','феврал','март','апрел','ма[яй]','июн','июл','август','сентябр','октябр','ноябр','декабр'];
const DATE=new RegExp(' (\\d{1,2}) (?:числа )?('+MONTHS.join('|')+')\\S*(?= )');
const ORD=['перв','втор','трет','четверт','пят','шест','седьм','восьм','девят','десят'];
const DROP=/^(?:тренировк|заняти|расписани|кажд|напомин|заметк)/;
const pad=n=>String(n).padStart(2,'0');
/* нормализация как в commands-ru.js: «19:00» остаётся временем, числа словами — через h.tokenize */
function norm(text,h){
 const s=String(text||'').toLowerCase().replaceAll('ё','е').replace(/[^а-яa-z0-9.:\s]/g,' ').replace(/\.(?!\d)|(?<!\d)\./g,' ')
  .replace(/:(?!\d)|(?<!\d):/g,' ').replace(/\s+/g,' ').trim();
 return s?h.textOf(h.tokenize(s)):'';
}
/* день из куска фразы (кусок обрамлён пробелами) */
function when(P){
 const d=P.match(DATE),wd=WEEK.findIndex(w=>new RegExp(' '+w+'\\S* ').test(P))+1||null;
 return {relative:/ послезавтра/.test(P)?'aftertomorrow':/ позавчера/.test(P)?'beforeyesterday':/ завтра/.test(P)?'tomorrow':/ вчера/.test(P)?'yesterday':/ сегодня/.test(P)?'today':null,
  weekday:wd,day:d?pad(MONTHS.findIndex(x=>new RegExp('^'+x).test(d[2]))+1)+'-'+pad(d[1]):null};
}
/* все времена дня во фразе по порядку: «в 11», «на 20:00», «с 18:00 до 19:30», «в 7 утра» */
function times(P){
 const out=[],re=/ (?:(?:в|во|на|к|до|с|со) )?(\d{1,2}):([0-5]\d)(?= )| (?:в|во|на|к|до|с|со) (\d{1,2})(?: час\S*)?(?: (утра|вечера|дня|ночи))?(?= )(?! (?:мин|сек|кг|раз|подход|повтор|сет))/g;
 let m;P=P.replace(DATE,' ');
 while((m=re.exec(P))){let hh=+(m[1]??m[3]);if(/вечера|дня/.test(m[4]||'')&&hh<12)hh+=12;if(m[4]==='ночи'&&hh===12)hh=0;if(hh<24)out.push(pad(hh)+':'+pad(+(m[2]||0)));}
 return out;
}
function alike(a,b){
 if(a===b)return true;
 let p=0;while(p<a.length&&p<b.length&&a[p]===b[p])p++;
 return p>=3&&p>=Math.min(a.length,b.length)-1;
}
/* своя программа, слова названия которой есть во фразе; из нескольких — с наибольшим совпадением */
function program(P,ctx){
 const words=P.trim().split(' ').filter(w=>w.length>2&&!DROP.test(w));let best=null;
 for(const p of ctx.programs||[]){
  const t=String(p.title||'').toLowerCase().replaceAll('ё','е').split(/[^а-яa-z0-9]+/).filter(w=>w.length>2);
  const n=t.filter(x=>words.some(w=>alike(w,x))).length;if(!n)continue;
  const score=n*10+n/t.length;if(!best||score>best.score)best={score,id:p.id,title:p.title};
 }
 return {templateId:best?best.id:null,program:best?best.title:null};
}
/* номер подхода: «третий подход», «подход 2», «последний подход» */
function setNo(P){
 let m=P.match(new RegExp(' ('+ORD.join('|')+')\\S* (?:подход|сет)'));if(m)return ORD.indexOf(m[1])+1;
 if((m=P.match(/ (\d{1,2}) (?:й |ий |ой )?(?:подход|сет)/))||(m=P.match(/ (?:подход|сет)\S* (?:номер )?(\d{1,2}) /)))return +m[1];
 return / последн\S* (?:подход|сет)/.test(P)?'last':null;
}

/* удаление подхода или упражнения из прошлой записи — для пачки S8, где фраза про «вчерашнюю тренировку» (аудит 22.12.2026) */
root.HappySportBotPastSet=function(s,P,h){
 const W=when(P),ids=h.options(s),set=setNo(P);
 return {kind:'s4_fixSet',exerciseId:ids.length===1?ids[0]:null,...(ids.length?{exerciseIds:ids}:{}),set,remove:true,...(set==null&&!/ (?:подход|сет)/.test(P)?{all:true}:{}),...W};
};
(root.HappySportBotCommandsMore=root.HappySportBotCommandsMore||[]).push(function(text,ctx,h){
 ctx=ctx||{};
 const s=norm(text,h);if(!s)return null;
 const P=' '+s+' ',raw=String(text||'').trim(),W=when(P);
 const sched=/ расписани/.test(P),train=/ (тренировк|заняти)/.test(P),entry=/ запис/.test(P);
 const past=/^(today|yesterday|beforeyesterday)$/.test(W.relative||''),future=/^(tomorrow|aftertomorrow)$/.test(W.relative||'')||!!W.weekday;
 const last=/ (последн|прошл|крайн)/.test(P),next=/ (ближайш|следующ)/.test(P);
 const recm=/ (вчерашн|позавчерашн|сегодняшн|последн|прошл)| запис| вчера| позавчера/.test(P);
 const prog=()=>program(P,ctx);

 /* заметка: к занятию из расписания или к записи тренировки */
 if(/ заметк/.test(P)){
  const c=raw.search(/:(?!\d)|—/);let head,note;
  if(c>0){head=raw.slice(0,c);note=raw.slice(c+1).trim();}
  else{const m=raw.match(/^(.*?(?:заняти|тренировк)\S*)\s+(.+)$/i);if(!m)return null;head=m[1];note=m[2].trim();}
  const H=' '+norm(head,h)+' ',w=when(H),wl=/ (последн|прошл)/.test(H);
  const rec=/^(today|yesterday|beforeyesterday)$/.test(w.relative||'')||wl||(!w.relative&&!w.weekday&&!w.day&&!/ (заняти|ближайш|следующ)/.test(H));
  return rec?{kind:'s4_editRecord',field:'note',value:note,...w,last:wl}:{kind:'s4_note',note,...w,...program(H,ctx)};
 }
 /* поделиться тренировкой */
 if(/ (поделись|поделиться|поделимся|расшарь|отправь|скинь|перешли) /.test(P)&&!sched&&(train||entry))return {kind:'s4_share',...W,last};
 /* подходы в старой записи: «во вчерашнем жиме третий подход был 85» */
 if(/ (подход|сет)/.test(P)&&!sched&&(/ (вчера|позавчера|сегодняшн|прошл)/.test(P)||W.day||entry)&&/ (был|было|исправ\S*|поправ\S*|измени|убери|убрать|удали|удалить|вычеркни) /.test(P)){
  const id=h.exerciseIn(s),remove=/ (убери|убрать|удали|удалить|вычеркни) /.test(P),ids=h.options?.(s)||[];
  if(id||ids.length||remove)return {kind:'s4_fixSet',exerciseId:id,...(ids.length?{exerciseIds:ids}:{}),set:setNo(P),remove,...W};
 }
 /* правка записи: название, дата, время */
 if(!sched&&(train||entry)){
  if(/ (переименуй|переименовать|переименуем|назови|назвать) /.test(P)){
   const q=raw.match(/[«"“„]([^»"”“]+)[»"”“]/);let v=q?q[1]:null;
   if(!v){const m=/переимен/i.test(raw)?raw.match(/^.*\sв\s+(.+)$/i):raw.match(/(?:тренировк|запис)\S*\s+(.+)$/i);v=m?m[1]:null;}
   return {kind:'s4_editRecord',field:'title',value:v?v.trim().replace(/[.!?]+$/,''):null,...W,last};
  }
  if(/ дат[уаые] /.test(P)){
   const i=P.lastIndexOf(' на ');if(i<0)return null;
   const a=when(P.slice(0,i)+' '),b=when(P.slice(i+3));
   if(!(b.relative||b.weekday||b.day))return null;
   return {kind:'s4_editRecord',field:'date',...a,last,toRelative:b.relative,toWeekday:b.weekday,toDay:b.day};
  }
  if(/ врем/.test(P)&&recm){
   const t=times(P);if(!t.length)return null;
   const onlyEnd=t.length===1&&/ до \d/.test(P);
   return {kind:'s4_editRecord',field:'time',start:onlyEnd?null:t[0],end:onlyEnd?t[0]:t[1]||null,...W,last};
  }
 }
 /* открыть запись тренировки */
 if(/ (покажи|показать|открой|открыть|посмотреть|глянь) /.test(P)&&(train||entry)&&!sched&&!next&&(past||W.day||last||/ (запис|журнал)/.test(P)))
  return {kind:'s4_openRecord',...W,last};
 /* динамика упражнения */
 if(/ (динамик|прогресс|график)/.test(P)&&!sched&&!/\d/.test(s)){
  const list=(ctx.active&&ctx.active.exercises)||[],cur=list[list.length-1];
  return {kind:'s4_dynamics',exerciseId:h.exerciseIn(s)||(cur&&cur.id)||null};
 }
 /* убрать тренировку из расписания */
 if(sched&&/ (убери|убрать|удали|удалить|сними|снять|очисти|отключи) /.test(P)&&!/ (заняти|напоминани)/.test(P))return {kind:'s4_unschedule',...prog()};
 /* отменить занятие */
 if(/ (отмени|отменить|отменяй|отменяем) /.test(P)&&!/ (вчера|позавчера)/.test(P)&&(/ заняти/.test(P)||(train&&(future||W.relative==='today'||W.day||next))))
  return {kind:'s4_cancel',...W,...prog()};
 /* напоминание */
 if(/ (напомни|напоминай|напоминать|напомнить|напоминани\S*) /.test(P)){
  const m=P.match(/ за (\d+) (мин|час)/);
  const min=/ не напомина| без напоминани| (убери|выключи|отключи|сними) напоминани/.test(P)?-1:/ в начале| вовремя/.test(P)?0:m?m[1]*(m[2]==='час'?60:1)
   :/ за час/.test(P)?60:/ за полчаса/.test(P)?30:/ за (день|сутки)/.test(P)?1440:null;
  if(min==null&&!train&&!/ напоминани/.test(P))return null;
  return {kind:'s4_reminder',minutes:min,...prog()};
 }
 /* повтор по дням недели */
 if(/ (кажд\S*|еженедельно|ежедневно) | по (будням|выходным|\S+(?:ам|ям)) /.test(P)&&!/ (подход\S*|кг|раз|повтор\S*) /.test(P)){
  const days=/ ежедневно | кажд\S* день /.test(P)?[1,2,3,4,5,6,0]:/ по будням /.test(P)?[1,2,3,4,5]:/ по выходным /.test(P)?[6,0]
   :WEEK.map((w,i)=>new RegExp(' '+w+'\\S* ').test(P)?(i+1)%7:-1).filter(n=>n>=0);
  if(days.length)return {kind:'s4_repeat',days,time:times(P)[0]||null,...prog()};
 }
 /* перенести или изменить время любого занятия: «с пятницы на субботу в 11» */
 if((train||prog().templateId)&&!recm&&(/ (переставь|переставить|перекинь|перенес\S*|перенос\S*|передвин\S*|сдвин\S*) /.test(P)||(/ (измени|изменить|поменяй|смени) /.test(P)&&/ врем/.test(P)))){
  const i=P.lastIndexOf(' на '),a=when(i<0?P:P.slice(0,i)+' '),b=i<0?{}:when(P.slice(i+3)),t=times(P);
  if(!(b.relative||b.weekday||b.day||t.length))return null;
  return {kind:'s4_move',...a,toRelative:b.relative||null,toWeekday:b.weekday||null,toDay:b.day||null,time:t.pop()||null,...prog()};
 }
 /* посмотреть расписание */
 if(sched||(train&&(next||(/ (когда|какие|какая|какое|что|покажи|есть ли) /.test(P)&&(future||W.relative==='today'||W.day||/ недел/.test(P))))))
  return {kind:'s4_schedule',range:/ недел/.test(P)?'week':(W.relative||W.weekday||W.day)?'day':/ (ближайш|следующ|когда)/.test(P)?'next':'all',...W};
 return null;
});
})(typeof window!=='undefined'?window:globalThis);
