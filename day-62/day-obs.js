/* Amurio Day · «Наблюдение» — период с началом и концом (Астамур 19.12.2026, 23:30: «мы просто делаем период времени,
   и всё, что туда попадает из отметок, идёт в расчёт, когда будет анализ периода… показываем и по дням кубиками»).
   Наблюдение — только отрезок времени: отметки считаются как всегда, вопрос и итог «за наблюдение» берут их за этот отрезок.
   Цель, заметка и «начать отмечать новое» — потом (макеты на странице «Период наблюдения в Day · макеты»).

   Запись: DB.observations = [{id, t, a:'ГГГГ-ММ-ДДTЧЧ:ММ', b:'ГГГГ-ММ-ДДTЧЧ:ММ', tz}] — местное время телефона, как в Sport.
   Дни наблюдения — календарные дни от дня начала до дня конца (конец ровно в 00:00 — этот день не входит).

   Экран: в «Связях» сверху блок «Наблюдения» — строка на каждое наблюдение, дни кубиками, под ними начало и конец.
   Лист «Новое наблюдение» — блок «Расписания» из Sport (скриншот Астамура 19.12.2026, 23:23): полоска «Неделя | Месяц | календарик»,
   «Начало · дата и время», «Конец · дата и время» одинаковыми полями (общие поля Happy: нажатие — выбор даты у телефона),
   строка «Время телефона · …». Неделя и Месяц ставят конец от начала; календарик — свои даты.
   На главном экране внизу — карточка идущего или ближайшего наблюдения (решение 6а, 19.12.2026).

   Чистые функции (DayObs.days, state, rangeOf, dayNo…) проверяются тестом tests/day-obs.test.cjs. — Claude · 19.12.2026 */
