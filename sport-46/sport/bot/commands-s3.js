/* Amurio Sport · бот, пачка S3 (решение Астамура 19.12.2026): разбор новых команд. Только правила, без языковой модели.
   Файл добавляет одну функцию в HappySportBotCommandsMore: parse() зовёт её, когда bot/commands-ru.js вернул null.
   Здесь ничего не записывается и не выполняется: только действие {kind:'s3_…'} или null.
   Решения:
   1. Маркеры ищутся по фразе без разбора чисел (plain): порядковые слова («первыми», «вторым») остаются словами.
      Числа словами — через h.tokenize, только там, где числа нужны (план подходов, часы, сколько нажатий).
   2. Порядок: заметка (её текст может быть любым), отмена завершения, «верни удалённое», программа («в программе …»),
      создание программы, прошедшая тренировка, старт по расписанию, старт по виду спорта, повтор, хват, порядок,
      техника, счётчики. Сомнение — null.
   3. Вид спорта и счётчики разбор не знает (их нет в ctx): уходит query, ищет его чат.
   4. Программа ищется как в commands-ru.js (формы слова); из нескольких берётся та, чьё название совпало целиком.
   5. «С шести до семи» без «утра/вечера» — unsure:true, время суток спросит чат.
   6. Счётчик: «плюс/минус» без слов, кроме числа и единиц («плюс пять», «минус 5 кг»), — не счётчик (это вес подхода).
   — Claude · 19.12.2026 */
