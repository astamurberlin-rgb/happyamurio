/* Чат бота Sport · умения задания 2, часть В (решение Астамура 19.12.2026): история упражнения, отдельный таймер,
   замеры тела, расписание. Разбор фраз — bot/parse.js; сюда приходит готовое действие, вызывает его answer() в
   src/bot-chat.js: SportBotExtra[action.kind](action,ctx,ui). Всё делается теми же функциями, что и рукой:
   · history  — exerciseHistoryEntries (src/exercise-history.js); «Открыть историю» — openExerciseContext(id,'history'),
                тот же лист, что по нажатию на название упражнения в журнале. Ничего не записывает.
   · timer    — отдельный таймер (src/free-timer.js): «Стоп» — pauseFreeTimer/toggleFreeTimer, переключатель —
                setFreeMode, новый отсчёт — newFreeSession (как «Сбросить»), «Старт» — toggleFreeTimer.
                Перерыв у подхода не трогается. Новый отсчёт всегда с нуля; «Отменить» возвращает прежний (на паузе).
   · measure  — общий модуль shared/happy-measurements.js: compose + saveChanges в документ body, дата — сегодня по
                часам телефона, как на экране «Замеры тела». «Отменить»: замера за сегодня не было — removeChanges
                (как удаление руками, замер уходит в «Удалённые»); был — прежние значения возвращаются правкой.
   · schedule — как форма «Добавить в расписание»: validateSchedule и запись в state.schedules (разово, пояс —
                scheduleZone()); у тренировки одно расписание, поэтому прежнее разовое заменяется, а про серию по дням
                недели бот сначала спрашивает. move — как «Сохранить этот день»: storeOccurrence(занятие,{start}).
   Прежняя кнопка «Отменить» того же умения гаснет, когда сделано новое изменение.
   — Claude · 19.12.2026 */
