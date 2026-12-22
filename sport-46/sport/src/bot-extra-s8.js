/* Чат бота Sport · умения пачки S8: обработчики действий s8_… (разбор — bot/commands-s8.js). Всё — теми же функциями, что рука:
   · расписание — validateSchedule и запись в state.schedules (форма расписания и «Календарь» виджета), день серии — storeOccurrence
     (лист занятия), связь записи — linkWorkoutOccurrence, файл и «Поделиться» — downloadPlan / sharePlan;
   · журнал — journalTab / journalPeriod + goto('journal'), запись — detailId + goto('detail'), пометки — journalPlanMarks,
     история — exerciseHistoryBody, пульс — showWorkoutPulse, «Поделиться» за период — shareJournalPeriod;
   · замеры — HappyMeasurements.removeChanges / restoreChanges в документ body, масштаб — кнопка «1:1 / ×3» самого экрана.
   Claude · 19.12.2026 */
(()=>{
 const X=window.SportBotExtra=window.SportBotExtra||{};
 const copy=x=>x==null?x:JSON.parse(JSON.stringify(x));
 const picked=(ui,fn)=>(v,label)=>{ui.next();ui.lockChoices();ui.bubble(label,true);fn(v);};
 const tTitle=id=>templates().find(t=>t.id===id)?.title||'Тренировка';
 const at=(day,time)=>ruDateText(day)+', '+time;
 const occLabel=o=>o.title+' · '+at(o.start.slice(0,10),o.start.slice(11,16));
 const schedLabel=s=>tTitle(s.templateId)+' · '+(s.mode==='weekly'?s.days.map(d=>scheduleWeekdays.find(x=>x[0]===d)?.[1]).join(', ')+', '+s.time:at(s.startDate,s.time));
 const wLabel=w=>w.title+' · '+dateLabel(w.start.slice(0,10))+', '+w.start.slice(11,16);
 const realDay=d=>{const t=new Date(d+'T12:00:00Z');return !isNaN(t)&&t.toISOString().slice(0,10)===d;};
 const PER={today:'сегодня',week:'неделю',month:'месяц'};

 /* ---------- общие помощники ---------- */
 // день из действия; dir: -1 — в прошлом (сегодня и назад), 1 — впереди
 function dayOf(a,dir){
  const t=dayNow();
  if(a.rel!=null)return plusDays(t,a.rel);
  if(a.weekday)for(let i=0;i<7;i++){const d=plusDays(t,dir<0?-i:i);if(new Date(d+'T12:00:00Z').getUTCDay()===a.weekday%7)return d;}
  if(a.day){const y=+t.slice(0,4);let d=y+'-'+a.day;if(dir<0&&d>t)d=(y-1)+'-'+a.day;if(dir>0&&d<t)d=(y+1)+'-'+a.day;return realDay(d)?d:null;}
  return null;
 }
 // один вариант — сразу, несколько — кнопками, ни одного — сказать
 function choose(ui,list,label,run,none,ask){
  if(!list.length){ui.bubble(none);return;}
  if(list.length===1){run(list[0]);return;}
  const q=ui.bubble(ask);ui.choices(q,list.slice(0,6).map((x,i)=>[label(x),i]),picked(ui,i=>run(list[i])));
 }
 const liveScheds=(a,weekly)=>{const t=dayNow();return state.schedules.filter(s=>!s.archived&&templates().some(x=>x.id===s.templateId)
  &&(s.mode==='weekly'||(!weekly&&s.startDate>=t))&&(!a.templateId||s.templateId===a.templateId));};
 const pickSched=(a,ui,run,weekly)=>choose(ui,liveScheds(a,weekly),schedLabel,run,weekly?'Серии по дням недели в расписании нет.':'Такого расписания нет.','Какое расписание?');
 // как «Сохранить» в форме расписания: проверка, новая версия, «Отменить» возвращает прежнюю
 function writeSched(ui,prior,changes,title,line){
  let next;try{next=validateSchedule({...prior,...changes,revision:(prior.revision||0)+1});}catch(e){ui.bubble(e.message);return;}
  state.schedules[state.schedules.indexOf(prior)]=next;ui.save();
  const box=ui.bubble(title);ui.line(box,line(next));
  ui.undoWith(box,'Отменить',()=>{const j=state.schedules.indexOf(next);if(j>=0){state.schedules[j]=prior;ui.save();}});
 }
 // занятие: по названному дню, иначе ближайшее (dir 1), последнее прошедшее (dir -1) или выбор (ask)
 function pickOcc(a,ui,opt,run){
  const t=dayNow(),d=dayOf(a,opt.dir),now=localNow().slice(0,16);
  let list=plannedOccurrences(plusDays(t,-30),plusDays(t,60)).filter(o=>(!d||o.start.slice(0,10)===d||o.date===d)&&(!a.templateId||o.templateId===a.templateId)&&(!opt.ok||opt.ok(o)));
  if(!d)list=opt.dir<0?list.filter(o=>o.start.slice(0,16)<=now).reverse():opt.dir>0?list.filter(o=>o.start.slice(0,16)>=now):list;
  if(!d&&!opt.ask)list=list.slice(0,1);
  choose(ui,list,occLabel,run,opt.none||'Такого занятия в расписании нет.','Какое занятие?');
 }
 const occUndo=(ui,box,id,had,more)=>ui.undoWith(box,'Отменить',()=>{if(had)state.occurrences[id]=had;else delete state.occurrences[id];if(more)more();ui.save();});
 const done=()=>state.workouts.filter(w=>!w.demo).sort((x,y)=>String(y.start).localeCompare(String(x.start)));
 const findW=a=>{const d=dayOf(a,-1),l=done();return d?l.filter(w=>w.start.slice(0,10)===d):l.slice(0,1);};
 const oneW=(a,ui,run)=>choose(ui,findW(a),wLabel,run,'Такой тренировки в журнале нет.','Какая тренировка?');
 const openW=(ui,id)=>{ui.close();detailId=id;goto('detail');};
 const restoreObj=(obj,was)=>{for(const k of Object.keys(obj))delete obj[k];Object.assign(obj,was);};
 function setPer(per){try{const r=HappyPeriod.range({per},dayNow());if(!r||!r.a)return false;}catch(e){return false;}journalPeriod={per};return true;}

 /* ---------- расписание: серия и её поля ---------- */
 X.s8_schedDuration=(a,ctx,ui)=>pickSched(a,ui,s=>{
  const m=a.minutes||(a.end?planDiffMinutes(s.startDate+'T'+s.time,s.startDate+'T'+a.end):0);
  if(!(m>=1)){ui.bubble(a.end?'Конец занятия раньше начала ('+s.time+').':'Сколько длится занятие? Например: «занятие на полтора часа».');return;}
  writeSched(ui,s,{minutes:m},'Длительность '+planDurText(m),n=>schedLabel(n)+'–'+planAddMinutes(n.startDate+'T'+n.time,m).slice(11,16));
 });
 X.s8_schedUntil=(a,ctx,ui)=>{
  const t=dayNow();let end='';
  if(!a.clear){
   if(a.monthEnd!=null){const mo=a.monthEnd||+t.slice(5,7),last=y=>new Date(Date.UTC(y,mo,0)).toISOString().slice(0,10);end=last(+t.slice(0,4));if(end<t)end=last(+t.slice(0,4)+1);}
   else end=dayOf(a,1);
   if(!end){ui.bubble('До какой даты повторять? Например: «повторяй до конца марта».');return;}
  }
  pickSched(a,ui,s=>writeSched(ui,s,{endDate:end},end?'Серия до '+ruDateText(end):'Серия без даты окончания',schedLabel),true);
 };
 const ZONES=[['Москва','Europe/Moscow'],['Берлин','Europe/Berlin'],['Тбилиси','Asia/Tbilisi'],['UTC','UTC'],['Как на телефоне','phone']];
 X.s8_schedZone=(a,ctx,ui)=>{
  if(!a.zone){const q=ui.bubble('Какой часовой пояс?');ui.choices(q,ZONES,picked(ui,z=>X.s8_schedZone({...a,zone:z},ui.context(),ui)));return;}
  const zone=a.zone==='phone'?scheduleZone():a.zone;
  try{new Intl.DateTimeFormat('ru-RU',{timeZone:zone});}catch(e){ui.bubble('Пояса «'+zone+'» не знаю. Например: «часовой пояс — Москва».');return;}
  pickSched(a,ui,s=>writeSched(ui,s,{timeZone:zone},'Часовой пояс — '+planZoneName(zone),schedLabel));
 };
 // «Убрать» / «Вернуть» в строке повтора: серия по дням недели целиком
 X.s8_weeklyRepeat=(a,ctx,ui)=>{
  const fit=s=>s.mode==='weekly'&&(!a.templateId||s.templateId===a.templateId)&&(!a.weekday||s.days.includes(a.weekday%7));
  const flip=on=>s=>{s.archived=!on;ui.save();const box=ui.bubble(on?'Повтор возвращён':'Повтор убран');ui.line(box,schedLabel(s));
   if(!on)ui.hint(box,'Убрана вся серия по дням недели.');ui.undoWith(box,'Отменить',()=>{s.archived=on;ui.save();});};
  if(!a.on){choose(ui,liveScheds(a,true).filter(fit),schedLabel,flip(false),'Такого повтора в расписании нет.','Какой повтор убрать?');return;}
  const gone=state.schedules.filter(s=>s.archived&&fit(s)&&templates().some(t=>t.id===s.templateId)&&!state.schedules.some(x=>!x.archived&&x.mode==='weekly'&&x.templateId===s.templateId)).reverse();
  choose(ui,gone,schedLabel,flip(true),'Убранного повтора нет.','Какой повтор вернуть?');
 };
 X.s8_openSeries=(a,ctx,ui)=>{
  const live=liveScheds({}),id=a.templateId&&templates().some(t=>t.id===a.templateId)?a.templateId:live.length===1?live[0].templateId:null;
  ui.close();
  if(id)openScheduleSheet(id);else{journalTab='schedule';goto('journal');}
 };

 /* ---------- расписание: одно занятие ---------- */
 X.s8_occRestore=(a,ctx,ui)=>{
  const moved=o=>!!o.originalStart&&o.start!==o.originalStart&&!o.workoutId,cancelled=o=>o.status==='cancelled';
  pickOcc(a,ui,{dir:0,ask:true,ok:a.which==='moved'?moved:a.which==='cancelled'?cancelled:o=>moved(o)||cancelled(o),none:'Отменённых и перенесённых занятий нет.'},o=>{
   const had=copy(state.occurrences[o.id]||null);
   storeOccurrence(o,cancelled(o)?{status:'planned'}:{start:o.originalStart,status:'planned'});ui.save();
   const box=ui.bubble('Занятие возвращено');ui.line(box,occLabel(resolveOccurrence(o.id)||o));occUndo(ui,box,o.id,had);
  });
 };
 X.s8_occDelete=(a,ctx,ui)=>pickOcc(a,ui,{dir:1,ask:true,ok:o=>!o.workoutId&&o.status!=='cancelled'},o=>{
  const s=state.schedules.find(x=>x.id===o.scheduleId);
  if(s&&s.mode==='once'){   // как «Удалить» в свайпе карточки занятия
   s.archived=true;ui.save();const box=ui.bubble('Убрано из расписания');ui.line(box,occLabel(o));
   ui.undoWith(box,'Отменить',()=>{s.archived=false;ui.save();});return;
  }
  const had=copy(state.occurrences[o.id]||null);storeOccurrence(o,{status:'cancelled'});ui.save();
  const box=ui.bubble('Занятие отменено');ui.line(box,occLabel(o));ui.hint(box,'Это день серии: отменён только он. Вся серия — «убери повтор».');occUndo(ui,box,o.id,had);
 });
 X.s8_occReplace=(a,ctx,ui)=>{
  const own=templates().filter(t=>!t.recommended),to=own.find(t=>t.id===a.toId);
  if(!to){
   const list=own.filter(t=>t.id!==a.fromId).slice(0,6);if(!list.length){ui.bubble('Заменить не на что: других своих тренировок нет.');return;}
   const q=ui.bubble('На какую тренировку заменить?');ui.choices(q,list.map(t=>[t.title,t.id]),picked(ui,id=>X.s8_occReplace({...a,toId:id},ui.context(),ui)));return;
  }
  pickOcc({...a,templateId:a.fromId},ui,{dir:1,ask:true,ok:o=>!o.workoutId&&o.status!=='cancelled'&&o.templateId!==to.id},o=>{
   const s=state.schedules.find(x=>x.id===o.scheduleId);
   if(!s||s.mode!=='once'){const b=ui.bubble('Это день серии. Тренировку в нём пока меняют только руками — у всей серии, в расписании тренировки.');
    ui.button(b,'Открыть расписание',()=>{ui.close();openScheduleSheet(o.templateId);});return;}
   writeSched(ui,s,{templateId:to.id},'Заменено',n=>o.title+' → '+schedLabel(n));
  });
 };
 // перетаскивание в «Календаре»: два занятия дня меняются временем
 X.s8_occSwap=(a,ctx,ui)=>{
  const t=dayNow(),all=state.schedules.filter(s=>s.mode==='once'&&!s.archived&&s.startDate>=t&&!state.occurrences[s.id+'@'+s.startDate]?.workoutId);
  const d=dayOf(a,1)||all.map(s=>s.startDate).sort().find((x,i,l)=>l[i+1]===x),pair=all.filter(s=>s.startDate===d).sort((x,y)=>x.time.localeCompare(y.time));
  if(pair.length!==2){ui.bubble(pair.length>2?'В этот день занятий больше двух. Порядок — перетаскиванием во вкладке «Календарь» расписания.':'Двух разовых занятий в один день нет — менять нечего.');return;}
  let next;try{next=pair.map((s,i)=>validateSchedule({...s,time:pair[1-i].time,revision:(s.revision||0)+1}));}catch(e){ui.bubble(e.message);return;}
  pair.forEach((s,i)=>{state.schedules[state.schedules.indexOf(s)]=next[i];});ui.save();
  const box=ui.bubble('Занятия поменялись местами');for(const n of [next[1],next[0]])ui.line(box,schedLabel(n));
  ui.undoWith(box,'Отменить',()=>{next.forEach((n,i)=>{const j=state.schedules.indexOf(n);if(j>=0)state.schedules[j]=pair[i];});ui.save();});
 };
 // «Статус» в листе занятия: как его «Сохранить этот день»
 X.s8_occStatus=(a,ctx,ui)=>pickOcc(a,ui,{dir:-1},o=>{
  const st=a.status,w=o.workoutId&&state.workouts.find(x=>x.id===o.workoutId),linked=st==='completed'||st==='partial';
  if(linked&&!w){ui.bubble('У этого занятия нет записи тренировки. Связать — «привяжи тренировку к занятию».');return;}
  const had=copy(state.occurrences[o.id]||null),wWas=w&&copy(w);
  storeOccurrence(o,{status:st});
  if(w){if(linked)w.completionStatus=st;else{delete w.occurrenceId;delete w.plannedStart;delete state.occurrences[o.id].workoutId;}}
  ui.save();
  const box=ui.bubble('Статус: '+scheduleStatusNames[st]);ui.line(box,occLabel(o));
  if(w&&!linked)ui.hint(box,'Запись тренировки осталась в журнале, связь с занятием снята.');
  occUndo(ui,box,o.id,had,()=>{if(w)restoreObj(w,wWas);});
 });
 X.s8_occFact=(a,ctx,ui)=>pickOcc(a,ui,{dir:-1,ok:o=>!!o.workoutId&&state.workouts.some(w=>w.id===o.workoutId),none:'У такого занятия нет записи тренировки.'},o=>openW(ui,o.workoutId));
 X.s8_createAndPlan=(a,ctx,ui)=>{
  let title=String(a.title||'').trim().slice(0,100);
  if(!title){ui.bubble('Как назвать тренировку? Например: «создай тренировку Бассейн на субботу».');return;}
  title=title[0].toUpperCase()+title.slice(1);
  if(templates().some(t=>String(t.title).toLowerCase()===title.toLowerCase())){const q=ui.bubble('Тренировка «'+title+'» уже есть');ui.hint(q,'Запланировать её — «запланируй '+title+' на субботу».');return;}
  const d=dayOf(a,1),time=a.time||'18:00';
  if(!d){ui.bubble('На какой день поставить? Например: «создай тренировку Бассейн на субботу».');return;}
  if(d===dayNow()&&time<=localNow().slice(11,16)){ui.bubble('Сегодня это время уже прошло. Назови другое время или день.');return;}
  const t={id:sportId('template'),title,kind:'gym',favorite:true,items:[]};let s;
  try{s=validateSchedule({id:sportId('schedule'),templateId:t.id,mode:'once',startDate:d,time,endDate:'',timeZone:scheduleZone(),days:[],minutes:60,note:'',reminder:30,revision:1,archived:false});}
  catch(e){ui.bubble(e.message);return;}
  storeSportTemplate(t);state.schedules.push(s);ui.save();
  const box=ui.bubble('Тренировка создана и запланирована');ui.line(box,schedLabel(s));
  ui.hint(box,(a.time?'':'Время — 18:00, как в форме. ')+'Упражнения добавляются на карточке тренировки.');
  ui.undoWith(box,'Отменить',()=>{deleteOwnTemplate(t.id);ui.save();});
 };
 // лист «Связать с расписанием»: запись — открытая или последняя
 X.s8_linkWorkout=(a,ctx,ui)=>{
  const w=(view==='detail'&&state.workouts.find(x=>x.id===detailId))||done()[0];
  if(!w){ui.bubble(state.active?'Тренировка ещё идёт. Связать можно запись — после «закончи тренировку».':'Записей тренировок пока нет.');return;}
  pickOcc(a,ui,{dir:-1,ask:true,ok:o=>!o.workoutId||o.workoutId===w.id},o=>{
   const occWas=copy(state.occurrences),wWas=copy(w),c=clone(w);
   try{if(a.partial)c.completionStatus='partial';linkWorkoutOccurrence(c,o.id);}catch(e){state.occurrences=occWas;ui.bubble(e.message);return;}
   Object.assign(w,c);ui.save();
   const box=ui.bubble('Связано');ui.line(box,wLabel(w)+' → '+occLabel(o));ui.hint(box,'Время, подходы и результаты записи не менялись.');
   ui.undoWith(box,'Отменить',()=>{state.occurrences=occWas;restoreObj(w,wWas);ui.save();});
  });
 };
 const planned=(a,ui,run)=>choose(ui,templates().filter(t=>!t.recommended&&templateSchedule(t.id)&&(!a.templateId||t.id===a.templateId)),t=>t.title,run,'В расписании пока ничего нет.','Расписание какой тренировки?');
 X.s8_calendar=(a,ctx,ui)=>planned(a,ui,t=>{downloadPlan(t);const box=ui.bubble('Файл для календаря');ui.line(box,schedLabel(templateSchedule(t.id)));ui.hint(box,'Открой файл в календаре телефона.');});
 X.s8_shareSchedule=(a,ctx,ui)=>planned(a,ui,t=>{const box=ui.bubble('Расписание');ui.line(box,schedLabel(templateSchedule(t.id)));ui.button(box,'Поделиться',()=>sharePlan(t));});

 /* ---------- журнал ---------- */
 X.s8_openJournal=(a,ctx,ui)=>{ui.close();journalTab='workouts';goto('journal');};
 X.s8_journalPeriod=(a,ctx,ui)=>{
  if(!setPer(a.per)){ui.bubble('Период журнала пока только руками: полоска «Сегодня · Неделя · Месяц» в Журнале.');return;}
  ui.close();journalTab='workouts';goto('journal');
 };
 X.s8_journalFilter=(a,ctx,ui)=>{
  const names={gym:'Зал',sea:'Море',bars:'Турники',all:'Все'},list=done().filter(w=>a.filter==='all'||w.kind===a.filter);
  historyFilter=a.filter;
  const box=ui.bubble(list.length?'Тренировки «'+names[a.filter]+'»: '+list.length:'Тренировок «'+names[a.filter]+'» в журнале нет');
  ui.hint(box,'Чипов «Все · Зал · Море · Турники» в журнале сейчас нет, поэтому список здесь.');
  if(list.length)ui.choices(box,list.slice(0,6).map(w=>[wLabel(w),w.id]),picked(ui,id=>openW(ui,id)));
 };
 X.s8_missed=(a,ctx,ui)=>{
  const t=dayNow(),from=a.per==='today'?t:a.per==='month'?t.slice(0,8)+'01':a.per==='week'?plusDays(t,-((new Date(t+'T12:00:00Z').getUTCDay()+6)%7)):plusDays(t,-30);
  const marks=journalPlanMarks().filter(m=>m.at.slice(0,10)>=from&&m.at.slice(0,10)<=t&&(a.which==='all'||m.kind===a.which)).sort((x,y)=>y.at.localeCompare(x.at));
  const what=a.which==='moved'?'Перенесённых':'Пропущенных',since=a.per?'за '+PER[a.per]:'за 30 дней';
  if(!marks.length){ui.bubble(what+' занятий '+since+' нет.');return;}
  const box=ui.bubble(what+' занятий '+since+': '+marks.length);
  ui.choices(box,marks.slice(0,6).map(m=>[(m.kind==='moved'?'Перенесено · ':'Пропущено · ')+m.o.title+' · '+at(m.at.slice(0,10),m.at.slice(11,16)),m.o.id]),picked(ui,id=>{ui.close();openOccurrence(id);}));
 };
 X.s8_historySort=(a,ctx,ui)=>{
  const id=a.exerciseId,names={date:'по дате',best:'по результату',duration:'по длительности'};
  if(!id||!exercise(id)){ui.bubble('Историю какого упражнения отсортировать? Например: «отсортируй жим по результату».');return;}
  if(exerciseHistoryEntries(id).length<2){ui.bubble('Сортировать нечего: записей этого упражнения меньше двух.');return;}
  ui.bubble(ui.nameOf(id)+' · '+names[a.mode]);ui.close();
  if(!openExerciseContext(id,'history'))openExerciseHistory(id);
  exerciseHistoryId=id;exerciseHistoryMode=a.mode;
  const root=document.getElementById('exercise-history-body');if(root)root.innerHTML=exerciseHistoryBody(id,a.mode);
 };
 X.s8_pulse=(a,ctx,ui)=>oneW(a,ui,w=>{
  const p=workoutAveragePulse(w),box=ui.bubble(p==null?'Пульс в этой тренировке не записан':'Средний пульс '+Math.round(p)+' уд/мин');
  ui.line(box,wLabel(w));ui.button(box,'Открыть график',()=>{ui.close();showWorkoutPulse(w);});
 });
 X.s8_timerResults=(a,ctx,ui)=>{
  const show=(w,live)=>{
   const rows=(w.exercises||[]).flatMap(e=>(e.timerResults||[]).filter(r=>!r.toSets).map(r=>e.name+' · '+(r.mode==='stopwatch'?'Секундомер':'Таймер')+' · '+playerDisplay(r.elapsed)));
   if(!rows.length){ui.bubble('В этой тренировке результатов таймера и секундомера нет.');return;}
   const box=ui.bubble('Таймеры и секундомер · '+rows.length);for(const r of rows.slice(0,10))ui.line(box,r);
   if(!live)ui.button(box,'Открыть запись',()=>{openW(ui,w.id);setTimeout(()=>document.querySelectorAll('.exercise-timer-results').forEach(d=>{d.open=true;}),0);});
  };
  if(state.active&&a.rel==null&&!a.weekday&&!a.day)show(state.active,true);else oneW(a,ui,w=>show(w,false));
 };
 X.s8_sharePeriod=(a,ctx,ui)=>{
  if(!setPer(a.per)){ui.bubble('Поделиться за период пока только руками: кнопка рядом с полоской периода в Журнале.');return;}
  const r=journalPeriodRange(),n=state.workouts.filter(w=>{const d=String(w.start).slice(0,10);return d>=r.a&&d<=r.b;}).length;
  if(!n){ui.bubble('За '+PER[a.per]+' тренировок нет.');return;}
  const box=ui.bubble('Тренировки за '+PER[a.per]+': '+n);ui.button(box,'Поделиться',()=>shareJournalPeriod(r));
 };
 // целая запись удаляется только после ответа на вопрос (аудит 22.12.2026), потом всё равно можно вернуть
 X.s8_deleteWorkout=(a,ctx,ui)=>{
  const ids=a.exerciseIds,has=w=>!ids||(w.exercises||[]).some(e=>ids.includes(e.id));
  choose(ui,findW(a).filter(has),wLabel,w=>{
   const q=ui.bubble('Удалить всю запись?'),n=(w.exercises||[]).length;ui.line(q,wLabel(w));
   if(n&&!(n===1&&(w.exercises[0].name||ui.nameOf(w.exercises[0].id))===w.title))ui.hint(q,(w.exercises||[]).slice(0,4).map(e=>e.name||ui.nameOf(e.id)).join(', ')+(n>4?' и ещё '+(n-4):''));
   ui.choices(q,[['Удалить',1],['Оставить',0]],picked(ui,v=>{if(v)dropWorkout(w,ui);else ui.bubble('Запись осталась в журнале.');}));
  },'Такой тренировки в журнале нет.','Какую запись удалить?');
 };
 const dropWorkout=(w,ui)=>{
  state.workouts=state.workouts.filter(x=>x.id!==w.id);
  if(view==='detail'&&detailId===w.id)goto('journal');
  ui.save();
  const box=ui.bubble('Запись удалена');ui.line(box,wLabel(w));
  ui.undoWith(box,'Отменить',()=>{if(!state.workouts.some(x=>x.id===w.id))state.workouts.push(w);ui.save();});
 };

 /* ---------- замеры тела ---------- */
 function body(ui){
  const HM=window.HappyMeasurements;if(!HM){ui.bubble('Замеры сейчас недоступны.');return null;}
  if(!SportData.signedIn()){ui.close();SportData.askSignIn();return null;}
  const doc=SportData.store.doc('body');if(doc.newer){ui.bubble(HM.NEWER);return null;}
  return {HM,doc,read:()=>HM.read(doc.all())};
 }
 const newId=()=>'measure-deleted-'+Date.now()+'-'+Math.random().toString(36).slice(2,8);
 const put=(ui,b,ch)=>Promise.resolve(b.doc.putMany(ch)).catch(e=>ui.bubble('Не записано: '+((e&&e.message)||'ошибка записи')));
 X.s8_measureDelete=(a,ctx,ui)=>{
  const b=body(ui);if(!b)return;const d=dayOf(a,-1),list=b.read().list.slice().reverse();
  choose(ui,d?list.filter(m=>m.date===d):list.slice(0,4),m=>dateLabel(m.date),m=>{
   let r;try{r=b.HM.removeChanges(b.read(),m.date,newId());}catch(e){ui.bubble(e.message);return;}
   put(ui,b,r.changes);const box=ui.bubble('Замер удалён');ui.line(box,dateLabel(m.date));
   ui.undoWith(box,'Отменить',()=>{try{put(ui,b,b.HM.restoreChanges(b.read(),r.entry.id));}catch(e){ui.bubble(e.message);}});
  },d?'Замера за '+dateLabel(d)+' нет.':'Замеров пока нет.','За какой день удалить замер?');
 };
 X.s8_measureRestore=(a,ctx,ui)=>{
  const b=body(ui);if(!b)return;const d=dayOf(a,-1),trash=b.read().trash.slice().reverse();
  choose(ui,d?trash.filter(x=>x.record.date===d):trash,x=>dateLabel(x.record.date),x=>{
   try{put(ui,b,b.HM.restoreChanges(b.read(),x.id));}catch(e){ui.bubble(e.message);return;}
   const date=x.record.date,box=ui.bubble('Замер восстановлен');ui.line(box,dateLabel(date));
   ui.undoWith(box,'Отменить',()=>{try{put(ui,b,b.HM.removeChanges(b.read(),date,newId()).changes);}catch(e){ui.bubble(e.message);}});
  },'Удалённых замеров'+(d?' за '+dateLabel(d):'')+' нет.','Какой замер восстановить?');
 };
 // переключатель «1:1 / ×3» живёт в самом экране замеров — нажимаем его кнопку
 X.s8_silhouetteScale=(a,ctx,ui)=>{
  const n=a.scale===1?1:3;journalTab='measurements';goto('journal');
  const b=document.querySelector('#happy-measurements [data-hm="amplify"][data-id="'+n+'"]');
  if(!b){ui.bubble('Силуэта пока нет: он появляется после первого замера.');return;}
  b.click();ui.bubble('Разница на силуэте: '+(n===1?'1:1':'×3'));ui.close();
 };
})();
