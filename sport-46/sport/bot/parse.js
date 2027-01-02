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
 s=s.replace(/\.(?!\d)/g,' ¦ ').replace(/[,;]|[()]+(?=\s)/g,' ¦ ').replace(/[^а-яa-z0-9.\s¦-]/g,' ').replace(/(^|\s)-|-(\s|$)/g,' ').replace(/\s+/g,' ').trim();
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
 // «две тысячи метров», «полторы тысячи», «тысяча двести» (23.12.2026)
 for(let i=0;i<out.length;i++){
  if(out[i].n!=null||!/^тысяч[аиу]?$/.test(out[i].t))continue;
  const a=out[i-1],b=out[i+1],much=a?.n!=null&&!out[i].brk&&a.n<100?a.n*1000:null,tail=b?.word&&!b.brk&&b.n>=100&&b.n<1000?b.n:0;
  const one={t:(much?a.t+' ':'')+out[i].t+(tail?' '+b.t:''),n:(much||1000)+tail,word:false,...((much?a.brk:out[i].brk)?{brk:true}:{})};
  out.splice(much?i-1:i,1+(much?1:0)+(tail?1:0),one);if(much)i--;
 }
 // «82 с половиной» — 82.5 (оборот из словаря)
 for(const h of W().half||[]){const w=h.split(' ');
  for(let i=0;i<out.length;i++)if(out[i].n!=null&&w.every((x,k)=>out[i+1+k]&&out[i+1+k].n==null&&out[i+1+k].t===x)){out[i].n+=0.5;out.splice(i+1,w.length);}
 }
 // «минуты три», «минут за двадцать», «секунд сорок»: единица раньше числа — 3 минуты, 20 минут, 40 секунд; «минуту двадцать» — 1:20, «минут пять-десять» — два числа, не трогаем (23.12.2026)
 for(let i=0;i<out.length-1;i++){
  const u=out[i];if(u.n!=null||(i&&out[i-1].n!=null))continue;
  const short=/^(?:минут(?:ы|ок|ки)?|секунд(?:ы|очек|очки)?)$/.test(u.t);if(!short&&!/^час(?:а|ов)$/.test(u.t))continue;
  const k=(short?/^(?:на|за)$/:/^за$/).test(out[i+1].t)?i+2:i+1,b=out[k],c=out[k+1];
  if(!b||b.n==null||b.brk||(c&&!c.brk&&(c.n!=null?!/^(?:km|m|weight|reps)$/.test(unitOf(out[k+2])||''):unitOf(c))))continue;   // «часа два 8 км» — 8 своё
  const n={...b};delete n.brk;if(u.brk)n.brk=true;
  out.splice(i,k-i+1,n,{t:u.t});
 }
 return out;
}
const textOf=tokens=>tokens.map(x=>x.n!=null?String(x.n):x.t).join(' ');
/* то же с запятыми: «80 на 8, 6 раз» — следующий подход, «80 на 8 6 раз» — шесть подходов */
const spelled=tokens=>tokens.map((x,i)=>(i?x.brk?', ':' ':'')+(x.n!=null?String(x.n):x.t)).join('');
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
 if(/^план(?:а|у|е|ом)?$/.test(a)||/^план(?:а|у|е|ом)?$/.test(b))return false;                    // «по плану» — не «планка»
 if(/^молок[оаеу]м?$/.test(a)||/^молок[оаеу]м?$/.test(b))return false;                             // «кроме молока» — не «молотки»
 let p=0;while(p<a.length&&p<b.length&&a[p]===b[p])p++;
 if(p===4&&a.startsWith('пере'))return false;                                                         // «перед выступлением», «перец» — не «перерыв»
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
 // «делал спину», «болит живот» — часть тела, а не «Падение на спину на батуте» (23.12.2026)
 if(best.length===1&&/^tramp-(?:front|back)-drop$/.test(best[0])&&!tokens.some(t=>/^(?:пада|паде|упал|батут|призем|прыг|прыж|drop|front|back)/.test(t.t))&&![...(ctx.active?.exercises||[]).map(e=>e.id),...(ctx.recentIds||[])].some(id=>/^tramp-/.test(id)))return null;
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
/* плавание: голое число от 100, а если метры во фразе уже названы, то и 25, 50, 75 — метры, не минуты («500 метров кролем, 200 брассом», 22.12.2026) */
function swimMetres(n,prev,profile){return /swim/.test(profile||'')&&prev?.t!=='за'&&(n>=100||(/metres/.test(profile)&&n>=25&&n%25===0));}
/* «минута», «минуту», «час» без числа — отдельное время (секунды), если рядом есть другое время и слова вокруг не говорят о чём-то ещё: «последнюю минуту еле держал», «погоди минутку» — не подход. Иначе 0 (23.12.2026) */
function soloTime(tokens,i,after,profile){
 const a=W().unitAlone[tokens[i].t],p=tokens[i-1],x=tokens[i+1];
 if(!(a>0)||/^километр/.test(tokens[i].t)||(p&&p.n!=null&&!tokens[i].brk))return 0;
 const link=t=>!t||/^(?:и|а|потом|затем|еще|дальше)$/.test(t.t);
 if(after?!(tokens[i].brk||link(p)):/^(?:по$|через|кажд|последн|перв|втор|трет|эт|погоди|подожди|постой|стой|дай|отдых|отдох)/.test(p?.t||''))return 0;
 if(!p&&x?.brk&&/^мину(?:тк|точк)/.test(tokens[i].t))return 0;                                              // «минутку, планка 40 секунд»
 if(!(link(x)||x.brk||x.n!=null||(/hold|timed/.test(profile||'')&&/^(?:держал|продержал|простоял|постоял|стоял|провисел|повисел|висел)/.test(x.t))))return 0;
 return a;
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
 const skip=new Set(),rank={hour:3,min:2,sec:1};
 // время складывается только от большего к меньшему («минута 40 секунд»); то же или большее, «потом …» и 60 секунд после минуты — уже следующий подход
 const nextTime=(i,u,n)=>times.has(u)||(v.seconds!=null&&!times.size)||[...times].some(x=>rank[x]<=rank[u])||(times.size>0&&(u!=='hour'&&n>=60||/^(?:потом|затем)$/.test(tokens[i-1]?.t||'')));
 for(let i=0;i<tokens.length&&v.stop<0;i++){
  const tok=tokens[i];if(skip.has(i))continue;
  if(tok.n==null){                                                // «минута, полторы минуты» — 1:00 и 1:30: «минута» без числа рядом с другим временем не теряется (23.12.2026)
   const a=soloTime(tokens,i,v.seconds!=null,profile);if(!a)continue;
   const u=a>=3600?'hour':'min',b=tokens[i+1],c=tokens[i+2];
   if(nextTime(i,u,1)){halt(i);break;}
   times.add(u);v.seconds=(v.seconds||0)+a;used.add(i);lastPut=i;
   if(b&&b.n!=null&&Number.isInteger(b.n)&&b.n<60&&!(b.brk&&b.n<10)&&(!unitOf(c)||c.brk)&&!/^(?:на|по)$/.test(c?.t||'')){v.seconds+=u==='hour'?b.n*60:b.n;times.add(u==='hour'?'min':'sec');used.add(i+1);lastPut=i+1;skip.add(i+1);}   // «минута тридцать»; «минуту, две» — разные
   continue;
  }
  const n=tok.n,next=tokens[i+1],prev=tokens[i-1],prev2=tokens[i-2],own=next?.brk&&n%10!==1&&/^(?:минут[ау]|секунд[ау]|час)$/.test(next.t),u=own?null:unitOf(next),po=!!prev&&prev.t==='по';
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
   if(u==='reps'){const m2=tokens[i+2];
    if(two&&v.weight==null&&m2&&m2.n!=null&&!unitOf(tokens[i+3])&&n>20&&m2.n<n){put('weight',n,i);put('reps',m2.n,i+2);skip.add(i+2);continue;}   // «45 раз 6» — 45 кг, раз шесть
    if(two&&v.weight!=null&&v.reps!=null&&v.sets==null&&!tok.brk&&((prev?.n!=null&&prev2?.t==='на')||(unitOf(prev)==='reps'&&tokens[i-3]?.t==='на'))&&n<=10&&Number.isInteger(n)){v.sets=n;lastPut=i;continue;}   // «30 на 12 три раза» — три подхода, а не ещё один на 3 (22.12.2026)
    put('reps',n,i);continue;}
   if(u==='km'){put('distance',Math.round(n*1000),i);continue;}
   if(u==='m'){put('distance',n,i);continue;}
   if(nextTime(i,u,n)){halt(i);break;}   // «1 час 40 минут, то есть 100 минут» — второе время, не сумма                                            // «40 секунд, 35 секунд» — два подхода
   times.add(u);v.seconds=(v.seconds||0)+Math.round(n*(u==='min'?60:u==='hour'?3600:1));used.add(i);lastPut=i;
   // «час десять», «1 час 15» — минуты без слова «минут»
   const mm=tokens[i+2];if(u==='hour'&&mm&&mm.n!=null&&Number.isInteger(mm.n)&&mm.n<60&&!unitOf(tokens[i+3])){v.seconds+=mm.n*60;times.add('min');used.add(i+2);lastPut=i+2;skip.add(i+2);}
   continue;
  }
  if(prev&&unitOf(prev)==='reps'&&!(prev2&&prev2.n!=null)){put('reps',n,i);continue;}                          // «раз двенадцать», «штук 8»
  if(prev&&before(i,D.weightBefore)&&!before(i,D.bodyweight)){if(prev.t==='плюс')v.added=true;put('weight',n,i);continue;}   // «с 60», «плюс 20», «с весом 15»
  if(po){
   if(each){put('weight',n,i);continue;}
   if(!bare.length&&v.sets==null&&v.weight==null&&two&&next&&next.t==='на'&&tokens[i+2]&&tokens[i+2].n!=null){put('weight',n,i);continue;}   // «по 14 на 10»
   put(/swim/.test(profile||'')&&n>=25?'distance':'reps',n,i);continue;                                         // «кроль 10 по 50» — отрезки по 50 метров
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
  if(tokens[i-1]?.t==='по'&&v.sets==null){const b=bare.find(b=>b.i===i-2&&!used.has(b.i));if(b&&Number.isInteger(b.n)&&b.n>=1&&b.n<=10){v.sets=b.n;used.add(b.i);}}   // «планка 2 по минуте» — 2 подхода по минуте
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
  if(k==='seconds'&&swimMetres(n,tokens[i-1],profile))k=v.distance==null?'distance':null;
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
/* «60 на 10» без названия — упражнению, где считают повторы: разминку на время можно не отмечать, а после последнего подхода впереди бывает растяжка (24.12.2026) */
function countedExercise(ctx,tokens,cur){
 const reps=e=>metricsOf(lib(ctx,e.id)?.profile).includes('reps'),units=tokens.map(unitOf),at=(k,n)=>tokens[k]&&(tokens[k].n!=null)===n;
 if(!cur||reps(cur)||units.some(u=>u&&/^(?:km|m|min|hour|sec)$/.test(u)))return cur;
 if(!tokens.some((t,k)=>/^(?:на|х|x|с)$/.test(t.t||'')&&at(k-1,true)&&at(k+1,true))&&!units.includes('weight')&&!units.includes('reps'))return cur;   // «60 50 40» после планки — секунды
 const list=ctx.active.exercises;
 return list.slice(list.indexOf(cur)+1).find(e=>reps(e)&&(!e.sets.length||e.sets.some(s=>!s.done)))||[...list].reverse().find(e=>reps(e)&&lastDoneSet(e))||cur;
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
/* «бицепс», «жим» без уточнения: если в тренировке такое упражнение одно — это оно (22.12.2026) */
function inWorkout(tokens,ctx){
 const r=findRule(tokens);if(!r||r.id||findOwn(tokens,ctx))return null;
 const hit=[...new Set((ctx.active?.exercises||[]).map(e=>e.id))].filter(id=>(r.rule.ask||[]).includes(id)||groupOf(id)===r.rule.group);
 return hit.length===1?hit[0]:null;
}
/* «сделал присед», а в тренировке присед со штангой: речь о нём, а не о приседе без веса */
function loadedHere(id,ctx){
 const has=x=>ctx.active?.exercises.some(e=>e.id===x),r=has(id)?null:W().exercises.find(x=>x.id===id&&x.loadedId&&has(x.loadedId));return r?r.loadedId:null;
}
const idleWords=()=>new Set(W().fillers);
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
function preferContext(ctx,found,v,tokens){
 if(!found||!found.rule||found.score>1||!found.rule.general)return found.id;
 // «жим штанги лёжа», когда в тренировке жим гантелей: названный снаряд сильнее контекста (проба 12 бесед, 22.12.2026)
 const curId=currentExercise(ctx)?.id||'';
 if(tokens&&((/^dumbbell|^kettlebell/.test(curId)&&anyStem(tokens,['штанг']))||(/^barbell/.test(curId)&&anyStem(tokens,['гантел','гир']))))return found.id;                // «гравитрон», «гакк» — точное слово, контекст не подменяет
 const g=found.rule.group;
 // «жим» после «жим ногами», «подтянулся» после «обратным хватом» — то упражнение, которое делают сейчас (5.2)
 const cur=currentExercise(ctx),word=found.rule.all[0];
 if(cur&&cur.id!==found.id&&!(/added_load/.test(lib(ctx,cur.id)?.profile||'')&&!(v&&v.weight>0))
  &&W().exercises.some(r=>r.id===cur.id&&r.all.some(gr=>gr.some(st=>word.includes(st)))))return cur.id;
 // общее слово без веса у упражнения, которое бывает своим весом («присел 12»), — своим весом
 if(found.rule.loadedId&&!(v&&v.weight>0))return null;
 // «подтягивания 10 8 6», «присел 20 15 12» — подходы своим весом, а не 10 кг и не 20 кг
 if(found.rule.loadedId&&v&&v.weight>0)return v.weightBare&&(found.rule.loadedSaid||(v.stop>=0&&v.weight<=(W().limits?.repsMax||30)))?null:found.rule.loadedId;
 // «жим лёжа» в начале тренировки, где есть и он, и жим гантелей: названное, если его подходы ещё впереди (23.12.2026)
 const here=(ctx.active?.exercises||[]).filter(e=>groupOf(e.id)===g),inWorkout=here.find(e=>e.id===found.id&&e.sets.some(s=>!s.done))||here.at(-1);
 if(inWorkout)return inWorkout.id;
 const recent=(ctx.recentIds||[]).find(id=>groupOf(id)===g);
 if(recent)return recent;
 return null;
}

/* ---------- Разбор ---------- */
const num=n=>String(n).replace('.',',');
// «10 или 8», «десять наверное или восемь», «6 а может 5», «6 а мож 5»: два числа, между ними «или/либо/может» и не больше трёх слов
function altNumbers(tokens){
 const ALT=new Set(['или','либо','может','мож','можеть']),out=[];
 for(let i=0;i<tokens.length;i++){
  if(/^(?:минут[ау]|час|километр)$/.test(tokens[i].t||'')&&tokens[i-1]?.n==null&&ALT.has(tokens[i+1]?.t)&&tokens[i+2]?.n!=null){out.push({i,j:i+2,a:1,b:tokens[i+2].n,bare:true});i+=2;continue;}   // «минуту или полторы»: первое число — сама мера
  if(tokens[i].n==null)continue;
  for(let j=i+1;j<tokens.length&&j<=i+4;j++){
   if(tokens[j].n!=null){const mid=tokens.slice(i+1,j);if(mid.some(t=>ALT.has(t.t))&&mid.every(t=>t.n==null)){out.push({i,j,a:tokens[i].n,b:tokens[j].n});i=j;}break;}
  }
 }
 return out;
}
// Номер скорой по стране телефона: часовой пояс → номер из словаря, иначе 112.
function emergency(zone){
 const E=W().emergency||{};let z=zone;
 try{z=z||Intl.DateTimeFormat().resolvedOptions().timeZone||'';}catch(e){z=z||'';}
 if(E[z])return E[z];
 const prefix=Object.keys(E).filter(k=>k.endsWith('/')&&z.startsWith(k)).sort((a,b)=>b.length-a.length)[0];
 return prefix?E[prefix]:'112';
}
/* Живая речь вокруг записи (проба 12 бесед, 22.12.2026). Цитата ответа бота в кавычках — не новые числа («что значит «5:00»?»);
   «хотел 5 подходов, но сдох» — план, а не сделанное. */
function spoken(text){
 let t=String(text||'');
 // «Было 160 минут? Я шла 1 час 40 минут» — числа в вопросе переспрашивают бота, числа в утверждении — то, что было
 const parts=t.split(/(?<=[?!])\s+|(?<=\.)\s+(?=[А-ЯЁA-Z])/),digit=x=>/\d/.test(x)||tokenize(clean(x)).some(t=>t.n!=null&&t.n>1);
 if(parts.length>1&&parts.some(x=>/\?\s*$/.test(x)&&digit(x))&&parts.some(x=>!/\?\s*$/.test(x)&&digit(x)))t=parts.filter(x=>!(/\?\s*$/.test(x)&&digit(x))).join(' ');
 // «какие 40×45, я столько не жму, там 40 на 8» — цифры бота, которым удивляются, не то, что было (22.12.2026)
 {const own=t.replace(/(?:^|[\s,.;(])(?:как(?:ие|ой|ая)|что за|ч[её] за)\s+\d[^,.;!?)]*[,.;!?)]*/gi,' ');if(own!==t&&/\d/.test(own))t=own;}
 if(/\d/.test(t))t=t.replace(/(?:^|[.,;!?])\s*[^.,;!?\d]*не записал\S*(?=[\s.,;!?)]|$)/gi,' ').replace(/(?:^|[.,;!?])\s*(?:и|а)\s+[^.,;!?\d]*\sгде(?=[\s.,;!?)]|$)/gi,' ');   // «и присед ты опять не записал» — упрёк, не подход
 // «3 подхода по 10, а не 1 по 3» — отрицание не подход; «планка 2×1:00, два подхода по 60 сек» — одно и то же дважды;
 // «два подхода было: 40 на 8 и 45 на 5» — столько и перечислено, не умножать (22.12.2026)
 t=t.replace(/[,\s]+а не\s+\d+\s*(?:подход\S*\s+)?(?:по|на|[xх×])\s*\d+(?:\s*(?:раз\S*|кг|сек\S*|мин\S*))?/gi,' ');
 const N={'два':2,'две':2,'три':3,'четыре':4,'пять':5},cnt=x=>N[x.toLowerCase()]||+x;
 t=t.replace(/(\d+)\s*[xх×]\s*\d+(?::\d\d)?\s*,?\s+(\d+|два|две|три|четыре|пять)(?=\s+подход\S*\s+по\s)/gi,(m,n,k)=>+n===cnt(k)?k:m);
 {const m=t.match(/(?:^|\s)(\d+|два|две|три|четыре|пять)\s+подход\S*(?:\s+(?:было|сделал\S*))?\s*[:,-]?\s*(?=\d)/i);
  if(m){const tail=t.slice(m.index+m[0].length),pairs=tail.match(/\d+(?:[.,]\d+)?\s*(?:кг\s*)?(?:на|[xх×])\s*\d+/gi)||[];
   if(pairs.length>1&&pairs.length===cnt(m[1]))t=t.slice(0,m.index)+' '+tail;}}
 // «с 10 до 11:25», «начала в 10:00, закончила в 11:25» — часы на циферблате; если другого времени нет, разница и есть время (22.12.2026)
 const rng=t.match(/(?:^|\s)(?:с|от)\s+(\d{1,2})(?:[:.](\d\d))?\s+(?:до|по)\s+(\d{1,2})(?:[:.](\d\d))?(?=[\s,.;!?]|$)/i)||t.match(/(?:начал|выш[ел]|пош[ел])\S*\s+(?:я\s+|мы\s+)?в\s+(\d{1,2})(?:[:.](\d\d))?[^!?]*?(?:законч|вернул|приш[ел])\S*\s+в\s+(\d{1,2})(?:[:.](\d\d))?/i);
 if(rng&&(rng[2]||rng[4])){
  const d=(+rng[3]*60+(+rng[4]||0))-(+rng[1]*60+(+rng[2]||0));t=t.replace(rng[0],' ');
  if(d>=5&&d<=600&&!/\d\s*(?:час|ч\b|мин)|\d[:.]\d\d|(?:^|\s)(?:час|полчаса)/i.test(t))t+=' '+d+' минут';
 }
 // «6,2 км, ходила 1:15» — у прогулки с километрами 1:15 — час пятнадцать, не минута (у бега «1 км 4:30» — минуты)
 if(/\d\s*(?:км|километр)/i.test(t)&&/(?:ход|гуля|прогул|палк|скандинав|поход)/i.test(t))t=t.replace(/(^|[^\d:.в]\s?|[^\d:.]\s{2,})([0-4]):([0-5]\d)(?![\d:])(?!\s*(?:мин|сек))/g,'$1$2 час $3 минут');
 return t.replace(/«[^«»]*\d[^«»]*»|"[^"]*\d[^"]*"|“[^”]*\d[^”]*”/g,' ')
  .replace(/(?:^|[\s,.;])(?:хотел[аи]?|планировал[аи]?|собирал(?:ся|ась|ись)|думал[аи]?|(?:хотя\s+)?по плану)\s[^.,;!?]*/gi,' ')
  // «пять с чем-то километров» — пять километров
  .replace(/\s+с\s+(?:чем-то|чем то|хвостиком|копейками|небольшим|лишним)(?=[\s,.!?]|$)/gi,' ')
  // «с 10:00 до 11:25», «вышли в 10:00» — часы на циферблате, не время подхода
  .replace(/(?:^|\s)(?:с|от)\s+\d{1,2}[:.]\d\d\s+(?:до|по)\s+\d{1,2}[:.]\d\d/gi,' ')
  // «10 минут мы стояли у воды» — остановка, не ходьба
  .replace(/\d+(?:[.,]\d+)?\s*(?:минут\S*|мин\.?)\s+(?:мы\s+|я\s+)?(?:стоял\S*|постоял\S*|ждал\S*|отдыхал\S*|сидел\S*|останавлив\S*)/gi,' ')
  .replace(/(?<!\d\s*|[а-я])минуты?\s+(?:на\s+)?([а-яё]+?(?:\s+[а-яё]+?)??|\d+)\s+(?:мы\s+|я\s+)?(?:стоял\S*|постоял\S*|ждал\S*|отдыхал\S*|отдохнул\S*|передохнул\S*|сидел\S*|останавлив\S*)/gi,(m,w)=>/планк/i.test(t)||!w.split(/\s+/).every(x=>/^\d/.test(x)||numbers().has(x.toLowerCase().replaceAll('ё','е')))?m:' ')   // «минут десять стояла» — то же (23.12.2026)
  // «ходьба была одна», «одна прогулка» — не число подхода
  .replace(/(?:^|\s)(?:был[аио]?\s+|всего\s+|только\s+)?(?:одн[аоуи]|один)\s+(?=(?:прогулк|запис|тренировк|маршрут|ходьб)\S*)/gi,' ').replace(/(?:был[аио]?)\s+(?:одн[аоуи]|один)(?=[\s,.:;!?]|$)/gi,' ');
}
const ASKED=/\?|(?:^|\s)(?:подожди(?:те)?|погоди(?:те)?|что значит|в смысле|почему|разве|это что|что это|что за|не ответил\S*|или нет)(?=\s|$|[,.!?])/i;
/* После разбора (проба 12 бесед, 22.12.2026): вопрос и переспрос ничего не пишут молча.
   1. Вопрос с числами, когда тренировка не идёт, не начинает новую («почему «10 с»? мы ходили 1 час 15»), кроме просьбы записать.
   2. Вопрос о сне и отдыхе — к знаниям, не упражнение «Отдых».
   3. Точная фраза сразу после неточной по тому же упражнению заменяет неточный подход («5 с чем-то км» → «5,4 км 58 минут»);
      так же переспрос с числами («подождите, что значит 5:00? … 5,4 км и 58 минут»).
   4. Переспрос, который бот не разобрал, — показать, что записано, а не «скажи 80 на 8». */
