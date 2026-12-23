/* Ввод тренировки, лаборатория 26.11.2026 (правки Астамура на странице концептов, список «Делаем»). Стоит последним.
 * 1. Один порядок значений везде: вес × повторы, время × расстояние (раньше в итоге и в карточке было «10 повт. · 60 кг»).
 * 2. В полях — последние значения: тренировка и новое упражнение берут то, что было сделано в прошлый раз.
 * 3. Тренировки (программы) — только на главном: вкладки «Мои тренировки» в Каталоге и списка в Настройках нет;
 *    все свои всегда на главной, образцов и переключателя «На главном экране» нет (26.11.2026).
 * 4. Лист тренировки: упражнения крупно и со значениями,
 *    «Начать тренировку» последней и выше (56, исключение по слову Астамура), под ней мелкое розовое «Удалить тренировку».
 * 5. «Настроить» в тренировке: у каждого подхода круг ✓, как в самой тренировке; нажал — подход отмечен.
 * 6. Итог тренировки: «Удалить» — мелкая розовая надпись вместо большой красной кнопки (стиль в workout-flow.css). */
/* Повторный тап по ⋯ закрывает его меню (Астамур 12.12.2026). Общий «тап мимо меню» (exercise-context.js) убирал меню
 * раньше обработчика ⋯, и тот открывал его снова. Стоит в начале файла, чтобы сработать до обработчиков ⋯ ниже. */
const WF_DOTS_BTN='[data-action="wf-ex-menu"],[data-action="wf-plan-menu"]';
let wfDotsWasOpen=false;
document.addEventListener('pointerdown',ev=>{wfDotsWasOpen=!!(ev.target.closest?.(WF_DOTS_BTN)&&document.querySelector('.wf-ex-menu:not(.wf-bar-menu)'));},true);
window.addEventListener('click',ev=>{
 if(!wfDotsWasOpen||!ev.target.closest?.(WF_DOTS_BTN))return;wfDotsWasOpen=false;
 ev.preventDefault();ev.stopImmediatePropagation();
 document.querySelectorAll('.wf-ex-menu:not(.wf-bar-menu)').forEach(m=>m.remove());
 document.querySelectorAll('[aria-expanded="true"]').forEach(b=>{if(b.matches(WF_DOTS_BTN))b.setAttribute('aria-expanded','false');});
},true);


/* 1. Порядок значений */
const WORKOUT_FLOW_ORDER=['weight','reps','distance','seconds']; // время — справа, перед кружком (Астамур 28.11.2026)
metricOrder=function(){return WORKOUT_FLOW_ORDER.slice();};
{const exerciseMetricsBeforeFlow=exerciseMetrics;
 exerciseMetrics=function(value){const m=exerciseMetricsBeforeFlow(value);return WORKOUT_FLOW_ORDER.filter(k=>m.includes(k));};}

/* 2. Последние значения */
function workoutFlowLastSets(id){
 const list=state.workouts.filter(w=>!w.demo).sort((a,b)=>String(b.start).localeCompare(String(a.start)));
 for(const w of list){const x=(w.exercises||[]).find(e=>e.id===id&&(e.sets||[]).some(s=>s.done));if(x)return x.sets.filter(s=>s.done);}
 return null;
}
function workoutFlowApplyLast(e){
 const last=e&&workoutFlowLastSets(e.id);if(!last)return false;
 const metrics=exerciseMetrics(e),byType={},seen={};
 for(const s of last)(byType[s.type]??=[]).push(s);
 for(const s of e.sets||[]){
  if(s.done)continue;
  const list=byType[s.type]||byType.main||last,i=seen[s.type]=(seen[s.type]??-1)+1,src=list[Math.min(i,list.length-1)];
  for(const k of metrics)if(Number(src[k])>0){s[k]=src[k];if(k==='weight')s.weightEdited=true;(s.prevKeys??=[]).includes(k)||s.prevKeys.push(k);}   // prevKeys: значение с прошлого раза — показываем тускло   // вес прошлого раза не перезаписывается весом соседнего подхода
 }
 return true;
}
{const startBeforeFlow=startWorkout;
 startWorkout=function(id,title){const had=!!state.active;startBeforeFlow(id,title);if(!had&&state.active){let changed=false;for(const e of state.active.exercises)changed=workoutFlowApplyLast(e)||changed;if(changed){persist();render();}}};}
{const pickBeforeFlow=pickExercise;
 pickExercise=function(id){const n=state.active?.exercises.length||0;pickBeforeFlow(id);const e=state.active?.exercises[n];if(e&&workoutFlowApplyLast(e)){persist();render();}};}

/* 3. Тренировки — только на главном */
libraryTabs=function(){return '';};
{const libraryBeforeFlow=renderLibrary;renderLibrary=function(){libraryTab='exercises';return libraryBeforeFlow.apply(this,arguments);};}
{const gotoBeforeFlow=goto;goto=function(v,...rest){if(v==='library'&&libraryTab==='templates'){libraryTab='exercises';v='diary';}return gotoBeforeFlow(v,...rest);};}
settingsTemplatesMarkup=function(){return '';};
/* Астамур 26.11.2026: образцов и строки «Ещё тренировки» на главной нет, переключателя «На главном экране» тоже —
   все свои тренировки всегда в «Мои тренировки» (фильтр в planning.js, renderDiary); лишнюю удаляешь. */

/* 4. Лист тренировки */
function workoutFlowRange(values,text){const v=values.filter(n=>Number(n)>0).map(Number);if(!v.length)return '';const lo=Math.min(...v),hi=Math.max(...v);return lo===hi?text(lo):text(lo)+'–'+text(hi);}
function workoutFlowItemSets(t,item){
 const [eid,phase='main',count=1,options]=item,definition=exercise(eid);
 if(Array.isArray(options?.sets)&&options.sets.length)return options.sets;
 const target=t.phaseTargets?.[phase]?.[eid]||(phase==='main'?t.targets?.[eid]:null);
 return Array.from({length:Math.max(1,Number(count)||1)},(_,i)=>({...setPlanDefaults(definition,phase),...(definition?.defaultSets?.[Math.min(i,(definition.defaultSets.length||1)-1)]||{}),...(target||{})}));
}
function workoutFlowItemValues(t,item){
 const [eid,,,options]=item,sets=workoutFlowItemSets(t,item),metrics=exerciseMetrics(options?.metrics?{metrics:options.metrics}:exercise(eid)||{profile:'reps'});
 const parts=metrics.map(k=>workoutFlowRange(sets.map(s=>s[k]),n=>k==='seconds'?sportDurationValue(n):k==='weight'?fmt(n)+' '+(typeof weightUnit==='function'?weightUnit(eid):'кг'):k==='reps'?fmt(n)+' повт.':fmt(n)+' м')).filter(Boolean);
 // Пустой вес не пишем словами — как в тренировке, где он просто не заполнен (Астамур 29.11.2026).
 return {count:sets.length,text:parts.join(' × ')};
}
function workoutFlowPreview(t){
 if(!t?.items?.length)return `<button type="button" class="card section-row plan-line template-add-first" data-action="template-add-first" data-id="${esc(t.id)}">${icon('plus')}<b>Добавить упражнение</b></button>`;
 return `<div class="card wf-preview">${t.items.map(item=>{const e=exercise(item[0]),v=workoutFlowItemValues(t,item);return `<div class="wf-preview-row"><b class="wf-preview-name">${esc(item[3]?.name||e?.name||item[0])}</b><span class="wf-preview-values"><span class="wf-preview-sets">${v.count} подх.</span>${v.text?' · '+esc(v.text):''}</span></div>`;}).join('')}</div>`;
}
function workoutFlowSheet(html,id){
 const t=templates().find(t=>t.id===id);if(!t||t.recommended)return html;
 const root=document.createElement('div');root.innerHTML=html;
 const heading=root.querySelector('.training-heading'),list=root.querySelector('.template-exercises,.template-add-first'),start=root.querySelector('.card-start');
 if(list)list.outerHTML=workoutFlowPreview(t);
 if(start){start.querySelector('[data-action="start"]')?.classList.add('wf-start');start.insertAdjacentHTML('beforeend',`<button type="button" class="wf-delete" data-action="wf-delete-template" data-id="${esc(t.id)}">Удалить тренировку</button>`);}
 return root.innerHTML;
}
{const sectionBeforeFlow=renderSection;renderSection=function(id){return workoutFlowSheet(sectionBeforeFlow(id),id);};}
{const cardBeforeFlow=renderTemplateCard;renderTemplateCard=function(id){return workoutFlowSheet(cardBeforeFlow(id),id);};}
window.addEventListener('click',e=>{const b=e.target.closest?.('[data-action="wf-delete-template"]');if(!b)return;e.preventDefault();e.stopImmediatePropagation();const undo=deleteOwnTemplate(b.dataset.id);if(!undo)return;if(typeof closePanel==='function')closePanel();render();toast('Тренировка удалена',undo);},true);

/* 5. «Настроить» в тренировке: круг ✓ у каждого подхода */
let workoutFlowEditorInWorkout=false;
{const editorBeforeFlow=openExerciseEditor;
 openExerciseEditor=function(id,ei=null,source=null){workoutFlowEditorInWorkout=Number.isInteger(ei)&&!source&&!!state.active?.exercises[ei];try{return editorBeforeFlow.apply(this,arguments);}finally{workoutFlowEditorInWorkout=false;}};}
{const createPlanBeforeFlow=createSetPlan;
 createSetPlan=function(){const draft=createPlanBeforeFlow.apply(this,arguments);if(workoutFlowEditorInWorkout)draft.inWorkout=true;return draft;};}
{const planRowsBeforeFlow=setPlanRows;
 setPlanRows=function(draft){
  if(!draft?.inWorkout)return planRowsBeforeFlow(draft);
  const metrics=setLineMetrics(draft.metrics),cols=setLineColumns(metrics,draft.sets,'34px',draft.id);
  const rows=draft.sets.map((s,i)=>{
   const name=setLabelText(draft.sets,i);
   const line=`<div class="plan-set-row set-line" style="--set-cols:${cols}">${setLabelInput(`data-plan-label="${i}"`,name,`Название строки ${i+1}`)}${metrics.map((key,j)=>(j?'<span class="set-x" aria-hidden="true">×</span>':'')+setPlanLineField(s,i,key,draft.id)).join('')}<button type="button" class="wf-plan-check${s.done?' plan-done is-done':''}" data-action="wf-plan-done" data-plan-index="${i}" aria-pressed="${!!s.done}" aria-label="${s.done?'Снять отметку':'Отметить'}: ${esc(name)}">${setCheckDot(0)}</button></div>`;
   const row=!s.done&&draft.sets.length>1?templateEditorSwipe('plan-set',name,`data-action="plan-remove-set" data-plan-index="${i}"`,line):line;
   return row+(typeof setRestRowLine==='function'&&setRestSeconds(s)!=null?setRestRowLine(s,i,metrics,cols,true,true,draft.sets):i<draft.sets.length-1&&typeof setPlanDivider==='function'?setPlanDivider():'');
  }).join('');
  const html=planRowsBeforeFlow({...draft,inWorkout:false});
  const a=html.indexOf('<div class="plan-add-actions');
  return `<div class="plan-set-list">${setLineHead(metrics,cols,true,draft.id)}${rows}</div>`+(a<0?'':html.slice(a));
 };}
window.addEventListener('click',e=>{
 const b=e.target.closest?.('[data-action="wf-plan-done"]');if(!b)return;e.preventDefault();e.stopImmediatePropagation();
 const root=b.closest('[data-set-plan]');if(!root)return;
 try{const draft=readSetPlanInputs(root),s=draft?.sets[Number(b.dataset.planIndex)];if(!s)return;s.done=!s.done;if(!s.done)delete s.restDone;root.innerHTML=setPlanRows(draft);}
 catch(error){const box=root.querySelector('.plan-error');if(box)box.textContent=error.message;}
},true);

/* 7. Виджет перерыва (Астамур 26.11.2026): правка в rest-pill.js — без «окончен», «Завершить» вместо «Пропустить»;
 *    кнопка длиннее и контур у ▶/❚❚ — в workout-flow.css. */

/* 8. Строка подхода «как в блокноте» (Астамур 26.11.2026, голосом): без шапки и без подчёркиваний под числами;
 *    единица сразу после числа («60 кг × 10 повт.»); цифры и × крупнее; между подходами, если есть перерыв, —
 *    тонкая линия со словом «перерыв» посередине (нажал — открылся перерыв этого подхода). Ввод прежний: с клавиатуры. */
function workoutFlowNoteCols(e,metrics){
 const unit=k=>k==='seconds'?0:setLineUnit(k,e.id).length;
 const cols=['minmax(0,1fr)'];
 metrics.forEach((k,j)=>{const chars=Math.max(typeof SET_LINE_MIN_CHARS==='object'&&SET_LINE_MIN_CHARS[k]||1,...e.sets.map(s=>setLineValueText(s,k)==='—'?2:setLineValueText(s,k).length));if(j)cols.push('16px');cols.push(Math.ceil(chars*12.5+unit(k)*7.5+(unit(k)?6:0)+4)+'px');});
 cols.push('46px');return cols.join(' ');
}
// Перерыв в тренировке — линия «перерыв 1:00» и справа кружок, как у подхода: нажал — перерыв отмечен (Астамур 28.11.2026).
function wfRestRow(e,ei,si,rest){
 // Без кружка (Астамур 29.11.2026): перерыв — маленькая кнопка на линии между подходами. Нажал — под ней барабан
 // длительности и переключатель «Обратный отсчёт» (выключен — перерыв идёт от 0).
 const s=e.sets[si],up=!!s?.restUp;
 // Перерыв прошёл или прерван вторым тапом по птичке — зелёный, как отмеченный подход (Астамур 08.12.2026).
 const done=!!(s?.done&&s.restDone);
 return `<div class="wf-rest-row"><button type="button" class="wf-rest-line${done?' wf-rest-done':''}" data-rest-drum="${ei},${si}" aria-expanded="false" aria-label="Перерыв после подхода ${si+1}: ${up?'от 0':sportDurationValue(rest)}"><span>перерыв <b class="wf-rest-time">${up?'от 0':sportDurationValue(rest)}</b></span></button></div>`;
}
window.addEventListener('click',ev=>{
 const b=ev.target.closest?.('[data-action="wf-rest-done"]');if(!b)return;ev.preventDefault();ev.stopImmediatePropagation();
 const w=state.active,ei=Number(b.dataset.ei),si=Number(b.dataset.si),s=w?.exercises[ei]?.sets[si];if(!s)return;
 if(s.restDone)delete s.restDone;
 else{s.restDone=true;s.done=true;const t=w.countdown;if(t&&t.kind==='rest'&&t.ei===ei&&t.si===si){if(typeof captureRestActual==='function')try{captureRestActual(t);}catch{}w.countdown=null;}}
 persist();render();
},true);
{const linesBeforeNote=activeSetLines;
 activeSetLines=function(e,ei){
  const html=linesBeforeNote(e,ei),metrics=setLineMetrics(exerciseMetrics(e)),cols=workoutFlowNoteCols(e,metrics);
  const root=document.createElement('div');root.innerHTML=html;
  root.querySelector('.set-head')?.remove();
  root.querySelectorAll('.set-row.set-line').forEach(r=>{r.classList.add('wf-note');r.style.setProperty('--set-cols',cols);});if(typeof setValuesLook==='function')setValuesLook(root);
  const rows=[...root.querySelectorAll('.set-rows>.set-swipe')];
  rows.forEach((row,si)=>{if(si===rows.length-1)return;
   // Перерыва нет (круги секундомера) — та же линия, сплошная, без подписи (Астамур 26.11.2026).
   if(e.sets[si]?.lap){row.insertAdjacentHTML('afterend','<div class="wf-rest-line wf-rest-plain" aria-hidden="true"></div>');return;}
   // Перерыва после подхода нет — только тонкая линия между строками (Астамур 28.11.2026: перерыв там, где его добавили).
   if(setRestSeconds(e.sets[si])==null){row.insertAdjacentHTML('afterend','<div class="wf-rest-line wf-rest-plain wf-rest-none" aria-hidden="true"></div>');return;}
  const rest=setRestSeconds(e.sets[si])??[e.defaultRestSeconds,state.lastRestSeconds,60].map(Number).find(n=>Number.isFinite(n)&&n>0);
   row.insertAdjacentHTML('afterend',wfRestRow(e,ei,si,rest));});
  const last=e.sets?.at(-1),lastRow=rows.at(-1);
  if((last?.restAfter||setRestSeconds(last)!=null)&&lastRow){const rest=setRestSeconds(last)??[e.defaultRestSeconds,state.lastRestSeconds,60].map(Number).find(n=>Number.isFinite(n)&&n>0);const si=e.sets.length-1;lastRow.insertAdjacentHTML('afterend',wfRestRow(e,ei,si,rest));}
  return root.innerHTML;
 };}
window.addEventListener('click',e=>{const b=e.target.closest?.('[data-action="wf-rest-open"]');if(!b)return;e.preventDefault();e.stopImmediatePropagation();if(typeof openRestWidget==='function')openRestWidget(Number(b.dataset.ei),Number(b.dataset.si));},true);

/* 9. Карточка упражнения (Астамур 26.11.2026): напротив названия — ⋯, в меню «Настройки упражнения» и «Заметка».
 *    Строки «Добавить заметку…» в карточке нет; заметка пишется в листе снизу. Есть заметка — её первая строка
 *    под подходами (нажал — открылся лист), рядом прежняя булавка. Нет заметки — строки нет совсем. */
function workoutFlowNoteTitle(text){const line=String(text||'').trim().split('\n')[0];return line.length>60?line.slice(0,60).trim()+'…':line;}
{const exerciseBeforeMenu=activeExercise;
 activeExercise=function(e,ei){
  const root=document.createElement('div');root.innerHTML=exerciseBeforeMenu(e,ei);
  const tech=root.querySelector('.exercise-technique[data-action="configure-exercise"]');
  if(tech)tech.outerHTML=`<span class="wf-ex-menu-wrap"><button type="button" class="exercise-menu-button" data-action="wf-ex-menu" data-ei="${ei}" aria-haspopup="menu" aria-expanded="false" aria-label="Ещё: ${esc(e.name)}">${EXERCISE_DOTS}</button></span>`;
  // Картинка упражнения 52 у названия (Астамур 26.11.2026 о макете «Фокус»: «хорошая идея, крючки для глаз»).
  const h=root.querySelector('.exercise-name-info>h3'),def=exercise(e.id)||e,pic=typeof exerciseSportIcon==='function'?sportIconMarkup(exerciseSportIcon(def)):'';
  if(h&&pic)h.insertAdjacentHTML('beforebegin',`<span class="wf-ex-pic" aria-hidden="true">${pic}</span>`);
  // «+ Подход | + Перерыв» под подходами (набросок Астамура 26.11.2026): линия сверху, между ними вертикальная черта.
  const acts=root.querySelector('.set-actions');const last=e.sets?.at(-1);
  // Всегда обе кнопки (Астамур 29.11.2026); перерыв после последнего уже есть — «+ Перерыв» неактивна.
  if(acts&&last)acts.insertAdjacentHTML('afterbegin',`<button type="button" class="set-add wf-add-rest" data-action="wf-add-rest" data-ei="${ei}" ${last.restAfter||last.lap||setRestSeconds(last)!=null?'disabled':''} aria-label="Добавить перерыв после последнего подхода"><span class="set-add-word">+ Перерыв</span></button><span class="wf-add-sep" aria-hidden="true"></span>`);
  if(acts)acts.classList.add('wf-add-row');
  const row=root.querySelector('.exercise-note-row');
  if(row){const text=String(e.notes||'').trim(),pin=row.querySelector('.note-pin');
   if(!text)row.remove();
   else row.outerHTML=`<div class="exercise-note-row wf-note-row"><button type="button" class="wf-note-show" data-action="wf-note-edit" data-ei="${ei}" aria-label="Заметка: ${esc(text)}"><span class="wf-note-label">Заметка</span><span class="wf-note-title">${esc(workoutFlowNoteTitle(text))}</span></button>${pin?pin.outerHTML:''}</div>`;}
  return root.innerHTML;
 };}
