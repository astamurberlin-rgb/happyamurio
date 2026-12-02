/* Расписание сериями (Астамур, 02.12.2026).
 * Главная: одна карточка на тренировку с расписанием, а не строка на каждый день; не больше трёх, по ближайшему
 *   занятию. Под названием — когда следующее («Сегодня, 07:30»), справа на той же строке бирочка дней.
 *   «Всё ›» в заголовке открывает Журнал на вкладке «Расписание».
 * Журнал: переключатель «Журнал · Расписание · Замеры». «Расписание» — неделя полосой (точка = тренировка в этот
 *   день), «Повторяются» (серии по дням недели), «Разово» и «Запланировать тренировку».
 * Бирочка: все 7 дней — «Каждый день», один день — «По субботам», иначе выбранные дни «Ср · Пт».
 * Нажатие на карточку главной открывает ближайшее занятие (как раньше строка), в Журнале — расписание тренировки. */
const schedWeekOrder=[1,2,3,4,5,6,0];
const schedShort={1:'Пн',2:'Вт',3:'Ср',4:'Чт',5:'Пт',6:'Сб',0:'Вс'};
const schedEvery={1:'По понедельникам',2:'По вторникам',3:'По средам',4:'По четвергам',5:'По пятницам',6:'По субботам',0:'По воскресеньям'};
const schedDayWord={1:'Понедельник',2:'Вторник',3:'Среда',4:'Четверг',5:'Пятница',6:'Суббота',0:'Воскресенье'};
function schedRuleText(s){
 if(s?.mode!=='weekly')return '';
 const days=schedWeekOrder.filter(d=>(s.days||[]).includes(d));
 if(days.length===7)return 'Каждый день';
 if(days.length===1)return schedEvery[days[0]];
 return days.map(d=>schedShort[d]).join(' · ');
}
function schedWhenText(o){
 const date=o.start.slice(0,10),time=o.start.slice(11,16),today=dayNow();
 if(date===today)return 'Сегодня, '+time;
 if(date===plusDays(today,1))return 'Завтра, '+time;
 if(date<=plusDays(today,6))return schedDayWord[new Date(date+'T12:00:00').getDay()]+', '+time;
 return dateLabel(date)+', '+time;
}
// Ближайшее занятие каждой живой серии: прошедшие сегодня и отменённые/сделанные не берём, идущее — берём.
function schedNextBySeries(days=60){
 const now=localNow().slice(0,16),live=new Set(state.schedules.filter(s=>!s.archived).map(s=>s.id)),seen=new Map();
 for(const o of plannedOccurrences(dayNow(),plusDays(dayNow(),days))){
  if(!live.has(o.scheduleId)||seen.has(o.scheduleId))continue;
  const going=state.active?.occurrenceId===o.id;
  if(!going&&(o.status!=='planned'||o.start.slice(0,16)<now))continue;
  seen.set(o.scheduleId,o);
 }
 return [...seen.values()].sort((a,b)=>a.start.localeCompare(b.start));
}
function schedCard(o,action){
 const t=templates().find(t=>t.id===o.templateId),s=state.schedules.find(s=>s.id===o.scheduleId);
 const rule=schedRuleText(s),going=state.active?.occurrenceId===o.id,when=going?'Идёт сейчас':schedWhenText(o),hot=going||o.start.slice(0,10)===dayNow();
 const target=action==='plan-template'?o.templateId:o.id;
 return `<button class="card section-row occurrence-row sched-card" data-action="${action}" data-id="${esc(target)}"><span class="symbol">${icon(t?workoutIconName(t):'calendar-blank')}</span><span class="sched-text"><b>${esc(o.title)}</b><small><span class="${hot?'sched-hot':''}">${esc(when)}</span>${rule?`<span class="sched-tag">${esc(rule)}</span>`:''}</small></span></button>`;
}
const schedPlanButton=()=>`<button class="card section-row create-workout plan-placeholder" data-action="plan-workout">${icon('calendar-blank')}<b>Запланировать тренировку</b></button>`;
{const diaryBeforeSeries=renderDiary;
 renderDiary=function(){
  const root=document.createElement('div');root.innerHTML=diaryBeforeSeries();
  const title=[...root.querySelectorAll('.section-title')].find(s=>s.querySelector('h2')?.textContent.trim()==='Расписание');
  if(!title)return root.innerHTML;
  const list=title.nextElementSibling,next=schedNextBySeries().slice(0,3);
  if(next.length){
   title.insertAdjacentHTML('beforeend',`<button type="button" class="text-btn sched-all" data-action="schedule-journal">Всё${icon('caret-right')}</button>`);
   if(list?.classList.contains('section-list'))list.innerHTML=next.map(o=>schedCard(o,'schedule-open')).join('');
  }
  return root.innerHTML;
 };}
function schedWeekStrip(){
 const today=dayNow(),dow=new Date(today+'T12:00:00').getDay(),monday=plusDays(today,-((dow+6)%7)),sunday=plusDays(monday,6);
 const live=new Set(state.schedules.filter(s=>!s.archived).map(s=>s.id)),count={};
 for(const o of plannedOccurrences(monday,sunday))if(live.has(o.scheduleId)&&o.status!=='cancelled'){const d=o.start.slice(0,10);count[d]=(count[d]||0)+1;}
 return `<div class="card sched-week" aria-label="Эта неделя">${schedWeekOrder.map((d,i)=>{const date=plusDays(monday,i),n=Math.min(count[date]||0,3);return `<span class="sched-wd${date===today?' is-today':''}">${schedShort[d]}<b>${Number(date.slice(8,10))}</b><span class="sched-dots" aria-label="${count[date]||0} тренировок">${'<i></i>'.repeat(n)}</span></span>`;}).join('')}</div>`;
}
function renderScheduleTab(){
 const next=schedNextBySeries(400),weekly=next.filter(o=>state.schedules.find(s=>s.id===o.scheduleId)?.mode==='weekly'),once=next.filter(o=>!weekly.includes(o));
 const section=(name,items,extra='')=>`<div class="section-title"><h2>${name}</h2></div><div class="section-list sched-list">${items.map(o=>schedCard(o,'plan-template')).join('')}${extra}</div>`;
 return schedWeekStrip()+(weekly.length?section('Повторяются',weekly):'')+section(weekly.length||once.length?'Разово':'Расписание',once,schedPlanButton());
}
{const journalBeforeSchedule=renderJournal;
 renderJournal=function(){
  const html=journalBeforeSchedule();
  const tab=(id,label)=>`<button data-action="journal-tab" data-id="${id}" class="${journalTab===id?'selected':''}" aria-pressed="${journalTab===id}">${label}</button>`;
  const sw=`<div class="segmented journal-switch journal-switch-3" role="group" aria-label="Раздел журнала">${tab('workouts','Журнал')}${tab('schedule','Расписание')}${tab('measurements','Замеры')}</div>`;
  if(journalTab==='schedule')return sw+renderScheduleTab();
  return html.replace(/<div class="segmented journal-switch"[^>]*>[\s\S]*?<\/div>/,()=>sw);
 };}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-action="schedule-journal"]');if(!b)return;
 e.stopImmediatePropagation();journalTab='schedule';goto('journal');
},true);
