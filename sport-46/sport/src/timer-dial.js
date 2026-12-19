/* Таймер-циферблат (Астамур 27.11.2026, макет «Сейчас» на холсте «Sport: таймер-циферблат»).
 * Таймер — то же упражнение, развёрнутое на весь экран: строки внизу — его подходы, всё, что намерил таймер,
 * сразу пишется в подход.
 * - Сверху название и ⋯ (то же меню, что у упражнения в тренировке), под ним «Таймер | Секундомер».
 * - Циферблат с делениями: на таймере риски гаснут по ходу, на секундомере загораются.
 * - Под циферблатом два круга 80: справа ▶ / ❚❚ (в секундомере на ходу ■), слева «Сброс», в идущем секундомере «Круг».
 * - Секундомер: «Круг» пишет время в следующий подход. Переключатель «От старта» в кольце: выключен — время круга
 *   (от прошлого нажатия, lap), включён — время от старта (split). Крупные цифры всегда от старта.
 * - Переключение режимов значения не стирает (сессии режимов хранит setExercisePlayerMode).
 * - Верх (от названия до кнопок) закреплён, подходы под ним прокручиваются.
 * Старый вид остаётся только для прежних отдельных таймеров (independent). */

function tdialOn(e){return !!e&&timerBound(e)&&exerciseHasMetric(e,'seconds');}
function tdialSplit(e){return e?.timerSplit===true;}
// Время, которое пишется в подход за i-й круг секундомера.
function tdialLapValue(e,p,i){const lap=p?.laps?.[i];if(!lap)return 0;return Math.round((tdialSplit(e)?lap.elapsed:lap.seconds)*100)/100;}
function tdialWriteLaps(e,p){
  if(!e||!p||p.mode!=='stopwatch'||!Array.isArray(p.setIndices))return;
  (p.laps||[]).forEach((lap,i)=>{const s=e.sets[p.setIndices[i]];if(s){s.seconds=tdialLapValue(e,p,i);s.done=true;}});
}
// Какой подход сейчас идёт: секундомер — следующий за последним кругом, таймер — текущий раунд.
function tdialLiveSet(e,ei,p,status){
  if(!p||p.ei!==ei||p.finished||!(p.running||p.elapsed>0))return null;
  if(p.mode==='stopwatch'){const i=p.laps?.length||0;const si=p.setIndices?.[i];return Number.isInteger(si)?si:timerPendingIndices(e).find(x=>!(p.setIndices||[]).includes(x))??null;}
  const si=p.setIndices?.[status.round-1];return Number.isInteger(si)?si:null;
}
function tdialLiveSeconds(e,p,status){
  if(p.mode==='stopwatch'){const last=p.laps?.at(-1)?.elapsed||0;return tdialSplit(e)?status.elapsed:Math.max(0,status.elapsed-last);}
  return status.phase==='rest'?0:status.remaining;
}
// Вид циферблата как у прежнего большого таймера (Астамур 28.11.2026): тонкое кольцо, риски снаружи,
// по кольцу идёт белая дуга с точкой; круги секундомера — жёлтые засечки на кольце с номером.
const TDIAL_C=135,TDIAL_R=107;
function tdialPt(sec,r){const a=(sec%60)*6*Math.PI/180;return [(TDIAL_C+Math.sin(a)*r).toFixed(1),(TDIAL_C-Math.cos(a)*r).toFixed(1)];}
function tdialProgress(p,status){
  if(p.mode==='stopwatch')return status.elapsed>0?(status.elapsed%60)/60:0;
  const whole=status.workDuration||playerProgram(p)[0]?.workSeconds||0;
  if(status.phase==='rest'||!whole)return 0;
  return Math.max(0,Math.min(1,1-status.remaining/whole));
}
function tdialTicks(){
  return Array.from({length:60},(_,k)=>{const major=k%5===0,[x1,y1]=tdialPt(k,major?119:122),[x2,y2]=tdialPt(k,major?130:126);
    return `<line class="${major?'major':''}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;}).join('');
}
function tdialHands(p,status){
  const len=2*Math.PI*TDIAL_R,f=tdialProgress(p,status),started=status.elapsed>0||p.running;
  const arc=`<circle class="arc" cx="${TDIAL_C}" cy="${TDIAL_C}" r="${TDIAL_R}" stroke-dasharray="${(len*f).toFixed(1)} ${len.toFixed(1)}" transform="rotate(-90 ${TDIAL_C} ${TDIAL_C})"/>`;
  const [dx,dy]=tdialPt(f*60,TDIAL_R),dot=`<circle class="dot" cx="${dx}" cy="${dy}" r="5"/>`;
  const laps=p.mode==='stopwatch'?(p.laps||[]).map((l,i)=>{const [x1,y1]=tdialPt(l.elapsed,TDIAL_R-9),[x2,y2]=tdialPt(l.elapsed,TDIAL_R+9),[tx,ty]=tdialPt(l.elapsed,TDIAL_R-22);return `<line class="lap" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/><text x="${tx}" y="${(Number(ty)+5).toFixed(1)}">${i+1}</text>`;}).join(''):'';
  return arc+laps+dot;
}
const TDIAL_ICON={
  play:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg>',
  pause:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6v12M15 6v12"/></svg>',
  stop:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="1"/></svg>',
  check:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  reset:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 5v5h5"/><path d="M5.2 14.5a7.5 7.5 0 1 0 1.3-7.8L4.5 10"/></svg>',
  plus:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>'
};
// Крупная кнопка таймера: значок над словом (Астамур 28.11.2026). Места кнопок постоянные — см. .td-controls.
function tdialWord(word,ic){return `<span class="td-tbtn-ic">${TDIAL_ICON[ic]}</span><span class="td-tbtn-word">${word}</span>`;}
// «+ Перерыв | + Подход» под подходами таймера — как в тренировке (Астамур 29.11.2026).
function tdialAddRow(e,ei){const last=e.sets.at(-1),noRest=!last||last.restAfter||last.lap||setRestSeconds(last)!=null;
  return `<div class="td-add-row"><button type="button" class="set-add wf-add-rest" data-action="wf-add-rest" data-ei="${ei}" ${noRest?'disabled':''}>+ Перерыв</button><span class="wf-add-sep" aria-hidden="true"></span><button type="button" class="set-add" data-action="add-set" data-ei="${ei}" ${e.sets.length>=50?'disabled':''}>+ Подход</button></div>`;}
function tdialRows(e,ei,p,status){
  const metrics=setLineMetrics(exerciseMetrics(e)),live=tdialLiveSet(e,ei,p,status);
  // Строки как в тренировке (Астамур 28.11.2026): те же колонки и порядок (время последним), «—» в пустом поле,
  // перерыв — строкой с номером после своего подхода.
  const units={weight:(typeof weightUnit==='function'?weightUnit(e):'кг'),reps:'повт.',distance:'м'},cols=typeof workoutFlowNoteCols==='function'?workoutFlowNoteCols(e,metrics).replace(/46px$/,'44px'):'';
  const html=e.sets.map((s,si)=>{
    const name=setLabelFull(e.sets,si),isLive=si===live;
    const time=isLive?`<b class="td-time live" data-tdial-live="${si}">${playerDisplay(tdialLiveSeconds(e,p,status),p.mode!=='stopwatch')}</b>`:`<span class="td-time">${setTimeInput(e,ei,si,s)}</span>`;
    const cells=metrics.map((key,j)=>(j?'<span class="set-x" aria-hidden="true">×</span>':'')+(key==='seconds'?time:setMetricInput(e,ei,si,key,s[key]||'',units[key],{weight:999,reps:10000,distance:100000}[key],key==='weight'?'.5':'1',metricName(key)))).join('');
    const rest=setRestSeconds(s)!=null||(si===e.sets.length-1&&s.restAfter)?(typeof wfRestRow==='function'?wfRestRow(e,ei,si,setRestSeconds(s)??60):''):'';
    return `<div class="td-set${isLive?' is-live':''}${s.done?' is-done':''}"${cols?` style="grid-template-columns:${cols}"`:''}><span class="td-name${isLive?' is-live':''}">${esc(name)}</span>${cells}<button type="button" class="td-check set-check${s.done?' complete':''}" data-action="set-done" data-ei="${ei}" data-si="${si}" aria-pressed="${!!s.done}" aria-label="${s.done?'Снять отметку':'Отметить'}: ${esc(name)}, ${esc(e.name)}">${setCheckDot(0)}</button></div>${rest}`;
  }).join('');
  return typeof setValuesLookHtml==='function'?setValuesLookHtml(html):html;
}
function tdialModeBlock(down,attr){return `<div class="td-mode"><span class="td-mode-words" aria-hidden="true"><b class="${down?'on':''}">Таймер</b><b class="${down?'':'on'}">Секундомер</b></span><label class="td-split td-mode-sw"><input type="checkbox" role="switch" ${attr} ${down?'':'checked'} aria-label="Секундомер вместо таймера"><span class="td-switch" aria-hidden="true"><span></span></span></label></div>`;}
function tdialBody(ei){
  const e=state.active.exercises[ei],p=playerPreview(ei),s=exercisePlayerStatus(p),running=p.running&&!workoutIsPaused(state.active),down=p.mode!=='stopwatch';
  const big=down?s.remaining:s.elapsed,whole=down?(s.workDuration||playerProgram(p)[0]?.workSeconds||0):0;
  const started=p.running||p.elapsed>0;
  // Под цифрами — «Таймер · Секундомер» и выключатель режима; между кнопками остаётся «От старта» (Астамур 28.11.2026).
  const sub=tdialModeBlock(down,`data-tdial-mode="${ei}"`);
  const mid=`<div class="td-switches"><label class="td-split${down?' is-off':''}"><span>От старта</span><input type="checkbox" role="switch" data-tdial-split="${ei}" ${!down&&tdialSplit(e)?'checked':''} ${down?'disabled':''} aria-label="Писать в подход время от старта"><span class="td-switch" aria-hidden="true"><span></span></span></label></div>`;
  // Кнопки — крупные слова, как в прежнем таймере (Астамур 28.11.2026): слева Старт/Пауза/Стоп, справа «+ Круг» или «Сброс».
  const right=!down&&running?`<button type="button" class="td-tbtn td-tbtn-right" data-action="player-new-round" data-ei="${ei}" ${playerCanAddRound(p)?'':'disabled'} aria-label="Круг">${tdialWord('Круг','plus')}</button>`
    :`<button type="button" class="td-tbtn td-tbtn-right" data-action="player-reset" data-ei="${ei}" ${started||p.finished?'':'disabled'}>${tdialWord('Сброс','reset')}</button>`;
  const left=!down&&running?`<button type="button" class="td-tbtn" data-action="tdial-stop" data-ei="${ei}" aria-label="Стоп, записать в подходы">${tdialWord('Стоп','stop')}</button>`
    :`<button type="button" class="td-tbtn" data-action="player-toggle" data-ei="${ei}">${running?tdialWord('Пауза','pause'):tdialWord('Старт','play')}</button>`;
  return `<div class="exercise-player td-root" data-player-ei="${ei}" data-tdial-running="${running}" data-tdial-sign="${tdialSign(e,p)}">
<div class="td-top">
 <div class="td-name-row"><h3>${esc(e.name)}</h3><button type="button" class="exercise-menu-button td-more" data-action="tdial-settings" data-ei="${ei}" aria-label="Настроить: ${esc(e.name)}">${EXERCISE_DOTS}</button></div>
 <div class="td-dial"><svg viewBox="0 0 270 270" aria-hidden="true"><g class="td-ticks">${tdialTicks()}</g><circle class="td-ring" cx="135" cy="135" r="107"/><g class="td-hands">${tdialHands(p,s)}</g></svg>
  <div class="td-center"><strong data-player-time role="timer" data-hours="${big>=3600}">${playerDisplay(big,down)}</strong>${sub}</div></div>
 <div class="td-controls">${left}${mid}${right}</div>
</div>
<div class="td-sets" role="list" aria-label="Подходы: ${esc(e.name)}">${tdialRows(e,ei,p,s)}${tdialAddRow(e,ei)}</div>
</div>`;
}
// Подпись состояния: меняется — вид перерисовывается целиком.
function tdialSign(e,p){return [p.mode,p.running&&!workoutIsPaused(state.active),p.finished,p.laps?.length||0,(e.sets||[]).map(s=>(s.done?1:0)+':'+(setRestSeconds(s)!=null?'r':'')+(s.restUp?'u':'')+(s.restAfter?'a':'')).join(','),e.sets.length].join('|');}

const exercisePlayerBodyBeforeDial=exercisePlayerBody;
exercisePlayerBody=function(ei){const e=state.active?.exercises[ei];return tdialOn(e)?tdialBody(ei):exercisePlayerBodyBeforeDial(ei);};

/* Перерыв в большом таймере (Астамур 19.12.2026): «если идёт перерыв, он должен быть зелёным; идёт подход — фиолетовым,
 * и отсчёт в упражнении и в таймере один». Идёт перерыв этого упражнения — таймер зелёный и показывает тот же перерыв,
 * что зелёная плашка: то же время, ❚❚/▶, −30, +30, «Дальше». Раньше раскрытая плашка перерыва показывала следующий
 * подход (фиолетовый, «10:00 · Старт»), а перерыв был виден только строкой между подходами.
 * «Дальше» кончает перерыв: следующий подход этого упражнения сразу идёт в таймере (фиолетовый). */
function tdialRest(ei){const r=typeof activeRestContext==='function'?activeRestContext():null;return r&&r.ei===ei?r:null;}
function tdialRestWord(r){return r.kind==='preview'?'Перерыв':r.finished?'Перерыв окончен':r.running?'Перерыв':'Пауза';}
function tdialRestHands(r){const len=2*Math.PI*TDIAL_R,f=Math.max(0,Math.min(1,(Number(r.progress)||0)/100));
  return `<circle class="arc" cx="${TDIAL_C}" cy="${TDIAL_C}" r="${TDIAL_R}" stroke-dasharray="${(len*f).toFixed(1)} ${len.toFixed(1)}" transform="rotate(-90 ${TDIAL_C} ${TDIAL_C})"/>`;}
function tdialRestMinusOff(r){return r.finished||(r.kind==='preview'&&(setRestSeconds(r.set)||60)<=30);}
TDIAL_ICON.next='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13"/><path d="M13 6.5l5.5 5.5-5.5 5.5"/></svg>';
function tdialRestBody(ei,r){
  const e=state.active.exercises[ei],p=playerPreview(ei),s=exercisePlayerStatus(p),word=tdialRestWord(r);
  const left=`<button type="button" class="td-tbtn" data-rest-pill="toggle" ${r.finished?'disabled':''} aria-label="${r.kind==='preview'?'Запустить перерыв':r.running?'Приостановить перерыв':'Продолжить перерыв'}">${r.running?tdialWord('Пауза','pause'):tdialWord('Старт','play')}</button>`;
  const mid=`<div class="td-rest-steps wf-mid"><button type="button" class="floating-rest-step" data-rest-pill="minus" aria-label="Убавить перерыв на 30 секунд" ${tdialRestMinusOff(r)?'disabled':''}>−</button><button type="button" class="floating-rest-step" data-rest-pill="extend" aria-label="Добавить к перерыву 30 секунд">+</button></div>`;
  const right=`<button type="button" class="td-tbtn td-tbtn-right" data-rest-pill="finish">${tdialWord('Дальше','next')}</button>`;
  return `<div class="exercise-player td-root td-rest" data-player-ei="${ei}" data-tdial-running="${!!r.running}" data-tdial-sign="${tdialSign(e,p)}">
<div class="td-top">
 <div class="td-name-row"><h3>${esc(e.name)}</h3><button type="button" class="exercise-menu-button td-more" data-action="tdial-settings" data-ei="${ei}" aria-label="Настроить: ${esc(e.name)}">${EXERCISE_DOTS}</button></div>
 <div class="td-dial"><svg viewBox="0 0 270 270" aria-hidden="true"><g class="td-ticks">${tdialTicks()}</g><circle class="td-ring" cx="135" cy="135" r="107"/><g class="td-hands">${tdialRestHands(r)}</g></svg>
  <div class="td-center"><strong data-tdial-rest-time role="timer">${countdownTime(Math.ceil(r.remaining))}</strong><div class="td-mode"><span class="td-mode-words"><b class="on" data-tdial-rest-word>${word}</b></span></div></div></div>
 <div class="td-controls">${left}${mid}${right}</div>
</div>
<div class="td-sets" role="list" aria-label="Подходы: ${esc(e.name)}">${tdialRows(e,ei,p,s)}${tdialAddRow(e,ei)}</div>
</div>`;
}
function tdialRestTick(root,r){
  const hands=root.querySelector('.td-hands');if(hands)hands.innerHTML=tdialRestHands(r);
  const big=root.querySelector('[data-tdial-rest-time]');if(big)big.textContent=countdownTime(Math.ceil(r.remaining));
  const word=root.querySelector('[data-tdial-rest-word]'),w=tdialRestWord(r);if(word&&word.textContent!==w)word.textContent=w;
  const minus=root.querySelector('[data-rest-pill="minus"]');if(minus)minus.disabled=tdialRestMinusOff(r);
}
{const tdialBodyBeforeRest=tdialBody;tdialBody=function(ei){const r=tdialRest(ei);return r?tdialRestBody(ei,r):tdialBodyBeforeRest(ei);};
 const tdialSignBeforeRest=tdialSign;tdialSign=function(e,p){const ei=state.active?.exercises.indexOf(e)??-1,r=tdialRest(ei);
   return tdialSignBeforeRest(e,p)+'|'+(r?['rest',r.kind,r.si,!!r.running,!!r.finished].join(':'):'');};}
// «Дальше» в зелёном таймере. Перерыв внутри таймера с кругами — таймер сам идёт к следующему кругу.
// Перерыв из списка — как «Дальше» на плашке; следующий подход этого упражнения сразу в таймере, другого — таймер сворачивается.
window.addEventListener('click',event=>{
  const b=event.target.closest?.('.td-root [data-rest-pill="finish"]');if(!b)return;
  const c=typeof activeRestContext==='function'?activeRestContext():null;if(!c)return;const ei=c.ei;
  if(c.kind==='player'){event.preventDefault();event.stopImmediatePropagation();finishFloatingRest();persist();render();updateFloatingRest();renderExercisePlayerView(ei);return;}
  setTimeout(()=>{const t=state.active?.countdown;
    if(t?.kind==='set'&&t.ei!==ei){closeSheet();return;}
    tdialAdopt(ei);persist();if(document.querySelector('#modal-root .td-root'))renderExercisePlayerView(ei);updateFloatingRest();},0);
},true);

// Круг секундомера сразу пишется в подход.
const addExercisePlayerLapBeforeDial=addExercisePlayerLap;
addExercisePlayerLap=function(at=playerNow()){
  const ok=addExercisePlayerLapBeforeDial(at),p=state.active?.exercisePlayer,e=state.active?.exercises[p?.ei];
  if(ok&&e&&!p.independent){const i=p.laps.length-1,s=e.sets[p.setIndices?.[i]];if(s){s.seconds=tdialLapValue(e,p,i);s.done=true;}}
  return ok;
};
// ■ в секундомере: остановить и записать последний круг. Дальше ▶ начнёт с первого несделанного подхода.
function tdialStop(ei,at=playerNow()){
  const p=state.active?.exercisePlayer,e=state.active?.exercises[ei];if(!p||p.ei!==ei||!e)return false;
  const ok=saveExercisePlayerResult(ei,at);
  if(ok&&tdialSplit(e)&&Array.isArray(p.setIndices)){let sum=0;exercisePlayerResultRows(p,at).forEach((r,i)=>{sum+=r.seconds;const s=e.sets[p.setIndices[i]];if(s&&r.seconds>0)s.seconds=Math.round(sum*100)/100;});}
  return ok;
}

document.addEventListener('click',event=>{
  const b=event.target.closest?.('[data-action="tdial-stop"]');if(!b)return;
  event.preventDefault();event.stopImmediatePropagation();const ei=Number(b.dataset.ei);
  if(tdialStop(ei))toast('Подходы записаны');
  persist();renderExercisePlayerView(ei);
},true);
// ✓ и правка значений в строке — то же, что в тренировке; после них вид таймера обновляется.
window.addEventListener('click',event=>{
  const b=event.target.closest?.('.td-root [data-action="set-done"]');if(!b)return;
  const ei=Number(b.dataset.ei);setTimeout(()=>{if(document.querySelector('.td-root'))renderExercisePlayerView(ei);},0);
},true);
window.addEventListener('change',event=>{
  const input=event.target,root=input.closest?.('.td-root');if(!root)return;
  if(input.dataset.tdialMode!=null){
    const ei=Number(input.dataset.tdialMode);
    if(!setExercisePlayerMode(ei,!input.checked))toast('Сначала поставь на паузу');
    persist();renderExercisePlayerView(ei);return;
  }
  if(input.dataset.tdialSplit!=null){
    const ei=Number(input.dataset.tdialSplit),e=state.active?.exercises[ei];if(!e)return;
    e.timerSplit=input.checked;const p=state.active.exercisePlayer;if(p?.ei===ei)tdialWriteLaps(e,p);persist();renderExercisePlayerView(ei);return;
  }
  if(input.dataset.setTime!=null){
    const ei=Number(root.dataset.playerEi);
    setTimeout(()=>{const e=state.active?.exercises[ei],p=state.active?.exercisePlayer;if(!e)return;
      const busy=p?.ei===ei&&!p.finished&&(p.running||p.elapsed>0);
      if(!busy&&tdialOn(e)){const down=playerPreview(ei).mode!=='stopwatch';e.timerDraft=timerDraftFromSets(e,down);if(p?.ei===ei)state.active.exercisePlayer=null;persist();}
      if(document.querySelector('.td-root'))renderExercisePlayerView(ei);},0);
  }
},true);
// Живое обновление: риски, стрелки, текущий подход. Сменилось состояние — перерисовать вид.
function tdialRefresh(){
  const root=document.querySelector('#modal-root .td-root');if(!root)return;
  const ei=Number(root.dataset.playerEi),e=state.active?.exercises[ei];if(!e)return;
  const p=playerPreview(ei),s=exercisePlayerStatus(p);
  if(root.dataset.tdialSign!==tdialSign(e,p)){if(!root.contains(document.activeElement)||document.activeElement.tagName==='BUTTON')renderExercisePlayerView(ei);return;}
  const rest=tdialRest(ei);if(rest){tdialRestTick(root,rest);return;}
  const hands=root.querySelector('.td-hands');if(hands)hands.innerHTML=tdialHands(p,s);
  const live=root.querySelector('[data-tdial-live]');if(live)live.textContent=playerDisplay(tdialLiveSeconds(e,p,s),p.mode!=='stopwatch');
  const big=root.querySelector('[data-player-time]');if(big){const n=p.mode!=='stopwatch'?s.remaining:s.elapsed;big.textContent=playerDisplay(n,p.mode!=='stopwatch');big.dataset.hours=String(n>=3600);}
}
setInterval(tdialRefresh,100);

/* Вход в таймер: тап по виджету подхода или перерыва внизу (не по кнопкам) открывает таймер этого упражнения.
 *    Идёт подход на время — таймер подхватывает его. Значок часов у ⋯ убран (Астамур 29.11.2026): виджет и так появляется. */
function tdialAdopt(ei){
  const w=state.active,t=w?.countdown,e=w?.exercises[ei];if(!e)return false;
  if(t&&t.kind==='set'&&t.ei===ei&&!t.finished&&!w.exercisePlayer?.running&&exerciseHasMetric(e,'seconds')){
    e.timerDraft=timerDraftFromSets(e,!t.stopwatch);const p=createExercisePlayer(ei);
    if(p&&(p.mode==='stopwatch'?true:p.setIndices?.[0]===t.si)){
      if(p.mode==='stopwatch')p.setIndices=[t.si];
      const at=playerNow();p.elapsed=countdownElapsed(t,at);p.running=!!t.running;p.startedAt=at;w.exercisePlayer=p;w.countdown=null;persist();return true;
    }
  }
  return false;
}
function tdialFromWidget(ei){tdialAdopt(ei);openExercisePlayer(ei);}
// Тап и жесты по плашке — в timer-pill.js (одно место для всех плашек).
function tdialWidgetEi(){const own=document.querySelector('#rest-pill-root .td-player-pill')?.dataset.tdialEi;if(own!=null)return Number(own);const set=typeof floatingSetContext==='function'?floatingSetContext():null,rest=!set&&typeof engineRestContext==='function'?engineRestContext():null;return set?set.ei:rest?.ei;}
// Свернул таймер (смахнул вниз, закрыл) — он продолжает идти в виджете над меню, а не исчезает (Астамур 28.11.2026).
function tdialPlayerPillContext(){
  const w=state.active,p=w?.exercisePlayer;if(!p||p.finished||w.countdown?.kind==='set')return null;
  if(!(p.running||p.elapsed>0))return null;const e=w.exercises[p.ei];if(!e)return null;
  const s=exercisePlayerStatus(p),down=p.mode!=='stopwatch',whole=down?(s.workDuration||playerProgram(p)[0]?.workSeconds||0):0;
  const running=p.running&&!workoutIsPaused(w);
  return {p,e,ei:p.ei,down,running,value:down?s.remaining:s.elapsed,progress:down&&whole>0?Math.max(0,Math.min(100,(1-s.remaining/whole)*100)):0};
}
function tdialPlayerPillMarkup(c){
  // Таймер (обратный отсчёт) — справа «Дальше», как у плашки подхода: после полного таймера и обратно кнопка не пропадает
  // (Астамур 03.12.2026). Отмечает идущий подход тем, что прошло, и ведёт дальше.
  const live=c.down&&c.p?tdialLiveSet(c.e,c.ei,c.p,exercisePlayerStatus(c.p)):null;
  const right=!c.down&&c.running?`<button type="button" class="floating-rest-finish" data-action="player-new-round" data-ei="${c.ei}">+ Круг</button>`
    :Number.isInteger(live)?`<button type="button" class="floating-rest-finish" data-tdial-next="${c.ei},${live}">Дальше</button>`:'';
  return `<section class="floating-rest-pill floating-set-pill td-player-pill" role="region" tabindex="0" data-tdial-ei="${c.ei}" aria-label="${c.down?'Таймер':'Секундомер'}: ${esc(c.e.name)}" style="--rest-fill:${c.progress}%;--rest-ring:${c.progress}"><span class="floating-rest-progress" aria-hidden="true"></span><span class="wf-ring-box"><span class="wf-ring" aria-hidden="true"><svg viewBox="0 0 52 52"><circle class="wf-ring-track" cx="26" cy="26" r="23"/><circle class="wf-ring-fill" cx="26" cy="26" r="23" pathLength="100"/></svg></span><button type="button" class="floating-rest-toggle" data-action="player-toggle" data-ei="${c.ei}" aria-label="${c.running?'Пауза':'Продолжить'}">${icon(c.running?'pause':'play')}</button></span><div class="floating-rest-mid wf-mid"><label class="floating-rest-clock"><span>${c.down?'Таймер':'Секундомер'} · ${esc(c.e.name)}</span><span class="sport-metric-input"><input type="text" readonly tabindex="-1" data-tdial-pill-time value="${playerDisplay(c.value,c.down)}" aria-label="${c.down?'Осталось':'Прошло'}"></span></label></div>${right}</section>`;
}
// Встраивается в общий показ виджетов: подход главнее, потом таймер, потом перерыв.
const updateFloatingSetBeforeDial=updateFloatingSet;
function tdialRestVisible(){const r=activeRestContext();return !!r&&!(restWidgetHidden?.owner===restWidgetIdentity(r)&&restWidgetHidden?.si===r.si);}
updateFloatingSet=function(root){
  if(updateFloatingSetBeforeDial(root))return true;
  const c=tdialPlayerPillContext();
  if(!c||tdialRestVisible()){if(root.dataset.signature?.startsWith('tdial:')){root.innerHTML='';root.dataset.signature='';}return false;}
  const signature=['tdial',c.ei,c.down,c.running,c.down?tdialLiveSet(c.e,c.ei,c.p,exercisePlayerStatus(c.p)):''].join(':');
  if(root.dataset.signature!==signature){root.innerHTML=tdialPlayerPillMarkup(c);root.dataset.signature=signature;}
  const pill=root.querySelector('.td-player-pill');if(pill){pill.style.setProperty('--rest-fill',c.progress+'%');pill.style.setProperty('--rest-ring',String(c.progress));}
  const input=root.querySelector('[data-tdial-pill-time]');if(input)input.value=playerDisplay(c.value,c.down);
  if(typeof positionFloatingRest==='function')positionFloatingRest(root);return true;
};
// «Дальше» на плашке таймера — то же, что ✓ у идущего подхода: подход записан, дальше перерыв или следующий подход.
window.addEventListener('click',event=>{const b=event.target.closest?.('[data-tdial-next]');if(!b)return;event.preventDefault();event.stopImmediatePropagation();
  const [ei,si]=b.dataset.tdialNext.split(',').map(Number);if(toggleWorkoutSetDone(ei,si)){persist();const y=window.scrollY;render();window.scrollTo(0,y);updateFloatingRest();}},true);
// Кнопки виджета таймера: после них обновить виджет (вид таймера закрыт).
window.addEventListener('click',event=>{if(event.target.closest?.('.td-player-pill [data-action]'))setTimeout(()=>{persist();updateFloatingRest();},0);},true);
// ⋯ в таймере — сразу страница настроек упражнения во весь экран; смахнул вниз — снова таймер (Астамур 28.11.2026).
window.addEventListener('click',event=>{const b=event.target.closest?.('[data-action="tdial-settings"]');if(!b)return;event.preventDefault();event.stopImmediatePropagation();
  if(runTimerAction('exercise',Number(b.dataset.ei),'settings'))document.querySelector('#modal-root .sheet')?.classList.add('td-full');},true);
