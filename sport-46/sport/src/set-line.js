/* Лаборатория 15.11.2026, шаг 25 (Астамур, 21:25 «да» по образцу «Строка подхода: кружок и кольцо»).
   Подход — одна строка: название, числа столбиками под общей шапкой «кг × повт.», «×» между числами. В текущей
   тренировке справа кружок 30: нажал — по краю идёт кольцо перерыва, замкнулось — кружок зелёный с галочкой; нажал
   ещё раз — отметка снимается. Плашка перерыва внизу остаётся. Так же в «Редактировать тренировку» и в «Настроить»
   (без кружка). Название строки можно переписать: список «Разминка / Заминка / Подход» и свои названия из записей
   (эта тренировка и последние 5 тренировок упражнения, до трёх). Одинаковые названия нумеруются по порядку, одно —
   без номера; всё с большой буквы. Название хранится в подходе: s.label (нет — обычный «Подход»). */

const SET_LINE_ORDER=['weight','reps','distance','seconds'],SET_LINE_UNITS={weight:'кг',reps:'повт.',seconds:'время',distance:'м'};
const SET_LABEL_KINDS={'разминка':'Разминка','заминка':'Заминка'},SET_LABEL_OPTIONS=['Разминка','Заминка','Подход'];
const SET_RING_C=2*Math.PI*11;