function parse(text,ctx={}){
 if(!ctx.spoken&&ctx.active&&/^\s*(?:ещ[её]\s*)?\+\s*1\s*[.!]?\s*$/i.test(text)&&lastDoneSet(currentExercise(ctx)))return {kind:'copy',target:'last',count:1};   // «+1» — ещё один такой же, а не 1 кг
 const r=parseSaid(text,ctx);return ctx.spoken?r:notASet(sameAs(r,text,ctx),text,ctx);}
/* Сверка с прогоном 590 фраз (22.12.2026). Названо упражнение, но ни веса, ни повторов, ни времени, а во фразе вопрос, замена, пауза
   или «вчера» — это не подход, пустой отметки не будет. «Добавь планку», «присед», «бег» пишутся как раньше: «Сколько раз?» (12.12.2026). */
function addOnly(id,ctx){
 const e=ctx.active?.exercises.findLast(x=>x.id===id);
 if(e)return {kind:'s11_say',reply:'«'+(lib(ctx,id)?.name||id)+'» уже в тренировке. Говори подходы, например «60 на 10».',what:'added',exerciseId:id};
 return {kind:'plan',items:[{exerciseId:id,sets:null,reps:null,weight:null,seconds:null,distance:null,rest:null}],missing:[],addOnly:true};
}
/* одно упражнение, названное во фразе (для «можно добавить планку?») */
function exerciseOf(text,ctx){const tk=tokenize(clean(text));return inWorkout(tk,ctx)||namedId(tk,ctx,true)||null;}
function notASet(r,text,ctx){
 const open=r.kind==='ask'&&r.pending?.field==='exercise'&&!!r.pending.values&&!['weight','reps','seconds','distance'].some(k=>r.pending.values[k]>0);   // «бицепс…» без цифр, упражнение ещё не выбрано
 if(!open&&(r.kind!=='record'||r.next||!r.exerciseId))return r;
 const s=textOf(tokenize(clean(text))),has=x=>new RegExp('(?:^| )(?:'+x+')(?= |$)').test(s),act=!!ctx.active,id=r.exerciseId||null;
 const here=act&&ctx.active.exercises.some(e=>e.id===id),done={kind:'s10_status',what:'done',exerciseId:id},ask={kind:'refuse',reply:W().replies.refuse,question:true};
 // «в тот раз 24 было или 22» — вопрос о прошлой тренировке, не «24 или 22?»
 if(act&&has('или')&&has('было|был|была')&&has('в тот раз|в прошлый раз|в последний раз|прошлый раз'))return {kind:'history',exerciseId:currentExercise(ctx)?.id||id,ask:'last'};
 if(!open&&r.sets.some(x=>x.reps>0||x.seconds>0||x.distance>0||x.weight>0&&!r.weightFromPast))return r;
 if(has('или')&&has('пишешь|пишете|записываешь|записываете'))return act?{kind:'s10_status',what:'workout'}:ask;
 if(has('или нет')&&has('сделал\\S*|закрыл\\S*|закончил\\S*|записал\\S*|записано|отметил\\S*'))return here?done:ask;
 if(r.kind==='record'&&r.ask?.values)return r;                                 // «пробежал 5 или 6 км»: число спрошено, запись остаётся
 if(has('или'))return ask;
 if(act&&(has('вместо|замени\\S*|поменя\\S*')||has('друг(?:ое|ую|ой)')&&has('давай|поставь|сделаем|хочу')))return {kind:'ask',question:W().replies.askSwap};
 if(act&&has('останови|остановите|приостанови|приостановите'))return {kind:'pause'};
 if(open)return r;
 // «добавь жим лёжа» без цифр — упражнение в тренировке, подход не отмечен (Астамур 22.12.2026, «Только добавить»)
 if(has('добав\\S*|закинь\\S*|впиши\\S*|вставь\\S*|включи\\S*|поставь\\S*|новое упражнение|буду делать|буду|хочу|собираюсь|начинаю|начни|начнем|приступаю|перехожу|теперь|сейчас|давай|в конец|следующ(?:им|ее|ей)')&&!has('\\S*(?:делал|жал|присел|тянул|готов|закончил|выполнил)\\S*'))return addOnly(id,ctx);
 if(has('сколько')&&has('вчера|позавчера|прошл\\S*'))return {kind:'history',exerciseId:id,ask:'last'};
 if(act&&/^(?:сейчас|это) \S.* идет(?: да| верно| правильно)?$/.test(s))return {kind:'s10_status',what:'current'};
 if(act&&/^(?:(?:все|ну|так|ок|окей|давай) )+(?:к )?следующ\S* подход\S*$/.test(s))return {kind:'s2_next'};
 if(here&&/^\s*а\s+(?:в|на|по|у)\s/i.test(text))return done;
 return r;
}
/* «Тоже 80», а в прошлом подходе 85 (Астамур, 22.12.2026): бот не выбирает сам, а говорит, что было, и спрашивает, что записать.
   Остальное из фразы записывается, спорное поле пустое до ответа, как у «10 или 8?». Сверяется только число сразу после «тоже» и только
   с прошлым подходом того же упражнения: «жим тоже сделал, 60 на 8» — не про числа. */
function sameAs(r,text,ctx){
 if(r.kind!=='record'||!r.exerciseId||r.next||r.dropLast||r.weightDelta!=null||!r.sets?.length||!ctx.active)return r;
 const tk=tokenize(clean(spoken(text))),SAY=new Set(['был','была','было','были','по','с','на','где-то','примерно','вес','опять','снова']);
 const i=tk.findIndex((t,j)=>t.n==null&&(/^(?:тоже|также)$/.test(t.t)||(/^же$/.test(t.t)&&/^(?:так|та|тот|те|то|такой|такая|такие|такое|столько)$/.test(tk[j-1]?.t||''))));
 if(i<0)return r;
 let j=i+1;while(tk[j]&&tk[j].n==null&&SAY.has(tk[j].t))j++;
 const n=tk[j]?.n,u=unitOf(tk[j+1]);if(n==null||u==='sets')return r;
 const old=lastDoneSet(ctx.active.exercises.findLast(x=>x.id===r.exerciseId)),x=r.sets[0];if(!old)return r;
 const as={weight:[n],reps:[n],seconds:u==='sec'?[n]:u==='hour'?[n*3600]:[n*60,n],distance:u==='m'?[n]:[Math.round(n*1000),n]};
 const own={weight:'weight',reps:'reps',min:'seconds',sec:'seconds',hour:'seconds',km:'distance',m:'distance'}[u];
 const k=(own?[own]:['weight','reps','distance','seconds']).find(f=>x[f]>0&&as[f].includes(x[f]));
 if(!k||!(old[k]>0)||old[k]===x[k])return r;
 const values=[x[k],old[k]],e=lib(ctx,r.exerciseId),say=v=>sayValue(k,v,e),was=say(old[k]),said=say(x[k]),tail=/ \D+$/;
 const backs=r.sets.map((_,z)=>z).filter(z=>r.sets[r.sets.length-1-z][k]===x[k]);
 for(const z of r.sets)if(z[k]===values[0])z[k]=null;
 const question=W().replies.askSame.replace('{was}',was).replace('{said}',k==='reps'||was.match(tail)?.[0]===said.match(tail)?.[0]?said.replace(tail,''):said);
 const labels=values.map(say),queue=r.ask?[r.ask]:[];
 r.ask={field:k,question,values,labels,backs,buttons:values,pending:{field:k,target:'last',backs,values,labels,same:r.sets.length,queue}};
 if(k==='weight')r.weightFromPast=false;
 return r;
}
/* значение словами для вопроса и кнопок: «85 кг», «3 раза», «58 мин», «5,4 км» */
function sayValue(k,v,e){
 if(k==='weight')return num(v)+(e?.step?' ступ.':' кг');
 if(k==='reps')return num(v)+(v%10>=2&&v%10<=4&&(v%100<12||v%100>14)?' раза':' раз');
 if(k==='distance')return v>=1000?num(v/1000)+' км':num(v)+' м';
 return v<60?v+' с':v%60?Math.floor(v/60)+':'+String(v%60).padStart(2,'0'):v/60+' мин';
}
/* ---------- Обороты, где число читалось не тем (проба сайта 01.01.2027) ----------
   Фраза переписывается так, как её поняли бы без оборота: «4 подхода отжиманий: 20, 18, 15, 12» → «отжиманий 20, 18, 15, 12».
   Не подошло ничего — фраза идёт как сказана. */
