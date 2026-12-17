'use strict';
const $=sel=>document.querySelector(sel);
const branch='day-personas', repository='astamurberlin-rgb/happyamurio', folder='docs/day-personas';
const gh='https://github.com/'+repository+'/', rawRoot='https://raw.githubusercontent.com/'+repository+'/';
const snapshot=JSON.parse($('#embedded').textContent);
const $people=$('#people'), $content=$('#content'), $status=$('#status'), $filter=$('#filter'), $query=$('#query');
const tabs={story:'История',apps:'Связи',talk:'Фразы',profile:'Анкета'};
const icon=(path,cl='')=>'<svg class="'+cl+'" aria-hidden="true" viewBox="0 0 24 24">'+path+'</svg>';
const copyIcon=icon('<rect x="8" y="8" width="13" height="13" rx="3"/><path d="M15 5V4a2 2 0 0 0-2-2H5a3 3 0 0 0-3 3v8a2 2 0 0 0 2 2h1"/>','copy');
const down=icon('<path d="m6 9 6 6 6-6"/>');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const idOK=s=>typeof s==='string' && /^\d{2,3}-[a-z0-9-]+$/.test(s);
const normalize=s=>s.toLocaleLowerCase('ru-RU').replaceAll('ё','е').trim();
const unit=(n,w)=> n+' '+w[n%100>=11&&n%100<=14?2:n%10===1?0:n%10>1&&n%10<5?1:2];
const years=n=>unit(n,['год','года','лет']);
const scaled=p=>p.height+' см · '+String(p.weight).replace('.',',')+' кг';
const links=p=>Object.keys(p.apps);
const number=p=>'№ '+Number(p.id.split('-')[0]);
const group=p=>links(p).length===3?'three':p.apps.Meal?'meal':p.apps.Sport?'sport':'day';
const allow=(p,f)=>f==='any'||group(p)===f||(f==='kcal'&&p.calories!=='Не считает')||(f==='body'&&p.weighs);
const names={three:'Day, Meal и Sport',meal:'Day и Meal',sport:'Day и Sport',day:'Только Day'};
const filename=p=>folder+'/profiles/'+p.id+'.json';
const github=p=>gh+'edit/'+branch+'/'+filename(p);
const badge=a=>'<span class="badge '+a.toLowerCase()+'">'+a+'</span>';
const chips=p=>links(p).map(badge).join('');
const countPhrases=p=>p.phrases.length+p.questions.length;
const headline=p=>esc(p.name)+' · '+years(p.age);
const renderText=(h,t)=>'<div class="group"><h3>'+esc(h)+'</h3><p>'+esc(t)+'</p></div>';
const minor=(h,t)=>'<details><summary>'+esc(h)+down+'</summary>'+t+'</details>';
const flag=t=>'<div class="flag">'+esc(t)+'</div>';
const bodyText=p=>p.scales.map(s=>'<p>'+esc(s)+'</p>').join('');