function workoutFlowCloseMenu(){const m=document.querySelector('.wf-ex-menu:not(.wf-bar-menu)');   // меню виджета закрывает свой обработчик (слой 32): иначе повторный тап по ⋯ открывал его снова
if(!m)return false;m.remove();document.querySelectorAll('[data-action="wf-ex-menu"][aria-expanded="true"]').forEach(b=>b.setAttribute('aria-expanded','false'));return true;}
function workoutFlowNoteSheet(ei){
 const e=state.active?.exercises[ei];if(!e)return;const has=!!String(e.notes||'').trim();
 openSheet('Заметка',`<form id="wf-note-form" data-ei="${ei}"><p class="wf-note-for">${esc(e.name)}</p><textarea class="wf-note-input" name="note" rows="5" maxlength="4000" placeholder="Что запомнить: техника, ощущения, вес на следующий раз" aria-label="Заметка: ${esc(e.name)}">${esc(e.notes||'')}</textarea><button class="button primary wf-note-save" type="submit">Сохранить</button>${has?`<button type="button" class="wf-delete" data-action="wf-note-delete" data-ei="${ei}">Удалить заметку</button>`:''}</form>`);
 setTimeout(()=>{const t=document.querySelector('#wf-note-form textarea');if(t){t.focus();t.setSelectionRange(t.value.length,t.value.length);}},60);
}
function workoutFlowSaveNote(ei,text){const e=state.active?.exercises[ei];if(!e)return;e.notes=text;if(typeof updatePinnedExerciseNote==='function')updatePinnedExerciseNote(ei,text);persist();closeSheet();render();}
window.addEventListener('click',ev=>{
 const b=ev.target.closest?.('[data-action="wf-ex-menu"],[data-wf-menu],[data-action="wf-note-edit"],[data-action="wf-note-delete"]');
 if(!b){if(!ev.target.closest?.('.wf-ex-menu'))workoutFlowCloseMenu();return;}
 ev.preventDefault();ev.stopImmediatePropagation();const ei=Number(b.dataset.ei);
 if(b.dataset.action==='wf-ex-menu'){if(workoutFlowCloseMenu())return;const menu=document.createElement('div');menu.className='exercise-menu wf-ex-menu';menu.setAttribute('role','menu');menu.setAttribute('aria-label','Действия с упражнением');
  menu.innerHTML=`<button type="button" role="menuitem" data-wf-menu="settings" data-ei="${ei}">Настройки упражнения</button><button type="button" role="menuitem" data-wf-menu="instructions" data-ei="${ei}">Инструкции</button><button type="button" role="menuitem" data-wf-menu="history" data-ei="${ei}">История</button><button type="button" role="menuitem" data-wf-menu="note" data-ei="${ei}">${String(state.active?.exercises[ei]?.notes||'').trim()?'Изменить заметку':'Добавить заметку'}</button>${exerciseHasMetric(state.active?.exercises[ei],'seconds')?`<button type="button" role="menuitemcheckbox" class="wf-menu-switch" data-wf-menu="auto-next" data-ei="${ei}" aria-checked="${state.active.exercises[ei].autoNext!==false}"><span>Автопереход</span><span class="wf-menu-track" aria-hidden="true"></span></button>`:''}`;
  const r=b.getBoundingClientRect();menu.style.top=Math.round(r.bottom+4)+'px';menu.style.right=Math.round(document.documentElement.clientWidth-r.right)+'px';document.body.append(menu);const swipe=b.closest('.exercise-name-swipe');if(swipe)requestAnimationFrame(()=>{swipe.scrollLeft=0;});b.setAttribute('aria-expanded','true');menu.querySelector('button')?.focus({preventScroll:true});return;}
 /* Автопереход (Астамур 29.11.2026): вкл — таймер сам идёт от круга к перерыву и к следующему кругу; выкл — после каждого встаёт, дальше по ▶. Меню не закрывается. */
 if(b.dataset.wfMenu==='auto-next'){const e=state.active?.exercises[ei];if(!e)return;const on=e.autoNext===false;if(on)delete e.autoNext;else e.autoNext=false;b.setAttribute('aria-checked',String(on));persist();return;}
 // «Инструкции» и «История» в ⋯ — карточка упражнения сразу на этом разделе (Астамур 01.12.2026).
 if(b.dataset.wfMenu==='instructions'||b.dataset.wfMenu==='history'){workoutFlowCloseMenu();const id=state.active?.exercises[ei]?.id;if(id)openExerciseContext(id,b.dataset.wfMenu);return;}
 if(b.dataset.wfMenu==='settings'){workoutFlowCloseMenu();openExerciseEditor(state.active.exercises[ei].id,ei);return;}
 if(b.dataset.wfMenu==='note'||b.dataset.action==='wf-note-edit'){workoutFlowCloseMenu();workoutFlowNoteSheet(ei);return;}
 if(b.dataset.action==='wf-note-delete'){const old=state.active?.exercises[ei]?.notes||'';workoutFlowSaveNote(ei,'');toast('Заметка удалена',()=>{workoutFlowSaveNote(ei,old);});}
},true);
window.addEventListener('submit',ev=>{if(ev.target.id!=='wf-note-form')return;ev.preventDefault();ev.stopImmediatePropagation();workoutFlowSaveNote(Number(ev.target.dataset.ei),String(new FormData(ev.target).get('note')||'').trim());},true);
document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&workoutFlowCloseMenu())ev.stopPropagation();},true);

/* 10. Рекорд (идея Астамура 26.11.2026): отметил ✓ подход, а он лучше всех прошлых по этому упражнению —
 *     хлопушка конфетти, и на месте галочки кубок.
 *     Правило: сравниваются отмеченные подходы прошлых тренировок (не демо) и более ранние подходы этой.
 *     Вес — больше вес, или тот же вес и больше повторов. С поддержкой (гравитрон) — меньше поддержка, или та же и больше повторов.
 *     Без веса: дистанция — дальше, время — дольше, повторы — больше. Первый раз в истории — не рекорд: сравнивать не с чем. */
const WF_TROPHY='<svg class="wf-trophy" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4h8v5a4 4 0 0 1-8 0V4Z"/><path d="M8 6H5.5a2.5 2.5 0 0 0 2.6 3.6M16 6h2.5a2.5 2.5 0 0 1-2.6 3.6M12 13v3.5M8.5 20h7M9.5 20l.6-3.5h3.8l.6 3.5"/></svg>';
function workoutFlowRecordScore(kind,s){
 const n=k=>Number.isFinite(Number(s?.[k]))&&Number(s[k])>0?Number(s[k]):null;
 if(kind==='weight'){const w=n('weight');return w==null?null:[w,n('reps')||0];}
 if(kind==='assisted'){const w=Number(s?.weight);return Number.isFinite(w)?[-w,n('reps')||0]:null;}
 const v=n(kind==='distance'?'distance':kind==='time'?'seconds':'reps');return v==null?null:[v,0];
}
function workoutFlowBeats(a,b){return a[0]>b[0]||a[0]===b[0]&&a[1]>b[1];}
function workoutFlowIsRecord(ei,si){
 const e=state.active?.exercises[ei],s=e?.sets[si];if(!s?.done||s.type==='warmup')return false;
 const kind=exerciseHistoryKind(e.id),mine=workoutFlowRecordScore(kind,s);if(!mine)return false;
 const past=[];
 for(const w of state.workouts)if(!w.demo&&w.id!==state.active.id)for(const x of w.exercises||[])if(x.id===e.id)for(const p of x.sets||[])if(p.done&&p.type!=='warmup')past.push(p);
 state.active.exercises.forEach((x,i)=>{if(x.id===e.id)x.sets.forEach((p,j)=>{if(p.done&&p.type!=='warmup'&&(i<ei||i===ei&&j<si))past.push(p);});});
 const scores=past.map(p=>workoutFlowRecordScore(kind,p)).filter(Boolean);if(!scores.length)return false;
 return scores.every(b=>workoutFlowBeats(mine,b));
}
let workoutFlowBurst=null;
{const toggleBeforeRecord=toggleWorkoutSetDone;
 toggleWorkoutSetDone=function(ei,si,...rest){
  const ok=toggleBeforeRecord(ei,si,...rest),s=state.active?.exercises[ei]?.sets[si];
  if(ok&&s){if(s.done&&workoutFlowIsRecord(ei,si)){s.record=true;workoutFlowBurst={ei,si};setTimeout(workoutFlowPlayBurst,0);}else delete s.record;}
  return ok;
 };}
function workoutFlowPlayBurst(){
 const t=workoutFlowBurst;workoutFlowBurst=null;if(!t)return;
 const b=document.querySelector(`.set-check[data-action="set-done"][data-ei="${t.ei}"][data-si="${t.si}"]`);if(!b)return;
 b.classList.add('wf-record-pop');
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const r=b.getBoundingClientRect(),box=document.createElement('div');box.className='wf-confetti';box.setAttribute('aria-hidden','true');
 box.style.left=r.left+r.width/2+'px';box.style.top=r.top+r.height/2+'px';
 const colors=['var(--happy-warning)','var(--happy-success)','var(--happy-protein)','var(--happy-ink)','var(--happy-accent)'];
 for(let i=0;i<18;i++){const p=document.createElement('i'),a=(i/18)*Math.PI*2+Math.random()*.4,d=34+Math.random()*30;
  p.style.setProperty('--dx',Math.cos(a)*d+'px');p.style.setProperty('--dy',Math.sin(a)*d-10+'px');p.style.setProperty('--rot',Math.round(Math.random()*540-270)+'deg');
  p.style.background=colors[i%colors.length];if(i%3===0)p.style.borderRadius='50%';box.appendChild(p);}
 document.body.appendChild(box);setTimeout(()=>box.remove(),1000);
}
{const linesBeforeRecord=activeSetLines;
 activeSetLines=function(e,ei){
  let html=linesBeforeRecord(e,ei);if(!(e.sets||[]).some(s=>s.done&&s.record))return html;
  const root=document.createElement('div');root.innerHTML=html;
  e.sets.forEach((s,si)=>{if(!s.done||!s.record)return;const b=root.querySelector(`.set-check[data-action="set-done"][data-si="${si}"]`);if(!b)return;
   b.classList.add('wf-record');b.setAttribute('aria-label',b.getAttribute('aria-label').replace('Снять отметку','Рекорд. Снять отметку'));
   const tick=b.querySelector('.set-tick');if(tick)tick.outerHTML=WF_TROPHY;});
  return root.innerHTML;
 };}

/* 13. Лист тренировки — «гармошка» (решения Астамура 26.11.2026 по странице макетов, вариант A с правками B и C).
 *     Каждое упражнение — карточка: картинка 52, название, план одной строкой, справа ⋯. Нажал — раскрылась на месте
 *     с подходами (числа правятся сразу) и перерывом; нажал на название — свернулась. Стрелки нет.
 *     ⋯: «Настройки упражнения», «Изменить порядок», «Убрать». Порядка за черточки в обычном виде нет:
 *     черточки появляются только в режиме «Изменить порядок» (кнопка «Готово» его закрывает).
 *     Смахнуть шапку влево — справа от края карточки выезжает красная «Убрать» на высоту шапки, подходы стоят.
 *     Пустая тренировка: «Начнём новую тренировку:» и «+ Добавить упражнение». */
let wfPlanOpen=null,wfPlanReorder=null;
function wfPlanTemplate(id){return templates().find(t=>t.id===id);}
function wfPlanEdit(id,fn,later=false){const t=clone(wfPlanTemplate(id));if(!t||t.recommended)return;fn(t);storeSportTemplate(t);persist();if(later)setTimeout(wfPlanRender,0);else wfPlanRender();}
function wfPlanRender(){const sc=document.querySelector('#panel-root .panel-scroll, #panel-root .panel, #panel-root')||null,y=[...document.querySelectorAll('#panel-root *')].find(n=>n.scrollTop>0)?.scrollTop||0,wy=window.scrollY;render();const n=[...document.querySelectorAll('#panel-root *')].find(n=>n.scrollHeight>n.clientHeight+20&&getComputedStyle(n).overflowY!=='visible');if(n)n.scrollTop=y;window.scrollTo(0,wy);}
// Перерыв в карточке — только если он правда есть в подходах (Астамур 29.11.2026: «везде должно быть одинаково»).
function wfPlanRest(t,item){const sets=workoutFlowItemSets(t,item);return sets.map(s=>setRestSeconds(s)).find(n=>n!=null)??null;}
function wfPlanPic(eid){const d=exercise(eid);const pic=d&&typeof exerciseSportIcon==='function'?sportIconMarkup(exerciseSportIcon(d)):'';return `<span class="wf-ex-pic" aria-hidden="true">${pic}</span>`;}
// Строка «1 подход · 2:00» под названием — только у свёрнутой карточки (режим «Изменить порядок»); в раскрытой её скрывает CSS, чтобы не дублировать подходы (Астамур 06.12.2026).
function wfPlanSummary(t,item){const v=workoutFlowItemValues(t,item),rest=wfPlanRest(t,item);return `${v.count} ${v.count===1?'подход':v.count<5?'подхода':'подходов'}${v.text?' · '+v.text:''}${rest?' · перерыв '+sportDurationValue(rest):''}`;}
function wfPlanCard(t,item,i){
 const d=exercise(item[0]),name=item[3]?.name||d?.name||item[0],open=wfPlanOpen?.id===t.id&&wfPlanOpen.i===i&&!wfPlanReorder,v=workoutFlowItemValues(t,item),rest=wfPlanRest(t,item);
 const plan=wfPlanSummary(t,item);
 const right=wfPlanReorder===t.id?`<span class="wf-plan-handle" data-wf-drag="${i}" aria-label="Перетащить: ${esc(name)}" role="button" tabindex="0"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 9h14M5 15h14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></span>`:`<button type="button" class="exercise-menu-button wf-plan-more" data-action="wf-plan-menu" data-id="${esc(t.id)}" data-i="${i}" aria-haspopup="menu" aria-label="Ещё: ${esc(name)}">${EXERCISE_DOTS}</button>`;
 const head=`<div class="wf-plan-head"><button type="button" class="wf-plan-toggle" data-action="wf-plan-toggle" data-id="${esc(t.id)}" data-i="${i}" aria-expanded="${open}">${wfPlanPic(item[0])}<span class="wf-plan-text"><b>${esc(name)}</b><small>${esc(plan)}</small></span></button>${right}</div>`;
 let body='';
 // Раскрытая карточка — те же строки подходов и перерывов, что в редакторе программы и в «Настроить» (29.11.2026).
 if(open){const it=clone(item);it[3]={...(it[3]||{}),sets:clone(workoutFlowItemSets(t,item)).map(x=>{const c={...x};delete c.done;return c;})};const draft=setPlanFromItem(it);
  body=`<div class="wf-plan-body${wfTplEditing(t.id)?'':' wf-plan-view'}" data-wf-plan-sync="${esc(t.id)},${i}">${setPlanMarkup(draft)}</div>`;}
 return `<div class="card wf-plan-card${open?' is-open':''}" data-wf-item="${i}"><div class="wf-plan-swipe"><button type="button" class="wf-plan-kill" data-action="wf-plan-remove" data-id="${esc(t.id)}" data-i="${i}" tabindex="-1">Убрать</button>${head}</div>${body}</div>`;
}
workoutFlowPreview=function(t){
 const add=`<button type="button" class="wf-plan-add" data-action="wf-plan-add" data-id="${esc(t.id)}">${icon('plus')}<b>Добавить упражнение</b></button>`;
 if(!t?.items?.length)return `<div class="wf-plan" data-wf-plan-id="${esc(t.id)}"><p class="wf-plan-empty">Начнём новую тренировку:</p>${add}</div>`;
 const bar=wfPlanReorder===t.id?`<div class="wf-plan-bar"><span>Перетащи за чёрточки</span><button type="button" class="text-btn" data-action="wf-plan-reorder-done">Готово</button></div>`:'';
 return `<div class="wf-plan" data-wf-plan-id="${esc(t.id)}">${bar}<div class="section-title wf-plan-title"><h2>Упражнения</h2></div><div class="wf-plan-list">${t.items.map((item,i)=>wfPlanCard(t,item,i)).join('')}</div>${wfPlanReorder===t.id?'':add}</div>`;
};
function wfPlanCloseMenu(){document.querySelectorAll('.wf-plan-menu').forEach(m=>m.remove());}
function wfPlanAddPicker(id){
 const list=q=>sportIconLazy(`<div class="exercise-list">${templateExerciseResults(q).slice(0,80).map(e=>exerciseCard(e,'wf-plan-pick')).join('')||'<p class="empty">Ничего не найдено.</p>'}</div>`);
 openSheet('Добавить упражнение',`<label class="search">${icon('magnifying-glass')}<input id="wf-plan-search" placeholder="Название, оборудование…" aria-label="Поиск упражнения"></label><div id="wf-plan-results" data-wf-plan-target="${esc(id)}">${list('')}</div>`);
 const input=document.getElementById('wf-plan-search');input?.addEventListener('input',()=>{document.getElementById('wf-plan-results').innerHTML=list(input.value);});
}
window.addEventListener('click',ev=>{
 const b=ev.target.closest?.('[data-action^="wf-plan-"],[data-wf-plan-menu]');
 if(!b){if(!ev.target.closest?.('.wf-plan-menu'))wfPlanCloseMenu();if(!ev.target.closest?.('.wf-plan-swipe'))document.querySelectorAll('.wf-plan-swipe.is-open').forEach(s=>s.classList.remove('is-open'));return;}
 // Выбор упражнения в листе добавления обрабатывается ниже, на document: не глушим его здесь (было: тап по найденному ничего не добавлял).
 if(b.dataset.action==='wf-plan-pick')return;
 ev.preventDefault();ev.stopImmediatePropagation();
 if(Date.now()-wfPlanSwipedAt<350)return;
 const a=b.dataset.action,id=b.dataset.id,i=Number(b.dataset.i);
 if(a==='wf-plan-toggle'){const sw=b.closest('.wf-plan-swipe');if(sw?.classList.contains('is-open')){sw.classList.remove('is-open');return;}if(wfPlanReorder)return;wfPlanOpen=wfPlanOpen?.id===id&&wfPlanOpen.i===i?null:{id,i};wfPlanRender();return;}
 if(a==='wf-plan-menu'){const had=document.querySelector(`.wf-plan-menu[data-for="${id}:${i}"]`);wfPlanCloseMenu();if(had)return;const r=b.getBoundingClientRect(),m=document.createElement('div');m.className='exercise-menu wf-ex-menu wf-plan-menu';m.dataset.for=id+':'+i;m.setAttribute('role','menu');
  m.innerHTML=`<button type="button" role="menuitem" data-wf-plan-menu="settings" data-id="${esc(id)}" data-i="${i}">Настройки упражнения</button><button type="button" role="menuitem" data-wf-plan-menu="instructions" data-id="${esc(id)}" data-i="${i}">Инструкции</button><button type="button" role="menuitem" data-wf-plan-menu="history" data-id="${esc(id)}" data-i="${i}">История</button><button type="button" role="menuitem" data-wf-plan-menu="reorder" data-id="${esc(id)}" data-i="${i}">Изменить порядок</button><button type="button" role="menuitem" class="danger" data-wf-plan-menu="remove" data-id="${esc(id)}" data-i="${i}">Убрать</button>`;
  document.body.appendChild(m);const w=m.offsetWidth,h=m.offsetHeight;m.style.left=Math.max(8,Math.min(innerWidth-w-8,r.right-w))+'px';m.style.top=(r.bottom+h+8>innerHeight?r.top-h-4:r.bottom+4)+'px';m.querySelector('button')?.focus({preventScroll:true});return;}
 const menu=b.dataset.wfPlanMenu;
 if(menu){wfPlanCloseMenu();const t=wfPlanTemplate(id),eid=t?.items[i]?.[0];
  if((menu==='instructions'||menu==='history')&&eid){openExerciseContext(eid,menu);return;}
  if(menu==='settings'&&eid){if(typeof openExerciseEditor==='function')openExerciseEditor(eid);return;}
  if(menu==='reorder'){wfPlanReorder=id;wfPlanOpen=null;wfPlanRender();return;}
  if(menu==='remove'){wfPlanRemove(id,i);return;}return;}
 if(a==='wf-plan-remove'){wfPlanRemove(id,i);return;}
 if(a==='wf-plan-reorder-done'){wfPlanReorder=null;wfPlanRender();return;}
 if(a==='wf-plan-add'){wfPlanAddPicker(id);return;}
},true);
document.addEventListener('click',ev=>{const b=ev.target.closest?.('[data-action="wf-plan-pick"]');if(!b)return;ev.preventDefault();ev.stopImmediatePropagation();const id=document.getElementById('wf-plan-results')?.dataset.wfPlanTarget,d=exercise(b.dataset.id);if(!id||!d)return;closeSheet();
 wfPlanEdit(id,t=>{t.items.push([d.id,'main',d.defaultSets?.length||1,{metrics:exerciseMetrics(d),sets:d.defaultSets?.map(setPlanCopy)||setPlanStarter(d)}]);wfPlanOpen={id,i:t.items.length-1};});},true);
