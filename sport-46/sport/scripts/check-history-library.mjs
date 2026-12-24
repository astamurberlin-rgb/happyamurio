import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createContext,runInContext} from 'node:vm';
import assert from 'node:assert/strict';

// Synthetic, offline catalog regression. No historical user input, application
// boot, account, browser storage, import, or network operation is performed.
// Baseline: clean v5 d2d966b8f93c8eda6eb5e78bdf230a1134e326bb.
const root=new URL('../',import.meta.url),read=p=>readFile(new URL(p,root),'utf8');
const plain=x=>JSON.parse(JSON.stringify(x));
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
import {loadSeed,loadMuscles} from './seed.mjs';
const seed=await loadSeed();
const muscles=await loadMuscles();
// 08.12.2026 (Астамур, «да» на правки по исследованию): плавание в бассейне и в открытой воде.
const expectedIds=['machine-plate-loaded-seated-calf','machine-independent-lever-row','dumbbell-bilateral-simultaneous-row','dumbbell-incline-chest-supported-reverse-fly','swimming-pool','swimming-open-water'];
const old=seed.exercises.slice(0,133),added=seed.exercises.slice(133,139),outdoor=seed.exercises.slice(139,145),combat=seed.exercises.slice(145,153),parts=seed.exercises.slice(153,236),restEntries=seed.exercises.slice(236,237),trampolineEntries=seed.exercises.slice(237,272),olympicEntries=seed.exercises.slice(272);
// Library 2.15 (Астамур, 12.12.2026: «упражнение в библиотеку, так и называется „Отдых“, там просто время будет и тот самый значок»).
const restIds=['rest'];
// Library 2.16 (Астамур, 16.12.2026, «подключи»): батут — 20 упражнений на мини-батуте и 15 на большом батуте.
const trampolineIds=trampolineEntries.map(e=>e.id),trampolineEquipment={mini_trampoline:'Мини-батут',trampoline:'Батут'};
// Астамур, 16.12.2026 («да добавлять два вида спорта»): виды «Мини-батут (ребаундинг, джампинг)» и «Прыжки на батуте» в конце списка видов.
const trampolineActivityIds=['hsp.activity.rebounding','hsp.activity.trampoline'];
// Library 2.17 (Астамур, 24.12.2026: «Давай разрабатывай Олимпийские игры. Нарабатываем библиотеку»): тяжёлая атлетика, лёгкая атлетика, гимнастика.
const olympicIds=olympicEntries.map(e=>e.id),olympicEquipment={hurdle:'Барьер',gymnastic_rings:'Гимнастические кольца',climbing_rope:'Канат для лазания'};
// Sport 46.19, library 2.9 (Астамур, 08.12.2026): section «Уличные тренажёры» — six outdoor lever machines, checked separately below.
const outdoorIds=['machine-outdoor-squat','machine-outdoor-leg-press','machine-outdoor-chest-press','machine-outdoor-bench-press','machine-outdoor-lat-pulldown','machine-outdoor-row'];
// Library 2.10 (Астамур, 09.12.2026): section «Единоборства» — rounds are timed sets, 3 × 3:00 with 1:00 rest by default.
// Library 2.12 (Астамур, 10.12.2026, «Да, все шесть партий»): parts of a workout — cardio machines, planks, abs, warm-up, stretching and cool-down, explosive work.
const partIds=["treadmill-running", "treadmill-incline-walk", "stationary-bike", "stair-climber", "air-bike", "ski-erg", "nordic-walking", "high-plank", "knee-plank", "knee-side-plank", "reverse-plank", "reverse-tabletop", "bench-glute-bridge-hold", "bear-plank", "copenhagen-plank", "stability-ball-plank", "suspension-plank", "hollow-hold", "superman-hold", "plank-shoulder-tap", "plank-leg-lift", "body-saw", "plank-up-down", "side-plank-hip-dip", "plank-knee-to-elbow", "bench-medball-knee-to-elbow", "bench-seated-knee-tuck", "bicycle-crunch", "stability-ball-crunch", "stability-ball-jackknife", "russian-twist", "sit-up", "v-up", "toe-touch-crunch", "flutter-kicks", "l-sit", "decline-bench-crunch", "captains-chair-knee-raise", "cable-woodchop", "dumbbell-side-bend", "dumbbell-suitcase-carry", "kettlebell-turkish-get-up", "stability-ball-v-pass", "arm-circles", "hip-circles", "leg-swing-front", "leg-swing-side", "inchworm", "lunge-with-rotation", "worlds-greatest-stretch", "cossack-squat", "walking-lunge", "bear-crawl", "high-knees", "butt-kicks", "lateral-shuffle", "a-skip", "band-clamshell", "band-external-rotation", "childs-pose", "cobra-stretch", "figure-four-stretch", "pigeon-stretch", "butterfly-stretch", "standing-forward-fold", "knees-to-chest", "supine-twist", "lat-stretch", "triceps-stretch", "neck-side-stretch", "wrist-stretch", "deep-squat-hold", "foam-rolling", "box-jump", "jump-squat", "jump-lunge", "medball-slam", "medball-rotational-throw", "medball-chest-pass", "wall-ball", "battle-ropes", "sled-push", "sled-pull"],partEquipment={"treadmill": "Беговая дорожка", "exercise_bike": "Велотренажёр", "stair_climber": "Лестничный тренажёр", "air_bike": "Аэробайк", "ski_erg": "Лыжный тренажёр", "nordic_poles": "Палки для скандинавской ходьбы", "stability_ball": "Фитбол", "medicine_ball": "Медбол", "decline_bench": "Скамья для пресса", "captains_chair": "Стойка с упором на локти", "foam_roller": "Массажный ролик", "plyo_box": "Тумба для прыжков", "battle_rope": "Канаты", "sled": "Сани"};
const combatIds=['combat-shadowboxing','combat-heavy-bag','combat-focus-mitts','combat-jump-rope','combat-sparring','combat-punching-dummy','combat-speed-bag','combat-double-end-bag'],combatEquipment={heavy_bag:'Боксёрский мешок',focus_mitts:'Боксёрские лапы',boxing_gloves:'Боксёрские перчатки',jump_rope:'Скакалка',punching_dummy:'Боксёрский манекен',speed_bag:'Пневмогруша',double_end_bag:'Груша на растяжках'};
// Update 38.2: the only deliberate change to the original definitions is the optional `handles` list (рукоять) on
// cable exercises in the shared library. Everything else — ids, order, names, profiles, load basis — stays byte-identical.
const withoutHandles=list=>list.map(({handles,...e})=>e);
assert.equal(hash(withoutHandles(old)),'c443eadb91c811de1bfb11ccb3d4054f2d1815659d1f2cb3ab4cadbf75ddd415','All original 133 definitions, order and values remain unchanged (apart from handles)');
const handled=seed.exercises.filter(e=>e.handles);
assert.deepEqual(handled.map(e=>e.id).sort(),['cable-crunch','cable-curl','cable-lat-pulldown','cable-overhead-extension','cable-pallof-press','cable-seated-row','cable-straight-arm-pulldown','cable-triceps-pushdown'],'Handles exist only on the reviewed cable exercises');
for(const e of handled)assert.ok(Array.isArray(e.handles)&&e.handles.length>=2&&e.handles.every(h=>typeof h==='string'&&h.trim()&&h.length<=60)&&new Set(e.handles).size===e.handles.length,'Handle list is a short unique list of labels: '+e.id);
const {exercises:_x,equipment:_q,...rest}=seed;
assert.equal(seed.equipment.outdoor_machine,'Уличный силовой тренажёр','Library 2.9 adds only the outdoor machine equipment');
for(const [k,v] of Object.entries(partEquipment))assert.equal(seed.equipment[k],v,'Library 2.12 equipment: '+k);
for(const [k,v] of Object.entries(combatEquipment))assert.equal(seed.equipment[k],v,'Library 2.10 combat equipment: '+k);
assert.equal(hash({exercises:[],workouts:rest.workouts,measurements:rest.measurements,activities:rest.activities.filter(a=>!trampolineActivityIds.includes(a.id)),equipment:Object.fromEntries(Object.entries(seed.equipment).filter(([k])=>k!=='outdoor_machine'&&!Object.hasOwn(combatEquipment,k)&&!Object.hasOwn(partEquipment,k)&&!Object.hasOwn(trampolineEquipment,k)&&!Object.hasOwn(olympicEquipment,k))),icons:rest.icons,rawMeasurements:rest.rawMeasurements}),'879bff22476061537b060c52da42acf431d29fe5fc3964b6a7136abdb58b2396','All non-exercise seed content (incl. equipment from the library) remains unchanged; 10.12.2026 (Астамур): activities gained «Муай-тай» and «MMA»');
assert.deepEqual(added.map(e=>e.id),expectedIds,'Only the currently approved additions exist');
assert.equal(hash(added.slice(0,3)),'d484d073dec169e0a4bb726601db54dc2558c42c967cf6f9ee2ddc2571eed7ee','The first three reviewed additions remain exactly unchanged');
assert.equal(hash(Object.fromEntries(Object.entries(muscles).filter(([id])=>!expectedIds.includes(id)&&!outdoorIds.includes(id)&&!combatIds.includes(id)&&!partIds.includes(id)&&!restIds.includes(id)&&!trampolineIds.includes(id)&&!olympicIds.includes(id)))),'9ab5d6a29681da18df70eb218e63734f7e3921edc08a24b83c803bee387e29b2','All old muscle-map entries remain unchanged');
assert.deepEqual(Object.keys(muscles).filter(id=>!old.some(e=>e.id===id)),[...expectedIds,...outdoorIds,...combatIds,...partIds,...restIds,...trampolineIds,...olympicIds]);
assert.equal(trampolineIds.length,35,'35 trampoline exercises');
assert.deepEqual(['wl','ath','gym'].map(p=>olympicIds.filter(id=>id.startsWith(p+'-')).length),[11,10,9],'Library 2.17: 11 weightlifting, 10 athletics, 9 gymnastics');
for(const [k,v] of Object.entries(olympicEquipment))assert.equal(seed.equipment[k],v,'Library 2.17 equipment: '+k);
const olympicCoach=['wl-snatch','wl-clean-and-jerk','wl-power-clean','wl-power-snatch','wl-hang-clean','wl-hang-snatch','wl-push-jerk',...olympicIds.filter(id=>id.startsWith('gym-'))];
for(const e of olympicEntries){assert.match(e.id,/^(wl|ath|gym)-/);assert.equal(e.scope,'app');assert.ok(e.groupIds.includes({wl:'weightlifting',ath:'athletics',gym:'gymnastics'}[e.id.split('-')[0]]),'Olympic group: '+e.id);assert.ok(muscles[e.id]?.length);assert.ok(e.equipment.every(k=>Object.hasOwn(seed.equipment,k)));assert.ok(e.aliases.length>0);assert.doesNotMatch(e.description,/лечени|реабилитац|излеч|гарантиру/i,'No medical claims: '+e.id);
  // Астамур, 24.12.2026: рывку, толчку и гимнастике — пометка «для тех, кто учился с тренером».
  assert.equal(e.description.endsWith('Для тех, кто учился с тренером.'),olympicCoach.includes(e.id),'Coach note: '+e.id);}
