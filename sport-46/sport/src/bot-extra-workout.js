/* Умения бота Sport, часть Б (задание 2, решение Астамура 19.12.2026): завершить тренировку, сохранить как программу,
   начать свою программу, пауза / продолжить, поправить время. Разбор фраз — часть А; сюда приходит готовое действие.
   Вызов — из answer() в src/bot-chat.js: window.SportBotExtra[action.kind](action, ctx, ui).
   Решения:
   · Всё идёт путём руки. Где рука заполняет форму (завершение, время, сохранение программы), бот открывает ту же форму,
     ставит значения и отправляет её — все проверки и слои сохранения остаются прежними; сообщение внизу экрана гасим,
     ответ и «Отменить» — в облачке.
   · Завершение: рука умеет вернуть («Вернуть» в сообщении после «Завершить») — у бота «Отменить» делает то же самое.
   · Сохранить как программу для уже завершённой тренировки: у руки такая кнопка есть только в идущей, поэтому
     завершённая на время сохранения подставляется как идущая и сразу убирается (см. отчёт).
   · Время без даты — дата начала той тренировки. Будущее или конец раньше начала — вопрос, без записи.
   · Пауза: «Отменить» убирает эту паузу, будто её не было; у «продолжаем» — возвращает паузу.
   Claude · 19.12.2026 */
