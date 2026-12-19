/* Amurio Sport · бот, пачка S2 (решение Астамура 19.12.2026): распознавание команд про подходы на время, перерыв,
   таймер упражнения и отдельный таймер. Только правила, только по-русски. Здесь ничего не выполняется: функция
   возвращает {kind:'s2_…',…} или null. Вызывается из bot/parse.js после HappySportBotCommands, если тот вернул null.
   Решения:
   1. Нормализация — как в commands-ru.js (числа словами → цифры через h.tokenize, «полторы» → 1.5).
   2. Какой именно таймер (подход, таймер упражнения, отдельный) решает обработчик по тому, что сейчас идёт;
      здесь только подсказка which: 'exercise' («упражнения», «плеер») или 'free' («отдельный», «в журнал», «как …»).
   3. Не трогаем чужое: запись подходов (числа, «кг», «раз»), «ещё», «убери последний», «отдых 3 минуты», пауза и
      конец тренировки, «таймер на 2 минуты», «включи секундомер», «останови таймер» — null.
   4. Фразы со словами «таймер» и «секундомер» раньше забирает timer() из commands-ru.js; эти же команды понимаются
      со словами «отсчёт» и «плеер» («пауза отсчёта», «запусти отсчёт упражнения») — они доходят сюда уже сейчас.
   5. Номер подхода или круга — порядковым словом рядом с существительным («второй подход») или цифрой («подход 2»).
   6. «Старт планки» без слова «подход» — только в идущей тренировке и только для упражнения на время.
   — Claude · 19.12.2026 */
