// Бот записи подходов: проверочные фразы (bot/phrases-ru.json) на придуманном аккаунте.
// Итог раскладывается так: верно · вопрос · ошибка · нет в справочнике · вне рамок (задание 1, 12.12.2026).
// Запуск: node sport-46/sport/scripts/check-sport-bot.mjs [--table] [--only=Н1,Н2]
import {readFile} from 'node:fs/promises';
import {createContext,runInContext} from 'node:vm';

const here=new URL('../',import.meta.url),repo=new URL('../../',here);
const read=(u)=>readFile(u,'utf8');
const sandbox=createContext({});
runInContext(await read(new URL('bot/words-ru.js',here)),sandbox,{filename:'words-ru.js'});
runInContext(await read(new URL('bot/parse.js',here)),sandbox,{filename:'parse.js'});
const bot=sandbox.HappySportBot;

const library=JSON.parse(await read(new URL('assets/exercise-library/v2/exercises.json',repo)));
const families=JSON.parse(await read(new URL('assets/exercise-library/v2/families.json',repo)));
for(const f of families.families)for(const v of f.variants)if(!library.some(e=>e.id===v.exerciseId)){
 const base=library.find(e=>e.id===f.baseExerciseId);library.push({...base,id:v.exerciseId,name:v.name||base.name,aliases:v.aliases||[]});
}
const data=JSON.parse(await read(new URL('bot/phrases-ru.json',here)));
const args=process.argv.slice(2),table=args.includes('--table'),only=(args.find(a=>a.startsWith('--only='))||'').slice(7).split(',').filter(Boolean);

const base={library:[...library,...data.account.own],own:data.account.own,history:data.account.history,recentIds:data.account.recentIds};
const categoryOf=(a,state)=>{
 if(a.kind==='notFound')return 'нет в справочнике';
 if(['refuse','help','advice','offer','health'].includes(a.kind))return 'вне рамок';
 if(a.kind==='ask'||a.ask||(a.kind==='record'&&!a.exerciseId))return 'вопрос';
 if(['record','edit','copy','remove','undo','nextWeight','plan'].includes(a.kind))return 'верно';
 return 'ошибка';
};
const fmtSet=s=>[s.weight!=null&&s.weight!==0?(s.added?'+':'')+s.weight+' кг':null,s.reps!=null?s.reps+' раз':null,s.seconds!=null?s.seconds+' с':null,s.distance!=null?s.distance+' м':null,s.type==='warmup'?'разминка':null,s.perSide?'на сторону':null].filter(Boolean).join(' ')||'пусто';

