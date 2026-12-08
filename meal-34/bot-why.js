/* Amurio Meal 34.74 · «почему», «откуда», «по какой формуле» о своих целях — ответы из данных приложения, без ИИ.
   «почему у меня 2520 калорий», «откуда 157 г белка», «почему снижение», «какой у меня ИМТ», «что за формула»,
   продолжения после ответа о цели: «а почему столько?», «а источник?», «а если я тренируюсь?», «а если бы я была женщиной?».
   Числа — тем же расчётом, что экран «Цели на день» (shared/happy-goals.js: Миффлин — Сан Жеор × активность, поправка,
   доли БЖУ, 4 / 9 / 4 ккал на грамм). Норма задана вручную — так и говорит, а по профилю показывает, сколько вышло бы.
   Слова, тексты и источники — словарь, раздел goal_why. В дневник ничего не пишет. Астамур 08.12.2026, пачка 1.
   — Claude · 08.12.2026 */
var MealBotWhy=(function(){
  'use strict';
  function W(){ return (window.HappyMealSpeechData||{}).goal_why||null }
  function H(){ return window.HappyGoals }
  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c] }) }
  function p(s){ return '<p>'+s+'</p>' }
  function T(key,o){ var s=(W().texts||{})[key]||''; return s.replace(/\{(\w+)\}/g,function(m,k){ return o&&o[k]!=null?o[k]:'' }) }
  function n(v,d){ var f=Math.pow(10,d||0); return String(Math.round(v*f)/f).replace('.',',') }
  function cf(v){ return (+v).toFixed(1).replace('.',',') }   // коэффициент активности: 1,4 … 2,0
  function num(v){ var x=parseFloat(String(v==null?'':v).replace(',','.')); return x>0?x:0 }
  function today(){ return typeof todayISO==='function'?todayISO():new Date().toISOString().slice(0,10) }
  function day(){ return typeof curDate!=='undefined'&&curDate?curDate:today() }
  function rx(s){ try{ return s?new RegExp(s):null }catch(e){ return null } }
  function norm(t){ return ' '+String(t||'').toLowerCase().replace(/ё/g,'е').replace(/(\d)[,.](\d)/g,'$1\u0001$2').replace(/[?!.,;:…«»"()]+/g,' ').replace(/\u0001/g,',').replace(/\s+/g,' ').trim()+' ' }
  function chips(list){ return '<div class="mbChips">'+list.map(function(c){ return '<button class="chip" data-bot="'+esc(c[0])+'">'+esc(c[1])+'</button>' }).join('')+'</div>' }
  function hint(set){
    var S=W().sources||{}, ids=(W().source_sets||{})[set]||[], a=ids.map(function(id){ var s=S[id]; return s?'<a href="'+esc(s.url)+'" target="_blank" rel="noopener">'+esc(s.short||s.title)+'</a>':'' }).filter(Boolean);
    return '<p class="mlHint">'+(a.length?'Источник: '+a.join('; ')+'. ':'')+esc(T('hint'))+'</p>';
  }
  function setChip(){ return typeof MealBotSteps!=='undefined'&&MealBotSteps.flow('goals')?chips([['st:goals:@start',W().buttons.setup]]):'' }

  /* ── данные приложения ── */
  function goalV(){ try{ return H().goalFor((typeof DB!=='undefined'&&DB.goalVersions)||[],day())||null }catch(e){ return null } }
  function goalVersionDate(){ try{ var d=day(); return ((DB.goalVersions||[]).filter(function(v){ return v&&v.effectiveFrom<=d }).sort(function(a,b){ return a.effectiveFrom.localeCompare(b.effectiveFrom)||String(a.savedAt).localeCompare(String(b.savedAt)) }).pop()||{}).effectiveFrom||'' }catch(e){ return '' } }
  function dayGoal(k){ try{ return typeof goalOf==='function'?num(goalOf(k)):num(((DB&&DB.goals)||{})[k]) }catch(e){ return 0 } }
  function person(){ try{ return window.HappyPerson?HappyPerson.data():null }catch(e){ return null } }
  function prof(){ var d=person(); return (d&&d.profile)||{} }
  function weight(){ var d=person(); return d&&d.latest&&d.latest.kg>0?d.latest.kg:0 }
  function weightGoal(){ try{ return H().weightGoal((typeof DB!=='undefined'&&DB.goalVersions)||[],day()) }catch(e){ return null } }
  function actLabel(a){ var x=(H().ACTIVITY||[]).filter(function(r){ return +r.value===+a })[0]; return x?x.label:'' }
  function sexOf(g){ return prof().sex||(g&&g.calc&&g.calc.sex)||'' }
  /* расход в покое по формуле с тем весом, при котором цель считалась: последний замер или вес из расчёта */
  function rest(g){
    if(!g||!(g.calculationBase>0)||!(g.calc&&g.calc.activity>0)) return null;
    var r=g.calculationBase/g.calc.activity, pr=prof(), sex=sexOf(g), age=H().ageAt(pr.birthday||'',goalVersionDate()||day()), h=pr.heightCm;
    var tryW=[weight(),g.calc.weightKg].filter(function(x){ return x>0 }), out={rest:r,base:g.calculationBase,coef:g.calc.activity,sex:sex};
    for(var i=0;i<tryW.length;i++){ var w=tryW[i], v=10*w+6.25*h-5*age+(sex==='male'?5:-161); if(h>0&&age>0&&Math.abs(v-r)<1){ out.w=w;out.h=h;out.age=age;break } }
    return out;
  }
  function withAdj(base,g){ var a=(g&&g.calc&&g.calc.adjustment)||0, s=g&&g.kind==='loss'?-1:g&&g.kind==='gain'?1:0; return Math.round(base*(1+s*a/100)/10)*10 }

  /* ── ответы ── */
  function kcal(){
    var k=dayGoal('k'), g=goalV();
    if(!(k>0)) return p(esc(T('k_none')))+setChip()+hint('');
    var r=g&&g.method==='calculate'?rest(g):null;
    if(!r){
      var h=p(esc(T('k_manual',{k:n(k)}))), pr=prof(), w=weight(), act=g&&g.calc&&g.calc.activity, base=null;
      try{ base=act?H().calculation(pr,w||null,Object.assign({},g.calc,{sex:sexOf(g)}),day()):null }catch(e){ base=null }
      if(base>0){ var kind=g&&g.kind, adjt=kind==='loss'||kind==='gain'?(kind==='loss'?', минус ':', плюс ')+g.calc.adjustment+' %':'';
        return h+p(esc(T('k_manual_could',{calc:n(withAdj(base,g)),rest:n(base/act),coef:cf(act),act:actLabel(act),adjterm:adjt})))+chips([['go:goals',W().buttons.open],['why:formula',W().buttons.formula]])+hint('calc') }
      return h+p(esc(T('k_manual_need')))+setChip()+hint('');
    }
    var lines=[], calcK=withAdj(r.base,g);
    lines.push(r.w?T('step_rest',{rest:n(r.rest),w:n(r.w,1),h:n(r.h,1),age:r.age,sexterm:r.sex==='male'?'+ 5':'− 161'}):T('step_rest_old',{rest:n(r.rest),date:goalVersionDate().split('-').reverse().join('.')}));
    lines.push(T('step_act',{act:actLabel(r.coef),coef:cf(r.coef),base:n(r.base)}));
    lines.push(g.kind==='loss'?T('step_loss',{adj:g.calc.adjustment,k:n(calcK)}):g.kind==='gain'?T('step_gain',{adj:g.calc.adjustment,k:n(calcK)}):T('step_keep',{kind:(W().labels||{})[g.kind]||'',k:n(calcK)}));
    var head=Math.abs(calcK-k)>=1?T('k_calc_changed',{k:n(k),calc:n(calcK)}):T('k_calc',{k:n(k)});
    return p(esc(head))+'<ol>'+lines.map(function(x){ return '<li>'+esc(x)+'</li>' }).join('')+'</ol>'+p(esc(T('estimate')))+chips([['go:goals',W().buttons.open],['why:formula',W().buttons.formula]])+hint('calc');
  }
  function macro(key){
    var L=W().labels[key], k=dayGoal('k'), gv=dayGoal(key), g=goalV();
    if(!(gv>0)) return p(esc(T('macro_none',{name:L[0].toLowerCase()})))+(k>0?'':setChip())+hint('');
    var idx={p:0,f:1,c:2}[key], share=g&&Array.isArray(g.shares)?g.shares[idx]:null, calc=share!=null&&k>0?k*share/100/L[2]:null;
    if(calc==null||Math.abs(calc-gv)>=1) return p(esc(T('macro_manual',{name:L[0],g:n(gv,1)})))+p(esc(T('macro_shares')))+hint('');
    var h=p(esc(T('macro_share',{name:L[0],share:n(share),k:n(k),kcal:n(k*share/100),gen:L[1],factor:L[2],g:n(gv,1)}))), w=weight();
    if(key==='p'&&w>0) h+=p(esc(T('macro_perkg',{perkg:n(gv/w,1),w:n(w,1)})));
    return h+p(esc(T('macro_shares')))+chips([['go:goals',W().buttons.open]])+hint('macro');
  }
  function fib(){ var g=dayGoal('fib'); return p(esc(g>0?T('fib',{g:n(g,1)}):T('fib_none')))+hint('') }
  function kind(){
    var wg=weightGoal(), g=goalV(), w=weight();
    if(!wg) return p(esc(T('kind_none')))+setChip()+hint('');
    var lab=(W().labels||{})[wg.kind]||'', h=wg.targetKg>0&&w>0?p(esc(T('kind_target',{kind:lab,t:n(wg.targetKg,1),w:n(w,1)}))):p(esc(T('kind_only',{kind:lab})));
    return h+p(esc(T('kind_rule',{band:n(wg.bandKg||.5,1),adj:(g&&g.calc&&g.calc.adjustment!=null?g.calc.adjustment:10)})))+chips([['go:goals',W().buttons.open]])+hint('');
  }
  function adj(){
    var g=goalV(), k=dayGoal('k'), a=g&&g.calc&&g.calc.adjustment!=null?g.calc.adjustment:10, h=p(esc(T('adj',{adj:a})));
    if(g&&g.method==='calculate'&&g.calculationBase>0&&(g.kind==='loss'||g.kind==='gain')) h+=p(esc(T('adj_mine',{base:n(g.calculationBase),sign:g.kind==='loss'?'−':'+',adj:a,k:n(withAdj(g.calculationBase,g))})));
    return h+chips([['go:goals',W().buttons.open]])+hint('');
  }
  function act(train){
    var g=goalV(), a=g&&g.calc&&g.calc.activity, h=train?p(esc(T('act_train'))):'';
    h+=p(esc(T('act'))+(a?' '+esc(T('act_mine',{act:actLabel(a),coef:cf(a)})):''));
    if(train){ var r=g&&g.method==='calculate'?rest(g):null;
      if(r) h+=p(esc([1.4,1.6,1.8,2].filter(function(c){ return c!==r.coef }).map(function(c){ return T('train_alt',{act:actLabel(c),coef:cf(c),k:n(withAdj(r.rest*c,g))}) }).join(' '))) }
    if(!train) h+=p(esc(T('act_train')));
    return h+p(esc(T('act_where')))+chips([['go:goals',W().buttons.open]])+hint('calc');
  }
  function sexAlt(){
    var g=goalV(), r=g&&g.method==='calculate'?rest(g):null;
    if(!r||!r.sex) return kcal();
    var other=r.sex==='male'?'female':'male', ro=r.rest+(other==='male'?166:-166);
    return p(esc(T('sex_alt',{who:other==='male'?'мужчины':'женщины',dir:other==='male'?'больше':'меньше',k:n(withAdj(ro*r.coef,g))})))+hint('calc');
  }
  function formula(){ return p(esc(T('formula')))+p(esc(T('estimate')))+chips([['why:src',W().buttons.src]])+hint('') }
  function acc(){ return p(esc(T('acc')))+chips([['go:goals',W().buttons.open]])+hint('acc') }
  function src(key){
    var set=key==='bmi'?'bmi':key==='p'||key==='f'||key==='c'||key==='atw'?'macro':'calc', S=W().sources||{};
    return p(esc(T('src_intro')))+'<ul>'+((W().source_sets||{})[set]||[]).map(function(id){ var s=S[id]; return s?'<li><a href="'+esc(s.url)+'" target="_blank" rel="noopener">'+esc(s.title)+'</a></li>':'' }).join('')+'</ul><p class="mlHint">'+esc(T('hint'))+'</p>';
  }
  function bmi(){
    var h=num(prof().heightCm), w=weight();
    if(!(h>0&&w>0)) return p(esc(T('bmi_need')))+hint('');
    var m=h/100, b=w/(m*m);
    return p(esc(T('bmi',{w:n(w,1),hm:n(m,2),bmi:n(b,1),h:n(h),lo:n(18.5*m*m),hi:n(24.9*m*m)})))+p(esc(T('bmi_note')))+hint('bmi');
  }
  function band(){ var wg=weightGoal(); return p(esc(T('band',{band:n(wg&&wg.bandKg||.5,1)})))+chips([['go:goals',W().buttons.open]])+hint('') }
  function age(){
    var C=(window.HappyMealSpeechData||{}).health_replies||{}, a=H().ageAt(prof().birthday||'',day()), said=/(?:^| )(?:мне|ему|ей) (\d{1,2})(?= |$)/.exec(norm(lastText)), x=said?+said[1]:a;
    return (x>0&&x<18&&C.answer_minor_goal?p(esc(C.answer_minor_goal)):'')+p(esc(T('age')))+hint('');
  }
  function fast(t){ var m=/(\d{1,2}) ?(?:\/|на|-) ?(\d{1,2})/.exec(t); return p(esc(T('fast',{a:m?m[1]:16,b:m?m[2]:8})))+hint('') }

  var ANS={k:kcal,p:function(){ return macro('p') },f:function(){ return macro('f') },c:function(){ return macro('c') },fib:fib,kind:kind,adj:adj,
    act:function(){ return act(false) },train:function(){ return act(true) },sex:sexAlt,formula:formula,acc:acc,bmi:bmi,band:band,age:age,
    profile:function(){ return p(esc(T('profile')))+hint('calc') },measure:function(){ return p(esc(T('measure')))+hint('') },
    warn:function(){ return p(esc(T('warn')))+hint('') },fast:fast,atw:function(){ return p(esc(T('atw')))+hint('macro') }};
  var lastText='';
  function topicsOf(t){ return (W().topics||[]).filter(function(x){ var r=rx(x[1]); return r&&r.test(t) }).map(function(x){ return x[0] }) }

  /* t — текст человека; ctx — о чём был прошлый ответ о цели (два хода) */
  function say(S,text){
    var D=W(); if(!D||!H()) return null;
    var t=norm(text), has=function(id){ return tops.indexOf(id)>=0 }, tops=topicsOf(t), why=rx(D.why).test(t), what=rx(D.ask_what).test(t);
    var ctx=S&&S.whyCtx&&S.turn-S.whyCtx.turn<=2?S.whyCtx:null, food=rx(D.food_place).test(t)||rx(D.other).test(t), cond=/(?:^| )(?:если|был[аи]? бы|будь я|при)(?= |$)/.test(t);
    lastText=text;
    var pick=null;
    if(has('atw')) pick='atw';
    else if(has('bmi')) pick='bmi';
    else if(has('age')) pick='age';
    else if(has('fast')&&what) pick='fast';
    else if(has('measure')&&what) pick='measure';
    else if(has('warn')&&(what||/журнал/.test(t))) pick='warn';
    else if(has('src')&&(ctx||has('formula'))) pick='src';
    else if(has('acc')&&ctx) pick='acc';
    else if(has('sex')&&cond&&(ctx||has('k'))) pick='sex';
    else if(has('train')&&(ctx&&!/^(?:p|f|c|fib)$/.test(ctx.key)&&(cond||why||/учитыва/.test(t))||has('act')||(has('k')&&!food&&(why||cond||/учитыва/.test(t))))) pick='train';
    else if(has('profile')&&why) pick='profile';
    else if(has('formula')&&(why||what)) pick='formula';
    else if(has('band')&&(why||what)) pick='band';
    else if(has('act')&&(why||what)) pick='act';
    else if(why&&!food){
      /* калории и БЖУ — только о своей норме: число, «норма», «у меня», «столько»; «почему жир горит на тренировке» — не сюда */
      var mine=ctx||has('gen')||/\d|(?:^| )(?:норм\S*|цел\S*|у меня|мне|мо[йяеию]\S*|в день|на день|ты|вы)(?= |$)/.test(t);
      ['p','f','c','fib','adj','kind','k'].some(function(id){ if(has(id)&&(mine||id==='adj'||id==='kind')){ pick=id; return true } return false }); if(!pick&&has('gen')&&ctx) pick=ctx.key }
    if(!pick&&ctx&&rx(D.follow).test(t.trim())) pick=ctx.key;
    if(!pick&&ctx&&why&&!food&&!tops.length) pick=ctx.key;
    if(pick==='src') return src(ctx?ctx.key:'k');
    if(!pick||!ANS[pick]) return null;
    var h=ANS[pick](t);
    if(S) S.whyCtx={turn:S.turn||0,key:pick==='train'||pick==='sex'||pick==='acc'||pick==='formula'||pick==='profile'||pick==='age'||pick==='adj'||pick==='act'?'k':pick};
    return h;
  }
  /* ответ «Цели на день» из bot.js — запомнить тему, чтобы «а почему столько?» продолжило её */
  function note(S,text){
    if(!S||!W()) return; var t=norm(text), tops=topicsOf(t), key='k';
    ['p','f','c','fib','kind'].some(function(id){ if(tops.indexOf(id)>=0){ key=id; return true } return false });
    if(/(?:^| )(?:цель|цели)(?= |$)/.test(t)&&!/(?:калори|ккал|белк|жир|углевод|клетчат)/.test(t)) key='kind';
    S.whyCtx={turn:S.turn||0,key:key};
  }
  function tap(chat,S,a){
    if(!W()) return null;
    if(a[1]==='formula'){ if(S) S.whyCtx={turn:S.turn||0,key:'k'}; return formula() }
    if(a[1]==='src') return src(S&&S.whyCtx?S.whyCtx.key:'k');
    return null;
  }
  return {say:say,note:note,tap:tap};
})();
