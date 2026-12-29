/* Happy Meal 33.9 · бытовая речь для бота записи еды.
   Слова и веса лежат в одном файле-словаре bot/household-ru.js (HappyMealSpeechData); здесь — только то, как их применять.
   prepare(фраза) приводит живую речь к виду, который понимает разбор Meal: числа словами, диапазоны, «полбанана»,
   названный объём посуды, доля упаковки, поправки «вернее…», слова-пустышки, уменьшительные и другие названия.
   Пометки внутри текста (их читает bot.js): ≈ — примерно; ⊕ ⊘ — множитель меры (с горкой, неполный);
   ▽ ◇ △ — количество без числа (мало, обычная мера, много).
   Решения Астамура 17.11.2026: не спрашивать без крайней необходимости; своя мера человека — первой. — Claude · 17.11.2026 */
var MealSpeech=(function(){
  var D=window.HappyMealSpeechData||null, active=false;
  var U2={}, MW=[], ALIASES=[], PROT=[], FM=[], COMP=[], UM=[], CARD={}, CARDRE=null, SPLIT=null, EATRE=null, DROP=null, APPROX=null, CORR=null, CORRM=null, CORRN=null, CHOICE=null, FACT=[], VAGUE=[];
  var CNT=null, MARK={0.5:'▽',1:'◇',1.5:'△'}, FMARK={1.5:'⊕',0.8:'⊘'};
  var B0='(^|[\\s,.;:!?(])', B1='(?=[\\s,.;:!?)]|$)';
  /* после «с»: «2 ложками мёда 200 г», «двумя столовыми ложками сметаны, всего 300 г» — ложки добавки и вес всего блюда в конце */
  var SPOONTOT=/^\d+(?:,\d+)?\s+(?:(?:(?:чайн|столов|десертн|больш)[а-я]*\s+)?(?:ложк|ложечк)[а-я]*|(?:ст|ч)\.?\s?л\.?|десложк[а-я]*)\s+(?:(?!(?:и|а)\s)[а-я-]+\s+){0,2}[а-я-]+\s*,?\s+(?:(?:это\s+)?(?:всего|итого|в сумме|общий вес|на вс[её])\s+)?\d+(?:,\d+)?\s*(?:г|гр|грам+[а-я]*)(?=\s*$|\s*[,.;!?]|\s+(?:и|а|потом|плюс|затем)\s)/;
  function nz(s){ return String(s||'').toLowerCase().replace(/ё/g,'е').replace(/́/g,'') }
  function rx(s){ return s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&') }
  function alt(forms){ return forms.map(nz).filter(Boolean).sort(function(a,b){ return b.length-a.length }).map(function(x){ return rx(x).replace(/[\s-]+/g,'[\\s-]+') }).join('|') }
  function phrase(forms){ return new RegExp(B0+'(?:'+alt(forms)+')'+B1,'g') }
  function num(s){ return parseFloat(String(s).replace(',','.')) }
  function out(n){ return String(Math.round(n*100)/100).replace('.',',') }

  function build(){
    if(!D) return;
    (D.measures||[]).forEach(function(m){
      if(!m.unit) return;
      var singles=m.forms.map(nz).filter(function(f){ return !/[\s.]/.test(f) });
      singles.forEach(function(f){ if(!m.only_for) U2[f]=m.unit });
      if(m.token) U2[m.token]=m.unit;
      var multi=m.forms.map(nz).filter(function(f){ return /\s/.test(f)&&f.indexOf('.')<0 });
      if(multi.length) MW.push({re:phrase(multi),to:m.token||singles[0]||m.unit});
      if(m.only_for) MW.push({re:new RegExp(B0+'(?:'+alt(m.forms)+')(\\s+(?:'+String(m.only_for).replace(/^\^/,'')+'))','g'),to:m.unit==='чашка'?'чашка':m.unit,keep:2});
    });
    (D.diminutives_and_food_aliases||[]).forEach(function(e){
      if(e.bot!=='alias'||!e.search_as) return;
      var to=nz(e.search_as), kf=(e.keep_forms||[]).map(nz), forms=e.forms.map(nz).filter(function(f){ return f!==to&&kf.indexOf(f)<0 });
      if(forms.length) ALIASES.push({re:phrase(forms),to:to,forms:forms,len:Math.max.apply(null,forms.map(function(f){ return f.length })),sk:e.skip_if?new RegExp(e.skip_if):null});
    });
    ALIASES.sort(function(a,b){ return b.len-a.len });
    PROT=(D.protected_phrases||[]).map(nz);
    /* мера по кухне: у японского продукта (база MEXT) — японская порция, у корейского (KFCT) — корейская; такие правила идут первыми */
    FM=(D.food_measures||[]).map(function(r){ return {re:new RegExp(r.match),unit:r.unit,g:r.g,src:r.src?new RegExp(r.src):null} })
      .sort(function(a,b){ return (b.src?1:0)-(a.src?1:0) });
    COMP=(D.composite_dishes||[]).map(function(c){ return {said:c.said,dish:new RegExp(c.dish_in_base),parts:c.parts,offer:c.mode==='offer',share:!!c.share,name:c.name_ru||''} });
    UM=(D.usual_measures||[]).map(function(r){ return {re:new RegExp(r.match),unit:r.unit} });
    var N=D.numbers||{};
    Object.keys(N.cardinals||{}).forEach(function(k){ CARD[nz(k)]=N.cardinals[k] });
    Object.keys(N.scales||{}).forEach(function(k){ CARD[nz(k)]=N.scales[k] });
    Object.keys(N.colloquial_candidates||{}).forEach(function(k){ CARD[nz(k)]=N.colloquial_candidates[k] });
    var cw=alt(Object.keys(CARD));
    if(N.count_words&&N.count_words.length) CNT=new RegExp('(^|\\s)(\\d+)\\s+(?=(?:'+N.count_words.join('|')+')(?=[\\s,.;!?]|$))','g');
    CARDRE=new RegExp('(^|[\\s,.;:!?(–-])((?:'+cw+')(?:[\\s-]+(?:'+cw+'))*)(?=[\\s,.;:!?)–-]|$)','g');
    var drop=[], corr=[], corrM=[], corrN=[], approx=[], split=[], choice=[];
    (D.fillers_and_operators||[]).forEach(function(e){ if(e.bot==='drop') drop=drop.concat(e.forms); if(e.bot==='correction') corr=corr.concat(e.forms); if(e.bot==='correction_mid') corrM=corrM.concat(e.forms); if(e.bot==='correction_number') corrN=corrN.concat(e.forms); if(e.bot==='split') split=split.concat(e.forms); if(e.bot==='choice') choice=choice.concat(e.forms) });
    CHOICE=choice.length?phrase(choice):null;
    SPLIT=split.length?phrase(split):null;
    (D.approximation||[]).forEach(function(e){
      if(e.bot==='approx') approx=approx.concat(e.forms);
      if(e.bot==='drop') drop=drop.concat(e.forms);
      if(e.bot==='factor') FACT.push({re:phrase(e.forms),mark:FMARK[e.factor]||''});
    });
    (D.part_qualifiers||[]).forEach(function(e){ if(e.bot==='drop') drop=drop.concat(e.forms) });
    (D.qualitative_amounts||[]).forEach(function(e){ if(e.bot==='vague') VAGUE.push({forms:e.forms,mark:MARK[e.factor]||'◇'}) });
    EATRE=D.eaten_context&&D.eaten_context.verbs?phrase(D.eaten_context.verbs.filter(function(v){ return (D.eaten_context.meal_verbs||[]).indexOf(v)<0 })):null;   // «перекусил», «пообедал» остаются словами: по ним узнаётся приём пищи
    DROP=phrase(drop); CORR=phrase(corr); CORRM=corrM.length?phrase(corrM):null; CORRN=corrN.length?new RegExp(B0+'(?:'+alt(corrN)+')\\s+(?=\\d)','g'):null; APPROX=phrase(approx.filter(function(f){ return nz(f)!=='типа' }));
    /* меры Meal: общий вес и подписи — из словаря */
    if(typeof DEF!=='undefined') (D.measures||[]).forEach(function(m){ if(m.unit&&m.general!=null&&m.unit!=='шт') DEF[m.unit]=m.general });
    if(typeof UFORMS!=='undefined') Object.keys(D.unit_forms||{}).forEach(function(u){ if(!UFORMS[u]) UFORMS[u]=D.unit_forms[u] });
    if(typeof window.unitOf==='function'){ var u0=window.unitOf; window.unitOf=function(t){ if(active&&U2[t]) return U2[t]; return u0(t) } }
  }

  /* блюдо из словаря, которого нет в базе («творог с изюмом»): части и граммы для предложения «записать по отдельности» */
  function composite(text){
    if(!D) return null;
    var s=' '+String(text)+' ', res=null;
    COMP.forEach(function(c){
      if(!c.offer||res) return;
      var m=new RegExp('\\s(?:(\\d+(?:,\\d+)?)\\s+)?(?:'+c.said+')(?:\\s+(\\d+(?:,\\d+)?)\\s*(?:г|гр|грам+[а-я]*))?\\s$').exec(s); if(!m||hasDish(c.dish)) return;
      var tot=c.parts.reduce(function(t,x){ return t+x.g },0), k=m[2]?num(m[2])/tot:(m[1]?num(m[1]):1);
      /* названный вес всего блюда («творог с изюмом 300 г»): добавка — своими граммами, основа — остаток (решение Астамура 22.11.2026);
         добавка больше четверти названного («гречка с грибами, всего 200 г») — в той же пропорции, как раньше */
      var add=c.parts.slice(1).reduce(function(t,x){ return t+x.g },0), W=m[2]?num(m[2]):0;
      if(W&&add<=W/4&&!c.share){   /* share: части — доли одного блюда (салат), а не основа с добавкой: делятся в той же пропорции (диктовка 153) */
        res={name:c.name,parts:c.parts.map(function(x,i){ return {w:x.search,g:i?x.g:Math.round(W-add)} })}; return }
      res={name:c.name,parts:c.parts.map(function(x){ return {w:x.search,g:Math.round(x.g*k)} })};
    });
    return res;
  }
  /* слово, под которым в базе лежит другое («пельмени» — вареники с картошкой): пока настоящего продукта нет, бот говорит «в базе нет» */
  function missing(word){
    var w=nz(word); return ((D&&D.known_missing)||[]).some(function(e){ return new RegExp(e.said).test(w)&&!hasDish(new RegExp(e.unless_in_base)) });
  }
  /* напитка нет в базе («компот из фейхоа», «узвар»): похожие того же вида — поисковые слова из словаря (missing_similar, решение Астамура 24.11.2026) */
  function similarKind(word){
    var w=nz(word), e=((D&&D.missing_similar)||[]).filter(function(x){ return new RegExp(x.said).test(w) })[0];
    return e?{options:e.options.slice(),kind:new RegExp(e.same_kind||'.')}:null;
  }
  /* Meal 33.12 · слово человека → точное название продукта в базе (product_pins): «квашеная капуста» — капуста, а не её сок.
     tokens — слова еды из куска фразы; text — весь кусок; unit — мера строки; vague — количество без числа. Сам продукт по названию находит бот (bot.js, pinFid) */
  function pin(tokens,text,unit,vague,bare){
    var P=(D&&D.product_pins)||[], T=(tokens||[]).map(nz), full=' '+nz(text)+' ', hit=null;
    if(!T.length) return null;
    P.some(function(e){
      var all=(e.all||[]).map(function(x){ return new RegExp(x) }), opt=(e.opt||[]).map(function(x){ return new RegExp(x) });
      if(e.when&&!new RegExp(e.when).test(full)) return false;
      if(e.not&&new RegExp(e.not).test(full)) return false;
      if(!all.every(function(re){ return T.some(function(t){ return re.test(t) }) })) return false;
      if(!T.every(function(t){ return all.concat(opt).some(function(re){ return re.test(t) }) })) return false;
      if(e.unit&&!(new RegExp(e.unit).test(String(unit||''))||(e.vague&&vague))) return false;
      if(e.bare&&!bare) return false;
      hit={name:e.name,fallback:e.fallback,insteadOf:e.instead_of,rule:e.id,fixedDish:e.fixed_dish,keepIf:e.keep_if}; return true });
    return hit;
  }
  /* сказано «съел», «поел» — и не сказано «взвесил», «сырой»: речь о готовой еде */
  function eaten(raw){
    var E=(D&&D.eaten_context)||null; if(!E) return false;
    var t=' '+nz(raw).replace(/[^a-zа-я0-9]+/g,' ')+' ';
    function has(list){ return (list||[]).some(function(w){ return t.indexOf(' '+nz(w)+' ')>=0 }) }
    return has(E.verbs)&&!has(E.raw_words);
  }
  function weighed(raw){
    var E=(D&&D.eaten_context)||null; if(!E) return false;
    var t=' '+nz(raw).replace(/[^a-zа-я0-9]+/g,' ')+' ';
    return (E.weigh_words||[]).some(function(w){ return t.indexOf(' '+nz(w)+' ')>=0 });
  }
  /* куски и виды мяса и рыбы без своей строки в cooked_for: у BLS сырое и готовое различаются концом кода («U211100» — вырезка сырая, «U211162» — она же из духовки).
     cooked_codes: конец кода готового → начала кодов сырого. Тартара, устриц и печени трески там нет: их едят без жарки (Астамур, 23.12.2026: «Считать готовыми») */
  function cookedCode(C,f){
    var code=/^bls:([TUV][0-9A-Z]{3})100$/.exec(String(f.id||'')), to=code&&Object.keys(C).filter(function(k){ return (' '+C[k]+' ').indexOf(' '+code[1]+' ')>=0 })[0];
    return to?{bls:code[1]+'1'+to,meat:code[1].charAt(0)!=='T'?'мясо':code[1].charAt(1)==='7'?'морепродукты':'рыба'}:null;
  }
  /* meat — «мясо», «рыба» или «морепродукты»: в чате готовые и без «съел» (решение Астамура 23.12.2026) */
  function cooked(f){
    var E=(D&&D.eaten_context)||null; if(!E||!f) return null;
    var n=nz(f.n), hit=(E.cooked_for||[]).filter(function(x){ return new RegExp(x.raw).test(n) })[0];
    if(!hit&&E.cooked_codes&&/(^|[^а-я])сыр(ой|ая|ое|ые)([^а-я]|$)/.test(n)) hit=cookedCode(E.cooked_codes,f);
    var r=!hit?null:hit.bls?{bls:hit.bls}:hit.exact?{exact:hit.exact}:hit.search?{search:hit.search,sameKind:false}:{search:n.split(',')[0]+' '+hit.add,sameKind:true};
    if(r&&hit.meat) r.meat=hit.meat;
    return r;
  }
  /* часть блюда, как она названа в базе: «в сливочном соусе» — «Соус белый (основа) со сливками».
     alone — у части свой вес, и она уже отдельная еда («гречка 200 г с индейкой 100 г»): только правила с пометкой alone */
  function partAs(text,alone){
    var t=nz(text), hit=((D&&D.composite_part_as)||[]).filter(function(x){ return (!alone||x.alone)&&new RegExp(x.said).test(t) })[0];
    return hit?t.replace(new RegExp(x_said(hit)),hit.search):text;
  }
  function x_said(h){ return h.said }
  function hasDish(re){
    try{ if(typeof LIST==='undefined'||typeof FOODS==='undefined') return false;
      return LIST.some(function(x){ var f=FOODS[x.id]||x; return f&&re.test(nz(f.n)) }) }catch(e){ return false }
  }
  /* вес меры у группы продуктов («бокал вина» — 150, «стакан овсяных хлопьев» — 100): после своей меры и меры продукта, до общего веса */
  var gc={};
  function group(f,u){
    if(!f||!FM.length) return 0;
    var k=f.id+'|'+u; if(gc[k]!=null) return gc[k];
    var n=nz(f.n), src=String(f.src||''), hit=FM.filter(function(r){ return r.unit===u&&r.re.test(n)&&(!r.src||r.src.test(src)) })[0];
    return gc[k]=hit?hit.g:0;
  }
  /* мера словами у продукта USDA («банка», «ломтик»): его собственная мера по русской подписи — ключ f.por («can (6 oz)», «slice»), иначе null. Подписи — словарь usda_measures */
  function usdaUnit(f,u){
    var heads=((D&&D.usda_measures)||{})[u]; if(!heads||!f||!f.por||f.por[u]||typeof MealUSDA==='undefined'||!MealUSDA.unitLabel) return null;
    var best=null, rank=99;
    Object.keys(f.por).forEach(function(k){
      if(!(f.por[k]>0)) return; var lab=MealUSDA.unitLabel(f,k,f.id); if(!lab) return;
      lab=nz(lab).replace(/\s*\(.*$/,'').replace(/,.*$/,'').trim();
      heads.forEach(function(h,i){ h=nz(h); var r=lab===h?i*3:lab==='средний '+h||lab==='средняя '+h?i*3+1:lab.split(' ').length===2&&lab.split(' ')[1]===h?i*3+2:99; if(r<rank){ rank=r; best=k } });
    });
    return best;
  }
  function weight(f,u){ return (f&&f.por&&f.por[u])||group(f,u)||(typeof DEF!=='undefined'&&DEF[u])||0 }
  /* обычная мера продукта, когда количество не названо: своя мера → мера продукта → мера по словарю */
  function usual(f,vague){
    if(!f) return null;
    var own=Object.keys(f.own||{}); if(own.length) return own[0];
    var n=nz(f.n), um=UM.filter(function(r){ return r.re.test(n) })[0], du=typeof defUnit==='function'?defUnit(f):'г';
    if(um&&weight(f,um.unit)) return um.unit;
    if(du&&du!=='г'&&du!=='мл'&&weight(f,du)) return du;
    return null;
  }
  /* своя мера, названная своими словами: у супа есть «тарелка 500 г» или «моя большая кружка» — она первая */
  function ownUnit(f,text){
    var own=Object.keys((f&&f.own)||{}); if(!own.length) return null;
    var toks=nz(text).split(/[^a-zа-я0-9]+/).filter(Boolean).map(function(w){ return w.slice(0,4) });
    var hits=own.filter(function(u){ var ws=nz(u).split(/[^a-zа-я0-9]+/).filter(function(w){ return w.length>1 }); return ws.length&&ws.every(function(w){ return toks.indexOf(w.slice(0,4))>=0 }) });
    return hits.sort(function(a,b){ return b.length-a.length })[0]||null;
  }

  function numberRun(run){
    var ws=run.split(/[\s-]+/), nums=[], cur=null, lastOrd=9;
    function ord(v){ return v>=1000?4:v>=100?3:v>=20?2:v>=10?1:0 }
    ws.forEach(function(w){
      var v=CARD[w];
      if(v>=1000){ cur=(cur==null?1:cur)*v; lastOrd=4; return }
      var o=ord(v);
      if(cur!=null&&(o>=lastOrd||(lastOrd===1)||(lastOrd===4&&false))){ nums.push(cur); cur=null }
      cur=(cur||0)+v; lastOrd=o;
    });
    if(cur!=null) nums.push(cur);
    /* «два три яйца» — диапазон, а не 5 */
    return nums.length===2&&nums[0]<nums[1]?nums[0]+'–'+nums[1]:nums.join(' ');
  }

  var PAIRS={};   // «200 или 250» последней фразы: середина → оба числа
  function prepare(raw){
    if(!D) return raw;
    var s=' '+nz(raw).replace(/[«»"“”]/g,' ').replace(/\s+/g,' ').trim()+' ', keep=[], NV=D.named_volumes||{}, N=D.numbers||{};
    s=s.replace(new RegExp(D.weighed_join,'g'),'$1 с ');
    /* дробь цифрами: «кефир 2/3 стакана» — 0,67 стакана, «1 1/2 стакана» — 1,5; только правильная дробь со знаменателем 2–10 (03.12.2026) */
    s=s.replace(/(^|\s)(?:(\d{1,2})\s+)?(\d)\s*\/\s*(\d{1,2})(?=\s|[,.;!?]|$)(?!\s*\/)/g,function(m,a,w,n,d){ n=+n; d=+d; if(!(d>=2&&d<=10&&n>=1&&n<d)) return m;
      var v=(w?+w:0)+n/d; return a+String(Math.round(v*100)/100).replace('.',',') });
    /* ранние искажения речи (speech_fixes с early): до разбора блюд и мер — «макароны с курицей сливочном соусе» → «… в сливочном соусе» (22.11.2026) */
    (D.speech_fixes||[]).forEach(function(e){ if(e.early) s=s.replace(new RegExp(e.match.replace(/\(\?=\\s\|\$\)/g,'(?=[\\s,.;!?]|$)'),'g'),e.to) });
    /* личные слова человека (bot-words.js, 27.11.2026): «пышка» у этого человека — «пончик»; раньше общего словаря */
    if(typeof MealBotWords!=='undefined') s=MealBotWords.apply(s);
    function hold(txt){ keep.push(txt); return '\u0001'+String.fromCharCode(0x2460+keep.length-1) }
    /* «вчера вечером йогурт, сегодня утром кофе» — второй день назван, как пустое слово его не выбрасываем */
    s=s.replace(/(\s(?:(?:поза)?вчера|назад|понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье)(?=[\s,.;:]).*)$/,function(m){ return m.replace(/([\s,.;:])сегодня(?=\s)/g,function(x,a){ return a+hold('сегодня') }) });
    PROT.forEach(function(p){ s=s.replace(new RegExp(rx(p).replace(/\s+/g,'\\s+'),'g'),function(m){ return hold(m) }) });
    s=s.replace(/(мук\S*\s+)типа(\s+\d)/g,function(m,a,b){ return a+hold('типа')+b });
    s=s.replace(/\d+(?:\s*[–—-]\s*\d+){2,}/g,function(m){ return hold(m) });
    s=s.replace(/(\d)\.(\d)/g,'$1,$2');
    /* время словами (Т5, 25.11.2026): «в половине восьмого утра» — 7:30 утра; «без десяти двенадцать ночи» — 11:50 ночи; «в четверть девятого» — 8:15 */
    var ORDH={'первого':1,'второго':2,'третьего':3,'четвертого':4,'пятого':5,'шестого':6,'седьмого':7,'восьмого':8,'девятого':9,'десятого':10,'одиннадцатого':11,'двенадцатого':12};
    var HNOM={'час':1,'один':1,'два':2,'три':3,'четыре':4,'пять':5,'шесть':6,'семь':7,'восемь':8,'девять':9,'десять':10,'одиннадцать':11,'двенадцать':12};
    var MGEN={'пяти':5,'десяти':10,'пятнадцати':15,'четверти':15,'двадцати':20,'двадцати пяти':25};
    var ORDW=Object.keys(ORDH).join('|'), HNW=Object.keys(HNOM).join('|')+'|\\d{1,2}';
    /* …и дальше (24.12.2026): после часа бывает знак («без двадцати восемь, омлет»), «в двадцать минут восьмого» — 7:20, «в девять ноль пять» — 9:05,
       «в восемнадцать сорок» — 18:40, «в 7 ч. 30 мин.» — 7:30, «с 8 до 9» — с восьми. Раньше час терялся, а минуты писались едой или весом («500 мл кофе») */
    var END='(?=[\\s;!?]|[,.:](?!\\d))', HGEN={'часу':1,'двух':2,'трех':3,'четырех':4,'пяти':5,'шести':6,'семи':7,'восьми':8,'девяти':9,'десяти':10,'одиннадцати':11,'двенадцати':12};
    var HBIG={'ноль':0,'тринадцать':13,'четырнадцать':14,'пятнадцать':15,'шестнадцать':16,'семнадцать':17,'восемнадцать':18,'девятнадцать':19,'двадцать':20,'двадцать один':21,'двадцать два':22,'двадцать три':23};
    var MNOM={'пять':5,'десять':10,'пятнадцать':15,'двадцать':20,'двадцать пять':25,'тридцать':30,'тридцать пять':35,'сорок':40,'сорок пять':45,'пятьдесят':50,'пятьдесят пять':55}, ONES={'ноль':0,'нуль':0,'один':1,'одна':1,'два':2,'две':2,'три':3,'четыре':4,'пять':5,'шесть':6,'семь':7,'восемь':8,'девять':9};
    function by(o){ return Object.keys(o).sort(function(a,b){ return b.length-a.length }).join('|') }
    function hourIn(h){ return /^\d/.test(h)?+h:h in HBIG?HBIG[h]:h in HGEN?HGEN[h]:HNOM[h] }
    function minuteIn(k){ return /^\d/.test(k)?+k:MNOM[k] }
    function at(a,h,mi){ return a+'в '+h+':'+('0'+mi).slice(-2)+(h>=1&&h<=12?'ʰ':'') }
    var HANY=by(HBIG)+'|'+by(HNOM)+'|\\d{1,2}', MANY=by(MNOM)+'|\\d{1,2}';
    /* дальше — количество, а не минуты: «в восемь двадцать грамм сыра», «в девять пятнадцать слив» */
    var COUNT='\\s+(?:(?:г|гр|мл|л|кг|шт|ст|ч|км|м)(?![а-я])|%|(?:грам|мил+илитр|кило|процент|минут|мин(?![а-я])|раз(?:а)?(?![а-я])|к?кал(?:ори|(?![а-я])))|(?:метр|тысяч|этаж|ступен|подход|повтор|секунд|градус|отжиман|приседан|подтягиван|скручиван|прыж)[а-я]*|(?:шаг|круг|год)(?:а|ов)?(?![а-я])|(?:дней|недел[ьи]|месяц(?:а|ев)|лет|человек|руб(?:л[а-я]+)?|евро|лари)(?![а-я])|(?:литра|штук|штучек|чашек|чашечек|кружек|ложек|ложечек|порций|тарелок|мисок|бутылок|бутылочек|банок|баночек|пачек|упаковок|таблеток|капсул|капель|долек|рюмок|рюмочек|стопок|плиток|щепоток|веточек|пиал|коробок|головок|слив|ягод|конфет|котлет|яиц|сосисок|груш|булок|булочек|креветок|вишен|черешен|олив|маслин|сушек|печенек|галет|вафель|лепешек|картошек|морковок|клубничек|фрикаделек|тефтелей|яблок|суши|хинкали|мант|пицц|самс|шаурм|зраз|рыбок|рыбин|пельмешек|оливок|печенюшек|печений|ягодок|шоколадок|карамелек|ирисок|крылышек|ножек|палочек|трубочек|устриц|мидий|виноградин|изюмин|картофелин|оладий|оладушек|конфеток|котлеток|сарделек|колбасок|помидорок|редисок|фисташек|семечек|пирожных|калорий|третей)(?![а-я])|(?!(?:плов|свежей|горячей|домашней|вчерашней|кашей|яичницей|курицей|пиццей|чечевицей)(?![а-я]))[а-я]{2,}(?:ов|ев|ей|ых|их)(?![а-я]))';
    /* «в девять две чашки», «в два полтора стакана» — после «две», «полтора» мера стоит в другой форме */
    var MEAS=COUNT.slice(0,-1)+'|(?:литр|штук|стакан|чаш|круж|лож|кус|ломт|порци|тарел|миск|бутыл|банк|пачк|упаков|таблет|капсул|капл|дольк|горст|рюмк|плитк|щепот|котлет|яйц|яблок|груш|банан)[а-я]*)';
    /* «кофе в 8.30, 11.15 и 15.40», «в 8.30, кофе» — часы через точку, а не 8,3 чашки */
    s=s.replace(new RegExp('(^|\\s)(в|во|к|около)\\s+(0\\d|1?[1-9]|10|2[0-3]),([0-5]\\d)(?=\\s*(?:$|[,.;:!?](?!\\d))|\\s+и\\s|\\s+[а-я]{3,})(?!'+COUNT+'|\\s+(?:банк|бутыл|пачк|стакан|порци|лож|чаш|круж|тарел|кус|доз))','g'),'$1$2 $3:$4');
    for(var row=/(\s(?:в|во|к|около)\s(?:\d{1,2}:\d\d(?:\s*,\s*(?:и\s+)?|\s+и\s+))+)([01]?\d|2[0-3]),([0-5]\d)(?=\s*(?:$|[,.;:!?](?!\d))|\s+и\s)/, many=0; row.test(s)&&many<9; many++) s=s.replace(row,'$1$2:$3');
    s=s.replace(new RegExp('(^|\\s)(?:в\\s+)?(половин[еау]\\s+|пол[\\s-]*|четверть\\s+|четверти\\s+)('+ORDW+')'+END,'g'),function(m,a,k,h){
      return at(a,ORDH[h]-1||12,/^пол/.test(k)?30:15) });
    s=s.replace(new RegExp('(^|\\s)(?:в\\s+)?без\\s+(двадцати пяти|двадцати|пятнадцати|четверти|десяти|пяти)(?:\\s+минут)?\\s+('+HANY+')'+END,'g'),function(m,a,k,h){
      var v=hourIn(h); return v>=1&&v<=24?at(a,v-1||12,60-MGEN[k]):m });
    s=s.replace(new RegExp('(^|\\s)(за\\s+|через\\s+|на\\s+|по\\s+)?(?:в\\s+)?('+MANY+')\\s+минут[ыу]?\\s+('+ORDW+')'+END,'g'),function(m,a,over,k,h){
      var v=minuteIn(k); return over||!(v<60)?m:at(a,ORDH[h]-1||12,v) });
    s=s.replace(new RegExp('(^|\\s)(?:в|во|к)\\s+('+HANY+')\\s+(?:ноль|нуль)[\\s-]+('+by(ONES)+'|\\d)'+END+'(?!'+COUNT+')','g'),function(m,a,h,k){
      var v=hourIn(h), mi=/^\d/.test(k)?+k:ONES[k]; return v<24?at(a,v,mi):m });
    s=s.replace(new RegExp('(^|\\s)(?:в|во|к)\\s+('+HANY+')\\s*(?:ч\\.?|час(?:а|ов)?)\\s*('+MANY+')\\s*(?:мин\\.?|минут[ыу]?|м(?![а-я]))'+END,'g'),function(m,a,h,k){
      var v=hourIn(h), mi=minuteIn(k); return v<24&&mi<60?at(a,v,mi):m });
    s=s.replace(new RegExp('(^|\\s)((?:в|во|к)\\s+\\d{1,2})\\s*ч\\.?(?!\\s*л(?![а-я]))(?=[\\s,;!?])','g'),'$1$2 часов');   // «в 1 ч. л. мёда» — чайная ложка
    s=s.replace(new RegExp('(^|\\s)(?:в|во|к)\\s+('+by(HBIG)+'|'+by(HNOM)+')\\s+('+by(MNOM).replace(/(^|\|)пять(?=\||$)/g,'')+')(?!\\s+(?:'+by(ONES)+')\\s+(?:г(?:р|рам[а-я]*)?|мл|мил+илитр[а-я]*|процент[а-я]*|%|к?кал[а-я]*)(?![а-я]))'+END+'(?!'+COUNT+')','g'),function(m,a,h,k){
      var v=hourIn(h); return v<24?at(a,v,minuteIn(k)):m });
    /* «в девять тридцать граммов орехов» — в девять, тридцать граммов: два числа рядом складывались в «19,5» */
    var TENS=by(MNOM)+'|шестьдесят|семьдесят|восемьдесят|девяносто|сто|двести|триста|четыреста|пятьсот', NUMS='(?:(?:'+TENS+'|'+by(ONES)+')\\s+)*';
    s=s.replace(new RegExp('(^|\\s)(в|во|к)\\s+('+by(HNOM)+')(?=\\s+'+NUMS+'(?:(?:'+TENS+')'+COUNT.replace('минут|мин(?![а-я])|','')+'|(?:'+by(ONES)+'|полтора|полторы)'+MEAS.replace('минут|мин(?![а-я])|','')+'))','g'),function(m,a,p,h){
      return a+p+' '+(HNOM[h]===1?'час':HNOM[h]+' часов') });
    /* «за двадцать минут съел суп», «в два захода» — как долго и за сколько раз, это не еда и не время */
    if(/(?:съел|поел|выпил|доел|допил|скушал|умял|слопал|проглотил)[аи]?(?![а-я])/.test(s)) s=s.replace(new RegExp('(^|\\s)за\\s+(?:(?:'+MANY+')\\s+минут[ыу]?|полчаса|час|полтора\\s+часа|два\\s+часа)'+END+'(?!\\s+до(?![а-я]))','g'),'$1');
    s=s.replace(/(^|\s)(?:в|за)\s+(?:один|два|три|четыре|\d)\s+(присест|заход)(?:а|ов)?(?=[\s,.;!?])/g,function(m,a,w){ return w==='присест'||/(?:^|\s)(?:съел|поел|выпил|доел|допил|скушал|умял|слопал)/.test(s)?a:m });
    /* «около девяти кофе», «завтракал ближе к восьми, омлет», «в девятом часу» — время, а не девять чашек; «около двух яиц», «выпил около двух кофе» — количество */
    var HDAT={'двум':2,'трем':3,'четырем':4}, HPRE={'первом':1,'втором':2,'третьем':3,'четвертом':4,'пятом':5,'шестом':6,'седьмом':7,'восьмом':8,'девятом':9,'десятом':10,'одиннадцатом':11,'двенадцатом':12};
    s=s.replace(new RegExp('(^|\\s)((?!мл\\s)[а-я]+(?:л|ла|ли|лся|лась|лись)\\s+)?(?:(?:где-то|примерно|часов|часа)\\s+)*(около|ближе\\s+к|в\\s+районе|где-то\\s+к|часам\\s+к)\\s+('+by(HGEN)+'|часа|'+by(HDAT)+'|\\d{1,2})(?::(\\d\\d))?(\\s+час(?:ов|ам|а|у)?)?(\\s+(?:утра|дня|вечера|ночи))?'+END+'(?!'+COUNT+')(?!\\s+(?:киви|авокадо|манго|эскимо|печенье|назад|с\\s+половиной)(?![а-я]))','g'),function(m,a,verb,w,h,mi,hrs,p,at0){
      var v=h==='часа'?1:h in HDAT?HDAT[h]:hourIn(h), next=s.slice(at0+m.length); if(h==='часа'&&!verb&&!p&&s.slice(0,at0).trim()||!(v>=1&&v<=24)||verb&&!/завтрак|обед|ужин|перекус|полднич/.test(verb)&&!p&&(!/^(?:съе|пое|вып|поп|пил|ел|скуш|поку)/.test(verb)||w==='около'&&!hrs&&/^\s+(?:кофе|какао|латте|капучино|эспрессо|американо|пюре|желе|суфле|безе)(?![а-я])/.test(next))) return m;
      return a+(verb||'')+'около '+(v===24?0:v)+':'+(mi||'00')+(v<=12&&!p?'ʰ':'')+(p||'') });
    s=s.replace(new RegExp('(^|\\s)(?:где-то\\s+)?в\\s+(начале|конце)\\s+('+ORDW+')'+END,'g'),function(m,a,k,h){ return a+'около '+(ORDH[h]-1||12)+':'+(k==='начале'?'10':'50')+'ʰ' })
       .replace(new RegExp('(^|\\s)(?:где-то\\s+)?в\\s+('+by(HPRE)+')\\s+часу'+END,'g'),function(m,a,h){ return a+'около '+(HPRE[h]-1||12)+':30ʰ' })
       .replace(/(^|\s)(?:около|к|ближе\s+к)\s+(полудн[яю]|полуноч[иь])(?=[\s,.;!?])/g,function(m,a,w){ return /(?:^|\s)(?:съел|поел|ел|пил|выпил|перекус|завтрак|обед|ужин|полдник)/.test(s)||s.trim().split(/\s+/).length<7?a+'около '+(/^полуд/.test(w)?'12:00':'00:00'):m });
    /* «завтракал с 8 до 9» — начало; «ужинал до девяти» — около девяти */
    var HG='('+by(HGEN)+'|'+by(HNOM)+'|\\d{1,2})(?::(\\d\\d))?(?:\\s+час(?:а|ов)?)?(?:\\s+(утра|дня|вечера|ночи))?';
    if(!/\?|(?:^|\s)(?:окн[оаеу]|режим|голода|питани|только|работ|раздел|период|сп[аи]|сплю|засып|уснул|лег|лёг|встал|бег|пробе|плава|плыл|ход|гуля|ката|трен|жим|сиде|тревож|температур|утро|можно|нельзя|сколько|что|когда)/.test(s)) s=s.replace(new RegExp('(^|\\s)(?:с|со)\\s+'+HG+'\\s+до\\s+'+HG+END+'(?!'+COUNT+')','g'),function(m,a,h,mi,p,h2,mi2,p2){
      var v=hourIn(h), w=hourIn(h2); return v<=24&&w<=24&&(+mi||0)<60?at(a,v,+mi||0)+(p||p2?' '+(p||p2):''):m });
    s=s.replace(new RegExp('((?:^|\\s)(?:(?:по)?(?:завтрака|обеда|ужина|перекуси|перекусыва|полднича)(?:л[аи]?|ю|ем)|завтрак|обед|ужин|перекус|полдник))\\s+до\\s+'+HG+END+'(?!'+COUNT+')','g'),function(m,a,h,mi,p){
      var v=hourIn(h); return v<=24?a+' около '+v+':'+(mi||'00')+(v>=1&&v<=12?'ʰ':'')+(p?' '+p:''):m });
    /* «через полчаса после того, как в десять утра встал» — 10:30 */
    s=s.replace(new RegExp('(^|\\s)через\\s+(полчаса|полтора\\s+часа|час|(?:\\d{1,2}|пять|десять|пятнадцать|двадцать|сорок)\\s+минут\\S*)\\s+после\\s+(?:того\\s+)?(?:как\\s+)?(?:я\\s+)?(?:в\\s+)?('+HNW+')(?::(\\d\\d))?(?:\\s+час\\S*)?\\s+(утра|дня|вечера|ночи)?\\s*(?:я\\s+)?(?:встал\\S*|проснул\\S*|пришел|пришла|пришёл|вернул\\S*|вышел|вышла)(?=\\s)','g'),function(m,a,d,h,mi,part){
      var MW={'пять':5,'десять':10,'пятнадцать':15,'двадцать':20,'сорок':40}, dm=/^пол/.test(d)?(/полтора/.test(d)?90:30):d==='час'?60:(/^\d/.test(d)?parseInt(d,10):MW[d.split(/\s+/)[0]]);
      var v=/^\d/.test(h)?+h:HNOM[h]; if(!(v>=0&&v<=23)||!dm) return m;
      if(part==='дня'&&v<8||part==='вечера'&&v<12) v+=12; if(part==='ночи'&&v===12) v=0;
      var t=v*60+(+mi||0)+dm; return a+'в '+Math.floor(t/60)%24+':'+('0'+t%60).slice(-2) });
    /* ʰ — час сказан без «утра/вечера»: бот возьмёт ближайшее прошедшее (в 2:30 днём — 14:30) */
    s=s.replace(/(^|\s)(в|около)\s+(\d{1,2}):(\d\d)ʰ?\s+(утра|дня|вечера|ночи)(?=[\s,.;!?])/g,function(m,a,p,h,mi,part){
      var v=+h; if(v>12) return a+p+' '+h+':'+mi;
      v=part==='утра'?(v===12?0:v):part==='дня'?(v<8?v+12:v):part==='вечера'?(v<12?v+12:v):(v===12?0:v>=8?v+12:v);
      return a+p+' '+('0'+v).slice(-2)+':'+mi });
    /* слитная диктовка: «150гр», «хлеб30г» */
    s=s.replace(/(\d)(г|гр|грам+[а-я]*|мл|кг|л|шт)(?=[\s,.;!?])/g,'$1 $2').replace(/([а-я])(\d)/g,'$1 $2');
    /* заголовок перед списком с весами: «бутерброд: хлеб 30 г, масло 5 г» — записываются части, а не «бутерброд» поверх них;
       «кофе: в 8, в 11 и в 15» — не заголовок, а еда и её часы (24.12.2026) */
    s=s.replace(/^\s*([а-я][а-я ]{2,28}):\s*(?!\s*(?:в|во|около|к)\s+\d)(?=[^:]*\d[^:]*,[^:]*\d)/,function(m,hd){ return /(завтрак|обед|ужин|перекус|полдник|вчера|сегодня|утр|вечер|ноч)/.test(hd)?m:' ' });
    /* «кефир ноль пять» — пол-литра */
    /* …а перед процентом, ложкой, граммами — просто число: «сахар ноль пять ложки» — 0,5 ложки (слова — в словаре) */
    var NB=NV.spoken_decimals_as_number_before?new RegExp('^\\s+'+NV.spoken_decimals_as_number_before):null;
    Object.keys(NV.spoken_decimals||{}).sort(function(a,b){ return b.length-a.length }).forEach(function(k){
      s=s.replace(new RegExp(B0+rx(k)+B1,'g'),function(m,a,off,str){ var v=NV.spoken_decimals[k]; return a+(NB&&NB.test(str.slice(off+m.length))?out(v/1000):v+' мл') }) });
    /* доли словами */
    s=s.replace(/(^|\s)три\s+четверти(?=\s)/g,'$1 0,75').replace(/(^|\s)две\s+трети(?=\s)/g,'$1 0,67');
    s=s.replace(/(^|\s)(?:одн[ау]\s+)?пят(?:ую|ая)(?=\s)/g,'$1 0,2').replace(/(^|\s)две\s+пятых(?=\s)/g,'$1 0,4');   // «одну пятую пачки» (Т2, 25.11.2026)
    /* «одну треть стакана», «одна половина яблока» — одна доля, а не 1 + доля; «полторы тысячи» — 1500, «полтысячи» — 500 (хвосты разборов, 22.11.2026) */
    s=s.replace(/(^|\s)одн(?:а|у|ой)\s+(?=(?:треть|трети|четверть|четверти|половин[а-я]*)(?=\s))/g,'$1');
    s=s.replace(/(^|\s)полтор[аы]\s+тысяч[аи]?(?=\s)/g,'$1 1500').replace(/(^|\s)пол[\s-]?тысяч[аи]?(?=\s)/g,'$1 500');
    s=s.replace(/(^|\s)в(\s+(?:\d+|один|одну|два|две|три|четыре)\s+шот)/g,'$1с$2');   // «американо в два шота» — крепость, а не время «в два»
    s=s.replace(/(^|\s)(я|сам|сама)\s+(?:одна|один|одни)(?=\s)/g,'$1$2');
    s=s.replace(/(\S)\s+да\s+(?=(?:я|сам|сама)\s)/g,'$1 ');   // «съели, да я одна всё съела» — «да» не еда   // «я одна всё съела» — не число (Т3, 25.11.2026)
    s=s.replace(CARDRE,function(m,a,run,off){ if(/\sна\s*$/.test(s.slice(0,off)+a)&&/^пар/.test(run)) return m; return a+numberRun(run) });
    s=s.replace(/(\d+(?:,\d+)?)\s+с\s+половиной(?=\s)/g,function(m,n){ return out(num(n)+0.5) }).replace(/(\d+(?:,\d+)?)\s+с\s+четвертью(?=\s)/g,function(m,n){ return out(num(n)+0.25) });
    /* числа-ловушки (разбор отчёта GPT, тема Т3, решение Астамура 25.11.2026):
       «килограмм без ста граммов» — 900 г, «литр без ста» — 900 мл; «сорок штук, господи, граммов сорок» — 40 г: то же число, мера поменялась на граммы;
       «две штуки, съел по двенадцать» — 24 г */
    s=s.replace(/(^|\s)(?:(\d+(?:,\d+)?)\s+)?(кг|кило|килограм+[а-я]*|л|литр[а-я]*)\s+без\s+(\d+(?:,\d+)?)(?:\s*(?:г|гр|грам+[а-я]*|мл|мил+илитр[а-я]*))?(?=[\s,.;!?])/g,function(m,a,n,u,k){
      var big=(n?num(n):1)*1000, v=big-num(k); return v>0&&num(k)<big/2?a+out(v)+(/^(л|литр)/.test(u)?' мл':' г'):m });
    var amounts=D.quantity_phrases;
    if(amounts&&amounts.piece_weight){
      s=s.replace(new RegExp(amounts.piece_weight,'g'),function(match, space, count, food, meal, relation, weight){
        var grams=num(weight)*(relation===amounts.per_piece?num(count):1);
        return space+food+' '+out(grams)+' г'+(meal||'');
      });
    }
    s=unitSwap(s);
    function unitSwap(s){ return s.replace(/(^|\s)(\d+(?:,\d+)?)\s+(?:штук[а-я]*|шт)\s*,?\s+(?:(?:нет|то есть|вернее|точнее|[а-я]{4,})\s*,?\s+)?(?:граммов|грамм|грамма|гр|г)\s+(\d+(?:,\d+)?)((?:\s+[а-я]+)?)(?=[\s,.;!?])/g,function(m,a,n,k,w,off,all){
      if(num(n)!==num(k)) return m;
      var t=w.trim(), prev=all.slice(Math.max(0,off-40),off).split(/\s+/).filter(Boolean);
      if(t&&t.length>=4&&prev.some(function(x){ return x.slice(0,4)===t.slice(0,4) })) w='';   // «…граммов сорок вишни» — продукт назван второй раз
      return a+k+' г'+w }) }
    /* «3 куропатки по 100 г» — штуки и общий вес: «куропатки 3 шт (300 г)», штуки в записи остаются (18.12.2026, раньше выходило 103 г) */
    /* «две груши, каждая по 150 г», «котлеты две по 90», «три картошки по 100 г»: вес штуки назвал человек, он главнее обычного.
       Штуки в записи остаются, вес одной идёт пометкой ⊜. У меры («кусок», «банка», «порция»), у блюда «с чем-то» и у «три по 100 г гречки» остаётся общий вес */
    s=s.replace(/(на\s+)?(?:,\s*|\s+)кажд[а-я]*\s+по\s+(?=\d)/g,function(m,x){ return x?m:' по ' });
    /* «два пива по 0,5», «две бутылки воды по полтора литра», «два арбуза по 1,5 кг»: литры и килограммы — теми же мл и граммами. Раньше штуки складывались с литрами,
       и два пива по 0,5 писались как 2,5 литра. «Две банки колы 0,33» — то же без «по», «две груши по 0,5» — две половинки (25.12.2026) */
    var POUR='(?:пив|кол[аыуе](?=\\s)|пепси|фант|спрайт|квас|сок|морс|компот|лимонад|минералк|вод[аыу](?=\\s)|кефир|молок|айран|сидр|энергетик|тоник)[а-яё]*', JAR='(?:бутыл|банк|баноч)[а-яё]*', AFTER='(?=\\s*(?:$|[,.;:!?]|(?:и|а|плюс)\\s))';
    /* «два по 0,5 пива», «по 0,5 два пива», «пива два по 0,5» — то же другим порядком; «в 2 по 0,5 пива» — это час */
    var LIT='(0,\\d+|1,5|пол(?:тора)?)(?:[\\s-]*(?:л|литр[а-я]*)(?![а-я]))?';
    [['(\\d{1,2})\\s+по\\s+'+LIT+'\\s+('+POUR+')',1,2,3],['по\\s+'+LIT+'\\s+(\\d{1,2})\\s+('+POUR+')',2,1,3],['('+POUR+')\\s+(\\d{1,2})\\s+по\\s+'+LIT,2,3,1],['('+POUR+')\\s+по\\s+'+LIT+'\\s+(\\d{1,2})',3,2,1]].forEach(function(r){
      s=s.replace(new RegExp('(^|(?:^|\\s)(?:в|во|около|к)\\s+|\\s)'+r[0]+AFTER,'g'),function(m,a){ var g=[].slice.call(arguments,1); return /[а-я]/.test(a)?m:a+g[r[1]]+' '+g[r[3]]+' по '+g[r[2]]+' л' }) });
    s=s.replace(/((?:^|\s)\d{1,2}\s+(?:[а-яё]+\s+){1,4}по\s+)(\d+(?:,\d+)?|пол(?:тора)?)[\s-]*(л|литр[а-я]*|кг|килограм+[а-я]*|кило)(?=[\s,.;:!?]|$)/g,function(m,a,k,u){ return a+out((k==='пол'?0.5:k==='полтора'?1.5:num(k))*1000)+(/^л/.test(u)?' мл':' г') });
    s=s.replace(new RegExp('((?:^|\\s)\\d{1,2}\\s+(?:[а-яё]+\\s+){0,2}?(?:'+POUR+'|'+JAR+'|(?:стакан|бокал|кружк|чашк)[а-яё]*)\\s+(?:[а-яё]+\\s+){0,2}?по\\s+)(0,\\d+|1,5)'+AFTER,'g'),function(m,a,k){ return a+out(num(k)*1000)+' мл' });
    s=s.replace(new RegExp('(^|\\s)(\\d{1,2})(\\s+(?:'+JAR+'\\s+(?:[а-яё]+\\s+){0,2}?|'+POUR+'\\s+(?:[а-яё]+\\s+)?))(0,[2-7]\\d?)(?:\\s*(?:л|литр[а-я]*))?'+AFTER+'(?!\\s*(?:,|и|плюс)\\s*(?:одн[а-яё]+\\s+)?\\d)','g'),function(m,a,n,w,k){ return num(n)>1?a+n+w+'по '+out(num(k)*1000)+' мл':m });
    s=s.replace(/(^|\s)(\d{1,2})(\s+(?:[а-яё]+\s+){1,2})по\s+(?:0,5|половин(?:к?е|ки))(?=\s*(?:$|[,.;:!?]|(?:и|а|плюс)\s))/g,function(m,a,n,w){ return a+out(num(n)/2)+w.trimEnd() });
    var EACH='по\\s+(\\d+(?:,\\d+)?)(?:\\s*(г|гр|грам+[а-я]*|мл|миллилитр[а-я]*)(?=[\\s,.;:!?]|$)|(?=\\s*(?:$|[,.;:!?]|(?:и|а|плюс)\\s)))',
        MEAS=/^(?:шт|штук|раза?$|кус|ломт|слайс|кружоч|стакан|банк|баноч|бутыл|порци|тарел|кружк|чашк|пач|пакет|коробк|плитк|ложк|ложеч|миск|пиал|бокал|рюм|горст|жмен|пригорш|щепот|доле?к|дольк|зубч|пуч|почат|веточ|головк)/,
        SIZE=/^(?:одинаков|(?:не)?полн|цел|(?:не)?больш|маленьк|огромн|тонк|толст|крупн|мелк|средн|хорош)[а-я]*[ыи][ех]$/,
        WHEN=/^(?:январ|феврал|марта|апрел|мая$|июн|июл|август|сентябр|октябр|ноябр|декабр|утра|вечер|дня|дней|день|ночи|час|минут|недел)/,
        fits=function(n,k){ return num(k)>=5&&num(n)>0&&num(n)<=20 }, tot=function(n,k,u){ return out(num(n)*num(k))+' '+(/^м/.test(u||'')?'мл':'г') },
        pcs=function(n,k){ return n+' шт ⊜'+String(num(k)) },
        /* «вода в 9 и в 12 по 250 мл», «в 13 и 19 рис по 200 г»: 12 и 19 — часы, а не двенадцать порций (24.12.2026) */
        clock=function(before){ return /(?:^|[\s,;:])(?:в|во|около|к)\s+(?:\d{1,2}(?::\d{2})?(?:\s*,\s*(?:и\s+)?|\s+и\s+)(?:(?:в|во|около|к)\s+)?)*$/.test(before) };
    /* «по 80 г две груши», «груши по 80 г две» — то же, что «две груши по 80 г»: раньше числа складывались, 82 г (24.12.2026) */
    s=s.replace(/((?:^|[,;.!?]|(?:^|\s)(?:утра|дня|вечера|ночи|утром|днем|вечером|завтрак|обед|ужин|полдник|перекус|сегодня|вчера)(?=\s))\s*(?:(?:и|а|я|мы|потом|еще|съел[аи]?|ел[аи]?|поел[аи]?|взял[аи]?)\s+)*)по\s+(\d+(?:,\d+)?)\s*(г|гр|грам+[а-я]*)\s+(\d{1,2})\s+([а-яё]{3,})(?=[\s,.;!?]|$)/g,function(m,a,k,u,n,w){
      return fits(n,k)&&num(n)>1&&!MEAS.test(w)&&!U2[w]&&!WHEN.test(w)?a+n+' '+w+' по '+k+' '+u:m });
    s=s.replace(/(^|\s)([а-яё]{3,})\s+по\s+(\d+(?:,\d+)?)\s*(г|гр|грам+[а-я]*)\s+(\d{1,2})(?:\s+(?:шт|штук[а-я]*))?(?=\s*(?:$|[,.;!?]|(?:и|а|плюс)\s))/g,function(m,a,w,k,u,n,off,all){
      return fits(n,k)&&num(n)>1&&!U2[w]&&!/\d\s*$/.test(all.slice(0,off))?a+w+' '+n+' по '+k+' '+u:m });
    s=s.replace(new RegExp('(^|\\s)(\\d{1,2})\\s+((?:[а-яё]+\\s+){1,4})'+EACH,'g'),function(m,a,n,w,k,u,off,all0){
      if(!fits(n,k)||clock(all0.slice(0,off)+a)) return m;
      var all=w.trim().split(/\s+/); if(all.some(function(x){ return WHEN.test(x) })) return m;                          // «в 9 утра по 100 г творога и ягод»
      var ms=function(x){ return !!x&&!!(U2[x]||MEAS.test(x)) },
          ws=all.filter(function(x,i){ return !(ms(x)||SIZE.test(x)&&ms(all[i+1])) });                 // «три больших куска хлеба»: размер куска не нужен, вес назван
      if(!ws.length) return a+(/^(?:шт|штук)/.test(all[0])?pcs(n,k):tot(n,k,u));                      // «груши 2 штуки по 150 г»; «два раза по 200 г творога», «две одинаковые горстки по 20»
      return a+ws.join(' ')+' '+(ws.length<all.length||/^м/.test(u||'')||/(^|\s)со?\s/.test(w)?tot(n,k,u):pcs(n,k)) });
    s=s.replace(new RegExp('(^|\\s)(\\d{1,2})\\s+'+EACH,'g'),function(m,a,n,k,u,off,all){
      if(!fits(n,k)||clock(all.slice(0,off)+a)) return m;
      return a+(/[а-яё]{3,}\s*$/.test(all.slice(0,off))&&!/^м/.test(u||'')?pcs(n,k):tot(n,k,u)) });    // «котлеты две по 90 г»; «три по 100 г гречки»
    s=s.replace(/(⊜[\d.]+)\s+(?=\d)/g,'$1, ');   // «две котлеты по 80 г два яйца» без запятой — две котлеты и два яйца, а не четыре котлеты
    s=s.replace(/(^|\s)(?:половин(?:а|у|ы|ка|ку|ки)|пол)(?=\s)/g,'$1 0,5').replace(/(^|\s)треть(?=\s)/g,'$1 0,33').replace(/(^|\s)четверт(?:ь|инк\S*)(?=\s)/g,'$1 0,25')
       .replace(/(^|\s)полтор[аы](?=\s)/g,'$1 1,5');
    /* «полбанана», «полпачки», «пол-литра», «полкило» */
    var exact=N.half_prefix_exact||[], stems=N.half_prefix_stems||[];
    s=s.replace(/(^|\s)пол-?([а-я]{3,})(?=[\s,.;:!?])/g,function(m,a,rest){
      var w='пол'+rest;
      if(/^литр(а|у|ы)?$/.test(rest)) return a+'500 мл';
      if(/^литров/.test(rest)) return m;
      if(/^кило/.test(rest)) return a+'500 г';
      if(U2[rest]) return a+'0,5 '+rest;                                         // «полтарелки», «полстакана», «полпорции» — половина меры
      if(exact.indexOf(w)>=0||stems.some(function(x){ return w.indexOf(x)===0 })) return m;
      return a+'0,5 '+rest });
    /* «стакан и ещё полстакана молока» — одна мера: 1,5 стакана (хвосты разборов, 22.11.2026) */
    s=s.replace(/(^|\s)(?:(\d+(?:,\d+)?)\s+)?([а-я]+)\s+и\s+(?:еще\s+)?(\d+(?:,\d+)?)\s+([а-я]+)(?=\s)/g,function(m,a,n1,w1,n2,w2){
      return U2[w1]&&U2[w1]===U2[w2]?a+out((n1?num(n1):1)+num(n2))+' '+w2:m });
    /* «несколько ложек сметаны» — три меры с «≈»; «12 яиц», «15 конфет» — штуки при любом числе (слова — numbers.count_words) */
    s=s.replace(/(^|\s)несколько\s+([а-я]+)(?=\s)/g,function(m,a,w){ return U2[w]?a+'≈ 3 '+w:m });
    if(CNT) s=s.replace(CNT,function(m,a,n){ return +n>10?a+n+' шт ':m });
    /* диапазон: середина и «≈» */
    function mid(a,b){ a=num(a); b=num(b); return a<b&&b<=a*4?out((a+b)/2):null }
    s=s.replace(/(^|\s)от\s+(\d+(?:,\d+)?)\s+до\s+(\d+(?:,\d+)?)(?=\s)/g,function(m,p,a,b){ var x=mid(a,b); return x?p+'≈ '+x:m });
    /* «200 г или 250», «стакан или полтора»: мера одна на оба числа. Пишется середина, под записью вопрос с двумя кнопками
       (законы бота, 23.12.2026: из двух названных чисел не выбирает); «ну или 250» — поправка, она раньше, в bot.js */
    s=s.replace(/(^|\s)(стакан|кружк[ау]|чашк[ау]|тарелк[ау]|кусок|кусочек|ломтик|ложк[ау]|порци[яю]|штук[ау]|банк[ау]|бутылк[ау])\s+или\s+(\d+(?:,\d+)?)(?=\s)(?!\s*(?:г|гр|грам+[а-я]*|мл|кг|л|литр[а-я]*)(?=\s))/g,'$11 или $3 $2');
    s=s.replace(/(\d+(?:,\d+)?)\s*(г|гр|грам+[а-я]*|мл|мил+илитр[а-я]*|кг|шт|штук[аи]?)\s+или\s+(\d+(?:,\d+)?)(?=\s)(?!\s*(?:%|процент|\d))/g,function(m,a,u,b){ return a+' или '+b+(new RegExp('^\\s*'+u+'(?=\\s)').test(s.slice(s.indexOf(m)+m.length))?'':' '+u) });
    s=s.replace(/(\d+(?:,\d+)?)\s*([–—-]|\sили\s)\s*(\d+(?:,\d+)?)(?![\d:])(?!\s*[–—-]\s*\d)/g,function(m,a,how,b){ var x=mid(a,b); if(x&&/или/.test(how)) PAIRS[num(x)]=[num(a),num(b)]; return x?'≈ '+x:m });
    /* названный объём посуды важнее меры: «2-литровая бутылка», «пол-литровая кружка» */
    var cont='(?:'+(NV.containers||[]).map(rx).join('|')+')[а-я]*';
    s=s.replace(new RegExp('(\\d+(?:,\\d+)?)\\s*-?\\s*х?\\s*-?\\s*литров[а-я]*\\s+'+cont,'g'),function(m,n){ return out(num(n)*1000)+' мл' });
    Object.keys(NV.adjectives||{}).sort(function(a,b){ return b.length-a.length }).forEach(function(k){
      s=s.replace(new RegExp('(?:(\\d+(?:,\\d+)?)\\s+)?'+rx(k).replace('-','-?')+'[а-я]*\\s+'+cont,'g'),function(m,n){ return out((n?num(n):1)*NV.adjectives[k])+' мл' }) });
    /* блюдо из частей, которого нет в базе: «бутерброд с сыром» — хлеб 50 г и сыр 25 г (решение Астамура 17.11.2026); есть такое блюдо в базе — берётся оно */
    COMP.forEach(function(c){
      if(c.offer) return;
      s=s.replace(new RegExp('(^|\\s)(?:(\\d+(?:,\\d+)?)\\s+)?(?:'+c.said+')(?:\\s+(\\d+(?:,\\d+)?)\\s*(г|гр|грам+[а-я]*|шт[а-я]*)(?=[\\s,.;!?]|$))?','g'),function(m,a,n,gr,un,at,s0){
        if(hasDish(c.dish)) return m;
        /* «бутерброд с сыром и маслом» — добавка не одна: разложит разбор блюд, иначе «сыр и маслом» становился сыром в масле, а масло терялось */
        if(/\sс\s/.test(m)&&/^\s*(?:,|и|плюс)\s+(?:с\s+|со\s+)?[а-я]{3,}(?:ом|ем|ой|ей|ью|ами|ями)(?=[\s,.;!?]|$)/.test(s0.slice(at+m.length))) return m;
        var tot=c.parts.reduce(function(t,x){ return t+x.g },0), k=!gr?(n?num(n):1):/^шт/.test(un)?num(gr):num(gr)/tot;   // «бутерброд с сыром 2 шт» — два бутерброда
        return a+c.parts.map(function(x){ return x.search+' ≈ '+out(Math.round(x.g*k))+' г' }).join(', ')+',' });
    });
    /* «2 банки по 250 г»; «полпачки творога, пачка 180 г» */
    var PK='(пачк|пачеч|банк|баноч|бутыл|упаков|плитк|пакет|коробк|кружк)', UN='(г|гр|грам+[а-я]*|мл|мил+илитр[а-я]*|л|литр[а-я]*|кг|кило[а-я]*)';
    function grams(v,u){ v=num(v); return /^(кг|кило)/.test(u)||/^(л|литр)/.test(u)?v*1000:v }
    function unitWord(u){ return /^(мл|миллилитр|л$|литр)/.test(u)?'мл':'г' }
    s=s.replace(new RegExp('(\\d+(?:,\\d+)?)\\s+'+PK+'[а-я]*\\s+по\\s+(\\d+(?:,\\d+)?)\\s*'+UN+B1,'g'),function(m,n,pk,v,u){ return out(num(n)*grams(v,u))+' '+unitWord(u) });
    var dm=new RegExp('[\\s,]+(?:(?:на|в)\\s+)?'+PK+'[а-я]*\\s+(?:весит\\s+|это\\s+|была?\\s+|на\\s+)?(\\d+(?:,\\d+)?)\\s*'+UN+B1).exec(s);
    if(dm){
      var stem=dm[1], before=s.slice(0,dm.index), um=new RegExp('(?:(\\d+(?:,\\d+)?)\\s+)?'+stem+'[а-я]*').exec(before);
      if(um){ var q=um[1]?num(um[1]):1;
        s=before.slice(0,um.index)+out(q*grams(dm[2],dm[3]))+' '+unitWord(dm[3])+before.slice(um.index+um[0].length)+' '+s.slice(dm.index+dm[0].length) }
    }
    /* часть от целого и остаток (разбор отчёта GPT, тема Т2, решение Астамура 25.11.2026):
       «пачка 200 г, я от неё одну пятую съела» — 40 г; «половину отлил, остальное выпил» — другая половина;
       «сыр был 160 г, … у оставшегося куска 117» — 43 г; «две горстки по 20» — 40 г, «от пачки в 120 г» — откуда взято, не съедено;
       «тарелка пустая 180 г, с кашей 480, после еды с остатком 230» — 250 г */
    var FR={'0,67':2/3,'0,33':1/3};
    var vessel='(?:'+(D.weighing?D.weighing.vessel:'(?!)')+')', weight='(\\d+(?:,\\d+)?)\\s*(?:грамм[а-я]*|гр|г)?', sep='\\s*,?\\s+';
    // Два показания весов с одной посудой. После еды вычитается вес с остатком.
    function net(match,food,total,tare){
      return num(total)>num(tare)?' '+food+' '+out(num(total)-num(tare))+' г ':match;
    }
    s=s.replace(new RegExp('(?:взвесил[аи]?\\s+)?('+vessel+') с ([а-я]+) '+weight+sep+'(?:пуст[а-я]+ )?('+vessel+') (?:весит )?'+weight+B1,'g'),
      function(m,v,food,total,empty,tare){ return v.slice(0,4)===empty.slice(0,4)?net(m,food,total,tare):m });
    s=s.replace(new RegExp(weight+' (?:вместе )?с ('+vessel+')'+sep+'(?:пуст[а-я]+ )?('+vessel+') (?:весит )?'+weight+B1,'g'),
      function(m,total,v,empty,tare){ return v.slice(0,4)===empty.slice(0,4)?net(m,'',total,tare):m });
    s=s.replace(new RegExp(vessel+' пуст[а-я]+ '+weight+sep+'с ([а-я]+) '+weight+'(?:'+sep+'(?:после еды )?с остатком '+weight+')?'+B1,'g'),
      function(m,tare,food,total,remaining){ return net(m,food,total,remaining||tare) });
    s=s.replace(/(?:отпил[аи]?\s+)?(0,\d+)\s+от\s+(\d+(?:,\d+)?)\s*(мл|г)(?=\s)/g,function(m,f,total,u){
      return out(Math.round(num(total)*(FR[f]||num(f))))+' '+u });
    s=s.replace(/(\d+(?:,\d+)?)\s*(мл|г)\s+([^,.;!?\d]+?)\s+но\s+(?:выпил[аи]?|съел[аи]?)\s+(?:ровно\s+)?(0,\d+)(?=[\s,.!?]|$)/g,function(m,total,u,food,f){
      return food+' '+out(Math.round(num(total)*(FR[f]||num(f))))+' '+u });
    // Указанная доля относится к взвешенной упаковке, в том числе после запятой.
    s=s.replace(/(\d+(?:,\d+)?)\s*(г|мл)\s*,?\s+(?:я\s+)?(?:(?:съел[аи]?|выпил[аи]?)\s+(0,\d+)|(0,\d+)\s+(?:съел[аи]?|выпил[аи]?))(?=[\s,.!?]|$)/g,
      function(m,total,u,after,before){ var f=after||before;return out(Math.round(num(total)*(FR[f]||num(f))))+' '+u });
    /* «киви четыре, хотя одно ещё лежит, съела три» — три: лежит, осталось — не съедено */
    s=s.replace(/(^|\s)(\d+)\s*,?\s+(?:хотя\s+|но\s+)?(\d+)\s+(?:еще|ещё)\s+(?:лежит|лежат|осталось|остался|осталась|остались)(?:\s*,?\s+(?:съел[аи]?|съели)\s+(\d+))?(?=[\s,.;!?]|$)/g,function(m,a,n,k,e){
      var v=num(n)-num(k); if(!(v>0)) return m; return a+(e&&num(e)!==v?e:out(v)) });
    s=s.replace(/(^|\s)(\d+(?:,\d+)?)\s*(г|гр|грам+[а-я]*|мл|мил+илитр[а-я]*)(?=\s)((?:\s+(?!(?:и|а|потом|плюс)\s)[^\s\d,.;]+){0,6}?)\s+(0,\d+)((?:\s+[^\s\d,.;]+){0,3})(?=[\s,.;!?]|$)/g,function(m,a,n,u,mid,f,tail){
      var k=FR[f]||num(f); if(!(k>0&&k<1)) return m;
      var TW=/^(?:съел[аи]?|выпил[аи]?|отпил[аи]?|отъел[аи]?|поел[аи]?|отлил[аи]?|вылил[аи]?|оставил[аи]?|убрал[аи]?|отложил[аи]?|отдал[аи]?|его|ее|нее|него|их|них|банки|пачки|пакета|бутылки|упаковки|коробки|обратно|остальное|я)$/,
          VB=/(^|\s)(?:съел|выпил|отпил|отъел|поел|отлил|вылил|оставил|убрал|отложил|отдал)[аи]?(?=\s|$)/, tw=tail.trim().split(/\s+/).filter(Boolean);
      if(!tw.length||!tw.every(function(x){ return TW.test(x) })||!VB.test(mid+' '+tail)) return m;
      if(/^\s*(?:отлил|отлила|вылил|вылила|оставил|оставила|убрал|убрала|отложил|отложила|отдал|отдала)(?=\s|$)/.test(tail)) k=1-k;
      mid=mid.split(/\s+/).filter(function(x){ return x&&!TW.test(x)&&!/^(от|у)$/.test(x) }).join(' ');   // «я от неё», «отлил обратно» — уже учтено в граммах
      return a+out(Math.round(num(n)*k))+' '+(/^м/.test(u)?'мл':'г')+(mid?' '+mid:'')+(VB.test(mid+' '+tail)&&/(съел|выпил|отпил|поел|отъел)/.test(mid+' '+tail)?' съела':'') });
    s=s.replace(/(^|\s)(\d+(?:,\d+)?)\s*(г|гр|грам+[а-я]*|мл)(?=\s)([^\d]{0,80}?)\s(?:у\s+)?(?:оставш[а-я]*|остат(?:ок|ка|ком)|осталось|остался|осталась)((?:\s+[а-я]+){0,2}?)\s+(\d+(?:,\d+)?)(?:\s*(?:г|гр|грам+[а-я]*|мл))?(?=[\s,.;!?]|$)/g,function(m,a,n,u,mid,w,b){
      if(/(^|\s)(?:с|со)\s*$/.test(mid)) return m;
      return num(b)<num(n)?a+out(num(n)-num(b))+' '+u+' ':m });
    s=s.replace(/(^|\s)(?:тарелк[а-я]*\s+)?пуст[а-я]*\s+\d+(?:,\d+)?\s*(?:г|гр|грам+[а-я]*)?\s+(?:с|со)\s+([а-я]+)\s+(\d+(?:,\d+)?)\s*(?:г|гр|грам+[а-я]*)?\s+(?:после\s+еды\s+)?(?:с\s+)?остат[а-я]*\s+(\d+(?:,\d+)?)(?:\s*(?:г|гр|грам+[а-я]*))?(?=[\s,.;!?]|$)/g,function(m,a,w,x,y){
      return num(y)<num(x)?a+w+' '+out(num(x)-num(y))+' г ':m });
    s=s.replace(/(^|\s)от\s+(?:пачк|упаковк|банк|пакет|коробк)[а-я]*\s+(?:в|на)?\s*\d+(?:,\d+)?\s*(?:г|гр|грам+[а-я]*|мл)(?=\s)(?=.*\d)/g,'$1');
    s=s.replace(/(^|\s)(\d+)((?:\s+[а-я]+(?:ые|ых|ие|их))?)\s+(горст[а-я]*|ложк[а-я]*|кусоч[а-я]*|кусок|куска|кусков|ломтик[а-я]*)\s+по\s+(\d+(?:,\d+)?)(?:\s*(?:г|гр|грам+[а-я]*))?(?=[\s,.;!?]|$)/g,function(m,a,n,adj,u,k){
      return num(n)<=20?a+out(num(n)*num(k))+' г':m });
    /* «яичница из 2 яиц» — два жареных яйца */
    s=s.replace(/(?:яичниц[а-я]*|глазунь[а-я]*)\s+из\s+(\d+)\s+яиц[а-я]*/g,'$1 яйца жареные');
    /* «омлет из двух яиц» — омлет весом около 60 г на яйцо (яйцо и немного молока), а не яйцо отдельно (хвосты разборов, 22.11.2026) */
    s=s.replace(/(омлет[а-я]*)\s+из\s+(\d+)\s+яиц[а-я]*/g,function(m,w,n){ return w+' ≈ '+(num(n)*60)+' г' });
    /* «маленькая тарелка борща» — две трети тарелки (sizes.small_dish) */
    var SD=(D.sizes||{}).small_dish;
    if(SD) s=s.replace(new RegExp('(^|\\s)(?:(\\d+(?:,\\d+)?)\\s+)?(?:'+SD.words.join('|')+')[а-я]*\\s+((?:'+SD.units.join('|')+')[а-я]*)','g'),function(m,a,n,u){ return a+out((n?num(n):1)*SD.factor)+' '+u });
    /* толщина рядом с мерой — не продукт: «три тонких ломтика» */
    s=s.replace(/(^|\s)(?:тонк|толст)[а-я]*\s+(?=(?:ломт|кус|кружоч|слайс|дольк|колец|кольц)[а-я]*)/g,'$1');
    /* отдельный продукт со своим количеством: «чай с 2 ложками сахара», «борщ 300 г со сметаной 20 г», «мёд в чай».
       Ложки добавки и вес в конце — блюдо «А с Б»: «творог с двумя ложками мёда 200 г» — 200 г всего блюда, а не мёда (решение Астамура 22.11.2026) */
    s=s.replace(/\sсо?\s+(?=\d+(?:,\d+)?\s+[а-я])(?!\d+(?:,\d+)?\s*(?:%|процент))/g,function(m,off,all){ return SPOONTOT.test(all.slice(off+m.length))?m:', ' });
    s=s.replace(/(\d+(?:,\d+)?\s*(?:г|гр|грам+[а-я]*|мл)\s+)со?\s+(?=[а-я]+\s+\d)/g,'$1, ');
    /* «200 г гречки с маслом 10 г» — то же, что «гречка 200 г с маслом 10 г»: оба веса названы, спрашивать не о чем (24.12.2026) */
    s=s.replace(/((?:^|[,;.!?]|(?:^|\s)(?:утра|дня|вечера|ночи|утром|днем|вечером|завтрак|обед|ужин|полдник|перекус|сегодня|вчера)(?=\s))\s*(?:(?:и|а|я|мы|потом|еще|съел[аи]?|ел[аи]?|поел[аи]?|выпил[аи]?|взял[аи]?)\s+)*\d+(?:,\d+)?\s*(?:г|гр|грам+[а-я]*|мл)\s+(?:(?!(?:и|а|или|плюс|потом|еще|на|в|во|из|без|с|со|по|к|за|от)\s)[а-я-]+\s+){1,3}?)со?\s+(?!кож|кост|корк|корок|шкур|скорлуп|хвост|вет[ко]|остатк)(?=(?:[а-я-]+\s+){1,2}?\d+(?:,\d+)?\s*(?:г|гр|грам+[а-я]*|мл)(?=[\s,.;!?]|$))/g,'$1, ');
    /* «молоко в кофе 50 мл» — 50 мл молока, а не кофе; уже названный напиток второй раз не пишется (хвосты разборов, 22.11.2026) */
    /* «сколько калорий в кофе» — вопрос о кофе, а не добавка к нему */
    if(!/^\s*(?:а\s+)?(?:сколько|какое количество|много ли|мало ли|есть ли)\s/.test(s))
    s=s.replace(/\sв\s+(чай|кофе|какао|кашу|суп)(?:\s+(\d+(?:,\d+)?\s*(?:г|гр|грам+[а-я]*|мл)))?(?=[\s,.;!?])/g,function(m,d,q,off,all){
      var seen=q&&new RegExp('(^|\\s)'+d.slice(0,3)).test(all.slice(0,off));
      return (q?' '+q:'')+(seen?'':', '+d) });
    /* состав после веса блюда: «салат 250 г, там огурцы, помидоры…» — записывается блюдо, части не дублируются */
    s=s.replace(/(\d\s*(?:г|гр|грам+[а-я]*|мл)\s*),?\s+(?:там|в составе|внутри|состав)\s+[^.;!?]*/g,'$1 ');
    /* «стебли 5 г выбросил» — несъедобный остаток: вычитается один раз */
    s=s.replace(/(?:стебл|ножк|хвостик|черешк)[а-я]*\s+(\d+(?:,\d+)?)\s*(?:г|гр|грам+[а-я]*)?\s+(?:выбросил|убрал|отрезал|срезал)[а-я]*/g,'кожура $1 г');
    /* поправки внутри фразы */
    /* «ой, не сто, а сто пятьдесят грамм риса» — в начале диктовки; «груша не 200, а 180» остаётся поправкой записи */
    s=s.replace(/^(\s*(?:(?:ой|ах|ну|так|блин|нет)[\s,]+)*)не\s+\d+(?:,\d+)?\s*(?:[а-я.]+\s*)?,?\s+а\s+(?=\d)/,'$1');
    s=s.replace(CORR,function(m,a){ return a+', нет, ' });
    /* Meal 34.13 · поправка посреди фразы: «поправка», «оговорка», «стоп», «перепутал наоборот», «не то сказал», «хотя» — как «вернее»,
       но только после уже названного числа (в начале фразы «стоп» — не поправка) и если дальше что-то сказано. «Двести с небольшим, ну запиши двести» — число заменяет число */
    if(CORRM) s=s.replace(CORRM,function(m,a,off,all){ return /\d/.test(all.slice(0,off))&&/[а-я0-9]/.test(all.slice(off+m.length))?a+', нет, '+(/\sне$/.test(m)?'не ':''):m });
    s=s.replace(/,\s*нет,\s*не\s+[а-я]{3,}\s+(?=[а-я]{3,})/g,', нет, ');   // «хотя не суп, бульон грибной» — назван новый продукт
    s=s.replace(/(^|\s)([а-я]{3,})\s+(?:оставил|оставила|оставили|не стал[аи]?\s+есть)(?=[\s,.;!?]|$)/g,function(m,a,w){ return U2[w]||/^(последн|остальн|половин|треть|четверт)/.test(w)?m:a });   // «желток съела, белок оставила» — оставленное не съедено
    if(CORRN) s=s.replace(CORRN,function(m,a,off,all){ return /\d/.test(all.slice(0,off))?a+', нет, ':m });
    /* после поправки: «нет, 5 грамм это сыр» — сыр 5 г; «два с половиной это дома» — пояснение, не еда (Т1, 25.11.2026) */
    s=s.replace(/(,\s*нет,\s*)(\d+(?:,\d+)?\s*(?:г|гр|грам+[а-я]*|мл))\s+это\s+([а-я]{3,})(?=[\s,.;!?]|$)/g,'$1$3 $2');
    s=s.replace(/(?:\s(?:\d+(?:,\d+)?\s+)?)это\s+(?:дома|обычно|раньше|на работе|у мамы)(?=[\s,.;!?]|$)/g,function(m,off,all){ return /,\s*нет,/.test(all.slice(0,off))?' ':m });
    s=s.replace(/(^|[\s,])нет[\s,]+(?:нет[\s,]+)+/g,'$1нет, ');
    /* своя доля рядом с чужой (Т6, 25.11.2026): в дневник — только то, что съел сам */
    var WHO='сыном|дочкой|дочерью|мужем|женой|ребенком|детьми|братом|сестрой|мамой|папой|внуком|внучкой|другом|подругой';
    s=s.replace(new RegExp('(^|\\s)(доел[аи]?|съел[аи]?)\\s+за\\s+(?:'+WHO+')(?=[\\s,.;!?])','g'),'$1$2');   // «доел за сыном 35 г риса» — 35 г мои
    s=s.replace(/[,\s]+(?:а\s+)?(?:остальн\S*|другие|других)\s+(?:жена|муж|дети|ребенок|сын|дочь|дочка|брат|сестра|мама|папа|гости)\s+(?:забрал\S*|съел\S*|доел\S*|взял\S*|унес\S*|унёс\S*)(?=[\s,.;!?]|$)/g,' ');
    s=s.replace(/(^|\s)(?:взяли|взял[аи]?|купили|было|лежало|лежали)\s+(\d+)\s+(?:одинаков\S*\s+)?([а-я]{3,})\s+(1|\d+)\s+(съел\S*|доел\S*)/g,'$1$4 $3 $5');   // «взяли три груши, одну съел я» — одна
    s=s.replace(/(^|\s)(брату|сестре|мужу|жене|сыну|дочке|дочери|маме|папе|другу|подруге|детям|ребенку)\s+((?:\S+\s+){0,2}?[^\s,]+)\s+(себе|мне)(?=\s)/g,'$1$2 $3, $4');   // «брату латте, себе американо»
    s=s.replace(/(^|\s)(?:каждый|каждая|каждому)\s+(?:сво[её]|свой|свою\s+)?\s*по\s+(чашк|стакан|кружк|бокал)[а-я]*(?=[\s,.;!?]|$)/g,function(m,a,u){ return a+'1 '+{'чашк':'чашка','стакан':'стакан','кружк':'кружка','бокал':'бокал'}[u] });
    s=s.replace(/(^|\s)(?:а\s+)?я\s+у\s+(?:нее|неё|него|них|сына|дочки|дочери|мужа|жены|брата|сестры|ребенка)\s+(?:попробовал\S*|взял\S*|съел\S*|отъел\S*|откусил\S*)(?=\s)(\s+\d)?/g,function(m,a,d){ return ', мне'+(d||' 1') });   // «дочке творог 120 г, а я у неё попробовал чайную ложку»
    s=s.replace(/[,\s]+но\s+перепутал\S*\s+(?:тарелк\S*|порци\S*|миск\S*)(?=[\s,.;!?]|$)/g,' ');
    s=s.replace(/(^|\s)(жарил|готовил|варил|пекл|тушил)\S*\s+(мужу|жене|детям|сыну|дочке|маме|папе|брату|сестре|гостям|ребенку)\s+([а-я]{3,})\s+и\s+пока\s+\S+\s+(?:\d+\s+)?(?:уже\s+)?(?:обжаренн\S*\s+|жарен\S*\s+|готов\S*\s+)?(?:кружоч\S*\s+|кусоч\S*\s+|ломтик\S*\s+|штук\S*\s+)?(съел\S*|попробовал\S*)\s+(?:всего\s+)?(\d+(?:,\d+)?)\s*(?:г|гр|грам\S*)(?=[\s,.;!?]|$)/g,function(m,a,v,r,x,e,g){
      return a+r+' '+x+', мне '+x+' '+{'жарил':'жареные','готовил':'','варил':'вареные','пекл':'печеные','тушил':'тушеные'}[v]+' '+g+' г' });   // «жарила мужу кабачки и пока жарила, два кружочка съела, всего 22 г»
    /* банка: «на банке нетто 185 г, без жидкости 130, съел всю рыбку, сок не пил» — 130 г без жидкости */
    s=s.replace(/(^|\s)на\s+банке\s+(?:нетто\s+|написано\s+)?\d+(?:,\d+)?\s*(?:г|гр|грам\S*)(?=[\s,.;!?])/g,'$1');
    s=s.replace(/(^|\s)без\s+(жидкости|сока|рассола|масла|заливки)\s+(\d+(?:,\d+)?)(?!\s*(?:г|гр|грам|мл|\d|,\d))/g,'$1$3 г без $2');
    s=s.replace(/(^|\s)(съел\S*|доел\S*)\s+(?:всю\s+|всё\s+|все\s+)?(?:рыбк\S*|рыбу|мякоть)(?=[\s,.;!?]|$)/g,function(m,a,v,off,all){ return /(?:^|\s)(?:без (?:жидкости|сока|рассола|масла|заливки)|консерв\S*|в (?:собственном|своем|своём) соку|нетто|на весах|кожур\S*|кост[ьи]|косточ\S*)(?=[\s,.;!?])/.test(all.slice(0,off))?a+v:m });   // только у банки и у веса с кожурой: «съел рыбу варёную 90 г» — сама рыба (23.12.2026)
    s=s.replace(/[,\s]+(?:а\s+)?(?:сок|жидкость|рассол|сироп|заливк\S*)\s+не\s+(?:пил\S*|ел\S*|стал\S*|трогал\S*)(?=[\s,.;!?]|$)/g,' ');
    /* продукт по случайному слову не подставляется (Т7, 25.11.2026) */
    s=s.replace(/(^|\s)по\s+половинк[а-я]*\s+([а-яё]+\s+)?([а-яё]{3,})\s+и\s+([а-яё]+\s+)?([а-яё]{3,})(?=[\s,.;!?]|$)/g,'$1 0,5 $2$3 и 0,5 $4$5');   // «по половинке красного яблока и зелёной груши»
    s=s.replace(/(^|\s)(?:красн|зелен|зелён|желт|жёлт)[а-я]*\s+(?=(?:яблок|груш)[а-я]*(?=[\s,.;!?]|$))/g,'$1');   // цвет яблока и груши — не сорт
    s=s.replace(/((?:,\s*|\s)нет[,\s]+)это\s+(?:сух|сыр)[а-я]*\s+(?:был[аио]?\s+)?(?:я\s+)?/g,'$1');   // «макароны 60 г, нет, это сухие были, я готовых съел 140»
    s=s.replace(/(^|\s)до\s+(\d+(?:,\d+)?\s+(?:половник|ложк|стакан|тарел|чашк|кружк|кус|штук|порци)\S*)/g,'$1$2').replace(/(\d+(?:,\d+)?\s+[а-я]+)\s+всего(?=[\s,.;!?]|$)/g,'$1').replace(/(,\s*нет,\s*)сейчас\s+/g,'$1');   // «нет, сейчас налил до двух половников всего»
    s=s.replace(/((?:^|\s)(?:\d+(?:,\d+)?\s+)?(?:ложк|ложек|ложечк|кусоч|кусок|кусочк|стакан|чашк|порци|немного|пару|грамм|г|ст\.?\s*л|чл|стл)[а-я.]*\s+)(?:того|этого|той|этой|тех|этих)\s+([а-я]{3,})(?:\s+(?:ну\s+)?[а-я]+(?:ого|его|ой|ей|ых|их))?(?:\s+(?:1|одного|одной)\s+из\s+(?:этих|тех|двух|2)(?:\s+2)?)?(?=[\s,.;!?]|$)/g,'$1$2 ⁇');   // «того соуса, красного, одного из этих двух» — какой именно, не сказано: вопрос
    /* «мандарины два мелких и один большой, все три без весов» — две записи разного размера (разбор отчёта GPT, 25.11.2026) */
    s=s.replace(/(^|\s)([а-я]{3,})\s+(\d+)\s+((?:мелк|маленьк|средн|больш|крупн)\S*)\s+и\s+(\d+)\s+((?:мелк|маленьк|средн|больш|крупн)\S*)(?:\s+(?:все|всего)\s+\d+)?(?:\s+без\s+вес\S*)?(?=[\s,.;!?]|$)/g,'$1$3 $4 $2 и $5 $6 $2');
    /* тара на весах: «яблоко 150 г с салфеткой 3 г» — 147 г */
    s=s.replace(/(\d+(?:,\d+)?)\s*(?:г|гр|грам\S*)\s*,?\s*(?:вместе\s+)?(?:(?:с|со|и)\s+)?(?:салфетк|бумажк|пакет|упаковк|контейнер|фольг|пергамент)[а-я]*\s+(\d+(?:,\d+)?)\s*(?:г|гр|грам\S*)(?=[\s,.;!?]|$)/g,function(m,a,b){ var d=num(a)-num(b); return d>0?out(d)+' г':m });
    /* многословные меры → одно слово */
    MW.forEach(function(r){ s=s.replace(r.re,function(m,a,tail){ return a+r.to+(r.keep?tail:'') }) });
    /* «стакан с четвертью», «ложка с половиной» */
    s=s.replace(/(^|\s)([а-я]+)\s+с\s+(половиной|четвертью)(?=[\s,.;!?])/g,function(m,a,w,k){ return U2[w]?a+(k==='половиной'?'1,5 ':'1,25 ')+w:m });
    /* размеры другими словами: «мелкий огурец», «огромное яблоко» */
    var SZ=(D.sizes||{}).say_as||{}; Object.keys(SZ).forEach(function(k){ s=s.replace(phrase(SZ[k]),function(m,a){ return a+k }) });
    /* пустышки, приблизительность, наполнение, количество без числа */
    s=s.replace(/(^|\s)(?:плюс[\s-]+минус)\s+\d+(?:,\d+)?(?:\s*(?:г|гр|грам+[а-я]*|мл))?(?=[\s,.;!?])/g,'$1≈ ');
    s=s.replace(APPROX,function(m,a){ return a+'≈' });
    s=s.replace(/(^|[\s,])типа(?=\s)/g,'$1≈');
    FACT.forEach(function(r){ s=s.replace(r.re,function(m,a){ return a+r.mark }) });
    if(SPLIT) s=s.replace(SPLIT,function(m,a){ return a+', ' });
    if(EATRE) s=s.replace(EATRE,function(m,a){ return a+'⊙' });   // «съел», «поела» — пометка: дальше то, что человек съел сам
    s=s.replace(DROP,function(m,a){ return a });
    s=s.replace(DROP,function(m,a){ return a });
    s=unitSwap(s);   // «сорок штук, господи, граммов сорок» — после того как убраны вставки
    VAGUE.slice().sort(function(a,b){ return 0 }).forEach(function(v){ s=s.replace(phrase(v.forms),function(m,a){ return a+v.mark }) });
    /* «щедро посыпал сыром»: пометка количества остаётся при продукте, который назван после глагола */
    s=s.replace(/([≈▽◇△])\s*,\s*(?=[а-я])/g,', $1 ');
    /* «ложка сахара» в чай или кофе — чайная */
    if(/(^|\s)(чай|чая|чаю|чае|кофе|какао|капучино|латте|американо|эспрессо|раф|матча|цикорий)(?=[\s,.])/.test(s)&&/сахар/.test(s)&&!/столов/.test(s)) s=s.replace(/(^|\s)(ложк[а-я]*)(?=\s)/g,'$1чайная $2');
    /* другие названия и уменьшительные */
    var skip=new RegExp('(?:^|[\\s,])(?:'+(D.alias_skip_after||[]).join('|')+')\\s*$');
    var skipStem=new RegExp('(?:^|[\\s,])(?:'+(D.alias_skip_after_stems||['~']).join('|')+')[а-я]*\\s*$');
    var OWN=ownHeads();
    ALIASES.forEach(function(r){ var mine=ownFor(r,OWN); s=s.replace(r.re,function(m,a,off,all){ var before=s.slice(0,off)+a;
      if(mine){ var said=m.slice(a.length).trim(); return a+(mine.length===1&&!sameWords(said,mine[0])?mine[0]:said) }   // свой продукт человека с этим названием — первым: «сырники» не становятся «оладьями творожными»
      if(r.sk&&r.sk.test(before+'«»'+all.slice(off+m.length))) return m;   // «блин, съел два яйца» — восклицание, а не блины
      return skip.test(before)||(m.trim().indexOf(' ')<0&&skipStem.test(before))?m:a+r.to }) });
    s=s.replace(/\u0001(.)/g,function(m,c){ return keep[c.charCodeAt(0)-0x2460] });
    return s.replace(/\s+/g,' ').replace(/(\s,)+/g,',').replace(/^[\s,]+/,'').trim();
  }

  /* свои продукты человека, названные словом из словаря («Сырники», «Сырники мамины»): такое слово не переводим в название базы, синоним — в своё название.
     Только простое название, без «с …», «под …», «в …»: «Селёдка под шубой» — блюдо, а не селёдка (24.11.2026) */
  function stemEq(a,b){ var n=Math.min(a.length,b.length), k=0; while(k<n&&a[k]===b[k]) k++; return k===a.length&&k===b.length||k>=4&&k>=n-2 }
  function sameWords(a,b){ var x=a.split(' '), y=b.split(' '); return x.length===y.length&&x.every(function(w,i){ return stemEq(w,y[i]) }) }
  function ownHeads(){
    var foods=typeof DB!=='undefined'&&DB&&DB.foods||[];
    return foods.filter(function(f){ return f&&f.n&&!f.supplement }).map(function(f){ return nz(f.n).replace(/[^a-zа-я0-9\s-]+/g,' ').replace(/\s+/g,' ').trim() })
      .filter(function(n){ var w=n.split(' '); return n&&w.length<=3&&!w.some(function(x){ return /^(с|со|под|в|во|на|из|без|и|для|по)$/.test(x) }) });
  }
  function ownFor(r,own){
    var hit=[]; own.forEach(function(n){ var w=n.split(' ');
      r.forms.forEach(function(f){ var k=f.split(' ').length, h=w.slice(0,k).join(' '); if(k<=w.length&&w.length-k<=1&&sameWords(f,h)&&hit.indexOf(h)<0) hit.push(h) }) });
    return hit.length?hit:null;
  }
  var CI=D&&D.cooked_intake, methods={};
  if(CI) Object.keys(CI.methods).forEach(function(method){
    CI.methods[method].forEach(function(verb){ methods[nz(verb)]=method })
  });
  // Снимаем только распознанное обстоятельство. Неизвестное название и
  // количество перед глаголом остаются у обычного разбора продуктов.
  var story=D&&D.intake_story, storyRx={};
  if(story) Object.keys(story).forEach(function(k){
    if(typeof story[k]==='string') storyRx[k]=new RegExp(story[k]);
  });
  var qualifiers=story?story.qualifiers.map(function(r){return [new RegExp(r[0]),r[1]]}):[];
  function storyFoodLookup(raw){
    var text=nz(raw).trim(), source=storyRx.recipe.exec(text);
    return !storyRx.comparison.test(text)&&!storyRx.provided.test(text)&&!(source&&source.index===0);
  }
  function intakeStory(raw){
    if(!story||typeof raw!=='string'||/[?;:<>\n]/.test(raw)) return raw;
    var R=storyRx, original=nz(raw).trim().replace(/[.!]+$/,'').replace(/\s+/g,' '), t=original;
    if(R.empty_command.test(t))return t.split(' ')[0];
    t=t.replace(R.lead,'');
    var guardText=t.replace(R.guard_exception,'');
    if(R.guard.test(guardText))return raw;
    if(R.ate.test(t))t=t.replace(R.recall_lead,'');
    var negative=R.negative_ate.exec(t), offset=negative?negative[0].length:0;
    var ate=R.ate.exec(t.slice(offset));
    if(ate)ate.index+=offset;
    // Действие другого человека допускается лишь в конструкции «мама
    // приготовила … я съел». Съевший и его порция должны быть однозначны.
    var supplied=ate&&R.provided.exec(t);
    if(supplied){
      var prefix=t.slice(supplied[0].length,ate.index).trim().replace(R.supply_connector,'').replace(/[,.]+$/,'');
      var verb=ate[1], amount=t.slice(ate.index+ate[0].length).trim().replace(R.my_share,'');
      if(R.provider_subject.test(t)&&!ate[0].trim().includes(' ')&&R.same_gender.test(supplied[0].trim()+' '+verb))return raw;
      if(R.foreign.test(prefix+' '+amount))return raw;
      var food=prefix.replace(R.group_share,'');
      if(!R.food_head.test(food))return raw;
      if(!amount||amount.split(' ').every(function(w){return R.measure.test(w)})) t=food+' '+verb+' '+amount;
      else return raw;
    }else if(ate){
      var before=t.slice(0,ate.index)+ ' ', after=t.slice(ate.index).trim().replace(/^[,.]\s*/,'');
      if((R.cook_aside.test(before)||R.intention.test(before))&&!R.foreign.test(after)&&
         !R.refers_back.test(t.slice(ate.index+ate[0].length).trim()))t=after;
    }
    if(R.foreign.test(t))return raw;
    var place=R.place.exec(t);
    if(place){
      var rest=t.slice(place.index+place[0].length), head=t.slice(0,place.index);
      if(ate&&(place.index===0||R.place_end.test(rest))||!rest&&R.bare_place.test(head))
        t=(head+' '+rest).trim();
    }
    if(ate){
      t=t.replace(R.recipe,' ').replace(R.norm_first,'$2 $3 $1');
      t=t.replace(R.unspecified,function(original,food,verb,amount){
        return generic(food)?food+' ⁇⁇ '+verb+' '+amount:original;
      }).replace(R.recall_type,'$2 $3');
    }
    t=t.replace(R.trial,' ');
    if(!R.comparison.test(t)||ate&&!R.unnamed.test(t)) t=t.replace(R.tail,'');
    qualifiers.forEach(function(r){t=t.replace(r[0],r[1])});
    if(t===original)return raw;
    t=t.replace(/^[,\s]+|[,\s]+$/g,'').replace(/\s+/g,' ').trim();
    return t&&t!==original?t:raw;
  }

  // Only a short description of the dish and a distinct personal portion.
  // Another food after the intake verb belongs to the ordinary dictation parser.
  function cookedIntake(raw){
    if(!CI) return null;
    var t=nz(raw).trim().replace(/[.!]+$/,'');
    if(/[?;:]/.test(t)) return null;
    var ate=new RegExp('(?:^|[, ]+)(?:и +)?(?:я +)?('+CI.intake+')(?=$|[, ])');
    var done=ate.exec(t), condition=new RegExp(' '+CI.condition+'(?=$|[, ])');
    if(done&&condition.test(t)) return {text:t.replace(condition,'')};
    var story=(done?t.slice(0,done.index):t).replace(/^я /,'').trim();
    var prefix=done&&Object.keys(CI.meal_prefixes).find(function(k){return story.indexOf(k+' ')===0});
    var meal=prefix?CI.meal_prefixes[prefix]:'';
    if(prefix)story=story.slice(prefix.length).trim();
    var left=(done?story.replace(new RegExp(CI.story_lead),''):story).split(/ +/);
    var method=methods[left[0]]?methods[left.shift()]:methods[left[left.length-1]]?methods[left.pop()]:null;
    if(!method||!left.length||left.length>5) return null;
    var food=left.join(' ');
    // «Сварила суп», «испекла пирог»: глагол не говорит, какой это суп или пирог, — вид спросит обычный разбор.
    if(CI.generic_dish&&new RegExp(CI.generic_dish).test(' '+food+' '))return null;
    var amount=done?t.slice(done.index+done[0].length).trim():'';
    if(done&&CI.locations[method])food=food.replace(new RegExp(CI.locations[method]),'');
    var when=done&&new RegExp(CI.meal_at).exec(amount);
    if(when){
      if(meal&&meal!==when[1])return null;
      meal=when[1];amount=amount.slice(when[0].length)
    }
    if(done)amount=amount.replace(new RegExp(CI.my_amount),'').replace(new RegExp(CI.weighed_cooked),'');
    var count=function(s){return CARDRE?s.replace(CARDRE,function(m,a,n){return a+numberRun(n)}):s};
    var measured=count(' '+amount+' ').trim().split(/ +/);
    if(!done&&(left.length>2||/\d/.test(count(' '+food+' ')))) return null;
    if(!/^[-а-я0-9 ]+$/.test(food)||/(?:^| )(?:и|не|на|для|в)(?: |$)/.test(food)) return null;
    var share=new RegExp(CI.fraction).test(amount);
    if(amount&&!share&&!measured.every(function(w){return /^\d+(?:[.,]\d+)?$/.test(w)||/^(?:г|гр|мл|кг|грамм[а-я]*)$/.test(w)||!!U2[w]})) return null;
    var genericFood=generic(food), implied=new RegExp(CI.self_prepared).test(food);
    var prepared=genericFood&&genericFood.search&&nz(genericFood.search).includes(nz(method).slice(0,4))?genericFood.search:null;
    if(done&&method==='запечённый'&&implied) return null;
    var counted=count(' '+food+' ').trim().match(/^(\d+) (.+)$/);
    var adj=/[ыи]$/.test(food)?method.replace(/ый$/,'ые'):method;
    var dish=prepared||(implied||method==='готовый'?food:counted?counted[1]+' '+method+' '+counted[2]:adj+' '+food);
    if(!done||share) return {food:dish,prompt:share?CI.fraction_prompt:CI.quantity_prompt};
    return {text:(dish+' '+amount+' '+meal).trim()};
  }
  /* «готовлю суп на четверых» — рецепт, а не съеденная порция */
  function recipe(raw){
    if(!D) return null;
    var e=(D.compound_and_intent_rules||[]).filter(function(x){ return x.bot==='recipe' })[0]; if(!e) return null;
    return new RegExp(B0+'(?:'+alt(e.forms)+')'+B1).test(' '+nz(raw)+' ')?e.reply_ru:null;
  }
  /* общее слово («сыр», «сок»): что брать, когда человек не уточнил */
  function generic(word){
    var w=nz(word), e=((D&&D.generic_defaults)||[]).filter(function(x){ return new RegExp(x.said).test(w) })[0];
    return e?{id:e.id,history:new RegExp(e.history),search:e.default_search||null,ask:!!e.ask,options:e.ask_options||(e.first_search?[e.first_search]:[])}:null;
  }
  build();
  return {ready:function(){ return !!D }, version:function(){ return D?D.dictionary_version:'' }, prepare:prepare, pairs:function(clear){ if(clear) PAIRS={}; return PAIRS }, intakeStory:intakeStory, storyFoodLookup:storyFoodLookup, cookedIntake:cookedIntake, numbers:function(t){ if(!CARDRE) return String(t); var s0=' '+String(t)+' '; return s0.replace(CARDRE,function(m,a,run){ return a+numberRun(run) }).trim() }, group:group, weight:weight, usdaUnit:usdaUnit, usual:usual, ownUnit:ownUnit,
    wordForms:function(){ return (D&&D.dish_word_forms)||[] }, advice:function(){ return (D&&D.dish_advice)||null }, recipe:recipe, generic:generic, composite:composite, partAs:partAs, missing:missing, similarKind:similarKind, pin:pin, eaten:eaten, weighed:weighed, cooked:cooked, unitKnown:function(t){ return U2[t]||null }, choice:function(){ return CHOICE },
    otherEater:function(){ return D&&D.other_eater },
    on:function(v){ active=!!v }, isOn:function(){ return active },
    marks:{approx:'≈',fac:{'⊕':1.5,'⊘':0.8},vague:{'▽':0.5,'◇':1,'△':1.5},own:'⊙',all:/[≈⊕⊘▽◇△⊙]/g}};
})();