function setLineMetrics(metrics){return SET_LINE_ORDER.filter(key=>(metrics||[]).includes(key));}
function setLabelBase(s){const t=typeof s?.label==='string'?s.label.trim():'';return t||'Подход';}
function setLabelNormalize(text){
 const t=String(text||'').replace(/\s+/g,' ').trim().slice(0,40),k=t.toLowerCase();
 if(!t||k==='подход')return '';return SET_LABEL_KINDS[k]||t.charAt(0).toUpperCase()+t.slice(1);
}
// Одно правило для всех названий: встречается два раза и больше — номера по порядку; один раз — без номера. «Подход» — с номером всегда (28.11.2026).
function setLabelText(sets,i){
 const base=setLabelBase(sets?.[i]),key=base.toLowerCase();let total=0,index=0;
 (sets||[]).forEach((s,j)=>{if(setLabelBase(s).toLowerCase()===key){total++;if(j<=i)index=total;}});
 return total>1||key==='подход'?index+' '+base:base;   // «Подход» с номером всегда, даже один (Астамур 28.11.2026)
}
// Свои названия — из записей (Астамур 16.11.2026): всё, что уже вбивали у этого упражнения, попадает в подсказку, чаще
// встречавшееся — выше. Опечатки не попадают: название, которое встретилось реже и отличается от другого на 1–2 буквы
// («Заплв» рядом с «Заплыв»), считается опечаткой. Подсказки «похожего названия» при наборе нет.
function setLabelDistance(a,b){
 if(Math.abs(a.length-b.length)>2)return 3;
 let prev=Array.from({length:b.length+1},(_,k)=>k);
 for(let x=1;x<=a.length;x++){const cur=[x];for(let y=1;y<=b.length;y++)cur[y]=Math.min(prev[y]+1,cur[y-1]+1,prev[y-1]+(a[x-1]===b[y-1]?0:1));prev=cur}
 return prev[b.length];
}
function setLabelSuggestions(id,sets,skip){
 const found=new Map();let order=0;
 const add=(n,weight)=>{const t=typeof n==='string'?n.replace(/\s+/g,' ').trim():'',k=t.toLowerCase();if(!t||k==='подход'||SET_LABEL_KINDS[k])return;
  const f=found.get(k)||{text:t,count:0,first:order++};f.count+=weight;found.set(k,f)};
 (sets||[]).forEach((s,j)=>{if(j!==skip)add(s?.label,1)});
 const past=(state.workouts||[]).filter(w=>w.exercises?.some(e=>e.id===id)).sort((a,b)=>String(b.start||'').localeCompare(String(a.start||'')));
 for(const w of past)for(const e of w.exercises)if(e.id===id)for(const s of e.sets||[])add(s?.label,1);
 const all=[...found.entries()];
 const typo=([k,f])=>k.length>=4&&all.some(([k2,f2])=>k2!==k&&f2.count>f.count&&setLabelDistance(k,k2)<=(k.length>=8?2:1));
 const out=all.filter(x=>!typo(x)).sort((a,b)=>b[1].count-a[1].count||a[1].first-b[1].first).map(([,f])=>f.text);
 return SET_LABEL_OPTIONS.concat(out.slice(0,6));
}
// «П» всегда на одном месте (Астамур 18.11.2026): номер — в своей ячейке слева, прижат к названию справа; в поле —
// только название. Нет номера — ячейка пустая, но место держит.
function setLabelSplit(text){const m=/^(\d+) (.+)$/.exec(String(text||''));return m?{num:m[1],base:m[2]}:{num:'',base:String(text||'')};}
// Язык экрана (Астамур 11.12.2026): в поле и в списке подсказок название строки на языке экрана, в записи — по-русски,
// как раньше (поля ввода слой перевода не трогает). Своё название без перевода показывается как есть.
function setLabelShow(text){const I=window.HappyI18n;if(!I||!I.lang||I.lang==='ru'||typeof I.t!=='function')return text;try{return I.t(text)||text;}catch{return text;}}
// Надпись целиком (Астамур 13.12.2026): фразу, куда код подставляет число или название, слой перевода по кусочкам не узнаёт —
// «2 Подход» читал как количество («2 Sätze»), хвост « · выполнен» оставлял русским. sportPhrase берёт фразу из словаря
// одной строкой с местами для подстановки («{n} подход» → «Satz {n}») и подставляет значения; русские значения переводит
// по словарю. По-русски и там, где строки в словаре нет, — прежний русский текст. Только для показа: в записи текст русский.
function sportPhrase(ru,vars){
 const fill=(s,v)=>s.replace(/\{(\w+)\}/g,(m,k)=>k in v?v[k]:m),I=window.HappyI18n;
 if(!I||!I.lang||I.lang==='ru'||typeof I.t!=='function')return fill(ru,vars);
 try{
  const out=I.t(ru);if(!out||out===ru)return fill(ru,vars);
  const shown={};for(const k in vars){const v=String(vars[k]);shown[k]=/[А-Яа-яЁё]/.test(v)?I.t(v)||v:v;}
  return fill(out,shown);
 }catch{return fill(ru,vars);}
}
// Одно русское слово — два смысла (Астамур 13.12.2026): «Отменить» у занятия — «Absagen», а не «Rückgängig» (вернуть назад).
// В словаре строка «слово|смысл»; по-русски и без такой строки — само слово, его переведёт слой как обычно.
function sportSense(ru,sense){const I=window.HappyI18n;if(!I||!I.lang||I.lang==='ru'||typeof I.t!=='function')return ru;try{const k=ru+'|'+sense,out=I.t(k);return !out||out===k||out.includes('|')?ru:out;}catch{return ru;}}
// Название строки с номером для показа текстом: «2 Подход» → «Satz 2». Для поля ввода и записи — setLabelText, как раньше.
function setLabelFull(sets,i){const p=setLabelSplit(setLabelText(sets,i));return p.num?sportPhrase('{n} {label}',{n:p.num,label:p.base}):setLabelShow(p.base);}
function setLabelFromShown(text){const k=String(text||'').trim().toLowerCase();if(!k)return text;const hit=SET_LABEL_OPTIONS.find(o=>setLabelShow(o).toLowerCase()===k);return hit||text;}
// Номер после названия (Астамур 13.12.2026): по-английски, по-немецки и по-испански пишут «Set 2», «Satz 2», «Serie 2».
// По-русски номер по-прежнему слева в своей ячейке. Поле сужается до названия, чтобы номер стоял сразу за ним.
function setLabelNumAfter(){const I=window.HappyI18n;return !!(I&&I.lang&&I.lang!=='ru');}
function setLabelWidth(shown){return 'width:'+(Array.from(String(shown||'')).length+1)+'ch';}
function setLabelFit(node){const w=node.parentElement;if(!w?.classList.contains('set-name-wrap'))return;const after=setLabelNumAfter()&&!!w.dataset.num;w.classList.toggle('num-after',after);node.style.width=after?setLabelWidth(node.value).slice(6):'';}
function setLabelPut(node,text){const p=setLabelSplit(text);node.value=setLabelShow(p.base);node.dataset.ruLabel=p.base;const w=node.parentElement;if(w?.classList.contains('set-name-wrap'))w.dataset.num=p.num;setLabelFit(node);}
function setLabelInput(attrs,text,label){const p=setLabelSplit(text),shown=setLabelShow(p.base),after=setLabelNumAfter()&&!!p.num;return `<span class="set-name-wrap${after?' num-after':''}" data-num="${esc(p.num)}"><input class="set-name" type="text" ${attrs} ${after?`style="${setLabelWidth(shown)}"`:''} value="${esc(shown)}" data-ru-label="${esc(p.base)}" maxlength="40" enterkeyhint="done" autocomplete="off" aria-label="${esc(label)}"></span>`;}

