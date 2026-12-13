/* Lab 10.11.2026 · Exercise families: variants of one movement (for pull-ups — the grip) behind one library card.
   Data: SEED.exerciseFamilies (exercise library, families.json) and SEED.exerciseMedia (exercise media library).
   A variant stays a separate exercise with its own stable id and its own history; the family only groups them:
   one card in the library, one pill per variant in the instructions, and the chosen pill is what gets added. */
const exerciseFamilies=SEED.exerciseFamilies||[],exerciseCards=SEED.exerciseCards||[],exerciseMedia=SEED.exerciseMedia||{base:'',items:{}};
const retiredFamilyIds=new Set(exerciseFamilies.flatMap(f=>f.retiredExerciseIds||[]));
// Справочник 2.14 (Астамур, 11.12.2026): у подтягиваний два ряда чипов — «Хват» (variants) и «Вид» (kinds: свой вес,
// с весом, с резинкой, в гравитроне). Вид — отдельное упражнение со своей историей; «свой вес» (exerciseId null) —
// выбранный хват. Все они одна карточка в Каталоге.
function familyKinds(f){return (f?.kinds||[]).filter(k=>k.exerciseId)}
function familyMemberIds(f){return [...f.variants.map(v=>v.exerciseId),...familyKinds(f).map(k=>k.exerciseId)]}
function exerciseFamily(id){return exerciseFamilies.find(f=>familyMemberIds(f).includes(id)||(f.retiredExerciseIds||[]).includes(id))}
function ruCount(n,one,few,many){const w=n%10===1&&n%100!==11?one:n%10>=2&&n%10<=4&&(n%100<12||n%100>14)?few:many;return n+' '+w}
function familySummary(f){const kinds=(f.kinds||[]).length;return f.kindNoun&&kinds?ruCount(f.variants.length,'хват','хвата','хватов')+' · '+ruCount(kinds,'вид','вида','видов'):familyVariantCount(f.variants.length,f.variantNoun)}
function exerciseMediaUrl(id,key='cover'){if(id==='placeholder')return exerciseMedia.placeholder?.cover||''; /* embedded with its full library address */const item=exerciseMedia.items?.[id],path=key==='cover'?item?.cover:item?.frames?.[key];return path?exerciseMedia.base+path:''}
function familyVariantCount(n,noun){const word=n%10===1&&n%100!==11?'вариант':n%10>=2&&n%10<=4&&(n%100<12||n%100>14)?'варианта':'вариантов';return n+' '+word+(noun?' '+noun:'')}

// Retired ids (earlier duplicates) stay resolvable in old workouts, but search and pickers no longer offer them.
const matchesBeforeFamilies=matches;
matches=function(e,q){return !retiredFamilyIds.has(e.id)&&matchesBeforeFamilies(e,q)};
// Lab 10.11.2026 16:55: «разминка» / «разогрев» and «заминка» find the warm-up and cool-down exercises (the library's
// «Разминка» and «Заминка» filters, exerciseSports in library-v2.js) — their names do not contain these words.
const phaseSearchWords={warmup:['разминка','разогрев','warm-up','warmup'],cooldown:['заминка','cool-down','cooldown']};
function phaseSearch(q){const word=String(q||'').trim().toLowerCase().replaceAll('ё','е');if(word.length<4||/\s/.test(word))return null;return Object.keys(phaseSearchWords).find(k=>phaseSearchWords[k].some(w=>w.startsWith(word)||word.startsWith(w.slice(0,6))))||null}
const matchesBeforePhases=matches;
matches=function(e,q){if(matchesBeforePhases(e,q))return true;const phase=phaseSearch(q);return !!(phase&&e?.id&&!retiredFamilyIds.has(e.id)&&typeof exerciseSports==='function'&&exerciseSports(e).includes(phase))};

