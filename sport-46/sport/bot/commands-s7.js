/* Amurio Sport · бот, пачка S7: распознавание команд — свои тренировки (открыть, найти, переименовать, значок, убрать и
   переставить упражнение, перерывы и цель в плане, правка, удалить, порядок на главной, рекомендуемые), дневник
   (день, кольцо энергии) и счётчики (создать, убрать, время нажатия). Только правила, только {kind:'s7_…'} или null.
   Программа ищется по словам названия: все слова названия есть во фразе (или в кавычках) — она; иначе по части слов.
   Дата — плоскими полями ago / weekday / day, как в пачке S5. Команды про состав программы требуют слова «программа».
   Claude · 19.12.2026 */
(function(root){
'use strict';
const WEEK=['понедельник','вторник','сред[ауые]','четверг','пятниц','суббот','воскресень'];
const MONTHS=['январ','феврал','март','апрел','ма[яй]','июн','июл','август','сентябр','октябр','ноябр','декабр'];
const SMALL=new Set(['и','на','в','во','с','со','для','по','к','из','у']);
const ORD=[['перв',0],['втор',1],['трет',2],['четверт',3],['пят',4],['последн',-1]];
const TAP_DROP=/^(?:последн\S*|был\S*|в|на|у|по|нажати\S*|врем\S*|поправь|исправь|поставь|измени|счетчик\S*|выпил\S*|съел\S*)$/;
const FIND_DROP=/^(?:найди|найти|поищи|ищи|подбери|мне|мою|мои|моих|свою|среди|тренировк\S*|программ\S*|на|для|с|со|в|по)$/;
const COPY_DROP=/^(?:добав\S*|скопир\S*|копируй|забери|возьми|эту|эта|рекомендуем\S*|тренировк\S*|программ\S*|в|к|мои|свои|себе|моим)$/;
const pad=n=>String(n).padStart(2,'0'),D=o=>({ago:null,weekday:null,day:null,...o});
const low=t=>String(t||'').toLowerCase().replaceAll('ё','е').replace(/(\d),(\d)/g,'$1.$2').replace(/[^а-яa-z0-9.:\s]/g,' ')
 .replace(/\.(?!\d)|(?<!\d)\./g,' ').replace(/:(?!\d)|(?<!\d):/g,' ').replace(/(^| )полтор\S*/g,(m,a)=>a+'1.5').replace(/\s+/g,' ').trim();
const quotes=raw=>[...String(raw||'').matchAll(/[«"“„]([^«»"“”„]+)[»"”]/g)].map(m=>m[1].trim()).filter(Boolean);
const tw=t=>low(t).split(' ').filter(w=>w&&!SMALL.has(w));
function alike(a,b){
 if(a===b)return true;if(a.length<3||b.length<3)return false;
 let p=0;while(p<a.length&&p<b.length&&a[p]===b[p])p++;
 return p>=3&&p>=Math.min(a.length,b.length)-1;
}
/* программа по словам фразы: сначала те, чьё название названо целиком (длиннее — точнее), потом по части слов */
function prog(ctx,words){
 const full=[],part=[];
 for(const p of ctx.programs||[]){
  const t=tw(p.title);if(!t.length)continue;
  const n=t.filter(x=>words.some(w=>alike(w,x))).length;
  if(n===t.length)full.push([p,n]);else if(n)part.push([p,n]);
 }
 const src=full.length?full:part,max=Math.max(0,...src.map(x=>x[1])),list=src.filter(x=>x[1]===max).map(x=>x[0]);
 return {templateId:list.length===1?list[0].id:null,options:list.length>1?list.map(p=>p.id):[],titles:list.flatMap(p=>tw(p.title))};
}
const T=g=>({templateId:g.templateId,options:g.options});
/* упражнение во фразе без слов «программа» и слов названия программы */
const exIn=(s,titles,h)=>h.exerciseIn(s.split(' ').filter(w=>!/^(?:программ|шаблон)/.test(w)&&!titles.some(t=>alike(w,t))).join(' '))||null;
function when(P){
 let m;
 if(/ позавчера\S* /.test(P))return D({ago:2});
 if(/ вчера\S* /.test(P))return D({ago:1});
 if(/ сегодня\S* /.test(P))return D({ago:0});
 if((m=P.match(/ (?:(\d+) )?(дн\S*|день|недел\S*) назад /)))return D({ago:(+m[1]||1)*(/^нед/.test(m[2])?7:1)});
 if((m=P.match(new RegExp(' (\\d{1,2}) ('+MONTHS.join('|')+')\\S* '))))return D({day:pad(MONTHS.findIndex(x=>new RegExp('^'+x).test(m[2]))+1)+'-'+pad(m[1])});
 const wd=WEEK.findIndex(w=>new RegExp(' '+w+'\\S* ').test(P))+1;
 return wd?D({weekday:wd}):null;
}
/* секунды: «2:30», «2 минуты», «час 30 минут», «90 секунд», «полчаса» */
function secs(s){
 const c=s.match(/(?:^| )(\d+):(\d\d)(?= |$)/);if(c)return c[1]*60+ +c[2];
 let t=/(?:^| )полчаса(?= |$)/.test(s)?1800:/(?:^| )полминуты(?= |$)/.test(s)?30:0;
 for(const m of s.matchAll(/(\d+(?:\.\d+)?) ?(час\S*|ч|мин\S*|м|сек\S*|с)(?= |$)/g))t+=m[1]*(/^ч/.test(m[2])?3600:/^м/.test(m[2])?60:1);
 return t>0?Math.round(t):null;
}
/* дистанция в метрах; голое «м» — метры только от 100 («30 м» — минуты) */
function dist(s){
 const m=s.match(/(\d+(?:\.\d+)?) ?(км|километр\S*|метр\S*|м)(?= |$)/);if(!m||(m[2]==='м'&&+m[1]<100))return null;
 return {m:Math.round(m[1]*(/^к/.test(m[2])?1000:1)),rest:s.replace(m[0],' ')};
}
/* место: 0…4, -1 — последним, 'up' / 'down' — на одно выше или ниже */
function place(L){
 for(const [w,n] of ORD)if(new RegExp(' '+w+'(?:ым|ой|ое|ую|ая|ый|ьим|ьей|ью|им|ей|юю|яя|ий) ').test(L))return n;
 if(/ (в начало|наверх|в самый верх) /.test(L))return 0;
 if(/ (в конец|в самый низ) /.test(L))return -1;
 return / (выше|раньше|вверх) /.test(L)?'up':/ (ниже|позже|вниз) /.test(L)?'down':null;
}

/* ---------- счётчики ---------- */
function counters(raw,s,P,q){
 if(/ счетчик\S* /.test(P)){
  if(/^(?:создай|создать|заведи|завести|добавь|сделай) (?:мне )?(?:нов\S* |сво\S* )?счетчик/.test(s)){
   const name=q[0]||(raw.match(/сч[её]тчик\S*\s+([^,]+?)(?=\s*,|\s+порци|\s+по\s+\d|\s*$)/i)||[])[1]||'';
   const tail=q[0]?raw.slice(raw.indexOf(q[0])+q[0].length):raw;
   const unit=(tail.match(/(?:^|[\s,»"”])(?:порци[яиюей]+|по)\s+(.+?)\s*$/i)||[])[1]||'';
   return {kind:'s7_counterCreate',name:name.trim()||null,unit:unit.replace(/[»"”.!]+$/,'').trim()||null};
  }
  if(/ (убери|убрать|удали|удалить|сотри|спрячь) /.test(P)&&!/\d/.test(s))
   return {kind:'s7_counterRemove',query:q[0]?low(q[0]):s.replace(/^.*?счетчик\S* ?/,'')||null};
 }
 const tm=P.match(/ (?:в|на) (\d{1,2})[:.](\d\d) /)||P.match(/ (\d{1,2}):(\d\d) /);
 if(tm&&+tm[1]<24&&+tm[2]<60&&/ последн\S* /.test(P)&&(q.length||/ (нажати\S*|стакан\S*|порци\S*|счетчик\S*|чашк\S*|кружк\S*|таблетк\S*|глот\S*) /.test(P)))
  return {kind:'s7_tapTime',time:pad(tm[1])+':'+tm[2],query:q[0]?low(q[0]):s.split(' ').filter(w=>!/^\d/.test(w)&&!TAP_DROP.test(w)).join(' ')||null};
 return null;
}
/* ---------- дневник ---------- */
function diary(P){
 if(!/ дневник\S* /.test(P))return null;
 const d=when(P);return d?{kind:'s7_diaryDay',...d}:null;
}
function energy(P){
 if(!/ (энерги\S*|кольц\S*) /.test(P))return null;
 const view=/ баланс\S* /.test(P)?'balance':/ (съеден\S*|съел\S*|питани\S*) /.test(P)?'eat':/ (потрач\S*|расход\S*|сожж\S*|трат\S*) /.test(P)?'spent'
  :/ (переключи|смени|следующ\S*|друг\S*) /.test(P)?'next':null;
 return view?{kind:'s7_energyView',view}:null;
}
/* ---------- рекомендуемые и поиск ---------- */
function recommended(s,P){
 if(/\d/.test(s))return null;
 if(/ парн\S* (тренировк\S*|программ\S*) /.test(P))return {kind:'s7_openPair'};
 if(/ (добав\S*|скопир\S*|копируй|забери|возьми) /.test(P)&&/ (тренировк\S*|программ\S*) (?:\S+ )*?(?:в|к) (мои|свои|себе|моим) /.test(P))
  return {kind:'s7_copyRecommended',query:s.split(' ').filter(w=>!COPY_DROP.test(w)).join(' ')||null};
 return null;
}
function findWorkout(s,P){
 if(/\d/.test(s)||!/^(?:найди|найти|поищи|ищи|подбери) /.test(s+' ')||!/ (тренировк\S*|программ\S*) /.test(P))return null;
 return {kind:'s7_findProgram',query:s.split(' ').filter(w=>!FIND_DROP.test(w)).join(' ')||null};
}
/* ---------- свои программы ---------- */
function program(raw,s,P,L,q,ctx,h){
 const pl=place(L),words=q[0]?tw(q[0]):s.split(' ');
 if(/ (на главн\S*|главн\S* экран\S*) /.test(P)&&pl!=null)return {kind:'s7_homeOrder',...T(prog(ctx,words)),place:pl};
 if(!/ (программ\S*|шаблон\S*) /.test(P))return null;
 if(/ (переименуй|переименовать|назови|назвать) /.test(P)){
  const m=raw.match(/^(.*?)\s+(?:в|на)\s+[«"“„]?(.+?)[»"”.!\s]*$/i);let title=null,head=raw;
  if(q.length>1){title=q[q.length-1];head=q[0];}
  else if(m){title=m[2];head=quotes(m[1])[0]||m[1];}
  else if(q.length){title=q[0];head=raw.replace(q[0],' ');}
  return {kind:'s7_renameProgram',...T(prog(ctx,tw(head))),title:title?title.trim().slice(0,100):null};
 }
 const g=prog(ctx,words),t=T(g),ex=exIn(s,g.titles,h),num=/\d/.test(s);
 if(/ (отмени|отменить|откати|верни|вернуть|сбрось) /.test(P)&&/ (правк\S*|изменени\S*|как был\S*) /.test(P))return {kind:'s7_cancelEdits',...t};
 if(/ правк\S* /.test(P)&&/ (готов\S*|закончи\S*|заверши\S*|закрой|хватит|выйди) /.test(P))return {kind:'s7_editDone',...t};
 if(/ (значок|значка|значком|иконк\S*|картинк\S*) /.test(P)){
  const tail=s.replace(/^.*?(?:значок|значка|значком|иконк\S*|картинк\S*) ?/,'').split(' ')
   .filter(w=>w&&!SMALL.has(w)&&!/^(?:программ|шаблон)/.test(w)&&!g.titles.some(x=>alike(w,x)));
  return {kind:'s7_programIcon',...t,query:tail.join(' ')||null};
 }
 if(pl!=null&&ex)return {kind:'s7_planOrder',...t,exerciseId:ex,place:pl};
 const d=dist(s),sec=secs(d?d.rest:s);
 if(/ (отдых\S*|отдох\S*|перерыв\S*|пауз\S*) /.test(P)){
  const rm=/ (убери|убрать|удали|без|сними) /.test(P);
  return rm||(sec&&sec<=3600)?{kind:'s7_planRest',...t,exerciseId:ex,seconds:rm?0:sec}:null;
 }
 if(ex&&(/ (цель\S*|на время|по времени) /.test(P)||d))
  return {kind:'s7_planGoal',...t,exerciseId:ex,seconds:sec,distance:d?d.m:null,timed:!/ (выключи|отключи|без|не) /.test(P)};
 if(num)return null;
 if(/ (убери|убрать|удали|удалить|выкинь|исключи|вычеркни|сотри) /.test(P))
  return ex||/ из (программ|шаблон)/.test(P)?{kind:'s7_planRemove',...t,exerciseId:ex}:{kind:'s7_deleteProgram',...t};
 const look=/ (открой|покажи|посмотр\S*) /.test(P);
 if(look&&ex)return {kind:'s7_openExercise',...t,exerciseId:ex};
 if(/ (редактир\S*|измени|изменить|правк\S*|правь) /.test(P))return {kind:'s7_editProgram',...t};
 return look||/ карточк\S* /.test(P)?{kind:'s7_openProgram',...t}:null;
}

(root.HappySportBotCommandsMore=root.HappySportBotCommandsMore||[]).push(function(text,ctx,h){
 ctx=ctx||{};
 const raw=String(text||''),L0=low(raw);if(!L0)return null;
 const s=h.textOf(h.tokenize(L0));if(!s)return null;
 const P=' '+s+' ',L=' '+L0+' ',q=quotes(raw);
 return counters(raw,s,P,q)||diary(P)||energy(P)||recommended(s,P)||findWorkout(s,P)||program(raw,s,P,L,q,ctx,h)||null;
});
})(typeof window!=='undefined'?window:globalThis);
