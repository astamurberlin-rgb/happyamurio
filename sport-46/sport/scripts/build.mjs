/* Сборка Sport — одна команда из корня репозитория: node sport-NN/sport/scripts/build.mjs
 * Склеивает исходники src/ в одну страницу, встраивает справочник упражнений и общие файлы и пишет результат один раз,
 * в папку выпуска: index.html, exercises/, app-icons/, manifest.webmanifest. Промежуточных копий нет (16.11.2026).
 * Проверки берут собранное из памяти: import {files} from './build.mjs' — при импорте на диск ничего не пишется. */
import { readFile, mkdir, writeFile, cp } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { loadSeed, loadLibrary, loadMedia, loadMediaPlaceholder, loadVideos, loadTechnique, EXERCISE_LIBRARY_URL, EXERCISE_MEDIA_VERSION, EXERCISE_VIDEO_VERSION } from './seed.mjs';

const root = new URL('../', import.meta.url);
const [template, app, license] = await Promise.all([
  readFile(new URL('src/app.template.html', root), 'utf8'),
  readFile(new URL('src/app.js', root), 'utf8'),
  readFile(new URL('PHOSPHOR-LICENSE.txt', root), 'utf8'),
]);
// Update 38.2: exercises/equipment/muscles are embedded from the shared exercise library (see scripts/seed.mjs).
const seed=await loadSeed(),exerciseLibrary=await loadLibrary();
// Lab 10.11.2026: HAPPY_SPORT_LAB=1 builds a copy that carries its shared libraries beside it (relative paths), so it
// can be opened outside GitHub Pages. A release build uses ../assets/ from the release folder: the same page works
// at astamurberlin-rgb.github.io/happyamurio/ and at amurio.app/ (25.11.2026).
const LAB=process.env.HAPPY_SPORT_LAB==='1',assetBase=LAB?'./assets/':'../assets/';
const EXERCISE_MEDIA_LIBRARY=assetBase+'exercise-media/'+EXERCISE_MEDIA_VERSION+'/';
const exerciseMediaItems=await loadMedia(),exerciseMediaPlaceholder=await loadMediaPlaceholder();
const exerciseVideos=await loadVideos(),exerciseTechnique=await loadTechnique();
const seedText=JSON.stringify({...seed,exerciseVideos:{items:Object.fromEntries(Object.entries(exerciseVideos).map(([id,v])=>{const base=assetBase+'exercise-media/'+EXERCISE_VIDEO_VERSION+'/';return [id,{...v,video:base+v.video,cover:v.cover&&base+v.cover}]}))},exerciseTechnique,exerciseLibrary:{url:EXERCISE_LIBRARY_URL,version:exerciseLibrary.manifest.version,generated:exerciseLibrary.manifest.generated},exerciseFamilies:exerciseLibrary.families,exerciseCards:exerciseLibrary.cards,exerciseMedia:{base:EXERCISE_MEDIA_LIBRARY,items:exerciseMediaItems,placeholder:exerciseMediaPlaceholder&&{...exerciseMediaPlaceholder,cover:EXERCISE_MEDIA_LIBRARY+exerciseMediaPlaceholder.cover}}});
for (const field of ['workouts','measurements','rawMeasurements']) {
  if (seed[field]?.length) throw new Error('Публичная сборка не должна содержать личные записи: '+field);
}
if (!template.includes('__SEED__') || !template.includes('__APP__')) {
  throw new Error('В шаблоне отсутствуют места для данных или приложения.');
}
const read=path=>readFile(new URL(path,root),'utf8');
const [css,refinementsSource,navIcons,dock]=await Promise.all([
  read('src/refinements.css'),read('src/refinements.js'),read('src/nav-icons.json'),read('src/dock-shape.js')
]);
JSON.parse(navIcons);
const planning=await read('src/planning.js'),scheduleModel=await read('src/schedule-model.js'),scheduleCalendarJs=await read('src/schedule-calendar.js'),catalogGroups=await read('src/catalog-groups.js'),planFact=await read('src/plan-fact.js');
// Update 38.1: exercise icons live once in the shared, immutable library assets/sport-icons/v1/ (repo root).
// The catalog is embedded with absolute src paths; no icon files are copied into the release.
const SPORT_ICON_LIBRARY=assetBase+'sport-icons/v1/';
const sportCatalog=JSON.stringify(JSON.parse(await readFile(new URL('../../assets/sport-icons/v1/catalog.json',root),'utf8')).map(item=>({...item,src:SPORT_ICON_LIBRARY+item.src})));
const sportIcons=(await read('src/sport-icons.js')).replace('__SPORT_ICON_CATALOG__',()=>sportCatalog);
const setTime=await read('src/set-time.js');
const rests=await read('src/set-rest.js'),countdown=await read('src/set-countdown.js'),setSwipe=await read('src/set-swipe.js');
const pause=await read('src/workout-pause.js'),exerciseHistory=await read('src/exercise-history.js'),workoutIdentity=await read('src/workout-identity.js');
// Sport 43: экран замеров общий (shared/happy-measurements.js); здесь только его подключение.
const measurementsScreen=await read('src/measurements-screen.js'),measurementsScreenCss=await read('src/measurements-screen.css');
const recommendations=await read('data/recommended-templates.json');JSON.parse(recommendations);
const muscles=JSON.stringify(exerciseLibrary.muscles);
const library=(await read('src/library-v2.js')).replace('__RECOMMENDED_TEMPLATES__',()=>recommendations.replaceAll('</','<\\/')).replace('__EXERCISE_MUSCLES__',()=>muscles);
// 23.11.2026: дуга кольца энергии — общий движок на холсте shared/happy-energy-ring.js (Day, Meal, Sport, Студия градиентов), вшивается перед виджетом.
const energyJs=(await readShared('happy-energy-ring.js'))+'\n'+(await read('src/energy-widget.js')),energyCss=await read('src/energy-widget.css');
const dataTransfer=await read('src/data-transfer.js');
// 05.12.2026 (Астамур: новый выпуск — новый номер): номер выпуска берётся из метки «Happy Sport · Update NN.N» в data-transfer.js.
// Сборка ставит его в заголовок вкладки и в невидимую отметку перед кодом приложения (после #page, чтобы подвал с версией
// в настройках шёл в странице раньше неё): по ней shared/happy-welcome.js регистрирует
// офлайн-копию (sw.js?v=номер), и с новым номером телефон обновляет её. Раньше отметки при запуске не было (подвал с версией
// рисуется позже, в настройках), копия всегда была «1» и без интернета открывалась та страница, что была при первой установке.
const sportVersion=(dataTransfer.match(/'Happy Sport · Update (\d+\.\d+)'/)||[])[1];
if(!sportVersion)throw new Error("No 'Happy Sport · Update NN.N' label in src/data-transfer.js");
const versionMarkPlace='<div id="toast-root" aria-live="polite"></div>';
if(!template.includes(versionMarkPlace))throw new Error('No place for the version mark in src/app.template.html');
// Sport 42: запуск — общий вход, общий модуль хранения и документы Sport; приложение стартует после них (sport-boot.js).
const sportDocs=await read('src/sport-docs.js'),sportData=await read('src/sport-data.js'),sportSignIn=await read('src/sport-signin.js');
// Sport 43: форматы витрины — общие файлы: сводка и плановые занятия, замеры тела, свитчи связи.
// Sport 43.2: рамка выбора только с клавиатуры и без полос прокрутки — общий файл shared/happy-input.js, один для трёх приложений.
// Sport 44 (прототип Sport v2): первый экран, вход, профиль и цели — общие экраны shared/happy-screens.js, happy-welcome.js,
// happy-person.js, happy-goals.js; связь со Sport — src/sport-account.js. Они — часть запуска: первый экран появляется сразу.
// 05.12.2026 (проба языков, Астамур: язык — в аккаунте): shared/happy-i18n.js первым, чтобы экран переводился с первой отрисовки.
const boot=[await readShared('happy-i18n.js'),await readShared('happy-input.js'),await readShared('happy-account.js'),await readShared('happy-store.js'),await readShared('happy-sport-summary.js'),await readShared('happy-measurements.js'),await readShared('happy-app-links.js'),await readShared('happy-food.js'),
 await readShared('happy-screens.js'),await readShared('happy-privacy.js'),await readShared('happy-welcome.js'),await readShared('happy-person.js'),await readShared('happy-goals.js'),sportDocs,
 // Лаборатория (ветка sport-lab-44, 16.11.2026): вместо sport-boot.js — lab-boot.js (вход «Лаборатория», без сервера, пример
 // данных), после sport-account.js — lab-head.js (строка внизу настроек). Выпуск берёт только sport-boot.js.
 await read(LAB?'src/lab-boot.js':'src/sport-boot.js'),await read('src/sport-account.js'),...(LAB?[await read('src/lab-head.js')]:[])].join('\n');
