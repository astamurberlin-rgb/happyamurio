/* Day · пример Милы: второй вымышленный профиль для проверки Day и бота на теме, далёкой от психологии
   (решение Астамура 10.12.2026). Мила Корнеева, 36 лет, — выдуманный человек: год ухода за кожей, с 10 декабря
   по сегодня. Корейская косметика, третиноин вводится постепенно, время на массаж и упражнения для лица, блокнот
   «Красота» с записями о коже и фигуре, фото месяца — нарисованная заглушка без лица.
   Все названия свои: разделы, шкалы по делениям (четыре из пяти — «больше — хуже»), теги, теги с временем, счётчики.
   Кнопки — в «Для разработчика», рядом с примером Amurio; видны там же, где он (HappySample.allowed).
   Заполняет только пустой дневник. «Убрать» возвращает разделы, шкалы и счётчики по умолчанию.
   Общие файлы не меняет: замеры тела кладёт в общий документ тем же видом записей, что и пример Amurio.
   В записях нет советов и оценок: это слова выдуманной героини о себе.
   — Claude со слов Астамура · 10.12.2026 */
(function(){
 'use strict';
 var SOURCE='Пример Милы',BOOK='mila-beauty',LENGTH=366;
 var METRICS=[
  {k:'mDry',t:'Сухость',built:false,c:'#8FD0FF',lo:1,hi:5,neg:true,a:'сухость',d:'сухости',w:['нет','слегка','стянуто','шелушится','трескается']},
  {k:'mWrinkle',t:'Морщины',built:false,c:'#BC61FE',lo:1,hi:5,neg:true,a:'морщины',d:'морщинам',w:['не вижу','еле видно','заметны','чёткие','глубокие']},
  {k:'mLook',t:'Общий вид',built:false,c:'#FFD166',lo:1,hi:5,a:'общий вид',d:'общему виду',w:['уставшая','тусклая','обычная','свежая','сияю']},
  {k:'mIrritation',t:'Раздражение',built:false,c:'#FFB4A2',lo:1,hi:5,neg:true,a:'раздражение',d:'раздражению',w:['нет','розовит','красно','жжёт','горит']},
  {k:'mPuffy',t:'Отёки',built:false,c:'#7CE3C9',lo:1,hi:5,neg:true,a:'отёки',d:'отёкам',w:['нет','слегка','заметно','сильно','лицо-подушка']}];
 var SECTIONS=[
  {k:'wake',t:'Утро у зеркала',h:'до макияжа',w:'утром у зеркала',scales:['mPuffy','mDry','mLook','mWrinkle'],tags:['SPF','Первые дни цикла']},
  {k:'sMilaDay',t:'День',h:'в середине дня',w:'днём',scales:['mDry','mIrritation'],tags:['Косметолог','Новая банка']},
  {k:'eve',t:'Вечерний уход',h:'после умывания',w:'вечером',scales:['mDry','mIrritation','mLook','mWrinkle'],
   tags:['Третиноин','Кислоты','Тканевая маска','Пропустила уход','Солёное на ночь','Вино']}];
 var TAGS=['SPF','Первые дни цикла','Косметолог','Новая банка','Третиноин','Кислоты','Тканевая маска','Пропустила уход','Солёное на ночь','Вино'];
 var COUNTERS=[{k:'nMassage',t:'Массаж лица',max:1},{k:'nFaceGym',t:'Упражнения для лица',max:1},{k:'nSelf',t:'На себя любимую',max:3}];
 var TAPS=[{k:'pWater',t:'Стакан воды',step:1},{k:'pSpf',t:'Обновила SPF',step:1}];
 var NOW=['mDry','mLook','mIrritation'];

 function rng(seed){var a=seed>>>0;return function(){a=(a+0x6D2B79F5)>>>0;var t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296}}
 var clamp=function(v,a,b){return Math.min(b,Math.max(a,v))};
 var hm=function(h){h=clamp(h,0,23.98);var H=Math.floor(h),M=Math.floor((h-H)*60);return String(H).padStart(2,'0')+':'+String(M).padStart(2,'0')};
 var half=function(v){return Math.round(v*2)/2};
 function local(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
 function dateAt(today,back){var d=new Date(today+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-back);return d.toISOString().slice(0,10)}
 function curve(points,i){
  for(var x=1;x<points.length;x++)if(i<=points[x][0]){var a=points[x-1],b=points[x],f=(i-a[0])/((b[0]-a[0])||1);return a[1]+(b[1]-a[1])*f}
  return points[points.length-1][1];
 }
 /* Этапы года, в днях от начала (10 декабря): третиноин — раз в неделю, два раза, пауза, раз в три дня, через день, каждый вечер. */
 var STAGES=[[0,'start'],[53,'weekly'],[81,'twice'],[112,'pause'],[126,'third'],[142,'alternate'],[234,'nightly'],[295,'overdo'],[326,'short']];
 var VACATION=[212,220];   // отпуск на море: записей нет
 function stageOf(i){var s='start';STAGES.forEach(function(x){if(i>=x[0])s=x[1]});return s}
 function tretinoin(i,stage){
  if(i>=VACATION[0]&&i<=VACATION[1]+3)return false;
  return stage==='weekly'?i%7===4:stage==='twice'?(i%7===1||i%7===4):stage==='third'?i%3===0:stage==='alternate'?i%2===0:
   (stage==='nightly'||stage==='overdo'||stage==='short');
 }
 var DRY=[[0,3.5],[52,3.4],[80,3.2],[95,4],[111,3.9],[125,3],[141,2.9],[170,2.5],[202,2.2],[233,2.4],[294,2],[300,2.7],[318,3.2],[326,2.7],[340,2.1],[365,2]];
 var IRRITATION=[[0,1.3],[80,1.5],[92,2.9],[111,2.8],[125,1.8],[141,2],[202,1.6],[233,1.5],[294,1.4],[310,2],[325,1.6],[365,1.2]];
 var LOOK=[[0,2.8],[80,2.8],[95,2.1],[111,2.2],[141,2.8],[202,3.3],[294,3.9],[310,3.3],[325,3.5],[365,3.9]];
 var WRINKLE=[[0,3.3],[111,3.3],[202,3],[250,2.4],[365,2.2]];
 var MASSAGE=[[0,8],[111,10],[233,12],[294,25],[310,38],[325,30],[340,15],[365,15]];
 var SELF=[[0,45],[52,45],[111,35],[233,30],[294,40],[300,95],[318,120],[326,60],[335,22],[365,20]];
 var WEIGHT=[[0,63],[25,63.4],[40,64.1],[90,63],[200,61.6],[300,60.8],[365,60.5]];
 var WAIST=[[0,74],[30,75],[90,73],[200,71.5],[300,70.5],[365,70]];
 var HIPS=[[0,99],[30,99.5],[200,97.5],[365,96.5]];

 /* Сценарий: один день — один объект. Вчерашнее влияет на утро: солёное и вино — на отёки, третиноин и мало воды — на сухость. */
 function scenario(today){
  var out=[],prev={};
  for(var i=0;i<LENGTH;i++){
   var r=rng(7000+i),stage=stageOf(i),d={i:i,date:dateAt(today,LENGTH-1-i),stage:stage};
   d.vacation=i>=VACATION[0]&&i<=VACATION[1];
   d.afterSun=i>VACATION[1]&&i<=VACATION[1]+6;
   d.logged=!d.vacation&&(stage!=='short'||r()<.72||i===LENGTH-1);
   d.cycle=i%28<3;
   d.tret=tretinoin(i,stage);
   d.acids=!d.tret&&(stage==='start'?i%5===2:stage==='overdo'?i%2===1:i%9===3)||stage==='overdo'&&i%4===1;
   d.mask=stage==='start'?r()<.45:stage==='overdo'?r()<.6:stage==='short'?r()<.1:r()<.22;
   d.salty=r()<.16;
   d.wine=r()<(i%7===5||i%7===6?.3:.05);
   d.skipped=!d.tret&&r()<(d.wine?.3:.04);
   d.jar=r()<(stage==='start'?.28:stage==='overdo'?.4:stage==='short'?.02:.07);
   d.cosmetologist=i%43===20&&!d.vacation;
   d.spf=r()<(i<140?.22:i<300?.95:.55);
   d.spfTaps=d.spf&&i>=140&&i<300?Math.floor(r()*3):0;
   d.water=Math.round(clamp(curve([[0,3.6],[140,4.6],[365,5.8]],i)+(r()-.5)*4,1,9));
   var massage=r()<(stage==='start'?.4:stage==='short'?.5:.7);
   d.massage=massage?Math.max(5,Math.round((curve(MASSAGE,i)+(r()-.5)*8)/5)*5):0;
   d.gym=i>=85&&r()<.55?5*(1+Math.floor(r()*3)):0;
   d.self=Math.max(10,Math.round((curve(SELF,i)+(r()-.5)*14+(d.mask?12:0))/5)*5);
   if(d.skipped){d.self=0;d.massage=0}
   var dryAfter=prev.tret?(i<142?.9:i<234?.6:.2):0;
   d.dry=curve(DRY,i)+dryAfter+(prev.water!=null&&prev.water<4?.5:0)-(prev.mask?.4:0)+(d.afterSun?.7:0);
   d.irritation=curve(IRRITATION,i)+(prev.acids?.6:0)+(d.cycle?.6:0)+(prev.tret&&i<142?.4:0)+(d.afterSun?1.3:0);
   d.puffy=2+(prev.salty?1.5:0)+(prev.wine?.6:0)-(prev.massage>=15?.7:0);
   d.look=curve(LOOK,i)-(prev.wine?.5:0)-(d.puffy>3?.4:0)+(prev.massage>=15?.3:0)-(d.afterSun?.4:0);
   d.wrinkle=curve(WRINKLE,i)+(d.dry>3.6?.3:0);
   d.weight=Math.round((curve(WEIGHT,i)+(r()-.5)*.8)*10)/10;
   d.waist=half(curve(WAIST,i)+(r()-.5)*.6);
   d.hips=half(curve(HIPS,i)+(r()-.5)*.6);
   out.push(d);prev=d.vacation?{}:d;
  }
  return out;
 }

 var DAY_NOTES={3:'Пришла посылка: пенка, тонер, эссенция, две сыворотки.',60:'Первая неделя третиноина. Пока ничего не вижу.',
  93:'Шелушится подбородок. Тональный крем лёг пятнами.',118:'Пауза. Только крем и SPF.',221:'Нос облез после моря.',
  305:'Вечерний уход занял час сорок.',330:'На полке четыре банки.'};

 function build(today){
  var days={};
  scenario(today||local()).forEach(function(d){
   if(!d.logged)return;
   var r=rng(8000+d.i),e={cp:{},tags:{},train:null,screen:{},note:DAY_NOTES[d.i]||'',num:{}};
   var mark=function(x){return Math.round(clamp(x+(r()-.5)*.9,1,5))};
   var put=function(key,time,values,tags){
    var c={time:hm(time)};Object.keys(values).forEach(function(k){c[k]=mark(values[k])});
    if(tags.length){c.tags={};tags.forEach(function(t){c.tags[t]=true})}
    e.cp[key]=c;
   };
   var wake=7.2+r()*.8,morning={mPuffy:d.puffy,mDry:d.dry,mLook:d.look},mTags=[];
   if(d.i%3===0)morning.mWrinkle=d.wrinkle;
   if(d.spf)mTags.push('SPF');if(d.cycle)mTags.push('Первые дни цикла');
   put('wake',wake,morning,mTags);
   var dTags=[];if(d.cosmetologist)dTags.push('Косметолог');if(d.jar)dTags.push('Новая банка');
   if(dTags.length||r()<(d.stage==='short'?.2:.4))put('sMilaDay',13+r()*2.5,{mDry:d.dry+.2,mIrritation:d.irritation},dTags);
   var eTags=[];
   if(d.tret)eTags.push('Третиноин');if(d.acids)eTags.push('Кислоты');if(d.mask&&!d.skipped)eTags.push('Тканевая маска');
   if(d.skipped)eTags.push('Пропустила уход');if(d.salty)eTags.push('Солёное на ночь');if(d.wine)eTags.push('Вино');
   if(eTags.length||r()<.8){
    var evening={mDry:d.dry-.3,mIrritation:d.irritation+(d.acids?.4:0),mLook:d.look+.1};
    if(d.i%4===1)evening.mWrinkle=d.wrinkle;
    put('eve',21.4+r()*1.6,evening,eTags);
   }
   var timed=function(key,minutes,start){
    if(!minutes)return;
    e.cnt=e.cnt||{};e.cntLog=e.cntLog||{};e.cnt[key]=minutes;
    e.cntLog[key]=[{id:'mila'+d.i+key,m:minutes,s:hm(start),e:hm(start+minutes/60)}];
   };
   timed('nMassage',d.massage,wake+.3);
   timed('nFaceGym',d.gym,wake+.9);
   timed('nSelf',d.self,Math.max(19,21.2-d.self/60));
   e.taps={pWater:[]};
   for(var k=0;k<d.water;k++)e.taps.pWater.push({t:hm(wake+.2+k*(13/d.water)+r()*.6),n:1});
   if(d.spfTaps){e.taps.pSpf=[];for(var s=0;s<d.spfTaps;s++)e.taps.pSpf.push({t:hm(12+s*3+r()),n:1})}
   days[d.date]=e;
  });
  return days;
 }

 /* Блокнот «Красота»: слова героини, {w} — талия, {kg} — вес на этот день из сценария. */
 var ENTRIES=[
  [1,'Начинаю','Решила вести дневник кожи. Завела шкалы: сухость, морщины, общий вид. Талия {w}, вес {kg}. Записываю, чтобы потом сравнить.'],
  [9,'Десять шагов','Собрала корейский уход целиком: масло, пенка, тонер, эссенция, сыворотка, маска, крем для век, крем, ночная маска. Утром ещё SPF. На всё уходит минут сорок пять.'],
  [24,'После праздников','Оливье, шампанское, сон до полудня. Утром лицо отёкшее. Талия {w}.'],
  [38,'Батареи','В квартире сухо. К обеду кожу стягивает, у крыльев носа шелушится. Купила ещё один крем.'],
  [55,'Третиноин, первая неделя','Начала раз в неделю, по воскресеньям. В остальные вечера всё как раньше. Ставлю тег, чтобы видеть эти дни.'],
  [70,'Месяц с третиноином','Четыре раза за месяц. На следующий день после него кожа суше, отмечаю «стянуто». Вес {kg}.'],
  [84,'Два раза в неделю','Перешла на среду и воскресенье. Упражнения для лица делаю по утрам, по пять-десять минут.'],
  [97,'Шелушение','Третья неделя по два раза. Щёки шелушатся, тональник скатывается. Талия {w}.'],
  [108,'Красные пятна','Подбородок красный, жжёт от обычного тонера. Кислоты убрала на полку.'],
  [114,'Пауза','Две недели без третиноина. Крем, SPF и всё. Отмечаю каждый день, как меняется раздражение.'],
  [128,'Снова, раз в три дня','Вернула третиноин. Раз в три дня. Сухость держится на «слегка» и «стянуто».'],
  [150,'Через день','Май. Мажу через день. SPF каждое утро, на прогулке обновляю. Вес {kg}, талия {w}.'],
  [171,'Массаж','Массаж лица теперь по десять-пятнадцать минут. Утром после солёного отёки сильнее, это видно по отметкам.'],
  [195,'Перед отпуском','Собрала косметичку в дорогу: шесть банок вместо четырнадцати. Купальник прошлогодний, сидит свободнее. Талия {w}.'],
  [222,'После моря','Вернулась. Нос облез, про уход не вспоминала девять дней. Записей за это время нет.'],
  [240,'Каждый вечер','С августа третиноин каждый вечер. Шелушения нет. Массаж растянулся до двадцати минут.'],
  [262,'Осень','Морщины на лбу отмечаю «еле видно» чаще, чем «заметны». Вес {kg}.'],
  [285,'Двадцать пять минут','Массаж по двадцать пять минут, упражнения ещё пятнадцать. Утро начинается на сорок минут раньше.'],
  [302,'Четырнадцать банок','Посчитала полку: четырнадцать банок. Вечерний уход вчера занял час сорок.'],
  [316,'Два часа','Посчитала: на лицо уходит больше времени, чем на ужин. «На себя любимую» вчера — два часа. Кожа при этом суше, чем в сентябре.'],
  [327,'Половину убрала','Отдала сестре семь банок. Оставила умывание, третиноин, крем и SPF.'],
  [345,'Четыре шага','Оставила четыре шага. Джинсы с прошлой весны застегнулись, талия {w}.'],
  [362,'Год','Год записей. Отмечаю реже: утром и иногда вечером. Вес {kg}, талия {w}.']];
 var MONTHS_RU=['январь','февраль','март','апрель','май','июнь','июль','август','сентябрь','октябрь','ноябрь','декабрь'];
 var PHOTO_DAYS=[5,36,66,96,127,157,188,226,250,280,311,341];
 var PHOTO_TINTS=['#8FD0FF','#BC61FE','#FFB4A2','#7CE3C9','#FFD166','#FF9ECB'];
 /* Фото месяца: нарисованная карточка, без лица и без настоящих снимков. */
 function placeholder(label,n){
  var a=PHOTO_TINTS[n%PHOTO_TINTS.length],b=PHOTO_TINTS[(n+2)%PHOTO_TINTS.length];
  var svg='<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800" viewBox="0 0 600 800"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">'+
   '<stop offset="0" stop-color="'+a+'"/><stop offset="1" stop-color="'+b+'"/></linearGradient></defs><rect width="600" height="800" fill="url(#g)"/>'+
   '<ellipse cx="300" cy="340" rx="150" ry="190" fill="#ffffff" fill-opacity=".28"/>'+
   '<text x="300" y="640" text-anchor="middle" font-family="system-ui,sans-serif" font-size="44" font-weight="700" fill="#1b1b1f">'+label+'</text>'+
   '<text x="300" y="700" text-anchor="middle" font-family="system-ui,sans-serif" font-size="26" fill="#1b1b1f">фото-заглушка примера</text></svg>';
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
 }
 function entries(today){
  var list=scenario(today||local()),out=[];
  var fill=function(text,d){return text.replace('{w}',String(d.waist).replace('.',',')).replace('{kg}',String(d.weight).replace('.',','))};
  ENTRIES.forEach(function(x){var d=list[x[0]];out.push({date:d.date,time:'21:40',title:x[1],text:fill(x[2],d)})});
  PHOTO_DAYS.forEach(function(i,n){
   var d=list[i],label=MONTHS_RU[Number(d.date.slice(5,7))-1]+' '+d.date.slice(0,4);
   out.push({date:d.date,time:'08:10',title:'Фото месяца · '+label,text:'Утро, без макияжа, у окна. Талия {w}.'.replace('{w}',String(d.waist).replace('.',',')),
    media:[{kind:'photo',name:'Фото месяца · '+label,portrait:true,src:placeholder(label,n)}]});
  });
  return out.sort(function(a,b){return (a.date+a.time).localeCompare(b.date+b.time)});
 }
 /* Замеры: вес раз в неделю, талия и бёдра раз в две недели. */
 function measurements(today){
  return scenario(today||local()).filter(function(d){return !d.vacation&&(d.i%7===2||d.i===LENGTH-1)}).map(function(d){
   var values={weight:d.weight};if(d.i%14===2||d.i===LENGTH-1){values.waist=d.waist;values.hips=d.hips}
   return {date:d.date,values:values,source:SOURCE,note:''};
  });
 }

 function allowed(){return !!(window.HappySample&&window.DayBoot&&DayBoot.store&&HappySample.allowed(DayBoot.account))}
 function blank(e){
  var has=function(x){return !!x&&typeof x==='object'&&Object.keys(x).some(function(k){var v=x[k];return v!=null&&v!==''&&!(typeof v==='object'&&!Object.keys(v).length)})};
  return !e||!(has(e.cp)||has(e.tags)||has(e.cnt)||has(e.taps)||has(e.cntLog)||has(e.num)||has(e.screen)||e.note||e.train||(e.now&&e.now.length));
 }
 var copy=function(x){return JSON.parse(JSON.stringify(x))};
 function body(){try{return DayBoot.store.shared('sport','body')}catch(e){return null}}
 var sampleRecords=function(doc){return doc.all().filter(function(x){return /^measurements~/.test(x.id)&&x.value&&x.value.v})};
 async function fillBody(today){
  var doc=body();if(!doc||doc.newer||sampleRecords(doc).length)return 0;
  var list=measurements(today),M=window.HappyMeasurements,order=function(d){return Number(d.replaceAll('-',''))};
  if(M&&list.some(function(m){return !M.valid(m)}))throw Error('Пример замеров не прошёл проверку формата.');
  await doc.putMany([{id:'measurements',value:{t:'list'}}].concat(list.map(function(m){return {id:'measurements~'+m.date,value:{i:order(m.date),v:m}}})));
  return list.length;
 }
 async function clearBody(){
  var doc=body();if(!doc||doc.newer)return 0;
  var mine=sampleRecords(doc).filter(function(x){return x.value.v.source===SOURCE});
  if(mine.length)await doc.putMany(mine.map(function(x){return {id:x.id,deleted:true}}));
  return mine.length;
 }
 function setup(source){
  DB.metrics=copy(source.metrics);DB.sections=copy(source.sections);DB.tags=copy(source.tags);
  DB.counters=copy(source.counters);DB.taps=copy(source.taps);DB.tagIc={};
  /* «Третиноин» в словаре лекарств нет: Мила сама включила у тега «Лекарство или лечение» (тег её примера) */
  DB.tagMed=copy(source.tagMed||{});
 }
 function isMine(){return !!(DB.selfCare&&(DB.selfCare.books||[]).some(function(b){return b.id===BOOK}))}
 async function fill(){
  if(!allowed())return;
  if(Object.keys(DB.days||{}).some(function(d){return !blank(DB.days[d])})){toast('В дневнике уже есть записи. Сначала убери прежний пример: пример Милы кладётся только в пустой дневник.');return}
  var today=local(),care=DB.selfCare;
  setup({metrics:METRICS,sections:SECTIONS,tags:TAGS,counters:COUNTERS,taps:TAPS,tagMed:{'Третиноин':true}});
  DB.days=build(today);
  if(care){
   if(care.checkinSection){care.checkinSection.scales=NOW.slice();care.checkinSection.tags=[]}
   if(!care.books.some(function(b){return b.id===BOOK}))care.books.push({id:BOOK,name:'Красота'});
   entries(today).forEach(function(x){HappyCare.addEntry(DB,x.date,x.time,x.title,x.text,BOOK,x.media||[])});
   care.lastDiaryBook=BOOK;
  }
  saveNow();
  var n=await fillBody(today);
  renderAll();
  var total=Object.keys(DB.days).length;
  toast('Пример Милы: '+total+' '+ruPlural(total,['день','дня','дней'])+(n?' и '+n+' '+ruPlural(n,['замер','замера','замеров']):''));
 }
 async function clear(){
  if(!allowed())return;
  if(!isMine()){toast('Примера Милы в дневнике нет.');return}
  var care=DB.selfCare,defaults=JSON.parse(DB_DEFAULTS);
  DB.days={};setup(defaults);
  care.entries=care.entries.filter(function(e){return e.bookId!==BOOK});
  care.books=care.books.filter(function(b){return b.id!==BOOK});
  if(care.lastDiaryBook===BOOK)care.lastDiaryBook=care.books[0]&&care.books[0].id;
  if(care.checkinSection){care.checkinSection.scales=['energy','focus','drive','anx'];care.checkinSection.tags=[]}
  saveNow();
  var n=await clearBody();
  renderAll();
  toast('Пример Милы убран'+(n?': дни, записи дневника и '+n+' '+ruPlural(n,['замер','замера','замеров']):''));
 }
 document.addEventListener('click',function(e){
  var b=e.target.closest&&e.target.closest('[data-sample-mila]');if(!b)return;
  b.disabled=true;
  (b.getAttribute('data-sample-mila')==='fill'?fill():clear()).catch(function(err){toast(String(err&&err.message||err))}).then(function(){b.disabled=false});
 });
 window.DaySampleMila={build:build,entries:entries,measurements:measurements,scenario:scenario,fill:fill,clear:clear,allowed:allowed,
  METRICS:METRICS,SECTIONS:SECTIONS,TAGS:TAGS,COUNTERS:COUNTERS,TAPS:TAPS};
})();
