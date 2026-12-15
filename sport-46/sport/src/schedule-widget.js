/* Виджет «Расписание» под «Начать» (Астамур 12.12.2026, концепт A «Неделя кружками»).
 * Лист «Расписание» снизу убран: всё про расписание тренировки — в виджете на её странице.
 * Настройка — та же форма, что была в листе (scheduleFields из planning.js), со «Сохранить»: Астамур 12.12 после показа.
 * «Ближайшая»: «Перенести» меняет дату и время только этого дня, «Отменить» отменяет только его (в сообщении «Вернуть»).
 * «Календарь ›» пока ведёт в Журнал · Расписание:
 * сам календарь — отдельная работа. Хранение прежнее: серия в state.schedules, день — в state.occurrences. */
let swFocus=null;          // занятие, из которого открыта страница (главная, Журнал)
let swKeep=null;
const swOpen=new Set();    // страницы, где расписание раскрыто (до перезагрузки)
function swSchedule(id){return typeof templateSchedule==='function'?templateSchedule(id):null;}
function swWeekday(day){return new Date(day+'T12:00:00Z').getUTCDay();}
function swCap(s){s=String(s||'');return s.charAt(0).toUpperCase()+s.slice(1);}
function swWhen(o){return swCap(ruDateText(o.start.slice(0,10)))+', '+o.start.slice(11,16);}
function swNowWall(zone){try{return wallInZone(new Date(),zone||scheduleZone()).slice(0,16);}catch{return localNow().slice(0,16);}}
function swOccurrences(id){
 const today=dayNow();
 return plannedOccurrences(today,plusDays(today,60)).filter(o=>o.templateId===id&&!o.workoutId&&o.start.slice(0,16)>=swNowWall(o.timeZone));
}
function swOverlayInput(type,id,value,extra=''){return `<input class="sw-native" type="${type}" data-ru-date="1" data-sw="${extra}" data-id="${esc(id)}" value="${esc(value)}" aria-label="Дата и время">`;}
function swWidget(t){
 if(!t||t.recommended)return '';
 const id=t.id,s=swSchedule(id),today=dayNow();
 const list=swOccurrences(id),week=plusDays(today,6);
 const focus=swFocus?.templateId===id?resolveOccurrence(swFocus.occId):null;
 const next=focus&&!focus.workoutId?focus:list.find(o=>o.status==='planned');
 const skipped=next&&list.find(o=>o.date<=week&&o.date<next.date&&(o.status==='cancelled'||o.status==='skipped'));
 // 12.12 (Астамур, скриншот): настройка — та же, что была в листе «Расписание»: «Один раз · По дням недели», дни недели,
 // начало и конец, «До даты», напоминание и длительность, заметка, «В календарь». Только теперь прямо в виджете.
 // 15.12 (Астамур): «Один раз» — один день; на месте «По дням недели» — «Календарь» (дни нажатием, у каждого своё время).
 const one=swDates(id)[0]||null,tab=swTabOf(id);
 const tabs=`<div class="plan-repeat sw-tabs" role="radiogroup" aria-label="Как запланировать">${[['once','Один раз'],['cal','Календарь']].map(([v,n])=>`<label><input type="radio" name="swTab" value="${v}" data-id="${esc(id)}" ${tab===v?'checked':''}><span>${n}</span></label>`).join('')}</div>`;
 const form=tabs+(tab==='cal'?swCalHtml(t):`<form id="schedule-form" class="sw-form" data-id="${esc(id)}" ${one?`data-schedule-id="${esc(one.id)}"`:''}>${scheduleFields(one)}<button type="submit" class="button primary schedule-save">Сохранить</button></form>`);
 const nextBlock=next?`<div class="sw-next"><small>${esc(next.status==='cancelled'?'Отменена':focus===next?'Выбранное занятие':skipped?swCap(ruDateText(skipped.date))+' отменена · ближайшая':next.start.slice(0,10)!==next.date?'Перенесена с '+ruDateText(next.date):'Ближайшая')}</small><b>${esc(swWhen(next))}</b></div><div class="sw-actions"><span class="button sw-move">Перенести${swOverlayInput('datetime-local',next.id,next.start.slice(0,16),'move')}</span>${next.status==='cancelled'?`<button type="button" class="button" data-action="sw-restore" data-id="${esc(next.id)}">Вернуть</button>`:`<button type="button" class="button" data-action="sw-cancel" data-id="${esc(next.id)}">${sportSense('Отменить','занятие')}</button>`}</div>`:'';
 // 12.12 (Астамур): расписание есть — раздел сначала свёрнут в строку «Пн · Ср · Пт, 18:00 · ближайшая …», нажал — раскрылся.
 // 12.12 (Астамур, комментарий в лаборатории): со страницы тренировки раздел всегда сначала свёрнут в узкий виджет, и без расписания тоже.
 const open=swOpen.has(id)||!!focus;
 const many=swDates(id).length;
 const when=s?(s.mode==='weekly'?s.days.slice().sort((a,b)=>(a||7)-(b||7)).map(d=>scheduleWeekdays.find(x=>x[0]===d)?.[1]).join(' · ')+', '+s.time+(many?' · ещё '+many:''):many>1?'Ближайшая: '+ruDateText(s.startDate)+', '+s.time+' · всего '+many:swCap(ruDateText(s.startDate))+', '+s.time):'';
 // 12.12 (Астамур): вариант «узкий виджет» — расписание есть: под плеером узкая плашка «Пн · Ср · Пт, 18:00 · ближайшая …»,
 // нажал — раскрываются настройки; в раскрытом виде заголовок «Расписание ⌄» сворачивает обратно.
 if(!s&&!open)return `<section class="card sw sw-narrow" data-sw-template="${esc(id)}"><button type="button" class="sw-bar" data-action="sw-toggle" data-id="${esc(id)}" aria-expanded="false">${icon('calendar-blank')}<span class="sw-summary-text"><b>Расписание тренировки</b><small>Не запланировано</small></span>${icon('caret-right')}</button></section>`;
 if(s&&!open){
  // 12.12 (Астамур, комментарий): название «Расписание тренировки», под ним одна строка без дубля: дни и время серии либо дата разового; ближайшая — только если она перенесена или отменена.
  const odd=next&&many<2&&(next.status==='cancelled'||next.start.slice(0,10)!==next.date||(s.mode==='weekly'&&next.start.slice(11,16)!==s.time));
  const sub=odd?(next.status==='cancelled'?'Отменена: ':'Ближайшая: ')+ruDateText(next.start.slice(0,10))+', '+next.start.slice(11,16):when;
  return `<section class="card sw sw-narrow" data-sw-template="${esc(id)}"><button type="button" class="sw-bar" data-action="sw-toggle" data-id="${esc(id)}" aria-expanded="false">${icon('calendar-blank')}<span class="sw-summary-text"><b>Расписание тренировки</b><small>${esc(sub)}</small></span>${icon('caret-right')}</button></section>`;
 }
 const title=`<button type="button" class="sw-title sw-fold" data-action="sw-toggle" data-id="${esc(id)}" aria-expanded="true">${icon('calendar-blank')}Расписание${icon('caret-right')}</button>`;
 return `<section class="card sw is-open" data-sw-template="${esc(id)}"><div class="sw-head">${title}</div>${form+nextBlock}</section>`;
}
function swMount(){
 const form=document.querySelector('.sw #schedule-form');if(!form||form.dataset.swMounted)return;form.dataset.swMounted='1';
 setPlanMode(form,'once');mountPlanDrum(form);
}
{const r=render;render=function(){r();swMount();};}
function swInsert(html,id){
 const t=templates().find(x=>x.id===id);if(!t||t.recommended)return html;
 const root=document.createElement('div');root.innerHTML=html;const bar=root.querySelector('.wf-card-bar');if(!bar||root.querySelector('.sw'))return html;
 bar.insertAdjacentHTML('afterend',swWidget(t));return root.innerHTML;
}
nextPlanCard=function(){return '';};
{const a=renderTemplateCard;renderTemplateCard=function(id){return swInsert(a(id),id);};}
{const a=renderSection;renderSection=function(id){return swInsert(a(id),id);};}
// «Добавить в расписание» отовсюду (список на главной, «Изменить всю серию», редактор) — страница тренировки с виджетом.
openScheduleSheet=function(id){
 const t=templates().find(x=>x.id===id);if(!t)return;closeSheet();swFocus=null;swKeep=id;
 const type=baseTemplates.some(b=>b.id===id)?'section':'template';
 if(activePanel()?.type!==type||activePanel()?.id!==id){if(view!=='diary'&&!activePanel())goto('diary');openPanel({type,id});}
 else{swKeep=null;swOpen.add(id);render();}
};
function swSave(){persist();render();}
function swWrite(prior,next){
 validateSchedule(next);
 if(prior&&prior.id===next.id)state.schedules[state.schedules.indexOf(prior)]=next;else{if(prior)prior.archived=true;state.schedules.push(next);}
}
document.addEventListener('click',e=>{
 const b=e.target.closest?.('[data-action="sw-cancel"]');if(!b)return;
 e.preventDefault();e.stopImmediatePropagation();
 try{
  const o=resolveOccurrence(b.dataset.id);if(!o)return;const s=state.schedules.find(x=>x.id===o.scheduleId);
  if(s?.mode==='once'){s.archived=true;swSave();toast('Убрано из расписания',()=>{s.archived=false;swSave();});return;}
  const before=state.occurrences[o.id]?clone(state.occurrences[o.id]):null,label=swCap(ruDateText(o.date));
  storeOccurrence(o,{status:'cancelled'});swSave();
  toast(label+' отменена',()=>{if(before)state.occurrences[o.id]=before;else delete state.occurrences[o.id];swSave();});
 }catch(err){toast(err.message);}
},true);
// Невидимое системное поле поверх «Перенести»: нажатие открывает выбор телефона.
document.addEventListener('click',e=>{const i=e.target.closest?.('.sw-native');if(i&&i.tagName==='INPUT'){try{i.showPicker?.();}catch{}}},true);
document.addEventListener('change',e=>{
 const i=e.target.closest?.('.sw-native');if(!i)return;e.stopImmediatePropagation();
 try{
  const id=i.dataset.id,kind=i.dataset.sw,v=i.value;if(!v)return;
  if(kind==='move'){
   const o=resolveOccurrence(id);if(!o)return;const s=state.schedules.find(x=>x.id===o.scheduleId),start=v.slice(0,16);zonedInstant(start,o.timeZone||scheduleZone());
   if(s?.mode==='once'){swWrite(s,{...s,startDate:start.slice(0,10),time:start.slice(11,16),revision:(s.revision||0)+1});swSave();return;}
   const before=state.occurrences[o.id]?clone(state.occurrences[o.id]):null;
   storeOccurrence(o,{start,status:'planned'});swSave();
   toast('Перенесено',()=>{if(before)state.occurrences[o.id]=before;else delete state.occurrences[o.id];swSave();});
  }
 }catch(err){toast(err.message);render();}
},true);

