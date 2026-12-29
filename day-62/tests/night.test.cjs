'use strict';
/* Подъём из трекера сна (Астамур 28.12.2026): трекер забывают выключить, поэтому подъём — сначала слова человека, потом
   конец последней фазы сна, потом выключение трекера. Проверяется расчёт (HappyCare.night), карточка сна, средний подъём,
   лента дня, таблица, загрузка новой ночи поверх сказанных слов и правило «запись раньше конца сна» (night-cases.json).
   Код страницы — настоящий, ночи и дела придуманные. Разговоры с ботом — day-bot/night.json. */
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const C=require('../selfcare-core.js');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const plain=x=>JSON.parse(JSON.stringify(x));
const D='2026-12-22';
const health=(seg,b='00:30',w='09:40',extra={})=>({src:'health',from:'Sleep Cycle',tz:180,b,w,seg,...extra});
const TAIL='A1200,C5400,D4200,R3600,C5400,A600,D3600,R4200,C1200,A3600';   // последний час трекер видел бодрствование
const FULL='A1200,C5400,D4200,R3600,C5400,A600,D3600,R4200,C4800';         // сон до самого выключения трекера

function fn(name){
 const at=html.indexOf('function '+name+'(');assert.ok(at>=0,'нет функции '+name);
 const line=html.slice(at,html.indexOf('\n',at)).trim();
 return line.split('/*')[0].split('//')[0].trim().endsWith('}')?line:html.slice(at,html.indexOf('\n}',at)+2);
}
function page(days={}){
 const c=vm.createContext({HappyCare:C,DB:{days,sections:[{k:'wake',t:'Утро',scales:[],tags:['Лекарство','Умывание']},{k:'eve',t:'Вечер',scales:[],tags:[]}],metrics:[],taps:[{k:'shot',t:'Шот кофе'}],counters:[]},
  MEAL_SECS:['am','pm','dn'],SelfCare:{journalEvents:()=>[],checkinTime:()=>null,data:()=>({})},todayISO:()=>D,JR_ALL:false,JR_PER:'today',JR_RNG:null,JR_DAY:D,SMAX:7});
 c.window=c;
 vm.runInContext(html.slice(html.indexOf("var ST={A:{t:'Бодрствование'"),html.indexOf("var JR_PER='today'")),c);
 for(const name of ['ruPlural','durTxt','durRu','escH','hmMin','isoOf','isoAdd','ruDate','day','firstSec','secStartOf','secTime','slSeg','slCalc','slLate','slOf','slUsual','m18','hmOf18','nightsTxt','lanesHTML','stagesLine',
  'jBars','sleepDayHTML','sleepPerHTML','jrDay','jrRange','jrDates','jCap','jCnt','cntLogOf','cntVal','dayScales','scalesOf','sec','mealDay','mealOf','mealState','mealMin','mealRecordTime','mealJournalEntries','mealExtras','hasMark','jEvents','jrCsvText','slWords'])vm.runInContext(fn(name),c);
 return c;
}
const text=h=>h.replace(/<br>/g,'\n').replace(/<\/(p|div|span)>/g,'\n').replace(/<[^>]+>/g,'').split('\n').map(s=>s.trim()).filter(Boolean);
const brief=n=>[n.w,n.asl,n.A,n.wk,n.late,n.said];

test('подъём — конец последней фазы сна: забытый трекер не считается ни сном, ни бодрствованием',()=>{
 assert.deepEqual(brief(C.night(health(TAIL))),['08:40',460,30,1,true,false]);
 assert.deepEqual(brief(C.night(health(FULL))),['09:40',520,30,1,false,false]);
 assert.deepEqual(brief(C.night(health('A1200,C27000,A840','00:30','08:34'))),['08:20',450,20,0,false,false],'14 минут — обычное утро, второй строки нет');
 assert.deepEqual(brief(C.night(health('C27000,A900','00:30','08:15'))),['08:00',450,0,0,true,false],'четверть часа — уже пишем');
});

test('слова человека главнее фаз: сон считается до названного часа, данные трекера целы',()=>{
 const sl=health(FULL,'00:30','09:40',{up:'09:05'}),copy=plain(sl);
 assert.deepEqual(brief(C.night(sl)),['09:05',485,30,1,true,true]);assert.deepEqual(sl,copy);
 assert.deepEqual(brief(C.night(health(TAIL,'00:30','09:40',{up:'09:00'}))),['09:00',460,50,1,true,true],'названо позже последнего сна: сон прежний, бодрствование до подъёма');
 assert.deepEqual(brief(C.night(health(FULL,'00:30','09:40',{up:'10:30'}))),['10:30',520,30,1,true,true]);
 assert.equal(C.night(health(FULL,'00:30','09:40',{up:'00:20'})).w,'09:40','раньше, чем уснул, — не о подъёме');
 assert.equal(C.night(health(FULL,'00:30','09:40',{up:'завтра'})).w,'09:40');
});

