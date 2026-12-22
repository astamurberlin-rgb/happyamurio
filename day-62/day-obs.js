/* Amurio Day · «Наблюдение» — шкала и срок: какой она была до начала и какая с начала.
   Период с началом и концом — Астамур 19.12.2026; эта логика и вид — его «Да» 22.12.2026 на прототип.

   Запись: DB.observations = [{id, t, a, b, tz, mk, sk, scales, fids, mode, after, seen}].
     a, b — местное время телефона 'ГГГГ-ММ-ДДTЧЧ:ММ'; дни целые: a в 00:00, b в 00:00 дня после конца;
     mk — шкала, sk — раздел, который сравниваем («Когда»); scales, fids — что ещё отмечаю (шкалы и отметки: 't:тег', 'c:…', 'p:…');
     mode: 'over' — поверх разделов: на главной строка, её форма показывает только своё, запись ложится в обычный раздел дня;
           'own'  — своим разделом: настоящий раздел 'ob_'+id в DB.sections, стоит после раздела after, на главной — в дни срока;
     seen — итог законченного уже открывали, строка с главной ушла.
   Записи 19–21.12.2026 — без шкалы, со временем, целью, заметкой и вложениями (goal, note, media). Они остаются как есть:
   в «Связях» и журнале видны, при открытии форма просит шкалу, цель и заметка показаны ниже (oldHTML).
   Раздел удалённого наблюдения с записями из DB.sections не уходит: его отметки остаются в журнале (sync).

   Чистые функции (DayObs.days, state, rangeOf, dayNo…) проверяет tests/day-obs.test.cjs. — Claude · 22.12.2026 */
