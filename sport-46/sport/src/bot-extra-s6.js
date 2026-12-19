/* Чат бота Sport · умения пачки S6: обработчики действий s6_… (разбор — bot/commands-s6.js). Всё — теми же функциями, что рука:
   · тренировка — goto('active'), форма showWorkoutForm (название, выполнение), нажатие «discard-active»;
   · строки и перерывы — setLabelNormalize / setRowToRest, deleteWorkoutRow('rest'), finishFloatingRest, поля restDone / restUp;
   · упражнение — pinExerciseNote, workoutFlowSaveNote, openExerciseEditor, changeExerciseMetric, поля handle / autoNext / collapsed;
   · таймеры — requestTimerReset + confirmTimerReset, addFreeRound, freeTimer(), setExercisePlayerMode, tdialFromWidget, tpillFold.
   Claude · 19.12.2026 */
(()=>{
 const X=window.SportBotExtra=window.SportBotExtra||{};
 const copy=x=>x==null?x:JSON.parse(JSON.stringify(x));
 const low=s=>String(s||'').toLowerCase().replaceAll('ё','е').trim();
 const quiet=()=>{const t=document.querySelector('#toast-root');if(t)t.innerHTML='';};
 const picked=(ui,fn)=>(v,label)=>{ui.next();ui.lockChoices();ui.bubble(label,true);fn(v);};
 const NONE='Тренировка не идёт.';
 const timed=e=>exerciseHasMetric(e,'seconds');
 const repaint=()=>{persist();render();if(typeof updateFloatingRest==='function')updateFloatingRest();};
 const paintFree=()=>{persist();renderFreeTimer();syncFreeTimerFab();};
 const out=(ui,title,line,hint)=>{const box=ui.bubble(title);if(line)ui.line(box,line);if(hint)ui.hint(box,hint);return box;};
 /* нажатие кнопки приложения по её data-action — тот же обработчик, что у руки */
 const press=action=>{const b=document.createElement('button');b.hidden=true;b.dataset.action=action;document.body.append(b);b.click();b.remove();};

 /* ---------- общие помощники ---------- */
 /* упражнение идущей тренировки: названное, иначе текущее → [ei,e]; нет — ответ и null */
 function pick(a,ctx,ui){
  const w=state.active;if(!w){ui.bubble(NONE);return null;}
  const list=w.exercises;let ei=-1;
  if(a.exerciseId){
   for(let i=list.length-1;i>=0;i--)if(list[i].id===a.exerciseId){ei=i;break;}
   if(ei<0){ui.bubble('«'+ui.nameOf(a.exerciseId)+'» в этой тренировке нет.');return null;}
  }else ei=list[ctx.lastExerciseIndex]?ctx.lastExerciseIndex:list.length-1;
  if(!list[ei]){ui.bubble('В тренировке пока нет упражнений.');return null;}
  return [ei,list[ei]];
 }
 /* упражнение на время: названное, иначе то, чей таймер открыт, текущее или первое на время */
 function pickTimed(a,ctx,ui){
  const w=state.active;if(!w){ui.bubble(NONE);return null;}
  let p=null;
  if(!a.exerciseId){
   const pe=w.exercisePlayer?.ei,cur=ctx.lastExerciseIndex;
   const i=w.exercises[pe]?pe:w.exercises[cur]&&timed(w.exercises[cur])?cur:w.exercises.findIndex(timed);
   if(i>=0)p=[i,w.exercises[i]];
  }
  p=p||pick(a,ctx,ui);if(!p)return null;
  if(!timed(p[1])){ui.bubble('«'+p[1].name+'» считается без времени — таймера у него нет. Включить время: «считай '+low(p[1].name)+' на время».');return null;}
  return p;
 }
 /* строка подхода: по номеру, иначе последняя отмеченная, иначе первая */
 function setAt(e,n){if(n)return e.sets[n-1]?n-1:-1;let si=-1;e.sets.forEach((s,i)=>{if(s.done)si=i;});return si>=0?si:e.sets.length?0:-1;}
 /* перерыв: идущий, иначе после названного или последнего отмеченного подхода → [ei,si,идущий] */
 function restAt(a,ctx,ui){
  if(!state.active){ui.bubble(NONE);return null;}
  const c=!a.n&&!a.exerciseId&&typeof engineRestContext==='function'?engineRestContext():null;if(c)return [c.ei,c.si,c];
  const p=pick(a,ctx,ui);if(!p)return null;const [ei,e]=p;let si=-1;
  if(a.n)si=a.n-1;else e.sets.forEach((s,i)=>{if(setRestSeconds(s)!=null&&(s.done||si<0))si=i;});
  if(!e.sets[si]||setRestSeconds(e.sets[si])==null){ui.bubble('У этого подхода в «'+e.name+'» перерыва нет.');return null;}
  return [ei,si,null];
 }
 const restLine=(ei,si)=>state.active.exercises[ei].name+' · после подхода '+(si+1);
 /* форма тренировки: открыть, поставить значения, отправить; '' — принято, иначе причина */
 function viaForm(mode,id,values){
  showWorkoutForm(mode,id);const form=document.getElementById('workout-form');
  if(!form||Object.keys(values).some(k=>!form.elements[k])){closeSheet();return 'Форма не открылась.';}
  for(const k in values)form.elements[k].value=values[k];
  form.requestSubmit();
  if(form.isConnected){const why=document.getElementById('form-error')?.textContent.trim();closeSheet();return why||'Форма не приняла значение.';}
  quiet();return '';
 }

 /* ---------- тренировка ---------- */
 X.s6_openWorkout=(a,ctx,ui)=>{if(!state.active){ui.bubble(NONE);return;}ui.close();goto('active');};
 X.s6_completion=(a,ctx,ui)=>{
  const status=a.status==='partial'?'partial':'completed',word=status==='partial'?'Частично':'Выполнено';
  if(state.active){   // список «Выполнение» при завершении берёт это значение
   ui.remember();state.active.completionStatus=status;persist();
   ui.withUndo(out(ui,'Выполнение: '+word,state.active.title,'Запишется в журнал, когда тренировка завершится.'),'Отменить');return;
  }
  const w=state.workouts.filter(x=>!x.demo).sort((x,y)=>String(y.start).localeCompare(String(x.start)))[0];
  if(!w){ui.bubble('Тренировок пока нет — отмечать нечего.');return;}
  const before={completionStatus:w.completionStatus,source:w.source,warnings:w.warnings};
  const why=viaForm('edit',w.id,{completionStatus:status});
  if(why){out(ui,'Не получилось отметить выполнение',null,why);return;}
  const box=out(ui,'Выполнение: '+word,w.title+' · '+dateLabel(w.start.slice(0,10)));
  ui.undoWith(box,'Отменить',()=>{const x=state.workouts.find(y=>y.id===w.id);if(!x)return;Object.assign(x,before);if(before.completionStatus==null)delete x.completionStatus;ui.save();});
 };
 X.s6_renameWorkout=(a,ctx,ui)=>{
  const w=state.active;if(!w){ui.bubble(NONE);return;}
  let title=String(a.title||'').trim().slice(0,100);
  if(!title){ui.bubble('Как назвать тренировку? Например: «назови тренировку «Ноги»».');return;}
  title=title[0].toUpperCase()+title.slice(1);
  const id=w.id,before={title:w.title,icon:w.icon??null,start:w.start},why=viaForm('active',undefined,{title});
  if(why){out(ui,'Не получилось переименовать',null,why);return;}
  const box=out(ui,'Тренировка названа',state.active.title,'Было: '+before.title);
  ui.undoWith(box,'Отменить',()=>{if(state.active?.id!==id)return;Object.assign(state.active,before);ui.save();});
 };
 X.s6_discard=(a,ctx,ui)=>{
  if(!state.active){ui.bubble('Черновика нет: тренировка не идёт.');return;}
  const q=ui.bubble('Удалить черновик «'+(state.active.title||'Тренировка')+'»? В журнал он не попадёт.');
  ui.choices(q,[['Удалить',1],['Нет',0]],picked(ui,v=>{
   if(!v||!state.active){ui.bubble('Черновик остался как был.');return;}
   ui.remember();press('discard-active');quiet();
   ui.withUndo(ui.bubble('Черновик удалён'),'Вернуть');
  }));
 };

 /* ---------- строки и перерывы ---------- */
 X.s6_setLabel=(a,ctx,ui)=>{
  const p=pick(a,ctx,ui);if(!p)return;const [ei,e]=p,si=setAt(e,a.n),s=e.sets[si];
  if(!s){ui.bubble('Такой строки в «'+e.name+'» нет.');return;}
  if(!a.label){ui.bubble('Как назвать строку? Например: «назови этот подход «Заминка»».');return;}
  const label=setLabelNormalize(a.label),rest=setLabelIsRest(label),prev=e.sets[si-1],w=state.active;
  if(rest&&(!prev||s.done||(prev.done&&prev.restDone))){ui.bubble('«Перерыв» — это строка после подхода. Отмеченную или первую строку перерывом не сделать.');return;}
  ui.remember();
  if(rest){   // как в поле названия: строка становится перерывом после строки над ней
   setRowToRest(e.sets,si);const t=w.countdown;if(t&&t.ei===ei&&t.si>=si-(t.kind==='rest'?1:0))w.countdown=null;
  }else if(label)s.label=label;else delete s.label;
  repaint();
  ui.withUndo(out(ui,'Строка названа',e.name+' · '+(rest?'перерыв после строки '+si:setLabelText(e.sets,si))),'Отменить');
 };
 X.s6_restDone=(a,ctx,ui)=>{
  const t=restAt(a,ctx,ui);if(!t)return;const [ei,si,c]=t,w=state.active,s=w.exercises[ei].sets[si];
  if(!c&&s.restDone){ui.bubble('Этот перерыв уже отмечен.');return;}
  ui.remember();
  if(c)finishFloatingRest();   // идёт сейчас — как «Дальше» на плашке
  else{s.restDone=true;s.done=true;if(matchingCountdown('rest',ei,si))w.countdown=null;}   // как кружок у строки перерыва
  repaint();ui.withUndo(out(ui,'Перерыв отмечен',restLine(ei,si)),'Отменить');
 };
 X.s6_restReset=(a,ctx,ui)=>{
  const t=restAt(a,ctx,ui);if(!t)return;const [ei,si]=t,w=state.active,s=w.exercises[ei].sets[si];
  ui.remember();
  if(matchingCountdown('rest',ei,si))w.countdown=null;s.restDone=false;delete s.restActualSeconds;   // кнопка «Сброс» в панели перерыва
  repaint();ui.withUndo(out(ui,'Перерыв сброшен',restLine(ei,si)+' · '+ui.clock(setRestSeconds(s))),'Отменить');
 };
 X.s6_restRemove=(a,ctx,ui)=>{
  const t=restAt(a,ctx,ui);if(!t)return;const [ei,si]=t,line=restLine(ei,si),undo=deleteWorkoutRow('rest',ei,si);
  if(!undo){ui.bubble('Убрать этот перерыв не получилось.');return;}
  render();if(typeof updateFloatingRest==='function')updateFloatingRest();
  ui.undoWith(out(ui,'Перерыв убран',line),'Вернуть',undo);
 };
 X.s6_restMode=(a,ctx,ui)=>{
  const t=restAt(a,ctx,ui);if(!t)return;const [ei,si,c]=t,s=state.active.exercises[ei].sets[si];
  if(!!s.restUp===!!a.up){ui.bubble(a.up?'Этот перерыв и так считается от нуля.':'Этот перерыв и так идёт обратным отсчётом.');return;}
  ui.remember();if(a.up)s.restUp=true;else delete s.restUp;repaint();
  const box=out(ui,a.up?'Перерыв считается от нуля':'Перерыв — обратный отсчёт',restLine(ei,si),c?'Идущий перерыв досчитает по-прежнему; новый счёт — со следующего запуска.':'');
  ui.withUndo(box,'Отменить');
 };

 /* ---------- упражнение в тренировке ---------- */
 X.s6_notePin=(a,ctx,ui)=>{
  const p=pick(a,ctx,ui);if(!p)return;const [ei,e]=p;
  if((exercisePinnedNote(e.id)!=null)===!!a.on){ui.bubble(a.on?'Заметка уже закреплена.':'Заметка и так не закреплена.');return;}
  try{pinExerciseNote(ei);}catch(err){ui.bubble(err.message+'. Например: «заметка к жиму: локти уже».');return;}
  ui.save();
  const box=out(ui,a.on?'Заметка закреплена':'Заметка откреплена',e.name,a.on?'Появится в следующих тренировках, пока не открепишь.':'');
  ui.undoWith(box,'Отменить',()=>{try{pinExerciseNote(state.active?state.active.exercises.indexOf(e):-1);}catch(err){}ui.save();});
 };
 X.s6_noteDelete=(a,ctx,ui)=>{
  const p=pick(a,ctx,ui);if(!p)return;const [ei,e]=p,old=String(e.notes||'');
  if(!old.trim()){ui.bubble('У «'+e.name+'» заметки нет.');return;}
  workoutFlowSaveNote(ei,'');   // «Удалить заметку» в листе «Заметка»
  ui.undoWith(out(ui,'Заметка удалена',e.name),'Вернуть',()=>{const i=state.active?state.active.exercises.indexOf(e):-1;if(i>=0)workoutFlowSaveNote(i,old);});
 };
 X.s6_exSettings=(a,ctx,ui)=>{
  if(!state.active){
   if(a.exerciseId&&exercise(a.exerciseId)){ui.close();openExerciseContext(a.exerciseId,'configure');}
   else ui.bubble('Настройки какого упражнения открыть? Например: «открой настройки жима».');
   return;
  }
  const p=pick(a,ctx,ui);if(!p)return;ui.close();openExerciseEditor(p[1].id,p[0]);
 };
 const MN={seconds:'На время',distance:'На дистанцию',weight:'С весом',reps:'На повторы'};
 X.s6_metric=(a,ctx,ui)=>{
  if(!MN[a.metric]){ui.bubble('Что считать: время, дистанцию, вес или повторы?');return;}
  if(!state.active&&!a.exerciseId&&a.metric!=='seconds'){X.s6_freeSetup({name:null,metric:a.metric,on:a.on},ctx,ui);return;}   // без тренировки — отдельный таймер
  const p=pick(a,ctx,ui);if(!p)return;const [ei,e]=p,have=exerciseMetrics(e);
  if(have.includes(a.metric)===!!a.on){ui.bubble('«'+MN[a.metric]+'» у «'+e.name+'» уже '+(a.on?'включено':'выключено')+'.');return;}
  if(!a.on&&have.length<2){ui.bubble('Это единственный показатель «'+e.name+'» — без него записывать нечего.');return;}
  ui.remember();changeExerciseMetric(ei,a.metric,!!a.on);repaint();
  ui.withUndo(out(ui,MN[a.metric]+': '+(a.on?'включено':'выключено'),e.name+' · '+exerciseMetrics(e).map(metricName).join(', ').toLowerCase()),'Отменить');
 };
 X.s6_handle=(a,ctx,ui)=>{
  const p=pick(a,ctx,ui);if(!p)return;const [ei,e]=p,list=exerciseHandles(e);
  if(!list.length){ui.bubble('У «'+e.name+'» рукоять не выбирается.');return;}
  const set=h=>{
   const x=state.active?.exercises[ei];if(!x||x.id!==e.id){ui.bubble('Тренировка изменилась. Скажи ещё раз.');return;}
   ui.remember();if(h)x.handle=h;else delete x.handle;ui.save();
   ui.withUndo(out(ui,h?'Рукоять: '+h:'Рукоять не указана',x.name,'Пометка для этой тренировки и истории. Подходы не пересчитываются.'),'Отменить');
  };
  if(a.clear){set('');return;}
  const want=low(a.name),stem=want.length>4?want.slice(0,-2):want,hit=want?list.filter(h=>low(h).includes(stem)):[];
  if(hit.length===1){set(hit[0]);return;}
  const q=ui.bubble(want&&!hit.length?'Рукояти «'+a.name+'» у «'+e.name+'» нет. Какую поставить?':'Какую рукоять поставить?');
  ui.choices(q,(hit.length?hit:list).slice(0,8).map(h=>[h,h]),picked(ui,set));
 };
 X.s6_autoNext=(a,ctx,ui)=>{
  const p=pickTimed(a,ctx,ui);if(!p)return;const e=p[1];
  if((e.autoNext!==false)===!!a.on){ui.bubble('Автопереход у «'+e.name+'» уже '+(a.on?'включён':'выключен')+'.');return;}
  ui.remember();if(a.on)delete e.autoNext;else e.autoNext=false;persist();
  ui.withUndo(out(ui,'Автопереход '+(a.on?'включён':'выключен'),e.name,a.on?'Таймер сам идёт от подхода к перерыву и дальше.':'После каждого подхода и перерыва таймер ждёт ▶.'),'Отменить');
 };
 X.s6_collapse=(a,ctx,ui)=>{
  const w=state.active;if(!w){ui.bubble(NONE);return;}
  let list=w.exercises;
  if(!a.all){const p=pick(a,ctx,ui);if(!p)return;list=[p[1]];}
  if(!list.length){ui.bubble('В тренировке пока нет упражнений.');return;}
  ui.remember();for(const e of list)e.collapsed=!!a.collapsed;ui.save();
  ui.withUndo(out(ui,a.collapsed?'Свёрнуто':'Развёрнуто',a.all?'Все упражнения · '+list.length:list[0].name),'Отменить');
 };

 /* ---------- отдельный таймер ---------- */
 /* «Сброс» и «Сбросить» в окне подтверждения; «Вернуть» из сообщения приложения становится «Отменить» в облачке */
 function resetTimer(ui,kind,ei,title,line){
  if(!requestTimerReset(kind,ei)||!confirmTimerReset()){closeTimerActions();quiet();ui.bubble('Сбросить не получилось. Если идёт таймер другого упражнения — сначала останови его.');return;}
  const undo=undoAction;quiet();
  ui.undoWith(out(ui,title,line,'Сохранённые результаты остались в истории.'),'Отменить',()=>{if(undo)undo();});
 }
 X.s6_freeReset=(a,ctx,ui)=>{
  const s=state.freeTimer?freeSession():null;
  if(!s||!(s.running||s.elapsed>0||s.resultId)){ui.bubble('Отдельный таймер и так на нуле.');return;}
  resetTimer(ui,'free',undefined,'Таймер сброшен',freeTimer().mode==='timer'?'Таймер':'Секундомер');
 };
 X.s6_freeRow=(a,ctx,ui)=>{
  const d=freeTimer(),snap=copy(d),t=d.sessions.timer,UNIT={weight:'кг',reps:'повт.',distance:'м'},vals={};
  if(freeSession().running){ui.bubble('Таймер идёт. Останови его — «останови таймер» — и повтори.');return;}
  if(t.elapsed>0||t.resultId){ui.bubble('Этот отсчёт уже начат. Сбрось его — «сбрось таймер» — и добавь подход заново.');return;}
  if(a.seconds!=null&&!(a.seconds>0&&a.seconds<=86400)){ui.bubble('Время подхода — от 0:01 до 24 часов.');return;}
  for(const k in UNIT)if(a[k]!=null){const n=parsePlayerMetric(String(a[k]),k);if(n==null){ui.bubble('Проверь значение: '+low(metricName(k))+'.');return;}vals[k]=n;}
  if(d.mode!=='timer')setFreeMode(true);                            // переключатель «Секундомер»
  if(!addFreeRound()){ui.bubble('В таймере уже 50 подходов.');return;}   // «+ Подход»
  const s=freeSession(),row=s.rows.at(-1);
  if(a.seconds)row.target=Math.round(a.seconds);
  for(const k in vals){if(!d.metrics.includes(k))d.metrics.push(k);row[k]=vals[k];}   // поле появляется, как после «Что записываем»
  paintFree();
  const box=out(ui,'Подход добавлен в таймер','Подход '+s.rows.length+' · '+[ui.clock(row.target),...Object.keys(vals).map(k=>fmt(vals[k])+' '+UNIT[k])].join(' · '));
  ui.button(box,'Открыть таймер',()=>{ui.close();openFreeTimer();});
  ui.undoWith(box,'Отменить',()=>{state.freeTimer=snap;paintFree();});
 };
 X.s6_freeSetup=(a,ctx,ui)=>{
  if(!a.name&&!a.metric){ui.close();openFreeSettings();return;}     // лист «Настроить таймер»
  const d=freeTimer(),was={name:d.name,metrics:d.metrics.slice()},lines=[];
  if(a.name){d.name=String(a.name).trim().slice(0,120);lines.push('Название: '+d.name);}
  if(a.metric&&a.metric!=='seconds'){d.metrics=d.metrics.filter(k=>k!==a.metric);if(a.on)d.metrics.push(a.metric);lines.push(metricName(a.metric)+': '+(a.on?'записываем':'не записываем'));}
  if(!lines.length){ui.bubble('Время в таймере записывается всегда.');return;}
  paintFree();
  const box=ui.bubble('Таймер настроен');for(const l of lines)ui.line(box,l);
  ui.undoWith(box,'Отменить',()=>{const x=freeTimer();x.metrics=was.metrics;if(was.name==null)delete x.name;else x.name=was.name;paintFree();});
 };
 X.s6_timerHistory=(a,ctx,ui)=>{
  const list=state.workouts.filter(w=>w.source==='Отдельный таймер'&&!w.demo).sort((x,y)=>String(y.start).localeCompare(String(x.start)));
  if(!list.length){ui.bubble('Сохранённых результатов таймера пока нет.');return;}
  const box=ui.bubble('История таймера · '+list.length);
  ui.choices(box,list.slice(0,4).map(w=>[dateLabel(w.start.slice(0,10))+' · '+w.title+' · '+durationText(w.duration),w.id]),picked(ui,id=>{detailId=id;ui.close();goto('detail');}));
  ui.button(box,'Вся история',()=>{ui.close();openFreeTimerHistory();});
 };

 /* ---------- таймер упражнения ---------- */
 X.s6_exTimer=(a,ctx,ui)=>{const p=pickTimed(a,ctx,ui);if(p)tdialFromWidget(p[0]);};   // чат сам уступает место таймеру и возвращается после него
 X.s6_exTimerReset=(a,ctx,ui)=>{const p=pickTimed(a,ctx,ui);if(p)resetTimer(ui,'exercise',p[0],'Таймер упражнения сброшен',p[1].name);};
 X.s6_timerMode=(a,ctx,ui)=>{
  const sw=a.mode==='stopwatch',word=sw?'Секундомер':'Таймер',w=state.active;
  if(!w||(!a.exerciseId&&!w.exercises.some(timed))){   // упражнений на время нет — отдельный таймер
   if((freeTimer().mode==='stopwatch')===sw){ui.bubble('Отдельный таймер уже в режиме «'+word+'».');return;}
   if(!setFreeMode(!sw)){ui.bubble('Таймер идёт. Останови его — «останови таймер» — и повтори.');return;}
   renderFreeTimer();syncFreeTimerFab();
   ui.undoWith(out(ui,'Отдельный таймер: '+word),'Отменить',()=>{if(setFreeMode(sw)){renderFreeTimer();syncFreeTimerFab();}});return;
  }
  const p=pickTimed(a,ctx,ui);if(!p)return;const [ei,e]=p,pl=w.exercisePlayer,mine=pl&&pl.ei===ei;
  if(mine&&pl.running){ui.bubble('Таймер «'+e.name+'» идёт. Поставь его на паузу и повтори.');return;}
  if(timerBound(e)&&(playerPreview(ei).mode==='stopwatch')===sw){ui.bubble('У «'+e.name+'» уже '+low(word)+'.');return;}
  ui.remember();
  if(!timerBound(e)&&!(mine&&!pl.finished&&pl.elapsed>0))e.timerDraft=timerDraftFromSets(e);   // как при открытии таймера
  setExercisePlayerMode(ei,!sw);persist();renderExercisePlayerView(ei);render();
  ui.withUndo(out(ui,word,e.name),'Отменить');
 };
 X.s6_timerSplit=(a,ctx,ui)=>{
  const p=pickTimed(a,ctx,ui);if(!p)return;const [ei,e]=p,title=a.split?'В подход пишется время от старта':'В подход пишется время круга';
  if(tdialSplit(e)===!!a.split){ui.bubble(title+' — так уже стоит.');return;}
  ui.remember();e.timerSplit=!!a.split;const pl=state.active.exercisePlayer;if(pl&&pl.ei===ei)tdialWriteLaps(e,pl);
  persist();renderExercisePlayerView(ei);render();
  ui.withUndo(out(ui,title,e.name,'Работает в секундомере упражнения.'),'Отменить');
 };
 X.s6_lapFix=(a,ctx,ui)=>{
  const byHand=text=>{const b=ui.bubble(text);ui.button(b,'Открыть историю таймера',()=>{ui.close();openFreeTimerHistory();});};
  if(!state.active){byHand('Сохранённый результат таймера пока правится только руками: История → запись → ⋯ → «Редактировать».');return;}
  const p=pickTimed(a,ctx,ui);if(!p)return;const [ei,e]=p,sec=Math.round(Number(a.seconds));let si=-1;
  if(a.n)si=a.n-1;else e.sets.forEach((s,i)=>{if(s.done)si=i;});
  const s=e.sets[si];
  if(!s||!s.done){ui.bubble('Записанного круга у «'+e.name+'» пока нет.');return;}
  if(!(sec>0&&sec<=86400)){ui.bubble('На какое время исправить? Например: «исправь прошлый круг на 1:45».');return;}
  const was=s.seconds||0;ui.remember();s.seconds=sec;delete s.timerTargetSeconds;   // круг секундомера — это подход упражнения
  repaint();renderExercisePlayerView(ei);
  ui.withUndo(out(ui,'Исправлено',e.name+' · '+setLabelText(e.sets,si)+' · '+ui.clock(sec),'Было '+ui.clock(Math.round(was))),'Отменить');
 };
 X.s6_timerFold=(a,ctx,ui)=>{
  const pill=document.querySelector(TPILL_SEL);
  if(!pill){ui.bubble('Плашки таймера сейчас нет на экране.');return;}
  if(a.side)tpillSetSide(a.side);
  if(a.fold===false){
   if(tpillCanOpen(pill))tpillOpen(pill);   // во весь экран; закроешь таймер — снова чат
   else ui.bubble('Эта плашка во весь экран не открывается. Чтобы раскрыть её — нажми на кружок.');
   return;
  }
  if(a.fold===true){tpillFold(pill,true);delete pill.dataset.scFolded;}   // останется кружком и после закрытия чата
  const box=ui.bubble(a.fold?'Таймер свёрнут в кружок':'Кружок у '+(a.side==='right'?'правого':'левого')+' края');
  ui.hint(box,a.side?'В другое место кружок перетаскивается только пальцем.':'Таймер идёт дальше. Нажми на кружок — он раскроется.');
 };
})();