/* 12.12 (Астамур, скриншот листа занятия): нажатие на занятие на главной и в Журнале — не лист снизу, а страница тренировки:
 * наверху «Начать», под ним расписание (сверху выбранное занятие с «Перенести · Отменить»), ниже упражнения.
 * Сделанное занятие и идущая тренировка открываются как раньше: запись или «Вернуться к тренировке». */
{const before=openOccurrence;openOccurrence=function(id){
 const o=resolveOccurrence(id);if(!o)return;
 if(o.workoutId||state.active?.occurrenceId===id||!templates().some(t=>t.id===o.templateId)){before(id);return;}
 openScheduleSheet(o.templateId);swFocus={templateId:o.templateId,occId:id};render();
};}
// «Начать» на странице, открытой из занятия (или если занятие этой тренировки сегодня), — тренировка привязана к занятию, как раньше.
{const before=startWorkout;startWorkout=function(id,title){
 const had=!!state.active;before(id,title);const w=state.active;if(had||!w||w.occurrenceId)return;
 const today=dayNow(),o=swFocus?.templateId===id?resolveOccurrence(swFocus.occId):swOccurrences(id).find(x=>x.status==='planned'&&x.start.slice(0,10)===today);
 if(!o||o.workoutId||o.status==='cancelled')return;
 w.occurrenceId=o.id;w.plannedStart=o.start;storeOccurrence(o);persist();
};}
document.addEventListener('click',e=>{
 const t=e.target.closest?.('[data-action="sw-toggle"]');if(t){e.preventDefault();e.stopImmediatePropagation();const id=t.dataset.id;swDraft.delete(id);if(swOpen.has(id))swOpen.delete(id);else swOpen.add(id);if(swFocus?.templateId===id)swFocus=null;render();return;}
 const b=e.target.closest?.('[data-action="sw-restore"]');if(!b)return;e.preventDefault();e.stopImmediatePropagation();
 const o=resolveOccurrence(b.dataset.id);if(!o)return;storeOccurrence(o,{status:'planned'});swSave();
},true);
// «Сохранить» в раскрытом виджете — после удачного сохранения он снова узкий (при ошибке в форме остаётся раскрытым).
document.addEventListener('click',e=>{
 const b=e.target.closest?.('.sw .schedule-save');if(!b)return;const id=b.closest('form')?.dataset.id;if(!id)return;const was=JSON.stringify(swAll(id));
 setTimeout(()=>{if(JSON.stringify(swAll(id))!==was){swOpen.delete(id);render();}},0);
},true);
// Вход на страницу тренировки (главная, «Мои тренировки») — виджет узкий; «Добавить в расписание» открывает его сразу раскрытым.
{const before=openPanel;openPanel=function(panel){
 if(panel&&(panel.type==='template'||panel.type==='section')){swDraft.delete(panel.id);if(swKeep===panel.id)swOpen.add(panel.id);else{swOpen.delete(panel.id);if(swFocus?.templateId===panel.id)swFocus=null;}}
 swKeep=null;before(panel);
};}

