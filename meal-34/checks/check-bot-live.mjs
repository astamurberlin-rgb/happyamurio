// Бот Meal, живая речь (bot-live.js, слова в bot/household-ru.js → live_speech): оговорки, рассказ за день, вес позже,
// поправка рядом с новой едой, вопросы и просьбы, которые не еда. Без браузера: что из этого запишется, проверяется в приложении.
// Запуск: node meal-34/checks/check-bot-live.mjs. Фразы придуманы для проверки. Claude · 23.12.2026
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import {fileURLToPath} from 'node:url';
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'), c={console,module:{exports:{}}}; c.window=c; c.globalThis=c; vm.createContext(c);
for(const f of ['bot/household-ru.js','bot-speech.js','bot-live.js']) vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),c);
const L=vm.runInContext('MealBotLive',c), numbers=vm.runInContext('MealSpeech.numbers',c), D=JSON.parse(fs.readFileSync(path.join(root,'bot','phrases-live.json'),'utf8'));
const foods=new RegExp('(?:^|[\\s,])(?:'+D.foods.join('|')+')');
let bad=0,all=0;
function check(group,said,got,want){ all++; got=got==null?null:got; if(JSON.stringify(got)!==JSON.stringify(want)){ bad++; console.log('✗',group,'«'+said+'»\n   вышло',JSON.stringify(got),'\n   ждали',JSON.stringify(want)) } }
const plain=t=>numbers(L.clean(t,numbers,19)).replace(/\s+/g,' ').trim();
/* день для проверки: 19:30, завтрак был в 08:20, обед в 13:30; о тренировке известно, только если она названа в примере */
const world=x=>({now:1170,last:x.last??null,meal:k=>({am:500,pm:810})[k]??null,date:w=>/позавчера/.test(w)?-2:/вчера/.test(w)?-1:0,train:x.train?{a:x.train[0],b:x.train[1]}:null});
for(const x of D.clean) check('оговорки',x.said,plain(x.said),x.expect);
/* «съел банан после того как проснулся в 10» — слова о сне и дороге уходят, их час остаётся у еды */
for(const x of D.moment) check('когда ел',x.said,L.moment(x.said,numbers,t=>foods.test(t)),x.expect);
/* «в двадцать один десять кофе», «без двадцати восемь», «около девяти» — время, а не количество (24.12.2026); ʰ — ближайший прошедший час */
const prepare=vm.runInContext('MealSpeech.prepare',c);
for(const x of D.clock) check('время словами',x.said,prepare(L.clean(L.moment(x.said,numbers,t=>foods.test(t)),numbers,19)).replace(/\s+/g,' ').trim(),x.expect);
/* прогулка, сон и бег — не еда; их день, час и часть дня остаются у еды, названной следом */
for(const x of D.days){ const r=L.aside(x.said,t=>foods.test(t),numbers); check('день и час',x.said,r&&{day:r.day,text:r.text},x.expect) }
/* сорт: что разбирается вместо сказанного и каких сортов в базе нет */
for(const x of D.sorts){ const r=L.sorts(x.said,()=>''); check('сорта',x.said,r&&{text:r.text,none:r.list.filter(e=>e.none).map(e=>e.name)},x.expect) }
/* «молоко», следом «миндальное 200 мл» — слово о той же записи, если подходит к ней по роду */
for(const x of D.agree) check('вид второй фразой',x.said,L.agree(...x.said.split(' ')),x.expect);
/* описание без продукта: «жареное» — «Что жареное?», а не первый жареный продукт в базе */
for(const x of D.bare) check('без продукта',x.said,L.bare(x.said)&&L.bare(x.said).ask,x.expect);
/* ребёнок до трёх лет: взрослая подборка блюд ему не подходит; «сыну год назад запретили орехи» и «сыну год, что мне поесть» — не о нём.
   rest — что остаётся от вопроса, чем кормить: осталась еда — это ещё и запись */