function wfPlanRemove(id,i){const before=clone(wfPlanTemplate(id));if(!before)return;const name=exercise(before.items[i]?.[0])?.name||'Упражнение';wfPlanOpen=null;wfPlanEdit(id,t=>{t.items.splice(i,1);});toast(name+' убрано',()=>{storeSportTemplate(before);persist();wfPlanRender();});}
// Смахивание шапки влево и перетаскивание в режиме порядка.
let wfPlanGesture=null,wfPlanSwipedAt=0;
document.addEventListener('pointerdown',ev=>{
 const handle=ev.target.closest?.('[data-wf-drag]');
 if(handle){const card=handle.closest('.wf-plan-card'),list=card?.parentElement;if(!list)return;ev.preventDefault();wfPlanGesture={kind:'drag',card,list,from:Number(handle.dataset.wfDrag),id:card.closest('[data-wf-plan-id]').dataset.wfPlanId,y:ev.clientY,pid:ev.pointerId};card.classList.add('is-dragging');handle.setPointerCapture?.(ev.pointerId);return;}
 const sw=ev.target.closest?.('.wf-plan-swipe');if(!sw||ev.button>0||ev.target.closest('.wf-plan-kill')||wfPlanReorder)return;
 wfPlanGesture={kind:'swipe',sw,x:ev.clientX,y:ev.clientY,dx:0,on:false,start:sw.classList.contains('is-open')?-1:0};
});
document.addEventListener('pointermove',ev=>{const g=wfPlanGesture;if(!g)return;
 if(g.kind==='drag'){const dy=ev.clientY-g.y;g.card.style.transform=`translateY(${dy}px)`;const cards=[...g.list.children];const others=cards.filter(c=>c!==g.card);const mid=g.card.getBoundingClientRect();const center=mid.top+mid.height/2;let target=others.findIndex(c=>{const r=c.getBoundingClientRect();return center<r.top+r.height/2;});if(target<0)target=others.length;const cur=cards.indexOf(g.card);if(target!==cur){const before=g.card.getBoundingClientRect().top;g.list.insertBefore(g.card,others[target]||null);const after=g.card.getBoundingClientRect().top;g.y+=after-before;g.card.style.transform=`translateY(${ev.clientY-g.y}px)`;}return;}
 const dx=ev.clientX-g.x,dy=ev.clientY-g.y;if(!g.on){if(Math.abs(dx)<8||Math.abs(dx)<Math.abs(dy))return;g.on=true;g.sw.classList.add('is-dragging');}
 g.dx=dx;const base=g.start?-g.sw.querySelector('.wf-plan-kill').offsetWidth:0;g.sw.style.setProperty('--wf-swipe',Math.min(0,Math.max(base+dx,-160))+'px');ev.preventDefault();
},{passive:false});
document.addEventListener('pointerup',ev=>{const g=wfPlanGesture;wfPlanGesture=null;if(!g)return;
 if(g.kind==='drag'){g.card.classList.remove('is-dragging');g.card.style.transform='';const order=[...g.list.children].map(c=>Number(c.dataset.wfItem));if(order.some((n,k)=>n!==k))wfPlanEdit(g.id,t=>{t.items=order.map(n=>t.items[n]);});return;}
 if(!g.on)return;g.sw.classList.remove('is-dragging');g.sw.style.removeProperty('--wf-swipe');const open=g.start?g.dx<40:g.dx<-50;
 document.querySelectorAll('.wf-plan-swipe.is-open').forEach(s=>{if(s!==g.sw)s.classList.remove('is-open');});g.sw.classList.toggle('is-open',open);
 wfPlanSwipedAt=Date.now();
});
document.addEventListener('pointercancel',()=>{const g=wfPlanGesture;wfPlanGesture=null;if(g?.kind==='drag'){g.card.classList.remove('is-dragging');g.card.style.transform='';}if(g?.sw){g.sw.classList.remove('is-dragging');g.sw.style.removeProperty('--wf-swipe');}});

window.addEventListener('click',ev=>{const b=ev.target.closest?.('[data-action="wf-add-rest"]');if(!b)return;ev.preventDefault();ev.stopImmediatePropagation();const e=state.active?.exercises[Number(b.dataset.ei)],last=e?.sets.at(-1);if(!last)return;last.restAfter=true;if(setRestSeconds(last)==null)last.restSeconds=typeof setPrevRestSeconds==='function'?setPrevRestSeconds(e.sets,e.sets.length-1):60;persist();const y=window.scrollY;render();window.scrollTo(0,y);},true);

/* 17. Настройки упражнения: подходы тем же «блокнотом», что и в тренировке (Астамур 26.11.2026:
 *     «шрифты должны быть так же, как в открытой тренировке») — без строки подписей, числа 20 · 700, единицы 14. */
{const planRowsBeforeNote=setPlanRows;
 setPlanRows=function(draft){
  const html=planRowsBeforeNote(draft);if(!draft)return html;
  const root=document.createElement('div');root.innerHTML=html;
  const metrics=setLineMetrics(draft.metrics);
  root.querySelector('.plan-set-list>.set-head')?.remove();
  root.querySelectorAll('.plan-set-row.set-line').forEach(r=>{const last=String(r.style.getPropertyValue('--set-cols')||'').trim().split(/\s+/).pop()||'34px';r.classList.add('wf-note');r.style.setProperty('--set-cols',workoutFlowNoteCols({id:draft.id,sets:draft.sets},metrics).replace(/46px$/,r.querySelector('.set-check,.wf-plan-check,[data-action="wf-plan-rest-done"]')?last:'0px'));});if(typeof setValuesLook==='function')setValuesLook(root,draft.sets);
  return root.innerHTML;
 };}

/* Барабан перерыва (Астамур 29.11.2026, «как в настройках календаря Apple»): нажал маленькую кнопку перерыва — под линией
   раскрывается барабан минуты:секунды и переключатель «Обратный отсчёт». Выключил — перерыв идёт от 0 (секундомером),
   барабан прячется. Нажал кнопку ещё раз — свернулся. Открыт один барабан за раз. Одинаково в тренировке, таймере и
   «Настроить»; в «Настроить» значение попадает в форму и сохраняется кнопкой «Сохранить». */
const REST_DRUM_MIN=Array.from({length:61},(_,v)=>({v,t:String(v)}));
const REST_DRUM_SEC=Array.from({length:12},(_,k)=>({v:k*5,t:String(k*5).padStart(2,'0')}));
function restDrumClose(){document.querySelectorAll('.wf-rest-drum').forEach(p=>p.remove());document.querySelectorAll('[data-rest-drum][aria-expanded="true"]').forEach(b=>b.setAttribute('aria-expanded','false'));}
function restDrumToggle(btn){
 const row=btn.closest('.wf-rest-row');if(!row)return;
 const was=btn.getAttribute('aria-expanded')==='true';restDrumClose();if(was)return;
 const [a,b]=btn.dataset.restDrum.split(','),plan=a==='plan',si=Number(b),ei=Number(a);
 const s=plan?null:state.active?.exercises[ei]?.sets[si];if(!plan&&!s)return;
 const restInput=plan?row.querySelector('[data-plan-rest]'):null,upInput=plan?row.querySelector('[data-plan-rest-up]'):null;
 let secs=plan?parseSetTime(restInput.value):setRestSeconds(s)??60,up=plan?upInput.value==='1':!!s.restUp;
 secs=Math.max(5,Math.min(3600,Math.round((Number(secs)||60)/5)*5));
 const IC=typeof TDIAL_ICON!=='undefined'?TDIAL_ICON:{};
 const panel=document.createElement('div');panel.className='wf-rest-drum';
 // Слева «Старт/Стоп», посередине барабан (или 0:00 при отсчёте от нуля), справа «Сброс» (Астамур 29.11.2026).
 // В «Настроить» тренировка не идёт — кнопок нет, барабан всё равно посередине.
 panel.innerHTML=`<label class="wf-rest-mode"><span>Обратный отсчёт</span><input type="checkbox" role="switch" ${up?'':'checked'}><i aria-hidden="true"></i></label><div class="wf-rest-ctl${plan?' wf-rest-ctl-plan':''}"><button type="button" class="wf-rest-btn" data-rest-run ${plan?'hidden':''}></button><div class="wf-rest-mid"><div class="wf-rest-drum-box" ${up?'hidden':''}></div><output class="wf-rest-up" ${up?'':'hidden'}>0:00</output></div><button type="button" class="wf-rest-btn" data-rest-reset ${plan?'hidden':''}><span>${IC.reset||''}</span><span>Сброс</span></button></div>`;
 row.after(panel);btn.setAttribute('aria-expanded','true');
 const box=panel.querySelector('.wf-rest-drum-box'),upOut=panel.querySelector('.wf-rest-up'),run=panel.querySelector('[data-rest-run]'),reset=panel.querySelector('[data-rest-reset]');
 const label=()=>{const t=btn.querySelector('.wf-rest-time');if(t)t.textContent=up?'от 0':sportDurationValue(secs);};
 const tick=()=>{if(!panel.isConnected){clearInterval(timer);return;}
  const t=plan?null:matchingCountdown('rest',ei,si),going=!!(t&&t.running&&!t.finished&&!workoutIsPaused(state.active));
  upOut.textContent=countdownTime(t&&t.stopwatch?countdownElapsed(t):0);
  if(!plan){run.innerHTML=`<span>${IC[going?'stop':'play']||''}</span><span>${going?'Стоп':'Старт'}</span>`;run.setAttribute('aria-pressed',String(going));reset.disabled=!t;}
 };
 const timer=setInterval(tick,500);
 const apply=()=>{label();
  if(plan){restInput.value=sportDurationValue(secs);upInput.value=up?'1':'';return;}
  if(up)s.restUp=true;else delete s.restUp;
  if(setRestSeconds(s)!==secs&&typeof editSetRest==='function')editSetRest(ei,si,sportDurationValue(secs));else persist();
 };
 const HF=globalThis.HappyFields;
 if(HF?.drum)HF.drum(box,{groups:[{label:'',cols:[{name:'m',label:'Минуты перерыва',options:REST_DRUM_MIN,value:Math.floor(secs/60)},{sep:':'},{name:'s',label:'Секунды перерыва',options:REST_DRUM_SEC,value:secs%60}]}],onChange:v=>{secs=Math.max(5,Number(v.m)*60+Number(v.s));apply();}});
 panel.querySelector('input[type=checkbox]').addEventListener('change',ev=>{up=!ev.target.checked;box.hidden=up;upOut.hidden=!up;apply();tick();});
 if(!plan){
  run.addEventListener('click',ev=>{ev.preventDefault();ev.stopPropagation();
   const t=matchingCountdown('rest',ei,si);
   if(t&&t.running&&!t.finished){t.elapsed=countdownElapsed(t);t.running=false;}
   else if(!toggleSetCountdown('rest',ei,si)){toast('Укажи длительность перерыва');return;}
   persist();if(typeof updateFloatingRest==='function')updateFloatingRest();tick();});
  reset.addEventListener('click',ev=>{ev.preventDefault();ev.stopPropagation();
   if(matchingCountdown('rest',ei,si))state.active.countdown=null;s.restDone=false;delete s.restActualSeconds;
   persist();if(typeof updateFloatingRest==='function')updateFloatingRest();tick();});
 }
 tick();
}
window.addEventListener('click',ev=>{const b=ev.target.closest?.('[data-rest-drum]');if(!b||b.disabled)return;ev.preventDefault();ev.stopImmediatePropagation();restDrumToggle(b);},true);

/* Две строки подхода (Астамур 29.11.2026): при 2 и больше значениях строка «N Подход» с галочкой сверху, под ней только
   числа; подписи единиц (кг, повт., м, м:с) один раз над столбцами. При одном значении всё в одну строку.
   Одинаково в тренировке (.set-line), таймере (.td-set) и «Настроить» (.plan-set-row). Строки рисуют разные слои,
   поэтому раскладку наводим после вставки в страницу. */
function setTwoRowCells(row){return [...row.children].filter(c=>c.matches('.set-metric,.td-time,.set-x'));}
function setTwoRowUnit(cell){
 if(cell.matches('.td-time,.set-time-metric')||cell.querySelector('[data-plan-value="seconds"],[data-set-time]'))return 'м:с';
 return cell.querySelector('.sport-metric-unit')?.textContent.trim()||'';
}
function setTwoRowApply(root=document){
 const rows=root.querySelectorAll?.('.set-line:not(.set-two-done),.td-set:not(.set-two-done)')||[];
 const lists=new Set();
 for(const row of rows){
  if(!row.closest('.active-workout,.td-sets,.plan-set-list,#exercise-config-form,.exercise-player')){row.classList.add('set-two-done');continue;}
  row.classList.add('set-two-done');
  const cells=setTwoRowCells(row),metrics=cells.filter(c=>!c.matches('.set-x'));
  // 1–2 значения — одной строкой с подходом, если влезают; иначе и при 3–4 значениях — две строки (Астамур 29.11.2026).
  if(metrics.length<2)continue;
  // Два значения: если «N Подход» помещается целиком — остаёмся в одной строке, иначе (рядом галочка) — в две.
  // Два значения — всегда одна строка (Астамур 29.11.2026, «птички везде»): единицы один раз сверху над столбцами, в строке только числа.
  if(metrics.length===2&&row.matches('.set-line')){
   const last=String(row.style.getPropertyValue('--set-cols')||'').trim().split(/\s+/).pop()||'0px';
   const cols=`minmax(0,1fr) 66px 14px 66px ${/^(0|0px)$/.test(last)?'0px':last}`;
   row.classList.add('set-one2');row.style.setProperty('--set-cols',cols);
   const list=row.parentElement?.closest('.set-rows,.plan-set-list')||row.parentElement;
   if(list&&!list.querySelector(':scope>.set-units-one2')){const head=document.createElement('div');head.className='set-units set-units-one2';head.setAttribute('aria-hidden','true');head.style.gridTemplateColumns=cols;const u=metrics.map(setTwoRowUnit);head.innerHTML=`<span></span><span>${esc(u[0])}</span><span></span><span>${esc(u[1])}</span><span></span>`;const first=list.querySelector(':scope>.set-swipe,:scope>.set-line,:scope>.editor-swipe,:scope>.plan-set-row');list.insertBefore(head,first||list.firstChild);requestAnimationFrame(()=>{const lr=list.getBoundingClientRect(),rr=row.getBoundingClientRect();if(!rr.width||!lr.width)return;head.style.marginLeft=Math.round(rr.left-lr.left)+'px';head.style.marginRight=Math.round(lr.right-rr.right)+'px';});}
   continue;
  }
  const vals=document.createElement('div');vals.className='set-vals';
  const cols=metrics.map((_,i)=>(i?'var(--happy-space-12) ':'')+'minmax(0,1fr)').join(' ');
  vals.style.setProperty('--set-two-cols',cols);cells.forEach(c=>vals.append(c));
  row.append(vals);row.classList.add('set-two');row.style.setProperty('--set-two-cols',cols);
  row.dataset.units=metrics.map(setTwoRowUnit).join('|');lists.add(row.parentElement?.closest('.set-rows,.td-sets,.plan-set-list')||row.parentElement);
 }
 for(const list of lists){
  if(!list||list.querySelector(':scope>.set-units'))continue;
  const first=list.querySelector('.set-two');if(!first)continue;
  const units=first.dataset.units.split('|'),head=document.createElement('div');
  head.className='set-units';head.setAttribute('aria-hidden','true');head.style.setProperty('--set-two-cols',first.style.getPropertyValue('--set-two-cols'));
  head.innerHTML=units.map((u,i)=>(i?'<span></span>':'')+`<span>${esc(u)}</span>`).join('');
  list.prepend(head);
 }
}
new MutationObserver(list=>{for(const m of list)for(const n of m.addedNodes)if(n.nodeType===1&&(n.matches?.('.set-line,.td-set')||n.querySelector?.('.set-line,.td-set'))){setTwoRowApply(document);return;}}).observe(document.documentElement,{childList:true,subtree:true});

/* Виджет и строка подхода — один таймер (Астамур 29.11.2026). Старт с виджета берёт время из подходов (10:00 в строке —
   10:00 в виджете), а идущее время видно и в строке подхода: отсчёт идёт там же, где стоит 10:00. */
window.addEventListener('click',ev=>{
 const b=ev.target.closest?.('[data-action="player-toggle"]');if(!b||!state.active)return;
 const ei=Number(b.dataset.ei),e=state.active.exercises[ei],p=state.active.exercisePlayer;if(!e)return;
 if(p&&p.ei===ei&&!p.finished&&(p.running||p.elapsed>0))return;
 if(e.timerDraft?.independent)return;
 const down=playerPreview(ei).mode!=='stopwatch';e.timerDraft=timerDraftFromSets(e,down);
},true);
function wfPlayerRowTick(){
 const w=state.active,p=w?.exercisePlayer;if(!p||!Array.isArray(p.setIndices)||!p.setIndices.length)return;
 if(p.finished||!(p.running||p.elapsed>0))return;
 const st=exercisePlayerStatus(p),down=p.mode!=='stopwatch';if(down&&st.phase==='rest')return;
 const k=down?st.round-1:Math.min(p.laps?.length||0,p.setIndices.length-1),si=p.setIndices[k];if(!Number.isInteger(si))return;
 const value=down?st.remaining:Math.max(0,st.elapsed-(p.laps?.at(-1)?.elapsed||0));
 document.querySelectorAll(`input[data-set-time="${p.ei},${si}"]`).forEach(i=>{if(document.activeElement!==i){i.value=playerDisplay(value,down);i.closest('.set-line,.td-set')?.classList.add('set-live');}});
}
setInterval(wfPlayerRowTick,250);

/* Птичка у подхода, который сейчас идёт в таймере (Астамур 29.11.2026): подход закончен раньше времени —
 * в него пишется сколько прошло, таймер сразу переходит к перерыву или к следующему подходу и идёт дальше.
 * Так при любом «Автопереходе». */
if(typeof toggleWorkoutSetDone==='function'){const toggleBeforeLiveSet=toggleWorkoutSetDone;
 toggleWorkoutSetDone=function(ei,si,...rest){
  const p=state.active?.exercisePlayer,e=state.active?.exercises[ei],s=e?.sets[si];
  if(p&&!p.finished&&!p.independent&&p.ei===ei&&p.mode!=='stopwatch'&&s&&!s.done&&Array.isArray(p.setIndices)){
   const at=playerNow(),st=exercisePlayerStatus(p,at),r=st.round-1;
   if(st.phase==='work'&&p.setIndices[r]===si&&(p.running||p.elapsed>0)){
    const program=playerProgram(p),row=program[r],start=program.slice(0,r).reduce((n,x)=>n+x.workSeconds+x.restSeconds,0);
    const used=Math.max(0,st.elapsed-start);
    s.seconds=Math.round(used);s.done=true;p.completedRounds=Math.max(p.completedRounds||0,r+1);
    if(row.restSeconds>0){s.restSeconds=row.restSeconds;s.restDone=false;}
    // Вырезаем недоделанный остаток круга: дальше идёт перерыв или следующий подход.
    if(p.program){p.program[r]={...row,workSeconds:used};}
    const wasRunning=p.running;pauseExercisePlayer(at);p.elapsed=start+used;if(wasRunning||p.elapsed>0){p.startedAt=at;p.running=true;}
    if(r===program.length-1&&!(row.restSeconds>0)){p.finished=true;p.running=false;}
    return true;
   }
  }
  return toggleBeforeLiveSet(ei,si,...rest);
 };}

