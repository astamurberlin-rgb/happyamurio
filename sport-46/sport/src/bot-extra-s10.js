/* Чат бота Sport · ответы пачек S10 и S11 (21.12.2026, прогон 590 живых фраз по задаче Астамура). Разбор — bot/commands-s10.js
   и bot/commands-s11.js; сюда приходит действие, вызов — SportBotExtra[kind](action,ctx,ui) из src/bot-chat.js.
   Только читает записи и говорит, что в них есть: какая тренировка идёт и куда пишутся подходы, что сделано, сколько идёт,
   что дальше по программе, сколько поднято, сколько осталось отдыхать, итог дня, прошлая тренировка, что сегодня в расписании.
   Оценок и советов нет (правило Amurio: не оценивает человека). s11_say — короткий ответ на «спасибо», «привет», «пока»,
   «что ты умеешь». s11_startThen — «начни ноги, присед 60 на 10»: та же программа, что «начни ноги», потом тот же подход.
   Claude · 21.12.2026 */
(()=>{
 const X=window.SportBotExtra=window.SportBotExtra||{};
 const NONE='Тренировка сейчас не идёт.';
 const at=s=>String(s||'').slice(11,16);
 const num=n=>String(Math.round(n*10)/10).replace('.',',');
 const setsOf=e=>(e.sets||[]).filter(s=>s.done);
 const exWord=n=>n+' '+(n%10===1&&n%100!==11?'упражнение':n%10>=2&&n%10<=4&&(n%100<12||n%100>14)?'упражнения':'упражнений');
 function setText(id,s,ui){
  const pos=k=>Number.isFinite(s[k])&&s[k]>0,parts=[];
  if(pos('weight'))parts.push(num(s.weight)+' кг'+(pos('reps')?' × '+num(s.reps):''));else if(pos('reps'))parts.push(num(s.reps)+' раз');
  if(pos('distance'))parts.push(num(s.distance)+' м');
  if(pos('seconds'))parts.push(ui.clock(Math.round(s.seconds)));
  return parts.join(' · ')||'отмечен';
 }
 const activeSec=w=>{try{return typeof workoutActiveSeconds==='function'?workoutActiveSeconds(w):Math.max(0,(Date.parse(localNow())-Date.parse(w.start))/1000);}catch{return 0;}};
 const doneCount=w=>(w.exercises||[]).reduce((n,e)=>n+setsOf(e).length,0);
 const vol=w=>{try{return typeof volume==='function'?volume(w):0;}catch{return 0;}};
 const today=()=>state.workouts.filter(w=>!w.demo&&String(w.start).slice(0,10)===dayNow());
 let lastWhat=null;
 X.lastStatus=()=>lastWhat?{what:lastWhat}:null;
 X.statusDone=kind=>{lastWhat=kind==='history'||kind==='rest'?kind:null;};   // «а в подтягиваниях?» после истории, «сколько осталось» после «отдых 2 минуты» (22.12.2026)

 function exLines(box,w,ui,only){
  const list=(w.exercises||[]).filter(e=>(!only||e.id===only)&&setsOf(e).length);
  if(!list.length){ui.line(box,only?ui.nameOf(only)+' — подходов пока нет':'Отмеченных подходов пока нет');return;}
  for(const e of list.slice(0,8)){const d=setsOf(e);ui.line(box,(e.name||ui.nameOf(e.id))+' — '+ui.setsWord(d.length)+': '+d.slice(0,6).map(s=>setText(e.id,s,ui)).join(', ')+(d.length>6?'…':''));}
  if(list.length>8)ui.hint(box,'Ещё '+exWord(list.length-8)+' — на экране тренировки.');
 }
 const head=w=>'«'+w.title+'» · с '+at(w.start)+(typeof workoutIsPaused==='function'&&workoutIsPaused(w)?' · на паузе':'');

 X.s10_status=(a,ctx,ui)=>{
  const w=state.active,what=a.what;lastWhat=what;
  if(what==='today'){
   const list=typeof plannedOccurrences==='function'?plannedOccurrences(dayNow(),dayNow()).filter(o=>o.status!=='cancelled'&&o.status!=='canceled'):[];
   if(!list.length){ui.bubble(w?'Сегодня в расписании ничего нет. Идёт «'+w.title+'».':'Сегодня в расписании ничего нет.');return;}
   const box=ui.bubble('Сегодня по расписанию');for(const o of list.slice(0,5))ui.line(box,at(o.start)+' · '+o.title+(o.status==='done'?' · сделано':''));
   if(!w&&list[0].templateId)ui.hint(box,'Начать — скажи «начни '+list[0].title.toLowerCase()+'».');
   return;
  }
  if(what==='summary'||what==='last'){
   const list=what==='summary'?today():state.workouts.filter(x=>!x.demo&&(!a.exerciseId||(x.exercises||[]).some(e=>e.id===a.exerciseId))).sort((x,y)=>String(y.start).localeCompare(String(x.start))).slice(0,1);
   if(!list.length){ui.bubble(what==='summary'?(w?'Сегодня законченных тренировок нет. Идёт «'+w.title+'».':'Сегодня тренировок в журнале нет.'):'Прошлых тренировок в журнале нет.');return;}
   for(const x of list.slice(-3)){
    const n=doneCount(x),v=vol(x),box=ui.bubble((what==='last'?dateLabel(String(x.start).slice(0,10))+' · ':'')+'«'+x.title+'» · '+at(x.start)+'–'+at(x.end));
    ui.line(box,durationText(x.duration)+' · '+exWord((x.exercises||[]).filter(e=>setsOf(e).length).length)+' · '+ui.setsWord(n)+(v>0?' · '+num(v)+' кг всего':''));
    exLines(box,x,ui,a.exerciseId||null);
   }
   return;
  }
  if(!w){
   const last=state.workouts.filter(x=>!x.demo).sort((x,y)=>String(y.start).localeCompare(String(x.start)))[0];
   const box=ui.bubble(NONE);if(last)ui.line(box,'Последняя — «'+last.title+'», '+dateLabel(String(last.start).slice(0,10))+'.');
   ui.hint(box,'Начать — «начни …» с названием своей программы или «пустая тренировка».');return;
  }
  if(what==='workout'){
   const box=ui.bubble('Записываю в «'+w.title+'»');
   ui.line(box,'Идёт '+durationText(activeSec(w))+', с '+at(w.start)+(typeof workoutIsPaused==='function'&&workoutIsPaused(w)?' · на паузе':''));
   ui.line(box,'Сделано: '+exWord((w.exercises||[]).filter(e=>setsOf(e).length).length)+', '+ui.setsWord(doneCount(w)));return;
  }
  if(what==='time'){ui.bubble('Тренировка идёт '+durationText(activeSec(w))+', начата в '+at(w.start)+(typeof workoutIsPaused==='function'&&workoutIsPaused(w)?'. Сейчас на паузе.':'.'));return;}
  if(what==='done'){const box=ui.bubble(head(w));exLines(box,w,ui,a.exerciseId||null);if(!a.exerciseId)ui.hint(box,'Всего '+ui.setsWord(doneCount(w))+'.');return;}
  if(what==='volume'){
   const v=a.exerciseId?vol({exercises:(w.exercises||[]).filter(e=>e.id===a.exerciseId)}):vol(w);
   ui.bubble(v>0?(a.exerciseId?ui.nameOf(a.exerciseId)+': поднято ':'Поднято ')+num(v)+' кг'+(v>=1000?' ('+num(v/1000)+' т)':'')+' — вес × повторы по отмеченным подходам.':'С весом пока ничего не отмечено.');return;
  }
  const list=w.exercises||[],li=ctx.lastExerciseIndex??list.length-1;
  if(what==='current'){
   const e=list[li];if(!e){ui.bubble('В тренировке пока нет упражнений.');return;}
   const d=setsOf(e),open=(e.sets||[]).length-d.length,box=ui.bubble('Сейчас: '+(e.name||ui.nameOf(e.id)));
   ui.line(box,'Отмечено '+ui.setsWord(d.length)+(open>0?', впереди ещё '+open:''));return;
  }
  if(what==='next'){
   const left=list.map((e,i)=>({e,i,open:(e.sets||[]).filter(s=>!s.done).length})).filter(x=>x.open);
   if(!left.length){ui.bubble('Неотмеченных подходов в тренировке нет.');return;}
   const cur=left.find(x=>x.i===li),after=left.filter(x=>x.i>li),first=cur||after[0]||left[0];
   const box=ui.bubble((cur?'Дальше в этом упражнении: ':'Дальше: ')+(first.e.name||ui.nameOf(first.e.id))+' — '+ui.setsWord(first.open));
   const more=left.filter(x=>x!==first);
   if(more.length)ui.line(box,'Потом: '+more.slice(0,4).map(x=>(x.e.name||ui.nameOf(x.e.id))+' · '+ui.setsWord(x.open)).join(', ')+(more.length>4?'…':''));
   ui.hint(box,'Осталось '+exWord(left.length)+'.');return;
  }
  if(what==='rest'){
   const c=w.countdown;
   if(c&&c.kind==='rest'&&!c.finished&&typeof countdownRemaining==='function'){const r=Math.ceil(countdownRemaining(c));ui.bubble(r>0?'Перерыв: осталось '+ui.clock(r)+'.':'Перерыв закончился.');}
   else ui.bubble('Перерыв сейчас не идёт.');
   return;
  }
  ui.bubble(head(w));
 };

 X.s11_say=(a,ctx,ui)=>{lastWhat=null;ui.bubble(a.reply);};
 X.s11_startThen=(a,ctx,ui)=>{
  lastWhat=null;
  X.startProgram?.(a.start,ctx,ui);
  if(!state.active||!ui.answer)return;
  let next;try{next=window.HappySportBot.parse(a.rest,{...ui.context(),noCommands:true});}catch{next=null;}
  if(next&&next.kind==='record')ui.answer(next);
 };
})();
