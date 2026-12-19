/* Чат бота Sport · умения пачки S9: обработчики действий s9_… (разбор — bot/commands-s9.js). Всё — теми же функциями, что рука:
   · библиотека — saveExerciseDefinition (как «Сохранить в библиотеке»), renameOwnExercise, restoreExerciseName, makeExerciseOwn,
     resetOwnExerciseHistory, deleteOwnExercise, saveExerciseGroup / deleteExerciseGroup; в идущей тренировке — changeExerciseMetric;
   · карточка — кнопки ролика [data-ex-video], нажатие «exercise-detail», shareExercise;
   · настройки — те же поля state и события, что у переключателей; HappyAppearance.choose, HappyI18n.set, HappyPerson.open, SportAccount.openGoals;
   · выгрузка — downloadData и кнопки общего экрана замеров [data-hm].
   Что открывает вкладку, файл или окно печати — кнопкой в облачке: браузеру для этого нужно нажатие.
   Claude · 19.12.2026 */
(()=>{
 const X=window.SportBotExtra=window.SportBotExtra||{};
 const low=s=>String(s||'').toLowerCase().replaceAll('ё','е').trim();
 const cap=s=>{s=String(s||'').replace(/\s+/g,' ').trim();return s?s[0].toUpperCase()+s.slice(1):'';};
 const quiet=()=>{const t=document.querySelector('#toast-root');if(t)t.innerHTML='';};
 const picked=(ui,fn)=>(v,label)=>{ui.next();ui.lockChoices();ui.bubble(label,true);fn(v);};
 const press=(action,id)=>{const b=document.createElement('button');b.hidden=true;b.dataset.action=action;if(id)b.dataset.id=id;document.body.append(b);b.click();b.remove();};
 const hidden=id=>(state.archivedExercises||[]).includes(id);
 const own=e=>typeof exerciseIsOwn==='function'&&exerciseIsOwn(e);
 const byName=q=>q?allExercises().find(e=>low(e.name)===low(q))?.id:null;
 const curId=ctx=>{const l=state.active?.exercises||[];return (l[ctx?.lastExerciseIndex]||l.at(-1))?.id||null;};
 const web=url=>window.open(url,'_blank','noopener');
 const HAND=(ui,where)=>ui.bubble('Это пока только руками: '+where+'.');

 /* ---------- общие помощники ---------- */
 // упражнение: названное → текущее в тренировке → выбор из подходящих (o.pool) → вопрос
 function need(a,ctx,ui,o,fn){
  const named=exercise(a.exerciseId||byName(a.query)),e=named||(a.own?null:exercise(curId(ctx)));
  if(e&&(!o.pool||o.pool(e))){fn(e);return;}
  if(named){ui.bubble(o.bad?o.bad(named):o.ask);return;}
  const list=o.pool?allExercises().filter(x=>!hidden(x.id)&&o.pool(x)).slice(0,6):[];
  if(!list.length){ui.bubble(o.pool?o.none:o.ask);return;}
  ui.choices(ui.bubble(o.ask),list.map(x=>[x.name,x.id]),picked(ui,id=>fn(exercise(id))));
 }
 // снимок библиотеки для «Отменить»; у идущей тренировки возвращаются только название и настройки упражнений
 function snap(){
  const w=state.active;
  return {c:clone(state.customExercises),o:clone(state.exerciseOverrides||{}),h:clone(state.exerciseChanges||[]),g:clone(state.exerciseGroups||[]),id:w?.id,
   a:(w?.exercises||[]).map(e=>({id:e.id,name:e.name,metrics:e.metrics&&clone(e.metrics),timerConfig:e.timerConfig&&clone(e.timerConfig)}))};
 }
 function back(s,ui){
  state.customExercises=s.c;state.exerciseOverrides=s.o;state.exerciseChanges=s.h;state.exerciseGroups=s.g;
  if(state.active?.id===s.id)state.active.exercises.forEach((e,i)=>{const p=s.a[i];if(p&&p.id===e.id)Object.assign(e,{name:p.name,metrics:p.metrics,timerConfig:p.timerConfig});});
  ui.save();
 }
 // как «Сохранить в библиотеке»: показатели и плеер передаются всегда (без них сохранение падает)
 const def=(e,patch)=>saveExerciseDefinition(e.id,{...clone(e),metrics:exerciseMetrics(e),timerConfig:exerciseTimerConfig(e),...patch});
 function done(ui,title,lines,s,hint){
  const box=ui.bubble(title);for(const l of [].concat(lines))ui.line(box,l);
  if(hint)ui.hint(box,hint);if(s)ui.undoWith(box,'Отменить',()=>back(s,ui));return box;
 }
 const openCard=(ui,id,tab)=>{ui.close();if(tab)openExerciseContext(id,tab);else press('exercise-detail',id);};
 const ASK=t=>({ask:t});

 /* ---------- ролик, источники, варианты, избранное, поделиться ---------- */
 const VB={pause:['play',v=>!v.paused],play:['play',v=>v.paused],slow:['speed',v=>v.playbackRate===1],normal:['speed',v=>v.playbackRate!==1],full:['full',()=>true]};
 const VT={pause:'Ролик на паузе',play:'Ролик идёт',slow:'Скорость ролика 0,5×',normal:'Скорость ролика 1×',full:'Ролик на весь экран'};
 function video(op){
  const box=document.querySelector('#modal-root .ex-video'),v=box?.querySelector('video');if(!v)return false;
  if(VB[op][1](v))box.querySelector('[data-ex-video="'+VB[op][0]+'"]')?.click();return true;
 }
 X.s9_video=(a,ctx,ui)=>{
  if(!VB[a.op])return;
  if(video(a.op)){ui.bubble(VT[a.op]);ui.close();return;}
  const id=a.exerciseId||curId(ctx),e=exercise(id);
  if(!e){ui.bubble('Ролик не открыт. Назови упражнение, например: «покажи ролик жима лёжа медленнее».');return;}
  if(typeof exerciseVideoHtml!=='function'||!exerciseVideoHtml(id)){ui.bubble('У «'+e.name+'» ролика нет.');return;}
  const box=ui.bubble(e.name);ui.line(box,a.op==='full'?'Ролик открыт. На весь экран — кнопка на ролике.':VT[a.op]);
  openCard(ui,id,'instructions');if(a.op!=='full')setTimeout(()=>video(a.op),300);
 };
 X.s9_source=(a,ctx,ui)=>need(a,ctx,ui,ASK('Источник какого упражнения открыть? Например: «открой источник для жима лёжа».'),e=>{
  const v=exerciseVideos.items?.[e.id],t=exerciseTechnique.items?.[e.id],keys=new Set();
  if(t)for(const l of [t.start,...(t.phases||[]).map(p=>p.steps),t.breathing,t.errors,t.safety])for(const p of l||[])for(const r of p.refs||[])keys.add(r);
  const src=[...keys].map(k=>exerciseTechnique.sources?.[k]).filter(s=>s&&s.url).slice(0,5);
  if(!v&&!src.length){ui.bubble('У «'+e.name+'» источники не указаны.');return;}
  const box=ui.bubble(e.name);ui.hint(box,'Ссылка откроется в новой вкладке.');
  if(v)ui.button(box,'Видео: '+v.owner,()=>web(v.creditUrl));
  for(const s of src)ui.button(box,String(s.org).split(' (')[0],()=>web(s.url));
 });
 X.s9_variants=(a,ctx,ui)=>need(a,ctx,ui,ASK('Варианты какого упражнения показать? Например: «покажи варианты подтягиваний».'),e=>{
  const parent=e.parentExerciseId&&exercise(e.parentExerciseId),fam=typeof exerciseFamily==='function'?exerciseFamily(e.id):null;
  if(a.parent){
   if(!parent){ui.bubble('У «'+e.name+'» исходного упражнения нет — оно самостоятельное.');return;}
   const box=ui.bubble('Исходное упражнение');ui.line(box,parent.name);ui.button(box,'Открыть',()=>openCard(ui,parent.id));return;
  }
  const ids=[...new Set([...(fam?familyMemberIds(fam):[]),...allExercises().filter(x=>x.parentExerciseId===e.id).map(x=>x.id),...(parent?[parent.id]:[])])];
  const list=ids.filter(id=>id!==e.id&&exercise(id)&&!hidden(id)).map(exercise);
  if(!list.length){ui.bubble('У «'+e.name+'» вариантов нет.');return;}
  const box=ui.bubble('Варианты: '+(fam?.name||e.name));
  ui.choices(box,list.slice(0,8).map(x=>[x.name+(parent&&x.id===parent.id?' · исходное':''),x.id]),picked(ui,id=>openCard(ui,id)));
  if(list.length>8)ui.hint(box,'Остальные — на странице упражнения.');
 });
 X.s9_favorite=(a,ctx,ui)=>need(a,ctx,ui,ASK('Какое упражнение? Например: «добавь жим лёжа в избранное».'),e=>{
  const has=(state.favoriteExercises||[]).includes(e.id),on=!!a.on;
  if(has===on){ui.bubble(on?'«'+e.name+'» уже в избранном.':'«'+e.name+'» в избранном нет.');return;}
  const set=v=>{const ids=new Set(state.favoriteExercises||[]);if(v)ids.add(e.id);else ids.delete(e.id);state.favoriteExercises=[...ids];ui.save();};
  set(on);const box=ui.bubble(on?'В избранном':'Убрано из избранного');ui.line(box,e.name);ui.undoWith(box,'Отменить',()=>set(has));
 });
 X.s9_share=(a,ctx,ui)=>need(a,ctx,ui,ASK('Каким упражнением поделиться? Например: «поделись упражнением жим лёжа».'),e=>{
  const box=ui.bubble(e.name);ui.hint(box,'Ссылка на упражнение.');
  ui.button(box,'Поделиться',()=>{const keep=currentExerciseId;currentExerciseId=e.id;shareExercise();currentExerciseId=keep;});   // shareExercise читает упражнение сразу
 });

 /* ---------- название, значок ---------- */
 X.s9_rename=(a,ctx,ui)=>{
  const name=cap(a.name).slice(0,120);
  if(!name){ui.bubble('Как назвать? Например: «переименуй упражнение в «Тяга к поясу»».');return;}
  need(a,ctx,ui,{pool:a.own?own:null,ask:a.own?'Какое упражнение переименовать?':'Какое упражнение переименовать? Например: «переименуй жим лёжа в «Мой жим»».',none:'Своих упражнений пока нет.',bad:e=>'«'+e.name+'» — не своё упражнение.'},e=>{
   if(e.name===name){ui.bubble('Упражнение уже так называется.');return;}
   const s=snap(),old=e.name,mine=own(e);
   if(mine)renameOwnExercise(e.id,name);else{def(e,{name});ui.save();}
   done(ui,'Переименовано',old+' → '+name,s,mine?'':'Исходное название возвращается фразой «верни исходное название».');
  });
 };
 X.s9_restoreName=(a,ctx,ui)=>need(a,ctx,ui,ASK('У какого упражнения вернуть название? Например: «верни исходное название жиму лёжа».'),e=>{
  const orig=exerciseOriginalName(e),old=e.name;
  if(orig===old){ui.bubble('У «'+old+'» название и так исходное.');return;}
  const s=snap();restoreExerciseName(e.id);quiet();done(ui,'Название исходное',old+' → '+orig,s);
 });
 X.s9_icon=(a,ctx,ui)=>need(a,ctx,ui,{pool:own,ask:'Значок выбирается руками, в форме своего упражнения. У какого открыть форму?',none:'Значок выбирается только у своего упражнения. Своих пока нет.',bad:e=>'Значок выбирается только у своего упражнения. «'+e.name+'» — из каталога.'},e=>{
  const box=ui.bubble('Значок пока только руками');ui.hint(box,'Страница упражнения → ⋯ → «Изменить» → квадратик слева от названия.');
  ui.button(box,'Открыть «'+e.name+'»',()=>openCard(ui,e.id));
 });

 /* ---------- что записываем, режим отсчёта, подходы по умолчанию, ступени, описание ---------- */
 const MN={weight:'вес',reps:'повторы',seconds:'время',distance:'дистанция'},TM={countdown:'Таймер',intervals:'Интервалы',stopwatch:'Секундомер'};
 X.s9_metrics=(a,ctx,ui)=>need(a,ctx,ui,ASK('Для какого упражнения? Например: «для жима лёжа записывай вес и повторы».'),e=>{
  const ei=(state.active?.exercises||[]).map(x=>x.id).lastIndexOf(e.id),live=ei>=0?state.active.exercises[ei]:e;
  const m=a.metrics?metricOrder().filter(k=>a.metrics.includes(k)):exerciseMetrics(live),bad=m.filter(k=>!metricsAvailable(live).includes(k));
  if(!m.length||bad.length){ui.bubble(bad.length?'У «'+e.name+'» не записывается: '+bad.map(k=>MN[k]).join(', ')+'.':'Что записывать: вес, повторы, время или дистанцию?');return;}
  if(a.timerMode&&!m.includes('seconds')){ui.bubble('Режим отсчёта есть только у упражнения со временем.');return;}
  const lines=[e.name,...(a.metrics?['Записываем: '+m.map(k=>MN[k]).join(', ')]:[]),...(a.timerMode?['Отсчёт: '+TM[a.timerMode]]:[])];
  if(ei>=0){
   const p=state.active.exercisePlayer;
   if(a.timerMode&&p?.ei===ei&&p.running){ui.bubble('Таймер этого упражнения идёт. Останови его — тогда режим поменяется.');return;}
   ui.remember();
   if(a.metrics)for(const k of ['seconds','distance','reps','weight'])changeExerciseMetric(ei,k,m.includes(k));
   if(a.timerMode)live.timerConfig={...exerciseTimerConfig(live),mode:a.timerMode};
   ui.save();ui.withUndo(done(ui,'Готово',lines,null,'Только в этой тренировке. Каталог не меняется.'),'Отменить');return;
  }
  const s=snap();
  def(e,{metrics:m,profile:exerciseProfile(m),...(a.timerMode?{timerConfig:{...exerciseTimerConfig(e),mode:a.timerMode}}:{})});ui.save();
  done(ui,'Сохранено в библиотеке',lines,s);
 });
 X.s9_defaultSets=(a,ctx,ui)=>need(a,ctx,ui,ASK('Для какого упражнения? Например: «по умолчанию для жима лёжа 4 подхода по 8».'),e=>{
  const n=Math.round(+a.sets),m=exerciseMetrics(e),one={...setPlanDefaults(e,'main')},skip=[],parts=[];
  if(!(n>=1&&n<=50)){ui.bubble('Подходов — от 1 до 50.');return;}
  for(const [k,max,text] of [['reps',10000,v=>'по '+v],['weight',999,v=>fmt(v)+' '+weightUnit(e)],['seconds',86400,v=>ui.clock(v)]]){
   const v=a[k];if(v==null)continue;
   if(!m.includes(k)||!(v>0&&v<=max)){skip.push(MN[k]);continue;}
   one[k]=v;parts.push(text(v));
  }
  if(e.defaultRestSeconds>0)one.restSeconds=e.defaultRestSeconds;
  const s=snap();
  def(e,{defaultSets:Array.from({length:n},()=>({...one})),defaultValues:Object.fromEntries(m.map(k=>[k,Number(one[k]||0)]))});ui.save();
  done(ui,'Подходы по умолчанию',[e.name,[ui.setsWord(n),...parts].join(' · ')],s,skip.length?'Не записывается у этого упражнения: '+skip.join(', ')+'.':'Идущая тренировка не меняется.');
 });
 X.s9_steps=(a,ctx,ui)=>need(a,ctx,ui,{pool:e=>typeof isStepLoad==='function'&&isStepLoad(e),ask:'У какого тренажёра настроить ступени?',none:'Ступени есть только у уличных тренажёров. В библиотеке таких нет.',bad:e=>'У «'+e.name+'» нагрузка не в ступенях.'},e=>{
  const n=Math.round(+a.count),kg=a.kg==null?null:+a.kg;
  if(!(n>=1&&n<=30)||(kg!=null&&!(kg>0&&kg<=500))){ui.bubble('Ступеней — от 1 до 30, вес ступени — до 500 кг.');return;}
  const s=snap(),old=stepWeights(e),t=state.customExercises.find(x=>x.id===e.id)||(state.exerciseOverrides??={})[e.id]||(state.exerciseOverrides[e.id]=clone(exercise(e.id)));
  t.stepWeights=Array.from({length:n},(_,i)=>kg??old[i]??null);ui.save();   // как блок «Ступени» в «Настроить»
  done(ui,'Ступени настроены',[e.name,'Ступеней: '+n+(kg?' · по '+fmt(kg)+' кг':'')],s,'Вес каждой ступени правится в «Настроить» упражнения.');
 });
 X.s9_describe=(a,ctx,ui)=>need(a,ctx,ui,ASK('О каком упражнении речь? Например: «жим лёжа — это упражнение на грудь, со штангой».'),e=>{
  const patch={},lines=[e.name],mus=(a.muscles||[]).filter(k=>muscleGroups.some(g=>g[0]===k&&k!=='all'));
  if(mus.length){patch.muscleGroups=mus;lines.push('Мышцы: '+mus.map(k=>muscleGroups.find(g=>g[0]===k)[1]).join(', '));}
  if(a.equipment?.length){patch.equipment=a.equipment;lines.push('Оборудование: '+a.equipment.join(', '));}
  if(a.description){patch.description=String(a.description).slice(0,5000);lines.push('Описание записано');}
  if(a.group){
   const g=exerciseGroups().find(x=>low(x.name)===low(a.group));
   if(!g){ui.bubble('Группы «'+a.group+'» нет. Создать — «создай группу «'+cap(a.group)+'»».');return;}
   patch.groupIds=[...new Set([...directExerciseGroups(e),g.id])];lines.push('Группа: '+groupPath(g.id));
  }
  if(lines.length<2){ui.bubble('Что указать: мышцы, оборудование, группу или описание?');return;}
  const s=snap();def(e,patch);ui.save();done(ui,'Сохранено в библиотеке',lines,s,'Вариант техники выбирается руками в «Настроить».');
 });

 /* ---------- своё упражнение: копия, история, удаление, возврат скрытого ---------- */
 X.s9_makeOwn=(a,ctx,ui)=>need(a,ctx,ui,ASK('Какое упражнение сделать своим? Например: «сделай копию жима лёжа для себя».'),e=>{
  if(own(e)){ui.bubble('«'+e.name+'» — уже твоё упражнение.');return;}
  const s=snap(),had=new Set(state.customExercises.map(x=>x.id));
  try{makeExerciseOwn(e.id);}catch(err){}
  closeSheet();quiet();
  const made=state.customExercises.find(x=>!had.has(x.id));
  if(!made){HAND(ui,'страница упражнения → ⋯ → «Сделать своим»');return;}
  done(ui,'Своё упражнение создано',made.name,s,'История переходит от исходного. Другое название — «переименуй моё упражнение в …».');
 });
 X.s9_resetHistory=(a,ctx,ui)=>need(a,ctx,ui,{pool:e=>own(e)&&!!e.historyFrom,ask:'У какого упражнения сбросить историю?',none:'Сбрасывать нечего: история сбрасывается у своего упражнения, сделанного из каталожного.',bad:e=>'У «'+e.name+'» сбрасывать нечего: история сбрасывается у своего упражнения, сделанного из каталожного.'},e=>{
  const before=clone(e.historyFrom);resetOwnExerciseHistory(e.id);quiet();
  const box=ui.bubble('История сброшена');ui.line(box,e.name);ui.hint(box,'Записи исходного упражнения в журнале остались.');
  ui.undoWith(box,'Отменить',()=>{const x=state.customExercises.find(y=>y.id===e.id);if(x){x.historyFrom=before;ui.save();}});
 });
 X.s9_deleteExercise=(a,ctx,ui)=>need({...a,own:true},ctx,ui,{pool:e=>own(e)&&!hidden(e.id),ask:'Какое упражнение убрать из библиотеки?',none:a.query?'Своего упражнения «'+a.query+'» нет.':'Своих упражнений пока нет.',bad:e=>hidden(e.id)?'«'+e.name+'» уже скрыто.':'Убрать можно только своё упражнение. «'+e.name+'» — из каталога.'},e=>{
  deleteOwnExercise(e.id);quiet();
  const box=ui.bubble('Убрано из библиотеки');ui.line(box,e.name);ui.hint(box,'Прошлые тренировки не меняются.');
  ui.undoWith(box,'Отменить',()=>{state.archivedExercises=(state.archivedExercises||[]).filter(x=>x!==e.id);ui.save();});
 });
 X.s9_restoreHidden=(a,ctx,ui)=>{
  const list=[...SEED.exercises,...state.customExercises].filter(e=>hidden(e.id));
  const restore=id=>{
   const e=list.find(x=>x.id===id);if(!e||!hidden(id))return;
   state.archivedExercises=state.archivedExercises.filter(x=>x!==id);ui.save();
   const box=ui.bubble('Возвращено в библиотеку');ui.line(box,e.name);
   ui.undoWith(box,'Отменить',()=>{if(!hidden(id)){state.archivedExercises.push(id);ui.save();}});
  };
  const id=(a.exerciseId&&hidden(a.exerciseId)&&a.exerciseId)||list.find(e=>low(e.name)===low(a.query))?.id||(list.length===1&&!a.query?list[0].id:null);
  if(id){restore(id);return;}
  if(!list.length){ui.bubble('Скрытых упражнений нет.');return;}
  ui.choices(ui.bubble('Какое упражнение вернуть?'),list.slice(0,8).map(e=>[e.name,e.id]),picked(ui,restore));
 };

 /* ---------- группы упражнений ---------- */
 X.s9_groupCreate=(a,ctx,ui)=>{
  const name=cap(a.name).slice(0,120);
  if(!name){ui.bubble('Как назвать группу? Например: «создай группу «Дом» с отжиманиями и планкой».');return;}
  if(exerciseGroups().some(g=>low(g.name)===low(name))){ui.bubble('Группа «'+name+'» уже есть.');return;}
  const s=snap(),list=(a.exerciseIds||[]).map(exercise).filter(Boolean);let g;
  try{g=saveExerciseGroup(null,name,null);for(const e of list)def(e,{groupIds:[...new Set([...directExerciseGroups(e),g.id])]});}
  catch(err){back(s,ui);ui.bubble(err.message||'Группа не создана.');return;}
  ui.save();done(ui,'Группа создана',['«'+g.name+'»',...list.map(e=>e.name)],s,list.length?'':'Упражнения добавляются фразой «добавь жим лёжа в группу «'+g.name+'»».');
 };
 X.s9_groupEdit=(a,ctx,ui)=>{
  const mine=state.exerciseGroups||[],g=a.name&&mine.find(x=>low(x.name)===low(a.name));
  if(a.op==='open'||(a.op==='rename'&&!a.newName)){
   const box=ui.bubble(a.op==='open'?'Группы упражнений':'Как назвать группу? Например: «переименуй группу «Дом» в «Квартира»».');
   ui.button(box,'Открыть группы',()=>{ui.close();openGroupManager();});return;
  }
  if(!g){
   if(a.name&&exerciseGroups().some(x=>low(x.name)===low(a.name))){ui.bubble('«'+cap(a.name)+'» — общая группа. Общие группы не меняются.');return;}
   if(!mine.length){ui.bubble('Своих групп пока нет.');return;}
   ui.choices(ui.bubble((a.name?'Группы «'+a.name+'» нет. ':'')+'Какую группу '+(a.op==='delete'?'удалить?':'переименовать?')),mine.slice(0,8).map(x=>[x.name,x.name]),picked(ui,n=>X.s9_groupEdit({...a,name:n},ui.context(),ui)));return;
  }
  const s=snap();
  try{
   if(a.op==='delete')deleteExerciseGroup(g.id);
   else saveExerciseGroup(g.id,cap(a.newName),g.parentId);
  }catch(err){ui.bubble(err.message||'Не получилось.');return;}
  ui.save();done(ui,a.op==='delete'?'Группа удалена':'Группа переименована',a.op==='delete'?'«'+g.name+'»':g.name+' → '+cap(a.newName),s,a.op==='delete'?'Упражнения и их история остались.':'');
 };

 /* ---------- настройки: профиль, цели, тема, переключатели, связь, язык ---------- */
 X.s9_openProfile=(a,ctx,ui)=>{
  if(!window.HappyPerson){HAND(ui,'Настройки → «Настроить профиль»');return;}
  ui.bubble('Открываю настройки профиля');ui.close();goto('profile');HappyPerson.open();
 };
 X.s9_goals=(a,ctx,ui)=>{
  if(typeof SportAccount==='undefined'){HAND(ui,'Настройки → «Настроить цели»');return;}
  const box=ui.bubble('Цели: вес и фокус тренировок');
  ui.hint(box,a.weight?'Из чата цель пока не записываю. Впиши '+fmt(a.weight)+' кг на экране целей.':'Цели правятся на своём экране.');
  ui.button(box,'Открыть цели',()=>{ui.close();goto('profile');SportAccount.openGoals();});
 };
 X.s9_theme=(a,ctx,ui)=>{
  const T=window.HappyAppearance;
  if(!T||!T.ready){HAND(ui,'Настройки → «Настроить тему»');return;}
  const btn=a.target==='button',nameOf=id=>!id||id==='original'?'Исходное оформление':id==='theme'?'Как у темы':T.themes.find(t=>t.id===id)?.name||id;
  const apply=id=>{
   const was=[T.selected,T.button];
   Promise.resolve().then(()=>btn?T.choose(undefined,id):T.choose(id,undefined)).then(()=>{
    const box=ui.bubble(btn?'Главная кнопка':'Тема');ui.line(box,nameOf(id));
    ui.undoWith(box,'Отменить',()=>{T.choose(was[0],was[1]).catch(()=>{});});
   },()=>ui.bubble('Не удалось сохранить оформление.'));
  };
  if(a.reset){apply(btn?a.reset:'');return;}
  const words=low(a.query).split(' ').filter(w=>w.length>2).map(w=>w.slice(0,Math.max(3,w.length-2))),fits=t=>words.every(w=>low(t.name).includes(w));
  let list=T.themes.filter(t=>(a.dark==null||(t.mode==='night')===a.dark)&&fits(t));
  if(!list.length&&words.length)list=T.themes.filter(fits);
  if(list.length===1){apply(list[0].id);return;}
  const show=list.length?list:T.themes,q=ui.bubble(list.length?(btn?'Какой цвет главной кнопки?':'Какую тему поставить?'):'Такой темы нет. Какую поставить?');
  ui.choices(q,show.slice(0,6).map(t=>[t.name,t.id]),picked(ui,apply));
  if(show.length>6)ui.hint(q,'Остальные — в Настройках, «Настроить тему».');
 };
 function flag(ui,was,on,set,title,already){
  if(was===on){ui.bubble(already);return;}
  set(on);ui.undoWith(ui.bubble(title),'Отменить',()=>set(was));
 }
 X.s9_floatTimer=(a,ctx,ui)=>flag(ui,state.floatingTimerEnabled===true,!!a.on,v=>{state.floatingTimerEnabled=v;persist();syncFreeTimerFab();},
  a.on?'Плавающая кнопка таймера включена':'Плавающая кнопка таймера убрана',a.on?'Плавающая кнопка таймера уже включена.':'Плавающая кнопка таймера и так выключена.');
 X.s9_homeSchedule=(a,ctx,ui)=>flag(ui,state.homeScheduleHidden!==true,!!a.on,v=>{state.homeScheduleHidden=!v;ui.save();},
  a.on?'Расписание снова на главной':'Расписание скрыто с главной',a.on?'Расписание и так на главной.':'Расписание на главной уже скрыто.');
 const APP={day:'Happy Day',meal:'Happy Meal'};
 // тот же переключатель, что в Настройках: строим его вне экрана и шлём ему «change»
 function link(app,on){
  const s=SportAppLinks.section([]);s.hidden=true;document.body.append(s);
  const i=s.querySelector('[data-app-link="'+app+'"]');if(i){i.checked=on;i.dispatchEvent(new Event('change',{bubbles:true}));}
  s.remove();
 }
 X.s9_appLink=(a,ctx,ui)=>{
  if(!APP[a.app]||typeof SportAppLinks==='undefined'||!window.HappyAppLinks){HAND(ui,'Настройки → «Связка с»');return;}
  if(!SportData.signedIn()){ui.close();SportData.askSignIn();return;}
  const n=APP[a.app];
  flag(ui,SportAppLinks.on(a.app),!!a.on,v=>link(a.app,v),a.on?'Связь с '+n+' включена':'Связь с '+n+' выключена',a.on?'Связь с '+n+' уже включена.':'Связь с '+n+' и так выключена.');
 };
 X.s9_openApp=(a,ctx,ui)=>{
  if(!APP[a.app])return;
  const href=document.querySelector('a[data-happy-app="'+a.app+'"]')?.getAttribute('href')||'../'+a.app+'/';
  const box=ui.bubble(APP[a.app]);ui.hint(box,'Откроется в новой вкладке.');ui.button(box,'Открыть '+APP[a.app],()=>web(href));
 };
 X.s9_lang=(a,ctx,ui)=>{
  const I=window.HappyI18n;
  if(!I||!I.LANGS.concat('').includes(a.lang)){HAND(ui,'выбор языка в настройках профиля');return;}
  const was=I.lang,to=I.effective(a.lang);
  if(was===to){ui.bubble('Язык уже '+I.NAMES[to]+'.');return;}
  const box=ui.bubble('Язык: '+I.NAMES[to]);if(a.lang==='')ui.hint(box,'Как на телефоне.');
  Promise.resolve(I.set(a.lang)).then(()=>{if(I.lang!==to)ui.line(box,'Словарь не загрузился — язык прежний.');});
  ui.undoWith(box,'Отменить',()=>{I.set(was);});
 };

 /* ---------- справка, сведения, выгрузка ---------- */
 X.s9_pulseHelp=(a,ctx,ui)=>{
  const box=ui.bubble('Датчик пульса и Apple Здоровье здесь пока не подключаются');
  ui.hint(box,'Это появится в приложении для телефона. Сейчас есть только демонстрация шкалы пульса.');
  ui.button(box,'Подробнее',()=>{ui.close();press('connections');});
 };
 X.s9_about=(a,ctx,ui)=>{
  const rel=a.what!=='about',box=ui.bubble(rel?'История обновлений':'О приложении');
  ui.button(box,'Открыть',()=>{ui.close();press(rel?'release-history':'about');});
 };
 // кнопка общего экрана замеров: тот же data-hm, что в меню «Поделиться»
 function measures(ui,act){
  journalTab='measurements';ui.close();goto('journal');
  const box=document.getElementById('happy-measurements');if(!box)return;
  const b=document.createElement('button');b.hidden=true;b.dataset.hm=act;box.append(b);b.click();b.remove();
 }
 X.s9_export=(a,ctx,ui)=>{
  if(a.what==='diary'){
   const box=ui.bubble('Дневник одним файлом');ui.hint(box,'Тренировки, подходы, заметки, замеры и библиотека.');
   ui.button(box,'Выгрузить дневник',()=>downloadData());return;
  }
  if(!window.HappyMeasurements){HAND(ui,'Журнал → «Замеры» → «Поделиться»');return;}
  if(!(state.measurements||[]).length){ui.bubble('Замеров пока нет.');return;}
  const csv=a.what==='csv',box=ui.bubble(csv?'Замеры файлом CSV':'Печать замеров');
  ui.button(box,csv?'Выгрузить CSV':'Напечатать',()=>measures(ui,csv?'csv':'print'));
 };
})();