/* Правки в раскрытой карточке до старта сразу пишутся в программу, без перерисовки (не сбивается раскрытый барабан). */
function wfPlanSyncCard(box){
 const root=box?.querySelector('[data-set-plan]'),draft=root&&setPlanDrafts.get(root.dataset.setPlan);if(!draft)return;
 try{readSetPlanInputs(root);}catch(e){return;}
 const [id,i]=box.dataset.wfPlanSync.split(','),t=clone(wfPlanTemplate(id));if(!t||t.recommended||!t.items[i])return;
 const item=t.items[i];item[3]=item[3]&&typeof item[3]==='object'?item[3]:{};item[3].sets=clone(draft.sets).map(x=>{const c={...x};delete c.done;return c;});item[2]=draft.sets.length;
 storeSportTemplate(t);persist();
 const small=document.querySelector(`[data-wf-plan-id="${id}"] [data-wf-item="${i}"] .wf-plan-text small`);if(small)small.textContent=wfPlanSummary(t,item);
}
for(const type of ['click','change','input','pointerup'])window.addEventListener(type,ev=>{const box=ev.target.closest?.('[data-wf-plan-sync]');if(box)setTimeout(()=>wfPlanSyncCard(box),60);},true);

/* Итог тренировки и журнал — те же строки, что в тренировке, только без птичек и без ввода (Астамур 29.11.2026).
 * Одно или два значения — всё в одну строку с подходом (два: подписи единиц сверху). Три и больше — подписи единиц один раз сверху, «N Подход», под ним числа.
 * Перерыв — та же плашка «перерыв 1:00» на линии между подходами. */
function readSetValue(s,key){const n=Number(s[key]);return n>0?(key==='seconds'?sportDurationValue(n):fmt(n)):'';}
readExerciseSet=function(e,s,index){
 const metrics=setLineMetrics(exerciseMetrics(e)),name=esc(typeof setLabelFull==='function'?setLabelFull(e.sets,index):(index+1)+' Подход');
 const val=(k,unit)=>{const v=readSetValue(s,k);return `<span class="rd-val${v?'':' rd-empty'}">${v||setZero(k,e.id)||'—'}${unit&&k!=='seconds'?`<small>${esc(setLineUnit(k,e.id))}</small>`:''}${k==='weight'&&metrics.includes('reps')&&!unit?'<small class="rd-x">×</small>':''}</span>`;};
 // Птичка у каждого выполненного подхода — как в тренировке (Астамур 29.11.2026: «птички пусть везде будут»).
 const tick=s.done?`<span class="rd-tick plan-done is-done" role="img" aria-label="Выполнено">${setCheckDot(0)}</span>`:'<span class="rd-tick"></span>';
 if(metrics.length<2)return `<div class="rd-row rd-one"><span class="rd-name">${name}</span>${metrics.map(k=>val(k,true)).join('')}${tick}</div>`;
 const inline=metrics.length===2;
 const head=index===0?`<div class="rd-units${inline?' rd-units-inline':''}" style="--rd-cols:${metrics.length}">${inline?'<span></span>':''}${metrics.map(k=>`<span>${esc(k==='seconds'?'м:с':setLineUnit(k,e.id))}</span>`).join('')}${inline?'<span></span>':''}</div>`:'';
 return `${head}<div class="rd-row ${inline?'rd-inline':'rd-two'}"><span class="rd-name">${name}</span>${inline?'':tick}<span class="rd-vals" style="--rd-cols:${metrics.length}">${metrics.map(k=>val(k,false)).join('')}</span>${inline?tick:''}</div>`;
};
renderReadRest=function(s,last=false){const seconds=displayedRestSeconds(s);if(seconds==null||last&&Math.round(seconds)===0)return '';return `<div class="wf-rest-row rd-rest"><span class="wf-rest-line"><span>перерыв <b class="wf-rest-time">${s.restUp&&!Number.isFinite(s.restActualSeconds)?'от 0':sportDurationValue(seconds)}</b></span></span></div>`;};

/* Итог завершённой тренировки: вместо значка «Поделиться» и «Редактировать» — ⋯ с этими пунктами (Астамур 29.11.2026). */
{const renderDetailBeforeMore=renderDetail;
 renderDetail=function(){const html=renderDetailBeforeMore()
  // Каждое упражнение — своя карточка с картинкой, как в превью программы (Астамур 29.11.2026: «единый стиль»).
  .replace('<div class="card record-exercises">','<div class="wf-plan-list record-exercises">')
  .replace(/<article class="set-card record-exercise"><div class="row between"><h3 class="exercise-history-heading"><button class="exercise-history-name" data-action="exercise-history" data-id="([^"]*)"/g,(m,eid)=>m.replace('set-card record-exercise','card record-exercise').replace('<div class="row between">','<div class="row between rd-ex-head">'+wfPlanPic(eid.replace(/&quot;/g,'"').replace(/&amp;/g,'&'))));
  return html.replace(/<span class="training-heading-actions">[\s\S]*?data-action="edit-workout" data-id="([^"]*)">Редактировать<\/button><\/span>/,(m,id)=>`<span class="training-heading-actions"><button type="button" class="exercise-menu-button" data-action="wf-detail-more" data-id="${id}" aria-haspopup="menu" aria-expanded="false" aria-label="Ещё действия с тренировкой">${EXERCISE_DOTS}</button></span>`);};}
function wfDetailMoreClose(){const m=document.querySelector('.wf-detail-menu');if(!m)return false;m.remove();document.querySelectorAll('[data-action="wf-detail-more"][aria-expanded="true"]').forEach(b=>b.setAttribute('aria-expanded','false'));return true;}
window.addEventListener('click',ev=>{
 const b=ev.target.closest?.('[data-action="wf-detail-more"]');
 if(!b){if(!ev.target.closest?.('.wf-detail-menu'))wfDetailMoreClose();else setTimeout(wfDetailMoreClose,0);return;}
 ev.preventDefault();ev.stopImmediatePropagation();if(wfDetailMoreClose())return;
 const id=esc(b.dataset.id),m=document.createElement('div');m.className='exercise-menu wf-ex-menu wf-detail-menu';m.setAttribute('role','menu');
 m.innerHTML=`<button type="button" role="menuitem" data-action="edit-workout-sheet" data-id="${id}">Изменить время</button><button type="button" role="menuitem" data-action="edit-workout" data-id="${id}">Редактировать</button><button type="button" role="menuitem" data-action="share-workout" data-id="${id}">Поделиться</button>`;
 const r=b.getBoundingClientRect();m.style.top=Math.round(r.bottom+4)+'px';m.style.right=Math.round(document.documentElement.clientWidth-r.right)+'px';document.body.append(m);b.setAttribute('aria-expanded','true');m.querySelector('button')?.focus({preventScroll:true});
},true);
document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&wfDetailMoreClose())ev.stopPropagation();},true);

/* Итог тренировки: просмотр и правка на одном экране (Астамур 29.11.2026).
 * Просмотр — только смотреть. ⋯ → «Редактировать» — тот же экран, но подходы и перерывы правятся как в «Настроить»:
 * числа, свайп удаляет подход или перерыв, «+ Перерыв | + Подход». Сверху значок тренировки и название жирным;
 * нажал значок — сетка значков 4 в ряд раскрывается под заголовком и сдвигает остальное вниз. «Готово» сохраняет. */
let wfDetailEdit=null;
function wfDetailIcon(w){return icon(workoutIconName(w));}
function wfDetailStartEdit(id){
 const w=state.workouts.find(x=>x.id===id);if(!w)return;
 const keys=w.exercises.map(e=>{const sets=clone(e.sets).map(s=>{const r=displayedRestSeconds(s);const c={...s,done:false};delete c.prevKeys;delete c.restActualSeconds;delete c.restDone;if(r!=null)c.restSeconds=Math.round(r);return c;});const d=createSetPlan(e.id,'main',sets,exerciseMetrics(e));d.showTicks=true;return d.key;});
 wfDetailEdit={id,keys};detailId=id;render();
}
{const renderDetailBeforeEdit=renderDetail;
 renderDetail=function(){
  const html=renderDetailBeforeEdit(),w=state.workouts.find(x=>x.id===detailId);if(!w)return html;
  const tpl=document.createElement('template');tpl.innerHTML=html;const root=tpl.content.querySelector('.workout-detail');if(!root)return html;
  const head=root.querySelector('.training-heading');
  // Сводка: сверху одной строкой тоннаж, дистанция, время, подходы; ниже пульс и ккал (Астамур 29.11.2026).
  {const top=root.querySelector('.workout-metrics');if(top){const [,dur,sets]=top.children;let extra=root.querySelector('.workout-extra-metrics');if(!extra){extra=document.createElement('div');extra.className='workout-extra-metrics';top.after(extra);}
   const cell=(n,label)=>{if(!n)return;const v=n.querySelector('strong')?.textContent.trim(),u=n.querySelector('small')?.textContent.trim();const d=document.createElement('div');d.innerHTML=`<strong>${esc(label==='Подходы'?v:v+' '+u)}</strong><small>${label}</small>`;extra.append(d);n.remove();};
   cell(dur,'Время');cell(sets,'Подходы');top.classList.add('wf-metrics-two');extra.classList.add('wf-extra-row');top.before(extra);
   // Нет тоннажа и дистанции — пульс и ккал в ту же строку, без второй (Астамур 08.12.2026: «в одну строку уместить»).
   if(extra.children.length<=2&&top.children.length){extra.append(...top.children);extra.classList.add('wf-one-row');top.remove();}}}
  if(wfDetailEdit?.id!==w.id){
   wfDetailEdit=null;
   head?.classList.add('wf-detail-heading');head?.insertAdjacentHTML('afterbegin',`<span class="wf-detail-icon" aria-hidden="true">${wfDetailIcon(w)}</span>`);
   return root.outerHTML;
  }
  const sel=workoutIconValue(w.icon)||'',kind=w.kind||'gym';
  head.outerHTML=`<div class="training-heading wf-detail-heading"><button type="button" class="workout-icon-toggle wf-detail-icon" data-action="toggle-workout-icons" aria-expanded="false" aria-label="Выбрать значок тренировки">${wfDetailIcon(w)}</button><input class="view-title wf-detail-title" name="title" required maxlength="100" value="${esc(w.title)}" aria-label="Название тренировки" autocomplete="off"><span class="training-heading-actions"><button type="submit" class="text-btn wf-detail-done">Готово</button></span></div><input type="hidden" name="icon" value="${esc(sel)}"><fieldset class="workout-icon-picker wf-detail-icons" hidden><legend>Значок тренировки</legend><div class="workout-icon-options">${workoutIconOptions(kind,sel)}</div></fieldset>`;
  root.querySelectorAll('.record-exercise').forEach((card,ei)=>{
   const draft=setPlanDrafts.get(wfDetailEdit.keys[ei]);if(!draft)return;
   [...card.children].forEach(n=>{if(!n.classList.contains('rd-ex-head')&&!n.classList.contains('row'))n.remove();});
   card.insertAdjacentHTML('beforeend',setPlanMarkup(draft));
  });
  root.querySelector('[data-action="repeat-workout"]')?.remove();
  root.querySelector('.record-exercises')?.insertAdjacentHTML('afterend',`<button type="button" class="button wf-detail-more-fields" data-action="edit-workout-sheet" data-id="${esc(w.id)}">Дата, время и заметки</button><button type="button" class="text-btn wf-detail-cancel" data-action="wf-detail-cancel">Отменить правки</button>`);
  return `<form id="wf-detail-form" class="workout-detail is-editing" data-id="${esc(w.id)}" data-icon-kind="${esc(kind)}" novalidate>${root.innerHTML}</form>`;
 };}
window.addEventListener('click',ev=>{
 const b=ev.target.closest?.('[data-action]');if(!b)return;const a=b.dataset.action;
 if(a==='edit-workout'&&b.closest('.wf-detail-menu')){ev.preventDefault();ev.stopImmediatePropagation();wfDetailMoreClose();wfDetailStartEdit(b.dataset.id);return;}
 if(a==='edit-workout-sheet'){ev.preventDefault();ev.stopImmediatePropagation();showWorkoutForm('edit',b.dataset.id);return;}
 if(a==='wf-detail-cancel'){ev.preventDefault();ev.stopImmediatePropagation();wfDetailEdit=null;render();return;}
 // Значок «по виду спорта» показываем самим значком, а не пустой картинкой.
 if(a==='choose-workout-icon'&&b.closest('#wf-detail-form'))setTimeout(()=>{const f=document.getElementById('wf-detail-form'),t=f?.querySelector('.workout-icon-toggle');if(!t)return;const v=workoutIconValue(f.elements.icon.value);t.innerHTML=icon(v||workoutIconName({title:f.elements.title.value,kind:f.dataset.iconKind}));t.classList.remove('is-empty');},0);
},true);
window.addEventListener('submit',ev=>{
 const form=ev.target;if(form?.id!=='wf-detail-form')return;ev.preventDefault();ev.stopImmediatePropagation();
 const w=state.workouts.find(x=>x.id===form.dataset.id);if(!w||!wfDetailEdit)return;
 try{
  const next=clone(w.exercises);
  form.querySelectorAll('[data-set-plan]').forEach(root=>{const ei=wfDetailEdit.keys.indexOf(root.dataset.setPlan);const d=readSetPlanInputs(root);if(ei<0||!d||!next[ei])return;next[ei].sets=d.sets.map(s=>{const c={...s,done:true};if(setRestSeconds(c)!=null)c.restDone=true;return c;});next[ei].metrics=d.metrics;});
  w.exercises=next.filter(e=>e.sets.length);
 }catch(err){toast(err.message||'Проверь значения.');return;}
 const title=String(form.elements.title.value||'').trim();if(title)w.title=title.slice(0,100);
 const ic=workoutIconValue(form.elements.icon.value);if(ic)w.icon=ic;else delete w.icon;
 w.correctedAt=new Date().toISOString();wfDetailEdit=null;persist();render();toast('Изменения сохранены');
},true);

/* Перерыв на линии удаляется свайпом влево, как подход (Астамур 29.11.2026): в тренировке, в «Настроить», в программе и в итоге. */
let wfRestGesture=null,wfRestClickUntil=0;
function wfRestCloseAll(except){document.querySelectorAll('.wf-rest-row.rest-open').forEach(r=>{if(r===except)return;r.classList.remove('rest-open');r.style.removeProperty('--rest-dx');r.querySelector('.wf-rest-kill')?.remove();});}
window.addEventListener('pointerdown',e=>{
 const line=e.target.closest?.('.wf-rest-row .wf-rest-line[data-rest-drum]');
 if(!e.target.closest?.('.wf-rest-kill'))wfRestCloseAll(line?.closest('.wf-rest-row'));
 if(!line||line.disabled||e.button>0)return;wfRestGesture={row:line.closest('.wf-rest-row'),line,id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,h:false};
},true);
window.addEventListener('pointermove',e=>{const g=wfRestGesture;if(!g||g.id!==e.pointerId)return;const dx=e.clientX-g.x,dy=e.clientY-g.y;
 if(!g.h){if(Math.abs(dy)>12&&Math.abs(dy)>Math.abs(dx)){wfRestGesture=null;return;}if(Math.abs(dx)<12||Math.abs(dx)<Math.abs(dy)*1.4)return;g.h=true;}
 g.dx=dx;if(e.cancelable)e.preventDefault();g.row.classList.add('rest-dragging');g.row.style.setProperty('--rest-dx',Math.max(-86,Math.min(0,dx+(g.row.classList.contains('rest-open')?-72:0)))+'px');},{passive:false,capture:true});
function wfRestEnd(e){const g=wfRestGesture;if(!g||g.id!==e.pointerId)return;wfRestGesture=null;g.row.classList.remove('rest-dragging');if(!g.h)return;wfRestClickUntil=Date.now()+400;
 const open=g.dx< -35||(g.row.classList.contains('rest-open')&&g.dx<25);
 if(!open){wfRestCloseAll();return;}
 g.row.classList.add('rest-open');g.row.style.setProperty('--rest-dx','-72px');
 if(!g.row.querySelector('.wf-rest-kill'))g.row.insertAdjacentHTML('beforeend',`<button type="button" class="wf-rest-kill" data-rest-kill="${g.line.dataset.restDrum}" aria-label="Удалить перерыв">${icon('trash')}<span>Убрать</span></button>`);}
window.addEventListener('pointerup',wfRestEnd,true);
window.addEventListener('pointercancel',e=>{if(wfRestGesture?.id===e.pointerId){wfRestGesture=null;wfRestCloseAll();}},true);
window.addEventListener('click',e=>{
 if(Date.now()<wfRestClickUntil&&e.target.closest?.('.wf-rest-line[data-rest-drum]')){e.preventDefault();e.stopImmediatePropagation();return;}
 const k=e.target.closest?.('[data-rest-kill]');if(!k)return;e.preventDefault();e.stopImmediatePropagation();
 const [a,b]=k.dataset.restKill.split(',');
 if(a==='plan'){const root=k.closest('[data-set-plan]');if(!root)return;const t=document.createElement('button');t.type='button';t.hidden=true;t.dataset.action='plan-remove-rest';t.dataset.planIndex=b;root.append(t);t.click();t.remove();return;}
 const undo=deleteWorkoutRow('rest',Number(a),Number(b));if(undo){render();toast('Перерыв удалён',undo);}
},true);
// После свайпа перерыва не раскрываем барабан (нажатие в конце жеста — не нажатие).
{const restDrumToggleBeforeSwipe=restDrumToggle;restDrumToggle=function(btn){if(Date.now()<wfRestClickUntil)return;return restDrumToggleBeforeSwipe(btn);};}
// Правка итога: тап по названию — мигающая черта в конце названия, можно сразу дописывать или стирать (Астамур 29.11.2026).
window.addEventListener('focusin',ev=>{const t=ev.target;if(!t?.matches?.('.wf-detail-title'))return;const end=()=>{try{const n=t.value.length;t.setSelectionRange(n,n);}catch{}};end();setTimeout(end,0);setTimeout(end,60);});

// Правка итога: у подходов те же птички, что в тренировке и в просмотре (Астамур 29.11.2026: «птички пусть везде будут»).
{const planRowsBeforeTicks=setPlanRows;
 setPlanRows=function(draft){
  const html=planRowsBeforeTicks(draft);if(!draft?.showTicks)return html;
  const root=document.createElement('div');root.innerHTML=html;
  root.querySelectorAll('.plan-set-row.set-line').forEach(r=>{if(r.querySelector('.rd-tick'))return;const cols=String(r.style.getPropertyValue('--set-cols')||'').trim().split(/\s+/);if(cols.length&&/^(0|0px)$/.test(cols.at(-1)))cols[cols.length-1]='34px';else cols.push('34px');r.style.setProperty('--set-cols',cols.join(' '));r.insertAdjacentHTML('beforeend',`<span class="rd-tick plan-done is-done" role="img" aria-label="Выполнено">${setCheckDot(0)}</span>`);});
  return root.innerHTML;
 };}

