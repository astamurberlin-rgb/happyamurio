/* Чат бота Sport · ответы пачки S15 (карта ситуаций, 23.12.2026). Разбор — bot/commands-s15.js.
   · s15_fixPast — «в последнем жиме было 82,5, а не 80»: правка записи журнала, тренировка для этого не начинается;
   · s15_addPast — «к вчерашней тренировке добавь отжимания 20»: подходы дописываются в запись того дня;
   · s15_day, s15_period — что было в названный день, за неделю или месяц: только записи, без оценок (sum — километры, подходы, тоннаж);
   · s15_last — когда упражнение или мышцы были в последний раз;
   · s15_agenda — сколько занятий в расписании; s15_programs — готовые тренировки приложения;
   · s15_similar — чем заменить упражнение; s15_muscles — его мышцы по справочнику;
   · s15_recordAsk — «это рекорд?»: подход записан и сравнён с прошлыми;
   · s15_level — «нет, уровень 6»: деление в заметке; s15_ended — «закончил 10 минут назад»;
   · s15_when — «это было пять минут назад»: время подхода строкой в заметку;
   · s15_both — одна фраза, несколько действий: у каждого свой ответ и своя «Отменить».
   Правки журнала помечаются correctedAt, как правка руками, и отменяются кнопкой. Claude · 23.12.2026 */
