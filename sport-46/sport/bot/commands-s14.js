/* Amurio Sport · бот, пачка S14: ошибки записи из перепроверки 22.12.2026 (Астамур, «Оба да»). Обёртка над HappySportBot.parse:
   1. «дорожка 20 минут, скорость 6, наклон 5» — показания тренажёра (скорость, наклон, сопротивление, уровень, пульс, обороты, ватты,
      калории) не подход и не минуты: слова убираются из фразы и идут в заметку тренировки, как запас и RPE (action.settings);
   2. «500 метров кролем, 200 брассом» — стиль плавания туда же; сами метры разбирает parse.js;
   3. «жим лёжа 24 на 10», потом «с гантелями» — то же движение с другим снарядом: подход переезжает (words-ru.js, variants);
   4. «погоди, не 80, а 85», «стой, 6 раз» — поправка прошлого подхода, а не пауза и не разговор о погоде.
   Длинная диктовка («жим…, потом присед…, планка минута») режется на упражнения в parse.js (pieces, several).
   Заметку пишет src/bot-extra-s12.js (settingsNote). Claude · 22.12.2026 */
(function(root){
'use strict';
const bot=root.HappySportBot,inner=bot.parse,W=()=>root.HappySportSpeechData;
const low=t=>String(t||'').toLowerCase().replaceAll('ё','е').replace(/\s+/g,' ').trim();
const B='(?<![а-яa-z0-9])',E='(?![а-яa-z0-9])';
const say=(reply,what)=>({kind:'s11_say',reply,what});
const lib=(ctx,id)=>[...(ctx.own||[]),...(ctx.library||[])].find(e=>e.id===id)||null;
const nameOf=(ctx,id)=>lib(ctx,id)?.name||id;
const current=ctx=>ctx.active?.exercises?.[ctx.lastExerciseIndex]||ctx.active?.exercises?.at(-1)||null;
const cardio=(ctx,id)=>/^(?:distance_time|duration)$/.test(lib(ctx,id)?.profile||'')&&id!=='rest';
const swim=id=>/^swimming/.test(id||'');
const TIDY=t=>t.replace(/\s+/g,' ').replace(/(?:\s*[,;]\s*)+(?=[,;.]|$)/g,'').replace(/^[\s,;.]+|[\s,;]+$/g,'').trim();
const ASKS=/\?|^\s*(?:а\s+)?(?:что|как|какой|какая|какое|какую|сколько|зачем|почему|можно|нужно|стоит|надо ли)(?![а-я])/;

/* ---------- числа словами: «скорость шесть с половиной» ---------- */
let numberWords=null;
function N(){
 if(!numberWords){const w=Object.values(W().numbers).flat().sort((a,b)=>b.length-a.length).join('|')+'|ноль';
  const nth='(?:перв|втор|трет|четверт|пят|шест|седьм|восьм|девят|десят)(?:ой|ом|ий|ьем|ью|ьей)';
  numberWords={n:'(?:\\d+(?:[.,]\\d+)?|(?:'+w+')(?:\\s+(?:'+w+')){0,2})(?:\\s+с половиной)?',nth};}
 return numberWords;
}
const ORDER=['перв','втор','трет','четверт','пят','шест','седьм','восьм','девят','десят'];
function digits(x){
 const i=ORDER.findIndex(o=>x.startsWith(o)&&!/^(?:шесть|пять|пяти|шести|девять|десять|девяти|десяти)/.test(x));if(i>=0)return String(i+1);
 if(x==='ноль')return '0';const t=bot.tokenize(bot.clean(x));return t.length&&t.every(y=>y.n!=null)?t.map(y=>String(y.n).replace('.',',')).join(' '):x;
}

/* ---------- 1. показания тренажёра ----------
   Слово и число («наклон 5», «на скорости восемь», «6 скорость») или число со своей единицей («6 км/ч», «120 ватт»). */
const WORDS=[
 ['скорость','(?:на |со |с |при )?(?:средн[а-я]+ |максимальн[а-я]+ )?скорост[а-я]+','(?:км\\s*\\/\\s*ч(?:ас)?|км\\s*в\\s*час|кмч|километр[а-я]*\\s*в\\s*час)'],
 ['наклон','(?:на |с |под |в )?(?:наклон[а-я]*|уклон[а-я]*|угл[а-я]+|угол)(?: дорожки| полотна)?','(?:%|процент[а-я]*|градус[а-я]*)'],
 ['сопротивление','(?:на |с |со |при )?сопротивлени[а-я]+',null],
 ['уровень','(?:на |с )?уров(?:ень|не|ня|нем)(?: сложности| нагрузки| сопротивления)?',null],
 ['нагрузка','(?:на |с |при )?нагрузк[а-я]+',null],
 ['передача','(?:на )?передач[а-я]+',null],
 ['пульс','(?:на |с |при )?(?:средн[а-я]+ |максимальн[а-я]+ )?пульс[а-я]*','(?:уд[а-я]*(?:\\s*(?:\\/|в)\\s*мин[а-я]*)?)'],
 ['обороты','(?:на |с )?(?:каденс[а-я]*|оборот[а-я]*)','(?:(?:об|оборот[а-я]*)(?:\\s*(?:\\/|в)\\s*мин[а-я]*)?)'],
 ['мощность','(?:на |с )?мощност[а-я]+','(?:вт|ватт[а-я]*)'],
 ['калории','(?:сж[её]г(?:ла)? |потратил[аи]? |ушло |минус )?(?:калори[а-я]+)','(?:ккал|калори[а-я]*|килокалори[а-я]*)'],
 ['набор высоты','(?:набор(?:ом)?|подъ[её]м)(?: высоты)?','(?:м|метр[а-я]*)'],
];
const ALONE=[   // число с единицей, которая бывает только у показаний
 ['скорость','(?:км\\s*\\/\\s*ч(?:ас)?|кмч|(?:км|километр[а-я]*)\\s*в\\s*час(?!\\s*(?:дня|ночи)))','км/ч'],['наклон','(?:%|процент[а-я]*)','%'],['','(?:вт|ватт[а-я]*)','Вт'],
 ['','(?:об|оборот[а-я]*)(?:\\s*(?:\\/|в)\\s*мин[а-я]*)?','об/мин'],['пульс','(?:уд|удар[а-я]*)\\s*(?:\\/|в)\\s*мин[а-я]*',''],['','(?:ккал|калори[а-я]+|килокалори[а-я]+)','ккал'],
];
const FILL='(?:\\s*[:=—–-]\\s*|\\s+)(?:(?:был[аио]?|стоял[аои]?|поставил[аи]?|сначала|примерно|около|где-то|в среднем|средн[а-я]+|макс[а-я]*|на|с|от|по|до|равен|равна)\\s+)*';
const STOP='(?!\\d|[:.,]\\d|\\s*(?:мин|сек|час|раз|повтор|подход|кг|кил|км(?!\\s*(?:\\/|в\\s*час)|ч)|м(?![а-я])|метр|на\\s+\\d|по\\s+\\d|[xх×]\\s*\\d))';
let RULES=null;
function rules(){
 if(RULES)return RULES;const {n,nth}=N();
 const more=u=>'(?:\\s*(?:[-–—]|,?\\s*(?:потом|затем|а потом|и|или|до|макс[а-я]*|максимальн[а-я]+))\\s*(?:на\\s+)?'+n+(u?'(?:\\s*'+u+')?':'')+STOP+')*';
 RULES={
  after:WORDS.map(([label,w,u])=>[label,new RegExp(B+w+FILL+'('+n+(u?'(?:\\s*'+u+')?':'')+(label==='набор высоты'?'':STOP)+more(u)+')'+(u&&label==='наклон'?'(?![а-я0-9])':E),'g')]),
  before:WORDS.filter(x=>!['калории','набор высоты','обороты'].includes(x[0])).map(([label,w])=>[label,new RegExp(B+'(?:(?:на|с|при|под)\\s+)?('+n+'|'+nth+')(?:-?(?:й|м|ой|ом))?\\s+'+w.replace(/^\(\?:[^)]*\)\?/,'')+E,'g')]),
  alone:ALONE.map(([label,u,out])=>[label,new RegExp(B+'(?:(?:на|с|со|при|под|в горку)\\s+)?('+n+'(?:\\s*[-–—]\\s*'+n+')?)\\s*'+u+(u.includes('%')?'(?![а-я0-9])':E),'g'),out]),
 };
 return RULES;
}
const words=x=>x.replace(new RegExp(N().n,'g'),m=>digits(m)).replace(/\s*(?:км\s*\/\s*ч(?:ас)?|кмч|(?:км|километр[а-я]*)\s*в\s*час)/g,' км/ч').replace(/\s*процент[а-я]*/g,'%').replace(/\s*градус[а-я]*/g,'°').replace(/\s+/g,' ').trim();
/* что из фразы — показания: [{i, text}], и фраза без них */
function settingsOf(t){
 const R=rules(),got=[],free=(a,b)=>!got.some(g=>a<g.end&&b>g.i);let work=t;
 const take=(i,len,text)=>{got.push({i,end:i+len,text});work=work.slice(0,i)+' '.repeat(len)+work.slice(i+len);};
 // «6 скорость, 5 наклон»: число стоит перед словом — если после последнего слова числа нет
 const heads=[...t.matchAll(new RegExp(B+'(?:'+WORDS.slice(0,7).map(x=>x[1].replace(/^\(\?:[^)]*\)\?/,'')).join('|')+')'+E,'g'))],last=heads.at(-1);
 const flip=last&&!new RegExp('^'+FILL+N().n+'(?![а-я0-9])').test(t.slice(last.index+last[0].length));
 for(const [label,re] of flip?[...R.before,...R.after]:R.after){re.lastIndex=0;
  for(const m of work.matchAll(re))if(free(m.index,m.index+m[0].length))take(m.index,m[0].length,label+' '+words(digits(m[1])));}
 for(const [label,re,unit] of R.alone){re.lastIndex=0;
  for(const m of work.matchAll(re))if(free(m.index,m.index+m[0].length))take(m.index,m[0].length,(label?label+' ':'')+words(m[1])+(unit?(unit==='%'?'':' ')+unit:''));}
 got.sort((a,b)=>a.i-b.i);
 return got.length?{got,rest:TIDY(work)}:null;
}
const chain=r=>{const l=[];for(let x=r?.kind==='s12_past'?r.record:r;x;x=x.next)if(x.kind==='record'&&x.exerciseId)l.push(x);return l;};
const add=(x,text)=>{x.settings=x.settings?x.settings+', '+text:text;};
function machine(t,ctx){
 if(ASKS.test(t)||!/\d|[а-я]{3}/.test(t))return null;
 const s=settingsOf(t);if(!s)return null;
 const text=s.got.map(g=>g.text).join(', '),cur=current(ctx);
 const bare=!s.rest||bot.tokenize(bot.clean(s.rest)).every(x=>x.n==null&&(W().fillers.includes(x.t)||W().then.includes(x.t)||/^(?:был[аои]?|стоял[аои]?|поставил[аи]?)$/.test(x.t)));
 if(bare){   // «скорость 7» следующей фразой — к упражнению, которое делают сейчас
  if(!cur||!cardio(ctx,cur.id)||!cur.sets.some(x=>x.done)||/^s8_|measure/.test(inner(t,ctx).kind))return null;
  return {kind:'s12_effort',text,settings:true};
 }
 const r=inner(s.rest,ctx),list=chain(r);
 if(list.some(x=>cardio(ctx,x.exerciseId))){
  for(const g of s.got){   // «дорожка 20 минут, наклон 5, потом жим 80 на 8» — наклон у дорожки
   const n=chain(inner(TIDY(blank(t,s.got).slice(0,g.end)),{...ctx,pending:null})).length,near=list.slice(0,Math.max(1,n));
   add(near.findLast(x=>cardio(ctx,x.exerciseId))||list.find(x=>cardio(ctx,x.exerciseId)),g.text);
  }
  return r;
 }
 if(cur&&cardio(ctx,cur.id)&&['edit','copy'].includes(r.kind)){r.settings=text;return r;}
 // «жим гантелей под наклоном 30 градусов 24 на 10»: у силовых — только с единицей, «в наклоне 50 на 10» — название
 const own=s.got.filter(g=>/°|%|уд|ккал|пульс/.test(g.text));
 if(own.length&&list.length&&own.length===s.got.length){
  const keep=own.some(g=>/°|%/.test(g.text))&&/наклон/.test(t)?s.rest+' наклон':s.rest,q=keep===s.rest?r:inner(keep,ctx),l=chain(q);if(l.length){add(l.at(-1),text);return q;}
 }
 return null;
}
const blank=(t,got)=>{let x=t;for(const g of got)x=x.slice(0,g.i)+' '.repeat(g.end-g.i)+x.slice(g.end);return x;};