const SETS_='(?:подход\\S*|сет(?:а|ов|ы)?)',KG_='(?: (?:кг|кило\\S*))?',REPS_='(?: (?:раз\\S*|повтор\\S*))?',ROUND_='(?:круг|раунд)(?:а|ов|)?';
/* «3 подхода жима 60 8» — вес и повторы трёх подходов, а не два подхода (02.01.2027); «3 подхода отжиманий 20 15» — два подхода.
   loaded — бывает и без веса (приседания): вес там число больше 30 или вдвое больше второго. said — вес там только названный (подтягивания). */
function weighed(name,ctx){
 const tk=tokenize(name),own=findOwn(tk,ctx),found=own?null:findRule(tk),id=own?.id||found?.id;
 return {loaded:!!found?.rule.loadedId,said:!!found?.rule.loadedSaid,weight:!id||metricsOf(lib(ctx,id)?.profile).includes('weight')};   // «тяга»: какая — спросит, но вес у неё есть
}
function reword(text,ctx){
 const from=spelled(tokenize(clean(text)));if(!/\d|минут|секунд/.test(from))return text;
 let t=from,m;const cur=currentExercise(ctx),last=lastDoneSet(cur);
 // «ну всё, пожал 100 на 5» — подход, а не конец и не программа «Всё тело»
 t=t.replace(/^(?:(?:ну|так|вот) )*все, (?=[^\d,]+ \d+(?:\.\d+)? на \d+(?: раз\S*)?$)/,'');
 // «без разминки присед 60 на 10» — рабочий подход; «80 на 8, из них два с подстраховкой» — часть тех же повторов
 t=t.replace(/(^|,? )без разминк\S*,? ?/,(x,a,at)=>at&&at+x.length<t.length?' ':'');
 t=t.replace(/,? из них \d+(?: раз\S*| повтор\S*)?(?: (?:последн\S*|уже))? (?:с|со|в|без) [^,\d]+$/,'');
 // «3 подхода жима по 10: 60, 70, 80» — по десять раз с разным весом: веса растут и все больше повторов
 m=new RegExp('^(?:сделал\\S* )?(\\d+) '+SETS_+' ([^\\d,]*?[^\\d, ]) по (\\d+)'+REPS_+',? (?:с весом |вес |на )?(\\d+(?:(?:, | и |, и )\\d+)+)'+KG_+'$').exec(t);
 if(m){const list=m[4].match(/\d+/g);if(list.length<=+m[1]&&(list.length+1!==+m[1]||/\d\s*:/.test(text)||/ (?:раз|повтор|вес|кг|кило)/.test(t))&&+m[3]<=20&&list.every((x,i)=>+x>+m[3]&&+x>=20&&(!i||+x>=+list[i-1])))t=m[2]+' '+list.map(x=>x+' кг на '+m[3]).join(', ');}
 // «3 подхода жима по 60, 70, 80 на 10», «3 подхода жима: 60, 70, 80 по 10» — веса и одни повторы на всех
 m=new RegExp('^(?:сделал\\S* )?(\\d+) '+SETS_+' ([^\\d,]*?[^\\d, ]),? (?:по |с |с весом )?(\\d+(?:(?:, | и |, и )\\d+)+)'+KG_+',? (?:на|по) (\\d+)'+REPS_+'$').exec(t);
 if(m){const list=m[3].match(/\d+/g);if(list.length===+m[1]&&+m[4]<=30&&list.every(x=>+x>+m[4]&&+x>=20))t=m[2]+' '+list.map(x=>x+' кг на '+m[4]).join(', ');}
 // «3 подхода отжиманий по 10, 12, 15» — чисел столько же, сколько подходов: это повторы, а не вес 10 кг
 m=new RegExp('^((?:сделал\\S* )?)(\\d+) '+SETS_+' ([^\\d,]*?[^\\d, ]) по (\\d+(?:(?:, | и |, и )\\d+)+)'+REPS_+'$').exec(t);
 if(m){const list=m[4].match(/\d+/g),ex=weighed(m[3],ctx),kg=!ex.said&&(ex.loaded||ex.weight);
  if(list.length===+m[2]&&(list.every(x=>+x<=30)||!kg)&&(list.length>2||!kg||Math.max(...list)<2*Math.min(...list)))t=m[3]+' '+list.map(x=>kg?x+' раз':x).join(', ');}
 // «4 подхода отжиманий: 20, 18, 15, 12», «пять подходов жима по 60: 10, 10, 8, 8, 6» — подходы названы по одному
 m=new RegExp('^((?:[^\\d,]+ )?)(\\d+) '+SETS_+' ([^\\d,]*?[^\\d, ])(?:,? (?:по|на|с|с весом) (\\d+(?:\\.\\d+)?)'+KG_+'(?=,? \\d))?,? (\\d+'+KG_+'(?:(?:, | и |, и | )\\d+)+)'+REPS_+'$').exec(t);
 if(m){const list=m[5].match(/\d+/g),kg=/ (?:кг|кило)/.test(m[5]),colon=/\d(?:\s*(?:кг|кило\S*))?\s*[:—–]/.test(text),listed=/[^\d\s]\s*[:—–]\s*\d/.test(text);
  // «3 подхода выпадов 20 кг 10 раз» — вес сказан словом; «… 20 кг 12 10 8» — вес и повторы каждого подхода
  if(kg&&!m[4]&&list.length>2)m[4]=list.shift();
  // «3 подхода подтягиваний по 12, 10, 8» — повторы трёх подходов, а не 12 кг
  const few=!m[4]&&!kg&&!colon&&list.length>2&&list.length===+m[2]&&Math.max(...list)<=30&&Math.max(...list)<2*Math.min(...list);   // «3 подхода жима: 12, 10, 8» — чисел столько же, сколько подходов: это повторы
  const all=few||m[4]&&!kg&&!m[4].includes('.')&&list.length+1<=+m[2]&&+m[4]<=30&&+m[4]<2*Math.max(...list)&&list.every(x=>+x<=30)&&!colon;
  if(all&&m[4]){list.unshift(m[4]);m[4]='';}
  // «два подхода жима лёжа 80: 8 и 6» — 80 это вес; «4 подхода отжиманий: 20, 18, 15» — чисел меньше, пишутся названные
  if(!m[4]&&list.length===+m[2]+1&&colon)m[4]=list.shift();
  const ex=weighed(m[3],ctx);
  if(ex.loaded&&!ex.said&&!m[4]&&list.length>2&&+list[0]>30&&list.slice(1).every(x=>2*x<=+list[0]))m[4]=list.shift();   // «3 подхода приседа 80 8 6»
  const one=list.length===2&&!m[4]&&!all&&(kg||/^\d+ \d+ раз/.test(m[5]+t.slice(t.lastIndexOf(m[5])+m[5].length))||(ex.said?false:ex.loaded?+list[0]>30||!listed&&+list[0]>=2*list[1]:ex.weight));
  // «3 подхода жима по 8: 60, 65» — по восемь раз, веса свои
  const swap=m[4]&&(ex.weight||ex.loaded)&&+m[4]<=20&&list.every(x=>+x>=2*m[4]&&+x>30);
  if(list.length>=2&&list.length<=+m[2]&&!one&&!/^(?:по|на|с|со|в|за|и|а)(?= |$)|(?:^| )(?:по|на|с|со|вес(?:ом)?)$/.test(m[3]))
   t=(m[1]&&nameIn(tokenize(m[1].trim()),ctx)==='known'?m[1]:'')+m[3]+' '+list.map(x=>swap?x+' кг на '+m[4]:m[4]?m[4]+' кг на '+x:ex.loaded||all?x+' раз':x).join(', ');}
 // «сделал 3 подхода становой 120 кг на 5, 4, 3» — три подхода
 m=new RegExp('^(?:сделал\\S* )?(\\d+) '+SETS_+' ([^\\d,]*?[^\\d, ]),? (?:по |с |с весом )?(\\d+(?:\\.\\d+)?)'+KG_+' на (\\d+(?:(?:, | и |, и )\\d+)+)'+REPS_+'$').exec(t);
 if(m){const list=m[4].match(/\d+/g);if(list.length<=+m[1]&&+m[3]>Math.max(...list))t=m[2]+' '+list.map(x=>m[3]+' кг на '+x).join(', ');}
 // «два подхода по 20 отжиманий и один на 15» — последнее число это повторы
 m=new RegExp('^(?:сделал\\S* )?(\\d+) '+SETS_+' по (\\d+)'+REPS_+' ([^\\d,]*?[^\\d, ])(?:,? и|,)(?: потом)?(?: еще)? (1|2|3|4)(?: '+SETS_+')? (?:на|по) (\\d+)'+REPS_+'$').exec(t);
 if(m&&+m[1]+ +m[4]<=12)t=m[3]+' '+[...Array(+m[1]).fill(m[2]),...Array(+m[4]).fill(m[5])].join(', ');
 // «бёрпи 10, потом минута отдыха, потом ещё 10» — отдых между подходами, а не планка на минуту
 t=t.replace(/(\d(?: раз\S*)?),? (?:(?:и|потом|затем) )*(?:(?:\d+ |пол)?(?:мин\S*|сек\S*) (?:отдыха|отдыхал\S*|отдохнул\S*|перерыва?|паузы)|(?:отдых|отдохнул\S*|перерыв|пауза) (?:\d+ )?(?:мин\S*|сек\S*)),? (?:(?:и|потом|затем) )*(?:еще )?(?=\d+(?: раз\S*)?$)/,'$1, ');
 // «3 подхода жима: 80 на 8, 80 на 6» — записывается каждый названный
 m=new RegExp('^((?:[^\\d,]+ )?)(\\d+) '+SETS_+' ([^\\d,]*?[^\\d, ]),? (\\d+(?:\\.\\d+)?'+KG_+' на \\d+'+REPS_+'(?:(?:, | и |, и | )\\d+(?:\\.\\d+)?'+KG_+' на \\d+'+REPS_+')+)$').exec(t);
 if(m&&!/^(?:по|на|с|со|в|за|и|а)(?= |$)/.test(m[3])&&m[4].match(/ на /g).length<=+m[2])t=m[3]+' '+m[4];
 // «отжимания три на десять, приседания три на двадцать» — каждое упражнение отдельно
 if(!ctx.pair&&/, | и /.test(t)){const ps=t.split(/, (?:и |потом )?| и /);if(ps.length>1&&ps.every(x=>/^[^\d]*[^\d ] \d+ на \d+$/.test(x))){const q=ps.map(x=>reword(x,{...ctx,pair:true}));if(q.some((x,i)=>x!==ps[i]))t=q.join(', ');}}
 // «проплыл 20 бассейнов по 25 метров» — 500 метров; рядом с метрами или временем круги и бассейны не минуты
 t=t.replace(/(^| )(\d+) бассейн\S* по (\d+) (?:м|метр\S*)(?= |,|$)/,(x,a,n,d)=>a+n*d+' метров');
 if(/\d+ ?(?:м|км|метр\S*|километр\S*|мин\S*|час\S*)(?= |,|$)|полчаса/.test(t))t=t.replace(/^((?:[^\d,]+ )?(?:пробежал|бежал|бегал|проплыл|плавал|проехал|ехал|прош[её]л|прошла|прокатил)\S*) \d+ (?:круг\S*|бассейн\S*)(?! по \d)(?= |,|$)/,'$1');
 // «за 15 минут пробежал три круга» — 15 минут; «10 кругов по 400 метров за 50 минут» — 4000 метров; без времени — отрезки по 400, как раньше (02.01.2027)
 t=t.replace(/^(за (?:\d+ (?:мин|час|сек)\S*|полчаса|час) (?:[^\d,]+ )?(?:пробежал|бежал|бегал|проплыл|плавал|проехал|ехал|прош[её]л|прошла|прокатил)\S*) \d+ (?:круг\S*|бассейн\S*)(?! по \d)(?= |,|$)/,'$1');
 t=t.replace(/(^| )(\d+) круг\S* по (\d+) (?:м|метр\S*)(?= за \d+ (?:мин|час|сек)| за (?:час|полчаса)|,? \d+ (?:мин|час))/,(x,a,n,d)=>a+n*d+' метров');
 // «три круга на скакалке», «три круга вокруг парка бегом» — время спросит
 m=/^\d+ круг\S* ([^\d,]*(?:скакалк|бегом|пешком|трусц|вплавь|на велосипед|на лыж)\S*[^\d,]*)$/.exec(t);if(m)t=m[1];
 // «пробежал три круга», «проплыл 20 бассейнов» — круги и бассейны не минуты: дистанцию или время спросит
 if(!/\d+ ?(?:м|км|метр\S*|километр\S*|мин\S*|час\S*|сек\S*)(?= |,|$)/.test(t))t=t.replace(/^((?:[^\d,]+ )?(?:пробежал|бежал|бегал|проплыл|плавал|проехал|ехал|прош[её]л|прошла|прокатил)\S*(?: [^\d,]+)?) \d+ (?:круг\S*|бассейн\S*)(?= |$)/,'$1');
 // «добавил до 85, восемь», «сбросил вес до 70, сделал 12»: «до» — сколько стало, а не на сколько
 m=last&&last.weight>0&&new RegExp('^(?:(?:и|а|потом|теперь|дальше) )*(?:вес )?(?:добав\\S*|прибав\\S*|накин\\S*|накид\\S*|докин\\S*|подня\\S*|повыс\\S*|увелич\\S*|сброс\\S*|скин\\S*|сниз\\S*|пониз\\S*|уменьш\\S*|убав\\S*|снял\\S*|опусти\\S*)(?: вес\\S*)? до (\\d+(?:\\.\\d+)?)'+KG_+'(?:,? (?:(?:и|на|сделал\\S*|получилось|вышло) )*(\\d+)'+REPS_+')?$').exec(t);
 if(m){const to=+m[1],by=Math.round((to-last.weight)*1000)/1000;if(m[2])t=to+' кг на '+m[2];else if(by)t=(by>0?'накинул ':'скинул ')+Math.abs(by)+' кг';}
 m=last&&last.weight>0&&new RegExp('^(?:(?:и|а|потом|теперь) )*(?:минус|плюс) (\\d+(?:\\.\\d+)?) (?:кг|кило\\S*),? (?:(?:и|на|сделал\\S*) )*(\\d+)'+REPS_+'$').exec(t);
 if(m){const to=last.weight+(/минус/.test(t)?-1:1)*m[1];if(to>0)t=to+' кг на '+m[2];}
 // «вес не тот, 105» — поправка веса, а не новый подход
 if(last&&last.weight>0)t=t.replace(/^(?:(?:ой|нет|стоп) ?,? )*вес не то[тй],? (?:(?:а|был\S*|там|надо|должно быть) )*(\d+(?:\.\d+)?)(?: (?:кг|кило\S*))?$/,'вес был $1');
 // «жим лёжа 60 три на десять», «присед 80 пять на пять» — вес, подходы и повторы
 m=new RegExp('^([^\\d]*[^\\d, ]),? (\\d+(?:\\.\\d+)?)'+KG_+',? (\\d+) на (\\d+)'+REPS_+'$').exec(t);
 if(m&&+m[2]>=10&&+m[2]>+m[3]&&+m[3]>=2&&+m[3]<=10&&+m[4]>=+m[3]&&!unitOf({t:m[1].split(' ').at(-1)}))t=m[1]+' '+m[2]+' кг '+m[3]+' подходов по '+m[4];
 // «отжимания три на пятнадцать», «подтягивания 3 на 8» — подходы по повторам: веса у них нет, пока он не назван
 m=new RegExp('^([^\\d,]*[^\\d, ]),? (\\d+) на (\\d+)'+REPS_+'$').exec(t);
 if(m&&+m[2]>=2&&+m[2]<=6&&+m[3]>=+m[2]&&!/(?:^| )(?:с|со|вес\S*|плюс|на пояс\S*)(?= |$)/.test(m[1])){
  const tk=tokenize(m[1]),r=findOwn(tk,ctx)?null:findRule(tk),L=r?.rule.loadedId;
  if(r&&(L||r.id)&&(L||!metricsOf(lib(ctx,r.id)?.profile).includes('weight'))&&!/hold|duration|distance|timed/.test(lib(ctx,r.id)?.profile||'')&&!(cur&&L===cur.id&&last?.weight>0))t=m[1]+' '+m[2]+' подходов по '+m[3];
 }
 // «беговые лыжи» — не бег; «табата восемь раундов» — раунды, а не минуты: время спросит
 t=t.replace(/(^| )бегов(?:ые|ых|ыми) (?=лыж)/,'$1');
 if(/табат/.test(t)&&!/минут|секунд/.test(t))t=t.replace(/,? ?\d+ раунд\S*/,'');
 // «минуту в упоре простоял» — планка на прямых руках, а не отжимания
 if(/(?:^| )(?:в|на) упоре(?= |$)/.test(t)&&/(?:^| )(?:про|по)?(?:стоял|держал)\S*/.test(t)&&/минут|секунд/.test(t))t=t.replace(/(^| )(?:в|на) упоре(?: лежа)?(?: на (?:них|руках|полу|прямых руках))?/,'$1').replace(/(?:^| )(?:про|по)?(?:стоял|держал)\S*/,' ').replace(/^\s*/,'планка на прямых руках ').replace(/\s+/g,' ');
 // «повисел на турнике тридцать секунд» — вис, а не подтягивания
 if(/^(?:[^\d,]+ )?(?:по|про)?висе(?:л|ла) на (?:турник|перекладин)\S*(?= )/.test(t)&&/\d (?:сек|мин)|минут/.test(t))t=t.replace(/(?:по|про)?висе(?:л|ла) на (?:турник|перекладин)\S*/,'вис на перекладине').replace(/^(вис на перекладине) (\d+ (?:сек\S*|мин\S*)),? (\d+) раза?$/,'$1 $3 подхода по $2');
 return t===from?text:t.trim();
}
/* «не делал 3 подхода приседа», «не пробежал три круга» — не сделано: переписывать в подходы нечего (02.01.2027) */
const UNDONE=/(?:^|[ ,])не (?!(?:менее|более|меньше|больше|хуже|только|считая|спеша|торопясь|тяжело)(?= ))[а-я]+(?: [а-я]+)*:? \d|(?:^|[ ,])не (?:с|до)?(?:делал|успел|смог|стал|буд|получил|осилил|хочу)[^\d]* \d/;
const LEFT=/^(?:(?:я|сегодня|так|и|еще|пока|ну|опять|снова) )*не (?:[а-я]+ )+\d+ (?:подход|круг|бассейн|раунд)/,DONE_ELSE=/(?:^|[ ,])(?:а|но|только|зато|сделал|успел|записал|вместо)(?= |$)/;
const undone=text=>UNDONE.test(spelled(tokenize(clean(text))));
/* «пробежал три круга по стадиону, пресс 20», «табата на скакалке восемь раундов и пресс 20»: круги — не минуты,
   бег записывается без времени, и о нём бот спросит; соседние упражнения — как обычно (02.01.2027) */
