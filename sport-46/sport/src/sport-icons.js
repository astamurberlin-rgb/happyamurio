// Только значки ручного выбора сохраняются в записях. Рисунок карточки выбирается по её постоянному ID.
const sportIconFiles=__SPORT_ICON_CATALOG__;
const SPORT_ICONS=sportIconFiles.filter(item=>!item.cards);
const sportCardSources=new Map();
for(const item of sportIconFiles)for(const id of item.cards||[])sportCardSources.set(id,item.src);
function sportCardIcon(id){return sportCardSources.has(id)?'card:'+id:''}
// Подготовить каждый WebP один раз, чтобы без сети и при перерисовке рисунки были сразу. Два назначения одного рисунка
// разделяют файл и декодированную картинку. 23.12.2026: раньше все 410 запросов уходили при запуске, до первых значков
// экрана, и те ждали в общей очереди. Теперь сначала грузится экран (событие load), потом остальные по SPORT_ICON_WARM_BATCH
// за раз, с низким приоритетом и в паузах между кадрами. Рисунки, которые экран уже взял, повторно не запрашиваются.
const sportIconWarm=[],SPORT_ICON_WARM_BATCH=4;
// 23.12.2026, поиск: какие рисунки уже есть в памяти. Готовые в списках рисуются сразу. Ещё не загруженные: первые
// строки списка (их видно сразу) — с высоким приоритетом, остальные — с низким, чтобы сотни картинок ниже экрана
// не задерживали видимые. loading="lazy" не берём: замер 23.12 показал, что с ним видимые появляются позже.
const sportIconReady=new Set(),SPORT_ICON_LIST_FIRST=12;
globalThis.document?.addEventListener?.('load',ev=>{const t=ev.target;if(t?.classList?.contains('sport-icon'))sportIconReady.add(t.getAttribute('src'))},true);
function sportIconLazy(html){let n=0;return String(html).replace(/<img class="icon sport-icon" src=\x22([^\x22]*)\x22/g,(m,src)=>sportIconReady.has(src.replaceAll('&amp;','&'))?m:m+(n++<SPORT_ICON_LIST_FIRST?' fetchpriority="high"':' fetchpriority="low"'))}
function sportIconsWarm(){
 if(sportIconWarm.length||typeof Image!=='function')return;
 const doc=globalThis.document,taken=new Set();
 for(const img of doc?.images||[])taken.add(img.currentSrc||img.src);
 const queue=[];
 for(const item of sportIconFiles){
  const img=new Image();img.decoding='async';if('fetchPriority' in img)img.fetchPriority='low';sportIconWarm.push(img);
  let url=item.src;try{url=new URL(item.src,location.href).href}catch{}
  if(taken.has(url)){img.src=item.src;img.decode?.().then(()=>sportIconReady.add(item.src),()=>{});continue}
  queue.push([img,item.src]);
 }
 const idle=globalThis.requestIdleCallback?fn=>requestIdleCallback(fn,{timeout:1000}):fn=>setTimeout(fn,30);
 const next=()=>{
  const entry=queue.shift();if(!entry)return;
  const [img,src]=entry,done=()=>idle(next);
  img.src=src;(img.decode?img.decode():Promise.resolve()).then(()=>{sportIconReady.add(src);done()},done);
 };
 for(let i=0;i<SPORT_ICON_WARM_BATCH;i++)next();
}
// Начинать после первой отрисовки: load ждёт картинки экрана. На первом открытии запросы до clients.claim() обходят
// офлайн-кеш, поэтому ждём ещё и обработчик (не дольше 3 секунд). Лаборатория может работать без него.
function sportIconsWarmLater(){
 const worker=globalThis.navigator?.serviceWorker,doc=globalThis.document;
 const start=()=>{
  if(worker&&!worker.controller&&/^https?:$/.test(location.protocol)){
   worker.addEventListener('controllerchange',sportIconsWarm,{once:true});
   setTimeout(sportIconsWarm,3000);
  }else sportIconsWarm();
 };
 const later=()=>globalThis.setTimeout?setTimeout(start,0):start();
 if(!doc||doc.readyState==='complete'||typeof globalThis.addEventListener!=='function')later();
 else globalThis.addEventListener('load',later,{once:true});
}
sportIconsWarmLater();
function baseSportIcon(number){return SPORT_ICONS.find(i=>i.group==='base'&&i.number===number)?.id}
const sportIconAliases={barbell:1,waves:14,'person-simple':7,'person-simple-walk':11};
let sportStudioState={placements:{},overrides:{},custom:[]},sportStudioMedia={};
function sportIconId(name){return sportIconAliases[name]?baseSportIcon(sportIconAliases[name]):name}
function sportIconSafeUrl(value){
 if(typeof value!=='string'||!value.trim())return '';
 if(value.length<=7500000&&/^data:image\/(?:png|webp|jpeg);base64,[a-z0-9+/=]+$/i.test(value))return value;
 try{const url=new URL(value,location.href);return url.protocol==='https:'||(url.protocol==='http:'&&url.origin===location.origin)?url.href:''}catch{return ''}
}
function sportIconEscape(value){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function sportStudioAsset(id,seen=new Set()){
 if(!id||seen.has(id))return '';seen.add(id);
 const item=SPORT_ICONS.find(i=>i.id===id||(Array.isArray(i.aliases)&&i.aliases.includes(id))),custom=(sportStudioState.custom||[]).find(i=>i?.id===id);
 const oldAlias=item?.aliases?.find(alias=>sportStudioState.overrides?.[alias]);
 const overrideId=sportStudioState.overrides?.[id]?id:oldAlias||id,override=sportStudioState.overrides?.[overrideId];let replacement='';
 if(override?.kind==='upload')replacement=sportIconSafeUrl(sportStudioMedia['replace:'+overrideId]);
 else if(override?.kind==='url')replacement=sportIconSafeUrl(override.url);
 else if(override?.kind==='catalog')replacement=sportStudioAsset(override.sourceId,seen);
 if(replacement)return replacement;
 if(item)return item.src;   // v2: неизменяемая папка, адрес без ?v= — копия на телефоне одна (21.12.2026)
 if(custom)return sportIconSafeUrl(sportStudioMedia[id]||custom.src);
 return '';
}
function sportStudioPlacement(key){
 const placement=sportStudioState.placements?.[key];if(!placement)return '';
 if(placement.kind==='catalog')return sportStudioAsset(placement.id);
 if(placement.kind==='url')return sportIconSafeUrl(placement.url);
 if(placement.kind==='upload')return sportIconSafeUrl(sportStudioMedia['placement:'+key]);
 return '';
}
function sportStudioCategoryIcon(name){const id=sportIconId(name),key='category:'+id;return sportStudioPlacement(key)?'studio:'+key:name}
function sportStudioExerciseIcon(id){const key='exercise:'+id;return sportStudioPlacement(key)?'studio:'+key:undefined}
function sportIconMarkup(name){
 const source=typeof name==='string'&&name.startsWith('card:')?sportCardSources.get(name.slice(5)):
  typeof name==='string'&&name.startsWith('studio:')?sportStudioPlacement(name.slice(7)):sportStudioAsset(sportIconId(name));
 return source?`<img class="icon sport-icon" src="${sportIconEscape(source)}" alt="" width="64" height="64">`:'';
}
function workoutIconOptions(kind,selected){const option=(id,label,title=label)=>`<button type="button" data-action="choose-workout-icon" data-icon="${id}" aria-label="${title}" title="${title}" aria-pressed="${id===selected}">${icon(id||kindIcon(kind))}<span>${label}</span></button>`;return option('','По виду спорта')+['base','people'].map(group=>`<h3 class="icon-group-title">${group==='base'?'Виды спорта и оборудование':'Варианты людей'}</h3>`+SPORT_ICONS.filter(i=>i.group===group).map(i=>option(i.id,i.label,i.title)).join('')).join('')}
// Only infer a picture when the title clearly names a sport. Manual choices
// remain authoritative and unrecognised names retain their existing fallback.
function namedSportIcon(value){
 const text=String(value||'').toLowerCase().replaceAll('ё','е');
 const matches=[
  [/биатлон/,40],[/стрельб.*лук|лучн|archery/,38],[/верхов|конн.{0,12}спорт|езд.{0,8}лошад|equestrian/,39],
  [/жим ногами|leg.press/,41],[/рыбал|рыбная ловля|fishing/,42],[/яхт|парусн.{0,12}спорт|sailing/,43],
  [/фигурн.{0,12}катан|коньк|figure.skat/,44],[/ролик|роллер|inline.skat/,30],
  [/бег.{0,15}дорож|treadmill/,45],[/настольн.{0,12}теннис|table.tennis/,23],
  [/бадминтон/,24],[/падел|сквош|padel|squash/,25],[/теннис|tennis/,22],
  [/адаптивн|коляск|wheelchair/,35],[/волейбол/,21],[/баскетбол/,20],[/футбол/,19],
  [/сноуборд|snowboard/,29],[/лыж|skiing/,28],[/скалолаз|climbing/,27],[/бокс|boxing|муай|muay|^mma$|^мма$|смешанн.{0,4}единоборств/,26],
  [/серф|surfing/,32],[/каяк|каноэ|kayak/,31],[/танц|danc/,33],[/поход|треккинг|hiking/,34],
  [/плаван|swimming/,14],[/йога|пилатес|yoga|pilates/,16],[/растяж|stretch/,15],
  [/аэробик|aerobic/,17],[/велосипед|велоспорт|cycling/,12],[/бег|running/,10],[/ходьб|walking/,11],
  [/отжим|push.up/,9],[/турник|подтяг|pull.up/,7]
 ];
 const match=matches.find(([re])=>re.test(text));
 return match?baseSportIcon(match[1]):undefined;
}
// У вида спорта есть ID, у начатой из него тренировки остаётся только название.
// Учитываем точное название, чтобы «Баскетбол на коляске» сохранил свой значок.
function sportActivityIcon(title,fallback,activityId){
 const category=namedSportIcon(title)||fallback;
 const assigned=sportStudioCategoryIcon(category);
 if(assigned!==category||sportStudioState.overrides?.[sportIconId(category)])return assigned;
 if(!activityId&&title){
  const key=String(title).trim().toLowerCase();
  activityId=SEED.activities?.find(a=>a.name_ru.toLowerCase()===key)?.id;
 }
 return sportCardIcon(activityId)||category;
}
function exerciseSportIcon(e){const assigned=sportStudioExerciseIcon(e.id)||sportCardIcon(e.id);if(assigned)return assigned;const text=((e.name||'')+' '+(e.category||'')+' '+(Array.isArray(e.equipment)?e.equipment.join(' '):e.equipment||'')).toLowerCase();if(e.id==='machine-leg-press'||/жим ногами/.test(text))return sportStudioCategoryIcon(baseSportIcon(41));const matches=[[/плаван/,14],[/растяж|мобил/,15],[/йога|пилатес/,16],[/гантел/,2],[/штанг/,1],[/гир[яеи]/,3],[/блок|кроссовер/,4],[/резин|эспандер/,5],[/брусь/,8],[/подтяг|турник|перекладин/,7],[/тренаж[её]р/,6],[/велосипед/,12],[/эллип/,13],[/бег/,10],[/ходьб/,11],[/скакал|размин/,18],[/отжим/,9]];return sportStudioCategoryIcon(baseSportIcon(matches.find(([re])=>re.test(text))?.[1]||37))}