const brief='Десять взрослых персонажей Amurio. Серия квадратных портретов по грудь в лёгком развороте. Естественные пропорции и живая мимика. Спокойный однотонный фон, без предметов и надписей. По стилю ориентируйся на Лейлу и Марту из Amurio Sport. Их рисовать заново не нужно. Каждый портрет сохрани отдельно под указанным именем.';
let people=[], current=null, filterList=[], source='', view='story', timer, draftKind='questions', busy=false;
const drafts=new Map();
function portraitUrl(p){
  if(!p.portrait)return '';
  if(snapshot)return snapshot.photos[p.id]||'';
  return source+'portraits/'+encodeURIComponent(p.portrait);
}
function avatar(p,big=false){
  const initials=p.name.split(' ').slice(0,2).map(w=>w.at(0)).join('');
  const tone=['--happy-accent','--happy-accent-ink','--happy-carbs','--happy-price-ink','--happy-success','--happy-protein'][Number(p.id.slice(0,2))%6];
  const src=portraitUrl(p);
  return '<span aria-hidden="true" class="avatar'+(big?' large':'')+'" style="--tone:var('+tone+')">'+esc(initials)+(src?'<img alt="" data-key="'+p.id+'" src="'+esc(src)+'" referrerpolicy="no-referrer">':'')+'</span>';
}
document.addEventListener('error',event=>{
  const im=event.target;if(im.tagName!=='IMG'||!im.dataset.key)return;
  const p=people.find(p=>p.id===im.dataset.key);
  if(p&&source&&!im.dataset.local&&!snapshot){im.dataset.local='1';im.src='portraits/'+encodeURIComponent(p.portrait)}
  else im.remove();
},true);
function list(){
  const words=normalize($query.value).split(/\s+/);
  filterList=people.filter(p=>allow(p,$filter.value)&&words.every(w=>normalize(JSON.stringify(p)+' '+scaled(p)+' '+years(p.age)).includes(w)));
  $('#total').textContent=filterList.length+' из '+people.length;
  $people.innerHTML=filterList.map(p=>'<a class="person" href="#'+p.id+'"'+(!['#all','#apps','#portraits'].includes(location.hash)&&current===p?' aria-current="page"':'')+'>'+avatar(p)+'<div><strong>'+esc(p.name)+'</strong><small>'+esc(p.topic)+'</small></div></a>').join('')||'<div class="empty">Ничего не найдено.<br><button class="text" data-do="clear">Сбросить фильтры</button></div>';
}
function story(p){
  return '<div class="intro">'+flag('Что хочет изменить')+'<blockquote class="quote">«'+esc(p.goal)+'»</blockquote><p>'+esc(p.change)+'</p></div>'+
    '<div class="group"><h3>Как ведёт дневник</h3><p>'+esc(p.habit)+'</p><p>'+esc(p.detail)+'</p></div>'+
    renderText('Что уже записано',p.history)+
    '<div class="group"><h3>Эпизоды для проверки</h3><ol class="history">'+p.events.map(([date,t])=>'<li class="item"><span class="type">'+esc(date)+'</span><span>'+esc(t)+'</span></li>').join('')+'</ol></div>'+
    '<div class="note">'+flag('Как спрашивает')+'<p>«'+esc(p.voice)+'»</p></div>'+(p.origin==='Sport'?'<p class="fine">'+(p.id==='11-leyla'?'Для проверки предложены возраст, рост и вес Лейлы.':'Возраст Марты взят из Sport. Рост и вес предложены для проверки.')+'</p>':'');
}
function appInfo(p){
  return '<div class="group"><h3>Где что записывает</h3><div>'+links(p).map(a=>'<div class="appinfo">'+badge(a)+'<p>'+esc(p.apps[a])+'</p></div>').join('')+'</div></div>'+
    renderText('Вес и замеры',p.measures)+'<div class="note">'+renderText('Что проверить',p.check)+'</div>'+
    '<div class="group"><h3>Вопросы к приложениям</h3>'+questions(p.questions)+'</div>';
}
function questions(rows){
  return '<ol class="phrases">'+rows.map(([app,t])=>'<li class="item row">'+(app?badge(app):'')+'<span class="sentence">'+esc(t)+'</span><button type="button" class="icon" data-do="copy" aria-label="Скопировать реплику">'+copyIcon+'</button></li>').join('')+'</ol>';
}
function talk(p){
  let original=p.phrases.map(t=>['',t]);
  if(p.id==='10-pavel'){
    original[1][1]='Ещё одну';original[8][1]=original[8][1].split(' (')[0];
  }
  const note=p.id==='10-pavel'?'<div class="fine">У второй реплики есть вариант для другого дня «Сегодня было 6». В девятой у марки нет данных о миллиграммах. При копировании берётся только речь Павла.</div>':'';
  return '<div class="group"><h3>Дополнительные вопросы · '+p.questions.length+'</h3>'+questions(p.questions)+'</div><div class="group"><h3>'+(p.origin==='Sport'?'Первые фразы для Day':'Из исходного документа')+' · '+original.length+'</h3>'+note+questions(original)+'</div>';
}
function profile(p){
  const fromSport=p.origin==='Sport';
  const origin=fromSport?'Героиня из Amurio Sport. Портрет, занятие и внешность взяты из ростового листа'+(p.id==='12-marta'?', возраст 64 года тоже указан в листе. Для теста предложены дата рождения, рост, вес и история.':'. Возраст, дата рождения, рост, вес и история предложены для теста.'):'Анкета, исходная история и десять реплик взяты из материала Claude. Внешность, дополнительные эпизоды и вопросы предложены для теста.';
  return '<div class="group"><h3>Профиль</h3><p>'+esc([p.birth,p.gender,p.language,p.units].join(' · '))+'</p><p>'+esc(p.direction)+'. '+esc(p.otherGoals)+'</p><p class="fine">'+origin+'</p></div>'+
    renderText('Внешность',p.appearance)+'<div class="group"><h3>Шкалы</h3>'+bodyText(p)+'</div>'+
    renderText('Отметки',p.marks.join(' · ')||'Нет')+renderText('Счётчики',p.counters.join(' · ')||'Нет')+
    '<div class="fine">Разделы дня — Утро, Завтрак, Обед, Ужин, Вечер. У каждой шкалы пять делений. Сон '+(p.id==='12-marta'?'и лёгкость в ногах — в «Утре», энергия':'— в «Утре», остальные шкалы')+' — в «Вечере».</div>';
}
function renderPerson(p){
  const heading='<div class="base">'+avatar(p,true)+'<div><div class="cardtitle"><h2 class="name">'+esc(p.name)+'</h2><small>'+number(p)+'</small></div><p class="fine">'+esc(p.topic)+'</p><div class="meta"><small>'+years(p.age)+' · '+scaled(p)+'</small>'+chips(p)+'</div></div></div>';
  const nav='<nav class="switch" aria-label="Профиль">'+Object.entries(tabs).map(([k,t])=>'<a href="#'+p.id+'/'+k+'"'+(view===k?' aria-current="page"':'')+'>'+t+(k==='talk'?'<span class="qty">'+countPhrases(p)+'</span>':'')+'</a>').join('')+'</nav>';
  return '<article>'+heading+nav+'<section>'+({story,apps:appInfo,talk,profile}[view])(p)+'</section><div class="links"><button class="primary" data-do="add">Дополнить</button><button class="text" data-do="link">Ссылка на профиль</button></div></article>';
}
function guide(){
  return '<article class="sheet"><div class="group"><h2>Как связаны дневники</h2><p>У каждого героя один аккаунт. Примеры показывают, как он ведёт записи и о чём может спросить. Возможности ботов проверяем отдельно.</p></div>'+
    '<div class="guide">'+minor('Что могут видеть приложения','<div class="group">'+
      renderText('Вес и обхваты','У трёх приложений общие замеры. Один и тот же вес за дату не вводят по три раза.')+
      renderText('Питание','Meal показывает Day и Sport сводку о еде. В Day есть время и калории приёмов, в Sport — итог съеденного. Общий счётчик порций настраивается в Meal.')+
      renderText('Занятия','Sport хранит план и выполненные занятия отдельно. Day видит их сводки. В Meal учитываются данные о тренировках. Если расход неизвестен, у него нет числового значения.')+
      renderText('Переключатели','Связь настраивается для каждой пары отдельно. При отключении прежние события остаются, новые временно не видны соседу. При повторном подключении события за этот период снова доступны.')+
      renderText('Границы сравнения','Заметки и шкалы из Day не становятся дневником Meal или Sport. В «Связях» Day ручная отметка отличается от сводки Sport. По датам можно заметить совпадение, но причину оно не доказывает.')+'</div>')+'</div>'+
    Object.entries(names).map(([cat,label])=>{
      const items=people.filter(p=>group(p)===cat);
      return '<div class="group"><h3 class="accent">'+label+' · '+items.length+'</h3><div>'+items.map(p=>'<a class="case" href="#'+p.id+'/apps">'+avatar(p)+'<div class="info"><div class="cardtitle"><strong>'+esc(p.name)+'</strong><small>'+esc(p.calories==='Не считает'?'Калории не считает':p.calories==='Считает выборочно'?'Калории выборочно':'Калории регулярно')+(p.weighs?' · Ведёт замеры':'')+'</small></div><p>'+esc(p.check)+'</p></div></a>').join('')+'</div></div>';
    }).join('')+'</article>';
}
function handout(p){return number(p)+' · '+p.name+' · '+years(p.age)+' · '+scaled(p)+'\n'+p.appearance+'\n'+p.id+'.png'}
function portraits(){
  const group=people.filter(p=>p.origin==='Claude'), ready=people.filter(p=>p.origin==='Sport');
  const show=p=>'<a href="#'+p.id+'/profile" class="case">'+avatar(p,true)+'<div class="info"><strong>'+headline(p)+'</strong><p class="fine">'+scaled(p)+' · '+p.id+'.png</p><p>'+esc(p.appearance)+'</p></div></a>';
  return '<article class="sheet"><div class="group"><h2>Задание для портретов</h2><p>'+esc(brief)+'</p></div><div class="tools"><button class="primary" data-do="brief">Скопировать описания</button><button class="text" data-do="briefFile">Скачать TXT</button></div><div class="group"><h3>Образцы из Sport</h3><div>'+ready.map(show).join('')+'</div></div><div class="group"><h3>Герои из Day</h3><div>'+group.map(show).join('')+'</div></div></article>';
}
function route(){
  if(!people.length)return;
  let [id,tab]=location.hash.slice(1).split('/');
  const special=['all','apps','portraits'].includes(id);
  current=people.find(p=>p.id===id)||people.find(p=>p.id==='11-leyla')||people[0];
  view=special?id:Object.hasOwn(tabs,tab)?tab:'story';
  $('#rail').classList.toggle('shown',view==='all');
  for(const a of document.querySelectorAll('.top a')){if(special&&a.hash==='#'+id)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}
  $('#toList').textContent='Все '+people.length;
  document.title=(special?'Персонажи':current.name)+' · Amurio';
  list();
  if(view==='all')view='story';
  $content.innerHTML=id==='apps'?guide():id==='portraits'?portraits():renderPerson(current);
  if(id==='all')view='all';
  const node=$people.querySelector('[aria-current]');
  if(!special&&node)$people.scrollTop=Math.max(0,node.offsetTop-$people.offsetTop-$people.clientHeight/2);
  window.scrollTo(0,0);
}

