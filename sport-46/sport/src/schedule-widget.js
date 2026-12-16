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
 const tabs=swTabsHtml(id,tab);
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
 // 15.12 (Астамур): в «Календаре» блок «Ближайшая · Перенести · Отменить» не нужен — есть дни, «Заменить» и «Удалить».
 const title=swTitleHtml(id);
 // 16.12 (Астамур, вариант 2): во вкладке «Календарь» календарь — своя карточка, занятия дня — отдельные карточки под ней, как упражнения.
 if(tab==='cal')return `<section class="sw is-open is-cal" data-sw-template="${esc(id)}">${swCalHtml(t)}</section>`;
 return `<section class="card sw is-open" data-sw-template="${esc(id)}"><div class="sw-head">${title}</div>${form+(tab==='cal'?'':nextBlock)}</section>`;
}
// 16.12 (Астамур, концепт 2 «как в Журнале», во всю ширину): «Один раз · Неделя · значок календаря» маленькими пилюлями из журнала (hp-seg).
// «Неделя» — полоса недель, значок — месяц; полоска-ручка под календарём больше не нужна.
const swCalSvg='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4.5" width="18" height="16.5" rx="4"/><path d="M8 2.5v4M16 2.5v4M3 10h18"/></svg>';
function swTabsHtml(id,tab){const on=tab==='once'?'once':swView.open?'month':'week';
 return `<div class="hp-seg sw-seg" role="group" aria-label="Как запланировать">${[['once','Один раз'],['week','Неделя'],['month',swCalSvg,'Месяц']].map(([v,n,a])=>`<button type="button" data-sw-mode="${v}" data-id="${esc(id)}" class="${on===v?'on':''}" aria-pressed="${on===v}"${a?` aria-label="${a}"`:''}>${n}</button>`).join('')}</div>`;}
function swTitleHtml(id){return `<button type="button" class="sw-title sw-fold" data-action="sw-toggle" data-id="${esc(id)}" aria-expanded="true">${icon('calendar-blank')}Расписание${icon('caret-right')}</button>`;}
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
 * Хранение прежнее: каждое занятие — своё разовое расписание (mode 'once') со своим началом, длительностью,
 * напоминанием и заметкой; несколько занятий в день — несколько таких записей. Формат данных не менялся.
 * Прежний повтор по дням недели (mode 'weekly') не трогаем: он показан строкой над календарём, его можно убрать.
 * 15.12 (Астамур, карточка «А · Все тренировки дня»): под календарём — список всех занятий выбранного дня, этой
 * тренировки и других. Карточка свёрнута до названия и времени, нажатие на название раскрывает; свайп влево —
 * «Заменить», дальше «Удалить»; значок справа — перетащить, занятия меняются местами вместе со временем. */