(()=>{
 const X=window.SportBotExtra=window.SportBotExtra||{};
 const BOT=window.HappySportBot,KEYS=['weight','reps','seconds','distance'];
 const copy=x=>JSON.parse(JSON.stringify(x));
 const num=n=>String(Math.round(n*100)/100).replace('.',',');
 const doneSets=e=>(e?.sets||[]).filter(s=>s.done);
 const dayStr=w=>String(w.start).slice(0,10);
 const journal=()=>state.workouts.filter(w=>!w.demo).sort((x,y)=>String(y.start).localeCompare(String(x.start)));
 const shown=(id,sets,ctx)=>{const v=sets.map(s=>{const o={type:s.type};for(const k of KEYS)o[k]=s[k]>0?s[k]:null;return o;});return BOT.confirmLine({kind:'record',exerciseId:id,sets:v},ctx,v);};
 const chain=r=>{const l=[];for(let x=r;x;x=x.next)if(x.kind==='record')l.push(x);return l;};
 const picked=(ui,run)=>(v,l)=>{ui.next();ui.lockChoices();ui.bubble(l,true);run(v);};
 const openRec=(ui,id)=>{ui.close();detailId=id;goto('detail');};
 const press=(action,id)=>{const b=document.createElement('button');b.hidden=true;b.dataset.action=action;b.dataset.id=id;document.body.append(b);b.click();b.remove();};
 /* названный день назад: «вчера», «в субботу», «20 декабря» */
 function dayOf(a){
  const t=dayNow();
  if(a.relative)return plusDays(t,a.relative==='beforeyesterday'?-2:a.relative==='yesterday'?-1:0);
  if(a.weekday)for(let i=1;i<=7;i++){const d=plusDays(t,-i);if(new Date(d+'T12:00:00Z').getUTCDay()===a.weekday%7)return d;}
  if(a.day){const d=t.slice(0,5)+a.day;return d>t?(+t.slice(0,4)-1)+'-'+a.day:d;}
  return null;
 }
 /* правка записи журнала: сохранить, показать, дать отменить */
 function amend(w,ui,run){
  const was=JSON.stringify(w);run();w.correctedAt=new Date().toISOString();ui.save();X.lastRecord?.(w.id);
  return box=>ui.undoWith(box,'Отменить',()=>{const i=state.workouts.findIndex(x=>x.id===w.id);if(i>=0)state.workouts[i]=JSON.parse(was);ui.save();});
 }

 /* ---------- поправить и дописать прошлую тренировку ---------- */
 const UNIT={weight:['weight',1],reps:['reps',1],km:['distance',1000],distance:['distance',1],min:['seconds',60],seconds:['seconds',1]};
 const near=(sets,n)=>{const s=sets.at(-1)||{},list=[['weight',1],['reps',1],['distance',1000],['seconds',60]].filter(([k])=>s[k]>0),far=([k,f])=>Math.abs(Math.log(n*f/s[k]));return list.length?list.reduce((x,y)=>far(y)<far(x)?y:x):[null,1];};
 X.s15_fixPast=(a,ctx,ui)=>{
  const day=dayOf(a),name=ui.nameOf(a.exerciseId),has=w=>(w.exercises||[]).some(e=>e.id===a.exerciseId&&doneSets(e).length);
  const w=journal().find(x=>(!day||dayStr(x)===day)&&has(x));
  if(!w){ui.bubble((day?dateLabel(day)+': ':'')+'«'+name+'» в журнале нет.');return;}
  const sets=w.exercises.filter(e=>e.id===a.exerciseId).flatMap(doneSets),u=UNIT[a.unit]||(a.from==null?near(sets,a.to):[KEYS.find(k=>sets.some(s=>s[k]===a.from)),1]);
  if(a.from==null){   // прежнее число не названо: показать подходы и спросить, в каких исправить
   const list=u[0]?sets.filter(s=>s[u[0]]!==a.to*u[1]):[],put=to=>{const undo=amend(w,ui,()=>{for(const s of to)s[u[0]]=a.to*u[1];}),box=ui.bubble('Исправлено: '+dateLabel(dayStr(w)));ui.line(box,shown(a.exerciseId,sets,ctx));undo(box);};
   if(!list.length){ui.line(ui.bubble('Так и записано: '+dateLabel(dayStr(w))),shown(a.exerciseId,sets,ctx));return;}
   if(sets.length===1){put(sets);return;}
   const box=ui.bubble(name+', '+dateLabel(dayStr(w))+'. Исправить на '+num(a.to)+({weight:' кг',reps:' раз',distance:u[1]===1000?' км':' м',seconds:u[1]===60?' мин':' с'})[u[0]]+'?');ui.line(box,shown(a.exerciseId,sets,ctx));
   ui.choices(box,[['Во всех','all'],['Только в последнем','last']],picked(ui,v=>put(v==='all'?sets:sets.slice(-1))));return;
  }
  const hit=u[0]?sets.filter(s=>s[u[0]]===a.from*u[1]):[];
  if(!hit.length){const box=ui.bubble(name+', '+dateLabel(dayStr(w))+': числа '+num(a.from)+' в записи нет.');ui.line(box,shown(a.exerciseId,sets,ctx));return;}
  const apply=(list,note)=>{
   const undo=amend(w,ui,()=>{for(const s of list)s[u[0]]=a.to*u[1];});
   const box=ui.bubble('Исправлено: '+dateLabel(dayStr(w)));ui.line(box,shown(a.exerciseId,sets,ctx));if(note)ui.hint(box,note);undo(box);return box;
  };
  if(hit.length===1){apply(hit);return;}
  ui.choices(ui.bubble(name+', '+dateLabel(dayStr(w))+': '+num(a.from)+' стоит в '+hit.length+' подходах. Исправить?'),[['Во всех','all'],['Только в последнем','last']],picked(ui,v=>apply(v==='all'?hit:hit.slice(-1))));
 };
 X.s15_addPast=(a,ctx,ui)=>{
  const all=journal(),day=a.last?null:dayOf(a),there=day?all.filter(w=>dayStr(w)===day):all.slice(0,1);
  if(!there.length){
   if(!day){ui.bubble('В журнале пока нет тренировок.');return;}
   ui.bubble(dateLabel(day)+' тренировок в журнале нет. Записываю отдельной.');X.s12_past({...a,time:null},ctx,ui);return;
  }
  const put=w=>{
   const undo=amend(w,ui,()=>{
    for(const r of chain(a.record)){
     let e=w.exercises.findLast(x=>x.id===r.exerciseId);
     if(!e){e={id:r.exerciseId,name:ui.nameOf(r.exerciseId),phase:'main',notes:'',sets:[]};if(typeof prepareWorkoutExercise==='function')prepareWorkoutExercise(e,true);w.exercises.push(e);}
     for(const s of r.sets){const set={type:s.type||'main',done:true};for(const k of KEYS)if(k in s)set[k]=s[k]==null?0:s[k];e.sets.push(set);}
    }
   });
   const box=ui.bubble('Дописано: '+w.title+' · '+dateLabel(dayStr(w)));for(const r of chain(a.record))ui.line(box,shown(r.exerciseId,r.sets,ctx));undo(box);
  };
  if(there.length===1){put(there[0]);return;}
  ui.choices(ui.bubble('В какую тренировку?'),there.slice(0,6).map(w=>[w.title+' · '+String(w.start).slice(11,16),w.id]),picked(ui,id=>{const w=state.workouts.find(x=>x.id===id);if(w)put(w);}));
 };

 /* ---------- что было: день, неделя, месяц ---------- */
 X.s15_day=(a,ctx,ui)=>{
  const day=dayOf(a);if(!day){ui.bubble('Такой даты нет.');return;}
  const list=journal().filter(w=>dayStr(w)===day).reverse();
  if(!list.length){ui.bubble(ruDateText(day)+': тренировок в журнале нет.');return;}
  if(a.ids&&!list.some(w=>(w.exercises||[]).some(e=>a.ids.includes(e.id)&&doneSets(e).length)))ui.bubble(ui.nameOf(a.ids[0])+', '+ruDateText(day)+': подходов нет. В тот день было:');   // «я вчера приседал?»
  for(const w of list.slice(0,3)){
   const box=ui.bubble(w.title+' · '+ruDateText(day)+', '+String(w.start).slice(11,16)),ex=(w.exercises||[]).filter(e=>doneSets(e).length);
   for(const e of ex.slice(0,8))ui.line(box,shown(e.id,doneSets(e),ctx));
   if(ex.length>8)ui.hint(box,'Ещё упражнений: '+(ex.length-8)+'.');
   if(w.duration>0)ui.hint(box,durationText(w.duration));
   ui.button(box,'Открыть запись',()=>openRec(ui,w.id));
  }
 };
 /* «сколько я пробежал за неделю», «сколько подходов на грудь за месяц», «какой тоннаж за неделю»: сумма по записям журнала */
 const works=(id,m,ctx)=>musclesOf(id).includes(m)&&ctx.library.find(e=>e.id===id)?.profile!=='distance_time';   // «когда тренировал ноги» — не о пробежке
 function periodSum(a,list,box,ui,ctx){
  const fits=e=>(!a.ids||a.ids.includes(e.id))&&(!a.muscle||works(e.id,a.muscle,ctx)),what=a.muscle?group(a.muscle):a.ids?.length===1?ui.nameOf(a.ids[0]):a.by||'';
  const of=w=>a.sum==='volume'?(typeof volume==='function'?volume(w):0):(w.exercises||[]).filter(fits).reduce((n,e)=>n+(a.sum==='sets'?doneSets(e).length:doneSets(e).reduce((m,s)=>m+(s.distance>0?s.distance:0),0)),0);
  const text=n=>a.sum==='sets'?ui.setsWord(n):a.sum==='volume'?num(n)+' кг':n<1000?num(n)+' м':num(n/1000)+' км';
  const rows=list.map(w=>[w,of(w)]).filter(r=>r[1]>0);
  if(!rows.length){ui.line(box,(what?what[0].toUpperCase()+what.slice(1)+': в':'В')+' журнале за это время ничего нет.');return;}
  ui.line(box,(what?what[0].toUpperCase()+what.slice(1)+' · в':'В')+'сего '+text(rows.reduce((n,r)=>n+r[1],0)));
  for(const [w,n] of rows.slice(-8))ui.line(box,dateLabel(dayStr(w))+' · '+w.title+' · '+text(n));
  if(rows.length>8)ui.hint(box,'Показаны последние 8.');
 }
 /* «когда я последний раз делал присед», «давно ли я качал спину» */
 X.s15_last=(a,ctx,ui)=>{
  const fits=e=>doneSets(e).length&&(a.back||(a.ids?a.ids.includes(e.id):works(e.id,a.muscle,ctx))),w=a.back?journal()[a.back]:journal().find(x=>(x.exercises||[]).some(fits));
  if(!w&&a.back){ui.bubble('Такой тренировки в журнале нет.');return;}
  if(!w){ui.bubble(a.ids?'Этого упражнения в прошлых тренировках нет':'На эти мышцы подходов в журнале нет');return;}
  const day=dayStr(w),gone=Math.round((Date.parse(dayNow()+'T12:00:00Z')-Date.parse(day+'T12:00:00Z'))/864e5),box=ui.bubble(w.title+' · '+ruDateText(day)+(gone===0?', сегодня':gone===1?', вчера':''));
  for(const e of w.exercises.filter(fits).slice(0,6))ui.line(box,shown(e.id,doneSets(e),ctx));
  if(gone>1)ui.hint(box,'Прошло дней: '+gone+'.');
  ui.button(box,'Открыть запись',()=>openRec(ui,w.id));
 };
 X.s15_period=(a,ctx,ui)=>{
  const t=dayNow(),dow=(new Date(t+'T12:00:00Z').getUTCDay()+6)%7;let from,to=t,head;
  if(a.per==='month'){
   const first=t.slice(0,8)+'01';
   if(a.mode==='prev'){to=plusDays(first,-1);from=to.slice(0,8)+'01';head='Прошлый месяц';}
   else if(a.mode==='this'){from=first;head='Этот месяц';}else{from=plusDays(t,-29);head='Последние 30 дней';}
  }else if(a.mode==='prev'){from=plusDays(t,-dow-7);to=plusDays(t,-dow-1);head='Прошлая неделя';}
  else if(a.mode==='this'){from=plusDays(t,-dow);head='Эта неделя';}else{from=plusDays(t,-6);head='Последние 7 дней';}
  const list=journal().filter(w=>dayStr(w)>=from&&dayStr(w)<=to).reverse();
  const box=ui.bubble(head+' · '+dateLabel(from)+' – '+dateLabel(to));
  if(a.sum){periodSum(a,list,box,ui,ctx);if(state.active&&to===t)ui.hint(box,'Идущая тренировка сюда не вошла.');return;}
  if(!list.length)ui.line(box,'Тренировок в журнале нет.');
  else{
   const sec=list.reduce((n,w)=>n+(w.duration>0?w.duration:0),0);
   ui.line(box,'Тренировок: '+list.length+(sec?' · '+durationText(sec):''));
   for(const w of list.slice(-8))ui.line(box,dateLabel(dayStr(w))+' · '+w.title+(w.duration>0?' · '+durationText(w.duration):''));
   if(list.length>8)ui.hint(box,'Показаны последние 8.');
  }
  if(state.active&&to===t)ui.hint(box,'Идущая тренировка сюда не вошла.');
 };
 X.s15_agenda=(a,ctx,ui)=>{
  const t=dayNow(),n=plannedOccurrences(t,plusDays(t,a.schedule.range==='week'?6:30)).filter(o=>o.status!=='cancelled'&&!o.workoutId).length;
  if(n&&['week','all'].includes(a.schedule.range))ui.bubble('Запланировано занятий: '+n+'.');
  X.s4_schedule(a.schedule,ctx,ui);
 };
 X.s15_programs=(a,ctx,ui)=>{
  const list=templates().filter(t=>t.recommended).slice(0,6);
  const box=ui.bubble(list.length?'Программу по описанию пока не составляю. Есть готовые тренировки:':'Программу по описанию пока не составляю.');
  if(list.length)ui.choices(box,list.map(t=>[t.title,t.id]),picked(ui,id=>{ui.close();press('preview-template',id);}));
  ui.hint(box,'Своя: «создай программу «Спина»: тяга блока 4 подхода, подтягивания 3».');
 };

 /* ---------- упражнения: замена и мышцы ---------- */
 const group=k=>(muscleGroups.find(g=>g[0]===k)?.[1]||'').toLowerCase();
 const musclesOf=id=>{const e=exercise(id);return e&&typeof exerciseMuscles==='function'?exerciseMuscles(e):[];};
 X.s15_similar=(a,ctx,ui)=>{
  const id=a.exerciseId,mus=musclesOf(id),me=ctx.library.find(e=>e.id===id)||ctx.own.find(e=>e.id===id),same=e=>{const m=musclesOf(e.id);return mus.length>0&&m.length===mus.length&&m.every(k=>mus.includes(k))&&/^(?:load|reps)/.test(e.profile)===/^(?:load|reps)/.test(me?.profile||'')&&!/trampoline|rebound|jump/.test(e.id);};
  const ids=[...new Set([...(a.options||[]),...ctx.library.filter(e=>e.id!==id&&same(e)).map(e=>e.id)])].filter(x=>exercise(x)&&x!==id).slice(0,6);
  if(!ids.length){ui.bubble('Похожих на «'+ui.nameOf(id)+'» в справочнике не нашёл. Поиск по мышцам: «упражнения на ноги».');return;}
  const box=ui.bubble('Вместо «'+ui.nameOf(id)+'»');if(mus.length)ui.hint(box,'Те же движения или мышцы: '+mus.map(group).filter(Boolean).join(', ')+'.');
  ui.choices(box,ids.map(x=>[ui.nameOf(x),x]),picked(ui,x=>{ui.close();press('exercise-detail',x);}));
  if(state.active?.exercises.some(e=>e.id===id))ui.hint(box,'Поменять в этой тренировке: «замени … на …».');
 };
 X.s15_muscles=(a,ctx,ui)=>{
  const rows=a.ids.map(id=>({name:ui.nameOf(id),mus:musclesOf(id)})),none=rows.find(r=>!r.mus.length);
  if(none){ui.bubble('У «'+none.name+'» группы мышц в справочнике не указаны.');return;}
  const words=m=>m.map(group).filter(Boolean).join(', ');
  if(rows.length===1){ui.line(ui.bubble(rows[0].name),'По справочнику работают: '+words(rows[0].mus)+'.');return;}
  const common=rows[0].mus.filter(k=>rows[1].mus.includes(k)),equal=common.length===rows[0].mus.length&&common.length===rows[1].mus.length;
  const box=ui.bubble(equal?'Да, по справочнику группы те же: '+words(common)+'.':common.length?'Частично. Общее: '+words(common)+'.':'По справочнику группы разные.');
  if(!equal)for(const r of rows)ui.line(box,r.name+' · '+words(r.mus));
 };

 /* ---------- «это рекорд?» ---------- */
 X.s15_recordAsk=(a,ctx,ui)=>{
  const id=a.record.exerciseId,kind=exerciseHistoryKind(id),main=kind==='weight'||kind==='assisted'?'weight':kind==='distance'?'distance':kind==='time'?'seconds':'reps';
  const past=exerciseHistoryEntries(id).flatMap(e=>e.sets.map(s=>({s,day:String(e.start).slice(0,10)})));
  for(const e of state.active?.exercises||[])if(e.id===id)for(const s of doneSets(e))past.push({s:copy(s),day:dayNow()});
  const val=(s,k)=>Number.isFinite(s?.[k])&&s[k]>0?s[k]:0,less=kind==='assisted';
  const cmp=(x,y)=>{const p=val(x,main),q=val(y,main);if(p!==q)return (less?q-p:p-q);return main==='reps'||main==='seconds'||main==='distance'?0:val(x,'reps')-val(y,'reps');};
  const now=a.record.sets.reduce((b,s)=>!b||cmp(s,b)>0?s:b,null),best=past.filter(x=>val(x.s,main)).reduce((b,x)=>!b||cmp(x.s,b.s)>0?x:b,null);
  ui.answer(a.record);
  if(!val(now,main))return;
  if(!best){ui.bubble('Сравнить не с чем: прошлых записей этого упражнения нет.');return;}
  const d=cmp(now,best.s),box=ui.bubble(d>0?'Да. До этого лучший подход был:':d===0?'Такой результат уже был, он и есть лучший:':'Нет. Лучший подход:');
  ui.line(box,shown(id,[best.s],ctx)+' · '+(best.day===dayNow()?'сегодня':dateLabel(best.day)));
 };

 /* ---------- время подхода и несколько действий ---------- */
 X.s15_when=(a,ctx,ui)=>{
  let time=a.time;
  if(!time){const d=new Date(String(localNow()).slice(0,19)+'Z');d.setTime(d.getTime()-a.minutes*60000);time=d.toISOString().slice(11,16);}
  X.s12_effort({text:'был в '+time},ctx,ui);
 };
 /* «закончил тренировку 10 минут назад» после записанной тренировки — её конец */
 X.s15_ended=(a,ctx,ui)=>{const d=new Date(String(localNow()).slice(0,19)+'Z');d.setTime(d.getTime()-a.minutes*60000);X.editTime({kind:'editTime',field:'end',time:d.toISOString().slice(11,16),minutes:null},ctx,ui);};
 /* «нет, уровень 6»: деление в последней строке заметки */
 X.s15_level=(a,ctx,ui)=>{
  const w=state.active,rows=String(w?.notes||'').split('\n'),i=rows.length-1,was=a.word+' '+a.from,at=rows[i].lastIndexOf(was);if(at<0){ui.bubble('Этой заметки уже нет.');return;}
  ui.remember();rows[i]=rows[i].slice(0,at)+a.word+' '+a.to+rows[i].slice(at+was.length);w.notes=rows.join('\n');ui.save();
  const box=ui.bubble('Исправлено в заметке');ui.line(box,rows[i]);ui.withUndo(box,'Отменить');
 };
 X.s15_both=(a,ctx,ui)=>{for(const x of a.list)ui.answer(x);};
})();