// Столбик 42px; число длиннее — столбик шире, у всех строк упражнения одинаковый.
function setLineValueText(s,key){const v=Number(s?.[key]||0);return key==='seconds'?sportDurationValue(v):v?String(v):'—';}
// Колонка не уже типичного числа: «1000» м, «100» кг, «12» повт., «10:00» — пока вводишь, она не тесная (Астамур 28.11.2026).
const SET_LINE_MIN_CHARS={distance:4,weight:3,reps:2,seconds:4};
function setLineColumns(metrics,sets,last,id){
 const cols=['minmax(0,1fr)'];
 // id — упражнение: столбец не уже своей подписи («помощь», «кг/рука», «доп. кг»), аудит 18.11.2026.
 metrics.forEach((key,j)=>{const chars=Math.max(SET_LINE_MIN_CHARS[key]||1,...(sets||[]).map(s=>setLineValueText(s,key).length));if(j)cols.push('10px');cols.push(Math.max(42,Math.ceil(chars*10.5+2),id?Math.ceil(setLineUnit(key,id).length*7.4+4):0)+'px');});
 if(last)cols.push(last);return cols.join(' ');
}
// Аудит единообразия 18.11.2026: у гравитрона вес — это помощь, у гантелей — вес на руку, у подтягиваний с весом — доп. вес.
function setLineUnit(key,id){const d=exercise(id),p=d?.profile||'',basis=d?.loadBasis||'';if(key==='weight'){if(/assisted/.test(p))return 'помощь';if(/added_load/.test(p))return 'доп. кг';if(basis==='per_hand')return 'кг/рука';if((typeof isStepLoad==='function'&&isStepLoad(d)))return 'ступ.';}return SET_LINE_UNITS[key];}
function setLineHead(metrics,cols,last,id){return `<div class="set-head" style="--set-cols:${cols}" aria-hidden="true"><span></span>${metrics.map((key,j)=>(j?'<span class="set-hx">×</span>':'')+`<span class="set-h">${setLineUnit(key,id)}</span>`).join('')}${last?'<span></span>':''}</div>`;}
function setCheckDot(progress){return `<span class="set-dot" aria-hidden="true"><svg class="set-ring" viewBox="0 0 24 24"><circle class="set-ring-track" cx="12" cy="12" r="11"/><circle class="set-ring-fill" cx="12" cy="12" r="11" stroke-dasharray="${SET_RING_C.toFixed(2)}" style="stroke-dashoffset:${(SET_RING_C*(1-progress)).toFixed(2)}"/></svg><svg class="set-tick" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>`;}
// Идёт перерыв после этого подхода — доля прошедшего (0…1), иначе null.
function setLineRest(ei,si,c=(typeof engineRestContext==='function'&&state.active?engineRestContext():null)){return c&&!c.finished&&c.ei===ei&&c.si===si?Math.max(0,Math.min(1,(Number(c.progress)||0)/100)):null;}

/* ---------- Текущая тренировка ---------- */
function activeSetLines(e,ei){
 const metrics=setLineMetrics(exerciseMetrics(e)),cols=setLineColumns(metrics,e.sets,'46px',e.id);
 const rows=e.sets.map((s,si)=>{
  const name=setLabelText(e.sets,si),rest=s.done?setLineRest(ei,si):null,mark=s.done?(rest!=null?'resting':'complete'):'';
  const fields=metrics.map((key,j)=>(j?'<span class="set-x" aria-hidden="true">×</span>':'')+(key==='seconds'?setTimeInput(e,ei,si,s):setMetricInput(e,ei,si,key,s[key]||'',{weight:(typeof weightUnit==='function'?weightUnit(e):'кг'),reps:'повт.',distance:'м'}[key],{weight:999,reps:10000,distance:100000}[key],key==='weight'?'.5':'1',metricName(key)))).join('');
  return swipeSetRow('set',ei,si,`<div class="set-row set-line" style="--set-cols:${cols}">${setLabelInput(`data-set-label="${ei},${si}"`,name,`Название строки ${si+1}, ${e.name}`)}${fields}${`<button type="button" class="set-check ${mark}" data-action="set-done" data-ei="${ei}" data-si="${si}" aria-label="${s.done?'Снять отметку':'Отметить'}: ${esc(name)}, ${esc(e.name)}" aria-pressed="${!!s.done}">${setCheckDot(rest||0)}</button>`}</div>`);
 }).join('');
 return setLineHead(metrics,cols,true,e.id)+`<div class="set-rows">${rows}</div>`;
}
// Карточка упражнения прежняя; заменяются только строки подходов. Тонкой линии перерыва между строками нет — её заменило кольцо.
const activeExerciseBeforeSetLine=activeExercise;
activeExercise=function(e,ei){
 const html=activeExerciseBeforeSetLine(e,ei),a=html.indexOf('<div class="set-rows">'),b=html.indexOf('<div class="set-actions">');
 return a<0||b<a?html:html.slice(0,a)+activeSetLines(e,ei)+html.slice(b);
};
// Кольцо перерыва по краю кружка и зелёный кружок, когда перерыв прошёл.
setInterval(()=>{
 if(setNameEdit&&!setNameEdit.input.isConnected)setNameCommit(setNameEdit);
 const buttons=document.querySelectorAll('.set-check[data-ei]');if(!buttons.length)return;
 const c=typeof engineRestContext==='function'&&state.active?engineRestContext():null;
 for(const b of buttons){
  const ei=Number(b.dataset.ei),si=Number(b.dataset.si),s=state.active?.exercises[ei]?.sets[si];if(!s)continue;
  const k=s.done?setLineRest(ei,si,c):null;
  b.classList.toggle('resting',k!=null);b.classList.toggle('complete',!!s.done&&k==null);
  const fill=b.querySelector('.set-ring-fill');if(fill)fill.style.strokeDashoffset=(SET_RING_C*(1-(k||0))).toFixed(2);
 }
},200);
// Свайп удаляет строку и тогда, когда палец лёг на название или число (как в редакторе тренировки).
window.addEventListener('pointerdown',e=>{
 const row=e.target.closest?.('.set-swipe');if(!row||row.classList.contains('editor-swipe')||e.button>0||!e.target.closest('.set-line input'))return;
 setSwipeGesture={row,id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,horizontal:false};
},true);
// Пошёл свайп — правка названия отменяется, остаётся прежнее.
window.addEventListener('pointermove',()=>{const g=setSwipeGesture,ed=setNameEdit;if(g?.horizontal&&ed&&g.row.contains(ed.input)){ed.input.value='';ed.input.blur();}},true);
// «＋ Подход» добавляет обычный подход, даже если у последней строки своё название.
const addWorkoutSetBeforeLabel=addWorkoutSet;
// «+ Подход» добавляет только подход: перерыв есть лишь там, где его добавили (Астамур 28.11.2026).
addWorkoutSet=function(ei){const e=state.active?.exercises[ei],added=addWorkoutSetBeforeLabel(ei);if(added){const s=e.sets.at(-1);delete s.label;delete s.restSeconds;delete s.restDone;delete s.restActualSeconds;delete s.restAfter;}return added;};
// Новый подход не забирает перерыв у прежнего последнего: «перерыв после последнего» (restAfter) не копируется,
// перерыв остаётся там, где его поставили (Астамур 03.12.2026: перерыв переезжал на каждый новый последний подход).
const addPlanSetBeforeLabel=addPlanSet;
addPlanSet=function(draft){const added=addPlanSetBeforeLabel(draft);if(added)delete draft.sets.at(-1)?.label;return added;};