/* Календарь в виджете (Астамур 12–15.12.2026, прототип «Один раз | Календарь»).
 * Хранение прежнее: каждый выбранный день — своё разовое расписание (mode 'once') этой тренировки со своим началом,
 * длительностью и напоминанием; несколько занятий в день — несколько таких записей. Формат данных не менялся.
 * Прежний повтор по дням недели (mode 'weekly') не трогаем: он показан строкой над календарём, его можно убрать. */
const swTab=new Map();     // страница → 'once' | 'cal' (до перезагрузки)
const swDraft=new Map();   // страница → несохранённый выбор дней
const swView={week:0,month:'',open:false};
function swAll(id){return state.schedules.filter(s=>s.templateId===id&&!s.archived);}
function swWeekly(id){return swAll(id).find(s=>s.mode==='weekly')||null;}
function swDates(id){const today=dayNow();return swAll(id).filter(s=>s.mode==='once'&&s.startDate>=today&&!state.occurrences?.[s.id+'@'+s.startDate]?.workoutId).sort((a,b)=>(a.startDate+a.time).localeCompare(b.startDate+b.time));}
// Расписание тренировки одной строкой: повтор, если он есть, иначе ближайшая дата.
templateSchedule=function(id){return swWeekly(id)||swDates(id)[0]||null;};
function swTabOf(id){return swTab.get(id)||(swWeekly(id)||swDates(id).length>1?'cal':'once');}
function swClock(t,add){const [h,m]=t.split(':').map(Number),x=((h*60+m+add)%1440+1440)%1440;return String(Math.floor(x/60)).padStart(2,'0')+':'+String(x%60).padStart(2,'0');}
function swSpan(a,b){const n=x=>Number(x.slice(0,2))*60+Number(x.slice(3,5));return ((n(b)-n(a))%1440+1440)%1440||1440;}
function swDraftOf(id){
 let d=swDraft.get(id);if(d)return d;
 d={days:new Map(),dropWeekly:false,last:'18:00'};
 for(const s of swDates(id)){const list=d.days.get(s.startDate)||[];list.push({id:s.id,s:s.time,m:s.minutes,r:s.reminder,n:s.note||''});d.days.set(s.startDate,list);d.last=s.time;}
 swDraft.set(id,d);return d;
}
function swMonday(ix){const today=dayNow();return plusDays(today,-((swWeekday(today)+6)%7)+ix*7);}
function swMonthName(ym){return swCap(new Intl.DateTimeFormat('ru-RU',{month:'long',timeZone:'UTC'}).format(new Date(ym+'-01T12:00:00Z')))+' '+ym.slice(0,4);}
function swMonthShift(ym,n){const d=new Date(ym+'-01T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+n);return d.toISOString().slice(0,7);}
function swCalHtml(t){
 const id=t.id,d=swDraftOf(id),today=dayNow(),w=d.dropWeekly?null:swWeekly(id),stored=swWeekly(id);
 const names=scheduleWeekdays.map(x=>x[1]);
 // 15.12 (Астамур, вариант «Кольца»): сегодня — тонкое кольцо, дни этой тренировки — белые, другие тренировки — точка, день открытой карточки — обводка.
 const busy=new Set(plannedOccurrences(swMonday(0),plusDays(today,400)).filter(o=>o.templateId!==id&&o.status!=='cancelled').map(o=>o.start.slice(0,10)));
 const cell=day=>{const past=day<today,on=d.days.has(day),ser=!!w&&!past&&scheduleDates(w,day,day).length>0;
  return `<button type="button" class="sw-day${day===today?' is-today':''}${on?' is-on':''}${ser?' is-series':''}${busy.has(day)?' is-busy':''}" data-sw-day="${day}" aria-pressed="${on}" ${past?'disabled':''}>${Number(day.slice(8))}</button>`;};
 let cal;
 if(swView.open){
  const ym=swView.month||today.slice(0,7),first=ym+'-01',last=plusDays(swMonthShift(ym,1)+'-01',-1);
  let g=names.map((n,i)=>`<button type="button" class="sw-wd" data-sw-col="${i}" aria-label="Все дни «${n}» этого месяца">${n}</button>`).join('')+'<span></span>'.repeat((swWeekday(first)+6)%7);
  for(let day=first;day<=last;day=plusDays(day,1))g+=cell(day);
  cal=`<div class="sw-month"><button type="button" class="icon-btn" data-sw-month="-1" aria-label="Предыдущий месяц" ${ym<=today.slice(0,7)?'disabled':''}>${icon('caret-right')}</button><b>${esc(swMonthName(ym))}</b><button type="button" class="icon-btn" data-sw-month="1" aria-label="Следующий месяц">${icon('caret-right')}</button></div><div class="sw-grid">${g}</div><button type="button" class="sw-grip" data-sw-fold aria-label="Свернуть в неделю"><i></i></button>`;
 }else{
  let weeks='';for(let ix=0;ix<26;ix++){const mon=swMonday(ix);let c=names.map(n=>`<span class="sw-wd">${n}</span>`).join('');for(let j=0;j<7;j++)c+=cell(plusDays(mon,j));weeks+=`<div class="sw-grid">${c}</div>`;}
  cal=`<div class="sw-month"><b data-sw-label>${esc(swMonthName(plusDays(swMonday(swView.week),6).slice(0,7)))}</b><small>листай недели вбок</small></div><div class="sw-weeks">${weeks}</div><button type="button" class="sw-grip" data-sw-unfold aria-label="Раскрыть месяц"><i></i></button>`;
 }
 const series=stored?`<div class="sw-series"><span><small>${d.dropWeekly?'Повтор уберётся при сохранении':'Повтор каждую неделю'}</small><b>${esc(stored.days.slice().sort((a,b)=>(a||7)-(b||7)).map(x=>scheduleWeekdays.find(y=>y[0]===x)?.[1]).join(' · ')+', '+stored.time)}</b></span><button type="button" class="text-btn" data-sw-weekly="${d.dropWeekly?'keep':'drop'}">${d.dropWeekly?'Вернуть':'Убрать'}</button></div>`:'';
 const remind=v=>PLAN_REMIND.map(o=>`<option value="${o.v}" ${Number(v)===o.v?'selected':''}>${o.v<0?'нет':o.t}</option>`).join('');
 const cards=[...d.days].sort((a,b)=>a[0].localeCompare(b[0])).map(([day,list])=>{
  const others=plannedOccurrences(day,day).filter(o=>o.status!=='cancelled'&&(o.templateId!==id||(w&&o.scheduleId===w.id)));
  return `<div class="sw-daycard" data-day="${day}"><div class="sw-dayhead"><span><b>${esc(t.title)}</b></span><button type="button" class="icon-btn" data-sw-del="${day}" aria-label="Убрать день">${icon('x')}</button></div>`
   +others.map(o=>`<span class="sw-other"><i>${esc(o.start.slice(11,16))}</i>${esc(o.templateId===id?'Повтор каждую неделю':o.title)}</span>`).join('')
   // 15.12 (Астамур): карточка во всю ширину, поля как в нашей форме: «Начало», «Конец», ниже строки «Напоминание · Длительность · Заметка».
   +list.map((x,j)=>`<div class="sw-mine">${list.length>1?`<div class="sw-mine-head"><button type="button" class="icon-btn" data-sw-sdel="${day}" data-j="${j}" aria-label="Убрать занятие">${icon('x')}</button></div>`:''}<label class="sw-fl">Начало · дата и время<input type="datetime-local" value="${esc(day+'T'+x.s)}" data-sw-f="s" data-day="${day}" data-j="${j}" required></label><label class="sw-fl">Конец · дата и время<input type="datetime-local" value="${esc(planAddMinutes(day+'T'+x.s,x.m))}" data-sw-f="e" data-day="${day}" data-j="${j}" required></label><div class="sw-rows"><label class="sw-row"><span>Напоминание</span><select data-sw-f="r" data-day="${day}" data-j="${j}">${remind(x.r)}</select></label><div class="sw-row"><span>Длительность</span><b>${esc(planDurText(x.m))}</b></div><label class="sw-row"><span>Заметка</span><input type="text" maxlength="2000" value="${esc(x.n||'')}" placeholder="Добавить" data-sw-f="n" data-day="${day}" data-j="${j}"></label></div></div>`).join('')
   +`<button type="button" class="button dashed sw-more" data-sw-add="${day}">${icon('plus')} Ещё занятие</button></div>`;}).join('');
 const any=d.days.size>0,had=swDates(id).length>0||!!stored;
 return `<div class="sw-cal" data-id="${esc(id)}">${series}<div class="sw-calbox">${cal}</div>`
  +(any?`<p class="sw-label">Дни и время</p><div class="sw-days">${cards}</div><p class="sw-hint">Листай дни вбок. В один день можно поставить несколько занятий.</p>`:`<p class="sw-hint">Нажми на дни тренировки. У каждого дня будет своё время.</p>`)
  +`<div class="plan-share plan-share-one"><button type="button" class="button" data-sw-save="calendar" ${any?'':'disabled'}>${icon('calendar-blank')} В календарь</button></div><div class="form-error" role="alert"></div>`
  +`<button type="button" class="button primary schedule-save" data-sw-save="1" ${any||had?'':'disabled'}>Сохранить</button></div>`;
}
// Перерисовать только календарь: прокрутка страницы, недель и карточек дней остаётся на месте.
function swCalPaint(id,toDay){
 const box=document.querySelector('.sw-cal'),t=templates().find(x=>x.id===id);if(!box||!t){render();return;}
 const left=box.querySelector('.sw-days')?.scrollLeft||0;
 box.outerHTML=swCalHtml(t);swCalMount();
 const days=document.querySelector('.sw-cal .sw-days');if(!days)return;
 const card=toDay&&days.querySelector(`[data-day="${toDay}"]`);
 days.scrollLeft=card?Math.max(0,card.offsetLeft-days.offsetLeft):left;
 swViewMark();
}
// Обводка в календаре у дня, чья карточка сейчас на виду.
function swViewMark(){
 const box=document.querySelector('.sw-cal'),days=box?.querySelector('.sw-days');if(!box)return;
 let day='';if(days){const mid=days.scrollLeft+days.clientWidth/2;for(const c of days.children){const l=c.offsetLeft-days.offsetLeft;if(mid>=l&&mid<l+c.offsetWidth+8){day=c.dataset.day;break;}}}
 box.querySelectorAll('.sw-day.is-view').forEach(b=>{if(b.dataset.swDay!==day)b.classList.remove('is-view');});
 if(day)box.querySelectorAll(`.sw-day[data-sw-day="${day}"]`).forEach(b=>b.classList.add('is-view'));
}
function swCalMount(){
 const strip=document.querySelector('.sw-cal .sw-days');if(strip&&!strip.dataset.swMounted){strip.dataset.swMounted='1';strip.addEventListener('scroll',swViewMark,{passive:true});swViewMark();}
 const weeks=document.querySelector('.sw-cal .sw-weeks');if(!weeks||weeks.dataset.swMounted)return;weeks.dataset.swMounted='1';
 weeks.scrollLeft=swView.week*weeks.clientWidth;
 weeks.addEventListener('scroll',()=>{if(!weeks.clientWidth)return;const ix=Math.round(weeks.scrollLeft/weeks.clientWidth);if(ix===swView.week)return;swView.week=ix;const label=weeks.parentElement.querySelector('[data-sw-label]');if(label)label.textContent=swMonthName(plusDays(swMonday(ix),6).slice(0,7));},{passive:true});
}
{const r=render;render=function(){r();swCalMount();};}
function swFold(open){swView.open=open;if(open)swView.month=plusDays(swMonday(swView.week),6).slice(0,7);else{const today=dayNow(),first=swView.month+'-01';swView.week=first<=today?0:Math.max(0,Math.min(25,Math.round((Date.parse(first)-Date.parse(swMonday(0)))/604800000)));}}
function swCalSave(id,exportIt){
 const d=swDraftOf(id),zone=scheduleZone(),writes=[],keep=new Set();
 for(const [day,list] of d.days)for(const x of list){
  if(!/^\d{2}:\d{2}$/.test(x.s)||!(x.m>=1&&x.m<=1440))throw new Error('Укажи начало и конец занятия.');
  const prior=x.id?state.schedules.find(s=>s.id===x.id):null,minutes=x.m;
  const same=prior&&prior.startDate===day&&prior.time===x.s&&prior.minutes===minutes&&prior.reminder===Number(x.r)&&(prior.note||'')===(x.n||'');
  writes.push([prior,same?prior:validateSchedule({...(prior||{}),id:prior?.id||sportId('schedule'),templateId:id,mode:'once',startDate:day,time:x.s,endDate:'',days:[],timeZone:prior?.timeZone||zone,minutes,note:String(x.n||'').slice(0,2000),reminder:Number(x.r),archived:false,revision:(prior?.revision||0)+1})]);
 }
 const old=swDates(id);
 for(const [prior,next] of writes){keep.add(next.id);if(prior===next)continue;if(prior)state.schedules[state.schedules.indexOf(prior)]=next;else state.schedules.push(next);}
 for(const s of old)if(!keep.has(s.id))s.archived=true;
 if(d.dropWeekly){const w=swWeekly(id);if(w)w.archived=true;}
 const left=swAll(id).length>0;
 swDraft.delete(id);swOpen.delete(id);persist();render();toast(left?'Расписание сохранено':'Убрано из расписания');
 if(exportIt&&left){const t=templates().find(x=>x.id===id);if(t)downloadPlan(t);}
}
// «В календарь» — один файл со всеми занятиями тренировки: повтор, если он есть, и каждая выбранная дата.
downloadPlan=function(t){
 const list=[swWeekly(t.id),...swDates(t.id)].filter(Boolean);if(!list.length)return;
 try{
  const parts=list.map(s=>scheduleCalendar(s)),zones=new Map();let events='';
  for(const p of parts){const a=p.indexOf('BEGIN:VTIMEZONE'),b=p.indexOf('BEGIN:VEVENT'),zone=p.slice(a,b),key=zone.split('\r\n')[1];if(!zones.has(key))zones.set(key,zone);events+=p.slice(b,p.lastIndexOf('END:VCALENDAR'));}
  const ics=parts[0].slice(0,parts[0].indexOf('BEGIN:VTIMEZONE'))+[...zones.values()].join('')+events+'END:VCALENDAR\r\n';
  const u=URL.createObjectURL(new Blob([ics],{type:'text/calendar;charset=utf-8'})),a=document.createElement('a');a.href=u;a.download='happy-sport-plan.ics';a.click();setTimeout(()=>URL.revokeObjectURL(u),10000);
  const at=new Date().toISOString();for(const s of list)s.exportedAt=at;persist();toast('Файл готов — открой его в календаре');
 }catch(e){toast(e.message);}
};
document.addEventListener('change',e=>{
 const i=e.target;if(i?.name==='swTab'){swTab.set(i.dataset.id,i.value);render();return;}
 const f=i?.dataset?.swF;if(!f)return;const id=i.closest('.sw-cal')?.dataset.id,d=id&&swDraftOf(id),x=d?.days.get(i.dataset.day)?.[Number(i.dataset.j)];if(!x)return;
 if(f==='r'){x.r=Number(i.value);return;}
 if(f==='n'){x.n=i.value;return;}
 if(!i.value)return;
 const day=i.dataset.day,v=i.value.slice(0,16);
 if(f==='s'){
  // Начало на другую дату — занятие переезжает в карточку того дня.
  const to=v.slice(0,10);x.s=v.slice(11,16);d.last=x.s;
  if(to!==day){if(to<dayNow()){toast('Эта дата уже прошла');swCalPaint(id);return;}const list=d.days.get(day);list.splice(Number(i.dataset.j),1);if(!list.length)d.days.delete(day);const dst=d.days.get(to)||[];dst.push(x);d.days.set(to,dst);swCalPaint(id,to);return;}
  swCalPaint(id);return;
 }
 const m=planDiffMinutes(day+'T'+x.s,v);
 if(!(m>=1))toast('Конец занятия раньше начала.');else if(m>1440)toast('Занятие — не длиннее суток.');else x.m=m;
 swCalPaint(id);
});
document.addEventListener('click',e=>{
 const b=e.target.closest?.('.sw-cal button');if(!b)return;const box=b.closest('.sw-cal'),id=box.dataset.id,d=swDraftOf(id),v=b.dataset,today=dayNow();
 const fresh=()=>[{s:d.last,m:60,r:30,n:''}];
 if(v.swDay){if(d.days.has(v.swDay))d.days.delete(v.swDay);else d.days.set(v.swDay,fresh());swCalPaint(id,d.days.has(v.swDay)?v.swDay:'');}
 else if(v.swCol!==undefined){const ym=swView.month,days=[];for(let day=ym+'-01';day.slice(0,7)===ym;day=plusDays(day,1))if((swWeekday(day)+6)%7===Number(v.swCol)&&day>=today)days.push(day);const all=days.length&&days.every(x=>d.days.has(x));for(const day of days){if(all)d.days.delete(day);else if(!d.days.has(day))d.days.set(day,fresh());}swCalPaint(id);}
 else if(v.swMonth){swView.month=swMonthShift(swView.month,Number(v.swMonth));swCalPaint(id);}
 else if(v.swUnfold!==undefined){swFold(true);swCalPaint(id);}
 else if(v.swFold!==undefined){swFold(false);swCalPaint(id);}
 else if(v.swDel){d.days.delete(v.swDel);swCalPaint(id);}
 else if(v.swSdel){const list=d.days.get(v.swSdel);list?.splice(Number(v.j),1);swCalPaint(id);}
 else if(v.swAdd){const list=d.days.get(v.swAdd),last=list[list.length-1],s=swClock(last.s,last.m+60);list.push({s,m:60,r:last.r,n:''});swCalPaint(id);}
 else if(v.swWeekly){d.dropWeekly=v.swWeekly==='drop';swCalPaint(id);}
 else if(v.swSave){try{swCalSave(id,v.swSave==='calendar');}catch(err){const target=document.querySelector('.sw-cal .form-error');if(target){target.textContent=err.message;target.scrollIntoView?.({block:'center',behavior:'smooth'});}}}
});
// Свайп по календарю: вниз — раскрыть месяц, вверх — свернуть в неделю (как в календаре телефона).
{let y0=null,x0=0;
 document.addEventListener('touchstart',e=>{const on=e.target.closest?.('.sw-calbox');y0=on&&e.touches.length===1?e.touches[0].clientY:null;x0=on?e.touches[0].clientX:0;},{passive:true});
 document.addEventListener('touchend',e=>{if(y0===null)return;const dy=e.changedTouches[0].clientY-y0,dx=e.changedTouches[0].clientX-x0;y0=null;if(Math.abs(dy)<40||Math.abs(dy)<Math.abs(dx))return;const id=document.querySelector('.sw-cal')?.dataset.id;if(!id)return;if(dy>0&&!swView.open){swFold(true);swCalPaint(id);}else if(dy<0&&swView.open){swFold(false);swCalPaint(id);}},{passive:true});
}
