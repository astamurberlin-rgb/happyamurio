/* Общий журнал дня между приложениями (shared/happy-journal.js), формат 1 (Астамур 21.12.2026: «Если журнал подключен…
   видны все отметки всех 3 приложений»).
   Что смотрит: витрина Day (day/feed) пишется из записей ленты Day и читается по одной записи — негодная пропускается;
   добавки Meal — поле sp сводки; одна лента дня из трёх приложений по времени; связь выключена — события соседа после
   выключения не берутся, до — остаются; документ day/feed пишет только Day (общий модуль); ответы ботов — только о
   записях соседей, своё приложение отвечает само; записи и вопросы о продукте не перехватываются.
   Только придуманные записи; сети и хранилища нет. Запуск: node scripts/check-journal.mjs
   — Claude · 21.12.2026 */
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),root=new URL('../',import.meta.url);
globalThis.HappyAppLinks=require('../shared/happy-app-links.js');
const J=require('../shared/happy-journal.js'),F=require('../shared/happy-food.js'),L=globalThis.HappyAppLinks;
let passed=0;const ok=(name,fn)=>{try{fn()}catch(e){console.error('✗ '+name);throw e}passed++};
const DAY='2026-12-21',PREV='2026-12-20';

ok('документ и номер формата',()=>{assert.equal(J.FORMAT,1);assert.deepEqual(J.DOC,{app:'day',name:'feed'});assert.ok(J.DAYS>=30)});

ok('витрина Day: записи ленты Day → запись дня; пустой день не пишется',()=>{
 const r=J.dayRecord([{t:'08:10',title:'Подъём',sub:'сон 7 ч 20 мин · отбой 00:50',src:['Health','hk'],dot:'#fff'},
  {t:'09:00\n09:40',title:'Медитация',sub:'40 мин'},{t:'',title:'Заметка',sub:'Тяжёлый день'},{t:'10:00',title:'Утро',pills:['Энергия — средне','Креатин'],dels:[1]},{title:''}]);
 assert.deepEqual(r,{ev:[{t:'08:10',title:'Подъём',sub:'сон 7 ч 20 мин · отбой 00:50'},{t:'09:00',e:'09:40',title:'Медитация',sub:'40 мин'},
  {t:'',title:'Заметка',sub:'Тяжёлый день'},{t:'10:00',title:'Утро',pills:['Энергия — средне','Креатин']}]},'служебное (цвет, источник, удаление) соседям не идёт');
 assert.equal(J.dayRecord([]),null);assert.equal(J.dayRecord([{title:' '}]),null);
});

ok('витрина Day читается по одной записи',()=>{
 const f=J.feed([{id:DAY,value:{ev:[{t:'08:10',title:'Подъём'},{t:'99:99',title:'плохое время'}]}},{id:'вчера',value:{ev:[{title:'x'}]}},{id:PREV,value:'не то'},
  {id:'2026-12-19',value:{ev:[{t:'',title:'Заметка',pills:['a']}]}}]);
 assert.deepEqual(Object.keys(f).sort(),['2026-12-19',DAY]);assert.deepEqual(f[DAY],[{t:'08:10',title:'Подъём'}]);
});

ok('добавки Meal: строки дня → поле sp и обратно',()=>{
 const sp=J.supplementsOut([{name:'Креатин',time:'08:05',quantity:5,unit:'г'},{name:'Омега-3',time:'',quantity:2,unit:'капсулы'},{name:''}]);
 assert.deepEqual(sp,[{n:'Креатин',t:'08:05',q:5,u:'г'},{n:'Омега-3',t:null,q:2,u:'капсулы'}]);
 const s=F.summary([{id:DAY,value:{food:true,k:500,sp},at:1}]);
 assert.deepEqual(J.supplements(s.days[DAY]),sp,'новое поле проходит через сводку Meal без смены формата');
 assert.deepEqual(J.supplements({sp:[{n:'x',t:'25:00'},'y']}),[]);
});

const meal=F.summary([{id:DAY,value:{food:true,k:1450,p:92,f:50,c:160,sec:{am:{food:true,k:420,t0:'08:20'},pm:{food:true,k:700,t:'13:30'},dn:{food:false}},
 ev:[{s:'sn',t:'17:10',k:330}],sp:[{n:'Креатин',t:'08:05',q:5,u:'г'}]},at:1},{id:'secs',value:[{k:'am',t:'Завтрак'},{k:'pm',t:'Обед'},{k:'dn',t:'Ужин'},{k:'sn',t:'Перекус'}],at:1}]);
