/* Amurio Sport · бот, пачка S15: явные ошибки живой речи (карта ситуаций; Астамур, 23.12.2026: «исправляй, и ты можешь это без меня делать»).
   Самая внешняя обёртка над HappySportBot.parse. Чего она не узнала, разбирают прежние пачки. По порядку:
   1. не запись: «подожди, ещё не всё», «ещё не закончил», «последний был до отказа», «болит плечо после жима»;
   2. числа: «километров пять», «60 70 на 8» (вопрос «60 или 70?»), «сколько-то раз» (вопрос, а не числа прошлого раза),
      «на четвёртом делении» и «уровень 6» у силовых — в заметку, килограммы не придумываются;
   3. план, а не сделанное: «хочу сделать жим лёжа 80 на 5»; «80 не потянул, сделал 75» — записано только сделанное;
   4. поправка названного упражнения («в жиме было не 10, а 8» после приседа) и новый подход в той же фразе;
   5. прошлые тренировки: «запиши за субботу час велосипеда», «к вчерашней тренировке добавь отжимания 20»,
      «в последнем жиме было 82,5, а не 80»;
   6. вопросы о записях, расписании, мышцах, замене упражнения; «это рекорд?» вместе с подходом;
   7. еда и сон в одной фразе с подходом: подход записан, остальное названо, а не потеряно молча.
   Выполнение — src/bot-extra-s15.js, фразы для проверки — bot/phrases-commands-s15.json. Claude · 23.12.2026 */
