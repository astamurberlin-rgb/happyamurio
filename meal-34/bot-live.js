/* Amurio Meal · живая речь (карта ситуаций, 22.12.2026). Здесь — как понять фразу целиком, до разбора на продукты:
   clean — оговорки, обращение по имени, «на сегодня всё», описание через запятую, вес с тарой и остаток;
   story — рассказ о еде за день: у каждой части своё время и приём («в час суп, в шесть рыба, а утром кофе»);
   aside — что не про еду (сон, настроение, пробежка) или ещё не съедено: назвать, а еду записать как обычно;
   turn — вопрос, просьба или поправка, которую нельзя принять за еду («разбуди меня в семь», «проверь, обед записан?»).
   Сами продукты, вес и запись — по-прежнему bot.js. Слова — словарь bot/household-ru.js, раздел live_speech.
   Файл работает и без браузера: проверка — checks/check-bot-live.mjs. */
var MealBotLive=(function(){
  'use strict';
  var root=typeof window!=='undefined'?window:globalThis, RX={};
  /* та же еда в первые пять минут — уточнение записанного, позже — новая порция (Астамур, 23.12.2026: названо дважды — съедено дважды) */
  var SOON=300000;
  function data(){ return (root.HappyMealSpeechData||{}).live_speech||null }
  function rx(s,f){ var k=(f||'')+s; return RX[k]||(RX[k]=new RegExp(s,f||'')) }
  function low(s){ return String(s||'').toLowerCase().replace(/ё/g,'е') }
  function nrm(s){ return low(s).replace(/[«»"“”]/g,' ').replace(/\s+/g,' ').trim() }
  function pad(n){ return ('0'+n).slice(-2) }
  function hm(m){ m=((Math.round(m)%1440)+1440)%1440; return pad(Math.floor(m/60))+':'+pad(m%60) }
  function mins(t){ return +t.slice(0,2)*60+(+t.slice(3,5)) }

  /* ── оговорки ── */
  /* «Амурио, запиши банан» — обращение, а не еда. Буквы остального текста не меняем: в нём может быть название */
  function name(text){
    var D=data(), s=String(text||''), m;
    if(!D) return s;
    if((m=rx(D.name).exec(low(s)))&&s.slice(m[0].length).trim()) s=s.slice(m[0].length);
    if((m=rx(D.name_end).exec(low(s)))&&s.slice(0,m.index).trim()) s=s.slice(0,m.index);
    return s.trim();
  }
  /* «перед сном выпил кефир» — вечером, если вечер уже настал или речь о прошлом дне; днём это не время записи */
  function evening(t,h){ return h>=17||h<5||/(?:^|\s)(?:поза)?вчера(?=\s|$)/.test(t)||rx(data().own.weekday).test(t.trim()) }
  function rules(list,t,hour){
    var hours=data().hours||{}, mins=data().mins||{};
    (list||[]).forEach(function(r){ if(r.when&&!rx(r.when).test(t)||r.late&&!evening(t,hour==null?new Date().getHours():hour)) return;
      /* {ч} — час цифрой: «ближе к двум» — «примерно в 2» */
      t=/\{[чм]\}/.test(r.to)?t.replace(rx(r.match,'g'),function(){ var g=arguments; return r.to.replace(/\$(\d)/g,function(_,n){ return g[+n]||'' }).replace('{ч}',hours[g[2]]||g[2]).replace('{м}',mins[g[3]]||g[3]) }):t.replace(rx(r.match,'g'),r.to);
    });
    return t;
  }
  /* «тёртая» — о «морковке», а не о «сыре»: слово согласовано с едой */
  function agrees(adj,noun){
    return /(?:ая|яя|ую|юю)$/.test(adj)?/[аяьую]$/.test(noun):/(?:ое|ее)$/.test(adj)?/[ое]$/.test(noun):/(?:ые|ие)$/.test(adj)?/[ыиае]$/.test(noun):/(?:ый|ий)$/.test(adj)?/[^аяоеыиую]$/.test(noun):true;
  }
  /* «острый» о борще, «сладкий» об арбузе: каким он был на вкус, а не вид продукта. Пары «вкус — еда» в словаре (25.12.2026) */
  function flavour(w,food){ return (data().taste||[]).some(function(p){ return rx('^(?:'+p[0]+')').test(w)&&rx('^(?:'+p[1]+')').test(food) }) }
  /* «чай с лимоном, сладкий», «хлеб с маслом, чёрный» — это о чае и о хлебе: описание встаёт к ним. Иначе «лимоном сладкий» находило омлет-суфле с лимонным соком, а масло терялось (25.12.2026) */
  function headed(t){
    var D=data(), end='(?:ый|ий|ой|ая|яя|ое|ее|ые|ие|ого|его|ую|юю)', by='[а-я]+(?:ом|ем|ой|ей|ью|ами|ями)';
    return t.replace(rx('([а-я]{3,})( со? '+by+'(?: (?:и )?'+by+')*)((?: \\d+(?:[.,]\\d+)? ?(?:г|гр|грам+[а-я]*|мл))?)(?:\\s*,\\s*|\\s+)([а-я]{2,}'+end+')(?=\\s*(?:[,.;!\\d]|$))','g'),function(all,food,tail,g,w){
      if(!rx(D.trait).test(w)&&!rx(D.trait_kind).test(w)||rx(D.trait_noun).test(w)||rx(D.adj).test(food)) return all;   // «гречка с грибами, всего 200 г», «чай с лимоном, мороженое» — не описание
      if(/ой$/.test(w)&&/(?:ой|ей|ью)$/.test(tail)&&!flavour(w,food)) return all;   // «с икрой, красной» — это об икре
      return (/^(?:кофе|какао)$/.test(food)?/[ыио]й$|ое$|[ео]го$/.test(w):/ой$/.test(w)?agrees('ый',food):/[ео]го$/.test(w)?/[ая]$/.test(food):agrees(w,food))?w+' '+food+tail+g:all;
    });
  }
  /* «арбуз 300 г, сладкий», «съел острый борщ» — пишется сам арбуз и сам борщ, без вопроса, какой он (25.12.2026) */
  function plain(t){
    var P=data().taste||[], end='(?:ый|ий|ой|ая|яя|ое|ее|ые|ие|ого|его|ую|юю|ых|их)', how='(?:'+P.map(function(p){ return p[0] }).join('|')+')[а-я]*'+end+'(?![а-я])', said=how+'(?:(?:\\s*,\\s*|\\s+(?:и\\s+)?)'+how+')*',
        grams='(?: \\d+(?:[.,]\\d+)? ?(?:г|гр|грам+[а-я]*|мл|шт[а-я]*))?', after='(?=\\s*(?:[,.;!\\d]|$)| (?:с|со|плюс) | и (?![а-я]+'+end+'\\s*(?:[,.;!]|$)))';
    if(!P.length||!rx(data().taste_when).test(t)) return t;
    function only(food,list){ return list.match(rx(how,'g')).every(function(w){ return flavour(w,food) }) }
    return t.replace(rx('(^|[\\s,.;])(?:не )?('+said+') (?=([а-я]{2,}))','g'),function(all,b,list,food){ return only(food,list)?b:all })
            .replace(rx('([а-я]{2,})('+grams+')(?:\\s*,\\s*|\\s+)(?:(?:был[аои]?|не) )*('+said+')'+after,'g'),function(all,food,g,list){ return only(food,list)?food+g:all });
  }
  /* «морковка такая острая, корейская, тёртая», «каша, гречневая» — один продукт с описанием, а не три */
  function traits(t){
    var D=data(), bits=t.split(/(\s*,\s*)/), out=[bits[0]], adj=rx(D.trait), any=rx(D.adj), noun=rx(D.trait_noun), notAdj=rx(D.adj_noun);
    for(var i=1;i<bits.length;i+=2){
      var c=(bits[i+1]||'').trim(), prev=out[out.length-1].trim(), ws=c.split(/\s+/), pw=prev.split(/\s+/), own=false;
      if(prev&&rx(D.tasty).test(c)) continue;   // «хлеб, чёрный, вкусный, 80 г» — вкусный не продукт
      /* «творог 150 г, обезжиренный», «яблоко 150 г, зелёное»: вид назван после веса — тот же продукт, а не ещё стакан кефира и чашка чая (24.12.2026) */
      var af=ws.length===1&&any.test(c)&&!rx(D.trait_state).test(c)&&!rx(D.trait_other).test(c)&&/^(.*?([а-я]{3,}))( \d+(?:[.,]\d+)? ?(?:г|гр|грам+[а-я]*|мл))$/.exec(prev);
      if(af&&!any.test(af[2])&&(/^(?:кофе|какао)$/.test(af[2])?/[ыио]й$|ое$/.test(c):/ой$/.test(c)?agrees('ый',af[2]):agrees(c,af[2]))&&(!rx(D.trait_bread).test(c)||rx(D.trait_bread_for).test(af[2]))){ out[out.length-1]=af[1]+' '+c+af[3]; continue }
      if(prev&&ws.length===1&&D.trait_state&&rx(D.trait_state).test(c)&&rx(D.trait_after).test(out.slice(-3).join('').trim())) own=true;   // «говядина 160 г, сырая» — та же говядина, а не говядина и зелень
      else if(prev&&/[а-я]{3,}$/.test(prev)&&ws.length<=4&&!notAdj.test(pw[pw.length-1])){
        own=ws.some(function(w){ return adj.test(w) })&&ws.every(function(w){ return adj.test(w)||/^(?:и|не|очень|чуть|немного)$/.test(w) })&&
          !(ws.length===1&&noun.test(ws[0])&&!/[оеь]$/.test(pw[0]));
        if(!own&&ws.length===1&&any.test(c)&&!notAdj.test(c)) own=!pw.some(function(w){ return any.test(w) });
        if(!own&&rx(D.brine).test(c)) own=true;   // «сыр, солёный, в рассоле»
      }
      /* «морковка острая, корейская, тёртая 80 г» — вес у той же морковки, а не у тёртого какао (карта ситуаций 179) */
      var wt=own?null:/^([а-я ]+?)( \d+(?:[.,]\d+)? ?(?:г|гр|грам+[а-я]*|мл|шт[а-я]*)?)$/.exec(c), noun0=wt&&pw.filter(function(w){ return /[а-я]{3}/.test(w)&&!adj.test(w)&&!any.test(w) })[0];
      if(wt&&noun0&&/[а-я]{3,}$/.test(prev)&&wt[1].split(' ').every(function(w){ return adj.test(w)&&agrees(w,noun0) })) own=true;
      if(own) out[out.length-1]=prev+' '+c; else out.push(bits[i],bits[i+1]||'');
    }
    return out.join('');
  }
  /* «было жирно», «не очень», «понравилось» — о том, какой была еда, а не ещё один продукт (25.12.2026) */
  function remark(t){ var D=data(); t=nrm(t); return !!D&&(rx(D.tasty).test(t)||rx(D.remark).test(t)) }
  function commas(t){ return t.replace(/\s+/g,' ').replace(/\s+([,.;:!?])/g,'$1').replace(/([,;:])(?:\s*[,.;:])+/g,'$1').replace(/^[\s,.;:]+|[\s,;:]+$/g,'').trim() }
  /* «два бутерброда, хлеб по 40 грамм и сыр по 15 на каждый» — «хлеб 80 г, сыр 30 г»: вес назван на одну штуку */
  function each(c,numbers){
    var R=data().each, t=numbers?nrm(numbers(c)):c, m=R&&rx(R.head).exec(t); if(!m||+m[2]<2) return c;
    var n=+m[2], hit=0, rest=t.slice(m[0].length).replace(/[.!?\s]+$/,'').split(/\s*[,;]\s*(?:и )?|\s(?:и|плюс|с|со)\s/).filter(Boolean).map(function(x){
      var b=rx(R.by).exec(x), v; if(!b) return x.replace(rx(R.tail),'').trim();
      hit++; v=Math.round(parseFloat(b[2].replace(',','.'))*n*10)/10;
      return b[1].trim()+' '+String(v).replace('.',',')+' '+(b[3]||'г');
    });
    return hit&&rest.length?(m[1]||'')+rest.join(', '):c;
  }
  /* «паста 300 г, осталось 80, и чай» — остаток вычитается из своей еды, а не теряется: паста 220 г и чай.
     Один продукт и остаток в конце — как раньше: бот сам вычтет и подпишет «не доедено» */
  function left(c){
    var L=data().left, bits=L?c.split(/(\s*[,;.]\s*(?:(?:и|а|но)\s)?|\s(?:и|а|но|плюс)\s)/):[], w=L&&rx(L.weight), hit=false;
    for(var i=2;i<bits.length;i+=2){
      var said=bits[i].trim(), m=rx(L.match).exec(said), part=m?null:rx(L.part).exec(said), rev=m||part?null:rx(L.match2).exec(said); if(rev) m=[said,rev[2],null,rev[1],null]; if(!m&&!part) continue;
      var what=m?m[1]||m[2]||m[4]:null, k=i-2, x=null;
      if(what) while(k>=0&&!bits[k].split(' ').some(function(y){ return y.length>2&&y.slice(0,Math.max(3,Math.min(5,what.length-2)))===what.slice(0,Math.max(3,Math.min(5,what.length-2))) })) k-=2;
      x=k>=0?w.exec(bits[k]):null; if(!x) continue;
      var all=parseFloat(x[1].replace(',','.')), gone=m?+m[3]:all*(/^полов/.test(part[1]||part[2])?0.5:/^трет/.test(part[1]||part[2])?1/3:0.25);
      if(!(gone>0&&gone<all)) continue;
      hit=true;
      /* «паста с сыром 300 г, осталось 80» — вычитается из всего блюда сразу: дальше оно разделится на пасту и сыр */
      if(i===bits.length-1&&k===i-2&&!what&&!/\sсо?\s/.test(bits[k])) bits[i]='осталось '+Math.round(gone)+' грамм';
      else { bits[k]=bits[k].replace(x[0],Math.round(all-gone)+' г'); bits.splice(i-1,2); i-=2 }
    }
    return hit?bits.join(''):c;
  }
  /* «разделал курицу, филе вышло 330 г» — куриное филе 330 г, «запёк индейку, съел грудку 200 г» — запечённая грудка индейки, «разделал форель, филе 300 г» — форель 300 г */
  function carve(t){
    var C=data().carve; if(!C) return t;
    function of(list,w){ var x=list.filter(function(p){ return rx(p[0]).test(w) })[0]; return x?x[1]:null }
    function name(verb,animal,part){ var own=of(C.own,animal), how=verb&&of(C.made,verb)||''; return how+(own===''?of(C.chicken,part)||part:own?part+' '+own:animal) }
    var who='(^|[\\s,.;])(?:('+C.verb+') )?(?:цел(?:ую|ого|ая|ый) |больш(?:ую|ого) |всю |всего )?('+C.animal+')',
        t2=t.replace(rx(who+'([,.;])? (?:(?:и|а|потом|из нее|из него|одна|один|одно|только|сама?|само|там|чист(?:ое|ого|ая)) |'+C.came+' )*((?:съел|взял)[аи]? )?('+C.part+')(?: (?:без (?:кожи|костей)))?(?: '+C.came+')?(?=\\s*(?:\\d|,|$|[.!?]))','g'),
          function(all,b,verb,animal,sep,ate,part){ return !verb&&!sep?all:b+(ate||'')+name(verb,animal,part) });
    return t2.replace(rx(who+'[,.;]? (?:и |а )?'+C.came+' (\\d+(?:,\\d+)? ?(?:г|гр|грамм[а-я]*)) ('+C.part+')(?=\\s*(?:,|$|[.!?]))','g'),
      function(all,b,verb,animal,g,part){ return b+name(verb,animal,part)+' '+g });
  }
  /* «йогурт не с фруктами» — «без фруктов», «не жирный творог» — «нежирный», «чай не сладкий» — «чай без сахара» (24.12.2026) */
  function notSo(s){
    var N=(data()||{}).not_so, W=(data()||{}).without, SW='не ?сладк(?:ий|ая|ое|ого|ую)(?=[\\s,.;]|$)'; if(!N||!W||!/(?:^|\s)не/.test(s)) return s;
    /* «съел не белый хлеб, а чёрный», «чай не с сахаром, а с мёдом» — верное второе; сразу поправкой («нет, не с сахаром, а с мёдом») — в turn */
    var Q=N.what, two=function(x,a){ return rx(N.lead).test(a)?null:a.replace(/[\s,]+$/,'')+' ' };
    s=s.replace(rx('^(.*?)(?:^|[\\s,])не (?:'+Q+') ([а-я]{3,})[\\s,]+(?:а|но) ('+Q+')(?=[\\s,.;!]|$)'),function(x,a,noun,good){ var b=two(x,a); return b==null||rx('^(?:'+Q+')$').test(noun)?x:b+good+' '+noun })
       .replace(rx('^(.*?)(?:^|[\\s,])не (?:'+Q+'|(?:со?|на|из) [а-я]{3,}(?: [а-я]{3,})?)[\\s,]+(?:а|но) (?=(?:'+Q+')(?=[\\s,.;!]|$)|(?:со?|на|из|без) [а-я]{3})'),function(x,a){ var b=two(x,a); return b==null?x:b })
       .replace(rx('(\\d(?: ?(?:г|гр|грам+[а-я]*|мл|шт[а-я]*|стакан[а-я]*|куск[а-я]*|тарелк[а-я]*))?|[а-я]{3,})[\\s,]+а не (?:(?:со?|на|из) )?(?!сегодня|вчера|позавчера|завтра|обед|ужин|перекус|утр|днем|вечер|ноч)[а-я]{3,}(?=(?:[\\s,]*\\d+ ?(?:г|гр|грам+[а-я]*|мл|шт[а-я]*)?)?[\\s,.!]*$)'),function(x,a,at){ return rx(N.lead).test(s.slice(0,at)+a+' ')?x:a });
    return s.replace(/(^|\s)не (?:с|со) ([а-я]+)(?=[\s,.;!]|$)(?![\s,]+(?:а|но) )/g,function(x,a,w){ return N.with[w]?a+'без '+N.with[w]:x })
      .replace(/(^|\s)не на (?:(молоке)|воде)(?=[\s,.;!]|$)(?![\s,]+(?:а|но) )/g,function(x,a,milk){ return a+(milk?'на воде':'на молоке') })
      .replace(rx(N.apart,'g'),'$1не $2').replace(rx(N.join,'g'),'$1не$2')
      .replace(rx('('+W.drink+'[а-я]*(?: [а-я]+(?:ый|ий|ой|ая|ое))*(?: со? [а-я]+(?:ом|ем|ой|ей|ью))?),? '+SW,'g'),'$1 без сахара').replace(rx('(^|\\s)'+SW+'(?='+W.drink.replace('(?:^|\\s)','\\s')+')([а-яё ]*)','g'),'$1$2 без сахара');
  }
  /* «два бутерброда с сыром: в 8 и в 11» — по одному на час: блюдо дальше разойдётся на хлеб и сыр, и «два» стало бы двойным весом в каждый час (24.12.2026) */
  function perHour(s,numbers){
    var n=' '+(numbers?nrm(numbers(s)):nrm(s)).trim(), m=/^(.*? )(\d+)( (?:[а-я]+ ){1,3}(?:с|со|из) [а-я ]+?)( ?[:,—–-]? )((?:в|во|около|к|утром|днем|вечером|ночью)(?= ).*?)[.! ]*$/.exec(n);
    if(!m||/\d/.test(m[1])) return s;
    var list=m[5].split(/ ?, ?(?:и )?| и /);
    return +m[2]===list.length&&list.length>1&&list.every(function(x){ return /^(?:(?:(?:в|во|около|к) )?\d{1,2}(?::\d{2})?(?: (?:утра|дня|вечера|ночи))?|утром|днем|вечером|ночью|в обед)$/.test(x) })?(m[1]+'1'+m[3]+m[4]+m[5]).trim():s;
  }
  /* Вес и доля, названные рядом с другой едой (проба сайта, 01.01.2027): «рис 150 с курицей 120» — два продукта и два веса; «3 бутерброда с сыром, сыра по 20» —
     по столько на каждый; «шоколадка 100, половину отдала» — съедена половина; «банан, очищенный 120» — вес того же банана; «пельмени 10 штук, сметана 30» — граммы.
     Слова — live_speech.amounts. null — во фразе такого нет */
  function amounts(t){
    var A=(data()||{}).amounts, G='(?: ?(?:г|гр|грам+[а-я]*))?', END='(?=\\s*(?:[,.;!]|$)|\\s(?:и|плюс)\\s)', s=t, k, lead; if(!A||!/\d/.test(t)&&!rx(A.taken).test(t)) return null;
    function num(x){ return parseFloat(String(x).replace(',','.')) }
    function out(v){ return String(Math.round(v*10)/10).replace('.',',') }
    s=s.replace(rx(A.taken),'');
    /* «авокадо 200 г вместе с косточкой, косточка 40 г, кожура 30 г» — 130 г; «вместе с мамой», «вместе с котлетой» — просто «с» */
    s=s.replace(rx('^((?:.*[,;] ?)?[а-я]{3,}(?: [а-я]{3,})?)((?: \\d+ (?:штук[аи]?|шт))?,?) (\\d{2,4})'+G+' (вместе )?со? '+A.waste+'((?:[ ,]+(?:и )?'+A.waste+' \\d{1,3}'+G+')+)[.! ]*$'),function(x,b,pcs,n,together,list){
      var w=list.match(/\d+/g).map(num), left=num(n)-w.reduce(function(a,c){ return a+c },0);
      return left>0&&(together||pcs.length>1||w.length>1||/панц/.test(list))?b+' '+n+' г, несъедобное '+out(num(n)-left)+' г':x });   // вычтет разбор веса и покажет: «200 г − несъедобное 30 г»
    s=s.replace(rx('^вместе со? ([а-я]{3,}) (?:я )?(?:съел|съела|поел|поела|ел|ела) (?=[а-я\\d])'),function(x,w){ return rx(A.not_food).test(w)?x:(w==='чаем'?'чай':w)+', ' });
    s=s.replace(rx('^(?:мы )?по(ужин|обед|завтрак)а(?:л|ла|ли) (?:вместе )?со? '+A.people+'(?=\\s*[,:])'),'$1');
    s=s.replace(rx('(^|\\s)вместе со? '+A.people+'(?=\\s*(?:[,.;!]|$)|\\s)'),'$1');
    s=s.replace(rx('(^|\\s)вместе (?=со? (?!'+A.waste+'|(?:тарел|миск|чаш|круж|стакан|посуд|контейн|лот|кастр|сковор|банк|баноч|бутыл|упаков|пакет|пиал|салатн|блюд|крышк|ложк|вилк|поднос)))'),'$1');   // «рис 150 вместе с тарелкой» — посуда, а не вторая еда
    s=s.replace(rx('^((?:.*[,;] ?)?)(\\d) ([а-я]{3,}) со? (([а-я]{3})[а-я]+)[ ,]+(\\5[а-я]*) по (?:(\\d{1,3})'+G+'|(?:1 |одной |одному )?('+A.spoon+'))(?: (?:на )?кажд[а-я]+)?[.! ]*$'),function(x,b,n,dish,w,st,food,g,sp){
      return b+(rx(A.bread).test(dish)?'хлеб '+50*n+' г':n+' '+dish)+', '+food+' '+(sp?n+' '+(/^ч/.test(sp)?'чайные ложки':'ложки'):out(n*num(g))+' г') });
    /* «на обед курица 150 с рисом 120», «…в 14:30»: приём, день и время вес не прячут */
    lead=(rx(A.lead).exec(s)||[''])[0]; s=s.slice(lead.length);
    for(k=0;k<3;k++) s=s.replace(rx('(^|[,;] ?|\\sи )((?:[а-я]{2,} ){1,3})(\\d{2,4})('+G+') со? ((?:[а-я]+(?:ой|ей|ым|им|ыми|ими) )?)([а-я]{2,}(?:ом|ем|ой|ей|ью|ами|ями)|авокадо|киви|манго|пюре)((?:, ?[а-я]{3,})?) (\\d{2,4})('+G+')(?:'+END+'|(?='+A.tail+'))'),function(x,b,food,n,g1,adj,w,again,m,g2){
      if(g1&&g2&&!again) return x;   // «котлета 90 г с картошкой 150 г» понятно и так
      var a=again.replace(/^, ?/,''); if(rx(A.not_pair).test(food)||rx(A.not_food).test(adj+w)||a&&a.slice(0,3)!==w.slice(0,3)) return x;
      /* «манты 300 с бараниной 100» — готовое блюдо на 300 г, баранина внутри; соус к нему отдельно */
      if(rx(A.filled).test(food)&&!rx('^'+A.sauce).test(w)&&!/^масл/.test(w)||rx(A.drink).test(food)&&!rx(A.drink_add).test(w)) return x;
      /* «сырники 10 со сметаной 50» — десять штук: небольшое число остаётся, как сказано */
      return b+food+n+(g1||num(n)>20?' г, ':', ')+(a||adj+(w==='чаем'?'чай':w))+' '+m+' г' });
    s=lead+s;
    function share(n,part){ return out(Math.round(num(n)*(/^пол/.test(part)?0.5:/^трет/.test(part)?2/3:0.75)))+' г' }
    var GAVE='(?:'+A.gave+'(?: (?!и |еще |потом )[а-я]{3,})?|'+A.kept+')';
    s=s.replace(rx('^((?:.*[,;] ?)?[а-я][а-я ]*? )(\\d{2,4})'+G+'[ ,]+(?:но |а |и )?(?:('+A.part+') (?:я )?'+GAVE+'|'+GAVE+' ('+A.part+'))(?=[.! ]*$|, ?[а-я])'),function(x,b,n,p1,p2){ return b+share(n,p1||p2) });
    s=s.replace(rx('^(?:'+A.gave+' ('+A.part+')|('+A.part+') '+A.gave+'), ?([а-я][а-я ]*? )(\\d{2,4})'+G+'(?=[.! ]*$)'),function(x,p1,p2,b,n){ return b+share(n,p1||p2) });
    s=s.replace(rx('(^|[,;] ?)([а-я]{3,})((?: [а-я]{3,})?), (?:без (?:кожуры|шкурки|скорлупы)|'+A.peeled+') (\\d{2,4})'+G+END),function(x,b,food,adj,m){ return rx(A.size).test(food)?x:b+food+(rx(A.size).test(adj.trim())?'':adj)+' '+m+' г' });
    s=s.replace(rx('(^|[,;] ?)(?:кусок|кусочек|ломтик|ломоть) (\\d{2,3}) ([а-я]{4,})'+END),'$1$3 $2 г');
    s=s.replace(rx('(^|[,;] ?)('+A.grain+') (\\d{2,4})'+G+' готов(?:ого|ой|ых|ый|ая|ые)'+END),'$1$2 $3 г');
    s=s.replace(rx('^(.*\\d[^,]*), ?('+A.sauce+') (\\d{2,3})[.! ]*$'),function(x,b,w,m){ return rx(A.fat).test(b)?x:b+', '+w+' '+m+' г' });
    return s===t?null:s.trim();
  }
  /* «съел борщ 300, калорий сколько» — то же, что «сколько калорий» (02.01.2027) */
  function inOrder(text){ return String(text).replace(/(^|[\s,])(калори[йи]|ккал|белка|белков|жира|жиров|углеводов|сахара|клетчатки) сколько(?=[\s.!?]*$)/i,'$1сколько $2') }
  function clean(text,numbers,hour){ var c=cleaned(text,numbers,hour); return typeof c==='string'?perHour(c,numbers):c }
  function cleaned(text,numbers,hour){
    var D=data(); if(!D||typeof text!=='string') return text;
    var s=name(text), t=nrm(s), T=D.turn||{}, said=numbers?nrm(numbers(t)):t;
    /* «запомни…», «найди рецепт…», «чай на ночь: на 100 г 20 ккал» — здесь название, его не трогаем */
    if(D.keep&&rx(D.keep).test(t)) return s;
    if(T.own_per100&&(rx(T.own_per100).test(said)||rx(T.own_piece).test(said))) return s.replace(rx(D.pause_lead,'i'),'');
    /* «съел яблоко, это полезно» — без замечания это уже не вопрос */
    /* «гречка, воды сколько наливать», «банан до тренировки или после» — вопрос и без знака: голосом его не поставить (01.01.2027) */
    if(D.unmarked&&!/\?/.test(t)&&!/(?:^|\s)(?:вы|по|до|на)?(?:пил|ел|съел|лил|налил|добавил)[аи]?(?=\s|$)/.test(t)&&rx(D.unmarked).test(t.replace(/[\s.!,]+$/,''))) return s.replace(/[\s.!,]+$/,'')+'?';
    var bare=commas(rules(D.clean.filter(function(r){ return r.first }),' '+t+' ')); if(bare!==commas(t)&&/[а-я]{3,}/.test(bare)){ s=bare; t=nrm(bare) }
    if(D.ask&&rx(D.ask).test(t)){ var a=commas(rules(D.clean.filter(function(r){ return r.ask }),' '+t+' ')); return a===commas(t)?s:a }
    var am=amounts(numbers?nrm(numbers(t)):t); if(am) t=am;
    var c=commas(rules(D.clean,' '+carve(notSo(washed(t)))+' ',hour));
    /* правила про вес: числа словами и цифрами — одно и то же */
    var n=numbers?nrm(numbers(c)):c, w=commas(rules(D.weights,' '+n+' '));
    var l=left(w); if(l!==commas(n)) c=l;
    c=commas(rules(D.dishes,' '+traits(plain(headed(each(c,numbers))))+' '));
    if(!am&&c===commas(t)) return s;
    /* «у мамы сахар 14», «сахар перед сном 12» — так говорят о сахаре крови: фраза остаётся как есть, иначе в дневник легло бы 14 г сахара (24.12.2026) */
    if(D.sugar_alone&&rx(D.sugar_alone[0]).test(c)&&rx(D.sugar_alone[1]).test(t)) return s;
    return /[а-яa-z]{2,}/.test(c)?c:s;
  }

  /* час словами — цифрами; ʰ — сказано без «утра» и «вечера»: бот возьмёт ближайшее прошедшее */
  function hourWords(s){
    var K=data().spoken_hours; if(!K) return s;
    return s.replace(rx(K.past,'g'),function(m,a,k,h){ return a+'в '+(K.order.indexOf(h)||12)+':'+(/^пол/.test(k)?'30':'15')+'ʰ' })
            .replace(rx(K.to,'g'),function(m,a,k,h){ var v=/^\d/.test(h)?+h:h==='один'?1:K.name.indexOf(h)+1; return v>0&&v<25?a+'в '+(v-1||12)+':'+pad(60-K.minus[k])+(v>12?'':'ʰ'):m });
  }
  /* «проснулся в 10», сказанное вечером, — 10 утра, а не 22:00 */
  function wakeHour(clock,body){
    var h=/(\d{1,2})(?::(\d{2}))?/.exec(clock); if(!h||/утра|дня|вечера|ночи/.test(clock)||!rx(data().spoken_hours.woke).test(body)) return clock;
    return +h[1]>=4&&+h[1]<12?'в '+(+h[1])+(h[2]?':'+h[2]:'')+' утра':clock;
  }

  /* «съел один банан после того как проснулся в 10» — банан в 10:00; «когда встал, выпил кофе» — кофе; «банан до работы» — банан: когда это было, в название не идёт.
     Из придаточного остаётся время, если другого не названо, и съеденное («после того как поел суп, выпил чай»). food — есть ли в словах еда */
  function moment(text,numbers,food){
    var D=data(), K=D&&D.moment; if(!K||typeof text!=='string'||/\?/.test(text)) return text;
    var bed=rx(K.skip).test(' '+commas(nrm(text))+' ')?text:text.replace(/(^|\s)за (?:(?:[а-яё]+|\d+) )?(?:минут[ыу]?|час(?:а|ов)?|полчаса) до сна(?=[\s,.;!?]|$)/gi,'$1перед сном'); if(bed!==text) return moment(bed,numbers,food);   // «кефир за полчаса до сна»: раньше в название шло «кефир за полчаса»
    var t=' '+commas(nrm(text))+' ', first=t, any=rx(K.any), eat=rx(K.eat), m, n;
    if(!any.test(t)||rx(K.skip).test(t.replace(/ т(?:ого|ем)[ ,]+как /g,' '))) return text;
    t=hourWords(t); if(numbers) t=' '+commas(nrm(numbers(t)))+' ';
    var same=commas(t);                                                                        // ничего не убрано — фраза как была: «добавь кофе в девять ноль пять»
    for(n=0;n<3&&(m=rx(K.join).exec(t));n++){
      var before=t.slice(0,m.index).trim(), rest=t.slice(m.index+m[0].length).trim(), e=rest.search(/[.;!]/), tail='', body, x;
      if(e>=0){ tail=rest.slice(e); rest=rest.slice(0,e).trim() }
      var bare=before.replace(/[,.;!]+$/,'').trim(), off=rx(K.offset).exec(bare), main=(off?bare.slice(0,off.index):bare).trim(), lead=!eat.test(main)&&!(main&&food(main)), at=eat.exec(rest);
      if(at&&at.index===0){ if(m[3]) return text; t=' '+(before?before+' ':'')+rest+tail+' '; continue }   // «после того как поел суп, выпил чай» — съедено и то и другое
      if(lead){
        if(at){ body=rest.slice(0,at.index); rest=rest.slice(at.index) }
        else { x=rest.indexOf(','); if(x<0) return text; body=rest.slice(0,x); rest=rest.slice(x+1) }
        if(!food(rest)) return text;
      } else {
        x=rest.search(/,|(?: (?:и|а|но|потом|затем|еще))* (?:я )?(?:съел|сьел|поел|ел|выпил|пил|попил|перекусил|доел|допил)[аи]?(?=[ ,]|$)/); body=x<0?rest:rest.slice(0,x); rest=x<0?'':rest.slice(x);
        var bits=body.split(/ и /); for(x=1;x<bits.length&&!food(bits[x]);x++); if(x<bits.length){ rest=' и '+bits.slice(x).join(' и ')+rest; body=bits.slice(0,x).join(' и ') }
        /* «груша, когда проснулся, 200 г», «груша после того как проснулся 200 г» — вес о груше, а не о пробуждении (24.12.2026) */
        var am=/\d/.test(main)?null:rx('^(.*[а-я]{3,}(?: (?:в|во|около|к) \\d{1,2}(?::\\d{2})?ʰ?)?(?: (?:утра|дня|вечера|ночи))?) ('+HOWMUCH+'|\\d{3,})$').exec(body.trim());
        if(am&&!/(?:^|[\s\d])(?:раз|мин|подход|дн[яе]|день|недел|месяц|процент|%|полд)/.test(am[2])){ body=am[1]; main+=' '+am[2] }
      }
      body=body.replace(/,/g,' ').replace(/\s+/g,' ').trim();
      if(m[3]&&!rx(K.life).test(' '+body+' ')) return text;   // «когда», «пока» — только с глаголом: «пока шёл домой», а не «пока только кофе»
      var own=rx(K.time).test(' '+(lead?main+' '+rest:main))||!lead&&/^[\s,]+[^,.;]/.test(rest)&&!(' '+rest.replace(/^[\s,]+/,'').split(/[,.;]/)[0]).replace(rx(K.time),'').trim(), tm=own?null:rx(K.time).exec(' '+body), clock=tm?wakeHour(tm[1],m[0]+' '+body):'';
      if(clock&&off) clock=shift(clock,off,/(?:^| )за (?:[а-я-]+ )*(?:\d|пару|полчаса|час|несколько)/.test(off[0])||/^(?:до|перед)/.test(m[2]||''));
      t=' '+(lead?[main,clock,rest.replace(/^[\s,]+/,'')]:[main,clock]).filter(Boolean).join(' ')+(lead?'':rest)+tail+' ';
    }
    var cut=t.replace(rx(K.noun,'g'),'$1'); if(cut!==t&&food(cut)) t=cut;
    t=commas(t); return t===commas(first)||t===same||!/[а-яa-z]{2,}/.test(t)?text:t;
  }
  /* «через полчаса после того как проснулся в 10» — в 10:30; «за час до того как лёг в 11 вечера» — в 10 вечера */
  function shift(clock,off,back){
    var h=/(\d{1,2})(?:[:.](\d{2}))?/.exec(clock), part=/(утра|дня|вечера|ночи)/.exec(clock), q=off[1]?parseFloat(off[1].replace(',','.')):1, min;
    if(!h||off[1]&&!q) return clock;
    min=/^пол/.test(off[2])?30:/^час/.test(off[2])?q*60:q; min=+h[1]*60+(+h[2]||0)+(back?-min:min); if(!(min>0&&min<1440)) return clock;
    return 'в '+Math.floor(min/60)+':'+pad(Math.round(min%60))+(min/60<13?part?' '+part[1]:'ʰ':'');
  }

  /* «миндаль, вес скажу позже», «кладу творог, сейчас взвешу» — фраза без этих слов; null — таких слов нет */
  function unweighed(text){
    var D=data(), t=nrm(text), c; if(!D||!D.weigh_later) return null;
    c=commas(t.replace(rx(D.weigh_later,'g'),' ')); return c!==commas(t)&&/[а-яa-z]{2,}/.test(c)?c:null;
  }

  /* «жареное», «съел острое», «обычный» — описание без самого продукта: что спросить; null — продукт назван */
  function bare(text){
    var D=data(), w=nrm(text).replace(/\d+(?:[.,]\d+)?/g,' ').split(/[^а-яa-z]+/).filter(function(x){ return x&&!rx(D.bare_skip).test(x) }), hit;
    if(!w.length&&D&&/(?:^|\s)просто(?:\s|$)/.test(nrm(text))) return {ask:'простое',word:'простой'};
    if(!D||w.length!==1) return null;
    hit=D.bare.filter(function(b){ return rx(b[0]).test(w[0]) })[0]; return hit?{ask:hit[1],word:w[0]}:null;
  }

  /* ── таблетка без названия и болезнь: не еда и не добавка ──
     «Запил таблетку чаем», «выпил кофе с таблеткой» — напиток записать, а лекарства ведёт Day. Раньше Meal искал добавку «чаем», а «диабет» уходил в
     недостающие продукты (28.12.2026). Названия лекарств знает база (HappyKnow.drug) */
  function drug(w){ var K=typeof window!=='undefined'&&window.HappyKnow; return rx('(?:^|\\s)'+data().aside.pill+'(?=\\s|$)').test(w)||!!(K&&K.drug&&K.drug(w)) }
  function pillOnly(b){
    var A=data().aside;
    return !!A.pill&&drug(b)&&(' '+b.replace(/[–—-]/g,' ')+' ').replace(rx(A.pill_for,'g'),' ').trim().split(/\s+/).every(function(w){ return rx(A.pill_word).test(w)||drug(w) });
  }
  function illOnly(b){ var K=typeof window!=='undefined'&&window.HappyKnow, x=K&&K.terms&&!/аллерг|непереносимост|нельзя|запретил/.test(b)?K.terms(b):null; return !!x&&!x.did }
  /* «запил таблетку зеленым чаем» → «выпил таблетку, выпил зеленый чай»; «таблетку с кофе» и «кофе с таблеткой» — так же */
  function washed(t,pills){   // pills — только то, что выпито с таблеткой
    var A=data().aside; if(!A||!A.drinks||!/ с |запил/.test(t)) return t;
    function drink(s){
      var w=s.split(' '), last=w.pop(), to=A.drinks[last]; if(!to||w.length>1) return A.drunk_from[w[0]]&&w.length===1?A.drunk_from[w[0]]+' '+last:'';
      return !w.length?to:/(?:ым|им)$/.test(w[0])?w[0].slice(0,-1).replace(/ы$/,'ый').replace(/и$/,'ий')+' '+to:/[ое]й$/.test(w[0])&&/у$/.test(to)?w[0].slice(0,-2)+(/ей$/.test(w[0])?'юю':'ую')+' '+to:'';
    }
    var pill='((?:(?:эту|свою|свои|одну|две|обе|все) )?[а-я]+(?: (?:от|для) [а-я]+)?)', with_='((?:[а-я]+ )?[а-я]+)(?=$|[\\s,.!])';
    t=t.replace(rx('(^|[\\s,])запил([аи]?) '+pill+' '+with_,'g'),function(all,a,g,x,y){ var d=drug(x)&&drink(y); return d?a+'выпил'+g+' '+x+', выпил'+g+' '+d:all })
      .replace(rx('(^|[\\s,])(?:вы)?пил([аи]?) '+pill+' (?:вместе )?с '+with_,'g'),function(all,a,g,x,y){ var d=drug(x)&&drink(y); return d?a+'выпил'+g+' '+x+', выпил'+g+' '+d:all })
      .replace(rx('((?:^|[\\s,])(?:(?:вы|за|до)?пил|съел|поел)[аи]? [^,.;!?]+?) (?:вместе )?с ([а-я]+)(?=$|[\\s,.!])','g'),function(all,a,x){ return drug(x)&&!drug(a)?a+', выпил '+x.replace(/кой$/,'ку').replace(/ками$/,'ки').replace(/ством$/,'ство').replace(/ом$/,''):all });
    return pills?t:t.replace(rx('(^|[\\s,])запил([аи]?) '+with_,'g'),function(all,a,g,y){ var d=drink(y); return d?a+'выпил'+g+' '+d:all });
  }

  /* «выпил таблетку с кофе, это нормально» — о таблетке отвечает справка, а кофе — запись: что выпито вместе с ней */
  function pillDrinks(text){ var t=nrm(text), w=washed(t,true); return w===t?[]:w.split(/[,.;!?]+/).map(function(c){ return c.trim() }).filter(function(c){ return /^(?:вы)?пил[аи]? /.test(c)&&!drug(c) }) }

  /* ── что не про еду ── */
  function clauses(t){ return t.split(/(\s*(?:[;!?\n]|[,.](?!\d))+\s*|\s(?:и|а|но|потом|затем)\s)/) }   // «37,5» — одно число
  /* calm — в фразе нет вопроса: «у меня гипертония, сколько соли можно» — болезнь тут условие вопроса */
  function asideKind(c,calm){
    var A=data().aside, F=data().future, b=c.trim().replace(rx(A.lead),'').trim();
    if(F&&rx(F.match).test(c)&&!rx(F.not).test(c)) return 'later';
    if(b&&calm&&(pillOnly(b)||illOnly(c))) return 'body';
    if(!b||rx(A.not).test(b)) return null;
    if(rx(A.body).test(b)&&!/\d\s?(?:г|гр|грамм[а-я]*|мл|л|кг)(?:\s|$)/.test(b)) return 'body';
    return rx(A.day).test(b)?'day':rx(A.sport).test(b)?'sport':null;
  }
  /* null — всё про еду; иначе {text — еда из фразы, day:[…], sport:[…], later:[…] — ещё не съедено, soon:[…] — та же еда без «заказал» и «буду»,
     wake — во сколько встал, минуты, woke — с этого рассказ и начался} */
  function aside(text,food,numbers){
    var D=data(); if(!D||!D.aside||typeof text!=='string'||rx(D.aside.ask).test(nrm(text))||rx(D.aside.whole).test(nrm(text))) return null;
    var t=nrm(text), out={text:'',day:[],sport:[],later:[],soon:[],wake:null,woke:false}, keep=[], hit=false, when=null, lead=rx('^(?:(?:и|а|но|потом|затем|дальше|еще|ну|вот)\\s+)+'), F=D.future, o=F.ordered&&!rx(F.ordered_not).test(t)&&rx(F.ordered).exec(t), bits;
    if(o&&food(t.slice(o.index+o[0].length))){ hit=true; out.later.push(t.slice(o.index).replace(/^[\s,.;]+/,'')); if(!rx(F.far).test(t)) out.soon.push(t.slice(o.index+o[0].length)); t=t.slice(0,o.index) }   // «сижу в кафе, заказал борщ» — всё после «заказал» ещё не съедено
    if(!o&&F.ordered_but&&(o=rx(F.ordered_but).exec(t))){   // «заказал суши, а съел борщ» — суши не съедены; «заказал плов, а съел 200 г» — плов съеден
      var own=t.slice(o.index+o[0].length), first=o[1].replace(/^\S+ /,'');
      if(food(first)&&food(own)&&!first.split(' ').some(function(w){ return w.length>3&&own.indexOf(w.slice(0,4))>=0 })){ hit=true; out.later.push(o[1]); t=t.slice(0,o.index)+' '+own }
    }
    if(!hit&&F.ordered_left&&(o=rx(F.ordered_left).exec(t))){   // «взял курицу 200 г и рис 90 г, рис не съел» — съедено остальное
      var had=o[1].replace(/^\S+ (?:(?:себе|нам|с собой) )*/,'').split(/\s*,\s*|\s+и\s+/).filter(Boolean), key=o[2].split(' ').filter(function(w){ return w.length>2&&food(w) }).map(function(w){ return w.slice(0,w.length>3?4:3) });
      var ate1=had.filter(function(x){ return !key.some(function(k){ return rx('(?:^|\\s)'+k).test(x) }) });
      if(key.length&&ate1.length&&ate1.length<had.length&&had.every(function(x){ return food(x) })){ hit=true; t=t.slice(0,o.index)+' съел '+ate1.join(' и ')+' ' }
    }
    if(!hit&&F.ordered_ate&&(o=rx(F.ordered_ate).exec(t))){   // «заказал борщ и чай, выпил чай» — съедено названное после глагола, и один раз
      var ate=o[2]+t.slice(o.index+o[0].length), verb=o[1].split(' ')[0], meal='', part=o[1].replace(/^\S+ (?:(?:себе|нам|с собой) )*/,'').replace(/^(?:на )?(завтрак|обед|ужин|перекус)[ :—–-]+/,function(x,m){ meal='на '+m+' '; return '' }).split(/\s*,\s*|\s+и\s+/).filter(Boolean);
      var said=function(x,where){ return x.split(' ').some(function(w){ return w.length>2&&food(w)&&rx('(?:^|\\s)'+w.slice(0,w.length>3?4:3)).test(where) }) };
      var rest=part.filter(function(x){ return !said(x,ate) }), own1=part.filter(function(x){ return said(x,ate) });
      /* «взял рис 200 г и котлету 90 г, съел только котлету» — вес уже назван */
      if(!/\d/.test(ate)&&own1.some(function(x){ return /\d/.test(x) })&&ate.slice(o[2].length).replace(/[.,!]/g,' ').split(/\s+/).every(function(w){ return !w||/^(?:и|только|лишь|весь|всю|все|свой|свою|целиком|полностью)$/.test(w)||own1.some(function(x){ return x.split(' ').some(function(y){ return y.length>2&&y.slice(0,4)===w.slice(0,4) }) }) })) ate=o[2]+own1.join(' и ');
      if(meal&&!rx('(?:завтрак|обед|ужин|перекус)').test(ate)) ate=meal+ate;
      if(food(ate)&&part.every(function(x){ return food(x) })&&(rest.length<part.length||/^заказ/.test(verb))){
        hit=true; t=t.slice(0,o.index)+' '+ate; if(rest.length){ out.later.push(verb+' '+rest.join(' и ')); if(!rx(F.far).test(t)) out.soon.push(rest.join(' и ')) } }
    }
    bits=clauses(' '+t+' ');
    var after=false;
    var calm=!/\?/.test(text)&&!bits.some(function(x,n){ return n%2===0&&rx(D.aside.ask).test(x.trim()+' ') });
    for(var i=0;i<bits.length;i+=2){
      var c=bits[i].trim(), k=c?asideKind(c,calm):null;
      if(!k&&c&&i&&out.later.length&&!keep.length&&(rx(F.then).test(c)||rx(F.then).test(bits[i-1].trim()+' ')||after&&/^\s*(?:и|,)\s*$/.test(bits[i-1]))&&!rx(D.aside.eaten).test(c.replace(/\d.*/,''))&&food(c)){ hit=after=true; out.later.push(c.replace(lead,'')); if(!rx(F.far).test(t)) out.soon.push(c.replace(lead,'')); continue }   // «сначала съем салат, потом суп» — и суп ещё не съеден
      if(k==='body'){ hit=true; out.day.push(c.replace(lead,'')); when=timeOf(c,when,numbers); continue }
      if(k==='later'&&(rx(F.bare).test(c)||rx(F.supplement).test(c))){ hit=true; out.later.push(c.replace(lead,'')); continue }   // «через час буду обедать» — еда ещё не названа
      if(k&&food((k==='later'?c.replace(rx(D.future.match),' '):c.replace(rx(D.aside.lead),'')).replace(rx(D.aside.strip,'g'),' '),k==='later')===(k==='later')){
        hit=true; out[k].push(c.replace(lead,'')); if(k==='later'&&!rx(F.far).test(t)) out.soon.push(c.replace(rx(F.match),' '));
        var w=rx(D.aside.wake).exec(numbers?nrm(numbers(hourWords(c))):hourWords(c)); if(w&&+w[1]<24){ out.wake=+w[1]*60+(+w[2]||0); out.woke=!keep.length }
        if(k!=='later') when=timeOf(c,when,numbers);
        continue;
      }
      if(c){ keep.push((keep.length&&i?bits[i-1]:'')+(when?withTime(bits[i],when,numbers):bits[i])); when=null }
    }
    if(!hit) return null;
    out.text=keep.join('').replace(/\s+/g,' ').replace(/\s+([,.;!?])/g,'$1').replace(/^[\s,.;!?]+|[\s,.;]+$/g,'').replace(/^(?:и|а|но|потом|затем)\s+/,'').replace(/\s+(?:и|а|но|потом|затем)$/,'').trim();
    /* «голова болит, можно ли кофе» — рядом вопрос: на него отвечают прежние правила и база всей фразой, а не «это не про еду» */
    if(!food(out.text,true)&&keep.some(function(c){ return rx(D.aside.ask).test(nrm(c.replace(/^[\s,.;!?]+/,''))+' ') })) return null;
    if(!food(out.text,true)){ var bare=out.text.replace(rx(D.aside.after_it,'g'),' ').trim(); out.text=bare!==out.text&&food(bare,true)?bare:rx(D.aside.eaten).test(out.text)?out.text:'' }
    return out;
  }
  /* «вчера вечером погулял, потом съел яблоко» — «вчера вечером» остаётся у яблока */
  function timeOf(c,was,numbers){
    c=hourWords(c); var A=data().aside, s=numbers?nrm(numbers(c)):c, d=rx(A.when_day).exec(s), p=rx(A.when_part).exec(s), h=rx(A.when_sleep).test(s)?null:rx(A.when_clock).exec(s);
    return {day:d?d[1]:was&&was.day||null,part:p?p[1]:!d&&!h&&was&&was.part||null,clock:h?wakeHour(h[1].replace(/^(?:(?:где-то|примерно) )?(?:до|около) /,'в '),s):null};
  }
  function withTime(b,w,numbers){
    var A=data().aside, s=numbers?nrm(numbers(b)):b, rel=rx(A.when_rel).exec(s), h=rel&&w.clock&&/(\d{1,2})(?::(\d{2}))?ʰ?(?: (утра|дня|вечера|ночи))?/.exec(w.clock), own, add=[], m;
    /* «в 10 пробежал 5 км, через час банан» — 11:00; без часа — часть дня: «утром пробежался, через час омлет» */
    if(rel){ b=s=s.replace(rel[0],' '); if(h){ m=(+h[1]+(/^(?:дня|вечера)$/.test(h[3])&&+h[1]<12?12:0))*60+(+h[2]||0)+(/^полчаса/.test(rel[2])?30:Math.round((rel[1]?{'полтора':1.5,'пару':2}[rel[1]]||parseFloat(rel[1].replace(',','.')):1)*(/^мин/.test(rel[2])?1:60))); w={day:w.day,part:null,clock:'в '+Math.floor(m/60)%24+':'+pad(m%60)+(h[3]||m>=780?'':'ʰ')} } }
    own=rx(A.when_own).test(s);
    /* после ночи наступило утро: «вчера ночью плохо спал, утром кофе» — кофе уже сегодняшний */
    if(w.day&&!rx(A.when_day).test(s)&&!(own&&w.part==='ночью')) add.push(w.day);
    if(!own&&(w.part||w.clock)){ if(w.part) add.push(w.part); if(w.clock) add.push(w.clock) }
    return add.length?b.replace(/^(\s*(?:(?:и|а|но|потом|затем|дальше|еще|ну|вот)\s+)*)/,function(m){ return m+add.join(' ')+' ' }):b;
  }

  /* ── вопрос о своих записях (карта ситуаций 59–63): «сколько белка было на завтрак», «что я ел 20 декабря», «ел ли я вчера рыбу»,
     «когда я последний раз пил кофе», «сколько кофе сегодня». Отвечают записи дневника; null — вопрос не об этом ── */
  /* дни из вопроса: from и to — сдвиг от сегодня (−1 — вчера), kind — как назван день, said — его слова, text — вопрос без него */
  function period(t,A){
    var O=data().own, now=A.date(0), out={from:0,to:0,kind:null,text:t}, m, x;
    function take(h,kind,from,to){ out.kind=kind; out.from=from; out.to=to; out.said=kind==='day'?h[1]:h[0].trim(); out.text=(t.slice(0,h.index)+' '+t.slice(h.index+h[0].length)).replace(/\s+/g,' ').trim(); return out }
    function since(iso){ return Math.round((new Date(now+'T12:00:00')-new Date(iso+'T12:00:00'))/864e5) }
    if((m=rx(O.ago).exec(t))){ x=m[2]?7:+m[1]; return take(m,'date',-x,-x) }
    if((m=rx(O.week).exec(t))) return take(m,'week',-6,0);
    if((m=rx(O.month).exec(t))) return take(m,'month',-29,0);
    if((m=rx(O.day).exec(t))){ x={'сегодня':0,'вчера':-1,'позавчера':-2}[m[1]]; return take(m,'day',x,x) }
    if((m=rx(O.weekday).exec(t))){ x=(new Date(now+'T12:00:00').getDay()-O.weekdays.indexOf(m[1])+7)%7||7; return take(m,'weekday',-x,-x) }
    if((m=rx(O.date).exec(t))||(m=rx(O.date2).exec(t))){
      var d=+m[1], mo=O.months.indexOf(m[2])+1||+m[2], y=+now.slice(0,4), md='-'+pad(mo)+'-'+pad(d);
      if(d>0&&d<32&&mo>0&&mo<13){ x=since(y+md); if(x<0) x=since((y-1)+md); return take(m,'date',-x,-x) }
    }
    return out;
  }
  function diary(flat,q,A){
    var D=data(), O=D.own, Y=D.say, T=D.turn, m; if(!O) return null;
    var P=period(flat.replace(rx(O.lead),''),A), r=P.text, perDay=false;
    var named=P.kind==='date'||P.kind==='weekday', late=!P.from&&!P.to&&A.night&&!A.items(A.date(0)).length; if(late) P.from=P.to=-1;   // до утра «сегодня» — прошедший день
    var one=P.from===P.to, date=A.date(P.to), meal=rx(O.meal).exec(r), body=meal?(r.slice(0,meal.index)+' '+r.slice(meal.index+meal[0].length)).replace(/\s+/g,' ').trim():r;
    function put(s,v){ return String(s).replace(/\{([a-z0-9]+)\}/gi,function(_,k){ return v[k]!=null?v[k]:'' }) }
    function kept(h){ return {html:h+'<p class="mlHint">'+A.esc(Y.kept)+'</p>'+(A.pending?A.again():'')} }
    function line(s,v){ return A.p(A.esc(put(s,v))) }
    /* «что я пил вчера» — напитки дня; «сколько раз я ел сегодня» — приёмы дня */
    if(one&&rx(O.drunk).test(r)){ var cups=A.items(date).filter(A.drink); return kept(cups.length?A.rows(cups):line(Y.own_no_drinks,{When:cap(A.when(date))})) }
    if(one&&rx(O.times).test(r)) return {text:'что я ел '+(P.to===-1?'вчера':P.to===-2?'позавчера':'сегодня')};
    if(one&&rx(O.head).test(body)&&rx(O.total).test(body)){
      var list=rx(O.list).test(body);
      if(list&&P.to>-2&&!named&&!/(?:^|\s)я(?=\s|$)/.test(flat)&&/(?:^|\s)(?:с|по)?(?:ъ?ел|кушал)[аи]?(?=\s|$)/.test(body)) return {text:'что я ел '+(P.to?'вчера':'сегодня')+(meal?' на '+meal[1]:'')};   // «что вчера ел»
      var macro=/(?:^|\s)(?:белк|белок|жир|углевод)/.exec(body);
      if(meal){
        if(list&&!late&&!named&&P.to>-2) return null;   // «что я ел вчера на ужин» бот уже знает
        var mk=MEALK[meal[1]], eat=A.items(date).filter(function(x){ return x.sec===mk });
        if(!eat.length) return {html:A.p(A.esc(A.noMeal(date,mk)))+(A.pending?A.again():'')};
        return kept(list?line(Y.own_meal,{meal:A.meal(mk),when:A.when(date)})+A.rows(eat):A.total(eat,put(Y.own_meal,{meal:A.meal(mk),when:A.when(date)})));
      }
      if(!list&&!/(?:^|\s)сколько(?=\s|$)/.test(body)&&!P.to) return P.kind?{text:'сколько я съел сегодня'}:null;   // «бжу за сегодня»
      if(named||late&&P.kind||P.to<0&&(!list&&!/(?:^|\s)сколько(?=\s|$)/.test(body)||macro&&!(P.kind==='day'&&P.to===-1&&/белк|белок/.test(macro[0])))) return {html:A.day(date,!list)+(A.pending?A.again():'')};
      return null;
    }
    /* «когда я ел в последний раз» — сегодня ещё ничего: последняя запись вчера или позавчера; о сегодняшней бот отвечает сам */
    if(!P.kind&&!meal&&rx(O.last_meal).test(flat)) for(var ld=0;ld>-3;ld--){ if(!ld&&A.items(A.date(0)).length) return flat===T.last_meal_text?null:{text:T.last_meal_text}; var le=A.items(A.date(ld)).filter(function(x){ return x.t }).sort(function(a,b){ return a.t<b.t?1:-1 })[0]; if(le) return kept(line(Y.own_last_meal,{when:A.when(A.date(ld)),t:le.t,meal:A.meal(le.sec),name:A.name(le),amount:A.amount(le)})) }
    if(A.measure&&A.measure(flat)) return null;   // «какая шея была вчера» — замер тела, а не свиная шея
    if((m=rx(O.meal_did).exec(r))) return {text:'что я ел '+(P.to===-1?'вчера ':'')+'на '+(T.meal_word[m[1]]||m[1]||m[2])};
    if(rx(O.norm).test(flat)) return null;   // «сколько рыбы нужно есть» — о норме, а не о записях
    /* «сколько белка в среднем», «сколько железа на этой неделе» — среднее за неделю бот уже считает */
    if((m=rx(O.average).exec(r))&&(P.kind==='week'||P.kind==='month'||/в среднем/.test(r))&&A.nutrient(m[1])&&!rx(O.food).test(m[1])){
      var far=P.kind==='month', short=/^(?:калор|ккал)/.test(m[1])?far:/^(?:жир|углевод)/.test(m[1]), mean='сколько '+m[1]+(short?'':' в среднем')+' за '+(far?'месяц':'неделю');   // вещества и белок — без сегодняшнего дня
      return flat===mean||P.kind&&/^сколько [а-я]+ за (?:неделю|месяц)$/.test(flat)?null:{text:mean};
    }
    r=r.replace(/(?:^|\s)(?:в|за) (?:день|сутки)(?=\s|$)/,function(){ perDay=true; return '' }).trim();
    var kind=null, food=null, now=false;
    if((m=rx(O.did).exec(r))){ kind='did'; food=m[1] }
    else if((m=rx(O.when).exec(r))){ kind='when'; food=m[1] }
    else if((m=rx(O.often).exec(r))){ kind='often'; food=m[1]||m[2] }
    else if((m=rx(O.much).exec(r))){ kind='much'; food=m[2]||m[3]; now=/^(?:ем|пью)$/.test(m[1]||m[4]) }
    else if(P.kind&&(m=rx(O.much_day).exec(r))){ kind='much'; food=m[1] }
    else if(q&&!/\d/.test(flat)&&(m=rx(O.did_q).exec(r))){ kind='did'; food=m[1]||m[2] }
    if(!food&&(m=rx(O.much_q).exec(r))&&(q||/(?:^|\s)ли(?=\s|$)/.test(r))){ kind='much'; food=m[1]||m[2]||m[3]; now=true }
    if(!food) return null;
    food=food.replace(rx(O.units),'').replace(rx(O.tail),'').trim();
    if(!food||food.split(' ').length>4||rx(O.vague).test(food)||rx('^'+T.nutr+'$').test(food.split(' ')[0])||!rx(O.food).test(food)&&(A.nutrient(food)||!A.food(food))) return null;
    if((now||perDay)&&!P.kind){ P.kind='week'; P.from=-6; one=false }
    if(kind==='much'&&one&&P.to>-2&&rx(O.drink).test(food)) return {text:'сколько воды я выпил'+(P.to?' вчера':'')};
    var got=A.eaten(food,P.from,P.to), last=A.eaten(food,-59,0)[0], range=P.kind==='month'?Y.own_days30:Y.own_days7;
    function lastLine(){ return last?line(Y.own_last,{when:A.when(last.date),meal:A.meal(last.item.sec),name:A.name(last.item),amount:A.amount(last.item)}):'' }
    function none(){ return one&&P.kind?line(Y.own_none,{When:cap(A.when(date)),food:food})+lastLine():line(Y.own_range_none,{range:one?Y.own_days60:range,food:food})+(one?'':lastLine()) }
    function items(l){ return l.map(function(x){ return x.item }) }
    function times(l){ var seen={}, n=0; l.forEach(function(x){ var k=x.date+x.item.sec+(x.item.t||''); if(!seen[k]){ seen[k]=1; n++ } }); return n+' '+Y.own_times[n%10===1&&n%100!==11?0:n%10>1&&n%10<5&&(n%100<12||n%100>14)?1:2] }
    /* «мало ли я ем рыбы» — сколько в записях, а ниже справка, сколько советуют; много это или мало, не судим */
    var ref=kind==='much'&&now&&D.turn.about.filter(function(z){ return rx(z[0]).test(food) })[0], card=ref?A.card(ref[1]):'';
    function withCard(h){ return card?{html:h+card+(A.pending?A.again():'')}:kept(h) }
    if(kind==='when') return kept(last?lastLine():line(Y.own_range_none,{range:Y.own_days60,food:food}));
    if(kind==='often'){
      if(P.kind&&!one) return kept(got.length?line(Y.own_often_one,{range:range,n:times(got)})+lastLine():none());
      if(P.kind) return kept(got.length?line(Y.own_sum,{When:cap(A.when(date)),sum:times(got),n:got.length})+A.rows(items(got)):none());
      var m30=A.eaten(food,-29,0); return kept(m30.length?line(Y.own_often,{n7:times(A.eaten(food,-6,0)),n30:times(m30)})+lastLine():line(Y.own_range_none,{range:Y.own_days30,food:food})+lastLine());
    }
    if(!got.length) return withCard(!P.kind&&last?line(Y.own_none,{When:cap(A.when(date)),food:food})+lastLine():none());
    if(kind==='did') return kept(one?line(Y.own_yes,{when:A.when(date)})+A.rows(items(got)):line(Y.own_often_one,{range:range,n:times(got)})+lastLine());
    if(one) return kept(line(Y.own_sum,{When:cap(A.when(date)),sum:A.sum(items(got)),n:got.length})+A.rows(items(got)));
    return withCard(line(perDay||now?Y.own_range_day:Y.own_range,{range:range,sum:A.sum(items(got)),n:got.length,day:A.sum(items(got),P.to-P.from+1)}));
  }

  /* ── вопрос о прошедшем дне другими словами: «покажи записи за пятницу», «итоги пятницы», «обед в субботу», «сколько клетчатки
     18 декабря», «превысил ли я вчера норму». Отвечать на это бот уже умеет, здесь он узнаёт день и вопрос; null — не об этом ── */
  function dated(flat,q,A){
    var D=data(), O=D.own, Z=D.dated, Y=D.say, m, i, h, d; if(!Z) return null;
    var s=flat.replace(rx(O.lead),'');
    function cut(x,e){ return (x.slice(0,e.index)+' '+x.slice(e.index+e[0].length)).replace(/\s+/g,' ').trim() }
    function done(html,topic){ return {html:html+(A.pending?A.again():''),topic:topic||null} }
    function kept(html,topic){ return done(html+'<p class="mlHint">'+A.esc(Y.kept)+'</p>',topic) }
    for(i=0;i<Z.spans.length;i++) if((m=rx(Z.spans[i][0]).exec(s))&&rx(Z.spans[i][1]).test(cut(s,m))) return {text:Z.spans[i][2],topic:Z.spans[i][2]};
    s=s.replace(rx(Z.of),function(x,a,b){ return a+' за '+Z.of_day[b] });
    var cmd=/^(?:(?:а|и|ну) )*(?:покажи|открой|посмотри|глянь|дай)(?=\s)/.test(flat); if(cmd) s=s.replace(rx(Z.bare),'за $1');   // «покажи пятницу»
    var P=period(s,A), r=P.text, some=cmd&&!r||rx(Z.show).test(r);
    if(!P.from&&!P.to&&A.night&&!A.items(A.date(0)).length&&(P.kind||some&&/(?:^| )(?:день|дня)(?= |$)/.test(r)||rx(Z.vague).test(r))){ P.kind='day'; P.from=P.to=-1; P.said='вчера' }   // до утра «сегодня» — прошедший день
    var date=A.date(P.to), when=P.said;
    if(P.from===P.to&&rx(Z.vague).test(r)) return P.to<0?done(A.day(date,false),'что я ел '+when):{text:'что я ел сегодня'};
    if(!P.kind||P.from!==P.to||P.to>=0||A.pending&&!q&&!rx(Z.asks).test(flat)) return null;
    /* «покажи журнал за пятницу», «а как я спал в субботу» — общий журнал трёх приложений; «что было в пятницу» — еда этого дня */
    h=!some&&!rx(O.meal).test(r)||/(?:^|\s)(?:журнал|лент)/.test(r)?A.shared(flat.replace(/^(?:(?:а|и|ну) )+/,'')):''; if(h) return done(h);
    if(some){ var sums=rx(Z.sums).test(r); return done(A.day(date,sums),(sums?'сколько я съел ':'что я ел ')+when) }
    if((m=rx(Z.meal).exec(r))){ var x='что я ел '+when+' на '+m[1]; d=diary(x,false,A)||{text:x}; d.topic=x; return d }
    if((m=rx(Z.time).exec(r))) return kept(A.mealTime(date,MEALK[m[1]||(m[2]==='полднич'?'полдник':m[2])]));
    if(rx(Z.water).test(r)) return done(A.water(date));
    if(rx(O.meal).test(r)&&(d=diary(flat,q,A))) return d;   // «сколько белка в завтраке в пятницу»
    h=A.nutrients(r,date); if(h) return done(h);
    if(rx(Z.norm).test(r)&&rx(Z.norm_words).test(r)){
      if(!q&&!/(?:^|\s)ли(?=\s|$)/.test(r)) return A.model?null:done(A.p(A.esc(Y.kept))+'<p class="mlHint">'+A.esc(Y.remark_hint)+'</p>');   // «вчера был перебор» — замечание
      m=/(?:^|\s)(белк|белок|жир|углевод)/.exec(r); h=A.much(m?/бел/.test(m[1])?'белка':m[1]==='жир'?'жиров':'углеводов':'калорий',date);
      return h?kept(A.p(A.esc(String(Y.much_day).replace('{when}',cap(A.when(date))).replace('{n}',h.n).replace('{goal}',h.goal))),'сколько я съел '+when):done(A.day(date,true),'сколько я съел '+when);   // цели нет — просто итог дня
    }
    if(rx(Z.other).test(r)) return done(A.p(A.esc(Y.remind)));
    return null;
  }

  /* ── сорта и марки (Астамур, 23.12.2026): сорта в базе нет — записать сам продукт и сказать об этом, а не спрашивать и не молчать.
     Таблица — live_speech.sorts: у каждого продукта сорта, которые в базе есть (have), которых нет (none), и марки (brand) ── */
  var SORTS=null, EDGE='(^|[^а-яa-z0-9])', END='(?![а-яa-z0-9])';
  function sortTable(){
    var S=(data()||{}).sorts; if(!S) return []; if(SORTS&&SORTS.of===S) return SORTS.list;
    function stem(n){ return n.split(' ').map(function(w){ return w.length<4?w:w.replace(/(?:ий|ый|ой|ая|яя|ое|ее|ые|ие|[аеиоуыэюяйь])$/,'')+'[а-я]{0,3}' }).join('[ -]') }
    var list=S.foods.map(function(f){
      var all=[], alone=(f.alone||'').split(', ');
      ['have','none','brand','same'].forEach(function(k){ (f[k]||'').split(', ').forEach(function(e){
        var m=/^([^=>~]+)(?:=([^>~]+))?(?:>([^~]+))?(?:~(.+))?$/.exec(e); if(!m) return;
        var r=m[2]||stem(low(m[1])); all.push({kind:k,name:m[1],rx:'(?:'+r+')',to:m[3]||'',is:m[4]||r,alone:alone.indexOf(m[1])>=0});
      }) });
      if(f.fresh) all.push({kind:'same',name:'',rx:S.origin,to:'',is:'',alone:false});
      return {f:f,all:all,only:f.only?'(?=[ ,]*(?:по )?(?:\\d+(?:[.,]\\d+)? ?|пол |одн[ау] |дв[ае] )?(?:'+f.only+'))':''};
    });
    SORTS={of:S,list:list}; return list;
  }
  /* первый названный сорт: {i, n — место в тексте, f, e, said — продукт, как сказан} */
  function sortAt(t){
    var S=data().sorts, W='(?:'+S.word+'|'+S.brand+')', best=null;
    function take(m,e,x,said){ var i=m.index+m[1].length, r={i:i,n:m[0].length-m[1].length,f:x.f,e:e,said:said}; if(!best||r.i<best.i||r.i===best.i&&r.n>best.n) best=r }
    sortTable().forEach(function(x){
      var head='('+x.f.head+')', near=rx(EDGE+head+END).test(t);
      x.all.forEach(function(e){
        var m=near&&(rx(EDGE+head+'(?: |,? (?:это )?'+W+' |, это )'+e.rx+END+x.only).exec(t));
        if(m) return take(m,e,x,m[2]);
        m=near&&rx(EDGE+'(?:'+W+' )?'+e.rx+' '+head+END+x.only).exec(t);
        if(m) return take(m,e,x,m[2]);
        if(e.alone&&(m=rx(EDGE+'(?:'+W+' )?'+e.rx+END+x.only).exec(t))) take(m,e,x,'');
      });
      /* сорт, которого в таблице нет: «яблоко сорта медовое чудо», «молоко марки Лужок» */
      var u=near&&rx(EDGE+head+',? (?:это )?(?:('+S.word+')|'+S.brand+') (?!высш|перв|втор|трет|экстра|люкс|разн|друг)([а-я-]{3,}(?: (?!и |на |с |со |по |в |за |без )[а-я-]{3,})?)(?= ?(?:$|[,.;!]|\\d| и | на | с | со | по | в | за | без ))').exec(t);
      if(u&&!x.f.as&&(!best||u.index+u[1].length<best.i)) take(u,{kind:u[3]?'none':'brand',name:u[4],rx:'',to:'',is:''},x,u[2]);
    });
    return best;
  }
  function sortNote(f,e){ return {food:f.food,head:f.as?'(?:'+f.head+')|(?:'+f.as+')':f.head,name:e.name,is:e.is,none:e.kind!=='have',brand:e.kind==='brand',took:f.took||f.plain,plain:f.plain,fits:f.fits,text:f.text||''} }
  /* фраза без сортов, которых нет в базе: {text, list — что сказать под записью}; null — сортов не названо.
     owned(rx) — название своего продукта с этим сортом: он важнее */
  function sorts(text,owned){
    var D=data(), S=D&&D.sorts, out='', rest=text, list=[], x, n=0, t0;
    if(!S||typeof text!=='string'||/\?/.test(text)) return null;
    t0=nrm(text); if(rx(S.skip).test(t0)||rx(S.field).test(t0)||D.ask&&rx(D.ask).test(t0)||D.keep&&rx(D.keep).test(t0)) return null;
    while(n++<8&&(x=sortAt(low(rest)))){
      if(/(?:^|[^а-я])(?:не|без)\s+$/.test(low(out+rest.slice(0,x.i)))) return null;
      var e=x.e, f=x.f, mine=e.kind!=='same'&&e.rx&&owned?owned(e.rx):'', said=x.said?rest.substr(low(rest).indexOf(x.said,x.i),x.said.length):f.food, was=rest.substr(x.i,x.n);
      var now=mine||(e.kind==='have'?e.to||(/^\S+ \S/.test(was)&&!rx('(?:'+S.word+'|'+S.brand+'|,|это)').test(low(was))?was:said+' '+e.name):f.as||said);
      out+=rest.slice(0,x.i)+now; rest=rest.slice(x.i+x.n);
      if(!mine&&e.kind!=='same') list.push(sortNote(f,e));
    }
    return n>1?{text:out+rest,list:list}:null;
  }
  /* «яблоко «Голден»» — кавычки вокруг сорта: название продукта, а не своё слово человека */
  function unquote(text){
    var S=(data()||{}).sorts; if(!S||typeof text!=='string'||!/[«"“]/.test(text)) return text;
    return text.replace(/[«"“]([^«»"“”]{3,40})[»"”]/g,function(all,a){ var t=low(a).trim(); return sortTable().some(function(x){ return x.all.some(function(e){ return e.name&&rx('^'+e.rx+'$').test(t) }) })?a:all });
  }
  function sortText(S,k,v){ return S[k+(v.brand?'_brand':'')].replace(/\{(\w+)\}/g,function(_,w){ return w==='name'?cap(v.name):v[w]||'' }) }
  /* что сказать под записью */
  function sortSaid(v){ var S=data().sorts; return v.text||sortText(S,'text',{name:v.name,brand:v.brand,food:v.took}) }
  function sortWords(t,list){ for(var i=0;i<4;i++) t=(' '+t+' ').replace(rx(list,'g'),' ').replace(/\s+/g,' ').trim(); return t }
  /* сорт назван вдогонку: «кавендиш», «это была антоновка», «поменяй банан на голден» — та же запись, а не вторая порция (карта ситуаций, 213–215) */
  function late(raw,A){
    var S=(data()||{}).sorts; if(!S||typeof raw!=='string'||/\d|\?/.test(raw)||A.pending||A.inbox||A.steps) return null;
    var t=nrm(raw).replace(/[.!,;:…]+/g,' ').replace(/ [—–-] /g,' ').replace(/\s+/g,' ').trim(); if(!t||t.length>80||rx(S.again).test(t)||rx(S.field).test(t)) return null;
    /* «не банан, а кавендиш», «это не просто банан, это кавендиш» — назван сорт того же продукта */
    var not=/(?:^| )не (?:(?:просто|обычн[а-я]{2,3}) )?([а-я]+)(?= (?:а|это) )/.exec(t); if(not) t=(t.slice(0,not.index)+t.slice(not.index+not[0].length)).trim();
    if(/(?:^| )не(?= )/.test(t)) return null;
    /* «просто банан», «обычный банан» после сорта — запись та же */
    var same=rx(S.just).exec(nrm(A.heard||raw).replace(/[.!,;:…—–-]+/g,' ').replace(/\s+/g,' ').trim()), one=same&&sortTable().filter(function(x){ return !x.f.as&&!x.f.only&&rx('^(?:'+x.f.head+')$').test(same[1]) })[0], was=one&&A.kin(one.f.head);
    if(was&&was.ago<=SOON&&(A.sorted()||one.all.some(function(e){ return e.kind==='have'&&rx(e.is).test(nrm(was.name)) })))
      return A.pick(one.f.food)===was.name?{html:A.p(A.esc(S.already.replace('{food}',was.name)))}:{text:'нет, '+one.f.food,late:true};
    var bare=sortWords(t,S.frame), fix=rx(S.fix).test(t), need=rx(S.need).test(t), hit=null;
    if(need) bare=sortWords(bare,S.need_words);
    if(!bare||bare.split(' ').length>4) return null;
    sortTable().forEach(function(x){
      if(not&&!rx('^(?:'+x.f.head+')$').test(not[1])&&!x.all.some(function(e){ return e.name&&rx('^'+e.rx+'$').test(not[1]) })) return;
      var h=rx('(?:^| )(?:'+x.f.head+')(?= |$)','g'), left=bare.replace(h,' ').replace(/\s+/g,' ').trim(); if(!left) return;
      var e=x.all.filter(function(e){ return e.name&&e.kind!=='same'&&rx('^'+e.rx+'$').test(left) })[0];
      if(!e&&!x.f.as&&/^[а-я-]{3,}(?: [а-я-]{3,})?$/.test(left)&&rx('(?:^| )'+S.word+' '+left+'$').test(t)&&!rx(S.vague).test(left)) e={kind:'none',name:left,rx:'',to:'',is:'',guess:true};
      if(!e) return; var r=A.kin(x.f.head); if(!r||hit&&(hit.r.ago<=r.ago&&(!hit.e.guess||e.guess))) return; hit={x:x,e:e,r:r};
    });
    if(!hit) return null;
    var f=hit.x.f, e=hit.e, v=sortNote(f,e), mine=e.rx?A.owned(e.rx):'', soon=hit.r.ago<=SOON; if(!fix&&!soon&&!need) return null;
    if(mine) return {text:'замени '+f.food+' на '+mine,late:true};
    if(e.kind==='have'){
      if(rx(e.is).test(nrm(hit.r.name))) return {html:A.p(A.esc(S.already.replace('{food}',hit.r.name)))};
      return {text:'замени '+f.food+' на '+(e.to||f.food+' '+e.name),late:true};
    }
    /* «чай» записан чёрным, а назван «сенча» — ближе зелёный: меняем продукт и говорим об этом */
    if(f.as&&!need&&A.pick(f.as)!==hit.r.name) return {text:'замени '+low(hit.r.name).split(/[ ,]/)[0]+' на '+f.as,late:true,tail:'<p class="mlHint">'+A.esc(sortSaid(v))+'</p>'};
    return {html:A.p(A.esc(sortText(S,need?'own':'late',{name:v.name,brand:v.brand,food:v.plain,fits:v.fits})))+A.chips([['ownname:'+encodeURIComponent(cap(f.food+' '+(v.brand?cap(v.name):v.name))),S.own_button]])};
  }
  /* вопрос о сортах: какие есть, есть ли этот, почему записан просто продукт; {text, tail} — ответить на вопрос о составе и сказать, что это обычный продукт */
  function sortAsk(raw,A){
    var D=data(), S=D&&D.sorts, x, v, m; if(!S||typeof raw!=='string'||A.inbox||A.steps) return null;
    var t=nrm(raw), q=/\?\s*$/.test(t); t=t.replace(/[?!.…\s]+$/,'').replace(/[,;:]+/g,' ').replace(/\s+/g,' ').trim(); if(t.length>90) return null;
    function lacks(v){ return {html:A.p(A.esc(sortText(S,'lacks',{name:v.name,brand:v.brand,food:v.plain,fits:v.fits})))+A.chips([['ownname:'+encodeURIComponent(cap(v.food+' '+(v.brand?cap(v.name):v.name))),S.own_button]])} }
    if(rx(S.ask_why).test(t)){
      if((v=A.sorted())) return {html:A.p(A.esc(sortText(S,'why',{name:v.name,brand:v.brand,food:v.took,fits:v.fits})))};
      x=sortAt(t); return x&&/none|brand/.test(x.e.kind)&&!x.f.only&&!A.owned(x.e.rx)?lacks(sortNote(x.f,x.e)):null;
    }
    /* «добавь свой сорт яблок антоновка» — свой продукт заводят по шагам, кнопка ведёт туда */
    if(rx(S.ask_own).test(t)&&(x=sortAt(t))&&/none|brand/.test(x.e.kind)&&!A.owned(x.e.rx)){ v=sortNote(x.f,x.e); return {html:A.p(A.esc(sortText(S,'own',{name:v.name,brand:v.brand})))+A.chips([['ownname:'+encodeURIComponent(cap(v.food+' '+(v.brand?cap(v.name):v.name))),S.own_button]])} }
    if(rx(S.ask_list).test(t)&&rx(S.ask_base).test(t)){
      x=sortTable().filter(function(x){ return !x.f.as&&!x.f.only&&rx('(?:^| )(?:'+x.f.head+')(?= |$)').test(t) })[0]; if(!x) return null;
      m=x.all.filter(function(e){ return e.kind==='have' }).map(function(e){ return e.name });
      return {html:A.p(A.esc((m.length?S.have_text:S.have_none).replace('{list}',m.join(', ')).replace('{food}',m.length?x.f.took||x.f.plain:x.f.plain).replace('{fits}',x.f.fits)))};
    }
    if(rx(S.ask_not).test(t)) return null;
    var left=sortWords(sortWords(t,S.ask_has_words),S.frame), hit=null;
    if(left&&(q||/^(?:а |и )?(?:есть|ты знаешь|знаешь)(?= )/.test(t)&&rx(S.ask_has).test(t))){
      sortTable().forEach(function(x){ var y=left.replace(rx('(?:^| )(?:'+x.f.head+')(?= |$)','g'),' ').replace(/\s+/g,' ').trim(), e=y&&x.all.filter(function(e){ return e.name&&e.kind!=='same'&&rx('^'+e.rx+'$').test(y) })[0];
        if(e&&(y!==left||e.alone||e.kind==='have'||rx('(?:^| )(?:'+S.word+'|'+S.brand+')(?= |$)').test(t)||A.kin(x.f.head))&&(!hit||y!==left)) hit={f:x.f,e:e} });
      if(hit&&(m=A.owned(hit.e.rx)||hit.e.kind==='have'&&A.pick(hit.e.to||hit.f.food+' '+hit.e.name))) return {html:A.p(A.esc(S.yes.replace('{food}',m)))};
      if(hit&&hit.e.kind!=='have') return lacks(sortNote(hit.f,hit.e));
    }
    if((q||D.ask&&rx(D.ask).test(t))&&(x=sortAt(t))&&x.e.kind!=='same'&&!x.f.only&&!(x.e.rx&&A.owned(x.e.rx))){
      v=sortNote(x.f,x.e); if(x.e.kind==='have'){ var known=x.said?rx(S.word).test(t.substr(x.i,x.n))&&x.said+' '+x.e.name:x.e.to; return known?{text:t.slice(0,x.i)+known+t.slice(x.i+x.n)+(q?'?':'')}:null }
      return {text:t.slice(0,x.i)+(x.f.as||x.said||x.f.food)+t.slice(x.i+x.n)+(q?'?':''),tail:'<p class="mlHint">'+A.esc(sortText(S,'info',{name:v.name,brand:v.brand,food:v.plain}))+'</p>'};
    }
    return null;
  }

  /* ── реплика целиком: вопрос, просьба или поправка, которую нельзя принять за еду (карта ситуаций).
     Ответ: {html} — готово; {text,lead,tail} — разбирать эту фразу вместо сказанной; null — не мой случай, разбирать как обычно.
     A — записи, состав и кнопки бота (bot.js, liveApi). Где правила только честно говорят «не умею», при включённом Haiku отвечает он (A.model) ── */
  function turn(raw,A){
    var D=data(), T=D&&D.turn, Y=D&&D.say; if(!T||typeof raw!=='string') return null;
    var t0=nrm(raw), q=/\?\s*$/.test(t0), t=(A.numbers?nrm(A.numbers(t0)):t0).replace(/[?!.…\s]+$/,'').replace(/\s+/g,' ').trim();
    if(rx(T.steam).test(t0)) t=t.replace(/ на 2(?=[ ,]|$)/,' на пару');   // «в рыбе на пару» — способ, а не два
    var flat=t.replace(/[,;:]+|\s[—–-]\s/g,' ').replace(/\s+/g,' ').trim(), m, la;
    /* «что-то я мало ем овощей», «мне кажется, я мало пью» — вступление к замечанию */
    if((m=is('lead'))) flat=flat.slice(m[0].length);
    if((m=is('nod'))) flat=flat.slice(m[0].length);
    if(/^[\s?!.…]*\?[\s?!.…]*$/.test(t0)) return A.inbox?null:{text:T.here_text};   // одно «?» — «ты тут?»
    /* «каша» — какая? — «300», «каша 300 г» — какая? — «запиши половину»: вес того, о чём вопрос. Раньше бот спрашивал «300 — чего?» (28.12.2026) */
    if(!q&&A.pending&&!A.inbox&&A.asks('pick')&&(m=is('part_only',flat.replace(rx(T.ate_edge,'g'),''))||is('bare_grams',flat.replace(rx(T.ate_edge,'g'),'')))){
      var kg=/^\d/.test(m[1])?A.weigh(parseFloat(m[1].replace(',','.')),null,/^м/.test(m[2]||'')):A.weigh(null,/^пол/.test(m[1])?.5:m[1]==='треть'?1/3:.25); if(kg) return {html:kg} }
    if(!/[а-яa-z]/.test(t)&&(!/^\d+(?:,\d+)?$/.test(t)||A.pending)) return null;
    function is(k,s){ return rx(T[k].replace(/\{who\}/g,T.who)).exec(s==null?flat:s) }
    function fill(s,v){ return String(s).replace(/\{([a-z0-9]+)\}/g,function(_,k){ return v[k]!=null?v[k]:'' }) }
    function say(text,hint,ch){ return {html:A.p(A.esc(text))+(hint?'<p class="mlHint">'+A.esc(hint)+'</p>':'')+(ch?A.chips(ch):'')} }
    function lines(list){ return '<p>'+list.map(A.esc).join('<br>')+'</p>' }
    function gen(w){ var k=Object.keys(T.also_gen).filter(function(x){ return w.indexOf(x)===0 })[0]; return k?T.also_gen[k]:w }
    /* «сколько осталось белка», «я добрал белок?» — остаток нормы на сегодня, а не общая норма */
    function leftOf(s){ var h=is('left_other',s); if(h) return 'сколько '+gen(h[1]||h[2])+(/^клет/.test(h[1]||h[2])?' осталось':' сегодня'); h=is('left_macro',s); if(!(h&&is('left_need',s))) h=is('got_macro',s)||is('norm_macro',s); return h?'сколько '+gen(h[1]||h[2]||h[3])+' осталось':null }
    function compOf(s){
      var h=is('comp',s); if(!h||!(rx(T.macro).test(h[1])||A.nutrient(h[1]))||rx(T.comp_not).test(h[2])) return null;
      var f=T.comp_units.reduce(function(x,r){ return x.replace(rx(r[0]),function(){ var g=arguments; return r[1].replace(/\$1/g,g[1]||'1') }) },h[2]);
      return A.food(f)?{text:'сколько '+(/^к?бжу/.test(h[1])?'калорий':h[1])+' в '+f,comp:true}:null;
    }
    /* вопрос вдогонку: «а жиров?», «а позавчера?», «а на ужин?», «а мясо?» — прошлый вопрос с другим словом; null — это не он */
    function follow(base){
      if(!base||A.context&&A.context()==='eatenDay'&&/^(?:а |и |ну )*(?:во? |за )?(?:понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье)$/.test(flat)) return null;   // «что я ел в четверг» — «а в среду?» бот продолжает сам
      var O=D.own, b=period(base.replace(rx(O.lead),''),A);
      if(!is('ask_head',base)){ if(!b.kind||!is('day_only',b.text)) return null; base='что я ел '+b.said; b=period(base,A) }   // «покажи вчерашний день», «а вчера?»
      var bm=rx(O.meal).exec(b.text), bt=cut(b.text,bm), mine=!!(b.kind||bm||rx(T.ate_word).test(base)||rx(O.total).test(bt)), lead=q||is('also_lead'), w=lead&&is('also'), g;
      function cut(s,h){ return (h?s.slice(0,h.index)+' '+s.slice(h.index+h[0].length):s).replace(/\s+/g,' ').trim() }
      function join(){ return [].slice.call(arguments).filter(Boolean).join(' ').replace(/\s+/g,' ').trim() }
      if(w&&is('in_it')&&rx(T.nutr).test(base)) return null;   // «а сколько в ней белка» после «сколько калорий в гречке» бот понимает и сам
      if(w||mine&&is('there')&&is('there_word')){
        g=gen(w?w[1]:(rx(T.nutr).exec(flat)||['калорий'])[0]);
        if(rx(T.nutr).test(base)){ return base.replace(rx(T.nutr),g) }
        return mine?join('сколько',g,b.said||'сегодня',bm&&bm[0]):null;
      }
      /* «сколько хранится рис» — «а курица?» */
      if(lead&&(g=is('keep',base))&&(w=/^(?:(?:а|и|ну|что|как|насчет|про) )*([а-я]{3,}(?: [а-я]{3,})?)$/.exec(flat))&&A.food(w[1])) return g[1]+' '+w[1]+(g[3]||'');
      /* «сколько калорий в 200 г гречки» — «а в 300?» */
      if((g=is('other_grams'))&&rx(T.grams).test(base)) return base.replace(rx(T.grams),g[1]+' г');
      if(g&&compOf(base)&&!/\d/.test(base)) return base.replace(/ (во?) /,function(x,a){ return ' '+a+' '+g[1]+(+g[1]>20?' г ':' ') });   // «сколько белка в курице» — «а в 150 г?»
      if(!mine) return null;
      if(is('is_much')){
        g=rx(T.nutr).exec(base); g=g?gen(g[0]):'калорий';
        /* о прошедшем дне — его итог рядом с нормой; о сегодняшнем — сколько осталось */
        var one=b.from===b.to&&b.to<0&&!bm, much=one&&A.much(g,A.date(b.to));
        if(much) return {html:A.p(A.esc(fill(Y.much_day,{when:cap(A.when(A.date(b.to))),n:much.n,goal:much.goal})))+'<p class="mlHint">'+A.esc(Y.kept)+'</p>',topic:base};
        return b.to||b.from?null:g==='калорий'?'сколько калорий осталось':leftOf('сколько '+g+' осталось')||join('сколько',g,'сегодня');
      }
      if(q&&(g=/^(?:(?:а|и|ну) )*(\d{1,2})(?:-?(?:го|е))?$/.exec(flat))&&+g[1]>0&&+g[1]<32&&rx(O.date).test(base)) return base.replace(rx(O.date),function(x,d0){ return x.replace(d0,g[1]) });   // «что я ел 18 декабря» — «а 19?»
      var of=/^((?:(?:а|и|ну) )*)([а-я]+)$/.exec(flat), p=period(of&&D.dated.of_day[of[2]]?'за '+D.dated.of_day[of[2]]:flat.replace(rx(O.lead),''),A), pm=rx(O.meal).exec(p.text), rest=cut(p.text,pm).replace(rx(T.follow_rest,'g'),' ').trim();
      if((p.kind||pm)&&!rest) return join(bt.replace(/(?:^|\s)осталось(?=\s|$)/,' '),p.kind?p.said:b.said,pm?pm[0]:bm&&bm[0]);
      /* «ел ли я вчера рыбу» — «а мясо?» */
      if(lead&&rest&&!p.kind&&!pm&&rest.split(' ').length<3&&(rx(O.food).test(rest)||A.food(rest))) for(var ks=['did','when','often','much','much_q'],i=0;i<ks.length;i++) if((w=rx(O[ks[i]]).exec(bt))){ g=w[1]&&!/^(?:ем|пью|съел|выпил|ел|пил|поел|попил|кушал)$/.test(w[1])?w[1]:w[2]||w[3]; return g&&!rx(T.nutr).test(g)?join(bt.replace(g,rest),b.said,bm&&bm[0]):null }
      return null;
    }
    /* сколько съедено из заказанного: «съел» — всё, «половину» от «стейк 200 г» — 100 г, «8 штук» — суши 8 штук; два блюда и одно число — null, спросим */
    function ordered(food,h){
      var f=nrm(A.numbers?A.numbers(food):food).replace(/^(?:(?:и|а|себе|еще|тогда|пожалуй|наверное) )+/,'').replace(/[\s,.;:!]+$/,''), verb=/пил$/.test(h[1])?'выпил ':'съел ', n=h[3]?parseFloat(h[3].replace(',','.')):0;
      var part=/^пол/.test(h[2]||'')||n===.5&&!h[4]?.5:h[2]==='треть'?1/3:h[2]?.25:0, W=/(\d+(?:[.,]\d+)?)\s*(г|гр|грам+[а-я]*|мл|миллилитр[а-я]*)(?=\s|$)/, w=W.exec(f);
      if(!part&&!n&&!h[5]) return verb+f;
      if(/[,;]| и /.test(f)) return null;
      if(part) return verb+(w?f.replace(W,Math.round(parseFloat(w[1].replace(',','.'))*part)+' г'):(part===.5?'половину ':part===.25?'четверть ':'треть ')+f);
      return verb+f.replace(/\s*\d+(?:[.,]\d+)?\s*(?:г|гр|грам+[а-я]*|мл|миллилитр[а-я]*|шт[а-я]*|кус[а-я]*|порци[а-я]*|тарел[а-я]*|чаш[а-я]*|круж[а-я]*|стакан[а-я]*|бокал[а-я]*|ломт[а-я]*)?(?=\s|$)/g,' ').trim()+' '+(n?h[3]+' '+(h[4]||'шт'):h[5]);
    }
    if(is('pill')) return say(A.medical);
    if(is('panic')) return {text:T.panic_text};
    if(is('anxiety')) return {text:T.anxiety_text};
    if(A.steps) return null;
    /* «что на ужин» — «а из курицы», «только без рыбы», «до 200 калорий»: новое условие к той же подборке, а не еда (ситуация 226) */
    if(!A.pending&&A.refine&&is('ideas')){ var nx=A.refine(T.ideas_words.reduce(function(s,r){ return s.replace(rx(r[0]),r[1]) },flat)); if(nx) return {html:nx} }
    /* «запиши 350 калорий» — без продукта и веса записывать нечего */
    if((is('kcal',t)||(t.match(rx(T.kcal_macro,'g'))||[]).length>1)&&!A.pending){
      var left=(' '+t+' ').replace(rx(T.kcal,'g'),' ').replace(rx(T.kcal_macro,'g'),' ').replace(/[,;:—–-]+/g,' ').replace(/\s+/g,' ');
      for(var i=0;i<12&&rx(T.kcal_words).test(left);i++) left=left.replace(rx(T.kcal_words),' ').replace(/\s+/g,' ');
      if(!/[а-яa-z0-9]/.test(left)) return say(Y.kcal_only,Y.kcal_only_hint,A.inbox?null:[['st:own:@start',Y.own_start]]);
    }
    /* состав готового блюда: продукты не съедены по отдельности */
    var made=is('cooked',t)&&is('cooked_ate',t), parts=made?t.slice(0,made.index):'';
    if((parts.match(/\d+(?:,\d+)?\s*(?:г|гр|грамм[а-я]*|кг|мл|л|шт[а-я]*)(?![а-я])/g)||[]).length>=2||(parts.match(/\d+/g)||[]).length>=3) return say(Y.cooked,Y.cooked_hint,A.inbox?null:[['recipechat:x',Y.cooked_chip]]);
    if(A.inbox) return null;
    /* «заказал борщ», «буду гречку 200 г», а потом «съел», «съел половину», «привезли, съел 8 штук» — о том же (карта ситуаций 224) */
    if(!A.pending&&!q&&A.ordered&&((m=is('soon_ate',t))||is('soon_wait'))&&(la=A.ordered())){
      if(!m) return say(D.future.text);
      if((la=ordered(la,m))){ A.ordered(true); return {text:la} }
    }
    /* цифры с упаковки — свой продукт, а не еда «калорий, 310 г» */
    if((m=is('own_per100',t))&&!/^(?:сколько|какая|какой|что|где|сравни|если)\s/.test(m[1])){
      var n1=A.nutrition('на 100 г '+m[2]);
      if(n1&&n1.found>=2&&n1.kcal!=null) return {html:A.own(m[1],n1,'100')+(m[3]?'<p class="mlHint">'+A.esc(fill(Y.own_after,{name:cap(m[1]),g:m[3]}))+'</p>':'')};
    }
    if((m=is('own_piece',t))){
      var n2=A.nutrition('на порцию '+m[2]);
      if(n2&&n2.found>=2&&n2.kcal!=null) return {html:A.own(m[1],n2,'piece')};
    }
    if(is('menu')) return A.model?null:say(Y.menu,Y.menu_hint);
    if(is('remind')) return say(Y.remind);
    if(is('forecast')) return {html:A.p(A.esc(Y.forecast))+A.weight()};
    if(is('relapse')) return A.model?null:{text:T.relapse_text};
    var hab=A.pending?null:T.habits.filter(function(h){ return rx(h[0]).test(flat)&&rx(h[2]).test(flat) })[0]; if(hab) return A.model?null:{text:hab[1]};
    if(is('cut_down')&&!A.pending) return A.model?null:say(Y.kept,Y.remark_hint);
    if(is('elsewhere')&&!A.pending) return say(Y.remind);
    if(is('others')&&!A.pending) return say(Y.one_person,Y.kept);
    /* «вчера на ужин рыбы было 200, а не 150» — поправка той записи, а не сегодняшней */
    if(!A.pending) for(var pf=0;pf<T.past_fix.length;pf++) if((m=rx(T.past_fix[pf]).exec(t))){
      var pd=A.date(m[1]==='вчера'?-1:-2), pk=m[2]&&MEALK[m[2]], px=A.seek(pd,m[3],pk);
      if(!px&&!A.food(m[3])) break;
      if(!px) return say(fill(Y.past_none,{when:cap(A.when(pd)),food:m[3]}));
      var fixed=A.fix(pd,px,parseFloat((m[4]||m[5]).replace(',','.')),/\d ?(?:г|гр|грамм[а-я]*)(?=[\s,]|$)/.test(t)); return fixed?{html:fixed}:say(Y.past_grams);
    }
    if((m=is('why_past'))&&!A.pending) return whyDay(A.date(m[1]==='вчера'?-1:-2));
    if(is('vegan')||(m=is('not_eat'))&&!/\d/.test(m[1])&&(A.food(m[1])||is('diet_word',m[1]))){ var diet=A.avoid&&A.avoid(raw); return diet?{html:diet}:A.model?null:say(Y.not_eat,Y.not_eat_hint) }
    if(m=is('what_meal')) return {text:'что я ел '+(m[1]||m[3]?(m[1]||m[3])+' ':'')+'на '+T.meal_word[m[2]]};
    if((m=is('when_meal'))) return {text:'когда я '+(m[2]||m[4]?(m[2]||m[4])+' ':'')+T.meal_verb[m[1]||m[3]]};
    if(is('water_need')||(q||/(?:^|\s)ли(?=\s|$)/.test(flat))&&is('water_much')&&!A.eaten('вода',-6,0).length) return {text:T.water_need_text};
    if(!A.pending&&(m=is('my_meal'))) return {text:'что я ел '+(m[2]?m[2]+' ':/вчерашн/.test(flat)?'вчера ':'')+'на '+m[1]};
    if(is('name_only')) return {text:T.here_text};
    /* «сколько белка в 2 яйцах», «сколько калорий в стакане молока» — состав продукта: отвечает каталог, а не справка о норме */
    if((m=compOf(t))) return m;
    if(leftOf(flat)) return {text:leftOf(flat)};
    /* «как я спал в пятницу» — «а в субботу?»: тот же вопрос о записях Day и Sport */
    if(!A.pending&&A.journal&&(m=A.journal(A.topic(),t0))){ var all3=A.shared(m); return all3?{html:all3,topic:m}:{text:m,topic:m} }
    if(rx(D.dated.sport_when).test(flat)) return say(Y.remind);
    /* «какие витамины я пил вчера» — добавки дня; протеин бывает и едой: о нём сначала записи еды */
    var whey=/(?:^|\s)протеин/.test(flat), pills=A.taken?A.taken(t0,whey?'протеин':''):'';
    if(!pills){ var own=dated(flat,q,A)||diary(flat,q,A); if(own) return own; if(whey&&A.taken) pills=A.taken(t0,'') }
    if(pills) return {html:pills+(A.pending?A.again():'')};
    if(!A.pending){
      var fresh=A.last(), base=A.topic(), just=!!fresh&&A.wrote(), about=!!fresh&&base.charAt(0)==='@', sayRows=function(text,l,sum){ return {html:A.p(A.esc(text))+(sum?A.total(l):'')+A.rows(l)} };
      if(is('wrote_what')) return fresh?sayRows(Y.wrote_last,fresh.items):say(Y.sure_no);
      if(just&&is('undo_it')) return {text:T.undo_text};
      if(fresh&&A.fresh()&&(is('drop_it')||just&&(is('not_mine')||is('not_said')))) return {text:just&&fresh.items.length>1&&!is('drop_one')?T.undo_text:T.drop_text};
      /* сразу после записи — о ней самой, а не новая еда (карта ситуаций 43, 48, 49, 51, 220). Раньше бот искал продукт «половину»,
         на «это муж съел» отвечал «не съедено тобой», а запись оставалась, «не сегодня, а вчера» не понимал (25.12.2026) */
      if(just&&!q&&A.fresh()){
        if((fresh.items.length===1||fresh.dish)&&(m=is('part_only'))) return {text:'съел '+(/^пол/.test(m[1])?'половину':m[1])};
        if((fresh.items.length===1||fresh.dish)&&(m=is('their_part'))) return {text:(m[1]||m[2]).replace(/а$/,'у')+' отдал'};
        if((m=is('their_food'))){ var tf=m[1]||m[2], tp=A.part(tf); if(tp) return {html:A.drop(tp)}; if(fresh.items.length===1&&A.same(fresh.items[0],tf)) return {text:T.drop_text} }
        if((m=is('other_meal'))) return {text:'это было на '+m[1]};
        if((m=is('other_part'))) return {text:'это было '+T.day_part[m[1]]};
        if((m=is('other_day'))) return {text:'это было '+m[1]+(m[2]?' '+T.day_part[m[2]]:'')};
      }
      if(fresh&&A.fresh()&&((m=is('other_food'))&&fresh.items.some(function(x){ return A.same(x,m[1]||m[2]||m[3]) })||just&&is('other_bare'))) return {text:'неправильно'};
      /* «сколько всего получилось», «итого» после второй записи того же приёма — весь приём, а не последняя запись */
      if((about||just)&&is('sum_up')){
        var inMeal=T.meal_in[fresh.sec], whole=fresh.date===A.date(0)&&A.items(fresh.date).filter(function(x){ return x.sec===fresh.sec }).length>fresh.items.length;
        return inMeal&&whole?{text:'сколько калорий в '+inMeal}:{html:A.total(fresh.items)+(fresh.items.length>1?A.rows(fresh.items):''),topic:'@ калорий'};
      }
      /* «а сколько это калорий», «а белка?» — о том, что записано последним; «и сахар» после кофе — ещё и сахар, а не вопрос о нём */
      if(about){
        var nw=rx(T.nutr).exec(flat), aw=is('also')&&(q||is('also_lead')&&!is('also_food')), rest0=period(flat.replace(rx(D.own.lead),''),A), w0=/@ (.+)/.exec(base);
        var what=is('also')?gen(is('also')[1]):'';   // «витамина c» целиком
        if(nw&&rest0.kind&&what) return {text:'сколько '+what+' '+rest0.said,topic:'сколько '+what+' '+rest0.said};
        /* «банан» и «сколько в нём белка» — один продукт и один показатель: бот отвечает сам */
        if(nw&&fresh.items.length===1&&(is('in_it')||is('in_there')&&!/^(?:калор|ккал)/.test(nw[0]))) return null;
        if(aw&&!rx(T.macro).test(nw[0])) return {text:'сколько там '+what,topic:'@ '+what};
        if(aw||is('there')&&is('there_word')) return {html:A.total(fresh.items)+(fresh.items.length>1?A.rows(fresh.items):''),topic:'@ '+gen(nw?nw[0]:'калорий')};
        if(is('is_much')) return {text:'сколько калорий осталось'};
        if(w0&&rest0.kind&&!rest0.text.replace(rx(T.follow_rest,'g'),' ').trim()) return {text:'сколько '+w0[1]+' '+rest0.said,topic:'сколько '+w0[1]+' '+rest0.said};
        if(is('ask_head',flat)===null&&rest0.kind==='day'&&!rest0.to&&q&&!rest0.text.replace(rx(T.follow_rest,'g'),' ').trim()) return {text:'что я ел сегодня'};
      } else {
        var fw=follow(base);
        if(fw&&fw.html) return fw;
        if(fw){ var fd=leftOf(fw)?null:dated(fw,q,A)||diary(fw,q,A)||compOf(fw)||{text:fw}; if(!fd) fd={text:leftOf(fw)}; fd.topic=fw; return fd }
        if(!base&&is('also')&&(q||is('also_lead')&&!is('also_food'))) return {text:'сколько '+gen(is('also')[1])+' сегодня',topic:'сколько '+gen(is('also')[1])+' сегодня'};
      }
      /* «откуда ты это взял», «дай источник» — о прошлом ответе */
      if(!just&&!A.why&&(is('source')||is('why_item')&&!/^(?:а )?почему/.test(flat))){
        var src=A.sources(); if(src) return {html:A.p(A.esc(Y.sources)+': '+src)+'<p class="mlHint">'+A.esc(Y.kept)+'</p>'};
        var was=A.lastText(); if(rx(T.from_base).test(was)) return say(Y.why_item_src,Y.kept); if(rx(T.from_diary).test(was)) return say(Y.source_diary,Y.kept);
        if(rx(T.from_ideas).test(was)) return say(Y.source_ideas,Y.kept);
        if(is('source')) return say(was&&!rx(T.from_talk).test(was)?Y.source_none:Y.source_what,was?Y.kept:null);
      }
    }
    /* «исправь вес на 150», «время 10:35», «150, исправь вес» сразу после записи */
    if(!A.pending&&!A.steps&&A.last()&&A.fresh()){
      var fw1=is('fix_what',t), fw2=!fw1&&is('fix_tail',t), fk=fw1?fw1[1]||'время':fw2&&fw2[2], fv=(fw1?fw1[2]:fw2&&fw2[1]||'').replace('.',':'), clock=/^\d{1,2}(?::\d{2}| (?:утра|дня|вечера|ночи))$/.test(fv);
      if(fk&&(fk==='время')===clock) return {text:(clock?'нет, в ':'исправь на ')+fv};
    }
    /* «что у меня сегодня записано», «сколько жиров набрал», «где посмотреть записи» — то же, что бот уже знает другими словами */
    if(!A.pending){
      if((m=is('may_drop'))){
        var md=(m[1]||m[2]||'').trim(), own1=/^(?:это|ее|его|их|запись|эту запись|последнее|последнюю запись)?$/.test(md);
        if(own1?A.last()&&A.fresh():A.find(A.date(0),md)) return {text:own1?T.drop_text:'убери '+md};
      }
      for(var wi=0;wi<T.ways.length;wi++) if((m=rx(T.ways[wi][0]).exec(flat))){
        var wt=T.ways[wi][1].replace(/\$(\d)/g,function(_,k){ return m[k]||'' }).replace(/\s+/g,' ').trim();
        if(wt!==flat){ var wd=dated(wt,true,A)||diary(wt,true,A)||{text:wt}; wd.topic=wt; return wd }
        break;
      }
    }
    /* «много ли я ем», «я сегодня много съел?» — отвечаем числами из записей, много это или мало, не судим */
    var asks=q||/(?:^|\s)(?:сколько|[а-я]+ ли)(?=\s|$)/.test(flat);
    if(!A.pending){
      if(q&&(m=is('ask_past'))) return {text:'сколько я съел '+m[1]};
      if((m=is('ask_day')?'ask_day_text':is('ask_avg')?'ask_avg_text':null)&&(asks||!A.model)) return !asks?say(Y.kept,Y.remark_hint):m==='ask_day_text'&&A.night&&!A.items(A.date(0)).length?{html:A.day(A.date(-1),true)}:{text:T[m]};
      if(is('ask_often')&&!A.model) return {text:T.ask_often_text};
      if(is('ask_favs')) return {text:T.ask_favs_text};
      /* «мало ли я пью воды» — вопрос о том же, что «я мало пью воды»; о соли, сахаре, белке и клетчатке бот сам считает по записям */
      if((m=/^((?:(?:а|и|ну|не) )*(?:много|мало|достаточно|часто|редко)) ли (я|мы) /.exec(flat))&&!(A.intake&&A.intake(flat))&&!flat.split(' ').some(function(w){ return A.nutrient(w) })){ q=true; flat=m[1].replace(/(^|\s)не /,'$1')+' '+m[2]+' '+flat.slice(m[0].length) }
    }
    /* «поужинал», «вкусно было», «не завтракал» — ни продукта, ни вопроса */
    if(!q) for(var tk=['place_only','ate_only','taste','taste_bad','no_hunger','skipped'],ti=0;ti<tk.length;ti++) if(is(tk[ti])) return {html:A.p(A.esc(Y[tk[ti]]||Y.no_hunger))+(A.pending?A.again():'')};
    /* «повтори» после вопроса — тот же ответ, а не ещё одна порция */
    if(is('repeat')){ var pq=A.previous(); return pq?{text:pq}:null }
    /* «запиши банан, если ещё не записал» — сначала посмотреть в записи */
    if((m=is('unless',t))||(m=is('unless3',t))||(m=is('unless2',t))){
      var want=m[1].replace(/^(?:я|ты|а|и|мне|мой|мою|мое|уже|еще)\s+/g,'').replace(/\s+(?:я|ты|уже|еще)$/,'').trim(), tail=is('unless2',t)&&!is('unless3',t)?(m[2]||'').trim():'';
      var got=[], need=[], day0=A.date(0); want.split(/\s*,\s*|\s(?:и|плюс)\s/).filter(Boolean).forEach(function(w){ var x=A.food(w)&&A.find(day0,w.replace(/\s*\d.*$/,'')); if(x) got.push(x); else need.push(w) });
      if(A.food(want)&&!A.pending){
        var gh=got.length?A.p(A.esc(Y.already))+A.rows(got):'';
        if(!need.length) return {html:gh};
        return {text:need.join(', ')+(tail&&!A.food(tail)?' '+tail:tail?', '+tail:''),lead:gh};
      }
    }
    /* «ещё варианты», «другое» под идеями блюд — следующие идеи */
    if(!A.pending&&is('other')){ var more=A.more(); if(more) return {html:more} }
    /* «убери это», «убери суп», пока бот ждёт выбора: снять вопрос, записанное рядом не трогать */
    if(A.pending&&(m=is('drop_it'))) return {text:T.undo_text};
    /* «салат цезарь» — сколько? — «это муж съел», «цезарь не ел», «убери цезарь»: вопрос снят (25.12.2026) */
    if(A.pending&&!q&&(is('not_mine')&&!A.wrote()||(m=is('drop_name')||is('their_food')||(m=without(raw))&&!m.plain&&[0,m.what])&&A.asks('qty')&&A.askedIs(m[1]||m[2]))) return {text:T.undo_text};
    if(A.pending&&(m=is('drop_name'))){ var off=A.asked(m[1]); if(off) return {html:A.p(A.esc(fill(Y.dropped,{what:nrm(off)})))+A.again()}; var just1=A.last(); if(just1&&just1.items.some(function(i){ return A.same(i,m[1]) })) return {text:'убери '+m[1]} }
    /* так же «хлеб съел сын», «хлеб не ел»: раньше бот отвечал «не съедено тобой», а хлеб в дневнике оставался (25.12.2026) */
    var gone=A.pending&&!q&&((m=is('their_food'))?m[1]||m[2]:(m=without(raw))&&!m.plain?m.what:'');
    if(gone){ var goneQ=A.asked(gone), goneIt=!goneQ&&A.wrote()&&A.part(gone); if(goneQ) return {html:A.p(A.esc(fill(Y.dropped,{what:nrm(goneQ)})))+A.again()}; if(goneIt) return {html:A.drop(goneIt)+A.again()} }
    /* «нет», «никакой» на вопрос в списке выше — ничего ещё не записано; «любой» — первый вариант */
    if(A.pending&&is('no')){ var wait=A.waiting(); if(wait) return {html:wait} }
    if(A.pending&&(is('any')||is('unsure'))&&A.asks('pick')) return {text:'первый'};
    if(A.pending&&A.asks('pick')&&(m=is('edge'))&&(m[1]=A.askedNow())) return {text:m[0].indexOf('верхн')===0?'первый':m[1].alts.length>2?'третий':'второй'};
    /* «не помню сколько», «неважно» после записи: она остаётся; ни о чём — коротко, без поиска продукта */
    if(!A.pending&&!A.steps&&(is('any')||is('unsure'))){ if(A.last()&&A.fresh()) return say(T.unsure_kept); if(!/ (?:сколько|как[а-я]+|что)(?= |$)/.test(' '+flat)) return say(T.unsure_none) }
    /* «не жирный», «не сырой», а перед этим ничего не записано: это не еда */
    if(!A.pending&&!A.steps&&!(A.last()&&A.fresh())&&D.not_so&&rx(D.not_so.alone).test(nrm(A.heard||raw).replace(/[!.,;:…]+/g,' ').replace(/\s+/g,' ').trim())) return say(T.unsure_none);
    /* «нет» ни на что: спорить не с чем. После удаления — подсказать, как вернуть */
    if(!A.pending&&is('more_bare')) return A.joke||A.context&&A.context()==='where'?null:say(Y.ate_only);   // «где много железа» и анекдот — «ещё»: бот продолжает сам
    if(!A.pending&&!A.waits&&is('no_only')&&(A.deleted()||!(A.last()&&A.fresh()&&A.wrote()))) return say(A.deleted()?Y.undo:Y.ok);
    /* недоволен ответом */
    if(is('wrong')){ if(A.pending) return {html:A.p(A.esc(Y.wrong))+A.again()}; return A.last()?{text:'неправильно'}:say(Y.wrong) }
    /* «ты точно записал?», «проверь, обед записан? там были макароны» — сначала посмотреть в записи, самому ничего не писать */
    if(is('sure')){ if(A.pending) return null; la=A.last(); return la?{html:A.p(A.esc(Y.sure_yes))+A.rows(la.items)}:say(Y.sure_no) }
    m=is('check',t); var ck=m&&(q||m[1]||m[2]||/^(?:а )?ты /.test(t))?{meal:m[3],rest:t.slice(m[0].length)}:null;
    if(!ck&&(m=is('check2',t))&&(q||m[1]||/записан|внесен/.test(m[0]))) ck={meal:m[2],rest:t.slice(m[0].length)};
    if(ck){
      var mk=MEALK[ck.meal], today=A.date(0), past=/(^|\s)вчера/.test(t), date=past?A.date(-1):today;
      if(!past&&A.night&&!A.items(today).length) date=A.date(-1);
      var inMeal=A.items(date).filter(function(x){ return x.sec===mk }), h=inMeal.length?A.p(A.esc(fill(Y.check_yes,{meal:A.meal(mk),when:A.when(date)})))+A.rows(inMeal):A.p(A.esc(A.noMeal(date,mk))), named=[];
      ck.rest.split(/[,;.!?]|\s(?:и|а)\s/).forEach(function(c){ c=c.replace(/(?:^|\s)(?:там|в нем|тогда|и|а|еще|должн[аоы]?|должен|быть|были|был|была|было|ел[аи]?|съел[аи]?|я|за|сегодня|вчера)(?=\s|$)/g,' ').replace(/\s+/g,' ').trim(); if(c&&!/^с котор/.test(c)&&A.food(c)&&named.length<3) named.push(c) });
      named.forEach(function(c){
        var x=A.find(date,c), other=date===today?A.date(-1):today, y=x?null:A.find(other,c), z=x||y;
        h+=A.p(A.esc(x&&x.sec===mk?fill(Y.check_food_yes,{food:cap(c)}):z?fill(Y.check_food_other,{food:cap(c),when:A.when(x?date:other),meal:A.meal(z.sec),amount:A.amount(z)}):fill(Y.check_food_no,{food:cap(c),when:A.when(date),meal:'на '+ck.meal})));
      });
      return {html:h+'<p class="mlHint">'+A.esc(Y.kept)+'</p>'};
    }
    /* откуда цифра */
    la=A.last();
    if((m=is('why_today'))&&(/сегодня|за день/.test(t)||!la||!A.fresh())){
      return whyDay(A.date(0));
    }
    if((is('why_item')||is('why_today'))&&la&&A.fresh()){
      var known=la.items.filter(function(x){ return x.g>0&&A.per100(x)!=null }).slice(0,5);
      if(known.length) return {html:lines(known.map(function(x){ return fill(Y.why_item,{name:A.name(x),k100:Math.round(A.per100(x)),g:A.fmt(x.g),k:Math.round(A.kcal([x]))}) }))+'<p class="mlHint">'+A.esc(Y.why_item_src)+'</p>'};
    }
    if((m=is('inverse'))&&A.nutrient(m[3])&&A.food(m[2])) return {text:(/ли$/.test(m[1])?m[1]:m[1]+' ли')+' '+m[3]+' в '+m[2]};
    if(((m=is('remark'))||(m=is('remark2')))&&A.nutrient(m[2])&&A.food(m[1])) return {text:'сколько '+m[2]+' в '+m[1]};
    /* «вторая» сразу после «Взял самое близкое» — то же, что «нет, вторая»: выбор из показанных кнопок */
    if(!q&&(m=is('ordinal_only'))&&(m=A.choice(m[1]))) return m;
    /* «чай с сахаром» и «нет, с мёдом», «каша на воде» и «не на воде, а на молоке»: другим стал хвост, а не вся запись.
       Раньше чай превращался в чашку мёда, а каша — в стакан молока (24.12.2026) */
    /* «гречка 200 г», потом «с маслом» — масло рядом с гречкой; раньше крупа менялась на другую (01.01.2027) */
    var w1=!q&&!A.steps&&!A.pending&&la&&A.wrote()&&/^(?:(?:и|еще|да) )*со? (маслом|сахаром|сметаной|майонезом|кетчупом|медом)(?: (\d{1,3})(?: ?(?:г|гр|грамм[а-я]*))?)?$/.exec(flat);
    if(w1) return {text:'ещё '+{маслом:'масло сливочное',сахаром:'сахар',сметаной:'сметана',майонезом:'майонез',кетчупом:'кетчуп',медом:'мёд'}[w1[1]]+(w1[2]?' '+w1[2]+' г':'')};
    /* «печений оказалось четыре», «это сухой вес был, варёной вышло 400», «запиши его на обед, а не на ужин» — поправка записанного (01.01.2027) */
    if(!q&&!A.steps&&!A.pending&&la&&A.wrote()){
      if((m=/^(?:(?:нет|ой|а|но) )*([а-я]{3,}) (?:оказалось|оказался|оказалась|было всего|вышло) (\d{1,2}|один|одна|одно|два|две|три|четыре|пять|шесть)$/.exec(flat))&&A.food(m[1])) return {text:'нет, '+m[1]+' '+m[2]};
      if((m=/^(?:это )?(?:был )?сух(?:ой|ая|ое|ого) (?:вес )?(?:был[ао]? )?(?:а )?(?:вар[а-я]+|готов[а-я]+) (?:вышло|получилось|был[ао]?) (\d{2,4})(?: (?:г|гр|грамм[а-я]*))?$/.exec(flat))) return {text:'нет, '+m[1]+' г'};
      if((m=/^(?:запиши|запишите|поставь|это) (?:(?:его|ее|это|их) )?(на|в) (завтрак|обед|ужин|перекус) а не (?:на|в) (?:завтрак|обед|ужин|перекус)$/.exec(flat))) return {text:'нет, на '+m[2]};
    }
    var N=D.not_so, tl=!q&&!A.steps&&N&&la&&A.wrote()&&A.retell&&(rx(N.tail_not).exec(flat)||rx(N.tail).exec(flat)||rx(N.tail_on).exec(flat));   // «овсянка на молоке» и просто «на воде» — тоже поправка, а не стакан воды (25.12.2026)
    if(tl){
      var was=A.told(), rt=was&&(!tl[1]||(' '+nrm(was)).indexOf(' '+tl[1].slice(0,4))>=0)?retail(was,tl[3]?tl[2]:'',tl[3]||tl[2],A.food):null;
      /* «с молоком», «со сливками», «с сахаром» сами по себе не еда. Названо, что с чем («нет, кофе с молоком»), — это замена, как раньше; не названо — к напитку из прошлых слов */
      if(rt&&rt.add&&rx(N.mix).test(rt.add)){
        if(tl[1]) return {text:'нет, '+tl[1]+' '+rt.add};
        var cup=/^со? молок/.test(rt.add)&&rx(N.cup).exec(' '+nrm(was)+' ');
        if(cup) return {text:'нет, '+cup[1].replace(/^ча[яю]$/,'чай')+' '+rt.add};
      }
      if(rt&&A.parts()) return {text:'нет, '+(tl[3]||tl[2])};
      if(rt) return rt.add?{text:rt.add}:A.retell(rt.text,tl[3]||tl[2],/^на /.test(tl[3]||tl[2]));
    }
    /* «чай с сахаром» и «вместо сахара мёд» — другой стала добавка: чай с мёдом, а не чашка мёда */
    /* так же «не сахар, а мёд» и «сахара не было, был мёд» (24.12.2026) */
    var gone=!q&&!A.steps&&!A.pending&&N&&/^(?:(?:нет|ой|а|но) )*([а-я]{3,}) не было (?:(?:а|но|зато) )?(?:был[аио]? |(?:по|на)ложил[аи]? |добавил[аи]? |взял[аи]? )([а-я]{3,})$/.exec(flat);
    if(gone&&!(A.food(gone[1])&&A.food(gone[2]))) gone=null;
    var told=' '+nrm(la&&A.told&&A.wrote()&&A.told()||'')+' ';
    if(!q&&!A.steps&&!A.pending&&N&&la&&A.wrote()&&A.retell&&!A.parts()&&(m=gone||/^(?:(?:нет|ой|а|но|только) )*вместо ([а-я]{3,}) (?:был[аио]? |(?:по|на)ложил[аи]? |добавил[аи]? |взял[аи]? )?([а-я]{3,})$/.exec(flat)||/^(?:(?:нет|ой|а|но) )*не ([а-я]{3,}) а ([а-я]{3,})$/.exec(flat))){
      var w1=Object.keys(N.with).filter(function(k){ return told.indexOf(' '+k+' ')>0&&(N.with[k]===m[1]||byWord(m[1])===k) })[0], w2=w1&&byWord(m[2]), swap=w2&&retail(told,'с '+w1,'с '+w2,A.food);
      if(swap&&swap.text) return A.retell(swap.text,'с '+w2);
    }
    /* «сметаны не было, было варенье»: сметана записана — «не сметаны, а варенье», не записана — только варенье. Раньше дописывалась и сметана */
    if(gone) return {text:told.indexOf(' '+gone[1].slice(0,Math.max(3,gone[1].length-2)))>=0?'не '+gone[1]+', а '+gone[2]:gone[2]};
    /* «не белый, а чёрный», «не жареная картошка, а варёная» — поправка: верное второе */
    if(!q&&D.not_so&&(m=rx('^(?:(?:нет|ой|это|точнее|вернее|упс|он[аои]?|был[аио]?|а|но|ну|да) )*не (?:'+D.not_so.what+')(?: ([а-я]{3,}))? (?:а|но) ('+D.not_so.what+')((?: \\d+(?:,\\d+)?(?: ?(?:г|гр|грам+[а-я]*|мл|шт[а-я]*))?)?)$').exec(flat))){ var good=m[2]+(m[1]?' '+m[1]:'')+m[3]; return A.pending?turn(good,A)||{text:good}:{text:(m[1]&&!(la&&A.fresh())?'':'нет, ')+good} }
    if(A.pending){
      var needless=/(?:^| )не (?:надо|нужн[оаы]?|нужен)(?= |$)/.test(flat);   // «не надо рис» — отказ от вопроса, как раньше
      if((m=is('plain'))&&A.asks('pick')) return {text:m[1]};
      /* «вчера гречка» — в какой приём? — «нет, позавчера»: другим стал день, вопрос остаётся */
      if(!q&&A.asks('meal')&&(m=is('other_day'))) return {text:'это было '+m[1]+(m[2]?' '+T.day_part[m[2]]:'')};
      /* «салат цезарь» — сколько? — «без курицы»: такого салата нет, вопрос остаётся, а курицу не записывать (25.12.2026) */
      if(!q&&A.asks('qty')&&(m=without(raw))&&(m.plain||!needless)){ var no0=A.lacking(m.what); if(no0!=null) return {html:(m.plain||/не (?:было|клал|добавл)/.test(flat)?no0:'')+A.again()} }
      /* «суп» — какой? — «без курицы»: тот же суп, а курицу не записывать; «не сладкое» — вопрос остаётся */
      if(!q&&A.asks('pick')&&(m=A.askedNow())){
        var wo=without(raw), shown=wo&&m.alts.some(function(x){ return nrm(x).indexOf('без '+wo.what)>=0 }), w0=nrm(m.name).split(' ')[0], less=wo&&(wo.plain||!needless)&&!shown?' без '+wo.what:'';
        var lk=less&&lacks('x'+less), full0=lk&&lk.rules.length?nrm(A.asked(w0)||'').trim():'';
        if(full0) return {text:(' '+full0+' ').indexOf(' '+w0+' ')<0?full0+less:(' '+full0+' ').replace(' '+w0+' ',' '+w0+less+' ').trim()};
        var wait0=(less||notKind(raw))&&A.again(); if(wait0) return {html:wait0} }
      /* «салат 200» — какой? — «овощной»: среди вариантов такого нет, ищем «овощной салат 200» */
      if(!q&&A.asks('pick')&&ADJ.test(flat)&&!is('ordinal')&&(m=A.askedNow())&&!m.alts.some(function(x){ return nrm(x).indexOf(flat.slice(0,-2))>=0 })){ var full=A.asked(m.name.split(' ')[0]); if(full) return {text:flat+' '+nrm(full)} }
      /* «стакан компота» — какой? — «компот был вишнёвый»: тот же стакан, а не второй */
      if((m=is('refine'))){ var pend=A.asked(m[1]); if(pend) return {text:nrm(pend).split(' ').map(function(w){ return w.length>3&&w.slice(0,Math.max(4,m[1].length-1))===m[1].slice(0,Math.max(4,m[1].length-1))?m[1]:w }).join(' ')+' '+m[2]} }
      return null;
    }
    /* «лапша быстрого приготовления вредная?» — тот же вопрос, что «вредна ли лапша…» (28.12.2026) */
    if(q&&(m=is('harm'))){ var hq=(m[2]==='вредн'?{'ый':'вреден','ая':'вредна','ое':'вредно','ые':'вредны'}:{'ый':'полезен','ая':'полезна','ое':'полезно','ые':'полезны'})[m[3]]+' ли '+m[1]+'?'; if(A.knows(hq)&&(A.sure(hq)||!A.knows(raw))) return {text:hq} }
    if((m=is('compare'))&&!/\d|(?:^|\s)(?:съел|ел|поел|выпил|пил|взял|купил|запиши|добавь|был)[аио]?(?=\s|$)/.test(t)&&A.food(m[1])&&A.food(m[2])&&!A.knows(raw)) return {text:'сравни '+m[1]+' и '+m[2]};
    var note=remarkOf(raw); if(note) return note;
    /* «кефир или йогурт» — что записать, спросит сам дневник; рядом кнопка «Сравнить состав» (карта ситуаций 100) */
    if((m=is('either'))&&A.food(m[1])&&A.food(m[2])) return {after:A.chips([['cmpt:'+encodeURIComponent(m[1]+' и '+m[2]),Y.either_chip]])};
    if((m=is('glass',t))){ var v=m[1].replace(/^мо[йю] /,'').replace(/у$/,'а'); return {text:(/а$/.test(v)?'моя ':'мой ')+v+(m[2]?' '+m[2]:'')+' — '+m[3]+' '+m[4]} }
    if(((m=is('always'))&&A.food(m[1])&&(/процент|%|^(?:без|со?|на|в) /.test(m[2])||A.food(m[2]))&&!/\d\s*(?:г|гр|грамм[а-я]*|мл|шт[а-я]*)(?=\s|$)/.test(t))) return A.model?null:say(Y.always,Y.always_hint);
    if(is('agree')||is('remember')&&!/\d/.test(flat)) return A.model?null:say(Y.always);
    if(la&&A.fresh()){
      var lastIt=la.items[la.items.length-1];
      /* «борщ» и «да, свекольный» — подтверждение, а не вторая тарелка */
      var yes=is('confirm',t), said=yes?yes[1]:t, flat1=said.replace(/[,;:]+/g,' ').replace(/\s+/g,' ').trim();
      if(yes&&A.same(lastIt,said)) return say(Y.ok);
      /* «готовая», «это сырой вес», «160 это сырой» — меняется только состояние записанного, вес остаётся (карта ситуаций 177) */
      if((q||/ или /.test(flat))&&is('state_ask')||(m=is('item_ask'))&&A.food(m[1])) return {html:A.p(A.esc(Y.wrote_last))+A.rows(la.items)};
      var st=q?null:state(t)||A.heard&&state(A.numbers?A.numbers(nrm(A.heard)):A.heard);
      /* «говядина 160 г», через полчаса «варёная говядина» — вторая порция; поправка позже — только прямая: «нет, варёная», «говядина была варёная» (Астамур, 23.12.2026) */
      if(st&&st.name&&!st.fix&&A.ago&&(A.ago()>SOON||A.twice())) st=null;
      var stf=st&&A.state&&A.state(st); if(stf) return stf;
      /* «это с костью и с кожей» — то же, что «это с костью»; «вычти тарелку 250», «тарелка весит 250» — «минус тарелка 250» (28.12.2026) */
      if(!q&&is('with_bone')) return {text:'это с костью'};
      if(!q&&la.items.length===1&&(m=is('tare_after',t))) return {text:'минус тарелка '+m[1]};
      if(la.items.length>1&&!la.dish&&!la.one&&A.wrote()&&A.another&&is('again_all')) return A.another(la.items,la.date);
      /* «бутерброд с сыром», потом «ещё два»; «рис с курицей 300 г», потом «ещё 100 г» — блюдо целиком; вчерашнее блюдо — вчера же */
      var more='плюс еще '+(la.date===A.date(0)?'':A.when(la.date)+' на '+({am:'завтрак',pm:'обед',dn:'ужин',sn:'перекус'})[la.sec]+' ');
      if(la.dish&&(m=is('more_n'))){
        var dn=la.dish.replace(/^\d+ /,'');
        if((!m[2]||/^(?:шт|порц)/.test(m[2]))&&parseFloat(m[1].replace(',','.'))<=12&&rx(T.dish_piece).test(la.dish)) return {text:more+m[1]+' '+dn};
        if(/^(?:г|мл|мил)/.test(m[2]||'')||!m[2]&&parseFloat(m[1])>=50) return {text:more+dn+' '+m[1]+' г'};
      }
      if(la.one&&(m=is('more_n'))&&A.another){
        var kn=parseFloat(m[1].replace(',','.')), un=m[2]||'', pc=!/^(?:г|мл)$/.test(lastIt.u), any=/^(?:шт|кус|порц)/.test(un);
        if(lastIt.tap){ if(!un||any||nrm(lastIt.u).slice(0,3)===un.slice(0,3)) return {text:'еще '+m[1]+' '+A.name(lastIt).toLowerCase().split(/[ ,(]/)[0]} }
        else if(/^(?:г|мл|мил)/.test(un)||!un&&!pc&&kn>=20) return A.another([lastIt],la.date,kn,/^м/.test(un)?'мл':pc?'г':lastIt.u);
        else if(pc&&kn<=12&&(!un||any||nrm(lastIt.u).slice(0,3)===un.slice(0,3)||/^лож/.test(un)&&/ л\.$/.test(lastIt.u))) return A.another([lastIt],la.date,kn,lastIt.u);
      }
      if(is('one_more')&&la.one&&la.date!==A.date(0)&&A.another) return A.another(la.items,la.date);   // «вчера гречка» и «ещё столько же» — вчера же
      if(is('one_more')&&(la.items.length===1||la.dish)) return {text:la.dish?more+la.dish:/^(?:г|мл)$/.test(lastIt.u)?'еще раз':'плюс еще одну такую же'};
      var gr=function(n,u){ return n+(u?' '+u:parseFloat(n.replace(',','.'))>=20?' г':'') };
      /* «рис с курицей» и «курицы было 100», «нет, курицы 100»: в записи «Куриное филе грудки», и это она, а не вторая порция (25.12.2026) */
      if((m=is('part_amount'))&&(/(?:было|был[аи]?|оказалось|получилось|вышло)/.test(m[3])||/(?:нет|точнее|вернее|не так|поправка) /.test(m[1]))){
        var pt=la.items.length>1&&!la.items.some(function(x){ return A.same(x,m[2]) })&&A.part(m[2]), ph=pt&&A.fix(la.date,pt,parseFloat(m[4].replace(',','.')),!!m[5]); if(ph) return {html:ph};
        if(la.items.length===1&&A.inside(lastIt,m[2])) return apart(m[2],m[2]+' '+gr(m[4],m[5]));   // «кофе с молоком» и «молока было 100»: вес молока, а не всей чашки
      }
      /* «рис с курицей» и следом «рис 150, курицы 120»: веса тех же частей, а не вторая порция; свой вес человека не меняется (02.01.2027) */
      if(!q&&la.assumed&&A.wrote()&&!(A.ago&&A.ago()>SOON)&&!/^(?:и )?(?:еще|плюс|потом|добав)/.test(flat)){
        var wp=t.replace(/[\s.!]+$/,'').split(/\s*,\s*(?:(?:а|и) )?|\s+(?:и|а)\s+/).map(function(x){ return /^([а-яё]+(?: [а-яё]+)??)(?: (?:было|был|была))? (\d+(?:[.,]\d+)?) ?(г|гр|грам+[а-я]*)?$/.exec(x.trim()) });
        if(wp.length>1&&wp.every(Boolean)&&wp.every(function(x){ var w=x[1].split(' '); return w.length<2||/^(?:филе|грудк[аи]|было|так|там|вышло|получилось)$/.test(w[0])||w.some(function(y){ return /(?:[ыои]й|[ая]я|[оеыи]е|[ое]го|[ую]ю|[ыи]х)$/.test(y)&&!/^(?:друг|втор|трет|кажд|перв|последн|прошл|вчерашн|завтрашн|котор|как|так|сам|чуж|остальн|оставш)|^(?:его|ее|их|домой|собой)$/.test(y) }) })){
          var wi=la.items.length>1?wp.map(function(x){ return A.part(x[1]) }):[], wh='';
          /* «блины 3, сметаны 20»: три штуки, а не три порции; такое читает общий разбор */
          var fewp=wi.some(function(x,i){ return x&&!wp[i][3]&&parseFloat(wp[i][2].replace(',','.'))<5&&!/^(?:шт|лом|кус)/.test(x.u||'') });
          if(wi.length&&!fewp&&wi.every(function(x,i){ return x&&wi.indexOf(x)===i })){ if(!wi.every(function(x,i){ var nm=wp[i][1]; return nm.indexOf(' ')<0||/^(?:филе|грудк[аи]|было|так|там|вышло|получилось) /.test(nm)||A.same(x,nm) })) return A.retell(t,t,false,true);   // «рис 150, куриное бедро 120»: назван другой вид, запись заново
            wi.forEach(function(x,i){ var wn=parseFloat(wp[i][2].replace(',','.')); wh+=A.fix(la.date,x,wn,!!wp[i][3]||wn>=5&&!/^шт/.test(x.u||''))||'' }); if(wh) return {html:wh} }
          if(la.items.length===1&&wp.length===2&&A.same(lastIt,wp[0][1])&&A.inside(lastIt,wp[1][1])) return A.retell(t,t,false,true);   // «омлет с сыром» и «омлет 150, сыра 30»
        }
      }
      /* «гречка 200 г» — «гречки было 150»: вес назван заново, а не вторая порция */
      if((m=is('was_amount'))){ var sk=A.seek(la.date,m[1],la.sec), again=la.items.filter(function(x){ return A.same(x,m[1])||!!sk&&sk.fid===x.fid }); if(again.length&&again.every(function(x){ return x.fid===again[0].fid })) return {text:'нет, '+(la.one?'':m[1]+' ')+gr(m[2],m[3])} }
      if((m=is('i_said'))&&A.food(m[1])&&!A.same(lastIt,m[1])) return {text:'нет, '+m[1]};
      /* «рис с курицей» — «нет, 300»: столько весит всё блюдо, а не последняя его часть */
      if(la.dish&&(m=is('dish_amount',t))&&(m[1]||la.assumed)&&parseFloat(m[2].replace(',','.'))>=50) return {text:'перепиши '+la.dish+' '+m[2]+' '+(m[3]||'г')};
      if(la.dish&&(m=is('dish_count',t))&&rx(T.dish_piece).test(la.dish)) return {text:'перепиши '+m[1]+' '+la.dish.replace(/^\d+ /,'')};
      if(la.one&&(m=is('not_but',t))&&(la.items.length>1?parseFloat(m[1].replace(',','.'))===la.items.length*lastIt.q:A.same(lastIt,m[1]))) return {text:'нет, '+gr(m[2],m[3])};
      if(la.one){
        var noun=A.name(lastIt).toLowerCase().split(/[ ,(]/)[0];
        if(A.wrote()&&(m=is('slip_amount',t))) return {text:'нет, '+gr(m[1],m[2])};
        if((m=is('pct_only',t))&&/%/.test(A.name(lastIt))) return {text:'нет, '+noun+' '+m[1]+'%'};
        /* «это был бурый рис», «он был греческий» */
        if((m=is('it_was'))&&rx(T.judge).test(m[1])) return say(rx(T.judge_bad).test(m[1])?Y.taste_bad:Y.taste);
        if((m=is('it_was'))&&!new RegExp('^'+MADJ+MEALW).test(m[1])&&!A.same(lastIt,m[1])){ var isIt=m[1].split(' ').every(function(w){ return ADJ.test(w) })?m[1]+' '+noun:m[1]; if(A.food(isIt)) return {text:'нет, '+isIt} }
      }
      /* порцию бот поставил сам, а человек её называет: «борщ» и «две тарелки», «400 г», «тарелка была маленькая», «меньше» */
      if(la.assumed&&la.items.length===1){
        var dish=/^(?:тарелка|чашка|стакан|кружка|порция|миска|пиала|бокал|кусок|ломтик)$/.test(lastIt.u);
        if((m=is('portion_g',flat1))&&+m[1]>=30) return {text:'нет, '+m[1]+' г'};
        /* «большая тарелка» — как кнопка «Больше»: бот записал одну обычную */
        if(dish&&(m=is('big',flat1))&&(!m[1]||m[1].slice(0,3)===lastIt.u.slice(0,3))){ var bm=A.press('more'); if(bm) return {html:bm} }
        if(dish&&(m=is('small',flat1))) return {text:'нет, '+m[1]+' '+lastIt.u};
        /* «омлет», следом «около восьми» — время, а «8» — неясно что: не восемь порций (1200 г) */
        if((m=is('portion',said))&&!/^(?:(?:это|был[аио]?|где-то|примерно) )*около (?:[1-9]|1[0-2])$/.test(said)&&!(dish&&/^(?:[5-9]|1\d)$/.test(m[1]))) return {text:'нет, '+m[1]};
        if((m=is('portion2',said))){ var bm2=dish&&/^больш/.test(m[2])&&A.press('more'); return bm2?{html:bm2}:{text:'нет, '+m[2]+' '+m[1]} }
        if((m=is('less_more'))){ var lm=A.press(/меньш/.test(flat)?'less':'more'); if(lm) return {html:lm} }
      }
      if(A.wrote()&&is('less_more')) return {text:'нет, '+(/меньш/.test(flat)?'меньше':'больше')};   // порция названа самим человеком — спросить, сколько
    }
    /* «чай с сахаром» и «сахара две ложки»: чай и столько сахара; из чего блюдо, человек не говорил («омлет с сыром») — сказать, что запись прежняя */
    function apart(w,much){
      var was0=nrm(A.told()), it0=w.slice(0,4)+'[а-я]*(?= |$)', cup0=was0.replace(new RegExp(' (?:с|со) '+it0+' и '),' с ').replace(new RegExp(' (?:с|со|и) '+it0),'');
      return cup0!==was0&&rx(T.hot_drink).test(nrm(A.name(la.items[0])))?A.retell(/ с /.test(cup0)?much+', '+cup0:cup0+', '+much,much):say(fill(Y.refine_none,{what:much}),Y.refine_none_hint);
    }
    if(la){
      /* «чай с мёдом» и «мёда было две ложки» — столько мёда в этом чае, а не ещё две (25.12.2026) */
      var sg=is('sugar_was'), hot=la.items.some(function(x){ return rx(T.hot_drink).test(nrm(A.name(x))) }); if(!sg&&(m=is('sugar_not'))) sg=[0,m[2],m[1]];
      if(A.wrote()&&sg){ var sw=(/^мед/.test(sg[1])?'мёда ':'сахара ')+(sg[2]||1);
        if(la.items.length>1&&(m=A.part(sg[1]))){ var sp=/ л\.$/.test(m.u||'')&&A.fix(la.date,m,+(sg[2]||1),false); return sp?{html:sp}:{text:'нет, '+sw+' ложки'} }
        if(la.items.length===1&&A.inside(la.items[0],sg[1])) return apart(sg[1],sw+' ч. л') }
      /* «и сахара две ложки» после кофе — чайные */
      if((m=is('sugar'))||(m=is('sugar2'))){ var two=/^(?:сахар|мед)/.test(m[1]||''), spoons=((two?m[2]:m[1])||1)+' ч. л. '+(/^мед/.test(two?m[1]:m[3])?'мёда':'сахара');
        if(A.wrote()&&/^(?:\d|лож)/.test(flat)&&la.items.length===1&&A.inside(la.items[0],two?m[1]:m[3])) return apart(two?m[1]:m[3],spoons);   // «чай с сахаром» и «две ложки сахара» — в этом чае, а не сверх него
        if(hot) return {text:spoons} }
      /* «запиши на то же время 2 яблока» */
      if(is('same_time',t)&&la.t&&la.date===A.date(0)){
        var rest=t.replace(rx(T.same_time,'g'),' ').replace(/\s+/g,' ').replace(/^\s*(?:и |еще |а )*(?:запиши|добавь|внеси|отметь)[\s,:]+/,'').trim();
        if(A.food(rest)) return {text:'на '+({am:'завтрак',pm:'обед',dn:'ужин',sn:'перекус'})[la.sec]+' в '+la.t+' '+rest};
      }
      /* «салат с маслом» — «масло оливковое»: уточнили часть блюда, а не заменили блюдо маслом */
      if((m=is('refine'))&&A.fresh()&&la.items.length===1){ var part=A.inside(la.items[0],m[1]); if(part) return say(fill(Y.refine_none,{what:m[1]+' '+m[2]}),Y.refine_none_hint) }
    }
    /* «помогает ли вода с лимоном» — вопрос и без знака вопроса */
    if(!q&&is('ask_li')&&!/\d/.test(flat)) return {text:raw.replace(/[.!…\s]+$/,'')+'?'};
    return null;
    /* за какой день столько калорий: три самых больших слагаемых */
    function whyDay(date){
      var by={}, list=[], now=date===A.date(0); A.items(date).forEach(function(x){ if(!by[x.fid]) list.push(by[x.fid]={name:A.name(x),g:0,k:0}); by[x.fid].g+=x.g||0; by[x.fid].k+=A.kcal([x]) });
      if(!list.length) return now?say(Y.why_today_none):{html:A.day(date,true)};
      var all=list.reduce(function(s,x){ return s+x.k },0);
      list.sort(function(a,b){ return b.k-a.k });
      return {html:A.p(A.esc(fill(now?Y.why_today:Y.why_day,{k:Math.round(all),when:cap(A.when(date))})))+lines(list.slice(0,3).map(function(x){ return x.name+' '+A.fmt(x.g)+' г — '+Math.round(x.k)+' ккал' }))+'<p class="mlHint">'+A.esc(Y.kept)+'</p>'};
    }
    /* «ем мало овощей», «в огурцах одна вода», «закончилось молоко» — разговор о еде, а не съеденное: в дневник ничего (карта ситуаций 198) */
    function remarkOf(raw){
      var num=/\d/.test(t), x, kept=function(text,hint){ return A.model?null:say(text||Y.kept,hint==null?Y.remark_hint:hint) };
      function fact(){ if(!A.model&&A.habitAsk&&A.habitAsk(raw)&&A.knows(raw)) return null;   // «ем мало овощей, как добавить» — ответ в базе, а не норма овощей в день
        var ref=!num&&is('amount')&&T.about.filter(function(z){ return rx(z[0]).test(flat) })[0]; return ref?{text:ref[1]}:q?null:kept() }
      if(is('few')&&!num) return fact();
      if(is('ate')){
        /* «молоко закончилось, выпил чай» — чай; «люблю кофе, выпил две чашки» — кофе, две чашки */
        var c=/^([^,.;!]+)[,.;!]+\s*(.+)$/.exec(t), said=c&&c[1].trim(); if(!c||/\d/.test(said)||is('ate',said)||!is('ate',c[2])) return null;
        x=is('love',said)||is('wish',said);
        if((x&&A.food(x[1])||is('state',said)&&A.food(said)||is('habit',said))) return A.food(c[2])?{text:c[2]}:x?{text:x[1]+', '+c[2]}:null;
        return null;
      }
      if((x=is('link'))||(x=is('link2'))||(x=is('link3'))&&A.food(x[1])) return A.knows(raw)?null:{text:'как '+x[1]+' влияет на '+x[2]};
      /* «в кофе один сахар» — это добавка, а не разговор о составе */
      if(((x=is('claim'))||(x=is('claim2')))&&T.much[x[2]]&&!(x[2]==='сахар'&&rx(T.hot_drink).test(x[1]))&&A.food(x[1])) return {text:'сколько '+T.much[x[2]]+' в '+x[1]};
      if(is('habit')&&(!num||is('often'))) return fact();
      if(num) return null;
      if((x=is('wish'))&&!is('wish_not',x[1])&&A.food(x[1])){ if(A.later) A.later(x[1]); return kept(D.future.text,'') }
      if((x=is('banned'))&&!rx(T.may_ask).test(flat)&&(A.food(x[1])||is('diet_word',x[1]))){ var ban=A.avoid&&A.avoid(raw); return ban?{html:ban}:kept(Y.not_eat,Y.not_eat_hint) }
      if(!q&&!(D.ask&&rx(D.ask).test(t0))&&((x=is('love'))&&A.food(x[1])||is('state')&&A.food(flat))) return kept();   // «как понять, что овощи испортились» — вопрос
      return null;
    }
  }
  function cap(s){ s=String(s||'').trim(); return s?s.charAt(0).toUpperCase()+s.slice(1):s }

  /* ── рассказ за день ── */
  var UNIT='(?:г|гр|грам+[а-я]*|мл|мил+илитр[а-я]*|кг|кило[а-я]*|л|литр[а-я]*|шт[а-я]*|раз[а-я]*|минут[а-я]*|мин|процент[а-я]*|%|стакан[а-я]*|чаш[а-я]*|круж[а-я]*|тарел[а-я]*|лож[а-я]*|кус[а-я]*|порци[а-я]*|ломт[а-я]*|подход[а-я]*|ккал|калори[а-я]*|дня|дней|день|недел[а-я]*|месяц[а-я]*)';
  var MEALW='(завтрак|обед|ужин|перекус|полдник|ланч|бранч)', MADJ='(?:(?:мой|моем|поздн[а-я]*|ранн[а-я]*|легк[а-я]*|плотн[а-я]*|втор(?:ой|ом)|сво[а-я]*) )?';
  var MEALK={'завтрак':'am','бранч':'am','обед':'pm','ланч':'pm','ужин':'dn','перекус':'sn','полдник':'sn'};
  var NEAR='(?:(?:≈|где-то|примерно|около|приблизительно) )?', E='(?= |$)';
  var H=[
    /* k — род метки: time — своё время, meal — приём, part — часть дня, date — день */
    ['now',new RegExp('^(?:прямо )?(?:сейчас|только что|щас)'+E)],
    ['ago',new RegExp('^'+NEAR+'(?:(\\d+(?:,\\d+)?) )?(полчаса|час[а-я]*|минут[а-я]*|мин) назад'+E)],
    ['till',new RegExp('^'+NEAR+'за '+NEAR+'(?:(\\d+(?:,\\d+)?) )?(полчаса|час[а-я]*|минут[а-я]*|мин) до (?:начала )?(?:тренировк[а-я]*|зал[а-я]*|спортзал[а-я]*|пробежк[а-я]*)'+E)],
    ['rel',new RegExp('^'+NEAR+'(?:еще )?(?:через|спустя) '+NEAR+'(?:(\\d+(?:,\\d+)?) )?(полчаса|час[а-я]*|минут[а-я]*|мин)(?: после ([а-я]+))?'+E)],
    ['rel',new RegExp('^'+NEAR+'(?:(\\d+(?:,\\d+)?) )?(полчаса|час[а-я]*|минут[а-я]*|мин) спустя(?: после ([а-я]+))?'+E)],
    ['rel',new RegExp('^(?:часа|часов|минут) через (\\d+)(?: после ([а-я]+))?'+E)],
    ['train',new RegExp('^(?:сразу )?(перед|до|после) (?:тренировк[а-я]*|зал[а-я]*|спортзал[а-я]*|пробежк[а-я]*)'+E)],
    ['after',new RegExp('^(?:сразу |уже )?после (?:этого|него|нее|них)'+E)],
    ['before',new RegExp('^(?:еще )?(?:до|перед) (?:этого|этим|того|тем)'+E)],
    ['clock',new RegExp('^'+NEAR+'(?:(?:в|во|к) )?'+NEAR+'(\\d{1,2}):(\\d{2})(ʰ)?(?: (утра|дня|вечера|ночи))?'+E)],
    ['hour',new RegExp('^'+NEAR+'(?:часов |часа )?(?:(?:в|во|к) )?'+NEAR+'(\\d{1,2}|час)(?: час(?:а|ов)?)? (утра|дня|вечера|ночи)'+E)],
    ['noon',new RegExp('^'+NEAR+'(?:в|к) (полдень|полночь)'+E)],
    ['hour',new RegExp('^'+NEAR+'(?:часов |часа )?(?:в|во|к) '+NEAR+'(\\d{1,2})(?: час(?:а|ов)?)?(?! '+UNIT+'(?: |$))'+E)],
    ['hour',new RegExp('^'+NEAR+'(?:в|к) (час)у?'+E)],
    ['meal',new RegExp('^(?:на|в|во|за|к) '+MADJ+MEALW+'[а-я]{0,3}'+E)],
    ['verb',new RegExp('^(позавтрака|завтрака|пообеда|обеда|поужина|ужина|перекуси|перекусыва|пополднича|полднича)(?:л|ла|ли|ю|ем)'+E)],
    ['part',new RegExp('^(?:рано |поздно |ближе к |под |к )?(утром|с самого утра|с утра|утра|днем|вечером|вечеру|вечер|ночью|на ночь|перед сном)'+E)],
    ['date',new RegExp('^(вчера|позавчера|сегодня|\\d+ (?:дня|дней|день) назад|(?:в|во) (?:(?:прошл|эт)[а-я]* )?(?:воскресенье|понедельник|вторник|сред[уы]|четверг|пятницу|субботу))'+E)]
  ];
  var VERBK=[[/завтрака/,'am'],[/обеда/,'pm'],[/ужина/,'dn'],[/./,'sn']];
  var PARTK=[[/утр/,'am'],[/днем/,'pm'],[/вечер|сном|на ночь/,'dn'],[/ночью/,'night']];
  var BARE=new RegExp('^'+MADJ+MEALW+E);
  function kindOf(list,w){ return list.filter(function(x){ return x[0].test(w) })[0][1] }
  function dur(n,unit){ var v=n==null?1:parseFloat(String(n).replace(',','.')); return /^полчаса/.test(unit)?30:Math.round(v*(/^мин/.test(unit)?1:60)) }
  /* метка в начале строки; first — здесь начинается часть фразы */
  function headAt(s,first){
    var m;
    if(first&&(m=BARE.exec(s))&&!/^(?:завтрак|обед|ужин) (?:туриста|чемпион)/.test(s)) return {n:m[0].split(' ').length,meal:MEALK[m[1]]};
    for(var i=0;i<H.length;i++){
      m=H[i][1].exec(s); if(!m) continue;
      var k=H[i][0], h={n:m[0].trim().split(' ').length,near:/≈|где-то|примерно|около|приблизительно|часов в|часа в/.test(m[0])};
      if(k==='now') h.now=true;
      else if(k==='ago'){ h.ago=dur(m[1],m[2]); h.near=true }
      else if(k==='rel'){ if(/^\d+$/.test(m[1]||'')&&!/полчаса|час|мин/.test(m[2]||'')){ h.rel=dur(m[1],/^минут/.test(m[0])?'мин':'час'); h.of=m[2]||null } else { h.rel=dur(m[1],m[2]); h.of=m[3]||null } h.near=true }
      else if(k==='till'){ h.rel=dur(m[1],m[2]); h.train='before'; h.near=true }
      else if(k==='train') h.train=m[1]==='после'?'after':'before';
      else if(k==='after') h.after=true;
      else if(k==='before') h.before=true;
      else if(k==='clock'){ if(+m[1]>23||+m[2]>59) continue; h.h=+m[1]; h.m=+m[2]; h.day=m[4]||null; h.amb=!!m[3]&&!m[4]&&h.h>=1&&h.h<=12; h.digits=!m[3]&&!m[4]&&h.h>=1&&h.h<=11 }
      else if(k==='noon'){ h.h=m[1]==='полдень'?12:0; h.m=0 }
      else if(k==='hour'){ h.h=m[1]==='час'?1:+m[1]; h.m=0; h.day=m[2]||null; if(h.h>23) continue; h.amb=!h.day&&h.h>=1&&h.h<=12 }
      else if(k==='meal') h.meal=MEALK[m[1]];
      else if(k==='verb') h.meal=kindOf(VERBK,m[1]);
      else if(k==='part') h.part=kindOf(PARTK,m[1]);
      else if(k==='date') h.date=m[1];
      if(h.day){ h.h=h.day==='утра'?(h.h===12?0:h.h):h.day==='дня'?(h.h<8?h.h+12:h.h):h.day==='вечера'?(h.h<12?h.h+12:h.h):(h.h===12?0:h.h>=8?h.h+12:h.h) }
      return h;
    }
    return null;
  }
  var SEP=/^(?:[,.;:!?\n—–-]+|и|а|но|плюс|потом|затем|дальше|еще|следом|позже)$/, HARD=/^(?:[,.;:!?\n—–-]+|а|но|потом|затем|дальше|следом|позже)$/;
  var FILLER=/^(?:≈|⊙|был|была|было|были|я|мне|мы|у|меня|уже|это|вот|ну|там|тоже|также|так|значит|запиши|записал[аи]?|сегодня|только|просто|взял[аи]?|купил[аи]?|где-то|примерно|около|сначала|часов|часа|вроде|кажется|наверное)$/;
  function timeHead(h){ return h.now||h.ago!=null||h.rel!=null||h.train||h.after||h.before||h.h!=null }
  function sameMeal(a,b){ var x=a.meal||a.part, y=b.meal||b.part; return x===y||a.part&&b.meal==='sn'||b.part&&a.meal==='sn' }
  function canMerge(a,b){
    if(timeHead(a)&&timeHead(b)) return !!a.now&&b.h!=null||!!b.now&&a.h!=null||!!a.before&&(b.h!=null||b.rel!=null)||!!b.before&&(a.h!=null||a.rel!=null)||a.rel!=null&&!!b.train||b.rel!=null&&!!a.train;
    if((a.meal||a.part)&&(b.meal||b.part)) return sameMeal(a,b);
    return !(a.date&&b.date);
  }
  function mergeHead(a,b){ var o={}; [a,b].forEach(function(x){ Object.keys(x).forEach(function(k){ if(x[k]!=null&&x[k]!==false&&k!=='n') o[k]=x[k] }) }); if(a.h!=null||b.h!=null){ var c=b.h!=null?b:a; o.amb=c.amb; o.now=false } return o }
  function words(list){ return list.some(function(x){ return x.w&&/[а-яa-z]{2,}/.test(x.w)&&!FILLER.test(x.w)&&!SEP.test(x.w) }) }
  function textOf(list){
    return list.map(function(x){ return x.w }).join(' ').replace(/\u0001/g,',').replace(/\u0002/g,':').replace(/\s+([,.;:!?])/g,'$1').replace(/^[\s,.;:!?—–-]+|[\s,;:—–-]+$/g,'')
      .replace(/^(?:(?:и|а|но|плюс|потом|затем|дальше|еще|следом|позже)[\s,]+)+/,'').replace(/(?:[\s,]+(?:и|а|но|потом|затем|еще))+$/,'').trim();
  }
  /* «бутерброд с сыром» приходит сюда как «хлеб ≈ 50 г, сыр ≈ 25 г»: запятая внутри одного блюда, час относится ко всему */
  function oneDish(w,i){ for(var j=i+1;j<w.length&&!SEP.test(w[j]);j++) if(w[j]==='≈') return w[i-2]==='г'||w[i-1]==='г'||w[i-3]==='≈'||w[i-2]==='≈'; return false }
  /* «кофе в 8, 11 и 15»: голые числа следом за часом — тоже часы, а не граммы и не штуки. Одно малое через запятую («кофе в 8, 2») — число порций */
  var ROWFOOD=/^(?:(?:вы|по)?пил[аи]?|(?:съ|по)?ел[аи]?|был[аои]?|⊙|кофе|чай|какао|вод[ау]|кефир|сок|суп|борщ|рис|йогурт|творог|салат|банан)$/;
  function rowHour(w,i,out){
    var num=/^(\d{1,2})(?:\u0002(\d{2}))?$/, k=out.length-1, m=num.exec(w[i]), and=false, j, more=0;
    if(!m||+m[1]>23||+(m[2]||0)>59) return null;
    for(;k>=0&&out[k].sep&&/^(?:,|и)$/.test(out[k].w);k--) if(out[k].w==='и') and=true;
    if(k<0||k===out.length-1||!out[k].h||out[k].h.h==null) return null;
    /* «…и 15 с молоком», «…и 16 по 250 мл»; «в 8, 12 и 17 кофе», «в 8 и 12 пил чай» — числа растут, а «12 кофе» так не говорят */
    var nx=w[i+1]; if(nx&&!SEP.test(nx)&&!(and&&(/^(?:с|со|без)$/.test(nx)||nx==='по'&&/^\d/.test(w[i+2]||'')||+m[1]>out[k].h.h&&ROWFOOD.test(nx)))) return null;
    for(j=i+1;j<w.length&&(/^(?:,|и)$/.test(w[j])||num.test(w[j])&&(!w[j+1]||SEP.test(w[j+1])));j++) if(num.test(w[j])) more++;
    if(!and&&!more&&!m[2]&&+m[1]<5&&!out[k].h.row) return null;
    var v=+m[1]; return {n:1,h:v,m:+(m[2]||0),amb:v>=1&&v<=12&&!m[2],digits:!!m[2]&&v>=1&&v<=11,near:false,row:true};
  }
  function scan(t){
    var s=' '+nrm(t)+' ';
    s=s.replace(/(\d),(\d)/g,'$1\u0001$2').replace(/(\d{1,2}):(\d{2})(?!\d)/g,'$1\u0002$2').replace(/(\d)\.(\d)/g,'$1\u0001$2').replace(/([,.;:!?\n…]|\s[—–-]\s)/g,' $1 ').replace(/\s+/g,' ').trim();
    var w=s.split(' '), out=[], first=true;
    for(var i=0;i<w.length;){
      if(SEP.test(w[i])){ out.push({w:w[i],sep:true,hard:HARD.test(w[i])&&!(w[i]===','&&oneDish(w,i))}); first=true; i++; continue }
      var h=headAt(w.slice(i,i+9).join(' ').replace(/\u0001/g,',').replace(/\u0002/g,':'),first);
      if(!h) h=rowHour(w,i,out);
      if(h){ out.push({h:h,src:w.slice(i,i+h.n).join(' ')}); i+=h.n; first=false; continue }
      if(!FILLER.test(w[i])) first=false;
      out.push({w:w[i]}); i++;
    }
    return out;
  }
  /* соседние метки одного места: «утром в 10 был…», «в 18:30 ужин:», «ужин был в 21:00,» — вместе; «утром, в обед и вечером» — по отдельности */
  function groups(it){
    var out=[], buf=[];
    it.forEach(function(x){
      var last=out[out.length-1];
      if(x.h&&last&&last.h&&!words(buf)){
        var punct=buf.some(function(b){ return b.sep }), and=buf.some(function(b){ return b.w==='и'||/^[.;!?]$/.test(b.w||'')||b.w==='а'||b.w==='потом' });
        if(canMerge(last.h,x.h)&&!and&&!(punct&&(last.tail||last.row))){ last.h=mergeHead(last.h,x.h); buf=[]; return }
      }
      if(x.h){
        var prev=[]; for(var i=buf.length-1;i>=0&&!buf[i].hard;i--) prev.unshift(buf[i]);
        buf.forEach(function(b){ out.push(b) }); buf=[];
        /* «кофе в 8 и в 11, в обед борщ»: 11 — тоже про кофе, и «в обед» к нему не относится */
        out.push({h:x.h,src:x.src,tail:words(prev),row:!!last&&!!last.h&&!words(prev)&&(last.tail||last.row)}); return;
      }
      buf.push(x);
    });
    buf.forEach(function(b){ out.push(b) });
    return out;
  }
  /* «200 г», «стакан», «полпачки», «половина» — сколько, а не новая еда */
  var HOWMUCH='(?:(?:(?:\\d+(?:,\\d+)?|пол|половин[а-я]*|полтор[а-я]*)[ -]?)?(?:'+UNIT+'|(?:пач|бан(?:к|оч)|бутыл|горст|щепот|дол(?:ек|ьк))[а-я]*)|половин[а-я]*|полтор[а-я]*)';
  function amountOnly(list){ var t=textOf(list); return rx('^(?:с|со|без|из|на|по)\\s').test(t)||rx('^'+HOWMUCH+'$').test(t) }
  /* «вчера рис 90 грамм, а сегодня 80», «кофе в 9, в 11 ещё один» — второе число о той же еде, что названа рядом */
  function repeated(items){
    var out=[], part=[], prev=null, one=new RegExp('^'+UNIT+'$');
    function close(){
      var said=part.filter(function(x){ return !x.h&&!FILLER.test(x.w) }), nums=said.filter(function(x){ return /^\d/.test(x.w) }), units=said.filter(function(x){ return one.test(x.w) }),
        food=said.filter(function(x){ return nums.indexOf(x)<0&&units.indexOf(x)<0 }).map(function(x){ return x.w }), n=nums[0], u=(units[0]||{}).w;
      if(!said.length) return;
      /* «каша 200 и банан, вечером 150» — вес банана не назван, к чему 150, неясно */
      if(nums.length===1&&!food.length&&units.length<2&&!/^(?:мин|раз|дн|ден|недел|месяц|проц|%|подход|ккал|калор)/.test(u||'')&&prev&&(prev.n||units.length||parseFloat(n.w)<=12)&&part.some(function(x){ return x.h&&x.h.ago==null })){
        n.w=u||prev.u?prev.food.join(' ')+' '+n.w+' '+(u||prev.u):n.w+' '+prev.food.join(' ');
        if(u) units[0].w=''; part.forEach(function(x){ if(/^(?:тоже|также)$/.test(x.w)) x.w='' });
        return;
      }
      prev=nums.length<2&&units.length<2&&food.length&&food.length<4?{food:food,u:u||null,n:nums.length}:null;
    }
    items.forEach(function(x){ x=x.h||x.sep?x:{w:x.w}; out.push(x); if(x.sep&&!(x.w==='еще'&&part.length&&part.every(function(y){ return y.h }))){ close(); part=[] } else if(!x.sep) part.push(x) }); close();
    return out.filter(function(x){ return x.h||x.w });
  }
  function split(items){
    var g=groups(repeated(items)), heads=g.filter(function(x){ return x.h }), segs=[], cur=null, buf=[], startHead=false, i;
    if(!heads.length) return [];
    /* «в час мандарины, в 01:10 капучино»: диктовка пишет «час десять» как 01:10 — тот же час, что и рядом */
    heads.forEach(function(x){ if(x.h.digits) x.h.near=heads.some(function(y){ return y.h.amb&&y.h.h===x.h.h }) });
    for(i=0;i<g.length;i++){ if(g[i].h){ startHead=true; break } if(!g[i].sep&&!FILLER.test(g[i].w)) break }
    var endHead=!words(g.slice(g.lastIndexOf(heads[heads.length-1])+1));
    /* «груша после тренировки 200 г», «съел грушу через час, 200 г» — вес после слов о времени остаётся при еде (24.12.2026) */
    function weighed(list){
      var q=i+1, a=[]; if(/\d/.test(textOf(list))) return list;
      if(g[q]&&/^[,\u0001]$/.test(g[q].w||'')) q++;
      while(q<g.length&&!g[q].h&&!g[q].sep) a.push(g[q++]);
      if(!rx('^(?:\\d+(?:,\\d+)?|'+HOWMUCH+')$').test(textOf(a))) return list;
      i=q-1; return list.concat(a);
    }
    function flush(){ if(cur){ cur.items=cur.items.concat(buf) } else if(words(buf)){ var last=segs[segs.length-1]; if(last&&last.tail&&last.items) last.items=last.items.concat(buf); else segs.push({h:{},items:buf,plain:true}) } buf=[] }
    for(i=0;i<g.length;i++){
      var x=g[i];
      if(!x.h){ buf.push(x); continue }
      var next=[], rest=[], j; for(j=i+1;j<g.length&&!g[j].h&&!g[j].sep;j++) next.push(g[j]);
      for(j=i+1;j<g.length&&!g[j].h;j++) rest.push(g[j]);
      var colon=g[i+1]&&/^[:—–-]$/.test(g[i+1].w||''), hasA=words(next), hasB=x.tail, role;
      /* несколько приёмов подряд без еды между ними: «три стакана воды: утром, в обед и вечером», «утром и вечером кофе» */
      var list=[x]; for(j=i+1;j<g.length;j++){ if(g[j].h){ if((x.h.meal||x.h.part||x.h.h!=null)&&(g[j].h.meal||g[j].h.part||g[j].h.h!=null)) list.push(g[j]); else break } else if(!g[j].sep||/^[.;!?]$/.test(g[j].w)) break }
      var end=g.indexOf(list[list.length-1]), after=[]; for(j=end+1;j<g.length&&!g[j].h&&!g[j].hard;j++) after.push(g[j]);
      /* еда есть и до меток, и после: последняя метка — про то, что после неё («борщ в 14:00, на ужин творог») */
      var add=list.length>1&&words(buf)&&/^(?:(?:с|со|без)\s|по \d)/.test(textOf(after))?after:[];                    // «кофе в 8, 11 и 15 с молоком» — с молоком все три
      if(list.length>1&&words(buf)&&words(after)&&!add.length){ list.pop(); end=g.indexOf(list[list.length-1]); after=[] }
      /* «обедал в час, в 01:40 кофе»: приём со своим временем назван сам по себе, кофе — только к следующему времени */
      if(list.length>1&&!words(buf)&&x.h.meal&&x.h.h!=null&&g.slice(i+1,g.indexOf(list[1])).some(function(y){ return y.hard })) continue;
      if(list.length>1){
        var lastSep=-1; buf.forEach(function(b,q){ if(b.hard&&!/^[:—–-]$/.test(b.w)&&words(buf.slice(q+1))) lastSep=q });
        var mine=words(buf)?buf.slice(lastSep+1):after;
        if(words(mine)){
          /* «вчера кофе в 8 и в 11», «вечером чай в 8 и в 9»: день и часть дня, названные до еды, — у каждого часа */
          var over=cur&&!words(cur.items)&&!words(buf.slice(0,mine!==after?lastSep+1:buf.length))?cur.h:null;
          var whole=mine!==after&&/^[:—–-]$/.test(buf[buf.length-1].w||'');                                       // «600 мл воды: утром и вечером» — это на всё
          if(mine!==after){ buf=buf.slice(0,lastSep+1); flush(); cur=null } else { flush(); i=j-1; cur=null }
          var part=share(textOf(mine===after?mine:mine.concat(add)),list.length,whole);
          if(part) list.forEach(function(y,q){ var h=over&&canMerge(over,y.h)?mergeHead(over,y.h):y.h; if(q&&h!==y.h) h.date=y.h.date; segs.push({h:h,text:part,tail:true,each:true}) });
          if(!part) return [];
          if(mine!==after) i=add.length?j-1:end;
          continue;
        }
      }
      /* «…, а до этого в 12» — и на этом всё: еда к этому времени не названа */
      if(x.h.before&&!hasA&&!hasB&&!words(rest)) continue;
      if(colon) role='front';
      else if(hasB&&hasA) role=amountOnly(next)?'tail':startHead||!endHead?'front':'tail';
      else if(hasA) role='front';
      else if(hasB) role='tail';
      else role=words(rest)?'front':'tail';
      if(role==='front'){ flush(); cur={h:x.h,items:[],mark:!!g[i+1]&&/^[,:—–-]$/.test(g[i+1].w||'')}; segs.push(cur); continue }
      /* время после еды: «кофе в 9, суп в 13:00». Внутри приёма — уточняет его («в обед борщ в 14:00») или одно последнее блюдо */
      var cut=-1; buf.forEach(function(b,q){ if(b.hard&&words(buf.slice(q+1))) cut=q });
      if(cur){
        if(cut<0&&!words(cur.items)){ if(canMerge(cur.h,x.h)) cur.h=mergeHead(cur.h,x.h); cur.items=cur.items.concat(buf); buf=[]; continue }
        var tail=buf.slice(cut+1); buf=buf.slice(0,cut+1); flush();
        if(words(tail)) segs.push({h:x.h,items:weighed(tail),tail:true,inside:cur.h}); else if(canMerge(cur.h,x.h)) cur.h=mergeHead(cur.h,x.h);
        cur=null; continue;
      }
      if(words(buf)) segs.push({h:x.h,items:weighed(buf),tail:true}); buf=[];
    }
    flush();
    return segs.filter(function(q){ q.text=(q.text!=null?q.text:textOf(q.items)).replace(/^([а-я].*[а-я])\s+пил[аи]?$/,'$1'); return /[а-яa-z]{2,}/.test(q.text) });      // «воду пил в 9 и в 12» — вода
  }
  /* «три стакана воды: утром, в обед и вечером» — по одному; «кофе утром и вечером» — по чашке; «съел два яблока: в 9 и в 12» — по яблоку;
     «кофе два раза: в 8 и в 11» — по чашке; «два йогурта по 150 г» — по одному в 150 г; «200 г творога в 8 и в 11» — вес одной порции,
     каждый раз по 200 г, как и «творог 200 г в 8 и в 11». Поровну не делится или разов не столько — null */
  var LEADV='(?:(?:[⊙≈]|(?:вы|по)?пил[аи]?|(?:съ|по)?ел[аи]?|был[аои]?|сегодня|вчера|я|еще)\\s+)*';
  function share(text,n,whole){
    var t=text.replace(/^по\s+/,''), m;
    if(t!==text) return t;
    t=t.replace(/^(?:я )?(?:вы|по)?пил[аи]? (?=[а-я\d])/,'');                                       // «пил кофе» — кофе
    if(m=/^(.+?)\s+(?:(\d+)\s+раза?|(дважды)|трижды)$/.exec(t)) return (+m[2]||(m[3]?2:3))===n?m[1]:null;
    if(m=new RegExp('^'+LEADV+'(\\d+)\\s+раза?\\s+(?=[а-я⊙])').exec(t)) return +m[1]===n?share(t.slice(m[0].length),n,whole):null;
    /* «литр воды: утром и вечером» — литр на весь день: по 500 мл */
    if(whole&&(m=new RegExp('^('+LEADV+')(?:(\\d+(?:[.,]\\d+)?|полтора) )?(л|литр[а-я]*|кг|кило(?:грамм[а-я]*)?) (?=[а-я])').exec(t)))
      return m[1]+Math.round((m[2]==='полтора'?1.5:m[2]?+m[2].replace(',','.'):1)*1000/n)+(/^л/.test(m[3])?' мл ':' г ')+t.slice(m[0].length);
    if(/[,]|\sи\s/.test(t)) return t;
    m=new RegExp('^('+LEADV+')(\\d+)(\\s+(?=[а-я]).*)$').exec(t)||/^([а-я][а-я ]*\s)(\d+)( шт(?:\s.*)?)$/.exec(t);
    if(!m||+m[2]===1||!whole&&/^ (?:г|гр|грамм[а-я]*|мл|миллилитр[а-я]*) /.test(m[3])) return t;
    return +m[2]%n===0?m[1]+(+m[2]/n)+m[3]:null;
  }
  /* «съел три яйца: два в 8 и одно в 11» — три на всё, а не ещё три; не сошлось — берём сказанное первым */
  function totals(t){
    var m=new RegExp('^(\\s*'+LEADV+')(\\d+)\\s+([а-я][а-я ]*?)\\s*(?::|,|\\s[—–-]\\s)\\s*(\\d+\\s+[^:]*?)\\s*$').exec(t), sum=0; if(!m) return t;
    var list=m[4].split(/\s*,\s*(?:(?:и|а|еще|потом)\s+)*|\s+(?:и|а)\s+(?:еще\s+)?/), part=/^(\d+)\s+((?:в|во|около|на|за|перед|после|утром|днем|вечером|ночью)(?:\s.*)?)$/;
    var out=list.map(function(x){ var q=part.exec(x); if(q) sum+=+q[1]; return q?q[1]+' '+m[3]+' '+q[2]:null });
    return list.length<2||out.indexOf(null)>=0?t:sum===+m[2]?m[1]+out.join(', '):m[1]+m[2]+' '+m[3]+' '+part.exec(list[0])[2];
  }
  /* час без «утра/вечера»: люди рассказывают по порядку, поэтому части не должны идти назад во времени; ещё не наступившее — последним */
  var WIN={am:[4,12],pm:[10,17],dn:[16,24]};
  function byMeal(h,k){ var w=WIN[k]; if(!w) return null; var a=h%12, b=a+12, x=a>=w[0]&&a<w[1], y=b>=w[0]&&b<w[1]; return x&&!y?a:y&&!x?b:x?a:null }
  function resolve(segs,ctx){
    var list=segs.filter(function(s){ return s.h.h!=null });
    list.forEach(function(s){
      s.c=[s.h.h*60+s.h.m];
      if(!s.h.amb&&!s.h.near) return;
      var k=s.h.meal&&s.h.meal!=='sn'?s.h.meal:s.h.part||s.inside&&(s.inside.meal||s.inside.part), v=byMeal(s.h.h,k);
      s.c=v!=null?[v*60+s.h.m]:[s.h.h%12*60+s.h.m,s.h.h%12*60+720+s.h.m];
      s.fixed=v!=null;
      /* «в восемь овсянка, в обед борщ» — восемь утра: обед назван после. Ещё не наступившим бывает только последнее */
      var later=segs.slice(segs.indexOf(s)+1); s.last=!later.length;
      s.lunch=later.some(function(y){ return y.h.meal==='pm'&&y.h.h==null&&!y.h.date });
    });
    var best=null;
    (function go(i,pick,cost,prev){
      if(best&&cost>=best.cost) return;
      if(i===list.length){ best={cost:cost,pick:pick}; return }
      list[i].c.slice().reverse().forEach(function(m){
        var s=list[i], c=cost+(s.shift<0?m:1440-m)/1440;      // сегодня — ближайшее прошедшее, за прошлый день — как сказано: «вчера в 8 кофе» — утро
        var free=s.fixed||s.h.day&&i>0||s.h.part&&i>0;      // «…, а утром в 10 кофе» — человек сам назвал, что это раньше
        /* «а до этого в девять» — раньше предыдущего */
        if(s.h.before){ if(prev!=null&&m>prev) c+=1000 }
        else if(prev!=null&&m<prev&&!free) c+=1000;
        if(!s.shift&&ctx.now!=null&&m>ctx.now+(s.last&&segs.length>1?30:0)&&s.c.length>1) c+=500;
        if(s.lunch&&m>1020&&s.c.length>1) c+=400;
        if(m<300&&s.c.length>1) c+=200;
        go(i+1,pick.concat(m),c,s.h.before&&prev!=null?Math.max(prev,m):m);
      });
    })(0,[],0,ctx.wake!=null?ctx.wake:null);
    list.forEach(function(s,i){ s.min=best.pick[i] });
  }
  /* t — фраза после подготовки речи. ctx: now — минуты сейчас (null — открыт другой день), last — время последней записи,
     wake — во сколько встал, date(слова) — сдвиг дня, train — {a,b} начало и конец тренировки, meal(k) — время приёма в дневнике.
     Ответ: части по порядку {text,t,approx,meal,part,shift,now,note} или null — разбирать как раньше */
  function story(t,ctx){
    ctx=ctx||{}; if(rx(data().story_not).test(nrm(t))) return null;
    /* запятая после частей блюда («сыр ≈ 25 г, в 8») — не слова человека: час остаётся при блюде */
    t=t.replace(/(≈ \d+(?:,\d+)? (?:г|мл|шт)),(?=:? *(?:(?:в|во|около|к) \d{1,2}(?::\d{2})?(?: (?:утра|дня|вечера|ночи))?|утром|днем|днём|вечером|ночью) *(?:[,.;]|и |$))/g,'$1');
    var whole=totals(nrm(t)), segs=split(scan(whole!==nrm(t)?whole:t)); if(!segs.length) return null;
    var smart=segs.some(function(s){ return s.h.rel!=null||s.h.after||s.h.before||s.h.train||s.each });
    var named=segs.filter(function(s){ return !s.plain });
    /* «завтракал в восемь: яйцо», «в 8, яйцо» — часть одна, но час отделён от еды: это не восемь яиц */
    var alone=segs.length===1&&segs[0].mark&&segs[0].h.h!=null&&!amountOnly(segs[0].items);
    if(segs.length<2&&!smart&&!alone||!named.length) return null;
    if(segs.length>1&&named.length<2&&!smart&&!/(^|[\s,])а\s/.test(' '+nrm(t))) return null;
    var shift=0;
    segs.forEach(function(s){ if(s.h.date){ shift=/^сегодня/.test(s.h.date)?0:(ctx.date?ctx.date(s.h.date)||0:0) } s.shift=s.h.part==='night'&&!s.h.date&&ctx.now!=null&&ctx.now>=300?shift-1:shift });
    resolve(segs,ctx);
    var prev=null, prevShift=0;
    return same(segs.map(function(s){
      var h=s.h, o={text:s.text,t:null,approx:!!h.near,meal:h.meal||null,part:false,shift:s.shift,now:!!(s.plain||h.now),note:null}, m=s.min!=null?s.min:null;
      if(!o.meal&&h.part&&h.part!=='night'){ o.meal=h.part; o.part=true }
      if(h.part==='night'){ o.meal=o.meal||'sn'; o.part=true; if(m==null&&s.shift<0){ m=1380; o.approx=true } }
      if(h.ago!=null&&ctx.now!=null){ m=ctx.now-h.ago; o.approx=true; if(m<0){ m+=1440; o.shift-=1 } }
      if(h.before&&m==null){ var bf=prev!=null?prev:ctx.last!=null?ctx.last:ctx.now; if(bf!=null){ m=Math.max(0,bf-(h.rel!=null?h.rel:30)); if(prev!=null) o.shift=prevShift; o.approx=true } }
      else if(h.rel!=null||h.after||h.train){
        var of=h.of||'', base=null, tr=ctx.train||null;
        if(h.train||/^(?:тренировк|зал|спортзал|пробежк)/.test(of)){
          if(tr) base=h.train==='before'?tr.a:tr.b;
          o.approx=true;
          if(base==null) o.note=h.train==='before'?(h.rel!=null?spell(h.rel).replace('через','за')+' до тренировки':'перед тренировкой'):(h.rel!=null?spell(h.rel)+' ':'')+'после тренировки';
          if(base==null&&h.rel!=null&&h.train!=='before') o.miss='train';
        } else if(/^(?:завтрак|обед|ужин)/.test(of)&&ctx.meal) base=ctx.meal(MEALK[/^(завтрак|обед|ужин)/.exec(of)[1]]);
        else { base=prev!=null?prev:ctx.last!=null?ctx.last:null; if(prev!=null) o.shift=prevShift; o.approx=true }
        if(base!=null){ m=h.train==='before'?base-(h.rel!=null?h.rel:30):base+(h.rel||0); if(m>=1440){ m-=1440; o.shift+=1 } if(m<0) m=0 }
      }
      if(m!=null){ o.t=hm(m); prev=m; prevShift=o.shift } else if(o.now&&ctx.now!=null){ prev=ctx.now; prevShift=0 } else if(o.meal&&ctx.meal){ var q=ctx.meal(o.meal); if(q!=null){ prev=q; prevShift=o.shift } }
      return o;
    }));
  }
  /* «позавчера перед сном стакан воды, вчера тоже стакан» — стакан того же, что назван рядом */
  var CUP='(стакан|чашк|кружк|бокал|бутылк|банк|бутылочк|чашечк|стаканчик|тарелк|миск|пиал|порци)[а-я]*';
  function same(list){
    list.forEach(function(o,i){
      var m=i&&rx('^(?:(?:и|я|тоже|также|еще|опять|снова|так(?:ой|ую|ая) же|один|одну|одна|\\d+) )*'+CUP+'$').exec(nrm(o.text).trim()); if(!m) return;
      for(var j=i-1;j>=0;j--){ var f=rx('(?:^|\\s)'+m[1]+'[а-я]* (?!(?:с|со|и|в|на) )([а-я].*)$').exec(nrm(list[j].text).trim()); if(f){ o.text+=' '+f[1]; return } }
    });
    return list;
  }
  function spell(n){ return n===30?'через полчаса':n===60?'через час':n===90?'через полтора часа':n%60===0?'через '+n/60+(n/60<5?' часа':' часов'):'через '+n+' минут' }

  /* поправка прежней записи и новая еда в одной фразе: {fix, rest} */
  function mix(t){
    var M=data()&&data().mix; if(!M) return null;
    var s=nrm(t).trim().replace(/[.!…]+$/,''), m, r;
    if(m=new RegExp('^('+M.fix+')'+M.join+'(.+)$').exec(s)) r={fix:m[1],rest:m[2]};
    else if(m=new RegExp('^(.+?)'+M.join+'('+M.fix+')$').exec(s)) r={fix:m[2],rest:m[1]};
    /* «гречки было 150, и ещё котлета»: без «не» — поправка только того, что записано только что (soft) */
    if(!r&&(m=new RegExp('^('+M.soft+')'+M.join+'(.+)$').exec(s))) r={fix:m[1],rest:m[2],soft:true};
    if(!r||/[?]/.test(s)||new RegExp(M.fix).test(r.rest)||r.soft&&new RegExp(M.soft).test(r.rest)) return null;
    r.what=(new RegExp(M.what).exec(r.fix)||[])[1]||''; r.fix=r.fix.replace(/^(?:а|и|но) /,'');
    return r.what?r:null;
  }

  /* «суп без мяса», «капучино без сахара», «хлеб без глютена»: {rules, text — фраза без этих слов, plain — искать блюдо по ней}; null — такого не сказано (карта ситуаций 225) */
  function lacks(t){
    var W=(data()||{}).without, N=(data()||{}).not_so||{}, out={rules:[],words:[],nots:[],text:'',plain:false}; if(!W||!/(?:^|\s)(?:без|не)\s/.test(t)) return null;
    out.text=(' '+t+' ').replace(/(\s)без ((?:[а-я-]+(?:ого|его|ой|ей|ых|их) )?)([а-я]{3,})(?=\s)/g,function(x,a,adj,w){
      var r=W.rules.filter(function(r){ return rx(r.said).test(w) })[0]; if(!r) return x;
      if(r.only&&!rx(r.only).test(' '+t)){ out.plain=true; return a }   // «гречка без глютена»: в гречке его и не бывает
      out.rules.push(r); out.words.push(adj+w); if(!r.plain) return x; out.plain=true; return a });
    if(N.adj) out.text=out.text.replace(rx('(\\s)не ('+N.adj+')(?=\\s)','g'),function(x,a,w){ if(rx(N.skip).test(w)&&!rx(N.state).test(w)) return x; out.rules.push({not:notName(/^сыр/.test(w)?'сырая':w)+(/^сыр/.test(w)?'|'+notName('свежая'):'')}); out.nots.push(w); out.plain=true; return a });
    out.text=out.text.replace(/\s+/g,' ').trim();
    if(!out.rules.length){ if(!out.plain) return null; out.bare=out.text; return out }
    if(rx(W.drink).test(' '+t)&&!out.nots.length) out.plain=false;
    out.bare=out.text.replace(/(?:^|\s)без (?:[а-я-]+(?:ого|его|ой|ей|ых|их) )?[а-я]{3,}/g,' ').replace(/\s+/g,' ').trim();
    return out;
  }
  /* «белый» — как это слово бывает в названиях: «Хлеб белый», «Хлеб белого помола» */
  function notName(w){ return '(?:^|[^а-я])(?:об|под)?'+w.replace(/(?:ый|ий|ой|ая|яя|ое|ее|ые|ие|ь(?:я|е|и|ю|его|ей))$/,'')+'(?:н?н?(?:ый|ий|ой|ая|яя|ое|ее|ые|ие|ого|его|ых|их|ь(?:я|е|и|ю|его|ей)))(?![а-я])' }
  /* «чай с сахаром 200 мл» и «с мёдом» → «чай с мёдом 200 мл»; «каша 200 г» и «на молоке» → «каша на молоке 200 г». old — что именно заменить, если названо.
     {text} — сказанное заново, {add} — хвоста не было, это добавка; null — не о составе («нет, на ужин», «нет, с утра») */
  function retail(said,old,what,food){
    var N=data().not_so, s=' '+nrm(said).replace(/\s+/g,' ').trim()+' ', on=/^на /.test(what), w=what.replace(/^(?:со?|на) /,''), last=w.split(' ').pop(), re, m, hit=null;
    if(on){
      var base=rx('^(?:'+N.on+')$').test(last); if(!base&&!rx(N.milk).test(last)) return null;
      re=rx(' на ((?:[а-я]+(?:ом|ем|ой|ей) )?('+N.on+'))(?=[ ,.;!])','g'); while((m=re.exec(s))) hit=m;
      if(!base) w+=' '+(hit?hit[2]:'молоке');
      if(hit) return {text:(s.slice(0,hit.index)+' на '+w+s.slice(hit.index+hit[0].length)).trim()};
      if(/,| и /.test(s)) return null;
      return {text:/ \d/.test(s)?s.replace(/ (?=\d)/,' на '+w+' ').trim():s.trim()+' на '+w};
    }
    if(!rx(N.by).test(last)||!food(w)) return null;
    re=rx(' со? ([а-я]+(?:ом|ем|ой|ей|ью|ами|ями|ым|им)(?:(?: и|,)? (?:со? )?[а-я]+(?:ом|ем|ой|ей|ью|ами|ями|ым|им))*)(?=[ ,.;!])','g'); while((m=re.exec(s))) if(food(m[1].split(' ').pop())) hit=m;
    if(!hit) return {add:what};
    if(old){ var o=old.replace(/^со? /,''), at=hit[0].indexOf(' '+o); return at<0?{add:what}:{text:(s.slice(0,hit.index)+hit[0].slice(0,at)+' '+w+hit[0].slice(at+1+o.length)+s.slice(hit.index+hit[0].length)).trim()} }
    return {text:(s.slice(0,hit.index)+' '+what+s.slice(hit.index+hit[0].length)).trim()};
  }
  /* «мёд», «сметану», «сливки» → «мёдом», «сметаной», «сливками»; слова нет в словаре — пусто */
  function byWord(w){
    var W=data().not_so.with, st=w.replace(/[аяоеиыую]$/,'');
    return Object.keys(W).filter(function(k){ return W[k]===w||k===w||k.slice(0,st.length)===st&&/^(?:ом|ем|ой|ей|ью|ами|ями)$/.test(k.slice(st.length)) })[0]||'';
  }
  /* «не белый», «не сладкий был» и ничего больше: {adj, not — образец для названия, sweet, salty}; иначе null */
  function notKind(raw){
    var N=(data()||{}).not_so; if(!N||typeof raw!=='string'||/\d|\?/.test(raw)) return null;
    var m=rx(N.alone).exec(nrm(raw).replace(/[!.,;:…]+/g,' ').replace(/\s+/g,' ').trim()), w=m&&(m[1]||m[2]);
    return w&&!rx(N.skip).test(w)?{adj:w,not:notName(w),sweet:rx(N.sweet).test(w),salty:rx(N.salty).test(w)}:null;
  }
  /* продукт с таким названием подходит: «Суп с рубленым мясом» — не «без мяса», «Каша без сахара» — «без сахара» */
  function fits(rules,name){
    var n=nrm(name), had=n.replace(/без (?:(?:добавлен|добавления)[а-я]* )?[а-я]+(?: (?:и|или) (?:без )?[а-я]+)?|(?:^|\s)не [а-я]+/g,' ');
    return rules.every(function(r){ return !!r.but&&rx(r.but).test(n)||!(r.not&&rx(r.not).test(had))&&!(r.need&&!rx(r.need).test(n)) });
  }

  /* следующее слово после «мясо 150 г», «сыр 30 г»: 'same' — сорт того же («говядина»), 'join' — признак («овсяная», «рисовая на молоке»), null — другой продукт */
  var ADJ=/^(?!(?:чай|чая|чаю|клей)$)[а-я]{2,}(?:ый|ий|ой|ая|яя|ое|ее|ые|ие|ых|их|ого|его|ую|юю)$/;
  function refines(generic,food){
    var K=(data()||{}).refine; if(!K) return 'join';
    var g=nrm(generic), row=K.filter(function(k){ return rx(k[0]).test(g) })[0], ws=(food||[]).map(nrm); if(!ws.length) return null;
    var kin=ws.filter(function(w){ return !!row&&rx(row[1]).test(w) });
    if(kin.some(function(w){ return !ADJ.test(w) })) return 'same';
    return ADJ.test(ws[0])&&(kin.length||ws.every(function(w){ return ADJ.test(w) }))?'join':null;
  }
  /* «обезжиренный» и «творог» — об одном, «красная» и «хлеб» — о разном: спорят род прилагательного и род названия. Неясно — не спорим */
  function agree(adj,noun){
    var a=nrm(adj), w=nrm(noun).trim(), g=/(?:ая|яя|ую|юю|ья|ью)$/.test(a)?'f':/(?:ый|ий|ой)$/.test(a)?'m':/(?:ое|ее|ье)$/.test(a)?'n':'';
    if(!g||!w||/^(?:кофе|латте|эспрессо|капучино|американо|раф|какао|рагу|карри|манго|авокадо|киви|салями|брокколи|спагетти|суши|чили)$/.test(w)) return true;
    if(/ь$/.test(w)) return g!=='n';     // «печень», «картофель» — не «сливочное»
    if(/[ыи]$/.test(w)) return g==='f';  // «курицы», «гречки» — «жареная», «варёная», но не «зелёный»
    return g===(/[аяую]$/.test(w)?'f':/[оеё]$/.test(w)?'n':'m');
  }
  /* «каша» и «рисовая на молоке» → «рисовая каша на молоке» */
  function joined(generic,text){
    var ws=String(text).split(' ').filter(Boolean), i=0; while(i<ws.length&&ADJ.test(nrm(ws[i]))) i++;
    return ws.slice(0,i).concat([generic],ws.slice(i)).join(' ');
  }
  /* мясо ещё готовят («положил на сковороду», «для супа») или взвешивают — 'stove', 'weigh'; иначе ''. Тогда без «съел» оно сырое (решение Астамура 23.12.2026) */
  function cooking(raw){ var M=data()&&data().meat, t=nrm(raw); return !M||ready(raw)?'':rx(M.stove).test(t)?'stove':rx(M.weigh).test(t)?'weigh':'' }
  /* «приготовил картошку 200 г», «сварил треску» — приготовлено, значит готовое */
  function made(raw){ var M=data()&&data().meat; return !!M&&!!M.made&&rx(M.made).test(nrm(raw)) }
  /* «готовая», «готовый вес», «после готовки» */
  function ready(raw){ var M=data()&&data().meat, t=nrm(raw); return !!M&&rx(M.ready).test(t)&&!rx(M.not_ready).test(t) }
  /* «готовая», «нет, сырой», «160 это сырой», «исправь на сухую» — названо только состояние записанного: {kind: raw|dry|ready|method, how, name, n, all («всё», «обе»), many («сырые»), neut («сырое» — о мясе вообще), bare}; иначе null */
  function state(raw){
    var M=data()&&data().meat, s=' '+nrm(raw).replace(/[«»"!.,;:…—–]+|-(?= )/g,' ').replace(/\s+/g,' ').trim()+' ', out={kind:'',how:'',name:'',n:null,all:'',many:false,neut:false,bare:false,fix:false}, m, bad=false;
    if(!M||!M.states||/\?/.test(raw)||s.length>72) return null;
    out.fix=rx(M.fix).test(s);
    /* «не сырая, а готовая» — готовая; «готовая, а не сырая» — готовая */
    s=s.replace(/ (?:а )?не ([а-я]+(?: вес)?) (?:а|но) (?=[а-я])/,' ').replace(/ а не [а-я]+(?: вес)? $/,' ');
    M.negated.forEach(function(x){ s=s.replace(rx(x[0]),x[1]) }); out.all=/ (?:обе|оба) /.test(s)?'both':/ все /.test(s)?'all':''; out.many=!!out.all; s=s.replace(/ (?:обе|оба) /,' ');
    Object.keys(M.states).forEach(function(k){ var re=rx(M.states[k],'g'), h=s.match(re); if(!h) return; m=rx(M.states[k]).exec(s);
      if(out.kind&&!(out.kind===k)) bad=true; out.kind=k; if(k==='method') out.how=M.methods[(m[1]||m[2]).replace(/нн$/,'н')]||'';
      out.many=out.many||/[ыи](?:е|х|ми)$/.test(h[0].trim()); out.neut=/ое$/.test(h[0].trim()); s=s.replace(re,' ') });
    if(!out.kind||bad) return null;
    out.bare=/^\s*(?:(?:нет|ой|а|ну|и)\s+)*$/.test(s);
    var nums=s.match(/ \d+(?:[.,]\d+)?(?= )/g)||[]; if(nums.length>1) return null;
    if(nums.length){ out.n=parseFloat(nums[0].trim().replace(',','.')); s=s.replace(nums[0],' ') }
    for(var i=0;i<2;i++) s=s.replace(rx(M.frame,'g'),' ').replace(/\s+/g,' ');
    out.name=s.trim(); return out.name.split(' ').length>2||/[^а-я -]/.test(out.name)?null:out;
  }
  /* «нет» и ничего больше */
  function no(raw){ var D=data(), T=D&&D.turn; return !!T&&typeof raw==='string'&&rx(T.no_only).test(nrm(raw).replace(/[?!.,;:…]+/g,' ').replace(/\s+/g,' ').trim()) }
  /* «без лимона», «сметаны не было», «не надо сахар» — что названо лишним; иначе null */
  function without(raw){
    var D=data(), T=D&&D.turn; if(!T||typeof raw!=='string'||/\d|\?/.test(raw)) return null;
    var t=nrm(raw).replace(/[!.,;:…]+/g,' ').replace(/\s+/g,' ').trim(), m;
    for(var i=0;i<T.without.length;i++) if((m=rx(T.without[i]).exec(t))) return {what:m[1],plain:i===0};
    return null;
  }
  /* «нет, только рыба», «макароны не ел, только сыр» — what: что осталось, not: чего не было; иначе null */
  function only(raw){
    var D=data(), T=D&&D.turn; if(!T||typeof raw!=='string'||/\d|\?/.test(raw)) return null;
    var t=nrm(raw).replace(/[!.,;:…—–]+/g,' ').replace(/\s+/g,' ').trim(), m; while((m=t.replace(rx(T.only_tail),''))!==t) t=m;
    for(var i=T.only.length-1;i>=0;i--) if((m=rx(T.only[i]).exec(t))) return i?{not:m[1],what:m[2].split(' и ')}:{what:m[1].split(' и ')};
    return null;
  }
  /* «бородинский», «минеральная», «горький» — какая еда стоит за словом, когда она сама не названа: «хлеб», «вода», «шоколад»; '' — ни за каким */
  function kindHome(w,ml){ var D=data(), H=D&&D.kind_home||{}, of=function(F){ return Object.keys(F||{}).filter(function(k){ return rx(F[k]).test(w) })[0] }; return of(H.foods)||ml&&of(H.poured)||'' }   // ml — вес в миллилитрах: «красное 150 мл» — вино
  /* Ребёнок до трёх лет: «сыну год», «внучке 9 месяцев», «грудничку», но не «сыну год назад запретили орехи» и не «сыну год, что мне поесть».
     K — слова dish_advice.small_child. null — не о нём. text — фраза без знаков; rest — что осталось без ребёнка и вопроса, чем кормить, а вопроса нет — null */
  function small(raw,K){
    if(!K) return null;
    function put(s){ return s.replace(/\{([a-z]+)\}/g,function(x,k){ return K[k]||x }) }
    var t=nrm(raw).replace(/(\d)[.,](?=\d)/g,'$1.').replace(/(\d)(?=[а-я])/g,'$1 ').replace(/[,!?;:…()—–]+|\.(?!\d)/g,' , ').replace(/\s+/g,' ').trim();
    var said=K.said.map(function(s){ return rx(put(put(s))) }), ask=rx(K.feed);
    if(rx(K.adult).test(t)||!said.some(function(r){ return r.test(t) })) return null;
    return {text:t,rest:ask.test(t)?said.reduce(function(x,r){ return x.replace(r,' ') },t).replace(ask,' ').replace(/\s+/g,' ').trim():null};
  }
  return {data:data,inOrder:inOrder,name:name,small:small,moment:moment,refines:refines,agree:agree,kindHome:kindHome,notKind:notKind,joined:joined,no:no,without:without,only:only,lacks:lacks,remark:remark,fits:fits,mix:mix,clean:clean,bare:bare,unweighed:unweighed,cooking:cooking,made:made,ready:ready,state:state,aside:aside,pillDrinks:pillDrinks,turn:turn,story:story,scan:scan,split:split,sorts:sorts,unquote:unquote,late:late,sortAsk:sortAsk,sortSaid:sortSaid,soon:SOON};
})();
if(typeof module!=='undefined'&&module.exports) module.exports=MealBotLive;