const tally={'верно':0,'вопрос':0,'ошибка':0,'нет в справочнике':0,'вне рамок':0};
const rows=[];
for(const c of data.cases){
 if(only.length&&!only.includes(c.n))continue;
 const state={active:c.state==='none'?null:{exercises:[]},lastExerciseIndex:null,pending:null};
 let action=null;
 const say=(p)=>{const ctx=bot.contextOf(state,base);action=bot.parse(p,ctx);bot.apply(state,action,ctx);return action;};
 for(const p of c.before||[])say(p);
 say(c.phrase);
 const x=c.expect,problems=[];
 const got=categoryOf(action,state);
 const ex=state.active&&state.lastExerciseIndex!=null?state.active.exercises[state.lastExerciseIndex]:null;
 const done=ex?ex.sets.filter(s=>s.done):[];
 if(x.kind&&action.kind!==x.kind)problems.push(`действие ${action.kind}, ждали ${x.kind}`);
 if(x.id&&ex?.id!==x.id&&action.exerciseId!==x.id)problems.push(`упражнение ${ex?.id||action.exerciseId||'—'}, ждали ${x.id}`);
 if(x.count!=null&&done.length!==x.count)problems.push(`подходов ${done.length}, ждали ${x.count}`);
 if(x.last){const tail=done.slice(-x.last.length);x.last.forEach((want,i)=>{const have=tail[i]||{};for(const [k,v] of Object.entries(want)){const h=k==='type'?(have.type||'main'):have[k];if(h!==v)problems.push(`подход ${i+1}: ${k}=${h}, ждали ${v}`);}});}
 for(const o of x.also||[]){const d=(state.active?.exercises.find(e=>e.id===o.id)?.sets||[]).filter(s=>s.done),tail=d.slice(-(o.last||[]).length);
  if(!d.length)problems.push(`нет подходов ${o.id}`);
  (o.last||[]).forEach((want,i)=>{for(const [k,v] of Object.entries(want))if((tail[i]||{})[k]!==v)problems.push(`${o.id}, подход ${i+1}: ${k}=${(tail[i]||{})[k]}, ждали ${v}`);});
 }
 if(x.ask&&!(action.ask?.field===x.ask||action.pending?.field===x.ask||(x.ask==='exercise'&&action.kind==='ask')))problems.push(`вопрос ${action.ask?.field||action.pending?.field||'—'}, ждали ${x.ask}`);
 if(x.buttons&&JSON.stringify(action.ask?.buttons||[])!==JSON.stringify(x.buttons))problems.push(`кнопки ${JSON.stringify(action.ask?.buttons||[])}, ждали ${JSON.stringify(x.buttons)}`);
 if(x.reply&&state.reply!==x.reply)problems.push(`ответ «${state.reply}», ждали «${x.reply}»`);
 if(x.next){const slot=ex?.sets.find(s=>!s.done);for(const [k,v] of Object.entries(x.next))if(slot?.[k]!==v)problems.push(`следующий подход ${k}=${slot?.[k]}, ждали ${v}`);}
 if(x.planned){const open=(ex?.sets||[]).filter(s=>!s.done);if(open.length!==x.planned.sets)problems.push(`пустых подходов ${open.length}, ждали ${x.planned.sets}`);if(x.planned.rest!==undefined&&open.some(s=>s.restSeconds!==x.planned.rest))problems.push(`перерыв ${open.map(s=>s.restSeconds).join(',')}, ждали ${x.planned.rest}`);if(x.planned.reps!==undefined&&open.some(s=>s.reps!==x.planned.reps))problems.push(`повторы ${open.map(s=>s.reps).join(',')}, ждали ${x.planned.reps}`);if(x.planned.exercises!=null&&state.active?.exercises.length!==x.planned.exercises)problems.push(`упражнений ${state.active?.exercises.length}, ждали ${x.planned.exercises}`);}
 if(x.startedByBot&&!state.active?.startedByBot)problems.push('пустая тренировка не начата');
 if(x.absent&&state.active?.exercises.some(e=>e.id===x.absent))problems.push(`${x.absent} осталось в тренировке`);
 if(x.noWorkout&&state.active)problems.push('тренировка осталась');
 if(x.weightShown&&!action.weightFromPast)problems.push('прошлый вес не подставлен');
 if(x.category&&got!==x.category)problems.push(`итог «${got}», ждали «${x.category}»`);
 const cat=problems.length?'ошибка':got;tally[cat]++;
 const wrote=action.kind==='record'?((action.next?bot.confirmLine(action,base)+'; ':'')+bot.confirmLine(action.next||action,base,done.slice(-(action.next||action).sets.length))+(action.ask?' + «'+action.ask.question+'»':'')):action.kind==='edit'||action.kind==='copy'||action.kind==='remove'||action.kind==='undo'||action.kind==='nextWeight'?`${action.kind}; сейчас: ${done.map(fmtSet).join(', ')||'нет подходов'}`:(action.reply||action.question||action.kind);
 rows.push({n:c.n,phrase:c.phrase,before:c.before,cat,wrote,problems});
}
if(table)for(const r of rows)console.log(`${r.n}\t${r.cat}\t${r.before?'('+r.before.join(' → ')+') → ':''}${r.phrase}\t→ ${r.wrote}${r.problems.length?'\t✗ '+r.problems.join('; '):''}`);
for(const r of rows.filter(r=>r.problems.length))console.log(`✗ ${r.n} «${r.phrase}» → ${r.wrote}\n    ${r.problems.join('\n    ')}`);
console.log(Object.entries(tally).map(([k,v])=>`${k} ${v}`).join(' · ')+` · всего ${rows.length}`);
if(tally['ошибка'])process.exitCode=1;