test('отбой до полуночи, перевод часов, ночь без фаз, запись словами, старый вид',()=>{
 const over=C.night(health('A1200,C7200,D5400,R3600,C5400,R3600,C2400','23:00','07:00',{up:'06:20'}));
 assert.deepEqual([over.start,over.first,over.w,over.asl],[-60,-40,'06:20',420]);
 // Часы перевели назад: по часам 23:00–07:00, а прошло девять часов. Утро остаётся на месте.
 const dst=C.night(health('C28800,A3600','23:00','07:00'));assert.deepEqual([dst.w,dst.asl,dst.till],['06:00',480,480]);
 const bare={src:'health',from:'Sleep Cycle',min:520,summaryOnly:true,b:'00:30',w:'09:40'};
 assert.deepEqual(brief(C.night(bare)),['09:40',520,0,0,false,false]);assert.deepEqual(brief(C.night({...bare,up:'09:05'})),['09:05',485,0,0,true,true]);
 assert.deepEqual(brief(C.night({src:'manual',min:480,b:'01:00',w:'09:00'})),['09:00',480,0,0,false,false]);
 assert.equal(C.night({src:'manual',min:480}),null);assert.equal(C.night({src:'health',wake:'06:55'}).w,'06:55');
 assert.equal(C.night(health('A3600','08:00','09:00')).w,'09:00','сна не было вовсе — остаётся выключение трекера');
});

test('карточка сна: подъём, вторая строка, вся полоса трекера на графике',()=>{
 let c=page({[D]:{sleep:health(TAIL)}}),t=text(c.sleepDayHTML(D).h);
 assert.deepEqual(t.slice(0,3),['7 ч 40 мин','отбой 00:30 · подъём 08:40','трекер выключен в 09:40']);
 assert.deepEqual(t.slice(-4),['00:30','05:05','09:40','глубокий 2 ч 10 мин · базовый 3 ч 20 мин · быстрый 2 ч 10 мин · бодрствование 30 мин · пробуждений от 5 мин: 1']);
 c=page({[D]:{sleep:health(FULL,'00:30','09:40',{up:'09:05'})}});t=text(c.sleepDayHTML(D).h);
 assert.deepEqual(t.slice(0,3),['8 ч 5 мин','отбой 00:30 · подъём 09:05','подъём с твоих слов, по трекеру 09:40']);assert.equal(t.at(-2),'09:40');
 c=page({[D]:{sleep:health(TAIL,'00:30','09:40',{up:'08:20'})}});assert.deepEqual(text(c.sleepDayHTML(D).h).slice(0,3),['7 ч 20 мин','отбой 00:30 · подъём 08:20','подъём с твоих слов, по трекеру 08:40'],'рядом — подъём трекера, а не выключение');
 c=page({[D]:{sleep:health(TAIL,'00:30','09:40',{up:'08:40'})}});assert.ok(!/трекер/.test(c.sleepDayHTML(D).h),'слова совпали с трекером — сказать нечего');
 c=page({[D]:{sleep:health(FULL)}});assert.deepEqual(text(c.sleepDayHTML(D).h).slice(0,2),['8 ч 40 мин','отбой 00:30 · подъём 09:40']);assert.ok(!/трекер/.test(c.sleepDayHTML(D).h));
 c=page({[D]:{sleep:{src:'health',from:'Sleep Cycle',min:520,summaryOnly:true,b:'00:30',w:'09:40',up:'09:05'}}});
 assert.deepEqual(text(c.sleepDayHTML(D).h),['8 ч 5 мин','сон из Sleep Cycle · без последовательности стадий','подъём 09:05 с твоих слов, по трекеру 09:40']);
});

test('запись раньше конца сна: когда бот спрашивает и какой подъём тогда ставит',()=>{
 globalThis.HappyCare=C;
 const {check}=require('../day-bot/more-night.js'),{nights,cases}=JSON.parse(fs.readFileSync(path.join(__dirname,'night-cases.json'),'utf8'));
 for(const c of cases){
  const sl=nights[c.night],where=[c.n,c.night,...c.acts].join(' · '),got=check(C.night(sl),c.acts.map(a=>({at:a[0]==='-'?C.minOf(a.slice(1,6))-1440:C.minOf(a.slice(0,5)),name:a.split(' ')[1]})));
  assert.deepEqual([got&&!got.again?C.hmOf(got.at):'',!!got&&got.again],[c.up||'',!!c.again],where);
  if(c.asl)assert.equal(C.night({...sl,up:c.up}).asl,c.asl,where);
 }
});

