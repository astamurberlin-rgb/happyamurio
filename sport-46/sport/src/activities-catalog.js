/* Виды спорта в Каталоге (исследование 08.12.2026, «да» Астамура на правки).
   57 видов активности давно лежат в SEED.activities, но вкладку «Виды спорта» убрали вместе с вкладками Каталога.
   Теперь они показываются в Каталоге под упражнениями отдельным разделом теми же карточками; поиск и выбор вида спорта
   их тоже фильтруют, а фильтры мышц и оборудования прячут (у вида спорта их нет).
   Нажатие начинает тренировку с названием вида. Если у вида есть пара в справочнике упражнений (бег, ходьба, вело,
   гребля, плавание), в тренировку сразу добавляется это упражнение с полями «время» и «дистанция»; у остальных видов
   время берётся из самой тренировки (начало и конец), а упражнения можно добавить внутри, как обычно. */
const ACTIVITY_EXERCISE={
 'walk-outdoor':'walking','walk-treadmill':'walking','nordic-walk':'walking','hike':'walking','wheelchair-walk':'walking',
 'run-outdoor':'running','run-treadmill':'running','trail-run':'running','wheelchair-run':'running',
 'cycle-outdoor':'cycling','cycle-indoor':'cycling','air-bike':'cycling','hand-cycle':'cycling',
 'rowing-indoor':'rowing','rowing-outdoor':'rowing','paddling':'rowing',
 'elliptical':'elliptical','step-aerobics':'aerobics',
 'swim-pool':'swimming-pool','swim-open-water':'swimming-open-water'
};
// Группа Каталога для вида без пары в справочнике; у вида с парой группа берётся у упражнения. Игровые, водные кроме
// плавания и гребли, зимние и прочие виды видны только при «Все группы».
// Единоборства (Астамур 10.12.2026): бокс, кикбоксинг, муай-тай, MMA, борьба и боевые искусства видны и под фильтром «Единоборства».
const ACTIVITY_SPORT={conditioning:'cardio',cardio:'cardio',mobility:'mobility',recovery:'mobility',strength:'gym',combat:'combat'};
function activityKey(a){return String(a.id).replace(/^hsp\.activity\./,'')}
// Справочник 2.16 (16.12.2026): виды «Мини-батут» и «Прыжки на батуте» лежат в группах батута; выбор «Батут» показывает оба.
const ACTIVITY_GROUP={rebounding:'trampoline-mini',trampoline:'trampoline-big'};
function activitySport(a){if(ACTIVITY_GROUP[activityKey(a)])return ACTIVITY_GROUP[activityKey(a)];const ex=ACTIVITY_EXERCISE[activityKey(a)];if(ex){const d=exercise(ex);if(d&&typeof exerciseSports==='function')return exerciseSports(d)[0];}return ACTIVITY_SPORT[a.category]||''}
// У вида могут быть другие названия (aliases): «тайский бокс» находит «Муай-тай», «мма» кириллицей и «смешанные единоборства» — «MMA».
function activityMatches(a,q){const n=x=>String(x||'').trim().toLowerCase().replaceAll('ё','е');q=n(q);return !q||[a.name_ru,...(a.aliases||[])].some(x=>n(x).includes(q))}
function visibleActivities(q){
 if((typeof libraryMuscle!=='undefined'&&libraryMuscle!=='all')||(typeof category!=='undefined'&&category!=='all'))return [];
 const sport=typeof librarySport==='undefined'?'all':librarySport;
 return (SEED.activities||[]).filter(a=>activityMatches(a,q)&&(sport==='all'||activitySport(a)===sport||(typeof groupAncestors==='function'&&groupAncestors(activitySport(a)).includes(sport))));
}
function activityHint(a){const ex=ACTIVITY_EXERCISE[activityKey(a)],d=ex&&exercise(ex);return d&&exerciseMetrics(d).includes('distance')?'Время и дистанция':'Время тренировки'}
function activityCard(a){return `<button class="card exercise-card" data-action="activity-start" data-id="${esc(a.id)}"><span class="placeholder sport-thumbnail">${icon(sportStudioCategoryIcon(namedSportIcon(a.name_ru)||(a.category==='water'?'waves':'person-simple')))}</span><span class="grow"><h3>${esc(a.name_ru)}</h3><small>${activityHint(a)}</small></span>${icon('plus')}</button>`}
function activitiesMarkup(q){const list=visibleActivities(q);return list.length?`<div class="section-title"><h2>Виды спорта</h2></div><div class="exercise-list activity-list">${list.map(activityCard).join('')}</div>`:''}
{const libraryResultsBeforeActivities=libraryResults;libraryResults=function(){const html=libraryResultsBeforeActivities.apply(this,arguments);return html+activitiesMarkup(query)};}
/* Вид спорта сначала открывается, потом «Начать» (Астамур 10.12.2026: «странно, что тренировка начинается сразу»).
   Нажатие открывает лист новой тренировки с названием вида и кнопкой «Начать тренировку»; время идёт только после неё.
   Уже идёт другая тренировка — как раньше, показываем её. Пара из справочника (бег, плавание…) добавляется при старте. */
let activityPending=null;
function startActivity(id){
 const a=(SEED.activities||[]).find(x=>x.id===id);if(!a)return;
 if(state.active){startWorkout(null,a.name_ru);return;}
 editTemplate();
 const input=document.querySelector('#template-form [name=title]');if(!input)return;
 input.value=a.name_ru;input.dispatchEvent(new Event('input',{bubbles:true}));activityPending=a.id;
}
{const startBeforeActivity=startWorkout;startWorkout=function(id,title){
 const a=activityPending&&(SEED.activities||[]).find(x=>x.id===activityPending),had=!!state.active;activityPending=null;
 const r=startBeforeActivity.apply(this,arguments);
 if(!a||had||!state.active||id||state.active.title!==a.name_ru||state.active.exercises.length)return r;
 const ex=ACTIVITY_EXERCISE[activityKey(a)];if(!ex||!exercise(ex))return r;
 const n=state.active.exercises.length;pickExercise(ex);
 const e=state.active.exercises[n];if(e&&e.name!==a.name_ru&&!/^swimming/.test(ex)&&exercise(ex).name!==a.name_ru){e.name=a.name_ru;persist();render();}
 return r;
};}

/* У упражнений единоборств в Каталоге вместо групп мышц — для каких видов спорта подходит (Астамур 10.12.2026). */
const COMBAT_ALL='Бокс, кикбоксинг, муай-тай, MMA';
const COMBAT_FITS={'combat-speed-bag':'Бокс','combat-double-end-bag':'Бокс, кикбоксинг'};
{const cardBeforeCombat=exerciseCard;exerciseCard=function(e,action){const html=cardBeforeCombat.apply(this,arguments);
 return e&&/^combat-/.test(e.id||'')?html.replace(/<small>.*?<\/small>/,()=>`<small>${COMBAT_FITS[e.id]||COMBAT_ALL}</small>`):html;};}
