/* Чат бота Sport · умения пачки S2 (решение Астамура 19.12.2026): отметка подхода, подход на время (▶ / ■, пауза,
   «Дальше», «+ Круг»), перерыв (− / +, ▶ / ❚❚, «Дальше»), таймер упражнения и отдельный таймер (пауза, круг, время
   строки, новая строка, сохранение результата). Разбор фраз — bot/commands-s2.js; сюда приходит готовое действие,
   вызывает его answer() в src/bot-chat.js: SportBotExtra[action.kind](action,ctx,ui). Всё идёт путём руки:
   · отметка и снятие — toggleWorkoutSetDone (кружок ✓; перерыв стартует сам), перед отметкой — canCompleteSet;
   · ▶ / ■ в строке и ❚❚ / ▶ на плашке подхода — toggleSetCountdown('set') и toggleWorkoutSetDone (set-line.js, rest-pill.js);
   · «Дальше» у подхода — toggleWorkoutSetDone + goToNextSet; у перерыва — finishFloatingRest + goToNextSet;
   · «+ Круг» на плашке подхода — те же шаги, что в обработчике кнопки в rest-pill.js (отдельной функции у неё нет);
   · − / + перерыва — shiftFloatingRest(±30), столько раз, сколько шагов по 30 секунд назвали;
   · ▶ / ❚❚ перерыва — toggleSetCountdown('rest') или toggleExercisePlayer, как кнопка на плашке;
   · таймер упражнения — ensurePlayerDraft (как при открытии таймера), toggleExercisePlayer, addPlayerRound,
     updatePlayerPreset, setExercisePlayerMode, saveExercisePlayerResult;
   · отдельный таймер — toggleFreeTimer, addFreeRound, setFreeMode, время строки (row.target), saveFreeTimerToJournal.
   Какой таймер имели в виду, если не сказано: идущий таймер упражнения → начатый отдельный → таймер текущего
   упражнения на время → отдельный.
   Оставлено руке и сказано честно: убрать подход из середины (кнопка «Убрать» после свайпа — её функции в переданных
   файлах нет), шаг перерыва не кратный 30 секундам, «Сброс» таймера.
   «Отменить»: идущая тренировка — ui.withUndo (снимок до фразы); отдельный таймер и журнал — своя отмена.
   — Claude · 19.12.2026 */
