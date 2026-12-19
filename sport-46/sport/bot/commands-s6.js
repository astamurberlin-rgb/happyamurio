/* Amurio Sport · бот, пачка S6: распознавание команд (вернуться к тренировке, выполнение, название тренировки, черновик,
   название строки, перерыв: отметить / сбросить / убрать / от нуля, заметка: закрепить / удалить, настройки и показатели
   упражнения, рукоять, автопереход, свернуть упражнения, отдельный таймер и таймер упражнения). Только правила, {kind:'s6_…'} или null.
   Важно: commands-ru.js забирает любую фразу со словами «таймер», «секундомер» (и «удали заметку к жиму» — как «убери жим»),
   поэтому распознавание S6 ставится ещё и перед ним (hook): своё — действие, чужое — прежний разбор без изменений.
   Claude · 19.12.2026 */
(function(root){
'use strict';
const ORD={перв:1,втор:2,трет:3,четверт:4,пят:5,шест:6};
const ROW='(?:подход|круг|строк|сет)';
const T=/ (таймер\S*|секундомер\S*) /;
/* показатель: [ключ, слова после «считай/записывай», слова после «включи/выключи»] */
const METRIC=[['seconds',/ (на время|по времени) /,/ (на время|по времени) /],['distance',/ (на дистанци\S*|дистанци\S*|расстояни\S*) /,/ на дистанци\S* /],
 ['weight',/ (с весом|без веса|вес) /,/ (с весом|без веса) /],['reps',/ (на повтор\S*|повтор\S*) /,/ на повтор\S* /]];

function norm(text,h){
 const s=String(text||'').toLowerCase().replaceAll('ё','е').replace(/(\d),(\d)/g,'$1.$2').replace(/[^а-яa-z0-9.:\s]/g,' ')
  .replace(/\.(?!\d)|(?<!\d)\./g,' ').replace(/:(?!\d)|(?<!\d):/g,' ').replace(/\s+/g,' ').trim().replace(/(^| )полтор\S*/g,'$11.5');
 return s?h.textOf(h.tokenize(s)):'';
}
/* время в секундах: «1:45», «2 минуты», «на минуту», «полминуты»; нет — null */
function secs(s){
 const c=s.match(/(?:^| )(\d+):(\d\d)(?= |$)/);if(c)return c[1]*60+ +c[2];
 let t=0,found=false;
 s.replace(/(\d+(?:\.\d+)?) ?(час\S*|мин\S*|сек\S*)/g,(m,n,u)=>{t+=n*(u[0]==='ч'?3600:u[0]==='м'?60:1);found=true;return m;});
 if(found)return Math.round(t);
 return /(^| )полминуты( |$)/.test(s)?30:/(^| )минутк?[уа]( |$)/.test(s)?60:/(^| )час( |$)/.test(s)?3600:null;
}
function vals(s){
 const g=(re,k=1)=>{const m=s.match(re);return m?+m[1]*k:null;};
 return {seconds:secs(s),weight:g(/(\d+(?:\.\d+)?) ?(?:кг|кило\S*)(?= |$)/),reps:g(/(\d+) ?(?:повтор\S*|раз|раза)(?= |$)/),
  distance:g(/(\d+(?:\.\d+)?) ?(?:км|километр\S*)(?= |$)/,1000)??g(/(\d+(?:\.\d+)?) ?(?:м|метр\S*)(?= |$)/)};
}
const quoted=t=>((String(t).match(/[«"“„]([^»"”]+)[»"”]/)||[])[1]||'').replace(/\s+/g,' ').trim();
const tail=(t,re)=>{const m=String(t).match(re);return m?m[1].replace(/^[\s—:,-]+|[\s.!?]+$/g,'').replace(/^(?:в|как|на)\s+/i,'').trim():'';};
/* номер строки: «второй подход», «2 круг»; нет — null */
function nth(P){
 const m=P.match(new RegExp(' (\\d+)(?:-?[йяе])? '+ROW));if(m)return +m[1];
 for(const k in ORD)if(new RegExp(' '+k+'\\S* '+ROW).test(P))return ORD[k];
 return null;
}

function s6(text,ctx,h){
 const raw=String(text||''),s=norm(raw,h);if(!s)return null;
 const P=' '+s+' ',has=re=>re.test(P),timer=has(T),ex=()=>h.exerciseIn(s)||null,q=quoted(raw),digits=/\d/.test(s);
 const off=has(/ (не|выключи\S*|отключи\S*|убери|убрать|без|сними) /);
 /* ---- таймеры ---- */
 if(timer){
  if(has(/ (открой|раскрой|покажи) /)&&!has(/ (настройк\S*|истори\S*|результат\S*) /)){const id=ex();if(id||has(/ упражнени/))return {kind:'s6_exTimer',exerciseId:id};}
  if(has(/ (сбрось|сбросить|сброс|обнули\S*) /)){const id=ex();return id||has(/ упражнени/)?{kind:'s6_exTimerReset',exerciseId:id}:{kind:'s6_freeReset'};}
  if(has(/ (истори\S*|результат\S*) /)&&!digits)return {kind:'s6_timerHistory'};
  if(has(/ (назови|переименуй|назвать|название) /)&&!has(/ (подход|круг)\S* /))return {kind:'s6_freeSetup',name:q||tail(raw,/(?:таймер|секундомер)[а-яё]*\s+(.+)$/i)||null,metric:null,on:true};
  if(has(/ (настрой\S*|настроить|настройк\S*) /))return {kind:'s6_freeSetup',name:null,metric:null,on:true};
  if(has(/ (добав\S*|плюс) /)&&has(/ подход\S* /))return {kind:'s6_freeRow',...vals(s)};
 }
 if((timer||has(/ обратн\S* отсчет\S* /))&&has(/ (переключ\S*|смени\S*|режим\S*) /)&&!has(/ перерыв/))
  return {kind:'s6_timerMode',mode:/ на секундомер/.test(P)?'stopwatch':/ на (таймер|обратн)/.test(P)?'timer':/секундомер/.test(P)?'stopwatch':'timer',exerciseId:ex()};
 if((timer||has(/ (плашк\S*|кружо?к\S*|виджет\S*) /))&&has(/ (сверн\S*|спрячь|разверн\S*|раскро\S*|передвин\S*|перемести\S*|подвин\S*) /)&&!has(/ упражнени/))
  return {kind:'s6_timerFold',fold:has(/ (сверн\S*|спрячь) /)?true:has(/ (разверн\S*|раскро\S*) /)?false:null,
   side:has(/ (вправо|направо|справа|правому) /)?'right':has(/ (влево|налево|слева|левому) /)?'left':null};
 if(has(/ (пиши|пишем|писать|записывай|записывать) /)&&has(/ врем\S* /)&&!digits){
  if(has(/ круг\S* /))return {kind:'s6_timerSplit',split:false,exerciseId:ex()};
  if(has(/ (от старта|со старта|с начала) /))return {kind:'s6_timerSplit',split:true,exerciseId:ex()};
 }
 if(has(/ (исправ\S*|поправ\S*|измени) /)&&has(/ круг\S* /)){const sec=secs(s);if(sec!=null)return {kind:'s6_lapFix',seconds:sec,n:nth(P)};}
 /* ---- перерыв (без длительности: «перерыв 2 минуты» — прежняя команда) ---- */
 if(has(/ перерыв\S* /)&&(!timer||has(/ секундомером /))&&secs(s)==null){
  if(has(/ (сбрось|сбросить|обнули\S*) /))return {kind:'s6_restReset',n:nth(P)};
  if(has(/ (убери|убрать|удали|удалить) /)&&!has(/ (программ\S*|шаблон\S*) /))return {kind:'s6_restRemove',n:nth(P),exerciseId:ex()};
  if(has(/ от (нуля|ноля|0) | секундомером /))return {kind:'s6_restMode',up:true};
  if(has(/ обратн\S* отсчет\S* /))return {kind:'s6_restMode',up:false};
  if(has(/ (сделал\S*|сделан\S*|выполнен\S*|выполнил\S*|отметь|отметить|готов\S*|прошел|закончил\S*|окончен\S*) /)&&!digits)return {kind:'s6_restDone'};
 }
 /* ---- показатели упражнения ---- */
 if(!digits&&!has(/ заметк/)){
  const verb=has(/ (считай|считать|записывай|записывать|учитывай|пиши) /),sw=has(/ (включи|выключи|отключи|убери) /);
  if(verb&&has(/ (и|только) /))return null;   // «записывай вес и повторы», «только повторы» — набор показателей, пачка S9
  if(verb||sw)for(const [metric,loose,strict] of METRIC)if(has(verb?loose:strict))return {kind:'s6_metric',metric,on:!off,exerciseId:ex()};
 }
 /* ---- заметка к упражнению (текст с двоеточием — это сама заметка, не команда) ---- */
 if(has(/ заметк\S* /)&&!/:/.test(raw)){
  if(/^(закрепи\S*|закрепить|приколи) /.test(s))return {kind:'s6_notePin',on:true,exerciseId:ex()};
  if(/^(открепи\S*|открепить) /.test(s))return {kind:'s6_notePin',on:false,exerciseId:ex()};
  if(/^(удали|удалить|убери|убрать|сотри) /.test(s)&&!has(/ тренировк/))return {kind:'s6_noteDelete',exerciseId:ex()};
 }
 /* ---- названия ---- */
 if(/^(назови|назвать|переименуй|переименовать) /.test(s)){
  if(has(new RegExp(' '+ROW+'\\S* ')))return {kind:'s6_setLabel',label:q||tail(raw,/(?:подход|строк|круг|сет)[а-яё]*\s+(.+)$/i)||null,n:nth(P)};
  if(has(/ тренировк\S* /)&&ctx.active&&!has(/ (вчера\S*|прошл\S*|последн\S*|журнал\S*) /))return {kind:'s6_renameWorkout',title:q||tail(raw,/тренировк[а-яё]*\s+(.+)$/i)||null};
 }
 /* ---- тренировка целиком ---- */
 if(has(/ тренировк\S* /)&&!has(/ (подход|перерыв)\S* /)&&!digits){
  if(has(/ (частичн\S*|не полностью|не целиком) /))return {kind:'s6_completion',status:'partial'};
  if(has(/ выполнен\S* /)&&has(/ (отметь|пометь|поставь|полностью|целиком) /))return {kind:'s6_completion',status:'completed'};
  if(/^(удали|удалить|сотри|выброси|сбрось) /.test(s)&&ctx.active&&has(/ (эту|текущ\S*|идущ\S*) | не сохран/)&&!has(/ (програм|расписани|журнал|вчера|упражнени)/))return {kind:'s6_discard'};
  if(has(/ (открой|покажи|вернись|вернуться|верни\S*|перейди) /)&&has(/ (текущ\S*|идущ\S*) тренировк| к тренировк/))return {kind:'s6_openWorkout'};
 }
 if(has(/ черновик\S* /)&&has(/ (удали|удалить|сотри|выброси|сбрось) /))return {kind:'s6_discard'};
 /* ---- упражнение в тренировке ---- */
 if(has(/ настройк\S* /)&&has(/ (открой|покажи|зайди) /)&&!timer){const id=ex();if(id||has(/ упражнени/))return {kind:'s6_exSettings',exerciseId:id};}
 if(has(/ рукоят\S* /)){const clear=off&&!q;return {kind:'s6_handle',name:clear?null:q||tail(s,/рукоят\S*\s+(.+)$/)||null,clear};}
 if(has(/ автопереход\S* /))return {kind:'s6_autoNext',on:!off,exerciseId:ex()};
 if(has(/ (сверн\S*|разверн\S*|раскро\S*) /)&&!timer){
  const id=ex(),all=has(/ все /);
  if(id||all||has(/ упражнени/))return {kind:'s6_collapse',collapsed:has(/ сверн\S* /),all:all||!id,exerciseId:id};
 }
 return null;
}

/* перед commands-ru.js: он отвечает на любое «таймер/секундомер» и на «удали … жим», до списка More такие фразы не доходят */
function hook(){
 const base=root.HappySportBotCommands;if(typeof base!=='function'||base.s6)return;
 const first=function(text,ctx,h){let a=null;try{a=s6(text,ctx||{},h);}catch(e){}return a||base(text,ctx,h);};
 first.s6=true;root.HappySportBotCommands=first;
}
(root.HappySportBotCommandsMore=root.HappySportBotCommandsMore||[]).push(function(text,ctx,h){hook();return s6(text,ctx||{},h);});
hook();if(typeof root.addEventListener==='function')root.addEventListener('load',hook);
})(typeof window!=='undefined'?window:globalThis);