/* ---------- «Редактировать тренировку» и «Настроить» ---------- */
function setPlanLineField(s,i,key,id){
 const attributes=`${key==='seconds'?'type="text" inputmode="text"':'type="number" min="0" max="'+({distance:100000,reps:10000,weight:999}[key])+'" step="'+(key==='weight'?'.5':'1')+'" inputmode="decimal"'} data-plan-value="${key}"${key==='weight'&&id&&typeof isStepLoad==='function'&&isStepLoad(id)?' data-step-zero':''} data-plan-index="${i}" value="${key==='seconds'?sportDurationValue(s[key]||0):s[key]||''}" aria-label="${metricName(key)}, строка ${i+1}" placeholder="${key==='seconds'?'0:00':'—'}" ${s.done?'readonly':''}`;
 return `<label class="plan-set-field set-metric">${sportMetricInput(attributes,key==='weight'&&id?(typeof weightUnit==='function'?weightUnit(id):'кг'):SET_LINE_UNITS[key])}</label>`;
}

/* Перерыв упражнения по умолчанию: новый подход в тренировке берёт самый частый перерыв упражнения. */
function exerciseRestSeconds(sets,fallback){const count=new Map();for(const s of sets||[]){const n=setRestSeconds(s);if(n!=null)count.set(n,(count.get(n)||0)+1);}if(!count.size)return fallback||state.lastRestSeconds||60;return [...count].sort((a,b)=>b[1]-a[1])[0][0];}