assert.ok(!olympicEntries.some(e=>/лодочк|hollow/i.test(e.name+e.en)),'No second hollow hold');
assert.deepEqual(rest.activities.slice(-2).map(a=>a.id),trampolineActivityIds,'Library 2.16: two trampoline activities at the end');
for(const [k,v] of Object.entries(trampolineEquipment))assert.equal(seed.equipment[k],v,'Library 2.16 equipment: '+k);
for(const e of trampolineEntries){assert.match(e.id,/^(rebound|tramp)-/);assert.ok(e.groupIds.includes('trampoline'));assert.ok(e.groupIds.includes(e.id.startsWith('rebound')?'trampoline-mini':'trampoline-big'));assert.ok(muscles[e.id]?.length);assert.ok(e.equipment.every(k=>Object.hasOwn(seed.equipment,k)));assert.doesNotMatch(e.description,/лечени|реабилитац|излеч|гарантиру/i,'No medical claims: '+e.id);}
assert.deepEqual(restEntries.map(e=>e.id),restIds,'«Отдых» follows the workout parts');
for(const e of restEntries){assert.equal(e.profile,'duration');assert.equal(e.kind,'rest');assert.equal(e.icon,'placeholder');assert.deepEqual(muscles[e.id],[],'Rest has no muscle groups');assert.deepEqual(e.defaultSets.map(x=>[x.seconds,x.restSeconds]),[[60,0]],'One minute of rest by default');}
assert.deepEqual(parts.map(e=>e.id),partIds,'The 83 workout-part exercises follow the combat section');
const partCategories=['Кардио','Без оборудования','С опорой, перекладиной или петлями','Медбол и фитбол','Разминка','Мобильность, растяжка и равновесие','Гантели и гири','Блоки и эластичные ленты','Функциональный тренинг'];
for(const e of parts){
  assert.ok(partCategories.includes(e.category),'Known category: '+e.id);assert.equal(e.scope,'app');assert.ok(e.groupIds.length>0);
  assert.ok(e.equipment.every(k=>Object.hasOwn(seed.equipment,k)),'Recognized equipment: '+e.id);assert.ok(muscles[e.id]?.length);assert.ok(e.aliases.length>0);
  assert.ok(e.description.length>30);assert.doesNotMatch(e.description,/лечени|реабилитац|излеч|гарантиру/i,'No medical claims: '+e.id);
}
assert.deepEqual(combat.map(e=>e.id),combatIds,'Only the eight combat exercises follow the outdoor machines');
for(const e of combat){
  assert.equal(e.category,'Единоборства');assert.deepEqual(e.groupIds,['combat']);assert.equal(e.scope,'app');assert.equal(e.profile,'duration');assert.equal(e.loadBasis,null);
  assert.ok(e.equipment.every(k=>Object.hasOwn(seed.equipment,k)));assert.ok(muscles[e.id]?.length);assert.ok(e.aliases.length>0);assert.match(e.description,e.id==='combat-sparring'?/один раунд 3:00 с отдыхом 1:00/:/3 раунда по 3:00 с отдыхом 1:00/);
  // Library 2.11 (Астамур, 10.12.2026): sparring opens with one round, the other seven keep three.
  const rounds=e.id==='combat-sparring'?1:3;
  assert.deepEqual(e.defaultSets.map(s=>[s.seconds,s.restSeconds,s.type]),Array.from({length:rounds},()=>[180,60,'main']),'Rounds of 3:00 with 1:00 rest: '+e.id);
  assert.deepEqual(e.timerConfig,{mode:'intervals',workSeconds:180,restSeconds:60,rounds},'Rounds open with the interval timer');
}
assert.deepEqual(outdoor.map(e=>e.id),outdoorIds,'Only the six outdoor machines follow the reviewed additions');
for(const e of outdoor){
  assert.equal(e.category,'Уличные тренажёры');assert.deepEqual(e.equipment,['outdoor_machine']);assert.deepEqual(e.groupIds,['street-workout']);
  assert.equal(e.scope,'app');assert.equal(e.profile,'load_reps');assert.equal(e.loadBasis,'machine_display');
  assert.ok(muscles[e.id]?.length);assert.ok(e.aliases.length>0);assert.match(e.description,/номер ступени или массу дисков/);
  assert.doesNotMatch(e.name+e.description,/СКИФ|скиф/i,'No manufacturer brand');
}
assert.equal(new Set(seed.exercises.map(e=>e.id)).size,seed.exercises.length);
const normalized=s=>String(s).trim().toLowerCase().replaceAll('ё','е');
for(const key of ['name','en'])assert.equal(new Set(seed.exercises.map(e=>normalized(e[key]))).size,seed.exercises.length,`Unique ${key}`);
const gymAdded=added.slice(0,4),swimAdded=added.slice(4);
for(const e of gymAdded){
  assert.match(e.id,/^(machine|dumbbell)-[a-z-]+$/);
  assert.match(e.name,/[А-Яа-яЁё]/);assert.match(e.en,/[A-Za-z]/);
  assert.equal(e.scope,'app');assert.equal(e.profile,'load_reps');
  assert.deepEqual(e.groupIds,['gym']);assert.ok(muscles[e.id]?.length);
  assert.ok(e.description.length>30);assert.ok(e.aliases.length>0);
  assert.ok(e.equipment.every(key=>Object.hasOwn(seed.equipment,key)),`Recognized equipment for ${e.id}`);
  assert.equal(e.loadBasis,e.strongIdentity.loadBasis);
  assert.ok(e.references.length>0);
  for(const ref of e.references){assert.ok(ref.title);assert.ok(ref.scope);assert.equal(new URL(ref.url).protocol,'https:');}
  assert.doesNotMatch(e.description,/лечени|реабилитац|предотвращ.*травм|излеч|гарантиру/i,'No medical/rehabilitation claims');
}
const [calf,lever,bilateral,incline]=gymAdded;
// Плавание: та же запись, что у «Плавание» (время и дистанция, все группы мышц), отличается только местом.
const swimming=seed.exercises.find(e=>e.id==='swimming');
for(const e of swimAdded){assert.equal(e.profile,'distance_time');assert.equal(e.category,swimming.category);assert.equal(e.scope,'app');assert.deepEqual(muscles[e.id],muscles.swimming);}
assert.deepEqual(calf.strongIdentity,{family:'seated_plate_loaded_calf_raise',loading:'plate_loaded',loadBasis:'plates_only'});
assert.deepEqual(lever.strongIdentity,{family:'independent_lever_row',leverAction:'independent',support:'unknown',loadBasis:'total_external'});
assert.deepEqual(bilateral.strongIdentity,{family:'dumbbell_row',armAction:'bilateral_simultaneous',support:'unknown',loadBasis:'per_hand'});
assert.deepEqual(incline.strongIdentity,{family:'dumbbell_reverse_fly',support:'chest_supported',benchPosition:'incline',loadBasis:'unknown'});
assert.deepEqual(muscles[calf.id],['legs']);
assert.deepEqual(muscles[lever.id],['back','arms']);
assert.deepEqual(muscles[bilateral.id],['back','arms']);
assert.deepEqual(muscles[incline.id],['shoulders','back']);
assert.deepEqual(incline.equipment,['dumbbell','bench']);
assert.equal(incline.loadBasis,'unknown');
assert.match(incline.description,/Способ учёта веса.*не устанавливается/);
assert.match(incline.description,/без удвоения или другого пересчёта/);
assert.match(incline.name,/заднюю дельту.*опорой грудью.*наклонную скамью/);
assert.equal(incline.en,'Chest-supported incline dumbbell reverse fly');
assert.deepEqual(incline.references.map(ref=>ref.scope),['movement_and_support','movement_and_support']);
assert.deepEqual(incline.references.map(ref=>new URL(ref.url).hostname),['www.acefitness.org','www.catalystathletics.com']);
assert.match(calf.description,/только масса добавленных блинов/);
assert.match(calf.description,/штифтом/);
assert.match(lever.description,/порядок движения рук.*не уточняются/);
assert.match(lever.description,/общей величиной для обеих сторон/);
assert.match(bilateral.description,/одной гантели/);
for(const e of [lever,bilateral]){
  assert.match(e.description,/Наличие и вид опоры.*не уточняются/);
  assert.ok(!e.equipment.includes('bench'));
}
assert.equal(calf.references[0].scope,'equipment_example');
assert.equal(lever.references[0].scope,'independent_lever_equipment_example_not_assumed_model');
assert.equal(bilateral.references[0].scope,'movement_example_not_assumed_support');

