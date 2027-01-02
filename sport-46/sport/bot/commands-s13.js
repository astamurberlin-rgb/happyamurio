/* Amurio Sport · бот, пачка S13: сделано или только в плане (Астамур, 22.12.2026: «Это просто подсказка или это человек уже сделал?
   Это надо понимать. Идёт ли тренировка, и он сделал упражнение, или он создаёт тренировку и хочет добавить ещё подход в будущую»).
   Его «Да, нормально» на четыре пункта:
   1. «сделал жим» — подход отмечен, неназванные числа берутся из прошлого раза (action.from: past | plan | same);
   2. идёт тренировка, «добавь жим» — упражнение с прошлыми числами-подсказкой, без отметки (parse.js, addOnly);
   3. собирает будущую тренировку — подход идёт в программу (s3_programAdd, s13_planDay), сделанным не считается;
   4. неясно — вопрос «Уже сделал или только добавить?» (pending.field 'meant'); тренировка не идёт, а сказано «добавь» — «Куда добавить?» ('where').
   Здесь же: «пять с чем-то километров» — пишется 5 км и вопрос «Помнишь точнее?» (Астамур, 22.12.2026), вопрос о прошлой записи (pending.pastId).
   ctx.program — программа, открытая на экране или та, о которой только что шла речь в чате. Выполнение — src/bot-extra-s13.js. Claude · 22.12.2026 */