// Лаборатория: адреса соседей уже вписаны сборкой — apps.json с сайта не запрашивается.
const happyLinks=(await readShared('happy-links.js')).replace(LAB?'if(!root.fetch||!root.document)':'\0',()=>'if(true)'),releaseNotesShared=await readShared('release-notes.js'),releaseNotes=await read('src/release-notes.js'),templatePicker=await read('src/template-picker.js');
const iconStudioBridge=await read('src/icon-studio-bridge.js');
const setPlan=await read('src/set-plan.js'),freeTimerJs=await read('src/free-timer.js');
const quickValueInput=await read('src/quick-value-input.js'),restPill=await read('src/rest-pill.js');
// Кнопки соседей ведут на постоянные адреса ../day/ и ../meal/ (16.11.2026; относительные с 25.11.2026): номера выпусков Day и Meal
// в страницу не вшиваются, после их выпуска Sport пересобирать не нужно. Текущую папку подставляет shared/happy-links.js.
const refinements=refinementsSource;
const exerciseConfig=await read('src/exercise-config.js'),exercisePlayer=await read('src/exercise-player.js'),experienceCss=await read('src/exercise-experience.css'),timerPrototypeCss=await read('src/timer-prototype.css');
async function readShared(name){
  try{return await readFile(new URL('../shared/'+name,root),'utf8')}
  catch(e){if(e.code!=='ENOENT')throw e;return readFile(new URL('shared/'+name,root),'utf8')}
}
// 17.11.2026: оформление Happy (AGENTS.md, раздел 4) — последним слоем.
const designRulesCss=await read('src/design-rules.css');
// Астамур 21.11.2026: барабан времени и длительности — общий кусок Day и Sport (shared/happy-drum.js и .css).
const drumJs=await readShared('happy-drum.js'),drumCss=await readShared('happy-drum.css');
// Астамур 21.11.2026: выбор периода журнала — как в Meal, общий кусок shared/happy-period.js и .css.
const periodJs=await readShared('happy-period.js'),periodCss=await readShared('happy-period.css');
// Астамур 21.11.2026: за открытым листом страница не прокручивается — общий shared/happy-scroll-lock.js.
const scrollLockJs=await readShared('happy-scroll-lock.js');
// Астамур 02–03.12.2026: клавиатура телефона — общий shared/happy-keyboard.js и .css: пока курсор в поле, нижнее меню скрыто и не едет
// вместе со страницей; клавиатура ушла — проявляется на месте. Меню помечено в шаблоне (data-happy-kb="menu").
const keyboardJs=await readShared('happy-keyboard.js'),keyboardCss=await readShared('happy-keyboard.css');
// Астамур 26.11.2026: выпадающий список Happy вместо системного меню — общий shared/happy-select.js.
const selectJs=await readShared('happy-select.js');
// Общие цвета трёх приложений (лаборатория 21.11.2026): shared/happy-colors.css, первым среди стилей.
const colorsCss=await readShared('happy-colors.css');
const sharedCss=await readShared('happy-ui.css'),measurementsCss=await readShared('happy-measurements.css'),screensCss=await readShared('happy-screens.css')+'\n'+await readShared('happy-privacy.css');
// Sport 41: связь приложений — общий модуль shared/happy-app-links.js и свитчи Sport (src/app-links.js)
const sportAppLinks=await read('src/app-links.js');
const sportFoodCounters=await read('src/food-counters.js');
const workoutInteractions=await read('src/workout-interactions.js');
const exerciseContext=await read('src/exercise-context.js')+'\n'+await read('src/exercise-families.js')+'\n'+await read('src/exercise-technique.js'),exerciseContextCss=await read('src/exercise-context.css')+'\n'+await read('src/exercise-technique.css');
const timerActions=await read('src/timer-actions.js'),timerActionsCss=await read('src/timer-actions.css');
const metricField=await read('src/metric-field.js'),metricCss=await read('src/metric-field.css');
const appearanceCss=await readShared('happy-appearance.css');
const appearanceJs=(await Promise.all(['happy-gradients.js','happy-reference-themes.js','happy-appearance.js'].map(readShared))).join('\n');
// Пример Amurio (25.11.2026): сценарий — общий файл, тренировки — свои; кнопки в «Для разработчика».
const sportSample=(await readShared('happy-sample.js'))+'\n'+(await read('src/sport-sample.js'));
const settingsLayout=await read('src/settings-layout.js'),settingsLayoutCss=await read('src/settings-layout.css');
// Lab 10.11.2026 18:50: audit simplifications (decisions «Да» on the audit page), loaded after everything else.
const auditSimplify=await read('src/audit-simplify.js'),auditSimplifyCss=await read('src/audit-simplify.css');
// Sport 43.3 (лаборатория 15.11.2026): слои поверх прежних, по порядку — редактор тренировки (✓ вверху, удаления свайпом,
// один перерыв на упражнение), подход одной строкой (кружок с кольцом перерыва, ▶ у упражнений на время), журнал
// (лист занятия, пометки «Пропущено» / «Перенесено», лента с Meal).
const templateEditor=await read('src/template-editor.js'),templateEditorCss=await read('src/template-editor.css');
// Аудит единообразия 18.11.2026: листы — закрытие, шаг назад, «Правки не сохранены · Вернуть». Стоит последним.
const sheetRules=await read('src/sheet-rules.js');
// Sport 44.5 (19.11.2026): «Настроить тему» — ленты темы и главной кнопки в карточке аккаунта.
const appearanceCarousels=await read('src/appearance-carousels.js'),appearanceCarouselsCss=await read('src/appearance-carousels.css');
// Аудит единообразия 18.11.2026: удаление — свайп влево, «Удалить» внизу карточки, свои тренировки в Настройках.
const deleteRules=await read('src/delete-rules.js');
// Проход по Sport под дизайн-систему (25.11.2026): слой стилей и поведения — последним.
const designPass=await read('src/design-pass.js'),designPassCss=await read('src/design-pass.css');
// Ввод тренировки (лаборатория 26.11.2026): порядок значений, последние значения, лист тренировки, «Настроить» — последним.
const workoutFlow=await read('src/workout-flow.js'),workoutFlowCss=await read('src/workout-flow.css');
// Аудит единообразия 18.11.2026: большой таймер — из настроек упражнения, круги = подходы, «Сохранить» отмечает подходы.
const timerRules=await read('src/timer-rules.js');
// Таймер-циферблат (Астамур 27.11.2026): верх закреплён, круги 80, подходы — строки упражнения.
const timerDial=(await read('src/timer-dial.js'))+'\n'+(await read('src/free-dial.js'))+'\n'+(await read('src/timer-pill.js')),timerDialCss=await read('src/timer-dial.css');
// Расписание сериями (Астамур 02.12.2026): одна карточка на тренировку, вкладка «Расписание» в Журнале — последним.
const scheduleHome=await read('src/schedule-home.js'),scheduleHomeCss=await read('src/schedule-home.css');
const panelGripOverCss=await read('src/panel-grip-over.css');
const setLine=await read('src/set-line.js'),setLineCss=await read('src/set-line.css');
const sportJournal=await read('src/sport-journal.js'),sportJournalCss=await read('src/sport-journal.css');
const strongNativeCore=await read('src/strong-native-core.js'),strongNativeMappings=await read('src/strong-native-mappings.js'),strongNativeUI=await read('src/strong-native-ui.js');
// Lab 10.11.2026: a lab copy says so in its title and version line and lists its own note first in the update history;
// links to the neighbouring apps point at the published site, because the lab copy lives elsewhere.
const labNote=LAB?JSON.parse(await readFile(new URL('../LAB-NOTES.json',root),'utf8')):null;
const labText=text=>!LAB?text:text.replaceAll("'Happy Sport · Update "+sportVersion+"'",()=>JSON.stringify(labNote.label)).replace('const sportReleases=[',()=>'const sportReleases=['+JSON.stringify(labNote.release)+',');
// Some viewers frame a hosted page without storage access (localStorage throws). The lab copy then keeps its journal
// in memory for the visit instead of stopping at «Журнал защищён». Release builds are not touched.
const labStorageShim=`<script>(function(){try{window.localStorage.getItem('happy-lab-probe');return}catch(e){}
function memory(){var m=new Map();return {getItem:function(k){k=String(k);return m.has(k)?m.get(k):null},setItem:function(k,v){m.set(String(k),String(v))},removeItem:function(k){m.delete(String(k))},clear:function(){m.clear()},key:function(i){var keys=Array.from(m.keys());return i<keys.length?keys[i]:null},get length(){return m.size}}}
try{Object.defineProperty(window,'localStorage',{value:memory(),configurable:true});Object.defineProperty(window,'sessionStorage',{value:memory(),configurable:true});Object.defineProperty(window,'indexedDB',{value:undefined,configurable:true});window.happyLabMemoryStorage=true}catch(e){}})();</script>`;
// Лаборатория: полоски наверху нет (Астамур 16.11.2026: «портит интерфейс»); к серверу страница не обращается (connect-src 'none').
const labBar='';
const labPage=page=>!LAB?page:page.replace(/connect-src [^;]*;/,()=>"connect-src 'none';").replace('<body><div class="bg"></div>',()=>'<body>'+labBar+'<div class="bg"></div>').replace(/<title>[^<]*<\/title>/,()=>'<title>'+labNote.label+'</title>').replaceAll('href="/happyamurio/',()=>'href="https://astamurberlin-rgb.github.io/happyamurio/').replace('<script',()=>labStorageShim+'<script');
const html = labPage(template
  .replace(/<title>[^<]*<\/title>/,()=>'<title>Happy Sport · Update '+sportVersion+'</title>')
  .replace(versionMarkPlace,m=>m+'<span hidden data-app-version="'+sportVersion+'"></span>')
  .replace('</style>',()=>colorsCss+css+energyCss+sharedCss+experienceCss+timerPrototypeCss+metricCss+exerciseContextCss+timerActionsCss+appearanceCss+settingsLayoutCss+auditSimplifyCss+templateEditorCss+setLineCss+sportJournalCss+measurementsCss+measurementsScreenCss+screensCss+drumCss+periodCss+keyboardCss+designRulesCss+appearanceCarouselsCss+designPassCss+workoutFlowCss+timerDialCss+scheduleHomeCss+panelGripOverCss+'\n</style>')
  .replace('__BOOT__',()=>boot)
  .replace('__SEED__', () => seedText.replaceAll('</', '<\\/'))
  .replace('__APP__', () => [sportAppLinks,sportIcons,metricField,drumJs,periodJs,scrollLockJs,keyboardJs,selectJs,sportData,app,dock,refinements.replace('__NAV_ICONS__',()=>navIcons),scheduleModel,scheduleCalendarJs,planning,library,rests,pause,countdown,setTime,setSwipe,exerciseHistory,workoutIdentity,energyJs,labText(dataTransfer),setPlan,exerciseConfig,exercisePlayer,quickValueInput,restPill,iconStudioBridge,catalogGroups,planFact,freeTimerJs,sportFoodCounters,releaseNotesShared,happyLinks,labText(releaseNotes),templatePicker,workoutInteractions,exerciseContext,timerActions,appearanceJs,strongNativeCore,strongNativeMappings,strongNativeUI,sportSignIn,sportSample,settingsLayout,auditSimplify,templateEditor,setLine,sportJournal,measurementsScreen,timerRules,deleteRules,sheetRules,appearanceCarousels,designPass,workoutFlow,timerDial,scheduleHome].join('\n'))
  .replace('</body>', () => `<!-- Phosphor Icons license\n${license.replaceAll('\r\n', '\n')}\n--></body>`));