/* Создание программы, вариант D (Астамур 30.11.2026, тред «Упростить создание программы и старт тренировки»):
 * 1) главная: «+ Новая» в заголовке «Мои тренировки» вместо «Создать тренировку» под списком; под названием тренировки —
 *    «5 упражнений · 13 подходов»; карточку смахнуть влево — справа «Удалить» (в сообщении «Вернуть»).
 *    Кнопки ▶ на карточке нет (отклонено 30.11: можно нажать случайно, не видя, что внутри).
 * 2) новая тренировка: под названием сразу «Добавить упражнения в тренировку:», поиск и каталог; ＋ добавляет упражнение,
 *    лист не закрывается, добавленное отмечено ✓ (нажать ✓ — убрать). Когда упражнения есть — подпись «Добавить ещё»,
 *    поиск остаётся, список появляется, когда начинаешь печатать.
 * 3) внизу в конце списка (не прибиты): «Начать тренировку», «Сохранить», «Добавить в расписание». Автосохранения нет:
 *    сохраняется только кнопкой. Пустая тренировка — без кнопок, её нечего сохранять.
 * 4) упражнение в редакторе убирается смахиванием влево (было и раньше, templateEditorSwipe).
 * 5) в готовой тренировке «Добавить упражнение» открывает тот же поиск с ＋ и не закрывается после выбора. */
function wfTemplateSummary(t){
 const items=t?.items||[];if(!items.length)return '';
 const sets=items.reduce((n,item)=>{try{return n+(workoutFlowItemValues(t,item).count||0);}catch{return n+1;}},0);
 const word=(n,a,b,c)=>{const m=n%10,h=n%100;return m===1&&h!==11?a:m>=2&&m<=4&&(h<12||h>14)?b:c;};
 return `${items.length} ${word(items.length,'упражнение','упражнения','упражнений')}${sets?` · ${sets} ${word(sets,'подход','подхода','подходов')}`:''}`;
}
{const diaryBeforeNew=renderDiary;
 renderDiary=function(){
  const root=document.createElement('div');root.innerHTML=diaryBeforeNew();
  const create=root.querySelector('.create-workout[data-action="new-template"]');
  const title=[...root.querySelectorAll('.section-title')].find(s=>s.textContent.trim().startsWith('Мои тренировки'));
  if(create){create.remove();}
  if(title&&!title.querySelector('.wf-new'))title.insertAdjacentHTML('beforeend',`<button type="button" class="text-btn wf-new" data-action="new-template">${icon('plus')} Новая</button>`);
  root.querySelectorAll('.home-favorite[data-id]').forEach(row=>{
   if(row.closest('.row-swipe'))return;
   const t=templates().find(x=>x.id===row.dataset.id);if(!t)return;
   const sub=wfTemplateSummary(t),b=row.querySelector('b');
   if(sub&&b&&!row.querySelector('small'))b.insertAdjacentHTML('afterend',`<small>${esc(sub)}</small>`);
   if(t.recommended)return;
   const wrap=document.createElement('div');wrap.className='row-swipe template-swipe home-swipe';wrap.dataset.id=t.id;
   wrap.innerHTML=`<button type="button" class="swipe-delete" data-action="delete-template" data-id="${esc(t.id)}" aria-label="Удалить тренировку ${esc(t.title)}" tabindex="-1">${icon('trash')}<span>Удалить</span></button><div class="swipe-content"></div>`;
   row.replaceWith(wrap);wrap.querySelector('.swipe-content').append(row);
  });
  return root.innerHTML;
 };}

// Каталог прямо в листе тренировки.
function wfCatRow(e,on,action){
 const html=exerciseCard(e,action);
 const mark=`<span class="wf-cat-mark${on?' is-on':''}" aria-hidden="true">${icon(on?'check':'plus')}</span>`;
 const i=html.lastIndexOf('</button>');
 return (i<0?html:html.slice(0,i)+mark+html.slice(i)).replace('class="card exercise-card"',`class="card exercise-card wf-cat-row" aria-pressed="${on}" aria-label="${on?'Убрать из тренировки':'Добавить в тренировку'}: ${esc(e.name)}"`);
}
function wfCatFormIds(form){return [...form.querySelectorAll('#template-items .template-item [name=exerciseId]')].map(i=>i.value);}
function wfCatRefresh(form){
 const box=form?.querySelector('.wf-cat');if(!box)return;
 const ids=wfCatFormIds(form),count=ids.length,q=box.querySelector('.wf-cat-search').value||'';
 box.querySelector('.wf-cat-label').textContent=count?'Добавить ещё':'Добавить упражнения в тренировку:';
 const list=box.querySelector('.wf-cat-list');
 // Каталог виден, пока собираешь новую (открыл пустой); у готовой — появляется, когда начинаешь печатать.
 // Без поиска — первые 12 и «Показать все», чтобы кнопки внизу списка не уезжали за сотню строк.
 if(!q.trim()&&!wfFiltersOn()&&box.dataset.open!=='1')list.innerHTML='';
 else{const found=wfCatFound(q),all=q.trim()||box.dataset.all==='1',shown=all?found:found.slice(0,12);
  list.innerHTML=sportIconLazy(found.length?shown.map(e=>wfCatRow(e,ids.includes(e.id),'wf-cat-add')).join('')+(shown.length<found.length?`<button type="button" class="text-btn wf-cat-more" data-action="wf-cat-more">Показать все упражнения · ${found.length}</button>`:''):'<p class="empty">Ничего не найдено.</p>');}
 const actions=form.querySelector('.template-actions');if(actions)actions.hidden=!count;
 const empty=form.querySelector('.wf-start-empty');if(empty)empty.hidden=!!count;
}
function wfCatInstall(){
 const form=document.getElementById('template-form');if(!form||form.querySelector('.wf-cat'))return;
 const add=form.querySelector(':scope > [data-action="add-template-item"]');
 const html=`<div class="wf-cat"><p class="wf-cat-label"></p><div class="library-search-row picker-search-row wf-cat-searchrow"><label class="search library-search wf-cat-searchbox">${icon('magnifying-glass')}<input class="wf-cat-search" type="search" placeholder="Добавить упражнение" aria-label="Добавить упражнение" autocomplete="off"></label>${pickerToggleMarkup()}</div><div id="template-picker-filters">${pickerFiltersMarkup()}</div><div class="wf-cat-list exercise-list"></div></div>`;
 if(add)add.outerHTML=html;else{const items=form.querySelector('#template-items');if(!items)return;items.insertAdjacentHTML('afterend',html);}
 if(!form.dataset.id){const h=form.closest('.sheet')?.querySelector('.sheet-top h2,.sheet-top h1,.sheet-top .sheet-title');if(h&&/Создать/.test(h.textContent))h.textContent='Новая тренировка';}
 // «Начать пустую» (Астамур 08.12.2026, после живой тренировки), пока упражнений нет.
 // 08.12 вечер: над подписью и поиском, а не в заголовке (его замечание после проверки).
 if(!form.dataset.id){const cat=form.querySelector('.wf-cat');if(cat&&!cat.querySelector('.wf-start-empty'))cat.insertAdjacentHTML('afterbegin',`<button type="button" class="button wf-start-empty" data-action="wf-start-empty">${icon('play')} Начать тренировку</button>`);}
 // Пока в поиске ничего не набрано, список не показываем (Астамур 08.12.2026).
 form.querySelector('.wf-cat').dataset.open='0';
 const items=form.querySelector('#template-items');if(items)new MutationObserver(()=>wfCatRefresh(form)).observe(items,{childList:true});
 wfCatRefresh(form);
}
new MutationObserver(()=>wfCatInstall()).observe(document.getElementById('modal-root'),{childList:true,subtree:true});
document.addEventListener('input',ev=>{if(!ev.target.matches?.('.wf-cat-search'))return;wfCatRefresh(ev.target.closest('#template-form'));});
window.addEventListener('click',ev=>{const b=ev.target.closest?.('[data-action="wf-start-empty"]');if(!b)return;ev.preventDefault();ev.stopImmediatePropagation();const title=String(document.querySelector('#template-form [name=title]')?.value||'').trim();closeSheet();startWorkout(undefined,title||undefined);},true);
window.addEventListener('click',ev=>{const b=ev.target.closest?.('[data-action="wf-cat-more"]');if(!b)return;ev.preventDefault();ev.stopImmediatePropagation();const box=b.closest('.wf-cat');box.dataset.all='1';wfCatRefresh(b.closest('#template-form'));},true);
window.addEventListener('click',ev=>{
 const b=ev.target.closest?.('[data-action="wf-cat-add"]');if(!b)return;
 ev.preventDefault();ev.stopImmediatePropagation();
 const form=b.closest('#template-form'),d=exercise(b.dataset.id),items=form?.querySelector('#template-items');if(!d||!items)return;
 const have=[...items.querySelectorAll('.template-item')].filter(r=>r.querySelector('[name=exerciseId]')?.value===d.id);
 if(have.length){have.at(-1).remove();toast(d.name+' убрано');return;}
 items.insertAdjacentHTML('beforeend',templateItemRow([d.id,'main',d.defaultSets?.length||1,{metrics:exerciseMetrics(d),sets:d.defaultSets?.map(setPlanCopy)||setPlanStarter(d)}]));
 try{navigator.vibrate?.(8)}catch{}
},true);

// Готовая тренировка: тот же поиск с ＋, лист не закрывается — можно добавить несколько подряд.
wfPlanAddPicker=function(id){
 const ids=()=>(wfPlanTemplate(id)?.items||[]).map(i=>i[0]);
 const list=q=>{const have=ids(),found=wfCatFound(q).slice(0,120);return `<div class="exercise-list">${found.map(e=>wfCatRow(e,have.includes(e.id),'wfd-multi-add')).join('')||'<p class="empty">Ничего не найдено.</p>'}</div>`;};
 openSheet('Добавить упражнения',`<div class="library-search-row picker-search-row"><label class="search library-search">${icon('magnifying-glass')}<input id="wf-plan-search" type="search" placeholder="Добавить упражнение" aria-label="Добавить упражнение" autocomplete="off"></label>${pickerToggleMarkup()}</div><div id="picker-filters">${pickerFiltersMarkup()}</div><div id="wf-plan-results" data-wf-plan-target="${esc(id)}">${list('')}</div>`);
 const input=document.getElementById('wf-plan-search');input?.addEventListener('input',()=>{document.getElementById('wf-plan-results').innerHTML=list(input.value);});
 wfPlanMultiList=list;
};
let wfPlanMultiList=null;
window.addEventListener('click',ev=>{
 const b=ev.target.closest?.('[data-action="wfd-multi-add"]');if(!b)return;ev.preventDefault();ev.stopImmediatePropagation();
 const box=document.getElementById('wf-plan-results'),id=box?.dataset.wfPlanTarget,d=exercise(b.dataset.id),t=wfPlanTemplate(id);if(!id||!d||!t)return;
 const at=t.items.map(i=>i[0]).lastIndexOf(d.id);
 if(at>=0)wfPlanEdit(id,x=>{x.items.splice(at,1);});
 else wfPlanEdit(id,x=>{x.items.push([d.id,'main',d.defaultSets?.length||1,{metrics:exerciseMetrics(d),sets:d.defaultSets?.map(setPlanCopy)||setPlanStarter(d)}]);});
 const q=document.getElementById('wf-plan-search')?.value||'',y=box.scrollTop;if(wfPlanMultiList)box.innerHTML=wfPlanMultiList(q);box.scrollTop=y;
},true);
// Название не вписал — тренировка сохраняется как «Моя тренировка» (подсказка в поле), без ошибки «заполните поле».
window.addEventListener('click',ev=>{const b=ev.target.closest?.('#template-form .template-actions [type=submit]');if(!b)return;const f=b.form,t=f?.elements.title;if(t&&!t.value.trim())t.value=t.placeholder||'Моя тренировка';},true);

// Фильтр у поиска (Астамур 30.11.2026, комментарий в лаборатории: «нужен тоже фильтр») — тот же, что в Каталоге:
// группа → группы мышц → оборудование, выбор общий с Каталогом.
function wfFiltersOn(){return (typeof librarySport!=='undefined'&&librarySport!=='all')||(typeof libraryMuscle!=='undefined'&&libraryMuscle!=='all')||(typeof category!=='undefined'&&category!=='all');}
function wfCatFound(q){const ok=new Set(filteredExercises(String(q||'').trim()).map(e=>e.id));return templateExerciseResults(q).filter(e=>ok.has(e.id));}
{const refreshPickerBeforeCat=refreshPicker;
 refreshPicker=function(){refreshPickerBeforeCat();
  const form=document.getElementById('template-form');if(form?.querySelector('.wf-cat'))wfCatRefresh(form);
  const box=document.getElementById('wf-plan-results');if(box&&wfPlanMultiList){const y=box.scrollTop;box.innerHTML=wfPlanMultiList(document.getElementById('wf-plan-search')?.value||'');box.scrollTop=y;}
 };}

/* 15. «Редактировать» в листе своей тренировки — без второго окна (Астамур 30.11.2026, комментарий в лаборатории).
 *     Как правка записи в Журнале: значок и название становятся полями, все упражнения раскрыты сразу,
 *     сверху «Готово», внизу «Отменить правки» (возвращает тренировку, какой она была до «Редактировать»).
 *     Остаётся всё, что было в окне правки: название, значок, подходы и перерывы у всех упражнений, добавить, убрать, порядок. */