function notify(t){
  const toast=$('#toast');toast.textContent=t;toast.hidden=false;clearTimeout(timer);
  timer=setTimeout(()=>{toast.hidden=true},3300);
}
async function copy(text,note){
  try{await navigator.clipboard.writeText(text);notify(note||'Скопировано')}
  catch{const m=$('#manual');$('#clip').value=text;m.showModal();$('#clip').select()}
}
function saveAs(name,text,type){
  const href=URL.createObjectURL(new Blob([text],{type:type+';charset=utf-8'}));
  const a=document.createElement('a');a.href=href;a.download=name;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(href),12000);
}
function draftKey(){return current.id+'/'+draftKind}
function remember(){
  if(!current)return;
  drafts.set(draftKey(),[$('#entry').value,$('#when').value,$('#target').value]);
}
function mode(kind){
  draftKind=kind;
  const isEvent=kind==='events';
  $('#askLabel').hidden=isEvent;$('#dateLabel').hidden=!isEvent;$('#when').required=isEvent;
  $('#description').textContent=isEvent?'Что произошло':'Вопрос своими словами';
  const [value,date,target]=drafts.get(draftKey())||['','','Day'];
  $('#entry').value=value;$('#when').value=date;$('#target').value=target;
  for(const a of document.querySelectorAll('[data-kind]'))a.setAttribute('aria-pressed',String(a.dataset.kind===kind));
}
function openEditor(){
  $('#target').innerHTML=links(current).map(app=>'<option>'+app+'</option>').join('');
  $('#editFile').href=github(current);
  $('#aboutDraft').textContent=current.name+' · '+current.topic;
  mode(view==='story'?'events':'questions');
  $('#edit').showModal();
}
$('#draft').addEventListener('input',remember);
$('#draft').addEventListener('submit',e=>{
  e.preventDefault();const isEvent=draftKind==='events', text=$('#entry').value.trim(), label=(isEvent?$('#when'):$('#target')).value.trim();
  if(!text||!label){(!label?$('#when'):$('#entry')).focus();return}
  const bundle='Amurio · '+current.name+'\nВ репозитории '+repository+' возьми актуальную ветку '+branch+'. В файле '+filename(current)+' добавь в конец '+draftKind+' эту запись, если её ещё нет. Сохрани остальные данные и отправь в ту же ветку, без переноса в main.\n'+JSON.stringify([label,text]);
  $('#edit').close();copy(bundle,'Скопировано для чата. В GitHub пока не записано.');
});
document.addEventListener('click',e=>{
  const a=e.target.closest('button');if(!a)return;
  if(a.dataset.kind){mode(a.dataset.kind);return}
  const action=a.dataset.do;
  if(action==='copy')copy(a.closest('.row').querySelector('.sentence').textContent,'Реплика скопирована');
  if(action==='link')copy((snapshot?'https://amurio-day-people.amuramore.chatgpt.site/':location.href.split('#')[0])+'#'+current.id+'/'+(view==='all'?'story':view),'Ссылка скопирована');
  if(action==='clear'){$filter.value='any';$query.value='';list();$query.focus()}
  if(action==='add')openEditor();
  if(action==='dismiss')a.closest('dialog').close();
  if(action==='brief'||action==='briefFile'){
    const text=brief+'\n\n'+people.filter(p=>p.origin==='Claude').map(handout).join('\n\n');
    if(action==='brief')copy(text,'Описания скопированы');else saveAs('Amurio-portraits.txt',text,'text/plain');
  }
});
async function getJSON(url,signal){
  const resp=await fetch(url,{credentials:'same-origin',referrerPolicy:'no-referrer',cache:'no-store',signal});
  if(!resp.ok)throw Error('HTTP '+resp.status);return resp.json();
}
function valid(p,id){
  if(!p||p.id!==id||!idOK(id)||!p.name||!p.apps?.Day||Object.keys(p.apps).some(a=>!['Day','Meal','Sport'].includes(a)))throw Error('profile');
  if(!Number.isFinite(p.age)||!Number.isFinite(p.height)||!Number.isFinite(p.weight))throw Error('measurements');
  if(![p.phrases,p.events,p.questions,p.scales,p.marks,p.counters].every(Array.isArray)||p.phrases.some(t=>typeof t!=='string'))throw Error('fields');
  if([...p.events,...p.questions].some(t=>!Array.isArray(t)||t.length!==2||t.some(s=>typeof s!=='string'))||p.questions.some(t=>!Object.hasOwn(p.apps,t[0])))throw Error('row');
  if(p.portrait&&!/^[a-z0-9._-]+\.(png|webp|jpe?g)$/i.test(p.portrait))throw Error('portrait');
  return p;
}
async function collect(from,signal){
  const ids=await getJSON(from+'people.json',signal);
  if(!Array.isArray(ids)||!ids.length||ids.length>120||ids.some(id=>!idOK(id))||new Set(ids).size!==ids.length)throw Error('roster');
  return Promise.all(ids.map(async id=>valid(await getJSON(from+'profiles/'+id+'.json',signal),id)));
}
function setPeople(data,from,info){
  people=data;source=from;
  $status.textContent=info+' · '+unit(people.reduce((n,p)=>n+countPhrases(p),0),['реплика','реплики','реплик']);
  $('#download').disabled=false;route();
}
async function load(){
  if(snapshot){setPeople(snapshot.people,'','Версия для чтения без сети');$('#refresh').hidden=true;$('#download').hidden=true;return}
  if(busy)return;busy=true;$('#refresh').disabled=true;
  const controller=new AbortController(), timeout=setTimeout(()=>controller.abort(),8200);
  let data=null;
  if(!people.length && location.protocol!=='file:'){
    try{data=await collect('',controller.signal);setPeople(data,'','Копия документа')}catch{}
  }
  $status.textContent='Проверяю обновления в GitHub…';
  try{
    // Фиксируем одну версию на все файлы, в том числе портреты.
    const ref=await getJSON('https://api.github.com/repos/'+repository+'/git/ref/heads/'+branch,controller.signal);
    if(!/^[a-f0-9]{40}$/.test(ref?.object?.sha))throw Error('ref');
    const from=rawRoot+ref.object.sha+'/'+folder+'/';
    const remote=await collect(from,controller.signal);
    const same=JSON.stringify(remote)===JSON.stringify(people);
    if(same){source=from;$status.textContent='GitHub · '+unit(people.reduce((n,p)=>n+countPhrases(p),0),['реплика','реплики','реплик']);document.querySelectorAll('img[data-key]').forEach(el=>{const p=people.find(x=>x.id===el.dataset.key);if(p)el.src=portraitUrl(p)})}
    else setPeople(remote,from,'GitHub');
  }catch{
    try{
      const from=rawRoot+branch+'/'+folder+'/';
      const remote=await collect(from,controller.signal);
      setPeople(remote,from,'GitHub');
    }catch{
      if(people.length)$status.textContent='Показана копия. GitHub не обновился.';
      else{$content.innerHTML='<article><h2>Не удалось открыть профили</h2><p>Проверь подключение и нажми «Обновить».</p></article>';$status.textContent='Данные недоступны'}
    }
  }finally{clearTimeout(timeout);busy=false;$('#refresh').disabled=false}
}
async function asDataURL(url){
  const resp=await fetch(url,{credentials:'same-origin',referrerPolicy:'no-referrer'});if(!resp.ok)throw Error('image');
  const blob=await resp.blob();if(!/^image\/(png|webp|jpeg)$/.test(blob.type))throw Error('format');
  return new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(blob)});
}
async function download(){
  if(snapshot||!people.length)return;
  const btn=$('#download');btn.disabled=true;btn.textContent='Собираю…';
  try{
    const list=people, photos={};
    const [template,tokens,css,js]=await Promise.all(['index.html','tokens.css','book.css','book.js'].map(async file=>{
      const r=await fetch(file);if(!r.ok)throw Error('file');return r.text();
    }));
    for(const p of list.filter(p=>p.portrait)){
      try{photos[p.id]=await asDataURL(portraitUrl(p))}catch{photos[p.id]=await asDataURL('portraits/'+p.portrait)}
    }
    const data=JSON.stringify({people:list,photos}).replaceAll('<','\\u003c');
    const html=template.replace('<link rel="stylesheet" href="tokens.css">',()=>'<style>'+tokens+'</style>').replace('<link rel="stylesheet" href="book.css">',()=>'<style>'+css+'</style>').replace('id="embedded" type="application/json">null',()=> 'id="embedded" type="application/json">'+data).replace('<script src="book.js"></script>',()=>'<script>'+js.replace(/<\/script/gi,'<\\/script')+'</script>');
    saveAs('Amurio-personas.html',html,'text/html');
  }catch{notify('Не получилось собрать HTML. Попробуй обновить страницу.')}
  finally{btn.disabled=false;btn.textContent='Скачать HTML'}
}
$('#download').addEventListener('click',download);
$('#refresh').addEventListener('click',load);
$query.addEventListener('input',list);$filter.addEventListener('change',list);
window.addEventListener('hashchange',()=>{if($('#edit').open)$('#edit').close();route()});
load();
