/* Чат бота Sport · умения пачки S7: обработчики действий s7_… (разбор — bot/commands-s7.js). Всё — тем же путём, что рука:
   · карточка программы и упражнения — те же нажатия (sport-section / preview-template / exercise-detail);
   · правки программы — копия, правка, storeSportTemplate + persist, как пишет раскрытая карточка (wfPlanEdit, wfTplStoreHead);
     «Отменить» возвращает прежний вид; «отмени правки программы» — вид до первой правки из чата (как «Отменить правки»);
   · удалить — deleteOwnTemplate, порядок на главной — state.homeOrder, рекомендуемая — copyRecommendedTemplate;
   · день дневника — selectedDate, кольцо — нажатие на само кольцо, время нажатия — поле листа нажатий (SportTaps.show),
     новый счётчик — форма «Новый счётчик», убрать — как свайп (свой удаляется, счётчик Meal — SportFood.hide).
   Claude · 19.12.2026 */
(()=>{
 const X=window.SportBotExtra=window.SportBotExtra||{};
 const low=s=>String(s||'').toLowerCase().replaceAll('ё','е').trim();
 const stem=w=>w.length>4?w.slice(0,-2):w;
 const picked=(ui,fn)=>(v,label)=>{ui.next();ui.lockChoices();ui.bubble(label,true);fn(v);};
 const quiet=()=>{const t=document.querySelector('#toast-root');if(t)t.innerHTML='';};
 const tpl=id=>templates().find(t=>t.id===id);
 const own=()=>templates().filter(t=>!t.recommended);
 const nameOf=item=>item[3]?.name||exercise(item[0])?.name||item[0];
 const firstState=new Map();   // программа → какой она была до первой правки из чата
 // то же нажатие, что у руки: кнопка с data-action
 function press(action,id){const b=document.createElement('button');b.hidden=true;b.dataset.action=action;if(id!=null)b.dataset.id=id;document.body.append(b);b.click();b.remove();}
 function openCard(ui,id){const t=tpl(id);if(!t)return;ui.close();press(!t.recommended&&baseTemplates.some(b=>b.id===id)?'sport-section':'preview-template',id);}
 /* программа из действия; не названа или подошло несколько — вопрос с кнопками */
 function need(kind,a,ui,ask,rec){
  const t=a.templateId&&tpl(a.templateId);if(t&&(rec||!t.recommended))return t;
  const opts=(a.options||[]).map(tpl).filter(x=>x&&(rec||!x.recommended)),list=(opts.length?opts:own()).slice(0,6);
  if(!list.length){ui.bubble('Своих программ пока нет. Собрать — «Новая» в «Мои тренировки» на главной.');return null;}
  ui.choices(ui.bubble(ask),list.map(x=>[x.title,x.id]),picked(ui,id=>X[kind]({...a,templateId:id,options:[]},null,ui)));
  return null;
 }
 /* место упражнения в программе; не названо — вопрос с кнопками; -1 — ответ уже дан */
 function item(kind,a,ui,t,ask){
  if(Number.isInteger(a.at)&&t.items[a.at])return a.at;
  if(a.exerciseId){
   const i=t.items.map(x=>x[0]).lastIndexOf(a.exerciseId);if(i>=0)return i;
   ui.bubble('«'+ui.nameOf(a.exerciseId)+'» в программе «'+t.title+'» нет.');return -1;
  }
  if(!t.items.length){ui.bubble('В программе «'+t.title+'» пока нет упражнений.');return -1;}
  ui.choices(ui.bubble(ask),t.items.slice(0,8).map((x,i)=>[nameOf(x),i]),picked(ui,i=>X[kind]({...a,templateId:t.id,options:[],at:i},null,ui)));
  return -1;
 }
 /* правка программы: копия → fn → сохранить; облачко и «Отменить» */
 function edit(ui,t,fn,title,line,hint){
  const before=clone(t),next=clone(t);
  try{fn(next);storeSportTemplate(next);}catch(e){ui.bubble('Не получилось: '+((e&&e.message)||'ошибка')+'.');return;}
  if(!firstState.has(t.id))firstState.set(t.id,before);
  ui.save();
  const box=ui.bubble(title);ui.line(box,line);if(hint)ui.hint(box,hint);
  ui.undoWith(box,'Отменить',()=>{if(!tpl(t.id))return;storeSportTemplate(before);ui.save();});
 }
 const setsOf=(t,it)=>clone(workoutFlowItemSets(t,it)).map(s=>{const c={...s};delete c.done;return c;});
 function put(it,sets,metrics){it[3]={...(it[3]&&typeof it[3]==='object'?it[3]:{}),sets,...(metrics?{metrics}:{})};it[2]=sets.length;}

 /* ---------- открыть, найти ---------- */
 X.s7_openProgram=(a,ctx,ui)=>{const t=need('s7_openProgram',a,ui,'Какую программу открыть?',true);if(t)openCard(ui,t.id);};
 X.s7_findProgram=(a,ctx,ui)=>{
  const words=low(a.query).split(' ').filter(Boolean);
  if(!words.length){ui.bubble('Что искать? Например: «найди тренировку на ноги».');return;}
  const hay=t=>({name:[t.title,t.description,...(t.items||[]).map(nameOf)].join(' ')});
  const muscle=(t,w)=>{const g=w.length>2&&muscleGroups.find(([id,n])=>id!=='all'&&low(n).startsWith(w.slice(0,3)));
   return !!g&&(t.items||[]).some(([id])=>{const e=exercise(id);return e&&exerciseMuscles(e).includes(g[0]);});};
  const by=f=>templates().filter(t=>{try{return words.every(w=>matches(hay(t),f(w))||muscle(t,f(w)));}catch(e){return false;}});
  let list=by(w=>w);if(!list.length)list=by(stem);
  list.sort((x,y)=>!!x.recommended-!!y.recommended);
  if(!list.length){ui.bubble('Тренировок по запросу «'+a.query+'» не нашлось.');return;}
  const box=ui.bubble('Найдено тренировок: '+list.length);
  ui.choices(box,list.slice(0,6).map(t=>[t.title+(t.recommended?' · рекомендуемая':''),t.id]),picked(ui,id=>openCard(ui,id)));
  if(list.length>6)ui.hint(box,'Показаны первые 6.');
 };

 /* ---------- название и значок ---------- */
 X.s7_renameProgram=(a,ctx,ui)=>{
  const title=String(a.title||'').trim().slice(0,100);
  if(!title){ui.bubble('Как назвать? Например: «переименуй программу «Зал» в «Верх тела»».');return;}
  const t=need('s7_renameProgram',a,ui,'Какую программу переименовать в «'+title+'»?');if(!t)return;
  if(t.title===title){ui.bubble('Программа уже называется «'+title+'».');return;}
  edit(ui,t,n=>{n.title=title;},'Переименовано','«'+t.title+'» → «'+title+'»');
 };
 X.s7_programIcon=(a,ctx,ui)=>{
  const t=need('s7_programIcon',a,ui,'Какой программе поставить значок?');if(!t)return;
  const set=i=>edit(ui,t,n=>{n.icon=sportIconId(i.id)||i.id;},'Значок поставлен','«'+t.title+'» · '+(i.label||i.title||i.id),'Вид тренировки берётся по значку.');
  const chosen=a.iconId&&SPORT_ICONS.find(i=>i.id===a.iconId);if(chosen){set(chosen);return;}
  const q=low(a.query).split(' ').filter(Boolean).map(stem);
  const list=q.length?SPORT_ICONS.filter(i=>q.every(w=>low((i.label||'')+' '+(i.title||'')).includes(w))):[];
  if(list.length===1){set(list[0]);return;}
  if(list.length){
   ui.choices(ui.bubble('Какой значок поставить программе «'+t.title+'»?'),list.slice(0,6).map(i=>[i.label||i.title,i.id]),
    picked(ui,id=>X.s7_programIcon({...a,templateId:t.id,options:[],iconId:id},null,ui)));
   return;
  }
  const box=ui.bubble(a.query?'Значка «'+a.query+'» в наборе нет.':'Какой значок поставить? Например: «значок гантели».');
  ui.hint(box,'Выбрать руками: карточка программы → ⋯ → «Редактировать» → значок слева от названия.');
  ui.button(box,'Открыть программу',()=>openCard(ui,t.id));
 };

 /* ---------- состав программы ---------- */
 X.s7_planRemove=(a,ctx,ui)=>{
  const t=need('s7_planRemove',a,ui,'Из какой программы убрать?');if(!t)return;
  const i=item('s7_planRemove',a,ui,t,'Какое упражнение убрать из «'+t.title+'»?');if(i<0)return;
  edit(ui,t,n=>{n.items.splice(i,1);},'Убрано из программы',nameOf(t.items[i])+' · «'+t.title+'»');
 };
 X.s7_planOrder=(a,ctx,ui)=>{
  const t=need('s7_planOrder',a,ui,'В какой программе переставить?');if(!t)return;
  const i=item('s7_planOrder',a,ui,t,'Какое упражнение переставить?');if(i<0)return;
  const n=t.items.length,to=a.place==='up'?i-1:a.place==='down'?i+1:a.place<0?n-1:Math.min(a.place,n-1),name=nameOf(t.items[i]);
  if(to===i||to<0||to>=n){ui.bubble('«'+name+'» уже на этом месте.');return;}
  edit(ui,t,x=>{x.items.splice(to,0,x.items.splice(i,1)[0]);},'Порядок изменён',name+' · место '+(to+1)+' из '+n+' · «'+t.title+'»');
 };
 X.s7_planRest=(a,ctx,ui)=>{
  const t=need('s7_planRest',a,ui,'В какой программе поставить перерыв?');if(!t)return;
  if(!t.items.length){ui.bubble('В программе «'+t.title+'» пока нет упражнений.');return;}
  const sec=Math.max(0,Math.min(3600,Math.round(a.seconds||0)));let only=-1;
  if(a.exerciseId||Number.isInteger(a.at)){only=item('s7_planRest',a,ui,t,'');if(only<0)return;}
  edit(ui,t,n=>{
   n.items.forEach((it,k)=>{
    if(only>=0&&k!==only)return;
    const sets=setsOf(n,it);
    for(const s of sets){if(sec)s.restSeconds=sec;else{delete s.restSeconds;delete s.restUp;delete s.restAfter;}}
    put(it,sets);
   });
  },sec?'Перерыв '+ui.clock(sec):'Перерывы убраны','«'+t.title+'» · '+(only>=0?nameOf(t.items[only]):'все упражнения: '+t.items.length),sec?'После каждого подхода.':'');
 };
 X.s7_planGoal=(a,ctx,ui)=>{
  const t=need('s7_planGoal',a,ui,'В какой программе поставить цель?');if(!t)return;
  const i=item('s7_planGoal',a,ui,t,'Какому упражнению поставить цель?');if(i<0)return;
  const d=exercise(t.items[i][0]),sec=a.seconds>0?Math.min(86400,Math.round(a.seconds)):null;
  let m=a.distance>0?Math.min(100000,Math.round(a.distance)):null,note='';
  if(m&&d&&!metricsAvailable(d).includes('distance')){m=null;note='Дистанция этому упражнению не подходит — она не записана.';}
  const off=a.timed===false&&!sec;
  edit(ui,t,n=>{
   const it=n.items[i],sets=setsOf(n,it),k=(it[3]?.metrics||exerciseMetrics(d||{profile:'reps'})).filter(x=>x!=='seconds'||!off);
   if(!off&&!k.includes('seconds'))k.push('seconds');
   if(m&&!k.includes('distance'))k.push('distance');
   if(!k.length)throw Error('у упражнения не останется ни одного показателя');
   for(const s of sets){if(sec)s.seconds=sec;if(m)s.distance=m;}
   put(it,sets,metricOrder().filter(x=>k.includes(x)));
  },off?'«На время» выключено':sec||m?'Цель поставлена':'«На время» включено',
   nameOf(t.items[i])+' · «'+t.title+'»'+(m?' · '+fmt(m>=1000?m/1000:m)+(m>=1000?' км':' м'):'')+(sec?' · '+ui.clock(sec):''),note);
 };
 X.s7_openExercise=(a,ctx,ui)=>{
  const t=need('s7_openExercise',a,ui,'Из какой программы открыть упражнение?',true);if(!t)return;
  const i=item('s7_openExercise',a,ui,t,'Какое упражнение из «'+t.title+'» открыть?');if(i<0)return;
  openCard(ui,t.id);press('exercise-detail',t.items[i][0]);
 };

 /* ---------- правка: включить, закончить, отменить ---------- */
 X.s7_editProgram=(a,ctx,ui)=>{
  const t=need('s7_editProgram',a,ui,'Какую программу редактировать?');if(!t)return;
  openCard(ui,t.id);
  document.querySelector('#panel-root .wf-card-edit-src,#panel-root [data-action="edit-template"]')?.click();   // «Редактировать» в ⋯ карточки
 };
 X.s7_editDone=(a,ctx,ui)=>{
  const form=document.getElementById('wf-tpl-form');
  if(form){form.requestSubmit();ui.bubble('Правка закрыта, всё сохранено.');return;}
  const box=ui.bubble('Правка сейчас не открыта.');ui.hint(box,'Изменения из чата сохраняются сразу. Начать тренировку — «начни программу …», в расписание — «запланируй …».');
 };
 X.s7_cancelEdits=(a,ctx,ui)=>{
  const form=document.getElementById('wf-tpl-form'),cancel=form?.querySelector('[data-action="wf-tpl-cancel"]');
  if(cancel){const id=form.dataset.id,title=tpl(id)?.title||'';cancel.click();quiet();firstState.delete(id);const b=ui.bubble('Правки отменены');if(title)ui.line(b,'«'+title+'»');return;}
  if(!a.templateId&&!(a.options||[]).length&&firstState.size===1)a={...a,templateId:[...firstState.keys()][0]};
  const t=need('s7_cancelEdits',a,ui,'У какой программы отменить правки?');if(!t)return;
  const before=firstState.get(t.id);
  if(!before){ui.bubble('Правок из чата у «'+t.title+'» нет — отменять нечего.');return;}
  const now=clone(t);storeSportTemplate(before);firstState.delete(t.id);ui.save();
  const box=ui.bubble('Правки отменены');ui.line(box,'«'+before.title+'» — как до правок из чата');
  ui.undoWith(box,'Отменить',()=>{if(!tpl(t.id))return;storeSportTemplate(now);firstState.set(t.id,before);ui.save();});
 };

 /* ---------- удалить, главная, рекомендуемые ---------- */
 X.s7_deleteProgram=(a,ctx,ui)=>{
  const t=need('s7_deleteProgram',a,ui,'Какую программу удалить?');if(!t)return;
  const planned=state.schedules.some(s=>s.templateId===t.id&&!s.archived),undo=deleteOwnTemplate(t.id);
  if(!undo){ui.bubble('Эту тренировку удалить нельзя.');return;}
  if(typeof activePanel==='function'&&activePanel()?.id===t.id)closePanel();else render();
  firstState.delete(t.id);
  const box=ui.bubble('Тренировка удалена');ui.line(box,'«'+t.title+'»');if(planned)ui.hint(box,'Её расписание тоже убрано.');
  ui.undoWith(box,'Отменить',undo);
 };
 X.s7_homeOrder=(a,ctx,ui)=>{
  const t=need('s7_homeOrder',a,ui,'Какую тренировку переставить на главной?');if(!t)return;
  const was=state.homeOrder?state.homeOrder.slice():null,order=was||[],r=id=>{const k=order.indexOf(id);return k<0?1e6:k;};
  const ids=own().map((x,k)=>[x.id,k]).sort((x,y)=>r(x[0])-r(y[0])||x[1]-y[1]).map(x=>x[0]);
  const i=ids.indexOf(t.id),n=ids.length,to=a.place==='up'?i-1:a.place==='down'?i+1:a.place<0?n-1:Math.min(a.place,n-1);
  if(i<0||to===i||to<0||to>=n){ui.bubble('«'+t.title+'» уже на этом месте.');return;}
  ids.splice(to,0,ids.splice(i,1)[0]);
  state.homeOrder=[...ids,...order.filter(x=>!ids.includes(x))];ui.save();
  const box=ui.bubble('Порядок на главной изменён');ui.line(box,'«'+t.title+'» · место '+(to+1)+' из '+n);
  ui.undoWith(box,'Отменить',()=>{if(was)state.homeOrder=was;else delete state.homeOrder;ui.save();});
 };
 X.s7_copyRecommended=(a,ctx,ui)=>{
  const rec=templates().filter(t=>t.recommended),p=typeof activePanel==='function'?activePanel():null;
  let src=(a.sourceId&&rec.find(t=>t.id===a.sourceId))||(p&&rec.find(t=>t.id===p.id))||null,hit=[];
  if(!src&&a.query){
   const w=low(a.query).split(' ').filter(Boolean).map(stem);
   hit=rec.filter(t=>w.every(x=>low(t.title).includes(x)));if(hit.length===1)src=hit[0];
  }
  if(!src){
   const list=(hit.length?hit:rec).slice(0,6);
   if(!list.length){ui.bubble('Рекомендуемых тренировок сейчас нет.');return;}
   ui.choices(ui.bubble('Какую рекомендуемую тренировку добавить в свои?'),list.map(t=>[t.title,t.id]),picked(ui,id=>X.s7_copyRecommended({...a,sourceId:id},null,ui)));
   return;
  }
  const copy=copyRecommendedTemplate(src.id);
  if(!copy){ui.bubble('Скопировать не получилось.');return;}
  ui.save();
  const box=ui.bubble('Добавлено в «Мои тренировки»');ui.line(box,copy.title);
  ui.button(box,'Открыть',()=>openCard(ui,copy.id));
  ui.undoWith(box,'Отменить',()=>{state.templates=state.templates.filter(x=>x.id!==copy.id);ui.save();});
 };
 X.s7_openPair=(a,ctx,ui)=>{
  const p=typeof activePanel==='function'?activePanel():null,t=p&&tpl(p.id);
  if(t?.pair&&tpl(t.pair)){ui.close();press('preview-template',t.pair);return;}
  const list=templates().filter(x=>x.recommended&&x.pair&&tpl(x.pair)).slice(0,6);
  if(!list.length){ui.bubble('Парная тренировка есть только у рекомендуемых, а их сейчас нет.');return;}
  const box=ui.bubble('Парная есть у рекомендуемых тренировок. Открыть парную к какой?');
  ui.choices(box,list.map(x=>[x.title,x.pair]),picked(ui,id=>openCard(ui,id)));
 };

 /* ---------- дневник ---------- */
 function dayOf(a){
  const t=dayNow();
  if(a.ago!=null)return plusDays(t,-a.ago);
  if(a.weekday)for(let i=0;i<7;i++){const d=plusDays(t,-i);if(new Date(d+'T12:00:00Z').getUTCDay()===a.weekday%7)return d;}
  if(a.day){let d=t.slice(0,4)+'-'+a.day;if(d>t)d=(+t.slice(0,4)-1)+'-'+a.day;const x=new Date(d+'T12:00:00Z');return !isNaN(x)&&x.toISOString().slice(0,10)===d?d:null;}
  return null;
 }
 X.s7_diaryDay=(a,ctx,ui)=>{
  const d=dayOf(a);
  if(!d){ui.bubble('За какой день показать дневник? Например: «покажи дневник за вчера».');return;}
  ui.bubble('Дневник · '+dateLabel(d));
  ui.close();selectedDate=d;goto('diary');   // как пилюля с датой: день выбран, экран перерисован
 };
 X.s7_energyView=(a,ctx,ui)=>{
  const NAMES={eat:'съедено',balance:'баланс',spent:'потрачено'},btn=()=>document.querySelector('[data-energy-cycle]');
  const cur=()=>{const l=btn()?.getAttribute('aria-label')||'';return Object.keys(NAMES).find(k=>l.endsWith(NAMES[k]))||null;};
  if(!btn()){if(typeof activePanel==='function'&&activePanel()){baseView='diary';render();}else goto('diary');}
  if(!btn()){ui.bubble('Кольцо энергии — на экране «Дневник». Вид меняется нажатием на кольцо.');return;}
  const was=cur(),to=k=>{for(let i=0;i<3&&cur()!==k;i++)btn().click();},want=a.view==='next'?null:a.view;
  if(want&&was===want){ui.bubble('Кольцо уже показывает «'+NAMES[want]+'».');return;}
  if(want)to(want);else btn().click();
  const box=ui.bubble('Кольцо энергии: '+(NAMES[cur()]||''));
  ui.undoWith(box,'Отменить',()=>{if(btn()&&was)to(was);});
 };

 /* ---------- счётчики ---------- */
 const counters=()=>[...sportMealCounters(),...(state.customCounters||[])];
 const isMeal=c=>c.id.startsWith(SportFood.PREFIX);
 function findCounter(query){
  const w=low(query).split(' ').filter(Boolean).map(stem);
  return w.length?counters().filter(c=>w.every(x=>low(c.title+' '+(c.unit||'')).includes(x))):[];
 }
 // последнее нажатие счётчика за выбранный день дневника
 function lastTap(c){
  if(isMeal(c)){const t=HappyFood.last(SportFood.taps(),c.id.slice(SportFood.PREFIX.length),selectedDate);return t?t.id:null;}
  const e=(c.events||[]).filter(x=>x.date===selectedDate).at(-1);return e?e.id:null;
 }
 // то же поле «Время нажатия» в листе нажатий: открыть, вписать, «Готово»
 function setTap(id,key,time){
  SportTaps.show(id);
  const input=[...document.querySelectorAll('#sport-tap-sheet [data-tap-time]')].find(i=>i.dataset.tapTime===key);
  if(!input){closeSheet();return null;}
  const was=input.value||'';input.value=time;input.dispatchEvent(new Event('change',{bubbles:true}));
  document.querySelector('#sport-tap-sheet [data-tap-done]')?.click();
  if(document.getElementById('sport-tap-sheet'))closeSheet();
  return {was};
 }
 X.s7_tapTime=(a,ctx,ui)=>{
  if(typeof SportTaps==='undefined'){ui.bubble('Время нажатия пока только руками: нажми на название счётчика.');return;}
  let list=a.counterId?counters().filter(c=>c.id===a.counterId):findCounter(a.query).filter(lastTap);
  if(!list.length)list=counters().filter(lastTap);
  if(!list.length){ui.bubble('За '+dateLabel(selectedDate)+' нажатий на счётчиках нет.');return;}
  if(list.length>1){
   ui.choices(ui.bubble('У какого счётчика поправить последнее нажатие?'),list.slice(0,6).map(c=>[c.title,c.id]),picked(ui,id=>X.s7_tapTime({...a,counterId:id},null,ui)));
   return;
  }
  const c=list[0],key=lastTap(c),r=key&&setTap(c.id,key,a.time);
  if(!r){ui.bubble('Поправить не получилось. Руками: нажми на название счётчика, поле «Время нажатия», «Готово».');return;}
  const box=ui.bubble('Время нажатия '+a.time);ui.line(box,c.title+' · '+dateLabel(selectedDate));if(r.was)ui.hint(box,'Было '+r.was);
  ui.undoWith(box,'Отменить',()=>{
   const e=!r.was&&!isMeal(c)&&(state.customCounters||[]).find(x=>x.id===c.id)?.events?.find(x=>x.id===key);
   if(e){delete e.t;ui.save();}else setTap(c.id,key,r.was);
  });
 };
 X.s7_counterCreate=(a,ctx,ui)=>{
  let name=String(a.name||'').trim().slice(0,100);
  if(!name){ui.bubble('Как назвать счётчик? Например: «создай счётчик «Вода», порция 250 мл».');return;}
  name=name[0].toUpperCase()+name.slice(1);
  const same=counters().find(c=>low(c.title)===low(name));
  if(same){const q=ui.bubble('Такой счётчик уже есть');ui.line(q,same.title);return;}
  if(!SportData.signedIn()){ui.close();SportData.askSignIn();return;}
  const had=new Set((state.customCounters||[]).map(c=>c.id));
  try{
   press('food-create');   // кнопка «＋» у заголовка «Счётчики»
   const f=document.getElementById('sport-food-create');
   if(f){f.elements.title.value=name;f.elements.unit.value=String(a.unit||'').slice(0,40);f.requestSubmit();}
  }catch(e){}
  if(document.getElementById('sport-food-create'))closeSheet();
  const made=(state.customCounters||[]).find(c=>!had.has(c.id));
  if(!made){const q=ui.bubble('Создать из чата не получилось.');ui.button(q,'Открыть форму',()=>{ui.close();press('food-create');});return;}
  const box=ui.bubble('Счётчик создан');ui.line(box,made.title+(made.unit?' · '+made.unit:''));
  ui.hint(box,'Он в «Дневнике», в блоке «Счётчики».');
  ui.undoWith(box,'Отменить',()=>{state.customCounters=(state.customCounters||[]).filter(c=>c.id!==made.id);ui.save();});
 };
 X.s7_counterRemove=(a,ctx,ui)=>{
  const all=counters(),list=a.counterId?all.filter(c=>c.id===a.counterId):findCounter(a.query);
  if(list.length!==1){
   const show=(list.length?list:all).slice(0,6);
   if(!show.length){ui.bubble('Счётчиков пока нет.');return;}
   ui.choices(ui.bubble((a.query&&!list.length?'Счётчика «'+a.query+'» нет. ':'')+'Какой счётчик убрать?'),show.map(c=>[c.title,c.id]),
    picked(ui,id=>X.s7_counterRemove({...a,counterId:id},null,ui)));
   return;
  }
  const c=list[0];
  if(isMeal(c)){   // счётчик Happy Meal не удаляется: отметка «убран из Sport», как при свайпе
   const undo=SportFood.hide(c.id.slice(SportFood.PREFIX.length));
   if(!undo){ui.bubble('Убрать не получилось.');return;}
   const box=ui.bubble('«'+c.title+'» убран из Sport');ui.hint(box,'Сам счётчик остался в Happy Meal. Вернуть позже — свитч Happy Sport в его настройках в Meal.');
   ui.undoWith(box,'Отменить',undo);return;
  }
  const arr=state.customCounters||[],i=arr.findIndex(x=>x.id===c.id);if(i<0){ui.bubble('Этого счётчика уже нет.');return;}
  const [gone]=arr.splice(i,1);ui.save();
  const box=ui.bubble('Счётчик убран');ui.line(box,gone.title);ui.hint(box,'Его нажатия убраны вместе с ним.');
  ui.undoWith(box,'Отменить',()=>{state.customCounters=state.customCounters||[];state.customCounters.splice(Math.min(i,state.customCounters.length),0,gone);ui.save();});
 };
})();
