/* Amurio Sport · бот, пачка S9: распознавание команд (карточка упражнения и своя библиотека, группы, настройки, выгрузка, язык).
   Только правила, только {kind:'s9_…'} или null. Упражнение — exerciseId; «это упражнение» — null (текущее решает обработчик).
   Названия берутся из кавычек «…», без кавычек — из хвоста фразы. Сомнение — null.
   Claude · 19.12.2026 */
(function(root){
'use strict';
const OFF=/ (убери|убрать|выключи\S*|отключи\S*|скрой|спрячь|не показывай|без|разорви|сними|удали|удалить) /;
const THIS=/ (эт\S+|текущ\S+) упражнени/;
const LANG={англ:'en',немец:'de',испан:'es',русск:'ru'};
const MET=[['weight','вес\\S*|кг'],['reps','повтор\\S*|раз[ыа]?|количеств\\S*'],['seconds','врем\\S*|секунд\\S*|минут\\S*|длительност\\S*'],['distance','дистанци\\S*|расстояни\\S*|метр\\S*']];
const MUS=[['legs','ног\\S*'],['back','спин\\S*'],['chest','груд\\S*'],['shoulders','плеч\\S*|дельт\\S*'],['arms','рук\\S*|бицепс\\S*|трицепс\\S*'],['glutes','ягодиц\\S*'],['core','пресс\\S*']];
const EQ=[['резинка','с резин\\S*|с эспандер\\S*'],['гантели','с гантел\\S*'],['штанга','со? штанг\\S*'],['гиря','с гир\\S*'],['тренажёр','(?:на|в) тренажер\\S*'],
 ['турник','на турник\\S*|на перекладин\\S*'],['скамья','на скамь\\S*|на скамейк\\S*'],['без оборудования','без оборудования|без инвентаря']];
const QUOTED=/[«"“„]([^»"”«]+)[»"”]/g;
const THEME_DROP=/^(поставь|включи|выбери|смени|поменяй|верни|сделай|установи|хочу|тем\S{0,2}|темой|оформлени\S*|цвет\S*|главн\S*|кнопк\S*|на|в|для|как|у|по|умолчанию|мне|пожалуйста|темн\S*|светл\S*|ночн\S*|дневн\S*|исходн\S*|обычн\S*|стандартн\S*)$/;
const A=(kind,o)=>({kind,...o});
const strip=x=>String(x||'').replace(/[«»"“”„]/g,'').replace(/\s+/g,' ').trim();
function norm(text,h){
 const s=String(text||'').toLowerCase().replaceAll('ё','е').replace(/(\d),(\d)/g,'$1.$2').replace(/[^а-яa-z0-9.\s]/g,' ').replace(/\.(?!\d)|(?<!\d)\./g,' ').replace(/\s+/g,' ').trim();
 return s?h.textOf(h.tokenize(s)):'';
}

(root.HappySportBotCommandsMore=root.HappySportBotCommandsMore||[]).push(function(text,ctx,h){
 const raw=String(text||''),bare=raw.replace(QUOTED,' '),hs=norm(bare,h);if(!hs)return null;
 const Q=[...raw.matchAll(QUOTED)].map(m=>strip(m[1])).filter(Boolean);
 const H=' '+hs+' ',dig=/\d/.test(hs),t=re=>re.test(H),off=OFF.test(H);
 const ex=str=>THIS.test(H)?null:(h.exerciseIn(str==null?hs:str)||null);
 const exq=()=>ex()||(Q[0]&&h.exerciseIn(norm(Q[0],h)))||null;
 let m;

 /* ---------- язык, тема, переключатели, приложения ---------- */
 if(!dig){
  m=hs.match(/^(?:переключи\S*|верни|включи|поставь|выбери|сделай)(?: язык\S*)?(?: на| по)? (англ|немец|испан|русск)\S*(?: язык\S*)?$/)||(t(/ язык\S* /)&&hs.match(/(англ|немец|испан|русск)\S*/));
  if(m)return A('s9_lang',{lang:LANG[m[1]]});
  if(t(/ язык\S* /)&&t(/ (телефон\S*|систем\S*|устройств\S*) /))return A('s9_lang',{lang:''});
  if((t(/ (тем[ауые]|темой|оформлени\S*) /)||t(/ цвет\S* (главн\S* )?кнопк\S* | главн\S* кнопк\S* /))&&!t(/ (упражнени\S*|тренировк\S*) /)){
   const button=t(/ кнопк\S* /);
   return A('s9_theme',{target:button?'button':'theme',dark:t(/ (темн\S*|ночн\S*) /)?true:t(/ (светл\S*|дневн\S*) /)?false:null,
    reset:button&&t(/ как у тем/)?'theme':t(/ (исходн\S*|обычн\S*|стандартн\S*|по умолчанию) /)?'original':null,
    query:hs.split(' ').filter(w=>!THEME_DROP.test(w)).join(' ')||null});
  }
  if(t(/ плавающ\S* /))return A('s9_floatTimer',{on:!off});
  if(t(/ расписани\S* /)&&t(/ главн\S* /))return A('s9_homeSchedule',{on:!off});
  const app=t(/ (meal|мил) /)?'meal':t(/ (day|дэй) /)?'day':null;
  if(app&&t(/ (связ\S*|связк\S*) /))return A('s9_appLink',{app,on:!off});
  if(app&&/^(открой|запусти|покажи|перейди в)( приложение)? happy (day|meal)$/.test(hs))return A('s9_openApp',{app});
  if(t(/ профил\S* /)&&t(/ (открой|настро\S*|покажи|измени\S*) /))return A('s9_openProfile',{});
  if(t(/ (пульс\S*|здоровь\S*|healthkit) /)&&t(/ (как|подключ\S*|справк\S*|что|расскажи|датчик\S*|подробнее) /))return A('s9_pulseHelp',{});
  if(t(/ что нового | обновлени\S* | о (первом )?(приложении|прототипе) /))return A('s9_about',{what:t(/ о (первом )?(приложении|прототипе) /)?'about':'releases'});
  if(t(/ (выгруз\S*|экспорт\S*|скача\S*|резервн\S*) /))
   return t(/ замер\S* /)?A('s9_export',{what:'csv'}):t(/ (запис\S*|дневник\S*|данны\S*|копи\S*|все|журнал\S*) /)?A('s9_export',{what:'diary'}):null;
 }
 if(t(/ (распечат\S*|напечат\S*|печат\S*) /)&&t(/ замер\S* /))return A('s9_export',{what:'print'});
 if(t(/ (цель|цели|целей|целью) /)&&!ex()&&!t(/ (подход\S*|повтор\S*|раз) /)){m=hs.match(/\d+(?:\.\d+)?/);return A('s9_goals',{weight:m?+m[0]:null});}

 /* ---------- подходы по умолчанию и ступени (с числами) ---------- */
 if(t(/ по умолчани\S* /)&&(m=hs.match(/(\d+) (?:подход\S*|сет\S*)/))){
  const r=hs.match(/ по (\d+)(?!\d| (?:сек|мин|кг))|(\d+) (?:раз|повтор)/),w=hs.match(/(\d+(?:\.\d+)?) (?:кг|кило)/),sec=hs.match(/(\d+) (сек|мин)/);
  return A('s9_defaultSets',{exerciseId:ex(),sets:+m[1],reps:r?+(r[1]||r[2]):null,weight:w?+w[1]:null,seconds:sec?+sec[1]*(sec[2]==='мин'?60:1):null});
 }
 if((m=hs.match(/(\d+) (?:ступени|ступеней)/))&&t(/ (у|настрой|сделай|задай|шкал\S*) /)&&!t(/ (подход\S*|повтор\S*|раз) /)){
  const w=hs.match(/(\d+(?:\.\d+)?) (?:кг|кило)/);return A('s9_steps',{exerciseId:ex(),count:+m[1],kg:w?+w[1]:null});
 }
 if(/^(описание|опиши)( упражнени\S*)?/.test(hs)&&raw.includes(':')&&!t(/ техник\S* /)){
  const i=raw.indexOf(':'),d=raw.slice(i+1).trim();
  return d?A('s9_describe',{exerciseId:ex(norm(raw.slice(0,i),h)),muscles:[],equipment:[],group:null,description:d}):null;
 }
 if(dig)return null;

 /* ---------- группы ---------- */
 if(/^(создай|заведи|сделай|добавь) (нов\S* )?групп/.test(hs)){
  const tail=bare.replace(/^.*?групп\S*/i,''),k=tail.search(/\s(с|со|из)\s/i);
  const ids=k<0?[]:tail.slice(k).split(/,|\sи\s/).map(x=>norm(x,h).replace(/^(с|со|из) /,'')).map(x=>x&&h.exerciseIn(x)).filter(Boolean);
  const name=Q[0]||norm(k<0?tail:tail.slice(0,k),h).replace(/^(упражнени\S* ?)?((под|с) названием ?)?/,'')||null;
  return A('s9_groupCreate',{name,exerciseIds:[...new Set(ids)]});
 }
 if((m=hs.match(/^(удали|убери|сотри|переименуй|измени|открой|покажи) (?:мо\S+ |сво\S+ )?групп\S*(?: упражнени\S*)?(?: (.*))?$/))){
  const op=/^(удали|убери|сотри)/.test(m[1])?'delete':m[1]==='переименуй'?'rename':'open',rr=op==='rename'&&raw.match(/групп\S*\s+(.+?)\s+(?:в|на)\s+(.+)$/i);
  return A('s9_groupEdit',{op,name:rr?strip(rr[1]):Q[0]||m[2]||null,newName:rr?strip(rr[2]):null});
 }
 if((m=hs.match(/^(?:добавь|внеси|положи) (.+?) в групп\S*(?: (.+))?$/)))
  return A('s9_describe',{exerciseId:ex(m[1]),muscles:[],equipment:[],group:Q[0]||m[2]||null,description:null});

 /* ---------- карточка упражнения ---------- */
 if(t(/ (источник\S*|автор\S*|сайт\S*) /)&&!t(/ тренировк\S* /))return A('s9_source',{exerciseId:exq()});
 if(t(/ (ролик\S*|видео\S*) /))return A('s9_video',{exerciseId:exq(),op:t(/ (медленн\S*|замедл\S*|помедленн\S*) /)?'slow':t(/ (обычн\S*|нормальн\S*|быстрее|ускор\S*) /)?'normal'
  :t(/ (пауз\S*|останов\S*|стоп) /)?'pause':t(/ (экран\S*|разверн\S*) /)?'full':'play'});
 if(t(/ исходн\S* упражнени\S* /))return A('s9_variants',{parent:true,exerciseId:exq()});
 if(t(/ (вариант\S*|разновидност\S*) /)&&t(/ (покажи|какие|открой|есть|найди) /))return A('s9_variants',{parent:false,exerciseId:exq()});
 if(t(/ (избранн\S*|звезд\S*) /)&&!t(/ (тренировк\S*|программ\S*) /))return A('s9_favorite',{exerciseId:exq(),on:!(off||t(/ из избранн| не избранн| больше не /))});
 if(t(/ (исходн\S*|прежн\S*|старо\S*) (название|имя) /))return A('s9_restoreName',{exerciseId:exq()});
 if(t(/ (скрыт\S*|спрятанн\S*) /)&&t(/ упражнени\S* /)||t(/ (верни|восстанови) /)&&t(/ в (библиотек|каталог)\S* /))
  return A('s9_restoreHidden',{exerciseId:exq(),query:Q[0]||null});
 if(/^(назови|переименуй|переименовать|дай название|измени название)/.test(hs)&&!t(/ (тренировк\S*|программ\S*|запис\S*|счетчик\S*|замер\S*) /)){
  const cut=bare.match(/\s(?:в|как)\s+(\S.*)$/i);let name,idText=hs;
  if(Q.length)name=Q[Q.length-1];
  else if(cut){name=strip(cut[1]);idText=norm(bare.slice(0,cut.index),h);}
  else{name=hs.replace(/^.*?упражнени\S*/,'').trim();idText='';}
  const id=THIS.test(H)?null:(Q.length>1&&h.exerciseIn(norm(Q[0],h)))||(idText&&h.exerciseIn(idText))||null;
  if(!t(/ упражнени\S* /)&&!id)return null;
  return A('s9_rename',{exerciseId:id,name:name||null,own:t(/ (мое|мою|свое|свою) /)});
 }
 if(t(/ (значок|значка|значком|иконк\S*) /)&&(t(/ упражнени\S* /)||ex()))return A('s9_icon',{exerciseId:exq()});
 const rec=hs.match(/(?:^| )(?:записыва\S*|фиксируй|учитывай|что записываем) ?(.*)$/),mode=t(/ режим\S* /)?(t(/ интервал\S* /)?'intervals':t(/ секундомер\S* /)?'stopwatch':t(/ таймер\S* /)?'countdown':null):null;
 if(rec||mode){
  const tail=' '+(rec?rec[1]:'')+' ',mets=MET.filter(x=>new RegExp(' (?:'+x[1]+') ').test(tail)).map(x=>x[0]);
  if(mets.length||mode)return A('s9_metrics',{exerciseId:ex(),metrics:mets.length?mets:null,timerMode:mode});
 }
 if((THIS.test(H)||t(/ (оборудовани\S*|мышц\S*) /))&&!t(/ (покажи|найди|какие|есть) /)){
  const mus=MUS.filter(x=>new RegExp(' (?:на|для) (?:[а-я]+ и )?(?:'+x[1]+') ').test(H)).map(x=>x[0]),eq=EQ.filter(x=>new RegExp(' (?:'+x[1]+') ').test(H)).map(x=>x[0]);
  if(mus.length||eq.length){
   const head=hs.split(/ это | эт\S+ упражнени/)[0];
   return A('s9_describe',{exerciseId:(head&&head!==hs&&h.exerciseIn(head))||null,muscles:mus,equipment:eq,group:null,description:null});
  }
 }
 if(t(/ (сдела\S*|сохрани\S*|создай|скопируй) /)&&t(/ (копи\S*|своим|для себя|скопируй) | как нов\S* упражнени/)&&!t(/ (тренировк\S*|программ\S*|шаблон\S*|дневник\S*|запис\S*) /))
  return A('s9_makeOwn',{exerciseId:exq()});
 if(/^(сбрось|обнули|очисти|сотри) /.test(hs)&&t(/ (истори\S*|записи|статистик\S*) /)&&!t(/ (замер\S*|тренировк\S*|таймер\S*|журнал\S*) /))return A('s9_resetHistory',{exerciseId:exq()});
 if(t(/ из (библиотек|каталог)\S* /)&&off||/^(скрой|спрячь|сотри) /.test(hs)&&t(/ упражнени\S* /))return A('s9_deleteExercise',{exerciseId:exq(),query:Q[0]||null});
 if(t(/ (поделись|поделиться|отправь|скинь|пошли) /)&&t(/ (упражнени\S*|ссылк\S*) /)&&!t(/ (тренировк\S*|программ\S*|план\S*|замер\S*) /))return A('s9_share',{exerciseId:exq()});
 return null;
});
})(typeof window!=='undefined'?window:globalThis);
