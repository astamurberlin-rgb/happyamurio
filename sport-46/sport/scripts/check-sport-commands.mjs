// Бот Sport: команды и вопросы (bot/commands-ru.js) на фразах bot/phrases-commands-ru.json. Задание 2, 19.12.2026.
// Запуск: node sport-46/sport/scripts/check-sport-commands.mjs [--all]. «exercise»:"жим" в expect сверяется тем же поиском,
// что у разборщика подходов. Ловушки (expect null) должны уходить в обычный разбор. — Claude · 19.12.2026
import {readFile,readdir} from 'node:fs/promises';
import {createContext,runInContext} from 'node:vm';
const here=new URL('../',import.meta.url),repo=new URL('../../',here);
const read=u=>readFile(u,'utf8');
// порядок пачек — как в сборке: мелкие точные пачки 6–9 раньше широких 2–5 (19.12.2026)
const moreOrder=(a,b)=>{const n=f=>+f.match(/s(\d+)/)[1],k=x=>x>=6?x-100:x;return k(n(a))-k(n(b));};
const sb=createContext({});
const more=(await readdir(new URL('bot/',here))).filter(f=>/^commands-s\d+\.js$/.test(f)).sort(moreOrder).map(f=>'bot/'+f);   // пачки 2–4: bot/commands-sK.js
for(const f of ['bot/words-ru.js','bot/parse.js','bot/commands-ru.js',...more])runInContext(await read(new URL(f,here)),sb,{filename:f});
const bot=sb.HappySportBot,cmd=sb.HappySportBotCommands;
const library=JSON.parse(await read(new URL('assets/exercise-library/v2/exercises.json',repo)));
const families=JSON.parse(await read(new URL('assets/exercise-library/v2/families.json',repo)));
for(const f of families.families)for(const v of f.variants)if(!library.some(e=>e.id===v.exerciseId)){const base=library.find(e=>e.id===f.baseExerciseId);library.push({...base,id:v.exerciseId,name:v.name||base.name,aliases:v.aliases||[]});}
const data={cases:[]};for(const f of (await readdir(new URL('bot/',here))).filter(f=>/^phrases-commands-.+\.json$/.test(f)).sort())data.cases.push(...JSON.parse(await read(new URL('bot/'+f,here))).cases);
const programs=[{id:'tpl-chest',title:'Грудь'},{id:'tpl-legs',title:'Ноги'},{id:'tpl-back',title:'Спина'},{id:'tpl-legs2',title:'Ноги и ягодицы'}];
const base={today:'2026-12-22',library,own:[],history:{},recentIds:[],programs};   // today — «20 декабря бег 5 км» пишется в прошлый день, «25 декабря» — план
const ctxOf=(st,w=[])=>({...base,active:st==='none'?null:{exercises:[{id:'barbell-bench-press',sets:[{weight:60,reps:10,done:true}]},...w.map(id=>({id,sets:[{done:false}]}))]},lastExerciseIndex:st==='none'?null:0,pending:null});
const idOf=(w,ctx)=>bot.parse(w+' 50 на 5',{...ctx,noCommands:true}).exerciseId||null;
let ok=0,bad=0;const all=process.argv.includes('--all');
for(const c of data.cases){
 const ctx=ctxOf(c.state,c.with);let a;try{a=bot.parse(c.phrase,ctx);}catch(e){a={kind:'crash',err:String(e)};}
 const isCmd=a&&!['record','edit','copy','remove','undo','nextWeight','plan','refuse','help','advice','offer','notFound','empty'].includes(a.kind)||(a&&a.kind==='ask'&&c.expect?.kind==='ask');
 let pass;
 if(c.expect===null&&/^S\d/.test(c.n))pass=!(a?.kind||'').startsWith(c.n.slice(0,c.n.indexOf('-')).toLowerCase()+'_');   // ловушки пачек 2–5: фразу не забирает новая команда (уже умеющие команды — можно)
 else if(c.expect===null)pass=!['finish','saveProgram','startProgram','pause','resume','editTime','removeExercise','replaceExercise','rest','history','timer','measure','schedule'].includes(a.kind)&&!/^s\d+_/.test(a.kind)&&!(a.kind==='record'&&a.next?.kind==='rest'&&!/отдых|перерыв|пауз/.test(c.phrase));
 else{
  pass=true;
  for(const [k,v] of Object.entries(c.expect)){
   if(k==='exercise'||((k==='from'||k==='to')&&('fromId' in a||'toId' in a))){const want=idOf(v,ctx),key=k==='exercise'?'exerciseId':k==='from'?'fromId':'toId';if(a[key]!==want)pass=false;continue;}
   if(k==='next'){if(JSON.stringify(Object.fromEntries(Object.keys(v).map(x=>[x,a.next?.[x]])))!==JSON.stringify(v))pass=false;continue;}
   if(JSON.stringify(a[k])!==JSON.stringify(v))pass=false;
  }
 }
 if(pass)ok++;else bad++;
 if(!pass||all)console.log((pass?'ok  ':'FAIL')+' '+c.n+' «'+c.phrase+'» → '+JSON.stringify(a).slice(0,220)+(pass?'':'  ждали '+JSON.stringify(c.expect)));
}
console.log('верно '+ok+' · ошибка '+bad+' · всего '+data.cases.length);
process.exitCode=bad?1:0;