/* ---------- Переименование строки ---------- */
let setNameEdit=null;
function setNameContext(input){
 if(input.dataset.setLabel!=null){
  const [ei,si]=input.dataset.setLabel.split(',').map(Number),sets=()=>state.active?.exercises[ei]?.sets||[];
  if(!sets()[si])return null;
  return {id:state.active.exercises[ei].id,i:si,get sets(){return sets();},
   save(label){const s=sets()[si];if(!s)return;if(label)s.label=label;else delete s.label;persist();},
   inputs:()=>[...document.querySelectorAll(`.set-name[data-set-label^="${ei},"]`)].map(x=>[x,Number(x.dataset.setLabel.split(',')[1])])};
 }
 const root=input.closest('[data-set-plan]'),draft=root&&setPlanDrafts.get(root.dataset.setPlan),i=Number(input.dataset.planLabel);
 if(!draft?.sets[i])return null;
 return {id:draft.id,i,get sets(){return draft.sets;},
  save(label){const s=draft.sets[i];if(!s)return;if(label)s.label=label;else delete s.label;setNameMirror(root,draft,i,label);},
  inputs:()=>[...root.querySelectorAll('.set-name[data-plan-label]')].map(x=>[x,Number(x.dataset.planLabel)])};
}
// «Настроить» в идущей тренировке: название сразу переходит в тренировку и не считается правкой плана — сохранение
// не сбрасывает перерыв и не просит остановить таймер из-за одного названия.
function setNameMirror(root,draft,i,label){
 const form=root.closest('#exercise-config-form');if(!form||form.dataset.scope!=='active'||form.dataset.ei===''||!state.active)return;
 const ei=Number(form.dataset.ei),e=state.active.exercises[ei];let initial=null;try{initial=JSON.parse(form.dataset.initialPlan||'null');}catch{}
 if(!e||!Array.isArray(initial)||initial.length!==draft.sets.length||e.sets.length!==draft.sets.length)return;
 for(const s of [e.sets[i],initial[i]]){if(!s)continue;if(label)s.label=label;else delete s.label;}
 form.dataset.initialPlan=JSON.stringify(initial);persist();
 for(const node of document.querySelectorAll(`.set-name[data-set-label^="${ei},"]`))setLabelPut(node,setLabelText(e.sets,Number(node.dataset.setLabel.split(',')[1])));
}
function setNameMenuNode(){
 let menu=document.getElementById('set-name-menu');if(menu)return menu;
 menu=document.createElement('div');menu.id='set-name-menu';menu.className='set-name-menu';menu.setAttribute('role','listbox');menu.setAttribute('aria-label','Подсказки названия строки');menu.hidden=true;document.body.append(menu);
 // На iPhone касание списка сначала снимает фокус с поля — выбираем в момент касания и гасим «щелчок» после него.
 menu.addEventListener('pointerdown',e=>{e.preventDefault();setNamePick(e);});
 menu.addEventListener('touchstart',e=>e.preventDefault(),{passive:false});
 menu.addEventListener('mousedown',e=>e.preventDefault());
 menu.addEventListener('click',setNamePick);
 return menu;
}
function setNamePick(e){const b=e.target.closest?.('button[data-name]'),ed=setNameEdit;if(!b||!ed)return;ed.input.value=b.dataset.name;ed.input.blur();}
function setNameShow(){
 const ed=setNameEdit;if(!ed)return;const menu=setNameMenuNode(),q=ed.input.value.trim().toLowerCase();
 const items=setLabelSuggestions(ed.ctx.id,ed.ctx.sets,ed.ctx.i).filter(t=>!q||setLabelShow(t).toLowerCase().startsWith(q)||t.toLowerCase().startsWith(q));
 if(!items.length){menu.hidden=true;return;}
 menu.innerHTML=items.map(t=>`<button type="button" role="option" data-name="${esc(t)}" translate="no">${esc(setLabelShow(t))}</button>`).join('');
 menu.hidden=false;setNamePlace();
}
// Внизу мало места (например, открыта клавиатура) — список открывается вверх.
function setNamePlace(){
 const ed=setNameEdit,menu=document.getElementById('set-name-menu');if(!ed||!menu||menu.hidden)return;
 const r=ed.input.getBoundingClientRect(),h=menu.offsetHeight,w=menu.offsetWidth,vv=window.visualViewport,top0=vv?vv.offsetTop:0,bottom0=vv?vv.offsetTop+vv.height:innerHeight;
 const below=bottom0-r.bottom,above=r.top-top0,up=below<h+8&&above>below;
 menu.style.left=Math.round(Math.max(8,Math.min(r.left,innerWidth-w-8)))+'px';menu.style.top=Math.round(up?r.top-h+4:r.bottom-4)+'px';
}
function setNameCommit(ed){
 if(setNameEdit===ed)setNameEdit=null;const menu=document.getElementById('set-name-menu');if(menu)menu.hidden=true;
 const text=setLabelFromShown(ed.input.value),label=String(text||'').trim()?setLabelNormalize(text):ed.before;
 ed.ctx.save(label);ed.input.placeholder='';
 for(const [node,j] of ed.ctx.inputs())if(node!==setNameEdit?.input)setLabelPut(node,setLabelText(ed.ctx.sets,j));
 if(ed.input.isConnected&&ed.input!==setNameEdit?.input)setLabelPut(ed.input,setLabelText(ed.ctx.sets,ed.ctx.i));
}
// Нажал на название — старое стёрлось (бледной подсказкой), выпал список; ничего не написал — вернулось прежнее.
document.addEventListener('focusin',e=>{
 const input=e.target;if(!input?.classList?.contains('set-name'))return;
 if(setNameEdit&&setNameEdit.input!==input)setNameCommit(setNameEdit);
 const ctx=setNameContext(input);if(!ctx)return;
 setNameEdit={input,ctx,before:typeof ctx.sets[ctx.i]?.label==='string'?ctx.sets[ctx.i].label:''};
 input.placeholder=input.value;input.value='';setNameShow();
});
document.addEventListener('input',e=>{if(setNameEdit?.input===e.target)setNameShow();});
document.addEventListener('focusout',e=>{if(setNameEdit?.input===e.target)setNameCommit(setNameEdit);});
window.addEventListener('keydown',e=>{
 const ed=setNameEdit;if(!ed||e.target!==ed.input)return;
 if(e.key==='Enter'){e.preventDefault();e.stopImmediatePropagation();ed.input.blur();}
 else if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();ed.input.value='';ed.input.blur();}
},true);
if(window.visualViewport){visualViewport.addEventListener('resize',setNamePlace);visualViewport.addEventListener('scroll',setNamePlace);}
window.addEventListener('scroll',setNamePlace,{capture:true,passive:true});
window.addEventListener('resize',setNamePlace);

/* ---------- Пункт 4 (Астамур 15.11.2026): упражнение на время — ▶ прямо в строке ----------
   У строки упражнения на время вместо кружка ▶. Нажал — отсчёт идёт в самой строке (время подхода); время вышло —
   строка отмечается сама и начинается перерыв (кольцо). Во время отсчёта на кнопке ■: нажал — подход закончен раньше
   и отмечен с тем временем, что прошло. Время 0:00 — секундомер: идёт вверх до ■. Зелёной плашки «Секундомер» над
   подходами нет; большой таймер — в «Настроить» (временно, до своего большого таймера — карточка в Todoist). */