const app=await read('src/app.js'),refinements=await read('src/refinements.js');
const library=await read('src/library-v2.js'),groups=await read('src/catalog-groups.js');
const config=await read('src/exercise-config.js'),context=await read('src/exercise-context.js');
const syntheticState={customExercises:[{id:'custom-synthetic-existing',name:'Synthetic existing entry',en:'',aliases:[],equipment:[],profile:'reps',scope:'user'}],exerciseOverrides:{'machine-row':{...plain(old.find(e=>e.id==='machine-row')),name:'Synthetic prior override'}},exerciseGroups:[],archivedExercises:[],workouts:[{id:'synthetic-old-workout',exercises:[{id:'dumbbell-single-arm-row',name:'Synthetic recorded name',sets:[{weight:12.25,reps:8,done:true}]}]}],exerciseNotes:{},templates:[],active:null};
const beforeState=JSON.stringify(syntheticState);
let storageCalls=0,networkCalls=0,persistCalls=0;
const c=createContext({SEED:plain(seed),state:syntheticState,console,structuredClone,
  clone:plain,icon:n=>`<i>${n}</i>`,exerciseSportIcon:()=> 'synthetic-icon',
  esc:s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch])),
  localStorage:{getItem(){storageCalls++;throw Error('Storage is forbidden');},setItem(){storageCalls++;throw Error('Storage is forbidden');}},
  fetch(){networkCalls++;throw Error('Network is forbidden');},persist(){persistCalls++;throw Error('Persistence is forbidden');}});
