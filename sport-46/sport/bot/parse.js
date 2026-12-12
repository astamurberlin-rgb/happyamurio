/* Amurio Sport · бот записи подходов, ступень 1: только правила и словарь (bot/words-ru.js), без языковой модели.
   Задание 1 (12.12.2026). Разборщик ничего не пишет сам: он возвращает действие, а приложение выполняет его тем же путём,
   что и рука (птичка подхода). Решения Астамура 12.12.2026:
   1. Тренировка не начата — начать пустую и записать, «Отменить» убирает и тренировку.
   2. Упражнения нет в тренировке — добавить и записать.
   3. Число повторов не названо — записать названное, пустое поле ждёт уточнения (в тоннаже и дистанции считается нулём),
      и спросить «Сколько раз?» с кнопками прошлых значений.
   4. Вес не назван — прошлый вес, он виден в строке подтверждения; прошлого нет — пусто.
   5. «3 по 10» после записанных подходов — три новых подхода, не замена.
   6. «Ещё 10» после 20 кг × 5 — новый подход 20 кг × 10; «в этом подходе было 30 кг» — правка веса записанного подхода;
      «накинул 10» без повторов — вес +10 в следующий подход, сам подход не отмечается; с повторами — новый подход.
   7. Разминка: «разминка», «разминочный подход/вес», «на разогрев» — разминочный подход; «рабочий», «основной» — обычный.
   Порядок выбора при неточности (как в Meal): своё человека, текущая тренировка, как записывал раньше, обычный вариант
   словаря, один вопрос с кнопками. — Claude · 12.12.2026 */
