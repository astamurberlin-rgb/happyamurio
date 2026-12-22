/* Amurio Day · «Связи»: расчёт и фразы. Без экрана и без записей: на входе ряды по дням, на выходе числа и готовые фразы.
   Этим файлом пользуются слой ответов (links-answers.js), экран «Связи», бот и проверки.
   Два факта о паре «отметка и шкала», и ни один не назван причиной:
   · «По периодам» — когда отметка появилась, стала чаще или пропала и как в это время шла шкала (pairStory, together);
   · «По дням» — отличаются ли дни с отметкой от соседних дней без неё (deviations, compare, adjust, byDaysText).
   Во фразах нет слов «влияет», «помогает», «мешает», «из-за», оценок и советов.
   Ряд отметки: true — стояла, false — запись есть, а отметки нет, null — неизвестно; у занятия со временем — минуты или null.
   У счётчика нажатий ('num') — сколько раз в день: 0, если записи есть, а нажатий нет, null — неизвестно (Астамур, 22.12.2026).
   Ряд шкалы: оценка дня или null. Границы (K) выбраны в Amurio, это не научные нормы. */
(function(root){
'use strict';
/* ── статистика и слова частоты: перенесены из модуля «Связей» в index.html без изменений ── */
function mean(a){return a.length?a.reduce(function(s,x){return s+x},0)/a.length:null}
function median(a){var s=a.slice().sort(function(x,y){return x-y});return s.length?s[Math.floor(s.length/2)]:null}
function ranks(a){
  var idx=a.map(function(v,i){return [v,i]}).sort(function(p,q){return p[0]-q[0]}),r=new Array(a.length);
  for(var i=0;i<idx.length;){var j=i;while(j+1<idx.length&&idx[j+1][0]===idx[i][0])j++;
    var avg=(i+j)/2+1;for(var k=i;k<=j;k++)r[idx[k][1]]=avg;i=j+1}
  return r;
}
function pearson(x,y){
  var n=x.length,mx=mean(x),my=mean(y),sxy=0,sxx=0,syy=0;
  for(var i=0;i<n;i++){sxy+=(x[i]-mx)*(y[i]-my);sxx+=(x[i]-mx)*(x[i]-mx);syy+=(y[i]-my)*(y[i]-my)}
  return sxx&&syy?sxy/Math.sqrt(sxx*syy):0;
}
function spearman(x,y){return pearson(ranks(x),ranks(y))}
function gammaln(x){var c=[76.18009172947146,-86.50532032941677,24.01409824083091,-1.231739572450155,.1208650973866179e-2,-.5395239384953e-5];
  var y=x,t=x+5.5;t-=(x+.5)*Math.log(t);var s=1.000000000190015;for(var j=0;j<6;j++)s+=c[j]/++y;return -t+Math.log(2.5066282746310005*s/x)}
function betacf(a,b,x){var qab=a+b,qap=a+1,qam=a-1,c=1,d=1-qab*x/qap,F=1e-30;if(Math.abs(d)<F)d=F;d=1/d;var h=d;
  for(var m=1;m<=200;m++){var m2=2*m,aa=m*(b-m)*x/((qam+m2)*(a+m2));d=1+aa*d;if(Math.abs(d)<F)d=F;c=1+aa/c;if(Math.abs(c)<F)c=F;d=1/d;h*=d*c;
    aa=-(a+m)*(qab+m)*x/((a+m2)*(qap+m2));d=1+aa*d;if(Math.abs(d)<F)d=F;c=1+aa/c;if(Math.abs(c)<F)c=F;d=1/d;var del=d*c;h*=del;if(Math.abs(del-1)<3e-7)break}
  return h}
function ibeta(a,b,x){if(x<=0)return 0;if(x>=1)return 1;
  var bt=Math.exp(gammaln(a+b)-gammaln(a)-gammaln(b)+a*Math.log(x)+b*Math.log(1-x));
  return x<(a+1)/(a+b+2)?bt*betacf(a,b,x)/a:1-bt*betacf(b,a,1-x)/b}
/* двусторонний p для коэффициента r при n наблюдениях */
function pOfR(r,n){var df=n-2;if(df<1)return 1;var t2=r*r*df/Math.max(1e-12,1-r*r);return ibeta(df/2,.5,df/(df+t2))}
function shift1(a){return a.map(function(_,i){return i>0?a[i-1]:null})}
function bh(list){
  var T=list.filter(function(f){return f.p!=null}).sort(function(a,b){return a.p-b.p}),m=T.length,prev=1;
  for(var k=m-1;k>=0;k--){prev=Math.min(prev,T[k].p*m/(k+1));T[k].q=prev}
}
function fmtH(min){var H=Math.floor(min/60),M=Math.round((min-H*60)/5)*5;if(M===60){H++;M=0}
  return (H?H+' ч':'')+(H&&M?' ':'')+(M||!H?M+' мин':'')}
/* «1 раз», «2 раза», «5 раз», в среднем — «2,8 раза» */
function fmtN(v){var n=Math.round(v*10)/10,d=n%10,h=n%100;
  return String(n).replace('.',',')+' '+(n%1||(d>=2&&d<=4&&!(h>=12&&h<=14))?'раза':'раз')}
/* сколько за день: у занятия время, у счётчика нажатий — раз */
function amt(kind,v){return kind==='num'?fmtN(v):fmtH(v)}
/* счётчик нажатий: «в среднем 2,8 раза в день», а если стоял не каждый день — и сколько дней: «…, 116 дней из 175 с записями» */
function perDay(v,on,known){return 'в среднем '+fmtN(v)+' в день'+(on<known?', '+days(on)+' из '+known+' с записями':'')}
/* «больше 2 раз», «больше 1 раза», «больше 4 ч» */
function over(kind,v){return 'больше '+(kind==='num'?v+' '+(v%10===1&&v%100!==11?'раза':'раз'):fmtH(v))}
var FREQ=['нет','редко','иногда','часто','регулярно'];
/* окно булевых значений (null — день без записи) → слово */
function freqWord(win,raw){
  var got=win.filter(function(x){return x!=null});
  if(got.length<4) return null;
  var on=got.filter(Boolean).length, p=on/got.length;
  if(!on) return 'нет';   // не отмечал — значит «нет»
  /* серии подряд: сколько отметок пришлось на серии от 3 дней и есть ли паузы от 3 дней */
  var run=0,gap=0,maxGap=0,inLong=0,longRuns=0;
  got.concat([false]).forEach(function(x){
    if(x){run++;gap=0} else { if(run>=3){inLong+=run;longRuns++} run=0; gap++; maxGap=Math.max(maxGap,gap) }
  });
  if(p>=.8&&maxGap<=2) return 'регулярно';
  /* серии с паузами: внутри считается отдельно (raw — 'цикл'), но словом это тоже «иногда» */
  if(p>=.25&&p<.75&&longRuns>=2&&inLong/on>=.75&&maxGap>=3) return raw?'цикл':'иногда';
  if(p>=.5) return 'часто';
  if(p>=.2) return 'иногда';
  return 'редко';
}
var AMT=['меньше обычного','обычно','больше обычного'];
function amtWord(win,norm){
  var got=win.filter(function(x){return x!=null});
  if(got.length<4) return null;
  var m=got.reduce(function(a,b){return a+b},0)/got.length;
  if(m>norm*1.15) return 'больше обычного';
  if(m<norm*.85) return 'меньше обычного';
  return 'обычно';
}
/* series: массив значений по дням (bool/число/null); kind 'tag'|'cnt'
   → [{a,b,word}] индексы включительно */
function phasesOf(series,kind,half,minLen){
  half=half||4; minLen=minLen||7;
  var norm=null;
  if(kind==='cnt'){var s=series.filter(function(x){return x!=null}).sort(function(a,b){return a-b});norm=s[Math.floor(s.length/2)]||1}
  var words=series.map(function(_,i){
    var win=series.slice(Math.max(0,i-half),i+half+1);
    if(kind!=='tag') return amtWord(win,norm);
    /* серии видны только в широком окне, частота — в узком */
    var wide=freqWord(series.slice(Math.max(0,i-7),i+8),true);
    return wide==='цикл'?'иногда':freqWord(win);
  });
  for(var i=0;i<words.length;i++) if(words[i]==null) words[i]=words[i-1]||words.find(function(w){return w});
  var runs=[];
  words.forEach(function(w,i){ var r=runs[runs.length-1]; if(r&&r.word===w) r.b=i; else runs.push({a:i,b:i,word:w}) });
  /* короткие куски поглощает более длинный сосед */
  var changed=true;
  while(changed&&runs.length>1){
    changed=false;
    var k=-1,len=1e9;
    runs.forEach(function(r,j){var l=r.b-r.a+1; if(l<minLen&&l<len){len=l;k=j}});
    if(k>=0){
      var L=runs[k-1],R=runs[k+1],to;
      if(!L) to=R; else if(!R) to=L; else to=(L.b-L.a)>=(R.b-R.a)?L:R;
      if(to===L) L.b=runs[k].b; else R.a=runs[k].a;
      runs.splice(k,1); changed=true;
      for(var j=runs.length-1;j>0;j--) if(runs[j].word===runs[j-1].word){runs[j-1].b=runs[j].b;runs.splice(j,1)}
    }
  }
  if(kind==='tag'){
    /* слово периода сверяется с тем, что в нём на самом деле: ни одной отметки — «нет», хоть одна — не «нет» */
    runs.forEach(function(r){ var seg=series.slice(r.a,r.b+1),on=seg.some(function(x){return x===true}),known=seg.some(function(x){return x!=null});
      if(r.word==='нет'&&on) r.word='редко'; else if(r.word!=='нет'&&!on&&known) r.word='нет' });
    for(var q=runs.length-1;q>0;q--) if(runs[q].word===runs[q-1].word){runs[q-1].b=runs[q].b;runs.splice(q,1)}
  }
  return runs;
}
function plural(n,f){var a=n%10,b=n%100;return f[(a===1&&b!==11)?0:(a>=2&&a<=4&&(b<10||b>=20))?1:2]}
/* ── расчёт и фразы «Связей» ──
   Границы: W — сколько соседних дней берётся с каждой стороны; MIN_NEAR — сколько соседних оценок нужно, чтобы у дня был «обычный уровень»;
   MIN_RUN — короче этого уровень шкалы не считается отдельной ступенью; PLATEAU — от скольких дней говорим «держалась около»;
   MIN_PHASE — короче этого период отметки сливается с соседним; SILENCE — перерыв в отметках, который становится отдельным периодом;
   NEAR_SHARE — периоды с близкой частотой сливаются; MAX_PERIODS — периодов не больше; MIN_RATE — от скольких отметок называем частоту;
   MIN_OBS и MIN_GROUP — сколько нужно дней с оценкой и дней в каждой группе для сравнения по дням; SMALL — меньше этого «вывод может поменяться»;
   Q_MAX — граница q после поправки на число сравнений; MIN_DELTA — разница меньше этой доли шага не считается заметной;
   HALF — до половины шага «чуть выше», дальше «выше»; SMIN и SMAX — края плавной шкалы. */
var K={W:14,MIN_NEAR:6,MIN_RUN:21,PLATEAU:28,MIN_PHASE:21,SILENCE:28,NEAR_SHARE:.25,MAX_PERIODS:4,MIN_RATE:3,MIN_OBS:14,MIN_GROUP:5,SMALL:14,Q_MAX:.10,MIN_DELTA:.1,HALF:.5,SMIN:1,SMAX:7};
var MONG=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
var DAYW=['день','дня','дней'];

/* ── шкала: её слова, шаг и место оценки среди слов ── */
var DEFAULT_W=['совсем нет','мало','средне','заметно','очень'];
function isStep(m){return !!m&&m.lo!=null&&m.hi!=null}
function clamp(v,a,b){return Math.max(a,Math.min(b,v))}
function wordsOf(m){return m.w&&m.w.length>=2?m.w:DEFAULT_W}
function stepOf(m){return isStep(m)?1:(K.SMAX-K.SMIN)/(wordsOf(m).length-1)}
function wordIndex(m,v){
  if(isStep(m)) return Math.round(clamp(v,m.lo,m.hi))+0;
  var n=wordsOf(m).length;
  return clamp(Math.round((v-K.SMIN)/(K.SMAX-K.SMIN)*(n-1)),0,n-1);
}
function numTxt(m,v){v=Math.round(v)+0;return v>0&&isStep(m)&&m.lo<0&&m.hi>0?'+'+v:(v<0?'−'+(-v):String(v))}
function wordAt(m,k){
  if(!isStep(m)) return String(wordsOf(m)[k]);
  var w=(m.w||[])[k-m.lo];return w&&String(w).trim()?String(w).trim():numTxt(m,k);
}
function q(m,k){return '«'+wordAt(m,k)+'»'}
function medianTrue(a){var s=a.slice().sort(function(x,y){return x-y}),n=s.length;return !n?null:(n%2?s[(n-1)/2]:(s[n/2-1]+s[n/2])/2)}
function medianUpper(a){var s=a.slice().sort(function(x,y){return x-y});return s.length?s[Math.floor(s.length/2)]:null}
function dateText(iso,today){var p=String(iso).split('-');return (+p[2])+' '+MONG[p[1]-1]+(p[0]===String(today).slice(0,4)?'':' '+p[0])}
function days(n){return n+' '+plural(n,DAYW)}

/* ── ход шкалы в периоде: около каких слов она держалась (ступени), фраза о ходе и плато в конце ── */
function course(m,y,a,b,dates,today){
  var i,j,n=0;
  for(i=a;i<=b;i++) if(y[i]!=null) n++;
  if(n<3) return {text:null,plateau:null,runs:[]};
  var runs=[];
  for(i=a;i<=b;i++){
    var w=[];
    for(j=Math.max(a,i-K.W);j<=Math.min(b,i+K.W);j++) if(y[j]!=null) w.push(y[j]);
    if(w.length<K.MIN_NEAR) continue;
    var k=wordIndex(m,medianTrue(w)),last=runs[runs.length-1];
    if(last&&last.k===k) last.b=i; else runs.push({a:i,b:i,k:k});
  }
  function glue(){for(var t=runs.length-1;t>0;t--) if(runs[t].k===runs[t-1].k){runs[t-1].b=runs[t].b;runs.splice(t,1)}}
  while(runs.length>1){
    var s=0;
    for(i=1;i<runs.length;i++) if(runs[i].b-runs[i].a<runs[s].b-runs[s].a) s=i;
    if(runs[s].b-runs[s].a+1>=K.MIN_RUN) break;
    var L=runs[s-1],R=runs[s+1],to=!L?R:!R?L:((L.b-L.a)>=(R.b-R.a)?L:R);
    if(to===L) L.b=runs[s].b; else R.a=runs[s].a;
    runs.splice(s,1);glue();
  }
  runs.forEach(function(r){var v=[];for(var t=r.a;t<=r.b;t++) if(y[t]!=null) v.push(y[t]);if(v.length) r.k=wordIndex(m,medianTrue(v))});
  glue();
  if(!runs.length){var all=[],fa=-1,fb=-1;for(i=a;i<=b;i++) if(y[i]!=null){all.push(y[i]);if(fa<0)fa=i;fb=i}
    var ka=wordIndex(m,medianTrue(all));return {text:'держалась около '+q(m,ka),plateau:null,runs:[{a:fa,b:fb,k:ka}]}}
  if(runs.length===1) return {text:'держалась около '+q(m,runs[0].k),plateau:null,runs:runs};
  var ks=runs.map(function(r){return r.k}),first=ks[0],lst=ks[ks.length-1],up=true,dn=true;
  for(i=0;i<ks.length-1;i++){if(!(ks[i]<ks[i+1])) up=false;if(!(ks[i]>ks[i+1])) dn=false}
  if(first!==lst){
    var tail=runs[runs.length-1];
    return {text:(up||dn?'':'в целом ')+(lst>first?'повышалась':'снижалась')+': от '+q(m,first)+' к '+q(m,lst),
            plateau:tail.b-tail.a+1>=K.PLATEAU?'С '+dateText(dates[tail.a],today)+' держалась около '+q(m,lst)+'.':null,runs:runs};
  }
  var hi=Math.max.apply(null,ks),lo=Math.min.apply(null,ks);
  if(hi>first&&lo===first) return {text:'поднималась до '+q(m,hi)+' и вернулась к '+q(m,first),plateau:null,runs:runs};
  if(lo<first&&hi===first) return {text:'опускалась до '+q(m,lo)+' и вернулась к '+q(m,first),plateau:null,runs:runs};
  return {text:'колебалась между '+q(m,lo)+' и '+q(m,hi),plateau:null,runs:runs};
}

/* ── слово частоты для полосы графика и кнопок под ним — по числу дней с отметкой в неделю, теми же ступенями, что у фразы rate():
   реже раза в неделю — «редко»; раз, 1–2 или 2 дня — «иногда»; от 2–3 до 3–4 дней — «часто»; 4, 4–5 или 5 дней — «очень часто»; от 5–6 дней — «постоянно».
   Слово не спорит с числом в рассказе: у одной фразы частоты всегда одно слово. Ступень не шире четверти всех дней (NEAR_SHARE),
   а соседние периоды с отметкой отличаются не меньше чем на четверть, поэтому слова у них разные (tagPeriods следит за этим в конце) ── */
function rateWord(on,known){
  if(!on||!known) return 'нет';
  /* одна-две отметки: частоту не называем, как и в рассказе */
  if(on<K.MIN_RATE) return 'редко';
  var w=7*on/known;
  return w<.75?'редко':w<2.25?'иногда':w<3.75?'часто':w<5.25?'очень часто':'постоянно';
}

/* подпись частоты на кнопках и полосах графика — дни в неделю, а не слово (Астамур, 17.12.2026): ступени те же, что у rateWord */
var RATE_LABEL={'нет':'нет','редко':'до 1','иногда':'1–2','часто':'3','очень часто':'4–5','постоянно':'6–7'};
var RATE_LONG={'нет':'отметки не было','редко':'реже 1 дня в неделю','иногда':'1–2 дня в неделю','часто':'примерно 3 дня в неделю','очень часто':'4–5 дней в неделю','постоянно':'6–7 дней в неделю'};
function rateLabel(w){return RATE_LABEL[w]||w}
function rateLong(w){return RATE_LONG[w]||w}

/* ── периоды отметки: долгий перерыв — отдельный период, дальше деление там, где отметка стала заметно чаще или реже ── */
function tagPeriods(raw,a,b){
  var i,known=[],marks=[],pos={};
  for(i=a;i<=b;i++) if(raw[i]!=null){pos[i]=known.length;known.push(i);if(raw[i]===true) marks.push(i)}
  if(!known.length) return [];
  function cnt(p){var on=0,kn=0;for(var t=p.a;t<=p.b;t++) if(raw[t]!=null){kn++;if(raw[t]===true) on++}return [on,kn]}
  function share(p){var c=cnt(p);return c[1]?c[0]/c[1]:0}
  function finish(list){
    list.forEach(function(p){
      var c=cnt(p);p.on=c[0];p.known=c[1];p.share=c[1]?c[0]/c[1]:0;p.none=!c[0];
      if(p.on===1) for(var u=p.a;u<=p.b;u++) if(raw[u]===true){p.day=u;break}
      var run=0,runs=0,inLong=0;
      for(var t=p.a;t<=p.b+1;t++){
        if(t<=p.b&&raw[t]==null) continue;
        if(t<=p.b&&raw[t]===true) run++; else {if(run>=3){runs++;inLong+=run}run=0}
      }
      p.series=p.on>0&&p.on/p.known<.5&&runs>=2&&inLong/p.on>=.75;
      p.word=rateWord(p.on,p.known);
    });
    return list;
  }
  if(!marks.length) return finish([{a:a,b:b}]);
  var gaps=[];for(i=0;i<marks.length-1;i++) gaps.push(pos[marks[i+1]]-pos[marks[i]]);
  var sg=gaps.slice().sort(function(x,y){return x-y});
  var med=sg.length?medianTrue(sg):0,p90=sg.length?sg[Math.ceil(.9*sg.length)-1]:0;
  var thr=Math.max(K.SILENCE,3*med,1.5*p90),sil=[];
  if(pos[marks[0]]>=thr) sil.push([a,marks[0]-1]);
  for(i=0;i<marks.length-1;i++) if(gaps[i]-1>=thr) sil.push([marks[i]+1,marks[i+1]-1]);
  if(known.length-1-pos[marks[marks.length-1]]>=thr) sil.push([marks[marks.length-1]+1,b]);
  var parts=[],cur=a;
  sil.forEach(function(s){if(s[0]>cur) parts.push({a:cur,b:s[0]-1});parts.push({a:s[0],b:s[1],sil:true});cur=s[1]+1});
  if(cur<=b) parts.push({a:cur,b:b});
  var all=phasesOf(raw,'tag'),res=[];
  parts.forEach(function(st){
    if(st.sil){res.push(st);return}
    var ph=all.filter(function(p){return p.b>=st.a&&p.a<=st.b&&p.word}).map(function(p){return {a:Math.max(p.a,st.a),b:Math.min(p.b,st.b)}});
    if(!ph.length) ph=[{a:st.a,b:st.b}];
    ph[0].a=st.a;ph[ph.length-1].b=st.b;
    while(ph.length>1){
      var s=0,k;
      for(k=1;k<ph.length;k++) if(ph[k].b-ph[k].a<ph[s].b-ph[s].a) s=k;
      if(ph[s].b-ph[s].a+1<K.MIN_PHASE){
        var Li=s>0?s-1:-1,Ri=s+1<ph.length?s+1:-1;
        var to=Li<0?Ri:Ri<0?Li:(Math.abs(share(ph[s])-share(ph[Li]))<=Math.abs(share(ph[s])-share(ph[Ri]))?Li:Ri);
        var lo=Math.min(s,to),hi=Math.max(s,to);
        ph[lo].b=ph[hi].b;ph.splice(hi,1);continue;
      }
      var best=0,bd=Infinity;
      for(k=0;k<ph.length-1;k++){var d=Math.abs(share(ph[k])-share(ph[k+1]));if(d<bd){bd=d;best=k}}
      if(bd<K.NEAR_SHARE){ph[best].b=ph[best+1].b;ph.splice(best+1,1);continue}
      break;
    }
    ph.forEach(function(p){res.push(p)});
  });
  while(res.length>K.MAX_PERIODS){
    var bk=-1,bdd=Infinity,k2;
    for(k2=0;k2<res.length-1;k2++) if(!res[k2].sil&&!res[k2+1].sil){var d2=Math.abs(share(res[k2])-share(res[k2+1]));if(d2<bdd){bdd=d2;bk=k2}}
    if(bk>=0){res[bk]={a:res[bk].a,b:res[bk+1].b};res.splice(bk+1,1);continue}
    var sk=-1;
    for(k2=0;k2<res.length;k2++) if(res[k2].sil&&(sk<0||res[k2].b-res[k2].a<res[sk].b-res[sk].a)) sk=k2;
    var l2=sk>0?sk-1:sk,h2=sk+1<res.length?sk+1:sk;
    res.splice(l2,h2-l2+1,{a:res[l2].a,b:res[h2].b});
  }
  for(i=0;i<res.length-1;i++){
    var A=res[i],B=res[i+1],an=!cnt(A)[0],bn=!cnt(B)[0],t;
    if(an&&!bn){for(t=B.a;t<=B.b;t++) if(raw[t]===true) break;A.b=t-1;B.a=t}
    else if(bn&&!an){for(t=A.b;t>=A.a;t--) if(raw[t]===true) break;A.b=t;B.a=t+1}
  }
  /* слияния и сдвиг границ у периодов без отметки меняют доли: соседние периоды с отметкой, которые теперь отличаются
     меньше чем на четверть или называются одним словом частоты, — один период («стала заметно чаще или реже» выполняется всегда) */
  for(;;){
    var near=-1,nd=Infinity;
    for(i=0;i<res.length-1;i++){
      var ca=cnt(res[i]),cb=cnt(res[i+1]);
      if(!ca[0]||!cb[0]) continue;
      var dd=Math.abs(ca[0]/ca[1]-cb[0]/cb[1]);
      if((dd<K.NEAR_SHARE||rateWord(ca[0],ca[1])===rateWord(cb[0],cb[1]))&&dd<nd){nd=dd;near=i}
    }
    if(near<0) break;
    res[near]={a:res[near].a,b:res[near+1].b};res.splice(near+1,1);
  }
  return finish(res.map(function(p){return {a:p.a,b:p.b}}));
}

/* ── периоды занятия со временем и счётчика нажатий: деление там, где времени или нажатий в день стало заметно больше или меньше ── */
function cntPeriods(raw,a,b,kind){
  var i,vals=[];
  for(i=a;i<=b;i++) if(raw[i]!=null) vals.push(raw[i]);
  if(!vals.length) return [];
  var norm=medianTrue(vals)||1;
  function mu(p){var v=[];for(var t=p.a;t<=p.b;t++) if(raw[t]!=null) v.push(raw[t]);return v.length?mean(v):null}
  var ph=phasesOf(raw,'cnt').filter(function(p){return p.b>=a&&p.a<=b&&p.word}).map(function(p){return {a:Math.max(p.a,a),b:Math.min(p.b,b)}})
    .filter(function(p){return mu(p)!=null});
  if(!ph.length) ph=[{a:a,b:b}];
  ph[0].a=a;ph[ph.length-1].b=b;
  for(i=0;i<ph.length-1;i++) ph[i].b=ph[i+1].a-1;
  function dist(x,y){return Math.abs(mu(x)-mu(y))/norm}
  while(ph.length>1){
    var s=0,k;
    for(k=1;k<ph.length;k++) if(ph[k].b-ph[k].a<ph[s].b-ph[s].a) s=k;
    if(ph[s].b-ph[s].a+1<K.MIN_PHASE){
      var Li=s>0?s-1:-1,Ri=s+1<ph.length?s+1:-1;
      var to=Li<0?Ri:Ri<0?Li:(dist(ph[s],ph[Li])<=dist(ph[s],ph[Ri])?Li:Ri);
      var lo=Math.min(s,to),hi=Math.max(s,to);
      ph[lo].b=ph[hi].b;ph.splice(hi,1);continue;
    }
    var same=-1;
    for(k=0;k<ph.length-1;k++) if(amt(kind,mu(ph[k]))===amt(kind,mu(ph[k+1]))){same=k;break}
    if(same>=0){ph[same].b=ph[same+1].b;ph.splice(same+1,1);continue}
    var best=0,bd=Infinity;
    for(k=0;k<ph.length-1;k++){var d=dist(ph[k],ph[k+1]);if(d<bd){bd=d;best=k}}
    if(bd<K.NEAR_SHARE||ph.length>K.MAX_PERIODS){ph[best].b=ph[best+1].b;ph.splice(best+1,1);continue}
    break;
  }
  /* счётчик нажатий: у границы с периодом, где нажатий не было, несколько дней могли попасть не на ту сторону —
     граница встаёт на первое или последнее нажатие, чтобы «отметки не было» было правдой */
  if(kind==='num') for(i=0;i<ph.length-1;i++){
    var A=ph[i],B=ph[i+1],t,f=A.a,l=B.b;
    while(f<=A.b&&!(raw[f]>0)) f++;
    while(l>=B.a&&!(raw[l]>0)) l--;
    if(f>A.a&&A.b-f<K.MIN_NEAR){A.b=f-1;B.a=f}
    else if(l<B.b&&l-B.a<K.MIN_NEAR){A.b=l;B.a=l+1}
    else if(mu(A)===0){for(t=B.a;t<=B.b;t++) if(raw[t]>0) break;A.b=t-1;B.a=t}
    else if(mu(B)===0){for(t=A.b;t>=A.a;t--) if(raw[t]>0) break;A.b=t;B.a=t+1}
  }
  /* подпись периода на графике — само среднее: «35 мин», «1 ч 35 мин», «2,8 раза» */
  ph.forEach(function(p){p.mu=mu(p);p.share=p.mu/norm;p.on=0;p.known=0;
    for(var t=p.a;t<=p.b;t++) if(raw[t]!=null){p.known++;if(raw[t]>0) p.on++}
    p.none=kind==='num'&&!p.mu;p.word=p.none?'нет':amt(kind,p.mu)});
  return ph;
}
function markPeriods(kind,raw,a,b){return kind==='tag'?tagPeriods(raw,a,b):cntPeriods(raw,a,b,kind)}

/* ── частота числом: «каждый день», «2–3 дня в неделю», «примерно 2 дня в месяц»; мало отметок или дней — null, тогда говорим только число ── */
function rate(on,known){
  if(on<K.MIN_RATE||known<14) return null;
  if(on===known) return 'каждый день';
  var w=7*on/known;
  if(w>=6.25) return 'почти каждый день';
  function num(x,unit){
    var lo=Math.floor(x),fr=x-lo;
    if(fr<.25||fr>=.75){var n=fr<.25?lo:lo+1;return n===1?'примерно раз в '+unit:'примерно '+n+' '+plural(n,DAYW)+' в '+unit}
    return lo+'–'+(lo+1)+' '+plural(lo+1,DAYW)+' в '+unit;
  }
  if(w>=.75) return num(w,'неделю');
  var m=30*on/known;
  return m>=.75?num(m,'месяц'):null;
}

/* ── фраза об отметке в периоде: появилась, стояла чаще или реже, не было ── */
function markClause(kind,ps,i,dates,today){
  var P=ps[i],one=ps.length===1,prev=i?ps[i-1]:null,D=dateText(dates[P.a],today);
  if(kind==='cnt'){
    var A='в среднем '+fmtH(P.mu)+' в день';
    if(one) return 'Весь период на занятие уходило '+A;
    if(!i) return 'Сначала времени уходило '+A;
    return 'С '+D+' времени уходило '+(P.mu>prev.mu?'больше':'меньше')+': '+A;
  }
  if(P.none){
    if(one) return 'Весь период отметки не было';
    return !i?'До '+dateText(dates[P.b],today)+' отметки не было':'С '+D+' отметки не было';
  }
  if(kind==='num'){
    var T=perDay(P.mu,P.on,P.known);
    if(one) return 'Весь период отметка стояла '+T;
    if(!i) return 'Сначала отметка стояла '+T;
    return 'С '+D+' отметка '+(prev.none?(i===1?'появилась':'снова появилась'):'стояла '+(P.mu>prev.mu?'чаще':'реже'))+': '+T;
  }
  /* отметка была один раз: «Отметка была один раз: 1 декабря 2025.» (Астамур, 17.12.2026) */
  if(P.on===1&&P.day!=null) return (one||i&&P.day===P.a?'':!i?'Сначала ':'С '+D+' ')+(one||i&&P.day===P.a?'Отметка была один раз: ':'отметка была один раз: ')+dateText(dates[P.day],today);
  var C=days(P.on)+' из '+P.known+' с записями',r=rate(P.on,P.known);
  var F=P.series?'сериями по несколько дней подряд: '+C:(r?r+': '+C:(P.known>=14?'всего ':'')+C);
  /* период один: «Весь период» — только с частотой или сериями; голое число без него («Отметка стояла 1 день из 3 с записями») */
  if(one) return (r||P.series?'Весь период отметка стояла ':'Отметка стояла ')+F;
  if(!i) return 'Сначала отметка стояла '+F;
  if(prev.none){
    var W=i===1?'появилась':'снова появилась';
    return P.on<K.MIN_RATE?'С '+D+' отметка '+W+': '+C:'С '+D+' отметка '+W+' и стояла '+F;
  }
  return 'С '+D+' отметка стояла '+(P.share>prev.share?'чаще':'реже')+', '+F;
}

/* те же факты об отметке без вводных слов: для «Истории по периодам» под графиком */
function markFacts(kind,P){
  if(P.none) return 'Отметки не было';
  if(kind==='num') return cap(perDay(P.mu,P.on,P.known));
  if(kind!=='tag') return 'В среднем '+fmtH(P.mu)+' в день';
  if(P.on===1&&P.day!=null) return 'Отметка была один раз';
  var C=days(P.on)+' из '+P.known+' с записями',r=rate(P.on,P.known);
  return cap(P.series?'сериями по несколько дней подряд: '+C:(r?r+': '+C:(P.known>=14?'всего ':'')+C));
}

/* ── подпись периода и рассказ о паре ── */
var MONP=['январе','феврале','марте','апреле','мае','июне','июле','августе','сентябре','октябре','ноябре','декабре'];
/* период: {kind:'all'} | {kind:'last',n:30} | {kind:'dates',from:'ГГГГ-ММ-ДД',to:'ГГГГ-ММ-ДД'} */
function periodLabel(period,today){
  if(period.kind==='all') return 'за всё время';
  /* «за полгода» и «за год» в вопросе — 182 и 365 дней до сегодня */
  if(period.kind==='last'&&period.n===182) return 'за последние полгода';
  if(period.kind==='last'&&period.n===365) return 'за последний год';
  if(period.kind==='last') return plural(period.n,['за последний ','за последние ','за последние '])+days(period.n);
  var f=period.from,t=period.to;
  if(f===t) return 'за '+dateText(f,today);
  if(f.slice(0,7)===t.slice(0,7)){
    var next=new Date(Date.UTC(+t.slice(0,4),t.slice(5,7)-1,+t.slice(8)+1)).getUTCDate();
    if(+f.slice(8)===1&&next===1) return 'в '+MONP[f.slice(5,7)-1]+(f.slice(0,4)===String(today).slice(0,4)?'':' '+f.slice(0,4));
    return 'с '+(+f.slice(8))+' по '+dateText(t,today);
  }
  /* год целиком: «в 2025 году» */
  if(f.slice(0,4)===t.slice(0,4)&&f.slice(5)==='01-01'&&t.slice(5)==='12-31') return 'в '+f.slice(0,4)+' году';
  /* концы в разных годах: год стоит у обеих дат */
  if(f.slice(0,4)!==t.slice(0,4)) return 'с '+dateText(f,'')+' по '+dateText(t,'');
  /* один год: год, если он не текущий, стоит один раз, в конце */
  return 'с '+dateText(f,f)+' по '+dateText(t,today);
}
/* подпись по номерам дней, когда период не назван: весь дневник, последние 7, 14, 30 или 90 дней, иначе даты */
function rangeLabel(a,b,dates,today){
  var N=dates.length,n=b-a+1;
  if(a===0&&b===N-1) return periodLabel({kind:'all'},today);
  if(b===N-1&&(n===7||n===14||n===30||n===90)) return periodLabel({kind:'last',n:n},today);
  return periodLabel({kind:'dates',from:dates[a],to:dates[b]},today);
}
function cap(t){return t.charAt(0).toUpperCase()+t.slice(1)}
/* об отметке в периоде сказать нечего: записей нет совсем или записи есть, а отметки нет */
function noneText(kind,hasRecords,label){
  if(kind!=='cnt') return cap(label)+(hasRecords?' отметки не было.':' записей нет.');
  return cap(label)+' записей о времени нет.';
}
/* рассказ о паре: по строке на период отметки — что было с отметкой и как в это время шла шкала.
   o: {m — шкала, y — её ряд, kind — 'tag', 'cnt' или 'num', raw — ряд отметки, lag — шкала читается на следующий день, a и b — дни периода, dates, today, label} */
function pairStory(o){
  var ps=markPeriods(o.kind,o.raw,o.a,o.b),N=o.dates.length,L=o.lag?1:0,lab=o.label||rangeLabel(o.a,o.b,o.dates,o.today);
  if(!ps.length||(o.kind!=='cnt'&&ps.every(function(p){return p.none})))
    return {none:noneText(o.kind,ps.length>0,lab),total:null,lines:[],periods:ps,courses:[]};
  var total=null,act=ps.filter(function(p){return !p.none});
  /* before — нажатия считаются до оценки раздела («До утренней оценки»): тогда это число стоит первой строкой,
     чтобы оно не спорило с числом дней за весь день в «как часто» (Астамур, 17.12.2026) */
  if(o.kind==='tag'&&(act.length>=2||o.before)){
    var on=0,kn=0;ps.forEach(function(p){on+=p.on;kn+=p.known});
    var rt=o.before&&rate(on,kn);
    total=(o.before?o.before+' отметка стояла '+(rt?rt+': ':''):cap(lab)+' отметка стояла ')+days(on)+' из '+kn+' с записями.';
  }
  /* счётчик нажатий до оценки раздела: сколько раз в среднем за все дни периода */
  if(o.kind==='num'&&o.before){
    var got=[];for(var g=o.a;g<=o.b;g++) if(o.raw[g]!=null) got.push(o.raw[g]);
    total=o.before+' отметка стояла '+perDay(mean(got),got.filter(function(x){return x>0}).length,got.length)+'.';
  }
  var courses=[];
  var lines=ps.map(function(P,i){
    var c=course(o.m,o.y,Math.min(N-1,P.a+L),Math.min(N-1,P.b+L),o.dates,o.today);
    c.line=c.text==null?'Оценок в это время почти нет.':'Шкала '+c.text+'.'+(c.plateau?' '+c.plateau:'');
    courses.push(c);
    /* период один и число уже стоит первой строкой («До утренней оценки …»): второй раз частоту не повторяем */
    if(total&&o.before&&ps.length===1) return c.line;
    return markClause(o.kind,ps,i,o.dates,o.today)+'. '+c.line;
  });
  return {none:null,total:total,lines:lines,periods:ps,courses:courses};
}

/* ── «По дням»: оценка дня минус её обычный уровень (медиана соседних оценок за W дней до и после), потом две группы дней ── */
function deviations(y){
  var N=y.length,out=new Array(N).fill(null);
  for(var i=0;i<N;i++){
    if(y[i]==null) continue;
    var w=[];
    for(var j=Math.max(0,i-K.W);j<=Math.min(N-1,i+K.W);j++) if(j!==i&&y[j]!=null) w.push(y[j]);
    if(w.length>=K.MIN_NEAR) out[i]=y[i]-medianTrue(w);
  }
  return out;
}
/* usual — готовая граница для счётчика нажатий: одна на все шкалы раздела; у занятия со временем — середина его дней сравнения */
function compare(kind,x,y,dev,a,b,step,usual){
  var idx=[],i,have=0;
  for(i=a;i<=b;i++){if(x[i]==null) continue;if(y[i]!=null) have++;if(dev[i]!=null) idx.push(i)}
  /* have — дни, где есть и оценка, и запись об отметке; n — те из них, у которых хватает соседних оценок */
  var f={n:idx.length,have:have,on:0,off:0,skip:false},on,off;
  if(kind==='tag'){
    on=idx.filter(function(t){return x[t]===true||x[t]===1});off=idx.filter(function(t){return x[t]===false||x[t]===0});
    f.on=on.length;f.off=off.length;
    if(f.n<K.MIN_OBS||f.on<K.MIN_GROUP||f.off<K.MIN_GROUP){f.skip=true;return f}
  } else {
    if(usual!=null) f.usual=usual;
    if(f.n<K.MIN_OBS){f.skip=true;return f}
    f.usual=usual!=null?usual:medianUpper(idx.map(function(t){return +x[t]}));
    on=idx.filter(function(t){return x[t]>f.usual});off=idx.filter(function(t){return x[t]<=f.usual});
    f.on=on.length;f.off=off.length;
    if(f.on<K.MIN_GROUP||f.off<K.MIN_GROUP){f.skip=true;return f}
  }
  function av(list,src){return mean(list.map(function(t){return src[t]}))}
  f.A=av(on,dev);f.B=av(off,dev);f.rawOn=av(on,y);f.rawOff=av(off,y);
  /* проверяются те же две группы, о которых говорит фраза: 1 — день первой группы (с отметкой, времени больше обычного), 0 — остальные */
  var inOn={};on.forEach(function(t){inOn[t]=1});
  f.r=spearman(idx.map(function(t){return inOn[t]?1:0}),idx.map(function(t){return dev[t]}));f.p=pOfR(f.r,f.n);
  f.delta=(f.A-f.B)/step;
  return f;
}
/* одна поправка (Бенджамини — Хохберг) на все сравнения периода. Совпадение по дням: q ниже границы, разница не меньше десятой доли шага
   и смотрит в ту же сторону, что связь по рангам */
function adjust(rows){bh(rows);rows.forEach(function(f){f.sig=f.q!=null&&f.q<K.Q_MAX&&Math.abs(f.delta)>=K.MIN_DELTA&&(f.r>0)===(f.delta>0)});return rows}

/* счётчик нажатий: дни, когда отметка стояла больше обычного, против остальных (Астамур, 22.12.2026) */
function byCountText(f,m){
  var more='отметка стояла '+over('num',f.usual),pre='В дни, когда '+more+',';
  if(f.skip){
    var t=f.have<K.MIN_OBS?'Для сравнения нужно не меньше 14 дней с оценкой, сейчас '+f.have+'.'
      :f.n<K.MIN_OBS?sparse(f)
      :f.on<K.MIN_GROUP?'Для сравнения нужно не меньше 5 дней, когда '+more+', сейчас '+f.on+'.'
      :'Для сравнения нужно не меньше 5 остальных дней, когда отметка стояла не '+over('num',f.usual)+', сейчас '+f.off+'.';
    return {text:t,meta:'',note:''};
  }
  var meta=days(f.on)+' '+over('num',f.usual)+', '+f.off+' '+plural(f.off,['остальной','остальных','остальных']);
  return said(f,m,meta,Math.min(f.on,f.off)<K.SMALL?'Дней мало, вывод может поменяться.':'',
    pre+' заметной разницы с соседними днями нет.',pre,'в соседние дни');
}
/* оценки есть, но стоят редко: у дня мало соседних оценок, сравнить его не с чем */
function sparse(f){return 'Оценки стоят редко: в сравнение идут дни, рядом с которыми за две недели до и после есть не меньше 6 других оценок. Таких дней нужно не меньше 14, сейчас '+f.n+'.'}
/* вывод сравнения: разницы нет (flat), словами шкалы, «выше» или «чуть выше»; числа — в скобках в той же фразе */
function said(f,m,meta,note,flat,pre,rest){
  function put(t){return {text:t.replace(/\.$/,' ('+meta+').'),short:t,meta:meta,note:note}}
  if(!f.sig) return put(flat);
  var d=f.delta,word=d>0?'выше':'ниже',step=stepOf(m);
  if(Math.abs(d)>=1){
    var lo=isStep(m)?m.lo:K.SMIN,hi=isStep(m)?m.hi:K.SMAX;
    var Aw=wordAt(m,wordIndex(m,f.rawOn)),Bw=wordAt(m,wordIndex(m,clamp(f.rawOn-d*step,lo,hi)));
    if(Aw!==Bw) return put(pre+' шкала около «'+Aw+'», '+rest+' около «'+Bw+'».');
  }
  return put(pre+' шкала '+(Math.abs(d)<K.HALF?'чуть ':'')+word+', чем '+rest+'.');
}
/* ── фраза «По дням»: мало дней, заметной разницы нет, чуть выше, выше, словами шкалы (разница от шага) ── */
function byDaysText(f,m,kind,lag,morning){
  if(kind==='num') return byCountText(f,m);
  var tag=kind==='tag',pre,rest;
  /* время занятия: «в дни больше 4 ч (середина по записям)» — порог назван числом, а не словом «обычно» (Астамур, 17.12.2026) */
  var more=tag?'':'больше '+fmtH(f.usual)+' (середина по записям)';
  if(tag){pre=lag?(morning?'Наутро после дней с отметкой':'На следующий день после отметки'):'В дни с отметкой';rest=lag?'после соседних дней без неё':'в соседние дни без неё'}
  else {pre=lag?'После дней '+more:'В дни '+more;rest=lag?'после соседних дней':'в соседние дни'}
  if(f.skip){
    var t;
    if(f.have<K.MIN_OBS) t=tag?'Для сравнения нужно не меньше 14 дней с оценкой, сейчас '+f.have+'.':'Для сравнения нужно не меньше 14 дней, где записаны и время, и оценка, сейчас '+f.have+'.';
    else if(f.n<K.MIN_OBS) t=sparse(f);
    else if(!tag) t='Для сравнения нужно не меньше 5 дней, когда времени больше середины, сейчас '+f.on+'.';
    else if(f.on<K.MIN_GROUP) t='Для сравнения нужно не меньше 5 дней с отметкой, сейчас '+f.on+'.';
    else t='Для сравнения нужно не меньше 5 дней без отметки, сейчас '+f.off+'.';
    return {text:t,meta:'',note:''};
  }
  /* числа сравнения — в скобках в той же фразе: «(93 дня с отметкой, 199 остальных)» (Астамур, 17.12.2026) */
  var meta=tag?days(f.on)+' с отметкой, '+f.off+' '+plural(f.off,['остальной','остальных','остальных'])
    :days(f.on)+' больше '+fmtH(f.usual)+', '+f.off+' '+plural(f.off,['остальной','остальных','остальных']);
  var note='';
  if(Math.min(f.on,f.off)<K.SMALL){
    if(tag&&!(f.on<K.SMALL&&f.off<K.SMALL)) note='Дней '+(f.on<K.SMALL?'с отметкой':'без отметки')+' мало, вывод может поменяться.';
    else note='Дней мало, вывод может поменяться.';
  }
  var flat=tag?(lag?(morning?'Наутро после дней с отметкой заметной разницы нет.':'На следующий день после отметки заметной разницы нет.')
      :'Заметной разницы между днями с отметкой и соседними днями без неё нет.')
    :(lag?'После дней '+more:'В дни '+more)+' заметной разницы с соседними днями нет.';
  return said(f,m,meta,note,flat,pre,rest);
}

/* ── «По периодам» одним числом: шкала в периоды, когда отметка стояла чаще (времени уходило больше), против остальных ── */
function together(kind,raw,y,lag,a,b,step){
  var ps=markPeriods(kind,raw,a,b),N=y.length,L=lag?1:0;
  if(ps.length<2) return null;
  var sh=ps.map(function(p){return p.share}),mid=(Math.max.apply(null,sh)+Math.min.apply(null,sh))/2,hi=[],lo=[];
  ps.forEach(function(p){
    for(var i=p.a;i<=p.b;i++) if(i+L<N&&y[i+L]!=null) (p.share>mid?hi:lo).push(y[i+L]);
  });
  if(hi.length<14||lo.length<14) return null;
  return {delta:(mean(hi)-mean(lo))/step};
}

/* высота столбика «По дням» долей полной высоты: полная высота — один шаг шкалы и больше, ниже восьми сотых не опускается */
function sizePos(delta){return Math.max(.08,Math.min(1,Math.abs(delta)))}
/* значение слова шкалы: на какой высоте стоит его ступень на графике */
function wordValue(m,k){return isStep(m)?k:K.SMIN+k*stepOf(m)}
var api={K:K,sizePos:sizePos,wordValue:wordValue,isStep:isStep,wordsOf:wordsOf,stepOf:stepOf,wordIndex:wordIndex,wordAt:wordAt,numText:numTxt,median:medianTrue,medianUpper:medianUpper,dateText:dateText,days:days,fmtH:fmtH,amt:amt,over:over,
  shift1:shift1,mean:mean,spearman:spearman,pOfR:pOfR,phasesOf:phasesOf,freqWord:freqWord,amtWord:amtWord,course:course,markPeriods:markPeriods,rate:rate,rateWord:rateWord,rateLabel:rateLabel,rateLong:rateLong,markClause:markClause,markFacts:markFacts,periodLabel:periodLabel,rangeLabel:rangeLabel,noneText:noneText,pairStory:pairStory,
  deviations:deviations,compare:compare,adjust:adjust,byDaysText:byDaysText,together:together};
if(typeof module==='object'&&module.exports)module.exports=api;else root.DayLinksCore=api;
})(typeof window!=='undefined'?window:globalThis);
