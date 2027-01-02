/* Amurio Sport · бот, пачка S16: те же просьбы другими словами (проба живыми фразами 01.01.2027, Пр30–Пр34).
   Фраза переводится в ту, что бот уже понимает, дальше работают прежние правила: «повтори ещё раз столько же» — «ещё раз так же»,
   «последний не дожал, девять» — «там было 9», «потянул 140 на 2» — тяга, «сегодня грудь и трицепс, начинаем» — начать тренировку.
   Занятия, которых в справочнике нет («пилатес», «ролики», «толкнул 80»), названы своим именем, а не похожим упражнением.
   Фразы для проверки — bot/phrases-commands-s16.json. Claude · 01.01.2027 */
(function(root){
'use strict';
const bot=root.HappySportBot,inner=bot.parse;
const low=t=>String(t||'').toLowerCase().replaceAll('ё','е').replace(/\s+/g,' ').trim().replace(/[\s.!]+$/,'');
const say=(reply,what)=>({kind:'s11_say',reply,what});
const LEAD='^(?:(?:а|ну|и|так|все|давай|сегодня|вчера|потом|я)[\\s,]+)*';
const re=x=>new RegExp(LEAD+'(?:'+x+')$');
const AGAIN=re('(?:(?:повтори|запиши|сделал[аи]?|добавь)\\s+)?еще\\s+(?:(?:раз|один|подход|один\\s+подход)\\s+)?(?:столько\\s+же|то\\s+же(?:\\s+самое)?|такой\\s+же)|повтори\\s+(?:столько\\s+же|еще\\s+раз)');
const SAME='(?:(?:это|все)\\s+)?(?:то\\s+же(?:\\s+самое)?|столько\\s+же|так\\s+же|такой\\s+же|это(?:\\s+же)?)',TIMES='(один|два|две|три|четыре|пять|[1-5])';
const COPIES=re('(?:(?:повтори|сделал[аи]?|запиши)\\s+)?'+SAME+'\\s+еще\\s+'+TIMES+'(?:\\s+(?:раза?|подхода?|подходов))?|(?:повтори\\s+'+SAME+'|сделал[аи]?\\s+(?:то\\s+же\\s+самое|столько\\s+же|так\\s+же))\\s+'+TIMES+'\\s+раза?');
const ONCE=re('(?:(?:повтори|сделал[аи]?|запиши)\\s+)?'+SAME+'\\s+еще\\s+раз(?:ок|ик)?');
const FAILED=new RegExp(LEAD+'(?:на\\s+)?(?:последн(?:ий|яя|ее|ем)|перв(?:ый|ая)|втор(?:ой|ая)|трет(?:ий|ье)|четверт(?:ый|ое)|пят(?:ый|ое)|шест(?:ой|ое)|седьм(?:ой|ое)|восьм(?:ой|ое)|девят(?:ый|ое)|десят(?:ый|ое)|одиннадцат(?:ый|ое)|двенадцат(?:ый|ое)|пятнадцат(?:ый|ое))(?:\\s+(?:раз|повтор|повторение))?\\s+(?:уже\\s+)?не\\s+(?:дожал|пош[её]л|вышел|получился|осилил|смог|смогла|вытянул|доделал|поднял|пошло|получилось|выжал)[аи]?[\\s,.—–-]+(?:(?:итого|значит|всего|получается|так\\s+что|только|вышло|было)\\s+)*(\\S+(?:\\s+(?:раз|раза|повтор\\S*))?)$');
const WASOLD=re('(?:ой\\s+)?это\\s+(?:вчера|позавчера)\\s+был[оа]?|это\\s+(?:я\\s+)?(?:вчера|позавчера)\\s+делал[аи]?');
const LIFT=new RegExp(LEAD+'(?:по|вы)тянул[аи]?\\s+((?:на\\s+)?\\d[\\d.,]*\\s*(?:кг|кило\\S*)?\\s*(?:на|по|x|х|×)\\s*\\d+(?:\\s*раза?)?)$');
const NONE=[
 ['растяжка','(?:делал[аи]?\\s+)?растяжк[ау](?=\\s(?:\\S+\\s)?(?:\\S+\\s)?(?:мин|час|полчаса))'],
 ['пилатес','пилатес(?:ом|а)?'],['ролики','(?:катал(?:ся|ась)\\s+на\\s+|на\\s+)?(?:роликах|ролики|роликовых\\s+коньках)'],
 ['толчок','толкнул[аи]?'],['взятие на грудь','(?:взял[аи]?|взятие(?:\\s+штанги)?)\\s+на\\s+грудь'],['рывок','вырвал[аи]?|рванул[аи]?']];
const AMOUNT='(?:\\s+(?:штангу\\s+|гирю\\s+)?(?:\\d.*|(?:час|полчаса|полтора|минут|пять|десять|пятнадцать|двадцать|тридцать|сорок|пятьдесят|два|три)(?:\\s.*)?))?';
const START='начинаем|начинаю|начали|поехали|стартуем|погнали', PART='(?:грудь|спина|спину|ноги|плечи|руки|пресс|бицепс|трицепс|ягодицы|кардио|икры)';
const PARTS=new RegExp(LEAD+'(?:(?:'+START+')[\\s,]+)?(?:сегодня\\s+)?(?:у\\s+меня\\s+)?(?:тренировку\\s+(?:на\\s+)?)?('+PART+'(?:(?:\\s+и\\s+|,\\s*|\\s*\\+\\s*)'+PART+')+)(?:[\\s,]+(?:'+START+'))?$');
const OVER=re('(?:закончил[аи]?|закончили|все|хватит|достаточно)\\s+(?:на\\s+сегодня|тренироваться)|на\\s+сегодня\\s+(?:все|хватит|достаточно)');
/* «плавал 30 минут, но не бегал», «сегодня не приседал, пресс 20»: записывается только сделанное, число чужому упражнению
   не достаётся; от одного отказа записи нет. «Не только бегал», «не дожал», «не бегал 3 дня» сюда не попадают (02.01.2027) */
const DID='(?:(?:про|по|с|от|при|под|вы|на|за|ото)?(?:делал|бежал|бегал|жал|тянул|тягивал|приседал|присел|прыгал|плавал|плыл|ходил|катал|ехал|стоял|тягал|поднимал|поднял|качал|отжимал|крутил|занимал|тренировал)(?:[аи]|ся|ась|ись)?|греб(?:л[аи])?|шел|шла|шли|(?:стал|успел|смог|пошел|пошла|пошли|буду)[аи]?)';
const DENIED=new RegExp('(?:^|\\s)н[еи]\\s+'+DID+'(?![а-я])'),CLAUSE=/\s*[,;.]+\s*(?:(?:но|а|и|зато|да)\s+)?|\s+(?:но|а|зато)\s+|\s+и\s+(?=н[еи]\s)/i;
const INSTEAD=new RegExp('^(?:(?:нет|ой|я|это)[\\s,]+)*не\\s+'+DID+'(?![а-я])[^,]*(?:,\\s*|\\s+)а\\s+(?!н[еи]\\s)');              // «не бегал, а плавал» после пробежки — поправка
const writes=r=>!!r&&(['record','plan','s12_past','copy'].includes(r.kind)||r.kind==='ask'&&r.pending?.field==='meant'||r.kind==='s15_both'&&r.list.some(writes));
/* поправка числа другими словами: «50, а не 40», «исправь 40 на 50», «не сделал 8, а 6», «было не 90, а 100», «не 5 км, а 6», «не 8, 6».
   Прежнее число ищется в последнем подходе, в том числе в минутах, часах и километрах, новое пишется туда же; «исправь на 6» — к ближайшему (02.01.2027) */
const SCALE=[['weight',1,'weight'],['reps',1,'reps'],['seconds',1,'sec'],['distance',1,'m'],['seconds',60,'min'],['distance',1000,'km'],['seconds',3600,'hour']];
const U='(?: (кг|кило\\S*|килограмм\\S*|раза?|повтор\\S*|минут\\S*|мин|секунд\\S*|сек|час\\S*|км|километр\\S*|метр\\S*|м))?',Q='(\\d+(?:\\.\\d+)?)',SO='(?:(?:нет|ой|там|это|ну|был[оаи]?|сделал[аи]?|получилось|вышло|точнее|вернее|прости|извини|ошиб(?:ся|лась)|я|вес|повторов|повторений|раз|время|минут|расстояние|дистанция|километров) )*';
const SWAP=[[new RegExp('^'+SO+'не '+SO+'(?:на |по )?'+Q+U+' а (?:на |по )?'+Q+U+'$'),0],[new RegExp('^'+SO+'(?:на |по )?'+Q+U+' а не (?:на |по )?'+Q+U+'$'),1],
 [new RegExp('^'+SO+'(?:исправ\\S*|поправ\\S*|поменя\\S*|замен\\S*|измен\\S*) (?:вес |повторы |время |расстояние )?(?:с )?'+Q+U+' на '+Q+U+'$'),0],[new RegExp('^'+SO+'не '+Q+U+' '+Q+U+'$'),0]];
const unit=x=>!x?null:/^к(?:г|ил(?:о(?!м)|огр))/.test(x)?'weight':/^(?:раз|повт)/.test(x)?'reps':/^мин/.test(x)?'min':/^сек/.test(x)?'sec':/^час/.test(x)?'hour':/^к/.test(x)?'km':'m';
function swapped(text,ctx,r){
 const e=ctx?.active?.exercises?.[ctx.lastExerciseIndex],s=(e?.sets||[]).filter(x=>x.done).at(-1);if(!s||ctx.pending||r?.backs)return r;   // «по 10, а не по 8» после трёх подходов правит все три
 const said=bot.tokenize(bot.clean(text)).map(k=>k.n!=null?String(k.n):k.t).join(' ');
 for(const [x,back] of SWAP){
  const m=x.exec(said);if(!m)continue;
  const [from,u1,to,u2]=back?[+m[3],m[4],+m[1],m[2]]:[+m[1],m[2],+m[3],m[4]],u=unit(u1)||unit(u2),fit=SCALE.filter(([k,z,n])=>s[k]!=null&&s[k]===from*z&&(!u||u===n));
  if(!fit.length||r.kind==='edit'&&r.from===from&&r.to===to&&(r.unit||fit[0][1]===1))return r;
  const c=r.kind==='edit'&&r.changes;if(c&&c[fit[0][0]]===to*fit[0][1]&&Object.keys(c).every(k=>k===fit[0][0]||c[k]===s[k]))return r;   // уже понято верно
  return {kind:'edit',target:'last',from,to,unit:fit[0][2]};
 }
 const one=/^[^\d]*?(\d+(?:\.\d+)?)$/.exec(said);
 if(r.kind==='edit'&&r.value!=null&&one){
  const near=SCALE.filter(([k])=>s[k]>0).map(([k,z])=>[Math.abs(Math.log(one[1]*z/s[k])),k,z]).sort((a,b)=>a[0]-b[0])[0];
  if(near&&near[2]!==1&&+one[1]*near[2]!==r.value)return {kind:'edit',target:'last',changes:{[near[1]]:+one[1]*near[2]}};
 }
 return r;
}
/* «неделю не бегал, сегодня 5 км», «3 дня не ходил в зал, жим 60 на 8» — перерыв, а не отказ: срок не становится числом подхода,
   а число без названия относится к тому, чего давно не было (02.01.2027) */
const GAP=/(?:^|\s)(?:(?:уже|почти|целую|целый|целых|больше|около|где-то)\s+)*(?:давно|давненько|(?:(?:\d+|один|одну|два|две|три|четыре|пять|шесть|семь|восемь|девять|десять|пару|полтора|полторы|несколько|сто|второй|третий)\s+)?(?:дн(?:я|ей)|день|недел(?:ю|и|ь)|месяц(?:а|ев)?|год(?:а)?|лет|полгода|полмесяца)|с\s+(?:нового\s+года|прошл\S+\s+\S+|понедельника|вторника|среды|четверга|пятницы|субботы|воскресенья|лета|осени|зимы|весны|января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря))(?=\s|$)/;
const BARE=/^(?:(?:сегодня|сейчас|наконец|вот|утром|днем|вечером|опять|снова|сразу|всего|только|целых|сделал[аи]?|осилил[аи]?|получилось|вышло)[\s,]+)*(?:по\s+|на\s+)?(?:\d|(?:полтора|полтинник|час|полчаса|минут[ауы]?)(?=\s|$))/;
const named=(t,ctx)=>bot.exerciseOf(t,{...ctx,active:null,pending:null})||null;
const digits=t=>bot.tokenize(bot.clean(t)).map(k=>k.n!=null?String(k.n):k.t).join(' ');
const amount=x=>bot.tokenize(bot.clean(x)).some(k=>k.n!=null)||/(?:^|\s)(?:минут[ауы]?|час|полчаса|километр)(?=\s|$)/.test(low(x));
/* «пробежал 5 км», следом «не бегал»; «жим 60 на 8» и «жим не делал»: подход уже записан — спросить, убрать ли его (Пр149, 02.01.2027) */
const ONLYNOT=new RegExp('^(?:(?:нет|ой|а|ну|я|сегодня|вообще)[\\s,]+)*(?:[а-я]+\\s+){0,3}не\\s+'+DID+'(?:\\s+[а-я]+){0,3}$');
function denied(text,ctx){
 const t=low(text).replace(/[.!]+$/,'');
 if(ctx?.pending||!ONLYNOT.test(t)||GAP.test(t)||amount(t)||/(?:^|\s)(?:вчера|позавчера|завтра|еще|пока|только|а|но|зато|и|если|когда|почему|долго|много|быстро)(?=\s)(?!\s*не\s)|(?:еще|пока|только|вчера|позавчера)\s+не\s/.test(t.replace(/^(?:а|нет|ой|ну)\s+/,'')))return null;
 const id=named(text,ctx),e=id&&(ctx?.active?.exercises||[]).find(e=>(e.exerciseId||e.id)===id&&(e.sets||[]).some(s=>s.done));if(!e)return null;
 const name=ctx.library?.find(x=>x.id===id)?.name;if(!name)return null;
 const off='убери '+name.toLowerCase(),r=first(off,{...ctx,pending:null});if(r?.kind!=='removeExercise'||r.exerciseId!==id)return null;
 return {kind:'ask',question:'«'+name+'» уже в записях. Убрать?',picks:[['Убрать',off],['Оставить','ничего не надо']],
  pending:{field:'either',yes:['да|ага|угу|убрать|убери|удали|удалить|да убери|да удали|конечно|верно',off],no:['нет|неа|не надо|не убирай|оставь|оставить|пусть|пусть будет|не нужно','ничего не надо']}};
}
const parse=(text,ctx)=>{
 const t=low(text);
 if(!DENIED.test(t)||/\?/.test(t))return swapped(text,ctx,first(text,ctx));
 const kept=denied(text,ctx);if(kept)return kept;
 const list=String(text).replace(/\s+/g,' ').trim().split(CLAUSE).filter(Boolean),gap=list.find(x=>DENIED.test(low(x))&&GAP.test(low(x)));
 if(gap&&list.length>1){
  const s=list.filter(x=>x!==gap).join(', '),it=low(gap).replace(GAP,' ').replace(/(^|\s)н[еи]\s+/,'$1').trim();
  const own=!named(s,ctx)&&BARE.test(digits(s))&&!/зал|фитнес|трениров|занимал/.test(it)&&named(it,ctx)?it+' ':'',r=own||named(s,ctx)||/зал|фитнес|трениров|занимал/.test(it)?parse(own+s,ctx):null;
  if(writes(r)||r?.kind==='edit'||r&&BARE.test(digits(s)))return r;
 }
 const whole=first(text,ctx),left=list.filter(x=>!DENIED.test(low(x))||amount(low(x).replace(GAP,' ')));
 // «плавание 30 минут», следом «не бегал» переносило плавание в бег; «десятый не пошёл, девять» — поправка подхода, её не трогать
 const moves=whole?.kind==='edit'&&!whole.answer&&!!(whole.exerciseId||whole.changes||gap||!left.length||left.length<list.length&&left.some(x=>named(x,ctx)));
 if(!writes(whole)&&!moves||moves&&INSTEAD.test(t)||left.length===list.length)return swapped(text,ctx,whole);
 const r=left.length?first(left.join(', '),ctx):null;
 if(r&&r.kind===whole.kind&&r.kind==='record'&&!whole.next&&r.exerciseId===whole.exerciseId)return whole;   // «не смог доделать, 60 на 6»: упражнение то же, заметка цела
 return writes(r)?r:say('Хорошо, не записываю.','not');
};
const NOTDONE=new RegExp('^(?:(?:нет|я|ой|ну|сегодня|еще|пока|а)[\\s,]+)*не\\s+'+DID+'(?![а-я])[^,]*$');
/* Те же слова короче (Пр168, Пр169, 02.01.2027): «бег 3 км и ещё 2» — два километра, а не две минуты; «плюс 10» после отжиманий — ещё 10;
   «отжимания 20, приседания тоже» — по двадцать; «не планировал, но пробежал 5 км» — пробежка. */
const plain=(text,ctx)=>{
 const s=String(text).replace(/\s+/g,' ').trim();if(/\?/.test(s))return text;
 let m=/^(.*?(\d+(?:[.,]\d+)?)\s*(км|километр[а-я]*|метр[а-я]*|минут[а-я]*|мин|час[а-я]*))\s+(?:и\s+(?:ещ[её]|плюс)|плюс|ещ[её])\s+(\d+(?:[.,]\d+)?)[.!]?$/i.exec(s);if(m)return m[1]+' и ещё '+m[4]+' '+m[3];
 m=/^(?:и\s+)?(?:плюс|\+)\s*(\d+(?:[.,]\d+)?(?:\s*[а-я]+)?)[.!]?$/i.exec(s);if(m&&!/к(?:г|ило)/i.test(m[1])&&ctx?.active&&!ctx.pending&&ctx.lastExerciseIndex!=null&&!ctx.active.exercises?.[ctx.lastExerciseIndex]?.sets?.some(x=>x.weight>0))return 'ещё '+m[1];   // «+5 кг» и «+5» в жиме — о весе
 m=/^(?:(?:я|вообще|сегодня|сначала)\s+)*(?:не\s+(?:планировал[аи]?|хотел[аи]?|собирал(?:ся|ась|ись)|думал[аи]?)|не\s+было\s+(?:сил|времени|желания|настроения))(?:\s+(?:бегать|тренироваться|заниматься|идти|сегодня|вообще))*\s*,?\s+(?:но|а)\s+(?:вс[её][- ](?:же|таки|равно)\s+)?(?!не\s)(.+)$/i.exec(s);if(m&&/\d/.test(m[1]))return m[1];
 m=/^([а-яё ]+?\s)(\d+)((?:\s+раз[а]?)?)(?:,\s*(?:и\s+|а\s+)?|\s+и\s+)(?:столько\s+же\s+([а-яё ]+?)|([а-яё]+(?:\s[а-яё]+)?)\s+(?:тоже|столько\s+же|так\s+же))[.!]?$/i.exec(s);if(m&&!/(?:^|\s)(?:не|болит|болят)(?:\s|$)/i.test(s))return m[1]+m[2]+m[3]+', '+(m[4]||m[5])+' '+m[2];
 return text;
};
bot.parse=(text,ctx)=>{
 if(!ctx?.noCommands)text=plain(text,ctx);
 const t=low(text);
 if(ctx?.pending?.record&&NOTDONE.test(t)&&!/\?|\s(?:а|но|зато)\s/.test(t)&&!amount(text)){   // ответ на «уже сделал или только добавить?»
  const id=named(text,ctx);if(id&&id!==ctx.pending.record.exerciseId)return say('Хорошо, не записываю.','not');
  return inner(/(?:^|\s)(?:еще|пока)\s/.test(t)?'ещё не делал':'не делал',ctx);
 }
 return ctx?.noCommands||ctx?.pending?.record?inner(text,ctx):parse(text,ctx);
};
const first=(text,ctx)=>{
 const t=low(text);let m;
 if(ctx?.active){
  // «то же самое ещё два раза» — два таких же подхода, а не два повтора
  if((m=COPIES.exec(t))){const n=m[1]||m[2];return inner(/^(?:один|1)$/.test(n)?'ещё раз так же':'ещё '+n+' таких же',ctx);}
  if(AGAIN.test(t)||ONCE.test(t))return inner('ещё раз так же',ctx);
  if((m=FAILED.exec(t))){const n=bot.tokenize(bot.clean(m[1])).find(k=>k.n!=null)?.n;if(n>0&&n<100)return inner('там было '+n,ctx);}
  if(WASOLD.test(t))return inner('это было '+(/позавчера/.test(t)?'позавчера':'вчера'),ctx);
 }
 if((m=LIFT.exec(t))){const now=ctx?.active?.exercises?.[ctx.lastExerciseIndex],all=[...(ctx?.own||[]),...(ctx?.library||[])],name=now&&all.find(e=>e.id===now.id)?.name||'';
  return inner((/тяга/i.test(name)?'':'тяга ')+m[1],ctx);}   // идёт тяга — подход ей, иначе спросить, какая
 // в хвосте есть число или «потом» — там ещё одна запись, её терять нельзя: фразу целиком читают прежние правила
 const cut=/,\s*|\s+(?:потом|затем|и)\s+/.exec(t),head=cut?t.slice(0,cut.index):t,tail=cut?t.slice(cut.index):'';
 if(!/потом|затем/.test(tail)&&!bot.tokenize(bot.clean(tail)).some(k=>k.n!=null))for(const [name,x] of NONE)if(new RegExp(LEAD+'(?:занимал(?:ся|ась)\\s+)?(?:'+x+')'+AMOUNT+'$').test(head))return {...inner('йога',{...ctx,pending:null}),kind:'notFound',reply:'В справочнике нет',action:'Создать своё',name};
 if((m=PARTS.exec(t))&&new RegExp('(?:^|[\\s,])(?:'+START+'|тренировку)(?:[\\s,]|$)').test(t)){
  const list=m[1].split(/\s+и\s+|,\s*|\s*\+\s*/),q=list.find(x=>{const r=inner('начинаю тренировку на '+x,{...ctx,pending:null});return r.kind==='startProgram'&&r.templateId;});
  return inner(q?'начинаю тренировку на '+q:'начать тренировку',ctx);}
 // «чем бы мне присед подменить, он надоел»; про боль не трогаем — там отвечает база
 if((m=/^(?:а\s+|ну\s+)?чем\s+(?:(?:бы|мне|можно|лучше)\s+)*([а-я]+(?:\s+[а-я]+){0,2}?)\s+(?:подменить|сменить|заменить)(?:[\s,]+(?:он|она|они|мне)?\s*(?:уже\s+)?(?:надоел[аи]?|наскучил[аи]?|приел[а-я]*))?$/.exec(t)))return inner('чем заменить '+m[1],ctx);
 if(!ctx?.active&&OVER.test(t)&&/сегодня|тренир/.test(t))return inner('закончил тренировку',ctx);
 return inner(text,ctx);
};
})(typeof window!=='undefined'?window:globalThis);