(()=>{
 window.SportBotExtra=window.SportBotExtra||{};
 const X=window.SportBotExtra;
 const copy=x=>x==null?x:JSON.parse(JSON.stringify(x));

 /* ---------- общая отмена: одна живая кнопка на умение; не получилось — строка «Отменено» заменяется причиной ---------- */
 const lastUndo={};
 const failUndo=(box,why)=>Promise.resolve().then(()=>{const l=box.lastElementChild;if(l)l.textContent='Отменить не получилось: '+why;});
 function addUndo(ui,kind,box,fn){
  if(lastUndo[kind])lastUndo[kind].disabled=true;
  lastUndo[kind]=ui.undoWith(box,'Отменить',()=>{let why;try{why=fn();}catch(e){why=(e&&e.message)||'ошибка';}if(why)failUndo(box,why);});
 }
 const again=(ui,label,run)=>{ui.next();ui.lockChoices();ui.bubble(label,true);run();};

 /* ---------- история упражнения ---------- */
 const MAX_SETS=10;
 function setText(id,s,ui){
  const pos=k=>Number.isFinite(s[k])&&s[k]>0,parts=[];
  if(pos('weight'))parts.push(fmt(s.weight)+' '+weightUnit(id)+(pos('reps')?' × '+fmt(s.reps):''));
  else if(pos('reps'))parts.push(fmt(s.reps)+' повт.');
  if(pos('distance'))parts.push(fmt(s.distance)+' м');
  if(pos('seconds'))parts.push(ui.clock(Math.round(s.seconds)));
  return parts.join(' · ')||'—';
 }
 // лучший подход: по главному показателю упражнения (вес; с помощью — наименьшая помощь), без него — по повторам, затем по времени
 function bestSet(id,entries){
  const kind=exerciseHistoryKind(id),main=kind==='weight'||kind==='assisted'?'weight':kind==='distance'?'distance':kind==='time'?'seconds':'reps';
  const val=(s,k)=>Number.isFinite(s[k])&&s[k]>0?s[k]:0;
  for(const k of [main,'reps','seconds'].filter((x,i,a)=>a.indexOf(x)===i)){
   let best=null;
   for(const e of entries)for(const s of e.sets){
    const v=val(s,k);if(!v)continue;
    if(!best||(kind==='assisted'&&k==='weight'?v<best.v:v>best.v)||(v===best.v&&val(s,'reps')>val(best.s,'reps')))best={s,v,start:e.start};
   }
   if(best)return best;
  }
  return null;
 }
 X.history=(action,ctx,ui)=>{
  const id=action.exerciseId;
  if(!id){ui.bubble('Какое упражнение показать? Например: «история жима лёжа».');return;}
  const entries=exercise(id)?sortedExerciseHistory(exerciseHistoryEntries(id),'date'):[];
  if(!entries.length){ui.bubble('Этого упражнения в прошлых тренировках нет');return;}
  const last=entries[0],best=bestSet(id,entries),box=ui.bubble(ui.nameOf(id));
  const showLast=()=>{
   ui.line(box,'Прошлая тренировка · '+dateLabel(last.start.slice(0,10)));
   last.sets.slice(0,MAX_SETS).forEach((s,i)=>ui.line(box,(i+1)+' подход · '+setText(id,s,ui)));
   if(last.sets.length>MAX_SETS)ui.hint(box,'Ещё '+ui.setsWord(last.sets.length-MAX_SETS)+' — в истории.');
  };
  const showBest=()=>{if(best)ui.line(box,'Лучший подход · '+setText(id,best.s,ui)+' · '+dateLabel(best.start.slice(0,10)));};
  if(action.ask==='best'){showBest();showLast();}else{showLast();showBest();}
  ui.button(box,'Открыть историю',()=>{ui.close();if(typeof openExerciseContext!=='function'||!openExerciseContext(id,'history'))openExerciseHistory(id);});
 };

 /* ---------- отдельный таймер и секундомер ---------- */
 const paintFree=()=>{renderFreeTimer();syncFreeTimerFab();};
 function pausedFree(){const d=freeTimer(),snap=copy(d),s=snap.sessions[snap.mode];if(s.running){s.elapsed=freeElapsed();s.anchor=Date.now();s.running=false;}return snap;}
 function startFree(mode,seconds,ui){
  const before=pausedFree(),d=freeTimer(),was=freeSession(),old=d.sessions[mode];
  if(mode==='stopwatch'&&d.mode==='stopwatch'&&was.running){ui.bubble('Секундомер уже идёт · '+ui.clock(Math.floor(freeElapsed())));return;}
  const other=was.running&&d.mode!==mode,total=old.rows.reduce((n,r)=>n+r.target,0);
  const dropped=!old.resultId&&(old.running||old.elapsed>0)&&(mode==='stopwatch'||old.running||old.elapsed<total);
  if(was.running)pauseFreeTimer();                       // «Стоп»
  setFreeMode(mode==='timer');                           // переключатель «Обратный отсчёт»
  const fresh=d.sessions[mode]=newFreeSession(mode);     // как «Сбросить»
  if(mode==='timer')fresh.rows[0].target=seconds;        // время таймера
  if(!toggleFreeTimer()){state.freeTimer=before;persist();paintFree();ui.bubble('Таймер не запустился.');return;}   // «Старт»
  paintFree();
  const box=ui.bubble(mode==='timer'?'Таймер '+ui.clock(seconds):'Секундомер пошёл');
  if(other)ui.hint(box,(mode==='timer'?'Секундомер':'Таймер')+' остановлен.');
  else if(dropped)ui.hint(box,'Прошлый отсчёт сброшен. «Отменить» вернёт его.');
  ui.button(box,'Открыть таймер',()=>{ui.close();openFreeTimer();});
  addUndo(ui,'timer',box,()=>{
   if(state.freeTimer!==d||d.sessions[mode]!==fresh)return 'таймер с тех пор сброшен';
   state.freeTimer=before;persist();paintFree();
  });
 }
 function stopFree(ui){
  if(!state.freeTimer||!freeSession().running){ui.bubble('Таймер сейчас не идёт.');return;}
  const d=freeTimer(),mode=d.mode,s=freeSession();
  toggleFreeTimer();paintFree();                         // «Стоп»
  const st=freeStatus(),box=ui.bubble(mode==='timer'?'Таймер остановлен':'Секундомер остановлен');
  ui.line(box,mode==='timer'?'Осталось '+ui.clock(Math.ceil(st.remaining)):ui.clock(Math.floor(st.elapsed)));
  addUndo(ui,'timer',box,()=>{
   if(state.freeTimer!==d||d.mode!==mode||d.sessions[mode]!==s||s.running)return 'таймер с тех пор изменён';
   if(!toggleFreeTimer())return 'отсчёт уже закончен';
   paintFree();
  });
 }
 X.timer=(action,ctx,ui)=>{
  if(action.mode==='stop')return stopFree(ui);
  if(action.mode==='stopwatch')return startFree('stopwatch',0,ui);
  if(action.mode!=='countdown'){ui.bubble('Скажи «таймер на 2 минуты», «включи секундомер» или «останови таймер».');return;}
  const sec=Math.round(Number(action.seconds));
  if(!(sec>0)){
   const q=ui.bubble('На сколько поставить таймер?');
   ui.choices(q,[60,120,180,300].map(v=>[ui.clock(v),v]),(v,label)=>again(ui,label,()=>startFree('timer',v,ui)));
   return;
  }
  if(sec>86400){ui.bubble('Таймер — до 24 часов.');return;}
  startFree('timer',sec,ui);
 };

 /* ---------- замеры тела ---------- */
 // сегодня по часам телефона — как дата нового замера на экране «Замеры тела» (today() общего модуля наружу не отдан)
 function today(){const d=new Date(),p=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate());}
 X.measure=(action,ctx,ui)=>{
  const HM=window.HappyMeasurements,items=(Array.isArray(action.items)?action.items:[]).filter(x=>x&&x.key!=null);
  if(!HM||!items.length){ui.bubble('Какой замер записать? Например: «вес 80» или «талия 82».');return;}
  if(!SportData.signedIn()){ui.close();SportData.askSignIn();return;}
  const doc=SportData.store.doc('body');
  if(doc.newer){ui.bubble(HM.NEWER);return;}
  const names=Object.fromEntries(HM.FIELDS),unit=k=>k==='weight'?'кг':'см',reason=e=>e&&e.code==='newer'?HM.NEWER:(e&&e.message)||'ошибка записи';
  const known=[],unknown=[],fields={};
  for(const x of items){
   if(!Object.hasOwn(names,x.key)){unknown.push(String(x.key));continue;}
   const text=String(x.value??'').trim().replace(',','.'),n=Number(text);
   if(text===''||!Number.isFinite(n)){ui.bubble(names[x.key]+': значение не разобрать. Например: «талия 82».');return;}
   fields[x.key]=String(n);if(!known.includes(x.key))known.push(x.key);
  }
  if(!known.length){ui.bubble('Такого замера нет: «'+unknown.join('», «')+'».');return;}
  const date=today(),s=HM.read(doc.all()),before=s.list.find(m=>m.date===date)||null,was=copy(before);
  let m,write;
  try{m=HM.compose(s,date,fields,before);write=doc.putMany(HM.saveChanges(s,m,before?before.date:undefined));}
  catch(e){ui.bubble(reason(e));return;}
  const box=ui.bubble('Записано');
  for(const k of known)ui.line(box,names[k]+' '+fmt(m.values[k])+' '+unit(k));
  if(unknown.length)ui.hint(box,'Такого замера нет: «'+unknown.join('», «')+'».');
  if(was)ui.hint(box,'Замер за сегодня дополнен.');
  addUndo(ui,'measure',box,()=>{
   const d=SportData.signedIn()?SportData.store.doc('body'):null;if(!d||d.newer)return 'замеры сейчас недоступны';
   const now=HM.read(d.all()),cur=now.list.find(x=>x.date===date);
   if(!cur||JSON.stringify(cur)!==JSON.stringify(m))return 'замер с тех пор изменён';
   let changes;
   if(!was)changes=HM.removeChanges(now,date,'measure-deleted-'+Date.now()+'-'+Math.random().toString(36).slice(2,8)).changes;   // как удаление руками
   else{const back={};for(const k of known)back[k]=was.values[k]==null?'':String(was.values[k]);changes=HM.saveChanges(now,HM.compose(now,date,back,cur),date);}
   Promise.resolve(d.putMany(changes)).catch(e=>failUndo(box,reason(e)));
  });
  Promise.resolve(write).catch(e=>{if(box.firstChild)box.firstChild.textContent='Не записано';box.querySelector('.sc-options')?.remove();ui.line(box,reason(e));});
 };

 /* ---------- расписание ---------- */
 const REL={today:0,tomorrow:1,aftertomorrow:2};
 const hhmm=t=>{const m=/^(\d{1,2}):(\d{2})$/.exec(String(t||''));return !m||+m[1]>23||+m[2]>59?null:m[1].padStart(2,'0')+':'+m[2];};
 const realDay=d=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(d))return false;const t=new Date(d+'T12:00:00Z');return !isNaN(t)&&t.toISOString().slice(0,10)===d;};
 const whenText=(day,time)=>ruDateText(day)+', '+time;
 /* день из фразы: ближайшая такая дата не в прошлом. {day} — день (null, если во фразе его нет), {error} — сказать */
 function planDay(a,time){
  const today=dayNow(),late=!!time&&time<=localNow().slice(11,16);let day=null;
  if(a.day){
   day=String(a.day);if(!realDay(day))return {error:'Такой даты нет.'};
   if(day<today){day=(+day.slice(0,4)+1)+day.slice(4);if(!realDay(day)||day<today)return {error:'Эта дата уже прошла.'};}
  }else if(REL[a.relative]!=null)day=plusDays(today,REL[a.relative]);
  else if(a.weekday>=1&&a.weekday<=7)for(let i=0;i<7;i++){
   const d=plusDays(today,i);
   if(new Date(d+'T12:00:00Z').getUTCDay()===a.weekday%7){day=i===0&&late?plusDays(today,7):d;break;}
  }
  if(day===today&&late)return {error:'Сегодня это время уже прошло. Назови другое время или день.'};
  return {day};
 }
 /* программа: названная; не названа — идущая или последняя тренировка */
 function planTemplate(a){
  const all=templates();
  if(a.templateId){const t=all.find(t=>t.id===a.templateId);if(t)return t;}
  if(a.query)return null;
  const of=w=>w?all.find(t=>t.id===w.templateId)||all.find(t=>t.title===w.title):null;
  return of(state.active)||of(state.workouts.filter(w=>!w.demo).sort((x,y)=>String(y.start).localeCompare(String(x.start)))[0])||null;
 }
 /* «Перенести»: ближайшее запланированное занятие — на новый день и/или время (как «Сохранить этот день» в листе занятия) */
 function moveNearest(a,ui){
  const today=dayNow(),nowT=localNow().slice(0,16);
  let list=plannedOccurrences(today,plusDays(today,60)).filter(o=>o.status==='planned'&&!o.workoutId&&state.active?.occurrenceId!==o.id);
  if(a.templateId)list=list.filter(o=>o.templateId===a.templateId);
  if(!list.length){ui.bubble(a.templateId?'Этой тренировки в расписании на ближайшие дни нет.':'В расписании на ближайшие дни ничего нет.');return;}
  const named=!!(a.day||a.relative||a.weekday);
  if(!named&&!a.time){ui.bubble('На какой день или время перенести? Например: «перенеси на завтра в 9».');return;}
  // «перенеси завтрашнюю на 9»: в названный день уже есть занятие — переносится оно; иначе — ближайшее
  const rough=named?planDay(a,null).day:null;
  const src=(rough&&a.time&&list.find(o=>o.start.slice(0,10)===rough&&o.start.slice(11,16)!==a.time))||list.find(o=>o.start.slice(0,16)>=nowT)||list[0];
  const time=a.time||src.start.slice(11,16),d=named?planDay(a,time):{day:null};
  if(d.error){ui.bubble(d.error);return;}
  const start=(d.day||src.start.slice(0,10))+'T'+time;
  if(start===src.start.slice(0,16)){ui.bubble('Занятие уже стоит на это время.');return;}
  if(start<nowT){ui.bubble('Это время уже прошло. Назови другое.');return;}
  const o=resolveOccurrence(src.id);if(!o){ui.bubble('Занятие не найдено.');return;}
  try{zonedInstant(start,o.timeZone||scheduleZone());}catch(e){ui.bubble(e.message);return;}
  const had=copy(state.occurrences[o.id]||null),rev=storeOccurrence(o,{start}).revision;
  ui.save();
  const box=ui.bubble('Перенесено');
  ui.line(box,o.title+' · '+whenText(start.slice(0,10),time));
  ui.hint(box,'Было: '+whenText(src.start.slice(0,10),src.start.slice(11,16)));
  addUndo(ui,'schedule',box,()=>{
   const cur=state.occurrences[o.id];if(!cur||cur.revision!==rev||cur.start!==start)return 'занятие с тех пор изменено';
   if(had)state.occurrences[o.id]=had;else delete state.occurrences[o.id];
   ui.save();
  });
 }
 X.schedule=(action,ctx,ui)=>{
  const a={...action,time:hhmm(action.time)};
  if(a.move)return moveNearest(a,ui);
  const rerun=(extra,label)=>again(ui,label,()=>X.schedule({...a,...extra},ui.context(),ui));
  const t=planTemplate(a);
  if(!t){
   const own=templates().filter(t=>!t.recommended).slice(0,4);   // тот же список, что в «Добавить в расписание»
   if(!own.length){ui.bubble('Своих тренировок пока нет. Создай тренировку — тогда её можно поставить в расписание.');return;}
   const q=ui.bubble(a.query?'Программы «'+a.query+'» нет. Какую запланировать?':'Какую тренировку запланировать?');
   ui.choices(q,own.map(t=>[t.title,t.id]),(id,label)=>rerun({templateId:id,query:null},label));
   return;
  }
  if(!a.time){
   const q=ui.bubble('Во сколько?');
   ui.choices(q,[['8:00','08:00'],['12:00','12:00'],['18:00','18:00'],['19:00','19:00']],(v,label)=>rerun({templateId:t.id,time:v},label));
   return;
  }
  const d=planDay(a,a.time);
  if(d.error){ui.bubble(d.error);return;}
  // день не назван — как в форме: сегодня, если время ещё впереди, иначе завтра
  const day=d.day||(localNow().slice(11,16)<a.time?dayNow():plusDays(dayNow(),1));
  const prior=templateSchedule(t.id);
  if(prior&&prior.mode==='once'&&prior.startDate===day&&prior.time===a.time){const b=ui.bubble('Уже в расписании');ui.line(b,t.title+' · '+whenText(day,a.time));return;}
  if(prior&&prior.mode==='weekly'&&!a.replace){
   const days=prior.days.map(n=>scheduleWeekdays.find(x=>x[0]===n)?.[1]).filter(Boolean).join(', ');
   const q=ui.bubble('У «'+t.title+'» расписание по дням недели: '+days+' · '+prior.time+'. Заменить его разовым занятием — '+whenText(day,a.time)+'?');
   ui.choices(q,[['Заменить','yes'],['Оставить','no']],(v,label)=>{
    if(v==='yes')rerun({templateId:t.id,replace:true},label);
    else again(ui,label,()=>ui.bubble('Расписание осталось как было.'));
   });
   return;
  }
  let schedule;
  try{schedule=validateSchedule({...prior,id:prior?.id||sportId('schedule'),templateId:t.id,mode:'once',startDate:day,time:a.time,endDate:'',timeZone:scheduleZone(),days:[],minutes:prior?.minutes||60,note:prior?.note||'',reminder:prior?.reminder??30,revision:(prior?.revision||0)+1,archived:false});}
  catch(e){ui.bubble(e.message);return;}
  const back=copy(prior||null);
  if(prior)state.schedules[state.schedules.indexOf(prior)]=schedule;else state.schedules.push(schedule);
  ui.save();
  const box=ui.bubble('Запланировано');
  ui.line(box,t.title+' · '+whenText(day,a.time));
  if(back)ui.hint(box,back.mode==='weekly'?'Расписание по дням недели заменено.':'Прежнее время — '+whenText(back.startDate,back.time)+' — заменено.');
  addUndo(ui,'schedule',box,()=>{
   const i=state.schedules.findIndex(s=>s.id===schedule.id&&s.revision===schedule.revision&&!s.archived);
   if(i<0)return 'расписание с тех пор изменено';
   if(back)state.schedules[i]=back;else state.schedules[i].archived=true;   // как «Убрать из расписания»
   ui.save();
  });
 };
})();
