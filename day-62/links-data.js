/* Amurio Day · «Связи»: ряды по дням из записей дневника. Без экрана: этим файлом пользуются экран «Связи», бот и проверки.
   Функции рядов перенесены из модуля «Связей» в index.html без изменения правил:
   отметка true — стояла, false — раздел заполнен, но её нет, null — про этот день неизвестно.
   Что нужно со страницы, приходит в h: {db, today, cntVal, mealMin, markV, secHasScale, mealFeats, mealSeries}. */
(function(root){
'use strict';
var WHEN={wake:'утром',am:'после первой еды',pm:'после обеда',eve:'перед сном',day:'за день'};
function iso(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function parse(s){var p=String(s).split('-');return new Date(+p[0],p[1]-1,+p[2])}
function mean(a){return a.length?a.reduce(function(s,x){return s+x},0)/a.length:null}
/* пусто: null, '', false, пустой объект или массив, объект из одних пустых полей; число — уже запись */
function blank(v){if(v==null||v===''||v===false)return true;if(typeof v!=='object')return false;return Object.keys(v).every(function(k){return blank(v[k])})}
function shift1(a){return a.map(function(_,i){return i>0?a[i-1]:null})}

function make(h){
  var DB=h.db,keys=Object.keys(DB.days||{}).sort(),ALL=[],REC=[],ORDER={},TAG_SEC={},fc={},tc={};
  /* день, который приложение завело само (открыли главную и ничего не отметили), записью не считается:
     если других дней нет, записей нет совсем (N = 0), и экран и бот говорят «Записей пока нет» */
  if(keys.every(function(k){return blank(DB.days[k])})) keys=[];
  if(keys.length) for(var d=parse(keys[0]),last=parse(keys[keys.length-1]);d<=last;d.setDate(d.getDate()+1)) ALL.push(new Date(d));
  var dates=ALL.map(iso);
  REC=dates.map(function(k){return DB.days[k]||null});
  DB.sections.forEach(function(s,i){ORDER[s.k]=i;(s.tags||[]).forEach(function(t){if(TAG_SEC[t]==null||/^ob_/.test(TAG_SEC[t]))TAG_SEC[t]=s.k})});   // место тега — обычный раздел, свой раздел наблюдения (ob_) — только если другого нет
  function metricOf(k){return DB.metrics.filter(function(m){return m.k===k})[0]}
  function secOf(k){return DB.sections.filter(function(s){return s.k===k})[0]}

  function tagSeries(t){
    var ts=TAG_SEC[t];
    return REC.map(function(e){
      if(!e) return null;
      var cp=e.cp||{},hit=Object.keys(cp).some(function(s){return ((cp[s]||{}).tags||{})[t]})||!!(e.tags&&e.tags[t]);
      if(hit) return true;
      if(ts!=null) return cp[ts]?false:null;
      return Object.keys(cp).length?false:null;
    });
  }
  function cntSeries(k){return REC.map(function(e){return e?h.cntVal(e,k):null})}
  /* нажатие считается, если было до оценки раздела (нажатие без времени считается);
     день, где ничего не записано, — неизвестно; записи есть, нажатий нет — «не было» */
  function tapSeries(k,sk){
    return REC.map(function(e){
      if(!e) return null;
      var a=((e.taps||{})[k])||[],c=sk!=='day'?(e.cp||{})[sk]:null,lim=c&&c.time?h.mealMin(c.time):null;
      if(a.some(function(x){var t=h.mealMin(x.t);return lim==null||t==null||t<=lim})) return true;
      return Object.keys(e.cp||{}).length||a.length?false:null;
    });
  }
  /* то же правило, но числом: сколько раз нажали до оценки раздела; null и 0 стоят там же, где null и false в tapSeries */
  function tapCounts(k,sk){
    var on=tapSeries(k,sk);
    return REC.map(function(e,i){
      if(!on[i]) return on[i]==null?null:0;
      var c=sk!=='day'?(e.cp||{})[sk]:null,lim=c&&c.time?h.mealMin(c.time):null;
      return e.taps[k].reduce(function(s,x){var t=h.mealMin(x.t);return lim==null||t==null||t<=lim?s+(x.n||1):s},0);
    });
  }
  /* счётчик нажатий: сколько раз нажали за день (как в приложении: запись без числа — одно нажатие); у остальных отметок числа нет */
  function count(fid){
    if(!/^p:/.test(fid)) return null;
    var k=fid.slice(2);
    return REC.map(function(e){return e?(((e.taps||{})[k])||[]).reduce(function(s,x){return s+(x.n||1)},0):null});
  }
  /* оценки шкалы по дням: в разделе или в среднем за день; старая отметка встаёт на нынешнюю шкалу */
  function target(mk,sk){
    var key=mk+'|'+sk;if(tc[key]) return tc[key];
    var M0=metricOf(mk);
    return tc[key]=REC.map(function(e,i){
      if(!e) return null;
      var day=dates[i],cp=e.cp||{};
      if(sk!=='day'){var c=cp[sk];return c&&c[mk]!=null?h.markV(M0,day,c[mk]):null}
      var v=[];DB.sections.forEach(function(s){if(h.secHasScale(s,mk)){var c=cp[s.k];if(c&&c[mk]!=null)v.push(h.markV(M0,day,c[mk]))}});
      return v.length?mean(v):null;
    });
  }
  /* отметки для шкалы раздела sk: отметка из более позднего раздела сравнивается со следующим днём,
     время занятий для первого раздела дня — со вчерашним; lag говорит об этом */
  function features(sk){
    if(fc[sk]) return fc[sk];
    var out=[];
    (DB.tags||[]).forEach(function(t){
      var ts=TAG_SEC[t],lag=sk!=='day'&&ts!=null&&ORDER[ts]>ORDER[sk];
      out.push({kind:'tag',group:'tag',id:'t:'+t,name:t,raw:tagSeries(t),lag:lag});
    });
    (DB.counters||[]).forEach(function(c){
      out.push({kind:'cnt',group:'time',id:'c:'+c.k,name:c.t,raw:cntSeries(c.k),lag:sk!=='day'&&ORDER[sk]===0});
    });
    (DB.taps||[]).forEach(function(c){
      out.push({kind:'tag',group:'tap',id:'p:'+c.k,name:c.t,raw:tapSeries(c.k,sk),num:tapCounts(c.k,sk),lag:false});
    });
    h.mealFeats().forEach(function(m){
      var lag=sk!=='day'&&ORDER[m.k]!=null&&ORDER[m.k]>ORDER[sk];
      out.push({kind:'tag',group:'meal',id:m.id,name:m.t,raw:h.mealSeries(m.k,ALL),lag:lag});
    });
    return fc[sk]=out;
  }
  function metrics(){return DB.metrics.filter(function(m){return DB.sections.some(function(s){return h.secHasScale(s,m.k)})})}
  function whenOf(sk){
    if(sk==='day') return 'в среднем за день';   /* одни слова везде (Астамур, 17.12.2026) */
    var s=secOf(sk);if(s&&s.w) return s.w;
    if(WHEN[sk]) return WHEN[sk];
    return s?'— '+s.t.toLowerCase():'';
  }
  function whenLong(sk){
    if(sk==='day') return 'в среднем за день';
    var s=secOf(sk);if(s&&s.w) return s.w;
    if(WHEN[sk]) return WHEN[sk];
    return s?'в разделе «'+s.t+'»':'';
  }
  /* где есть шкала: её разделы и, если их больше одного, «В среднем за день» */
  function scopes(mk){
    var secs=DB.sections.filter(function(s){return h.secHasScale(s,mk)});
    var o=secs.map(function(s){return {sk:s.k,name:s.t,when:whenOf(s.k),whenLong:whenLong(s.k)}});
    if(secs.length>1) o.push({sk:'day',name:'В среднем за день',when:whenOf('day'),whenLong:whenLong('day')});
    return o;
  }
  /* все отметки человека для выбора на экране и для бота: по группам, в порядке настроек */
  function marks(){
    return (DB.tags||[]).map(function(t){return {id:'t:'+t,name:t,kind:'tag',group:'tag'}})
      .concat((DB.counters||[]).map(function(c){return {id:'c:'+c.k,name:c.t,kind:'cnt',group:'time'}}))
      .concat((DB.taps||[]).map(function(c){return {id:'p:'+c.k,name:c.t,kind:'tag',group:'tap'}}))
      .concat(h.mealFeats().map(function(m){return {id:m.id,name:m.t,kind:'tag',group:'meal'}}));
  }
  return {N:ALL.length,dates:dates,days:ALL,rec:REC,today:h.today,metrics:metrics(),scopes:scopes,features:features,target:target,marks:marks,count:count,
    whenOf:whenOf,whenLong:whenLong,shift1:shift1};
}
var api={make:make};
if(typeof module==='object'&&module.exports)module.exports=api;else root.DayLinksData=api;
})(typeof window!=='undefined'?window:globalThis);