/* ---------- 2. стиль плавания ---------- */
const STYLES=[['кроль','крол[ьея][а-я]*'],['брасс','брасс?(?:ом|а|е)?'],['баттерфляй','баттерфля[а-я]*|дельфин[а-я]*'],['на спине','на спине'],['вольный стиль','вольн[а-я]+(?: стил[а-я]+)?'],['комплекс','комплексн[а-я]+(?: плавани[а-я]+)?']];
const show=s=>s.distance>0?(s.distance>=1000?String(s.distance/1000).replace('.',',')+' км':s.distance+' м'):s.seconds>0?(s.seconds%60?Math.floor(s.seconds/60)+':'+String(s.seconds%60).padStart(2,'0'):s.seconds/60+' мин'):'';
function styles(t){
 const out=[];for(const [label,w] of STYLES)for(const m of t.matchAll(new RegExp(B+'(?:'+w+')'+E,'g')))out.push([m.index,label]);
 return out.sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
}
function water(r,t){
 const x=chain(r).find(y=>swim(y.exerciseId)),list=x?styles(t):[];if(!list.length)return r;
 const by=[...t.matchAll(/(\d+)\s*(?:раза?\s+)?(?:[xх×]|по)\s*(\d{2,4})(?!\d)/g)];
 if(by.length>1&&by.length===list.length){add(x,by.map((m,i)=>m[1]+' × '+m[2]+' м '+list[i]).join(', '));return r;}
 const runs=[];for(const s of x.sets){const w=show(s),p=runs.at(-1);if(p&&p.w===w)p.n++;else runs.push({w,n:1});}   // «кроль 10 по 50» — 10 × 50 м
 add(x,list.length===runs.length&&runs.length>1||runs.length===1&&runs[0].n>1&&list.length===1?runs.map((q,i)=>((q.n>1?q.n+' × ':'')+q.w+' '+list[i]).trim()).join(', ')
  :list.length===x.sets.length&&list.length>1?x.sets.map((s,i)=>(show(s)+' '+list[i]).trim()).join(', '):[...new Set(list)].join(', '));
 return r;
}
/* «ещё 200 на спине» после плавания — тоже плавание; «1 км, из них 300 брассом» — часть километра, а не ещё один заплыв */
function swimming(t,ctx){
 if(ASKS.test(t))return null;
 const bare=t.replace(new RegExp(B+'на спине'+E,'g'),' '),named=bot.exerciseOf(bare,{...ctx,active:null}),cur=current(ctx),by=/плав|плыл|бассейн/.test(t);
 if(!swim(named)&&!(cur&&swim(cur.id)&&!named&&styles(t).length))return null;
 const of=/[\s,(]*(?:из них|из которых|в том числе|включая)\s+(.+?)\)?$/.exec(bare),main=of?bare.slice(0,of.index):bare;
 if((!named||swim(named)&&!by)&&!/\d/.test(t)&&last(cur)&&bot.tokenize(bot.clean(main)).every(x=>x.n==null&&(W().fillers.includes(x.t)||styles(x.t).length||/^(?:стил|был)/.test(x.t))))return {kind:'s12_effort',text:[...new Set(styles(t))].join(', '),settings:true};   // «брассом» следующей фразой
 if(!of&&main===t&&by)return null;
 const r=inner(TIDY(main),!by&&cur&&swim(cur.id)&&(!named||swim(named))&&bot.metricsOf(lib(ctx,cur.id)?.profile).includes('distance')?{...ctx,chosenId:cur.id}:ctx),x=chain(r).find(y=>swim(y.exerciseId));
 if(!x)return null;
 water(r,of?t.slice(0,t.search(/из них|из которых|в том числе|включая/)):t);
 if(of)add(x,t.slice(t.search(/из них|из которых|в том числе|включая/)).replace(/(\d)(?=\s+(?:крол|брас|батт|на сп|вольн|дельф))/g,'$1 м'));
 return r;
}

