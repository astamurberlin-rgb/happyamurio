/* Чат бота Sport · умения пачки S3 (решение Астамура 19.12.2026). Разбор фраз — bot/commands-s3.js; сюда приходит
   готовое действие, вызывает его answer() в src/bot-chat.js: SportBotExtra[action.kind](action,ctx,ui).
   Всё делается путём руки:
   · s3_startSport     — startActivity(id), как карточка вида спорта в Каталоге.
   · s3_startScheduled — plannedOccurrences / resolveOccurrence, старт программы занятия startWorkout(id) и отметка
                         занятия в идущей тренировке (occurrenceId — поле, по которому расписание узнаёт своё занятие).
   · s3_repeat         — нажатие той же кнопки «Повторить тренировку» (data-action="repeat-workout").
   · s3_unfinish, s3_restore — нажатие кнопки в сообщении внизу экрана, пока оно есть; ушло — честный ответ.
   · s3_workoutNote    — то же поле, что «Заметка о тренировке» (state.active.notes); s3_exerciseNote — workoutFlowSaveNote.
   · s3_addPast        — форма «Добавить тренировку» (showWorkoutForm('past')): значения ставятся, форма отправляется.
   · s3_variant        — вариант семейства из справочника: pickExercise (добавить) или replaceWorkoutExercise (сменить).
   · s3_reorder        — та же запись порядка, что после перетаскивания (вместе с номерами у перерыва и таймера).
   · s3_instructions   — openExerciseContext(id,'instructions'), как ⋯ → «Инструкции».
   · s3_createProgram  — форма «Новая тренировка» (editTemplate, templateItemRow, «Сохранить»).
   · s3_programAdd, s3_planSets — wfPlanEdit, как правка в листе программы; отмена — прежняя программа (storeSportTemplate).
   · s3_counter        — changeSportFood (кнопки «＋» и «−»), нажатия за день — SportTaps.show.
   Снимок «тренировки не было» кладётся в отмену чата только после удачного старта, чтобы в ней не оставалось лишнего.
   — Claude · 19.12.2026 */