(function(root){
'use strict';
const bot=root.HappySportBot,inner=bot.parse,KEYS=['weight','reps','seconds','distance'];
const low=t=>String(t||'').toLowerCase().replaceAll('ё','е').replace(/\s+/g,' ').trim();
const B='(?<![а-яa-z0-9])',E='(?![а-яa-z0-9])',re=(x,f)=>new RegExp(B+'(?:'+x+')'+E,f);
const clone=x=>JSON.parse(JSON.stringify(x));
const DONE=re('(?:про|по|с|от|при|под|вы|до|на|за|ото)?(?:делал|бежал|бегал|жал|тянул|тягивал|тянулся|тягивался|приседал|присел|прыгал|плавал|плыл|ходил|греб|катал|ехал|стоял|тягал|поднимал|поднял|качал|качался|отжимался|кончил|полнил|крыл)[аи]?|(?:под)?(?:тягивал|тянул|качал|катал|отжимал)(?:ся|ась|ись)|гребл[аи]|отжал[аи]?с[ья]|шел|шла|прош(?:ел|ла|ли)|прошелся|прошлась|сделан[аоы]?|выполнен[аоы]?|готов[аоы]?|отработал[аи]?|осилил[аи]?|закончен[аоы]?|есть');
const NOT=re('не (?:сделал|делал|буду|успел|стал|получил|закончил|выполнил|пошел|пошла|смог)\\S*');
const ADD=re('добав\\S*|закинь|вставь\\S*|включи\\S*|впиши\\S*|допиши\\S*|внеси\\S*');
const YES=/^(?:(?:да|ага|угу|ну|конечно)[\s,.]*)*(?:уже\s+)?(?:сделал[аи]?|сделано|готово|выполнил[аи]?|было|был|закончил[аи]?|уже|да|ага)(?:\s+уже)?[.!]*$/;
const ONLY=/^(?:(?:нет|не|ну|да|пока|еще)[\s,.]*)*(?:(?:только|просто)\s+)?(?:добав\S*|в план|запланируй|в тренировку|потом|позже|буду|буду делать|еще нет|пока нет|нет|не сделал[аи]?|не делал[аи]?)(?:\s+(?:пока|только|просто|в план|еще))?[.!]*$/;
const lib=(ctx,id)=>[...(ctx.own||[]),...(ctx.library||[])].find(e=>e.id===id)||null;
const nameOf=(ctx,id)=>lib(ctx,id)?.name||id;
const say=(reply,what)=>({kind:'s11_say',reply,what});
const values=s=>KEYS.some(k=>s?.[k]>0);
const main=m=>m.includes('reps')?'reps':m.includes('seconds')?'seconds':m[0];

/* числа, с которыми упражнение было в прошлый раз: видны в тренировке подсказкой, стоят в программе, из прошлого подхода или из журнала */
function before(id,ctx){
 const e=ctx.active?.exercises.findLast(x=>x.id===id),m=bot.metricsOf(lib(ctx,id)?.profile),k=main(m);
 const take=(s,from)=>{if(!(s?.[k]>0)&&!(s?.distance>0))return null;const o={};for(const f of m)o[f]=s[f]>0?s[f]:null;return {o,from};};
 const slot=e?.sets.find(s=>!s.done),done=e?[...e.sets].reverse().find(s=>s.done):null;
 // новый пустой подход приложение создаёт с 10 повторами или 10 минутами: это не слова человека и не прошлый раз
 const fresh=slot&&!slot.prevKeys?.length&&!(slot.weight>0)&&!(slot.distance>0)&&!done&&!ctx.active.program&&(!(slot.reps>0)||slot.reps===10)&&(!(slot.seconds>0)||[30,120,600].includes(slot.seconds));
 if(slot&&!fresh){const v=take(slot,slot.prevKeys?.length?'past':ctx.active.program?'plan':'same');if(v)return v;}
 if(done){const v=take(done,'same');if(v)return v;}
 return take(ctx.history?.[id]?.[0],'past');
}
/* «сделал жим»: что не названо, берётся из прошлого раза; прошлого нет — обычный вопрос «Сколько раз?» */
function fill(r,ctx){
 const v=before(r.exerciseId,ctx);if(!v||!r.ask||r.ask.values||r.laps)return r;
 const own=r.weightFromPast?KEYS.filter(k=>k!=='weight'):KEYS;
 for(const s of r.sets)for(const k of KEYS)if(v.o[k]>0&&!(own.includes(k)&&s[k]>0)&&(k in s||k!=='weight'))s[k]=v.o[k];
 if(r.sets.every(s=>s[r.ask.field]>0||s.distance>0)){delete r.ask;r.weightFromPast=false;r.from=v.from;}
 return r;
}
const short=(r,ctx)=>bot.confirmLine(r,ctx).split(' · ').slice(1).join(' · ');
function meantAsk(r,ctx){
 const id=r.exerciseId,here=ctx.active?.exercises.some(e=>e.id===id&&e.sets.some(s=>!s.done)),full=fill(clone(r),ctx),as=full.ask?'':short(full,ctx);
 return {kind:'ask',question:nameOf(ctx,id)+': '+(here?'уже сделал?':'уже сделал или только добавить?'),
  picks:[['Уже сделал'+(as?' · '+as:''),'уже сделал'],here?['Ещё нет','ещё нет']:['Только добавить','только добавить']],pending:{field:'meant',record:r,here}};
}
const item=r=>{const s=r.sets[0]||{},n=r.sets.length;return {exerciseId:r.exerciseId,sets:n>1?n:null,reps:s.reps??null,weight:r.weightFromPast?null:s.weight??null,seconds:s.seconds??null,distance:s.distance??null,rest:null};};
function addOnly(r,ctx){
 if(ctx.active?.exercises.some(e=>e.id===r.exerciseId))return here(r,ctx);
 return {kind:'plan',items:[item(r)],missing:[],addOnly:true};
}
/* упражнение уже в тренировке: числа, сказанные следом, — к нему */
const here=(r,ctx)=>({kind:'ask',question:'«'+nameOf(ctx,r.exerciseId)+'» уже в тренировке. Говори подходы, например «60 на 10».',pending:{field:'meant',record:{...r,sets:r.sets.slice(0,1)},here:true}});
const where=r=>({kind:'ask',question:'Тренировка сейчас не идёт. Куда добавить?',picks:[['Начать тренировку','начать тренировку'],['В программу','в программу']],pending:{field:'where',record:r}});
const toProgram=(items,p)=>({kind:'s3_programAdd',templateId:p?.templateId||null,query:p?.query||null,options:p?.options||[],items,missing:[]});

/* ответ на «Уже сделал или только добавить?» и «Куда добавить?» */
function answer(t,text,ctx){
 const p=ctx.pending,c={...ctx,pending:null},r=clone(p.record);
 if(p.field==='where'){
  if(/програм|в план/.test(t)){const x=inner('добавь '+nameOf(ctx,r.exerciseId)+' '+text,c);return toProgram([item(r)],x.kind==='s3_programAdd'?x:null);}
  if(/^(?:да[\s,]*)?(?:начать|начни|начинай|начнем|новую|новая|в тренировку|в новую|сейчас|давай|запускай|да)(?: (?:тренировку|новую тренировку|новую|сейчас))?[.!]*$/.test(t))return addOnly(r,c);
 }
 if(ONLY.test(t))return p.here?say('Хорошо, не записываю. Скажи подход, когда сделаешь.','meant'):c.active?addOnly(r,c):where(r);
 if(YES.test(t))return fill(r,c);
 if(/\d/.test(bot.tokenize(bot.clean(text)).map(x=>x.n??'').join(''))&&!bot.exerciseOf(text,c)&&!/\?/.test(t)){
  const x=inner(text,{...c,chosenId:r.exerciseId});if(x.kind==='record'&&x.exerciseId===r.exerciseId)return x;
 }
 return null;
}

/* ---------- будущая тренировка ---------- */
const WEEK=[['понедельн'],['вторн'],['сред[ауы]'],['четверг|четверж'],['пятниц|пятнич'],['суббот'],['воскрес']];
const TRAIN='тренировк[а-я]*|заняти[а-я]*|план';
function futureDay(t){
 const hit=(relative,weekday,m)=>({relative,weekday,rest:(t.slice(0,m.index)+' '+t.slice(m.index+m[0].length)).replace(/\s+/g,' ').trim()});
 let m=re('(?:(?:в|на|к)\\s+)?(?:(?:'+TRAIN+')\\s+(?:на\\s+)?)?(послезавтра[а-я]*|завтра[а-я]*)(?:\\s+(?:'+TRAIN+'))?').exec(t);
 if(m)return hit(/^после/.test(m[1])?'aftertomorrow':'tomorrow',null,m);
 for(let i=0;i<7;i++){
  m=new RegExp(B+'(?:в|на|к)\\s+(?:(?:'+TRAIN+')\\s+(?:в|на)\\s+)?(?:'+WEEK[i][0]+')[а-я]*(?:\\s+(?:'+TRAIN+'))?'+E).exec(t);
  if(m)return hit(null,i+1,m);
 }
 return null;
}
const items=(t,ctx)=>{const x=inner((ADD.test(t)?'':'добавь ')+t+' в программу',{...ctx,active:null,pending:null});return x.kind==='s3_programAdd'&&x.items.length?x:null;};
function toPlan(r,t,ctx){
 if(/\?/.test(t)||DONE.test(t))return null;
 const add=ADD.test(t),onlyPlan=r.kind==='plan'&&r.addOnly,rec=r.kind==='record'&&!r.next;
 if(!onlyPlan&&!rec&&!(add&&['ask','plan','notFound','refuse','schedule'].includes(r.kind)))return null;
 if(add||onlyPlan||/запланир|постав/.test(t)){
  const d=futureDay(t),x=d&&items(d.rest,ctx);if(x)return {kind:'s13_planDay',relative:d.relative,weekday:d.weekday,items:x.items,missing:x.missing};
 }
 // «добавь в тренировку «Спина и бицепс» жим лёжа» — в свою программу, если идёт не она
 const m=add&&re('в (?:мою |свою )?тренировк[уи]').exec(t);
 if(m){const x=inner(t.replace(m[0],'в программу'),{...ctx,active:null,pending:null});
  if(x.kind==='s3_programAdd'&&x.items.length&&(x.templateId||x.options?.length)&&!(ctx.active&&ctx.active.templateId===x.templateId))return x;}
 const p=ctx.program;if(!p)return null;
 if(add||(p.open&&!ctx.active)||(!ctx.active&&/^(?:и |а )?(?:еще|плюс|также|потом)(?= )/.test(t))){const x=items(t,ctx);if(x)return {...x,templateId:p.id,query:null,options:[]};}
 return null;
}

/* ---------- «пять с чем-то километров» ---------- */
const VAGUE=/(?:\d|[а-я])\s+с\s+(?:чем-то|чем то|хвостиком|копейками|небольшим|лишним)(?=[\s,.!?]|$)/;
const DUNNO=/^(?:(?:ой|ну|да|нет|неа)[\s,.]*)*(?:не помню|не знаю|хз|нет|неа|не важно|неважно|примерно|как-то так|пусть так|оставь(?: так)?|точно не помню|так и оставь|нормально)[.!]*$/;
function vague(r,t){
 let n=r.kind==='s12_past'?r.record:r;while(n?.next)n=n.next;
 if(n?.kind!=='record'||n.ask||!VAGUE.test(t))return r;
 const s=n.sets.at(-1);if(!(s?.distance>0))return r;
 n.ask={field:'distance',question:'Помнишь точнее?',buttons:[],pending:{field:'distance',target:'last',vague:s.distance}};
 return r;
}

bot.parse=function(text,ctx={}){
 if(ctx.noCommands||ctx.spoken)return inner(text,ctx);
 const t=low(text),p=ctx.pending;let c=ctx;
 if(p?.vague&&DUNNO.test(t))return say('Хорошо, оставил '+String(Math.round(p.vague/10)/100).replace('.',',')+' км.','vague');
 // ответ на вопрос о записи прошлого дня: правится она, идущая тренировка не трогается
 if(p?.pastId){
  const x=inner(text,{...ctx,active:p.pastActive,lastExerciseIndex:0,lastRecord:null});
  if(x.kind==='edit'&&x.changes)return {kind:'s12_pastFix',workoutId:p.pastId,changes:x.changes};
  c={...ctx,pending:null};
 }else if(p?.record&&(p.field==='meant'||p.field==='where')){
  const a=answer(t,text,ctx);if(a)return a;c={...ctx,pending:null};
 }
 let r=vague(inner(text,c),t);
 const plan=toPlan(r,t,c);if(plan)return plan;
 // «готово», «сделал» — следующий неотмеченный подход упражнения, о котором речь; числа видны подсказкой
 const cur=c.active?.exercises[c.lastExerciseIndex],open=cur?.sets.some(s=>!s.done);
 if(open&&!c.pending&&r.kind==='offer'&&/^(?:(?:все|ну|так|да|вот|подход|уже)[\s,.]*)*(?:готово?|сделал[аи]?|сделано|выполнил[аи]?|есть)[.!]*$/.test(t)&&(before(cur.id,c)||!cur.sets.some(s=>s.done)))return fill(empty(cur.id,c),c);
 if(r.kind==='s2_setDone'&&r.done&&r.index==null&&c.active){
  const id=r.exerciseId||(open?cur.id:null),e=id&&c.active.exercises.findLast(x=>x.id===id);
  if(e?.sets.some(s=>!s.done)&&!before(id,c))return empty(id,c);                                  // прошлого раза нет: «Сколько раз?», а не 10 от приложения
 }
 if(r.kind==='plan'&&r.addOnly&&!c.active&&ADD.test(t))return where(record(r.items[0]));
 if(r.kind==='s11_say'&&r.what==='added')return here(record(r),c);
 if(r.kind!=='record'||r.next||!r.exerciseId||r.exerciseId==='rest'||r.dropLast||r.fromLast||r.weightDelta!=null||c.pending)return r;
 {const there=!/без веса|сво[йеи]\S* вес/.test(t)&&!r.sets.some(s=>KEYS.some(k=>s[k]>0))&&bot.loadedHere(r.exerciseId,c),x=there&&inner(text,{...c,chosenId:there});if(x&&x.kind==='record'&&!x.next)r=x;}
 const said=r.sets.some(s=>KEYS.some(k=>s[k]>0&&!(k==='weight'&&r.weightFromPast))),ask=r.ask&&!r.ask.values&&!r.ask.pending;
 if(!said&&NOT.test(t))return say('Хорошо, не записываю.','not');
 if(/\?/.test(t)&&!said)return c.active?{kind:'s10_status',what:'done',exerciseId:r.exerciseId}:r;
 if(DONE.test(t))return ask?fill(r,c):r;
 if(re('стартуй|стартуем|старт|поехали|погнали|запускай').test(t)&&re('бегу|побегу|иду|пойду|еду|поеду|плыву').test(t))return addOnly(r,c);   // «бегу пять км, стартуй» — ещё впереди
 if(ask&&!said)return meantAsk(r,c);
 if(ADD.test(t)&&r.sets.length>1)return meantAsk(r,c);                                              // «добавь жим 3 по 10»: сделаны или в план
 return r;
};
const record=x=>({kind:'record',exerciseId:x.exerciseId,sets:Array.from({length:x.sets||1},()=>({weight:x.weight??null,reps:x.reps??null,seconds:x.seconds??null,distance:x.distance??null,type:'main'}))});
/* подход без чисел с вопросом «Сколько раз?» или «Сколько времени?» */
function empty(id,ctx){
 const m=bot.metricsOf(lib(ctx,id)?.profile),k=main(m),R=root.HappySportSpeechData?.replies||{},r=record({exerciseId:id});
 if(!m.includes('weight'))for(const s of r.sets)delete s.weight;
 r.ask={field:k,question:k==='reps'?R.askReps||'Сколько раз?':R.askTime||'Сколько времени?',buttons:[]};return r;
}
})(typeof window!=='undefined'?window:globalThis);
