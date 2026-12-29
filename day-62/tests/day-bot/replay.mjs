import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here=path.dirname(fileURLToPath(import.meta.url));
const root=process.env.DAY_QA_ROOT || path.resolve(here,'../..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const advising=process.argv.includes('--advice'), wishing=process.argv.includes('--wish'), newc=process.argv.includes('--newcomer'), editing=process.argv.includes('--edit'), otherDays=process.argv.includes('--days'), tagSet=process.argv.includes('--tags'), timed=process.argv.includes('--time'), notes=process.argv.includes('--notes'), deleting=process.argv.includes('--delete'), helping=process.argv.includes('--help'), homing=process.argv.includes('--home'), listing=process.argv.includes('--taglist'), scaling=process.argv.includes('--scales'), setting=process.argv.includes('--settings'), summary=process.argv.includes('--summary'), counting=process.argv.includes('--counters'), apps=process.argv.includes('--apps'), intro=process.argv.includes('--intro'), clock=process.argv.includes('--clock'), offt=process.argv.includes('--offtopic'), wipe=process.argv.includes('--wipe'), books=process.argv.includes('--books'), gone=process.argv.includes('--gone'), greet=process.argv.includes('--greet'), dayask=process.argv.includes('--dayask'), asking=process.argv.includes('--asks'), forms=process.argv.includes('--forms'), fixing=process.argv.includes('--fix'), appinfo=process.argv.includes('--appinfo'), small=process.argv.includes('--small'), own=process.argv.includes('--own'), linking=process.argv.includes('--links'), pilot=process.argv.includes('--pilot'), mywords=process.argv.includes('--mywords'), living=process.argv.includes('--live');
const sequential=living||advising||mywords||pilot||linking||wishing||newc||own||small||appinfo||fixing||forms||dayask||asking||greet||gone||books||wipe||offt||clock||intro||apps||counting||summary||setting||scaling||listing||homing||helping||deleting||editing||otherDays||tagSet||timed||notes||process.argv.includes('--user50');
const setName=living?'live':advising?'advice':mywords?'mywords':pilot?'pilot':linking?'links':wishing?'wish':newc?'newcomer':own?'own':small?'small':appinfo?'appinfo':fixing?'fix':forms?'forms':dayask?'dayask':asking?'asks':greet?'greet':gone?'gone':books?'books':wipe?'wipe':offt?'offtopic':clock?'clock':intro?'intro':apps?'apps':counting?'counters':summary?'summary':setting?'settings':scaling?'scales':listing?'taglist':homing?'home':helping?'help':deleting?'delete':editing?'edit':otherDays?'days':tagSet?'tags':timed?'time':notes?'notes':'user50';
// Набор --live (23.12.2026): живая речь, day-bot/live.js. Номера фраз, после которых проверяется «Отменить».
const LIVE_UNDONE=[];
// Набор --pilot: нажатия по номерам фраз и фразы, после которых проверяется «Отменить».
// «Выпил таблетку» без названия (Астамур, 18.12.2026): «Не понятно, какое именно лекарство» — кнопка тега; 38–41 — выбор запомнен.
const PILOT_STEPS={4:'Отметить',8:'Сейчас · вяло',31:'Посмотреть',37:'Отметить',38:'Препарат'}, PILOT_UNDONE=[4,7,8,9,12,13,16,37,38,44,45,48,49];
// Набор --mywords: нажатия по номерам фраз (Астамур, схема личных слов 18–19.12.2026).
const MYWORDS_STEPS={1:'Кветиапин',2:'Кветиапин',12:['Магний','>да'],14:'Нет',16:'Да'}, MYWORDS_UNDONE=[8];
// Набор --advice: просьба о совете — общая справка (план, «Да» Астамура 22.12.2026). Нажатия по номерам фраз.
const ADVICE_STEPS={1:'Шот кофе',10:'Тревога',22:'Сравнить',24:'Завести «Алкоголь»',27:'Завести «Прогулка»'};
const LINKS_STEPS=fs.existsSync(path.join(here,'links.steps.json'))?JSON.parse(fs.readFileSync(path.join(here,'links.steps.json'),'utf8')):{};
const cases=JSON.parse(fs.readFileSync(path.join(here,'cases.json'),'utf8'));
const expected=JSON.parse(fs.readFileSync(path.join(here,'expected.json'),'utf8'));
const html=read('index.html');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'happy-day-bot-'));
process.env.TZ='Etc/GMT-3';
let offset=0;
const DateBase=Date;
class DemoDate extends DateBase {
  constructor(...args){super(...(args.length?args:[DateBase.parse('2026-11-30T14:00:00+03:00')+offset]));}
  static now(){return +new DemoDate();}
}
function fromHtml(name){
  const at=html.indexOf('function '+name+'(');assert(at>=0,name);
  const line=html.slice(at,html.indexOf('\n',at)).trim();
  if(line.includes('}')&&line.split('/*')[0].split('//')[0].trim().endsWith('}'))return line;
  return html.slice(at,html.indexOf('\n}',at)+2);
}

function newRecords(current, previous){
  const remaining=previous.map(row=>JSON.stringify(row));
  return current.filter(row=>{
    const index=remaining.indexOf(JSON.stringify(row));
    if(index<0)return true;
    remaining.splice(index,1);
    return false;
  });
}

function changes(before, after){
  return {
    reply:after.reply,
    added:newRecords(after.saved,before),
    removed:newRecords(before,after.saved)
  };
}