// Library list: one card per family. It opens on the variant the search named, otherwise on a favourite or the base.
const filteredBeforeFamilies=filteredExercises;
filteredExercises=function(q=query){
 const found=filteredBeforeFamilies(q),favorites=new Set(state.favoriteExercises||[]),out=[],done=new Set();
 for(const e of found){
  const family=exerciseFamily(e.id);
  if(!family){out.push(e);continue}
  if(done.has(family.id))continue;done.add(family.id);
  const members=familyMemberIds(family).map(id=>found.find(x=>x.id===id)).filter(Boolean);if(!members.length)continue;
  const searching=!!String(q||'').trim(),opened=(!searching&&members.find(x=>favorites.has(x.id)))||members[0];
  out.push({...opened,name:family.name,familyId:family.id,familyNote:familySummary(family)});
  // В поиске под карточкой семейства — каждый найденный хват и вид своей строкой («Подтягивания · вариант»).
  if(searching&&family.kinds)for(const m of members)out.push({...m,familyRow:family.name+' · вариант'});
 }
 return out;
};
const cardBeforeFamilies=exerciseCard;
exerciseCard=function(e,action='exercise-detail'){const html=cardBeforeFamilies(e,action);return e.familyRow?html.replace('<button ',()=>'<button data-family-row ').replace(/<small>[\s\S]*?<\/small>/,()=>'<small>'+esc(e.familyRow)+'</small>'):e.familyNote?html.replace('<small>',()=>'<small>'+esc(e.familyNote)+' · '):html};

// Pictures: an exercise with its own cover in the media library shows it instead of the sport icon.
// A picture assigned by hand in Icon Studio still wins.
// Lab 10.11.2026 16:55: the placeholder (Daniel sitting on the floor) only replaces the generic fallback — the sneakers
// of «Другое занятие» that an exercise gets when neither its name nor its category matches a picture (own exercises,
// new library entries). Every picture the app finds by name or category stays as it was.
const sportIconBeforeFamilies=exerciseSportIcon;
exerciseSportIcon=function(e){if(sportStudioExerciseIcon(e.id))return sportIconBeforeFamilies(e);if(e.icon==='placeholder'&&exerciseMediaUrl('placeholder'))return 'media:placeholder'; /* справочник 2.15: «Отдых» */if(exerciseMediaUrl(e.id))return 'media:'+e.id;const found=sportIconBeforeFamilies(e);return found===baseSportIcon(37)&&exerciseMediaUrl('placeholder')?'media:placeholder':found};
const iconMarkupBeforeFamilies=sportIconMarkup;
sportIconMarkup=function(name){
 if(typeof name==='string'&&name.startsWith('media:')){const src=exerciseMediaUrl(name.slice(6));if(src)return `<img class="icon sport-icon${name==='media:placeholder'?' is-placeholder':''}" src="${sportIconEscape(src)}" alt="" width="64" height="64" loading="lazy" decoding="async">`}
 return iconMarkupBeforeFamilies(name);
};

