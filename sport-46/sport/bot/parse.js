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
   словаря, один вопрос с кнопками. — Claude · 12.12.2026
   Независимая сверка 12.12.2026 (фразы «Ф…»): число, которому не нашлось места, не теряется — перечисление «10, 8, 6» даёт
   три подхода, а непонятное — вопрос; одиночное число у упражнения с весом сверяется с прошлым подходом («85» после 80 × 8 — вес);
   вопрос без чисел ничего не записывает; «=слово» в словаре — слово целиком; два упражнения в одной фразе — две записи,
   одна отмена; «не жим, а присед» переносит подход. — Claude · 12.12.2026 */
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
 s=s.replace(/\d+(?:,\d+){2,}/g,m=>m.replaceAll(',',' ')).replace(/(\d),(\d)/g,'$1.$2').replace(/(\d+):(\d\d):(\d\d)(?!\d)/g,(m,h,mi,se)=>(Number(h)*60+Number(mi))+' мин '+se+' сек').replace(/(\d+):(\d\d)(?!\d)/g,'$1 мин $2 сек');   // «бег 10 км за 1:04:30» — 64 мин 30 сек (20.12.2026)                       // «планка 1:30», «бег 27:30"
 // «3х10 60»: один крестик, слева до 10 и есть ещё число — подходы × повторы; иначе «60х10» — вес × повторы
 const cross=s.match(/\d+(?:\.\d+)?\s*[x×х*]\s*\d+/g)||[];
 if(cross.length===1&&parseFloat(cross[0])<=10)   // «5х5» — пять подходов по 5, вес прошлый (Астамур 12.12.2026)
 s=s.replace(/(\d+)\s*[x×х*]\s*(\d+)/,'$1 подходов по $2');
 s=s.replace(/(\d)\s*[x×х*]\s*(\d)/g,'$1 на $2');
 s=s.replace(/\+\s*(\d)/g,'плюс $1');
 s=s.replace(/(\d)([а-я])/g,'$1 $2').replace(/([а-я])(\d)/g,'$1 $2');
 s=s.replace(/(^|\s)(?<!\d\s)час(?=\s|$)/g,'$11 час');   // «бег 10 км за час четыре минуты» — 1 час (20.12.2026)
 s=s.replace(/\.(?!\d)/g,' ¦ ').replace(/[,;]/g,' ¦ ').replace(/[^а-яa-z0-9.\s¦-]/g,' ').replace(/(^|\s)-|-(\s|$)/g,' ').replace(/\s+/g,' ').trim();
 // ошибки распознавания и устойчивые обороты — из словаря, сначала длинные
 const fixes=Object.entries(W().fixes).sort((a,b)=>b[0].length-a[0].length);
 for(const [from,to] of fixes)s=s.replace(new RegExp('(^|\\s)'+from.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?=\\s|$)','g'),'$1'+to);
 return s.replace(/\s+/g,' ').trim();
}
function tokenize(s){
 const idx=numbers(),out=[],solid=new Set(W().numbersSolid||[]);let brk=false;
 for(const t of s.split(' ').filter(Boolean)){
  if(t==='¦'){brk=true;continue;}                                  // запятая или точка: помета на следующем слове
  const tok=/^\d+(?:\.\d+)?$/.test(t)?{t,n:Number(t),word:false}:idx.has(t)?{t,n:idx.get(t),word:!solid.has(t)}:{t};
  if(brk&&out.length)tok.brk=true;brk=false;out.push(tok);
 }
 // числа словами подряд складываются: «сто двадцать пять»
 for(let i=1;i<out.length;i++){
  const a=out[i-1],b=out[i];
  if(!(a.word&&b.word&&!b.brk&&Number.isInteger(a.n)&&Number.isInteger(b.n)))continue;      // «сотку пять», «сто двадцать, три» — не складываются
  const ok=(a.n>=100&&a.n%100===0&&b.n<100)||(a.n>=20&&a.n<100&&a.n%10===0&&b.n<10)||(a.n>100&&a.n%10===0&&a.n%100!==0&&b.n<10);
  if(ok){a.n+=b.n;a.t+=' '+b.t;out.splice(i,1);i--;}
 }
 // «82 с половиной» — 82.5 (оборот из словаря)
 for(const h of W().half||[]){const w=h.split(' ');
  for(let i=0;i<out.length;i++)if(out[i].n!=null&&w.every((x,k)=>out[i+1+k]&&out[i+1+k].n==null&&out[i+1+k].t===x)){out[i].n+=0.5;out.splice(i+1,w.length);}
 }
 return out;
}
const textOf=tokens=>tokens.map(x=>x.n!=null?String(x.n):x.t).join(' ');
/* основа сравнивается с началом слова; «=слово» — только слово целиком («=жал» не ловит «жалко») */
const starts=(t,s)=>s[0]==='='?t===s.slice(1):t.startsWith(s);
function hasStem(tokens,stem,from=0,to=tokens.length){
 if(stem.includes(' ')){const s=' '+textOf(tokens.slice(from,to))+' ';return s.includes(' '+stem);}
 for(let i=from;i<to;i++)if(tokens[i].n==null&&starts(tokens[i].t,stem))return true;
 return false;
}
const stemAt=(tok,stems)=>!!tok&&tok.n==null&&stems.some(s=>!s.includes(' ')&&starts(tok.t,s));
const anyStem=(tokens,stems)=>stems.some(s=>hasStem(tokens,s));

