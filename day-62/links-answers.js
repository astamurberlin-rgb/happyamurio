/* Amurio Day · «Связи»: ответы. Без экрана.
   Один слой для экрана «Связи» и для бота: списки, страница пары, «Статистика» и реплики бота собираются здесь,
   поэтому экран и бот говорят одно и то же. Расчёт и фразы — links-core.js, ряды из записей — links-data.js.
   env — то, что отдаёт DayLinksData.make(...), и словарь слов о лечении:
     {N, dates[], today, rec[], metrics[], scopes(mk), features(sk), target(mk,sk), whenLong(sk), isMed(name)}
   Период: {kind:'all'} | {kind:'last',n:30} | {kind:'dates',from:'ГГГГ-ММ-ДД',to:'ГГГГ-ММ-ДД'}. */
(function(root){
'use strict';
var C=(typeof module==='object'&&module.exports)?require('./links-core.js'):root.DayLinksCore;
var TEXT={
  /* строка под выводом (Астамур, 17.12.2026): что записи не показывают причину, бот объясняет, только когда спросили (how, howBot, «почему») */
  warn:'Это видно в твоих записях.',
  med:'По записям нельзя судить о лекарстве или лечении. Менять приём можно только с врачом.',
  /* период короче месяца: по дням сравнить не с чем, видна только шкала (Астамур, 17.12.2026) */
  shortSpan:'Для сравнения по дням нужен период от месяца.',
  empty:'Для сравнения записей за этот период мало: нужно не меньше 14 дней с оценкой и 5 дней с отметкой. Возьми период длиннее.',
  flatScale:'В дни с отметкой и в соседние дни шкала примерно одинаковая.',
  flatMark:'В дни с отметкой и в соседние дни эти шкалы примерно одинаковые.',
  few:'Для сравнения по дням нужно не меньше 14 дней с оценкой и 5 дней с отметкой.',
  open:'Открыть «Связи»',
  /* карточка «Как читать «Связи»» на экране */
  how:['В «Связях» два факта, и ни один не назван причиной.',
    '«По периодам»: когда отметка появилась, стала чаще или пропала и как в это время шла шкала.',
    '«По дням»: отличаются ли дни с отметкой от соседних дней без неё. Сравнение появляется, когда есть не меньше 14 дней с оценкой и 5 дней с отметкой. Счётчик, который стоит почти каждый день, сравнивается по числу: дни, когда он стоял больше обычного, и остальные.',
    '«Чуть выше» и «чуть ниже» — разница меньше половины шага шкалы. Эти границы и порог в 14 дней выбраны в Amurio, это не научная норма.',
    'Записи не показывают причину: она может быть в чём-то третьем. Что с этим делать, решаешь ты.',
    'По записям нельзя судить о лекарстве или лечении. Менять приём можно только с врачом.'],
  /* то же коротко, ответ бота */
  howBot:'В «Связях» два факта. По периодам: когда отметка появилась, стала чаще или пропала и как в это время шла шкала. По дням: отличаются ли дни с отметкой от соседних дней без неё, для этого нужно не меньше 14 дней с оценкой. Записи не показывают причину.',
  /* отказ в оценке и совете: не голое «не даю» (слово Астамура 16.12.2026), а его же текст 17.12.2026 («очень суховато звучит», дал свой),
     переведённый на «ты»: решать за человека бот не может, а собрать и сопоставить данные для специалиста — может. Рядом со словами
     о специалисте или враче под ответом кнопка exportBtn, она открывает окно «Скачать данные» из профиля. Что ещё бот может показать,
     говорят кнопки */
  whyNoJudge:'Я не могу решать за тебя, хорошо это или плохо.',
  whyNoAdvice:'Я не могу решать за тебя и давать советы.',
  /* «стоит ли мне бросить зарядку», а справки в базе знаний нет (Астамур, «Да» 22.12.2026). Та же строка у бота: words.js, advise.noInfo */
  noInfo:'Справки об этом у меня нет.',
  pro:'Если нужна консультация специалиста, могу помочь собрать и сопоставить данные: их можно скачать и показать ему.',
  exportBtn:'Скачать данные',
  norm:'Нормы я не знаю: я не врач и сравниваю только твои дни между собой.',
  medNo:'Про лекарства и лечение не подскажу: я не врач. По записям об этом судить нельзя. Менять приём можно только с врачом. Могу помочь выгрузить записи, чтобы показать их врачу.',
  medCard:'Менять приём можно только с врачом. Могу помочь выгрузить записи, чтобы показать их врачу.',   // под справкой базы «лекарства резко не бросают»
  helps:'Что помогает, а что мешает, сказать не могу: чужая оценка подходит не всем и не всегда. Могу показать, что совпадало с твоими шкалами. Какую взять?',
  which:'О какой шкале рассказать?',
  /* сравнивать нечего: ответ бота */
  /* 19.2 (Астамур, 17.12.2026): шкал нет — дальше одной строкой, какие отметки есть */
  noScales:'Шкал пока нет, сравнить не с чем.',
  noRecords:'Записей пока нет. Отмечай шкалы и отметки несколько дней, и я покажу, что с чем совпадало.',
  /* то же на экране «Связи»: вместо списков и фильтров одна строка */
  screenNoRecords:'Записей пока нет. Отмечай шкалы и отметки несколько дней, и здесь будет видно, что с чем совпадало.',
  screenNoScales:'Шкал в твоих разделах пока нет, сравнивать нечего. Добавь шкалы к разделам в настройках.',
  /* шкалы и записи есть, а отметок нет совсем (ни тегов, ни занятий, ни счётчиков): сравнивать шкалы не с чем. Ответ бота и карточка на экране */
  noMarks:'Отметок пока нет, сравнивать шкалы не с чем. Добавь теги или счётчики в настройках, и я покажу, что с чем совпадало.',
  screenNoMarks:'Отметок пока нет, сравнивать шкалы не с чем. Добавь теги или счётчики в настройках.',
  /* в вопросе несколько шкал или отметок, или названо то, чего у человека нет: ответ бота */
  whichMark:'О какой отметке рассказать?',
  onlyPairScales:'Шкалу со шкалой не сравниваю, только отметку со шкалой.',
  onlyPairMarks:'Отметку с отметкой не сравниваю, только отметку со шкалой. Что ещё стояло в те же дни, могу перечислить.',
  /* 19.1 и 19.5 (Астамур, 17.12.2026): прямо, чего нет и почему сравнить не с чем */
  unknown:'Не нашёл %s ни среди шкал, ни среди отметок, поэтому сравнить не с чем.',
  unknownFreq:'Не нашёл %s среди твоих отметок.',
  unknownCooc:'Не нашёл %s среди твоих отметок, поэтому не знаю, что было в те дни.',
  haveScales:'Есть %s.',
  unknownScale:'Могу показать, что совпадало со шкалой %s.',
  unknownMark:'Могу показать отметку %s с другой шкалой. Какую взять?',
  unknownNear:'Шкалы %s нет. Есть %s.',
  /* вопрос про один день: «почему сегодня…» */
  oneDay:'По одному дню совпадения не посчитать: сравниваю много дней.',
  /* «как часто надо тренироваться» (Астамур, «Да» 22.12.2026): сначала справка базы знаний (q.fact, её находит бот), нет её — noInfo,
     следом записи. noShould остаётся у отметок о лекарстве и лечении */
  inRecords:'Вот что в записях.',
  noShould:'Сколько нужно, не подскажу: готовый совет подходит не всем и не всегда. Вот что в записях.',
  /* «помогает ли мне тренировка», «что помогает от тревожности»: оценки нет, записи есть */
  noHelps:'Помогает или мешает, сказать не могу: чужая оценка подходит не всем и не всегда. Вот что в записях.',
  /* в вопросе назван период, которого разбор не понял («за выходные», «в последние дни»): говорим это, а не молча отвечаем за всё время */
  periodMiss:'Период не разобрал, показываю за всё время. Можно так: «за месяц», «в октябре», «с 1 по 15 октября».',
  /* «с начала лечения» (Астамур, 19.12.2026): даты начала нет в записях — ответ за всё время, первой строкой откуда счёт */
  treatStart:'Считаю с первой записи. Если лечение началось позже, назови дату, например «с 1 сентября».',
  /* «с начала лечения» (Астамур, 19.12.2026): начало — первый день, когда отмечено лекарство */
  treatFrom:'Считаю с %d: в этот день впервые отмечено «%t».',
  /* «за наблюдение» (Астамур, 19.12.2026): период — наблюдение из «Связей» */
  obsFrom:'Считаю за %t: %s.',
  obsNone:'Наблюдения пока нет, показываю за всё время. Завести его можно в «Связях»: «Новое наблюдение».',
  obsSoon:'%t начнётся %d, записей за него ещё нет. Показываю за всё время.',
  /* понята только часть периода («с сентября до ноября»): ответ сам называет дни, которые взяты */
  periodPart:'Период разобрал не полностью.',
  /* сразу после ответа назван только период, и он не понят («а за выходные»); и первая строка уточнения, когда ответ остаётся
     за период разговора, а не за всё время («а тревожность за выходные» после ответа за месяц) */
  periodAsk:'Период не разобрал. Можно так: «за месяц», «в октябре», «с 1 по 15 октября».',
  /* «стоит ли мне бросить кофе»: справки в базе знаний не нашлось (перед этой строкой идут noInfo и pro); записи показываем по кнопке или по слову «да».
     Строка — вопрос: перед ней стоит предложение выгрузки, и «да» должно относиться к записям, а не к ней */
  adviseMark:'Показать, что в записях совпадало с отметкой %s?',
  adviseScale:'Показать, что в записях совпадало со шкалой %s?',
  /* «как часто»: за последние 7 дней отметки не было */
  noDay:'ни одного дня',
  /* «покажи дни» не о паре */
  daysForMark:'Дни показываю для одной отметки. Какую взять?',
  daysForScale:'Дни показываю для одной шкалы. Какую взять?',
  daysName:'Дни показываю для одной отметки и одной шкалы: назови их.',
  detail:'Что показать?',
  /* «Скачать таблицу» внизу «Статистики» (просьба Астамура 16.12.2026): кнопка и строка под ней */
  tableBtn:'Скачать таблицу',
  tableNote:'Вся статистика за этот период: все шкалы и отметки. Таблица для Excel и Numbers.'
};
var DAYW=['день','дня','дней'],PERW=['период','периода','периодов'];
/* ответ бота должен помещаться на экран телефона: рассказ по периодам длиннее STORY знаков (и рассказ об отметке длиннее HEAD)
   бот заменяет итогом, целиком он остаётся на экране «Связи» и по кнопке «По периодам»; в перечислениях не больше LIST названий */
var BOT={STORY:360,HEAD:220,LIST:3};
function plural(n,f){var a=n%10,b=n%100;return f[(a===1&&b!==11)?0:(a>=2&&a<=4&&(b<10||b>=20))?1:2]}
function cap(t){return t.charAt(0).toUpperCase()+t.slice(1)}
function low(t){return t.charAt(0).toLowerCase()+t.slice(1)}
function qn(t){return '«'+t+'»'}
function addDays(iso,n){var d=new Date(Date.UTC(+iso.slice(0,4),iso.slice(5,7)-1,+iso.slice(8))+n*864e5);return d.toISOString().slice(0,10)}
function num(v,d){return v==null?'—':(Math.round(v*Math.pow(10,d))/Math.pow(10,d)).toFixed(d).replace('.',',').replace('-','−')}
function signed(v,d){var s=num(v,d);return v>0&&!/^0,0*$/.test(s)?'+'+s:s}
function prob(p,l){return p<.001?l+' < 0,001':l+' = '+String(Math.round(p*1000)/1000).replace('.',',')}

function make(env){
  var K=C.K,cache={},devs={};
  function metric(mk){return env.metrics.filter(function(m){return m.k===mk})[0]}
  function scope(mk,sk){return env.scopes(mk).filter(function(s){return s.sk===sk})[0]}
  function feat(fid,sk){return env.features(sk).filter(function(f){return f.id===fid})[0]}
  /* счётчик нажатий сравнивается по числу (Астамур, 22.12.2026): дни, когда нажатий больше обычного (середина по записям периода),
     против остальных. Обычно ни разу — тогда это те же дни с отметкой и без неё, и слова прежние. Дней «больше обычного» почти нет,
     а дней без отметки хватает — тоже прежнее сравнение: по нему хотя бы есть что сказать.
     Возвращает отметку в том виде, в котором её считают и называют за период: kind 'num' — ряд raw числом, marked — прежний ряд «была или нет» */
  function shape(f,sp){
    if(!f||!f.num||sp.empty) return f;
    var c=f.shapes||(f.shapes={});
    if(c[sp.key]) return c[sp.key];
    var v=[],o={},k;
    for(var i=sp.a;i<=sp.b;i++) if(f.num[i]!=null) v.push(f.num[i]);
    var usual=C.medianUpper(v),more=v.filter(function(x){return x>usual}).length,none=v.filter(function(x){return !x}).length;
    if(!usual||(more<K.MIN_GROUP&&none>=K.MIN_GROUP)) return c[sp.key]=f;
    for(k in f) o[k]=f[k];
    o.kind='num';o.raw=f.num;o.marked=f.raw;o.usual=usual;
    return c[sp.key]=o;
  }
  function featIn(fid,sk,sp){return shape(feat(fid,sk),sp)}
  /* строки о самой отметке (шапка списка, «как часто») читают её ряд за весь день */
  function own(fid){return feat(fid,'day')}
  /* у человека нет ни одной отметки: ни тега, ни занятия, ни счётчика */
  function noMarks(){return !env.features('day').length}
  function dev(mk,sk){var k=mk+'|'+sk;return devs[k]||(devs[k]=C.deviations(env.target(mk,sk)))}
  /* раздел не назван: единственный раздел шкалы, а если их несколько — «в среднем за день» */
  function defSk(mk){var s=env.scopes(mk);return s[s.length-1].sk}
  /* строка про врача: в названии отметки слово о лекарстве или лечении (словарь бота) */
  function medLine(name){return env.isMed&&env.isMed(name)?TEXT.med:null}
  function medAny(list){return list.some(function(n){return !!medLine(n)})?TEXT.med:null}
  function dt(i){return C.dateText(env.dates[i],env.today)}
  function rangeText(a,b){var A=env.dates[a],B=env.dates[b];
    if(A===B) return dt(a);
    if(A.slice(0,4)!==B.slice(0,4)) return C.dateText(A,'')+' – '+C.dateText(B,'');   /* концы в разных годах: год у обеих дат */
    return A.slice(0,7)===B.slice(0,7)?(+A.slice(8))+'–'+dt(b):C.dateText(A,A)+' – '+dt(b)}   /* один год: год, если он не текущий, один раз в конце */

  /* период → дни дневника внутри него, подпись и ключ для кэша */
  function span(period){
    var N=env.N,from,to,a=0,b=N-1,i;
    if(period.kind==='last'){to=env.today;from=addDays(env.today,-(period.n-1))}
    else if(period.kind==='dates'){from=period.from;to=period.to}
    if(from){a=N;b=-1;for(i=0;i<N;i++) if(env.dates[i]>=from){a=i;break}
      for(i=N-1;i>=0;i--) if(env.dates[i]<=to){b=i;break}}
    var len=period.kind==='last'?period.n:period.kind==='dates'?Math.round((Date.parse(period.to)-Date.parse(period.from))/864e5)+1:Infinity;
    return {a:a,b:b,empty:!N||a>b,short:len<28,label:C.periodLabel(period,env.today),key:period.kind+'|'+(period.n||'')+'|'+(from||'')+'|'+(to||'')};
  }
  /* все пары периода: шкала в разделе × отметка; одна поправка на все сравнения */
  function family(period){
    var sp=span(period);
    if(cache[sp.key]) return cache[sp.key];
    var rows=[],map={};
    if(!sp.empty) env.metrics.forEach(function(m){
      env.scopes(m.k).forEach(function(sc){
        var y=env.target(m.k,sc.sk),d=dev(m.k,sc.sk),step=C.stepOf(m);
        env.features(sc.sk).forEach(function(f0){
          var f=shape(f0,sp),r=C.compare(f.kind,f.lag?C.shift1(f.raw):f.raw,y,d,sp.a,sp.b,step,f.usual);
          r.fid=f.id;r.mk=m.k;r.sk=sc.sk;r.kind=f.kind;r.lag=!!f.lag;r.name=f.name;
          rows.push(r);map[f.id+'|'+m.k+'|'+sc.sk]=r;
        });
      });
    });
    C.adjust(rows);
    return cache[sp.key]={sp:sp,rows:rows,map:map,tested:rows.filter(function(r){return !r.skip}).length};
  }
  function row(fid,mk,sk,period){return family(period).map[fid+'|'+mk+'|'+sk]}
  function daysOf(r,m,sk){return C.byDaysText(r,m,r.kind,r.lag,sk==='wake')}
  /* нажатия счётчика считаются до оценки раздела: «До утренней оценки отметка стояла…» (Астамур, 17.12.2026) */
  function beforeOf(f,sk){if(f.group!=='tap'||sk==='day') return null;var w=env.whenLong(sk);return sk==='wake'?'До утренней оценки':'До оценки'+(w?' '+w:'')}
  function sizeWord(r){return (Math.abs(r.delta)<K.HALF?'чуть ':'')+(r.delta>0?'выше':'ниже')}
  /* столбики «По дням»: сначала большая разница, в любую сторону; что уходит за край при прокрутке, то меньше */
  function bySize(list){return list.map(function(r,i){return [r,i]}).sort(function(x,y){
    return Math.abs(y[0].delta)-Math.abs(x[0].delta)||x[1]-y[1]}).map(function(x){return x[0]})}
  function tog(r,period){var sp=span(period),m=metric(r.mk),f=featIn(r.fid,r.sk,sp);
    var t=C.together(f.kind,f.raw,env.target(r.mk,r.sk),f.lag,sp.a,sp.b,C.stepOf(m));return t&&Math.abs(t.delta)>=K.HALF?t:null}
  /* блок «По периодам» пуст: разницы нет, оценок мало или сравнивать нечего */
  function perNote(rows,period,one){
    var sp=span(period),two=0,cmp=0;
    rows.forEach(function(r){var m=metric(r.mk),f=featIn(r.fid,r.sk,sp);
      if(C.markPeriods(f.kind,f.raw,sp.a,sp.b).length>=2) two++;
      if(C.together(f.kind,f.raw,env.target(r.mk,r.sk),f.lag,sp.a,sp.b,C.stepOf(m))) cmp++});
    if(cmp) return 'Заметной разницы нет.';
    if(two) return 'Для сравнения нужно не меньше 14 оценок в каждом периоде.';
    if(!one) return 'Сравнить нечего: отметки и время занятий за это время заметно не менялись.';
    return one!=='cnt'?'Сравнить нечего: частота отметки за это время заметно не менялась.'
                      :'Сравнить нечего: время занятия за это время заметно не менялось.';
  }
  function count(raw,a,b){var on=0,kn=0;for(var i=Math.max(0,a);i<=b;i++) if(raw[i]!=null){kn++;if(raw[i]===true)on++}return [on,kn]}

  /* ── страница пары ── */
  function chartOf(m,kind,st,L,sp,y,raw){
    var top=Math.max.apply(null,st.periods.map(function(P){return kind==='tag'?1:P.mu}))||1;
    /* полосы — те же периоды, что в рассказе; заливка тем плотнее, чем чаще отметка или больше времени */
    var bands=st.periods.map(function(P){var sh=kind==='tag'?P.share:P.mu/top;return {a:P.a,b:P.b,word:P.word,none:!!P.none,share:sh,fill:.04+.2*sh}});
    /* ступени — уровни шкалы из её хода внутри каждого периода, на днях отметки */
    var steps=[];
    st.courses.forEach(function(c,i){var rs=c.runs||[],ks=rs.map(function(r){return r.k}),hi=Math.max.apply(null,ks),lo=Math.min.apply(null,ks),seen={};
      rs.forEach(function(r,j){
        /* подпись всегда у первой и последней ступени периода и у самого высокого и самого низкого слова, каждое слово один раз */
        var must=(!j||j===rs.length-1||r.k===hi||r.k===lo)&&!(seen[r.k]&&j&&j<rs.length-1);seen[r.k]=1;
        var a=Math.max(st.periods[i].a,r.a-L),b=Math.min(st.periods[i].b,r.b-L),prev=steps[steps.length-1];
        /* первая ступень периода продолжает уровень, на котором закончился прошлый период (между ними не больше двух недель без оценок):
           слово уже подписано там, второй раз рядом его не ставим */
        var cont=!j&&!!prev&&prev.k===r.k&&a-prev.b<=K.W;
        if(a<=b) steps.push({a:a,b:b,k:r.k,value:C.wordValue(m,r.k),word:C.wordAt(m,r.k),label:must&&!cont})})});
    var chips=[];
    bands.map(function(x,i){return [x,i]}).sort(function(x,y){return y[0].share-x[0].share||x[1]-y[1]}).forEach(function(x){if(chips.indexOf(x[0].word)<0) chips.push(x[0].word)});
    /* края шкалы со словами для подписей оси; y — оценки по дням, raw — отметка по дням (ряды всего дневника), lag — на сколько дней оценка позже отметки */
    var lo=C.isStep(m)?m.lo:K.SMIN,hi=C.isStep(m)?m.hi:K.SMAX;
    return {a:sp.a,b:sp.b,kind:kind,lag:L,bands:bands,steps:steps,chips:chips,
      axis:{lo:lo,hi:hi,loWord:C.wordAt(m,C.wordIndex(m,lo)),hiWord:C.wordAt(m,C.wordIndex(m,hi))},y:y,raw:raw};
  }
  function pair(fid,mk,sk,period){
    var sp=span(period),m=metric(mk),sc=m&&scope(mk,sk),f=featIn(fid,sk,sp);
    if(!m||!sc||!f) return null;
    var o={title:qn(f.name)+' и '+qn(m.t),when:sc.when,label:sp.label,none:null,total:null,lines:[],days:null,warn:null,med:null,row:null,
      kind:f.kind,lagDays:f.lag?1:0,periods:[],history:[],chart:null};
    if(sp.empty){o.none=C.noneText(f.kind,false,sp.label);return o}
    /* today — последний день периода: год у даты не повторяется, если период его уже назвал («Отметка была один раз: 1 декабря»).
       before — нажатия до оценки раздела: число дней первой строкой (Астамур, 17.12.2026) */
    var st=C.pairStory({m:m,y:env.target(mk,sk),kind:f.kind,raw:f.raw,lag:f.lag,a:sp.a,b:sp.b,dates:env.dates,today:env.dates[sp.b],label:sp.label,before:beforeOf(f,sk)});
    o.none=st.none;o.total=st.total;o.lines=st.lines;o.periods=st.periods;
    if(st.none) return o;
    o.row=row(fid,mk,sk,period);o.days=daysOf(o.row,m,sk);o.warn=TEXT.warn;o.med=medLine(f.name);
    /* строка «По дням» карточки «В общем»: фраза с числами сравнения в скобках и оговорка одной строкой */
    o.days.line=sp.short?TEXT.shortSpan:'По дням: '+low(o.days.text)+(o.days.note?' '+o.days.note:'');
    /* rate — подпись периода на экране: та же частота, что в тексте («2–3 дня в неделю»), а не ступень кнопки (Астамур, 22.12.2026);
       short — текст под ней без частоты, чтобы она не стояла два раза; text — полный, для бота */
    o.history=st.periods.map(function(P,i){return {a:P.a,b:P.b,dates:rangeText(P.a,P.b),word:P.word,text:C.markFacts(f.kind,P)+'. '+st.courses[i].line,
      rate:f.kind==='tag'||P.none?phaseRate(P)||low(C.markFacts('tag',P)):'в среднем '+P.word+' в день',
      short:(f.kind==='tag'&&!P.none&&P.on>1&&phaseRate(P)?C.days(P.on)+' из '+P.known+' с записями. ':'')+st.courses[i].line}});
    o.chart=chartOf(m,f.kind,st,o.lagDays,sp,env.target(mk,sk),f.raw);
    return o;
  }
  /* ── список по шкале: «Что совпадало» ── */
  function byScale(mk,sk,period){
    var m=metric(mk),sc=m&&scope(mk,sk);
    if(!m||!sc) return null;
    var F=family(period),sp=F.sp,y=env.target(mk,sk);
    var o={title:'Что совпадало со шкалой '+qn(m.t)+' '+sc.when,label:sp.label,head:null,none:false,course:null,bars:[],periods:[],flat:[],few:[],tested:false,tg:0,
      perLead:'Шкала была выше в периоды, когда',perNote:null,dayNote:null,empty:null,warn:TEXT.warn,med:null,flatNote:TEXT.flatScale,fewNote:TEXT.few};
    if(sp.empty){o.head=cap(sp.label)+' записей нет.';o.none=true;return o}
    var c=C.course(m,y,sp.a,sp.b,env.dates,env.today);
    o.head=c.text?cap(sp.label)+' шкала '+c.text+'.'+(c.plateau?' '+c.plateau:''):'Оценок '+sp.label+' почти нет.';
    o.course=c;
    var rows=F.rows.filter(function(r){return r.mk===mk&&r.sk===sk});
    var day=bySize(rows.filter(function(r){return !r.skip&&r.sig}));
    o.tested=rows.some(function(r){return !r.skip});
    /* столбик: id — для выбора, label — строки подписи, title — заголовок текста под рядом, aria — подпись для чтения вслух, open — пара по кнопке «Подробнее» */
    o.bars=day.map(function(r){var t=daysOf(r,m,sk);return {id:r.fid,fid:r.fid,name:r.name,kind:r.kind,usual:r.usual,lag:r.lag,delta:r.delta,size:C.sizePos(r.delta),word:sizeWord(r),
      label:[r.name],title:r.name,aria:r.name+': шкала '+sizeWord(r),text:t.text,meta:t.meta,note:t.note,few:small(r)?fewDays(r):'',open:{fid:r.fid,mk:mk,sk:sk}}});
    var inDay={};day.forEach(function(r){inDay[r.fid]=1});
    var tg=rows.map(function(r,i){return {r:r,i:i,t:tog(r,period)}}).filter(function(x){return x.t});
    /* названия «По периодам»: сначала те, что есть в «По дням», дальше как в настройках человека */
    tg.sort(function(x,y){return (inDay[x.r.fid]?0:1)-(inDay[y.r.fid]?0:1)||x.i-y.i});
    o.tg=tg.length;
    [['up','tag','чаще стояли'],['down','tag','реже стояли'],['up','cnt','больше времени занимали'],['down','cnt','меньше времени занимали']].forEach(function(g){
      var items=tg.filter(function(x){return (x.t.delta>0)===(g[0]==='up')&&(x.r.kind==='cnt'?'cnt':'tag')===g[1]}).map(function(x){return {fid:x.r.fid,name:x.r.name,open:{fid:x.r.fid,mk:mk,sk:sk}}});
      if(items.length) o.periods.push({dir:g[0],kind:g[1],label:g[2],items:items});
    });
    var shown={};day.forEach(function(r){shown[r.fid]=1});tg.forEach(function(x){shown[x.r.fid]=1});
    rows.forEach(function(r){if(shown[r.fid])return;(r.skip?o.few:o.flat).push({fid:r.fid,name:r.name})});
    o.perNote=o.periods.length?null:perNote(rows,period,false);
    o.dayNote=o.bars.length?null:(o.tested?'Заметной разницы ни с одной отметкой нет.':'Для сравнения пока мало дней.');
    /* вместо обоих блоков одна строка: отметок нет совсем или записей за период мало */
    /* период короче месяца: экран показывает только ход шкалы и эту строку (Астамур, 17.12.2026) */
    o.empty=!rows.length?TEXT.screenNoMarks:sp.short?TEXT.shortSpan:(!o.bars.length&&!o.periods.length&&!o.tested?TEXT.empty:null);
    /* строка про врача: среди названных отметок есть отметка о лекарстве или лечении */
    var nm=o.bars.map(function(x){return x.name});o.periods.forEach(function(g){g.items.forEach(function(x){nm.push(x.name)})});
    o.med=medAny(nm);
    return o;
  }
  /* ── список по отметке: «С чем совпадало» ── */
  function noMark(f,ps){return !ps.length||(f.kind!=='cnt'&&ps.every(function(p){return p.none}))}
  function markLine(f,sp){
    var ps=C.markPeriods(f.kind,f.raw,sp.a,sp.b);
    if(noMark(f,ps)) return C.noneText(f.kind,ps.length>0,sp.label);
    var act=ps.filter(function(p){return !p.none}),total='';
    if(f.kind==='tag'&&act.length>=2){var on=0,kn=0;ps.forEach(function(p){on+=p.on;kn+=p.known});total=cap(sp.label)+' отметка стояла '+C.days(on)+' из '+kn+' с записями. '}
    return total+ps.map(function(_,i){return C.markClause(f.kind,ps,i,env.dates,env.dates[sp.b])+'.'}).join(' ');
  }
  function byMark(fid,period){
    var F=family(period),sp=F.sp,f=shape(own(fid),sp);
    if(!f) return null;
    var o={title:(f.kind!=='cnt'?'С чем совпадала отметка ':'С чем совпадало занятие ')+qn(f.name),label:sp.label,kind:f.kind,head:null,none:false,bars:[],periods:[],flat:[],few:[],flatBy:[],fewBy:[],tested:false,
      perLead:'В периоды, когда '+(f.kind!=='cnt'?'отметка стояла чаще':'времени уходило больше')+', шкалы были',
      perNote:null,dayNote:null,empty:null,warn:TEXT.warn,med:medLine(f.name),flatNote:TEXT.flatMark,fewNote:TEXT.few};
    if(sp.empty){o.head=C.noneText(f.kind,false,sp.label);o.none=true;return o}
    o.head=markLine(f,sp);
    if(noMark(f,C.markPeriods(f.kind,f.raw,sp.a,sp.b))){o.none=true;return o}
    var rows=F.rows.filter(function(r){return r.fid===fid&&r.sk!=='day'});
    function nm(r){return qn(metric(r.mk).t)+' '+scope(r.mk,r.sk).when}
    var day=bySize(rows.filter(function(r){return !r.skip&&r.sig}));
    o.tested=rows.some(function(r){return !r.skip});
    o.bars=day.map(function(r){var t=daysOf(r,metric(r.mk),r.sk),sn=metric(r.mk).t,wn=scope(r.mk,r.sk).when;
      return {id:r.mk+'|'+r.sk,mk:r.mk,sk:r.sk,name:nm(r),scale:sn,when:wn,delta:r.delta,size:C.sizePos(r.delta),word:sizeWord(r),
        label:[sn,wn],title:sn+' '+wn,aria:sn+' '+wn+': шкала '+sizeWord(r),text:t.text,meta:t.meta,note:t.note,open:{fid:fid,mk:r.mk,sk:r.sk}}});
    var tg=rows.map(function(r){return {r:r,t:tog(r,period)}}).filter(function(x){return x.t});
    /* строка на шкалу: название и разделы, где так было */
    function lines(list){var by=[],idx={};list.forEach(function(x){var t=metric(x.mk).t;
      if(idx[t]==null){idx[t]=by.length;by.push({mk:x.mk,t:t,whens:[],sks:[],open:{fid:fid,mk:x.mk,sk:x.sk}})}
      by[idx[t]].whens.push(scope(x.mk,x.sk).when);by[idx[t]].sks.push(x.sk)});return by}
    [['up','выше'],['down','ниже']].forEach(function(g){
      var by=lines(tg.filter(function(x){return (x.t.delta>0)===(g[0]==='up')}).map(function(x){return x.r}));
      if(by.length) o.periods.push({dir:g[0],word:g[1],items:by});
    });
    var shown={};day.forEach(function(r){shown[r.mk+'|'+r.sk]=1});tg.forEach(function(x){shown[x.r.mk+'|'+x.r.sk]=1});
    rows.forEach(function(r){if(shown[r.mk+'|'+r.sk])return;(r.skip?o.few:o.flat).push({mk:r.mk,sk:r.sk,name:nm(r)})});
    o.flatBy=lines(o.flat);o.fewBy=lines(o.few);
    o.perNote=o.periods.length?null:perNote(rows,period,f.kind);
    o.dayNote=o.bars.length?null:(o.tested?'Заметной разницы ни с одной шкалой нет.':'Для сравнения пока мало дней.');
    o.empty=sp.short?TEXT.shortSpan:(!o.bars.length&&!o.periods.length&&!o.tested?TEXT.empty:null);
    return o;
  }

  /* ── «Статистика»: строки [название, значение, мелкие строки под значением…] и пояснения ── */
  function lagNote(f){return !f.lag?null:f.kind==='tag'?'Отметка из более позднего раздела сравнивается с оценкой следующего дня.':'Время занятий сравнивается с первой оценкой следующего дня.'}
  var NEAR='По дням оценка сравнивается не со всем периодом, а с соседними днями: две недели до и две недели после. Так долгий ход шкалы не попадает в разницу между днями. В сравнение идут дни, рядом с которыми есть хотя бы 6 других оценок.';
  /* слова частоты на полосах графика и кнопках под ним: границы — в DayLinksCore.rateWord */
  var WORDS='Частота на графике и на кнопках под ним — сколько дней в неделю стояла отметка: «до 1» — реже раза в неделю, «1–2» — 1–2 дня, «3» — примерно 3 дня, «4–5» — 4–5 дней, «6–7» — 6–7 дней в неделю.';
  var TAPS='У счётчика сравниваются дни, когда отметка стояла больше середины, и остальные дни. Середина — столько раз в день или меньше отметка стояла в половине дней с записями. Если обычно она не стоит ни разу, сравниваются дни с отметкой и без неё.';
  var LIMITS='Границы выбраны в Amurio: разница меньше десятой доли шага шкалы не считается заметной, до половины шага — «чуть выше» или «чуть ниже», дальше — «выше» или «ниже». Порог в 14 дней тоже выбран в Amurio. Это не научные нормы.';
  /* строка сравнения в списке: [название, разница, мелкие строки…] — значение короткое, чтобы не переносилось на узком экране */
  function rowStat(name,r){var row=[name,signed(r.delta,2)+' шага','r = '+num(r.r,2)+' · '+prob(r.q,'q')];
    if(r.kind==='tag') row.push(C.days(r.on)+' с отметкой, '+r.off+' без');
    else row.push('середина '+C.amt(r.kind,r.usual),C.days(r.on)+' больше, '+r.off+' '+plural(r.off,['остальной','остальных','остальных']));
    return row}
  function pairStats(fid,mk,sk,period){
    var F=family(period),sp=F.sp,m=metric(mk),sc=m&&scope(mk,sk),f=featIn(fid,sk,sp);
    if(!m||!sc||!f) return null;
    var y=env.target(mk,sk),L=f.lag?1:0,tag=f.kind==='tag',tap=f.kind==='num',i;
    if(sp.empty) return null;
    var yes=0,no=0,both=0,mins=[];
    for(i=sp.a;i<=sp.b;i++){var v=f.raw[i];
      if(tag){if(v===true)yes++;else if(v===false)no++}else if(v!=null){mins.push(v);if(v) yes++;else no++}
      if(v!=null&&i+L<env.N&&y[i+L]!=null) both++}
    /* те же дни, что в рассказе («60 дней из 335 с записями»): у отметки — дни, когда известно, стояла она или нет; у занятия — дни, где записано время */
    var known=tag?yes+no:mins.length;
    var blocks=[{rows:[['Период',rangeText(sp.a,sp.b)],[tag||tap?'Дней с записями':'Дней с записью времени',String(known)]]
      .concat(tag||tap?[['С отметкой / без',yes+' / '+no]]:[]).concat(tag?[]:[['В среднем за день',mins.length?C.amt(f.kind,C.mean(mins)):'—']])
      .concat([[tag||tap?'Дней без записи':'Дней без записи времени',String(sp.b-sp.a+1-known)],['Дней с записью и оценкой',String(both)]])}];
    var ps=C.markPeriods(f.kind,f.raw,sp.a,sp.b);
    if(ps.length&&!noMark(f,ps)) blocks.push({title:'По периодам',
      sub:(tag?'дни с отметкой':tap?'сколько раз в день':'время за день')+' · '+low(m.t)+' '+sc.whenLong+(sk==='day'?'':' в среднем')+', '+(C.isStep(m)?'от '+C.numText(m,m.lo)+' до '+C.numText(m,m.hi):'из '+K.SMAX),
      rows:ps.map(function(P){var v=[];for(var t=P.a;t<=P.b;t++) if(t+L<env.N&&y[t+L]!=null) v.push(y[t+L]);
        return [[rangeText(P.a,P.b),tag||P.none?phaseRate(P):P.word].filter(Boolean).join(' · '),(tag?P.on+' из '+P.known:C.amt(f.kind,P.mu))+' · '+num(v.length?C.mean(v):null,1)]})});
    var r=F.map[fid+'|'+mk+'|'+sk],days={title:'Сравнение по дням',rows:[]},st0=C.stepOf(m);
    if(r.skip) days.rows.push(['Разница',daysOf(r,m,sk).text]);
    else days.rows=[['Дней в сравнении',String(r.n)],[tag?'С отметкой / без':'Больше середины / остальные',r.on+' / '+r.off]]
      .concat(tag?[]:[['Середина за день',C.amt(f.kind,r.usual)]])
      .concat([['Отклонение в дни '+(tag?'с отметкой':'больше середины'),signed(r.A/st0,2)],[tag?'Отклонение в дни без неё':'Отклонение в остальные дни',signed(r.B/st0,2)],
        ['Разница',signed(r.delta,2)],['Связь по дням','r = '+num(r.r,2)+' · '+prob(r.p,'p')],
        ['С поправкой',prob(r.q,'q'),'на '+F.tested+' '+plural(F.tested,['сравнение','сравнения','сравнений'])+' периода']]);
    if(!r.skip) days.sub='отклонение от соседних дней и разница — в шагах шкалы';
    blocks.push(days);
    if(C.isStep(m)){var lv=[];for(i=m.lo;i<=m.hi;i++) lv.push([C.wordAt(m,i),C.numText(m,i)]);blocks.push({title:'Деления шкалы',rows:lv})}
    else {var W=C.wordsOf(m),st=C.stepOf(m);
      blocks.push({title:'Слова шкалы',rows:W.map(function(w,k){var lo=K.SMIN+(k-.5)*st,hi=K.SMIN+(k+.5)*st;
        return [w,k===0?'до '+num(hi-.05,1):(k===W.length-1?'от '+num(lo+.05,1):num(lo+.05,1)+'–'+num(hi-.05,1))]})})}
    var notes=['Ступени на графике — слово шкалы, около которого оценки держались не меньше трёх недель. Точки на линии — оценки по дням.',
      tag?'Периоды отметки: перерыв от 28 дней с записями — отдельный период, дальше период делится там, где отметка стала заметно чаще или реже. Периодов не больше четырёх.'
         :tap?'Периоды отметки делятся там, где отметка стала стоять заметно больше или меньше раз в день. Периодов не больше четырёх.'
         :'Периоды занятия делятся там, где времени стало заметно больше или меньше. Периодов не больше четырёх.'];
    if(tag) notes.push(WORDS);
    notes.push(NEAR);
    notes.push(C.isStep(m)?'Шаг шкалы — одно деление.':'Шаг шкалы — расстояние между двумя соседними словами шкалы.');
    if(sk==='day') notes.push('«В среднем за день» — среднее оценок всех разделов, где есть эта шкала.');
    if(lagNote(f)) notes.push(lagNote(f));
    if(tap) notes.push(TAPS);
    notes.push(tag||tap?'Дни с записями — дни, когда раздел отметки заполнен: только про них известно, стояла отметка или нет. День без записи раздела не считается днём без отметки.'
      :'В расчёт идут дни, где время занятия записано.');
    notes.push(LIMITS,TEXT.warn);
    return {blocks:blocks,notes:notes};
  }
  /* list: {mk,sk} — список по шкале, {fid} — список по отметке */
  function listStats(list,period){
    var F=family(period),sp=F.sp,rows,nameOf,head,title,i;
    if(sp.empty) return null;
    if(list.fid?!own(list.fid):!(metric(list.mk)&&scope(list.mk,list.sk))) return null;
    if(list.fid){var f=own(list.fid),c=count(f.raw,sp.a,sp.b);
      rows=F.rows.filter(function(r){return r.fid===list.fid&&r.sk!=='day'});
      nameOf=function(r){return metric(r.mk).t+' '+scope(r.mk,r.sk).when};title=qn(f.name)+' и шкалы';
      head=f.kind==='tag'?[['С отметкой / без',c[0]+' / '+(c[1]-c[0])]]:[];
    } else {var y=env.target(list.mk,list.sk),n=0;for(i=sp.a;i<=sp.b;i++) if(y[i]!=null) n++;
      rows=F.rows.filter(function(r){return r.mk===list.mk&&r.sk===list.sk});
      nameOf=function(r){return r.name};title='Отметки и '+qn(metric(list.mk).t)+' '+scope(list.mk,list.sk).when;
      head=[['Дней с оценкой',String(n)]];
    }
    /* сравнивать не с чем (отметок или шкал нет совсем): показывать нечего */
    if(!rows.length) return null;
    var tested=bySize(rows.filter(function(r){return !r.skip})),few=rows.filter(function(r){return r.skip});
    var blocks=[{rows:[['Период',rangeText(sp.a,sp.b)]].concat(head).concat([['Сравнений по дням',String(tested.length)],['Всего сравнений за период',String(F.tested)]])}];
    if(tested.length) blocks.push({title:title,sub:'разница в шагах шкалы · связь по дням (Спирмен) · q — с поправкой на число сравнений',
      rows:tested.map(function(r){return rowStat(nameOf(r),r)})});
    var notes=[];
    if(few.length) notes.push('Мало дней для сравнения: '+few.map(nameOf).join(', ')+'.');
    notes.push('В столбики попадают сравнения с q < 0,10 и разницей не меньше десятой доли шага шкалы. Чем больше сравнений за период, тем строже поправка.',
      'Высота столбика — размер разницы: полная высота — один шаг шкалы и больше. Вверх — шкала выше, вниз — ниже.',
      'Шаг шкалы — расстояние между двумя соседними словами или делениями шкалы.',NEAR);
    if(rows.some(function(r){return r.kind==='num'})) notes.push(TAPS);
    if(rows.some(function(r){return r.lag})) notes.push('Отметка из более позднего раздела сравнивается с оценкой следующего дня, время занятий для первой оценки дня — со вчерашним.');
    notes.push(LIMITS,TEXT.warn);
    return {blocks:blocks,notes:notes};
  }

  /* ── «Скачать таблицу» под «Статистикой» (просьба Астамура 16.12.2026: «всю статистику я бы выгружал в таблицу тоже»,
     «Не автоматически, но кнопка должна быть»): вся статистика периода одним файлом для Excel и Numbers. Таблицу собирают
     только по нажатию; общая выгрузка «Скачать данные» в профиле её не включает.
     Строки — массивы ячеек: число — числом (страница пишет его с запятой), остальное — текстом; [] — пустая строка между блоками.
     Блоки: шапка; «Сравнение по дням» — строка на каждую пару «шкала в разделе — отметка», те же числа, что в «Статистике»;
     «Периоды отметок» — периоды каждой отметки и шкалы в среднем в эти дни; «Слова шкал»; «Пояснения». Слова — те же, что на экране */
  var KIND={tag:'тег',time:'занятие',tap:'счётчик',meal:'еда'};
  function rnd(v,d){if(v==null||!isFinite(v)) return null;var k=Math.pow(10,d),x=Math.round(v*k)/k;return x===0?0:x}
  function pq(v){return v==null?null:v<.001?'< 0,001':rnd(v,3)}
  function table(period){
    var F=family(period),sp=F.sp;
    if(sp.empty||!F.rows.length) return null;
    var out=[],med=false,lag=false,wordsShown={};
    function when(mk,sk){var s=scope(mk,sk);return metric(mk).t+' '+s.when}
    out.push(['Amurio Day · Связи'],['Период',rangeText(sp.a,sp.b)],['Сравнений по дням за период',F.tested],[TEXT.warn],[]);
    /* 1. сравнение по дням: строка на пару, в порядке настроек человека */
    out.push(['Сравнение по дням'],['Шкала','Раздел','Отметка','Вид отметки','Дней в сравнении','С отметкой','Без отметки','Середина за день, мин','Середина за день, раз',
      'Отклонение с отметкой','Отклонение без отметки','Разница, шагов шкалы','r','p','q','В столбиках «По дням»','По дням','По периодам, шагов шкалы','По периодам']);
    F.rows.forEach(function(r){
      var m=metric(r.mk),sc=scope(r.mk,r.sk),f=featIn(r.fid,r.sk,sp),st=C.stepOf(m),t=daysOf(r,m,r.sk);
      var tp=C.together(f.kind,f.raw,env.target(r.mk,r.sk),f.lag,sp.a,sp.b,st);
      if(medLine(f.name)) med=true;
      if(r.lag) lag=true;
      out.push([m.t,sc.name,f.name,KIND[f.group]||'',r.n,r.on,r.off,f.kind==='cnt'?rnd(r.usual,0):null,f.kind==='num'?r.usual:null,
        r.skip?null:rnd(r.A/st,2),r.skip?null:rnd(r.B/st,2),r.skip?null:rnd(r.delta,2),r.skip?null:rnd(r.r,2),r.skip?null:pq(r.p),r.skip?null:pq(r.q),
        r.sig?'да':'нет',t.text,tp?rnd(tp.delta,2):null,
        !tp?'сравнить нечего':Math.abs(tp.delta)<K.HALF?'заметной разницы нет':tp.delta>0?'шкала выше':'шкала ниже']);
    });
    /* 2. периоды отметок: частота или время в каждом периоде и шкалы в среднем в эти дни (у отметки из более позднего раздела — наутро) */
    var cols=[];env.metrics.forEach(function(m){env.scopes(m.k).forEach(function(s){cols.push({mk:m.k,sk:s.sk})})});
    out.push([],['Периоды отметок'],['Отметка','Вид отметки','С','По','Частота','Дней с отметкой','Дней с записями','Время в среднем за день, мин','Раз в среднем за день']
      .concat(cols.map(function(c){return when(c.mk,c.sk)})));
    env.features('day').forEach(function(fd){
      var f0=shape(fd,sp),dayRaw=f0.marked||f0.raw;
      var ps=C.markPeriods(f0.kind,f0.raw,sp.a,sp.b);
      ps.forEach(function(P){
        var cn=f0.kind==='cnt'?[null,null]:count(dayRaw,P.a,P.b);
        var row=[f0.name,KIND[f0.group]||'',C.dateText(env.dates[P.a],''),C.dateText(env.dates[P.b],''),
          f0.kind==='cnt'?null:C.rateLong(C.rateWord(cn[0],cn[1])),cn[0],cn[1],f0.kind==='cnt'?rnd(P.mu,0):null,f0.kind==='num'?rnd(P.mu,1):null];
        cols.forEach(function(c){var f=feat(f0.id,c.sk),y=env.target(c.mk,c.sk),L=f&&f.lag?1:0,v=[];
          if(f) for(var i=P.a;i<=P.b;i++) if(i+L<env.N&&y[i+L]!=null) v.push(y[i+L]);
          row.push(v.length?rnd(C.mean(v),1):null)});
        out.push(row);
      });
    });
    /* 3. слова шкал: что значит шаг */
    out.push([],['Слова шкал'],['Шкала','Слово','Значения']);
    env.metrics.forEach(function(m){
      if(wordsShown[m.k]) return;wordsShown[m.k]=1;
      if(C.isStep(m)) for(var i=m.lo;i<=m.hi;i++) out.push([m.t,C.wordAt(m,i),C.numText(m,i)]);
      else {var W=C.wordsOf(m),st=C.stepOf(m);W.forEach(function(w,k){var lo=K.SMIN+(k-.5)*st,hi=K.SMIN+(k+.5)*st;
        out.push([m.t,w,k===0?'до '+num(hi-.05,1):(k===W.length-1?'от '+num(lo+.05,1):num(lo+.05,1)+'–'+num(hi-.05,1))])})}
    });
    /* 4. пояснения: те же, что под «Статистикой», и что значат столбцы */
    var notes=['Отклонения и разница — в шагах шкалы: шаг шкалы с делениями — одно деление, у шкалы со словами — расстояние между двумя соседними словами.',
      'У занятия со временем «с отметкой» — дни, когда времени больше середины за период, «без отметки» — остальные дни, где время записано.',
      'У счётчика, если он обычно стоит хотя бы раз в день, «с отметкой» — дни, когда он стоял больше середины за период, «без отметки» — остальные дни.',
      'r — связь по дням (Спирмен), p — без поправки, q — с поправкой на число сравнений за период. В столбики попадают сравнения с q < 0,10 и разницей не меньше десятой доли шага шкалы.',
      NEAR,
      '«По периодам» — разница шкалы между периодами, когда отметка стояла чаще или времени уходило больше, и остальными периодами. «Сравнить нечего» — у отметки один период или в периодах меньше 14 оценок.',
      'Периоды отметки: перерыв от 28 дней с записями — отдельный период, дальше период делится там, где отметка стала заметно чаще или реже. Периоды занятия делятся там, где времени стало заметно больше или меньше. Периодов не больше четырёх.',
      WORDS,
      'Дни с записями — дни, когда раздел отметки заполнен: только про них известно, стояла отметка или нет.'];
    if(lag) notes.push('Отметка из более позднего раздела сравнивается с оценкой следующего дня, время занятий для первой оценки дня — со вчерашним.');
    notes.push(LIMITS,TEXT.warn);
    if(med) notes.push(TEXT.med);
    out.push([],['Пояснения']);notes.forEach(function(t){out.push([t])});
    return {file:'happyday-svyazi-'+env.dates[sp.a]+'_'+env.dates[sp.b]+'.csv',rows:out};
  }

  /* ── бот ── ответ: {lines, buttons:[{name,q}], ctx, more?, offer?, yes?, asks?}; q уходит в answer() по нажатию, ctx — то, о чём шёл разговор;
     more — варианты того же вопроса сверх кнопок: их нет на экране, но человек может назвать их словами;
     offer — ответ кончается предложением: на «да» бот нажимает его кнопку (единственную кнопку-вопрос, а при yes:'export' — кнопку
     выгрузки), на «нет» отвечает «Хорошо.»; asks — ответ кончается вопросом человеку («О какой шкале рассказать?», ставит answer()).
     Кнопки с q.open не вопросы: {open:'links'} открывает экран «Связи», {open:'export'} — окно «Скачать данные»; их открывает чат */
  function btn(name,q){return {name:name,q:q}}
  function reply(lines,buttons,ctx,more){var r={lines:lines,buttons:buttons,ctx:ctx||null};if(more&&more.length) r.more=more;return r}
  /* предложение («Могу показать…») с одной кнопкой: на «да», «покажи», «давай» бот её нажимает */
  function offer(lines,b){var r=reply(lines,[b],null);r.offer=true;return r}
  /* кнопка выгрузки под отказом: рядом со словами о специалисте или враче бот предлагает выгрузить записи */
  function exportBtn(){return btn(TEXT.exportBtn,{open:'export'})}
  /* отказ, который кончается предложением выгрузки: на «да» бот открывает окно выгрузки, на «нет» отвечает «Хорошо.» */
  function refuse(lines,buttons,ctx){var r=reply(lines,buttons.concat([exportBtn()]),ctx);r.offer=true;r.yes='export';return r}
  /* вопрос с выбором: кнопок не больше четырёх, остальные варианты (more) можно назвать словами */
  function choice(lines,all){return reply(lines,all.slice(0,4),null,all.slice(4))}
  function openBtn(ctx){var q={open:'links'};if(ctx){q.view=ctx.kind;q.mk=ctx.mk;q.sk=ctx.sk;q.fid=ctx.fid;q.period=ctx.period}return btn(TEXT.open,q)}
  function perBtns(period){var out=[];
    if(!(period.kind==='last'&&period.n===30)) out.push(btn('За месяц',{ask:'period',period:{kind:'last',n:30}}));
    if(period.kind!=='all') out.push(btn('За всё время',{ask:'period',period:{kind:'all'}}));
    return out}
  /* записей нет или мало: другой период предлагаем, только если он шире. «За месяц» шире и для дат, которые лежат
     внутри последних 30 дней: «с начала месяца», «с понедельника», «на этой неделе» */
  function insideMonth(period){
    if(period.kind==='last') return period.n<30;
    if(period.kind!=='dates') return false;
    var start=addDays(env.today,-29);
    return period.from>=start&&period.to<=env.today&&(period.from>start||period.to<env.today);
  }
  function wider(period){var out=[];
    if(insideMonth(period)) out.push(btn('За месяц',{ask:'period',period:{kind:'last',n:30}}));
    if(period.kind!=='all') out.push(btn('За всё время',{ask:'period',period:{kind:'all'}}));
    return out}
  /* перечисление: названий не больше n; если их всего на одно больше, называем все — «и ещё 1» не пишем */
  function shown(list,n){var nm=[];list.forEach(function(x){if(nm.indexOf(x)<0) nm.push(x)});return nm.length<=n+1?nm:nm.slice(0,n)}
  function names(list,n){var nm=[];list.forEach(function(x){if(nm.indexOf(x)<0) nm.push(x)});
    var s=shown(list,n);return s.join(', ')+(nm.length>s.length?' и ещё '+(nm.length-s.length):'')}
  function scaleAll(period,list){var out=[],seen={};
    (list||env.metrics.map(function(m){return {mk:m.k,sk:defSk(m.k)}})).forEach(function(x){
      if(seen[x.mk]) return;seen[x.mk]=1;out.push(btn(metric(x.mk).t,{ask:'scale',mk:x.mk,sk:x.sk,period:period}))});
    return out}
  function scaleBtns(period,list){return scaleAll(period,list).slice(0,4)}
  function basis(sp){return 'Это твои записи '+C.periodLabel({kind:'dates',from:env.dates[sp.a],to:env.dates[sp.b]},env.today)+'.'}

  /* период короче месяца (Астамур, 17.12.2026): бот, как и экран, говорит только ход шкалы и отметки и TEXT.shortSpan. Списки «По дням»
     и «По периодам» у такого периода пустые */
  function noCompare(v,period){
    if(!v||!span(period).short) return v;
    var o={};for(var k in v) o[k]=v[k];
    o.bars=[];o.periods=[];o.tested=false;o.tg=0;return o}
  function botScale(mk,sk,period){return noCompare(byScale(mk,sk,period),period)}
  function botMark(fid,period){return noCompare(byMark(fid,period),period)}

  /* «8 дней, мало»: пометка у отметки, для которой дней мало; одна для «что влияет на…» и «покажи связи» (Астамур, 22.12.2026) */
  function small(r){return Math.min(r.on,r.off)<K.SMALL}
  function fewDays(r){return (r.on<K.SMALL?C.days(r.on):C.days(r.off)+(r.kind==='num'?' остальных':' без отметки'))+', мало'}

  /* частота отметки в периоде теми же словами, что в рассказе (markFacts); null — дней мало, частоту не называем */
  function phaseRate(P){
    if(P.none) return 'отметки не было';
    if(P.on===1&&P.day!=null) return 'отметка была один раз';
    return P.series?'сериями по несколько дней подряд':C.rate(P.on,P.known);
  }

  function sayScale(mk,sk,period){
    if(!metric(mk)) return null;
    sk=sk&&scope(mk,sk)?sk:defSk(mk);
    var v=botScale(mk,sk,period),m=metric(mk),sc=scope(mk,sk),sp=span(period),out=[],b=[],ctx={kind:'scale',mk:mk,sk:sk,period:period};
    if(v.none) return reply([v.head],wider(period).concat([openBtn(ctx)]),ctx);
    if(v.course&&v.course.text) out.push(cap(sp.label)+' шкала '+qn(m.t)+' '+sc.whenLong+' '+v.course.text+'.'+(v.course.plateau?' '+v.course.plateau:''));
    else out.push(cap(sp.label)+' оценок шкалы '+qn(m.t)+' '+sc.whenLong+' почти нет.');
    var said=[];
    /* список «название — выше»: название не стоит сразу после предлога (Астамур, 17.12.2026) */
    if(v.bars.length){
      out.push('По дням: '+v.bars.slice(0,BOT.LIST).filter(function(x){return !x.note}).concat(v.bars.slice(0,BOT.LIST).filter(function(x){return !!x.note})).map(function(x){said.push(x.name);
        var says=[x.kind==='num'?C.over('num',x.usual):x.kind!=='tag'?'больше времени'+(x.lag?' накануне':''):x.lag?(sk==='wake'?'наутро':'на следующий день'):'',x.few].filter(Boolean).join('; ');
        return qn(x.name)+(says?' ('+says+')':'')+' — '+x.word}).join(', ')+'.'+(v.bars.length>BOT.LIST?' Всего таких отметок '+v.bars.length+'.':''))}
    else if(v.tested) out.push('По дням заметной разницы ни с одной отметкой нет.');
    else if(noMarks()) out.push(TEXT.noMarks);
    else if(sp.short) out.push(TEXT.shortSpan);
    else out.push('Для сравнения по дням записей пока мало: нужно не меньше 14 дней с оценкой.');
    var anyTag=v.periods.some(function(g){return g.kind==='tag'}),pp=[];
    v.periods.forEach(function(g){var nm=names(g.items.map(function(x){return qn(x.name)}),2);
      if(g.kind!=='tag'&&anyTag) return;
      shown(g.items.map(function(x){return x.name}),2).forEach(function(x){said.push(x)});
      var one=g.items.length===1;
      if(g.kind==='tag') pp.push((g.dir==='up'?(one?'когда чаще стояла отметка ':'когда чаще стояли '):(one?'когда реже стояла отметка ':'когда реже стояли '))+nm);
      else pp.push((g.dir==='up'?'когда больше времени':'когда меньше времени')+(one?' занимало занятие ':' занимали занятия ')+nm);
    });
    if(pp.length) out.push('По периодам шкала была выше, '+pp.join(', и ')+'.');
    if(v.bars.length||pp.length){out.push(TEXT.warn);if(medAny(said)) out.push(TEXT.med)}
    var seen={};v.bars.forEach(function(x){if(seen[x.fid]||b.length>=3) return;seen[x.fid]=1;b.push(btn(x.name,{ask:'pair',fid:x.fid,mk:mk,sk:sk,period:period}))});
    if(v.tg) b.push(btn('По периодам',{ask:'periods'}));
    if(b.length<3) b=b.concat(v.tested?perBtns(period):wider(period));
    b.push(openBtn(ctx));
    return reply(out,b,ctx);
  }
  /* итог вместо длинного рассказа: сколько дней стояла отметка, сколько было периодов и как шла шкала за весь срок;
     срок назван строкой выше («Третиноин», за всё время.) */
  function shortMark(kind,ps){
    var n=ps.length,per=': всего '+n+' '+plural(n,PERW)+'.';
    if(kind==='num') return 'Отметка стояла разное число раз в день'+per;
    if(kind!=='tag') return 'На занятие уходило разное время'+per;
    var on=0,kn=0;ps.forEach(function(p){on+=p.on;kn+=p.known});
    return 'Отметка стояла '+C.days(on)+' из '+kn+' с записями, с разной частотой'+per;
  }
  function shortStory(p,mk,sk,period){
    var sp=span(period),N=env.N,L=p.lagDays;
    var c=C.course(metric(mk),env.target(mk,sk),Math.min(N-1,sp.a+L),Math.min(N-1,sp.b+L),env.dates,env.today);
    return [shortMark(p.kind,p.periods),c.text==null?'Оценок в это время почти нет.':'Шкала '+c.text+'.'+(c.plateau?' '+c.plateau:'')];
  }
  function sayPair(fid,mk,sk,period){
    if(!metric(mk)) return null;
    sk=sk&&scope(mk,sk)?sk:defSk(mk);
    if(!feat(fid,sk)) return null;
    var p=pair(fid,mk,sk,period),out=[p.title+' '+scope(mk,sk).whenLong+', '+p.label+'.'],b=[],ctx={kind:'pair',fid:fid,mk:mk,sk:sk,period:period};
    if(p.none) out.push(p.none); else {
      var story=(p.total?[p.total]:[]).concat(p.lines);
      if(story.join(' ').length>BOT.STORY){out=out.concat(shortStory(p,mk,sk,period));b.push(btn('По периодам',{ask:'periods'}))}
      else out=out.concat(story);
      out.push(p.days.line);
      out.push(TEXT.warn);if(p.med) out.push(p.med);
      b.push(btn('Показать дни',{ask:'days'}));
    }
    return reply(out,b.concat(p.none?wider(period):perBtns(period),[openBtn(ctx)]),ctx);
  }
  function sayMark(fid,period){
    var sp=span(period),f=shape(own(fid),sp);if(!f) return null;
    var v=botMark(fid,period),out=[qn(f.name)+', '+sp.label+'.',v.head],b=[],ctx={kind:'mark',fid:fid,period:period};
    if(v.none) return reply(out,wider(period).concat([openBtn(ctx)]),ctx);
    var tag=f.kind!=='cnt';
    /* длинный рассказ об отметке заменяется итогом: целиком он на экране «Связи» и в ответе на «как часто» по кнопке «По периодам» */
    if(v.head.length>BOT.HEAD) out[1]=shortMark(f.kind,C.markPeriods(f.kind,f.raw,sp.a,sp.b));
    if(v.bars.length) out.push((f.kind==='num'?'По дням, когда отметка стояла больше обычного: ':tag?'По дням с отметкой: ':'По дням, когда времени больше середины: ')+v.bars.slice(0,BOT.LIST).map(function(x){var lagged=row(fid,x.mk,x.sk,period).lag,sn=qn(x.scale)+' '+scope(x.mk,x.sk).whenLong;return (lagged?(x.sk==='wake'?'наутро '+qn(x.scale):'на следующий день '+sn):sn)+' '+x.word}).join(', ')+'.'+
      (v.bars.length>BOT.LIST?' Всего таких шкал по разделам '+v.bars.length+'.':''));
    else if(v.tested) out.push('По дням заметной разницы ни с одной шкалой нет.');
    else if(sp.short) out.push(TEXT.shortSpan);
    else out.push(tag?'Для сравнения по дням записей пока мало: нужно не меньше 14 дней с оценкой и 5 дней с отметкой.'
                     :'Для сравнения по дням записей пока мало: нужно не меньше 14 дней, где записаны и время, и оценка.');
    if(v.periods.length){var pp=v.periods.map(function(g,i){var one=g.items.length===1,nm=names(g.items.map(function(x){return qn(x.t)}),3);
        return g.word+(i?(one?' шкала ':' '):(one?' была шкала ':' были '))+nm});
      out.push('По периодам: когда '+(tag?'отметка стояла чаще':'времени уходило больше')+', '+pp.join(', ')+'.')}
    if(v.bars.length||v.periods.length){out.push(TEXT.warn);if(v.med) out.push(v.med)}
    var list=v.bars.map(function(x){return {mk:x.mk,sk:x.sk}});
    v.periods.forEach(function(g){g.items.forEach(function(it){list.push({mk:it.mk,sk:it.sks[0]})})});
    var seen={};list.forEach(function(x){if(seen[x.mk]||b.length>=3) return;seen[x.mk]=1;b.push(btn(metric(x.mk).t,{ask:'pair',fid:fid,mk:x.mk,sk:x.sk,period:period}))});
    if(sp.short) b=b.concat(wider(period));
    b.push(openBtn(ctx));
    return reply(out,b,ctx);
  }
  function monthRate(on,known){var x=30*on/known,lo=Math.floor(x),fr=x-lo;
    if(fr<.25||fr>=.75){var n=fr<.25?lo:lo+1;return 'примерно '+n+' '+plural(n,DAYW)+' в месяц'}
    return lo+'–'+(lo+1)+' '+plural(lo+1,DAYW)+' в месяц'}
  /* «как часто», «сколько раз»: отметка (тег, счётчик нажатий, пропуск приёма) и занятие со временем */
  /* занятие со временем: дни, когда время записано, и сколько его уходило в такие дни */
  function timeCount(raw,a,b){var on=0,kn=0,sum=0;for(var i=Math.max(0,a);i<=b;i++){if(env.rec[i])kn++;if(raw[i]>0){on++;sum+=raw[i]}}return {on:on,known:kn,mu:on?sum/on:null}}
  function sayFreqTime(f,fid,period){
    var raw=f.raw,sp=span(period),out=[],ctx={kind:'freq',fid:fid,period:period},tot=timeCount(raw,0,env.N-1);
    /* число дней стоит рядом с числом дней с записями («9 дней из 24 с записями»); во второй части той же строки коротко: «2 дня из 6» */
    function part(c,first){return (c.on?C.days(c.on):TEXT.noDay)+' из '+c.known+(first?' с записями':'')+(c.on?', в среднем '+C.fmtH(c.mu)+' в день':'')}
    if(!tot.on) return reply(['Время занятия '+qn(f.name)+' пока не записано.'],[],ctx);
    if(period.kind==='all'){
      var r=C.rate(tot.on,tot.known),s30=span({kind:'last',n:30}),s7=span({kind:'last',n:7});
      out.push('Занятие '+qn(f.name)+': за всё время '+C.days(tot.on)+' из '+tot.known+' с записями'+(r?', это '+r:'')+'. В такие дни уходило в среднем '+C.fmtH(tot.mu)+'.');
      var t30=s30.empty?{on:0,known:0}:timeCount(raw,s30.a,s30.b),t7=s7.empty?{on:0,known:0}:timeCount(raw,s7.a,s7.b);
      out.push(!t30.known?'За последние 30 дней записей нет.':!t30.on?'За последние 30 дней время не записано.':
        'За последние 30 дней: '+part(t30,true)+'. '+(t7.known?'За последние 7 дней: '+part(t7)+'.':'За последние 7 дней записей нет.'));
      return reply(out,[btn('По периодам',{ask:'periods'}),openBtn(ctx)],ctx);
    }
    var c=sp.empty?{on:0,known:0}:timeCount(raw,sp.a,sp.b),rt=C.rate(c.on,c.known);
    if(!c.on) out.push(cap(sp.label)+(c.known?' время занятия '+qn(f.name)+' не записано.':' записей нет.'));
    else out.push(cap(sp.label)+' занятие '+qn(f.name)+' записано '+C.days(c.on)+' из '+c.known+' с записями'+(rt?', это '+rt:'')+'. В такие дни уходило в среднем '+C.fmtH(c.mu)+'.');
    out.push('За всё время: '+C.days(tot.on)+' из '+tot.known+' с записями.');
    return reply(out,[btn('За всё время',{ask:'period',period:{kind:'all'}}),openBtn(ctx)],ctx);
  }
  function sayFreq(fid,period){
    var f=own(fid);if(!f) return null;
    if(f.kind!=='tag') return sayFreqTime(f,fid,period);
    var raw=f.raw,N=env.N,sp=span(period),out=[],ctx={kind:'freq',fid:fid,period:period},tot=count(raw,0,N-1);
    /* счётчик нажатий: рядом с днями — сколько всего раз нажали */
    var num=f.group==='tap'&&env.count?env.count(fid):null;
    function taps(a,b){var s=0;for(var i=Math.max(0,a);i<=b;i++) s+=num[i]||0;return s}
    function times(n){var d=n%10,h=n%100;return n+' '+(d>=2&&d<=4&&!(h>=12&&h<=14)?'раза':'раз')}
    /* число дней стоит рядом с числом дней с записями («11 дней из 24 с записями»); во второй части той же строки коротко: «3 дня из 6» */
    function daysOf(c,a,b,first){return (c[0]?C.days(c[0]):TEXT.noDay)+' из '+c[1]+(first?' с записями':'')+(c[0]&&num?', '+times(taps(a,b)):'')}
    if(period.kind==='all'){
      var first=raw.indexOf(true);
      if(first<0) return reply(['Отметок '+qn(f.name)+' пока нет.'],[],ctx);
      out.push('Отметка '+qn(f.name)+': за всё время '+C.days(tot[0])+' из '+tot[1]+' с записями'+(num?', всего '+times(taps(0,N-1)):'')+'.');
      var ps=C.markPeriods('tag',raw,0,N-1),cur=ps[ps.length-1],lastOn=dt(raw.lastIndexOf(true));
      /* «С 20 января — примерно 3 дня в неделю.», «Всё время — 4–5 дней в неделю.», а если за 30 дней отметки не было:
         «С 14 февраля стояла 1–2 дня в месяц. Последняя — 4 июля.» (Астамур, 17.12.2026) */
      if(cur.none) out.push('Последняя отметка '+lastOn+', с тех пор её не было.');
      else {
        var r=cur.on<K.MIN_RATE?null:C.rate(cur.on,cur.known),rb=r&&cur.series?'сериями по несколько дней подряд, '+monthRate(cur.on,cur.known):r;
        var from=ps.filter(function(p){return !p.none}).length===1?first:cur.a;
        var s30=span({kind:'last',n:30}),s7=span({kind:'last',n:7});
        var c30=s30.empty?[0,0]:count(raw,s30.a,s30.b),c7=s7.empty?[0,0]:count(raw,s7.a,s7.b);
        if(!rb) out.push('Последняя отметка '+lastOn+'.');
        else if(c30[1]&&!c30[0]) out.push((from===0?'Всё время стояла ':'С '+dt(from)+' стояла ')+rb+'. Последняя — '+lastOn+'.');
        else out.push((from===0?'Всё время — ':'С '+dt(from)+' — ')+rb+'.');
        if(!c30[1]) out.push('За последние 30 дней записей нет.');
        else if(c30[0]) out.push('За последние 30 дней: '+daysOf(c30,s30.a,s30.b,true)+'. '+(c7[1]?'За последние 7 дней: '+daysOf(c7,s7.a,s7.b)+'.':'За последние 7 дней записей нет.'));
        else if(!rb) out.push('За последние 30 дней отметки не было.');
      }
      return reply(out,[btn('По периодам',{ask:'periods'}),openBtn(ctx)],ctx);
    }
    var c=sp.empty?[0,0]:count(raw,sp.a,sp.b),rt=C.rate(c[0],c[1]);
    if(!c[0]) out.push(cap(sp.label)+(c[1]?' отметки '+qn(f.name)+' не было.':' записей нет.'));
    else out.push(cap(sp.label)+' отметка '+qn(f.name)+' стояла '+C.days(c[0])+' из '+c[1]+' с записями'+(rt?', это '+rt:'')+'.'+(num?' Всего '+times(taps(sp.a,sp.b))+'.':''));
    out.push('За всё время: '+daysOf(tot,0,N-1,true)+'.');
    return reply(out,[btn('За всё время',{ask:'period',period:{kind:'all'}}),openBtn(ctx)],ctx);
  }
  /* «покажи связи», «что влияет на самочувствие»: самые большие разницы по дням, по одной на отметку */
  function sayTop(period){
    var F=family(period),sp=F.sp,ctx={kind:'top',period:period},out=[],picks=[],seen={};
    if(sp.empty) return reply([cap(sp.label)+' записей нет.'],wider(period).concat([openBtn(ctx)]),ctx);
    var sig=bySize(F.rows.filter(function(r){return !r.skip&&r.sig}));
    sig.forEach(function(r){if(seen[r.fid]||picks.length>=3) return;seen[r.fid]=1;picks.push(r)});
    if(sp.short||!F.tested) return reply([sp.short?TEXT.shortSpan:'Для сравнения записей '+sp.label+' мало: нужно не меньше 14 дней с оценкой и 5 дней с отметкой.'],wider(period).concat([openBtn(ctx)]),ctx);
    /* мало дней — с пометкой и после остальных; вечерняя отметка и утренняя шкала — «наутро» (Астамур, 17.12.2026) */
    picks=picks.filter(function(r){return !small(r)}).concat(picks.filter(small));
    if(picks.length){
      out.push('По дням '+sp.label+' заметнее всего:');
      picks.forEach(function(r){
        var few=small(r)?' ('+fewDays(r)+')':'';
        var sc=qn(metric(r.mk).t)+' '+scope(r.mk,r.sk).whenLong;
        if(r.lag) sc=r.sk==='wake'?'наутро '+qn(metric(r.mk).t):'на следующий день '+sc;
        out.push(qn(r.name)+(r.kind==='num'?', '+C.over('num',r.usual):'')+few+': '+sc+' '+sizeWord(r)+'.')});
      if(sig.length>picks.length) out.push('Всего таких совпадений '+sig.length+'.');
      out.push(TEXT.warn);if(medAny(picks.map(function(r){return r.name}))) out.push(TEXT.med);
    } else out.push('По дням '+sp.label+' заметной разницы ни в одной паре нет.');
    out.push(TEXT.which);
    return reply(out,scaleBtns(period,picks.length?picks.map(function(r){return {mk:r.mk,sk:r.sk}}):null).slice(0,3).concat([openBtn(ctx)]),ctx);
  }
  /* «почему», «это точно?», «на чём основано»: на каких записях стоит ответ */
  function sayWhy(ctx){
    var F=family(ctx.period),sp=F.sp,out,b=[],c,f,rows,sig;
    if(sp.empty) return reply([cap(sp.label)+' записей нет.'],[openBtn(ctx)],ctx);
    out=[basis(sp)];
    if(ctx.kind==='pair'){
      f=featIn(ctx.fid,ctx.sk,sp);var m=metric(ctx.mk),r=row(ctx.fid,ctx.mk,ctx.sk,ctx.period),t=daysOf(r,m,ctx.sk),tag=f.kind==='tag';
      if(f.kind!=='cnt'){c=count(f.marked||f.raw,sp.a,sp.b);out.push(c[0]?'Отметка '+qn(f.name)+' стояла '+C.days(c[0])+' из '+c[1]+' с записями.':C.noneText('tag',c[1]>0,sp.label))}
      else {var mins=[];for(var i=sp.a;i<=sp.b;i++) if(f.raw[i]!=null) mins.push(f.raw[i]);
        out.push('Дней с записью времени '+qn(f.name)+': '+mins.length+(mins.length?', в среднем '+C.fmtH(C.mean(mins))+' в день':'')+'.')}
      if(sp.short) out.push(TEXT.shortSpan);
      else if(r.skip) out.push(t.text);
      else {
        var near=r.off+' '+plural(r.off,['соседний день','соседних дня','соседних дней']);
        if(tag) out.push(f.lag?'По дням сравнил '+C.days(r.on)+' после отметки и '+near+', перед которыми её не было.'
                              :'По дням сравнил '+C.days(r.on)+' с отметкой и '+near+' без неё.');
        else if(f.kind==='num') out.push('По дням сравнил '+C.days(r.on)+', когда отметка стояла '+C.over('num',r.usual)+', и '+r.off+' '+plural(r.off,['остальной','остальных','остальных'])+'.');
        else out.push('По дням сравнил '+C.days(r.on)+(f.lag?' после тех, когда времени больше ':', когда времени больше ')+C.fmtH(r.usual)+(f.lag?', и ':', и ')+r.off+' '+plural(r.off,['остальной','остальных','остальных'])+'.');
        out.push(r.sig?'Почему '+(f.lag?'после этих дней':'в эти дни')+' шкала '+(r.delta>0?'выше':'ниже')+', записи не показывают.':'Заметной разницы между ними нет.');
        if(t.note) out.push(t.note);if(medLine(f.name)) out.push(TEXT.med);
      }
      if(!noMark(f,C.markPeriods(f.kind,f.raw,sp.a,sp.b))) b.push(btn('Показать дни',{ask:'days'}));
    } else if(ctx.kind==='scale'){
      var y=env.target(ctx.mk,ctx.sk),n=0;for(var j=sp.a;j<=sp.b;j++) if(y[j]!=null) n++;
      rows=F.rows.filter(function(x){return x.mk===ctx.mk&&x.sk===ctx.sk&&!x.skip});sig=rows.filter(function(x){return x.sig}).length;
      out.push('Шкала '+qn(metric(ctx.mk).t)+' '+scope(ctx.mk,ctx.sk).whenLong+': '+C.days(n)+' с оценкой.');
      if(noMarks()) out.push(TEXT.noMarks);
      else if(sp.short) out.push(TEXT.shortSpan);
      else {out.push('По дням сравнил дни с каждой отметкой и соседние дни без неё: сравнений '+rows.length+', заметная разница в '+sig+'.');
        out.push('Записи не показывают причину.')}
    } else if(ctx.kind==='mark'||ctx.kind==='freq'){
      f=own(ctx.fid);
      if(f.kind==='tag'){c=count(f.raw,sp.a,sp.b);out.push('Отметка '+qn(f.name)+' стояла '+C.days(c[0])+' из '+c[1]+' с записями.')}
      if(ctx.kind==='mark'&&sp.short) out.push(TEXT.shortSpan);
      else if(ctx.kind==='mark'){
        rows=F.rows.filter(function(x){return x.fid===ctx.fid&&x.sk!=='day'&&!x.skip});sig=rows.filter(function(x){return x.sig}).length;
        out.push('По дням сравнил '+(shape(f,sp).kind==='num'?'дни, когда отметка стояла больше обычного, и остальные дни':shape(f,sp).kind==='tag'?'дни с отметкой и соседние дни без неё':'дни, когда времени больше середины, и соседние дни')+' по каждой шкале: сравнений '+rows.length+', заметная разница в '+sig+'.');
        out.push('Записи не показывают причину.');
      }
    } else if(sp.short) out.push(TEXT.shortSpan);
    else {
      sig=F.rows.filter(function(x){return !x.skip&&x.sig}).length;
      out.push('По дням сравнил дни с каждой отметкой и соседние дни без неё по каждой шкале: сравнений '+F.tested+', заметная разница в '+sig+'.');
      out.push('Записи не показывают причину.');
    }
    return reply(out,b.concat([openBtn(ctx)]),ctx);
  }
  /* «покажи дни»: последние дни из сравнения, с отметкой и без неё */
  function sayDays(ctx,skip){
    if(ctx.kind!=='pair') return daysElse(ctx,skip||0);
    var sp=span(ctx.period),m=metric(ctx.mk),y=env.target(ctx.mk,ctx.sk),f=featIn(ctx.fid,ctx.sk,sp),x=f.lag?C.shift1(f.raw):f.raw,d=dev(ctx.mk,ctx.sk);
    var r=row(ctx.fid,ctx.mk,ctx.sk,ctx.period),tag=f.kind==='tag',on=[],off=[],k=3,usual=null,i,out=[],b=[];
    if(sp.empty) return reply([cap(sp.label)+' записей нет.'],[openBtn(ctx)],ctx);
    skip=skip||0;
    function ok(t){return y[t]!=null&&x[t]!=null&&(r.skip||d[t]!=null)}
    if(!tag){var xs=[];for(i=sp.a;i<=sp.b;i++) if(ok(i)) xs.push(x[i]);usual=f.kind==='num'?f.usual:r.skip?C.medianUpper(xs):r.usual}
    for(i=sp.b;i>=sp.a;i--){if(!ok(i)) continue;
      var w=dt(i)+' '+qn(C.wordAt(m,C.wordIndex(m,y[i])));
      if(tag) (x[i]===true?on:off).push(w); else (x[i]>usual?on:off).push(w+' ('+C.amt(f.kind,x[i])+')')}
    function part(list){return list.slice(skip,skip+k).join(', ')}
    if(!on.length&&!off.length) out.push('Дней, где есть и '+(f.kind!=='cnt'?'запись об отметке':'запись времени')+', и оценка, '+sp.label+' нет.');
    else if(tag){
      out.push(part(on)?(skip?'Ещё дни ':'Последние дни ')+(f.lag?'после отметки ':'с отметкой ')+qn(f.name)+': '+part(on)+'.'
        :(skip?'Других дней ':'Дней ')+(f.lag?'после отметки ':'с отметкой ')+qn(f.name)+' '+sp.label+' нет.');
      if(part(off)) out.push((f.lag?'После дней без неё: ':'Без неё: ')+part(off)+'.');
    } else {
      out.push(qn(f.name)+': середина по записям — '+C.amt(f.kind,usual)+' в день.');
      if(part(on)) out.push((skip?'Ещё дни':'Последние дни')+(f.kind==='num'?', когда отметка стояла больше: ':f.lag?' после тех, когда времени больше середины: ':', когда времени больше середины: ')+part(on)+'.');
      if(part(off)) out.push((f.lag?'После остальных: ':'Остальные дни: ')+part(off)+'.');
    }
    if(on.length>skip+k||off.length>skip+k) b.push(btn('Ещё дни',{ask:'days',skip:skip+k}));
    var c2={kind:'pair',fid:ctx.fid,mk:ctx.mk,sk:ctx.sk,period:ctx.period,skip:skip+k};
    return reply(out,b.concat([openBtn(c2)]),c2);
  }
  /* «покажи дни» не о паре: после «как часто» — последние дни с отметкой; после шкалы, отметки или общего ответа — вопрос, что взять */
  function daysElse(ctx,skip){
    var b=[],seen={},v,sp=span(ctx.period),i;
    if(ctx.kind==='freq'){
      var f=own(ctx.fid),on=[],k=5,tag=f.kind==='tag',what=tag?'с отметкой ':'с записью ';
      if(!sp.empty) for(i=sp.b;i>=sp.a;i--){if(tag?f.raw[i]===true:f.raw[i]>0) on.push(dt(i)+(tag?'':' — '+C.fmtH(f.raw[i])))}
      var part=on.slice(skip,skip+k),c2={kind:'freq',fid:ctx.fid,period:ctx.period,skip:skip+k};
      if(!part.length) return reply([(skip?'Других дней ':'Дней ')+what+qn(f.name)+' '+sp.label+' нет.'],[openBtn(ctx)],ctx);
      if(on.length>skip+k) b.push(btn('Ещё дни',{ask:'days',skip:skip+k}));
      return reply([(skip?'Ещё дни ':'Последние дни ')+what+qn(f.name)+': '+part.join(', ')+'.'],b.concat([openBtn(c2)]),c2);
    }
    if(ctx.kind==='scale'){
      v=botScale(ctx.mk,ctx.sk,ctx.period);
      var list=v.bars.slice();v.periods.forEach(function(g){list=list.concat(g.items)});
      list.forEach(function(x){if(seen[x.fid]||b.length>=4) return;seen[x.fid]=1;b.push(btn(x.name,{ask:'pair',fid:x.fid,mk:ctx.mk,sk:ctx.sk,period:ctx.period}))});
      return reply([b.length?TEXT.daysForMark:TEXT.daysName],b,ctx);
    }
    if(ctx.kind==='mark'){
      v=botMark(ctx.fid,ctx.period);
      var ls=v.bars.map(function(x){return {mk:x.mk,sk:x.sk}});v.periods.forEach(function(g){g.items.forEach(function(it){ls.push({mk:it.mk,sk:it.sks[0]})})});
      ls.forEach(function(x){if(seen[x.mk]||b.length>=4) return;seen[x.mk]=1;b.push(btn(metric(x.mk).t,{ask:'pair',fid:ctx.fid,mk:x.mk,sk:x.sk,period:ctx.period}))});
      return reply([b.length?TEXT.daysForScale:TEXT.daysName],b,ctx);
    }
    return reply([TEXT.daysName],[],ctx);
  }
  /* «по периодам» */
  function sayPeriods(ctx){
    var sp=span(ctx.period),out=[],b=[],seen={},v,f;
    if(ctx.kind==='scale'){
      v=botScale(ctx.mk,ctx.sk,ctx.period);var m=metric(ctx.mk),sc=scope(ctx.mk,ctx.sk);
      if(sp.short) out.push(TEXT.shortSpan);
      else if(!v.periods.length) out.push('По периодам: '+low(v.perNote||TEXT.empty));
      var said=[];
      v.periods.forEach(function(g,i){var nm=names(g.items.map(function(x){return qn(x.name)}),5);
        g.items.slice(0,5).forEach(function(x){said.push(x.name)});
        var one=g.items.length===1,lab=g.kind==='tag'?(one?(g.dir==='up'?'чаще стояла отметка':'реже стояла отметка'):g.label)
          :(g.dir==='up'?'больше':'меньше')+' времени '+(one?'занимало занятие':'занимали занятия');
        out.push(i?'И когда '+lab+' '+nm+'.':cap(sp.label)+' шкала '+qn(m.t)+' '+sc.whenLong+' была выше в периоды, когда '+lab+' '+nm+'.');
        g.items.forEach(function(x){if(seen[x.fid]||b.length>=3) return;seen[x.fid]=1;b.push(btn(x.name,{ask:'pair',fid:x.fid,mk:ctx.mk,sk:ctx.sk,period:ctx.period}))})});
      if(v.periods.length){out.push(TEXT.warn);if(medAny(said)) out.push(TEXT.med)}
    } else if(ctx.kind==='mark'){
      v=botMark(ctx.fid,ctx.period);
      if(v.none) out.push(v.head);
      else if(sp.short) out.push(TEXT.shortSpan);
      else if(!v.periods.length) out.push('По периодам. '+(v.perNote||TEXT.empty));
      v.periods.forEach(function(g,i){var its=g.items.map(function(it){return qn(it.t)+' '+it.whens.join(', ')}).join('; ');
        out.push(i?cap(g.word)+': '+its+'.':v.perLead+' '+g.word+': '+its+'.');
        g.items.forEach(function(it){if(seen[it.mk]||b.length>=3) return;seen[it.mk]=1;b.push(btn(it.t,{ask:'pair',fid:ctx.fid,mk:it.mk,sk:it.sks[0],period:ctx.period}))})});
      if(v.periods.length){out.push(TEXT.warn);if(v.med) out.push(v.med)}
    } else if(ctx.kind==='freq'){
      f=shape(own(ctx.fid),sp);out.push(qn(f.name)+', '+sp.label+'.');out.push(sp.empty?C.noneText(f.kind,false,sp.label):markLine(f,sp));
      b.push(btn('С чем совпадало',{ask:'mark',fid:ctx.fid,period:ctx.period}));
    } else if(ctx.kind==='pair'){
      var p=pair(ctx.fid,ctx.mk,ctx.sk,ctx.period);
      out.push(p.title+' '+scope(ctx.mk,ctx.sk).whenLong+', '+p.label+'.');
      if(p.none) out.push(p.none); else {p.history.forEach(function(h){out.push(h.dates+'. '+h.text)});out.push(TEXT.warn);if(p.med) out.push(p.med)}
    } else return reply([TEXT.which],scaleBtns(ctx.period).concat([openBtn(ctx)]),ctx);
    return reply(out,b.concat([openBtn(ctx)]),ctx);
  }
  /* «подробнее» */
  function sayDetail(ctx){
    var b=[],v,seen={};
    if(ctx.kind==='pair'){
      if(!pair(ctx.fid,ctx.mk,ctx.sk,ctx.period).none) b.push(btn('Показать дни',{ask:'days'}),btn('На чём основано',{ask:'why'}));
      b=b.concat(perBtns(ctx.period).slice(0,1));
    } else if(ctx.kind==='scale'){
      v=botScale(ctx.mk,ctx.sk,ctx.period);
      v.bars.forEach(function(x){if(seen[x.fid]||b.length>=2) return;seen[x.fid]=1;b.push(btn(x.name,{ask:'pair',fid:x.fid,mk:ctx.mk,sk:ctx.sk,period:ctx.period}))});
      if(v.tg) b.push(btn('По периодам',{ask:'periods'}));
      b.push(btn('На чём основано',{ask:'why'}));
    } else if(ctx.kind==='mark'){
      v=botMark(ctx.fid,ctx.period);
      if(v.periods.length) b.push(btn('По периодам',{ask:'periods'}));
      b.push(btn('На чём основано',{ask:'why'}));b=b.concat(perBtns(ctx.period).slice(0,1));
    } else if(ctx.kind==='freq') b.push(btn('По периодам',{ask:'periods'}),btn('С чем совпадало',{ask:'mark',fid:ctx.fid,period:ctx.period}));
    else b=scaleBtns(ctx.period).slice(0,3);
    return reply([TEXT.detail],b.concat([openBtn(ctx)]),ctx);
  }
  /* «а утром», «а после обеда» */
  function saySection(ctx,sk){
    if(!ctx.mk) return null;
    var m=metric(ctx.mk);
    if(!scope(ctx.mk,sk)) return reply([cap(env.whenLong(sk))+' шкалы '+qn(m.t)+' у тебя нет. Какой раздел взять?'],
      env.scopes(ctx.mk).map(function(s){return btn(s.name,{ask:'section',sk:s.sk})}),ctx);
    return ctx.kind==='pair'?sayPair(ctx.fid,ctx.mk,sk,ctx.period):sayScale(ctx.mk,sk,ctx.period);
  }
  function other(ctx){return ctx.kind==='pair'?{ask:'scale',mk:ctx.mk,sk:ctx.sk,period:ctx.period}:{ask:'top',period:ctx.period}}
  function sayAdvice(ctx){
    var days=ctx.kind==='pair'&&!pair(ctx.fid,ctx.mk,ctx.sk,ctx.period).none;
    return refuse([TEXT.whyNoAdvice,TEXT.pro],(days?[btn('Показать дни',{ask:'days'})]:[]).concat([btn('Другие совпадения',other(ctx))]),ctx);
  }
  function sayGood(ctx){
    var days=ctx.kind==='pair'&&!pair(ctx.fid,ctx.mk,ctx.sk,ctx.period).none;
    return refuse([TEXT.whyNoJudge,TEXT.pro],days?[btn('Показать дни',{ask:'days'})]:[],ctx);
  }
  function sayNorm(ctx){
    var days=ctx.kind==='pair'&&!pair(ctx.fid,ctx.mk,ctx.sk,ctx.period).none;
    return refuse([TEXT.norm,TEXT.pro],days?[btn('Показать дни',{ask:'days'})]:[],ctx);
  }

  /* отказ про лекарство или лечение: слова про врача и предложение выгрузить записи для него */
  function sayMed(q){return refuse([q&&q.card?TEXT.medCard:TEXT.medNo],[],null)}
  /* «стоит ли мне бросить кофе», «надо ли больше гулять»: совета нет, записи предлагаем показать («да» — кнопка отметки или шкалы),
     рядом кнопка выгрузки. Отметка о лекарстве или лечении — только отказ и слова про врача */
  function sayAdvise(q,period){
    var f=q.fid&&own(q.fid),m=!f&&q.mk&&metric(q.mk),r=null;
    if(f&&env.isMed&&env.isMed(f.name)) return sayMed();
    if(f) r=offer([TEXT.noInfo,TEXT.pro,TEXT.adviseMark.replace('%s',qn(f.name))],btn(f.name,{ask:'mark',fid:q.fid,period:period}));
    else if(m) r=offer([TEXT.noInfo,TEXT.pro,TEXT.adviseScale.replace('%s',qn(m.t))],btn(m.t,{ask:'scale',mk:q.mk,sk:q.sk,period:period}));
    if(r) r.buttons.push(exportBtn());
    return r;
  }
  /* в вопросе названо несколько шкал или отметок: спрашиваем, о какой рассказать */
  function sayChoose(q,period){
    var S=(q.scales||[]).filter(function(mk){return metric(mk)}),M=(q.marks||[]).filter(function(fid){return own(fid)}),b=[];
    if(q.freq){M.forEach(function(fid){b.push(btn(own(fid).name,{ask:'freq',fid:fid,period:period}))});return b.length?choice([TEXT.whichMark],b):null}
    if(M.length>1&&S.length===1){M.forEach(function(fid){b.push(btn(own(fid).name,{ask:'pair',fid:fid,mk:S[0],sk:q.sk,period:period}))});return choice([TEXT.whichMark],b)}
    if(S.length>1&&M.length===1){S.forEach(function(mk){b.push(btn(metric(mk).t,{ask:'pair',fid:M[0],mk:mk,sk:q.sk,period:period}))});return choice([TEXT.which],b)}
    if(S.length>1){S.forEach(function(mk){b.push(btn(metric(mk).t,{ask:'scale',mk:mk,sk:q.sk,period:period}))});
      return choice((M.length?[]:[TEXT.onlyPairScales]).concat([TEXT.which]),b)}
    if(M.length>1){M.forEach(function(fid){b.push(btn(own(fid).name,{ask:'mark',fid:fid,period:period}))});return choice([TEXT.onlyPairMarks,TEXT.whichMark],b)}
    return null;
  }
  /* названо то, чего у человека нет: говорим прямо и предлагаем его шкалы; said — слова человека, одно название или два
     («как погода влияет на давление» — оба не его) */
  function sayUnknown(q,period,ctx){
    var f=q.fid&&own(q.fid),m=!f&&q.mk&&metric(q.mk),what=[].concat(q.said).map(qn).join(' и ');
    var line=(q.cooc?TEXT.unknownCooc:q.freq&&!f&&!m?TEXT.unknownFreq:TEXT.unknown).replace('%s',what);
    /* «что было в дни с бассейном»: такой отметки нет — говорим прямо, кнопки — отметки человека (19.5) */
    if(q.cooc){var cb=env.features('day').map(function(x){return btn(x.name,{ask:'cooc',fid:x.id,period:period})});
      return cb.length?choice([line,TEXT.whichMark],cb):reply([line],[],null)}
    /* такой шкалы нет, но словарь знает близкие («сон» — «Подъём» и «Сонливость»): называем их; с отметкой кнопки ведут к паре */
    var near=m?[]:(q.near||[]).filter(function(k){return metric(k)});
    if(near.length) return reply([TEXT.unknownNear.replace('%s',qn(q.nearName||q.said)).replace('%s',near.map(function(k){return qn(metric(k).t)}).join(' и '))],
      near.map(function(k){return btn(metric(k).t,ctx?{ask:'scale',mk:k,follow:true}:f?{ask:'pair',fid:q.fid,mk:k,sk:q.sk,period:period}:{ask:'scale',mk:k,sk:q.sk,period:period})}),ctx||null);
    /* уточнение в разговоре («а с прогулкой»): говорим, что такого нет, а разговор остаётся о прежнем */
    if(ctx) return reply([line],[openBtn(ctx)],ctx);
    /* «как часто у меня давление»: такой отметки нет — предлагаем отметки человека, ответ будет о частоте */
    if(q.freq&&!f&&!m){var fb=env.features('day').map(function(x){return btn(x.name,{ask:'freq',fid:x.id,period:period})});
      return fb.length?choice([line,TEXT.whichMark],fb):reply([line],[],null)}
    /* шкала названа, а отметки такой нет: предлагаем то, что есть, — саму шкалу */
    if(m) return offer([line,TEXT.unknownScale.replace('%s',qn(m.t))],btn(m.t,{ask:'scale',mk:q.mk,sk:q.sk,period:period}));
    var b=f?env.metrics.map(function(x){return btn(x.t,{ask:'pair',fid:q.fid,mk:x.k,period:period})}):scaleAll(period);
    /* отметка названа, а шкалы такой нет: кнопки ведут к паре этой отметки с каждой шкалой */
    if(f) return choice([line,TEXT.unknownMark.replace('%s',qn(f.name))],b);
    /* не названо ничего своего: «Есть шкалы «Энергия» и «Отёки».» и кнопки шкал (19.1) */
    var have=env.metrics.map(function(x){return qn(x.t)}),hs=shown(have,BOT.LIST);
    var list=(hs.length>1?'шкалы ':'шкала ')+(hs.length>1&&hs.length===have.length?hs.slice(0,-1).join(', ')+' и '+hs[hs.length-1]:names(have,BOT.LIST));
    return choice([line,TEXT.haveScales.replace('%s',list)],b);
  }
  /* шкал нет: какие отметки есть и сколько дней стояли (19.2) */
  function marksLine(){
    var fs=env.features('day').filter(function(f){return f.kind==='tag'}),all=env.features('day');
    if(!all.length) return [];
    if(!fs.length) return ['Записано только время занятий: '+names(all.map(function(f){return qn(f.name)}),BOT.LIST)+'.'];
    var c=fs.map(function(f){return {f:f,c:count(f.raw,0,env.N-1)}}).filter(function(x){return x.c[0]});
    if(!c.length) return [];
    if(c.length===1) return ['Отмечена только '+qn(c[0].f.name)+': '+C.days(c[0].c[0])+' из '+c[0].c[1]+' с записями.'];
    c.sort(function(x,y){return y.c[0]-x.c[0]});
    return ['Отмечены '+c.slice(0,BOT.LIST).map(function(x,i){return qn(x.f.name)+' '+(i?x.c[0]:C.days(x.c[0]))}).join(', ')+(c.length>BOT.LIST?' и ещё '+(c.length-BOT.LIST):'')+'.'];
  }
  /* «что было в дни с зарядкой» (19.3, 19.4): что ещё стояло в те же дни — только счёт, без сравнения отметок между собой */
  function sayCooc(fid,period){
    var f=own(fid);if(!f) return null;
    var sp=span(period),ctx={kind:'mark',fid:fid,period:period},out=[],i;
    if(sp.empty) return reply([cap(sp.label)+' записей нет.'],wider(period).concat([openBtn(ctx)]),ctx);
    var on=[];for(i=sp.a;i<=sp.b;i++) if(f.kind==='tag'?f.raw[i]===true:f.raw[i]>0) on.push(i);
    if(!on.length) return reply([C.noneText(f.kind,count(f.raw,sp.a,sp.b)[1]>0,sp.label)],wider(period).concat([openBtn(ctx)]),ctx);
    var lab=period.kind==='all'?'':' '+sp.label;
    if(f.kind==='tag'){var c=count(f.raw,sp.a,sp.b);out.push('Отметка '+qn(f.name)+' стояла'+lab+' '+C.days(c[0])+' из '+c[1]+' с записями.')}
    else out.push('Время занятия '+qn(f.name)+' записано'+lab+' '+C.days(on.length)+'.');
    var tags=[],times=[];
    env.features('day').forEach(function(g){if(g.id===fid) return;
      var n=0;on.forEach(function(t){if(g.kind==='tag'?g.raw[t]===true:g.raw[t]>0) n++});
      if(n) (g.kind==='tag'?tags:times).push({name:g.name,n:n})});
    tags.sort(function(x,y){return y.n-x.n});times.sort(function(x,y){return y.n-x.n});
    var rated=0;on.forEach(function(t){if(env.metrics.some(function(m){return env.target(m.k,defSk(m.k))[t]!=null})) rated++});
    var who=f.kind==='tag'?'с отметкой':'с записью времени';
    if(!tags.length&&!times.length) out.push(rated?'В дни '+who+' '+qn(f.name)+' других отметок нет.':'В дни '+who+' '+qn(f.name)+' других отметок и оценок нет.');
    else {
      if(tags.length){var top=tags.slice(0,5);
        out.push('В эти же дни ещё стояли '+top.map(function(x,i){return qn(x.name)+' '+(i?x.n:C.days(x.n))}).join(', ')+(tags.length>5?' и ещё '+(tags.length-5):'')+'.')}
      times.slice(0,3).forEach(function(x){out.push('Время занятия '+qn(x.name)+' записано в '+x.n+' из них.')});
    }
    return reply(out,[btn('С чем совпадало',{ask:'mark',fid:fid,period:period}),openBtn(ctx)],ctx);
  }

  /* ── динамика (18, Астамур 17.12.2026): до двух месяцев — по неделям с датами, дольше — по месяцам; одинаковые соседи сливаются,
     строк не больше пяти; неделя или месяц, где меньше 3 оценок, — «оценок 2, мало» ── */
  var MON=['январь','февраль','март','апрель','май','июнь','июль','август','сентябрь','октябрь','ноябрь','декабрь'];
  var MONIN=['январе','феврале','марте','апреле','мае','июне','июле','августе','сентябре','октябре','ноябре','декабре'];
  var TR={MAX:5,MIN:3,WEEKS:62};
  /* куски периода: недели с понедельника или календарные месяцы, обрезанные по периоду */
  function buckets(sp){
    var weeks=sp.b-sp.a+1<=TR.WEEKS,out=[],cur=null;
    for(var i=sp.a;i<=sp.b;i++){var d=env.dates[i],key;
      if(weeks){var wd=(new Date(d+'T00:00:00Z').getUTCDay()+6)%7;key=addDays(d,-wd)}else key=d.slice(0,7);
      if(!cur||cur.key!==key){cur={key:key,a:i,b:i};out.push(cur)}else cur.b=i}
    return {weeks:weeks,list:out};
  }
  function monthName(ym,cap1){var n=MON[+ym.slice(5,7)-1]+(ym.slice(0,4)!==env.today.slice(0,4)?' '+ym.slice(0,4):'');return cap1?cap(n):n}
  function bucketLabel(B,weeks,g){
    if(weeks) return rangeText(g.a,g.b);
    var A=env.dates[g.a].slice(0,7),Z=env.dates[g.b].slice(0,7);
    /* период начался не с 1-го: месяц назван не целиком — пишем даты («26 февраля – 31 марта»), иначе «февраль» прочтётся как весь месяц */
    if(cut(g)) return rangeText(g.a,g.b);
    /* текущий месяц ещё идёт — тоже даты: «1–22 декабря», а не «Декабрь пока» (Астамур, 22.12.2026) */
    if(ongoing(g,false)) return rangeText(g.a,g.b);
    return A===Z?monthName(A,true):monthName(A,true)+'–'+monthName(Z,false);
  }
  /* кусок по месяцам начинается не с 1-го числа и это не первая запись дневника: месяц взят не целиком */
  function cut(g){return env.dates[g.a].slice(8)!=='01'&&g.a>0}
  /* кусок ещё идёт: текущий месяц или неделя, в которых сегодня не последний день; у недели бот пишет «пока», у месяца — даты */
  function ongoing(g,weeks){
    if(env.dates[g.b]!==env.today) return false;
    if(weeks) return (new Date(env.today+'T00:00:00Z').getUTCDay())!==0;
    return addDays(env.today,1).slice(0,7)===env.today.slice(0,7);
  }
  /* слить соседей до TR.MAX строк: сначала одинаковые, потом самые близкие */
  function squeeze(gs,same,gap,join){
    var i;
    for(i=gs.length-1;i>0;i--) if(same(gs[i-1],gs[i])) gs.splice(i-1,2,join(gs[i-1],gs[i]));
    while(gs.length>TR.MAX){var bi=1,bd=Infinity;
      for(i=1;i<gs.length;i++){var d=gap(gs[i-1],gs[i]);if(d<bd){bd=d;bi=i}}
      gs.splice(bi-1,2,join(gs[bi-1],gs[bi]));
      for(i=gs.length-1;i>0;i--) if(same(gs[i-1],gs[i])) gs.splice(i-1,2,join(gs[i-1],gs[i]));
    }
    return gs;
  }
  function sayTrend(mk,sk,period){
    var m=metric(mk),sc=scope(mk,sk),sp=span(period),ctx={kind:'scale',mk:mk,sk:sk,period:period},y=env.target(mk,sk),out=[];
    if(sp.empty) return reply([cap(sp.label)+' записей нет.'],wider(period).concat([openBtn(ctx)]),ctx);
    var bk=buckets(sp);
    var gs=bk.list.map(function(B){var v=[];for(var t=B.a;t<=B.b;t++) if(y[t]!=null) v.push(y[t]);return {a:B.a,b:B.b,v:v,n:1}});
    while(gs.length&&!gs[0].v.length) gs.shift();
    while(gs.length&&!gs[gs.length-1].v.length) gs.pop();
    if(!gs.length) return reply([cap(sp.label)+' оценок шкалы '+qn(m.t)+' '+sc.whenLong+' нет.'],wider(period).concat([openBtn(ctx)]),ctx);
    function k(g){return g.v.length<TR.MIN?null:C.wordIndex(m,C.median(g.v))}
    function join(x,z){return {a:x.a,b:z.b,v:x.v.concat(z.v),n:x.n+z.n}}
    /* «мало» сливается только с «мало»: слово для такого куска не ставим */
    squeeze(gs,function(x,z){var p=k(x),q=k(z);return p===q},function(x,z){var p=k(x),q=k(z);return p==null||q==null?.5:Math.abs(p-q)},join);
    var ks=gs.map(k).filter(function(x){return x!=null});
    var per=bk.weeks?'по неделям':'по месяцам';
    if(!ks.length) out.push('Шкала '+qn(m.t)+' '+sc.whenLong+', '+sp.label+': оценок мало, '+per+' не сравнить.');
    else {
      var up=true,dn=true,i;for(i=1;i<ks.length;i++){if(ks[i]<ks[i-1]) up=false;if(ks[i]>ks[i-1]) dn=false}
      var A=qn(C.wordAt(m,ks[0])),Z=qn(C.wordAt(m,ks[ks.length-1])),verb;
      if(ks[0]===ks[ks.length-1]&&up&&dn) verb='держалась около '+A;
      else if(up) verb='повышалась: от '+A+' к '+Z;
      else if(dn) verb='снижалась: от '+A+' к '+Z;
      else verb='менялась';
      out.push((period.kind==='all'?'Шкала ':cap(sp.label)+' шкала ')+qn(m.t)+' '+sc.whenLong+' '+verb+'.');
    }
    /* один кусок на весь период: строка повторила бы первую */
    if(gs.length>1||!ks.length) gs.forEach(function(g){var w=k(g),lab=bucketLabel(null,bk.weeks,g)+(bk.weeks&&ongoing(g,true)?' пока':'');
      out.push(lab+': '+(w==null?(g.n>1?'оценок мало':(g.v.length?'оценок '+g.v.length+', мало':'оценок нет')):(g.n>1?'около ':'')+qn(C.wordAt(m,w)))+'.')});
    if(ks.length) out.push(TEXT.warn);
    var b=[];if(period.kind!=='all') b.push(btn('За всё время',{ask:'trend',mk:mk,sk:sk,period:{kind:'all'}}));
    b.push(btn('Что совпадало',{ask:'scale',mk:mk,sk:sk,period:period}));
    return reply(out,b.concat([openBtn(ctx)]),ctx);
  }
  function sayTrendMark(fid,period){
    var f=own(fid),sp=span(period),ctx={kind:'freq',fid:fid,period:period},out=[],tag=f.kind==='tag';
    if(sp.empty) return reply([cap(sp.label)+' записей нет.'],wider(period).concat([openBtn(ctx)]),ctx);
    var bk=buckets(sp);
    var gs=bk.list.map(function(B){var on=0,kn=0,sum=0;for(var t=B.a;t<=B.b;t++){
      if(tag){if(f.raw[t]!=null){kn++;if(f.raw[t]===true)on++}}else{if(env.rec[t])kn++;if(f.raw[t]>0){on++;sum+=f.raw[t]}}}
      return {a:B.a,b:B.b,on:on,kn:kn,sum:sum,n:1}}).filter(function(g){return g.kn});
    if(!gs.some(function(g){return g.on})) return reply([C.noneText(f.kind,gs.length>0,sp.label)],wider(period).concat([openBtn(ctx)]),ctx);
    function lv(g){if(!g.on) return -1;if(!tag) return Math.round(Math.log(g.sum/g.on)/Math.log(1.5));var w=7*g.on/g.kn;return w<.75?0:w<2.25?1:w<3.75?2:w<5.25?3:4}
    function join(x,z){return {a:x.a,b:z.b,on:x.on+z.on,kn:x.kn+z.kn,sum:x.sum+z.sum,n:x.n+z.n}}
    /* в начале месяцы без отметки — одной строкой: «в ноябре и декабре не стояла» */
    var lead=[];while(gs.length&&!gs[0].on) lead.push(gs.shift());
    squeeze(gs,function(x,z){return lv(x)===lv(z)&&(x.on>0)===(z.on>0)},function(x,z){return Math.abs(lv(x)-lv(z))},join);
    var per=bk.weeks?'по неделям':'по месяцам',head=(tag?'Отметка ':'Занятие ')+qn(f.name)+(period.kind==='all'?'':', '+sp.label)+', '+per+'.';
    if(lead.length){
      /* год, если он не текущий, стоит один раз, у последнего месяца этого года: «в ноябре и декабре 2025» (Астамур, 22.12.2026) */
      var ls=lead.map(function(g,i){var d=env.dates[g.a],y=d.slice(0,4),nx=lead[i+1]&&env.dates[lead[i+1].a].slice(0,4);
        return MONIN[+d.slice(5,7)-1]+(y!==env.today.slice(0,4)&&y!==nx?' '+y:'')});
      head=(tag?'Отметки ':'Время занятия ')+qn(f.name)+' '+(bk.weeks||cut(lead[0])?rangeText(lead[0].a,lead[lead.length-1].b):ls.length===1?'в '+ls[0]:'в '+ls.slice(0,-1).join(', ')+' и '+ls[ls.length-1])+' '+(tag?'не было.':'не записано.');
    }
    /* один кусок на весь период и без пустого начала: одна строка, без повтора по неделям или месяцам */
    if(!lead.length&&gs.length===1){var g0=gs[0],lb=period.kind==='all'?'':' '+sp.label;
      out.push(tag?'Отметка '+qn(f.name)+lb+' стояла '+(C.rate(g0.on,g0.kn)?C.rate(g0.on,g0.kn)+': ':'')+C.days(g0.on)+' из '+g0.kn+' с записями.'
        :'Время занятия '+qn(f.name)+lb+' записано '+C.days(g0.on)+', в среднем '+C.fmtH(g0.sum/g0.on)+' в день.');
      gs=[]}
    else out.push(head);
    var first=true;
    gs.forEach(function(g){var lab=bucketLabel(null,bk.weeks,g)+(bk.weeks&&ongoing(g,true)?' пока':'');
      var t;
      if(!g.on) t=tag?'не стояла':'не записано';
      else if(tag){var r=g.n>1?C.rate(g.on,g.kn):null;t=(r?r+', '+C.days(g.on):first?C.days(g.on):g.on)+' из '+g.kn+(first?' с записями':'');first=false}
      else {t=C.days(g.on)+', в среднем '+C.fmtH(g.sum/g.on)+' в день'}
      out.push(lab+': '+t+'.')});
    var b=[];if(period.kind!=='all') b.push(btn('За всё время',{ask:'trend',fid:fid,period:{kind:'all'}}));
    b.push(btn('С чем совпадало',{ask:'mark',fid:fid,period:period}));
    return reply(out,b.concat([openBtn(ctx)]),ctx);
  }
  /* раздел из вопроса: «за день» у шкалы одного раздела — этот раздел */
  function skOf(mk,sk){return sk==='day'&&!scope(mk,'day')?defSk(mk):sk}

  /* один вход для бота. q: что спросили; ctx: ответ answer() на прошлую реплику о «Связях» (его поле ctx) или null.
     Новый вопрос: {ask:'scale',mk,sk?} · {ask:'pair',fid,mk,sk?} · {ask:'mark',fid} · {ask:'freq',fid} · {ask:'top'} · {ask:'how'} · {ask:'med'} · {ask:'helps'} ·
       {ask:'advise',fid|mk} (просьба о совете про отметку или шкалу: отказ и предложение показать записи; у ответа offer:true — на «да» бот нажимает его кнопку) ·
       {ask:'choose',scales:[mk],marks:[fid],sk?,freq?} (названо несколько) · {ask:'trend',mk,sk?|fid} (динамика: по неделям или месяцам) ·
       {ask:'cooc',fid} (что ещё стояло в дни с отметкой: только счёт) · {ask:'unknown',said,fid?|mk?,near?:[mk],nearName?,freq?} (названо то, чего нет; said — слова человека, строка или список из двух названий; near — близкие шкалы из словаря; freq:true — спросили «как часто», кнопки — отметки человека), у каждого может быть period; oneDay:true — в вопросе «сегодня» или «вчера»; should:true у freq — спросили «как часто надо»;
       judge:true у scale, pair, mark — спросили «помогает ли»: первой строкой бот говорит, что оценку не даёт;
       periodMiss:'all'|'part' у scale, pair, mark, top, freq, choose, unknown, helps и у уточнений period и section — период в вопросе не понят совсем или понят не весь: первой строкой бот говорит это.
     Уточнение (нужен ctx): {ask:'trend'} (динамика того, о чём шёл разговор) · {ask:'why'} · {ask:'days'} · {ask:'more'} · {ask:'periods'} · {ask:'detail'} · {ask:'period',period} · {ask:'periodMiss'} (назван только период, и он не понят) · {ask:'section',sk} ·
       {ask:'scale',mk,follow:true} · {ask:'mark',fid,follow:true} · {ask:'unknown',said,follow:true} · {ask:'advice'} · {ask:'good'} · {ask:'norm'}.
     Вернёт null, если ответить нечем: тогда фраза идёт дальше по обычным правилам бота. */
  /* «с начала лечения» без своей даты (Астамур, 19.12.2026): начало — первый день, когда отмечено лекарство
     (отметка со словом о лекарстве или лечении, не тег пропуска); такой отметки нет — ответ за всё время со строкой treatStart */
  var TREAT_ASKS=['scale','pair','mark','top','freq','trend'];
  function treatFrom(){
    if(!env.isMed) return null;
    var best=null;
    env.features('day').forEach(function(f){
      if(f.group==='meal'||!env.isMed(f.name)||env.isSkip&&env.isSkip(f.name)) return;
      for(var i=0;i<f.raw.length&&(!best||i<best.i);i++) if(f.raw[i]===true||f.raw[i]>0){best={i:i,name:f.name};break}
    });
    return best;
  }
  /* «за наблюдение»: дни наблюдения (не дальше сегодня); его нет или оно впереди — ответ за всё время со строкой об этом */
  var OBS_ASKS=['scale','pair','mark','top','freq','trend','period','section'];
  function obsPeriod(q){
    var o=env.obs?env.obs():null,O=typeof DayObs!=='undefined'?DayObs:null;
    if(!o||!O) return {line:TEXT.obsNone};
    var r=O.rangeOf(o,env.today),name=O.label(o);
    if(!r) return {line:TEXT.obsSoon.replace('%t',name).replace('%d',O.when(o.a,true))};
    return {period:{kind:'dates',from:r.from,to:r.to,obs:o.id},line:TEXT.obsFrom.replace('%t',name.replace(/^Наблюдение/,'наблюдение')).replace('%s',O.span(o,true))};
  }
  function answer(q,ctx){
    var tr=q&&q.treat&&!q.period&&TREAT_ASKS.indexOf(q.ask)>=0?treatFrom():null,treat=q&&q.treat&&!q.period;
    if(tr&&tr.i>0){var q2={};for(var k in q) q2[k]=q[k];q2.period={kind:'dates',from:env.dates[tr.i],to:env.today};q=q2}
    var ob=q&&q.obs&&!q.period&&OBS_ASKS.indexOf(q.ask)>=0?obsPeriod(q):null;
    if(ob){var q3={};for(var k3 in q) q3[k3]=q[k3];q3.period=ob.period||{kind:'all'};if(q.ask==='period'&&!ob.period) q3.period={kind:'all'};q=q3}
    var r=respond(q,ctx);
    if(r&&ob&&(r.ctx||q.ask==='period')) r.lines=[ob.line].concat(r.lines);
    /* вопрос про один день («почему сегодня…»): по одному дню сравнивать нечего, говорим это первой строкой */
    if(r&&r.ctx&&q&&q.oneDay&&['scale','pair','mark','top'].indexOf(q.ask)>=0) r.lines=[TEXT.oneDay].concat(r.lines);
    if(r&&r.ctx&&q&&q.should&&q.ask==='freq'){
      var med=q.fid&&own(q.fid)&&env.isMed&&env.isMed(own(q.fid).name);
      r.lines=(med?[TEXT.noShould]:q.fact?[q.fact,TEXT.inRecords]:[TEXT.noInfo+' '+TEXT.inRecords]).concat(r.lines);
    }
    /* «помогает ли…»: оценку не даём, первой строкой говорим это */
    if(r&&r.ctx&&q&&q.judge&&['scale','pair','mark'].indexOf(q.ask)>=0) r.lines=[TEXT.noHelps].concat(r.lines);
    /* период в вопросе не понят или понят не весь: говорим это первой строкой. У вопроса с выбором («какую отметку взять?») тоже:
       его кнопки ведут к ответу за тот период, который разбор понял, или за всё время. В уточнении («а тревожность за выходные»)
       ответ остаётся за период разговора: тогда слов «показываю за всё время» в строке нет, период называет сам ответ */
    if(r&&q&&q.periodMiss&&(r.ctx?['scale','pair','mark','top','freq','period','section'].indexOf(q.ask)>=0:r.buttons.length&&['choose','unknown','helps'].indexOf(q.ask)>=0))
      r.lines=[q.periodMiss==='part'?TEXT.periodPart:r.ctx&&r.ctx.period&&r.ctx.period.kind!=='all'?TEXT.periodAsk:TEXT.periodMiss].concat(r.lines);
    if(r&&r.ctx&&treat&&TREAT_ASKS.indexOf(q.ask)>=0) r.lines=[tr?TEXT.treatFrom.replace('%d',dt(tr.i)).replace('%t',tr.name):TEXT.treatStart].concat(r.lines);
    /* ответ кончается вопросом человеку («О какой шкале рассказать?», «Какой раздел взять?»), и под ним есть кнопки-варианты:
       на «нет», «не надо», «никакой» бот ответит «Хорошо.», а не станет искать в этих словах отметку */
    if(r&&!r.offer&&/\?$/.test(r.lines[r.lines.length-1])&&r.buttons.some(function(b){return !b.q.open})) r.asks=true;
    return r;
  }
  function respond(q,ctx){
    q=q||{};ctx=ctx||null;
    var all={kind:'all'},per=q.period||(q.follow&&ctx?ctx.period:null)||all,sk;
    /* просьба оценить отметку о лекарстве или лечении («помогает ли…»): только отказ и слова про врача */
    if(q.judge&&q.fid&&own(q.fid)&&env.isMed&&env.isMed(own(q.fid).name)) return sayMed();
    /* шкал в разделах нет или дневник пуст: сравнивать нечего, одна строка */
    if(['scale','pair','mark','top','helps','advise','choose','unknown','trend'].indexOf(q.ask)>=0&&(!env.metrics.length||!env.N)){
      if(!env.N) return reply([TEXT.noRecords],[],null);
      /* шкал нет, а отметки есть: «Шкал пока нет, сравнить не с чем. Отмечена только «Зарядка»: 93 дня из 292 с записями.» (19.2) */
      return reply([TEXT.noScales].concat(marksLine()),[],null);
    }
    /* шкалы и записи есть, отметок нет совсем: на «покажи связи» и «что помогает» одна строка */
    if(['top','helps'].indexOf(q.ask)>=0&&noMarks()) return reply([TEXT.noMarks],[],null);
    switch(q.ask){
      case 'scale':
        if(q.follow&&ctx&&ctx.fid&&ctx.kind!=='freq') return sayPair(ctx.fid,q.mk,q.sk||ctx.sk,per);
        if(!metric(q.mk)) return null;
        sk=skOf(q.mk,q.sk);
        /* в названном разделе шкалы нет: говорим это и спрашиваем, какой взять */
        if(!q.follow&&sk&&!scope(q.mk,sk)) return saySection({kind:'scale',mk:q.mk,sk:defSk(q.mk),period:per},sk);
        return sayScale(q.mk,sk||(q.follow&&ctx?ctx.sk:null),per);
      case 'pair':
        if(!metric(q.mk)) return null;
        sk=skOf(q.mk,q.sk);
        if(sk&&!scope(q.mk,sk)&&feat(q.fid,defSk(q.mk))) return saySection({kind:'pair',fid:q.fid,mk:q.mk,sk:defSk(q.mk),period:per},sk);
        return sayPair(q.fid,q.mk,sk,per);
      case 'mark':
        if(q.follow&&ctx&&ctx.mk) return sayPair(q.fid,ctx.mk,ctx.sk,per);
        if(q.follow&&ctx&&ctx.kind==='freq') return sayFreq(q.fid,per);
        return sayMark(q.fid,per);
      case 'freq': return sayFreq(q.fid,per);
      case 'top': return sayTop(per);
      case 'how': return reply([TEXT.howBot],[openBtn(ctx)],ctx);
      case 'med': return sayMed(q);
      case 'helps': return choice([TEXT.helps],scaleAll(per));
      case 'advise': return sayAdvise(q,per);
      case 'choose': return sayChoose(q,per);
      case 'unknown': return sayUnknown(q,per,q.follow?ctx:null);
      case 'cooc': return sayCooc(q.fid,per);
      case 'trend':
        if(q.fid) return own(q.fid)?sayTrendMark(q.fid,per):null;
        if(q.mk){if(!metric(q.mk)) return null;sk=skOf(q.mk,q.sk);return sayTrend(q.mk,sk&&scope(q.mk,sk)?sk:defSk(q.mk),per)}
        if(!ctx) return null;
        if(ctx.kind==='scale'||ctx.kind==='pair'&&!ctx.fid) return sayTrend(ctx.mk,ctx.sk,q.period||ctx.period);
        if(ctx.kind==='mark'||ctx.kind==='freq') return sayTrendMark(ctx.fid,q.period||ctx.period);
        if(ctx.kind==='pair') return sayTrend(ctx.mk,ctx.sk,q.period||ctx.period);
        return reply([TEXT.which],scaleAll(q.period||ctx.period).map(function(x){x.q.ask='trend';return x}).slice(0,4),ctx);
    }
    if(!ctx) return null;
    switch(q.ask){
      case 'why': return sayWhy(ctx);
      case 'days': return sayDays(ctx,q.skip||0);
      case 'more': return sayDays(ctx,ctx.skip||0);
      case 'periods': return sayPeriods(ctx);
      case 'detail': return sayDetail(ctx);
      case 'section': return saySection(q.period?{kind:ctx.kind,mk:ctx.mk,sk:ctx.sk,fid:ctx.fid,period:q.period}:ctx,q.sk);
      case 'advice': return sayAdvice(ctx);
      case 'good': return sayGood(ctx);
      case 'norm': return sayNorm(ctx);
      case 'periodMiss': return reply([TEXT.periodAsk],perBtns(ctx.period||{kind:'all'}),ctx);
      case 'period':
        if(ctx.kind==='pair') return sayPair(ctx.fid,ctx.mk,ctx.sk,q.period);
        if(ctx.kind==='scale') return sayScale(ctx.mk,ctx.sk,q.period);
        if(ctx.kind==='mark') return sayMark(ctx.fid,q.period);
        if(ctx.kind==='freq') return sayFreq(ctx.fid,q.period);
        return sayTop(q.period);
    }
    return null;
  }
  return {span:span,family:family,row:row,pair:pair,byScale:byScale,byMark:byMark,pairStats:pairStats,listStats:listStats,table:table,answer:answer,
    reset:function(){cache={};devs={}}};
}
/* таблица → текст CSV, как у «Скачать данные»: «;», BOM и перевод строки \r\n, чтобы Excel и Numbers сразу открыли по колонкам.
   Число пишется с запятой и обычным минусом без кавычек — его читают числом; текст с «;», кавычкой, переводом строки или с =, +, -, @ в начале — в кавычках */
function csv(rows){
  function cell(v){
    if(v==null) return '';
    if(typeof v==='number') return String(v).replace('.',',');
    v=String(v);
    return /[";\n\r]/.test(v)||/^[=+\-@]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;
  }
  return '\uFEFF'+rows.map(function(r){return r.map(cell).join(';')}).join('\r\n');
}
var api={make:make,TEXT:TEXT,csv:csv};
if(typeof module==='object'&&module.exports)module.exports=api;else root.DayLinksAnswers=api;
})(typeof window!=='undefined'?window:globalThis);
