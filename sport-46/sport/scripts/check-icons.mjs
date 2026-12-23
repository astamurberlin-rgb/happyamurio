import {loadSportIcons} from './icon-catalog.mjs';
import {loadSeed} from './seed.mjs';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createContext,runInContext} from 'node:vm';

const root=new URL('../',import.meta.url);
const read=path=>readFile(new URL(path,root),'utf8');
const seed=await loadSeed(), catalog=await loadSportIcons(seed,'../assets/');
const warmed=[];
class Image {
  set src(url) { warmed.push(url); }
  decode() { return Promise.resolve(); }
}
const studio=JSON.parse(await read('../prototypes/happy-icon-studio-manifest.json'));
for(const p of studio.planned.filter(x=>x.catalogId))assert.ok(catalog.find(x=>x.id===p.catalogId)?.aliases?.includes(p.id),'Missing Studio alias: '+p.id);
const context=createContext({URL,Image,setTimeout,location:{href:'https://example.test/sport/',origin:'https://example.test'},SEED:{activities:seed.activities,icons:{'calendar-blank':'calendar',waves:'waves',barbell:'barbell'}},kindIcon:k=>({sea:'waves',bars:'person-simple',gym:'barbell'}[k]||'barbell')});
runInContext((await read('src/sport-icons.js')).replace('__SPORT_ICON_CATALOG__',JSON.stringify(catalog)),context);
const identity=await read('src/workout-identity.js');
runInContext(identity.slice(0,identity.indexOf('function workoutIdentityForm')),context);
const result=expr=>runInContext(expr,context);

// All card images are prepared once, with one request per file, a few at a time after the screen (23.12.2026).
result('sportIconsWarm()');
assert.equal(warmed.length,4,'Warm-up starts with a small batch');
for(let i=0;i<400&&warmed.length<catalog.length;i++)await new Promise(r=>setTimeout(r,25));
assert.equal(new Set(warmed).size,catalog.length);
assert.equal(warmed.length,catalog.length);
const pictures=catalog.filter(x=>x.cards);
assert.equal(pictures.length,317);
assert.equal(pictures.filter(p=>p.cards.length===2).length,16);
assert.equal(pictures.flatMap(p=>p.cards).length,seed.exercises.length+seed.activities.length);
for(const {cards,src} of pictures){
  const file=await readFile(new URL(src,new URL('../../',import.meta.url)));
  assert.equal(file.toString('ascii',8,12),'WEBP',src);
  // v6 (23.12.2026): WebP с потерями и прозрачностью — расширенный заголовок VP8X с каналом ALPH, холст 192 × 192.
  assert.equal(file.toString('ascii',12,16),'VP8X',src);
  assert.ok(file[20]&0x10,'alpha '+src);
  assert.deepEqual([file.readUIntLE(24,3)+1,file.readUIntLE(27,3)+1],[192,192],src);
  assert.ok(src.includes('/sport-icons/v6/'),src);
  assert.ok(warmed.includes(src));
  for (const id of cards) {
    const activity=seed.activities.find(a=>a.id===id);
    const picture=activity?'sportActivityIcon('+JSON.stringify(activity.name_ru)+',"person-simple",'+JSON.stringify(id)+')':
      'exerciseSportIcon('+JSON.stringify(seed.exercises.find(e=>e.id===id))+')';
    const html=result('sportIconMarkup('+picture+')');
    assert.ok(html.includes('src="'+src+'"'),id);
    assert.doesNotMatch(html,/loading=|decoding=|\?v=/);
    if(activity)assert.equal(result('sportIconMarkup(workoutIconName({title:'+JSON.stringify(activity.name_ru)+'}))'),html);
  }
}
for(const [exercise,activity] of [['hollow-hold','core-session'],['push-up','strength-bodyweight'],['combat-jump-rope','jump-rope']]){
  assert.notEqual(result(`sportCardSources.get("${exercise}")`),result(`sportCardSources.get("hsp.activity.${activity}")`));
}
assert.equal(result('workoutIconName({title:"Баскетбол на коляске"})'),'sport:35_adaptive_sport');
assert.equal(result('workoutIconName({title:"Баскетбол",icon:"sport:22_tennis"})'),'sport:22_tennis');
result("sportStudioState.placements={'exercise:band-row':{kind:'catalog',id:'sport:22_tennis'},'category:sport:20_basketball':{kind:'catalog',id:'sport:21_volleyball'}}");
assert.match(result("sportIconMarkup(exerciseSportIcon({id:'band-row'}))"),/22_tennis.webp/);
assert.match(result("sportIconMarkup(workoutIconName({title:'Баскетбол'}))"),/21_volleyball.webp/);
result('sportStudioState.placements={}');
// 23.12.2026: в списках поиска готовые рисунки рисуются сразу, не готовые — только у видимых строк.
assert.doesNotMatch(result('sportIconLazy(sportIconMarkup(exerciseSportIcon({id:"squat"})))'),/loading=/,'ready picture renders at once');
result('sportIconReady.clear()');
assert.match(result('sportIconLazy(sportIconMarkup(exerciseSportIcon({id:"squat"})))'),/loading="lazy" decoding="async"/,'picture not yet loaded waits for its row');
for(const p of pictures)result('sportIconReady.add('+JSON.stringify(p.src)+')');
console.log('Passed: '+pictures.length+' card images, one warm-up per WebP and explicit choices retained.');