const sport=[{id:'w1',value:{title:'Силовая',start:DAY+'T18:00',end:DAY+'T18:55',duration:3300,energyKcal:410}},{id:'w0',value:{title:'Бег',start:PREV+'T07:00',duration:1800,energyKcal:null}}];
const feed=[{id:DAY,value:{ev:[{t:'07:40',title:'Подъём',sub:'сон 6 ч 10 мин · отбой 01:30'},{t:'10:00',title:'Утро',pills:['Энергия — средне']}]}}];

ok('одна лента дня из трёх приложений, по времени',()=>{
 const d=J.day(DAY,{day:feed,meal,sport},null,'sport');
 assert.deepEqual(d.map(x=>x.t+' '+x.app+' '+x.title),['07:40 day Подъём','08:05 meal Креатин','08:20 meal Завтрак','10:00 day Утро','13:30 meal Обед','17:10 meal Перекус','18:00 sport Силовая']);
 assert.equal(d.find(x=>x.title==='Силовая').sub,'55 мин · 410 ккал');
 assert.equal(d.find(x=>x.title==='Креатин').sub,'добавка · 5 г');
 assert.equal(J.day(PREV,{day:feed,meal,sport},null,'meal')[0].sub,'30 мин');
});

ok('перекусы — каждый своим временем, раздел целиком рядом не повторяется',()=>{
 const m=F.summary([{id:DAY,value:{food:true,k:300,sec:{sn:{food:true,k:300,t0:'10:00',t1:'16:00'}},ev:[{s:'sn',t:'10:00',k:100},{s:'sn',t:'16:00',k:200}]},at:1},{id:'secs',value:[{k:'sn',t:'Перекус'}],at:1}]);
 assert.deepEqual(J.day(DAY,{meal:m},null,'meal').map(x=>[x.t,x.title,x.sub].join(' ')),['10:00 Перекус 100 ккал','16:00 Перекус 200 ккал']);
});

ok('связь выключена — события соседа после выключения не берутся, до — остаются',()=>{
 const off=new Date(DAY+'T12:00:00').getTime(),links=[{pair:'day|sport',on:false,at:off,by:'sport'}];
 const d=J.day(DAY,{day:feed,meal,sport},links,'sport');
 assert.ok(d.some(x=>x.title==='Подъём'),'07:40 — до выключения');assert.ok(!d.some(x=>x.app==='day'&&x.t>'12:00'));
 assert.ok(d.some(x=>x.title==='Силовая'),'своё приложение связь не трогает');assert.ok(d.some(x=>x.title==='Обед'),'другая пара включена');
});

const store=await readFile(new URL('shared/happy-store.js',root),'utf8');
assert.match(store,/'day\/feed':\['day'\]/,'day/feed в витрине общего модуля, пишет только Day');passed++;