(function(root){
'use strict';
const ORD=['перв','втор','трет','четверт','пят','шест','седьм','восьм','девят','десят'];
const REST='(?:отдых\\S*|отдох\\S*|передых\\S*|передыш\\S*|перерыв\\S*)';
const TIMER='(?:таймер\\S*|секундомер\\S*|отсчет\\S*|плеер\\S*)';
const SETS='(?:подход\\S*|сет\\S*)',SET1='(?:подход|сет)';
const ROWS='(?:круг\\S*|таймер\\S*)',ROW1='(?:круг|таймер)';
const has=(P,re)=>new RegExp(' '+re+' ').test(P);
const num=w=>/^\d+(?:\.\d+)?$/.test(w||'')?Number(w):null;
const unit=w=>/^(?:час|часа|часов)$/.test(w)?3600:/^(?:мин|минут[аыу]?|минутк[аиу])$/.test(w)?60:/^(?:с|сек|секунд[аыу]?)$/.test(w)?1:0;
const squeeze=s=>s.replace(/\s+/g,' ').trim();

/* ---------- Подготовка ---------- */
function norm(text,h){
 const s=String(text||'').toLowerCase().replaceAll('ё','е').replace(/(\d),(\d)/g,'$1.$2')
  .replace(/[^а-яa-z0-9.:\s]/g,' ').replace(/\.(?!\d)|(?<!\d)\./g,' ').replace(/:(?!\d)|(?<!\d):/g,' ').replace(/\s+/g,' ').trim()
  .replace(/(^| )полтор\S*/g,(m,a)=>a+'1.5');
 return s?h.textOf(h.tokenize(s)):'';
}
/* длительность в секундах; одно число без единицы: auto — до 10 минуты, больше секунды; иначе секунды */
function dur(s,auto){
 const c=s.match(/(?:^| )(\d+):(\d\d)(?= |$)/);if(c)return c[1]*60+ +c[2];
 const w=s.split(' ');let t=0,found=false;
 for(let i=0;i<w.length;i++){
  if(w[i]==='полминуты'){t+=30;found=true;continue;}
  const u=unit(w[i]),p=num(w[i-1]);
  if(!u||(w[i]==='с'&&p==null))continue;
  t+=(p??1)*u;found=true;
  const nx=num(w[i+1]);
  if(u>1&&nx!=null&&nx<60&&!unit(w[i+2]||'')){t+=nx*u/60;i++;}      // «минуту 20»
 }
 if(found)return t>0?Math.round(t):null;
 const n=s.match(/\d+(?:\.\d+)?/g)||[];
 if(n.length!==1)return null;
 const v=Number(n[0]);return v>0?Math.round(auto&&v<=10?v*60:v):null;
}
/* номер строки: [номер или null, фраза без номера] */
function nth(s,many,one){
 const ok=n=>n>=1&&n<=50?n:null;
 let m=s.match(new RegExp('(?:^| )('+ORD.join('|')+')(?:ый|ой|ий|ого|ому|ом|ым|ую|ая|ье|ьего|ьему|ьем|ое) (?='+many+')'));
 if(m)return [ORD.indexOf(m[1])+1,squeeze(s.replace(m[0],' '))];
 m=s.match(new RegExp('(?:^| )(\\d{1,2})(?: (?:й|ый|ой|го))? (?='+one+'(?: |$))'))||s.match(new RegExp('(?:^| )(?:с|со|у|из) (\\d{1,2}) (?='+many+')'));
 if(m)return [ok(+m[1]),squeeze(s.replace(m[0],' '))];
 m=s.match(new RegExp('(?:^| )('+many+') (?:номер )?(\\d{1,2})(?= (?!мин|сек|час|раз|кг)|$)'));
 if(m)return [ok(+m[2]),squeeze(s.replace(m[0],' '+m[1]))];
 return [null,s];
}
/* упражнение на время по справочнику: true / false / null (в справочнике не нашлось) */
function timedIn(ctx,id){const e=(ctx.library||[]).find(x=>x.id===id);return e?['duration','distance_time','hold','timed_reps'].includes(e.profile):null;}

/* ---------- Команды ---------- */
function save(s,P,h){
 if(!/ (сохрани\S*|запиши\S*|записать|занеси\S*) /.test(P)||/\d/.test(s))return null;
 if(!/ результат\S* /.test(P)&&!has(P,TIMER))return null;
 if(/ (программ\S*|шаблон\S*|тренировк\S*|замер\S*|подход\S*|сет\S*|круг\S*) /.test(P))return null;
 const m=s.match(/ как (.+)$/),title=m?m[1].trim():null,id=title?h.exerciseIn(title)||null:null;
 const stop=/^(?:стоп|останови\S*|остановить|хватит|финиш) /.test(s);
 const where=/ (журнал\S*|отдельн\S*) /.test(P)||title?'free':/ упражнени\S* /.test(P)?'exercise':null;
 return {kind:stop?'s2_stopSave':'s2_saveResult',where,exerciseId:id,title:id?null:title};
}
function restShift(s,P,h){
 if(!has(P,REST)||/ (тренировк\S*|программ\S*|подход\S*|сет\S*|кг|раз) /.test(P))return null;
 const plus=/ (плюс|еще|продли\S*|прибав\S*|увелич\S*|добав\S*|накин\S*) /.test(P),minus=/ (минус|убав\S*|сократи\S*|уменьш\S*|убери|сними|скинь) /.test(P);
 if(plus===minus)return null;
 const strong=/ (плюс|минус|еще|продли\S*|сократи\S*|прибав\S*|убав\S*|увелич\S*|уменьш\S*) /.test(P);
 if(!strong&&!/ (отдыха|отдыху|перерыва|перерыву|передышки|передышке) /.test(P))return null;   // «добавь отдых 2 минуты» — не сюда
 const ex=h.exerciseIn(s);if(ex&&ex!=='rest')return null;   // «отдыха» сам находится как упражнение «отдых»
 const sec=dur(s,false)??(/\d/.test(s)?null:30);                    // без числа — шаг кнопки, 30 секунд
 if(!sec||sec>3600)return null;
 return {kind:'s2_restShift',seconds:plus?sec:-sec};
}
function restRun(s,P){
 if(!has(P,REST)||/\d/.test(s)||/ (тренировк\S*|программ\S*) /.test(P))return null;
 const op=/ с паузы /.test(P)||/ (продолж\S*|возобнов\S*) /.test(P)?'resume'
  :/ (пауз[ауые]|приостанов\S*|останов\S*|стоп) /.test(P)?'pause'
  :/^(?:ну )?(?:запус\S*|старт\S*|начни|начинай|начать|включи\S*|пуск) /.test(s)?'start':null;
 return op?{kind:'s2_restRun',op}:null;
}
function next(s,P,p){
 if(/\d/.test(s))return null;
 if(/^(?:дальше|далее|следующий|следующий подход|к следующему|к следующему подходу)$/.test(p))return {kind:'s2_next'};
 if(new RegExp(' (?:пропус\\S*|законч\\S*|заверш\\S*|хватит|довольно) (?:с )?'+REST+' ').test(P)&&!/ тренировк/.test(P))return {kind:'s2_next'};
 return null;
}
function timerRun(s,P,h){
 const m=P.match(new RegExp(' ('+TIMER+') '));if(!m||/\d/.test(s))return null;
 if(/ (сохрани\S*|запиши\S*|результат\S*|журнал\S*|круг\S*|истори\S*|сбрось|сброс\S*) /.test(P))return null;
 const ex=/ упражнени\S* /.test(P)||/^плеер/.test(m[1]),soft=ex||/^отсчет/.test(m[1]);
 const id=h.exerciseIn(squeeze(s.replace(new RegExp('(?:^| )'+TIMER+'(?= |$)','g'),' ')))||null;
 const op=/ с паузы /.test(P)||/ (продолж\S*|возобнов\S*) /.test(P)?'resume':/ (пауз[ауые]|приостанов\S*) /.test(P)?'pause'
  :/ (останов\S*|стоп) /.test(P)?'stop':/ (запус\S*|старт\S*|включи\S*|начни|начать|пуск) /.test(P)?'start':null;
 if(!op)return null;
 if((op==='stop'||op==='start')&&!soft&&!id)return null;            // «останови таймер», «включи секундомер» — уже умеет
 return {kind:'s2_timerRun',op:op==='stop'?'pause':op,which:ex||id?'exercise':/ отдельн\S* /.test(P)?'free':null,exerciseId:id};
}
function rowTime(s,P){
 const lap=/ круг\S* /.test(P);
 if(!lap&&!/ (таймер\S*|отсчет\S*) /.test(P))return null;
 if(/ (кг|раз|повтор\S*|подход\S*|сет\S*|км|метр\S*) /.test(P)||has(P,REST))return null;
 if(!/ (постав\S*|задай|задать|сделай|установи\S*|выстав\S*|время|на) /.test(P))return null;
 const [idx,left]=nth(s,ROWS,ROW1),sec=dur(left,true);
 if(!sec||sec>86400||(!lap&&idx==null))return null;                 // «таймер на 2 минуты» — уже умеет
 return {kind:'s2_rowTime',seconds:sec,index:idx,which:/ упражнени\S* /.test(P)?'exercise':/ отдельн\S* /.test(P)?'free':null};
}
function rowAdd(p){
 const m=p.match(/^(?:добав\S*|прибав\S*)(?: еще)?(?: (?:1|один|одну))? (круг|таймер)(?: (?:в|к) (упражнени\S*|таймер\S*|секундомер\S*))?$/);
 return m?{kind:'s2_rowAdd',what:m[1]==='круг'?'lap':'timer',which:m[2]&&/^упражнени/.test(m[2])?'exercise':null}:null;
}
function lap(p){
 return /^(?:круг|плюс круг|еще круг|новый круг|следующий круг|(?:запиши|отметь|зафиксируй) круг|круг готов)$/.test(p)?{kind:'s2_lap'}:null;
}
function setPause(s,P){
 if(!has(P,SETS)||/\d/.test(s)||has(P,REST)||has(P,TIMER))return null;
 if(/ с паузы /.test(P)||/ (продолж\S*|возобнов\S*) /.test(P))return {kind:'s2_setPause',op:'resume'};
 if(/ (пауз[ауые]|приостанов\S*) /.test(P))return {kind:'s2_setPause',op:'pause'};
 return null;
}
function setDone(s,P,h){
 if(has(P,REST)||has(P,TIMER)||/ (кг|раз|повтор\S*|минут\S*|секунд\S*|круг\S*|еще) /.test(P))return null;
 const [idx,left]=nth(s,SETS,SET1);if(/\d/.test(left))return null;
 const plan=/ как в плане | по плану | как (?:за)?планир\S* /.test(P),named=has(P,SETS);
 const id=h.exerciseIn(squeeze(left.replace(/как в плане|по плану|как (?:за)?планир\S*/g,' ')))||null;
 if(/ (сними|снять|убери|убрать) /.test(P)&&/ (отметк\S*|галочк\S*|птичк\S*) /.test(P))return {kind:'s2_setDone',done:false,exerciseId:id,index:idx};
 const verb=/ (отмет\S*|засчитай|зачти|сделал\S*|выполнил\S*|закрыл\S*|закончил\S*|завершил\S*|доделал\S*) /.test(P)||/ (?:подход|сет) (?:сделан|выполнен|готов|закрыт|закончен|завершен) /.test(P);   // «закончил подход» — отметка, дальше сам идёт перерыв, если он стоит (Астамур 19.12.2026)
 if((named&&verb)||(plan&&(verb||named)))return {kind:'s2_setDone',done:true,exerciseId:id,index:idx};
 return null;
}
function removeSet(s,P,h){
 if(!/ (убери|убрать|уберем|удали|удалить|удалим|выкинь|вычеркни|сотри) /.test(P)||/ последн/.test(P))return null;
 if(/ (вчера\S*|позавчера\S*|прошл\S*|программ\S*|шаблон\S*|записи) /.test(P))return null;   // прошлая запись или программа — пачки S3/S4
 const [idx,left]=nth(s,SETS,SET1);
 if(idx==null||/\d/.test(left))return null;                         // «убери последний подход» — уже умеет
 return {kind:'s2_removeSet',index:idx,exerciseId:h.exerciseIn(left)||null};
}
function setTimer(s,P,ctx,h){
 if(/\d/.test(s)||/ (тренировк\S*|программ\S*|упражнени\S*) /.test(P)||has(P,TIMER)||has(P,REST))return null;
 const m=s.match(/^(?:ну )?(старт\S*|запус\S*|пуск|начни|начинай|стоп|останов\S*|законч(?:и|ить|им)|заверш(?:и|ить|им)|хватит) (.+)$/);if(!m)return null;
 const stop=/^(?:стоп|останов|законч|заверш|хватит)/.test(m[1]),narrow=/^(?:старт|стартуй|запусти|запускай|пуск|стоп|останови|остановить)$/.test(m[1]);
 const o=m[2],named=new RegExp('(?:^| )'+SETS+'(?= |$)').test(o),id=h.exerciseIn(o)||null;
 if(!named&&(!id||!narrow||!ctx.active||o.split(' ').length>3||timedIn(ctx,id)===false))return null;   // «запусти жим» — обычный разбор
 return {kind:'s2_setTimer',op:stop?'stop':'start',exerciseId:id};
}

(root.HappySportBotCommandsMore=root.HappySportBotCommandsMore||[]).push(function(text,ctx,h){
 ctx=ctx||{};
 const s=norm(text,h);if(!s)return null;
 const P=' '+s+' ',p=s.replace(/(^| )(?:пожалуйста|плиз|ну)(?= |$)/g,'').trim();
 return save(s,P,h)||restShift(s,P,h)||restRun(s,P)||next(s,P,p)||timerRun(s,P,h)||rowTime(s,P)||rowAdd(p)||lap(p)
  ||setPause(s,P)||setDone(s,P,h)||removeSet(s,P,h)||setTimer(s,P,ctx,h)||null;
});
})(typeof window!=='undefined'?window:globalThis);