/* ---------- Упражнение ---------- */
function similar(a,b){
 if(a===b)return true;
 if(a.length<4||b.length<4)return false;
 let p=0;while(p<a.length&&p<b.length&&a[p]===b[p])p++;
 return p>=Math.max(4,Math.max(a.length,b.length)-3,Math.min(a.length,b.length)-2);   // «молодец» — не «молотки"
}
const SMALL=new Set(['с','со','на','в','во','и','у','к','для','от','из','по','за']);
function phraseWords(name){return clean(name).split(' ').filter(w=>w&&w!=='¦'&&!SMALL.has(w)&&!/^\d/.test(w));}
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
 const is=list=>list.some(s=>s.length<=2?t===s:starts(t,s));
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
/* одиночное число у упражнения с весом: к чему оно ближе в прошлом подходе («85» после 80 × 8 — вес); прошлого нет — больше предела повторов из словаря */
function weightLike(n,ref){
 if(ref&&ref.weight>0&&ref.reps>0)return Math.abs(Math.log(n/ref.weight))<0.5*Math.abs(Math.log(n/ref.reps));
 return n>(W().limits?.repsMax||30);
}
/* ref — прошлый подход упражнения; cont — продолжение перечисления («10, 8, 6»). Число, которому не нашлось места,
   не теряется: v.stop — с какого слова начинается следующий подход. */