const kid=vm.runInContext('HappyMealSpeechData.dish_advice.small_child',c);
for(const x of D.small.yes) check('малыш',x,!!L.small(x,kid),true);
for(const x of D.small.no) check('не малыш',x,!!L.small(x,kid),false);
for(const x of D.small.rest) check('чем кормить',x.said,L.small(x.said,kid).rest,x.expect);
for(const x of D.later) check('вес позже',x.said,L.unweighed(L.clean(x.said,numbers,19)),x.expect);
for(const x of D.mix) check('поправка и новое',x.said,L.mix(numbers(x.said)),x.expect);
for(const x of D.story){ const r=L.story(plain(x.said),world(x));
  check('рассказ',x.said,r&&r.map(p=>[p.shift?'день '+p.shift:'',p.t||'',p.meal||'',p.text,p.note||''].filter(Boolean).join(' · ')),x.expect) }
/* тело, а не еда: «сердце колотится» — не субпродукт; что осталось от фразы, разбирается как еда */
for(const x of D.body){ const r=L.aside(x.said,t=>foods.test(t)||/печень|сердце/.test(t),numbers); check('тело',x.said,r&&{day:r.day,text:r.text},x.expect) }
/* вопрос, просьба или реплика: {say} — ответ словами из словаря, {text} — какая фраза разбирается вместо сказанной, {after} — обычный разбор и кнопка под ним, null — обычный разбор */
const say=vm.runInContext('MealBotLive.data().say',c), esc=s=>s;
const stub=x=>({p:s=>s,esc,chips:()=>'',numbers,inbox:false,model:!!x.model,steps:false,pending:false,night:false,medical:'врач',food:t=>foods.test(t),nutrition:()=>null,own:()=>'',weight:()=>'',
  nutrient:w=>/^(?:белк|белок|железа|кальция)/.test(w),knows:()=>false,choice:w=>!x.shown?null:/^перв/.test(w)?{html:'так и записано'}:{text:'нет, '+w},last:()=>null,fresh:()=>false,previous:()=>null,again:()=>'',waiting:()=>'',more:()=>null,press:()=>null,deleted:()=>false,wrote:()=>false,same:()=>false,asks:()=>false,asked:()=>null,inside:()=>false,date:n=>String(n),items:()=>[],meal:k=>k,when:d=>d,
  rows:()=>'',amount:()=>'',noMeal:()=>'',find:()=>null,name:()=>'',kcal:()=>0,per100:()=>null,fmt:String,
  topic:()=>'',sources:()=>'',lastText:()=>'',day:()=>'',total:()=>'',sum:()=>'',eaten:()=>[],drink:()=>false,much:()=>null,shared:()=>'',taken:()=>'',water:()=>'',mealTime:()=>'',nutrients:()=>'',card:t=>' ⟨справка: '+t+'⟩'});
for(const x of D.turn){ const r=L.turn(x.said,stub(x));
  check('не еда',x.said,r==null?null:r.after!=null?{after:true}:r.html==='врач'?{say:'medical'}:r.html!=null?{say:Object.keys(say).filter(k=>r.html.startsWith(say[k])).sort((a,b)=>say[b].length-say[a].length)[0]||r.html}:{text:r.text},x.expect) }
/* вопрос о своих записях и вопрос вдогонку: «ел ли я вчера рыбу», «а мясо?», «сколько это калорий». Дневник придуман: 22.12.2026, вторник, 19:30.
   base — прошлый вопрос, как его понял бот («@» — прошлое сообщение было записью); last — что записано последним; was — прошлый ответ */
const day0='2026-12-22', iso=n=>new Date(Date.parse(day0+'T12:00:00Z')+n*864e5).toISOString().slice(0,10);
const meals={am:'Завтрак',pm:'Обед',dn:'Ужин',sn:'Перекус'}, food=(sec,t,n,g,k)=>({sec,t,n,g,k,u:'г',q:g});
const diary={[iso(0)]:[food('am','08:20','Каша овсяная',200,200),food('am','08:21','Кофе чёрный',200,2),food('pm','13:30','Рис варёный',250,290),food('pm','13:31','Треска',150,120)],
  [iso(-1)]:[food('am','08:20','Хлеб ржаной',70,150),food('am','08:21','Кофе чёрный',200,2),food('dn','20:10','Суп грибной',300,120),food('dn','20:11','Творог 5%',200,240)],
  [iso(-2)]:[food('pm','13:30','Треска',180,140),food('dn','20:10','Кефир',250,130)]};
