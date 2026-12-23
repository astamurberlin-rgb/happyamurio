/* Значок своего упражнения (Астамур 11.12.2026, «да» на макет «Только макет: своё упражнение со значком»).
 * Форма своего упражнения («Создать упражнение» и «Изменить»): значок квадратиком слева в поле «Название», как у тренировки;
 * нажал — сетка значков спорта из assets/sport-icons/v6 (пересжатые v2), первым «Из каталога» (картинка, которую упражнение берёт само).
 * Выбранный значок хранится в упражнении: sportIcon (id из набора значков); пусто — «Из каталога».
 * Карточка любого упражнения (справочного и своего): тот же значок, что в списке каталога, слева от заголовка.
 * Настройка справочного упражнения («Настроить») выбора значка не получает: значок задаётся только своему. */

function exerciseOwnIconValue(value){return typeof value==='string'&&SPORT_ICONS.some(i=>i.id===value)?value:'';}
// Своё упражнение с выбранным значком — этот значок везде, где упражнение рисуется картинкой (список, карточка, тренировка).
{const exerciseSportIconBeforeOwn=exerciseSportIcon;exerciseSportIcon=function(e){const own=exerciseOwnIconValue(e?.sportIcon)||exerciseOwnIconValue(exercise(e?.id)?.sportIcon);return own||exerciseSportIconBeforeOwn(e);};}

// Картинка «Из каталога»: что упражнение показало бы без своего значка (для нового — по названию).
function exerciseCatalogIcon(form){
 const e=exercise(form?.dataset.id),name=String(form?.elements.name?.value||'').trim();
 return exerciseSportIcon({...(e||{category:'Мои упражнения'}),id:e?.id||'',sportIcon:'',name:name||e?.name||''});
}
function exerciseIconPreview(form){
 const chosen=exerciseOwnIconValue(form.elements.exerciseIcon?.value),button=form.querySelector('.exercise-icon-toggle');
 if(button)button.innerHTML=icon(chosen||exerciseCatalogIcon(form));
 const auto=form.querySelector('[data-action="choose-exercise-icon"][data-icon=""]');
 if(auto){const pic=auto.querySelector('.icon');if(pic)pic.outerHTML=icon(exerciseCatalogIcon(form));}
}
function exerciseIconField(form){
 if(!form||form.querySelector('[name="exerciseIcon"]'))return;
 const row=form.querySelector('.exercise-title-row'),input=row?.querySelector('[name="name"]');if(!row||!input)return;
 const e=exercise(form.dataset.id),selected=exerciseOwnIconValue(e?.sportIcon),inputId='exercise-config-name';
 const options=workoutIconOptions('gym',selected).replaceAll('data-action="choose-workout-icon"','data-action="choose-exercise-icon"');
 row.innerHTML=`<div class="workout-name-row workout-name-inline"><div class="workout-name-text"><label for="${inputId}">Название</label><div class="workout-name-input"><button class="workout-icon-toggle exercise-icon-toggle" type="button" data-action="toggle-exercise-icons" aria-label="Выбрать значок упражнения" aria-expanded="false" aria-controls="exercise-config-icons"></button><input id="${inputId}" name="name" required maxlength="120" value="${esc(input.value)}" placeholder="Название упражнения"><button type="button" data-action="focus-exercise-title" aria-label="Редактировать название упражнения">${icon('pencil-simple')}</button></div></div></div>`;
 row.classList.add('exercise-title-row-icon');
 row.insertAdjacentHTML('afterend',`<input type="hidden" name="exerciseIcon" value="${esc(selected)}"><fieldset class="workout-icon-picker" id="exercise-config-icons" hidden><legend>Значок упражнения</legend><div class="workout-icon-options">${options}</div></fieldset>`);
 const auto=form.querySelector('[data-action="choose-exercise-icon"][data-icon=""]');
 if(auto){auto.setAttribute('aria-label','Из каталога');auto.title='Из каталога';const label=auto.querySelector('span');if(label)label.textContent='Из каталога';}
 exerciseIconPreview(form);
}
document.addEventListener('click',event=>{
 const b=event.target.closest?.('#exercise-config-form [data-action="toggle-exercise-icons"],#exercise-config-form [data-action="choose-exercise-icon"],#exercise-config-form [data-action="focus-exercise-title"]');if(!b)return;
 event.preventDefault();event.stopImmediatePropagation();
 const form=b.closest('form'),picker=form.querySelector('#exercise-config-icons'),toggle=form.querySelector('.exercise-icon-toggle');
 if(b.dataset.action==='focus-exercise-title'){form.elements.name.focus();form.elements.name.select();return;}
 if(b.dataset.action==='toggle-exercise-icons'){picker.hidden=!picker.hidden;toggle.setAttribute('aria-expanded',String(!picker.hidden));return;}
 form.elements.exerciseIcon.value=exerciseOwnIconValue(b.dataset.icon);
 for(const option of picker.querySelectorAll('[data-icon]'))option.setAttribute('aria-pressed',String(option.dataset.icon===b.dataset.icon));
 exerciseIconPreview(form);picker.hidden=true;toggle.setAttribute('aria-expanded','false');toggle.focus();
},true);
// Новое упражнение без выбранного значка: «Из каталога» подстраивается под название, пока его пишут.
document.addEventListener('input',event=>{const form=event.target.closest?.('#exercise-config-form');if(form&&event.target.name==='name'&&form.elements.exerciseIcon)exerciseIconPreview(form);});