function laps(text,ctx){
 const t=spelled(tokenize(clean(text))),gap='(?:,? (?:и|а|потом|затем|плюс)(?= )|,)+ ',none='(?!(?:[^,]* )?не )';
 const m=new RegExp('^(?:(.+?)'+gap+')?'+none+'((?:[^\\d,]+ )?(?:(?:пробежал|бежал|бегал|проплыл|плавал|проехал|ехал|прош[её]л|прошла|прокатил)\\S*(?: [^\\d,]+)?,? \\d+ (?:круг\\S*|бассейн\\S*)|табат\\S*(?: [^\\d,]+)?,? \\d+ (?:раунд\\S*|круг\\S*))(?: за \\d+ минут\\S*)?(?: [^\\d,]+?)?)(?:'+gap+'(.+))?$').exec(t);
 if(!m||!m[1]&&!m[3]&&/табат/.test(m[2])||/^\d+ (?:мин|час|сек|км|м(?:етр\S*)?(?: |$))/.test(m[3]||''))return null;
 const list=[];
 for(const [i,x] of [m[1],m[2].replace(/,? \d+ (?:круг|бассейн|раунд)\S*(?: за(?= \d))?/,''),m[3]].entries()){
  if(!x)continue;
  let r=parse(x,{...ctx,pending:null});if(r.kind==='ask'&&r.pending?.field==='meant')r=r.pending.record;
  if(i===1&&!r?.ask&&!/\d/.test(x))return null;
  for(let y=r;y;y=y.next)if(y.kind!=='record'||!y.exerciseId)return null;
  list.push(r);
 }
 return Object.assign(list.reduce((a,b)=>chained(a,b,ctx),null),{laps:true});   // время из прошлого раза сюда не подставлять: оно о другой дистанции
}
/* «три круга: отжимания 15, приседания 20», «отжимания 15 и приседания 20, три раза» — у каждого упражнения столько подходов, сколько кругов */
function rounds(text,ctx){
 const t=spelled(tokenize(clean(text))).replace(/^(?:[^\d,]+ )?кругов(?:ая|ую|ой)(?: тренировк\S*)?,? (?=.*\d+ (?:круг|раунд))/,''),a=new RegExp('^(?:[^\\d,]+ )?(\\d+) '+ROUND_+',? (.+)$').exec(t),b=!a&&new RegExp('^(.+?),? (?:(?:и )?(?:так|все это|всего) )?(\\d+) '+ROUND_+'$').exec(t)||!a&&/^(.+), (?:(?:и )?(?:так|все это|всего) )?(\d+) раза?$/.exec(t);
 if(!a&&!b)return null;const n=+(a?a[1]:b[2]),rest=a?a[2]:b[1];
 if(!(n>=(a?1:2)&&n<=12)||!/\d/.test(rest)||new RegExp(ROUND_).test(rest))return null;
 const r=parseSaid(rest,ctx),list=[];for(let x=r;x;x=x.next)list.push(x);
 if(list.length<2||r.later||list.some(x=>x.kind!=='record'||!x.exerciseId||x.ask||x.fromLast||x.sets.length!==1))return null;
 for(const x of list)x.sets=Array.from({length:n},()=>({...x.sets[0]}));
 return r;
}
/* «плавание 30 минут и бег», «бегал, потом жим 60 на 8», «пресс 20, приседания»: два занятия, у одного нет числа (02.01.2027).
   Число остаётся у того, в чьей части сказано. Сказано глаголом — записывается, о числе бот спросит; названием — «уже сделал или только добавить?».
   «Отжимания и приседания по 20» — по двадцать каждого. */