(()=>{
 const X=window.SportBotExtra=window.SportBotExtra||{};
 const NONE='Тренировка не идёт.';
 const copy=x=>x==null?x:JSON.parse(JSON.stringify(x));
 const now=()=>typeof playerNow==='function'?playerNow():localNow();
 const quiet=()=>{const t=document.querySelector('#toast-root');if(t)t.innerHTML='';};
 const cap=t=>t.charAt(0).toUpperCase()+t.slice(1);
 const timed=e=>!!e&&exerciseMetrics(e).includes('seconds');
 const secs=(ui,n)=>ui.clock(Math.max(0,Math.round(Number(n)||0)));
 const paintFree=()=>{renderFreeTimer();syncFreeTimerFab();};
 const paintPlayer=ei=>{if(typeof renderExercisePlayerView==='function')renderExercisePlayerView(ei);};
 const freeOn=()=>{if(!state.freeTimer)return false;const s=freeSession();return s.running||s.elapsed>0;};
 const playerTime=p=>playerDisplay(exercisePlayerStatus(p).remaining,p.mode!=='stopwatch');
 const findEx=id=>{const l=state.active.exercises;for(let i=l.length-1;i>=0;i--)if(l[i].id===id)return i;return -1;};
 function ownUndo(ui,box,fn){
  ui.undoWith(box,'Отменить',()=>{let why;try{why=fn();}catch(e){why=(e&&e.message)||'ошибка';}
   if(why)Promise.resolve().then(()=>{const l=box.lastElementChild;if(l)l.textContent='Отменить не получилось: '+why;});});
 }
 function setText(e,s,ui){
  const pos=k=>Number(s[k])>0,parts=[];
  if(pos('weight'))parts.push(s.weight+' '+(typeof weightUnit==='function'?weightUnit(e.id):'кг')+(pos('reps')?' × '+s.reps:''));
  else if(pos('reps'))parts.push(s.reps+' повт.');
  if(pos('distance'))parts.push(s.distance+' м');
  if(pos('seconds'))parts.push(secs(ui,s.seconds));
  return parts.join(' · ');
 }
 /* упражнение: названное; не названо — текущее (или первое подходящее) */
 function pickEx(a,ctx,ui,want){
  const l=state.active.exercises;
  if(a.exerciseId){const ei=findEx(a.exerciseId);if(ei<0)ui.bubble('«'+ui.nameOf(a.exerciseId)+'» в этой тренировке нет.');return ei;}
  const i=ctx.lastExerciseIndex;
  if(i!=null&&l[i]&&(!want||want(l[i])))return i;
  const k=want?l.findIndex(want):l.length-1;
  if(k<0)ui.bubble(l.length?'В этой тренировке нет упражнения на время.':'В тренировке пока нет упражнений.');
  return k;
 }
 function restHint(ui,box){
  const c=activeRestContext();if(!c||c.kind==='preview'||c.finished)return false;
  ui.hint(box,'Перерыв '+secs(ui,Math.ceil(c.remaining))+'. Закончить раньше — «дальше».');return true;
 }
 function nextLine(ui,box,ei,si,started){
  const n=started?{ei:started.ei,si:started.si}:nextOpenSet(ei,si);
  if(n)ui.line(box,'Дальше: '+ui.nameOf(state.active.exercises[n.ei].id)+' · подход '+(n.si+1)+(started?' · пошёл':''));
  else ui.hint(box,'Неотмеченных подходов не осталось. Закончить — «закончи тренировку».');
 }
 /* какой таймер: {ei} — таймер упражнения, {free} — отдельный, {say} — сказать и выйти */
 function pickTimer(a,ctx,ui){
  const w=state.active,want=a.which||null;
  if(want!=='free'&&w){
   const p=w.exercisePlayer,l=w.exercises,ok=k=>k!=null&&timed(l[k]);
   if(a.exerciseId){const ei=findEx(a.exerciseId);return ei<0?{say:'«'+ui.nameOf(a.exerciseId)+'» в этой тренировке нет.'}:{ei};}
   if(p&&!p.finished&&l[p.ei]&&(p.running||p.elapsed>0))return {ei:p.ei};
   if(want==='exercise'||!freeOn()){
    const i=ctx.lastExerciseIndex,ei=p&&ok(p.ei)?p.ei:ok(i)?i:want==='exercise'?l.findIndex(timed):-1;
    if(ei>=0)return {ei};
    if(want==='exercise')return {say:'В этой тренировке нет упражнения на время.'};
   }
  }
  return want==='exercise'?{say:NONE}:{free:true};
 }
 function exMode(ei){
  const e=state.active.exercises[ei],p=state.active.exercisePlayer;
  if(p&&p.ei===ei)return p.mode;
  return e.timerDraft&&Array.isArray(e.timerDraft.program)?playerPreview(ei).mode:'stopwatch';
 }

 /* ---------- отметить подход / снять отметку (кружок ✓) ---------- */
 X.s2_setDone=(a,ctx,ui)=>{
  const w=state.active;if(!w){ui.bubble(NONE);return;}
  let ei=pickEx(a,ctx,ui);if(ei<0)return;
  let e=w.exercises[ei],si=-1;
  if(a.index!=null){
   si=a.index-1;
   if(!e.sets[si]){ui.bubble('В «'+ui.nameOf(e.id)+'» нет подхода '+a.index+' — всего '+ui.setsWord(e.sets.length)+'.');return;}
  }else if(a.done){
   si=e.sets.findIndex(s=>!s.done);
   if(si<0&&!a.exerciseId){const n=nextOpenSet(ei,-1)||nextOpenSet(0,-1);if(n){ei=n.ei;si=n.si;e=w.exercises[ei];}}
   if(si<0){ui.bubble(a.exerciseId?'В «'+ui.nameOf(e.id)+'» все подходы уже отмечены.':'Все подходы уже отмечены.');return;}
  }else{
   for(let i=e.sets.length-1;i>=0;i--)if(e.sets[i].done){si=i;break;}
   if(si<0){ui.bubble('В «'+ui.nameOf(e.id)+'» отмеченных подходов нет.');return;}
  }
  const s=e.sets[si];
  if(!!s.done===!!a.done){ui.bubble(a.done?'Подход '+(si+1)+' уже отмечен.':'Подход '+(si+1)+' и так без отметки.');return;}
  if(a.done&&typeof canCompleteSet==='function'&&!canCompleteSet(e,s,ei,si)){
   const b=ui.bubble('В подходе '+(si+1)+' пока нет цифр — отмечать нечего.');ui.hint(b,'Скажи их, например «60 на 10».');return;
  }
  ui.remember();toggleWorkoutSetDone(ei,si);ui.save();
  const box=ui.bubble(a.done?'Отмечено':'Отметка снята'),text=setText(e,s,ui);
  ui.line(box,ui.nameOf(e.id)+' · подход '+(si+1)+(text?' · '+text:''));
  if(a.done)restHint(ui,box);
  ui.withUndo(box,'Отменить');
 };

 /* ---------- убрать подход по номеру: пока только руками ---------- */
 X.s2_removeSet=(a,ctx,ui)=>{
  const w=state.active;if(!w){ui.bubble(NONE);return;}
  const ei=pickEx(a,ctx,ui);if(ei<0)return;
  const e=w.exercises[ei],si=(a.index||0)-1,s=e.sets[si];
  if(!s){ui.bubble('В «'+ui.nameOf(e.id)+'» нет подхода '+a.index+' — всего '+ui.setsWord(e.sets.length)+'.');return;}
  const box=ui.bubble('Убрать подход по номеру пока можно только руками'),text=setText(e,s,ui);
  ui.line(box,ui.nameOf(e.id)+' · подход '+(si+1)+(text?' · '+text:''));
  ui.hint(box,'Смахни строку подхода влево и нажми «Убрать». Последний записанный подход убирает фраза «убери последний».');
  ui.button(box,'Показать подход',()=>{
   ui.close();if(typeof goto==='function'&&view!=='active')goto('active');
   requestAnimationFrame(()=>document.querySelector(`.set-swipe[data-swipe-kind="set"][data-ei="${ei}"][data-si="${si}"]`)?.scrollIntoView({block:'center',behavior:'smooth'}));
  });
 };

 /* ---------- подход на время: ▶ / ■ в строке, ❚❚ / ▶ и «Дальше» на плашке ---------- */
 function finishSet(c,ui,goNext){
  const e=c.e,ei=c.ei,si=c.si;
  ui.remember();toggleWorkoutSetDone(ei,si);ui.save();
  let started=null;
  if(goNext&&!activeRestContext()){if(goToNextSet(ei,si))started=floatingSetContext();ui.save();}
  const box=ui.bubble(goNext?'Подход записан':'Подход закончен');
  ui.line(box,ui.nameOf(e.id)+' · подход '+(si+1)+' · '+secs(ui,e.sets[si].seconds));
  if(!restHint(ui,box))nextLine(ui,box,ei,si,started);
  ui.withUndo(box,'Отменить');
 }
 X.s2_setTimer=(a,ctx,ui)=>{
  const w=state.active;if(!w){ui.bubble(NONE);return;}
  const c=floatingSetContext();
  if(a.op==='stop'){
   if(!c||(a.exerciseId&&c.e.id!==a.exerciseId)){ui.bubble('Подход на время сейчас не идёт.');return;}
   finishSet(c,ui,false);return;
  }
  if(c){const b=ui.bubble('Уже идёт подход · '+ui.nameOf(c.e.id)+' · '+secs(ui,c.value));ui.hint(b,'Закончить его — «стоп подхода» или «дальше».');return;}
  const ei=pickEx(a,ctx,ui,timed);if(ei<0)return;
  const e=w.exercises[ei],name=ui.nameOf(e.id);
  if(!timed(e)){const b=ui.bubble('«'+name+'» — упражнение без времени, кнопки ▶ у его подходов нет.');ui.hint(b,'Подход записывается цифрами, например «60 на 10».');return;}
  const was=workoutIsPaused(w);
  ui.remember();
  let si=e.sets.findIndex(s=>!s.done);
  if(si<0){if(!addWorkoutSet(ei)){ui.bubble('Новый подход не добавился.');return;}si=e.sets.length-1;}   // как «+ Подход»
  if(!toggleSetCountdown('set',ei,si)){ui.save();ui.bubble('Не удалось запустить подход.');return;}
  ui.save();
  const t=w.countdown,box=ui.bubble('Подход пошёл');
  ui.line(box,name+' · подход '+(si+1)+' · '+(t&&t.stopwatch?'секундомер':secs(ui,t?t.duration:0)));
  if(was&&!workoutIsPaused(w))ui.hint(box,'Тренировка снята с паузы.');
  ui.hint(box,'Закончить — «стоп подхода» или «дальше». Пауза — «пауза подхода».');
  ui.withUndo(box,'Отменить');
 };
 X.s2_setPause=(a,ctx,ui)=>{
  const w=state.active;if(!w){ui.bubble(NONE);return;}
  const c=floatingSetContext();
  if(!c){ui.bubble('Подход на время сейчас не идёт.');return;}
  const paused=!c.t.running||workoutIsPaused(w);
  if((a.op==='pause')===paused){ui.bubble((paused?'Подход уже на паузе · ':'Подход и так идёт · ')+secs(ui,c.value));return;}
  const was=workoutIsPaused(w);
  ui.remember();toggleSetCountdown('set',c.ei,c.si);ui.save();
  const box=ui.bubble(a.op==='pause'?'Подход на паузе':'Подход идёт дальше');
  ui.line(box,ui.nameOf(c.e.id)+' · '+secs(ui,c.value));
  if(was&&!workoutIsPaused(w))ui.hint(box,'Тренировка снята с паузы.');
  if(a.op==='pause')ui.hint(box,'Продолжить — «продолжи подход».');
  ui.withUndo(box,'Отменить');
 };
 /* «Дальше»: идёт подход — записать его; идёт или прошёл перерыв — закончить и перейти к следующему подходу */
 X.s2_next=(a,ctx,ui)=>{
  const w=state.active;if(!w){ui.bubble(NONE);return;}
  const c=floatingSetContext();
  if(c){finishSet(c,ui,!c.t.stopwatch);return;}
  const r=activeRestContext();
  if(r&&r.kind!=='preview'){
   const from={ei:r.ei,si:r.si};
   ui.remember();finishFloatingRest();ui.save();
   const started=goToNextSet(from.ei,from.si)?floatingSetContext():null;
   ui.save();
   const box=ui.bubble('Перерыв закончен');nextLine(ui,box,from.ei,from.si,started);
   ui.withUndo(box,'Отменить');return;
  }
  const i=ctx.lastExerciseIndex,n=nextOpenSet(i==null?0:i,-1)||nextOpenSet(0,-1);
  const box=ui.bubble('Сейчас не идёт ни подход на время, ни перерыв.');
  if(n)ui.line(box,'Следующий: '+ui.nameOf(w.exercises[n.ei].id)+' · подход '+(n.si+1));
 };

 /* ---------- круг и новая строка таймера ---------- */
 // «+ Круг» на плашке подхода: время — в этот подход, следующий запускается сразу, без перерыва (как в rest-pill.js)
 function setLap(c,ui){
  const w=state.active,e=c.e,at=now();
  ui.remember();
  toggleWorkoutSetDone(c.ei,c.si,at);
  const s=e.sets[c.si];s.lap=true;s.restDone=true;s.restActualSeconds=0;
  if(w.countdown&&w.countdown.kind==='rest')w.countdown=null;
  let nx=e.sets.findIndex((x,i)=>i>c.si&&!x.done);
  if(nx<0&&addWorkoutSet(c.ei))nx=e.sets.length-1;
  if(nx>=0){e.sets[nx].seconds=0;delete e.sets[nx].lap;toggleSetCountdown('set',c.ei,nx,at);}
  ui.save();
  const box=ui.bubble('Круг записан');
  ui.line(box,ui.nameOf(e.id)+' · подход '+(c.si+1)+' · '+secs(ui,s.seconds));
  if(nx>=0)ui.hint(box,'Идёт подход '+(nx+1)+'.');
  ui.withUndo(box,'Отменить');
 }
 function exRound(ei,ui,lapOnly){
  const w=state.active,e=w.exercises[ei],name=ui.nameOf(e.id),p=w.exercisePlayer,mine=p&&p.ei===ei?p:null;
  if(!timed(e)){ui.bubble('«'+name+'» — упражнение без времени, таймера у него нет.');return;}
  if(exMode(ei)==='stopwatch'){
   const last=mine&&mine.laps&&mine.laps.length?mine.laps[mine.laps.length-1].elapsed:0;
   if(!mine||mine.finished||!playerCanAddRound(mine)||exercisePlayerElapsed(mine)<=last){
    const b=ui.bubble('Секундомер упражнения сейчас не идёт.');ui.hint(b,'Круг записывается, пока он идёт. Запустить — «запусти отсчёт упражнения».');return;
   }
   ui.remember();
   if(!addPlayerRound(ei)){ui.bubble('Круг не записан.');return;}
   ui.save();paintPlayer(ei);
   const box=ui.bubble('Круг '+mine.laps.length);
   ui.line(box,name+' · '+playerDisplay(mine.laps[mine.laps.length-1].seconds));
   ui.withUndo(box,'Отменить');return;
  }
  if(lapOnly){const b=ui.bubble('Круг записывается в секундомере, а у «'+name+'» сейчас обратный отсчёт.');ui.hint(b,'Добавить строку таймера — «добавь ещё круг».');return;}
  ui.remember();ensurePlayerDraft(ei);
  const before=playerProgram(playerPreview(ei)).length;
  if(before>=50||!addPlayerRound(ei)){ui.save();ui.bubble(before>=50?'В таймере уже 50 строк — больше не добавить.':'Строка не добавилась.');return;}
  ui.save();paintPlayer(ei);
  const rows=playerProgram(playerPreview(ei)),r=rows[rows.length-1],box=ui.bubble('Добавлен таймер '+rows.length);
  ui.line(box,name+' · '+(r.workSeconds>0?ui.clock(r.workSeconds):'время не задано'));
  if(!(r.workSeconds>0))ui.hint(box,'Задать время — «поставь круг на полторы минуты».');
  ui.withUndo(box,'Отменить');
 }
 function freeRound(ui,lapOnly){
  const idle=()=>{const b=ui.bubble('Секундомер сейчас не идёт.');ui.hint(b,'Круг записывается, пока он идёт. Включить — «включи секундомер».');};
  if(!state.freeTimer){idle();return;}
  const d=freeTimer(),s=freeSession();
  if(d.mode==='stopwatch'){
   if(!s.running&&!(s.elapsed>0)){idle();return;}
   const n=s.laps.length;
   if(!addFreeRound()){ui.bubble(s.resultId?'Результат уже в журнале — новые круги в этот отсчёт не пишутся.':'Круг не записан: время с прошлого круга не шло.');return;}
   paintFree();
   const box=ui.bubble('Круг '+(n+1));ui.line(box,'Секундомер · '+secs(ui,s.laps[n]-(n?s.laps[n-1]:0)));
   ownUndo(ui,box,()=>{if(state.freeTimer!==d||d.sessions.stopwatch!==s||s.laps.length!==n+1||s.resultId)return 'секундомер с тех пор изменён';s.laps.pop();s.rows.pop();persist();paintFree();});
   return;
  }
  if(lapOnly){idle();return;}
  if(s.running||s.elapsed>0||s.resultId){ui.bubble('Отсчёт уже начат — строка таймера добавляется до старта.');return;}
  const n=s.rows.length;
  if(!addFreeRound()){ui.bubble('Строка не добавилась.');return;}
  paintFree();
  const box=ui.bubble('Добавлен таймер '+(n+1));ui.line(box,'Отдельный таймер · '+ui.clock(s.rows[n].target));
  ownUndo(ui,box,()=>{if(state.freeTimer!==d||d.sessions.timer!==s||s.rows.length!==n+1||s.running||s.elapsed>0)return 'таймер с тех пор изменён';s.rows.pop();persist();paintFree();});
 }
 function round(a,ctx,ui,lapOnly){
  const c=state.active?floatingSetContext():null;
  if(c&&c.t.stopwatch&&a.which!=='free'){setLap(c,ui);return;}
  const t=pickTimer(a,ctx,ui);
  if(t.say){ui.bubble(t.say);return;}
  if(t.ei!=null)exRound(t.ei,ui,lapOnly);else freeRound(ui,lapOnly);
 }
 X.s2_lap=(a,ctx,ui)=>round(a,ctx,ui,true);
 X.s2_rowAdd=(a,ctx,ui)=>round(a,ctx,ui,false);

 /* ---------- перерыв: − / +, ▶ / ❚❚ ---------- */
 X.s2_restShift=(a,ctx,ui)=>{
  const w=state.active;if(!w){ui.bubble(NONE);return;}
  const c=activeRestContext();
  if(!c){const b=ui.bubble('Перерыв сейчас не идёт.');ui.hint(b,'Время перерыва у подхода — «отдых 2 минуты».');return;}
  const n=Math.round(Number(a.seconds)||0),k=Math.abs(n)/30;
  if(!n||k!==Math.floor(k)||k>20){
   const b=ui.bubble('Идущий перерыв сдвигается шагами по 30 секунд, как кнопками «−» и «+».');
   ui.hint(b,'Например: «добавь ещё 30 секунд отдыха». Шаг 15 секунд пока только руками, в таймере.');return;
  }
  ui.remember();
  let done=0;for(let i=0;i<k;i++){if(shiftFloatingRest(n>0?30:-30))done++;else break;}
  ui.save();
  if(!done){ui.bubble(n<0?'Убавлять уже нечего.':'Перерыв не изменился.');return;}
  const r=activeRestContext(),box=ui.bubble('Перерыв '+(n>0?'+':'−')+ui.clock(done*30));
  if(r)ui.line(box,r.kind==='preview'?'Длительность '+secs(ui,r.remaining):r.finished||r.remaining<=0?'Перерыв окончен':'Осталось '+secs(ui,Math.ceil(r.remaining)));
  ui.withUndo(box,'Отменить');
 };
 X.s2_restRun=(a,ctx,ui)=>{
  const w=state.active;if(!w){ui.bubble(NONE);return;}
  const c=activeRestContext();let ei,si,player=false;
  if(c){
   if(c.finished){const b=ui.bubble('Перерыв уже прошёл.');ui.hint(b,'К следующему подходу — «дальше».');return;}
   const idle=c.kind==='preview',left=' · осталось '+secs(ui,Math.ceil(c.remaining));
   if(a.op==='pause'&&(idle||!c.running)){ui.bubble(idle?'Перерыв ещё не запущен.':'Перерыв уже на паузе'+left);return;}
   if(a.op!=='pause'&&c.running){ui.bubble('Перерыв уже идёт'+left);return;}
   ei=c.ei;si=c.si;player=c.kind==='player';
  }else{
   if(a.op!=='start'){ui.bubble('Перерыв сейчас не идёт.');return;}
   ei=ctx.lastExerciseIndex;const e=ei!=null?w.exercises[ei]:null;si=-1;
   if(e)for(let i=e.sets.length-1;i>=0;i--)if(e.sets[i].done){si=i;break;}
   if(si<0){ui.bubble('Перерыв идёт после отмеченного подхода, а отмеченных пока нет.');return;}
   if(setRestSeconds(e.sets[si])==null){const b=ui.bubble('У подхода '+(si+1)+' перерыва нет.');ui.hint(b,'Поставить — «отдых 2 минуты».');return;}
  }
  const was=workoutIsPaused(w);
  ui.remember();
  const ok=player?toggleExercisePlayer(ei):toggleSetCountdown('rest',ei,si);
  if(typeof restWidgetSelection!=='undefined')restWidgetSelection=null;
  if(typeof restWidgetHidden!=='undefined')restWidgetHidden=null;
  ui.save();
  if(!ok){ui.bubble('Перерыв не запустился.');return;}
  const r=activeRestContext(),box=ui.bubble(a.op==='pause'?'Перерыв на паузе':a.op==='resume'?'Перерыв идёт дальше':'Перерыв пошёл');
  ui.line(box,ui.nameOf(w.exercises[ei].id)+' · после подхода '+(si+1)+(r?' · осталось '+secs(ui,Math.ceil(r.remaining)):''));
  if(was&&!workoutIsPaused(w))ui.hint(box,'Тренировка снята с паузы.');
  ui.hint(box,a.op==='pause'?'Продолжить — «продолжи перерыв».':'Закончить раньше — «дальше».');
  ui.withUndo(box,'Отменить');
 };

 /* ---------- старт / пауза / продолжить: таймер упражнения и отдельный таймер ---------- */
 function exRun(ei,op,ui){
  const w=state.active,e=w.exercises[ei],name=ui.nameOf(e.id),p=w.exercisePlayer,mine=p&&p.ei===ei&&!p.finished?p:null;
  if(!timed(e)){ui.bubble('«'+name+'» — упражнение без времени, таймера у него нет.');return;}
  const going=!!mine&&mine.running&&!workoutIsPaused(w);
  if(op==='pause'){
   if(!going){ui.bubble(mine&&(mine.running||mine.elapsed>0)?'Таймер упражнения уже на паузе.':'Таймер упражнения сейчас не идёт.');return;}
   ui.remember();toggleExercisePlayer(ei);ui.save();paintPlayer(ei);
   const box=ui.bubble('Таймер упражнения на паузе');ui.line(box,name+' · '+playerTime(mine));
   ui.hint(box,'Продолжить — «продолжи отсчёт». Сохранить — «сохрани результат».');ui.withUndo(box,'Отменить');return;
  }
  if(going){ui.bubble('Таймер упражнения уже идёт · '+playerTime(mine));return;}
  if(op==='resume'&&!(mine&&(mine.running||mine.elapsed>0))){const b=ui.bubble('Таймер упражнения на паузе не стоит.');ui.hint(b,'Запустить — «запусти отсчёт упражнения».');return;}
  if(p&&p.running&&p.ei!==ei){ui.bubble('Сейчас идёт таймер «'+ui.nameOf(w.exercises[p.ei].id)+'». Сначала пауза — «пауза отсчёта».');return;}
  const was=workoutIsPaused(w),fresh=!(mine&&(mine.running||mine.elapsed>0));
  ui.remember();ensurePlayerDraft(ei);                              // как при открытии таймера упражнения
  if(!toggleExercisePlayer(ei)){
   ui.save();const pre=playerPreview(ei),b=ui.bubble('Таймер упражнения не запустился.');
   if(pre.mode!=='stopwatch'&&playerProgram(pre).some(r=>r.workSeconds<=0))ui.hint(b,'У строки таймера не задано время. Задать — «поставь круг на полторы минуты».');
   return;
  }
  ui.save();paintPlayer(ei);
  const q=w.exercisePlayer,box=ui.bubble(fresh?'Таймер упражнения пошёл':'Таймер упражнения идёт дальше');
  ui.line(box,name+' · '+(q.mode==='stopwatch'?'секундомер · ':'')+playerTime(q));
  if(was&&!workoutIsPaused(w))ui.hint(box,'Тренировка снята с паузы.');
  ui.hint(box,'Пауза — «пауза отсчёта». Сохранить — «сохрани результат».');
  ui.withUndo(box,'Отменить');
 }
 function freeRun(op,ui){
  const d=freeTimer(),s=freeSession(),mode=d.mode,label=mode==='timer'?'Таймер':'Секундомер';
  const at=()=>{const x=freeStatus();return mode==='timer'?'осталось '+secs(ui,Math.ceil(x.remaining)):secs(ui,Math.floor(x.elapsed));};
  const same=()=>state.freeTimer===d&&d.mode===mode&&d.sessions[mode]===s;
  if(op==='pause'){
   if(!s.running){ui.bubble(s.elapsed>0?label+' уже на паузе · '+at():label+' сейчас не идёт.');return;}
   toggleFreeTimer();paintFree();                                   // «Пауза»
   const box=ui.bubble(label+' на паузе');ui.line(box,cap(at()));ui.hint(box,'Продолжить — «продолжи отсчёт».');
   ownUndo(ui,box,()=>{if(!same()||s.running)return 'таймер с тех пор изменён';if(!toggleFreeTimer()){quiet();return 'отсчёт уже закончен';}paintFree();});
   return;
  }
  if(s.running){ui.bubble(label+' уже идёт · '+at());return;}
  if(op==='resume'&&!(s.elapsed>0)){const b=ui.bubble(label+' на паузе не стоит.');ui.hint(b,'Запустить — «таймер на 2 минуты» или «включи секундомер».');return;}
  const fresh=!(s.elapsed>0);
  if(!toggleFreeTimer()){                                           // «Старт» / ▶
   quiet();const b=ui.bubble(s.resultId||freeStatus().finished?'Этот отсчёт уже закончен.':label+' не запустился.');
   ui.hint(b,'Новый отсчёт — «таймер на 2 минуты» или «включи секундомер».');return;
  }
  paintFree();
  const box=ui.bubble(label+(fresh?' пошёл':' идёт дальше'));ui.line(box,cap(at()));ui.hint(box,'Пауза — «пауза отсчёта».');
  ownUndo(ui,box,()=>{if(!same()||!s.running)return 'таймер с тех пор изменён';pauseFreeTimer();persist();paintFree();});
 }
 X.s2_timerRun=(a,ctx,ui)=>{
  if(!a.which&&!a.exerciseId&&a.op!=='start'&&state.active&&floatingSetContext())return X.s2_setPause(a,ctx,ui);   // идёт подход на время
  const t=pickTimer(a,ctx,ui);
  if(t.say){ui.bubble(t.say);return;}
  if(t.ei!=null)exRun(t.ei,a.op,ui);else freeRun(a.op,ui);
 };

 /* ---------- время строки таймера (поле «минуты:секунды») ---------- */
 function exRowTime(ei,a,ui){
  const w=state.active,e=w.exercises[ei],name=ui.nameOf(e.id),p=w.exercisePlayer;
  if(!timed(e)){ui.bubble('«'+name+'» — упражнение без времени, таймера у него нет.');return;}
  if(p&&p.ei===ei&&(p.running||p.elapsed>0||p.finished)){
   const b=ui.bubble('Отсчёт уже начат — время строки меняется до старта.');ui.hint(b,'«Сброс» таймера пока только руками, в самом таймере.');return;
  }
  ui.remember();ensurePlayerDraft(ei);
  let switched=false;
  if(playerPreview(ei).mode==='stopwatch'){                         // время задаётся у обратного отсчёта — тот же выключатель
   if(!setExercisePlayerMode(ei,true)){ui.save();ui.bubble('Не получилось включить обратный отсчёт.');return;}
   switched=true;
  }
  const rows=playerProgram(playerPreview(ei)),zero=rows.findIndex(r=>!(r.workSeconds>0)),i=a.index!=null?a.index-1:zero>=0?zero:rows.length-1;
  if(!rows[i]){ui.save();const b=ui.bubble('В таймере «'+name+'» нет строки '+a.index+' — всего '+rows.length+'.');ui.hint(b,'Добавить — «добавь ещё круг».');return;}
  if(!updatePlayerPreset(ei,c=>{c.program=playerProgram(c).map(r=>({...r}));c.program[i].workSeconds=a.seconds;})){ui.save();ui.bubble('Время не изменилось.');return;}
  ui.save();paintPlayer(ei);
  const box=ui.bubble('Таймер '+(i+1)+' · '+ui.clock(a.seconds));ui.line(box,name);
  if(switched)ui.hint(box,'Включён обратный отсчёт.');
  ui.hint(box,'Запустить — «запусти отсчёт упражнения».');
  ui.withUndo(box,'Отменить');
 }
 function freeRowTime(a,ui){
  const d=freeTimer(),s=d.sessions.timer,was=d.mode;
  if(freeSession().running){ui.bubble('Отсчёт идёт — время строки меняется до старта.');return;}
  if(s.elapsed>0||s.resultId){const b=ui.bubble('Таймер уже начат — время строки меняется до старта.');ui.hint(b,'Новый отсчёт — «таймер на 2 минуты».');return;}
  const i=a.index!=null?a.index-1:s.rows.length-1,row=s.rows[i];
  if(!row){const b=ui.bubble('В отдельном таймере нет строки '+a.index+' — всего '+s.rows.length+'.');ui.hint(b,'Добавить — «добавь ещё круг».');return;}
  if(was!=='timer'&&!setFreeMode(true)){ui.bubble('Не получилось включить обратный отсчёт.');return;}
  const old=row.target;row.target=a.seconds;persist();paintFree();
  const box=ui.bubble('Таймер '+(i+1)+' · '+ui.clock(a.seconds));ui.line(box,'Отдельный таймер');
  if(was!=='timer')ui.hint(box,'Включён обратный отсчёт.');
  ui.hint(box,'Запустить — «запусти отсчёт».');
  ownUndo(ui,box,()=>{
   if(state.freeTimer!==d||d.sessions.timer!==s||s.rows[i]!==row||row.target!==a.seconds||freeSession().running||s.elapsed>0)return 'таймер с тех пор изменён';
   row.target=old;d.mode=was;persist();paintFree();
  });
 }
 X.s2_rowTime=(a,ctx,ui)=>{
  const sec=Math.round(Number(a.seconds)||0);
  if(!(sec>0)||sec>86400){ui.bubble('Время строки — от 0:01 до 24 часов. Например: «поставь круг на полторы минуты».');return;}
  const t=pickTimer(a,ctx,ui),b={...a,seconds:sec};
  if(t.say){ui.bubble(t.say);return;}
  if(t.ei!=null)exRowTime(t.ei,b,ui);else freeRowTime(b,ui);
 };

 /* ---------- сохранить результат: «Действия» → «Сохранить» в упражнении, «Сохранить в журнал» у отдельного ---------- */
 function saveEx(ei,ui,stopped){
  const w=state.active,e=w.exercises[ei],name=ui.nameOf(e.id),p=w.exercisePlayer;
  if(!p||p.ei!==ei||!(exercisePlayerElapsed(p)>0)){
   const b=ui.bubble('Таймер упражнения не запускался — сохранять нечего.');ui.hint(b,'Запустить — «запусти отсчёт упражнения».');return;
  }
  ui.remember();
  if(!saveExercisePlayerResult(ei)){ui.bubble('Не сохранено.');return;}
  ui.save();paintPlayer(ei);
  const r=(e.timerResults||[]).find(x=>x.id===p.resultId),box=ui.bubble(stopped?'Остановлено, результат сохранён в упражнении':'Результат сохранён в упражнении');
  if(r){ui.line(box,name+' · '+(r.mode==='stopwatch'?'секундомер':'таймер')+' · '+playerDisplay(r.elapsed));if(r.rows.length>1)ui.hint(box,'Строк в результате: '+r.rows.length+'.');}
  ui.withUndo(box,'Отменить');
 }
 function saveFree(a,ui,stopped){
  if(!state.freeTimer){const b=ui.bubble('Отдельный таймер не запускался — сохранять нечего.');ui.hint(b,'Включить — «включи секундомер».');return;}
  const d=freeTimer(),s=freeSession(),mode=d.mode,hadId=s.resultId,had=hadId?copy(state.workouts.find(x=>x.id===hadId)||null):null;
  const exBefore=s.exerciseId,own=(state.customExercises||[]).length;
  const title=a.exerciseId?ui.nameOf(a.exerciseId):a.title?cap(a.title):had?had.title:typeof freeTitle==='function'?freeTitle():'Таймер';
  let w;
  try{w=saveFreeTimerToJournal(title,a.exerciseId||'');}             // то же, что «Сохранить в журнал» в листе
  catch(e){paintFree();const b=ui.bubble('Не сохранено');ui.line(b,(e&&e.message)||'ошибка записи');return;}
  ui.save();paintFree();
  const sets=w.exercises[0].sets.length,box=ui.bubble(stopped?'Остановлено и записано в журнал':'Сохранено в журнал');
  ui.line(box,w.title+' · '+(mode==='timer'?'таймер':'секундомер')+' · '+playerDisplay(w.duration)+(sets>1?' · '+ui.setsWord(sets):''));
  if(had)ui.hint(box,'Запись этого отсчёта в журнале обновлена.');
  if((state.customExercises||[]).length>own)ui.hint(box,'В справочнике создано упражнение «'+w.exercises[0].name+'». «Отменить» уберёт запись, упражнение останется.');
  ui.button(box,'Открыть запись',()=>{ui.close();detailId=w.id;goto('detail');});
  ownUndo(ui,box,()=>{
   const i=state.workouts.findIndex(x=>x.id===w.id);
   if(i<0||state.freeTimer!==d||d.sessions[mode]!==s||s.resultId!==w.id)return 'запись с тех пор изменена';
   if(had)state.workouts[i]=had;else{state.workouts.splice(i,1);s.resultId=null;}
   if(exBefore===undefined)delete s.exerciseId;else s.exerciseId=exBefore;
   ui.save();paintFree();
  });
 }
 function saveAny(a,ctx,ui,stopped){
  const t=pickTimer({which:a.where||null},ctx,ui);
  if(t.say){ui.bubble(t.say);return;}
  if(t.ei!=null)saveEx(t.ei,ui,stopped);else saveFree(a,ui,stopped);
 }
 X.s2_saveResult=(a,ctx,ui)=>saveAny(a,ctx,ui,false);
 X.s2_stopSave=(a,ctx,ui)=>{
  const p=state.active&&state.active.exercisePlayer,busy=p&&!p.finished&&(p.running||p.elapsed>0);
  const c=state.active&&a.where!=='free'&&!busy&&!freeOn()?floatingSetContext():null;
  if(c){finishSet(c,ui,false);return;}                              // идёт подход на время: ■ записывает его
  saveAny(a,ctx,ui,true);
 };
})();