const swTab=new Map();     // страница → 'once' | 'cal' (до перезагрузки)
const swDraft=new Map();   // страница → несохранённый выбор
const swView={week:0,month:'',open:false,day:''};
let swKey=0,swPick=null;
function swAll(id){return state.schedules.filter(s=>s.templateId===id&&!s.archived);}
function swWeekly(id){return swAll(id).find(s=>s.mode==='weekly')||null;}
function swUpcoming(s){return s.mode==='once'&&!s.archived&&s.startDate>=dayNow()&&!state.occurrences?.[s.id+'@'+s.startDate]?.workoutId;}
function swDates(id){return swAll(id).filter(swUpcoming).sort((a,b)=>(a.startDate+a.time).localeCompare(b.startDate+b.time));}
// Расписание тренировки одной строкой: повтор, если он есть, иначе ближайшая дата.
templateSchedule=function(id){return swWeekly(id)||swDates(id)[0]||null;};
function swTabOf(id){return swTab.get(id)||(swWeekly(id)||swDates(id).length>1?'cal':'once');}
function swClock(t,add){const [h,m]=t.split(':').map(Number),x=((h*60+m+add)%1440+1440)%1440;return String(Math.floor(x/60)).padStart(2,'0')+':'+String(x%60).padStart(2,'0');}
function swTitle(tid){return templates().find(t=>t.id===tid)?.title||'Тренировка';}
function swDraftOf(id){
 let d=swDraft.get(id);if(d)return d;
 d={days:new Map(),dropWeekly:false,last:'18:00',loaded:new Set()};
 // В черновике — предстоящие разовые занятия всех тренировок: в списке дня их можно менять местами, заменять и удалять.
 for(const s of state.schedules.filter(swUpcoming).sort((a,b)=>(a.startDate+a.time).localeCompare(b.startDate+b.time))){
  if(!templates().some(t=>t.id===s.templateId))continue;
  const list=d.days.get(s.startDate)||[];list.push({k:++swKey,id:s.id,t:s.templateId,s:s.time,m:s.minutes,r:s.reminder,n:s.note||''});d.days.set(s.startDate,list);d.loaded.add(s.id);if(s.templateId===id)d.last=s.time;
 }
 swDraft.set(id,d);swView.day=swDates(id)[0]?.startDate||'';return d;
}
function swMine(d,id,day){return (d.days.get(day)||[]).some(x=>x.t===id);}
function swMonday(ix){const today=dayNow();return plusDays(today,-((swWeekday(today)+6)%7)+ix*7);}
function swMonthName(ym){return swCap(new Intl.DateTimeFormat('ru-RU',{month:'long',timeZone:'UTC'}).format(new Date(ym+'-01T12:00:00Z')))+' '+ym.slice(0,4);}
function swMonthShift(ym,n){const d=new Date(ym+'-01T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+n);return d.toISOString().slice(0,7);}
const swHandle='<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h8"/><path d="M15.5 15.5h5l-2.5 3.5z" fill="currentColor" stroke-linejoin="round" stroke-width="1.2"/></svg>';
function swCalHtml(t){
 const id=t.id,d=swDraftOf(id),today=dayNow(),w=d.dropWeekly?null:swWeekly(id),stored=swWeekly(id);
 const names=scheduleWeekdays.map(x=>x[1]),sel=swView.day;
 // Отметки «Кольца»: сегодня — тонкое кольцо, дни этой тренировки — белые, другие тренировки — точка, выбранный день — обводка.
 const series=plannedOccurrences(swMonday(0),plusDays(today,400)).filter(o=>o.status!=='cancelled'&&state.schedules.find(s=>s.id===o.scheduleId)?.mode==='weekly'&&!(d.dropWeekly&&o.scheduleId===stored?.id));
 const cell=day=>{const past=day<today,on=swMine(d,id,day),ser=!!w&&!past&&series.some(o=>o.scheduleId===w.id&&o.start.slice(0,10)===day);
  const busy=(d.days.get(day)||[]).some(x=>x.t!==id)||series.some(o=>o.templateId!==id&&o.start.slice(0,10)===day);
  return `<button type="button" class="sw-day${day===today?' is-today':''}${on?' is-on':''}${ser?' is-series':''}${busy?' is-busy':''}${day===sel?' is-view':''}" data-sw-day="${day}" aria-pressed="${on}" ${past?'disabled':''}>${Number(day.slice(8))}</button>`;};
 let cal;
 if(swView.open){
  const ym=swView.month||today.slice(0,7),first=ym+'-01',last=plusDays(swMonthShift(ym,1)+'-01',-1);
  let g=names.map((n,i)=>`<button type="button" class="sw-wd" data-sw-col="${i}" aria-label="Все дни «${n}» этого месяца">${n}</button>`).join('')+'<span></span>'.repeat((swWeekday(first)+6)%7);
  for(let day=first;day<=last;day=plusDays(day,1))g+=cell(day);
  cal=`<div class="sw-month"><button type="button" class="icon-btn" data-sw-month="-1" aria-label="Предыдущий месяц" ${ym<=today.slice(0,7)?'disabled':''}>${icon('caret-right')}</button><b>${esc(swMonthName(ym))}</b><button type="button" class="icon-btn" data-sw-month="1" aria-label="Следующий месяц">${icon('caret-right')}</button></div><div class="sw-grid">${g}</div>`;
 }else{
  let weeks='';for(let ix=0;ix<26;ix++){const mon=swMonday(ix);let c=names.map(n=>`<span class="sw-wd">${n}</span>`).join('');for(let j=0;j<7;j++)c+=cell(plusDays(mon,j));weeks+=`<div class="sw-grid">${c}</div>`;}
  cal=`<div class="sw-month"><b data-sw-label>${esc(swMonthName(plusDays(swMonday(swView.week),6).slice(0,7)))}</b><small>листай недели вбок</small></div><div class="sw-weeks">${weeks}</div>`;
 }
 const seriesRow=stored?`<div class="sw-series"><span><small>${d.dropWeekly?'Повтор уберётся при сохранении':'Повтор каждую неделю'}</small><b>${esc(stored.days.slice().sort((a,b)=>(a||7)-(b||7)).map(x=>scheduleWeekdays.find(y=>y[0]===x)?.[1]).join(' · ')+', '+stored.time)}</b></span><button type="button" class="text-btn" data-sw-weekly="${d.dropWeekly?'keep':'drop'}">${d.dropWeekly?'Вернуть':'Убрать'}</button></div>`:'';
 const remind=v=>PLAN_REMIND.map(o=>`<option value="${o.v}" ${Number(v)===o.v?'selected':''}>${o.v<0?'нет':o.t}</option>`).join('');
 let listHtml='';
 if(sel){
  const list=(d.days.get(sel)||[]).slice().sort((a,b)=>a.s.localeCompare(b.s));
  const locked=series.filter(o=>o.start.slice(0,10)===sel).map(o=>`<div class="sw-item is-locked"><div class="sw-itemcard"><div class="sw-itemhead"><span class="sw-itemname"><b>${esc(o.title)}</b><small>${esc(o.start.slice(11,16))} – ${esc(swClock(o.start.slice(11,16),o.minutes||60))} · повтор каждую неделю</small></span></div></div></div>`).join('');
  listHtml=locked+list.map(x=>`<div class="sw-item" data-k="${x.k}"><div class="sw-acts"><button type="button" class="sw-act-del" data-sw-kill="${x.k}" tabindex="-1">Удалить</button><button type="button" class="sw-act-rep" data-sw-rep="${x.k}" tabindex="-1">Заменить</button></div><div class="sw-itemcard${x.open?' is-open':''}"><div class="sw-itemhead"><button type="button" class="sw-itemname" data-sw-open="${x.k}" aria-expanded="${!!x.open}"><b>${esc(swTitle(x.t))}</b><small>${esc(x.s)} – ${esc(swClock(x.s,x.m))}</small></button><span class="sw-handle" data-sw-drag="${x.k}" role="button" tabindex="0" aria-label="Перетащить: ${esc(swTitle(x.t))}">${swHandle}</span></div>`
   +(x.open?`<div class="sw-mine"><label class="sw-fl">Начало · дата и время<input type="datetime-local" value="${esc(sel+'T'+x.s)}" data-sw-f="s" data-k="${x.k}" required></label><label class="sw-fl">Конец · дата и время<input type="datetime-local" value="${esc(planAddMinutes(sel+'T'+x.s,x.m))}" data-sw-f="e" data-k="${x.k}" required></label><div class="sw-rows"><label class="sw-row"><span>Напоминание</span><select data-sw-f="r" data-k="${x.k}">${remind(x.r)}</select></label><div class="sw-row"><span>Длительность</span><b>${esc(planDurText(x.m))}</b></div><label class="sw-row"><span>Заметка</span><input type="text" maxlength="2000" value="${esc(x.n||'')}" placeholder="Добавить" data-sw-f="n" data-k="${x.k}"></label></div></div>`:'')
   +`</div></div>`).join('');
  listHtml=`<div class="sw-list">${listHtml}<button type="button" class="button sw-more" data-sw-add="${sel}">${icon('plus')} Ещё занятие</button></div>`;
 }else listHtml=`<p class="sw-hint">Нажми на дни тренировки. У каждого дня будет своё время.</p>`;
 const any=[...d.days.values()].some(l=>l.length>0),had=d.loaded.size>0||!!stored;
 return `<div class="sw-cal" data-id="${esc(id)}"><div class="card sw-calcard"><div class="sw-head">${swTitleHtml(id)}</div>${swTabsHtml(id,'cal')}${seriesRow}<div class="sw-calbox">${cal}</div></div>${listHtml}`
  +`<div class="form-error" role="alert"></div>`
  +`<button type="button" class="button primary schedule-save" data-sw-save="1" ${any||had?'':'disabled'}>Сохранить</button></div>`;
}
// Перерисовать только календарь: прокрутка страницы и недель остаётся на месте.
function swCalPaint(id){
 const box=document.querySelector('.sw-cal'),t=templates().find(x=>x.id===id);if(!box||!t){render();return;}
 box.outerHTML=swCalHtml(t);swCalMount();
}
function swCalMount(){
 const weeks=document.querySelector('.sw-cal .sw-weeks');if(!weeks||weeks.dataset.swMounted)return;weeks.dataset.swMounted='1';
 weeks.scrollLeft=swView.week*weeks.clientWidth;
 weeks.addEventListener('scroll',()=>{if(!weeks.clientWidth)return;const ix=Math.round(weeks.scrollLeft/weeks.clientWidth);if(ix===swView.week)return;swView.week=ix;const label=weeks.parentElement.querySelector('[data-sw-label]');if(label)label.textContent=swMonthName(plusDays(swMonday(ix),6).slice(0,7));},{passive:true});
}
{const r=render;render=function(){r();swCalMount();};}
function swFold(open){swView.open=open;if(open)swView.month=plusDays(swMonday(swView.week),6).slice(0,7);else{const today=dayNow(),first=swView.month+'-01';swView.week=first<=today?0:Math.max(0,Math.min(25,Math.round((Date.parse(first)-Date.parse(swMonday(0)))/604800000)));}}
function swFind(d,k){for(const [day,list] of d.days){const j=list.findIndex(x=>x.k===Number(k));if(j>=0)return {day,list,j,x:list[j]};}return null;}
function swDrop(d,hit){hit.list.splice(hit.j,1);if(!hit.list.length)d.days.delete(hit.day);}
// После «Сохранить» календарь остаётся раскрытым: человек добавляет занятия дальше (Астамур 15.12.2026).
// 16.12 (Астамур): карточка занятия раскрывается и сворачивается плавно — и по нажатию, и после «Сохранить».
// Сворачивание: сначала карточка плавно закрывается до строки с названием, потом перерисовка.
// Раскрытие: после перерисовки карточка растёт от прежней высоты до полной, содержимое открывается сверху вниз.
const swCalm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
function swFoldTo(card,to,done){
 const from=card.getBoundingClientRect().height;if(Math.abs(from-to)<2){done&&done();return;}
 card.style.height=from+'px';card.classList.add('is-folding');card.getBoundingClientRect();card.style.height=to+'px';
 let end=false;const fin=()=>{if(end)return;end=true;card.classList.remove('is-folding');card.style.removeProperty('height');done&&done();};
 card.addEventListener('transitionend',ev=>{if(ev.target===card&&ev.propertyName==='height')fin();});setTimeout(fin,700);
}
function swCollapseThen(run,cards){
 cards=(cards||[...document.querySelectorAll('.sw-list .sw-itemcard.is-open')]).filter(Boolean);if(!cards.length||swCalm()){run();return;}
 let left=cards.length;const next=()=>{if(--left===0)run();};
 for(const c of cards){const head=c.querySelector('.sw-itemhead'),cs=getComputedStyle(c),top=c.getBoundingClientRect().top;
  c.style.height=c.getBoundingClientRect().height+'px';c.classList.add('is-folding');c.getBoundingClientRect();
  const to=head.getBoundingClientRect().bottom-top+parseFloat(cs.paddingTop)+parseFloat(cs.borderBottomWidth);
  let end=false;const fin=()=>{if(end)return;end=true;next();};
  c.addEventListener('transitionend',ev=>{if(ev.target===c&&ev.propertyName==='height')fin();});setTimeout(fin,700);c.style.height=to+'px';}
}
function swExpandAfter(run){
 const cards=()=>[...document.querySelectorAll('.sw-list .sw-itemcard')],before=cards().map(e=>e.getBoundingClientRect().height);run();
 if(swCalm())return;cards().forEach((c,i)=>{const from=before[i],to=c.getBoundingClientRect().height;if(from==null||to-from<2)return;c.style.height=from+'px';swFoldTo(c,to);});
}
function swCalSave(id,exportIt,smooth){
 const d=swDraftOf(id),zone=scheduleZone(),writes=[],keep=new Set();
 for(const [day,list] of d.days)for(const x of list){
  if(!/^\d{2}:\d{2}$/.test(x.s)||!(x.m>=1&&x.m<=1440))throw new Error('Укажи начало и конец занятия.');
  const prior=x.id?state.schedules.find(s=>s.id===x.id):null,note=String(x.n||'').slice(0,2000);
  const same=prior&&prior.templateId===x.t&&prior.startDate===day&&prior.time===x.s&&prior.minutes===x.m&&prior.reminder===Number(x.r)&&(prior.note||'')===note;
  writes.push([prior,same?prior:validateSchedule({...(prior||{}),id:prior?.id||sportId('schedule'),templateId:x.t,mode:'once',startDate:day,time:x.s,endDate:'',days:[],timeZone:prior?.timeZone||zone,minutes:x.m,note,reminder:Number(x.r),archived:false,revision:(prior?.revision||0)+1})]);
 }
 for(const [prior,next] of writes){keep.add(next.id);if(prior===next)continue;if(prior)state.schedules[state.schedules.indexOf(prior)]=next;else state.schedules.push(next);}
 for(const s of state.schedules)if(d.loaded.has(s.id)&&!keep.has(s.id))s.archived=true;
 if(d.dropWeekly){const w=swWeekly(id);if(w)w.archived=true;}
 const left=swAll(id).length>0;
 persist();
 const fin=()=>{
  {const day=swView.day;swDraft.delete(id);swDraftOf(id);if(day)swView.day=day;} // выбранный день остаётся на виду и после «Заменить»
  render();toast(left||writes.length?'Расписание сохранено':'Убрано из расписания');
  if(exportIt&&left){const t=templates().find(x=>x.id===id);if(t)downloadPlan(t);}
 };
 if(smooth)swCollapseThen(fin);else fin();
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
 const f=i?.dataset?.swF;if(!f)return;const id=i.closest('.sw-cal')?.dataset.id,d=id&&swDraftOf(id),hit=d&&swFind(d,i.dataset.k);if(!hit)return;const x=hit.x,day=hit.day;
 if(f==='r'){x.r=Number(i.value);return;}
 if(f==='n'){x.n=i.value;return;}
 if(!i.value)return;
 const v=i.value.slice(0,16);
 if(f==='s'){
  // Начало на другую дату — занятие переезжает в тот день.
  const to=v.slice(0,10);
  if(to<dayNow()){toast('Эта дата уже прошла');swCalPaint(id);return;}
  x.s=v.slice(11,16);if(x.t===id)d.last=x.s;
  if(to!==day){swDrop(d,hit);const dst=d.days.get(to)||[];dst.push(x);d.days.set(to,dst);swView.day=to;}
  swCalPaint(id);return;
 }
 const m=planDiffMinutes(day+'T'+x.s,v);
 if(!(m>=1))toast('Конец занятия раньше начала.');else if(m>1440)toast('Занятие — не длиннее суток.');else x.m=m;
 swCalPaint(id);
});
let swDragged=false;
document.addEventListener('click',e=>{
 const pick=e.target.closest?.('[data-sw-pick]');
 if(pick&&swPick){const d=swDraft.get(swPick.id),hit=d&&swFind(d,swPick.k);const id=swPick.id;swPick=null;closeSheet();if(hit){hit.x.t=pick.dataset.swPick;swCalPaint(id);}return;}
 const b=e.target.closest?.('.sw-cal button');if(!b)return;if(swDragged){swDragged=false;return;}
 const box=b.closest('.sw-cal'),id=box.dataset.id,d=swDraftOf(id),v=b.dataset,today=dayNow();
 const add=day=>{const list=d.days.get(day)||[],last=list.filter(x=>x.t===id).sort((a,b)=>a.s.localeCompare(b.s)).pop(),s=last?swClock(last.s,last.m+60):d.last;for(const l of d.days.values())for(const x of l)x.open=false;list.push({k:++swKey,t:id,s,m:60,r:30,n:'',open:true});d.days.set(day,list);};
 if(v.swDay){if(!swMine(d,id,v.swDay))add(v.swDay);swView.day=v.swDay;swCalPaint(id);}
 else if(v.swCol!==undefined){const ym=swView.month,days=[];for(let day=ym+'-01';day.slice(0,7)===ym;day=plusDays(day,1))if((swWeekday(day)+6)%7===Number(v.swCol)&&day>=today)days.push(day);for(const day of days)if(!swMine(d,id,day))add(day);for(const l of d.days.values())for(const x of l)x.open=false;swCalPaint(id);}
 else if(v.swMonth){swView.month=swMonthShift(swView.month,Number(v.swMonth));swCalPaint(id);}
 else if(v.swUnfold!==undefined){swFold(true);swCalPaint(id);}
 else if(v.swFold!==undefined){swFold(false);swCalPaint(id);}
 else if(v.swOpen){const hit=swFind(d,v.swOpen);if(hit){const sw=b.closest('.sw-item');if(sw?.dataset.swipe){sw.dataset.swipe='';sw.classList.remove('is-swiped');sw.style.removeProperty('--sw-swipe');return;}{const card=document.querySelector(`.sw-item[data-k="${hit.x.k}"] .sw-itemcard`),go=()=>{hit.x.open=!hit.x.open;swCalPaint(id);};if(hit.x.open)swCollapseThen(go,[card]);else swExpandAfter(go);}}}
 else if(v.swKill){const hit=swFind(d,v.swKill);if(hit){swDrop(d,hit);swCalPaint(id);}}
 else if(v.swRep){swPick={id,k:v.swRep};const hit=swFind(d,v.swRep);openSheet('Заменить тренировку',`<div class="section-list">${templates().filter(t=>!t.recommended&&t.id!==hit?.x.t).map(t=>`<button class="card section-row" data-sw-pick="${esc(t.id)}"><span class="symbol">${icon(workoutIconName(t))}</span><span><b>${esc(t.title)}</b></span></button>`).join('')}</div>`);}
 else if(v.swAdd){add(v.swAdd);swCalPaint(id);}
 else if(v.swWeekly){d.dropWeekly=v.swWeekly==='drop';swCalPaint(id);}
 else if(v.swSave){try{swCalSave(id,v.swSave==='calendar',true);}catch(err){const target=document.querySelector('.sw-cal .form-error');if(target){target.textContent=err.message;target.scrollIntoView?.({block:'center',behavior:'smooth'});}}}
});
// Свайп карточки занятия влево: 1-я ступень — «Заменить», 2-я — «Удалить». Значок справа — перетаскивание:
// занятия меняются местами, время остаётся за местом в списке.
{let g=null;
 const widths=item=>{const del=item.querySelector('.sw-act-del').offsetWidth+8,rep=item.querySelector('.sw-act-rep').offsetWidth+8;return [rep,rep+del];};
 document.addEventListener('pointerdown',e=>{
  const drag=e.target.closest?.('.sw-cal [data-sw-drag]');
  // Значок: нажал — карточка раскрылась или свернулась; повёл вбок — свайп; повёл вверх или вниз — перестановка.
  if(drag){const item=drag.closest('.sw-item');g={kind:'handle',item,handle:drag,x:e.clientX,y:e.clientY,dy:0,dx:0,on:false,base:-(Number(item.dataset.swipe)||0)};try{drag.setPointerCapture(e.pointerId);}catch{}e.preventDefault();return;}
  const head=e.target.closest?.('.sw-cal .sw-item:not(.is-locked) .sw-itemhead');if(!head||e.button>0)return;
  const item=head.closest('.sw-item');g={kind:'swipe',item,x:e.clientX,y:e.clientY,on:false,base:-(Number(item.dataset.swipe)||0),dx:0};
 },true);
 document.addEventListener('pointermove',e=>{
  if(!g)return;
  if(g.kind==='handle'){const dx=e.clientX-g.x,dy=e.clientY-g.y;if(Math.abs(dx)<8&&Math.abs(dy)<8)return;if(Math.abs(dx)>Math.abs(dy)){g.kind='swipe';}else{g.kind='drag';g.item.classList.add('is-dragging');}}
  if(g.kind==='drag'){g.dy=e.clientY-g.y;g.item.style.transform=`translateY(${g.dy}px)`;e.preventDefault();return;}
  const dx=e.clientX-g.x,dy=e.clientY-g.y;
  if(!g.on){if(Math.abs(dx)<8||Math.abs(dx)<Math.abs(dy))return;g.on=true;g.item.classList.add('is-swiping');}
  g.dx=dx;const max=widths(g.item)[1];g.item.style.setProperty('--sw-swipe',Math.min(0,Math.max(g.base+dx,-max))+'px');
 },{capture:true,passive:false});
 const end=()=>{
  const h=g;g=null;if(!h)return;
  if(h.kind==='handle'){const box=h.item.closest('.sw-cal'),id=box?.dataset.id,d=id&&swDraft.get(id),hit=d&&swFind(d,h.item.dataset.k);if(!hit)return;if(h.item.classList.contains('is-swiped')){h.item.dataset.swipe='';h.item.classList.remove('is-swiped');h.item.style.removeProperty('--sw-swipe');return;}{const card=document.querySelector(`.sw-item[data-k="${hit.x.k}"] .sw-itemcard`),go=()=>{hit.x.open=!hit.x.open;swCalPaint(id);};if(hit.x.open)swCollapseThen(go,[card]);else swExpandAfter(go);}return;}
  if(h.kind==='drag'){
   h.item.classList.remove('is-dragging');h.item.style.transform='';
   const box=h.item.closest('.sw-cal'),id=box?.dataset.id,d=id&&swDraft.get(id);if(!d||Math.abs(h.dy)<12)return;
   const items=[...box.querySelectorAll('.sw-item[data-k]')],from=items.indexOf(h.item),mid=h.item.offsetTop+h.item.offsetHeight/2+h.dy;
   let to=items.filter(x=>x!==h.item&&x.offsetTop+x.offsetHeight/2<mid).length;if(to===from)return;
   const list=d.days.get(swView.day);if(!list)return;
   const order=items.map(x=>list.find(y=>y.k===Number(x.dataset.k))),times=order.map(x=>x.s),moved=order.splice(from,1)[0];order.splice(to,0,moved);
   order.forEach((x,ix)=>{x.s=times[ix];});swDragged=true;setTimeout(()=>{swDragged=false;},0);swCalPaint(id);return;
  }
  if(!h.on)return;
  h.item.classList.remove('is-swiping');const [a,b]=widths(h.item),pos=-(h.base+h.dx),step=pos>a+(b-a)/2?b:pos>a/2?a:0;
  document.querySelectorAll('.sw-item.is-swiped').forEach(x=>{if(x!==h.item){x.dataset.swipe='';x.classList.remove('is-swiped');x.style.removeProperty('--sw-swipe');}});
  h.item.dataset.swipe=step||'';h.item.classList.toggle('is-swiped',!!step);if(step)h.item.style.setProperty('--sw-swipe',-step+'px');else h.item.style.removeProperty('--sw-swipe');
  swDragged=true;setTimeout(()=>{swDragged=false;},0);
 };
 document.addEventListener('pointerup',end,true);document.addEventListener('pointercancel',end,true);
}
// Свайп по календарю: вниз — раскрыть месяц, вверх — свернуть в неделю (как в календаре телефона).
document.addEventListener('click',e=>{
 const b=e.target.closest?.('[data-sw-mode]');if(!b)return;e.preventDefault();e.stopImmediatePropagation();
 const id=b.dataset.id,mode=b.dataset.swMode,was=swTabOf(id);
 if(mode==='once'){swTab.set(id,'once');render();return;}
 swTab.set(id,'cal');if((mode==='month')!==!!swView.open)swFold(mode==='month');
 if(was==='cal')swCalPaint(id);else render();
},true);
{let y0=null,x0=0;
 document.addEventListener('touchstart',e=>{const on=e.target.closest?.('.sw-calbox');y0=on&&e.touches.length===1?e.touches[0].clientY:null;x0=on?e.touches[0].clientX:0;},{passive:true});
 document.addEventListener('touchend',e=>{if(y0===null)return;const dy=e.changedTouches[0].clientY-y0,dx=e.changedTouches[0].clientX-x0;y0=null;if(Math.abs(dy)<40||Math.abs(dy)<Math.abs(dx))return;const id=document.querySelector('.sw-cal')?.dataset.id;if(!id)return;if(dy>0&&!swView.open){swFold(true);swCalPaint(id);}else if(dy<0&&swView.open){swFold(false);swCalPaint(id);}},{passive:true});
}