// Выбор значка — только при создании своего упражнения и в «Изменить» своего.
{const openEditorBeforeIcon=openExerciseEditor;openExerciseEditor=function(id,ei=null,source=null){
 const result=openEditorBeforeIcon.apply(this,arguments);
 if(!id&&ei==null&&!source){const form=$('#exercise-config-form');if(form&&form.dataset.scope==='library')exerciseIconField(form);}
 return result;
};}
{const openOwnEditBeforeIcon=openOwnExerciseEdit;openOwnExerciseEdit=function(c){
 const result=openOwnEditBeforeIcon.apply(this,arguments);
 const form=$('#modal-root #exercise-config-form');if(form?.dataset.edit==='own')exerciseIconField(form);
 return result;
};}
// Сохранение: значок из формы уходит в упражнение вместе с остальным (пусто — «Из каталога»).
{const saveDefinitionBeforeIcon=saveExerciseDefinition;saveExerciseDefinition=function(sourceId,entry,...rest){
 const form=document.getElementById('exercise-config-form'),field=form?.elements.exerciseIcon;
 if(!field||(form.dataset.id||'')!==(sourceId||''))return saveDefinitionBeforeIcon.call(this,sourceId,entry,...rest);
 const next=saveDefinitionBeforeIcon.call(this,sourceId,{...entry,sportIcon:exerciseOwnIconValue(field.value)},...rest);
 if(next&&!next.sportIcon){delete next.sportIcon;const own=state.customExercises?.find(x=>x.id===next.id);if(own)delete own.sportIcon;}
 return next;
};}

// Карточка упражнения: значок слева от заголовка, тот же, что в списке каталога.
function exerciseContextIcon(){
 const c=exerciseContext;if(!c?.sheet)return;const top=c.sheet.querySelector('.sheet-top'),title=top?.querySelector('.exercise-context-title');if(!title)return;
 const e=exercise(c.variantId||c.id);if(!e)return;
 let box=top.querySelector('.exercise-context-icon');
 if(!box){box=document.createElement('span');box.className='exercise-context-icon';box.setAttribute('aria-hidden','true');title.before(box);}
 box.innerHTML=icon(exerciseSportIcon(e));
}
{const mountBeforeIcon=mountExerciseContext;mountExerciseContext=function(){const result=mountBeforeIcon.apply(this,arguments);try{exerciseContextIcon();}catch{}return result;};}
{const variantBeforeIcon=selectFamilyVariant;selectFamilyVariant=function(){const result=variantBeforeIcon.apply(this,arguments);try{exerciseContextIcon();}catch{}return result;};}
