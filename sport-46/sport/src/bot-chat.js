/* Чат бота Sport (задание 1 «Запись подходов», шаг Б, 18.12.2026; Астамур: «Интерфейс тот же, что и в Meal и Day»).
   Вид — раздел «Чат» дизайн-системы, как чат Day: заголовок и «Очистить», облачка бота слева, свои справа, строка ввода
   над нижним меню. Голос — диктовка клавиатуры телефона: микрофон открывает чат и ставит курсор в поле.
   Разбор фразы — bot/parse.js (HappySportBot), словарь — bot/words-ru.js. Запись идёт через настоящие функции тренировки:
   новая тренировка — startWorkout, новое упражнение — pickExercise, подход — первый неотмеченный, отметка — toggleWorkoutSetDone
   (перерыв стартует, как от птички). «Отменить» возвращает тренировку к виду до фразы. */
(()=>{
 const BOT=window.HappySportBot;if(!BOT)return;
 const R=()=>window.HappySportSpeechData.replies;
 const copy=x=>x==null?x:JSON.parse(JSON.stringify(x));
 let eyeSync=()=>{};
 let root=null,form,sug,thread,field,send,clear,pending=null,lastIndex=null,turn=0,lastRec=null,lastEdit=null,marks=null;   // lastEdit — номер подхода, который только что правили; lastRec — что записала прошлая фраза (поправка «там было 40 на 8 и 45 на 5»)
 const undo=[];

 function build(){
  if(root)return;
  root=document.createElement('section');root.className='panel-screen sc-screen';root.id='sport-chat';root.hidden=true;
  root.setAttribute('role','dialog');root.setAttribute('aria-labelledby','sport-chat-title');
  root.innerHTML='<button type="button" class="grip" data-sc-close aria-label="Закрыть чат"></button>'+
   '<h1 id="sport-chat-title" class="sc-title">Чат тренировки</h1>'+   /* шапки нет, как в Meal (Астамур 21.12.2026): заголовок — для экранного диктора */
   '<div class="sc-thread" translate="no" role="log" aria-live="polite" data-happy-kb-end></div>';
  /* строка ввода — вне листа, как в Meal: лист со сдвигом и рамкой не сбивает отступы (по бокам 14, снизу 86) */
  form=document.createElement('form');form.className='sc-compose';form.setAttribute('data-happy-kb-bar','');
  form.innerHTML='<div class="sc-sug" aria-label="Подсказки"></div><div class="sc-row">'+
   '<input type="file" class="sc-photo" accept="image/*" capture="environment" tabindex="-1" aria-hidden="true">'+
   '<button type="button" class="sc-cb sc-cam" aria-label="Фото в чат"><svg viewBox="0 0 24 24"><path d="M4 9a2.5 2.5 0 0 1 2.5-2.5h1.7L9.8 4.5h4.4l1.6 2h1.7A2.5 2.5 0 0 1 20 9v7.5a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5z"/><circle cx="12" cy="12.6" r="3.3"/></svg></button>'+
   '<div class="sc-field"><div class="sc-rec" role="status"><span class="sc-bars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><span class="sc-stage">Секунду…</span></div><textarea aria-label="Сообщение" rows="1" data-happy-grow placeholder="Например: жим 60 на 10" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="send"></textarea></div>'+
   '<button type="submit" class="sc-cb sc-send mlMic is-empty" aria-label="Отправить"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5.5M6.5 11L12 5.5 17.5 11"/></svg><svg class="sc-stop" viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2.2"/></svg></button></div>';
  document.body.append(root,form);
  thread=root.querySelector('.sc-thread');field=form.querySelector('textarea');send=form.querySelector('[type=submit]');clear={hidden:true};   /* «Очистить» в шапке нет: «Очистить переписку» — в выборе сообщений (21.12.2026) */sug=form.querySelector('.sc-sug');
  const sync=()=>{send.classList.toggle('is-empty',!field.value.trim());suggest();};
  /* «пипетка» (Астамур 22.12): фон поля — фон экрана чата с того же места. Поле сдвигается с клавиатурой и растёт с текстом */
  const eye=()=>requestAnimationFrame(()=>{const p=root.getBoundingClientRect(),f=field.getBoundingClientRect();if(!f.width||!p.width)return;const st=form.style;   /* на строке, не на поле: подгонка высоты поля переписывает его style */
   st.setProperty('--sc-fx',Math.round(f.left-p.left)+'px');st.setProperty('--sc-fy',Math.round(f.top-p.top)+'px');st.setProperty('--sc-pw',Math.round(p.width)+'px');st.setProperty('--sc-ph',Math.round(p.height)+'px');});
  eyeSync=eye;if(window.ResizeObserver){const ro=new ResizeObserver(eye);ro.observe(form);ro.observe(field);}window.addEventListener('resize',eye);field.addEventListener('focus',eye);field.addEventListener('blur',eye);
  field.addEventListener('input',sync);field.addEventListener('focus',sync);field.addEventListener('blur',()=>setTimeout(sync,160));
  field.addEventListener('keydown',ev=>{if(ev.key==='Enter'&&!ev.shiftKey&&!ev.isComposing){ev.preventDefault();form.requestSubmit();}});
  // «Отправить» и подсказки не забирают курсор из поля: клавиатура после отправки остаётся (дизайн-система, как в Meal)
  for(const t of ['pointerdown','mousedown']){send.addEventListener(t,ev=>{if(document.activeElement===field)ev.preventDefault();});sug.addEventListener(t,ev=>{if(ev.target.closest('[data-word]'))ev.preventDefault();});}
  sug.addEventListener('click',ev=>{const b=ev.target.closest('[data-word]');if(!b)return;field.value=field.value.replace(/\S*$/,b.dataset.word)+' ';field.focus();sync();});
  // фото в чат (Астамур 18.12: «пусть будут, может, у человека вопрос») — только в переписке, в тренировку не пишется; сразу камера, как в Meal
  const photo=form.querySelector('.sc-photo');
  form.querySelector('.sc-cam').addEventListener('click',()=>{window.SportBotVoice?.on()&&window.SportBotVoice.stop();photo.click();});
  photo.addEventListener('change',()=>{const f=photo.files&&photo.files[0];if(!f)return;photo.value='';turn++;lockChoices();marks?.quote(null);
   const box=document.createElement('div');box.className='sc-msg sc-mine sc-pic';const img=document.createElement('img');img.alt='Фото';img.src=URL.createObjectURL(f);box.append(img);thread.append(box);clear.hidden=false;
   img.onload=()=>{thread.scrollTop=thread.scrollHeight;};
   bubble('Фото осталось в переписке. Подход скажи или напиши словами, например «присед 60 на 10».');});
  // свой текст — отправить; пустое поле — курсор в поле. Голос — только с кнопки микрофона в доке: на текст бот отвечает текстом
  // (Астамур 21.12.2026: после отправки текста чат вслух говорил «Слушаю» и писал «Нет доступа к микрофону»)
  form.addEventListener('submit',ev=>{ev.preventDefault();const t=field.value.trim();
   if(!t){field.focus();return;}
   field.value='';field.dispatchEvent(new Event('input',{bubbles:true}));say(t);});
  kb();
  root.querySelector('[data-sc-close]').addEventListener('click',close);
  // чёрточку или заголовок потянуть вниз — чат закрывается, как лист; Esc — тоже
  let pull=null;
  root.addEventListener('pointerdown',ev=>{if(ev.target.closest('.grip,.sc-top')&&!ev.target.closest('button:not(.grip)'))pull={id:ev.pointerId,y:ev.clientY};});
  root.addEventListener('pointerup',ev=>{const g=pull;pull=null;if(g&&g.id===ev.pointerId&&ev.clientY-g.y>60)close();});
  root.addEventListener('pointercancel',()=>{pull=null;});
  document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&root&&!root.hidden&&!document.querySelector('.overlay:not(:empty)')){ev.preventDefault();close();}});
  /* Выбор сообщений и время свайпом, как в Meal (общий shared/happy-chat-select.js, Астамур 21.12.2026): подержал сообщение —
     кружки, «Копировать», «Выбрать всё», корзина; сверху «Очистить переписку · Готово». Приветствие не выбирается; удаление
     убирает только из переписки — тренировка и подходы остаются. «Очистить переписку» — с «Вернуть». */
  const picking=window.HappyChatSelect&&HappyChatSelect.attach({
   thread,host:root,bar:form,hide:()=>[form.querySelector('.sc-row'),sug],
   rows:()=>[...thread.querySelectorAll(':scope>.sc-msg:not(.sc-live)')].slice(1),
   skip:'button,a,input,textarea,select,label,.sc-options',
   extra:r=>[r.scOptions],
   open:()=>!root.hidden,
   clear:()=>{const was=[...thread.childNodes],had=pending;thread.replaceChildren();pending=null;queue=[];picking.quote(null);greet();
    toast('Переписка очищена',()=>{thread.replaceChildren(...was);pending=had;thread.scrollTop=thread.scrollHeight;});},
   toast:(t,u)=>toast(t,u),
   reply:{form:form.querySelector('.sc-row'),field,mine:r=>r.classList.contains('sc-mine'),change:r=>{quoted=r;},text:quoteText,
    title:r=>r.classList.contains('sc-mine')?'Ответ себе':r.scAsk||r.scPicks?'Ответ на вопрос':r.scItems?.length||r.scEx?'Про эту запись':'Ответ Amurio Sport',
    options:r=>(r.scAsk?closed(r.scAsk):r.scPicked)?[]:(r.scPicks||[]).map(x=>({name:x.label,run:()=>{tapped=r;x.run();}}))}
  });
  marks=picking;
  /* Из выбора можно выйти, ничего не удаляя и не копируя, как в Day (Астамур, 23.12.2026): снята последняя галочка — выбор закрыт;
     провёл слева направо — тоже. «Готово» сверху работает как раньше. Делается здесь, а не в общем файле: он один с Day. */
  if(picking){
   const atEnd=()=>thread.scrollHeight-thread.scrollTop-thread.clientHeight<4;
   const leave=end=>{if(picking.on())picking.stop();if(end)thread.scrollTop=thread.scrollHeight;};   // был виден конец переписки — он и остаётся над строкой ввода
   const check=()=>{if(!picking.on())return;const end=atEnd();
    setTimeout(()=>{if(!picking.on()||!thread.querySelector('.hcsPick'))leave(end);},0);};   // «Готово» выбор уже закрыло — остаётся вернуть конец переписки (24.12.2026)
   for(const el of [root,form])el.addEventListener('click',check,true);   // капсула выбора («Снять выбор») — в строке ввода, она вне листа
   let from=null;
   thread.addEventListener('pointerdown',e=>{from=picking.on()?{id:e.pointerId,x:e.clientX,y:e.clientY}:null;},{passive:true});
   thread.addEventListener('pointermove',e=>{
    if(!from||e.pointerId!==from.id)return;
    const dx=e.clientX-from.x,dy=Math.abs(e.clientY-from.y);
    if(dx>=56&&dx>dy*2){from=null;leave(atEnd());}   // 56 — как у свайпа времени (--happy-size-chat-time)
   },{passive:true});
   for(const type of ['pointerup','pointercancel'])thread.addEventListener(type,()=>{from=null;},{passive:true});
  }
 }
 /* Подсказки над строкой, как в Meal: пишешь «жи» — «жим лёжа»; после числа — «кг / раз / мин». Нажал — слово дописано. */
 function words(){
  const seen=new Set(),out=[];
  const recent=[...(state.active?.exercises||[]).map(e=>e.id),...state.workouts.slice(-20).reverse().flatMap(w=>(w.exercises||[]).map(e=>e.id))];
  const push=n=>{n=String(n||'').toLowerCase().trim();if(n&&!seen.has(n)){seen.add(n);out.push(n);}};
  for(const id of recent){const e=exercise(id);if(e)push(e.name);}
  for(const e of state.customExercises||[]){push(e.name);(e.aliases||[]).forEach(push);}
  for(const e of allExercises())push(e.name);
  return out;
 }
 function hints(text){
  if(!text||/\s$/.test(text))return [];
  const tok=text.split(/\s+/).pop().toLowerCase().replace(/ё/g,'е');
  if(/^\d+([.,]\d+)?$/.test(tok))return ['кг','раз','мин'].map(u=>tok+' '+u);
  if(tok.length<2||/\d/.test(tok))return [];
  const all=words(),norm=w=>w.replace(/ё/g,'е');
  const first=all.filter(w=>norm(w).startsWith(tok)&&norm(w)!==tok);
  const inner=all.filter(w=>!first.includes(w)&&norm(w).split(/[\s-]+/).some(x=>x.startsWith(tok)));
  return [...first,...inner].slice(0,4);
 }
 function suggest(){
  const list=document.activeElement===field&&!window.SportBotVoice?.on()?hints(field.value):[];
  sug.replaceChildren(...list.map(w=>{const b=document.createElement('button');b.type='button';b.className='sc-chip';b.dataset.word=w;b.textContent=w;return b;}));
 }
 /* клавиатура: строка встаёт на её высоту + 8 (как в Meal). Общий happy-keyboard.js в Sport высоту не пишет (нет главного
    экрана с пометкой), поэтому считаем сами по видимой части окна, только пока курсор в поле чата */
 function kb(){
  const vv=window.visualViewport;if(!vv)return;
  const fit=()=>{const cut=document.activeElement===field?Math.max(0,Math.round(window.innerHeight-vv.height-vv.offsetTop)):0;
   const b=document.body.style;if(cut>80)b.setProperty('--sc-kb',cut+'px');else b.removeProperty('--sc-kb');document.body.classList.toggle('sc-kb',cut>80);eyeSync();};
  vv.addEventListener('resize',fit);vv.addEventListener('scroll',fit);field.addEventListener('focus',()=>setTimeout(fit,60));field.addEventListener('blur',()=>setTimeout(fit,60));
 }
 /* Астамур 18.12: виджет перерыва и таймер в открытом чате сворачиваются в кружок и продолжают идти; закрыл чат — как было */
 const PILLS='#rest-pill-root .floating-rest-pill,#free-timer-root .floating-rest-pill';
 let watch=null,unfolded=false;
 // кружком делаем только то, что было раскрыто, и помечаем: закрыли чат — снимаем ровно свои метки
 function curl(){if(!unfolded)document.querySelectorAll(PILLS).forEach(p=>{if(!p.classList.contains('is-mini')){p.classList.add('is-mini');p.dataset.scFolded='';}});}
 function fold(on){
  if(on){
   curl();
   // плашки пересоздаются и появляются уже при открытом чате (таймер упражнения, перерыв) — следим за всей страницей
   if(!watch){watch=new MutationObserver(curl);watch.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});}
  }else{
   watch?.disconnect();watch=null;
   unfolded=false;document.querySelectorAll(PILLS).forEach(p=>{if('scFolded' in p.dataset){p.classList.remove('is-mini');delete p.dataset.scFolded;}});
  }
 }
 // тап по кружку в чате — плашка раскрывается и остаётся раскрытой до закрытия чата
 // тап по кружку — раскрыть; тап мимо раскрытой плашки — снова кружок (Астамур 18.12: «раскрою — обратно не возвращается»)
 window.addEventListener('pointerdown',ev=>{if(!document.body.classList.contains('sport-chat-on'))return;
  if(ev.target.closest?.('.floating-rest-pill.is-mini'))unfolded=true;
  else if(unfolded&&!ev.target.closest?.('.floating-rest-pill,#timer-actions-root')){unfolded=false;curl();}},true);
 // вкладки нижнего меню при открытом чате: чат закрывается, вкладка открывается как обычно (Астамур 18.12: «перейти на другие страницы нельзя»)
 document.addEventListener('click',ev=>{if(ev.target.closest?.('[data-action="navigate"]')){parked=false;if(root&&!root.hidden)close();}},true);   // сам кружок раскрывает timer-pill.js
 function open(quiet){build();parked=false;root.hidden=false;document.body.classList.add('sport-chat-on');fold(true);eyeSync();if(!thread.children.length)greet();if(!quiet)field.focus({preventScroll:true});}
 /* Астамур 18.12: таймер, раскрытый из виджета при открытом чате, — на весь экран, как без чата; закрыл таймер — снова чат.
    Пока таймер открыт, чат убран (переписка сохраняется). */
 let parked=false;
 function watchTimer(){const m=document.getElementById('modal-root');if(!m)return setTimeout(watchTimer,500);
  new MutationObserver(()=>{const t=!!m.querySelector('.td-root');
   if(t&&root&&!root.hidden){close();parked=true;}
   else if(!t&&parked)open(true);}).observe(m,{childList:true,subtree:true});}
 watchTimer();
 function close(){if(!root)return;window.SportBotVoice?.stop();root.hidden=true;document.body.classList.remove('sport-chat-on');fold(false);field.blur();}
 function greet(){bubble('Привет, давай запишем подход.');}

 /* ---------- облачка ---------- */
 function bubble(text,mine=false){
  const box=document.createElement('div');box.className='sc-msg'+(mine?' sc-mine':'');box.textContent=text;
  thread.append(box);thread.scrollTop=thread.scrollHeight;if(mine)clear.hidden=false;return box;
 }
 /* Длинный ответ помощи открывается с первой строки (28.12.2026): облачко выше видимой части переписки — она встаёт
    на его начало, остальное листается вниз. Облачко помещается — как раньше, виден конец переписки. Текст ответа прежний. */
 function showStart(box){
  if(!box||typeof getComputedStyle!=='function')return;
  const cs=getComputedStyle(thread),top=parseFloat(cs.paddingTop)||0,room=thread.clientHeight-top-(parseFloat(cs.paddingBottom)||0);
  if(!(room>0)||!(box.offsetHeight>room))return;
  thread.scrollTop=box.offsetTop-top;
 }
 function line(box,text){const b=document.createElement('strong');b.textContent=text;box.append(b);thread.scrollTop=thread.scrollHeight;return b;}
 function hint(box,text){const p=document.createElement('small');p.textContent=text;box.append(p);return p;}
 function button(box,text,act){
  // пилюли — под облачком, не внутри (правило Day для всех, Астамур 22.12); box.scOptions — их ряд, b.scBox — чьё облачко
  let group=box.scOptions;if(!group){group=document.createElement('div');group.className='sc-options';box.scOptions=group;box.after(group);}
  const b=document.createElement('button');b.type='button';b.textContent=text;b.scBox=box;b.addEventListener('click',act);group.append(b);thread.scrollTop=thread.scrollHeight;return b;
 }
 function choices(box,list,pick){
  const marker=box.scMark={turn};
  box.scPicks=list.map(([label,value])=>({label,run:()=>{box.scPicked=true;pick(value,label);}}));   // те же ответы — в цитате этого вопроса
  for(const x of box.scPicks)button(box,x.label,()=>{if(marker.turn!==turn)return;marks?.quote(null);x.run();}).dataset.choice='';
 }
 // кнопки к вопросу бота: числа («10», «8») или значения словами («80 кг», «85 кг» — «Прошлый подход был 85 кг…», 22.12.2026)
 function askChoices(q,ask){
  const f=ask.field,tail=f==='seconds'?' с':'',said=v=>String(v)+(f==='seconds'?' секунд':f==='distance'?' м':'');
  choices(q,(ask.buttons||[]).map((v,i)=>[ask.labels?.[i]||String(v)+tail,v]),(v,label)=>say(said(v),label));
 }
 function dropOptions(box){box.scOptions?.remove();box.scOptions=null;}
 function lockChoices(){thread.querySelectorAll('[data-choice]').forEach(b=>{b.disabled=true;});}

 /* ---------- данные для разбора ---------- */
 function context(){
  const own=state.customExercises||[];
  const library=allExercises().map(e=>({id:e.id,name:e.name,aliases:e.aliases||[],profile:e.profile||profileOf(e),step:typeof isStepLoad==='function'&&isStepLoad(e.id)}));
  const history={},recentIds=[];
  const done=state.workouts.filter(w=>!w.demo).sort((a,b)=>String(a.start).localeCompare(String(b.start)));
  for(const w of done)for(const e of w.exercises||[]){const sets=(e.sets||[]).filter(s=>s.done);if(sets.length)history[e.id]=sets;}
  for(const w of done.slice().reverse())for(const e of w.exercises||[])if(!recentIds.includes(e.id))recentIds.push(e.id);
  const active=state.active?{exercises:state.active.exercises.map(e=>({id:e.id,sets:e.sets})),notes:state.active.notes||'',templateId:state.active.templateId||null,program:!!state.active.templateId}:null;
  const programs=(typeof templates==='function'?templates():[]).filter(t=>t&&t.id&&t.title).map(t=>({id:t.id,title:t.title}));
  const ended=done.at(-1)?.end,doneLately=!!ended&&Date.parse(String(localNow()).slice(0,19)+'Z')-Date.parse(String(ended).slice(0,19)+'Z')<432e5;   // закончилась меньше 12 часов назад
  return {today:dayNow(),doneLately,library,own:own.map(e=>({id:e.id,name:e.name,aliases:e.aliases||[],profile:e.profile||profileOf(e)})),history,recentIds,active,lastExerciseIndex:lastIndex??lastDoneIndex(),pending,programs,lastRecord:lastRec,lastEdit,lastStatus:window.SportBotExtra?.lastStatus?.()||null,asked,program:window.SportBotExtra?.programNow?.()||null};   // lastStatus — прошлый вопрос о тренировке для уточнений «а в тяге?» (bot/commands-s10.js)
 }
 function profileOf(e){const m=typeof exerciseMetrics==='function'?exerciseMetrics(e):[];return m.includes('weight')?'load':m.includes('distance')?'distance_time':m.includes('seconds')&&!m.includes('reps')?'duration':'reps';}
 function lastDoneIndex(){const list=state.active?.exercises||[];for(let i=list.length-1;i>=0;i--)if(list[i].sets.some(s=>s.done))return i;const first=state.active?.templateId?list.findIndex(e=>e.sets.some(s=>!s.done)):-1;return first>=0?first:list.length?list.length-1:null;}   // тренировка по программе только началась — первое упражнение, а не последнее (24.12.2026)
 function nameOf(id){return exercise(id)?.name||id;}

 /* ---------- запись ---------- */
 function remember(){undo.push(focus?.hidden?focus.before:shot());}
 function restore(snap){lastRec=lastEdit=null;if(focus)focus.hidden=null;state.active=snap.active;snap.active?.exercises.forEach((e,i)=>e.sets.forEach((x,j)=>keys.set(x,snap.keys[i][j])));lastIndex=snap.lastIndex;persist();if(!state.active&&view==='active')goto('diary');else render();}
 function quiet(){const t=document.querySelector('#toast-root');if(t)t.innerHTML='';}
 function record(action){
  if(!state.active){startWorkout(null);quiet();if(state.active)state.active.botStarted=true;}
  const w=state.active;let ei=-1;
  for(let i=w.exercises.length-1;i>=0;i--)if(w.exercises[i].id===action.exerciseId){ei=i;break;}
  if(ei<0){pickExercise(action.exerciseId);quiet();ei=w.exercises.length-1;}
  const e=w.exercises[ei],written=[];
  if(action.dropLast){const d=e.sets.filter(x=>x.done).slice(-action.dropLast);for(const g of d)e.sets.splice(e.sets.indexOf(g),1);}   // поправка «не 1, а 3 подхода по 10» (22.12.2026)
  const prev=()=>[...e.sets].reverse().find(s=>s.done);
  for(const x of action.sets){
   const before=prev();let si=e.sets.findIndex(s=>!s.done);
   if(si<0){addWorkoutSet(ei);si=e.sets.length-1;}
   const slot=e.sets[si],set={...x};
   if(action.fromLast&&before)for(const k of ['weight','reps','seconds','distance'])if(set[k]==null&&before[k]!=null)set[k]=before[k];
   if(action.weightDelta!=null)set.weight=(before?.weight??0)+action.weightDelta;
   for(const k of ['weight','reps','seconds','distance'])if(k in set){slot[k]=set[k]==null?0:set[k];if(slot.prevKeys)slot.prevKeys=slot.prevKeys.filter(p=>p!==k);}
   if(x.type)slot.type=x.type;
   if(!slot.done)toggleWorkoutSetDone(ei,si);
   const shown={type:slot.type};for(const k of ['weight','reps','seconds','distance'])shown[k]=slot[k]>0?slot[k]:null;written.push(shown);
  }
  lastIndex=ei;
  return written;
 }
 /* запуск тренировки по фразе (Астамур 19.12.2026): тренировка начинается (или берётся идущая), упражнения добавляются,
    подходов столько, сколько назвал (не назвал — как сделал pickExercise по прошлому разу), у каждого названный перерыв */
 function planRun(action){
  if(!state.active){startWorkout(null);quiet();if(state.active)state.active.botStarted=true;}
  const w=state.active;let first=null;const out=[];
  for(const x of action.items){
   pickExercise(x.exerciseId);quiet();const ei=w.exercises.length-1,e=w.exercises[ei];
   // «добавь жим» без цифр: столько подходов, сколько было в прошлый раз, числа видны подсказкой, отметки нет (Астамур 22.12.2026)
   const past=action.addOnly&&!x.sets&&typeof workoutFlowLastSets==='function'?workoutFlowLastSets(x.exerciseId):null;
   if(past){while(e.sets.length<past.length&&addWorkoutSet(ei));e.sets.forEach((st,i)=>{st.type=past[i]?.type||st.type;});workoutFlowApplyLast(e);}
   const n=x.sets||e.sets.length;
   while(e.sets.length<n&&addWorkoutSet(ei));
   while(e.sets.length>n&&!e.sets.at(-1).done)e.sets.pop();
   for(const st of e.sets){
    if(x.rest!=null)st.restSeconds=x.rest;
    for(const k of ['weight','reps','seconds','distance'])if(x[k]!=null){st[k]=x[k];if(st.prevKeys)st.prevKeys=st.prevKeys.filter(p=>p!==k);}
   }
   if(first==null)first=ei;out.push({ei,n:e.sets.length,x,past:past?e.sets:null});
  }
  if(first!=null)lastIndex=first;
  return out;
 }
 const clock=sec=>Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
 const setsWord=n=>n+' '+(n%10===1&&n%100!==11?'подход':n%10>=2&&n%10<=4&&(n%100<12||n%100>14)?'подхода':'подходов');
 /* правка, повтор, «убери», «накинул» — та же логика, что в проверке (HappySportBot.apply), на настоящей тренировке */
 function change(action,ctx){
  const model={active:state.active,lastExerciseIndex:lastIndex??lastDoneIndex(),pending,undo:[]};
  if(action.each){   // ответ на запись из нескольких подходов правит их все
   const from=state.active.exercises[model.lastExerciseIndex],all=action.each;
   all.forEach((i,k)=>{model.lastExerciseIndex=state.active.exercises.indexOf(from);BOT.apply(model,{...action,index:action.exerciseId?i-k:i},ctx);});
   Object.assign(model,action.exerciseId?{edited:null}:{edited:all.at(-1),editedCount:all.length,editedAll:all});
  }else BOT.apply(model,action,ctx);
  for(const e of state.active.exercises)if(!e.name){e.name=nameOf(e.id);e.phase='main';e.notes='';prepareWorkoutExercise(e,true);}
  lastIndex=model.lastExerciseIndex;return model;
 }
 // «оба по 80»: исправлены два подхода с разными повторами — показать каждый (22.12.2026)
 const about=on=>on&&state.active?.exercises.findLast(e=>e.id===on)||state.active?.exercises[lastIndex??lastDoneIndex()];   // on — вопрос был не о последнем упражнении диктовки
 function editedLine(list,on){
  const e=about(on),done=e?.sets.filter(x=>x.done)||[];
  const sets=list.map(i=>done[i]).filter(Boolean).map(d=>{const s={type:d.type};for(const k of ['weight','reps','seconds','distance'])s[k]=d[k]>0?d[k]:null;return s;});
  return sets.length?BOT.confirmLine({kind:'record',exerciseId:e.id,sets},context(),sets):'';
 }
 function lastLine(index,on){
  const e=about(on);if(!e)return '';
  const d=index!=null?e.sets.filter(x=>x.done)[index]:[...e.sets].reverse().find(x=>x.done)||e.sets.at(-1);if(!d)return '';const s={type:d.type};for(const k of ['weight','reps','seconds','distance'])s[k]=d[k]>0?d[k]:null;return BOT.confirmLine({kind:'record',exerciseId:e.id,sets:[s]},context(),[s]);
 }
 function nextLine(){
  const e=state.active?.exercises[lastIndex??lastDoneIndex()];const s=e?.sets.find(x=>!x.done);
  return e&&s?nameOf(e.id)+' · следующий подход · '+(s.weight||0)+' кг':'';
 }
 const undoBtns=[];   // кнопки «Отменить» по порядку действий — для слова «отмени»
 function withUndo(box,text){
  const n=undo.length;touched(box,undo.at(-1));
  const b=button(box,text,function(){if(undo.length<n)return;const snap=undo[n-1];undo.length=n-1;restore(snap);dropOptions(box);line(box,'Отменено');this.disabled=true;});b.classList.add('sc-undo');undoBtns.push(b);b.scUndoAt=n;box.scUndo=b;
 }

 /* ---------- ответ на сообщение ----------
    Как в Day (Астамур, 24.12.2026 и 01.01.2027): подержал сообщение или потянул вправо — ответ относится к нему, а не к последней записи.
    Каждое облачко записи помнит свои подходы (scItems), вопрос — чего ждёт (scAsk). Слова разбираются так же, как без цитаты: выбранные
    подходы на время разбора становятся последними в своём упражнении (focus), более поздние отложены и потом встают на место. */
 const Q={gone:'Этой записи уже нет. Ничего не изменил.',none:'У этого сообщения нет записи. Ничего не изменил.',closed:'Этот вопрос уже закрыт. Ничего не записал.',
  which:'О каком упражнении речь?',over:'Эта тренировка уже закончена, ответом подход не поправить. Открой её в дневнике. Ничего не изменил.',
  later:'После этого уже есть другие записи. Ничего не изменил.'};
 const FIELDS=['weight','reps','seconds','distance'];
 const SETS=new Set(['edit','copy','remove','nextWeight','s2_removeSet']);   // меняют подходы, которые уже есть
 const BARE=/^(?:нет[,\s]+)?(?:удали|удалить|убери|убрать|сотри|стереть|вычеркни|отмени|отменить|отмена)(?:\s+(?:это|эту|этот|эти|его|ее|их|все|запись|подход|подходы|пожалуйста))*$|^(?:нет )?(?:я )?(?:это |этого )?(?:я )?не делала?$/;
 const MANY=/^(?:нет )?(?:не \S+ а )?(?:там |их )?(?:было |сделала? )?(?:только |всего )?(\d+|один|два|три|четыре|пять|шесть) подход(?:а|ов)?(?: было)?$/,COUNT={один:1,два:2,три:3,четыре:4,пять:5,шесть:6};
 const ASKS=/\?\s*$|^\s*(?:а\s+)?(?:сколько|как|какой|какая|какие|какую|когда|чем|что|почему|зачем|покажи)(?=\s|$)/i;
 const BACK=/^(?:нет[,\s]+)?(?:отмени|отменить|отмена|верни|вернуть|откати)(?:\s+(?:это|эту|этот|его|ее|их|все|как было|обратно|назад|запись|подход|подходы|исправление|правку|пожалуйста))*$/;
 const MORE=/(?:^|\s)(?:ещ[её]|потом|затем|следующ\S*|добав\S*|плюс|накинул\S*|сбросил\S*|снизил\S*|повтори\S{0,2}|повтор|теперь)(?=\s|$|,)/i;
 const FIX=/^\s*(?:нет|не|неа|ой|точнее|вернее|исправь|поправь|там было|ошиб\S*)(?=[\s,.!]|$)/i;
 const plainText=t=>String(t).toLowerCase().replace(/ё/g,'е').replace(/[.!?…,]+/g,' ').replace(/\s+/g,' ').trim();
 const keys=new WeakMap();let keyNo=0;
 const keyOf=x=>{if(!keys.has(x))keys.set(x,++keyNo);return keys.get(x);};
 function shot(){return {active:copy(state.active),lastIndex,keys:(state.active?.exercises||[]).map(e=>e.sets.map(keyOf))};}
 const valuesOf=x=>Object.fromEntries(FIELDS.map(k=>[k,x[k]??null]));
 function place(key){for(const e of state.active?.exercises||[])for(const x of e.sets)if(keys.get(x)===key)return {e,x};return null;}
 /* что изменила запись: новые и исправленные подходы (was — прежние числа); нет их — упражнения, которых она коснулась */
 function touched(box,snap){
  const old=new Map();snap?.active?.exercises.forEach((e,i)=>e.sets.forEach((x,j)=>old.set(snap.keys[i][j],x)));
  const list=[],ex=[];
  for(const e of state.active?.exercises||[]){
   if(!snap?.active?.exercises.some(y=>y.id===e.id))ex.push(e.id);
   for(const x of e.sets){const was=old.get(keyOf(x));if(x.done&&(!was?.done||FIELDS.some(k=>(was[k]||0)!==(x[k]||0))))list.push({key:keyOf(x),was:was?.done?valuesOf(was):null});}
  }
  box.scItems=list;if(!list.length)box.scEx=ex.length?ex:[state.active?.exercises[lastIndex??lastDoneIndex()]?.id].filter(Boolean);
 }
 function quoteText(row){
  const c=row.cloneNode(true);c.querySelectorAll('.hcsRef,small').forEach(x=>x.remove());if(c.querySelector('img'))return 'Фото';
  const s=[...c.querySelectorAll('strong')].map(x=>x.textContent).filter(x=>x!=='Отменено');
  return (s.length?s.join(', '):c.textContent).replace(/\s+/g,' ').trim();
 }
 let quoted=null,tapped=null,follow=null,focus=null,askBox=null;
 /* Цитата этой фразы. Без цитаты «нет, 70» сразу после ответа с цитатой — о той же записи. */
 function takeQuote(text,mine){
  const tap=!!tapped,row=tapped||quoted,was=follow;tapped=follow=null;
  if(row){mine.prepend(marks.block(row,row.classList.contains('sc-mine')?'Ты':'Amurio Sport'));marks.quote(null);}
  else if(!was||!was.isConnected||pending||!FIX.test(text))return null;
  thread.scrollTop=thread.scrollHeight;return {row:row||was,tap};
 }
 function askMade(){
  if(!pending||askBox?.scAsk?.pending===pending)return;
  const box=[...thread.querySelectorAll(':scope>.sc-msg:not(.sc-mine)')].at(-1);if(!box)return;
  const e=about(pending.on),x=e&&[...e.sets].reverse().find(y=>y.done);
  box.scAsk={pending,key:x&&pending.field!=='exercise'?keyOf(x):null};askBox=box;
 }
 // ответ на вопрос бота: без вопроса те же слова значили бы другое
 const answered=(text,action,ctx)=>{try{return JSON.stringify(BOT.parse(text,{...ctx,pending:null}))!==JSON.stringify(action);}catch{return true;}};
 function relight(box){if(!box?.isConnected)return;if(box.scMark)box.scMark.turn=turn;box.scOptions?.querySelectorAll('[data-choice]').forEach(b=>{b.disabled=false;});}
 /* выбранные подходы — последние в упражнении, оно — текущее */
 function setFocus(list){
  const at=list.map(place).filter(Boolean),e=at[0]?.e;if(!e)return;
  const first=e.sets.indexOf(at[0].x),mine=new Set(at.map(y=>y.x)),w=state.active;
  focus={before:shot(),e,at:w.exercises.indexOf(e),order:[...e.sets],mine,hidden:null};
  const t=x=>x&&{x,set:w.exercises[x.ei]?.sets[x.si]};focus.timers=[t(w.countdown),t(w.exercisePlayer)];
  focus.hidden=e.sets.filter((x,i)=>x.done&&i>first&&!mine.has(x));
  e.sets=e.sets.filter(x=>!focus.hidden.includes(x));
  lastIndex=focus.at;lastRec={exerciseId:e.id,count:at.length};lastEdit=null;
 }
 /* отложенные подходы — на место: сразу за своим прежним соседом; новые остаются последними */
 function showAll(){
  const f=focus;if(!f?.hidden)return;
  const w=state.active,cur=w.exercises[lastIndex],gone=f.hidden;f.hidden=null;
  const now=t=>t&&{x:t,set:w.exercises[t.ei]?.sets[t.si]},timers=[w.countdown,w.exercisePlayer].map((t,i)=>t&&t===f.timers[i]?.x?f.timers[i]:now(t));
  if(!w.exercises.includes(f.e)&&gone.length)w.exercises.splice(Math.min(f.at,w.exercises.length),0,f.e);
  for(const x of gone){
   let i=f.order.indexOf(x)-1;while(i>=0&&!f.e.sets.includes(f.order[i]))i--;
   f.e.sets.splice(i<0?0:f.e.sets.indexOf(f.order[i])+1,0,x);
  }
  for(const t of timers)if(t?.set)w.exercises.forEach((e,ei)=>{const si=e.sets.indexOf(t.set);if(si>=0){t.x.ei=ei;t.x.si=si;}});
  lastIndex=cur?w.exercises.indexOf(cur):lastIndex;
 }
 // упражнение в самой фразе не названо
 const unnamed=(text,ctx)=>{try{const a=BOT.parse(text,{...ctx,active:null,lastExerciseIndex:null,lastRecord:null,pending:null});return !(a.exerciseId||a.fromId||a.items);}catch{return true;}};
 const fixes=a=>a.kind==='edit'||a.kind==='record'&&!!a.dropLast;
 /* фраза о выбранной записи: «65» и «65 на 8» — поправка, «ещё 65 на 8» — новый подход; вопросы и новые подходы видят тренировку целиком */
 function inFocus(text,action,ctx){
  if(!ctx.pending&&focus.mine?.size&&!fixes(action)&&['record','ask','offer','refuse','notFound','empty'].includes(action.kind)&&!/\?\s*$/.test(text)&&!MORE.test(text)&&(unnamed(text,ctx)||action.ask&&action.exerciseId===focus.e.id)){
   const again=BOT.parse('нет, '+text,ctx);if(fixes(again))action=again;
  }
  const n=focus.mine?.size||0,m=n&&MANY.exec(plainText(text)),want=m&&(COUNT[m[1]]||+m[1]);
  if(want&&want!==n&&want<=20)return [want<n?{kind:'remove',target:'last',count:n-want}:{kind:'copy',count:want-n},ctx];   // «было 2 подхода» о записи из трёх
  // «3 × 10 · 60 кг» — одна запись: «нет, 65» правит все её подходы; «в последнем 65» и «второй 65» — один
  if(n>1&&!ctx.pending&&action.kind==='edit'&&action.index==null&&!action.backs&&!action.on&&!/последн/i.test(text)){const done=focus.e.sets.filter(x=>x.done);action={...action,each:[...focus.mine].map(x=>done.indexOf(x))};}
  // «как его делать?», «чем заменить?» — об упражнении из цитаты
  if(!ctx.pending&&['ask','offer','refuse','notFound','help'].includes(action.kind)&&ASKS.test(text)&&unnamed(text,ctx)){
   const e=focus.e||state.active?.exercises[lastIndex],about=e&&BOT.parse(text.replace(/[?.!]+\s*$/,'').replace(/(^|\s)(?:его|ее|её|их|это|этого|этот|эту|он|она|оно)(?=\s|$)/gi,'$1')+' '+nameOf(e.id).toLowerCase()+'?',ctx);
   if(about&&!['ask','offer','refuse','notFound','help','record','plan','edit','remove'].includes(about.kind)){action=about;}
  }
  if(focus.hidden&&!fixes(action)&&!SETS.has(action.kind)||action.index!=null&&!ctx.pending){
   showAll();const full=context(),next=BOT.parse(text,full);if(next.kind===action.kind)action=next;ctx=full;
  }
  return [action,ctx];
 }
 const touches=(text,ctx)=>{const a=BOT.parse(text,{...ctx,pending:null});return BARE.test(plainText(text))||SETS.has(a.kind)||a.kind==='record'&&unnamed(text,ctx)||/^[\d\s.,]+$/.test(text);};
 function run(text,list,act){
  const was=state.active?.exercises[lastIndex],ends=()=>state.active?.exercises.map(e=>e.sets.filter(x=>x.done).length).join()||'',from=thread.lastElementChild;
  if(list)setFocus(list);
  const n=undo.length,before=ends();
  try{act?act():hear(text);}finally{
   showAll();const fresh=before!==ends()&&thread.lastElementChild&&since(from).some(b=>b.scItems?.some(i=>!i.was));focus=null;
   if(undo.length!==n||list){persist();render();fold(true);}
   const i=was?state.active?.exercises.indexOf(was):-1;if(!fresh&&i>=0)lastIndex=i;   // поправка старого подхода не делает его упражнение текущим
   lastRec=fresh?lastRec:null;lastEdit=null;
   follow=since(from).find(b=>b.scItems?.length)||null;
  }
 }
 // ответ отменили или вернули как было — вопрос снова принимает ответ
 const closed=q=>{const f=q.pending.field,x=q.key!=null&&FIELDS.includes(f)&&place(q.key)?.x;return !!q.done&&undo.length>=q.done&&!(x&&!(x[f]>0));};
 function aboutRow(text,row,tap){
  const t=plainText(text),mine=row.classList.contains('sc-mine');let boxes=[row];
  if(mine){boxes=[];for(let b=row.nextElementSibling;b&&!b.classList.contains('sc-mine');b=b.nextElementSibling)boxes.push(b);}
  const had=pending,hadBox=askBox;
  const keep=()=>{if(had&&!pending&&hadBox&&!(hadBox.scAsk&&closed(hadBox.scAsk))&&(hadBox.scAsk?.key==null||place(hadBox.scAsk.key))){pending=had;askBox=hadBox;relight(hadBox);}askMade();};   // другой открытый вопрос ждёт дальше
  // вопрос бота
  const pick=!tap&&!row.scPicked&&!(row.scAsk&&closed(row.scAsk))&&row.scPicks?.find(x=>plainText(x.label)===t),q=row.scAsk;
  if(!mine&&q&&!closed(q)){
   q.done=0;
   if(q.key!=null&&!place(q.key)){bubble(state.active?Q.gone:Q.over);return;}
   if(had!==q.pending)pending=null;
   pending=q.pending;askBox=row;
   try{run(text,q.key!=null?[q.key]:null);if(!q.done&&pending===q.pending)relight(row);}finally{if(had!==q.pending&&(!pending||pending===q.pending&&q.done)){pending=null;keep();}else askMade();}
   return;
  }
  if(!mine&&pick){pending=null;turn--;thread.lastElementChild.remove();tapped=row;pick.run();keep();return;}
  if(!mine&&!tap&&(q||row.scPicks)&&(/^[\d\s]+$/.test(t)||row.scPicks?.some(x=>plainText(x.label)===t))){bubble(Q.closed);return;}
  // запись
  const items=boxes.flatMap(b=>b.scItems||[]),live=items.filter((x,i)=>place(x.key)&&items.findIndex(y=>y.key===x.key)===i),ex=boxes.flatMap(b=>b.scEx||[]),undoB=boxes.map(b=>b.scUndo).find(b=>b&&!b.disabled&&b.isConnected);
  const own=!had||!askBox?.scAsk||live.some(x=>x.key===askBox.scAsk.key);if(!own)pending=null;   // вопрос о другой записи эту фразу не съедает
  const done=()=>{own?askMade():keep();};
  if(BACK.test(t)&&live.length&&live.every(x=>x.was)){
   remember();for(const x of live)Object.assign(place(x.key).x,x.was);persist();render();
   const box=bubble('Вернул как было');for(const x of live){const p=place(x.key);line(box,BOT.confirmLine({kind:'record',exerciseId:p.e.id,sets:[p.x]},context(),[shownSet(p.x)]));}
   withUndo(box,'Отменить');follow=box;done();return;
  }
  if(!live.length&&(BACK.test(t)||BARE.test(t))&&undoB){
   if(!undoB.scOwn&&undo.length!==undoB.scUndoAt){bubble(Q.later);done();return;}
   undoB.click();bubble('Отменено');done();return;
  }
  if(!live.length){
   const ei=ex.length===1?state.active?.exercises.findLastIndex(e=>e.id===ex[0]):-1;
   if(ei>=0){run(text,null,()=>{lastIndex=ei;focus={mine:null,hidden:null};hear(text);});done();return;}
   if(ex.length<2&&touches(text,context())){bubble(items.length?state.active?Q.gone:Q.over:Q.none);done();return;}
   if(row.scAsked!==undefined)asked=row.scAsked;
   follow=null;plain(text);done();return;
  }
  const groups=[...new Set(live.map(x=>place(x.key).e))],of=e=>live.filter(x=>place(x.key).e===e).map(x=>x.key);
  const go=e=>{
   if(BARE.test(t))run(text,of(e),()=>{pending=null;answer({kind:'remove',target:'last',count:of(e).length},context());});
   else run(text,of(e));
   done();
  };
  if(groups.length===1){go(groups[0]);return;}
  if(BARE.test(t)&&/(?:^| )(?:все|их)(?= |$)/.test(t)){for(const e of groups)if(state.active?.exercises.includes(e))go(e);return;}
  const full=context(),names=[{...full,pending:null},{...full,active:null,lastExerciseIndex:null,pending:null}].map(c=>{try{const a=BOT.parse(text,c);return a.exerciseId||a.on;}catch{return null;}}),named=!unnamed(text,full);
  const hit=(named||names[1])&&groups.find(e=>names.includes(e.id));
  if(hit){go(hit);return;}
  if(named||!touches(text,full)&&!FIX.test(text)&&!/\?\s*$|^(?:а\s+)?(?:сколько|какой|как|когда)(?=\s)/i.test(text)){plain(text);done();return;}
  const ask=bubble(Q.which);choices(ask,groups.map(e=>[nameOf(e.id),e]),(e,label)=>{turn++;lockChoices();bubble(label,true);if(state.active?.exercises.includes(e)&&of(e).length)go(e);else bubble(Q.gone);});
 }
 const shownSet=x=>{const o={type:x.type};for(const k of FIELDS)o[k]=x[k]>0?x[k]:null;return o;};
 function plain(text){const from=thread.lastElementChild;hear(text);painLine(text,from);}
 /* ---------- разговор ---------- */
 let asked=null;   // прошлый вопрос о записях
 function say(text,shown=text){
  window.HappySecond?.next();   // прошлую фразу ещё читает Haiku — её прежний ответ встаёт на место
  turn++;lockChoices();const mine=bubble(shown,true),q=takeQuote(text,mine);
  // беда — раньше любых подходов, вопросов и «остановись и отдохни», по всей фразе: текст по её виду с номером и первые шаги (карта ситуаций 219)
  const help=helpText(text);if(help){showStart(bubble(help));return;}
  if(q){aboutRow(text,q.row,q.tap);return;}   // ответ на выбранное сообщение; Haiku его не читает: цитаты она не видит
  if(pillSaid(text))return;
  const whole=text;try{tell();}finally{askMade();second(whole,mine);}
  function tell(){
  text=BOT.goOn?.(text)||text;
  const K=window.HappyKnow;let x=K?.beside?.(text);if(!x?.about&&!x?.sick&&K?.medical?.(text))x=null;   // жалоба или анализ — вопрос рядом с подходом не разбираем
  let two=BOT.factAsk?.(text,context(),x);   // «жим 60 на 10, а сколько было в прошлый раз?» — записать, потом ответить (bot/commands-s15.js)
  if(two?.know!=null&&window.HappyKnowledge?.hurts?.(two.fact)&&!besideCard(text,two,x))two=BOT.factAsk(text,context());   // болит, а справки об этом нет: ответ прежний
  if(two){
   const done=!x?.habit;   // «обычно жму 60 на 10, сколько отдыхать» — привычка: ответить, подход не писать
   if(done&&!two.last)hear(two.fact);if(two.know==null||!besideKnow(text,two,x))hear(two.ask);if(done&&two.last)hear(two.fact);return;
  }
  const from=thread.lastElementChild;hear(text);painLine(text,from);
  }
 }
 /* Второй слой (Астамур, «Только непонятые», 28.12.2026): правила фразу не поняли — её читает Haiku, показывает бот (shared/happy-second.js).
    Открытый вопрос бота, помощь и справка сюда не попадают. Части фразы, которые уже записаны, второй раз не пишем. */
 const UNREAD=/^(?:Я записываю подходы|Ничего не записал|В справочнике нет|Не понял|Не разобрал|Этого я пока не знаю|Здесь только тренировки)/;
 const since=from=>{const all=[...thread.children];return all.slice(all.indexOf(from)+1);};
 // писать нечего (план, чужой подход) или такого нет, а фраза длинная: в рассказе мог остаться вопрос или беда — Haiku читает и её, но записать не может
 const HALF=/^(?:Это не твой подход|Не записываю, пока не сделано|Этого упражнения в прошлых тренировках нет|Прошлых тренировок в журнале нет)/;
 const unread=(nodes,what=UNREAD)=>nodes.filter(n=>n.classList.contains('sc-msg')&&what.test(n.textContent)).flatMap(n=>n.scOptions?[n,n.scOptions]:[n]);
 function second(text,mine){
  const S=window.HappySecond;if(!S?.on('sport'))return;
  const news=since(mine),half=S.long(text)?unread(news,HALF):[],old=half.length?half:unread(news);
  if(!old.length||pending||queue.length)return;
  S.look({app:'sport',text,old,part:!!half.length||news.length>old.length,account:window.SportData?.account,names:()=>[],
   wait:t=>bubble(t),alive:()=>mine.parentNode===thread,drop:nodes=>{for(const n of nodes)n.remove();},
   help:(kind,raw)=>{const k=window.HappyKnow.card('crisis','sport','ru',{help:kind,raw});if(k)showStart(bubble([k.title,...k.lines].join('\n\n')));},
   card:(id,raw)=>{const k=window.HappyKnow.card(id,'sport','ru',{raw});if(k)fact(k);},
   say:(phrase,rest)=>{const last=thread.lastElementChild;hear(phrase);const fresh=since(last),lost=rest?[]:unread(fresh);for(const n of lost)n.remove();return fresh.length>lost.length;}});
 }
 /* Подход записан, рядом вопрос: свои записи, технику и замену показывает Sport сам, остальное — база знаний. Не знает и она — так и говорит,
    но без «Ничего не записал»: подход-то записан */
 function besideCard(text,two,x){const K=window.HappyKnow,pick=q=>K.answer(q,'sport');return K.besideFind(text,x,pick)||K.besideFind(text,x,pick,two.name);}
 function besideKnow(text,two,x){
  const K=window.HappyKnow,shown=k=>fact(x?.habit?k:K.noted(k));
  // названа болезнь, беременность или лекарство: ответ тот же, что на один вопрос с ними, — справка об этом или «к врачу», а не норма для здорового (25.12.2026)
  if(x?.about||x?.sick){const q=x.sick?text:x.ask,k=!x.sick&&two.know&&K.answer(two.know,'sport')||K.answer(q,'sport');return k?shown(k):know(!x.sick&&two.know||q,true,true);}
  const sure=two.know&&K.answer(two.know,'sport');if(sure)return shown(sure);
  const a=BOT.parse(two.ask,context());if(BOT.LOOKS.has(a.kind)||BOT.ownShow(a,two.ask,state.active)||a.kind==='advice')return false;
  const k=besideCard(text,two,x);if(k)return shown(k);
  know(two.ask,true,true);const last=thread.lastElementChild,none=K.SAY[K.lang()].none;if(!x?.habit&&last?.textContent===none)last.textContent=none.split(/(?<=\.)\s/)[0];
  return true;
 }
 /* Беды в словах нет, бот фразу не понял, а в ней боль, кровь или температура: под ответом ещё строка, куда звонить
    (Астамур, «Да, как в документе», 24.12.2026). from — облачко человека, раньше него не ищем. */
 const LOST=/^(?:Я записываю подходы|Ничего не записал|В справочнике нет|Справки |Не понял|Не разобрал|Еду ведёт|Здесь только тренировки)/;
 function painLine(text,from){
  const s=window.HappyKnow?.pain?.(text);if(!s)return;
  for(let b=thread.lastElementChild;b&&b!==from;b=b.previousElementSibling)if(b.classList.contains('sc-msg')&&LOST.test(b.textContent)){b.append('\n'+s);thread.scrollTop=thread.scrollHeight;return;}
 }
 /* О лекарстве, которое человек уже пьёт, — справка базы раньше своих команд: «пропустил таблетку, что делать» было пропущенным занятием,
    «таблетки, которые пью каждый день» — планом недели. Подход, прогулка, замер и команда из той же фразы — как сказанные отдельно: сначала
    записать, потом ответить, а если Sport сам о них спрашивает, его вопрос последний. Чего он не пишет — названо (Астамур, «Показывать справку», 25.12.2026) */
 function pillSaid(text){
  const ctx=context();let k=null;
  try{k=!ctx.pending&&!BOT.ownShow(BOT.parse(text,ctx),text,state.active)&&window.HappyKnow?.medicine?.(text,'sport','',true);}catch{}
  if(!k)return false;
  const mine=k.rest.filter(x=>BOT.ownFact(x,ctx)),own=mine.join(', '),last=own&&BOT.ownFact(own,ctx)==='last',note=BOT.notOwn(k.told?k.missed:'',k.rest.filter(x=>!mine.includes(x)));
  if(own&&!last)hear(own);
  asked=null;fact(k);if(note)bubble(note);
  if(last)hear(own);
  return true;
 }
 function hear(text){
  let ctx=context(),action;lastRec=lastEdit=null;
  try{action=BOT.parse(text,ctx);if(action.kind==='ask'&&action.buttons&&!action.said)action.said=text;   // said — кусок длинной диктовки
   if(focus)[action,ctx]=inFocus(text,action,ctx);
   if(ctx.pending&&askBox?.scAsk&&answered(text,action,ctx))askBox.scAsk.done=undo.length+1;
  }catch(err){bubble('Не разобрал. Скажи, например, «присед 60 на 10».');return;}
  if(action.kind==='s2_removeSet'&&!action.exerciseId&&action.index>0&&(state.active?.exercises[lastIndex]?.sets||[]).filter(s=>s.done).length>=action.index)action={kind:'remove',target:'last',index:action.index-1};   // «убери первый подход» — то же, что «удали первый»
  // фраза записана в базе слово в слово — её ответ раньше своих команд: «что делать при обмороке», «съел неизвестный гриб, что делать»,
  // «каждый час делать паузу это правильно» — вопрос, а не час отдыха; что Sport оставляет себе — bot/commands-s15.js (24.12.2026)
  const known=!ctx.pending&&!BOT.ownShow(action,text,state.active)&&window.HappyKnow?.first?.(text,'sport',null,null,!BOT.ownStory(action,text));if(known){asked=null;fact(known);return;}
  // «Уже сделал или только добавить?», «Помнишь точнее?», вопрос о записи прошлого дня ждут только следующую фразу
  if(ctx.pending&&(ctx.pending.record||ctx.pending.pastId||ctx.pending.vague||ctx.pending.field==='either'))ctx.pending=pending=null;
  asked=BOT.LOOKS.has(action.kind)?{text,action}:['refuse','offer','ask'].includes(action.kind)&&asked&&!asked.late?{...asked,late:true}:null;   // «а в пятницу?», «а присед?» — только сразу после вопроса (bot/commands-s15.js)
  if(action.kind!=='s10_status')window.SportBotExtra?.statusDone?.(action.kind);   // уточнение «а в тяге?» — только сразу после вопроса о тренировке
  // вопрос о записях Day и Meal, который правила Sport не разобрали, — к общему журналу дня (21.12.2026, shared/happy-journal.js)
  if((action.kind==='offer'||action.kind==='refuse')&&!ctx.pending){const j=journalAnswer(action.asked||text);if(j){asked={text:action.asked||text,action:{kind:'journal'}};const box=bubble(j.title);for(const l of j.lines)line(box,l);return;}}
  // знание правил («как недосып влияет на тренировку») и вопрос, которого правила не знают: ответ, а не запись (21.12.2026, shared/happy-know.js)
  // «мне 14, пропустил таблетку, что делать» — к врачу, а не «в справочнике нет упражнения»
  if(action.kind==='notFound'&&!ctx.pending&&window.HappyKnow?.medical?.(text)&&know(text,false))return;
  // названа болезнь, лекарство или беременность — базу спрашиваем словами человека: «можно ли тренироваться каждый день при диабете» короче без диабета, но это уже норма для здорового (24.12.2026)
  const sick=!!window.HappyKnowledge?.health?.(text);
  if(['offer','refuse','help'].includes(action.kind)&&!ctx.pending&&know(!sick&&action.query||text,action.kind!=='help',action.question||sick&&window.HappyKnowledge.isQuestion(text)))return;   // question — вопрос о технике с названием упражнения (bot/commands-s11.js); query — тот же вопрос словами базы (bot/commands-s15.js)
  // вопрос без знака вопроса, на который есть справка («норма сна для взрослого», «через сколько недель виден результат»), — не «это в Amurio Day» и не сводка за неделю (24.12.2026)
  if((action.kind==='s11_say'&&action.what==='other'||action.kind==='s15_period')&&!ctx.pending&&window.HappyKnowledge?.exact?.(text)&&know(text,false))return;
  // «Справки о тренировках при высоком давлении у меня нет. Спроси врача.» — теперь справка в базе есть; можно ли начинать, там тоже решает врач (24.12.2026)
  if(action.kind==='s11_say'&&action.what==='doctor'&&!ctx.pending&&(know(text,false)||action.query&&know(action.query,false)))return;
  // «сколько отдыхать?», когда перерыв не идёт, — вопрос о паузе между подходами, а не об остатке перерыва
  if(action.kind==='s10_status'&&action.what==='rest'&&!/остал|ещ[её]/i.test(text)&&!(state.active?.countdown?.kind==='rest'&&!state.active.countdown.finished)&&know(sick?text:'сколько отдыхать между подходами',sick))return;
  if(action.eaten&&/\?|(?:^|[,.;!]\s*|\s)(?:что|чем|как|можно|нужно|надо ли|сколько|почему|когда|опасно|вредно)(?=\s|$)/i.test(text)&&know(text,true,true))return;   // «съел хлеб с плесенью, что будет» — вопрос, а не «здесь только тренировки»
  if(action.kind==='s9_source'&&!action.exerciseId&&know(text,false))return;   // «дай источник» сразу после справки — источники этой справки, а не вопрос об упражнении
  const from=thread.lastElementChild,look=asked;answer(action,ctx);
  if(look)for(const b of since(from))b.scAsked=look;   // «а присед?» в ответ на этот ответ — о том же вопросе
 }
 /* Слова о беде узнают общие правила Day, Meal и Sport (shared/happy-knowledge.js, карта ситуаций 132–134). Острая жалоба на тренировке
    получает свой текст (healthNote): «кружится голова» словарь бедой не считает. «Больше не могу» посреди тренировки — о подходе, а не о жизни.
    Тексты (Астамур, «Да, как в документе», 24.12.2026) и первые шаги одни на Day, Meal и Sport. */
 function helpText(text){
  const K=window.HappyKnowledge;if(!K?.crisis?.(text)||state.active&&/^\s*(?:(?:я|вс[её]|ну)[,\s]+)*больше не могу[\s.!…]*$/i.test(text))return '';
  const a=window.HappyKnow.answer(text,'sport');return [a.title,...a.lines].join('\n\n');
 }
 /* Астамур 21.12.2026: «Как недосып влияет на качество тренировки — это наша тема»; где знаний нет — «хайку отправить» и собирать
    вопросы. Знание — ответ с источниками; нет знания, а фраза — вопрос: записи нет, ответ модели (если страница её дала) или
    «пока не знаю». Ответ модели кладётся текстом на место «Ищу ответ…». */
 function fact(k){const box=bubble([k.title].concat(k.lines).join('\n'));if(k.sources.length)hint(box,k.sourcesWord+': '+k.sources.map(s=>s.t).join('; '));return true;}
 function know(text,gapOk,asked){
  const K=window.HappyKnow;if(!K)return false;
  const about=K.medical?.(text);if(about){bubble(about.title);return true;}   // симптом, анализ, доза: к врачу, а не соседняя справка
  const k=K.answer(text,'sport');
  if(k)return fact(k);
  if(!gapOk||!(asked||K.isQuestion(text,true)))return false;
  let box=null;
  const first=K.gap(text,'sport',r=>{if(!box)return;box.textContent=r.lines.join('\n');if(r.sources&&r.sources.length)hint(box,r.sourcesWord+': '+r.sources.map(s=>s.t).join('; '));if(r.note)hint(box,r.note);box.classList.remove('sc-live');thread.scrollTop=thread.scrollHeight;});
  box=bubble(first.lines.join('\n'));if(first.wait)box.classList.add('sc-live');
  return true;
 }
 /* Записи соседей (Астамур 21.12.2026: «видны все отметки всех 3 приложений»): сон и отметки Day, еда и добавки Meal, свои
    тренировки — из витрин; связь с соседом выключена — его записей бот не называет. Только читает. */
 function journalAnswer(text){
  const J=window.HappyJournal,S=window.SportData;if(!J||!S?.signedIn?.()||!S.store)return null;
  const read=f=>{try{return f();}catch{return null;}};
  const feed=read(()=>S.store.neighbor('day','feed').all())||[],meal=read(()=>HappyFood.summary(S.store.neighbor('meal','summary').all())),own=read(()=>S.store.doc('summary').all())||[];
  const links=typeof SportAppLinks!=='undefined'?SportAppLinks.list():null;
  return J.answer(text,{self:'sport',today:dayNow(),hour:+String(localNow()).slice(11,13),linked:a=>typeof SportAppLinks==='undefined'||SportAppLinks.on(a),
   events:d=>J.day(d,{day:feed,meal,sport:own},links,'sport'),mealDay:d=>meal&&meal.days[d]||null});
 }
 /* Длинная диктовка (22.12.2026): что бот не смог отнести к упражнению («тяга 50 на 10» — какая?), он спрашивает по одному после записи.
    Человек пошёл дальше — незаписанное названо, молча не теряется. */
 let queue=[];
 const WRITES=new Set(['record','edit','copy','remove','nextWeight','replaceExercise','rest']);
 const which=said=>'«'+said+'»: какое упражнение?';
 function later(list){
  for(const x of list||[]){
   if(x.kind==='ask'){queue.push(x);continue;}
   ownButton(bubble('Не записал «'+x.said+'»: такого упражнения нет в справочнике.'),x.name);
  }
 }
 function nextLater(kind){
  if(!queue.length)return;
  if(kind==='undo'){queue=[];return;}
  if(pending)return;
  if(WRITES.has(kind)){const x=queue.shift();answer({...x,question:which(x.said)},context());return;}
  const left=queue.map(x=>'«'+x.said+'»').join(', ');queue=[];bubble('Не записано: '+left+'.');
 }
 function ownButton(box,name){button(box,R().createOwn,()=>{close();customExercise();setTimeout(()=>{const n=document.querySelector('#exercise-form [name=name]');if(n&&!n.value)n.value=name||'';},0);});}
 function answer(action,ctx){reply(action,ctx);nextLater(action.kind);}
 function reply(action,ctx){
  const r=R();
  switch(action.kind){
   case 'empty':return;
   case 'record':{
    if(!action.exerciseId||action.needs==='exercise'){pending={field:'exercise',values:action.sets?.[0]||{}};bubble(r.askExercise);return;}
    remember();pending=null;
    const sets=record(action),lines=[[action,sets]];let next=action.next;lastRec=next?null:{exerciseId:action.exerciseId,count:sets.length};
    while(next){if(next.kind==='record')lines.push([next,record(next)]);else change({...next,next:null},context());next=next.next;}   // остаток цепочки пишет этот цикл, а не BOT.apply
    persist();render();fold(true);
    const box=bubble(action.dropLast?'Исправлено':'Записано');for(const [a,w] of lines)line(box,BOT.confirmLine(a,context(),w));   // у каждого упражнения своя строка (22.12.2026)
    if(action.from)hint(box,{past:'Числа как в прошлый раз.',plan:'Числа из программы.',same:'Числа как в прошлом подходе.'}[action.from]);   // «сделал жим» без чисел (Астамур 22.12.2026)
    const past=lines.filter(([a])=>a.weightFromPast);
    if(past.length)hint(box,'Вес — как в прошлый раз'+(lines.length>1?': '+past.map(([a])=>nameOf(a.exerciseId)).join(', '):'')+'.');
    if(action.pace)hint(box,'Посчитано по темпу '+action.pace+' на километр.');
    for(let x=action.next;x;x=x.next)if(x.kind==='rest'&&x.between>1&&x.seconds)hint(box,'Отдых между подходами '+clock(x.seconds)+'.');   // «два по 5, отдых между ними полторы минуты» (23.12.2026)
    if(action.effort)window.SportBotExtra?.effortNote?.(action.effort,box,ui);
    window.SportBotExtra?.settingsNote?.(lines,box,ui);   // скорость, наклон, сопротивление, стиль плавания — в заметку (22.12.2026)
    withUndo(box,'Отменить');
    later(action.later);
    if(action.ask){
     pending=action.ask.pending||{field:action.ask.field,target:'last'};
     const q=bubble(action.ask.question);
     askChoices(q,action.ask);
    }
    if(action.also&&!(action.alsoQuery&&know(action.alsoQuery,false)))bubble(action.also);   // «жим 80 на 8, давление 150, можно ещё?» — подход записан, ответ следом
    return;
   }
   case 'plan':{
    const started=!state.active;remember();pending=null;
    const made=planRun(action);persist();render();fold(true);
    if(!made.length&&!started){undo.pop();bubble(action.missing?.length?'В справочнике нет: «'+action.missing.join('», «')+'»':'Тренировка уже идёт. Скажи подход, например «присед 60 на 10».');return;}
    const box=bubble(!made.length?r.planEmpty:started?r.planStarted:r.planAdded);
    for(const m of made){if(m.past){const s=m.past.map(q=>{const o={type:q.type};for(const k of ['weight','reps','seconds','distance'])o[k]=q[k]>0?q[k]:null;return o;});line(box,BOT.confirmLine({kind:'record',exerciseId:m.x.exerciseId,sets:s},context(),s));continue;}
     const x=m.x,parts=[nameOf(x.exerciseId),setsWord(m.n)];
     if(x.reps!=null)parts.push('по '+x.reps);if(x.weight!=null)parts.push(x.weight+(typeof isStepLoad==='function'&&isStepLoad(x.exerciseId)?' ступ.':' кг'));if(x.seconds!=null)parts.push(clock(x.seconds));
     if(x.rest!=null)parts.push('перерыв '+clock(x.rest));line(box,parts.join(' · '));}
    if(action.missing?.length)hint(box,'В справочнике нет: «'+action.missing.join('», «')+'»');
    if(made.some(m=>m.past))hint(box,'Числа с прошлого раза, подходы не отмечены. Сделал — скажи «готово» или свои цифры.');
    else if(made.length)hint(box,'Говори подходы, например «60 на 10». Закончить — «закончи тренировку».');
    withUndo(box,'Отменить');
    return;
   }
   case 'edit':case 'copy':case 'remove':case 'nextWeight':{
    if(!state.active){bubble('Тренировка ещё не начата. Скажи подход, например «присед 60 на 10».');return;}
    remember();const model=change(action,ctx);
    if(model.reply&&model.reply!=='Вернуть'){undo.pop();bubble(model.reply);return;}
    // что убрано: одно значение, несколько последних, подход в названном упражнении (22.12.2026)
    const rm=model.removed||[],ex=state.active.exercises[lastIndex];
    const gone=!rm.length||!ex?'':rm.length>1?nameOf(ex.id)+' · '+setsWord(rm.length):BOT.confirmLine({kind:'record',exerciseId:ex.id,sets:rm},context(),rm.map(x=>{const o={type:x.type};for(const k of ['weight','reps','seconds','distance'])o[k]=x[k]>0?x[k]:null;return o;}));
    pending=model.pending||null;if(!focus?.hidden){persist();render();}
    const box=bubble(action.kind==='remove'?'Убрано':action.kind==='nextWeight'?'Готово':action.kind==='copy'||action.answer?'Записано':'Исправлено');
    const at=model.edited!=null?model.edited:action.index,many=model.editedCount>1;
    if(action.kind==='nextWeight')line(box,nextLine());else line(box,action.kind==='remove'?gone:many?editedLine(model.editedAll,action.on):lastLine(at,action.on)+(at!=null&&action.index!=null?' · подход '+(at+1):''));
    if(action.kind==='copy'&&action.count>1)hint(box,'Таких подходов добавлено: '+action.count+'.');
    withUndo(box,action.kind==='remove'?'Вернуть':'Отменить');
    if(action.pace)hint(box,'Посчитано по темпу '+action.pace+' на километр.');
    if(action.effort)window.SportBotExtra?.effortNote?.(action.effort,box,ui);
    if(action.settings)window.SportBotExtra?.settingsNote?.([[{...action,exerciseId:state.active.exercises[lastIndex]?.id},[1]]],box,ui);
    if(action.kind==='edit'&&action.index!=null&&!action.exerciseId)lastEdit=action.index;
    if(action.then==='finish'){answer({kind:'finish'},context());return;}      // «закончим, я шла 1 час 15 минут»
    // следующий спорный подход: «6 или 5?» (22.12.2026)
    if(action.ask){const q=bubble(action.ask.question);
     askChoices(q,action.ask);}
    return;
   }
   case 'undo':{
    // отменяется последнее действие, как его кнопкой «Отменить»: после паузы — пауза, а не прошлый подход (аудит 22.12.2026)
    lockChoices();
    while(undoBtns.length){
     const b=undoBtns.pop();if(b.disabled||!b.isConnected)continue;
     const box=b.scBox,head=box?.firstChild?.textContent.trim()||'',row=box?.querySelector('strong')?.textContent.trim();
     b.click();if(!b.disabled)continue;                                   // отменять по этой кнопке уже нечего
     const done=bubble('Отменено');line(done,row&&/^(?:Записано|Исправлено|Убрано|Заменено|Подход убран)/.test(head)?row:head);return;
    }
    const snap=undo.pop();if(!snap){bubble('Нечего отменить');return;}
    restore(snap);bubble('Отменено');return;
   }
   case 'ask':{
    if(action.later){later(action.later);if(action.pending?.field==='exercise'&&action.said)action={...action,question:which(action.said),later:null};}
    pending=action.pending||null;const q=bubble(action.question);
    if(action.picks?.length){choices(q,action.picks.map(([label,said])=>[label,said]),(said,label)=>say(said,label));return;}   // «Уже сделал или только добавить?»
    // «10 или 8?» (проба 12 бесед, 22.12.2026): кнопки — числа, ответ идёт в спрошенное поле
    if(action.values?.length){const u=pending?.field==='seconds'?' с':'';choices(q,action.values.map(v=>[String(v).replace('.',',')+u,v]),v=>say(String(v)+(u?' секунд':''),String(v).replace('.',',')+u));return;}
    if(action.buttons?.length)choices(q,action.buttons.map(id=>[nameOf(id),id]),(id,label)=>{turn++;lockChoices();takeQuote('',bubble(label,true));pending=null;const c={...context(),pending:null,chosenId:id};answer(BOT.parse(action.said,c),c);});
    return;
   }
   case 'notFound':{
    ownButton(bubble(r.notFound+(action.name?': «'+action.name+'»':'')),action.name);
    return;
   }
   case 'health':{pending=null;bubble(action.reply);return;}
   case 'advice':{
    const box=bubble(action.previous?.length?action.reply:'Сколько брать, решаешь ты. Прошлых подходов здесь нет.');
    for(const p of action.previous||[]){const s={type:p.type};for(const k of ['weight','reps','seconds','distance'])s[k]=p[k]>0?p[k]:null;line(box,BOT.confirmLine({kind:'record',exerciseId:action.exerciseId,sets:[s]},ctx,[s]));}   // без «0 м · 0:00» у силовых (22.12.2026)
    return;
   }
   case 'removeExercise':case 'replaceExercise':{
    // задание 2 (19.12.2026): те же функции, что «Убрать упражнение» и «Заменить упражнение» руками
    if(!state.active){bubble('Тренировка не идёт.');return;}
    const list=state.active.exercises;let ei=-1;
    const id=action.kind==='removeExercise'?action.exerciseId:action.fromId;
    for(let i=list.length-1;i>=0;i--)if(list[i].id===id){ei=i;break;}
    if(ei<0){bubble(id?'«'+nameOf(id)+'» в этой тренировке нет.':'Какое упражнение?');return;}
    if(action.kind==='replaceExercise'&&!action.toId){bubble('На какое упражнение заменить «'+nameOf(id)+'»?');return;}
    remember();pending=null;
    if(action.kind==='removeExercise'){deleteWorkoutExercise(ei);lastIndex=null;persist();render();const box=bubble('Убрано из тренировки');line(box,nameOf(id));withUndo(box,'Вернуть');return;}
    if(!replaceWorkoutExercise(ei,action.toId)){undo.pop();bubble('Не получилось заменить.');return;}
    lastIndex=ei;const box=bubble('Заменено');line(box,nameOf(id)+' → '+nameOf(action.toId));withUndo(box,'Отменить');return;
   }
   case 'rest':{
    // перерыв у подхода, как «Время перерыва» руками (set-rest.js: restSeconds)
    if(!state.active){bubble('Тренировка не идёт. Перерыв ставится у подхода в тренировке.');return;}
    const list=state.active.exercises;let ei=-1;
    if(action.exerciseId){for(let i=list.length-1;i>=0;i--)if(list[i].id===action.exerciseId){ei=i;break;}}
    else ei=lastIndex??lastDoneIndex()??-1;
    const e=list[ei];if(!e||!e.sets.length){bubble(action.exerciseId?'«'+nameOf(action.exerciseId)+'» в этой тренировке нет.':'К какому упражнению поставить перерыв?');return;}
    const n=Math.max(1,Math.min(3600,Math.round(action.seconds||0)));if(!action.seconds){bubble('Сколько перерыв? Например «отдых 2 минуты».');return;}
    remember();
    let si=-1;for(let i=e.sets.length-1;i>=0;i--)if(e.sets[i].done){si=i;break;}
    const targets=si>=0?[si]:e.sets.map((_,i)=>i);                 // нет отмеченных — всем подходам, как в плане
    for(const i of targets){const s=e.sets[i];if(typeof changePlayerRest==='function'&&si>=0)changePlayerRest(ei,i,n);s.restSeconds=n;s.restDone=false;}
    state.lastRestSeconds=n;lastIndex=ei;persist();render();
    const box=bubble('Перерыв '+clock(n));line(box,nameOf(e.id)+(si>=0?' · после подхода '+(si+1):' · '+setsWord(targets.length)));withUndo(box,'Отменить');return;
   }
   default:{
    // умения задания 2 (19.12.2026): обработчики в src/bot-extra-*.js, по kind действия
    const extra=window.SportBotExtra?.[action.kind];
    if(extra)return extra(action,ctx,ui);
    bubble(action.reply||r.offer);
   }
  }
 }
 /* для src/bot-extra-*.js: те же облачка, кнопки и «Отменить», что у записи подходов */
 function undoWith(box,text,fn){const b=button(box,text,function(){if(this.disabled)return;fn();dropOptions(box);line(box,'Отменено');this.disabled=true;});b.classList.add('sc-undo');undoBtns.push(b);b.scOwn=true;box.scUndo=b;return b;}
 const ui={bubble,line,hint,button,choices,lockChoices,dropOptions,withUndo,undoWith,remember,restore,nameOf,context,close,say:(t,shown)=>say(t,shown),
  save:()=>{persist();render();},replies:R,clock,setsWord,next:()=>{turn++;},answer:a=>answer(a,context())};

 /* микрофон в нижнем меню открывает чат (вместо листа «Записать словами»); открытый чат — курсор в поле */
 document.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-action="voice"]');if(!b||b.closest('#sport-chat,.sc-compose'))return;
  ev.preventDefault();ev.stopImmediatePropagation();
  // запись голосом как в Meal (Астамур 18.12, карточка): bot-voice.js; где телефон не распознаёт речь — курсор в поле
  const voice=window.SportBotVoice;
  if(root&&!root.hidden){if(voice?.can())voice.toggle();else field.focus();return;}
  open();if(voice?.can()){field.blur();voice.start();}
 },true);
 // во время записи шар «Отправить» — «Стоп»
 document.addEventListener('click',ev=>{if(!ev.target.closest?.('.sc-compose .sc-send')||!window.SportBotVoice?.on())return;ev.preventDefault();ev.stopImmediatePropagation();window.SportBotVoice.stop();},true);
 /* ответ бота на последнюю фразу — текстом, без кнопок (его читает голос) */
 function lastReply(){
  const all=[...thread.querySelectorAll('.sc-msg')];let i=all.length;while(i>0&&!all[i-1].classList.contains('sc-mine'))i--;
  return all.slice(i).map(m=>{const c=m.cloneNode(true);c.querySelectorAll('.sc-options,small').forEach(x=>x.remove());return [...c.childNodes].map(n=>n.textContent.trim()).filter(Boolean).join('. ');}).join('. ');
 }
 /* живой текст по ходу речи — своё облачко, которое потом заменит отправленная фраза */
 let live=null;
 function liveSet(t){if(!t)return;if(!live){live=bubble(t,true);live.classList.add('sc-live');}else{live.textContent=t;thread.scrollTop=thread.scrollHeight;}}
 function liveDrop(){live?.remove();live=null;}
 function note(t){const last=thread.lastElementChild;if(last&&last.dataset.note===t)return;const b=bubble('');b.dataset.note=t;hint(b,t);}   // одна и та же подсказка подряд — один раз
 window.SportBotChat={open,close,say,lastReply,liveSet,liveDrop,note,isOpen:()=>!!root&&!root.hidden};
})();
