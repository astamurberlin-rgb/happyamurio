/* Чат бота Sport · ответы пачки S12 (аудит 22.12.2026, «Опасное»). Разбор — bot/commands-s12.js.
   · s12_past — «вчера пробежал 5 км за 30 минут»: готовая запись журнала в названный день, как «Добавить тренировку»
     (state.workouts), с датой в ответе и «Отменить». Время не названо — 12:00 и подсказка, как поправить; идущая тренировка не трогается;
   · s12_effort — «запас два повтора», «RPE 9»: строка в заметку идущей тренировки, подход не меняется;
   · settingsNote — показания тренажёра и стиль плавания («скорость 6, наклон 5», «кроль»): туда же (bot/commands-s14.js).
   Claude · 22.12.2026 */
(()=>{
 const X=window.SportBotExtra=window.SportBotExtra||{};
 const KEYS=['weight','reps','seconds','distance'];
 const pad=n=>String(n).padStart(2,'0');
 const plus=(iso,sec)=>{const d=new Date(iso+'Z');d.setTime(d.getTime()+sec*1000);return d.toISOString().slice(0,19);};
 function dayOf(a){
  const t=dayNow(),back=n=>plusDays(t,-n);
  if(a.relative)return back(a.relative==='beforeyesterday'?2:1);
  if(a.weekday)for(let i=1;i<=7;i++){const d=back(i);if(new Date(d+'T12:00:00Z').getUTCDay()===a.weekday%7)return d;}
  if(a.day){const d=t.slice(0,5)+a.day,x=d>t?(+t.slice(0,4)-1)+'-'+a.day:d;return new Date(x+'T12:00:00Z').toISOString().slice(0,10)===x?x:null;}
  return null;
 }
 const same=(x,y)=>x.id===y.id&&x.sets.length===y.sets.length&&x.sets.every((s,i)=>KEYS.every(k=>(s[k]||0)===(y.sets[i][k]||0)));
 /* запись прошлого дня, о которой речь: следующая фраза о другом её забывает */
 let talk=null;X.pastTalk=()=>talk&&state.workouts.some(w=>w.id===talk.id)?talk:null;X.pastTimed=()=>{if(talk)talk.guess=false;};
 {const done=X.statusDone;X.statusDone=kind=>{done?.(kind);if(!['editTime','s12_pastFix','s12_past'].includes(kind))talk=null;};}
 X.s12_past=(a,ctx,ui)=>{
  const day=dayOf(a);if(!day){ui.bubble('Такой даты нет.');return;}
  const list=[];
  for(let r=a.record;r;r=r.next){
   let e=list.find(x=>x.id===r.exerciseId);
   if(!e){e={id:r.exerciseId,name:ui.nameOf(r.exerciseId),phase:'main',notes:'',sets:[]};if(typeof prepareWorkoutExercise==='function')prepareWorkoutExercise(e,true);list.push(e);}
   for(const s of r.sets){const set={type:s.type||'main',done:true};for(const k of KEYS)if(k in s)set[k]=s[k]==null?0:s[k];e.sets.push(set);}
  }
  const label=dateLabel(day),said=a.relative==='yesterday'?'Вчера':a.relative==='beforeyesterday'?'Позавчера':'';
  const there=state.workouts.filter(w=>!w.demo&&String(w.start).slice(0,10)===day);
  const twin=there.find(w=>list.every(e=>(w.exercises||[]).some(x=>same({id:x.id,sets:(x.sets||[]).filter(s=>s.done)},e))));
  const write=()=>{
   const sec=list.reduce((n,e)=>n+e.sets.reduce((m,s)=>m+(s.seconds>0?s.seconds:0),0),0);
   let start=day+'T'+(a.time||'12:00')+':00',end=plus(start,sec);
   if(!a.time){const over=there.filter(w=>w.start<=end&&w.end>=start).sort((x,y)=>String(y.end).localeCompare(String(x.end)))[0];if(over&&String(over.end).slice(0,10)===day){const s=String(over.end).slice(0,19),e=plus(s,sec);if(e.slice(0,10)===day){start=s;end=e;}}}
   if(end>localNow()){ui.bubble(end.slice(11,16)+' '+label+' ещё не наступило. Назови время ещё раз.');return;}
   const one=list.length===1&&!list[0].sets.some(s=>s.weight>0)&&list[0].sets.some(s=>s.distance>0||s.seconds>0);
   const rows=settingRows(chain(a.record),list,ui);
   const w={id:'manual-'+Date.now(),kind:one?'cardio':'gym',source:'Моя запись',exercises:list,demo:false,warnings:[],title:one?list[0].name:'Тренировка',icon:null,start,end,notes:[...rows.map(x=>x.row),...(a.record.effort?[note(list.at(-1),a.record.effort,ui)]:[])].join('\n'),duration:0,timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone};
   w.duration=workoutActiveSeconds(w,start,end);state.workouts.push(w);ui.save();X.lastRecord?.(w.id);talk={id:w.id,guess:!a.time};
   const box=ui.bubble('Записано: '+(said?said.toLowerCase()+', ':'')+label);
   for(let r=a.record;r;r=r.next)ui.line(box,window.HappySportBot.confirmLine(r,ctx,r.sets));
   if(a.record.pace)ui.hint(box,'Посчитано по темпу '+a.record.pace+' на километр.');
   if(a.record.effort)ui.hint(box,'В заметке: '+a.record.effort);
   if(rows.length)ui.hint(box,'В заметке: '+heard(rows));
   if(a.record.later?.length)ui.bubble('Не записано: '+a.record.later.map(x=>'«'+x.said+'»').join(', ')+'. Назови упражнение точнее.');
   ui.hint(box,a.time?start.slice(11,16)+'–'+end.slice(11,16):'Время не названо, стоит '+start.slice(11,16)+'. Поправить: «начал в 19:00».');
   ui.undoWith(box,'Отменить',()=>{state.workouts=state.workouts.filter(x=>x.id!==w.id);ui.save();});
   let last=a.record;while(last.next)last=last.next;const q=last.ask;
   if(q&&!q.values)ui.answer({kind:'ask',question:q.question,values:(q.buttons||[]).slice(0,3),pending:{...(q.pending||{}),field:q.field,target:'last',pastId:w.id,pastActive:{exercises:[JSON.parse(JSON.stringify(list.at(-1)))]}}});
  };
  if(twin){const q=ui.bubble('Такая запись уже есть: '+twin.title+' · '+label+', '+String(twin.start).slice(11,16)+'. Записать ещё одну?');
   ui.choices(q,[['Записать ещё одну',1],['Не надо',0]],(v,l)=>{ui.next();ui.lockChoices();ui.bubble(l,true);if(v)write();else ui.bubble('В журнале всё как было.');});return;}
  write();
 };
 /* ответ на «Сколько раз?» и «Помнишь точнее?» о только что записанном прошлом дне */
 X.s12_pastFix=(a,ctx,ui)=>{
  const w=state.workouts.find(x=>x.id===a.workoutId),e=w?.exercises.at(-1),s=e?.sets.at(-1);if(!s){ui.bubble('Этой записи уже нет.');return;}
  const was=JSON.stringify(w);for(const k of KEYS)if(a.changes[k]!=null)s[k]=a.changes[k];
  if(a.changes.seconds!=null){w.end=plus(w.start,w.exercises.reduce((n,x)=>n+x.sets.reduce((m,y)=>m+(y.seconds>0?y.seconds:0),0),0));w.duration=workoutActiveSeconds(w,w.start,w.end);}
  w.correctedAt=new Date().toISOString();ui.save();
  const box=ui.bubble('Исправлено: '+dateLabel(String(w.start).slice(0,10)));const v={type:s.type};for(const k of KEYS)v[k]=s[k]>0?s[k]:null;ui.line(box,window.HappySportBot.confirmLine({kind:'record',exerciseId:e.id,sets:[v]},ctx,[v]));
  ui.undoWith(box,'Отменить',()=>{const i=state.workouts.findIndex(x=>x.id===w.id);if(i>=0)state.workouts[i]=JSON.parse(was);ui.save();});
 };
 /* «Жим лёжа 80 × 8: запас 2 повтора» */
 function note(e,text,ui){
  const s=[...(e?.sets||[])].reverse().find(x=>x.done);if(!s)return text;
  const f=n=>String(Math.round(n*100)/100).replace('.',','),v=s.weight>0?f(s.weight)+(s.reps>0?' × '+f(s.reps):' кг'):s.reps>0?f(s.reps)+' раз':s.distance>0?(s.distance<1000?f(s.distance)+' м':f(s.distance/1000)+' км'):s.seconds>0?ui.clock(Math.round(s.seconds)):'';
  return (e.name||ui.nameOf(e.id))+(v?' '+v:'')+': '+text;
 }
 /* «Беговая дорожка 20:00: скорость 6, наклон 5»; подходов несколько — только название */
 const chain=r=>{const l=[];for(let x=r;x;x=x.next)if(x.kind==='record')l.push([x,x.sets]);return l;};
 const settingRows=(lines,list,ui)=>lines.filter(([a])=>a.settings).map(([a,sets])=>{const e=[...list].reverse().find(x=>x.id===a.exerciseId);return {text:a.settings,row:sets.length>1?(e?.name||ui.nameOf(a.exerciseId))+': '+a.settings:note(e||{id:a.exerciseId},a.settings,ui)};});
 const heard=rows=>rows.length>1?rows.map(x=>x.row).join('; '):rows[0].text;
 X.settingsNote=(lines,box,ui)=>{
  const w=state.active,rows=w?settingRows(lines,w.exercises,ui):[];if(!rows.length)return;
  w.notes=(w.notes?w.notes+'\n':'')+rows.map(x=>x.row).join('\n');ui.save();ui.hint(box,'В заметке тренировки: '+heard(rows));
 };
 function add(text,ui){
  const w=state.active,e=w?.exercises[ui.context().lastExerciseIndex]||w?.exercises.at(-1);if(!e)return null;
  const row=note(e,text,ui);w.notes=(w.notes?w.notes+'\n':'')+row;ui.save();return row;
 }
 // вместе с подходом: «Отменить» под записью возвращает и заметку (тот же снимок тренировки)
 X.effortNote=(text,box,ui)=>{const row=add(text,ui);if(row)ui.hint(box,'В заметке тренировки: '+text);};
 X.s12_effort=(a,ctx,ui)=>{
  if(!state.active){ui.bubble('Тренировка не идёт. Сначала подход, например «жим 80 на 8».');return;}
  ui.remember();const row=add(a.text,ui);if(!row){ui.bubble('К какому подходу? Сначала назови его, например «жим 80 на 8».');return;}
  const box=ui.bubble('Записано в заметку');ui.line(box,row);ui.withUndo(box,'Отменить');
 };
})();