const SET_PLAY_ICON='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>',SET_STOP_ICON='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="1" fill="currentColor"/></svg>';
function setPlayButton(e,ei,si,name){
 const t=matchingCountdown('set',ei,si),running=!!(t&&!t.finished);
 return `<button type="button" class="set-check set-play ${running?'running':''}" data-action="set-play" data-ei="${ei}" data-si="${si}" aria-label="${running?'Закончить подход':'Запустить подход'}: ${esc(name)}, ${esc(e.name)}" aria-pressed="${running}"><span class="set-dot set-play-dot">${running?SET_STOP_ICON:SET_PLAY_ICON}</span></button>`;
}
document.addEventListener('click',ev=>{
 const b=ev.target.closest?.('[data-action="set-play"]');if(!b||!state.active)return;ev.preventDefault();ev.stopImmediatePropagation();
 const ei=Number(b.dataset.ei),si=Number(b.dataset.si),s=state.active.exercises[ei]?.sets[si],t=matchingCountdown('set',ei,si);if(!s)return;
 if(t&&!t.finished)toggleWorkoutSetDone(ei,si);else if(!toggleSetCountdown('set',ei,si)){toast('Не удалось запустить подход');return;}
 persist();render();
},true);
// Время вышло — подход отмечается сам (с заданным временем) и сразу начинается перерыв.
{const updateSetCountdownBeforePlay=updateSetCountdown;
 updateSetCountdown=function(){
  const t=state.active?.countdown;
  if(t&&t.kind==='set'&&!t.stopwatch&&!t.finished&&countdownRemaining(t)<=0){const s=state.active.exercises[t.ei]?.sets[t.si];
   if(s&&!s.done){const duration=t.duration;toggleWorkoutSetDone(t.ei,t.si);s.seconds=duration;persist();render();return;}}
  return updateSetCountdownBeforePlay.apply(this,arguments);
 };}
// «Большой таймер» в «Настроить» убран (Астамур 28.11.2026): таймер разворачивается из виджета, «Настроить» закрывается смахиванием вниз.


/* ---------- Перерыв — отдельная строка (Астамур 28.11.2026, холст «Sport: настройка упражнения») ----------
   В «Настроить» и «Редактировать тренировку» перерыв — своя строка «Перерыв» со временем после подхода; смахнул —
   перерыва нет. Внизу плашка «＋ Перерыв | ＋ Подход». Общей строки «Перерыв 1:00» больше нет (решение 15.11.2026
   заменено). Строку подхода переименовали в «Перерыв» — она становится перерывом после строки над ней: её время =
   время перерыва, и в тренировке оно идёт виджетом перерыва, а не подходом. Хранится как раньше: s.restSeconds. */
if(!SET_LABEL_OPTIONS.includes('Перерыв'))SET_LABEL_OPTIONS.push('Перерыв');
function setLabelIsRest(label){return /^перерыв$/i.test(String(label||'').replace(/\s+/g,' ').trim());}
// Номер перерыва: «1 Перерыв», «2 Перерыв»… считаются только строки перерывов (Астамур 28.11.2026: нумеруем всё).
function setRestNumber(sets,i){return (sets||[]).slice(0,i+1).filter((s,j)=>setRestSeconds(s)!=null||(j===sets.length-1&&s.restAfter)).length||1;}
// Время перерыва — всегда в последней колонке, перед кружком: значения стоят одним столбиком и не скачут.
/* Единый вид (Астамур 29.11.2026): перерыв — без кружка, линией между подходами с подписью «1 перерыв 1:00»,
   как в тренировке. Высота между подходами одна и та же, есть перерыв или нет. Время перерыва правится прямо в подписи;
   стёр время — перерыва нет. */