(function(root){
'use strict';
var MON=['янв','февр','мар','апр','мая','июн','июл','авг','сент','окт','нояб','дек'];
var MONF=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
function pad(n){return String(n).padStart(2,'0')}
function iso(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
function local(d){return iso(d)+'T'+pad(d.getHours())+':'+pad(d.getMinutes())}
function dt(s){var p=String(s).split(/[-T:]/);return new Date(+p[0],p[1]-1,+p[2],+(p[3]||0),+(p[4]||0))}
function nowLocal(){return local(new Date())}
function valid(s){return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(String(s||''))&&!isNaN(dt(s))}
function addDays(s,n){var d=dt(s);d.setDate(d.getDate()+n);return local(d)}
function addMonth(s){var d=dt(s),day=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+1);
  d.setDate(Math.min(day,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));return local(d)}
/* дни наблюдения: от дня начала до дня конца; конец ровно в 00:00 — день конца не входит */
function days(o){
  if(!o||!valid(o.a)||!valid(o.b)||o.b<=o.a) return [];
  var out=[],d=dt(o.a.slice(0,10)+'T00:00'),last=o.b.slice(11)==='00:00'?addDays(o.b,-1).slice(0,10):o.b.slice(0,10);
  while(iso(d)<=last&&out.length<1000){out.push(iso(d));d.setDate(d.getDate()+1)}
  return out;
}
function state(o,now){now=now||nowLocal();return now<o.a?'soon':now>=o.b?'done':'on'}
/* день наблюдения по счёту (1…M) для дня today; до начала — 0 */
function dayNo(o,today){var L=days(o),i=L.indexOf(today);return i>=0?i+1:today<(L[0]||'')?0:L.length}
/* отрезок для расчёта «Связей»: дни от начала до конца, но не дальше сегодня */
function rangeOf(o,today){var L=days(o);if(!L.length||L[0]>today) return null;
  return {kind:'dates',from:L[0],to:L[L.length-1]<today?L[L.length-1]:today}}
function list(db){return ((db&&db.observations)||[]).filter(function(o){return o&&valid(o.a)&&valid(o.b)&&o.b>o.a}).slice().sort(function(x,y){return x.a<y.a?-1:x.a>y.a?1:0})}
/* о каком наблюдении речь, если не названо: идущее (последнее начатое), иначе ближайшее, иначе последнее законченное */
function pick(db,now){
  now=now||nowLocal();var L=list(db);
  var on=L.filter(function(o){return state(o,now)==='on'}),soon=L.filter(function(o){return state(o,now)==='soon'}),done=L.filter(function(o){return state(o,now)==='done'});
  return on.length?on[on.length-1]:soon.length?soon[0]:done.length?done.slice().sort(function(x,y){return x.b<y.b?-1:1}).pop():null;
}
function nameOf(o){return (o&&String(o.t||'').trim())||'Наблюдение'}
/* «Наблюдение «Новая доза»» или просто «Наблюдение», если своего названия нет */
function label(o){var t=o&&String(o.t||'').trim();return t?'Наблюдение «'+t+'»':'Наблюдение'}
/* «2 дек, 9:00»; год — если не текущий */
function when(s,full){var d=dt(s),y=d.getFullYear()!==new Date().getFullYear()?' '+d.getFullYear():'';
  return d.getDate()+' '+(full?MONF:MON)[d.getMonth()]+y+', '+d.getHours()+':'+pad(d.getMinutes())}
/* «20 дек» / «20 янв 2027» — без времени, для «Связей» и главного экрана (Астамур 20.12.2026: «снаружи время не нужно») */
function day(s){var d=dt(s),y=d.getFullYear()!==new Date().getFullYear()?' '+d.getFullYear():'';return d.getDate()+' '+MON[d.getMonth()]+y}
/* короткое состояние справа от названия: «Идёт · день 1 из 32», «Скоро», «Закончено» */
function status(o,now,today){now=now||nowLocal();today=today||now.slice(0,10);var st=state(o,now);
  return st==='soon'?'Скоро':st==='done'?'Закончено':'Идёт · день '+dayNo(o,today)+' из '+days(o).length}
function span(o,full){return (full?'с ':'')+when(o.a,full)+(full?' до ':' – ')+when(o.b,full)}
/* строка под названием: «Идёт · день 18 из 28 · до 30 дек, 9:00» */
function caption(o,now,today){
  now=now||nowLocal();today=today||now.slice(0,10);var st=state(o,now),L=days(o);
  if(st==='soon') return 'Скоро · с '+when(o.a)+' · '+L.length+' '+word(L.length,['день','дня','дней']);
  if(st==='done') return 'Закончено · '+span(o);
  return 'Идёт · день '+dayNo(o,today)+' из '+L.length+' · до '+when(o.b);
}
function word(n,f){n=Math.abs(n)%100;var k=n%10;return n>10&&n<20?f[2]:k===1?f[0]:k>1&&k<5?f[1]:f[2]}
/* кубики: on — день с записями, no — прошёл без записей, fut — впереди, now — сегодня */
function blank(v){if(v==null||v===''||v===false)return true;if(typeof v!=='object')return false;return Object.keys(v).every(function(k){return blank(v[k])})}
function cubes(o,db,today){
  return days(o).map(function(d){
    var has=!!(db&&db.days&&db.days[d]&&!blank(db.days[d]));
    return {d:d,cls:d>today?'fut':(has?'':'no')+(d===today?' now':'')};
  });
}

/* ── дальше экран (только в браузере) ── */
var API={label:label,days:days,state:state,dayNo:dayNo,rangeOf:rangeOf,list:list,pick:pick,nameOf:nameOf,when:when,day:day,status:status,span:span,caption:caption,cubes:cubes,
  addDays:addDays,addMonth:addMonth,local:local,valid:valid,word:word};
root.DayObs=API;
if(typeof module!=='undefined') module.exports=API;
var doc=root.document;if(!doc||typeof DB==='undefined'&&!root.DB) return;

function esc(t){return String(t).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;')}
function $(id){return doc.getElementById(id)}
function today(){return typeof todayISO==='function'?todayISO():nowLocal().slice(0,10)}
function plus(d,n){return addDays(d+'T00:00',n).slice(0,10)}
function diff(a,b){return Math.round((dt(b+'T12:00')-dt(a+'T12:00'))/864e5)}
function low(t){t=String(t||'');return t.charAt(0).toLowerCase()+t.slice(1)}
function isOb(k){return /^ob_/.test(k)}
function usual(){return DB.sections.filter(function(s){return !isOb(s.k)})}
function dword(n){return n+'\u00a0'+word(n,['день','дня','дней'])}
function bounds(o){var L=days(o);return {from:L[0],to:L[L.length-1],n:L.length}}
function dl(d,full){return day(d+'T00:00').replace(/ (\S+)/,function(m,x){var i=MON.indexOf(x);return ' '+(full===false?x:MONF[i])})}
function spanText(a,b){return a.slice(0,7)===b.slice(0,7)?+a.slice(8)+'–'+dl(b):dl(a)+' – '+dl(b)}
function st(o){var B=bounds(o),t=today();return t<B.from?'soon':t>B.to?'done':'on'}
function stateLine(o,d){var B=bounds(o);d=d||today();
  return d<B.from?'Начнётся '+dl(B.from):d>B.to?'До '+dl(B.to):'День '+(diff(B.from,d)+1)+' из '+B.n}

/* ── расчёт: дни до начала (столько же, сколько срок) и дни с начала ── */
var DC=null;   // ряды собираются из всех записей: в пределах одной перерисовки — один раз
function data(){if(!DC){DC=dayLinks().data;Promise.resolve().then(function(){DC=null})}return DC}
function metric(k){return DB.metrics.filter(function(m){return m.k===k})[0]||(F&&F.fresh&&F.fresh.m&&F.fresh.m.k===k?F.fresh.m:undefined)}
/* шкалы наблюдения, которые ещё есть у человека */
function keysOf(o){return [o.mk].concat(o.scales||[]).filter(function(k,i,L){return k&&L.indexOf(k)===i&&metric(k)})}
function scopes(D,mk){var L=D.scopes(mk);return L.length>1?L.filter(function(s){return s.sk!=='day'}):L}
function lvl(m,v){if(isStep(m)) return Math.max(0,Math.min(m.hi-m.lo,Math.round(v)-m.lo));return smoothIdx(m,pctOf(v))}
function words(m){var n=isStep(m)?m.hi-m.lo+1:(m.w||[]).length||5,out=[];for(var i=0;i<n;i++) out.push(String((m.w||[])[i]||(isStep(m)?m.lo+i:i+1)));return out}
function part(m,ser,ix){
  var c={},n=0;ix.forEach(function(i){var v=i==null?null:ser[i];if(v==null) return;var k=lvl(m,v);c[k]=(c[k]||0)+1;n++});
  var best=null;Object.keys(c).forEach(function(k){if(best==null||c[k]>c[best]) best=k});
  var top=best!=null&&c[best]*2>=n;return {n:n,k:top?+best:null,hit:best==null?0:c[best],w:best==null?null:top?words(m)[best]:'по-разному',often:best==null?null:words(m)[best]};
}
function look(o,mk,sk){
  var D=data(),m=metric(mk||o.mk);if(!m) return null;
  var S=scopes(D,m.k),s=S.filter(function(x){return x.sk===(sk||own(o)||(!mk||mk===o.mk?o.sk:null))})[0]||S.filter(function(x){return !isOb(x.sk)})[0]||S[0];if(!s) return null;
  var B=bounds(o),t=today(),at={};D.dates.forEach(function(d,i){at[d]=i});
  var pre=[],cur=[];for(var i=0;i<B.n;i++){pre.push(plus(B.from,i-B.n));cur.push(plus(B.from,i))}
  var idx=function(d){return d>t||at[d]==null?null:at[d]},ser=D.target(m.k,s.sk);
  var fs=D.features('day').filter(function(x){return fidsOf(o).indexOf(x.id)>=0});
  var on=function(f,L){return L.filter(function(d){var i=idx(d),v=i==null?null:f.raw[i];return v===true||v>0}).length};
  var known=function(f,L){return L.filter(function(d){var i=idx(d);return i!=null&&f.raw[i]!=null}).length};
  return {m:m,s:s,many:S.length>1,B:B,pre:pre,cur:cur,ser:ser,idx:idx,before:part(m,ser,pre.map(idx)),after:part(m,ser,cur.map(idx)),
    f:fs.map(function(f){return {name:f.name,b:on(f,pre),a:on(f,cur),kb:known(f,pre),ka:known(f,cur)}})};
}
function fidsOf(o){return o.fids||[]}
function own(o){return o&&o.mode==='own'?'ob_'+o.id:null}
function shift(L){var a=L.before,b=L.after;return !b.n?'записей пока нет':a.n<3?b.w:a.w===b.w?b.w:a.w+' → '+b.w}

/* ── кольцо: один знак наблюдения на главной и в «Связях» ── */
function ring(o){
  var B=bounds(o),s=st(o),p=s==='done'?1:s==='soon'?0:(diff(B.from,today())+1)/B.n,r=12,c=2*Math.PI*r;
  return '<svg class="ob-ring" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="12"/>'+
    (p?'<circle class="ob-p" cx="16" cy="16" r="12" stroke-dasharray="'+(c*p).toFixed(1)+' '+c.toFixed(1)+'" transform="rotate(-90 16 16)"/>':'')+
    (s==='done'?'<path d="M11.5 16.3l3.1 3.1 6-6.3"/>':'')+'</svg>';
}
function rowHTML(o,small){return '<button type="button" class="card rowcard ob-row2" data-ob-view="'+esc(o.id)+'"><span class="ic">'+ring(o)+'</span><span><b>'+esc(nameOf(o))+'</b><small>'+esc(small)+'</small></span></button>'}
var PLUS='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
var CHEV='<svg class="selChev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

/* «своим разделом»: настоящий раздел Day, стоит после выбранного. Раздел без наблюдения остаётся, пока в нём есть записи */
function marked(k){return Object.keys(DB.days||{}).some(function(d){return !blank(((DB.days[d]||{}).cp||{})[k])})}
function sync(){
  var L=list(DB).filter(own),old=DB.sections.filter(function(s){return isOb(s.k)});if(!L.length&&!old.length) return;
  var keep=old.filter(function(s){return L.some(function(o){return own(o)===s.k})||marked(s.k)});
  L.forEach(function(o){var k=own(o),s=keep.filter(function(x){return x.k===k})[0];if(!s) keep.push(s={k:k,w:'в наблюдении'});
    s.t=nameOf(o);s.scales=keysOf(o);s.tags=tagNames(o)});
  DB.sections=arrange(usual(),keep);
}
/* порядок: обычные разделы, свои разделы наблюдений — после выбранного */
function arrange(list0,obs){
  var out=list0.slice();(obs||DB.sections.filter(function(s){return isOb(s.k)})).forEach(function(s){var o=byId(s.k.slice(3)),i=o?out.map(function(x){return x.k}).indexOf(o.after):-1;
    out.splice(i<0?out.length:i+1,0,s)});return out;
}
/* свой раздел назван, как шкала или отметка: в речи это слово — шкала, а не раздел (бот, parser.js) */
function echo(s){if(!isOb(s.k)) return false;var n=low(s.t);return DB.metrics.concat(DB.taps||[],DB.counters||[]).some(function(m){return low(m.t)===n})||(DB.tags||[]).some(function(t){return low(t)===n})}
/* на дату d раздел показывать незачем: наблюдение не идёт (главная, диск разделов, бот) */
function hides(k,d){if(!isOb(k)) return false;var o=byId(k.slice(3));if(!o||own(o)!==k) return true;var B=bounds(o);return d<B.from||d>B.to}
function tagNames(o){return fidsOf(o).filter(function(f){return f.indexOf('t:')===0}).map(function(f){return f.slice(2)})}
/* главная: поверх разделов — строка после них; своим разделом — место среди разделов. Закончилось — строка ждёт, пока итог не открыли */
function paintHome(){
  var list0=$('dayList');if(!list0) return;
  var host=$('obsHome'),d=typeof curDate==='string'?curDate:today();if(!host){host=doc.createElement('section');host.id='obsHome';host.setAttribute('aria-label','Наблюдения');list0.after(host)}
  var L=list(DB),on=function(o){var B=bounds(o);return B.from<=d&&d<=B.to};
  L.forEach(function(o){var b=own(o)&&list0.querySelector('[data-open="'+own(o)+'"]');if(b) b.querySelector('small').textContent=low(stateLine(o,d))});
  host.innerHTML=L.filter(function(o){return on(o)&&!own(o)||d===today()&&st(o)==='done'&&o.mk&&!o.seen}).map(function(o){
    return st(o)==='done'&&d===today()?rowHTML(o,'закончилось, итог готов'):o.mk?rowHTML(o,low(stateLine(o,d))).replace('data-ob-view','data-ob-mark'):rowHTML(o,low(stateLine(o,d)))}).join('');
}
/* отметить в наблюдении: та же форма раздела, только со своими шкалами и тегами. Запись ложится в раздел по времени */
var NOW=null;
function hereSec(o){var S=usual(),m=new Date().getHours()*60+new Date().getMinutes(),
  c=S.filter(function(s){return s.a!=null&&s.a<=m}).sort(function(x,y){return y.a-x.a})[0]||S[Math.min(S.length-1,Math.floor(m/1440*S.length))];
  return (c.scales||[]).indexOf(o.mk)>=0?c:S.filter(function(s){return s.k===o.sk})[0]||c}
function mark(id){var o=byId(id);if(!o) return;NOW=id;SelfCare.openSection(own(o)||hereSec(o).k,true)}
function opened(keep){if(!keep) NOW=null}
/* раздел, который видит форма: свои шкалы и теги наблюдения */
function scope(section){var o=NOW&&byId(NOW);return o&&!own(o)&&section?Object.assign({},section,{t:nameOf(o),scales:keysOf(o),tags:tagNames(o)}):section}
function addTag(t){var o=NOW&&byId(NOW);if(!o||own(o)) return false;o.fids=fidsOf(o).concat(['t:'+t]);return true}
/* длинное имя: мельче в одну строку, совсем длинное — в две, без обрезки */
function fit(h,on){if(!h) return;h.classList.remove('ob-less','ob-long');if(on) requestAnimationFrame(function(){
  var two=function(){var c=getComputedStyle(h);return h.offsetHeight-parseFloat(c.paddingTop)>parseFloat(c.fontSize)*1.7};
  if(two()) h.classList.add('ob-less');if(two()) h.classList.add('ob-long')})}
function where(key){
  var el=$('obWhere');if(!el){el=doc.createElement('button');el.type='button';el.id='obWhere';el.className='ob-where';$('cpMeal').after(el)}
  var o=NOW&&byId(NOW)||list(DB).filter(function(x){return own(x)&&own(x)===key})[0];el.hidden=!o;fit($('cpName'),!!o);if(!o) return;
  var s=DB.sections.filter(function(x){return x.k===key})[0];
  if(!s) {el.hidden=true;return}
  el.dataset.obView=o.id;el.innerHTML='<span>'+esc((own(o)?'':s.t+' · ')+(own(o)?stateLine(o):low(stateLine(o))))+'</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
}
/* журнал: отметка раздела относится и к наблюдению */
function also(sub,d,sk,marks){
  if(isOb(sk)) return sub;
  var L=list(DB).filter(function(o){var B=bounds(o),K=keysOf(o);return !own(o)&&K.length&&B.from<=d&&d<=B.to&&(marks||[]).some(function(x){return x&&K.indexOf(x.k)>=0})});
  return !L.length?sub:(sub?sub+' · ':'')+(L.length>1?L.length+' '+word(L.length,['наблюдение','наблюдения','наблюдений']):nameOf(L[0]));
}
function byId(id){return list(DB).filter(function(x){return x.id===id})[0]}
/* «Связи»: те же строки, под названием — что со шкалой */
function paintLinks(){
  var scr=doc.querySelector('[data-screen="links"]');if(!scr) return;
  var host=$('obsBox');if(!host){host=doc.createElement('section');host.id='obsBox';host.setAttribute('aria-label','Наблюдения');scr.querySelector(':scope>.top').after(host)}
  var L=list(DB).slice().reverse(),rank={on:0,soon:1,done:2};L.sort(function(a,b){return rank[st(a)]-rank[st(b)]});
  host.innerHTML='<div class="eyebrow ob-eb"><span>Наблюдения</span></div>'+
    (L.length?L.map(function(o){var k=st(o)!=='soon'?look(o):null;var h=rowHTML(o,k?shift(k):stateLine(o));return k?h.replace('<small>','<small class="ob-ans">').replace('</small>','</small><small>'+esc(stateLine(o))+'</small>'):h}).join('')
      :'<button type="button" class="ob-create" data-ob-new>'+PLUS+'<span>Новое наблюдение</span></button>');
}
/* Настройки → Разделы главного экрана → Наблюдения: здесь заводят и меняют */
function paintSet(){
  var rows=$('dayPeriods');if(!rows) return;var pane=$('obsPane');
  if(!pane){pane=doc.createElement('div');pane.id='obsPane';pane.hidden=true;rows.after(pane);
    rows.insertAdjacentHTML('beforebegin','<div class="hp-seg ob-tabs" id="obsTabs" role="group" aria-label="Разделы или наблюдения"><button type="button" class="on" data-ob-tab="0" aria-pressed="true">Разделы</button><button type="button" data-ob-tab="1" aria-pressed="false">Наблюдения</button></div>');
    $('obsTabs').addEventListener('click',function(e){var b=e.target.closest('button');if(b) setTab(b.dataset.obTab==='1')})}
  var L=list(DB).slice().reverse(),rank={on:0,soon:1,done:2};L.sort(function(a,b){return rank[st(a)]-rank[st(b)]});
  pane.innerHTML=L.map(function(o){var B=bounds(o);return rowHTML(o,spanText(B.from,B.to)+(own(o)?' · своим разделом':'')).replace('data-ob-view','data-ob-edit')}).join('')+
    '<button type="button" class="dp-add" data-ob-new>＋ Новое наблюдение</button>';
}
function setTab(obs){paintSet();if(!$('obsTabs')) return;$('dayPeriods').hidden=!!obs;$('obsPane').hidden=!obs;
  $('obsTabs').querySelectorAll('button').forEach(function(x){var on=(x.dataset.obTab==='1')===!!obs;x.classList.toggle('on',on);x.setAttribute('aria-pressed',on)})}
function openTab(){go('marks');setTab(true)}

/* Журнал → Наблюдения: месяц, полоски наблюдений под числами, ниже — отметки выбранного дня */
var CM=null,CD=null,MNOM=['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
function arrow(d){return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>'}
function lanes(L){var Q=[],out={};L.slice().sort(function(a,b){return a.b>b.b?-1:1}).forEach(function(o){var B=bounds(o),i=0;while(Q[i]&&Q[i].some(function(x){return x.from<=B.to&&B.from<=x.to})) i++;(Q[i]=Q[i]||[]).push(B);out[o.id]=i});return {at:out,n:Math.min(3,Q.length)}}
function calendar(){
  var host=$('obsCal');if(!host) return;swipe(host);CD=CD||today();CM=CM||CD.slice(0,7);
  var y=+CM.slice(0,4),m=+CM.slice(5,7),off=(new Date(y,m-1,1).getDay()+6)%7,cnt=new Date(y,m,0).getDate(),first=CM+'-01',last=CM+'-'+pad(cnt);
  var all=list(DB),L=all.filter(function(o){var B=bounds(o);return B.from<=last&&B.to>=first}),Z=lanes(L),K={},cells='';
  L.forEach(function(o){K[o.id]=look(o)});
  for(var i=0;i<off;i++) cells+='<span></span>';
  for(var d=1;d<=cnt;d++){var iso1=CM+'-'+pad(d),w=(off+d-1)%7,bars='';
    for(var q=0;q<Z.n;q++){var o=L.filter(function(x){var B=bounds(x);return Z.at[x.id]===q&&B.from<=iso1&&iso1<=B.to})[0];
      if(!o){bars+='<i></i>';continue}var B=bounds(o),k=K[o.id],ix=k&&k.idx(iso1),has=ix!=null&&k.ser[ix]!=null;
      bars+='<i class="b'+(has?' v':'')+(iso1===B.from||w===0||d===1?' s':'')+(iso1===B.to||w===6||d===cnt?' e':'')+'"></i>'}
    cells+='<button type="button" data-oc-day="'+iso1+'" class="'+(iso1===CD?'on':'')+(iso1===today()?' now':'')+'" aria-pressed="'+(iso1===CD)+'" aria-label="'+dl(iso1)+'"><b>'+d+'</b>'+bars+'</button>'}
  var here=all.filter(function(o){var B=bounds(o);return B.from<=CD&&CD<=B.to}).sort(function(a,b){return a.b>b.b?-1:1});
  host.innerHTML='<div class="card oc"><div class="hp-month"><button type="button" data-oc-m="-1" aria-label="Предыдущий месяц">'+arrow('M14.5 6l-6 6 6 6')+'</button><b>'+MNOM[m-1]+' '+y+'</b><button type="button" data-oc-m="1" aria-label="Следующий месяц">'+arrow('M9.5 6l6 6-6 6')+'</button></div>'+
    '<div class="hp-grid">'+['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(function(x){return '<small>'+x+'</small>'}).join('')+cells+'</div></div>'+
    '<div class="oc-h"><span>'+(CD===today()?'Сегодня, ':'')+dl(CD)+'</span>'+(CD<=today()?'<button type="button" class="ob-txt" data-oc-all>Весь день</button>':'')+'</div>'+
    (here.length?here.map(function(o){return dayCard(o,CD)}).join(''):'<p class="ob-foot oc-no">Наблюдений в этот день нет.</p>');
}
function valOn(o,mk,d){ // слово шкалы в разделе наблюдения, иначе последнее за день
  var m=metric(mk),cp=(DB.days[d]||{}).cp||{},order=[own(o)||o.sk].concat(DB.sections.map(function(s){return s.k}).reverse()),k=order.filter(function(s){return cp[s]&&typeof cp[s][mk]==='number'})[0];
  return k?words(m)[lvl(m,cp[k][mk])]:'—'}
function dayCard(o,d){
  var B=bounds(o),D=data(),i=D.dates.indexOf(d),f=D.features('day'),R=d>today()?null:keysOf(o).map(function(k){return [metric(k).t,valOn(o,k,d)]}).concat(fidsOf(o).map(function(id){
    var x=f.filter(function(q){return q.id===id})[0]||{name:id.slice(2),raw:[]},v=x.raw[i];return [x.name,v==null?'—':v===true?'да':v?String(v):'нет']}));
  if(R&&R.every(function(x){return x[1]==='—'})) R=o.mk?[['Записей нет','']]:[];
  return '<section class="card ob-rest oc-c"><button type="button" class="ob-line oc-t" data-ob-view="'+esc(o.id)+'">'+ring(o)+'<b>'+esc(nameOf(o))+'</b><span>день '+(diff(B.from,d)+1)+' из '+B.n+'</span></button>'+
    (R||[]).map(function(x){return '<div class="ob-line"><span>'+esc(x[0])+'</span><b>'+esc(x[1])+'</b></div>'}).join('')+'</section>';
}
function paint(){DC=null;try{sync()}catch(e){console.warn('наблюдения:',e)}[paintLinks,paintHome,paintSet,calendar].forEach(function(f){try{f()}catch(e){console.warn('наблюдения:',e)}})}

/* ── лист ── */
var F=null,V=null;
function sheet(label){
  var w=$('obsSheet');
  if(!w){w=doc.createElement('div');w.className='imp';w.id='obsSheet';
    w.innerHTML='<div class="impScrim"></div><div class="impSheet ob-sheet" role="dialog" aria-modal="true"></div>';
    ($('toast')||doc.body.lastChild).before(w);w.querySelector('.impScrim').addEventListener('click',close)}
  w._close=close;w.querySelector('.impSheet').setAttribute('aria-label',label);return w;
}
function show(w,html){var s=w.querySelector('.impSheet'),was=w.classList.contains('on');s.innerHTML='<div class="grip imp-grip" role="button" tabindex="0" aria-label="Закрыть"><i></i></div>'+html;
  s.style.maxHeight='';if(!was) void w.offsetWidth;w.classList.add('on');s.scrollTop=0}
function close(){var w=$('obsSheet');if(!w||!w.classList.contains('on')) return false;w.classList.remove('on');F=V=null;if(w.contains(doc.activeElement)) doc.activeElement.blur();return true}

/* страница наблюдения: до начала и с начала */
function view(id,mk,sk){
  var o=list(DB).filter(function(x){return x.id===id})[0];if(!o) return;
  var K=st(o)==='soon'?null:look(o,mk,sk);if(!K){open(id);return}   // без шкалы (записи 19–21.12.2026) и будущее — сразу форма
  var B=bounds(o),s=st(o);V={id:id,mk:K.m.k,sk:K.s.sk};F=null;Z=null;
  if(s==='done'&&!o.seen&&!RO){o.seen=1;save();paintHome()}
  var col=function(t,p){return '<div><span>'+t+'</span><b>'+(p.n?esc(p.w):'—')+'</b><span>'+(p.n?(p.k==null?esc(p.often)+' ':'')+p.hit+' из '+dword2(p.n):'записей нет')+'</span></div>'};
  var D=data(),rest=DB.metrics.filter(function(m){return m.k!==K.m.k&&scopes(D,m.k).length}).map(function(m){return look(o,m.k)}).filter(function(k){return k&&k.after.n});
  show(sheet('Наблюдение'),
    '<div class="ob-head"><h3>'+esc(nameOf(o))+'</h3><button type="button" class="ob-txt" data-ob-edit="'+esc(id)+'">Изменить</button></div>'+
    '<p class="ob-sub">'+esc(spanText(B.from,B.to)+' · '+(s==='on'?low(stateLine(o)):dword(B.n)))+'</p>'+
    '<section class="card ob-main"><div class="ob-mh"><b>'+esc(K.m.t)+'</b>'+(K.many?
      '<span class="sel"><b>'+esc(K.s.name)+'</b>'+CHEV+'<select id="obScope" aria-label="Когда">'+scopes(D,K.m.k).map(function(x){return '<option value="'+esc(x.sk)+'"'+(x.sk===K.s.sk?' selected':'')+'>'+esc(x.name)+'</option>'}).join('')+'</select></span>':'<span>'+esc(K.s.name)+'</span>')+'</div>'+
    '<div id="obChart"></div><div class="ob-two">'+col('До начала',K.before)+col('С начала',K.after)+'</div></section>'+
    (K.f.length||rest.length?'<section class="card ob-rest">'+K.f.map(function(f){return '<div class="ob-line"><span>'+esc(f.name)+'</span><b>'+(f.kb?f.b+' из '+f.kb+' → ':'')+(f.ka?f.a+' из '+dword2(f.ka):'записей нет')+'</b></div>'}).join('')+
      rest.map(function(k){return '<button type="button" class="ob-line" data-ob-scale="'+esc(k.m.k)+'"><span>'+esc(k.m.t)+'</span><b>'+esc(shift(k))+'</b></button>'}).join('')+'</section>':'')+
    oldHTML(o)+'<p class="ob-foot">Это записи до начала и с начала. Причину они не показывают.</p>'+
    '<button type="button" class="btn ob-wide" data-ob-links="'+esc(id)+'">Открыть в «Связях»</button>');
  chart(K);
}
/* цель, заметка и вложения записей 19–21.12.2026: показываем, новых не заводим */
function oldHTML(o){
  var HG=root.HappyGoals,g=DB.lifeGoals||{},G=((HG&&HG.DAY_FOCUS)||[]).concat(Array.isArray(g.customFocuses)?g.customFocuses:[]).filter(function(f){return f&&f.value===o.goal&&f.value!=='none'})[0];
  var M=(Array.isArray(o.media)?o.media:[]).map(function(m){return m.kind==='photo'?'<img src="'+esc(m.src)+'" alt="'+esc(m.name||'Фотография')+'">':m.kind==='audio'?'<audio controls preload="metadata" src="'+esc(m.src)+'"></audio>':
    '<a href="'+esc(m.src)+'" download="'+esc(m.name||'Файл')+'">'+esc(m.name||'Файл')+'</a>'}).join('');
  return !G&&!o.note&&!M?'':'<section class="card ob-old">'+(G?'<p>Цель: '+esc(G.label)+'</p>':'')+(o.note?'<p>'+esc(o.note)+'</p>':'')+(M?'<div>'+M+'</div>':'')+'</section>';
}
function dword2(n){return n+'\u00a0'+(n%10===1&&n%100!==11?'дня':'дней')}
/* ступени: срок делится не больше чем на семь ступеней, все одной длины, стоит ровно на строке своего слова; слева от начала — до, справа — с начала */
function ax(d){return +d.slice(8)+' '+MON[+d.slice(5,7)-1]}
/* Z — видимая часть графика в днях от левого края (0 … 2N): два пальца — шире и уже, один — вбок, двойной тап — весь срок. Как в «Связях» */
var Z=null;
var CV=null;
function wide(t,fs){CV=CV||doc.createElement('canvas').getContext('2d');CV.font=fs+'px '+getComputedStyle(doc.body).fontFamily;return CV.measureText(t).width}
function chart(K){
  var el=$('obChart');if(!el) return;
  var W=el.clientWidth||318,ws=words(K.m),n=ws.length,all=n<=6,txt=all?ws:[ws[0],ws[n-1]],cut=function(w){return w.length>14?w.slice(0,13)+'…':w};
  var fs=W<290?14:16,GUT=Math.ceil(Math.max.apply(null,txt.map(function(w){return wide(cut(w),fs)})))+12,rh=all?30:Math.max(14,150/n),H=rh*n+8,PW=W-GUT,N=K.B.n,A=Z?Z.a:0,w=Z?Z.w:2*N,dx=PW/w;
  var nb=N<=7?N:N<=14?Math.round(N/2):Math.min(6,Math.max(4,Math.round(N/7)));if(Z) nb=Math.min(N,Math.max(nb,Math.round(N/Math.max(1,Math.round(w/12)))));
  var y=function(k){return 4+rh*(n-1-k)+rh/2},x=function(i){return GUT+(i-A)*dx},f=function(v){return v.toFixed(1)},g='',bw=PW*N/w/nb,L=K.pre.concat(K.cur);
  var n0=Math.max(GUT,x(N));if(n0<W) g+='<rect class="ob-now" x="'+f(n0)+'" y="0" width="'+f(Math.min(W,x(2*N))-n0)+'" height="'+H+'" rx="8"/>';
  ws.forEach(function(w,k){if(all||k===0||k===n-1) g+='<text'+(fs<16?' class="ob-sm"':'')+' x="0" y="'+f(y(k)+5.5)+'">'+esc(cut(w))+'</text><line x1="'+f(GUT)+'" x2="'+W+'" y1="'+f(y(k))+'" y2="'+f(y(k))+'"/>'});
  function steps(L,x0,cls){for(var i=0;i<nb;i++){var v=[],to=Math.floor((i+1)*N/nb),from=Math.floor(i*N/nb);for(var j=from;j<to;j++){var c=K.idx(L[j]);if(c!=null&&K.ser[c]!=null) v.push(lvl(K.m,K.ser[c]))}
    if(!v.length) continue;var k=Math.round(v.reduce(function(a,b){return a+b},0)/v.length),l=Math.max(GUT,x0+i*bw+1.5),r=Math.min(W,x0+(i+1)*bw-1.5);if(Z&&r-l<5) continue;
    g+='<rect class="'+cls+'" x="'+f(l)+'" y="'+f(y(k)-4)+'" width="'+f(Math.max(4,r-l))+'" height="8" rx="4"/>'}}
  steps(K.pre,x(0),'ob-b');steps(K.cur,x(N),'ob-a');
  var d0=Math.max(0,Math.floor(A+.01)),d1=Math.min(2*N-1,Math.ceil(A+w-.01)-1);
  el.innerHTML='<svg viewBox="0 0 '+W+' '+(H+26)+'" height="'+(H+26)+'" role="img" aria-label="'+esc(K.m.t+' до начала и с начала')+'">'+g+
    '<text class="ob-sm" x="'+f(GUT)+'" y="'+(H+20)+'">'+ax(L[d0])+'</text>'+(Z||PW<175?'':'<text class="ob-sm" x="'+f(x(N))+'" y="'+(H+20)+'" text-anchor="middle">'+ax(K.B.from)+'</text>')+'<text class="ob-sm" x="'+W+'" y="'+(H+20)+'" text-anchor="end">'+ax(L[d1])+'</text></svg>'+
    (Z?'<button type="button" class="ob-all" style="'+(GUT<76?'left:'+f(GUT+PW/2)+'px;transform:translateX(-50%)':'left:0')+'">Весь срок</button>':'');
  el._K=K;el._g={l:GUT,w:PW,W:W};if(!el._on){el._on=1;fingers(el)}
}
function fingers(el){
  var P={},S=null,moved=0,two=false,last=0,raf=0,L=function(){return Object.keys(P).map(function(k){return P[k]})};
  var draw=function(){if(!raf) raf=requestAnimationFrame(function(){raf=0;chart(el._K)})},full=function(){return 2*el._K.B.n},now=function(){return Z||{a:0,w:full()}};
  var at=function(cx){var r=el.getBoundingClientRect(),k=r.width/el._g.W;return (cx-r.left-el._g.l*k)/(el._g.w*k)};
  var set=function(a,w){var F=full();w=Math.max(Math.min(7,F),Math.min(F,w));a=Math.max(0,Math.min(F-w,a));Z=w>F-.01?null:{a:a,w:w};draw()};
  var take=function(){var z=now();S={a:z.a,w:z.w,P:L().map(function(p){return {x:p.x}})}};
  el.addEventListener('pointerdown',function(e){if(e.target.closest('.ob-all')) return;P[e.pointerId]={x:e.clientX,y:e.clientY};var c=L().length;if(c===1){moved=0;two=false}else two=true;if(e.pointerType==='mouse') try{el.setPointerCapture(e.pointerId)}catch(x){}take()});
  el.addEventListener('pointermove',function(e){var p=P[e.pointerId];if(!p||!S) return;moved+=Math.abs(e.clientX-p.x)+Math.abs(e.clientY-p.y);P[e.pointerId]={x:e.clientX,y:e.clientY};var Q=L();
    if(Q.length>1&&S.P.length>1){var c0=(S.P[0].x+S.P[1].x)/2,c=(Q[0].x+Q[1].x)/2,w=S.w*(Math.abs(S.P[0].x-S.P[1].x)||1)/(Math.abs(Q[0].x-Q[1].x)||1);w=Math.max(Math.min(7,full()),Math.min(full(),w));set(S.a+at(c0)*S.w-at(c)*w,w);e.preventDefault()}
    else if(Q.length===1&&Z) set(S.a-(at(e.clientX)-at(S.P[0].x))*S.w,S.w)},{passive:false});
  var up=function(e,off){if(!P[e.pointerId]) return;var one=L().length===1;delete P[e.pointerId];
    if(!off&&one&&!two&&moved<10){var t=Date.now();if(t-last<320){last=0;if(Z){Z=null;draw()}else set(at(e.clientX)*full()-full()/6,full()/3)}else last=t}
    if(L().length) take();else S=null};
  el.addEventListener('pointerup',function(e){up(e,false)});el.addEventListener('pointercancel',function(e){up(e,true)});
  el.addEventListener('click',function(e){if(e.target.closest('.ob-all')){Z=null;draw()}});
  /* на компьютере: щипок на тачпаде и прокрутка вбок */
  el.addEventListener('wheel',function(e){var z=now(),t=at(e.clientX);if(e.ctrlKey){e.preventDefault();var w=Math.max(Math.min(7,full()),Math.min(full(),z.w*Math.exp(e.deltaY*.01)));set(z.a+t*z.w-t*w,w)}
    else if(Z&&Math.abs(e.deltaX)>Math.abs(e.deltaY)){e.preventDefault();set(z.a+e.deltaX/el._g.w*z.w,z.w)}},{passive:false});
}

/* календарь листается пальцем вбок: сетка идёт за пальцем, месяц меняется после заметного сдвига */
var SW=null,SWT=0;
function swipe(host){
  if(host._sw) return;host._sw=1;
  host.addEventListener('pointerdown',function(e){var c=e.target.closest('.oc');SW=c&&e.isPrimary?{x:e.clientX,y:e.clientY,id:e.pointerId,g:c.querySelector('.hp-grid'),dx:0,on:false}:null});
  host.addEventListener('pointermove',function(e){if(!SW||e.pointerId!==SW.id) return;var dx=e.clientX-SW.x,dy=e.clientY-SW.y;if(!SW.on){if(Math.abs(dx)<10||Math.abs(dx)<Math.abs(dy)) return;SW.on=true;SW.g.classList.remove('oc-back')}SW.dx=dx;SW.g.style.transform='translateX('+dx.toFixed(0)+'px)'});
  var end=function(ok){if(!SW) return;var s=SW;SW=null;if(!s.on) return;SWT=Date.now();var d=s.dx<0?1:-1;
    if(ok&&Math.abs(s.dx)>50){month(d);var g=host.querySelector('.hp-grid');g.classList.add(d>0?'oc-r':'oc-l')}
    else{s.g.classList.add('oc-back');s.g.style.transform=''}};
  host.addEventListener('pointerup',function(){end(true)});host.addEventListener('pointercancel',function(){end(false)});host.addEventListener('pointerleave',function(){end(true)});
  host.addEventListener('click',function(e){if(Date.now()-SWT<350){e.stopPropagation();e.preventDefault()}},true);
}
function month(d){var c=new Date(+CM.slice(0,4),+CM.slice(5,7)-1+d,1);CM=iso(c).slice(0,7);var e=iso(new Date(c.getFullYear(),c.getMonth()+1,0)),n=today();CD=CM===n.slice(0,7)?n:e<n?e:CM+'-01';calendar()}

/* ── форма: те же строки, что в вопросе «Связей» ── */
var TERMS=[['7','Неделя'],['14','2 недели'],['m','Месяц'],['m3','3 месяца'],['c','До даты']];
function endOf(t,a,c){var A=a+'T00:00';return t==='m'?plus(addMonth(A).slice(0,10),-1):t==='m3'?plus(addMonth(addMonth(addMonth(A))).slice(0,10),-1):t==='c'?c:plus(a,+t-1)}
function autoName(f){var m=metric(f.mk)||f.fresh&&f.fresh.m,D=data(),x=(f.fids||[]).length===1&&D.marks().filter(function(q){return q.id===f.fids[0]})[0];if(!x&&f.fresh&&(f.fresh.tag||f.fresh.tap)&&f.fids.length===1) x={name:f.fresh.tag||f.fresh.tap.t};return m?(x?x.name+' и '+low(m.t):m.t):'Наблюдение'}
function draft(o){var D=data(),mk=o&&metric(o.mk)&&o.mk||((DB.metrics.filter(function(m){return scopes(D,m.k).length})[0]||{}).k),a,b,t='m';
  if(o){var B=bounds(o);a=B.from;b=B.to;t=(TERMS.filter(function(x){return x[0]!=='c'&&endOf(x[0],a)===b})[0]||['c'])[0]}else{a=today();b=endOf('m',a)}
  return {id:o&&o.id||null,t:o&&o.t||'',mk:mk,sk:o&&o.sk||(scopes(D,mk)[0]||{}).sk,fids:o?fidsOf(o).slice():[],scales:o?keysOf(o).slice(1):[],mode:o&&o.mode||'over',after:o&&o.after||(usual().slice(-1)[0]||{}).k,a:a,b:b,term:t}}
function pill(id,val,opts,label){return '<span class="sel"><b>'+esc(val)+'</b>'+CHEV+'<select id="'+id+'" aria-label="'+label+'">'+opts+'</select></span>'}
function datePill(id,v){return '<span class="sel ob-date"><b>'+(v===today()?'Сегодня':dl(v))+'</b>'+CHEV+'<input type="date" id="'+id+'" value="'+v+'"></span>'}
function opt(v,t,on){return '<option value="'+esc(v)+'"'+(on?' selected':'')+'>'+esc(t)+'</option>'}
function row(l,h){return '<div class="frow"><label>'+l+'</label>'+h+'</div>'}
var MORE=false;
function form(){
  var D=data(),S=scopes(D,F.mk).filter(function(s){return !isOb(s.sk)}),m=metric(F.mk),marks=D.marks(),G={tag:'Теги',time:'Занятия',tap:'Счётчики',meal:'Еда · Happy Meal'},ow=F.mode==='own';
  if(!S.length) S=usual().map(function(s){return {sk:s.k,name:s.t}});
  if(F.fresh&&F.fresh.tap) marks=marks.concat([{id:'p:'+F.fresh.tap.k,name:F.fresh.tap.t,group:'tap'}]);
  if(F.fresh&&F.fresh.tag&&!marks.some(function(x){return x.name===F.fresh.tag})) marks=marks.concat([{id:'t:'+F.fresh.tag,name:F.fresh.tag,group:'tag'}]);
  if(F.term!=='c') F.b=endOf(F.term,F.a);
  if(!S.some(function(s){return s.sk===F.sk})) F.sk=S[0].sk;
  F.scales=F.scales.filter(function(k){return k!==F.mk&&metric(k)});
  var n=diff(F.a,F.b)+1,ser=F.fresh&&F.fresh.m&&F.fresh.m.k===F.mk?[]:D.target(F.mk,F.sk),have=0;D.dates.forEach(function(d,i){if(d<F.a&&d>=plus(F.a,-n)&&ser[i]!=null) have++});
  var picked=F.scales.map(function(k){return metric(k).t}).concat(F.fids.map(function(id){return (marks.filter(function(x){return x.id===id})[0]||{name:id.slice(2)}).name}));
  var chip=function(a,v,t,on){return '<button type="button" class="chip'+(on?' on':'')+'" '+a+'="'+esc(v)+'" aria-pressed="'+on+'">'+esc(t)+'</button>'};
  var secs=usual(),pos=secs.filter(function(s){return s.k===F.after})[0]||secs[secs.length-1];
  var box=$('obsSheet'),top=box&&box.classList.contains('on')?box.querySelector('.impSheet').scrollTop:0;
  show(sheet(F.id?'Наблюдение':'Новое наблюдение'),
    '<div class="ob-head"><input id="obName" class="ob-name" type="text" maxlength="60" autocomplete="off" enterkeyhint="done" aria-label="Название" placeholder="'+esc(autoName(F))+'" value="'+esc(F.t)+'"><button type="button" class="ob-pen" data-ob-pen aria-label="Изменить название"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4.5L16.5 4a2.1 2.1 0 0 1 3 0l.5.5a2.1 2.1 0 0 1 0 3L8.5 19z"/></svg></button></div>'+
    '<div class="hp-seg ob-mode" role="group" aria-label="Где отмечать"><button type="button" data-ob-mode="over" class="'+(ow?'':'on')+'" aria-pressed="'+!ow+'">Поверх разделов</button><button type="button" data-ob-mode="own" class="'+(ow?'on':'')+'" aria-pressed="'+ow+'">Своим разделом</button></div>'+
    '<p class="ob-foot ob-why">'+(ow?'На главной до конца срока стоит свой раздел. Его отметки считаются отдельно.':'Отмечаешь как обычно. Отметка остаётся в разделе дня и считается в наблюдении.')+'</p>'+
    '<div class="card filters ob-rows">'+
      row('Шкала',pill('obMk',m.t,DB.metrics.concat(F.fresh&&F.fresh.m||[]).filter(function(x){return x.k===F.mk||scopes(D,x.k).length}).map(function(x){return opt(x.k,x.t,x.k===F.mk)}).join(''),'Шкала'))+
      '<div class="frow"><label>Ещё отмечаю</label><button type="button" class="sel ob-more" data-ob-more aria-expanded="'+MORE+'"><b>'+(picked.length?esc(picked.length>1?picked.length+' '+word(picked.length,['отметка','отметки','отметок']):picked[0]):'Ничего')+'</b>'+CHEV+'</button></div>'+
      (MORE?'<div class="ob-chips"><small>Шкалы</small><div>'+DB.metrics.filter(function(x){return x.k!==F.mk&&scopes(D,x.k).length}).map(function(x){return chip('data-ob-sc',x.k,x.t,F.scales.indexOf(x.k)>=0)}).join('')+'</div>'+
        Object.keys(G).map(function(g){var L=marks.filter(function(x){return x.group===g});return L.length?'<small>'+G[g]+'</small><div>'+L.map(function(x){return chip('data-ob-f',x.id,x.name,F.fids.indexOf(x.id)>=0)}).join('')+'</div>':''}).join('')+'</div>':'')+
      (ow?row('Стоит после',pill('obAfter',pos.t,secs.map(function(s){return opt(s.k,s.t,s===pos)}).join(''),'Стоит после')):
        S.length>1?row('Когда',pill('obSk',S.filter(function(s){return s.sk===F.sk})[0].name,S.map(function(s){return opt(s.sk,s.name,s.sk===F.sk)}).join(''),'Когда')):'')+
      row('Начало',datePill('obA',F.a))+
      row('Срок',pill('obTerm',TERMS.filter(function(t){return t[0]===F.term})[0][1],TERMS.map(function(t){return opt(t[0],t[1],t[0]===F.term)}).join(''),'Срок'))+
      (F.term==='c'?row('Конец',datePill('obB',F.b)):'')+'</div>'+
    '<p class="ob-foot">'+(n<1?'Конец раньше начала.':esc(cap(spanText(F.a,F.b)))+', '+dword(n)+'. '+(ow?'Записей до начала в новом разделе нет, сравнивать не с чем.':have?'Сравню с '+instr(n)+' до начала, '+(have===n?'записи есть за все.':'записи есть за '+have+'.'):'До начала записей нет: покажу, как идёт сама шкала.'))+'</p>'+
    (F.old?oldHTML(F.old):'')+'<button type="button" class="btn solid ob-wide" data-ob-save'+(n<1?' disabled':'')+'>'+(F.id?'Сохранить':'Начать')+'</button>'+
    (F.id?'<div class="ob-pair">'+(F.b>=today()&&F.a<=today()?'<button type="button" class="ob-txt" data-ob-end>Закончить сегодня</button>':'')+'<button type="button" class="ob-txt" data-ob-del="'+esc(F.id)+'">Удалить</button></div>':''));
  $('obsSheet').querySelector('.impSheet').scrollTop=top;
}
function cap(t){return t.charAt(0).toUpperCase()+t.slice(1)}
function instr(n){return n+'\u00a0'+(n%10===1&&n%100!==11?'днём':'днями')}
/* fresh — шкала и отметка, которых у человека ещё нет: видны в форме, в дневник попадают только по «Начать» */
function open(id,pre){
  var o=id?byId(id):null;if(id&&!o) return;if(!o&&!DB.metrics.length&&!(pre&&pre.fresh&&pre.fresh.m)){if(typeof toast==='function')toast('Сначала добавь шкалу в раздел дня');return}
  V=null;MORE=false;F=null;F=Object.assign(draft(o),pre||{});F.old=o;form();
}
function saveForm(){
  if(!F||F.b<F.a) return;if(typeof writeGuard==='function'&&writeGuard()) return;
  var o=rec(F),was=!!F.id,N=F.fresh;
  if(N&&N.m&&o.mk===N.m.k&&!DB.metrics.some(function(m){return m.k===o.mk})){DB.metrics.push(N.m);if(o.mode==='over'){var fs=DB.sections.filter(function(s){return s.k===o.sk})[0];if(fs) fs.scales=(fs.scales||[]).concat([o.mk])}}
  if(N&&N.tag&&o.fids.indexOf('t:'+N.tag)>=0&&DB.tags.indexOf(N.tag)<0) DB.tags.push(N.tag);
  if(N&&N.tap&&o.fids.indexOf('p:'+N.tap.k)>=0&&!DB.taps.some(function(c){return c.k===N.tap.k})) DB.taps.push({k:N.tap.k,t:N.tap.t,step:N.tap.step||1});
  F.fresh=null;
  if(was) DB.observations=DB.observations.map(function(x){return x.id===o.id?Object.assign({},x,o,{seen:0}):x});else DB.observations=(DB.observations||[]).concat([o]);
  sync();save();after();
  var K=st(o)==='soon'?null:look(o);if(K&&K.after.n){view(o.id);return}
  close();toast(st(o)==='soon'?'Начнётся '+dl(bounds(o).from):was?'Наблюдение сохранено':'Наблюдение началось');
}
function toggle(L,v){var i=L.indexOf(v);if(i<0) L.push(v);else L.splice(i,1)}
function zone(){try{return Intl.DateTimeFormat().resolvedOptions().timeZone||''}catch(e){return ''}}
function rec(f){return {id:f.id||'o'+Date.now().toString(36),tz:zone(),t:f.t||autoName(f),mk:f.mk,sk:f.sk,fids:f.fids||[],scales:f.scales||[],mode:f.mode||'over',after:f.after,a:f.a+'T00:00',b:plus(f.b,1)+'T00:00'}}
function remove(id){
  var all=DB.observations||[],i=all.findIndex(function(o){return o.id===id});if(i<0) return;var o=all[i];close();
  delUndo('Наблюдение удалено. Записи дней остались',function(){DB.observations=(DB.observations||[]).filter(function(x){return x.id!==id});sync()},function(){var L=(DB.observations||[]).slice();L.splice(Math.min(i,L.length),0,o);DB.observations=L;sync()},after);
}
function after(){DC=null;try{sync();if(typeof renderDay==='function')renderDay();if(typeof renderSections==='function')renderSections()}catch(e){console.warn(e)}paint();try{if(typeof renderLinks==='function')renderLinks()}catch(e){}}
doc.addEventListener('click',function(e){
  var t=e.target.closest&&e.target.closest('[data-ob-view],[data-ob-new],[data-ob-edit],[data-ob-save],[data-ob-del],[data-ob-end],[data-ob-links],[data-ob-scale],[data-ob-pen],[data-ob-mark],[data-ob-mode],[data-ob-more],[data-ob-sc],[data-ob-f],[data-oc-day],[data-oc-m],[data-oc-all]');if(!t) return;var d=t.dataset;
  if('obPen' in d){var n=$('obName');if(!n.value)n.value=F.t=n.placeholder;n.focus();n.select();return}
  if(d.obMark){mark(d.obMark);return}
  if(d.obMode){F.mode=d.obMode;form();return}if('obMore' in d){MORE=!MORE;form();return}if(d.obSc){toggle(F.scales,d.obSc);form();return}if(d.obF){toggle(F.fids,d.obF);form();return}
  if(d.ocDay){CD=d.ocDay;calendar();return}if(d.ocM){month(+d.ocM);return}
  if('ocAll' in d){DayMeasurements.show(0);JR_PER='today';JR_DAY=CD;renderTrends();return}
  if(d.obView) view(d.obView);else if('obNew' in d) open(null);else if(d.obEdit) open(d.obEdit);else if('obSave' in d) saveForm();
  else if(d.obDel) remove(d.obDel);else if('obEnd' in d){F.term='c';F.b=today();saveForm()}
  else if(d.obScale) view(V.id,d.obScale);
  else if(d.obLinks){var o=list(DB).filter(function(x){return x.id===d.obLinks})[0],v=V;close();if(typeof go==='function')go('links');LK.open({view:'scale',mk:v.mk,sk:v.sk});LK.period('obs:'+o.id)}
});
doc.addEventListener('change',function(e){
  var i=e.target.id,v=e.target.value;
  if(i==='obScope'&&V){view(V.id,V.mk,v);return}
  if(!F||!/^ob(Mk|Sk|After|A|B|Term)$/.test(i)||!v) return;
  if(i==='obMk') F.mk=v;if(i==='obSk') F.sk=v;if(i==='obAfter') F.after=v;if(i==='obA') F.a=v;if(i==='obB') F.b=v;if(i==='obTerm') F.term=v;form();
});
doc.addEventListener('input',function(e){if(e.target.id==='obName'&&F) F.t=e.target.value.trim()});
doc.addEventListener('keydown',function(e){if(e.target.id==='obName'&&e.key==='Enter'){e.preventDefault();e.target.blur()}});
/* тег переименован в настройках — и в наблюдении он зовётся по-новому */
function renameTag(a,b){(DB.observations||[]).forEach(function(o){if(o&&Array.isArray(o.fids)) o.fids=o.fids.map(function(f){return f==='t:'+a?'t:'+b:f})})}
Object.assign(API,{renameTag:renameTag,arrange:arrange,hides:hides,echo:echo,isOwn:isOb,keysOf:keysOf,calendar:calendar,calTo:function(d){CD=d||today();CM=CD.slice(0,7)},openTab:openTab,setTab:setTab,mark:mark,opened:opened,scope:scope,addTag:addTag,where:where,also:also,own:own,ring:ring,home:paintHome,byId:byId,sync:sync,fidsOf:fidsOf,paint:paint,open:open,view:view,close:close,look:look,shift:shift,rec:rec,draft:draft,endOf:endOf,spanText:spanText,bounds:bounds,dl:dl,plus:plus,st:st,stateLine:stateLine,scopes:scopes,links:data,dword:dword,dword2:dword2,low:low,diff:diff,
  put:function(o){DB.observations=(DB.observations||[]).concat([o]);sync();save();after();return o},
  set:function(id,p){DB.observations=(DB.observations||[]).map(function(o){return o.id===id?Object.assign({},o,p):o});sync();save();after()},
  drop:function(id){DB.observations=(DB.observations||[]).filter(function(o){return o.id!==id});sync();save();after()},db:function(){return DB}});
if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',function(){setTimeout(paint,0)});else setTimeout(paint,0);
})(typeof globalThis!=='undefined'?globalThis:this);