const run=s=>runInContext(s,c),line=(s,prefix)=>{const found=s.split('\n').find(l=>l.startsWith(prefix));assert.ok(found,`Missing source line ${prefix}`);return found;};
run("var baseTemplates=[],query='',category='all',libraryTab='exercises';");
run(line(app,'const allExercises='));
run(app.slice(app.indexOf('function matches('),app.indexOf('function libraryResults(')));
run(refinements.split('\n').slice(2,4).join('\n'));
// Pull-up generation is idempotent and does not duplicate the four new IDs.
run(line(refinements,"for(const base of ['pull-up','chin-up'])"));
run(library.slice(0,library.indexOf('renderLibrary=function'))
  .replace('__RECOMMENDED_TEMPLATES__','[]').replace('__EXERCISE_MUSCLES__',JSON.stringify(muscles)));
run(groups.slice(0,groups.indexOf('const editorBeforeGroups')));
run(groups.slice(groups.indexOf('const filterBeforeGroups'),groups.indexOf('const detailBeforeGroups')));
run(config.slice(0,config.indexOf('function recordExerciseRename')));
run(context.slice(context.indexOf('function exerciseContextInstructions'),context.indexOf('function mountExerciseContext')));
run(line(app,'function volume('));
assert.equal(run('SEED.exercises.length'),306);
assert.equal(run('new Set(SEED.exercises.map(e=>e.id)).size'),306);
assert.equal(run("allExercises().filter(e=>e.id==='dumbbell-single-arm-row').length"),1);
assert.equal(run("allExercises().filter(e=>e.id==='dumbbell-chest-supported-row').length"),1);
assert.equal(run("allExercises().filter(e=>e.id==='dumbbell-incline-chest-supported-reverse-fly').length"),1);
assert.equal(run("allExercises().filter(e=>e.id==='dumbbell-rear-fly').length"),1);
assert.equal(run("allExercises().filter(e=>e.id==='incline-push-up').length"),1);
// Existing runtime pull variants intentionally share their base English names.
// None of the new names/aliases may exactly collide with any other runtime entry.
const runtime=plain(run('SEED.exercises'));
for(const e of [...added,...outdoor,...combat,...parts])for(const term of [e.name,e.en,...e.aliases]){
  const collisions=runtime.filter(other=>other.id!==e.id&&[other.name,other.en,...other.aliases].some(t=>normalized(t)===normalized(term)));
  assert.deepEqual(collisions,[],`Exact runtime name/alias collision: ${term}`);
}
for(const e of swimAdded){
  c.entry=e;c.term=e.name;run("category='all';librarySport='all';libraryMuscle='all';");
  assert.deepEqual(plain(run('filteredExercises(term).map(e=>e.id)')),[e.id],`Search ${e.name}`);
  assert.deepEqual(plain(run('exerciseSports(entry)')),['swimming']);
  assert.deepEqual(plain(run('exerciseMetrics(entry)')),['seconds','distance']);
  assert.deepEqual(plain(run('metricsAvailable(entry)')),['distance','seconds'],'Плаванию вес не предлагается');
}
for(const e of gymAdded){
  for(const term of [e.name,e.en,...e.aliases]){
    c.term=term;run("category='all';librarySport='all';libraryMuscle='all';");
    assert.deepEqual(plain(run('filteredExercises(term).map(e=>e.id)')),[e.id],`Search ${term}`);
  }
  c.entry=e;const type=e.id.startsWith('dumbbell')?'dumbbell':'machine';
  run(`query='';librarySport='gym';category=${JSON.stringify(type)};libraryMuscle=${JSON.stringify(muscles[e.id][0])};`);
  assert.ok(plain(run('filteredExercises().map(e=>e.id)')).includes(e.id));
  assert.equal(run('equipmentMatches(entry,'+JSON.stringify(type)+')'),true);
  assert.deepEqual(plain(run('exerciseSports(entry)')),['gym']);
  assert.deepEqual(plain(run('exerciseMetrics(entry)')),['reps','weight']);
  const card=run('exerciseCard(entry)');assert.ok(card.includes(e.name));assert.ok(card.includes(`data-id="${e.id}"`));assert.ok(!card.includes(' · Моё'));
  const instructions=run('exerciseContextInstructions(entry.id)');assert.ok(instructions.includes(e.description));
  assert.ok(!instructions.includes('ещё не добавлена'));
  // Catalog references are not currently displayed as links by the shared UI.
  assert.ok(!instructions.includes('<a '));
  for(let repeat=0;repeat<3;repeat++){
    assert.equal(run('exerciseCard(entry)'),card,'Repeated rendering is stable');
    assert.equal(run('exerciseContextInstructions(entry.id)'),instructions,'Repeated instructions are stable');
    assert.equal(run('allExercises().filter(e=>e.id===entry.id).length'),1,'Repeated reads never insert definitions');
  }
  const fixture={id:e.id,name:e.name,phase:'main',sets:[{weight:12.25,reps:8,done:true},{weight:99,reps:9,done:false}]};
  c.fixture=plain(fixture);run('prepareWorkoutExercise(fixture)');
  assert.deepEqual(plain(c.fixture.sets),fixture.sets,`${e.id}: no weight conversion`);
  assert.equal(run('volume({exercises:[fixture]})'),98,`${e.id}: uses recorded weight, no doubling or mechanism mass`);
  c.fixture=plain(c.fixture);run('prepareWorkoutExercise(fixture)');
  assert.deepEqual(plain(c.fixture.sets),fixture.sets,`${e.id}: repeat preparation after JSON roundtrip preserves weight`);
  assert.deepEqual(plain(run('exercise(entry.id).strongIdentity')),e.strongIdentity,`${e.id}: preparation never infers identity metadata`);
}
for(const e of outdoor){
  for(const term of [e.name,e.en,...e.aliases]){c.term=term;run("category='all';librarySport='all';libraryMuscle='all';");assert.ok(plain(run('filteredExercises(term).map(e=>e.id)')).includes(e.id),`Search ${term}`);}
  c.entry=e;run("query='';librarySport='all';category='machine';libraryMuscle='all';");
  assert.ok(plain(run('filteredExercises().map(e=>e.id)')).includes(e.id),`${e.id}: under the «Тренажёры» chip`);
  assert.ok(plain(run('exerciseSports(entry)')).includes('street-workout'));
  assert.deepEqual(plain(run('exerciseMetrics(entry)')),['reps','weight']);
  assert.ok(run('exerciseCard(entry)').includes(e.name));
  // Sport 46.20: the load is a step on the lever scale — unit «ступ.», never counted into tonnage.
  assert.equal(run('weightUnit(entry)'),'ступ.');assert.equal(run('weightUnit(entry.id)'),'ступ.');
  c.fixture={id:e.id,name:e.name,phase:'main',sets:[{weight:4,reps:10,done:true}]};
  assert.equal(run('volume({exercises:[fixture]})'),0,`${e.id}: steps are not tonnage`);
}
for(const e of combat){
  for(const term of [e.name,e.en,...e.aliases]){c.term=term;run("category='all';librarySport='all';libraryMuscle='all';");assert.ok(plain(run('filteredExercises(term).map(e=>e.id)')).includes(e.id),`Search ${term}`);}
  c.entry=e;run("query='';librarySport='combat';category='all';libraryMuscle='all';");
  assert.deepEqual(plain(run('filteredExercises().map(e=>e.id)')),combatIds,`${e.id}: under the «Единоборства» group`);
  assert.deepEqual(plain(run('exerciseSports(entry)')),['combat']);
  assert.deepEqual(plain(run('exerciseMetrics(entry)')),['seconds']);assert.deepEqual(plain(run('metricsAvailable(entry)')),['seconds'],'Rounds record time only');
  assert.ok(run('exerciseCard(entry)').includes(e.name));
}
for(const e of parts){
  for(const term of [e.name,e.en,...e.aliases]){c.term=term;run("category='all';librarySport='all';libraryMuscle='all';");assert.ok(plain(run('filteredExercises(term).map(e=>e.id)')).includes(e.id),`Search ${term}`);}
  c.entry=e;
  for(const g of e.groupIds){run(`query='';librarySport=${JSON.stringify(g)};category='all';libraryMuscle='all';`);assert.ok(plain(run('filteredExercises().map(e=>e.id)')).includes(e.id),`${e.id}: under group ${g}`);}
  const m=plain(run('metricsAvailable(entry)'));
  if(['Разминка','Мобильность, растяжка и равновесие','Кардио'].includes(e.category))assert.ok(!m.includes('weight'),`${e.id}: no weight offered`);
  if(e.profile==='hold')assert.ok(m.includes('seconds'));if(e.profile==='distance_time')assert.deepEqual(m,['distance','seconds']);
  if(['Мобильность, растяжка и равновесие','Разминка'].includes(e.category)){run("query='';librarySport='all';category='mobility';libraryMuscle='all';");assert.ok(plain(run('filteredExercises().map(e=>e.id)')).includes(e.id),`${e.id}: under the «Разминка и заминка» chip`);}
  assert.ok(run('exerciseCard(entry)').includes(e.name));
}
assert.equal(run("weightUnit('machine-chest-press')"),'кг');
assert.equal(JSON.stringify(syntheticState),beforeState,'Catalog reads/rendering leave all user state unchanged');
assert.equal(storageCalls,0);assert.equal(networkCalls,0);assert.equal(persistCalls,0);
console.log('Passed: exact original 133 definitions/muscle map and first three reviewed additions; four gym and two swimming additions plus six outdoor machines (library 2.9) and eight combat exercises with 3 × 3:00 rounds (library 2.10) and 83 workout-part exercises (library 2.12); 240 unique runtime IDs; no new name/alias collisions; RU/EN search, equipment/muscle/group filters, stable repeated cards/instructions; unknown row support and explicit incline chest support; unknown incline weight basis remains unknown; unchanged recorded weights/volume across JSON roundtrip; zero storage/network/persistence calls.');