function readValues(tokens,profile,ref,cont){
 const v={weight:null,reps:null,seconds:null,distance:null,sets:null,perSide:false,added:false,bodyweight:false,warmup:null,stop:-1,cut:-1,weightBare:false,lost:false};
 const m=metricsOf(profile),two=m.includes('weight')&&m.includes('reps'),bare=[],used=new Set(),times=new Set(),D=W();
 let lastPut=-1;
 const halt=i=>{const b=bare.find(b=>b.i>lastPut&&!used.has(b.i));v.stop=b?Math.min(b.i,i):i;};
 const put=(k,x,i)=>{if(v[k]!=null){halt(i);return false;}v[k]=x;used.add(i);lastPut=i;return true;};
 const before=(i,list)=>{const s=' '+textOf(tokens.slice(0,i));return list.some(p=>s.endsWith(' '+p));};
 for(let i=0;i<tokens.length&&v.stop<0;i++){
  const tok=tokens[i];if(tok.n==null)continue;
  const n=tok.n,next=tokens[i+1],prev=tokens[i-1],prev2=tokens[i-2],u=unitOf(next),po=!!prev&&prev.t==='по';
  if(stemAt(next,D.notCount||[]))continue;                                                                    // «одну руку», «двумя гантелями» — не повторы
  const each=po&&prev2&&prev2.n==null&&/^(гантел|гир|блин)/.test(prev2.t)&&v.weight==null;                     // «гантели по 16»
  if(po&&bare.length&&!each){
   const heavy=u==='weight'||(!u&&two&&v.weight==null&&n>(D.limits?.repsMax||30));                             // «8 по 80»: 80 — вес, 8 — повторы
   if(heavy&&v.reps==null){const b=bare.pop();v.reps=b.n;used.add(b.i);if(!u){put('weight',n,i);continue;}}
   else if(!heavy&&v.sets==null&&two&&v.weight==null&&bare.at(-1).n>10){const b=bare.pop();put('weight',b.n,b.i);}    // «жим 60 по 10», «гиря 24 по 15»: больше 10 — вес, как у «5х5» (18.12.2026)
   else if(!heavy&&v.sets==null)v.sets=bare.pop().n;                                                           // «3 по 10», «3 по 40 секунд»
  }
  if(u){used.add(i+1);
   if(u==='weight'){if(prev&&prev.t==='плюс')v.added=true;put('weight',n,i);continue;}
   if(u==='sets'){put('sets',n,i);continue;}
   if(u==='reps'){put('reps',n,i);continue;}
   if(u==='km'){put('distance',Math.round(n*1000),i);continue;}
   if(u==='m'){put('distance',n,i);continue;}
   if(times.has(u)||(v.seconds!=null&&!times.size)){halt(i);break;}                                            // «40 секунд, 35 секунд» — два подхода
   times.add(u);v.seconds=(v.seconds||0)+Math.round(n*(u==='min'?60:u==='hour'?3600:1));used.add(i);lastPut=i;continue;
  }
  if(prev&&unitOf(prev)==='reps'&&!(prev2&&prev2.n!=null)){put('reps',n,i);continue;}                          // «раз двенадцать», «штук 8»
  if(prev&&before(i,D.weightBefore)&&!before(i,D.bodyweight)){if(prev.t==='плюс')v.added=true;put('weight',n,i);continue;}   // «с 60», «плюс 20», «с весом 15»
  if(po){
   if(each){put('weight',n,i);continue;}
   if(!bare.length&&v.sets==null&&v.weight==null&&two&&next&&next.t==='на'&&tokens[i+2]&&tokens[i+2].n!=null){put('weight',n,i);continue;}   // «по 14 на 10»
   put('reps',n,i);continue;
  }
  if(prev&&prev.t==='на'&&(bare.length||v.weight!=null)&&v.reps==null){
   if(bare.length&&v.weight==null){const b=bare.pop();v.weight=b.n;used.add(b.i);}
   put('reps',n,i);continue;
  }
  bare.push({n,i});
 }
 const end=v.stop<0?tokens.length:v.stop;
 // минута, час, километр без числа; «минуту двадцать» — 1:20, «час десять» — 1:10:00
 for(let i=0;i<end;i++){
  const t=tokens[i];if(t.n!=null)continue;const a=D.unitAlone[t.t];
  if(a==null||(tokens[i-1]&&tokens[i-1].n!=null))continue;
  if(/^километр/.test(t.t)){if(v.distance==null)v.distance=a;continue;}
  if(v.seconds!=null)continue;
  v.seconds=a;
  const b=bare.find(b=>b.i===i+1&&!used.has(b.i));
  if(b&&Number.isInteger(b.n)&&b.n<60){v.seconds+=a>=3600?b.n*60:b.n;used.add(b.i);lastPut=Math.max(lastPut,b.i);}
 }
 if(anyStem(tokens,D.perSide))v.perSide=true;
 if(anyStem(tokens,D.bodyweight)){v.bodyweight=true;if(v.weight==null)v.weight=0;}
 if(anyStem(tokens,D.addedLoad.filter(s=>s!=='плюс')))v.added=true;
 // оставшиеся голые числа — по показателям упражнения
 const rest=bare.filter(b=>!used.has(b.i)&&b.i<end);
 if(two&&!cont&&rest.length===2&&v.weight==null&&v.reps==null&&!weightLike(rest[0].n,ref)&&weightLike(rest[1].n,ref)){   // «жим 8 80»
  v.reps=rest[0].n;v.weight=rest[1].n;v.weightBare=true;rest.length=0;
 }
 for(const {n,i} of rest){
  let k=null;
  if(two&&v.weight==null&&v.reps==null)k=cont||rest.length===1?(weightLike(n,ref)?'weight':'reps'):'weight';
  else if(m.includes('reps')&&v.reps==null)k='reps';
  else if(m.includes('weight')&&v.weight==null&&!cont)k='weight';
  else if(m.includes('seconds')&&v.seconds==null&&!(m.includes('reps')&&v.reps!=null))k='seconds';
  if(!k){if(i<lastPut){v.lost=true;continue;}v.stop=i;break;}                                               // число повисло посреди фразы — переспросим
  lastPut=Math.max(lastPut,i);
  // время без единицы: кардио — минуты; удержание — секунды, но «планка 2» — две минуты (предел в словаре)
  v[k]=k==='seconds'&&(!/hold|timed/.test(profile||'')||n<=(D.limits?.holdMinutesMax||0))?n*60:n;if(k==='weight')v.weightBare=true;
 }
 // слова после последнего числа подхода относятся уже к следующему («… потом рабочий 80 на 6»)
 if(v.stop>=0){v.cut=lastPut+1;if(unitOf(tokens[v.cut])&&v.cut<v.stop)v.cut++;v.cut=Math.min(v.cut,v.stop);}
 const own=v.cut>0?tokens.slice(0,v.cut):tokens;
 if(anyStem(own,D.warmup))v.warmup=true;else if(anyStem(own,D.work))v.warmup=false;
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
function currentExercise(ctx,advance){
 const w=ctx.active;if(!w||!w.exercises.length)return null;
 if(ctx.lastExerciseIndex!=null&&w.exercises[ctx.lastExerciseIndex]){
  const e=w.exercises[ctx.lastExerciseIndex];
  // запланированная тренировка (19.12.2026): все подходы упражнения отмечены, у следующего есть пустые — число без названия идёт туда; «ещё 10» — по-прежнему сюда
  if(advance&&e.sets.length&&e.sets.every(s=>s.done)){const n=w.exercises.slice(ctx.lastExerciseIndex+1).find(x=>x.sets.length&&x.sets.some(s=>!s.done)&&!x.sets.some(s=>s.done));if(n)return n;}
  return e;
 }
 for(let i=w.exercises.length-1;i>=0;i--)if(w.exercises[i].sets.some(s=>s.done))return w.exercises[i];
 return w.exercises[w.exercises.length-1];
}
function lastDoneSet(e){return e?[...e.sets].reverse().find(s=>s.done)||null:null;}
function historySets(ctx,id){return (ctx.history&&ctx.history[id])||[];}
function refSet(ctx,id){const e=ctx.active?.exercises.findLast?.(x=>x.id===id);return (e&&lastDoneSet(e))||historySets(ctx,id).filter(s=>s.type!=='warmup').at(-1)||null;}
/* упражнение, названное в кусочке фразы («не жим, а присед»); общее слово с вопросом — не выбираем */
function namedId(tokens,ctx,loaded){
 const own=findOwn(tokens,ctx);if(own)return own.id;
 const r=findRule(tokens);if(r)return r.id&&r.rule.loadedId&&loaded?r.rule.loadedId:r.id;
 const l=findLibrary(tokens,ctx);return l&&l.ids.length===1?l.ids[0]:null;
}
function previousWeight(ctx,id){
 const e=ctx.active?.exercises.findLast?.(x=>x.id===id);
 const next=e&&e.sets.find(s=>!s.done);if(next&&next.weight!=null&&next.weight>0)return next.weight;      // «накинул 10» уже лежит в следующем подходе
 const own=e&&lastDoneSet(e);if(own&&own.weight!=null)return own.weight;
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
 if(!found||!found.rule||found.score>1||!found.rule.general)return found.id;                // «гравитрон», «гакк» — точное слово, контекст не подменяет
 const g=found.rule.group;
 // «жим» после «жим ногами», «подтянулся» после «обратным хватом» — то упражнение, которое делают сейчас (5.2)
 const cur=currentExercise(ctx),word=found.rule.all[0];
 if(cur&&cur.id!==found.id&&!(/added_load/.test(lib(ctx,cur.id)?.profile||'')&&!(v&&v.weight>0))
  &&W().exercises.some(r=>r.id===cur.id&&r.all.some(gr=>gr.some(st=>word.includes(st)))))return cur.id;
 // общее слово без веса у упражнения, которое бывает своим весом («присел 12»), — своим весом
 if(found.rule.loadedId&&!(v&&v.weight>0))return null;
 // «подтягивания 10 8 6», «присел 20 15 12» — подходы своим весом, а не 10 кг и не 20 кг
 if(found.rule.loadedId&&v&&v.weight>0)return v.weightBare&&(found.rule.loadedSaid||(v.stop>=0&&v.weight<=(W().limits?.repsMax||30)))?null:found.rule.loadedId;
 const inWorkout=ctx.active?.exercises.slice().reverse().find(e=>groupOf(e.id)===g);
 if(inWorkout)return inWorkout.id;
 const recent=(ctx.recentIds||[]).find(id=>groupOf(id)===g);
 if(recent)return recent;
 return null;
}

/* ---------- Разбор ---------- */
// Номер скорой по стране телефона: часовой пояс → номер из словаря, иначе 112.
function emergency(zone){
 const E=W().emergency||{};let z=zone;
 try{z=z||Intl.DateTimeFormat().resolvedOptions().timeZone||'';}catch(e){z=z||'';}
 if(E[z])return E[z];
 const prefix=Object.keys(E).filter(k=>k.endsWith('/')&&z.startsWith(k)).sort((a,b)=>b.length-a.length)[0];
 return prefix?E[prefix]:'112';
}
function parse(text,ctx={}){
 const s=clean(text);
 const tokens=tokenize(s);
 if(!tokens.length)return {kind:'empty'};
 const str=textOf(tokens),I=W().intents,R=W().replies;
 const B='(?:(?<![\\p{L}\\d])(?=[\\p{L}\\d])|(?<=[\\p{L}\\d])(?![\\p{L}\\d]))';
 const re=k=>new RegExp(I[k].replaceAll('\\b',B),'u');

 // острые жалобы на тренировке — раньше всего (Астамур 20.12.2026): подход не пишется, готовый текст с номером скорой
 if(re('health').test(str))return {kind:'health',reply:R.health.replace('{n}',emergency(ctx.timeZone))};
 // команды и вопросы (задание 2, 19.12.2026): bot/commands-ru.js; фраза-команда никогда не пишет подход
 if(root.HappySportBotCommands&&!ctx.noCommands){
  const h={clean,tokenize,textOf,exerciseIn:t=>{const tk=tokenize(clean(t)),r=findRule(tk),act=ctx.active?.exercises||[];                 // сначала то, что уже в тренировке
   if(r)for(const id of [r.id,r.rule.loadedId])if(id&&act.some(e=>e.id===id))return id;
   return namedId(tk,ctx,true);},parseRest:t=>parse(t,{...ctx,noCommands:true})};
  let c=root.HappySportBotCommands(text,ctx,h);
  for(const more of root.HappySportBotCommandsMore||[]){if(c)break;c=more(text,ctx,h);}            // пачки 2–4 (19.12.2026): bot/commands-s*.js
  if(c){if(c.kind==='rest'&&c.exerciseId==='rest')c.exerciseId=null;return c;}
 }
 // запуск тренировки по фразе (19.12.2026): «начни тренировку: жим лёжа на уличном, 4 подхода, перерыв 3 минуты»
 if(re('plan').test(str)||(re('planAdd').test(str)&&/подход|сет/.test(str)))return plan(s,ctx);

 // ответ на вопрос бота: голое число (или число с единицей)
 const idle=new Set(W().fillers);
 const nums=tokens.filter(t=>t.n!=null).length,alone=tokens.some(t=>t.n==null&&W().unitAlone[t.t]!=null);
 if(ctx.pending&&(nums===1||(!nums&&alone&&ctx.pending.field==='seconds'))&&tokens.every(t=>t.n!=null||unitOf(t)||idle.has(t.t)||W().unitAlone[t.t]!=null)&&!re('more').test(str)){
  const p=ctx.pending;
  if(p.field==='exercise'&&!nums)return {kind:'ask',question:R.askExercise,pending:p};
  if(p.field==='exercise')return {kind:'ask',question:R.askExercise,pending:{...p,number:tokens.find(t=>t.n!=null).n}};
  const v=readValues(tokens,p.field==='seconds'?lib(ctx,currentExercise(ctx)?.id)?.profile||'hold':'reps');const val=v[p.field]!=null?v[p.field]:tokens.find(t=>t.n!=null)?.n;
  if(val==null)return {kind:'ask',question:p.field==='seconds'?R.askTime:R.askReps,pending:p};
  return {kind:'edit',target:p.target||'last',changes:{[p.field]:val},answer:true};
 }
 if(re('help').test(str)&&!/\d/.test(str))return anyStem(tokens,W().helpTopics)?{kind:'help',reply:R.help}:{kind:'offer',reply:R.offer};
 if(re('advice').test(str)){
  const found=findRule(tokens);const id=found?.id||currentExercise(ctx)?.id||null;
  return {kind:'advice',reply:R.advice,exerciseId:id,previous:id?[...(ctx.active?.exercises.findLast?.(e=>e.id===id)?.sets.filter(s=>s.done)||[]),...historySets(ctx,id)].slice(-3):[]};
 }
 if(re('offTopic').test(str)||(re('question').test(str)&&!tokens.some(t=>t.n!=null)))return {kind:'refuse',reply:R.refuse};
 if(re('undo').test(str))return {kind:'undo'};
 if(re('remove').test(str))return {kind:'remove',target:'last'};

 // правка веса на следующий подход: «накинул 10», «скинул 5»
 const add=re('addWeight').test(str),drop=re('dropWeight').test(str);
 if((add||drop)&&tokens.some(t=>t.n!=null)){
  const cur=currentExercise(ctx);
  const nums=tokens.map((t,i)=>({t,i})).filter(x=>x.t.n!=null);
  const v=readValues(tokens,lib(ctx,cur?.id)?.profile||'load_reps');
  // число после глагола — шаг веса; повторы — только с «раз»/«на»
  const step=nums[0].t.n;const delta=(drop?-step:step)*(anyStem(tokens,W().bothSides)?2:1);                 // «по 5 с каждой стороны» — 10
  if(nums.length>=2&&v.reps!=null)return {kind:'record',exerciseId:cur?.id||null,weightDelta:delta,sets:[{weight:null,reps:v.reps,seconds:null,distance:null,type:'main'}],needs:cur?null:'exercise'};
  return {kind:'nextWeight',exerciseId:cur?.id||null,delta};
 }

 // поправка последнего подхода
 if(re('correction').test(str)){
  const m=str.match(/(?:^| )не (\d+(?:\.\d+)?)(?: (кг|раз\S*|повт\S*|сек\S*|мин\S*))? а (\d+(?:\.\d+)?)(?: (\S+))?/);
  if(m)return {kind:'edit',target:'last',from:Number(m[1]),to:Number(m[3]),unit:unitOf({t:m[2]||m[4]||''})||null};
  const cur=currentExercise(ctx),last=lastDoneSet(cur);
  const v=readValues(tokens,lib(ctx,cur?.id)?.profile||'load_reps');
  const changes={};for(const k of ['weight','reps','seconds','distance'])if(v[k]!=null)changes[k]=v[k];
  const explicitUnit=tokens.some(t=>unitOf(t))||/(^| )вес /.test(str);
  const wasWeight=/подходе был|(^| )вес /.test(str);
  if(wasWeight&&v.weight==null&&v.reps!=null&&!tokens.some(t=>unitOf(t))){changes.weight=v.reps;delete changes.reps;}
  if(v.warmup!=null&&(!Object.keys(changes).length||/(^| )это был/.test(str)))changes.type=v.warmup?'warmup':'main';   // «это была разминка»
  // «не жим, а присед», «нет, жим 80 на 8» после приседа: подход переезжает в названное упражнение
  const ai=tokens.findIndex(t=>t.t==='а'),named=namedId(ai>0?tokens.slice(ai+1):tokens,ctx,(changes.weight??last?.weight)>0);
  const move=named&&cur&&named!==cur.id?named:null;
  if(Object.keys(changes).length===1&&!explicitUnit&&!wasWeight&&changes.type==null&&!move){
   const val=Object.values(changes)[0];return {kind:'edit',target:'last',value:val};                     // поле — ближайшее по величине
  }
  if(Object.keys(changes).length||move)return {kind:'edit',target:'last',changes,...(move?{exerciseId:move}:{})};
  if(!tokens.some(t=>t.n!=null)&&!named)return {kind:'ask',question:R.askFix,pending:ctx.pending||null};
 }

 // повтор того же подхода
 if(re('copy').test(str))return {kind:'copy',target:'last',count:Math.max(1,Math.min(10,tokens.find(t=>t.n!=null)?.n||1))};

 // два упражнения в одной фразе: «подтянулся 10 раз, отжался 20» — второе начинается после числа, запятой или «и», «потом»
 const names=t=>findOwn(t,ctx)||findRule(t);
 for(let j=1;j<tokens.length;j++){
  const t=tokens[j],pr=tokens[j-1];
  if(t.n!=null||!(t.brk||pr.n!=null||unitOf(pr)||W().then.includes(pr.t))||!tokens.slice(0,j).some(x=>x.n!=null)||!tokens.slice(j).some(x=>x.n!=null))continue;
  if(!stemAt(t,W().exercises.flatMap(r=>r.all[0]))&&!findOwn([t],ctx))continue;
  if(!names(tokens.slice(0,j))||!names(tokens.slice(j)))continue;
  const a=parse(textOf(tokens.slice(0,j)),ctx),b=parse(textOf(tokens.slice(j)),{...ctx,pending:null});
  if(a.kind==='record'&&b.kind==='record'&&a.exerciseId&&b.exerciseId&&!a.ask){a.next=b;return a;}
  break;
 }

 // упражнение
 const own=findOwn(tokens,ctx);
 let rule=own?null:findRule(tokens);
 // выбор кнопкой на «Какое упражнение?»: та же фраза ещё раз, упражнение уже названо (чат, 18.12.2026)
 let exerciseId=ctx.chosenId||own?.id||null,libraryAmbiguous=null;
 let ruleChoice=null;
 if(!exerciseId&&rule&&rule.rule.ask){
  const pick=[...(ctx.active?.exercises||[])].reverse().map(e=>e.id).concat(ctx.recentIds||[]).find(id=>rule.rule.ask.includes(id));
  if(pick)exerciseId=pick;else ruleChoice=rule.rule.ask;
 }else if(!exerciseId&&rule){
  // одно голое число у «присед 60» — вес, только если вариант с весом уже в тренировке и число похоже на его вес; иначе повторы («приседания 50»)
  const L=rule.rule.loadedId,lr=L&&ctx.active?.exercises.some(e=>e.id===L)?refSet(ctx,L):null;
  exerciseId=preferContext(ctx,rule,readValues(tokens,'load_reps',lr&&lr.weight>0&&lr.reps>0?lr:{weight:1e9,reps:1}))||rule.id;
 }
 if(!exerciseId){
  const l=findLibrary(tokens,ctx);
  if(l&&l.ids.length===1)exerciseId=l.ids[0];else if(l)libraryAmbiguous=l.ids.slice(0,3);
 }
 const cur=currentExercise(ctx,!re('more').test(str));
 // хват или вид подтягиваний без слова «подтягивания» — к текущему упражнению из семейства
 if(!exerciseId&&cur&&groupOf(cur.id)==='pullup'){
  for(const mod of W().pullUpModifiers){if(anyStem(tokens,mod.stems)&&(!mod.and||anyStem(tokens,mod.and))){exerciseId=mod.id;rule={id:mod.id,score:2,rule:{all:[mod.stems,mod.and||[]]}};break;}}
 }
 const more=re('more').test(str);
 const profileId=exerciseId||cur?.id;
 const profile=lib(ctx,profileId)?.profile,ref=refSet(ctx,profileId);
 const v=readValues(tokens,profile,ref),series=[v];
 // перечисление: «10, 8, 6», «80 на 8, 85 на 6» — каждый кусок свой подход
 for(let from=v.cut;from>0&&series.length<20;){
  const p=series.at(-1),x=readValues(tokens.slice(from),profile,{weight:p.weight??ref?.weight,reps:p.reps??ref?.reps},true);
  if(!hasAny(x)||x.cut===0)break;
  if(x.warmup==null)x.warmup=p.warmup;
  series.push(x);from=x.stop<0?-1:from+x.cut;
 }
 if(series.some(x=>x.lost))return {kind:'ask',question:R.askAgain,pending:ctx.pending||null};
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
 const out={kind:'record',exerciseId:id,sets:[]};
 for(const x of series){
  const set={weight:x.weight,reps:x.reps,seconds:x.seconds,distance:x.distance,type:x.warmup?'warmup':'main'};
  if(set.weight==null&&out.sets.length&&metrics.includes('weight'))set.weight=out.sets.at(-1).weight;        // «80 на 8, 7, 6» — вес тот же
  if(v.perSide)set.perSide=true;
  if(v.added||(set.weight>0&&/added_load/.test(e?.profile||'')))set.added=true;
  for(const k of ['reps','seconds','distance'])if(e&&!metrics.includes(k))set[k]=null;                         // «жим 80 на 8, отдых 2 минуты» — отдых не часть подхода
  for(let k=Math.max(1,x.sets||1);k>0&&out.sets.length<50;k--)out.sets.push({...set});
 }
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
  for(const x of out.sets)if(x.weight==null)x.weight=pw;           // решение 4: прошлый вес, виден в подтверждении; нет — пусто
  out.weightFromPast=pw!=null;
 }
 return out;
}