test('средний подъём за период и таблица считают тот же подъём',()=>{
 const c=page({'2026-12-21':{sleep:health(TAIL)},[D]:{sleep:health(FULL,'00:30','09:40',{up:'09:00'})}});
 assert.match(c.sleepPerHTML({a:'2026-12-21',b:D}).h,/отбой около 00:30 · подъём около 08:50/);
 c.JR_DAY='2026-12-21';assert.match(c.jrCsvText({sleep:true}).text,/Сон всего;460;мин;отбой 00:30, подъём 08:40, трекер выключен в 09:40, Sleep Cycle/);
 c.JR_DAY=D;assert.match(c.jrCsvText({sleep:true}).text,/Сон всего;480;мин;отбой 00:30, подъём 09:00, подъём с твоих слов, по трекеру 09:40, Sleep Cycle/);
});

const morning=sleep=>({sleep,cp:{wake:{time:'09:05',tags:{'Лекарство':true,'Умывание':true},tagAt:{'Лекарство':'09:05','Умывание':'09:14'}}},taps:{shot:[{t:'09:10',n:1}]}});
const feed=c=>plain(c.jEvents(D)).map(x=>[x.t,x.title,...(x.pills||[])]);
test('лента дня: отметка «Утра» стоит в своём времени, а не на подъёме',()=>{
 assert.deepEqual(feed(page({[D]:morning(health(FULL))})),[['09:05','Утро','Лекарство'],['09:10','Шот кофе'],['09:14','Утро','Умывание'],['09:40','Подъём']],'до ответа человека');
 assert.deepEqual(feed(page({[D]:morning(health(FULL,'00:30','09:40',{up:'09:05'}))})),[['09:05','Подъём'],['09:05','Утро','Лекарство'],['09:10','Шот кофе'],['09:14','Утро','Умывание']],'после ответа');
 const c=page({[D]:morning(health(FULL,'00:30','09:40',{up:'09:05'}))});assert.equal(plain(c.jEvents(D))[0].sub,'сон 8 ч 5 мин · отбой 00:30');
 assert.deepEqual(plain(c.secTime(D,'wake')),{t:'09:05',src:'tracker'});
 const late=morning(health(FULL,'00:30','08:00'));assert.deepEqual(feed(page({[D]:late})),[['08:00','Подъём'],['09:05','Утро','Лекарство'],['09:10','Шот кофе'],['09:14','Утро','Умывание']],'первая отметка позже подъёма');
 late.cp.wake={tags:{'Лекарство':true}};assert.deepEqual(feed(page({[D]:late})).slice(0,2),[['08:00','Подъём'],['08:00','Утро','Лекарство']],'время отметки неизвестно — стоит на подъёме');
 late.cp.wake={time:'10:00',tm:'m',tags:{'Лекарство':true},tagAt:{'Лекарство':'09:05'}};assert.deepEqual(feed(page({[D]:late}))[2],['10:00','Утро','Лекарство'],'время «Утра» поставлено руками');
});

test('время первого раздела в настроении дня — тот же подъём',()=>{
 const db={days:{[D]:{sleep:health(TAIL),cp:{wake:{time:'09:20',mood:4}}}},sections:[{k:'wake',t:'Утро',scales:['mood']}],metrics:[{k:'mood',t:'Настроение'}]};
 C.init(db,D);assert.equal(C.mood(db,D).samples[0].time,'08:40');
});

test('ночь пришла после слов: слова остаются, дело среди ночи подъёмом не становится',()=>{
 const put=(was,cp={})=>{const c=page({[D]:{...(was?{sleep:was}:{}),cp:{wake:cp}}});c.now=health(FULL);return plain(vm.runInContext("(function(e){var was=e.sleep;e.sleep=now;slWords(e,was);return e.sleep})(DB.days['"+D+"'])",c));};
 assert.deepEqual(put(null),health(FULL));
 assert.deepEqual(put(health(TAIL,'00:30','09:30',{up:'09:05',ask:'off'})),health(FULL,'00:30','09:40',{ask:'off',up:'09:05'}),'повторная загрузка');
 assert.deepEqual(put(health(TAIL,'00:30','09:30',{ask:'open'})),health(FULL,'00:30','09:40',{ask:'open'}));
 assert.equal(put({src:'manual',min:480,b:'01:00',w:'09:00'}).up,'09:00','«лёг в час, встал в девять»');
 assert.equal(put({src:'manual',min:570,b:'01:00',w:'10:30'}).up,'10:30','по словам встал позже, чем выключил трекер');
 assert.equal('up' in put({src:'manual',min:240,b:'01:00',w:'05:00'}),false,'после пяти трекер видел ещё больше четырёх часов сна');
 assert.equal('up' in put({src:'manual',min:480}),false);
 assert.equal(put(null,{time:'09:00',tm:'m'}).up,'09:00','«встал в 9» до загрузки ночи');
 assert.equal('up' in put(null,{time:'09:00'}),false,'время первой отметки словами не было');
 assert.equal('up' in put(null,{time:'11:00',tm:'m'}),false,'«Утро» позже выключения трекера — время отметок');
 assert.equal('up' in put(null,{time:'05:00',tm:'m'}),false);
 assert.equal('up' in put(health(TAIL),{time:'09:00',tm:'m'}),false,'ночь уже была в Day: время «Утра» её не меняет');
});
