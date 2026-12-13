/* Лаборатория Sport, шаг 21 (решения Астамура 15.11.2026 18:01–18:18 в комментариях к странице описи
 * «Тренировка: опись и прототип»). Редактор тренировки проще:
 * - вверху листа ✓ в кружке — сохранить; длинной кнопки «Сохранить тренировку» внизу нет;
 * - у правки нет заголовка: лист открыли кнопкой «Редактировать», повторять незачем (у новой — «Новая тренировка»);
 * - в поле названия нет карандаша; нет поля «Вид» — вид берётся по картинке, как у новой тренировки;
 * - название упражнения — просто заголовок: заменить = удалить и добавить другое;
 * - нет переключателя «На время»: как считать упражнение, задают его настройки;
 * - все удаления — свайпом по строке (упражнение, подход, перерыв), без крестиков.
 * Свайп — тот же, что у подходов в идущей тренировке (set-swipe.js). Этот файл грузится после audit-simplify.js. */

function templateEditorSwipe(kind,label,deleteAttrs,content){
 return `<div class="set-swipe editor-swipe" data-swipe-kind="${kind}" tabindex="0" role="group" aria-label="${esc(label)}. Свайп влево — удалить" aria-keyshortcuts="Delete"><button type="button" class="swipe-delete" ${deleteAttrs} aria-label="Удалить: ${esc(label)}">${icon('trash')}<span>Убрать</span></button><div class="swipe-content">${content}</div></div>`;
}

templateItemRow=function(item=['','main',1]){
 const draft=setPlanFromItem(item),name=exercise(item[0])?.name||'Упражнение';
 // Аудит единообразия 18.11.2026: справа от названия — значок настроек, как в идущей тренировке; открывает ту же
 // страницу упражнения на «Настроить» с теми же настройками (пилюля «Что записываем», подходы, перерыв, плеер).
 return `<div class="card template-item">${templateEditorSwipe('exercise',name,'data-action="remove-template-item"',`<div class="template-exercise-heading"><input type="hidden" name="exerciseId" value="${esc(item[0])}">${typeof wfPlanPic==='function'?wfPlanPic(item[0]):''}<h3 class="template-exercise-name">${esc(name)}</h3><button type="button" class="exercise-menu-button template-exercise-more" data-action="template-exercise-more" aria-haspopup="menu" aria-expanded="false" aria-label="Ещё: ${esc(name)}">${EXERCISE_DOTS}</button></div>`)}<input type="hidden" name="phase" value="${esc(item[1]||'main')}">${setPlanMarkup(draft)}</div>`;
};
function openTemplateExerciseSettings(row){
 const id=row?.querySelector('[name=exerciseId]')?.value,root=row?.querySelector('[data-set-plan]'),draft=root&&setPlanDrafts.get(root.dataset.setPlan),definition=exercise(id);
 if(!definition||!draft)return;
 try{readSetPlanInputs(root);}catch(e){}
 const source={id,name:draft.localName||definition.name,phase:draft.phase||'main',metrics:clone(draft.metrics),sets:clone(draft.sets),timerConfig:clone(draft.localTimerConfig||exerciseTimerConfig(definition))};
 holdTemplateSheet('exercise');
 withTemplateSheetOpening(()=>openExerciseEditor(id,null,source));
 // Вложенный лист — сверху «← К тренировке», как у выбора упражнения (аудит 18.11.2026).
 document.querySelector('#modal-root .sheet-top')?.insertAdjacentHTML('afterend','<button type="button" class="text-btn template-picker-back sheet-back" data-action="template-picker-back">← К тренировке</button>');
 templateExerciseApply=({metrics,sets,timerConfig})=>{
  draft.metrics=metrics;draft.sets=sets;draft.localTimerConfig=timerConfig;draft.lastRestSeconds=setPlanLastRest(sets)||draft.lastRestSeconds;
  restoreTemplateSheetTo('exercise');
  root.innerHTML=setPlanRows(draft);toast('Настройки перенесены в тренировку');
  row.querySelector('[data-action="template-exercise-more"]')?.focus({preventScroll:true});
 };
}
/* ⋯ у упражнения в редакторе — как в тренировке (Астамур 29.11.2026): меню «Настройки упражнения» и «Убрать». */
function templateMoreClose(){const m=document.querySelector('.tpl-ex-menu');if(!m)return false;m.remove();document.querySelectorAll('[data-action="template-exercise-more"][aria-expanded="true"]').forEach(b=>b.setAttribute('aria-expanded','false'));return true;}
let templateMoreRow=null;
window.addEventListener('click',e=>{
 const b=e.target.closest?.('[data-action="template-exercise-more"],[data-tpl-menu]');
 if(!b){if(!e.target.closest?.('.tpl-ex-menu'))templateMoreClose();return;}
 e.preventDefault();e.stopImmediatePropagation();
 if(b.dataset.action==='template-exercise-more'){if(templateMoreClose())return;templateMoreRow=b.closest('.template-item');const m=document.createElement('div');m.className='exercise-menu wf-ex-menu tpl-ex-menu';m.setAttribute('role','menu');
  m.innerHTML='<button type="button" role="menuitem" data-tpl-menu="settings">Настройки упражнения</button><button type="button" role="menuitem" class="danger" data-tpl-menu="remove">Убрать</button>';
  const r=b.getBoundingClientRect();m.style.top=Math.round(r.bottom+4)+'px';m.style.right=Math.round(document.documentElement.clientWidth-r.right)+'px';document.body.append(m);b.setAttribute('aria-expanded','true');m.querySelector('button')?.focus({preventScroll:true});return;}
 const row=templateMoreRow;templateMoreClose();if(!row)return;
 if(b.dataset.tplMenu==='settings')openTemplateExerciseSettings(row);
 if(b.dataset.tplMenu==='remove'){const kill=row.querySelector('[data-action="remove-template-item"]');if(kill)kill.click();else row.remove();}
},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&templateMoreClose())e.stopPropagation();},true);

