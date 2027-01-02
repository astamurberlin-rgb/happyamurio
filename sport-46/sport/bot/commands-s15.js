/* Amurio Sport · бот, пачка S15: явные ошибки живой речи (карта ситуаций; Астамур, 23.12.2026: «исправляй, и ты можешь это без меня делать»).
   Самая внешняя обёртка над HappySportBot.parse. Чего она не узнала, разбирают прежние пачки. По порядку:
   1. не запись: «подожди, ещё не всё», «ещё не закончил», «последний был до отказа», «болит плечо после жима»;
   2. числа: «километров пять», «60 70 на 8» (вопрос «60 или 70?»), «сколько-то раз» (вопрос, а не числа прошлого раза),
      «на четвёртом делении» и «уровень 6» у силовых — в заметку, килограммы не придумываются;
   3. план, а не сделанное: «хочу сделать жим лёжа 80 на 5»; «80 не потянул, сделал 75» — записано только сделанное;
      чужое («брат пожал 120», потом «это я»), план рядом со сделанным («тренер сказал 80 на 8, я сделал 7»), день впереди («завтра жим 80 на 8») и прошлый без глагола («20 декабря бег 5 км»), «вместо приседа сделал выпады 12», рекорд словами, фунты и мили;
   4. поправка названного упражнения («в жиме было не 10, а 8» после приседа) и новый подход в той же фразе;
   5. прошлые тренировки: «запиши за субботу час велосипеда», «к вчерашней тренировке добавь отжимания 20»,
      «в последнем жиме было 82,5, а не 80»;
   6. вопросы о записях, расписании, мышцах, замене упражнения; «это рекорд?» вместе с подходом;
   7. еда и сон в одной фразе с подходом: подход записан, остальное названо, а не потеряно молча;
   8. короткие слова после записи: «ой, 75», «не на 8, а на 10», «верно», «это много?», «алло».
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
const noted=text=>String(text).trim().replace(/^(?:(?:запиши|отметь|добавь|пометь|заметка|в заметку|и|а|ну|но)(?:\s*[,:—–-]+\s*|\s+))+/i,'').replace(/[\s.!,]+$/,'').toLowerCase();

/* ---------- 1. не запись ---------- */
const LEAD='(?:ой|а|ну|так|блин|э+|не|нет|стоп|погоди(?:те)?|подожди(?:те)?|постой(?:те)?|стой(?:те)?|секунд(?:очк)?у|минут(?:очк)?у|момент|пока|но|да|слушай)(?:-ка)?';
const STRIP=new RegExp('^(?:'+LEAD+'[\\s,.!…—–-]+)+');
const HOLD=/^(?:я |это |я это )?(?:(?:еще|пока) (?:это )?не (?:все|договорил[аи]?|сказал[аи]?|назвал[аи]?|все (?:сказал|назвал)[аи]?)|не все(?: еще| пока)?|не договорил[аи]?|(?:сейчас|щас|ща) (?:все )?(?:скажу|назову|посмотрю|вспомню|гляну|проверю|договорю|подумаю|досчитаю)|дай(?:те)? (?:мне )?(?:подумать|вспомнить|договорить|сказать|посмотреть|глянуть|проверить|сообразить)|(?:еще )?(?:думаю|вспоминаю|считаю)|(?:потом|позже|попозже) (?:скажу|назову|доскажу)|скажу (?:чуть )?(?:позже|попозже|потом))[\s,.!…]*$/;
const MOMENT=/^(?:(?:так|ой|ну|а|сейчас|щас|еще|одну)[\s,]+)*(?:секунд(?:у|очку)|минут(?:ку|очку)|сек|момент|сейчас|щас)[\s,.!…]*$/;   // «минутку» — подожди, а не подход на минуту
const GOING=/^(?:я )?(?:(?:еще|пока) не (?:закончил[аи]?|все сделал[аи]?|доделал[аи]?|завершил[аи]?)|не (?:закончил[аи]?|завершил[аи]?)(?: еще| пока)?)(?: (?:тренировку|тренироваться|заниматься|занятие|упражнение))?[\s,.!…]*$/;
function waiting(t,ctx){
 if(/[\d?]/.test(t)||ctx.pending?.record)return null;
 if(!ctx.pending&&/^(?:(?:нет|да|ничего|уже|пока)[\s,]+)*не (?:надо|нужно)(?: ничего| уже| пока)?[\s.!]*$/.test(t))return say('Хорошо, ничего не меняю.','no');
 for(const x of [t,t.replace(STRIP,'')]){
  if(HOLD.test(x)||MOMENT.test(t))return say('Жду. Ничего не записываю, пока не скажешь.','wait');
  if(GOING.test(x))return say(ctx.active?'Хорошо, тренировка идёт.':'Сейчас тренировка не идёт. Она начнётся с первого подхода, например «присед 60 на 10».','going');
 }
 return null;
}
/* «ещё много сил», «последний был до отказа» — в заметку к последнему подходу, как запас и RPE (бот раньше дописывал лишний подход) */
const FEEL=/^(?:(?:и|а|ну|но|я|в конце|под конец|последн[а-я]+|этот|подход|он|она|они|все|это|шел|шла|шло|шли|пошел|пошло|пошли|зашл[оаи]|зашел|прошел|прошло|был[аои]?|дал[а-я]+|сделал[аи]?|сделан[аоы]?|довольно|очень|совсем|прям[а-я]*|как-то|что-то|чуть|немного|слишком)[\s,]+)*(?:(?:еще )?(?:много |полно |есть )?(?:сил|силы)(?: еще| у меня)?(?: много| полно| есть| остал[а-я]+| хват[а-я]+| мало| больше нет| почти нет| нет| не осталось)*|(?:почти )?до отказа|в отказ|на пределе|через силу|тяжело|тяжеловато|легко|легковато|(?:легче|тяжелее)(?:[\s,]+чем (?:в прошлый раз|обычно|вчера|раньше)| обычного)?|нет (?:больше )?сил|устал[аи]?|подустал[аи]?|норм|нормально|средне|терпимо|(?:хорошо|отлично|неплохо|плохо) (?:за|по|про)?ш(?:ел|ло|ли|ла)|с трудом|еле-еле|еле|тяжелый|легкий)(?: (?:пош[а-я]+|дал[а-я]+|был[аои]?|сделал[аи]?|подход))*[\s,.!]*$/;
/* «еле выжал», «последний повтор не дожал», «на последнем помогли» — туда же: число повторов из этого не выводится */
const GRIND=/^(?:(?:и|а|ну|но|я|в конце|последн[а-я]+|этот|повтор[а-я]*|раз|подход|на|два|три|пару|уже|мне|меня|там|чуть|немного)[\s,]+)*(?:(?:еле|еле-еле|едва|с трудом|через силу|кое-как)\s+(?:вы|до|по|под|под|вс|при|за|о|с|вытя)?(?:жал|нял|делал|тянул|тал|сел|кончил|силил|мог|днял)[аи]?|не (?:дожал|доделал|дотянул|додавил|довел)[аи]?|(?:помогли|помог|помогал[аи]?|помогла|подстраховал[аи]?|страховал[аи]?)(?: (?:друг|тренер|напарник|партнер|дожать|поднять|выжать))*|с (?:помощью|подстраховкой|страховкой)(?: (?:друга|тренера|напарника|партнера))?)(?:\s+(?:последн[а-я]+|повтор[а-я]*|раз|подход|самый|чуть|немного|совсем|его|их))*[\s,.!]*$/;
/* «мог ещё два» — запас, «норм» и «хорошо пошло» — самочувствие */
function spare(t,ctx){
 const m=new RegExp('^(?:(?:я|а|ну|там|наверное|кажется)\\s+)*(?:мог(?:ла)?|смог(?:ла)?|сделал[аи]?)(?:\\s+бы)?(?:\\s+(?:сделать|и))*\\s+еще\\s+(?:на\\s+)?('+N()+'|раз|пару|парочку)(?:\\s+(?:раз[а]?|повтор[а-я]*))?[\\s.!]*$').exec(t);
 if(!m||!/мог|\sбы(?:\s|$)/.test(t)||ctx.pending||!last(current(ctx)))return null;
 const n=m[1]==='раз'?1:/^пар/.test(m[1])?2:num(m[1]);return n>0&&n<=10?inner('запас '+show(n),ctx):null;
}
function feeling(t,ctx,text){
 if(ctx.pending||!last(current(ctx)))return null;
 const more=spare(t,ctx);if(more)return more;
 if(!/[\d?]/.test(t)&&GRIND.test(t))return {kind:'s12_effort',text:noted(text)};
 if(/[\d?]/.test(t)||!FEEL.test(t)||/^(?:все|был[аои]?|сделал[аи]?|(?:и|а|ну)\s)*$/.test(t))return null;
 const own=/до отказа|в отказ/.exec(t);
 return {kind:'s12_effort',text:own?(/почти/.test(t)?'почти ':'')+'до отказа':noted(text)};
}
/* Боль и травма. Подход не пишется и причины не называются (rules/sport.md); острое бот ловит раньше всего (words-ru.js, health).
   Вопрос — в общую базу знаний; без вопроса, пока тренировка идёт, — строка в её заметку. */
const PART='голов[а-я]*|живот[а-я]*|спин[аыуе]|спиной|поясниц[а-я]*|плеч[а-я]*|колен[а-я]*|локт[а-я]*|локоть|запяст[а-я]*|кист[ьия]|шея|шею|шеи|шее|ног[аиу]|рук[аиу]|стоп[аыу]|лодыжк[а-я]*|голеностоп[а-я]*|бедр[а-я]*|икр[аыу]|сустав[а-я]*|связк[а-я]*|мышц[а-я]*|бицепс|трицепс|пятк[а-я]*|палец|пальц[а-я]*|желуд[а-я]*|горло|бок|ребр[а-я]*|лопатк[а-я]*|ключиц[а-я]*';
const ACHE='отнял(?:ся|ась|ось|ись)|отнима[а-я]*|отвалива[а-я]*|забил(?:ся|ась|ось|ись)|забит[аоы]?|дрожат|дрожали|тряс[а-я]*|бол(?:ит|ят|ел[аои]?|еть)|заболел[аои]?|разболел[а-я]*|побалива[а-я]*|ноет|ноют|ныл[аои]?|ломит|щелка[а-я]*|щелкн[а-я]*|хруст[а-я]*|стреля(?:ет|ют|ло)|прострели[а-я]*|опух[а-я]*|отек[а-я]*|онемел[а-я]*|немеет|немеют|свело|сводит|потянул[аи]?|подвернул[аи]?|ушиб[а-я]*|вывихнул[аи]?|надорвал[аи]?|защемил[а-я]*|повредил[аи]?|травмировал[аи]?';
const HURT=new RegExp(B+'(?:(?:'+ACHE+')'+E+'[^,.;?!]*'+B+'(?:'+PART+')|(?:'+PART+')'+E+'[^,.;?!]*'+B+'(?:'+ACHE+'))'+E),DO=/что (?:мне |теперь |с этим )?делать|как быть|к какому врачу/;
const counted=x=>bot.tokenize(bot.clean(x)).some(k=>k.n!=null)||/(?<![а-я])(?:полчаса|час|минуту)(?![а-я])/.test(x);
/* «температура 38», «порезал палец», «мне плохо»: тоже самочувствие, а не упражнение, которого нет в справочнике (24.12.2026) */
const UNWELL=/^(?:(?:у меня|я|мне|сегодня|опять|снова|с утра|уже|и|а|стало)\s+)*(?:температур[а-я]*|темпер[а-я]*|кашель|насморк|озноб|знобит|простыл[аи]?|простудил(?:ся|ась)|заболел[аи]?|кров[ьи]|(?:порезал|обжег|обожгл|ошпарил|сломал|разбил|прищемил)[аи]? (?:[а-я]+ )?(?:пал(?:ец|ьцы)|рук[уи]|ног[уи]|ладо[а-я]+|губу|нос|голову)|(?:порезал|обжег|обожгл|ошпарил|ударил)(?:ся|ась)|плохо|нехорошо|больно|дурно)(?=[\s,.!]|$)/;
function pain(t,ctx,text){
 if(UNWELL.test(t)&&!HURT.test(t)&&!asks(t)&&!DO.test(t)&&!ctx.pending&&!/(?<![а-я])(?:подход|повтор|раз|кг|кило|минут|км)/.test(t))return last(current(ctx))?{kind:'s12_effort',text:noted(text)}:say('Ничего не записал: это не подход. Самочувствие отмечает Amurio Day.','pain');
 if(!HURT.test(t))return null;
 if(asks(t)||DO.test(t)||/(?<![а-я])это\s+(?:нормально|норма|плохо|опасно|вредно|хорошо)(?![а-я])/.test(t))return /\d+\s*(?:на|по|x|х|×)\s*\d/.test(t)?null:question();
 if(counted(t)){   // «жим 80 на 8, болит плечо»: подход записан, слова о боли не теряются
  const list=t.split(/\s*[,;.](?!\d)\s*/).filter(Boolean),bad=list.filter(x=>HURT.test(x)&&!counted(x)),rest=list.filter(x=>!bad.includes(x)).join(', ');
  if(!bad.length||!rest)return null;
  const r=bot.parse(rest,ctx);if(!chain(r).length)return null;
  const x=chain(r).at(-1);x.effort=[x.effort,...bad.map(y=>y.replace(/^(?:и|а|но)\s+/,''))].filter(Boolean).join(', ');if(x!==r&&!r.effort){r.effort=x.effort;delete x.effort;}
  return r;
 }
 if(last(current(ctx)))return {kind:'s12_effort',text:noted(text)};
 return say('Ничего не записал: это не подход. Самочувствие отмечает Amurio Day.','pain');
}

/* ---------- 2. числа ---------- */
const UNITS='километр(?:ов|а)?|км|метров|метра|минут(?:ы|у)?|мин|час(?:ов|а)|секунд(?:ы|у)?|сек|раз[а]?|повтор(?:ов|а|ения|ений)|кг|кило[а-я]*|круг(?:ов|а)?|этаж[а-я]*';
/* «пробежал километров пять»: у числа нет своей единицы, перед единицей нет числа. «Минут за тридцать» понимает parse.js */
const order=t=>t.replace(new RegExp('(?<!(?:'+N()+')\\s)'+B+'(километров|километра|метров|кругов)\\s+(?:примерно\\s+|где-то\\s+|около\\s+)?('+N()+')'+E+'(?!\\s*(?:'+UNITS+')'+E+'(?!\\s+за\\s))(?!\\s*(?:на|по)\\s+\\d)','g'),(m,u,n)=>num(n)==null?m:show(num(n))+' '+u);
/* Время словами: «минуты три», «планка минута, полторы минуты» понимает parse.js. Здесь остальное: «отдохну минуту-две»,
   «планка по минуте три раза» (раз — это подход, а не повтор), «планка минута, отдых минута» */
const PAUSE='(?:отдых|отдохн|перерыв|пауз|передышк|передохн|таймер|засек|засеч)[а-я]*';
const word=(n,list)=>show(n)+' '+(n%1?list[1]:n%10===1&&n%100!==11?list[0]:n%10>1&&n%10<5&&(n%100<12||n%100>14)?list[1]:list[2]);
function clock(t,ctx){
 if(!/минут/.test(t))return t;
 const n=N(),no='(?<!(?:'+n+'|сколько|несколько|пару?|кажд[а-я]+)\\s)'+B,over=E+'(?!\\s*(?:'+UNITS+'|подход[а-я]*|сет[а-я]*|упражнени[а-я]*|отдых[а-я]*|перерыв[а-я]*|пауз[а-я]*)'+E+')(?!\\s*(?:на|по|x|х|×)\\s*\\d)';
 let x=t;
 // «жим 60 на 10 минут пять отдыхал»: 10 — повторы; «отдых минуты две-три» — две-три минуты
 x=x.replace(new RegExp('(\\d)\\s+(?=минуты?\\s+(?:'+n+')\\s+(?:отдых|отдох|передох))','g'),'$1, ');
 if(re(PAUSE).test(x))x=x.replace(new RegExp(no+'(минуты?|секунды?)\\s+(?:на\\s+)?('+n+')\\s*[-–—]\\s*('+n+')'+E,'g'),(m,u,a,b)=>num(b)>num(a)?show(num(a))+'-'+show(num(b))+' '+(u[0]==='м'?'минут':'секунд'):m);
 if(re(PAUSE).test(x))x=x.replace(new RegExp(no+'(?:минут(?:у|ку|очку)[\\s-]+|минут(?:а|ка|очка)-)('+n+')'+over,'g'),(m,v)=>{const k=num(v);return k>0&&k<10?word(k,['минута','минуты','минут']):m;})   // «отдохну минуту-две»
  .replace(new RegExp(no+'минут[ау]'+E+'(?=\\s*,\\s*'+PAUSE+')','g'),'1 минута');   // «планка минута, отдых минута»
 const id=/минуте/.test(x)&&(named(x,ctx)||ctx.pending?.record?.exerciseId||current(ctx)?.id);if(!id||!metrics(ctx,id).includes('seconds'))return x;
 const each='((?:'+n+')\\s*(?:минут[аыеу]?|мин)|минуте)(?:\\s+('+n+')(?:\\s*сек(?:унд[аыу]?)?)?)?',secs=(a,b)=>{const k=new RegExp('^('+n+')').exec(a),v=k?num(k[1]):1,plus=b?num(b):0;return v==null||plus==null||plus>=60?0:Math.round(v*60)+plus;};
 const put=(m,k,a,b)=>secs(a,b)?num(k)+' подхода по '+secs(a,b)+' секунд':m;   // «по минуте три раза», «три раза по минуте двадцать»
 return x.replace(new RegExp(B+'('+n+')\\s+раза?\\s+по\\s+'+each+over,'g'),(m,k,a,b)=>put(m,k,a,b)).replace(new RegExp(B+'по\\s+'+each+'\\s+('+n+')\\s+раза?'+E,'g'),(m,a,b,k)=>put(m,k,a,b));
}
/* «Отжимания три раза по 15» — три подхода по 15, а не подходы на 3 и на 15; «15 раз по 3» — то же с другого конца; «бег 3 раза по километру» */
function times(t,ctx){
 const n=N(),end='(?!\\s*(?:подход[а-я]*|сет[а-я]*|сери[а-я]*|круг[а-я]*|недел[а-я]*))';
 const whole={км:'1 км',пол:'30 минут',час:'60 минут'},half='километру(?!\\s+\\d)|полчаса|получасу|часу(?!\\s+\\d)';
 let x=t.replace(new RegExp('(,\\s*|\\s+(?=(?:и|потом|затем|еще)\\s))?((?:(?:и|а|потом|затем|еще)\\s+)*)'+B+'('+n+')\\s+(раза?|подход[а-я]*|сет[а-я]*)\\s+по\\s+('+half+'|'+n+')'+E+end,'g'),(m,cut,link,a,unit,b,at,all)=>{
  const k=num(a),v=whole[/^кило/.test(b)?'км':/^пол(?:уч|ч)ас/.test(b)?'пол':/^час/.test(b)?'час':'']||num(b),rest=all.slice(at+m.length),free=typeof v==='number'&&!new RegExp('^\\s*(?:'+UNITS+')'+E).test(rest);
  if(!Number.isInteger(k)||k<1||v==null)return m;
  // «жим 60 на 10, потом 3 раза по 8» — ещё три подхода по 8, а первый как назван
  if((cut||link)&&free&&k<8&&/\d\s*(?:кг\s*|раз\s*)?(?:на|по|x|х|×)\s*\d+\s*(?:раз[а]?\s*)?$/.test(all.slice(0,at)))return ', '+Array(k).fill(show(v)).join(', ');
  if(!/^раз/.test(unit))return m;
  const put=(q,w)=>(cut||'')+link+q+' подхода по '+(typeof w==='number'?show(w):w);
  return free&&k>=8&&v<=5?put(v,k):k>10&&free?m:put(k,v);
 });
 if(x!==t)x=x.replace(new RegExp('(?:\\s*,)?\\s+(?:и|а|потом|затем|плюс|еще)(?:\\s+еще)?\\s+(?:один\\s+)?раз\\s+(?:на\\s+|по\\s+)?('+n+')'+E+end,'g'),(m,b)=>num(b)==null?m:', '+show(num(b)));   // «два раза по 20 и один раз 15»
 const twenty=new RegExp('^((?:(?:я|сделал[аи]?|еще|и|потом|сегодня|уже)\\s+)*)('+n+')\\s+([а-я]{5,}(?:\\s+[а-я]{3,}){0,2}?)\\s+('+n+')\\s+(?:раза?|подход[а-я]*)[\\s.!]*$').exec(x);   // «20 отжиманий три раза»
 if(twenty&&num(twenty[4])<=6&&num(twenty[2])>0&&!new RegExp('^(?:'+UNITS+')'+E).test(twenty[3])&&named(twenty[3],{...ctx,active:null}))return twenty[1]+twenty[3]+' '+num(twenty[4])+' подхода по '+show(num(twenty[2]));
 const id=/ раза? *(?:$|[,.;!])/.test(x+' ')&&(named(x,ctx)||current(ctx)?.id);
 if(id&&!metrics(ctx,id).includes('weight'))x=x.replace(new RegExp(B+'по\\s+('+n+')\\s+('+n+')\\s+раза?(?=\\s*(?:$|[,.;!]))','g'),(m,b,a)=>{const k=num(a),v=num(b);return k>1&&k<=10&&v!=null?k+' подхода по '+show(v):m;});   // «отжимания по 15 три раза»
 // «жим 3 подхода по 60 на 10» — 60 кг на 10 раз, а не 60 повторов
 x=x.replace(new RegExp(B+'('+n+')\\s+(подход[а-я]*|сет[а-я]*)\\s+по\\s+('+n+')\\s*(?:кг|кило[а-я]*)?\\s+(?:на|по|x|х|×)\\s*('+n+')'+E+'(?!\\s*(?:'+UNITS+')'+E+'(?<!раз|раза))','g'),(m,k,u,w,r)=>num(w)>num(r)&&num(w)>=15?k+' '+u+' '+show(num(w))+' кг на '+show(num(r)):m);
 // «5 подходов: 10, 8, 6» — записаны названные подходы, а не пять по 10 и ещё два
 return x.replace(new RegExp('('+n+')\\s+(?:подход[а-я]*|сет[а-я]*)\\s*[:—–-]\\s*(?=('+n+'(?:\\s*(?:,|\\s(?:и|потом|затем))\\s*'+n+')+)[\\s.!]*$)'),(m,k,list)=>list.split(/\s*(?:,|\s(?:и|потом|затем)\s)\s*/).length!==num(k)?'':m);
}
/* «Ещё один на 8», «ещё один подход, 65 на 8», «ещё одна, 40 секунд», «ещё один такой же, но на 8» — один подход, а единица не повторы, не вес и не минуты:
   писало подходы на 1 и на 8, после отжиманий — «1 кг на 15». «Ещё два на 8», «ещё три на 12» — столько подходов, если таких лёгких весов в упражнении нет;
   «ещё два: 8 и 6» — у каждого свои повторы (25.12.2026) */
