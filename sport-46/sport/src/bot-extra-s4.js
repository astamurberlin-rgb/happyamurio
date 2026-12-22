/* Чат бота Sport · умения пачки S4 (решение Астамура 19.12.2026): расписание и журнал.
   Разбор фраз — bot/commands-s4.js; сюда приходит действие, вызов — SportBotExtra[kind](action,ctx,ui) из src/bot-chat.js.
   Всё идёт путём руки:
   · расписание: plannedOccurrences, openOccurrence, validateSchedule + state.schedules (как «Сохранить» в форме расписания),
     storeOccurrence (заметка, перенос и отмена дня серии), разовое занятие переносится и отменяется как в виджете
     (правка своей записи расписания / archived);
   · журнал: запись открывается как по нажатию на карточку (detailId + goto('detail')), название, дата, время и заметка —
     через форму «Редактировать запись» (showWorkoutForm('edit')), поделиться — shareWorkout;
   · «Моя динамика» — нажатие того же действия exercise-stats, что у кнопки в карточке упражнения;
   · в старой записи бот убирает подход или упражнение (как «Убрать» в «Исправить подходы», 22.12.2026), значения не меняет — говорит честно.
   — Claude · 19.12.2026 */
(()=>{
 const X=window.SportBotExtra=window.SportBotExtra||{};
 const copy=x=>x==null?x:JSON.parse(JSON.stringify(x));
 const REL={today:0,tomorrow:1,aftertomorrow:2,yesterday:-1,beforeyesterday:-2};
 const quiet=()=>{const t=document.querySelector('#toast-root');if(t)t.innerHTML='';};
 const picked=(ui,fn)=>(v,label)=>{ui.next();ui.lockChoices();ui.bubble(label,true);fn(v);};
 const nowT=()=>localNow().slice(0,16);
 const named=a=>!!(a.relative||a.weekday||a.day);
 const occText=o=>o.title+' · '+ruDateText(o.start.slice(0,10))+', '+o.start.slice(11,16);
 const recText=w=>w.title+' · '+dateLabel(String(w.start).slice(0,10))+', '+String(w.start).slice(11,16)+'–'+String(w.end||'').slice(11,16);
 const target=a=>({relative:a.toRelative,weekday:a.toWeekday,day:a.toDay});

 /* ---------- общие помощники ---------- */
 // день из действия: fwd — ближайший вперёд (расписание), иначе ближайший назад (журнал)
 function dayOf(a,fwd){
  const t=dayNow();
  if(a.day){let d=t.slice(0,5)+a.day;if(fwd&&d<t)d=(+t.slice(0,4)+1)+'-'+a.day;if(!fwd&&d>t)d=(+t.slice(0,4)-1)+'-'+a.day;return d;}
  if(REL[a.relative]!=null)return plusDays(t,REL[a.relative]);
  if(a.weekday)for(let i=0;i<7;i++){const d=plusDays(t,fwd?i:-i);if(new Date(d+'T12:00:00Z').getUTCDay()===a.weekday%7)return d;}
  return null;
 }
 // занятие из расписания: названный день (несколько — выбор кнопками) или ближайшее
 function pickOcc(a,ui,then){
  const t=dayNow(),d=dayOf(a,true);
  let list=plannedOccurrences(t,plusDays(t,60)).filter(o=>o.status==='planned'&&!o.workoutId&&state.active?.occurrenceId!==o.id);
  if(a.templateId)list=list.filter(o=>o.templateId===a.templateId);
  list=d?list.filter(o=>o.start.slice(0,10)===d):list.filter(o=>o.start.slice(0,16)>=nowT());
  if(!list.length){ui.bubble(d?'На '+ruDateText(d)+' занятий в расписании нет.':'В расписании на ближайшие дни ничего нет.');return;}
  if(d&&list.length>1){ui.choices(ui.bubble('Какое занятие?'),list.slice(0,6).map(o=>[o.title+' · '+o.start.slice(11,16),o.id]),picked(ui,id=>{const o=resolveOccurrence(id);if(o)then(o);}));return;}
  then(list[0]);
 }
 // запись журнала: названный день (несколько — выбор) или последняя
 function pickWorkout(a,ui,then){
  const one=a.workoutId&&state.workouts.find(w=>w.id===a.workoutId);if(one){then(one);return;}
  const d=dayOf(a,false);let list=state.workouts.filter(w=>!w.demo).sort((x,y)=>String(y.start).localeCompare(String(x.start)));
  if(d)list=list.filter(w=>String(w.start).slice(0,10)===d);
  if(!list.length){ui.bubble(!d?'В журнале пока нет тренировок.':d===dayNow()&&state.active?'Тренировка ещё идёт — запись появится после завершения.':'За '+ruDateText(d)+' записей в журнале нет.');return;}
  if(d&&list.length>1){ui.choices(ui.bubble('Какая тренировка?'),list.slice(0,6).map(w=>[w.title+' · '+String(w.start).slice(11,16),w.id]),picked(ui,id=>{const w=state.workouts.find(x=>x.id===id);if(w)then(w);}));return;}
  then(list[0]);
 }
 // своя тренировка: названная или выбор кнопками
 function withTpl(a,ui,question,then,list,none){
  const all=templates(),t=a.templateId&&all.find(x=>x.id===a.templateId);if(t)return then(t);
  const own=(list||all.filter(x=>!x.recommended)).slice(0,6);
  if(!own.length){ui.bubble(none||'Своих тренировок пока нет.');return;}
  ui.choices(ui.bubble(question),own.map(x=>[x.title,x.id]),picked(ui,id=>{const x=templates().find(y=>y.id===id);if(x)then(x);}));
 }
 // запись дня занятия (storeOccurrence); возвращает отмену
 function occWrite(ui,o,changes){
  const before=copy(state.occurrences[o.id]||null),rev=storeOccurrence(o,changes).revision;ui.save();
  return ()=>{const c=state.occurrences[o.id];if(!c||c.revision!==rev)return;if(before)state.occurrences[o.id]=before;else delete state.occurrences[o.id];ui.save();};
 }
 // запись расписания: next — новая или изменённая серия, null — убрать prior; возвращает отмену
 function schedWrite(ui,prior,next){
  if(next){validateSchedule(next);if(prior)state.schedules[state.schedules.indexOf(prior)]=next;else state.schedules.push(next);}else prior.archived=true;
  ui.save();
  return ()=>{
   if(!next)prior.archived=false;
   else{const i=state.schedules.indexOf(next);if(i<0)return;if(prior)state.schedules[i]=prior;else next.archived=true;}
   ui.save();
  };
 }
 function recBox(ui,w,head){
  const box=ui.bubble(head),n=(w.exercises||[]).reduce((k,e)=>k+(e.sets||[]).filter(s=>s.done).length,0);
  ui.line(box,recText(w));ui.line(box,durationText(w.duration)+(n?' · '+ui.setsWord(n):''));return box;
 }
 const openRec=(ui,id)=>{ui.close();detailId=id;goto('detail');};   // как нажатие на карточку тренировки
 function press(action,id){const b=document.createElement('button');b.hidden=true;b.dataset.action=action;b.dataset.id=id;document.body.append(b);b.click();b.remove();}

 /* ---------- расписание: посмотреть ---------- */
 X.s4_schedule=(a,ctx,ui)=>{
  const t=dayNow(),d=a.range==='day'?dayOf(a,true):null;
  let list=plannedOccurrences(d||t,d||plusDays(t,a.range==='week'?6:30)).filter(o=>o.status!=='cancelled'&&!o.workoutId);
  if(a.range==='next')list=list.filter(o=>o.start.slice(0,16)>=nowT()).slice(0,1);
  if(!list.length){
   const b=ui.bubble(d?'На '+ruDateText(d)+' занятий в расписании нет.':a.range==='week'?'На ближайшие 7 дней в расписании ничего нет.':'В расписании ничего нет.');
   ui.hint(b,'Запланировать — скажи, например, «запланируй ноги на завтра в 19».');return;
  }
  const box=ui.bubble(a.range==='next'?'Ближайшее занятие':d?'Расписание · '+ruDateText(d):a.range==='week'?'Расписание на 7 дней':'Расписание на 30 дней');
  for(const o of list.slice(0,10))ui.line(box,occText(o)+(o.note?' · '+o.note:''));
  if(list.length>10)ui.hint(box,'Ещё занятий: '+(list.length-10)+'.');
  ui.button(box,list.length>1?'Открыть ближайшее':'Открыть занятие',()=>{ui.close();openOccurrence(list[0].id);});
 };

 /* ---------- расписание: повтор по дням недели ---------- */
 X.s4_repeat=(a,ctx,ui)=>withTpl(a,ui,'Какую тренировку ставить по дням недели?',t=>{
  const days=(a.days||[]).filter(n=>Number.isInteger(n)&&n>=0&&n<=6);
  if(!days.length){ui.bubble('По каким дням недели? Например: «ноги каждый вторник и четверг в 18:00».');return;}
  if(!/^\d\d:\d\d$/.test(a.time||'')){
   ui.choices(ui.bubble('Во сколько?'),[['8:00','08:00'],['12:00','12:00'],['18:00','18:00'],['19:00','19:00']],picked(ui,v=>X.s4_repeat({...a,templateId:t.id,time:v},ctx,ui)));return;
  }
  const prior=state.schedules.find(s=>s.templateId===t.id&&!s.archived&&s.mode==='weekly')||null;let undo;
  try{undo=schedWrite(ui,prior,{...prior,id:prior?.id||sportId('schedule'),templateId:t.id,mode:'weekly',startDate:dayNow(),time:a.time,endDate:'',
   timeZone:prior?.timeZone||scheduleZone(),days,minutes:prior?.minutes||60,note:prior?.note||'',reminder:prior?.reminder??30,revision:(prior?.revision||0)+1,archived:false});}
  catch(e){ui.bubble(e.message);return;}
  const box=ui.bubble('Повтор по дням недели');
  ui.line(box,t.title+' · '+days.map(n=>scheduleWeekdays.find(x=>x[0]===n)?.[1]).join(', ')+' · '+a.time);
  if(prior)ui.hint(box,'Прежний повтор заменён.');
  ui.undoWith(box,'Отменить',undo);
 });

 /* ---------- расписание: напоминание ---------- */
 X.s4_reminder=(a,ctx,ui)=>{
  const label=v=>PLAN_REMIND.find(x=>x.v===v)?.t;
  if(a.minutes==null){ui.choices(ui.bubble('Когда напомнить?'),PLAN_REMIND.map(x=>[x.t,x.v]),picked(ui,v=>X.s4_reminder({...a,minutes:v},ctx,ui)));return;}
  if(!label(a.minutes)){ui.bubble('Напоминание бывает: '+PLAN_REMIND.map(x=>x.t).join(', ')+'.');return;}
  let list=state.schedules.filter(s=>!s.archived&&s.templateId===a.templateId);
  if(!a.templateId){const t=dayNow(),o=plannedOccurrences(t,plusDays(t,60)).find(o=>o.status==='planned'&&!o.workoutId&&o.start.slice(0,16)>=nowT());list=o?state.schedules.filter(s=>s.id===o.scheduleId):[];}
  if(!list.length){ui.bubble(a.templateId?'Этой тренировки в расписании нет — напоминание ставить не к чему.':'В расписании пока ничего нет — напоминание ставить не к чему.');return;}
  const before=list.map(s=>s.reminder),bump=()=>{for(const s of list)s.revision=(s.revision||0)+1;};
  for(const s of list)s.reminder=a.minutes;bump();ui.save();
  const box=ui.bubble('Напоминание: '+label(a.minutes));
  ui.line(box,(templates().find(t=>t.id===list[0].templateId)?.title||'Тренировка')+(list.length>1?' · занятий: '+list.length:''));
  ui.hint(box,'Напоминание уходит в календарь телефона с файлом «В календарь».');
  ui.undoWith(box,'Отменить',()=>{list.forEach((s,i)=>{s.reminder=before[i];});bump();ui.save();});
 };

 /* ---------- расписание: заметка к занятию ---------- */
 X.s4_note=(a,ctx,ui)=>{
  const note=String(a.note||'').trim().slice(0,2000);
  if(!note){ui.bubble('Что записать в заметку? Например: «заметка к завтрашнему занятию: взять лямки».');return;}
  pickOcc(a,ui,o=>{
   const undo=occWrite(ui,o,{note}),box=ui.bubble('Заметка к занятию');
   ui.line(box,occText(o));ui.line(box,note);if(o.note)ui.hint(box,'Было: '+o.note);
   ui.undoWith(box,'Отменить',undo);
  });
 };

 /* ---------- расписание: перенести любое занятие ---------- */
 X.s4_move=(a,ctx,ui)=>pickOcc(a,ui,o=>{
  const start=(dayOf(target(a),true)||o.start.slice(0,10))+'T'+(a.time||o.start.slice(11,16));
  if(start===o.start.slice(0,16)){ui.bubble('Занятие уже стоит на это время.');return;}
  if(start<nowT()){ui.bubble('Это время уже прошло. Назови другое.');return;}
  const s=state.schedules.find(x=>x.id===o.scheduleId);let undo;
  try{
   zonedInstant(start,o.timeZone||scheduleZone());
   // как «Перенести» в виджете: разовое — правится само расписание, день серии — только этот день
   undo=s?.mode==='once'?schedWrite(ui,s,{...s,startDate:start.slice(0,10),time:start.slice(11,16),revision:(s.revision||0)+1}):occWrite(ui,o,{start,status:'planned'});
  }catch(e){ui.bubble(e.message);return;}
  const box=ui.bubble('Перенесено');
  ui.line(box,o.title+' · '+ruDateText(start.slice(0,10))+', '+start.slice(11,16));
  ui.hint(box,'Было: '+ruDateText(o.start.slice(0,10))+', '+o.start.slice(11,16)+(s?.mode==='weekly'?' · только этот день':''));
  ui.undoWith(box,'Отменить',undo);
 });

 /* ---------- расписание: отменить занятие ---------- */
 X.s4_cancel=(a,ctx,ui)=>pickOcc(a,ui,o=>{
  const s=state.schedules.find(x=>x.id===o.scheduleId);
  const undo=s?.mode==='once'?schedWrite(ui,s,null):occWrite(ui,o,{status:'cancelled'});   // как «Отменить» в блоке «Ближайшая»
  const box=ui.bubble('Занятие отменено');ui.line(box,occText(o));
  if(s?.mode==='weekly')ui.hint(box,'Только этот день, повтор остаётся.');
  ui.undoWith(box,'Вернуть',undo);
 });

 /* ---------- расписание: убрать тренировку ---------- */
 X.s4_unschedule=(a,ctx,ui)=>{
  const planned=templates().filter(t=>state.schedules.some(s=>s.templateId===t.id&&!s.archived));
  withTpl(a,ui,'Какую тренировку убрать из расписания?',t=>{
   const list=state.schedules.filter(s=>s.templateId===t.id&&!s.archived);
   if(!list.length){ui.bubble('«'+t.title+'» в расписании нет.');return;}
   for(const s of list)s.archived=true;ui.save();
   const box=ui.bubble('Убрано из расписания');ui.line(box,t.title);
   ui.undoWith(box,'Вернуть',()=>{for(const s of list)s.archived=false;ui.save();});
  },planned,'В расписании ничего нет.');
 };

 /* ---------- журнал: открыть запись, поделиться ---------- */
 X.s4_openRecord=(a,ctx,ui)=>pickWorkout(a,ui,w=>{const box=recBox(ui,w,'Запись тренировки');ui.button(box,'Открыть запись',()=>openRec(ui,w.id));});
 X.s4_share=(a,ctx,ui)=>pickWorkout(a,ui,w=>{const box=recBox(ui,w,'Поделиться тренировкой');ui.button(box,'Поделиться',()=>{shareWorkout(w);});});

 /* ---------- журнал: динамика упражнения ---------- */
 X.s4_dynamics=(a,ctx,ui)=>{
  const id=a.exerciseId;
  if(!id||!exercise(id)){ui.bubble('Динамику какого упражнения показать? Например: «динамика приседа».');return;}
  const kind=exerciseHistoryKind(id),list=sortedExerciseHistory(exerciseHistoryEntries(id),'date');
  if(!list.length){ui.bubble('«'+ui.nameOf(id)+'»: записей пока нет, динамика появится после тренировок.');return;}
  const box=ui.bubble(ui.nameOf(id)+' · динамика');
  for(const r of list.slice(0,5))ui.line(box,dateLabel(r.start.slice(0,10))+' · '+exerciseHistoryBest(r,kind,id));
  ui.hint(box,'Лучший результат за тренировку'+(list.length>5?' · последние 5 из '+list.length:'')+'.');
  ui.button(box,'Моя динамика',()=>{ui.close();press('exercise-stats',id);});   // то же действие, что у кнопки в карточке упражнения
 };

 /* ---------- журнал: изменить запись ---------- */
 // форма «Редактировать запись» / «Время начала»: ставим значения и отправляем, как рука
 function viaForm(mode,id,values){
  showWorkoutForm(mode,id);
  const form=document.getElementById('workout-form');
  if(!form||Object.keys(values).some(k=>!form.elements[k])){closeSheet();return 'Форма записи не открылась.';}
  for(const k in values)form.elements[k].value=values[k];
  form.requestSubmit();
  if(form.isConnected){const why=document.getElementById('form-error')?.textContent.trim();closeSheet();return why||'Форма не приняла значения.';}
  quiet();return '';
 }
 const HEAD={title:'Название изменено',note:'Заметка добавлена',date:'Дата изменена',time:'Время изменено'};
 X.s4_editRecord=(a,ctx,ui)=>{
  const f=a.field,val=String(a.value||'').trim();
  if((f==='title'||f==='note')&&!val){ui.bubble(f==='title'?'Как назвать тренировку? Например: «переименуй вчерашнюю тренировку в «Ноги»».':'Что записать в заметку? Например: «заметка к вчерашней тренировке: болело плечо».');return;}
  if(state.active&&!a.last&&(!named(a)||a.relative==='today')){   // идущая тренировка
   if(f==='date'||f==='time'){const b=ui.bubble('Тренировка ещё идёт — у неё меняется только начало.');ui.hint(b,'Например: «начал в 19:00».');return;}
   ui.remember();
   if(f==='note'){state.active.notes=(state.active.notes?state.active.notes+'\n':'')+val;ui.save();}   // поле «Заметка о тренировке»
   else{const why=viaForm('active',undefined,{title:val.slice(0,100)});if(why){const b=ui.bubble('Не получилось изменить название');ui.hint(b,why);return;}}
   const box=ui.bubble(HEAD[f]);ui.line(box,f==='note'?val:state.active.title);ui.withUndo(box,'Отменить');return;
  }
  pickWorkout(a,ui,w=>{
   const day=String(w.start).slice(0,10),v={};
   if(f==='title')v.title=val.slice(0,100);
   else if(f==='note')v.notes=(w.notes?w.notes+'\n':'')+val;
   else if(f==='date'){
    const to=dayOf(target(a),false);
    if(!to){ui.bubble('На какую дату? Например: «измени дату вчерашней тренировки на 17 декабря».');return;}
    if(to===day){ui.bubble('Запись уже стоит на этой дате.');return;}
    if(to>dayNow()){ui.bubble('Эта дата ещё не наступила.');return;}
    const delta=Math.round((Date.parse(to+'T12:00:00Z')-Date.parse(day+'T12:00:00Z'))/864e5);
    v.start=to+w.start.slice(10);v.end=plusDays(w.end.slice(0,10),delta)+w.end.slice(10);
   }else{
    v.start=a.start?day+'T'+a.start+':00':w.start;v.end=a.end?day+'T'+a.end+':00':w.end;
    if(v.end<v.start){ui.bubble('Конец '+v.end.slice(11,16)+' выходит раньше начала '+v.start.slice(11,16)+'. Назови начало и конец: «с 18:00 до 19:30».');return;}
    if(v.end>localNow()){ui.bubble(v.end.slice(11,16)+' ещё не наступило.');return;}
   }
   const before=copy({title:w.title,icon:w.icon??null,start:w.start,end:w.end,duration:w.duration,notes:w.notes||'',source:w.source||'',warnings:w.warnings||[]});
   const why=viaForm('edit',w.id,v);
   if(why){const b=ui.bubble('Не получилось изменить запись');ui.hint(b,why);return;}
   const now=state.workouts.find(x=>x.id===w.id)||w,box=ui.bubble(HEAD[f]);
   ui.line(box,recText(now));if(f==='note')ui.line(box,val);
   if(f!=='note')ui.hint(box,'Было: '+(f==='title'?'«'+before.title+'»':dateLabel(day)+', '+before.start.slice(11,16)+'–'+before.end.slice(11,16)));
   ui.undoWith(box,'Отменить',()=>{const x=state.workouts.find(y=>y.id===w.id);if(!x)return;Object.assign(x,before);ui.save();});
  });
 };

 /* ---------- журнал: подходы в записи — пока только руками ---------- */
 function setText(id,s,ui){
  const pos=k=>Number.isFinite(s[k])&&s[k]>0,parts=[];
  if(pos('weight'))parts.push(fmt(s.weight)+' '+weightUnit(id)+(pos('reps')?' × '+fmt(s.reps):''));
  else if(pos('reps'))parts.push(fmt(s.reps)+' повт.');
  if(pos('distance'))parts.push(fmt(s.distance)+' м');
  if(pos('seconds'))parts.push(ui.clock(Math.round(s.seconds)));
  return parts.join(' · ')||'—';
 }
 X.s4_fixSet=(a,ctx,ui)=>pickWorkout(a,ui,w=>{
  const all=w.exercises||[],day=dateLabel(String(w.start).slice(0,10));
  const hit=a.exerciseId&&!a.exerciseIds?all.filter(x=>x.id===a.exerciseId):a.exerciseIds?all.filter(x=>a.exerciseIds.includes(x.id)):all;
  if(!hit.length){ui.bubble('В записи «'+w.title+'» · '+day+' нет '+(a.exerciseId?'упражнения «'+ui.nameOf(a.exerciseId)+'».':'такого упражнения.'));return;}
  if(hit.length>1){ui.choices(ui.bubble('В каком упражнении?'),hit.slice(0,6).map(x=>[x.name||ui.nameOf(x.id),x.id]),picked(ui,id=>X.s4_fixSet({...a,exerciseId:id,exerciseIds:null,workoutId:w.id},ctx,ui)));return;}
  const e=hit[0],n=a.set==='last'?e.sets.length:a.set;
  if(a.remove&&a.all){cut(ui,w,e,null,day);return;}
  if(a.remove){                                                       // «удали второй подход жима во вчерашней тренировке» (аудит 22.12.2026)
   const k=n??(e.sets.length===1?1:null);
   if(k!=null&&k>=1&&k<=e.sets.length){cut(ui,w,e,k-1,day);return;}
   const q=ui.bubble(n!=null?'Подхода '+n+' там нет. Какой убрать?':'Какой подход убрать?');ui.line(q,ui.nameOf(e.id)+' · '+day);
   ui.choices(q,e.sets.slice(0,8).map((s,i)=>[(i+1)+' · '+setText(e.id,s,ui),i]),picked(ui,i=>cut(ui,w,e,i,day)));return;
  }
  const box=ui.bubble('Подходы в записи пока правятся только руками');
  ui.line(box,ui.nameOf(e.id)+' · '+day);
  e.sets.forEach((s,i)=>ui.line(box,(i+1===n?'→ ':'')+(i+1)+' подход · '+setText(e.id,s,ui)));
  ui.hint(box,'В записи: «Редактировать» → «Исправить подходы» → «Сохранить исправления».');
  ui.button(box,'Открыть запись',()=>openRec(ui,w.id));
 });
 // убрать подход (i) или всё упражнение (null) из прошлой записи — как «Убрать» в «Исправить подходы», с возвратом
 function cut(ui,w,e,i,day){
  const x=state.workouts.find(y=>y.id===w.id);if(!x)return;
  const before=copy(x.exercises),stamp=x.correctedAt,ei=x.exercises.findIndex(y=>y===e||y.id===e.id);if(ei<0)return;e=x.exercises[ei];
  const gone=i==null?null:e.sets[i];
  if(i==null)x.exercises.splice(ei,1);else{e.sets.splice(i,1);if(!e.sets.length)x.exercises.splice(ei,1);}
  x.correctedAt=new Date().toISOString();ui.save();
  const box=ui.bubble(i==null?'Убрано из записи':'Подход убран');
  ui.line(box,ui.nameOf(e.id)+(gone?' · '+(i+1)+' подход · '+setText(e.id,gone,ui):''));ui.hint(box,'«'+x.title+'» · '+day);
  ui.undoWith(box,'Вернуть',()=>{const y=state.workouts.find(z=>z.id===w.id);if(!y)return;y.exercises=before;if(stamp)y.correctedAt=stamp;else delete y.correctedAt;ui.save();});
 }
})();