(function(root){
'use strict';
const W=()=>root.HappySportSpeechData;

/* ---------- Подготовка фразы ---------- */
let numberIndex=null;
function numbers(){
 if(numberIndex)return numberIndex;
 numberIndex=new Map();
 for(const [v,forms] of Object.entries(W().numbers))for(const f of forms)numberIndex.set(f,Number(v));
 return numberIndex;
}
function clean(text){
 let s=String(text||'').toLowerCase().replaceAll('ё','е');
 s=s.replace(/(\d),(\d)/g,'$1.$2');
 s=s.replace(/(\d)\s*[x×х*]\s*(\d)/g,'$1 на $2');
 s=s.replace(/\+\s*(\d)/g,'плюс $1');
 s=s.replace(/(\d)([а-я])/g,'$1 $2').replace(/([а-я])(\d)/g,'$1 $2');
 s=s.replace(/[^а-яa-z0-9.\s-]/g,' ').replace(/(^|\s)-|-(\s|$)/g,' ').replace(/\s+/g,' ').trim();
 // ошибки распознавания и устойчивые обороты — из словаря, сначала длинные
 const fixes=Object.entries(W().fixes).sort((a,b)=>b[0].length-a[0].length);
 for(const [from,to] of fixes)s=s.replace(new RegExp('(^|\\s)'+from.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?=\\s|$)','g'),'$1'+to);
 return s.replace(/\s+/g,' ').trim();
}
function tokenize(s){
 const idx=numbers(),out=[];
 for(const t of s.split(' ').filter(Boolean)){
  if(/^\d+(?:\.\d+)?$/.test(t)){out.push({t,n:Number(t),word:false});continue;}
  if(idx.has(t)){out.push({t,n:idx.get(t),word:true});continue;}
  out.push({t});
 }
 // числа словами подряд складываются: «сто двадцать пять»
 for(let i=1;i<out.length;i++){
  const a=out[i-1],b=out[i];
  if(!(a.word&&b.word&&Number.isInteger(a.n)&&Number.isInteger(b.n)))continue;
  const ok=(a.n>=100&&a.n%100===0&&b.n<100)||(a.n>=20&&a.n<100&&a.n%10===0&&b.n<10)||(a.n>100&&a.n%10===0&&a.n%100!==0&&b.n<10);
  if(ok){a.n+=b.n;a.t+=' '+b.t;out.splice(i,1);i--;}
 }
 return out;
}
const textOf=tokens=>tokens.map(x=>x.n!=null?String(x.n):x.t).join(' ');
function hasStem(tokens,stem,from=0,to=tokens.length){
 if(stem.includes(' ')){const s=' '+textOf(tokens.slice(from,to))+' ';return s.includes(' '+stem);}
 for(let i=from;i<to;i++)if(tokens[i].n==null&&tokens[i].t.startsWith(stem))return true;
 return false;
}
const stemAt=(tok,stems)=>tok&&tok.n==null&&stems.some(s=>!s.includes(' ')&&tok.t.startsWith(s));
const anyStem=(tokens,stems)=>stems.some(s=>hasStem(tokens,s));

/* ---------- Упражнение ---------- */
function similar(a,b){
 if(a===b)return true;
 if(a.length<4||b.length<4)return false;
 let p=0;while(p<a.length&&p<b.length&&a[p]===b[p])p++;
 return p>=Math.max(4,Math.max(a.length,b.length)-3);
}
const SMALL=new Set(['с','со','на','в','во','и','у','к','для','от','из','по','за']);
function phraseWords(name){return clean(name).split(' ').filter(w=>w&&!SMALL.has(w)&&!/^\d/.test(w));}
function phraseMatch(tokens,name){
 const words=phraseWords(name);if(!words.length)return 0;
 const used=new Set();
 for(const w of words){
  const i=tokens.findIndex((t,j)=>!used.has(j)&&t.n==null&&similar(t.t,w));
  if(i<0)return 0;used.add(i);
 }
 return words.length;
}
function findOwn(tokens,ctx){
 let best=null;
 for(const e of ctx.own||[])for(const n of [e.name,...(e.aliases||[])]){
  const score=phraseMatch(tokens,n);
  if(score&&(!best||score>best.score))best={id:e.id,score,own:true};
 }
 return best;
}
function findRule(tokens){
 let best=null;
 for(const r of W().exercises){
  if(!r.all.every(g=>anyStem(tokens,g)))continue;
  const score=r.all.length;
  if(!best||score>best.score)best={id:r.id,score,rule:r};
 }
 return best;
}
function findLibrary(tokens,ctx){
 let best=[],top=0;
 for(const e of ctx.library||[])for(const n of [e.name,...(e.aliases||[])]){
  const score=phraseMatch(tokens,n);if(!score)continue;
  if(score>top){top=score;best=[e.id];}else if(score===top&&!best.includes(e.id))best.push(e.id);
 }
 return top?{ids:best,score:top}:null;
}
function groupOf(id){return W().exercises.find(r=>r.id===id)?.group||null;}
function stemsOfRule(rule){return rule?rule.all.flat():[];}

/* ---------- Числа и их роли ---------- */
function unitOf(tok){
 if(!tok||tok.n!=null)return null;
 const u=W().units,t=tok.t;
 const is=list=>list.some(s=>s.length<=2?t===s:t.startsWith(s));
 if(is(u.weight))return 'weight';
 if(is(u.sets))return 'sets';
 if(is(u.reps))return 'reps';
 if(is(u.km))return 'km';
 if(is(u.minutes))return 'min';
 if(is(u.hours))return 'hour';
 if(is(u.seconds))return 'sec';
 if(is(u.m))return 'm';
 return null;
}
function readValues(tokens,profile){
 const v={weight:null,reps:null,seconds:null,distance:null,sets:null,perSide:false,added:false,bodyweight:false,warmup:null};
 const bare=[];
 const used=new Set();
 const put=(k,x,i)=>{if(v[k]==null){v[k]=x;used.add(i);return true;}return false;};
 for(let i=0;i<tokens.length;i++){
  const tok=tokens[i];if(tok.n==null)continue;
  const n=tok.n,next=tokens[i+1],prev=tokens[i-1],prev2=tokens[i-2],u=unitOf(next);
  if(u){used.add(i+1);
   if(u==='weight'){put('weight',n,i);continue;}
   if(u==='sets'){put('sets',n,i);continue;}
   if(u==='reps'){put('reps',n,i);continue;}
   if(u==='km'){put('distance',Math.round(n*1000),i);continue;}
   if(u==='m'){put('distance',n,i);continue;}
   if(u==='min'){v.seconds=(v.seconds||0)+Math.round(n*60);used.add(i);continue;}
   if(u==='hour'){v.seconds=(v.seconds||0)+Math.round(n*3600);used.add(i);continue;}
   if(u==='sec'){v.seconds=(v.seconds||0)+Math.round(n);used.add(i);continue;}
  }
  if(prev&&prev.n==null&&/^раз/.test(prev.t)&&!(prev2&&prev2.n!=null)){put('reps',n,i);continue;}           // «раз двенадцать»
  if(prev&&(prev.t==='с'||prev.t==='со'||prev.t==='плюс')){if(prev.t==='плюс')v.added=true;put('weight',n,i);continue;}
  if(prev&&prev.t==='по'){
   const near=tokens[i-2];
   if(near&&near.n==null&&/^(гантел|гир)/.test(near.t)&&v.weight==null){put('weight',n,i);continue;}
   if(bare.length&&v.sets==null){v.sets=bare.pop().n;}                                                          // «3 по 10»
   put('reps',n,i);continue;
  }
  if(prev&&prev.t==='на'&&(bare.length||v.weight!=null)&&v.reps==null){
   if(bare.length&&v.weight==null){const b=bare.pop();v.weight=b.n;used.add(b.i);}
   put('reps',n,i);continue;
  }
  bare.push({n,i});
 }
 // минута, час, километр без числа
 for(let i=0;i<tokens.length;i++){
  const t=tokens[i];if(t.n!=null)continue;const a=W().unitAlone[t.t];
  if(a==null||(tokens[i-1]&&tokens[i-1].n!=null))continue;
  if(/^километр/.test(t.t)){if(v.distance==null)v.distance=a;}else if(v.seconds==null)v.seconds=a;
 }
 if(anyStem(tokens,W().perSide))v.perSide=true;
 if(anyStem(tokens,W().bodyweight)){v.bodyweight=true;if(v.weight==null)v.weight=0;}
 if(anyStem(tokens,W().addedLoad.filter(s=>s!=='плюс')))v.added=true;
 if(anyStem(tokens,W().warmup))v.warmup=true;else if(anyStem(tokens,W().work))v.warmup=false;
 // оставшиеся голые числа — по показателям упражнения
 const rest=bare.filter(b=>!used.has(b.i)).map(b=>b.n);
 const m=metricsOf(profile);
 for(const n of rest){
  if(m.includes('reps')&&v.reps==null&&!(m.includes('weight')&&v.weight==null&&rest.length>1&&n===rest[0])){v.reps=n;continue;}
  if(m.includes('weight')&&v.weight==null){v.weight=n;continue;}
  if(m.includes('seconds')&&v.seconds==null){v.seconds=n;continue;}
  if(m.includes('reps')&&v.reps==null){v.reps=n;continue;}
 }
 return v;
}
function metricsOf(profile){
 const p=profile||'';
 if(/^load_reps|added_load|assisted_reps/.test(p))return ['weight','reps'];
 if(/band_reps/.test(p))return ['reps'];
 if(/timed_reps/.test(p))return ['seconds','reps'];
 if(/distance_time/.test(p))return ['distance','seconds'];
 if(/loaded_carry/.test(p))return ['weight','distance','seconds'];
 if(/hold|duration/.test(p))return ['seconds'];
 return ['reps'];
}
const hasAny=v=>['weight','reps','seconds','distance'].some(k=>v[k]!=null&&!(k==='weight'&&v.bodyweight&&v[k]===0));

/* ---------- Контекст: текущая тренировка, история ---------- */
function lib(ctx,id){return (ctx.library||[]).find(e=>e.id===id)||(ctx.own||[]).find(e=>e.id===id)||null;}
function currentExercise(ctx){
 const w=ctx.active;if(!w||!w.exercises.length)return null;
 if(ctx.lastExerciseIndex!=null&&w.exercises[ctx.lastExerciseIndex])return w.exercises[ctx.lastExerciseIndex];
 for(let i=w.exercises.length-1;i>=0;i--)if(w.exercises[i].sets.some(s=>s.done))return w.exercises[i];
 return w.exercises[w.exercises.length-1];
}
function lastDoneSet(e){return e?[...e.sets].reverse().find(s=>s.done)||null:null;}
function historySets(ctx,id){return (ctx.history&&ctx.history[id])||[];}
function previousWeight(ctx,id){
 const e=ctx.active?.exercises.findLast?.(x=>x.id===id);
 const own=e&&lastDoneSet(e);if(own&&own.weight!=null)return own.weight;
 const next=e&&e.sets.find(s=>!s.done);if(next&&next.weight!=null&&next.weight>0)return next.weight;
 const h=historySets(ctx,id).filter(s=>s.type!=='warmup');return h.length&&h.at(-1).weight!=null?h.at(-1).weight:null;
}
function choiceButtons(ctx,id,key){
 const vals=[];
 const e=ctx.active?.exercises.findLast?.(x=>x.id===id);
 for(const s of [...(e?e.sets.filter(s=>s.done):[]),...historySets(ctx,id)].reverse()){const x=s[key];if(x!=null&&x>0&&!vals.includes(x))vals.push(x);if(vals.length>=3)break;}
 return vals.sort((a,b)=>a-b);
}
/* правило 5.2–5.3: общее слово («присед») — сначала вариант из текущей тренировки, потом как записывал раньше */
function preferContext(ctx,found,v){
 if(!found||!found.rule||found.score>1)return found.id;
 const g=found.rule.group;
 // общее слово без веса у упражнения, которое бывает своим весом («присел 12»), — своим весом
 if(found.rule.loadedId&&!(v&&v.weight>0))return null;
 if(found.rule.loadedId&&v&&v.weight>0)return found.rule.loadedId;
 const inWorkout=ctx.active?.exercises.slice().reverse().find(e=>groupOf(e.id)===g);
 if(inWorkout)return inWorkout.id;
 const recent=(ctx.recentIds||[]).find(id=>groupOf(id)===g);
 if(recent)return recent;
 return null;
}

/* ---------- Разбор ---------- */
function parse(text,ctx={}){
 const s=clean(text);
 if(!s)return {kind:'empty'};
 const tokens=tokenize(s),str=textOf(tokens),I=W().intents,R=W().replies;
 const B='(?:(?<![\\p{L}\\d])(?=[\\p{L}\\d])|(?<=[\\p{L}\\d])(?![\\p{L}\\d]))';
 const re=k=>new RegExp(I[k].replaceAll('\\b',B),'u');

 // ответ на вопрос бота: голое число (или число с единицей)
 if(ctx.pending&&/^\d+(?:\.\d+)? ?(?:\S+)?$/.test(str)&&tokens.filter(t=>t.n!=null).length===1){
  const p=ctx.pending;
  if(p.field==='exercise')return {kind:'ask',question:R.askExercise,pending:{...p,number:tokens.find(t=>t.n!=null).n}};
  const v=readValues(tokens,p.profile);const val=v[p.field]!=null?v[p.field]:tokens.find(t=>t.n!=null).n;
  return {kind:'edit',target:p.target||'last',changes:{[p.field]:val},answer:true};
 }
 if(re('help').test(str)&&!/\d/.test(str))return {kind:'help',reply:R.help};
 if(re('advice').test(str)){
  const found=findRule(tokens);const id=found?.id||currentExercise(ctx)?.id||null;
  return {kind:'advice',reply:R.advice,exerciseId:id,previous:id?[...(ctx.active?.exercises.findLast?.(e=>e.id===id)?.sets.filter(s=>s.done)||[]),...historySets(ctx,id)].slice(-3):[]};
 }
 if(re('undo').test(str))return {kind:'undo'};
 if(re('remove').test(str))return {kind:'remove',target:'last'};

 // правка веса на следующий подход: «накинул 10», «скинул 5»
 const add=re('addWeight').test(str),drop=re('dropWeight').test(str);
 if((add||drop)&&tokens.some(t=>t.n!=null)){
  const cur=currentExercise(ctx);
  const nums=tokens.map((t,i)=>({t,i})).filter(x=>x.t.n!=null);
  const v=readValues(tokens,lib(ctx,cur?.id)?.profile||'load_reps');
  // число после глагола — шаг веса; повторы — только с «раз»/«на»
  const step=nums[0].t.n;const delta=drop?-step:step;
  const repsNamed=tokens.some(t=>t.n==null&&/^(раз|повтор|повт)/.test(t.t))||/(?:^| )на \d/.test(str.slice(str.indexOf(String(step))+String(step).length));
  if(repsNamed&&v.reps!=null&&v.reps!==step)return {kind:'record',exerciseId:cur?.id||null,weightDelta:delta,sets:[{weight:null,reps:v.reps,seconds:null,distance:null,type:'main'}],needs:cur?null:'exercise'};
  return {kind:'nextWeight',exerciseId:cur?.id||null,delta};
 }

 // поправка последнего подхода
 if(re('correction').test(str)){
  const m=str.match(/(?:^| )не (\d+(?:\.\d+)?)(?: (кг|раз\S*|повт\S*|сек\S*|мин\S*))? а (\d+(?:\.\d+)?)(?: (\S+))?/);
  if(m)return {kind:'edit',target:'last',from:Number(m[1]),to:Number(m[3]),unit:unitOf({t:m[2]||m[4]||''})||null};
  const rest=tokens.filter(t=>!['нет','не','так','исправь','поправь','неправильно','ошибка'].includes(t.t));
  const cur=currentExercise(ctx);
  const v=readValues(rest,lib(ctx,cur?.id)?.profile||'load_reps');
  const changes={};for(const k of ['weight','reps','seconds','distance'])if(v[k]!=null)changes[k]=v[k];
  const explicitUnit=rest.some(t=>unitOf(t));
  if(/подходе был/.test(str)&&v.weight==null&&v.reps!=null&&!explicitUnit){changes.weight=v.reps;delete changes.reps;}
  if(Object.keys(changes).length===1&&!explicitUnit&&!/подходе был/.test(str)){
   const val=Object.values(changes)[0];return {kind:'edit',target:'last',value:val};                     // поле — ближайшее по величине
  }
  if(Object.keys(changes).length)return {kind:'edit',target:'last',changes};
 }

 // повтор того же подхода
 if(re('copy').test(str))return {kind:'copy',target:'last'};

 // упражнение
 const own=findOwn(tokens,ctx);
 let rule=own?null:findRule(tokens);
 let exerciseId=own?.id||null,libraryAmbiguous=null;
 let ruleChoice=null;
 if(!exerciseId&&rule&&rule.rule.ask){
  const pick=[...(ctx.active?.exercises||[])].reverse().map(e=>e.id).concat(ctx.recentIds||[]).find(id=>rule.rule.ask.includes(id));
  if(pick)exerciseId=pick;else ruleChoice=rule.rule.ask;
 }else if(!exerciseId&&rule){
  exerciseId=preferContext(ctx,rule,readValues(tokens,'load_reps'))||rule.id;
 }
 if(!exerciseId){
  const l=findLibrary(tokens,ctx);
  if(l&&l.ids.length===1)exerciseId=l.ids[0];else if(l)libraryAmbiguous=l.ids.slice(0,3);
 }
 const cur=currentExercise(ctx);
 // хват или вид подтягиваний без слова «подтягивания» — к текущему упражнению из семейства
 if(!exerciseId&&cur&&groupOf(cur.id)==='pullup'){
  for(const mod of W().pullUpModifiers){if(anyStem(tokens,mod.stems)&&(!mod.and||anyStem(tokens,mod.and))){exerciseId=mod.id;rule={id:mod.id,score:2,rule:{all:[mod.stems,mod.and||[]]}};break;}}
 }
 const more=re('more').test(str);
 const profileId=exerciseId||cur?.id;
 const v=readValues(tokens,lib(ctx,profileId)?.profile);
 // ответ на «Какое упражнение?»: числа были названы раньше
 if(ctx.pending?.field==='exercise'&&exerciseId&&!hasAny(v)){
  const pv=ctx.pending.values||{};const pn=ctx.pending.number;
  for(const k of ['weight','reps','seconds','distance','sets'])if(pv[k]!=null)v[k]=pv[k];
  if(pn!=null&&!hasAny(v)){const m=metricsOf(lib(ctx,exerciseId)?.profile);v[m.includes('reps')?'reps':m[0]]=pn;}
 }

 // вес на подтягиваниях, брусьях, приседе без снаряда — вариант «с весом» («присел сто на пять» — штанга)
 if(rule?.rule?.loadedId&&exerciseId===rule.id&&v.weight>0&&!v.bodyweight)exerciseId=rule.rule.loadedId;

 // слова, которых бот не знает, при отсутствии упражнения — «В справочнике нет»
 const known=new Set(W().fillers);
 const ruleStems=stemsOfRule(rule?.rule);
 const unknown=tokens.filter((t,i)=>t.n==null&&t.t.length>=3&&!known.has(t.t)&&!unitOf(t)&&!ruleStems.some(st=>t.t.startsWith(st))
  &&!W().warmup.concat(W().work).some(st=>t.t.startsWith(st))&&!(W().unitAlone[t.t]!=null)&&!/^(сделал|подтян|присел|отжал|пробежал|еще)/.test(t.t));

 if(ruleChoice)libraryAmbiguous=ruleChoice;
 if(libraryAmbiguous)return {kind:'ask',question:R.askExercise,buttons:libraryAmbiguous,pending:{field:'exercise',values:v}};
 const deed=tokens.some(t=>t.n!=null)||/(^| )(сделал|делал|выполнил|подход)/.test(str);
 if(!exerciseId&&!more&&unknown.length&&!own&&deed)return {kind:'notFound',reply:R.notFound,action:R.createOwn,name:unknown.map(t=>t.t).join(' ')};
 if(!exerciseId&&!hasAny(v)&&!/подход/.test(str)&&!more){
  return unknown.length||!tokens.length?{kind:'refuse',reply:R.refuse}:{kind:'offer',reply:R.offer};
 }

 const id=exerciseId||cur?.id||null;
 if(!id){
  if(!ctx.active||!cur)return {kind:'ask',question:R.askExercise,pending:{field:'exercise',values:v}};
 }
 const e=lib(ctx,id);const metrics=metricsOf(e?.profile);
 const count=Math.max(1,Math.min(50,v.sets||1));
 const set={weight:v.weight,reps:v.reps,seconds:v.seconds,distance:v.distance,type:v.warmup?'warmup':'main'};
 if(v.perSide)set.perSide=true;
 if(v.added)set.added=true;
 const out={kind:'record',exerciseId:id,sets:Array.from({length:count},()=>({...set}))};
 // «ещё 5», «и ещё 6»: остальное — как в последнем подходе этого упражнения
 if(more&&!exerciseId)out.fromLast=true;
 if(!metrics.includes('weight'))for(const x of out.sets)if(x.weight===0||x.weight==null)delete x.weight;
 // недостающее
 const main=metrics.includes('reps')?'reps':metrics.includes('seconds')?'seconds':metrics[0];
 if(out.sets[0][main]==null&&!(main==='seconds'&&out.sets[0].distance!=null)&&!out.fromLast){
  out.ask={field:main,question:main==='reps'?R.askReps:R.askTime,buttons:choiceButtons(ctx,id,main)};
 }
 if(metrics.includes('weight')&&out.sets[0].weight==null&&!out.fromLast){
  const pw=previousWeight(ctx,id);
  for(const x of out.sets)x.weight=pw;           // решение 4: прошлый вес, виден в подтверждении; нет — пусто
  out.weightFromPast=pw!=null;
 }
 return out;
}

/* ---------- Выполнение на простой модели (для проверки и для экрана) ----------
   В приложении то же действие идёт через настоящие функции: отметка подхода — toggleWorkoutSetDone, новый подход — addWorkoutSet,
   новое упражнение — pickExercise, пустая тренировка — startWorkout. Здесь — та же логика на обычных объектах. */
function clone(x){return JSON.parse(JSON.stringify(x));}
function nearestField(set,value){
 let best=null,score=Infinity;
 for(const k of ['weight','reps','seconds','distance']){const old=set[k];if(old==null||old===0)continue;const d=Math.abs(Math.log(value/old));if(d<score){score=d;best=k;}}
 return best||'reps';
}
function apply(state,action,ctx){
 const snap=clone({active:state.active,lastExerciseIndex:state.lastExerciseIndex,pending:state.pending});
 const log=()=>{state.undo=state.undo||[];state.undo.push(snap);};
 const lastEx=()=>state.active&&state.active.exercises[state.lastExerciseIndex??-1];
 const lastSet=()=>{const e=lastEx();return e?[...e.sets].reverse().find(s=>s.done):null;};
 state.reply=null;
 switch(action.kind){
  case 'record':{
   if(!action.exerciseId){state.reply='Какое упражнение?';return state;}
   if(action.needs==='exercise'){state.reply='Какое упражнение?';return state;}
   log();state.pending=null;
   if(!state.active){state.active={exercises:[],startedByBot:true};}
   let ei=-1;for(let i=state.active.exercises.length-1;i>=0;i--)if(state.active.exercises[i].id===action.exerciseId){ei=i;break;}
   if(ei<0){state.active.exercises.push({id:action.exerciseId,sets:[]});ei=state.active.exercises.length-1;}
   const e=state.active.exercises[ei],prev=[...e.sets].reverse().find(s=>s.done);
   for(const x of action.sets){
    const set={...x};
    if(action.fromLast&&prev)for(const k of ['weight','reps','seconds','distance'])if(set[k]==null&&prev[k]!=null)set[k]=prev[k];
    if(action.weightDelta!=null){const base=prev?.weight??0;set.weight=base+action.weightDelta;}
    const slot=e.sets.find(s=>!s.done);
    if(slot){for(const k of ['weight','reps','seconds','distance'])if(set[k]===undefined&&slot[k]!=null)set[k]=slot[k];Object.assign(slot,set,{done:true});}
    else e.sets.push({...set,done:true});
   }
   state.lastExerciseIndex=ei;
   if(action.ask){const idx=e.sets.filter(s=>s.done).length-1;state.pending={field:action.ask.field,target:'last'};state.reply=action.ask.question;}
   return state;
  }
  case 'copy':{const s=lastSet();if(!s){state.reply='Нечего повторить';return state;}log();lastEx().sets.push({...clone(s)});return state;}
  case 'edit':{
   const s=lastSet();if(!s){state.reply='Нечего исправить';return state;}log();
   if(action.changes)Object.assign(s,action.changes);
   else if(action.from!=null){const k=action.unit==='weight'?'weight':(['weight','reps','seconds','distance'].find(k=>s[k]===action.from)||nearestField(s,action.to));s[k]=action.to;}
   else if(action.value!=null)s[nearestField(s,action.value)]=action.value;
   if(action.answer)state.pending=null;
   return state;
  }
  case 'remove':{const e=lastEx(),s=lastSet();if(!s){state.reply='Нечего убрать';return state;}log();e.sets.splice(e.sets.lastIndexOf(s),1);state.reply='Вернуть';return state;}
  case 'undo':{const u=state.undo?.pop();if(!u){state.reply='Нечего отменить';return state;}Object.assign(state,u);return state;}
  case 'nextWeight':{
   const e=lastEx();if(!e){state.reply='Какое упражнение?';return state;}log();
   const prev=[...e.sets].reverse().find(s=>s.done);let slot=e.sets.find(s=>!s.done);
   if(!slot){slot={...clone(prev||{}),done:false};e.sets.push(slot);}
   slot.weight=(prev?.weight??slot.weight??0)+action.delta;return state;
  }
  case 'ask':{state.pending=action.pending||null;state.reply=action.question;return state;}
  default:state.reply=action.reply||null;return state;
 }
}
function contextOf(state,base){
 return {...base,active:state.active,lastExerciseIndex:state.lastExerciseIndex,pending:state.pending};
}
function confirmLine(action,ctx,sets=action.sets){
 if(action.kind!=='record')return '';
 const e=lib(ctx,action.exerciseId),s=sets[0]||{},parts=[];
 const n=sets.length;
 const w=s.weight!=null&&s.weight>0?(s.added?'+':'')+s.weight+' кг':'',r=s.reps!=null?String(s.reps):'',t=s.seconds!=null?Math.floor(s.seconds/60)+':'+String(s.seconds%60).padStart(2,'0'):'',d=s.distance!=null?(s.distance>=1000?s.distance/1000+' км':s.distance+' м'):'';
 const core=[w,r].filter(Boolean).join(' × ');
 if(n>1)parts.push(n+' × '+(r||'?')+(w?' · '+w:''));else if(core)parts.push(core);
 if(d)parts.push(d);if(t)parts.push(t);if(s.perSide)parts.push('на сторону');if(s.type==='warmup')parts.push('разминка');
 return (e?.name||action.exerciseId)+(parts.length?' · '+parts.join(' · '):'');
}

const api={clean,tokenize,parse,apply,contextOf,confirmLine,metricsOf};
root.HappySportBot=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
