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
 const form=`<form id="schedule-form" class="sw-form" data-id="${esc(id)}" ${s?`data-schedule-id="${esc(s.id)}"`:''}>${scheduleFields(s)}<button type="submit" class="button primary schedule-save">Сохранить</button></form>`;
 const nextBlock=next?`<div class="sw-next"><small>${esc(next.status==='cancelled'?'Отменена':focus===next?'Выбранное занятие':skipped?swCap(ruDateText(skipped.date))+' отменена · ближайшая':next.start.slice(0,10)!==next.date?'Перенесена с '+ruDateText(next.date):'Ближайшая')}</small><b>${esc(swWhen(next))}</b></div><div class="sw-actions"><span class="button sw-move">Перенести${swOverlayInput('datetime-local',next.id,next.start.slice(0,16),'move')}</span>${next.status==='cancelled'?`<button type="button" class="button" data-action="sw-restore" data-id="${esc(next.id)}">Вернуть</button>`:`<button type="button" class="button" data-action="sw-cancel" data-id="${esc(next.id)}">${sportSense('Отменить','занятие')}</button>`}</div>`:'';
 // 12.12 (Астамур): расписание есть — раздел сначала свёрнут в строку «Пн · Ср · Пт, 18:00 · ближайшая …», нажал — раскрылся.
 // 12.12 (Астамур, комментарий в лаборатории): со страницы тренировки раздел всегда сначала свёрнут в узкий виджет, и без расписания тоже.
 const open=swOpen.has(id)||!!focus;
 const when=s?(s.mode==='weekly'?s.days.slice().sort((a,b)=>(a||7)-(b||7)).map(d=>scheduleWeekdays.find(x=>x[0]===d)?.[1]).join(' · '):swCap(ruDateText(s.startDate)))+', '+s.time:'';
 // 12.12 (Астамур): вариант «узкий виджет» — расписание есть: под плеером узкая плашка «Пн · Ср · Пт, 18:00 · ближайшая …»,
 // нажал — раскрываются настройки; в раскрытом виде заголовок «Расписание ⌄» сворачивает обратно.
 if(!s&&!open)return `<section class="card sw sw-narrow" data-sw-template="${esc(id)}"><button type="button" class="sw-bar" data-action="sw-toggle" data-id="${esc(id)}" aria-expanded="false">${icon('calendar-blank')}<span class="sw-summary-text"><b>Расписание тренировки</b><small>Не запланировано</small></span>${icon('caret-right')}</button></section>`;
 if(s&&!open){
  // 12.12 (Астамур, комментарий): название «Расписание тренировки», под ним одна строка без дубля: дни и время серии либо дата разового; ближайшая — только если она перенесена или отменена.
  const odd=next&&(next.status==='cancelled'||next.start.slice(0,10)!==next.date||(s.mode==='weekly'&&next.start.slice(11,16)!==s.time));
  const sub=odd?(next.status==='cancelled'?'Отменена: ':'Ближайшая: ')+ruDateText(next.start.slice(0,10))+', '+next.start.slice(11,16):when;
  return `<section class="card sw sw-narrow" data-sw-template="${esc(id)}"><button type="button" class="sw-bar" data-action="sw-toggle" data-id="${esc(id)}" aria-expanded="false">${icon('calendar-blank')}<span class="sw-summary-text"><b>Расписание тренировки</b><small>${esc(sub)}</small></span>${icon('caret-right')}</button></section>`;
 }
 const title=`<button type="button" class="sw-title sw-fold" data-action="sw-toggle" data-id="${esc(id)}" aria-expanded="true">${icon('calendar-blank')}Расписание${icon('caret-right')}</button>`;
 return `<section class="card sw is-open" data-sw-template="${esc(id)}"><div class="sw-head">${title}<button type="button" class="sw-link" data-action="schedule-journal">Календарь${icon('caret-right')}</button></div>${form+nextBlock}</section>`;
}
function swMount(){
 const form=document.querySelector('.sw #schedule-form');if(!form||form.dataset.swMounted)return;form.dataset.swMounted='1';
 if(!form.dataset.scheduleId)setPlanMode(form,'once');mountPlanDrum(form);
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
 const t=e.target.closest?.('[data-action="sw-toggle"]');if(t){e.preventDefault();e.stopImmediatePropagation();const id=t.dataset.id;if(swOpen.has(id))swOpen.delete(id);else swOpen.add(id);if(swFocus?.templateId===id)swFocus=null;render();return;}
 const b=e.target.closest?.('[data-action="sw-restore"]');if(!b)return;e.preventDefault();e.stopImmediatePropagation();
 const o=resolveOccurrence(b.dataset.id);if(!o)return;storeOccurrence(o,{status:'planned'});swSave();
},true);
// «Сохранить» в раскрытом виджете — после удачного сохранения он снова узкий (при ошибке в форме остаётся раскрытым).
document.addEventListener('click',e=>{
 const b=e.target.closest?.('.sw .schedule-save');if(!b)return;const id=b.closest('form')?.dataset.id,was=JSON.stringify(swSchedule(id)||null);
 setTimeout(()=>{if(JSON.stringify(swSchedule(id)||null)!==was){swOpen.delete(id);render();}},0);
},true);
// Вход на страницу тренировки (главная, «Мои тренировки») — виджет узкий; «Добавить в расписание» открывает его сразу раскрытым.
{const before=openPanel;openPanel=function(panel){
 if(panel&&(panel.type==='template'||panel.type==='section')){if(swKeep===panel.id)swOpen.add(panel.id);else{swOpen.delete(panel.id);if(swFocus?.templateId===panel.id)swFocus=null;}}
 swKeep=null;before(panel);
};}
