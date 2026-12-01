const timerCommands=[
  ['history','История'],
  ['save','Сохранить'],
  ['reset','Сбросить'],
  ['settings','Настроить'],
];
let timerActionsState=null;

function timerActionsTrigger(kind,ei=''){
  return `<button type="button" class="timer-actions-trigger" data-action="timer-actions-open" data-timer-kind="${kind}" data-ei="${ei}" aria-haspopup="dialog">Действия</button>`;
}

// Лаборатория (Астамур 28.11.2026): у отдельного таймера вместо «Действия» три ссылки, сброс — кнопкой у циферблата.
const timerActionLinksList=[['history','История'],['save','Сохранить'],['settings','Настроить']];
function timerActionLinks(kind,ei=''){
  return `<div class="timer-actions-row">${timerActionLinksList.map(([key,title])=>`<button type="button" class="timer-actions-trigger" data-action="timer-actions-run" data-run="${key}" data-timer-kind="${kind}" data-ei="${ei}">${title}</button>`).join('')}</div>`;
}
function runTimerAction(kind,ei,command){
  const context=timerActionsContext(kind,ei);
  if(!context)return false;
  timerActionsState={context,focus:document.activeElement,confirm:false};
  runTimerCommand(command);
  return true;
}

function timerActionsContext(kind,ei){
  if(kind==='free'){
    const draft=freeTimer();
    return {kind,draft,mode:draft.mode,session:draft.sessions[draft.mode]};
  }
  const workout=state.active,exercise=workout?.exercises[ei];
  return exercise?{kind:'exercise',ei,workout,exercise}:null;
}

function timerActionsContextValid(context){
  if(!context)return false;
  if(context.kind==='free'){
    const {draft,mode,session}=context;
    return state.freeTimer===draft&&draft.mode===mode&&draft.sessions[mode]===session;
  }
  return state.active===context.workout&&context.workout.exercises[context.ei]===context.exercise;
}

function closeTimerActions(){
  const focus=timerActionsState?.focus;
  timerActionsState=null;
  document.getElementById('timer-actions-root')?.remove();
  if(focus?.isConnected)focus.focus({preventScroll:true});
}

function showTimerActionsPanel(panel,context,focus,confirm=false){
  closeTimerActions();
  timerActionsState={context,focus,confirm};
  const root=document.createElement('div');
  root.id='timer-actions-root';
  root.innerHTML=`<div class="timer-actions-backdrop" data-action="timer-actions-cancel" aria-hidden="true"></div>${panel}`;
  document.body.append(root);
  root.querySelector('button')?.focus();
}

function openTimerActions(kind,ei,focus){
  const context=timerActionsContext(kind,ei);
  if(!context)return;
  showTimerActionsPanel(`<section class="timer-actions-list" data-happy-menu role="dialog" aria-modal="true" aria-label="Действия таймера">
    ${timerCommands.map(([id,label])=>`<button type="button" data-action="timer-actions-run" data-timer-command="${id}">${label}</button>`).join('')}
    <button type="button" data-action="timer-actions-cancel">Отмена</button>
  </section>`,context,focus);
}

function runTimerCommand(command){
  const context=timerActionsState?.confirm?null:timerActionsState?.context;
  if(!timerActionsContextValid(context)){closeTimerActions();return;}
  closeTimerActions();
  if(command==='reset'){requestTimerReset(context.kind,context.ei);return;}
  if(context.kind==='free'){
    if(command==='history')openFreeTimerHistory();
    if(command==='save')openFreeSave();
    if(command==='settings')openFreeSettings();
    return;
  }
  const {ei,workout,exercise}=context;
  if(command==='history'){
    playerView.history=true;
    renderExercisePlayerView(ei);
  }
  if(command==='save'){
    if(saveExercisePlayerResult(ei)){
      renderExercisePlayerView(ei);
      toast(state.active?.exercisePlayer?.independent===false?'Подходы отмечены':'Результат сохранён в упражнении');
    }else toast('Сначала запусти таймер');
  }
  if(command==='settings'){
    openExerciseEditor(exercise.id,ei);
    if(document.getElementById('exercise-config-form')){
      // Назад к таймеру — смахнуть лист вниз, ссылки «← К таймеру» нет (Астамур 28.11.2026, лаборатория).
      if(typeof sheetReturnTo==='function'){
        sheetReturnTo(()=>{if(state.active?.id===workout.id)openExercisePlayer(ei);});
      }
    }
  }
}

function openFreeTimerHistory(){
  const entries=state.workouts.filter(w=>w.source==='Отдельный таймер'&&!w.demo).sort((a,b)=>b.start.localeCompare(a.start));
  openSheet('История отдельного таймера',`<button type="button" class="text-btn sheet-back" data-action="free-back">← К таймеру</button><div class="stack">${entries.map(w=>workoutCard(w,true)).join('')||'<p class="sheet-info">Сохранённых результатов пока нет.</p>'}</div>`,'free-history');
}