(()=>{
 const X=window.SportBotExtra=window.SportBotExtra||{};
 const copy=x=>x==null?x:JSON.parse(JSON.stringify(x));
 const low=s=>String(s||'').toLowerCase().replaceAll('ё','е');
 const words=s=>low(s).split(/[^а-яa-z0-9]+/).filter(Boolean);
 const KEYS=['weight','reps','seconds','distance'];
 const NONE='Тренировка не идёт.';
 const quiet=()=>{const t=document.querySelector('#toast-root');if(t)t.innerHTML='';};
 const picked=(ui,fn)=>(v,label)=>{ui.next();ui.lockChoices();ui.bubble(label,true);fn(v);};
 const exWord=n=>n+' '+(n%10===1&&n%100!==11?'упражнение':n%10>=2&&n%10<=4&&(n%100<12||n%100>14)?'упражнения':'упражнений');
 const tpl=id=>templates().find(t=>t.id===id);
 const shift=(day,n)=>{const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
 const short=t=>{t=String(t||'').trim().replace(/\s+/g,' ');return t.length>80?t.slice(0,80).trim()+'…':t;};
 function alike(a,b){
  if(a===b)return true;
  if(a.length<3||b.length<3)return false;
  let p=0;while(p<a.length&&p<b.length&&a[p]===b[p])p++;
  return p>=3&&p>=Math.min(a.length,b.length)-1;
 }
 const fits=(query,title)=>{const q=words(query).filter(w=>w.length>1),t=words(title);return q.length>0&&q.every(w=>t.some(x=>alike(w,x)));};
 /* то же нажатие, что рукой: кнопка с data-action проходит через все обработчики приложения */
 function press(action,data){const b=document.createElement('button');b.type='button';b.hidden=true;b.dataset.action=action;for(const k in data||{})b.dataset[k]=data[k];document.body.append(b);b.click();b.remove();}
 function busy(ui){const b=ui.bubble('Сейчас идёт тренировка «'+(state.active.title||'Тренировка')+'». Вторую не запускаю.');ui.hint(b,'Завершить её — скажи «закончи тренировку».');}
 function rememberStart(ui){const w=state.active;state.active=null;ui.remember();state.active=w;}
 function started(ui,note){
  const w=state.active,box=ui.bubble('Начата тренировка «'+(w.title||'Тренировка')+'»');
  if(note)ui.line(box,note);
  for(const e of w.exercises.slice(0,12))ui.line(box,e.name+' · '+ui.setsWord(e.sets.length));
  ui.hint(box,w.exercises.length?'Говори подходы, например «60 на 10».':'Закончить — «закончи тренировку».');
  ui.withUndo(box,'Отменить');
 }
 const lastIn=id=>{const l=state.active?.exercises||[];for(let i=l.length-1;i>=0;i--)if(l[i].id===id)return i;return -1;};
 const hand=(ui,what,where)=>ui.bubble(what+' пока можно только руками: '+where+'.');
 const notIn=(ui,id)=>ui.bubble('«'+ui.nameOf(id)+'» в этой тренировке нет.');

 /* ---------- начать по виду спорта ---------- */
 X.s3_startSport=(a,ctx,ui)=>{
  if(state.active){busy(ui);return;}
  const list=SEED.activities||[];let hit=list.filter(x=>fits(a.query,x.name_ru));
  const n=words(a.query).filter(w=>w.length>1).length,exact=hit.filter(x=>words(x.name_ru).length===n);if(exact.length)hit=exact;
  if(!hit.length){const b=ui.bubble('Вида спорта «'+(a.query||'')+'» в Каталоге нет.');ui.hint(b,'Тренировку с упражнениями начни так: «начни тренировку: жим, присед».');return;}
  if(hit.length===1){runSport(ui,hit[0].id);return;}
  ui.choices(ui.bubble('Какой вид спорта?'),hit.slice(0,6).map(x=>[x.name_ru,x.id]),picked(ui,id=>runSport(ui,id)));
 };
 function runSport(ui,id){
  if(state.active){busy(ui);return;}
  if(typeof startActivity!=='function'){ui.bubble('Начать тренировку по виду спорта пока можно только руками: Каталог → «Виды спорта».');return;}
  startActivity(id);quiet();
  if(!state.active){if(document.getElementById('overlay'))ui.close();else ui.bubble('Не получилось начать тренировку.');return;}
  rememberStart(ui);started(ui,'');
 }

 /* ---------- начать занятие из расписания ---------- */
 X.s3_startScheduled=(a,ctx,ui)=>{
  if(state.active){busy(ui);return;}
  if(typeof plannedOccurrences!=='function'||typeof resolveOccurrence!=='function'){ui.bubble('Начать занятие из расписания пока можно только руками: кнопка «Начать тренировку» в листе занятия.');return;}
  const today=dayNow(),tomorrow=a.relative==='tomorrow',day=tomorrow?shift(today,1):today,label=tomorrow?'завтра':'сегодня';
  const list=plannedOccurrences(day,shift(day,1)).filter(o=>String(o.start).slice(0,10)===day&&o.status==='planned'&&!o.workoutId);
  if(!list.length){const b=ui.bubble('На '+label+' в расписании занятий нет.');ui.hint(b,'Запланировать — например, «запланируй Ноги на завтра в 19».');return;}
  if(list.length===1){runOccurrence(ui,list[0].id);return;}
  ui.choices(ui.bubble('Какое занятие начать?'),list.slice(0,6).map(o=>[o.title+' · '+o.start.slice(11,16),o.id]),picked(ui,id=>runOccurrence(ui,id)));
 };
 function runOccurrence(ui,oid){
  if(state.active){busy(ui);return;}
  const o=resolveOccurrence(oid),t=o&&tpl(o.templateId);
  if(!o){ui.bubble('Занятие не найдено.');return;}
  if(!t){ui.bubble('Программы этого занятия уже нет в «Мои тренировки».');return;}
  if((t.items||[]).some(i=>!exercise(i[0]))){ui.bubble('В программе «'+t.title+'» есть упражнение, которого нет в справочнике. Тренировка не начата.');return;}
  startWorkout(t.id);quiet();
  if(!state.active){ui.bubble('Не получилось начать тренировку.');return;}
  state.active.templateId=t.id;state.active.occurrenceId=o.id;persist();
  rememberStart(ui);started(ui,'Занятие из расписания · '+String(o.start).slice(11,16));
 }

 /* ---------- повторить прошлую тренировку ---------- */
 X.s3_repeat=(a,ctx,ui)=>{
  if(state.active){busy(ui);return;}
  let list=state.workouts.filter(w=>!w.demo).sort((x,y)=>String(y.start).localeCompare(String(x.start)));
  if(!list.length){ui.bubble('В журнале пока нет тренировок — повторять нечего.');return;}
  const back={today:0,yesterday:-1,beforeyesterday:-2}[a.when];
  if(back!=null){const day=shift(dayNow(),back);list=list.filter(w=>w.start.slice(0,10)===day);
   if(!list.length){ui.bubble('За '+dateLabel(day)+' тренировок в журнале нет.');return;}}
  if(a.query){list=list.filter(w=>fits(a.query,w.title));if(!list.length){ui.bubble('Тренировки «'+a.query+'» в журнале не нашлось.');return;}}
  if(back==null||list.length===1){runRepeat(ui,list[0].id);return;}
  ui.choices(ui.bubble('Какую тренировку повторить?'),list.slice(0,6).map(w=>[w.title+' · '+w.start.slice(11,16),w.id]),picked(ui,id=>runRepeat(ui,id)));
 };
 function runRepeat(ui,id){
  if(state.active){busy(ui);return;}
  const src=state.workouts.find(w=>w.id===id);if(!src){ui.bubble('Этой тренировки уже нет в журнале.');return;}
  press('repeat-workout',{id});quiet();
  if(!state.active){ui.bubble('Не получилось повторить тренировку.');return;}
  rememberStart(ui);started(ui,'Как '+dateLabel(src.start.slice(0,10))+' · подходы не отмечены');
 }

 /* ---------- сообщение внизу экрана: отменить завершение, вернуть удалённое ---------- */
 const toastNow=()=>{const t=document.querySelector('#toast-root .toast'),b=t?.querySelector('[data-action="undo"]');return b?{text:t.querySelector('span')?.textContent.trim()||'',b}:null;};
 X.s3_unfinish=(a,ctx,ui)=>{
  if(state.active){ui.bubble('Тренировка «'+(state.active.title||'Тренировка')+'» идёт, она не завершена.');return;}
  const t=toastNow();
  if(!t||!/сохранена в журнале/i.test(t.text)){
   const b=ui.bubble('Сообщения «Тренировка сохранена в журнале» с кнопкой отмены внизу уже нет — вернуть завершённую тренировку в идущую отсюда не получится.');
   ui.hint(b,'Завершение через чат отменяет «Отменить» в том облачке. Ещё можно сказать «повтори последнюю тренировку».');return;
  }
  const had=state.workouts.slice();t.b.click();
  if(!state.active){ui.bubble('Не получилось отменить завершение.');return;}
  const id=state.active.id,gone=had.find(w=>w.id===id&&!state.workouts.includes(w)),box=ui.bubble('Завершение отменено');
  ui.line(box,'«'+(state.active.title||'Тренировка')+'» идёт дальше');
  if(gone)ui.undoWith(box,'Отменить',()=>{if(state.active?.id!==id)return;state.workouts.push(gone);state.active=null;ui.save();});
 };
 const WHAT={set:/подход/i,rest:/перерыв/i,exercise:/упражнени|убрано/i,note:/заметк/i,workout:/запис|черновик|тренировк/i,counter:/убран/i,program:/тренировка удалена/i};
 X.s3_restore=(a,ctx,ui)=>{
  const t=toastNow();
  if(!t){const b=ui.bubble('Сообщения с кнопкой «Вернуть» внизу уже нет — вернуть удалённое отсюда не получится.');ui.hint(b,'Оно держится 6 секунд после удаления. Сделанное через чат отменяет «отмени».');return;}
  const go=()=>{if(!t.b.isConnected){ui.bubble('Сообщение уже ушло, вернуть не получилось.');return;}t.b.click();const b=ui.bubble('Возвращено');ui.line(b,t.text);};
  if(a.what&&WHAT[a.what]&&!WHAT[a.what].test(t.text)){
   ui.choices(ui.bubble('Внизу сейчас сообщение «'+t.text+'». Вернуть это?'),[['Вернуть',1],['Нет',0]],picked(ui,v=>{if(v)go();else ui.bubble('Ничего не менялось.');}));return;
  }
  go();
 };

 /* ---------- заметки ---------- */
 X.s3_workoutNote=(a,ctx,ui)=>{
  const w=state.active,text=String(a.text||'').trim();
  if(!w){const b=ui.bubble(NONE);ui.hint(b,'Заметка пишется в идущую тренировку. У записи в журнале — «Редактировать» → «Дата, время и заметки».');return;}
  if(!text){ui.bubble('Что записать в заметку? Например: «заметка к тренировке: побаливало плечо».');return;}
  ui.remember();const old=String(w.notes||'').trim();
  w.notes=(old?old+'\n':'')+text;ui.save();
  const box=ui.bubble('Заметка записана');ui.line(box,short(text));
  if(old)ui.hint(box,'Дописано к прежней заметке о тренировке.');
  ui.withUndo(box,'Отменить');
 };
 X.s3_exerciseNote=(a,ctx,ui)=>{
  const id=a.exerciseId,text=String(a.text||'').trim();
  if(!state.active){ui.bubble(NONE);return;}
  if(!id||!exercise(id)){ui.bubble('Упражнения «'+(a.name||'')+'» в справочнике не нашлось.');return;}
  const ei=lastIn(id);if(ei<0){notIn(ui,id);return;}
  if(!text){ui.bubble('Что записать? Например: «заметка к жиму: локти держать уже».');return;}
  if(typeof workoutFlowSaveNote!=='function'){hand(ui,'Заметку к упражнению','⋯ у упражнения → «Добавить заметку»');return;}
  const old=String(state.active.exercises[ei].notes||''),next=(old.trim()?old.trim()+'\n':'')+text;
  workoutFlowSaveNote(ei,next);
  const box=ui.bubble('Заметка записана');ui.line(box,ui.nameOf(id)+' · '+short(text));
  if(old.trim())ui.hint(box,'Дописано к прежней заметке.');
  ui.undoWith(box,'Отменить',()=>{const i=lastIn(id);if(i>=0&&state.active.exercises[i].notes===next)workoutFlowSaveNote(i,old);});
 };

 /* ---------- прошедшая тренировка вручную ---------- */
 const KIND={gym:'Тренажёрный зал',sea:'Плавание в море',bars:'Турники',cardio:'Кардио'};
 const pm=t=>{const h=+t.slice(0,2);return (h<12?String(h+12).padStart(2,'0'):t.slice(0,2))+t.slice(2);};
 function pastDay(a){
  const today=dayNow(),real=d=>{const t=new Date(d+'T12:00:00Z');return !isNaN(t)&&t.toISOString().slice(0,10)===d?d:null;};
  if(a.day){const d=today.slice(0,4)+'-'+a.day;return real(d>today?(+today.slice(0,4)-1)+'-'+a.day:d);}
  if(a.relative)return shift(today,{today:0,yesterday:-1,beforeyesterday:-2}[a.relative]||0);
  if(a.weekday)for(let i=1;i<=7;i++){const d=shift(today,-i);if(new Date(d+'T12:00:00Z').getUTCDay()===a.weekday%7)return d;}
  return today;
 }
 X.s3_addPast=(a,ctx,ui)=>{
  const again=extra=>X.s3_addPast({...a,...extra},ui.context(),ui);
  if(!a.start||!a.end){ui.bubble('Во сколько началась и закончилась тренировка? Например: «вчера была тренировка в зале с шести до семи вечера».');return;}
  if(a.unsure){ui.choices(ui.bubble('С '+a.start+' до '+a.end+' — это утром или вечером?'),[['Утром',0],['Вечером',1]],picked(ui,v=>again(v?{start:pm(a.start),end:pm(a.end),unsure:false}:{unsure:false})));return;}
  if(!KIND[a.place]){ui.choices(ui.bubble('Какая это была тренировка?'),Object.entries(KIND).map(([k,n])=>[n,k]),picked(ui,k=>again({place:k})));return;}
  const day=pastDay(a);if(!day){ui.bubble('Такой даты нет.');return;}
  const start=day+'T'+a.start+':00',end=day+'T'+a.end+':00';
  if(end<start){ui.bubble('Окончание '+a.end+' выходит раньше начала '+a.start+'. Назови время ещё раз.');return;}
  if(end>localNow()){ui.bubble(a.end+' '+dateLabel(day)+' ещё не наступило. Назови время ещё раз.');return;}
  const had=new Set(state.workouts.map(w=>w.id)),was=view,wasId=detailId;let why='';
  showWorkoutForm('past');   // та же форма, что «Добавить запись»
  const form=document.getElementById('workout-form');
  if(!form||!form.elements.kind){closeSheet();ui.bubble('Форма записи не открылась.');return;}
  Object.entries({title:KIND[a.place],kind:a.place,start,end,notes:a.note||''}).forEach(([k,v])=>{form.elements[k].value=v;});
  form.requestSubmit();
  if(form.isConnected){why=document.getElementById('form-error')?.textContent.trim()||'Форма не приняла запись.';closeSheet();}
  quiet();detailId=wasId;if(view!==was)goto(was);else render();
  const made=state.workouts.find(w=>!had.has(w.id));
  if(why||!made){const b=ui.bubble('Не получилось записать тренировку');if(why)ui.hint(b,why);return;}
  const box=ui.bubble('Записано в журнал');ui.line(box,made.title+' · '+dateLabel(day)+', '+a.start+'–'+a.end);
  if(a.note)ui.hint(box,'Заметка: '+short(a.note));
  ui.button(box,'Открыть запись',()=>{if(!state.workouts.some(w=>w.id===made.id))return;ui.close();press('open-workout',{id:made.id});});
  ui.undoWith(box,'Отменить',()=>{state.workouts=state.workouts.filter(w=>w.id!==made.id);ui.save();});
 };

 /* ---------- вариант упражнения (хват, вид) ---------- */
 const VAR={wide:'широк',narrow:'узк',reverse:'обратн',neutral:'нейтральн|параллельн',straight:'прям',medium:'средн'};
 const famOf=id=>exercise(id)?.familyId||(typeof exerciseFamily==='function'?exerciseFamily(id)?.id:null)||null;
 function family(id){const f=famOf(id);return f?allExercises().filter(x=>x.id!==id&&famOf(x.id)===f):[];}
 function variantId(a,base){
  const key=a.variant,re=new RegExp(VAR[key]||'^$'),root=base.replace(/-(wide|narrow|reverse|neutral|straight|medium)$/,'');
  const ok=id=>!!id&&id!==root&&!!exercise(id)&&(re.test(low(exercise(id).name))||id.endsWith('-'+key));
  return [a.fullId,base+'-'+key,root+'-'+key,...family(base).map(x=>x.id)].find(ok)||null;
 }
 function noVariant(ui,base){
  const b=ui.bubble('Такого варианта у «'+ui.nameOf(base)+'» в справочнике не нашлось.');
  ui.hint(b,'Хват и вид выбираются руками: чипы «Хват» и «Вид» на странице упражнения.');
  if(typeof openExerciseContext==='function')ui.button(b,'Открыть упражнение',()=>{ui.close();openExerciseContext(base,'instructions');});
 }
 function applyVariant(ui,mode,base,id){
  if(mode==='switch'){
   if(!state.active){ui.bubble(NONE);return;}
   const ei=lastIn(base);if(ei<0){notIn(ui,base);return;}
   if(base===id){ui.bubble('Этот вариант уже стоит.');return;}
   ui.remember();
   if(!replaceWorkoutExercise(ei,id)){ui.bubble('Не получилось сменить вариант.');return;}
   quiet();const box=ui.bubble('Вариант изменён');ui.line(box,ui.nameOf(base)+' → '+ui.nameOf(id));ui.withUndo(box,'Отменить');return;
  }
  const had=!!state.active;
  if(!had){startWorkout(null);quiet();if(!state.active){ui.bubble('Не получилось начать тренировку.');return;}rememberStart(ui);}else ui.remember();
  pickExercise(id);quiet();
  const e=state.active.exercises.at(-1),box=ui.bubble(had?'Добавлено в тренировку':'Тренировка начата');
  ui.line(box,e.name+' · '+ui.setsWord(e.sets.length));ui.withUndo(box,'Отменить');
 }
 X.s3_variant=(a,ctx,ui)=>{
  let base=a.exerciseId;
  if(!base&&a.mode==='switch'){const l=state.active?.exercises||[];base=(l[ctx.lastExerciseIndex]||l.at(-1))?.id||null;}
  if(!base||!exercise(base)){ui.bubble(a.mode==='switch'?'У какого упражнения сменить хват? Например: «смени хват подтягиваний на узкий».':'Какое упражнение добавить?');return;}
  if(!a.variant){
   const opts=family(base).slice(0,6);if(!opts.length){noVariant(ui,base);return;}
   ui.choices(ui.bubble('Какой вариант?'),opts.map(x=>[x.name,x.id]),picked(ui,id=>applyVariant(ui,a.mode,base,id)));return;
  }
  const id=variantId(a,base);if(!id){noVariant(ui,base);return;}
  applyVariant(ui,a.mode,base,id);
 };

 /* ---------- порядок упражнений ---------- */
 X.s3_reorder=(a,ctx,ui)=>{
  const w=state.active;if(!w){ui.bubble(NONE);return;}
  const l=w.exercises,n=l.length,from=lastIn(a.exerciseId);
  if(from<0){if(a.exerciseId)notIn(ui,a.exerciseId);else ui.bubble('Какое упражнение переставить?');return;}
  if(n<2){ui.bubble('В тренировке одно упражнение — переставлять нечего.');return;}
  const needRef=['swap','after','before'].includes(a.to),ref=a.refId?lastIn(a.refId):-1;
  if(needRef&&ref<0){if(a.refId)notIn(ui,a.refId);else ui.bubble('Относительно какого упражнения?');return;}
  const order=l.map((_,i)=>i);
  if(a.to==='swap'){order[from]=ref;order[ref]=from;}
  else{
   order.splice(from,1);const r=order.indexOf(ref);
   const to=a.to==='first'?0:a.to==='last'?n-1:a.to==='up'?from-1:a.to==='down'?from+1:a.to==='index'?(a.index||1)-1:a.to==='before'?r:r+1;
   order.splice(Math.max(0,Math.min(n-1,to)),0,from);
  }
  if(order.every((x,k)=>x===k)){ui.bubble('«'+ui.nameOf(a.exerciseId)+'» уже стоит на этом месте.');return;}
  ui.remember();const inv=[];order.forEach((x,k)=>{inv[x]=k;});
  w.exercises=order.map(x=>l[x]);   // как после перетаскивания: номера у перерыва и таймера едут следом
  for(const key of ['countdown','exercisePlayer'])if(Number.isInteger(w[key]?.ei))w[key].ei=inv[w[key].ei];
  ui.save();if(typeof updateFloatingRest==='function')updateFloatingRest();
  const box=ui.bubble('Порядок изменён');w.exercises.slice(0,10).forEach((e,k)=>ui.line(box,(k+1)+'. '+e.name));
  ui.withUndo(box,'Отменить');
 };

 /* ---------- инструкции ---------- */
 X.s3_instructions=(a,ctx,ui)=>{
  const id=a.exerciseId;
  if(!id||!exercise(id)){ui.bubble('Технику какого упражнения показать? Например: «покажи технику становой».');return;}
  if(typeof openExerciseContext!=='function'){hand(ui,'Открыть инструкции','⋯ у упражнения → «Инструкции»');return;}
  ui.bubble('Инструкции · '+ui.nameOf(id));ui.close();openExerciseContext(id,'instructions');
 };

 /* ---------- программы: общее ---------- */
 const own=()=>templates().filter(t=>!t.recommended);
 const SKIP={reps:'повторы',weight:'вес',seconds:'время'};
 /* подходы плана: основа — как у руки (defaultSets или setPlanStarter), дальше названные числа */
 function planSets(d,x,base,metrics){
  let sets=(base||(d.defaultSets?.length?d.defaultSets.map(setPlanCopy):setPlanStarter(d))).map(s=>{const c={...s};delete c.done;return c;});
  if(!sets.length)sets=[{}];
  if(x.sets){while(sets.length<x.sets)sets.push({...sets.at(-1)});sets.length=Math.min(sets.length,x.sets);}
  const m=metrics||exerciseMetrics(d),skipped=[];
  for(const k of ['reps','weight','seconds'])if(x[k]!=null){if(m.includes(k))for(const s of sets)s[k]=x[k];else skipped.push(k);}
  return {sets,skipped};
 }
 function itemOf(d,x){const p=planSets(d,x);return {item:[d.id,'main',p.sets.length,{metrics:exerciseMetrics(d),sets:p.sets}],skipped:p.skipped};}
 function itemText(ui,t,item){
  let v=null;try{v=workoutFlowItemValues(t,item);}catch(e){}
  return ui.nameOf(item[0])+' · '+ui.setsWord(v?.count||item[2]||1)+(v?.text?' · '+v.text:'');
 }
 function notes(ui,box,miss,skipped){
  if(miss?.length)ui.hint(box,'В справочнике нет: «'+miss.join('», «')+'»');
  if(skipped?.size)ui.hint(box,'Не записано: '+[...skipped].map(k=>SKIP[k]).join(', ')+' — у упражнения этого значения нет.');
 }
 /* программа из действия: названная — сразу; несколько или не нашлась — кнопки */
 function program(a,ui,run){
  const t=a.templateId&&tpl(a.templateId);
  if(t){if(t.recommended)ui.bubble('«'+t.title+'» — рекомендуемая тренировка, она не правится. Своя копия — «В мои тренировки» в её листе.');else run(t);return;}
  let opts=(a.options||[]).map(tpl).filter(x=>x&&!x.recommended);const several=opts.length>0;
  if(!several)opts=own();
  if(!opts.length){ui.bubble('Своих программ пока нет. Создать — «создай программу «Спина»: тяга 4 подхода, подтягивания 3».');return;}
  const box=ui.bubble(!several&&a.query?'Программы «'+a.query+'» нет. Какую взять?':'Какую программу?');
  ui.choices(box,opts.slice(0,6).map(x=>[x.title,x.id]),picked(ui,id=>{const x=tpl(id);if(x)run(x);else ui.bubble('Этой программы уже нет.');}));
 }
 /* правка программы тем же путём, что лист программы; возвращает отмену или null */
 function editProgram(ui,id,fn){
  if(typeof wfPlanEdit!=='function'||typeof storeSportTemplate!=='function')return null;
  const before=copy(tpl(id));wfPlanEdit(id,fn);
  return ()=>{storeSportTemplate(before);ui.save();};
 }
 const noEdit=ui=>hand(ui,'Править программу','лист программы → «Редактировать»');

 /* ---------- создать программу ---------- */
 X.s3_createProgram=(a,ctx,ui)=>{
  const list=(a.items||[]).filter(x=>exercise(x.exerciseId)),miss=a.missing||[];
  if(!list.length){
   const b=ui.bubble(miss.length?'В справочнике нет: «'+miss.join('», «')+'». Программа не создана.':'Какие упражнения положить в программу?');
   ui.hint(b,'Например: «создай программу «Спина»: тяга 4 подхода, подтягивания 3».');return;
  }
  if(typeof templateItemRow!=='function'||typeof setPlanStarter!=='function'){hand(ui,'Создать программу','«+ Новая» в «Мои тренировки» на главной');return;}
  const had=new Set(templates().map(t=>t.id)),was=view,skipped=new Set();let ok=false;
  try{
   editTemplate();   // лист «Новая тренировка»
   const form=document.getElementById('template-form'),box=form?.querySelector('#template-items');
   if(form&&box){
    form.elements.title.value=String(a.title||'Моя тренировка').slice(0,100);
    box.querySelectorAll('.template-item').forEach(r=>{if(!r.querySelector('[name=exerciseId]')?.value)r.remove();});
    for(const x of list){const p=itemOf(exercise(x.exerciseId),x);p.skipped.forEach(k=>skipped.add(k));box.insertAdjacentHTML('beforeend',templateItemRow(p.item));}
    const btn=form.querySelector('.template-save')||[...form.querySelectorAll('[type=submit]')].find(b=>/^Сохранить/.test(b.textContent.trim()));
    if(btn)form.requestSubmit(btn);else form.requestSubmit();
    ok=!form.isConnected;
   }
  }catch(e){ok=false;}
  finally{if(document.getElementById('template-form'))closeSheet();}
  quiet();if(view!==was)goto(was);else render();
  const made=templates().find(t=>!had.has(t.id));
  if(!ok||!made){ui.bubble('Не получилось создать программу.');return;}
  const box=ui.bubble('Создана программа «'+made.title+'»');
  for(const it of made.items||[])ui.line(box,itemText(ui,made,it));
  notes(ui,box,miss,skipped);ui.hint(box,'Начать — «начни программу '+made.title+'».');
  if(typeof deleteOwnTemplate==='function')ui.undoWith(box,'Отменить',()=>{deleteOwnTemplate(made.id);ui.save();});
 };

 /* ---------- добавить упражнения в программу ---------- */
 X.s3_programAdd=(a,ctx,ui)=>{
  const list=(a.items||[]).filter(x=>exercise(x.exerciseId)),miss=a.missing||[];
  if(!list.length){ui.bubble(miss.length?'В справочнике нет: «'+miss.join('», «')+'». Программа не менялась.':'Какое упражнение добавить в программу?');return;}
  program(a,ui,t=>{
   const skipped=new Set(),add=list.map(x=>{const p=itemOf(exercise(x.exerciseId),x);p.skipped.forEach(k=>skipped.add(k));return p.item;});
   const undo=editProgram(ui,t.id,n=>{n.items.push(...copy(add));});
   if(!undo){noEdit(ui);return;}
   const now=tpl(t.id)||t,box=ui.bubble('Добавлено в «'+t.title+'»');
   for(const it of add)ui.line(box,itemText(ui,now,it));
   ui.hint(box,'Теперь в программе '+exWord((now.items||[]).length)+'.');notes(ui,box,miss,skipped);
   ui.undoWith(box,'Отменить',undo);
  });
 };

 /* ---------- подходы плана ---------- */
 X.s3_planSets=(a,ctx,ui)=>program(a,ui,t=>{
  const id=a.exerciseId,d=id&&exercise(id);
  if(!d){ui.bubble('В каком упражнении программы «'+t.title+'»? Например: «в программе «'+t.title+'» сделай жим 4 по 8 на 80».');return;}
  const i=t.items.map(x=>x[0]).lastIndexOf(id);
  if(i<0){
   const q=ui.bubble('«'+d.name+'» в программе «'+t.title+'» нет.');if(a.op==='removeSet')return;
   ui.choices(q,[['Добавить в программу',1],['Нет',0]],picked(ui,v=>{
    if(v)X.s3_programAdd({templateId:t.id,items:[{exerciseId:id,sets:a.op==='set'?a.sets:null,reps:a.reps,weight:a.weight,seconds:a.seconds}],missing:[]},ui.context(),ui);
    else ui.bubble('Программа осталась как была.');}));
   return;
  }
  if(typeof workoutFlowItemSets!=='function'){noEdit(ui);return;}
  const item=t.items[i],base=copy(workoutFlowItemSets(t,item));
  let x={sets:a.sets,reps:a.reps,weight:a.weight,seconds:a.seconds};
  if(a.op==='addSet'){if(base.length>=50){ui.bubble('В плане уже 50 подходов — больше не добавить.');return;}x={sets:Math.min(50,base.length+(a.count||1))};}
  else if(a.op==='removeSet'){
   if(base.length<2){const b=ui.bubble('В плане один подход — убирать нечего.');ui.hint(b,'Убрать упражнение целиком — в листе программы: ⋯ → «Убрать».');return;}
   x={sets:Math.max(1,base.length-(a.count||1))};
  }else if(KEYS.every(k=>x[k]==null)&&!x.sets){ui.bubble('Что поменять? Например: «в программе «'+t.title+'» сделай '+low(d.name)+' 4 по 8».');return;}
  const p=planSets(d,x,base,item[3]?.metrics||exerciseMetrics(d));
  const undo=editProgram(ui,t.id,n=>{const it=n.items[i];it[3]=it[3]&&typeof it[3]==='object'?it[3]:{};it[3].sets=p.sets;it[2]=p.sets.length;});
  if(!undo){noEdit(ui);return;}
  const now=tpl(t.id)||t,box=ui.bubble('План изменён');
  ui.line(box,t.title);ui.line(box,itemText(ui,now,now.items[i]||item));
  ui.hint(box,'Было: '+ui.setsWord(base.length)+'.');notes(ui,box,null,new Set(p.skipped));
  ui.undoWith(box,'Отменить',undo);
 });

 /* ---------- счётчики ---------- */
 const counters=()=>[...(typeof sportMealCounters==='function'?sportMealCounters():[]),...(state.customCounters||[])];
 const taps=id=>{const c=counters().find(c=>c.id===id);return c?(c.events||[]).filter(e=>e.date===selectedDate).length:0;};
 function runCounter(ui,a,id){
  const c=counters().find(c=>c.id===id);if(!c){ui.bubble('Этого счётчика уже нет.');return;}
  const day=selectedDate===dayNow()?'сегодня':dateLabel(selectedDate),n0=taps(id);   // день — тот, что выбран в Дневнике, как у кнопок
  if(a.op==='show'){
   const box=ui.bubble(c.title);ui.line(box,'За '+day+': '+n0+(c.unit?' · '+c.unit:''));
   if(typeof SportTaps!=='undefined')ui.button(box,'Открыть нажатия',()=>{ui.close();SportTaps.show(id);});
   return;
  }
  const add=a.op==='plus',n=add?(a.count||1):Math.min(a.count||1,n0);
  if(!n){ui.bubble('У «'+c.title+'» за '+day+' нажатий нет.');return;}
  const mine=(state.customCounters||[]).some(x=>x.id===id),snap=mine?copy((state.customCounters.find(x=>x.id===id).events)||[]):null;
  try{for(let i=0;i<n;i++)changeSportFood(id,add);}catch(e){ui.bubble((e&&e.message)||'Не получилось изменить счётчик.');return;}
  quiet();
  const box=ui.bubble((add?'Плюс ':'Минус ')+n);ui.line(box,c.title+' · за '+day+' '+taps(id));
  if(!mine&&!add)ui.hint(box,'«Отменить» вернёт нажатие с текущим временем.');
  ui.undoWith(box,'Отменить',()=>{
   const own=(state.customCounters||[]).find(x=>x.id===id);
   if(own){own.events=snap;persist();paintSportFood();}
   else{try{for(let i=0;i<n;i++)changeSportFood(id,!add);}catch(e){}quiet();}
  });
 }
 X.s3_counter=(a,ctx,ui)=>{
  if(typeof changeSportFood!=='function'){hand(ui,'Счётчики','кнопки «＋» и «−» в строке счётчика на главной');return;}
  const all=counters();
  if(!all.length&&a.eaten){ui.hint(ui.bubble('Не записал: здесь только тренировки. Еду и напитки записывает Amurio Meal.'),'Считать здесь можно своим счётчиком: «＋» у заголовка «Счётчики» на главной.');return;}   // «выпил протеин 30 грамм» (bot/commands-s15.js)
  if(!all.length){ui.bubble('Счётчиков пока нет. Создать — «＋» у заголовка «Счётчики» на главной.');return;}
  const q=words(a.query).filter(w=>w.length>2),score=c=>{const t=words(c.title+' '+(c.unit||''));return q.filter(w=>t.some(x=>alike(w,x))).length;};
  const top=Math.max(0,...all.map(score)),hit=q.length?all.filter(c=>top>0&&score(c)===top):all;
  if(hit.length===1){runCounter(ui,a,hit[0].id);return;}
  const box=ui.bubble(hit.length?'Какой счётчик?':'Счётчика «'+(a.query||'')+'» нет. Какой взять?');
  ui.choices(box,(hit.length?hit:all).slice(0,6).map(c=>[c.title,c.id]),picked(ui,id=>runCounter(ui,a,id)));
 };
})();