// Всё собранное: путь внутри папки выпуска → текст.
const files=new Map([['index.html',html]]);
// Lab 10.11.2026: an exercise page takes its text from the family in the library and its pictures from the media
// library; both are embedded here, so the page keeps working offline and never carries its own copy of the text.
// A card of its own (other equipment, families.json «cards») gets a page of its own from the same source: the family's
// phases and breathing, one variant and no pills; the file is named by the exercise id.
const cardPages=exerciseLibrary.cards.map(c=>{const family=exerciseLibrary.families.find(f=>f.id===c.techniqueFrom);return {...family,id:c.exerciseId,name:c.name,baseExerciseId:c.exerciseId,single:true,file:c.exerciseId,variants:[{exerciseId:c.exerciseId,pill:'',name:c.name,grip:c.grip,accent:c.accent,...(c.note?{note:c.note}:{})}],retiredExerciseIds:[]}});
for(const family of [...exerciseLibrary.families.filter(f=>f.page),...cardPages]){
  const source=await read('src/exercises/'+family.page+'.html');
  if(!source.includes('__EXERCISE_FAMILY__')||!source.includes('__EXERCISE_MEDIA__'))throw new Error('Exercise page has no places for family data: '+family.page);
  const pageBase=(LAB?'../assets/':'../../assets/')+'exercise-media/'+EXERCISE_MEDIA_VERSION+'/',media={};
  for(const v of family.variants){const item=exerciseMediaItems[v.exerciseId];if(item?.frames)media[v.exerciseId]={frames:Object.fromEntries(Object.entries(item.frames).map(([k,path])=>[k,pageBase+path]))}}
  const inline=value=>JSON.stringify(value).replaceAll('</','<\\/');
  // The page shows the full name of the chosen variant when it is opened on its own.
  const {file,...pageSource}=family,pageFamily={...pageSource,variants:family.variants.map(v=>({...v,fullName:v.name||exerciseLibrary.exercises.find(e=>e.id===v.exerciseId)?.name||family.name}))};
  const page=source.replace('__HAPPY_COLORS__',()=>colorsCss).replace('__EXERCISE_FAMILY__',()=>inline(pageFamily)).replace('__EXERCISE_MEDIA__',()=>inline(media));
  files.set('exercises/'+(family.file||family.page)+'.html',page);
}
export {files};
// Запущено командой — записать в папку выпуска (лаборатория — в lab/) вместе со значками и файлом установки.
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const out=new URL(LAB?'../lab/':'../',root);
  for(const [path,text] of files){const to=new URL(path,out);await mkdir(new URL('./',to),{recursive:true});await writeFile(to,text)}
  await cp(new URL('src/app-icons',root),new URL('app-icons',out),{recursive:true});
  await cp(new URL('src/manifest.webmanifest',root),new URL('manifest.webmanifest',out));
  console.log('Sport built: '+[...files.keys()].join(', ')+(LAB?' (лаборатория, lab/)':''));
}