function setPlanDivider(){return '<div class="wf-rest-line wf-rest-plain wf-rest-none" aria-hidden="true"></div>';}
function setRestRowLine(s,i,metrics,cols,done,check,sets){
 const locked=s.done&&s.restDone,up=!!s.restUp,t=sportDurationValue(s.restSeconds);
 return `<div class="wf-rest-row plan-rest-line"><button type="button" class="wf-rest-line" data-rest-drum="plan,${i}" aria-expanded="false" ${locked?'disabled':''} aria-label="Перерыв после строки ${i+1}: ${up?'от 0':t}"><span>перерыв <b class="wf-rest-time">${up?'от 0':t}</b></span></button><input type="hidden" data-plan-rest="${i}" value="${t}"><input type="hidden" data-plan-rest-up="${i}" value="${up?'1':''}"></div>`;
}
setPlanRows=function(draft){
 const metrics=setLineMetrics(draft.metrics),done=draft.sets.some(s=>s.done),cols=setLineColumns(metrics,draft.sets,done?'34px':'',draft.id);
 const rows=draft.sets.map((s,i)=>{
  const name=setLabelText(draft.sets,i);
  const line=`<div class="plan-set-row set-line" style="--set-cols:${cols}">${setLabelInput(`data-plan-label="${i}"`,name,`Название строки ${i+1}`)}${metrics.map((key,j)=>(j?'<span class="set-x" aria-hidden="true">×</span>':'')+setPlanLineField(s,i,key,draft.id)).join('')}${done?(s.done?`<span class="plan-done" role="img" aria-label="Выполнено">${setCheckDot(0)}</span>`:'<span></span>'):''}</div>`;
  const row=!s.done&&draft.sets.length>1?templateEditorSwipe('plan-set',name,`data-action="plan-remove-set" data-plan-index="${i}"`,line):line;
  return row+(setRestSeconds(s)!=null?setRestRowLine(s,i,metrics,cols,done,false,draft.sets):i<draft.sets.length-1?setPlanDivider():'');
 }).join('');
 const last=draft.sets.at(-1),canRest=!!last&&!last.done&&setRestSeconds(last)==null;
 return `<div class="plan-set-list">${setLineHead(metrics,cols,done,draft.id)}${typeof setValuesLookHtml==='function'?setValuesLookHtml(rows,draft.sets):rows}</div><div class="plan-add-actions plan-add-bar"><button type="button" class="plan-add-btn" data-action="plan-add-rest" ${canRest?'':'disabled'}>+ Перерыв</button><button type="button" class="plan-add-btn" data-action="plan-add-set" ${draft.sets.length>=50?'disabled':''}>+ Подход</button></div><p class="plan-error form-error" role="alert"></p>`;
};
// Строка «Перерыв» → перерыв после строки над ней. Первая строка перерывом стать не может (перерыв идёт после подхода).
function setRowToRest(sets,i){
 const s=sets?.[i],prev=sets?.[i-1];if(!s||!prev||s.done||prev.done&&prev.restDone)return false;
 const own=Number(s.seconds)>0?Math.min(3600,Math.round(Number(s.seconds))):null;
 prev.restSeconds=own||setRestSeconds(prev)||setRestSeconds(s)||state.lastRestSeconds||60;sets.splice(i,1);return true;
}
{const setNameContextBeforeRest=setNameContext;
 setNameContext=function(input){
  const ctx=setNameContextBeforeRest(input);if(!ctx)return ctx;
  const save=ctx.save;
  ctx.save=function(label){
   if(!setLabelIsRest(label))return save.call(this,label);
   if(input.dataset.setLabel!=null){
    const [ei,si]=input.dataset.setLabel.split(',').map(Number),w=state.active,e=w?.exercises[ei],t=w?.countdown;
    if(e&&setRowToRest(e.sets,si)){if(t&&t.ei===ei&&t.si>=si-(t.kind==='rest'?1:0))w.countdown=null;persist();setTimeout(render,0);return;}
   }else{
    const root=input.closest('[data-set-plan]'),draft=root&&setPlanDrafts.get(root.dataset.setPlan),i=Number(input.dataset.planLabel);
    if(draft){try{readSetPlanInputs(root);}catch{}if(setRowToRest(draft.sets,i)){setTimeout(()=>{if(root.isConnected)root.innerHTML=setPlanRows(draft);},0);return;}}
   }
   const err=input.closest('[data-set-plan]')?.querySelector('.plan-error');if(err)err.textContent='Перерыв идёт после подхода — переименуй строку ниже.';
   return save.call(this,'');
  };
  return ctx;
 };}
// Перерыв в «Настроить» идущей тренировки отмечается так же, как подход: кружок с галочкой (Астамур 28.11.2026).
// Отметил перерыв — подход над ним тоже считается сделанным.
window.addEventListener('click',e=>{
 const b=e.target.closest?.('[data-action="wf-plan-rest-done"]');if(!b)return;e.preventDefault();e.stopImmediatePropagation();
 const root=b.closest('[data-set-plan]');if(!root)return;
 try{const draft=readSetPlanInputs(root),s=draft?.sets[Number(b.dataset.planIndex)];if(!s)return;if(s.restDone)delete s.restDone;else{s.restDone=true;s.done=true;}root.innerHTML=setPlanRows(draft);}
 catch(error){const box=root.querySelector('.plan-error');if(box)box.textContent=error.message;}
},true);
// «+ Перерыв» берёт время последнего перерыва выше; первый перерыв — 1:00. Общего перерыва на упражнение нет (Астамур 28.11.2026).
function setPrevRestSeconds(sets,i){for(let j=Math.min(i,(sets||[]).length)-1;j>=0;j--){const n=setRestSeconds(sets[j]);if(n!=null)return n;}return 60;}
addPlanRest=function(draft){const s=draft.sets.at(-1);if(!s||s.done||setRestSeconds(s)!=null)return false;s.restSeconds=setPrevRestSeconds(draft.sets,draft.sets.length-1);return true;};

/* Яркое и тусклое (Астамур 29.11.2026): ярко — то, что ввёл сам (или подход уже отмечен); тускло — значение с прошлого
   раза. Значений никогда не было — тусклые нули по ширине колонки («0000» м, «000» кг, «00» повт., «00:00»), без «—».
   Работает в тренировке, в таймере и в «Настроить». */