class Element {
  constructor(tag='div',className=''){this.tag=tag;this.className=className;this.nodes=[];this.own='';this.dataset={};this.value='';this.disabled=false;}
  set textContent(v){this.own=v;this.nodes=[];}
  get textContent(){return this.own+this.nodes.map(n=>n.textContent).join('');}
  get children(){return this.nodes}
  setAttribute(k,v){(this.attrs||={})[k]=String(v)}
  getAttribute(k){return this.attrs?.[k]??null}
  get childElementCount(){return this.nodes.length}
  // Узел переходит на новое место, как на странице, а не раздваивается.
  remove(){const at=this.parent?.nodes.indexOf(this)??-1;if(at>=0)this.parent.nodes.splice(at,1);this.parent=null}
  append(...nodes){for(const n of nodes)if(n&&typeof n==='object'){n.remove();n.parent=this;}this.nodes.push(...nodes)}
  after(n){n.remove();const p=this.parent;n.parent=p;p.nodes.splice(p.nodes.indexOf(this)+1,0,n)}
  replaceChildren(...nodes){this.nodes=nodes;this.own=''}
  click(){return this.onclick?.()}
  descendants(){return this.nodes.flatMap(n=>[n,...n.descendants()]);}
  querySelectorAll(s){
    return this.descendants().filter(n=>s==='[data-choice]' ? 'choice' in n.dataset
      : s==='[type=submit]' ? n.type==='submit' : s.startsWith('.') ? n.className.split(' ').includes(s.slice(1)) : n.tag===s);
  }
  querySelector(s){return this.querySelectorAll(s)[0]??null;}
}
/* Придуманный дневник для набора --links: 180 дней до вчера, все записи заданы формулами по номеру дня, настоящих записей нет.
   Что заложено: «Тренировка» появляется на 60-й день и стоит три дня в неделю, в такие дни вечерняя «Энергия» на деление выше;
   сама «Энергия» поднимается ступенями; в дни с «Сразу в телефон» утренняя «Тревожность» на деление выше, а сама отметка
   с 90-го дня стоит вдвое реже; «Плотный завтрак» и «Сладкий завтрак» со шкалами не связаны; «Работа» идёт по будням. */