// Подходы и перерывы без крестиков. Удалить можно то же, что раньше: не единственный и не сделанный подход,
// перерыв у несделанного подхода. Тот же список — и в «Настроить» у упражнения в идущей тренировке.
setPlanRows=function(draft){
 const rows=draft.sets.map((s,i)=>{
  const title=sportPhrase(s.done?'{n} подход · выполнен':'{n} подход',{n:i+1});
  const set=`<div class="plan-set-row" style="--plan-fields:${draft.metrics.length}"><div class="plan-set-title"><span>${title}</span></div><div class="plan-set-values">${draft.metrics.map(key=>setPlanField(draft,s,i,key)).join('')}</div></div>`;
  const setRow=!s.done&&draft.sets.length>1?templateEditorSwipe('plan-set',`Подход ${i+1}`,`data-action="plan-remove-set" data-plan-index="${i}"`,set):set;
  if(setRestSeconds(s)==null)return setRow;
  const rest=`<div class="plan-rest-row"><label>Перерыв${sportMetricInput(`type="text" inputmode="text" data-plan-rest="${i}" value="${sportDurationValue(s.restSeconds)}" aria-label="Перерыв после подхода ${i+1}" ${s.done&&s.restDone?'readonly':''}`,'')}</label></div>`;
  return setRow+(!s.done?templateEditorSwipe('plan-rest',`Перерыв после подхода ${i+1}`,`data-action="plan-remove-rest" data-plan-index="${i}"`,rest):rest);
 }).join('');
 return `<div class="plan-set-list">${rows}</div><div class="plan-add-actions"><button type="button" class="text-btn" data-action="plan-add-set" ${draft.sets.length>=50?'disabled':''}>${icon('plus')} Подход</button><button type="button" class="text-btn" data-action="plan-add-rest" ${!draft.sets.length||draft.sets.at(-1).done||setRestSeconds(draft.sets.at(-1))!=null?'disabled':''}>${icon('plus')} Перерыв</button></div><p class="plan-error form-error" role="alert"></p>`;
};

function simplifyTemplateSheet(){
 const form=document.getElementById('template-form'),sheet=form?.closest('.sheet');if(!sheet||sheet.dataset.saveBottom)return;
 const editing=!!form.dataset.id;
 form.classList.add('template-form-simple');form.classList.toggle('template-form-edit',editing);
 if(editing){sheet.querySelector('.sheet-top')?.setAttribute('hidden','');sheet.removeAttribute('aria-labelledby');sheet.setAttribute('aria-label','Редактировать тренировку');}
 // Аудит единообразия 18.11.2026: «Сохранить» всегда внизу, после всех правок — ✓ вверху больше нет.
 // Внизу как у тренировки (Астамур 29.11.2026): «Начать тренировку», «Сохранить», «Добавить в расписание». Начать и расписание сперва сохраняют.
 if(!form.querySelector(':scope > .template-save')){const old=[...form.querySelectorAll(':scope > button.primary[type=submit]')];for(const b of old)b.remove();form.insertAdjacentHTML('beforeend',`<div class="template-actions"><button type="submit" class="button primary template-start" data-after="start">${icon('play')} Начать тренировку</button><button type="submit" class="button template-save">Сохранить</button><button type="submit" class="button template-plan" data-after="plan-template">${icon('calendar-blank')} Добавить в расписание</button></div>`);}
 const add=form.querySelector(':scope > [data-action="add-template-item"]');if(add){add.classList.add('wf-plan-add');add.innerHTML=`${icon('plus')}<b>Добавить упражнение</b>`;}
 sheet.dataset.saveBottom='1';
 form.querySelector('[data-action="focus-workout-title"]')?.remove();
 const kind=form.querySelector('select[name=kind]')?.closest('label');if(kind)kind.style.display='none';
}
const editTemplateBeforeSimple=editTemplate;
editTemplate=function(id,fromActive=false){editTemplateBeforeSimple(id,fromActive);simplifyTemplateSheet();};
// Лист тренировки возвращается из стопки после выбора упражнения — ✓ и остальное уже на месте; на всякий случай проверить.
new MutationObserver(()=>simplifyTemplateSheet()).observe(document.getElementById('modal-root'),{childList:true});

// «Вид» у правки тоже по картинке: выбрана своя картинка — вид от неё, иначе прежний.
window.addEventListener('submit',e=>{
 const form=e.target;if(form?.id!=='template-form'||!form.dataset.id)return;
 const kind=kindFromWorkoutIcon(form.elements.icon?.value);if(kind&&form.elements.kind)form.elements.kind.value=kind;
},true);

// Свайп можно начать и с поля числа: строка подхода почти вся из полей. Нажатие без сдвига по-прежнему открывает поле.
window.addEventListener('pointerdown',e=>{
 const row=e.target.closest?.('.editor-swipe');if(!row||e.button>0||!e.target.closest('input'))return;
 setSwipeGesture={row,id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,horizontal:false};
},true);

// После сохранения — то, что выбрали кнопкой: начать тренировку или добавить в расписание.
window.addEventListener('submit',e=>{
 const form=e.target;if(form?.id!=='template-form')return;const after=e.submitter?.dataset?.after;if(!after)return;
 const before=new Set(templates().map(t=>t.id)),known=form.dataset.id;
 setTimeout(()=>{const id=known||templates().map(t=>t.id).find(x=>!before.has(x));if(!id)return;const b=document.createElement('button');b.type='button';b.hidden=true;b.dataset.action=after;b.dataset.id=id;document.body.append(b);b.click();b.remove();},350);
},true);
