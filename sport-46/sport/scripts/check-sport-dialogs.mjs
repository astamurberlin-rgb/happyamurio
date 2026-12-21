// Беседы целиком: поправки, переспрос, «10 или 8?» (проба 12 живых бесед, 22.12.2026).
// Запуск: node sport-46/sport/scripts/check-sport-dialogs.mjs
// Каждая строка: фразы по порядку → что должно остаться в тренировке (вес/повторы/секунды/метры, «-» — пусто).
import {readFile,readdir} from 'node:fs/promises';
import {createContext,runInContext} from 'node:vm';
const here=new URL('../',import.meta.url),repo=new URL('../../',here),read=u=>readFile(u,'utf8');
const n=f=>+f.match(/s(\d+)/)[1],k=x=>x>=6?x-100:x;
const packs=(await readdir(new URL('bot/',here))).filter(f=>/^commands-s\d+\.js$/.test(f)).sort((a,b)=>k(n(a))-k(n(b)));
const sb=createContext({});
for(const f of ['words-ru.js','parse.js','commands-ru.js',...packs])runInContext(await read(new URL('bot/'+f,here)),sb,{filename:f});
const bot=sb.HappySportBot,library=JSON.parse(await read(new URL('assets/exercise-library/v2/exercises.json',repo)));
const CASES=[
 [['жал лёжа, вроде сорок кило','ой не помню, раз десять наверное, или восемь','8'],'barbell-bench-press 40/8/-/-'],
 [['тяга штанги в наклоне 50 кг 2 подхода по 10 или 8 хз','восемь вроде. да 8'],'barbell-row 50/8/-/- 50/8/-/-'],
 [['жал лёжа. сначала 40 кг раз десять, или восемь хз, потом 45 раз 6, а может 5','8','5'],'barbell-bench-press 40/8/-/- 45/5/-/-'],
 [['жим лёжа 45 на 6','не, вспомнил, там 5 было а не 6'],'barbell-bench-press 45/5/-/-'],
 [['присед 80 на 5','второй 85 на 5','стоп, первый был не 80, а 85. исправь первый'],'barbell-back-squat 85/5/-/- 85/5/-/-'],
 [['присед 80 на 5','ещё 85 на 5','первый подход 82 на 5'],'barbell-back-squat 82/5/-/- 85/5/-/-'],
 [['присед 80 на 5','ещё 85 на 5','удали первый'],'barbell-back-squat 85/5/-/-'],
 [['с палками 7 км за 1 час 10 минут','ой, простите, не 7, а 6 км. Время то же'],'nordic-walking -/-/4200/6000'],
 [['с палками 5 км, 1 час','ой, подождите, в часах 5,4 километра и 58 минут. Можно исправить?'],'nordic-walking -/-/3480/5400'],
 [['с палками 6,2 км','я ходила час пятнадцать минут'],'nordic-walking -/-/4500/6200'],
 [['с палками 6,2 км','закончим тренировку. Я шла 1 час 15 минут'],'nordic-walking -/-/4500/6200'],
 [['ходила с палками 6,2 км с 10 до 11:25'],'nordic-walking -/-/5100/6200'],
 [['планка 2 минуты','не 2 минуты а 2 подхода по 1 минуте'],'forearm-plank -/-/60/- -/-/60/-'],
 [['планка 2 по минуте'],'forearm-plank -/-/60/- -/-/60/-'],
 [['подтягивания 3','не 1 а 3 подхода по 10 раз. и присед 100 кг на 5, 4 подхода сделал'],'pull-up -/10/-/- -/10/-/- -/10/-/- | barbell-back-squat 100/5/-/- 100/5/-/- 100/5/-/- 100/5/-/-'],
 [['подтягивания 3','присед 100 на 5','а подтягивания не так, там 3 подхода по 10 раз было, а не 1 по 3. исправь'],'pull-up -/10/-/- -/10/-/- -/10/-/- | barbell-back-squat 100/5/-/-'],
 [['жим лёжа 40 на 45, 40 на 6','чё? какие 40×45, я столько не жму)) там два подхода было: 40 кг на 8 и 45 кг на 5'],'barbell-bench-press 40/8/-/- 45/5/-/-'],
 [['жим гантелей лёжа 24 на 10','жим штанги лёжа 60 на 8'],'dumbbell-bench-press 24/10/-/- | barbell-bench-press 60/8/-/-'],
 [['жим лёжа 24 на 10','не штанги, гантели, 24 каждая'],'dumbbell-bench-press 24/10/-/-'],
 [['присед и подтягивания были, как записать то'],''],
 [['присед 100 на 6','в последнем подходе 105 только на 4 вытянул. Сколько ставить в следующий раз?'],'barbell-back-squat 100/6/-/-'],
];
let bad=0;
for(const [said,want] of CASES){
 const state={active:null,lastExerciseIndex:null,pending:null};let last=null;
 for(const p of said){
  const ctx={...bot.contextOf(state,{library,own:[],history:{},recentIds:[],programs:[]}),lastRecord:last};last=null;
  const a=bot.parse(p,ctx);if(a.kind==='record'&&!a.next)last={exerciseId:a.exerciseId,count:a.sets.length};
  if(['record','edit','copy','remove','undo','nextWeight','plan','ask'].includes(a.kind))bot.apply(state,a,ctx);
 }
 const got=(state.active?.exercises||[]).filter(e=>e.sets.length).map(e=>e.id+' '+e.sets.filter(s=>s.done).map(s=>[s.weight,s.reps,s.seconds,s.distance].map(x=>x??'-').join('/')).join(' ')).join(' | ');
 if(got!==want){bad++;console.log('ОШИБКА: '+said.join(' → ')+'\n  ждали: '+want+'\n  вышло: '+got);}
}
console.log(`беседы: верно ${CASES.length-bad} · ошибка ${bad} · всего ${CASES.length}`);
if(bad)process.exit(1);