/* ---------- 3. снаряд следующей фразой ---------- */
const EQUIP_NAME={dumbbell:'с гантелями',barbell:'со штангой',smith:'в машине Смита',kettlebell:'с гирей',cable:'на блоке',machine:'в тренажёре',band:'с резинкой'};
const EXTRA=/^(?:это|был|была|было|были|делал|делала|жал|жала|тянул|тянула|приседал|приседала|забыл|забыла|сказать|уточню|уточнение|кстати|причем|просто|точнее|вернее|есть|всмысле|смысле|именно|их|все|оба|обе|они|машине|машина|лежа|стоя|сидя|двумя|двух|одной|две|одну|кажд[а-я]+|да|нет|не|ой|верхнем|нижнем)$/;
const kindsOf=tk=>Object.entries(W().equipment||{}).filter(([,l])=>tk.some(t=>t.n==null&&l.some(s=>s[0]==='='?t.t===s.slice(1):t.t.startsWith(s)))).map(([k])=>k);
function variant(id,kind){for(const v of W().variants||[])if(Object.values(v).includes(id)&&v[kind])return v[kind];return null;}
const kindOf=id=>{for(const v of W().variants||[])for(const [k,x] of Object.entries(v))if(x===id)return k;return /^(dumbbell|barbell|smith|kettlebell|cable|machine|band)-/.exec(id||'')?.[1]||'';};
const last=e=>[...(e?.sets||[])].reverse().find(s=>s.done)||null;
function equipment(t,ctx){
 if(ASKS.test(t)||/(?:^| )не (?:с |со |на |в )?(?:гантел|штанг|гир|смит|блок|тренажер)/.test(t))return null;            // «не штанга, гантели» разбирает parse.js
 const tk=bot.tokenize(bot.clean(t)),kinds=kindsOf(tk);if(kinds.length!==1&&!(kinds.length===2&&kinds.includes('smith')))return null;
 const kind=kinds.includes('smith')?'smith':kinds[0],stems=(W().equipment[kind]||[]).map(s=>s.replace('=','')),fill=new Set(W().fillers);
 const nums=tk.filter(x=>x.n!=null),plain=tk.every(x=>x.n!=null||fill.has(x.t)||EXTRA.test(x.t)||kindsOf([x]).length||stems.some(s=>x.t.startsWith(s)));
 if(!plain||/(?:^| )(?:убери|удали|замени|поменяй|добавь)/.test(t))return null;
 // «Какое упражнение?» → «гантели»
 const p=ctx.pending;
 if(p?.field==='exercise'&&!nums.length){
  const hit=(p.options||[]).filter(id=>kindOf(id)===kind);
  if(hit.length===1){const v=p.values||{},r=inner(p.said||'',{...ctx,pending:null,chosenId:hit[0]});return r.kind==='record'&&p.said?r:{kind:'record',exerciseId:hit[0],sets:Array.from({length:v.sets||1},()=>({weight:v.weight??null,reps:v.reps??null,seconds:v.seconds??null,distance:v.distance??null,type:'main'}))};}
  return hit.length?{kind:'ask',question:W().replies.askExercise,buttons:hit,said:p.said,pending:{...p,options:hit}}:null;   // «на блоке» — верхний или нижний
 }
 const cur=current(ctx);if(!cur||p?.record)return null;
 const here=kindOf(cur.id),to=here===kind?cur.id:variant(cur.id,kind),s=last(cur);
 if(!here&&!to)return null;
 const same=nums.every(x=>s&&['weight','reps','seconds','distance'].some(k=>s[k]===x.n));
 if(!nums.length&&/(?:^| )(?:еще|потом|затем|теперь|следующ[а-я]+)(?= |$)/.test(t))return to&&to!==cur.id?inner(t,{...ctx,chosenId:to}):null;      // «ещё подход с гантелями»
 if(nums.length&&(!same||/(?:^| )(?:еще|потом|затем|теперь|следующ[а-я]+)(?= |$)/.test(t))){   // «гантелями 26 на 8» — новый подход этим снарядом
  if(!to||to===cur.id)return null;
  const alone=nums.length===1&&s&&!(s.weight>0)&&/(?:^| )\d+(?:[.,]\d+)? ?(?:кг|кило)/.test(t);        // «выпады 12», «с гантелями 10 кг» — вес того же подхода
  if(alone)return {kind:'edit',target:'last',changes:{weight:nums[0].n},exerciseId:to};
  return inner(t,{...ctx,pending:null,chosenId:to});
 }
 if(to===cur.id)return {kind:'s10_status',what:'done',exerciseId:null,meta:true};
 if(!to)return say('«'+nameOf(ctx,cur.id)+'» '+EQUIP_NAME[kind]+' в справочнике нет, подход остался как был.','equipment');
 const done=cur.sets.filter(x=>x.done).length,all=/(?:^| )(?:все|оба|обе|везде)(?= |$)/.test(t)||!done||ctx.lastRecord?.exerciseId===cur.id&&ctx.lastRecord.count>=done&&done>1;
 return all?{kind:'replaceExercise',fromId:cur.id,toId:to}:{kind:'edit',target:'last',changes:{},exerciseId:to};
}