const SET_ZERO={distance:'0000',weight:'000',reps:'00',seconds:'00:00'};
// Ступени уличного тренажёра — двузначные: пустое поле «00», а не «000» (Астамур 09.12.2026).
function setZero(key,id){return key==='weight'&&id&&typeof isStepLoad==='function'&&isStepLoad(id)?'00':SET_ZERO[key];}
function setValueRef(i,sets){
 if(i.dataset.set){const [ei,si,key]=i.dataset.set.split(',');return {s:state.active?.exercises[ei]?.sets[si],key,id:state.active?.exercises[ei]?.id};}
 if(i.dataset.setTime){const [ei,si]=i.dataset.setTime.split(',');return {s:state.active?.exercises[ei]?.sets[si],key:'seconds'};}
 if(i.dataset.planValue){const plan=i.closest('[data-set-plan]');return {s:sets?.[Number(i.dataset.planIndex)],key:i.dataset.planValue,id:plan&&typeof setPlanDrafts!=='undefined'?setPlanDrafts.get(plan.dataset.setPlan)?.id:null};}
 return null;
}
function setValuesLook(root,sets){
 root.querySelectorAll('input[data-set],input[data-set-time],input[data-plan-value]').forEach(i=>{
  const r=setValueRef(i,sets);if(!r)return;
  if(SET_ZERO[r.key])i.setAttribute('placeholder',i.hasAttribute('data-step-zero')?'00':setZero(r.key,r.id));
  if(r.key==='seconds'&&!i.readOnly&&!i.hasAttribute('readonly')&&/^0?0:00$/.test(String(i.getAttribute('value')||'').trim()))i.setAttribute('value','');
  const prev=!!r.s&&!r.s.done&&(r.s.prevKeys||[]).includes(r.key);
  i.classList.toggle('set-prev',prev);
 });
 return root;
}
function setValuesLookHtml(html,sets){const d=document.createElement('div');d.innerHTML=html;return setValuesLook(d,sets).innerHTML;}
// Вписал своё — значение перестаёт быть «прошлым» и становится ярким.
window.addEventListener('change',ev=>{const i=ev.target;if(!i?.matches?.('input[data-set],input[data-set-time]')||String(i.value).trim()==='')return;const r=setValueRef(i);if(r?.s?.prevKeys){r.s.prevKeys=r.s.prevKeys.filter(k=>k!==r.key);if(!r.s.prevKeys.length)delete r.s.prevKeys;}i.classList.remove('set-prev');},true);
window.addEventListener('input',ev=>{const i=ev.target;if(i?.classList?.contains('set-prev'))i.classList.remove('set-prev');},true);
// Нажал поле — оно пустеет, а прежнее значение видно тускло подсказкой; ушёл — снова нули-подсказка.
window.addEventListener('focusin',ev=>{const i=ev.target;if(!i?.matches?.('input[data-set],input[data-set-time],input[data-plan-value]')||i.readOnly||String(i.value).trim()==='')return;i.dataset.zero=i.getAttribute('placeholder')||'';i.setAttribute('placeholder',i.value);},true);
window.addEventListener('focusout',ev=>{const i=ev.target;if(i?.dataset?.zero==null)return;i.setAttribute('placeholder',i.dataset.zero);delete i.dataset.zero;},true);

/* Новый подход (+ Подход) берёт числа предыдущего — они тусклые, пока не впишешь свои (Астамур 29.11.2026).
   В тренировке, таймере, «Настроить» и редакторе программы. */
function setMarkCopied(s){if(!s)return;const keys=['weight','reps','distance','seconds'].filter(k=>Number(s[k])>0);if(keys.length)s.prevKeys=keys;else delete s.prevKeys;}
{const addWorkoutSetBeforePrev=addWorkoutSet;addWorkoutSet=function(ei){const added=addWorkoutSetBeforePrev(ei);if(added)setMarkCopied(state.active?.exercises[ei]?.sets.at(-1));return added;};}
{const addPlanSetBeforePrev=addPlanSet;addPlanSet=function(draft){const added=addPlanSetBeforePrev(draft);if(added)setMarkCopied(draft.sets.at(-1));return added;};}
window.addEventListener('change',ev=>{const i=ev.target;if(!i?.matches?.('input[data-plan-value]')||String(i.value).trim()==='')return;const root=i.closest('[data-set-plan]'),draft=root&&setPlanDrafts.get(root.dataset.setPlan),s=draft?.sets[Number(i.dataset.planIndex)];if(s?.prevKeys){s.prevKeys=s.prevKeys.filter(k=>k!==i.dataset.planValue);if(!s.prevKeys.length)delete s.prevKeys;}i.classList.remove('set-prev');},true);

// Сменили язык — названия строк в полях на новом языке (поле в фокусе не трогаем).
window.addEventListener('happy-language',()=>{for(const n of document.querySelectorAll('.set-name[data-ru-label]'))if(n!==document.activeElement){n.value=setLabelShow(n.dataset.ruLabel);setLabelFit(n);}setMinUnit();});
// «мин» после времени в строке подхода рисует стиль (workout-flow.css) — слово берём из словаря языка экрана.
function setMinUnit(){try{document.documentElement.style.setProperty('--sport-min-word',JSON.stringify(setLabelShow('мин')));}catch{}}
setMinUnit();