const STILL='(?:(?:и|а|ну|так|вот|потом|затем|теперь|сейчас|дальше|я|сделал[аи]?)[\\s,]+)*еще\\s+',WARM='(?:разминочн[а-я]*\\s+)?';
const PAD='(?:(?:такой(?:\\s+же)?|такую(?:\\s+же)?|сделал[аи]?|был[аои]?|вышло|вышел|вышла|получил(?:ось|ся|ась)|но|уже|только|всего|где-то|примерно|почти|(?:последн|финальн|рабоч|легк|тяжел)[а-я]*|до\\s+отказа|в\\s+отказ)[\\s,:—–-]+)*';
const ONEMORE=new RegExp('^'+STILL+'(?:(один|одну|одна|1|такой(?:\\s+же)?|такую(?:\\s+же)?)|(два|две|три|пару|2|3))(?:\\s+(?:подход[а-я]*|сет[а-я]*|заход[а-я]*|раза?|разок))?[\\s,.:—–-]+'+PAD+'(\\S.*)$');
const ONEALIKE=new RegExp('^'+STILL+'(?:один|одну|одна|1)(?:\\s+(?:подход|сет|заход))?(?:[\\s,]+(?:так(?:ой|ую)(?:\\s+же)?|последн[а-я]+|финальн[а-я]+|сделал[аи]?|и|на сегодня|все))*[\\s.!]*$');
function oneMore(t,ctx){
 if(ONEALIKE.test(t))return 'еще один';
 if(/^(?:(?:и|а|ну|давай)\s+)*добавь\s+еще\s+(?:один|одну)[\s.!]*$/.test(t))return 'добавь еще один подход';
 const n='(?:'+N()+'|полторы|полтора|полминуты)',tie='(?:на|по|x|х|×|\\*)',e=current(ctx),s=last(e),has=k=>!!e&&metrics(ctx,e.id).includes(k);
 const hold=x=>has('seconds')&&!has('reps')&&!has('distance')&&!named(x,{...ctx,active:null})?x.replace(new RegExp('(\\s(?:на|по)\\s+)('+n+')(?=[\\s.!]*$)'),(m,at,k)=>at+k+(num(k)>5?' секунд':' минуты')):x;   // планка «ещё две по 40»
 if(!new RegExp('^'+STILL).test(t))return t;
 if(s&&!has('seconds')&&new RegExp('^'+STILL+'(?:(?:на|одну|1)\\s+)*(?:'+n+'\\s*(?:сек|мин)[а-я]*|минут\\s+'+n+'|минуту(?:\\s+'+n+'(?:\\s*сек[а-я]*)?)?|полминуты|полторы\\s+минуты)(?:\\s+(?:вышло|прошло|получилось))?[\\s.!]*$').test(t))return t.replace(/(?:\s+(?:вышло|прошло|получилось))?[\s.!]*$/,'')+' отдыха';   // после жима минуты — это отдых, а писало ещё подход
 t=t.replace(new RegExp('^('+STILL+')раз(?:ок)?[\\s,:]+(?=(?:(?:на|по)\\s+)?'+n+')'),'$1');   // «ещё раз 60 на 8» писало 8 кг на 60
 t=t.replace(/\s+с\s+паузой(?:\s+(?:внизу|наверху|вверху|на\s+груди|в\s+нижней\s+точке))?(?![а-я])/,'');   // «ещё на 8 с паузой» — техника, а писало восемь минут отдыха
 const m=ONEMORE.exec(t);if(!m)return hold(t);
 const rest=m[3];
 if(m[1])return new RegExp('^'+WARM+'(?:(?:на|по|с весом|с|за)\\s+)?'+n+'(?:'+E+'|'+tie+'\\d)').test(rest)||digits(rest)&&alone(rest,ctx)?hold('еще '+rest):t;
 const k=m[2]==='пару'?2:num(m[2]);if(!s||has('distance')||s.weight>0&&s.weight<10)return t;
 const each=rest.replace(/[\s.!]+$/,'').split(/\s*,\s*(?:и\s+)?|\s+и\s+/);
 if(each.length===k&&each.every(x=>new RegExp('^(?:(?:на|по)\\s+)?'+N()+'$').test(x)))return 'еще '+each.map(x=>'на '+x.replace(/^(?:на|по)\s+/,'')).join(' и ');
 return new RegExp('^'+WARM+'(?:(?:на|по|с весом)\\s+'+n+'|'+n+'\\s*(?:кг\\s*)?'+tie+'\\s*'+n+')'+E).test(rest)||/раза?\s/.test(t.slice(0,-rest.length))&&new RegExp('^'+n+E).test(rest)?hold('еще '+k+' подхода '+(new RegExp('^'+n+'[\\s.!]*$').test(rest)?'по ':'')+(s.weight>0&&!/подход|сет|заход/.test(t)&&num(rest.replace(/^по\s+|[\s.!]+$/g,''))>=25?rest.replace(/^по\s/,'на '):rest)):t;   // после 60 кг «ещё два по 40» — вес
}
/* «Накинь 5 кг», «прибавь 5», «снизь вес на 5» — то же, что «накинул 5» и «скинул 5»: следующий подход тяжелее или легче. «Добавь 5 кг» писало подход на 5 кг без повторов (25.12.2026) */
function weigh(t,ctx){
 const s=last(current(ctx));if(!s||ctx.pending)return t;
 const less='скин(?:ь|уть|у)|сброс(?:ь|ить|им)|сниз(?:ь|ить|ил[аи]?)|уменьш(?:и|ить|ил[аи]?)|убав(?:ь|ить|лю|ил[аи]?)|убери|убрать|минус',n='('+N()+')\\s*(кг|кило(?:грамм[а-я]*)?)?';
 const m=new RegExp('^(?:(?:и|а|ну|давай|теперь|еще)\\s+)*(накин(?:ь|уть|у|ем)|прибав(?:ь|ить|лю|им)|увелич(?:ь|ить|у|ил[аи]?)|подними|поднять|добав(?:ь|ить|лю|им)|'+less+')\\s+(еще\\s+)?(веса?\\s+)?(?:на\\s+)?'+n+'[\\s.!]*$').exec(t),back=!m&&new RegExp('^(?:(?:и|а|ну|давай|теперь)\\s+)*еще\\s+'+n+'\\s+(?:накинь|прибавь|добавь)[\\s.!]*$').exec(t);
 const kg=num(m?m[4]:back?back[1]:'');if(!(kg>0)||kg>=(s.weight>0?s.weight/2:20)||m&&/^(?:доб|под|убер|убр)/.test(m[1])&&!m[3]&&!m[5]||back&&!back[2])return t;
 return (m&&new RegExp('^(?:'+less+')$').test(m[1])?'скинул ':'накинул ')+show(kg);
}
/* «Ещё один сделаю», «ещё два осталось» — ещё не сделано. «Ещё могу», «ещё тяжело», «ещё не готов» писало лишний подход: после «ещё» должны стоять слова о подходе (25.12.2026) */
const NOTYET='(?:с?делаю|сделаем|буду|будет|будем|хочу|надо|нужно|планирую|собираюсь|попробую|попытаюсь|постараюсь|впереди|остал(?:ось|ся|ась|ись)|остается|остаются)';
const LEFTOVER='(?:подход|сет|заход|раз|повтор|круг|упражнени|км|километр|метр|минут|секунд)';
const notYet=(t,ctx)=>!ctx.pending&&!asks(t)&&!/калори|ккал/.test(t)&&last(current(ctx))&&(new RegExp('^'+STILL+'(?:.*\\s)?'+NOTYET+E).test(t)||new RegExp('^(?:(?:и|а|ну|мне|у меня)\\s+)*(?:сделаю|остал(?:ось|ся|ась|ись))\\s+(?:еще\\s+)?(?:(?:'+N()+'|пару|последн[а-я]+)(?=[\\s.!]*$|\\s+'+LEFTOVER+')|'+LEFTOVER+')').test(t))&&!named(t,{...ctx,active:null})?say('Не записываю, пока не сделано. Сделаешь — скажи, и запишу.','wish'):null;
const ABOUTSET='один|одну|одна|раз(?:ок|а)?|подход[а-я]*|сет[а-я]*|заход[а-я]*|повтор[а-я]*|круг[а-я]*|так(?:ой|ую|ое|ие|их|им|ими)?|же|столько|то|тот|та|те|ту|тем|том|этим|этом|сам(?:ый|ое|ая)|прежн[а-я]+|вес[а-я]*|с|в|на|и|по|до|отказ[а-я]*|все|сегодня|готово|сделал[аи]?|был[аои]?|последн[а-я]+|финальн[а-я]+|легк(?:ий|ая)|тяжел(?:ый|ая)|рабоч[а-я]+|разминочн[а-я]+|пару';
const stray=(t,ctx,r)=>r.kind==='record'&&r.fromLast&&r.sets.every(x=>['weight','reps','seconds','distance'].every(k=>x[k]==null))&&new RegExp('^'+STILL).test(t)&&!new RegExp('^'+STILL+'(?:(?:'+ABOUTSET+'|'+N()+')(?:[\\s,.!:—–-]+|$))+$').test(t)&&!named(t,{...ctx,active:null});
/* «Жим 60 на 10, ещё один на 8», «отжался 20 и ещё на 15» — вторая часть значит то же, что сказанная следом: писало «1 кг на 8» и «20 кг на 15» (25.12.2026) */
const THENMORE=/(?:\s*[,;.]\s+(?:(?:и|а|потом|затем)\s+)*|\s+(?:(?:и|а|потом|затем)\s+)+)(?=еще\s)/;
function thenMore(t,ctx){
 const parts=t.split(THENMORE);if(parts.length<2||ctx.pending||asks(t)||/(?:,|\sи)\s+(?:и\s+)?еще\s+(?!одн|раз)(?:\S+\s+){1,2}(?:сек|мин)/.test(t))return null;   // «минуту и ещё 40 секунд» — одна планка
 const state={active:ctx.active?JSON.parse(JSON.stringify(ctx.active)):null,lastExerciseIndex:ctx.lastExerciseIndex,pending:null},done=id=>(state.active?.exercises.findLast(e=>e.id===id)?.sets||[]).filter(x=>x.done);
 let first=null,id=null,was=0;
 for(const p of parts){
  if(first&&new RegExp(B+NOTYET+E).test(p))continue;   // «…, и ещё один сделаю» — не сделано
  const r=bot.parse(p,first?{...ctx,active:state.active,lastExerciseIndex:state.lastExerciseIndex,lastRecord:null}:ctx),past=!first&&r.kind==='s12_past',x=past?r.record:r;
  if(x?.kind==='copy'?!last(current(state)):x?.kind!=='record'||!x.exerciseId||x.exerciseId==='rest'||x.ask||x.needs||x.next||x.later||x.dropLast)return null;
  if(past)state.active=null;
  if(!first){first=r;id=x.exerciseId||current(state).id;was=done(id).length;}else if((x.exerciseId||id)!==id)return null;
  bot.apply(state,x,ctx);
 }
 const sets=done(id).slice(was).map(({done,...x})=>x),plain=({fromLast,weightDelta,...x})=>({...x,sets});
 return first.kind==='s12_past'?{...first,record:plain(first.record)}:first.kind==='copy'?{kind:'record',exerciseId:id,sets}:plain(first);
}
/* «Пробежал 5 за 28», «ещё 3 за 20» — километры и минуты: писало два занятия, на 5 и на 28 минут. Единица времени не названа — она видна по скорости: «21 км за 2» — часа,
   «400 метров за 90» — секунд; «за 28 30» — 28:30, «одна минута двадцать» — 1:20 (25.12.2026) */
