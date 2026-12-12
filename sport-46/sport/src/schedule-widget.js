/* Виджет «Расписание» под «Начать» (Астамур 12.12.2026, концепт A «Неделя кружками»).
 * Лист «Расписание» снизу убран: всё про расписание тренировки — в виджете на её странице.
 * Кружки дней: нажал — день встал в серию или ушёл из неё. «Время» — время начала и длительность.
 * «Ближайшая»: «Перенести» меняет дату и время только этого дня, «Отменить» отменяет только его (в сообщении «Вернуть»).
 * Отменённый или перенесённый день на ближайшей неделе — кружок перечёркнут. «Календарь ›» пока ведёт в Журнал · Расписание:
 * сам календарь — отдельная работа. Хранение прежнее: серия в state.schedules, день — в state.occurrences. */
const SW_DURATIONS=[15,30,45,60,75,90,120,150,180,240];
const swDraft={};
function swSchedule(id){return typeof templateSchedule==='function'?templateSchedule(id):null;}
function swWeekday(day){return new Date(day+'T12:00:00Z').getUTCDay();}
function swCap(s){s=String(s||'');return s.charAt(0).toUpperCase()+s.slice(1);}
function swWhen(o){return swCap(ruDateText(o.start.slice(0,10)))+', '+o.start.slice(11,16);}
function swNowWall(zone){try{return wallInZone(new Date(),zone||scheduleZone()).slice(0,16);}catch{return localNow().slice(0,16);}}
function swOccurrences(id){
 const today=dayNow();
 return plannedOccurrences(today,plusDays(today,60)).filter(o=>o.templateId===id&&!o.workoutId&&o.start.slice(0,16)>=swNowWall(o.timeZone));
}
function swSettings(id){const s=swSchedule(id),d=swDraft[id]||{};return {time:s?.time||d.time||'18:00',minutes:s?.minutes||d.minutes||60};}
function swOverlayInput(type,id,value,extra=''){return `<input class="sw-native" type="${type}" data-ru-date="1" data-sw="${type==='time'?'time':extra}" data-id="${esc(id)}" value="${esc(value)}" aria-label="${type==='time'?'Время начала':'Дата и время'}">`;}
function swWidget(t){
 if(!t||t.recommended)return '';
 const id=t.id,s=swSchedule(id),today=dayNow(),weekly=s?.mode==='weekly',on=weekly?s.days:[],{time,minutes}=swSettings(id);
 const list=swOccurrences(id),week=plusDays(today,6);
 const off=new Set(list.filter(o=>o.date<=week&&(o.status==='cancelled'||o.status==='skipped'||o.start.slice(0,10)!==o.date)).map(o=>swWeekday(o.date)));
 const next=list.find(o=>o.status==='planned');
 const skipped=next&&list.find(o=>o.date<=week&&o.date<next.date&&(o.status==='cancelled'||o.status==='skipped'));
 const days=scheduleWeekdays.map(([d,name])=>`<button type="button" class="sw-day${on.includes(d)?' on':''}${off.has(d)&&on.includes(d)?' off':''}${swWeekday(today)===d?' today':''}" data-action="sw-day" data-id="${esc(id)}" data-day="${d}" aria-pressed="${on.includes(d)}">${name}</button>`).join('');
 const durations=SW_DURATIONS.includes(minutes)?SW_DURATIONS:[...SW_DURATIONS,minutes].sort((a,b)=>a-b);
 const timeRow=`<div class="sw-time${s?'':' is-draft'}"><span>Время</span><span class="sw-time-values"><span class="sw-hit"><b>${esc(time)}</b>${swOverlayInput('time',id,time)}</span><span class="sw-dot">·</span><span class="sw-hit"><b>${esc(planDurText(minutes))}</b><select class="sw-native" data-sw="minutes" data-id="${esc(id)}" aria-label="Длительность">${durations.map(m=>`<option value="${m}"${m===minutes?' selected':''}>${planDurText(m)}</option>`).join('')}</select></span></span></div>`;
 let body;
 if(next){
  const day=o=>swCap(ruDateText(o.date)),note=skipped?day(skipped)+' отменена · ближайшая':next.start.slice(0,10)!==next.date?'Перенесена с '+ruDateText(next.date):(s?.mode==='once'?'Один раз':'Ближайшая');
  body=`<div class="sw-next"><small>${esc(note)}</small><b>${esc(swWhen(next))}</b></div><div class="sw-actions"><span class="button sw-move">Перенести${swOverlayInput('datetime-local',next.id,next.start.slice(0,16),'move')}</span><button type="button" class="button" data-action="sw-cancel" data-id="${esc(next.id)}">Отменить</button></div>`;
 }else body=`<p class="sw-hint">Нажми на дни — тренировка встанет в расписание</p><span class="text-btn sw-once">Один раз, на дату${swOverlayInput('datetime-local',id,today+'T'+time,'once')}</span>`;
 return `<section class="card sw" data-sw-template="${esc(id)}"><div class="sw-head"><span class="sw-title">${icon('calendar-blank')}Расписание</span><button type="button" class="sw-link" data-action="schedule-journal">Календарь${icon('caret-right')}</button></div><div class="sw-days" role="group" aria-label="Дни недели">${days}</div>${timeRow}${body}</section>`;
}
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
 const t=templates().find(x=>x.id===id);if(!t)return;closeSheet();
 const type=baseTemplates.some(b=>b.id===id)?'section':'template';
 if(activePanel()?.type!==type||activePanel()?.id!==id){if(view!=='diary'&&!activePanel())goto('diary');openPanel({type,id});}
 requestAnimationFrame(()=>document.querySelector('.sw')?.scrollIntoView?.({block:'nearest',behavior:'smooth'}));
};
function swSave(){persist();render();}
function swWrite(prior,next){
 validateSchedule(next);
 if(prior&&prior.id===next.id)state.schedules[state.schedules.indexOf(prior)]=next;else{if(prior)prior.archived=true;state.schedules.push(next);}
}
function swNewSchedule(id,mode,fields){const {time,minutes}=swSettings(id),prior=swSchedule(id);return {id:sportId('schedule'),templateId:id,mode,startDate:dayNow(),time,endDate:'',days:[],timeZone:scheduleZone(),minutes,note:prior?.note||'',reminder:prior?.reminder??30,revision:0,archived:false,...fields};}
function swToggleDay(id,d){
 const s=swSchedule(id);
 if(s?.mode==='weekly'){
  const days=s.days.includes(d)?s.days.filter(x=>x!==d):[...s.days,d];
  if(!days.length){s.archived=true;swSave();toast('Убрано из расписания',()=>{s.archived=false;swSave();});return;}
  swWrite(s,{...s,days,revision:(s.revision||0)+1});
 }else swWrite(s,swNewSchedule(id,'weekly',{days:[d]}));
 swSave();
}
document.addEventListener('click',e=>{
 const b=e.target.closest?.('[data-action="sw-day"],[data-action="sw-cancel"]');if(!b)return;
 e.preventDefault();e.stopImmediatePropagation();
 try{
  if(b.dataset.action==='sw-day'){swToggleDay(b.dataset.id,Number(b.dataset.day));return;}
  const o=resolveOccurrence(b.dataset.id);if(!o)return;const s=state.schedules.find(x=>x.id===o.scheduleId);
  if(s?.mode==='once'){s.archived=true;swSave();toast('Убрано из расписания',()=>{s.archived=false;swSave();});return;}
  const before=state.occurrences[o.id]?clone(state.occurrences[o.id]):null,label=swCap(ruDateText(o.date));
  storeOccurrence(o,{status:'cancelled'});swSave();
  toast(label+' отменена',()=>{if(before)state.occurrences[o.id]=before;else delete state.occurrences[o.id];swSave();});
 }catch(err){toast(err.message);}
},true);
// Невидимые системные поля поверх «Время», длительности, «Перенести» и «Один раз»: нажатие открывает выбор телефона.
document.addEventListener('click',e=>{const i=e.target.closest?.('.sw-native');if(i&&i.tagName==='INPUT'){try{i.showPicker?.();}catch{}}},true);
document.addEventListener('change',e=>{
 const i=e.target.closest?.('.sw-native');if(!i)return;e.stopImmediatePropagation();
 try{
  const id=i.dataset.id,kind=i.dataset.sw,v=i.value;if(!v)return;
  if(kind==='time'||kind==='minutes'){
   const s=swSchedule(id),field=kind==='time'?{time:v.slice(0,5)}:{minutes:Number(v)};
   if(!s){swDraft[id]={...swSettings(id),...field};render();return;}
   swWrite(s,{...s,...field,revision:(s.revision||0)+1});swSave();return;
  }
  if(kind==='once'){swWrite(swSchedule(id),swNewSchedule(id,'once',{startDate:v.slice(0,10),time:v.slice(11,16)}));swSave();return;}
  if(kind==='move'){
   const o=resolveOccurrence(id);if(!o)return;const s=state.schedules.find(x=>x.id===o.scheduleId),start=v.slice(0,16);zonedInstant(start,o.timeZone||scheduleZone());
   if(s?.mode==='once'){swWrite(s,{...s,startDate:start.slice(0,10),time:start.slice(11,16),revision:(s.revision||0)+1});swSave();return;}
   const before=state.occurrences[o.id]?clone(state.occurrences[o.id]):null;
   storeOccurrence(o,{start,status:'planned'});swSave();
   toast('Перенесено',()=>{if(before)state.occurrences[o.id]=before;else delete state.occurrences[o.id];swSave();});
  }
 }catch(err){toast(err.message);render();}
},true);