(function(root){
'use strict';
const bot=root.HappySportBot,inner=bot.parse,W=()=>root.HappySportSpeechData;
const low=t=>String(t||'').toLowerCase().replaceAll('ё','е').replace(/\s+/g,' ').trim();
const B='(?<![а-яa-z0-9])',E='(?![а-яa-z0-9])',re=(x,f)=>new RegExp(B+'(?:'+x+')'+E,f);
const say=(reply,what)=>({kind:'s11_say',reply,what});
const lib=(ctx,id)=>[...(ctx.own||[]),...(ctx.library||[])].find(e=>e.id===id)||null;
const nameOf=(ctx,id)=>lib(ctx,id)?.name||id;
const metrics=(ctx,id)=>bot.metricsOf(lib(ctx,id)?.profile);
const cardio=(ctx,id)=>/^(?:distance_time|duration)$/.test(lib(ctx,id)?.profile||'');
const current=ctx=>ctx.active?.exercises?.[ctx.lastExerciseIndex]||ctx.active?.exercises?.at(-1)||null;
const last=e=>[...(e?.sets||[])].reverse().find(s=>s.done)||null;
const named=(t,ctx)=>bot.exerciseOf(t,{...ctx,pending:null})||null;
const chain=r=>{const l=[];for(let x=r;x;x=x.next)if(x.kind==='record'&&x.exerciseId)l.push(x);return l;};
const TIDY=t=>t.replace(/\s+/g,' ').replace(/(?:\s*[,;]\s*)+(?=[,;.]|$)/g,'').replace(/^[\s,;.:—–-]+|[\s,;:—–-]+$/g,'').trim();
const ASKS=re('что|как|какой|какая|какое|какую|какие|каким|каких|сколько|зачем|почему|отчего|от чего|из-за чего|можно(?: ли)?|нужно ли|стоит ли|надо ли|когда|куда|где|чем|ли');
const asks=t=>/\?/.test(t)||ASKS.test(t);
/* вопрос уходит в общую базу знаний (shared/happy-know.js); query — тот же вопрос словами, которые база понимает */
const question=query=>({kind:'refuse',reply:W().replies.refuse,question:true,...(query?{query}:{})});

/* ---------- числа ---------- */
const NTH=['перв','втор','трет','четверт','пят','шест','седьм','восьм','девят','десят'],nth='(?:'+NTH.join('|')+')(?:ой|ом|ий|ый|ьем|ью|ьей|ая|ую)';
let numberWords='';
const N=()=>numberWords||(numberWords='(?:\\d+(?:[.,]\\d+)?|(?:'+Object.values(W().numbers).flat().sort((a,b)=>b.length-a.length).join('|')+')(?:\\s+(?:'+Object.values(W().numbers).flat().sort((a,b)=>b.length-a.length).join('|')+')){0,2}(?:\\s+с половиной)?)');
function num(x){
 const s=String(x||'').trim(),i=NTH.findIndex(o=>s.startsWith(o));
 if(i>=0&&new RegExp('^'+nth+'$').test(s))return i+1;
 if(/^(?:один|одн[ауо])$/.test(s))return 1;
 const t=bot.tokenize(bot.clean(s));return t.length===1&&t[0].n!=null?t[0].n:null;
}
const show=n=>String(n).replace('.',',');

/* ---------- 1. не запись ---------- */
const LEAD='(?:ой|а|ну|так|блин|э+|не|нет|стоп|погоди(?:те)?|подожди(?:те)?|постой(?:те)?|стой(?:те)?|секунд(?:очк)?у|минут(?:очк)?у|момент|пока|но|да|слушай)(?:-ка)?';
const STRIP=new RegExp('^(?:'+LEAD+'[\\s,.!…—–-]+)+');
const HOLD=/^(?:я |это |я это )?(?:(?:еще|пока) (?:это )?не (?:все|договорил[аи]?|сказал[аи]?|назвал[аи]?|все (?:сказал|назвал)[аи]?)|не все(?: еще| пока)?|не договорил[аи]?|(?:сейчас|щас|ща) (?:все )?(?:скажу|назову|посмотрю|вспомню|гляну|проверю|договорю|подумаю|досчитаю)|дай(?:те)? (?:мне )?(?:подумать|вспомнить|договорить|сказать|посмотреть|глянуть|проверить|сообразить)|(?:еще )?(?:думаю|вспоминаю|считаю)|(?:потом|позже|попозже) (?:скажу|назову|доскажу)|скажу (?:чуть )?(?:позже|попозже|потом))[\s,.!…]*$/;
const GOING=/^(?:я )?(?:(?:еще|пока) не (?:закончил[аи]?|все сделал[аи]?|доделал[аи]?|завершил[аи]?)|не (?:закончил[аи]?|завершил[аи]?)(?: еще| пока)?)(?: (?:тренировку|тренироваться|заниматься|занятие|упражнение))?[\s,.!…]*$/;
function waiting(t,ctx){
 if(/[\d?]/.test(t)||ctx.pending?.record)return null;
 if(!ctx.pending&&/^(?:(?:нет|да|ничего|уже|пока)[\s,]+)*не (?:надо|нужно)(?: ничего| уже| пока)?[\s.!]*$/.test(t))return say('Хорошо, ничего не меняю.','no');
 for(const x of [t,t.replace(STRIP,'')]){
  if(HOLD.test(x))return say('Жду. Ничего не записываю, пока не скажешь.','wait');
  if(GOING.test(x))return say(ctx.active?'Хорошо, тренировка идёт.':'Сейчас тренировка не идёт. Она начнётся с первого подхода, например «присед 60 на 10».','going');
 }
 return null;
}
/* «ещё много сил», «последний был до отказа» — в заметку к последнему подходу, как запас и RPE (бот раньше дописывал лишний подход) */
const FEEL=/^(?:(?:и|а|ну|но|в конце|под конец|последн[а-я]+|этот|подход|он|она|они|все|это|шел|шла|шло|шли|пошел|пошло|пошли|прошел|прошло|был[аои]?|дал[а-я]+|сделал[аи]?|сделан[аоы]?|довольно|очень|совсем|прям[а-я]*|как-то|что-то|чуть|немного|слишком)[\s,]+)*(?:(?:еще )?(?:много |полно |есть )?(?:сил|силы)(?: еще| у меня)?(?: много| полно| есть| остал[а-я]+| хват[а-я]+| мало| больше нет| почти нет| нет| не осталось)*|(?:почти )?до отказа|в отказ|на пределе|через силу|тяжело|тяжеловато|легко|легковато|с трудом|еле-еле|еле|тяжелый|легкий)(?: (?:пош[а-я]+|дал[а-я]+|был[аои]?|сделал[аи]?|подход))*[\s,.!]*$/;
function feeling(t,ctx,text){
 if(/[\d?]/.test(t)||ctx.pending||!last(current(ctx))||!FEEL.test(t)||/^(?:все|был[аои]?|сделал[аи]?|(?:и|а|ну)\s)*$/.test(t))return null;
 const own=/до отказа|в отказ/.exec(t);
 return {kind:'s12_effort',text:own?(/почти/.test(t)?'почти ':'')+'до отказа':String(text).trim().replace(/^(?:и|а|ну|но)\s+/i,'').replace(/[\s.!,]+$/,'').toLowerCase()};
}
/* Боль и травма. Подход не пишется и причины не называются (rules/sport.md); острое бот ловит раньше всего (words-ru.js, health).
   Вопрос — в общую базу знаний; без вопроса, пока тренировка идёт, — строка в её заметку. */
const PART='голов[а-я]*|живот[а-я]*|спин[аыуе]|спиной|поясниц[а-я]*|плеч[а-я]*|колен[а-я]*|локт[а-я]*|локоть|запяст[а-я]*|кист[ьия]|шея|шею|шеи|шее|ног[аиу]|рук[аиу]|стоп[аыу]|лодыжк[а-я]*|голеностоп[а-я]*|бедр[а-я]*|икр[аыу]|сустав[а-я]*|связк[а-я]*|мышц[а-я]*|бицепс|трицепс|пятк[а-я]*|палец|пальц[а-я]*|желуд[а-я]*|горло|бок|ребр[а-я]*|лопатк[а-я]*|ключиц[а-я]*';
const ACHE='отнял(?:ся|ась|ось|ись)|отнима[а-я]*|отвалива[а-я]*|забил(?:ся|ась|ось|ись)|забит[аоы]?|дрожат|дрожали|тряс[а-я]*|бол(?:ит|ят|ел[аои]?|еть)|заболел[аои]?|разболел[а-я]*|побалива[а-я]*|ноет|ноют|ныл[аои]?|ломит|щелка[а-я]*|щелкн[а-я]*|хруст[а-я]*|стреля(?:ет|ют|ло)|прострели[а-я]*|опух[а-я]*|отек[а-я]*|онемел[а-я]*|немеет|немеют|свело|сводит|потянул[аи]?|подвернул[аи]?|ушиб[а-я]*|вывихнул[аи]?|надорвал[аи]?|защемил[а-я]*|повредил[аи]?|травмировал[аи]?';
const HURT=new RegExp(B+'(?:(?:'+ACHE+')'+E+'[^,.;?!]*'+B+'(?:'+PART+')|(?:'+PART+')'+E+'[^,.;?!]*'+B+'(?:'+ACHE+'))'+E),DO=/что (?:мне |теперь |с этим )?делать|как быть|к какому врачу/;
const counted=x=>bot.tokenize(bot.clean(x)).some(k=>k.n!=null)||/(?<![а-я])(?:полчаса|час|минуту)(?![а-я])/.test(x);
function pain(t,ctx,text){
 if(!HURT.test(t))return null;
 if(asks(t)||DO.test(t))return /\d+\s*(?:на|по|x|х|×)\s*\d/.test(t)?null:question();
 if(counted(t)){   // «жим 80 на 8, болит плечо»: подход записан, слова о боли не теряются
  const list=t.split(/\s*[,;.](?!\d)\s*/).filter(Boolean),bad=list.filter(x=>HURT.test(x)&&!counted(x)),rest=list.filter(x=>!bad.includes(x)).join(', ');
  if(!bad.length||!rest)return null;
  const r=bot.parse(rest,ctx);if(!chain(r).length)return null;
  const x=chain(r).at(-1);x.effort=[x.effort,...bad.map(y=>y.replace(/^(?:и|а|но)\s+/,''))].filter(Boolean).join(', ');if(x!==r&&!r.effort){r.effort=x.effort;delete x.effort;}
  return r;
 }
 if(last(current(ctx)))return {kind:'s12_effort',text:String(text).trim().replace(/[\s.!,]+$/,'').toLowerCase()};
 return say('Ничего не записал: это не подход. Самочувствие отмечает Amurio Day.','pain');
}

/* ---------- 2. числа ---------- */
const UNITS='километр(?:ов|а)?|км|метров|метра|минут(?:ы|у)?|мин|час(?:ов|а)|секунд(?:ы|у)?|сек|раз[а]?|повтор(?:ов|а|ения|ений)|кг|кило[а-я]*|круг(?:ов|а)?|этаж[а-я]*';
/* «пробежал километров пять минут за тридцать» → «5 километров за 30 минут»: у числа нет своей единицы, перед единицей нет числа */
function order(t){
 let x=t.replace(new RegExp(B+'(минут|часа|часов|секунд)\\s+за\\s+('+N()+')'+E+'(?!\\s*(?:'+UNITS+'))','g'),'за $2 $1');
 x=x.replace(new RegExp('(?<!(?:'+N()+')\\s)'+B+'(километров|километра|метров|кругов)\\s+(?:примерно\\s+|где-то\\s+|около\\s+)?('+N()+')'+E+'(?!\\s*(?:'+UNITS+')'+E+'(?!\\s+за\\s))(?!\\s*(?:на|по)\\s+\\d)','g'),(m,u,n)=>num(n)==null?m:show(num(n))+' '+u);
 return x;
}
const VAGUE=re('(?:я |уже )?(?:сколько-то|сколько то|несколько|какое-то количество|не помню,? сколько|не знаю,? сколько|не считал[аи]?|не посчитал[аи]?|не засек(?:ал[аи]?|ла|ли)?)(?: (?:раз|повторов|повторений))?','g');
/* «отжался сколько-то раз»: число прошлого раза не подставляется, бот спрашивает */
function vague(t,ctx){
 if(/[\d?]/.test(t)||!VAGUE.test(t)){VAGUE.lastIndex=0;return null;}VAGUE.lastIndex=0;
 const x=TIDY(t.replace(VAGUE,' '));if(!x||!named(x,ctx))return null;
 const r=inner(x,{...ctx,history:{},active:ctx.active?{...ctx.active,exercises:ctx.active.exercises.map(e=>({...e,sets:[]}))}:null});
 return r.kind==='record'&&r.ask?r:null;
}
/* «жим лёжа 60 70 на 8» — оговорка или «примерно»: вопрос «60 или 70?», как на «60 или 70» */
/* «спина 60 на 10»: названа часть тела, а не упражнение — вопрос «Какое упражнение?», а не «Создать своё» */
function bodyOnly(t,ctx){
 if(/^(?:(?:я|сегодня|уже|только что|сейчас|ну|а)\s+)*(?:делал|сделал|тренировал|качал|прокачал|проработал|был)[аи]?\s+(?:спин[ау]|грудь|плечи|ноги|руки|живот)[\s.!]*$/.test(t))return say('Какие упражнения? Говори по одному, например «тяга блока 45 на 12».','body');
 const m=/^(?:(?:на|делал[аи]?|сделал[аи]?|тренировал[аи]?|качал[аи]?)\s+)*(?:спин[аыу]|груд[ьи]|плеч[иа]|живот)(?=\s)/.exec(t);if(!m)return null;
 const x=TIDY(t.slice(m[0].length)),r=/\d/.test(bot.clean(x))||bot.tokenize(bot.clean(x)).some(k=>k.n!=null)?inner('упражнение '+x,{...ctx,active:null,recentIds:[],history:{}}):null;
 return r?.kind==='ask'&&r.pending?.field==='exercise'?r:null;
}
/* «прошёл 10000 шагов»: шаги в тренировке не хранятся и минутами не становятся */
function paces(t,ctx){
 const m=new RegExp('(?:[\\s,.]+(?:и|это|примерно|около|где-то)\\s+)?'+B+'('+N()+')\\s*(?:тыс[а-я.]*\\s+)?шаг(?:ов|а|и)?'+E).exec(t);if(!m||asks(t))return null;
 const id=named(t,{...ctx,active:null});if(id&&metrics(ctx,id).includes('reps'))return null;   // «выпады 20 шагов»: шаги и есть повторы
 const x=TIDY(t.slice(0,m.index)+' '+t.slice(m.index+m[0].length)),r=x&&inner(x,ctx),also='Шаги в тренировке не хранятся, их не записал.';
 if(r&&r.kind==='record'&&r.sets.some(s=>s.distance>0||s.seconds>0||s.weight>0&&!r.weightFromPast)){r.also=r.also?r.also+' '+also:also;return r;}
 return say('Не записал: шаги в тренировке не хранятся. Скажи километры или время, например «прогулка 5 км за час».','steps');
}
function twice(t,ctx){
 const tk=bot.tokenize(bot.clean(t));let at=-1;
 for(let i=0;i<tk.length-3;i++){const [a,b,c,d]=tk.slice(i,i+4);if(a.n!=null&&b.n!=null&&c.n==null&&/^(?:на|по|x|х)$/.test(c.t)&&d.n!=null&&a.n!==b.n&&a.n>=5&&Math.max(a.n,b.n)/Math.min(a.n,b.n)<=1.6){at=i;break;}}
 if(at<0||tk.slice(0,at).some(x=>x.n!=null))return null;
 const x=tk.map((k,i)=>(k.n!=null?show(k.n):k.t)+(i===at?' или':'')).join(' '),r=inner(x,ctx);
 return r.kind==='record'&&r.ask?r:null;
}
/* «жим в тренажёре на четвёртом делении 8 раз», «жим ногами, уровень 6, 10 раз»: деление не килограммы */
const SCALE='(?:делени[а-я]+|плитк[а-я]+|плиток|уров(?:ень|не|ня|нем)|позици[а-я]+)';
const label=w=>/^дел/.test(w)?'деление':/^плит/.test(w)?'плитка':/^ур/.test(w)?'уровень':'позиция';
function division(t,ctx){
 if(asks(t)||!new RegExp(SCALE).test(t))return null;
 const more=new RegExp(B+'(поднял|прибавил|накинул|добавил|поставил|скинул|снизил|убавил|опустил|убрал)[аи]?\\s+(?:еще\\s+)?(?:(?:на|больше на|меньше на)\\s+)?(?:('+N()+'|одно|одну|пару)\\s+)?('+SCALE+')(?:\\s+(больше|меньше|выше|ниже))?'+E).exec(t);
 let note='',rest='';
 if(more&&(more[2]||more[4]||!/^постав/.test(more[1]))&&!new RegExp('^\\s*'+N()).test(t.slice(more.index+more[0].length))){
  const n=more[2]==='пару'?2:num(more[2])||1,less=/^(?:скин|сниз|убав|опуст|убра)/.test(more[1])||/меньше|ниже/.test(more[4]||'');
  note='на '+show(n)+' '+(label(more[3])==='деление'?(n===1?'деление':n<5?'деления':'делений'):label(more[3])==='плитка'?(n===1?'плитку':n<5?'плитки':'плиток'):label(more[3]))+(less?' меньше':' больше');
  rest=TIDY(t.slice(0,more.index)+' '+t.slice(more.index+more[0].length));
 }else{
  const m=new RegExp(B+'(?:(?:на|с|в|стоял[аои]?|поставил[аи]?)\\s+)*(?:('+nth+'|'+N()+')(?:-?(?:й|м|ом|ой|е))?\\s+('+SCALE+')|('+SCALE+')\\s+(?:номер\\s+)?('+nth+'|'+N()+'))'+E).exec(t);
  if(!m)return null;const n=num(m[1]||m[4]);if(n==null)return null;
  note=label(m[2]||m[3])+' '+show(n);rest=TIDY(t.slice(0,m.index)+' '+t.slice(m.index+m[0].length));
 }
 const cur=current(ctx);
 if(!rest||!/\d/.test(bot.clean(rest))&&!bot.tokenize(bot.clean(rest)).some(x=>x.n!=null))return last(cur)&&!cardio(ctx,cur.id)?{kind:'s12_effort',text:note,settings:true}:null;
 let r=inner(rest,ctx);const id=r.kind==='record'&&r.exerciseId;
 if(!id||cardio(ctx,id))return null;
 const as=/(?:в|на) тренажере/.test(t)&&!/^machine/.test(id)&&(W().variants||[]).find(v=>Object.values(v).includes(id)&&v.machine)?.machine;
 if(as)r=inner(rest,{...ctx,chosenId:as});
 if(r.kind!=='record'||!r.exerciseId)return null;
 if(!/(?:кг|кило)/.test(rest)&&!/\d+\s*(?:на|x|х|×)\s*\d/.test(bot.clean(rest)))for(const s of r.sets)if('weight' in s||metrics(ctx,r.exerciseId).includes('weight'))s.weight=null;
 r.weightFromPast=false;delete r.fromLast;if(r.ask?.field==='weight')delete r.ask;
 r.settings=r.settings?r.settings+', '+note:note;return r;
}

/* ---------- 3. план, а не сделанное ---------- */
const FORMS=[['пожать|жать|выжать','жим'],['присесть|приседать|поприседать','присед'],['потянуть|тянуть|вытянуть','тяга'],['пробежать|бежать|бегать|побегать','бег'],['подтянуться|подтягиваться','подтягивания'],['отжаться|отжиматься','отжимания'],['проплыть|плавать|поплавать','плавание'],['пройти|ходить|походить','ходьба'],['постоять|стоять|простоять','']];
const WISH=/^(?:(?:а|ну|я|и|теперь|сейчас|дальше|потом|затем|сегодня|еще|следующ[а-я]+(?: подход[а-я]*| раз[а-я]*)?|в)[\s,]+)*(?:хочу|хотел[аи]? бы|хотелось бы|собираюсь|планирую|попробую|попытаюсь|намерен[а]?|думаю|буду|надо|нужно)(?: бы)?\s+/;
const NOTWISH=/^(?:(?:сейчас|еще|теперь|бы)\s+)*(?:запис|внес|добав|исправ|поправ|измен|поменя|замен|убра|удал|стере|отмен|посмотр|увид|узна|понят|понима|спрос|сказа|начат|законч|заверш|поставить (?:таймер|цель)|похуд|набра|сброс|скин|знать|цел)/;
const item=r=>{const s=r.sets[0]||{},n=r.sets.length;return {exerciseId:r.exerciseId,sets:n>1?n:null,reps:s.reps??null,weight:r.weightFromPast?null:s.weight??null,seconds:s.seconds??null,distance:s.distance??null,rest:null};};
const where=r=>({kind:'ask',question:'Тренировка сейчас не идёт. Куда добавить?',picks:[['Начать тренировку','начать тренировку'],['В программу','в программу']],pending:{field:'where',record:r}});
function wish(t,ctx){
 if(asks(t))return null;
 // «завтра собираюсь в зал»: ничего не ставится само
 const go=/^(?:(?:я|а|ну|и)\s+)*(завтра|послезавтра)\s+(?:я\s+)?(?:собираюсь|планирую|хочу|пойду|иду|буду)\s+(?:пойти\s+|идти\s+|сходить\s+)?(?:в (?:зал|спортзал|бассейн|фитнес)|на (?:тренировку|футбол|теннис|плавание|турники)|тренироваться|заниматься)(?:\s+в\s+\S+(?:\s+(?:утра|вечера|дня))?)?[\s.!]*$/.exec(t);
 if(go){const what=/бассейн|плавани/.test(t)?'плавание':/футбол/.test(t)?'футбол':/теннис/.test(t)?'теннис':/турник/.test(t)?'турники':'зал',at=/(?:зал|спортзал|бассейн|фитнес|тренировку|футбол|теннис|плавание|турники|тренироваться|заниматься)\s+(в\s+.+?)[\s.!]*$/.exec(t);
  return {kind:'ask',question:'Поставить в расписание на '+go[1]+'?',picks:[['Поставить','запланируй '+what+' на '+go[1]+(at?' '+at[1]:'')],['Не надо','ничего не надо']],pending:null};}
 const m=WISH.exec(t);if(!m)return null;
 let x=t.slice(m[0].length);if(NOTWISH.test(x))return null;
 x=x.replace(/^(?:(?:сейчас|еще|потом|теперь|сегодня|попробовать|сделать|делать|поделать|выполнить|взять|поставить|поднять|на)\s+)+/,'');
 for(const [f,to] of FORMS)x=x.replace(new RegExp('^(?:'+f+')'+E),to);
 x=TIDY(x);const tk=bot.tokenize(bot.clean(x)),nums=tk.filter(k=>k.n!=null),cur=current(ctx),s=last(cur);
 if(!nums.length)return null;
 // «попробую 85» между подходами — вес следующего подхода
 if(nums.length===1&&s?.weight>0&&tk.every(k=>k.n!=null||/^(?:кг|кило|килограмм|на|раз|подход|следующ)/.test(k.t))&&!/(?:раз|повтор|подход)/.test(x)&&Math.abs(nums[0].n-s.weight)<=Math.max(30,s.weight*.4)&&nums[0].n!==s.weight)return {kind:'nextWeight',delta:Math.round((nums[0].n-s.weight)*100)/100};
 const r=inner(x,{...ctx,pending:null});
 if(r.kind!=='record'||!r.exerciseId||r.next)return null;
 const here=ctx.active?.exercises.find(e=>e.id===r.exerciseId),h=last(here);
 if(here&&h){const w=r.sets[0]?.weight;return w>0&&h.weight>0&&w!==h.weight&&here===cur?{kind:'nextWeight',delta:Math.round((w-h.weight)*100)/100}:say('Не записываю, пока не сделано. После подхода скажи числа, например «'+(w>0?show(w)+' на '+(r.sets[0].reps||8):(r.sets[0].reps||10)+' раз')+'».','wish');}
 delete r.ask;
 return ctx.active?{kind:'plan',items:[item(r)],missing:[],addOnly:true}:where(r);
}
/* «80 не потянул, сделал 75 на 6»: тяжёлый вес был попыткой, в записи только сделанное */
const MISS='не\\s+(?:потянул|смог|смогл|осилил|взял|поднял|вытянул|выжал|пожал|вышл|пош[её]л|пошл|получил)[а-я]*';
function failed(t,ctx){
 if(asks(t))return null;
 const n='('+N()+')(?:\\s*(?:кг|кило[а-я]*))?(?:\\s*(?:на|по|x|х|×)\\s*('+N()+')(?:\\s*раз[а]?)?)?',rest='(?:[\\s,.;—–-]*(?:(?:а|но|и|поэтому|так что|в итоге|тогда|зато|только)\\s+)*(.+?))?[\\s.!]*$';
 const head='^(?:(?:нет|не|ну|ой|блин|а|я|на)[\\s,]+)*',name='(?:([^,.;\\d]{3,40}?)\\s+(?:на\\s+)?)?',who='(?:я\\s+|у меня\\s+|сегодня\\s+)?',lift='(?:сделать|поднять|пожать|выжать|взять|присесть|подтянуть)';
 const m=new RegExp(head+name+n+'\\s+'+who+MISS+'(?:\\s+'+lift+')?'+rest).exec(t)||new RegExp(head+who+MISS+'\\s+(?:'+lift+'\\s+)?'+name+n+rest).exec(t);
 if(m&&num(m[2])!=null&&(!m[1]||named(m[1],ctx))){
  const heavy=num(m[2]),many=m[3]?num(m[3]):null,own=m[1]?named(m[1],ctx):null;
  const x=TIDY(m[4]||'').replace(/^(?:я )?(?:сделал|поднял|пожал|выжал|взял|осилил|вытянул|присел|подтянул)[а-я]*\s+(?:только\s+)?/,'');
  const lastOf=id=>last(ctx.active?.exercises.findLast(y=>y.id===id)),on=id=>id&&id!==current(ctx)?.id?{on:id}:{};
  const id=x&&named(x,{...ctx,active:null})||own||current(ctx)?.id||null,was=lastOf(id),same=was&&was.weight===heavy&&(!many||was.reps===many);
  // «подтягивания 12 не смог, сделал 9»: у упражнения без веса число — повторы
  const free=own&&!many&&heavy<=30?inner(m[1]+' '+show(heavy),{...ctx,pending:null}):null,bare=free?.kind==='record'&&free.sets[0].weight==null&&free.sets[0].reps===heavy?free.exerciseId:id&&!many&&metrics(ctx,id).join()==='reps'?id:null;
  if(bare&&x){
   const k=bot.tokenize(bot.clean(x)).filter(y=>y.n!=null);if(k.length!==1)return null;
   return lastOf(bare)?.reps===heavy?{kind:'edit',target:'last',changes:{reps:k[0].n},...on(bare)}:{kind:'record',exerciseId:bare,sets:[{reps:k[0].n,seconds:null,distance:null,type:'main'}]};
  }
  if(!x)return same?{kind:'remove',exerciseId:id,match:{weight:heavy,reps:was.reps}}:say('Не записываю: подход не сделан. Если получилось меньше, скажи, например «95 на 4».','failed');
  const tk=bot.tokenize(bot.clean(x)).filter(k=>k.n!=null);if(!tk.length||!id)return null;
  const set=(weight,reps)=>({kind:'record',exerciseId:id,sets:[{weight,reps,seconds:null,distance:null,type:'main'}],...(reps==null?{ask:{field:'reps',question:'Сколько раз?',buttons:[]}}:{})});
  if(many&&tk.length===1&&(/раз|повтор/.test(x)||tk[0].n<many))return same?{kind:'edit',target:'last',changes:{reps:tk[0].n},...on(id)}:set(heavy,tk[0].n);   // «90 на 6 не смог, только 4»
  if(same)return {kind:'edit',target:'last',changes:{weight:tk[0].n,...(tk.length>1?{reps:tk[1].n}:{})},...on(id)};
  const r=inner((own&&!named(x,{...ctx,active:null})?m[1]+' ':'')+x,ctx);
  if(tk.length<=2&&(tk.length===1||r.kind!=='record'))return set(tk[0].n,tk[1]?.n??null);
  return r.kind==='record'?r:null;
 }
 // «подхода 80 на 6 не было»
 const no=new RegExp('^(?:(?:нет|ой|а|но)[\\s,]+)*(?:(?:этого|такого)\\s+)?(?:подхода\\s+)?(?:(.+?)\\s+)?('+N()+')(?:\\s*(?:кг|кило[а-я]*))?\\s*(?:на|по|x|х|×)\\s*('+N()+')(?:\\s*раз[а]?)?\\s+(?:я\\s+)?(?:не было|не делал[аи]?|лишний|лишняя|лишнее)[\\s.!]*$').exec(t);
 if(!no||!ctx.active)return null;
 const weight=num(no[2]),reps=num(no[3]),id=no[1]&&named(no[1],ctx),has=e=>e.sets.some(s=>s.done&&s.weight===weight&&s.reps===reps),list=ctx.active.exercises;
 const e=id?list.findLast(x=>x.id===id&&has(x)):has(current(ctx)||{sets:[]})?current(ctx):list.findLast(has);
 return e?{kind:'remove',exerciseId:e.id,match:{weight,reps}}:say('Подхода '+show(weight)+' на '+show(reps)+' в этой тренировке нет.','absent');
}

/* ---------- 4. поправка названного упражнения и новое в той же фразе ---------- */
const U='(?:\\s*(?:кг|кило[а-я]*|раз[а]?|повтор[а-я]*|км|километр[а-я]*|метр[а-я]*|минут[а-я]*|секунд[а-я]*|подход[а-я]*))?';
const notBut=()=>'(?:не\\s+'+N()+U+'[\\s,]+а\\s+'+N()+U+'|'+N()+U+'[\\s,]+а\\s+не\\s+'+N()+U+')'+E;
function aimed(r,clause,ctx){   // «в жиме было не 10, а 8», когда последним был присед: правится жим
 if(r.kind!=='edit'||r.on||r.exerciseId)return r;
 const id=named(clause.replace(new RegExp(notBut()),' '),ctx),cur=current(ctx);
 if(id&&cur&&id!==cur.id&&last(ctx.active.exercises.findLast(e=>e.id===id)))r.on=id;
 return r;
}
function fixes(t,ctx){
 if(!ctx.active||asks(t))return null;
 const m=new RegExp(notBut()).exec(t);if(!m||/подход/.test(m[0]))return null;
 const before=t.slice(0,m.index),cut=Math.max(before.lastIndexOf(','),before.lastIndexOf(';'),before.lastIndexOf('.'))+1;
 const clause=TIDY(before.slice(cut).replace(/^\s*(?:а|и|но|еще|ещё)\s+/,' ')+m[0]),left=TIDY(before.slice(0,cut)),right=TIDY(t.slice(m.index+m[0].length).replace(/^[\s,.;]*(?:(?:и|а|а также|также|плюс|потом|затем|еще|дальше|теперь)\s+)*/,''));
 const fix=aimed(inner(clause,ctx),clause,ctx);
 if(!left&&!right)return fix.kind==='edit'&&fix.on?fix:null;
 if(fix.kind!=='edit')return null;
 const rest=[left.replace(/\s+(?:и|а|но)$/,''),right].filter(x=>x&&!/^(?:и|а|но|нет|ой|так|там|да|в общем|кстати|спасибо|пожалуйста)$/.test(x));if(!rest.length)return fix.on?fix:null;
 if(!rest.every(x=>named(x,ctx)&&/\d/.test(bot.tokenize(bot.clean(x)).map(k=>k.n!=null?String(k.n):k.t).join(' '))))return null;
 const list=rest.map(x=>inner(x,{...ctx,pending:null}));
 return list.every(x=>x.kind==='record'&&x.exerciseId)?{kind:'s15_both',list:[fix,...list]}:null;
}

/* ---------- 5. прошлые тренировки ---------- */
const MONTH='январ[яь]|феврал[яь]|марта?|апрел[яь]|ма[яй]|июн[яь]|июл[яь]|августа?|сентябр[яь]|октябр[яь]|ноябр[яь]|декабр[яь]';
const DAY='(?:прошл[а-я]+\\s+)?(?:понедельник|вторник|сред[ау]|четверг|пятниц[ау]|суббот[ау]|воскресенье)|\\d{1,2}(?:-?(?:е|го|ое))?\\s+(?:'+MONTH+')|вчера|позавчера';
const inDay=d=>/^\d|^(?:поза)?вчера$/.test(d)?d.replace(/^(\d{1,2})-?(?:е|го|ое)\s/,'$1 '):(/вторник/.test(d)?'во ':'в ')+d.replace(/^прошл[а-я]+\s+/,'').replace('среда','среду').replace('пятница','пятницу').replace('суббота','субботу');
const DID=re('(?:про|по|с|от|при|под|вы|до|на|за)?(?:делал|бежал|бегал|жал|тянул|тягивал|тянулся|тягивался|приседал|присел|прыгал|плавал|плыл|ходил|шел|шла|катал|ехал|стоял|поднимал|качал|качался|отжимался|занимался)[а-я]*');
/* день словами → {relative, weekday, day}: разбирает прежняя пачка S12, чтобы дни понимались одинаково */
function dayRef(d,ctx){const r=inner(inDay(d)+' сделал отжимания 10 раз',{...ctx,active:null,pending:null});return r.kind==='s12_past'?{relative:r.relative,weekday:r.weekday,day:r.day}:null;}
function past(t,ctx){
 if(asks(t))return null;
 const m=new RegExp('^(?:(?:и|а|ну|еще|также)\\s+)*(?:запиши|записать|внеси|добавь|отметь|впиши|допиши)\\s+(?:мне\\s+)?(?:тренировку\\s+|в журнал\\s+)?за\\s+('+DAY+')\\s*[,:—–-]?\\s+(.+)$').exec(t);
 if(m){const x=(DID.test(m[2])?'':'делал ')+m[2],r=inner(inDay(m[1])+' '+x,{...ctx,pending:null});return r.kind==='s12_past'?r:null;}
 // «к вчерашней тренировке добавь отжимания 20»
 const V='(?:добавь|добавить|допиши|дописать|запиши|внеси|впиши|припиши|дозапиши)',Q='(вчерашн|позавчерашн|прошл|последн)[а-я]+\\s+тренировк[а-я]+',Q2='тренировк[а-я]+\\s+(?:за|от)\\s+('+DAY+')';
 const a=new RegExp('^(?:(?:и|а|ну|еще|также|пожалуйста)\\s+)*(?:(?:к|ко|в|во)\\s+(?:'+Q+'|'+Q2+')[\\s,:—–-]*'+V+'\\s+(?:еще\\s+)?(.+)|'+V+'\\s+(?:еще\\s+)?(?:к|ко|в|во)\\s+(?:'+Q+'|'+Q2+')[\\s,:—–-]*(.+)|'+V+'\\s+(?:еще\\s+)?(.+?)\\s+(?:к|ко|в|во)\\s+(?:'+Q+'|'+Q2+'))[\\s.!]*$').exec(t);
 if(!a)return null;
 const adj=a[1]||a[4]||a[8],on=a[2]||a[5]||a[9],body=TIDY(a[3]||a[6]||a[7]||'');if(!body)return null;
 const ref=on?dayRef(on,ctx):adj==='вчерашн'?{relative:'yesterday',weekday:null,day:null}:adj==='позавчерашн'?{relative:'beforeyesterday',weekday:null,day:null}:{relative:null,weekday:null,day:null,last:true};
 if(!ref)return null;
 const r=inner(body,{...ctx,active:null,pending:null,history:{}});
 if(r.kind!=='record'||!r.exerciseId)return null;
 if(r.ask&&!r.ask.values)return say(r.ask.question+' Скажи целиком, например «к вчерашней тренировке добавь отжимания 20».','add');
 return {kind:'s15_addPast',...ref,record:r};
}
/* «в последнем жиме было 82,5, а не 80», когда тренировка не идёт: правится запись журнала */
function pastFix(t,ctx){
 if(asks(t))return null;
 const m=new RegExp(notBut()).exec(t);if(!m)return null;
 const day=new RegExp(B+'(?:(?:в|во|за)\\s+)?('+DAY+')'+E).exec(t);
 if(ctx.active&&!day)return null;
 const id=named(t.replace(m[0],' ').replace(day?day[0]:/^$/,' '),{...ctx,active:null});if(!id)return null;
 const ns=[...m[0].matchAll(new RegExp(B+'('+N()+')'+E,'g'))].map(x=>num(x[1])).filter(x=>x!=null);if(ns.length!==2)return null;
 const [from,to]=/^не\s/.test(m[0])?ns:[ns[1],ns[0]],unit=/кг|кило/.test(m[0])?'weight':/раз|повтор/.test(m[0])?'reps':/км|километр/.test(m[0])?'km':/метр/.test(m[0])?'distance':/минут/.test(m[0])?'min':/секунд/.test(m[0])?'seconds':null;
 const ref=day?dayRef(day[1],ctx):null;
 return {kind:'s15_fixPast',exerciseId:id,from,to,unit,...(ref||{})};
}

/* ---------- 6. вопросы ---------- */
const TRAIN='трениров[а-я]*|занят[а-я]*|занима[а-я]*|зал[а-я]*|спорт[а-я]*';
/* «жим лёжа 90 на 8, это рекорд?» — подход записывается и сравнивается с прошлыми */
const RECORD=/[\s,.;—–-]*(?:а )?(?:(?:это|вышел|получился|новый|мой|у меня|уже|случайно|случаем|ведь|ли)\s+)*(?:рекорд|личный рекорд|лучший подход|максимум|мой максимум|личник)(?:\s+(?:или нет|для меня|у меня|ли|это|же|нет|да))*\s*\??[\s.!]*$/;
function recordAsk(t,ctx){
 const m=RECORD.exec(t);if(!m||!m.index||!(/\?/.test(t)||/это|ли|новый/.test(m[0])))return null;
 const x=TIDY(t.slice(0,m.index)),r=x&&!asks(x)&&inner(x,ctx);
 return r&&r.kind==='record'&&r.exerciseId&&!r.ask&&!r.next?{kind:'s15_recordAsk',record:r}:null;
}
/* «это было пять минут назад» — время подхода в заметку; «отмечай время каждого подхода» — честный ответ */
function when(t,ctx){
 if(/(?:отмечай|записывай|пиши|ставь|сохраняй|фиксируй)[а-я]*\s+(?:мне\s+)?(?:точное\s+)?время\s+(?:каждо|у каждо|всех|подход|для каждо|начала каждо)/.test(t))
  return say('Время каждого подхода пока не хранится. В записи есть начало и конец тренировки и отдых между подходами. Время одного подхода можно сказать словами, например «это было пять минут назад», запишу в заметку.','time');
 if(!last(current(ctx))||ctx.pending||asks(t))return null;
 const lead='^(?:(?:а|и|ну|кстати|этот|это|он|подход|я|его|был|было|сделал[аи]?|последний)[\\s,]+)*';
 {  // «присед был десять минут назад»: назван подход, который уже записан
  const own=/^(?:а\s+)?([^,.;\d]{3,40}?)\s+(?:я\s+)?(?:был[аои]?|сделал[аи]?|делал[аи]?|закончил[аи]?)\s+(?=.*(?:назад|\d[:.]\d\d)[\s.!]*$)/.exec(t);
  if(own&&named(own[1],ctx)===current(ctx).id)t=t.slice(own[0].length);
 }
 const m=new RegExp(lead+'(?:примерно\\s+|где-то\\s+)?(?:('+N()+'|пару|полчаса|час)\\s*)?(минут[уы]?|час(?:а|ов)?)?\\s*(?:'+N()+'\\s+минут[а-я]*\\s+)?(?:тому\\s+)?назад[\\s.!]*$').exec(t);
 if(m&&(m[1]||m[2])){
  const n=m[1]==='пару'?2:m[1]==='полчаса'?30:m[1]==='час'?60:m[1]?num(m[1]):1;if(n==null)return null;
  const minutes=m[1]==='полчаса'||m[1]==='час'?n:/^час/.test(m[2]||'')?n*60:n;return minutes>0&&minutes<=720?{kind:'s15_when',minutes}:null;
 }
 const at=new RegExp(lead+'в\\s+(\\d{1,2})[:.](\\d{2})[\\s.!]*$').exec(t);
 return at&&+at[1]<24&&+at[2]<60?{kind:'s15_when',time:at[1].padStart(2,'0')+':'+at[2]}:null;
}
/* мышцы упражнения — из справочника приложения, а не общими словами */
function muscles(t,ctx){
 if(!/мышц|мускул/.test(t)||/бол[ия]т|болел|забит|устал|раст[её]т|вырос/.test(t)||/\d/.test(t))return null;
 const both=/^(.*?)(те же|такие же|одни и те же|одинаков[а-я]+)\s+(?:самые\s+)?мышц[а-я]*\s*,?\s*(.*)$/.exec(t)||/^(.*?)мышц[а-я]*\s*,?\s*(те же|такие же|одинаков[а-я]+)[\s,]*(.*)$/.exec(t);
 if(both){
  const second=both[3].replace(/^(?:что|как)\s+и\s+/,''),pair=both[3]&&/^(?:что|как)\s+и/.test(both[3])?[both[1],second]:both[3].split(/\s+и\s+/).length===2?both[3].split(/\s+и\s+/):[both[1],second];
  const ids=pair.map(x=>named(x,{...ctx,active:null})).filter(Boolean);
  return ids.length===2&&ids[0]!==ids[1]?{kind:'s15_muscles',ids,same:true}:null;
 }
 if(!/(?:как(?:ие|ая)|что за|на какие|какая группа)/.test(t))return null;
 const id=named(t,{...ctx,active:null});return id?{kind:'s15_muscles',ids:[id]}:null;
}
/* замена и подбор: тот же вид движения, потом те же мышцы */
const MUSCLE=[['legs','ног[аиу]|ногам|бедр[а-я]*'],['back','спин[аыуе]|спиной|широчайш[а-я]+'],['chest','груд[ьи]|грудные|грудных'],['shoulders','плеч[иа]|плечам|дельт[а-я]*'],['arms','рук[иау]|рукам|бицепс[а-я]*|трицепс[а-я]*'],['glutes','ягодиц[а-я]*|попу|попы'],['core','пресс[а-я]*|кор|живот']];
const EQUIP=[['bodyweight','без (?:железа|оборудования|инвентаря|снарядов|веса|тренажеров|отягощени[а-я]+)|со? сво(?:им|его) весом|с собственным весом|свой вес|дома'],['dumbbell','с гантел[а-я]+'],['barbell','со штанг[а-я]+'],['machine','(?:на|в) тренажер[а-я]*'],['cardio','кардио']];
const pickOf=(t,list)=>list.find(([,x])=>re(x).test(t))?.[0]||null;
function pick(t,ctx){
 if(/\d/.test(t)||ctx.pending?.record)return null;
 const swap=/(?:чем|на что)\s+(?:можно\s+|мне\s+|бы\s+|лучше\s+)*(?:заменить|поменять|заменяют|заменишь)|чем\s+(?:\S+\s+){0,3}?заменить|(?:замена|аналог|альтернатива)\s|вместо\s.*(?:что|какое|чем)|(?:что|какое).*\sвместо\s/.test(t);
 if(swap&&!/(?:замени|поменяй)(?![а-я])/.test(t)){
  const id=named(t,ctx);if(!id)return null;
  const row=(W().exercises||[]).find(x=>x.id===id),near=row?[...new Set((W().exercises||[]).filter(x=>x.group===row.group&&x.id!==id).map(x=>x.id))]:[];
  const kin=(W().variants||[]).filter(v=>Object.values(v).includes(id)).flatMap(v=>Object.values(v)).filter(x=>x!==id);
  return {kind:'s15_similar',exerciseId:id,options:[...new Set([...kin,...near])].filter(x=>lib(ctx,x))};
 }
 if(/(?:что|чего)\s+(?:мне\s+)?(?:сегодня|сейчас)\s+(?:мне\s+)?(?:потренировать|тренировать|качать|покачать|делать)(?:\s+в зале|\s+на тренировке)?[\s?.!]*$/.test(t)&&!ctx.active)return {kind:'s4_schedule',range:'day',relative:'today',weekday:null,day:null};
 const wants=/^(?:(?:а|ну|и|дай|дайте|подскажи|посоветуй|подбери|порекомендуй|покажи|найди|хочу|нужны|нужно|какие|какое|есть|мне|пожалуйста|пару|несколько)[\s,]+)*(?:что[- ]?(?:нибудь|то)?\s+(?:бы\s+|мне\s+|можно\s+|еще\s+|лучше\s+)*(?:сделать|поделать|делать|потренировать|покачать|качать|выполнить)|упражнени[а-я]+|чем\s+(?:бы\s+|мне\s+|можно\s+|лучше\s+)*(?:накачать|прокачать|качать|нагрузить|проработать))(?![а-я])/;
 if(!wants.test(t)||/(?:после|перед|если|когда)\s|болит|болят|создай|удали|убери|последн|прошл|вчера/.test(t))return null;
 const muscle=pickOf(t,MUSCLE),equipment=pickOf(t,EQUIP);
 return muscle||equipment?{kind:'s5_find',query:null,muscle,equipment,group:null}:null;
}
const PER=t=>/месяц/.test(t)?'month':'week',WEEK=/(?<![а-я])недел|месяц/;
const FUTURE=/запланирован|по плану|в плане|расписан|предстоит|впереди|будет|будут|следующ|ближайш|завтра|послезавтра/;
/* «как прошла неделя по тренировкам», «сколько тренировок было на этой неделе»: список из журнала, без оценок */
function period(t,ctx){
 if(!WEEK.test(t)||FUTURE.test(t)||ctx.pending)return null;
 if(!re(TRAIN+'|натренировал[аи]?').test(t)&&!/^(?:(?:а|ну|и|покажи|дай|подведи|какие|какой)\s+)*(?:мои\s+)?итог[а-я]*\s+(?:за\s+)?(?:эт[а-я]+\s+|прошл[а-я]+\s+)?(?:недел[а-я]+|месяц[а-я]*)[\s?.!]*$/.test(t)&&!/как прошл[аи]? (?:моя |эта |прошлая )?недел/.test(t))return null;
 if(!/(?:как|итог|сколько|что|какие|подведи|расскажи)/.test(t)||/лучше|полезно|нужно|надо|можно|стоит|часто|должн|рекоменд|норма|достаточно/.test(t)||/в неделю|в месяц/.test(t)||named(t.replace(re(TRAIN+'|натренировал[аи]?|прош[а-я]+','g'),' '),{...ctx,active:null}))return null;
 return {kind:'s15_period',per:PER(t),mode:/прошл(?:ой|ую|ом|ый)\s+(?:недел|месяц)/.test(t)?'prev':/эт(?:ой|у|от|ом)\s+(?:недел|месяц)/.test(t)?'this':'last',count:/сколько/.test(t)};
}
/* «сколько тренировок запланировано на неделю», «что у меня завтра по плану» */
function agenda(t,ctx){
 if(/^(?:запланируй|поставь|перенеси|отмени|добавь|удали|убери)/.test(t)||ctx.pending)return null;
 if(!/(?:запланирован|по плану|в плане|(?:в|мое|мо[её]) расписани|по расписанию|что в расписании)/.test(t)||!/^(?:(?:а|ну|и|скажи|покажи|напомни|посмотри)[\s,]+)*(?:что|какие|какая|сколько|есть ли|когда)/.test(t))return null;
 const week=/(?<![а-я])недел/.test(t),day=new RegExp(B+'(?:на\\s+|в\\s+|во\\s+)?(сегодня|завтра|послезавтра|понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье)'+E).exec(t);
 const probe=week?'покажи расписание на неделю':day?'покажи расписание на '+day[1]:/когда|ближайш|следующ/.test(t)?'ближайшая тренировка в расписании':'покажи расписание';
 const r=inner(probe,{...ctx,pending:null});
 return r.kind==='s4_schedule'?(/сколько/.test(t)?{kind:'s15_agenda',schedule:r}:r):null;
}
/* «что было на тренировке в понедельник»: прошедшее время — журнал, а не расписание */
function openDay(t,ctx){
 if(FUTURE.test(t)||!/^(?:(?:а|ну|и|скажи|покажи|напомни)[\s,]+)*(?:что|какая|какие|какой|чем|как)(?![а-я])/.test(t))return null;
 if(!/(?:был[аои]?|делал[аи]?|сделал[аи]?|тренировал[а-я]*|занимал[а-я]*|прошл[аоу]|прошел|натренировал[аи]?)(?![а-я])/.test(t))return null;
 const day=new RegExp(B+'(?:(?:в|во|за)\\s+)?('+DAY+')'+E).exec(t);if(!day)return null;
 const left=t.replace(day[0],' ');if(!re(TRAIN+'|делал[аи]?|сделал[аи]?').test(left)||named(left.replace(re(TRAIN+'|прош[а-я]+','g'),' '),{...ctx,active:null}))return null;
 const ref=dayRef(day[1],ctx);return ref?{kind:'s15_day',...ref}:null;
}
/* рост и рекорд упражнения */
function growth(t,ctx){
 if(/\d/.test(t)||ctx.pending)return null;
 const id=()=>named(t,{...ctx,active:null});
 if(/(?:^|\s)(?:расту|прогрессирую|прибавляю|прибавил[аи]?|сильнее|прогресс(?:а|е)?)(?![а-я])/.test(t)&&/(?:^|\s)(?:ли|есть|стал[аи]?|какой|как|мой)(?![а-я])|\?/.test(t)&&!/почему|как (?:стать|начать|быстро)|чтобы/.test(t)){const x=id();return x||/^(?:а )?(?:расту|прогрессирую|есть) ли/.test(t)?{kind:'s4_dynamics',exerciseId:x||null}:null;}
 if(/(?:^|\s)(?:лучш(?:ий|ая|ее)|максимальн[а-я]+|максимум|рекорд)(?![а-я])/.test(t)&&/(?:^|\s)(?:какой|какая|какое|мой|моя|у меня|покажи)(?![а-я])/.test(t)&&!/упражнени|для (?:спин|ног|груд|рук|плеч)|когда лучш/.test(t)){const x=id();return x?{kind:'history',exerciseId:x,ask:'best'}:null;}
 return null;
}
/* «можно ли качаться каждый день», «буду тренироваться два раза в день каждый день» */
function daily(t){
 if(!re(TRAIN+'|трениру[а-я]*|тренить|кача[а-я]*|бег[а-я]*').test(t))return null;
 const every=/кажд[а-я]+ день|ежедневно|без (?:выходных|отдыха|перерывов)|(?:два|три|2|3|несколько) раза? в день|дважды в день/.test(t);if(!every)return null;
 return /(?:^|\s)(?:можно|нужно|стоит|надо|полезно|вредно|нормально|опасно|безопасно)(?![а-я])/.test(t)||/раза? в день|дважды в день|без (?:выходных|отдыха)/.test(t)&&/(?:^|\s)(?:буду|хочу|собираюсь|планирую|решил[аи]?|начну)(?![а-я])/.test(t)?question('можно ли тренироваться каждый день'):null;
}
/* программы, цели, расписание */
function programs(t,ctx){
 if(/^(?:(?:а|ну|я|моя|мне|поставь|поставить|хочу|запиши|пусть|будет)\s+)*(?:цель|целью|в цель)(?:\s*[:—–-])?\s+(?:на неделю\s+)?(?:тренироваться\s+|заниматься\s+|ходить в зал\s+|делать\s+)?(?:по\s+)?(\S+)\s+(?:раза?\s+в\s+недел|трениров[а-я]+\s+(?:в|на|за)\s+недел|раза?\s+в\s+месяц|трениров[а-я]+\s+(?:в|на|за)\s+месяц)/.test(t))
  return say('Цель по числу тренировок здесь пока не хранится. Дни ставит расписание, например «запланируй Ноги каждый вторник и четверг в 19».','goal');
 if((/^(?:(?:а|ну|пожалуйста|можешь|мне)\s+)*(?:составь|придумай|собери|подбери|напиши|распиши|составить|посоветуй|порекомендуй)\s+(?:мне\s+|пожалуйста\s+)*(?:новую\s+|какую-нибудь\s+)?(?:программ[а-я]+|план)(?:\s+тренировок|\s+тренировки|\s+занятий)?(?:\s+(?:на|для|из|в|чтобы)\s+[^:«"]+)?[\s.!?]*$/.test(t)
  ||/^(?:(?:а|ну|мне|дай|нужна|нужен|хочу|есть|есть ли|какая|готовая)\s+)*(?:программ[ау]|план)(?:\s+тренировок|\s+тренировки|\s+занятий)?\s+(?:для\s+(?:новичк|начинающ|похуд|дома|зала)|на\s+(?:масс|похуд|рельеф|сил)|(?:на\s+)?\S+\s+(?:дн|раз))[^:«"]*$/.test(t))&&!named(t.replace(/^.*?(?:программ[а-я]+|план)/,' ').replace(re(TRAIN+'|'+N()+'|дн[а-я]+|день|недел[а-я]+|месяц[а-я]*|на|для|в','g'),' '),{...ctx,active:null}))
  return {kind:'s15_programs'};
 const m=/^(?:создай|создать|сделай|заведи|новая)\s+(?:мне\s+)?(?:нов[а-я]+\s+)?тренировк[ауи]\s+(.+)$/.exec(t);
 if(m&&!/\d/.test(m[1])){const r=inner(t,ctx);if(r.kind==='plan'&&!r.items.length&&r.missing?.length){const p=inner('создай программу '+m[1],{...ctx,pending:null});if(p.kind==='s3_createProgram')return p;}}
 // «поставь ноги на четверг в семь вечера»
 const put=new RegExp('^(?:(?:а|ну|и|пожалуйста)\\s+)*(?:поставь|поставить|назначь|впиши|внеси)\\s+(?:мне\\s+|в расписание\\s+)*(.+?)\\s+((?:на|в|во)\\s+(?:сегодня|завтра|послезавтра|понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье|\\d{1,2}\\s+(?:'+MONTH+')).*)$').exec(t);
 if(put&&!/^(?:\d|вес|таймер|перерыв|отдых|цель)/.test(put[1])){const r=inner('запланируй '+put[1]+' '+put[2],{...ctx,pending:null});if(r.kind==='schedule'&&(r.templateId||r.options?.length||r.query))return r;}
 return null;
}

/* ---------- 7. еда, сон и самочувствие в одной фразе с подходом ---------- */
const FOOD='(?:по|вы|за|с|до)?(?:ел[аи]?|ела|пил[аи]?|кушал[аи]?)|перекусил[аи]?|позавтракал[аи]?|пообедал[аи]?|поужинал[аи]?|завтрак[а-я]*|обед(?:а|ал[аи]?|ом)?|ужин(?:а|ал[аи]?|ом)?|перекус[а-я]*|овсянк[а-я]*|каш[аиуе]|кофе|капучино|латте|чай|чая|банан[а-я]*|яблок[а-я]*|яйц[а-я]*|яиц|яичниц[а-я]*|омлет[а-я]*|творог[а-я]*|йогурт[а-я]*|кефир[а-я]*|молок[а-я]*|хлеб[а-я]*|бутерброд[а-я]*|суп[а-я]*|салат[а-я]*|куриц[а-я]*|рис[а-я]?|гречк[а-я]*|макарон[а-я]*|паст[аыу]|сыр[а-я]?|протеин[а-я]*|гейнер[а-я]*|орех[а-я]*|печень[а-я]*|шоколад[а-я]*|вод[аыу]|сок[а-я]?|батончик[а-я]*|пельмен[а-я]*|пицц[а-я]*';
const LIFE='проснул[а-я]*|встал[аи]?|лег|легла|спал[аи]?|выспал[а-я]*|недосп[а-я]*|уснул[аи]?|энерги[а-я]*|настроени[а-я]*|тревог[а-я]*|стресс[а-я]*|сон|сна';
const isFood=x=>re(FOOD).test(x),isLife=x=>re(LIFE).test(x);
function others(t,ctx,text){
 if(asks(t)||!isFood(t)&&!isLife(t)||ctx.pending?.record)return null;
 const parts=t.split(/\s*[,;]\s*|\s*\.\s+|\s+(?=(?:потом|затем|после этого|а потом|и потом)\s)|\s+и\s+(?=(?:съел|выпил|поел|попил|перекусил|позавтракал|пообедал|поужинал|лег|проснул|встал)[а-я]*(?![а-я]))/).map(x=>x.replace(/^(?:(?:и|а|потом|затем|после этого|еще|дальше)\s+)+/,'').trim()).filter(Boolean);
 if(parts.length<2)return null;
 const life=[],food=[],rest=[];let was=null,own=false;
 for(const p of parts){
  const id=named(p,{...ctx,active:null}),sport=id&&(/\d/.test(p)||bot.tokenize(bot.clean(p)).some(k=>k.n!=null)||DID.test(p));
  if(sport||!isFood(p)&&!isLife(p)){   // «съел банан, яблоко»: перечисление продолжает еду
   own=own||!!sport;
   if(!sport&&was===food&&!/\d/.test(p)&&p.split(' ').length<=2){food.push(p);continue;}
   rest.push(p);was=rest;continue;}
  was=isFood(p)&&!isLife(p)?food:life;was.push(p);
 }
 if(!own||!life.length&&!food.length)return null;
 const r=inner(rest.join(', '),ctx);if(!['record','s12_past'].includes(r.kind))return null;
 const said=String(text).replace(/\s+/g,' ').trim(),as=p=>{const i=t.indexOf(p);return said.length===t.length&&i>=0?said.slice(i,i+p.length):p;},list=a=>a.map(p=>'«'+as(p)+'»').join(' и ');
 const also='Не записал: '+[food.length?list(food)+' (это в Amurio Meal)':'',life.length?list(life)+' (это в Amurio Day)':''].filter(Boolean).join(', ')+'.',to=r.kind==='record'?r:null;
 if(to){to.also=to.also?to.also+' '+also:also;return to;}
 return {kind:'s15_both',list:[r,say(also,'other')]};
}

/* ---------- отдых между подходами одной фразы ---------- */
function between(r,t){
 if(!/между\s+(?:ними|подходами|сетами)/.test(t))return r;
 for(let x=r,n=0;x;x=x.next){if(x.kind==='record')n=x.sets.length;else if(x.kind==='rest'&&n>1)x.between=n;}
 return r;
}

/* Шаги по порядку. Второе значение — какие уже узнанные команды прежних пачек шаг может перебить; true — фраза узнаётся целиком,
   сверять не с чем. Остальные шаги берут только то, что прежние пачки не поняли или приняли за подход. */
const WEAK=['refuse','offer','help','ask','notFound','record','plan','empty'];
const STEPS=[[waiting,true],[feeling,true],[pain,[]],[when,['edit','s9_metrics']],[failed,['edit','remove']],[fixes,['edit']],[pastFix,['edit','s12_past']],[past,['s3_addPast']],
 [recordAsk,['s10_status']],[wish,[]],[division,[]],[paces,['edit']],[bodyOnly,[]],[muscles,[]],[growth,[]],[period,[]],[agenda,['schedule']],[openDay,['s4_schedule']],[daily,['s4_repeat']],
 [programs,['s9_goals','s3_createProgram','schedule']],[pick,['s9_describe']],[others,['s12_past']],[vague,[]]];
bot.parse=function(text,ctx={}){
 if(ctx.noCommands||ctx.spoken)return inner(text,ctx);
 let t=low(text);
 if(!t||new RegExp(W().intents.health.replaceAll('\\b',B),'u').test(bot.clean(t)))return inner(text,ctx);   // острая жалоба — раньше всего
 const x=order(t).replace(/(?<![а-я])между ними(?![а-я])/g,'между подходами');if(x!==t)text=t=x;
 let r=null;
 for(const [step,over] of STEPS){const x=step(t,ctx,text);if(!x)continue;if(over===true)return x;r=r||inner(text,ctx);if(WEAK.includes(r.kind)||over.includes(r.kind))return x;}
 r=r||inner(text,ctx);
 if(r.kind==='s3_counter'&&r.op==='plus'&&/(?:съел|выпил|поел|попил|перекусил)/.test(t))r.eaten=true;
 if(r.kind==='ask'&&!r.pending)r=twice(t,ctx)||r;                                                            // «60 70 на 8»
 if(/ до отказа/.test(t)&&r.kind==='record'&&!r.effort)r.effort='до отказа';
 if(r.kind==='record'&&/гир/.test(t)&&r.exerciseId==='dumbbell-farmer-carry'&&!r.also)r.also='С гирями отдельного упражнения в справочнике нет, записал в вариант с гантелями.';
 return between(aimed(r,t,ctx),t);
};
})(typeof window!=='undefined'?window:globalThis);