const ask=(text,self,on=()=>true)=>J.answer(text,{self,today:DAY,linked:on,events:d=>J.day(d,{day:feed,meal,sport},null,self),mealDay:d=>meal.days[d]});
ok('боты: сон и отметки Day — в Meal и Sport',()=>{
 for(const self of ['meal','sport']){
  assert.deepEqual(ask('Как я спал?',self),{title:'Сегодня, 21 декабря в Day:',lines:['07:40 · Подъём — сон 6 ч 10 мин · отбой 01:30']});
  assert.equal(ask('как я себя чувствовал',self).lines[1],'10:00 · Утро: Энергия — средне');
  assert.equal(ask('как я спал вчера',self).title,'Вчера, 20 декабря: сна в Day не записано.');
 }
 assert.equal(ask('как я спал','day'),null,'в Day про сон отвечает сам Day');
});
ok('боты: еда и добавки Meal — в Day и Sport',()=>{
 for(const self of ['day','sport']){
  const a=ask('сколько я съел сегодня?',self);
  assert.equal(a.title,'Сегодня, 21 декабря в Meal: 1450 ккал, белки 92 г, жиры 50 г, углеводы 160 г.');assert.equal(a.lines.length,3);
  assert.deepEqual(ask('пил ли я креатин утром',self).lines,['08:05 · Креатин — добавка · 5 г']);
 }
 assert.equal(ask('сколько я съел','meal'),null);
});
ok('боты: тренировки Sport — в Day и Meal',()=>{
 for(const self of ['day','meal'])assert.deepEqual(ask('была ли сегодня тренировка?',self).lines,['18:00–18:55 · Силовая — 55 мин · 410 ккал']);
 assert.equal(ask('была ли тренировка','sport'),null);
});
ok('боты: весь день из трёх приложений',()=>{
 const a=ask('что было сегодня','sport');assert.equal(a.title,'Сегодня, 21 декабря в журналах Day, Meal, Sport:');assert.equal(a.lines.length,7);
 assert.equal(a.lines[0],'07:40 · Подъём — сон 6 ч 10 мин · отбой 01:30 (Day)');assert.equal(a.lines[6],'18:00–18:55 · Силовая — 55 мин · 410 ккал');
});
ok('боты: названный день — ответ о нём, а не о сегодняшнем',()=>{
 const day=t=>J.answer(t,{self:'sport',today:'2026-12-22',events:d=>[{t:'10:00',app:'day',kind:'mark',title:d}]});
 for(const [t,d] of [['что было в воскресенье','2026-12-20'],['что было во вторник','2026-12-15'],['Что я делал в прошлую пятницу?','2026-12-18'],['что было 3 декабря','2026-12-03'],
  ['что было три дня назад','2026-12-19'],['что было неделю назад','2026-12-15'],['вчера что было','2026-12-21'],['что было','2026-12-22']])assert.equal(day(t).lines[0].slice(8,18),d,t);
 assert.equal(day('во сколько я лёг в субботу').title,'19 декабря: сна в Day не записано.');
 assert.equal(day('сколько я съел в пятницу').title,'18 декабря: еды в Meal не записано.');
 assert.equal(day('сколько белка я съел в пятницу').title,'18 декабря: еды в Meal не записано.');
 assert.ok(day('завтракал ли я вчера')&&day('я сегодня ел?')&&day('принимал ли я вчера магний'));
 assert.equal(day('я сегодня ел'),null);
 assert.equal(day('как тренировки влияют на энергию'),null,'вопрос о связи — не о записях дня');
 assert.equal(day('сколько витамина д мне пить'),null,'вопрос о дозе — не о записанных добавках');
 assert.equal(day('какие витамины лучше пить зимой'),null,'совет о добавках — не о записях');
 assert.equal(day('помогают ли тренировки уснуть'),null);
 const next=(q,t)=>J.again(q,t,'day','2026-12-22');
 assert.equal(next('была ли тренировка в пятницу','а в субботу?'),'была ли тренировка в субботу');
 assert.equal(next('сколько я съел сегодня?','а вчера'),'сколько я съел вчера');
 for(const [q,t] of [['была ли тренировка в пятницу','а сколько она длилась?'],['была ли тренировка в пятницу','в субботу ходил в кино'],['энергия 3','а вчера?'],['сколько я съел сегодня','а на прошлой неделе?']])assert.equal(next(q,t),null,q+' » '+t);
 const night=(t,ev)=>J.answer(t,{self:'sport',today:'2026-12-22',hour:0,events:ev});
 assert.equal(night('что было сегодня',d=>d==='2026-12-21'?[{t:'10:00',app:'day',kind:'mark',title:d}]:[]).lines.length,1,'в половине первого «сегодня» — прошедший день');
 assert.equal(night('что было сегодня',d=>[{t:'00:10',app:'day',kind:'mark',title:d}]).lines[0].slice(8,18),'2026-12-22','новый день уже начат');
 for(const t of ['что было на прошлой неделе','как я спал в этом месяце','что было 25 декабря','что было 1 января'])assert.equal(day(t),null,t);
 for(const t of ['какая у меня была энергия в пятницу','какая была тревожность 18 декабря'])assert.match(J.answer(t,{self:'meal',today:'2026-12-22',events:()=>[]}).title,/^18 декабря: в Day/,t);
 for(const t of ['какая энергия в банане','какая была энергия на тренировке в пятницу'])assert.equal(J.answer(t,{self:'meal',today:'2026-12-22',events:()=>[]}),null,t);
 for(const t of ['какая тренировка в понедельник','какая тренировка завтра','какая тренировка на неделе'])assert.equal(J.answer(t,{self:'day',today:'2026-12-22',events:()=>[]}),null,t+': это о будущем');
});
ok('связь выключена — бот так и говорит',()=>{
 assert.deepEqual(ask('как я спал','sport',a=>a!=='day'),{title:'Связь с Day выключена в настройках, поэтому его записей я не вижу.',lines:[]});
});
ok('записи и вопросы, на которые у приложения свой ответ, не перехватываются',()=>{
 for(const t of ['съел банан 120 г','спал 7 часов','сколько калорий в банане','что съесть перед тренировкой','сколько белка нужно после тренировки',
  'кофе','присед 60 на 10','как часто голова болит за 30 дней','когда лучше тренироваться','покажи съедено','энергия 3','выпил креатин'])
  for(const self of ['day','meal','sport'])assert.equal(J.answer(t,{self,today:DAY,events:()=>[]}),null,self+': '+t);
});

const shared=JSON.parse(await readFile(new URL('shared/shared-files.json',root),'utf8')).files.find(f=>f.name==='happy-journal.js');
assert.ok(shared&&shared.contract&&shared.apps.join()==='day,meal,sport','копии во всех трёх выпусках, расхождение — ошибка');passed++;
console.log('Общий журнал дня: '+passed+' проверок пройдено');
