/* Amurio Sport · бот, задание 2 (19.12.2026), часть А: команды и вопросы. Только правила, без языковой модели.
   Файл вызывается в начале parse() (bot/parse.js): вернул действие — оно и есть ответ; вернул null — фраза идёт
   обычным разбором подходов. Здесь ничего не записывается и не выполняется: только {kind,...} по договорённости.
   Решения:
   1. Своя нормализация, а не h.clean: clean превращает «19:00» в «19 мин 00 сек», а здесь время нужно как есть.
      Числа словами — через h.tokenize («семь утра» → «7 утра», «час десять» → «час 10»).
   2. Порядок проверок: таймер, отдых, пауза/продолжение, правка времени, конец, сохранение, расписание, запуск
      программы, замена, удаление, история, замеры. Сомнение — null, пусть решает разборщик подходов.
   3. «Жим 80 на 8, отдых 2 минуты»: часть до слова «отдых» разбирается h.parseRest; получилась запись — отдых
      уходит в конец цепочки next. Фраза запуска («начни тренировку: …, перерыв 3 минуты») — null, её умеет plan().
   4. Отдых и таймер без единицы: до 10 — минуты, больше — секунды (как в plan()).
   5. Своя программа ищется по словам названия с формами слова («грудную» — «Грудь»); подошло несколько — options.
   6. Замеры: слово замера и сразу число, больше во фразе ничего; число вне разумных пределов — не замер.
      «Вес 85» в идущей тренировке — вес подхода (null); вне тренировки — вес тела.
      «Бедра 58» — обхват бедра (правое и левое); бёдра — «бёдер», «таз», «ягодицы» или «бёдра» через «ё».
   7. Дата в расписании — строкой 'ММ-ДД', год и ближайший день считает чат.
   — Claude · 19.12.2026 */