/* Запуск тренировки: куски фразы через запятую, «потом», «затем», «и» — упражнение начинает новый пункт; число подходов,
   повторы, вес и перерыв относятся к своему пункту. Перерыв назван один раз — для всех пунктов. Без единицы: до 10 — минуты. */
function plan(s,ctx){
 const I=W().intents,REST=new RegExp(I.rest,'u');
 const drop=new RegExp('(?:^| )(?:начни|начинай|начнем|начинаем|начать|запусти|запускай|запустить|создай|создать|собери|сделай|давай|старт|стартуй|новая|новую|мне|пожалуйста|добавь|добавить|добавим|запланируй|план|тренировку|тренировка|тренировки|на сегодня|с|со)(?= |$)','gu');
 const chunks=s.split(/ ¦ | потом | затем | после этого | и /).map(x=>x.trim()).filter(Boolean);
 const items=[],missing=[];let rests=[],cur=null;
 for(const raw of chunks){
  let tokens=tokenize(raw.replace(drop,' ').replace(/\s+/g,' ').trim());if(!tokens.length)continue;
  let str=textOf(tokens),rest=null;const m=str.match(REST);
  if(m){const n=Number(m[1]??m[3]),u=(m[2]??m[4]??'');rest=Math.round(/^сек|^с$/.test(u)?n:/^мин/.test(u)?n*60:n<=10?n*60:n);str=(str.slice(0,m.index)+' '+str.slice(m.index+m[0].length)).trim();tokens=tokenize(str);rests.push(rest);}
  const own=findOwn(tokens,ctx),rule=own?null:findRule(tokens),l=own||rule?null:findLibrary(tokens,ctx);
  const id=own?.id||rule?.id||(l&&l.ids[0])||null;
  if(id){cur={exerciseId:id,sets:null,rest,weight:null,reps:null,seconds:null,distance:null};items.push(cur);}
  else if(tokens.some(t=>t.n==null&&t.t.length>=3&&!/^(подход|сет|раз|по|на|кг|мин|сек)/.test(t.t))&&!tokens.some(t=>/^(подход|сет)/.test(t.t))){missing.push(textOf(tokens));continue;}
  if(!cur){continue;}
  if(rest!=null)cur.rest=rest;
  const v=readValues(tokens,lib(ctx,cur.exerciseId)?.profile,null);
  const nsets=tokens.findIndex(t=>/^(подход|сет)/.test(t.t));
  if(nsets>0&&tokens[nsets-1].n!=null)cur.sets=tokens[nsets-1].n;else if(v.sets!=null)cur.sets=v.sets;
  for(const k of ['weight','reps','seconds','distance'])if(v[k]!=null)cur[k]=v[k];
 }
 if(rests.length===1)for(const x of items)if(x.rest==null)x.rest=rests[0];
 for(const x of items){if(x.sets!=null)x.sets=Math.max(1,Math.min(20,Math.round(x.sets)));}
 return {kind:'plan',start:!ctx.active,items,missing};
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
    const slot=e.sets.find(s=>!s.done),src=slot&&slot.weight!=null?{...prev,weight:slot.weight}:prev;
    if(action.fromLast&&src)for(const k of ['weight','reps','seconds','distance'])if(set[k]==null&&src[k]!=null)set[k]=src[k];
    if(action.weightDelta!=null){const base=prev?.weight??0;set.weight=base+action.weightDelta;}
    if(slot){for(const k of ['weight','reps','seconds','distance'])if(set[k]===undefined&&slot[k]!=null)set[k]=slot[k];Object.assign(slot,set,{done:true});}
    else e.sets.push({...set,done:true});
   }
   state.lastExerciseIndex=ei;
   if(action.ask){state.pending={field:action.ask.field,target:'last'};state.reply=action.ask.question;}
   if(action.next){const u=state.undo.length;apply(state,action.next,ctx);state.undo.length=u;}          // одна фраза — одна отмена
   return state;
  }
  case 'copy':{const s=lastSet();if(!s){state.reply='Нечего повторить';return state;}log();for(let k=action.count||1;k>0;k--)lastEx().sets.push({...clone(s)});return state;}
  case 'edit':{
   const s=lastSet();if(!s){state.reply='Нечего исправить';return state;}log();
   if(action.changes&&(Object.keys(action.changes).length||action.exerciseId))Object.assign(s,action.changes);
   else if(action.from!=null){const k=action.unit==='weight'?'weight':(['weight','reps','seconds','distance'].find(k=>s[k]===action.from)||nearestField(s,action.to));s[k]=action.to;}
   else if(action.value!=null)s[nearestField(s,action.value)]=action.value;
   if(action.answer)state.pending=null;
   if(action.exerciseId){                                  // подход переезжает в другое упражнение; пустое упражнение убирается
    const from=lastEx(),list=state.active.exercises;from.sets.splice(from.sets.lastIndexOf(s),1);if(!from.sets.length)list.splice(list.indexOf(from),1);
    let to=list.findLast(x=>x.id===action.exerciseId);if(!to){to={id:action.exerciseId,sets:[]};list.push(to);}
    if(!metricsOf(lib(ctx,action.exerciseId)?.profile).includes('weight'))delete s.weight;
    to.sets.push(s);state.lastExerciseIndex=list.indexOf(to);
   }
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
  case 'plan':{
   log();state.pending=null;
   if(!state.active)state.active={exercises:[],startedByBot:true};
   let first=null;
   for(const x of action.items){
    const n=x.sets||3,set={weight:x.weight,reps:x.reps,seconds:x.seconds,distance:x.distance,restSeconds:x.rest,done:false};
    state.active.exercises.push({id:x.exerciseId,sets:Array.from({length:n},()=>({...set}))});
    if(first==null)first=state.active.exercises.length-1;
   }
   if(first!=null)state.lastExerciseIndex=first;
   return state;
  }
  case 'rest':{                                           // «жим 80 на 8, отдых 2 минуты»: перерыв у последнего отмеченного подхода (задание 2, 19.12.2026)
   const list=state.active?.exercises||[];const e=action.exerciseId?list.findLast(x=>x.id===action.exerciseId):lastEx();
   const s=e?[...e.sets].reverse().find(x=>x.done)||e.sets.at(-1):null;if(!s||!action.seconds){state.reply='К какому подходу перерыв?';return state;}
   log();s.restSeconds=Math.max(1,Math.min(3600,Math.round(action.seconds)));s.restDone=false;return state;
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
 const U=e?.step?' ступ.':' кг';   // уличный тренажёр со шкалой — ступени (Sport 46.20)
 const w=s.weight!=null&&s.weight>0?(s.added?'+':'')+s.weight+U:'',r=s.reps!=null?String(s.reps):'',t=s.seconds!=null?Math.floor(s.seconds/60)+':'+String(s.seconds%60).padStart(2,'0'):'',d=s.distance!=null?(s.distance>=1000?s.distance/1000+' км':s.distance+' м'):'';
 const core=[w,r].filter(Boolean).join(' × ');
 const one=x=>[x.weight>0?(x.added?'+':'')+x.weight+U:'',x.reps!=null?String(x.reps):'',x.seconds!=null&&x.reps==null?Math.floor(x.seconds/60)+':'+String(x.seconds%60).padStart(2,'0'):''].filter(Boolean).join(' × ')+(x.type==='warmup'?' разминка':'');
 if(n>1&&sets.some(x=>one(x)!==one(s)))return (e?.name||action.exerciseId)+' · '+sets.map(one).join(', ');
 if(n>1)parts.push(n+' × '+(r||'?')+(w?' · '+w:''));else if(core)parts.push(core);
 if(d)parts.push(d);if(t)parts.push(t);if(s.perSide)parts.push('на сторону');if(s.type==='warmup')parts.push('разминка');
 return (e?.name||action.exerciseId)+(parts.length?' · '+parts.join(' · '):'');
}

const api={clean,tokenize,parse,apply,contextOf,confirmLine,metricsOf};
root.HappySportBot=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
