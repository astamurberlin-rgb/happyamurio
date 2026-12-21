/* Лаборатория одного приложения: пример записей двух других приложений для общего журнала дня (21.12.2026), чтобы в
 * лаборатории Day, Meal или Sport сразу было видно, что приходит от соседей: отметки и сон Day, еда и добавки Meal,
 * тренировки Sport — в ленте журнала и в ответах бота. Только для закрытой страницы лаборатории
 * (scripts/lab/build-app-lab.py … --sample-journal); в файлы приложений и в выпуск не попадает.
 * Пишет через общий модуль от имени соседа, как писало бы само соседнее приложение; документ, где уже есть записи,
 * не трогает. Записи вымышленные: сегодня и вчера. — Claude · 21.12.2026 */
(function(){
'use strict';
var tries=0,timer=setInterval(step,500),busy=false;
function iso(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function boot(){
 if(typeof SportBoot!=='undefined')return ['sport',SportBoot];
 if(typeof MealBoot!=='undefined')return ['meal',MealBoot];
 if(typeof DayBoot!=='undefined')return ['day',DayBoot];
 return null;
}
function records(app){
 var now=new Date(),today=iso(now),prev=iso(new Date(now.getTime()-864e5));
 if(app==='day')return [
  {id:today,value:{ev:[{t:'07:40',title:'Подъём',sub:'сон 6 ч 50 мин · отбой 00:50'},{t:'09:30',title:'Утро',pills:['Энергия — средне','Настроение — хорошее']},
   {t:'19:40',title:'Вечер',pills:['Энергия — высокая','После тренировки']},{t:'',title:'Заметка',sub:'Тренировка зашла легко'}]}},
  {id:prev,value:{ev:[{t:'08:10',title:'Подъём',sub:'сон 7 ч 30 мин · отбой 00:40'},{t:'10:00',title:'Утро',pills:['Энергия — низкая']}]}}];
 if(app==='meal')return [
  {id:today,value:{food:true,k:1450,p:92,f:50,c:160,sec:{am:{food:true,k:420,t0:'08:20'},pm:{food:true,k:700,t0:'13:30'}},ev:[{s:'sn',t:'17:10',k:330}],sp:[{n:'Креатин',t:'08:05',q:5,u:'г'}]}},
  {id:prev,value:{food:true,k:1900,p:80,f:70,c:210,sec:{am:{food:true,k:500,t0:'09:00'},pm:{food:true,k:800,t0:'14:00'},dn:{food:true,k:600,t0:'20:00'}},ev:[]}},
  {id:'secs',value:[{k:'am',t:'Завтрак'},{k:'pm',t:'Обед'},{k:'dn',t:'Ужин'},{k:'sn',t:'Перекус'}]},
  {id:'goals',value:{k:2200,p:120}}];
 return [{id:'lab-w1',value:{title:'Силовая',kind:null,start:today+'T18:00',end:today+'T18:55',duration:3300,energyKcal:410}}];
}
async function step(){
 if(busy)return;
 if(++tries>120){clearInterval(timer);return}
 var b=boot();if(!b||!b[1].store||!b[1].account||typeof HappyStore==='undefined'||typeof HappyJournal==='undefined')return;
 busy=true;clearInterval(timer);
 var plan={day:'feed',meal:'summary',sport:'summary'};delete plan[b[0]];
 for(var other in plan){
  var name=plan[other],formats={};formats[other+'/'+name]=1;
  try{
   var st=await HappyStore.open({app:other,account:b[1].account,own:[name],formats:formats,firstSync:6000});
   var doc=st.doc(name);
   if(!doc.newer&&!doc.all().length){await doc.putMany(records(other));if(st.flush)await st.flush();}
   setTimeout(function(s){return function(){try{s.close()}catch(e){}}}(st),8000);
  }catch(e){if(typeof console!=='undefined')console.warn('lab sample journal',other,e)}
 }
}
})();