/* ---------- 4. «погоди», «подожди», «стой» ---------- */
const WAIT=/^(?:(?:ой|а|ну|так|блин|э+|не|нет|стоп)[\s,.!—–-]+)*(?:погоди(?:те)?|подожди(?:те)?|постой(?:те)?|стой(?:те)?|секунд(?:очк)?у|минут(?:очк)?у|момент)(?:-ка)?(?=[\s,.!—–-]|$)[\s,.!—–-]*/;
const ONWARD=/^(?:и |а )?(?:еще|потом|затем|теперь|дальше|следующ[а-я]+|забыл[а]?|также)(?![а-я])/;
function wait(t,ctx){
 const m=WAIT.exec(t);if(!m||/\?/.test(t))return null;
 const rest=t.slice(m[0].length).trim(),word=/погоди|подожди|постой|стой/.test(m[0]);
 if(!word&&!/\d/.test(rest))return null;
 const tk=bot.tokenize(bot.clean(rest)),pause=()=>word&&ctx.active&&!/стой/.test(m[0])?{kind:'pause'}:null;
 if(!rest||tk.every(x=>x.n==null&&W().fillers.includes(x.t)))return pause();
 const time=tk.every(x=>x.n!=null||/^(?:мин|сек|пару|пол)/.test(x.t))&&tk.some(x=>x.n==null)&&/^(?:пол|пару |\d+ )?\S* ?(?:мин|сек|полминут)/.test(rest);
 const cur=current(ctx),timed=cur&&!bot.metricsOf(lib(ctx,cur.id)?.profile).includes('reps');
 if(time&&!(timed&&/[,.—–-]\s*$/.test(m[0])))return pause();                                        // «погоди минуту», «подожди 5 минут»
 if(ONWARD.test(rest)||!last(cur))return bot.parse(rest,ctx);
 const as=bot.parse(rest,ctx),named=bot.exerciseOf(rest,{...ctx,active:null});
 if(!/^(?:record|refuse|offer|notFound|ask|s10_status|edit)$/.test(as.kind))return as;                // «погоди, убери»
 if(as.kind==='edit')return as;
 if(named&&as.kind==='record'&&as.exerciseId!==cur.id&&!/(?:^| )(?:это )?был[аои]?(?= |$)/.test(rest))return as;   // «погоди, присед 100 на 5» — следующее упражнение
 const fix=bot.parse('нет, '+rest,ctx);
 return ['edit','record','replaceExercise'].includes(fix.kind)?fix:as;
}

/* «жим 80 на 8, подожди 5 минут» — подход записывается, просьба подождать его не съедает */
const TAIL=/[\s,.;]+(?:погоди|подожди|постой)(?:те)?(?:[\s,]+(?:\d+|пару|одну)?\s*(?:мин[а-я]*|сек[а-я]*))?[\s.!]*$/;
bot.parse=function(text,ctx={}){
 if(ctx.noCommands||ctx.spoken)return inner(text,ctx);
 let t=low(text);if(/\d/.test(t.replace(TAIL,''))&&TAIL.test(t))text=t=t.replace(TAIL,'');
 const w=wait(t,ctx);if(w)return w;
 const s=equipment(t,ctx)||swimming(t,ctx);if(s)return s;
 const r=machine(t,ctx)||inner(text,ctx);
 if(r.kind==='ask'&&r.pending?.field==='exercise'&&r.buttons)r.pending={...r.pending,options:r.buttons,said:r.said||text};
 for(const q of r.later||[])if(q.kind==='ask')q.pending={...q.pending,options:q.buttons,said:q.said};
 return ['record','s12_past'].includes(r.kind)&&!ctx.pending?.pastId?water(r,t):r;
};
})(typeof window!=='undefined'?window:globalThis);