(function(root){
'use strict';
const SMALL=new Set(['и','на','в','во','с','со','для','по','к','из','за','у']);
const MONTHS=['январ','феврал','март','апрел','ма[яй]','июн','июл','август','сентябр','октябр','ноябр','декабр'];
const WEEK=['понедельник','вторник','сред[ауые]','четверг','пятниц','суббот','воскресень'];
const HOURS={часу:1,двух:2,трех:3,четырех:4,пяти:5,шести:6,семи:7,восьми:8,девяти:9,десяти:10,одиннадцати:11,двенадцати:12};
const ORD={втор:2,трет:3,четверт:4,пят:5,шест:6};
const VARIANTS=[['wide',/ широк\S* /],['narrow',/ узк\S* /],['reverse',/ обратн\S* /],['neutral',/ (?:нейтральн\S*|параллельн\S*) /],['straight',/ прям\S* /],['medium',/ средн\S* /]];
const DROP=/(^| )(?:добав\S*|включи\S*|вставь\S*|допиши\S*|закинь|сделай|поставь|пусть|будет|созда\S*|собер\S*|составь|заведи|измени\S*|упражнени[еяй]|еще|туда|пожалуйста)(?= |$)/g;
const NEXT=/(?<=\d(?: (?:подход\S*|сет\S*|раз|повтор\S*|кг|сек\S*|мин\S*))?) (?=(?!(?:подход\S*|сет\S*|раз|повтор\S*|кг|кило\S*|сек\S*|мин\S*|по|на|х|x)(?: |$))[а-яa-z]{3,})/;
const PROG=/(?:^|\s)(?:в|к|для)\s+(?:мо[а-я]+\s+|сво[а-я]+\s+)?(?:программ[а-я]*|шаблон[а-я]*)(?![а-я])[\s:]*/;
const pad=n=>String(n).padStart(2,'0');
const lower=t=>String(t||'').toLowerCase().replaceAll('ё','е');
const plain=t=>lower(t).replace(/(\d),(\d)/g,'$1.$2').replace(/[^а-яa-z0-9.:\s]/g,' ').replace(/\.(?!\d)|(?<!\d)\./g,' ').replace(/:(?!\d)|(?<!\d):/g,' ').replace(/\s+/g,' ').trim();
const tok=(x,h)=>{try{return h.textOf(h.tokenize(x))||x;}catch(e){return x;}};
const find=(h,x)=>{x=String(x||'').trim();return x?h.exerciseIn(x)||null:null;};
const squeeze=x=>x.replace(/\s+/g,' ').trim();

/* ---------- Общее ---------- */
function alike(a,b){
 if(a===b)return true;
 if(a.length<3||b.length<3)return false;
 let p=0;while(p<a.length&&p<b.length&&a[p]===b[p])p++;
 return p>=3&&p>=Math.min(a.length,b.length)-1;
}
const titleWords=p=>lower(p.title).split(/[^а-яa-z0-9]+/).filter(x=>x&&!SMALL.has(x));
/* своя программа по словам названия: одна — templateId, несколько — options */
function program(ctx,name){
 const q=name.filter(w=>!SMALL.has(w));
 const hit=q.length?(ctx.programs||[]).filter(p=>{const t=titleWords(p);return q.every(w=>t.some(x=>alike(w,x)));}):[];
 const exact=hit.filter(p=>titleWords(p).length===q.length),one=hit.length===1?hit[0]:exact.length===1?exact[0]:null;
 return {templateId:one?one.id:null,query:name.length?name.join(' '):null,options:one?[]:hit.map(p=>p.id)};
}
function quoted(text){
 text=String(text||'');const m=text.match(/[«"“„]\s*([^»"”“„]+?)\s*[»"”]/);
 return m?{name:m[1],rest:text.slice(0,m.index)+' '+text.slice(m.index+m[0].length)}:null;
}
/* числа плана: «4 по 8 на 80», «4 подхода», «3 по 60 секунд», одно число — подходы */
function vals(t){
 const o={sets:null,reps:null,weight:null,seconds:null};let m;
 t=t.replace(/(^| )по минут[еу](?= |$)/g,'$1по 1 мин').replace(/(^| )по полминуты(?= |$)/g,'$1по 30 сек');   // «планка 2 по минуте»
 if((m=t.match(/(\d+) ?(?:подход\S* |сет\S* )?(?:по|х|x|×) ?(\d+(?:\.\d+)?)(?: ?(сек\S*|мин\S*))?/))){
  o.sets=+m[1];if(m[3])o.seconds=Math.round(m[2]*(/^мин/.test(m[3])?60:1));else o.reps=+m[2];
 }else{
  if((m=t.match(/(\d+) (?:подход\S*|сет\S*)/)))o.sets=+m[1];
  if((m=t.match(/(\d+) (?:раз|повтор\S*)/)))o.reps=+m[1];
  else if((m=t.match(/(?:^| )по (\d+)(?![\d.])(?! ?(?:кг|кило|сек|мин))/)))o.reps=+m[1];
  if(o.reps==null&&(m=t.match(/(\d+(?:\.\d+)?) ?(сек\S*|мин\S*)/)))o.seconds=Math.round(m[1]*(/^мин/.test(m[2])?60:1));
 }
 if((m=t.match(/(\d+(?:\.\d+)?) ?(?:кг|кило\S*)/))||(m=t.match(/(?:^| )(?:на|с весом|вес) (\d+(?:\.\d+)?)(?![\d.])(?! ?(?:раз|повтор|подход|сет|сек|мин))/)))o.weight=+m[1];
 const n=t.match(/\d+(?:\.\d+)?/g)||[];
 if(o.sets==null&&o.reps==null&&o.weight==null&&o.seconds==null&&n.length===1)o.sets=+n[0];
 if(!(Number.isInteger(o.sets)&&o.sets>=1&&o.sets<=50))o.sets=null;
 if(!(o.reps>=1&&o.reps<=1000))o.reps=null;
 if(!(o.weight>0&&o.weight<=999))o.weight=null;
 if(!(o.seconds>0&&o.seconds<=86400))o.seconds=null;
 return o;
}
/* «тяга 4 подхода, подтягивания 3» → упражнения с числами; чего нет в справочнике — в missing */
function items(raw,h){
 const out=[],missing=[];
 for(const part of lower(raw).replace(/(\d),(\d)/g,'$1.$2').split(/[,;\n]|\sпотом\s|\sзатем\s/)){
  const p=squeeze(plain(part).replace(DROP,' '));if(!p)continue;
  const t=tok(p,h);
  let list=t.split(NEXT);if(list.length>1&&!list.every(x=>find(h,x)))list=[t];
  if(list.length===1&&t.includes(' и ')){const two=t.split(' и ');if(two.every(x=>find(h,x)))list=two;}
  for(const x of list){
   const id=find(h,x);
   if(id)out.push({exerciseId:id,...vals(x)});
   else{const name=squeeze(x.replace(/[\d.:]+/g,' ').replace(/(^| )(?:подход\S*|сет\S*|раз|повтор\S*|кг|по|на)(?= |$)/g,' '));if(name)missing.push(name);}
  }
 }
 return {items:out,missing};
}

/* ---------- Заметки ---------- */
function note(text,h){
 const m=String(text||'').trim().match(/^(?:(?:запиши|добавь|оставь|сделай|поставь)\s+)?(?:заметк[ауи]|пометк[ауи])(?![а-яё])\s*([\s\S]*)$/i);
 if(!m)return null;
 let head='',body=m[1];
 const sep=body.match(/^([\s\S]*?)\s*(?::(?!\d)|—|–|\s-\s)\s*([\s\S]*)$/);
 if(sep){head=sep[1];body=sep[2];}
 else{                                                             // без двоеточия (диктовка): «заметка к жиму локти держать уже»
  const w=body.split(/\s+/).filter(Boolean);
  if(/^(?:к|ко|для|по|про|о|об)$/i.test(w[0]||'')){
   let k=0;
   if(/^тренировк/.test(plain(w[1]||'')))k=1;
   else{let id=null;for(let i=1;i<=Math.min(4,w.length-1);i++){const x=find(h,plain(w.slice(1,1+i).join(' ')));if(!x){if(id)break;continue;}if(x===id)break;id=x;k=i;}}
   if(k){head=w.slice(0,k+1).join(' ');body=w.slice(k+1).join(' ');}
  }
 }
 const hp=plain(head),target=/^(?:к|ко|для|по|про|о|об) /.test(hp+' ')?hp.replace(/^\S+ ?/,''):null;
 if(target===null)return {kind:'s3_workoutNote',text:(head?m[1]:body).trim()};
 if(!target||/^(?:этой |текущей |сегодняшней |моей )?тренировк/.test(target))return {kind:'s3_workoutNote',text:body.trim()};
 if(/занят|расписан|тренировк/.test(target))return null;   // заметка к занятию или прошлой тренировке — пачка S4
 return {kind:'s3_exerciseNote',exerciseId:find(h,target),name:target,text:body.trim()};
}

/* ---------- Отмена завершения, «верни удалённое» ---------- */
function unfinish(P){
 if(!/ (отмени\S*|отменить|верни\S*|вернуть|убери|продолж\S*|восстанови\S*) /.test(P))return null;
 return / (завершени\S*|окончани\S*) /.test(P)||/ (не закончил\S*|не завершил\S*|не заканчивал\S*|не завершал\S*|еще тренируюсь|еще занимаюсь) /.test(P)?{kind:'s3_unfinish'}:null;
}
function restore(s,P){
 if(!/ (верни|вернуть|верните|восстанови\S*) /.test(P)||/\d/.test(s))return null;
 const what=/ подход\S* /.test(P)?'set':/ перерыв\S* /.test(P)?'rest':/ упражнени\S* /.test(P)?'exercise':/ заметк\S* /.test(P)?'note'
  :/ (тренировк\S*|запис\S*|черновик\S*) /.test(P)?'workout':/ счетчик\S* /.test(P)?'counter':/ программ\S* /.test(P)?'program':null;
 return what||/ (удален\S*|убран\S*|стерт\S*|удалил\S*|убрал\S*) /.test(P)?{kind:'s3_restore',what}:null;
}

/* ---------- Программы: добавить упражнение, план подходов, создать ---------- */
function programEdit(text,ctx,h){
 const q=quoted(text),low=lower(q?q.rest:text).replace(/(\d),(\d)/g,'$1.$2'),m=low.match(PROG);
 if(!m)return null;
 let name=q?plain(q.name).split(' ').filter(Boolean):[],tail=low.slice(m.index+m[0].length);
 if(!q){                                                           // название без кавычек: самое длинное начало, похожее на свою программу
  const w=plain(tail).split(' ').filter(Boolean);let k=Math.min(4,w.length);
  for(;k>0;k--){const r=program(ctx,w.slice(0,k));if(r.templateId||r.options.length)break;}
  if(!k&&w.length&&!/^\d/.test(w[0])&&!DROP.test(' '+w[0])&&!find(h,w[0]))k=1;
  DROP.lastIndex=0;
  name=w.slice(0,k);
  if(k)tail=tail.replace(new RegExp('^[^а-яa-z0-9]*'+name.join('[^а-яa-z0-9]+')),' ');
 }
 const body=low.slice(0,m.index)+' , '+tail,P=' '+plain(body)+' ',T=' '+tok(plain(body),h)+' ',prog=program(ctx,name);
 const nums=T.match(/\d+(?:\.\d+)?/g)||[],setWord=/ (подход\S*|сет\S*) /.test(P),one=setWord&&nums.length<=1&&!/ по /.test(T);
 const ex=()=>find(h,squeeze(P.replace(DROP,' ').replace(/(^| )(?:убери|убрать|удали|сними|подход\S*|сет\S*|один|одну|последн\S*|\d+)(?= |$)/g,' ')));
 const sets=(op)=>({kind:'s3_planSets',...prog,op,exerciseId:ex(),count:Math.max(1,Math.min(10,Math.round(+nums[0])||1)),sets:null,reps:null,weight:null,seconds:null});
 if(/ (убери|убрать|удали|сними) /.test(P)&&setWord)return sets('removeSet');
 const add=/ (добав\S*|включи\S*|вставь\S*|допиши\S*|закинь) /.test(P);
 if(add&&one)return sets('addSet');
 if(add){const r=items(body,h);return r.items.length||r.missing.length?{kind:'s3_programAdd',...prog,items:r.items,missing:r.missing}:null;}
 if(!nums.length)return null;
 const line=squeeze(P.replace(DROP,' ')),id=find(h,line);
 return id?{kind:'s3_planSets',...prog,op:'set',exerciseId:id,count:null,...vals(tok(line,h))}:null;
}
function createProgram(text,P,h){
 if(!/ (созда\S*|собери|соберем|составь|заведи|сделай|нов\S+) /.test(P)||!/ (программ\S*|шаблон\S*) /.test(P))return null;
 const q=quoted(text),raw=String(q?q.rest:text),i=lower(raw).search(/программ[а-я]*|шаблон[а-я]*/);
 let after=raw.slice(i).replace(/^[^\s:]+\s*/,''),title=q?q.name.trim():'';
 if(!q){
  const c=after.search(/:(?!\d)/);
  if(c>=0){title=after.slice(0,c);after=after.slice(c+1);}
  else{const w=after.split(/\s+/).filter(Boolean);let k=0;while(k<w.length&&k<4&&!find(h,plain(w[k])))k++;title=w.slice(0,k).join(' ');after=w.slice(k).join(' ');}
  title=title.replace(/^\s*(?:под названием|с названием|названием)\s+/i,'').replace(/[\s,;.:]+$/,'').trim();
  if(title)title=title[0].toUpperCase()+title.slice(1);
 }
 const r=items(after.replace(/^[\s:—–-]+/,''),h);
 return {kind:'s3_createProgram',title:title||null,items:r.items,missing:r.missing};
}

/* ---------- Прошедшая тренировка ---------- */
function hoursOf(P,h){
 const x=' '+tok(P.trim().split(' ').map(w=>Object.hasOwn(HOURS,w)?HOURS[w]:w).join(' '),h)+' ';
 const T='(\\d{1,2})(?:[:.]([0-5]\\d))?(?: час\\S*)?(?: (утра|дня|вечера|ночи))?',m=x.match(new RegExp(' с '+T+' (?:до|по) '+T+' '));
 if(!m)return null;
 const pa=m[3]||m[6]||null,pb=m[6]||m[3]||null,fix=(v,p)=>p&&/вечера|дня/.test(p)&&v<12?v+12:p==='ночи'&&v===12?0:v;
 const a=fix(+m[1],pa),b=fix(+m[4],pb);
 if(a>23||b>23)return null;
 return {start:pad(a)+':'+(m[2]||'00'),end:pad(b)+':'+(m[5]||'00'),unsure:!pa&&!pb&&+m[1]>=1&&+m[1]<=12&&+m[4]>=1&&+m[4]<=12};
}
function addPast(text,P,h){
 if(!/ тренировк/.test(P)||/ (подход\S*|сет\S*|повтор\S*|кг|расписани\S*|программ\S*) /.test(P))return null;
 const t=hoursOf(P,h),past=/ (вчера\S*|позавчера\S*|прошедш\S*) /.test(P);
 const write=/ (запиши|запишем|записать|внеси|внести|занеси|занести|добавь|добавить) /.test(P),was=/ (была|был|было) /.test(P);
 if(!((write&&(past||t))||(was&&t)))return null;
 const relative=/ позавчера\S* /.test(P)?'beforeyesterday':/ вчера\S* /.test(P)?'yesterday':/ сегодня\S* /.test(P)?'today':null;
 const weekday=WEEK.findIndex(w=>new RegExp(' '+w+'\\S* ').test(P))+1||null;
 const d=P.match(new RegExp(' (\\d{1,2}) ('+MONTHS.join('|')+')\\S* '));
 const day=d?pad(MONTHS.findIndex(x=>new RegExp('^'+x).test(d[2]))+1)+'-'+pad(d[1]):null;
 const place=/ (зал\S*|качалк\S*) /.test(P)?'gym':/ (мор[еяю]|плавани\S*|бассейн\S*) /.test(P)?'sea':/ турник\S* /.test(P)?'bars':/ (кардио|бег\S*|пробежк\S*) /.test(P)?'cardio':null;
 const n=String(text||'').match(/заметк[аиу]\s*[:—–-]?\s*(.+)$/i);
 return {kind:'s3_addPast',relative,weekday,day,start:t?t.start:null,end:t?t.end:null,unsure:!!(t&&t.unsure),place,note:n?n[1].trim():null};
}

/* ---------- Старт: расписание, вид спорта, повтор ---------- */
function startScheduled(P){
 // «начни то, что сегодня по плану» — без слова «тренировка» (22.12.2026)
 if(/^ (?:(?:привет|ну|так|давай|я|в|зале) )*(?:начни|начинай|начинаем|начнем|запусти|запускай|стартуй|давай|открой)(?: (?:то|что|все|сегодня|мне|у|меня|там|стоит))* по (?:расписани\S*|плану|календар\S*)(?: (?:на )?сегодня)? $/.test(P))return {kind:'s3_startScheduled',relative:'today'};
 if(!/ (начни|начать|начнем|начинай|запусти|запускай|запустить|стартуй|давай|открой|поехали) /.test(P)||!/ (тренировк\S*|заняти\S*) /.test(P)
  ||!/ по (расписани\S*|плану|календар\S*) | из (расписани\S*|календар\S*) /.test(P))return null;
 return {kind:'s3_startScheduled',relative:/ завтра\S* /.test(P)?'tomorrow':'today'};
}
function startSport(s,P){
 const m=P.match(/ (?:начни|начать|начнем|начинай|запусти|запускай|запустить|стартуй|давай|открой) (?:[а-я]+ ){0,2}?(?:тренировк\S*|заняти\S*) по (.+) $/);
 if(!m||/\d/.test(s)||/(^| )(расписани|плану|календар|программ)/.test(m[1]))return null;
 return {kind:'s3_startSport',query:m[1].trim()};
}
function repeat(s,P){
 if(/\d/.test(s)||!/ (повтори\S*|повторим|повторить) /.test(P)||!/ тренировк/.test(P))return null;
 const when=/ позавчера\S* /.test(P)?'beforeyesterday':/ вчера\S* /.test(P)?'yesterday':/ сегодня\S* /.test(P)?'today':'last';
 const q=s.split(' ').filter(w=>!SMALL.has(w)&&!/^(?:повтор\S*|тренировк\S*|вчера\S*|позавчера\S*|сегодня\S*|прошл\S*|последн\S*|предыдущ\S*|крайн\S*|мою|мне|еще|раз|давай|пожалуйста|ту|же|как|такую)$/.test(w));
 return {kind:'s3_repeat',when,query:q.length?q.join(' '):null};
}

/* ---------- Упражнения в тренировке: хват, порядок, техника ---------- */
function variant(s,P,h){
 if(!/ хват\S* /.test(P)||/\d/.test(s))return null;
 const mode=/ (смени|сменить|поменяй|поменять|измени|переключи\S*) /.test(P)?'switch':/ (добав\S*|поставь|включи|давай|выбери|возьми) /.test(P)?'add':null;
 if(!mode)return null;
 const v=VARIANTS.find(x=>x[1].test(P));
 const base=find(h,s.split(' ').filter(w=>!SMALL.has(w)&&!/^(?:хват\S*|смени|сменить|поменяй|поменять|измени|переключи\S*|добав\S*|поставь|включи|давай|выбери|возьми|упражнени\S*|еще)$/.test(w)&&!VARIANTS.some(x=>x[1].test(' '+w+' '))).join(' '));
 const full=find(h,s);
 if(mode==='add'&&!base&&!full)return null;
 return {kind:'s3_variant',mode,exerciseId:base||full,variant:v?v[0]:null,fullId:full&&full!==base?full:null};
}
const POS=/(^| )(?:поставь|переставь|перенеси|передвинь|перемести|подними|опусти|сдвинь|поменяй|сделай|в|на|самое|самый|начало|конец|верх|низ|наверх|вниз|вверх|выше|ниже|повыше|пониже|перв\S*|последн\S*|местами|место|упражнени\S*|списк\S*|(?:втор|трет|четверт|пят|шест)(?:ым|ьим|ыми|ьими|ой|ьей|ое|ье))(?= |$)/g;
function reorder(s,P,h){
 if(/\d/.test(s)||!/ (поставь|переставь|перенеси|передвинь|перемести|подними|опусти|сдвинь|поменяй|сделай) /.test(P)
  ||/ (подход\S*|сет\S*|таймер\S*|паузу|перерыв\S*|хват\S*|тренировк\S*|программ\S*) /.test(P))return null;
 const ex=x=>find(h,squeeze(x.replace(POS,' ')));
 const act=(to,a,b,index)=>({kind:'s3_reorder',exerciseId:a,to,refId:b||null,index:index||null});
 let m;
 if(/ местами /.test(P)){const two=s.split(' и '),a=two.length===2&&ex(two[0]),b=a&&ex(two[1]);return a&&b&&a!==b?act('swap',a,b):null;}
 if((m=s.match(/^(.+) (после|перед|за|выше|ниже|над|под) (.+)$/))){const a=ex(m[1]),b=ex(m[3]);if(a&&b&&a!==b)return act(/после|за|ниже|под/.test(m[2])?'after':'before',a,b);}
 const id=ex(s);if(!id)return null;
 if((m=P.match(/ (втор|трет|четверт|пят|шест)(?:ым|ьим|ыми|ьими|ой|ьей|ое|ье) /)))return act('index',id,null,ORD[m[1]]);
 if(/ (перв\S*|в начало|в самое начало|наверх|в самый верх) /.test(P))return act('first',id);
 if(/ (последн\S*|в конец|в самый конец|в самый низ) /.test(P))return act('last',id);
 if(/ (выше|вверх|повыше|подними) /.test(P))return act('up',id);
 if(/ (ниже|вниз|пониже|опусти) /.test(P))return act('down',id);
 return null;
}
function instructions(s,P,ctx,h){
 if(/\d/.test(s)||!/ (техник\S*|инструкци\S*) | как (правильно )?(делать|выполнять|делается|выполняется|делают) /.test(P))return null;
 const list=(ctx.active&&ctx.active.exercises)||[],cur=list[ctx.lastExerciseIndex]||list[list.length-1];
 const id=find(h,squeeze(s.replace(/(^| )(?:покажи|показать|открой|открыть|дай|напомни|расскажи|посмотреть|техник\S*|инструкци\S*|как|правильно|делать|выполнять|делается|выполняется|делают|упражнени\S*|выполнени\S*)(?= |$)/g,' ')));
 return {kind:'s3_instructions',exerciseId:id||(cur&&cur.id)||null};
}

/* ---------- Счётчики ---------- */
const CHINT=/ (стакан\S*|чашк\S*|кружк\S*|порци\S*|вод[ыаеу]|счетчик\S*|нажати\S*) /;
const UNIT=/^(?:кг|кило\S*|раз|раза|повтор\S*|подход\S*|сет\S*|блин\S*|процент\S*|минут\S*|секунд\S*|мин|сек)$/;
const NUMW=/^(?:ноль|один|одна|одну|одно|два|две|три|четыре|пять|шесть|семь|восемь|девять|десять|двадцать|полтора|пол|половин\S*)$/;
const CSTOP=/^(?:плюс\S*|минус|убери|сними|удали|отмени|добавь|запиши|отметь|прибавь|нажми|я|мне|сегодня|еще|последн\S*|счетчик\S*|нажати\S*|сколько|покажи|открой|за|день|уже|всего|выпил\S*|выпито|съел\S*|съедено|в|на|по|из|с|у|к|раз|раза|пожалуйста)$/;
function counter(s,P,h){
 let op=null;
 if(/^(?:сколько|покажи|открой) /.test(s)&&(CHINT.test(P)||/ (выпил\S*|выпито|съел\S*|съедено) /.test(P)))op='show';
 else if(/^минус /.test(s)||(/ (убери|сними|удали|отмени|минус) /.test(P)&&CHINT.test(P)))op='minus';
 else if(/^(?:плюс|плюсани|плюсуй) /.test(s)||/^(?:я )?(?:выпил\S*|выпито|съел\S*|съедено) /.test(s)||(/ (добавь|запиши|отметь|прибавь|нажми|плюс) /.test(P)&&CHINT.test(P)))op='plus';
 if(!op)return null;
 let count=1;const q=[];
 for(const x of tok(s,h).split(' ')){
  if(/^\d+$/.test(x)){count=+x;continue;}
  if(/^\d/.test(x)||(op!=='show'&&UNIT.test(x)))return null;
  if(CSTOP.test(x)||NUMW.test(x))continue;
  q.push(x);
 }
 if(!q.length&&!/ (счетчик\S*|нажати\S*) /.test(P))return null;
 if(q.length&&find(h,q.join(' ')))return null;
 return {kind:'s3_counter',op,query:q.length?q.join(' '):null,count:op==='show'?null:Math.max(1,Math.min(20,count))};
}

(root.HappySportBotCommandsMore=root.HappySportBotCommandsMore||[]).push(function(text,ctx,h){
 ctx=ctx||{};
 const s=plain(text);if(!s)return null;
 const P=' '+s+' ';
 return note(text,h)||unfinish(P)||restore(s,P)||programEdit(text,ctx,h)||createProgram(text,P,h)||addPast(text,P,h)
  ||startScheduled(P)||startSport(s,P)||repeat(s,P)||variant(s,P,h)||reorder(s,P,h)||instructions(s,P,ctx,h)||counter(s,P,h)||null;
});
})(typeof window!=='undefined'?window:globalThis);