let wfTplEdit=null;
function wfTplEditing(id){return wfTplEdit&&wfTplEdit.id===id;}
{const cardBeforeTplEdit=wfPlanCard;wfPlanCard=function(t,item,i){if(!wfTplEditing(t.id)||wfPlanReorder)return cardBeforeTplEdit(t,item,i);const keep=wfPlanOpen;wfPlanOpen={id:t.id,i};try{return cardBeforeTplEdit(t,item,i);}finally{wfPlanOpen=keep;}};}
function wfTplEditWrap(html,id){
 if(!wfTplEditing(id))return html;const t=templates().find(x=>x.id===id);if(!t||t.recommended){wfTplEdit=null;return html;}
 const root=document.createElement('div');root.innerHTML=html;const head=root.querySelector('.training-heading');
 const sel=workoutIconValue(t.icon)||'',kind=t.kind||'gym';
 if(head)head.outerHTML=`<div class="training-heading wf-detail-heading"><button type="button" class="workout-icon-toggle wf-detail-icon" data-action="toggle-workout-icons" aria-expanded="false" aria-label="Выбрать значок тренировки">${wfDetailIcon(t)}</button><input class="view-title wf-detail-title wf-tpl-title" name="title" maxlength="100" value="${esc(setLabelShow(t.title))}" data-ru-title="${esc(t.title)}" aria-label="Название тренировки" autocomplete="off"><span class="training-heading-actions"><button type="submit" class="wf-detail-done wf-tpl-done" aria-label="Готово"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button></span></div><input type="hidden" name="icon" value="${esc(sel)}"><fieldset class="workout-icon-picker wf-detail-icons" hidden><legend>Значок тренировки</legend><div class="workout-icon-options">${workoutIconOptions(kind,sel)}</div></fieldset>`;
 root.querySelectorAll('.card-start,.next-plan,.wf-plan-schedule').forEach(n=>n.remove());
 root.querySelectorAll('.section-title').forEach(n=>{if(/Расписание/.test(n.textContent))n.remove();});
 root.insertAdjacentHTML('beforeend',`<button type="button" class="text-btn wf-detail-cancel" data-action="wf-tpl-cancel">Отменить правки</button>`);
 return `<form id="wf-tpl-form" class="is-editing" data-id="${esc(id)}" data-icon-kind="${esc(kind)}" novalidate>${root.innerHTML}</form>`;
}
{const a=renderTemplateCard;renderTemplateCard=function(id){return wfTplEditWrap(a(id),id);};}
{const a=renderSection;renderSection=function(id){return wfTplEditWrap(a(id),id);};}
{const closeBeforeTplEdit=closePanel;closePanel=function(){wfTplEdit=null;return closeBeforeTplEdit.apply(this,arguments);};}
function wfTplStoreHead(form){const t=clone(wfPlanTemplate(form?.dataset.id));if(!t)return;const title=String(form.elements.title.value||'').trim();if(title&&!(form.elements.title.dataset.ruTitle&&title===setLabelShow(form.elements.title.dataset.ruTitle)))t.title=title.slice(0,100);   // название на языке экрана не переписывает русское (11.12.2026)
const ic=workoutIconValue(form.elements.icon.value);if(ic)t.icon=sportIconId(ic)||ic;else delete t.icon;storeSportTemplate(t);persist();}
function wfTplDone(){const f=document.getElementById('wf-tpl-form');if(f)wfTplStoreHead(f);wfTplEdit=null;wfPlanOpen=null;wfPlanReorder=null;wfPlanRender();}
window.addEventListener('click',ev=>{
 const b=ev.target.closest?.('[data-action="edit-template"],[data-action="wf-tpl-cancel"],#wf-tpl-form .wf-detail-done');if(!b)return;
 if(b.dataset.action==='edit-template'){if(!b.closest('#panel-root'))return;const t=wfPlanTemplate(b.dataset.id);if(!t||t.recommended)return;ev.preventDefault();ev.stopImmediatePropagation();wfTplEdit={id:t.id,before:clone(t)};wfPlanOpen=null;wfPlanReorder=null;wfPlanRender();return;}
 ev.preventDefault();ev.stopImmediatePropagation();
 if(b.dataset.action==='wf-tpl-cancel'){const before=wfTplEdit?.before;wfTplEdit=null;wfPlanOpen=null;wfPlanReorder=null;if(before){storeSportTemplate(before);persist();}wfPlanRender();toast('Правки отменены');return;}
 wfTplDone();
},true);
window.addEventListener('submit',ev=>{if(ev.target?.id!=='wf-tpl-form')return;ev.preventDefault();ev.stopImmediatePropagation();wfTplDone();},true);
// Название и значок сохраняются сразу, как подходы: закрыл лист — ничего не потерялось. «Отменить правки» возвращает всё.
window.addEventListener('input',ev=>{const f=ev.target.closest?.('#wf-tpl-form');if(f&&ev.target.name==='title')wfTplStoreHead(f);},true);
window.addEventListener('click',ev=>{const b=ev.target.closest?.('#wf-tpl-form [data-action="choose-workout-icon"]');if(!b)return;setTimeout(()=>{const f=document.getElementById('wf-tpl-form');if(!f)return;wfTplStoreHead(f);const tg=f.querySelector('.workout-icon-toggle');if(tg){tg.innerHTML=icon(workoutIconValue(f.elements.icon.value)||workoutIconName({title:f.elements.title.value,kind:f.dataset.iconKind}));tg.classList.remove('is-empty');}},0);});
// «⋯» у упражнения в листе тренировки — верх точек по верху заглавной буквы названия (Астамур 30.11.2026).
(function(){
  let q=0;
  const fit=()=>{q=0;document.querySelectorAll('.wf-plan-head').forEach(h=>{
    const b=h.querySelector('.wf-plan-text b'),m=h.querySelector('.wf-plan-more'),s=m&&m.querySelector('svg');
    if(!b||!s||!b.offsetParent)return;
    if(h.closest('.wf-plan-card')?.getAnimations?.({subtree:true}).length){setTimeout(()=>{if(!q)q=requestAnimationFrame(fit);},WF_FLIP_MS+40);return;}   // посреди раскрытия не мерим
    const cs=getComputedStyle(b),c=document.createElement('canvas').getContext('2d');
    c.font=`${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const t=c.measureText('Р'),r=b.getClientRects()[0];if(!r)return;
    const lh=parseFloat(cs.lineHeight)||r.height;
    const cap=r.top+(lh-(t.fontBoundingBoxAscent+t.fontBoundingBoxDescent))/2+t.fontBoundingBoxAscent-t.actualBoundingBoxAscent;
    const sr=s.getBoundingClientRect(),dot=sr.top+sr.height*10/24;
    const cur=parseFloat(m.style.getPropertyValue('--wf-dots-dy'))||0;
    const dy=Math.round((cur+cap-dot)*2)/2;
    if(Math.abs(dy-cur)>.4){m.style.setProperty('--wf-dots-dy',dy+'px');}
  });};
  new MutationObserver(()=>{if(!q)q=requestAnimationFrame(fit);}).observe(document.documentElement,{childList:true,subtree:true});
  addEventListener('resize',()=>{if(!q)q=requestAnimationFrame(fit);});
})();

/* 16. Два значения — единицы в строке рядом с числом, без подписей над столбцами (Астамур 01.12.2026:
 *     «1 Заплыв 0000 м × 10:00 м:с» помещается). Везде, где строка подхода с двумя значениями: тренировка, правка,
 *     «Настроить», тренировка. Строка подхода — 16 (и название, и числа), иначе с галочкой не влезает. Ширина поля — по числу (или по тусклым нулям), чтобы единица стояла вплотную. */
// Ширина поля — ровно по тексту (01.12.2026): «ch» считает каждую букву шириной нуля, и у «10:00» слева оставалась пустота, «×» уезжал от числа.
const wfFitCanvas=document.createElement('canvas').getContext('2d');
function wfFitInput(i){const t=String(i.value||i.getAttribute('placeholder')||'0'),cs=getComputedStyle(i);wfFitCanvas.font=`${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;const w=Math.ceil(wfFitCanvas.measureText(t).width+parseFloat(cs.paddingLeft||0)+parseFloat(cs.paddingRight||0))+2;i.style.setProperty('width',w+'px','important');}
function wfUnitsInline(root=document){
 root.querySelectorAll?.('.set-line.set-one2:not(.wf-u1)').forEach(row=>{
  const last=String(row.style.getPropertyValue('--set-cols')||'').trim().split(/\s+/).pop()||'0px';
  // С галочкой справа влезает при шрифте 16 (Астамур 01.12.2026, вариант «Всё 16»).
  row.classList.add('wf-u1');if(!/^(0|0px)$/.test(last))row.classList.add('wf-u1-tick');
  // Подписи над столбцами — дубль, если единицы уже в строке (Астамур 01.12.2026). Прячем прямо в элементе: в Safari селектор с :has не сработал.
  const list=row.parentElement?.closest('.set-rows,.plan-set-list')||row.parentElement;list?.querySelectorAll(':scope>.set-units-one2').forEach(h=>h.style.setProperty('display','none','important'));
  row.style.setProperty('--set-cols',`minmax(0,1fr) auto 14px auto ${last}`);
  row.querySelectorAll('.set-metric').forEach(c=>{if(!c.querySelector('.sport-metric-unit')&&c.querySelector('[data-set-time],[data-plan-value="seconds"]'))(c.querySelector('.sport-metric-input')||c).insertAdjacentHTML('beforeend','<span class="sport-metric-unit" aria-hidden="true">м:с</span>');const u=c.querySelector('.sport-metric-unit');if(u&&c.querySelector('[data-plan-value="seconds"],[data-set-time],.set-time-metric')||u&&c.matches('.set-time-metric'))u.textContent='м:с';c.querySelectorAll('input').forEach(wfFitInput);});
 });
}
{const applyBeforeInline=setTwoRowApply;setTwoRowApply=function(root=document){applyBeforeInline(root);wfUnitsInline(document);};}
for(const type of ['input','change','focusout'])window.addEventListener(type,ev=>{const i=ev.target;if(i?.matches?.('.wf-u1 .set-metric input'))setTimeout(()=>wfFitInput(i),0);},true);

/* 17. «Куда добавить» в Каталоге: в списке нет строки «Выбери тренировку» — меню и так о выборе (Астамур 01.12.2026).
 *     Пока ничего не выбрано, та же подсказка видна в закрытом поле поверх него. */
function wfDestPlaceholder(sel){const ph=sel.parentElement?.querySelector('.wf-sel-ph');if(ph)ph.hidden=!!sel.value;}
function wfDestInstall(){document.querySelectorAll('select[name="addDestination"]:not([data-wf-ph])').forEach(sel=>{
 sel.dataset.wfPh='1';const blank=[...sel.options].find(o=>o.value==='');const wasBlank=sel.value==='';blank?.remove();if(wasBlank)sel.selectedIndex=-1;
 const wrap=document.createElement('span');wrap.className='wf-sel-wrap';sel.before(wrap);wrap.append(sel);
 wrap.insertAdjacentHTML('beforeend','<span class="wf-sel-ph" aria-hidden="true">Выбери тренировку</span>');{const cs=getComputedStyle(sel);wrap.style.setProperty('--wf-sel-pad',(parseFloat(cs.paddingLeft)+parseFloat(cs.borderLeftWidth)||16)+'px');const ph=wrap.lastElementChild;ph.style.font=cs.font;}
 wfDestPlaceholder(sel);sel.addEventListener('change',()=>wfDestPlaceholder(sel));setTimeout(()=>wfDestPlaceholder(sel),0);
});}
new MutationObserver(()=>wfDestInstall()).observe(document.documentElement,{childList:true,subtree:true});

/* 18. Плавание: строка называется «Заплыв», а не «Подход» (Астамур 01.12.2026). Как «Подход» — с номером всегда.
 *     Касается упражнений вида спорта «Плавание» (exerciseSports). Своё название строки, если вписано, не трогаем. */
function wfIsSwim(id){const d=exercise(id);if(!d)return false;if(d.id==='swimming'||/плава|заплыв/i.test(d.name||''))return true;// Растяжки тоже в группе «Плавание» — их не трогаем: заплыв — это где есть дистанция.
return typeof exerciseSports==='function'&&exerciseSports(d).includes('swimming')&&exerciseMetrics(d).includes('distance');}
// Единоборства: строка — «Раунд» (Астамур 09.12.2026), по тому же правилу, что «Заплыв». Перерыв остаётся «перерыв».
function wfIsCombat(id){const d=exercise(id);return !!d&&typeof exerciseSports==='function'&&exerciseSports(d).includes('combat');}
function wfRowWord(id){return wfIsSwim(id)?'Заплыв':wfIsCombat(id)?'Раунд':null;}
function wfSwimLabel(sets,word='Заплыв'){(sets||[]).forEach(s=>{if(s&&!String(s.label||'').trim())s.label=word;});}
{const before=createSetPlan;createSetPlan=function(){const draft=before.apply(this,arguments);const w=draft&&wfRowWord(draft.id);if(w)wfSwimLabel(draft.sets,w);return draft;};}
{const before=addPlanSet;addPlanSet=function(draft){const added=before(draft);const w=added&&wfRowWord(draft.id);if(w)wfSwimLabel(draft.sets,w);return added;};}
{const before=setLabelText;setLabelText=function(sets,i){const t=before(sets,i);return /^(Заплыв|Раунд)$/i.test(t)?'1 '+t:t;};}
function wfSwimData(){
 state.active?.exercises?.forEach(e=>{const w=wfRowWord(e.id);if(w)wfSwimLabel(e.sets,w);});
 (typeof templates==='function'?templates():[]).forEach(t=>t.items?.forEach(it=>{const w=wfRowWord(it[0]);if(w&&it[3]?.sets)wfSwimLabel(it[3].sets,w);}));
}
{const before=render;render=function(){try{wfSwimData();}catch{}return before.apply(this,arguments);};}
function wfSwimAddButtons(){document.querySelectorAll('[data-action="plan-add-set"],[data-action="add-set"],.set-add,.td-add-row button').forEach(b=>{
 if(!/^\+ (Подход|Заплыв|Раунд)$/.test(b.textContent.trim()))return;
 let id=null;const plan=b.closest('[data-set-plan]')||b.closest('.plan-add-actions')?.previousElementSibling?.closest?.('[data-set-plan]');
 const key=plan?.dataset.setPlan||b.closest('.wf-plan-body')?.querySelector('[data-set-plan]')?.dataset.setPlan;
 if(key&&typeof setPlanDrafts!=='undefined')id=setPlanDrafts.get(key)?.id;
 if(!id){const card=b.closest('[data-exercise-card]');if(card)id=state.active?.exercises[Number(card.dataset.exerciseCard)]?.id;}
 if(!id&&b.dataset.ei!=null)id=state.active?.exercises[Number(b.dataset.ei)]?.id;
 const want='+ '+((id&&wfRowWord(id))||'Подход');if(b.textContent.trim()!==want)b.textContent=want;
});}
new MutationObserver(()=>wfSwimAddButtons()).observe(document.documentElement,{childList:true,subtree:true});
// В тренировке «+ Подход» — кнопка .set-add со словом отдельно.
function wfSwimWorkoutAdd(){document.querySelectorAll('.set-add[data-action="add-set"][data-ei]').forEach(b=>{const w=b.querySelector('.set-add-word');if(!w)return;const want=wfRowWord(state.active?.exercises[Number(b.dataset.ei)]?.id)||'Подход';if(w.textContent!==want){w.textContent=want;b.setAttribute('aria-label','Добавить '+want.toLowerCase());}});}
new MutationObserver(()=>wfSwimWorkoutAdd()).observe(document.documentElement,{childList:true,subtree:true});

/* 19. Итог и журнал — та же строка подхода, что в тренировке (Астамур 01.12.2026: «Везде единый стиль»):
 * название и числа 16, единицы 14 рядом с числом, два значения — «102.5 кг × 12 повт.» в одну строку без подписей сверху. */
const readExerciseSetBeforeU1=readExerciseSet;
readExerciseSet=function(e,s,index){
 const metrics=setLineMetrics(exerciseMetrics(e));
 if(metrics.length!==2)return readExerciseSetBeforeU1(e,s,index);
 const name=esc(typeof setLabelFull==='function'?setLabelFull(e.sets,index):(index+1)+' Подход');
 const unit=k=>k==='seconds'?'м:с':setLineUnit(k,e.id);
 const val=k=>{const v=readSetValue(s,k);return `<span class="rd-val${v?'':' rd-empty'}">${v||setZero(k,e.id)||'—'}<small>${esc(unit(k))}</small></span>`;};
 const tick=s.done?`<span class="rd-tick plan-done is-done" role="img" aria-label="Выполнено">${setCheckDot(0)}</span>`:'<span class="rd-tick"></span>';
 return `<div class="rd-row rd-inline rd-u1"><span class="rd-name">${name}</span><span class="rd-vals-u1">${val(metrics[0])}<small class="rd-x">×</small>${val(metrics[1])}</span>${tick}</div>`;
};

/* 19б. Таймер упражнения — та же строка: два значения в одну строку с единицами рядом с числом, без подписей сверху
 * (Астамур 01.12.2026: «И в таймере»). Было: «0000 ×» переносилось на вторую строку. */
function wfTdialInline(root=document){
 root.querySelectorAll?.('.td-set.set-two:not(.td-u1)').forEach(row=>{
  if(String(row.dataset.units||'').split('|').length!==2)return;
  row.classList.add('td-u1');
  row.querySelectorAll('.set-metric').forEach(c=>{
   const box=c.querySelector('.sport-metric-input')||c;
   if(!box.querySelector('.sport-metric-unit')&&c.querySelector('[data-set-time]'))box.insertAdjacentHTML('beforeend','<span class="sport-metric-unit" aria-hidden="true">м:с</span>');
   if(c.querySelector('[data-set-time]'))box.querySelector('.sport-metric-unit').textContent='м:с';
   c.querySelectorAll('input').forEach(wfFitInput);
  });
  const list=row.closest('.td-sets');if(list&&!list.querySelector('.td-set.set-two:not(.td-u1)'))list.querySelectorAll(':scope>.set-units').forEach(h=>h.style.setProperty('display','none','important'));
 });
}
{const applyBeforeTd=setTwoRowApply;setTwoRowApply=function(root=document){applyBeforeTd(root);wfTdialInline(document);};}
for(const type of ['input','change','focusout'])window.addEventListener(type,ev=>{const i=ev.target;if(i?.matches?.('.td-u1 .set-metric input'))setTimeout(()=>wfFitInput(i),0);},true);

/* 20. Лист тренировки (Астамур 01.12.2026): значок тренировки сразу перед названием, как в правке;
 *     «Редактировать» — справа в строке «Упражнения», светлее. */
function wfTplViewWrap(html,id){
 if(wfTplEditing(id))return html;const t=templates().find(x=>x.id===id);if(!t)return html;
 const root=document.createElement('div');root.innerHTML=html;const head=root.querySelector('.training-heading');if(!head)return html;
 const edit=head.querySelector('[data-action="edit-template"]'),title=root.querySelector('.wf-plan-title');
 head.classList.add('wf-detail-heading');head.querySelector('.view-title')?.insertAdjacentHTML('beforebegin',`<span class="wf-detail-icon" aria-hidden="true">${wfDetailIcon(t)}</span>`);
 if(edit&&title){edit.classList.add('wf-plan-edit');title.append(edit);}
 return root.innerHTML;
}
{const a=renderTemplateCard;renderTemplateCard=function(id){return wfTplViewWrap(a(id),id);};}
{const a=renderSection;renderSection=function(id){return wfTplViewWrap(a(id),id);};}
// Правка закрывается там же, где открылась (Астамур 01.12.2026): «Редактировать» → «Готово» в строке «Упражнения», без ✓ в круге.
{const wrapBeforeDone=wfTplEditWrap;wfTplEditWrap=function(html,id){
 const out=wrapBeforeDone(html,id);if(!wfTplEditing(id))return out;
 const root=document.createElement('div');root.innerHTML=out;root.querySelector('.training-heading .wf-detail-done')?.remove();
 const title=root.querySelector('.wf-plan-title');if(title&&!title.querySelector('.wf-detail-done'))title.insertAdjacentHTML('beforeend','<button type="button" class="text-btn wf-plan-edit wf-detail-done">Готово</button>');
 return root.innerHTML;};}

/* 21. Плавное раскрытие карточек (Астамур 01.12.2026). Шапка карточки (картинка, название, строка подходов, ⋯) одинакова
 *     в свёрнутой, раскрытой карточке и в правке, поэтому внутри карточки ничего не двигаем: растёт только высота карточки,
 *     нижняя часть с подходами проявляется, карточки ниже едут целиком. Части шапки по отдельности не «доводим»: замер их мест
 *     в момент тапа ловил сжатие нажатой кнопки, и картинка с названием дёргались на 3–4 px (снимки с iPhone 01.12.2026). */
const WF_FLIP_MS=380,WF_FLIP_EASE='cubic-bezier(.25,.8,.3,1)';
function wfFlipSnap(){
 const root=document.getElementById('panel-root');if(!root)return null;const snap={cards:new Map()};
 root.querySelectorAll('.wf-plan-card[data-wf-item]').forEach(c=>{const pid=c.closest('[data-wf-plan-id]')?.dataset.wfPlanId,key=pid+':'+c.dataset.wfItem;snap.cards.set(key,{h:c.getBoundingClientRect().height,open:c.classList.contains('is-open'),dy:c.querySelector('.wf-plan-more')?.style.getPropertyValue('--wf-dots-dy')||''});});
 snap.imgs=[...root.querySelectorAll('img')];   // уже раскрашенные картинки: после перерисовки ставим их же, Safari не рисует их заново (мигали)
 return snap;
}
function wfFlipKeepImgs(snap,root){
 if(!snap?.imgs?.length)return;const pool=new Map();for(const im of snap.imgs){if(!im.complete||im.isConnected)continue;const k=im.getAttribute('src');if(!pool.has(k))pool.set(k,[]);pool.get(k).push(im);}
 root.querySelectorAll('img').forEach(im=>{const old=pool.get(im.getAttribute('src'))?.shift();if(old){old.className=im.className;im.replaceWith(old);}});
}
function wfFlipPlay(snap){
 const root=document.getElementById('panel-root');if(!snap||!root)return;wfFlipKeepImgs(snap,root);
 // ⋯ сразу на прежней высоте: подгонка по первой строке названия не начинается заново с нуля (и при «уменьшении движения» тоже).
 root.querySelectorAll('.wf-plan-card[data-wf-item]').forEach(c=>{const pid=c.closest('[data-wf-plan-id]')?.dataset.wfPlanId,b=snap.cards.get(pid+':'+c.dataset.wfItem),m=c.querySelector('.wf-plan-more');if(b?.dy&&m)m.style.setProperty('--wf-dots-dy',b.dy);});
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 root.querySelectorAll('.wf-plan-card[data-wf-item]').forEach(c=>{
  const pid=c.closest('[data-wf-plan-id]')?.dataset.wfPlanId,b=snap.cards.get(pid+':'+c.dataset.wfItem);if(!b||!c.animate)return;
  const h=c.getBoundingClientRect().height;if(Math.abs(h-b.h)<.5)return;
  c.animate([{height:b.h+'px'},{height:h+'px'}],{duration:WF_FLIP_MS,easing:WF_FLIP_EASE});
  const body=c.querySelector('.wf-plan-body');if(body&&!b.open)body.animate([{opacity:0},{opacity:1}],{duration:WF_FLIP_MS,easing:'ease-out'});
 });
}
{const renderBeforeFlip=wfPlanRender;wfPlanRender=function(){const s=wfFlipSnap();const r=renderBeforeFlip.apply(this,arguments);wfFlipPlay(s);return r;};}

/* 22. Три значения (Астамур 01.12.2026: «пустовато… где три — подписывать за каждым значением ед. изм.»):
 *     «N Подход» и кружок сверху, ниже числа с единицами рядом — «60 кг × 10 повт.  0:45 м:с», без подписей над столбцами.
 *     «×» только между весом и повторами. Четыре значения — так же (Астамур 01.12.2026). */
function wfU3Key(cell){if(cell.matches('.td-time,.set-time-metric')||cell.querySelector('[data-plan-value="seconds"],[data-set-time],.set-time-metric'))return 'seconds';const i=cell.querySelector('input,button');const k=String(i?.dataset.planValue||i?.dataset.set||'').split(',').pop();return k;}
function wfU3Apply(root=document){
 root.querySelectorAll?.('.set-two:not(.wf-u3)').forEach(row=>{
  const vals=row.querySelector(':scope>.set-vals');if(!vals||!/^[34]$/.test(String(String(row.dataset.units||'').split('|').length)))return;
  row.classList.add('wf-u3');const cells=[...vals.children],metrics=cells.filter(c=>!c.matches('.set-x'));const keys=metrics.map(wfU3Key);
  cells.forEach((c,i)=>{if(!c.matches('.set-x'))return;const a=wfU3Key(cells[i-1]||c),b=wfU3Key(cells[i+1]||c);if(!(a==='weight'&&b==='reps'))c.classList.add('wf-x-off');});
  metrics.forEach((c,i)=>{const box=c.querySelector('.sport-metric-input')||c;if(keys[i]==='seconds'){if(!box.querySelector('.sport-metric-unit'))box.insertAdjacentHTML('beforeend','<span class="sport-metric-unit" aria-hidden="true">м:с</span>');box.querySelector('.sport-metric-unit').textContent='м:с';}c.querySelectorAll('input').forEach(wfFitInput);});
  const list=row.parentElement?.closest('.set-rows,.td-sets,.plan-set-list')||row.parentElement;if(list&&!list.querySelector('.set-two:not(.wf-u3)'))list.querySelectorAll(':scope>.set-units:not(.set-units-one2)').forEach(h=>h.style.setProperty('display','none','important'));
 });
}
{const applyBeforeU3=setTwoRowApply;setTwoRowApply=function(root=document){applyBeforeU3(root);wfU3Apply(document);};}
for(const type of ['input','change','focusout'])window.addEventListener(type,ev=>{const i=ev.target;if(i?.matches?.('.wf-u3 .set-metric input'))setTimeout(()=>wfFitInput(i),0);},true);
// Итог и журнал — то же для трёх значений.
{const readBeforeU3=readExerciseSet;readExerciseSet=function(e,s,index){
 const metrics=setLineMetrics(exerciseMetrics(e));if(metrics.length<3||metrics.length>4)return readBeforeU3(e,s,index);
 const name=esc(typeof setLabelFull==='function'?setLabelFull(e.sets,index):(index+1)+' Подход');
 const unit=k=>k==='seconds'?'м:с':setLineUnit(k,e.id);
 const val=k=>{const v=readSetValue(s,k);return `<span class="rd-val${v?'':' rd-empty'}">${v||setZero(k,e.id)||'—'}<small>${esc(unit(k))}</small></span>`;};
 const tick=s.done?`<span class="rd-tick plan-done is-done" role="img" aria-label="Выполнено">${setCheckDot(0)}</span>`:'<span class="rd-tick"></span>';
 const parts=metrics.map((k,i)=>(i&&metrics[i-1]==='weight'&&k==='reps'?'<small class="rd-x">×</small>':'')+val(k)).join('');
 return `<div class="rd-row rd-two rd-u3"><span class="rd-name">${name}</span>${tick}<span class="rd-vals-u1 rd-vals-u3">${parts}</span></div>`;};}

/* 23. Значения не пляшут (Астамур 01.12.2026: «будут строки плясать в столбик?»): внутри одного упражнения
 *     каждое значение занимает ширину самого длинного в своём столбце, число и единица прижаты вправо —
 *     «кг», «повт.», «м», «м:с» стоят ровно друг под другом. Строка по-прежнему прижата к правому краю. */
const WF_ALIGN=[
 ['.set-rows,.td-sets,.plan-set-list','.set-two.wf-u3',':scope>.set-vals>.set-metric,:scope>.set-vals>.td-time'],
 ['.set-rows,.td-sets,.plan-set-list','.td-set.td-u1',':scope>.set-vals>.set-metric,:scope>.set-vals>.td-time'],
 ['.set-rows,.plan-set-list','.set-line.wf-u1',':scope>.set-metric'],
 ['.record-exercise','.rd-row',':scope>.rd-vals-u1>.rd-val'],
];
function wfAlignCols(){
 for(const [listSel,rowSel,cellSel] of WF_ALIGN){
  const lists=new Set();document.querySelectorAll(rowSel).forEach(r=>{const l=r.closest(listSel);if(l)lists.add(l);});
  for(const l of lists){
   const rows=[...l.querySelectorAll(rowSel)].filter(r=>r.offsetParent);const grid=rows.map(r=>[...r.querySelectorAll(cellSel)]);
   grid.flat().forEach(c=>c.style.removeProperty('min-width'));
   const max=[];grid.forEach(cs=>cs.forEach((c,i)=>{max[i]=Math.max(max[i]||0,Math.ceil(c.getBoundingClientRect().width));}));
   grid.forEach(cs=>{if(cs.length!==max.length)return;cs.forEach((c,i)=>{c.style.setProperty('min-width',max[i]+'px');c.classList.add('wf-col');});});
  }
 }
}
let wfAlignQueued=false;function wfAlignSoon(){if(wfAlignQueued)return;wfAlignQueued=true;requestAnimationFrame(()=>{wfAlignQueued=false;wfAlignCols();});}
new MutationObserver(()=>wfAlignSoon()).observe(document.documentElement,{childList:true,subtree:true});
for(const type of ['input','change','focusout'])window.addEventListener(type,()=>setTimeout(wfAlignSoon,0),true);
// §24 Идёт перерыв — его плашка «перерыв 1:00» и дуга вокруг галочки зелёные, как виджет перерыва (Астамур 01.12.2026).
setInterval(()=>{
 const c=typeof engineRestContext==='function'&&state.active?engineRestContext():null,key=c?`${c.ei},${c.si}`:'';
 document.querySelectorAll('.wf-rest-line[data-rest-drum]').forEach(b=>{const on=!!key&&b.dataset.restDrum===key;b.classList.toggle('wf-rest-live',on);
  // Пилюля перерыва заполняется зелёным постепенно, как индикатор (Астамур 08.12.2026).
  if(on){const p=c.progress;b.style.setProperty('--wf-rest-p',String(Math.max(0,Math.min(100,Number(p)||0))));}else b.style.removeProperty('--wf-rest-p');});
},200);
// §26 Просмотр листа: все упражнения сразу раскрыты, вид тот же; «+ Подход» и «+ Перерыв» — только в «Редактировать» (Астамур 04.12.2026).
{const cardBeforeAllOpen=wfPlanCard;wfPlanCard=function(t,item,i){if(wfPlanReorder)return cardBeforeAllOpen(t,item,i);const keep=wfPlanOpen;wfPlanOpen={id:t.id,i};try{return cardBeforeAllOpen(t,item,i);}finally{wfPlanOpen=keep;}};}
// §27 Просмотр листа — только чтение: числа и названия подходов не правятся, клавиатура не открывается, строки не смахиваются; правка — после «Редактировать» (Астамур 04.12.2026).
{let q=0;const lock=()=>{q=0;document.querySelectorAll('.wf-plan-body.wf-plan-view input,.wf-plan-body.wf-plan-view textarea').forEach(i=>{if(!i.readOnly){i.readOnly=true;i.tabIndex=-1;i.dataset.wfViewLock='1';}});};
 new MutationObserver(()=>{if(!q)q=requestAnimationFrame(lock);}).observe(document.documentElement,{childList:true,subtree:true});}

/* Второй тап по птичке (Астамур 08.12.2026, после живой тренировки): первый тап отмечает подход и запускает
 * перерыв после него; второй тап по той же птичке, пока этот перерыв идёт, прерывает перерыв, а подход остаётся
 * отмеченным — как «Дальше» на плашке перерыва. Перерыв уже кончился — тап снимает отметку, как раньше. */
window.addEventListener('click',ev=>{
 const b=ev.target.closest?.('[data-action="set-done"]');if(!b||!state.active)return;
 const ei=Number(b.dataset.ei),si=Number(b.dataset.si),s=state.active.exercises[ei]?.sets[si];if(!s?.done)return;
 const c=typeof engineRestContext==='function'?engineRestContext():null;
 if(!c||c.finished||c.ei!==ei||c.si!==si)return;
 ev.preventDefault();ev.stopImmediatePropagation();
 finishFloatingRest();persist();const y=window.scrollY;render();window.scrollTo(0,y);updateFloatingRest();goToNextSet(ei,si);
 try{navigator.vibrate?.(8)}catch{}
},true);

/* Поиск не только по названию (Астамур 08.12.2026, после живой тренировки: «турник» не находил подтягивания).
 * У каждого упражнения есть скрытый набор слов (✱ поисковый индекс): оборудование с обиходными синонимами
 * (перекладина = турник), группы из фильтра (Турники, Тренажёрный зал, свои группы), группы мышц и их синонимы.
 * Каждое слово запроса должно найтись в названии или в этом наборе; окончания не мешают («на турнике», «ногам»).
 * Справочник упражнений не меняется: набор собирается в приложении. */
const wfSearchEquipmentWords={pull_up_bar:['турник','перекладина'],low_bar:['турник','низкая перекладина'],parallel_bars:['брусья'],barbell:['штанга','гриф'],ez_bar:['штанга','гриф'],trap_bar:['гриф'],dumbbell:['гантели','гантель'],kettlebell:['гиря','гири'],machine:['тренажер'],cable_station:['тренажер','блок','кроссовер','трос'],resistance_band:['резинка','лента','эспандер'],bench:['скамья','скамейка','лавка'],suspension_straps:['петли','trx'],ab_wheel:['ролик','колесо'],step_platform:['степ','платформа'],external_load:['отягощение','вес','блин'],dip_belt:['пояс'],rack:['стойка','рама'],chair:['стул'],wall:['стена'],doorway:['дверь','проем'],support:['опора'],back_extension_bench:['гиперэкстензия','скамья'],
 // Единоборства (Астамур 10.12.2026): обиходные названия снарядов. «пады» и «щит» находят лапы, «груша» — мешок и обе груши, «торс» — манекен.
 heavy_bag:['груша'],focus_mitts:['пады','щит','макивара'],punching_dummy:['торс'],speed_bag:['груша'],double_end_bag:['груша']};
// По названию дисциплины находятся все общие карточки единоборств (ряд 1, после точных совпадений).
const wfSearchGroupWords={combat:['бокс','кикбоксинг','муай-тай','тайский бокс','mma','мма']};
const wfSearchMuscleWords={legs:['ноги','ног','бедра','квадрицепс'],back:['спина','спин','широчайшие'],chest:['грудь','груд'],shoulders:['плечи','плеч','дельты'],arms:['руки','рук','бицепс','трицепс'],glutes:['ягодицы','ягодиц'],core:['пресс','живот','кор']};
const wfSearchSkip=new Set(['на','с','со','в','во','для','и','по','к','у','от']);
// Без умлаутов и ударений (Астамур 11.12.2026): «Klimmzuge» находит «Klimmzüge», «dominada» — «Dominadas»; ß → ss.
// Буквы с надстрочным знаком распадаются на букву и знак, знак убираем: ё → е, ü → u, á → a, ñ → n (и й → и, с обеих сторон одинаково).
const wfSearchNorm=s=>String(s||'').toLowerCase().replaceAll('ß','ss').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
// Не русский язык на экране: ищем и по переводу названия, синонимов, оборудования, мышц и групп на этом языке.
// Синонимы в справочнике со строчной буквы, в словаре перевода строки с заглавной — пробуем обе.
function wfSearchLocal(list){
 const I=window.HappyI18n;if(!I||!I.lang||I.lang==='ru'||typeof I.t!=='function')return [];
 const out=[];
 for(const ru of list){const s=String(ru||'').trim();if(!s)continue;
  for(const v of [s,s[0].toUpperCase()+s.slice(1)]){let t='';try{t=I.t(v)}catch{}if(t&&t!==v){out.push(t);break;}}}
 return out;
}
// Набор слов в два ряда: оборудование и мышцы точнее (ряд 2), группы из фильтра шире (ряд 1): в группу «Турники»
// входят и приседания, поэтому по «турник» сначала идут упражнения на перекладине, потом остальные из группы.
function wfSearchWords(e){
 const eq=Array.isArray(e.equipment)?e.equipment:[],near=[],wide=[];
 for(const k of eq)near.push(SEED.equipment?.[k]||k,...(wfSearchEquipmentWords[k]||[]));
 if(!eq.length||e.category==='Без оборудования')near.push('без оборудования','свой вес');
 try{for(const m of exerciseMuscles(e))near.push(muscleGroups.find(([id])=>id===m)?.[1]||'',...(wfSearchMuscleWords[m]||[]));}catch{}
 if(e.category)wide.push(e.category);
 try{for(const g of exerciseSports(e))wide.push(exerciseGroups().find(x=>x.id===g)?.name||'',...(wfSearchGroupWords[g]||[]));}catch{}
 near.push(...wfSearchLocal(near));wide.push(...wfSearchLocal(wide));
 const split=a=>wfSearchNorm(a.join(' ')).split(/[^a-zа-я0-9-]+/).filter(Boolean);
 return {near:split(near),wide:split(wide)};
}
function wfSearchWordHit(word,index){
 const stem=word.length>=6?word.slice(0,-2):word.length===5?word.slice(0,-1):word;
 return index.some(x=>x.startsWith(stem)||(x.length>=3&&word.startsWith(x)));
}
let wfMatchesByName=null;
// 3 — нашлось в названии, 2 — по оборудованию или мышцам, 1 — только по группе, 0 — не подходит.
function wfSearchScore(e,q){
 if(!String(q||'').trim())return 3;
 if(wfMatchesByName(e,q))return 3;
 if(!e?.id||(typeof retiredFamilyIds!=='undefined'&&retiredFamilyIds.has(e.id)))return 0;
 const words=wfSearchNorm(q).split(/\s+/).filter(w=>w&&!wfSearchSkip.has(w));if(!words.length)return 0;
 const index=wfSearchWords(e);let score=3;
 for(const w of words){const r=wfMatchesByName(e,w)?3:w.length<3?0:wfSearchWordHit(w,index.near)?2:wfSearchWordHit(w,index.wide)?1:0;if(!r)return 0;score=Math.min(score,r);}
 return score;
}
// По названию: прежняя сверка (семьи, части тренировки) или то же без знаков и на языке экрана.
function wfNameHit(e,q){
 const want=wfSearchNorm(q).trim();if(!want)return true;
 const own=[e?.name,e?.en,...(e?.aliases||[]),...(e?.equipment||[]).map(x=>SEED.equipment?.[x]||x)];
 return wfSearchNorm([...own,...wfSearchLocal([e?.name,...(e?.aliases||[])])].join(' ')).includes(want);
}
{const matchesBeforeIndex=matches;wfMatchesByName=(e,q)=>matchesBeforeIndex(e,q)||(!(e?.id&&typeof retiredFamilyIds!=='undefined'&&retiredFamilyIds.has(e.id))&&wfNameHit(e,q));
 matches=function(e,q){return wfSearchScore(e,q)>0;};}
// Самые точные — первыми; внутри ряда порядок справочника. Есть совпадения по названию, оборудованию или мышцам —
// упражнения, которые попали только по группе, не показываем (по «турник» не выходят приседания из группы «Турники»).
// Один порядок в Каталоге и в листе «Добавить упражнения» (Астамур 08.12.2026).
function wfSearchRank(list,q){
 if(!String(q||'').trim())return list;
 const rows=list.map((e,i)=>[e,wfSearchScore(e,q),i]),top=Math.max(0,...rows.map(r=>r[1]));
 const kept=rows.filter(r=>r[1]>0&&(top<2||r[1]>=2));
 // Справочник 2.14: строки хватов и видов («Подтягивания · вариант») идут сразу под карточкой семейства; место группы —
 // по лучшей из её строк.
 const familyOf=r=>r[0].familyRow?(exerciseFamily(r[0].id)?.id||null):r[0].familyId||null,best={};
 for(const r of kept){const f=familyOf(r);if(f)best[f]=Math.max(best[f]||0,r[1])}
 const card=new Set(kept.filter(r=>r[0].familyId&&!r[0].familyRow).map(r=>r[0].familyId));
 const lead=kept.filter(r=>!r[0].familyRow||!card.has(familyOf(r))).sort((a,b)=>((familyOf(b)&&card.has(familyOf(b))?best[familyOf(b)]:b[1])-(familyOf(a)&&card.has(familyOf(a))?best[familyOf(a)]:a[1]))||a[2]-b[2]);
 return lead.flatMap(r=>r[0].familyId&&!r[0].familyRow?[r[0],...kept.filter(x=>x[0].familyRow&&familyOf(x)===r[0].familyId).sort((a,b)=>a[2]-b[2]).map(x=>x[0])]:[r[0]]);
}
{const resultsBeforeRank=templateExerciseResults;templateExerciseResults=function(q=''){return wfSearchRank(resultsBeforeRank(q),q);};}
{const filteredBeforeRank=filteredExercises;filteredExercises=function(q=query){return wfSearchRank(filteredBeforeRank(q),q);};}

/* Порядок упражнений долгим нажатием на название (Астамур 08.12.2026, его «да»): задержал палец на названии —
 * карточка приподнимается, тянешь выше или ниже, отпустил — порядок сохранён. В идущей тренировке это единственный
 * способ; в программе — вместе с ⋯ → «Изменить порядок». Короткий тап по названию работает как раньше. */
let wfLift=null,wfLiftClickUntil=0;
function wfScrollParent(el){for(let n=el.parentElement;n&&n!==document.body;n=n.parentElement){const o=getComputedStyle(n).overflowY;if((o==='auto'||o==='scroll')&&n.scrollHeight>n.clientHeight)return n;}return document.scrollingElement;}
const WF_LIFT_MS=450;
function wfLiftCards(g){return g.kind==='active'?[...g.list.querySelectorAll(':scope > [data-exercise-card]')]:[...g.list.querySelectorAll(':scope > .wf-plan-card')];}
document.addEventListener('pointerdown',ev=>{
 if(ev.button>0||wfLift)return;
 const t=ev.target.closest?.('.set-card .exercise-collapse,.wf-plan-card .wf-plan-toggle');if(!t)return;
 const kind=t.matches('.exercise-collapse')?'active':'plan';
 const card=kind==='active'?t.closest('[data-exercise-card]'):t.closest('.wf-plan-card');const list=card?.parentElement;if(!card||!list)return;
 if(kind==='plan'&&wfPlanReorder)return;
 const g={kind,el:t,card,list,x:ev.clientX,y:ev.clientY,lastY:ev.clientY,pid:ev.pointerId,on:false};
 if(wfLiftCards(g).length<2)return;
 g.timer=setTimeout(()=>{if(wfLift!==g)return;g.on=true;g.top0=card.getBoundingClientRect().top;g.sc=wfScrollParent(card);card.classList.add('wf-lifting');
  // Все упражнения сворачиваются, тянешь уже свёрнутые (Астамур 08.12.2026). Отпустил — раскрыты как были.
  if(kind==='active')wfLiftCards(g).forEach(c=>c.classList.add('is-collapsed'));list.classList.add('wf-lift-all');
  // Карточка остаётся на своём месте (Астамур 08.12.2026: «прыгает наверх»): после сворачивания прокручиваем
  // лист так, чтобы её верх остался под пальцем там же, где был; чего не хватило прокрутки — добираем сдвигом.
  {const q=card.getBoundingClientRect(),sc=g.sc;sc.scrollTop+=q.top-g.top0;
   const r=card.getBoundingClientRect(),rest=g.top0-r.top;g.y=g.lastY-rest;card.style.transform=`translateY(${rest}px)`;}
  if(typeof exerciseSwipeGesture!=='undefined')exerciseSwipeGesture=null;wfPlanGesture=null;
  try{t.setPointerCapture?.(g.pid);}catch{}try{navigator.vibrate?.(12)}catch{}},WF_LIFT_MS);
 wfLift=g;
},true);
document.addEventListener('pointermove',ev=>{
 const g=wfLift;if(!g||ev.pointerId!==g.pid)return;
 if(!g.on){if(Math.hypot(ev.clientX-g.x,ev.clientY-g.y)>8){clearTimeout(g.timer);wfLift=null;}else g.lastY=ev.clientY;return;}
 ev.preventDefault();ev.stopImmediatePropagation();
 const cards=wfLiftCards(g),others=cards.filter(c=>c!==g.card);
 g.card.style.transform=`translateY(${ev.clientY-g.y}px)`;
 const r=g.card.getBoundingClientRect(),center=r.top+r.height/2;
 let target=others.findIndex(c=>{const q=c.getBoundingClientRect();return center<q.top+q.height/2;});if(target<0)target=others.length;
 if(target!==cards.indexOf(g.card)){const before=g.card.getBoundingClientRect().top;
  if(others[target])g.list.insertBefore(g.card,others[target]);else others.at(-1).after(g.card);
  g.y+=g.card.getBoundingClientRect().top-before;g.card.style.transform=`translateY(${ev.clientY-g.y}px)`;try{navigator.vibrate?.(6)}catch{}}
 // У края экрана страница сама едет, чтобы дотянуть до дальних упражнений.
 const edge=60,sc=g.sc||document.scrollingElement;if(ev.clientY<edge)sc.scrollTop-=12;else if(ev.clientY>innerHeight-edge)sc.scrollTop+=12;
},{capture:true,passive:false});
document.addEventListener('touchmove',ev=>{if(wfLift?.on&&ev.cancelable)ev.preventDefault();},{capture:true,passive:false});
document.addEventListener('contextmenu',ev=>{if(wfLift)ev.preventDefault();},true);
function wfLiftEnd(ev,cancel){
 const g=wfLift;if(!g||(ev&&ev.pointerId!==g.pid))return;wfLift=null;clearTimeout(g.timer);if(!g.on)return;
 wfLiftClickUntil=Date.now()+400;g.card.classList.remove('wf-lifting');g.card.style.transform='';g.list.classList.remove('wf-lift-all');
 const cards=wfLiftCards(g);
 if(g.kind==='active'){
  const order=cards.map(c=>Number(c.dataset.exerciseCard));
  if(cancel||order.every((n,k)=>n===k)||!state.active){const dropTop=g.card.getBoundingClientRect().top,i=Number(g.card.dataset.exerciseCard);render();const c=document.querySelector(`[data-exercise-card="${i}"]`);if(c){const sc=wfScrollParent(c);sc.scrollTop+=c.getBoundingClientRect().top-dropTop;}return;}
  const old=state.active.exercises,inv=[];order.forEach((n,k)=>{inv[n]=k;});
  state.active.exercises=order.map(n=>old[n]);
  if(Number.isInteger(state.active.countdown?.ei))state.active.countdown.ei=inv[state.active.countdown.ei];
  if(Number.isInteger(state.active.exercisePlayer?.ei))state.active.exercisePlayer.ei=inv[state.active.exercisePlayer.ei];
  const dropTop=g.card.getBoundingClientRect().top,at=inv[Number(g.card.dataset.exerciseCard)];
  persist();const y=window.scrollY;render();window.scrollTo(0,y);if(typeof updateFloatingRest==='function')updateFloatingRest();
  // Отпустил — упражнение остаётся там, где его оставил палец, а не уезжает с экрана.
  const moved=document.querySelector(`[data-exercise-card="${at}"]`);if(moved){const sc=wfScrollParent(moved);sc.scrollTop+=moved.getBoundingClientRect().top-dropTop;}
 }else{
  const order=cards.map(c=>Number(c.dataset.wfItem)),id=g.card.closest('[data-wf-plan-id]')?.dataset.wfPlanId;
  if(cancel||!id||order.every((n,k)=>n===k)){wfPlanRender();return;}
  if(wfPlanOpen?.id===id)wfPlanOpen={id,i:order.indexOf(wfPlanOpen.i)};
  wfPlanEdit(id,t=>{t.items=order.map(n=>t.items[n]);});
 }
}
document.addEventListener('pointerup',ev=>wfLiftEnd(ev,false),true);
document.addEventListener('pointercancel',ev=>wfLiftEnd(ev,false),true);
window.addEventListener('click',ev=>{if(Date.now()<wfLiftClickUntil&&ev.target.closest?.('.set-card,.wf-plan-card')){ev.preventDefault();ev.stopImmediatePropagation();}},true);

/* 30. Старт из карточки тренировки (Астамур 09.12.2026, его «да» на макет): наверху листа программы — тот же
 *     виджет, что в идущей тренировке. До старта: ▶ на месте паузы, «0:00», ⋯ и «Начать» на месте «Завершить».
 *     ▶ или «Начать» — тот же лист становится текущей тренировкой, без перехода и без въезда нового листа.
 *     «Редактировать» — в ⋯ виджета (его слова 09.12). Отдельной «Начать тренировку» внизу нет.
 *     Программа — шаблон, тренировка — копия на сегодня: вес, повторы и птички пишутся только в тренировку. */
const WF_DOTS='<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="5" cy="12" r="2" fill="currentColor"/><circle cx="12" cy="12" r="2" fill="currentColor"/><circle cx="19" cy="12" r="2" fill="currentColor"/></svg>';
let wfFromCard=false;
function wfCardBar(t){
 const id=esc(t.id),more=`<button type="button" class="workout-more" data-action="wf-card-more" data-id="${id}" aria-label="Ещё действия с тренировкой">${WF_DOTS}</button>`;
 if(state.active)return `<section class="workout-overview wf-card-bar is-busy"><div class="current-bar row between"><div class="wf-card-busy"><small>Идёт тренировка</small><b>${esc(state.active.title||'Тренировка')}</b></div>${more}<button type="button" class="button primary wf-card-go" data-action="resume">Открыть</button></div></section>`;
 return `<section class="workout-overview wf-card-bar"><div class="current-bar row between"><div><div class="active-timer"><button type="button" class="pause-toggle" data-action="wf-card-start" data-id="${id}" aria-label="Начать тренировку">${icon('play')}</button><div class="clock" role="timer">0:00</div></div></div>${more}<button type="button" class="button primary wf-card-go" data-action="wf-card-start" data-id="${id}">Начать</button></div></section>`;
}
function wfCardWrap(html,id){
 const t=templates().find(x=>x.id===id);if(!t||t.recommended)return html;
 const root=document.createElement('div');root.innerHTML=html;
 // Виджет стоит на месте и в «Редактировать», и в «Выбрать» (Астамур 10.12.2026).
 const editing=wfTplEditing(id),start=root.querySelector('.card-start [data-action="start"]');if(!start&&!editing)return html;
 start?.remove();
 root.querySelectorAll('[data-action="edit-template"]').forEach(b=>{b.hidden=true;b.classList.add('wf-card-edit-src');});
 // 09.12.2026 вечер (Астамур): название сверху, виджет под ним, над упражнениями снова подпись «Упражнения» —
 // она отделяет список от виджета. Так же в идущей тренировке.
 const head=root.querySelector('.wf-detail-icons')||root.querySelector('.wf-detail-heading');if(head)head.insertAdjacentHTML('afterend',wfCardBar(t));else root.insertAdjacentHTML('afterbegin',wfCardBar(t));
 root.querySelectorAll('.wf-plan-title .wf-card-edit-src').forEach(b=>root.append(b));
 return root.innerHTML;
}
{const a=renderTemplateCard;renderTemplateCard=function(id){return wfCardWrap(a(id),id);};}
{const a=renderSection;renderSection=function(id){return wfCardWrap(a(id),id);};}
// В идущей тренировке под виджетом — значок и название, как в карточке программы: лист тот же.
{const a=renderActive;renderActive=function(){
 const html=a();const w=state.active;if(!w)return html;
 const root=document.createElement('div');root.innerHTML=html;const ov=root.querySelector('.active-workout > .workout-overview');
 if(ov&&!root.querySelector('.wf-active-heading')){ov.insertAdjacentHTML('beforebegin',`<div class="training-heading wf-detail-heading wf-active-heading"><span class="wf-detail-icon" aria-hidden="true">${wfDetailIcon(w)}</span><h1 class="view-title">${esc(w.title||'Тренировка')}</h1></div>`);
  if(w.exercises?.length)ov.insertAdjacentHTML('afterend','<div class="section-title wf-plan-title wf-active-title"><h2>Упражнения</h2></div>');}
 return root.innerHTML;};}
window.addEventListener('click',ev=>{
 const b=ev.target.closest?.('[data-action="wf-card-start"]');if(!b)return;
 ev.preventDefault();ev.stopImmediatePropagation();
 if(state.active){goto('active');return;}
 wfModesOff();
 // Тот же лист: новый лист не въезжает снизу, содержимое под виджетом проявляется.
 const root=document.getElementById('panel-root');if(root)root.dataset.panelKey='active:active';
 wfFromCard=true;try{startWorkout(b.dataset.id);}finally{wfFromCard=false;}
 if(state.active&&!state.active.templateId){state.active.templateId=b.dataset.id;persist();}
 const s=document.querySelector('#panel-root .panel-screen');if(s){s.classList.add('wf-from-card');setTimeout(()=>s.classList.remove('wf-from-card'),600);}
},true);

/* 31. Главная: долгое нажатие на тренировку — перестановка (Астамур 09.12.2026), вместо меню «Начать» (18.11).
 *     Порядок хранится в state.homeOrder (документ prefs); новые тренировки — в конце. */
function wfHomeItems(root){return [...root.querySelectorAll('.home-favorite[data-id]')].map(r=>r.closest('.home-swipe')||r);}
{const a=renderDiary;renderDiary=function(){
 const order=state.homeOrder;const html=a();if(!Array.isArray(order)||!order.length)return html;
 const root=document.createElement('div');root.innerHTML=html;const items=wfHomeItems(root);const parent=items[0]?.parentElement;
 if(!parent||items.some(i=>i.parentElement!==parent))return html;
 const rank=id=>{const k=order.indexOf(id);return k<0?1e6:k;};
 const anchor=items.at(-1).nextSibling;
 items.map((el,k)=>({el,k,r:rank(el.dataset.id||el.querySelector('[data-id]')?.dataset.id)})).sort((x,y)=>x.r-y.r||x.k-y.k).forEach(({el})=>parent.insertBefore(el,anchor));
 return root.innerHTML;};}
document.addEventListener('pointerdown',ev=>{
 if(ev.button>0||wfLift)return;
 const row=ev.target.closest?.('#page .home-favorite[data-id]');if(!row)return;
 const card=row.closest('.home-swipe')||row,list=card.parentElement;if(!list)return;
 const g={kind:'home',el:row,card,list,x:ev.clientX,y:ev.clientY,lastY:ev.clientY,pid:ev.pointerId,on:false};
 if(wfLiftCards(g).length<2)return;
 g.timer=setTimeout(()=>{if(wfLift!==g)return;g.on=true;g.sc=document.scrollingElement;card.classList.add('wf-lifting');
  try{row.setPointerCapture?.(g.pid);}catch{}try{navigator.vibrate?.(12)}catch{}},WF_LIFT_MS);
 wfLift=g;
},true);
{const a=wfLiftCards;wfLiftCards=function(g){return g.kind==='home'?wfHomeItems(g.list).filter(c=>c.parentElement===g.list):a(g);};}
{const a=wfLiftEnd;wfLiftEnd=function(ev,cancel){
 const g=wfLift;if(!g||g.kind!=='home')return a(ev,cancel);
 if(ev&&ev.pointerId!==g.pid)return;wfLift=null;clearTimeout(g.timer);if(!g.on)return;
 wfLiftClickUntil=Date.now()+400;g.card.classList.remove('wf-lifting');g.card.style.transform='';
 const ids=wfLiftCards(g).map(c=>c.dataset.id||c.querySelector('[data-id]')?.dataset.id);
 if(!cancel){const rest=(state.homeOrder||[]).filter(x=>!ids.includes(x));state.homeOrder=[...ids,...rest];persist();}
 const y=window.scrollY;render();window.scrollTo(0,y);
};}
window.addEventListener('click',ev=>{if(Date.now()<wfLiftClickUntil&&ev.target.closest?.('.home-favorite')){ev.preventDefault();ev.stopImmediatePropagation();}},true);

/* 32. ⋯ в виджете тренировки — выпадающее меню под кнопкой, а не лист снизу (Астамур 09.12.2026).
 *     Так же, как ⋯ у упражнения. В карточке программы: «Редактировать»; в идущей тренировке: сохранить, удалить черновик. */
function wfBarMenuClose(){const m=document.querySelector('.wf-bar-menu');if(!m)return false;m.remove();document.querySelectorAll('.wf-card-bar .workout-more[aria-expanded="true"],.workout-overview .workout-more[aria-expanded="true"]').forEach(b=>b.setAttribute('aria-expanded','false'));return true;}
let wfBarWasOpen=false;
window.addEventListener('pointerdown',()=>{wfBarWasOpen=!!document.querySelector('.wf-bar-menu');},true);
window.addEventListener('click',ev=>{
 const b=ev.target.closest?.('[data-action="wf-card-more"],[data-action="workout-more"],[data-wf-bar]');
 if(!b){if(!ev.target.closest?.('.wf-bar-menu'))wfBarMenuClose();return;}
 ev.preventDefault();ev.stopImmediatePropagation();
 if(b.dataset.wfBar){const what=b.dataset.wfBar,id=b.dataset.id;wfBarMenuClose();
  if(what==='plan'){openScheduleSheet(id);return;}
  if(what==='edit')document.querySelector(`#panel-root .wf-card-edit-src[data-id="${CSS.escape(id)}"]`)?.click();
  else if(what==='fold'){wfFold.has(id)?wfFold.delete(id):wfFold.add(id);wfPlanOpen=null;wfPlanRender();}
  else if(what==='select'){wfSel={id,picked:new Set()};wfPlanOpen=null;wfPlanRender();}
  else if(what==='delete')wfSelDelete();
  // «Отменить» последним пунктом (Астамур 10.12.2026): просто выходит из «Выбрать» и «Редактировать», ничего не удаляет и не откатывает.
  else if(what==='cancel'){wfModesOff();wfPlanRender();}
  else if(what==='save')editTemplate(null,true);
  return;}
 // Повторный тап по ⋯ закрывает меню (Астамур 12.12.2026): общий обработчик меню упражнения успевает убрать его раньше,
 // поэтому смотрим, было ли меню открыто в момент касания.
 if(wfBarMenuClose()||wfBarWasOpen){wfBarWasOpen=false;return;}
 const card=b.dataset.action==='wf-card-more',m=document.createElement('div');m.className='exercise-menu wf-ex-menu wf-bar-menu';m.setAttribute('role','menu');m.setAttribute('aria-label','Действия с тренировкой');
 m.innerHTML=card?wfBarCardItems(b.dataset.id)
  :`<button type="button" role="menuitem" data-wf-bar="save">Сохранить в «Мои тренировки»</button>`; // «Удалить черновик» убран (Астамур 10.12.2026): в идущей тренировке не нужен.
 document.body.append(m);const r=b.getBoundingClientRect(),w=m.offsetWidth;
 m.style.left=Math.max(8,Math.min(innerWidth-w-8,r.right-w))+'px';m.style.top=Math.round(r.bottom+4)+'px';
 b.setAttribute('aria-expanded','true');m.querySelector('button')?.focus({preventScroll:true});
},true);

/* 33. Фон меню ⋯ — «срез фона» (Астамур 09.12.2026, выбор 1 из трёх): тот же градиент листа, но размером с экран;
 *     меню показывает тот кусок, что под ним, а не сжимает весь перелив в свою высоту. */
function wfMenuSlice(m){const r=m.getBoundingClientRect();m.style.setProperty('--wf-menu-x',(-r.left)+'px');m.style.setProperty('--wf-menu-y',(-r.top)+'px');}
new MutationObserver(list=>{for(const rec of list)for(const n of rec.addedNodes)if(n.nodeType===1&&n.matches?.('.wf-ex-menu'))requestAnimationFrame(()=>wfMenuSlice(n));}).observe(document.body,{childList:true});


/* 34. ⋯ виджета в карточке программы (Астамур 10.12.2026): «Редактировать», «Свернуть все», «Выбрать».
 *     «Свернуть все» — остаются шапки с планом одной строкой; тап по названию раскрывает одно, пункт меняется на «Развернуть все».
 *     «Выбрать» — у каждого упражнения кружок вместо ⋯, тап по карточке отмечает; «Готово» в строке «Упражнения» выходит.
 *     В режимах последним пунктом — «Отменить».
 *     Отмечено хоть одно — в ⋯ появляется «Удалить» (с «Вернуть» в подсказке внизу, как у «Убрать»).
 *     Виджет на месте во всех режимах; ▶ или «Начать» закрывают режим (правки уже сохранены) и начинают тренировку. */
const wfFold=new Set();let wfSel=null;
function wfSelecting(id){return !!wfSel&&wfSel.id===id;}
function wfModesOff(){
 if(wfTplEdit){const f=document.getElementById('wf-tpl-form');if(f)wfTplStoreHead(f);wfTplEdit=null;}
 wfSel=null;wfPlanReorder=null;wfPlanOpen=null;
}
function wfBarCardItems(id){
 const e=esc(id),edit=wfTplEditing(id),sel=wfSelecting(id),n=sel?wfSel.picked.size:0,item=(what,text,cls='')=>`<button type="button" role="menuitem"${cls?` class="${cls}"`:''} data-wf-bar="${what}" data-id="${e}">${text}</button>`;
 // Пункта «Добавить в расписание» нет: расписание — виджет под «Начать» (Астамур 12.12.2026).
 return (edit||sel?'':item('edit','Редактировать'))+item('fold',wfFold.has(id)?'Развернуть все':'Свернуть все')+(sel?'':item('select','Выбрать'))+(n?item('delete',`Удалить (${n})`,'danger'):'')+(edit||sel?item('cancel',sportSense('Отменить','выйти из режима')):'');
}
function wfSelDelete(){
 const s=wfSel;if(!s?.picked.size)return;const before=clone(wfPlanTemplate(s.id));if(!before)return;
 const n=s.picked.size;wfSel=null;wfPlanOpen=null;
 wfPlanEdit(s.id,t=>{t.items=t.items.filter((_,i)=>!s.picked.has(i));});
 toast(n===1?'Упражнение удалено':`Удалено упражнений: ${n}`,()=>{storeSportTemplate(before);persist();wfPlanRender();});
}
const WF_SEL_DOT='<span class="set-dot wf-sel-dot" aria-hidden="true"><svg class="set-ring" viewBox="0 0 24 24"><circle class="set-ring-track" cx="12" cy="12" r="11"/></svg><svg class="set-tick" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>';
{const a=wfPlanCard;wfPlanCard=function(t,item,i){
 const open=wfPlanOpen?.id===t.id&&wfPlanOpen.i===i,html=a(t,item,i),fold=wfFold.has(t.id)&&!wfPlanReorder&&!open,sel=wfSelecting(t.id);
 if(!fold&&!sel)return html;
 const root=document.createElement('div');root.innerHTML=html;const card=root.firstElementChild;if(!card)return html;
 if(fold){card.querySelector('.wf-plan-body')?.remove();card.classList.remove('is-open');card.querySelector('.wf-plan-toggle')?.setAttribute('aria-expanded','false');}
 if(sel){const on=wfSel.picked.has(i),name=card.querySelector('.wf-plan-text b')?.textContent||'';
  card.classList.add('wf-sel-card');card.classList.toggle('is-picked',on);
  const tg=card.querySelector('.wf-plan-toggle');if(tg){tg.dataset.action='wfsel-pick';tg.removeAttribute('aria-expanded');tg.setAttribute('aria-pressed',String(on));}
  card.querySelector('.wf-plan-more,.wf-plan-handle')?.replaceWith(Object.assign(document.createElement('span'),{className:'wf-sel-mark'}));
  card.querySelector('.wf-sel-mark').outerHTML=`<button type="button" class="set-check wf-sel-check${on?' is-on':''}" data-action="wfsel-pick" data-id="${esc(t.id)}" data-i="${i}" aria-pressed="${on}" aria-label="${on?'Снять отметку':'Отметить'}: ${esc(name)}">${WF_SEL_DOT}</button>`;}
 return card.outerHTML;};}
{const a=workoutFlowPreview;workoutFlowPreview=function(t){
 const html=a(t);if(!t?.items?.length||!wfSelecting(t.id))return html;
 const root=document.createElement('div');root.innerHTML=html;const plan=root.querySelector('.wf-plan');if(!plan)return html;
 plan.classList.add('is-selecting');plan.querySelector('.wf-plan-add')?.remove();
 const n=wfSel.picked.size,title=plan.querySelector('.wf-plan-title');
 if(title){const h=title.querySelector('h2');if(h)h.textContent=n?`Выбрано: ${n}`:'Выбери упражнения';title.insertAdjacentHTML('beforeend','<button type="button" class="text-btn wf-plan-edit wf-sel-done" data-action="wfsel-done">Готово</button>');}
 return root.innerHTML;};}
// В режиме выбора «Готово» правки прячется: сначала закрывается выбор.
{const a=renderTemplateCard;renderTemplateCard=function(id){const h=a(id);return wfSelecting(id)?h.replace(/<button type="button" class="text-btn wf-plan-edit wf-detail-done">Готово<\/button>/,''):h;};}
{const a=renderSection;renderSection=function(id){const h=a(id);return wfSelecting(id)?h.replace(/<button type="button" class="text-btn wf-plan-edit wf-detail-done">Готово<\/button>/,''):h;};}
window.addEventListener('click',ev=>{
 const b=ev.target.closest?.('[data-action="wfsel-pick"],[data-action="wfsel-done"],.wf-plan.is-selecting .wf-plan-card');if(!b||!wfSel)return;
 ev.preventDefault();ev.stopImmediatePropagation();
 if(b.dataset.action==='wfsel-done'){wfSel=null;wfPlanRender();return;}
 const i=Number(b.dataset.i??b.closest('.wf-plan-card')?.dataset.wfItem);if(!Number.isInteger(i))return;
 wfSel.picked.has(i)?wfSel.picked.delete(i):wfSel.picked.add(i);wfPlanRender();
},true);
// Пока идёт выбор, карточки не смахиваются и не перетаскиваются.
for(const type of ['pointerdown'])window.addEventListener(type,ev=>{if(wfSel&&ev.target.closest?.('.wf-plan.is-selecting .wf-plan-card'))ev.stopPropagation();},true);
// Закрыл лист — режимы сброшены; свёрнутость помнится, пока открыто приложение.
{const a=closePanel;closePanel=function(){wfSel=null;return a.apply(this,arguments);};}