(function(root){
'use strict';
var MON=['янв','февр','мар','апр','мая','июн','июл','авг','сент','окт','нояб','дек'];
var MONF=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
function pad(n){return String(n).padStart(2,'0')}
function iso(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
function local(d){return iso(d)+'T'+pad(d.getHours())+':'+pad(d.getMinutes())}
function dt(s){var p=String(s).split(/[-T:]/);return new Date(+p[0],p[1]-1,+p[2],+(p[3]||0),+(p[4]||0))}
function nowLocal(){return local(new Date())}
function valid(s){return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(String(s||''))&&!isNaN(dt(s))}
function addDays(s,n){var d=dt(s);d.setDate(d.getDate()+n);return local(d)}
function addMonth(s){var d=dt(s),day=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+1);
  d.setDate(Math.min(day,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));return local(d)}
/* дни наблюдения: от дня начала до дня конца; конец ровно в 00:00 — день конца не входит */
function days(o){
  if(!o||!valid(o.a)||!valid(o.b)||o.b<=o.a) return [];
  var out=[],d=dt(o.a.slice(0,10)+'T00:00'),last=o.b.slice(11)==='00:00'?addDays(o.b,-1).slice(0,10):o.b.slice(0,10);
  while(iso(d)<=last&&out.length<1000){out.push(iso(d));d.setDate(d.getDate()+1)}
  return out;
}
function state(o,now){now=now||nowLocal();return now<o.a?'soon':now>=o.b?'done':'on'}
/* день наблюдения по счёту (1…M) для дня today; до начала — 0 */
function dayNo(o,today){var L=days(o),i=L.indexOf(today);return i>=0?i+1:today<(L[0]||'')?0:L.length}
/* отрезок для расчёта «Связей»: дни от начала до конца, но не дальше сегодня */
function rangeOf(o,today){var L=days(o);if(!L.length||L[0]>today) return null;
  return {kind:'dates',from:L[0],to:L[L.length-1]<today?L[L.length-1]:today}}
function list(db){return ((db&&db.observations)||[]).filter(function(o){return o&&valid(o.a)&&valid(o.b)&&o.b>o.a}).slice().sort(function(x,y){return x.a<y.a?-1:x.a>y.a?1:0})}
/* о каком наблюдении речь, если не названо: идущее (последнее начатое), иначе ближайшее, иначе последнее законченное */
function pick(db,now){
  now=now||nowLocal();var L=list(db);
  var on=L.filter(function(o){return state(o,now)==='on'}),soon=L.filter(function(o){return state(o,now)==='soon'}),done=L.filter(function(o){return state(o,now)==='done'});
  return on.length?on[on.length-1]:soon.length?soon[0]:done.length?done.slice().sort(function(x,y){return x.b<y.b?-1:1}).pop():null;
}
function nameOf(o){return (o&&String(o.t||'').trim())||'Наблюдение'}
/* «Наблюдение «Новая доза»» или просто «Наблюдение», если своего названия нет */
function label(o){var t=o&&String(o.t||'').trim();return t?'Наблюдение «'+t+'»':'Наблюдение'}
/* «2 дек, 9:00»; год — если не текущий */
function when(s,full){var d=dt(s),y=d.getFullYear()!==new Date().getFullYear()?' '+d.getFullYear():'';
  return d.getDate()+' '+(full?MONF:MON)[d.getMonth()]+y+', '+d.getHours()+':'+pad(d.getMinutes())}
function span(o,full){return (full?'с ':'')+when(o.a,full)+(full?' до ':' – ')+when(o.b,full)}
/* строка под названием: «Идёт · день 18 из 28 · до 30 дек, 9:00» */
function caption(o,now,today){
  now=now||nowLocal();today=today||now.slice(0,10);var st=state(o,now),L=days(o);
  if(st==='soon') return 'Скоро · с '+when(o.a)+' · '+L.length+' '+word(L.length,['день','дня','дней']);
  if(st==='done') return 'Закончено · '+span(o);
  return 'Идёт · день '+dayNo(o,today)+' из '+L.length+' · до '+when(o.b);
}
function word(n,f){n=Math.abs(n)%100;var k=n%10;return n>10&&n<20?f[2]:k===1?f[0]:k>1&&k<5?f[1]:f[2]}
/* кубики: on — день с записями, no — прошёл без записей, fut — впереди, now — сегодня */
function blank(v){if(v==null||v===''||v===false)return true;if(typeof v!=='object')return false;return Object.keys(v).every(function(k){return blank(v[k])})}
function cubes(o,db,today){
  return days(o).map(function(d){
    var has=!!(db&&db.days&&db.days[d]&&!blank(db.days[d]));
    return {d:d,cls:d>today?'fut':(has?'':'no')+(d===today?' now':'')};
  });
}

/* ── дальше экран (только в браузере) ── */
var API={label:label,days:days,state:state,dayNo:dayNo,rangeOf:rangeOf,list:list,pick:pick,nameOf:nameOf,when:when,span:span,caption:caption,cubes:cubes,
  addDays:addDays,addMonth:addMonth,local:local,valid:valid,word:word};
root.DayObs=API;
if(typeof module!=='undefined') module.exports=API;
var doc=root.document;if(!doc||typeof DB==='undefined'&&!root.DB) return;

function esc(t){return String(t).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;')}
function $(id){return doc.getElementById(id)}
function today(){return typeof todayISO==='function'?todayISO():nowLocal().slice(0,10)}
var CAL='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4.5" width="18" height="16.5" rx="4"/><path d="M8 2.5v4M16 2.5v4M3 10h18"/></svg>';
var PLUS='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
var CHEV='<svg class="go" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
function zoneLine(){
  var z='';try{z=Intl.DateTimeFormat().resolvedOptions().timeZone||''}catch(e){}
  try{var part=function(n){return (new Intl.DateTimeFormat('ru-RU',{timeZone:z||undefined,timeZoneName:n}).formatToParts(new Date()).filter(function(p){return p.type==='timeZoneName'})[0]||{}).value||''};
    return 'Время телефона · '+part('longGeneric').split(',')[0]+' · '+part('shortOffset')}catch(e){return 'Время телефона'}
}
function cellsHTML(o,big){
  var C=cubes(o,DB,today()),cols=Math.min(14,Math.max(7,C.length));
  return '<div class="ob-cells'+(big?' ob-big':'')+'" style="grid-template-columns:repeat('+cols+',1fr)" aria-hidden="true">'+
    C.map(function(c){return '<i class="'+c.cls+'"></i>'}).join('')+'</div>'+
    '<div class="ob-axis"><span>Начало · '+esc(when(o.a))+'</span><span>Конец · '+esc(when(o.b))+'</span></div>';
}
function rowHTML(o){
  var gn=o.goal?goalName(o.goal):'';
  return '<button type="button" class="ob-row" data-obs-edit="'+esc(o.id)+'"><span><b>'+esc(nameOf(o))+'</b><small>'+esc(caption(o,null,today()))+'</small>'+(gn?'<small>Цель: '+esc(gn)+'</small>':'')+
    cellsHTML(o)+'</span>'+CHEV+'</button>'+
    (state(o)!=='soon'?'<button type="button" class="ob-links" data-obs-links="'+esc(o.id)+'">Связи за этот период</button>':'');
}
/* блок в «Связях» */
function paintLinks(){
  var scr=doc.querySelector('[data-screen="links"]');if(!scr) return;
  var host=$('obsBox');
  if(!host){host=doc.createElement('section');host.id='obsBox';host.className='ob-box';host.setAttribute('aria-label','Наблюдения');
    var top=scr.querySelector(':scope>.top');if(top)top.after(host);else scr.prepend(host)}
  var L=list(DB).slice().reverse();
  host.innerHTML='<div class="eyebrow"><span>Наблюдения</span></div>'+
    (L.length?'<div class="card ob-list">'+L.map(rowHTML).join('')+'</div>':'<p class="ob-empty">Период с началом и концом. Всё, что отмечаешь в эти дни, войдёт в расчёт за этот период.</p>')+
    '<button type="button" class="ob-create" data-obs-new>'+PLUS+'Новое наблюдение</button>';
}
/* карточка внизу главного экрана: идущее или ближайшее */
function paintHome(){
  var scr=doc.querySelector('[data-screen="day"]');if(!scr) return;
  var host=$('obsHome');
  if(!host){host=doc.createElement('section');host.id='obsHome';host.className='ob-home';host.setAttribute('aria-label','Наблюдение');scr.appendChild(host)}
  var now=nowLocal(),o=list(DB).filter(function(x){return state(x,now)!=='done'}),cur=o.filter(function(x){return state(x,now)==='on'}).pop()||o[0];
  host.hidden=!cur;if(!cur){host.innerHTML='';return}
  host.innerHTML='<div class="eyebrow"><span>Наблюдение</span></div><button type="button" class="card ob-homecard" data-obs-open><span class="ob-hh"><b>'+esc(nameOf(cur))+'</b>'+CHEV+'</span>'+
    '<small>'+esc(caption(cur,now,today()))+'</small>'+cellsHTML(cur)+'</button>';
}
function paint(){try{paintLinks()}catch(e){console.warn('наблюдения:',e)}try{paintHome()}catch(e){console.warn('наблюдения:',e)}}

/* ── лист «Новое наблюдение» ── */
var F=null;   // {id, mode:'week'|'month'|'custom'}
function sheet(){
  var w=$('obsSheet');
  if(!w){w=doc.createElement('div');w.className='imp';w.id='obsSheet';
    w.innerHTML='<div class="impScrim"></div><div class="impSheet ob-sheet" role="dialog" aria-modal="true" aria-label="Наблюдение"></div>';
    ($('toast')||doc.body.lastChild).before(w);w.querySelector('.impScrim').addEventListener('click',close)}
  w._close=close;return w;
}
function close(){var w=$('obsSheet');if(!w||!w.classList.contains('on'))return false;w.classList.remove('on');F=null;
  if(w.contains(doc.activeElement))doc.activeElement.blur();return true}
function endFor(mode,a){return mode==='week'?addDays(a,7):mode==='month'?addMonth(a):null}
/* цель наблюдения — барабан целей Day, как «Цель периода» в разделах (day-periods.js): «Без цели», цели из Настроек,
   «＋ Добавить свою цель» — пилюля становится полем с мигающим курсором (Астамур 19.12.2026, 23:38) */
var GD=null;
function goalOpts(){
  var HG=root.HappyGoals,L=(HG&&HG.DAY_FOCUS)||[],g=DB.lifeGoals||{},own=Array.isArray(g.customFocuses)?g.customFocuses:[];
  return [{v:'',t:'Без цели'}].concat(L.concat(own).filter(function(f){return f&&f.value&&f.value!=='none'}).map(function(f){return {v:f.value,t:f.label}}),[{v:'add-custom',t:'＋ Добавить свою цель'}]);
}
function goalDrum(value){
  var gh=$('obsGoal'),HF=root.HappyFields;GD=null;if(!gh||!HF||!HF.drum)return;
  gh.classList.remove('dp-goal-edit');gh.innerHTML='';
  GD=HF.drum(gh,{groups:[{label:'',cols:[{name:'g',label:'Цель наблюдения',options:goalOpts(),value:value||''}]}],
    onChange:function(v){if(v.g!=='add-custom'&&F)F.goal=v.g}});
  var g=gh.querySelector('.hf-drum-group');
  if(g)g.insertAdjacentHTML('beforeend','<label class="dp-goal-in" hidden><input type="text" class="dp-goalin" id="obsGoalIn" maxlength="60" autocomplete="off" enterkeyhint="done" aria-label="Название своей цели"></label>');
}
function goalOpen(){var gh=$('obsGoal'),l=gh&&gh.querySelector('.dp-goal-in'),i=l&&l.querySelector('input');if(!i||!l.hidden)return;
  gh.classList.add('dp-goal-edit');l.hidden=false;i.value='';try{i.focus({preventScroll:true})}catch(_){i.focus()}}
function goalClose(){var gh=$('obsGoal'),l=gh&&gh.querySelector('.dp-goal-in'),i=l&&l.querySelector('input');if(!l||l.hidden)return;
  if(i)i.value='';l.hidden=true;gh.classList.remove('dp-goal-edit');if(GD&&F)GD.set('g',F.goal||'')}
function goalDone(i){
  var HG=root.HappyGoals,t=i.value;if(!F||!HG||!String(t).trim()){goalClose();return}
  if(typeof writeGuard==='function'&&writeGuard()){goalClose();return}
  var r=HG.addCustom(HG.dayDraft(DB.lifeGoals),'focus',t);if(r.error){goalClose();if(typeof toast==='function')toast(r.error);return}
  var g=DB.lifeGoals&&typeof DB.lifeGoals==='object'?DB.lifeGoals:(DB.lifeGoals={focus:'none',topics:[],intention:''});
  g.customFocuses=r.draft.customFocuses;F.goal=r.draft.focus;i.value='';if(typeof save==='function')save();goalDrum(F.goal);
}
function goalName(v){var o=goalOpts().filter(function(x){return x.v===v&&v})[0];return o?o.t:''}
/* заметка — запись дневника в своём разделе «Наблюдение «…»»: текст, фото, файлы, как в дневнике (тот же редактор) */
function diary(){return root.SelfCare&&SelfCare.data?SelfCare.data():null}
function bookOf(o){var c=diary();return c&&o&&o.book?(c.books||[]).filter(function(b){return b.id===o.book})[0]||null:null}
function notesOf(o){var c=diary(),b=bookOf(o);return c&&b?(c.entries||[]).filter(function(e){return e.bookId===b.id}).length:0}
function noteHTML(o){
  var n=o?notesOf(o):0;
  return '<div class="dp-goalcap"><span>Заметка</span></div>'+
    '<p class="ob-note">'+(n?'В дневнике, раздел «'+esc(bookOf(o).name)+'»: '+n+' '+word(n,['запись','записи','записей'])+'.':'Текст, фото и файлы — запись в дневнике, в своём разделе наблюдения. Например, «до» и «после».')+'</p>'+
    '<button type="button" class="btn ob-notebtn" data-obs-note>'+(n?'Открыть дневник':'Добавить заметку')+'</button>';
}
function openNote(){
  var c=diary();if(!c||!root.SelfCare.open){if(typeof toast==='function')toast('Дневник сейчас недоступен');return}
  var id=saveForm(true);if(!id)return;
  var o=list(DB).filter(function(x){return x.id===id})[0],b=bookOf(o),name=label(o);
  if(!b){b={id:'obs-'+o.id,name:name};c.books=(c.books||[]).concat([b]);DB.observations=DB.observations.map(function(x){return x.id===o.id?Object.assign({},x,{book:b.id}):x})}
  c.lastDiaryBook=b.id;if(typeof save==='function')save();
  root.SelfCare.open('diary');
}
function titleSync(){var i=$('obsName'),m=i&&i.previousElementSibling;if(m)m.textContent=i.value||i.placeholder}
function open(id){
  var o=id?list(DB).filter(function(x){return x.id===id})[0]:null;if(id&&!o)return;
  var a=o?o.a:nowLocal(),mode=o?(o.b===addDays(o.a,7)?'week':o.b===addMonth(o.a)?'month':'custom'):'month',b=o?o.b:endFor('month',a);
  F={id:o?o.id:null,mode:mode,goal:o?o.goal||'':''};
  var w=sheet(),s=w.querySelector('.impSheet');
  s.innerHTML='<div class="grip imp-grip" role="button" tabindex="0" aria-label="Закрыть"><i></i></div>'+
    '<form class="ob-form" id="obsForm" novalidate>'+
    '<div class="ob-th"><label class="ob-tw"><span class="ob-tm" aria-hidden="true"></span><input id="obsName" class="ob-title" type="text" maxlength="60" autocomplete="off" enterkeyhint="done" aria-label="Название наблюдения" placeholder="Новое наблюдение" value="'+esc(o?o.t||'':'')+'"></label><i class="ob-caret" aria-hidden="true"></i></div>'+
    '<div class="hp-seg ob-seg" role="group" aria-label="Срок">'+
      '<button type="button" data-obs-mode="week">Неделя</button><button type="button" data-obs-mode="month">Месяц</button>'+
      '<button type="button" data-obs-mode="custom" aria-label="Свои даты">'+CAL+'</button></div>'+
    '<label class="ob-when"><span class="ob-lbl">Начало · дата и время</span><input type="datetime-local" name="a" value="'+esc(a)+'"></label>'+
    '<label class="ob-when"><span class="ob-lbl">Конец · дата и время</span><input type="datetime-local" name="b" value="'+esc(b)+'"></label>'+
    '<p class="ob-zone">'+esc(zoneLine())+'</p><p class="ob-err" id="obsErr" hidden></p>'+
    '<div class="dp-goalcap"><span>Цель наблюдения</span></div><div class="dp-goal care-book-drum" id="obsGoal"></div>'+
    '<div id="obsNote">'+noteHTML(o)+'</div>'+
    '<button type="submit" class="btn solid ob-save">'+(o?'Сохранить':'Начать')+'</button>'+
    (o?'<button type="button" class="btn care-danger ob-del" data-obs-del="'+esc(o.id)+'">Удалить наблюдение</button>':'')+'</form>';
  if(root.HappyFields) root.HappyFields.watch('.ob-form input[type=datetime-local]');
  titleSync();goalDrum(F.goal);marks();
  void w.offsetWidth;w.classList.add('on');
  s.scrollTop=0;setTimeout(function(){s.scrollTop=0},60);   // барабан цели прокручивает себя к выбранной строке — лист открывается сверху
}
function form(){return $('obsForm')}
function refresh(el){if(root.HappyFields&&root.HappyFields.refresh) root.HappyFields.refresh(el)}
function marks(){
  var f=form();if(!f||!F)return;
  f.querySelectorAll('[data-obs-mode]').forEach(function(b){var on=b.dataset.obsMode===F.mode;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
  var e=$('obsErr'),a=f.elements.a.value,b=f.elements.b.value,bad=!valid(a)||!valid(b)?'Укажи начало и конец.':b<=a?'Конец должен быть позже начала.':'';
  e.textContent=bad;e.hidden=!bad;f.querySelector('.ob-save').disabled=!!bad;
}
function setMode(mode){
  var f=form();if(!f)return;F.mode=mode;
  var b=endFor(mode,f.elements.a.value);if(b){f.elements.b.value=b;refresh(f.elements.b)}
  if(mode==='custom'){try{f.elements.b.showPicker()}catch(e){f.elements.b.focus()}}
  marks();
}
function saveForm(quiet){
  var f=form();if(!f||!F)return null;
  var a=f.elements.a.value,b=f.elements.b.value;if(!valid(a)||!valid(b)||b<=a){marks();return null}
  if(typeof writeGuard==='function'&&writeGuard())return null;
  var t=$('obsName').value.trim().slice(0,60),tz='';try{tz=Intl.DateTimeFormat().resolvedOptions().timeZone||''}catch(e){}
  var goal=F.goal&&F.goal!=='add-custom'?F.goal:'';
  DB.observations=(DB.observations||[]).slice();
  var made=!F.id,id=F.id||'o'+Date.now().toString(36);
  if(F.id){DB.observations=DB.observations.map(function(o){return o.id===F.id?Object.assign({},o,{t:t,a:a,b:b,tz:tz,goal:goal}):o})}
  else DB.observations.push({id:id,t:t,a:a,b:b,tz:tz,goal:goal});
  F.id=id;
  /* раздел дневника называется по наблюдению: переименовали — и он */
  var o=DB.observations.filter(function(x){return x.id===id})[0],bk=bookOf(o);if(bk)bk.name=label(o);
  if(typeof save==='function')save();
  if(quiet){close();after();return id}
  close();after();
  if(typeof toast==='function')toast(made?(state({a:a,b:b})==='soon'?'Наблюдение начнётся '+when(a,true):'Наблюдение началось'):'Наблюдение сохранено');
  return id;
}
function remove(id){
  var all=DB.observations||[],i=all.findIndex(function(o){return o.id===id});if(i<0)return;
  var o=all[i];close();
  var apply=function(){DB.observations=(DB.observations||[]).filter(function(x){return x.id!==id})},
      back=function(){var L=(DB.observations||[]).slice();L.splice(Math.min(i,L.length),0,o);DB.observations=L};
  if(typeof delUndo==='function') delUndo(label(o)+' удалено. Записи дней остались',apply,back,after);
  else{apply();if(typeof save==='function')save();after()}
}
/* после правки: блок, карточка, «Связи» (в «Периоде» — список наблюдений) */
function after(){paint();try{if(typeof renderLinks==='function')renderLinks()}catch(e){}}

doc.addEventListener('click',function(e){
  var gi=e.target.closest&&e.target.closest('#obsGoal .hf-drum-item');if(gi){if(GD&&GD.get('g')==='add-custom'&&+gi.dataset.i===goalOpts().length-1)goalOpen();return}
  var t=e.target.closest&&e.target.closest('[data-obs-new],[data-obs-edit],[data-obs-mode],[data-obs-del],[data-obs-open],[data-obs-links],[data-obs-note]');if(!t)return;
  if(t.hasAttribute('data-obs-note')){openNote();return}
  if(t.hasAttribute('data-obs-new')){open(null);return}
  if(t.dataset.obsEdit){open(t.dataset.obsEdit);return}
  if(t.dataset.obsMode){setMode(t.dataset.obsMode);return}
  if(t.dataset.obsDel){remove(t.dataset.obsDel);return}
  if(t.hasAttribute('data-obs-open')){if(typeof go==='function')go('links');return}
  if(t.dataset.obsLinks&&root.LK&&root.LK.period){root.LK.period('obs:'+t.dataset.obsLinks)}
});
doc.addEventListener('input',function(e){
  var f=form();if(!f||!F||!f.contains(e.target))return;
  if(e.target.id==='obsName'){titleSync();return}
  if(e.target.id==='obsGoalIn')return;
  if(e.target.name==='a'&&F.mode!=='custom'){var b=endFor(F.mode,e.target.value);if(b){f.elements.b.value=b;refresh(f.elements.b)}}
  else if(e.target.name==='b'&&F.mode!=='custom'){F.mode='custom'}
  marks();
});
doc.addEventListener('change',function(e){var f=form();if(f&&F&&f.contains(e.target))marks()});
doc.addEventListener('keydown',function(e){var t=e.target;if(!t||!F)return;
  if(t.id==='obsGoalIn'){if(e.key==='Enter'){e.preventDefault();goalDone(t)}else if(e.key==='Escape'){e.preventDefault();goalClose()}return}
  if(t.id==='obsName'&&e.key==='Enter'){e.preventDefault();t.blur()}
  if(e.key==='Enter'&&t.closest&&t.closest('#obsGoal .hf-drum-col')&&GD&&GD.get('g')==='add-custom'){e.preventDefault();goalOpen()}});
doc.addEventListener('focusout',function(e){if(e.target&&e.target.id==='obsGoalIn')goalDone(e.target)});
doc.addEventListener('submit',function(e){if(e.target&&e.target.id==='obsForm'){e.preventDefault();saveForm()}});
API.paint=paint;API.open=open;API.close=close;
/* бот: завести, закончить, вернуть (день-бот, day-bot/more-obs.js) */
API.put=function(o){DB.observations=(DB.observations||[]).concat([o]);if(typeof save==='function')save();after();return o};
API.set=function(id,patch){DB.observations=(DB.observations||[]).map(function(o){return o.id===id?Object.assign({},o,patch):o});if(typeof save==='function')save();after()};
API.drop=function(id){DB.observations=(DB.observations||[]).filter(function(o){return o.id!==id});if(typeof save==='function')save();after()};
API.db=function(){return DB};
if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',function(){setTimeout(paint,0)});else setTimeout(paint,0);
})(typeof globalThis!=='undefined'?globalThis:this);
