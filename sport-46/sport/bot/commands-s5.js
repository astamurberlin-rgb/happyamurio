/* Amurio Sport · бот, пачка S5: распознавание команд (замер за прошлую дату, правка и сравнение замеров, поиск и фильтр
   упражнений, инструкции, добавление в свою программу, создание своего упражнения). Только правила, только {kind:'s5_…'} или null.
   Дата — плоскими полями: ago (дней назад), weekday (1–7), day ('ММ-ДД'); сам день считает обработчик.
   Claude · 19.12.2026 */
(function(root){
'use strict';
const WEEK=['понедельник','вторник','сред[ауые]','четверг','пятниц','суббот','воскресень'];
const MONTHS=['январ','феврал','март','апрел','ма[яй]','июн','июл','август','сентябр','октябр','ноябр','декабр'];
const MEAS=[['под грудью',['underChest']],['верх\\S* живота',['upperAbs']],['низ\\S* живота',['lowerAbs']],['вес тела|масс\\S* тела|вес|веса|весе|вешу',['weight']],
 ['ше[яюие]',['neck']],['плеч\\S*',['shoulders']],['груд\\S*',['chest']],['тали\\S*',['waist']],['бедер|таз\\S*|ягодиц\\S*',['hips']],
 ['бицепс\\S*',['bicepsR','bicepsL']],['предплеч\\S*',['forearmR','forearmL']],['бедр\\S*',['thighR','thighL']],['голен\\S*|икр[аыу]',['calfR','calfL']]];
const RANGE={weight:[25,400],neck:[20,70],shoulders:[60,200],chest:[50,200],underChest:[50,200],biceps:[15,70],forearm:[12,60],
 upperAbs:[40,250],waist:[40,250],lowerAbs:[40,250],hips:[50,250],thigh:[25,120],calf:[15,80]};
const FILL=new RegExp('^(?:мой|моя|мои|мое|у|меня|я|и|а|за|в|во|на|от|утром|вечером|запиш\\S*|записать|внеси|замер\\S*|обхват\\S*|прошл\\S*|позавчера\\S*|вчера\\S*|сегодня\\S*|назад|дн\\S*|день|недел\\S*|\\d+|числ\\S*|'
 +WEEK.join('\\S*|')+'\\S*|'+MONTHS.join('\\S*|')+'\\S*)$');
const MUSCLE=[['legs','ног\\S*'],['back','спин\\S*'],['chest','груд\\S*'],['shoulders','плеч\\S*|дельт\\S*'],['arms','рук\\S*|бицепс\\S*|трицепс\\S*'],['glutes','ягодиц\\S*'],['core','пресс\\S*']];
const EQUIP=[['bodyweight','без оборудования|без инвентаря|со? своим весом|свой вес|с собственным весом'],['barbell','(?:со? )?штанг\\S*'],['dumbbell','(?:с )?гантел\\S*'],['machine','(?:на |в )?тренажер\\S*'],['cardio','кардио\\S*']];
const GROUP=[['gym','тренажерн\\S* зал\\S*|(?:в |для )?зал\\S*'],['warmup','разминк\\S*'],['cooldown','заминк\\S*'],['mobility','растяжк\\S*|подвижност\\S*'],['bars','турник\\S*'],
 ['swimming','плавани\\S*'],['running','бег\\S*|ходьб\\S*'],['cycling','велосипед\\S*|велоспорт\\S*'],['rowing','гребл\\S*']];
const FDROP=/^(?:найди|найти|поищи|подбери|покажи|показать|какие|какое|есть|ли|мне|все|упражнени\S*|на|для|с|со|в|во|по|из|и|без|пожалуйста|каталог\S*|групп\S*|мышц\S*)$/;
const SMALL=new Set(['и','на','в','во','с','со','для','по','к']);
const pad=n=>String(n).padStart(2,'0'),D=o=>({ago:null,weekday:null,day:null,...o});
const inR=(key,v)=>{const r=RANGE[key.replace(/[RL]$/,'')];return !!r&&v>=r[0]&&v<=r[1];};

function norm(text,h){
 const s=String(text||'').toLowerCase().replaceAll('ё','е').replace(/(\d),(\d)/g,'$1.$2').replace(/[^а-яa-z0-9.\s]/g,' ').replace(/\.(?!\d)|(?<!\d)\./g,' ').replace(/\s+/g,' ').trim();
 return s?h.textOf(h.tokenize(s)):'';
}
/* дата из фразы: вчера, позавчера, «2 дня назад», день недели, «3 марта»; нет — null */
function when(P){
 let m;
 if(/ позавчера\S* /.test(P))return D({ago:2});
 if(/ вчера\S* /.test(P))return D({ago:1});
 if(/ сегодня\S* /.test(P))return D({ago:0});
 if((m=P.match(/ (?:(\d+) )?(дн\S*|день|недел\S*) назад /)))return D({ago:(+m[1]||1)*(/^нед/.test(m[2])?7:1)});
 if((m=P.match(new RegExp(' (\\d{1,2}) ('+MONTHS.join('|')+')\\S* '))))return D({day:pad(MONTHS.findIndex(x=>new RegExp('^'+x).test(m[2]))+1)+'-'+pad(m[1])});
 const wd=WEEK.findIndex(w=>new RegExp(' '+w+'\\S* ').test(P))+1;
 return wd?D({weekday:wd}):null;
}
/* слово замера во фразе: ключи (у парных — сторона) и plain — голое «вес» */
function keyOf(P){
 for(const [w,keys] of MEAS){
  const m=P.match(new RegExp(' (?:(прав\\S*|лев\\S*) )?(?:'+w+')(?: (прав\\S*|лев\\S*))?(?= )'));if(!m)continue;
  const side=m[1]||m[2];
  return {keys:keys.length>1&&side?[keys[/^прав/.test(side)?0:1]]:keys,plain:keys[0]==='weight'&&!/ (тела|мой) /.test(P)};
 }
 return null;
}
/* пары «замер число»; left — что осталось от фразы */
function items(P){
 let left=P;const out=[];
 for(const [w,keys] of MEAS){
  const re=new RegExp(' (?:обхват\\S* )?(?:(прав\\S*|лев\\S*) )?(?:'+w+')(?: (прав\\S*|лев\\S*))?(?: (?:стал\\S*|был\\S*|равн\\S*))? (\\d+(?:\\.\\d+)?)(?: (?:см|сантиметр\\S*|кг|кило\\S*))?(?= )','g');
  left=left.replace(re,(m,a,b,n,at)=>{
   const v=+n,side=a||b;if(!inR(keys[0],v))return m;
   for(const k of keys.length>1&&side?[keys[/^прав/.test(side)?0:1]]:keys)out.push({at,key:k,value:v});
   return ' '.repeat(m.length);
  });
 }
 return {list:out.sort((x,y)=>x.at-y.at).map(({key,value})=>({key,value})),left};
}
function alike(a,b){
 if(a===b)return true;if(a.length<3||b.length<3)return false;
 let p=0;while(p<a.length&&p<b.length&&a[p]===b[p])p++;
 return p>=3&&p>=Math.min(a.length,b.length)-1;
}
/* свои программы по словам названия; точное совпадение по числу слов побеждает («Ноги» против «Ноги и ягодицы») */
function progs(ctx,words){
 if(!words.length)return [];
 const hit=(ctx.programs||[]).map(p=>({id:p.id,t:String(p.title||'').toLowerCase().replaceAll('ё','е').split(/[^а-яa-z0-9]+/).filter(x=>x&&!SMALL.has(x))}))
  .filter(p=>words.every(w=>p.t.some(x=>alike(w,x))));
 const exact=hit.filter(p=>p.t.length===words.length);
 return (exact.length===1?exact:hit).map(p=>p.id);
}

/* ---------- команды ---------- */
function create(text,s){
 if(!/^(?:создай|создать|создадим|заведи|завести) (?:мне )?(?:нов\S* |сво\S* )?упражнени\S*/.test(s))return null;
 const P=' '+s+' ';
 const metrics=/ на (?:время|секунд\S*|минут\S*) | по времени /.test(P)?['seconds']:/ на (?:дистанци\S*|расстояни\S*|метр\S*) /.test(P)?['distance','seconds']
  :/ с весом | на вес | с отягощени\S* /.test(P)?['reps','weight']:/ на (?:повтор\S*|раз\S*|количество) | без веса /.test(P)?['reps']:null;
 let name=(String(text).match(/[«"“„]([^»"”]+)[»"”]/)||[])[1];
 if(!name)name=s.replace(/^.*?упражнени\S*/,'').replace(/ (?:на (?:время|секунд\S*|минут\S*|дистанци\S*|расстояни\S*|метр\S*|вес|повтор\S*|раз\S*|количество)|по времени|с весом|с отягощени\S*|без веса)(?= |$)/g,' ')
  .replace(/^ *(?:под названием|с названием|называется) /,'');
 name=String(name||'').replace(/\s+/g,' ').trim();
 return {kind:'s5_createExercise',name:name||null,metrics};
}
function addTo(s,P,ctx,h){
 if(!/^(?:добав\S*|закин\S*|внеси) /.test(s)||/\d/.test(s))return null;
 const i=s.lastIndexOf(' в ');if(i<0)return null;
 const head=s.slice(s.indexOf(' ')+1,i),mark=/ (программ\S*|шаблон\S*) /.test(P);
 const q=s.slice(i+3).split(' ').filter(w=>w&&!SMALL.has(w)&&!/^(?:программ\S*|шаблон\S*|мою|мои|свою|тренировк\S*)$/.test(w)),ids=progs(ctx,q);
 if(!mark&&!ids.length)return null;                                // «добавь жим в тренировку» — уже умеет plan()
 const exerciseId=h.exerciseIn(head)||null;
 if(!exerciseId&&!mark)return null;
 return {kind:'s5_addToProgram',exerciseId,templateId:ids.length===1?ids[0]:null,options:ids.length>1?ids:[],query:q.join(' ')||null};
}
function fix(s,P,ctx,h){
 if(!/ (исправ\S*|поправ\S*|измени|изменить|поменяй|поменять) /.test(P)||/ (подход\S*|сет\S*|повтор\S*|раз) /.test(P))return null;
 const k=keyOf(P),m=P.match(/ (\d+(?:\.\d+)?)(?: (?:кг|см|кило\S*|сантиметр\S*))? $/);if(!k||!m)return null;
 const d=when(P),sure=d||/ (замер\S*|тела) /.test(P);
 if(!sure&&(k.plain||h.exerciseIn(s)))return null;                  // «исправь вес на 80» — правка подхода
 if(!inR(k.keys[0],+m[1]))return null;
 return {kind:'s5_measureFix',key:k.keys[0],keys:k.keys,value:+m[1],...(d||D())};
}
function measureAt(P,ctx){
 const d=when(P);if(!d)return null;
 const it=items(P);if(!it.list.length)return null;
 if(it.left.split(' ').some(w=>w&&!FILL.test(w)))return null;
 if(ctx.active&&d.ago===0&&it.list.some(x=>x.key==='weight')&&!/ (тела|мой) /.test(P))return null;   // «вес 85 сегодня» в тренировке — подход
 return {kind:'s5_measureAt',items:it.list,...d};
}
function compare(s,P,ctx,B){
 if(!/ (сравни\S*|изменил\S*|изменени\S*|разниц\S*|динамик\S*|ушло|похудел\S*|поправил\S*) /.test(P))return null;
 if(/\d/.test(s.replace(/(^| )3 месяц/,'')))return null;
 let k=keyOf(P);const zam=/ замер\S* /.test(P);
 if(!k&&/ (похудел\S*|поправил\S*) /.test(P))k={keys:['weight'],plain:false};
 if(!k&&!zam)return null;
 if(k&&k.plain&&ctx.active&&!zam&&!/ (месяц\S*|недел\S*|перв\S*) /.test(B))return null;
 const base=/ (3|три|трех) месяц| квартал/.test(B)?'3months':/ месяц/.test(B)?'month':/ (перв\S*|с начала|все время|самого начала) /.test(B)?'first':'prev';
 return {kind:'s5_measureCompare',key:k?k.keys[0]:null,keys:k?k.keys:[],base};
}
function howto(s,P,h){
 const mark=/ (техник\S*|инструкци\S*) /.test(P);
 if(/\d/.test(s)||!(mark||/ как (?:правильно |лучше )?(?:делать|выполнять|делается|выполняется|делают) /.test(P)))return null;
 const id=h.exerciseIn(s)||null;
 return id||mark?{kind:'s5_howto',exerciseId:id}:null;
}
function find(s,P){
 if(/\d/.test(s)||/ (истори\S*|тренировк\S*|программ\S*|замер\S*|таймер\S*|секундомер\S*|подход\S*) /.test(P))return null;
 const verb=/ (найди|найти|поищи|подбери|покажи|показать|какие|есть ли) /.test(P);
 if(!((verb&&/ упражнени/.test(P))||/ (найди|найти|поищи) /.test(P)))return null;
 let rest=P;
 const take=list=>{for(const [id,re] of list){const m=rest.match(new RegExp(' (?:'+re+')(?= )'));if(m){rest=rest.replace(m[0],' ');return id;}}return null;};
 const group=take(GROUP),equipment=take(EQUIP),muscle=take(MUSCLE),q=rest.trim().split(' ').filter(w=>w&&!FDROP.test(w));
 if(!group&&!equipment&&!muscle&&!q.length)return null;
 return {kind:'s5_find',query:q.join(' ')||null,muscle,equipment,group};
}

(root.HappySportBotCommandsMore=root.HappySportBotCommandsMore||[]).push(function(text,ctx,h){
 ctx=ctx||{};
 const raw=String(text||'').replace(/бёдра/gi,'бедер'),s=norm(raw,h);if(!s)return null;
 const P=' '+s+' ',B=P+raw.toLowerCase().replaceAll('ё','е')+' ';
 return create(text,s)||addTo(s,P,ctx,h)||fix(s,P,ctx,h)||measureAt(P,ctx)||compare(s,P,ctx,B)||howto(s,P,h)||find(s,P)||null;
});
})(typeof window!=='undefined'?window:globalThis);
