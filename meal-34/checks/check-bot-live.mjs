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
const plain=t=>numbers(L.clean(t,numbers)).replace(/\s+/g,' ').trim();
/* день для проверки: 19:30, завтрак был в 08:20, обед в 13:30; о тренировке известно, только если она названа в примере */
const world=x=>({now:1170,last:x.last??null,meal:k=>({am:500,pm:810})[k]??null,date:w=>/позавчера/.test(w)?-2:/вчера/.test(w)?-1:0,train:x.train?{a:x.train[0],b:x.train[1]}:null});
for(const x of D.clean) check('оговорки',x.said,plain(x.said),x.expect);
/* описание без продукта: «жареное» — «Что жареное?», а не первый жареный продукт в базе */
for(const x of D.bare) check('без продукта',x.said,L.bare(x.said)&&L.bare(x.said).ask,x.expect);
for(const x of D.later) check('вес позже',x.said,L.unweighed(L.clean(x.said,numbers)),x.expect);
for(const x of D.mix) check('поправка и новое',x.said,L.mix(numbers(x.said)),x.expect);
for(const x of D.story){ const r=L.story(plain(x.said),world(x));
  check('рассказ',x.said,r&&r.map(p=>[p.shift?'день '+p.shift:'',p.t||'',p.meal||'',p.text,p.note||''].filter(Boolean).join(' · ')),x.expect) }
/* тело, а не еда: «сердце колотится» — не субпродукт; что осталось от фразы, разбирается как еда */
for(const x of D.body){ const r=L.aside(x.said,t=>foods.test(t)||/печень|сердце/.test(t),numbers); check('тело',x.said,r&&{day:r.day,text:r.text},x.expect) }
/* вопрос, просьба или реплика: {say} — ответ словами из словаря, {text} — какая фраза разбирается вместо сказанной, {after} — обычный разбор и кнопка под ним, null — обычный разбор */
const say=vm.runInContext('MealBotLive.data().say',c), esc=s=>s;
const stub=x=>({p:s=>s,esc,chips:()=>'',numbers,inbox:false,model:!!x.model,steps:false,pending:false,night:false,medical:'врач',food:t=>foods.test(t),nutrition:()=>null,own:()=>'',weight:()=>'',
  nutrient:w=>/^(?:белк|белок|железа|кальция)/.test(w),knows:()=>false,last:()=>null,fresh:()=>false,previous:()=>null,again:()=>'',waiting:()=>'',more:()=>null,press:()=>null,deleted:()=>false,wrote:()=>false,same:()=>false,asks:()=>false,asked:()=>null,inside:()=>false,date:n=>String(n),items:()=>[],meal:k=>k,when:d=>d,
  rows:()=>'',amount:()=>'',noMeal:()=>'',find:()=>null,name:()=>'',kcal:()=>0,per100:()=>null,fmt:String});
for(const x of D.turn){ const r=L.turn(x.said,stub(x));
  check('не еда',x.said,r==null?null:r.after!=null?{after:true}:r.html==='врач'?{say:'medical'}:r.html!=null?{say:Object.keys(say).filter(k=>r.html.startsWith(say[k])).sort((a,b)=>say[b].length-say[a].length)[0]||r.html}:{text:r.text},x.expect) }
console.log(`Бот Meal, живая речь: верно ${all-bad} из ${all}`); process.exit(bad?1:0);
