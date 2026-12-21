// Знания правил и вопросы вне знаний (shared/happy-know.js), 21.12.2026: тема вопроса, без записи, язык ответа, модель и журнал.
// Запуск: node scripts/check-know.mjs — без браузера.
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const K=require('../shared/happy-know.js'),J=require('../shared/happy-journal.js');
let bad=0,all=0;const ok=(c,m)=>{all++;if(!c){bad++;console.log('✗',m)}};
const topic={'как недосып влияет на качество тренировки?':'sleep_train','можно ли тренироваться если не выспался':'sleep_train','плохо спал, стоит ли идти в зал':'sleep_train',
 'как сон влияет на аппетит':'sleep_food','почему когда не высплюсь хочется сладкого':'sleep_food','недосып влияет на вес?':'sleep_food',
 'влияет ли сон на настроение':'sleep_mood','сколько нужно спать':'sleep_hours',
 'почему после бессонной ночи болит голова':null,'как я спал?':null,'сколько я спал на этой неделе':null,'не выспался':null,'спал 5 часов':null,
 'не выспался, тренировка шла тяжело':null,'присед 60 на 10':null,'можно ли пить мелатонин чтобы уснуть':null,'как бросить курить':null};
for(const [q,t] of Object.entries(topic))ok(K.topicOf(q)===t,`тема «${q}»: ${K.topicOf(q)}, ждали ${t}`);
const ask={'как бросить курить':true,'что полезнее кофе или чай':true,'чай с сахаром?':true,'как обычно овсянка на завтрак':false,'что-то голова болит':false,'когда проснулся, выпил воды':false,'выпил кофе':false,'сколько-то орехов':false};
for(const [q,v] of Object.entries(ask))ok(K.isQuestion(q)===v,`вопрос «${q}»: ${K.isQuestion(q)}, ждали ${v}`);
ok(K.isQuestion('чай с сахаром?',true)===false&&K.isQuestion('плохо спал, устал?',true)===false&&K.isQuestion('недосып влияет на вес?',true),'строгий вопрос');
for(const q of ['надо поспать перед тренировкой','правда не выспался, бег отменил','когда не выспался тренировка тяжело','плохо спал, устал?','как тренировка влияет на сон','влияет ли кофе на сон','полезно ли спать после еды','сколько часов сна у меня было'])ok(K.topicOf(q)===null,'не знание: '+q);
ok(K.personal('как недосып влияет на тренировку у меня')&&K.personal('как я спал?')&&K.personal('сколько я съел')&&!K.personal('почему я не выспался и хочу есть')&&!K.personal('как недосып влияет на тренировку'),'вопрос о своих записях');
// язык: ни одной русской буквы в en/de/es, ни одной латинской — кроме названий приложений и источников — в ru
const cyr=/[А-Яа-яЁё]/;
for(const l of ['en','de','es']){globalThis.HappyI18n={lang:l};
 for(const q of Object.keys(topic)){const a=K.answer(q,'sport');if(a)ok(!cyr.test(a.title+a.lines.join(' ')+a.sourcesWord+a.sources.map(s=>s.t).join(' ')),`${l}: русские буквы в ответе на «${q}»`)}
 for(const w of Object.values(K.SAY[l]))ok(!cyr.test(w),`${l}: русские буквы в «${w}»`);
 for(const w of Object.values(J.WORDS[l]))ok(!cyr.test(w),`${l}: русские буквы в журнале «${w}»`);
}
delete globalThis.HappyI18n;
const a=K.answer('сколько нужно спать','day');ok(a&&a.title==='Сколько спать'&&a.sources.length===1,'ответ по-русски без выбранного языка');
ok(K.answer('сколько нужно спать','day','en').title==='How much sleep you need','язык фразы важнее языка экрана (Day)');
for(const l of ['ru','en','de','es'])ok(K.SAY[l]&&K.SAY[l].kept&&K.SAY[l].wait&&K.SAY[l].none&&K.SAY[l].note,'слова '+l);
// без модели: «пока не знаю», журнал «никто»
const log=[];globalThis.HappyKnowLog=e=>log.push(e);
const g=K.gap('как бросить курить','sport',()=>{});ok(!g.wait&&g.lines[0]===K.SAY.ru.none,'без модели — «пока не знаю»');
ok(log.at(-1).by==='none'&&log.at(-1).app==='sport'&&log.at(-1).q==='как бросить курить','журнал: вопрос без ответа');
// с моделью: «Ищу ответ…», потом ответ текстом и журнал «модель»
globalThis.HappyKnowModel=async(q,app,l)=>({text:'Первая строка.\nВторая.',model:'claude-haiku-5-5',sources:[{title:'x',url:'https://example.org'},{title:'y',url:'javascript:1'}]});
const shown=await new Promise(res=>{const f=K.gap('что полезнее кофе или чай','meal',res);ok(f.wait&&f.lines[0]===K.SAY.ru.wait,'с моделью — «Ищу ответ…»')});
ok(shown.lines.length===2&&shown.note===K.SAY.ru.note,'ответ модели — строки и пометка');
ok(shown.sources.length===1,'источник модели — только https');
ok(log.at(-1).by==='model'&&log.at(-1).model==='claude-haiku-5-5'&&log.at(-1).a.startsWith('Первая'),'журнал: ответ модели');
globalThis.HappyKnowModel=async()=>{throw {code:'not_granted'}};
const failed=await new Promise(res=>K.gap('зачем растяжка после бега','sport',res));
ok(failed.lines[0]===K.SAY.ru.failed&&log.at(-1).err==='not_granted','модель отказала — честно сказано');
K.answer('сколько нужно спать','meal');ok(log.at(-1).by==='rules'&&log.at(-1).topic==='sleep_hours','журнал: ответ из знаний');
// журнал соседей на языке экрана
globalThis.HappyI18n={lang:'en',t:x=>({'Силовая':'Strength'})[x]||x};
const ans=J.answer('была ли сегодня тренировка',{self:'meal',today:'2026-12-21',linked:()=>true,events:()=>[{app:'sport',kind:'workout',t:'18:00',e:'18:55',title:'Силовая',sub:'55 min · 410 kcal'}]});
ok(ans&&/^Today, December 21 in Sport:$/.test(ans.title)&&ans.lines[0]==='18:00–18:55 · Strength — 55 min · 410 kcal',`журнал по-английски: ${JSON.stringify(ans)}`);
const ru=J.answer('была ли сегодня тренировка',{self:'meal',lang:'ru',today:'2026-12-21',linked:()=>true,events:()=>[{app:'sport',kind:'workout',t:'18:00',title:'Силовая'}]});
ok(ru&&ru.title==='Сегодня, 21 декабря в Sport:'&&ru.lines[0]==='18:00 · Силовая','журнал по-русски по языку фразы');
console.log(`Знания и вопросы вне знаний: ${all-bad} из ${all}`);process.exit(bad?1:0);