(()=>{
 const X=window.SportBotExtra=window.SportBotExtra||{};
 const pad=n=>String(n).padStart(2,'0'),ms=s=>Date.parse(s),at=s=>String(s||'').slice(11,16);
 const stamp=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+'T'+pad(d.getHours())+':'+pad(d.getMinutes())+':'+pad(d.getSeconds());
 const addSec=(s,n)=>stamp(new Date(ms(s)+n*1000));
 const hhmm=s=>{const m=/^(\d{1,2}):(\d{2})$/.exec(String(s||''));return m&&+m[1]<24&&+m[2]<60?pad(m[1])+':'+m[2]:null;};
 const doneSets=w=>(w.exercises||[]).reduce((n,e)=>n+(e.sets||[]).filter(s=>s.done).length,0);
 const exWord=n=>n+' '+(n%10===1&&n%100!==11?'упражнение':n%10>=2&&n%10<=4&&(n%100<12||n%100>14)?'упражнения':'упражнений');
 const quiet=()=>{const t=document.querySelector('#toast-root');if(t)t.innerHTML='';};
 const picked=(ui,fn)=>(v,label)=>{ui.next();ui.lockChoices();ui.bubble(label,true);fn(v);};
 const NONE='Тренировка не идёт.';
 let lastDoneId=null,lastDoneAt=0;
 X.lastRecord=id=>{lastDoneId=id;lastDoneAt=Date.now();};   // запись, о которой только что шла речь: «начал в 7 утра» — про неё
 function lastDone(){const list=state.workouts.filter(w=>!w.demo);return list.find(w=>w.id===lastDoneId)||list.sort((a,b)=>String(b.start).localeCompare(String(a.start)))[0]||null;}

 /* ---------- завершить ---------- */
 X.finish=(action,ctx,ui)=>{
  const w=state.active;if(!w){ui.bubble('Тренировка не идёт — завершать нечего.');return;}
  const box=ui.bubble('Завершить тренировку?');
  ui.hint(box,'В журнал попадут отмеченные подходы: '+doneSets(w)+'.');
  ui.choices(box,[['Завершить',1],['Нет',0]],picked(ui,v=>{if(v)finishNow(ui);else ui.bubble('Тренировка идёт дальше.');}));
 };
 function finishNow(ui){
  const before=state.active&&clone(state.active);if(!before){ui.bubble(NONE);return;}
  showWorkoutForm('finish');   // та же кнопка «Завершить»: форма собирается и отправляется сама (workout-interactions.js)
  if(state.active){
   const why=document.getElementById('form-error')?.textContent.trim();closeSheet();
   const b=ui.bubble('Не получилось завершить тренировку');if(why)ui.line(b,why);ui.hint(b,'Проверь начало: скажи, например, «начал в 19:00».');return;
  }
  quiet();X.lastRecord(before.id);
  const w=state.workouts.find(x=>x.id===before.id),box=ui.bubble('Тренировка завершена');
  /* записал после занятия (проба 12 бесед, 22.12.2026): тренировку начал бот, и она шла меньше 5 минут — это время разговора,
     а не занятия. Есть названное время подходов («6,2 км за 1:15») — начало сдвигается назад на него; нет — подсказка, как поправить. */
  let told=null;
  if(w&&before.botStarted&&(w.duration||0)<300){
   const sec=(w.exercises||[]).reduce((n,e)=>n+(e.sets||[]).filter(s=>s.done).reduce((m,s)=>m+(s.seconds>0?s.seconds:0),0),0);
   if(sec>=60){const p=n=>String(n).padStart(2,'0'),d=new Date(Date.parse(w.end)-sec*1000);
    w.start=d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'T'+p(d.getHours())+':'+p(d.getMinutes())+':'+p(d.getSeconds());
    w.duration=typeof workoutActiveSeconds==='function'?workoutActiveSeconds(w,w.start,w.end):sec;persist();told='Время — по записанному: '+durationText(w.duration)+'. Поправить — скажи, например, «начал в 10:00».';}
   else told='Время — по часам разговора. Если занимался раньше, скажи, например, «начал в 19:00».';
  }
  if(w){delete w.botStarted;ui.line(box,durationText(w.duration)+' · '+ui.setsWord(doneSets(w)));if(told)ui.hint(box,told);}
  ui.button(box,'Сохранить как программу',function(){this.disabled=true;saveProgram(ui,before.id);});
  // то же, что «Вернуть» в сообщении после «Завершить»: запись убирается, тренировка идёт дальше
  ui.button(box,'Отменить',function(){
   const can=!state.active&&state.workouts.some(x=>x.id===before.id);
   if(can){state.workouts=state.workouts.filter(x=>x.id!==before.id);state.active=before;persist();goto('active');}
   box.querySelector('.sc-options')?.remove();ui.line(box,can?'Отменено':'Отменить уже не получится');
  });
 }

 /* ---------- сохранить как программу ---------- */
 X.saveProgram=(action,ctx,ui)=>saveProgram(ui,null);
 function saveProgram(ui,fromId){
  const src=fromId?state.workouts.find(w=>w.id===fromId):state.active||lastDone();
  if(!src){ui.bubble(fromId?'Этой тренировки уже нет в журнале.':'Сохранять пока нечего: тренировок нет.');return;}
  if(!src.exercises?.length){ui.bubble('В тренировке нет упражнений — в программу сохранять нечего.');return;}
  const fake=src!==state.active,keep=state.active,had=new Set(templates().map(t=>t.id)),was=view;let ok=false;
  try{
   if(fake)state.active={...clone(src),end:''};   // у руки «Сохранить в «Мои тренировки»» есть только в идущей тренировке
   editTemplate(null,true);
   const form=document.getElementById('template-form');
   if(form){
    const title=form.elements.title;if(title&&!String(title.value).trim())title.value=src.title||'Моя тренировка';
    const btn=[...form.querySelectorAll('[type=submit]')].find(b=>/^Сохранить/.test(b.textContent.trim()));
    if(btn)form.requestSubmit(btn);else form.requestSubmit();
    ok=!form.isConnected;
   }
  }catch(e){ok=false;}
  finally{if(fake)state.active=keep;if(document.getElementById('template-form'))closeSheet();}
  quiet();if(fake)persist();
  if(view!==was)goto(was);else render();   // форма уводит на главную — возвращаем экран, который был под чатом
  const made=templates().find(t=>!had.has(t.id));
  if(!ok||!made){ui.bubble('Не получилось сохранить программу.');return;}
  const box=ui.bubble('Сохранено в «Мои тренировки»');ui.line(box,made.title+' · '+exWord((made.items||[]).length));
  if(fake)ui.hint(box,'Из завершённой тренировки · '+dateLabel(src.start.slice(0,10)));
  if(typeof deleteOwnTemplate==='function')ui.undoWith(box,'Отменить',()=>{deleteOwnTemplate(made.id);ui.save();});
 }

 /* ---------- начать свою программу ---------- */
 function busy(ui){const b=ui.bubble('Сейчас идёт тренировка «'+(state.active.title||'Тренировка')+'». Вторую не запускаю.');ui.hint(b,'Завершить её — скажи «закончи тренировку».');}
 function ownPrograms(){const o=state.homeOrder||[],r=id=>{const k=o.indexOf(id);return k<0?1e6:k;};
  return templates().filter(t=>!t.recommended).map((t,k)=>[t,k]).sort((a,b)=>r(a[0].id)-r(b[0].id)||a[1]-b[1]).map(x=>x[0]);}
 function offer(ui,box,list){ui.choices(box,list.map(t=>[t.title,t.id]),picked(ui,id=>runProgram(ui,id)));}
 function runProgram(ui,id){
  if(state.active){busy(ui);return;}
  const t=templates().find(x=>x.id===id);
  if(!t){ui.bubble('Этой программы уже нет в «Мои тренировки».');return;}
  if((t.items||[]).some(i=>!exercise(i[0]))){ui.bubble('В программе «'+t.title+'» есть упражнение, которого нет в справочнике. Тренировка не начата.');return;}
  ui.remember();startWorkout(id);quiet();
  if(!state.active){ui.bubble('Не получилось начать тренировку.');return;}
  if(!state.active.templateId){state.active.templateId=id;persist();}   // как старт из карточки программы
  const box=ui.bubble('Начата тренировка «'+t.title+'»');
  for(const e of state.active.exercises)ui.line(box,e.name+' · '+ui.setsWord(e.sets.length));
  ui.hint(box,'Говори подходы, например «60 на 10».');
  ui.withUndo(box,'Отменить');
 }
 X.startProgram=(action,ctx,ui)=>{
  if(state.active){busy(ui);return;}
  const tpl=id=>templates().find(t=>t.id===id);
  if(action.templateId&&tpl(action.templateId)){runProgram(ui,action.templateId);return;}
  const opts=(action.options||[]).map(tpl).filter(Boolean).slice(0,6);
  if(opts.length===1){runProgram(ui,opts[0].id);return;}
  if(opts.length){offer(ui,ui.bubble('Какую тренировку начать?'),opts);return;}
  const own=ownPrograms().slice(0,4),box=ui.bubble(action.query?'Не нашлось программы «'+action.query+'»':'Какую тренировку начать?');
  if(own.length)offer(ui,box,own);else ui.hint(box,'Своих программ пока нет. Собрать — «Новая» в «Мои тренировки» на главной.');
 };

 /* ---------- пауза / продолжить ---------- */
 X.pause=(action,ctx,ui)=>{
  const w=state.active;if(!w){ui.bubble(NONE);return;}
  if(workoutIsPaused(w)){const b=ui.bubble('Тренировка уже на паузе');ui.hint(b,'Продолжить — скажи «продолжаем».');return;}
  toggleWorkoutPause(w);const id=w.id,start=w.pauses.at(-1).start;ui.save();
  const box=ui.bubble('Пауза');ui.line(box,'Время тренировки '+durationText(workoutActiveSeconds(w)));ui.hint(box,'Продолжить — скажи «продолжаем».');
  ui.undoWith(box,'Отменить',()=>{const x=state.active;if(!x||x.id!==id)return;const i=(x.pauses||[]).findIndex(p=>p.start===start);if(i>=0){x.pauses.splice(i,1);ui.save();}});
 };
 X.resume=(action,ctx,ui)=>{
  const w=state.active;if(!w){ui.bubble(NONE);return;}
  if(!workoutIsPaused(w)){ui.bubble('Тренировка не на паузе, время идёт.');return;}
  toggleWorkoutPause(w);const id=w.id,p=w.pauses.at(-1),start=p.start,end=p.end;ui.save();
  const box=ui.bubble('Продолжаем');ui.line(box,'Время тренировки '+durationText(workoutActiveSeconds(w)));
  ui.undoWith(box,'Отменить',()=>{const x=state.active,q=x?.pauses?.at(-1);if(!x||x.id!==id||!q||q.start!==start||q.end!==end)return;q.end=null;ui.save();});
 };

 /* ---------- время ---------- */
 // та же форма, что «Время начала» в тренировке и «Изменить время» в записи: ставим значения и отправляем
 function viaForm(mode,id,values){
  showWorkoutForm(mode,id);
  const form=document.getElementById('workout-form');
  if(!form||Object.keys(values).some(k=>!form.elements[k])){closeSheet();return 'Форма времени не открылась.';}
  for(const k in values)form.elements[k].value=values[k];
  form.requestSubmit();
  if(form.isConnected){const why=document.getElementById('form-error')?.textContent.trim();closeSheet();return why||'Форма не приняла это время.';}
  quiet();return '';
 }
 function fail(ui,why){const b=ui.bubble('Не получилось изменить время');ui.hint(b,why);}
 function writeDone(ui,id,start,end,field){
  const w=state.workouts.find(x=>x.id===id);if(!w){ui.bubble('Этой тренировки уже нет в журнале.');return;}
  const before=clone({start:w.start,end:w.end,duration:w.duration,source:w.source||'',warnings:w.warnings||[],title:w.title,icon:w.icon??null,notes:w.notes||''});
  const why=viaForm('edit',id,{start,end});if(why){fail(ui,why);return;}
  const now=state.workouts.find(x=>x.id===id)||w;
  const box=ui.bubble(field==='start'?'Начало '+at(now.start):field==='end'?'Конец '+at(now.end):'Длительность '+durationText(now.duration));
  ui.line(box,now.title+' · '+dateLabel(now.start.slice(0,10))+', '+at(now.start)+'–'+at(now.end));
  ui.hint(box,'Было '+(field==='start'?at(before.start):field==='end'?at(before.end):durationText(before.duration)));
  ui.undoWith(box,'Отменить',()=>{const x=state.workouts.find(y=>y.id===id);if(!x)return;Object.assign(x,before);ui.save();});
 }
 X.editTime=(action,ctx,ui)=>{
  const f=action.field,t=hhmm(action.time),now=()=>ms(localNow());
  const past=!action.workoutId&&X.pastTalk?.();if(past)action={...action,workoutId:past.id};   // только что записан прошлый день — «начал в 19:00» о нём, а не об идущей тренировке
  // время там поставил бот: названное начало или конец сдвигает запись целиком, длительность та же
  if(past?.guess&&t&&f!=='duration'){
   const w=state.workouts.find(x=>x.id===past.id),day=w.start.slice(0,10),len=Math.max(0,Math.round((ms(w.end)-ms(w.start))/1000)),named=day+'T'+t+':00';
   const start=f==='start'?named:addSec(named,-len),end=f==='start'?addSec(named,len):named;
   if(ms(end)>now()){ui.bubble(at(end)+' ещё не наступило. Назови время ещё раз.');return;}
   X.pastTimed?.();writeDone(ui,w.id,start,end,f);return;
  }
  if(state.active&&!action.workoutId){
   const w=state.active;
   if(f!=='start'){const b=ui.bubble('Тренировка ещё идёт — у неё меняется только начало.');ui.hint(b,'Например: «начал в 19:00».');return;}
   if(!t){ui.bubble('Во сколько началась тренировка? Например: «начал в 19:00».');return;}
   const start=w.start.slice(0,10)+'T'+t+':00';
   if(ms(start)>now()){ui.bubble(t+' ещё не наступило. Во сколько началась тренировка?');return;}
   const id=w.id,before={start:w.start,title:w.title,icon:w.icon??null};
   const why=viaForm('active',undefined,{start});if(why){fail(ui,why);return;}
   const box=ui.bubble('Начало '+t);ui.line(box,'Время тренировки '+durationText(workoutActiveSeconds(state.active)));ui.hint(box,'Было '+at(before.start));
   ui.undoWith(box,'Отменить',()=>{if(state.active?.id!==id)return;Object.assign(state.active,before);ui.save();});
   return;
  }
  const w=action.workoutId?state.workouts.find(x=>x.id===action.workoutId):lastDone();if(!w){ui.bubble('Тренировок пока нет — время менять не у чего.');return;}
  // «в семь утра начал», а последняя запись — не сегодняшняя и не та, о которой говорили: спросить, а не менять её (аудит 22.12.2026)
  if(!action.workoutId&&w.start.slice(0,10)!==localNow().slice(0,10)&&!(w.id===lastDoneId&&Date.now()-lastDoneAt<36e5)){
   const list=state.workouts.filter(x=>!x.demo).sort((a,b)=>String(b.start).localeCompare(String(a.start))).slice(0,3);
   const q=ui.bubble('Сейчас тренировка не идёт. О какой речь?');
   ui.choices(q,[...list.map(x=>[x.title+' · '+dateLabel(x.start.slice(0,10))+', '+at(x.start)+'–'+at(x.end),x.id]),['Ни о какой из них',0]],picked(ui,id=>{
    if(!id){const b=ui.bubble('Время осталось прежним.');ui.hint(b,'Начать новую — скажи «пустая тренировка» или сразу подход.');return;}
    X.editTime({...action,workoutId:id},ui.context(),ui);}));
   return;
  }
  const day=w.start.slice(0,10);let start=w.start,end=w.end;
  if(f==='duration'){
   const sec=Math.round((Number(action.minutes)||0)*60);
   if(!(sec>0)){ui.bubble('Сколько длилась тренировка? Например: «тренировка была час десять».');return;}
   end=addSec(start,sec);   // паузы в длительность не входят — добираем конец, пока не выйдет названное время
   for(let i=0;i<6;i++){const d=workoutActiveSeconds(w,start,end);if(d>=sec)break;end=addSec(end,sec-d);}
   if(ms(end)>now()){ui.bubble('Так конец выходит на '+at(end)+', а это ещё не наступило. Сколько длилась тренировка?');return;}
  }else{
   if(!t){ui.bubble(f==='start'?'Во сколько началась тренировка? Например: «начал в 19:00».':'Во сколько закончилась тренировка? Например: «закончил в 21:30».');return;}
   if(f==='start'){
    start=day+'T'+t+':00';
    if(ms(start)>now()){ui.bubble(t+' ещё не наступило. Во сколько началась тренировка?');return;}
    if(ms(start)>ms(end)){ui.bubble('Начало '+t+' выходит позже конца '+at(end)+'. Во сколько началась тренировка?');return;}
   }else{
    end=day+'T'+t+':00';
    if(ms(end)<ms(start)){
     const next=addSec(end,86400),text='Конец '+t+' выходит раньше начала '+at(start)+'.';
     if(ms(next)>now()){ui.bubble(text+' Во сколько закончилась тренировка?');return;}
     const q=ui.bubble(text+' Это уже следующий день?');
     ui.choices(q,[['Да, следующий день',1],['Нет',0]],picked(ui,v=>{if(!v){ui.bubble('Время осталось прежним.');return;}
      if(ms(next)>now()){ui.bubble(t+' ещё не наступило. Время осталось прежним.');return;}writeDone(ui,w.id,start,next,'end');}));
     return;
    }
    if(ms(end)>now()){ui.bubble(t+' ещё не наступило. Во сколько закончилась тренировка?');return;}
   }
  }
  writeDone(ui,w.id,start,end,f);
 };
})();