const ASIDE=/(?:^|[ ,])(?:не|без|или|если|вместо|между|добав\S*|запланир\S*|постав\S*|начн\S*|начин\S*|завтра|послезавтра|план(?:е|у|ом|ы|ах|ир\S*)?|програм\S*|замени\S*|убери|удали|каждый|обычно|раньше|хочу|буду|надо|нужно|можно|как|что|чем|почему|сколько|супер-?сет\S*|круг\S*|раунд\S*)(?=[ ,]|$)/;
function loose(text,ctx){
 const t=spelled(tokenize(clean(text)));if(!/,| и | а | потом | затем | плюс /.test(t)||ASIDE.test(t)||/[:;«»"]/.test(text))return null;
 const known=x=>{const k=tokenize(x),own=findOwn(k,ctx);if(own)return own.id||'own';const r=findRule(k);if(r)return r.rule.group||r.id||JSON.stringify(r.rule.all||r.rule);const l=findLibrary(k,ctx);return l&&!l.ids.includes('rest')?l.ids[0]:null;},head=id=>String(id).split('-')[0];
 const parts=[];
 for(const x of t.split(/(?:,? (?:и|а|потом|затем|плюс)(?= )|,)+ /)){
  const id=known(x),last=parts.at(-1);
  if(!id){if(!last)return null;last.said+=', '+x;continue;}
  if(last&&head(last.id)===head(id))return null;                                                    // «бассейн, проплыла километр» — одно
  parts.push({id,said:x});
 }
 const full=x=>tokenize(x.said).some(valued);
 if(parts.length<2||parts.every(full)||parts.some(x=>!full(x)&&/бол(?:ит|ят|ел|ь)|ноет|ноют|устал|тянет|свело|потянул/.test(x.said))||parts.some(x=>/(?:^| )(?:[а-я]+(?:ает|яет|ают|яют|ается|яется|аются)|ходит|ходят|едет|едут|сидит|сидят|лежит)(?= |$)/.test(x.said)))return null;   // «уже бегает» — не о себе

 const did=/^(?:(?:я|сегодня|ну|еще) )*((?:с|по)?делал\S*) /.exec(t)?.[1],each=/ (по \d.*)$/.exec(parts.at(-1).said)?.[1],share=each&&parts.slice(0,-1).every(x=>!full(x)),list=[],later=[];
 for(const [i,x] of parts.entries()){
  const noun=!full(x),said=(did&&i&&noun?did+' ':'')+x.said+(share&&i<parts.length-1?' '+each:''),c={...ctx,pending:null,lastRecord:null},r=noun&&!share?(root.HappySportBot?.parse||parse)(said,c):parse(said,c);   // без числа — со всеми правилами: «пресс болит» не занятие
  if(r.kind==='ask'&&r.pending?.field==='meant'&&noun||r.kind==='ask'&&r.pending?.field==='exercise'&&r.buttons){later.push({...r,said:x.said});continue;}
  for(let y=r;y;y=y.next)if(y.kind!=='record'||!y.exerciseId)return null;
  if(r.later)return null;
  list.push(r);
 }
 const ids=[...list.map(x=>x.exerciseId),...later.map(x=>x.pending.record?.exerciseId).filter(Boolean)].map(head);if(new Set(ids).size<ids.length)return null;
 if(!list.length){const [first,...rest]=later;return {...first,later:rest};}
 const out=list.reduce((a,b)=>chained(a,b,ctx),null);
 return later.length?Object.assign(out,{later}):out;
}
function parseSaid(text,ctx={}){
 if(!ctx.spoken&&!ctx.pending&&!ASKED.test(String(text||''))){const t=spelled(tokenize(clean(text)));if(UNDONE.test(t)&&LEFT.test(t)&&!DONE_ELSE.test(t.replace(/^.*?не [а-я]+/,'')))return {kind:'s11_say',reply:'Хорошо, не записываю.',what:'not'};}
 if(!ctx.spoken&&!ctx.pending&&!ASKED.test(String(text||''))&&!undone(text)){const r=laps(text,ctx)||rounds(text,ctx)||loose(text,ctx);if(r)return r;text=reword(text,ctx);}
 // «подход 1 85 на 5» — первый подход
 if(!ctx.spoken&&ctx.active)text=String(text||'').replace(/(^|[\s.,;!?])подход\s*№?\s*([1-6])\s*(?:это|был|[-—:])?\s+(?=\d+(?:[.,]\d+)?\s*(?:кг|на|[xх×]|раз))/gi,(m,a,n)=>a+['первый','второй','третий','четвёртый','пятый','шестой'][n-1]+' подход ');
 if(!ctx.spoken)text=String(text||'').replace(/(^|\s)столько же\s*[,:—-]?\s*(?=\d)/gi,'$1тоже ');
 if(ctx.spoken)return parseCore(text,{...ctx,said:text});                 // кусок фразы (две записи, переспрос) — командам тоже кусок
 const asked=ASKED.test(String(text||'')),ask=/(?:^|\s)(?:запиш\S*|записать|можете|можешь|можно)(?=\s|$|[,.!?])/i.test(String(text||''));
 const r=parseCore(text,ctx),R=W().replies,show=()=>({kind:'s10_status',what:ctx.active?'done':'summary',exerciseId:null,meta:true});
 const nums=tokenize(clean(String(text||''))).some(t=>t.n!=null);
 // «а та запись, где 7 километров, не осталась?» — все числа в вопросе: вопрос ничего не правит (третий прогон, 22.12.2026)
 if(asked&&nums&&ctx.active&&!ask&&!FIX.test(text)&&['record','edit'].includes(r.kind)&&!r.answer&&r.exerciseId!=='rest'
  &&!String(text).split(/(?<=[?!.])\s+/).some(p=>!/\?\s*$/.test(p)&&tokenize(clean(p)).some(t=>t.n!=null)))return show();
 // прогулка уже записана, человек уточняет её километры или время — правится она, а не пишется вторая
 if(ctx.active&&nums&&(asked||FIX.test(text)||/(?:^|\s)(?:а не|не)\s+\S*\d|а не (?:пять|десять)/i.test(text)||REFINE.test(text)||(WALKED.test(text)&&!/(?:^|\s)(?:утром|дн[её]м|вечером|ночью|вчера|позже|обратно|сначала)(?=[\s,.]|$)/i.test(text)))&&!/(?:^|\s)(?:ещ[её]|потом|снова|убер\S*|удали(?:те)?|удалить)(?=[\s,.!?]|$)/i.test(text)
  &&['record','edit','notFound','refuse','pause','ask','s10_status'].includes(r.kind)&&!r.next){
  const cur=currentExercise(ctx),prof=lib(ctx,cur?.id)?.profile;
  if(/distance_time/.test(prof||'')&&lastDoneSet(cur)&&(!r.exerciseId||same(r.exerciseId,cur.id))){
   const v=cardioSaid(text,prof);if(Object.keys(v).length)return unlessSame({kind:'edit',target:'last',changes:v,replaced:true},ctx,show);
   if(asked&&['record','edit'].includes(r.kind)&&!r.answer)return show();                      // переспрос без новых чисел прогулку не меняет
  }
 }
 // «закончим тренировку, я шла 1 час 15 минут» — недостающее время дописывается, потом вопрос «Завершить?»
 if(r.kind==='finish'&&ctx.active){
  const cur=currentExercise(ctx),last=lastDoneSet(cur),prof=lib(ctx,cur?.id)?.profile,tk=tokenize(clean(spoken(text)));
  if(last&&metricsOf(prof).includes('seconds')&&!(last.seconds>0)&&!/не (?:законч|заверш)/i.test(text)){
   const v=readValues(tk,prof);if(v.seconds>0)return {kind:'edit',target:'last',changes:{seconds:v.seconds},then:'finish'};
  }
  return r;
 }
 // «подтягивания не так, там 3 подхода по 10, а не 1 по 3, исправь» — прошлая запись этого упражнения заменяется (22.12.2026)
 if(r.kind==='record'&&ctx.active&&!r.next&&!r.dropLast&&r.sets.length>1&&/(?:^|\s)(?:исправь\S*|поправь\S*|не так|неправильно|неверно)(?=[\s,.!?)]|$)|а не \d+ (?:по|на|х) \d/i.test(text)){
  const e=ctx.active.exercises.findLast(x=>x.id===r.exerciseId),n=e?e.sets.filter(x=>x.done).length:0;
  const k=ctx.lastRecord?.exerciseId===r.exerciseId?ctx.lastRecord.count:+(text.match(/а не (\d+) (?:по|на|х) \d/i)?.[1]||1);
  if(n)return {...r,dropLast:Math.min(k,n)};
 }
 // «первый подход 50 на 8», когда первый уже записан, — уточнение первого, а не новый подход
 if(r.kind==='record'&&ctx.active&&!r.next&&r.sets.length===1&&/(?:^|\s)(?:перв|втор|трет|четв[её]рт|пят|шест)\S*\s+(?:подход|(?:тоже\s+|там\s+)?был[аио]?(?=\s)|тоже\s+\S+\s+был)/i.test(text)){
  const cur=currentExercise(ctx),n=ordinal(tokenize(clean(text))),done=(cur?.sets||[]).filter(x=>x.done).length;
  if(n!=null&&n<done&&cur.id===r.exerciseId&&!r.fromLast)return {...replaceLast(r),index:n};
 }
 if(!asked)return incomplete(r,{...ctx,said:text})?replaceLast(r):r;
 // «ой, подождите, в часах 5,4 километра и 58 минут» — упражнение не названо, но все его показатели названы: поправка последнего
 if((r.kind==='notFound'||(r.kind==='refuse'&&!r.question))&&ctx.active){
  const cur=currentExercise(ctx),prof=lib(ctx,cur?.id)?.profile,v=lastDoneSet(cur)?readValues(tokenize(clean(spoken(text))),prof):null;
  if(v&&prof==='distance_time'&&v.distance>0&&v.seconds>0)return unlessSame({kind:'edit',target:'last',changes:{distance:v.distance,seconds:v.seconds},replaced:true},ctx,show);
 }
 if(r.kind==='ask'&&r.question===R.askAgain)return show();
 if(r.kind==='notFound')return {kind:'refuse',reply:R.refuse,question:true};
 if(r.kind==='record'&&r.exerciseId==='rest')return {kind:'refuse',reply:R.refuse,question:true};
 if((r.kind==='record'||r.kind==='plan')&&!ctx.active&&!ask)return show();
 if(r.kind==='record'&&ctx.active&&!r.next){
  const cur=currentExercise(ctx);
  if(cur&&same(cur.id,r.exerciseId)&&lastDoneSet(cur)){
   if(r.sets.length===1)return unlessSame(replaceLast(r),ctx,show);
   // «чё? какие 40×45, там 40 на 8 и 45 на 5» — прошлая запись этого упражнения заменяется названной (22.12.2026)
   const lr=ctx.lastRecord;if(lr&&lr.exerciseId===r.exerciseId&&lr.count>=1)return {...r,dropLast:lr.count};
   return show();
  }
 }
 return r;
}
// «ходьба» после «скандинавской ходьбы», «жим» после «жима гантелей» — то же занятие, если группа одна
// «вышло 58 минут», «по времени 58 минут», «точнее, 5,4 км» после записанной прогулки — уточнение, а не вторая прогулка (22.12.2026)
const REFINE=/(?:^|[\s,.])(?:вышло|получилось|получается|оказалось|по времени|по расстоянию|(?:на|в|по) часах|на телефоне|посмотрел\S*|вспомнил\S*|точнее|вернее|кажется|на самом деле|вс[её]-таки|(?:это )?был[аио])(?=[\s,.:]|$)/i;
// «шла 58 минут» сразу после прогулки, где уже есть и километры, и время, — о ней же
const WALKED=/(?:^|\s)(?:шл[аи]|ш[её]л|ходил[аи]?|гулял[аи]?)(?=[\s,.:]|$)/i;
const FIX=/(?:^|\s)(?:исправ\S*|поправ\S*|помен\S*|замен\S*)(?=[\s,.!?:]|$)/i;
/* Прогулка, бег: что человек утверждает о пройденном (третий прогон, 22.12.2026). Только названное с единицей («5,4 км», «58 минут», «час десять»);
   вопрос, отрицание («не пять минут»), «раньше было…», стоянка и часы на циферблате («в 10:00») не считаются; названо дважды — верно последнее. */
function cardioSaid(text,prof){
 const out={};
 const t=String(text||'').replace(/«[^«»]*»|"[^"]*"/g,' ').replace(/(?:^|\s)(?:в|с|до|к)\s+\d{1,2}[:.]\d\d/gi,' ');
 for(const part of t.split(/(?<=[?!.])\s+/)){
  if(/\?\s*$/.test(part))continue;
  for(const c of part.split(/[,;](?!\d)(?!\s*\d)|\s(?:а|но)\s(?!\d)/)){
   const tk=tokenize(clean(c.replace(/^\s*(?:а\s+)?не\s.*?(?=\sа\s\d)/i,' ')));if(!tk.length)continue;
   if(/(?:^| )(?:раньше|стоял\S*|постоял\S*|разговарив\S*|отдыхал\S*|лишн\S*|осталась|осталось)(?= |$)/.test(textOf(tk)))continue;
   const keep=tk.filter((x,i)=>{
    if(x.n==null)return true;
    let b=i-1;while(b>=0&&/^(?:ровно|уже|просто)$/.test(tk[b].t))b--;
    if(tk[b]?.t==='не'||(tk[b]?.t==='в'&&/^час/.test(tk[i+1]?.t||'')))return false;      // «не пять минут», «утром, в десять часов»
    return !!unitOf(tk[i+1])||/^час/.test(tk[i-1]?.t||'');});
   const v=readValues(keep,prof);
   if(v.distance>0)out.distance=v.distance;if(v.seconds>0)out.seconds=v.seconds;
  }
 }
 return out;
}
const same=(a,b)=>a===b||(!!groupOf(a)&&groupOf(a)===groupOf(b));
// поправлять нечего (в подходе уже это) — показать, что записано, а не «Исправлено»
function unlessSame(e,ctx,show){const last=lastDoneSet(currentExercise(ctx));return last&&Object.keys(e.changes).every(k=>last[k]===e.changes[k])?show():e;}
function replaceLast(r){const changes={};for(const k of ['weight','reps','seconds','distance']){const v=r.sets[0][k];if(v!=null)changes[k]=v;}return {kind:'edit',target:'last',changes,replaced:true};}
// прошлый подход того же упражнения неполный (нет повторов, нет расстояния), а новая фраза даёт недостающее — это уточнение
function incomplete(r,ctx){
 if(r.kind!=='record'||r.next||r.sets.length!==1||r.fromLast||!ctx.active)return false;
 const cur=currentExercise(ctx),last=lastDoneSet(cur);if(!cur||!same(cur.id,r.exerciseId)||!last)return false;
 const x=r.sets[0],m=metricsOf(lib(ctx,cur.id)?.profile),more=/(?:^|\s)(?:ещ[её]|потом|снова)(?=\s)/i.test(ctx.said||'');
 // прогулка записана без времени, потом «я ходила час пятнадцать» — время к той же прогулке
 if(m.length===2&&m.includes('distance')&&m.includes('seconds')&&!m.some(k=>last[k]>0&&x[k]>0)&&m.some(k=>!(last[k]>0)&&x[k]>0)&&!more)return true;
 if(more&&m.some(k=>last[k]>0))return false;   // «бег 5 км», потом «ещё 2 км за 10 минут» — вторая пробежка, а первая стиралась (25.12.2026)
 return m.some(k=>!(last[k]>0)&&x[k]>0)&&m.every(k=>!(last[k]>0)||x[k]>0);
}
// «первый», «во втором подходе» → 0, 1…; нет порядкового слова — null
function ordinal(tokens){const L=['перв','втор','трет','четверт','пят','шест'];for(const t of tokens){if(t.n!=null)continue;const k=L.findIndex(st=>new RegExp('^'+st+'(?:ый|ой|ий|ого|ому|ом|ем|ье|ьем|ьего|ую|ая)$').test(t.t));if(k>=0)return k;}return null;}
function parseCore(text,ctx={}){
 if(!ctx.spoken){ctx={...ctx,spoken:true,said:text};text=spoken(text);}
 const s=clean(text);
 const tokens=tokenize(s);
 if(!tokens.length)return {kind:'empty'};
 const str=textOf(tokens),I=W().intents,R=W().replies;
 const B='(?:(?<![\\p{L}\\d])(?=[\\p{L}\\d])|(?<=[\\p{L}\\d])(?![\\p{L}\\d]))';
 const re=k=>new RegExp(I[k].replaceAll('\\b',B),'u');

 // острые жалобы на тренировке — раньше всего (Астамур 20.12.2026): подход не пишется, готовый текст с номером скорой
 // боль в спине — раньше острых жалоб (Астамур 24.12.2026): серьёзный повод, бросить упражнения и показаться врачу
 if(re('back').test(str))return {kind:'health',reply:R.back.replace('{n}',emergency(ctx.timeZone))};
 if(re('health').test(str))return {kind:'health',reply:R.health.replace('{n}',emergency(ctx.timeZone))};
 // сомнение между числами (проба 12 бесед, Астамур 22.12.2026): «раз десять или восемь», «6, а может 5» — не угадываем:
 // названное точно пишется, спорное поле остаётся пустым и бот переспрашивает «10 или 8?». «10 или 8… восемь» — решено: 8.
 if(!ctx.noAlt){const alts=altNumbers(tokens);
  if(alts.length){
   const drop=new Set(),open=[];
   for(const alt of alts){
    const later=tokens.slice(alt.j+1).some(t=>t.n!=null&&(t.n===alt.a||t.n===alt.b));
    for(let k=later?alt.i:alt.i+1;k<=alt.j;k++)if(later||k===alt.j||!unitOf(tokens[k])||unitOf(tokens[alt.j+1]))drop.add(k);   // «час или полтора»: мера одна на оба числа
    if(!later)open.push(alt);
   }
   const r=parse(spelled(tokens.filter((t,k)=>!drop.has(k))),{...ctx,noAlt:true});
   if(!open.length)return r;
   const q=alt=>num(alt.a)+' или '+num(alt.b)+'?';
   // километры и минуты хранятся в метрах и секундах: «5 или 6 км», «30 или 40 минут» (законы бота, 23.12.2026: из двух названных чисел не выбирает)
   const UNITS={reps:[1],weight:[1],seconds:[60,1,3600],distance:[1000,1]},unit=(x,f,n)=>n>0&&x[f]>0?UNITS[f].find(u=>x[f]===n*u):undefined;
   if(r.kind==='edit'&&r.answer&&ctx.pending)return {kind:'ask',question:q(open[0]),values:[open[0].a,open[0].b],pending:{...ctx.pending,values:[open[0].a,open[0].b]}};
   if(r.kind==='record'&&r.sets?.length){
    // каждое спорное число — своё поле своего подхода; «2 подхода по 10 или 8» — все подходы фразы
    // и своё упражнение: «присед 100 на 5, потом жим 80 раз 10 или 8» — вопрос о жиме
    const asks=[],claimed=new Set(),nodes=[];for(let x=r;x;x=x.next)if(x.kind==='record'&&x.sets?.length)nodes.push(x);
    for(const alt of open){
     const free=(x,f)=>!claimed.has(x)&&unit(x,f,alt.a)!=null,node=nodes.find(z=>['reps','weight','seconds','distance'].some(f=>z.sets.some(x=>free(x,f))));
     // «два или три подхода по 10»: меньшее число подходов сделано точно, о последнем — вопрос
     if(!node||tokens[alt.j+1]&&unitOf(tokens[alt.j+1])==='sets'){
      const z=nodes.at(-1),few=Math.min(alt.a,alt.b),many=Math.max(alt.a,alt.b);
      if(unitOf(tokens[alt.j+1])==='sets'&&z.sets.length===alt.a&&few>=1&&many-few<=3&&z.sets.every(x=>JSON.stringify(x)===JSON.stringify(z.sets[0]))){
       z.sets.length=few;asks.push({field:'sets',question:num(alt.a)+' или '+num(alt.b)+' подхода?'.replace('подхода',alt.b>4?'подходов':'подхода'),buttons:[alt.a,alt.b],values:[alt.a,alt.b],backs:[0],more:{exerciseId:z.exerciseId,set:{...z.sets[0]},have:few}});
      }
      continue;
     }
     const same=node.sets.every(x=>JSON.stringify(x)===JSON.stringify(node.sets[0])),k=['reps','weight','seconds','distance'].find(f=>node.sets.some(x=>free(x,f)));
     const u=unit(node.sets.find(x=>free(x,k)),k,alt.a),e=lib(ctx,node.exerciseId),timed=k==='seconds'||k==='distance',vals=[alt.a*u,alt.b*u],labels=timed?vals.map(x=>sayValue(k,x,e)):null,tail=/ \D+$/;
     const idx=same?node.sets.map((x,n)=>n):[node.sets.findIndex(x=>free(x,k))];
     for(const n of idx){claimed.add(node.sets[n]);node.sets[n][k]=null;}
     if(k==='weight')node.weightFromPast=false;
     const on=node===nodes.at(-1)?null:node.exerciseId;
     const ask=!timed?q(alt):(labels[0].match(tail)?.[0]===labels[1].match(tail)?.[0]?labels[0].replace(tail,''):labels[0])+' или '+labels[1]+'?';
     asks.push({field:k,question:(on?lib(ctx,on)?.name+': ':'')+ask,buttons:vals,values:vals,...(timed?{labels,unit:u}:{}),backs:idx.map(n=>node.sets.length-1-n).reverse(),...(on?{on}:{})});
    }
    if(asks.length){const [first,...rest]=asks;r.ask={...first,pending:{field:first.field,target:'last',backs:first.backs,values:first.values,...(first.on?{on:first.on}:{}),...(first.unit?{unit:first.unit}:{}),...(first.more?{more:first.more}:{}),queue:rest}};}
   }
   return r;
  }
 }
 // ответ на «Сколько раз?» живой речью: «ой не помню, раз десять наверное» — одно число, упражнение не названо, —
 // это ответ на вопрос, а не правка веса (было: вес 40 стал 8). Пишется только спрошенное поле.
 const answer=(p,val)=>{const [next,...queue]=p.queue||[];
  return {kind:'edit',target:p.target||'last',changes:{[p.field]:val},answer:true,...(p.backs?{backs:p.backs}:{}),...(p.on?{on:p.on}:{}),
   ...(next?{ask:{...next,pending:{field:next.field,target:'last',backs:next.backs,values:next.values,...(next.on?{on:next.on}:{}),...(next.unit?{unit:next.unit}:{}),...(next.more?{more:next.more}:{}),queue}}}:{})};};
 // «6» на «5 или 6 км?», «полторы» на «1 или 1:30 мин?», «три» на «2 или 3 подхода?»: названо одно из предложенных
 if((ctx.pending?.unit||ctx.pending?.more)&&!findOwn(tokens,ctx)&&!findRule(tokens)&&!re('remove').test(str)){
  const p=ctx.pending,said=tokens.filter((t,k)=>t.n!=null&&tokens[k-1]?.t!=='не').map(t=>t.n),n=said.length?said.at(-1):/^(?:минут[ау]|час|километр)$/.test(tokens.at(-1)?.t||'')?1:null;
  if(p.more&&p.values.includes(n))return n>p.more.have?{kind:'record',exerciseId:p.more.exerciseId,sets:Array.from({length:n-p.more.have},()=>({...p.more.set}))}:{kind:'s11_say',reply:'Хорошо, подходов: '+num(n)+'.',what:'sets'};
  if(p.unit){const v=[n*p.unit,n].find(x=>n!=null&&p.values.includes(x));if(v!=null)return answer(p,v);}
 }
 // «Прошлый подход был 85 кг, а не 80. Что записать?» — «оба по 80», «прошлый тоже 80»: ошибкой был и прошлый подход, правятся оба
 if(ctx.pending?.same&&/(?:^| )(?:оба|обоих|обе|везде|прошл\S*|предыдущ\S*|там|тот)(?= |$)/.test(str)){
  const p=ctx.pending,said=tokens.filter((t,k)=>t.n!=null&&tokens[k-1]?.t!=='не').map(t=>t.n),big=p.field==='distance'?1000:p.field==='seconds'?60:1;
  if(said.length===1&&(said[0]===p.values[0]||said[0]*big===p.values[0]))return answer({...p,backs:[...p.backs,p.same]},p.values[0]);
 }
 const resting=/(?:^| )(?:отдых|отдохн|перерыв|пауз)/.test(str);                     // «отдых 2 минуты» — не ответ на «Сколько времени?» (02.01.2027)
 if(ctx.pending&&!resting&&['reps','seconds','weight','distance'].includes(ctx.pending.field)&&!re('more').test(str)&&new Set(tokens.filter(t=>t.n!=null).map(t=>t.n)).size===1&&!findOwn(tokens,ctx)&&!findRule(tokens)){
  const p=ctx.pending,units=tokens.map(unitOf).filter(Boolean),want={reps:['reps'],seconds:['min','sec','hour'],weight:['weight'],distance:['km','m']}[p.field];
  if(units.every(u=>want.includes(u))){
   const v=readValues(tokens.filter((t,k)=>t.n==null||tokens.findIndex(x=>x.n===t.n)===k),p.field==='seconds'?lib(ctx,currentExercise(ctx)?.id)?.profile||'hold':p.field==='weight'?'load_reps':p.field==='distance'?'distance_time':'reps');
   const one=tokens.find(t=>t.n!=null).n,val=v[p.field]!=null?v[p.field]:p.field==='distance'&&one<=100?Math.round(one*1000):one;   // «5,4» на вопрос о километрах
   return answer(p,val);
  }
 }
 // «восемь вроде. да 8» на «10 или 8?» — названо одно из предложенных чисел, остальные слова не мешают
 if(ctx.pending?.values&&!findOwn(tokens,ctx)&&!findRule(tokens)&&!re('remove').test(str)){
  const said=tokens.filter((t,k)=>t.n!=null&&tokens[k-1]?.t!=='не').map(t=>t.n);
  if(said.length&&ctx.pending.values.includes(said.at(-1)))return answer(ctx.pending,said.at(-1));
 }
 // команды и вопросы (задание 2, 19.12.2026): bot/commands-ru.js; фраза-команда никогда не пишет подход
 let cmd=null;const MISFIRE=['s4_schedule','pause','s4_openRecord','saveProgram','refuse'];
 if(root.HappySportBotCommands&&!ctx.noCommands){
  const h={clean,tokenize,textOf,near:id=>id&&ctx.active&&!ctx.active.exercises.some(e=>e.id===id)&&ctx.active.exercises.findLast(e=>same(e.id,id))?.id||id,   // «покажите мою ходьбу» после скандинавской — она
   exerciseIn:t=>{const tk=tokenize(clean(t)),r=findRule(tk),act=ctx.active?.exercises||[];                 // сначала то, что уже в тренировке
   if(r)for(const id of [r.id,r.rule.loadedId])if(id&&act.some(e=>e.id===id))return id;
   return inWorkout(tk,ctx)||namedId(tk,ctx,true);},
   options:t=>{const tk=tokenize(clean(t)),own=findOwn(tk,ctx),r=own?null:findRule(tk);                       // все упражнения, которые могли иметь в виду: «жим» — штанга, гантели, тренажёр
    if(own)return [own.id];if(!r)return [];
    return [...new Set([r.id,r.rule.loadedId,...(r.id&&!r.rule.general?[]:[...(r.rule.ask||[]),...W().exercises.filter(x=>x.group&&x.group===r.rule.group).map(x=>x.id)])].filter(Boolean))];},
   pastSet:(s,P)=>root.HappySportBotPastSet?.(s,P,h)||null,named:t=>{const tk=tokenize(clean(t));return !!(findOwn(tk,ctx)||findRule(tk)||findLibrary(tk,ctx));},parseRest:(t,id)=>parse(t,{...ctx,noCommands:true,...(id?{chosenId:id}:{})}),chained:(a,b)=>chained(a,b,ctx)};
  const said=ctx.said??text;                                   // командам — фраза как сказана (часы «с 18:00 до 19:30», названия в кавычках)
  let c=root.HappySportBotCommands(said,ctx,h);
  for(const more of root.HappySportBotCommandsMore||[]){if(c)break;c=more(said,ctx,h);}            // пачки 2–4 (19.12.2026): bot/commands-s*.js
  if(c&&c.kind==='s4_fixSet'&&!ctx.active&&!c.relative&&!c.day)c=null;                       // «у меня не подходы, а ходьба» до начала — это запись, не правка
  if(c&&c.kind==='rest'&&(/\?/.test(text)||/(?:^| )(?:спал\S*|сон\S*|норм\S*|можно ли|дней|день)(?= |$)/.test(str)))return {kind:'refuse',reply:R.refuse,question:true};   // «спал 5 часов, сколько отдыхать?» — вопрос, не перерыв
  if(c&&c.kind==='pause'&&/\?/.test(text)&&/\d/.test(text))c=null;                          // «подождите, что за 5:00? вышло 58 минут» — не пауза
  if(c&&c.kind==='rest'&&c.exerciseId==='rest')c.exerciseId=null;
  if(c&&c.kind==='edit'&&(re('advice').test(str)||/(?:^| )(?:удали|убери|сотри)/.test(str)))c=null;                                       // «в последнем 105 на 4, сколько ставить дальше?» — вопрос, не правка
  cmd=c;
 }
  // «бицепс пропустил, заканчивай тренировку» — конец тренировки сильнее вопроса о пропусках и записи дня
  if(ctx.active&&cmd&&/^(?:s8_missed|s4_editRecord|s4_schedule|editTime)$/.test(cmd.kind)&&/(?:^| )(?:законч(?:и|ите|им|ить)|заканчива(?:й|йте|ем)|заверш(?:и|ите|им|ить)|закро(?:й|йте|ем))(?: \S+){0,2} тр[еэ]н\S*/.test(str)&&!/(?:^| )(?:не|как) (?:мне )?(?:законч|заверш|закр)/.test(str)&&!/\d/.test(str))return {kind:'finish'};
 // «что записано», «покажи», «на чём остановились», «не записалось ли дважды», «сохранилась?» — показать, ничего не писать
 {const c=cmd;if(!ctx.noMeta&&(!c||(MISFIRE.includes(c.kind)&&(ctx.active||c.kind!=='s4_openRecord')))){
  const show=/(?:^| )(?:(?:что|че|чо|чего) (?:теперь |щас |сейчас |там |в итоге )*в тренировк\S*|итог\S*(?: \S+){0,2} (?:щас|сейчас|теперь)|итог\S*$|что (?:у меня |у нас )?(?:сейчас |уже |в итоге |всего |там )*(?:записан\S*|записал\S*|сохранил\S*|получилось за)|покажи\S*(?: мне)?(?: пожалуйста)?(?: что| че| чо| чего| тренировк\S*| запис\S*| сегодня\S*| итог| весь| все| подход\S*)|что я (?:уже )?(?:сделал\S*|записал\S*)|на чем (?:мы )?остановил\S*|(?:записал\S*|записан\S*|сохранил\S*|удалил\S*) ли|не записал\S* ли|(?:сколько|какие) (?:сейчас |теперь |у меня )*(?:подход\S*|запис\S*)(?: \S+)? (?:записан\S*|сейчас|сегодня|теперь|в тренировке)|(?:тренировк\S* )?(?:то |вообще )?сохранил(?:ась|ось|ся|и)(?: вообще| ли)?(?: ?\?|$)|я же(?: \S+){0,6} (?:записал\S*|сказал\S*)|должно быть)(?= |$)/;
  const now=ctx.active&&/(?:^| )(?:покажи\S*|что|че|чо)(?= |$)/.test(str)&&/(?:^| )(?:записал\S*|записан\S*)(?= |$)/.test(str);
  // «отмените то, что вы сейчас записали, я перепутала» — отмена, а не «что записано»
  if(ctx.active&&/^(?:\S+ ){0,4}отмени(?:те)?(?= |$)/.test(str)&&/(?:^| )(?:записал\S*|записан\S*)(?= |$)/.test(str)&&!/(?:^| )тренировк/.test(str))return {kind:'undo'};
  const told=now||/(?:^| )(?:записан\S*|записал\S*|записалось|убрал\S*|удалил\S*|сохранил\S*|исправил\S*)(?= |$)/.test(str)&&ASKED.test(text)&&!/(?:^| )(?:запиши|запишите)(?= |$)/.test(str);
  const sure=/\d+ подход\S* по \d|\d+ ?[xх×] ?\d/.test(str)&&/(?:^| )(?:записано|должно быть)(?= |$)/.test(str)&&!/что записано/.test(str);   // «в смысле записано? там 3 подхода по 10» — числа названы, это поправка
  const finishy=ctx.active&&c&&c.kind==='s4_schedule'&&/(?:^| )(?:законч\S*|заверш\S*)(?= |$)/.test(str)&&/(?:^| )тренировк/.test(str)&&!/(?:^| )как (?:мне )?(?:законч|заверш)/.test(str);
  if(finishy&&!show.test(str))return {kind:'finish'};
  if(c&&!(show.test(str)||told))return c;
  if(!sure&&(show.test(str)||told)&&!/(?:^| )(?:прошл(?:ый|ая|ое|ой|ую|ом|ые|ых|ого|ым|ому)|вчера|позавчера|недел\S*|месяц\S*|расписан\S*|рекорд\S*|завтра)(?= |$)/.test(str))return {kind:'s10_status',what:ctx.active?'done':'summary',exerciseId:null,meta:true};
  // «всё, бицуху не делал, закончил», «завершите, пожалуйста, тренировку» — конец тренировки внутри длинной фразы
  if(ctx.active&&/(?:^| )(?:законч\S*|заверш\S*|заканчива\S*)(?= |$)/.test(str)&&!/(?:^| )(?:не законч\S*|не заверш\S*|как (?:мне )?(?:законч|заверш)\S*)(?= |$)/.test(str)){
   const own=findOwn(tokens,ctx),rule=findRule(tokens),nums=tokens.some(t=>t.n!=null);
   const skipped=/(?:^| )(?:не делал\S*|не стал\S*|не успел\S*|пропустил\S*|не буду)(?= |$)/.test(str);
   if(/(?:^| )тренировк/.test(str)||(!nums&&(!(own||rule)||skipped)))return {kind:'finish'};
  }
  // «удали в планке подход 2:00», «удали ещё 4 последних», «подход лишний, удали его» — убрать, никогда не записывать
  if(ctx.active&&/(?:^| )(?:удали\S*|убери\S*|убрать|удалить|сотри|стереть)(?= |$)/.test(str)&&!/(?:^| )(?:упражнени\S*|из тренировки)(?= |$)/.test(str)){
   const nth=ordinal(tokens.slice(Math.max(0,tokens.findIndex(t=>/^(?:удал|убер|убра|сотри|стер)/.test(t.t)))));    // «удали первый» — первый, а не последний
   const k=tokens.findIndex(t=>/^последн/.test(t.t)),near=k>=0?[tokens[k-1],tokens[k+1]].find(t=>t&&t.n!=null):null;
   if(near&&Number.isInteger(near.n)&&near.n>1&&near.n<=20)return {kind:'remove',target:'last',count:near.n};
   const cut=tokens.slice(Math.max(0,tokens.findIndex(t=>/^(?:удал|убер|убра|сотри|стер)/.test(t.t))));      // числа — после слова «удали»; значения сильнее номера
   if(nth!=null&&!cut.some(t=>t.n!=null))return {kind:'remove',target:'last',index:nth};
   const v=readValues(cut.some(t=>t.n!=null)?cut:tokens,lib(ctx,currentExercise(ctx)?.id)?.profile||'load_reps');
   const match={};for(const f of ['weight','reps','seconds','distance'])if(v[f]!=null)match[f]=v[f];
   const id=inWorkout(tokens,ctx)||namedId(tokens,ctx,false),named=id||findRule(tokens);
   // «убери бицепс, не буду делать» — упражнение, а не последний подход соседнего (сверка с прогоном 590 фраз, 22.12.2026)
   if(named&&!Object.keys(match).length&&!/(?:^| )(?:подход\S*|сет\S*|последн\S*|запись|повтор\S*|вес|лишн\S*)(?= |$)/.test(str))return id?{kind:'removeExercise',exerciseId:id}:{kind:'ask',question:R.askRemove};
   // «разводку убери» — слово рядом с «убери» боту незнакомо: спросить, а не удалять подход другого упражнения
   if(!named&&!Object.keys(match).length&&!/(?:^| )(?:подход\S*|сет\S*|последн\S*|запись|повтор\S*|вес|лишн\S*|ошиб\S*)(?= |$)/.test(str)){
    const v=tokens.findIndex(t=>/^(?:удал|убер|убра|сотри|стер)/.test(t.t)),odd=[tokens[v-1],tokens[v+1]].some(t=>t&&t.n==null&&t.t.length>=5&&/[уюаяыи]$/.test(t.t)&&!idleWords().has(t.t)&&!/^(?:пожалуйста|совсем|отсюда|тогда|сейчас|давай\S*|нужно|только|сразу|просто|запис\S*|добав\S*|можешь|можете|ладно)$/.test(t.t));
    if(odd)return {kind:'ask',question:R.askRemove};
   }
   return {kind:'remove',target:'last',...(Object.keys(match).length?{match}:{}),...(id?{exerciseId:id}:{})};
  }
 }}
 if(cmd)return cmd;
 // запуск тренировки по фразе (19.12.2026): «начни тренировку: жим лёжа на уличном, 4 подхода, перерыв 3 минуты»
 if(re('plan').test(str)||(re('planAdd').test(str)&&/подход|сет/.test(str)))return plan(s,ctx);

 // ответ на вопрос бота: голое число (или число с единицей)
 const idle=new Set(W().fillers);
 const nums=tokens.filter(t=>t.n!=null).length,alone=tokens.some(t=>t.n==null&&W().unitAlone[t.t]!=null);
 if(ctx.pending&&(nums===1||(!nums&&alone&&ctx.pending.field==='seconds'))&&tokens.every(t=>t.n!=null||unitOf(t)||idle.has(t.t)||W().unitAlone[t.t]!=null)&&!re('more').test(str)&&!resting){
  const p=ctx.pending;
  if(p.field==='exercise'&&!nums)return {kind:'ask',question:R.askExercise,pending:p};
  if(p.field==='exercise')return {kind:'ask',question:R.askExercise,pending:{...p,number:tokens.find(t=>t.n!=null).n}};
  const v=readValues(tokens,p.field==='seconds'?lib(ctx,currentExercise(ctx)?.id)?.profile||'hold':'reps');
  // другая мера — не ответ: «400 метров» на «Сколько времени?» идёт в расстояние, «60 кг» на «Сколько раз?» в вес, вопрос остаётся (02.01.2027)
  const M={weight:'weight',km:'distance',m:'distance',min:'seconds',sec:'seconds',hour:'seconds',reps:'reps'},other=['reps','seconds'].includes(p.field)&&tokens.map(t=>M[unitOf(t)]).find(k=>k&&k!==p.field);
  if(other){
   const prof=lib(ctx,currentExercise(ctx)?.id)?.profile,x=metricsOf(prof).includes(other)?readValues(tokens,prof)[other]:null,question=p.field==='seconds'?R.askTime:R.askReps;
   return x!=null?{kind:'edit',target:p.target||'last',changes:{[other]:x},answer:true,ask:{question,pending:p}}:{kind:'ask',question,pending:p};
  }
  const val=v[p.field]!=null?v[p.field]:tokens.find(t=>t.n!=null)?.n;
  if(val==null)return {kind:'ask',question:p.field==='seconds'?R.askTime:R.askReps,pending:p};
  return answer(p,val);
 }
 if(re('help').test(str)&&/^(?:а )?можно(?= |$)/.test(str)&&!/(?:^| )(?:запис\S*|запиш\S*|отмет\S*|отмеч\S*|добав\S*|внес\S*|внос\S*|занес\S*|исправ\S*|удал\S*|убрать|диктов\S*|говорить|сказать|голосом)(?= |$)/.test(str))return {kind:'refuse',reply:R.refuse,question:true};   // «можно ли тренироваться с …» — вопрос, а не «Да, скажи присед» (аудит 22.12.2026)
 if(re('help').test(str)&&!/\d/.test(str))return anyStem(tokens,W().helpTopics)?{kind:'help',reply:R.help}:{kind:'offer',reply:R.offer};
 if(re('advice').test(str)){
  const found=findRule(tokens),L=found?.rule.loadedId,had=x=>x&&(ctx.active?.exercises.some(e=>e.id===x&&lastDoneSet(e))||historySets(ctx,x).length);
  const id=(found&&!had(found.id)&&had(L)?L:found?.id)||currentExercise(ctx)?.id||ctx.recentIds?.[0]||null;   // после «Завершить» — упражнение, которое только что делал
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
 // «85, а не 80», «повторов 5 а не 85», «в первом подходе исправь 80 на 85» — было и стало названы (третий прогон, 22.12.2026)
 const curF=currentExercise(ctx),doneF=(curF?.sets||[]).filter(x=>x.done);
 if(doneF.length){
  const nth=ordinal(tokens),idx=nth!=null&&nth<doneF.length?nth:nth==null&&ctx.lastEdit!=null&&doneF[ctx.lastEdit]?ctx.lastEdit:null,set=doneF[idx??doneF.length-1];
  const U='кг|кило\\S*|раз\\S*|повт\\S*|сек\\S*|мин\\S*|км|метр\\S*',NUM='(\\d+(?:\\.\\d+)?)',F=['weight','reps','seconds','distance'];
  const a=new RegExp('(?:(повтор\\S*|вес\\S*) (?:было |был |это )?)?'+NUM+'(?: ('+U+'))?(?: (?:был[аио]?|это|стало))? а не '+NUM+'(?: ('+U+'))?(?= |$)').exec(str);
  const b=!a&&new RegExp('(?:^| )(?:исправ|поправ|помен|замен)\\S*(?: (?!\\d)\\S+){0,3} (?:с )?'+NUM+'(?: ('+U+'))? на '+NUM+'(?: ('+U+'))?(?= |$)').exec(str);
  const from=a?+a[4]:b?+b[1]:null,to=a?+a[2]:b?+b[3]:null;
  const word=a?a[1]||a[3]||a[5]:b?b[2]||b[4]:null,unit=word?(/^вес|^кг|^кило/.test(word)?'weight':/^повт|^раз/.test(word)?'reps':unitOf({t:word})):null;
  const known=from!=null&&(unit?set[unit]===from||['min','sec','km','m','hour'].includes(unit):F.some(k=>set[k]===from));
  if(known&&(a||Math.abs(Math.log(to/from))<0.5))return {kind:'edit',target:'last',from,to,unit:unit||null,...(idx!=null?{index:idx}:{})};
  // «исправь 80 на 85», а там уже 85 — показать, что записано, а не писать 80 × 85
  if(from!=null&&!known&&(a||Math.abs(Math.log(to/from))<0.5)&&F.some(k=>set[k]===to))return {kind:'s10_status',what:'done',exerciseId:null,meta:true};
 }
 if(re('correction').test(str)){
  // «исправь первый», «в первом подходе было 85» (проба 12 бесед, 22.12.2026): правится подход с этим номером, а не последний
  const ORD=[['перв',1],['втор',2],['трет',3],['четверт',4],['пят',5],['шест',6]];
  const ordTok=tokens.find(t=>t.n==null&&ORD.some(([st])=>t.t.startsWith(st)));
  const index=ordTok?ORD.find(([st])=>ordTok.t.startsWith(st))[1]-1:ctx.lastEdit!=null?ctx.lastEdit:null;
  const tk=ordTok?tokens.filter(t=>t!==ordTok):tokens,st=textOf(tk),at=r=>index!=null&&r.kind==='edit'?{...r,index}:r;
  const cur0=currentExercise(ctx);
  // «не 2 минуты, а 2 подхода по минуте», «не 1, а 3 подхода по 10» — последний подход заменяется названными (22.12.2026)
  const sp=cur0&&st.match(/(?:^| )а (\d+) (?:подход\S*|сет\S*|раза?) по (\d+(?:\.\d+)?|минуте|минуту)(?: (кг|раз\S*|повт\S*|сек\S*|мин\S*|км|метр\S*))?/);
  if(sp&&+sp[1]>=1&&+sp[1]<=10){
   const prof=lib(ctx,cur0.id)?.profile||'load_reps',one=readValues(tokenize(clean((/^\d/.test(sp[2])?sp[2]:'1 минута')+(sp[3]?' '+sp[3]:''))),prof);
   const x={};for(const k of ['weight','reps','seconds','distance'])if(one[k]!=null)x[k]=one[k];
   const old=lastDoneSet(cur0);if(old&&old.weight>0&&x.weight==null&&metricsOf(prof).includes('weight'))x.weight=old.weight;
   if(Object.keys(x).length){
    const r={kind:'record',exerciseId:cur0.id,sets:Array.from({length:+sp[1]},()=>({...x})),dropLast:1};
    const bk=tk.findIndex((t,k)=>k>0&&t.brk&&k>tk.findIndex(z=>z.t==='а'));
    if(bk>0){const rest=parse(textOf(tk.slice(bk)),{...ctx,pending:null});if(rest.kind==='record'&&rest.exerciseId&&rest.exerciseId!==cur0.id)r.next=rest;}
    return r;
   }
  }
  const m=st.match(/(?:^| )не (\d+(?:\.\d+)?)(?: (кг|раз\S*|повт\S*|сек\S*|мин\S*))? а (\d+(?:\.\d+)?)(?: (\S+))?/);
  // «не 85 раз, а 85 кг на 5» — после «а» назван весь подход
  if(m){const tail=readValues(tokenize(clean(st.slice(st.indexOf(' а ',m.index)+3))),lib(ctx,cur0?.id)?.profile||'load_reps'),whole={};
   for(const k of ['weight','reps','seconds','distance'])if(tail[k]!=null)whole[k]=tail[k];
   if(Object.keys(whole).length>1)return at({kind:'edit',target:'last',changes:whole});}
  if(m)return at({kind:'edit',target:'last',from:Number(m[1]),to:Number(m[3]),unit:unitOf({t:m[2]||m[4]||''})||null});
  const cur=currentExercise(ctx),last=lastDoneSet(cur);
  const v=readValues(tk,lib(ctx,cur?.id)?.profile||'load_reps');
  const changes={};for(const k of ['weight','reps','seconds','distance'])if(v[k]!=null)changes[k]=v[k];
  const explicitUnit=tk.some(t=>unitOf(t))||/(^| )вес /.test(st);
  const wasWeight=/подходе был|(^| )вес /.test(st);
  if(wasWeight&&v.weight==null&&v.reps!=null&&!tk.some(t=>unitOf(t))){changes.weight=v.reps;delete changes.reps;}
  if(v.warmup!=null&&(!Object.keys(changes).length||/(^| )это был/.test(st)))changes.type=v.warmup?'warmup':'main';   // «это была разминка»
  // «не жим, а присед», «нет, жим 80 на 8» после приседа: подход переезжает в названное упражнение
  const ai=tk.findIndex(t=>t.t==='а');let named=namedId(ai>0?tk.slice(ai+1):tk,ctx,(changes.weight??last?.weight)>0);
  // «не штанги, гантели» без слова «жим» — то же движение с другим снарядом, если оно есть в справочнике (22.12.2026)
  if(cur&&/^(?:barbell|dumbbell)-/.test(cur.id)&&(!named||named===cur.id)){
   const no=/(?:^| )не (?:на |с |со )?(штанг|гантел)/.exec(st)?.[1],want=no==='штанг'&&/гантел/.test(st)?'dumbbell':no==='гантел'&&/штанг/.test(st)?'barbell':null;
   const id=want&&cur.id.replace(/^(?:barbell|dumbbell)/,want);if(id&&id!==cur.id&&lib(ctx,id))named=id;
  }
  // «я ходила час пятнадцать» после скандинавской ходьбы — то же занятие общим словом, подход не переезжает (22.12.2026)
  const wide=named&&cur&&same(named,cur.id)&&!anyStem(tk,['штанг','гантел','гир','тренажер','смит'])&&(named==='walking'||W().exercises.some(x=>x.id===named&&x.general));
  const move=named&&cur&&named!==cur.id&&!wide?named:null;
  // «это не штанга была, гантели, оба подхода» — всё упражнение меняется, подходы остаются (проба 12 бесед, 22.12.2026)
  if(move&&/(?:^| )(?:оба|обоих|обе|все|всех|всё)(?: \S+)? (?:подход\S*|сет\S*)|(?:^| )(?:везде|все подходы|всё упражнение)(?= |$)/.test(st))return {kind:'replaceExercise',fromId:cur.id,toId:move};
  // «не штанги, гантели, 24 каждая» после двух подходов: названо другое упражнение, числа — те же — меняется всё упражнение
  if(move&&Object.keys(changes).length&&(cur.sets||[]).filter(x=>x.done).length>1&&Object.values(changes).every(val=>['weight','reps','seconds','distance'].some(k=>last&&last[k]===val)))return {kind:'replaceExercise',fromId:cur.id,toId:move};
  if(move&&last)for(const k of ['weight','reps','seconds','distance'])if(changes[k]!=null&&['weight','reps','seconds','distance'].some(z=>last[z]===changes[k]))delete changes[k];   // «гантели, 24 каждая» — то же число
  if(Object.keys(changes).length===1&&!explicitUnit&&!wasWeight&&changes.type==null&&!move){
   const val=Object.values(changes)[0];return at({kind:'edit',target:'last',value:val});                     // поле — ближайшее по величине
  }
  if(Object.keys(changes).length||move)return at({kind:'edit',target:'last',changes,...(move?{exerciseId:move}:{})});
  if(!tk.some(t=>t.n!=null)&&!named)return {kind:'ask',question:R.askFix,pending:ctx.pending||null};
 }

 // повтор того же подхода
 if(re('copy').test(str))return {kind:'copy',target:'last',count:Math.max(1,Math.min(10,tokens.find(t=>t.n!=null)?.n||1))};

 // несколько упражнений в одной фразе: «подтянулся 10 раз, отжался 20»
 if(!ctx.chosenId){const list=several(tokens,ctx);if(list)return list;}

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
  exerciseId=preferContext(ctx,rule,readValues(tokens,'load_reps',lr&&lr.weight>0&&lr.reps>0?lr:{weight:1e9,reps:1}),tokens)||rule.id;
 }
 if(!exerciseId){
  const l=findLibrary(tokens,ctx);
  if(l&&l.ids.length===1)exerciseId=l.ids[0];else if(l)libraryAmbiguous=l.ids.slice(0,3);
 }
 const cur=countedExercise(ctx,tokens,currentExercise(ctx,!re('more').test(str)));
 // хват или вид подтягиваний без слова «подтягивания» — к текущему упражнению из семейства
 if(!exerciseId&&cur&&groupOf(cur.id)==='pullup'){
  for(const mod of W().pullUpModifiers){if(anyStem(tokens,mod.stems)&&(!mod.and||anyStem(tokens,mod.and))){exerciseId=mod.id;rule={id:mod.id,score:2,rule:{all:[mod.stems,mod.and||[]]}};break;}}
 }
 const more=re('more').test(str);
 const profileId=exerciseId||cur?.id;
 const swim=/^swimming/.test(profileId||''),profile=(lib(ctx,profileId)?.profile||'')+(swim?' swim'+(ctx.metres||hasMetres(tokens)?' metres':''):''),ref=refSet(ctx,profileId);
 const v=readValues(tokens,profile,ref),series=[v];
 // перечисление: «10, 8, 6», «80 на 8, 85 на 6» — каждый кусок свой подход
 for(let from=v.cut;from>0&&series.length<20;){
  const p=series.at(-1),x=readValues(tokens.slice(from),profile,{weight:p.weight??ref?.weight,reps:p.reps??ref?.reps},true);
  if(!hasAny(x)||x.cut===0)break;
  if(x.warmup==null)x.warmup=p.warmup;
  series.push(x);from=x.stop<0?-1:from+x.cut;
 }
 // «3 подхода: 10, 8, 6» — подходов столько, сколько чисел названо следом: у каждого своё; «3 подхода по 10, потом 8» — три по 10 и ещё один (23.12.2026)
 if(series.length>1&&v.sets===series.length&&series.slice(1).every(x=>x.sets==null)){
  const i=tokens.findIndex((t,k)=>t.n===v.sets&&unitOf(tokens[k+1])==='sets'),x=tokens[i+2],ahead=tokens.slice(0,Math.max(i,0)).filter(t=>t.n!=null).length;
  if(i>=0&&x&&(x.n!=null||W().unitAlone[x.t]!=null)&&ahead<=(metricsOf(profile).includes('weight')?1:0))v.sets=1;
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
 if(!exerciseId&&cur&&/(?:^| )(?:еще|следующий|второй|третий|потом|ещ) подход/.test(str))exerciseId=cur.id;   // «потом ещё подход был, 45 на 6» — то же упражнение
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
 if(more&&!exerciseId&&!/distance_time/.test(e?.profile||''))out.fromLast=true;                              // «ещё 20 минут» после прогулки 5,4 км — без чужих километров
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

/* ---------- Несколько упражнений в одной фразе (длинная диктовка, 22.12.2026) ----------
   Фраза режется там, где начинается следующее упражнение, и каждый кусок разбирается отдельно: числа одного упражнения не попадают
   в другое. Новое начинается после запятой или «потом», а без них — со слова-названия после чисел прошлого. Кусок с названием,
   которого бот не знает («шраги 30 на 15»), к соседу не приписывается: action.later — о нём бот скажет или спросит после записи. */
const hasMetres=tokens=>tokens.some((t,i)=>i&&tokens[i-1].n!=null&&['m','km'].includes(unitOf(t)));
const valued=t=>t.n!=null||W().unitAlone[t.t]!=null;
const BEFORE=/^(?:на|в|во|с|со|под|из|к|у|между|вместо|для|от|до|после|без|перед|при|не|для)$/;
const NOT_NOUN=/(?:о|л|ла|ли|лся|лась|лись|ть|ться|ю|юсь|ый|ий|ой|ая|яя|ое|ее|ые|[^нт]ие|ого|ому|ом|ем|ым|им|ами|ями|ах|ях|ей|же|шь|ет|ит|ут|ют|ят|ат)$/;
/* что названо в куске: 'known' — упражнение, 'odd' — похоже на упражнение, но бот его не знает */
function nameIn(part,ctx){
 if(findOwn(part,ctx)||findRule(part))return 'known';
 const l=findLibrary(part,ctx);if(l&&!l.ids.includes('rest'))return 'known';
 const words=[];
 for(const t of part){
  if(valued(t))break;
  if(!words.length&&BEFORE.test(t.t))return null;                                                               // «на максимум 90», «до отказа 12»
  if(!idleWords().has(t.t)&&!W().then.includes(t.t)&&!unitOf(t))words.push(t.t);
 }
 const w=words[0];if(!w||words.length>4||w.length<4||(NOT_NOUN.test(w)&&w!=='кардио')||(W().notExercise||[]).some(x=>w.startsWith(x)))return null;
 return 'odd';
}
function pieces(tokens,ctx){
 const D=W(),first=D.exercises.flatMap(r=>r.all[0]),has=(a,b)=>tokens.slice(a,b).some(valued);
 const edge=j=>j>0&&(!!tokens[j].brk||(tokens[j-1].n==null&&D.then.includes(tokens[j-1].t)));
 const nextEdge=j=>{let e=j+1;while(e<tokens.length&&!edge(e))e++;return e;};
 const idle=idleWords(),plain=part=>part.every(t=>t.n!=null||unitOf(t)||idle.has(t.t)||valued(t)||D.then.includes(t.t)||D.warmup.concat(D.work).some(st=>t.t.startsWith(st)));
 const list=[{at:0}];
 // «жим 60 на 10, 20 минут на дорожке»: два разных упражнения, хотя у дорожки своей группы нет
 const who=x=>{const r=findRule(x);if(r)return r.rule.group||r.id||'';const l=findLibrary(x,ctx),id=l?.ids.length===1?l.ids[0]:null;return id&&/distance_time/.test(lib(ctx,id)?.profile||'')?id:'';};
 const other=(a,b)=>{const x=who(a),y=who(b);return !!x&&!!y&&x!==y;};
 for(let j=1;j<tokens.length;j++){
  const from=list.at(-1).at,left=tokens.slice(from,j),t=tokens[j],pr=tokens[j-1];
  if(!left.some(valued))continue;
  // слева должно быть упражнение; числа без названия в начале фразы — к тому, которое делают сейчас
  if(!nameIn(left,ctx)&&!(from===0&&plain(left)&&currentExercise(ctx)))continue;
  // «три подхода приседаний по 12» посреди жима: подходы — у приседаний, а не три пустых подхода жима
  if(from===0&&left.filter(valued).length===1&&left.some((x,i)=>x.n!=null&&unitOf(left[i+1])==='sets')&&!nameIn(left,ctx))continue;
  // «три подхода по 12 присед 60», «12 раз присед 60» одной фразой: вес сказан после названия, всё о приседе
  if(from===0&&!edge(j)&&t.n==null&&!nameIn(left,ctx)&&nameIn(tokens.slice(j),ctx)==='known'&&tokens.slice(j).filter(valued).length===1&&left.some((x,i)=>x.n!=null&&(['sets','reps'].includes(unitOf(left[i+1]))||left[i-1]?.t==='по')))continue;
  const e=nextEdge(j),chunk=tokens.slice(j,e);
  if(edge(j)){
   const name=nameIn(chunk,ctx);
   if(name&&t.n==null&&has(j,e)){list.push({at:j,name});continue;}
   if(name==='known'&&t.n!=null&&!has(chunk.findIndex(x=>x.n==null&&!unitOf(x)&&!idle.has(x.t))+j,e)&&(tokens[from].n!=null||other(left,chunk))){list.push({at:j,name});continue;}   // «80 на 8 жим, 100 на 5 присед», «жим 80 на 8 и 20 минут на велике»
   if(name==='known'&&t.n!=null&&unitOf(tokens[j+1])==='sets'&&(other(left,chunk)||((a,b)=>a&&b&&a!==b)(findRule(left)?.id,findRule(chunk)?.id))){list.push({at:j,name});continue;}   // «жим 60 на 10, 3 подхода приседаний по 12»: подходы — у приседаний
   // «присед, 100 на 5»: название отдельно, числа следом
   if(name==='known'&&!has(j,e)&&e<tokens.length&&plain(chunk.filter(x=>!first.some(s=>starts(x.t||'',s))))&&has(e,nextEdge(e))&&!nameIn(tokens.slice(e,nextEdge(e)),ctx)){list.push({at:j,name});continue;}
  }
  if(t.n!=null||BEFORE.test(pr.t||'')||!has(j,e))continue;
  const named=stemAt(t,first)||findOwn([t],ctx);
  if(named?(findOwn(chunk,ctx)||findRule(chunk)):(pr.n!=null||unitOf(pr))&&!idle.has(t.t)&&(l=>l&&!l.ids.includes('rest'))(findLibrary(tokens.slice(j,j+chunk.findIndex(valued)),ctx)))list.push({at:j,name:'known'});
 }
 return list.map((x,i)=>({name:x.name||null,tokens:tokens.slice(x.at,list[i+1]?.at??tokens.length)}));
}
function several(tokens,ctx){
 const list=pieces(tokens,ctx);if(list.length<2)return null;
 const done=[],later=[],metres=ctx.metres||hasMetres(tokens),base={...ctx,pending:null,metres};
 const lead=t=>{let i=0;while(i<t.length-1&&t[i].n==null&&(W().then.includes(t[i].t)||/^(?:в|на|конце|сначала|еще|суперсет\S*|сделал\S*|был[аои]?)$/.test(t[i].t)))i++;return spelled(t.slice(i)).replace(/(?:[\s,]+(?:и|а|потом|затем|плюс))+$/,'');};
 for(const part of list){
  const said=spelled(part.tokens),rule=findOwn(part.tokens,ctx)?null:findRule(part.tokens);
  // «жим гантелей 24 на 10, потом жим 26 на 8», «бицепс со штангой…, бицепс…» — общее слово о том же упражнении этой фразы
  const twin=rule&&(rule.rule.general||rule.rule.ask)&&!anyStem(part.tokens,Object.values(W().equipment||{}).flat())?done.findLast(x=>groupOf(x.exerciseId)===rule.rule.group):null;
  const r=parse(said,twin?{...base,chosenId:twin.exerciseId}:base);
  if(r.kind==='ask'&&r.pending?.field==='exercise'&&r.buttons){later.push({...r,said:lead(part.tokens)});continue;}
  if(r.kind==='notFound'||part.name==='odd'&&r.kind!=='record'){later.push({kind:'notFound',reply:W().replies.notFound,action:W().replies.createOwn,name:r.name||said,said:lead(part.tokens)});continue;}
  for(let x=r;x;x=x.next)if(x.kind!=='record'||!x.exerciseId)return null;
  for(let x=r,n;x;x=n){n=x.next;delete x.next;
   const last=done.at(-1);
   if(last&&last.exerciseId===x.exerciseId&&!last.ask&&!x.dropLast&&!x.fromLast&&x.weightDelta==null){
    const w=last.sets.at(-1).weight;if(x.weightFromPast&&w!=null)for(const s of x.sets)s.weight=w;
    last.sets.push(...x.sets);if(x.ask)last.ask=x.ask;
   }else done.push(x);
  }
 }
 if(!done.length){                                          // «бицепс 30 на 10 и трицепс 25 на 12» — спросить о каждом по очереди
  const i=later.findIndex(x=>x.kind==='ask');if(i<0||later.length<2)return null;
  const [head]=later.splice(i,1);return {...head,later};
 }
 return done.reduce((a,b)=>chained(a,b,ctx),null)&&Object.assign(done[0],later.length?{later}:{});
}
/* b — продолжение той же фразы: записи идут следом, вопросы обеих частей собираются в очередь.
   «Жим 80, потом присед 100 на 5»: «Сколько раз?» — о жиме (on), хотя последним записан присед */
function chained(a,b,ctx){
 if(!a)return b;
 const nodes=x=>{const l=[];for(;x;x=x.next)l.push(x);return l;},last=x=>nodes(x).filter(y=>y.kind==='record').at(-1),end=last(b).exerciseId;
 const asks=x=>{if(!x.ask)return [];const {pending,...q}=x.ask,id=last(x).exerciseId;delete x.ask;return [q,...(pending?.queue||[])].map(y=>({...y,on:y.on||id}));};
 const list=[...asks(a),...asks(b)].map(({on,...q})=>{
  const e=lib(ctx,on),name=e&&!q.question.startsWith(e.name)?e.name+': '+q.question.slice(0,1).toLowerCase()+q.question.slice(1):q.question;
  return {...q,question:name,...(on===end?{}:{on})};});
 nodes(a).at(-1).next=b;
 if(b.later){a.later=[...(a.later||[]),...b.later];delete b.later;}
 if(list.length){const [q,...queue]=list;a.ask={...q,pending:{field:q.field,target:'last',...(q.backs?{backs:q.backs}:{}),...(q.values?{values:q.values}:{}),...(q.on?{on:q.on}:{}),queue}};}
 return a;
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
   const e=state.active.exercises[ei];
   if(action.dropLast){const d=e.sets.filter(x=>x.done).slice(-action.dropLast);for(const g of d)e.sets.splice(e.sets.indexOf(g),1);}
   const prev=[...e.sets].reverse().find(s=>s.done);
   for(const x of action.sets){
    const set={...x};
    const slot=e.sets.find(s=>!s.done),src=slot&&slot.weight!=null?{...prev,weight:slot.weight}:prev;
    if(action.fromLast&&src)for(const k of ['weight','reps','seconds','distance'])if(set[k]==null&&src[k]!=null)set[k]=src[k];
    if(action.weightDelta!=null){const base=prev?.weight??0;set.weight=base+action.weightDelta;}
    if(slot){for(const k of ['weight','reps','seconds','distance'])if(set[k]===undefined&&slot[k]!=null)set[k]=slot[k];Object.assign(slot,set,{done:true});}
    else e.sets.push({...set,done:true});
   }
   state.lastExerciseIndex=ei;
   if(action.ask){state.pending=action.ask.pending||{field:action.ask.field,target:'last'};state.reply=action.ask.question;}
   if(action.next){const u=state.undo.length,p=state.pending,q=state.reply;apply(state,action.next,ctx);state.undo.length=u;if(action.ask){state.pending=p;state.reply=q;}}          // одна фраза — одна отмена
   const ask=!action.ask&&action.later?.find(x=>x.kind==='ask');if(ask){state.pending=ask.pending;state.reply=ask.question;}
   return state;
  }
  case 'copy':{const s=lastSet();if(!s){state.reply='Нечего повторить';return state;}log();for(let k=action.count||1;k>0;k--)lastEx().sets.push({...clone(s)});return state;}
  case 'edit':{
   const doneSets=(action.on?state.active?.exercises.findLast(x=>x.id===action.on):lastEx())?.sets.filter(x=>x.done)||[];
   if(action.backs&&action.changes){                       // ответ на «10 или 8?» — в те подходы, о которых спрашивали
    const list=action.backs.map(b=>doneSets[doneSets.length-1-b]).filter(Boolean);
    if(!list.length){state.reply='Нечего исправить';return state;}log();
    for(const x of list)Object.assign(x,action.changes);
    state.edited=doneSets.indexOf(list.at(-1));state.editedCount=list.length;state.editedAll=list.map(x=>doneSets.indexOf(x)).sort((a,b)=>a-b);state.pending=null;
    if(action.ask)state.pending=action.ask.pending;            // вопрос задаёт чат сам, reply здесь — ошибка
    return state;
   }
   const s=action.index!=null?(doneSets[action.index]||null):action.on?doneSets.at(-1):lastSet();
   if(!s){state.reply=action.index!=null?'Подхода '+(action.index+1)+' нет':'Нечего исправить';return state;}log();
   if(action.changes&&(Object.keys(action.changes).length||action.exerciseId))Object.assign(s,action.changes);
   else if(action.from!=null){
    // «не 7, а 6 км» — поле по единице, в его мерах (км → метры, минуты → секунды) (22.12.2026)
    const U={weight:['weight',1],reps:['reps',1],km:['distance',1000],m:['distance',1],min:['seconds',60],sec:['seconds',1],hour:['seconds',3600]}[action.unit];
    if(U){s[U[0]]=Math.round(action.to*U[1]*1000)/1000;}
    else{                                                  // число без меры ищется и в минутах, часах, километрах: «велосипед 40 минут», «не 40, а 50» (02.01.2027)
     const [k,m]=[['weight',1],['reps',1],['seconds',1],['distance',1],['seconds',60],['distance',1000],['seconds',3600]].find(([k,m])=>s[k]!=null&&s[k]===action.from*m)||[nearestField(s,action.to),1];
     s[k]=Math.round(action.to*m*1000)/1000;
    }
   }
   else if(action.value!=null)s[nearestField(s,action.value)]=action.value;
   if(action.answer||action.replaced)state.pending=null;
   if(action.answer&&action.ask)state.pending=action.ask.pending;
   if(action.exerciseId){                                  // подход переезжает в другое упражнение; пустое упражнение убирается
    const from=lastEx(),list=state.active.exercises;from.sets.splice(from.sets.lastIndexOf(s),1);if(!from.sets.length)list.splice(list.indexOf(from),1);
    let to=list.findLast(x=>x.id===action.exerciseId);if(!to){to={id:action.exerciseId,sets:[]};list.push(to);}
    if(!metricsOf(lib(ctx,action.exerciseId)?.profile).includes('weight'))delete s.weight;
    to.sets.push(s);state.lastExerciseIndex=list.indexOf(to);
   }
   return state;
  }
  case 'remove':{
   // «удали в планке подход 2:00» — подход с этим значением; «удали 4 последних» — столько последних (22.12.2026)
   const list=state.active?.exercises||[];
   const e=action.exerciseId?list.findLast(x=>x.id===action.exerciseId):lastEx();
   const done=e?e.sets.filter(x=>x.done):[];
   let gone=[];
   if(action.index!=null)gone=done[action.index]?[done[action.index]]:[];
   else if(action.match){const keys=Object.keys(action.match);const f=[...done].reverse().find(x=>keys.every(k=>x[k]===action.match[k]));if(f)gone=[f];}
   else gone=done.slice(-(action.count||1));
   if(!gone.length){state.reply=action.match||action.index!=null?'Такого подхода нет':'Нечего убрать';return state;}
   log();for(const g of gone)e.sets.splice(e.sets.indexOf(g),1);state.lastExerciseIndex=list.indexOf(e);state.removed=gone;state.reply='Вернуть';return state;}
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
   log();const n=Math.max(1,Math.min(3600,Math.round(action.seconds)));
    if(action.between>1)for(const x of e.sets.filter(x=>x.done).slice(-action.between,-1)){x.restSeconds=n;x.restDone=false;}   // «отдых между ними»: после последнего подхода перерыва не было (23.12.2026)
    else{s.restSeconds=n;s.restDone=false;}
   if(action.next)apply(state,action.next,ctx);return state;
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
 const w=s.weight!=null&&s.weight>0?(s.added?'+':'')+num(s.weight)+U:action.ask?.field==='weight'?'?'+U:'',r=s.reps!=null?String(s.reps):'',t=s.seconds!=null?Math.floor(s.seconds/60)+':'+String(s.seconds%60).padStart(2,'0'):'',d=s.distance!=null?(s.distance>=1000?num(s.distance/1000)+' км':num(s.distance)+' м'):'';
 const core=[w,r].filter(Boolean).join(' × ');
 const far=x=>x.distance>0?(x.distance>=1000?num(x.distance/1000)+' км':num(x.distance)+' м'):'';
 const one=x=>[[x.weight>0?(x.added?'+':'')+num(x.weight)+U:'',x.reps!=null?String(x.reps):'',!far(x)&&x.seconds!=null&&x.reps==null?Math.floor(x.seconds/60)+':'+String(x.seconds%60).padStart(2,'0'):''].filter(Boolean).join(' × '),far(x),far(x)&&x.seconds>0?Math.floor(x.seconds/60)+':'+String(x.seconds%60).padStart(2,'0'):''].filter(Boolean).join(' · ')+(x.type==='warmup'?' разминка':'');
 if(n>1&&sets.some(x=>one(x)!==one(s)))return (e?.name||action.exerciseId)+' · '+sets.map(one).join(', ');
 if(n>1&&!r&&!w&&(t||far(s)))return (e?.name||action.exerciseId)+' · '+n+' × '+[far(s),t].filter(Boolean).join(' · ');      // «планка 2 × 1:00», «плавание 10 × 50 м»
 if(n>1)parts.push(n+' × '+(r||'?')+(w?' · '+w:''));else if(core)parts.push(core);
 if(d)parts.push(d);if(t)parts.push(t);if(s.perSide)parts.push('на сторону');if(s.type==='warmup')parts.push('разминка');
 return (e?.name||action.exerciseId)+(parts.length?' · '+parts.join(' · '):'');
}

const api={clean,tokenize,parse,apply,contextOf,confirmLine,metricsOf,addOnly,exerciseOf,loadedHere};
root.HappySportBot=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