(function(root){
'use strict';
const MONTHS=['январ','феврал','март','апрел','ма[яй]','июн','июл','август','сентябр','октябр','ноябр','декабр'];
const WEEK=['понедельни[кч]','вторни[кч]','сред[ауые]','четверг','пятни[цч]','суббот','воскрес(?:ень|н)'];   // и «пятничную тренировку»
const ORD={первого:1,второго:2,третьего:3,четвертого:4,пятого:5,шестого:6,седьмого:7,восьмого:8,девятого:9,десятого:10,одиннадцатого:11,двенадцатого:12};
const SMALL=new Set(['и','на','в','во','с','со','для','по','к']);
const START_DROP=/^(?:начни|начинай|начнем|начать|запусти|запускай|запустить|давай|стартуй|старт|открой|включи|поехали|мою|мои|мое|моя|свою|сегодня|сейчас|пожалуйста|ну|тренировк\S*|программ\S*)$/;
const SCHED_DROP=new RegExp('^(?:запланир|назнач|постав|запиш|записать|добав|перенес|перенос|передвин|сдвин|тренировк|расписани|календар|программ|послезавтра|завтра|сегодня|'
 +WEEK.join('|')+'|'+MONTHS.join('|')+'|утр|вечер|дня$|ночи$|час|мин|пол$|пол\\S+ого$|мою$|мои$|мне$|пожалуйста$|следующ|ближайш|эту$)');
/* замеры: [слова, ключи]; у парных — правая, левая. 'W' — вес тела, слова зависят от того, идёт ли тренировка */
const MEASURES=[['под грудью',['underChest']],['верх\\S* живота',['upperAbs']],['низ\\S* живота',['lowerAbs']],['W',['weight']],
 ['ше[яюи]',['neck']],['плеч\\S*',['shoulders']],['груд\\S*',['chest']],['тали\\S*',['waist']],['бедер|таз\\S*|ягодиц\\S*',['hips']],
 ['бицепс\\S*',['bicepsR','bicepsL']],['предплеч\\S*',['forearmR','forearmL']],['бедр\\S*',['thighR','thighL']],['голен\\S*|икр[аыу]',['calfR','calfL']]];
const RANGE={weight:[25,400],neck:[20,70],shoulders:[60,200],chest:[50,200],underChest:[50,200],biceps:[15,70],forearm:[12,60],
 upperAbs:[40,250],waist:[40,250],lowerAbs:[40,250],hips:[50,250],thigh:[25,120],calf:[15,80]};
const ASK=question=>({kind:'ask',question});
const SWAP='Какое упражнение на какое поменять?';
const num=w=>/^\d+(?:\.\d+)?$/.test(w||'')?Number(w):null;
const pad=n=>String(n).padStart(2,'0');

/* ---------- Подготовка ---------- */
function norm(text,h){
 const s=String(text||'').toLowerCase().replaceAll('ё','е').replace(/(\d),(\d)/g,'$1.$2')
  .replace(/[^а-яa-z0-9.:\s]/g,' ').replace(/\.(?!\d)|(?<!\d)\./g,' ').replace(/:(?!\d)|(?<!\d):/g,' ').replace(/\s+/g,' ').trim()
  .replace(/(^| )полтор\S*/g,(m,a)=>a+'1.5').replace(/(^| )(в|к|до|около) (\d{1,2})\.([0-5]\d)(?!\d)/g,'$1$2 $3:$4');   // «в 21.30» — время
 return s?h.textOf(h.tokenize(s)):'';
}
const unit=w=>/^(?:ч|час|часа|часов|часик)$/.test(w)?3600:/^(?:м|мин|минут[аыу]?|минутк[аиу])$/.test(w)?60:/^(?:с|сек|секунд[аыу]?|секундочк[аиу])$/.test(w)?1:0;   // «секундомер» — не единица
/* длительность в секундах: «2 минуты», «2:30», «час 10», «минуту 20», «полчаса»; нет — null */
function dur(s){
 const c=s.match(/(?:^| )(\d+):(\d\d)(?= |$)/);if(c)return c[1]*60+ +c[2];
 const w=s.split(' ');let t=0,found=false;
 for(let i=0;i<w.length;i++){
  if(w[i]==='полчаса'||w[i]==='полминуты'){t+=w[i]==='полчаса'?1800:30;found=true;continue;}
  const u=unit(w[i]),p=num(w[i-1]);
  if(!u||(w[i].length===1&&p==null))continue;                    // «с», «м», «ч» — единицы только после числа
  t+=(p??1)*u;found=true;
  const nx=num(w[i+1]);
  if(u>1&&nx!=null&&nx<60&&!unit(w[i+2]||'')){t+=nx*u/60;i++;}    // «час 10», «минуту 20»
 }
 return found&&t>0?Math.round(t):null;
}
/* одно число без единицы: до 10 — минуты, больше — секунды */
function bare(s){
 const n=s.match(/\d+(?:\.\d+)?/g)||[];
 if(n.length!==1||/(?:^| )(?:раз|кг|повтор\S*)(?: |$)/.test(s))return null;
 const v=Number(n[0]);return v>0?Math.round(v<=10?v*60:v):null;
}
/* время дня 'ЧЧ:ММ' из фразы; na — считать ли «на 9» временем (расписание — да, правка времени — нет) */
function clock(P,na){
 P=P.replace(/ (?:а )?не (?:в |на |к )?\d{1,2}(?::\d\d)?(?: (?:час\S*|утра|вечера|дня|ночи))?(?= )/g,' ');   // «а не в 20»
 const prep=' (?:в|во|к|около'+(na?'|на|до':'')+') ',not='(?= )(?! (?:раз|кг|кило|подход|повтор|сет|мин|сек|км|м ))';
 let hh=null,mm=0,m;
 if((m=P.match(/ (\d{1,2}):(\d\d) /))){hh=+m[1];mm=+m[2];}
 else if((m=P.match(/ пол ?([а-я]+ого) /))&&ORD[m[1]]){hh=ORD[m[1]]-1||12;mm=30;}                            // «полвосьмого»
 else if((m=P.match(new RegExp(prep+'(\\d{1,2}) ([0-5]\\d)'+not)))){hh=+m[1];mm=+m[2];}
 else if((m=P.match(new RegExp(prep+'(\\d{1,2})'+not)))||(m=P.match(/ (\d{1,2}) (?:час\S* )?(?:утра|вечера|дня|ночи) /)))hh=+m[1];
 if(hh==null)return null;
 if(/ (вечера|вечером|дня) /.test(P)&&hh<12)hh+=12;
 if(/ ночи /.test(P)&&hh===12)hh=0;
 return hh>23||mm>59?null:pad(hh)+':'+pad(mm);
}
/* слова с формами: «грудную» — «грудь», «ног» — «ноги» */
function alike(a,b){
 if(a===b)return true;
 if(a.length<3||b.length<3)return false;
 let p=0;while(p<a.length&&p<b.length&&a[p]===b[p])p++;
 return p>=3&&p>=Math.min(a.length,b.length)-1;
}
/* свои программы, в названии которых есть каждое слово запроса */
function programs(ctx,words){
 if(!words.length)return [];
 return (ctx.programs||[]).filter(p=>{
  const t=String(p.title||'').toLowerCase().replaceAll('ё','е').split(/[^а-яa-z0-9]+/).filter(Boolean);
  return words.every(w=>t.some(x=>alike(w,x)));
 }).map(p=>p.id);
}

/* ---------- Команды ---------- */
function timer(s,P){
 if(!/ (таймер\S*|секундомер\S*|засек\S*|засеч\S*) /.test(P))return null;
 if(/ (перерыв\S*|отдых\S*) /.test(P)&&!/\d/.test(s))return null;   // «перерыв секундомером» — вид перерыва, пачка S6 (19.12.2026)
 if(/ (останов\S*|стоп|выключ\S*|отключ\S*|выруб\S*|убери|сбрось|хватит) /.test(P))return {kind:'timer',mode:'stop',seconds:null};
 const sec=dur(s)??(/ таймер/.test(P)?bare(s):null);                        // «включи секундомер» — без числа (Claude · 19.12.2026)
 if(sec!=null)return {kind:'timer',mode:'countdown',seconds:sec};
 return {kind:'timer',mode:/ таймер/.test(P)?'countdown':'stopwatch',seconds:null};
}
function rest(text,s,P,ctx,h,id){
 if(!/ (отдых\S*|отдох\S*|передых\S*|передох\S*|перерыв\S*|пауз[аыу]) /.test(P))return null;
 const low=String(text||'').toLowerCase().replaceAll('ё','е'),i=low.search(/отдых|отдох|передых|передох|перерыв|пауз[аыу]/);
 if(i<0)return null;
 const head=low.slice(0,i).replace(/[\s,;.:!—-]+$/,'').replace(/ (?:и|а|потом|затем)$/,''),hn=norm(head,h);
 // «…, отдых 2 минуты, присед 100 на 5» — после отдыха фраза идёт дальше (длинная диктовка, 22.12.2026)
 const CUT=/[,;.!](?!\d)\s*|\s(?:потом|затем|дальше)\s|(?<=минут\S*|секунд\S*|\sмин|\sсек)\s+(?:и\s+)?(?=[а-я]|\d+(?:[.,]\d+)?\s*(?:кг|на|раз|[xх×])(?![а-я]))/g;let cut=null;
 for(let m,first=true;!cut&&(m=CUT.exec(low.slice(i)));first=false){
  const x=norm(low.slice(i,i+m.index),h);
  if(/(?:^|[^\d ] )(?:минуты|минут|минутки|секунды|секунд)$/.test(x))continue;      // «отдых минуты | три, присед…» — число ещё впереди
  if((dur(x)??(first?bare(x):null))!=null)cut=m;                                    // «перерыв подольше, минуты три» — время ещё не названо
 }
 const after=cut?low.slice(i+cut.index+cut[0].length).trim():'',tail=norm(after&&/\d|минут/.test(after)?low.slice(i,i+cut.index):low.slice(i),h);
 let sec=dur(tail)??bare(tail),alone=false;
 if(sec==null&&/^(?:\d+(?:\.\d+)? )?(?:мин\S*|сек\S*|час\S*|полминуты|полчаса)$|^\d+:\d\d$/.test(hn)){sec=dur(hn);alone=true;}   // «2 минуты отдыха»
 if(!sec)return null;
 if(!alone&&/\d/.test(hn)){                                        // «жим 80 на 8, отдых 2 минуты»
  const rec=h.parseRest(head,id&&!h.named(head)?id:null);
  if(!rec||rec.kind!=='record')return null;
  let r=rec;while(r.next)r=r.next;
  r.next={kind:'rest',seconds:sec};
  if(/\d|минут/.test(after)){
   const more=rest(after,norm(after,h),' '+norm(after,h)+' ',ctx,h,r.exerciseId)||h.parseRest(after,h.named(after)?null:r.exerciseId);
   if(more?.kind==='record'&&more.exerciseId)return h.chained(rec,more);
  }
  return rec;
 }
 if(!alone&&/ (трениров\S*|добав\S*|начн\S*|начин\S*|запус\S*|созда\S*|собер\S*|запланир\S*) /.test(' '+hn+' '))return null;   // запуск тренировки — plan()
 // «отдых 3 минуты, присед 100 на 5»: перерыв назван первым, подход за ним терялся (31.12.2026)
 if(!alone&&!hn&&/\d|минут/.test(after)&&(h.named(after)||/\d\s*(?:на|по|[xх×]|кг|раз|повтор)/.test(norm(after,h)))){
  if(/(?:^|[^а-я])(?:после)?завтра(?![а-я])|(?:^|[^а-я])(?:буду|собираюсь|планирую|хочу|надо|нужно|осталось|остался|следующ[а-я]+)(?![а-я])/.test(after))return {kind:'rest',seconds:sec,exerciseId:null,note:'Это на будущее, в тренировку не записал. Сделаешь — скажи, и запишу.'};
  const at=h.exerciseIn(tail),on=at&&at!=='rest'?at:null,more=h.parseRest(after,h.named(after)?null:on||id);
  if(more?.kind==='record'&&more.exerciseId)return leadRest(more,sec,on,ctx);
  if(more?.kind==='notFound'&&/\d (?:на|по|x|х|кг|раз|повтор\S*) ?\d*/.test(norm(after,h))||more?.kind==='ask'&&more.pending?.field==='exercise')return {kind:'rest',seconds:sec,exerciseId:on,later:[{...more,said:after}]};
 }
 return {kind:'rest',seconds:sec,exerciseId:h.exerciseIn(s)};
}
/* перерыв раньше подхода: он стоит после прошлого отмеченного подхода; такого нет — после названного */
function leadRest(rec,sec,on,ctx){
 const list=ctx.active?.exercises||[],e=on?list.findLast(x=>x.id===on):list[ctx.lastExerciseIndex]||null;
 if(e?.sets.some(x=>x.done))return {...rec,restBefore:{kind:'rest',seconds:sec,exerciseId:e.id}};
 let r=rec;while(r.next)r=r.next;
 r.next={kind:'rest',seconds:sec,exerciseId:null,led:true};return rec;
}
function pauseResume(s,p){
 if(/\d/.test(s))return null;
 if(/^(пауза|паузу|на паузу|приостанов\S*( тренировк\S*)?|(стоп|останови|останавливай) тренировк\S*|(поставь|ставь) (тренировк\S* )?на паузу|тренировк\S* на паузу)$/.test(p))return {kind:'pause'};
 if(/^((давай )?(продолж\S*|возобнов\S*)( тренировк\S*)?|(сними|снимай|снять|убери) (тренировк\S* )?с паузы|(сними|убери|отмени|отменить|выключи) паузу|с паузы|(поехали|едем|идем|погнали) дальше)$/.test(p))return {kind:'resume'};
 return null;
}
function editTime(s,P,h){
 const start=/ (начал\S*|стартовал\S*|старт) /.test(P),end=/ (законч\S*|заверш\S*|окончил\S*|конец|финиш\S*) /.test(P);
 if(start||end){
  const t=clock(P,false);
  if(t&&!h.exerciseIn(s))return {kind:'editTime',field:start?'start':'end',time:t,minutes:null};
 }
 const named=/ (длительност\S*|продолжительност\S*) /.test(P);
 if(named||/ (длил\S*|продлил\S*) | тренировк\S* (была|шла|заняла|идет|длится) /.test(P)){
  const c=s.match(/(?:^| )(\d{1,2}):(\d\d)(?= |$)/),d=dur(s),n=named?s.match(/\d+/):null;                    // «1:10» здесь — час десять
  const min=c?c[1]*60+ +c[2]:d!=null?Math.round(d/60):n?+n[0]:null;
  if(min>0)return {kind:'editTime',field:'duration',time:null,minutes:min};
 }
 return null;
}
function finish(s,P,p){
 if(/\d/.test(s)||/ (?:не|добав\S*) /.test(P))return null;                                       // «добавить в конец тренировки планку» — не конец
 const yes=(/ (заверш\S*|законч\S*|заканчива\S*|оконч\S*|конец|финиш\S*) /.test(P)&&/ тренировк/.test(P))
  ||/^тренировк\S* (все|окончена|закончена|завершена)$/.test(p)
  ||/^(заверши|завершай|завершаем|завершить|заканчивай|заканчиваем|закончи|закончим|закончить|на сегодня все|на сегодня хватит|хватит на сегодня)$/.test(p);
 return yes?{kind:'finish'}:null;
}
function saveProgram(P){
 return / (сохрани\S*|запомни\S*) /.test(P)&&/ (программ\S*|шаблон\S*|тренировк\S*) /.test(P)?{kind:'saveProgram'}:null;
}
function schedule(s,P,ctx,h){
 if(/ (вчера\S*|позавчера\S*) /.test(P)&&!/ (перенес\S*|перенос\S*|сдвин\S*) /.test(P))return null;   // прошлая тренировка — не расписание (пачка S3, 19.12.2026)
 const move=/ (перенес\S*|перенос\S*|передвин\S*|сдвин\S*) /.test(P),sure=/ (запланир\S*|назнач\S*) | в (расписани\S*|календар\S*) /.test(P),
  soft=/ (поставь|запиши|записать|добавь) /.test(P)&&/ тренировк/.test(P);
 if(!(move||sure||soft)||/ (подход\S*|сет\S*|повтор\S*|кг) /.test(P))return null;
 if(move){const i=P.lastIndexOf(' на '),day=x=>/ (?:сегодня\S*|завтра\S*|послезавтра\S*) /.test(x)||WEEK.some(w=>new RegExp(' '+w+'\\S* ').test(x))||new RegExp(' \\d{1,2} (?:'+MONTHS.join('|')+')').test(x);   // «с пятницы на субботу»: названо занятие дня — его ищет пачка S4 (аудит 22.12.2026)
  if(i>0&&day(P.slice(0,i+1))&&day(P.slice(i+3)))return null;}
 const relative=/ послезавтра\S* /.test(P)?'aftertomorrow':/ завтра\S* /.test(P)?'tomorrow':/ сегодня\S* /.test(P)?'today':null;
 const weekday=WEEK.findIndex(w=>new RegExp(' '+w+'\\S* ').test(P))+1||null;
 const d=P.match(new RegExp(' (\\d{1,2}) ('+MONTHS.join('|')+')\\S* '));
 const day=d?pad(MONTHS.findIndex(x=>new RegExp('^'+x).test(d[2]))+1)+'-'+pad(d[1]):null;
 const time=clock(d?P.replace(d[0],' '):P,true);
 const q=s.split(' ').filter(w=>!/^\d/.test(w)&&!SMALL.has(w)&&!SCHED_DROP.test(w)),ids=programs(ctx,q);
 if(!ids.length&&h.exerciseIn(s))return null;                                                               // «запланируй жим…» — это plan()
 if(!(relative||weekday||day||time)&&((soft&&!sure)||(move&&!/ тренировк/.test(P))))return null;
 return {kind:'schedule',templateId:ids.length===1?ids[0]:null,query:q.length?q.join(' '):null,day,weekday,relative,time,move};
}
function startProgram(s,P,ctx,h){
 if(!/^(?:ну )?(?:начни|начинай|начнем|начать|запусти|запускай|запустить|давай|стартуй|старт|открой|включи|поехали) /.test(s+' ')
  ||/ (подход\S*|сет\S*|раз|кг) /.test(P))return null;
 const explicit=/ (мою|мои|мое|моя|свою) | программ/.test(P),q=s.split(' ').filter(w=>!SMALL.has(w)&&!START_DROP.test(w));
 if(!q.length)return null;
 const ids=programs(ctx,q);
 if(!ids.length&&(!explicit||/\d/.test(s)||h.exerciseIn(q.join(' '))))return null;
 return {kind:'startProgram',query:q.join(' '),templateId:ids.length===1?ids[0]:null,options:ids.length>1?ids:[]};
}
function replaceExercise(s,h){
 if(/\d/.test(s)||/(?:^| )(?:название|имя)(?= |$)/.test(s))return null;
 if(/(?:^| )(?:понедельник|вторник|сред[ау]|четверг|пятниц[ау]|суббот[ау]|воскресенье|заняти\S*|расписани\S*)(?= |$)/.test(s))return null;   // занятие в расписании — пачка S8 (19.12.2026)
 const ok=(a,b)=>a&&b&&a!==b?{kind:'replaceExercise',fromId:a,toId:b}:null;
 // «не хочу присед, замени чем-нибудь» — на что менять, не сказано: спросить, подходы не трогать (22.12.2026)
 if(/(?:^| )(?:поменяй|поменять|замени|заменить|смени)(?= |$)/.test(s)&&/(?:^| )(?:чем нибудь|чем то|чем другим|на что нибудь|на что то|на другое)$/.test(s)&&h.exerciseIn(s))return ASK(SWAP);
 let m=s.match(/(?:^| )(?:поменяй|поменять|поменяем|замени|заменить|заменим|смени)(?: упражнени\S*)? (.+)$/);
 if(m){
  const w=m[1].split(' ');let one=false;
  for(let i=w.length-2;i>0;i--){                                   // «жим на наклонной на присед»: ищем «на», где обе части — упражнения
   if(w[i]!=='на')continue;
   const a=h.exerciseIn(w.slice(0,i).join(' ')),b=h.exerciseIn(w.slice(i+1).join(' ')),r=ok(a,b);
   if(r)return r;
   one=one||!!(a||b);
  }
  return one?ASK(SWAP):null;
 }
 m=s.match(/^(.*?) ?вместо (.+)$/);if(!m)return null;
 const to=m[1]?h.exerciseIn(m[1]):null;
 if(to)return ok(h.exerciseIn(m[2]),to)||ASK(SWAP);                // «присед вместо жима»
 const w=m[2].split(' ');
 for(let k=1;k<w.length;k++){const r=ok(h.exerciseIn(w.slice(0,k).join(' ')),h.exerciseIn(w.slice(k).join(' ')));if(r)return r;}   // «вместо жима присед»
 return h.exerciseIn(m[2])?ASK(SWAP):null;
}
function removeExercise(s,P,ctx,h){
 if(!/ (убери|убрать|уберем|удали|удалить|удалим|выкинь|исключи|вычеркни) /.test(P)||/\d/.test(s))return null;
 if(/ (расписани\S*|программ\S*|шаблон\S*|вчера\S*|позавчера\S*|заняти\S*|кнопк\S*|главн\S*) /.test(P))return null;   // расписание, программа, прошлая запись — пачки S3/S4 (19.12.2026)
 const list=(ctx.active&&ctx.active.exercises)||[];
 if(/ последн\S* упражнени/.test(P))return list.length?{kind:'removeExercise',exerciseId:list[list.length-1].id}:ASK('Какое упражнение убрать?');
 if(/ (подход\S*|сет\S*|последн\S*|повтор\S*|запись|вес) /.test(P))return null;                              // «убери последний» — разборщик
 const said=s.split(/[.,!;]? *(?:только|оставь|оставить|а вот|кроме)(?= |$)/)[0];                 // «штангу убери… только гантели» — убрать названное до «только» (22.12.2026)
 let id=h.exerciseIn(said);
 if(!id&&h.named?.(said))return ASK('Какое упражнение убрать?');                                // «разводку убери, гантели заняты» — не тяга гантели (22.12.2026)
 if(!id){const kit=[[/штанг/,/^barbell/],[/гантел/,/^dumbbell/],[/гир[яиюе]/,/^kettlebell/]].find(([w])=>w.test(said.replace(/(?:штанг|гантел|гир)\S* (?:занят\S*|нет|сломан\S*)/g,' ')));
  const hit=kit?list.filter(e=>kit[1].test(e.id)):[];if(hit.length===1)id=hit[0].id;}
 if(id)return {kind:'removeExercise',exerciseId:id};
 return / упражнени| из тренировк/.test(P)?ASK('Какое упражнение убрать?'):null;
}
function history(s,P,ctx,h){
 if(/\d/.test(s)||/ истори\S* тренировок /.test(P))return null;
 const best=/ (рекорд\S*|максимум\S*|максимальн\S*|макс) | лучш\S* (подход\S*|результат\S*|вес|раз) /.test(P);
 const last=/ истори\S* /.test(P)||(/ (прошл\S*|предыдущ\S*) | (последн\S*|крайн\S*) (раз|тренировк\S*) | до этого | раньше /.test(P)
  &&/ (сколько|что|какой|какая|какие|какое|покажи|показать|напомни|было|был|были) /.test(P));
 if(!best&&!last)return null;
 const list=(ctx.active&&ctx.active.exercises)||[],cur=list[ctx.lastExerciseIndex]||list[list.length-1];
 const id=h.exerciseIn(s)||(cur&&cur.id)||null;
 return id?{kind:'history',exerciseId:id,ask:best?'best':'last'}:ASK('Историю какого упражнения показать?');
}
function measure(text,ctx,h){
 let left=' '+norm(String(text||'').replace(/бёдра/gi,'бедер'),h)+' ';const found=[];
 for(const [w,keys] of MEASURES){
  const words=w==='W'?'мой вес тела|вес тела|мой вес|масса тела|вешу|весил\\S*'+(ctx.active?'':'|вес'):w;   // «вес 85» в тренировке — вес подхода
  const re=new RegExp(' (?:обхват\\S* )?(?:(прав\\S*|лев\\S*) )?(?:'+words+')(?: (прав\\S*|лев\\S*))?(?: (?:стал\\S*|был\\S*|сейчас|теперь|сегодня))? (\\d+(?:\\.\\d+)?)(?: (?:см|сантиметр\\S*|кг|кило\\S*))?(?= )','g');
  left=left.replace(re,(m,a,b,n,at)=>{
   const side=a||b,v=Number(n),r=RANGE[keys[0].replace(/[RL]$/,'')];
   if(v<r[0]||v>r[1])return m;                                     // «грудь 12» — не обхват
   for(const k of keys.length>1&&side?[keys[/^прав/.test(side)?0:1]]:keys)found.push({at,key:k,value:v});
   return ' '.repeat(m.length);
  });
 }
 if(!found.length)return null;
 if(left.replace(/(?<= )(?:мой|моя|мои|мое|у|меня|я|и|а|сейчас|сегодня|теперь|утром|вечером|запиши|запишем|записать|замер\S*|обхват\S*)(?= )/g,'').trim())return null;
 return {kind:'measure',items:found.sort((x,y)=>x.at-y.at).map(({key,value})=>({key,value}))};
}

root.HappySportBotCommands=function(text,ctx,h){
 ctx=ctx||{};
 const s=norm(text,h);if(!s)return null;
 const P=' '+s+' ',p=s.replace(/(^| )(?:пожалуйста|плиз|ну)(?= |$)/g,'').trim();
 return timer(s,P)||rest(text,s,P,ctx,h)||pauseResume(s,p)||editTime(s,P,h)||finish(s,P,p)||saveProgram(P)
  ||schedule(s,P,ctx,h)||startProgram(s,P,ctx,h)||replaceExercise(s,h)||removeExercise(s,P,ctx,h)||history(s,P,ctx,h)||measure(text,ctx,h)||null;
};
})(typeof window!=='undefined'?window:globalThis);