for(const [name,id] of [
 ['Стрельба из лука','sport:38_archery'],['Верховая езда','sport:39_equestrian'],
 ['Биатлон на лыжах','sport:40_biathlon'],['Жим ногами','sport:41_leg_press'],
 ['Фигурное катание на коньках','sport:44_figure_skating'],['Ролики','sport:30_skates_rollers'],
 ['Бег на дорожке','sport:45_treadmill'],['Настольный теннис','sport:23_table_tennis'],
 ['Баскетбол на коляске','sport:35_adaptive_sport'],['Теннис','sport:22_tennis']
])assert.equal(result(`namedSportIcon(${JSON.stringify(name)})`),id,name);
assert.equal(result("exerciseSportIcon({id:'machine-leg-press',name:'Жим ногами',category:'Тренажёры'})"),'card:machine-leg-press');
assert.equal(result("workoutIconName({title:'Футбол',kind:'gym'})"),'card:hsp.activity.football');
assert.equal(result("workoutIconName({title:'Футбол',icon:'sport:10_running_f_dark',kind:'gym'})"),'sport:10_running_f_dark');
assert.equal(result("workoutIconName({title:'Моя тренировка',kind:'sea'})"),'waves');
assert.equal(result("workoutIconName({title:'Моя тренировка',kind:'sea'},true)"),'calendar-blank');
assert.ok(result("sportIconMarkup('sport:38_archery')").includes('38_archery.webp')&&!result("sportIconMarkup('sport:38_archery')").includes('loading='));
assert.equal(result("sportIconSafeUrl('')"),'');
// Studio's exercise assignments win over category suggestions; a person's
// explicit workout icon remains their own choice.
runInContext("sportStudioState.placements={'exercise:machine-leg-press':{kind:'catalog',id:'sport:22_tennis'},'category:sport:19_football':{kind:'catalog',id:'sport:21_volleyball'}}",context);
assert.equal(result("exerciseSportIcon({id:'machine-leg-press',name:'Жим ногами'})"),'studio:exercise:machine-leg-press');
assert.ok(result("sportIconMarkup(exerciseSportIcon({id:'machine-leg-press',name:'Жим ногами'}))").includes('22_tennis.webp'));
assert.equal(result("workoutIconName({title:'Футбол',kind:'gym'})"),'studio:category:sport:19_football');
assert.ok(result("sportIconMarkup(workoutIconName({title:'Футбол',kind:'gym'}))").includes('21_volleyball.webp'));
assert.equal(result("workoutIconName({title:'Футбол',icon:'sport:10_running_f_dark',kind:'gym'})"),'sport:10_running_f_dark');
runInContext("sportStudioState.placements={'exercise:machine-leg-press':{kind:'upload'}};sportStudioMedia={'placement:exercise:machine-leg-press':'data:image/png;base64,AA=='}",context);
assert.ok(result("sportIconMarkup(exerciseSportIcon({id:'machine-leg-press'}))").includes('data:image/png;base64,AA=='));
runInContext("sportStudioState.placements={'category:sport:30_skates_rollers':{kind:'catalog',id:'plan:aiko-rollers'}}",context);
assert.ok(result("sportIconMarkup(sportStudioCategoryIcon('sport:30_skates_rollers'))").includes('30_skates_rollers.webp'));
runInContext("sportStudioState.overrides={'plan:aiko-rollers':{kind:'upload'}};sportStudioMedia={'replace:plan:aiko-rollers':'data:image/png;base64,AA=='}",context);
assert.ok(result("sportIconMarkup('sport:30_skates_rollers')").includes('data:image/png;base64,AA=='));
runInContext("sportStudioState.placements={'exercise:machine-leg-press':{kind:'url',url:'javascript:alert(1)'}}",context);
assert.equal(result("exerciseSportIcon({id:'machine-leg-press'})"),'card:machine-leg-press');
const app=await read('src/app.js');
const templates=createContext({state:{templateOverrides:{},templates:[]}});
runInContext(app.slice(app.indexOf('const baseTemplates='),app.indexOf('function renderTemplates()')),templates);
assert.deepEqual(JSON.parse(runInContext("JSON.stringify(templates().map(t=>t.id))",templates)),['sea','gym','bars','football','tennis']);
runInContext("state.templates.push({id:'my-football',title:'Футбол',items:[]})",templates);
assert.equal(runInContext("templates().filter(t=>t.title==='Футбол').length",templates),1);
runInContext("state.templateOverrides.tennis={id:'tennis',title:'Теннис',favorite:false,items:[]}",templates);
assert.equal(runInContext("templates().find(t=>t.id==='tennis').favorite",templates),false);
console.log('Passed: activity icons, manual choices, planned fallback and leg press.');