function linksDiary(isoOf){
  const N=180,days={},clamp=v=>Math.max(1,Math.min(7,v));
  const bump=i=>{const r=(i*7+3)%11;return r===0||r===5?1:r===3||r===8?-1:0;};
  const gym=i=>i>=60&&[1,3,5].includes(i%7),phone=i=>i%4===1||(i<90&&i%4===3);
  const level=i=>i<60?3:i<110?4:5;
  for(let i=0;i<N;i++){
    if(i%31===30)continue;
    const date=isoOf(new DemoDate(DemoDate.now()-(N-i)*864e5));
    const meal=k=>({energy:clamp(level(i)+bump(i+k)),focus:clamp(4+bump(i+k+1)),drive:clamp(4+bump(i+k+2)),anx:clamp(3+bump(i+k+3))});
    const cp={
      wake:{wakeup:clamp(4+bump(i)),sleepy:clamp(3+bump(i+3)),drive:clamp(4+bump(i+2)),mood:clamp(4+bump(i+4)),
        anx:clamp((i<60?4:3)+(phone(i)?1:0)+bump(i+1)),time:'08:00',tags:{}},
      am:{...meal(0),time:'10:00',tags:{}},pm:{...meal(1),time:'15:00',tags:{}},dn:{...meal(2),time:'20:00',tags:{}},
      eve:{...meal(3),energy:clamp(level(i)+(gym(i)?1:0)+bump(i+2)),time:'22:30',tags:{}}
    };
    if(i%9!==0)cp.wake.tags['Умывание']=true;
    if(phone(i))cp.wake.tags['Сразу в телефон']=true;
    if(i%5===2)cp.am.tags['Плотный завтрак']=true;
    if(i%7===6)cp.am.tags['Сладкий завтрак']=true;
    if(gym(i))cp.eve.tags['Тренировка']=true;
    const day={cp,cnt:{screen:120+30*((i*2)%5)},taps:{}};
    if(i%7<5)day.cnt.work=(i<100?360:480)+60*(((i*3)%5)-2);
    if(i%3===0)day.taps.coffee=[{t:'07:30',n:1}];
    if(i%3===1)day.taps.coffee=[{t:'09:10',n:1},{t:'16:00',n:1}];
    days[date]=day;
  }
  return days;
}
async function trial([id,phrase,profile='base',choice], sequence=null, base=0, talk=null, nightly=null){
  const dom=new Element('section','dc-screen'), thread=new Element('div','dc-thread'),form=new Element('form'),field=new Element('textarea'),send=new Element('button');
  send.type='submit';form.append(field,send);
  dom.append(thread,form,new Element('button','dc-clear'),new Element('button','dc-rules'));
  const fakeDocument={querySelector:s=>s==='#day-chat'?dom:null,getElementById:()=>null,createElement:t=>new Element(t),addEventListener(){},body:{scrollTo(){}}};   // строка «Правила бота» в настройках (chat.js, 21.12.2026) — в прогоне её нет
  const statePath=path.join(dir,id+'.records.json');
  const docs={};
  fs.writeFileSync(statePath,'{}');
  const disk={doc(name){return {all:()=>Object.entries(docs[name]||{}).map(([id,value])=>({id,value:structuredClone(value)})),
    async putMany(rows){const table=docs[name]||={};for(const r of rows){if(r.deleted)delete table[r.id];else table[r.id]=structuredClone(r.value);}fs.writeFileSync(statePath,JSON.stringify(docs));}
  };},status(){return {newer:[]};}};
  const c=vm.createContext({console,Date:DemoDate,crypto:webcrypto,document:fakeDocument,TextEncoder,TextDecoder,structuredClone,setTimeout,clearTimeout,
    DayBoot:{store:disk,account:{current:()=>({uid:'fiction-only'})}},RO:false,renderDay(){},renderAll(){},toast(){},toastLong(e){throw Error(e);}});
  c.window=c;c.globalThis=c;
  const js=s=>vm.runInContext(s,c);
  for(const script of ['shared/happy-store.js','selfcare-core.js','day-docs.js'])js(read(script));
  const data=read('day-data.js');js(data.slice(data.indexOf('var DayData=(()=>{')));
  js(html.slice(html.indexOf('var MIN_OBS='),html.indexOf('var PALETTE=')));
  for(const name of ['isoOf','todayISO','sec','scalesOf','day','nowHM','ruDate','jCap','jWord','tapTotal','pctOf','cntVal','screenTotal','durRu','cntSet','cntLogOf','cntPut','isoAdd','slSeg','slCalc','slOf'])js(fromHtml(name));
  js("var CFG={weight:null,kcal:null,prot:null},DB_DEFAULTS=JSON.stringify(DB),curDate=todayISO(),MEAL_SECS=['am','pm','dn']; const defaults=JSON.parse(JSON.stringify(DB)); DayData.load(defaults); HappyCare.init(DB,todayISO()); function saveNow(){return DayData.save(DB,CFG)}; function save(){saveNow()};");
  const wake=c.DB.sections.find(s=>s.k==='wake'),now=c.DB.selfCare.checkinSection;
  // Copy the public beta's mood scale into the synthetic profile only.
  const mood={k:'mood',t:'Настроение',c:'#FF9ECB',w:['плохо','скорее плохо','нейтрально','хорошо','отлично']};
  if(!c.DB.metrics.some(metric=>metric.k===mood.k))c.DB.metrics.push(mood);
  if(!wake.scales.includes(mood.k))wake.scales.push(mood.k);
  if(['amEnergy','amEnergyLabel','disabledMood','seed'].includes(profile))wake.scales.push('energy');
  if(['amEnergyLabel','disabledMood','seed'].includes(profile))c.DB.metrics.find(m=>m.k==='energy').w[3]='на волне';
  if(['disabledMood','absentMood','seed'].includes(profile)){for(const sect of [now,...c.DB.sections])sect.scales=sect.scales.filter(k=>k!=='mood');}
  if(profile==='absentMood')c.DB.metrics=c.DB.metrics.filter(m=>m.k!=='mood');
  if(profile==='nowMood')now.scales.push('mood');
  if(profile==='sleepyTwo')c.DB.sections.push({k:'daytime',t:'День',w:'днём',scales:['sleepy'],tags:[]});
  if(profile==='custom'){
    c.DB.metrics.push({k:'user_clarity_01',t:'Ясность',lo:-2,hi:2,w:['густой туман','дымка','ровно','просвет','кристально'],c:'#B2A9EF'});
    wake.scales.push('user_clarity_01');
  }
  // Теги из придуманного примера Amurio (day-sample.js), только для набора --tags.
  if(profile==='amurio'){
    const sample={wake:['Антидепрессант','Бессонная ночь'],pm:['Дневной сон','Психотерапия','Психиатр','Прогулка'],
      eve:['Алкоголь','Наркотики','Марафон','Расставание','Работа допоздна','Instagram']};
    for(const [key,names] of Object.entries(sample)){
      const sect=c.DB.sections.find(s=>s.k===key);
      for(const name of names){if(!c.DB.tags.includes(name))c.DB.tags.push(name);if(!sect.tags.includes(name))sect.tags.push(name);}
    }
  }
  // Вымышленные люди со своими тегами и счётчиками, только для набора --taglist (Астамур, 03.12.2026).
  const persona={
    vera:{tags:{wake:['Полить цветы','Покормить кота','Таблетка от давления','Зарядка'],eve:['Полить цветы','Звонок дочери']},times:{wake:[0,600],am:[600,720],pm:[720,780],dn:[780,800],eve:[800,1440]},taps:[{k:'drops',t:'Капли в глаза',step:1}]},
    lyova:{tags:{wake:['Кофе','Душ','Холодный душ','Без телефона']},counters:[{k:'read',t:'Чтение',max:4}]},
    // Свой счётчик и занятие из двух слов (23.12.2026): «сколько воды сегодня».
    masha:{tags:{},taps:[{k:'glass',t:'Стакан воды',step:1}],counters:[{k:'face',t:'Массаж лица',max:2}]},
    // Свои блокноты дневника (05.12.2026), набор --books.
    books:{tags:{},books:[{id:'personal',name:'Личный дневник'},{id:'dreams',name:'Сны'},{id:'thanks',name:'Благодарности'},{id:'work',name:'Работа'}]},
    // Список с незнакомой частью (Астамур «Да» 19.12.2026): придуманные теги в двух разделах.
    lena:{tags:{wake:['Умывание','Витамин D','Зарядка'],eve:['Магний','Чтение перед сном']}},
    nina:{tags:{wake:['Вода','Стакан воды','Медитация','Витамин D']},taps:[{k:'water',t:'Вода',step:1}]},
    gleb:{tags:{wake:['Лекарство','Умывание']}},   // набор --night
    // Личные слова (21.12.2026), набор --mywords: лекарства утром и вечером, сейчас вечер.
    meds:{tags:{wake:['Ламотриджин','Витамин D','Зарядка'],eve:['Кветиапин','Магний']},times:{wake:[0,600],am:[600,720],pm:[720,780],dn:[780,800],eve:[800,1440]}}
  }[profile];
  if(persona){
    for(const [key,names] of Object.entries(persona.tags)){
      const sect=c.DB.sections.find(s=>s.k===key);sect.tags=[...names];
      for(const name of names)if(!c.DB.tags.includes(name))c.DB.tags.push(name);
    }
    for(const [key,[a,b]] of Object.entries(persona.times||{})){const sect=c.DB.sections.find(s=>s.k===key);sect.a=a;sect.b=b;}
    c.DB.taps.push(...(persona.taps||[]));c.DB.counters.push(...(persona.counters||[]));
    if(persona.books){c.DB.selfCare.books=persona.books.map(b=>({...b}));c.DB.selfCare.lastDiaryBook='personal';}
  }
  // Вымышленный человек без единого названия по умолчанию (Астамур, 08.12.2026), набор --own.
  if(profile==='flora'){
    c.DB.metrics=[{k:'u101',t:'Боль в спине',built:false,c:'#FFB4A2',lo:0,hi:10},
      {k:'u102',t:'Орхидеи',built:false,c:'#7CE3C9',w:['вянут','держатся','растут','цветут']},
      {k:'u103',t:'Спокойствие',built:false,c:'#8FD0FF',w:['буря','рябь','штиль']},
      {k:'u104',t:'Силы',built:false,c:'#FFD166',w:['нет','мало','средне','много']}];
    c.DB.sections=[{k:'wake',t:'Рассвет',h:'',w:'на рассвете',scales:['u101','u103','u104'],tags:['Йога для спины','Магний']},
      {k:'s201',t:'Сад',h:'',w:'в саду',scales:['u102','u101'],tags:['Полив','Подкормка','Пересадка']},
      {k:'eve',t:'Ночь',h:'',w:'ночью',scales:['u103','u104'],tags:['Магний']}];
    c.DB.tags=['Йога для спины','Магний','Полив','Подкормка','Пересадка'];
    c.DB.selfCare.checkinSection.scales=['u101','u103'];c.DB.selfCare.checkinSection.tags=[];
    c.DB.taps=[{k:'t301',t:'Леденцы',step:1},{k:'t302',t:'Чашка матча',step:1}];
    c.DB.counters=[{k:'c401',t:'Рисование',max:4},{k:'c402',t:'Вышивка',max:4}];
  }
  // Вымышленный Олег из пилота (18.12.2026), набор --pilot: три шкалы утром, вечер без шкал, теги «Лекарство» и «Психиатр».
  if(profile==='oleg'){
    c.DB.metrics=c.DB.metrics.filter(m=>['wakeup','energy','anx'].includes(m.k));
    c.DB.sections=c.DB.sections.filter(s=>s.k==='wake'||s.k==='eve');
    for(const s of c.DB.sections){s.scales=s.k==='wake'?['wakeup','anx','energy']:[];s.tags=s.k==='wake'?['Лекарство']:['Психиатр'];s.a=s.k==='wake'?0:1020;s.b=s.k==='wake'?1020:1440;}
    c.DB.tags=['Лекарство','Психиатр'];c.DB.taps=[];c.DB.counters=[];
    c.DB.selfCare.checkinSection.scales=['energy'];c.DB.selfCare.checkinSection.tags=[];
  }
  // «Связи» (Астамур, 15.12.2026): бот берёт ответы из тех же слоёв, что и экран. Здесь то же, что отдаёт страница.
  const withLinks=html.includes('function dayLinks(');   // ПРОБА: тот же прогон на прежнем боте (DAY_QA_ROOT=…/lab-day/day-62) — без слоёв
  if(withLinks){
  js(html.slice(html.indexOf('var MEAL_GEN='),html.indexOf('\n',html.indexOf('var MEAL_GEN='))));
  for(const name of ['hasMark','markedScales','secHasScale','mealDay','mealState','mealMin','mealFeats','mealSeries','dayLinks'])js(fromHtml(name));
  for(const script of ['links-core.js','links-data.js','links-answers.js'])js(read(script));
  // «Скачать данные» под отказом в оценке и совете: окно выгрузки открывает страница (dayExportAll), здесь на его месте пустышка.
  js('function dayExportAll(){}');
  }
  if(profile==='links')c.DB.days=linksDiary(js('isoOf'));
  js('saveNow()');
  for(const script of ['shared/happy-knowledge-ru.js','shared/happy-knowledge.js','shared/happy-know.js'])if(fs.existsSync(path.join(root,script)))js(read(script));   // общая база знаний (21.12.2026)
  // Набор --live: рядом Meal и Sport с придуманными записями — вопросы о них идут в общий журнал (shared/happy-journal.js, 23.12.2026).
  if(living){
    js(read('shared/happy-journal.js'));
    disk.neighbor=()=>({all:()=>[{id:'w1',value:{start:'2026-11-27T18:40:00+03:00',end:'2026-11-27T19:30:00+03:00',duration:3000,title:'Спина'}}]});
    const eaten=(k,am,pm)=>({k,p:90,f:50,c:150,food:true,sec:{am:{food:true,t0:'08:20',k:am},pm:{food:true,t0:'13:30',k:pm}}});
    c.DB.mealLink={days:{'2026-11-29':eaten(1100,450,650),'2026-11-27':eaten(1300,500,800)},secs:[{k:'am',t:'Завтрак'},{k:'pm',t:'Обед'}]};
    js('var DayFeed={own:()=>true};function jEvents(){return []}');
  }
  /* Набор --night (28.12.2026): лента дня — настоящая, бот берёт дела из неё. Ночи придуманные, лежат в night.json. */
  if(nightly){
    const ui=read('selfcare-ui.js'),part=name=>{const at=ui.indexOf('function '+name+'(');assert(at>=0,name);const line=ui.slice(at,ui.indexOf('\n',at));return line.trimEnd().endsWith('}')?line:ui.slice(at,ui.indexOf('\n}',at)+2);};
    js(html.slice(html.indexOf("var ST={A:{t:'Бодрствование'"),html.indexOf('var ST_ORD=')));
    for(const name of ['ruPlural','durTxt','hmMin','firstSec','secStartOf','secTime','dayScales','pastOf','markM','valTxt','jCnt','mealOf','mealRecordTime','mealJournalEntries','mealExtras','woName','woSrcTxt','secTxt','slWords','jEvents'])js(fromHtml(name));
    js('var SelfCare=(()=>{const C=HappyCare,data=()=>C.init(DB,todayISO()),num=v=>String(v),activityPageEnabled=()=>false;'+['checkinDetails','checkinText','journalEvents'].map(part).join('\n')+'\nreturn {data,journalEvents,checkinTime:()=>null,checkinSection:()=>data().checkinSection}})()');
    for(const [when,name] of Object.entries(nightly.days||{}))js('day')(isoDay(when)).sleep=structuredClone(nightly.nights[name]||name);
    js('saveNow()');
  }
  for(const script of ['words','parser',...(withLinks?['links']:[]),'tags','quantity','marks','text',...fs.readdirSync(path.join(root,'day-bot')).filter(n=>/^more-.+\.js$/.test(n)).sort().map(n=>n.slice(0,-3)),'live','chat'])js(read('day-bot/'+script+'.js'));   // новые умения пачками (19.12.2026)
  // Часть ответов бот показывает через setTimeout(…, 0) («Ложусь спать, выпил кофе», вопрос о подъёме): один setImmediate мог сработать раньше, и ответ выходил пустым (29.12.2026).
  const settled=async()=>{await new Promise(r=>setImmediate(r));await new Promise(r=>setTimeout(r,0));await new Promise(r=>setImmediate(r));};
  const respond=async text=>{field.value=text;field.oninput();form.onsubmit({preventDefault(){}});await settled();};
  // Подсказки ответа — строка после облачка (21.12.2026): её кнопки — кнопки этого облачка; ушедшая строка (hidden) не считается.
  const live=b=>!b.disabled&&!b.parent?.hidden;
  const grab=()=>thread.children.filter(n=>!n.className.includes('dc-mine')&&!n.className.includes('dc-options')).map(n=>({
    text:[n.own,...n.nodes.filter(x=>x.tag==='strong').map(x=>x.textContent)].join(' / '),
    buttons:[...n.querySelectorAll('button'),...(n.dcOptions?n.dcOptions.querySelectorAll('button'):[])].filter(live).map(b=>b.textContent)}));
  const press=async(label)=>{let b=thread.querySelectorAll('button').filter(b=>b.textContent===label&&live(b)).at(-1);assert(b,label+' '+id);await b.onclick();await settled();};
  function persisted(){
    const deep=JSON.parse(fs.readFileSync(statePath,'utf8'));
    const rows=Object.fromEntries(Object.entries(deep).map(([name,box])=>[name,Object.entries(box).map(([id,value])=>({id,value}))]));
    const result=c.DayDocs.build(rows,{}).db,events=[];
    for(const [date,day] of Object.entries(result.days||{})){
      for(const [key,entry] of Object.entries(day.cp||{})){
        const name=result.sections.find(s=>s.k===key)?.t||key;
        for(const metric of result.metrics)if(Number.isFinite(entry[metric.k]))events.push([date,name,metric.t,js('jWord')(metric,entry[metric.k]),entry[metric.k]]);
        for(const item of (entry.log||[])){const m=result.metrics.find(m=>m.k===item.k);if(m)events.push([date,name,m.t,js('jWord')(m,item.v),item.v]);}
        for(const [tag,on] of Object.entries(entry.tags||{}))if(on)events.push([date,name,'Тег',tag]);
        if(entry.note)events.push([date,name,'Заметка',entry.note]);
      }
      for(const mark of day.care?.checkins||[]){
        for(const [k,v] of Object.entries(mark.metricValues||{})){const met=mark.metricDefs[k];events.push([date,'Сейчас',met.t,js('jWord')(met,v),v]);}
        for(const [tag,on] of Object.entries(mark.tags||{}))if(on)events.push([date,'Сейчас','Тег',tag]);
      }
      for(const [counter,items] of Object.entries(day.taps||{})){if(items.length)events.push([date,'Счётчики',result.taps.find(t=>t.k===counter).t,items.reduce((s,t)=>s+t.n,0)]);}
      for(const [key,minutes] of Object.entries(day.cnt||{})){if(minutes>0)events.push([date,'Счётчики',result.counters.find(t=>t.k===key).t,minutes]);}
      if(day.note)events.push([date,'День','Заметка',day.note]);
    }
    for(const e of result.selfCare?.entries||[]){events.push([e.date||e.d,'Дневник',e.text]);for(const a of e.additions||[])events.push([a.date,'Дневник · дописано',a.text]);}
    return events;
  }
  // Дни разговоров о ночи: «сегодня», «вчера», «3 дня назад».
  function isoDay(when){return js('isoOf')(new DemoDate(DemoDate.now()-(when==='сегодня'?0:when==='вчера'?1:parseInt(when))*864e5));}
  /* Набор --night (night.json): {at} — который час, {came} — ночь пришла из трекера, {reload} — страницу открыли заново, {open} — открыл чат, {say}, {to} и {press} — как в --reply.
     bot — что есть в ответе, not — чего в нём нет, night — подъём и пометка о вопросе в сохранённых данных. */
  if(nightly){
    const said=()=>thread.children.filter(n=>n.className.includes('dc-msg')&&!n.className.includes('dc-mine'));
    for(const [i,step] of talk.entries()){
      if(step.at){const [h,m]=step.at.split(':').map(Number);offset=((h-14)*60+m)*60000;}
      const where=id+' · шаг '+(i+1)+' · '+(step.say||step.press||(step.came?'пришла ночь':step.open?'открыл чат':'')),shown=new Set(step.press==='Отменить'?[]:said());
      if(step.came){for(const [when,name] of Object.entries(step.came)){const e=js('day')(isoDay(when)),was=e.sleep;e.sleep=structuredClone(nightly.nights[name]||name);js('slWords')(e,was);}js('saveNow()');continue;}
      // Страницу закрыли и открыли: дневник собран из сохранённого, чат новый и ничего не помнит (29.12.2026).
      if(step.reload){
        const kept=JSON.parse(fs.readFileSync(statePath,'utf8')),fresh=c.DayDocs.build(Object.fromEntries(Object.entries(kept).map(([name,box])=>[name,Object.entries(box).map(([id,value])=>({id,value}))])),{}).db;
        for(const k of ['days','selfCare'])c.DB[k]=JSON.parse(JSON.stringify(fresh[k]||{}));
        js('HappyCare.init(DB,todayISO())');thread.replaceChildren();js(read('day-bot/chat.js'));continue;
      }
      // Дела мимо чата: чашка на главном экране, завтрак из Meal, тренировка из Sport.
      if(step.shot||step.meal||step.sport){
        for(const [when,t] of Object.entries(step.shot||{})){const e=js('day')(isoDay(when));((e.taps||={}).coffee||=[]).push({t,n:1,id:'s'+t});}
        for(const [when,t] of Object.entries(step.meal||{}))c.DB.mealLink={days:{[isoDay(when)]:{k:300,p:10,f:10,c:40,food:true,sec:{am:{food:true,t0:t,k:300}}}},secs:[{k:'am',t:'Завтрак'}]};
        for(const [when,t] of Object.entries(step.sport||{}))js('day')(isoDay(when)).wo=[{s:t,t:'Бег',min:30}];
        js('saveNow()');continue;
      }
      if(!step.open&&!step.clear&&!step.press&&!step.say)continue;
      if(step.to){const box=thread.children.filter(n=>n.className.includes('dc-msg')&&n.textContent.includes(step.to)).at(-1);assert(box,where+': нет сообщения «'+step.to+'»');c.DayScaleChat.quote(box);}
      if(step.open){c.DayScaleChat.navigate('day-chat');await new Promise(r=>setImmediate(r));}
      if(step.clear)c.DayScaleChat.clear();
      if(step.press)await press(step.press);
      if(step.say)await respond(step.say);
      const rows=JSON.parse(fs.readFileSync(statePath,'utf8')),db=c.DayDocs.build(Object.fromEntries(Object.entries(rows).map(([name,box])=>[name,Object.entries(box).map(([id,value])=>({id,value}))])),{}).db;
      const reply=said().filter(n=>!shown.has(n)).map(n=>n.textContent),sleep=db.days[isoDay(step.day||'сегодня')]?.sleep,n=c.HappyCare.night(sleep);
      const night=(n?n.w:'нет')+(sleep?.up?' '+(sleep.up===n.w?'слова':'?'+sleep.up):'')+(sleep?.ask?' '+sleep.ask:''),pills=thread.querySelectorAll('[data-choice]').filter(live).map(b=>b.textContent);
      const saved=persisted().filter(e=>e[0]===isoDay(step.day||'сегодня')).map(e=>e.slice(1).join(' · ')).sort();
      if(process.env.DAY_BOT_DUMP){console.log(where+'\n   бот: '+JSON.stringify(reply)+'\n   ночь: '+night+'   кнопки: '+JSON.stringify(pills)+'\n   записи: '+JSON.stringify(saved));continue;}
      const all=reply.join('\n');
      for(const t of [].concat(step.bot||[]))assert(all.includes(t),where+': ждали «'+t+'», а бот: '+JSON.stringify(reply));
      for(const t of [].concat(step.not||[]))assert(!all.includes(t),where+': лишнее «'+t+'», бот: '+JSON.stringify(reply));
      if(step.night!==undefined)assert.equal(night,step.night,where+' · ночь; бот: '+JSON.stringify(reply));
      if(step.pills)assert.deepEqual(pills,step.pills,where);
      if(step.saved)assert.deepEqual(saved,[...step.saved].sort(),where);
      if(step.silent)assert.deepEqual(reply,[],where+': бот должен молчать');
      if(step.count!==undefined)assert.equal(reply.length,step.count,where+': облачков '+JSON.stringify(reply));
    }
    return;
  }
  /* Ответ на сообщение (Астамур 24.12.2026), набор --reply (reply.json). Шаг: {say} — фраза, {to} — цитата: последнее сообщение
     с этими словами, {press} — кнопка; bot — что должно быть в ответе бота (списком — по одному на облачко, все и по порядку), saved — записи после шага, pills — живые кнопки в переписке. */
  if(talk){
    for(const [i,step] of talk.entries()){
      offset+=60000;
      const where=id+' · шаг '+(i+1)+' · '+(step.say||step.press||'');
      if(step.to){
        const box=thread.children.filter(n=>n.className.includes('dc-msg')&&n.textContent.includes(step.to)).at(-1);assert(box,where+': нет сообщения «'+step.to+'»');
        c.DayScaleChat.quote(box);
      }
      const shown=grab().length;
      if(step.say)await respond(step.say);else await press(step.press);
      const reply=grab().slice(shown).map(x=>x.text), saved=persisted().map(e=>e.map(x=>x==='2026-11-30'?'сегодня':x==='2026-11-29'?'вчера':x).join(' · ')).sort();
      const pills=thread.querySelectorAll('[data-choice]').filter(live).map(b=>b.textContent);
      if(process.env.DAY_BOT_DUMP){console.log(where+(step.to?'  ⟵ «'+step.to+'»':'')+'\n   бот: '+JSON.stringify(reply)+'\n   записи: '+JSON.stringify(saved)+'\n   кнопки: '+JSON.stringify(pills));continue;}
      if(step.bot)assert(Array.isArray(step.bot)?reply.length===step.bot.length&&step.bot.every((t,n)=>reply[n].includes(t)):reply.join('\n').includes(step.bot),where+': ждали «'+step.bot+'», а бот: '+JSON.stringify(reply));
      if(step.saved)assert.deepEqual(saved,[...step.saved].sort(),where);
      if(step.pills)assert.deepEqual(pills,step.pills,where);
    }
    return;
  }
  if(sequence){
    const results=[];
    let id=base,shift=0;
    // Строка «= фраза» готовит записи и в счёт не входит. В наборах --delete, --pilot и --live записи и чат общие внутри блока, «= ~» очищает чат.
    for(const [index,line] of sequence.entries()){
      offset=index*60000+shift;
      const setup=line.startsWith('= '), input=setup?line.slice(2):line;
      if(input==='~'){c.DayScaleChat.clear();continue;}
      // «= &00:30» — дальше на часах 00:30, уже следующее число (набор --live: ночь после полуночи).
      if(setup&&input.startsWith('&')){const [h,m]=input.slice(1).split(':').map(Number);shift=((h-14)*60+m)*60000+(h<14?864e5:0);continue;}
      // «= !Кнопка» — нажать кнопку в подготовке (набор --scales: сначала создать шкалу).
      if(setup&&input.startsWith('!')){await press(input.slice(1));continue;}
      // «= +Утро: Пропустил лекарство» — добавить тег в раздел (набор --pilot: свой тег пропуска, Астамур 19.12.2026).
      if(setup&&input.startsWith('+')){const [title,name]=input.slice(1).split(': ');const sect=c.DB.sections.find(s=>s.t===title);sect.tags.push(name);if(!c.DB.tags.includes(name))c.DB.tags.push(name);js('saveNow()');continue;}
      // «= @am» — чат открыт из раздела am сегодня, «= @am вчера» — за вчера, «= @сейчас» — из «Сейчас», «= @-» — с главной.
      if(input.startsWith('@')){
        const [key,when]=input.slice(1).split(' ');
        const date=js('todayISO()');
        const iso=when==='вчера'?js('isoOf')(new DemoDate(DemoDate.now()-864e5)):date;
        c.DayScaleChat.from(key==='-'?null:{date:iso,key:key==='сейчас'?null:key});
        continue;
      }
      if(!deleting&&!listing&&!pilot&&!fixing&&!living)c.DayScaleChat.clear();
      const before=persisted(), snapshot=JSON.stringify(docs);
      const shown=grab().length;
      await respond(input);
      const first={reply:grab().slice(shown),saved:persisted(),wrote:snapshot!==JSON.stringify(docs)};
      if(setup)continue;
      id++;
      const result={...changes(before,first),wrote:first.wrote};
      // Шкала, которой нет в разделе (Астамур, 03.12.2026): «Добавить в раздел».
      const create=name=>['Да, шкалу с делениями','Оставить «'+name+'»','0–5','Оставить цифры','Только в «Утро»'];
      // Поменять настройки, шаг 1 (Астамур, 04.12.2026).
      const options=living?{}:advising?ADVICE_STEPS:mywords?MYWORDS_STEPS:pilot?PILOT_STEPS:linking?LINKS_STEPS:wishing?{1:'Шкала',4:'Создать «Стаканы воды»',6:'Создать «Массаж лица»',7:'Создать «Витамины»',11:'Нажать'}:newc?{}:own?{5:['Другой раздел','Ночь']}:small?{1:'В дневник',2:'Не надо'}:appinfo?{}:fixing?{9:'собран',10:'рассеян',17:'Исправить',18:'Отметить'}:forms?{}:asking?{}:dayask?{13:'Подъём',14:'Подъём'}:greet?{1:'бодро',5:'нет сил'}:gone?{1:'Убрать с экрана',3:'Убрать с экрана',7:'Удалить с историей',8:'Не надо',10:'Утро',13:'Удалить с историей',14:['Сонливость','Убрать с экрана'],15:['Сонливость','Утро'],20:'Сонливость'}:books?{9:'Завести «Путешествия»'}:wipe?{1:'Удалить всё',2:'Удалить всё',3:'Удалить всё',4:'Удалить всё',5:'Удалить всё',6:'Удалить',7:'Удалить',8:'Удалить',10:'Не надо'}:offt?{}:clock?{10:'Работа 09:00–17:00'}:intro?{1:'хорошо',2:'плохо',3:'бодро',4:'нейтрально',5:'Умывание',6:['Другой раздел','Вечер','Тренировка'],7:'Энергия',8:'Теги',9:'В дневник',10:'Энергия',15:'средне',16:'отлично',18:['бодро','Хватит'],19:['>ну такое']}:apps?{8:'В заметку дня'}:counting?{1:'Создать «Медитация»',2:'Создать «Чтение»',3:'Создать «Чтение»',5:'Создать «Чтение»',8:'>перерывы',9:'Создать «Сигареты»',14:'>до 13',15:'>с 9',17:'>с 9',19:'Создать «Чай»'}:summary?{12:'Сонливость'}:setting?{4:['>бодрость'],5:'Не надо',7:'Убрать из «Утро»',8:'Удалить отметку',18:'Энергия',19:['бодро','>норм'],20:'Вернуть'}:scaling?{1:'Добавить в «Утро»',3:'Добавить в «Утро»',11:'Добавить в «Утро»',13:create('Головная боль'),14:create('Тошнота'),15:['Да, шкалу с делениями','>мигрень','>от середины','>оставь цифры','Только в «Утро»'],16:['Да, шкалу с делениями','Оставить «Слабость»','1–5','>не чувствую, немного, средне, сильно, очень сильно','Только в «Обед»'],17:'В заметку дня',18:'Не надо',20:['Да, просто отметку','Оставить «Медитация»'],26:['>ну не знаю','>шкалой','Оставить «Тяжесть»','>с единицы до десяти','>цифры','>везде'],37:['0–5','Оставить цифры'],38:['Оставить цифры'],40:['0–10','>нет, пять'],41:['0–10','Назад'],42:['0–10','>добавь шкалу сон'],43:['0–10','Оставить цифры','>назад']}:listing?{44:'Полить цветы',45:'Другой раздел'}:homing?{}:helping?{10:'В дневник'}:deleting?{3:'Вечер → Тревожность · сильно',5:'Обед · бодро'}:editing?{1:'Не надо',10:'Сейчас · вяло',21:'Отметить'}:otherDays?{2:['Другой раздел','Обед'],12:'29 ноября'}:tagSet?{}:timed?{11:'Создать «Медитация»',12:'Создать «Чтение»'}:notes?{11:'В «Личный дневник»',12:'Да'}:{22:'Записать',25:'отлично',35:'Да'};
      const undone=living?LIVE_UNDONE:advising?[]:mywords?MYWORDS_UNDONE:pilot?PILOT_UNDONE:linking?[]:wishing?[]:newc?[]:own?[1,2,3,4,5,6,7,8,9,11,12,13,15,18,19]:small?[1,9,10,11,12]:appinfo?[12]:fixing?[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,21,22,24,25,27,30,31,32,33,34,35,36]:forms?[2,3,4,5,6,7,8,9,10,11,12,13]:dayask?[]:asking?[]:greet?[1]:gone?[1,3,5,7,10,13,14,15,20,24]:books?[1,9,10,13,14]:wipe?[1,2,3,4,5,6,7,8]:offt?[]:clock?[1,2,3,4,5,6,7,8,10,11]:intro?[1,2,3,4,5,6]:apps?[8,13,14]:counting?[1,2,3,4,5,6,7,8,9,10,13,14,15,16,17,18]:summary?[]:setting?[1,2,3,4,6,7,8,9,13,14,15,16,17,18,19,20]:scaling?[1,6,7,12,14,16,17,19,20,22]:listing?[]:homing?[1,2]:helping?[10,21,29]:deleting?[1,2,3,4,5,6,8,9,10,11,12]:editing?[3,12,18,20]:otherDays?[9,10]:tagSet?[13]:timed?[5,9,10,13,14]:notes?[1,6,8,10,11,12,13,16,17]:[50];
      // Ответ текстом на вопрос бота: «Хочу записать в дневник» → следующее сообщение.
      const typed=notes?{13:'Сходил в бассейн'}:{};
      if(typed[id]){
        await respond(typed[id]);
        result.then=changes(first.saved,{reply:grab().at(-1),saved:persisted()});
      }
      const choice=options[id];
      if(choice){
        // Несколько шагов подряд; «>текст» — ответ текстом.
        const pressedAt=grab().length;
        for(const step of [].concat(choice)){if(step.startsWith('>'))await respond(step.slice(1));else await press(step);}
        result.then=changes(first.saved,{reply:grab().at(-1),saved:persisted()});
        // «Что ещё отметим?» (Астамур, 07.12.2026): вопрос идёт следом за ответом о записи — показываем оба.
        const after=grab().slice(pressedAt),last=after.at(-1);
        if(after.length>1&&/Что ещё отметим\?|^Ещё\?$/u.test(last?.text||'')){result.then.reply=after.at(-2);result.then.more=last;}
      }
      if(undone.includes(id)){
        await press('Отменить');
        // Отмена возвращает те же записи; тег после возврата может встать в конец списка раздела.
        const sorted=rows=>rows.map(r=>JSON.stringify(r)).sort();
        if(process.env.DAY_BOT_DUMP)result.undoReply=grab().at(-1);else assert.deepEqual(sorted(persisted()),sorted(before),'отмена · '+input);
        result.undoRestored=true;
      }
      if(process.env.DAY_BOT_DUMP){(globalThis.dump||={})[id]=result;}
      else assert.deepEqual(result,expected[setName][id],id+' · '+input);
      results.push(id);
    }
    return results;
  }
  if(profile==='seed'){
    await respond('После завтрака энергия нет сил');
    assert.equal(persisted()[0]?.[3],'нет сил');
    thread.replaceChildren();
  }
  const before=persisted();
  assert.equal(before.length,profile==='seed'?1:0);
  await respond(phrase);
  const first={reply:grab(),saved:persisted()};
  const result={id,phrase,profile,before,first};
  if(choice){for(const label of [].concat(choice))await press(label);result.choice=choice;result.then={reply:grab().at(-1),saved:persisted()};}
  if(thread.querySelectorAll('button').some(b=>b.textContent==='Отменить'&&live(b))){
    while(thread.querySelectorAll('button').some(b=>b.textContent==='Отменить'&&live(b)))await press('Отменить');result.undo={reply:grab().at(-1),saved:persisted()};
    assert.deepEqual(result.undo.saved,before);
  }
  return result;
}
try{
  if(process.argv.includes('--reply')){
    const talks=JSON.parse(fs.readFileSync(path.join(here,'reply.json'),'utf8'));
    for(const [name,{who,talk}] of Object.entries(talks)){offset=0;await trial([name,null,who||'base'],null,0,talk);}
    if(!process.env.DAY_BOT_DUMP)console.log(`Ответ на сообщение: ${Object.keys(talks).length} разговоров`);
  }else if(process.argv.includes('--night')){
    const {nights,talks,...lists}=JSON.parse(fs.readFileSync(path.join(here,'night.json'),'utf8')),only=process.argv[process.argv.indexOf('--night')+1];
    // answers — ответы на вопрос бота, says — поправки без вопроса, quiet — ночь не трогаем: [фраза, ночь после неё, ещё проверки].
    for(const [set,{days,first,list}] of Object.entries(lists))for(const [say,night,more] of list)talks[set+' «'+say+'»']={days,talk:[...first,{say,night,...more}]};
    const bad=[];let steps=0;
    for(const [name,{days,talk}] of Object.entries(talks)){
      if(only&&!name.includes(only))continue;
      offset=(10*60+5-14*60)*60000;steps+=talk.length;
      try{await trial([name.replaceAll('/','-'),null,'gleb'],null,0,talk,{nights,days});}catch(e){if(e.code!=='ERR_ASSERTION')throw e;bad.push(e.message);}
    }
    assert(!bad.length,'не сошлось '+bad.length+'\n'+bad.join('\n'));
    if(!process.env.DAY_BOT_DUMP)console.log(`Записи раньше конца сна: ${Object.keys(talks).length} разговоров, ${steps} шагов`);
  }else if(sequential){
    const phrases=fs.readFileSync(path.join(here,setName+'.txt'),'utf8').trimEnd().split('\n').filter(line=>!line.startsWith('= '));
    const lines=fs.readFileSync(path.join(here,setName+'.txt'),'utf8').trimEnd().split('\n');
    let ids=[];
    if(listing||mywords){
      // «= #vera» — новый вымышленный человек: свой аккаунт и свой чат до следующего «= #…».
      let block=null,who=null;
      const flush=async()=>{if(block)ids.push(...await trial([setName+ids.length,null,who],block,ids.length));};
      for(const line of lines){if(line.startsWith('= #')){await flush();who=line.slice(3);block=[];}else block.push(line);}
      await flush();
    }else if(living||advising||pilot||linking||wishing||newc||own||small||appinfo||fixing||forms||dayask||asking||greet||gone||books||wipe||offt||clock||intro||apps||counting||summary||setting||scaling||deleting||helping){
      // Каждый блок «= …» + фраза — свой чистый аккаунт и свой чат.
      let block=[];
      for(const line of lines){block.push(line);if(!line.startsWith('= ')){ids.push(...await trial([setName+ids.length,null,pilot?'oleg':linking||advising?'links':books?'books':own?'flora':'base'],block,ids.length));block=[];}}
    }else ids=await trial([setName,null,tagSet?'amurio':'base'],lines);
    if(process.env.DAY_BOT_DUMP)fs.writeFileSync(process.env.DAY_BOT_DUMP,JSON.stringify(globalThis.dump,null,1));
    else assert.deepEqual(ids.map(String),Object.keys(expected[setName]));
    console.log(`${living?'Живая речь':advising?'Справка вместо отказа':mywords?'Личные слова':pilot?'Пилот Олега':linking?'Вопросы о «Связях»':wishing?'Хочу отмечать':newc?'Новичок':own?'Свои названия':small?'Мелочи':appinfo?'Функции Day вне бота':fixing?'Поправки и перенос':forms?'Формы подписей':dayask?'Вопрос о дне':asking?'Ответ на заданный вопрос':greet?'Приветствие':gone?'Удалить шкалу совсем':books?'Свой блокнот':wipe?'Удалить всё за день':offt?'Не по теме':clock?'Время занятия':intro?'Вводные фразы':apps?'Это в Meal / Sport':counting?'Новый счётчик':summary?'Сводка за период':setting?'Поменять настройки':scaling?'Шкалы нет в разделе':listing?'Теги списком, вымышленные люди':homing?'Раздел, из которого открыт чат':helping?'Помощь при «плохо»':deleting?'Удалить и перенести':editing?'Поправки записей':otherDays?'Другой день':tagSet?'Теги':timed?'Счётчики и время':notes?'Дневник и заметки':'Фразы Астамура'}: ${ids.length} из ${phrases.length}`);
  }else{
    assert.deepEqual(cases.map(([id])=>id),Object.keys(expected.isolated));
    let original=0,dictation=0;
    for(const scenario of cases){
      const {id,phrase,first,then,undo}=await trial(scenario);
      const actual={first};
      if(then)actual.then=then;
      if(undo)actual.undo=undo;
      if(process.env.DAY_BOT_DUMP){(globalThis.dump||={})[id]=actual;continue;}
      assert.deepEqual(actual,expected.isolated[id],id+' · '+phrase);
      if(id.startsWith('D'))dictation++;
      else original++;
    }
    if(process.env.DAY_BOT_DUMP)fs.writeFileSync(process.env.DAY_BOT_DUMP,JSON.stringify(globalThis.dump,null,1));
    console.log(`Основной набор: ${original} из 57\nДиктовка и разделы: ${dictation} из 6`);
  }
}finally{
  fs.rmSync(dir,{recursive:true,force:true});
}