// The instructions page reports the chosen pill; the card (title, star, History and Add tabs) follows it.
function selectFamilyVariant(id){
 const c=exerciseContext;if(!c||id===(c.variantId||c.id))return;
 c.variantId=id;currentExerciseId=id;
 const heading=c.sheet.querySelector('.exercise-context-title');if(heading)heading.textContent=exercise(id).name;
 const star=c.sheet.querySelector('.favorite-star');if(star)star.outerHTML=exerciseFavoriteButton();
}
const selectTabBeforeFamilies=selectExerciseContextTab;
selectExerciseContextTab=function(key,focus=false){
 const c=exerciseContext;
 if(c&&c.form.isConnected&&c.context==='library'&&c.variantId&&c.variantId!==c.id&&key!=='instructions')return openExerciseContext(c.variantId,key);
 return selectTabBeforeFamilies(key,focus);
};
// Sport 46.16 (Астамур, 05.12.2026): подтягивания показывают технику из справочника, как остальные упражнения, вместо
// прежней страницы семейства. Хват выбирается чипами над техникой; выбранный чип — то упражнение, что добавляется
// («Настроить»), и у него своя «История». Карточка на другом снаряде (параллельные рукояти) — без чипов, с «Хват и акцент».
// У варианта без своей техники (широкий, узкий хваты) — техника основного хвата, исходное положение — со своим хватом.
const retiredFamilyTarget={'pull-up-wide':'wide-pull-up','chin-up-wide':'chin-up'};
function familyTechniqueId(id){if(exerciseTechnique.items?.[id])return id;const base=String(id).replace(/^wide-|-(narrow|wide)$/g,'');return exerciseTechnique.items?.[base]?base:null}
const familyRecordLines={reps:'повторы',added_load:'повторы и дополнительный вес (кг)',band_reps:'повторы и помощь резинки (кг)',assisted_reps:'повторы и помощь гравитрона (кг)'};
function familyChipRow(label,items,selected,attr){return `<p class="ex-chip-label">${esc(label)}</p><div class="chips ex-grip-chips" role="group" aria-label="${esc(label)}">${items.map(x=>`<button type="button" class="${x===selected?'selected':''}" ${attr}="${esc(x.exerciseId||'')}" aria-pressed="${x===selected}">${esc(x.pill)}</button>`).join('')}</div>`}
function familyInstructionsHtml(id,context){
 const family=exerciseFamily(id),card=exerciseCards.find(c=>c.exerciseId===id);if(!family&&!card)return null;
 const kinds=family?.kinds||[],kind=kinds.find(k=>k.exerciseId===id)||kinds.find(k=>k.exerciseId===null);
 const v=family?(family.variants.find(x=>x.exerciseId===id)||family.variants.find(x=>x.exerciseId===retiredFamilyTarget[id])||family.variants[0]):card;
 const isKind=!!(kind&&kind.exerciseId);
 let chips='';
 if(family&&context!=='local'){
  if(kinds.length)chips=familyChipRow('Хват',family.variants,isKind?family.variants[0]:v,'data-ex-variant')+familyChipRow('Вид',kinds,kind,'data-ex-kind');
  else chips=`<div class="chips ex-grip-chips" role="group" aria-label="Хват">${family.variants.map(x=>`<button type="button" class="${x===v?'selected':''}" data-ex-variant="${esc(x.exerciseId)}" aria-pressed="${x===v}">${esc(x.pill)}</button>`).join('')}</div>`;
 }
 const shown=isKind?id:v.exerciseId,record=kinds.length?familyRecordLines[exercise(shown)?.profile]:'';
 const grip=`<h3 class="ex-tech-h">Хват и акцент</h3><ul class="ex-tech-card ex-grip"><li>Хват: ${esc(v.grip)}</li><li>Акцент: ${esc(v.accent)}</li>${v.note?`<li>${esc(v.note)}</li>`:''}${record?`<li>Записываешь: ${esc(record)}</li>`:''}</ul>`;
 const techId=familyTechniqueId(shown),borrowed=techId&&techId!==shown;
 const technique=techId?exerciseTechniqueHtml(techId,borrowed?{start:[{text:'Вис на перекладине, хват: '+v.grip+'. Руки полностью прямые, тело висит свободно.'}]}:null):'';
 return `<div class="ex-instructions">${chips}${exerciseVideoHtml(shown)}${grip}${technique}</div>`;
}
document.addEventListener('click',event=>{
 const b=event.target.closest('[data-ex-variant],[data-ex-kind]'),c=exerciseContext;if(!b||!c||!c.form.isConnected||!c.panels.instructions.contains(b))return;
 event.preventDefault();
 const family=exerciseFamily(c.id);if(!family)return;
 // Хват — к этому хвату своим весом. Вид — к упражнению вида; «Свой вес» — к выбранному хвату (у вида выбран основной).
 const current=c.variantId||c.id,currentGrip=family.variants.some(v=>v.exerciseId===current)?current:family.variants[0].exerciseId;
 const next=b.dataset.exVariant!==undefined?b.dataset.exVariant:(b.dataset.exKind||currentGrip);
 if(!familyMemberIds(family).includes(next)||!exercise(next))return;
 // Аудит единообразия 18.11.2026: в идущей тренировке другой хват — это другое упражнение со своей историей. Приложение
 // спрашивает, заменить ли; «Отмена» оставляет прежний хват.
 if(c.context==='active'){const current=state.active?.exercises[c.ei];if(current&&next!==current.id)askExercise('Заменить на «'+exercise(next).name+'»?','Подходы этой тренировки дальше пойдут в историю нового упражнения.','Заменить',()=>replaceWorkoutExercise(c.ei,next));return}
 selectFamilyVariant(next);c.panels.instructions.innerHTML=exerciseContextInstructions(next,c.context);
});
