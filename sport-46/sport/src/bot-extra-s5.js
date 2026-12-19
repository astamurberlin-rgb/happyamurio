/* Чат бота Sport · умения пачки S5: обработчики действий s5_… (разбор — bot/commands-s5.js). Всё — теми же функциями, что рука:
   · замеры — HappyMeasurements.compose + saveChanges в документ body (как X.measure), только дата — названная; сравнение — чтение списка;
   · поиск и фильтры — filteredExercises() с теми же переключателями каталога (category, libraryMuscle, librarySport), карточка — нажатие «exercise-detail»;
   · в программу — workoutItemFromExercise + storeSportTemplate (как форма «Куда добавить»); своё упражнение — форма customExercise(), заполнить и отправить.
   Claude · 19.12.2026 */
(()=>{
 const X=window.SportBotExtra=window.SportBotExtra||{};
 const copy=x=>x==null?x:JSON.parse(JSON.stringify(x));
 const low=s=>String(s||'').toLowerCase().replaceAll('ё','е').trim();
 const quiet=()=>{const t=document.querySelector('#toast-root');if(t)t.innerHTML='';};
 const picked=(ui,fn)=>(v,label)=>{ui.next();ui.lockChoices();ui.bubble(label,true);fn(v);};
 const byDate=(a,b)=>String(a.date).localeCompare(String(b.date));
 const unit=k=>k==='weight'?'кг':'см';

 /* ---------- дата из действия: ago / weekday / day ---------- */
 function today(){const d=new Date(),p=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate());}
 function dayOf(a){
  const t=today();
  if(a.ago!=null)return plusDays(t,-a.ago);
  if(a.weekday)for(let i=1;i<=7;i++){const d=plusDays(t,-i);if(new Date(d+'T12:00:00Z').getUTCDay()===a.weekday%7)return d;}
  if(a.day){let d=t.slice(0,4)+'-'+a.day;if(d>t)d=(+t.slice(0,4)-1)+'-'+a.day;const x=new Date(d+'T12:00:00Z');return !isNaN(x)&&x.toISOString().slice(0,10)===d?d:null;}
  return null;
 }

 /* ---------- замеры: общий вход и общая запись ---------- */
 function body(ui){
  const HM=window.HappyMeasurements;if(!HM){ui.bubble('Замеры сейчас недоступны.');return null;}
  if(!SportData.signedIn()){ui.close();SportData.askSignIn();return null;}
  const doc=SportData.store.doc('body');if(doc.newer){ui.bubble(HM.NEWER);return null;}
  return {HM,doc,names:Object.fromEntries(HM.FIELDS)};
 }
 const reason=(HM,e)=>e&&e.code==='newer'?HM.NEWER:(e&&e.message)||'ошибка записи';
 function write(ui,b,date,fields,title,note){
  const {HM,doc,names}=b,keys=Object.keys(fields),s=HM.read(doc.all()),before=s.list.find(m=>m.date===date)||null,was=copy(before);let m,w;
  try{m=HM.compose(s,date,fields,before);w=doc.putMany(HM.saveChanges(s,m,before?before.date:undefined));}catch(e){ui.bubble(reason(HM,e));return;}
  const box=ui.bubble(title);ui.line(box,dateLabel(date));
  for(const k of keys)ui.line(box,names[k]+' '+fmt(m.values[k])+' '+unit(k));
  if(note)ui.hint(box,note);
  ui.undoWith(box,'Отменить',()=>{
   const now=HM.read(doc.all()),cur=now.list.find(x=>x.date===date);if(!cur)return;let ch;
   if(!was)ch=HM.removeChanges(now,date,'measure-deleted-'+Date.now()+'-'+Math.random().toString(36).slice(2,8)).changes;   // как удаление руками
   else{const back={};for(const k of keys)back[k]=was.values[k]==null?'':String(was.values[k]);ch=HM.saveChanges(now,HM.compose(now,date,back,cur),date);}
   Promise.resolve(doc.putMany(ch)).catch(()=>{});
  });
  Promise.resolve(w).catch(e=>{box.querySelector('.sc-options')?.remove();ui.line(box,'Не записано: '+reason(HM,e));});
 }
 X.s5_measureAt=(a,ctx,ui)=>{
  const date=dayOf(a);if(!date){ui.bubble('За какой день записать замер? Например: «талия 82 вчера».');return;}
  const b=body(ui);if(!b)return;const fields={};
  for(const x of a.items||[])if(x&&Object.hasOwn(b.names,x.key)&&Number.isFinite(+x.value))fields[x.key]=String(+x.value);
  if(!Object.keys(fields).length){ui.bubble('Какой замер записать? Например: «талия 82 вчера».');return;}
  const had=b.HM.read(b.doc.all()).list.some(m=>m.date===date);
  write(ui,b,date,fields,'Записано',had?'Замер за этот день дополнен.':'');
 };
 X.s5_measureFix=(a,ctx,ui)=>{
  const b=body(ui);if(!b)return;
  const keys=(a.keys||[a.key]).filter(k=>Object.hasOwn(b.names,k));
  if(!keys.length||!Number.isFinite(+a.value)){ui.bubble('Что исправить? Например: «исправь вчерашний вес на 78,4».');return;}
  const list=b.HM.read(b.doc.all()).list.slice().sort(byDate),named=a.ago!=null||a.weekday||a.day;
  const date=named?dayOf(a):list.filter(m=>keys.some(k=>m.values[k]!=null)).at(-1)?.date;   // день не назван — последний такой замер
  const m=date&&list.find(x=>x.date===date),have=m?keys.filter(k=>m.values[k]!=null):[];
  if(!have.length){const q=ui.bubble(named&&date?'За '+dateLabel(date)+' такого замера нет.':'Такого замера пока нет.');ui.hint(q,'Записать — например, «талия 82 вчера».');return;}
  const fields={};for(const k of have)fields[k]=String(+a.value);
  write(ui,b,date,fields,'Исправлено','Было '+have.map(k=>fmt(m.values[k])+' '+unit(k)).join(', '));
 };
 X.s5_measureCompare=(a,ctx,ui)=>{
  const b=body(ui);if(!b)return;
  const keys=(a.keys&&a.keys.length?a.keys:a.key?[a.key]:[]).filter(k=>Object.hasOwn(b.names,k));
  const list=b.HM.read(b.doc.all()).list.filter(m=>!keys.length||keys.some(k=>m.values[k]!=null)).sort(byDate);
  if(list.length<2){ui.bubble(list.length?'Сравнивать пока не с чем: такой замер один.':'Таких замеров пока нет.');return;}
  const last=list.at(-1);let base,note='';
  if(a.base==='first')base=list[0];
  else if(a.base==='month'||a.base==='3months'){
   const d=new Date(last.date+'T12:00:00Z');d.setUTCMonth(d.getUTCMonth()-(a.base==='month'?1:3));const lim=d.toISOString().slice(0,10);
   base=list.filter(m=>m.date<=lim).at(-1);
   if(!base){base=list[0];note='Замера старше '+dateLabel(lim)+' нет — сравнение с первым.';}
  }else base=list.at(-2);
  const show=(keys.length?keys:Object.keys(b.names)).filter(k=>last.values[k]!=null&&base.values[k]!=null);
  if(!show.length){ui.bubble('В этих двух замерах нет общих показателей.');return;}
  const box=ui.bubble(dateLabel(base.date)+' → '+dateLabel(last.date));
  for(const k of show){const d=Math.round((last.values[k]-base.values[k])*10)/10;
   ui.line(box,b.names[k]+' '+fmt(last.values[k])+' '+unit(k)+' · '+(d?(d>0?'+':'−')+fmt(Math.abs(d))+' '+unit(k):'без изменений'));}
  if(note)ui.hint(box,note);
  ui.button(box,'Открыть замеры',()=>{journalTab='measurements';ui.close();goto('journal');});
 };

 /* ---------- каталог: карточка, поиск, инструкции ---------- */
 // карточка открывается тем же нажатием, что у руки: data-action="exercise-detail"; tab — вкладка с таким названием, если она есть
 function openCard(ui,id,tab){
  ui.close();
  const b=document.createElement('button');b.hidden=true;b.dataset.action='exercise-detail';b.dataset.id=id;document.body.append(b);b.click();b.remove();
  if(tab)setTimeout(()=>{[...document.querySelectorAll('button')].find(x=>x.textContent.trim()===tab&&!x.closest('#sport-chat,.sc-compose'))?.click();},0);
 }
 const label=(list,id)=>id?(list.find(x=>x[0]===id)||[])[1]||'':'';
 X.s5_find=(a,ctx,ui)=>{
  let list;const keep=[category,libraryMuscle,librarySport];
  try{category=a.equipment||'all';libraryMuscle=a.muscle||'all';librarySport=a.group||'all';list=filteredExercises('');}   // те же фильтры, что в Каталоге
  catch(e){list=null;}
  finally{[category,libraryMuscle,librarySport]=keep;}
  if(!list){ui.bubble('Поиск по каталогу пока только руками: вкладка «Каталог», поле «Найти упражнение».');return;}
  const words=low(a.query).split(' ').filter(Boolean);
  if(words.length){
   const exact=list.filter(e=>words.every(w=>matches(e,w)));
   list=exact.length?exact:list.filter(e=>words.every(w=>matches(e,w.length>4?w.slice(0,-2):w)));   // «планку» — «планка»
  }
  const what=[a.query&&'«'+a.query+'»',label(muscleGroups,a.muscle),label(equipmentChoices,a.equipment),label(librarySports,a.group)].filter(Boolean).join(' · ');
  const toCatalog=box=>ui.button(box,'Открыть в Каталоге',()=>{query=a.query||'';category=a.equipment||'all';libraryMuscle=a.muscle||'all';librarySport=a.group||'all';libraryTab='exercises';ui.close();goto('library');});
  if(!list.length){const box=ui.bubble('Ничего не найдено');if(what)ui.hint(box,what);toCatalog(box);return;}
  const box=ui.bubble('Найдено упражнений: '+list.length);if(what)ui.hint(box,what);
  ui.choices(box,list.slice(0,6).map(e=>[e.name,e.id]),picked(ui,id=>openCard(ui,id)));
  if(list.length>6)ui.hint(box,'Показаны первые 6. Остальные — в Каталоге.');
  toCatalog(box);
 };
 X.s5_howto=(a,ctx,ui)=>{
  const e=a.exerciseId&&exercise(a.exerciseId);
  if(!e){ui.bubble('Инструкции к какому упражнению открыть? Например: «как делать румынскую тягу».');return;}
  const box=ui.bubble(e.name),text=String(e.description||'').trim();
  if(text)ui.line(box,text.length>400?text.slice(0,400)+'…':text);else ui.hint(box,'Инструкции — на странице упражнения.');
  ui.button(box,'Открыть инструкции',()=>openCard(ui,e.id,'Инструкции'));
 };

 /* ---------- упражнение в свою программу ---------- */
 X.s5_addToProgram=(a,ctx,ui)=>{
  const ex=a.exerciseId&&exercise(a.exerciseId);
  if(!ex){ui.bubble('Какое упражнение добавить? Например: «добавь выпады в программу Ноги».');return;}
  const own=templates().filter(t=>!t.recommended),t=own.find(x=>x.id===a.templateId);   // тот же список, что «В мою тренировку»
  if(!t){
   const opts=(a.options||[]).map(id=>own.find(x=>x.id===id)).filter(Boolean),list=(opts.length?opts:own).slice(0,6);
   if(!list.length){ui.bubble('Своих программ пока нет. Собрать — «Создать тренировку» в «Мои тренировки».');return;}
   const q=ui.bubble((a.query&&!opts.length?'Программы «'+a.query+'» нет. ':'')+'В какую программу добавить «'+ex.name+'»?');
   ui.choices(q,list.map(x=>[x.title,x.id]),picked(ui,id=>X.s5_addToProgram({...a,templateId:id,options:[],query:null},ui.context(),ui)));
   return;
  }
  if((t.items||[]).some(i=>i[0]===ex.id)){const q=ui.bubble('Уже есть в программе');ui.line(q,ex.name+' · «'+t.title+'»');return;}
  const isBase=baseTemplates.some(x=>x.id===t.id),had=!!state.templateOverrides?.[t.id],before=clone(t),next=clone(t);
  try{
   next.items.push(workoutItemFromExercise({id:ex.id,phase:'main',sets:ex.defaultSets?.map(setPlanCopy)||setPlanStarter(ex,'main'),metrics:exerciseMetrics(ex)}));
   storeSportTemplate(next);
  }catch(e){ui.bubble('В программу пока только руками: «Добавить» на карточке упражнения, список «Куда добавить».');return;}
  ui.save();
  const box=ui.bubble('Добавлено в программу');ui.line(box,ex.name+' → «'+t.title+'»');
  ui.undoWith(box,'Отменить',()=>{
   if(!templates().some(x=>x.id===t.id))return;
   if(isBase&&!had)delete state.templateOverrides[t.id];else storeSportTemplate(before);
   ui.save();
  });
 };

 /* ---------- своё упражнение: та же форма, заполнить и отправить ---------- */
 const exForm=()=>document.getElementById('exercise-form')||document.getElementById('exercise-config-form');
 X.s5_createExercise=(a,ctx,ui)=>{
  let name=String(a.name||'').trim();
  if(!name){ui.bubble('Как назвать упражнение? Например: «создай упражнение тяга резины к поясу, на повторы».');return;}
  name=name[0].toUpperCase()+name.slice(1);
  const same=allExercises().find(e=>low(e.name)===low(name));
  if(same){const q=ui.bubble('Такое упражнение уже есть');ui.line(q,same.name);return;}
  const had=new Set(state.customExercises.map(e=>e.id)),was=view;let set=!a.metrics;
  try{
   customExercise();const form=exForm();
   if(form&&form.elements.name){
    form.elements.name.value=name;
    const boxes=[...form.querySelectorAll('[name=metrics]')];
    if(a.metrics&&boxes.length){for(const i of boxes)i.checked=a.metrics.includes(i.value);set=true;}
    form.requestSubmit();
   }
  }catch(e){}
  const made=state.customExercises.find(e=>!had.has(e.id));
  if(!made){
   closeSheet();const q=ui.bubble('Создать из чата не получилось. Форма — кнопкой ниже, название уже подставлю.');
   ui.button(q,'Открыть форму',()=>{ui.close();customExercise();setTimeout(()=>{const n=exForm()?.elements.name;if(n&&!n.value)n.value=name;},0);});
   return;
  }
  quiet();if(view!==was)goto(was);else render();   // форма уводит в Каталог — возвращаем экран под чатом
  let m=[];try{m=exerciseMetrics(made).map(k=>typeof metricName==='function'?metricName(k):k);}catch(e){}
  const box=ui.bubble('Упражнение создано');ui.line(box,made.name+(m.length?' · '+m.join(', ').toLowerCase():''));
  if(!set)ui.hint(box,'Что записывать в подходе — выбирается в форме упражнения.');
  ui.undoWith(box,'Отменить',()=>{state.customExercises=state.customExercises.filter(e=>e.id!==made.id);ui.save();});
 };
})();
