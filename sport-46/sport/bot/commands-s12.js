/* Amurio Sport · бот, пачка S12: «Опасное» из аудита 22.12.2026 (Астамур: «Опасное: 13 строк», из них Sport — строки 1–10).
   Обёртка над HappySportBot.parse: фраза правится или проверяется до обычного разбора, сам разбор прежний.
   · «Жим 80х8х3» — третье число — подходы;
   · «запас два повтора», «RPE 9», «усилие 8 из 10», «темп 3-1-1» — не подход, а слова к подходу: action.effort или {kind:'s12_effort'};
   · «темп 5:30» у бега — время по дистанции (action.pace), а не «весь бег за 5:30»;
   · «100 на 5, нет, 95 на 5» — сказанное после «нет / ой / то есть / вернее» заменяет сказанное до;
   · «вчера пробежал 5 км за 30 минут» — запись во вчера: {kind:'s12_past',relative|weekday|day,time,record};
   · «как удалить вчерашнюю тренировку?» — ответ, как это сделать; сам вопрос ничего не меняет;
   · «можно ли тренироваться беременной?», «…при высоком давлении?» — вопрос к врачу, а не «Да».
   Выполнение — src/bot-extra-s12.js. Claude · 22.12.2026 */
(function(root){
'use strict';
const bot=root.HappySportBot,inner=bot.parse;
const low=t=>String(t||'').toLowerCase().replaceAll('ё','е');
const B='(?<![а-яa-z0-9])',E='(?![а-яa-z0-9])';
const WORDS={'ноль':0,'один':1,'одно':1,'два':2,'две':2,'пара':2,'пару':2,'парочка':2,'парочку':2,'три':3,'четыре':4,'пять':5,'шесть':6,'семь':7,'восемь':8,'девять':9,'десять':10};
const TENS={'десять':10,'пятнадцать':15,'двадцать':20,'тридцать':30,'сорок':40,'пятьдесят':50};
const N='(?:\\d{1,2}(?:[.,]5)?|'+Object.keys(WORDS).join('|')+')',val=x=>WORDS[x]??+String(x).replace(',','.');
const show=x=>String(x).replace('.',',');
const reps=n=>n%10===1&&n%100!==11?'повтор':n%10>=2&&n%10<=4&&(n%100<12||n%100>14)||n%1?'повтора':'повторов';
const say=(reply,what)=>({kind:'s11_say',reply,what});
const ASKS=/\?|^\s*(?:а\s+)?(?:что|как|какой|какая|какое|сколько|зачем|почему|можно|нужно|стоит|надо ли)(?![а-я])/i;
const TIDY=t=>t.replace(/\s+/g,' ').replace(/(?:\s*[,;:—–-]\s*)+(?=[,;.]|$)/g,'').replace(/^[\s,;.:—–-]+|[\s,;:—–-]+$/g,'').trim();
const VALUES=['weight','reps','seconds','distance'];
const filled=r=>{for(let x=r;x;x=x.next)if(x.sets?.some(s=>VALUES.some(k=>s[k]>0&&!(k==='weight'&&x.weightFromPast))))return true;return false;};

/* ---------- 80х8х3 ---------- */
function triple(t){
 return t.replace(/(\d+(?:[.,]\d+)?)\s*(?:кг|kg)?\s*(?:[xх×*]|\sна\s)\s*(\d{1,3})\s*(?:раз[а]?|повтор[а-я]*)?\s*(?:[xх×*]|\sна\s)\s*(\d{1,3})(?![\d.,:]*\d|\s*(?:кг|мин|сек|км|м(?![а-я])))/gi,(m,a,b,c)=>{
  const [w,r,s]=[+a.replace(',','.'),+b,+c];
  if(w<=6&&s>r)return c+' кг на '+b+', '+a+' подход'+(w===1?'':w<5?'а':'ов');                     // «3х8х80» — три по восемь
  return s>=1&&s<=10?a+' на '+b+', '+c+' подход'+(s===1?'':s<5?'а':'ов'):m;
 });
}

/* ---------- запас, усилие, темп ---------- */
const TO='(?:\\s*(?:[-–—]|или)\\s*('+N+'))?';
const EFFORT=[
 [new RegExp(B+'(?:rpe|рпе|рпэ|эрпэе|эр пэ е)\\s*[:=—-]?\\s*(?:(?:был[ао]?|где-то|примерно|около|на)\\s+)*('+N+')'+TO+'(?:\\s*из\\s*(?:10|десяти))?'+E),(a,b)=>'RPE '+show(a)+(b!=null?'–'+show(b):'')],
 [new RegExp(B+'(?:rir|рир)\\s*[:=—-]?\\s*('+N+')'+TO+E),(a,b)=>'запас '+show(a)+(b!=null?'–'+show(b):'')+' '+reps(b??a)],
 [new RegExp(B+'(?:с\\s+|в\\s+)?запас(?:е|ом)?\\s*[:—-]?\\s*(?:(?:еще|был[ао]?|есть|остал[а-я]*|примерно|около|где-то|в)\\s+)*('+N+')'+TO+'(?:\\s*(?:повтор[а-я]*|раза?))?'+E),(a,b)=>'запас '+show(a)+(b!=null?'–'+show(b):'')+' '+reps(b??a)],
 [new RegExp(B+'(?:(?:еще|был[ао]?|есть|остал[а-я]*|примерно|где-то)\\s+)*('+N+')'+TO+'\\s*(?:повтор[а-я]*|раза?)?\\s*(?:(?:еще|был[ао]?|остал[а-я]*|есть)\\s+)*в запасе(?:\\s+(?:был[ао]?|остал[а-я]*|есть))?'+E),(a,b)=>'запас '+show(a)+(b!=null?'–'+show(b):'')+' '+reps(b??a)],
 [new RegExp(B+'(?:еще\\s+)?(?:мог|могла|смог|смогла)\\s+бы\\s+(?:(?:еще|сделать|пожать|подтянуться|присесть|примерно)\\s+)*('+N+')'+TO+'(?:\\s*(?:повтор[а-я]*|раза?))?'+E),(a,b)=>'запас '+show(a)+(b!=null?'–'+show(b):'')+' '+reps(b??a)],
 [new RegExp(B+'(?:усили[ея]|тяжесть|сложность|нагрузка)\\s*[:—-]?\\s*(?:(?:был[ао]?|на|примерно)\\s+)*('+N+')'+TO+'(?:\\s*из\\s*(?:10|десяти))?'+E),(a,b)=>'усилие '+show(a)+(b!=null?'–'+show(b):'')+' из 10'],
 [new RegExp(B+'(?:в\\s+)?темп(?:е|ом)?\\s*[:—-]?\\s*(\\d)\\s*[-–— ]\\s*(\\d)\\s*[-–— ]\\s*(\\d)(?:\\s*[-–— ]\\s*(\\d))?(?!\\d|[:.]\\d)'),null],
];
function effortOf(t){
 if(ASKS.test(t))return null;
 for(const [re,label] of EFFORT){const m=re.exec(t);if(!m)continue;
  const rest=TIDY(t.slice(0,m.index)+' '+t.slice(m.index+m[0].length));
  if(!label)return {text:'темп '+m.slice(1).filter(Boolean).join('-'),rest};
  const a=val(m[1]),b=m[2]!=null?val(m[2]):null;
  if(!/запас|мог|rir|рир/.test(m[0])&&(a>10||(b??0)>10))continue;
  return {text:label(a,b),rest};
 }
 return null;
}
function paceOf(t){
 if(/\?/.test(t))return null;
 const m=new RegExp(B+'(?:в\\s+|с\\s+)?темп(?:е|ом)?\\s*[:—-]?\\s*(?:(?:был|примерно|где-то|около|по)\\s+)*('+N+')(?:[:.](\\d\\d)(?!\\d)|\\s+('+Object.keys(TENS).join('|')+')|\\s*мин[а-я]*\\s*(\\d{1,2})\\s*сек[а-я]*)?(?:\\s*мин[а-я]*)?(?:\\s*(?:на|за|\\/)\\s*(?:один\\s+|1\\s*)?(?:км|километр[а-я]*))?'+E).exec(t)
  ||new RegExp(B+'(?:по\\s+)?(\\d{1,2})[:.](\\d\\d)\\s*(?:мин[а-я]*\\s*)?(?:на|за|\\/)\\s*(?:один\\s+|1\\s*)?(?:км|километр[а-я]*)'+E).exec(t);
 if(!m)return null;
 const sec=Math.round(val(m[1])*60)+(m[2]!=null?+m[2]:m[3]?TENS[m[3]]:m[4]!=null?+m[4]:0);
 if(sec<120||sec>1800)return null;
 return {sec,text:Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0'),rest:TIDY(t.slice(0,m.index)+' '+t.slice(m.index+m[0].length))};
}
const profile=(ctx,id)=>[...(ctx.own||[]),...(ctx.library||[])].find(e=>e.id===id)?.profile;
function lastSet(ctx){const e=ctx.active?.exercises?.[ctx.lastExerciseIndex]||ctx.active?.exercises?.at(-1);const s=e&&[...e.sets].reverse().find(x=>x.done);return s?{id:e.id,s}:null;}
/* темп и дистанция дают время, темп и время — дистанцию; названо и то и другое — темп виден и так */
function byPace(s,sec){if(s.distance>0&&!(s.seconds>0))return {seconds:Math.round(sec*s.distance/1000)};if(s.seconds>0&&!(s.distance>0))return {distance:Math.round(s.seconds/sec*100)*10};return null;}
const PACE_HELP='Темп пишу к бегу и ходьбе вместе с расстоянием: «бег 5 км, темп 5:30».';

/* ---------- «100 на 5, нет, 95 на 5» ---------- */
const MARK=/[\s,.;:—–-]+(?:ой|нет|тоесть|то есть|вернее|точнее|в смысле|тьфу|ошибся|ошиблась|пардон|стоп|вру|не так|(?:погоди|подожди|постой|стой)(?:те)?)[\s,.:!—–-]+(?:(?:ой|нет|не так|вернее|точнее|вру|ошибся|ошиблась|(?:погоди|подожди|постой|стой)(?:те)?|там|это|было|был|была|все-таки|все же)[\s,]+)*/g;
function correct(t,ctx){
 const parts=[];let at=0,m;MARK.lastIndex=0;
 while((m=MARK.exec(t))){
  const rest=t.slice(m.index+m[0].length),tk=bot.tokenize(bot.clean(rest)),left=bot.tokenize(bot.clean(t.slice(at,m.index)));
  const first=tk[0],second=tk[1];if(!first||!left.some(x=>x.n!=null))continue;
  if(!(first.n!=null||(/^(?:на|по|за)$/.test(first.t)&&second?.n!=null)||(tk.slice(1,4).some(x=>x.n!=null)&&inner(rest,{...ctx,active:null,pending:null}).kind==='record')))continue;
  if(/^(?:еще|потом|затем|следующ)/.test(first.t))continue;
  if(/погоди|подожди|стой/.test(m[0])&&/^\s*(?:\d+\s*)?(?:мин|сек)/.test(rest))continue;                     // «…, подожди 5 минут» — не поправка
  parts.push(t.slice(at,m.index));at=m.index+m[0].length;MARK.lastIndex=at;
 }
 if(!parts.length)return null;parts.push(t.slice(at));
 const base={library:ctx.library,own:ctx.own,history:ctx.history,recentIds:ctx.recentIds,programs:ctx.programs};
 const st={active:ctx.active?JSON.parse(JSON.stringify(ctx.active)):null,lastExerciseIndex:ctx.lastExerciseIndex,pending:null};
 const a=inner(parts[0],{...ctx,pending:null});if(a.kind!=='record'||!filled(a))return null;
 bot.apply(st,JSON.parse(JSON.stringify(a)),ctx);
 let node=a;while(node.next)node=node.next;if(node.kind!=='record')return null;
 let k=node.sets.length;const alike=k>1&&node.sets.every(s=>JSON.stringify(s)===JSON.stringify(node.sets[0]));
 for(const p of parts.slice(1)){
  const n=/^\s*(\d{1,2})\s+(?:подход|сет)[а-я]*(?:\s+(?:по|на)\s+(\d{1,3})(?:\s*(?:раза?|повтор[а-я]*))?)?\s*$/.exec(p);   // «нет, 3 подхода по 10»
  if(n&&(alike||k===1)&&+n[1]>0&&parts.length===2){const one={...node.sets[0]};if(n[2]){one.reps=+n[2];if(node.ask?.field==='reps')delete node.ask;}node.sets=Array.from({length:+n[1]},()=>({...one}));return a;}
  const c={...ctx,...bot.contextOf(st,base),pending:null,lastRecord:{exerciseId:node.exerciseId,count:k}},b=inner('нет, '+p,c);
  if(b.kind==='record'&&!b.next&&filled(b)&&!b.fromLast){Object.assign(node,{exerciseId:b.exerciseId,sets:b.sets,weightFromPast:!!b.weightFromPast});if(b.ask)node.ask=b.ask;else delete node.ask;return a;}
  if(b.kind!=='edit')return null;
  bot.apply(st,b,c);
 }
 const e=st.active.exercises[st.lastExerciseIndex],done=e.sets.filter(x=>x.done).slice(-k);if(!done.length)return null;
 const last=done.at(-1),before=node.sets.at(-1),type=node.sets[0].type;
 const take=s=>{const o={type:s.type||type};for(const f of VALUES)if(f in before||s[f]!=null)o[f]=s[f]>0?s[f]:null;return o;};
 node.exerciseId=e.id;node.sets=node.sets.map((s,i)=>i===k-1||alike?take(last):s);
 if(node.sets.every(s=>s.weight!==before.weight))node.weightFromPast=false;
 if(node.ask&&node.sets.every(s=>s[node.ask.field]>0))delete node.ask;
 return a;
}

/* ---------- вчера, в понедельник, 15 декабря ---------- */
const WEEK=['понедельник','вторник','среду','четверг','пятницу','субботу','воскресенье'];
const MONTHS=['январ','феврал','март','апрел','мая','июн','июл','август','сентябр','октябр','ноябр','декабр'];
const DID=/(?:^|[^а-я])(?:про|по|с|от|при|под|вы|до|на)?(?:бежал|бегал|делал|жал|шел|шла|ходил|плавал|плыл|приседал|присел|сел|тягивал|тянул|тянулся|катал|ехал|ездил|гулял|занимал|тренил|тренировал|качал|кач[а]?лся|стоял|греб|поднимал|поднял|был)[а-я]*/;
const pad=n=>String(n).padStart(2,'0');
function pastDay(t){
 let m=new RegExp('(?:^|[^а-я])(позавчера|вчера)'+E).exec(t);
 if(m){if(/(?:^|[^а-я])(?:как|чем|не|и|а)\s+$/.test(t.slice(0,m.index+m[0].length-m[1].length))&&!/(?:^|[^а-я])(?:а|и)\s+$/.test(t.slice(0,m.index+m[0].length-m[1].length)))return null;
  return {relative:m[1]==='вчера'?'yesterday':'beforeyesterday',word:m[1],i:m.index+m[0].length-m[1].length};}
 if(!DID.test(t))return null;
 m=new RegExp(B+'(?:в|во)\\s+(?:прошл[а-я]+\\s+)?('+WEEK.join('|')+')'+E).exec(t);
 if(m)return {weekday:WEEK.indexOf(m[1])+1,word:m[0],i:m.index};
 m=new RegExp(B+'(\\d{1,2})(?:-?го)?\\s+('+MONTHS.join('|')+')[а-я]*').exec(t);
 if(m)return {day:pad(MONTHS.indexOf(m[2])+1)+'-'+pad(+m[1]),word:m[0],i:m.index};
 return null;
}
function timeOf(t){
 let m=new RegExp(B+'(?:(?:начал[а]?\\s+)?(?:в|около)|к)\\s+(\\d{1,2})[:.](\\d\\d)'+E).exec(t);
 if(m&&+m[1]<24&&+m[2]<60)return {time:pad(+m[1])+':'+m[2],word:m[0]};
 m=new RegExp(B+'(?:в|около)\\s+('+N+'|одиннадцать|двенадцать)\\s*(?:час[а-я]*\\s*)?(утра|вечера|дня|ночи)'+E).exec(t);
 if(m){let h={'одиннадцать':11,'двенадцать':12}[m[1]]??val(m[1]);if(/вечера|дня/.test(m[2])&&h<12)h+=12;if(m[2]==='ночи'&&h===12)h=0;if(h<24&&h%1===0)return {time:pad(h)+':00',word:m[0]};}
 m=new RegExp(B+'(утром|днем|вечером|ночью)'+E).exec(t);
 return m?{time:null,part:m[1],word:m[1]}:null;
}
const PART={'утром':'08:00','днем':'13:00','вечером':'19:00','ночью':'22:00'};
const RAW={type:'main'};

function understand(t,ctx){   // запас и темп, потом поправка внутри фразы, потом обычный разбор
 const f=effortOf(t),t1=f?f.rest:t,p=paceOf(t1),t2=p?p.rest:t1;
 const plain=x=>correct(x,ctx)||inner(x,ctx);
 if(!f&&!p)return null;
 const wordless=!t2||!/\d/.test(t2)&&bot.tokenize(bot.clean(t2)).every(x=>x.n==null)&&!['record','ask','finish','undo','copy','rest'].includes(inner(t2,ctx).kind);
 let r=wordless?null:plain(t2);
 if(p){
  if(!r){
   const l=lastSet(ctx),cardio=l&&profile(ctx,l.id)==='distance_time',ch=cardio&&byPace(l.s,p.sec);
   if(!cardio)return say(PACE_HELP,'pace');
   if(!ch)return say(l.s.distance>0&&l.s.seconds>0?'Расстояние и время уже записаны, темп считается по ним.':PACE_HELP,'pace');
   return {kind:'edit',target:'last',changes:ch,replaced:true,pace:p.text};
  }
  const node=r.kind==='record'?r:null;
  if(node&&profile(ctx,node.exerciseId)==='distance_time'){
   for(const s of node.sets){const ch=byPace(s,p.sec);if(ch){Object.assign(s,ch);r.pace=p.text;}}
   if(r.pace&&node.ask&&node.sets.every(s=>s[node.ask.field]>0))delete node.ask;
  }
 }
 if(f){if(!r)return ctx.active&&lastSet(ctx)?{kind:'s12_effort',text:f.text}:say('Сначала подход, потом к нему: «жим 80 на 8, '+f.text+'».','effort');
  if(['record','edit','copy'].includes(r.kind))r.effort=f.text;}
 return r;
}
function past(t,ctx){
 const d=pastDay(t);if(!d||/(?:^|[^а-я])(?:исправ|поправ|измени|удали|убери|сотри|перенес|запланир)/.test(t))return null;
 const own=new RegExp(B+'сегодня'+E).exec(t);
 const run=x=>understand(x,ctx)||correct(x,ctx)||inner(x,ctx);
 if(own){                                                                           // «вчера жал 80 на 8, сегодня 85 на 5» — пишется только сегодняшнее
  const first=d.i<own.index,then=first?t.slice(d.i,own.index):t.slice(d.i),now=first?t.slice(own.index):t.slice(0,d.i);
  if(/\d/.test(now)){const all=run(t),old=inner(TIDY(then.replace(d.word,' ')),{...ctx,active:null,pending:null});
   const alone=run(TIDY(now));if(!first||old.kind!=='record'||!filled(old))return alone.kind==='record'?alone:null;
   if(alone.kind==='record'&&(alone.exerciseId!==all.exerciseId||all.next))return alone;
   const k=old.sets.length;return all.kind==='record'&&!all.next&&all.sets.length>k?{...all,sets:all.sets.slice(k)}:null;}
  t=first?t.slice(0,own.index):t.slice(d.i);if(!/\d/.test(t))return null;                    // «вчера бегал, сегодня спину хочу» — старт тренировки
 }
 const raw=inner(t,ctx);
 if(!['record','ask','edit','notFound','refuse'].includes(raw.kind)||raw.kind==='refuse'&&!/\d/.test(t))return null;
 const clock=timeOf(t);let x=TIDY(t.replace(d.word,' '));if(clock)x=TIDY(x.replace(clock.word,' '));
 const from=new RegExp(B+'с\\s+(\\d{1,2})(?:[:.](\\d\\d))?\\s+до\\s+\\d').exec(t);
 const c={...ctx,active:null,lastExerciseIndex:null,pending:null,lastRecord:null,chosenId:ctx.chosenId};
 const r=understand(x,c)||correct(x,c)||inner(x,c),day={relative:d.relative||null,weekday:d.weekday||null,day:d.day||null};
 const time=from&&+from[1]<24?pad(+from[1])+':'+(from[2]||'00'):clock?clock.time||PART[clock.part]:null;
 if(r.kind==='ask'&&r.buttons)return {...r,pending:{...(r.pending||{}),past:{...day,time}}};
 if(r.kind!=='record')return null;
 for(let n=r;n;n=n.next)if(n.kind!=='record'||!n.exerciseId)return null;
 if(!filled(r))return say('Записать в прошлый день? Назови цифры: «вчера бег 5 км за 30 минут» или «вчера жим 80 на 8».','past');
 return {kind:'s12_past',...day,time,record:r};
}

/* ---------- вопрос «как …?» ---------- */
const HOW_RE=/^(?:(?:а|и|ну|слушай|скажи|скажите|подскажи|подскажите|расскажи|привет|пожалуйста|бот|эй)[\s,]+)*как(?:\s+(?:мне|тут|здесь|тебе|можно|бы|правильно|вообще|потом|теперь|лучше|его|ее|это))*\s+(?:[а-я]+\s+)?([а-я]{2,}(?:ть|ти|чь)(?:ся)?)(?![а-я])/;
const CHANGES=/^(?:record|edit|copy|remove|undo|nextWeight|plan|finish|pause|resume|editTime|removeExercise|replaceExercise|rest|timer|measure|schedule|startProgram|saveProgram|s2_next|s2_setDone|s2_removeSet|s2_rest\S*|s3_startScheduled|s3_startSport|s3_addPast|s3_repeat|s4_unschedule|s4_cancel|s4_move|s4_repeat|s6_discard|s6_restRemove|s7_deleteProgram|s8_deleteWorkout|s8_measureDelete|s8_occDelete|s8_occStatus|s9_deleteExercise|s12_past|s12_effort|s11_startThen)$/;
const HOW={
 s8_deleteWorkout:'Скажи «удали вчерашнюю тренировку»: я покажу запись и переспрошу. Рукой: открой запись в журнале и нажми «Удалить».',
 s6_discard:'Скажи «не сохраняй тренировку»: я переспрошу.',
 finish:'Скажи «закончи тренировку»: я переспрошу и сохраню её в журнал.',
 remove:'Скажи «удали последний» или «удали второй подход». Под ответом будет «Вернуть».',
 undo:'Скажи «отмени»: вернётся последнее, что я сделал.',
 edit:'Скажи, как правильно: «в последнем 85 на 5» или «первый был 80».',
 removeExercise:'Скажи «убери» и название: «убери жим лёжа». Под ответом будет «Вернуть».',
 replaceExercise:'Скажи «замени жим на отжимания».',
 rest:'Скажи «отдых 2 минуты».',timer:'Скажи «таймер 3 минуты» или «секундомер».',
 pause:'Скажи «пауза», потом «продолжаем».',resume:'Скажи «продолжаем».',
 editTime:'Скажи «начал в 19:00» или «закончил в 20:30».',
 schedule:'Скажи день и время: «запланируй ноги на пятницу в 19:00».',s4_move:'Скажи «перенеси тренировку с пятницы на субботу».',
 s4_cancel:'Скажи «отмени занятие в пятницу».',s4_unschedule:'Скажи «убери ноги из расписания».',
 saveProgram:'После тренировки скажи «сохрани как программу».',
 plan:'Скажи «пустая тренировка», «начни ноги» или сразу подход: «присед 60 на 10».',startProgram:'Скажи «начни» и название своей программы.',
 s12_past:'Скажи, что и когда: «вчера бег 5 км за 30 минут».',s3_addPast:'Скажи «вчера была тренировка в зале с 18:00 до 19:00».',
};
const HOW_ANY='Назови упражнение и цифры: «жим 60 на 10». Скажешь так, и я запишу.';

/* ---------- беременность, операция, высокое давление ---------- */
const STATE=/беремен|после родов|после операци|после инфаркт|после инсульт|кардиостимулятор/;
const SPORT=/трениро|спорт|заним|зал(?![а-я])|бег|присед|жим|жать|штанг|гантел|упражн|нагруз|кача|плава|фитнес|пресс|планк|йог|подним/;
const MAY=/\?|(?:^|[^а-я])(?:можно|нельзя|безопасно|опасно|вредно|стоит|разрешен|как|какие|какая|сколько)(?![а-я])/;
// «Можно ли тренироваться при высоком давлении?» — спроси врача (Астамур, «Да» 22.12.2026). query — вопрос словами базы знаний: справка об этом
// в ней есть, и её показывает src/bot-chat.js, а можно ли начинать, решает врач (24.12.2026). Не сюда: «давление в шинах», «на колени»,
// «снижает ли бег давление» и низкое давление.
const PRESSURE=/гипертон(?!ус)|(?:^|[^а-я])давлени/,LOAD=/беж|тяжест|станов|тяг[аиу]|отжим|подтяг|ходить|ходьб|кардио|подход|размин|растяж/;
const NOT_PRESSURE=/давлени[а-я]* (?:на|в) (?:обе |оба )?(?:колен|плеч|груд|спин|поясниц|позвон|сустав|локт|локот|запяст|кист|ше[юе]|ног|стоп|живот|таз|бедр|шин|колес|мяч|глаз|уш)|шинах|колесах|низк|понижен|гипотон|влия|снижа|снизи|понижа|понизи|повыша(?!ющ)|запис|запиш|измер|померить|отмеч|отмет/;
const ALLOWED=/(?:^|[^а-я])(?:можно|нельзя|могу|безопасно|опасно|вредно|стоит|разрешен[а-я]*|противопоказан[а-я]*|как|какие|какая|какую|продолжать|делать ли|идти ли)(?![а-я])/;

bot.parse=function(text,ctx={}){
 if(ctx.noCommands||ctx.spoken)return inner(text,ctx);
 const t0=low(text);
 if(PRESSURE.test(t0)&&!NOT_PRESSURE.test(t0)&&(SPORT.test(t0)||LOAD.test(t0))&&ALLOWED.test(t0)){
  const h=inner(text,ctx);if(h.kind==='health')return h;
  const no={...say('Этого я не знаю: справки о тренировках при высоком давлении у меня нет. Спроси врача.','doctor'),query:'можно ли тренироваться при высоком давлении'};
  // «жим 80 на 8, давление 150, можно ещё подход?» — названный подход пишется без чисел давления, ответ идёт следом
  const parts=t0.split(/[.;!?]+|,(?!\d)/),own=x=>!PRESSURE.test(x)&&!ALLOWED.test(x);
  const rest=parts.filter(own).join(', ').trim(),before=t0.split(PRESSURE)[0].trim();
  for(const x of [rest,before])if(/\d/.test(x)&&own(x)){const r=inner(x,ctx);if(r.kind==='record'&&r.exerciseId&&r.sets?.some(q=>q.reps||q.seconds||q.distance))return {...r,also:no.reply,alsoQuery:no.query};}
  return no;
 }
 if(STATE.test(t0)&&SPORT.test(t0)&&MAY.test(t0)&&!/голодан|кофе|алкогол/.test(t0)){
  const h=inner(text,ctx);if(h.kind==='health')return h;
  return {...say('Этого я не знаю: справки о тренировках '+(/беремен/.test(t0)?'при беременности':'в таком случае')+' у меня нет. Спроси врача, который тебя ведёт.','doctor'),query:/беремен/.test(t0)?'можно ли тренироваться при беременности':''};
 }
 const same=triple(t0),t=same===t0?t0:same,src=same===t0?text:same;
 let r=past(t,ctx)||understand(t,ctx)||correct(t,ctx);
 if(!r){r=inner(src,ctx);
  // упражнение выбрано после «вчера жим 80 на 8» — запись всё равно во вчера
  if(ctx.pending?.past&&r.kind==='record')r={kind:'s12_past',...ctx.pending.past,record:r};}
 // «можно ещё добавить в конец планку?» — просьба
 if(r.kind==='help'&&ctx.active&&/добав/.test(t0)&&!/\d/.test(t0)){const id=bot.exerciseOf(t0,ctx);if(id)r=bot.addOnly(id,ctx);}
 if(CHANGES.test(r.kind)&&HOW_RE.test(t0)&&!/\d/.test(t0))return say(HOW[r.kind]||HOW_ANY,'how');
 return r;
};
})(typeof window!=='undefined'?window:globalThis);