function requestTimerReset(kind,ei){
  const context=timerActionsContext(kind,ei);
  if(!context)return false;
  const free=kind==='free';
  const title=free?'Сбросить текущий отсчёт?':'Сбросить таймеры упражнения?';
  const details=free?'Время и круги этого отсчёта будут очищены.':'Время, круги и несохранённые настройки таймера и секундомера этого упражнения будут очищены.';
  showTimerActionsPanel(`<section class="timer-reset-dialog" role="dialog" aria-modal="true" aria-labelledby="timer-reset-title">
    <h2 id="timer-reset-title">${title}</h2>
    <p>${details} Сохранённые результаты останутся в истории.</p>
    <div class="timer-reset-actions">
      <button type="button" class="button" data-action="timer-actions-cancel">Отмена</button>
      <button type="button" class="button primary" data-action="timer-actions-reset-confirm">Сбросить</button>
    </div>
  </section>`,context,timerActionsState?.focus??document.activeElement,true);
  return true;
}

function confirmTimerReset(){
  const context=timerActionsState?.confirm?timerActionsState.context:null;
  if(!timerActionsContextValid(context)){closeTimerActions();return false;}
  let undo;
  if(context.kind==='free'){
    const {draft,mode,session}=context;
    const snapshot=clone(session);
    snapshot.elapsed=freeElapsed();
    snapshot.anchor=Date.now();
    snapshot.running=false;
    const fresh=newFreeSession(mode);
    draft.sessions[mode]=fresh;
    const signature=JSON.stringify(fresh);
    undo=()=>{
      if(state.freeTimer!==draft||draft.sessions[mode]!==fresh||JSON.stringify(fresh)!==signature)return false;
      draft.sessions[mode]=snapshot;
      persist();
      renderFreeTimer();
      syncFreeTimerFab();
      return true;
    };
  }else{
    const {workout,exercise,ei}=context;
    if(workout.exercisePlayer&&workout.exercisePlayer.ei!==ei){
      closeTimerActions();
      toast('Сначала останови другой таймер');
      return false;
    }
    const fields=['timerDraft','timerModeSessions','timerRowDetails'];
    const before={};
    for(const key of fields)before[key]=exercise[key]===undefined?undefined:clone(exercise[key]);
    const player=workout.exercisePlayer?clone(workout.exercisePlayer):null;
    if(player){
      player.elapsed=exercisePlayerElapsed(workout.exercisePlayer);
      player.startedAt=playerNow();
      player.running=false;
    }
    resetExercisePlayer(ei);
    const signature=JSON.stringify(fields.map(key=>exercise[key]));
    undo=()=>{
      if(state.active!==workout||workout.exercises[ei]!==exercise||workout.exercisePlayer||JSON.stringify(fields.map(key=>exercise[key]))!==signature)return false;
      for(const key of fields){
        if(before[key]===undefined)delete exercise[key];
        else exercise[key]=clone(before[key]);
      }
      workout.exercisePlayer=player;
      persist();
      renderExercisePlayerView(ei);
      return true;
    };
  }
  closeTimerActions();
  persist();
  if(context.kind==='free'){
    renderFreeTimer();
    syncFreeTimerFab();
  }else renderExercisePlayerView(context.ei);
  toast('Отсчёт сброшен',undo);
  return true;
}

window.addEventListener('click',event=>{
  const button=event.target.closest?.('[data-action]');
  if(!button||!button.dataset.action.startsWith('timer-actions-'))return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if(button.disabled)return;
  const {action,timerKind,timerCommand,ei,workoutId}=button.dataset;
  if(action==='timer-actions-open')openTimerActions(timerKind,Number(ei),button);
  if(action==='timer-actions-cancel')closeTimerActions();
  if(action==='timer-actions-run'){if(button.dataset.run)runTimerAction(timerKind,ei===''||ei===undefined?undefined:Number(ei),button.dataset.run);else runTimerCommand(timerCommand);}
  if(action==='timer-actions-reset-confirm')confirmTimerReset();
  if(action==='timer-actions-return'&&state.active?.id===workoutId)openExercisePlayer(Number(ei));
},true);

window.addEventListener('keydown',event=>{
  if(!timerActionsState)return;
  if(event.key==='Escape'){
    event.preventDefault();
    event.stopImmediatePropagation();
    closeTimerActions();
  }
  if(event.key==='Tab'){
    const items=[...document.getElementById('timer-actions-root').querySelectorAll('button:not(:disabled)')];
    const current=items.indexOf(document.activeElement);
    const step=event.shiftKey?-1:1;
    const next=current<0?(event.shiftKey?items.length-1:0):(current+step+items.length)%items.length;
    event.preventDefault();
    items[next]?.focus();
  }
},true);