const stem=w=>w.toLowerCase().replace(/ё/g,'е').split(' ')[0].slice(0,4), kcal=l=>l.reduce((n,x)=>n+x.k,0), rows=l=>'['+l.map(x=>x.n+' '+x.g+' г').join(', ')+']';
const named=x=>d=>d===iso(0)?'сегодня':d===iso(-1)?'вчера':d===iso(-2)?'позавчера':d;
const mine=x=>{ const last=x.last?{items:x.last.map(n=>diary[iso(0)].find(i=>i.n===n)),date:iso(0),t:'13:30',sec:'pm',assumed:false,one:x.last.length===1,dish:null}:null, wrote=!!last&&x.base==='@';
  return {...stub(x),pending:!!x.pending,night:!!x.night,nutrient:w=>/^(?:белк|белок|жир|углевод|железа|кальция|клетчатк|соли|сахара)/.test(w),
    date:iso,items:d=>x.night&&d===iso(0)?[]:diary[d]||[],when:named(x),meal:k=>meals[k],noMeal:(d,k)=>named(x)(d)+' «'+meals[k]+'» нет',rows,name:i=>i.n,amount:i=>i.g+' г',kcal,
    total:(l,head)=>(head?head+' ':'')+kcal(l)+' ккал',sum:(l,days)=>Math.round(l.reduce((n,i)=>n+i.g,0)/(days||1))+' г',day:(d,short)=>'день '+d+(short?', итог':''),
    eaten:(w,from,to)=>{ const out=[]; for(let d=to;d>=from;d--) (diary[iso(d)]||[]).forEach(i=>{ if(i.n.toLowerCase().split(' ').some(n=>stem(n)===stem(w.split(' ').pop()))||/^рыб/.test(w)&&i.n==='Треска') out.push({date:iso(d),item:i}) }); return out },
    drink:i=>/Кофе|Кефир/.test(i.n),much:(w,d)=>/^калор/.test(w)?{n:kcal(diary[d]||[])+' ккал',goal:'2000 ккал'}:null,find:(d,w)=>(diary[d]||[]).find(i=>stem(i.n)===stem(w))||null,
    last:()=>last,fresh:()=>!!last,wrote:()=>wrote,topic:()=>x.base||'',sources:()=>x.sources||'',lastText:()=>x.was||'',same:(i,w)=>stem(i.n)===stem(w),
    card:t=>' ⟨справка: '+t+'⟩',shared:t=>/^(?:покажи )?журнал|спал/.test(t)?'общий журнал':'',taken:t=>/(?:пил|принимал).*(?:креатин|витамин|добавк)|(?:креатин|витамин|добавк).*(?:пил|принимал)/.test(t)?'добавки':'',
    water:d=>'вода '+d,mealTime:(d,k)=>'время, «'+meals[k]+'» '+d,nutrients:(t,d)=>/железа|кальция|клетчатк|не хватал/.test(t)?'вещества '+d:'',
    asked:w=>x.pending&&stem(x.pending)===stem(w)?x.pending:null,again:()=>x.pending?' ⟨'+x.pending+'?⟩':'',
    /* бот ждёт выбора из трёх вариантов; «сырая» после записи; «ещё 100 г» — столько того же отдельной записью */
    asks:k=>!!x.pending&&k==='pick',askedNow:()=>x.pending?{name:x.pending,alts:['овсяное','сахарное','песочное'].map(n=>x.pending+' '+n)}:null,
    state:st=>({html:'состояние: '+[st.kind,st.name].filter(Boolean).join(' ')}),another:(l,d,n,u)=>({html:'ещё раз: '+l.map(i=>i.n).join(', ')+(n?' '+n+' '+u:'')})} };
for(const x of D.own){ const r=L.turn(x.said,mine(x)); check('свои записи',(x.base?x.base+' » ':'')+x.said,r==null?null:r.html!=null?{say:r.html.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim()}:{text:r.text},x.expect) }
console.log(`Бот Meal, живая речь: верно ${all-bad} из ${all}`); process.exit(bad?1:0);