function short(t,ctx){
 const n='(?:'+N()+')',end='(?=[\\s.!]*$|\\s*[,;.]\\s|\\s+(?:и|а|потом|затем|плюс)\\s)';
 const x=t.replace(new RegExp(B+'(?:одн[ау]|1)\\s+минут[ау]\\s+(?='+n+'(?:\\s+сек[а-я]*)?[\\s.,!]*(?:$|,))','g'),'минуту ');
 const back=new RegExp('^(.*?'+B+')(за\\s+(?:'+n+'\\s*(?:мин|час)[а-я]*|полчаса|час))\\s+([а-я]+\\s+)('+n+')[\\s.!]*$').exec(x),run=back&&named(back[3],{...ctx,active:null});   // «за 28 минут пробежал 5»
 if(run&&['distance','seconds'].every(y=>metrics(ctx,run).includes(y)))return short(back[1]+back[3]+back[4]+' '+back[2],ctx);
 return x.replace(new RegExp('(?<!'+n+'\\s)'+B+'('+n+')(\\s*(?:км|километр[а-я]*|м|метр[а-я]*)'+E+')?(\\s+за\\s+)(?:('+n+')(?:\\s+('+n+'))?'+end+'|(?=(?:'+n+'\\s*(?:мин|сек|час)|полчаса|полтора|час|минуту)[а-я]*'+E+'|\\d{1,2}:\\d\\d))','g'),(all,k,unit,za,a,b,at,whole)=>{
  const said=whole.slice(0,at),part=said.split(/[,;.]\s|\s(?:и|а|потом|затем|плюс)\s/).pop(),id=named(part,{...ctx,active:null})||(part===said?ctx.pending?.record?.exerciseId||current(ctx)?.id:null);
  if(!id||!['distance','seconds'].every(y=>metrics(ctx,id).includes(y))||/(?:^|\s)(?:в|к|с|до|от|около|после)\s+$|[:.,]$/.test(said))return all;   // «в 7:30 за 28 минут» — час
  const d=num(k),far=unit?/^\s*м/.test(unit):d>=(/swim/.test(id)?25:100),speed=a?(far?d/1000:d)*60/num(a):0,u=speed<1?0:speed>(/bik|cycl/.test(id)?70:/ski|skat/.test(id)?45:30)?2:1;
  if(a&&b&&!u)return all;
  return (unit?k+unit:show(d)+(far?' метров':' км'))+za+(a?a+[' секунд',' минут',' часа'][u]+(b?' '+b+(u===2?' минут':' секунд'):''):'');
 });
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

/* «Жим ногами на семёрке из семи, 12 раз» — седьмое деление тренажёра, а не 7 кг (28.12.2026) */
const NOUNS={единичк:1,двойк:2,тройк:3,четверк:4,пятерк:5,шестерк:6,семерк:7,восьмерк:8,девятк:9,десятк:10},NOUN='('+Object.keys(NOUNS).join('|')+')(?:[аеуи]|ой)';
const onScale=t=>!/ из /.test(t)?t:t.replace(new RegExp(B+'(?:на\\s+)?'+NOUN+'\\s+из\\s+'+N()+E,'g'),(m,w)=>'уровень '+NOUNS[w]).replace(new RegExp('('+SCALE+'\\s+'+N()+'|'+N()+'\\s+'+SCALE+')\\s+из\\s+'+N()+E,'g'),'$1');
/* «Жим ногами 7 из 7, 12 раз»: «7 из 7» у тренажёра похоже на деление, но слова «уровень» нет — бот спрашивает и до ответа ничего не пишет.
   Раньше отвечал «Не разобрал числа» или писал 7 кг (01.01.2027) */
function maybeLevel(t,ctx){
 if(ctx.pending||asks(t)||new RegExp(SCALE).test(t)||/(?:кг|кило|тяжело|легко|оценк|rpe|рпе|усили|\d\s*(?:x|х|×|\*)\s*\d)/.test(t))return null;
 const m=new RegExp(B+'(?:на\\s+)?('+N()+')\\s+из\\s+('+N()+')'+E+'(?!\\s*(?:подход|повтор|раз|трениров|упражнен|мин|км))').exec(t);if(!m||/(?:подход|повтор|раз)[а-я]*\s*$/.test(t.slice(0,m.index))&&!/\d\s*(?:подход|повтор|раз)[а-я]*\s*$/.test(t.slice(0,m.index)))return null;
 const a=num(m[1]),of=num(m[2]);if(!(a>=1&&a<=of&&of<=30&&Number.isInteger(a)))return null;
 const rest=(t.slice(0,m.index)+' , '+t.slice(m.index+m[0].length)).replace(/\s*,[\s,]*/g,', ').replace(/^[\s,]+|[\s,]+$/g,'');
 const r=inner(rest,ctx),id=r.kind==='record'&&(r.exerciseId||current(ctx)?.id),name=id&&(ctx.library.find(e=>e.id===id)||{}).name||'';
 if(!id||cardio(ctx,id)||!/^(?:machine|cable)|тренаж|блок/i.test(id+' '+name)&&!/тренаж[её]р/i.test(name)||!r.sets.length||r.sets.some(s=>!(s.reps>0))||bot.tokenize(bot.clean(rest)).filter(k=>k.n!=null).length>2)return null;
 if(!r.exerciseId&&!current(ctx))return null;
 const yes=t.slice(0,m.index)+'уровень '+a+t.slice(m.index+m[0].length);
 return either(a+' из '+of+' — это уровень на тренажёре?',['Да, уровень '+a,'да|ага|угу|да уровень(?: '+a+')?|уровень(?: '+a+')?|да это уровень|верно|конечно',yes],['Нет',LEAVE+'|не уровень|это не уровень','ничего не надо']);
}
/* поправка деления: «семёрки не было, было шесть», «нет, уровень 6» — в заметке, а не в повторах */
function relevel(t,ctx){
 if(ctx.pending||asks(t)||!last(current(ctx)))return null;
 const row=String(ctx.active?.notes||'').split('\n').at(-1),was=new RegExp('('+SCALE+') (\\d+)(?!.*'+SCALE+' \\d)').exec(row);if(!was||!row.startsWith((ctx.library.find(e=>e.id===current(ctx).id)||{}).name))return null;   // заметка о другом упражнении не трогается
 const from=+was[2],v='('+N()+'|'+NOUN+')',val=(a,b)=>b?NOUNS[b]:num(a),lead='^(?:(?:нет|ой|а|ну|там|это)[\\s,]+)*';
 let m=new RegExp('^(?:(?:нет|ой|точнее|вернее|а нет)[\\s,]+)+(?:(?:это|был[аои]?|там)\\s+)*(?:на\\s+)?'+SCALE+'\\s+(?:был[аои]?\\s+)?'+v+'[\\s.!]*$').exec(t),to=m&&val(m[1],m[2]);
 if(!m){m=new RegExp(lead+'(?:'+NOUN+'\\s+не\\s+было|не\\s+(?:на\\s+)?(?:'+NOUN+'|'+N()+'))[\\s,]+(?:(?:а|было|была|стояла?|на)\\s+)+'+v+'[\\s.!]*$').exec(t);if(!m||(m[1]||m[2])&&NOUNS[m[1]||m[2]]!==from||!m[1]&&!m[2]&&num((/не\s+(?:на\s+)?(\S+?)[\s,]/.exec(t)||[])[1])!==from)return null;to=val(m[3],m[4]);}
 return to>0&&to!==from?{kind:'s15_level',word:was[1],from,to}:null;
}
/* «Жим ногами, деление 5, 15 раз, потом деление 6, 12 раз» — два подхода одного упражнения, у каждого своё деление. Второй терялся (28.12.2026) */
function levels(t,ctx){
 if(ctx.pending||asks(t))return null;
 const parts=t.split(new RegExp('\\s*[,;]?\\s+(?:(?:потом|затем|дальше|и|а)\\s+)+(?=(?:на\\s+)?(?:'+SCALE+'\\s+'+N()+'|(?:'+nth+'|'+N()+')\\s+'+SCALE+')'+E+')'));
 if(parts.length<2||!new RegExp(SCALE).test(parts[0]))return null;
 const state={active:ctx.active?JSON.parse(JSON.stringify(ctx.active)):null,lastExerciseIndex:ctx.lastExerciseIndex,pending:null},list=[];
 for(const p of parts){
  const r=bot.parse(p,list.length?{...ctx,active:state.active,lastExerciseIndex:state.lastExerciseIndex,lastRecord:null}:ctx);
  if(r.kind!=='record'||r.ask||r.needs||r.next||r.later)return !list.length&&!named(p,{...ctx,active:null})&&!last(current(ctx))?say('Ничего не записал: упражнение не названо. Скажи, например, «жим ногами, деление 5, 15 раз, потом деление 6, 12 раз».','which'):null;
  if(!r.exerciseId&&!current(state))return null;
  list.push(r);bot.apply(state,r,ctx);
 }
 return {kind:'s15_both',list};
}
/* «Закончил тренировку 2 минуты назад», «тренировка была в 13:00, закончил в 13:40», а тренировка не идёт и сегодня её в журнале нет.
   Бот искал упражнение «закончил назад» или предлагал время прошлых тренировок (28.12.2026) */
const TRAINED=/(?<![а-я])(?:тренировк[а-я]*|(?:по|от)?тренировал(?:ся|ась)|(?:по|от)?занимал(?:ся|ась)|закончил[аи]? (?:тренироваться|заниматься))(?![а-я])/;
function ended(t,ctx){
 if(ctx.active||ctx.pending||asks(t)||!TRAINED.test(t)||/(?<![а-я])(?:(?:поза)?вчера[а-я]*|завтра[а-я]*|прошл[а-я]+|время|измени|исправь|поменяй|недел[а-я]*|понедельник|вторник|сред[уы]|четверг|пятниц[уы]|суббот[уы]|воскресенье|не|запиши|добавь|запланируй|поставь|перенеси|напомни|начни|буду|хочу)(?![а-я])/.test(t))return null;
 const ago=new RegExp(B+'(?:('+N()+'|пару)\\s+)?(минут[а-я]*|час[а-я]*|полчаса)\\s+назад'+E).exec(t),done=/(?<![а-я])(?:законч|заверш|окончил|от(?:трениров|занимал))/.test(t),clock=t.match(/(?<!\d)\d{1,2}[:.]\d\d(?!\d)/g)||[];
 if(!(done&&ago)&&!(clock.length===2))return null;
 const left=t.replace(TRAINED,' ').replace(/(?<![а-я])(?:законч|заверш|окончил|начал)[а-я]*/g,' ');
 if(named(left,{...ctx,active:null})||/(?:кг|кило|раз|подход|повтор|км|\d\s*(?:на|x|х|×)\s*\d)/.test(left))return null;
 if(!ctx.doneLately)return say('Тренировка не идёт, и сегодня её в журнале нет. Назови подходы, например «жим 60 на 10, присед 80 на 5», а потом время начала: «начал в 13:00».','none');
 if(!done||!ago||clock.length)return null;
 const n=ago[1]==='пару'?2:ago[1]?num(ago[1]):1,min=/^полчаса/.test(ago[2])?30:/^час/.test(ago[2])?n*60:n;return min>0&&min<720?{kind:'s15_ended',minutes:Math.round(min)}:null;
}
/* «Присед 80 на 5, колено болит, продолжать?» — «можно ли продолжать?»: подход терялся, а бот искал тренировку на паузе (28.12.2026) */
bot.goOn=text=>/\d/.test(text)?String(text).replace(/([,.;!]\s*)(?:а\s+|и\s+|мне\s+)?(?:продолжать|продолжить)(?:\s+(?:мне|дальше|тренировку|или\s+нет|или\s+хватит|или\s+закончить))*\s*\?\s*$/i,'$1можно ли продолжать?'):text;

/* ---------- 3. план, а не сделанное ---------- */
const FORMS=[['пожать|жать|выжать','жим'],['присесть|приседать|поприседать','присед'],['потянуть|тянуть|вытянуть','тяга'],['пробежать|бежать|бегать|побегать','бег'],['подтянуться|подтягиваться','подтягивания'],['отжаться|отжиматься','отжимания'],['проплыть|плавать|поплавать','плавание'],['пройти|ходить|походить','ходьба'],['постоять|стоять|простоять','']];
const WISH=/^(?:(?:а|ну|я|и|теперь|сейчас|дальше|потом|затем|сегодня|еще|следующ[а-я]+(?: подход[а-я]*| раз[а-я]*)?|в)[\s,]+)*(?:хочу|хотел[аи]? бы|хотелось бы|собираюсь|планирую|попробую|попытаюсь|намерен[а]?|думаю|буду|надо|нужно)(?: бы)?\s+/;
const NOTWISH=/^(?:(?:сейчас|еще|теперь|бы)\s+)*(?:запис|внес|добав|исправ|поправ|измен|поменя|замен|убра|удал|стере|отмен|посмотр|увид|узна|понят|понима|спрос|сказа|начат|законч|заверш|поставить (?:таймер|цель)|похуд|набра|сброс|скин|знать|цел)/;
const item=r=>{const s=r.sets[0]||{},n=r.sets.length;return {exerciseId:r.exerciseId,sets:n>1?n:null,reps:s.reps??null,weight:r.weightFromPast?null:s.weight??null,seconds:s.seconds??null,distance:s.distance??null,rest:null};};
const where=r=>({kind:'ask',question:'Тренировка сейчас не идёт. Куда добавить?',picks:[['Начать тренировку','начать тренировку'],['В программу','в программу']],pending:{field:'where',record:r}});
function wish(t,ctx){
 if(asks(t))return null;
 // «завтра собираюсь в зал»: ничего не ставится само
 const PLACE='в (?:зал|спортзал|бассейн|фитнес)|на (?:тренировку(?: (?:ног|спины|груди|рук|плеч))?|футбол|теннис|плавание|турники|ноги|спину|грудь|руки|плечи|пресс|кардио|пробежку|йогу)|тренироваться|потренироваться|заниматься|позаниматься';
 const go=new RegExp('^(?:(?:я|а|ну|и)\\s+)*(завтра|послезавтра)\\s+(?:я\\s+)?(?:собираюсь|планирую|хочу|пойду|иду|буду)\\s+(?:пойти\\s+|идти\\s+|сходить\\s+)?(?:'+PLACE+')(?:\\s+в\\s+\\S+(?:\\s+(?:утра|вечера|дня))?)?[\\s.!]*$').exec(t.replace(/^((?:(?:я|а|ну|и)\s+)*)(собираюсь|планирую|хочу|пойду|иду|буду)\s+(завтра|послезавтра)(?![а-я])/,'$1$3 $2'));
 if(go){const what=/бассейн|плавани/.test(t)?'плавание':/футбол/.test(t)?'футбол':/теннис/.test(t)?'теннис':/турник/.test(t)?'турники':/(?:^|\s)на (ноги|спину|грудь|руки|плечи|пресс|кардио|пробежку|йогу)(?![а-я])/.exec(t)?.[1]||'зал',at=/(?:зал|спортзал|бассейн|фитнес|тренировку|футбол|теннис|плавание|турники|ноги|спину|грудь|руки|плечи|пресс|кардио|пробежку|йогу|заниматься|тренироваться)\s+(в\s+.+?)[\s.!]*$/.exec(t);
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
/* чужой подход, день впереди, «вместо X сделал Y», рекорд словами (карта ситуаций, 23.12.2026): в сегодняшнюю тренировку идёт только своё и сделанное */
const KIN='(?:двоюродн[а-я]+\\s+)?(?:брат(?:ан|ишка)?|сестр(?:а|енка)|жена|муж|друг|друзья|подруг[аи]|подружка|парень|девушка|тренер(?:ша)?|инструктор|напарни(?:к|ца)|партнер(?:ша)?|сын(?:ок)?|доч(?:ь|ка|ура)|папа|отец|батя|мама|мать|дед(?:ушка)?|бабушка|дядя|тетя|коллега|сосед(?:ка)?|товарищ|приятель(?:ница)?|кореш|знаком(?:ый|ая)|ребенок|дети|ребята|пацаны|мужик|чувак|собака|пес|кто-то)';
const KINS='(?:(?:моего|моей|одного|одной|нашего|нашей)\\s+)?(?:двоюродн[а-я]+\\s+)?(?:брата|сестры|жены|мужа|друга|друзей|подруги|парня|девушки|тренера|инструктора|напарника|напарницы|партнера|сына|дочери|дочки|папы|отца|бати|мамы|матери|деда|дедушки|бабушки|дяди|тети|коллеги|соседа|соседки|товарища|приятеля|знакомого|знакомой|ребенка|детей|ребят|него|нее|них)';
const THEYDO='(?:[а-я]*(?:жал|жмет|жмут|присе[дл]|тяну[лт]|тягива|отжал|отжима|поднима|поднял|бежал|бега[лею]|ходи[лт]|гуля[лею]|ездил|ехал|плыл|плава[лею]|прыга|простоял|прошел|прошла|прошли|катал|качал|качает|толкн|толкает|показал|показыва|осилил)[а-я]*|с?делал[аи]?|делает|делают|взял[аи]?|берет)';
const digits=x=>bot.tokenize(bot.clean(x)).some(k=>k.n!=null)||/(?:^|\s)(?:минуту|час|полчаса|полторы минуты|полтора часа)(?:\s|$)/.test(x);
const alone=(x,ctx)=>named(x,{...ctx,active:null});
const recordOf=(x,ctx)=>{const r=inner(x,{...ctx,pending:null});return r.kind==='record'&&(r.exerciseId||ctx.active)||r.kind==='edit'&&r.replaced?r:null;};
function alien(t,ctx){
 t=t.replace(/((?:^|\s)(?:видел[аи]?|смотрел[аи]?|показал[аи]?))[\s,]+(?:как|что)\s/g,'$1 ');
 if(asks(t)||!digits(t))return null;
 const HE=new RegExp('^(?:(?:а|ну|и|вот|сегодня|вчера|там|тут|рядом|кстати|смотрел[аи]?|видел[аи]?|как|что|в зале|мой|моя|мои|наш|наша|один|одна)[\\s,]+)*(?:'+KIN+'(?:\\s+[а-я]+){0,2}?\\s+'+THEYDO+'|(?:он|она|они)\\s+(?:уже\\s+|вчера\\s+|сегодня\\s+)?'+THEYDO+')'+E),HIS=new RegExp('^(?:(?:а|ну|и|вот|сегодня|вчера|там|тут|кстати)[\\s,]+)*у\\s+'+KINS+'\\s+(?!(?:в|во|на|дома|под|за)\\s)');
 const other=x=>(HE.test(x)||HIS.test(x)&&!!alone(x,ctx))&&!/(?:^|\s)(?:я|мы|мне|меня|мной|нами|нас|вместе)(?:\s|$)/.test(x);
 const parts=t.split(/[,;](?!\d)\s*|\.\s+|\s+(?:а|но|и|зато)\s+(?=(?:я|мы|мой|мои|у меня)\s)/).map(x=>x.trim()).filter(Boolean),i=parts.findIndex(other);
 if(i<0)return null;
 const mine=/^(?:(?:а|и|но|зато|сам|сама)\s+)*(?:я|мы|у меня|мой|мои|сам|сама)\s+/,own=parts.filter((x,j)=>j<i||j>i&&!other(x)&&(mine.test(x)||digits(x)&&alone(x,ctx))).map(x=>x.replace(mine,''));
 if(own.length&&digits(own.join(', '))){   // «брат пожал 120, а я 100 на 5» — свой подход записан
  const unit=new RegExp('(?:'+N()+')\\s*(километр[а-я]*|км|метр[а-я]*|минут[а-я]*|секунд[а-я]*|раз[а-я]*)'+E).exec(parts[i])?.[1];   // «муж пробежал 5 километров, я 3» — километра
  let x=own.join(', ');if(unit&&new RegExp('^(?:только |всего |уже )?(?:'+N()+')$').test(x))x+=' '+unit;
  const id=alone(x,ctx)?null:alone(parts[i],ctx),r=recordOf((id?nameOf(ctx,id)+' ':'')+x,ctx);if(r)return r;
 }
 if(!digits(parts[i])&&(!alone(parts[i],ctx)||own.length))return null;
 skipped={why:'alien',text:parts[i].replace(new RegExp('^.*?(?<![а-я])(?:у\\s+'+KINS+'|'+KIN+'|он|она|они)'+E+'\\s*'),'')};
 return say('Это не твой подход, в тренировку не записал.','alien');
}
/* план и сделанное в одной фразе: «тренер сказал жать 80 на 8, я сделал 7», «по плану присед 100 на 5, сделал 90 на 5» — в записи только сделанное (карта ситуаций 221) */
const COACH='(?:(?:мой|наш)\\s+)?(?:тренер(?:ша)?|инструктор|напарник|программа|приложение|план)\\s+(?:мне\\s+)?(?:(?:сказал|дал|велел|просил|попросил|поставил|назначил|написал|расписал|говорил|задал|советовал|посоветовал)[аи]?|говорит)(?:\\s+(?:мне|сделать|делать|выполнить|надо|нужно|чтобы|что))*|(?:у\\s+меня\\s+)?(?:по|в)\\s+(?:плану|плане|программе|расписанию|заданию)(?:\\s+(?:у меня|был[аои]?|стоял[аои]?|стоит|надо|нужно|сегодня|сделать))*|(?:хотел[аи]?|планировал[аи]?|думал[аи]?|рассчитывал[аи]?|собирал(?:ся|ась|ись))(?:\\s+(?:сделать|на))*|(?:надо|нужно)\\s+было(?:\\s+сделать)?|(?:цель|задание|план)(?:\\s+был[аои]?)?';
const GOT='с?делал[аи]?|выполнил[аи]?|пожал[аи]?|выжал[аи]?|жал[аи]?|присел[аи]?|приседал[аи]?|потянул[аи]?|вытянул[аи]?|тянул[аи]?|поднял[аи]?|осилил[аи]?|смог(?:ла|ли)?|взял[аи]?|пробежал[аи]?|бежал[аи]?|прош(?:ел|ла|ли)|проплыл[аи]?|проехал[аи]?|простоял[аи]?|постоял[аи]?|продержал(?:ся|ась)|подтянул(?:ся|ась)|отжал(?:ся|ась)|получил(?:ось|ся|ась|ись)|вышло|вышел|сделан[аоы]?';
const GOTAS=[['(?:по|вы)?жал','жим'],['присе|приседал','присед'],['(?:по|вы)?тянул','тяга'],['(?:про)?бежал','бег'],['прош','ходьба'],['проплыл','плавание'],['подтянул','подтягивания'],['отжал','отжимания']];
function planned(t,ctx){
 if(asks(t))return null;
 const m=new RegExp('^(?:(?:а|ну|и|вот|сегодня|кстати|сначала|я)\\s+)*(?:'+COACH+')[\\s:—–-]+(\\S.*?)\\s*[,;.—–]\\s+(?:(?:а|но|и|однако|зато|в итоге|по факту|реально|на деле|сам|сама|сегодня|сейчас|только|всего|я|мы|уже)[\\s,]+)*('+GOT+')(?:[\\s,:]+(.*))?$').exec(t);
 if(!m){   // «по программе присед 100 на 5, не сделал»
  const no=new RegExp('^(?:(?:а|ну|и|вот|сегодня|кстати|сначала|я)\\s+)*(?:'+COACH+')[\\s:—–-]+(\\S.*?)\\s*[,;.—–]?\\s+(?:(?:а|но|и|однако|я)\\s+)*не\\s+(?:'+GOT+'|успел[аи]?)[\\s.!]*$').exec(t);
  const off=no||/^(.*\d(?:\s*(?:кг|кило\S*|раза?|повтор\S*|подход\S*|секунд\S*|минут\S*|км|метр\S*))?)\s*[,;.—–]?\s+(?:(?:а|но|и|однако|я)\s+)*не\s+(?:с?делал[аи]?|успел[аи]?|стал[аи]?)[\s.!]*$/.exec(t);
  if(off)return digits(off[1])?say('Не записываю, пока не сделано. Сделаешь — скажи, и запишу.','wish'):null;
  const by=/^(?:(?:а|ну|и|вот|сегодня)\s+)*(?:по|в)\s+(?:плану|плане|программе)[\s:—–-]+(\S.*,\s.*)$/.exec(t),r=by&&digits(by[1])?inner(by[1],{...ctx,pending:null}):null;   // «по плану присед 100 на 5, жим 80 на 8» — оба упражнения
  return r?.kind==='record'&&chain(r).length>1?r:null;
 }
 if(!digits(m[1]))return null;
 const want=noun(m[1].replace(re(LATER,'g'),' ')),bare={...ctx,active:null,history:{}},own=recordOf(want,bare),p=own?.exerciseId?own:recordOf('жим лежа '+want,bare),s=p?.sets?.[0]||{},many=p?.sets?.length||1;
 const d=TIDY((m[3]||'').replace(/^(?:(?:только|всего|лишь|аж|целых|уже)\s+)+/,'')),as=GOTAS.find(([w])=>new RegExp('^(?:'+w+')').test(m[2]))?.[1],lead=alone(d,ctx)?'':own?.exerciseId?nameOf(ctx,own.exerciseId)+' ':as?as+' ':'';
 const only=new RegExp('^(?:'+N()+')$').test(d)||/^(?:полторы|полтора)$/.test(d)?(num(d)||1.5):null,of=n=>s.weight>0?show(s.weight)+' на '+n:n+' раз';
 let x=lead+d;
 if(!d||/^(?:(?:все|полностью|целиком|как|так|и|это|его|ее|по плану|сказал[аи]?|надо|нужно|просил[аи]?|положено)(?:\s+|$))+$/.test(d))x=want;                                    // «тренер дал присед 100 на 5, сделал»
 else if(only!=null&&p){
  const unit=/(?<![а-я])(километр[а-я]*|км|метр[а-я]*|минут[а-я]*|мин|секунд[а-я]*|сек|час[а-я]*)(?![а-я])/.exec(want)?.[1];
  if(!s.reps&&unit)x=lead+d+' '+unit;                                                              // «по программе бег 5 км, пробежал 3»
  else if(many>1&&only<=many)x=lead+only+' подход'+(only>1?'а ':' ')+(s.weight>0?show(s.weight)+' на '+s.reps:'по '+s.reps);   // «5 подходов 100 на 5, сделал 4»
  else x=lead+(s.weight>0&&Math.abs(only-s.weight)<Math.abs(only-s.reps)?show(only)+' на '+s.reps:of(only));
 }else if(p&&s.reps&&new RegExp('^(?:'+N()+')\\s*(?:раз[а]?|повтор[а-я]*)$').test(d))x=lead+of(num(d.replace(/\s*[а-я]+$/,'')));
 const r=inner(x,{...ctx,pending:null});return r.kind==='record'||r.kind==='ask'?r:null;
}
/* «с братом жали 100 на 5» — свой подход тоже сделан */
const KINI='(?:(?:моим|моей|своим|своей|одним|одной|нашим|нашей|моими|двоюродн[а-я]+)\\s+)*(?:брат(?:ом|аном|ишкой)|сестрой|женой|мужем|другом|друзьями|подруг(?:ой|ами)|подружкой|парнем|девушкой|тренером|инструктором|напарни(?:ком|цей|ками)|партнер(?:ом|шей)|сыном|дочкой|дочерью|папой|отцом|батей|мамой|матерью|дедом|дедушкой|бабушкой|дядей|тетей|коллег(?:ой|ами)|сосед(?:ом|кой)|товарищем|приятел(?:ем|ями|ьницей)|корешем|знаком(?:ым|ой|ыми)|ребенком|детьми|ребятами|пацанами|мужиками|ним|ней|ними)';
function together(t,ctx){
 if(asks(t)||!digits(t))return null;
 const x=TIDY(t.replace(new RegExp(B+'(?:вместе\\s+)?со?\\s+'+KINI+'(?:\\s+вместе)?'+E),' ').replace(/^(?:(?:мы|вдвоем|вместе)\s+)+/,''));if(x===TIDY(t))return null;
 const r=bot.parse(x,{...ctx,pending:null});return r.kind==='record'&&r.exerciseId||r.kind==='s12_past'?r:null;
}
/* «брат пожал 120» — «это я пожал»; «завтра жим 80 на 8» — «нет, это сегодня»; «раньше приседал 140 на 3» — «запиши всё равно», «вчера»: то, что не записано прошлой фразой */
let skipped=null;
function taken(t,ctx,left){
 if(!left)return null;
 const x=t.replace(/[\s.!]+$/,'').replace(/^(?:(?:нет|не|да|ой|а|ну|вообще-то|точнее)[\s,]+)+(?=\S)/,''),put=p=>{const r=inner(p,{...ctx,pending:null});return /^(?:record|s12_past)$/.test(r.kind)||r.kind==='ask'&&r.pending?r:null;};
 if(left.why==='alien')return new RegExp('^(?:(?:это|же|был[аои]?)\\s+)*(?:я(?:\\s+(?:сам|сама|это|'+GOT+'))*|(?:и\\s+)?(?:я\\s+)?(?:тоже|так же|столько же)(?:\\s+я)?|и\\s+я|(?:мой|мои|мое)(?:\\s+(?:подход|подходы|вес|результат|рекорд))?)$').test(x)?put(left.text):null;
 if(left.why==='ahead')return /^(?:(?:это|я|уже|не завтра,? а|было)\s+)*(?:сегодня|сейчас|сделал[аи]?|сделано|выполнил[аи]?|готово)(?:\s+(?:сделал[аи]?|уже|было|это))*$/.test(x)?put(left.text):null;
 const day=new RegExp('^(?:(?:это|был[аои]?|за|запиши|на)\\s+)*((?:поза)?вчера|сегодня|(?:(?:в|во)\\s+)?(?:прошл[а-я]+\\s+)?(?:'+WDAY+')|\\d{1,2}(?:-?(?:е|го|ое|ого))?\\s+(?:'+MONTH+'))(?:\\s+(?:был[аои]?|запиши))*$').exec(x)?.[1];
 if(day)return day==='сегодня'?put(left.text):put((new RegExp('^(?:прошл[а-я]+\\s+)?(?:'+WDAY+')').test(day)?'в ':'')+day+(DID.test(left.text)?' ':' делал ')+left.text);
 if(!/^(?:(?:все равно|все же|все-таки|просто|давай|и|это|его|пожалуйста)\s+)*(?:запиши|записать|запишем|добавь|внеси)(?:\s+(?:все равно|все-таки|это|его|пожалуйста|давай|туда))*$/.test(x))return null;
 skipped=left;return either('За какой день записать?',['Сегодня','сегодня|за сегодня|на сегодня','сегодня '+left.text],['Вчера','вчера|за вчера|на вчера','вчера '+left.text]);
}
const LATER='послезавтра|завтра|на\\s+(?:следующей|будущей)\\s+(?:неделе|тренировке)|в\\s+следующ(?:ий\\s+раз|ем\\s+месяце)|через\\s+(?:(?:пару|два|три|четыре|пять|шесть|\\d+)\\s+)?(?:день|дня|дней|неделю|недели|недель|месяц|месяца)',ONDAY='(?:в|во)\\s+(?:(?:этот|эту|ближайш[а-я]+|следующ[а-я]+)\\s+)?(понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье)';
const SHALL='буду|будет|собираюсь|планирую|хочу|пойду|побегу|пробегу|пожму|присяду|поплыву|проплыву|сделаю|надо|нужно';
const ISHALL=[['пожму|выжму','жим'],['присяду','присед'],['пробегу|побегу','бег'],['подтянусь','подтягивания'],['отожмусь','отжимания'],['проплыву|поплыву','плавание'],['пройду','ходьба'],['потяну|вытяну','тяга']];
const noun=x=>{x=x.replace(new RegExp('^(?:(?:я|а|ну|и|тоже|еще|на|'+SHALL.replace(/\|(?:побегу|пробегу|пожму|присяду|поплыву|проплыву)/g,'')+'|сделать|поставить)\\s+)+'),'');for(const [f,to] of [...FORMS,...ISHALL])x=x.replace(new RegExp('^(?:'+f+')'+E),to);return TIDY(x);};
const LATERSAY=say('Это на будущее, в тренировку не записал. Сделаешь — скажи, и запишу.','ahead');
/* вопрос с двумя ответами: yes и no — [слова ответа, фраза]. «Да», «план», «сделано» работают как кнопки; сказано другое — вопрос снят, фраза разбирается как новая */
const either=(question,yes,no)=>({kind:'ask',question,picks:[[yes[0],yes[2]],[no[0],no[2]]],pending:{field:'either',yes:[yes[1],yes[2]],no:[no[1],no[2]]}});
function chosen(t,ctx,text){
 const p=ctx.pending;if(p?.field!=='either')return null;
 const c={...ctx,pending:null},x=t.replace(/[\s.!]+$/,'').replace(/^(?:(?:ну|а|это|да|нет)[\s,]+)+(?=\S)/,''),is=words=>[t.replace(/[\s.!]+$/,''),x].some(y=>new RegExp('^(?:'+words+')$').test(y));
 return is(p.yes[0])?bot.parse(p.yes[1],c):is(p.no[0])?bot.parse(p.no[1],c):is(LEAVE)?bot.parse('ничего не надо',c):bot.parse(text,c);
}
const PUTIT='да|ага|угу|давай|хорошо|ок|окей|поставь|поставить|ставь|запланируй|в расписание',LEAVE='нет|не надо|не нужно|не ставь|не стоит|ничего|потом|отмена|отбой';
const toPlan=when=>either('Это на '+when+', в тренировку не записал. Поставить тренировку в расписание?',['Поставить',PUTIT,'запланируй тренировку на '+when],['Не надо',LEAVE,'ничего не надо']);
/* «в пятницу жим 80 на 8» — без «жал» и «буду» непонятно, о прошлой пятнице речь или о следующей: один вопрос, в сегодня не пишется */
function which(day,x,ctx){
 const r=recordOf(x,{...ctx,active:null,history:{}}),on=(day==='вторник'?'во ':'в ')+day;
 return r?.exerciseId&&r.sets?.length?either('Это уже сделано или план?',['Сделано '+on,'(?:уже )?(?:сделано|сделал[аи]?|делал[аи]?|был[аои]?)|уже|да(?: сделано)?|прошл[а-я]+|в прошл[а-я]+(?: [а-я]+)?',on+' делал '+x],['План на '+day,'план|в плане|планирую|запланируй|буду|следующ[а-я]+|в следующ[а-я]+(?: [а-я]+)?|на будущее','запланируй тренировку на '+day]):null;
}
/* день назван, а глагола нет: «20 декабря бег 5 км», «жим 80 на 8 в прошлую пятницу», «три дня назад присед 100 на 5» — писалось в сегодня, а «20 декабря» становилось двадцатью минутами.
   День в прошлом — запись за него, впереди — план, а «в пятницу» без «прошлую» — вопрос */
const MONS=['январ','феврал','март','апрел','ма','июн','июл','август','сентябр','октябр','ноябр','декабр'],OFMON=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
const NTHDAY=['перв','втор','треть','четверт','пят','шест','седьм','восьм','девят','десят','одиннадцат','двенадцат','тринадцат','четырнадцат','пятнадцат','шестнадцат','семнадцат','восемнадцат','девятнадцат','двадцат'];
const dayWords=t=>t.replace(new RegExp(B+'(?:(двадцать|тридцать)\\s+)?('+NTHDAY.join('|')+'|тридцат)(?:ого|его|ое|ье)(?=\\s+(?:'+MONTH+'|числа)'+E+')','g'),(m,a,b)=>String((a?a==='двадцать'?20:30:0)+(b==='тридцат'?30:NTHDAY.indexOf(b)+1)));
const WDAY='понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье';
/* «в пятницу жал 80 на 8, в субботу присед 100 на 5» — два дня, две записи: оба подхода шли в первый день, а «21 декабря» становилось двадцать одним повтором */
function manyDays(t,ctx){
 if(asks(t)||!digits(t))return null;
 const D='(?:(?:в|во)\\s+(?:прошл[а-я]+\\s+)?(?:'+WDAY+')|\\d{1,2}(?:-?(?:е|го|ое|ого))?\\s+(?:'+MONTH+')|(?:поза)?вчера|сегодня)'+E,now=p=>/^(?:(?:и|а|ну)\s+)*сегодня/.test(p);
 const parts=t.split(new RegExp('\\s*[,;.]\\s+(?:(?:а|и|потом|затем)\\s+)*(?='+D+')|\\s+(?:а|и)\\s+(?='+D+'\\s+\\S+\\s+\\S)')),at=new RegExp('^(?:(?:и|а|ну)\\s+)*'+D);
 if(parts.length<2||parts.length>7||parts.every(now)||!parts.every(p=>at.test(p)&&(digits(p.replace(at,' '))||/\sминут[ау](?=\s|$)/.test(p))))return null;
 let id=current(ctx)?.id||null;const verb=DID.test(parts[0]),list=parts.map(p=>{
  if(!now(p)){   // «позавчера жал 70 на 10, вчера 75 на 8»: упражнение названо один раз
   const own=id&&!alone(TIDY(p.replace(at,' ')),ctx)?' '+nameOf(ctx,id).toLowerCase():'',r=bot.parse(p.replace(at,x=>x+(verb&&!DID.test(p)?' делал':'')+own),{...ctx,pending:null});id=r.record?.exerciseId||id;return r;
  }
  const x=TIDY(p.replace(at,' '));if(new RegExp(B+'(?:'+SHALL+'|хотел[аи]?|попробую|попытаюсь)'+E).test(x))return LATERSAY;   // «…, а сегодня хочу 105»
  return recordOf((id&&!alone(x,ctx)?nameOf(ctx,id)+' ':'')+x,ctx);});             // «вчера жим 80 на 8, сегодня 85 на 6»
 return list.every(r=>r===LATERSAY||r?.kind==='s12_past'||r?.kind==='record'&&r.exerciseId)?{kind:'s15_both',list}:null;
}
const DAYMS=864e5,isoDay=x=>new Date(x).toISOString().slice(0,10),nowDay=ctx=>Date.parse((ctx.today||isoDay(Date.now()-new Date().getTimezoneOffset()*6e4))+'T00:00:00Z'),onDate=x=>new Date(x).getUTCDate()+' '+OFMON[new Date(x).getUTCMonth()];
/* «что я делал три дня назад» — день числом: дальше его понимают прежние правила */
const agoDay=(t,ctx)=>asks(t)?t.replace(new RegExp(B+'(?:('+N()+'|пару)\\s+)?(?:день|дня|дней)\\s+назад'+E),(all,n)=>{const k=n?num(n):1;return k>0&&k%1===0&&k<100?onDate(nowDay(ctx)-k*DAYMS):all;}):t;
function dated(t,ctx){
 if(asks(t)||!digits(t)||/(?:^|\s)(?:сегодня|сейчас|теперь|вчера|позавчера)(?:\s|,|$)|(?:^|\s)(?:запланир|постав|перенес|покаж|откр|удал|убер|исправ|измен|поправ|сотр|расписан|программ|рекорд)/.test(t))return null;
 const WD=WDAY,day='(?:(?:в|во)\\s+((?:прошл[а-я]+|эт(?:от|у)|ближайш[а-я]+|следующ[а-я]+|будущ[а-я]+)\\s+)?('+WD+')|(?:за\\s+)?(\\d{1,2})(?:-?(?:е|го|ое|ого))?\\s+(?:('+MONTH+')|числа)|(\\d{1,2})[./](0?[1-9]|1[0-2])(?=\\s+[а-я]{3})|(?:('+N()+')\\s+)?(день|дня|дней|суток|неделю|недели|недель)\\s+назад)';
 let m=new RegExp('^(?:(?:и|а|ну|еще|запиши|добавь|отметь)\\s+)*'+day+'[\\s,:—–-]+(.+)$').exec(t),x;
 if(m)x=m[9];else{m=new RegExp('^(.+?)[\\s,]+'+day+'$').exec(t);if(!m)return null;x=m[1];m=[m[0],...m.slice(2)];}
 const [,late,wd,num1,mon,num2,mon2,many,unit]=m;
 if(!digits(x)||new RegExp(B+'(?:'+LATER+'|'+SHALL+')'+E).test(x))return null;
 x=TIDY(x.replace(/^(?:(?:я|был[аои]?|сделан[аоы]?|у меня)\s+)+/,''));
 const done=DID.test(x),put=on=>{const r=inner(on+(done?' ':' делал ')+x,{...ctx,pending:null});return r.kind==='s12_past'?r:null;};
 if(!done&&!recordOf(x,{...ctx,active:null,history:{}})?.exerciseId)return null;
 if(new RegExp('^и\\s+(?:в\\s+|во\\s+)?(?:'+WD+')'+E).test(x))return say('В сегодняшнюю тренировку не записал. Чтобы добавить за другой день, назови его: «вчера '+x.replace(/^и\s+(?:(?:в|во)\s+)?\S+\s+/,'')+'».','whichday');
 if(wd)return /^прошл/.test(late||'')||done?put((wd==='вторник'?'во ':'в ')+wd):/^(?:следующ|будущ|ближайш)/.test(late||'')?toPlan(wd):which(wd,x,ctx);
 const now=nowDay(ctx),Y=new Date(now).getUTCFullYear(),M=new Date(now).getUTCMonth();let at=null;
 if(unit){const k=many?num(many):1;if(!(k>0)||k%1)return null;at=now-k*(/^недел/.test(unit)?7:1)*DAYMS;}
 else{
  const d=+(num1||num2),mo=mon?MONS.findIndex((w,i)=>i===4?/^ма[яй]$/.test(mon):mon.startsWith(w)):mon2?mon2-1:null;if(!d||d>31||mo===-1)return null;
  const all=(mo==null?[M-1,M,M+1].map(k=>Date.UTC(Y,k,d)):[Y-1,Y,Y+1].map(k=>Date.UTC(k,mo,d))).filter(k=>new Date(k).getUTCDate()===d);
  const was=Math.max(...all.filter(k=>k<=now)),will=Math.min(...all.filter(k=>k>now));at=!done&&will-now<=60*DAYMS&&will-now<now-was?will:was;if(!isFinite(at))return null;
 }
 const on=unit&&at===now-DAYMS?'вчера':unit&&at===now-2*DAYMS?'позавчера':onDate(at);
 return at>now?toPlan(on):at===now?recordOf(x,ctx):put(on);
}
function ahead(t,ctx){
 if(asks(t)||ctx.pending||!digits(t))return null;
 /* «мечтаю подтянуться 20 раз», «в планах бег 10 километров» */
 const dream=/^(?:(?:я|а|ну|и|у меня|моя|мои|когда-нибудь)\s+)*(?:мечтаю|мечта|в планах|планы|когда-нибудь)[\s,:—–-]+(.+)$/.exec(t);
 if(dream)return recordOf(noun(dream[1]),{...ctx,active:null,history:{}})?.exerciseId?LATERSAY:null;
 const put=/^(?:(?:и|а|ну|пожалуйста)\s+)*(?:запланируй|запланировать|поставь|внеси|добавь)\s+/.exec(t),m=re(LATER).exec(t)||new RegExp(B+ONDAY+(put?E:'(?=\\s+(?:я\\s+)?(?:'+SHALL+')'+E+')')).exec(t);if(!m)return null;
 const when=/завтра/.test(m[0])?m[0]:m[1]||null;
 if(put){   // «запланируй бег 5 километров на завтра»: в расписание, а не в сделанное
  if(!when)return null;
  const r=recordOf(noun(t.replace(put[0],'').replace(new RegExp('(?:на\\s+)?'+m[0]),' ').trim()),{...ctx,active:null,history:{}});if(!r?.exerciseId||r.next)return null;
  const day=inner('запланируй '+nameOf(ctx,r.exerciseId).toLowerCase()+' на '+when,{...ctx,pending:null});return day.kind==='s13_planDay'?{...day,items:[{...day.items[0],...(({sets,reps,weight,seconds})=>({sets,reps,weight,seconds}))(item(r))}]}:null;
 }
 const cut=Math.max(...[...t.slice(0,m.index).matchAll(/[,;](?!\d)\s*|\.\s+|\s+(?:а|но|и)\s+/g)].map(x=>x.index+x[0].length),0),before=TIDY(t.slice(0,cut).replace(/\s+(?:а|но|и)\s*$/,'')),x=noun(TIDY(t.slice(cut).replace(m[0],' ')));
 if(before&&digits(before)&&!digits(x))return null;                                             // «жим 80 на 8, завтра отдыхаю»
 const r=recordOf(x,{...ctx,active:null,history:{}});if(!r)return null;
 if(before&&digits(before)){const now=recordOf(before,ctx);if(!now)return null;now.also='План на будущее не записал.';return now;}   // «жим 80 на 8, завтра бег 5 километров»
 skipped={why:'ahead',text:x};return when?toPlan(when):LATERSAY;
}
const DIDIT='я|с?делал[аи]?|выполнил[аи]?|был[аои]?|взял[аи]?|поставил[аи]?|сегодня|пошел|пошла|решил[аи]?|сделать';
function instead(t,ctx){
 if(asks(t)||!digits(t))return null;
 const own=(a,b)=>{b=b.replace(new RegExp('^(?:(?:'+DIDIT+')\\s+)+'),'');const x=!/\d/.test(a)&&digits(b)&&alone(a,ctx),y=x&&alone(b,ctx);return y&&y!==x?recordOf(b,ctx):null;};
 let m=/^(?:(?:а|ну|и|сегодня|я|сделал[аи]?)\s+)*вместо\s+(.+)$/.exec(t);
 if(m){const w=m[1].split(/\s+/),v=w.findIndex(x=>new RegExp('^(?:'+DIDIT+')$').test(x.replace(/,$/,'')));let k=v>0?v:1;while(v<=0&&/^(?:лежа|стоя|сидя|штанг[а-я]*|гантел[а-я]*|в|на|со?|узк[а-я]*|широк[а-я]*|хват[а-я]*|блок[а-я]*|ногами|тренажер[а-я]*|смит[а-я]*|машин[а-я]*)$/.test(w[k]||''))k++;return own(w.slice(0,k).join(' ').replace(/,$/,''),w.slice(k).join(' '));}
 m=/^(?:(?:а|ну|но|сегодня)\s+)*([^,.;\d]{3,40}?)\s+(?:сегодня\s+)?(?:не\s+(?:с?делал[аи]?|стал[аи]?(?:\s+делать)?|пошел|пошла|пошло|пошли|получил(?:ся|ась|ось|ись)|смог(?:ла|ли)?|успел[аи]?|захотел[аи]?|шел|шла|шло|шли)|пропустил[аи]?)\s*[,.;—–-]*\s+(?:(?:а|но|и|зато|поэтому|только|просто|вместо\s+(?:него|нее|этого|них)|в итоге|тогда)[\s,]+)*(.+)$/.exec(t);
 return m?own(m[1],m[2]):null;
}
/* «перед жимом пробежал 2 км», «после жима отжимания 3 по 15», «сделал планку после приседа»: названное после «перед» и «после» говорит, когда это было; записывается остальное (24.12.2026) */
const LEDBY=re('добавь|добавить|поставь|поставить|вставь|вставить|перенеси|переставь|убери|убрать|удали|замени|поменяй|начни|начнем|запусти|напомни|включи|отдых[а-я]*|отдохн[а-я]*|отдыхал[аи]?|перерыв[а-я]*|пауз[а-я]*|передышк[а-я]*|таймер[а-я]*');
const KINDOF=/^(?:лежа|стоя|сидя|тяг(?:и|ой|е)|штанг[а-я]*|гантел[а-я]*|гир(?:и|ей|ь|ями)|в|на|со?|к|из-за|узк[а-я]*|широк[а-я]*|обратн[а-я]*|хват[а-я]*|верхн[а-я]*|нижн[а-я]*|горизонтальн[а-я]*|наклонн[а-я]*|блок[а-я]*|скамь[а-я]*|груди|поясу|бицепс|трицепс|плеч[а-я]*|ногами|ног|спине|тренажер[а-я]*|смит[а-я]*|машин[а-я]*|турник[а-я]*|брус[а-я]*|пола)$/;
function beside(t,ctx){
 if(asks(t)||ctx.pending||LEDBY.test(t))return null;
 const m=/(?:^|[\s,])(?:перед|после|до(?=\s+(?:жима|присед|становой|тяги|бега|пробежки|подтягиваний|отжиманий|планки|выпадов)))\s+([а-я].*)$/.exec(t);if(!m)return null;
 const w=m[1].split(' '),bare=x=>x.replace(/[,;]+$/,'');if(!alone(bare(w[0]),ctx))return null;
 let k=1;while(k<w.length&&!/[,;]$/.test(w[k-1])&&KINDOF.test(bare(w[k])))k++;
 const said=w.slice(k).join(' '),before=t.slice(0,m.index),two=new RegExp('^(?:'+N()+'|на|по|х|x|кг|кило[а-я]*|км|километр[а-я]*|метр[а-я]*|минут[а-я]*|раз[а]?|подход[а-я]*|\\s)+').exec(said);
 if(two&&!before.trim()&&digits(two[0])&&digits(said.slice(two[0].length)))return null;                     // «после жима 60 на 10 отжимания 20» — два подхода
 const rest=TIDY(before+' '+said).replace(/^(?:(?:а|ну|и|я|сегодня|еще)\s+)+/,'');
 if(digits(rest)&&!alone(rest,ctx)&&/(?<![а-я])тяг/.test(before))return bot.parse(rest,ctx);                     // «тяга к поясу после жима 50 на 10»
 if(!rest||!alone(rest,ctx)&&!/(?<![а-я])(?:размин|размял|замин|растя[жн]|потянул|выпил|съел|поел|перекус)/.test(rest))return null;   // «после жима 60 на 10» — сам жим, «после приседа растёт спина» — не запись
 if(/размин|размял/.test(rest)&&/\d\s*(?:кг|кило|на|х|x)\s*\d/.test(rest))return null;                   // «перед жимом разминка 40 на 10» — разминочный подход жима
 return bot.parse(rest,ctx);
}
/* Час на часах, как его говорят, → цифрами (24.12.2026): «в полвосьмого вечера» — «в 19:30», «без двадцати восемь» — «в 7:40», «в двадцать минут восьмого» — «в 7:20»,
   «в девять ноль пять» — «в 9:05», «в 19 30» — «в 19:30». Дальше его понимают те же правила, что и «в 7:40». «Час с четвертью» — час 15 минут. */
const HR='(?:двадцат[ьи](?:\\s+(?:один|одного|два|двух|три|трех))?|(?:один|две|три|четыр|пят|шест|сем|восем|девят)надцат[ьи]|часу?|два|двух|двум|три|тре[хм]|четыре|четыре[хм]|пят[ьи]|шест[ьи]|сем[ьи]|восемь|восьми|девят[ьи]|десят[ьи]|\\d{1,2})';
const MON='январ[яь]|феврал[яь]|марта?|апрел[яь]|ма[яй]|июн[яь]|июл[яь]|августа?|сентябр[яь]|октябр[яь]|ноябр[яь]|декабр[яь]';
const MN='(?:пять|десять|пятнадцать|(?:двадцать|тридцать|сорок|пятьдесят)(?:\\s+пять)?|\\d{1,2})',OCLOCK='(?:\\s+(утра|дня|вечера|ночи)(?![а-я]))?',HOURNTH=['перв','втор','трет','четверт','пят','шест','седьм','восьм','девят','десят','одиннадцат','двенадцат'];
const NTHHR='((?:'+HOURNTH.join('|')+')ь?(?:ого|его))(?![а-я])(?!\\s+(?:подход|раз|круг|упражн|сет|повтор|этап|дня|числ|'+MON+'))';
const NOUNIT='(?![\\dа-я]|[.,:]\\d|\\s*(?:%|[xх×*]\\s*\\d|на\\s+\\d|(?:кг|г|км|м|л|мин|сек|с|'+MON+')(?![а-я])|(?:кило|метр|минут|секунд|раз|подход|повтор|сет|сери|круг|заход|процент|этаж|уров|градус|шаг)))',NOPLURAL='(?!\\s+[а-я]+(?:ий|ов)(?![а-я]))';
const hourOf=x=>/^час/.test(x)?1:num(x),dayHour=(h,part)=>/дня|вечера/.test(part||'')&&h<12||/ночи/.test(part||'')&&h>8&&h<12?h+12:/ночи|утра/.test(part||'')&&h===12?0:h,dial=(at,h,m,part)=>(at||'в')+' '+dayHour(h,part)+':'+String(m).padStart(2,'0');
function onDial(t){
 if(/заметк/.test(t))return t;
 const AT=B+'(?:(в|во|к|ко|около|до|с|со|от|по|после)\\s+)?',IN=B+'(в|к|около)\\s+',nth=w=>HOURNTH.findIndex(x=>w.startsWith(x))||12,g=(x,f)=>{t=t.replace(new RegExp(x,'g'),f);};
 g(B+'(час|(?:два|три|четыре|\\d)\\s+часа)\\s+с\\s+(четвертью|половиной)'+E,(m,a,b)=>a+(b[0]==='ч'?' 15 минут':' 30 минут'));
 g(AT+'без\\s+(пяти|десяти|пятнадцати|четверти|двадцати(?:\\s+пяти)?|5|10|15|20|25)(?:\\s+минут)?\\s+('+HR+')'+OCLOCK+NOUNIT,(m,at,less,h,part)=>{h=hourOf(h);less=less==='четверти'?15:num(less);return h>0&&h<=24&&less?dial(at,h-1||12,60-less,part):m;});
 g('(?<!(?:^|\\s)за\\s)'+AT+'(?:('+MN+')\\s+минут[уы]?|(четверть))\\s+'+NTHHR+OCLOCK,(m,at,min,quarter,h,part)=>{min=quarter?15:num(min);return min<60?dial(at,nth(h),min,part):m;});
 g(AT+'пол(?:овин[аеуы])?[\\s-]*'+NTHHR+OCLOCK,(m,at,h,part)=>dial(at,nth(h),30,part));
 g(B+'(в|к|около|до|с|после)\\s+('+HR+')\\s+(?:ноль|нуль)\\s+(ноль|нуль|один|два|две|три|четыре|пять|шесть|семь|восемь|девять|\\d)'+OCLOCK+NOUNIT,(m,at,h,min,part)=>{h=hourOf(h);min=min[0]==='н'?0:num(min);return h<24&&min<10?dial(at,h,min,part):m;});
 g(B+'(в|к|около|до|с|после)\\s+('+HR+')\\s*(?:час(?:ов|а)?|ч\\.?)\\s+('+MN+')\\s*(?:минут[ыу]?|мин\\.?)'+OCLOCK+E,(m,at,h,min,part)=>{h=hourOf(h);min=num(min);return h<24&&min<60?dial(at,h,min,part):m;});
 g(IN+'('+HR+')(?:\\s+|(?<=\\d)[-.](?=\\d))('+MN+')'+OCLOCK+NOUNIT+NOPLURAL,(m,at,h,min,part)=>{const k=hourOf(h),n=num(min);return /^час/.test(h)||!(k<24&&n<60)||/^\d$/.test(min)||/^\d/.test(h)!==/^\d/.test(min)?m:dial(at,k,n,part);});
 g(B+'(\\d{1,2}):([0-5]\\d)\\s+(утра|дня|вечера|ночи)'+E,(m,h,min,part)=>dayHour(+h,part)+':'+min);
 return t;
}
/* Час рядом с подходом говорит, когда это было, а не сколько: «пробежал 6 км в 19:00» писало бег за 19 минут, «жим 60 на 10 в 7 утра» — ещё подход 60 на 7, «плавал с 6 до 7» — 6 кг.
   Час идёт в заметку, как у «в девять присед 90 на 6»; «с 6 до 7» — ещё и время занятия, 60 минут. Голый час («бегал в 8», «с 6 до 7») — только у занятий, которые меряют временем:
   «жим с 20 до 22» — вес. «Жим 70 на 8 в девять» — тоже час, а «в 3», «в 4», «в 5» без слова могут быть и подходами: их не трогаем.
   «Перед», «после», «завтра» и прошлые дни решают шаги выше и прежние команды (24.12.2026) */
const BYTIME='(?:пробеж|пробег|бег|бежал|плава|проплы|заплыв|ходи|ходьб|прошел|прошл[аи]|гуля|погуля|прогул|ката|покат|проех|езд|велосипед|велик|велотрен|лыж|коньк|ролик|самокат|йог|пилатес|растяж|трениров|занима|эллипс|греб|скакал|аэроб|зумб|танц|поход|футбол|баскетбол|волейбол|теннис|бокс|сайкл|кардио|дорожк|степпер)';
function offDial(t){
 const T='('+HR+')(?:[:.](\\d\\d))?(\\s+час(?:ов|а|у|ам)?(?![а-я]))?(?:\\s+(утра|дня|вечера|ночи)(?![а-я])|'+NOUNIT+')',when=[],byTime=new RegExp(B+BYTIME).test(t)&&!/(?<![а-я])(?:скорост|темп|уровен|уровн|наклон|нагрузк|сопротивл|пульс|передач|градус)/.test(t),WORDS='((?:(?!(?:в|я|мы)\\s)[а-я]{2,}\\s+){0,2}?)',LEFT='(?:начал|вышел|вышл|пошел|пошл)[а-я]*\\s+(?:я\\s+|мы\\s+)?'+WORDS,BACK='(?:законч|вернул|пришел|пришл)[а-я]*\\s+'+WORDS;
 const said=/(?<![а-я])(?:утром|днем|вечером|ночью)(?![а-я])/.exec(t)?.[0],soon={'утром':'утра','днем':'дня','вечером':'вечера','ночью':'ночи'}[said]||'';
 let minutes=null,at=null;
 const start=(h,min,part)=>{at=at||String((part||soon||h<1||h>5?dayHour(h,part||soon):h+12)%24).padStart(2,'0')+':'+(min||'00');};
 const span=(m,a,am,aw,ap,b,bm,bw,bp)=>{
  a=hourOf(a);b=hourOf(b);if(minutes!=null||!(a<=24&&b<=24)||!(am||bm||aw||bw||ap||bp||byTime))return false;
  let d=dayHour(b,bp||ap)*60+(+bm||0)-dayHour(a,ap||(bp&&a<=b?bp:''))*60-(+am||0);if(d<=0)d+=ap&&bp?1440:720;if(d>=720&&!ap&&a<12)d-=720;   // «с 6 до 19:30» — с шести вечера
  if(d<5||d>720)return false;
  minutes=d;start(a,am,ap||(bp&&a<=b?bp:''));when.push(TIDY(m));return true;};
 t=t.replace(new RegExp(B+'(?:с|со|от)\\s+'+T+'\\s+(?:до|по)\\s+'+T),(m,...x)=>span(m,...x.slice(0,8))?' ':m)
  .replace(new RegExp(LEFT+'в\\s+'+T+'([^!?]*?'+BACK+')в\\s+'+T),(m,what,a,am,aw,ap,mid,back,...x)=>span(m,a,am,aw,ap,...x.slice(0,4))?(when[when.length-1]=TIDY(m.replace(new RegExp('^[а-я]+\\s+(?:я\\s+|мы\\s+)?'+WORDS+'(?=в\\s)'),'')),' '+what+mid.replace(new RegExp('(?:законч|вернул|пришел|пришл)[а-я]*\\s+'+WORDS+'$'),' ')):m);
 if(minutes==null&&new RegExp(LEFT+'.*'+BACK).test(t))return null;                                      // «вышла в 10:00, а вернулась в 11:25» без разницы — прежним правилам
 t=t.replace(new RegExp(B+'(?:(?:где-то|примерно|ровно|часов|часа|часиков)\\s+)?(в|во|к|ко|около|после|до)\\s+'+T,'g'),(m,at,h,min,word,part,i,all)=>{
  const n=hourOf(h),rest=all.slice(i+m.length),said=/(?:\d\s*(?:кг\s*)?(?:на|по|x|х|×|,)\s*\d+|\d\s*(?:раза?|повтор[а-я]*))(?:\s+(?:раза?|повтор[а-я]*))?\s*$/.test(all.slice(0,i))&&/^\s*(?:$|[,.;!?])/.test(rest),pair=/^\s*,?\s*\d+(?:[.,]\d+)?\s*(?:кг\s*)?(?:на|по|x|х|×)\s*\d/.test(rest),free=new RegExp('^\\s*(?:$|[,.;!?]|(?:я|мы|и|утром|днем|вечером|ночью|сегодня|был[аи]?|с?делал[аи]?)'+E+'|'+BYTIME+')').test(rest);
  if(!(n<=24)||/(?<![а-я])(?<!после )(?:встал|встав|просн|прос[ыа]п|лег|ложи|усн|засн|съел|поел|выпил|завтрак|обед|ужин|работал)[а-я]*(?:\s+[а-я]+){0,2}\s*$/.test(all.slice(0,i)))return m;   // «встал в 7, пробежал 5 км» — не время бега
  if(!(min||part||word&&n>1||(pair&&n>=5||said&&n>=6)&&at==='в'||byTime&&free&&(/^[вк]/.test(at)&&n>=5||/^(?:в|во|к|ко|около|после)$/.test(at)&&/\d\s*(?:км|м|мин|час)/.test(all.slice(0,i)+rest)&&!(/^час/.test(h)&&/(?:км|метр[а-я]*|раза?)\s*$/.test(all.slice(0,i))))))return m;
  start(n,min,part);when.push(TIDY(m));return ' ';});
 t=t.replace(new RegExp(B+'(?:(?:примерно|где-то|около)\\s+)?(?:(?:минут|часа|часов)\\s+)?(?:(?:'+N()+'|пару|полтора|полчаса|час)\\s*)?(?:минут[уы]?|мин|час(?:а|ов)?|ч)?\\s*(?:тому\\s+)?назад'+E),m=>/минут|мин |час|ч /.test(m)?(when.push(TIDY(m)),' '):m);   // «час назад пробежал 5 км»
 if(!when.length)return null;
 t=TIDY(t.replace(/\s+([,.;!?])/g,'$1'));
 if(minutes!=null&&!/\d\s*(?:час|ч(?![а-я])|мин)|\d:\d\d|(?:^|\s)(?:час|полчаса|полтора часа)(?![а-я])/.test(t))t+=', '+minutes+' минут';
 return {text:t,when:when.join(', '),at};
}
function atHour(t,ctx){
 if(asks(t)||ctx.pending||when(t,ctx,t))return null;
 const c=offDial(t);if(!c||!c.text)return null;
 const r=bot.parse(c.text,ctx),note=x=>{x.effort=[x.effort,'был '+c.when].filter(Boolean).join(', ');return x;};if(r.kind==='notFound')return r;
 if(r.kind==='ask'&&!/\d/.test(c.text)){if(r.pending?.record)note(r.pending.record);return r;}             // «бег в 5 утра» — «Бег: уже сделал…», а не бег на 5 минут
 if(r.kind==='refuse'&&!r.question&&!/\d/.test(c.text)){const n=inner(t,ctx);return n.kind==='notFound'?{...n,name:c.text}:null;}   // «йога в 7 утра» — нет «йога», а не «йога утра»
 if(r.kind==='s11_say'&&r.what==='past')return r;                                                          // «вчера бегал в 7» — цифр нет, спросит их
 if(r.kind==='s12_past'){r.time=c.at||r.time;return r;}   // «вчера плавал с 6 до 7»
 if(r.kind!=='record'||!r.exerciseId||r.exerciseId==='rest')return null;
 return note(r);
}
/* «мой рекорд в жиме 100» — сведения, а не подход */
function best(t,ctx){
 if(asks(t)||ctx.pending||!digits(t))return null;
 const cut=/[,;](?!\d)\s*(?:(?:а|но|и)\s+)?(?=сегодня|сейчас|сделал|пожал|присел|потянул)/.exec(t),head=cut?t.slice(0,cut.index):t;
 if(!/^(?:(?:а|ну|и|вообще|кстати)\s+)*(?:мой|у меня|личный)\s+(?:личный\s+)?(?:рекорд|максимум|лучший\s+(?:результат|вес))(?![а-я])/.test(head)||!alone(head,ctx))return null;
 const x=cut?t.slice(cut.index+cut[0].length).replace(/^(?:(?:сегодня|сейчас)\s+)+/,''):'';
 if(digits(x)){const id=alone(x,ctx)?null:alone(head,ctx),r=recordOf((id?nameOf(ctx,id)+' ':'')+x,ctx);if(r){r.also='Рекорд не подход: рекорды считаю по записанным подходам.';return r;}}   // «мой рекорд в жиме 100, сегодня 90 на 5»
 return say('Это не подход, в тренировку не записал. Рекорды считаю по записанным подходам.','best');
}
/* «135 фунтов», «225 lbs», «5 миль»: Sport хранит килограммы и километры, пересчёт назван в ответе */
function units(t,told){
 t=t.replace(/(^|\s)(?:одну\s+)?(милю|фунт)(?=\s|$|[,.;])/g,(m,a,w,i)=>/\d\s*$/.test(t.slice(0,i))||new RegExp('(?:'+N()+')$').test(t.slice(0,i))?m:a+'1 '+w);
 const put=(rx,each,step,unit,name)=>{t=t.replace(new RegExp('(?<![\\d,.а-яa-z])('+N()+')\\s*(?:'+rx+')(?![а-яa-z])','g'),(all,n)=>{const x=num(n);if(!(x>0))return all;const v=Math.round(x*each/step)*step,w=show(Math.round(v*100)/100);told.push(show(x)+' '+name(x)+' — это '+w+' '+unit+'.');return w+' '+unit;});};
 const word=(one,few,many)=>x=>x%1?few:x%10===1&&x%100!==11?one:x%10>1&&x%10<5&&(x%100<10||x%100>20)?few:many;
 put('фунт(?:а|ов|ы)?|паунд(?:а|ов|ы)?|lbs?',.45359237,.5,'кг',word('фунт','фунта','фунтов'));put('миль|миля|мили|милю|miles?',1.609344,.01,'км',word('миля','мили','миль'));
 return t;
}
/* «80 не потянул, сделал 75 на 6»: тяжёлый вес был попыткой, в записи только сделанное */
const MISS='не\\s+(?:потянул|смог|смогл|осилил|взял|поднял|вытянул|выжал|пожал|встал|вышл|пош[её]л|пошл|получил)[а-я]*';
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
 const two=/^([^,;]+)[,;]\s*(?:(?:и|а)\s+)?(?:еще|также|плюс)\s+(.+)$/.exec(t),fix1=two&&!ctx.pending&&!new RegExp(notBut()).test(t)?was(two[1].trim(),ctx):null;
 if(fix1){const r=inner(two[2],{...ctx,pending:null});if(r.kind==='record'&&r.exerciseId)return {kind:'s15_both',list:[fix1,r]};}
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
 // «вчера был присед 90 на 6», «во вторник был бег 5 км»
 const had=new RegExp('^(?:(?:и|а|ну|кстати|еще)\\s+)*(?:(?:в|во)\\s+)?('+DAY+')\\s+(?:у меня\\s+)?(?:был[аои]?|сделан[аоы]?)\\s+(.+)$').exec(t);
 if(had&&!new RegExp(notBut()).test(t)){const r=inner(inDay(had[1])+' делал '+had[2],{...ctx,pending:null});return r.kind==='s12_past'?r:null;}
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
/* «в прошлый раз жал 100 на 5, сегодня 105 на 5», «раньше жал 100 на 5», «обычно жму 80 на 8»: прошлый подход в сегодняшнюю тренировку не идёт */
let oldTimes=null;
const NOWDAY=re('сегодня|сейчас|теперь|(?:в|на)\\s+этот\\s+раз');
function olden(t,ctx){
 if(asks(t)||ctx.pending)return null;
 t=t.replace(/^((?:(?:я|а|ну|и)\s+)*)(?:в среднем|как правило) (?=(?:я\s+)?(?:жму|бегаю|приседаю|тяну|плаваю|делаю|подтягиваюсь|отжимаюсь|хожу|поднимаю|прохожу|пробегаю))/,'$1обычно ');
 oldTimes=oldTimes||re('(?:(?:в|на)\\s+)?(?:поза)?(?:прошл|предыдущ)[а-я]+\\s+(?:раз|тренировк[а-я]+|недел[а-я]+|месяц[а-я]*|год[а-я]*|весной|осенью|зимой|летом)|на\\s+той\\s+неделе|в\\s+том\\s+(?:месяце|году)|в\\s+(?:январе|феврале|марте|апреле|мае|июне|июле|августе|сентябре|октябре|ноябре|декабре)|(?:(?:'+N()+'|пару|несколько|полтора)\\s+)?(?:недел[а-я]+|месяц[а-я]*|год[а-я]*|лет|полгода|дн[а-я]+|день)\\s+назад'
  +'|раньше(?!\\s+(?:обычн|времени|срока|чем|на\\s))|обычно|когда-то|в\\s+(?:юности|молодости|детстве|школе|институте|универе|университете|армии)|до\\s+(?:травмы|отпуска|болезни|перерыва)|недавно(?=\\s+(?:я\\s+)?(?:по|с|при|вы|про)?(?:жал|делал|присед|тянул|бегал|бежал|плавал|поднимал|отжимал))');
 const m=oldTimes.exec(t)||NOWDAY.test(t)&&new RegExp(B+'(?:(?:в|во)\\s+прошл[а-я]+\\s+(?:'+WDAY+')|\\d{1,2}(?:-?(?:е|го))?\\s+(?:'+MONTH+'))'+E).exec(t);if(!m||/(?:^|\s)(?:как|и|чем|против|после|с|не)\s+$/.test(t.slice(0,m.index)))return null;   // «сделал как в прошлый раз» — подход сегодняшний
 const put=day=>t.slice(0,m.index)+day+t.slice(m.index+m[0].length);
 const named2=(x,c)=>named(x.replace(/\d+(?:[.,]\d+)?/g,' '),c);
 if(NOWDAY.test(put(' '))){
  const r=inner(put('вчера').replace(NOWDAY,'сегодня'),ctx);if(r.kind==='record'&&r.exerciseId)return r;
  const parts=t.split(/[,;.](?!\d)\s*|\s+(?:а|но)\s+/),i=parts.findIndex(x=>NOWDAY.test(x)),tail=parts.slice(i).filter(x=>!oldTimes.test(x)).join(', ').replace(NOWDAY,' ').trim();if(i<0||!tail)return null;
  const id=named2(tail,{...ctx,active:null})?null:named2(put(' ').split(NOWDAY)[0],{...ctx,active:null}),r2=inner((id?nameOf(ctx,id)+' ':'')+tail,ctx);return r2.kind==='record'&&r2.exerciseId?r2:null;
 }
 if(!bot.tokenize(bot.clean(put(' '))).some(k=>k.n!=null))return null;
 if(/раз$/.test(m[0])&&last(current(ctx))&&!named2(put(' ').replace(DID,' '),{...ctx,active:null})&&/^(?:(?:а|ну|и|кстати)\s+)*(?:в\s+)?прошлый/.test(t))return {kind:'history',exerciseId:current(ctx).id,ask:'last'};   // «в прошлый раз было 82,5»
 const near=/^(?:(\S+)\s+)?(?:день|дня)\s+назад$/.exec(m[0]),n=near?(near[1]?num(near[1]):1):null;
 const r=inner(put(n===2?'позавчера':'вчера'),{...ctx,history:{}});if(r.kind!=='s12_past'||!r.record?.exerciseId)return null;
 if(n===1||n===2)return r;
 const id=r.record.exerciseId,s=r.record.sets?.[0]||{};if(/(?:раз|тренировк[а-я]+)$/.test(m[0]))return {kind:'history',exerciseId:id,ask:'last'};
 skipped={why:'olden',text:TIDY(put(' '))};
 return say('В сегодняшнюю тренировку не записал. Чтобы добавить за другой день, назови его: «вчера '+nameOf(ctx,id).toLowerCase()+(s.weight>0&&s.reps>0?' '+show(s.weight)+' на '+s.reps:s.reps>0?' '+s.reps+' раз':s.distance>0?' '+(s.distance%1000?s.distance+' м':s.distance/1000+' км'):s.seconds>0?(s.seconds%60?' '+s.seconds+' секунд':' '+s.seconds/60+' минут'):'')+'».','whichday');
}
/* «исправь вчерашний жим на 70», «на прошлой тренировке жим был 82,5»: прежнее число не названо — бот покажет подходы и спросит, в каких исправить */
function loneFix(t,ctx){
 const U1='\\s*('+KG+'|'+RP+')?[\\s.!]*$',m=new RegExp('^(?:(?:и|а|ну|нет|ой|пожалуйста)[\\s,]+)*(?:исправь|поправь|измени|поменяй)\\s+(.{3,60}?)\\s+на\\s+('+N()+')'+U1).exec(t)
  ||new RegExp('^(?:(?:и|а|ну|нет|ой|кстати)[\\s,]+)*((?:(?:на|в)\\s+(?:прошлой|последней|вчерашней|позавчерашней)\\s+тренировке|в\\s+прошлый\\s+раз)\\s+.{3,40}?)\\s+(?:у меня\\s+)?был[аои]?\\s+(?:на\\s+)?('+N()+')'+U1).exec(t);
 if(!m||num(m[2])==null)return null;
 const adj=/(?<![а-я])(вчерашн|позавчерашн|прошл|последн)[а-я]+(?:\s+(?:тренировк[а-я]+|раз))?(?![а-я])/.exec(m[1]),day=adj?null:new RegExp(B+'(?:(?:в|во|за)\\s+)?('+DAY+')'+E).exec(m[1]);if(!adj&&!day)return null;
 if(ctx.active&&adj&&/^(?:прошл|последн)/.test(adj[1])&&!/тренировк|раз$/.test(adj[0]))return null;   // «исправь последний жим на 70» посреди тренировки — о ней
 const ref=day?dayRef(day[1],ctx):adj[1]==='вчерашн'?{relative:'yesterday',weekday:null,day:null}:adj[1]==='позавчерашн'?{relative:'beforeyesterday',weekday:null,day:null}:{relative:null,weekday:null,day:null};
 const id=named(m[1].replace((adj||day)[0],' ').replace(/(?<![а-я])(?:на|в|за|тренировк[а-я]+)(?![а-я])/g,' ').replace(/\s+/g,' ').trim(),{...ctx,active:null});
 return id&&ref?{kind:'s15_fixPast',exerciseId:id,from:null,to:num(m[2]),unit:m[3]?/^к/.test(m[3])?'weight':'reps':null,...ref}:null;
}
/* «в последнем жиме было 82,5, а не 80», когда тренировка не идёт: правится запись журнала */
function pastFix(t,ctx){
 if(asks(t))return null;
 const lone=loneFix(t,ctx);if(lone)return lone;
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
function when(t,ctx,text){
 if(/(?:отмечай|записывай|пиши|ставь|сохраняй|фиксируй)[а-я]*\s+(?:мне\s+)?(?:точное\s+)?время\s+(?:каждо|у каждо|всех|подход|для каждо|начала каждо)/.test(t))
  return say('Время каждого подхода пока не хранится. В записи есть начало и конец тренировки и отдых между подходами. Время одного подхода можно сказать словами, например «это было пять минут назад», запишу в заметку.','time');
 if(!last(current(ctx))||ctx.pending||asks(t))return null;
 if(new RegExp('^(?:(?:и|а|ну|я|потом|до этого|перед этим|перед ним|между подходами|между ними)\\s+)*отд(?:ыхал|охнул)[аи]?\\s+(?:(?:между подходами|перед этим|где-то|примерно|около|ровно|всего)\\s+)*(?:'+N()+'|полторы|полминуты|минуту|пару)(?:\\s*(?:минут[а-я]*|мин|секунд[а-я]*|сек|с половиной|и|'+N()+'))*[\\s.!]*$').test(t))return {kind:'s12_effort',text:noted(text)};
 if(/^(?:(?:а|и|ну|нет|ой|кстати|это|этот|подход|он|я|его|все|всё)[\s,]+)*(?:был[аои]?|сделал[аи]?|делал[аи]?)\s+(?:не сегодня,?\s+а\s+)?(?:вчера|позавчера)[\s.!]*$/.test(t)){
  const e=current(ctx),s=last(e),how=s.weight>0&&s.reps>0?show(s.weight)+' на '+s.reps:s.reps>0?s.reps+' раз':'';
  return say('Подход стоит в сегодняшней тренировке. Чтобы перенести его, скажи «отмени», потом целиком: «'+(/позавчера/.test(t)?'позавчера':'вчера')+' делал '+nameOf(ctx,e.id).toLowerCase()+(how?' '+how:'')+'».','otherday');
 }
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
 const at=new RegExp(lead+'(?:в|во|около)\\s+('+HR+')(?:[:.](\\d{2}))?(\\s+час(?:ов|а))?(?:\\s+(утра|дня|вечера|ночи))?[\\s.!]*$').exec(t),h=at&&hourOf(at[1]);   // «было в 7 утра»: час, а не 7 повторов
 return at&&h<24&&(+at[2]||0)<60&&(at[2]||at[3]||at[4]||/(?:^|\s)(?:это|был[аои]?|с?делал[аи]?)\s/.test(t))?{kind:'s15_when',time:String(dayHour(h,at[4])%24).padStart(2,'0')+':'+(at[2]||'00')}:null;
}
/* мышцы упражнения — из справочника приложения, а не общими словами */
function muscles(t,ctx){
 if(!/мышц|мускул|\d/.test(t)&&/(?<![а-я])(?:раст[её]т|растут|работа[ею]т|качается|качаются|нагружа[ею]тся|включа[ею]тся|прокачива[ею]тся|задействован[аоы]?)(?![а-я])/.test(t)&&!/боли?т|устал|сколько|почему|чем |как(?:ой|ая|ое)?(?![а-я])/.test(t)&&pickOf(t,MUSCLE)){const id=named(t,{...ctx,active:null});if(id&&!cardio(ctx,id))return {kind:'s15_muscles',ids:[id]};}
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
const EQUIP=[['bodyweight','без (?:железа|оборудования|инвентаря|снарядов|веса|тренажеров|отягощени[а-я]+)|со? сво(?:им|его) весом|с собственным весом|свой вес'],['dumbbell','с гантел[а-я]+'],['barbell','со штанг[а-я]+'],['machine','(?:на|в) тренажер[а-я]*'],['cardio','кардио'],['bodyweight','дома']];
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
 if(/(?:что|чего)\s+(?:мне\s+)?(?:сегодня|сейчас)\s+(?:мне\s+)?(?:потренировать|тренировать|качать|покачать|делать)(?:\s+в зале|\s+на тренировке)?[\s?.!]*$|^(?:(?:а|ну|и)\s+)*что\s+(?:мне\s+)?(?:потренировать|тренировать|качать|покачать|делать)\s+(?:мне\s+)?сегодня(?:\s+в зале|\s+на тренировке)?[\s?.!]*$/.test(t)&&!ctx.active)return {kind:'s4_schedule',range:'day',relative:'today',weekday:null,day:null};
 const wants=/^(?:(?:а|ну|и|дай|дайте|подскажи|посоветуй|подбери|порекомендуй|покажи|найди|хочу|нужны|нужно|какие|какое|есть|мне|пожалуйста|пару|несколько)[\s,]+)*(?:что[- ]?(?:нибудь|то)?\s+(?:бы\s+|мне\s+|можно\s+|еще\s+|лучше\s+)*(?:сделать|поделать|делать|потренировать|покачать|качать|выполнить)|упражнени[а-я]+|чем\s+(?:бы\s+|мне\s+|можно\s+|лучше\s+)*(?:накачать|прокачать|качать|нагрузить|проработать))(?![а-я])/;
 if(!wants.test(t)||/(?:после|перед|если|когда)\s|болит|болят|создай|удали|убери|последн|прошл|вчера/.test(t))return null;
 const muscle=pickOf(t,MUSCLE),equipment=pickOf(t,EQUIP);
 return muscle||equipment?{kind:'s5_find',query:null,muscle,equipment,group:null}:null;
}
/* расстояние без названия упражнения: глагол → вид движения в справочнике бота */
const WAYS=[['run','(?:про|на|по)?бе(?:гал[аи]?|жал[аи]?)','пробежки'],['walk','прош(?:ел|ла|ли)|нагулял[аи]?|гулял[аи]?|находил[аи]?','ходьба'],['bike','проехал[аи]?|накатал[аи]?|катал(?:ся|ась)','велосипед'],['swim','проплыл[аи]?|плавал[аи]?','плавание']];
const groupIds=g=>[...new Set((W().exercises||[]).filter(x=>x.group===g).map(x=>x.id))];
const PER=t=>/месяц/.test(t)?'month':'week',WEEK=/(?<![а-я])недел|месяц/;
const FUTURE=/запланирован|по плану|в плане|расписан|предстоит|впереди|будет|будут|следующ|ближайш|завтра|послезавтра/;
/* «как прошла неделя по тренировкам», «сколько тренировок было на этой неделе»: список из журнала, без оценок */
function period(t,ctx){
 if(/(?:как часто я|сколько (?:раз )?(?:в (?:недел[а-я]+|месяц[а-я]*) )?я)\s+(?:сейчас |обычно |в среднем )?(?:тренируюсь|занимаюсь|хожу в (?:зал|спортзал)|бываю в зале)(?![а-я])/.test(t)&&!ctx.pending&&(!ctx.active||/часто|средн|обычно|недел|месяц/.test(t)))return {kind:'s15_period',per:'month',mode:'last',count:true};
 if(!WEEK.test(t)||FUTURE.test(t)||ctx.pending)return null;
 const span={per:PER(t),mode:/прошл(?:ой|ую|ом|ый)\s+(?:недел|месяц)/.test(t)?'prev':/эт(?:ой|у|от|ом)\s+(?:недел|месяц)/.test(t)?'this':'last'};
 if(/(?:^|\s)(?:сколько|какой|какое|что|какие)(?![а-я])/.test(t)&&!/нужно|надо|можно|стоит|лучше|полезно|норма|должн|рекоменд|\d/.test(t)){
  const way=WAYS.find(([,x])=>re(x).test(t));
  if(way&&/(?:^|\s)сколько(?![а-я])/.test(t))return {kind:'s15_period',...span,sum:'distance',ids:groupIds(way[0]),by:way[2]};
  // «сколько подходов делать на грудь в неделю» — вопрос к справочнику, а не о своих записях
  const general=/(?:^|\s)(?:делать|тренировать|качать|прокачивать|выполнять|нагружать)(?![а-я])/.test(t)||/(?:^|\s)в (?:неделю|месяц)(?![а-я])/.test(t)&&!/(?:^|\s)(?:я|мы|у меня|делал[аи]?|сделал[аи]?)(?![а-я])/.test(t);
  if(!general&&/(?:^|\s)сколько\s+(?:[а-я]+\s+)?подход[а-я]*(?![а-я])/.test(t)){
   const x=t.replace(re('сколько|подход[а-я]*|я|сделал[аи]?|делал[аи]?|был[оаи]?|у меня|всего|за|на|в|эт[а-я]+|прошл[а-я]+|последн[а-я]+|недел[а-я]+|месяц[а-я]*','g'),' ').replace(/[^а-я ]/g,' ').trim(),muscle=pickOf(t,MUSCLE),id=x&&!muscle?named(x,{...ctx,active:null}):null;
   return {kind:'s15_period',...span,sum:'sets',muscle,ids:id?[id]:null};
  }
  if(/(?:^|\s)(?:тоннаж[а-я]*|сколько\s+(?:\S+\s+){0,2}?(?:поднял[аи]?|кило[а-я]*|тонн))(?![а-я])/.test(t))return {kind:'s15_period',...span,sum:'volume'};
  if(/^(?:(?:а|ну|и)\s+)*(?:что|какие мышцы|какие упражнения)\s+(?:я\s+)?(?:делал[аи]?|качал[аи]?|тренировал[аи]?|прокачал[аи]?)(?![а-я])/.test(t))return {kind:'s15_period',...span,count:false};
 }
 if(!re(TRAIN+'|натренировал[аи]?').test(t)&&!/^(?:(?:а|ну|и|покажи|дай|подведи|какие|какой)\s+)*(?:мои\s+)?итог[а-я]*\s+(?:за\s+)?(?:эт[а-я]+\s+|прошл[а-я]+\s+)?(?:недел[а-я]+|месяц[а-я]*)[\s?.!]*$/.test(t)&&!/как прошл[аи]? (?:моя |эта |прошлая )?недел/.test(t))return null;
 if(!/(?:как|итог|сколько|что|какие|подведи|расскажи)/.test(t)||/лучше|полезно|нужно|надо|можно|стоит|часто|должн|рекоменд|норма|достаточно/.test(t)||/в неделю|в месяц/.test(t)||named(t.replace(re(TRAIN+'|натренировал[аи]?|прош[а-я]+','g'),' '),{...ctx,active:null}))return null;
 return {kind:'s15_period',...span,count:/сколько/.test(t)};
}
/* «сколько тренировок запланировано на неделю», «что у меня завтра по плану» */
function agenda(t,ctx){
 if(/^(?:запланируй|поставь|перенеси|отмени|добавь|удали|убери)/.test(t)||ctx.pending)return null;
 const mine=new RegExp('^(?:(?:а|ну|и|скажи|покажи|напомни|посмотри)[\\s,]+)*что (?:там )?у меня (?:на |в |во )?(?:сегодня|завтра|послезавтра|понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье)[\\s?.!]*$').test(t);   // «что у меня в среду»
 if(!mine&&!/(?:запланирован|по плану|в плане|(?:в|мое|мо[её]) расписани|по расписанию|что в расписании)/.test(t)||!/^(?:(?:а|ну|и|скажи|покажи|напомни|посмотри)[\s,]+)*(?:что|какие|какая|сколько|есть ли|когда)/.test(t))return null;
 const week=/(?<![а-я])недел/.test(t),day=new RegExp(B+'(?:на\\s+|в\\s+|во\\s+)?(сегодня|завтра|послезавтра|понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье)'+E).exec(t);
 const probe=week?'покажи расписание на неделю':day?'покажи расписание на '+day[1]:/когда|ближайш|следующ/.test(t)?'ближайшая тренировка в расписании':'покажи расписание';
 const r=inner(probe,{...ctx,pending:null});
 return r.kind==='s4_schedule'?(/сколько/.test(t)?{kind:'s15_agenda',schedule:r}:r):null;
}
/* «что было на тренировке в понедельник»: прошедшее время — журнал, а не расписание */
/* «что я делал 20 декабря», «что было в прошлую пятницу» — журнал того дня, как и на «что я делал вчера», а не «в справочнике нет: декабря» */
function thatDay(t){
 const m=new RegExp('^(?:(?:а|ну|и|скажи|покажи|напомни)[\\s,]+)*что\\s+(?:(?:я|у меня|там|тогда)\\s+)*(?:с?делал[аи]?|был[оаи]?)\\s+(?:(?:за|в|во)\\s+)?('+DAY+')[\\s?.!]*$').exec(t);
 return m&&/прошл|\d/.test(m[1])?{...question(),asked:'что я делал '+inDay(m[1])}:null;
}
function openDay(t,ctx){
 const been=!ctx.pending&&/^(?:(?:а|ну|и|скажи|напомни)[\s,]+)*(?=.*(?:(?<![а-я])ли(?![а-я])|\?))(?=.*(?<![а-я])(?:был[аои]?|тренировался|тренировалась|занимался|занималась|ходил[аи]?)(?![а-я]))(?=.*(?<![а-я])(?:тренировк[аиуе]|зал[еу]?|спортзал[еу]?|тренировал[а-я]+|занимал[а-я]+)(?![а-я]))/.test(t)&&!/\d|чем|почему|сколько|какая|какой|когда|как /.test(t);
 if(been){   // «была ли у меня тренировка вчера», «был ли я в зале в субботу» — запись того дня или «тренировок в журнале нет»
  const day=new RegExp(B+'(?:(?:в|во|за)\\s+)?('+DAY+')'+E).exec(t),ref=day&&dayRef(day[1],ctx),left=t.replace(day?day[0]:/$^/,' ').replace(re('а|ну|и|скажи|напомни|ли|у меня|я|мы|уже|был[аои]?|в|на|тренировк[аиуе]|спортзал[еу]?|зал[еу]?|тренировал[а-я]+|занимал[а-я]+|ходил[аи]?|сегодня','g'),' ').replace(/[^а-я]/g,'');
  if(!left&&ref)return {kind:'s15_day',...ref};
  if(!left&&!day)return {kind:'s10_status',what:ctx.active?'done':'summary',exerciseId:null};
 }
 t=t.replace(/(?<![а-я])(поза)?вчерашн[а-я]+ (?=трениров|заняти)/g,(m,x)=>(x||'')+'вчера ');
 // «что было на прошлой тренировке», «сколько длилась последняя», «что я делал в прошлый раз» — последняя запись, «на позапрошлой» — та, что перед ней
 const prev=/^(?:(?:а|ну|и|скажи|покажи|напомни)[\s,]+)*(?:что|какая|как|сколько)(?![а-я]).*?(?<![а-я])((?:поза)?прошл[а-я]+|(?:пред)?последн[а-я]+)\s+(?:тренировк[а-я]+|заняти[а-я]+|раз(?=\s+(?:в (?:спорт)?зале|на тренировке))|раз)(?:\s+(?:в (?:спорт)?зале|на тренировке))?[\s?.!]*$/.exec(t);
 if(prev&&!ctx.pending&&!(/раз(?:\s+(?:в (?:спорт)?зале|на тренировке))?[\s?.!]*$/.test(t)&&(ctx.active||/^(?:(?:а|ну|и)\s+)*как(?![а-я])/.test(t)))&&!named(t.replace(re(TRAIN+'|(?:поза|пред)?(?:прошл|последн)[а-я]+','g'),' '),{...ctx,active:null}))return /^(?:поза|пред)/.test(prev[1])?{kind:'s15_last',back:1}:{kind:'s10_status',what:'last',exerciseId:null};
 if(FUTURE.test(t)||!/^(?:(?:а|ну|и|скажи|покажи|напомни)[\s,]+)*(?:что|какая|какие|какой|чем|как|сколько)(?![а-я])/.test(t))return null;
 const amount=/(?:^|\s)сколько(?![а-я])/.test(t)&&(DID.test(t)||/(?:^|\s)(?:длил[а-я]+|шла|был[аи]? (?:в зале|на тренировке))(?![а-я])/.test(t))||/(?:^|\s)как(?:ой|им) вес(?:ом)?(?![а-я]).*(?<![а-я])(?:брал|делал|жал|приседал|тянул|поднимал|был)[аи]?(?![а-я])/.test(t);   // «сколько я пробежал в воскресенье»: подходы того дня
 if(!amount&&!/(?:был[аои]?|делал[аи]?|сделал[аи]?|качал[аи]?|тренировал[а-я]*|занимал[а-я]*|прошл[аоу]|прошел|натренировал[аи]?)(?![а-я])/.test(t))return null;
 const day=new RegExp(B+'(?:(?:в|во|за)\\s+)?('+DAY+')'+E).exec(t);if(!day)return null;
 const left=t.replace(day[0],' ');if(amount?/(?:калори|ккал|белк|воды|сна|спал|съел|выпил)/.test(t):!re(TRAIN+'|делал[аи]?|сделал[аи]?|качал[аи]?').test(left)||named(left.replace(re(TRAIN+'|прош[а-я]+|качал[аи]?','g'),' '),{...ctx,active:null}))return null;
 // «что я делал вчера» без слова о тренировке — общий журнал трёх приложений, как и «что я делал сегодня»
 if(/^\s*(?:(?:а|ну|и|скажи|покажи|напомни)[\s,]+)*что\s+я\s+делал[аи]?(?:\s+(?:утром|днем|вечером|ночью|весь день))?[\s?.!]*$/.test(left))return null;
 const ref=dayRef(day[1],ctx);return ref?{kind:'s15_day',...ref}:null;
}
/* рост и рекорд упражнения */
function growth(t,ctx){
 if(/\d/.test(t)||ctx.pending)return null;
 const id=()=>named(t,{...ctx,active:null});
 if(/(?:^|\s)(?:расту|раст[её]т|растут|прогрессирую|прибавляю|прибавил[аи]?|сильнее|прогресс(?:а|е)?)(?![а-я])/.test(t)&&/(?:^|\s)(?:ли|есть|стал[аи]?|какой|как|мой)(?![а-я])|\?/.test(t)&&!/почему|как (?:стать|начать|быстро)|чтобы/.test(t)){const x=id();return x||/^(?:а )?(?:расту|прогрессирую|есть) ли/.test(t)?{kind:'s4_dynamics',exerciseId:x||null}:null;}
 if(/(?:^|\s)(?:лучш(?:ий|ая|ее)|максимальн[а-я]+|максимум|рекорд)(?![а-я])/.test(t)&&/(?:^|\s)(?:какой|какая|какое|мой|моя|у меня|покажи)(?![а-я])/.test(t)&&!/упражнени|для (?:спин|ног|груд|рук|плеч)|когда лучш/.test(t)){const x=id();return x?{kind:'history',exerciseId:x,ask:'best'}:null;}
 const lift=/^(?:(?:а|ну|и|скажи|напомни)[\s,]+)*сколько я (?:вообще |сейчас |обычно |максимум |максимально )*(жму|выжимаю|приседаю|тяну|могу (?:максимум )?(?:пожать|выжать|присесть|потянуть))(?:\s+(.+?))?[\s?.!]*$/.exec(t);
 if(lift){const x=named(lift[2]||(/(?:жму|выжимаю|пожать|выжать)$/.test(lift[1])?'жим':/присе/.test(lift[1])?'присед':'тяга'),{...ctx,active:null});return x?{kind:'history',exerciseId:x,ask:'best'}:null;}
 return null;
}
/* «когда отдохнул, сделал 80 на 8» — рассказ, а не вопрос: два прошедших глагола */
const twoDeeds=t=>(t.match(/(?<![а-я])(?!был[аои]? )[а-я]{2,}(?:л|ла|ло|ли|лся|лась|лись)(?![а-я])/g)||[]).filter(w=>!/^(?:был[аои]?|или|если|мало|начало)$/.test(w)).length>1;
/* «когда я последний раз делал присед», «давно ли я качал спину»: последняя тренировка с этим упражнением или мышцами, а не
   последняя вообще */
function lastTime(t,ctx){
 if(/(?<![а-я])(?:больше|меньше|хуже|сильнее|слабее|быстрее|медленнее|легче|тяжелее|дольше)[\s,]+(?:всего\s+)?когда(?![а-я])/.test(t))return null;   // «я жму больше, когда выспался?» — о связи со сном, а не о последнем разе
 t=t.replace(re('трениров[а-я]+ (?:на |для )?(ног|рук|плеч)'),'$1и');   // «когда была последняя тренировка ног»
 if(ctx.pending||/завтра|следующ|ближайш|лучше|нужно|надо|можно|стоит|будет|буду|запланир|почему|зачем/.test(t)||twoDeeds(t))return null;
 if(!/\?|сколько|когда|давно ли/.test(t)&&bot.tokenize(bot.clean(t)).filter(k=>k.n!=null).length>1)return null;   // «давно не делал присед, 80 на 8» — подход
 const since=/(?:^|\s)давно (?:ли|(?:я |мы |уже )*не|(?:я |мы )?[а-я]+(?:л|ла|ли|лся|лась|лись))(?![а-я])|сколько (?:дней|недель|времени) (?:я )?(?:уже )?не(?![а-я])/.test(t);
 if(!since&&!(/(?:^|\s)когда(?![а-я])/.test(t)&&/(?:^|\s)(?:последн|прошл|крайн)[а-я]+ раз|[а-я]{2}(?:л|ла|ло|ли|лся|лась|лись)(?![а-я])/.test(t)))return null;
 const x=t.replace(/[^а-яa-z\s-]/g,' ').replace(re('когда|я|мы|в|на|по|из|кг|кило[а-я]*|поднимал[аи]?|последн[а-я]+|прошл[а-я]+|крайн[а-я]+|раз|как|давно|ли|уже|не|сколько|дней|недель|времени|у меня|мне|а|ну|и|скажи|напомни|был[аои]?|(?:с|по)?делал[аи]?|выполнял[аи]?','g'),' ').replace(/\s+/g,' ').trim();
 if(!x||re('(?:'+TRAIN+'|спортзал[а-я]*)(?:\\s+(?:'+TRAIN+'))*').test(x)&&!named(x.replace(re(TRAIN,'g'),' ').trim(),{...ctx,active:null})&&!pickOf(x,MUSCLE))return since?{kind:'s10_status',what:'last',exerciseId:null}:null;
 const way=WAYS.find(([,w])=>re(w).test(x));if(way||re('пробежк[а-я]+|бег[ау]?').test(x))return {kind:'s15_last',ids:groupIds(way?way[0]:'run')};
 const muscle=re('качал[аи]?|тренировал[аи]?|прокачивал[аи]?').test(x)||MUSCLE.some(([,w])=>new RegExp('^(?:'+w+')$').test(x))||!named(x,{...ctx,active:null})?pickOf(x,MUSCLE):null;if(muscle)return {kind:'s15_last',muscle};
 const id=named(x,{...ctx,active:null});return id?{kind:'s15_last',ids:[id]}:null;
}
/* «а на прошлой?», «а в пятницу?», «а присед?» — прошлый вопрос о другом времени или упражнении. Прошлый вопрос хранит чат: ctx.asked */
bot.LOOKS=new Set(['history','s15_last','s15_day','s15_period','s15_agenda','s15_muscles','s15_similar','s4_schedule','s4_dynamics','s10_status']);   // после каких ответов понятен вопрос вдогонку
/* Вопрос записан в базе знаний слово в слово — отвечает она (src/bot-chat.js), кроме мест, где показ Sport полезнее справки: техника названного
   упражнения («как правильно приседать»), чем его заменить, упражнения на мышцу («чем качать широчайшие»), а посреди тренировки —
   «остановись и отдохни». Спрашивают о боли («как делать становую, чтобы не болела спина») — отвечает база (24.12.2026). */
const PAIN=re('бол(?:ь|и|ью|ит|ят|ел[аио]?|еть)|травм[а-я]*');
bot.ownShow=(a,text,active)=>a.kind==='health'?!!active:!PAIN.test(low(text))&&(a.kind==='s5_find'?!!a.muscle&&!a.query:['s3_instructions','s5_howto','s15_similar'].includes(a.kind)&&!!a.exerciseId);
/* Рассказ, записанный в базе («болит голень после бега», «прогресс в зале остановился»), — тоже ей: дневника у Sport нет, а его команды ловят
   в такой фразе отдых или бег. Себе Sport оставляет «остановись и отдохни», заметку о самочувствии посреди тренировки, «программа бега
   для новичка» и подбор упражнений, если речь не о боли (24.12.2026). */
bot.ownStory=(a,text)=>['health','s12_effort','s3_createProgram'].includes(a.kind)||a.kind==='s5_find'&&!PAIN.test(low(text));
const WHEN=new RegExp('^(?:(?:в|во|за|на|про|с)\\s+)?('+DAY+'|сегодня|завтра|послезавтра)$'),SPAN=/^(?:(?:на|за|в)\s+)?((?:эт|прошл)[а-я]+)?\s*(недел[а-я]+|месяц[а-я]*)?$/;
const daySched=(d,ctx)=>{const r=inner('покажи расписание на '+(/^(?:завтра|послезавтра|сегодня)$/.test(d)?d:d.replace(/^прошл[а-я]+\s+/,'')),{...ctx,pending:null});return r.kind==='s4_schedule'?r:null;};
function again(t,ctx){
 const q=ctx.asked,m=q&&!ctx.pending?/^(?:(?:а|и|ну)\s+)+(?:(?:что|как|если)\s+)?(.{2,50}?)[\s?!.]*$/.exec(t):null;if(!m)return null;
 const x=m[1],was=q.action,kind=was.kind,plan=/^(?:s4_schedule|s15_agenda)$/.test(kind),day=WHEN.exec(x)?.[1],span=SPAN.exec(x),log=/^(?:s15_period|s15_day|s15_last)$/.test(kind)||kind==='s10_status'&&/^(?:last|summary)$/.test(was.what);
 if(kind==='journal'){   // «что было в воскресенье» отвечал общий журнал: тот же вопрос с другим днём
  if(!day)return null;const old=new RegExp('(?:(?:в|во|за|на|про)\\s+)?'+B+'(?:'+DAY+'|сегодня)'+E),to=/^(?:по|в)|^\d|сегодня/.test(day)&&!/^(?:понедельник|вторник|воскресенье)$/.test(day)?day:'в '+day;
  return {...question(),asked:old.test(q.text)?q.text.replace(old,to):q.text.replace(/[\s?!.]+$/,'')+' '+to};
 }
 if(/^(?:до (?:этого|того|нее|него)|перед (?:этим|этой|ней)|раньше|еще раньше)$/.test(x))return log&&kind!=='s15_period'?{kind:'s15_period',per:'month',mode:'last',count:false}:null;
 if(day){
  if(plan||/^(?:завтра|послезавтра)$/.test(day))return plan||log?daySched(day,ctx):null;
  if(!log)return null;if(day==='сегодня')return {kind:'s10_status',what:ctx.active?'done':'summary',exerciseId:null};
  const ref=dayRef(day,ctx);return ref?{kind:'s15_day',...ref}:null;
 }
 if(x&&span&&(span[1]||span[2])){
  if(!log)return null;
  return {...(kind==='s15_period'?was:{kind:'s15_period',count:false}),per:span[2]?PER(span[2]):was.per||'week',mode:/^прошл/.test(span[1]||'')?'prev':span[1]?'this':'last'};
 }
 const what=x.replace(/^(?:в|на|по|у|про|для)\s+/,''),counts=kind==='s15_period'&&was.sum==='sets',id=named(what,{...ctx,active:null}),way=WAYS.find(([,w])=>re(w).test(what)),muscle=pickOf(what,MUSCLE);
 if(muscle&&(counts||kind==='s15_last'))return counts?{...was,muscle,ids:null}:{kind:'s15_last',muscle};
 if(way&&(kind==='s15_last'||kind==='s15_period'&&was.sum==='distance'))return kind==='s15_last'?{kind,ids:groupIds(way[0])}:{...was,ids:groupIds(way[0]),by:way[2]};
 if(!id)return kind==='history'&&/^(?:тяг|жим|сгибан|разгибан|под[ъь]?[её]м|развод|разведен|выпад|присед|скручив|мах)[а-я]*(?:\s[а-я]+)?$/.test(what)?(r=>r.kind==='ask'||r.kind==='history'?r:null)(inner('покажи историю '+what,{...ctx,pending:null})):null;
 if(kind==='history')return {kind,exerciseId:id,ask:was.ask};
 if(kind==='s15_last'||kind==='s15_muscles')return {kind,ids:[id]};
 if(counts)return {...was,muscle:null,ids:[id]};
 return kind==='s15_similar'||kind==='s4_dynamics'?(r=>r.kind===kind?r:null)(bot.parse((kind==='s15_similar'?'чем заменить ':'есть ли прогресс в ')+what,{...ctx,asked:null})):null;
}
/* «ты можешь отменить последний подход?» — предложить и дать кнопку (законы бота, 23.12.2026); посмотреть — сразу показать */
const CAN=/^(?:(?:а|ну|слушай|амурио)[\s,]+)*(?:ты\s+)?(?:можешь|сможешь|умеешь|мо(?:г|гла) бы)(?:\s+(?:ли|ты|мне|пожалуйста))*\s+([а-я]+ть)(?:\s+(.+?))?[\s?.!]*$/;
const DOES={отменить:'отмени',убрать:'убери',удалить:'удали',стереть:'удали',вернуть:'верни',закончить:'закончи',завершить:'закончи',начать:'начни',показать:'покажи',открыть:'открой',добавить:'добавь',поставить:'поставь',заменить:'замени',поменять:'поменяй',исправить:'исправь',запланировать:'запланируй',перенести:'перенеси'};
function canYou(t,ctx){
 const m=CAN.exec(t),verb=m&&DOES[m[1]];if(!verb||ctx.pending||!m[2])return null;
 if(/^(?:отмени|убери|удали)$/.test(verb)&&/(?<![а-я])подход/.test(m[2])&&!last(current(ctx)))return say('Нечего отменить.','can');
 const said=verb+' '+m[2].replace(/^мне\s+/,''),r=bot.parse(said,ctx);
 if(WEAK.includes(r.kind)||r.kind==='empty')return null;
 return verb==='покажи'||verb==='открой'||bot.LOOKS.has(r.kind)?r:{kind:'ask',question:'Могу.',picks:[[m[1][0].toUpperCase()+m[1].slice(1)+' '+m[2].replace(/^мне\s+/,''),said]]};
}
/* «отмени последний подход», «отмени подход» — убрать его; раньше «отмени» искалось в справочнике */
const cancel=(t,ctx)=>/^(?:(?:ой|нет|а|ну|пожалуйста)[\s,]+)*отмени(?:ть)?\s+(?:последний\s+|этот\s+|мой\s+)*подход[\s.!]*$/.test(t)&&current(ctx)?inner('удали последний подход',ctx):null;
/* «сколько повторений я сделал» — о своих записях, а не о том, сколько их нужно */
const reps=(t,ctx)=>/^(?:(?:а|ну|и|скажи)[\s,]+)*сколько\s+(?:я\s+|всего\s+|уже\s+|было\s+)*повтор[а-я]*(?:\s+(?:я|всего|уже|было|вышло|получилось|сделал[аи]?|сегодня))*[\s?.!]*$/.test(t)&&!ctx.pending&&(ctx.active||/сделал|сегодня/.test(t))?{kind:'s10_status',what:ctx.active?'done':'summary',exerciseId:null}:null;
/* «жим 60 на 10, а сколько было в прошлый раз?»: подход записать, потом ответить. Раньше отвечал, а подход терялся молча.
   x — где кончается сделанное и начинается вопрос (HappyKnow.beside): «жим 60 на 10 сколько отдыхать», «пробежал 5 км, как быстрее восстановиться»
   теряли вопрос, «жим 60 на 10, это много?» — и подход (карта ситуаций, 228; 24.12.2026). Тогда в ответе ещё know — как спросить об этом базу
   знаний, и name — упражнение для вопроса без названия */
const BESIDE=[[/^(?:а |и |ну )*сколько (?:(?:мне|теперь|надо|нужно|лучше|минут|секунд) )*(?:отдыха(?!л)|отдохну|ждать)/,d=>d.sets?.some(s=>s.reps||s.weight)?'сколько отдыхать между подходами':'сколько отдыхать между тренировками'],
 [/(?:^| )(?:можно|нужно|стоит|надо|нормально|вредно|опасно) (?:ли )?(?:\S+ ){0,2}?(?:завтра|каждый день|ежедневно|снова|опять|подряд)(?: |$)/,()=>'можно ли тренироваться каждый день'],
 [/(?:^| )сколько раз в неделю(?! (?:я|мы|у меня|был|получ|выход|занимал|тренировал|бегал|дела))/,()=>'сколько раз в неделю тренироваться'],[/(?:^| )сколько калорий/,()=>'сколько калорий сжигает бег'],[/(?:^| )как (?:\S+ )?прогрессировать(?: |$)/,()=>'как прогрессировать'],
 [/(?:^| )(?:съесть|поесть|есть|выпить|пить) (?:\S+ )?после$|^(?:а |и |ну )*(?:что|чего) (?:(?:мне|теперь|лучше|бы|можно) )*(?:съесть|поесть)$/,()=>'что съесть после тренировки'],
 [/(?:^| )что (?:\S+ )?с?делать (?:сразу )?после (?:бега|пробежки|тренировки|зала)$/,()=>'нужна ли заминка после тренировки'],
 [/(?:^| )что (?:\S+ )?с?делать (?:сразу )?после(?: (?:этого|него|нее))?$/,d=>d.sets?.some(s=>s.reps||s.weight)?'':'нужна ли заминка после тренировки']];   // после подхода это вопрос о следующем
bot.factAsk=(text,ctx,x)=>{
 const made=said=>{if(ctx.pending||asks(low(said)))return null;const r=bot.parse(said,ctx),e=current(ctx);return r.kind==='copy'&&last(e)?{...r,exerciseId:e.id,sets:[last(e)]}:r.kind==='record'&&r.exerciseId&&!r.needs&&!r.ask&&!r.next&&!r.later?r:null;};
 /* план, чужой подход и подход без повторов в тренировку сразу не идут и с вопросом рядом: «завтра присед 80 на 5, сколько отдыхать» писалось сделанным.
    last — бот о нём спрашивает сам, и его вопрос остаётся последним */
 const unmade=said=>{
  if(ctx.pending||!/\d/.test(said))return null;const r=bot.parse(said,ctx),id=r.exerciseId||r.pending?.record?.exerciseId||named(low(said),{...ctx,active:null});
  if(r.kind==='s11_say'&&/^(?:alien|ahead)$/.test(r.what))return {exerciseId:id};
  return r.kind==='ask'&&(/^(?:either|where)$/.test(r.pending?.field)||r.pending?.field==='exercise'&&/^(?!(?:а|и|мне) ).*\d+ (?:на|по) \d/.test(low(said)))||r.kind==='record'&&r.ask?{exerciseId:id,sets:r.sets||r.pending?.record?.sets||[{reps:1}],last:true}:null;
 };
 /* привычка (x.habit): «каждый день делаю 50 отжиманий, это много» открывало расписание, «обычно жму 60 на 10, сколько отдыхать» писалось подходом.
    Ответить нужно, записывать и планировать нечего (24.12.2026) */
 const usual=x=>{const kind=x.habit&&!ctx.pending&&bot.parse(text,ctx).kind;return ['record','ask','s4_repeat','rest'].includes(kind)?{exerciseId:kind==='rest'?null:named(low(x.did),{...ctx,active:null}),rest:kind==='rest'}:null;};
 const m=/^(.*\d.*?)\s*[,.;!]\s*((?:(?:а|и|ну)\s+)?(?:сколько|какой|какая|какое|когда|что|как)(?![а-яё]).*)$/i.exec(String(text||'').trim()),r=m&&made(m[1]);
 const apart=r&&bot.parse(text,ctx).kind!=='record';                                                              // иначе вопрос о самом подходе понят целиком: «жим 60 на 10, сколько смог»
 if(apart&&/(?:в прошлый раз|в последний раз|до этого|раньше|прошлый раз)/i.test(m[2])&&!named(low(m[2]),ctx))return {fact:m[1],ask:'сколько было в прошлый раз '+nameOf(ctx,r.exerciseId)};
 const d=x&&!/рекорд/i.test(x.ask)&&!/(?:^| )(?:если|бы|чтобы|ли)(?: |$)/.test(low(x.did))?made(x.did)||unmade(x.did)||usual(x):null;   // «если сделаю жим 80 на 8, хватит?» — не подход
 // «сделал йогу 40 минут, это заменит растяжку»: упражнение из справочника названо только в вопросе, подход не о нём (25.12.2026)
 if(!d&&x&&!x.habit&&!ctx.pending&&!/(?:^| )(?:если|бы|чтобы)(?: |$)/.test(low(x.did))&&/\d|(?<![а-я])(?:час|полчаса|минут)/.test(low(x.did))&&!named(low(x.did),{...ctx,active:null})){
  const kind=bot.parse(text,ctx).kind;if(kind==='record'||kind==='notFound')return {fact:x.did,ask:x.ask.replace(/^(?:а|и|ну)\s+/i,''),know:'',name:'',last:false};
 }
 if(d){
  const q=low(x.bare||x.ask).replace(/[?.!,…]+/g,' ').trim(),b=BESIDE.find(z=>z[0].test(q)),name=d.exerciseId?nameOf(ctx,d.exerciseId):'',last=!!d.last,know=b?b[1](d):d.rest?'сколько отдыхать между подходами':'';
  if(name&&/(?:^| )(?:какие|что за) (?:\S+ )?мышцы|(?:^| )что (?:он|она|оно|это) (?:качает|прокачивает|тренирует)/.test(q))return {fact:x.did,ask:'какие мышцы работают '+name,last};
  return {fact:x.did,ask:x.ask.replace(/^(?:а|и|ну)\s+/i,''),know:know&&x.about?x.about+', '+know:know,name:name.toLowerCase().split(/[\s,(]/)[0],last};   // «у меня гипертония, сколько отдыхать»: базу спрашиваем вместе с болезнью, норма для здорового тут не ответ (25.12.2026)
 }
 return apart?{fact:m[1],ask:m[2].replace(/^(?:а|и|ну)\s+/i,'')}:null;
};
/* Часть фразы рядом со справкой о лекарстве («жим 60 на 10, пропустил таблетку»): '' — не запись Sport (еда, сон, самочувствие),
   'last' — Sport о ней ещё спросит, иначе 'own' (25.12.2026) */
bot.ownFact=(said,ctx)=>{
 if(ctx.pending)return '';
 const r=bot.parse(said,ctx);
 return r.kind==='ask'&&r.pending||r.kind==='record'&&(r.ask||r.needs)?'last':['record','copy','edit','s12_past','s4_repeat','s13_planDay','plan','rest','finish','measure'].includes(r.kind)?'own':'';
};
/* …а это Sport не пишет: «Не записал: «пропустил таблетку» (это в Amurio Day), «выпил кофе» (это в Amurio Meal).»
   Слова, в которых записывать нечего («кажется», «с чего начать», «купил новые»), не называем */
const ATE=/(?<![а-я])съел[аи]?(?![а-я])/,WORKED=/(?<![а-я])(?:(?:по|от)?работал|устал)[аи]?(?![а-я])/,MADE=/\d|(?<![а-я])сделал[аи]?(?![а-я])/;
bot.notOwn=(missed,list)=>{
 const where=t=>isLife(t)||WORKED.test(t)?'Day':isFood(t)||ATE.test(t)?'Meal':'';
 const all=(missed?[[missed,'Day']]:[]).concat(list.map(x=>[x,where(low(x))]).filter(([x,app])=>app||MADE.test(low(x))));
 return all.length?'Не записал: '+all.map(([x,app])=>'«'+x+'»'+(app?' (это в Amurio '+app+')':'')).join(', ')+'.':'';
};
/* «запомни, я не делаю становую», «всегда записывай вес в фунтах»: правил на будущее бот не хранит и не делает вид, что понял */
const RULE=/^(?:(?:а|ну|и|пожалуйста|слушай)[\s,]+)*(?:запомни(?:те)?|имей(?:те)? в виду|на будущее|впредь|всегда (?:записыва|счита|став|пиш|отмеча|округл|добавля|предлага|показыва)[а-я]*)(?![а-я])/;
const rule=(t,ctx)=>RULE.test(t)&&!ctx.pending&&!/\d/.test(t)?say('Запоминать такие правила пока не умею. Ничего не записал.','rule'):null;
/* Вопрос ничего не записывает, не отмечает и не заводит: «когда я делал жим 80 на 8» писало новый подход, «сколько подходов я сделал за месяц» посреди тренировки ставило отметку следующему подходу,
   «который час» предлагало создать упражнение, «сколько пить воды на тренировке» открывало счётчики */
const ONLYASK=/^(?:(?:а|ну|и|слушай|скажи|подскажи)[\s,]+)*(?:сколько|который|когда|почему|зачем|кто|где|куда|чей)(?![а-я-])/;
const calm=(r,t)=>ONLYASK.test(t)&&(r.kind==='record'&&!/[.,;?!]\s+\S/.test(t)&&!twoDeeds(t)||/^(?:s2_setDone|finish|pause|resume|remove|undo|copy|nextWeight|saveProgram|notFound)$/.test(r.kind)||r.kind==='s3_counter'&&/^[^,.]*сколько\s+(?:\S+\s+){0,2}?(?:пить|есть|спать|отдыхать|делать|нужно|надо|стоит|лучше)(?![а-я])/.test(t));
/* Диктовка теряет знак «?», и вопрос писался подходом: «пульс 150 на беге это нормально», «нужен ли отдых после ног», «80 кг в приседе это много или мало».
   Смотрим часть фразы, где сам вопрос: «жим 60 на 10, нормально ли это» — подход, а «нормально ли жать 60 на 10» — нет. «Сколько смог», «как обычно», «это максимум» — рассказ. */
const TO='(?<![а-я])(?!(?:пять|шесть|девять|десять|[а-я]+дцать|опять|чуть|хоть|почти|часть|четверть|треть|ночь|помощь|кисть|кость|[а-я]+ость)(?![а-я]))[а-я]+(?:ть|ться|ти|тись|чь)(?![а-я])',SO='много|мало|норма|нормально|норм|опасно|вредно|полезно|плохо|хорошо';
const WONDER=[/^(?:(?:а|и|ну)\s+)*(?:в\s+чем\s+(?:есть|содерж|много|больше|мало|польза|вред|разница|смысл|отличи)|правило\s)/,{test:x=>{const m=/(?<![а-я])(?<!то )(?<!вряд )(?<!едва )ли(?![а-я])/.exec(x);return !!m&&!WHOLE.test(x.slice(0,m.index));}},new RegExp('(?:^|\\s)можно\\s+(?!запис|отме|добав|внес|постав|убра|удал|исправ|поправ)'+TO),/^(?:(?:а|и|ну)\s+)*(?:что|чего)\s+(?:лучше|полезнее|эффективнее|важнее)(?![а-я])/,/^(?:(?:а|и|ну)\s+)*(?:с|со|на|при|до|от|в|во|после|через|за)\s+как(?:ой|ого|ом|им|их|ую|ие)(?![а-я])/,
 new RegExp('(?:^|\\s)сколько\\s+(?:\\S+\\s+){0,3}?(?:'+TO+'|нужно|надо|стоит|лучше|можно)|(?:^|\\s)сколько\\s+(?:минут|секунд|раз|подходов|повтор[а-я]*|часов|дней|времени|калорий)$'),
 new RegExp('(?:^|\\s)как(?:ой|ая|ое|ие|ую)?\\s+(?:\\S+\\s+){0,2}?'+TO),new RegExp('(?:^|\\s)'+TO+'(?:\\s+\\S+){0,3}?\\s+(?:(?:или\\s+)?(?:можно|нельзя)|норм|нормально|вредно|опасно|полезно)$'),
 /\s(?:какой|какая|какое|какие)$|\sили\s+нет$|\s(?:симптом[а-я]*|признаки|причины|польза|вред)$/,/^(?:перетрен|бег|тренировк|зал|спорт|присед|отжим|планк|растяжк|кардио)[а-я]*\s+при\s+(?:простуд|температур|грипп|орви|болезн|беременност|диабет|давлени|насморк|кашл|похмель|варикоз|грыж)[а-я]*$/];
const WONDER_IF=[new RegExp('(?:^|\\s)это\\s+(?:(?:очень|слишком|вообще)\\s+)?(?:'+SO+'|как(?:ой|ая|ое|ие)|сколько)(?:\\s+(?:или|для)\\s.*|\\s+\\S+)?$'),new RegExp('^а\\s.*\\s(?:'+SO+'|хватит|достаточно)$'),/(?:в неделю|в день|подход[а-я]*|минут[а-я]*)\s+(?:хватит|достаточно)$/];
const TOLD=/сколько\s+(?:\S+\s+)?(?:смог|мог|получ|выш|успе|хватил|влез|было|сил)|не (?:знаю|помню|уверен|понял|понимаю)|можно ли (?:запис|отме|добав|внес)|(?<![а-я])(?:смог(?:ла|ли)?|удалось|получилось|сделал[аи]?|отдохнуть)(?![а-я])/,NUM='(?:\\d+(?:[.,]\\d+)?|пять|шесть|семь|восемь|девять|десять|[а-я]+дцать(?: [а-я]+)?|сорок(?: [а-я]+)?|[а-я]+десят(?: [а-я]+)?|девяносто(?: [а-я]+)?|сто(?: [а-я]+){0,2})',WHOLE=new RegExp(NUM+'\\s*(?:кг\\s*)?(?:на|по|x|х|×)\\s*'+NUM);
function wonder(t,ctx,r){
 if(ctx.pending)return false;
 // «планка минута это много» — подход уже сделан; «пульс 150 на беге это нормально» и «жим 100 кг это какой уровень» — нет
 const done=r.kind==='record'&&!r.ask&&!r.needs&&!/пульс/.test(t)||WHOLE.test(t);
 const parts=t.split(/\s*[,;.!](?!\d)\s*/).filter(Boolean),ask=x=>!TOLD.test(x)&&(WONDER.some(w=>w.test(x))||!done&&WONDER_IF.some(w=>w.test(x)));
 return parts.some(ask)&&!parts.some(x=>!ask(x)&&(WHOLE.test(x)||counted(x)&&named(x,ctx)));
}
/* «можно ли качаться каждый день», «буду тренироваться два раза в день каждый день» */
function daily(t){
 if(!re(TRAIN+'|трениру[а-я]*|тренить|кача[а-я]*|бег[а-я]*').test(t))return null;
 const every=/кажд[а-я]+ день|ежедневно|без (?:выходных|отдыха|перерывов)|(?:два|три|2|3|несколько) раза? в день|дважды в день/.test(t);if(!every)return null;
 return /(?:^|\s)(?:можно|нужно|стоит|надо|полезно|вредно|нормально|опасно|безопасно)(?![а-я])/.test(t)||/раза? в день|дважды в день|без (?:выходных|отдыха)/.test(t)&&/(?:^|\s)(?:буду|хочу|собираюсь|планирую|решил[аи]?|начну)(?![а-я])/.test(t)?question('можно ли тренироваться каждый день'):null;
}
/* программы, цели, расписание */
function programs(t,ctx){
 if(/^(?:(?:а|ну|я|моя|мне|поставь|поставить|хочу|запиши|пусть|будет)\s+)*(?:цель|целью|в цель)(?:\s*[:—–-])?\s+(?:на неделю\s+)?(?:тренироваться\s+|заниматься\s+|ходить в зал\s+|делать\s+)?(?:по\s+)?(\S+)\s+(?:раза?\s+в\s+недел|трениров[а-я]+\s+(?:в|на|за)\s+недел|раза?\s+в\s+месяц|трениров[а-я]+\s+(?:в|на|за)\s+месяц)/.test(t)
  ||/^(?:(?:а|ну|я)\s+)*(?:хочу|буду|планирую|собираюсь|решил[аи]?)\s+(?:тренироваться\s+|заниматься\s+|ходить в зал\s+|делать\s+)?(?:по\s+)?(?:\d|один|одну|два|две|три|четыре|пять|шесть|семь)\s+(?:раза?\s+в\s+недел|трениров[а-я]+\s+(?:в|на|за)\s+недел)[а-я]*[\s.!]*$/.test(t))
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
const BEGIN='открой|начни|начинаем|начнем|начать|запусти|стартуй|покажи|поставь|запланируй|составь|создай|собери|закончи|заверши|потрен[а-я]*|позанима[а-я]*|покача[а-я]*';   // просьба о тренировке: «по настроению потренить, открой пустую»
function others(t,ctx,text){
 if(asks(t)||!isFood(t)&&!isLife(t)||ctx.pending?.record||re(BEGIN).test(t))return null;
 const x0=t.replace(/^(?:(?:а|ну|и|так|в общем|короче|разложи сам[аои]?|запиши|слушай)[\s,:.—–-]+)+/,'');
 const parts=x0.split(/\s*[,;]\s*|\s*\.\s+|\s+(?=(?:потом|затем|после этого|а потом|и потом)\s)|\s+и\s+(?=(?:съел|выпил|поел|попил|перекусил|позавтракал|пообедал|поужинал|лег|проснул|встал)[а-я]*(?![а-я]))/).map(x=>x.replace(/^(?:(?:и|а|потом|затем|после этого|еще|дальше)\s+)+/,'').trim()).filter(Boolean);
 const life=[],food=[],rest=[];let was=null,own=false;
 for(const p of parts){
  const id=named(p,{...ctx,active:null}),sport=id&&(/\d/.test(p)||bot.tokenize(bot.clean(p)).some(k=>k.n!=null)||DID.test(p));
  if(sport||!isFood(p)&&!isLife(p)){   // «съел банан, яблоко»: перечисление продолжает еду
   own=own||!!sport;
   if(!sport&&was===food&&!/\d/.test(p)&&p.split(' ').length<=2){food.push(p);continue;}
   rest.push(p);was=rest;continue;}
  was=isFood(p)&&!isLife(p)?food:life;was.push(p);
 }
 if(!life.length&&!food.length||own&&parts.length<2)return null;
 if(!own&&(!life.length&&!(food.length&&parts.length>1)||ctx.pending||/^(?:таймер|цель|счетчик|вес)/.test(t)))return null;   // одна еда — это счётчики
 const all=rest.join(', '),r=own?ways(all,ctx)||inner(all,ctx):null;if(r&&!['record','s12_past'].includes(r.kind))return null;
 let gym=false;if(!own)for(const p of rest)if(re(TRAIN+'|спортзал[а-я]*').test(p))gym=true;else life.push(p);
 const said=String(text).replace(/\s+/g,' ').trim(),as=p=>{const i=t.indexOf(p);return said.length===t.length&&i>=0?said.slice(i,i+p.length):p;},list=a=>a.sort((x,y)=>t.indexOf(x)-t.indexOf(y)).map(p=>'«'+as(p)+'»').join(', ').replace(/, (?=«[^«]*»$)/,' и ');
 const also='Не записал: '+[food.length?list(food)+' (это в Amurio Meal)':'',life.length?list(life)+' (это в Amurio Day)':''].filter(Boolean).join(', ')+'.',to=r?.kind==='record'?r:null;
 if(!r)return say(also+(gym?' Тренировку скажи подходами, например «присед 60 на 10».':''),'other');
 if(to){to.also=to.also?to.also+' '+also:also;return to;}
 return {kind:'s15_both',list:[r,say(also,'other')]};
}

/* ---------- те же просьбы другими словами (перепроверка 23.12.2026): ответ — тот, что бот уже знает ---------- */
const PRAISE=/^(?:(?:ну|вот|да|о|ого|вау|теперь|все|ты|бот|какой|какая|просто|очень|сегодня|это)[\s,]+)*(?:умница|молодчина|молодец[\s,]+(?:так и .+|все .+|отлично .+|хорошо .+)|(?:отличн|хорош|классн|прекрасн|крут)(?:ый|ий|ая|ое|ой)\s+(?:вопрос|ответ|бот|помощник)|(?:отлично|хорошо|правильно|верно|классно|супер|четко|точно)\s+(?:все\s+)?(?:запис(?:ал|ываешь|ано)|понял|понимаешь|посчитал|работаешь)|так и (?:записывай|пиши|запиши|продолжай)|теперь все (?:верно|правильно|так)|вот теперь (?:все )?(?:верно|правильно|так)|так держать|продолжай в том же духе)(?:[\s,]+(?:так и (?:записывай|пиши)|спасибо|молодец|бот|так держать|все верно))*[\s.!]*$/;
const WHERE=/^(?:(?:а|ну|и|подскажи|скажи|покажи)[\s,]+)*(?:где|куда|как)\s+(?:(?:мне|можно|я|могу|тут|здесь)\s+)*(?:(?:посмотреть|найти|увидеть|смотреть|глянуть|открыть|лежат|лежит|хранятся|хранится|искать|зайти в|попасть в)\s+)?(?:(?:мои|все|свои)\s+)*(?:(?:прошл|стар|записанн|прежн|предыдущ)[а-я]+\s+тренировки|тренировки|истори[яюи](?:\s+(?:моих\s+)?тренировок)?|журнал(?:\s+тренировок)?)(?:\s+за\s+[а-я]+(?:\s+[а-я]+)?)?[\s?.!]*$/;
const HOWTO=/^(?:(?:а|ну|и|подскажи|скажи)[\s,]+)*как\s+(?:(?:мне|можно|тут|здесь|я|могу)\s+)*(?:удалить|убрать|стереть|исправить|поправить|изменить|поменять|отменить|вернуть|записать|записывать|добавить|внести|отметить)\s+(?:(?:последн|нов|прошл|неправильн|лишн|прежн)[а-я]+\s+|этот\s+|свой\s+)*(?:подход[а-я]*|веса?|повтор[а-я]*|запись|тренировк[а-я]+|упражнени[а-я]+|заметк[а-я]+)[\s?.!]*$/;
const TECH=/^(?:(?:а|ну|и|подскажи|покажи|расскажи|напомни|скажи)[\s,]+)*(?:как\s+(?:(?:мне|нужно|надо|лучше)\s+)*правильно|как(?:ая|ова)?\s+(?:правильная\s+)?техника(?:\s+выполнения)?|правильная\s+техника(?:\s+выполнения)?)\s+(?:(?:делать|выполнять|делается|сделать)\s+)?(.{3,40}?)[\s?.!]*$/;
const MORE=/^(?:(?:а|ну|и|подскажи|скажи)[\s,]+)*(?:на\s+)?сколько\s+(?:(?:мне|лучше|можно|надо|нужно|бы|кг|килограмм)\s+)*(?:прибавить|прибавлять|добавить|добавлять|накинуть|увеличить|увеличивать|поднять)(?:\s+веса?)?\s+(?:в|на)\s+(.{3,40}?)(?:\s+(?:в следующий раз|сегодня))?[\s?.!]*$/;
const NOEX=/^(?:(?:а|ну|у вас|у тебя|здесь|тут|в базе|в справочнике|в приложении|почему)\s+)*(?:нет|нету|не хватает|не нашел|не нашла|не могу найти)\s+(?:такого\s+)?упражнени[а-я]+\s+(.{3,40}?)(?:[\s,.]+(?:добавь(?:те)?|добавить|можно добавить|нужно добавить|пожалуйста))*[\s?.!]*$/;
const UNLESS=/^(?:(?:и|а|ну|пожалуйста)\s+)*(?:запиши|отметь|добавь|внеси)\s+(.{3,60}?)[\s,]+если\s+(?:(?:я|ты|его|ее|это|там|еще|вдруг)\s+)*не(?:т|\s+(?:запис|отмет|отмеч|добав|внес)[а-я]*)(?:\s+(?:еще|уже))?[\s.!]*$/;
const GEN={'понедельничн':'понедельника','вторничн':'вторника','четвергов':'четверга','пятничн':'пятницы','субботн':'субботы','воскресн':'воскресенья'};
function ways(t,ctx){
 if(ctx.pending)return null;
 const as=x=>inner(x,{...ctx,pending:null});let m;
 if(PRAISE.test(t))return say('Рад помочь!','praise');
 if(WHERE.test(t))return {kind:'s8_openJournal'};
 if(HOWTO.test(t)){const r=as('что ты умеешь');return r.kind==='s11_say'?r:null;}
 if((m=TECH.exec(t))&&!/дыш|отдых|размин|восстан|питат|пить|спать|бол[еия]|если|когда|чтобы|сколько/.test(m[1])){   // «как правильно приседать» — инструкция упражнения
  let x=m[1];for(const [f,to] of FORMS)if(to)x=x.replace(new RegExp('^(?:'+f+')'+E),to);
  const id=named(x,{...ctx,active:null});return id&&lib(ctx,id)?.profile!=='distance_time'?{kind:'s3_instructions',exerciseId:id}:null;
 }
 if((m=MORE.exec(t))&&named(m[1],{...ctx,active:null})){const r=as('сколько мне ставить в '+m[1]+' в следующий раз');return r.kind==='advice'?r:null;}   // «на сколько прибавить в жиме»
 if(m=NOEX.exec(t)){const id=named(m[1],{...ctx,active:null});return id?{kind:'s3_instructions',exerciseId:id}:{kind:'notFound',reply:W().replies.notFound,action:W().replies.createOwn,name:m[1]};}
 if(m=UNLESS.exec(t)){   // «запиши присед, если не записал»: сначала смотрит записи
  const id=named(m[1],{...ctx,active:null});if(!id)return null;
  const s=last(ctx.active?.exercises.findLast(e=>e.id===id)),r=as(m[1]),n=r.kind==='record'&&!r.weightFromPast&&!r.fromLast?r.sets[0]:null;
  if(!s||n&&!['weight','reps','seconds','distance'].every(k=>n[k]==null||n[k]===s[k]))return r;
  return say('Уже есть: '+nameOf(ctx,id)+', '+(s.weight>0?show(s.weight)+' кг'+(s.reps>0?' × '+s.reps:''):s.reps>0?s.reps+' раз':'подход')+'.','already');
 }
 if(m=/^(?:(?:а|ну|и|пожалуйста)\s+)*перенеси\s+(?:мою\s+)?(понедельничн|вторничн|четвергов|пятничн|субботн|воскресн)[а-я]+\s+[а-я]+\s+(на\s+.+)$/.exec(t)){const r=as('перенеси тренировку с '+GEN[m[1]]+' '+m[2]);return r.kind==='s4_move'?r:null;}
 if(m=/^(?:(?:а|ну|и|пожалуйста)\s+)*перенеси\s+(?:мою\s+)?[а-я]+\s+со?\s+(понедельника|вторника|среды|четверга|пятницы|субботы|воскресенья)\s+(на\s+.+)$/.exec(t)){const r=as('перенеси тренировку с '+m[1]+' '+m[2]);return r.kind==='s4_move'?r:null;}
 if(m=new RegExp('^((?:(?:я|а|ну|и|сегодня|сейчас|утром|теперь)\\s+)*вешу)\\s+('+N()+')\\s+и\\s+('+N()+')(?:\\s*(?:кг|кило[а-я]*))?[\\s.!]*$').exec(t)){const a=num(m[2]),b=num(m[3]);return a>=30&&a%1===0&&b>0&&b<10&&b%1===0?as(m[1]+' '+a+','+b):null;}   // «вешу 79 и 2»
 const AGE='(?:(?:мне\\s+)?'+N()+'\\s+(?:лет|год[а]?)|(?:мой\\s+)?рост\\s+'+N()+'(?:\\s*(?:см|сантиметр[а-я]*))?)';
 if(new RegExp('^(?:(?:а|ну|и|я|у меня|кстати)[\\s,]+)*'+AGE+'(?:[\\s,]+(?:и\\s+)?'+AGE+')*[\\s.!]*$').test(t))return {kind:'refuse',reply:W().replies.refuse};   // не упражнение «рост»
 if(/по часам|на часах|часы показ/.test(t)&&(m=new RegExp('^(?:(?:а|и|ну|я|по часам|на часах|часы показали|всего)[\\s,:]+)*(?:занимал(?:ся|ась)|тренировал(?:ся|ась)|(?:тренировка|занятие)(?:\\s+(?:была|было|шла|шло|длилась|длилось|заняла|заняло|вышла|вышло))?)\\s+(?:(?:всего|ровно|около|примерно)\\s+)*('+N()+'\\s*(?:минут[а-я]*|мин|час[а-я]*)(?:\\s+'+N()+'\\s*(?:минут[а-я]*|мин))?|час|полчаса|полтора часа)(?:\\s+(?:по часам|на часах))?[\\s.!]*$').exec(t)))return as('по часам тренировка шла '+m[1]);
 // «в девять присед 90 на 6»: время — в заметку, подход — в тренировку
 if(m=new RegExp('^((?:(?:сегодня|утром|днем|вечером|где-то|примерно|около|а|и|ну|потом)\\s+)*)(в\\s+('+N()+')(?:[:.]\\d\\d)?(?:\\s+(?:утра|дня|вечера|часов|часа|час))?)\\s+(?:я\\s+)?(?:с?делал[аи]?\\s+|был[аои]?\\s+|начал[аи]?\\s+)?([а-я].+)$').exec(t)){
  const h=num(m[3]);if(!(h>=1&&h<=24)||/^(?:подход|раз|повтор|сери|минут|секунд|кг|кило|км|метр|круг|этап|утра|дня|вечера|час|и\s)/.test(m[4])||asks(t)||!bot.tokenize(bot.clean(m[4])).some(k=>k.n!=null))return null;
  const r=as(m[4]);if(r.kind!=='record'||!r.exerciseId||r.ask)return null;
  r.effort=[r.effort,'был '+m[2]].filter(Boolean).join(', ');return r;
 }
 // «я вчера приседал?», «делал ли я жим в пятницу?» — записи того дня
 if((/\?/.test(t)||/(?:^|\s)ли(?:\s|$)/.test(t))&&DID.test(t)&&!FUTURE.test(t)&&!/^(?:(?:а|ну|и|скажи)[\s,]+)*(?:что|как|сколько|когда|почему|зачем|где|какой|какая|какое|какие|чем|можно|нужно)(?![а-я])/.test(t)){
  if(/(?<![а-я])сегодня(?![а-я])/.test(t))return {kind:'s10_status',what:ctx.active?'done':'summary',exerciseId:null};
  const d=new RegExp(B+'(?:(?:в|во|за)\\s+)?('+DAY+')'+E).exec(t),ref=d&&dayRef(d[1],ctx),id=ref&&alone(t.replace(d[0],' '),ctx);if(ref)return {kind:'s15_day',...ref,...(id?{ids:[id]}:{})};
 }
 return null;
}

/* ---------- отдых между подходами одной фразы ---------- */
function between(r,t){
 if(!/между\s+(?:ними|подходами|сетами)/.test(t))return r;
 for(let x=r,n=0;x;x=x.next){if(x.kind==='record')n=x.sets.length;else if(x.kind==='rest'&&n>1)x.between=n;}
 return r;
}

/* ---------- 8. короткие слова после записи ---------- */
const REPS='(?:\\s*(?:раз[а]?|повтор[а-я]*))?',SLIP='ой|упс|(?:я\\s+)?(?:ошиб(?:ся|лась)|оговорил(?:ся|ась)|перепутал[аи]?|спутал[аи]?)|ошибка|извини(?:те)?|прости(?:те)?|на самом деле|вообще-то|вернее|точнее|то есть|я\\s+(?:же\\s+)?(?:говорил|сказал|диктовал|имел в виду)[аи]?|я\\s+имела в виду';
/* «нет, 6» после «пробежал 5 км» — шесть километров, а не шесть минут, записанных в метры */
function runFix(t,ctx){
 const s=last(current(ctx));if(!(s.distance>0)||s.weight>0)return null;
 const m=new RegExp('^((?:(?:нет|а|ну|кажется|'+SLIP+')[\\s,.!]+)*)(?:(?:это|было|там|только)\\s+)*(?:не\\s+('+N()+')[\\s,]+а\\s+)?('+N()+')[\\s.!]*$').exec(t);
 if(!m||!m[1]&&!m[2])return null;
 const n=num(m[3]),was=m[2]?num(m[2]):null;if(!(n>0))return null;
 const list=[['distance',s.distance/1000,1000],['seconds',(s.seconds||0)/60,60],['distance',s.distance,1]].filter(x=>x[1]>0),far=x=>Math.abs(Math.log((was||n)/x[1]));
 const best=list.reduce((a,b)=>far(b)<far(a)?b:a);return {kind:'edit',target:'last',changes:{[best[0]]:Math.round(n*best[2]*1000)/1000}};
}
/* названо другое упражнение: подход переезжает в него; «тяга в наклоне» без снаряда — та, что была в прошлый раз */
function moved(x,ctx){
 if(/\d/.test(bot.clean(x))||bot.tokenize(bot.clean(x)).some(k=>k.n!=null))return null;
 const r=named(x,ctx)?null:inner(x,{...ctx,pending:null}),own=!(last(current(ctx))?.weight>0)&&!/штанг|гантел|гир|тренаж|смит/.test(x),said=named(x,ctx)||r?.pending?.record?.exerciseId||null;
 const id=own&&W().exercises.find(k=>k.loadedId===said&&k.id)?.id||said;   // «ой, это приседания были» после 20 без веса — приседания своим весом (01.01.2027)
 return id&&id!==current(ctx).id?{kind:'edit',target:'last',changes:{},exerciseId:id}:null;
}
/* «не на 8, а на 10» — повторы, а не «8 кг на 10»; «ой, 75», «на самом деле 75», «я ошибся, 75» — поправка последнего подхода */
function oops(t,ctx){
 if(!last(current(ctx))||ctx.pending||asks(t))return null;
 const run=runFix(t,ctx);if(run)return run;
 const by=new RegExp('^((?:(?:нет|ой|а)[\\s,]+)*)не\\s+(?:на|по)\\s+('+N()+')'+REPS+'[\\s,]+а\\s+(?:на|по)\\s+('+N()+')'+REPS+'[\\s.!]*$').exec(t);
 if(by&&num(by[2])!=null&&num(by[3])!=null)return inner('не '+show(num(by[2]))+' раз, а '+show(num(by[3]))+' раз',ctx);
 if(new RegExp('^(?:(?:а|ну|но|нет|так|кажется|я)[\\s,]+)*(?:'+SLIP+')[\\s.!,…]*$').test(t))return inner('неправильно',ctx);
 const m=new RegExp('^(?:(?:а|ну|но|нет|так|кажется)[\\s,]+)*(?:'+SLIP+')[\\s,.!…:—–-]+(?:(?:там|тут|я|это|был[аои]?|должно быть|надо|нужно|сделал[аи]?|только|нет)[\\s,]+)*(.+)$').exec(t);
 if(!m)return null;
 const x=TIDY(m[1]),id=named(x,ctx),all=total(x,ctx);if(all)return all;
 const other=moved(x,ctx);if(other)return other;                                                             // «прости, это была тяга в наклоне»
 if(id?new RegExp(N()).test(x.replace(/^\D+$/,'')):!new RegExp('^(?:на\\s+)?'+N()+'(?:\\s*(?:кг|кило[а-я]*|раз[а]?|повтор[а-я]*|минут[а-я]*|секунд[а-я]*|км|километр[а-я]*|метр[а-я]*))?(?:\\s*(?:на|по|x|х|×)\\s*'+N()+REPS+')?$').test(x))return !/\d/.test(bot.clean(x))&&inner(x,{...ctx,active:null}).pending?.field==='exercise'?inner('неправильно',ctx):null;
 const r=inner('нет, '+x,ctx);return r.kind==='edit'||r.kind==='ask'?r:null;
}
/* «не жим» — упражнение названо не то; «ты не понял», «ерунда какая-то» — тоже про последнюю запись */
const UNHAPPY=/^(?:(?:ой|а|ну|но|да|нет|опять|снова|это|что за|какая-то|бот)[\s,.!]+)*(?:(?:ты |вы )?(?:меня )?(?:не (?:понял|так понял|то понял|правильно понял)|неправильно понял|неверно понял)|(?:я )?не (?:это|то|об этом|про это|так) (?:просил|сказал|говорил|имел в виду)[аи]?|(?:я )?(?:просил|сказал|говорил)[аи]? не (?:это|то|так)|вес (?:был )?не (?:тот|такой)|не тот вес|(?:повторов|раз|вес|веса|подходов) был[аои]? (?:больше|меньше)|не столько|ерунда|чушь|бред|фигня|глупость)(?: какая-то| какой-то)?[\s.!]*$/;
function wrong(t,ctx){
 if(ctx.pending||!last(current(ctx)))return null;
 const m=/^(?:(?:нет|это|ой|а|был[аои]?)[\s,]+)*не\s+([а-я -]{3,30}?)[\s.!]*$/.exec(t);
 return UNHAPPY.test(t)||m&&named(m[1],ctx)===current(ctx).id&&!/^(?:[а-я]+(?:ай|яй|уй|ой|ить|ать|ять|еть|ишь|ешь|ал|ил|ел)[аи]?|буду|хочу|могу|надо|нужно)(?:\s|$)/.test(m[1])?inner('неправильно',ctx):null;
}
/* «Это не я», «это муж делал», «не я, а брат», «это подход друга» сразу после записи — подход чужой: убираем его, а «отмени» вернёт (карта ситуаций 220; 25.12.2026) */
const THEIRS='(?:\\s+(?:был[аои]?|[а-я]*делал[аи]?|показывал[аи]?|'+THEYDO+'))?';
const NOTME=new RegExp('^(?:(?:ой|нет|а|ну|стоп|подожди|блин)[\\s,.]+)*(?:'+
 '(?:(?:это|подход)\\s+)?(?:был[аои]?\\s+)?не\\s+(?:я'+THEIRS+'|мо(?:й|е|я)(?:\\s+подход)?)(?:[\\s,]+(?:а\\s+)?(?:это\\s+)?'+KIN+THEIRS+')?|'+
 '(?:это|подход)\\s+(?:(?:был[аои]?|показывал[аи]?|'+THEYDO+')\\s+)?'+KIN+THEIRS+'(?:[\\s,]+(?:а\\s+)?не\\s+я)?|'+
 'это\\s+(?:был\\s+)?(?:подход\\s+)?'+KINS+'(?:[\\s,]+(?:а\\s+)?не\\s+мой)?)[\\s.!]*$');
const notMe=(t,ctx)=>NOTME.test(t)&&!ctx.pending&&last(current(ctx))?{kind:'remove',target:'last',...(ctx.lastRecord?.count>1?{count:ctx.lastRecord.count}:{})}:null;
/* «Бег 5 км за 30 минут», потом «за 28», «ой, за 28 минут» — другое время той же дистанции, а не вторая пробежка (25.12.2026) */
function retime(t,ctx){
 const e=current(ctx),s=last(e);if(ctx.pending||!(s?.distance>0&&s.seconds>0))return null;
 const n='(?:'+N()+')',time='(?:'+n+'(?:\\s*(?:мин|сек|час)[а-я]*)?(?:\\s+(?:и\\s+)?'+n+'(?:\\s*(?:мин|сек)[а-я]*)?)?|полчаса|полтора\\s+часа|час(?:\\s+'+n+'(?:\\s*мин[а-я]*)?)?)';
 const m=new RegExp('^(?:(?:ой|нет|а|ну|это|было|вернее|точнее)[\\s,]+)*((?:за\\s+)?\\d{1,2}(?::\\d{2}){1,2}|за\\s+'+time+')(?:[\\s,]+а\\s+не\\s+(?:за\\s+)?'+time+')?[\\s.!]*$').exec(t);if(!m)return null;
 const c={...ctx,active:null},r=inner(short(nameOf(ctx,e.id).toLowerCase()+' '+show(s.distance/1000)+' км '+m[1].replace(/^(?=\d)/,'за '),c),c),x=r.kind==='record'&&r.sets.length===1&&r.sets[0];
 return x&&x.seconds>0&&x.distance===s.distance?{kind:'edit',target:'last',changes:{seconds:x.seconds}}:null;
}
/* «верно», «да» после записи — согласие, как «хорошо» и «ок»: отвечать нечего */
const AGREE=/^(?:(?:да|ну|ага|угу|вс[её]|именно|точно)[\s,.!]+)*(?:да|ага|угу|верно|правильно|точно|именно|вс[её] (?:верно|правильно|так|точно)|так и есть|подтверждаю)[\s.!]*$/;
const agree=(t,ctx)=>AGREE.test(t)&&!ctx.pending&&last(current(ctx))?{kind:'empty'}:null;
/* «3 таких», «и так три раза» — всего столько одинаковых подходов; «ещё 2 таких» — ещё столько */
function total(t,ctx){
 const e=current(ctx),s=last(e);if(!s||ctx.pending)return null;
 const more=new RegExp('^(?:(?:и|а|ну|потом|сделал[аи]?)\\s+)*еще\\s+('+N()+')\\s+(?:таких|так)(?:\\s+же)?(?:\\s+подход[а-я]*|\\s+раз[а]?)?[\\s.!]*$').exec(t);
 if(more){const n=num(more[1]);return n>0&&n<=20?{kind:'copy',target:'last',count:n}:null;}
 const m=new RegExp('^(?:(?:и|а|ну|всего|итого|сделал[аи]?|было)\\s+)*(?:('+N()+')\\s+таких(?:\\s+же)?(?:\\s+подход[а-я]*)?|таких(?:\\s+подход[а-я]*)?\\s+('+N()+')|так\\s+('+N()+')\\s+(?:раз[а]?|подход[а-я]*)|всего\\s+('+N()+')\\s+подход[а-я]*|('+N()+')\\s+подход[а-я]*)[\\s.!]*$').exec(t);
 if(!m||m[5]&&!/^(?:всего|итого)/.test(t)&&ctx.plain)return null;
 const n=num(m[1]||m[2]||m[3]||m[4]||m[5]),same=x=>['weight','reps','seconds','distance'].every(k=>(x[k]||0)===(s[k]||0)),done=e.sets.filter(x=>x.done);let k=0;while(k<done.length&&same(done[done.length-1-k]))k++;
 return n>k&&n<=20?{kind:'copy',target:'last',count:n-k}:null;
}
/* «с паузой», «узким хватом», «на наклонной», «с поясом» — как сделан последний подход: другой вариант упражнения, если он есть в справочнике, иначе заметка */
const HOW=/^(?:(?:и|а|ну|это|был[аои]?|делал[аи]?|сделал[аи]?|вс[её]|подход|кстати|чуть|немного)\s+)*(?:с(?:о)?\s+(?:небольшой\s+|короткой\s+|длинной\s+)?(?:паузой|остановкой|задержкой)(?:\s+(?:внизу|вверху|наверху|на груди|в (?:нижней|верхней) точке|(?:\d+|одну|две|три|четыре|пять) секунд[а-я]*))*|(?:с|со|без)\s+(?:пояс[а-я]*|лямк[а-я]*|лямок|экипировк[а-я]*|бинт[а-я]*|магнези[а-я]*|цепями|цепей|моста|мостом|читинг[а-я]*|отрыв[а-я]*|паузы|остановк[а-я]*)|(?:в\s+)?(?:медленн[а-я]+|быстр[а-я]+)(?:\s+темп[а-я]*)?(?:\s+вниз)?|медленно(?: вниз| опускал[аи]?)?|(?:в\s+)?(?:полн|неполн|частичн)[а-я]+\s+амплитуд[а-я]+|(?:узким|широким|средним|обратным|прямым|нейтральным|параллельным)\s+хватом|(?:узкой|широкой|средней)\s+постановкой(?:\s+ног)?|(?:на|в)\s+(?:наклонной|горизонтальной)(?:\s+(?:скамье|скамейке|лавке))?|на (?:одной ноге|коленях)|с колен|(?:одной|двумя) рук(?:ой|ами)|(?:левой|правой)(?: рукой| ногой)?)[\s.!]*$/;
function how(t,ctx,text){
 const e=current(ctx);if(ctx.pending||!last(e)||!HOW.test(t))return null;
 const way=t.replace(/^(?:(?:и|а|ну|это|был[аои]?|делал[аи]?|сделал[аи]?|вс[её]|подход|кстати|чуть|немного)\s+)*/,'').replace(/[\s.!]+$/,''),id=/хватом|наклонн|одной|колен/.test(way)?named(nameOf(ctx,e.id).toLowerCase().replaceAll('ё','е')+' '+way,{...ctx,active:null}):null;
 const kin=x=>/^[a-z]+/.exec((W().exercises||[]).find(y=>y.id===x)?.group||'')?.[0];
 return id&&id!==e.id&&kin(id)&&kin(id)===kin(e.id)?{kind:'edit',target:'last',changes:{},exerciseId:id}:{kind:'s12_effort',text:way};
}
/* «с весом 10», «+10 кг» после подтягиваний без веса — вес того же подхода; после подхода с весом — прибавка к следующему */
function loaded(t,ctx){
 const e=current(ctx),s=last(e);if(ctx.pending||!s||!(s.reps>0)||asks(t))return null;
 const m=new RegExp('^(?:(?:и|а|это|был[аои]?|делал[аи]?|все)\\s+)*(?:(?:с\\s+(?:доп[а-я.]*\\s+)?(?:весом|отягощением|блином|утяжелением|поясом)|плюс|\\+)\\s*(?:в\\s+)?('+N()+')\\s*(?:кг|кило[а-я]*)?)[\\s.!]*$').exec(t);
 const n=m&&num(m[1]);if(!(n>0))return null;
 if(s.weight>0)return /плюс|\+/.test(t)?{kind:'nextWeight',delta:n}:null;                                    // «+10 кг» после 80 — следующий подход 90, а не «10 кг»
 return /вес|отягощ|блин|утяжел|пояс|кг|кило/.test(t)&&/reps/.test(lib(ctx,e.id)?.profile||'')?{kind:'edit',target:'last',changes:{weight:n}}:null;
}
/* «закончил жим», «с жимом всё» — упражнение кончилось; ещё один подход не пишется */
function closed(t,ctx){
 const e=current(ctx);if(ctx.pending||!last(e)||asks(t)||/\d/.test(bot.clean(t)))return null;
 const END='(?:закончил[аи]?|закончен[аоы]?|завершил[аи]?|доделал[аи]?|вс[её]|хватит|достаточно|готов[оа]?)',m=new RegExp('^(?:(?:я|а|ну|так|и|на этом)\\s+)*'+END+'\\s+(?:с(?:о)?\\s+)?(.{3,30}?)[\\s.!]*$').exec(t)||new RegExp('^(?:(?:а|ну|так|и|на этом)\\s+)*(?:с(?:о)?\\s+)?(.{3,30}?)\\s+(?:я\\s+)?'+END+'[\\s.!]*$').exec(t);
 if(!m||/подход|трениров|заняти/.test(m[1])||named(m[1],ctx)!==e.id)return null;
 return ctx.active.exercises.some(x=>(x.sets||[]).some(s=>!s.done))?{kind:'s10_status',what:'next'}:{kind:'offer',reply:'Хорошо. Дальше скажи следующий подход или «закончить тренировку».'};
}
/* «средний пульс 150, калории 400» — слова о подходе или тренировке, а не упражнение «пульс» и не вопрос */
const METER=/^(?:(?:а|и|ну|был[аои]?|у меня|сейчас|потом|средний|максимальный|макс|пиковый|всего|примерно|часы показали)[\s,:]+)*(?:пульс[а-я]*|чсс|калори[йия]|ккал|сж[её]г|сожгл[аи]|потратил[аи]?)(?![а-я])/;
function meter(t,ctx,text){return !ctx.pending&&last(current(ctx))&&!asks(t)&&METER.test(t)&&/\d/.test(bot.clean(t))&&!named(t.replace(/пульс[а-я]*|калори[йия]/g,' '),ctx)?{kind:'s12_effort',text:String(text).trim().replace(/^(?:и|а|ну)\s+/i,'').replace(/[\s.!,]+$/,'').toLowerCase()}:null;}
/* «разминочный», «рабочий» — вид последнего подхода; «следующее» — что дальше */
function brief(t,ctx){
 if(ctx.pending||!ctx.active)return null;
 const kind=/^(?:(?:это|был|а)\s+)*(разминочн|рабоч)(?:ый|ий|ая|ее|ое)(?:\s+(?:подход|вес))?[\s.!]*$/.exec(t);if(kind&&last(current(ctx)))return inner('это был '+(kind[1]==='рабоч'?'рабочий':'разминочный')+' подход',ctx);
 return /^(?:(?:а|ну|и|давай|какое|что|покажи)\s+)*следующ(?:ее|ий|ая)[\s.!?]*$/.test(t)?inner('что дальше',ctx):null;
}
/* числа относительно последнего подхода: «на 5 кг больше», «поднял до 85», «тот же вес на 7», «7, 6», «в первом было 10», «в жиме было 82,5» */
const KG='(?:кг|кило[а-я]*)',RP='(?:раз[а]?|повтор[а-я]*)',num1=n=>n>0&&n<1000?n:null;
let nextUp=null;   // вес, названный на следующий подход: «накинул 5», потом «ещё 8» — это уже новый вес
function relative(t,ctx){
 const e=current(ctx),s=last(e);if(ctx.pending||!s||asks(t))return null;
 let m=new RegExp('^((?:(?:нет|'+SLIP+')[\\s,.!]+)*)(?:(?:а|ну|и|это|было|был|делал[аи]?|сделал[аи]?|теперь|потом)\\s+)*(?:на\\s+)?('+N()+')\\s*('+KG+'|'+RP+')?\\s+(больше|меньше)[\\s.!]*$').exec(t);
 if(m){
  const n=num1(num(m[2])),by=m[4]==='больше'?n:-n,kg=m[3]?/^к/.test(m[3]):s.weight>0&&(!(s.reps>0)||n>=5||n%1!==0);if(!n)return null;
  if(kg&&s.weight>0&&s.weight+by>0)return m[1]?{kind:'edit',target:'last',changes:{weight:Math.round((s.weight+by)*100)/100}}:{kind:'nextWeight',delta:by};
  if(!kg&&s.reps>0&&s.reps+by>0)return m[1]?{kind:'edit',target:'last',changes:{reps:s.reps+by}}:same(e,s,[s.reps+by]);
  return null;
 }
 m=new RegExp('^(?:(?:а|ну|и|я|теперь|потом|дальше|вес)\\s+)*(?:поднял|повысил|увеличил|дов[её]л|добавил|прибавил|накинул|снизил|сбросил|скинул|убавил|уменьшил|опустил)[аи]?\\s+(?:вес\\s+)?до\\s+('+N()+')\\s*'+KG+'?[\\s.!]*$').exec(t);
 if(m&&s.weight>0){const n=num1(num(m[1]));return n&&n!==s.weight?{kind:'nextWeight',delta:Math.round((n-s.weight)*100)/100}:null;}
 m=new RegExp('^(?:(?:и|а|ну|потом|затем|дальше)\\s+)*(?:(?:с\\s+)?(?:тем|тот|этим|этот)\\s+же\\s+вес(?:ом)?|вес\\s+(?:тот|такой)\\s+же)[\\s,]+(?:(?:еще|на|сделал[аи]?)\\s+)*('+N()+')\\s*'+RP+'?[\\s.!]*$').exec(t);
 if(m&&s.reps>0){const n=num1(num(m[1]));return n&&n<=100&&n%1===0?same(e,s,[n]):null;}
 return null;
}
const same=(e,s,list)=>({kind:'record',exerciseId:e.id,sets:list.map(reps=>({weight:s.weight>0?s.weight:null,reps,seconds:null,distance:null,type:'main'})),...(s.weight>0?{weightFromPast:true}:{})});
/* «7, 6», «второй 7, третий 6» после «80 на 8» — повторы следующих подходов, а не «7 кг на 6» */
function row(t,ctx){
 const e=current(ctx),s=last(e);if(ctx.pending||!s||!(s.reps>0)||!(s.weight>0)||asks(t)||/кг|кило|вес/.test(t))return null;
 const G='(?:(?:потом|затем|и|а|дальше|еще|на|подход|раз|повтор(?:ов|а)?|('+nth+')(?:\\s+подход)?)[\\s,:—–-]+)*',m=new RegExp('^'+G.replace('('+nth+')','(?:'+nth+')')+N()+'(?:\\s*'+RP+')?(?:(?:[\\s,;]+)'+G.replace('('+nth+')','(?:'+nth+')')+N()+'(?:\\s*'+RP+')?){1,5}[\\s.!]*$').exec(t);
 if(!m||/\d\s*(?:на|по|x|х|×)\s*\d/.test(bot.clean(t)))return null;
 const list=bot.tokenize(bot.clean(t.replace(new RegExp(B+nth+'(?:\\s+подход)?'+E,'g'),' '))).filter(k=>k.n!=null).map(k=>k.n);
 return list.length>1&&list.length<7&&list.every(n=>n%1===0&&n>0&&n<=s.reps*1.6+1&&n*2.5<=s.weight)?same(e,s,list):null;
}
/* «в первом было 10», «в жиме было 82,5», «повторов было 10» — поправка названного подхода или упражнения */
function was(t,ctx){
 if(ctx.pending||!last(current(ctx))||asks(t))return null;
 let m=new RegExp('^(?:(?:нет|а|ну|ой|и)[\\s,]+)*(?:в|во)\\s+('+nth+')(?:\\s+подходе?)?\\s+(?:было\\s+|был\\s+|сделал[аи]?\\s+|на\\s+)+('+N()+')\\s*('+KG+'|'+RP+')?[\\s.!]*$').exec(t);
 if(m){const i=num(m[1]),n=num1(num(m[2])),done=current(ctx).sets.filter(x=>x.done);return n&&done[i-1]?{kind:'edit',target:'last',index:i-1,...(m[3]?{changes:{[/^к/.test(m[3])?'weight':'reps']:n}}:{value:n})}:null;}
 m=new RegExp('^(?:(?:нет|а|ну|ой|там|на самом деле)[\\s,]+)*(?:повторов\\s+(?:было\\s+)?('+N()+')|('+N()+')\\s+повтор[а-я]*\\s+было)[\\s.!]*$').exec(t);
 if(m){const n=num1(num(m[1]||m[2]));return n&&last(current(ctx)).reps>0?{kind:'edit',target:'last',changes:{reps:n}}:null;}
 m=new RegExp('^(?:(?:нет|а|ну|ой|кстати)[\\s,]+)*(?:в\\s+|на\\s+)?([^\\d,.;]{3,40}?)\\s+(?:у меня\\s+)?был[аои]?\\s+(?:на\\s+)?('+N()+')\\s*('+KG+'|'+RP+')?(?:\\s*(?:на|по|x|х|×)\\s*('+N()+')\\s*'+RP+'?)?[\\s.!]*$').exec(t);
 if(!m||/(?:^|\s)(?:подход|вес|повтор|отдых|перерыв|пауз)/.test(m[1])||/(?:^|\s)(?:(?:поза)?прошл[а-я]+\s+(?:тренировк|недел|месяц|раз|год)|последн[а-я]+\s+тренировк|(?:поза)?вчера|раньше|обычно|всегда|когда-то|давно)/.test(m[1]))return null;   // о прошлом: сегодняшний подход не трогаем
 const id=named(m[1],ctx),e=id&&ctx.active.exercises.findLast(x=>x.id===id),s=last(e),n=num1(num(m[2])),r=m[4]?num1(num(m[4])):null;if(!s||!n)return null;
 const key=m[3]?(/^к/.test(m[3])?'weight':'reps'):s.weight>0&&(r||Math.abs(Math.log(n/s.weight))<=Math.abs(Math.log(n/(s.reps||1e-9))))?'weight':'reps';
 return {kind:'edit',target:'last',changes:{[key]:n,...(r?{reps:r}:{})},...(id!==current(ctx).id?{on:id}:{})};
}
/* «это много?» после подхода: прошлые числа этого упражнения, много это или мало, бот не судит */
const MUCH=/^(?:(?:а|и|ну|так|не)[\s,]+)*(?:(?:это|ли|для меня)\s+)*(?:много|мало|нормально|хорошо|неплохо|(?:хороший|нормальный) (?:результат|вес))(?:\s+(?:ли|это|для меня|или мало|или нет|или много))*\s*(\?)?[\s.!]*$/;
function much(t,ctx){const m=MUCH.exec(t);return m&&(m[1]||/(?:^|\s)ли(?:\s|$)/.test(t))&&!ctx.pending&&last(current(ctx))?inner('рекорд?',ctx):null;}
/* «алло», «ты меня слышишь?», одно имя или один «?» */
const HERE=/^(?:(?:эй|слушай|а|ну|алло|привет|амурио|хэппи)[\s,!]+)*(?:алло|ау|эй|амурио|хэппи|ты (?:меня )?(?:слышишь|тут|здесь|на месте|живой|работаешь)(?: меня)?|(?:меня )?(?:слышно|слышишь)(?: меня)?)[\s?!.]*$|^[?!.…\s]*\?[?!.…\s]*$/;
const here=(t,ctx)=>HERE.test(t)&&!ctx.pending?say('Да, слушаю. Скажи подход, например «присед 60 на 10».','here'):null;
/* «не могу успокоиться», «нет сил», «не хочу» — не поправка записи */
const WRONG=/^(?:(?:ой|а|ну|но|да|это|бот|ты|опять|снова|вс[её]|стоп|подожди)[\s,.!]+)*(?:нет(?! (?:сил|энерги|времени|желани|настроени|мотиваци))|не (?:то|та|тот|те|туда|там|тут|так|это|он[аои]?|правильно|верно|совсем|записал|понял|надо|нужно)|неправильно|неверно|ошиб|исправ|поправ|перепутал|спутал)(?![а-я]*[её]н[а-я]*\s+упр)/;

/* «пробежал десятку», «прошёл пятёрку за час», «полумарафон» — километры: писалось десятью минутами, а рядом со временем не понималось (25.12.2026) */
const KM={трешку:'3',трешка:'3',пятерку:'5',пятерка:'5',пятерочку:'5',пятерочка:'5',десятку:'10',десятка:'10',десяточку:'10',десяточка:'10',двадцатку:'20',двадцатка:'20',полумарафон:'21,1',марафон:'42,2'};
const FAR=new RegExp('(?<![а-я])((?:про|с|по)?(?:беж|бег)ал[аи]?|про(?:шел|шла|шли)|(?:про)?ехал[аи]?|бег|пробежка)((?:\\s+[а-я]+){0,2}?)\\s+('+Object.keys(KM).join('|')+')(?![а-я-])(?!\\s+(?:км|килом|метр|минут|секунд|час|дн|недел|раз|повтор|подход|сери|круг|отжим|присед|подтяг|кг))','g');
const distance=t=>t.replace(FAR,(m,verb,between,word)=>verb+between+' '+KM[word]+' км');
/* «жим 60 на 10, мне 70 лет»: возраст писался вторым подходом на 70 кг, а «мне 70 лет, жим 60 на 10» не разбиралось (25.12.2026) */
let aged;
function ageless(t){
 if(!/лет|год/.test(t))return t;
 aged=aged||new RegExp('(^|[,.;!]\\s*)(?:(?:и|а|кстати)\\s+)*мне\\s+(?:уже\\s+)?'+N()+'\\s+(?:лет|год[а]?)\\s*(?=[,.;!]|$)');
 const rest=t.replace(aged,'$1').replace(/^[\s,.;!]+|[\s,;]+$/g,'');return /\d/.test(rest)?rest:t;
}

/* То, что сказано рядом с подходом и подходом не становится (проба сайта, 01.01.2027) */
let walked,rested,laps;
function aside(t,ctx,told){
 t=recount(undid(t,ctx),ctx);
 const tidy=x=>x.replace(/\s+,/g,',').replace(/^(?:[\s,.;]|(?:и|а|потом|затем|дальше)\s)+|(?:[\s,;]|\s(?:и|а|потом))+$/g,'').replace(/,\s*,/g,',');
 // «прошёл 8 тысяч шагов, отжался 20 раз» — шаги не минуты и не повторы соседа
 if(/шаг/.test(t)&&!asks(t)&&!/выпад|монстр|резин|фермер/.test(t)){
  walked=walked||new RegExp('(^|[,.;]\\s*|\\s(?:и|а|потом)\\s+)(?:(?:я|сегодня|ещё|еще|за день|всего|около|примерно|где-то)\\s+)*(?:(?:про)?(?:ш[её]л|шла|шагал[аи]?)\\s+|находил[аи]?\\s+)?(?:(?:за день|всего|около|примерно|где-то|почти)\\s+)*'+N()+'\\s*(?:тыс[а-я.]*\\s+)?шаг(?:ов|а|и)?(?=\\s*(?:[,.;]|$|\\s(?:и|а|потом)\\s))');
  const rest=tidy(t.replace(walked,'$1'));
  if(rest!==t&&walked.test(t)&&!/^(?:(?:я|сегодня|долго)\s+)*(?:шагал|ходил|гулял|погулял|прогул|ходьб)[^,;]*$/.test(rest)&&/\d/.test(bot.clean(rest))){told.push('Шаги в тренировке не хранятся, их не записал.');return rest;}
 }
 // «отжимания 20, 2 минуты отдыха, пресс 30» — отдых между ними, а не планка и не конец фразы
 if(/отдыха|перерыва|паузы/.test(t)&&!asks(t)){
  rested=rested||new RegExp('(,\\s*(?:(?:и|а|потом|затем)\\s+)*)(?:('+N()+')\\s*)?(минут[аыу]?|мин|секунд[аыу]?|сек)\\.?\\s+(?:отдыха|перерыва|паузы)(?=\\s*,\\s*(?:(?:и|а|потом|затем)\\s+)*[а-я][^,]*\\d)','g');
  t=t.replace(rested,(x,lead,n,unit)=>lead+'отдых '+(n||1)+' '+unit);
 }
 // «пробежал 5 км, 12 кругов», «плавал час, 40 бассейнов», «плавание 40 бассейнов за час» — круги не минуты
 if(/круг|бассейн/.test(t)&&!asks(t)){
  const go='(?:(?:я|сегодня|утром|вечером)\\s+)*(?:(?:про|с|по)?(?:беж|бег)ал|бег(?![а-я])|пробежк|(?:про)?плавал|проплыл|плавани|(?:про)?ехал|прош[её]л|прошла|ходьб|вело|лыж|(?:про)?катал)';
  laps=laps||[new RegExp('^('+go+'[^,;:]*(?:\\d\\s*(?:км|м|мин|ч)(?![а-я])|километр|метр|минут|час)[^,;:]*)(?:\\s*,\\s*(?:это\\s+)?|\\s+и\\s+)'+N()+'\\s+(круг|бассейн)(?:ов|а|и)?(?=\\s*(?:[,.;!]|$))'),
   new RegExp('^('+go+'[^,;:\\d]*?)\\s+'+N()+'\\s+(круг|бассейн)(?:ов|а|и)?\\s+за\\s+(?=[^,;:]*(?:минут|мин|час))')];
  for(const [i,rx] of laps.entries()){const m=rx.exec(t);if(!m)continue;told.push((m[2]==='круг'?'Круги':'Бассейны')+' отдельно не хранятся, их не записал.');return m[1]+(i?' ':'')+t.slice(m[0].length);}
 }
 // «разминка 10 минут, присед 60 на 10», «размялся, потом присед 100 на 5» — рабочий подход; «разминка, жим 40 на 10» — разминочный, как и был
 const m=/^(?:(?:я|сначала|сперва|сделал[аи]?|была)\s+)*(?:размял(?:ся|ась|ись)(?:\s+[^\s,;.]+\s+мин[а-я]*)?|разминка\s+[^\s,;.]+\s+мин[а-я]*)\s*(?:[,;.]\s*(?:(?:и|а|потом|затем|дальше)\s+)*|\s(?:и|а|потом|затем)\s+(?:потом\s+)?)(?=.*\d)/.exec(t);
 if(m&&!/разми/.test(t.slice(m[0].length))){told.push('Разминка отдельно не хранится, её не записал.');return t.slice(m[0].length);}
 // «и следом 8» — ещё подход
 const e=current(ctx);
 if(last(e))t=t.replace(/^(?:(?:и|а|ну)\s+)*(?:сразу\s+)?(?:следом|вслед)\s+(?=\S+(?:\s+\S+){0,4}$)/,'потом ');
 // «бег 5 км», «и следом 2» — тоже километры, а не минуты
 if(/^потом\s+[^\s]+[\s.!]*$/.test(t)&&last(e)?.distance>=1000&&!last(e).reps&&num(t.replace(/^потом\s+|[\s.!]+$/g,''))>0)t=t.replace(/[\s.!]+$/,'')+' км';
 // «запиши как фронтальный», «это был наклонный» — вариант того же упражнения
 const v=last(e)&&/^(?:(?:нет|а|ну|ой)[\s,]+)*(?:(?:запиши|считай|отметь|поставь)(?:\s+(?:его|это))?\s+как|это\s+был[аио]?)\s+(фронтальн|наклонн|румынск|болгарск|гоблет|узк|широк|обратн)([а-я]*)[\s.!]*$/.exec(t);
 if(v){const own=/^(приседани|жим|тяг|подтягивани|отжимани|выпад)[а-я]*/.exec(low(nameOf(ctx,e.id)||''));if(own)return 'это был '+v[1]+v[2]+' '+own[0];}
 return t;
}
/* Рядом сделанное и несделанное (02.01.2027): «пресс 20, жим не делал» — пресс, «не дошёл до пресса, жим 60 на 8» — жим.
   Несделанная часть уходит, если названо упражнение, а в остальном есть своё упражнение с числом. */
const UNDID='не\\s+(?:с)?(?:делал[аи]?|успел[аи]?(?:\\s+сделать)?|стал[аи]?(?:\\s+делать)?|смог(?:ла|ли)?(?:\\s+сделать)?|(?:про|по)?(?:бегал[аи]?|бежал[аи]?|плавал[аи]?|плыл[аи]?|ходил[аи]?)(?=\\s+\\d))',
 UNDID_END=new RegExp('^(?:(?:я|а|но)\\s+)*(.+?)\\s+(?:(?:сегодня|я|так и)\\s+)*'+UNDID+'(?:\\s+сегодня)?$'),
 UNDID_HEAD=new RegExp('^(?:(?:я|а|но|сегодня|вчера|позавчера|опять|снова|так и|ещ[её]|в этот раз)\\s+)*(?:'+UNDID+'|решил[аи]?\\s+не\\s+делать|пропустил[аи]?|не\\s+дош(?:[её]л|ла|ли)\\s+до)\\s+(.+)$');
const COUNTED=/\d|минут|секунд|полчаса|час(?![а-я])/;
const other=(x,ctx)=>{const id=named(x,{...ctx,active:null});return id&&id!==current(ctx)?.id?id:null;};
/* То же другими словами: «подтягивания пропустил», «без тяги блока», «на жим сил не хватило», «жим не буду», «завтра приседания» */
const SKIP_HEAD=/^(?:(?:я|а|но|сегодня|опять)\s+)*(?:без|завтра|(?:не\s+буду|не\s+стану|отменил[аи]?|отложил[аи]?)(?:\s+делать)?)\s+(.+)$/,
 SKIP_END=/^(?:(?:я|а|но|сегодня)\s+)*(?:(?:на|до)\s+)?(.+?)\s+(?:(?:сегодня|я|решил[аи]?)\s+)*(?:пропустил[аи]?|пропускаю|отменил[аи]?|отменяется|отложил[аи]?|не\s+буду(?:\s+делать)?|(?:уже\s+)?(?:сил|времени|духу)\s+(?:уже\s+)?не\s+хватило|не\s+дош(?:[её]л|ла|ли)|не\s+осилил[аи]?)$/,
 LINK=/^(?:(?:а|но|и|зато|только|потом)\s+)+/,
 NOT_SPORT=/^(?:(?:я|а|сегодня|ещ[её]|почти|толком|совсем|с утра|ночью)\s+)*не\s+(?:по|вы|до|на)?(?:ел[аи]?|спал(?:а|и|ся|ась)?|отдыхал[аи]?|отдохнул[аи]?|завтракал[аи]?|обедал[аи]?|ужинал[аи]?|пил[аи]?|кушал[аи]?)(?:\s+(?:с|со|утра|почти|толком|совсем|сегодня|ничего|ещ[её]|ночью|всю|ночь|вчера|нормально))*$/,
 FIRST_TIME=/^(?:(?:я|а|но)\s+)*(?:раньше|никогда|до этого|ни разу)(?:\s+(?:раньше|так|такое|его|е[её]|их))*\s+не\s+делал[аи]?$/;
function undid(t,ctx){
 const only=/^(?:(?:я|сегодня|сделал[аи]?)\s+)*не\s+только\s+(.+?),?\s+(?:но|а)(?:\s+и|\s+ещ[её])\s+(.+)$/.exec(t);if(only&&!asks(t))t=only[1]+', '+only[2];
 if(!/не\s|пропу|(?:^|[\s,])(?:без|завтра)\s|отмен|отлож/.test(t)||asks(t)||/давно|вместо/.test(t)||/[:;]/.test(t))return t;
 const own=x=>named(x,{...ctx,active:null}),skipped=x=>{const h=SKIP_HEAD.exec(x)||SKIP_END.exec(x);return h&&!COUNTED.test(h[1])&&!/(?:^|\s)не\s/.test(h[1])&&own(h[1]);};
 const parts=t.replace(/[\s.!]+$/,'').split(/\s*,\s*(?!\d+\s*(?:,|$))|\.\s+(?=[а-я])|\s+и\s+(?=(?:так\s+и\s+)?не\s)/),kept=[];let gone=0;
 for(const p of parts){
  const two=/^(.+)\s+(?:и|а)\s+(.+?)$/.exec(p),tail=two&&UNDID_END.exec(two[2]);
  if(tail&&COUNTED.test(two[1])&&own(two[1])&&own(tail[1])){kept.push(two[1]);gone++;continue;}
  const h=UNDID_HEAD.exec(p),e=!h&&UNDID_END.exec(p),what=h?.[1]||e?.[1];
  if(what&&!(h&&COUNTED.test(what))&&!/(?:^|\s)не\s/.test(what)&&own(what)||skipped(p)||NOT_SPORT.test(p)||kept.length&&FIRST_TIME.test(p)){gone++;continue;}
  kept.push(p);
 }
 const rest=kept.join(', ').replace(LINK,'');
 return gone&&kept.length&&COUNTED.test(bot.clean(rest))&&!/(?:^|\s)не\s/.test(rest)&&own(kept[0].replace(LINK,''))?rest:t;
}
/* «сегодня не делал становую 120 на 5», «решил не делать жим», «пропустил отжимания 20», «планку минуту не делал» — записывать нечего */
function undidAll(t,ctx){
 // «жим 60 на 8 отменяется», «чуть не сделал жим 60 на 8», «обычно делаю жим 60 на 8, сегодня нет»
 if(!ctx.pending&&!asks(t)){const z=t.replace(/[\s.!]+$/,''),c=/^(?:(?:я|сегодня)\s+)*(?:чуть|едва)\s+не\s+(?:с?делал[аи]?)\s+([^,]+)$/.exec(z)||/^([^,]+?)\s+(?:(?:сегодня|я)\s+)*(?:отменяется|отменил[аи]?|отложил[аи]?)$/.exec(z)||/^(?:я\s+)?обычно\s+([^,]+),?\s+(?:а\s+|но\s+)?сегодня\s+(?:нет|пропустил[аи]?|не\s+(?:стал|делал|буду)[аи]?)$/.exec(z);
  if(c&&/\d/.test(c[1])&&named(c[1],{...ctx,active:null}))return say('Хорошо, не записываю.','undid');}
 if(ctx.pending||asks(t)||!/не\s|пропустил/.test(t)||/давно|вместо|(?:^|\s)(?:но|зато|только|а)\s/.test(t))return null;
 const x=t.replace(/[\s.!]+$/,''),h=UNDID_HEAD.exec(x),e=!h&&UNDID_END.exec(x),what=h?.[1]||e?.[1];
 if(!what||/(?:^|\s)не\s/.test(what)||/,(?!\s*\d)/.test(what)&&!/:/.test(what)||h&&/^(?:\S+\s+)?смог|^не\s+смог/.test(x))return null;
 const id=named(what,{...ctx,active:null}),round=/(?:^|\s)(?:круг|бассейн|раунд|километр|км(?![а-я]))/.test(what);
 if(!(id&&!round?id!==current(ctx)?.id:round)||e&&!round&&!/минут|секунд/.test(what))return null;
 return say('Хорошо, не записываю.','undid');
}
/* Поправка числа подходов последнего упражнения (02.01.2027): «не три, а четыре подхода», «подходов было 4», «сделал только два подхода».
   Лишние с конца убираются, недостающие повторяют последний. «В третьем подходе 6 раз», «третьего подхода не было» — о названном подходе. */
function recount(t,ctx){
 const e=current(ctx),s=last(e);if(!s||ctx.pending||asks(t)||!/подход|повтор|раз|третий|второй|перв|четверт|пятый/.test(t))return t;
 const x=t.replace(/[\s.!]+$/,'').replace(/^(?:(?:нет|ой|стоп|ошибся|ошиблась|точнее|вернее|погоди)[\s,]+)+/,''),fix=x!==t.replace(/[\s.!]+$/,''),n=N(),P='подход(?:а|ов)?',have=e.sets.filter(y=>y.done).length;
 const ORD='(первый|первого|первом|второй|второго|втором|третий|третьего|третьем|четв[её]ртый|четв[её]ртого|четв[её]ртом|пятый|пятого|пятом)',at=w=>['перв','втор','трет','четв','пят'].findIndex(o=>w.startsWith(o));
 const full=['первый','второй','третий','четвёртый','пятый'];let m;
 if(m=new RegExp('^в\\s+'+ORD+'(?:\\s+подходе)?\\s+(?:было\\s+)?('+n+')(?:\\s+(?:раз[а]?|повтор[а-я]*))?$').exec(x))return full[at(m[1])]+' подход был на '+m[2];
 if(new RegExp('^'+ORD+'(?:\\s+подход(?:а)?)?\\s+(?:не\\s+было|(?:я\\s+)?не\\s+с?делал[аи]?)$').test(x)){m=new RegExp('^'+ORD).exec(x);return at(m[1])<have?'убери '+full[at(m[1])]+' подход':t;}
 return t;
}
function resize(t,ctx){
 const e=current(ctx),s=last(e);if(!s||ctx.pending||asks(t)||!/подход|повтор|раз/.test(t))return null;
 const raw=t.replace(/[\s.!]+$/,''),x=raw.replace(/^(?:(?:нет|ой|стоп|ошибся|ошиблась|точнее|вернее|погоди)[\s,]+)+/,''),n='('+N()+')',P='\\s+подход(?:а|ов)?',done=e.sets.filter(y=>y.done),have=done.length;
 let m=new RegExp('^(?:по\\s+)?'+n+'\\s+(?:повтор[а-я]*|раз[а]?),?\\s+а\\s+не\\s+(?:по\\s+)?'+n+'$').exec(x)||null;
 if(m){const to=num(m[1]),from=num(m[2]),backs=done.map((y,i)=>y.reps===from?have-1-i:-1).filter(i=>i>=0).reverse();return to>0&&backs.length?{kind:'edit',target:'last',backs,changes:{reps:to}}:null;}
 let k=null;
 if(m=new RegExp('^не\\s+'+n+'(?:'+P+')?,?\\s+а\\s+(?:только\\s+)?'+n+'(?:'+P+')?$').exec(x))k=/подход/.test(x)?m[2]:null;
 else if(m=new RegExp('^'+n+P+',?\\s+а\\s+не\\s+'+n+'(?:'+P+')?$').exec(x))k=m[1];
 else if(m=new RegExp('^подход(?:а|ов)\\s+(?:было|был|всего|только)(?:\\s+(?:всего|только))?\\s+'+n+'$').exec(x))k=m[1];
 else if(m=new RegExp('^(?:не\\s+с?делал[аи]?\\s+'+n+P+',?\\s+)(?:а\\s+)?(?:сделал[аи]?\\s+|только\\s+)+'+n+'(?:'+P+')?$').exec(x))k=m[2];
 else if(m=new RegExp('^(?:(?:я|там|их)\\s+)*(?:(?:сделал[аи]?|было)\\s+)?(?:всего|только|лишь)\\s+'+n+P+'$').exec(x)||new RegExp('^(?:(?:там|их)\\s+)*было\\s+'+n+P+'$').exec(x)||x!==raw&&new RegExp('^'+n+P+'$').exec(x))k=m[1];
 k=k==null?null:num(k);if(!(k>=1&&k<=12&&k%1===0))return null;
 return k<have?{kind:'remove',target:'last',count:have-k}:k>have?{kind:'copy',target:'last',count:k-have}:say('Так и записано: подходов — '+have+'.','count');
}
/* «сегодня отдыхаю», «ничего не делал, день отдыха» — тренировка с упражнением «Отдых» не начинается */
function dayOff(t,ctx){
 if(ctx.active||!/^(?:(?:я|сегодня|а|ну|просто|у меня|весь день|решил[аи]?)[\s,]+)*(?:(?:ничего\s+не\s+делал[аи]?|(?:не\s+тренировал(?:ся|ась)))(?:[\s,.]+(?:просто\s+)?(?:день\s+отдыха|отдыха(?:ю|л|ла)|отдых))?|день\s+отдыха|отдыхаю|без\s+тренировки)(?:\s+сегодня)?[\s.!]*$/.test(t))return null;
 return say('Хорошо, записывать нечего.','dayOff');
}

/* Шаги по порядку. Второе значение — какие уже узнанные команды прежних пачек шаг может перебить; true — фраза узнаётся целиком,
   сверять не с чем. Остальные шаги берут только то, что прежние пачки не поняли или приняли за подход. */
const WEAK=['refuse','offer','help','ask','notFound','record','plan','empty'];
const STEPS=[[dayOff,true],[undidAll,true],[resize,true],[chosen,true],[relevel,true],[ended,true],[levels,true],[maybeLevel,true],[planned,true],[instead,true],[alien,true],[thenMore,true],[together,['s12_past']],[manyDays,true],[(t,ctx)=>{const r=dated(t,ctx);return r?.kind==='s12_past'&&atHour(t,ctx)||r;},true],[ahead,true],[beside,true],[atHour,['s12_past']],[best,true],[again,['history','s10_status']],[canYou,['s2_setDone','remove','undo','history','s4_dynamics','s4_schedule','s10_status']],[cancel,['undo']],[notMe,['remove']],[notYet,['record','notFound','ask','copy']],[retime,['edit']],[reps,['s10_status']],[ways,['s10_status','s11_say']],[waiting,true],[here,true],[agree,true],[much,true],[wrong,true],[oops,['edit','s9_metrics']],[(t,ctx)=>total(t,{...ctx,plain:true}),['copy']],[how,true],[loaded,[]],[relative,['edit']],[row,[]],[was,['edit']],[closed,true],[meter,['s8_pulse','s9_metrics']],[brief,true],[feeling,true],[pain,[]],[when,['edit','s9_metrics','rest','editTime']],[failed,['edit','remove']],[fixes,['edit']],[pastFix,['edit','s12_past']],[olden,['s15_last']],[past,['s3_addPast']],
 [recordAsk,['s10_status']],[wish,[]],[division,[]],[paces,['edit']],[bodyOnly,[]],[muscles,[]],[growth,[]],[lastTime,['s10_status','history','s11_say']],[period,['s10_status','s2_setDone','s3_counter']],[agenda,['schedule']],[thatDay,['history']],[openDay,['s4_schedule','s2_setDone','s10_status','history']],[rule,t=>/фунт|паунд/.test(t)?['s6_metric']:[]],[daily,['s4_repeat']],
 [programs,['s9_goals','s3_createProgram','schedule']],[pick,['s9_describe']],[others,['s12_past']],[vague,[]]];
const keep=(r,ctx)=>{const e=current(ctx),s=last(e);if(r.kind==='nextWeight'&&s?.weight>0)nextUp={id:e.id,weight:Math.round((s.weight+r.delta)*100)/100,after:e.sets.filter(x=>x.done).length};return r;};
bot.parse=function(text,ctx={}){
 if(ctx.noCommands||ctx.spoken)return inner(text,ctx);
 let t=low(text);
 if(!t||['back','health'].some(k=>new RegExp(W().intents[k].replaceAll('\\b',B),'u').test(bot.clean(t))))return inner(text,ctx);   // острая жалоба и боль в спине — раньше всего
 const us=t.replace(/(?<![а-я])(по)?жали(?![а-я])/g,'$1жал').replace(/(?<![а-я])(подход|повтор|заход)ах(?![а-я])/g,'$1ов')
  .replace(/(?<![а-я])заход(а|ов)(?![а-я])/g,(m,x)=>/\d\s*(?:км|километр|м|метр)/.test(t)?m:'подход'+x);if(us!==t)text=t=us;   // «с братом жали 100 на 5», «60 на 10 в пяти подходах», «в пять заходов»
 const far=onScale(ageless(distance(t)));if(far!==t)text=t=far;
 const left=skipped;skipped=null;const got=taken(t,ctx,left);if(got)return keep(got,ctx);
 const told=[],u=units(agoDay(dayWords(onDial(t)),ctx),told);if(u!==t)text=t=u;
 const w=aside(t,ctx,told);if(w!==t)text=t=w;
 const x=oneMore(weigh(times(clock(order(short(t,ctx)),ctx),ctx),ctx),ctx).replace(/(?<![а-я])между ними(?![а-я])/g,'между подходами');if(x!==t)text=t=x;
 let r=null;
 for(const [step,over] of STEPS){const x=step(t,ctx,text);if(!x)continue;if(over===true)return keep(x,ctx);r=r||inner(text,ctx);if(WEAK.includes(r.kind)||(typeof over==='function'?over(t):over).includes(r.kind))return keep(x,ctx);}
 r=r||inner(text,ctx);
 if(stray(t,ctx,r))return bot.parse(t.replace(new RegExp('^'+STILL),''),ctx);
 if(calm(r,t))r=r.kind==='record'&&r.exerciseId?{kind:'history',exerciseId:r.exerciseId,ask:'last'}:question();   // «сколько раз я жал 80» — прошлые подходы, а не новый
 const torn=/(?<![а-я])пере (?=трен)/.test(t);
 if(/^(?:record|rest|notFound)$/.test(r.kind)||r.kind==='ask'&&r.pending||torn&&r.kind==='refuse'&&!r.question)if(wonder(t,ctx,r))r=question(torn?t.replace(/(?<![а-я])пере (?=трен)/g,'пере'):/^(?:а\s+)?отдых\s+(?:\S+\s+)?(?:минут|секунд)/.test(t)?'сколько отдыхать между подходами':'');
 if(r.kind==='schedule'&&r.move&&!r.templateId&&!r.query&&ctx.asked?.action.kind==='s4_schedule'&&ctx.asked.action.range==='day'){   // «что у меня в пятницу», потом «перенеси на субботу» — то, что показали
  const a=ctx.asked.action;r={kind:'s4_move',relative:a.relative||null,weekday:a.weekday||null,day:a.day||null,toRelative:r.relative||null,toWeekday:r.weekday||null,toDay:r.day||null,time:r.time||null,templateId:null,program:null};
 }
 if(r.kind==='s3_counter'&&r.op==='plus'&&/(?:съел|выпил|поел|попил|перекусил)/.test(t))r.eaten=true;
 const but=r.kind==='ask'&&r.question===W().replies.askFix&&!ctx.pending&&last(current(ctx))&&/^(?:(?:нет|а|ну|ой)[\s,]+)+(?:(?:это|был[аои]?|я|делал[аи]?|сделал[аи]?)\s+)*(.{3,40}?)[\s.!]*$/.exec(t),to=but&&moved(but[1],ctx);if(to)r=to;   // «нет, тяга в наклоне»
 if(r.kind==='ask'&&r.question===W().replies.askFix&&!WRONG.test(t))r={kind:'refuse',reply:W().replies.refuse};   // «не могу успокоиться»: править нечего
 if(r.kind==='ask'&&!r.pending)r=twice(t,ctx)||r;                                                            // «60 70 на 8»
 if(/ до отказа/.test(t)&&r.kind==='record'&&!r.effort)r.effort='до отказа';
 if(r.kind==='record'&&/гир/.test(t)&&r.exerciseId==='dumbbell-farmer-carry'&&!r.also)r.also='С гирями отдельного упражнения в справочнике нет, записал в вариант с гантелями.';
 if(r.kind==='edit'&&r.index!=null&&r.changes&&Object.keys(r.changes).length>1){   // «первый подход на 10»: вес последнего подхода первому не приписывается
  const said=bot.tokenize(bot.clean(t)).filter(k=>k.n!=null).map(k=>k.n);for(const k of ['weight','reps'])if(r.changes[k]!=null&&!said.includes(r.changes[k]))delete r.changes[k];
 }
 // «накинул 5», потом «ещё 8»: подход уже с новым весом
 const here1=current(ctx);
 keep(r,ctx);if(r.kind==='record'){
  if(nextUp&&r.fromLast&&here1?.id===nextUp.id&&(!r.exerciseId||r.exerciseId===nextUp.id)&&here1.sets.filter(x=>x.done).length===nextUp.after&&here1.sets.some(x=>!x.done&&x.weight===nextUp.weight))for(const s of r.sets)if(s.weight==null)s.weight=nextUp.weight;
  nextUp=null;
 }
 if(told.length&&r.kind==='record')r.also=[...told,r.also].filter(Boolean).join(' ');
 return between(aimed(r,t,ctx),t);
};
})(typeof window!=='undefined'?window:globalThis);
