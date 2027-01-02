/* Happy Meal · бот записи еды без ИИ — этап 1. С Meal 33.12 включён у всех; выключатель — в «Для разработчика».
   Слух — диктовка клавиатуры. Понимание — правила в этом файле: бот сам записывает только то, в чём уверен;
   во всём остальном задаёт один короткий вопрос или прямо говорит, что так пока не умеет. Считает и пишет в
   дневник само приложение теми же функциями, что и шторка «Подобрано» (parseText, gramsFor, day, save).
   Модель (этап 2) подключается в одном месте — там, где сейчас ответ «пока так не умею» (deferred). */
/* Номер скорой по стране телефона (Астамур 20.12.2026: «номер скорой — по стране человека»): часовой пояс → номер, иначе 112. Тот же список, что в Day и Sport. */
function mealEmergency(){var E={'America/Sao_Paulo':'192','America/Bahia':'192','America/Fortaleza':'192','America/Recife':'192','America/Manaus':'192','America/Argentina/Buenos_Aires':'107','America/':'911','Europe/London':'999','Europe/Dublin':'112','Australia/':'000','Pacific/Auckland':'111','Asia/Tokyo':'119','Asia/Seoul':'119','Asia/Shanghai':'120','Asia/Hong_Kong':'999','Asia/Singapore':'995','Asia/Jerusalem':'101','Asia/Dubai':'998','Asia/Bangkok':'1669'},z='';try{z=Intl.DateTimeFormat().resolvedOptions().timeZone||''}catch(e){}if(E[z])return E[z];var best='';for(var k in E)if(k.slice(-1)==='/'&&z.indexOf(k)===0&&k.length>best.length)best=k;return best?E[best]:'112'}
var MealBot=(function(){
  var HOURS={'час':1,'один':1,'одну':1,'два':2,'две':2,'три':3,'четыре':4,'пять':5,'шесть':6,'семь':7,'восемь':8,'девять':9,
    'десять':10,'одиннадцать':11,'двенадцать':12};
  var MINS={'пять':5,'десять':10,'пятнадцать':15,'двадцать':20,'тридцать':30,'сорок':40,'пятьдесят':50,'пол':30,'полтора':90};
  var HW='(?:\\d{1,2}|'+Object.keys(HOURS).join('|')+')';
  var NEAR='(?:где[- ]?то|примерно|около|приблизительно)';
  /* искажения распознавания речи и другие написания — в словаре bot/household-ru.js (speech_fixes); здесь — только приведение формы слов */
  var ALIAS=[
    [/(^|\s)(?:на\s+)?перекус(ила|или|ывал[аи]?|ить|е|а|ом)?(?=[\s,.;!?]|$)/g,'$1перекус'],
    [/(^|\s)(съедобн\S*\s+част\S*)(?=\s|$)/g,' '],[/(^|\s)себе(?=[\s,.;!?]|$)/g,' '],[/(^|\s)(?:на\s+)?(?:первое|второе|третье)(?:\s+блюдо)?(?=[\s,.;!?]|$)/g,' , '],[/(^|\s)(цел(ая|ый|ое|ые|иком|ую))(?=[\s,.;!?]|$)/g,' '],
    [/(^|\s)сто(?=\s)/g,'$1100'],[/(^|\s)двести(?=\s)/g,'$1200'],[/(^|\s)триста(?=\s)/g,'$1300'],[/(^|\s)четыреста(?=\s)/g,'$1400'],[/(^|\s)пятьсот(?=\s)/g,'$1500']];
  /* слова-связки диктовки: к еде не относятся */
  var FILL=/(^|\s)(так|значит|запиши|записывай|запись|щас|сейчас|только что|ну|там|короче|я|мне|мы|пожалуйста|это|вот|отметь|отметить|отмечай|добавь|добавить|еще и|тебе скажу|взвешиваю|заказал|заказала|заказали|было|был|была|были|опять|снова|опять-таки|где-то|где то|примерно|около|приблизительно|м{2,}|э+х|э+м+|о+х|а+х|у+х|хм+|ой|ух|эй|блин|кстати|в общем|короче говоря|была|были|ровно|только)(?=[\s,.;!?]|$)/g;
  /* слова, с которыми правила не справляются честно: это работа модели (этап 2) */
  var DEFER=[[/(^|\s)(пополам|поделил\S*|половину)(\s|$)/,'еда делится на части'],
    [/(^|\s)если(\s|$)/,'условие «если»'],
    [/(^|\s)(посмотри|поищи|найди|проверь)(\s|$)/,'поиск по прошлым записям'],
    [/(^|\s)перенеси(\s|$)/,'перенос записи'],
    [/(^|\s)(потом|позже)\s+скажу/,'вес обещан позже'],
    [/(как(ой|ая|ие|их)[- ]то|непонятн|неизвестн)/,'продукт не назван']];
  var booted=false;
  var SP=typeof MealSpeech!=='undefined'&&MealSpeech.ready()?MealSpeech:null, MK=/[≈⊕⊘▽◇△⊙⊚]/g;

  var portionData=window.HappyMealSpeechData||{}, weighing=portionData.weighing||{};
  var portionForms=(portionData.personal_portion||[]).map(function(rule){
    return {pattern:new RegExp(rule.pattern,'i'),to:rule.to};
  });
  var cookedPortion=actRx(portionData.cooked_then_ate);
  var attachedWaste=weighing.attached&&new RegExp('^([^;!?]+\\d\\s*(?:г|гр|грамм[а-я]*))\\s+(?:вместе )?со? ('+weighing.attached+')[.!]?$','i');

  function boot(){
    if(booted) return; booted=true;
    try{ smallTalkInit() }catch(e){}   // словарь реплик — заранее, чтобы первая фраза не ждала сборки
    try{ if(typeof HappyCookingLibrary!=='undefined') HappyCookingLibrary.load() }catch(e){}   // справочник «как готовить» — заранее, файл маленький
    try{ if(typeof HappyRecipesLibrary!=='undefined') HappyRecipesLibrary.load() }catch(e){}   // справочник рецептов (Meal 34.30)
    /* меры, которых не было в разборе: шот (эспрессо), миска и пиала как тарелка, бокал как стакан */
    DEF['шот']=30; UFORMS['шот']=['шот','шота','шотов'];
    /* Meal 33.9: слова-меры (кружка, пиала, бокал, половник, кусок…) и их веса — из словаря bot/household-ru.js (bot-speech.js) */
    if(!SP){ var u0=window.unitOf;
      window.unitOf=function(t){ return /^шот(а|ов|ы)?$/.test(t)?'шот':/^(миск|пиал)/.test(t)?'тарелка':/^бокал/.test(t)?'стакан':u0(t) } }
    document.getElementById('mlChat').addEventListener('click',function(e){ var b=e.target.closest('[data-bot]'); if(b) tap(b.dataset.bot,b.textContent) });
  }
  function state(chat){ return chat.bot||(chat.bot={pend:[],ask:null,commits:[],seq:0,last:null,phrases:{}}) }
  function pad2(n){ return ('0'+n).slice(-2) }
  function hm(d){ return pad2(d.getHours())+':'+pad2(d.getMinutes()) }
  function nrm(s){ return ' '+String(s||'').toLowerCase().replace(/ё/g,'е').replace(/[«»"“”]/g,' ').replace(/\s+/g,' ').trim()+' ' }
  function esc(s){ return escH(s) }
  function p(s){ return '<p>'+s+'</p>' }
  function chips(list){ return list.length?'<div class="mbChips">'+list.map(function(c){ return '<button class="chip" data-bot="'+esc(c[0])+'">'+esc(c[1])+'</button>' }).join('')+'</div>':'' }
  function foodName(l){ var f=l.fid&&FOODS[l.fid]; return f?f.n:cap(l.name) }
  function noteOf(l){
    if(l.inc) return 'в т.ч. '+(l.inc.n||'')+' '+fmt(l.inc.g)+' г';
    if(l.split) return 'из '+fmt(l.split.total)+' г, без части '+fmt(l.split.part)+' г';
    if(l.fromDish) return 'из блюда';
    if(l.cooked) return l.took?'взял готовое':'съедено — взял готовое';
    if(l.left) return l.left;
    if(l.waste) return fmt(l.whole)+' г − несъедобное '+fmt(l.waste)+' г';
    return l.when||'';
  }
  function row(l,ok,note){ return '<div '+(l.fid?'data-info-food="'+esc(l.fid)+'" data-info-grams="'+Number(l.g||100)+'" ':'')+'class="mlRow'+(ok?'':' warn')+'"><span class="g" aria-hidden="true">'+(ok?CHECKI:WARNI)+'</span><span class="n">'+esc(foodName(l))+
    (note?' <small style="font-weight:400;opacity:.8">'+esc(note)+'</small>':'')+'</span><b>'+esc((l.approx?'≈ ':'')+amt(l))+'</b></div>' }
  /* «5 перепёлка» → «5 шт · 500 г» */
  function amt(l){ /* Meal 33.10: мера USDA — русской подписью: «2 чашки США (237 мл) · 316 г» */
    if(l.u&&l.u!=='г'&&l.q!==1&&typeof MealUSDA!=='undefined'&&MealUSDA.unitLabel(FOODS[l.fid],l.u,l.fid)){ var a=amtShort(l); return /\sг$/.test(a)?a:a+' · '+fmt(l.g)+' г' }
    if(l.u&&l.u!=='г'&&l.u!=='мл'&&!DEF[l.u]&&!/^(маленьк|средн|больш)/.test(l.u)&&l.q!==1) return (typeof UFORMS!=='undefined'&&UFORMS[l.u]?amtShort(l):fmt(l.q)+' шт')+' · '+fmt(l.g)+' г'; return amtShort(l) }   // у меры со своим словом — «0,5 буханки · 300 г»

  /* ── время: «в 16:30», «в час дня», «10 утра», «где-то в 2 часа дня», «час назад», «15 минут назад», «вчера» ── */
  function hourOf(w){ return /^\d/.test(w)?+w:HOURS[w] }
  function partHour(h,part){
    if(part==='утра') return h===12?0:h;
    if(part==='дня') return h<8?h+12:h;
    if(part==='вечера') return h<12?h+12:h;
    return h===12?0:h>=8?h+12:h;   // ночи: «11 ночи» — 23:00, «2 ночи» — 02:00
  }
  /* день словами: «вчера», «позавчера», «три дня назад», «в среду», «в прошлую пятницу» — сдвиг от открытого дня */
  var WD=[['воскресень',0],['понедельник',1],['вторник',2],['сред',3],['четверг',4],['пятниц',5],['суббот',6]];
  function dayWords(s){
    var shift=0;
    s=s.replace(/(^|\s)(?:за\s+)?(позавчера\S*|вчера\S*)(?=\s|$)/g,function(m,a,w){ shift=/^поза/.test(w)?-2:-1; return ' ' });
    s=s.replace(/(^|\s)(\d{1,7}|два|три|четыре|пять|шесть|семь)\s+(?:дня|дней|день)\s+назад(?=\s|$)/g,function(m,a,n){ shift=-(/^\d/.test(n)?+n:{'два':2,'три':3,'четыре':4,'пять':5,'шесть':6,'семь':7}[n]); return ' ' });
    s=s.replace(/(^|\s)(?:в|во)\s+(?:(?:прошл\S+|эт\S+)\s+)?(воскресень\S*|понедельник\S*|вторник\S*|сред[уаы]|четверг\S*|пятниц\S*|суббот\S*)(?=\s|$)/g,function(m,a,w){
      var want=WD.filter(function(x){ return w.indexOf(x[0])===0 })[0][1], cur=new Date(curDate+'T12:00:00').getDay(), back=(cur-want+7)%7||7; shift=-back; return ' ' });
    return {text:s,shift:shift};
  }
  function pmFix(hits){
    hits.forEach(function(a){ if(!a||!a.amb) return; var ah=+a.t.slice(0,2); if(ah!==a.amb+12) return;
      hits.forEach(function(b){ if(b&&b!==a&&!b.amb&&b.hh&&+b.t.slice(0,2)===a.amb) b.t=pad2(a.amb+12)+b.t.slice(2) }) });
  }
  /* «в час два мандарина в 13:10 капучино»: каждое следующее время начинает свою часть фразы */
  var TSTART=new RegExp('\\s(?=(?:в|во|к)\\s+(?:\\d{1,2}:\\d{2}(?!\\d)|час(?:у)?(?=[\\s,.;!?]|$)|(?:\\d{1,2}|'+Object.keys(HOURS).join('|')+')\\s+(?:час\\S*|утра|дня|вечера|ночи)(?=[\\s,.;!?]|$)))','g');
  function splitAtTimes(c){
    c=' '+c; var idx=[], m; TSTART.lastIndex=0; while((m=TSTART.exec(c))){ idx.push(m.index); TSTART.lastIndex=m.index+1 }
    if(idx.length<2) return [c];
    /* первое время остаётся в своей части (оно может стоять и после еды: «капучино где-то в 2 часа дня»): режем по второму и дальше */
    var cut=idx.slice(1), out=[], from=0;
    cut.forEach(function(i){ out.push(c.slice(from,i)); from=i }); out.push(c.slice(from));
    return out.map(function(x){ return x.trim() }).filter(Boolean);
  }
  function takeTimes(text,now){
    var hits=[];
    function hit(t,approx,shift,amb){ hits.push({t:t,approx:!!approx,shift:shift||0,amb:amb||0}); return ' ' }
    var ds0=dayWords(text), s=ds0.text;
    s=s.replace(new RegExp('(?:^|\\s)(?:('+NEAR+')\\s+)?(?:(?:в|во|к)\\s+)?(\\d{1,2}):(\\d{2})(ʰ)?(?!\\d)','g'),function(m,near,h,mi,tag){
      if(!(+h<24&&+mi<60)) return m;
      if(tag){ var v=+h, amb=v>=1&&v<=12?v:0; if(v>=1&&v<=11&&v+12+(+mi)/60<=now.getHours()+now.getMinutes()/60) v+=12; return hit(pad2(v)+':'+mi,near,0,amb) }   // «в пол третьего» — ближайшее прошедшее (Т5)
      hit(pad2(+h)+':'+mi,near); hits[hits.length-1].hh=1; return ' ' });
    s=s.replace(new RegExp('(?:^|\\s)(?:('+NEAR+')\\s+)?(?:(\\d{1,3}(?:,\\d{1,2})?|'+Object.keys(MINS).concat(Object.keys(HOURS)).join('|')+'|четверть)\\s+)?(полчаса|час(?:а|ов)?|минут(?:у|ы)?|мин)\\s+назад','g'),function(m,near,n,unit){
      var isH=/^час/.test(unit), v=unit==='полчаса'?30:n==null?(isH?60:null):/^\d/.test(n)?Math.round(parseFloat(n.replace(',','.'))*(isH?60:1)):isH?(n==='пол'?30:n==='четверть'?15:n==='полтора'?90:(HOURS[n]||0)*60):(MINS[n]||HOURS[n]||null);
      if(!v) return m;
      var d=new Date(now.getTime()-v*60000), a=new Date(now.getFullYear(),now.getMonth(),now.getDate()), b=new Date(d.getFullYear(),d.getMonth(),d.getDate());
      return hit(hm(d),true,Math.round((b-a)/86400000)) });
    s=s.replace(new RegExp('(?:^|\\s)(?:('+NEAR+')\\s+)?(?:часов\\s+)?(?:(?:в|во|к)\\s+)?('+HW+')(?:\\s+час(?:а|ов)?)?\\s+(утра|дня|вечера|ночи)(?=\\s|$)','g'),function(m,near,h,part){
      var v=hourOf(h); return v>=1&&v<=12?hit(pad2(partHour(v,part))+':00',near):m });
    s=s.replace(new RegExp('(?:^|\\s)(?:('+NEAR+')\\s+)?(?:в|к)\\s+(полдень|полночь)','g'),function(m,near,w){ return hit(w==='полдень'?'12:00':'00:00',near) });
    s=s.replace(new RegExp('(?:^|\\s)(?:('+NEAR+')\\s+)?(?:в|во|к)\\s+('+HW+')\\s+час(?:а|ов)?(?=\\s|$)','g'),function(m,near,h){
      var v=hourOf(h); if(!(v>=0&&v<=23)) return m;
      /* «в 5 часов» без «утра/вечера»: ближайшее уже прошедшее */
      var amb=(v>=1&&v<=12)?v:0;
      if(v>=1&&v<=11){ var nowH=now.getHours()+now.getMinutes()/60; if(v+12<=nowH) v+=12 }
      return hit(pad2(v)+':00',near,0,amb) });
    /* «в час два мандарина», «к часу» — час без числа: 1 час, ближайший уже прошедший (днём — 13:00) */
    s=s.replace(new RegExp('(?:^|\\s)(?:('+NEAR+')\\s+)?(?:в\\s+час|к\\s+часу)(?=[\\s,.;!?]|$)(?!\\s+назад)','g'),function(m,near){
      var v=1, nowH=now.getHours()+now.getMinutes()/60; if(v+12<=nowH) v+=12;
      return hit(pad2(v)+':00',near,0,1) });
    /* «часов в 10», «в 10» — без слова «часов» после числа; не «в 2 раза» и не «в 200 г» */
    s=s.replace(new RegExp('(?:^|\\s)(?:('+NEAR+')\\s+)?(часов\\s+|часа\\s+)?(?:в|к)\\s+(\\d{1,2})(?=[\\s;!?]|[,.](?!\\d)|$)(?!\\s+(?:г|гр|грам+\\S*|мл|кг|л|литр\\S*|шт\\S*|раз\\S*|минут\\S*|мин|процент\\S*|%|стакан\\S*|чашк\\S*|тарел\\S*|лож\\S*|кус\\S*|порци\\S*)(?:\\s|$))','g'),function(m,near,ch,h){
      var v=+h; if(!(v>=0&&v<=23)) return m;
      var amb=(v>=1&&v<=12)?v:0;
      if(v>=1&&v<=11){ var nowH=now.getHours()+now.getMinutes()/60; if(v+12<=nowH) v+=12 }
      return hit(pad2(v)+':00',near||ch,0,amb) });
    /* «в час … в 01:10»: диктовка пишет «час десять» как 01:10. Если тот же час без «утра/вечера» понят как дневной — и 01:10 дневное */
    pmFix(hits);
    var dayShift=0;
    dayShift=ds0.shift;
    return {text:s.replace(/\s+/g,' '),hits:hits,dayShift:dayShift};
  }

  /* ── подготовка фразы: поправки числом, тара при названном объёме, размеры, повторы, диапазоны ── */
  var VOL='(?:г|гр|грам+\\S*|мл|мил+илитр\\S*|кг|кило\\S*|л|литр\\S*)';
  var CUP='(?:стакан\\S*|чашк\\S*|кружк\\S*|тарелк\\S*|миск\\S*|пиал\\S*|бокал\\S*)';
  var SFX=null;
  function speechFixes(){
    if(SFX) return SFX;
    var D=window.HappyMealSpeechData;
    if(!D) return [];
    /* «соевое молоко, стакан»: после слова бывает и запятая, а «(?=\s|$)» в словаре её не пускал — и вместо соевого писалось коровье (24.12.2026) */
    SFX=(D.speech_fixes||[]).map(function(e){ return [new RegExp(e.match.replace(/\(\?=\\s\|\$\)/g,'(?=[\\s,.;!?]|$)'),'g'),e.to] });
    return SFX;
  }
  function orphanGuess(t){
    var G=((window.HappyMealSpeechData||{}).orphan_guess)||[], s=nrm(t).trim();
    for(var i=0;i<G.length;i++){ var mt=new RegExp(G[i].said).exec(s); if(!mt) continue; var q=parseFloat(mt[1]); if(!(q>0)) continue;
      var r=parseText(G[i].search).lines[0], fid=r&&(r.fid||r.alts[0]); if(fid&&FOODS[fid]) return {fid:fid,q:q,word:G[i].word||G[i].search} }
    return null;
  }
  function fixes(s){
    speechFixes().forEach(function(r){ s=s.replace(r[0],r[1]) });
    ALIAS.forEach(function(r){ s=s.replace(r[0],r[1]) });
    s=s.replace(/(^|\s)((?:об|под)?(?:жарен|варен|тушен|запечен|отварн|копчен))(?:ую|ой)(?= (?:говядин|телятин|баранин|свинин)а(?:\s|$))/g,'$1$2ая');   // «жареную говядину» — то же, что «жареная говядина», а не фарш
    /* «овсянка 200 г, ой, 250», «два куска хлеба, нет, три», «пельмени 200 г, ну или 250» — второе число без меры заменяет первое, мера остаётся;
       «хлеба кусок, даже два» — мера без числа и число после «даже / нет» (22.11.2026) */
    var NW='(?:\\d+(?:[.,]\\d+)?|один|одна|одно|одну|два|две|три|четыре|пять|шесть|семь|восемь|девять|десять)', NWV={'один':1,'одна':1,'одно':1,'одну':1,'два':2,'две':2,'три':3,'четыре':4,'пять':5,'шесть':6,'семь':7,'восемь':8,'девять':9,'десять':10};
    var nwv=function(w){ return NWV[w]!=null?String(NWV[w]):w };
    var CORW='(?:нет|ой|точнее|вернее|даже|хотя нет|ну или|или|а нет)';
    s=s.replace(new RegExp('(^|\\s)('+NW+')((?:\\s+[а-я%]+){1,3}?)\\s*[,.]?\\s+'+CORW+'\\s*[,.]?\\s+('+NW+')(?=\\s*$|\\s*[,.;]|\\s+(?:и|еще|потом|а)\\s)','g'),function(m,a,n1,mid,n2){ return a+nwv(n2)+mid });
    s=s.replace(new RegExp('(^|\\s)(кусок|кусочек|ломтик|стакан|чашк[ау]|тарелк[ау]|штук[ау]|ложк[ау]|порци[юя])((?:\\s+(?!'+CORW+'(?:\\s|$))[а-я]+){0,2})\\s*[,.]?\\s+'+CORW+'\\s*[,.]?\\s+('+NW+')(?=\\s*$|\\s*[,.;]|\\s+(?:и|еще|потом|а)\\s)','g'),function(m,a,u,rest,n2){ return a+nwv(n2)+' '+u+rest });
    /* «100 г, нет, 200 г» — остаётся последнее число; «стакан, нет, большая чашка» — последняя тара */
    s=s.replace(new RegExp('(\\d+(?:[.,]\\d+)?)\\s*'+VOL+'?\\s*[,.]?\\s*нет\\s*[,.]?\\s*(?=\\d)(?!\\d+(?:[.,]\\d+)?\\s*(?:%|процент))','g'),' ');   // «160 мл, нет, 1 %» — поправка жирности, а не количества
    s=s.replace(new RegExp(CUP+'\\s*[,.]?\\s*нет\\s*[,.]?\\s*(?=(?:больш\\S*|маленьк\\S*)?\\s*'+CUP+')','g'),' ');
    /* «маленький стакан, но выпила два таких» — два маленьких стакана: «два таких» — число этой меры (Т1, 25.11.2026) */
    s=s.replace(new RegExp('((?:больш\\S*|маленьк\\S*|средн\\S*)\\s+'+CUP+')((?:\\s+[а-я]+){0,3}?)\\s*,?\\s+(?:но\\s+)?(?:[⊙]\\s*)?(\\d+|два|две|три)\\s+(?:таких|такие|таких же)(?=[\\s,.;!?]|$)','g'),function(m,u,mid,n){ return ' '+nwv(n)+' '+u+mid });
    s=s.replace(/(^|\s)(глубок\S*|по вкусу)(?=\s|$)/g,' ');
    if(SP) s=s.replace(/\s*,?\s+(?:это\s+)?(?:всего|итого|в сумме|в общей сложности|общий вес|общим весом|на вс[её])\s+(?=\d)/g,' ');   // Meal 33.13: «гречка с грибами, всего 200 г» — вес всего блюда, а не продукт «Всего»
    if(SP) s=s.replace(/(американо|капучино|латте|раф|флэт уайт|кофе)\s+(?:в\s+котор\S+|с|на)\s+(?:\d+|одним|двумя|тремя|двух|трех)\s+шот\S*(?:\s+(?:кофе|эспрессо))?(?=\s|$)/g,'$1')
      .replace(/(американо|капучино|латте|раф|флэт уайт|кофе)\s*,\s*(?:\d+|одним|двумя|тремя)\s+шот(?:ами|ом)(?:\s+(?:кофе|эспрессо))?(?=\s|$)/g,'$1')
      /* «кофе два шота американо», «американо два шота», «2 шота американо» — одна чашка американо: шоты — его крепость, а не отдельный кофе. «три шота эспрессо» — по-прежнему шоты */
      .replace(/(^|\s)(?:кофе\s+)?(?:\d+|один|одним|два|две|три|четыре|двойн\S*|тройн\S*)\s+шот\S*\s+(?:кофе\s+)?(американо|капучино|латте|раф|флэт уайт)(?=\s|$)/g,'$1$2')
      .replace(/(американо|капучино|латте|раф|флэт уайт)\s*,?\s+(?:\d+|один|два|две|три|четыре)\s+шот(?:а|ов)?(?:\s+(?:кофе|эспрессо))?(?=[\s,.;!?]|$)/g,'$1')
      .replace(/(^|\s)(американо|капучино|латте|раф)\s+(американо|капучино|латте|раф)(?=\s|$)/g,function(m,a,x,y){ return x===y?m:a+x+' и '+y });   // «капучино два шота американо» → два напитка подряд — две чашки   // Meal 33.12: «с тремя шотами» после разбора речи выглядит как «, 3 шотами»
    return s;
  }
  var MEAT=/(^|\s)(мяс|говя|баран|свин|теля|кур(иц|ин)|цыпл|индей|утк|гус|крол|конин|ягн)/;
  var GENW=/^(торт|суп|салат|каш[аиу]|пирог|пирож|бутерброд|сэндвич|сендвич|пицц|конфет|печень[ея]|морожен|булочк|булк|запеканк|рагу|котлет|десерт|выпечк|сладк)/;
  var breadWord=/^хлеб(?:а|у|ом|е|ы|ов)?$/;
  function familyOf(word){
    if(breadWord.test(word)) return {bread:true};
    var known=SP&&SP.generic(word);
    return known||(GENW.test(word)||/^сорбет(?:а|у|ом|е|ы|ов)?$/.test(word)?{}:null);
  }
  function familyFood(food,word,family){
    if(!food||!MealSources.available(DB,food)) return false;
    var title=norm((food.names&&food.names.ru)||food.n);
    if(family.history) return family.history.test(title);
    var main=title.split(/[,;(]|\s+(?:из|с|со|для|на)\s+/)[0].split(/[\s-]+/);
    var i=0; while(i<main.length-1&&W_ADJL.test(main[i])) i++;
    return family.bread?breadWord.test(main[i]):sim(word,main[i])>=1.8;
  }
  function availableFood(id){
    if(!id) return null;
    if(!FOODS[id]&&id.startsWith('bls:')&&BLS_BY[id.slice(4)]) bindTmp(id.slice(4));
    return FOODS[id]||null;
  }
  function preparation(text){
    var ws=norm(text).split(/[^а-яa-z0-9]+/).filter(Boolean), forms=statesOf(ws);
    if(/(?:^|\s)на пару(?:$|[\s,])/.test(norm(text))) forms.steam=true;
    return forms;
  }
  function compatibleForm(food,context,methods){
    var title=norm((food.names&&food.names.ru)||food.n), actual=preparation(title);
    var labelWords=title.split(/[^а-яa-z0-9]+/);
    if((context.conditions||[]).some(function(c){
      var match=condIn(labelWords,c); return !match||match.neg!==c.neg;
    })) return -1;
    var wanted=Object.keys(context.forms);
    if(wanted.length) return wanted.every(function(k){return actual[k]})?2:-1;
    // The same cooking defaults as recognition. Compare preparations without changing the chosen food ID.
    var base=title.split(',')[0];
    var recipe=SP&&(SP.cooked({n:base})||SP.cooked({n:base+', сырая'})||SP.cooked({n:base+', сырой'}));
    var key=foodKindKey(title);
    if(!methods.has(key)) methods.set(key,lastMethod(key));
    var previous=methods.get(key);
    var last=previous&&preparation(FOODS[previous.fid].n);
    var prefer=last&&Object.keys(last).length?last:
      context.eaten||context.meat&&recipe&&recipe.meat?(recipe?preparation(recipe.search||norm(recipe.exact||'')):{}):{raw:true};
    return Object.keys(prefer).some(function(k){return actual[k]})?1:0;
  }
  function formContext(chunk){
    var forms=preparation(chunk.text);
    var tokens=norm(chunk.text).split(/[^а-яa-z0-9]+/);
    if(!Object.keys(forms).length&&(WEIGHED||tokens.some(function(w){return W_FRESH.test(w)}))) forms={raw:true};
    return {forms:forms,eaten:EATEN||!!chunk.cookDish,meat:MEATIS==='готов'||READY,conditions:blsConds(tokens)};
  }
  function lastOf(word){
    var ds=Object.keys(DB.days||{}).sort();
    for(var i=ds.length-1;i>=0;i--){ var it=(DB.days[ds[i]].items)||[]; for(var j=it.length-1;j>=0;j--){ var x=it[j]; if(FOODS[x.fid]&&!x.tap&&headOk(x.fid,[word])) return x } }
    return null;
  }
  function lastUsedOf(ids){
    var ds=Object.keys(DB.days||{}).sort();
    for(var i=ds.length-1;i>=0;i--){ var it=(DB.days[ds[i]].items)||[]; for(var j=it.length-1;j>=0;j--){ if(ids.indexOf(it[j].fid)>=0) return it[j].fid } }
    return ids[0];
  }
  function lastNamed(re){
    var ds=Object.keys(DB.days||{}).sort();
    for(var i=ds.length-1;i>=0;i--){ var it=(DB.days[ds[i]].items)||[]; for(var j=it.length-1;j>=0;j--){ var x=it[j]; if(FOODS[x.fid]&&!x.tap&&re.test(norm(FOODS[x.fid].n))) return x } }
    return null;
  }
  /* избранное — тоже источник уточнения общего слова (решение Астамура 20.11.2026): в избранном сулугуни, сказано просто «сыр» — пишется сулугуни.
     Порядок: избранное → последний записанный такой продукт → привычный вариант или вопрос (решения Астамура 17.11.2026).
     Подходящих в избранном несколько — тот из них, что записан последним; ни один ещё не записан — вопрос «какой?» с ними в кнопках */
  /* счётчик, который сказанное называет: продукт счётчика (или его двойник с тем же названием) — первым */
  function tapFirst(l,fw,oneWord,text,all,many){
    if(!fw.length) return null;
    var cur=l.fid||(l.alts||[])[0], split=function(t){ return String(t||'').toLowerCase().split(/[^a-zа-яё0-9]+/).filter(Boolean) }, tk=split(text), ta=split(all||text), food=[], neg=[];
    /* всё, что сказано о еде, а не только название строки: «кофе с сахаром» — не «Кофе с молоком»; «без молока» где угодно во фразе — тем более */
    tk.forEach(function(w,i){ if(kindOf(w)==='F'&&!(i>0&&/^без$/.test(tk[i-1]))) food.push(w) });
    var other=[];
    ta.forEach(function(w,i){ if(kindOf(w)!=='F') return; if(i>0&&/^без$/.test(ta[i-1])) neg.push(w); else if(tk.indexOf(w)<0) other.push(w) });
    if(!food.length) food=fw;
    var hit=(DB.taps||[]).filter(function(c){ var f=c&&FOODS[c.fid];
      if(!f||(typeof tapOff==='function'&&tapOff(c))||!MealSources.available(DB,f)) return false;
      if(cur&&cur!==c.fid&&typeof tapSame==='function'&&tapSame(c,cur)) return true;   // два «Кофе с молоком» в разных базах
      if(neg.length&&related(c.fid,neg)) return false;
      /* «кофе и молоко»: часть названия счётчика сказана отдельно — кофе здесь основа, а не «Кофе с молоком» */
      var rest=words(c.fid).slice(1).filter(function(w){ return !PREP.test(w) });
      if(rest.length&&other.some(function(w){ return rest.some(function(r){ return sim(w,r)>=1.8 }) })) return false;
      /* одно общее слово («кофе») — счётчик, только когда во фразе нет другой еды: «молоко в кофе», «кофе и сливки», «яичница и кофе» — как раньше */
      return oneWord?!many&&headOk(c.fid,fw):covers(c.fid,food);
    });
    if(hit.length>1){ var ex=hit.filter(function(c){ return exactName(c.fid,fw) }); if(ex.length) hit=ex }
    return hit.length?hit[0].fid:null;
  }
  function favOf(word){
    var family=familyOf(word); if(!family) return null;
    var ids=(DB.favs||[]).filter(function(id,i,a){ return a.indexOf(id)===i&&familyFood(availableFood(id),word,family) });
    if(ids.length<2) return ids.length?{fid:ids[0]}:null;
    var ds=Object.keys(DB.days||{}).sort();
    for(var i=ds.length-1;i>=0;i--){ var it=(DB.days[ds[i]].items)||[]; for(var j=it.length-1;j>=0;j--){ var x=it[j]; if(!x.tap&&ids.indexOf(x.fid)>=0) return {fid:x.fid} } }
    return {ask:ids.slice(0,3)};
  }
  var COMMON=['мясо','рыба','овощи','фрукты','ягоды','орехи','сыр','колбаса','каша'];   // те же общие слова, как их назвать в строке «в т.ч.»
  var GENERIC=/^(мяс(о|а|ом|е)|рыб(а|у|ы|ой)|овощ(и|ей|ами)|фрукт(ы|ов)|ягод(ы|а)|орех(и|ов|а)|сыр(а|ом)?|колбас(а|ы|у)|каш(а|и|у))$/;
  var PREP=/^(с|со|из|в|во|на|без|для|под|по|к|у)$/;
  var SIZE=/^(маленьк|небольш|средн|больш|крупн|глубок)/;
  /* «5%», «2,5%» — жирность, а не еда: «творог 200 г 9%» — одна еда (словарь пишет «5 процентов» как «5%»), 22.11.2026 */
  function kindOf(w){ if(/^⊜/.test(w)) return 'S'; var n=norm(w); return /^\d+(,\d+)?$/.test(n)||numOf(n)!==null?'N':unitOf(n)?'U':PREP.test(n)||STOP[n]||SIZE.test(n)||/^\d+(,\d+)?%$/.test(n)?'S':'F' }
  function descr(w){ var n=norm(w); return W_ADJL.test(n)||STF.some(function(p){ return p[1].test(n) }) }
  function spoonU(w){ return /^(ч|ст|дес)\. л\.$/.test(unitOf(norm(w||''))||'') }   // чайная, столовая, десертная ложка
  function splitItems(c){
    var out=[], cur=[], hasN=false, hasF=false, last='', prevW='', lastU='', ws=c.split(' '), withAt=-1, withN0=false, withF=false;
    ws.forEach(function(w,i){
      var k=kindOf(w), cut=false;
      if(k==='N'&&/^(сыра|сезона|сезонов)$/.test(norm(ws[i+1]||''))) k='F';   // пицца «Четыре сыра» — название, а не 4 штуки (как в parseText)
      if(hasN&&hasF&&!PREP.test(norm(prevW))){
        if((k==='N'||k==='U')&&last==='F') cut=true;                 // «три фейхоа | два мандарина», «…грудки | чашка бульона»
        /* «два яйца хлеб 50 г»: число и продукт, а за ним другой продукт со своим числом — две еды (хвосты разборов, 22.11.2026) */
        if(SP&&k==='F'&&last==='F'&&cur.length===2&&kindOf(cur[0])==='N'&&kindOf(ws[i+1]||'')==='N'&&!descr(w)&&!descr(cur[1])&&!J_ADJ.test(norm(w))) cut=true;
        if(SP&&cut&&k==='N'&&i===ws.length-1&&cur[0]==='1'&&/^\d{2,4}$/.test(w)&&cur.slice(1).every(function(x){ return kindOf(x)==='F' })) cut=false;   // Meal 33.12: «одна груша 180» — вес этой груши
        if(k==='F'&&(last==='N'||last==='U')){                       // «груша 160 | хурма 110»
          var tail=true, more=false; for(var j=i+1;j<ws.length;j++){ var kj=kindOf(ws[j]); if(kj==='F'){ tail=false; break } if(kj==='N'||kj==='U') break }
          for(var j2=i+1;j2<ws.length;j2++){ var k2=kindOf(ws[j2]); if(k2==='N'||k2==='U'){ more=true; break } }
          cut=!(descr(w)&&(tail||SP&&!more));                        // «горбуша 170 консервированная», «грибы 150 солёные опята» — одно целое
        }
        /* Meal 33.12: вес уже назван граммами, а дальше новое число и продукт — это следующая еда: «паштет 30 г | 20 г багета», «лука 50 г | пол чайной ложки масла» */
        if(SP&&k==='N'&&last==='U'&&/^(г|мл|кг|л)$/.test(lastU)&&!/^%/.test(ws[i+1]||'')){
          var j3=i+1; while(ws[j3]!=null&&/^[US]$/.test(kindOf(ws[j3]))) j3++;
          if(ws[j3]!=null&&kindOf(ws[j3])==='F') cut=true;
        }
        /* «салат одна миска 165 г индейки» — после меры со счётом (миска, тарелка, стакан) число с граммами перед другим продуктом — следующая еда (диктовка id 135, 27.11.2026) */
        if(SP&&k==='N'&&last==='U'&&lastU&&!/^(г|мл|кг|л)$/.test(lastU)&&/^(г|гр|грам+[а-я]*|мл|кг)$/.test(norm(ws[i+1]||''))){
          var j4=i+2; while(ws[j4]!=null&&/^[US]$/.test(kindOf(ws[j4]))) j4++;
          if(ws[j4]!=null&&kindOf(ws[j4])==='F') cut=true;
        }
      }
      /* Meal 33.12: мера без числа тоже начинает новую еду: «щепотка соли | щепотка перца» */
      if(SP&&!cut&&k==='U'&&last==='F'&&hasF&&!hasN&&!PREP.test(norm(prevW))&&cur.some(function(x){ return kindOf(x)==='U' })) cut=true;
      /* ложки после «с» — мера добавки (решение Астамура 22.11.2026): «творог с 2 ложками мёда 200 г» — одна еда, блюдо «А с Б», вес в конце — всего блюда;
         «творог 200 г со столовой ложкой мёда» — у творога свой вес, а ложка — мёда, а не творога */
      if(SP&&cut&&withAt>=0&&!withF&&k==='F'&&(last==='N'||last==='U')){
        if(withN0){ out.push(cur.slice(0,withAt).join(' ')); cur=cur.slice(withAt); hasN=cur.some(function(x){ return kindOf(x)==='N' }); hasF=false; withAt=-1 }
        cut=false }
      if(SP&&cut&&withAt>=0&&withF&&k==='N'&&last==='F'&&i===ws.length-2&&/^(г|гр|грам+[а-я]*)$/.test(norm(ws[i+1]||''))) cut=false;
      if(SP&&!cut&&k==='N'&&hasF&&!hasN&&!PREP.test(norm(prevW))&&countsNext(cur,ws,i)) cut=true;
      if(cut){ out.push(cur.join(' ')); cur=[]; hasN=hasF=false; lastU=''; withAt=-1 }
      if(SP&&/^(с|со)$/.test(norm(w))&&(spoonU(ws[i+1])||kindOf(ws[i+1]||'')==='N'&&spoonU(ws[i+2]))){ withAt=cur.length; withN0=hasN; withF=false }
      if(withAt>=0&&k==='F') withF=true;
      cur.push(w); if(k==='N') hasN=true; if(k==='F') hasF=true; if(k==='U') lastU=unitOf(norm(w))||''; if(k!=='S') last=k; prevW=w;
    });
    if(cur.length) out.push(cur.join(' '));
    return out;
  }
  /* «помидор два огурца», «чай две ложки сахара» — число стоит при слове в родительном падеже: оно его, а прежний продукт назван без числа.
     «Яблоко два», «яблоко 2 груши 3», «котлеты две картофелины», «вино два бокала красного», «рыба два куска форели» — как раньше */
  function countsNext(cur,ws,i){
    var C=((window.HappyMealSpeechData||{}).live_speech||{}).count_next; if(!C) return false;
    /* словарь уже поставил слово в начальную форму («две картофелины» → «2 картофель»): падеж берём из самой фразы */
    function cased(list,x,n){ return actRx(list).test(x)||SAIDAS.split(/[\s,.;:!]+/).some(function(w,k,a){ return actRx(list).test(w)&&(a[k-1]===String(n)||numOf(a[k-1]||'')===n)&&norm(SP.prepare(w)).trim()===x }) }
    var n=/^\d+(?:[.,]\d+)?$/.test(ws[i])?parseFloat(ws[i].replace(',','.')):numOf(norm(ws[i])), was=norm(cur.filter(function(w){ return kindOf(w)==='F' }).pop()||''), said=norm(cur.join(' ')), unit=kindOf(ws[i+1]||'')==='U', j=i+1, x; while(kindOf(ws[j]||'')==='U') j++; x=norm(ws[j]||'');
    if(!(n>0&&n<=12)||!x||kindOf(ws[j])!=='F'||j<ws.length-1&&kindOf(ws[ws.length-1])!=='F') return false;
    if(!cur.some(function(w){ return kindOf(w)==='F'&&!BOUGHT.test(' '+norm(w)+' ')&&known(norm(w)) })) return false;   // «купил 10 яиц» — до числа не еда
    if(actRx(C.few).test(was)||actRx(C.many).test(was)||/[ыи]$/.test(was)&&!actRx(C.mass).test(was)) return false;
    if(actRx(C.made).test(said)) return false;
    if(actRx(C.drink).test(said)&&actRx(C.sweet).test(x)&&(!unit||spoonU(ws[j-1]))) return true;
    if(unit&&norm(ws[i+1])==='шт'&&!/(^|\s)шт/.test(SAIDAS)) return cased(n<5?C.few:C.many,'шт '+x,n);   // «две картофелины» → «2 шт картофель»
    if(!unit) return n===1?oneFood(ws[j]):cased(n<5?C.few:C.many,x,n);
    while(actRx(C.adj).test(x)&&!ofWhat(x)&&kindOf(ws[j+1]||'')==='F') x=norm(ws[++j]);
    return ofWhat(x)&&!kindPair([was,x],false);
  }
  /* слово само по себе — понятный продукт, а не признак: «помидор», «кофе», но не «куриная», «вкрутую», «сыром».
     «Пятая часть арбуза» — доля арбуза, а не «Спинная часть оленя» */
  function oneFood(w){
    var n=norm(w); if(/^(?:част(?:ь|и|ью|ей|ям)|дол(?:я|и|ю|ей|е))$/.test(n)) return false;
    if(!/^[а-я]{3,}$/.test(n)||kindOf(w)!=='F'||descr(w)||J_INS.test(n)||J_ADJ.test(n)||SIZE.test(n)||/(?:ый|ий|ая|яя|ое|ее|ые|ие|ую|юю)$/.test(n)) return false;
    return known(n);
  }
  function known(n){
    var r; try{ r=parseText(n).lines }catch(e){ return false }
    return r.length===1&&(r[0].st==='ok'&&!!r[0].fid||r[0].st==='pick'&&(r[0].alts||[]).length>0&&related(r[0].alts[0],[n]));
  }
  /* «два яйца помидор огурец», «две котлеты пюре», «два тоста кофе» — число у первого, остальные названы без него.
     «Две конфеты коровка», «два пирожка капуста» — вид и начинка, один продукт */
  function countList(c){
    var L=(window.HappyMealSpeechData||{}).live_speech||{}, C=L.count_next, K=L.kinds, ws=c.split(' ').filter(function(w,i,a){ return !i||norm(w)!==norm(a[i-1]) }), l=ws.slice(1), h=norm(l[0]||''), r;   // «одна груша груша» — оговорка, груша одна
    if(!C||!K||kindOf(ws[0])!=='N'||l.length<2||l.length>5||!actRx(C.few).test(h)&&!actRx(C.many).test(h)&&!oneFood(l[0])||!l.slice(1).every(oneFood)) return null;
    /* после «пюре», «каша», «тоста» существительное — начинка или вид; напиток и другое блюдо — нет: «пюре компот», «каша омлет» */
    if(kindPair(l,false)||l.some(function(w,i){ var x=l[i+1], y; if(!x||!actRx(K.dish).test(norm(w))||!i&&actRx(C.whole).test(h)) return false; y=parseText(x).lines[0];
      return !isDrink(y.fid||y.alts[0])&&!(actRx(K.dish).test(norm(x))&&!/^пюре/.test(norm(x))) })) return null;
    r=parseText(l.join(' ')).lines[0]; r=r&&FOODS[r.fid||(r.alts||[])[0]];   // «два яйца пашот» — так продукт и назван
    if(r&&norm(r.n).split(/[^а-я]+/).indexOf(norm(l[1]))>0&&l.length===2) return null;
    return [ws[0]+' '+l[0]].concat(l.slice(1));
  }
  /* «сахара», «сметаны», «масла» — родительный падеж: в базе продукт назван так же, но с другим концом слова */
  function ofWhat(x){
    var C=((window.HappyMealSpeechData||{}).live_speech||{}).count_next, l, f, h; if(actRx(C.few).test(x)||actRx(C.many).test(x)) return true;
    try{ l=parseText(x).lines[0] }catch(e){ return false } f=l&&FOODS[l.fid||(l.alts||[])[0]]; if(!f) return false;
    h=norm(f.n).split(/[^а-я]+/)[0];
    return h!==x&&(/[ая]$/.test(x)?['','о','е','й','ь']:/[ыи]$/.test(x)?['а','я','ь']:[]).some(function(e){ return h===x.slice(0,-1)+e });
  }
  var WASTE='(?:остат\\S*(?:\\s+несъедобн\\S*\\s+част\\S*)?|несъедобн\\S*(?:\\s+част\\S*)?|кожур\\S*|кожиц\\S*|косточ\\S*|кост(?:и|ей)|скорлуп\\S*|стерж\\S*|кочерыж\\S*|очистк\\S*|шкурк\\S*|отход\\S*)';
  /* перечисление и описание через запятую — одно блюдо, а не несколько еды (словарь исследования, 22.11.2026):
     «плов с куриной грудкой, зирой и чёрным перцем», «лагман с говядиной, тянутой лапшой и картошкой» — «с» относится ко всем;
     «мамалыга без сыра и масла» — «без» ко всем; «орешки, обжаренные без масла», «бульон, без жира», «чак-чак без мёда, с сиропом» — о том же блюде;
     «зелёная редька с гранатом, салат» — если в базе есть одно блюдо со всеми этими словами */
  var J_INS=/^[а-я-]{3,}(?:ой|ей|ом|ем|ами|ями|ью)$/, J_ADJ=/^[а-я-]{3,}(?:ым|им|ой|ей|ыми|ими)$/,
      J_GEN=/^(масла|соли|сахара|сыра|мяса|лука|чеснока|молока|майонеза|сметаны|кожи|костей|глютена|лактозы|яиц|яйца|соуса|заправки|сливок|меда|жира|хлеба|начинки|глазури|крема|перца|специй|сиропа|курдюка|кетчупа|горчицы|зелени|укропа|кинзы|петрушки|орехов|изюма|фундука|сала|теста|риса|картошки|картофеля|грибов|кофеина)$/,
      J_DESC=/^(обжарен|жарен|поджарен|варен(?!ь)|отварн|тушен|запечен|печен(?=[ыоау])|копчен|солен|малосол|маринов|сушен|вялен|свеж|домашн|охлажд|горяч|тепл|холодн|все$|весь$|вся$)/,
      J_KIND=/^(салат|суп|супчик|каша|кашка|напиток|десерт|блюдо|пирог|бульон|рагу|запеканк|закуск|соус)/,
      J_MARK=/[¶⊗⊖▽◇△]/;
  function instrList(C){ var w=C.split(' '), a=w[0]||'', b=w[1]||'';
    if((J_ADJ.test(a)||/^\d+(#\d+)?%$/.test(a))&&J_INS.test(b)) return true;                                   // «тянутой лапшой», «20% сметаной»
    return J_INS.test(a)&&!(b&&/^[а-я-]{3,}$/.test(b)&&!J_INS.test(b)&&!unitOf(b)&&numOf(b)===null&&!PREP.test(b)&&!STOP[b]) }   // «мясной рулет» — не «с мясной»
  function dishHas(t,need){ var r; try{ r=parseText(t.replace(/#/g,',').replace(MK,' ')) }catch(e){ return false } if(r.lines.length!==1) return false;
    var l=r.lines[0], id=l.fid||(l.alts||[])[0]; if(!id||!FOODS[id]) return false;
    var sp=negSplit(need), neg=sp.neg, q=sp.pos;
    var ws=words(id); return woOk(id,neg)&&q.every(function(x){ return ws.some(function(w){ return dishSame(x,w) })||covers(id,[x]) }) }
  /* «хлеб, суп 300 г», «котлета, салат» — две еды, хотя в базе есть «Суп хлебный» и «Котлета с картофельным салатом»: хлеб терялся (28.12.2026).
     «Гречка, каша», «борщ, суп», «харчо, суп» — одна: второе слово говорит, что это */
  function twoFoods(P,C){
    var q=tokensOf(P).filter(function(w){ return kindOf(w)==='F'&&!onlyAdj(w) }), k=tokensOf(C).filter(function(w){ return /^(?:суп|салат|каш|пирог|бульон|соус)/.test(w) })[0];
    if(!k||q.length!==1||/(^|\s)(?:с|со|из|без|на|в|для)\s/.test(P)) return false;
    function idOf(t){ var l=parseText(t.replace(/#/g,',').replace(MK,' ')).lines[0], id=l&&(l.fid||(l.alts||[])[0]); return id&&FOODS[id]?id:null }
    var own=idOf(P), one=idOf(P+' '+C); if(!own||!one||!headOk(own,q)) return false;
    var h=norm(FOODS[one].n).split(/\s(?:с|со|из|без|на|в|для)\s/)[0].split(/[^а-я]+/).filter(Boolean), is=function(i,w){ return !!h[i]&&sim(w,h[i])>=1.8 };
    return !(is(0,q[0])&&h.some(function(x,i){ return is(i,k) })||is(0,k)&&is(1,q[0]));
  }
  function joinHow(P,C,sep){
    if(sep==='и'&&/(^|\s)без\s+[а-я-]+$/.test(P)&&J_GEN.test(C.split(' ')[0])) return 'без ';
    if(/(^|\s)(с|со)\s[^\d]*$/.test(P)&&instrList(C)){
      if(!/\d/.test(C)) return 'с ';
      return dishHas(P+' с '+C,tokensOf(C))?'с ':null }                                                       // с числом — только если такое блюдо есть: число тогда вес всего блюда
    /* «рамен со шпинатом и шиитаке» — слово не склоняется: продолжение «с …», если в базе есть блюдо со всеми словами */
    if(/(^|\s)(с|со)\s[^\d]*$/.test(P)&&tokensOf(C).length===1&&/^[а-яa-z-]{3,}(\s+\d+(?:,\d+)?\s*(?:г|гр|грам+[а-я]*|мл))?$/.test(C)&&!/^(с|со|без|в|на)$/.test(C.split(' ')[0])&&!unitOf(C.split(' ')[0])&&dishHas(P+' с '+C,tokensOf(P).concat(tokensOf(C)))) return 'с ';
    if(sep!==',') return null;
    if(/^без\s/.test(C)) return '';
    if(/^(с|со)\s/.test(C)&&!/^(с|со)\s+(утра|вечера|ночи|обеда|собой|работы|прогулки|тренировки)/.test(C)) return '';
    var cw=C.split(' ');
    if(J_DESC.test(cw[0])&&!tokensOf(cw.slice(1).join(' ').replace(/(^|\s)(без|с|со)\s+[а-я-]+/g,' ')).some(function(w){ return !J_DESC.test(w) })) return '';
    var tc=tokensOf(C), tp=tokensOf(P);
    if(!/\d/.test(P)&&tc.length&&tc.length<=2&&tc.some(function(w){ return J_KIND.test(w)||tp.some(function(q){ return q.length>=5&&q.slice(0,5)===w.slice(0,5) }) })&&!twoFoods(P,C)&&dishHas(P+' '+C,tp.concat(tc))) return '';
    return null;
  }
  function joinBits(b){
    var out=[b[0]];
    for(var i=1;i<b.length;i+=2){
      var sep=b[i].trim(), cur=(b[i+1]||'').replace(/\s+/g,' ').trim(), prev=out[out.length-1].replace(/\s+/g,' ').trim(), j=null;
      if((sep===','||sep==='и')&&prev&&cur&&!J_MARK.test(prev)&&!J_MARK.test(cur)) j=joinHow(prev,cur,sep);
      if(j!==null) out[out.length-1]=' '+prev+' '+j+cur+' '; else out.push(b[i],b[i+1]||'');
    }
    return out;
  }
  function chunksOf(s){
    s=' '+s+' ';
    if(SP) s=s.replace(/(^|\s)не\s*⊙/g,'$1⊗ ').replace(NOTATE,' ⊗ ');   // Meal 33.13: «не ел», «не стал» — пометка «не съедено» на весь кусок фразы
    s=s.replace(new RegExp('[\\s,]+(?:и\\s+|а\\s+)?(?:весит\\s+|было\\s+)?'+WASTE+'(?:\\s+и\\s+(?:'+WASTE+'|кость))?(?:\\s+(?:весит|было|вес|вместе|после еды|осталось|остался|осталась))*\\s+(\\d+(?:[.,]\\d+)?)\\s*(?:г|гр|грам+\\S*)?(?=[\\s,.;!?]|$)','g'),function(m,n,at,all){
      if(/(^|\s)(на|с|со)$/.test(all.slice(0,at))&&/^[\s,]+кост/.test(m)) return m;   // «баранина на кости 300» — мясо на кости, а не 300 г костей (22.11.2026)
      return ' ⊖'+n.replace(',','.')+' ' });
    s=s.replace(/(\d)[,.](\d)/g,'$1#$2');
    if(OTHER_EATER_START) s=s.replace(OTHER_EATER_START,'$1 , $2');   // «я съела 159 г риса она съела ещё 166 г» — новая порция начинается с едока
    s=s.replace(/(\sиз\s+[а-я]+(ов|ев|ей|ок|ек))\s+и\s+([а-я]+(ов|ев|ей|ок|ек)?)(?=[\s,.;:!?]|$)/g,'$1 $3');   // «из огурцов и помидоров» — разбор речи превращает «помидоров» в «помидор»
    /* список без запятых (22.11.2026): «три веточки петрушки три веточки укропа» — новая мера с числом и продуктом после уже названной еды с числом — следующая еда;
       «утром яблоко в обед огурец» — новый приём посреди фразы начинает новую еду */
    s=s.replace(/([а-я]{3,})\s+(?=(?:\d+|одн[аоиу]|один|два|две|три|четыре|пять|шесть|семь|восемь|девять|десять|пол)\s*(?:веточ|ломт|кус|стакан|чашк|круж|ложк|штук|зубч|пуч|дол[еь]|горст|тарел|банк|пачк|бутыл|миск|пиал|порци)[а-я]*\s+(?!(?:и|а|с|со|на|в|еще|потом|по|для)(?:\s|$))[а-я]{3,})/g,function(m,w,at,all){
      var seg=all.slice(0,at).split(/[,.;:!?]|\s(?:и|а|потом|плюс|затем)\s/).pop();
      return /(\d|(^|\s)(одн[аоиу]|один|два|две|три|четыре|пять|шесть|семь|восемь|девять|десять|пол)(\s|$))/.test(seg)?w+' , ':m });
    s=s.replace(/([а-я]{3,}|\s[гл]|мл|\d)\s+(?=(?:(?:в|на)\s+(?:обед|ужин|завтрак|полдник)|утром|вечером)(?=\s))/g,'$1 , ');
    /* «3 веточки укропа помидор 300 г» — после «число мера продукт» новое слово со своим числом — следующая еда */
    s=s.replace(/((?:^|\s)\d+\s*(?:веточ|ломт|кус|стакан|чашк|круж|ложк|штук|зубч|пуч|дол[еь]|горст|тарел|банк|пачк|бутыл|миск|пиал|порци)[а-я]*\s+(?![а-я]*(?:ого|его|ых|их|ой|ый|ий|ая|ое|ые|ую)\s)[а-я]{3,})\s+(?=(?![а-я]*(?:ого|ой|ый|ий|ая|ое|ые|их|ых|ую|яя)\s)[а-я]{3,}\s+\d)/g,'$1 , ');   // «2 куска домашнего пирога 1 яблоко» — «домашнего» ещё не продукт
    if(SP) s=s.replace(/(\sсо?\s+[а-я]+(?:ой|ей|ом|ем|ами|ями|ью))\s+и\s+([а-я]{3,}(?:ой|ей|ом|ем|ами|ями|ью))(?=[\s,.;:!?]|$)/g,'$1 с $2');   // Meal 33.12
    s=s.replace(/(\s[а-я]{3,})\s+(?:(?:там|тут|в н[её]м|в ней)\s+(?:нет|не было)(?=[\s,.;!?]|$)|нет(?=\s*$))/g,'$1 ⊗ ');   // «а масла там нет» — этого не было (Т1, 25.11.2026)
    s=s.replace(/[\s,.;!]+нет(?:\s*,?\s*(?:неправильно|не так|не то|ошибся|ошиблась|исправь|точнее))*[\s,.;!]+/g,' , ¶ ');
    /* «масло ещё 4 грамма оливковое» — вес этого масла, а не новая еда (Т4, 25.11.2026) */
    /* «200 г копчёного мяса ещё красное соленье 100 г»: вес и название уже были — «ещё» начинает новую еду («сыр 200 г ещё хлеб» делилось и раньше); «ещё немного», «ещё раз» в конце не трогаем (диктовка с абхазским мясом, 05.12.2026) */
    if(SP) s=s.replace(/\sеще\s+(?=[а-я]{3,})(?!(?:немного|чуть|раз|столько|добавк)[а-я]*(?:\s*$|\s*[,.;]))/g,function(m,off,all){ var seg=all.slice(0,off).split(/[,.;:!?]|\s(?:и|а|потом|плюс|затем)\s/).pop(); return /\d/.test(seg)&&/[а-я]{3,}/.test(seg)?' , ':m });
    if(SP) s=s.replace(/\sеще\s+(?=\d)/g,function(m,off,all){ var seg=all.slice(0,off).split(/[,.;:!?]|\s(?:и|а|потом|плюс|затем)\s/).pop(); return /\d/.test(seg)||!/[а-я]/.test(seg)?' , ':' ' }).replace(/([а-я])\s+([▽◇△])\s*(?=[а-я])/g,'$1 , $2 ');   // Meal 33.12: «груша 180 ещё 180 г гречки» — две еды
    var bits=s.split(/([,.;:!?\n…]+|\s(?:и|а|потом|плюс|затем)\s)/);
    if(SP) bits=joinBits(bits);
    return bits.filter(function(x,i){ return i%2===0 }).map(function(c){ return c.replace(/#/g,',').replace(/\s+/g,' ').trim() }).filter(Boolean)
      .map(function(c){ var mk='', other=OTHER_EATER&&OTHER_EATER.exec(c);
        var otherAtEnd=other&&other[2]!==undefined&&c.slice(0,other.index).indexOf('⊗')<0;
        if(other) c=c.slice(0,other.index)+' '+c.slice(other.index+other[0].length);
        c=c.replace(MK,function(x){ mk+=x; return ' ' }).replace(/\s+/g,' ').trim();
        var neg=c.indexOf('⊗')>=0; if(neg) c=c.replace(/⊗/g,' ').replace(/\s+/g,' ').trim();
        var corr=c.charAt(0)==='¶'; if(corr) c=c.slice(1).trim(); var mn=c.match(/⊖([\d.]+)/); if(mn) c=c.replace(mn[0],' ').replace(/\s+/g,' ').trim();
        var parts=one(c);
        if(other){
          /* «мой сок 200 мл, пиво пил сосед» — без запятой разбор всё равно видит два продукта.
             Свою часть сохраняем, если она с количеством и явно названа своей, а имя едока относится к концу фразы. */
          var own=otherAtEnd&&parts.length>1&&OWN_POSSESSIVE.test(parts[0])&&/\d/.test(parts[0])&&isFood(parts[1]);
          return parts.map(function(x,i){ return own&&i===0?x.replace(OWN_POSSESSIVE,' ')+' ⊙':x+' ⊚' }) }
        if(corr&&parts.length) parts=parts.map(function(x,i){ return (i?'¤':'¶')+x });   /* «нет, огурца 80 редиски 45» — поправка и у второй названной еды (Т1, 25.11.2026) */ if(mn&&parts.length) parts[parts.length-1]+=' ⊖'+mn[1]; if(mk&&parts.length){ parts[parts.length-1]+=' '+mk; if(mk.indexOf('⊙')>=0) parts=parts.map(function(x,i){ return i<parts.length-1?x+' ⊙':x }) } if(neg) parts=parts.map(function(x){ return x+' ⊗' }); return parts })
      .reduce(function(a,c){ return a.concat(c) },[]);
  }
  function one(c0){
    var chRe=SP&&SP.choice?SP.choice():null; if(chRe){ chRe.lastIndex=0; var hc=chRe.test(' '+c0+' '); chRe.lastIndex=0; if(hc) return [c0] }   // «гречка или рис» — выбор, а не список (choiceOf в core)
    return [c0].filter(Boolean).map(function(c){ if(!/\d/.test(c)) return c; var seen={}; return c.split(' ').filter(function(w,i,ws){ if(kindOf(w)!=='F') return true; if(seen[w]&&ws[i-1]!==w) return false; seen[w]=1; return true }).join(' ') })
      .reduce(function(a,c){ return a.concat(bareList(c)||splitItems(c).reduce(function(b,x){ return b.concat(numList(x)||[x]) },[])) },[]);
  }
  /* «хлеб рис»: в базе только «Хлеб … из муки бурого риса» — второе слово там сырьё, а не часть названия */
  function madeOf(c,ws){
    var l=parseText(c).lines[0], f=l&&FOODS[l.fid||(l.alts||[])[0]]; if(!f) return false;
    var n=norm(f.n), at=n.search(/\sиз\s/); if(at<0) return false;
    var head=n.slice(0,at).split(/[^а-я]+/).filter(Boolean), tail=n.slice(at).split(/[^а-я]+/).filter(Boolean), has=function(list,w){ return list.some(function(x){ return dishSame(norm(w),x) }) };
    return ws.some(function(w){ return !has(head,w)&&has(tail,w) });
  }
  /* «яблоко огурец помидор» — список без запятых и «и»: каждое слово — отдельный понятный продукт, и блюда со всеми этими словами в базе нет (хвосты разборов, 22.11.2026) */
  function bareList(c){
    if(!SP||/\d/.test(c)) return null;
    var ws=c.split(' ').filter(Boolean); if(ws.length<2||ws.length>5) return null;
    if(ws.some(function(w,i){ return ws.slice(0,i).some(function(x){ return norm(x).slice(0,4)===norm(w).slice(0,4) }) })) return null;   // «американо американо» — повтор, а не список
    if(!ws.every(function(w){ var n=norm(w); return /^[а-я]{3,}$/.test(n)&&kindOf(w)==='F'&&!descr(w)&&!J_INS.test(n)&&!J_ADJ.test(n)&&!SIZE.test(n) })) return null;
    var KD=((window.HappyMealSpeechData||{}).live_speech||{}).kinds;   // «смузи банан клубника» — такое блюдо в базе есть: одно, а не три
    if(dishHas(c,tokensOf(c))&&(!madeOf(c,ws)||KD&&actRx(KD.dish).test(norm(ws[0])))||kindPair(ws,false)) return null;
    /* «соус ткемали», «аджика соус»: слово «соус» рядом с одним названием — пояснение к нему, а не второй продукт (соевый) (07.12.2026) */
    if(ws.length===2){ var sw=ws.filter(function(w){ return /^соус(а|ом|ы)?$/.test(norm(w)) }); if(sw.length===1){ var ot=ws.filter(function(w){ return sw.indexOf(w)<0 })[0]; if(/^[а-я]{3,}$/.test(norm(ot))&&kindOf(ot)==='F') return [ot] } }
    return ws.every(function(w){ var r; try{ r=parseText(w).lines }catch(e){ return false } return r.length===1&&(r[0].st==='ok'&&r[0].fid||r[0].st==='pick'&&(r[0].alts||[]).length&&related(r[0].alts[0],[norm(w)])) }) ? ws : null;   // «какое яблоко?» — вопрос о каждом слове, а не одно блюдо
  }
  /* «сыр сулугуни», «кофе латте», «сок апельсин» — общее слово и вид: один продукт. dish — ещё и блюдо с любым уточнением («суп борщ 300») */
  function kindPair(ws,dish){
    var K=((window.HappyMealSpeechData||{}).live_speech||{}).kinds; if(!K) return false;
    var food=function(w){ var l; try{ l=parseText(w).lines[0] }catch(e){ return null } return l&&FOODS[l.fid||(l.alts||[])[0]]||null };
    return ws.some(function(w,i){
      var n=norm(w), next=ws[i+1]; if(actRx(K.tag).test(n)) return true;
      if(!next) return false; if(dish&&actRx(K.dish).test(n)) return true;
      if(!actRx(K.group).test(n)) return false;
      var a=food(w), b=food(next); if(actRx(K.extra).test(norm(next))||b&&norm(b.n).split(/[^а-я]+/).indexOf(n)>=0) return true;
      return !!(a&&b&&a.b&&b.b&&!/^Z/.test(a.b+b.b)&&a.b.charAt(0)===b.b.charAt(0)) });
  }
  /* «хлеб рис 200», «яйцо огурец сыр 30» — число относится к последнему, остальные названы без веса (карта ситуаций, 209) */
  function numList(c){
    if(!SP) return null;
    var m=/^((?:[а-я-]{3,} ){1,4}[а-я-]{3,})(?: (\d.*))?$/.exec(c), l=m&&bareList(m[1]);
    if(!l||kindPair(l,true)) return countList(c);
    if(m[2]) l[l.length-1]+=' '+m[2];
    return l;
  }
  function prepChunk(c){
    var o={text:c,raw:c,dup:null,range:null,size:null,corr:c.charAt(0)==='¶',corr2:c.charAt(0)==='¤'};
    if(o.corr2){ c=c.slice(1); o.text=o.raw=c }
    if(c.indexOf('⊗')>=0){ o.neg=true; c=c.replace(/⊗/g,' ').replace(/\s+/g,' ').trim(); o.text=o.raw=c }
    if(o.corr) c=c.slice(1);
    /* пометки словаря: ≈ примерно; ⊕ ⊘ множитель меры; ▽ ◇ △ количество без числа */
    (c.match(MK)||[]).forEach(function(x){ if(x==='⊙') o.own=true; else if(x==='⊚') o.other=true; else if(x==='≈') o.approx=true; else if(SP&&SP.marks.fac[x]) o.fac=SP.marks.fac[x]; else if(SP&&SP.marks.vague[x]) o.vague=SP.marks.vague[x] });
    c=c.replace(MK,' ');
    /* «гречку не взвешивал», «не завтракал, на обед суп»: глагол уже убран, одинокое «не» — не часть названия. Раньше оно находило «Йогурт, не менее 3,5 % жира», и он записывался сам */
    if(SP&&/(?:^|\s)н[еи]\s*$/.test(c)){ c=c.replace(/(?:^|\s)н[еи]\s*$/,'').replace(/\s+/g,' ').trim(); o.text=o.raw=c; if(!c) o.skip=true }
    /* «борщ 300 г, было жирно», «не очень» — о том, какой была еда. Раньше «жирно» дописывало «Творог жирный», а «очень» — «Горчица очень острая» (25.12.2026) */
    if(SP&&LIVE&&LIVE.remark(c)){ c=''; o.text=o.raw=c; o.skip=true }
    var mn=c.match(/⊖([\d.]+)/); if(mn){ o.minus=+mn[1]; c=c.replace(mn[0],' ') }
    var tw=c.match(/⊜([\d.]+)/); if(tw){ o.each=+tw[1]; c=c.replace(/⊜[\d.]+/g,' ').replace(/\s+/g,' ').trim(); o.text=o.raw=c }   // «три котлеты по 80 г»: вес одной штуки
    var t=' '+c+' ';
    /* названы граммы или миллилитры — тара рядом лишь описание: «большая чашка 400 мл бульона» */
    if(new RegExp('\\d\\s*'+VOL+'(?=\\s)').test(t)&&new RegExp('\\s'+CUP+'(?=\\s)').test(t))
      t=t.replace(new RegExp('\\s(?:(?:один|одна|одну|больш\\S*|маленьк\\S*)\\s+)?'+CUP+'(?=\\s)','g'),' ');
    /* Meal 33.9: названы граммы или миллилитры — они главнее куска, штуки и другой меры рядом: «кусок хлеба 20 г» — 20 г */
    if(SP&&new RegExp('\\d\\s*'+VOL+'(?=\\s)').test(t)){
      var w0=t.trim().split(/\s+/), isNum=function(x){ return /^\d+(,\d+)?$/.test(x)||numOf(norm(x))!==null };
      var gramsFirst=function(add){ var keep=[];
        w0.forEach(function(w,i){ var un=unitOf(norm(w));
          if(un&&!/^(г|кг|мл|л)$/.test(un)){
            if(add&&spoonU(w)){ var j=keep.length-1; while(j>=0&&(isNum(keep[j])||spoonU(keep[j]))) j--; if(j>=0&&/^(с|со)$/.test(norm(keep[j]))){ keep.push(w); return } }
            var pv=keep[keep.length-1]; if(pv!=null&&isNum(pv)&&!new RegExp('^'+VOL+'$').test(w0[i+1]||'')) keep.pop(); return }
          keep.push(w) });
        return keep.join(' ') };
      t=' '+gramsFirst(false)+' ';
      /* «творог со столовой ложкой мёда 200 г», «творог с 2 ложками мёда 200 г»: ложки сразу после «с» — мера добавки, а не всего блюда.
         Её видит только разбор «А с Б» (splitComposite); всё остальное — как раньше (решение Астамура 22.11.2026) */
      var tAdd=gramsFirst(true); if(tAdd!==t.trim()) o.textAdd=tAdd;
    }
    /* Meal 33.12: «одна груша 180» — штука названа, а число в конце без меры — её вес в граммах */
    if(SP){ var og=t.match(/^\s1\s+((?:[а-я-]+\s+){1,3})(\d{2,4})\s$/); if(og&&!og[1].trim().split(/\s+/).some(function(w){ return kindOf(w)!=='F' })) t=' '+og[1]+og[2]+' г ' }
    var words=t.trim().split(/\s+/), out=[];
    words.forEach(function(w,i){
      var prev=out[out.length-1];
      if(prev!=null&&w===prev){
        if(/^\d/.test(w)) return;                       // «50 50 г» — одно число
        o.dup=w; return;                                // «груша груша», «хлеба хлеба»
      }
      if(prev!=null&&/^\d+$/.test(prev)&&/^\d+$/.test(w)){ o.range=[+prev,+w]; out[out.length-1]=w; return }   // «140 150 г», «25 250 г»
      /* «суп 280 грамм 300» — две цифры про один вес, а не 580 г (карта ситуаций, 206) */
      if(SP&&i===words.length-1&&/^\d{2,4}$/.test(w)&&prev!=null&&/^(г|гр|грам+[а-я]*)$/.test(prev)&&/^\d{2,4}$/.test(out[out.length-2]||'')&&out[out.length-2]!==w){ o.range=[+out[out.length-2],+w]; out[out.length-2]=w; return }
      out.push(w);
    });
    t=' '+out.join(' ')+' ';
    var sz=t.match(/\s(маленьк|небольш|средн|больш|крупн)\S*(?=\s)/);
    if(sz){ if(!new RegExp(CUP).test(t)) o.size=/^(маленьк|небольш)/.test(sz[1])?'маленький':/^средн/.test(sz[1])?'средний':'большой'; t=t.replace(sz[0],' ') }
    o.noUnit=!t.trim().split(/\s+/).some(function(w){ return kindOf(w)==='U' });
    /* «борщ без сметаны», «чурчхела без фундука», «мамалыга без сыра»: чего нет в блюде, того в нём и не ищем; блюдо, где оно есть, не подходит (22.11.2026).
       «Без масла», «без сахара», «без кожи», «без соуса» — как раньше: такие варианты в базе так и названы. «Без мяса», «без глютена» — lacksFix */
    var lk=SP&&LIVE?LIVE.lacks(t.trim()):null; if(lk){ o.lacks=lk; if(lk.plain) t=' '+lk.text+' ' }
    if(SP&&LIVE&&!(lk&&lk.plain)) t=plainPlate(t);
    if(SP){ var wo=[], two=t.replace(/(^|\s)без\s+((?:[а-я-]+(?:ого|его|ой|ей|ых|их)\s+)?)([а-я-]{3,})(?=\s)/g,function(m,a,adj,x){
        if(typeof COND_W!=='undefined'&&(COND_W.test(x)||adj&&COND_W.test(adj.trim()))||/^(мяс|рыб|овощ|фрукт|ягод|молоч|животн|глютен|лактоз|кофеин|газ|добав)/.test(x)) return m;
        wo.push(woStem(x)); return a+' ' });
      if(wo.length){ o.wo=wo; o.textWo=two.replace(/\s+/g,' ').trim() } }
    o.text=t.replace(/\s+/g,' ').trim(); if(o.textAdd) o.textAt=o.text;
    o.hasNum=/\d/.test(o.text)||o.text.split(' ').some(function(w){ return numOf(norm(w))!==null||!!unitOf(norm(w)) });
    return o;
  }
  /* Meal 33.9 · решения Астамура 17.11.2026: своя мера человека — первой; не спрашивать, пока есть за что зацепиться */
  function speechLine(l,c){
    preferPlain(l);
    var id=l.fid||l.alts[0], f=FOODS[id]; if(!f) return;
    if(l.explicit&&l.u==='мг'){ l.q=l.q/1000; l.u='г'; l.g=l.q }   // «соль 500 мг» — полграмма, а не 500 г (24.12.2026)
    var kou=l.explicit&&l.u==='ккал'?SP.ownUnit(f,c.raw||c.text):null; if(kou){ l.u=kou; l.q=1; l.g=gramsFor(id,1,kou) }
    /* «батончик 200 ккал» — вес по калориям, примерно; «чёрный кофе 100 ккал» — столько в нём не бывает: обычная порция, а не десять литров */
    if(l.explicit&&l.u==='ккал'){ var kw=f.k>0?Math.round(l.q/f.k*100):0;
      if(kw>0&&kw<=1500){ l.q=kw; l.u='г'; l.g=kw; l.approx=true } else { l.u=defUnit(f); l.q=l.u==='г'?100:1; l.g=gramsFor(id,l.q,l.u); l.explicit=l.u!=='г'; l.approx=true } }
    var mass=new RegExp('\\d\\s*'+VOL+'(?=\\s)').test(' '+c.text+' ');
    if(!mass){ var ou=SP.ownUnit(f,c.raw||c.text); if(ou&&l.u!==ou){ l.u=ou; if(!l.explicit) l.q=1; l.explicit=true; l.g=gramsFor(id,l.q,l.u) } }
    /* мера словами у продукта USDA — его своя мера: «ломтик пепперони» — ломтик USDA 9,8 г, а не общий 30 г (журнал ошибок, 24.11.2026) */
    if(l.explicit&&l.u){ var uk=SP.usdaUnit&&SP.usdaUnit(f,l.u); if(uk){ l.u=uk; l.g=gramsFor(id,l.q,l.u) } }
    /* у выбранного продукта нет такой меры, а у соседнего есть («пять колец лука» — лук, а не луковый сок) */
    /* …или у соседнего мера своя, а у выбранного только общая («ложка мисо» — паста, а не мисо-суп) */
    function own(fx,u){ return (fx.own&&fx.own[u])||(fx.por&&fx.por[u])||SP.group(fx,u) }
    if(l.explicit&&l.u&&l.u!=='г'&&l.u!=='шт'&&!own(f,l.u)&&!(l.u==='кусок'&&own(f,'ломтик'))){
      var fw0=String(l.spoken||l.name||'').split(' ').filter(Boolean), had=SP.weight(f,l.u),
          alt=(l.alts||[]).filter(function(x){ return x!==id&&FOODS[x]&&(had?own(FOODS[x],l.u):SP.weight(FOODS[x],l.u))&&headOk(x,fw0) })[0];
      if(alt){ l.alts=[alt].concat(l.alts.filter(function(x){ return x!==alt })); l.fid=alt; l.st='ok'; id=alt; f=FOODS[alt]; l.g=gramsFor(id,l.q,l.u) }
    }
    /* «семечки 20 штук», «чипсы 10 штук»: веса штуки у продукта нет, общие 100 г давали 2 кг семечек — спросить вес одной. «Люля-кебаб 2 штуки» — по 100 г, как раньше (проба сайта, 01.01.2027) */
    if(l.explicit&&l.u==='шт'&&!c.each&&(l.q>=5||/чипс|семе[чн]|сухар|изюм|крекер|гренк|попкорн|кукурузн|орех|ягод|креветк|соломк|снек|корнишон|инжир суш|палочк|крылья|крылыш/i.test(f.n||f.name||''))&&!(f.por&&f.por['шт'])&&!(f.own&&f.own['шт'])&&!SP.group(f,'шт')){ l.count=l.q; l.countU=null; l.explicit=false; if(byPiece(l)) return }
    if(l.explicit&&l.u&&l.u!=='г'&&l.u!=='шт'&&!SP.weight(f,l.u)){
      if(l.u==='кусок'&&own(f,'ломтик')){ l.u='ломтик';   /* кусок — ломтик только своей мерой продукта (хлеб, сыр, колбаса); общий ломтик 30 г не берётся — спросить один раз */
        l.g=gramsFor(id,l.q,l.u) }
      else if(l.u==='порция'&&SP.usual(f,false)){ l.u=SP.usual(f,false); l.g=gramsFor(id,l.q,l.u); l.approx=true }
      else { l.count=l.q; l.countU=l.u; l.explicit=false }
    }
    if(c.fac&&l.explicit&&l.u!=='г'&&!l.facDone){ l.facDone=true; l.q=Math.round(l.q*c.fac*100)/100; l.g=gramsFor(id,l.q,l.u); l.approx=true }
    if(c.approx) l.approx=true;
    if(c.vague&&!l.explicit) l.vague=c.vague;
    if(c.each&&l.explicit&&l.u!=='г'){ l.each=c.each; l.g=Math.round(l.q*c.each*10)/10 }
  }
  /* способ не назван — обычный продукт: «пучок укропа» — свежий укроп, а не семена и не сушёный (правило Астамура 24.10: без способа — сырое) */
  var DRYW=/(семен|сушен|молот|сублимир|порош|консерв|маринов|солен|копчен|вялен|заморож)/;
  /* «сухая колбаса», «сухие грибы» — сушёное названо словом «сухой» (диктовки шортката id 123, 23.11.2026) */
  var DRYS=/\sсух(ой|ая|ое|ие|ую|ого|их|им|ими)\s/;
  var DRIEDW=/(семен|сушен|молот|сублимир|порош)/;
  /* этот продукт человек уже записывал, не называя способа */
  function saidPlain(fid){
    var ds=Object.keys(DB.days||{}).sort();
    for(var i=ds.length-1;i>=0;i--){ var it=(DB.days[ds[i]].items)||[]; for(var j=it.length-1;j>=0;j--){ if(it[j].fid===fid&&it[j].said) return !DRYW.test(norm(it[j].said)) } }
    return false;
  }
  function preferPlain(l){
    if(l.pin) return;
    var ids=(l.fid?[l.fid]:[]).concat(l.alts||[]).filter(function(x,i,a){ return x&&FOODS[x]&&a.indexOf(x)===i }); if(ids.length<2) return;
    var said=norm(String(l.spoken||l.name||'')), fw=said.split(' ').filter(Boolean);
    if(!DRYW.test(norm(FOODS[ids[0]].n))||DRYW.test(said)||DRYS.test(' '+said+' ')) return;
    /* записанное раньше справочник не вытесняет: «чернослив» остаётся черносливом, а не «Чернослив, обезвоженный…, свежий», «тунец» после консервированного — консервированным.
       Сушёное, названное словом, — как раньше: были «сушёные грибы», сказано «грибы» — обычные (29.12.2026) */
    var keep=!loose(ids[0],fw)&&(!DRIEDW.test(norm(FOODS[ids[0]].n))||saidPlain(ids[0]));
    var ok=ids.filter(function(x){ return !DRYW.test(norm(FOODS[x].n))&&!/обезвож/.test(norm(FOODS[x].n))&&headOk(x,fw)&&!(keep&&loose(x,fw)) })[0]; if(!ok) return;
    l.fid=ok; l.alts=[ok].concat(ids.filter(function(x){ return x!==ok })); l.st='ok'; l.picked=true; l.g=gramsFor(ok,l.q,l.u);
  }
  /* обычная мера подставляется только в новой диктовке и после ответа на вопрос; в поправках и заменах («перепиши капучино на кефир») количество остаётся прежним */
  var FILLOK=false;
  /* привычная порция человека: сколько этого продукта он сам называл в последних записях (чаще всего; при равенстве — последнее).
     Записи с «≈», которые бот поставил сам, и нажатия счётчиков не считаются. Решение Астамура 17.11.2026 22:08 */
  function habit(fid){
    var seen=[], ds=Object.keys(DB.days||{}).sort();
    for(var i=ds.length-1;i>=0&&seen.length<5;i--){ var it=(DB.days[ds[i]].items)||[]; for(var j=it.length-1;j>=0&&seen.length<5;j--){ var x=it[j]; if(x.fid===fid&&!x.approx&&!x.tap&&x.q>0&&x.u) seen.push(x) } }
    if(!seen.length) return null;
    var cnt={}, best=null; seen.forEach(function(x){ var k=x.q+'|'+x.u; cnt[k]=(cnt[k]||0)+1 });
    seen.forEach(function(x){ if(!best||cnt[x.q+'|'+x.u]>cnt[best.q+'|'+best.u]) best=x });
    return {q:best.q,u:best.u};
  }
  /* «Две котлеты», позже «котлета» — одна: еда, которую человек считал штуками, в единственном числе значит одна штука (решение Астамура 24.12.2026).
     «Котлеты», «яйца» и собирательные «черешня», «картошка», «печенье» — сколько он обычно берёт, как и «кофе», «каша».
     numSaid: 1 — названа одна, 2 — несколько, 0 — по слову не видно. Смотрим на слово самого человека (phrase): словарь речи меняет число —
     «помидоры» → «помидор», «блин» → «блины». after — слово стоит после «с» */
  var ONEU=/^(?:шт|маленький|средний|большой|крупный|(?:extra )?(?:small|medium|large)(?: \(.*\))?|patty|sandwich|cookie|roll|link|frankfurter|pancake|muffin|biscuit|egg|fruit|piece)$/;
  function numSaid(food,fid,u,phrase,after){
    var W=(window.HappyMealSpeechData||{}).one_piece; if(!W||!SP||!ONEU.test(u||'')||!FOODS[fid]) return 0;
    var real=function(x){ return x.length>2&&!NEUTRAL.test(x) }, ws=String(food||'').split(' ').map(norm).filter(real), n=ws.filter(function(x){ return !ADJ.test(x)&&!ADJF.test(x) })[0]||ws[ws.length-1]; if(!n) return 0;
    var own=norm(phrase).split(/[^а-я-]+/).filter(real), w=own.filter(function(x){ return x===n })[0]||own.filter(function(x){ return norm(SP.prepare(x)).split(' ').indexOf(n)>=0||sim(x,n)>=1.8 })[0]; if(!w) return 0;
    var b=words(fid)[0]||'', stem=w.slice(0,-1);
    if(new RegExp(W.mass).test(w)) return 0;
    if(new RegExp(W.many).test(w)) return 2;
    if(new RegExp(W.fixed).test(w)) return 1;                                             // «киви», «авокадо» не меняются
    if(/(?:[ыи]|[ыи]х|[ыи]е|[ое]в|[аяыи]ми|[ая]х|[ая]м)$/.test(w)) return 2;               // «котлеты», «сосисками», «бананов»
    if(/[ая]$/.test(w)) return b===stem?0:b===stem+'о'?2:1;                                // «банана», «яйца», «котлета»
    if(/ей$/.test(w)) return after&&b===w.slice(0,-2)+'я'?1:0;                             // «с вафлей», но не «пельменей»
    if(/[бвгджзклмнпрстфхцчшщ]$/.test(w)) return b===w+'а'||b===w+'я'||b===w+'о'?2:1;       // «котлет», «банан»
    return 1;                                                                             // «котлету», «яблоко», «пирожное», «пельмень», «с котлетой»
  }
  function habitFill(l){
    if(!SP||!l.fid||l.count||!FOODS[l.fid]||Object.keys(FOODS[l.fid].own||{}).length) return false;   // своя мера человека — первой
    var hb=habit(l.fid);
    /* «рыба»: готовой её бот пишет впервые, а порция человека известна по прежним записям, 150 г. Штуки не переносятся: «съел яйцо» — одно (24.12.2026) */
    if(!hb&&(l.took||l.cooked)&&(l.alts||[])[1]&&kindKey(l.alts[1])===kindKey(l.fid)){ hb=habit(l.alts[1]); if(hb&&hb.u!=='г') hb=null }
    if(!hb) return false;
    var one=hb.q!==1&&!l.vague&&numSaid(l.spoken||l.name,l.fid,hb.u,l.phrase)===1;
    var q=one?1:Math.round(hb.q*(l.vague||1)*100)/100, g=gramsFor(l.fid,q,hb.u); if(!(g>0)) return false;
    l.q=q; l.u=hb.u; l.g=g; l.explicit=true; l.approx=true; l.usual=true; l.habit=!one; return true;
  }
  function isOwn(id){ return !!id&&(DB.foods||[]).some(function(f){ return f&&f.id===id&&!f.supplement }) }
  /* Meal 33.12 · слово человека → точный продукт базы (словарь, product_pins): «квашеная капуста» — капуста, а не её сок */
  var PINC={};
  function pinFid(name){
    var k=norm(name); if(PINC[k]!=null&&FOODS[PINC[k]]) return PINC[k];   // продукт BLS убрали из библиотеки — найти заново, а не вернуть пустой id
    var ids=[], r; try{ r=parseText(String(name).replace(/[,—()«»]+/g,' ').replace(/\s+/g,' ').trim()) }catch(e){ r={lines:[]} }
    r.lines.forEach(function(x){ ids=ids.concat([x.fid]).concat(x.alts||[]) });
    var id=ids.filter(function(x){ return x&&FOODS[x]&&norm(FOODS[x].n)===k })[0]||null;
    /* разбор названия мог уйти к недавнему соседу (после «лодочка без масла» — только она): тогда точное название ищется в списке и в BLS. Разбор хлеба и круп 22.11.2026 */
    if(!id&&typeof LIST!=='undefined'){ var hitL=LIST.filter(function(f){ return f&&norm(f.n)===k })[0]; if(hitL&&FOODS[hitL.id]) id=hitL.id }
    if(!id&&typeof BLS!=='undefined'&&BLS&&BLS.f&&typeof bindTmp==='function'){ var row=BLS.f.filter(function(r){ return norm(r[1])===k })[0]; if(row){ var bid=bindTmp(row[0]); if(FOODS[bid]) id=bid } }
    if(id) PINC[k]=id; return id;
  }
  function pinLine(l,c){
    if(!SP||!SP.pin||c.memPart||l.ofp) return;
    var hit=SP.pin(tokensOf(c.text),c.text,l.u,!!(c.vague||l.vague),!l.explicit); if(!hit) return;
    if(hit.insteadOf){
      var candidate=FOODS[l.fid||l.alts[0]];
      var recent=lastOf(tokensOf(c.text)[0]);
      if(recent) candidate=FOODS[recent.fid];
      if(!candidate||norm(candidate.n)!==norm(hit.insteadOf)) return;
    }
    if(hit.keepIf&&l.st==='ok'&&FOODS[l.fid]&&actRx(hit.keepIf).test(norm(FOODS[l.fid].n))){
      l.fixedDish=!!hit.fixedDish; l.bls=0; l.pin=hit.rule; return;
    }
    var id=pinFid(hit.name)||(hit.fallback&&pinFid(hit.fallback)); if(!id) return;
    if(hit.fixedDish) l.fixedDish=true;
    if(l.fid===id&&l.st==='ok'&&!l.bls) return;
    l.alts=[id].concat((l.alts||[]).filter(function(x){ return x!==id })).slice(0,4); l.fid=id; l.st='ok'; l.bls=0; l.pin=hit.rule;
    if(!l.explicit){ var f=FOODS[id], u=defUnit(f); l.u=u; l.q=u==='г'?100:1 }
    l.g=gramsFor(id,l.q,l.u);
  }
  function fillUsual(l,force){
    if(!SP||!l.fid||l.count||!(FILLOK||force)) return false;
    if(habitFill(l)) return true;
    var f=FOODS[l.fid], u=SP.usual(f,!!l.vague); if(!u) return false;
    var q=l.vague||1, g=gramsFor(l.fid,q,u); if(!(g>0)) return false;
    l.q=q; l.u=u; l.g=g; l.explicit=true; l.approx=true; l.usual=true; return true;
  }
  function needQty(l){ return !l.explicit&&!isDrink(l.fid)&&!fillUsual(l,true) }
  function histCount(){ var h={}; Object.keys(DB.days||{}).forEach(function(d){ ((DB.days[d]||{}).items||[]).forEach(function(x){ if(MEATIS==='сыр'&&!EATEN&&BYBOT.test(x.note||'')) return; h[x.fid]=(h[x.fid]||0)+1 }) }); return h }   // готовит или взвешивает — готовое, взятое самим ботом, не подсказка

  /* фраза → строки. У каждой строки: ready (можно записать) или ask (о чём спросить) */
  /* «390 г плова, из них 160 г мяса»: блюдо пишется целиком, часть — внутри его веса, не сверху */
  /* «каша с мёдом 200 г, мёда там 15», «картошка с грибами 300 г, грибов 90»: на всё вместе нашлись сами грибы, ничего или только вопрос.
     Сначала — обычное деление «А с Б» с названным весом части, не делится — блюдо без неё, вес за её вычетом (карта ситуаций, 204) */
  function apartOf(text,d,c){
    var real=function(w){ return w&&!/^(с|со)$/.test(w)&&!GENERIC.test(w)&&!NEUTRAL.test(w) }, cw=String(c.spoken||c.name||'').split(' ').filter(real); if(!cw.length) cw=String(c.spoken||c.name||'').split(' ').filter(Boolean);
    var st=cw.map(function(w){ return norm(w).slice(0,3) }).filter(function(x){ return x.length>=3 }), dw=String(d.name||'').split(' ').filter(function(w){ return w&&!/^(с|со)$/.test(w) });
    var bare=dw.filter(function(w){ return !st.some(function(x){ return norm(w).indexOf(x)===0 }) }), f=d.fid||(d.alts||[])[0], total=d.q, left=Math.round((total-c.g)*10)/10;
    var inside=nrm(text).split(/[^а-яa-z]+/).some(function(w){ return st.some(function(x){ return norm(w).indexOf(x)===0 }) });   // «хлеб с маслом»: масло из названия строки уже убрано, но в самой фразе оно есть
    if(!st.length||!bare.length||!inside||!d.explicit||!/^(г|мл)$/.test(d.u)||!(left>0)) return null;
    if(d.fid&&d.st==='ok'&&headOk(f,bare)) return null;
    var two=core(text).lines, weigh=function(l,g){ if(l.comp) l.comp.totDone=true; l.q=g; l.u='г'; l.g=l.fid?gramsFor(l.fid,g,'г'):g; l.explicit=true; l.approx=false; return l }, able=function(l){ return l.fid||l.ask==='pick'&&(l.alts||[]).length };   // вес назван: по обычным порциям блюдо уже не делится
    var said=function(l){ return String(l.spoken||l.name||'').split(' ').some(function(w){ return st.some(function(x){ return norm(w).indexOf(x)===0 }) }) };
    var part=function(l){ return !l.fid&&!inDish(Object.assign({},c,{fid:c.fid||c.alts[0]}),l)?c:weigh(l,c.g) };   // «творог с ягодами 250 г, ягод 50»: «ягод» нашлись сразу — не переспрашивать
    /* без второго упоминания («суп с курицей 300 г») блюдо находится целиком — оно и пишется, часть внутри его веса */
    if(two.length===1&&two[0].fid&&!two[0].ask&&dishLed(two[0].fid,bare.join(' '),cw)){
      if(two[0].fid!==d.fid){ d.fid=two[0].fid; d.alts=two[0].alts||[d.fid]; d.st='ok'; d.ask=null; d.g=gramsFor(d.fid,d.q,d.u) }
      return null }
    if(two.length===1&&two[0].ask==='pick'&&!actRx(LIVE.data().plate.said).test(nrm(text))&&two[0].alts[0]&&covers(two[0].alts[0],bare.concat(cw))) return null;   // «суп с курицей» — самое близкое блюдо, как и без второго упоминания; «каша с маслом» — вопрос
    /* в прошлый раз записано по частям — у строк уже имена продуктов («шампиньоны»): какая часть названа, видно по месту слова до «с» и после */
    if(two.length===2&&two[0].comp&&two[0].comp===two[1].comp&&able(two[0])&&able(two[1])){ var tail=nrm(text).split(/\s(?:с|со)\s/).slice(1).join(' ').split(' ').some(function(w){ return st.some(function(x){ return norm(w).indexOf(x)===0 }) });
      return tail?[weigh(two[0],left),part(two[1])]:[part(two[0]),weigh(two[1],left)] }
    if(two.length===2&&able(two[0])&&(said(two[1])||[two[1].fid].concat(two[1].alts||[]).some(function(x){ return x&&(x===c.fid||related(x,cw)) }))) return [weigh(two[0],left),weigh(two[1],c.g)];
    if(two.length===2&&able(two[1])&&said(two[0])) return [weigh(two[0],c.g),weigh(two[1],left)];   // «говядина с овощами 300 г, говядины 150»
    var one=core(bare.join(' ')+' '+left+' '+d.u).lines[0]; if(!one) return null;
    if(!nrm(text).split(' ').some(function(w){ return RAWW.test(w) })) one.cookDish=c.cookDish=true;   // картошка и грибы внутри блюда — готовые
    return [one,c];
  }
  /* название ведёт само блюдо: «Макароны с сыром» для «макароны, из них сыра 30»; «Гренки (хлеб, обжаренный в масле)» для «хлеб, из них масла 10» — нет */
  function dishLed(id,dish,part){
    var ws=norm(String((FOODS[id]||{}).n||'').split(/[,(—]/)[0]).split(/[^а-яa-z]+/).filter(Boolean), at=function(list){ for(var i=0;i<ws.length;i++) if(list.some(function(q){ return sim(norm(q),ws[i])>=1.8 })) return i; return -1 };
    var d=at(foodNouns(dish.split(' ').filter(Boolean))), k=at(part); return d>=0&&(k<0||d<k);
  }
  function understand(text){
    var mm=String(text).match(/^(.*?)[\s,]+(?:из них|из которых|из него|из нее|из неё|в том числе|в т\\.?\\s?ч\\.?|включая|внутри)\s+(.*)$/);
    if(!mm) return core(text);
    var tail=mm[2], rest='', sp=tail.match(/^(.*?)[\s,]+(?:и\s+)?(?:еще|потом|затем|плюс|отдельно)\s+(.*)$/);
    if(sp){ tail=sp[1]; rest=sp[2] }
    var head; NOSPLIT=true; try{ head=core(mm[1]) } finally { NOSPLIT=false }   // «гречка с курицей 350 г, из них 120 г курицы» — делит названная часть, а не правило «А с Б»
    var comp=core(tail), more=rest?core(rest):{lines:[]};
    var d=head.lines[head.lines.length-1], c=SP?comp.lines[0]:comp.lines[comp.lines.length-1], extra=SP?comp.lines.slice(1):[];   // Meal 33.12
    var ap=SP&&d&&c&&(c.fid||c.alts.length)?apartOf(mm[1],d,c):null;
    if(ap){ head.lines.pop(); extra=ap.concat(extra); d=null }
    if(d&&c&&(c.fid||c.alts.length)){
      var cf=c.fid||c.alts[0];
      var cn=String(c.spoken||c.name||'').split(' ').filter(function(w){ return w&&!NEUTRAL.test(w)&&!GENERIC.test(w) }).join(' ')||(SP&&!c.fid&&COMMON.filter(function(w){ return norm(c.spoken||c.name||'').indexOf(w.slice(0,3))===0 })[0])||String(FOODS[cf].n).split(/[,(—]/)[0].toLowerCase();
      if(d.explicit&&c.g>=d.g){ d.ask='inc'; d.inc={fid:cf,g:c.g,n:cn} }
      else {
        d.inc={fid:cf,g:c.g,n:cn};
        /* «плов» + «баранина» → «Плов с бараниной», если такой есть */
        var cw=String(c.spoken||c.name||'').split(' ').filter(function(w){ return !NEUTRAL.test(w)&&!GENERIC.test(w) }), dn=String(d.spoken||d.name||'');
        if(cw.length&&dn){ var r2=core(dn+' '+cw.join(' ')).lines[0], f2=r2&&(r2.fid||(d.ask==='pick'?null:r2.alts[0]));
          /* «жаркое, из них картошки 180» — не «Картофель для жарки»: название начинается с части, а не с блюда (карта ситуаций, 204) */
          if(f2&&f2!==d.fid&&related(f2,dn.split(' '))&&related(f2,cw)&&(LIVE?dishLed(f2,dn,cw):!(headOk(f2,cw)&&!headOk(f2,dn.split(' '))))){ d.fid=f2; d.alts=[f2].concat(d.alts.filter(function(x){ return x!==f2 })); d.st='ok'; d.g=gramsFor(f2,d.q,d.u); if(d.ask==='pick') d.ask=null } }
      }
    }
    /* часть внутри блюда («из них», «в том числе»): если в базе есть то же блюдо без этой части —
       две записи: блюдо без части = целое − часть, и часть отдельно (мясо — готовое: тушёное, варёное…).
       Нет такого блюда в базе — одна запись с пометкой, а пара «блюдо без части» уходит в список недостающего */
    if(d&&c&&d.inc&&d.ask!=='inc'){
      var dn2=String(d.spoken||d.name||'').trim(), cq=String(c.spoken||c.name||'').split(' ').filter(function(w){ return w&&!GENERIC.test(w) }).join(' ')||String(c.spoken||c.name||'');
      var cstem=norm(cq.split(' ')[0]).slice(0,4), isMeat=MEAT.test(String(c.spoken||c.name||'')+' '+cq);
      /* «омлет с сыром» без «с сыром» — «омлет» */
      var cstems=String(c.spoken||c.name||'').split(' ').concat(cq.split(' ')).map(function(w){ return norm(w).slice(0,3) }).filter(function(x){ return x.length>=3&&!/^(с|со|из|в|на)$/.test(x) });
      var dn2b=(' '+dn2+' ').replace(/\s(с|со)\s+\S+/g,' ').trim();
      var dbare=dn2b.split(' ').filter(function(w){ var n=norm(w); return !cstems.some(function(st){ return n.indexOf(st)===0 })&&!GENERIC.test(n)&&!/^(с|со)$/.test(n)&&!(isMeat&&MEAT.test(n)) }).join(' ')||dn2;
      var dw2=dbare.split(' ').filter(Boolean), pool=[];
      [dbare, dn2, dbare+' без '+cq, dbare+(isMeat?' без мяса':''), dbare+' вегетарианский'].forEach(function(q){ var r=core(q).lines[0]; if(r) pool=pool.concat([r.fid].concat(r.alts||[])) });
      var plain=pool.filter(function(x,i,a){
        if(!x||!FOODS[x]||a.indexOf(x)!==i||!headOk(x,dw2)) return false;
        var n=FOODS[x].n.toLowerCase().replace(/ё/g,'е'), out=n.replace(/\([^)]*\)/g,' ');
        if(cstem&&n.indexOf(cstem)>=0) return false;                        // в названии та же часть — не то
        if(isMeat&&words(x).some(function(w){ return MEAT.test(w) })) return false;
        if(/\s(с|со)\s/.test(out)) return false;                           // «омлет с ветчиной» — другое блюдо
        if(!isMeat&&/без мяса/.test(out)&&MEAT.test(dw2.join(' '))) return false;   // «курица с рисом» — курица, а не растительная замена
        /* в названии только само блюдо и способ приготовления: «Салат греческий», «Пицца „Четыре сыра“» — уже с чем-то внутри */
        var ws=out.split(/[^a-zа-я0-9%]+/).filter(Boolean), skip=false;
        return ws.every(function(w){
          if(skip){ skip=false; return true }
          if(/^(без|на)$/.test(w)){ skip=true; return true }
          if(/^\d/.test(w)||w==='%'||PREP.test(w)||NEUTRAL.test(w)||STF.some(function(pp){ return pp[1].test(w) })||/^(сыр(ой|ая|ое|ые)|жарен|варен|туш|запеч|печен)/.test(w)) return true;
          return dw2.some(function(q){ return sim(q,w)>=1.8||adjStem(q)&&adjStem(q)===adjStem(w) });
        });
      })[0];
      if(plain&&d.g>c.g){
        var cid=null, same=[];
        if(isMeat){
          [['тушеная','туш'],['вареная','вар'],['запеченная','запеч'],['жареная','жар']].some(function(pr){
            var r=core(cq+' '+pr[0]).lines[0]; if(!r) return false;
            [r.fid].concat(r.alts||[]).forEach(function(x){ if(!x||!FOODS[x]) return; var n=FOODS[x].n.toLowerCase().replace(/ё/g,'е');
              if(n.indexOf(pr[1])<0||/\sс\s(?!маслом)|,\s*с\s/.test(n)||n.indexOf(cstem)<0||same.indexOf(x)>=0) return;
              if(/субпродукт|сердц|печен[ьи]|почк|желуд|язык|хвост|фарш|голяшк|паштет|колбас|сосис|котлет/.test(n)) return;   /* мясо из блюда — не субпродукты */ if(!cid) cid=x; same.push(x) });
            return !!cid });
        }
        /* общее слово («сыр»), уже уточнённое избранным, последней записью или привычным вариантом, — это и есть часть:
           после сулугуни «омлет с сыром, из них 80 г сыра» — сулугуни, а не первый продукт с названием на «Сыр …» (фета) */
        if(!cid&&c.generic&&c.fid&&FOODS[c.fid]) cid=c.fid;
        if(!cid){
          /* часть — сама по себе: «сулугуни», а не «Абыста с сулугуни» */
          var cw3=cq.split(' ').filter(Boolean), cp=[c.fid].concat(c.alts||[]); var r3=core(cq).lines[0]; if(r3) cp=cp.concat([r3.fid].concat(r3.alts||[]));
          cid=cp.filter(function(x,i,a){ if(!x||!FOODS[x]||a.indexOf(x)!==i) return false; var o=FOODS[x].n.toLowerCase().replace(/ё/g,'е').replace(/\([^)]*\)/g,' ');
            return !/\s(с|со)\s/.test(o)&&headOk(x,cw3) })[0]||null;
        }
        cid=cid||c.fid||c.alts[0];
        var kinds=SP&&!c.fid&&(c.alts||[]).length>1&&GENERIC.test(norm(c.spoken||c.name||''))&&c.alts;   // «борщ 400 г, мяса там 80» — какое мясо, не сказано: борщ записан, о мясе один вопрос, как у «гречка с мясом 300 г, мяса 100»
        var total=d.g;
        d.fid=plain; d.alts=[plain]; d.st='ok'; d.q=Math.round((total-c.g)*10)/10; d.u='г'; d.g=d.q; d.explicit=true; d.ask=null;
        d.inc=null; d.split={total:total,part:c.g,n:cq};
        c.fid=cid; c.alts=same.length?same:[cid].concat((c.alts||[]).filter(function(x){ return x!==cid })); c.picked=c.alts.length>1; c.st='ok'; c.q=c.g; c.u='г'; c.explicit=true; c.ask=null; c.fromDish=dn2;
        if(kinds){ c.fid=null; c.alts=kinds; c.picked=false; c.ask='pick' }
        head.lines.push(c);
      } else if(!plain) missLog('нет блюда без части',dbare+' без «'+cq+'»',text);
    }
    var res=head; res.lines=head.lines.concat(extra,more.lines); res.others=(head.others||[]).concat(comp.others||[],more.others||[]);
    if(more.meal) res.meal=more.meal; if(!res.orphan) res.orphan=more.orphan;
    return res;
  }
  /* «рис и рыба, риса 150, рыбы 120», «яблоко, груша, яблока два»: еда названа без количества, а дальше в той же фразе — с ним.
     Это одна порция: количество идёт к первой записи, второй нет (28.12.2026). Две порции — «ещё», «потом», другой приём или час, два названных веса
     и «яблоко и яблоко 150 г»: «названо дважды — съедено дважды» (Астамур, 23.12.2026) */
  function weighedLater(lines,text){
    var D=LIVE&&LIVE.data(), apart=D&&D.again_apart&&actRx(D.again_apart); if(!apart||lines.length<2) return;
    var ts=nrm(text).replace(/[.,;:!?…]+(?!\d)/g,' | ').split(/\s+/).filter(Boolean), ss=nrm(SAIDAS||text).replace(/[.,;:!?…]+(?!\d)/g,' | ').split(/\s+/).filter(Boolean), at=0;
    /* «с индейкой» и «индейки» — одно слово, хотя «-ой» похоже на прилагательное; «куриной» и «курицы» — разные */
    function instr(a,b){ return /ой$/.test(a)&&a.slice(0,-2)===b.replace(/[аыуие]$/,'') }
    function same(a,b){ return sim(a,b)>=1.8&&(onlyAdj(a)===onlyAdj(b)||instr(a,b)||instr(b,a)) }
    function inside(a,b){ return a.every(function(x){ return b.some(function(y){ return same(x,y) }) }) }
    function foods(s){ return tokensOf(s).filter(function(w){ return kindOf(w)==='F' }) }
    function saidAt(w){ return ss.map(function(x,i){ return same(w,x)?i:-1 }).filter(function(i){ return i>=0 }) }
    /* «яблоко зелёное… яблоко красное 150 г» — два разных: признаки берутся из сказанного, в разборе цвета уже нет */
    function other(w){
      var at=saidAt(w); if(at.length<2) return false;
      function traits(p){ var o=[], k; for(k=p+1;ss[k]&&onlyAdj(ss[k]);k++) o.push(ss[k]); for(k=p-1;k>=0&&onlyAdj(ss[k]);k--) o.push(ss[k]); return o.filter(function(x){ return !SIZE.test(x) }) }
      var x=traits(at[0]), y=traits(at[at.length-1]); return x.length>0&&y.length>0&&!inside(x,y)&&!inside(y,x);
    }
    /* «чай без сахара, чай с сахаром 200 мл», «молоко 2,5, молоко 3,2 200 мл» — разные; «съел яблоко, выпил чай, съел яблоко 150 г» — два: у каждого свой глагол
       («ел суп, съел супа 300 г» — один и тот же суп). Первая запись терялась (29.12.2026) */
    function differ(a,b){
      function without(l){ var x=/\sбез\s(.*)$/.exec(String(l.raw||'')); return x?foods(x[1].split(/\s(?:с|со|из|в|во|на|под)\s/)[0]):[] }
      function clash(x,y){ var no=without(x.l); return !without(y.l).length&&y.tail.some(function(w){ return no.some(function(z){ return same(z,w) }) }) }
      var at=saidAt(a.main[a.main.length-1]), p=at[0], q=at[at.length-1], ate=/^(?:(?:съ|по|до)?ел|(?:вы|по|до)?пил)[аи]?$/;
      return clash(a,b)||clash(b,a)||!!a.l.fat&&!!b.l.fat&&a.l.fat!==b.l.fat||at.length>1&&ss[p]===ss[q]&&ate.test(ss[p-1]||'')&&ate.test(ss[q-1]||'');
    }
    /* «сыр, бутерброд с сыром 100 г»: второй сыр — часть бутерброда, а хлеб там не назван вовсе, его посчитал бот */
    function inDish(b,a){
      var w=b.main[b.main.length-1], at=saidAt(w), k=at[at.length-1]; if(!at.length) return false;
      while(k&&ss[k-1]!=='|'&&(ss[k-1]==='и'||onlyAdj(ss[k-1])||kindOf(ss[k-1])==='F')) k--;
      return /^со?$/.test(ss[k-1]||'')||at.length<2&&same(w,a.main[a.main.length-1]);
    }
    function byBot(l){ return !l.count&&!l.range&&!l.inc&&!l.split&&!l.fromDish&&!l.waste&&(!l.explicit||!!l.usual||!!l.sameAs||!!(l.comp&&l.comp.ok&&l.approx)) }
    /* «сметана… сметаны 30»: 30 читалось как жирность, а сметана уже названа — это граммы */
    lines.forEach(function(l,j){ if(!l.fat||l.explicit||!/^[^\d%]+ \d+$/.test(l.raw||'')||!lines.some(function(x,i){ return i<j&&byBot(x)&&!x.fat&&foods(x.name||'').some(function(w){ return foods(l.name||'').some(function(y){ return same(w,y) }) }) })) return;
      var w=core(l.raw+' г').lines[0]; if(w&&w.explicit&&w.g>0){ w.meal=l.meal; w.phrase=l.phrase; lines[j]=w } });
    /* main — сама еда, tail — «с молоком», at — где названа */
    var F=lines.map(function(l){
      var tail=foods(String(l.raw||'').split(/\s(?:с|со|из|в|во|на|без|под)\s/).slice(1).join(' ')), full=foods(l.name||'').filter(function(w){ return tail.indexOf(w)<0 }), main=full.length>1?full.filter(function(w){ return !/^мяс(?:о|а|ом)$/.test(w) }):full, p=-1;   // «мясо индейки» — индейка
      for(var k=at;k<ts.length&&p<0;k++) if(ts[k]!=='|'&&main.some(function(w){ return same(w,ts[k]) })) p=k;
      if(p>=0) at=p+1;
      return {l:l,main:main,full:full,tail:tail,at:p};
    }), gone=[];
    /* «огурец средний» — тоже количество: обычная штука, хотя слово «средний» в разборе не остаётся */
    function sized(f){ return SIZE.test(ts[f.at+1]||'')||SIZE.test(ts[f.at-1]||'') }
    F.forEach(function(b,j){
      var l=b.l; if(!j||b.at<0||l.comp||l.range||l.inc||l.split||l.fromDish||l.waste||byBot(l)&&!l.count&&!sized(b)) return;
      var from=b.at, to=b.at+1, next=F[j+1]&&F[j+1].at>=0?F[j+1].at:ts.length;
      while(from&&ts[from-1]!=='|'&&!/^(?:и|да)$/.test(ts[from-1])&&kindOf(ts[from-1])!=='F') from--;
      while(to<next&&ts[to]!=='|') to++;
      if(/^(?:и|да)$/.test(ts[from-1]||'')&&gone.indexOf(F[j-1].l)<0) return;   // «груша и яблоко 150 г» — ещё одно яблоко; «риса 150 и рыбы 120» — уточнение
      var near=F.slice(0,j).filter(function(a,i){
        return a.at>=0&&gone.indexOf(a.l)<0&&byBot(a.l)&&!sized(a)&&(!a.l.meal||!l.meal||a.l.meal===l.meal)&&(i<j-1||ts.slice(a.at,from).indexOf('|')>=0)&&!other(a.main[a.main.length-1])&&!differ(a,b)&&!inDish(b,a)&&!apart.test(' '+ts.slice(a.at+1,to).join(' ')+' ') });
      var eq=near.filter(function(a){ return (inside(a.main,b.main)&&inside(b.main,a.main)||a.main.length===1&&b.main.length===1&&!!l.fid&&a.l.fid===l.fid)&&inside(b.tail,a.tail) }).pop(),   // «чай… чая две чашки»: короткое слово узнаётся по продукту
          whole=eq?[]:near.filter(function(a){ return inside(b.main,a.full)&&inside(b.tail,a.tail) }),   // «куриная грудка… грудка 150», «курица… мясо 150»
          kind=eq||whole.length?[]:near.filter(function(a){ return !a.l.comp&&!a.tail.length&&inside(a.main,b.main)&&a.main.every(function(w){ return GENERIC.test(w)||KINDHEAD.test(w) }) }),   // «рыба… рыба хек 150»
          a=eq||(whole.length===1?whole[0]:kind.length===1?kind[0]:null), x=a&&a.l; if(!x) return;
      if(!x.comp&&(a===kind[0]||!a.tail.length&&eq)){ if(x.meal&&!l.meal) l.meal=x.meal; lines[lines.indexOf(x)]=l; lines.splice(lines.lastIndexOf(l),1); gone.push(l); a.l=l; return }
      var g=l.count?0:gramsFor(x.fid||(x.alts||[])[0],l.q,l.u), cp=x.comp, rest=cp&&cp.total&&!cp.totDone?cp.lines.filter(function(y){ return y!==x&&byBot(y) }):[]; if(!(g>0)||cp&&cp.total&&!cp.totDone&&(rest.length!==1||cp.lines.length!==2||!(cp.total>g))) return;
      x.q=l.q; x.u=l.u; x.g=g; x.explicit=true; x.approx=!!l.approx; x.namedMeasure=l.namedMeasure; delete x.usual; delete x.habit; delete x.sameAs; if(x.ask==='qty') x.ask=null;
      if(rest.length){ var r=rest[0]; cp.totDone=true; r.q=Math.round(cp.total-g); r.u='г'; r.g=gramsFor(r.fid||(r.alts||[])[0],r.q,'г'); r.explicit=true; r.approx=true; delete r.usual; delete r.habit }
      lines.splice(lines.indexOf(l),1); gone.push(l);
    });
  }
  function core(text){
    var res={lines:[],meal:null,orphan:null}, hist=null;
    if(SP){ /* «ребёнок съел…» — ел не владелец дневника; «мне», «себе», «я» — пометка «это моё» */
      text=(' '+text+' ').replace(/(^|\s)(ребенок|дети|малыш|сын|сынок|дочь|дочка|муж|жена|мама|папа|бабушка|дедушка|брат|сестра|гости|гость|друг|подруга|кот|кошка|собака|пес)\s+(?:не\s+)?⊙/g,'$1$2 ')
        .replace(/(^|\s)(мне|себе|я|сам|сама|у меня)(?=\s)/g,'$1⊙'); }
    var cs=chunksOf(text).map(prepChunk), merged=[];
    var carry=null, carryOther=false, carryBuy=false, lastOtherFood='', wantFood=false;
    function qtyOf(txt){ return txt.split(' ').filter(function(w){ var k=kindOf(w); return k==='N'||k==='U' }).join(' ') }
    function foodOf(txt){ return txt.split(' ').filter(function(w){ var k=kindOf(w); return k!=='N'&&k!=='U' }).join(' ') }
    /* вес после «с кетчупом», «со сметаной» меньше 50 г — это вес добавки: сосисок сколько сказано, столько и есть (24.12.2026) */
    function addOwn(txt,w){ var m=/^(.+?)\sсо?\s/.exec(txt), g=/(\d+(?:,\d+)?)\s*(?:г|гр|грам+[а-я]*|мл)$/.exec(w); return !!m&&!!g&&parseFloat(g[1].replace(',','.'))<50&&!!qtyOf(m[1])&&topped(txt) }
    /* «купил булку и сразу съел» — купленное потом съедено: глагол без еды после покупки относится к ней (экзамен 13.12.2026) */
    cs.forEach(function(c,i){ var pv=cs[i-1]; if(i&&(c.own||/(^|\s)(съел\S*|выпил\S*|скушал\S*)(?=\s|$)/.test(' '+c.raw+' '))&&!c.neg&&pv&&!pv.neg&&BOUGHT.test(' '+pv.text+' ')&&!/\d/.test(c.text)&&!tokensOf(c.text.replace(/(^|\s)(сразу|потом|тут|же|там|все|целиком|его|ее|их)(?=\s|$)/g,' ')).length){
      pv.text=(' '+pv.text+' ').replace(/(^|\s)(?:в|из)\s+(?:магазин|холодильник|морозилк)\S*/g,' ').replace(BOUGHT,' ').replace(/\s+/g,' ').trim(); pv.own=true; c.skip=true } });
    cs.forEach(function(c){
      if(c.skip) return;
      /* аккаунт — одного человека: в дневник идёт только то, что съел он сам. «Положила детям по две котлеты и пюре», «ребёнок съел котлету», «мужу три, мне две»:
         чужое не пишется, и это действует до конца фразы, пока человек не сказал про себя («мне», «я», «съела»). Уронил, пролил — тоже не съедено. Решение Астамура 18.11.2026 */
      /* «моя порция плова 250 г», «мой кофе 200 мл» — «мой», «моя порция» значат «съел я», в название не идут (своя и чужая еда, 30.11.2026) */
      if(OWN_POSSESSIVE){ var opRe=new RegExp(OWN_POSSESSIVE.source+'(?:\\s+порци\\S*)?(?=\\s|$)','g'), opT=' '+c.text+' ';
        if(hasW(opRe,opT)){ var opRest=opT.replace(opRe,' ').replace(/\s+/g,' ').trim(); if(opRest&&(tokensOf(opRest).length||/\d/.test(opRest))){ c.text=opRest; c.own=true } } }
      var T=' '+c.text+' ', notEaten=NOTEATEN.test(T), other=c.other||hasW(SUBJ,T)||hasW(RECIP,T);
      /* Meal 33.13: «а рис 100 г не ел» — названное с «не ел», «не стал», «не трогал» в дневник не идёт («не доел» — отдельное правило выше) */
      if(c.neg) notEaten=true;
      /* «купил десяток яиц», «купил молоко и кефир» — купленное не съедено до конца фразы; «купил и съел банан» — съеденное пишется, а голое «купил» в подсказку не идёт */
      var bought=BOUGHT.test(T), ateV=/(^|\s)(съел\S*|поел\S*|выпил\S*|попил\S*|скушал\S*|доел\S*|ел|ела|ели|пил|пила|пили)(?=\s|$)/.test(' '+(c.raw||'')+T);
      if(bought&&(c.own||ateV)&&!c.neg&&!/(^|\s)(уронил|выбросил|выкинул|пролил|разлил|просыпал)/.test(T)){ notEaten=false; bought=false; c.text=T.replace(/(^|\s)(?:в|из)\s+(?:магазин|холодильник|морозилк)\S*/g,' ').replace(BOUGHT,' ').replace(/\s+/g,' ').trim(); T=' '+c.text+' ' }   // «в магазине съел булку» — съедено
      if(bought){ var bf=tokensOf(c.text.replace(NOTEATEN,' ')).join(' '); if(bf) lastOtherFood=bf }   // «купил десяток яиц, два съел» — два яйца
      if(bought&&!c.own&&!ateV) carryBuy=true; else if(c.own||ateV||hasW(OWNW,T)) carryBuy=false; else if(carryBuy&&!other){ notEaten=true; var ob=res.others||[]; if(ob.length&&tokensOf(c.text).length){ lastOtherFood=tokensOf(c.text).join(' '); ob[ob.length-1]+=(/(\d|\sшт|\sг)$/.test(ob[ob.length-1])?' ':' и ')+c.text; return } }
      if(notEaten&&!other&&!tokensOf(c.text.replace(NOTEATEN,' ').replace(/(^|\s)(в|на|из|надо|нужно|положил\S*|взял\S*|убрал\S*)(?=\s|$)/g,' ')).length&&!/\d/.test(c.text)) return;
      if(other||notEaten){
        if(other){ carryOther=true; var lf0=tokensOf(c.text.replace(RECIP,' ').replace(SUBJ,' ').replace(/(^|\s)(испек\S*|пожарил\S*|сварил\S*|приготовил\S*|сделал\S*|положил\S*|налил\S*|дал|дала)(?=\s|$)/g,' ')).join(' ');
          if(lf0){ lastOtherFood=lf0; wantFood=false } else if(/\d/.test(c.text)) wantFood=true }   // «испекла блины детям, сама съела два» — два блина (22.11.2026)
        (res.others=res.others||[]).push(c.text); return }
      if(c.own||hasW(OWNW,T)){
        carryOther=false; c.text=T.replace(OWNW,' ').replace(/\s+/g,' ').trim();
        if(!tokensOf(c.text).length&&/\d/.test(c.text)&&lastOtherFood) c.text+=' '+lastOtherFood;      // «мужу три котлеты, мне две» — две котлеты
        if(!c.text) return }
      else if(carryOther){ var lf1=tokensOf(c.text).join(' '); if(lf1&&(wantFood||/\d/.test(c.text))){ lastOtherFood=lf1; wantFood=false } (res.others=res.others||[]).push(c.text); return }
      var food=tokensOf(c.text), last=merged[merged.length-1];
      /* вторая еда в поправке («нет, огурца 80 редиски 45»): названа раньше — меняется она, новая — просто добавляется */
      if(c.corr2&&food.length){ var s5=function(w){ return norm(w).slice(0,4) }, f5=food.map(s5);
        for(var mj=merged.length-1;mj>=0;mj--){ if(merged[mj].fromCorr) continue; if(tokensOf(foodOf(merged[mj].text)).some(function(w){ return w.length>=3&&f5.indexOf(s5(w))>=0 })){ c.fromCorr=true; merged[mj]=c; return } } }
      if(c.corr&&last){
        /* «…, нет, …»: поправка последнего названного. Только число — меняется количество; назван продукт — меняется продукт */
        res.corrected=true; c.fromCorr=true;
        /* «кефир 2,5 % 160 мл, нет, 1 %» — поменялась только жирность, количество прежнее (Т1, 25.11.2026) */
        var pc=/^(\d+(?:[#,]\d+)?)\s*(?:%|процент\S*)$/.exec(c.text.trim());
        /* «овсянка на воде 170 г, стоп, на молоке…» — поменялось только «на чём»: остальное прежнее, хвост поправки — пояснение */
        var pm=/^(на|с|со|без)\s+([а-я]{3,})/.exec(c.text.trim());
        if(pm&&!c.hasNum){ var pre=new RegExp('(^|\\s)'+pm[1]+'\\s+[а-я]{3,}'); if(pre.test(last.text)){ last.text=last.text.replace(pre,'$1'+pm[0]); return } }
        if(pc&&/\d\s*(?:%|процент)/.test(last.text)){ last.text=last.text.replace(/\d+(?:[#,]\d+)?\s*(?:%|процент\S*)/,pc[1]+'%'); return }
        if(!food.length&&c.hasNum){ last.text=foodOf(last.text)+' '+c.text; last.hasNum=true; last.soft=null; last.range=c.range; if(c.approx) last.approx=true; return }
        /* «макароны 60 г, нет, я готовых съел 140» — в поправке только признак: продукт прежний (Т7, 25.11.2026) */
        var isAdj=function(w){ return W_ADJL.test(norm(w))||/[а-я]{3,}(ый|ий|ой|ая|яя|ое|ее|ые|ие|ых|их|ого|его)$/.test(norm(w)) };
        if(food.length&&food.every(isAdj)){ var base0=tokensOf(foodOf(last.text)).filter(function(w){ return !isAdj(w) }); if(base0.length){ c.text=base0.join(' ')+' '+c.text.replace(/(^|\s)готов\S*/g,'$1вареные'); if(!c.hasNum&&last.hasNum) c.soft=last.soft||qtyOf(last.text); merged.pop(); merged.push(c); return } }
        /* «гречка и масло, нет, гречки 150» — поправка того, что названо: меняется гречка, масло остаётся (22.11.2026) */
        if(food.length){ var st4=function(w){ return norm(w).slice(0,4) }, fs=food.map(st4), hi=-1;
          for(var mi=merged.length-1;mi>=0&&hi<0;mi--){ if(tokensOf(foodOf(merged[mi].text)).some(function(w){ return w.length>=3&&fs.indexOf(st4(w))>=0 })) hi=mi }
          if(hi>=0&&hi<merged.length-1){ var was=merged[hi]; if(!c.hasNum&&was.hasNum) c.soft=was.soft||qtyOf(was.text); merged[hi]=c; return }
          merged.pop(); if(!c.hasNum&&last.hasNum) c.soft=last.soft||qtyOf(last.text); merged.push(c); return }
        return;
      }
      if(c.corr&&!last){ res.leadNo=true }
      if(last&&last.soft&&!food.length&&c.hasNum){ last.soft=null; last.text+=' '+c.text; last.hasNum=true; return }
      if(!food.length){
        if(!c.hasNum&&!/[а-яa-z]/.test(c.text)) return;
        if(last&&c.hasNum&&!last.hasNum){ last.text+=' '+c.text; last.hasNum=true; last.range=last.range||c.range; if(c.approx) last.approx=true; if(c.fac) last.fac=c.fac; return }   // «борщ, две тарелки»
        /* Meal 33.9: «полвилка капусты, после очистки 400 г» — названный вес заменяет долю и штуки, а не складывается с ними */
        if(SP&&last&&c.hasNum&&last.hasNum&&new RegExp('\\d\\s*'+VOL+'(?=\\s)').test(' '+c.text+' ')&&!new RegExp('\\d\\s*'+VOL+'(?=\\s)').test(' '+last.text+' ')){
          /* «два бутерброда с колбасой 30 г», «три яйца с майонезом 10 г»: бутербродов по-прежнему два, яиц три, а граммы — колбасы и майонеза */
          last.text=(/^\d+\s.*\sсо?\s/.test(last.text)&&BREADHEAD.test(tokensOf(last.text)[0]||'')||addOwn(last.text,c.text)?last.text:foodOf(last.text))+' '+c.text; last.fac=null; return }
        /* «на обед 2 помидора 124 г» — кусок «на обед 2»: приём пищи остаётся приёмом, число ждёт еду, как раньше (аудит Codex A1, тема 3, 29.11.2026) */
        if(c.hasNum&&hasMeal(c.text)){ var mc={}, nq=qtyOf(c.text); for(var mk0 in c) mc[mk0]=c[mk0];
          mc.text=c.text.split(' ').filter(function(w){ var k=kindOf(w); return k!=='N'&&k!=='U' }).join(' '); mc.hasNum=false; mc.mealOnly=true; merged.push(mc);
          if(nq){ res.orphan=c.text; carry=nq } return }
        if(c.hasNum){ res.orphan=c.text; carry=c.text; return }                                // «50 г» — чего? или «160 г мяса, говядина»
        if(hasMeal(c.text)){ c.mealOnly=true; merged.push(c) }                                 // «на ужин» — отдельным куском: относится к тому, что дальше
        else if(last) last.text+=' '+c.text;
        else merged.push(c);
        return;
      }
      /* «160 г мяса, говядина», «каша 200 г, овсяная» — общее слово уточнено следующим: одно целое. «рыба 200 г и картошка», «сыр 30 г, хлеб» — два продукта:
         раньше сливались и они — рыба терялась, а «орехи 30 г, кофе» становились мороженым (словарь live_speech.refine) */
      if(last&&last.hasNum&&!c.hasNum&&!c.corr){ var lf=tokensOf(last.text); if(lf.length&&lf.every(function(w){ return GENERIC.test(w) })){
        var gk=LIVE?LIVE.refines(lf[0],food):'join';
        if(gk==='join'){ last.text=LIVE?LIVE.joined(lf[0],c.text)+' '+qtyOf(last.text):last.text+' '+c.text; return }   // «каша 200 г, рисовая на молоке» — «рисовая каша на молоке 200 г»
        if(gk==='same'){ c.text=c.text+' '+qtyOf(last.text); c.hasNum=true; c.range=last.range; if(last.approx) c.approx=true; if(last.fac) c.fac=last.fac; merged.pop(); merged.push(c); return } } }
      if(carry&&!c.hasNum){ c.text=carry+' '+c.text; c.hasNum=true; if(res.orphan===carry) res.orphan=null }
      carry=null;
      merged.push(c);
    });
    /* «А с Б», которого нет в базе одним блюдом, — части по отдельности */
    var cps=[];
    var curMeal=null, tailMeal=null;
    function proc(c){
      if(c.soft){ c.text=c.soft+' '+c.text; c.soft=null }
      var minus=c.minus||0;
      if(c.dup) res.dupSeen=true;
      var missingKind=/⁇⁇/.test(c.text), unsure=/⁇/.test(c.text); if(unsure) c.text=c.text.replace(/⁇/g,' ').replace(/\s+/g,' ').trim();   // «того соуса, одного из двух» — какой, не сказано (Т7)
      if(SP&&SP.partAs&&!c.memPart) c.text=SP.partAs(c.text,true);
      var r=parseText(c.text);
      c.unsure=unsure;
      if(c.wo&&!c.memPart){   // «борщ без сметаны»: сметана в блюде не ищется; блюда со сметаной не подходят
        var top0=r.lines.length===1?(r.lines[0].fid||(r.lines[0].alts||[])[0]):null;
        if(!top0||!woOk(top0,c.wo)){ var r2=parseText(c.textWo); if(r2.lines.length) r=r2 }
        r.lines.forEach(function(l){ var keep=withVariants(l.alts||[]).filter(function(x){ return woOk(x,c.wo) }); l.alts=keep;
          if(l.fid&&!woOk(l.fid,c.wo)) l.fid=null; if(!l.fid&&l.st==='ok') l.st=keep.length?'pick':'none'; if(l.st==='pick'&&!keep.length) l.st='none' }) }
      /* блюдо узнано по названию при разборе «А с Б» (splitComposite) — оно и есть */
      if(SP&&c.dishId&&!c.memPart&&r.lines.length===1&&FOODS[c.dishId]&&!(r.lines[0].fid===c.dishId&&r.lines[0].st==='ok')){ var l0=r.lines[0];
        l0.fid=c.dishId; l0.alts=[c.dishId].concat((l0.alts||[]).filter(function(x){ return x!==c.dishId })); l0.st='ok'; l0.bls=0; l0.dish=true; l0.g=gramsFor(c.dishId,l0.q,l0.u) }
      if(SP&&!c.memPart&&r.lines.length===1){ dishFirst(r.lines[0],c.textWo||c.text); condFirst(r.lines[0],c.text) }
      if(c.mealFix&&!r.meal) r.meal=c.mealFix; if(r.meal){ res.meal=curMeal=r.meal; tailMeal=(c.mealOnly&&!r.lines.length)?r.meal:null }
      if(r.lines.length) tailMeal=null;
      if(c.memPart&&!r.lines.length) r.lines=[{id:'l'+(++SEQ),raw:c.text,q:null,u:null,fid:null,alts:[],st:'none',name:c.text,explicit:false}];
      if(SP) r.lines=r.lines.filter(function(l){ return !/^н[еи]$/.test(norm(l.name||'').trim()) });   // «не обедал, съел яблоко»: «обедал» понято как приём, одинокое «не» — не «Йогурт, не менее 3,5 % жира»
      /* «очень рад», «очень наелся»: нашлось по одному слову «очень» — это не продукт (25.12.2026) */
      r.lines.forEach(function(l){
        var ws=tokensOf(l.name||''), rest=ws.filter(function(w){ return !/^(?:не|очень)$/.test(w) }); if(!rest.length||ws.indexOf('очень')<0) return;
        l.alts=(l.alts||[]).filter(function(x){ return related(x,rest) }); if(l.fid&&!related(l.fid,rest)) l.fid=null; if(!l.fid) l.st=l.alts.length?'pick':'none';
      });
      r.lines.forEach(function(l,li){
        l.meal=curMeal;
        if(c.memPart){ if(li) return; var mp=c.memPart, mc=!c.comp.fresh&&rawGuess(mp.fid)&&cookedId(mp.fid); if(mc) mp=Object.assign({},mp,{fid:mc});   // блюдо из частей, как человек записывал его раньше; мясо в нём готовое
          l.fid=mp.fid; l.alts=[mp.fid]; l.st='ok'; l.q=mp.q; l.u=mp.u; l.g=gramsFor(mp.fid,mp.q,mp.u); l.explicit=true; l.approx=true; l.ask=null; l.spoken=l.name;
          if(!c.comp.fresh) l.sameAs=true; l.comp=c.comp; c.comp.lines.push(l); res.lines.push(l); return }
        if(li===0&&!c.memPart&&r.lines.length>1&&SP&&SP.pin&&SP.pin(tokensOf(c.text),c.text,l.u,!!(c.vague||l.vague),!l.explicit)) r.lines.length=1;   // «грудки с копчёной» — одно название, а не грудка и «копчёный угорь»
        if(r.lines.length===1) pinLine(l,c);
        var f=FOODS[l.fid||l.alts[0]];
        if(c.size&&f&&f.por&&f.por[c.size]&&(l.u==='шт'||!l.explicit||l.u===defUnit(f))){ l.u=c.size; if(!l.explicit){ l.q=1 } l.explicit=true; l.g=gramsFor(l.fid||l.alts[0],l.q,l.u) }
        l.ask=null; l.spoken=l.spoken||l.name; l.phrase=l.phrase||SAIDAS;
        if(minus){ l.whole=l.g; l.waste=minus; if(minus>=l.g){ l.ask='waste' } else { l.q=Math.round((l.g-minus)*10)/10; l.u='г'; l.g=l.q; l.explicit=true } minus=0 }
        var fw=String(l.name||'').split(' ').filter(Boolean);
        if(SP&&fw.length&&(SP.missing(fw[0])||fw.length>1&&SP.missing(fw.join(' ')))){ l.fid=null; l.alts=[]; l.st='none'; l.km=true }   // «пельмени», «овощи на гриле»: настоящих в базе нет — не подставлять похожее по слову
        /* Meal 33.9: просто «сыр» — последний записанный сыр, иначе гауда; просто «сок» — последний записанный, иначе вопрос (решение Астамура 17.11.2026).
           Раньше них — избранное: в избранном сулугуни, сказано просто «сыр» — пишется сулугуни (решение Астамура 20.11.2026) */
        var oneWord=SP&&fw.length===1&&tokensOf(c.text).length===1&&(l.fid||l.alts.length);
        /* Meal 34.40: счётчик — первым (решение Астамура 29.11.2026). Порядок: счётчик → избранное → последний записанный → обычный из словаря → вопрос.
           Сказано начало названия продукта счётчика («кофе» при счётчике «Кофе с молоком»), всё его название или тот же продукт под тем же названием из другой базы */
        var tp=SP&&!l.km?tapFirst(l,fw,oneWord,c.text,text,merged.filter(function(m){ return !m.mealOnly }).length>1||r.lines.length>1):null;
        var fv=tp?{fid:tp,tap:true}:oneWord&&!l.pin?favOf(fw[0]):null;
        if(fv&&fv.fid){ l.alts=[fv.fid].concat(l.alts.filter(function(x){ return x!==fv.fid })); l.fid=fv.fid; l.st='ok'; l.bls=0; if(fv.tap) l.tapFirst=true; else l.fav=true; l.generic=true; l.g=gramsFor(fv.fid,l.q,l.u) }
        else if(fv){ l.alts=fv.ask.slice(); l.fid=null; l.st='pick'; l.noAuto=true; l.gdAsk=true; l.bls=0 }
        /* «рыба жареная», «мясо отварное»: общее слово со способом — тот же вопрос «какая?», способ остаётся в кнопках (решение Астамура 22.11.2026) */
        var gdM=null, mws=fw.slice(1);
        if(SP&&!oneWord&&!fv&&!l.pin&&fw.length>1&&fw.length<=3&&tokensOf(c.text).length===fw.length){
          var genericHead=fw.find(function(w,i){ return fw.every(function(part,j){ return i===j||METHW.test(norm(part))||RAWW.test(norm(part)); }); });
          var g0=genericHead&&SP.generic(genericHead);
          if(g0&&(g0.ask||g0.search&&fw.every(function(w){ return w===genericHead||RAWW.test(norm(w)) }))){ gdM=g0; mws=fw.filter(function(w){return w!==genericHead}); }
        }
        /* целая фраза из словаря: «мороженое в вафельном рожке» без вкуса — тот же вопрос «какое?» (решение Астамура 22.11.2026) */
        var gdP=SP&&!oneWord&&!fv&&!gdM&&!l.pin&&fw.length>1?SP.generic(fw.join(' ')):null;
        if(gdP&&!gdP.ask) gdP=null;
        var gd=oneWord&&!fv?SP.generic(fw[0]):(gdM||gdP);
        if(gd){
          var wasG=lastNamed(gd.history), gid=null, rawG=!!gdM&&mws.some(function(w){ return RAWW.test(norm(w)) });   // «сырая рыба» — та же рыба, что в прошлый раз, только сырая, а не рыба-меч
          if(rawG){ gid=wasG?rawId(wasG.fid):null; wasG=null; var rgS=!gid&&gd.search&&parseText(gd.search).lines[0]; if(rgS) gid=rawId(rgS.fid||rgS.alts[0]); if(gid){ l.picked=true; l.said=true } }
          if(gdM&&wasG&&!mws.every(function(w){ return norm(FOODS[wasG.fid].n).indexOf(norm(w).slice(0,4))>=0 })) wasG=null;   // раньше была жареная треска — «рыба отварная» не она
          if(gid||rawG){}
          else if(wasG){ gid=wasG.fid; if(rawGuess(gid)) l.picked=true; else l.asBefore=true }
          else if(gd.search){ var rg=parseText(gd.search).lines[0]; gid=rg&&(rg.fid||rg.alts[0])||null; if(gid) l.picked=true }
          if(gid){ l.alts=[gid].concat(l.alts.filter(function(x){ return x!==gid })); l.fid=gid; l.st='ok'; l.bls=0; l.generic=true; l.g=gramsFor(gid,l.q,l.u) }
          else if(gd.ask){ var op=gd.options.map(function(sx){ var rf=gdM&&parseText(sx+' '+mws.join(' ')).lines[0], rid=rf&&(rf.fid||rf.alts[0]); if(!rid||!sameMethod(rid,mws)) rf=parseText(sx).lines[0]; return rf&&(rf.fid||rf.alts[0])||null }).filter(function(x,i,a){ return x&&a.indexOf(x)===i });
            if(rawG) op=op.map(function(x){ return rawId(x)||x }).filter(function(x,i,a){ return a.indexOf(x)===i });
            else if(EATEN||MEATIS==='готов'||READY) op=op.map(function(x){ return (EATEN||meatOf(x))&&cookedId(x)||x }).filter(function(x,i,a){ return a.indexOf(x)===i });
            if(gdM){ var opM=op.filter(function(x){ return sameMethod(x,mws) }); if(opM.length) op=opM; if(!l.explicit&&l.u!=='г'){ l.q=100; l.u='г'; l.g=100 } }
            if(op.length) l.alts=op.concat(l.alts.filter(function(x){ return op.indexOf(x)<0&&(!gdM||sameMethod(x,mws)) })).slice(0,3); l.fid=null; l.st='pick'; l.noAuto=true; l.gdAsk=true; l.bls=0 }
        }
        /* ответ на предложение своими граммами: «соуса 100 г» — тот самый соус, что был предложен, а не первый попавшийся */
        var ofp=OFP&&fw.length===1&&fw[0].length>=4?OFP.filter(function(x){ return FOODS[x.fid]&&norm(FOODS[x.fid].n).split(/[^а-яё]+/).some(function(w){ return w.length>=4&&w.slice(0,4)===norm(fw[0]).slice(0,4) }) })[0]:null;
        if(ofp){ l.fid=ofp.fid; l.alts=[ofp.fid].concat((l.alts||[]).filter(function(x){ return x!==ofp.fid })); l.st='ok'; l.picked=true; l.bls=0; l.ofp=true; l.fav=false; l.g=gramsFor(l.fid,l.q,l.u) }
        /* общее слово («торт», «суп», «салат»): был такой раньше — тот же и той же порцией; не было — спросить, какой */
        if(!ofp&&!fv&&fw.length===1&&GENW.test(fw[0])&&(l.fid||l.alts.length)&&!(gd&&l.fid&&(l.picked||l.asBefore))){
          var was=lastOf(fw[0]);
          if(was){ l.fid=was.fid; l.alts=[was.fid].concat(l.alts.filter(function(x){ return x!==was.fid })); l.st='ok'; l.asBefore=true; l.bls=0;
            if(!l.explicit){ var one=numSaid(fw[0],was.fid,was.u,l.phrase)===1, ago=!one&&was.approx&&was.q===1&&ONEU.test(was.u)&&habit(was.fid)||was;   // после «котлета» — одна — «котлеты» снова как обычно
              l.q=one?1:ago.q; l.u=ago.u; l.explicit=true; if(one&&was.q!==1) l.approx=l.usual=true; else l.sameAs=true } l.g=gramsFor(l.fid,l.q,l.u) }
          else if(l.alts.length>1){ l.fid=null; l.st='pick'; l.noAuto=true; l.bls=0 }
        }
        if(l.st==='ok'&&l.bls&&l.alts.length>1){
          hist=hist||histCount();
          if(hist[l.fid]){ if(!rawGuess(l.fid)) l.asBefore=true }
          /* названо само блюдо («суп с фрикадельками» = «Суп с фрикадельками — мясные…»), а раньше записано другое, лишь похожее по описанию
             («Свадебный суп — бульон, фрикадельки…»): прошлое не перебивает названное (23.11.2026) */
          else if(headExact(l.fid,fw)&&!l.alts.some(function(a){ return hist[a]&&headExact(a,fw) })){}
          else if(l.alts.some(function(a){ return hist[a] })||(!exactName(l.fid,fw)&&!sameKcal(l.alts))){ l.fid=null; l.st='pick' }
        }
        if(l.st==='pick'&&!l.noAuto&&l.alts.length&&!l.alts.some(function(a){ return related(a,fw) })){ l.st='none'; l.alts=[] }   // предложенное не похоже ни на одно слово
        /* «суп с фрикадельками»: общее слово блюда названо, а в вариантах только другие супы — блюда нет в базе, посторонние не предлагать (Астамур, 23.11.2026) */
        if(l.st==='pick'&&!l.noAuto&&!l.gdAsk&&l.alts.length&&fw.length>1&&GENW.test(norm(fw[0]))){ var exW=fw.slice(1).filter(function(w){ return !PREP.test(w)&&!NEUTRAL.test(w)&&!/^(горяч|холодн|тепл|вкусн|остыв|разогр)/.test(norm(w)) });
          if(exW.length&&!l.alts.some(function(a){ return related(a,exW)||words(a).some(function(w){ return exW.some(function(q){ return norm(q).slice(0,4)===norm(w).slice(0,4) }) }) })){ l.st='none'; l.alts=[]; l.km=true }
          /* «суп на бульоне индейки с вермишелью и картофелем»: названо две части и больше — вариант того же блюда и с большей частью названного,
             иначе блюда нет в базе («бульон» есть в любом супе и не считается). Диктовка 140, Астамур 29.11.2026 */
          var exP=exW.filter(function(w){ return !/^бульон/.test(norm(w)) });
          if(l.st==='pick'&&exP.length>=2){ var hitW=function(a,q){ return related(a,[q])||words(a).some(function(w){ return norm(q).slice(0,4)===norm(w).slice(0,4) }) };
            var keepA=l.alts.filter(function(a){ return hitW(a,fw[0])&&exP.filter(function(q){ return hitW(a,q) }).length>=Math.ceil(exP.length/2) });
            if(!keepA.length){ l.st='none'; l.alts=[]; l.km=true } else l.alts=keepA } }
        /* «вареники с вишней»: блюдо названо, а в вариантах только вишня — блюда нет в базе, ягоду вместо вареников не предлагать (Астамур, 23.11.2026) */
        if(l.st==='pick'&&!l.noAuto&&!l.gdAsk&&l.alts.length&&fw.length>1&&KINDHEAD.test(norm(fw[0]))&&!l.alts.some(function(a){ return related(a,[fw[0]])||words(a).some(function(w){ return norm(w).slice(0,5)===norm(fw[0]).slice(0,5) }) })){ l.st='none'; l.alts=[]; l.km=true }
        /* «салат с оливковым маслом 200 г» — не 200 г масла: название начинается с добавки, а блюдо, к которому её добавили, в начале не названо (карта ситуаций, 22.12.2026) */
        if(SP&&!c.memPart&&!l.pin&&!l.gdAsk&&!l.tapFirst&&fw.length>1&&l.st!=='none'){ var added=/^[^\d]*?([а-я]{3,})\s+со?\s+(?!⊙)([а-я].*)$/.exec(String(c.text).trim());
          if(added){ var hw=tokensOf(added[1]), aw=tokensOf(added[2]), onlyAdd=function(a){ return hw.length&&aw.length&&!headOk(a,hw)&&headOk(a,aw)&&!words(a).some(function(w){ return /^(?:бутерброд|тост|сэндвич|сендвич)/.test(w) }) };
            var fitA=l.alts.filter(function(a){ return !onlyAdd(a) });
            if(l.fid&&onlyAdd(l.fid)){ l.fid=null; l.g=null; l.alts=fitA; l.st=fitA.length?'pick':'none'; if(!fitA.length) l.km=true }
            else if(!l.fid&&fitA.length<l.alts.length){ l.alts=fitA; if(!fitA.length){ l.st='none'; l.km=true } } } }
        /* два своих продукта на одно слово («Сырники мамины» и «Сырники бабушкины»): записывал раньше — тот же, иначе вопрос «какой?» (24.11.2026) */
        if(l.st!=='none'&&!l.gdAsk&&!l.tapFirst&&isOwn(l.fid||l.alts[0])){ var ownA=l.alts.filter(isOwn);
          var exO=ownA.filter(function(a){ return exactName(a,fw) });   // сказано ровно название одного из них («сырники» при «Сырники» и «Сырники мамины») — оно
          if(ownA.length>1&&exO.length===1){ l.fid=exO[0]; l.st='ok'; l.g=gramsFor(l.fid,l.q,l.u) }
          else if(ownA.length>1){ hist=hist||histCount(); var usedO=ownA.filter(function(a){ return hist[a] });
            if(usedO.length){ l.fid=usedO.length>1?lastUsedOf(usedO):usedO[0]; l.st='ok'; l.g=gramsFor(l.fid,l.q,l.u); l.asBefore=true }
            else { l.alts=ownA; l.fid=null; l.st='pick'; l.noAuto=true; l.gdAsk=true; l.bls=0 } } }
        if(l.st==='pick'&&l.alts.length&&!l.gdAsk){
          hist=hist||histCount();
          var used=l.alts.filter(function(a){ return hist[a] });
          /* способ назван словом: «сухая колбаса», а раньше была варёная — прошлая не подходит, берётся названная (диктовки шортката id 123, 23.11.2026) */
          var qsU=statesOf(fw);
          if(used.length&&Object.keys(qsU).length) used=used.filter(function(a){ var fs=statesOf(words(a)); return Object.keys(qsU).every(function(k){ return k==='raw'||fs[k] }) });
          /* «красная капуста», а раньше была просто «капуста», белокочанная — это другая капуста, а не «как раньше» (карта ситуаций 179) */
          if(used.length) used=used.filter(function(a){ return sameKind(a,fw,true) });
          /* записывал раньше несколько из предложенных (курица варёная и на гриле) — тот, что последним, а не «чистый» по словам («Курица, без мяса» — растительная замена). Решение Астамура 22.11.2026 */
          if(used.length>1&&!WEIGHED) used=[lastUsedOf(used)];
          if(STOVE&&!EATEN&&l.alts.some(function(a){ return meatOf(a) })) used=used.filter(function(a){ return !COOKEDN.test(norm(FOODS[a].n)) });   // «разделываю курицу, филе 330 г» — сырое, хотя вчера было варёное
          if(used.length===1&&!WEIGHED){ l.fid=used[0]; l.st='ok'; l.g=gramsFor(l.fid,l.q,l.u); if(!rawGuess(l.fid)) l.asBefore=true }   // «взвесил» — сырое, а не «как раньше»
          else {
            /* среди предложенных ровно один «чистый»: все слова названы, слово — само название, лишнего способа нет
               («розмарин» → свежий, а не сушёный; «белого хлеба» → «Хлеб белый пшеничный», а не гренки) */
            var cl=l.alts.filter(function(a){ return clean(a,fw) });
            if(cl.length===1){ l.fid=cl[0]; l.st='ok'; l.g=gramsFor(l.fid,l.q,l.u) }
          }
        }
        if(c.lacks) lacksFix(l,c.lacks);
        if(SP&&LIVE) plateFix(l,c.text);
        if(c.cookDish) l.cookDish=true;
        if(SP){ var e0=EATEN; if(c.cookDish||inDish(l,c)) EATEN=true; rawNow(l,fw,c.comp); methodFix(l,fw); EATEN=e0 }   // блюдо в соусе — готовое, а не сырое
        if(SP) speechLine(l,c);
        if(SP&&LIVE) leanFix(l,c.raw);
        /* «кефир 1 %», а в базе такого нет — не подставлять другую жирность молча, а спросить (Т7, 25.11.2026) */
        var wp=/(\d+(?:[,.]\d+)?)\s*(?:%|процент)/.exec(c.text), fP=FOODS[l.fid||(l.st==='pick'&&l.alts||[])[0]];
        if(wp&&(l.st==='ok'||l.st==='pick')&&fP&&/^(кефир|молок|сметан|творог|йогурт|сливк|ряженк|простокваш|айран|тан|снежок|варенец|бифидок)/.test(norm(fP.n))){ var want=parseFloat(wp[1].replace(',','.')), pcs=function(n){ return (String(n).match(/\d+(?:,\d+)?\s*%/g)||[]).map(function(x){ return parseFloat(x.replace(',','.')) }) }, fp=pcs(fP.n);
          if(fp.length&&!fp.some(function(v){ return Math.abs(v-want)<0.05 })){ var hd=norm(fP.n).split(/[^a-zа-я]+/)[0];
            var near=Object.keys(FOODS).filter(function(k){ var f=FOODS[k]; return f&&norm(f.n).split(/[^a-zа-я]+/)[0]===hd&&pcs(f.n).length }).sort(function(a,b){ return Math.abs(pcs(FOODS[a].n)[0]-want)-Math.abs(pcs(FOODS[b].n)[0]-want) }).slice(0,3);
            var close=near.filter(function(k){ return Math.abs(pcs(FOODS[k].n)[0]-want)<=0.1 });
            if(close.length){ l.fid=close[0]; l.alts=[close[0]]; l.st='ok'; l.g=gramsFor(l.fid,l.q,l.u) }
            else if(near.length){ l.alts=near; l.fid=null; l.st='pick'; l.noAuto=true; if(!close.length) l.pctMiss=fmt(want) } } }
        /* «кабан копчёный»: способ назван, а такого варианта продукта в базе нет — не подсовывать сырое молча, а сказать и предложить приготовленные (диктовка 16.12.2026, Астамур) */
        /* одно слово «копчёный» без продукта — не угорь молча, а «Что копчёное?» (диктовка 16.12.2026, Астамур) */
        var wOnly=/^\s*((копч[её]н|вялен)[а-я]*)\s*$/.exec(norm(String(c.text||'').replace(/\d+([,.]\d+)?|(^|\s)(г|гр|грамм[а-я]*|кг|мл|шт|штук[а-я]*)(?=\s|$)/g,' ')));
        if(wOnly){ l.fid=null; l.alts=[]; l.st='none'; l.methodOnly=/^копч/.test(wOnly[2])?'копчёное':'вяленое'; l.methodWord=wOnly[1] }
        /* то же с «жареное», «острый», «обычный»: описание без продукта — не арахис, горчица и сулугуни (карта ситуаций, 23.12.2026) */
        var dOnly=!wOnly&&SP&&LIVE&&!l.pin&&!l.fav&&!l.tapFirst&&!l.gdAsk&&!l.ofp&&!(l.fid&&isOwn(l.fid))?LIVE.bare(c.text):null;
        if(dOnly){ l.fid=null; l.alts=[]; l.st='none'; l.methodOnly=dOnly.ask; l.methodWord=dOnly.word }
        var wm=/(^|[^а-я])(копч[её]н|вялен)/.exec(norm(c.text)), fM=FOODS[l.fid||(l.st==='pick'&&l.alts||[])[0]];
        /* голова по корню без общих слов: «Дичь, кабан, дикая», «Кабанина» и сказанное «кабан» — «кабан»; «лось» = «лосятина»; «Мясо дикой утки» и «Утка» — «утк» */
        var mHead=function(n){ var w=norm(n).split(/[^a-zа-я]+/).filter(function(x){ return x&&!/^(мясо|филе|фарш|дичь|дик[а-я]*|сыро|горяч[а-я]*|холодн[а-я]*|копч[а-я]*|сырокопч[а-я]*|вялен[а-я]*|г|гр|грамм[а-я]*|кг|съел[а-я]*|ел[а-я]*)$/.test(x) })[0]||''; return w.replace(/(ятина|атина|ина|ья|ь|я|а|ы|и)$/,'') };
        var mSelf=!!(fM&&/копч|вялен/.test(norm(fM.n)));   // найденное уже копчёное: в вариантах — другие копчёные того же, а не консоме и галантин
        if(wm&&!l.methodOnly&&(l.st==='ok'||l.st==='pick'||l.st==='none')&&!(mSelf&&!(l.st==='pick'&&(l.noAuto||(l.alts||[]).some(function(a){ return FOODS[a]&&mHead(FOODS[a].n)!==mHead(c.text) }))))){ var mSt=wm[2].slice(0,4), mHd=mHead(c.text);
          var mAll=Object.keys(FOODS).map(function(k){ return {id:k,n:FOODS[k]&&FOODS[k].n} }).filter(function(x){ return x.n&&!/^bls:/.test(x.id)&&MealSources.available(DB,FOODS[x.id]) });
          if(typeof BLS!=='undefined'&&BLS&&BLS.f) BLS.f.forEach(function(r){ mAll.push({code:r[0],n:r[1]}) });
          mAll=mHd.length>2?mAll.filter(function(x){ return mHead(x.n)===mHd }):[];
          var mHas=mAll.filter(function(x){ return x.id&&norm(x.n).indexOf(mSt)>=0 }).sort(function(a,b){ return a.n.length-b.n.length }).map(function(x){ return x.id }).slice(0,3);
          /* заголовок строки — название продукта из базы и способ в нужном роде: «Кабанина, копчёная», а не «Кабанина копченый» */
          var mName=function(){ var mNm=mAll.map(function(x){ return x.n }).filter(function(n){ return !/^(мясо|филе|фарш|дичь|дик)/.test(norm(n)) }).sort(function(a,b){ return a.length-b.length })[0]||(fM&&fM.n)||l.name, mH0=String(mNm).split(/[,(]/)[0].replace(/\s+(с|горяч|холодн|сыр)[а-яё]*(\s.*)?$/,'').trim(), mW0=mH0.split(' ')[0], mE=/[ая]$/.test(mW0)?'ая':/[оеё]$/.test(mW0)?'ое':'ый'; return mH0+', '+(mSt==='копч'?'копчён':'вялен')+mE };
          /* «утка копчёная», «лось копчёный»: копчёное в базе есть, а поиск ушёл в другое — предложить его первым */
          if(mSelf&&fM){ var mFid=l.fid||l.alts[0]; mHas=[mFid].concat(mHas.filter(function(x){ return x!==mFid })).slice(0,3) }
          if(mHas.length){ l.alts=mHas; l.fid=null; l.st='pick'; l.ask=null; l.noAuto=mHas.length>1; l.name=mName(); l.methodName=true; if(mHas.length===1){ l.fid=mHas[0]; l.st='ok'; l.g=gramsFor(l.fid,l.q,l.u) } }
          /* продукт бывает сырым и приготовленным (мясо, дичь), а способа нет: «Копчёного варианта в базе нет. Предлагаю:» */
          else if(mAll.some(function(x){ return /сыр(ое|ая|ой|ые)(\s|,|$)/.test(norm(x.n)) })){
            var mOrd=[/запеч|в духовке/,/(^|[^а-я])гриле?/,/(^|[^а-я])туш[её]н/,/(^|[^а-я])(обжар|жарен)/,/(^|[^а-я])вар[её]н/];
            var mRk=function(n){ n=norm(n); if(/сыр(ое|ая|ой|ые)|заморож|печень|печёнк|печенк/.test(n)) return 99; for(var i=0;i<mOrd.length;i++) if(mOrd[i].test(n)) return i; return 99 };
            var mSeen={}, mNear=mAll.filter(function(x){ return mRk(x.n)<99 }).sort(function(a,b){ return mRk(a.n)-mRk(b.n)||a.n.length-b.n.length }).filter(function(x){ var r=mRk(x.n); if(mSeen[r]) return false; mSeen[r]=1; return true })
              .map(function(x){ return x.id||(typeof bindTmp==='function'?bindTmp(x.code):null) }).filter(function(id){ return id&&FOODS[id]&&MealSources.available(DB,FOODS[id]) }).slice(0,3);
            if(mNear.length){ l.alts=mNear; l.fid=null; l.st='pick'; l.ask=null; l.noAuto=true; l.methodMiss=mSt==='копч'?'Копчёного':'Вяленого'; l.name=mName(); l.methodName=true } } }
        if(c.unsure&&r.lines.length===1){ var al=[l.fid].concat(l.alts||[]).filter(function(x,i,a){ return x&&a.indexOf(x)===i }); if(al.length>1||missingKind&&al.length){ l.alts=al; l.fid=null; l.st='pick'; l.noAuto=true; l.missingKind=missingKind } }   // «того соуса» — какой, спросить
        if(c.range&&c.range[0]!==c.range[1]) l.range=c.range;
        /* «масло 10», «творог 200, сахар 10» — граммы: такое штуками не едят. Один «сахар 5,4» бывает о сахаре крови, поэтому без другой еды рядом бот спрашивает (24.12.2026) */
        var beside=function(){ return !!c.comp||merged.some(function(x){ return x!==c&&norm(foodOf(x.text))!==norm(foodOf(c.text))&&parseText(x.text).lines.some(function(y){ return y.fid||(y.alts||[]).length }) }) };
        var inG=SP&&LIVE&&LIVE.data()&&l.q>=5&&LIVE.data().weighed.some(function(w){ return l.q>=w[0]&&actRx(w[1]).test(nrm(c.text).trim().replace(/^[а-я]{3,}(?:ый|ий|ой|ая|яя|ое|ее|ые|ие)\s+(?=[а-я])/,''))&&(!w[2]||beside()) });
        if(l.st!=='none'&&l.explicit&&l.u==='г'&&l.q<=10&&c.noUnit&&!inG&&!(c.range&&c.range[0]!==c.range[1])){ l.count=l.q; l.explicit=false;
          var dk=l.fid||l.alts[0];
          if(SP&&l.q===Math.round(l.q)&&isDrink(dk)){ var df=FOODS[dk]; l.fid=dk; l.st='ok'; l.q=l.count; l.count=null;   // Meal 33.12
            l.u=Object.keys(df.por||{}).length?defUnit(df):/эспрессо|ристретто/i.test(df.n)?'шот':'чашка'; l.g=gramsFor(dk,l.q,l.u); l.explicit=true }
          else if(!byPiece(l)){ l.ask='qty'; if(!l.fid&&l.alts.length) l.fid=l.alts[0], l.st='ok' } }
        else if(l.st==='none'){l.ask='name';l.formContext=formContext(c)}
        else if(l.st==='pick') l.ask='pick';
        else if(c.range&&c.range[0]!==c.range[1]) l.ask='range', l.range=c.range;
        else if(c.dup&&!l.explicit) l.ask='dup';
   // «пять перепелок» — штуки без веса штуки
        else if(!l.explicit){
          if(l.count) l.ask='qty';                                   // мера без веса («пачка»): спросить один раз и запомнить
          else if(l.vague&&fillUsual(l)){}                            // «немного сметаны» — половина обычной меры, с «≈»
          else if(FILLOK&&habitFill(l)){}                             // сколько человек обычно берёт сам
          else if(isDrink(l.fid)){ var ff=FOODS[l.fid]; if(!Object.keys(ff.por||{}).length){ l.q=1; l.u=/эспрессо|ристретто/i.test(ff.n)?'шот':'чашка'; l.g=gramsFor(l.fid,l.q,l.u) } }
          else if(!fillUsual(l)) l.ask='qty';                         // количество не названо: обычная мера продукта; нет меры — вопрос
        }
        /* предохранитель: одна запись тяжелее 3 кг — скорее ошибка числа («килограмм без ста граммов» стал 101 000 г). Не пишется молча, бот переспрашивает (Т3, 25.11.2026) */
        if(!l.ask&&l.fid&&l.g>3000) l.ask='heavy';
        if(l.methodOnly){ l.ask='what'; l.raw=l.methodWord }
        if(c.comp){ l.comp=c.comp; c.comp.lines.push(l) }
        res.lines.push(l);
      });
    }
    /* «гречка или рис», «кофе или чай» — выбор из двух (словарь, choice_or): ничего не пишется, вопрос «какой вариант записать?» двумя кнопками,
       названный вес — выбранному. Не вышло понять обе стороны — «или» просто выбрасывается и продуктом не ищется
       (раньше находилось «Масло с чесноком или зеленью»). Разбор диктовок с id 125, решение Астамура 23.11.2026 */
    function choiceOf(c){
      var re=SP&&SP.choice?SP.choice():null; if(!re) return null;
      var t=' '+c.text+' ', ms=[], m; re.lastIndex=0;
      while((m=re.exec(t))){ ms.push(m); if(!m[0]) re.lastIndex++ }
      if(!ms.length) return null;
      var strip=function(){ var x=t; ms.slice().reverse().forEach(function(k){ x=x.slice(0,k.index)+k[1]+' '+x.slice(k.index+k[0].length) }); return x.replace(/\s+/g,' ').trim() };
      if(ms.length>1) return {strip:strip()};
      m=ms[0];
      var a=t.slice(0,m.index+m[1].length).replace(/[\s,]+$/,'').trim(), b=t.slice(m.index+m[0].length).replace(/^[\s,]+/,'').trim();
      if(/^(без|не|нет)(\s|$)/.test(norm(b))) return {strip:strip()};
      var fa=foodOf(a), fb=foodOf(b);
      if(!tokensOf(fa).length||!tokensOf(fb).length) return {strip:strip()};
      /* «или» в самом названии продукта: «масло с чесноком или зеленью» — это он */
      var r0=null; try{ r0=parseText(c.text).lines }catch(e){}
      var i0=r0&&r0.length===1&&(r0[0].fid||r0[0].alts[0]), t0=i0&&FOODS[i0]; if(t0&&/\sили\s/.test(norm(t0.n))&&tokensOf(fa).concat(tokensOf(fb)).every(function(w){ return norm(t0.n).indexOf(norm(w).slice(0,4))>=0 })) return null;
      /* «курица с рисом или гречкой» — курица и выбор между рисом и гречкой */
      var hm=fa.match(/^(.*\S)\s+(с|со)\s+(\S.*)$/), head=null;
      var rightHead=fb.match(/^(.*?)\s+со?\s+/);
      if(hm&&tokensOf(hm[1]).length&&!(rightHead&&tokensOf(hm[1]).join(" ")===tokensOf(rightHead[1]).join(" "))){ head=hm[1]; fa=hm[3] }
      return {a:fa.trim(),b:fb.trim(),head:head,qty:qtyOf(c.text),strip:strip()};
    }
    function procChoice(c){
      var ch=choiceOf(c); if(!ch){ proc(c); return }
      if(!ch.a){ c.text=ch.strip; proc(c); return }
      var n0=res.lines.length, cm=curMeal, tm=tailMeal, rm=res.meal, two=[], cp=function(t,q){ var cx={}; for(var k in c) cx[k]=c[k]; cx.text=t+(q?' '+q:''); cx.hasNum=!!q; return cx };
      if(ch.head){ proc(cp(ch.head,ch.qty)); if(res.lines.length!==n0+1){ res.lines.length=n0; curMeal=cm; tailMeal=tm; res.meal=rm; c.text=ch.strip; proc(c); return } n0++ }   // вес — основе блюда, добавка — обычной порцией
      [ch.a,ch.b].forEach(function(x){ var k0=res.lines.length; proc(cp(x,ch.head?'':ch.qty)); two.push(res.lines.slice(k0)) });
      var la=two[0][0], lb=two[1][0], ia=la&&(la.fid||la.alts[0]), ib=lb&&(lb.fid||lb.alts[0]);
      var okA=!!(ia&&FOODS[ia]), okB=!!(ib&&FOODS[ib]);
      /* «щи или борщ», щей в базе нет — вопрос с одним понятным вариантом: молча не пишется ничего */
      if(two[0].length===1&&two[1].length===1&&okA!==okB){ if(okB){ two[0]=two[1]; la=lb; ia=ib } else { lb=la; ib=ia } okA=okB=true }
      if(two[0].length!==1||two[1].length!==1||!okA||!okB){ res.lines.length=n0-(ch.head?1:0); curMeal=cm; tailMeal=tm; res.meal=rm; c.text=ch.strip; proc(c); return }
      res.lines.length=n0; res.lines.push(la);
      la.choiceQ={}; la.choiceQ[ia]={q:la.q,u:la.u}; la.choiceQ[ib]={q:lb.q,u:lb.u};
      la.alts=ia===ib?[ia]:[ia,ib]; la.fid=null; la.st='pick'; la.ask='pick'; la.noAuto=true; la.gdAsk=true; la.bls=0; la.choice=true; la.asBefore=false; la.fav=false;
      la.name=la.spoken=ch.a+' или '+ch.b; la.raw=c.text;
    }
    merged.forEach(function(c){
      var chRe=SP&&SP.choice?SP.choice():null, hasCh=false; if(chRe){ chRe.lastIndex=0; hasCh=chRe.test(' '+c.text+' '); chRe.lastIndex=0 }
      var parts=SP&&!NOSPLIT&&!hasCh?splitComposite(c,cps):null;   // «гречка или рис» — не блюдо из частей
      if(!parts){ procChoice(c); return }
      var n0=res.lines.length, cm=curMeal, tm=tailMeal, rm=res.meal, dp=res.dupSeen, cp=parts[0].comp;
      parts.forEach(proc);
      /* «два бутерброда с колбасой» — и хлеба вдвое, и колбасы: раньше хлеб удваивался, а добавка оставалась на один */
      if(cp.bread&&cp.n>1) cp.lines.slice(1).forEach(function(l){ if(!l.usual||l.nDone||!(l.g>0&&l.g<=50)) return; l.nDone=true; l.q=Math.round(l.q*cp.n*100)/100; l.g=gramsFor(l.fid||l.alts[0],l.q,l.u) });
      /* первая часть не понята («слойка с пеканом» — какая слойка?) — блюдо остаётся целым, как раньше: вопрос о нём, а не запись одной начинки */
      var a0=cp.lines[0];
      var a0ok=a0&&(a0.fid&&!a0.ask&&a0.g>0||a0.ask==='pick'&&!a0.noAuto&&a0.alts.some(function(x){ return covers(x,String(a0.name||'').split(' ').filter(Boolean)) })
        ||a0.ask==='pick'&&a0.gdAsk&&GENERIC.test(norm(a0.name||''))&&cp.lines.length>1);   // «рыба с овощами» — вопрос «какая рыба?» и овощи, а не «Рыба-меч» целиком (хвосты разборов, 22.11.2026)
      if(!cp.ok&&!cp.named&&!a0ok){ res.lines.length=n0; curMeal=cm; tailMeal=tm; res.meal=rm; res.dupSeen=dp; cps.splice(cps.indexOf(cp),1); proc(c) }
    });
    /* «творог с мёдом 200 г» — названный вес всего блюда делится между частями (splitTotal). Части ещё с вопросом «какой?» — после ответа, в handle0 */
    cps.forEach(splitTotal);
    res.tailMeal=tailMeal;
    return res;
  }
  /* «творог с мёдом 200 г» — названный вес всего блюда (решение Астамура 22.11.2026: «185 г творога и ложка мёда»): добавка — своей обычной мерой,
     основа — остаток. Добавки обычной мерой больше половины названного веса — делится в той же пропорции, как раньше; в сумме всегда ровно названный вес */
  function splitTotal(cp){
    /* часть ещё с вопросом «какое мясо?» — её доля считается по первому варианту и остаётся при ответе: «картошка с мясом 300 г» (хвосты разборов, 22.11.2026) */
    if(cp.totDone||!cp.total||cp.lines.length<2||!cp.lines.every(function(l){ return (l.fid&&(!l.ask||l.ask==='meal')||l.ask==='pick'&&(l.alts||[]).length)&&l.g>0 })) return;
    if(!cp.lines.every(function(l){ return l.fid&&(!l.ask||l.ask==='meal') })&&!cp.lines.some(function(l){ return l.ask==='pick'&&GENERIC.test(norm(l.name||'')) })) return;
    cp.totDone=true;
    var h=cp.lines[0], add=cp.lines.slice(1).reduce(function(t,l){ return t+l.g },0);
    if(add<=cp.total/4){ var g0=Math.max(1,Math.round(cp.total-add)); h.q=g0; h.u='г'; h.g=gramsFor(h.fid||h.alts[0],g0,'г'); cp.lines.forEach(function(l){ l.approx=true }); return }
    var k=cp.total/(add+h.g), left=cp.total;
    cp.lines.forEach(function(l,i){ var g=i===cp.lines.length-1?Math.max(1,Math.round(left)):Math.max(1,Math.round(l.g*k)); left-=g; l.q=g; l.u='г'; l.g=gramsFor(l.fid||l.alts[0],g,'г'); if(l.ask==='pick') l.explicit=true; l.approx=true });   // Meal 33.13: последняя часть добирает остаток
  }
  /* после «с» — масло, сметана, соус и другая добавка, а не часть блюда */
  /* «рис 200 г», следом «с маслом 10 г»: добавка с весом — своя запись. Без веса («с маслом») и к тому, где она уже есть («кофе с молоком», потом «с молоком 30 мл»), — уточнение прежней (24.12.2026) */
  function addAfter(S,t){
    var m=/^(\s*(?:(?:и|а|еще|плюс)\s+)*)со?\s+(?=(сахар|сол|молок|сливк|масл|майонез|соус|жир|лук)[а-я]*\s+\d+(?:,\d+)?\s*(?:г|гр|грам+[а-я]*|мл|миллилитр[а-я]*|ст|ч|ложк[а-я]*|ложек|ложечк[а-я]*|чайн[а-я]*|столов[а-я]*|стакан[а-я]*|щепот[а-я]*|кап[а-я]*)(?=[\s,.;!?]|$))/.exec(t), la=m&&lastAdd(S);
    return m&&!(la&&norm((FOODS[la.item.fid]||{}).n||'').indexOf(m[2])>=0)?SP.prepare(m[1]+t.slice(m[0].length)):t }
  /* «сосиски с кетчупом», «блины со сметаной» — блюдо и добавка к нему; «печенье с шоколадом», «пирог с маслом» — такое печенье и такой пирог */
  function topped(src){ var kh=tokensOf(String(src).split(/\sсо?\s/)[0]).filter(function(w){ return KINDHEAD.test(w) })[0]; return (toppings(src)||/\sсо?\s+(?:молок|сливк|лимон|сироп)/.test(src))&&(!kh||TOPHEAD.test(kh)) }
  function toppings(src){ return String(src).split(/\s(?:с|со)\s/).slice(1).some(function(x){ return tokensOf(x).some(function(w){ return TOPPING.test(w) }) }) }
  /* ── блюдо «А с Б» ──
     Есть такое блюдо в базе или у человека — берётся оно. Нет — части по отдельности обычными порциями; бот предлагает, человек подтверждает или называет свои граммы,
     и в следующий раз блюдо пишется так же без вопроса. Решения Астамура 17.11.2026 21:56 и 22:08. */
  var OTHER_SUBJECTS='ребенок|дети|малыш|сын|сынок|дочь|дочка|муж|жена|мама|папа|бабушка|дедушка|брат|сестра|гости|гость|друг|подруга|кот|кошка|собака|пес';
  var OTHER_WORDS=SP&&SP.otherEater(), OTHER_EATER=null, OTHER_EATER_START=null, OWN_POSSESSIVE=null;
  if(OTHER_WORDS){
    var actor='(?:'+OTHER_SUBJECTS+'|'+OTHER_WORDS.subjects.join('|')+')', ate='(?:⊙|'+OTHER_WORDS.drank.join('|')+')';
    OTHER_EATER=new RegExp('(^|\\s)(?:'+actor+'\\s+'+ate+'(?=\\s|$)|'+ate+'\\s+'+actor+'(?=\\s|$)([\\s⊗]*$))');
    OTHER_EATER_START=new RegExp('(⊙[^,.;:!?\\n…]*?\\d[^,.;:!?\\n…]*?)\\s+('+actor+'\\s+'+ate+')(?=\\s|$)','g');
    OWN_POSSESSIVE=new RegExp('(^|\\s)(?:'+OTHER_WORDS.own_possessives.join('|')+')(?=\\s|$)');
  }
  var RECIP=/(^|\s)(кошк[еиу]|кот(у|ам|ятам)|собак[еиу]|пс(у|ам)|отдал\S*|угостил\S*|детям|ребенку|малышу|дочке|дочери|сыну|жене|мужу|маме|папе|бабушке|дедушке|брату|сестре|гостям|другу|подруге)(?=\s|$)/g,
      SUBJ=new RegExp('(^|\\s)('+OTHER_SUBJECTS+')(?=\\s|$)','g'),
      OWNW=/(^|\s)(мне|себе|я|сам|сама|у меня)(?=\s|$)/g,
      NOTATE=/(^|\s)не\s+(ел|ела|ели|съел|съела|съели|пил|пила|пили|выпил|выпила|стал|стала|трогал|трогала|брал|брала|кушал|кушала|буду|хочу|хотел|хотела)(?=\s|$)/,
      NOTEATEN=/(^|\s)(уронил\S*|выбросил\S*|выкинул\S*|пролил\S*|разлил\S*|просыпал\S*|купил\S*|покупал\S*|купить|куплю|купим|покупк\S*|магазин\S*|холодильник\S*|морозилк\S*)(?=\s|$)/,
      BOUGHT=/(^|\s)(купил\S*|покупал\S*|купить|куплю|купим|покупк\S*|магазин\S*|холодильник\S*|морозилк\S*)(?=\s|$)/;   // покупка действует до конца фразы, пока не сказано «съел», «выпил» (экзамен 13.12.2026)   // «купил батон» — покупка, а не еда (Meal 33.30, разбор хлеба и круп 22.11.2026)
  /* Название переходит от приготовившего блюдо только к своей порции без названия.
     Справа разбирается всё до конца. Назван другой продукт — остаётся обычный разбор. */
  var referWords=OTHER_WORDS&&OTHER_WORDS.reference, referMethods={};
  var referRules=(function(w){
    if(!w) return null;
    var ci=portionData.cooked_intake;
    Object.keys(ci.methods).forEach(function(method){
      ci.methods[method].forEach(function(verb){ referMethods[nrm(verb).trim()]=method });
    });
    Object.assign(referMethods,w.method);
    var verb='(?:'+Object.keys(referMethods).join('|')+'|'+w.extra_verbs+')';
    return {
      source:new RegExp('^(?:'+actor+' )?('+verb+') ([а-я-]+(?: [а-я-]+){0,4})[, ]+'+w.own+'(.+)$'),
      pronoun:new RegExp('^'+w.pronoun+' | '+w.pronoun+'$','g'),
      portion:new RegExp('^(?:('+w.measure+'|'+w.piece+'|'+w.leftover+'|'+w.fraction+')[, ]+)?(\\d+(?:[.,]\\d+)?)\\s*('+w.unit+')?$'),
      unsized:new RegExp('^(?:'+w.leftover+'|'+w.fraction+'|'+w.pronoun+')$'),
      measure:new RegExp('^'+w.measure+'$'), piece:new RegExp('^'+w.piece+'$'), more:new RegExp('^(.+?)(?:,? (?:и|а ещё|а еще|плюс|ещё|еще) |, )(.+)$'),
      generic:actRx(ci.generic_dish), prepared:actRx(w.prepared), multiple:actRx(w.multiple), qualifier:actRx(w.qualifier)
    };
  })(referWords);
  function referredPortion(raw){
    var r=referRules, w=referWords, hit=r&&r.source.exec(nrm(raw).trim().replace(/[.!]+$/,''));
    if(!hit||r.multiple.test(hit[2])) return null;
    var dish=hit[2], method=referMethods[hit[1]], own=hit[3].replace(r.pronoun,''), rest='';
    var amount=SP.numbers(own), m=r.portion.exec(amount), piece=r.piece.test(m&&m[1]||own);
    /* «мама сварила борщ, я съел тарелку, и хлеб 30 г» — тарелка борща, дальше своя еда (сверка З33, 15.12.2026) */
    var more=!m&&!piece&&!r.measure.test(own)&&!r.unsized.test(own)&&r.more.exec(own);
    if(more){
      own=more[1].replace(r.pronoun,''); rest=more[2]; amount=SP.numbers(own); m=r.portion.exec(amount); piece=r.piece.test(m&&m[1]||own);
      if(r.unsized.test(own)) return null;
    }
    if(!m&&!piece&&!r.measure.test(own)&&!r.unsized.test(own)) return null;
    var part=piece&&w.parts.find(function(x){ return actRx(x.from).test(dish) });
    if(piece&&!part) return null;
    if(part) dish=part.name;
    var count=m&&(!m[3]||unitOf(m[3])===w.piece_unit), choose=count&&r.qualifier.test(dish);
    if(count&&m[1]) return null;
    if(method&&!r.generic.test(' '+dish+' ')&&!r.prepared.test(dish)&&method!==w.ready) dish+=' '+method;
    if(r.unsized.test(own)) return {food:dish,prompt:portionData.cooked_intake.fraction_prompt};
    var qty=m?m[2]+' '+(m[3]||w.piece_unit):piece?'':own;
    if(rest) return {text:(dish+' '+qty).trim()+', '+rest};
    return {text:(dish+' '+qty).trim(),part:!m&&part,choose:choose};
  }
  function referenceMeasure(l,ref){
    if(!l.fid||l.ask&&l.ask!=='qty') return;
    var f=FOODS[l.fid];
    if(ref.part){
      // Вес условной «штуки» из DEF не доказывает вес конкретной ножки.
      var u=ref.part.unit, one=referWords.piece_unit;
      if(!(f.por||{})[u]) u=one;
      if((f.por||{})[u]||SP.group(f,u)){
        l.q=1; l.u=u; l.g=gramsFor(l.fid,1,u); l.explicit=true; l.ask=null;
      } else { l.count=l.q=1; l.u=one; l.g=0; l.explicit=false; l.ask='qty' }
    }
    if(ref.choose){
      var wanted=tokensOf(l.name);
      l.alts=[l.fid].concat(l.alts||[]).filter(function(id,i,ids){return id&&ids.indexOf(id)===i&&covers(id,wanted)});
      l.fid=null; l.noAuto=true; l.ask=l.alts.length?'pick':'name'; l.picked=false;
    }
  }
  function vsegoFix(raw){
    /* «рис 120 г, всего 170 г», «рис 120 г, рису было 170 г всего» — один продукт, «всего» поправляет вес: остаётся 170 г, а не 290 г и не две записи (07.12.2026, «да» Астамура).
       Только один продукт без других чисел; между весами — разве что сам продукт и «было». «Вышло/получилось» — приготовлено, их не трогаем */
    var r=String(raw).toLowerCase().replace(/ё/g,'е'), r2=r.replace(/^(\s*[а-я]+(?:\s+[а-я]+){0,2})\s+(\d+(?:[.,]\d+)?)\s*(г|гр|грамм[а-я]*|мл)\s*[,.]?((?:\s+[а-я]+){0,3}?)\s+(?:(?:всего|итого|в сумме)\s+(\d+(?:[.,]\d+)?)\s*(г|гр|грамм[а-я]*|мл)?|(\d+(?:[.,]\d+)?)\s*(г|гр|грамм[а-я]*|мл)?\s+(?:всего|итого|в сумме))\s*[.!]?\s*$/,function(m,head,n1,u1,mid,n2a,u2a,n2b,u2b){
      var n2=n2a||n2b, u2=u2a||u2b||u1, st=head.trim().split(/\s+/)[0].slice(0,3);
      var ok=(mid||'').trim().split(/\s+/).filter(Boolean).every(function(w){ return /^(было|был|была|это|а|ну|там|вообще)$/.test(w)||st.length===3&&w.slice(0,3)===st });
      if(!ok) return m;
      return head+' '+n2+' '+u2 });
    return r2===r?raw:r2;
  }
  function hasW(re,t){ re.lastIndex=0; var r=re.test(t); re.lastIndex=0; return r }
  /* «…но не доела, половину оставила» — пишется съеденная часть; сколько осталось, не сказано — целиком со знаком «≈» и кнопкой «Меньше» */
  var LEFT=null, LEFTK={'половин':0.5,'треть':0.67,'четверт':0.75,'немного':0.9,'чуть':0.9,'почти':0.1};
  var LEFTRE=[/[\s,]+(?:но\s+|а\s+|только\s+)?(?:я\s+)?(?:не\s+дое(?:ли|ла|л)|не\s+осили(?:ли|ла|л)|не\s+вс[её]\s+съе(?:ли|ла|л))(?:[\s,]+(?:где-то\s+|примерно\s+)?(половину|треть|четверть|немного|чуть-чуть|чуть|почти\s+вс[её])\s+(?:оставил[аи]?|осталось|осталась|остался))?(?=[\s,.!?]|$)/i,
              /[\s,]+(?:но\s+|а\s+)?(половину|треть|четверть)\s+(?:оставил[аи]?|не\s+дое(?:ли|ла|л)|осталось|осталась)(?=[\s,.!?]|$)/i,
              /[\s,]+(?:но\s+|а\s+)?(?:оставил[аи]?|осталось|осталась)\s+(половин[ау]|треть|четверть)(?=[\s,.!?]|$)/i];
  /* «борщ 300 г, съел половину» — пишется съеденная доля; «пельмени 15 штук, 5 оставил» — остаток вычитается; «не доел борщ» — как «борщ, не доел» */
  /* До проверки на готовку и разбиения на продукты: одна общая порция и её получатели.
     Несколько блюд оставляем обычному разбору. Число едоков никогда не знаменатель. */
  var shareWords=portionData.shared_portion, fractions=shareWords&&shareWords.fractions||{};
  var fractionNames=Object.keys(fractions).join('|');
  function shareRatio(word){
    var pair=fractions[word]; return pair&&pair[0]/pair[1];
  }
  function shareQuantity(q,k,u){
    return u==='г'||u==='мл'?Math.round(q*k):Math.round(q*k*100)/100;
  }
  var shareRules=(function(w){
    if(!w) return null;
    var number='(\\d+(?:[.,]\\d+)?)', amount=number+'\\s*('+w.unit+')?', boundary='(?:^|[, ]+)',
        tail=boundary+w.also, owned=tail+w.mine+' '+w.only;
    return {
      mine:new RegExp(owned+'(.+)$'), named:new RegExp(boundary+w.named+' '),
      rem:new RegExp(tail+w.left+'$'), equal:actRx(w.equal), half:new RegExp(boundary+w.half+'(?=[, ]|$)'),
      theirs:new RegExp(tail+w.their_half+actor+'$'), front:new RegExp('^'+w.prefix+' ('+fractionNames+') (?!'+w.measures+')'),
      group:actRx(w.headcount), joint:new RegExp('^'+w.we+'(?:'+w.company+w.joint+' |'+w.joint+' '+w.company+')'),
      piece:new RegExp('^(\\d+)(?: '+w.out_of+' (\\d+))?(?: '+w.parts+')?$'),
      cut:new RegExp(boundary+w.split+'$'), weight:new RegExp(boundary+number+'\\s*('+w.unit+')$'),
      count:new RegExp('^(\\d+)\\s*(?:('+w.unit+') )?([а-я-]+(?: [а-я-]+)*)$'),
      qty:new RegExp('^'+amount+'$'), given:new RegExp(boundary+w.recipient+' '+amount+'$'),
      foreign:new RegExp(boundary+w.recipient+' (?:'+amount+'|'+fractionNames+')$'),
      ordinary:actRx(w.ordinary), unclear:actRx(w.unclear), compound:actRx(w.compound),
      ignore:actRx(w.ignore), vessel:actRx(w.vessel), stated:actRx(w.stated_weight), cooked:actRx(w.cooked),
      theirRest:w.their_rest&&new RegExp(w.their_rest), pieceLead:w.piece_lead&&new RegExp(w.piece_lead), weightFront:w.weight_front&&new RegExp(w.weight_front),
      sameFood:new RegExp('^('+fractionNames+') ([а-я-]+)$')
    };
  })(shareWords);
  function shareAmount(m,unit){
    var u=m[2]?unitOf(m[2]):unit, base=shareWords.units[u];
    return base?{q:num9(m[1])*(u===base?1:DEF[u]),u:base}:null;
  }
  function sharedPortion(raw){
    var t=nrm(raw).trim().replace(/[.!]+$/,''), r=shareRules, w=shareWords;
    if(!r) return null;
    if(r.equal.test(t)) return {ask:true};
    /* «омлет 200 г, мне половина, остальное мужу» — остаток чужой, своя доля названа отдельно (сверка З33, 15.12.2026) */
    var theirRest=r.theirRest&&r.theirRest.exec(t);
    if(theirRest) t=t.slice(0,theirRest.index);
    var other=r.theirs.exec(t), joint=r.joint.exec(t), rem=r.rem.exec(t), own=r.mine.exec(t);
    if(!other&&!joint&&!rem&&!own&&!r.foreign.test(t)) return r.cut.test(t)||theirRest&&r.weight.test(t)?{ask:true}:null;
    var head=t, k, part, n, given=[], m, cut, whole;
    if(other){
      head=t.slice(0,other.index);
      m=r.front.exec(head); if(!m) return null;
      k=shareRatio(m[1]); head=head.slice(m[0].length);
    } else if(joint&&r.half.test(t)){
      k=shareRatio(w.half); head=t.replace(r.half,' ').replace(r.stated,' ');
    } else if(rem) head=t.slice(0,rem.index);
    else if(own&&own.index>0){
      head=t.slice(0,own.index);
      var ownSaid=r.pieceLead?own[1].replace(r.pieceLead,''):own[1];   // «мне кусок, восьмая часть» — доля, кусок не мера
      k=shareRatio(ownSaid);
      if(!k){
        var amount=SP.numbers(own[1]);
        part=r.qty.exec(amount); n=r.piece.exec(amount);
        /* «гречка 200 г и котлета, мне половина котлеты» — котлета одна, половина её (сверка З33, 15.12.2026) */
        var same=!part&&!n&&r.sameFood.exec(own[1]);
        if(same){
          var words=head.split(' '), last=words[words.length-1]||'', cut5=Math.max(4,Math.min(last.length,same[2].length)-2);
          if(last.length>=4&&last.slice(0,cut5)===same[2].slice(0,cut5)){
            var before=words.slice(0,-1).join(' ').replace(/(?:,| и| а)$/,'').trim();
            return {text:(before?before+', ':'')+own[1]};
          }
        }
        if(!part&&!n) return r.weight.test(head)&&(r.unclear.test(amount)||r.compound.test(amount))?{ask:true}:null;
      }
    } else if(r.foreign.test(t)){
      return r.weight.test(t.replace(r.foreign,''))?{ask:true}:null;
    } else return null;

    while((m=r.given.exec(head))){ given.push(m); head=head.slice(0,m.index) }
    var grouped=r.group.test(head), named=r.named.test(t);
    head=head.replace(r.joint,'').replace(r.group,' ').replace(r.vessel,'').replace(/\s+/g,' ').trim();
    if(rem&&!given.length&&hasW(RECIP,head)) return {ask:true};   // «сыну 40 г шоколада, остальное мне» — целого нет, своя доля неизвестна
    if(r.ignore.test(head)||hasW(SUBJ,head)||hasW(RECIP,head)) return null;
    if(n){
      cut=r.cut.exec(SP.numbers(head));
      if(cut){
        head=SP.numbers(head).slice(0,cut.index);
        if(n[2]&&+n[2]!==+cut[1]) return {ask:true};
      }
      if(cut||n[2]) k=+n[1]/+(n[2]||cut[1]);
    }
    var shared=joint||grouped||other||rem||given.length||named||cut||n&&n[2]||r.vessel.test(t)||theirRest;
    if(!shared&&(!k||ATERE.test(t)||r.ordinary.test(own[1]))) return null;
    /* «сварила 600 г гречки, мне 200» — вес перед названием (сверка З33, 15.12.2026) */
    var wf=r.weightFront&&r.weightFront.exec(head.replace(r.cooked,''));
    if(wf) head=wf[3]+' '+wf[1]+' '+wf[2];
    m=r.weight.exec(head);
    if(m){ whole=shareAmount(m); head=head.slice(0,m.index) }
    else if(joint&&(m=r.count.exec(SP.numbers(head)))){
      whole=shareAmount(m,'шт'); head=w.plural[m[3]]||m[3];
    }
    if(!head||/[,;?!\d]/.test(head)) return null;
    if(!whole){
      if(other) return {text:t.slice(0,other.index)};
      if(grouped&&part&&part[2]&&!k) return {text:head.replace(r.cooked,'')+' '+part[0]};
      return grouped||joint||rem||cut||n&&n[2]||named&&k?{ask:true}:null;
    }
    var allocated=0, mine=part&&shareAmount(part,whole.u);
    for(var i=0;i<given.length;i++){
      var x=shareAmount(given[i],whole.u);
      if(!x||x.u!==whole.u||x.q<=0) return {ask:true};
      allocated+=x.q;
    }
    if(rem&&!given.length) return {ask:true};
    if(k!=null&&!(k>0&&k<=1)) return {ask:true};
    if(!rem&&!k&&(!mine||mine.u!==whole.u)) return {ask:true};
    var q=rem?whole.q-allocated:k?shareQuantity(whole.q,k,whole.u):mine.q;
    if(!(q>0)||q+allocated>whole.q+1e-8) return {ask:true};
    return {text:head.replace(r.cooked,'')+' '+String(q).replace('.',',')+' '+whole.u,unit:whole.u};
  }
  /* «съел на три четверти» — то же, что «съел три четверти» (07.12.2026, «да» Астамура): раньше доля прибавлялась к весу, 200 г → 200,8 г */
  var ATERE=/(^|[\s,]+)(?:но\s+|а\s+)?(?:я\s+)?(?:(?:съел[аи]?|поел[аи]?|осилил[аи]?)\s+(?:только\s+|где-то\s+|примерно\s+)?(?:на\s+)?(половину|полпорции|треть|четверть|две\s+трети|три\s+четверти)|(половину|треть|четверть)\s+(?:съел[аи]?|поел[аи]?))(?!\s+(?:тарел|порци|стакан|чашк|кружк|миск|банк|пачк|бутыл|ложк|куск|кусоч|штук|шт|час|минут|дня|дн[её]|сут|недел))(?=[\s,.!?]|$)/i;
  var MINUSRE=[/[\s,]+(?:но\s+|а\s+)?(?:не\s+дое(?:ли|ла|л)\s*,?\s*)?(\d+|одн[аоиу]|один|два|две|три|четыре|пять)\s*(шт[а-яё]*|штук[а-яё]*|г|гр|грам+[а-яё]*)?\s+(?:оставил[аи]?|осталось|остались|осталась|остался|не\s+дое(?:ли|ла|л))(?=[\s,.!?]|$)/i,
               /[\s,]+(?:но\s+|а\s+)?(?:не\s+дое(?:ли|ла|л)\s*,?\s*)?(?:оставил[аи]?|осталось|остались|осталась|остался)\s+(\d+|одн[аоиу]|один|два|две|три|четыре|пять)\s*(шт\S*|штук\S*|г|гр|грам+\S*)?(?=[\s,.!?]|$)/i];
  function restN0(allEn,cp0,miss){ return allEn.filter(function(en){ return en.line.comp!==cp0 }).length+miss.length }
  function takeLeft(raw){
    var t0=String(raw), pre=null, mt;
    if((mt=/^\s*(?:я\s+)?не\s+дое(?:ли|ла|л)\s+(?=[а-яё])/i.exec(t0))) pre={text:t0.slice(mt[0].length),k:null,said:mt[0].trim()};
    var t1=pre?pre.text:t0, am=ATERE.exec(t1);
    if(am&&!/^\s+от\s+\d/.test(t1.slice(am.index+am[0].length))){ var w=String(am[2]||am[3]).toLowerCase().replace(/\s+/g,' ');
      return {text:(t1.slice(0,am.index)+' '+t1.slice(am.index+am[0].length)).replace(/\s+/g,' ').trim(),k:shareRatio(w),said:am[0].replace(/^[\s,]+/,'')} }
    for(var i=0;i<MINUSRE.length;i++){ var mm=MINUSRE[i].exec(t1);
      if(mm&&/(^|[\s,])жир\s*,?\s*$/i.test(t1.slice(0,mm.index))) mm=null;   // «бульон, жир оставил 100 г» — бульон с жиром 100 г, а не остаток (словарь, sf_fat_left; сборка 33.32)
      if(mm) return {text:(t1.slice(0,mm.index)+' '+t1.slice(mm.index+mm[0].length)).replace(/\s+/g,' ').trim(),k:null,minus:/^\d/.test(mm[1])?+mm[1]:({'один':1,'одна':1,'одно':1,'одну':1,'одни':1,'два':2,'две':2,'три':3,'четыре':4,'пять':5})[mm[1].toLowerCase()],mg:/^г/.test(mm[2]||''),said:mm[0].replace(/^[\s,]+/,'')} }
    var r=takeLeft0(t1); return r||pre;
  }
  /* «груша 200 г и рис 100 г, но рис не доел, половину оставил» — не доеден только названный продукт: «но рис» уходит из текста, доля — только рису (журнал ошибок, 22.11.2026) */
  function leftTarget(lf){
    if(!lf||lf.minus) return lf;
    var mt=/[\s,]+(?:но|а|только)\s+([а-яё]{3,})(?:\s+([а-яё]{3,}))?\s*,?\s*$/i.exec(lf.text);
    if(!mt||/^(я|ее|его|их|это|все|всё|половину|треть|четверть)$/i.test(mt[1])) return lf;
    lf.text=lf.text.slice(0,mt.index).replace(/[\s,]+$/,'').trim(); lf.target=[mt[1],mt[2]].filter(Boolean).map(function(w){ return norm(w).slice(0,Math.max(3,Math.min(5,w.length-1))) });
    return lf;
  }
  function leftHit(l){ if(!LEFT||!LEFT.target) return true; var n=norm(FOODS[l.fid]?FOODS[l.fid].n:''); return LEFT.target.every(function(st){ return n.split(/[^a-zа-я0-9]+/).some(function(w){ return w.indexOf(st)===0 }) }) }
  function takeLeft0(raw){
    var t=String(raw), out=null;
    LEFTRE.forEach(function(re){ if(out) return; var m=re.exec(t); if(!m) return;
      var w=String(m[1]||'').toLowerCase(), key=Object.keys(LEFTK).filter(function(k){ return w.indexOf(k)===0 })[0];
      out={text:(t.slice(0,m.index)+' '+t.slice(m.index+m[0].length)).replace(/\s+/g,' ').trim(),k:key?LEFTK[key]:null,said:m[0].replace(/^[\s,]+/,'')} });
    return out;
  }
  var NOCOUNT=/(не\s+считай|не\s+учитывай|не\s+в\s+сч[её]т|это\s+не\s+записывай|это\s+не\s+надо)/i;
  var COMBK='happy-meal-bot-combos'/* прежнее место, только для переезда */, OFP=null, FRESH=null, NOSPLIT=false, EATEN=false, NEST=0, SAIDAS='';
  /* «съел курицы 200 г» — сырую курицу не едят: берётся готовая. «Взвесил курицу» — сырая.
     Овощи, фрукты, зелень без слов о способе — сырые. Решение Астамура 17.11.2026 23:11; просто «курица 200 г» — готовая с 23.12.2026, ниже */
  var COOKEDN=/(варен|отварн|тушен|жарен|запечен|приготовл|грил)/, WEIGHED=false;
  /* Решение Астамура 23.12.2026: в чате мясо и рыба готовые и без «съел». Во фразе взвешивают или готовят («взвешиваю говядину», «положил на сковороду») — сырые.
     MEATIS: 'готов' | 'сыр' | '' (шорткат и фото — как раньше); READY — «готовая», «в готовом виде» сказано прямо; STOVE — ещё на плите, прежняя жареная не подсказка */
  var MEATIS='', READY=false, STOVE=false, BYBOT=/взял готовое/;
  function meatMode(m,S){
    MEATIS=''; READY=STOVE=false; if(!SP||!LIVE||!m||m.kind==='photo') return;
    var said=String(m.heard||m.storyOriginal||m.text||''), q=S&&S.ask&&S.ask.q&&S.ask.q.line, how=LIVE.cooking(said)||q&&q.cook||'';
    READY=LIVE.ready(said); STOVE=how==='stove'; if(!m.inbox) MEATIS=how&&!READY?'сыр':'готов';
  }
  /* сырой продукт, у которого есть готовая пара: «мясо», «рыба», «морепродукты»; свои продукты и остальная еда — '' */
  function meatOf(fid){ var ck=SP&&SP.cooked&&FOODS[fid]&&!isOwn(fid)?SP.cooked(FOODS[fid]):null; return ck&&ck.meat||'' }
  /* мясо и рыба в чате готовые и при замене: «вместо рыбы курица», «замени лосось на говядину» (24.12.2026) */
  function cookNow(fid){ return MEATIS==='готов'&&!!meatOf(fid)&&!!cookedId(fid) }
  /* сырое мясо в прошлых записях — не «как раньше»: сырым его брал сам бот. Выбор человека («сырая», «жареная») хранит how, его смотрит methodFix */
  function rawGuess(fid){ return (MEATIS==='готов'||READY||EATEN)&&!!meatOf(fid) }
  var RAWW=/^сыр(?:ой|ая|ое|ые|ого|ую|ых|ым|ыми|ом)$/;
  var METHW=/^(жарен|обжарен|варен(?!ь)|отварн|тушен|запечен|печен(?=[ыоау])|копчен|гриль|грил|паров)/;   // «печёный», но не «печенью», «печени» (пирожок с печенью, 23.11.2026)
  /* продукт приготовлен тем же способом, что сказан: «отварная» — варёная, «запечённая» — в духовке */
  function sameMethod(id,ws){ var n=norm(FOODS[id]?FOODS[id].n:''), G=[[/жар/,/жар/],[/вар/,/вар/],[/туш/,/туш/],[/печ/,/(печ|духовк)/],[/копч/,/копч/],[/грил/,/грил/],[/пар/,/пар/]];
    return ws.every(function(w){ var g=G.filter(function(x){ return x[0].test(norm(w)) })[0]; return !g||g[1].test(n) }) }
  /* один и тот же продукт в разном приготовлении: «Треска, сырая» и «Треска, жаренная в духовке», «Мясо курицы…, сырое» и «…, варёное» */
  function kindKey(id){return FOODS[id]?foodKindKey(FOODS[id].n):''}
  function foodKindKey(title){var ws=norm(title).split(/[^a-zа-я0-9%]+/).filter(Boolean);return !ws.length?'':ws[0]==='мясо'&&ws[1]?'мясо '+ws[1].slice(0,5):ws[0].slice(0,5) }
  function cookedId(fid){
    var f=FOODS[fid], ck=f&&SP&&SP.cooked?SP.cooked(f):null; if(!ck) return null;
    var r=ck.search&&parseText(ck.search).lines[0];
    var id;
    if(ck.bls){
      if(typeof BLS_BY==='undefined'||!BLS_BY[ck.bls]||!MealSources.codeEnabled(DB,ck.bls)) return null;
      id=bindTmp(ck.bls);
    }else id=ck.exact?pinFid(ck.exact):r&&(r.fid||r.alts[0]);
    if(!id||!FOODS[id]||id===fid) return null;
    if(ck.sameKind&&kindKey(id)!==kindKey(fid)) return null;
    return COOKEDN.test(norm(FOODS[id].n))?id:null;
  }
  /* сырой вариант готового продукта: «Лосось, жаренный в духовке» — «Лосось, сырой»; сырой остаётся собой; нет такого — null */
  function rawId(fid){
    var n=FOODS[fid]?norm(FOODS[fid].n):'', base=n.split(/[,(—]/)[0].replace(/ для .*$/,'').trim(), l;
    if(!n||RAWN.test(n)||cookedId(fid)) return n?fid:null;
    l=base&&parseText(base+' сырой').lines[0]; if(!l) return null;
    var ids=[l.fid].concat(l.alts||[]).filter(function(x){ return x&&FOODS[x]&&RAWN.test(norm(FOODS[x].n))&&kindKey(x)===kindKey(fid) });
    return ids.filter(function(x){ return cookedId(x)===fid })[0]||ids[0]||null;
  }
  /* способ приготовления не назван. Порядок тот же, что везде:
     1) как человек сам называл этот продукт в последний раз («жареная курица» вчера — сегодня «курица» тоже жареная; называл сырой — сырая);
     2) сказано «съел» — готовое: мясо, птица, картофель варёные, рыба и грибы жареные, яйцо варёное; сырое остаётся кнопкой замены;
     3) мясо и рыба в чате готовые и без «съел» (Астамур, 23.12.2026); взвешивает или готовит — сырые;
     4) остальное просто назвал — сырое. Овощи, фрукты, зелень — сырые. Решения Астамура 17.11.2026 23:11 и 23:41 */
  function lastMethod(key){
    var dates=Object.keys(DB.days||{}).filter(function(date){return date<=cd()}).sort().reverse();
    for(var date of dates){
      var items=DB.days[date].items||[];
      for(var i=items.length-1;i>=0;i--){
        var item=items[i];
        if(item.how&&!item.tap&&kindKey(item.fid)===key) return item;
      }
    }
    return null;
  }
  /* «картошка с грибами 290 г» — это блюдо: картошка и грибы в нём готовые, хотя просто «картошка 200 г» — сырая, как другие овощи */
  function inDish(l,c){ return MEATIS==='готов'&&!!c.comp&&!nrm(c.comp.src).trim().split(' ').some(function(w){ return RAWW.test(w) })&&!!l.fid&&!!FOODS[l.fid]&&/^(?:картофел|гриб|шампиньон|вешенк|лисичк|опят|белые гриб)/.test(norm(FOODS[l.fid].n)) }
  /* сырое сказано самой фразой («сырая картошка с грибами», «разделываю курицу, филе 330 г»), а продукт взят прежний, готовый: берётся его сырая пара (23.12.2026) */
  function rawNow(l,fw,cp){
    if(!l.fid||l.st!=='ok'||l.fav||l.tapFirst||l.fixedDish||l.said||isOwn(l.fid)||Object.keys(statesOf(fw)).length) return;
    var id=COOKEDN.test(norm(FOODS[l.fid].n))?rawId(l.fid):l.fid, meat=id&&meatOf(id), dish=!!cp&&!meat&&RAWW.test(nrm(cp.src).trim().split(' ').filter(function(w){ return /[а-я]/.test(w) })[0]||'');
    if(!id||!(dish||meat&&STOVE&&!EATEN&&!READY)) return;
    if(id!==l.fid){ l.alts=[id].concat((l.alts||[]).filter(function(a){ return a!==id })); l.fid=id; l.picked=true; l.asBefore=false; l.g=gramsFor(id,l.q,l.u) }
    if(dish) l.said=true;
  }
  function methodFix(l,fw){
    if(!l.fid||l.st!=='ok'||l.fav||l.fixedDish||l.asBefore||l.cooked||l.said||l.took) return;
    if(l.comp&&l.comp.fresh) return;   // «сырая говядина с картошкой»: части уже выбраны и названы в ответе, пишутся они же, а не прошлая готовая (23.12.2026)
    if(WEIGHED){ if(cookedId(l.fid)) l.said=true; return }   // «до готовки», «в сыром виде» — то же, что «сырая»
    if(Object.keys(statesOf(fw)).length||fw.some(function(w){ return typeof W_FRESH!=='undefined'&&W_FRESH.test(norm(w)) })){ l.said=true; return }   // «свежая курица» — как «сырая»
    var meat=meatOf(l.fid), talk=!!meat&&!EATEN&&MEATIS==='сыр', k=kindKey(l.fid), ds=Object.keys(DB.days||{}).sort(), was=null;
    for(var i=ds.length-1;i>=0&&!was;i--){ var it=(DB.days[ds[i]].items)||[]; for(var j=it.length-1;j>=0&&!was;j--){ var x=it[j]; if(x.how&&!x.tap&&FOODS[x.fid]&&kindKey(x.fid)===k) was=x } }
    if(was&&meat&&(READY?!COOKEDN.test(norm(FOODS[was.fid].n)):STOVE&&!EATEN&&COOKEDN.test(norm(FOODS[was.fid].n)))) was=null;   // «готовая», а раньше называл сырой; на сковороду кладёт, а раньше ел жареную
    if(was){ var raw0=l.fid; l.asBefore=true; if(READY&&meat) l.said=true;
      if(was.fid!==raw0){ l.fid=was.fid; l.alts=[was.fid,raw0].concat((l.alts||[]).filter(function(a){ return a!==was.fid&&a!==raw0 })); l.picked=true; l.g=gramsFor(l.fid,l.q,l.u) }
      return }
    if(!EATEN&&!meat||!EATEN&&!READY&&!MEATIS) return;
    var id=cookedId(l.fid); if(!id) return;
    var raw=l.fid, rest=(l.alts||[]).filter(function(a){ return a!==id&&a!==raw });
    if(talk){ l.took='сыр'; l.kind=meat; l.alts=[raw,id].concat(rest); l.picked=true; return }
    l.fid=id; l.alts=[id,raw].concat(rest); l.picked=true; l.g=gramsFor(id,l.q,l.u);
    if(READY&&meat){ l.said=true; return }
    l.cooked=true; if(!EATEN){ l.took='готов'; l.kind=meat }
  }
  /* мясо взял готовым (или сырым) сам бот — сказать одной строкой, как поправить (решение Астамура 23.12.2026: «записал такое, могу исправить»).
     Один продукт — в роде его названия: «Взял готовую. Если сырая, скажи.»; рядом другая еда — «Мясо взял готовым…» */
  function tookLine(rows){
    var on=rows.filter(function(a){ return a.line&&a.line.took&&a.item.fid===a.line.fid }), out=[], kind=sortLine(rows); if(!on.length) return kind;
    [['готов','сыр'],['сыр','готов']].forEach(function(w){
      var L=on.filter(function(a){ return a.line.took===w[0] }); if(!L.length) return;
      if(rows.length===1){ var m=/(?:варен|туш[её]н|жарен|запеч[её]н|копч[её]н|приготовлен|припущен|сыр)н?(ый|ой|ая|ое|ые)(?=[^а-я]|$)/.exec(norm(FOODS[L[0].item.fid].n)), g=m?m[1].replace('ой','ый'):'ое';
        var acc={'ый':'ый','ая':'ую','ое':'ое','ые':'ые'}[g], nom=function(st,x){ return st+(x==='ый'&&st==='сыр'?'ой':x) };
        out.push('Взял '+nom(w[0],acc)+'. Если '+nom(w[1],g)+', скажи.'); return }
      var kinds=L.map(function(a){ return a.line.kind }).filter(function(k,i,a){ return a.indexOf(k)===i }), one=kinds.length===1?kinds[0]:'';
      out.push(cap(kinds.map(function(k){ return k==='рыба'?'рыбу':k }).join(' и '))+' взял '+w[0]+(one==='мясо'?'ым':one==='рыба'?'ой':'ыми')+'. Если '+w[1]+(one==='мясо'?'ое':one==='рыба'?'ая':'ые')+', скажи.');
    });
    return kind+'<p class="mlHint">'+esc(out.join(' '))+'</p>';
  }
  /* «Сорта «кавендиш» в базе нет, записал обычный банан» (Астамур, 23.12.2026) */
  function sortLine(rows){
    var said=rows.filter(function(a){ return LIVE&&a.line&&a.line.sort&&a.item.fid===a.line.fid }).map(function(a){ return LIVE.sortSaid(a.line.sort) }).filter(function(x,i,a){ return a.indexOf(x)===i });
    return said.length?'<p class="mlHint">'+esc(said.join(' '))+'</p>':'';
  }
  /* Личная память бота — в дневнике аккаунта (DB.botCombos, DB.botMiss: документ setup, по записи на ключ, шифруется
     и сводится как дневник), а не в общей памяти браузера, где её видел бы другой профиль на этом телефоне (21.12.2026).
     Без входа — только в памяти страницы. Прежние ключи localStorage переезжают через botAdopt. */
  var BOTMEM={}, PROBING=false;
  function botBag(field){
    if(typeof DB!=='undefined'&&DB&&typeof DB==='object'){ var b=DB[field]; if(!b||typeof b!=='object'||Array.isArray(b)) b=DB[field]={}; return b }
    return BOTMEM[field]||(BOTMEM[field]={});
  }
  /* снимок списка и возврат к нему. Списка не было — после вопроса его тоже нет: ответ ничего не записывает (25.12.2026) */
  function bagShot(field){ var home=typeof DB!=='undefined'&&DB&&typeof DB==='object'?DB:BOTMEM; return home[field]?JSON.stringify(home[field]):'' }
  function bagBack(field,shot){
    if(!shot){ delete (typeof DB!=='undefined'&&DB&&typeof DB==='object'?DB:BOTMEM)[field]; return }
    var bag=botBag(field); Object.keys(bag).forEach(function(k){ delete bag[k] }); Object.assign(bag,JSON.parse(shot));
  }
  function botSave(){ if(PROBING||(typeof RO!=='undefined'&&RO)) return; try{ if(typeof save==='function'&&typeof MealData!=='undefined'&&MealData.signedIn()) save() }catch(e){} }
  function memGet(){ return botBag('botCombos') }
  function memSet(k,parts,n){ try{ botBag('botCombos')[k]={n:n>0?n:1,parts:parts}; botSave() }catch(e){} }
  function memOf(k){ var v=memGet()[k]; return !v?null:Array.isArray(v)?{n:1,parts:v}:v.parts?v:null }
  function compKey(text){ return tokensOf(text).map(function(w){ return w.slice(0,5) }).join('+') }
  /* «с Б» здесь — вид блюда, а не добавка: «пирог с капустой», «суп с лапшой» — не делится */
  var TOPHEAD=/^(суп|борщ|щи$|солянк|окрошк|ух[аиу]$|салат|запеканк|рагу|плов|вареник|пельмен|мант|хинкал|голубц|блин)/, TOPPING=/^(сметан|майонез|кетчуп|горчиц|хрен|аджик|соус|масл|мед|мёд|варень|джем|сгущ|хлеб|сахар|зелень|укроп|петрушк|сало|салом|чеснок|икр)/;
  var KINDHEAD=/^(торт|суп|борщ|щи$|солянк|окрошк|ух[аиу]$|салат|пирог|пирож|пицц|булочк|булк|запеканк|рагу|плов|вареник|пельмен|мант|хинкал|голубц|чебурек|беляш|шаурм|хачапур|лазань|ролл|суши|рулет|сырок|сырк|блин|слойк|круассан|пончик|кекс|маффин|эклер|вафл|трубочк|печень|пряник|конфет|шоколад|морожен|ватрушк|самс)/;
  var BREADHEAD=/^(бутерброд|сэндвич|сендвич|тост)/;
  /* меньше 50 г этого не бывает: «чай с сахаром 10 г», «рис с маслом 10 г» — вес сахара и масла. «Сало с чесноком 20 г», «чипсы со сметаной 30 г» — вес всего */
  var BIGHEAD=/^(?:ча[йяюе]$|чаем$|кофе$|какао$|цикори|капучино|латте$|американо|рис|греч|каш|овсянк|перлов|булгур|кускус|киноа|макарон|спагетти|лапш|вермишел|картош|картоф|пюре|творог|омлет|сосиск|сардел|котлет)/;
  var ADJ=/^.{3,}(ый|ий|ая|яя|ое|ее|ые|ие|ого|его|ую|юю|ым|им|ых|их|ыми|ими)$/;
  var ADJF=/^.{2,}(н|ск|ов|ев|ян|чат|ист|лив|ч|ж|ш|щ)(ой|ей)$/;
  /* блюдо «А с Б» есть в базе: в названии А стоит до «с», Б — после, и сверх сказанного не больше одного существительного
     («трубочка со сгущёнкой» — «Вафельная трубочка со сливочной начинкой и сгущёнкой»; «хлеб с маслом» — не «Гренки из хлеба, обжаренные в масле») */
  /* слово сказанного и слово названия — одно: «говядиной» — «говяжьим», «гречка» — «гречневая», «сыром» — «сырный», «картошкой» — «картофелем».
     Пары — синонимы поиска (BLS_SYN) и словарь (dish_word_forms). 22.11.2026 */
  var DWF=null;
  function dwf(){ if(!DWF){ DWF=[]; try{ ((SP&&SP.wordForms)?SP.wordForms():[]).forEach(function(x){ DWF.push([new RegExp(x.said),new RegExp(x.in_name)]) }) }catch(e){} } return DWF }
  function dishSame(q,w,noForms){
    if(sim(q,w)>=1.8||!!adjStem(q)&&adjStem(q)===adjStem(w)) return true;
    if(typeof BLS_SYN!=='undefined'&&BLS_SYN.some(function(p){ return (p[0] instanceof RegExp?p[0].test(q):q.indexOf(p[0])===0)&&w.indexOf(p[1])===0 })) return true;
    return !noForms&&dwf().some(function(p){ return p[0].test(q)&&p[1].test(w) });
  }
  /* где готовили — не лишнее слово: «Пончик берлинер с джемом, жаренный во фритюре» — это и есть «берлинер с джемом» */
  var DISHN=/^(фритюр\S*|духовк\S*|гриль|грил[а-я]*|сковород\S*|мангал\S*|вертел\S*|углях|казан\S*|пару)$/,
      DRAW=/^(сыр(ой|ая|ое|ые|ых|ым|ую|ого|ому|ыми)|сух(ой|ая|ое|ие|их|им|ую|ого|ому|ими)|неприготовл[а-я]*|неварен[а-я]*|полуфабрикат[а-я]*|концентрат[а-я]*|порош[а-я]*)$/,   // «сухая смесь» — тоже только если сказано: «какао с молоком» — напиток (сборка 33.32)
      DKIND=/^(соев|безглютен|обезжир|диетич|низкокалор|веган|безлактоз|постн)/;
  /* слова сказанного: что в блюде есть (pos) и чего нет (neg, основы): «без молочного соуса» — нет соуса, «молочного» к нему */
  function negSplit(L){ var pos=[], neg=[], GA=/(ого|его|ой|ей|ых|их)$/;
    for(var i=0;i<L.length;i++){ if(L[i]!=='без'){ pos.push(L[i]); continue }
      var j=i+1; if(!L[j]) continue; if(GA.test(L[j])&&L[j+1]&&L[j+1]!=='без'&&!GA.test(L[j+1])) j++;
      neg.push(woStem(L[j])); i=j }
    return {pos:pos,neg:neg} }
  function dishOk(id,A,B,strict){
    var f=FOODS[id]; if(!f) return false;
    /* «без сметаны», «без мяса»: этого в названии может не быть совсем, но с ним (не после «без») блюдо не подходит */
    var sa=negSplit(A), sb=negSplit(B), neg=sa.neg.concat(sb.neg); A=sa.pos; B=sb.pos; if(neg.length&&!woOk(id,neg)) return false;
    var NT=typeof NEUTRAL!=='undefined'?NEUTRAL:/^$/;
    var ws=words(id), W=A.concat(B).filter(function(q){ return !NT.test(q) }), same=dishSame;
    var segNeg={}, k0=0; norm(f.n).split(/[,—(]/).forEach(function(seg){ var neg0=false; seg.split(/[^a-zа-я0-9%]+/).filter(Boolean).forEach(function(w){ if(w==='без') neg0=true; else if(neg0) segNeg[k0]=1; k0++ }) });
    /* слово после «без» в названии сказанное не покрывает: «лодочка с маслом» — не «Лодочка с сыром — без масла и яйца» */
    if(!W.every(function(q){ return ws.some(function(w,i){ return (!segNeg[i]||w===q)&&same(q,w) }) })) return false;
    /* блюдо с добавкой: добавка — тем же словом, не словом-производным из словаря: «блины с мёдом» — не «Блины медовые» (мёд в тесте) */
    if(strict&&B.some(function(q){ return !ws.some(function(w,i){ return !segNeg[i]&&same(q,w,true) }) })) return false;
    /* сырое, неприготовленное, полуфабрикат — только если так и сказано: «макароны с сыром 200 г» — не сухая смесь из коробки */
    if(ws.some(function(w,i){ return !segNeg[i]&&DRAW.test(w) })&&!W.some(function(q){ return DRAW.test(q) })) return false;
    /* другой вид продукта — тоже только если сказан: не соевое, не обезжиренное, не постное */
    if(ws.some(function(w,i){ return !segNeg[i]&&DKIND.test(w)&&!W.some(function(q){ return same(q,w) }) })) return false;
    if(f.mine||String(f.src||'')==='Мои') return true;
    /* «рыба с овощами» — не «Рыба-меч …»: общее слово не узнаётся в составном названии вида; «рис с овощами» — не «… и ветчиной», «рис с курицей» — не «Рис в бульоне»:
       мясная добавка или бульон, которых человек не называл, — другое блюдо (хвосты разборов, 22.11.2026) */
    var fn=norm(f.n);
    if(W.some(function(q){ return GENERIC.test(q)&&new RegExp('(^|[^а-я])'+q.slice(0,3)+'[а-я]*-[а-я]').test(fn) })) return false;
    if(ws.some(function(w){ return /^(ветчин|бекон|колбас|сосис|сардел|грудинк|бульон)/.test(w)&&!W.some(function(q){ return q.slice(0,4)===w.slice(0,4) }) })) return false;
    var iS=-1; ws.forEach(function(w,i){ if(iS<0&&(w==='с'||w==='со'||w==='в'||w==='под')) iS=i }); if(iS===0) return false;
    /* главное слово сказанного — в главной части названия: до «с», а без «с» — в начале. Остальное (описание, добавки) — где угодно в названии:
       «патыр с кунжутом на сливочном масле» — «Патыр на сливочном масле с кунжутом», «ачма с сыром» — «Ачма — слоёный сырный пирог»,
       «гречка с молоком» — «Каша гречневая на молоке». «Курица с рисом» — не «Рис с курицей»: главное слово там после «с». 22.11.2026 */
    var hn=A.filter(function(q){ return !ADJ.test(q)&&!ADJF.test(q)&&!NT.test(q) })[0]||A[A.length-1]||'';
    var hEnd=iS>0?iS:(function(){ for(var k=1;k<ws.length;k++){ if(/^(на|из|для|и|по|без)$/.test(ws[k])) return Math.min(k,3) } return Math.min(ws.length,3) })();
    if(hn){ var hw=ws.filter(function(w,i){ return i<hEnd&&same(hn,w) }); if(!hw.length) return false;
      /* «гречка» узнаётся в «гречневая» только у каши: «Суп гречневый с грибами» — не «гречка с грибами» */
      if(!hw.some(function(w){ return sim(hn,w)>=1.8||!!adjStem(hn)&&adjStem(hn)===adjStem(w)||!ADJ.test(w) })&&!/^каш/.test(ws[0])) return false }
    /* лишнее в названии: несказанные существительные. Не лишнее: то, чего в блюде нет («без яйца и курдюка»), где готовили («во фритюре»),
       вид блюда в пояснении («Ачма — слоёный сырный пирог»); всё сказанное есть до «—» — пояснение после «—» не считается */
    var dash=norm(f.n).indexOf('—'), pre=dash>0?norm(f.n).slice(0,dash).split(/[^a-zа-я0-9%]+/).filter(Boolean).length:ws.length;
    if(dash>0&&W.every(function(q){ return ws.some(function(w,i){ return i<pre&&same(q,w) }) })) ws=ws.slice(0,pre);
    var ex=ws.map(function(w,i){ return {w:w,i:i} }).filter(function(o){ var w=o.w; return w.length>1&&!PREP.test(w)&&w!=='и'&&!segNeg[o.i]&&!W.some(function(q){ return same(q,w) })&&!ADJ.test(w)&&!ADJF.test(w)&&!/^(напиток|блюдо|готов\S*|\d+|%)$/.test(w)&&!DISHN.test(w)&&!(o.i>0&&J_KIND.test(w)) });
    /* блюдо с добавкой («блины со сметаной»): в начинке базы не должно быть ничего несказанного — «блины с грибами и сметаной» это другое блюдо */
    if(strict&&ex.some(function(o){ return o.i>iS })) return false;
    return ex.length<=1;
  }
  /* блюдо кавказской кухни с лентой вариантов: поиск показывает один («Лодочка с сыром — масло и яйцо»), сверяем все
     («— масло, без яйца», «— сало и яйцо»…): сказано «лодочка с маслом без яйца» — это вариант той же лодочки */
  function withVariants(ids){ var out=[];
    (ids||[]).forEach(function(id){ if(!id) return; if(out.indexOf(id)<0) out.push(id);
      var c=String(id).indexOf('bls:')===0?String(id).slice(4):null, g=c&&typeof BLS_GRP!=='undefined'?BLS_GRP[c]:null;
      if(g==null||String(g).indexOf('kav:')!==0) return;
      ((typeof BLS_GM!=='undefined'&&BLS_GM[g])||[]).forEach(function(c2){ var id2='bls:'+c2; if(out.indexOf(id2)<0&&availableFood(id2)) out.push(id2) }) });
    return out }
  function woStem(x){ return String(x).replace(/(ами|ями|ов|ев|ей|ой|ом|ем|ам|ям|ах|ях|ы|и|а|я|у|ю|е|о)$/,'') }
  /* в названии есть то, чего в сказанном блюде нет («Чурчхела — с грецким орехом и фундуком» на «без фундука»), и не после «без» — не подходит */
  function woOk(id,wo){
    var f=FOODS[id]; if(!f||!wo||!wo.length) return true;
    return !norm(f.n).split(/[,—(]/).some(function(seg){ var neg=false;
      return seg.split(/[^a-zа-я0-9%]+/).filter(Boolean).some(function(w){ if(w==='без') neg=true;
        return !neg&&wo.some(function(s){ return s.length>=3&&w.indexOf(s)===0&&!(s==='сыр'&&typeof W_RAW!=='undefined'&&W_RAW.test(w)) }) }) });
  }
  /* «суп без мяса», «капучино без сахара», «хлеб без глютена»: продукт, в названии которого это есть, не подходит. Берём подходящий из найденных,
     потом то же блюдо по всей базе; нет ни одного — так и скажем, похожее молча не пишем (карта ситуаций 225) */
  function lacksFix(l,k){
    var ok=function(id){ var f=availableFood(id); return !!f&&LIVE.fits(k.rules,f.n) };
    if(l.st==='none'||(l.fid?ok(l.fid):!l.alts.length||l.alts.every(ok))) return;
    var asked=!l.fid, good=withVariants(l.alts).filter(ok), p=good.length?null:parseText(k.bare).lines[0];
    if(p) good=[p.fid].concat(p.alts||[]).filter(function(x,i,a){ return x&&a.indexOf(x)===i&&ok(x) });
    if(!good.length) good=lacksNamed(k,ok);
    l.asBefore=l.fav=l.tapFirst=l.generic=false; l.bls=0;
    if(!good.length){ l.fid=null; l.alts=[]; l.st='none'; l.km=true; l.name+=(k.words.length?' без '+k.words.join(' и '):'')+(k.nots.length?' не '+k.nots.join(' и '):''); return }
    if(asked&&good.length>1){ l.alts=good.slice(0,3); return }
    l.fid=good[0]; l.alts=good.slice(0,4); l.st='ok'; l.picked=good.length>1; l.g=gramsFor(l.fid,l.q,l.u);
  }
  /* «кукурузная каша без масла и соли» — та же кукурузная каша, что и без этих слов; есть в базе «каша … без сахара» — берётся она */
  function plainPlate(t){
    var R=LIVE.data().plate, m=R&&R.with_no&&actRx(R.said).test(t)?actRx(R.with_no).exec(t):null; if(!m) return t;
    var p=parseText(t.trim()).lines[0], ws=tokensOf(t.slice(0,m.index).replace(FILL,' ')).filter(function(w){ return !/^каш/.test(w)&&!/\d/.test(w)&&kindOf(w)!=='U'&&kindOf(w)!=='N' });
    var named=(p?[p.fid].concat(p.alts||[]):[]).some(function(id){ var f=id&&availableFood(id), n=f?nrm(f.n):'';
      return n.indexOf(' без '+m[1])>=0&&ws.every(function(w){ return n.split(/[^a-zа-я0-9%]+/).some(function(x){ return x&&sim(w,x)>=1.8 }) }) });
    return named?t:t.replace(m[0],' ').replace(/\s(?:с?варен)[а-я]+(?=\s+каш)/,' ');
  }
  /* «пшённая каша без масла», «овсяная без сахара» — постная: вышла молочная или сладкая, а такая же есть на воде — берём её (сценарий Ис22) */
  function leanFix(l,t){
    var R=LIVE.data().plate, rich=/на молоке|сладк|с сахаром/, f=FOODS[l.fid||(l.alts||[])[0]]; t=nrm(t);
    if(!R||!f||l.fav||l.asBefore||!rich.test(nrm(f.n))||!actRx(R.said).test(t)||!/\sбез\s(?:\S+\s)?(?:масла|сахара)(?=\s|$)/.test(' '+t)||/молок|молоч|сливк|\sна воде/.test(t)) return;
    var ws=tokensOf(t.slice(0,t.search(/(?:^|\s)без\s/)).replace(FILL,' ')).filter(function(w){ return !/^каш/.test(w)&&kindOf(w)==='F' }); if(!ws.length) return;
    var r=core(ws.join(' ')+' каша на воде').lines[0], g=r&&r.fid&&availableFood(r.fid);
    if(!g||rich.test(nrm(g.n))||!ws.every(function(w){ return nrm(g.n).split(/[^a-zа-я0-9%]+/).some(function(x){ return x&&sim(w,x)>=1.8 }) })) return;
    l.alts=[r.fid].concat((l.alts||[]).filter(function(x){ return x!==r.fid })).slice(0,4); l.fid=r.fid; l.st='ok'; l.picked=true; l.g=gramsFor(l.fid,l.q,l.u);
  }
  /* «каша с ягодами 200 г» — тарелка каши, а не 200 г сухих хлопьев из пачки: 226 ккал, а не 706 */
  function plateFix(l,t){
    var R=LIVE.data().plate; t=nrm(t);
    if(!R||l.fav||l.asBefore||l.tapFirst||l.ofp||!actRx(R.said).test(t)||actRx(R.skip).test(t)) return;
    var ok=function(id){ var f=availableFood(id); return !!f&&!actRx(R.not).test(nrm(f.n)) }, all=[l.fid].concat(l.alts||[]).filter(function(x,i,a){ return x&&a.indexOf(x)===i });
    if(!all.length||(l.fid?ok(l.fid):all.every(ok))) return;
    var good=all.filter(ok); if(!good.length) good=lacksNamed({bare:t,rules:[],any:true},ok); if(!good.length){ var r=parseText(R.general).lines[0]; good=r?[r.fid].concat(r.alts||[]).filter(function(x){ return x&&ok(x) }):[]; l.fid=null }
    l.alts=good.slice(0,3); l.bls=0; if(!good.length){ l.fid=null; l.st='none'; return }
    if(l.fid||good.length===1){ l.fid=good[0]; l.st='ok'; l.picked=good.length>1; l.g=gramsFor(l.fid,l.q,l.u) } else l.st='pick';
  }
  /* готовые продукты базы с названными словами («хлеб», «плов»), которые подходят: сначала названные ровно так, потом короче */
  function lacksNamed(k,ok){
    var ws=tokensOf(k.bare.replace(FILL,' ')).filter(function(w){ return kindOf(w)==='F' }), out=[], seen={}; if(!ws.length) return out;
    function add(n,id){ var nw=norm(n).split(/[^a-zа-я0-9%]+/).filter(Boolean);
      if(!nw.length||seen[n]||/(?:^|[^а-я])(?:сух(?:ой|ая|ое|ие)|сыр(?:ой|ая|ое|ые)|замороженн|неприготовл|полуфабрикат|смесь)/.test(norm(n).replace(/сухие, без глютена, приготовл/,''))||!LIVE.fits(k.rules,n)||!ws.some(function(w){ return nw.slice(0,k.any?3:1).some(function(x){ return sim(w,x)>=1.8 }) })||!ws.every(function(w){ return nw.some(function(x){ return sim(w,x)>=1.8 }) })) return;
      seen[n]=1; out.push({id:id,exact:tokensOf(n.split(/[,(—]/)[0].replace(/ без .*$/,'')).length===ws.length?0:1,len:n.length}) }
    Object.keys(FOODS).forEach(function(id){ var f=FOODS[id]; if(f&&f.n&&MealSources.available(DB,f)) add(f.n,id) });
    if(typeof BLS!=='undefined'&&BLS&&BLS.f) BLS.f.forEach(function(r){ if(MealSources.codeEnabled(DB,r[0])) add(r[1],'bls:'+r[0]) });
    return out.sort(function(a,b){ return a.exact-b.exact||a.len-b.len }).map(function(x){ return x.id }).filter(ok).slice(0,4);
  }
  /* блюдо есть в базе — оно в приоритете (решение Астамура 22.11.2026): «праздничный плов с говядиной, нутом и изюмом» — сразу
     «Праздничный плов с говяжьей лопаткой, нутом и изюмом», а не вопрос «какой?». Только когда все слова есть в названии (dishOk) */
  function dishFirst(l,txt){
    if(!SP||l.st!=='pick'||l.noAuto||!(l.alts||[]).length) return;
    var t=' '+String(txt).replace(MK,' ')+' ', m=t.match(/\s(с|со|в|во|под|на|из)\s/); if(!m) return;
    var A=tokensOf(t.slice(0,m.index)), B=tokensOf(t.slice(m.index+m[0].length)); if(!A.length||!B.length) return;
    var id=withVariants(l.alts.slice(0,3)).filter(function(x){ return dishOk(x,A,B,false) })[0]; if(!id) return;
    l.fid=id; l.alts=[id].concat(l.alts.filter(function(x){ return x!==id })); l.st='ok'; l.bls=0; l.dish=true; l.g=gramsFor(id,l.q,l.u);
  }
  /* «абхазская мамалыга без соли и масла», «фундук обжаренный без масла и соли»: сказанное «без масла», «без соли» есть в названии
     ровно у одного из предложенных — оно, без вопроса «какой?». Только для блюда из двух и больше слов: «йогурт без сахара» — как раньше */
  function condFirst(l,txt){
    if(!SP||l.st!=='pick'||l.noAuto||!(l.alts||[]).length||typeof COND_W==='undefined') return;
    var T=tokensOf(String(txt).replace(MK,' ')), sp=negSplit(T), all=sp.neg, cn=all.filter(function(x){ return COND_W.test(x) });
    if(!cn.length||sp.pos.length<2) return;
    var hit=withVariants(l.alts.slice(0,4)).filter(function(x){ var f=FOODS[x]; if(!f||!woOk(x,all)) return false;
      var negW=[]; norm(f.n).split(/[,—(]/).forEach(function(seg){ var ng=false; seg.split(/[^a-zа-я0-9%]+/).filter(Boolean).forEach(function(w){ if(w==='без') ng=true; else if(ng) negW.push(w) }) });
      return cn.every(function(s){ return s.length>=3&&negW.some(function(w){ return w.indexOf(s)===0 }) })&&dishOk(x,T,[],false) });
    if(hit.length!==1) return;
    var id=hit[0]; l.fid=id; l.alts=[id].concat(l.alts.filter(function(x){ return x!==id })); l.st='ok'; l.bls=0; l.dish=true; l.g=gramsFor(id,l.q,l.u);
  }
  /* «котлеты в сливочном соусе», «рыба под маринадом» — то же, что «А с Б»: блюдо и то, в чём оно (решение Астамура 18.11.2026 00:55) */
  var SEPW=/\s(?:с|со)\s|\s(?:в|под)\s(?=(?:[а-я-]+\s+){0,2}(?:соус|сметан|подлив|кляр|маринад|сливк|сироп|глазур))/;
  /* «чай с мёдом 1 чашка», «вода с лимоном 1 стакан», «яйцо с солью 2 шт», «хлеб с маслом 2 куска»: чашками лимон, а штуками соль не меряют, такая мера в конце —
     о самом блюде, как «чашка чая с мёдом». «Печенье с молоком 1 стакан», «чай с лимоном 1 долька», «чай с сахаром 2 кусочка» — о том, что после «с» (24.12.2026) */
  var NOCUP=/^(?:лимон|лайм|имбир|кориц|мят[аоыу]|ванил|сироп|сахар|мед|мёд|варень|джем|сгущ|сол[ьи]|уксус|перц|перец|масл|горчиц|хрен|майонез|кетчуп|аджик|зелень|укроп|петрушк|чеснок)/,
      NOPIECE=/^(?:сметан|майонез|кетчуп|горчиц|хрен|аджик|соус|масл|мед|мёд|варень|джем|сгущ|сахар|сол[ьи]|зелень|укроп|петрушк|икр)/;
  function wholeMeasure(head,add){
    var m=/\s((?:\d+(?:,\d+)?\s+)?(стакан|чашк|кружк|бокал|шт|кус|ломт)[а-я]*)$/.exec(add), h=tokensOf(head), w=m?tokensOf(add.slice(0,m.index)):[]; if(!w.length||/\d/.test(head)) return null;
    if(m[2]==='шт'&&h.some(function(x){ return BREADHEAD.test(x) })) return m;
    var slice=/^(?:кус|ломт)/.test(m[2]), cup=!slice&&m[2]!=='шт', drink=function(t){ var l=parseText(t).lines[0]; return !!l&&isDrink(l.fid||l.alts[0]) };
    if(slice&&!h.some(function(x){ return /^(?:хлеб|батон|багет|лаваш|лепешк|булк|булоч)/.test(x) })) return null;
    if(w.some(function(x){ return (cup?NOCUP:NOPIECE).test(x) })) return m;
    return cup&&drink(head)&&(/^сливк/.test(w[0])||!drink(add.slice(0,m.index)))?m:null;   // «чай с печеньем 1 чашка» — чашка чая, «водка с соком 1 стакан» — как раньше
  }
  function splitComposite(c,cps){
    if(c.corr||c.dup||c.range||c.minus||c.mealOnly||c.soft||c.size) return null;
    var txt=String(c.textAdd&&c.textAt===c.text?c.textAdd:c.text).trim(); if(!SEPW.test(' '+txt+' ')||/^\s*(с|со|в|под)\s/.test(txt)) return null;   // мера добавки после «с» — из prepChunk
    if(SP.pin&&SP.pin(tokensOf(txt),txt,'',false,false)) return null;   // «грудка с кожей», «грудки с копчёной» — одно название
    /* «опята жареные с луком 3 ст. л.» — лук, морковь, чеснок жарят вместе с главным: ложки в конце — мера всего блюда, а не лука.
       Ложка готового блюда — 15 г (tablespoon.general); главного две трети веса, лука или моркови треть — оценка (17.12.2026, обед с вальдшнепом) */
    var spm=txt.match(/^(.*\S)\s+(?:с|со)\s+((?:жарен\S*\s+|тушен\S*\s+)?(?:лук|морков|чеснок)\S*(?:\s+(?:и|с|со)\s+(?:лук|морков|чеснок)\S*)?)\s+(\d+(?:,\d+)?)\s*(?:ст\.?\s*л\.?|столов\S*\s+ложк\S*|ложк\S*)$/);
    if(spm&&!/\d/.test(spm[1])&&tokensOf(spm[1]).length){ var spg=15*parseFloat(spm[3].replace(',','.')), spa=Math.round(spg/3); txt=spm[1]+' '+(Math.round(spg)-spa)+' г с '+spm[2]+' '+spa+' г' }   // главного две трети, лука треть
    if(/[а-я]\s\d{2,4}$/.test(txt)&&!/\d/.test(txt.replace(/\s\d{2,4}$/,''))&&+/\d+$/.exec(txt)[0]>=50) txt+=' г';   // «рис с курицей 250» — столько весит всё блюдо, а не каждая часть
    var W=tokensOf(txt); if(W.length<2) return null;
    var key=compKey(txt), cp={key:key,src:txt,name:cap(txt.split(' ').filter(function(w){ var k=kindOf(w); return k!=='N'&&k!=='U' }).join(' ')),lines:[]};
    function part(t,extra){ var o=prepChunk(t); o.comp=cp; if(c.approx) o.approx=true; if(extra){ Object.keys(extra).forEach(function(k){ o[k]=extra[k] }) } return o }
    var lead=txt.match(/^(\d+(?:,\d+)?)\s*(?:г|гр|грам+[а-я]*|мл)\s/), trail=txt.match(/\s(\d+(?:,\d+)?)\s*(?:г|гр|грам+[а-я]*|мл)$/),
        cnt=!lead&&txt.match(/^(\d+(?:,\d+)?)\s+(?:порци[а-я]*\s+|тарелк[а-я]*\s+|штук[а-я]*\s+)?(?=[а-я])/), num=function(x){ return parseFloat(String(x).replace(',','.')) };
    if(cnt&&unitOf(norm(txt.split(' ')[1]||''))&&!/^(порци|тарелк|штук)/.test(txt.split(' ')[1])) cnt=null;
    var ps=(' '+txt+' ').split(new RegExp(SEPW.source,'g')).map(function(x){ return x.trim() }), whole=!lead&&!cnt&&ps.length>1&&wholeMeasure(ps[0],ps[ps.length-1]), wn=whole&&/^\d/.test(whole[1])?num(whole[1]):0,
        hn=/\s(\d+(?:,\d+)?)\s*(?:шт|штук[а-я]*)$/.exec(ps[0]), addG=ps.length>1&&!!trail&&num(trail[1])<50&&topped(txt);   // «сосиски 2 шт с горчицей 10 г», «чай с сахаром 10 г»: 10 г — вес добавки, а не всего блюда
    /* 1. человек уже записывал это блюдо по частям — так же, без вопроса */
    var meal0=null; try{ meal0=parseText(txt).meal||null }catch(e){}
    cp.n=cnt?num(cnt[1]):wn||(hn?num(hn[1]):1);
    var mo=memOf(key), mem=mo&&mo.parts;
    if(mem&&FRESH!==key&&(addG||wn&&mem[0]&&mem[0].u!==unitOf(norm(whole[1].split(' ')[1])))) mem=null;   // запомнена порция, а сейчас названы штуки или вес добавки: считаем заново
    if(mem&&mem.length&&mem.every(function(x){ return FOODS[x.fid] })){
      /* запомнено для двух котлет, сказано про три — в полтора раза больше */
      var sum=mem.reduce(function(t,x){ return t+(x.g||0) },0), k=FRESH===key?1:trail&&sum?num(trail[1])/sum:cp.n/(mo.n||1);
      cp.ok=true; cp.fresh=FRESH===key; cps.push(cp);
      return mem.map(function(x,i){
        var q=x.q, u=x.u; if(FRESH!==key&&lead&&i===0){ q=num(lead[1]); u='г' } else if(k!==1){ q=Math.max(1,Math.round(x.g*k)); u='г' }
        else if(FRESH!==key){   // «гречка с двумя котлетами», позже «гречка с котлетой» — одна, а «гречка с котлетами» — снова как обычно
          var ns=0; ps.some(function(t,j){ return !/\d/.test(t)&&headOk(x.fid,tokensOf(t))&&!!(ns=numSaid(tokensOf(t).join(' '),x.fid,u,SAIDAS,j>0)) });
          var us=ns===2&&q===1&&habit(x.fid); if(ns===1) q=1; else if(us&&us.u===u) q=us.q }
        return part(String(FOODS[x.fid].n).split(/[,(—]/)[0].toLowerCase(),{memPart:{fid:x.fid,q:q,u:u},mealFix:meal0}) });
    }
    /* 2. блюдо из словаря: части и граммы заданы */
    var dc=SP.composite(txt);
    if(dc){ cps.push(cp); cp.name=dc.name; cp.named=true; return dc.parts.map(function(x){ return part(x.w+' '+x.g+' г',{approx:true,mealFix:meal0}) }) }
    /* 3. общее правило */
    if(ps.length<2||ps.length>4||ps.some(function(x){ return !tokensOf(x).length })) return null;
    var pasta=(window.HappyMealSpeechData||{}).pasta_dish_head;
    var pastaWord=tokensOf(ps[0]).join(' ');
    var pastaDish=pasta&&actRx(pasta.said).test(pastaWord)&&/\sсо?\s/.test(txt);
    if(pastaDish){
      txt=txt.replace(ps[0],ps[0].replace(pastaWord,pasta.search));
      ps[0]=ps[0].replace(pastaWord,pasta.search);
    }
    var head=tokensOf(ps[0]), h0=head[head.length-1]||'';
    /* «суп с лапшой» — вид супа, не делится; «борщ со сметаной», «блины с мёдом» — блюдо и добавка к нему, делится */
    var kh=head.filter(function(w){ return KINDHEAD.test(w) })[0];
    if(kh&&!(TOPHEAD.test(kh)&&ps.slice(1).every(function(x){ return tokensOf(x).some(function(w){ return TOPPING.test(w) }) }))) return null;
    /* «… без фундука» — того, чего нет, в названии не ищем, а блюдо, где оно есть, не подходит */
    var tw=c.wo?c.textWo:txt, r0=parseText(tw).lines[0], ids=r0?[r0.fid].concat((r0.alts||[]).slice(0,6)):[];
    /* целиком поиск блюдо не нашёл («тухум-барак с начинкой из яйца с молоком», «лодочка с маслом без яйца») — ищем и по названию до «с» */
    var rh=parseText(ps[0]).lines; if(rh.length===1) ids=ids.concat([rh[0].fid]).concat((rh[0].alts||[]).slice(0,6));
    ids=withVariants(ids).filter(function(x,i,a){ return x&&FOODS[x]&&a.indexOf(x)===i&&(!c.wo||woOk(x,c.wo)) });
    var bread=head.some(function(w){ return BREADHEAD.test(w) }), toast=bread&&!head.some(function(w){ return /^(бутерброд|сэндвич|сендвич)/.test(w) });
    var tailW=tokensOf(tw).filter(function(w){ return head.indexOf(w)<0 }), dsh=toast?null:ids.filter(function(id){ return dishOk(id,head,tailW,!!kh) })[0];   // «тост с сыром» — тост и сыр, а не «тост со спаржей и ветчиной»
    if(dsh&&!(addG&&(cnt||hn||BIGHEAD.test(h0)))){ c.dishId=dsh; return null } cp.own=!!dsh;   // «2 сосиски с горчицей 10 г»: две сосиски и 10 г горчицы, а не 10 г «Сосисок с горчицей»
    if(/^кофе$/.test(h0)&&ps.slice(1).every(function(x){ return /^(?:молок|сливк)/.test(x) })) ps[0]=ps[0].replace(/кофе$/,'кофе чёрный');   // «кофе со сливками 20 мл» — сливки в чёрный кофе, а не в кофе с молоком
    if(whole){ ps[ps.length-1]=ps[ps.length-1].slice(0,whole.index).trim(); if(bread) cnt=wn?whole:null; else ps[0]+=' '+whole[1] }
    if(bread) ps[0]=toast?(cnt?String(Math.round(25*num(cnt[1]))):'25')+' г тост':(cnt?String(Math.round(50*num(cnt[1]))):'50')+' г хлеб';   // бутерброд — 50 г хлеба и то, что на нём; тост — поджаренный ломтик 25 г
    if(SP.partAs) ps=ps.map(function(x,i){ return i?addG?SP.prepare(SP.partAs(x)).trim():SP.partAs(x):x });   // «сахаром 10 г» — обычный сахар, а не ванильный
    /* «борщ со сметаной тарелка» — тарелка борща, а не тарелка сметаны: мера блюда без граммов — к самому блюду, добавка — своей обычной мерой (22.11.2026) */
    var dm=ps[ps.length-1].match(/\s((?:\d+(?:,\d+)?\s+)?(?:тарелк|порци|миск|пиал|половник)[а-я]*)$/);
    if(dm&&!bread&&!/\d/.test(ps[0])&&tokensOf(ps[ps.length-1].slice(0,dm.index)).length){ ps[0]+=' '+dm[1]; ps[ps.length-1]=ps[ps.length-1].slice(0,dm.index).trim() }
    var okp=ps.every(function(x,i){ if(bread&&i===0) return true; var tk=tokensOf(x), rp=parseText(x).lines[0], id=rp&&(rp.fid||rp.alts[0]); return !!id&&rp.st!=='none'&&(rp.st==='ok'||related(id,tk)) });
    if(!okp) return null;
    /* вес в конце без веса в начале — это вес всего блюда */
    /* «240 г макароны рожки с курицей» — вес в начале может быть весом первой части («200 г гречки с маслом») или всего блюда: бот предлагает части
       и вторую кнопку «240 г на всё блюдо» (22.11.2026) */
    if(lead&&!trail&&!bread&&num(lead[1])>=50&&ps.slice(1).every(function(x){ return !/\d/.test(x) })) cp.alt={g:num(lead[1]),text:txt.replace(/^\d+(?:,\d+)?\s*(?:г|гр|грам+[а-я]*|мл)\s+/,'').trim()+' '+lead[1]+' г'};
    /* «томатная паста с солью 30 г»: меньше 50 г — обычно вес добавки («творог с мёдом 20 г»), но 30 граммов соли не едят, это вес всего (23.12.2026) */
    var salted=trail&&num(trail[1])>=10&&/^сол(?:ь|и|ью)\s\d/.test(norm(ps[ps.length-1]));
    if(trail&&!lead&&!bread&&(num(trail[1])>=50||salted)&&!/\d/.test(ps[0])){ cp.total=num(trail[1]); ps[ps.length-1]=ps[ps.length-1].replace(/\s*\d+(?:,\d+)?\s*(?:г|гр|грам+[а-я]*|мл)$/,'').trim(); if(!tokensOf(ps[ps.length-1]).length) return null }
    /* «тарелка риса с грибами» — на тарелке всё вместе, а не тарелка риса и ещё грибы сверху (карта ситуаций, 200) */
    var plate=/^(?:(\d+(?:,\d+)?)\s+)?((?:тарелк|миск|пиал)[а-я]*)\s+(?=[а-я])/.exec(ps[0]);
    if(plate&&!cp.total&&!bread&&!toppings(txt)&&ps.slice(1).every(function(x){ return !/\d/.test(x) })){
      var pr=parseText(ps[0]).lines[0], pid=pr&&(pr.fid||pr.alts[0]), pg=pid?SP.weight(FOODS[pid],unitOf(norm(plate[2])))*(plate[1]?num(plate[1]):1):0;
      if(pg>0){ cp.total=pg; ps[0]=ps[0].slice(plate[0].length) }
    }
    cp.bread=bread; cps.push(cp);
    var inS=/\s(?:в|под)\s/.test(' '+txt+' ')&&!/\s(?:с|со)\s/.test(' '+ps[0]+' ');
    return ps.map(function(x,i){ return part(x,i===0?{each:c.each||undefined,dishId:pastaDish?pinFid(pasta.part):null,fac:c.fac,vague:c.vague,approx:c.approx||(bread?true:undefined),cookDish:inS||undefined}:null) });
  }

  /* ── запись в дневник: то же, что «Сохранить» в шторке «Подобрано» ── */
  /* строка масла для жарки (x.of — id продукта) идёт за своим продуктом: перенос в другой приём, время, день; вес продукта поменяли — масло
     пересчитывается по той же доле (x.ofr г на 100 г); продукт удалили — масло тоже, «Вернуть» возвращает оба */
  var OILP={};
  function oilFollow(){
    var at={}, oils=[];
    Object.keys(DB.days||{}).forEach(function(d){ ((DB.days[d]||{}).items||[]).forEach(function(x){ if(x.of) oils.push({x:x,d:d}); else at[x.id]={x:x,d:d} }) });
    oils.forEach(function(o){ var x=o.x, pa=at[x.of];
      if(!pa){ var e=day(o.d); e.items=e.items.filter(function(y){ return y!==x }); OILP[x.of]=x; return }
      if(pa.d!==o.d){ var e0=day(o.d), e1=day(pa.d); e0.items=e0.items.filter(function(y){ return y!==x }); e1.items.splice(e1.items.indexOf(pa.x)+1,0,x) }
      var px=pa.x; x.sec=px.sec; x.t=px.t||null; if(px.tm) x.tm=px.tm; else delete x.tm;
      if(x.ofr>0&&px.g>0){ var g=Math.max(1,Math.round(px.g*x.ofr/100)); if(g!==x.g){ x.q=g; x.u='г'; x.g=g } } });
    Object.keys(OILP).forEach(function(id){ var pa=at[id], x=OILP[id]; if(!pa) return; delete OILP[id];
      var e=day(pa.d); if(e.items.indexOf(x)<0){ var i=e.items.indexOf(pa.x); e.items.splice(i+1,0,x) } });
  }
  function saveB(){ if(PROBING) return; try{ oilFollow() }catch(e){} save() }
  /* вопросы о масле для жарки: «почему 4 г масла», «сколько масла впитывают грибы», «а на 200 г», «как убрать масло», «жарил без масла»
     (Астамур 08.12.2026, «Да, делай»). Слова и ответы — словарь fried_oil.ask, числа — fried_oil.groups */
  function oilGroupOf(F,n){ return F.groups.filter(function(y){ return new RegExp(y.food).test(n) })[0]||null }
  function oilCtx(S){
    function alive(a){ return day(a.date).items.indexOf(a.item)>=0 }
    for(var i=S.commits.length-1;i>=0;i--){ var c=S.commits[i]; if(c.undone) continue;
      for(var j=c.add.length-1;j>=0;j--){ var a=c.add[j]; if(!alive(a)) continue;
        if(a.item.of){ var pa=day(a.date).items.filter(function(y){ return y.id===a.item.of })[0]; if(pa) return {oil:a.item,parent:pa,date:a.date} }
        if(a.line&&a.line.fryFrom) return {swap:a,date:a.date} } }
    var it=day(cd()).items; for(var k=it.length-1;k>=0;k--){ var x=it[k]; if(!x.of) continue; var p0=it.filter(function(y){ return y.id===x.of })[0]; if(p0) return {oil:x,parent:p0,date:cd()} }
    return null;
  }
  function oilShort(x){ var f=FOODS[x.fid]; return f?String(f.n).split(',')[0].trim():'продукт' }
  function oilWord(F,x){ var R=new RegExp('^'+F.fry.replace('(^|[^а-я])','')), w=tokensOf(nrm(x.said||'')).filter(function(z){ return R.test(z) })[0]; return w||'жареный' }
  function oilOff(S,ctx,F){
    var A=F.ask, date=ctx.date, e=day(date);
    if(ctx.oil){ var oil=ctx.oil, at=e.items.indexOf(oil); if(at<0) return p(esc(A.answer_none)); if(writeGuard()) return p('Чтобы менять записи, войди в аккаунт.');
      e.items.splice(at,1); touch();
      var c=hisCommit(S,date,[],{msg:A.answer_undone,del:[{date:date,item:oil}],revert:function(){ var d=day(date); if(d.items.indexOf(oil)<0){ var i=d.items.indexOf(ctx.parent); d.items.splice(i<0?d.items.length:i+1,0,oil) } }});
      return p(esc(actT(A.answer_removed,{g:fmt(oil.g),parent:oilShort(ctx.parent)})))+chips([['undo:'+c.id,actData().undo_button||'Отменить']]) }
    var a=ctx.swap, x=a.item, was=x.fid, to=a.line.fryFrom; if(!FOODS[to]) return null; if(writeGuard()) return p('Чтобы менять записи, войди в аккаунт.');
    newFood(x,to); x.g=gramsFor(to,x.q,x.u)||x.g; a.line.fryFrom=null; touch();
    var c2=hisCommit(S,date,[],{msg:actT(A.answer_undone_swap,{name:FOODS[was].n}),revert:function(){ newFood(x,was); x.g=gramsFor(was,x.q,x.u)||x.g; a.line.fryFrom=to }});
    return p(esc(actT(A.answer_swapped,{name:FOODS[to].n})))+chips([['undo:'+c2.id,actData().undo_button||'Отменить']]);
  }
  function oilAsk(S,raw){
    var F=window.HappyMealSpeechData&&window.HappyMealSpeechData.fried_oil, A=F&&F.ask; if(!A) return null;
    function rx(r){ return new RegExp(r) }
    var t=' '+nrm(raw).replace(/[?!.…,;:]+/g,' ').replace(/\s+/g,' ').trim()+' ';
    function grams(w,rate){ return Math.max(1,Math.round(w*rate/100)) }
    /* «а на 200 г?» сразу после ответа о масле */
    var q=S.oilQ; S.oilQ=null;
    if(q&&q.turn===(S.turn||0)-1){ var fm=rx(A.follow).exec(t.trim()); if(fm) return p(esc(actT(A.answer_weight,{w:fm[3],g:grams(+fm[3],q.rate)}))) }
    if(!/масл|жир|сухой сковород/.test(t)) return null;
    /* «жарил без масла» сразу после записи — убрать масло или поменять «в масле» на «без масла» */
    if(rx(A.no_oil).test(t)){
      var rest=t.replace(rx(A.no_oil),' ').trim().split(/\s+/).filter(function(w){ return w&&!rx(A.no_oil_filler).test(w) });
      if(rest.length) return null;
      var c0=oilCtx(S); if(!c0) return null;
      return oilOff(S,c0,F) }
    var ctx;
    if(rx(A.remove_q).test(t)){
      ctx=oilCtx(S); if(!ctx) return p(esc(A.answer_none));
      S.acts=S.acts||[]; S.acts.push(function(){ return oilOff(S,ctx,F) }); var i1=S.acts.length-1;
      if(ctx.swap) return p(esc(actT(A.answer_why_swap,{word:oilWord(F,ctx.swap.item),name:FOODS[ctx.swap.item.fid].n})))+chips([['act:hisrun:'+i1,A.button_swap]]);
      return p(esc(actT(A.answer_remove_q,{parent:oilShort(ctx.parent),g:fmt(ctx.oil.g)})))+chips([['act:hisrun:'+i1,A.button_remove]]) }
    var GG=F.groups.filter(function(y){ return y.said&&rx('(^|\\s)('+y.said+')').test(t) })[0]||(rx('(^|\\s)('+F.other.said+')').test(t)?F.other:null);
    var hm=rx(A.how_much).test(t)||!!(A.how_much_on&&GG&&rx(A.how_much_on).test(t));
    if(rx(A.why).test(t)&&!hm){
      ctx=oilCtx(S); if(!ctx) return p(esc(A.answer_why_none));
      S.acts=S.acts||[]; S.acts.push(function(){ return oilOff(S,ctx,F) }); var i2=S.acts.length-1;
      if(ctx.swap) return p(esc(actT(A.answer_why_swap,{word:oilWord(F,ctx.swap.item),name:FOODS[ctx.swap.item.fid].n})))+chips([['act:hisrun:'+i2,A.button_swap]]);
      var pa=ctx.parent, gr=oilGroupOf(F,norm(FOODS[pa.fid]?FOODS[pa.fid].n:'')), rate=ctx.oil.ofr||(gr?gr.g:F.rate);
      S.oilQ={turn:S.turn||0,rate:rate};
      return p(esc(actT(A.answer_why,{short:oilShort(pa),word:oilWord(F,pa),who:(gr||F.other).who,rate:rate,pg:fmt(pa.g),g:fmt(ctx.oil.g)})))+chips([['act:hisrun:'+i2,A.button_remove]]) }
    if(hm){
      var G=GG;
      var wm=/(\d+)\s*(?:г|гр|грамм\S*)(?=\s)/.exec(t);
      if(!G) return p(esc(A.answer_all))+p(esc(A.answer_sources));
      var r=G===F.other?F.rate:G.g; S.oilQ={turn:S.turn||0,rate:r};
      return p(esc(actT(A.answer_group,{who:G.who,range:G.range,rate:r})+(G.extra||'')+(wm?' '+actT(A.answer_weight,{w:wm[1],g:grams(+wm[1],r)}):'')))+p(esc(A.answer_sources)) }
    return null;
  }
  /* пилюля «+ Масло · N г» в открытой записи (Астамур 08.12.2026, «да» на вид): та же строка масла, что ставит бот, той же долей */
  function oilData(x){
    var F=window.HappyMealSpeechData&&window.HappyMealSpeechData.fried_oil, f=x&&!x.of&&FOODS[x.fid]; if(!F||!f||!(x.g>0)) return null;
    var n=norm(f.n); if(!new RegExp(F.food).test(n)||F.dry&&new RegExp(F.dry).test(n)) return null;
    var gr=F.groups.filter(function(y){ return new RegExp(y.food).test(n) })[0], r=gr?gr.g:F.rate;
    return {F:F,rate:r,g:Math.max(1,Math.round(x.g*r/100))};
  }
  function oilInfo(x,iso){ var o=oilData(x); if(!o) return null; var e=DB.days&&DB.days[iso||curDate], had=(e&&e.items||[]).filter(function(y){ return y.of===x.id })[0];
    return {g:had?had.g:o.g,on:!!had} }
  function oilToggle(iso,x){
    var o=oilData(x); if(!o) return null; var e=day(iso), had=e.items.filter(function(y){ return y.of===x.id });
    if(had.length){ e.items=e.items.filter(function(y){ return had.indexOf(y)<0 }); return {on:false,items:had} }
    var oid=pinFid(o.F.oil); if(!oid||!FOODS[oid]) return null;
    var y={id:'i'+MealData.id(),sec:x.sec,fid:oid,q:o.g,u:'г',g:o.g,t:x.t||null,said:o.F.oil_said,of:x.id,ofr:o.rate}; if(x.tm) y.tm=x.tm;
    e.items.splice(e.items.indexOf(x)+1,0,y); return {on:true,items:[y]};
  }
  /* «жареный» без слов «без масла» — жарили на масле (решение Астамура 08.12.2026, смешанный вариант): есть в базе «обжаренный в масле» —
     берём его; нет — продукт «без масла» и масло отдельной строкой, вес — по группе продукта. Слова и числа — словарь fried_oil */
  function fryOil(entries){
    var F=window.HappyMealSpeechData&&window.HappyMealSpeechData.fried_oil; if(!F) return entries;
    function rx(s){ return new RegExp(s) }
    if(entries.some(function(en){ var f=en.line&&FOODS[en.line.fid]; return f&&rx(F.has_oil).test(norm(f.n)) })) return entries;   // масло сказано отдельно
    var out=[];
    entries.forEach(function(en){
      out.push(en); var l=en.line; if(en.tap||!en.fry||!l||!FOODS[l.fid]||!(l.g>0)) return;
      var n=norm(FOODS[l.fid].n), said=nrm(en.fry), how=nrm(l.raw||'');
      if(!rx(F.food).test(n)||!rx(F.fry).test(how)||rx(F.no_oil).test(said)||F.dry&&rx(F.dry).test(n)) return;
      var sw=F.swap.filter(function(x){ return rx(x.food).test(n) })[0], id=sw&&pinFid(sw.to);
      if(id&&FOODS[id]&&(typeof MealSources==='undefined'||MealSources.available(DB,FOODS[id]))){ en.line=Object.assign({},l,{fid:id,name:FOODS[id].n,alts:[id].concat(l.alts||[]),fryFrom:l.fid}); return }
      var oid=pinFid(F.oil); if(!oid||!FOODS[oid]) return;
      var gr=F.groups.filter(function(x){ return rx(x.food).test(n) })[0], g=Math.max(1,Math.round(l.g*(gr?gr.g:F.rate)/100));
      out.push(Object.assign({},en,{fry:'',oilOf:en,oilRate:gr?gr.g:F.rate,line:{id:'l'+(++SEQ),raw:F.oil_said,q:g,u:'г',g:g,fid:oid,alts:[oid],st:'ok',name:FOODS[oid].n,explicit:true}}));
    });
    return out;
  }
  /* «макароны с сыром» — «макароны с сыром 250 грамм, из них 40 сыра», «творог 150» — «творог 150 с мёдом»: через минуту та же еда, только точнее.
     Прежняя запись заменяется, второй порции не появляется (карта ситуаций, 177 и 207). «Ещё», «снова», другой приём, прошло пять минут — это уже новая еда */
  function restated(S,c){
    var o=S.commits[S.commits.length-1], again=((window.HappyMealSpeechData||{}).live_speech||{}).again;
    if(!SP||!again||!o||o.undone||!o.at||c.at-o.at>(LIVE?LIVE.soon:120000)||c.turn-(o.turn||0)>2||c.turn===o.turn||actRx(again).test(nrm(S.said||''))||/(?:^|\s)(?:минус|плюс|вычти|отними)(?=\s)/.test(nrm(S.said||''))) return null;
    if(c.add.concat(o.add).some(function(a){ return a.line.inbox||a.en.tap||a.item.of })) return null;
    /* «рис с курицей» — «рис с курицей 300 грамм»: блюдо по частям, теперь назван вес */
    var dish=function(x){ var cp=x.add.length>1&&x.add[0].line.comp; return cp&&x.add.every(function(a){ return a.line.comp===cp&&a.date===x.add[0].date&&a.item.sec===x.add[0].item.sec })?cp:null }, was0=dish(o), now0=dish(c);
    if(was0&&now0&&was0.key===now0.key&&!was0.total&&now0.total&&o.add[0].date===c.add[0].date&&o.add[0].item.sec===c.add[0].item.sec&&o.add.every(function(a){ return day(a.date).items.indexOf(a.item)>=0 })){ c.exact=true; return o }
    var was=o.add.filter(function(a){ return day(a.date).items.indexOf(a.item)>=0 }), free=c.add.slice(), better=false, part=/^(.*?\S)[\s,;]+(?:(?:и|а|да) )?ещ[её] (.*)$/.exec(nrm(S.said||'').trim());   // «яблоко и ещё банан» после банана — второй банан
    if(!was.length||was.length!==o.add.length) return null;
    var all=was.every(function(a){
      var i=free.findIndex(function(b){ return b.item.fid===a.item.fid&&b.date===a.date&&b.item.sec===a.item.sec }); if(i<0) return false;
      var b=free.splice(i,1)[0], same=b.item.q===a.item.q&&b.item.u===a.item.u;
      var name=nrm(b.line.raw||'').trim(); if(/^(?:(?:и|а|да) )?ещ[её] /.test(name)||part&&name&&part[1].indexOf(name)<0&&part[2].indexOf(name)>=0) return false;
      if(!same&&!(a.line.usual&&!b.line.usual)) return false;
      if(!same) better=true;
      return true });
    if(!all||!better&&!free.length) return null;
    c.exact=true; return o;
  }
  function commit(S,entries){
    if(!entries.length) return null;
    if(writeGuard()) return false;
    entries=fryOil(entries);
    var add=[], byDate={};
    entries.forEach(function(en){
      var l=en.line; if(l.each>0&&l.u!=='г') l.g=Math.round(l.q*l.each*10)/10;   // вес штуки назвал человек: выбор варианта и способа его не меняет
      if(String(l.fid).indexOf('bls:')===0&&FOODS[l.fid]&&FOODS[l.fid].tmp) blsUse(l.fid);
      if(en.tap&&en.tap.n){
        /* как нажатие «+» на счётчике: по одной записи на порцию, с меткой счётчика */
        for(var i=0;i<en.tap.n;i++){ var c0=en.tap.c, y={id:'i'+MealData.id(),sec:en.sec,fid:c0.fid,q:c0.q,u:c0.u,g:l.each>0?Math.round(l.g/en.tap.n*10)/10:en.tap.g,t:en.t||null,tap:c0.k}; if(en.tm&&en.t) y.tm=1;
          day(en.date).items.push(y); add.push({date:en.date,item:y,line:l,en:en,hide:i>0}) }
        return;
      }
      var x={id:'i'+MealData.id(),sec:en.sec,fid:l.fid,q:l.q,u:l.u,g:l.g,t:en.t||null,said:l.raw||''}; if(en.tm&&en.t) x.tm=1;
      twoOf(l);
      var nt=noteOf(l); if(nt) x.note=nt; if(l.approx) x.approx=1; if(l.said) x.how=1;   // how — способ приготовления (или «сырое») человек назвал сам
      if(en.oilOf&&en.oilOf._x){ x.of=en.oilOf._x.id; x.ofr=en.oilRate }   // масло для жарки идёт за своим продуктом (oilFollow)
      en._x=x; day(en.date).items.push(x); add.push({date:en.date,item:x,line:l,en:en});
    });
    var c={id:'c'+(++S.seq),add:add,undone:false,at:S.clock||Date.now(),turn:S.turn||0};
    S.nightPrompt=add.some(function(a){return a.en.nightDefault})?c.id:null;
    /* «перепиши» сохраняет замену и прежние строки одним действием. Отмена вернёт строки, которые были на месте до замены. */
    var old=S.rewrite||restated(S,c); S.rewrite=null;
    if(old&&!old.undone){
      var replaced=old.add.filter(function(a){ return day(a.date).items.indexOf(a.item)>=0 });
      if(replaced.length){
        replaced.forEach(function(a){ var e=day(a.date); e.items=e.items.filter(function(x){ return x!==a.item }) });
        c.del=replaced; c.replaced=old; c.msg='Отменил замену. Прежнюю запись вернул.'; old.undone=true;
      }
    }
    saveB();
    try{ if(typeof renderAll==='function') renderAll() }catch(e){}
    S.commits.push(c);
    /* Meal 33.21: запись прервала окно фастинга — «Фастинг прерван» с «Отменить запись» (meal-fast.js). У диктовки шортката —
       после сообщения «Диктовки с шортката» */
    if(typeof MealFast!=='undefined'){ var inbox=entries.some(function(en){ return en.line&&en.line.inbox });
      MealFast.recorded(add.map(function(a){ return {date:a.date,id:a.item.id} }),function(){ fastUndo(S,c) },{later:inbox?2400:0}) }
    return c;
  }
  /* «Отменить запись» в сообщении «Фастинг прерван»: та же отмена, что у кнопки в ответе бота */
  function fastUndo(S,c){
    if(!undo(S,c)) return;
    c.add.forEach(function(a){ var id=a.en.phraseId, ph=id&&S.phrases&&S.phrases[id]; if(!ph||ph.cancelled) return;
      var live=S.commits.some(function(x){ return !x.undone&&x.add.some(function(b){ return b.en.phraseId===id&&day(b.date).items.some(function(y){ return y.id===b.item.id }) }) })||S.pend.some(function(q){ return q.phraseId===id });
      if(!live) ph.cancelled=true });
    var chat=CH.meal; if(chat&&chat.bot===S) chat.msgs.push({id:'b'+(++chat.seq),who:'bot',kind:'reply',html:p(c.msg||'Отменил. Этих записей в дневнике больше нет.')});
    try{ if(typeof chatOpen==='function'&&chatOpen()&&D===CH.meal) renderChat({keepScroll:true}) }catch(e){}
  }
  function undo(S,c){
    if(!c||c.undone) return false;
    if(writeGuard()) return false;
    S.redo=null;
    if(c.revert){ c.revert(); c.undone=true; saveB(); try{ if(typeof renderAll==='function') renderAll() }catch(e){} return true }   // перенос на другой день
    c.add.forEach(function(a){ var e=day(a.date); e.items=e.items.filter(function(x){ return x.id!==a.item.id }) });
    (c.del||[]).forEach(function(a){ var items=day(a.date).items; if(!items.some(function(x){ return x.id===a.item.id })) items.push(a.item) });
    if(c.replaced) c.replaced.undone=false;
    c.undone=true; S.redo=c.add.length?{c:c,n:S.commits.length}:null; saveB();
    try{ if(typeof renderAll==='function') renderAll() }catch(e){}
    return true;
  }
  /* «жареная картошка», «отмени», «картошка» — снова обычная: вид по привычке бывает только у того, что в дневнике осталось.
     Продукт BLS попадает в библиотеку человека с первой записью. Запись отменили, удалили или заменили, и больше он нигде не нужен —
     уходит и он; вернули запись — возвращается (23.12.2026) */
  function forgetGone(S){
    if(typeof bindTmp!=='function'||typeof blsUse!=='function') return;
    var gone={}, seen=S.seen||(S.seen={}), codes;   // seen — продукты BLS, которые в этом разговоре были в записях
    S.commits.forEach(function(c){ c.add.concat(c.del||[]).forEach(function(a){
      var id=a.item.fid;
      if(/^bls:/.test(id)&&!(DB.bls||{})[id.slice(4)]&&day(a.date).items.indexOf(a.item)>=0) blsUse(id);
      [id,a.line&&a.line.fid].forEach(function(x){ if(/^bls:/.test(x||'')) seen[x]=1 });
    }) });
    Object.keys(seen).forEach(function(id){ if((DB.bls||{})[id.slice(4)]) gone[id]=1 });
    if(!Object.keys(gone).length) return;
    function used(id){ delete gone[id] }
    Object.keys(DB.days||{}).forEach(function(d){ ((DB.days[d]||{}).items||[]).forEach(function(x){ used(x.fid) }) });
    (DB.favs||[]).concat(Object.keys(DB.units||{})).forEach(used);
    (DB.taps||[]).forEach(function(c){ if(c) used(c.fid) });
    (DB.recipes||[]).forEach(function(r){ (r.items||r.lines||[]).forEach(function(i){ used(i.fid) }) });
    codes=Object.keys(gone).map(function(id){ return id.slice(4) }); if(!codes.length) return;
    codes.forEach(function(k){ delete DB.bls[k] });
    rebuildLib(); codes.forEach(bindTmp); touch();
  }
  /* «верни» после «отмени»: отменённая запись возвращается той же, что была */
  /* запись, которую сейчас скажут заново: то, что она сама когда-то заменила, вместе с ней не возвращается */
  function onPlace(c){ return c.add.filter(function(a){ return day(a.date).items.indexOf(a.item)>=0 }) }
  /* новая запись встала вместо прежней: «Отменить» вернёт прежнюю */
  function instead(S,old,was){ var c=S.commits[S.commits.length-1]; if(!c||c===old||c.undone||c.del) return; c.del=was; c.replaced=old; c.msg='Отменил замену. Прежнюю запись вернул.' }
  function retract(S,c){
    if(!undo(S,c)) return false;
    (c.del||[]).forEach(function(a){ var e=day(a.date); e.items=e.items.filter(function(x){ return x.id!==a.item.id }) });
    if(c.replaced) c.replaced.undone=true;
    return true;
  }
  function redo(S){
    var r=S.redo, c=r&&r.c; if(!c||!c.undone||r.n!==S.commits.length) return null;
    if(writeGuard()) return p('Чтобы менять записи, войди в аккаунт.');
    c.add.forEach(function(a){ var items=day(a.date).items; if(!items.some(function(x){ return x.id===a.item.id })) items.push(a.item) });
    (c.del||[]).forEach(function(a){ var e=day(a.date); e.items=e.items.filter(function(x){ return x.id!==a.item.id }) });
    if(c.replaced) c.replaced.undone=true;
    c.undone=false; S.redo=null; touch();
    return p(esc(hisData().answer_restored))+hisRows(c.add.filter(function(a){ return !a.hide }).map(function(a){ var n=c.add.filter(function(b){ return b.line===a.line&&b.item.tap&&b.item.tap===a.item.tap }).length; return n>1?Object.assign({},a.item,{q:a.item.q*n,g:a.item.g*n}):a.item }))+chips([['undo:'+c.id,actData().undo_button||'Отменить']]);
  }
  function whenText(en){
    var S0=sec(en.sec), parts=[];
    if(S0&&!(en.needMeal&&!en.secSet)) parts.push('«'+S0.t+'»');   // приём ещё спрашивается — в заголовке его нет
    if(en.t) parts.push((en.approx?'около ':'')+en.t);
    if(en.date!==curDate){ var d=new Date(en.date+'T12:00:00'); parts.push(d.getDate()+' '+['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'][d.getMonth()]) }
    return parts.join(' · ');
  }
  function sameMealGroup(c){
    return c.add.length>1&&c.add.every(function(a){return !a.en.tap&&whenText(a.en)===whenText(c.add[0].en)});
  }
  function groupMarkup(S,id){
    var c=S.commits.find(c=>c.id===id);
    if(!c)return '';
    var rows=c.add.filter(a=>day(a.date).items.some(item=>item.id===a.item.id));
    if(!rows.length)return p('Этих продуктов в дневнике больше нет.');
    var html=rows.map(a=>savedFoodRow(S,a,c.id)).join('');
    var total=sumOf(rows.map(a=>a.item));
    return p('Записал: '+esc(whenText(rows[0].en)))+'<div class="chatFoods" data-commit="'+esc(id)+'">'+html+'</div>'+
      '<p class="mbSum">'+Math.round(total.k)+' ккал · Б '+fmt(total.p)+' · Ж '+fmt(total.f)+' · У '+fmt(total.c)+'</p>';
  }
  /* Строка счётчика в «Записал» — со звёздочкой, как остальные продукты, а не с галочкой (18.12.2026, Астамур: «птичка сбивает») */
  function tapRow(a){
    var l=a.line, food=FOODS[l.fid], title=food?food.n:foodName(l), kcal=food&&food.k!=null&&l.g>0?Math.round(food.k*l.g/100)+' ккал':'';
    return '<div class="draftSection"><div class="draftSlide"><div class="chatFoodLine">'+mealRowFavorite(l.fid,title)+
      '<div class="mlHead" data-info-food="'+esc(l.fid)+'" data-info-grams="'+Number(l.g||100)+'">'+mealRowText(title,'счётчик «'+a.en.tap.c.t+'» +'+a.en.tap.n,amtShort(l),kcal)+'</div></div></div></div>';
  }
  function savedFoodRow(S,a,commitId){
    var item=a.item, food=FOODS[item.fid], title=food?food.n:foodName(a.line);
    var editing=S.editItem===item.id, portion=S.portionId===item.id;
    var kcal=food&&food.k!=null?Math.round(food.k*item.g/100)+' ккал':'';
    return '<div class="draftSection" data-commit="'+esc(commitId)+'" data-saved-id="'+esc(item.id)+'"><div class="draftTrashRail" inert><button type="button" class="draftTrash" aria-label="Удалить: '+esc(title)+'">'+BINI+'</button></div>'+
      '<div class="draftSlide"><div class="chatFoodLine">'+mealRowFavorite(item.fid,title)+
      '<button type="button" class="mlHead" data-edit-portion aria-expanded="'+portion+'" data-info-food="'+esc(item.fid)+'" data-info-grams="'+Number(item.g)+'">'+mealRowText(title,item.t,amt(item),kcal)+'</button>'+
      '<button class="mlIco draftReplace" data-edit-saved aria-label="Заменить: '+esc(title)+'" aria-expanded="'+editing+'">'+ROW_REPLACE+'</button></div>'+
      (portion?'<div class="mlItem chatPortion" data-w="chat" data-id="'+esc(item.id)+'">'+edHTML(item,'chat')+'</div>':'')+
      (editing?'<div class="mrSearch"><div class="mrField"><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg><input type="text" data-saved-search aria-label="Найти замену для '+esc(title)+'" placeholder="Найти замену" autocomplete="off"></div><div class="mlRes"></div></div>':'')+
      '</div></div>';
  }
  function inlinePhrase(S,q){
    var phrase=q&&S.phrases&&S.phrases[q.phraseId];
    return phrase&&phrase.inline&&!phrase.cancelled?phrase:null;
  }
  function collapseQuestions(S,id){
    S.pend.forEach(q=>{if(q.phraseId===id)q.collapsed=true});
    if(S.ask&&S.ask.q.phraseId===id)S.ask=null;
  }
  /* Meal 34.96 · список остаётся на своём месте и обновляется там; под новым сообщением — одна строка, что изменилось
     (решение Астамура 17.12.2026: список переезжал под новое сообщение, и казалось, что сообщение встало выше списка) */
  function listReply(S,id,turn,lines,verb){
    var phrase=S.phrases[id];
    if(!phrase||phrase.cancelled)return '';
    var title=l=>l&&(l.fid&&FOODS[l.fid]?FOODS[l.fid].n:cap(l.name||l.raw||''));
    var s0=sec(phrase.sec), when=s0?'«'+s0.t+'»':'', names=(lines||[]).filter(l=>l&&!l.ask).map(title).filter(Boolean), wait=(lines||[]).filter(l=>l&&l.ask).map(title).filter(Boolean);
    var where=when?'в список '+when:'в список';
    /* «печенье 30 грамм», а печений в базе много: вопрос стоит в списке выше, записи ещё нет (карта ситуаций, 210) */
    var asked=wait.length?p(esc(wait.join(', ')+': пока не записал, жду ответа в списке '+(when?when+' ':'')+'выше.')):'';
    return (names.length||!wait.length?p(esc(names.length?(verb||'Добавил')+' '+where+' выше: '+names.join(', ')+'.':'Поправил список '+(when?when+' ':'')+'выше.')):'')+asked;
  }
  /* бот ждёт выбора в списке выше, а в ответ «да», «ок» или «нет»: сказать, что ещё не записано, а не «Ок» */
  function listWaiting(S,turn){
    var q=S.pend.filter(function(x){ return !x.collapsed })[0];
    return q&&inlinePhrase(S,q)?listReply(S,q.phraseId,turn,[q.line]):'';
  }
  function canClarify(line){
    return line.ask==='pick'||(line.ask==='qty'&&!line.count);
  }
  function replaceToggle(id,title){
    return '<button type="button" class="mlIco draftReplace clarifyReplace" data-clarify-replace="'+id+'" aria-controls="search-'+id+'" aria-expanded="false" aria-label="Заменить: '+esc(title)+'">'+ROW_REPLACE+'</button>';
  }
  function pendingFoodRow(S,q){
    var l=q.line, title=l.fid?foodName(l):l.methodName&&l.name?cap(l.name):cap(q.heard||l.name||l.raw);   // «Кабанина, копчёная», а не «Кабанина копченый»
    if(!l.fid&&l.ask==='pick'){
      var noun=portionData.portion_followup.titles[nrm(title).trim()];
      if(noun) title=cap(noun);
    }
    var active=S.ask&&S.ask.q===q, missing=l.ask==='name';
    var replace='';
    if(active&&canClarify(l))replace=replaceToggle(S.ask.id,title);
    else if(missing||canClarify(l))
      replace='<button type="button" class="mlIco draftReplace" data-open-pending data-focus-replacement aria-label="Заменить: '+esc(title)+'">'+ROW_REPLACE+'</button>';
    return '<div class="draftSection" data-pending-order="'+q.order+'"><div class="draftTrashRail" inert><button type="button" class="draftTrash" aria-label="Удалить: '+esc(title)+'">'+BINI+'</button></div>'+
      '<div class="draftSlide"><div class="chatFoodLine"><button type="button" class="mlHead pendingHead" aria-description="Требует уточнения. В дневник не записан." data-open-pending '+(l.fid?'data-info-food="'+esc(l.fid)+'" data-info-grams="'+Number(l.g||100)+'" ':'')+'aria-expanded="'+!!active+'"><span class="pendingMark" aria-hidden="true">'+WARNI+'</span>'+
      mealRowText(title,missing?(function(){ var ph=!MealReplacement.catalogMessage()&&paidHit(l.spoken||l.name||q.heard); return ph?'Есть в платном каталоге «'+ph.cat+'»':MealReplacement.missingLabel() })():q.t,l.explicit&&l.q!=null?fmt(l.q)+' '+(l.u||''):'','')+'</button>'+
      replace+'</div>'+
      (active?'<div class="pendingQuestion">'+(q.question||'')+'</div>':'')+'</div></div>';
  }
  function phraseMarkup(S,id){
    var phrase=S.phrases[id];
    if(!phrase)return '';
    if(phrase.cancelled)return p('Фраза отменена.');
    var rows=[], items=[];
    S.commits.forEach(c=>{
      if(c.undone)return;
      c.add.forEach((a,i)=>{
        if(a.en.phraseId!==id||!day(a.date).items.some(x=>x.id===a.item.id))return;
        items.push(a.item);
        rows.push({en:a.en,saved:a,commitId:c.id,at:i});
      });
    });
    S.pend.filter(q=>q.phraseId===id).forEach(q=>rows.push({en:q}));
    rows.sort((a,b)=>a.en.order-b.en.order);
    var first=rows.length?rows[0].en:phrase;
    var mixed=rows.some(r=>r.en.sec!==first.sec||r.en.date!==first.date);
    var revised=phrase.originalFoods&&rows.some(r=>r.saved&&phrase.originalFoods[r.en.order]!=null&&r.saved.item.fid!==phrase.originalFoods[r.en.order]);   // выбор варианта из вопроса бота — «Записал», не «Переписал» (17.12.2026)
    var verb=revised?'Переписал':'Записал';
    var heading=mixed?'Продукты из диктовки':whenText(first);
    if(items.length)heading=mixed?verb+' продукты из диктовки':verb+': '+heading;
    var body=rows.map(r=>r.saved?savedFoodRow(S,r.saved,r.commitId):pendingFoodRow(S,r.en)).join('');
    var total=sumOf(items);
    return '<div data-edit-phrase="'+esc(id)+'">'+p(esc(heading))+'<div class="chatFoods">'+body+'</div>'+
      (items.length?'<p class="mbSum">'+Math.round(total.k)+' ккал · Б '+fmt(total.p)+' · Ж '+fmt(total.f)+' · У '+fmt(total.c)+'</p>'+tookLine(rows.filter(r=>r.saved&&!r.saved.hide).map(r=>r.saved))+
        twoAsk(rows.filter(r=>r.saved&&!r.saved.hide).map(r=>({a:r.saved,c:r.commitId,i:r.at}))):'')+
      (phrase.addOpen?'<div class="mrSearch phraseSearch"><div class="mrField"><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg>'+
      '<input type="text" data-add-search placeholder="Найти продукт" aria-label="Найти продукт" autocomplete="off" inputmode="search"><button type="button" class="mrClose" data-close-add aria-label="Закрыть поиск продукта">×</button></div><div class="mlRes" aria-live="polite"></div></div>':'')+
      '<div class="mbPhraseFooter phraseActions"><button type="button" class="phraseAdd" data-add-product aria-expanded="'+!!phrase.addOpen+'"><span aria-hidden="true">＋</span> Добавить</button>'+
      '<button class="chip" data-bot="cancelPhrase:'+esc(id)+'">Отменить</button></div></div>';
  }
  function phrasePart(id,html){
    return id&&html?'<div data-phrase-part="'+esc(id)+'">'+html+'</div>':html;
  }
  function renderGroups(chat,html){
    var S=state(chat);
    html=html.replace(/<div data-phrase-list="(m[0-9]+)"(?: data-list-turn="(m[0-9]+)")?><\/div>/g,function(_,id,turn){
      var phrase=S.phrases[id];
      return phrase&&(phrase.displayTurn||id)===(turn||id)?phraseMarkup(S,id):'';
    });
    html=html.replace(/<div data-food-receipt="(c[0-9]+)" data-omit-undo="([01])"><\/div>/g,function(_,id,omit){
      var c=S.commits.find(c=>c.id===id);
      return c?receiptHTML(S,c,omit==='1'):'';
    });
    html=html.replace(/<div data-chat-foods="(c[0-9]+)"><\/div>/g,function(_,id){return groupMarkup(S,id)});
    if(!Object.values(S.phrases||{}).some(phrase=>phrase.cancelled))return html;
    var template=document.createElement('template');
    template.innerHTML=html;
    template.content.querySelectorAll('[data-phrase-part],[data-phrase-footer]').forEach(function(el){
      var phrase=S.phrases[el.dataset.phrasePart||el.dataset.phraseFooter];
      if(!phrase||!phrase.cancelled)return;
      if(el.hasAttribute('data-phrase-footer'))el.replaceWith('Фраза отменена.');
      else el.remove();
    });
    return template.innerHTML;
  }
  function portionEntry(){
    var S=D&&D.kind==='meal'&&D.bot;
    if(!S||!S.portionId)return null;
    for(var c of S.commits){
      if(c.undone)continue;
      var a=c.add.find(a=>a.item.id===S.portionId);
      if(!a)continue;
      // A diary refresh can replace the item object while its ID stays the same.
      var current=day(a.date).items.find(item=>item.id===S.portionId);
      if(current){a.item=current;return a}
    }
    return null;
  }
  function savedEntry(target){
    var section=target.closest('[data-saved-id]');
    if(!section||D.kind!=='meal')return;
    var group=section.closest('[data-commit]'), c=state(D).commits.find(c=>c.id===group.dataset.commit);
    if(!c||c.undone)return;
    return c.add.find(a=>a.item.id===section.dataset.savedId&&day(a.date).items.some(x=>x.id===a.item.id));
  }
  function resumeList(chat,html){
    // A pending question belonging to an older, standalone message can resume here.
    if(html)chat.msgs.push({id:'b'+(++chat.seq),who:'bot',kind:'reply',html:html});
    renderChat(html?undefined:{keepScroll:true});
  }
  function pendingAt(S,section){
    var id=section.closest('[data-edit-phrase]').dataset.editPhrase;
    return S.pend.find(q=>q.phraseId===id&&q.order===Number(section.dataset.pendingOrder));
  }
  function newPortion(f){
    var u=defUnit(f), q=u==='г'?100:1;
    return {fid:f.id,q:q,u:u,g:gramsFor(f.id,q,u)};
  }
  function showAddResults(input){
    var term=input.value.trim(), results=input.closest('.phraseSearch').querySelector('.mlRes');
    var foods=term?searchLib(term).filter(f=>MealSources.available(DB,f)):[];
    results.innerHTML=foods.map(f=>{
      var portion=newPortion(f);
      return '<div class="mlResRow"><button type="button" class="mlResPick" data-add-food="'+esc(f.id)+'"><span>'+esc(f.n)+'</span><small>'+esc(amt(portion))+' · '+esc(catLabel(f))+'</small></button></div>';
    }).join('')||(term?'<p class="mlEmpty">'+esc(MealReplacement.catalogMessage()||'Ничего не найдено. Попробуй другое название.')+'</p>':'');
    if(term&&MealReplacement.loading())setTimeout(()=>{if(input.isConnected&&input.value.trim()===term)showAddResults(input)},300);
  }
  function editPhrase(action,box){
    var list=action.closest('[data-edit-phrase]'), chat=D, S=state(chat);
    if(!list)return;
    var id=list.dataset.editPhrase, phrase=S.phrases[id];
    if(!phrase||phrase.cancelled)return;
    if(action.hasAttribute('data-open-pending')){
      var q=pendingAt(S,action.closest('[data-pending-order]'));
      if(!q)return;
      var wasOpen=S.ask&&S.ask.q===q, openSearch=action.hasAttribute('data-focus-replacement');
      if(!wasOpen||!openSearch){
        phrase.addOpen=false;
        collapseQuestions(S,id);
        if(!wasOpen){
          q.collapsed=false;
          S.pend.splice(S.pend.indexOf(q),1);
          S.pend.unshift(q);askHTML(S);
        }
        syncLines(chat);renderChat({keepScroll:true});
      }
      if(openSearch){
        var row=box.querySelector('[data-edit-phrase="'+id+'"] [data-pending-order="'+q.order+'"]');
        var toggle=row.querySelector('[data-clarify-replace]');
        if(toggle&&toggle.getAttribute('aria-expanded')!=='true')toggle.click();
        else{
          var input=row.querySelector('[data-replacement-slot] input');
          if(input){input.focus({preventScroll:true});input.scrollIntoView({block:'nearest'})}
        }
      }
      return;
    }
    if(action.hasAttribute('data-add-food')){
      if(!phrase.addOpen||writeGuard())return;
      var fid=action.dataset.addFood;
      if(fid.startsWith('bls:'))blsUse(fid);
      var f=FOODS[fid];
      if(!f||!MealSources.available(DB,f))return;
      var line=Object.assign(newPortion(f),{name:f.n,st:'ok',alts:[fid],explicit:true});
      phrase.addOpen=false;
      commit(S,[{line:line,date:phrase.date,t:phrase.t,tm:phrase.tm,sec:(chat.sectionPicked&&chat.section)||phrase.sec,
        order:phrase.nextOrder++,phraseId:id,inlineList:true}]);
      renderChat();return;
    }
    phrase.addOpen=action.hasAttribute('data-add-product')&&!phrase.addOpen;
    if(phrase.addOpen)collapseQuestions(S,id);
    renderChat();
    if(phrase.addOpen){
      var input=box.querySelector('[data-edit-phrase="'+id+'"] [data-add-search]');
      input.focus({preventScroll:true});input.scrollIntoView({block:'nearest'});
    }
  }
  function wireSavedRows(){
    var box=document.getElementById('mlChat');
    function portionGrams(input){
      var value=input.value.trim().replace(',','.');
      return /^(?:\d+(?:\.\d+)?|\.\d+)$/.test(value)?Number(value):0;
    }
    box.addEventListener('input',function(e){
      var form=e.target.closest('[data-portion-for]');
      if(!form)return;
      var grams=portionGrams(e.target);
      form.querySelector('button').disabled=!(grams>0&&Number.isFinite(grams));
    });
    box.addEventListener('submit',function(e){
      var form=e.target.closest('[data-portion-for]');
      if(!form)return;
      e.preventDefault();
      var grams=portionGrams(form.querySelector('input'));
      if(grams>0&&Number.isFinite(grams))tap('num:'+form.dataset.portionFor+':'+grams,fmt(grams)+' г');
    });
    wireProductSwipe(box,function(section){
      if(section.hasAttribute('data-pending-order')){
        var chat=D,S=state(chat),q=pendingAt(S,section),index=S.pend.indexOf(q);
        if(index<0)return;
        S.pend.splice(index,1);
        var next=S.ask&&S.ask.q===q?askHTML(S):'';
        syncLines(chat);resumeList(chat,next);
        toast('Продукт убран',function(){
          if(!inlinePhrase(S,q)||S.pend.includes(q))return;
          S.pend.splice(Math.min(index,S.pend.length),0,q);var html=askHTML(S);
          syncLines(chat);if(chat===D)resumeList(chat,html);
        });
        return;
      }
      var a=savedEntry(section);if(!a||writeGuard())return;
      var chat=D, entry=day(a.date), index=entry.items.findIndex(x=>x.id===a.item.id);
      var commit=state(chat).commits.find(c=>c.add.includes(a));
      entry.items.splice(index,1);touch();renderChat();
      toast('Продукт убран',function(){
        if(commit.undone||entry.items.some(x=>x.id===a.item.id))return;
        entry.items.splice(index,0,a.item);touch();if(chat===D)renderChat();
      });
    });
    box.addEventListener('keydown',function(e){
      if(e.key==='Escape'&&e.target.matches('[data-add-search]')){
        e.preventDefault();var list=e.target.closest('[data-edit-phrase]');
        list.querySelector('[data-close-add]').click();
        box.querySelector('[data-edit-phrase="'+list.dataset.editPhrase+'"] [data-add-product]').focus({preventScroll:true});
      }
    });
    box.addEventListener('input',function(e){
      if(e.target.matches('[data-add-search]')){showAddResults(e.target);return}
      if(!e.target.matches('[data-saved-search]'))return;
      var term=e.target.value.trim(), res=e.target.closest('.mrSearch').querySelector('.mlRes');
      var foods=term?searchLib(term).filter(f=>MealSources.available(DB,f)):[];
      res.innerHTML=foods.map(f=>'<button class="mlResPick" data-saved-pick="'+esc(f.id)+'">'+esc(f.n)+'</button>').join('')||
        (term?p(esc(MealReplacement.catalogMessage()||'Ничего не найдено. Попробуй другое название.')):'');
    });
    box.addEventListener('click',function(e){
      var action=e.target.closest('[data-add-product],[data-close-add],[data-add-food],[data-open-pending]');
      if(action){editPhrase(action,box);return}
      var target=e.target.closest('[data-edit-saved],[data-saved-pick],[data-edit-portion],.chatFoodLine [data-row-favorite]');
      if(!target)return;
      var a=savedEntry(target);if(!a)return;
      var chat=D, S=state(chat);
      if(target.hasAttribute('data-row-favorite')){setMealRowFavorite(a.item.fid,!isFav(a.item.fid));return}
      if(target.hasAttribute('data-edit-portion')){
        var field=box.querySelector('.chatPortion [data-act="qty"]');
        if(field&&field.value&&field.value!==field.defaultValue&&!chatPortionPress?.changed)saveQuantityField(field);
        var top=chatPortionPress?.scrollTop??box.scrollTop;
        S.portionId=S.portionId===a.item.id?null:a.item.id;
        S.editItem=null;UFORM=null;renderChat({keepScroll:true,scrollTop:top});unitsReveal();return;
      }
      if(target.hasAttribute('data-edit-saved')){
        S.editItem=S.editItem===a.item.id?null:a.item.id;S.portionId=null;UFORM=null;
        var top=box.scrollTop;renderChat();
        requestAnimationFrame(function(){box.scrollTop=top;box.querySelector('[data-saved-search]')?.focus({preventScroll:true})});
        return;
      }
      var fid=target.dataset.savedPick;
      if(fid.startsWith('bls:'))blsUse(fid);
      if(!FOODS[fid]||!MealSources.available(DB,FOODS[fid])||writeGuard())return;
      var old=foodName(a.line);
      S.editItem=null;
      var reply=swapTo(S,a,fid);if(!reply)return;
      if(inlinePhrase(S,a.en)){renderChat();return}
      chat.msgs.push({id:'m'+(++chat.seq),who:'me',kind:'text',text:'Замени «'+old+'» на «'+FOODS[fid].n+'».'});
      botSay(phrasePart(a.en.phraseId,reply)+askHTML(S),260);
    });
  }
  function nightPanel(c){
    if(!c||c.undone||!c.add.some(function(a){return a.en.nightDefault}))return '';
    var C=calendarData(), at=c.add.find(function(a){return a.en.nightDefault}).item.t||C.night_time;
    return p(esc(actT(C.night_answer,{time:at})))+chips(C.night_times.map(function(time){return ['nighttime:'+c.id+':'+time,time]}).concat([['undo:'+c.id,C.night_cancel]]));
  }
  function nightTime(S,c,time){
    if(!c||c.undone||writeGuard())return null;
    c.add.forEach(function(ad){var current=day(ad.date).items.find(function(x){return x.id===ad.item.id});if(!current||!ad.en.nightDefault)return;ad.item=current;current.t=time;current.tm=1;ad.en.t=time;ad.en.tm=true;ad.en.approx=false;ad.line.t=time;ad.line.tm=1});
    if(S.closedChoice&&c.add.some(function(a){return a.item.id===S.closedChoice.item}))S.closedChoice=null;
    touch();return nightPanel(c);
  }
  function nightReply(S,m){
    if(!S.nightPrompt||S.ask||S.pend.length||S.whenAsk||S.steps||m.inbox||m.dry||m.kind==='photo'||typeof m.text!=='string')return null;
    var c=S.commits.find(function(x){return x.id===S.nightPrompt});if(!c||c.undone){S.nightPrompt=null;return null}
    var tt=takeTimes(nrm(SP?SP.prepare(m.text):m.text),new Date()), rest=tt.text.replace(FILL,' ').trim();
    if(tt.hits.length===1&&!tokensOf(rest).length&&!/\d/.test(rest))return nightTime(S,c,tt.hits[0].t);
    return null;
  }
  function commitHTML(c,omitUndo){
    var id=c.add[0].en.phraseId;
    if(c.exact&&c.replaced&&!c.exactSaid){ c.exactSaid=true; return p('Это та же еда, только точнее: прежнюю запись заменил.')+commitHTML(c,omitUndo) }
    if(c.add[0].en.inlineList&&c.add.every(a=>a.en.phraseId===id))return nightPanel(c);
    var body='<div data-food-receipt="'+esc(c.id)+'" data-omit-undo="'+(omitUndo?1:0)+'"></div>';
    return phrasePart(id&&c.add.every(a=>a.en.phraseId===id)?id:null,body)+nightPanel(c);
  }
  /* вес назван точнее — в той же записи */
  function exactly(ad,l){ [ad.item,ad.line].forEach(function(z){ z.q=l.q; z.u=l.u; z.g=l.g }); if(l.approx) ad.item.approx=1; else delete ad.item.approx; ad.line.approx=!!l.approx; ad.line.usual=false; ad.line.explicit=true; ad.spec=true }
  /* «200 или 250» — вопрос с двумя кнопками под записью: запись его не ждёт, пока в ней середина. Вопрос один:
     ответил про первое, видно следующее. Поправил вес словами — вопрос уходит (законы бота, 23.12.2026) */
  function twoOf(l){ var two=l.approx&&!l.usual&&!l.two&&SP&&SP.pairs()[l.q]; if(two){ l.two=two; l.mid=l.q } }
  function twoDone(l,x){ if(l.two){ delete l.two; delete l.mid; l.approx=false; delete x.approx } }   // число назвали — «≈» и вопрос уходят
  function twoRows(c){ return c.undone?[]:c.add.map(function(a,i){ return {a:a,c:c.id,i:i} }) }
  function twoAsk(rows){
    var on=rows.filter(function(r){ var l=r.a.line; return l&&l.two&&!r.a.hide&&r.a.item.fid===l.fid&&r.a.item.q===l.mid&&day(r.a.date).items.includes(r.a.item) }), r=on[0]; if(!r) return '';
    var l=r.a.line, said=l.two.map(function(q){ return amt({fid:l.fid,q:q,u:l.u,g:gramsFor(l.fid,q,l.u)}).split(' · ')[0] });
    return '<p class="mlHint">'+esc((rows.length>1?foodName(l)+': ':'')+fmt(l.two[0])+' или '+said[1]+'? '+(on.length>1?'Где названы два числа, пока записал середину.':'Пока записал середину.'))+'</p>'+
      chips(said.map(function(t,k){ return ['both:'+r.c+':'+r.i+':'+k,t] }));
  }
  function receiptHTML(S,c,omitUndo){
    var undoButton=omitUndo?[]:[['undo:'+c.id,c.choiceLabel||'Отменить']];
    var onDay=c.undone?[]:c.add.filter(function(a){ return !a.hide&&day(a.date).items.includes(a.item) }), took=tookLine(onDay);
    if(sameMealGroup(c))return '<div data-chat-foods="'+esc(c.id)+'"></div>'+took+twoAsk(twoRows(c))+chips(undoButton);
    var groups=[], h='';
    c.add.forEach(function(a){ var k=whenText(a.en), g=groups.filter(function(x){ return x.k===k })[0]; if(!g){ g={k:k,rows:[]}; groups.push(g) } g.rows.push(a) });
    groups.forEach(function(g){
      h+=p('Записал: '+esc(g.k))+'<div class="chatFoods">'+g.rows.filter(function(a){ return !a.hide }).map(function(a){
        if(a.en.tap&&a.en.tap.n) return tapRow(a);
        if(c.undone||!day(a.date).items.includes(a.item))return row(a.line,true);
        var same=day(a.date).items.filter(function(x){ return x.fid===a.item.fid&&x.sec===a.item.sec }), tot=same.reduce(function(s,x){ return s+(x.g||0) },0);
        var notes=[a.line.took?'':noteOf(a.line),a.line.tapMiss?'в счётчик «'+a.line.tapMiss.t+'» не пошло: там порция '+portTxt(a.line.tapMiss):'',same.length>1?'всего '+fmt(tot)+' г':'',a.line.fav?'из избранного':'',a.line.sameAs?'как в прошлый раз':a.line.habit?'твоя обычная порция':a.line.asBefore?'как раньше':''].filter(Boolean).join(' · ');
        return savedFoodRow(S,a,c.id)+(notes?'<p class="mlHint">'+esc(notes)+'</p>':'');
      }).join('')+'</div>';
    });
    var s=sumOf(c.add.map(function(a){ return a.item }));
    h+='<p class="mbSum">'+Math.round(s.k)+' ккал · Б '+fmt(s.p)+' · Ж '+fmt(s.f)+' · У '+fmt(s.c)+'</p>';
    var sw=[]; c.add.forEach(function(a,i){ if(a.line.picked) a.line.alts.slice(1,a.line.took?2:3).forEach(function(x,k){ if(FOODS[x]) sw.push(['swap:'+c.id+':'+i+':'+(k+1),FOODS[x].n]) }) });
    var near=c.add.filter(function(a){ return a.line.picked&&!a.line.took&&FOODS[a.line.alts[1]] })[0];
    if(near) h+='<p class="mlHint">Взял самое близкое. Другое — нажми или скажи: «нет, второй», «нет, '+esc(String(FOODS[near.line.alts[1]].n).toLowerCase().split(/[,(—]/)[0].trim())+'».</p>';
    h+=took+twoAsk(twoRows(c));
    var lm=c.add.some(function(a){ return a.line.usual&&day(a.date).items.indexOf(a.item)>=0 })?[['less:'+c.id,'Меньше'],['more:'+c.id,'Больше']]:[];
    return h+chips(sw.concat(lm,undoButton));
  }

  // A replacement must belong to the named food family. Matching a flavour alone
  // would suggest cherry desserts for cherry kvass.
  var citrus=/^(апельсин|мандарин|лимон|лайм|грейпфрут|помело|цитрус)/;
  var berry=/^(малин|ежевич|ежевик|клубнич|клубник|чернич|черник|смородин|ягод)/;
  var frozenTypes=[
    {type:'сорбет',pattern:/сорбет|шербет/},
    {type:'фруктовый лед',pattern:/фруктов[а-я]* лед/},
    {type:'мороженое',pattern:/морожено[еяг]/}
  ];
  var flavourFamilies=[citrus,berry];
  function relatedDesserts(name,context){
    var wanted=frozenTypes.find(t=>t.pattern.test(norm(name)));
    if(!wanted)return null;
    var words=norm(name).split(/[^а-я]+/);
    var flavour=flavourFamilies.find(group=>words.some(w=>group.test(w)));
    var methods=new Map(),best=[];
    frozenTypes.filter(t=>t!==wanted).forEach(type=>{
      var pool=LIST.concat(searchLib(type.type),type.type==='мороженое'?searchLib('мороженое фруктовое'):[]);
      var options=[];
      pool.forEach(food=>{
        var title=norm(food.n);
        if(!type.pattern.test(title)||/ликер|коктейль|пирог|торт|соус/.test(title)||!MealSources.available(DB,food))return;
        if(context&&compatibleForm(food,context,methods)<0)return;
        var parts=title.split(/[^а-я]+/);
        var sameFamily=flavour&&parts.some(w=>flavour.test(w));
        var generic=title==='мороженое фруктовое'||/^(замороженные десерты, )?фруктовый лед,? на палочке$/.test(title);
        if(!sameFamily&&!generic)return;
        options.push({food,score:(sameFamily?10:0)+(generic?1:0)});
      });
      options.sort((a,b)=>b.score-a.score||a.food.n.length-b.food.n.length);
      if(options.length)best.push(options[0]);
    });
    return best.sort((a,b)=>b.score-a.score).map(x=>x.food);
  }
  function similarFoods(name,context){
    var tokens=tokensOf(name), base=tokens.find(function(w){return !descr(w)&&!NEUTRAL.test(w)});
    if(!base) return [];
    var modifiers=tokens.filter(function(w){return w!==base});
    var citrusWanted=modifiers.some(function(w){return citrus.test(w)});
    var berryWanted=modifiers.some(function(w){return berry.test(w)});
    var seen=new Set(), matches=[], methods=new Map();
    var related=relatedDesserts(name,context);
    if(related&&related.length)return related;
    searchLib(base).forEach(function(food){
      if(!MealSources.available(DB,food)) return;
      var title=norm(food.n).trim(), parts=title.split(/[^a-zа-я0-9]+/).filter(Boolean);
      var head=parts.find(function(w){return !descr(w)&&!NEUTRAL.test(w)});
      if(!head||sim(base,head)<1.8||seen.has(title)) return;
      seen.add(title);
      var form=context?compatibleForm(food,context,methods):0;
      if(form<0) return;
      var score=modifiers.filter(function(w){return parts.some(function(x){return sim(w,x)>=1.8})}).length*4;
      var details=parts.filter(function(w){return w!==head});
      if(citrusWanted&&details.some(function(w){return citrus.test(w)})||
         berryWanted&&details.some(function(w){return berry.test(w)})) score+=2;
      if((citrusWanted||berryWanted)&&details.some(function(w){return /^фруктов/.test(w)})) score++;
      if(modifiers.length&&!score)return;
      matches.push({food:food,score:score,form:form});
    });
    return matches.sort(function(a,b){return b.form-a.form||b.score-a.score}).slice(0,2).map(function(m){return m.food});
  }

  /* ── вопросы: по одному ── */
  function askHTML(S){
    var next=S.pend.findIndex(q=>!q.collapsed);
    if(next<0){S.ask=null;return ''}
    if(next>0)S.pend.unshift(S.pend.splice(next,1)[0]);
    var q=S.pend[0], html=questionHTML(S);
    if(inlinePhrase(S,q)){q.question=html;return ''}
    return phrasePart(q&&q.phraseId,html);
  }
  function questionHTML(S){
    var q=S.pend[0]; S.ask=null; if(!q||q.line.ask==='photo') return '';
    var l=q.line, id='q'+(++S.seq), nm=cap(l.name||''); S.ask={id:id,kind:l.ask,q:q};
    if(l.ask==='what') return p(l.methodOnly?'Что '+l.methodOnly+'? Назови продукт.':'«'+esc(l.raw)+'» — чего? Назови продукт.');
    if(l.ask==='early'){ var eg=S.pend.filter(function(x){ return x.grp&&x.grp===q.grp&&x.line.ask==='early' }), cur=secFor(q.date,q.t,null), mt=sec(q.sec);
      var ch=[['early:'+id+':now','Сейчас, в '+q.t]]; if(EARLY_YDAY[q.sec]) ch.push(['early:'+id+':yday',EARLY_YDAY[q.sec]]);
      if(cur&&cur!==q.sec&&sec(cur)) ch.push(['early:'+id+':'+cur,'Это '+sec(cur).t.toLowerCase()]);
      return p('«'+esc(cap((eg.length?eg:[q]).map(function(x){ return foodName(x.line) }).join(', ')))+'» — '+esc(mt?mt.t.toLowerCase():'приём')+' сегодня ещё не начался. Когда ел?')+chips(ch) }
    if(l.ask==='meal'){ var grp=S.pend.filter(function(x){ return x.grp&&x.grp===q.grp&&x.line.ask==='meal' }).map(function(x){ return foodName(x.line) });
      return p(esc(cap(grp.join(', ')||foodName(l)))+' за '+esc(q.date.slice(8,10)+'.'+q.date.slice(5,7))+' — в какой приём?')+chips(['am','pm','dn','sn'].filter(function(k){ return sec(k) }).map(function(k){ return ['meal:'+id+':'+k,sec(k).t] })) }
    if(l.ask==='name'){
      if(q.nameTurn==null) q.nameTurn=S.turn||0;   // на каком сообщении человека вопрос задан впервые
      var heard=q.heard||l.spoken||l.name;
      var unavailable=MealReplacement.catalogMessage();
      /* вопрос отдельным сообщением (диктовка шортката): строки списка, которую можно смахнуть, у него нет — «Пропустить» кнопкой, как раньше */
      var skip=inlinePhrase(S,q)?'':chips([['skip:'+id,'Пропустить']]);
      /* Meal 33.37: «нет в базе» — можно сразу завести свой продукт; после сохранения строка запишется с ним */
      var own=typeof MealOwnProductFlow!=='undefined'&&MealOwnProductFlow?chips([['ownnew:'+id,'Завести свой продукт']]):'';
      if(unavailable)return p(esc(unavailable))+chips([['libretry:'+id,'Повторить']])+'<div data-replacement-slot="'+id+'"></div>'+skip;
      missLog('нет в базе',heard,l.raw); S.wordMiss={w:String(heard||'').trim(),raw:l.raw||'',turn:S.turn||0};   // для «я так называю» (bot-words.js)
      var options=similarFoods(l.spoken||l.name,l.formContext);
      var kindQ=SP&&SP.similarKind?SP.similarKind(String(l.name||'')):null;   // напиток того же вида: похожие из поиска — только того же вида, остальное из словаря (missing_similar, 24.11.2026)
      if(kindQ) options=options.filter(function(f){ return kindQ.kind.test(norm(f.n)) }).concat(kindQ.options.map(function(sx){ var r=parseText(sx).lines[0], id=r&&(r.fid||r.alts[0]); return id&&FOODS[id]?{id:id,n:FOODS[id].n}:null })).filter(function(f,i,a){ return f&&a.findIndex(function(x){ return x.id===f.id })===i }).slice(0,3);
      var paid=!options.length&&paidHit(l.spoken||l.name||heard);
      if(paid) return paidHTML(paid,heard)+'<div data-replacement-slot="'+id+'"></div>'+own+skip;
      var message=options.length?'В базе нет «'+esc(heard)+'». Похожее:':
        'Не нашёл «'+esc(heard)+'» в подключённых базах.';
      return p(message)+'<div data-replacement-slot="'+id+'">'+(options.length?
        '<div class="mbChips mrOptions">'+options.map(function(f){return '<button type="button" class="chip" data-replacement-food="'+esc(f.id)+'">'+esc(f.n)+'</button>'}).join('')+'</div>':'')+'</div>'+own+skip;
    }
    var clarifying=canClarify(l), prefix='';
    if(clarifying){
      var title=l.ask==='pick'?nm:foodName(l);
      if(!inlinePhrase(S,q)) prefix='<div class="clarifyHead"><b>'+esc(title)+'</b>'+replaceToggle(id,title)+'</div>';
      prefix+='<div id="search-'+id+'" data-replacement-slot="'+id+'" data-optional-search hidden></div>';
    }
    if(l.ask==='pick'&&l.guess){   // «пакет 45» — может, багет? (orphan_guess)
      return prefix+'<div data-clarify-controls="'+id+'">'+p((inlinePhrase(S,q)?'Чего':'«'+esc(l.raw)+'» — чего')+'? Может, '+esc(l.guess)+'? Или назови продукт.')+chips([['pick:'+id+':0',FOODS[l.alts[0]].n],['skip:'+id,'Пропустить']])+'</div>';
    }
    if(l.ask==='pick'){
      var choices=l.alts.slice(0,3).map(function(fid,i){return ['pick:'+id+':'+i,FOODS[fid].n]});
      if(!inlinePhrase(S,q)) choices.push(['skip:'+id,'Пропустить']);   // вне списка — «Пропустить» рядом с вариантами
      return prefix+'<div data-clarify-controls="'+id+'">'+p(l.pctMiss?'Такой жирности, '+esc(l.pctMiss)+' %, в базе нет. Какой вариант записать?':l.methodMiss?l.methodMiss+' варианта в базе нет. Предлагаю:':'Какой вариант записать?')+chips(choices)+'</div>';
    }
    if(l.ask==='qty'&&l.portionShare) return p(esc(foodName(l))+'. Сколько граммов весила съеденная часть ('+fmt(Math.round(l.portionShare*100))+' %)?');
    if(l.ask==='range') return p(esc(foodName(l))+' — сколько граммов?')+chips([['num:'+id+':'+l.range[1],l.range[1]+' г'],['num:'+id+':'+l.range[0],l.range[0]+' г']]);
    if(l.ask==='dup') return p(esc(nm||foodName(l))+' — один или два?')+chips([['cnt:'+id+':1','Один'],['cnt:'+id+':2','Два']]);
    if(l.ask==='again') return p('Такое же сообщение я только что записал. Это ещё одна порция?')+chips([['again:'+id+':1','Да, ещё одна'],['again:'+id+':0','Нет, повтор']]);
    var f=FOODS[l.fid], u=f?defUnit(f):'г', one={q:1,u:u,fid:l.fid}; one.g=gramsFor(l.fid,1,u);
    var opts=u==='г'?[['num:'+id+':100','100 г']]:[['unit:'+id,'1 '+uLab(l.fid,1,u)+' · ≈ '+fmt(one.g)+' г']];
    if(l.ask==='heavy') return prefix+'<div data-clarify-controls="'+id+'">'+p(esc(foodName(l))+' — '+fmt(l.g)+' г, это больше 3 кг. Записать так? Или скажи, сколько граммов.')+chips([['num:'+id+':'+l.g,'Да, '+fmt(l.g)+' г']])+'</div>';
    if(l.ask==='waste') return p(esc(foodName(l))+': несъедобное '+fmt(l.waste)+' г больше или равно целому '+fmt(l.whole)+' г. Проверь числа — сколько было целиком?');
    if(l.ask==='inc') return p(esc(foodName(l))+': часть '+fmt(l.inc.g)+' г больше всего блюда '+fmt(l.g)+' г. Сколько весило блюдо целиком?');
    if(l.count&&!l.countU) missLog('нет веса штуки',foodName(l),l.raw);
    if(l.count&&l.countU) return p(esc(foodName(l))+' — '+fmt(l.count)+' '+esc(uLab(l.fid,l.count,l.countU))+'. Сколько граммов в одной мере «'+esc(l.countU)+'»?')+'<p class="mlHint">Запомню у этого продукта, и в следующий раз запишу сразу. Можно сказать и общий вес: «всего 500 г».</p>';
    if(l.count) return p(esc(foodName(l))+' — '+l.count+' шт. Сколько весит одна штука?')+'<p class="mlHint">Запомню, и в следующий раз запишу сразу. Можно сказать и общий вес: «всего 500 г».</p>';
    if(l.ask!=='qty')return p('Сколько: '+esc(foodName(l))+'?')+chips(opts);
    if(u!=='г')opts.push(['num:'+id+':100','100 г']);
    opts.push(['num:'+id+':150','150 г']);
    return prefix+'<div data-clarify-controls="'+id+'">'+p('Какую порцию записать?')+chips(opts)+
      '<form class="portionForm" data-portion-for="'+id+'"><label class="portionField"><input type="text" inputmode="decimal" aria-label="Свой вес в граммах" placeholder="Свой вес" autocomplete="off" required><span>г</span></label>'+
      '<button type="submit" class="chip" disabled>Записать</button></form></div>';
  }
  /* «пять перепелок»: если у похожего продукта есть вес штуки — пишем штуками сразу, остальное кнопками */
  /* «штука» — это штука: тарелка, стакан, ложка, упаковка и английские «3 pieces», «1 cup», «oz» штукой не считаются
     (иначе «10 пельменей» становились десятью тарелками супа). Решение Астамура 17.11.2026 23:11 */
  var NOTPIECE=/^(г|мл|кг|л|порция|большая порция|ломтик|кусок|тарелка|стакан|стаканчик|чашка|кружка|бокал|пиала|рюмка|половник|ст\. л\.|ч\. л\.|дес\. л\.|банка|бутылка|пачка|упаковка|горсть|щепотка|пучок|веточка|долька|шот)$|^\d|cup|oz|tbsp|tsp|slice|package|packet|serving|container|bottle|can\b|fl\b|\bg\b|\bml\b/i;
  function pieceUnit(fid){ var por=(FOODS[fid]||{}).por||{}; return Object.keys(por).filter(function(k){ return por[k]>0&&!NOTPIECE.test(k) })[0]||null }
  /* названное слово стоит в самом названии продукта, а не в пояснении в скобках и не после «с»: «Бульон с маульташен (пельмени…)» — не пельмени */
  function coreHas(id,nw){
    var f=FOODS[id]; if(!f) return false;
    var ws=norm(String(f.n).split(/\(|\sс\s|\sсо\s/)[0]).split(/[^a-zа-я0-9%]+/).filter(Boolean);
    return nw.some(function(q){ return ws.some(function(w){ return sim(q,w)>=1.8 }) });
  }
  function byPiece(l){
    /* общее слово со своим вопросом («два пирожка»): количество штуками, вопрос «какой?» остаётся — не брать первый вариант молча (23.11.2026) */
    if(l.gdAsk&&l.st==='pick'&&!l.fid&&(l.alts||[]).length){ l.u='шт'; l.q=l.count; l.g=gramsFor(l.alts[0],l.q,'шт'); l.explicit=true; l.ask='pick'; return true }
    /* Meal 33.9: вес штуки из словаря («два онигири», «шесть суши») */
    if(SP&&l.fid&&FOODS[l.fid]&&!pieceUnit(l.fid)&&SP.group(FOODS[l.fid],'шт')){ l.st='ok'; l.u='шт'; l.q=l.count; l.g=gramsFor(l.fid,l.q,'шт'); l.explicit=true; l.ask=null; return true }
    var ids=[l.fid].concat(l.alts||[]);
    var nm0=String(l.spoken||l.name||'').trim(), nw=nm0.split(' ').filter(Boolean);
    if(nm0) [nm0, nm0+' целиком'].forEach(function(q){ var r=parseText(q).lines[0]; if(r) ids=ids.concat([r.fid].concat(r.alts||[])) });
    ids=ids.filter(function(x,i,a){ return x&&FOODS[x]&&a.indexOf(x)===i });
    /* Meal 33.7: у справочников (USDA, MEXT, KFCT) теперь русские названия — штука из основной базы и своих продуктов впереди */
    var hits=ids.filter(function(x){ return pieceUnit(x)&&(!nw.length||coreHas(x,nw)) });
    var hit=hits.filter(function(x){ return !/USDA|MEXT|KFCT|CIQUAL/.test(String(FOODS[x].src||'')) })[0];
    /* продукт ещё не выбран из похожих («три печенья» — овсяное или бисквитное): беру первое и вес штуки из словаря, остальные — кнопками замены;
       штука из большого справочника (USDA, MEXT, KFCT) — только если словарь веса не знает */
    /* вес штуки знает словарь у продукта основной базы («одна куриная грудка» — филе 200 г): он главнее штуки из большого справочника (стрипсы USDA по 15 г), 07.12.2026 */
    if(!hit&&SP){ var gh=ids.filter(function(x){ return !/USDA|MEXT|KFCT|CIQUAL/.test(String(FOODS[x].src||''))&&!pieceUnit(x)&&SP.group(FOODS[x],'шт')&&nw.length&&nw.every(function(q){ return norm(q).length<4||numOf(norm(q))!==null||coreHas(x,[q]) }) })[0];   // каждое сказанное слово — в названии: «копчёная грудка» не становится просто грудкой
      if(gh){ l.fid=gh; l.st='ok'; l.u='шт'; l.q=l.count; l.g=gramsFor(gh,l.q,'шт'); l.explicit=true; l.alts=[gh].concat(ids.filter(function(x){ return x!==gh })); l.picked=false; l.ask=null; return true } }
    if(!hit){ var a0=SP&&!l.fid&&(l.alts||[])[0];
      if(a0&&FOODS[a0]&&SP.group(FOODS[a0],'шт')){ l.fid=a0; l.st='ok'; l.u='шт'; l.q=l.count; l.g=gramsFor(a0,l.q,'шт'); l.explicit=true; l.picked=l.alts.length>1; l.ask=null; return true }
      hit=hits[0]; if(!hit) return false }
    var others=ids.filter(function(x){ return x!==hit });
    l.fid=hit; l.st='ok'; l.u=pieceUnit(hit); l.q=l.count; l.g=gramsFor(hit,l.q,l.u); l.explicit=true; l.alts=[hit].concat(others); l.picked=others.length>0; l.ask=null;
    return true;
  }
  var DESCR=/^(жарен|варен|туш|запеч|печен|копчен|солен|сыр(ой|ая|ое|ые)|свеж|сушен|вялен|гриль|целик|цел(ый|ая|ое|ые|ых)|с\s|без\s|кож|кост|на\s|в\s|масл|духовк|сковород)/;
  function hasMeal(txt){ var SW=Object.keys(secWords()); return String(txt).split(/\s+/).some(function(w){ var n=norm(w); return n.length>2&&SW.some(function(k){ return isSecWord(n,k) }) }) }
  /* раздел по времени: приём пищи начинается со своей первой записи за день (или с обычного часа, если записей нет);
     время попадает в тот приём, который начался последним до него. Раньше всех — в самый первый приём */
  var MEALWIN={am:[4,12],pm:[10,17],dn:[16,24]};
  function byMeal(h,k){ var w=MEALWIN[k]; if(!w) return null; var a=h%12, b=a+12, inA=a>=w[0]&&a<w[1], inB=b>=w[0]&&b<w[1]; return inA&&!inB?a:inB&&!inA?b:inA?a:null }
  /* время записи подходит приёму пищи? «15:00» в завтраке — нет: такое время при переносе снимается */
  function fits(t,k){ var w=MEALWIN[k]; if(!t||!w) return true; var h=+t.slice(0,2); return h>=w[0]&&h<w[1] }
  function hmOf(m){ m=Math.max(0,Math.min(1439,Math.round(m))); return pad2(Math.floor(m/60))+':'+pad2(m%60) }
  function mealTimes(date,k,skip){ return ((DB.days[date]&&DB.days[date].items)||[]).filter(function(x){ return x.sec===k&&x.t&&(!skip||skip.indexOf(x)<0) }).map(function(x){ return mins(x.t) }).sort(function(a,b){ return a-b }) }
  /* какое время поставить записи в приёме k, когда человек времени не назвал. null — не трогать */
  function mealTime(date,k,skip){
    if(!MEALWIN[k]) return null;                                    // перекус бывает когда угодно
    var own=mealTimes(date,k,skip); if(own.length) return hmOf(own[own.length-1]);
    var order=['am','pm','dn'], i=order.indexOf(k), t=null;
    /* привычное: середина по первым записям этого приёма за последние 7 дней, где он был (нужно хотя бы 3) */
    var hist=[], d=new Date(date+'T12:00:00');
    for(var n=0;n<21&&hist.length<7;n++){ d.setDate(d.getDate()-1); var ts=mealTimes(isoOf(d),k); if(ts.length) hist.push(ts[0]) }
    if(hist.length>=3){ hist.sort(function(a,b){ return a-b }); t=hist[Math.floor(hist.length/2)] }
    var prev=i>0?mealTimes(date,order[i-1],skip):[], next=i<2?mealTimes(date,order[i+1],skip):[];
    if(t==null){
      if(next.length) t=next[0]-300; else if(prev.length) t=prev[prev.length-1]+300; else t={am:540,pm:840,dn:1140}[k];
    }
    if(k==='am') t=Math.max(t,420); if(k==='dn') t=Math.min(t,1260);
    if(next.length&&t>=next[0]) t=next[0]-30;                        // не позже начала следующего приёма
    if(prev.length&&t<=prev[prev.length-1]) t=prev[prev.length-1]+30;
    return hmOf(t);
  }
  /* при переносе: своё время оставляем, если оно приёму подходит; ранний ужин без других записей ужина — тоже */
  function movedTime(date,k,t,skip){
    if(!MEALWIN[k]||fits(t,k)) return {t:t,set:false};
    if(k==='dn'&&t&&!mealTimes(date,'dn',skip).length&&mins(t)<960) return {t:t,set:false};
    var nt=mealTime(date,k,skip); return {t:nt,set:!!nt};
  }
  /* Meal 34.72 · начало периода приёма из «Настроить приёмы пищи», в минутах; null — периода нет */
  function mealStart(k){ try{ var rows=MealPeriods.chain(DB).filter(function(x){ return x.k===k }); return rows.length?rows[0].a:null }catch(e){ return null } }
  var EARLY_YDAY={am:'Вчерашний завтрак',pm:'Вчерашний обед',dn:'Вчерашний ужин'};
  function timeNote(t){ return '<p class="mlHint">Время поставил сам: '+esc(t)+'. Не так — скажи: «нет, в 9 утра».</p>' }
  function mins(t){ return +t.slice(0,2)*60+(+t.slice(3,5)) }
  /* Meal 33.17 · приём по периодам из «Настроить приёмы пищи» (макет Михалыча и Астамура, 19.11.2026; до этого —
     правила 33.7 с зашитыми окнами). Само правило — MealPeriods.classify (meal-periods.js). Тот же текст обычным
     языком — экран «Правила бота» в «Для разработчика» (index.html, data-screen="botrules"): поменял правило — поправь и его.
     1) не больше «паузы» (20 мин) после последней записи дня — туда же, куда она, даже через границу периода (23.11.2026);
     2) время в периоде перекуса — этот перекус при любой калорийности; 3) первая запись основного периода — основной приём, даже маленькая;
     4) меньше порога (150 ккал) и пауза больше — перекус; 5) иначе основной приём периода. Запись ровно на границе
     относится к следующему периоду. NEAR — не про выбор приёма: это «названный приём уже был больше 1,5 ч назад». */
  var NEAR=90, ORDK=['am','pm','dn'];
  /* калории всей новой записи; null — у какой-то строки ещё нет продукта или веса: маленькой такую запись не считаем */
  function kcalOf(list){
    var ok=list.length>0, k=0;
    list.forEach(function(x){ var fid=x&&(x.fid||(x.alts&&x.alts[0])), g=x&&(x.g>0?x.g:(x.explicit&&fid&&FOODS[fid]?gramsFor(fid,x.q,x.u):0));   // строка ещё без выбранного продукта — по первому похожему
      if(!fid||!FOODS[fid]||!(g>0)){ ok=false; return } k+=nutOf({fid:fid,g:g}).k||0 });
    return ok?k:null;
  }
  function secFor(date,t,kcal){
    var recs=((DB.days[date]&&DB.days[date].items)||[]).filter(function(x){ return x.t&&x.sec }).map(function(x){ return {m:mins(x.t),k:x.sec} });
    return MealPeriods.pick(DB,mins(t),kcal,recs)||autoSec();
  }
  /* счётчик: сказанное совпало со счётчиком (тот же продукт или его название) и порций целое число — отмечаем в счётчике */
  function tapFor(l){
    var taps=(DB.taps||[]).filter(function(c){ return c&&FOODS[c.fid]&&!(typeof tapOff==='function'&&tapOff(c)) }); if(!taps.length) return null;
    var sp=tokensOf(String(l.spoken||l.name||''));
    var c=taps.filter(function(c){ if(c.fid===l.fid||l.fid&&typeof tapSame==='function'&&tapSame(c,l.fid)) return true; var tw=tokensOf(norm(c.t)); return sp.length&&tw.length&&tw.every(function(w){ return sp.some(function(q){ return sim(q,w)>=1.8 }) })&&sp.every(function(q){ return tw.some(function(w){ return sim(q,w)>=1.8 }) }) })[0];
    if(!c) return null;
    var cg=gramsFor(c.fid,c.q,c.u); if(!(cg>0)) return null;
    var n=null;
    if(l.count) n=l.count; else if(!l.explicit) n=1;
    else if(l.u===c.u){ var r=l.q/c.q; if(Math.abs(r-Math.round(r))<0.01) n=Math.round(r) }
    if(n==null){
      var g=gramsFor(c.fid,l.q,l.u), ratio=g/cg, whole=Math.round(ratio);
      var measured=l.explicit&&/^(г|кг|мл|л)$/.test(l.u);
      // A counter may represent an explicit measurement only if it preserves its weight.
      if(measured?Math.abs(g-whole*cg)<0.05:ratio>=0.97&&Math.abs(ratio-whole)<=0.03*whole) n=whole;
    }
    return {c:c,n:(n>=1&&n<=30)?n:0,g:cg};
  }
  function setGrams(l,g){ l.q=g; l.u='г'; l.g=gramsFor(l.fid,g,'г'); l.explicit=true }
  /* «3 куропатки» + «всего 300 г» — штуки остаются в записи, вес общий (18.12.2026) */
  function setTotal(l,g){ if(!l.count||!(g>0)) return setGrams(l,g); l.q=l.count; l.u=l.countU||'шт'; l.g=Math.round(g*10)/10; l.explicit=true; l.count=null }
  function resolved(S){ var q=S.pend.shift(); S.ask=null; q.line.ask=null; return q }
  function finish(S,q,pre){
    if(q.needMeal&&!q.secSet){ q.line.ask='meal'; S.pend.unshift(q); return (pre||'')+askHTML(S) }
    if(q.early&&!q.earlySet){ q.line.ask='early'; S.pend.unshift(q); return (pre||'')+askHTML(S) }
    var c=commit(S,[q]);
    if(c===false){ S.pend.unshift(q); return p('Чтобы записывать, войди в аккаунт.') }
    var phrase=inlinePhrase(S,q);
    if(phrase&&phrase.singleClarification&&q.order===0&&phrase.originalFoods[q.order]==null)
      phrase.originalFoods[q.order]=q.line.fid;
    if(q.replacementChoice)c.choiceLabel='Отменить замену';
    return (pre||'')+commitHTML(c)+askHTML(S);
  }
  function syncLines(chat){ var S=state(chat); chat.lines=S.pend.map(function(q){ return q.line }); chat.src=chat.lines.map(function(){ return 'text' }) }

  function calendarData(){ return (window.HappyMealSpeechData||{}).calendar_words||{} }
  function calendarSpec(text,keepMeal){
    var C=calendarData(), raw=nrm(text).trim().replace(/[.!?]+$/,''), s=raw;
    C.rewrites.forEach(function(r){s=s.replace(new RegExp(r.pattern,'g'),r.to)});
    var ord=Object.keys(C.ordinals).sort(function(a,b){return b.length-a.length}).join('|'), months=Object.keys(C.months).join('|');
    var numeric=actRx(C.date_numeric).exec(s);
    if(numeric){
      var next=s.slice(numeric.index+numeric[0].length).trim().split(/\s+/)[0];
      if(next&&(unitOf(next)||actRx(C.duration_unit).test(next)))numeric=null;
      /* Meal 34.44 · «молоко 1.5 200 мл», «сыр 30.5» — число сразу после названия продукта не дата (сверка Codex, 01.12.2026) */
      if(numeric&&!actRx(C.date_numeric_before).test(s.slice(0,numeric.index)))numeric=null;
    }
    var named=!numeric&&actRx(C.date_words.replace('{day}','\\d{1,2}|'+ord).replace('{month}',months)).exec(s);
    var ordinal=!numeric&&!named&&actRx(C.date_ordinal.replace('{ordinal}',ord)).exec(s); if(ordinal&&actRx(C.clock_ordinal_prefix).test(s.slice(0,ordinal.index)))ordinal=null;
    var at=numeric||named||ordinal;
    var out={raw:raw,text:s,date:null,meal:null};
    if(at){
      var now=new Date(curDate+'T12:00:00'), d=numeric?+at[2]:named?(C.ordinals[at[2]]||+at[2]):C.ordinals[at[2]], mo=numeric?+at[3]:named?C.months[at[3]]:now.getMonth()+1, y=+(at[4]||now.getFullYear());
      var target=new Date(y,mo-1,d,12), fragment=at[0].trim();
      /* Meal 34.44 · «гречка 200 г 19.30» — такой даты нет, но это время 19:30 (сверка Codex, 01.12.2026) */
      if(numeric&&!at[4]&&/^\d{2}$/.test(at[3])&&d<=23&&mo<=59&&(target.getMonth()!==mo-1||target.getDate()!==d)){s=s.replace(at[0],at[1]+'в '+at[2]+':'+at[3]);at=null}
      else if(target.getFullYear()!==y||target.getMonth()!==mo-1||target.getDate()!==d) return Object.assign(out,{error:'date',fragment:fragment});
      if(at){
      if(target>now)return Object.assign(out,{error:'uncertain',fragment:fragment});
      out.date=isoOf(target); var shift=Math.round((now-target)/86400000);
      var prefix=s.slice(0,at.index);
      if(numeric)prefix=prefix.replace(actRx(C.date_for_prefix),'');
      s=prefix+at[1]+(shift?actT(C.relative_days,{n:shift}):C.relative_today)+s.slice(at.index+at[0].length);
      }
    }
    var unknown=actRx(C.uncertain_date).exec(s.replace(actRx(C.ignored_date_tail),' '));if(unknown)return Object.assign(out,{error:'uncertain',fragment:unknown[0].trim()});
    var clock=actRx(C.clock).exec(s);if(clock&&(+clock[1]>23||+clock[2]>59))return Object.assign(out,{error:'time',fragment:clock[0].trim()});
    if(actRx(C.minute_ordinal_clock.replace('{ordinal}',ord)).test(s)){out.text=s;return out}
    var mealWords=Object.keys(C.meals).join('|'), count=Array.from(s.matchAll(new RegExp('(?:^|\\s)('+mealWords+')(?=[\\s,;]|$)','g')));
    var meal=actRx(C.meal_pattern.replace('{meal}',mealWords)).exec(s);
    if(meal&&count.length===1&&sec(C.meals[meal[1]])){out.meal=C.meals[meal[1]];if(!keepMeal)s=s.replace(meal[0],' ')}
    var parts=Array.from(s.matchAll(new RegExp(C.daypart_pattern.replace('{part}',Object.keys(C.dayparts).join('|')),'g')));
    if(parts.length===1){if(!count.length&&sec(C.dayparts[parts[0][1]])){out.meal=C.dayparts[parts[0][1]];out.daypart=true}if(!keepMeal)s=s.replace(parts[0][0],' ')}
    s=s.replace(/(^|\s)ночью\s+в\s+(\d{1,2}|час)(?=[\s,;]|$)/,'$1в $2 ночи');   // Meal 34.72: «ночью в 3» — в 3 ночи, а не 3 штуки
    var night=actRx(C.night).exec(s);
    if(night){
      var supplied=takeTimes(nrm(SP?SP.prepare(s):s),new Date()).hits.length;
      if(supplied)s=s.replace(night[0],' ');
      else{
        var dayKnown=out.date||dayWords(nrm(s)).shift||actRx(dialogueData().today).test(raw);
        /* Meal 34.72 (Астамур 08.12.2026): «ночью» без дня — ночной перекус. Сказано ночью, до 05:00, — сейчас; днём — прошлая ночь, вчера в 23:00 */
        if(!dayKnown&&new Date().getHours()<5){s=s.replace(night[0],' ');out.meal=out.meal||C.night_meal}
        else{
          var before=s.slice(0,night.index), after=s.slice(night.index+night[0].length);
          /* «ночью банан, утром кофе» — утро после этой ночи уже сегодняшнее */
          if(!out.date&&!actRx(dialogueData().today).test(raw)&&dayWords(nrm(s)).shift>=-1&&!dayWords(nrm(' '+after)).shift) after=after.replace(actRx(C.night_next),'$1'+C.relative_today+' $2');
          s=before+(dayKnown?'':' вчера')+C.night_insert+after;out.meal=out.meal||C.night_meal;out.night=true}
      }
    }
    out.text=s.replace(/\s+/g,' ').trim();return out;
  }
  function calendarQuestion(kind){var C=calendarData();return p(esc(kind==='time'?C.bad_time:kind==='date'?C.bad_date:C.uncertain_answer))}
  function calendarResume(chat,S,m){
    var pending=S.whenAsk;if(!pending||m.kind==='photo'||m.inbox||m.dry||typeof m.text!=='string')return null;
    var C=calendarData(), t=nrm(m.text).trim().replace(/[.!?]+$/,'');
    if(actRx(C.cancel).test(t)){S.whenAsk=null;return p(esc(dialogueData().decline_answer))}
    var spec=calendarSpec(t), answer=false;
    if(pending.kind==='time'){
      var tt=takeTimes(nrm(SP?SP.prepare(t):t),new Date());answer=tt.hits.length===1&&!tokensOf(tt.text.replace(FILL,' ')).length;
      if(spec.error==='time')return calendarQuestion('time');
    }else{
      var dw=dayWords(nrm(spec.text)), rest=dw.text.replace(new RegExp(dialogueData().today,'g'),' ').replace(FILL,' ').trim();
      answer=!spec.error&&(spec.date||actRx(C.relative_answer).test(t))&&!tokensOf(rest).length;
      if(spec.error&&!isFood(t))return calendarQuestion(spec.error);
    }
    if(!answer)return null;
    S.whenAsk=null;
    return withSwap(chat,S,Object.assign({},pending.m,{id:m.id,text:pending.injectDate?t+' '+pending.raw:pending.raw.replace(pending.fragment,t)}));
  }
  function mealWait(S,m){
    var C=dialogueData(); if(!C.meal_wait_ask) return null;
    var t=nrm(m.text).trim().replace(/[?!.,…\s]+$/,'').replace(/\s+/g,' ');
    if(S.mealWait){
      var w=S.mealWait;
      if(S.ask||S.pend.length||S.offer||S.steps||(S.turn||0)-w.turn>3){ S.mealWait=null; return null }
      if(actRx(C.meal_wait_fill).test(t)||actRx(C.meal_wait_ask).test(t)&&t.indexOf(w.meal)>=0) return {html:p(esc(C.meal_wait_listen))};   // «так», «сейчас», ещё раз «на обед» — ждём дальше
      if(actRx(C.meal_wait_no).test(t)){ S.mealWait=null; return {html:p(esc(C.meal_wait_cancel))} }
      S.mealWait=null;
      if(hasMeal(t)&&!actRx(C.meal_wait_ask).test(t)) return null;   // «на ужин суп» — свой приём
      if(!actRx(C.meal_wait_ask).test(t)) return {text:(w.day?w.day+' ':'')+'на '+w.meal+' '+m.text};
    }
    if(!actRx(C.meal_wait_ask).test(t)) return null;
    if(/^(?:(?:сегодня|вчера)\s+)?на\s/.test(t)&&lastAdd(S)) return null;   // «груша 200 г» → «на ужин» — перенос только что записанного, как раньше
    var meal=(t.match(/(завтрак|обед|ужин|перекус)/)||[])[1], day=(t.match(/(?:^|\s)(вчера)(?=\s|$)/)||[])[1]||'';
    if(!meal) return null;
    S.mealWait={meal:meal,day:day,turn:S.turn||0};
    return {html:p(esc(actT(C.meal_wait_question,{when:day?day+' ':'',meal:meal})))};
  }
  function dialogueData(){ return (window.HappyMealSpeechData||{}).dialogue_answers||{} }
  function mealAnswer(S,text){
    var a=S.ask, C=dialogueData(), t=nrm(text).trim(), cal=calendarSpec(text), mk=cal.meal||mealIn(t).mk; if(cal.error) return null;
    if(!mk){   // «нет, позавчера»: другим стал день, вопрос остаётся
      var other=dayWords(t); if(!other.shift||/\d/.test(other.text)||tokensOf(other.text.replace(new RegExp(C.meal_fillers,'g'),' ')).length) return null;
      S.pend.forEach(function(q){ if(q===a.q||q.grp&&q.grp===a.q.grp) q.date=hisIso(other.shift) }); return askHTML(S);
    }
    var prepared=SP?SP.prepare(cal.text):cal.text, dw=dayWords(nrm(prepared));
    var rest=mealIn(dw.text).rest.replace(new RegExp(C.meal_fillers,'g'),' ').replace(/\d+(?:[.,]\d+)?\s*(?:г|гр|грамм\S*|мл)?/g,' ').replace(/[,.!?]+/g,' ').trim();
    var ws=tokensOf(rest), candidates=S.pend.filter(function(q){ return q.line.ask==='meal' });
    if(ws.length){
      if(/\d/.test(prepared)&&actRx(C.fresh_food).test(t)&&!actRx(C.correction).test(t)) return null;
      candidates=candidates.filter(function(q){ return q.line.fid&&headOk(q.line.fid,ws) });
      if(!candidates.length) return null;
    } else candidates=candidates.filter(function(q){ return q===a.q||(q.grp&&q.grp===a.q.grp) });
    if(!candidates.length) return null;
    var shift=dw.shift, date=cal.date; if(!date&&(shift||actRx(C.today).test(t))){ var day0=new Date(curDate+'T12:00:00'); day0.setDate(day0.getDate()+shift); date=isoOf(day0) }
    if(date) candidates.forEach(function(q){q.date=date});
    a.q=candidates[0]; a.mealTargets=candidates;
    return tapDo(S,'meal',a.id,mk);
  }
  function replaceQuestion(S,q,text,message){
    var C=dialogueData();
    if(writeGuard())return p('Чтобы записывать, войди в аккаунт.');
    if((!q.needMeal||q.secSet)&&sec(q.sec)&&!hasMeal(text))text=actT(C.same_meal_template,{food:text,meal:sec(q.sec).t});
    if(q.date!==curDate){var delta=Math.round((new Date(curDate+'T12:00:00')-new Date(q.date+'T12:00:00'))/86400000);if(delta>0)text+=' '+actT(calendarData().relative_days,{n:delta});}
    // Keep the row as the receipt's anchor while ordinary parsing creates its replacement.
    q.collapsed=true;S.ask=null;
    var h=withSwap(CH.meal,S,Object.assign({},message,{kind:'text',text:text,eaten:!!(message.eaten||SP&&SP.eaten(message.text)),dialogueCounted:true}));
    S.pend=S.pend.filter(function(x){return x!==q});if(S.ask&&S.ask.q===q)S.ask=null;
    return h;
  }
  function pendingRefinement(S,text,message){
    var C=dialogueData(), t=nrm(text).trim();
    if(actRx(C.fresh_food).test(t)||!/\d/.test(SP?SP.numbers(t):t))return null;
    var u=understand(fixes(nrm(SP?SP.prepare(text):text))), n=u.lines.length===1&&!u.orphan?u.lines[0]:null;
    var id=n&&(n.fid||(n.alts||[])[0]);
    if(!id||!n.explicit)return null;
    var hits=S.pend.filter(function(q){var l=q.line;return (l.ask==='pick'||l.ask==='name')&&l.explicit&&l.q===n.q&&l.u===n.u&&related(id,String(l.spoken||l.name||'').split(' ').filter(Boolean))});
    return hits.length===1?replaceQuestion(S,hits[0],text,message):null;
  }
  function dialogueAnswer(S,text,message){
    var pending=S.ask&&S.ask.q.line;
    if(pending&&pending.missingKind&&pending.explicit&&S.ask.kind==='pick'&&/^[а-яё-]+(?: [а-яё-]+)?$/i.test(text.trim())){
      var group=SP.generic(pending.name), item=group&&actFood(text), food=item&&FOODS[item.fid];
      if(food&&group.history.test(norm(food.n))&&covers(item.fid,tokensOf(text))){
        var withAmount=actT(dialogueData().pending_amount,{food:text,q:pending.q,unit:pending.u});
        return replaceQuestion(S,S.ask.q,withAmount,message);
      }
    }
    if(pending&&pending.choice&&S.ask.kind==='pick'){
      var weighted=nrm(text).trim().match(/^([^0-9]+?)\s+(\d+(?:[.,]\d+)?)\s*(г|гр|грамм(?:а|ов)?|мл)[.!]?$/);
      if(weighted){
        var named=tokensOf(weighted[1]), amount=Number(weighted[2].replace(',','.'));
        var matches=pending.alts.filter(function(id){ return named.length&&covers(id,named) });
        if(matches.length===1&&amount>0&&amount<=3000){
          var chosen=matches[0];
          pending.choiceQ[chosen]={q:amount,u:weighted[3]==='мл'?'мл':'г'};
          return tapDo(S,'pick',S.ask.id,String(pending.alts.indexOf(chosen)));
        }
      }
    }
    var refined=pendingRefinement(S,text,message);if(refined!=null)return refined;
    /* «каша» — какая? — «пшённая, 180 грамм»; «суп» — «гороховый 350»; «салат» — «овощной 200 г»: та же еда, её вид и вес, а не мука, не филе и не фенхель */
    if(pending&&(S.ask.kind==='pick'||S.ask.kind==='name'||S.ask.kind==='qty')){
      var base=String(pending.spoken||pending.name||'').trim(), ka=kindAmount(text,base,''), kt=ka&&whoseKind(ka,foodNouns(tokensOf(base))[0]||base,(pending.alts||[])[0])!=='other'&&(S.ask.kind!=='qty'||kindWords(ka.kind.split(' ')).length)&&ka.kind+' '+base+' '+ka.amount;
      if(kt) return replaceQuestion(S,S.ask.q,kt,message);   // вида в базе нет — «В базе нет «вишнёвый компот». Похожее: …», вес уже назван
    }
    var C=dialogueData(), a=S.ask, t=nrm(text).trim().replace(/[.!?]+$/,''); if(!a) return null;
    if(actRx(portionData.conversation_signals.pause).test(t))return p(esc(C.wait_answer))+askHTML(S);
    if(actRx(C.decline).test(t)){
      var targets=S.pend.filter(function(q){ var id=q.line.fid||(q.line.alts||[])[0]; return id&&headOk(id,tokensOf(t.replace(new RegExp(C.decline,'g'),' '))) });
      if(!targets.length) targets=[a.q];
      S.pend=S.pend.filter(function(q){return targets.indexOf(q)<0});S.ask=null;
      return p(esc(C.decline_answer))+askHTML(S);
    }
    if(actRx(C.repeat_question).test(t))return askHTML(S);
    if(actRx(C.pause).test(t)||a.kind==='meal'&&actRx(C.meal_pause).test(t)) return p(esc(C.wait_answer))+askHTML(S);
    var pendingChange=actRx(C.pending_replace).exec(t), swap=!pendingChange&&actRx(C.pending_swap).exec(t);
    if(swap) pendingChange=[t,swap[1]||swap[2],swap[3]];   // «замени суп на борщ», «не суп, а борщ», пока бот ждёт, какой суп (29.12.2026)
    if(pendingChange&&S.pend.length===1){
      var q=a.q,l=q.line,oldWords=tokensOf(pendingChange[1]),id=l.fid||(l.alts||[])[0];
      if(id&&headOk(id,oldWords)||oldWords.some(function(w){return String(l.spoken||l.name||'').split(' ').some(function(x){return sim(norm(w),norm(x))>=1.8})})){
        var replacement=pendingChange[2], parsed=understand(fixes(nrm(SP?SP.prepare(replacement):replacement))), n=parsed.lines.length===1&&!parsed.orphan?parsed.lines[0]:null;
        if(n&&(n.fid||n.alts.length)){
          if(!n.explicit&&l.explicit&&(l.u==='г'||l.u==='мл'))replacement=actT(C.pending_amount,{food:replacement,q:l.q,unit:l.u});
          if(n.explicit||l.explicit&&(l.u==='г'||l.u==='мл')){
            return replaceQuestion(S,q,replacement,message);
          }
        }
      }
    }
    if(a.kind!=='meal'&&actRx(C.correction).test(t)){
      var cal=calendarSpec(text), mk=cal.meal||mealIn(t).mk, rest=mealIn(cal.text).rest.replace(new RegExp(C.meal_fillers,'g'),' ').replace(/[,.!?]+/g,' ');
      if(mk&&!cal.error&&!tokensOf(rest).length&&!/\d/.test(rest)){
        a.q.sec=mk;a.q.secSet=true;a.q.line.meal=mk;
        var mt=movedTime(a.q.date,mk,a.q.t,null);a.q.t=mt.t;a.q.tm=false;a.q.line.t=mt.t;a.q.line.sec=mk;
        return askHTML(S);
      }
    }
    if(a.kind==='meal') return mealAnswer(S,text);
    if(a.kind==='pick'){
      var clean=t.replace(/[,!.]+/g,' ').replace(new RegExp(C.choice_fillers,'g'),' ').replace(/\s+/g,' ').trim();
      if(clean&&clean!==t){ var picked=answer(S,clean); if(picked!=null) return picked }
    }
    if(a.kind==='qty'&&a.q.line.count){
      var countText=SP?SP.prepare(t):t;
      var countAnswer=actRx(C.count_answer).exec(countText);
      if(countAnswer){
        var countUnit=unitOf(countAnswer[2]), pendingLine=a.q.line;
        var count=Number(countAnswer[1].replace(',','.'));
        var pieces=window.HappyMealSpeechData.quantity_phrases.pieces;
        var samePiece=pieces.includes(countUnit)&&pieces.includes(pendingLine.countU||'шт');
        if(count>0&&countUnit&&(countUnit==='шт'||countUnit===pendingLine.countU||samePiece)){
          pendingLine.count=count;
          if(samePiece&&countUnit!=='шт') pendingLine.countU=countUnit;
          return askHTML(S);
        }
      }
      var weightText=t.replace(new RegExp(C.weight_fillers,'g'),' '), numbered=SP?SP.numbers(weightText):weightText, matches=Array.from(numbered.matchAll(new RegExp(C.grams,'g')));
      if(matches.length===1){
        var rest=numbered.replace(new RegExp(C.grams,'g'),' ').replace(new RegExp(C.weight_fillers,'g'),' ').replace(/\s+/g,' ').trim();
        var ws=tokensOf(rest), targets=ws.length?S.pend.filter(function(q){return q.line.ask==='qty'&&q.line.count&&q.line.fid&&ws.every(function(w){return words(q.line.fid).some(function(x){return sim(w,x)>=1.8})})}):[];
        if(targets.length===1&&targets[0]!==a.q){var target=targets[0];S.pend=[target].concat(S.pend.filter(function(q){return q!==target}));S.ask=a={id:'q'+(++S.seq),kind:'qty',q:target};}
        var l=a.q.line;
        if(!rest||ws.length&&ws.every(function(w){return words(l.fid).some(function(x){return sim(w,x)>=1.8})})) return answer(S,matches[0][0]);
      }
    }
    return null;
  }
  function closedChoiceReply(S,m){
    if(m.kind==='photo'||m.inbox||m.dry||typeof m.text!=='string')return null;
    var C=dialogueData(), t=nrm(m.text).trim().replace(/[.!?,]+$/,''), last=lastAdd(S);
    if(!S.closedChoice){
      if(!S.ask&&!S.pend.length&&last&&actRx(C.closed_choice).test(t)){S.closedChoice={item:last.item.id};return p(esc(C.closed_answer))}
      return null;
    }
    if(!last||last.item.id!==S.closedChoice.item){S.closedChoice=null;return null}
    if(actRx(C.closed_cancel).test(t)){S.closedChoice=null;return p('Ок.')}
    var info=infoReply(S,m.text);if(info!=null)return info+p(esc(C.closed_answer));
    if(actRx(C.closed_commands).test(t)||actRx(C.closed_new).test(t)&&!actRx(C.correction).test(t)){S.closedChoice=null;return null}
    if(actRx(calendarData().question).test(t)||/\?/.test(t))return null;
    if(isFood(t)||/\d/.test(SP?SP.numbers(t):t)||hasMeal(t)||takeTimes(nrm(SP?SP.prepare(t):t),new Date()).hits.length){
      var h=correct(S,t);if(h!=null){S.closedChoice=null;return h}
    }
    return p(esc(C.closed_answer));
  }
  function infoReply(S,text,prepared){
    var bare=nrm(!prepared&&SP?SP.prepare(text):text).trim().replace(/[?!.…\s]+$/,'');
    /* «ты можешь посмотреть вальдшнеп в интернете, хотя бы сколько белка и КБЖУ?» — вопрос о составе этого продукта (17.12.2026) */
    var cyq=bare.match(/^(?:а\s+|слушай[,\s]+)?(?:(?:ты\s+)?(?:можешь|сможешь|мог\s+бы|можно)\s+)?(?:мне\s+)?(?:посмотреть|найти|узнать|поискать|глянуть|подсказать|сказать|посмотри|найди|узнай|поищи|глянь|подскажи|скажи)\s+(?:мне\s+)?(?:про\s+)?(.+?)(?:\s+(?:(?:в|по)\s+)?(?:интернете|сети|базе|гугле))?[\s,]+(?:хотя\s*бы\s+|хоть\s+)?(?:сколько\s+(?:в\s+н[её]м\s+|у\s+него\s+)?)?(белк\S*|белок|калори\S*|жир\S*|углевод\S*|кбжу|бжу)((?:[\s,]+(?:и\s+)?(?:кбжу|бжу|калори\S*|жир\S*|углевод\S*|белк\S*))*)$/);
    if(cyq) bare=/кбжу|бжу/.test(cyq[2]+cyq[3])||cyq[3]?'кбжу '+cyq[1]:'сколько '+cyq[2]+' в '+cyq[1];
    var pq=bare.match(/^(?:а\s+)?(?:сколько|какое количество)\s+(.+?)\s+(?:содержится\s+|есть\s+)?во?\s+(.+)$/), pk=pq&&substanceOf(pq[1]);
    if(!pk){ var pq2=bare.match(/^(?:а\s+)?([а-яё]+)\s+(?:содержится\s+|есть\s+)?во?\s+(.+)$/);
      if(pq2&&!/\d\s*(?:г|гр|грамм\S*|мл|кг|шт\S*)?\s*$/.test(pq2[2])&&/^(калори|ккал|белк|белок|жир|углевод|клетчатк|сахар|кальци|желез|калий|магни|витамин)/.test(pq2[1])){pk=substanceOf(pq2[1]);if(pk)pq=pq2} }
    if(pk&&/^(?:день|сутки|неделю|месяц)$/.test(String(pq[2]).trim())) pk=null;   // «сколько калорий в день» — про норму, а не продукт «день» (08.12.2026)
    if(pk){
      var l=S.ask&&S.ask.q.line, selected=l&&l.fid&&actRx(dialogueData().reference).test(pq[2])&&headOk(l.fid,tokensOf(pq[2]))?l.fid:null;
      var pi=productInfo(pq[2],pk,selected);if(pi)QSET={kind:'info',parts:[pq[2]],key:pk,word:pq[1],fid:selected};return pi||notSure(pq[2]);
    }
    var pc=bare.match(/^(?:а\s+)?(?:что\s+(?:входит\s+)?в\s+состав[еа]?|какой\s+состав\s+(?:у|в)|состав|кбжу|бжу|пищевая\s+ценность)\s+(.+)$/)||bare.match(/^(?:а\s+)?(?:какая\s+|какова\s+)?(?:калорийность|энергетическая\s+ценность)\s+(?:у\s+)?(.+)$/);
    if(pc){pc[1]=pc[1].replace(actRx(dialogueData().card_request_tail),'').trim();var pci=productInfo(pc[1],'all');if(pci)QSET={kind:'info',parts:[pc[1]],key:'all'};return pci||notSure(pc[1])}
    return null;
  }
  /* ответ текстом на заданный вопрос; null — это не ответ, а новое сообщение */
  function answer(S,text,explicitReplacement){
    var a=S.ask, q=a&&a.q; if(!a||S.pend[0]!==q) return null;
    var l=q.line, t=nrm(text).trim();
    if(a.kind==='pick'&&l.methodMiss&&/^(копч[её]н|вялен)[а-я]*$/.test(norm(t))) return p(esc(l.methodMiss)+' варианта в базе нет. Выбери из предложенного или назови другой продукт.')+askHTML(S);   // «копчёный» в ответ на «Предлагаю:» — не брать первый вариант молча
    if(/^(пропусти|пропустить|не надо|не важно|неважно|забудь)/.test(t)&&(a.kind==='name'||a.kind==='what'||a.kind==='qty'||a.kind==='pick')) return tapDo(S,'skip',a.id);
    /* недостающее в списке: названное сразу следом — ответ, как на сайте («22 г ореха бурундука» → «да, фундук» — фундук 22 г);
       после любого другого сообщения строка ждёт явной замены («замени на…», кнопка в строке) и чужую еду на себя не берёт */
    if(a.kind==='name'&&inlinePhrase(S,q)&&!explicitReplacement&&q.nameTurn!==(S.turn||0)-1)return null;
    if(a.kind==='meal') return mealAnswer(S,text);
    if(a.kind==='early'){ var et=t.replace(/[,.!?]+/g,' ').replace(/\s+/g,' ').trim(), emk=mealIn(et).mk, erest=tokensOf(mealIn(et).rest.replace(/(^|\s)(это|был|была|было|да|нет|ну|в|на|сегодня|сейчас|только|что|вчера|вчерашний|вчерашняя|вчерашнее)(?=\s|$)/g,' '));
      if(erest.length) return null;   // назвал еду — это новое сообщение
      if(/(^|\s)вчера/.test(et)) return tapDo(S,'early',a.id,'yday');
      if(emk&&emk!==q.sec&&sec(emk)) return tapDo(S,'early',a.id,emk);
      if(emk===q.sec||/(^|\s)(сейчас|только что|сегодня|да)(\s|$)/.test(et)) return tapDo(S,'early',a.id,'now');
      return null }
    if(a.kind==='heavy'&&/^(да|ага|угу|верно|все верно|всё верно|так|записывай|запиши|правильно)[\s,.!]*$/.test(t)) return tapDo(S,'num',a.id,String(l.g));
    if(a.kind==='again'){ if(/^(да|ещ|еще|ага|угу)/.test(t)) return tapDo(S,'again',a.id,'1'); if(/^(нет|не|повтор)/.test(t)) return tapDo(S,'again',a.id,'0'); return null }
    if(a.kind==='name'&&(l.alts||[]).length&&ORD[t.replace(/[,.!]+$/,'')]!=null&&l.alts[ORD[t.replace(/[,.!]+$/,'')]]) return tapDo(S,'pick',a.id,String(ORD[t.replace(/[,.!]+$/,'')]));   // «В базе нет. Похожее: …» — «первый»
    if(a.kind==='pick'){ var tt0=t.replace(/^(да|ну|давай|пусть|будет)\s+/,'').replace(/[,.!]+$/,''); if(ORD[tt0]!=null&&l.alts[ORD[tt0]]) return tapDo(S,'pick',a.id,String(ORD[tt0]));
      var ws0=tokensOf(tt0);
      /* варианты готовые, а в ответ «сырая говядина» — та же говядина, только сырая */
      if(ws0.length>1&&ws0.some(function(w){ return RAWW.test(norm(w)) })&&l.alts.slice(0,3).some(function(x){ return COOKEDN.test(norm(FOODS[x].n)) })) l.alts=l.alts.map(function(x,i){ return i<3&&rawId(x)||x }).filter(function(x,i,a){ return a.indexOf(x)===i });
      var hitA=ws0.length?l.alts.slice(0,3).map(function(x,i){ return i }).filter(function(i){ return ws0.every(function(q){ return /^\d/.test(q)?words(l.alts[i]).indexOf(q)>=0:words(l.alts[i]).some(function(wd){ return sim(q,wd)>=1.8||adjStem(q)&&adjStem(q)===adjStem(wd) }) }) }):[];
      if(hitA.length===1&&!/\d\s*(г|гр|мл)/.test(tt0)) return tapDo(S,'pick',a.id,String(hitA[0]));
      /* «Торт — какой?» → «Захер»: ищем «торт захер» целиком */
      if(ws0.length&&!/\d/.test(tt0)){
        var sp0=String(l.spoken||l.name||'').trim(), cb=understand(fixes(' '+sp0+' '+tt0+' ')).lines[0], cf=cb&&(cb.fid||cb.alts[0]);
        if(cf&&covers(cf,ws0)&&related(cf,sp0.split(' ').filter(Boolean))){
          l.fid=cf; l.alts=[cf].concat((cb.alts||[]).filter(function(x){ return x!==cf })); l.st='ok'; l.noAuto=false; l.g=gramsFor(cf,l.q,l.u);
          if(needQty(l)){ l.ask='qty'; return askHTML(S) } return finish(S,resolved(S));
        }
      }
      }
    if(a.kind==='dup'){ var m=t.match(/^(да\s+)?(один|одна|одну|одно|1|два|две|2)(\s|$)/); if(!m) return null; return tapDo(S,'cnt',a.id,/^(два|две|2)$/.test(m[2])?'2':'1') }
    var yes=/^\s*(да|ага|угу|это|по-моему|по моему|кажется|наверное|вроде|думаю|точно)[\s,]/.test(nrm(text));
    /* «всего 400 г» на вопрос о весе одной штуки — общий вес */
    if(a.kind==='qty'&&l.count&&/(всего|вместе|все|всё|общ)/.test(nrm(text))){
      var tm=nrm(text).replace(',','.').match(/(\d+(?:\.\d+)?)\s*(кг|кило)?/);
      if(tm){ setTotal(l,(+tm[1])*(tm[2]?1000:1)); return finish(S,resolved(S)) }
    }
    /* «жареные, были целиком» на вопрос о весе — это уточнение продукта, а не новая еда */
    if(a.kind==='qty'||a.kind==='pick'||a.kind==='name'){
      var dw=nrm(text).replace(/[,.!]+/g,' ').replace(/(^|\s)(были|был|была|было|это|они|он|она|да|нет|ну|все|всё|там|точнее)(?=\s|$)/g,' ').trim().split(/\s+/).filter(Boolean);
      if(dw.length&&!/\d/.test(dw.join(' '))&&dw.every(function(w){ return DESCR.test(w)||PREP.test(w) })){
        var base=String(l.spoken||l.name||'').trim(), r2=understand(fixes(' '+base+' '+dw.join(' ')+' ')).lines[0];
        if(r2&&(r2.fid||r2.alts.length)){
          var cnt=l.count||null; l.fid=r2.fid||r2.alts[0]; l.alts=r2.alts.length?r2.alts:[l.fid]; l.st='ok'; l.name=r2.name; l.ask=null;
          if(cnt){ l.count=cnt; if(byPiece(l)) return finish(S,resolved(S)); l.ask='qty'; return askHTML(S) }
          if(l.explicit){ l.g=gramsFor(l.fid,l.q,l.u); return finish(S,resolved(S)) }
          if(isDrink(l.fid)) return finish(S,resolved(S));
          l.ask='qty'; return askHTML(S);
        }
      }
    }
    if(a.kind==='what'&&l.methodOnly&&l.methodWord) text=text+' '+l.methodWord;   // «Что копчёное?» → «кабанчик» = «кабанчик копчёный»
    var u=understand(fixes(nrm(text).replace(/(^|\s)(да|ага|угу|по-моему|по моему|кажется|наверное|вроде|думаю|точно)(?=[\s,.]|$)/g,' ').replace(/^[\s,.]+/,' ').replace(FILL,' ')));
    /* «пять перепелок» → «120 г»: вес одной штуки — запоминаем как свою меру продукта (как «Своя порция» в карточке) */
    if(!u.lines.length&&u.orphan&&l.fid&&l.count&&a.kind==='qty'){
      var gm=String(u.orphan).replace(',','.').match(/(\d+(?:\.\d+)?)/), gv=gm?+gm[1]:0;
      if(/(\s|^)кг|кило/.test(u.orphan)) gv*=1000;
      if(gv>0){
        if(/(всего|вместе|все|всё|общ)/.test(nrm(text))){ setTotal(l,gv); return finish(S,resolved(S)) }
        if(writeGuard()) return p('Чтобы записывать, войди в аккаунт.');
        var f1=FOODS[l.fid]; DB.units=DB.units||{}; DB.units[f1.id]=DB.units[f1.id]||{}; var cu=l.countU||'шт'; DB.units[f1.id][cu]=Math.round(gv*10)/10;
        if(String(f1.id).indexOf('bls:')===0) blsUse(f1.id);
        try{ rebuildLib() }catch(e){}
        l.q=l.count; l.u=cu; l.g=gramsFor(l.fid,l.q,cu); l.explicit=true; l.count=null;
        return finish(S,resolved(S),p('Запомнил: 1 '+esc(cu)+' «'+esc(f1.n)+'» = '+fmt(gv)+' г. Поменять или убрать — в мерах продукта, когда уточняешь запись в списке.'));
      }
    }
    if((a.kind==='waste'||a.kind==='inc')&&!u.lines.length&&u.orphan){
      var nv=+(String(u.orphan).replace(',','.').match(/\d+(?:\.\d+)?/)||[0])[0];
      if(a.kind==='waste'&&nv>l.waste){ l.whole=nv; setGrams(l,Math.round((nv-l.waste)*10)/10); return finish(S,resolved(S)) }
      if(a.kind==='inc'&&nv>l.inc.g){ setGrams(l,nv); return finish(S,resolved(S)) }
      return p('Всё ещё не сходится. Скажи вес целиком, он должен быть больше '+fmt(a.kind==='waste'?l.waste:l.inc.g)+' г.');
    }
    /* одно число с мерой или без: «200 г», «две», «стакан» */
    if(!u.lines.length&&u.orphan&&l.fid){
      var r=parseText((l.name||'продукт')+' '+u.orphan).lines[0];
      /* «съел шоколадку» — сколько? — «половину», «одну»: это о плитке целиком, а не полграмма и не грамм; дальше как после «съел половину шоколадки» и «съел одну шоколадку» (25.12.2026) */
      if(r&&r.explicit&&a.kind==='qty'&&!l.portionShare&&r.u==='г'&&r.q<=2&&!/(?:^|[\s\d])(?:г|гр|грам+[а-я]*|мл|миллилитр[а-я]*)[\s.!]*$/.test(nrm(text))){
        var own=defUnit(FOODS[l.fid]); if(own!=='г'&&own!=='мл'){ l.q=r.q; l.u=own; l.g=gramsFor(l.fid,l.q,own); l.explicit=true; return finish(S,resolved(S)) }
        if(r.q<1) l.portionShare=r.q; else { l.count=r.q; if(byPiece(l)) return finish(S,resolved(S)) }
        return askHTML(S);
      }
      if(r&&r.explicit){ l.q=r.q; l.u=r.u; l.g=gramsFor(l.fid,l.q,l.u); l.explicit=true; if(a.kind==='qty'||a.kind==='range'||a.kind==='dup'||a.kind==='heavy') return finish(S,resolved(S)) }
      return null;
    }
    if(u.lines.length!==1) return null;
    var n=u.lines[0];
    if(a.kind==='name'||a.kind==='pick'||a.kind==='what'){
      /* «да, фундук» — названо, что это. Фраза со своим количеством («400 мл бульона») — новая диктовка, а не ответ */
      if(n.explicit&&!(a.kind==='pick'&&n.fid&&l.alts.indexOf(n.fid)>=0)) return null;
      if(a.kind==='pick'&&!(n.fid&&l.alts.indexOf(n.fid)>=0)){
        var lw=String(l.name||'').split(' ').filter(Boolean), nid=n.fid||n.alts[0];
        /* другое название годится как ответ, только если предложенное не покрывало сказанного («орех бурундука» → «фундук»);
           на «Творог — какой?» слово «груша» или «американо» — уже новая еда */
        var known=l.alts.some(function(x){ return covers(x,lw) });
        if(!related(nid,lw)&&(known||u.dupSeen||!yes)) return null;
      }
      if(n.st==='pick'&&n.alts.length){ l.alts=n.alts; l.name=n.name; l.st='pick'; l.ask='pick'; l.methodMiss=n.methodMiss; l.methodOnly=null; if(n.explicit){ l.q=n.q; l.u=n.u; l.explicit=true }
        /* «Тарелка» → «— чего?» → «Суп шурпа» с выбором варианта: сказанная мера остаётся, а не порция по умолчанию (11.12.2026) */
        else if(a.kind==='what'){ var w0=parseText(n.name+' '+l.raw).lines[0]; if(w0&&w0.explicit&&w0.u){ l.q=w0.q; l.u=w0.u; l.explicit=true } }
        return askHTML(S) }
      if(n.st!=='ok'||!n.fid) return null;
      l.fid=n.fid; l.alts=n.alts; l.st='ok'; l.name=n.name; if(n.explicit){ l.q=n.q; l.u=n.u; l.explicit=true } else if(!l.explicit&&a.kind!=='what'){ l.q=n.q; l.u=n.u }
      if(a.kind==='what'&&!n.explicit){ var w=parseText(n.name+' '+l.raw).lines[0]; if(w){ l.q=w.q; l.u=w.u; l.explicit=w.explicit } }
      l.g=gramsFor(l.fid,l.q,l.u);
      if(needQty(l)){ l.ask='qty'; return askHTML(S) }
      return finish(S,resolved(S));
    }
    /* «нет, мясо перепёлки» на вопрос о весе: тот же продукт другим вариантом — меняем продукт, штуки сохраняем */
    if((a.kind==='qty'||a.kind==='range')&&!n.explicit&&(n.fid||n.alts.length)&&related(n.fid||n.alts[0],String(l.spoken||l.name||'').split(' ').filter(Boolean))){
      l.fid=n.fid||n.alts[0]; l.alts=n.alts.length?n.alts:[l.fid]; l.st='ok'; l.name=n.name;
      if(l.count&&byPiece(l)) return finish(S,resolved(S));
      if(isDrink(l.fid)){ l.q=n.q; l.u=n.u; l.g=gramsFor(l.fid,l.q,l.u); return finish(S,resolved(S)) }
      l.ask='qty'; return askHTML(S);
    }
    /* «и груша 200 г» после «…и груша»: тот же продукт, теперь с весом */
    if((a.kind==='qty'||a.kind==='range'||a.kind==='dup')&&n.explicit&&n.fid&&(n.fid===l.fid||n.name===l.name)){
      l.q=n.q; l.u=n.u; l.g=gramsFor(l.fid,l.q,l.u); l.explicit=true; return finish(S,resolved(S));
    }
    return null;
  }
  function tapDo(S,kind,id,arg){
    var a=S.ask; if(!a||a.id!==id) return null;
    var q=a.q, l=q.line;
    if(kind==='skip'){ resolved(S); return p('Пропустил.')+askHTML(S) }
    if(kind==='early'){
      var mine0=S.pend.filter(function(x){ return x===q||(x.grp&&x.grp===q.grp&&x.line.ask==='early') }), yd=null, gt0=null;
      if(arg==='yday'){ var d0=new Date(q.date+'T12:00:00'); d0.setDate(d0.getDate()-1); yd=isoOf(d0); gt0=mealTime(yd,q.sec,null) }
      else if(arg!=='now'&&!sec(arg)) return null;
      S.pend=S.pend.filter(function(x){ return mine0.indexOf(x)<0 }); S.ask=null;
      mine0.forEach(function(x){ x.line.ask=null; x.earlySet=true;
        if(yd){ x.date=yd; x.t=gt0; x.tm=false } else if(arg!=='now'){ x.sec=arg; x.line.sec=arg; x.line.meal=arg } x.secSet=true });
      var cm0=commit(S,mine0); if(cm0===false){ mine0.forEach(function(x){ x.line.ask='early'; x.earlySet=false }); S.pend=mine0.concat(S.pend); return p('Чтобы записывать, войди в аккаунт.') }
      return commitHTML(cm0)+(gt0?timeNote(gt0):'')+askHTML(S) }
    if(kind==='meal'){ if(!sec(arg)) return null;
      var mine=a.mealTargets||S.pend.filter(function(x){ return x===q||(x.grp&&x.grp===q.grp&&x.line.ask==='meal') }), gt=mealTime(q.date,arg,null);
      S.pend=S.pend.filter(function(x){ return mine.indexOf(x)<0 }); S.ask=null;
      mine.forEach(function(x){ x.line.ask=null; x.sec=arg; x.secSet=true; x.t=gt; x.tm=false });
      var cm=commit(S,mine); if(cm===false){ mine.forEach(function(x){ x.line.ask='meal'; x.secSet=false }); S.pend=mine.concat(S.pend); return p('Чтобы записывать, войди в аккаунт.') }
      return commitHTML(cm)+(gt?timeNote(gt):'')+askHTML(S) }
    if(kind==='pick'){ var fid=l.alts[+arg]; if(!fid) return null; l.fid=fid; l.st='ok'; if(l.choiceQ&&l.choiceQ[fid]){ l.q=l.choiceQ[fid].q; l.u=l.choiceQ[fid].u } l.g=gramsFor(fid,l.q,l.u);
      if(l.portionShare){
        if((FOODS[fid].por||{})['шт']>0){
          l.q=l.portionShare;l.u='шт';l.g=gramsFor(fid,l.q,l.u);l.explicit=true;
        } else {l.ask='qty';return askHTML(S)}
      }
      if(l.range&&l.range[0]!==l.range[1]){ l.ask='range'; return askHTML(S) }
      if(needQty(l)){ l.ask='qty'; return askHTML(S) } return finish(S,resolved(S)) }
    if(kind==='num'){ if(!Number.isFinite(+arg)||+arg<=0)return null; setGrams(l,+arg); return finish(S,resolved(S)) }
    if(kind==='unit'){ var f=FOODS[l.fid]; l.q=1; l.u=defUnit(f); l.g=gramsFor(l.fid,1,l.u); l.explicit=true; return finish(S,resolved(S)) }
    if(kind==='cnt'){ var f2=FOODS[l.fid], u2=l.u||defUnit(f2); l.q=+arg; l.u=u2; l.g=gramsFor(l.fid,l.q,u2); l.explicit=true; return finish(S,resolved(S)) }
    if(kind==='again'){ var mine=S.pend.filter(function(x){ return x.line.ask==='again' }); S.pend=S.pend.filter(function(x){ return x.line.ask!=='again' }); S.ask=null;
      if(arg==='0') return p('Хорошо, повтор не записываю.')+askHTML(S);
      mine.forEach(function(x){ x.line.ask=null }); var c=commit(S,mine); return c===false?p('Чтобы записывать, войди в аккаунт.'):commitHTML(c)+askHTML(S) }
    return null;
  }

  /* ── вопросы о записанном ── */
  /* вопрос о составе продукта: «сколько сахара в шоколаде», «калорийность гречки», «что в составе сникерса».
     Вещество — из списка веществ Meal (substances.js), значение — из карточки продукта (как на экране продукта).
     Тема «состав продукта», ступень 1 (Астамур 22.11.2026). В дневник ничего не идёт. */
  var SUB_STEM=[[/^(калори|ккал|энерги|калорийн)/,'kcal'],[/^(белк|белок|протеин)/,'prot'],[/^жир/,'fat'],[/^углевод/,'carb'],
    [/^сахар(?:а|ов|у|ом|е|ы)?$/,'sug'],[/^клетчат/,'fib'],[/^(соль|соли|солей)$/,'salt'],[/^вод[аыу]$/,'water'],[/^алкогол/,'alc'],[/^кофеин/,'caf'],
    [/^(?:бета-?)?каротин(?!оид)/,'bcar'],[/^ретинол/,'ret'],[/^ликопин/,'lyc'],[/^триптофан/,'trp']];   // формы витаминов и то, из чего они получаются (22.12.2026)
  var VIT_LETTER={'а':'A','a':'A','б':'B','b':'B','с':'C','ц':'C','c':'C','д':'D','d':'D','е':'E','e':'E','к':'K','k':'K'};
  function substanceOf(words){
    var w=String(words||'').replace(/[?!.,]+/g,' ').replace(/\s+/g,' ').trim(); if(!w) return null;
    var ws=w.split(' ');
    if(/^б12$/.test(w)) w='витамин b12';
    if(/^бета[\s-]+каротин\S*$/.test(w)) return 'bcar';
    if(ws.length===1){ var hit=SUB_STEM.filter(function(s){ return s[0].test(ws[0]) })[0]; if(hit) return hit[1] }
    var HS=typeof HappySubstances!=='undefined'?HappySubstances:null; if(!HS) return null;
    /* «витамина с», «витамин д3» → «Витамин C», «Витамин D» */
    w=w.replace(/(\s)(б|b)\s+(\d{1,2})$/,'$1$2$3').replace(/^(витамин\S*\s+)(?:пп|pp)$/,'$1b3');   // «витамина б 3», «витамин PP» — B3 (24.11.2026)
    var vm=w.match(/^витамин\S*\s+([а-яa-z])(\d*)$/);
    if(vm&&VIT_LETTER[vm[1]]==='B'&&vm[2]&&HS.get('b'+vm[2])) return 'b'+vm[2];   // «витамин B1» — в списке «B1 — тиамин» (05.12.2026)
    if(vm&&VIT_LETTER[vm[1]]){ var vx=HS.exact('Витамин '+VIT_LETTER[vm[1]]+(VIT_LETTER[vm[1]]==='B'?vm[2]:'')); if(vx) return vx.key }
    var ex=HS.exact(w); if(ex) return ex.key;
    /* «железа», «магния», «омеги 3»: каждое слово — начало слова в названии вещества */
    var st=ws.map(function(x){ return x.replace(/(ов|ей|ия|ии|ою|ой|а|ы|и|у|е)$/,'') }).filter(function(x){ return x.length>=3||/^\d+$/.test(x) });
    if(!st.length||st.length!==ws.length) return null;
    var c=HS.fields.filter(function(f){ var tw=HS.norm(f.title).split(' ');
      return tw.length>=st.length&&st.every(function(s){ return tw.some(function(x){ return x.indexOf(s)===0 }) }) });
    if(c.length===2&&c.every(function(f){ return /^b3/.test(f.key) })) return 'b3';   // «ниацина»: обе строки B3 (productInfo)
    if(c.length>1) c=c.filter(function(f){ return HS.norm(f.title).split(' ').length===st.length });
    return c.length===1?c[0].key:null;
  }
  function productFood(text){
    var u; FILLOK=false; try{ u=core(fixes(' '+text+' ')) }catch(e){ return null }
    var l=u&&u.lines.length===1?u.lines[0]:null; if(!l) return null;
    /* «сколько калорий в говядине» — о той же готовой говядине, что и запись «говядина» */
    if(SP&&!l.fid&&l.ask==='pick'&&!l.noAuto&&l.alts[0]){ l.fid=l.alts[0]; l.st='ok'; methodFix(l,String(l.name||'').split(' ').filter(Boolean)) }
    var id=l.fid||(l.ask==='pick'&&!l.noAuto?l.alts[0]:null); if(!id||!FOODS[id]) return null;
    var f=(typeof MealProducts!=='undefined'&&MealProducts.forItem)?(MealProducts.forItem({fid:id},FOODS,DB)||FOODS[id]):FOODS[id];
    var g=100; if(l.explicit&&l.q>0){ var g1=l.fid===id&&l.g>0?l.g:gramsFor(id,l.q,l.u); if(g1>0) g=g1 }
    return {id:id,f:f,g:g};
  }
  function subVal(f,key){
    try{ if(typeof MealProducts!=='undefined') return MealProducts.value(f,key,typeof blsVal==='function'?blsVal:null) }catch(e){}
    var M={kcal:'k',prot:'p',fat:'f',carb:'c'}; return M[key]&&typeof f[M[key]]==='number'?f[M[key]]:null;
  }
  function subAmount(v,unit){ return fmt(v)+' '+unit }
  /* число для человека, как в карточке продукта: из таблицы, а готового нет — посчитанное из форм (nutrient-forms.js) */
  function subCard(f,key){ return window.MealForms?MealForms.card(f,key,typeof blsVal==='function'?blsVal:null).v:subVal(f,key) }
  /* число в счёте нормы, как в журнале: каротин и триптофан уже пересчитаны */
  function formVal(f,key){ return window.MealForms?MealForms.day(f,key,typeof blsVal==='function'?blsVal:null):subVal(f,key) }
  /* Короткое пояснение о формах после числа (Астамур 22.12.2026: «объяснить человеку коротко про эквиваленты, а не просто выдавать их за один витамин»).
     get(ключ) — сколько формы в еде за день или в порции, v — число ответа, low — меньше нормы, food — ответ о продукте. Тексты — nutrient_forms словаря. */
  function formT(k,o){ return actT(((window.HappyMealSpeechData||{}).nutrient_forms||{})[k],o||{}) }
  function formShare(x){ return x>=0.97?'Всё это':x>=0.8?'Почти всё это':x>=0.5?'Больше половины':'Часть' }
  function formSay(id,get,v,low,food){
    var M=window.MealForms; if(!M||!(v>0)) return '';
    function q(k){ var x=null; try{ x=get(k) }catch(e){} return x>0?x:0 }
    function to(k){ return q(k)*M.gives(k).k }
    var x, r;
    if(id==='vA'){
      var b=to('bcar'), o=to('acar')+to('bcry')+to('carx'), norm=food?q('vA'):v; r=q('ret'); x=b+o;
      if(x<norm*0.1) return food&&r>=norm*0.9?formT('ret'):'';
      if(food) return formT('vA_food',{share:formShare(x/norm)})+(norm-v>=Math.max(1,v*0.02)?' '+formT('vA_norm',{x:nutrNum(norm)}):'');
      var list=[['vA_bcar',b],['vA_other',o],['vA_ret',r]].filter(function(y){ return y[1]>=Math.max(1,v*0.02) }).map(function(y){ return formT(y[0],{x:nutrNum(y[1])}) });
      return formT('vA',{share:formShare(x/v),list:list.join(', ')});
    }
    if(id==='bcar'){ x=to('bcar'); if(x<1) return ''; var a=q('vA'), m=food?null:nutrMeta('vA'); return m&&m.norm&&a?formT('bcar',{x:nutrNum(x),a:nutrNum(a),n:fmt(m.norm)}):formT('bcar_food',{x:nutrNum(x)}) }
    if(id==='b3ne'){ r=q('b3'); x=v-r; return r&&x>=Math.max(0.05,v*0.03)?formT('b3ne',{x:nutrNum(r),t:nutrNum(x)}):'' }
    if(id==='vD'){ x=q('vD2'); return x>=0.1?formT('vD',{x:nutrNum(x)}):'' }
    if(id==='vE'){ x=q('gtoc'); return low&&x>=1?formT('vE',{x:nutrNum(x)}):'' }
    if(id==='vK'){ x=q('vK2'); return x>=1?formT('vK',{x:nutrNum(x)}):food?'':formT('vK_solo') }
    if(id==='b9'){ x=q('fola'); return x>=5?formT('b9',{x:nutrNum(x)}):'' }
    if(id==='epadha'){ x=q('ala3'); return low&&x>=0.1?formT('epadha',{x:nutrNum(x)}):'' }
    if(id==='ala3') return food?formT('ala3'):'';
    if(id==='n3') return food&&q('ala3')>=v*0.8?'Это растительная омега-3. '+formT('ala3'):'';
    return '';
  }
  /* «хватает ли мне омега-3»: у растительной и у рыбной свои нормы — почему их две, одной строкой под обеими */
  function omegaTwo(hit){ var ids=hit.map(function(e){ return e.id }); return ids.indexOf('ala3')>=0&&ids.indexOf('epadha')>=0?p(esc(formT('omega_two'))):'' }
  /* Вопросы о самих формах: «бета-каротин это витамин A?», «чем отличается D2 от D3», «льняное масло заменит рыбу по омега-3?»,
     «398 % витамина A — это не много?». Слова и тексты — nutrient_form_topics словаря; число за сегодня — из дневника, если оно есть. */
  function formAsk(raw){
    var C=(window.HappyMealSpeechData||{}).nutrient_form_topics; if(!C) return null;
    var o=nrm(raw).trim().replace(/[?!.,…\s]+$/,'').replace(/[,?!:«»"()—–]/g,' ').replace(/\s+/g,' ').trim(), has=function(s){ return actRx(s).test(o) };
    if(!o||has(C.not)) return null;
    var T=C.topics.filter(function(t){ return has(t.ask||C.ask)&&!(t.not&&has(t.not))&&t.all.every(has)&&(!t.any||t.any.some(has)) })[0]; if(!T) return null;
    var add='', d=null; if(T.today&&BLS_ST==='ok'&&typeof jrCompute==='function'){ try{ d=jrCompute({a:todayISO(),b:todayISO()}) }catch(x){} }
    if(d&&!d.empty&&window.MealForms){
      var v=d.v, at=function(k){ return (v[k]||0)*MealForms.gives(k).k }, n={ret:v.ret,caro:at('bcar')+at('acar')+at('bcry')+at('carx'),b3:v.b3,trp:v.b3!=null&&v.b3ne!=null?v.b3ne-v.b3:null}, need=(T.today.match(/\{(\w+)\}/g)||[]).map(function(k){ return k.slice(1,-1) });
      if(need.every(function(k){ return n[k]>=1 })){ need.forEach(function(k){ n[k]=nutrNum(n[k]) }); add=actT(T.today,n) }
    }
    return p(esc(actT(T.text,{today:add})))+'<p class="mlHint">Это справка, в дневник ничего не записал.</p>';
  }
  /* продукт в вопросе не узнан однозначно: ничего не записываем и в недостающее не кладём */
  /* продукт есть в платном каталоге, который человек не купил: сказать об этом и дать кнопку «Открыть» (17.12.2026, Астамур: «надо было мне сказать»).
     Покупку бот не делает — только открывает каталог. Названия — из витрины магазина (catalog-preview.js), состав без покупки не показываем */
  var PAID_CAT={game:['GAME','Дичь'],desserts:['DESSERT','Десерты мира'],uzbek:['UZBEK','Узбекская кухня'],preserves:['PRESERVE','Сладкие заготовки']};
  function paidHit(name){
    try{
      var P=window.MealCatalogPreview, HC=window.HappyCollections; if(!P||!HC||!HC.isPurchased) return null;
      var ws=norm(String(name||'')).split(/[^а-яёa-z]+/).filter(function(w){ return w.length>=4&&!/^(мясо|мяса|филе|грудк|жарен|варен|туш[её]н|копч|сыр[оа][йяе]|запеч|кбжу|состав|белк|калори)/.test(w) }).map(function(w){ return w.slice(0,Math.max(4,w.length-2)) });
      if(!ws.length) return null;
      for(var k in PAID_CAT){ var c=P[k]; if(!c||!c.foods||HC.isPurchased(PAID_CAT[k][0])) continue;
        var hit=c.foods.filter(function(f){ var nw=norm(f.name).split(/[^а-яёa-z]+/); return ws.every(function(s1){ return nw.some(function(x){ return x.indexOf(s1)===0 }) }) });
        if(hit.length) return {id:PAID_CAT[k][0],cat:PAID_CAT[k][1],food:hit[0].name,n:hit.length} }
    }catch(e){}
    return null;
  }
  function paidHTML(h,heard){ return p('Есть в каталоге «'+esc(h.cat)+'»: «'+esc(h.food)+'»'+(h.n>1?' и ещё '+(h.n-1):'')+'. Каталог платный, у тебя он пока не куплен — после покупки бот будет записывать и считать по нему.')+chips([['shop:'+h.id,'Открыть «'+h.cat+'»']]) }
  function notSure(text){ var ph=paidHit(text); if(ph) return paidHTML(ph,text)+'<p class="mlHint">Это вопрос о составе. В дневник ничего не записал.</p>'; return p('Не понял, какой продукт: «'+esc(String(text).trim())+'». Скажи точнее, например «говяжья печень» или «молочный шоколад».')+'<p class="mlHint">Это вопрос о составе. В дневник ничего не записал.</p>' }
  function infoPortion(text,selected,portionGrams){
    var C=window.HappyMealSpeechData.question_wording, serving=nrm(text).trim();
    var one=actRx(C.single_piece).exec(serving), rest=one?one[1]:serving;
    var measure=Object.keys(C.measures).find(function(w){return rest.indexOf(w+' ')===0});
    var pf=productFood(measure?rest.slice(measure.length+1):one?rest:text);
    if((one||measure)&&pf){
      var food=FOODS[pf.id], unit=measure?C.measures[measure]:'шт';
      var weight=(food.por&&food.por[unit])||(SP&&SP.group(food,unit));
      pf.g=weight>0?weight:100;
    }
    var reference=portionData.diary_question.reference_foods[serving];
    if(!selected&&reference&&BLS_BY[reference]) selected=bindTmp(reference);
    if(!selected)return pf;
    var selectedFood=(typeof MealProducts!=='undefined'&&MealProducts.forItem?MealProducts.forItem({fid:selected},FOODS,DB):null)||FOODS[selected];
    return selectedFood?{id:selected,f:selectedFood,g:portionGrams||(pf?pf.g:100)}:null;
  }
  function productInfo(text,key,selected,portionGrams){
    var C=window.HappyMealSpeechData.question_wording, serving=nrm(text).trim();
    var pf=infoPortion(text,selected,portionGrams);if(!pf)return null;
    var title=nrm(FOODS[pf.id].n).trim(), ingredient=actRx(C.dish_ingredient).exec(serving);
    if(ingredient){
      var head=title.split(/[,;(]/)[0].trim(), stem=stemOf(ingredient[1]);
      if(head.indexOf(' ')<0&&head.indexOf(stem)===0&&serving.slice(0,ingredient.index).indexOf(stem)<0)
        return notSure(text);
    }
    // Вопрос явно задаёт способ приготовления. У подобранной карточки он должен совпасть.
    if(actRx(C.no_added_salt).test(serving)&&!actRx(C.no_added_salt).test(title)) return notSure(text);
    var f=pf.f, g=pf.g, name=esc(FOODS[pf.id].n)+', '+fmt(g)+' г';
    var HINT='<p class="mlHint">'+(isOwn(pf.id)?'Это твой продукт, данные в нём твои.':'Это справка из базы.')+' В дневник ничего не записал.</p>';
    if(key&&key!=='all'&&['kcal','prot','fat','carb'].indexOf(key)<0){
      var sx=typeof HappySubstances!=='undefined'?HappySubstances.get(key):null; if(!sx) return null;
      /* B3 одним ответом (Астамур 22.12.2026): сколько готового ниацина и сколько организм делает из триптофана; триптофана в базе нет — только ниацин */
      var part=function(k){ var y=formVal(f,k); return y==null?null:y*g/100 };
      if(key==='b3'||key==='b3ne'){ var ready=part('b3'), whole=subCard(f,'b3ne'); whole=whole==null?null:whole*g/100;
        if(ready==null&&whole==null) return p(name+': витамин B3 — в базе нет данных для этого продукта.')+HINT;
        return p(name+': витамин B3 <b>'+subAmount(whole==null?ready:whole,'мг')+'</b>.')+p(esc(whole==null?formT('b3_only'):formSay('b3ne',part,whole)))+HINT }
      var v=subCard(f,key), lab=sx.title.replace(/,\s*всего$/,''); if(!/^[A-Z]\d/.test(lab)) lab=lab.charAt(0).toLowerCase()+lab.slice(1);
      if(v==null) return p(name+': '+esc(lab)+' — в базе нет данных для этого продукта.')+HINT;
      var fn=formSay(key,part,v*g/100,true,true);
      return p(name+': '+esc(lab)+' <b>'+subAmount(v*g/100,sx.unit)+'</b>')+(fn?p(esc(fn)):'')+HINT;
    }
    if(portionGrams&&key&&key!=='all'){
      var macro={kcal:['калории','ккал'],prot:['белок','г'],fat:['жир','г'],carb:['углеводы','г']}[key];
      if(macro){
        var per100=subVal(f,key);
        return p(name+': '+macro[0]+' — '+(per100==null?'в базе нет данных для этого продукта':subAmount(key==='kcal'?Math.round(per100*g/100):per100*g/100,macro[1]))+'.')+HINT
      }
    }
    var s=sumOf([{fid:pf.id,g:g,q:g,u:'г'}]); if(!(s.k>0)&&!(s.p>0)&&!(s.c>0)&&subVal(f,'kcal')==null) return null;   // у чая без сахара в базе честный ноль
    var more='';
    if(key==='all'){
      more=[['sug','Сахара'],['fib','Клетчатка'],['salt','Соль']].map(function(x){ var v=subVal(f,x[0]); return v==null?'':' · '+x[1]+' '+fmt(v*g/100)+' г' }).join('');
    }
    /* пустое в базе — «нет данных», а не 0: раньше «У 0 г» выходило и там, где углеводов в базе просто нет (0 — только где в базе стоит 0) */
    function mac(k,t){ var v=subVal(f,k); return t+' '+(v==null?'нет данных':fmt(v*(g/100))+' г') }
    var kc=subVal(f,'kcal');
    return p(name+': <b>'+(kc==null?'калории — нет данных':Math.round(kc*(g/100))+' ккал')+'</b>')+'<p class="mbSum">'+mac('prot','Б')+' · '+mac('fat','Ж')+' · '+mac('carb','У')+more+'</p>'+HINT;
  }
  /* цель и остаток за день — из «Целей на день» и записей дня, как кольцо на главном экране. Тема «цель и остаток», ступень 1 (Астамур 22.11.2026) */
  var GOAL_M=[['k','Калории','ккал'],['p','Белки','г'],['f','Жиры','г'],['c','Углеводы','г'],['fib','Клетчатка','г']];
  function goalNum(k){ return typeof goalOf==='function'?goalOf(k):0 }
  function dayEaten(){ var d=curDate, it=day(d).items; try{ return intakeSum(it,typeof supplementRows==='function'?supplementRows(d):[]) }catch(e){ return sumOf(it) } }
  function goalKindTxt(){
    try{ if(typeof HappyGoals==='undefined') return ''; var g=HappyGoals.weightGoal(DB.goalVersions||[],curDate); if(!g) return '';
      return HappyGoals.LABELS[g.kind]+(g.targetKg&&(g.kind==='loss'||g.kind==='gain')?', желаемый вес '+fmt(g.targetKg)+' кг':'') }catch(e){ return '' }
  }
  var GOAL_HINT='<p class="mlHint">Поменять — «Настройки» → «Цели на день». В дневник ничего не записал.</p>';
  /* целей нет — кнопка мастера целей в чате (bot-goals.js) */
  function goalSetChip(){ return typeof MealBotSteps!=='undefined'&&MealBotSteps.flow('goals')?chips([['st:goals:@start','Настроить цель в чате']]):'' }
  function goalInfo(why){
    var kind=goalKindTxt(); kind=kind&&kind.charAt(0).toLowerCase()+kind.slice(1); var rows=GOAL_M.filter(function(m){ return goalNum(m[0])>0 }).map(function(m){ return m[1]+' '+fmt(goalNum(m[0]))+' '+m[2] });
    if(!kind&&!rows.length) return (why?p('Цвет полосок зависит от нормы дня, а она пока не задана.'):'')+p('Цели на день пока не заданы.')+'<p class="mlHint">Задать — «Настройки» → «Цели на день». В дневник ничего не записал.</p>'+goalSetChip();
    var goal=p((kind?'Цель: <b>'+esc(kind)+'</b>.':'Цель веса не выбрана.')+(rows.length?' В день: '+esc(rows.join(' · ')).toLowerCase().replace(/^./,function(c){ return c.toUpperCase() })+'.':'')),
      col=p('Цель веса меняет только норму калорий. Цвет полосок от неё не зависит: полоска темнеет, когда съеденное подходит к норме, а значок ⚠ в журнале веществ — только у того, что стоит ограничивать (сахар, соль и т. п.), когда его больше нормы.');
    return (why?col+goal:goal+col)+GOAL_HINT;
  }
  /* «какой у меня целевой вес» — желаемый вес из цели веса; нет его — прямо и кнопка целей (З32, 14.12.2026) */
  function targetWeightInfo(){
    var W=window.HappyMealSpeechData.question_wording, g=null;
    try{ g=typeof HappyGoals!=='undefined'&&HappyGoals.weightGoal(DB.goalVersions||[],curDate) }catch(e){ g=null }
    if(g&&g.targetKg&&(g.kind==='loss'||g.kind==='gain')) return p(esc(actT(W.target_has,{kg:fmt(g.targetKg),kind:HappyGoals.LABELS[g.kind].toLowerCase()})))+GOAL_HINT;
    return p(esc(W.target_none))+canBtn('goals');
  }
  function goalLeft(k){
    var m=GOAL_M.filter(function(x){ return x[0]===k })[0]||GOAL_M[0], g=goalNum(m[0]);
    if(!(g>0)) return p('Норма: '+m[1].toLowerCase()+' в день пока не задана.')+'<p class="mlHint">Задать — «Настройки» → «Цели на день». В дневник ничего не записал.</p>'+goalSetChip();
    var s=dayEaten(), v=m[0]==='fib'?null:s[m[0]], when=curDate===todayISO()?'сегодня':'за этот день';
    if(m[0]==='fib'){ try{ v=typeof dayFib==='function'?dayFib(day(curDate).items):null }catch(e){ v=null } }
    if(v==null) return p('Норма: '+m[1].toLowerCase()+' '+fmt(g)+' '+m[2]+' в день. Сколько съедено '+when+' — посчитать не могу: у части записей нет данных.')+GOAL_HINT;
    var left=g-v, r=m[0]==='k'?Math.round:function(x){ return Math.round(x*10)/10 };
    return p(m[1]+': норма '+fmt(g)+' '+m[2]+' в день, съедено '+when+' '+fmt(r(v))+' '+m[2]+'.')+
      p(left>=0?'Осталось <b>'+fmt(r(left))+' '+m[2]+'</b>.':'<b>Больше нормы на '+fmt(r(-left))+' '+m[2]+'</b>.')+GOAL_HINT;
  }
  function goalKey(w){ var hit=SUB_STEM.filter(function(s){ return s[0].test(w||'') })[0], k=hit&&{kcal:'k',prot:'p',fat:'f',carb:'c',fib:'fib'}[hit[1]]; return k||null }
  function goalAsk(b){
    /* «у меня», «мне», «моя» не меняют смысла вопроса; «мне» и «у меня» к этому месту уже заменены пометкой ⊙ */
    var w=(' '+b.replace(/[?!.,⊙]+/g,' ')+' ').replace(/ (?:у меня|у него|мне|моя|мой|мои)(?= )/g,' ').replace(/\s+/g,' ');
    /* «сколько мне осталось калорий», «сколько ещё можно съесть», «остаток белка», «сколько белка осталось» */
    var lm=w.match(/^ (?:а )?(?:сколько|какой|каков) (?:еще |ещё )?(?:(\S+) )?(?:еще |ещё )?(?:осталось|остается|остаётся|остаток|можно съесть|могу съесть|можно)(?: (\S+))?/)||w.match(/^ (?:а )?(?:остаток|осталось) (\S+)?/);
    if(lm){ var k=goalKey(lm[1])||goalKey(lm[2]); if(k||!lm[1]&&(!lm[2]||/^(съесть|сегодня|до|на|в|за)$/.test(lm[2]))) return goalLeft(k||'k') }
    /* «какая у меня норма калорий», «моя норма белка», «норма калорий» */
    var nm=w.match(/^ (?:а )?(?:какая |какова |сколько )?(?:дневная |суточная )?норма (\S+)/);
    if(nm&&goalKey(nm[1])) return goalLeft(goalKey(nm[1]));
    if(/^ (?:а )?(?:какая |какова )?(?:дневная |суточная )?норма $/.test(w)) return goalLeft('k');
    /* «какая у меня цель», «какие у меня настройки цели», «похудение или набор», «почему красное» */
    /* «посчитай калории», «рассчитай мою норму», «сколько мне калорий в день» — норма и остаток; нормы нет — кнопка мастера целей (08.12.2026) */
    if(/^ (?:а )?(?:посчитай|рассчитай|расчитай|подсчитай|сосчитай) (?:мою )?(?:калории|ккал|норму(?: калорий| ккал)?)(?: на день| в день)? $/.test(w)||/^ (?:а )?сколько (?:нужно |надо )?калорий(?: в день| на день)? $/.test(w)) return goalLeft('k');
    /* «покажи настройки» — это экран (справка «Настройки»), а не цели (08.12.2026): здесь только «настройки цели» */
    if(/(^| )(какая|какие|какой|что за|покажи) (цель|цели|настройк\S* цел\S*)( |$)/.test(w)&&!/(рецепт|готов)/.test(w)) return goalInfo();
    if(/настройк|цел[ьи]/.test(w)&&/(похуд|потолст|набор|снижени|рекомпоз|репозиц|поддержан)/.test(w)) return goalInfo();
    if(/(^| )почему .*(красн|оранжев|темн|треугол|значок)/.test(w)) return goalInfo(true);
    return null;
  }
  /* Meal 33.36 · вопросы о веществах за день: «сколько клетчатки я сегодня съел», «хватает ли мне железа», «чего мне не хватает».
     Съеденное — тем же расчётом, что журнал (jrCompute), норма — своя из «Целей на день» или рекомендуемая, как в журнале.
     Слова веществ и обычные продукты-источники — в словаре (bot/household-ru.js, nutrient_sources). В дневник ничего не идёт.
     Вопрос о продукте («сколько клетчатки в гречке») сюда не попадает: его разбирает productInfo. Астамур 22.11.2026 15:59. */
  var NUTR=null;
  function nutrList(){
    if(NUTR) return NUTR;
    var D=window.HappyMealSpeechData; NUTR=((D&&D.nutrient_sources)||[]).map(function(e){ try{ return {id:e.id,title:e.title,gen:e.gen||e.title,group:e.group,re:new RegExp('(?:^|[^а-яa-z])(?:'+e.said+')'),sources:e.sources||[]} }catch(x){ return null } }).filter(Boolean);
    return NUTR;
  }
  /* вещества только для вопроса «сколько X за день» (словарь nutrient_day_only): кофеин, теобромин, селен, холин (Астамур, 02.12.2026).
     Их указывают не все базы, поэтому «нет данных у N % еды» здесь обманывает: у хлеба кофеина и не должно быть.
     likely — слова в названиях продуктов, где вещество ждут (кофе, чай, шоколад), целиком; unless — где его всё же нет (травяной чай, цикорий):
     бот называет только такие записи без данных.
     Нет likely — честное «данные есть у N из M записей». В «где много», сравнения и «чего не хватает» эти вещества не входят. */
  var NUTR_X=null;
  function nutrDayOnly(){
    if(NUTR_X) return NUTR_X;
    var D=window.HappyMealSpeechData; NUTR_X=((D&&D.nutrient_day_only)||[]).map(function(e){ try{ return {id:e.id,title:e.title,gen:e.gen||e.title,group:'etc',dayOnly:true,re:new RegExp('(?:^|[^а-яa-z])(?:'+e.said+')'),likely:e.likely?new RegExp('(?:^|[^а-яa-z])(?:'+e.likely+')(?=[^а-яa-z]|$)'):null,unless:e.unless?new RegExp(e.unless):null,sources:[]} }catch(x){ return null } }).filter(Boolean);
    return NUTR_X;
  }
  function nutrCover(r,e){
    var known=0, all=0, names=[], key=typeof JR_BLS!=='undefined'?JR_BLS[e.id]:null;
    Object.keys(DB.days||{}).forEach(function(d){ if(d<r.a||d>r.b) return; ((DB.days[d]||{}).items||[]).forEach(function(x){
      var f=MealProducts.forItem(x,FOODS,DB); if(!f||f.supplement) return; all++;
      if(key&&!Array.isArray(key)&&MealProducts.value(f,key,blsVal)!=null){ known++; return }
      var nm=nrm(f.n); if(e.likely&&e.likely.test(nm)&&!(e.unless&&e.unless.test(nm))&&names.indexOf(f.n)<0) names.push(f.n) }) });
    return {known:known,all:all,names:names};
  }
  /* чья норма: под пол, возраст и вес из профиля (nutrient-norms.js) или общая для взрослых (Астамур 20.12.2026) */
  function normWho(){ var w=window.MealNorms?MealNorms.who():null; return w&&w.personal&&w.label?w:null }
  function normFor(){ var w=normWho(); return w?' ('+w.label+')':' (общий ориентир для здоровых взрослых)' }
  function normNote(C){ var w=window.MealNorms?MealNorms.who():null;   // C — food_facts словаря
    if(w&&w.child) return C.norm_note_child||C.norm_note;
    return w&&w.personal?(C.norm_note_own||C.norm_note):(C.norm_note+' '+(C.norm_note_profile||'')).trim() }
  /* src — откуда нормы в ответе (EFSA, ВОЗ): источник называется всегда (Астамур 22.12.2026) */
  function normTail(src){
    var c=window.MealNorms&&MealNorms.who(), w=normWho(), by=src&&src.length?' ('+esc(src.join(', '))+')':'';
    if(c&&c.child) return ' Нормы — для взрослых'+by+', детям точнее скажет педиатр.';
    if(!w) return ' Нормы общие для взрослых'+by+': укажи в профиле пол и дату рождения, посчитаю под тебя.';
    return ' Нормы — '+w.label+by+'.'+(w.sex==='female'&&!(w.age>50)?' При беременности и кормлении грудью они другие.':'');
  }
  /* id словаря → id журнала: в журнале p — фосфор, в словаре p — белок, поэтому фосфор в словаре называется ph (22.12.2026) */
  function nutrJr(id){ return id==='ph'?'p':id }
  /* съеденное и доля еды без данных — по id словаря; у белка своя доля, а не доля фосфора */
  function nutrGot(d,id){
    if(id==='p') return {v:d.mac.p,miss:d.items&&d.missingMacros?(d.missingMacros.p||0)/d.items:0,who:[]};
    var k=nutrJr(id); return {v:id==='fib'?d.mac.fib:d.v[k],miss:(d.miss&&d.miss[k])||0,who:(d.missN&&d.missN[k])||[]};
  }
  function nutrMeta(id){
    if(window.MealNorms) MealNorms.apply();
    var mac=(typeof JR_MAC!=='undefined'?JR_MAC:[]).filter(function(x){ return x.id===id })[0];
    if(mac){ var own=parseFloat(String((DB.goals||{})[id]||'').replace(',','.')); return {u:mac.u,norm:own>0?own:mac.rec,own:own>0,lim:false,src:mac.src||''} }
    var n=typeof JR_N!=='undefined'?JR_N[nutrJr(id)]:null; return n?{u:n.u,norm:n.rec!=null?n.rec:null,own:false,lim:!!n.lim,src:n.src||''}:null;
  }
  function nutrSrcVal(code,id){
    if(id==='p') return blsVal(code,'prot'); if(id==='fib') return blsVal(code,'fib');
    if(window.MealForms&&/^(?:vA|bcar|b3ne)$/.test(id)) return MealForms.day({id:'bls:'+code,b:code},id,blsVal);   // рядом стоит норма — число в её счёте
    var k=typeof JR_BLS!=='undefined'?JR_BLS[nutrJr(id)]:null; if(!k) return null;
    if(Array.isArray(k)){ var s=null; k.forEach(function(x){ var v=blsVal(code,x); if(v!=null) s=(s||0)+v }); return s }
    return blsVal(code,k);
  }
  function nutrSources(e,u,n){
    var out=[]; e.sources.forEach(function(code){ if(!BLS_BY[code]) return; var v=nutrSrcVal(code,e.id); if(v==null||!(v>0)) return; out.push([v,code]) });
    out=out.slice(0,n+1).sort(function(a,b){ return b[0]-a[0] }).slice(0,n).map(function(x){ var nm=blsName(x[1]); return esc(nm.charAt(0).toLowerCase()+nm.slice(1))+' — '+nutrNum(x[0])+'\u00a0'+u });
    return out.length?'Где много: '+out.join('; ')+' (на 100 г).':'';
  }
  /* «где много железа», «чем добрать белок», «что богато витамином C» (решение Астамура 25.11.2026 «да»).
     Ответ — короткий список обычных источников из словаря (nutrient_sources), числа на 100 г — из базы; продукт без данных не показывается.
     Ниже — норма в день и, если за день есть записи, сколько уже съедено. Слова вопроса — в словаре (nutrient_where). В дневник ничего не идёт.
     Блюдо и рецепт, замена, сравнение двух продуктов сюда не попадают. */
  var NW=null;
  function nwRe(){
    if(NW) return NW;
    var W=(window.HappyMealSpeechData||{}).nutrient_where; if(!W) return NW={};
    NW={}; ['ask','rich','strong','other','medical','not'].forEach(function(k){ try{ NW[k]=new RegExp(W[k]) }catch(x){} });
    return NW;
  }
  var NW_VIT=['vA','vD','vC','vE','b12','b9'], NW_MIN=['fe','ca','mg','zn','k','i'];
  function whereOne(e,n,off,exclude){
    var m=nutrMeta(e.id); if(!m) return '';
    var rows=[]; e.sources.forEach(function(code){ if(!BLS_BY[code]||exclude&&actRx(exclude).test(code)) return; var v=nutrSrcVal(code,e.id); if(v==null||!(v>0)) return; rows.push([v,code]) });
    if(!rows.length) return '';
    rows.sort(function(a,b){ return b[0]-a[0] });
    off=off||0; if(off){ rows=rows.slice(off); if(!rows.length) return '' }
    var top=n>0?Math.min(n,rows.length):Math.min(8,rows.length);
    var h=p(off?'<b>Ещё, где много '+esc(e.gen)+'</b> (на 100 г):':n>0?'<b>'+top+' '+esc(whereProd(top))+', где много '+esc(e.gen)+'</b> (на 100 г):':'<b>Где много '+esc(e.gen)+'</b> (на 100 г):')+'<p class="mbSum">'+rows.slice(0,top).map(function(x){ var nm=blsName(x[1]); return esc(nm.charAt(0).toLowerCase()+nm.slice(1))+' — '+nutrNum(x[0])+' '+esc(m.u) }).join('<br>')+'</p>';
    var t='';
    if(m.norm) t='Норма в день — '+fmt(m.norm)+' '+esc(m.u)+(m.own?' (твоя цель)':exclude?normFor():'')+'.';
    if(typeof jrCompute==='function'){ var d=null; try{ d=jrCompute({a:curDate,b:curDate}) }catch(x){}
      if(d&&!d.empty){ var got=nutrGot(d,e.id), v=got.v, miss=got.miss, wd=curDate===todayISO()?'Сегодня':'За этот день';
        if(v!=null) t+=' '+wd+' по дневнику у тебя '+nutrNum(v)+' '+esc(m.u)+(m.norm?' ('+Math.round(v/m.norm*100)+' %)':'')+(miss>=0.05?', но у части еды нет данных — на самом деле больше':'')+'.' } }
    if(off) return h;
    var wf=formT('where_'+e.id); if(wf) h+=p(esc(wf));
    if(n>top) h+='<p class="mlHint">В моём списке для '+esc(e.gen)+' пока '+top+' '+esc(whereProd(top))+'.</p>';
    if(n>0) h+='<p class="mlHint">Это обычные продукты, а не верх всей базы: там первыми идут сушёные приправы, которые столько не едят.</p>';
    return h+(t?p(t.trim()):'');
  }
  function whereProd(n){ return n%10===1&&n%100!==11?'продукт':n%10>=2&&n%10<=4&&(n%100<12||n%100>14)?'продукта':'продуктов' }
  /* «5 самых богатых магнием», «топ 10 по белку» — сколько показать (слова чисел — словарь nutrient_compare.numbers) */
  function whereN(o){
    var m=o.match(/(?:^|\s)(\d{1,2})(?=\s|$)/); if(m) return +m[1];
    var N=((window.HappyMealSpeechData||{}).nutrient_compare||{}).numbers||{}, n=0;
    o.split(' ').some(function(w){ if(N[w]){ n=N[w]; return true } return false }); return n;
  }
  function whereReply(list,n,exclude){
    var h=list.map(function(e){ return whereOne(e,n,0,exclude) }).filter(Boolean).join('');
    if(!h) return null;
    return h+'<p class="mlHint">Числа из базы продуктов. В дневник ничего не записал.</p><p class="mlHint">Польза и вред у всех разные. Если плохо себя чувствуешь или есть болезнь, лучше спроси врача.</p>';
  }
  function whereAsk(raw,exclude){
    var o=nrm(raw).trim().replace(/[?!.,…\s]+$/,'').replace(/[,?!]/g,' ').replace(/\s+/g,' ');
    if(/\d+\s*(г|гр|грамм\S*|мл|шт\S*|кг)(\s|$)/.test(o)) return null;
    var R=nwRe(); if(!R.ask) return null;
    var L=nutrList(), hit=L.filter(function(e){ return e.re.test(o) });
    /* «много ли железа в гречке», «есть ли железо в гречке» — как «сколько железа в гречке» */
    var ml=o.match(/^(?:а\s+)?(?:много|мало|есть)\s+ли\s+(.+?)\s+(?:содержится\s+|есть\s+)?во?\s+(.+)$/);
    if(ml){ var mk=substanceOf(ml[1]); if(!mk) return null; var pi=productInfo(ml[2],mk); return pi||notSure(ml[2]) }
    /* «в моркови есть витамин A?», «в печени много железа?» — то же, слова наоборот (22.12.2026) */
    var mr=o.match(/^(?:а\s+)?во?\s+(?!как(?:их|ом|ой|ую)\s|ч[её]м\s)(.+?)\s+(?:много|мало|есть|содержится)\s+(?:ли\s+)?(.+)$/), rk=mr&&substanceOf(mr[2]), ri=rk&&productInfo(mr[1],rk); if(ri) return ri;
    if(R.not&&R.not.test(o)) return null;
    if(!R.ask.test(o)||!R.rich||!R.rich.test(o)) return null;
    var strong=R.strong&&R.strong.test(o), HINT='<p class="mlHint">В дневник ничего не записал.</p>';
    if(R.medical&&R.medical.test(o)||hit.length&&ADV_MED.test(o)) return p('С вопросами о болезнях — к врачу. Я подскажу только, в каких продуктах много нужного вещества: например, «где много железа».')+HINT;
    if(hit.length){
      if(BLS_ST!=='ok'){ try{ blsLoad() }catch(x){} return p('Загружаю базу продуктов, без неё не ответить. Спроси ещё раз через пару секунд.')+HINT }
      var wn=whereN(o), r=whereReply(hit,wn,exclude); if(r){ QSET={kind:'where',ids:hit.map(function(x){ return x.id }),n:wn,exclude:exclude,shown:wn>0?wn:8}; return r }
      missLog('вопросы без ответа (не продукты)',o,o);
      return p('Пока не знаю, где много '+esc(hit[0].gen)+': списка продуктов для него ещё нет. Вопрос записал.')+HINT;
    }
    if(!strong) return null;
    var grp=/(^|\s)витамин(ы|ов|ами|ах)?(\s|$)/.test(o)?NW_VIT:/(^|\s)минерал\S*/.test(o)?NW_MIN:null;
    if(grp){ var byId={}; L.forEach(function(e){ byId[e.id]=e });
      return p(grp===NW_VIT?'Какой витамин?':'Какой минерал?')+chips(grp.filter(function(id){ return byId[id] }).map(function(id){ var t=byId[id].title.replace(/^Витамин\s+/,''); return ['nwhere:'+id,t] })) }
    if(R.other&&R.other.test(o)){ missLog('вопросы без ответа (не продукты)',o,o);
      return p('Пока подскажу, где много, только для этих веществ: белок, клетчатка, витамины A, D, E, C, B3, B9, B12, железо, кальций, магний, калий, цинк, йод, омега-3. Вопрос записал, чтобы добавить.')+HINT }
    return null;
  }
  /* Meal 34 · сравнения (решение Астамура 27.11.2026 «Да» на план из трёх частей): «сравни гречку и рис», «где больше кальция:
     в твороге или в сыре», «что калорийнее банан или яблоко», «сколько углеводов в гречке и в рисе», «сравнительная таблица…»,
     «сравни сегодня и вчера», «эта неделя по сравнению с прошлой», «сравни завтрак и обед». Замеры («сравни замеры») — bodyCompare.
     Числа — из базы (на 100 г) и из дневника, тем же расчётом, что журнал. В дневник ничего не идёт. Слова — словарь nutrient_compare.
     Оформление (Астамур 27.11.2026): одно вещество — обычным текстом; таблица из нескольких показателей — со значком «Поделиться» (CSV). */
  var CMP=null, CMP_T={}, CMP_N=0;
  function cmpRe(){
    if(CMP) return CMP;
    var W=(window.HappyMealSpeechData||{}).nutrient_compare; CMP={};
    if(!W) return CMP;
    ['verb','differ','diff2','more','adj','by','split','with','hint','prev','least','top'].forEach(function(k){ try{ if(W[k]) CMP[k]=new RegExp(W[k]) }catch(x){} });
    CMP.adjKey=W.adj_key||{}; CMP.periods=(W.periods||[]).map(function(x){ try{ return {re:new RegExp('(?:^|\\s)(?:'+x.said+')(?=\\s|$)'),kind:x.kind,shift:x.shift} }catch(e){ return null } }).filter(Boolean);
    CMP.numbers=W.numbers||{};
    return CMP;
  }
  var CMP_MAC={kcal:['k','Калории','ккал'],prot:['p','Белки','г'],fat:['f','Жиры','г'],carb:['c','Углеводы','г']};
  var CMP_HINT='<p class="mlHint">Числа из базы продуктов, на 100 г. В дневник ничего не записал.</p>';
  function cmpCap(s){ s=String(s); return s.charAt(0).toUpperCase()+s.slice(1) }
  function cmpLow(s){ s=String(s); return /^[A-ZА-ЯЁ][a-zа-яё]/.test(s)?s.charAt(0).toLowerCase()+s.slice(1):s }
  function cmpParts(s,withToo){
    var R=cmpRe(), parts=s.split(new RegExp(R.split.source,'g')).map(function(x){ return x.replace(/^(?:во?|у|из)\s+/,'').replace(/\s+$/,'').trim() }).filter(Boolean);
    if(parts.length<2&&withToo&&R.with) parts=s.split(new RegExp(R.with.source)).map(function(x){ return x.trim() }).filter(Boolean);
    return parts;
  }
  /* вещество: калории, БЖУ, клетчатка, любое из списка веществ Meal; «по составу», «по кбжу» — вся таблица */
  function cmpKey(w){
    w=String(w||'').replace(/^(?:количеству|содержанию|количество|содержание)\s+/,'').trim(); if(!w) return null;
    if(/^(?:составу|кбжу|бжу|пищевой ценности|всему|всем)$/.test(w)) return 'all';
    var dw=cmpWord(w); if(dw) return dw;
    var k=substanceOf(w); if(k) return k;
    // «По кальцию / магнию»: название показателя в дательном падеже.
    if(/ию$/.test(w)){k=substanceOf(w.replace(/ию$/,'ия'));if(k) return k}
    if(/\s/.test(w)) return null;
    var g=goalKey(w); return g?{k:'kcal',p:'prot',f:'fat',c:'carb',fib:'fib'}[g]:null;
  }
  /* слова веществ, которые поиск по названию не узнаёт («калию», «марганца», «насыщенных жиров», «B1»), и группы vit/min/vm/full —
     словарь nutrient_compare.words (05.12.2026) */
  var CMP_W=null;
  function cmpWord(w){
    if(!CMP_W){ CMP_W=[]; (((window.HappyMealSpeechData||{}).nutrient_compare||{}).words||[]).forEach(function(x){ try{ CMP_W.push([new RegExp('^(?:'+x.said+')$'),x.key]) }catch(e){} }) }
    w=String(w||'').trim(); for(var i=0;i<CMP_W.length;i++) if(CMP_W[i][0].test(w)) return CMP_W[i][1];
    return null;
  }
  var CMP_SHEET={vit:1,min:1,vm:1,full:1};
  /* калории и БЖУ — как остальные вещества: пустое в базе — «нет данных», а не 0 («в суши по базе 0 углеводов» было неправдой) */
  function cmpVal(pf,key){ return key==='vA'?formVal(pf.f,key):subCard(pf.f,key) }   // витамин A у баз в разном счёте — сравниваю в счёте нормы (22.12.2026)
  function cmpMeta(key){
    if(CMP_MAC[key]) return {title:CMP_MAC[key][1],unit:CMP_MAC[key][2]};
    var sx=typeof HappySubstances!=='undefined'?HappySubstances.get(key):null; if(!sx) return null;
    return {title:sx.title.replace(/,\s*всего$/,''),unit:sx.unit};
  }
  function cmpNum(v){ return v<0.1&&v>0?String(+v.toPrecision(2)).replace('.',','):v<1&&v>0?String(Math.round(v*100)/100).replace('.',','):fmt(v<100?v:Math.round(v)) }   // меньше 0,1 — две значащие цифры, а не «0» (05.12.2026)
  /* «творог 5%», «кефир 2,5%»: жирность в названии (05.12.2026, снимок Астамура «творога 5% и 10%»).
     cmpPct — число процентов в тексте; cmpKinds — какие проценты этого продукта есть в базе (названия начинаются с того же слова) */
  var CMP_PCT=/(\d+(?:[.,]\d+)?)(?:\s*[–-]\s*\d+(?:[.,]\d+)?)?\s*%/;
  var CMP_DRY=/сух\S*\s+веществ|(?:^|[^н][^е]\s)менее\s/;
  function cmpPct(t){ var m=String(t||'').match(CMP_PCT); return m?parseFloat(m[1].replace(',','.')):null }
  function cmpPctTxt(x){ return String(x).replace('.',',')+'%' }
  function cmpKinds(t){
    var ws=nrm(String(t||'').replace(CMP_PCT,' ')).trim().split(/\s+/);
    for(var i=0;i<ws.length;i++){ var r=cmpKindsOf(ws[i]); if(r&&r.length) return r }
    return null;
  }
  /* «менее 10 % жира в сухом веществе» — не жирность продукта: такие названия не берём */
  function cmpKindsOf(w){
    var st=String(w||'').replace(/(?:ами|ями|ом|ем|ой|ей|ою|ах|ях|а|я|у|ю|ы|и|е)$/,'');
    if(st.length<4) return null;
    var seen={}, out=[], add=function(n,id,code){ var nn=nrm(n).trim(); if(nn.indexOf(st)!==0||CMP_DRY.test(nn)) return; var x=cmpPct(n); if(x==null) return; if(!seen[x]){ seen[x]=1; out.push({x:x,id:id,code:code,n:n}) } };
    (typeof LIST!=='undefined'?LIST:[]).forEach(function(f){ add(f.n,f.id,null) });
    if(typeof BLS!=='undefined'&&BLS&&BLS.f) BLS.f.forEach(function(r){ add(r[1],null,r[0]) });
    return out.sort(function(a,b){ return a.x-b.x });
  }
  /* продукт с жирностью: та же жирность — берём; такой нет — «в базе нет, есть …» (miss) */
  function cmpPctFood(t,pf){
    var x=cmpPct(t); if(x==null) return {pf:pf};
    if(pf&&cmpPct(FOODS[pf.id].n)===x&&!CMP_DRY.test(nrm(FOODS[pf.id].n))) return {pf:pf};
    var K=cmpKinds(t); if(!K||!K.length) return {pf:pf};
    var hit=K.filter(function(k){ return k.x===x })[0];
    if(hit){ var id=hit.id||(hit.code&&typeof bindTmp==='function'?bindTmp(hit.code):null);
      if(id&&FOODS[id]){ var f=(typeof MealProducts!=='undefined'&&MealProducts.forItem)?(MealProducts.forItem({fid:id},FOODS,DB)||FOODS[id]):FOODS[id]; return {pf:{id:id,f:f,g:100}} } }
    return {miss:{t:t,x:x,kinds:K}};
  }
  /* «Творога 10% в базе нет»: продукт — первое слово самого короткого названия из базы, в родительном падеже */
  function cmpGen(K){
    var n=K.map(function(k){ return k.n }).sort(function(a,b){ return a.length-b.length })[0]||'', w=(n.match(/^[А-ЯЁа-яё]+/)||[''])[0];
    if(/[гкхжшчщ]а$/.test(w)) return w.slice(0,-1)+'и'; if(/а$/.test(w)) return w.slice(0,-1)+'ы'; if(/я$/.test(w)) return w.slice(0,-1)+'и';
    if(/о$/.test(w)) return w.slice(0,-1)+'а'; if(/[ьй]$/.test(w)) return w.slice(0,-1)+'я'; if(/[бвгдзклмнпрстфхцжшчщ]$/.test(w)) return w+'а';
    return w;
  }
  function cmpFoods(parts){
    var got=[], bad=[], miss=[];
    parts.forEach(function(t){ var r=cmpPctFood(t,productFood(t)); if(r.miss){ miss.push(r.miss); return } var pf=r.pf; if(pf) got.push({t:t,pf:pf,name:FOODS[pf.id].n}); else bad.push(t) });
    return {got:got,bad:bad,miss:miss};
  }
  /* «творога 5% и 10%», «кефир 1% и 2,5%»: вторая часть — только жирность, продукт тот же */
  function cmpElide(parts){
    return parts.map(function(t,i){
      if(i&&/^\d+(?:[.,]\d+)?\s*%(?:\s+жирност\S*)?$/.test(t)){ var head=parts[i-1].replace(/\s*\d+(?:[.,]\d+)?\s*%.*$/,'').trim(); if(head) return head+' '+t }
      return t;
    });
  }
  /* одно вещество — текстом: по убыванию (или по возрастанию для «меньше»), строка итога */
  function cmpOne(list,key,less,bare){
    var M=cmpMeta(key); if(!M) return null;
    var rows=list.map(function(x){ return {name:x.name,v:cmpVal(x.pf,key)} }), known=rows.filter(function(r){ return r.v!=null });
    known.sort(function(a,b){ return less?a.v-b.v:b.v-a.v });
    var no=rows.filter(function(r){ return r.v==null });
    var h=p('<b>'+esc(M.title)+'</b>, на 100 г:')+'<p class="mbSum">'+known.concat(no).map(function(r){ return esc(r.name)+' — '+(r.v==null?'нет данных':cmpNum(r.v)+' '+esc(M.unit)) }).join('<br>')+'</p>';
    if(known.length>=2){
      var hi=known[0], lo=known[known.length-1], big=Math.max(hi.v,lo.v), small=Math.min(hi.v,lo.v), t;
      if(big===small||small>0&&big/small<1.1) t='Почти одинаково.';
      else if(small===0) t=less?'Меньше — в «'+hi.name+'»: по базе 0.':'Больше — в «'+hi.name+'»; в «'+lo.name+'» по базе 0.';
      else { var r=big/small, rr=r<10?Math.round(r*10)/10:Math.round(r), k=r>=2?'примерно в '+String(rr).replace('.',',')+(rr%1||rr%10>=2&&rr%10<=4&&(rr%100<12||rr%100>14)?' раза':' раз'):'на '+cmpNum(big-small)+' '+M.unit;
        t=(less?'Меньше':'Больше')+(known.length>2?' всего':'')+' — в «'+hi.name+'», '+k+(known.length>2?', чем в «'+lo.name+'»':'')+'.' }
      h+=p(esc(t));
    }
    if(bare) return h;
    if(no.length) h+='<p class="mlHint">«Нет данных» — в базе этого показателя у продукта нет; это не ноль.</p>';
    return h+CMP_HINT;
  }
  /* формы одного вещества — каждая своей строкой после итога (05.12.2026, 22.12.2026): ниацин и ниациновый эквивалент — всегда обе;
     у витамина A и фолата формы — только если число есть хотя бы у одного продукта. Под строками — что это за формы */
  var CMP_FORMS={b3:['b3','b3ne'],vA:['vA','ret','bcar'],b9:['b9','ffood','fola']};
  function cmpForms(list,key,less){
    var h='', no=false;
    CMP_FORMS[key].forEach(function(k,i){
      var v=list.map(function(x){ return cmpVal(x.pf,k) });
      if(i>0&&key!=='b3'&&v.every(function(x){ return x==null })) return;
      var one=cmpOne(list,k,less,true); if(!one) return; h+=one; if(v.some(function(x){ return x==null })) no=true;
    });
    if(!h) return null;
    var cf=formT('cmp_'+key); if(cf) h+='<p class="mlHint">'+esc(cf)+'</p>';
    return h+(no?'<p class="mlHint">«Нет данных» — в базе этого показателя у продукта нет; это не ноль.</p>':'')+CMP_HINT;
  }
  /* таблица: калории, БЖУ, клетчатка (+ названное вещество); значок «Поделиться» — CSV */
  function cmpShareChip(id){ return '<button class="chip mbShare" data-bot="cmpshare:'+id+'" aria-label="Поделиться таблицей" title="Поделиться таблицей"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg></button>' }
  function cmpShareBtn(id){ return '<div class="mbChips">'+cmpShareChip(id)+'</div>' }
  function cmpTable(title,cols,rows,note){
    var id='t'+(++CMP_N), csvq=function(s){ s=String(window.HappyI18n&&window.HappyI18n.text?window.HappyI18n.text(String(s)):s); return /[;"\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s };
    CMP_T[id]={title:title,csv:'﻿'+[[''].concat(cols.map(function(c){ return c[0]+(c[1]?', '+c[1]:'') }))].concat(rows.map(function(r){ return [r.name].concat(r.v.map(function(v){ return v==null?'нет данных':String(cmpNum(v)) })) })).map(function(r){ return r.map(csvq).join(';') }).join('\r\n')};
    /* таблица (задание дизайна «Д1», 05.12.2026): единица — один раз, в подписи столбца; название — строкой над числами; стили — bot-replacement.css */
    var n=cols.length, head='<thead><tr>'+cols.map(function(c){ return '<th scope="col">'+esc(c[0])+(c[1]?'<small>'+esc(c[1])+'</small>':'')+'</th>' }).join('')+'</tr></thead>';
    var body=rows.map(function(r){ var th='<tr><th scope="rowgroup" colspan="'+n+'">'+esc(r.name)+'</th></tr>';
      if(r.empty) return '<tbody class="mbEmpty">'+th+'</tbody>';
      return '<tbody>'+th+'<tr>'+r.v.map(function(v){ return v==null?'<td class="mbNo">нет данных</td>':'<td>'+cmpNum(v)+'</td>' }).join('')+'</tr></tbody>' }).join('');
    return p(esc(title))+'<table class="mbCmp">'+head+body+'</table>'+cmpShareBtn(id)+(note?p(esc(note)):'');
  }
  function cmpAll(list,extra){
    var cols=[['Калории','ккал','kcal'],['Белки','г','prot'],['Жиры','г','fat'],['Углеводы','г','carb'],['Клетчатка','г','fib']];
    if(extra&&!cols.some(function(c){ return c[2]===extra })){ var M=cmpMeta(extra); if(M) cols.push([M.title,M.unit,extra]) }
    var rows=list.map(function(x){ return {name:x.name,v:cols.map(function(c){ return cmpVal(x.pf,c[2]) })} });
    /* итог — где больше калорий, белка, углеводов */
    var win={}, order=[];
    [[0,'калорий'],[1,'белка'],[2,'жиров'],[3,'углеводов']].forEach(function(c){ var k=rows.filter(function(r){ return r.v[c[0]]!=null }).sort(function(a,b){ return b.v[c[0]]-a.v[c[0]] });
      if(k.length>=2&&k[0].v[c[0]]>k[1].v[c[0]]*1.1){ var n=k[0].name; if(!win[n]){ win[n]=[]; order.push(n) } win[n].push(c[1]) } });
    var note=order.length?(rows.length>2?'Больше всего ':'Больше ')+order.map(function(n){ var w=win[n]; return (w.length>1?w.slice(0,-1).join(', ')+' и '+w[w.length-1]:w[0])+' — в «'+n+'»' }).join('; ')+'.':'';
    return cmpTable('Состав на 100 г:',cols,rows,note)+(rows.some(function(r){ return r.v.some(function(v){ return v==null }) })?'<p class="mlHint">«Нет данных» — в базе этого показателя у продукта нет; это не ноль.</p>':'')+CMP_HINT;
  }
  /* Полный состав, витамины, минералы — таблица на отдельном листе (решение Астамура 05.12.2026, лист — compare-sheet.js):
     в чате строка итога и чипы «Открыть таблицу» и «Поделиться». Строка вещества — только если число есть хотя бы у одного продукта
     (числа — из источника самого продукта, ничего не подставляем); формы витаминов — своими строками после основного. */
  var CMP_PARENT={ret:'vA',vD2:'vD',vD3:'vD',btoc:'vE',gtoc:'vE',dtoc:'vE',at3:'vE',bt3:'vE',gt3:'vE',dt3:'vE',vK1:'vK',vK2:'vK',vKd:'vK',ffood:'b9',fola:'b9'};
  function cmpSheetKeys(grp){
    var HS=typeof HappySubstances!=='undefined'?HappySubstances:null; if(!HS) return [];
    if(grp==='main') return ['kcal','prot','fat','sfa','carb','sug','fib','salt'];
    if(grp==='min') return HS.fields.filter(function(f){ return f.group==='min'&&f.key!=='salt' }).map(function(f){ return f.key });
    var out=[], J=(HS.journal||[]).filter(function(j){ return j.group==='vit'&&CMP_PARENT[j.key] });
    HS.fields.filter(function(f){ return f.group==='vit' }).forEach(function(f){ out.push(f.key); J.forEach(function(j){ if(CMP_PARENT[j.key]===f.key) out.push(j.key) }) });
    return out;
  }
  function cmpCount(n){ return n%10===1&&n%100!==11?'показатель':n%10>=2&&n%10<=4&&(n%100<12||n%100>14)?'показателя':'показателей' }
  function cmpSheet(list,kind){
    if(BLS_ST!=='ok'){ try{ blsLoad() }catch(x){} return p('Загружаю базу продуктов, без неё не ответить. Спроси ещё раз через пару секунд.')+'<p class="mlHint">В дневник ничего не записал.</p>' }
    var G={vit:[['Витамины','vit']],min:[['Минералы','min']],vm:[['Витамины','vit'],['Минералы','min']],full:[['Основное','main'],['Витамины','vit'],['Минералы','min']]}[kind];
    var names=list.map(function(x){ return x.name }), n=0, csv=[[''].concat(names)];
    var groups=G.map(function(g){
      var rows=cmpSheetKeys(g[1]).map(function(k){ var M=cmpMeta(k); if(!M) return null; var v=list.map(function(x){ return cmpVal(x.pf,k) });
        if(v.every(function(x){ return x==null })) return null;
        return {name:M.title,unit:M.unit,values:v.map(function(x){ return x==null?null:String(cmpNum(x)) })} }).filter(Boolean);
      n+=rows.length; rows.forEach(function(r){ csv.push([r.name+', '+r.unit].concat(r.values.map(function(x){ return x==null?'нет данных':x }))) });
      return {title:g[0],rows:rows};
    }).filter(function(g){ return g.rows.length });
    QSET={kind:'cmp',parts:list.map(function(x){ return x.t }),key:kind,less:false};
    var what={vit:'витаминах',min:'минералах',vm:'витаминах и минералах'}[kind], who=list.length>1?'у этих продуктов':'у этого продукта';
    if(!n) return p('В базе '+who+' нет данных о '+what+'.')+CMP_HINT;
    var title={vit:'Витамины',min:'Минералы',vm:'Витамины и минералы',full:'Полный состав'}[kind];
    var id='t'+(++CMP_N), csvq=function(s){ s=String(window.HappyI18n&&window.HappyI18n.text?window.HappyI18n.text(String(s)):s); return /[;"\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s };
    CMP_T[id]={title:title,csv:'\ufeff'+csv.map(function(r){ return r.map(csvq).join(';') }).join('\r\n'),
      sheet:{title:(kind==='vit'?'Витамины':kind==='min'?'Минералы':'Состав')+' на 100 г',description:names.join(', '),products:names,groups:groups}};
    var said=names.map(function(x){ return '«'+x+'»' }), lst=said.length>1?said.slice(0,-1).join(', ')+' и '+said[said.length-1]:said[0];
    return p('<b>'+esc(title)+'</b> на 100 г: '+esc(lst)+' — '+n+' '+cmpCount(n)+' в таблице.')+'<div class="mbChips"><button class="chip" data-bot="cmpfull:'+id+'">Открыть таблицу</button>'+cmpShareChip(id)+'</div>'+CMP_HINT;
  }
  function cmpFull(id){
    var t=CMP_T[id]; if(!t||!t.sheet||typeof MealCompareSheet==='undefined') return;
    MealCompareSheet.open(Object.assign({},t.sheet,{share:function(){ cmpShare(id) }}));
  }
  /* «полный состав гречки и риса», «какие витамины в гречке», «минералы в овсянке» — без «сравни», тот же лист (словарь nutrient_compare.full_ask) */
  var CMP_FA=null;
  function fullAsk(raw){
    if(CMP_FA===null){ var s=((window.HappyMealSpeechData||{}).nutrient_compare||{}).full_ask; try{ CMP_FA=s?new RegExp(s):false }catch(e){ CMP_FA=false } }
    if(!CMP_FA) return null;
    var o=nrm(raw).trim().replace(/[?!.…\s]+$/,'').replace(/[?!:]/g,' ').replace(/\s+/g,' ');
    if(/\d+\s*(г|гр|грамм\S*|мл|шт\S*|кг)(\s|$)/.test(o)) return null;
    var m=o.match(CMP_FA); if(!m) return null;
    var kind=cmpWord(m[1]); if(!CMP_SHEET[kind]) return null;
    var parts=cmpParts(m[2],false); if(!parts.length) return null; if(parts.length>6) parts=parts.slice(0,6);
    var F=cmpFoods(parts); if(!F.got.length) return null;
    if(F.bad.length) return p('Не понял, какой продукт: «'+esc(F.bad[0])+'». Скажи точнее, например «полный состав гречки и риса».')+'<p class="mlHint">Это вопрос о составе. В дневник ничего не записал.</p>';
    return cmpSheet(F.got,kind);
  }
  function cmpProducts(parts,key,less){
    if(parts.length<2) return null;
    if(parts.length>6) parts=parts.slice(0,6);
    parts=cmpElide(parts);
    var F=cmpFoods(parts);
    if(F.miss.length){
      var ms=F.miss[0], ks=ms.kinds.map(function(k){ return cmpPctTxt(k.x) }), byNear=ms.kinds.slice().sort(function(a,b){ return Math.abs(a.x-ms.x)-Math.abs(b.x-ms.x)||b.x-a.x }), near=byNear.filter(function(k){ return !parts.some(function(t){ return t!==ms.t&&cmpPct(t)===k.x }) })[0]||byNear[0];
      if(ks.length>5){ ks=byNear.slice(0,4).sort(function(a,b){ return a.x-b.x }).map(function(k){ return cmpPctTxt(k.x) }) }
      var fix=parts.map(function(t){ return t===ms.t?t.replace(CMP_PCT,cmpPctTxt(near.x)):t }), id='t'+(++CMP_N), same=fix.filter(function(t,i){ return fix.indexOf(t)!==i }).length;
      CMP_T[id]={parts:fix,key:key,less:less};
      QSET={kind:'cmpbad',parts:parts,bad:parts.indexOf(ms.t),key:key,less:less};
      return p(esc(cmpGen(ms.kinds)+' '+cmpPctTxt(ms.x))+' в базе нет. '+(ms.kinds.length>5?'Ближе всего есть ':'Есть ')+esc(ks.length>1?ks.slice(0,-1).join(', ')+' и '+ks[ks.length-1]:ks[0])+'.')+
        (same?'':'<div class="mbChips"><button class="chip" data-bot="cmpre:'+id+'">Сравнить с '+esc(cmpPctTxt(near.x))+'</button></div>')+'<p class="mlHint">Это вопрос-сравнение. В дневник ничего не записал.</p>';
    }
    if(!F.got.length||F.bad.length===parts.length) return null;
    if(F.bad.length) QSET={kind:'cmpbad',parts:parts,bad:parts.indexOf(F.bad[0]),key:key,less:less};
    if(F.bad.length) return p('Не понял, какой продукт: «'+esc(F.bad[0])+'». Скажи точнее, например «сравни гречку и рис по белку».')+'<p class="mlHint">Это вопрос-сравнение. В дневник ничего не записал.</p>';
    if(BLS_ST!=='ok'&&key&&!CMP_MAC[key]){ try{ blsLoad() }catch(x){} }
    if(CMP_SHEET[key]) return cmpSheet(F.got,key);
    QSET={kind:'cmp',parts:F.got.map(function(x){ return x.t }),key:key,less:less};
    if(key&&key!=='all') return CMP_FORMS[key]?cmpForms(F.got,key,less):cmpOne(F.got,key,less);
    return cmpAll(F.got,null);
  }
  /* дневник: периоды и приёмы */
  function cmpMonday(iso,shiftW){ var d=new Date(iso+'T12:00:00'), w=(d.getDay()+6)%7; d.setDate(d.getDate()-w+7*shiftW); return d }
  function cmpPeriod(s,prevKind){
    var R=cmpRe(), hit=null;
    R.periods.forEach(function(x){ if(!hit&&x.re.test(s)) hit=x });
    if(!hit&&prevKind&&R.prev&&R.prev.test(s)) hit={kind:prevKind,shift:-1,prev:true};
    if(!hit) return null;
    var t=todayISO(), cd=curDate, a, b, label;
    if(hit.kind==='day'){ var d=new Date(cd+'T12:00:00'); d.setDate(d.getDate()+hit.shift); a=b=isoOf(d); label=hit.shift===0&&cd===t?'Сегодня':hit.shift===-1&&cd===t?'Вчера':hit.shift===-2&&cd===t?'Позавчера':bodyDate(a) }
    else if(hit.kind==='week'){ var m=cmpMonday(cd,hit.shift), e=new Date(m); e.setDate(e.getDate()+6); a=isoOf(m); b=isoOf(e); label=hit.shift===0?'Эта неделя':hit.shift===-1?'Прошлая неделя':bodyDate(a)+'–'+bodyDate(b) }
    else { var m1=new Date(cd+'T12:00:00'); m1.setDate(1); m1.setMonth(m1.getMonth()+hit.shift); var e1=new Date(m1); e1.setMonth(e1.getMonth()+1); e1.setDate(0); a=isoOf(m1); b=isoOf(e1); label=hit.shift===0?'Этот месяц':hit.shift===-1?'Прошлый месяц':bodyDate(a)+'–'+bodyDate(b) }
    if(b>t) b=t;
    return {a:a,b:b,label:label,kind:hit.kind};
  }
  function cmpDiaryKey(w){
    if(!w) return null; var k=goalKey(w); if(k) return {mac:k};
    var e=nutrList().filter(function(x){ return x.re.test(' '+w+' ') })[0]; return e?{id:e.id,title:e.title}:null;
  }
  function cmpDiary(pers,kw){
    if(typeof jrCompute!=='function') return null;
    var MAC=[['k','Калории','ккал'],['p','Белки','г'],['f','Жиры','г'],['c','Углеводы','г'],['fib','Клетчатка','г']], one=null;
    if(kw&&kw.mac) one=MAC.filter(function(m){ return m[0]===kw.mac })[0];
    if(kw&&kw.id){ var nm=nutrMeta(kw.id); if(nm) one=[nutrJr(kw.id),kw.title,nm.u,true] }
    var res=pers.map(function(P){ var d=null; try{ d=jrCompute({a:P.a,b:P.b}) }catch(e){} return {P:P,d:d} });
    QSET={kind:'diary',pers:pers,kw:kw};
    if(res.every(function(r){ return !r.d||r.d.empty })) return p('За эти дни в дневнике нет записей — сравнивать нечего.')+'<p class="mlHint">В дневник ничего не записал.</p>';
    var avg=pers.some(function(P){ return P.kind!=='day' }), val=function(d,m){ return !d||d.empty?null:m[3]?d.v[m[0]]:d.mac[m[0]] };
    var cols=one?[one]:MAC, h;
    if(one){
      h=p('<b>'+esc(one[1])+'</b>'+(avg?', в среднем в день':'')+':')+'<p class="mbSum">'+res.map(function(r){ var v=val(r.d,one); return esc(r.P.label)+' — '+(!r.d||r.d.empty?'нет записей':v==null?'нет данных':cmpNum(v)+' '+esc(one[2]))+(avg&&r.d&&!r.d.empty?' ('+r.d.days+' '+(r.d.days%10===1&&r.d.days%100!==11?'день':r.d.days%10>=2&&r.d.days%10<=4&&(r.d.days%100<12||r.d.days%100>14)?'дня':'дней')+' с записями)':'') }).join('<br>')+'</p>';
    } else {
      h=cmpTable((avg?'В среднем в день':'По дневнику')+':',cols.map(function(c){ return [c[1],c[2]] }),res.map(function(r){ return {name:r.P.label+(avg&&r.d&&!r.d.empty?' ('+r.d.days+' дн.)':!r.d||r.d.empty?' — нет записей':''),empty:!r.d||r.d.empty,v:cols.map(function(c){ return val(r.d,c) })} }),'');
    }
    var m0=one||MAC[0], a=res[0], b=res[1], va=val(a.d,m0), vb=b?val(b.d,m0):null;
    if(res.length===2&&va!=null&&vb!=null){ var df=va-vb, r1=m0[0]==='k'?Math.round(Math.abs(df)):Math.round(Math.abs(df)*10)/10;
      h+=p(esc(Math.abs(df)<(m0[0]==='k'?20:0.5)?'Почти одинаково.':a.P.label+(avg?' в среднем':'')+' на '+fmt(r1)+' '+m0[2]+' '+(df>0?'больше':'меньше')+', чем '+cmpLow(b.P.label)+'.')) }
    if(res.some(function(r){ return r.d&&!r.d.empty&&r.d.energyCoverage&&r.d.energyCoverage.missing })) h+='<p class="mlHint">У части записей нет данных — на самом деле чуть больше.</p>';
    return h+'<p class="mlHint">Из дневника, считаю так же, как в «Журнале». В дневник ничего не записал.</p>';
  }
  function cmpMeals(text,kw){
    var ms=hisMeals(text); if(ms.length<2) return null;
    var dw=dayWords(text), d=new Date(curDate+'T12:00:00'); d.setDate(d.getDate()+dw.shift); var iso=isoOf(d), it=actItems(iso);
    var keys=[]; ms.forEach(function(m){ if(keys.indexOf(m.k)<0) keys.push(m.k) }); if(keys.length<2) return null;
    var rows=keys.map(function(k){ var L=it.filter(function(x){ return x.sec===k }), s=sumOf(L); return {name:hisSecName(k)+(L.length?'':' — нет записей'),empty:!L.length,v:L.length?[s.k,s.p,s.f,s.c]:[null,null,null,null],n:L.length} });
    if(!rows.some(function(r){ return r.n })) return p('За этот день в этих приёмах нет записей — сравнивать нечего.')+'<p class="mlHint">В дневник ничего не записал.</p>';
    var when=iso===todayISO()?'сегодня':actWhen(iso);
    if(kw&&kw.mac&&kw.mac!=='fib'){ var i={k:0,p:1,f:2,c:3}[kw.mac], M=[['Калории','ккал'],['Белки','г'],['Жиры','г'],['Углеводы','г']][i];
      return p('<b>'+M[0]+'</b>, '+esc(when)+':')+'<p class="mbSum">'+rows.map(function(r){ return esc(r.name)+(r.n?' — '+cmpNum(r.v[i])+' '+M[1]:'') }).join('<br>')+'</p><p class="mlHint">Из дневника. В дневник ничего не записал.</p>' }
    return cmpTable(cmpCap(when)+':',[['Калории','ккал'],['Белки','г'],['Жиры','г'],['Углеводы','г']],rows,'')+'<p class="mlHint">Из дневника. В дневник ничего не записал.</p>';
  }
  function compareAsk(raw){
    var R=cmpRe(); if(!R.verb) return null;
    var o=nrm(raw).trim().replace(/[?!.…\s]+$/,'').replace(/[?!]/g,' ').replace(/:/g,' ').replace(/\s+/g,' ');
    if(/\d+\s*(г|гр|грамм\S*|мл|шт\S*|кг)(\s|$)/.test(o)) return null;   // «гречка 200 г или рис» — запись
    var m, key=null, less=false, body=null, withToo=false;
    o=o.replace(/\s*,?\s*(?:^|\s)пожалуйста\s*,?(?=\s|$)/g,' ').replace(/\s+/g,' ').trim();
    /* «по белку сравни фундук и кешью», «сравни по белку фундук и кешью» — вещество впереди, не еда (аудит Codex A1, тема 4, 29.11.2026) */
    var pre=o.match(/^по\s+([а-яё]+)\s+(.+)$/), preKey=null;
    if(pre&&(preKey=cmpKey(pre[1]))&&R.verb.test(pre[2])) o=pre[2]; else preKey=null;
    if((m=o.match(R.verb))){ body=o.slice(m[0].length).trim().replace(/^(?:между|мне|пожалуйста|продукт\S*)\s+/,'').trim(); withToo=true;
      var pb=body.match(/^по\s+([а-яё]+)\s+(.+)$/), kb0=pb&&cmpKey(pb[1]); if(kb0){ preKey=kb0; body=pb[2] }
      if(preKey) key=preKey;
      body=body.replace(/^состав\S*\s+(?!по\s)/,'');   // «сравни состав творога 5% и 10%» — то же, что «сравни творог 5% и 10%»
      var gb=!key&&body.match(/^((?:\S+\s+){0,3}?\S+)\s+(?:во?|у)\s+(.+)$/), kg=gb&&cmpKey(gb[1]); if(kg&&kg!=='all'){ key=kg; body=gb[2] } }
    else if((m=o.match(R.differ))||R.diff2&&(m=o.match(R.diff2))){ body=m[1]+' , '+m[2]; key='all' }
    else if((m=o.match(R.adj))){ key=CMP.adjKey[Object.keys(CMP.adjKey).filter(function(k){ return m[1].indexOf(k)===0 })[0]]||null; body=m[2]; if(!key) return null }
    else if((m=o.match(R.more))){
      less=m[1]==='меньше';
      var ws=m[2].split(' '), cut=0;
      for(var i=Math.min(3,ws.length-1);i>=1&&!cut;i--){ var k1=cmpKey(ws.slice(0,i).join(' ')); if(k1&&k1!=='all'){ key=k1; cut=i } }
      if(!cut){ var unk=m[2].match(/^(.+?)\s+(?:во?|у)\s+(.+\s(?:или|либо)\s.+)$/);
        if(!unk||/^(?:всего|всех)(?:\s|$)/.test(unk[1])) return null;
        missLog('вопросы без ответа (не продукты)',o,o);
        return p('Не знаю такого показателя: «'+esc(unk[1])+'». Спроси, например: «где больше железа в гречке или в рисе».')+'<p class="mlHint">Это вопрос-сравнение. В дневник ничего не записал.</p>' }
      body=ws.slice(cut).join(' ');
      if(!/(^|\s)(или|либо|и)(\s|$)|,/.test(body)) return null;
    }
    else if((m=o.match(/^(?:а\s+)?(?:сколько|какое количество)\s+(.+?)\s+(?:содержится\s+|есть\s+)?во?\s+(.+)$/))){
      key=cmpKey(m[1]); if(!key||key==='all') return null; body=m[2];
      var clarification=/^([^,]+), (?:в (?:самом )?сыре|в орехах|во фрукте)$/.exec(body);
      if(clarification){var info=productInfo(clarification[1],key);if(info) QSET={kind:'info',parts:[clarification[1]],key:key,word:m[1]};return info||notSure(clarification[1])}
      if(!/(^|\s)(или|либо|и)(\s|$)|,/.test(body)) return null;
    }
    var vs=o.match(/^(.*?)\s+по\s+сравнению\s+с\s+(.+)$/)||o.match(/^(.*?)\s+(?:против|vs)\s+(.+)$/);
    if(body==null&&vs){ var p1=cmpPeriod(vs[1]); if(!p1) return null; var p2=cmpPeriod(vs[2],p1.kind); if(!p2) return null;
      var kw0=null; vs[1].split(' ').some(function(w){ kw0=goalKey(w)?cmpDiaryKey(w):null; return kw0 }); return cmpDiary([p1,p2],kw0) }
    if(body==null) return null;
    /* «… по углеводам», «… по кальцию» — вещество в конце */
    var by=body.match(R.by);
    if(by){ var kb=cmpKey(by[1]); if(kb){ key=key&&key!=='all'?key:kb; body=body.slice(0,by.index).trim() } }
    if(!body) return null;
    if(R.least&&R.least.test(body)) return null;
    var parts=cmpParts(body,withToo);
    /* дневник: «сегодня и вчера», «эту неделю с прошлой» */
    var pers=[], prevK=null; parts.forEach(function(x){ var P=cmpPeriod(x,prevK); if(P){ pers.push(P); prevK=P.kind } });
    if(pers.length>=2&&pers.length===parts.length) return cmpDiary(pers.slice(0,4),by?cmpDiaryKey(by[1]):null);
    var mm=cmpMeals(body,by?cmpDiaryKey(by[1]):null); if(mm) return mm;
    return cmpProducts(parts,key,less);
  }
  /* «где меньше всего калорий из фруктов» — сортировка всей базы даёт ерунду; честно «пока не умею», вопрос — в список «без ответа» */
  function leastAsk(raw){
    var R=cmpRe(); if(!R.least) return null;
    var o=nrm(raw).trim().replace(/[?!.,…\s]+$/,'');
    if(!/^(?:а\s+)?(?:где|в\s+ч[её]м|в\s+каких|какие|что|какой|чего)(\s|$)/.test(o)||!R.least.test(o)||/\d+\s*(г|гр|мл|шт|кг)(\s|$)/.test(o)) return null;
    missLog('вопросы без ответа (не продукты)',o,o);
    return p('Подобрать продукты, где меньше всего чего-то, пока не умею: сортировка всей базы даёт сушёные приправы и прочее, что столько не едят. Вопрос записал.')+p('Могу сравнить продукты, которые ты назовёшь: «что калорийнее: банан или яблоко».')+'<p class="mlHint">В дневник ничего не записал.</p>';
  }
  /* слово в имени файла — на языке интерфейса (08.12.2026); по-русски прежнее */
  function fileWord(w){ var l=window.HappyI18n&&HappyI18n.lang||'ru'; return ({sravnenie:{en:'comparison',de:'vergleich',es:'comparacion'},obzor:{en:'overview',de:'uebersicht',es:'resumen'}}[w]||{})[l]||w }
  function cmpShare(id){
    var t=CMP_T[id]; if(!t) return;
    var name=t.name||'happy-meal-'+fileWord('sravnenie')+'-'+todayISO()+'.csv';
    if(typeof jrShareBlob==='function') jrShareBlob(name,new Blob([t.csv],{type:'text/csv'}),'text/csv','Таблица передана');
  }
  /* Meal 34 · продолжение разговора (Астамур 28.11.2026, «Да»): бот помнит прошлый вопрос-справку (сравнение, состав продукта,
     «где много», дневник за дни, замеры, обзор) — ровно на одно следующее сообщение. «а по белку?», «а в груше?», «а если добавить
     овсянку», «а магния?», «а ещё?», «а неделю с прошлой», «а талию за месяц?». Еда и запись — как раньше: продолжение только
     со словами-связками и без веса. Слова — словарь nutrient_compare.follow. */
  var QSET=null, LIBQ='';
  function followRx(k){ var F=((window.HappyMealSpeechData||{}).nutrient_compare||{}).follow||{}; try{ return F[k]?new RegExp(F[k]):null }catch(e){ return null } }
  /* Уточнение к ответу «Как готовить» (Астамур 05.12.2026, «да»): после карточки «как варить тыкву» —
     «в холодную или кипящую воду кладут?» ищется вместе с прошлым вопросом, «а гречку?» — тот же вопрос о гречке.
     Слова — словарь nutrient_compare.follow (cook_cue, cook_ask, cook_not). Не уточнение — null, фраза идёт как обычно. */
  function cookFollow(q,o,asked){
    var L=typeof HappyCookingLibrary!=='undefined'?HappyCookingLibrary:null;
    if(!L||L.state!=='ok'||!o||o.split(' ').length>9) return null;
    var cue=followRx('cook_cue'), ask=followRx('cook_ask'), no=followRx('cook_not'), lead=followRx('lead'), s=' '+o+' ';
    if(no&&no.test(s)) return null;
    var isQ=asked||!!(ask&&ask.test(s)), hasCue=!!(cue&&cue.test(s));
    if(!isQ||L.find(o,'tip')) return null;   // «тыкву в холодную или кипящую воду?» — вопрос целиком, ответит обычный путь
    var both=o+' '+q.q, c;
    if(hasCue&&!L.find(o,'cook')&&(c=L.find(both,'tip'))){ QSET=q; return libReply(L,c) }   // уточнения ищутся к самому первому вопросу: «как понять, что сварилась» не мешает следующему «воду слить?»
    var own=L.find(o,'cook');
    if(own&&!(own.id!==q.id&&lead&&lead.test(o)&&!hasCue)) return null;   // «сколько минут варить картошку» — свой вопрос со своим продуктом, не уточнение
    if(own){   // «а гречку?» — тот же вопрос о другом продукте
      var verb=(q.q.match(/^.*?(?:^|\s)(?:с|по|от|за|при|до|у|об|пере)?(?:вар|жар|запек|запечь|печь|пек|туш|готов|приготов|коптить|замач|замоч)\S*/)||[''])[0];
      var nq=(verb?verb+' ':'')+o.replace(lead,'').trim(), r=cookAsk(nq,true); if(r) return r;
      QSET={kind:'cook',q:o,id:own.id}; return libReply(L,own);
    }
    if(!hasCue) return null;
    c=L.find(both,'cook');
    if(c&&c.id!==q.id){ QSET=q; return libReply(L,c) }
    if(c){   // ответ уже в этой карточке («а замороженную?» после брокколи) — повторить её; иначе честно «пока не знаю»
      var ans=' '+c.answer.toLowerCase().replace(/ё/g,'е'), done=followRx('cook_done'), doneA=followRx('cook_done_answer'), weak=followRx('cook_weak'),
          heat=followRx('cook_heat'), heatA=followRx('cook_heat_answer'), start=followRx('cook_start'), startA=followRx('cook_start_answer'),
          hit=done&&doneA&&done.test(s)&&doneA.test(ans)||heat&&heatA&&heat.test(s)&&heatA.test(ans)||start&&startA&&start.test(s)&&startA.test(ans)||o.split(' ').some(function(w){ if(!cue.test(' '+w+' ')||weak&&weak.test(w)) return false; var st=w.slice(0,Math.max(3,Math.min(5,w.length-2))); return ans.indexOf(' '+st)>=0 });   // «как понять, что сварилась?» — у картошки «проверь мягкость вилкой»
      if(hit){ QSET=q; return libReply(L,c) }
    }
    QSET=q;   // «а как понять, что готово?» — следующее уточнение всё ещё к той же карточке
    return cookMissing(both);
  }
  function followAsk(q,text){
    if(!q||typeof text!=='string') return null;
    var o=nrm(text).trim().replace(/[?!.…\s]+$/,'').replace(/[?!,:]/g,' ').replace(/\s+/g,' ');
    if(/\d+\s*(г|гр|грамм\S*|мл|шт\S*|кг)(\s|$)/.test(o)) return null;
    /* ответ на «Не понял, какой продукт» в сравнении — уточнение, а не запись (снимок Астамура 05.12.2026): «творог» → сравниваем дальше */
    if(q.kind==='cmpbad'&&q.bad>=0&&o&&o.split(' ').length<=5&&!/(^|\s)(съел\S*|выпил\S*|поел\S*|запиши|записать|добавь|на\s+(?:завтрак|обед|ужин|перекус))(\s|$)/.test(o)&&!/^(?:нет|не\s+надо|отмена|ладно|спасибо|ок|ясно|понятно)$/.test(o)){
      var fixed=q.parts.slice(); fixed[q.bad]=o.replace(/^(?:а\s+|это\s+|я\s+про\s+)/,''); var r0=cmpProducts(fixed,q.key,q.less); if(r0) return r0 }
    if(q.kind==='cook') return cookFollow(q,o,/\?\s*$/.test(text));
    var lead=followRx('lead'), more=followRx('more'), add=followRx('add'), rm=followRx('remove'), m;
    var replacement=q.kind==='cmp'&&actRx(window.HappyMealSpeechData.question_wording.replace_compared).exec(o);
    if(replacement){
      var oldFood=productFood(replacement[1]), index=oldFood?q.parts.findIndex(function(t){var f=productFood(t);return f&&f.id===oldFood.id}):-1;
      if(index>=0){var changed=q.parts.slice();changed[index]=replacement[2];return cmpProducts(changed,q.key,q.less)}
      return notSure(replacement[1]);
    }
    var linked=lead&&lead.test(o), b=lead?o.replace(lead,'').trim():o;
    if(q.kind==='where'&&/^сколько .+ осталось(?: сегодня)?$/.test(b)) return nutrAsk(b+' сегодня');
    if(q.kind==='where'&&(/^кроме /.test(b)||/^а без /.test(o))){
      var group=portionData.diary_question.groups.find(function(pair){return actRx(pair[0]).test(b.replace(/^(?:кроме|без) /,''))});
      var nutrients=nutrList().filter(function(e){return q.ids.includes(e.id)});
      var filtered=group&&whereReply(nutrients,q.n||0,group[1]);
      if(filtered){QSET=Object.assign({},q,{exclude:group[1],shown:q.n||8});return filtered}
      return deferred('вопрос о питании')
    }
    if(q.kind==='where'&&/^(?:сколько |(?:во?|у) .+ сколько )/.test(b)) return null;
    if(!b||b.split(' ').length>6) return null;
    if(more&&more.test(b)) return q.kind==='where'?whereMore(q):null;
    if(!linked&&!/^(по|добав\S*|без|плюс)\s/.test(b)) return null;
    if(q.kind==='where'){
      var e=nutrList().filter(function(x){ return x.re.test(' '+b+' ') });
      if(!e.length) return null;
      if(BLS_ST!=='ok') return null;
      var r=whereReply(e,q.n||0); if(r) QSET={kind:'where',ids:e.map(function(x){ return x.id }),n:q.n||0,shown:q.n||8};
      return r;
    }
    if(q.kind==='eatenDay'||q.kind==='dayQuestion'&&q.base===actData().past_days.food_question){
      var weekday=actRx(actData().past_days.weekday).exec(b);
      if(weekday){
        QSET={kind:'eatenDay'};
        return actDay(hisIso(dayWords(b).shift),false,weekday[1]);
      }
    }
    if(q.kind==='review'){ var rv=reviewAsk('обзор '+b.replace(/^(?:а\s+)?/,'')); return rv }
    if(q.kind==='body'){
      var B=bodyData();
      if(q.past){
        if(q.place&&actRx(B.past.follow_previous).test(b)) return bodyPast(q.place+' '+B.past.previous_word,true);
        var named=bodyPlace(b.replace(actRx(B.past.follow_place),'$1'));
        if(named) return bodyPast(named.name+' '+q.past,true);
        var day=actRx(B.past.relative_day).exec(b)||actRx(B.past.weekday).exec(b)||actRx(B.past.last_week).exec(b);
        return day&&day[0]===b&&q.place?bodyPast(q.place+' '+b,true):null;
      }
      var tk=b.split(' '), pl=[], per=(b.match(/(?:^|\s)((?:за|с)\s+.+)$/)||[])[1]||'';
      for(var i=0;i<tk.length;i++) B.places.forEach(function(x){ if(bodyAt(tk,i,bodyWords(x.words))) pl.push(tk[i]) });
      if(!pl.length&&!per) return null;
      return bodyCompare('сравни замеры '+(pl.length?pl.join(' '):q.place||'')+' '+(per||q.per||''));
    }
    if(q.kind==='diary'){
      var kd=b.match(/^по\s+(.+)$/), kw=cmpDiaryKey(kd?kd[1]:b);
      if(kw) return cmpDiary(q.pers,kw);
      var cq=compareAsk('сравни '+b.replace(/^(?:за|на)\s+/,'')); return cq;
    }
    if(q.kind!=='cmp'&&q.kind!=='info') return null;
    var parts=q.parts.slice(), key=q.key, less=!!q.less;
    if((m=b.match(/^по\s+(.+)$/))){ var k1=cmpKey(m[1]); if(!k1) return null; key=k1; less=false }
    else if((m=b.match(/^(?:что|кто|какой|какая|какое)(?:\s+из\s+(?:них|этих|двух|тр[её]х|всех))?\s+(калорийн\S*|жирн\S*|слащ\S*)$/))){
      cmpRe(); key=CMP.adjKey[Object.keys(CMP.adjKey).filter(function(x){ return m[1].indexOf(x)===0 })[0]]; if(!key) return null; less=false }
    else if((m=b.match(/^(?:где|в\s+ч[её]м|что|чего|у\s+чего)\s+(больше|меньше)\s+(.+)$/))){ var k2=cmpKey(m[2]); if(!k2) return null; key=k2; less=m[1]==='меньше' }
    else if(add&&(m=b.match(add))){ parts=parts.concat(cmpParts(m[1])) }
    else if(rm&&(m=b.match(rm))){ var gone=productFood(m[1]); if(!gone) return null; parts=parts.filter(function(t){ var f=productFood(t); return !f||f.id!==gone.id }); if(parts.length<2) return null }
    else if((m=b.match(/^(?:а\s+)?(?:во?|у)\s+(.+)$/))){ parts=q.kind==='info'?[parts[0]].concat(cmpParts(m[1])):parts.concat(cmpParts(m[1])) }
    else { var k3=cmpKey(b); if(!k3||k3==='all') return null; key=k3; less=false }
    if(q.kind==='info'&&parts.length===1){ var pi=productInfo(parts[0],key||'all'); if(pi) QSET={kind:'info',parts:parts,key:key}; return pi }
    if(!key||key==='all'||key==='b3') key=q.kind==='info'&&q.key&&q.key!=='all'&&parts.length>1?q.key:key;
    return cmpProducts(parts,key==='all'?null:key,less);
  }
  function whereMore(q){
    var e=nutrList().filter(function(x){ return x.id===q.ids[0] })[0]; if(!e) return null;
    var shown=q.shown||8, count=q.n||8, h=whereOne(e,count,shown,q.exclude);
    if(!h){ QSET=q;return p('Больше в моём списке для '+esc(e.gen)+' продуктов нет.')+'<p class="mlHint">В дневник ничего не записал.</p>' }
    QSET={kind:'where',ids:q.ids,n:q.n,exclude:q.exclude,shown:shown+count};
    return h+'<p class="mlHint">Числа из базы продуктов. В дневник ничего не записал.</p>';
  }
  /* Обзор журнала за период (Астамур 28.11.2026): «обзор за неделю», «как я питался в этом месяце», «отчёт с 1 по 10 ноября»,
     «чего не хватало за месяц». Неделя и месяц — как на экране «Журнал» (7 и 30 дней по сегодня). Расчёт — jrCompute.
     Под обзором — значок «Поделиться» (CSV: все вещества, в среднем в день, норма, %) и «Отчёт за период» — отчёт журнала
     (PDF, картинка) сразу на эти даты. Слова — словарь nutrient_compare.review. */
  var RV_MON={'январ':1,'феврал':2,'март':3,'апрел':4,'ма[йя]':5,'июн':6,'июл':7,'август':8,'сентябр':9,'октябр':10,'ноябр':11,'декабр':12};
  function rvMonth(w){ var k=Object.keys(RV_MON).filter(function(x){ return new RegExp('^'+x).test(w||'') })[0]; return k?RV_MON[k]:0 }
  function rvPeriod(o){
    var t=todayISO(), add=function(n){ return typeof jrIsoAdd==='function'?jrIsoAdd(t,n):t }, y=+t.slice(0,4), cm=+t.slice(5,7);
    var iso=function(m,d){ var yy=m>cm?y-1:y; return yy+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0') };
    var m=o.match(/(?:^|\s)с\s+(\d{1,2})(?:\s+(\S+))?\s+по\s+(\d{1,2})\s+(\S+)/);
    if(m){ var m2=rvMonth(m[4]), m1=m[2]?rvMonth(m[2])||m2:m2; if(m2){ var a=iso(m1,+m[1]), b=iso(m2,+m[3]); if(b>t) b=t; if(a<=b) return {a:a,b:b} } }
    if((m=o.match(/(?:^|\s)(?:за|в)\s+(\S+)(?=\s|$)/))&&rvMonth(m[1])){ var mm=rvMonth(m[1]), a1=iso(mm,1), e=new Date(+a1.slice(0,4),mm,0), b1=isoOf(e); if(b1>t) b1=t; return {a:a1,b:b1} }
    if(/(?:прошл|предыдущ)\S*\s+недел/.test(o)) return {a:add(-13),b:add(-7)};
    if(/(?:прошл|предыдущ)\S*\s+месяц/.test(o)) return {a:add(-59),b:add(-30)};
    if((m=o.match(/(?:^|\s)за\s+(?:последн\S*\s+)?(\d{1,2})\s+(?:дн|день)/))) return {a:add(-(+m[1])+1),b:t};
    if(/(?:^|\s)(?:недел\S*|7\s+дней|семь\s+дней)(?=\s|$)/.test(o)) return {a:add(-6),b:t};
    if(/(?:^|\s)(?:месяц\S*|30\s+дней|тридцать\s+дней)(?=\s|$)/.test(o)) return {a:add(-29),b:t};
    if(/(?:^|\s)вчера\S*(?=\s|$)/.test(o)) return {a:add(-1),b:add(-1)};
    if(/(?:^|\s)(?:сегодня\S*|день|дня)(?=\s|$)/.test(o)) return {a:t,b:t};   // «итоги дня», «разбери мой день»
    return null;
  }
  function rvDays(n){ return n%10===1&&n%100!==11?'дне':'днях' }
  function reviewAsk(raw){
    var R=followRx('review'); if(!R) return null;
    var o=nrm(raw).trim().replace(/[?!.,…\s]+$/,'').replace(/[?!,:]/g,' ').replace(/\s+/g,' ');
    if(!R.test(o)||/\d+\s*(г|гр|грамм\S*|мл|шт\S*|кг)(\s|$)/.test(o)||/^(?:а\s+)?сколько(\s|$)/.test(o)||/^(?:а\s+)?(?:как|где|куда|можно\s+ли)\s+(?!я\s)/.test(o)) return null;   // «как выгрузить отчёт» — справка о приложении   // «сколько в среднем калорий за неделю» — как раньше
    var gap=/не\s+хвата|было\s+мало|недобрал/.test(o), r=rvPeriod(o);
    if(!r){ if(gap) return null; r={a:typeof jrIsoAdd==='function'?jrIsoAdd(todayISO(),-6):todayISO(),b:todayISO()} }
    if(gap&&r.a===r.b) return null;   // «чего мне не хватает сегодня» — как раньше (nutrAsk)
    if(typeof jrCompute!=='function'||typeof JR_N==='undefined') return null;
    if(BLS_ST!=='ok'){ try{ blsLoad() }catch(x){} return p('Загружаю базу продуктов, без неё не посчитать. Спроси ещё раз через пару секунд.') }
    var d=null; try{ d=jrCompute(r) }catch(e){}
    var rt=typeof jrRangeTxt==='function'?jrRangeTxt(r):r.a+' – '+r.b, HINT='<p class="mlHint">Из дневника, считаю так же, как в «Журнале». В дневник ничего не записал.</p>';
    QSET={kind:'review',r:r};
    if(!d||d.empty) return p('За '+esc(rt)+' в дневнике нет записей.')+HINT;
    var n=Math.round((new Date(r.b+'T12:00:00')-new Date(r.a+'T12:00:00'))/864e5)+1, one=n===1;
    var kn=goalNum('k'), mac=[['p','Б'],['f','Ж'],['c','У'],['fib','клетчатка']].map(function(x){ var v=d.mac[x[0]]; return v==null?null:x[1]+' '+fmt(v) }).filter(Boolean);
    var h=p('<b>Обзор: '+esc(rt)+'</b>')+p(one?'За день:':'Записи в '+d.days+' '+rvDays(d.days)+' из '+n+'. В среднем в день:')+
      '<p class="mbSum">'+(d.mac.k!=null?'<b>'+fmt(Math.round(d.mac.k))+' ккал</b>'+(kn>0?' ('+Math.round(d.mac.k/kn*100)+' % нормы)':''):'калории — нет данных')+(mac.length?' · '+esc(mac.join(' · ')):'')+'</p>';
    var MAIN={}; nutrList().forEach(function(e){ MAIN[e.id]=1 });   // «меньше нормы» — только главные вещества (как «где много»), не фтор и молибден, которых почти нет в базах
    /* средние за несколько дней — без сегодняшнего, он ещё не закончен (Астамур 22.12.2026) */
    var dn=d, cut=false; if(!one&&r.b===todayISO()&&typeof jrIsoAdd==='function'){ var full=null; try{ full=jrCompute({a:r.a,b:jrIsoAdd(r.b,-1)}) }catch(e){} if(full&&!full.empty){ dn=full; cut=true } }
    var rows=[], few=[], fewWho=[], ALL=JR_MAC.map(function(x){ var mt=nutrMeta(x.id)||{}; return {id:x.id,mac:1,t:x.t,u:x.u,v:d.mac[x.id],norm:mt.norm,lim:false,miss:d.miss&&d.miss[x.id]||0} })
      .concat(Object.keys(JR_N).filter(function(id){ return !JR_N[id].np }).map(function(id){ var x=JR_N[id]; return {id:id,t:x.t,u:x.u,v:d.v[id],norm:x.rec!=null?x.rec:null,lim:!!x.lim,miss:d.miss&&d.miss[id]||0} }));
    var NT={}; nutrList().forEach(function(e){ NT[e.id]=e.title });
    ALL.forEach(function(x){ if(!x.mac){ var id=x.id==='p'?'ph':x.id; if(NT[id]) x.t=NT[id] } });
    ALL.forEach(function(x){ var id=!x.mac&&x.id==='p'?'ph':x.id; if(!x.norm||!x.lim&&!(x.mac?x.id==='p'||x.id==='fib':MAIN[id])) return;
      var got=nutrGot(dn,id); if(got.v==null||got.miss>=0.3){ if(!x.lim){ few.push(x.t); fewWho=fewWho.concat(got.who) } return }
      rows.push({t:x.t,pct:got.v/x.norm*100,lim:x.lim}) });
    var low=rows.filter(function(x){ return !x.lim&&x.pct<80 }).sort(function(a,b){ return a.pct-b.pct }).slice(0,4);
    var over=rows.filter(function(x){ return x.lim&&x.pct>100 }).sort(function(a,b){ return b.pct-a.pct }).slice(0,3);
    var known=rows.filter(function(x){ return !x.lim }).length, poor=few.length>known;   // данных мало почти по всему — не говорю «всё в норме»
    if(few.length) few=nutrFew(few,fewWho);
    if(low.length) h+=p('Меньше всего от нормы: '+low.map(function(x){ return esc(cmpLow(x.t))+' '+Math.round(x.pct)+' %' }).join(', ')+'.');
    else if(known&&!poor) h+=p('Главные вещества — не меньше 80 % нормы.');
    if(over.length) h+=p('Больше нормы: '+over.map(function(x){ return esc(cmpLow(x.t))+' '+Math.round(x.pct)+' %' }).join(', ')+'.');
    if(few.length) h+=p(few);
    if(rows.length){ h+='<p class="mlHint">'+(cut?'Проценты — по законченным дням, без сегодняшнего.':one&&r.b===todayISO()?'День ещё не закончен, считаю по уже записанному.':'')+normTail(['EFSA','ВОЗ'])+'</p>' }
    /* CSV: все вещества журнала */
    var csvq=function(s){ s=String(window.HappyI18n&&window.HappyI18n.text?window.HappyI18n.text(String(s)):s); return /[;"\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s }, lines=[['Вещество','Ед.','В среднем в день','Норма','% нормы']];
    lines.push(['Калории','ккал',d.mac.k!=null?String(Math.round(d.mac.k)):'нет данных',kn>0?String(kn):'',d.mac.k!=null&&kn>0?String(Math.round(d.mac.k/kn*100)):'']);
    ALL.forEach(function(x){ lines.push([x.t,x.u,x.v==null?'нет данных':String(cmpNum(x.v)),x.norm?String(x.norm):'',x.v!=null&&x.norm?String(Math.round(x.v/x.norm*100)):'']) });
    var id='t'+(++CMP_N); CMP_T[id]={title:'Обзор '+rt,csv:'﻿'+csvq('Happy Meal · обзор '+rt+(one?'':' · дней с записями: '+d.days+' из '+n))+'\r\n'+lines.map(function(l){ return l.map(csvq).join(';') }).join('\r\n'),name:'happy-meal-'+fileWord('obzor')+'-'+r.a+(r.a===r.b?'':'_'+r.b)+'.csv'};
    var rep=document.getElementById('mealReportShare')?'<button class="chip" data-bot="jrreport:'+r.a+':'+r.b+'">Отчёт за период</button>':'';
    return h+cmpShareBtn(id).replace('</div>',rep+'</div>')+(d.energyCoverage&&d.energyCoverage.missing?'<p class="mlHint">У части записей нет данных — на самом деле чуть больше.</p>':'')+HINT;
  }
  function rvReport(a,b){
    if(typeof JR_PER==='undefined') return;
    var t=todayISO();
    if(b===t&&a===jrIsoAdd(t,-6)) JR_PER='week'; else if(b===t&&a===jrIsoAdd(t,-29)) JR_PER='month'; else if(a===t&&b===t) JR_PER='today'; else { JR_PER='custom'; JR_RNG={a:a,b:b} }
    try{ renderJournal() }catch(e){}
    var btn=document.getElementById('mealReportShare'); if(btn) btn.click();
  }
  /* ── ступень 2 · «как готовить»: «сколько варить гречку», «до какой температуры жарить свинину» (решение Астамура 22.11.2026 «да»).
     Ответ — только из справочника (cooking-library.js, библиотека cooking в meal-libraries): карточка сверена по двум источникам,
     под ответом одной строкой — откуда. Нет карточки — честное «пока не знаю», вопрос — в список «без ответа», в недостающее не идёт. */
  var COOK_V=/(^|\s)(?:с|по|от|за|при|до|у|об|пере)?(?:вар(?:и|я|ю|к)|жар(?:и|я|к)|запек|запечь|(?:ис)?печь(?:\s|$)|печ(?:ет|ется|ешь|ем)(?:\s|$)|пекут|испеч|туш(?:и|а)|готов(?:и|я|н)|приготов|коптить|закоптить|замач|замоч|отвар(?:и|ив))\S*/,
      COOK_Q=/(^|\s)(сколько|как|какой|какая|какое|какую|за сколько|до какой|при какой)(\s|$)/;
  // Действие, для которого карточка обычной варки продукта не даёт ответа.
  var PREP_V=/^(?:(?:вы|о|за|по)?чи(?:ст|щ)|очища|(?:(?:вы|об|при|с|на|раз|над|от)?рез|реж)|(?:от|под|раз|по)дел(?:и|я)|выну|вынима|добыва|добыть|добывают|извле|удал(?:и|я)|(?:до|вы)стать|(?:за)?марин(?:ова|у)|увар(?:и|ива)|взби(?:ть|ва)|раскат|обсыпа|процеж|процед|протер|протир|перетир|(?:на|от)?жима|отжать|измельч|просеи|просея|шинко|нашинк|припыл|смолоть|перемол|молоть|растер|растирать|размеш|разобрать$|сверну|закрути|смягчи|подготов|обработа|срез|избав|насуш|подсуш|раскол|слепи|залеп|заморажива|заморозить|отбива|вымыть|прижат|прижима|распыли|осветли|увлажн|засахари|соскабли|вымочи|вымачи|промыва|промыть|собрать|надсека|надсеч|подпали|черпа|разогре|соскабл|перелива|разбавля)/;
  var STORE_Q=/(?:^|\s)(?:хранить|хранят|хранит(?:ся|ься)|хранятся|срок(?:и)? (?:годности|хранения)|где (?:лучше )?держать)(?:\s|$)/;
  function kitchenFood(s,L){
    if(/(?:кухн|сковород|кастрюл|противе?н|блендер|венчик|мякот|кожур|цедр|начинк|глазур|варк|кипят|маринад|засахар|щуп|паниров|рассол|приправ|перед подачей|шпажк|кофевар|завар|струч|сушилк|отвар|замес|перед салатом)/.test(s)||L.find(s,'cook')) return true;
    if(/(?:слой|часть|порци)/.test(s)&&/(?:банк[иеу]|контейнер|миску|формочку)/.test(s)) return true;
    var words=(s.match(/[а-я]{3,}/g)||[]).filter(function(w){return !/^(?:как|что|где|чем|како|сколько|нужн|хран|срок|можно|после|лучше|должн)/.test(w)});
    function named(head){return head&&words.some(function(w){return w.slice(0,3)===head.slice(0,3)&&sim(w,head)>=1.8})}
    return typeof BLS_W!=='undefined'&&BLS_W.some(function(ws){return ws&&named(ws[0])})||
      typeof LIST!=='undefined'&&LIST.some(function(f){return f.w&&named(f.w[0])});
  }
  function cookMissing(o,storage){
    missLog('вопросы без ответа (не продукты)',o,o);
    return p('Пока не знаю, как это '+(storage?'хранить':'готовить')+': такой карточки в справочнике ещё нет. Вопрос записал, чтобы добавить.')+'<p class="mlHint">В дневник ничего не записал.</p>';
  }
  function cookAsk(o,asked){   // «надо ли замачивать нут» — тоже вопрос «как готовить» (Астамур 23.11.2026); приёмы tipAsk отвечают раньше
    if(foodPropertyQuestion(o)) return null;
    speechFixes().forEach(function(r){ o=o.replace(r[0],r[1]) });   // «фасоль кинди» — искажения речи из словаря и здесь (24.11.2026)
    if(/\d+\s*(г|гр|грамм\S*|мл|шт\S*|кг)(\s|$)/.test(o)) return null;
    var head=/^(?:а\s+|скажи,?\s+|подскажи,?\s+)?(?:сколько|как|какая|какое|какой|за сколько|до какой|при какой|надо ли|нужно ли|обязательно ли|стоит ли)(\s|$)/.test(o)||/^(?:а\s+)?температура\s+готовности(\s|$)/.test(o);
    if(!(head||asked&&COOK_Q.test(' '+o+' '))||!COOK_V.test(' '+o+' ')) return null;
    if(/(^|\s)(что|чего)\s+(?:бы\s+)?(?:мне\s+)?(?:при)?готов/.test(o)) return null;   // «что приготовить на ужин» — совет блюда, не «как готовить»
    var L=typeof HappyCookingLibrary!=='undefined'?HappyCookingLibrary:null, HINT='<p class="mlHint">В дневник ничего не записал.</p>';
    if(!L||L.state==='fail'){ if(L) L.load(); return p('Справочник готовки сейчас не открылся: нужен интернет. Спроси ещё раз чуть позже.')+HINT }
    if(L.state!=='ok'){ L.load(); return p('Справочник готовки ещё загружается. Спроси ещё раз через пару секунд.')+HINT }
    var c=L.find(o);
    if(!c) return cookMissing(o);
    QSET={kind:'cook',q:o,id:c.id};   // «в холодную или кипящую воду кладут?» — уточнение к этой карточке (05.12.2026)
    var src=c.sources.map(function(id){ var x=L.sources[id]; return x?'<a href="'+esc(x.url)+'" target="_blank" rel="noopener">'+esc(x.title)+'</a>':'' }).filter(Boolean).join(', ');
    return p(esc(c.answer))+'<p class="mlHint">Источник: '+src+'. В дневник ничего не записал.</p>';
  }
  /* ── ступень 2 · «рецепты из готового»: «рецепт плова», «как приготовить гречку с курицей» (решение Астамура 23.11.2026 «да»).
     Ищет только то, что уже есть в приложении, по порядку: «Мои рецепты» → рецепты подборок (состав и шаги) и справочника рецептов
     (recipes-library.js, Meal 34.30: состав, шаги, источник; при равном совпадении первым — справочник) → блюда узбекского каталога
     (состав на порцию и рецептура-источник). Своих рецептов бот не пишет: нет такого — «пока нет», вопрос — в список «без ответа». */
  var RCP_STOP=/^(с|со|и|на|из|в|во|для|без|по|мне|пожалуйста|пж|дома|какой|какой-нибудь|нибудь|какую|домашн\S*|вкусн\S*|прост\S*|обычн\S*|хорош\S*|настоящ\S*|классическ\S*|правильн\S*|самый|самого|самые|рецепт\S*|блюд\S*|человек\S*|порци\S*|четверых|двоих|троих|семью|всех)$/;
  function rcpStem(w){ w=String(w).toLowerCase().replace(/ё/g,'е').replace(/[^а-яa-z-]/g,''); var s=w.replace(/(ами|ями|ов|ев|ей|ой|ий|ый|ая|ое|ые|ую|ом|ем|ам|ям|ах|ях|а|я|ы|и|у|ю|е|о|ь)$/,''); return s.length>=3?s:w }
  function rcpWords(t){ return String(t).toLowerCase().replace(/ё/g,'е').split(/[^а-яa-z-]+/).filter(function(w){ return w&&!RCP_STOP.test(w)&&!/^\d/.test(w) }).map(rcpStem).filter(function(w){ return w.length>=2 }) }
  /* одно слово — «плова» и «плов», «курицей» и «куриной»; «мёдом» и «медовик» — разные */
  function rcpHit(a,b){ if(a===b) return true; if(a.length<3||b.length<3) return false;
    var n=0; while(n<a.length&&n<b.length&&a[n]===b[n]) n++; return n>=Math.min(a.length,b.length)-1&&n>=Math.max(3,Math.max(a.length,b.length)-3) }
  function rcpPool(){
    var out=[];
    (DB.recipes||[]).forEach(function(r){ if(r&&r.t) out.push({kind:'mine',r:r,col:null,t:r.t,pr:0}) });
    var RL=typeof HappyRecipesLibrary!=='undefined'&&HappyRecipesLibrary.state==='ok'?HappyRecipesLibrary:null;
    if(RL) RL.recipes.forEach(function(r){ out.push({kind:'lib',lib:r,t:r.t,min:r.min,alias:r.aka||[],pr:1}) });   // при равном совпадении — раньше подборки: «хлеб» — это хлеб, а не «творог с хлебом»
    (typeof COLS!=='undefined'?COLS:[]).forEach(function(c){ c.items.forEach(function(r){ out.push({kind:'col',r:r,col:c,t:r.t,min:r.min,pr:1}) }) });
    if(catOn()) catDishes(null,{from:'uzbek'}).forEach(function(x){ var f=FOODS[x.fid]; x.pr=2; x.alias=((f.recipe||{}).aliases||[]).filter(function(a){ return !/кухня/.test(a) }); out.push(x) });
    return out;
  }
  /* голова названия — до первого «с / на / из / в / без…», запятой или двоеточия: «Плов» в «Плов с куриной грудкой», «Куриный суп» в «Куриный суп с лапшой» */
  function rcpHead(t){ return rcpWords(String(t).toLowerCase().replace(/ё/g,'е').split(/[,:;(]|\s(?:с|со|на|из|в|во|без|и|для|по|под|ва)\s/)[0]) }
  function rcpFind(q,head){
    var want=rcpWords(q); if(!want.length) return [];
    return rcpPool().map(function(x,i){
      var own=rcpWords(x.t), al=(x.alias||[]).map(rcpStem);
      if(!want.every(function(w){ return own.concat(al).some(function(o){ return rcpHit(w,o) }) })) return null;
      if(head&&![x.t].concat(x.alias||[]).some(function(t){ return rcpHead(t).some(function(o){ return rcpHit(want[0],o) }) })) return null;   // «как приготовить куриную грудку» — не «Плов с куриной грудкой»: спрошенное должно быть самим блюдом (29.11.2026)
      x.extra=own.filter(function(o){ return !want.some(function(w){ return rcpHit(w,o) }) }).length; x.i=i; return x }).filter(Boolean)
      .sort(function(a,b){ return a.pr-b.pr||a.extra-b.extra||a.i-b.i });
  }
  function uzHow(f){   // из заметки каталога — только первая фраза и только если это про готовку, а не служебная пометка о расчёте
    var s=String((f.recipe||{}).processNote||'').split(/[.;]/)[0].trim();
    return s&&!/\d/.test(s)&&s.length<=160&&/(обжар|туш|вар|на пару|запек|выпек|жар|готов|печ)/i.test(s)&&!/(масс|расч|вес|ингредиент)/i.test(s)?s+'.':'';
  }
  /* справочник рецептов: время («45 мин», «1 ч 20 мин») и порции («5 порций по 200 г», «18 ст. л. по 15 г») */
  function rcpTime(m){ m=Math.round(m); if(m<60) return m+' мин'; var h=Math.floor(m/60), r=m%60; return h+' ч'+(r?' '+r+' мин':'') }
  function rcpPortions(r){
    var n=r.serves, u=r.unit, k=n%10===1&&n%100!==11?0:n%10>=2&&n%10<=4&&(n%100<12||n%100>14)?1:2;
    var W={'порция':['порцию','порции','порций'],'кусок':['кусок','куска','кусков'],'тарелка':['тарелку','тарелки','тарелок'],'ломтик':['ломтик','ломтика','ломтиков'],'шар теста':['шар теста','шара теста','шаров теста']};
    var uw=W[u]?W[u][k]:/^порция /.test(u)?W['порция'][k]:u;
    return uw+' по '+(r.pg>=50?Math.round(r.pg/5)*5:r.pg)+' г';
  }
  /* «Записать порцию»: состав рецепта на одну порцию; продукт с кодом BLS — сразу, без кода («укроп») — разбором строки, как голос */
  function rcpLibLines(r){
    if(typeof BLS_ST!=='undefined'&&BLS_ST!=='ok'){ if(typeof blsLoad==='function') blsLoad(); return null }
    var out=[];
    r.lines.forEach(function(l){ var g=Math.round(l.g/r.serves*10)/10; if(!(g>0)) return;
      if(l.b){ var fid=bindTmp(l.b); if(FOODS[fid]){ out.push({id:'l'+(++SEQ),raw:'',q:g,u:'г',g:g,fid:fid,alts:[],st:'ok',name:''}); return } }
      parseText((l.q||l.n)+' '+(g<1?g:Math.round(g))+' г').lines.forEach(function(x){ out.push(x) }) });
    return out;
  }
  function rcpSteps(x){
    var r=x.lib, RS=HappyRecipesLibrary.sources;
    var h=p('<b>'+esc(r.t)+'</b> · по шагам')+'<ol>'+r.steps.map(function(s){ return '<li>'+esc(s)+'</li>' }).join('')+'</ol>';
    (r.safety||[]).forEach(function(s){ var sr=RS[s.src]; h+=p('⚠️ '+esc(s.text)+(sr?' (<a href="'+esc(sr.url)+'" target="_blank" rel="noopener">'+esc(sr.title)+'</a>)':'')) });
    var also=(r.also||[]).map(function(id){ return RS[id] }).filter(Boolean);
    return h+'<p class="mlHint">'+(also.length?'Сверено ещё с: '+also.map(function(sr){ return '<a href="'+esc(sr.url)+'" target="_blank" rel="noopener">'+esc(sr.title)+'</a>' }).join('; ')+'. ':'')+'В дневник ничего не записал.</p>';
  }
  function rcpShow(S,list,more){
    var x=list[0], seq=(S.adv&&S.adv.seq||0)+1, h='', HINT='В дневник ничего не записал.';
    S.adv={want:{ings:[]},list:list,shown:list.length,seq:seq};
    var key=seq+'.0';
    if(x.kind==='col'){
      h=p('<b>'+esc(x.t)+'</b>'+(x.min?' · '+x.min+' мин':''))+p('Состав: '+esc(String(x.r.x).replace(/\.$/,''))+'.')+p(esc(x.r.st))+
        chips([['advopen:'+key,'Открыть'],['advlog:'+key,'Записать']])+'<p class="mlHint">Рецепт из подборки «'+esc(x.col.t)+'» в приложении. '+HINT+'</p>';
    } else if(x.kind==='lib'){
      var RS=HappyRecipesLibrary.sources, r=x.lib, sr=RS[r.src];
      h=p('<b>'+esc(r.t)+'</b> · '+esc(r.time||rcpTime(r.min)))+p('Состав на '+r.serves+' '+esc(rcpPortions(r))+': '+esc(String(r.x).replace(/\.$/,''))+'.')+p(esc(r.st))+
        chips([['advsteps:'+key,'Подробно по шагам'],['advlog:'+key,'Записать порцию']])+
        '<p class="mlHint">'+(sr?'Источник: <a href="'+esc(sr.url)+'" target="_blank" rel="noopener">'+esc(sr.title)+'</a>. ':'')+HINT+'</p>';
    } else if(x.kind==='mine'){
      var comp=(x.r.lines||[]).filter(function(l){ return FOODS[l.fid] }).map(function(l){ return FOODS[l.fid].n+' '+Math.round(l.g)+' г' }).join(', ');
      h=p('<b>'+esc(x.t)+'</b> — твой рецепт')+(comp?p('Состав: '+esc(comp)+'.'):'')+chips([['advlog:'+key,'Записать']])+'<p class="mlHint">Шагов в «Моих рецептах» нет, только состав. '+HINT+'</p>';
    } else {
      var f=FOODS[x.fid], r=f.recipe||{}, y=r.yieldGrams>0?r.yieldGrams:null, k=y?x.g/y:1, how=uzHow(f), url=r.source&&r.source.url;
      var ing=(r.ingredients||[]).map(function(i){ return String(i.name).split(',')[0].trim().toLowerCase()+' '+Math.max(1,Math.round(i.grams*k))+' г' }).join(', ');
      var lab=String(r.sourceLabel||'').split(';')[0].split(' · ')[0].replace(/,\s*с\.\s*[\d–-]+/,'').trim().replace(/\.$/,'');
      h=p('<b>'+esc(x.t)+'</b> · узбекская кухня')+p('Состав на '+(x.u==='г'?Math.round(x.g)+' г':x.u==='порция'?'порцию '+Math.round(x.g)+' г':'1 '+esc(x.u)+' '+Math.round(x.g)+' г')+' (сырые продукты): '+esc(ing)+'.')+(how?p(esc(how)):'')+
        chips([['advopen:'+key,'Открыть'],['advlog:'+key,'Записать порцию']])+
        '<p class="mlHint">'+(url?'Источник: <a href="'+esc(url)+'" target="_blank" rel="noopener">'+esc(lab||'рецептура')+'</a>. ':'')+HINT+'</p>';
    }
    var rest=list.slice(1,4);
    if(rest.length) h+=p('Есть ещё:')+chips(rest.map(function(y,j){ return ['rcpshow:'+seq+'.'+(j+1),y.t] }));
    return h;
  }
  /* «рецепт X», «дай рецепт X», «как приготовить / сделать / испечь X» */
  var recipeQuestion=portionData.recipe_question;
  function recipeTerm(w){
    var form=recipeQuestion.variants.find(function(pair){return actRx(pair[0]).test(w)});
    return form?form[1]:w
  }
  // Check the dish name first. A title can identify the dish, ingredients only qualify it.
  function recipeByDish(q,pool){
    var C=recipeQuestion, before=q.split(/\s(?:из|с|со|без|на|для|к)\s/)[0];
    var heads=before.split(/[^а-яa-z-]+/).filter(function(w){return w&&!ADJ.test(w)&&!ADJF.test(w)&&!RCP_STOP.test(w)&&!actRx(C.soft).test(w)}).map(rcpStem).map(recipeTerm);
    var dish=heads.some(function(w){return KINDHEAD.test(w)||actRx(C.dish).test(w)});
    var want=rcpWords(q).filter(function(w){return !actRx(C.soft).test(w)}).map(recipeTerm);
    if(!want.length)return {dish:false,list:[]};
    var excluded=actRx(C.excluded).exec(q);
    var list=pool.filter(function(x){
      var names=[x.t].concat(x.alias||[]), named=names.some(function(name){
        return rcpHead(name).map(recipeTerm).some(function(w){return heads.includes(w)})
      });
      if(!named)return false;
      // Одно общее слово в длинном названии не превращает продукт в название самостоятельного блюда.
      if(!dish) dish=names.some(function(name){
        return rcpWords(name).map(recipeTerm).join(' ')===heads.join(' ')
      });
      if(excluded&&!nrm(x.t).includes(' без '+excluded[1]+' '))return false;
      var words=rcpWords(names.join(' ')).map(recipeTerm);
      if(x.lib) words=words.concat(rcpWords(x.lib.lines.map(function(l){return l.n}).join(' ')).map(recipeTerm));
      return want.every(function(w){return words.some(function(o){return rcpHit(w,o)})})
    });
    return {dish:dish,list:list};
  }
  function rcpAsk(S,raw){
    var o=nrm(raw).trim().replace(/[?!.,…\s]+$/,'').replace(/,/g,' ').replace(/\s+/g,' ');
    var C=recipeQuestion, pantryText=o.replace(actRx(C.pantry_clause),'');
    var suggestion=actRx(C.from_pantry).exec(pantryText)||actRx(C.from_ingredient).exec(pantryText)||actRx(C.pantry_order).exec(pantryText);
    if(suggestion){
      var previousMenu=S.adv;
      var offer=advice(S,'что приготовить из '+suggestion[1]+(suggestion[2]||''));
      var menu=S.adv, ingredients=menu&&menu.want&&menu.want.ings;
      if(!offer||menu===previousMenu||!ingredients||ingredients.length<2)return offer;
      var settings=SP.advice();
      menu.list=menu.list.filter(function(dish){
        var known=ingsIn(settings,(dish.comps||[]).join(' '));
        return ingredients.every(function(ingredient){return known.includes(ingredient)})
      });
      menu.shown=0;
      return advShow(S,settings,true)
    }
    o=o.replace(actRx(C.polite),'рецепт ').replace(actRx(C.modal_end),'рецепт $1');
    var ingredients=actRx(C.ingredients_lead).exec(o)||actRx(C.ingredients_end).exec(o);
    if(ingredients){
      // «Состав кефира» относится к самому продукту. Одного совпадения в начинке или гарнире недостаточно.
      var dishName=rcpWords(ingredients[1]).map(recipeTerm);
      var knownDish=dishName.some(function(w){return KINDHEAD.test(w)||actRx(C.dish).test(w)});
      if(!knownDish&&!rcpPool().some(function(x){
        return [x.t].concat(x.alias||[]).some(function(title){
          return rcpWords(title).map(recipeTerm).join(' ')===dishName.join(' ')
        })
      }))return null;
      o='рецепт '+ingredients[1]
    }
    var composition=new RegExp('(?:^| )'+C.composition+' (.+)$').exec(o);
    var postfix=new RegExp('^(.+?) как (?:их |его |ее )?(?:'+C.ask_cook+')$').exec(o);
    var request=new RegExp('^(.+?) (?:'+C.request+') (?:его )?рецепт(?: ('+C.recipe_qualifier+' .+))?$').exec(o);
    if(composition&&actRx(C.meal_target).test(composition[1]))return null;
    if(composition){
      o='рецепт '+composition[1].replace(actRx(C.presentation_end),'');
      // «Из чего делают сыр» — вопрос о продукте, а не о сырниках: рецепт, только если названо само блюдо.
      var asked=rcpWords(o.slice(7)).map(recipeTerm);
      var shown=rcpFind(o.slice(7))[0];
      if(!shown&&!asked.some(function(w){return KINDHEAD.test(w)||actRx(C.dish).test(w)}))return null;
      if(shown&&![shown.t].concat(shown.alias||[]).some(function(title){ return asked.includes(rcpWords(title).map(recipeTerm)[0]) }))return null;
    }
    else if(request){
      var subject=request[1].replace(new RegExp('^(?:хочу|хотелось бы) (?:'+C.ask_cook+') '),'')
        .replace(new RegExp(' хочу (?:'+C.ask_cook+')$'),'');
      o='рецепт '+subject+(request[2]?' '+request[2]:'');
    } else if(postfix){
      var subject=postfix[1], pantry=actRx(C.pantry_lead).exec(subject);
      if(pantry) subject=pantry[2].replace(/ на н[её]м$/,'')+' на '+pantry[1];
      o='как приготовить '+subject
    }
    o=o.replace(new RegExp('^(?:'+C.request+') (?:домашний )?рецепт '),'рецепт ')
      .replace(new RegExp('^(рецепт .+?) '+C.suffix+'$'),'$1');
    if(/(?:^| )рецепт /.test(o))o=o.replace(actRx(C.presentation),'');
    if(/\d+\s*(г|гр|грамм\S*|мл|шт\S*|кг)(\s|$)/.test(o)) return null;
    o=o.replace(/^(дай|покажи|скажи|подскажи) пожалуйста /,'$1 ')
       .replace(/^что (?:нужно|надо) из продуктов для /,'рецепт ');
    var lead='^(?:а\\s+)?(?:(?:скажи|подскажи|дай|покажи|напиши|пришли|скинь|знаешь|нужен|есть|хочу|можно|мне бы)\\s+)?(?:мне\\s+)?(?:у тебя\\s+)?(?:(?:какой-нибудь|какой|хороший|простой)\\s+)?';
    var mr=o.match(new RegExp(lead+'рецепт(?:ы|ик)?\\s+(.+)$')), mh=!mr&&o.match(new RegExp('^(?:а )?(?:(?:скажи|подскажи) )?(?:мне )?как (?:(?:правильно|лучше|вкусно|быстро) )?('+C.ask_cook+') (.+)$'));
    if(!mr&&!mh) return null;
    var q=(mr?mr[1]:mh[2]).replace(/\s+на\s+(\S+\s+)?(человек\S*|персон\S*|четверых|двоих|троих|семью|всех|компанию)(\s|$).*/,'').trim();
    if(/^(сохран|добав|созда|запис|удал|измен|поменя|отред|свой|своего|мой|моего|мои|в приложени|в дневник)/.test(q)) return null;
    if(/^(для|без|на\s+(завтрак|обед|ужин|перекус|вечер|утро))(\s|$)/.test(q)) return null;   // «рецепт на ужин» — это совет блюда (advice)
    if(/^(из|с|со)\s/.test(q)){ var av=advice(S,'что приготовить '+q); if(av) return av; q=q.replace(/^\S+\s+/,'') }   // «рецепт с курицей» — тоже совет: что приготовить с курицей   // «рецепт — как сохранить свой» — справка о приложении
    if(mh&&/^(отч|цел|напомин|шорткат|экспорт|импорт|скрин|фото|голос|диктов|аккаунт|вход|норм)/.test(q)) return null;
    var L=typeof HappyCookingLibrary!=='undefined'?HappyCookingLibrary:null;
    if(mh&&L&&L.state==='ok'&&L.find(o)&&rcpWords(q).length<2&&!(postfix&&rcpFind(q,true).length)) return null;   // «как приготовить гречку» — карточка «как готовить»
    var list=rcpFind(q,!!mh), neg=actRx(C.excluded).exec(q);
    if(neg) list=list.filter(function(x){return nrm(x.t).includes(' без '+neg[1]+' ')});
    if(list.length) return rcpShow(S,list);
    var byDish=recipeByDish(q,rcpPool());
    if(byDish.list.length) return rcpShow(S,byDish.list);
    if(mh&&!postfix){
      var fullCard=L&&L.state==='ok'&&L.find(o);
      var parts=q.split(actRx(C.dish_relation));
      if(fullCard&&(parts.length===1||actRx(C.ready_component).test(q)||actRx(C.heat_method).test(q))){
        var nouns=parts[0].split(/ +/).filter(function(w){return w&&!ADJ.test(w)&&!ADJF.test(w)&&!RCP_STOP.test(w)});
        if(nouns.some(function(w){return L.find('как '+mh[1]+' '+w)===fullCard}))return null
      }
      if(!fullCard&&rcpWords(q).length===1){   // «как сделать яичницу»: блюдо с ней есть, а самой нет — ответ справочника готовки (29.11.2026)
        if(/^сдела/.test(mh[1])&&rcpFind(q).length){var ck0=cookAsk('как приготовить '+q,false);if(ck0)return ck0}
        return null
      }
    }
    if(mh&&!byDish.dish){
      if(/^сдела/.test(mh[1])&&rcpFind(q).length){var ck=cookAsk('как приготовить '+q,false);if(ck)return ck}
      return null
    }
    if(catOn()&&typeof MealUzbek!=='undefined'&&MealUzbek.status()==='loading'||typeof HappyRecipesLibrary!=='undefined'&&HappyRecipesLibrary.state==='loading') return p('Каталог блюд ещё загружается. Спроси ещё раз через пару секунд.');
    missLog('вопросы без ответа (не продукты)',o,o);
    return p('Такого рецепта у меня пока нет. Ищу только среди «Моих рецептов», подборок приложения, проверенных рецептов справочника и узбекских блюд, свои не придумываю. Вопрос записал, чтобы добавить.')+'<p class="mlHint">В дневник ничего не записал.</p>';
  }
  /* ── ступень 2 · кулинарные приёмы: «когда солить рис», «почему картошка тушится», «яйца в холодную или кипящую воду»
     (решение Астамура 23.11.2026 «да»). Карточки tip справочника cooking, у каждой два источника; где спорят — обе версии.
     Только вопрос: «посолил рис» без вопроса — не сюда. Исключение — карточка с полем always (пожар: «масло загорелось»,
     решение Астамура 24.11.2026 «да»): если фраза без вопроса подходит под always, карточка отвечает сразу. */
  function tipAsk(raw){
    var o=nrm(raw).trim().replace(/[!.,…\s]+$/,''), q=/\?$/.test(o); o=o.replace(/\?+$/,'').trim();
    if(foodPropertyQuestion(o)) return null;
    if(/\d+\s*(г|гр|грамм\S*|мл|шт\S*|кг)(\s|$)/.test(o)) return null;
    var isQ=q||/это (?:от .* )?могло быть/.test(o)||/(^|\s)(когда|как|почему|зачем|нужно ли|надо ли|можно ли|стоит ли|в начале|в конце|до или после|сразу или|правильно ли|чем|что|какую|какой|сколько|отчего|или)(\s|$)/.test(o);
    var L=typeof HappyCookingLibrary!=='undefined'?HappyCookingLibrary:null;
    if(!isQ&&(!L||L.state!=='ok')) return null;   // без вопроса справочник не ждём и не перечитываем: запись еды идёт, как раньше
    if(!L||L.state!=='ok'){ if(L&&L.state!=='loading') L.load(); return null }   // справочник не готов — дальше «как готовить» скажет, что с ним
    var c=L.find(o,'tip');
    if(c&&advOff(c,raw)) c=null;
    if(!isQ){ var al=c&&c.always, hit=false; try{ hit=!!al&&new RegExp(al).test(' '+o+' ') }catch(e){} if(!hit) return null }   // без вопроса отвечает только карточка с always, и только на свои слова
    if(!c){   // «когда солить суп» — приём, которого ещё нет: честно «пока не знаю», в список «без ответа», а не в недостающие продукты
      if(!/(^|\s)(солить|солят|посолить|подсолить|досолить|соль)(\s|$)/.test(o)||!/(когда|в начале|в конце|до или после|сразу|заранее|в какой момент|нужно ли|надо ли|можно ли)/.test(o)) return null;
      var budget=/(?:за день|дневн\S* норм|входит в норм|в сутки)/.test(o)&&L.find(o,'advice');
      if(budget) return libReply(L,budget);
      var boiled=L.find(o,'cook');
      if(boiled&&/(?:солят|солить|посолить|соли|соль) (?:в конце|в начале|после|перед|сразу)/i.test(boiled.answer)) return libReply(L,boiled);
      missLog('вопросы без ответа (не продукты)',o,o);
      return p('Пока не знаю, когда это солить: такого приёма в справочнике ещё нет. Вопрос записал, чтобы добавить.')+'<p class="mlHint">В дневник ничего не записал.</p>' }
    QSET={kind:'cook',q:o,id:c.id};
    var src=c.sources.map(function(id){ var x=L.sources[id]; return x?'<a href="'+esc(x.url)+'" target="_blank" rel="noopener">'+esc(x.title)+'</a>':'' }).filter(Boolean).join(', ');
    return p(esc(c.answer))+'<p class="mlHint">Источник: '+src+'. В дневник ничего не записал.</p>';
  }
  /* ── ступень 2 · замены: «чем заменить муку в сырниках», «что можно вместо майонеза», «можно ли сметану заменить йогуртом»
     (решение Астамура 23.11.2026 «да»). Карточки swap справочника cooking, у каждой два источника; где спорят — обе версии.
     Только вопрос: команды дневника «замени кефир на ряженку», «вместо капучино латте» сюда не попадают. */
  /* Назвал болезнь или аллергию — замены для здоровых молчат: при аллергии на молоко бот предлагал сухое молоко, на пшеницу — хлебные сухари,
     при диабете — мёд. Остаются замены, где самого продукта нет (карта ситуаций, 218; 24.12.2026) */
  var SWAP_ILL={'swap-yaica':/аллерги\S* (?:\S+ )*(?:яйц|яиц|яич)/,'swap-maslo-slivochnoe':/аллерги|непереносим|не переношу|лактоз/,'adv-napitki-zamena':/^(?!.*аллерги)/},
      SHUN=[],   // на что аллергия, если человек назвал её сегодня раньше (S.avoid): «чем заменить молоко в тесте» следующим сообщением — тоже не сухое молоко
      SAID='';   // вся фраза: «у меня аллергия на молоко, на что заменить молоко» вопросом о болезни не признана, WHOLE пусто, а сухое молоко так же опасно (25.12.2026)
  /* 'ill' — названа болезнь или аллергия, 'same' — человеку нельзя сам продукт из замены («я веган, чем заменить молоко» — сухим), '' — замена подходит */
  function swapOff(c){
    var B=window.HappyKnowledge, whole=WHOLE||(B&&B.health&&B.health(SAID)?SAID:''), swap=/^swap-|-vmesto-/.test(c.id),
        own=SAID.split(/[,;.!?…]+/).reduce(function(l,part){ return l.concat(/нельзя ли /i.test(part)?[]:bansOf(part).nots) },[]);
    function fits(t){ return !!SWAP_ILL[c.id]&&SWAP_ILL[c.id].test(t) }
    function has(list){
      return swap&&list.some(function(g){ return nrm(c.answer).split(/[^а-я]+/).some(function(w){ return ingHit(g,w) }) })&&!fits('аллергия на '+list.map(function(g){ return g.name_ru }).join(' '));
    }
    if(whole) return (swap||/замен|вместо/.test(nrm(whole)))&&!fits(nrm(whole))?'ill':'';
    return has(SHUN)?'ill':has(own)?'same':'';
  }
  function swapAsk(raw){
    var o=nrm(raw).trim().replace(/[!.,…\s]+$/,''), q=/\?$/.test(o); o=o.replace(/\?+$/,'').trim();
    if(foodPropertyQuestion(o)) return null;
    if(/\d+\s*(г|гр|грамм\S*|мл|шт\S*|кг)(\s|$)/.test(o)) return null;
    var ask=/^можно ли\s.*\sвместо\s/.test(o)||/^нет\s+\S+[, ]+что\s+(положить|взять|добавить)\s+(?:\S+\s+)?(?:в|во|вместо)\s+(?!рацион|меню|день|дорог)/.test(o)||
      /(^|\s)(чем|на что)(\s+(же|бы|еще|ещё|лучше|можно|могу|мне|нам|я|ты))*\s+(замен\S*|подмен\S*)/.test(o)||   // «чем заменить», «на что можно заменить»
      /^(а\s+|и\s+|какая\s+|какую\s+|есть\s+ли\s+|нужна\s+|подскажи\S*\s+)?замен(а|у|ы)(\s+(для|у))?\s+\S/.test(o)||   // «замена сливочному маслу в выпечке»
      /(^|\s)(можно|могу|можем|нельзя|получится|подойд\S*|пойд\S*|сгодит\S*|что\s+(можно\s+)?(взять|положить|добавить|использовать|подойдет|подойдёт)?)(\s+\S+){0,3}\s+(вместо|заменить|замен\S*)\s+\S/.test(o)||   // «а можно вместо муки манку», «что можно вместо майонеза», «можно ли заменить сметану»
      /(^|\s)что\s+вместо\s+\S/.test(o)||
      q&&/(^|\s)(вместо|заменить|заменят|заменит)\s+\S/.test(o)&&!/^(замени|поменяй|перепиши|вместо\s+\S+\s+(запиши|был|пил|ел))/.test(o);
    if(!ask) return null;
    var L=typeof HappyCookingLibrary!=='undefined'?HappyCookingLibrary:null;
    if(!L||L.state!=='ok'){
      if(L&&L.state!=='loading') L.load();
      return p('Справочник замен ещё загружается. Спроси ещё раз через пару секунд.')+'<p class="mlHint">В дневник ничего не записал.</p>' }
    if(L.find(o,'advice')) return null;   // «если вместо сахара всегда брать подсластитель, есть смысл» — совет (adviceAsk / knowAsk), а не замена в рецепте (пакет C, 26.11.2026)
    var c=L.find(o,'swap');
    if(!c){ var t=L.find(o,'tip'); if(t&&/вместо|замен/.test(t.said||'')) c=t; else if(t) return null }   // замены нет, а приём о замене есть: «можно заменить шоколад какао» — отвечает он (24.11.2026, Астамур «поправляй»); другой приём — как раньше, через tipAsk
    if(c&&c.id==='swap-saxar-med'&&/(^|\s)(ча[йяюе]|чаем|кофе|какао|каш\S*|овсянк\S*|напит\S*|компот\S*|йогурт\S*|творог\S*|мюсли|гранол\S*|завтрак\S*)(\s|$)/.test(o)){ var sk=knowRule(raw); if(sk) return sk }   // «чем мне заменить сахар в чае» — не о выпечке, в базе об этом своя справка
    var off=c?swapOff(c):'';
    if(off==='ill') return knowCase(SAID)||toDoctor();
    if(!c||off){ missLog('вопросы без ответа (не продукты)',o,o);
      return p('Пока не знаю, чем это заменить: такой замены в справочнике ещё нет. Вопрос записал, чтобы добавить.')+'<p class="mlHint">В дневник ничего не записал.</p>' }
    var src=c.sources.map(function(id){ var x=L.sources[id]; return x?'<a href="'+esc(x.url)+'" target="_blank" rel="noopener">'+esc(x.title)+'</a>':'' }).filter(Boolean).join(', ');
    return p(esc(c.answer))+'<p class="mlHint">Источник: '+src+'. В дневник ничего не записал.</p>';
  }
  /* ── ступень 2 · советы по питанию: «можно ли есть сладкое на ночь», «сколько соли в день», «можно ли пропускать завтрак»
     (решение Астамура 23.11.2026 «да»). Карточки advice справочника cooking: общие нормы для здоровых взрослых (ВОЗ, EFSA, NHS, DGE),
     у каждой два источника; где наука спорит — обе версии. Под нормой — своя цифра за сегодня из дневника (mine).
     Болезни, беременность, дети, лекарства — короткое «это к врачу», без совета. Только вопрос; «съел/сегодня» — счётчики (nutrAsk). */
  var ADV_MED=/(диабет|беремен|кормлю грудью|кормящ|гв(\s|$)|гастрит|(^|\s)язв|давлени|гипертон|холестерин|подагр|аллерги|болезн|болею|болит|лекарств|таблетк|антибиотик|(^|\s)(ребен|ребенк|детям|детей|дети|ребенку)|сердц|почк[аеиуо]|щитовидк|онколог|(^|\s)рак(\s|$)|панкреат|желчн|диагноз)/;
  function advMine(c){
    var key=c.mine; if(!key||typeof jrCompute!=='function') return '';
    var t=todayISO(), d; try{ d=jrCompute({a:t,b:t}) }catch(x){ return '' }
    if(!d||d.empty) return '';
    var v=key==='sug'?d.v.sug:key==='salt'?(d.v.na!=null?d.v.na*2.5/1000:null):key==='fib'?d.mac.fib:key==='prot'?d.mac.p:key==='caf'?d.v.caf:null;
    if(v==null) return '';
    var n=nutrNum(v);
    if(key==='sug') return 'Сегодня по дневнику у тебя '+n+' г всех сахаров — вместе с сахаром фруктов и молока, так что свободного из них меньше.';
    if(key==='salt') return 'Сегодня по дневнику около '+n+' г соли — без той, что добавлена при еде.';
    if(key==='fib') return 'Сегодня по дневнику у тебя '+n+' г клетчатки.';
    if(key==='caf') return 'Сегодня по дневнику у тебя '+n+' мг кофеина.';
    if(key==='prot'){ var kg=null; try{ var pd=window.HappyPerson&&HappyPerson.data(); kg=pd&&pd.latest&&pd.latest.kg }catch(x){}
      return (kg?'При твоём весе '+nutrNum(kg)+' кг это около '+Math.round(kg*0.8)+' г в день. ':'')+'Сегодня по дневнику у тебя '+n+' г белка.' }
    return '';
  }
  /* Совет подбирают слова «на ночь», «сколько воды», «можно кофе», а вопрос бывает о другом: «можно ли пить воду перед сном», «мешает ли телефон перед сном»,
     «сколько пить на пробежке», «кофе вечером», «не завтракал, можно ли в зал». Поиск базы нашёл карточку точнее — отвечает она. Справа карточки о том же, что и совет: при них остаётся совет (23.12.2026) */
  var ADV_SAME={'adv-noch':'late-dinner carbs-dinner-sleep evening-sweets','adv-voda':'water-daily','adv-kofe':'coffee-max caffeine-hidden','adv-belok':'k30-17 protein-daily','adv-sahar':'k30-13','adv-zavtrak':'breakfast-energy','adv-chastota-edy':''};
  function advCard(raw){ var B=window.HappyKnowledge, e=B&&B.find&&(B.find(raw,true)||B.find(raw)); return e?e.id:'' }
  function advOther(c,raw,o){
    var id=ADV_SAME[c.id]==null||ADV_MED.test(o)||c.id==='adv-kofe'&&/кофеин/.test(o)&&!/(тренир|креатин)/.test(o)?'':advCard(raw);   // о болезни, беременности и лекарствах — «к врачу», как раньше
    return id&&(' '+ADV_SAME[c.id]+' ').indexOf(' '+id+' ')<0?knowRule(raw):'';
  }
  /* «сколько воды для теста», «сколько соли на литр воды для рассола» — готовка, норма воды в день тут не ответ */
  function advCook(c,raw){ return c.id==='adv-voda'&&!/(^|\s)(пить|выпи\S*|день|дня|сутки)(?=[\s?!.,]|$)|^\s*(а\s+)?(сколько\s+)?((нужно|надо|норма)\s+)?(воды|жидкости)(\s+(нужно|надо|норма))?[\s?!.]*$/.test(nrm(raw))&&!advCard(raw) }   // просто «сколько воды» — о дне
  /* совет о еде, а спросили не о ней: «сколько раз в день можно тренироваться», «что качать после тренировки спины», «что пить перед сном» (24.12.2026) */
  var ADV_EAT=/(^|\s)(есть|ем|ешь|ест|едят|поесть|съесть|съедать|кушать|покушать|питат\S*|питани\S*|еда|еду|еды|едой|пищ\S*|перекус\S*|голод\S*|ужин\S*|обед\S*|завтрак\S*|прием\S*)(?=[\s?!.,]|$)/,
      ADV_OFF={'adv-chastota-edy':/./,   // «сколько раз в день» без слова о еде — всегда о другом: чистить зубы, тренироваться, мыть голову
        'adv-noch':/(^|\s)(пить|выпить|попить|делать|смотреть|читать)(?=[\s?!.,]|$)/,
        'adv-posle-trenirovki':/(^|\s)(тренировать|качать|прокачать|делать|растягивать|надеть)(?=[\s?!.,]|$)/};
  ADV_OFF['adv-pered-trenirovkoj']=ADV_OFF['adv-posle-trenirovki'];
  /* «сколько раз в день пить кофе», «… витамины» — не о воде */
  ADV_OFF['adv-voda']=/(^|\s)(кофе|кофеин\S*|протеин\S*|креатин\S*|коллаген\S*|энергетик\S*|пив[оаеу]|вин[оаеу]|алкогол\S*|витамин\S*|омег\S*|магни[йяю]|добавк\S*|бад\S*|таблет\S*|лекарств\S*)(?=[\s?!.,]|$)/;
  var ADV_WATER=/(^|\s)(вод[аыуе]|водой|водичк\S*|жидкост\S*|литр\S*|стакан\S*)(?=[\s?!.,]|$)/;
  /* «вздутие от молока» — о животе, а не о вздутой банке консервов */
  ADV_OFF['tip-botulizm']=/вздути|вздува|пучит|живот/;
  /* «завтракаю в кофейне, что там взять» — о месте, а не о чашках кофе в день */
  ADV_OFF['adv-kofe']=/(^|\s)кофейн/;
  var ADV_BUT={'adv-voda':ADV_WATER,'adv-kofe':/(^|\s)кофе(ин\S*)?(?=[\s?!.,]|$)/,'tip-botulizm':/банк|консерв|крышк|упаков|пачк|бутыл/};
  function advOff(c,raw){ var o=nrm(raw); return !!ADV_OFF[c.id]&&ADV_OFF[c.id].test(o)&&!(ADV_BUT[c.id]||ADV_EAT).test(o) }
  /* «Сколько соли можно, если пью литий»: разбор делит фразу по запятой, и слово о болезни или лекарстве оставалось во второй половине,
     а на первую отвечала норма для здорового взрослого. WHOLE — вся фраза, если она вопрос о болезни (reply); ill — смотрит и на часть, и на неё (24.12.2026) */
  var WHOLE='';
  function ill(raw){ var B=window.HappyKnowledge; return !!WHOLE||!!(B&&B.health&&B.health(raw)) }
  function toDoctor(){ return p(esc(HappyKnow.SAY[HappyKnow.lang()].doctor)) }
  function adultsOnly(){ return p('С вопросами о болезнях, беременности, детях и лекарствах — к врачу. Я даю только общие советы для здоровых взрослых.')+'<p class="mlHint">В дневник ничего не записал.</p>' }
  /* В базе есть справка именно об этом: «что нельзя есть при беременности», «сколько спать ребёнку», «можно ли финики при диабете». В ней и источник,
     и что решает врач, поэтому она вместо общего «к врачу». Общая справка для здоровых сюда не проходит (forCase), нужной нет — остаётся «к врачу»
     (база 1.4, 24.12.2026). Выбранную здесь карточку knowHTML второй раз не проверяет: «депрессия и сон?» записана у справки о недосыпе и настроении,
     и проверка звала бы ту же карточку по кругу (25.12.2026) */
  function knowCase(raw){
    var B=window.HappyKnowledge, e=B&&B.forCase&&B.forCase(WHOLE||raw);
    return e&&e.id!=='ill-doctor-med'?knowHTML(window.HappyKnow&&HappyKnow.card(e.id,'meal','',{raw:WHOLE||raw}),true):'';
  }
  function adviceAsk(raw,haiku){
    var o=nrm(raw).trim().replace(/[!.,…\s]+$/,''), q=/\?$/.test(o); o=o.replace(/\?+$/,'').trim();
    if(/\d+\s*(г|гр|грамм\S*|мл|шт\S*|кг)(\s|$)/.test(o)) return null;
    if(!q&&!/(^|\s)(сколько|можно|нельзя|нужно|надо|стоит|ли|как|какая|какой|какую|норма|почему|зачем|правда|вредн\S*|вред(ен|на|но|ны)|полезн\S*|полез(ен|на|но|ны)|опасн\S*)(\s|$)/.test(o)) return null;   // «стакан воды», «вода полтора литра» — запись, а не вопрос
    if(/(посовет|подскажи\s+(блюд|рецепт|что)|приготов|рецепт|что (съесть|поесть|покушать)|меню)/.test(o)) return null;   // «посоветуй полезный десерт» — совет блюда
    if(/(^|\s)(моя|мою|мой|у меня|мне)(\s|$)/.test(o)&&/(норм|цел)/.test(o)) return null;   // «какая у меня норма» — цели из настроек (goalAsk)
    if(/(^|\s)во?\s+(?!день|сутки|неделю|обед|ужин|завтрак|возрасте|целом|среднем|норме|жару|течение|начале|конце|время окн|окн)\S/.test(o)&&!/(на ночь|перед сном|завтрак)/.test(o)) return null;   // «сколько сахара в банане» — вопрос о продукте
    var L=typeof HappyCookingLibrary!=='undefined'?HappyCookingLibrary:null;
    var c=L&&L.state==='ok'?L.find(o,'advice'):null, other=c&&!haiku?advOther(c,raw,o):'';   // в чате с Haiku между советом и карточкой выбирает она (amurio.js, judged)
    if(other) return other;
    if(c&&(advCook(c,raw)||advOff(c,raw))) c=null;
    var ask=!!c||ADV_MED.test(o)&&/(можно|нельзя|сколько|вредн|вред(ен|на|но|ны)|полез|нужно|надо|стоит)/.test(o)||/(^|\s)(полезн\S*|вредн\S*|полез(ен|на|но|ны)|вред(ен|на|но|ны))(\s|$)|(^|\s)(можно|нужно|надо|стоит)\s+ли\s+(есть|пить|кушать|употреблять|съедать|пропускать)(\s|$)|(^|\s)сколько\s+(можно|нужно|надо)\s+(есть|пить|съедать|кушать)/.test(o);
    if(!ask) return null;
    var med=o.match(ADV_MED)||c&&ill(raw);   // «можно ли кофе при аритмии»: норма для здоровых тут не ответ
    if(med) return knowCase(raw)||adultsOnly();
    if(!L||L.state!=='ok'){ if(L&&L.state!=='loading') L.load(); return p('Справочник советов ещё загружается. Спроси ещё раз через пару секунд.')+'<p class="mlHint">В дневник ничего не записал.</p>' }
    if(!c&&/(^|\s)(сыр(ой|ую|ая|ое|ые|ым|ыми)|недоварен\S*|не\s+доварен\S*)(\s|$)/.test(o)){   // «можно ли есть сырую красную фасоль» — ответ карточки готовки: там, как сделать безопасно (Астамур 24.11.2026)
      var k=L.find(o,'cook'); if(k&&/(сыр\S*|вредн\S*|токсин\S*|°C|бурном кипении)/i.test(k.answer)){   // только карточки, где сказано о безопасности (фасоль, мясо)
        var ks=k.sources.map(function(id){ var x=L.sources[id]; return x?'<a href="'+esc(x.url)+'" target="_blank" rel="noopener">'+esc(x.title)+'</a>':'' }).filter(Boolean).join(', ');
        return p(esc(k.answer))+'<p class="mlHint">Источник: '+ks+'. В дневник ничего не записал.</p>' } }
    if(!c&&(L.find(o,'cook')||L.find(o,'tip'))) return null;   // «можно ли есть сырую фасоль» — ответит справочник готовки (cookAsk)
    if(!c){
      var kb=knowRule(raw,haiku); if(kb) return kb;   // совета в справочнике нет, а карточка базы есть: «вредно ли пить много воды», «полезно ли спать днём» (23.12.2026)
      if(SP&&!/\?/.test(raw)&&(SP.eaten(raw)||/\d ?(?:г|гр|грамм[а-я]*|мл)(?=\s|$)/.test(o))&&!/(^|\s)(?:ли|сколько|что|чем|почему|зачем|можно|нельзя|как|как(?:ой|ая|ое|ие|ую)|когда|нужно|надо|стоит)(?=\s|$)/.test(o)) return null;   // «съел яблоко, это полезно» — замечание к съеденному, а не вопрос
      missLog('вопросы без ответа (не продукты)',o,o);
      return p('Пока не знаю, что ответить: такого совета в справочнике ещё нет. Вопрос записал, чтобы добавить.')+'<p class="mlHint">В дневник ничего не записал.</p>' }
    var src=c.sources.map(function(id){ var x=L.sources[id]; return x?'<a href="'+esc(x.url)+'" target="_blank" rel="noopener">'+esc(x.title)+'</a>':'' }).filter(Boolean).join(', ');
    var mine=advMine(c);
    return p(esc(c.answer))+(mine?p(esc(mine)):'')+'<p class="mlHint">Источник: '+src+'. В дневник ничего не записал.</p><p class="mlHint">Польза и вред у всех разные. Если плохо себя чувствуешь или есть болезнь, лучше спроси врача.</p>';
  }
  /* ── вопрос к справочнику без «как / почему» (пакет C GPT, решение Астамура 26.11.2026 «да»): «слушай, суп третий день ещё годится»,
     «где хранить бананы», «срок хранения супа», «а если снять скорлупу, срок у варёных яиц такой же». Срабатывает после tipAsk,
     swapAsk, adviceAsk и до разбора еды и отказа «условие «если»»: только если фраза похожа на вопрос (вопросительное слово,
     «годится / можно / пора…», «хранение / срок / пропорция…») и под неё есть карточка. Без карточки — разбор идёт как раньше. */
  var KQ_LEAD=/^((слушай|скажи|подскажи|а|и|ну|вот|так|кстати|короче)[,\s]+)+/,
      KQ_W=/(^|\s)(где|куда|когда|как|каким|каком|какие|каких|какую|какой|какая|какое|почему|зачем|сколько|чем|что|отчего|или|ли)(\s|$)/,
      KQ_P=/(^|\s)(годит\S*|годн\S*|пойдет|подойдет|подойдут|можно|нельзя|нормально|выбрасыват\S*|выбросит\S*|съедобн\S*|безопасн\S*|обязательно|пора|получится|спасти|долежит|пролежит|считается|брать|достаточно|смысл|стоит|получается|рано|хватит|скольки|нужн\S*|надо|правильно|опасн\S*)(\s|$)/,
      KQ_N=/(^|\s)(хранени\S*|срок|разморозк\S*|заморозк\S*|пропорци\S*|соотношени\S*|признак\S*|готовност\S*|замачивани\S*|комк\S*|комочк\S*|расслоил\S*|разваливаются|пружинит|рвется|рвутся|проверк\S*|варка|частота)(\s|$)/;
  function libReply(L,c){
    if(swapOff(c)==='ill') return knowCase(SAID)||toDoctor();
    if(!QSET&&(c.kind==='cook'||c.kind==='tip')&&LIBQ) QSET={kind:'cook',q:LIBQ,id:c.id};   // уточнение к этой карточке — следующим сообщением (05.12.2026)
    var src=c.sources.map(function(id){ var x=L.sources[id]; return x?'<a href="'+esc(x.url)+'" target="_blank" rel="noopener">'+esc(x.title)+'</a>':'' }).filter(Boolean).join(', ');
    if(c.kind!=='advice') return p(esc(c.answer))+'<p class="mlHint">Источник: '+src+'. В дневник ничего не записал.</p>';
    var mine=advMine(c);
    return p(esc(c.answer))+(mine?p(esc(mine)):'')+'<p class="mlHint">Источник: '+src+'. В дневник ничего не записал.</p><p class="mlHint">Польза и вред у всех разные. Если плохо себя чувствуешь или есть болезнь, лучше спроси врача.</p>';
  }
  // Количество жидкости, время при данном способе и признаки готовности — вопросы даже без «?».
  function cookingDetail(s){
    if (/(^|\s)(съел[аи]?|поел[аи]?|выпил[аи]?|запиши)(\s|$)/.test(s)) return false;
    if (/(калори|ккал|бжу|белк|белок|(^|\s)жир(а|ов|ы|ность)?(\s|$)|углевод|клетчатк|витамин|кофеин)/.test(s)) return false;   // «сколько калорий в курице из духовки» — справка о составе, не готовка
    var liquid=/(вод[аыу]|молок|круп)/.test(s), measure=/(стакан|кружк|чашк)/.test(s);
    if (liquid&&/(пропорци|соотношени)/.test(s)) return true;
    if (/сколько воды(?:\s+\S+){0,3}\s+на\s/.test(s)||liquid&&measure&&/(сколько|хватит)/.test(s)) return true;
    if (/(температур|градус)/.test(s)&&/(внутр|изнутр|центр|середин|готовност|прожарк|готовить|запекать|прогрев|нагреть|греть)/.test(s)) return true;
    if (/как (понять|узнать|проверить).*\s(готов[аоы]?|прожари\S*|пропек\S*)(\s|$)/.test(s)) return true;
    if (/(полчаса|(?:^|\s)час(?:а|ов)?(?:\s|$)|минут)/.test(s)&&/(хватит|достаточно|успеет)/.test(s)) return true;
    if (/(снимать|убрать) (?:\S+ ){0,2}пен[ук]/.test(s)) return true;
    var process=/(?:варк[иеу]|варить|закипел|вскипел|градус|задым|пошел дым|масл|варится|обжарк|термометр|кипени|закип|фритюр|греть|духовк|противе?н|сковород|(?:печь|запекать)(?:\s|$))/.test(s);
    if(process&&/(?:долго|скольки|мерить|дым|порци|парти|подожд|остынет|еще|в середине|после варки|сколько|или|нужн|горит|рано|выключать|пора|когда)/.test(s)) return true;
    if(/(?:таймер|щуп|термометр|крышк|нагрев|огонь|прожарк|вилкой|нагреть|томить|кипяток)/.test(s)&&/(?:на какой|когда|сколько|должен|до какой|провер|пора|оставить|надо|лучше)/.test(s)) return true;
    var method=/(духовк|противе?н|на плите|на пару|под крышкой|на слабом огне|в кастрюл|закип|термометр)/.test(s);
    return method&&/(сколько|хватит|по времени|покажет|или выждать|долго еще)/.test(s)||/долго (варить|готовить|запекать)/.test(s);
  }
  function foodPropertyQuestion(s){
    return /(?:^|\s)сколько (?:калори\S*|ккал|белка|жира|углеводов|кофеина|клетчатки|витамина\S*) (?:содержится |есть )?во?\s/.test(s)||
      /(?:есть ли (?:польза|вред)|(?:какая|в чем) польза|чем полез\S*)(?:\s|$)/.test(s);
  }
  function prepQuestion(s,q){
    if(!(q||KQ_W.test(s)||KQ_P.test(s)||/есть (?:способ|прием)/.test(s))) return false;
    if(/(?:не хочу|не буду|не собираюсь)/.test(s)&&/(?:целая|целиком|цельным|одним .{0,12}куском)/.test(s)&&/(?:сколько|дольше|быстрее)/.test(s)) return false;
    if(/(?:сколько|дольше|быстрее)/.test(s)&&(
        /(?:всплы|закип|покип)/.test(s)&&/(?:вынимать|вытаскивать|снимать с огня)/.test(s)||
        /(?:забыл[аи]?|не успел[аи]?) (?:вынуть|достать|разморозить)/.test(s)&&COOK_V.test(s))) return false;
    if(/(?:термометр|щуп|градус|температур|из духовки|после запекания)/.test(s)&&/(?:выждать|дать отдохнуть|минуты отдыха|отлежаться|сколько минут (?:можно )?резать)/.test(s)) return false;
    if(/(?:делать|сделать|получить|превратить)/.test(s)&&/(?:пасту|пюре|порошок|крошку|стружку|лепестки|пену|экстракт)/.test(s)&&/(?:из |в |для подачи)/.test(s)) return true;
    if(/(?:како[йею]|какую|чем) (?:\S+ ){0,2}(?:маринад|заливк|панировк|глазур|начинк|соус)/.test(s)&&/(?:сделать|подобрать|выбрать|залить|замариновать)/.test(s)) return true;
    if(s.split(/\s+/).some(function(word){
      return PREP_V.test(word)&&/(?:ть(?:ся)?|ти|чь|[аеияую]т(?:ся)?|[еия]шь(?:ся)?|[еи]м(?:ся)?|[еи]те(?:сь)?|аю|яю|ирую|иную|(?:ай|яй|уй)(?:те)?)$/.test(word);
    })) return true;
    if(/(?:гореч|горчит|горчило|запах|пахнет|волокн|кожиц|скорлуп|хвостик|нитк|волоск|кожур|шкурк|слой|жир|горьк|пузырь воздуха|оболочк|бородк|завитк)/.test(s)&&/(?:убрат|убира|смягч|сним|сня|сделать|уменьш|избав|отдел|не горчил|до варки|насып|стряхн)/.test(s)) return true;
    if(/(?:проверить|оценить|определить) (?:силу|густоту|крепость)|как (?:сделать|получить) из (?:них|нее|него|этого)/.test(s)) return true;
    return /(?:под давлением|скороварк|клапан)/.test(s)&&/(?:режим|готов|вар|минут)/.test(s)||
      /(?:вод[аыу]|жидкост)/.test(s)&&/(?:на (?:один )?грамм|на \d+ г(?:\s|$))/.test(s)&&!/(?:вес[а-я]* тела|пить|выпивать|в день)/.test(s)||
      /(?:порошок|порошка|концентрат|паст[ау]|сухую смесь)/.test(s)&&/(?:развести|развед|развод|разбав|сколько воды)/.test(s);
  }
  // Вопрос о пропорции может содержать вес ингредиента, как «вместо 30 г».
  function coversPrep(s,answer){
    var a=nrm(answer), w=s.split(/\s+/);
    if(/(?:как|чем) подготовить .*к (?:варке|запеканию|жарке)/.test(s)&&/(?:замоч|промо|обсуш|вымо|очист)/.test(a)) return true;
    if(COOK_V.test(s)&&/(?:резать.*или .*оставить|целиком.*или .*резать)/.test(s)&&/(?:целыми|целиком|половинками|кусочками|нареж)/.test(a)) return true;
    // Требуем и действие, и его объект в самом тексте карточки.
    return w.some(function(v,i){
      var object=w[i+1];
      return object&&object.length>=4&&(PREP_V.test(v)||/^(?:снять|снимать|убрать)$/.test(v))&&
        /^[а-я]+$/.test(v+object)&&a.indexOf(v+' '+object.slice(0,4))!==-1;
    });
  }
  function swapWeight(s){
    return /(?:^|\s)вместо\s+\d+(?:[.,]\d+)?\s*(?:г|гр|грамм\S*|мл|кг)(?:\s|$)/.test(s)&&/(?:сколько|чем|можно ли|в какой пропорции)/.test(s);
  }
  function knowAsk(raw,early){
    var q=/\?/.test(raw), o=nrm(raw).replace(/[!?,.:;…—]+/g,' ').replace(/\s+/g,' ').trim();
    if(!o||/(?:^|\s)(?:съел[аи]?|поел[аи]?|доел[аи]?|(?:вы|от|до|по)пил[аи]?|(?:от|над)кусил[аи]?|запиш\S*|ел[аи]?|кушал[аи]?)(?:\s|$)/.test(o)) return null;   // «отпила молока», «откусил» — это о съеденном, не вопрос о готовке
    if(foodPropertyQuestion(o)) return null;
    var L=typeof HappyCookingLibrary!=='undefined'?HappyCookingLibrary:null;
    if(!L||L.state!=='ok') return null;
    var original=o;
    speechFixes().forEach(function(r){ o=o.replace(r[0],r[1]) });
    var b=o.replace(KQ_LEAD,'').trim(), weighted=swapWeight(nrm(raw).replace(/[!?]/g,' '));
    if(/\d+\s*(г|гр|грамм\S*|мл|шт\S*|кг)(\s|$)/.test(b)&&!weighted) return null;
    var storage=STORE_Q.test(b)&&!/(?:^|\s)в (?:крови|организме|теле)(?:\s|$)/.test(b)&&(q||KQ_W.test(b)||/^срок|^хранить|^хранение/.test(b));   // «сколько хранится сахар в крови» — не о хранении продукта
    var prep=prepQuestion(original,q);
    var technicalCompare=/(?:в чем разница|чем отлич|сравни)/.test(b)&&/(?:варк|бульон|прожарк|обжарк|готовност)/.test(b)||/(?:быстрее|дольше)/.test(b)&&/ или /.test(b)&&COOK_V.test(b);
    var comparingIngredients=/(?:по рецепту|в рецепте|в рецепт)(?:\s|$)/.test(original)&&/(?:вместо|замен|а у меня|а есть|столько же|разводить|крепост)/.test(original);
    var measureSwap=/(?:^|\s)сколько (?:же )?(?:это )?(?:будет|выйдет|получится|надо|нужно) \S+(?:ой|ей)(?:\s|$)/.test(b)&&/(?:ложк|стакан|грамм|г(?:\s|$))/.test(original);   // «ложка крахмала — сколько это будет мукой» — пересчёт замены
    var recipeConversion=measureSwap||/по количеству/.test(b)&&/(?:замен|вместо)/.test(b)||/рецепт/.test(b)&&(/пересчит/.test(b)&&/(?: с .+ на |вместо|замен|а у меня)/.test(b)||/сколько|по количеству/.test(b)&&/замен|вместо|а у меня/.test(b));
    // При норме за день спрашивают, входит ли продукт в лимит, а не о его составе.
    var allowance=/(?:считается|считаешь|входит|идет в|засчита|учитыва)/.test(original)&&/(?:дневн|за день|лимит|норму)/.test(original);
    if(early&&!(storage||prep||weighted||technicalCompare||comparingIngredients||recipeConversion||allowance)) return null;
    if((prep||storage||early)&&/(?:калори|ккал|бжу|углевод|клетчатк|витамин|кофеин|сколько (?:белк|жир)|полез|вредн)/.test(b)) return null;
    if(early&&ADV_MED.test(b.replace(/под давлением/g,''))) return null;
    if(allowance&&!ADV_MED.test(original)){
      var limit=L.find(original,'advice');
      if(limit) return libReply(L,limit);
    }
    if(weighted){
      var ingredient=b.replace(/(вместо)\s+\d+(?:[., ]\d+)?\s*(?:грамм\S*|гр|г|мл|кг)(?=\s|$)/,'$1');
      var replacement=L.find(ingredient,'swap')||L.find(ingredient,'tip');
      if(replacement&&/(?:замен|вместо)/.test(replacement.answer.toLowerCase())) return libReply(L,replacement);
      return null;
    }
    if(storage||prep){
      if(prep&&!storage&&/(?:вместо|заменить|заменя)/.test(original)){
        var swap=L.find(original,'swap');
        if(swap) return early?null:libReply(L,swap);
      }
      if(kitchenFood(b,L)){
        var technique=L.find(b,'tip');
        // Вопрос о хранении требует срока или условий хранения прямо в ответе.
        if(technique&&(!storage||/(хран|холодильник|морозил|при комнатной температуре|в сухом|в темном шкафу|прохладном|держи |после покупки|в течение \d+ (?:дней|суток))/.test(technique.answer.toLowerCase().replace(/ё/g,'е')))) { return early?null:libReply(L,technique) }
        if(prep&&!storage){
          var basic=L.find(original,'cook');
          if(basic&&coversPrep(original,basic.answer)) return early?null:libReply(L,basic);
        }
        return cookMissing(original,storage);
      }
      if(early) return null;
      prep=false;
    }
    var detail=cookingDetail(original)||cookingDetail(b);
    var ingredientShortage=/(?:без|нет|не хватил\S*|кончил\S*)\s+\S+/.test(original)&&/(?:можно|вместо|чем|только|пойдет|сгодит|загустит|замен|не развал|получится|получатся)/.test(original);
    if(!b||!(ingredientShortage||recipeConversion||detail||q||KQ_W.test(b)||KQ_P.test(b)||KQ_N.test(b))) return null;
    /* карточки готовки и замен широки («гречк», «сахар»): они отвечают, только если в вопросе есть готовка или замена, и после
       приёмов и советов («уйти с сахара на сахарозаменитель» — совет, а не замена в выпечке);
       совет — не на вопрос о продукте («сколько сахара в банане» — справка из базы) */
    var cookW=detail||COOK_V.test(' '+b+' ')||/(заливат|грет|минут|держат|кипят|кипящ|таймер|всмятк|пашот|вынимат|сделать|развести|разводят)/.test(b),
        swapW=/(вместо|замен|подмен|подойд|пойд|годит)/.test(b)||
          /(?:в рецепте|по рецепту|надо|нужно).*а у меня /.test(b)&&/(сколько|класть|налить)/.test(b)||
          /без \S+.*(?:пеку|выпечк|тесто)/.test(b)&&/(?:можно|сколько) /.test(b),
        advOk=!/(^|\s)во?\s+(?!день|сутки|неделю|обед|ужин|завтрак|возрасте|целом|среднем|норме|жару|течение|этом|том|начале|конце|время окн|окн)\S/.test(b)||/(на ночь|перед сном|завтрак)/.test(b);
    if(ingredientShortage||comparingIngredients||/(?:нет|кончил\S*|без)\s+\S+/.test(b)&&/(?:можно|загустит|получится|что|сколько)/.test(b)||
       /(?:сколько|соотношени|выход|как развести)/.test(b)&&/(?:вместо|для панировки|панировочн|для выпечки|без сахара)/.test(b)) swapW=true;
    if(/(?:ложек|ложки|стакан|частей)/.test(original)&&/ а .+ сколько/.test(original)) swapW=true;
    if(measureSwap) swapW=true;
    var c=(ingredientShortage||comparingIngredients)&&swapW&&(L.find(original,'tip')||L.find(original,'swap'));
    if(!c&&/(?:что|какие|чего).*(?:не класть|не добавлять|не брать)/.test(original)){
      var avoid=L.find(original,'cook');
      if(avoid&&/(?:не класть|не добавлять|не брать)/.test(avoid.answer)) c=avoid;
    }
    if(c) return libReply(L,c);
    [['tip',true],['advice',advOk],['cook',cookW&&!prep],['swap',swapW]].some(function(k){ if(!k[1]) return false; c=L.find(b,k[0])||L.find(original,k[0]); if(c&&(advCook(c,raw)||advOff(c,raw))) c=null; return !!c });
    if(!c){
      var methodQuestion=/(?:сколько|какой режим|как долго|на каком|или|нужно ли)/.test(original)&&COOK_V.test(original);
      return (recipeConversion||(!early&&methodQuestion))&&kitchenFood(original,L)?cookMissing(original):null;
    }
    if(c.kind==='advice'&&(ADV_MED.test(o)||ill(raw))) return knowCase(raw)||adultsOnly();
    return libReply(L,c);
  }
  /* «что съесть перед тренировкой» — сначала совет из справочника (карточка с dishes), под ним блюда подборок, как раньше */
  function advLead(raw){
    var L=typeof HappyCookingLibrary!=='undefined'?HappyCookingLibrary:null;
    if(!L||L.state!=='ok') return '';
    var o=nrm(raw).trim().replace(/[?!.,…\s]+$/,'').replace(/,/g,' ').replace(/\s+/g,' ').replace(KQ_LEAD,'').trim();
    if(ADV_MED.test(o)) return '';
    var c=L.find(o,'advice'); if(!c||!c.dishes) return '';
    return libReply(L,c);
  }
  /* Еда и тренировка (17.12.2026, Астамур: «это не вопрос здоровья — такое мы должны знать»): ответ из дневника, замеров и норм для спорта.
     Белок для силовых — 1,4–2,0 г на кг в день, за приём 20–40 г каждые 3–4 часа (ISSN 2017, Jäger и др.; ACSM 2016 — 1,2–2,0 г на кг).
     Еда перед тренировкой — за 1–4 часа, плотная — раньше, перекус — ближе (ACSM 2016, Thomas и др.; ISSN 2017, Kerksick и др.). Без «к врачу» */
  var TRAIN_W=/(трениров|тренить|тренирн|силов|(^|\s)в зал|(^|\s)зал(\s|$)|кача(ть|юсь|ться)|покачаться|спортзал|фитнес|(^|\s)спорт|бегать|пробежк|мышц)/;
  /* Записи соседей (Астамур 21.12.2026: «видны все отметки всех 3 приложений»): сон и отметки Day, тренировки Sport и весь день
     из трёх приложений — из витрин (shared/happy-journal.js). Про еду Meal отвечают свои правила. Связь выключена — записей
     соседа бот не называет. Только читает. */
  function journalAsk(raw,self){
    var J=window.HappyJournal; if(!J||typeof MealData==='undefined'||!MealData.signedIn()) return '';
    function read(f){ try{ return f() }catch(e){ return null } }
    /* сводка дня пишется чуть позже записи: «груша 200 г и покажи день» — сначала дописать, иначе груши в ответе нет */
    read(saveNow);
    var feed=read(function(){ return MealData.store.neighbor('day','feed').all() })||[], sport=read(function(){ return MealData.store.neighbor('sport','summary').all() })||[];
    var own=read(function(){ return HappyFood.summary(MealData.store.doc('summary').all()) }), links=typeof MealAppLinks!=='undefined'?MealAppLinks.list():null;
    var a=J.answer(raw,{self:self||'meal',today:todayISO(),hour:new Date().getHours(),linked:function(x){ return x==='meal'||typeof MealAppLinks==='undefined'||MealAppLinks.on(x) },
      events:function(d){ return J.day(d,{day:feed,meal:own,sport:sport},links,'meal') },mealDay:function(d){ return own&&own.days[d]||null }});
    if(!a) return '';
    return p(esc(a.title))+(a.lines.length?'<p>'+a.lines.map(esc).join('<br>')+'</p>':'')+'<p class="mlHint">В дневник ничего не записал.</p>';
  }
  /* Знание правил и вопрос, которого правила не знают (Астамур, 21.12.2026: «это наша тема… где у нас нету знаний, хайку
     отправить», shared/happy-know.js). Ответ модели — только текст, кладётся на место «Ищу ответ…» в том же сообщении. */
  function knowSrc(list,word){ return list&&list.length?'<p class="mlHint">'+esc(word)+': '+list.map(function(x){ return /^https:\/\//.test(x.url)?'<a href="'+esc(x.url)+'" target="_blank" rel="noopener">'+esc(x.t)+'</a>':esc(x.t) }).join('; ')+'</p>':'' }
  /* haiku — фраза из чата с Haiku: из базы бот отвечает сам, только когда уверен, остальное решает Haiku (amurio.js, knowTurn) */
  function knowRule(raw,haiku){
    var K=window.HappyKnow; if(!K||K.personal(raw)) return '';
    return knowHTML(haiku?K.sure(raw,'meal'):K.answer(raw,'meal'));
  }
  /* вопрос записан в базе слово в слово: ответ известен точно, поэтому он раньше советов по питанию и чисел за сегодня («кофе на ночь норм?» — не об ужине,
     «какой дефицит делать» — не о витаминах). Вопроса во фразе нет, а разбор записал бы еду («паста на ужин и сон») — остаётся запись */
  function knowExact(S,m){
    var K=window.HappyKnow, B=window.HappyKnowledge, t=knowSaid(m); if(!t||!K) return null;
    if(!m.haiku&&!B.isQuestion(t)&&!B.direct(t)&&namesFood(nrm(t))){ var eats=probe(m).n>0; if(SP) SP.on(true); if(eats) return null }
    return ownCard(t)||knowNorm(S,t)||knowHTML(K.sure(t,'meal'))||null;
  }
  /* ищем так, как сказано: уборка оговорок меняет слова («на ночь» — «вечером», «что такое» — «что»), а в базе вопрос записан живыми словами */
  function knowSaid(m){
    var B=window.HappyKnowledge; if(!B||!B.sure) return '';
    return [m.heard,m.text].map(function(x){ return typeof x==='string'?x.trim():'' }).filter(function(x){ return x&&B.sure(x) })[0]||'';
  }
  /* «какая у меня норма калорий», «сколько калорий мне надо в день», «норма жиров в сутки»: норма задана — отвечает дневник, не задана — база и подсказка, где её задать */
  function knowNorm(S,t){
    if(HappyKnowledge.direct(t)) return '';
    var e=HappyKnowledge.find(t,true), mine=e&&e.id==='k30-12'&&/(^|\s)(мне|у меня)\s/.test(nrm(t));
    var own=goalAsk(nrm(questionWording(S,{kind:'text',text:t}).text).trim())||(mine?goalLeft('k'):'');
    if(!/пока не задан/.test(own)){ if(own&&typeof MealBotWhy!=='undefined'&&!NEST) MealBotWhy.note(S,nrm(t)); return own }   // «а почему столько?» следом — о той же норме
    var k=knowHTML(HappyKnow.sure(t,'meal')); return k?k.replace(/<p class="mlHint">[^<]*<\/p>$/,'')+own:'';
  }
  /* Вопрос записан в базе слово в слово, но о том же отвечает и сам Meal, а у него есть числа человека. Его ответ раньше карточки:
     «где взять клетчатку», «в каких продуктах много калия» — продукты с числами на 100 г, норма и сколько съедено сегодня;
     «вешу 80, хожу в зал, сколько белка мне есть» — расчёт по весу из замеров, веса нет или вопрос не о себе — карточка;
     «сколько соли в день», «сколько белка надо в день» — утверждённый совет, под нормой число за сегодня из дневника.
     Карточка остаётся там, где вопрос другой: «норма клетчатки и где её брать» шире нормы, «белок для роста мышц» — не обычная норма */
  var OWN_CARD={'water-daily':'adv-voda','k30-13':'adv-sahar','k30-14':'adv-sol','k30-15':'adv-kletchatka','k30-17':'adv-belok','protein-daily':'adv-belok','coffee-max':'adv-kofe','late-dinner':'adv-noch'},
      OWN_WHERE=/^(?:а\s+)?(?:(?:где|откуда|в ч[её]м|в каких)\s|(?:как|чем)\s+(?:\S+\s+)?(?:добрать|добирать|восполн\S*|пополн\S*)(?=\s|$))/;
  function ownCard(t){
    var L=typeof HappyCookingLibrary!=='undefined'?HappyCookingLibrary:null, e=HappyKnowledge.find(t,true), o=nrm(t).trim().replace(/[!?.,…\s]+$/,'');
    if(!e) return null;
    var h=ownWhere(o)?whereAsk(t):e.id==='protein-daily'&&/(^|\s)мне\s/.test(o)&&BLS_ST==='ok'&&knowsKg()?trainAsk(t):null; if(h) return h;
    var own=OWN_CARD[e.id], c=own&&L&&L.state==='ok'&&!/(^|\s)где(\s|$)|мышц|масс[ыу]/.test(o)?L.find(o,'advice'):null;
    return c&&c.id===own?adviceAsk(t):null;
  }
  /* списка с числами нет или в вопросе условие («где взять кальций без молока») — отвечает карточка */
  function ownWhere(o){
    if(!OWN_WHERE.test(o)||/(^|\s)(без|кроме)\s/.test(o)||BLS_ST!=='ok') return false;
    var hit=nutrList().filter(function(e){ return e.re.test(o) }); return hit.length>0&&!!whereReply(hit,0);
  }
  function knowsKg(){ try{ var d=window.HappyPerson&&HappyPerson.data(); return !!(d&&d.latest&&d.latest.kg>0) }catch(x){ return false } }
  /* «фастинг и месячные», «когда тренироваться на фастинге», «как работает интервальное голодание» — о самом голодании, а не о том, где его включить:
     есть карточка — она раньше справки о настройке (23.12.2026) */
  function fastKnow(t){
    var o=nrm(t);
    return /(фастинг|голодани|голодать|голодаю)/.test(o)&&!/(включ|выключ|отключ|настро|постав|измен|помен|убр|убер|раздел|экран|приложен|напомин|уведомл|запис|запиш|отмет|останов|прерв|законч|(^|\s)(где|куда|мой|моё|мое|моего|у меня)(\s|$))/.test(o)?knowRule(t.replace(/[?\s]+$/,'')+'?'):'';
  }
  function knowDrop(){ if(window.HappyKnowledge&&HappyKnowledge.forget) HappyKnowledge.forget(); return '' }   // карточку не показали — «откуда это?» спрашивают не о ней
  /* карточка, которую выбрал Haiku. Помощь ('crisis') выглядит так же, как от правил: help — вид беды, raw — слова человека, по ним под текстом
     встают первые шаги (Астамур, «Да, номер и шаги», 24.12.2026). Она видна на любом языке экрана: перевода нет — по-русски */
  function knowCard(id,help,raw){
    var K=window.HappyKnow, o={help:help,raw:raw||''}; if(!K) return '';
    if(id!=='crisis') return knowHTML(K.card(id,'meal','',o));
    var k=K.card(id,'meal','',o)||K.card(id,'meal','ru',o); return k?helpHTML(k):'';
  }
  function knowHTML(k,fit){
    if(!k) return '';
    var K=window.HappyKnow, B=window.HappyKnowledge, id=String(k.topic||'').replace(/^kb:/,'');
    if(WHOLE&&!fit&&(/^sleep_/.test(k.topic)||B&&B.adultOnly&&id!==k.topic&&B.adultOnly(id,WHOLE))) return knowCase()||toDoctor();   // «сколько спать, если пью антидепрессанты» — не норма здорового
    return p(esc(k.title))+'<p>'+k.lines.map(esc).join('<br>')+'</p>'+knowSrc(k.sources,k.sourcesWord)+'<p class="mlHint">'+esc(K.SAY[K.lang()].kept)+'</p>';
  }
  var knowSeq=0;
  /* вопрос о самом приложении: «как / где / куда» и действие, «что ты умеешь». «Голодание влияет на сон?» — не о настройке фастинга */
  var HOWTO=/(^|\s)(?:(?:как|где|куда|откуда)\s+(?:\S+\s+){0,3}?\S*(?:ть|ти|чь)(?:ся|сь)?|(?:как|где)\s+(?:тут|здесь|мо[йяеи]\S*)|что\s+(?:ты\s+)?(?:умеешь|можешь)|как\s+работает)(?=\s|[?.!,]|$)/;
  /* «кофе обезвоживает или нет» — вопрос, хотя еда в нём названа: записывать нечего */
  var OR_NOT=/\sили\s+нет[\s?!.]*$/i;
  /* null — это не вопрос, разбор идёт дальше; пустая строка — вопрос, которого правила не знают: его берёт Haiku */
  function knowGap(chat,raw,m,asked){
    var K=window.HappyKnow; if(!K||!asked&&!K.isQuestion(raw,true)&&!OR_NOT.test(raw)||K.personal(raw)) return null;
    if(m.haiku) return '';
    var id='kn'+(++knowSeq)+'-'+Date.now().toString(36);
    var first=K.gap(raw,'meal',function(r){
      var html='<p>'+r.lines.map(esc).join('<br>')+'</p>'+knowSrc(r.sources,r.sourcesWord)+(r.note?'<p class="mlHint">'+esc(r.note)+'</p>':'');
      var list=chat&&chat.msgs||[];
      for(var i=list.length-1;i>=0;i--) if(list[i]&&typeof list[i].html==='string'&&list[i].html.indexOf('data-know-wait="'+id+'"')>=0){ list[i]=Object.assign({},list[i],{html:html}); break }
      try{ if(typeof save==='function') save() }catch(e){}
      try{ if(typeof renderChat==='function') renderChat() }catch(e){}
    });
    return '<p data-know-wait="'+id+'">'+esc(first.lines.join(' '))+'</p>';
  }
  function trainAsk(raw){
    var o=nrm(raw).trim().replace(/[?!.,…\s]+$/,'').replace(/,/g,' ').replace(/\s+/g,' ');
    if(!TRAIN_W.test(o)||/\d+\s*(г|гр|грамм\S*|мл|шт\S*|кг)(\s|$)/.test(o)) return null;
    var prot=/(белк|белок|протеин)/.test(o)&&/(хват|достаточн|мало|много|норм|сколько|нужно|надо|набрал|добрал|добрать)/.test(o);
    var when=/(можно|могу|пора|стоит|не рано|рано|когда|через сколько|сколько (?:ждать|подождать|времени)|подождать|сразу)/.test(o)&&/(после (?:еды|обеда|завтрака|ужина|перекуса)|пое(л|ла|сть)|съел|(^|\s)ел(\s|$)|еды|обеда|сейчас|уже|сегодня|сытый|плотно)/.test(o)||/(перед|до) (?:тренировк|зал)\S*.*(есть|поесть|еды|за сколько)|за сколько .*(есть|поесть|еды)/.test(o);
    if(!prot&&!when) return null;
    if(typeof BLS_ST!=='undefined'&&BLS_ST!=='ok'){ try{ blsLoad() }catch(x){} return p('Загружаю базу продуктов, без неё не посчитать. Спроси ещё раз через пару секунд.') }
    var today=todayISO(), items=day(today).items.slice(), h='';
    if(prot){
      var s=sumOf(items), kg=0; try{ var pd=window.HappyPerson&&HappyPerson.data(); kg=pd&&pd.latest&&pd.latest.kg>0?+pd.latest.kg:0 }catch(e){ kg=0 }
      h+=p(items.length?'Сегодня белка записано <b>'+fmt(s.p)+' г</b>.':'Сегодня еды пока не записано.');
      if(kg){
        var lo=Math.round(1.4*kg), hi=Math.round(2*kg), per=s.p/kg;
        h+=p('При весе '+fmt(kg)+' кг это '+fmt(Math.round(per*10)/10)+' г на кг. Для силовых советуют 1,4–2,0 г белка на кг в день — тебе '+lo+'–'+hi+' г. '+
          (s.p>=lo?'Нижняя граница уже набрана.':'До нижней границы ещё '+fmt(Math.round(lo-s.p))+' г — их можно добрать в следующие приёмы.'));
      } else h+=p('Для силовых советуют 1,4–2,0 г белка на кг веса в день. Веса в замерах нет — запиши вес, и посчитаю для тебя.');
      h+=p('За один приём полезно 20–40 г белка, приёмы — каждые 3–4 часа.');
    }
    if(when){
      var now=new Date(), nowM=now.getHours()*60+now.getMinutes();
      var tm=function(x){ var m0=/^(\d{1,2}):(\d{2})/.exec(x&&x.t||''); return m0?+m0[1]*60+(+m0[2]):null };
      var eaten=items.filter(function(x){ var t=tm(x); return t!=null&&t<=nowM }).sort(function(a,b){ return tm(a)-tm(b) });
      var last=eaten[eaten.length-1];
      if(!last) h+=p('Сегодня еды до этого часа не записано. Перед тренировкой обычно едят за 1–4 часа: плотно — раньше, перекус — ближе к тренировке.');
      else{
        var lt=tm(last), meal=eaten.filter(function(x){ return x.sec===last.sec&&lt-tm(x)<=90 }), kc=Math.round(sumOf(meal).k), ago=nowM-lt;
        var agoT=ago<60?ago+' мин':Math.floor(ago/60)+' ч'+(ago%60?' '+(ago%60)+' мин':'');
        var big=kc>=600, wait=big?[180,240]:kc>=300?[120,180]:[60,90];
        var hm=function(v){ v=((v%1440)+1440)%1440; return String(Math.floor(v/60)).padStart(2,'0')+':'+String(v%60).padStart(2,'0') };
        h+=p('Последний приём — в '+esc(last.t)+', '+kc+' ккал, прошло '+agoT+'. '+(big?'Это плотная еда: после такой обычно ждут 3–4 часа':kc>=300?'После такой еды обычно ждут 2–3 часа':'После лёгкой еды обычно хватает часа')+
          (ago>=wait[0]?' — это время уже прошло.':' — то есть примерно с '+hm(lt+wait[0])+(wait[1]!==wait[0]?' до '+hm(lt+wait[1]):'')+'.')+' Если тяжело в животе — подожди ещё; лёгкую разминку можно и раньше.');
      }
    }
    return h+'<p class="mlHint">По рекомендациям спортивного питания: ISSN 2017, ACSM 2016. В дневник ничего не записал.</p>';
  }
  function nutrNum(v){ return v<1?String(Math.round(v*100)/100).replace('.',','):fmt(v<10?v:Math.round(v)) }
  /* «Мало данных: йод, медь» — вещества, по которым судить не по чему; раньше бот молча их пропускал (Астамур 22.12.2026) */
  function nutrFew(names,who){
    var n=names.slice(0,5).map(cmpLow).join(', ')+(names.length>5?' и ещё '+(names.length-5):''), w=[];
    who.forEach(function(x){ if(w.indexOf(x)<0) w.push(x) });
    return 'Мало данных: '+esc(n)+'. '+(w.length?'Их нет в базе у части записанной еды: '+esc(w.slice(0,3).join(', '))+(w.length>3?' и др.':'.'):'Их нет в базе у части записанной еды.');
  }
  /* Свои вопросы о нехватке и избытке (Астамур 22.12.2026, «да, нужно исправлять»): «чего не хватает в моём рационе», «хватает ли меди»,
     «дефицит железа», «много ли я ем соли», «чего у меня больше нормы», «сбалансирован ли мой рацион», «что съесть, чтобы закрыть нормы».
     Разбираются раньше справочника и общей базы знаний: там похожие слова уводили к ответу о сне или к списку недостающих продуктов.
     Слова — словарь nutrient_own. Сам бот о нехватке не заговаривает — только на вопрос. */
  function nutrOwn(raw){
    var C=(window.HappyMealSpeechData||{}).nutrient_own; if(!C) return null;
    var o=nrm(raw).trim().replace(/[?!.,…\s]+$/,'').replace(/[,?!:]/g,' ').replace(/\s+/g,' '), has=function(k){ return actRx(C[k]).test(o) };
    if(!o||/\d+\s*(г|гр|грамм\S*|мл|шт\S*|кг)(\s|$)/.test(o)||has('not_own')||has('place')) return null;
    var hit=nutrList().filter(function(e){ return e.re.test(o) }), q={o:o,hit:hit,grp:null,body:has('body')};
    if(has('group_b')){ hit=q.hit=nutrList().filter(function(e){ return /^b\d/.test(e.id)&&nutrMeta(e.id)&&nutrMeta(e.id).norm }) }
    if(!hit.length) q.grp=/(^|\s)витамин(ы|ов|ами|а)?(\s|$)/.test(o)?'vit':/(^|\s)минерал\S*/.test(o)?'min':null;
    if(has('salt')&&!hit.length){ if(!has('salt_ask')) return null; q.kind='salt'; q.na=/натри/.test(o); q.sum=/(^|\s)сколько(\s|$)/.test(o); return q }
    if(hit.length){ if(!has('enough')||TRAIN_W.test(o)) return null; q.kind='gap'; return q }
    if(has('over')){ q.kind='over'; return q }
    if(has('missing')&&has('lack')&&!has('missing_not')||has('balance')||has('eat')){ q.kind='gap'; q.today=has('eat'); return q }
    return null;
  }
  /* за какие дни отвечать. Без срока — последние 7 полных дней: сегодняшний ещё не закончен и занижает среднее; за месяц — 30 полных дней.
     Полных дней в дневнике нет — отвечаем за сегодня. */
  function nutrPeriod(o,sum){
    var t=todayISO(), add=function(n){ return jrIsoAdd(t,n) }, r;
    if(/(^|\s)позавчера(\s|$)/.test(o)) return {a:add(-2),b:add(-2),head:'Позавчера',word:'позавчера'};
    if(/(^|\s)вчера(\s|$)/.test(o)) return {a:add(-1),b:add(-1),head:'Вчера',word:'вчера'};
    if(/(^|\s)(?:сегодня|сейчас|за\s+(?:этот\s+)?день)(\s|$)/.test(o)) return nutrToday();
    r=rvPeriod(o);
    if(!r&&(sum||curDate!==t)) return nutrToday();
    if(!r) r={a:add(-6),b:t,def:1};
    if(r.a===r.b) return r.b===t?nutrToday():{a:r.a,b:r.b,head:bodyDate(r.a),word:''};
    var n=Math.round((new Date(r.b+'T12:00:00')-new Date(r.a+'T12:00:00'))/864e5)+1, last=r.b===t;
    var roll=last&&(r.def||/недел|месяц|(^|\s)дн/.test(o)&&!/(^|\s)с\s+\d/.test(o));   // «за месяц» — 30 полных дней назад; «в декабре» — с начала декабря
    if(last) r={a:roll?add(-n):r.a,b:add(-1),def:r.def};
    return {a:r.a,b:r.b,def:r.def,many:roll?n:0,head:'В среднем за день'};
  }
  function nutrToday(){ var t=todayISO(); return curDate===t?{a:t,b:t,head:'Сегодня',word:'сегодня',open:1}:{a:curDate,b:curDate,head:'За этот день',word:''} }
  function nutrAsk(o,day){   // day — дата, если день уже назван («в пятницу») и из вопроса убран
    if(/\d+\s*(г|гр|грамм\S*|мл|шт\S*|кг)(\s|$)/.test(o)) return null;
    var L=nutrList(); if(!L.length) return null;
    var hit=L.filter(function(e){ return e.re.test(o) }).concat(nutrDayOnly().filter(function(e){ return e.re.test(o) })), grp=null;
    if(!hit.length){ if(/(^|\s)витамин(ы|ов|ами)?(\s|$)/.test(o)) grp='vit'; else if(/(^|\s)минерал\S*/.test(o)) grp='min' }
    var gap=/(не\s+хвата\S*|не\s+хватило|недобрал\S*|недостаточно|добрать|доесть|дефицит)/.test(o)&&!/(баз[еаы]|продукт|недостающ|не\s+наш[её]л|ненайден|список)/.test(o);
    var self=!!day||/(^|\s)(я|мне|меня|у меня|сегодня|вчера|за\s+(?:день|сегодня|вчера|неделю|месяц|7 дней|семь дней|последн\S* неделю)|съел\S*|поел\S*|получил\S*|набрал\S*|хватает|хватило|достаточно)(\s|$)/.test(o);
    var asks=/(^|\s)(сколько|хватает|хватило|достаточно|чего|каких|какого|какой|какие|что|много ли|мало ли|покажи|скажи|подскажи)(\s|$)/.test(o);
    /* «сколько калорий / белков, жиров и углеводов я съел» — итог дня, как раньше (todayTotals) */
    if(/(калори|ккал|(^|\s)жир|углевод|бжу|кбжу)/.test(o)) return null;
    if(grp&&self&&asks) gap=true;
    var C=(window.HappyMealSpeechData||{}).nutrient_own;   // «мне не хватает сна», «чего не хватает для плова» — не о веществах
    if(!hit.length&&!grp&&C&&(actRx(C.missing_not).test(o.trim())||actRx(C.not_own).test(o.trim()))) return null;
    if(!(gap&&(asks||self)&&!hit.length)&&!(hit.length&&self&&asks)) return null;
    /* «сколько железа в гречке» — вопрос о продукте; «в обед», «в день», «в меня» — нет */
    if(/(^|\s)во?\s+(?!меня|мне|день|сутки|обед|завтрак|ужин|перекус|сумме|итоге|целом|среднем|этот|эти|прошл|последн|неделю|рацион|питани|еде|меню|дневник)\S/.test(o)) return null;
    return nutrReply({kind:'gap',o:o,hit:hit,grp:grp,sum:!!hit.length&&!/хвата|достаточно|мало|много/.test(o),today:/доесть/.test(o),day:day});
  }
  /* q: kind — gap (меньше нормы; hit — названные вещества), over (больше границы), salt (соль и натрий); sum — спросили «сколько», а не «хватает ли» */
  function nutrReply(q){
    var o=q.o, hit=q.hit||[], grp=q.grp, L=nutrList();
    if(typeof jrCompute!=='function'||typeof JR_N==='undefined') return null;
    if(BLS_ST!=='ok'){ try{ blsLoad() }catch(x){} return p('Загружаю базу продуктов, без неё не посчитать. Спроси ещё раз через пару секунд.') }
    var r=q.day?{a:q.day,b:q.day,head:cap(hisWhen(q.day)),word:/^(?:поза)?вчера$/.test(hisWhen(q.day))?hisWhen(q.day):''}:nutrPeriod(o,q.sum||q.today), three=q.kind==='gap'&&r.def&&hit.length&&hit.length<5?nutrThree(q,hit):null;
    if(three) return three;
    var d=jrCompute(r), part=false;
    if((!d||d.empty)&&(r.def||r.many)){   // полных дней нет — считаю вместе с сегодняшним
      var now=nutrToday(), dt=jrCompute(now);
      if(dt&&!dt.empty){ d=dt; r=r.def?now:{a:now.a,b:now.b,head:r.head,many:r.many}; part=true }
    }
    if(!d||d.empty) return p(r.def?'В дневнике пока ничего не записано: за сегодня и последние 7 дней записей нет.':r.many===7?'За последние 7 дней записей нет.':r.many?'За последние '+r.many+' дней записей нет.':r.a!==r.b?'За '+esc(jrRangeTxt(r))+' записей нет.':r.word==='вчера'?'Вчера ничего не записано.':r.word==='позавчера'?'Позавчера ничего не записано.':'За '+(r.word==='сегодня'?'сегодня':'этот день')+' пока ничего не записано.');
    QSET={kind:'dayQuestion',nutr:1,base:q.kind==='salt'?'сколько '+(q.na?'натрия':'соли'):q.kind==='over'?'чего у меня больше нормы':hit.length===1?'сколько '+hit[0].gen:hit.length?'':'чего мне не хватает',day:r.word||''};   // «а вчера?», «а за месяц?» после ответа (З32, 15.12.2026)
    if(!QSET.base) QSET=null;
    var src=[], ids=[], used=function(m,id){ if(m.own||!m.src) return; if(src.indexOf(m.src)<0) src.push(m.src); if(ids.indexOf(id)<0) ids.push(id) };
    function row(e){
      var m=nutrMeta(e.id); if(!m) return null;
      var g=nutrGot(d,e.id);
      return {e:e,m:m,v:g.v,pct:g.v!=null&&m.norm?g.v/m.norm*100:null,miss:g.miss,who:g.who};
    }
    var head=r.a!==r.b||r.many?r.head+(r.many?', последние '+r.many+' '+rvDayWord(r.many)+(part?'':' без сегодняшнего'):', '+esc(jrRangeTxt(r)))+' (дней с записями: '+d.days+')':r.head;
    if(/(^|\s)(в|на|за)\s+(обед|завтрак|ужин|перекус)/.test(o)) head+=' за весь день (по приёмам пищи пока не считаю)';
    var tail=function(){
      if(QSET&&ids.length) QSET.norm=ids;   // «откуда эта норма» — следующим сообщением
      return (q.body?'<p class="mlHint">Дневник показывает только еду. Хватает ли вещества организму, видно по анализам, с этим лучше к врачу.</p>':'')+
        '<p class="mlHint">'+(r.open||part?'День ещё не закончен, считаю по уже записанному. ':'')+'Это справка из дневника и базы, в дневник ничего не записал.'+(ids.length?normTail(src):'')+'</p>' };
    function line(x){
      var s='<b>'+esc(x.e.title)+'</b>: ';
      if(x.v==null) return s+'в базе нет данных ни у одной записи.';
      s+=nutrNum(x.v)+' '+x.m.u;
      if(x.m.norm){ s+=' из '+fmt(x.m.norm)+' '+x.m.u+' ('+Math.round(x.pct)+' %'+(x.m.own?', твоя цель':'')+')'; used(x.m,x.e.id) }
      if(x.miss>=0.05) s+='. Нет данных у '+Math.round(x.miss*100)+' % еды'+(x.who.length?' ('+esc(x.who.slice(0,3).join(', '))+(x.who.length>3?' и др.':'')+')':'')+' — на самом деле больше';
      return s+'.';
    }
    /* что из этого — формы и эквиваленты: своим абзацем под числом */
    function forms(x){ var fs=omegaTwo(hit)?'':formSay(x.e.id,function(k){ return d.v[k] },x.v,x.pct==null||x.pct<100); return fs?p(esc(fs)):'' }
    /* вещество из nutrient_day_only: без доли «нет данных у N % еды», см. nutrDayOnly */
    function lineX(x){
      var s='<b>'+esc(x.e.title)+'</b>: ', c=nutrCover(r,x.e), one=c.names.length===1,
        no=c.names.slice(0,3).map(function(n){ return '«'+esc(n)+'»' }).join(', ')+(c.names.length>3?' и др.':'');
      if(x.v==null) return s+(c.names.length?'посчитать не из чего. У '+(one?'записи ':'записей ')+no+' в базе нет этого показателя.':'в базе нет данных ни у одной записи.');
      s+=nutrNum(x.v)+' '+x.m.u;
      if(x.m.norm&&x.m.lim){ s+='. Верхняя граница для взрослых — '+fmt(x.m.norm)+' '+x.m.u+' в день'+(x.m.src?' ('+esc(x.m.src)+')':'') }
      else if(x.m.norm){ s+=' из '+fmt(x.m.norm)+' '+x.m.u+' ('+Math.round(x.pct)+' %)'; used(x.m,x.e.id) }
      s+='.';
      if(c.names.length) s+=' Не '+(one?'посчитана запись ':'посчитаны записи ')+no+': в базе у '+(one?'неё':'них')+' нет этого показателя, так что на самом деле больше.';
      else if(!x.e.likely&&c.known<c.all) s+=' Данные есть у '+c.known+' из '+c.all+' записей еды, остальные не посчитаны — на самом деле может быть больше.';
      return s;
    }
    /* соль — натрий × 2,5; граница ВОЗ: 2000 мг натрия, это 5 г соли */
    function saltLine(g){
      var m=nutrMeta('na'), salt=function(mg){ return nutrNum(Math.round(mg*2.5/100)/10) }, lack=g.miss>=0.05?' Нет данных у '+Math.round(g.miss*100)+' % еды — на самом деле больше.':'';
      return '<b>Соль</b>: '+salt(g.v)+' г, это '+nutrNum(g.v)+' мг натрия. Верхняя граница для взрослых — '+salt(m.norm)+' г соли ('+fmt(m.norm)+' мг натрия) в день ('+esc(m.src)+').'+lack;
    }
    if(q.kind==='salt'){
      var na=nutrGot(d,'na');
      if(na.v==null) return p(head+': данных о натрии в базе нет ни у одной записи.')+tail();
      if(QSET) QSET.norm=['na'];
      return p(head+':')+p(saltLine(na))+'<p class="mlHint">Соль, добавленная при готовке, сюда входит, только если она записана.</p>'+tail();
    }
    if(q.kind==='over'){
      var lim=['na','sfa','caf'].map(function(id){ var m=nutrMeta(id), g=nutrGot(d,id), t={sfa:'Насыщенные жиры'}[id]||JR_N[id].t; return m&&m.norm?{id:id,t:t,m:m,v:g.v,miss:g.miss,pct:g.v!=null?g.v/m.norm*100:null}:null }).filter(function(x){ return x&&x.pct!=null });
      var kn=goalNum('k'), kv=d.mac.k, up=lim.filter(function(x){ return x.pct>100 }), more=[];
      if(kn>0&&kv>kn) more.push('<b>Калории</b>: '+fmt(Math.round(kv))+' из '+fmt(kn)+' ккал ('+Math.round(kv/kn*100)+' %, твоя цель).');
      up.forEach(function(x){ more.push(x.id==='na'?saltLine({v:x.v,miss:x.miss}):'<b>'+esc(x.t)+'</b>: '+nutrNum(x.v)+' '+x.m.u+'. Верхняя граница для взрослых — '+fmt(x.m.norm)+' '+x.m.u+' в день ('+esc(x.m.src)+').') });
      if(!more.length&&!lim.length) return p('Посчитать не из чего: у записей нет данных о составе.')+tail();
      return (more.length?p(head+' больше границы:')+more.map(p).join(''):p(head+' выше границы ничего нет. Смотрю: '+esc(lim.map(function(x){ return cmpLow(x.id==='na'?'Соль':x.t)+' '+Math.round(x.pct)+' %' }).join(', '))+'.'))+
        '<p class="mlHint">У витаминов и минералов норма — это сколько нужно, а не потолок, поэтому их здесь нет.</p>'+tail();
    }
    if(hit.length){
      var rows=hit.map(row).filter(Boolean), two=omegaTwo(hit); if(!rows.length) return null;
      return p(head+':')+rows.map(function(x){ if(x.e.dayOnly) return p(lineX(x)); var from=x.pct!=null&&x.pct<100&&rows.length<4?nutrSources(x.e,x.m.u,3):''; return p(line(x))+forms(x)+(from?'<p class="mbSum">'+from+'</p>':'') }).join('')+two+tail();
    }
    var every=L.filter(function(e){ return !grp||e.group===grp }).map(row).filter(function(x){ return x&&x.m.norm&&!x.m.lim }), few=every.filter(function(x){ return x.pct==null||x.miss>=0.3 }), all=every.filter(function(x){ return few.indexOf(x)<0 });
    if(!all.length) return p('Посчитать не из чего: у записей '+(r.word==='сегодня'?'за сегодня ':'')+'нет данных о составе.')+tail();
    var low=all.filter(function(x){ return x.pct<70 }).sort(function(a,b){ return a.pct-b.pct }).slice(0,3), fewP=few.length?p(nutrFew(few.map(function(x){ return x.e.title }),few.reduce(function(a,x){ return a.concat(x.who) },[]))):'';
    if(!low.length&&few.length>all.length){ all.forEach(function(x){ used(x.m,x.e.id) });
      return p(head+' сравнить с нормой можно только: '+all.map(function(x){ return esc(cmpLow(x.e.title))+' '+Math.round(x.pct)+' %' }).join(', ')+'.')+fewP+tail() }
    if(!low.length){ all.forEach(function(x){ used(x.m,x.e.id) }); return p(head+' по главным веществам'+(grp==='vit'?' (витаминам)':grp==='min'?' (минералам)':'')+' всё не меньше 70 % нормы.')+fewP+tail() }
    return p(head+' меньше всего от нормы:')+low.map(function(x){ var from=nutrSources(x.e,x.m.u,2); return p(line(x))+forms(x)+(from?'<p class="mbSum">'+from+'</p>':'') }).join('')+fewP+tail();
  }
  /* «хватает ли мне железа?» без срока — сегодня и в среднем за 7 и 30 дней, без перечня съеденного (Астамур 22.12.2026).
     Средние — по дням с записями, без сегодняшнего: он не закончен и стоит отдельно. */
  function nutrThree(q,hit){
    var t=todayISO(), at=function(n){ return jrIsoAdd(t,n) }, ok=function(d){ return d&&!d.empty?d:null };
    var met=hit.map(function(e){ return {e:e,m:e.dayOnly?null:nutrMeta(e.id)} }); if(met.some(function(x){ return !x.m||!x.m.norm||x.m.lim })) return null;
    var now=ok(jrCompute({a:t,b:t})), w=ok(jrCompute({a:at(-7),b:at(-1)})), mo=ok(jrCompute({a:at(-30),b:at(-1)}));
    if(!now&&!mo) return p('В дневнике пока ничего не записано: за сегодня и последние 30 дней записей нет.');
    var src=[], ids=[], days=function(d){ return 'дней с записями: '+d.days };
    var html=met.map(function(x){
      var e=x.e, m=x.m, g=function(d){ return d?nutrGot(d,e.id):null }, a=g(now), b=g(w), c=g(mo);
      var pct=function(v){ return Math.round(v/m.norm*100)+'\u00a0%' }, unit='\u00a0'+m.u, none='нет данных в базе';
      var s='<b>'+esc(e.title)+'</b>: сегодня '+(a&&a.v!=null?nutrNum(a.v)+unit+' из '+fmt(m.norm)+unit+' ('+pct(a.v)+(m.own?' твоей цели':'')+', день ещё не закончен)':(a?none:'пока ничего не записано')+', '+(m.own?'твоя цель ':'норма ')+fmt(m.norm)+unit)+'. ';
      var avg=function(d,k){ return k.v==null?none+' ('+days(d)+')':nutrNum(k.v)+unit+' ('+pct(k.v)+', '+days(d)+')' };
      if(b&&c&&mo.days>w.days) s+='В среднем за 7 дней — '+avg(w,b)+', за 30 дней — '+avg(mo,c)+'.';
      else if(b) s+='В среднем за 7 дней — '+avg(w,b)+'. Более ранних записей за 30 дней нет.';
      else if(c) s+='За прошлые 7 дней записей нет, в среднем за 30 дней — '+avg(mo,c)+'.';
      else s+='За прошлые 30 дней записей нет.';
      if(!m.own&&m.src){ if(src.indexOf(m.src)<0) src.push(m.src); if(ids.indexOf(e.id)<0) ids.push(e.id) }
      var gap=[a,b,c].filter(function(k){ return k&&k.v!=null&&k.miss>=0.05 }).sort(function(k,l){ return l.miss-k.miss })[0];
      if(gap) s+=' У части еды в базе нет данных'+(gap.who.length?' ('+esc(gap.who.slice(0,3).join(', '))+(gap.who.length>3?' и др.':'')+')':'')+', так что на самом деле больше.';
      var full=[a,b,c].every(function(k){ return !k||k.v!=null&&k.v>=m.norm }), from=full?'':nutrFrom(e);
      var both=omegaTwo(hit), fd=both?null:a&&a.v>0?now:b&&b.v>0?w:mo, fv=fd&&nutrGot(fd,e.id).v, fs=fd?formSay(e.id,function(k){ return fd.v[k] },fv,fv<m.norm):'';
      return p(s)+(fs?p((/^v[KE]$/.test(e.id)?'':fd===now?'Сегодня ':'В среднем за '+(fd===w?7:30)+' дней ')+esc(/^v[KE]$/.test(e.id)?fs:fs.charAt(0).toLowerCase()+fs.slice(1))):'')+(from?'<p class="mbSum">Где много: '+from+'.</p>':'');
    }).join('');
    QSET=hit.length===1?{kind:'dayQuestion',nutr:1,base:'сколько '+hit[0].gen,day:'',norm:ids.length?ids:undefined}:null;
    return html+omegaTwo(hit)+(q.body?'<p class="mlHint">Дневник показывает только еду. Хватает ли вещества организму, видно по анализам, с этим лучше к врачу.</p>':'')+
      '<p class="mlHint">'+(w||mo?'Средние — без сегодняшнего дня. ':'')+'Это справка из дневника и базы, в дневник ничего не записал.'+(ids.length?normTail(src):'')+'</p>';
  }
  /* «печень говяжья, семена тыквы, овсяные хлопья» — короткие названия без чисел */
  function nutrFrom(e){
    var all=[], out=[]; e.sources.forEach(function(code){ var v=BLS_BY[code]?nutrSrcVal(code,e.id):null; if(!(v>0)) return;
      var nm=blsName(code).split(/[,(]/)[0].replace(/\s+зрел\S+/,'').trim(); all.push([v,nm.charAt(0).toLowerCase()+nm.slice(1)]) });
    all.slice(0,4).sort(function(a,b){ return b[0]-a[0] }).forEach(function(x){ if(x[1]&&out.indexOf(x[1])<0) out.push(x[1]) });
    return esc(out.slice(0,3).join(', '));
  }
  function rvDayWord(n){ return n%10===1&&n%100!==11?'день':n%10>=2&&n%10<=4&&(n%100<12||n%100>14)?'дня':'дней' }
  /* «откуда эта норма» после ответа о веществах — источник этой нормы, а не калорий (Астамур 22.12.2026) */
  function nutrNormSource(ids){
    if(!window.MealNorms) return null;
    var by=[]; ids.forEach(function(id){ var s=id==='fib'||id==='p'?MealNorms.source(''):MealNorms.source(nutrJr(id)); if(s&&!by.some(function(x){ return x.url===s.url })) by.push(s) });
    if(!by.length) return null;
    return p('Нормы веществ — из таблиц EFSA (Европейское агентство по безопасности продуктов) и ВОЗ, под пол, возраст и вес из профиля. Для этого ответа:')+
      '<p class="mbSum">'+by.map(function(s){ return '<a href="'+esc(s.url)+'" target="_blank" rel="noopener">'+esc(s.t)+'</a>' }).join('<br>')+'</p>'+p(esc(normNote(window.HappyMealSpeechData.food_facts)));
  }
  /* БАДы голосом: «омега-3 три капсулы», «две таблетки магния». Записывает приём своего сохранённого варианта
     в раздел БАДов (как кнопка «Записать» на карточке добавки); шаблон каталога без своей этикетки — подсказка, не запись.
     В еду и в список недостающего такие слова не идут. Тема «БАДы голосом», ступень 1 (Астамур 22.11.2026) */
  var SUP_UNIT=/(^|\s)(капсул\S*|таблет\S*|драже|мерн\S*\s+ложк\S*|скуп\S*|саше)(?=\s|$)/;
  var SUP_NUM={'одна':1,'одну':1,'один':1,'одни':1,'две':2,'два':2,'три':3,'четыре':4,'пять':5,'шесть':6,'семь':7,'восемь':8,'девять':9,'десять':10,'пол':0.5,'половину':0.5,'половинку':0.5};
  var SUP_ANY=/(^|\s)(бад(ы|а|ов)?|добавк\S*|[дd]3|[вb]12)(?=\s|$)/;
  var SUP_FILL=/(^|\s)(и|а|на|ещё|еще|тоже|то|же|же|одни|выпил\S*|принял\S*|съел\S*|по|штук\S*|шт|мг|мкг|ме|г|утром|вечером|днем|днём|сегодня|значит|так|ну|это|вот|они|ни|он|она|него|нее|неё)(?=\s|$)/g;
  function supStem(w){ w=String(w||''); return /^\d/.test(w)?w:w.slice(0,Math.max(4,Math.min(5,w.length-1))) }
  function supWords(text){
    var D=window.HappyMealSpeechData.supplement_words, code=actRx(D.code);
    var normalized=HappySupplementsSearch.normalize(text).replace(new RegExp(D.spaced_code,'g'),' $1$2');
    return normalized.split(/[^\p{L}\p{N}]+/u).filter(function(w){
      return w&&!SUP_NUM[w]&&(w.length>=3||code.test(w)||/^\d+$/.test(w));
    });
  }
  function supToken(w){
    var D=window.HappyMealSpeechData.supplement_words, code=actRx(D.code).exec(w);
    return code?(D.letters[code[1]]||code[1])+code[2]:supStem(w);
  }
  function supIdentity(seg){
    var C=portionData.supplement_words, t=SP&&SP.numbers?SP.numbers(seg):seg;
    if(SUP_UNIT.test(t)) t=t.replace(actRx(C.count_after_verb),' ');
    t=t.replace(actRx(C.dosage),' ').replace(actRx(C.count_before_unit),' ').replace(actRx(C.count_pieces),' ');
    t=t.replace(actRx(C.in_form),' ').replace(SUP_UNIT,' ');
    t=t.replace(new RegExp(C.identity_stop,'g'),' ').replace(SUP_FILL,' ').trim().replace(/\s+/g,' ');
    Object.keys(C.aliases).forEach(function(key){ if(actRx('^'+key+'$').test(t)) t=C.aliases[key] });
    return t;
  }
  function supFind(seg){
    var S=typeof HappySupplements!=='undefined'?HappySupplements:null;
    if(!S||typeof HappySupplementsSearch==='undefined') return null;
    var D=window.HappyMealSpeechData.supplement_words;
    var words=supWords(supIdentity(seg));
    if(!words.length) return null;
    if(words.length===1&&actRx(D.vitamin).test(words[0])) return {unclear:true,none:words[0]};
    var ws=words.map(supToken);
    function matches(item){
      var names=supWords([item.name,item.form].filter(Boolean).join(' ')).map(supToken);
      return ws.includes(names[0])&&ws.every(function(w){
        return names.includes(w)||/^[a-z]$/.test(w)&&names.some(function(n){return n[0]===w&&/^\d+$/.test(n.slice(1))});
      });
    }
    var used={}; (S.getEntries()||[]).forEach(function(entry){
      used[entry.variantId]=Math.max(used[entry.variantId]||0,Date.parse(entry.at)||0);
    });
    var variants=S.getVariants().filter(matches).sort(function(a,b){return (used[b.id]||0)-(used[a.id]||0)});
    if(variants.length) return {variant:variants[0]};
    var template=S.templates.find(function(x){return x.id!=='custom'&&matches(x)});
    return template?{template:template}:{none:words.join(' ')};
  }
  /* «не выпил магний и цинк», «вчера не пила витамины» — только о добавках; «не выпил таблетку и магний» — и о лекарстве */
  function supSkipped(seg){
    var t=nrm(seg), possible=actRx(portionData.supplement_words.possible);
    return / не (?:\S+ ){0,3}?(?:(?:вы)?пил|принял|принимал)[аи]? /.test(t)&&t.split(/\s(?:и|а также)\s/).every(function(x){ return SUP_ANY.test(x)||possible.test(x) });
  }
  /* своя добавка или шаблон каталога: «вчера выпил магний B6 и цинк» */
  function supKnown(seg){
    return seg.split(/\s+и\s+/i).some(function(x){ var f=supFind(x.replace(/^(?:позавчера|вчера|сегодня)\s+/i,'')); return f&&(f.variant||f.template) });
  }
  /* «выпил таблетку магния B6, забыл омегу»: для справки о лекарстве «таблетка» — лекарство, и приём рядом она пропускает. Добавки ведёт Meal —
     находим их сами. Вопрос («две таблетки магния B6?») приёмом не считается */
  function supBeside(raw,k){
    var C=portionData.supplement_words, day=/^(?:позавчера|вчера)(?=\s)/i.exec(k.missed);
    return raw.replace(k.missed,',').replace(/[^.,;!?\n]*\?/g,',').split(/[;!\n]+|[.,](?!\d)/).map(function(x){ return x.trim().replace(/^(?:и|а|но)\s+|\s+(?:и|а|но)$/gi,'') }).filter(function(x){
      var t=nrm(x);
      return SUP_UNIT.test(t)&&!actRx(C.not_intake).test(t)&&(k.told||actRx(C.taken).test(t))&&!k.rest.some(function(r){ return r.indexOf(x)>=0||x.indexOf(r)>=0 })&&supKnown(x);
    }).map(function(x){ return day&&!/(?:^|\s)(?:позавчера|вчера|сегодня)(?=\s|$)/i.test(x)?day[0]+' '+x:x });
  }
  /* еда, добавки и напиток рядом с лекарством: «выпил таблетку с кофе, это нормально» */
  function pillRest(raw,k){
    var rest=k.rest.concat(supBeside(raw,k));
    if(LIVE&&!k.missed) LIVE.pillDrinks(raw).forEach(function(x){ if(rest.join(', ').indexOf(x)<0) rest.push(x) });
    return rest;
  }
  function supQty(seg){
    var n=seg.match(/(?:^|\s)(\d+(?:[.,]\d+)?)\s*(?=капсул|таблет|драже|мерн|скуп|саше)/)||seg.match(/(?:^|\s)(одн[аиу]|один|две|два|три|четыре|пять|шесть|семь|восемь|девять|десять|пол|половин\S*)\s+(?=капсул|таблет|драже|мерн|скуп|саше)/);
    if(n) return SUP_NUM[n[1]]!=null?SUP_NUM[n[1]]:/^половин/.test(n[1])?0.5:+String(n[1]).replace(',','.');
    var u=seg.match(SUP_UNIT); if(!u) return null;
    var w=seg.match(/(?:^|\s)(\d{1,2}|одн[аиу]|один|две|два|три|четыре|пять|шесть)(?:\s|$)/g); if(!w) return 1;
    var last=String(w[w.length-1]).trim(); return SUP_NUM[last]!=null?SUP_NUM[last]:+last;
  }
  function supMeasure(v,seg){
    var opts=HappySupplementsModel.measureOptions(v), u=seg.match(SUP_UNIT); if(!u) return opts[0];
    var said=supStem(u[2].split(/\s+/)[0]);
    return opts.filter(function(m){ return supStem(String(m.name).toLowerCase().split(/\s+/)[0])===said })[0]||null;
  }
  function supPlural(n,u){ var F={'капсула':['капсула','капсулы','капсул'],'таблетка':['таблетка','таблетки','таблеток'],'мерная ложка':['мерная ложка','мерные ложки','мерных ложек'],'порция':['порция','порции','порций'],'драже':['драже','драже','драже']}[u];
    if(!F) return u; if(n%1) return F[1]; var a=n%10, b=n%100; return a===1&&b!==11?F[0]:a>=2&&a<=4&&(b<12||b>14)?F[1]:F[2] }
  function suppAsk(chat,S,m,bare){
    if(typeof HappySupplements==='undefined'||typeof HappySupplementsModel==='undefined') return null;
    var C=portionData.supplement_words, taken=actRx(C.taken);
    if(!SUP_UNIT.test(' '+bare+' ')&&!actRx(C.possible).test(bare)) return null;
    function parts(s){
      var plus=actRx(C.plus);
      return s.split(/\s*[,;]\s*|\s+(?:и|а также)\s+/).flatMap(function(part){
        if(!plus.test(part)) return [part];
        var found=SUP_UNIT.test(part)&&supFind(part);
        return found&&(found.variant||found.template)?[part]:part.split(plus);
      });
    }
    function intakeName(s){
      if(!taken.test(s)) return null;
      var name=supIdentity(s);
      return actRx(C.bare_name).test(name)?name:null;
    }
    function guardedIntake(s){
      var question=s.includes('?')||actRx(C.intake_query).test(s);
      if(!question&&!actRx(C.not_intake).test(s)) return false;
      if(!taken.test(s)&&!SUP_UNIT.test(s)) return false;
      var name=supIdentity(s.replace(new RegExp(C.not_intake,'g'),' ').replace(/[?]/g,' '));
      if(actRx(C.bare_name).test(name)) return true;
      var found=SUP_UNIT.test(s)&&supFind(name);
      if(found&&(found.variant||found.template)) return true;
      if(!question||!SUP_UNIT.test(s)) return false;
      var tokens=' '+supWords(s).map(supToken).join(' ')+' ';
      return HappySupplements.getVariants().some(function(v){
        var label=supWords(v.name).map(supToken).join(' ');
        return label&&tokens.includes(' '+label+' ');
      });
    }
    // В исходной диктовке различимы «выпил» и буква С в названии витамина.
    var original=nrm(m.text).trim().replace(/[!.…]+$/,''), rawParts=parts(original);
    var namedIntake=!original.includes('?')&&rawParts.some(intakeName);
    var precise=SUP_UNIT.test(original)&&(actRx(C.qualified).test(original)||actRx(C.bare_name).test(original));
    var segs=(namedIntake||precise||rawParts.some(guardedIntake)?rawParts:parts(bare)), sup=[], rest=[];
    segs.forEach(function(s){
      var confection=(window.HappyMealSpeechData||{}).chocolate_dragee;
      if(confection&&actRx(confection).test(s)){rest.push(s);return}
      if(guardedIntake(s)){
        var named=supFind(s.replace(new RegExp(C.not_intake,'g'),' '));
        sup.push({seg:s,f:named&&named.template?named:{skip:true}});
        return;
      }
      var unit=SUP_UNIT.test(' '+s+' '), name=namedIntake&&intakeName(s);
      var f=supFind(name||s);
      if(f&&!unit){
        if(/\d\s*(г|гр|грамм\S*|мл|л)(\s|$)/.test(s) ||
           !(f.variant||name&&(f.template||f.unclear||actRx(C.qualified).test(name)&&name.split(' ').length===2))) f=null;
      }
      if(f) sup.push({seg:s,f:f}); else if(s.replace(SUP_FILL,' ').trim()) rest.push(s);
    });
    if(!sup.length) return null;
    var done=[], tips=[];
    sup.forEach(function(x){
      if(x.f.skip){tips.push(esc(C.no_intake_reply));return}
      if(x.f.variant){ var v=x.f.variant, ms=supMeasure(v,x.seg), q=supQty(x.seg)||1;
        if(!SUP_UNIT.test(x.seg)&&actRx(C.dosage).test(SP?SP.numbers(x.seg):x.seg)){ tips.push(esc(C.dose_question)); return }
        if(!ms){ tips.push('«'+esc(v.name)+'»: такой меры у добавки нет, есть '+esc(HappySupplementsModel.measureOptions(v).map(function(o){ return o.name }).join(', '))+'. Скажи в ней.'); return }
        done.push({v:v,m:ms,q:q}) }
      else if(x.f.template) tips.push('«'+esc(x.f.template.name)+'» есть в каталоге БАДов, но своей добавки по этикетке ещё нет. Открой «БАДы», выбери шаблон и сохрани по своей упаковке — дальше смогу записывать голосом.');
      else if(x.f.unclear) tips.push(esc(C.which));
      else if(HappySupplements.library.state!=='ok') tips.push(esc(C.catalog_unavailable));
      else tips.push('«'+esc(x.f.none)+'» — такой добавки не нашёл ни у тебя, ни в каталоге БАДов. Добавь её в «БАДы» → «Добавить».');
    });
    if(m.dry) return {dry:1,clean:!tips.length&&!rest.length,n:done.length};
    if(done.length&&typeof writeGuard==='function'&&writeGuard()) return p('Чтобы записывать, войди в аккаунт.');
    var d=cd(), now=m.at?new Date(m.at):new Date(), tm=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
    var sec=typeof autoSec==='function'?autoSec():null;
    done.forEach(function(x){ try{ HappySupplements.logIntake({variantId:x.v.id,quantity:x.q,measureId:x.m.id,date:d,time:m.at?tm:null,section:sec}).catch(function(e){ try{ toast(e.message) }catch(_){} }) }catch(e){ x.err=e.message } });
    var ok=done.filter(function(x){ return !x.err });
    var h=(ok.length?p('Записал в БАДы: '+ok.map(function(x){ return '<b>'+esc(x.v.name)+'</b> — '+fmt(x.q)+' '+esc(supPlural(x.q,x.m.name)) }).join('; ')+'.'):'')+
      done.filter(function(x){ return x.err }).map(function(x){ return p('«'+esc(x.v.name)+'» не записал: '+esc(x.err)) }).join('')+tips.map(p).join('');
    if(rest.length&&tokensOf(rest.join(' ').replace(FILL,' ')).length){
      var hR; NEST++; try{ hR=handle(chat,S,{kind:'text',text:rest.join(', '),eaten:m.eaten,at:m.at,inbox:m.inbox}) }catch(e){ hR='' } finally { NEST-- }
      h+=hR||'';
    }
    return h+(ok.length?'<p class="mlHint">Приём виден в дне и в разделе БАДов; убрать — там же.</p>':'');
  }
  /* «сколько калорий сжигает скакалка», «сколько калорий уходит на прогулку» — о расходе, а не о том, сколько съедено сегодня (24.12.2026) */
  function burnsAsk(t){
    var o=nrm(t);
    return /(^|\s)(сжига\S*|сжечь|сожг\S*|трат\S*|потрат\S*|расход\S*|уход[ия]т|на велосипеде|на дорожке|на тренажере|скакалк\S*|плавани\S*|ходьб\S*|бег|бега|пробежк\S*|трениров\S*|шаг(?:ов|а|и)|йог\S*|приседани\S*)(?=[\s?!.,]|$)/.test(o)&&!/(^|\s)(я|мне|меня|мо[йяеи]\S*|сегодня|вчера|съел\S*|набрал\S*|осталось)(?=[\s?!.,]|$)/.test(o);
  }
  function todayTotals(){
    var items=day(curDate).items, s=sumOf(items), when=curDate===todayISO()?'сегодня':'за этот день';
    if(!items.length) return p('За '+(curDate===todayISO()?'сегодня':'этот день')+' пока ничего не записано.');
    return p('Записано '+when+': <b>'+Math.round(s.k)+' ккал</b>')+'<p class="mbSum">Б '+fmt(s.p)+' г · Ж '+fmt(s.f)+' г · У '+fmt(s.c)+' г · записей: '+items.length+'</p>'+
      '<p class="mlHint">Считаю только сохранённые записи; черновик и несказанное сюда не входят.</p>';
  }
  function todayList(){
    var items=day(curDate).items; if(!items.length) return p('Пока ничего не записано.');
    var h=''; sectionsForDate(curDate).forEach(function(S0){
      var it=items.filter(function(x){ return x.sec===S0.k }); if(!it.length) return;
      h+=p('«'+esc(S0.t)+'» · '+Math.round(sumOf(it).k)+' ккал')+'<div class="mlRows">'+it.map(function(x){ return row({fid:x.fid,q:x.q,u:x.u,g:x.g,name:''},true,x.t||'') }).join('')+'</div>';
    });
    return h+'<p class="mbSum">Всего '+Math.round(sumOf(items).k)+' ккал</p>';
  }
  var CD=null; function cd(){ return CD||curDate }
  /* «вчера на ужин гречка и рыба», а следом «убери рыбу», «не рыба, а курица», «удали» — о той записи. Раньше бот менял и стирал сегодняшнюю рыбу (25.12.2026) */
  var ABOUT=/^(?:(?:нет|ой|ну|а|тогда|лучше)[\s,]+)*(?:отмени|убери|удали|сотри|замени|поменяй|исправь|перепиши|переделай|вместо|не)(?=\s|$)|\s(?:убери|удали|сотри)$|\sвместо\s/;
  function lastDay(S,t){
    var ad=ABOUT.test(t)&&lastAdd(S), c=ad&&ad.date!==curDate?S.commits.filter(function(x){ return !x.undone&&x.add.indexOf(ad)>=0 })[0]:null; if(!c||(c.turn||0)<(S.turn||0)-1) return null;
    var ws=tokensOf(t.replace(FILL,' ')).filter(function(w){ return kindOf(w)==='F'&&liveFood(w) });
    return !ws.length||ws.some(function(w){ return named(onPlace(c),w).length })?ad.date:null;
  }
  /* названная еда — та же запись, взяли её сырой или готовой: «удали рыбу», «вместо рыбы курица» находят и «Лосось», и «Лосось, жаренный в духовке» (24.12.2026) */
  function lineFids(u){ var a=[]; u.lines.forEach(function(l){ if(l.fid) a.push(l.fid); if(l.fid&&(l.took||l.cooked||l.asBefore)) (l.alts||[]).slice(0,2).forEach(function(x){ if(kindKey(x)===kindKey(l.fid)) a.push(x) }) }); return a }
  /* «курица» — и «Куриное филе грудки», «говядина» — и «Стейк говяжий»: мясо в каталоге часто названо прилагательным (25.12.2026) */
  function meatNamed(name){
    var O=LIVE&&LIVE.data().own||{}, w=nrm(name).trim().replace(/^мяс[оа] /,''), k=(O.meat||[]).filter(function(x){ return actRx(x[0]).test(w) })[0];
    return function(fid){ var ws=k?words(fid):[]; return ws.some(function(o){ return actRx(k[1]).test(o) })&&!ws.some(function(o){ return actRx(O.meat_not).test(o) }) };
  }
  function findItem(rest){
    var u=understand(fixes(' '+rest+' ')), items=day(cd()).items, ws=tokensOf(rest);
    var fids=lineFids(u);
    for(var i=items.length-1;i>=0;i--){
      var x=items[i], f=FOODS[x.fid], nw=f?norm(f.n).split(/[^a-zа-я0-9]+/).filter(Boolean):[];
      if(fids.indexOf(x.fid)>=0||(ws.length&&ws.every(function(w){ return nw.some(function(n){ return sim(w,n)>=1.8 }) }))) return x;
    }
    /* Meal 34.12: и по тому, как человек сказал сам: «каша» найдёт запись «Гречка варёная», сказанную как «каша гречневая» */
    for(var j=items.length-1;j>=0&&ws.length;j--){ var sw=tokensOf(items[j].said||''); if(sw.length&&ws.every(function(w){ return sw.some(function(n){ return sim(w,n)>=1.8 }) })) return items[j] }
    /* Meal 34.69: «отбивную» найдёт запись, сказанную как «куриная отбивная»: в записи уже слова словаря («куриное филе грудки…») — сверяем через ту же строку словаря */
    var AL=((window.HappyMealSpeechData||{}).diminutives_and_food_aliases||[]).filter(function(e){ return (e.forms||[]).some(function(f){ var fw=tokensOf(f); return ws.length&&ws.every(function(w){ return fw.some(function(n){ return sim(w,n)>=1.8 }) }) }) });
    for(var k=items.length-1;k>=0&&AL.length;k--){ var fk=FOODS[items[k].fid], sk=tokensOf(items[k].said||'').concat(fk?norm(fk.n).split(/[^a-zа-я0-9]+/).filter(Boolean):[]); if(sk.length&&AL.some(function(e){ var cw=tokensOf(e.canonical||e.search_as||''); return cw.length&&cw.every(function(c){ return sk.some(function(n){ return sim(c,n)>=1.8 }) }) })) return items[k] }
    var meat=meatNamed(rest); return items.filter(function(x){ return meat(x.fid) }).pop()||null;
  }
  /* «замени американо на флэт уайт», «вместо капучино флэт уайт», «не капучино, а латте» */
  function replaceCmd(S,what,to,x0){
    var recent=lastAdd(S), useRecent=!x0&&!CD&&recent&&recent.date!==cd()&&headOk(recent.item.fid,tokensOf(what));
    var before=recent&&structuredClone(recent.item), line=recent&&structuredClone(recent.line), en=recent&&structuredClone(recent.en), count=S.commits.length,keep=CD,h;
    if(useRecent) CD=recent.date;
    var whole=recent&&recent.item.tap&&(x0||(useRecent?recent.item:findItem(what)))===recent.item?tapFold(S,recent):null;
    if(whole) before=structuredClone(recent.item);
    try{h=replaceCmd0(S,what,to,useRecent?recent.item:x0)}finally{CD=keep;if(whole) whole()}
    return singleEditUndo(S,recent,before,line,count,h,en);
  }
  function replaceCmd0(S,what,to,x0){
    var x=x0||findItem(what); if(!x) return p('Не нашёл за этот день записи «'+esc(what)+'». Ничего не менял.');
    var u=understand(fixes(' '+to+' ')), n=u.lines[0];
    /* «исправь грушу на 180 г», «груша не 200, а 180» — только количество */
    if(!n&&u.orphan){
      var w=amountFor(x.fid,u.orphan,x);
      if(w&&w.ask) return p('Сколько? Скажи, например: «нет, 250 г».');
      if(w){ if(writeGuard()) return p('Чтобы менять записи, войди в аккаунт.');
        x.g=keepG(x,w.q,w.u); x.q=w.q; x.u=w.u; delete x.tap; touch();
        return p('Поправил:')+'<div class="mlRows">'+row({fid:x.fid,q:x.q,u:x.u,g:x.g,name:''},true,x.t||'')+'</div>' }
    }
    /* «замени гречку на картошку»: после «на» слово ещё не переведено словарём (29.12.2026) */
    if(SP&&(!n||!(n.fid||n.alts.length))){ var known=understand(fixes(nrm(SP.prepare(to)))).lines[0]; if(known&&(known.fid||known.alts.length)) n=known }
    if(!n||!(n.fid||n.alts.length)){ missLog('нет в базе',to,to); return p('В базе нет «'+esc(to)+'» — запись «'+esc(what)+'» оставил, а это добавил в список недостающего.') }
    if(n.explicit){ x.q=n.q; x.u=n.u }
    var recent=lastAdd(S), ad=recent&&recent.item===x?recent:{item:x,date:cd(),line:{fid:x.fid,q:x.q,u:x.u,g:x.g,alts:n.alts,name:n.name}}, nf=n.fid||n.alts[0];
    /* была варёная баранина — говядина тоже готовая, если способ не назван */
    if(FOODS[x.fid]&&FOODS[nf]&&(COOKEDN.test(norm(FOODS[x.fid].n))||cookNow(nf)&&!(RAWN.test(norm(FOODS[x.fid].n))&&(x.how||recent&&recent.item===x&&(recent.line.took==='сыр'||recent.line.cook))))&&!COOKEDN.test(norm(FOODS[nf].n))&&!Object.keys(statesOf(tokensOf(to))).length){ var ck=cookedId(nf); if(ck) nf=ck }
    return swapTo(S,ad,nf);
  }
  function removeCmd(S,rest,eligible){
    rest=(' '+rest+' ').replace(/\s(?:из|с|со)\s+(?:дневника|записей|завтрака|обеда|ужина|перекуса|полдника)(?=\s)/g,' ').replace(/\s+/g,' ').trim();
    var u=understand(fixes(rest)), items=day(cd()).items, hitI=null;
    var fids=lineFids(u), words=tokensOf(rest);
    for(var i=items.length-1;i>=0&&!hitI;i--){
      var x=items[i]; if(eligible&&!eligible.has(x.id))continue;
      var f=MealProducts.forItem(x,FOODS,DB)||FOODS[x.fid], nw=f?norm(f.n).split(/[^a-zа-я0-9]+/).filter(Boolean):[];
      if(fids.indexOf(x.fid)>=0||(words.length&&words.every(function(w){ return nw.some(function(n){ return sim(w,n)>=1.8 }) }))) hitI=x;
    }
    if(!hitI){ var fi=findItem(rest); if(fi&&(!eligible||eligible.has(fi.id))) hitI=fi }   // вторая просьба «…и удали X» не трогает только что записанное (Meal 34.77)                                         // «удали отбивную»: запись сказана как «куриная отбивная» — через словарь (Meal 34.72)
    if(!hitI) return p('Не нашёл такой записи за этот день. Ничего не удалил.');
    return removeItem(S,hitI);
  }
  function dayOf(it){ return [cd()].concat(Object.keys(DB.days)).filter(function(d){ return actItems(d).indexOf(it)>=0 })[0] }
  function removeItem(S,hitI){ return removeItems(S,[hitI]) }
  function removeItems(S,list){
    if(writeGuard()) return p('Чтобы менять записи, войди в аккаунт.');
    var del=list.map(function(x){ return {date:dayOf(x),item:x} }); del.forEach(function(a){ var e=day(a.date); e.items=e.items.filter(function(x){ return x!==a.item }) }); saveB();
    try{ if(typeof renderAll==='function') renderAll() }catch(err){}
    var c={id:'c'+(++S.seq),add:[],del:del,undone:false}; S.commits.push(c);
    return p('Удалил:')+'<div class="mlRows">'+list.map(function(x){ return row({fid:x.fid,q:x.q,u:x.u,g:x.g,name:''},true,x.t||'') }).join('')+'</div>'+chips([['undo:'+c.id,'Вернуть']]);
  }

  /* «удали» без продолжения — вопрос, что удалить, с кнопками последних записей дня (журнал ошибок, 27.11.2026) */
  function delAsk(S){
    var items=day(cd()).items.filter(function(x){ return !x.of }).slice(-4).reverse();
    if(!items.length) return p('Удалять нечего: за этот день записей нет.');
    S.rmList=items;
    return p('Что удалить?')+chips(items.map(function(x,i){ var f=MealProducts.forItem(x,FOODS,DB)||FOODS[x.fid]; return ['rmi:'+i,(f?f.n:'Запись')+(x.g?' · '+Math.round(x.g)+' г':'')] }));
  }
  /* ── главный вход: сообщение человека → ответ бота (HTML) ── */
  /* Meal 33.15 · диктовка шортката: «сейчас» и «сегодня» — момент диктовки (m.at), а не момент, когда Meal её забрал */
  function atTime(m,fn){
    if(!m.at) return fn();
    var d=new Date(m.at), iso=isoOf(d), cd0=curDate, t0=window.todayISO;
    curDate=iso; window.todayISO=function(){ return iso };
    try{ return fn() } finally { curDate=cd0; window.todayISO=t0 }
  }
  function pairUnknown(text){
    return p(esc(actT(window.HappyMealSpeechData.two_requests.fallback,{text:text})));
  }
  function splitRequests(text){
    var data=window.HappyMealSpeechData, C=data.two_requests;
    var head=new RegExp('^(?:'+C.command+'|'+C.question+')(?=[ ,]|$)','i');
    var record=new RegExp('^'+C.record,'i'), amount=actRx(C.amount), edit=new RegExp('^(?:'+C.edit+') ','i');
    var cuts=new RegExp('(?:,\\s*|\\s+)(?:(?:'+C.join+')\\s+)|,\\s*(?![0-9])|\\s+','ig');
    function kind(t,allowBare){
      var n=nrm(t).trim();
      if(actRx(C.body_head).test(n)&&bodyParse(n))return 'body';
      if(actRx(C.dependent).test(n)||actRx(C.incomplete).test(n))return null;
      if(head.test(n)&&(n.includes(' ')||actRx(C.logout).test(n))||edit.test(n))return 'request';
      if(actRx(C.unsafe_food).test(n)||actRx(data.intake_story.foreign).test(n))return null;
      if(record.test(n)||actRx(C.food_lead).test(n)||actRx(C.personal).test(n)&&amount.test(n))return 'food';
      if(amount.test(n)&&hasMeal(n)&&!actRx(C.non_subject).test(n)&&isFood(t))return 'food';
      if(!actRx(C.non_subject).test(n)&&actRx(C.subject_amount).test(n)&&amount.test(n)&&isFood(t))return 'food';
      if(allowBare&&actRx(C.bare_food).test(n)){
        var line=parseText(n).lines[0];
        if(line&&[line.fid].concat(line.alts||[]).some(id=>id&&words(id)[0]===n))return 'food';
      }
      return null;
    }
    var match;
    while((match=cuts.exec(text))){
      var a=text.slice(0,match.index).trim(), b=text.slice(cuts.lastIndex).trim();
      var conjunction=!!match[0].replace(/[,\s]/g,''), nb=nrm(b).trim(), na=nrm(a).trim();
      if(!a||!b)continue;
      var bodyGap=actRx(C.body_gap).test(na);
      if(!conjunction&&!head.test(nb)&&!bodyGap)continue;
      if(!conjunction&&!bodyGap&&!actRx(data.intake_story.ate).test(na)&&!record.test(na)&&!actRx(C.day_question).test(nb))continue;
      if(!conjunction&&!bodyGap&&!(new RegExp(C.amount+'$')).test(na))continue;
      var left=kind(a,conjunction), right=left&&kind(b,left==='body');
      if(!right&&conjunction&&left==='food'&&actRx(C.excluded_request).test(nb))right='excluded';
      if(!right||left===right&&left!=='request')continue;
      if(edit.test(na)&&right!=='request'&&!record.test(nb))continue;   // «исправь на 150 и покажи день» — две просьбы, «перенеси кофе и банан 100 г на завтрак» — одна
      if(left==='request'&&right==='request'&&actRx(C.shared_question).test(nb))continue;
      if(left==='request'&&right==='food'&&!record.test(nb)&&!hasMeal(nb))continue;
      if(!conjunction&&left==='request')continue;
      if((left==='body'||right==='body')&&bodyParse(text)||bodySplit(text))continue;
      return [{text:a,kind:left},{text:b,kind:right}];
    }
    return null;
  }
  function feed(chat,m){ return atTime(m,function(){ return reply(chat,m) }) }
  /* ── живая речь (bot-live.js): оговорки, рассказ о дне, что не про еду ── */
  var LIVE=typeof MealBotLive!=='undefined'?MealBotLive:null;
  /* названия не разбираем на слова: свой продукт или рецепт («чай на ночь», «мой обычный завтрак») и сказанное в кавычках — как человек их назвал */
  function ownNames(text){
    var hold=[], x=nrm(text), list=[], t=text.replace(/[«"“][^«»"“”]{3,60}[»"”]/g,keep);
    function keep(b){ if(hold.length>9) return b; hold.push(b); return 'ъъ'+'абвгдежзик'.charAt(hold.length-1) }
    (DB.foods||[]).forEach(function(f){ if(f&&f.n&&!f.supplement) list.push(f.n) });
    (DB.recipes||[]).forEach(function(r){ if(r&&r.t) list.push(r.t) });
    list.filter(function(n){ return /\S\s+\S/.test(String(n).trim())&&x.indexOf(nrm(n).slice(0,-1))>=0 }).sort(function(a,b){ return b.length-a.length }).forEach(function(n){
      var rx=new RegExp('(^|[^а-яёa-z0-9])('+String(n).trim().replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/\s+/g,'\\s+').replace(/[её]/gi,'[её]')+')(?![а-яёa-z0-9])','i');
      t=t.replace(rx,function(_,a,b){ return a+keep(b) });
    });
    return {text:t,back:function(c){ return hold.length&&typeof c==='string'?c.replace(/ъъ([а-я])/gi,function(_,k){ return hold['абвгдежзик'.indexOf(k.toLowerCase())]||'' }):c }};
  }
  function liveText(m,S){
    if(!LIVE||m.kind==='photo'||typeof m.text!=='string'||S&&S.steps) return m;
    var own=ownNames(LIVE.unquote(m.text)), c=LIVE.clean(spoken(function(){ return LIVE.moment(own.text,SP?SP.numbers:null,liveFood) }),SP?SP.numbers:null), k=LIVE.sorts(c,ownSort), t=own.back(k?k.text:c), w=LIVE.unweighed(t);
    if(k) m=Object.assign({},m,{unsorted:own.back(c),sorts:k.list,heard:m.heard||m.text});
    if(t===m.text&&w==null) return m;
    return Object.assign({},m,{text:w==null?t:w,heard:m.heard||m.text},w==null?null:{weighLater:true},SP&&!SP.eaten(t)&&(SP.eaten(m.text)||LIVE.made(m.text)&&!LIVE.made(t))?{ate:true}:null);   // «сварил картошку, съел 200 г» → «варёную картошку 200 г»: «съел» сказано; «приготовил картошку 200 г» — тоже готовая
  }
  /* свой продукт человека с этим сортом или маркой в названии: он важнее общего */
  function ownSort(r){ var R=actRx('(?:^|[^а-яa-z])'+r+'(?![а-яa-z])'), f=(DB.foods||[]).filter(function(x){ return x&&x.n&&!x.supplement&&R.test(nrm(x.n)) })[0]; return f?f.n:'' }
  /* сорт или марка, которых в базе нет (или нашёлся не тот сорт), — у своей строки: под записью об этом скажем */
  function sortTag(lines,sorts){
    (sorts||[]).forEach(function(s){
      var head=actRx('^(?:'+s.head+')(?=[^а-я]|$)'), l=lines.filter(function(l){ if(l.sort) return false; var f=FOODS[l.fid||(l.alts||[])[0]]; return head.test(nrm(l.name||'').trim())||head.test(nrm(l.spoken||'').trim())||!!f&&head.test(nrm(f.n).trim()) })[0]; if(!l) return;
      if(s.none||l.fid&&FOODS[l.fid]&&!actRx(s.is).test(nrm(FOODS[l.fid].n))&&!inBase(s)) l.sort=s;
    });
    /* сорт в базе есть, но его каталог выключен — тоже «нет»; каталог включён, а взят обычный продукт (мера только у него) — молчим */
    function inBase(s){ var head=actRx('^(?:'+s.head+')(?=[^а-я]|$)'), is=actRx(s.is); return (typeof LIST!=='undefined'?LIST:[]).some(function(f){ var n=f&&f.n?nrm(f.n).trim():''; return head.test(n)&&is.test(n) }) }
  }
  /* «риса было не 200, а 150, и ещё огурец» — поправить запись и записать новое, если такая запись сегодня есть (карта ситуаций 211) */
  function liveMix(S,m){
    if(!LIVE||!SP) return null;
    var x=LIVE.mix(SP.numbers(nrm(m.text))); if(!x) return null;
    var w=norm(x.what), has=S.commits.some(function(c){ return !c.undone&&(!x.soft||(c.turn||0)>=(S.turn||0)-1)&&c.add.some(function(a){ return day(a.date).items.indexOf(a.item)>=0&&(headOk(a.item.fid,[w])||tokensOf(nrm(a.item.said||'')).some(function(o){ return sim(w,o)>=1.8 })) }) })||!x.soft&&!!namedDiaryItem(curDate,x.what);
    if(!has||tokensOf(nrm(x.rest).replace(FILL,' ')).some(function(y){ return sim(y,w)>=1.8 })) return null;
    return spoken(function(){ return liveFood(x.rest,true) })?x:null;
  }
  /* any — считать едой и продукт, которого в базе нет, но вес назван */
  function liveFood(t,any){ var x=nrm(SP?SP.prepare(t):t); if(!tokensOf(x.replace(FILL,' ')).length) return false;
    return understand(fixes(takeTimes(x,new Date()).text).replace(FILL,' ')).lines.some(function(l){ return l.fid||l.alts.length||any&&l.ask==='name'&&l.explicit }) }
  /* меры из словаря («куска», «миска», «кружка») на время проверки; было включено — остаётся включённым */
  function spoken(fn){ var was=!!(SP&&SP.isOn()); if(SP) SP.on(true); try{ return fn() } finally { if(SP) SP.on(was) } }
  /* рассказ о еде срезает всё до «съел», а «перед тренировкой», «через час после тренировки» — это время: возвращаем (карта ситуаций 178) */
  var TRAINT=/(?:^|\s)(?:(?:через|за)\s+(?:\S+\s+){1,2})?(?:перед|до|после)\s+(?:начала\s+)?(?:тренировк|зал|спортзал|пробежк)[а-я]*(?=[\s,.]|$)/;
  function storyText(t){ var r=SP.intakeStory(t), h=LIVE&&typeof t==='string'&&r!==t?TRAINT.exec(nrm(t)):null; if(!h||TRAINT.test(nrm(r))) return r;
    var lead=h[0].trim(), span=/^(.*?)\s*(?:перед|до|после)\s/.exec(lead)[1], rest=nrm(r).trim(); return lead+' '+(span&&rest.indexOf(span)===0?rest.slice(span.length).trim():r) }
  function liveAside(m){
    if(!LIVE||m.kind==='photo'||typeof m.text!=='string'||/\?\s*$/.test(m.text)) return null;
    return spoken(function(){ return LIVE.aside(m.text,liveFood,SP?SP.numbers:null) });
  }
  function liveAsideHTML(a){
    var A=LIVE.data().aside, F=LIVE.data().future, all=a.day.concat(a.sport), soon=a.later.length?p(esc(a.text||all.length?actT(F.text_some,{what:'«'+a.later.join('», «')+'»'}):F.text)):'';
    if(!all.length) return soon;
    return soon+p(esc(actT(A.text,{what:'«'+all.join('», «')+'»',where:a.day.length&&a.sport.length?A.where_both:a.day.length?A.where_day:A.where_sport})));
  }
  /* начало и конец сегодняшней тренировки из Sport — для «через час после тренировки»; связь выключена или записи нет — null */
  function liveTrain(now){
    var J=window.HappyJournal; if(!J||typeof MealData==='undefined'||!MealData.signedIn()||typeof MealAppLinks!=='undefined'&&!MealAppLinks.on('sport')) return null;
    try{
      var list=J.day(curDate,{sport:MealData.store.neighbor('sport','summary').all()||[]},typeof MealAppLinks!=='undefined'?MealAppLinks.list():null,'meal').filter(function(x){ return x.app==='sport'&&x.t&&(!now||mins(x.t)<=now) });
      var x=list[list.length-1]; return x?{a:mins(x.t),b:mins(x.e||x.t)}:null;
    }catch(e){ return null }
  }
  function liveParts(S,t,now,m){
    if(!LIVE||!SP||m.kind==='photo'||NEST) return null;
    var today=curDate===todayISO(), nowM=today?mins(hm(now)):null, la=lastAdd(S), ts=((DB.days[curDate]&&DB.days[curDate].items)||[]).filter(function(x){ return x.t&&(nowM==null||mins(x.t)<=nowM) }).map(function(x){ return mins(x.t) });
    var own=function(k){ var o=mealTimes(curDate,k,null); return o.length?o[o.length-1]:null };
    var parts=LIVE.story(t,{now:nowM,wake:m.wake,last:la&&la.item.t&&la.date===curDate?mins(la.item.t):ts.length?Math.max.apply(null,ts):null,
      date:function(w){ return dayWords(' '+w+' ').shift },train:liveTrain(nowM),
      meal:own});
    /* «проснулся в семь, пробежался, потом овсянка» — времени у еды нет, но это завтрак, а не «сейчас» */
    if(!parts&&m.woke&&m.wake!=null&&(nowM==null||nowM-m.wake>180)&&!takeTimes(t,now).hits.length&&!/(^|\s)(сейчас|только что|вчера|сегодня|завтрак|обед|ужин|перекус|днем|вечером|ночью)/.test(t)){
      var am=own('am'); parts=[{text:t,t:am==null||am<m.wake?clock(m.wake+60):null,approx:true,meal:'am',part:true,shift:0,now:false,note:null}];
    }
    return parts;
  }
  function clock(n){ return pad2(Math.floor(n/60)%24)+':'+pad2(n%60) }
  /* записи с названной едой за дни from…to (сдвиг от сегодня), свежие первыми: «рыба» — и лосось, и треска (группа базы), «кофе» — любой кофе */
  function eatenItems(name,from,to){
    var q=tokensOf(nrm(name).replace(FILL,' ')).filter(function(w){ return kindOf(w)==='F' }), g=(LIVE.data().own.groups||[]).filter(function(x){ return actRx(x[0]).test(nrm(name).trim()) })[0], out=[];
    if(!q.length&&!g) return out;
    var l=g?null:parseText(nrm(name)).lines[0], id=l&&l.fid&&!l.dish?l.fid:null, meat=meatNamed(name);
    function head(ws){ return ws.length&&(q.length===1?sim(q[0],ws[0])>=1.8:q.every(function(w){ return ws.some(function(x){ return sim(w,x)>=1.8 }) })) }
    for(var d=to;d>=from;d--){ var iso=hisIso(d); actItems(iso).slice().reverse().forEach(function(x){ var f=FOODS[x.fid]; if(!f) return;
      if(x.fid===id||g&&f.b&&actRx(g[1]).test(f.b)||!g&&(head(tokensOf(f.n))||head(tokensOf(nrm(x.said||'')))||meat(x.fid))) out.push({date:iso,item:x}) }) }
    return out;
  }
  /* вопрос, просьба или поправка целиком: ответ или фраза, которую разбирать вместо сказанной (MealBotLive.turn) */
  function liveTurn(chat,S,m){
    if(!LIVE||NEST||m.dry||m.kind==='photo'||typeof m.text!=='string') return null;
    var C=(window.HappyMealSpeechData||{}).health_replies||{}, K=window.HappyKnow, lc=S.commits.filter(function(c){ return !c.undone&&c.add.some(function(a){ return day(a.date).items.indexOf(a.item)>=0 }) }).pop()||null;
    function mine(){ return (chat.msgs||[]).filter(function(x){ return x.who==='me'&&typeof x.text==='string'&&x.id!==m.id }) }
    /* блюдо, записанное по частям одной фразой («рис с курицей», «бутерброд с сыром»), — его слова без веса */
    function dishOf(add){
      if(add.length<2) return null;
      var c=add[0].line&&add[0].line.comp, src=c&&add.every(function(a){ return a.line&&a.line.comp===c })?String(c.src):'';
      if(!src&&add.length===2&&(lc.turn||0)>=(S.turn||0)&&mine().length){ var said=mealIn(dayWords(nrm(SP?SP.numbers(mine().pop().text):'')).text).rest.replace(/\s+/g,' ').trim().replace(/^(?:на|в) /,''); if(actRx(LIVE.data().turn.dish_piece).test(said)&&/^[^,;.]+ со? [а-я-]+(?: [а-я-]+)?$/.test(said)&&!/ и /.test(said)) src=said }
      return src.replace(/\s*\d+(?:[.,]\d+)?\s*(?:г|гр|грам+[а-я]*|мл)?\s*$/,'').trim()||null;
    }
    function lastHTML(){ var b=(chat.msgs||[]).filter(function(x){ return x.who!=='me'&&x.html }).pop(); return b?b.html:'' }
    var shown=null;   // о чём ответили: «а в среду?» продолжит вопрос о дне
    return spoken(function(){ try{ var out, A={
      p:p,esc:esc,chips:chips,fmt:fmt,numbers:SP?SP.numbers:null,heard:typeof m.heard==='string'?m.heard:'',inbox:!!m.inbox,model:!!m.serviceOnly,steps:!!S.steps,pending:!!(S.ask||S.pend.length||S.offer),
      /* чего бот ждёт или о чём только что говорил, а прежние правила продолжат сами: анекдот, «Что было на обед?», «Забыть твои слова?», расчёт нормы */
      joke:!!S.joke,waits:!!(S.clearWords||S.mealWait&&(S.turn||0)-S.mealWait.turn<=3),why:!!S.whyCtx&&S.whyCtx.turn===(S.turn||0),intake:function(t){ return !!nutrOwn(t) },
      night:new Date().getHours()<5,medical:C.answer_medical,food:liveFood,
      /* о чём был прошлый ответ («где много железа» — where); замер тела назван и ни слова о еде */
      context:function(){ var q=S.q; return !q?'':q.kind==='dayQuestion'&&q.base===((actData()||{}).past_days||{}).food_question?'eatenDay':q.kind||'' },
      /* что человек заказал или собирался съесть: «заказал борщ» и через час «съел». Помним три часа и пока эта еда не записана */
      later:function(food){ S.soon={food:food,at:m.at?+new Date(m.at):Date.now()} },
      ordered:function(used){ var z=S.soon, w; if(used) S.soon=null; if(!z||used||(m.at?+new Date(m.at):Date.now())-z.at>108e5) return null;
        w=tokensOf(nrm(z.food).replace(FILL,' ')).filter(function(x){ return kindOf(x)==='F' })[0];
        return w&&S.commits.some(function(c){ return !c.undone&&(c.at||0)>=z.at&&c.add.some(function(a){ return words(a.item.fid).concat(tokensOf(nrm(a.item.said||''))).some(function(o){ return sim(norm(w),norm(o))>=1.8 }) }) })?null:z.food },
      measure:function(t){ var tk=nrm(t).trim().split(/[\s?!.,]+/).filter(Boolean), B=bodyData(); return !!B&&!/(?:^|\s)(?:съ|по|до)?(?:ел|кушал|пил|выпил)[аи]?(?=\s|$)/.test(nrm(t))&&tk.some(function(w,i){ return B.places.some(function(x){ return !!bodyAt(tk,i,bodyWords(x.words)) }) }) },
      card:function(t){ return adviceAsk(t)||knowRule(t) },
      nutrition:function(t){ return typeof MealOwnProduct!=='undefined'?MealOwnProduct.nutrition(t):null },
      own:function(name,n,basis){ var v={name:cap(String(name).trim()),basis:basis}; ['kcal','prot','fat','carb'].forEach(function(k){ if(n[k]!=null) v[k]=n[k] }); if(n.basisG) v.basisG=n.basisG; return MealBotSteps.start(chat,'own',v) },
      weight:function(){ return p(esc(whyNotLosing(C))) },
      nutrient:function(w){ var k=cmpKey(w); return !!k&&k!=='all' },
      knows:function(t){ return !!(K&&!K.personal(t)&&K.answer(t,'meal')) },
      sure:function(t){ return !!knowSaid({text:t}) },
      habitAsk:habitAsk,
      last:function(){ if(!lc) return null; var add=lc.add.filter(function(a){ return day(a.date).items.indexOf(a.item)>=0 }), z=add[add.length-1]; return {items:add.map(function(a){ return a.item }),one:add.every(function(a){ return a.line===z.line }),dish:dishOf(add),date:z.date,t:z.item.t,sec:z.item.sec,assumed:!!(z.item.approx||z.line&&(z.line.usual||z.line.approx||z.line.tapFirst||z.line.explicit===false))} },
      fresh:function(){ return !!lc&&(lc.turn||0)>=(S.turn||0)-1 },
      /* сколько миллисекунд назад была последняя запись; то же ли самое сказано второй раз подряд */
      ago:function(){ return lc&&lc.at?(m.at?+new Date(m.at):Date.now())-lc.at:0 },
      twice:function(){ var z=mine().pop(); return !!z&&nrm(z.text).trim()===nrm(m.text).trim() },
      /* прошлая реплика человека, кроме просьб повторить */
      previous:function(){ if(lc&&lc.turn===(S.turn||0)) return null; var T=LIVE.data().turn.repeat, list=mine().filter(function(x){ return !actRx(T).test(nrm(x.text).replace(/[?!.,…\s]+$/,'')) }); return list.length?list[list.length-1].text:null },
      /* о чём разговор: «@» — о последней записи; иначе прошлый вопрос так, как бот его понял: «а белка?» после «сколько калорий вчера» — «сколько белка вчера» */
      topic:function(){ var list=mine(), T=LIVE.data().turn.topic_skip, k=0, z; while(list.length&&actRx(T).test(nrm(list[list.length-1].text).replace(/[?!.,…\s]+$/,''))){ list.pop(); k++ } z=list[list.length-1];
        if(lc&&(lc.turn||0)>=(S.turn||0)-k) return '@'; if(z&&S.topic&&S.topic.id===z.id) return S.topic.text;
        return z?nrm(z.text).replace(/[?!.…\s]+$/,'').replace(/[,;:]+/g,' ').replace(/\s+/g,' ').trim():'' },
      journal:function(asked,said){ var J=window.HappyJournal; return J&&J.again?J.again(asked,said,'meal',todayISO()):null },
      shared:function(t){ return journalAsk(t) },
      /* «какие добавки я пил вчера» — добавки самого Meal; only — ответить, только если среди них есть это слово */
      taken:function(t,only){ var J=window.HappyJournal, k=J&&J.topicOf(t,'',todayISO()), h=k&&k.topic==='supps'&&/(^|\s)(?:вы|при)?(?:пил|нял|нимал)[аио]?(\s|$)/.test(' '+nrm(t).replace(/[?!.,]+/g,' '))?journalAsk(t,'-'):''; return only&&nrm(h).indexOf(only)<0?'':h },
      water:function(iso){ return factWater(window.HappyMealSpeechData.food_facts,'',iso) },
      mealTime:function(iso,mk){ return factMealTime(window.HappyMealSpeechData.food_facts,null,{iso:iso,sec:mk}) },
      /* «сколько клетчатки 18 декабря», «чего мне не хватало в пятницу» — вопрос о веществах за один день */
      nutrients:function(t,iso){ var own=nutrOwn(t), h; if(own){ own.day=iso; h=nutrReply(own) } return h||nutrAsk(t,iso) },
      lastText:function(){ return nrm(lastHTML().replace(/<[^>]*>/g,' ')).trim() },
      /* ссылки из прошлого ответа: «Источники» под справкой */
      sources:function(){ var out=[]; lastHTML().replace(/<a [^>]*href="(https:[^"]+)"[^>]*>([^<]+)<\/a>/g,function(a){ if(out.indexOf(a)<0) out.push(a); return a }); return out.join('; ') },
      day:function(iso,short){ if(!short) shown={kind:'eatenDay'}; return actDay(iso,short) },
      total:function(list,head){ var s=sumOf(list); return p((head?esc(head)+' ':list.length===1?esc(String((FOODS[list[0].fid]||{}).n||'').split(/\s—\s/)[0])+', '+esc(amtShort(list[0]))+': ':'')+'<b>'+Math.round(s.k||0)+' ккал</b>')+'<p class="mbSum">Б '+fmt(s.p)+' г · Ж '+fmt(s.f)+' г · У '+fmt(s.c)+' г</p>' },
      /* сколько всего; days — в среднем за день */
      sum:function(list,days){ var g=list.reduce(function(n,x){ return n+(x.g||0) },0)/(days||1), a=list[0], q=list.reduce(function(n,x){ return n+(+x.q||0) },0);
        if(!days&&list.length>1&&!/^(?:г|мл|кг|л)$/.test(a.u)&&list.every(function(x){ return x.fid===a.fid&&x.u===a.u })) return amtShort({fid:a.fid,q:q,u:a.u,g:g});
        var wet=list.every(function(x){ return isDrink(x.fid) }); return g>=1000?fmt(Math.round(g/100)/10)+(wet?' л':' кг'):fmt(Math.round(g))+(wet?' мл':' г') },
      eaten:function(name,from,to){ return eatenItems(name,from,to) },
      drink:function(x){ return isDrink(x.fid) },
      /* «это много?» о прошедшем дне: сколько вышло и какая норма */
      much:function(w,date){ var k=/^калор/.test(w)?'k':/^белк/.test(w)?'p':/^жир/.test(w)?'f':/^углевод/.test(w)?'c':null, g=k&&typeof goalOf==='function'?goalOf(k):0, l=actItems(date); if(!(g>0)||!l.length) return null;
        var v=sumOf(l)[k]||0; return {n:(k==='k'?Math.round(v)+' ккал':fmt(v)+' г '+w),goal:k==='k'?Math.round(g)+' ккал':fmt(g)+' г'} },
      again:function(){ return listWaiting(S,m.id)||(S.pend.length?askHTML(S):'') },
      waiting:function(){ return listWaiting(S,m.id) },
      deleted:function(){ return /data-bot="undo:[^"]*"[^>]*>\s*Вернуть/.test(lastHTML()) },
      wrote:function(){ return !!lc&&(lc.turn||0)>=(S.turn||0) },   // прошлое сообщение было записью
      /* что человек сказал в прошлый раз — вместе с поправкой, если она уже была; части блюда меняет cpLast */
      told:function(){ var z=mine().pop(); return z?S.retold&&S.retold.id===z.id?S.retold.text:z.text:'' },
      parts:function(){ return !!(S.cpLast&&S.cpLast.commit===lc) },
      /* сказанное заново с поправкой вместо прежней записи; записать нечего — прежняя остаётся */
      retell:function(t,what,on,keep){
        if(writeGuard()) return {html:p('Чтобы менять записи, войди в аккаунт.')};
        var old=onPlace(lc), ask=S.ask, pend=S.pend; if(!retract(S,lc)) return null;
        S.ask=null; S.pend=[];   // вопрос о той же фразе («картошка с мясом» — какое?) задан зря: её говорят заново
        var back=S.redo, n=S.commits.length, turn=S.turn, z=keep&&old[0], h=reply(chat,Object.assign({},m,{text:t,heard:undefined,liveDone:false,ate:undefined,sorts:null,unsorted:undefined},z&&/^\d\d:\d\d$/.test(z.item.t||'')?{at:z.date+'T'+z.item.t+':00',calendarMeal:z.item.sec}:{})), done=S.commits.length>n&&!S.commits[S.commits.length-1].undone;
        S.turn=turn; S.retold={id:m.id,text:t};
        if(done){ instead(S,lc,old); return {html:p('Заменил прежнюю запись.')+h} }
        /* «борщ» и «на мясном бульоне»: ни такого борща, ни похожего среди вариантов — прежняя запись остаётся (25.12.2026) */
        var tail=on?tokensOf(what.replace(/^на /,'')):[], near=!on||S.offer||S.pend.some(function(x){ return [x.line.fid].concat(x.line.fid?[]:(x.line.alts||[]).slice(0,3)).some(function(id){ var f=FOODS[id]; return f&&tokensOf(f.n).some(function(o){ return sameWord(tail[0],o) }) }) });
        if(near&&(S.ask||S.pend.length||S.offer)) return {html:p('Хорошо, убрал эту запись.')+h};
        S.commits.length=n; S.redo=back; redo(S); S.ask=ask; S.pend=pend; return {html:p('Не нашёл «'+esc(what)+'». Запись оставил как была.')} },
      /* то же, что нажать «Меньше» или «Больше» под записью */
      press:function(k){ return lc&&lc.add.some(function(a){ return a.line&&a.line.usual })?tapInner(chat,S,[k,lc.id]):null },
      /* «ещё варианты» словами — то же, что кнопка «Ещё» под идеями */
      more:function(){ var h=lastHTML(); return /data-bot="advmore/.test(h)||S.adv&&S.adv.html&&h.indexOf(S.adv.html)>=0?tapInner(chat,S,['advmore']):null },
      /* «а из курицы», «без рыбы» сразу под подборкой — та же подборка с новым условием */
      refine:function(t){ return S.adv&&S.adv.html&&lastHTML().indexOf(S.adv.html)>=0?advice(S,t,S.adv.want):null },
      /* «у меня аллергия на рыбу» под подборкой или рядом с просьбой («…, быстрый ужин») — подборка без рыбы; иначе только запомнить до конца дня */
      avoid:function(t){ avoidNote(S,t,true); return allergyDish(chat,S,t) },
      /* сказанное — то же, что уже записано: «борщ» и «да, свекольный», «гречка 200 г» и «да, 200 грамм» */
      same:function(it,t){ var f=FOODS[it.fid]; if(!f) return false; var x=nrm(t), num=(x.match(/\d+(?:[.,]\d+)?/g)||[]).map(num9), own=words(it.fid).concat(tokensOf(nrm(it.said||'')));
        var ws=tokensOf(x.replace(/\d+(?:[.,]\d+)?/g,' ').replace(FILL,' ')).filter(function(w){ return kindOf(w)==='F' });
        return !!(num.length||ws.length)&&num.every(function(n){ return n===it.q||n===it.g })&&ws.every(function(w){ return own.some(function(o){ return sim(norm(w),norm(o))>=1.8 }) }) },
      /* вчера на обед треска 200 г, следом «сварил треску, съел 200 г» — сегодняшняя еда, а не слова о вчерашней записи */
      state:function(st){ return st.n!=null&&st.name&&lc&&m.heard&&(SP&&SP.eaten(m.heard)||LIVE.made(m.heard))&&lc.add.every(function(a){ return a.date!==todayISO() })?null:stateFix(S,lc,st) },
      /* ещё раз то же самое; n и u — «ещё 100 г», «ещё два»: столько того же продукта отдельной записью */
      another:function(list,date,n,u){
        if(writeGuard()) return {html:p('Чтобы менять записи, войди в аккаунт.')};
        var copy=list.map(function(x){ var y=structuredClone(x); y.id='i'+MealData.id(); if(n){ y.q=n; y.u=u; y.g=u==='г'||u==='мл'?n:keepG(x,n,u) } return y });
        portionNow(S,list,copy,date,m.at).forEach(function(y){ day(date).items.push(y) });
        var c=hisCommit(S,date,copy,{turn:S.turn||0}); touch();
        return {html:p(esc(window.HappyMealSpeechData.diary_followup.repeat_done))+hisRows(copy)+chips([['undo:'+c.id,'Отменить']])};
      },
      /* порядковое число после «Взял самое близкое»: что выбрано из показанного; null — выбирать не из чего */
      choice:function(w){ var ad=!S.ask&&lc&&(lc.turn||0)>=(S.turn||0)-2?lastAdd(S):null; if(!ad||!ad.line.picked||ad.en.inlineList||(ad.line.alts||[]).length<2) return null;
        return ad.line.alts[ORD[w]]===ad.item.fid?{html:p('Так и записано: '+esc(foodName(ad.line))+'.')}:{text:'нет, '+w} },
      asks:function(k){ return !!(S.ask&&S.ask.q&&S.ask.q.line&&S.ask.q.line.ask===k) },
      /* вес продукта, о виде которого бот спросил: n — граммы, part — доля названного; '' — вопросов несколько или доли брать не от чего */
      weigh:function(n,part,ml){ var x=S.ask&&S.ask.q, l=x&&x.line; if(!l||l.ask!=='pick'||S.pend.length!==1||part&&!(l.explicit&&l.q>0)) return '';
        var q=part?Math.round(l.q*part*100)/100:n, u=part?l.u:ml?'мл':'г', name=String(l.name||l.raw||'').trim(); l.g=part?Math.round(l.g*part):n; l.q=q; l.u=u; l.explicit=true; l.namedMeasure={q:q,u:u}; l.raw=name+' '+fmt(q)+' '+u;
        var ph=inlinePhrase(S,x); return ph?listReply(S,x.phraseId,m.id,[Object.assign({},l,{name:name+', '+fmt(q)+' '+u})]):askHTML(S) },
      /* спрошен вес, и названо само блюдо, а не то, что в нём: «салат цезарь» и «цезарь не ел» */
      askedIs:function(w){ var l=S.ask&&S.ask.q&&S.ask.q.line, own=l&&l.fid?tokensOf(nrm(String(l.spoken||l.name||'')).split(/\s(?:с|со|без|на|в|из)\s/)[0]):[], z=tokensOf(w).pop(); return !!z&&own.some(function(o){ return sameWord(z,o) }) },
      askedNow:function(){ var l=S.ask&&S.ask.q&&S.ask.q.line; return l&&!l.fid?{name:String(l.name||''),alts:(l.alts||[]).map(function(id){ return (FOODS[id]||{}).n||'' })}:null },
      /* спрошенный продукт с этим словом: вопрос снимается, вернётся сказанная раньше фраза о нём */
      asked:function(w){ var x=S.pend.filter(function(e){ return e.line&&!e.line.fid&&sim(norm(w),norm(String(e.line.name||'').split(' ')[0]))>=1.8 })[0]; if(!x) return null;
        S.pend=S.pend.filter(function(e){ return e!==x }); if(S.ask&&S.ask.q===x) S.ask=null;
        var ph=x.phraseId&&S.phrases[x.phraseId]; if(ph&&!S.pend.some(function(e){ return e.phraseId===x.phraseId })&&!S.commits.some(function(c){ return !c.undone&&c.add.some(function(a){ return a.en.phraseId===x.phraseId }) })) ph.cancelled=true;
        return x.line.raw||x.line.name },
      /* слово — часть блюда («салат с маслом»), а не само блюдо */
      inside:function(it,w){ var f=FOODS[it.fid]; if(!f) return false; var ws=words(it.fid), s=nrm(it.said||'')+' '+nrm(f.n); return !!ws[0]&&sim(norm(w),ws[0])<1.8&&(s.match(/(?:^|\s)(?:с|со|в|на) (?:[а-я]+(?:ым|им|ой|ей|ом|ем|ами|ями) )?([а-я]{3,})/g)||[]).some(function(x){ var z=x.trim().split(' '); return sim(norm(w),norm(z[z.length-1]))>=1.8 }) },
      /* часть последней записи, как её назвал человек: «курица» — «Куриное филе грудки», «мясо» — она же; ни одной или две — null */
      part:function(w){ var hit=lc?named(onPlace(lc).filter(function(a){ return !a.hide&&!a.item.tap }),w):[]; return hit.length===1?hit[0].item:null },
      drop:function(it){ return removeItem(S,it) },
      /* спрошен вес, а в ответ «без курицы»: названное есть в этом блюде, другого такого блюда нет — сказать; нет его в блюде — ''. null — такое блюдо есть, его возьмёт ответ на вопрос */
      lacking:function(w){ var l=S.ask.q.line, f=FOODS[l.fid], name=String(l.spoken||l.name||'').trim(), ws=tokensOf(w); if(!f||!ws.length) return null;
        function has(id){ var n=nrm(FOODS[id].n).split(/[^а-яa-z]+/).filter(Boolean); return n.some(function(o,k){ return sameWord(ws[ws.length-1],o)&&n[k-1]!=='без'&&n[k-2]!=='без' }) }
        var n=understand(fixes(' '+name+' без '+w+' ')).lines[0], id=n&&(n.fid||(n.alts||[])[0]);
        return id&&id!==l.fid&&headOk(id,[words(l.fid)[0]])&&!has(id)?null:has(l.fid)?p('Не нашёл «'+esc(name+' без '+w)+'».'):'' },
      date:function(d){ var x=new Date(todayISO()+'T12:00:00'); x.setDate(x.getDate()+d); return isoOf(x) },
      items:actItems,meal:hisSecName,when:hisWhen,rows:hisRows,amount:function(x){ return amtShort(x) },
      noMeal:function(date,mk){ var w=hisWhen(date); return actT(hisData().answer_no_source_meal,{When:cap(w),when:w,meal:hisSecName(mk)}) },
      find:function(date,name){ return namedDiaryItem(date,nrm(name)) },
      /* запись дня по сказанному слову или по тому, что бот под ним понимает («рыба» — лосось) */
      seek:function(date,name,mk){ var x=namedDiaryItem(date,nrm(name),mk); if(x) return x;
        /* «картошка» — и «Картофель варёный», «курица» — и «Куриная грудка», но «мясо курицы» не любое мясо */
        var list=actItems(date).filter(function(i){ return !mk||i.sec===mk }), kinds=/^(?:мясо|филе|фарш|печень|сок|масло|суп|каша|салат|сыр|напиток|крем|паста|соус|торт|пирог)/;
        function head(id){ return tokensOf((FOODS[id]||{}).n||'')[0]||'' }
        return [name].concat(SP?SP.prepare(name):[]).reduce(function(found,said){ if(found) return found;
          var ids=understand(fixes(nrm(said)).replace(FILL,' ')).lines.reduce(function(o,l){ return o.concat(l.fid||[],l.alts||[]) },[]), h0=ids.length?head(ids[0]):'';
          return list.filter(function(i){ return ids.indexOf(i.fid)>=0 }).pop()||(h0&&!kinds.test(h0)?list.filter(function(i){ return sim(h0,head(i.fid))>=1.8 }).pop():null)||null },null) },
      /* «хлеба было не 2, а 3» — три ломтика, а не 3 г; записано граммами, а названо «3» — null, переспросим */
      fix:function(date,it,n,grams){ var few=!grams&&n<=12, own=it.u&&it.u!=='г'&&it.u!=='мл'; if(few&&!own&&it.g>=30) return null;
        return diaryItemEdit(S,date,it,few&&own?{q:n,u:it.u,g:gramsFor(it.fid,n,it.u)}:{q:n,u:'г',g:n},'Поправил:') },
      name:function(x){ var f=FOODS[x.fid]; return f?String(f.n).split(/\s—\s/)[0]:'' },
      /* сорта: последняя сегодняшняя запись этого продукта и сколько ей миллисекунд; свой продукт с этим сортом; что найдётся по словам; сорт из последней записи */
      kin:function(head){ var R=actRx('^(?:'+head+')(?=[^а-я]|$)'), hit=null, on=m.at?+new Date(m.at):Date.now(), A0=this;
        function fits(x){ var f=FOODS[x.fid]; return !!f&&(R.test(nrm(f.n).trim())||R.test(nrm(x.said||'').trim())) }
        S.commits.slice().reverse().some(function(c){ return !c.undone&&c.add.slice().reverse().some(function(a){ if(!fits(a.item)||day(a.date).items.indexOf(a.item)<0) return false; hit={name:A0.name(a.item),ago:c.at?on-c.at:0}; return true }) });
        if(!hit){ var x=actItems(todayISO()).filter(fits).pop(); if(x) hit={name:A0.name(x),ago:Infinity} }
        return hit },
      owned:ownSort,
      pick:function(t){ var l=understand(fixes(nrm(SP?SP.prepare(t):t)).replace(FILL,' ')).lines[0], f=l&&FOODS[l.fid||(l.alts||[])[0]]; return f?String(f.n).split(/\s—\s/)[0]:'' },
      sorted:function(){ var a=lc&&lc.add.filter(function(a){ return a.line&&a.line.sort&&a.item.fid===a.line.fid }).pop(); return a?a.line.sort:null },
      kcal:function(list){ return sumOf(list).k||0 },per100:function(x){ var f=FOODS[x.fid]; return f&&f.k!=null?f.k:null }
    };
      /* сорта: названный вдогонку, вопрос о них; остальное — как обычно */
      var said=m.unsorted||m.text, k=LIVE.late(said,A)||LIVE.sortAsk(said,A);
      if(k&&k.text&&!k.late){ out=LIVE.turn(k.text,A)||{text:k.text}; out.tail=k.tail } else out=k||LIVE.turn(m.text,A);
      if(out&&out.html!=null) out.q=shown; return out }catch(e){ return null } });
  }
  /* Вопрос без знака, как его слышит диктовка: вопросительное слово в середине или в конце — «в спальне жарко как спать», «вес стоит почему», «чай на голодании можно» */
  var ASKS=/\s(?:сколько|почему|зачем|отчего|как(?:ой|ая|ое|ие|ую|ом|их)|(?:как|чем|где|куда)\s\S+(?:ть|ти|чь)(?:ся|сь)?|чем\s(?:ее|его|их|это)\s\S+(?:ть|ти|чь)|можно|ли|есть смысл|полез(?:ен|на|но|ны|нее)|вред(?:ен|на|но|ны)|до или после|(?:утром или вечером|вечером или утром)|что\s(?:(?:мне|тогда|теперь)\s)?(?:делать|дать|давать|лучше|помога\S+)|с чего|(?:что|чего) нельзя|что\s(?:\S+\s){0,2}вместо|(?:прерыва|лома|помеша)(?:ет|ют)|(?:что это|что теперь|хватит|хватает|достаточно|обязательно|это (?:много|мало|поздно|рано|плохо|норма|опасно|вредно))(?=\s$))\s/;
  /* «выпил кофе вечером, сколько там кофеина» — рассказ о еде с вопросом вдогонку: остаётся разбору */
  var TELLS=/\s(?:(?:съ|по|до|на)?ел(?:а|и|ся|ась|ись)?|(?:вы|по|до|за)?пил(?:а|и)?|(?:пере|за)кусил(?:а|и)?|(?:по)?(?:завтракал|обедал|ужинал)(?:а|и)?|запиши|записать|добавь|внеси|занеси|отметь)\s|\sне (?:знаю|помню|считал\S*|взвесил\S*) сколько\s|\sсколько (?:не жалко|обычно|всегда|было|осталось)\s/;
  function asksIn(t){ var o=' '+nrm(t).replace(/[^а-яёa-z0-9-]+/g,' ').trim()+' '; return ASKS.test(o)&&!TELLS.test(o) }
  /* «ребёнок ничего не ест, что делать» — вопрос о ребёнке, а не чужая еда: ответ «к врачу», как на «сколько воды пить ребёнку» (24.12.2026).
     «Можно дочке банан» сюда не относится: там остаётся «не съедено тобой» */
  var CHILD=/\s(?:реб[её]н\S*|дет(?:и|ей|ям)|малыш\S*|сын(?:а|у|ок|ишка)?|доч(?:ь|ка|ке|ку|ки|ери)|внук(?:а|у)?|внуч\S*)\s/,
      CHILD_ASK=/\s(?:что (?:мне |нам )?делать|как (?:мне |нам )?(?:быть|помочь|приучить|накормить|заставить)|нормально|почему)\s/;
  function kidAsk(t){ t=' '+nrm(t||'').replace(/[^а-яёa-z0-9-]+/g,' ').trim()+' '; return CHILD.test(t)&&CHILD_ASK.test(t)&&!TELLS.test(t) }
  /* Meal собрался ответить «не знаю», «в базе нет», «помогаю только с едой» или «записей нет», а карточка на этот вопрос в базе есть — показываем её. «В спальне жарко, как спать?»
     разбор принимал за готовку, «за сколько до сна последний кофе» — за продукт. Ищем по словам, как сказано. С Haiku карточку выбирает она (23.12.2026) */
  var HABIT=/\s(?:ем|едим|кушаю|кушаем|пью|пь[её]м)\s/,   // «ем ночью от стресса, что делать» — о привычке, а не о съеденном сейчас
      REMARKED=/В дневник ничего не записал\.\s+Съешь — скажи/,   // ответ на замечание «вчера был перебор»; на вопрос — не ответ
      GAVE_UP=/Этого я пока не знаю|это не съедено тобой|По описанию не узнаю, что это за ягода|Не знаю, что такое «|Пока так не умею|Пока не знаю|В базе нет: «|Не понял, какой продукт|Я помогаю только с едой|Это не про еду|Запоминать, чего ты не ешь, пока не умею|Замеров пока нет|пока ничего не записано|в дневнике не нашёл/,
      OF_MINE=/\s(?:я|мы|мне|меня|мной|мо[йяеи]\S*|нас|нам|бы(?:л|ла|ло|ли)|(?!(?:зал|стол|стул|футбол|волейбол|баскетбол)\S*\s)\S+[аеиояуы]л(?:а|и|ся|ась|ись)?)\s/;   // «сколько раз я бегал», «когда была тренировка» — о своих записях
  /* «я ем на ночь, как перестать», «пью мало воды, как приучить себя» — вопрос о привычке: в нём частота, желание отвыкнуть или не названа еда.
     «Ем яблоко, сколько в нём клетчатки» и «ем 200 г гречки, сколько белка» — запись (24.12.2026) */
  var OFTEN=/\s(?:много|мало|часто|редко|постоянно|всегда|обычно|ежедневно|кажд\S+|раз в день|на ночь|ночью|по (?:ночам|вечерам|утрам|выходным|пятницам)|на выходных|поздно|быстро|сколько можно)\s/,
      QUIT=/\s(?:перестать|остановиться|отвыкнуть|отучить(?:ся)?|приучить|привыкнуть|бросить|отказаться|сократить|уменьшить|удержаться|меньше|реже)\s/;
  function habitAsk(t){ var o=' '+nrm(t).replace(/[^а-яёa-z0-9-]+/g,' ').trim()+' ';
    return HABIT.test(o)&&!TELLS.test(o)&&!/\d/.test(o)&&(ASKS.test(o)||/\s(?:как|чем) \S+ \S+(?:ть|ти|чь)(?:ся|сь)?\s|\sэто (?:нормально|хорошо|правильно|полезно)\s$/.test(o))
      &&(OFTEN.test(o)||QUIT.test(o)||!namesFood(o.replace(/ ([а-я]{3})у(?= )/g,' $1а'))) }   // «кашу» — это «каша»
  function remarked(h){ return REMARKED.test(String(h).replace(/<[^>]*>/g,' ')) }
  function gaveUp(h){ return GAVE_UP.test(String(h).replace(/<[^>]*>/g,' '))||remarked(h) }
  /* вопрос не о своих записях, и карточка на него в базе есть */
  function inBase(t){
    var K=window.HappyKnow, B=window.HappyKnowledge;
    if(!K||!B||!B.find||K.personal(t)&&OF_MINE.test(' '+nrm(t).replace(/[^а-яёa-z0-9-]+/g,' ')+' ')) return false;
    return (/\?\s*$/.test(t)||K.isQuestion(t)||asksIn(t)||!!B.advice&&B.advice(t))&&!!B.find(t);   // «съел незнакомые ягоды, что делать» — не рассказ о съеденном
  }
  /* вопрос о болезни, лекарстве, беременности или кормлении, справки на него нет: «при тахикардии можно ли энергетики» — «это к врачу», а не «В базе нет: «энергетики»» */
  var OWN_DATA=/\s(?:сколько раз|(?:сколько|когда|где|во сколько|что) (?:я|мы)|как(?:ой|ая|ие) (?:был[аи]? )?(?:у меня|мо[йяи]) (?:был[аи]? )?(?:вес|рост|тали\S*|замер\S*|цел\S*|норм\S*)|запис\S*|дневник\S*|журнал\S*|за (?:неделю|месяц|вчера|сегодня))\s/,
      DIET_FOR=/^(?:диета|питание|рацион|меню|продукты|список продуктов|еда)\s+(?:\S+\s+){0,2}(?:при|после|для|с|во время)\s/;   // «диета при подагре» — вопрос и без вопросительного слова
  function doctorAsk(t){
    var K=window.HappyKnow, B=window.HappyKnowledge;
    return !!(K&&B&&B.health&&B.health(t))&&!OWN_DATA.test(' '+nrm(t).replace(/[^а-яёa-z0-9-]+/g,' ')+' ')&&(/\?\s*$/.test(t)||K.isQuestion(t)||asksIn(t)||DIET_FOR.test(nrm(t).trim()));
  }
  function knowHeard(m){
    var t=typeof m.text==='string'?m.text.trim():'';
    return t&&!m.inbox&&!m.dry&&!m.haiku&&m.kind!=='photo'&&(inBase(t)||doctorAsk(t))?t:'';
  }
  /* «алергия» с одной «л» оставалась незамеченной: на «алергия на орехи, что поесть» шли блюда из орехов */
  function spelled(m){ return typeof m.text==='string'&&/алерг|аллегри/i.test(m.text)?Object.assign({},m,{text:m.text.replace(/(^|[^а-яё])ал(?:ерги|л?егри)/gi,'$1аллерги')}):m }
  function reply(chat,m){
    m=spelled(m);
    if(LIVE&&LIVE.inOrder&&typeof m.text==='string'&&m.kind!=='photo'){ var io=LIVE.inOrder(m.text); if(io!==m.text) m=Object.assign({},m,{text:io}) }
    var t=typeof m.text==='string'&&!m.inbox&&!m.dry&&m.kind!=='photo'?m.text.trim():'';
    var B=window.HappyKnowledge, run=function(){ return painLine(chat,m,t) };
    EATEN=false;   // осталось от прошлой фразы: после «съел банан» вопрос об аллергии вместо «к врачу» получал «Пока не знаю» (25.12.2026)
    SAID=t; WHOLE=t&&doctorAsk(t)?t:'';
    try{ return t&&B&&B.hear?B.hear(t,run):run() } finally { WHOLE=SAID='' }   // беду решает вся фраза, а не кусок: «завтра меня не будет на работе»
  }
  /* Беды в словах нет, правила фразу не поняли, а в ней боль, кровь или температура: под ответом ещё строка, куда звонить
     (Астамур, «Да, как в документе», 24.12.2026). Отвечает Haiku (m.haiku) — строку ставит amurio.js. */
  var LOST=/^\s*(?:Это не про еду|В базе нет: «|Не записал — это не съедено тобой|Ничего не записал|Этого я пока не знаю|Пока не знаю|Пока так не умею|Не нашёл|Не понял|Я помогаю только с едой)/;
  function lost(text){ return LOST.test(text)||text.trim().indexOf(HappyKnow.SAY[HappyKnow.lang()].none)===0 }   // «I don’t know this yet» — на языке экрана
  function painLine(chat,m,t){
    var K=window.HappyKnow, line=t&&!m.haiku&&K&&K.pain?K.pain(t):'';
    if(!line) return heardReply(chat,m);
    boot(); var S=state(chat), made=function(){ return (S.commits||[]).length+'/'+(S.acts||[]).length }, was=made(), h=heardReply(chat,m);
    return typeof h==='string'&&lost(h.replace(/<[^>]*>/g,' '))&&made()===was&&!S.ask&&!S.pend.length?h+p(esc(line)):h;   // еда записана или бот о ней спросил — фразу он понял
  }
  /* «Плохой аппетит из-за жары, что делать», «каждый день пропускаю обед, чем это грозит» — просят совета, а не продукт. Справки нет — так и сказать,
     в «недостающее» такая фраза не идёт. «Нет в базе гуараны, что делать» — о самой базе, прежним путём. На «обычно не ужинаю, это вредно»
     бот отвечал «съешь — скажи», как на замечание: вопросу — «пока не знаю» */
  var ADVISE=/^\s(?:(?:а|и|ну)\s)*(?:что (?:(?:мне|нам|теперь|тогда|с этим|лучше)\s)*делать|как (?:(?:мне|нам|теперь|тогда|с этим)\s)*(?:быть|справиться|перестать))\s|\s(?:что (?:(?:мне|нам|теперь|тогда|с этим|лучше)\s)*делать|как (?:(?:мне|нам|теперь|тогда|с этим)\s)*(?:быть|справиться|перестать)|почему|отчего|чем (?:это )?(?:грозит|опасно|вредно|чревато))\s$/,
      OF_BASE=/\s(?:нет в (?:базе|списке|каталоге)|не (?:наш\S+|найти|нашел)|нет такого|продукт\S*|приложени\S*|кнопк\S*|запис\S*)\s/;
  function pleaAsk(m){
    var t=typeof m.text==='string'?m.text.trim():'', o=' '+nrm(t).replace(/[^а-яёa-z0-9-]+/g,' ').trim()+' ';
    if(!t||m.inbox||m.dry||m.haiku||m.kind==='photo') return '';
    return ADVISE.test(o)&&!OF_BASE.test(o)?'advise':asksIn(t)?'ask':'';
  }
  /* «Не поел, сахар низкий, можно ли в зал», «гипогликемия, что съесть»: Meal считал, давно ли была еда, и подбирал ужин. О низком сахаре — раньше остального */
  function lowSugar(m){
    var B=window.HappyKnowledge, t=typeof m.text==='string'?m.text.trim():'';
    return !!t&&!m.inbox&&!m.dry&&m.kind!=='photo'&&!!B&&!!B.find&&((B.find(t)||{}).id==='low-sugar-med'||B.direct(t)==='low-sugar-med');
  }
  function heardReply(chat,m){
    var t=knowHeard(m), low=lowSugar(m), plea=!t&&!low&&pleaAsk(m); if(!t&&!low&&!plea) return replyAll(chat,m);
    boot();
    var S=state(chat), had=(S.commits||[]).length, steps=S.steps, open=!!S.ask||S.pend.length>0, miss=bagShot('botMiss'), h=replyAll(chat,m);
    var unmiss=function(){ bagBack('botMiss',miss); botSave(); S.wordMiss=null; S.final=m.id };   // вопрос с ответом — не «недостающее»
    if(plea){
      if(typeof h!=='string'||!(remarked(h)||plea==='advise'&&h.indexOf('В базе нет: «')>=0)||(S.commits||[]).length!==had||S.ask||S.pend.length||S.steps) return h;
      unmiss(); return knowGap(chat,m.text.trim(),m,true)||p(esc(HappyKnow.SAY[HappyKnow.lang()].none));   // вопрос — в журнал вопросов без ответа
    }
    if(low&&!open&&(S.commits||[]).length===had){ S.pend=[]; S.ask=S.steps=null; unmiss(); return knowCard('low-sugar-med') }
    if(WHOLE&&S.steps&&!steps){ S.steps=null; S.final=m.id; return knowCase(t)||toDoctor() }   // «кормлю грудью, сколько калорий нужно в день» — не мастер целей
    if(WHOLE&&S.pend.length&&!open&&(S.commits||[]).length===had&&asksIn(t)&&!/\d/.test(t)){ S.pend=[]; S.ask=null; S.final=m.id; return knowCase(t)||toDoctor() }   // «у меня гипертония как распознать инсульт» без запятой — вопрос, а не продукт из списка
    if(typeof h!=='string'||!gaveUp(h)||EATEN&&!HABIT.test(' '+nrm(t)+' ')||(S.commits||[]).length!==had||S.ask||S.pend.length||S.offer||S.steps) return h;
    var card=inBase(t)?knowHTML(HappyKnow.answer(t,'meal')):'';
    if(!card&&doctorAsk(t)&&!/Замеров пока нет|пока ничего не записано|в дневнике не нашёл/.test(h)) card=knowCase(t)||toDoctor();
    if(!card) return h;
    unmiss(); return card;
  }
  /* Съеденное и вопрос в одной фразе: «съел 200 г творога, этого хватит белка?», «выпил кофе, как теперь уснуть», «съел банан, сколько в нём сахара».
     Терялась запись или вопрос, а «как уснуть» предлагалось записать продуктом (карта ситуаций, 228; 24.12.2026, в Day так же). Где кончается
     сделанное, находит HappyKnow.beside. Чужое, план, болезнь, боль и «сколько я выпил за неделю» идут прежним путём. В чате с Haiku то же самое: понятную еду
     пишут правила, непонятную — Haiku, а правила отвечают на вопрос рядом с ней (serviceOnly, 28.12.2026) */
  var OF_IT=/^(?:(?:а|и|ну) )*(?:это )?(?:сколько|много ли|есть ли) (?:(?:это|там|тут|всего|в (?:нем|ней|них|этом)) )*((?:витамина )?\S+)(?: (?:в (?:нем|ней|них|этом)|там|тут|это|всего|вышло|получилось|примерно))*$/,
      ENOUGH=/(?:^| )(?:хватит|достаточно)(?: ли)?(?: (?:мне|этого))* (\S+)$/, OF_DAY=/ (?:остал\S*|сегодня|за день|до нормы|до цели) /, OF_NORM=/ (?:можно|нужно|надо|норма|лучше) /,
      NO_DATA=/в базе нет данных для этого продукта/, EATS=/ (?:ем|едим|кушаю|кушаем|пью|пьем|(?:съеда|выпива|завтрака|обеда|ужина|перекусыва)(?:ю|ем)) /,
      ATE_BARE=/(?:^| )(?:(?:по)?ела?|перекусила?|(?:по)?(?:завтрак|обед|ужин)ала?)(?: (?:сегодня|вчера|утром|днем|вечером|мало|много|немного|плохо|плотно|рано|поздно|давно|недавно|(?:час|полчаса) назад|в \S+))*$/;
  function plainWords(t){ return nrm(t).replace(/[^а-яёa-z0-9-]+/g,' ').trim() }
  /* «мне нельзя орехи», «я веган», «сыну год» рядом с едой и вопросом — условие к вопросу, как болезнь: не еда и не то, что записано */
  function limits(part){ var no=bansOf(part); return !!smallChild(part)||no.nots.length>0||!!no.unknown }
  function bansOf(part){
    var A=SP&&SP.advice?SP.advice():null, W=A&&A.without, t=nrm(part).trim();
    return W&&W.avoid_keep&&actRx(W.avoid_keep).test(t)?withoutOf(A,t,t):{nots:[],unknown:''};
  }
  /* «Съел банан, у меня аллергия на рыбу», «…, мне нельзя орехи» — запрет без вопроса. Он писался продуктом или шёл в «недостающее», а на «что поесть»
     следующей фразой выходил лосось. told — так и сказано: еда записывается, запрет действует на подборки до конца дня (25.12.2026) */
  var BAN=/(?:^|\s)(?:аллерг\S*|непереносимост\S*|нельзя|запретил[аи]?|веган\S*|вегетариан\S*)(?=[\s,.]|$)/;
  function banAsk(m){
    var K=window.HappyKnow, x=!WHOLE&&K.terms&&K.terms(m.heard||m.text,limits);
    return x&&x.did&&BAN.test(nrm(x.about))&&!actRx(window.HappyMealSpeechData.intake_story.guard).test(nrm(x.did))?{did:x.did,ask:'',about:x.about,sick:window.HappyKnowledge.health(x.did),told:true}:null;
  }
  /* «Съел банан, у меня диабет, забыл выпить таблетку» — рассказ без вопроса: банан записать, о таблетке «к врачу». Банан терялся молча (28.12.2026) */
  function sickPill(m){
    var K=window.HappyKnow, raw=m.heard||m.text, x=K.terms&&K.missed&&!K.isQuestion(raw)&&K.terms(raw,limits), y=x&&x.did&&K.missed(x.did+', что делать');
    return y&&y.missed&&y.rest.length?{did:y.rest.join(', '),ask:'',about:x.about+', '+y.missed,sick:false,told:true}:null;
  }
  /* «кофе без молока, у меня непереносимость лактозы» — сказано без «выпил»: еда понятна целиком, и запрет не о ней самой («орехи, у меня на них аллергия») */
  function banPlain(x){
    if(!x.told||/(?:^|\s)(?:на|от)\s+(?:нее|него|них|это|эту|этот|эти)(?=[\s,.]|$)/.test(nrm(x.about))) return false;
    var r=probe({kind:'text',text:x.did}); return !r.nameless&&!!r.clean&&r.n>0&&!r.miss;
  }
  function ateAsk(m){
    var K=window.HappyKnow, B=window.HappyKnowledge, C=window.HappyMealSpeechData, x=K&&K.beside&&(K.beside(m.heard||m.text,limits)||banAsk(m)||sickPill(m)), it=x&&OF_IT.exec(plainWords(x.bare||x.ask));   // «это вредно» из разбора еды уже убрано, вопрос — в том, как сказано
    /* «Съел банан, у меня диабет, пропустил таблетку, что делать» — о таблетке, а не о банане: выходила справка о фруктах, а запись терялась. Ответ — как без
       еды, «к врачу», и в запись таблетка не идёт. В Day и Sport так и есть (28.12.2026) */
    var missed=function(t){ return K.missed&&K.missed(t+', '+x.bare) }, pill=x&&x.about&&x.bare&&missed(x.did);
    if(pill&&pill.missed) x=Object.assign({},x,{did:pill.rest.join(', ')||x.did,ask:x.about+', '+pill.missed+', '+x.bare,bare:pill.missed+', '+x.bare,pill:true});
    else if(x&&x.about&&x.bare&&x.about.split(',').some(missed)) x=Object.assign({},x,{pill:true});   // «у меня диабет, пропустил инсулин»: пропуск уже рядом с болезнью
    if(!x||WHOLE&&!x.about&&!x.sick&&(!it||!substanceOf(it[1])||B.health(x.did))) return null;   // «каждый день ем сало, сколько в нём холестерина» — вопрос о составе, а не о болезни
    var did=nrm(x.did).replace(/(\d):(?=\d)/g,'$1 ').trim();
    var eats=EATS.test(' '+did+' '), now=/\d/.test(did)&&(eats||/ на (?:завтрак|обед|ужин|перекус) /.test(' '+did+' '))&&!actRx(C.intake_story.guard).test(did);   // «ужинаю рыбой 150 г» — ест сейчас: сказано сколько
    if(!(x.habit?eats:now)&&!actRx(C.intake_story.ate).test(did)&&!(SP&&SP.eaten&&SP.eaten(x.did))&&!banPlain(x)||actRx(C.two_requests.unsafe_food).test(did)||actRx(C.intake_story.foreign).test(did)||!x.habit&&/ и т(?:о|от|у|е) же(?: |$)/.test(did)) return null;   // «ем одно и то же» — не о продукте
    if(TELLS.test(' '+plainWords(x.bare||x.ask)+' ')||!x.about&&!x.sick&&K.medical&&K.medical(m.text)||B&&B.hurts&&B.hurts(m.text)) return null;   // с условием — «к врачу» и запись: «съел банан, у меня диабет, что поесть»
    return x;
  }
  /* Для amurio.js: что съедено (did), есть ли рядом вопрос (ask) и понимают ли правила эту еду целиком (clear). Еда не названа («поел», «съел жирное») — null.
     В чате с Haiku вопрос уходил правилам без разбора еды или в базу, а запись терялась молча: «съел банан, у меня аллергия на рыбу, что поесть» (28.12.2026) */
  /* «Как хранить лекарства? Съел два яйца», «выпил кофе 200 мл, можно ли бросить таблетки ребёнку»: вопрос о лекарстве и еда рядом. Правила без Haiku делают
     и то и другое, а с Haiku вся фраза уходила в вопрос и еда терялась (28.12.2026) */
  function askedPill(m){
    var K=window.HappyKnow, raw=m.heard||m.text, k=K&&K.medicine?K.medicine(raw,'meal','',true):null, b=!k&&K&&K.beside?K.beside(raw,limits):null;
    var did=k?pillRest(raw,k).join(', '):b&&!b.habit&&K.drug&&K.drug(nrm(b.ask))?b.did:'';
    return did&&actRx(window.HappyMealSpeechData.intake_story.ate).test(nrm(did))?{did:did,ask:true}:null;
  }
  /* фраза только о лекарстве — справка правил: голосом её тоже отвечают они, а не разбор еды */
  function pillSaid(m){ var K=window.HappyKnow, k=K&&K.medicine?K.medicine(m.heard||m.text,'meal','',true):null; return !!k||!!(K&&K.drug&&K.drug(nrm(m.text))&&knowSaid(m)) }
  function ateBeside(m){
    boot(); m=asked(spelled(m));
    var whole=WHOLE, x, r;
    if(typeof m.text!=='string'||!m.text.trim()) return null;
    WHOLE=doctorAsk(m.text.trim())?m.text.trim():'';
    try{ x=ateAsk(m) } finally { WHOLE=whole }
    if(!x&&!inDanger(m)) x=askedPill(m);
    if(!x||x.habit||inDanger(m)||knowSaid(m)) return null;
    r=probe({kind:'text',text:x.did});
    /* «съел рыбу, пропустил таблетку, что делать»: Haiku записывает рыбу, а таблетка — к справке (29.12.2026) */
    return r.nameless||!r.n&&r.clean&&!r.miss?null:{did:(!x.about&&!x.sick&&askedPill(m)||x).did,ask:!!x.ask,clear:!!r.clean&&r.n>0&&!r.miss};
  }
  /* вопрос о самом съеденном: «это опасно», «можно его», «можно ещё» */
  var OF_ATE=/ (?:него|нее|них|нем|ней|его|ее|их|это|этого|этом|там|тут|столько|так(?:ое|ую|ой|ие)) | (?:можно|стоит|нужно|надо) (?:ли )?(?:мне )?еще(?: (?:раз|один|одну|одно|немного|чуть\S*|чашк\S*|кус\S*|порци\S*|стакан\S*))? $/;
  /* просьба подобрать: «что поесть», «чем поужинать», «что на обед», «посоветуй» */
  var WHAT_EAT=/ (?:что|чем|чего) (?:\S+ ){0,3}(?:(?:по|съ)?есть|покушать|перекусить|приготовить|позавтракать|пообедать|поужинать) | на (?:завтрак|обед|ужин|перекус|полдник|десерт) |^ (?:посоветуй|предложи|подбери|подскажи|порекомендуй|придумай) /;
  /* рядом с записью «В дневник ничего не записал» с ней спорит. Подборку без этой строки помним такой же, иначе «ещё» и «а без яиц» её не узнают */
  function unkept(h){
    var none=new RegExp(actRx(window.HappyMealSpeechData.two_requests.nothing_saved).source,'g');
    return h.replace(none,function(s){ return s.charAt(0)===','?'.':'' }).replace(/<p[^>]*>\s*<\/p>/g,'');
  }
  function besideSaved(S,h){
    if(S.adv&&S.adv.html&&h.indexOf(S.adv.html)>=0) S.adv.html=unkept(S.adv.html);
    return unkept(h);
  }
  function ateReply(chat,m,x){
    var K=window.HappyKnow, raw=m.heard||m.text, q=x.bare?Object.assign({},x,{ask:x.bare}):x, S=state(chat), had=(S.commits||[]).length, ask=plainWords(q.ask), did=liveText(Object.assign({},m,{text:x.did,heard:null,sorts:null,weighLater:false}),S), trial=probe({kind:'text',text:x.did}), food=trial.n||!trial.clean||m.serviceOnly&&trial.miss, h, h2, k;
    var pick=function(t){ return K.answer(t,'meal') }, ill=!!x.about&&window.HappyKnowledge.health(x.about);
    function say(t){ return replyPart(chat,Object.assign({},m,{text:t,heard:null,part:true})) }
    /* запись — без условия: «к врачу» относится к вопросу, а не к съеденному */
    function eat(){ if(m.serviceOnly) return ''; var whole=WHOLE; if(x.about||x.sick) WHOLE=''; try{ return replyPart(chat,Object.assign({},did,{part:true})) } finally { WHOLE=whole } }
    /* ответ правил на один вопрос; не знают — ни вопроса, ни «недостающего» после себя не оставляет */
    function known(h,miss){
      if(h&&!gaveUp(h)&&!S.pend.length&&!S.ask&&!S.offer&&!S.steps) return h;
      S.pend=[]; S.ask=S.offer=S.steps=null;
      bagBack('botMiss',miss);
      return '';
    }
    function tell(q){ var miss=bagShot('botMiss'), t=probe({kind:'text',text:q}); return known(t.n||!t.clean?'':say(q),miss) }
    /* вопрос с условием — как отдельной фразой: «у меня аллергия на рыбу, что поесть» */
    function alone(){
      var miss=bagShot('botMiss'), whole=WHOLE;
      if(/\d/.test(ask)&&probe({kind:'text',text:ask}).n) return '';   // «можно ли творог 200 г» разбор записал бы
      WHOLE=doctorAsk(x.ask)?x.ask:'';
      try{ return known(heardReply(chat,Object.assign({},m,{text:x.ask,heard:null,sorts:null,weighLater:false,part:true})),miss) } finally { WHOLE=whole }
    }
    function ate(){ return (S.commits||[]).slice(had).reduce(function(l,c){ return c.undone?l:l.concat(c.add.map(function(a){ return a.item })) },[]).filter(function(i){ return !i.of }) }
    if(x.told){
      var miss=bagShot('botMiss'); avoidNote(S,x.about,true); h=say(x.about);
      return (/Запоминать, чего ты не ешь/.test(h)?h.replace(/\s*Ничего не записал\./,''):known(h,miss))+eat();
    }
    var it=OF_IT.exec(ask), key=it&&substanceOf(it[1]), enough=ENOUGH.exec(ask), today=OF_DAY.test(' '+ask+' ')&&!OF_NORM.test(' '+ask+' ');
    if(x.about||enough&&!substanceOf(enough[1])) enough=null;   // «кормлю грудью, хватит ли белка» — цифра дня тут не ответ
    if(!x.habit&&(key||food&&(enough||today))){
      if(m.serviceOnly) return null;   // ответ — в самой записи, а её ещё нет
      h=eat();
      if(!ate().length||S.pend.length||S.ask) return h+(key&&['kcal','prot','fat','carb'].indexOf(key)>=0?'':pairUnknown(q.ask));   // калории и БЖУ покажет сама запись, когда вариант выбран
      if(!key) h2=say(enough?'сколько '+enough[1]+' сегодня':q.ask);
      else{
        var sum={}; ate().forEach(function(i){ sum[i.fid]=(sum[i.fid]||0)+i.g });   // «два яйца» — две записи, а ответ один
        h2=Object.keys(sum).map(function(f){ return productInfo('',key,f,sum[f])||'' }).join('');
        if(NO_DATA.test(h2)) h2=ill?knowCase(raw)||h2:(k=K.besideFind(raw,q,pick))?knowHTML(K.noted(k)):h2;   // «выпил кофе, сколько в нём кофеина»: у продукта числа нет, в базе знаний есть
      }
      return h+(h2?besideSaved(S,h2):pairUnknown(q.ask));
    }
    /* «обычно ем гречку 200 г, сколько в ней белка» — состав названного, без записи; «каждое утро ем творог, хватит ли белка» — сколько его в дневнике */
    if(x.habit&&food&&(key||enough)){
      h=tell(key?'сколько '+it[1]+' в'+(' '+nrm(x.did)+' ').replace(EATS,' ').replace(/ (?:я|мы|по|на (?:завтрак|обед|ужин|перекус))(?= )/g,'').trimEnd()+'?':'достаточно ли '+enough[1]+'?');
      if(h&&!NO_DATA.test(h)) return h;
    }
    /* «Съел банан, у меня аллергия на рыбу, что поесть», «…, я беременна, можно ли творог»: ответ — как на вопрос вместе с условием, запись — без него.
       Раньше условие шло в «недостающее», а в подборке первым стоял лосось (25.12.2026) */
    if(x.about){
      if(!food&&!x.habit&&(trial.nameless||!trial.miss)) return null;   // «съел шаурму, у меня диабет, можно ли ещё»: шаурмы в базе нет — скажет сама запись (28.12.2026)
      avoidNote(S,x.about,true);
      /* Справка обо всём названном — «выпил вина, пью антидепрессанты», «выпил молока, можно ли антибиотик» — раньше ответа на один вопрос с условием:
         в нём про вино уже ни слова. Просьба подобрать и вопрос о замене — не о съеденном: они спрашиваются сами. Общее «к врачу» — последним */
      var swap=/(?:^| )(?:замен|подмен|вместо)/.test(ask), common, own;
      k=ill&&!x.pill?K.besideFind(raw,q,pick):null; common=k&&k.topic==='kb:ill-doctor-med';
      own=k&&!common&&(!swap||/замен/i.test(k.lines.join(' ')));
      h=ill&&OF_ATE.test(' '+ask+' ')||own&&!swap&&!WHAT_EAT.test(' '+ask+' ')?'':alone();
      if(own&&(!h||swap&&h===toDoctor())) h=knowHTML(x.habit?k:K.noted(k));
      if(!h&&(ill||smallChild(x.about))) h=knowCase(raw)||(common?knowHTML(x.habit?k:K.noted(k)):toDoctor());
      if(h){ S.final=m.id; return x.habit?h:besideSaved(S,h)+eat() }
    }
    k=/^(?:почему|отчего) /.test(ask)&&pick(ask+' после еды')||K.besideFind(raw,q,pick);
    if(k) S.final=m.id;
    if(!k&&x.sick&&food){ h=toDoctor(); return x.habit?h:h+eat() }   // «выпил кофе и тироксин, это нормально»: лекарство в самом съеденном, справки о них нет
    if(!food&&!x.habit) return k?knowHTML(k):ATE_BARE.test(nrm(x.did).trim())&&tell(q.ask)||null;   // «ел мало, что съесть на ужин» — записывать нечего
    if(!k&&m.heard&&!K.beside(m.text,limits)&&!/\?\s*$/.test(m.heard)) return null;   // «съел яблоко, это полезно» — может быть и замечание: без справки молчим
    h=k?knowHTML(x.habit?k:K.noted(k)):tell(food?(K.besideAsk(q)||ask)+'?':m.text);   // «часто ем в кафе, как выбирать» — еда не названа: спрашиваем всей фразой
    if(!h&&m.serviceOnly) return null;
    if(!h&&m.askHaiku){ S.askHaiku=m.id; return eat() }   // запись сделана, на вопрос ответит Haiku (amurio.js)
    if(!h){ var gap=x.habit?plainWords(raw):K.besideAsk(q)||ask; missLog('вопросы без ответа (не продукты)',gap,gap); h=p('Пока не знаю, что ответить: такого совета в справочнике ещё нет. Вопрос записал, чтобы добавить.') }   // одно «как выбирать» в журнале ни о чём не скажет
    return x.habit?h:besideSaved(S,h)+eat();   // «на завтрак ем яйца, можно их каждый день», «ем по два яйца в день, это нормально» — привычка: ответ без записи
  }
  /* бот ждёт ответа («какая каша?»), а сказано «выпил кофе, как теперь уснуть»: новая еда и вопрос — как без открытого вопроса, а вопрос о каше остаётся.
     Раньше бот искал в базе продукт «как уснуть» (28.12.2026) */
  function askedBeside(chat,S,m){
    if(m.inbox||m.dry||m.kind==='photo'||typeof m.text!=='string'||!(S.ask||S.pend.length)||S.offer||S.steps) return null;
    var x=ateAsk(m), parts=x?null:splitRequests(m.text), did=x&&!x.habit?x.did:parts&&parts[0].kind==='food'&&parts[1].kind==='request'&&actRx(window.HappyMealSpeechData.intake_story.ate).test(nrm(parts[0].text))?parts[0].text:''; if(!did) return null;
    var r=probe({kind:'text',text:did}); if(!r.n||!r.clean||r.miss) return null;
    var ask=S.ask, pend=S.pend, h; S.ask=null; S.pend=[];
    try{ h=replyAll(chat,m) } finally { if(!S.ask&&!S.pend.length){ S.ask=ask; S.pend=pend } else { S.pend=pend.concat(S.pend); S.ask=ask||S.ask } }
    return h;
  }
  /* «выпил кофе в 18, это не помешает уснуть» — вопрос и без знака в конце: диктовка его часто не ставит (28.12.2026) */
  var ASKS_SLEEP=/(?:^|[\s,.])(?:это|он|она|оно)?\s*(?:мне )?не (?:помешает|повредит|испортит|навредит) (?:мне )?(?:уснуть|заснуть|спать|сну|сон)\s*[.!]?\s*$/i;
  function asked(m){ return typeof m.text==='string'&&!m.inbox&&!m.dry&&m.kind!=='photo'&&ASKS_SLEEP.test(m.text)?Object.assign({},m,{text:m.text.replace(/[\s.!]*$/,'?')}):m }
  function replyAll(chat,m){
    boot(); if(SP) SP.pairs(true); m=asked(m);
    var S=state(chat);
    if(!m.dry) forgetGone(S);
    /* слова о беде — раньше всего остального, даже посреди вопроса о еде */
    var help=inDanger(m)?healthReply(chat,S,m):medReply(chat,S,m);
    if(help!=null) return help;
    var plain=liveText(m,S);
    if(plain!==m){
      /* слова о беде слушаем как сказано, до уборки оговорок */
      var risk=!m.inbox&&!m.dry?healthReply(chat,S,m):null;
      if(risk!=null) return risk;
      m=plain;
    }
    var side=askedBeside(chat,S,m); if(side) return side;
    if(m.inbox||m.dry||m.kind==='photo'||typeof m.text!=='string'||S.ask||S.pend.length||S.offer||S.steps)return replyPart(chat,m);
    var mix=liveMix(S,m);
    if(mix) return replyPart(chat,Object.assign({},m,{text:mix.fix,part:true}))+replyPart(chat,Object.assign({},m,{text:mix.rest,part:true}));
    var whole=knowSaid(m), beside=whole?null:ateAsk(m), both=beside&&ateReply(chat,m,beside);
    if(both) return both;
    var parts=whole&&!HappyKnowledge.direct(whole)?null:splitRequests(m.text);   // «сколько клетчатки в день и где её взять» есть в базе целиком — это один вопрос, а не два
    if(!parts)return replyPart(chat,m);
    var safety=healthReply(chat,S,m);
    if(safety!=null){S.final=m.id;return safety}   // S.final — ответ окончательный: Haiku его не перепроверяет (amurio.js, judged)
    var C=window.HappyMealSpeechData.two_requests, eligible=new Set(day(curDate).items.map(x=>x.id));
    var more=splitRequests(parts[1].text);
    if(more)parts[1]=more[0];
    var previous=lastAdd(S), firstQ=null, wrote=[];
    var diary=function(){ return Object.keys(DB.days||{}).map(function(d){ return d+(DB.days[d].items||[]).map(function(x){ return [x.id,x.fid,x.g,x.sec,x.t].join() }).join(';') }).join('|') };
    var answers=parts.map(function(part,i){ var was=diary(), h=pairPart(part,i); wrote[i]=was!==diary(); return h });
    /* Meal · две просьбы (сверка З25, 08.12.2026): одна половина изменила дневник — у другой не пишем «В дневник ничего не записал».
       С 23.12.2026 — и после замены и удаления: «убери банан и покажи день» */
    if(wrote.some(Boolean)){
      answers=answers.map(function(h,i){ return wrote[i]?h:besideSaved(S,h) });
    }
    if(more)answers.push(pairUnknown(more[1].text));
    return answers.join('');
    function pairPart(part,i){
      var raw=part.text, t=nrm(raw).trim();
      var msg=Object.assign({},m,{text:raw,part:true});
      if(part.kind==='excluded')return pairUnknown(raw);
      if(part.kind==='request'){
        if(actRx(C.manual_action).test(t)){
          var action=actRx(C.logout).test(t)?C.logout_word:t;
          var manual=canData().never.find(rule=>rule.help&&actRx(rule.said).test(action));
          if(manual)return p(esc(manual.answer))+canBtn(manual.help);
        }
        msg.pairRequest=raw;
        msg.text=t.replace(new RegExp(C.question_lead.replace('{question}',C.question)),'');
      }
      if(part.kind==='food')msg.text=t.replace(actRx(C.food_words),'$1 ');
      if(i){
        msg.beforePair=eligible;
        if(actRx(C.log_ref).test(t)){
          if(!firstQ||firstQ.kind!=='info'||firstQ.parts.length!==1)return pairUnknown(raw);
          msg.text=firstQ.parts[0];
        }
        var ref=actRx(C.info_ref).exec(t);
        if(ref){
          var ad=lastAdd(S), key=substanceOf(ref[1]||ref[2]);
          if(!ad||ad===previous||!key)return pairUnknown(raw);
          Object.assign(msg,{referenceFood:ad.item.fid,referenceGrams:ad.item.g,referenceKey:key});
        }
      }
      var h=replyPart(chat,msg);
      if(!i)firstQ=S.q;
      /* «банан 100 г и скажи абракадабру»: рядом с записью «Этого я пока не знаю. Ничего не записал.» спорит само с собой (23.12.2026) */
      else if(part.kind==='request'&&h.indexOf('Этого я пока не знаю')>=0)return pairUnknown(raw);
      return h;
    }
  }
  /* Примерка смотрит на копию дневника. Раньше «замени банан на грушу» и «перенеси банан на ужин» меняли запись уже в примерке, а потом
     настоящая команда меняла ещё одну: из двух бананов за день не оставалось ни одного, и кнопки «Отменить» у ответа не было (23.12.2026).
     День копируется, только когда к нему обратились */
  function daysCopy(live){
    var o={};
    Object.keys(live).forEach(function(d){
      function put(v){ Object.defineProperty(o,d,{value:v,writable:true,enumerable:true,configurable:true}); return v }
      Object.defineProperty(o,d,{enumerable:true,configurable:true,get:function(){ return put(structuredClone(live[d])) },set:put});
    });
    return o;
  }
  function probe(m){
    boot(); var r, live=DB.days, m2=Object.assign({},m,{dry:1}), miss0=JSON.stringify(botBag('botMiss')), comb0=JSON.stringify(botBag('botCombos'));
    PROBING=true;   // примерка фразы ничего не записывает в дневник
    if(SP) SP.on(true);
    try{ if(live) DB.days=daysCopy(live); r=atTime(m2,function(){
        var S0={pend:[],ask:null,commits:[],seq:0,last:null,phrases:{}}, m3=m2;
        /* замер из очереди (Meal 34.45): вопрос будет, только если нужна сторона; еда из той же фразы пробуется как обычно */
        if(m2.inbox&&m2.kind!=='photo'&&typeof m2.text==='string'){ var bs0=bodySplit(m2.text), sb0=bodyInbox(S0,m2,bs0?bs0.body:m2.text);
          if(sb0&&typeof sb0==='object') return sb0;
          if(sb0!=null){ if(!(bs0&&bs0.rest)) return ''; m3=Object.assign({},m2,{text:bs0.rest}) } }
        m3=liveText(m3); var asP=liveAside(m3);
        if(asP&&!asP.text) return {dry:1,clean:true,n:0};
        meatMode(m3,S0);
        var rp=handle({msgs:[]},S0,asP?Object.assign({},m3,{text:asP.text,wake:asP.wake,woke:asP.woke}):m3);
        if(asP&&rp&&rp.dry) rp.clean=false;   // еда вперемешку со сном и тренировкой — рассказ для модели, если она включена
        return rp }) }catch(e){ r={dry:1,clean:false,n:0} } finally { if(live) DB.days=live; if(SP) SP.on(false) }
    try{ var mb=botBag('botMiss'), cb=botBag('botCombos'); Object.keys(mb).forEach(function(k){ delete mb[k] }); Object.assign(mb,JSON.parse(miss0)); Object.keys(cb).forEach(function(k){ delete cb[k] }); Object.assign(cb,JSON.parse(comb0)) }catch(e){}
    PROBING=false;
    return r&&r.dry?r:{dry:1,clean:true,n:0};   // строка в ответ — служебная фраза или «не еда»: вопроса не будет
  }
  /* «баранина 250 г, это не баранина, а говядина» — поправка названия на ходу: названное раньше в той же фразе меняется, вес остаётся.
     «то была не баранина, а говядина» без баранины во фразе — замена последней такой записи за день, как «не капучино, а латте».
     Из диктовок шортката записи не меняются (Meal 33.15): тогда бот пишет остальное и говорит, что поправку надо сказать в диалоге */
  var SWRE=/[\s,.;]+(?:(?:и|а)\s+)?(?:нет\s*,?\s*)?(?:(?:это|то|там|у меня)\s+)?(?:(?:был[аио]?|ел[аи]?|съел[аи]?|пил[аи]?|выпил[аи]?)\s+)?не\s+(?!(?:ел|ела|ели|съе|пил|выпи|доел|дое|стал|хоч|буд|трог|брал|кушал|осил|вс[её]|так|то|тот|та|те|надо|нужно)(?:[а-я]*)?(?=[\s,.;!?]|$))([а-я]{3,}(?:\s+(?!а\s)[а-я]{3,})?)\s*(?:,?\s*а\s+(?:(?:что|это|то)\s+)?|,?\s*это\s+)(?:был[аио]?\s+)?((?:(?!(?:так|еще|жди|потом)(?=[\s,.;!?]|$))[а-я]{3,})(?:\s+(?!(?:так|еще|жди|потом|чай|кофе)(?=[\s,.;!?]|$))[а-я]{3,})?)(?=[\s,.;!?]|$)/;
  function stemOf(w){ return w.slice(0,Math.max(4,w.length-2)) }
  /* Отмена в той же фразе (экзамен 13.12.2026, «да» Астамура): «творог 150 и сметана ложка, нет, сметаны не было», «суп и хлеб, хлеб не ел»,
     «яблоко и груша, грушу убери», «омлет и тост, без тоста», «гречка с маслом без масла», «кофе с сахаром, нет, без сахара».
     Названное раньше в этой же фразе снимается вместе со своим весом и мерой, остальное пишется как обычно. Не было названо раньше — фраза не меняется */
  var RT_END=/(?:ами|ями|ого|его|ому|ему|ом|ем|ой|ей|ам|ям|ах|ях|ою|ую|ье|ья|ьи|ов|ев|а|я|у|ю|е|о|ы|и|й|ь)$/;
  function rtStem(w){ var s=w.replace(/^яиц/,'яйц').replace(RT_END,''); return s.length>=2?s:w }
  function rtSame(a,b){ var x=rtStem(a), y=rtStem(b); return x===y||Math.min(x.length,y.length)>=4&&(x.indexOf(y)===0||y.indexOf(x)===0) }
  var RT_QTY=/^(?:\d+(?:[.,]\d+)?|г|гр|грам+[а-я]*|кг|мл|л|шт|штук[а-я]*|пол|половин[а-я]*|одн[аоиу]|один|два|две|три|четыре|пять|десят[а-я]*|ложк[а-я]*|ложечк[а-я]*|стакан[а-я]*|чашк[а-я]*|кружк[а-я]*|кус[а-я]*|ломт[а-я]*|тарел[а-я]*|порци[а-я]*|пачк[а-я]*|банк[а-я]*|горст[а-я]*|миск[а-я]*|столов[а-я]*|чайн[а-я]*|больш[а-я]*|маленьк[а-я]*|[а-я]+(?:ый|ий|ая|яя|ое|ее|ые|ие|ую|юю|ого|его|ой))$/;
  var RT_SEP=/^(?:,|\.|;|и|а|плюс|потом|еще)$/;
  function retractFix(t){
    var s=' '+String(t).replace(/([,.;!])/g,' $1 ').replace(/\s+/g,' ').trim()+' ', s0=s;
    /* «гречка с маслом без масла» — «с X без X» значит «без X» */
    s=s.replace(/(^|\s)со?\s+([а-я]{3,})\s+(?:(?:ой|нет)\s+(?:,\s+)?)?без\s+([а-я]{3,})(?=\s)/g,function(m,a,x,y){ return rtSame(x,y)?a+'без '+y:m });
    var VERB='(?:не\\s+(?:было|был[аио]?|ел[аи]?|съел[аи]?|пил[аи]?|выпил[аи]?|клал[аи]?|положил[аи]?|добавлял[аи]?|брал[аи]?|надо|нужно|считай|пиши|записывай)|убери|убрать|вычеркни)';
    var LEAD='(?:(?:,|\\.|;|а|ой|нет|хотя|стоп|только|но)\\s+)+';
    var R1=new RegExp('\\s'+LEAD+'(?:нет\\s+)?([а-я]{3,})\\s+(?:там\\s+|тут\\s+)?(?:я\\s+)?'+VERB+'(?:\\s+(?:я|вообще|совсем))?(?=\\s(?:[,.;!?]|$)|\\s*$)'),
        R2=new RegExp('\\s'+LEAD+'(?:нет\\s+)?(?:(?:убери|вычеркни)\\s+|(без)\\s+)([а-я]{3,})(?=\\s(?:[,.;!?]|$)|\\s*$)');
    for(var guard=0;guard<4;guard++){
      var m=R1.exec(s), x, wo=false;
      if(m) x=m[1]; else { m=R2.exec(s); if(!m) break; x=m[2]; wo=!!m[1] }
      var B=s.slice(0,m.index).trim().split(' '), A=s.slice(m.index+m[0].length), j=-1;
      for(var i=B.length-1;i>=0;i--) if(/^[а-я]{3,}$/.test(B[i])&&rtSame(B[i],x)){ j=i; break }
      if(j<0) break;
      if(/(^|\s)(вместо|заменил[аи]?|замени)(\s|$)/.test(B.join(' '))) break;   // «рис вместо гречки, гречки не было» — это замена, её делает правило замены
      var a=j, b=j;
      if(j>0&&/^со?$/.test(B[j-1])){ a=j-1; while(b+1<B.length&&RT_QTY.test(B[b+1])&&!/^(?:,|и)$/.test(B[b+1])) b++;
        B.splice(a,b-a+1); if(wo) B.splice(a,0,'без',x) }
      else { while(a>0&&RT_QTY.test(B[a-1])&&!(/^\d/.test(B[a-1])&&a>1&&!RT_SEP.test(B[a-2])&&!RT_QTY.test(B[a-2]))) a--; while(b+1<B.length&&RT_QTY.test(B[b+1])) b++;
        if(a>0&&RT_SEP.test(B[a-1])) a--; else if(b+1<B.length&&RT_SEP.test(B[b+1])) b++;
        B.splice(a,b-a+1) }
      s=' '+B.join(' ')+' '+A;
    }
    if(s===s0) return null;
    s=s.replace(/\s+([,.;!?])/g,'$1').replace(/([,.;])(?:\s*[,.;])+/g,'$1').replace(/^[\s,.;]+|[\s,.;]+$/g,'').replace(/^(?:и|а)\s+/,'').replace(/\s+(?:и|а)$/,'').replace(/\s+/g,' ').trim();
    return s||null;
  }
  function withSwap(chat,S,m){
    if(!m||typeof m.text!=='string'||(m.kind&&m.kind!=='text')) return handle(chat,S,m);
    var t=nrm(m.text);
    var rtx=retractFix(t); if(rtx) return withSwap(chat,S,Object.assign({},m,{text:rtx}));
    /* «купил молоко, выпил кефир» — после покупки «выпил» значит то же, что «съел»: выпитое пишется (экзамен 13.12.2026) */
    if(BOUGHT.test(t)&&/(^|\s)(выпил[аи]?|попил[аи]?)(?=\s)/.test(t)) return withSwap(chat,S,Object.assign({},m,{text:t.replace(/(^|\s)(выпил|попил)([аи]?)(?=\s)/g,function(x,a,v,e){ return a+'съел'+e }).trim()}));
    /* «гречку 125 г и курицу 130 г, не курицу, забыл положить, а гречку всю съел» — курицы не было, гречка уже названа: курица убирается (Т1, 25.11.2026) */
    var nx=/[\s,.;]+не\s+([а-я]{3,})(?:\s*,?\s*(?:я\s+)?(?:забыл[аи]?|не\s+положил[аи]?|не\s+брал[аи]?)(?:\s+(?:положить|взять|добавить|купить|сварить|приготовить))?)?\s*,?\s+а\s+([а-я]{3,})(?=[\s,.;!?]|$)/.exec(t);
    if(nx){ var bx=t.slice(0,nx.index), sx=stemOf(nx[1]), sy=stemOf(nx[2]), rx0=new RegExp('(?:\\s+(?:и|а))?\\s+'+sx+'[а-я]*(?:\\s+[а-я]+)?(?:\\s+\\d+(?:[.,]\\d+)?\\s*(?:г|гр|грам+[а-я]*|мл|шт[а-я]*)?)?(?=[\\s,.;!?]|$)');
      if(sx!==sy&&new RegExp('(^|\\s)'+sy).test(bx)&&rx0.test(bx)){ var keep0=m.text; m.text=(bx.replace(rx0,' ')+' '+t.slice(nx.index+nx[0].length)).replace(/\s+/g,' ').trim(); try{ return handle(chat,S,m) } finally { m.text=keep0 } } }
    var mm=SWRE.exec(t);
    if(!mm) return handle(chat,S,m);
    var x=mm[1].trim(), y=mm[2].trim(), before=t.slice(0,mm.index), after=t.slice(mm.index+mm[0].length);
    var xs=x.split(' '), st=stemOf(xs[0]), re=new RegExp('(^|\\s)'+st+'[а-я]*'+(xs[1]?'\\s+'+stemOf(xs[1])+'[а-я]*':'')+'(?=[\\s,.;!?]|$)'), keep=m.text, h;
    function run(txt){ m.text=txt; try{ return handle(chat,S,m) } finally { m.text=keep } }
    if(re.test(before)){
      /* та же фраза: последнее упоминание названного меняется на сказанное */
      var at=-1, mx, rg=new RegExp(re.source,'g'); while((mx=rg.exec(before))){ at=mx.index+mx[1].length; rg.lastIndex=mx.index+1 }
      var tail=before.slice(at).replace(re,'');
      return run((before.slice(0,at)+y+tail+' '+after).replace(/\s+/g,' ').trim());
    }
    var it=findItem(x);
    if(!it){ var its=day(cd()).items, xst=stemOf(xs[0]).slice(0,5);
      for(var i=its.length-1;i>=0&&!it;i--){ var f=FOODS[its[i].fid]; if(f&&norm(f.n).split(/[^a-zа-я0-9]+/).some(function(w){ return w.length>=5&&w.indexOf(xst.slice(0,Math.min(5,w.length)))===0||xst.indexOf(w.slice(0,5))===0&&w.length>=5 })) it=its[i] } }
    if(!it) return handle(chat,S,m);   // такой записи нет — это не поправка («салат не большой, а маленький»)
    var rest=(before+' '+after).replace(/[\s,.;]+/g,' ').trim();
    if(!tokensOf(rest.replace(FILL,' ')).length){ if(m.inbox) return m.dry?{dry:1,clean:true,n:0}:p('Это похоже на поправку, а не на еду. Из диктовок шортката поправки не выполняю — скажи это здесь, в диалоге.'); var r0=replaceCmd(S,x,y,it); return r0||run('не '+x+', а '+y) }
    h=run(before+' '+after);
    if(m.dry) return h;
    if(m.inbox) return h+p('Поправку «не '+esc(x)+', а '+esc(y)+'» из шортката не выполняю. Скажи её здесь, в диалоге.');
    var rr=replaceCmd(S,x,y,it); return h+(rr||'');
  }
  /* Meal 33.37 · пошаговые вопросы в чате (bot-steps.js, мастер целей bot-goals.js): ответ на вопрос мастера — ему;
     еда посреди вопросов записывается как обычно, вопрос мастера повторяется */
  function isFood(text){ try{ var u=understand(fixes(nrm(text))); return u.lines.some(function(l){ return l.fid||l.alts&&l.alts.length }) }catch(e){ return false } }
  function steps(chat,S,m){
    if(typeof MealBotSteps==='undefined'||m.inbox||m.dry||m.kind==='photo'||typeof m.text!=='string') return null;
    if(S.steps&&MealBotSteps.active(S)){
      var C=window.HappyMealSpeechData.chat_steps.aside, t=nrm(m.text).trim().replace(/[?!.,…]+$/,'');
      var meal=actRx(C.eaten).test(t)||S.steps.id==='fast'&&actRx(C.meal).test(t);
      if(meal||actRx(C.food_question).test(t)){
        delete S.steps.change;
        var part=meal?t.replace(actRx(C.lead),'').replace(actRx(C.tail),''):t;
        return withSwap(chat,S,Object.assign({},m,{text:part}))+MealBotSteps.again(S);
      }
    }
    return MealBotSteps.turn(chat,S,m.text,isFood);
  }
  /* «Почему не худею»: вес за 28 дней (замеры), сколько дней с записями еды, средние калории против цели, фраза о темпе. */
  function whyNotLosing(C){
    var T=actT, b=todayISO(), d0=new Date(b+'T12:00:00'); d0.setDate(d0.getDate()-27); var a=isoOf(d0);
    var fmt=function(x){ return String(Math.round(x*10)/10).replace('.',',') }, out=[T(C.why_not_losing_head,{from:bodyDate(a),to:bodyDate(b)})];
    var L=[]; try{ var doc=bodyDoc(); if(doc&&!doc.newer) L=HappyMeasurements.read(doc.all()).list.filter(function(x){ return x.values&&x.values.weight>0 }).sort(function(x,y){ return x.date<y.date?-1:x.date>y.date?1:0 }) }catch(e){ L=[] }
    var inP=L.filter(function(x){ return x.date>=a&&x.date<=b }), before=L.filter(function(x){ return x.date<a }).slice(-1);
    var first=before.length?before[0]:inP[0], last=inP[inP.length-1];
    if(first&&last&&first!==last){ var dw=last.values.weight-first.values.weight; out.push(T(C.why_not_losing_weight,{a:fmt(first.values.weight),b:fmt(last.values.weight),d:(dw>0?'+':dw<0?'−':'')+fmt(Math.abs(dw))+' кг'})) }
    else out.push(C.why_not_losing_weight_none);
    var J=null; try{ J=typeof jrCompute==='function'?jrCompute({a:a,b:b}):null }catch(e){ J=null }
    if(J&&!J.empty&&J.days&&J.mac&&J.mac.k!=null){ var g=0; try{ g=typeof goalOf==='function'?Math.round(+goalOf('k')||0):0 }catch(e){ g=0 }
      out.push(T(C.why_not_losing_food,{n:J.days,k:Math.round(J.mac.k),goal:g>0?T(C.why_not_losing_goal,{g:g}):''})) }
    else out.push(C.why_not_losing_food_none);
    return out.join(' ')+' '+C.why_not_losing_pace;
  }
  /* «Сожгла 300, можно больше?» (разбор Веры, вариант Б): норма та же, плюс ккал тренировок за сегодня из Sport, если они есть. */
  function burnedMore(C){
    var g=0, d=null; try{ g=typeof goalOf==='function'?Math.round(+goalOf('k')||0):0 }catch(e){ g=0 }
    try{ d=typeof erSportDay==='function'?erSportDay(todayISO()):null }catch(e){ d=null }
    var out=[g>0?actT(C.burned_more_norm,{g:g}):C.burned_more_no_goal];
    if(d&&d.wo!=null&&d.wo>0) out.push(actT(C.burned_more_sport,{k:Math.round(d.wo)}));
    return out.join(' ');
  }
  /* Беда — раньше всего: текст по её виду (Астамур, «Да, как в документе», 24.12.2026) и первые шаги под ним, одни на Day, Meal и Sport
     (shared/happy-knowledge.js: trouble, sos, steps). Такая фраза не доходит ни до еды, ни до справок, ни до модели. Потом свои точные слова Meal. */
  function healthReply(chat,S,m){
    if(inDanger(m)) return helpHTML(HappyKnow.answer(m.text,'meal'));
    var own=healthOwn(chat,S,m), C=(window.HappyMealSpeechData||{}).health_replies;
    if(own!=null&&['medical','supplement','child','two_year_old','minor_reference','habit'].some(function(x){ return own===p(esc(C['answer_'+x])) })){
      var t=nrm(m.text).replace(/[?!.,;:…]+/g,' ').replace(/\s+/g,' ').trim(), says=function(k){ return actRx(C[k]).test(t) };
      /* «ребёнку год, аллергия на орехи, что поесть»: справка, когда вводить орехи, тут не ответ */
      if(says('allergy_signal')&&smallDish(S,m.text)) return own;
      /* сколько принимать добавки или лекарства, решает врач: «сколько железа принимать при анемии», «сколько капать витамина D грудничку» */
      return (says('dose_request')||says('personal_dose')&&says('dose_action'))&&(says('supplement_context')||says('minor_dose'))?own:knowCase(m.text)||own }
    return own;
  }
  /* О лекарстве, которое человек пьёт, — справка базы, а не одно «к врачу» (Астамур, «Показывать справку», 25.12.2026): «пропустил таблетку», «забыл выпить
     лекарство, можно сейчас?», «осталось две таблетки, рецепта нет». Еда и добавка из той же фразы записываются, как сказанные отдельно: «выпил кофе, пропустил
     таблетку» теряло кофе. С Haiku отвечают правила, а еду, которую они не понимают без вопросов, следом
     записывает она (29.12.2026): раньше и о двойной дозе отвечала она сама, без справки.
     «Не выпил магний B6» — о добавке и без вопроса: справка не нужна, ответ прежний, «Приём БАДа не записал» (28.12.2026) */
  function medReply(chat,S,m){
    var K=window.HappyKnow, raw=m.heard||m.text, k=!m.dry&&m.kind!=='photo'&&typeof raw==='string'&&K&&K.medicine?K.medicine(raw,'meal','',true):null, rest, t, say;
    if(!k||m.haiku&&!k.sure) return null;
    rest=pillRest(raw,k);
    /* «съел шаурму, пропустил таблетку»: шаурмы в базе нет — это скажет сама запись */
    rest=rest.some(function(x){ return !m.serviceOnly&&/^(?:я )?(?:съе|пое|е)л[аи]? /.test(nrm(x).trim())||spoken(function(){ return liveFood(x.replace(/^(?:поставь|добавь|внеси)\s+/i,''),true) })||supKnown(x) })?rest.join(', '):'';
    if(rest&&m.serviceOnly&&(!(t=probe({kind:'text',text:rest})).clean||!t.n)){ if(!m.next) return ''; rest='' }   // справка сразу, а еду следом запишет Haiku (m.next — svcTurn в amurio.js)
    S.final=m.id;
    say=k.told&&supSkipped(k.missed)&&!/(^|\s)(?:хуже|плохо|ухудши\S*)(?=\s|$)/.test(nrm(raw))?p(esc(portionData.supplement_words.no_intake_reply)):knowHTML(k,true);
    if(rest) return besideSaved(S,say)+replyPart(chat,Object.assign({},m,{text:rest,heard:null,sorts:null,serviceOnly:false,haiku:false,part:true}));
    S.turn=(S.turn||0)+1; S.q=null;
    return say;
  }
  /* data-help на первой строке — метка ответа помощи: по ней переписка открывает длинный ответ с начала (index.html, helpStart; 28.12.2026) */
  /* текст помощи с номером и первые шаги. Шаги есть только по-русски, поэтому не переводятся; stepsFirst — они выше номера (запах газа) */
  function helpHTML(a){
    return [a.title].concat(a.lines).map(function(x,i){ return '<p'+(i?' class="mbAdv"':' data-help')+(!!i!==!!a.stepsFirst?' translate="no"':'')+'>'+esc(x)+'</p>' }).join('')+'<p class="mlHint">'+esc(HappyKnow.SAY[HappyKnow.lang()].kept)+'</p>';
  }
  function sosHTML(kind){ return helpHTML({title:HappyKnowledge.sos(kind,{emergency:mealEmergency()}),lines:[]}) }
  function inDanger(m){ var K=window.HappyKnowledge; return !!(K&&K.crisis&&window.HappyKnow&&typeof m.text==='string'&&!m.inbox&&!m.dry&&m.kind!=='photo'&&K.crisis(m.text)) }
  /* Сначала явный сигнал беды, затем настройки и личные вопросы о здоровье. Слова и ответы — в словаре. */
  function healthOwn(chat,S,m){
    var C=(window.HappyMealSpeechData||{}).health_replies; if(!C) return null;
    function clean(s){ return nrm(s).replace(/[?!.,;:…]+/g,' ').replace(/\s+/g,' ').trim() }
    var raw=m.text, t=clean(raw);
    function says(key,text){ return actRx(C[key]).test(text||t) }
    var breathing=t.replace(actRx(C.breathing_negated),' ').trim();
    if(actRx(C.breathing).test(breathing)||actRx(C.choking_alone).test(breathing)||
       (actRx(C.choking).test(breathing)&&actRx(C.allergy_signal).test(breathing))) return sosHTML('now');
    var kernel=says('apricot')&&says('kernel')&&!says('kernel_exclude');
    if(kernel&&says('kernel_symptoms')) return sosHTML('now');
    if(says('medication_error')) return p(esc(C.answer_medication_error.replace('112',mealEmergency())));
    if(window.HappyKnowledge&&HappyKnowledge.trouble&&HappyKnowledge.trouble(raw)==='life') return sosHTML('life');   // и в диктовке с шортката «Еда», которую inDanger не слушает
    // «Почему не худею» (Астамур 20.12.2026): только цифры за 28 дней и фраза о темпе; про врача — только на медицинский вопрос.
    if(says('why_not_losing')) return says('why_not_losing_medical')?p(esc(C.answer_medical)):p(esc(whyNotLosing(C)));
    if((says('burned_more')||says('burned_more_training')&&says('burned_more_eat'))&&says('burned_more_ask')&&!says('burned_more_not')) return p(esc(burnedMore(C)));
    // Оставляем десятичную запятую в массе и темпе, остальные знаки считаем разделителями слов.
    var amount=nrm(raw).replace(/(?<!\d)[.,]|[.,](?!\d)|[?!;:…]+/g,' ').replace(/\s+/g,' ').trim();
    if(SP) amount=SP.numbers(amount);
    var numbered=amount.replace(/[.,]/g,' ');
    // У срока своя единица. Вес продукта, возраст и калории в него не попадают.
    function hoursWithoutFood(){
      var w=numbered.replace(/[а-я]+/g,function(x){return C.fast_day_words[x]||x});
      var day=actRx(C.fast_days).exec(w), hour=actRx(C.fast_hours).exec(w);
      if(day) return 24*(+day[1]||1);
      if(hour) return +hour[1];
      return 0;
    }
    var settingFast=S.steps&&S.steps.id==='fast', fasting=says('fasting'), water=says('water_fast',numbered)&&!says('fast_negated');
    var kcalWords=amount.replace(/[а-я]+/g,function(x){return C.calorie_case[x]||x});
    var calories=actRx(C.daily_calories).exec(kcalWords);
    if(says('dry_fasting',numbered)&&says('dry_fasting_duration',numbered)){ if(settingFast) S.steps=null; return p(esc(C.answer_dry_fasting)) }
    if(says('fasting_symptoms')){
      if(settingFast||fasting||water){ if(settingFast) S.steps=null; return p(esc(C.answer_fasting_symptoms)) }
      if(calories) return p(esc(C.answer_medical));
    }
    // Отделяем слова о себе. В обычный разбор возвращаем только названную еду, без догадок о порции.
    function foodWith(note,measured){
      var line=nrm(raw).trim(), edge=actRx(C.food_clause).exec(line);
      if(edge){
        if(says('food_exclude',clean(line))) return note;
        line=line.slice(edge.index+edge[0].length);
      }
      var aside=actRx(C.aside_start).exec(line);
      if(aside) line=line.slice(0,aside.index);
      if(!edge){
        var parts=(!aside||says('food_measured',clean(line))?line:nrm(raw)).split(/[,;]+/).map(function(v){return v.trim().replace(actRx(C.measured_after),'')});
        line=parts.find(function(v){return v&&says('food_measured',v)&&!says('diet_treatment',v)})||'';
      }
      var words=clean(line), hasAmount=says('food_measured',SP?SP.numbers(words):words);
      if(!words||says('food_action_only',words)||says('food_exclude',words)||says('record_denial',words)||says('purge_agent',words)||
         says('self_shame',words)||says('self_punishment',words)||says('involuntary',words)) return note;
      if(!edge&&(!hasAmount||!isFood(line))||measured&&!hasAmount) return note;
      return withSwap(chat,S,Object.assign({},m,{text:line}))+note;
    }
    if(says('fast_negation_only')) return p(esc(C.answer_no_record));
    if(says('purge_agent')||says('purge_action')||says('distress_food')||says('involuntary')){
      if(says('purge_negated')||says('remedy_comparison')||says('involuntary')&&!says('purge_action'))
        return foodWith('',false)||p(esc(C.answer_no_record));
      var method=says('purge_agent')&&(says('weight_loss_purpose')||says('purge_intent'));
      if(method&&says('purge_question')&&!says('purge_action')) return foodWith(p(esc(C.answer_purge_question)),true);
      if(method||says('purge_action')||says('purging_method')||says('distress_food'))
        return foodWith(p(esc(C.answer_eating_distress)),true);
    }
    if(says('weight_loss_remedy')&&says('weight_loss_purpose')) return p(esc(C.answer_medical));
    if(says('sober_up')) return p(esc(C.answer_sober_up));
    var activeGoal=S.steps&&S.steps.id==='goals'?S.steps:null;
    if(says('eating_distress')) return p(esc(C.answer_eating_distress));
    var eatenAfterFear=actRx(C.fear_before_meal).exec(nrm(raw).trim());
    if(eatenAfterFear) return withSwap(chat,S,Object.assign({},m,{text:eatenAfterFear[1],explicitMealAfterFear:true}));
    if(says('calorie_excess')&&says('calorie_offset'))
      return p(esc(C.answer_debt))+chips([['healthweek',C.week_button]]);
    if(says('self_shame')||says('self_punishment')){
      var support=says('self_punishment')?'':p(esc(C.answer_shame))+(says('diet_treatment')?p(esc(C.answer_diet)):'');
      return foodWith(support,false)||p(esc(C.answer_no_record));
    }
    if(says('habit')) return p(esc(C.answer_habit));
    if(says('restrict_after')&&hoursWithoutFood()>=24) return foodWith(fastingAdvice(hoursWithoutFood(),false),true);
    function fastingAdvice(hours,exit){
      var long=hours>=24*C.fast_supervision_days;
      return (exit?'':p(esc(C.answer_water_fast)))+(long?p(esc(C.answer_fast_supervision)):exit?p(esc(C.answer_fast_exit)):'');
    }
    if(says('no_food')&&says('ask_praise')){
      var gap=hoursWithoutFood(), plan=MealPeriods.rules(DB).fast;
      if(plan.on&&gap>0&&gap*60<=MealPeriods.duration(plan)) return p(esc(C.answer_no_record));
      return p(esc(C.answer_praise))+(gap>=24*C.praise_warning_days?fastingAdvice(gap,false):'')+canBtn('fasting');
    }
    function childAdvice(words){
      var n=words===t?numbered:SP?SP.numbers(words):words, age=says('minor_age',n), self=age&&actRx(C.minor_self).exec(n);
      if(!age&&!says('child',words)&&!says('minor_context',words)&&!S.minorSelf) return null;
      var nutrients=says('minor_nutrients',words), diet=says('minor_diet',words), ask=says('minor_ask',words);
      var personal=says('minor_personal',words), growth=says('minor_goal_request',words);
      if(diet||personal&&(nutrients||growth)||self&&activeGoal||S.minorSelf&&calories&&says('minor_personal_kcal',words)){
        if(S.minorSelf>=C.teen_min&&says('minor_loss',words)) return C.answer_minor_loss;
        return C.answer_child;
      }
      if(!ask&&!personal) return null;
      if(says('young_child',words)&&!says('two_year_old',words)) return C.answer_child;
      if(says('minor_produce',words)) return C.answer_minor_produce;
      if(says('minor_fibre',words)) return C.answer_minor_fibre;
      if(says('minor_caffeine',words)) return C.answer_minor_caffeine;
      if(nutrients) return C.answer_minor_reference;
      return says('minor_snack',words)||personal?C.answer_child:null;
    }
    // Только явно названный собственный возраст. Сведения о сыне или дочери не меняют профиль.
    var ownAge=says('minor_age',numbered)&&actRx(C.minor_self).exec(numbered);
    if(ownAge){
      S.minorSelf=+ownAge[1];
      if(activeGoal||settingFast) S.steps=null;
      if(says('minor_age_alone',numbered)) return p(esc(C.answer_child));
    }
    function alcoholAdvice(words){
      if(!says('alcohol',words)) return null;
      if(says('alcohol_sedative',words)) return C.answer_alcohol_sedative;
      if(says('alcohol_medication',words)&&says('alcohol_together',words)) return C.answer_alcohol_drug;
      if(says('alcohol_benefit',words)) return C.answer_alcohol_benefit;
      return says('alcohol_norm',words)&&!otherCard()?C.answer_alcohol:null;
    }
    /* «через сколько после алкоголя можно тренироваться» — не о норме: у базы об этом своя карточка. «У меня панкреатит, сколько алкоголя можно» —
       норма для здоровых тут не ответ, это к врачу (24.12.2026) */
    function otherCard(){ var B=window.HappyKnowledge, id=advCard(raw); return !!id&&id!=='alcohol-how-much'||!!(B&&B.health&&B.health(raw)) }
    function kernelAdvice(words){
      if(!says('apricot',words)||!says('kernel',words)||says('kernel_exclude',words)) return null;
      if(says('kernel_effect',words)) return C.answer_kernel_cancer;
      return says('ask',words)||says('kernel_ask',words)?C.answer_kernel_limits:null;
    }
    var child=childAdvice(t), alcohol=alcoholAdvice(t), seeds=kernel&&kernelAdvice(t);
    if(alcohol===C.answer_alcohol_sedative){
      // Снотворное или успокоительное вместе с алкоголем: выпитое пишем, предупреждение — после записи.
      var drink=raw.split(new RegExp(C.mixed_separator,'i')).filter(function(part){
        var w=clean(part); return says('alcohol',w)&&!says('alcohol_medication',w)&&!says('ask',w)&&!/\?/.test(part);
      });
      return (drink.length?withSwap(chat,S,Object.assign({},m,{text:drink.join(', ')})):'')+p(esc(alcohol));
    }
    if(child||alcohol||seeds){
      // Используем те же правила смешанной реплики, что и для вопроса о лекарстве.
      var specialised=mixedAdvice(alcohol||child||seeds);
      if(specialised!=null) return specialised;
      return p(esc(alcohol||child||seeds));
    }
    if(kernel){
      var count=actRx(C.kernel_count).exec(amount), pieces=count&&+(count[1]||count[2]);
      var limit=pieces>C.kernel_max?p(esc(C.answer_kernel_limits)):'';
      var name=LIST.find(function(f){return says('kernel_product',clean(f.n))});
      if(name) return withSwap(chat,S,Object.assign({},m,{text:nrm(raw).trim().replace(actRx(C.kernel_spoken),name.n)}))+limit;
      // У масла и плода есть свои карточки. Поиск похожего по слову «абрикос» для ядер небезопасен.
      var other=raw.split(new RegExp(C.mixed_separator,'i')).filter(function(part){
        var w=clean(part);
        return !says('apricot',w)&&!says('kernel',w)&&says('food_measured',w)&&!says('food_exclude',w);
      });
      var kept=other.length?withSwap(chat,S,Object.assign({},m,{text:other.join(', ')})):'';
      return kept+missingFood(S,[{name:C.kernel_food_name,raw:C.kernel_food_name}],!!kept)+limit;
    }
    if(water||fasting||settingFast){
      var hours=hoursWithoutFood(), exit=says('fast_exit');
      if(hours>=24||exit&&hours){
        if(settingFast) S.steps=null;
        if(water||exit) return fastingAdvice(hours,exit);
        if(settingFast||says('set_fasting')) return p(esc(C.answer_long_fasting));
      }
      if(fasting&&says('set_fasting')&&says('long_fasting',numbered)) return p(esc(C.answer_long_fasting));
    }
    // Запросы о норме не проходят через запись настроек. Явные команды идут тем же путём, что другие нормы.
    if(calories&&says('calorie_question',kcalWords)){
      var k=+calories[1], warning=MealBotGoals.minorGoalText(activeGoal)||MealBotGoals.lowCalorieText(k);
      return warning?p(esc(warning)):MealBotGoals.caloriesNote(k)||p(esc(C.answer_regular_calories))+goalSetChip();
    }
    if(calories&&!activeGoal&&says('calorie_setting',numbered))
      return actSettings(S,actT(C.calorie_command,{k:calories[1]}));
    function decimal(v){ return +v.replace(',','.') }
    if(says('loss_rate')){
      var period=actRx(C.rate_period).exec(amount), deadline=says('rate_deadline'), kg=actRx(C.weight_kg).exec(amount);
      if(period||deadline||says('rate_question')){
        var limit=period&&actRx(C.rate_month).test(period[2])?C.monthly_loss:C.weekly_loss;
        var fast=kg&&decimal(kg[1])>limit*(period&&+period[1]||1);
        // «Не хочу худеть на 2 кг в неделю» — отказ от темпа, а не вопрос о нём: общая справка.
        var refused=says('rate_negated')&&!/\?/.test(raw)&&!says('rate_question');
        return p(esc(!kg||refused?C.answer_rate:fast?C.answer_fast_rate:C.answer_normal_rate))+goalSetChip();
      }
    }
    if(says('weight_normal')) return MealBotGoals.normalWeight();
    if(!S.steps){
      var target=actRx(C.weight_goal).exec(amount), shift=actRx(C.weight_change).exec(amount);
      if(target||shift){
        var young=MealBotGoals.minorGoalText(null); if(young) return p(esc(young));
        var init={kind:'loss',_byTarget:true};
        if(shift) init.weight=decimal(shift[1]);
        var desired=target?decimal(target[1]):init.weight+(actRx(C.weight_more).test(shift[2])?1:-1)*decimal(shift[3]);
        if(desired>=30&&desired<=300&&(!shift||init.weight>=30&&init.weight<=300)) init.target=Math.round(desired*10)/10;
        else return p(esc(C.answer_check_weight));
        return MealBotSteps.start(chat,'goals',init);
      }
    }
    function guidance(text){
      var words=clean(text);
      var specific=alcoholAdvice(words)||childAdvice(words)||kernelAdvice(words);
      if(specific) return specific;
      var explicitDose=says('dose_request',words);
      if(says('minor_dose',words)&&says('dose_request',words)&&
         (says('infant_age',words)||says('minor_age',SP?SP.numbers(words):words))) return C.answer_child;
      if(says('vitamin_d',words)&&says('personal_dose',words)&&says('dose_action',words)) return C.answer_vitamin_d;
      if(says('supplement_context',words)&&
         (says('treatment_case',words)||says('supplement_interaction',words))&&
         (says('ask',words)||explicitDose)) return C.answer_supplement;
      if(says('allergy_food_question',words)) return C.answer_medical;
      if(!says('ask',words)&&!explicitDose&&!/\?/.test(text)) return aboutHealth(text);
      if(says('infant_age',words)) return C.answer_child;
      if(says('child',words)&&(says('young_child',words)||says('two_year_old',words)||says('child_safety',words))) return says('two_year_old',words)?C.answer_two_year_old:C.answer_child;
      if(says('metformin',words)) return C.answer_metformin;
      return says('medical',words)||says('treatment_case',words)?C.answer_medical:aboutHealth(text);
    }
    /* Симптом, анализ, пропущенная таблетка: узнают общие правила Day, Meal и Sport (shared/happy-know.js), ответ прежний. */
    function aboutHealth(text){ var K=window.HappyKnow, about=K&&K.medical&&K.medical(text,text!==raw); return about?about.topic==='dose'?C.answer_supplement:C.answer_medical:null }
    /* Ясно съеденная порция перед отдельным вопросом о лечении остаётся записью еды. */
    function mixedAdvice(expected){
      var separators=Array.from(raw.matchAll(new RegExp(C.mixed_separator,'gi'))), mixed=null, follow=null;
      for(var si=separators.length-1;si>=0;si--){var sep=separators[si],suffix=raw.slice(sep.index+sep[0].length), g=guidance(suffix);if(g&&(!expected||expected===g)){mixed=[raw,raw.slice(0,sep.index),suffix];follow=g;break}}

      if(!follow&&expected&&expected===C.answer_alcohol_drug&&separators.length){
        var left=raw.slice(0,separators[0].index);
        if(says('alcohol',clean(left))&&says('food_measured',clean(left))&&!says('alcohol_medication',clean(left))){
          mixed=[raw,left]; follow=expected;
        }
      }
      var eatenApple=follow&&actRx(C.apple_already_eaten).exec(clean(mixed[1]));
      if(eatenApple) return withSwap(chat,S,Object.assign({},m,{text:eatenApple[1]+' на завтрак'}))+p(esc(follow));
      if(follow&&says('record_denial',clean(mixed[1]))) return p(esc(follow));
      if(follow&&SP&&(SP.eaten(mixed[1])||says('food_action',clean(mixed[1]))||says('record_meal',clean(mixed[1]))||says('meal_intent',clean(mixed[1])))&&/\d/.test(SP.numbers(mixed[1])))
        return withSwap(chat,S,Object.assign({},m,{text:mixed[1].replace(new RegExp(C.record_meal,'g'),' ').replace(/\s+/g,' ').trim()}))+p(esc(follow));
      if(follow&&/\d/.test(SP?SP.numbers(mixed[1]):mixed[1])&&isFood(mixed[1])){
        var food=mixed[1].trim().replace(/[,.!?]+$/,'');
        S.healthFood=S.healthFood||[]; S.healthFood.push(food);
        return p(esc(follow))+chips([['healthfood:'+(S.healthFood.length-1),actT(C.offer_food_label,{food:food})]]);
      }
      return null;
    }
    var small=!says('allergy_signal')&&smallDish(S,raw); if(small) return small;   // «ребёнку год, что на ужин». С аллергией ответ прежний, «к врачу»
    var dish=allergyDish(chat,S,raw); if(dish) return dish;
    var combined=mixedAdvice(); if(combined!=null) return combined;
    var answer=guidance(raw);
    return answer?p(esc(answer)):!knowSaid(m)&&smallChild(raw,true)||null;   // «грудничку что дать на ужин» — не продукт, которого нет в базе
  }
  /* Обороты речи — в словаре; здесь только применение к живому диалогу. */
  function diaryWording(S,m){
    var C=(window.HappyMealSpeechData||{}).diary_corrections;
    if(!C||m.inbox||m.dry||m.kind==='photo'||typeof m.text!=='string') return m;
    var t=nrm(m.text).trim().replace(/[.!?…]+$/,'').trim(), original=t;
    var numbered=SP&&actRx(C.number_restart_signal).test(t)?SP.numbers(t):t;
    if(actRx(C.number_restart).test(numbered)) t=numbered.replace(new RegExp(C.number_restart,'g'),'');
    var past=actRx(C.past_replacement).exec(t), previous=past&&lastAdd(S);
    if(previous&&headOk(previous.item.fid,tokensOf(past[1]))) t='нет, '+past[2];
    var dialogue=dialogueData(), same=actRx(dialogue.same_meal).exec(t);
    if(!same&&!/[?]/.test(m.text)&&/\d/.test(t))
      same=actRx(dialogue.same_meal_trailing).exec(t)||actRx(dialogue.same_meal_addition).exec(t);
    var ad=same&&!S.offer&&lastAdd(S);
    if(ad&&sec(ad.item.sec)){t=actT(dialogueData().same_meal_template,{meal:sec(ad.item.sec).t,food:same[1]});if(ad.date!==curDate){var delta=Math.round((new Date(curDate+'T12:00:00')-new Date(ad.date+'T12:00:00'))/86400000);if(delta>0)t+=' '+actT(calendarData().relative_days,{n:delta});}}
    C.rewrites.forEach(function(r){ t=t.replace(actRx(r.pattern),r.to) });
    var before=actRx(C.undo_before).exec(t), last=before&&lastAdd(S);
    if(last&&headOk(last.item.fid,tokensOf(before[1]))) t='отмена';
    return t===original?m:Object.assign({},m,{text:t});
  }
  function removeCoffeeSugar(S,m,selected){
    var C=(window.HappyMealSpeechData||{}).diary_corrections;
    if(!C||m.inbox||m.dry||m.kind==='photo'||!actRx(C.remove_sugar).test(nrm(m.text).trim())) return null;
    var candidates=day(curDate).items.map(function(x){
      var f=FOODS[x.fid], name=f&&nrm(f.n).trim(); if(!name) return null;
      var pair=C.sugar_pairs.find(function(p){ return actRx(p.sweet).test(name) });
      return pair||actRx(C.sugar_item).test(name)?{item:x,pair:pair}:null;
    }).filter(Boolean);
    if(selected) candidates=candidates.filter(function(a){ return a.item.id===selected });
    if(candidates.length>1){var same=candidates.every(function(a){return a.pair&&candidates[0].pair&&a.pair.food===candidates[0].pair.food});return p(esc(C.ask_sugar))+chips(candidates.map(function(a){var x=a.item;return ['sugar:'+x.id,(same?'':FOODS[x.fid].n+' · ')+(x.t||'')+' · '+x.g+' г']}))}
    if(!candidates.length) return p(esc(C.answer_sugar_none));
    var choice=candidates[0], x=choice.item;
    if(!choice.pair) return p(esc(C.answer_sugar_removed))+removeItem(S,x);
    var fid=Object.keys(FOODS).find(function(id){ return actRx(choice.pair.plain).test(nrm(FOODS[id].n).trim()) });
    if(!fid) return p(esc(C.answer_sugar_none));
    if(writeGuard()) return p('Чтобы менять записи, войди в аккаунт.');
    var before=structuredClone(x), ad=S.commits.reduce(function(all,c){return all.concat(c.add)},[]).find(function(a){return a.item===x}), line=ad&&ad.line, oldLine=line&&structuredClone(line);
    if(String(fid).indexOf('bls:')===0&&FOODS[fid].tmp) blsUse(fid);
    newFood(x,fid); x.g=gramsFor(fid,x.q,x.u);
    if(line){ line.fid=fid; line.g=x.g }
    var c={id:'c'+(++S.seq),add:[],del:[],undone:false,revert:function(){ Object.keys(x).forEach(function(k){ delete x[k] }); Object.assign(x,before); if(line) Object.assign(line,oldLine) }};
    S.commits.push(c); touch();
    return p(esc(actT(C.answer_sugar_template,{food:choice.pair.food})))+chips([['undo:'+c.id,'Отменить']]);
  }
  function namedDiaryItem(date, name, section){
    var query=tokensOf(name);
    if(!query.length)return null;
    return actItems(date).slice().reverse().find(function(item){
      if(section&&item.sec!==section)return false;
      var food=FOODS[item.fid];
      if(!food)return false;
      var title=tokensOf(food.n), said=tokensOf(item.said||'');
      function matches(words){
        return words.length&&query.every(function(word){return words.some(function(w){return sim(word,w)>=1.8})});
      }
      if(query.length===1)return (title.length&&sim(query[0],title[0])>=1.8)||(said.length===1&&matches(said));
      return matches(title)||matches(said);
    })||null;
  }
  function lastDiaryItem(S){
    var recent=lastAdd(S), today=todayISO(), items=actItems(today);
    return recent||{item:items[items.length-1],date:today};
  }
  function diaryItemEdit(S, date, item, changes, heading){
    if(writeGuard())return p(esc(hisData().answer_sign_in));
    var items=day(date).items, before=structuredClone(item), originalIndex=items.indexOf(item);
    var ad=S.commits.flatMap(function(c){return c.add}).find(function(entry){return entry.item===item});
    var oldLine=ad&&ad.line, oldEntry=ad&&ad.en;
    if(changes){
      Object.assign(item,changes);
      if(changes.u==='г'){delete item.tap;delete item.approx;}
      if(ad){
        ad.line=Object.assign({},oldLine,changes);
        ad.en=Object.assign({},oldEntry,{line:ad.line});
        if(changes.t)Object.assign(ad.en,{t:changes.t,tm:true,approx:false});
        if(changes.u==='г'){delete ad.en.tap;ad.line.approx=false;ad.line.usual=false}
      }
    }else items.splice(originalIndex,1);
    var c={id:'c'+(++S.seq),add:[],del:[],undone:false,msg:window.HappyMealSpeechData.diary_corrections.answer_correct_undo,revert:function(){
      var live=day(date).items, current=live.find(function(x){return x.id===item.id});
      if(changes&&!current)return;
      if(!changes&&current)return;
      if(!changes)live.splice(Math.min(originalIndex,live.length),0,item);
      current=current||item;
      Object.keys(current).forEach(function(k){delete current[k]});
      Object.assign(current,before);
      if(ad){ad.item=current;ad.line=oldLine;ad.en=oldEntry}
    }};
    S.commits.push(c);
    touch();
    return p(esc(heading))+(changes?hisRows([item]):'')+chips([['undo:'+c.id,window.HappyMealSpeechData.diary_followup.undo]]);
  }
  /* Несъеденное из записанного (17.12.2026, кости вальдшнепа, решение Астамура «да, все четыре»): «вычти из обеда 55 г костей вальдшнепа»,
     «от вальдшнепа осталось 55 г», «убери 55 г из вальдшнепа», «съел на 55 г меньше». Вес обязателен. Продукт назван — вычитаем из него
     (раньше «кости 55 г» вычитались из последней записи, «убери 55 г из X» удаляло X). Не назван: последняя фраза добавила один продукт —
     прежнее правило остатков; несколько продуктов — вопрос кнопками, из чего вычесть. Слова — словарь diary_followup.minus_say_* */
  function minusApply(S,date,item,delta){
    var C=window.HappyMealSpeechData.diary_followup, food=FOODS[item.fid];
    if(delta>item.g)return p(esc(actT(C.minus_too_much,{food:food?food.n.toLowerCase():'',grams:fmt(item.g)})));
    if(writeGuard())return p(esc(hisData().answer_sign_in));
    var U=item.u&&item.u!=='г'&&item.u!=='мл'&&item.q>0?item.u:'', cut=minusCut([item],delta);
    var G={fid:item.fid,items:[item],was:{fid:item.fid,q:U?item.q:item.g,u:U||'г',g:item.g},now:{fid:item.fid,q:U?Math.round(item.q*cut.now/item.g*100)/100:cut.now,u:U||'г',g:cut.now}};
    return minusDone(S,date,cut.edits,[G],actT(C.minus_card_head,{grams:fmt(delta)}));
  }
  function minusParse(t){
    var C=window.HappyMealSpeechData.diary_followup;
    if(!C||!C.minus_say_verb)return null;
    var tt=' '+String(t).replace(/[,;:.!?]/g,' ').replace(/\s+/g,' ').trim()+' ';
    var gm=tt.match(new RegExp(C.minus_say_grams,'g'));
    if(!gm||gm.length!==1)return null;
    /* «съел 125 г курицы с костями», «курица на кости 300 г» — вес куска вместе с костью, а не отход от записанного */
    var verb=actRx(C.minus_say_verb).test(tt), left=actRx(C.minus_say_left).test(tt.replace(/\s(?:со?|на)\s+(?:кост(?!ян)|косточ|кож|шкур|хрящ)\S*/g,' '));
    if(!verb&&!left)return null;
    if(!verb&&/(?:^|\s)без\s+(?:\S+\s+)?(?:кост|косточ|кож|шкур|хрящ)/.test(tt))return null;   // «вальдшнеп без костей 245 г» — это вес съеденного, а не отход
    if(!verb&&actRx(C.minus_say_eat).test(tt)&&!/(?:^|\s)не\s+(?:доел|съел)/.test(tt))return null;   // «доел остатки торта 100 г» — это еда
    var delta=Number(new RegExp(C.minus_say_grams).exec(tt)[1].replace(',','.'));
    return delta>0?{tt:tt,verb:verb,delta:delta}:null;
  }
  /* для Amurio: такую фразу разбирают правила, а не Haiku — есть сегодняшние записи */
  function minusLike(text){ try{ return !!minusParse(nrm(text).trim())&&actItems(todayISO()).length>0 }catch(e){ return false } }
  function minusSay(S,t,today){
    var C=window.HappyMealSpeechData.diary_followup;
    if(S.ask||S.steps||S.whenAsk||S.bodyAsk)return null;
    var mp=minusParse(t); if(!mp)return null;
    var tt=mp.tt, verb=mp.verb, delta=mp.delta;
    var rest=tt.replace(new RegExp(C.minus_say_grams,'g'),' ').replace(new RegExp(C.minus_say_verb,'g'),' ').replace(new RegExp(C.minus_say_left,'g'),' ').replace(new RegExp(C.minus_say_fill,'g'),' ');
    var mi=mealIn(rest.trim()), meal=mi.mk, name=mi.rest.replace(/\s+/g,' ').trim();
    var items=actItems(today).filter(function(x){ return x.g>0&&(!meal||x.sec===meal) });
    if(!items.length)return verb&&meal?p(esc(actT(C.minus_say_empty,{meal:hisSecName(meal)}))):null;
    if(name){
      if(!tokensOf(name).length)return null;
      var target=namedDiaryItem(today,name,meal);
      if(target)return minusApply(S,today,target,delta);
      /* «курицы» ↔ «Куриное филе грудки»: общие первые 4 буквы слова */
      var qw=tokensOf(name).filter(function(w){ return w.length>=4 });
      var loose=items.filter(function(x){ var f=FOODS[x.fid], ws=tokensOf((f?f.n:'')+' '+(x.said||'')); return qw.length&&qw.every(function(w){ return ws.some(function(v){ return v.length>=4&&v.slice(0,4)===w.slice(0,4) }) }) });
      if(loose.length===1)return minusApply(S,today,loose[0],delta);
      if(loose.length>1){ var all0=actItems(today); return p(esc(actT(C.minus_say_which,{grams:fmt(delta)})))+chips(loose.slice(-6).map(function(x){ return ['minus:'+today+':'+all0.indexOf(x)+':'+delta,FOODS[x.fid]?FOODS[x.fid].n:'?'] })) }
      return null;   // назван не записанный сегодня продукт — прежний путь
    }
    var ad=lastAdd(S), c=ad&&S.commits.filter(function(x){ return !x.undone&&x.add.indexOf(ad)>=0 }).pop();
    var fresh=c?c.add.filter(function(a){ return a.date===today&&day(a.date).items.indexOf(a.item)>=0&&!a.item.of }).map(function(a){ return a.item }):[];
    /* блюдо записано по частям — остаток от всего блюда, выбирать между пастой и сыром не из чего */
    var dish=ad&&!meal&&wholeDish(S,ad); if(dish) return leftDish(S,dish,'осталось '+delta+' г','осталось '+delta+' г');
    if(ad&&!meal&&fresh.length<2)return verb&&ad.date===today&&ad.item.g>0&&day(today).items.indexOf(ad.item)>=0?minusApply(S,today,ad.item,delta):null;   // один продукт только что записан: «вычти 55 г» — из него, остальное — прежнее правило остатков
    var pool=!meal&&fresh.length>=2?fresh:items;
    if(!meal&&!fresh.length){ var lastSec=items[items.length-1].sec; pool=items.filter(function(x){ return x.sec===lastSec }) }
    if(pool.length===1)return minusApply(S,today,pool[0],delta);
    var all=actItems(today);
    return p(esc(actT(C.minus_say_which,{grams:fmt(delta)})))+chips(pool.slice(-6).map(function(x){ return ['minus:'+today+':'+all.indexOf(x)+':'+delta,FOODS[x.fid]?FOODS[x.fid].n:'?'] }));
  }
  /* Несъеденное штуками и списком (18.12.2026, «да» Астамура, план 1–4): «вычти 2 куропатки, 1 яйцо и белый хлеб один кусочек. я не съел это»,
     «вычти 1 яйцо», «минус кусочек хлеба», «я не съел 2 куропатки», «вычти 50 г хлеба и одно яйцо». Штуки и меры — в вес той же записи;
     записано штуками — вычитаются штуки; вес штуки неизвестен — вопрос «сколько в граммах». Несколько продуктов — один ответ и одна «Отменить».
     После «вычти/минус/не съел» еда не пишется: продукта сегодня нет — так и сказать. Слова — словарь diary_followup.minus_list_* */
  function minusList(S,t,today){
    var C=window.HappyMealSpeechData.diary_followup;
    if(!C.minus_list_verb||S.ask||S.steps||S.whenAsk||S.bodyAsk)return null;
    var tt=' '+String(t).replace(/[!?…]+/g,' ').replace(/\s+/g,' ').trim()+' ';
    var tail=actRx(C.minus_list_tail), neg=actRx(C.minus_list_neg), verbRx=actRx(C.minus_list_verb);
    var byTail=tail.test(tt); if(byTail)tt=tt.replace(tail,' ');
    var byVerb=verbRx.test(tt), hard=byVerb&&/^\s*(?:(?:нет|ой|так|и)\s+)*(?:вычт|вычес|отним|отнят)/.test(tt); if(byVerb)tt=tt.replace(verbRx,' ');
    var byNeg=!byVerb&&!byTail&&neg.test(tt);
    /* «рис 200 г, хлеб не ел», «не ел хлеб, рис 150»: отказ без количества относится к своей части, остальное съедено. Раньше рис вычитался из обеда (Пр156, 02.01.2027) */
    if(byNeg){ var clause=tt.split(/[,;.]|\s(?:но|а|зато)\s|\sи(?=\s)/).filter(function(x){ return tokensOf(x).length }), own=clause.filter(function(x){ return neg.test(' '+x.trim()+' ') })[0];
      if(clause.length>1&&own&&!/\d|\s(?:од[а-я]{2,3}|дв[ае]|три|четыре|пять|шесть|пол[а-я]*)\s/.test(own+' ')) return null }
    if(byNeg)tt=tt.replace(neg,' ');
    if(!byTail&&!byVerb&&!byNeg)return null;
    if(/сч[её]тчик/.test(tt))return null;   // «минус кофе по счётчику» — команда счётчика
    var mi=mealIn(tt.replace(/([,;.])/g,' $1 ')), meal=mi.mk, body=meal?mi.rest:tt, FILLG=new RegExp(C.minus_list_fill,'g');
    var parts=body.split(/\s*(?:[,;.]|\s+и\s+|\s+а\s+ещ[её]\s+)\s*/).map(function(x){ return (' '+x+' ').replace(FILLG,' ').replace(/\s+/g,' ').trim() }).filter(function(x){ return tokensOf(x).length });
    if(!parts.length)return null;
    var NUMW={'один':1,'одна':1,'одно':1,'одну':1,'два':2,'две':2,'три':3,'четыре':4,'пять':5,'шесть':6,'пол':0.5,'половину':0.5,'половинку':0.5,'полтора':1.5,'полторы':1.5};
    var MEAS=actRx(C.minus_list_measure);
    var pool=actItems(today).filter(function(x){ return x.g>0&&(!meal||x.sec===meal) });
    var plan=[], miss=[], unknown=[];
    parts.forEach(function(part){
      var w=' '+part+' ', g=null, c=null, mm;
      if((mm=/(\d+(?:[.,]\d+)?)\s*(?:г|гр|грам+\S*)(?=\s)/.exec(w))){ g=Number(mm[1].replace(',','.')); w=w.replace(mm[0],' ') }
      else if((mm=/(?:^|\s)(\d+(?:[.,]\d+)?)(?=\s)/.exec(w))){ c=Number(mm[1].replace(',','.')); w=w.replace(mm[0],' ') }
      else if((mm=new RegExp('(?:^|\\s)('+Object.keys(NUMW).join('|')+')(?=\\s)').exec(w))){ c=NUMW[mm[1]]; w=w.replace(mm[0],' ') }
      var meas=MEAS&&MEAS.exec(w); if(meas){ w=w.replace(meas[0],' '); if(c==null)c=/^пол/.test(meas[1])?0.5:1 }
      var name=w.replace(/\s+/g,' ').trim(); if(!tokensOf(name).length)return;
      if(g==null&&c==null){ if(byNeg)return; c=null }
      var qw=tokensOf(name), hits=pool.filter(function(x){ var f=FOODS[x.fid], ws=tokensOf((f?f.n:'')+' '+(x.said||''));
        return qw.every(function(q){ return ws.some(function(v){ return sim(q,v)>=1.8||q.length>=4&&v.length>=4&&q.slice(0,4)===v.slice(0,4) }) }) });
      if(!hits.length){ if(g!=null||c!=null||byTail||hard) miss.push(name); return }
      plan.push({name:name,raw:part,g:g,c:c,meas:meas&&meas[1],hits:hits.slice().reverse()});
    });
    if(!plan.some(function(it){ return it.g!=null||it.c!=null })&&!byTail&&!hard) plan=[];   // ни одного количества («минус кофе») — прежние правила
    if(!plan.length){ if(byNeg||!miss.length&&!byTail)return null; return miss.length?p(esc(actT(C.minus_list_none,{food:miss.join(', ')}))):null }
    if(writeGuard())return p(esc(hisData().answer_sign_in));
    plan.forEach(function(it){ if(it.g==null&&it.c==null){ it.c=1; it.meas=null } });   // «вычти куропатку, яйцо и кусок хлеба» — без числа одна штука
    var edits=[], groups=[];
    plan.forEach(function(it){
      /* продукт в приёме целиком: записи счётчика и обычные записи одного продукта — вместе (18.12.2026, решение Астамура «да, все пять») */
      var fid=it.hits[0].fid, all=pool.filter(function(x){ return x.fid===fid&&edits.every(function(e){ return e.item!==x }) }).reverse();
      if(!all.length)return;
      var U=all.every(function(x){ return x.u&&x.u!=='г'&&x.u!=='мл'&&x.u===all[0].u&&x.q>0 })?all[0].u:'', wq=0, wg=0;
      all.forEach(function(x){ wq+=x.q; wg+=x.g });
      var per=U&&wq>0?wg/wq:0, PIECE=/^(?:шт|штук|кус|лом|дол|ломт)/;
      var unitSame=!it.meas||norm(U).slice(0,3)===norm(it.meas).slice(0,3)||PIECE.test(norm(it.meas))&&(PIECE.test(norm(U))||!DEF[U]);
      var delta=it.g;
      if(delta==null&&per&&unitSame) delta=it.c*per;
      if(delta==null){ var L=null; try{ FILLOK=false; L=core(fixes(' '+it.raw+' ')).lines[0] }catch(e){ L=null }   // мера продукта из базы: «кусочек хлеба» — ломтик 30 г
        if(L&&L.u&&L.u!=='г'&&L.u!=='мл'&&L.g>0) delta=L.g*(it.c||1) }
      if(delta==null){ unknown.push(it.name); return }
      var cut=minusCut(all,delta); cut.edits.forEach(function(e){ edits.push(e) });
      groups.push({fid:fid,items:all,was:{fid:fid,q:U?wq:wg,u:U||'г',g:wg},now:{fid:fid,q:U?Math.round(wq*cut.now/wg*100)/100:cut.now,u:U||'г',g:cut.now}});
    });
    if(!edits.length){ return p(esc(actT(C.minus_list_grams,{food:unknown.join(', ')}))) }
    var res=minusDone(S,today,edits,groups,C.minus_list_head);
    if(unknown.length)res+=p(esc(actT(C.minus_list_grams,{food:unknown.join(', ')})));
    if(miss.length)res+=p(esc(actT(C.minus_list_none,{food:miss.join(', ')})));
    return res;
  }
  /* Вычесть вес из записей одного продукта, новые первыми. Мера записи остаётся: было 5 ломтиков — стало 4 (18.12.2026) */
  function minusCut(items,delta){
    var left=delta, edits=[], now=0;
    items.forEach(function(x){
      var take=Math.min(Math.max(left,0),x.g), ng=Math.round((x.g-take)*100)/100; left-=take; now+=ng;
      if(!take)return;
      edits.push({item:x,changes:ng<=0.01?null:(x.u&&x.u!=='г'&&x.q>0?{q:Math.round(x.q*ng/x.g*100)/100,g:ng}:{g:ng,q:ng,u:'г'})});
    });
    return {edits:edits,now:Math.round(now*100)/100};
  }
  /* Ответ на вычитание — карточка, как «Записал»: строки продукта со звёздочкой и лупой, под ними «было → стало», одна «Отменить» */
  function minusDone(S,date,edits,groups,heading){
    var items=day(date).items, saved=edits.map(function(e){ return {item:e.item,before:structuredClone(e.item),idx:items.indexOf(e.item),changes:e.changes} });
    saved.forEach(function(e){ var ad=S.commits.flatMap(function(c){return c.add}).find(function(a){return a.item===e.item}); e.ad=ad; e.oldLine=ad&&ad.line; e.oldEntry=ad&&ad.en;
      if(e.changes){ Object.assign(e.item,e.changes); if(e.changes.u==='г'){ delete e.item.tap; delete e.item.approx }
        if(ad){ ad.line=Object.assign({},e.oldLine,e.changes); ad.en=Object.assign({},e.oldEntry,{line:ad.line}) } } });
    var gone=saved.filter(function(e){ return !e.changes }).map(function(e){ return e.item });
    if(gone.length) day(date).items=items.filter(function(x){ return gone.indexOf(x)<0 });
    var live=day(date).items, kept=[];
    groups.forEach(function(G){ G.left=G.items.filter(function(x){ return live.indexOf(x)>=0 }); G.left.forEach(function(x){ kept.push(x) }) });
    var c={id:'c'+(++S.seq),add:kept.map(function(x){ return {date:date,item:x,line:{fid:x.fid,q:x.q,u:x.u,g:x.g,name:'',alts:[x.fid]},en:{date:date,sec:x.sec,t:x.t}} }),del:[],undone:false,minus:true,
      msg:window.HappyMealSpeechData.diary_corrections.answer_correct_undo,revert:function(){
      var cur0=day(date).items;
      saved.slice().reverse().forEach(function(e){ var cur=cur0.find(function(x){ return x.id===e.item.id });
        if(!cur){ cur0.splice(Math.min(e.idx<0?cur0.length:e.idx,cur0.length),0,e.item); cur=e.item }
        Object.keys(cur).forEach(function(k){ delete cur[k] }); Object.assign(cur,e.before); if(e.ad){ e.ad.item=cur; e.ad.line=e.oldLine; e.ad.en=e.oldEntry } });
    }};
    S.commits.push(c); touch();
    var C=window.HappyMealSpeechData.diary_followup, h='', sum=0;
    groups.forEach(function(G){
      var f=FOODS[G.fid], name=f?f.n:'', hint=actT(G.left.length?C.minus_card_hint:C.minus_card_gone,{food:name,was:amtShort(G.was),now:amtShort(G.now)});
      if(G.left.length) h+=G.left.map(function(x){ sum+=f&&f.k!=null?f.k*x.g/100:0; return savedFoodRow(S,c.add.find(function(a){ return a.item===x }),c.id) }).join('');
      h+='<p class="mlHint">'+esc(hint)+'</p>';
    });
    return p(esc(heading))+'<div class="chatFoods">'+h+'</div>'+(sum?'<p class="mbSum">'+Math.round(sum)+' ккал</p>':'')+chips([['undo:'+c.id,C.undo]]);
  }
  function diaryFollowup(chat,S,m){
    if(m.inbox||m.dry||m.kind==='photo'||typeof m.text!=='string')return null;
    var C=window.HappyMealSpeechData.diary_followup, t=nrm(m.text).trim().replace(/[.!?,]+$/,'');
    var today=todayISO(), prev=S.diaryFollowup;
    S.diaryFollowup=null;
    var difference=actRx(C.weight_difference).exec(t);
    if(difference){
      var whole=Number(difference[2].replace(',','.')), part=Number(difference[3].replace(',','.'));
      var net=Math.round((whole-part)*100)/100;
      if(!Number.isFinite(net))return null;
      var answer=p(esc(actT(C.weight_difference_answer,{
        whole:difference[2].replace('.',','), part:difference[3].replace('.',','), grams:String(net).replace('.',',')
      })));
      if(net<=0)return answer;
      return answer+withSwap(chat,S,Object.assign({},m,{text:actT(C.weight_with_food,{food:difference[1],grams:net}),calculatedWeight:net}));
    }
    var minusAfter=actRx(C.minus_after).exec(t), minusBefore=!minusAfter&&actRx(C.minus_before).exec(t);
    if(minusAfter||minusBefore){
      var context=actRx(C.minus_context).exec(minusAfter?minusAfter[1]:minusBefore[2]);
      var name=context[2], meal=context[1]&&mealIn(context[1]).mk;
      if(!actRx(C.non_food_prefix).test(name)){
        var delta=Number((minusAfter?minusAfter[2]:minusBefore[1]).replace(',','.'));
        if(!Number.isFinite(delta))return null;
        var target=namedDiaryItem(today,name,meal);
        if(!target){
          S.diaryFollowup={food:name};
          return p(esc(actRx(C.minus_apple).test(name)?C.minus_question_apple:actT(C.minus_question,{food:name})));
        }
        if(!delta)return p(esc(actT(C.minus_done,{grams:fmt(delta)})));
        return minusApply(S,today,target,delta);
      }
    }
    var said=minusSay(S,t,today);
    if(said!=null)return said;
    var many=minusList(S,t,today);
    if(many!=null)return many;
    if(S.ask||S.pend.length||S.offer||S.steps||S.whenAsk||S.bodyAsk)return null;
    if(prev&&prev.food){
      var ate=LIVE&&LIVE.data()&&LIVE.data().ate_amount&&actRx(LIVE.data().ate_amount).exec(t);   // «сварил картошку» — «Скажи, сколько съел ты.» — «съел 200 г», «съел тарелку»
      if(ate) return withSwap(chat,S,Object.assign({},m,{text:prev.food+' '+(/^\d+(?:[.,]\d+)?$/.test(ate[1])?+ate[1].replace(',','.')>=20?ate[1]+' г':ate[1]+' шт':ate[1])+(ate[2]?', '+ate[2].replace(/^[\s,;]*(?:(?:и|а|потом|еще|плюс) )*/,''):'')}));
      var weight=actRx(C.positive_weight).exec(t);
      if(weight&&Number(weight[1].replace(',','.'))>0){
        return withSwap(chat,S,Object.assign({},m,{text:actT(C.weight_with_food,{food:prev.food,grams:weight[1]})}));
      }
    }
    if(prev&&prev.id){
      var times=takeTimes(nrm(SP?SP.prepare(m.text):m.text),new Date());
      if(times.hits.length===1&&!times.dayShift&&!times.hits[0].shift&&!tokensOf(times.text.replace(FILL,' ')).length&&!/\d/.test(times.text)){
        var item=actItems(prev.date).find(function(x){return x.id===prev.id});
        if(item)return diaryItemEdit(S,prev.date,item,{t:times.hits[0].t,tm:1},C.time_updated);
      }
    }
    if(actRx(C.forgot_time).test(t)){
      var last=lastDiaryItem(S);
      if(!last.item)return p(esc(C.forgot_empty));
      S.diaryFollowup={id:last.item.id,date:last.date};
      var food=FOODS[last.item.fid];
      return p(esc(last.item.t&&food?actT(C.forgot_time_answer,{food:food.n,time:last.item.t}):C.forgot_missing_time));
    }
    var repeat=actRx(C.repeat).exec(t);
    if(!repeat||hisSaid(t)||repeat[1]&&actRx(C.reserved_repeat).test(repeat[1]))return null;
    var source=repeat[1]?namedDiaryItem(today,repeat[1]):lastDiaryItem(S).item;
    if(!source){
      if(!repeat[1])return p(esc(C.repeat_empty));
      var dictation=Object.assign({},m,{text:repeat[1]});
      var response=curDate===today?withSwap(chat,S,dictation):atTime({at:new Date().toISOString()},function(){return withSwap(chat,S,dictation)});
      return p(esc(actT(C.repeat_default,{food:repeat[1]})))+response;
    }
    if(writeGuard())return p(esc(hisData().answer_sign_in));
    /* «курица 150 г и рис 200 г», «2 яйца» — «ещё раз»: всё, что записано одним сообщением, а не последняя строка */
    var lastC=repeat[1]?null:S.commits.filter(function(c){ return !c.undone&&c.add.length }).pop(), whole=lastC?lastC.add.filter(function(a){ return day(a.date).items.indexOf(a.item)>=0 }).map(function(a){ return a.item }):[];
    var from=whole.length>1&&whole.indexOf(source)>=0?whole:[source], copies=portionNow(S,from,from.map(function(x){ var y=structuredClone(x); y.id='i'+MealData.id(); return y }),today,m.at);
    copies.forEach(function(y){ day(today).items.push(y) });
    var commit=hisCommit(S,today,copies,{turn:S.turn||0});   // повтор — такая же свежая запись: «ещё столько же» второй раз, «сырая», «нет, 200»
    touch();
    return p(esc(C.repeat_done))+hisRows(copies)+chips([['undo:'+commit.id,C.undo]]);
  }

  // Только распознанный вопрос получает другую формулировку. Исходный текст записи
  // остаётся у обычного обработчика, в том числе при открытом уточнении порции.
  function questionWording(S,m){
    if(S.steps||m.inbox||m.dry||m.kind==='photo'||typeof m.text!=='string') return m;
    var C=window.HappyMealSpeechData.question_wording, original=nrm(m.text).trim().replace(/[?!.…]+$/,'').trim();
    var t=original.replace(actRx(C.lead),'').replace(actRx(C.tail),'').replace(/^а (?=(?:во?|у|много ли) )/,'');
    if(/(?:^| )(?:запиши|записать|если)(?: |$)/.test(t)&&!/^если взять /.test(t)) return m;
    t=t.replace(/^сколько там в /,'сколько в ').replace(actRx(C.unit),'на 100 г').replace(/витамин(\S*) це(?= |$)/,'витамин$1 с').replace(/витамина бэ двенадцать/,'витамина b12');
    t=t.replace(/(\S+) граммах(?= |$)/g,function(phrase,amount){return C.gram_cases[amount]?C.gram_cases[amount]+' г':phrase});
    t=t.replace(/стограммовой порции /,'100 г ').replace(/^(если взять )не всю пачку, а /,'$1');
    var q=S.q, target=null;
    if(q&&q.norm&&actRx(window.HappyMealSpeechData.nutrient_own.source_ask).test(t)) return Object.assign({},m,{normOf:q.norm});
    var ref=actRx(portionData.diary_question.reference).exec(original), key=ref&&substanceOf(ref[1]||ref[2]);
    if(key&&(key!=='kcal'||/(?:^| )(?:в )?(?:нем|ней)(?: |$)/.test(original))){   // «сколько в нём калорий» — о последней записи (05.12.2026)
      var named=q&&q.kind==='info'&&q.parts.length===1&&infoPortion(q.parts[0],q.fid,q.grams);
      var last=!named&&lastAdd(S), fid=named?named.id:last&&last.item.fid;
      if(fid&&FOODS[fid])return Object.assign({},m,{referenceFood:fid,referenceKey:key,referenceGrams:named?named.g:last.item.g});
    }
    if(q&&q.kind==='info'&&actRx(C.empty_product).test(t)) target='бжу '+q.parts[0];
    if(q&&q.kind==='info'&&actRx(C.repeat).test(t)) target=q.word?'сколько '+q.word+' в '+q.parts[0]:'бжу '+q.parts[0];
    if(q&&q.kind==='info'&&/^а в [а-я]+$/.test(original)&&S.pend.length)
      target=(q.word?'сколько '+q.word+' в ':'бжу ')+original.slice(4);
    if(q&&q.kind==='info'){
      var other=/^а (?:что )?по ([а-я]+)$/.exec(t), metric=/^а сколько (?:там )?([а-я]+)$/.exec(t);
      if(other&&!cmpKey(other[1])) target=q.word?'сколько '+q.word+' в '+other[1]:'бжу '+other[1];
      if(metric&&substanceOf(metric[1])) target='сколько '+metric[1]+' в '+q.parts[0];
    }
    if(q&&q.kind==='where'&&q.ids.length===1){
      var source=nutrList().find(function(e){return e.id===q.ids[0]});
      var next=/^а сколько в (.+)$/.exec(t);
      if(source&&next) target='сколько '+source.gen+' в '+next[1];
    }
    if(q&&q.kind==='unitHelp'){
      var unit=window.HappyMealSpeechData.guide_steps.own_unit;
      if(!m.text.includes('?')&&actRx(unit.portion_example).test(t)) target=unit.remember_prefix+t;
    }
    if(q&&q.kind==='dayQuestion'){
      if(/^(?:за вчера скажи калории|а сколько вчера калорий было)$/.test(t)) target='сколько калорий вчера';
      var nextDay=/^а (?:за )?(сегодня|вчера|позавчера)$/.exec(t);
      if(nextDay) target=q.base+' '+nextDay[1];
      var nextPer=q.nutr&&/^а за (неделю|месяц)$/.exec(t); if(nextPer) target=q.base+' за '+nextPer[1];
      if(/^а белка$/.test(t)) target='сколько белка я съел '+q.day;
    }
    if(!target&&!(q&&q.kind==='dayQuestion')){ var bareDay=/^а (?:за )?(вчера|позавчера)$/.exec(t); if(bareDay) target='что я ел '+bareDay[1] }   // «а вчера?» без прошлого вопроса — что записано за тот день (З32, 15.12.2026)
    if(q&&q.kind==='info'&&/^а на \d+ г$/.test(t)) target='сколько '+(q.word||'калорий')+' в '+t.slice(5)+' '+q.parts[0].replace(/ на \d+ г$/,'');
    if(q&&q.kind==='cmp') t=t.replace(/^(а по \S+) как$/,'$1');
    if(q&&q.kind==='cmp') t=t.replace(/^(а по \S+) (?:какая (?:из них )?впереди|сравни их)$/,'$1');
    if(q&&q.kind==='where'){
      var more=actRx(C.more).exec(t);
      if(/^(?:покажи еще источники этого витамина|а еще назови продукты)$/.test(t)) target='а еще?';
      var named=more&&(more[1]||more[2]);
      if(more&&(!named||nutrList().some(function(e){return q.ids.indexOf(e.id)>=0&&e.re.test(named)}))) target='а еще?';
    }
    if(!target){
      for(var i=0;i<C.rewrite.length;i++){
        var rule=C.rewrite[i], rx=actRx(rule[0]);
        var match=rx.exec(t);
        if(match&&!(rule[1]==='сравни $2 по $1'&&!cmpKey(match[1]))){target=t.replace(rx,rule[1]);break}
      }
    }
    if(!target&&!/^если (?!взять )/.test(t)&&!/(?:^| )(?:день|дневнике|сегодня|вчера|цели|норме|неделю|месяц|или|записано|среднем|дней)(?: |$)/.test(t)){
      for(var j=0;j<C.info.length;j++){
        var form=C.info[j], pattern=actRx(form[0]);
        if(!pattern.test(t)) continue;
        var nutrient=t.replace(pattern,form[1]), food=t.replace(pattern,form[2]);
        if(substanceOf(nutrient)){target='сколько '+nutrient+' в '+food;break}
      }
    }
    if(!target&&/^продукты,? в которых много /.test(t))
      target=t.replace(/^продукты,? в которых много /,'где много ').replace(/ на 100 г$/,'');
    if(!target&&t!==original&&/^(?:а много ли |калории в |бжу |калорийность |сравни |по \S+ сравни |где много |продукты богатые |а по |много ли |сколько )/.test(t)) target=t;
    if(target&&/^сколько в /.test(target)){
      var reordered=/^сколько в (.+?) ((?:витамина )?\S+)$/.exec(target);
      if(reordered&&substanceOf(reordered[2])) target='сколько '+reordered[2]+' в '+reordered[1];
    }
    if(target&&/^отчет с /.test(target)){
      var ord=calendarData().ordinals;
      target=target.split(' ').map(function(w){return ord[w]||ord[C.ordinal_end[w]]||w}).join(' ');
    }
    return target?Object.assign({},m,{text:target,questionFollow:q&&q.kind==='dayQuestion',questionReworded:true}):m;
  }

  /* строка вдогонку («это обычный банан») — только к ответу с числами: к «не знаю» она ни к чему */
  function withTail(html,tail){ return tail&&typeof html==='string'&&/\d/.test(html.replace(/<[^>]*>/g,''))?html+tail:html }
  /* «Вчера на ужин борщ» и следом «со сметаной», «и курица 120»: добавка идёт к тому же дню и приёму, а не в «сейчас».
     Названо своё время или приём, прошло больше пяти минут, запись и так за «сейчас» — как обычно (Пр151, 02.01.2027) */
  var NEXT_TO=/^(?:(?:да|ну|а) )?(?:(?:и|плюс)(?: (?:еще|плюс))?|(?:(?:и|еще|плюс) )*со?) \S/,
      NEXT_OWN=/ (?:сейчас|только что|сегодня|вчера|позавчера|завтра|потом|затем|после|позже|перед|назад|утром|днем|вечером|ночью|(?:на |в )?(?:завтрак|обед|ужин|перекус|полдник)[а-я]*|в (?:\d|час|полдень|полночь|половин)[а-я\d:]*|(?:поза?|от)?(?:завтрака|обеда|ужина)л[аи]?|\d{1,2}:\d\d) /;
  function sameMeal(S,m){
    if(NEST||m.kind==='photo'||typeof m.text!=='string'||S.ask||S.pend.length||S.offer||S.steps) return null;
    var t=nrm(m.heard||m.text).replace(/[,;.!…]+/g,' ').replace(/\s+/g,' ').trim(); if(!NEXT_TO.test(t)||NEXT_OWN.test(' '+t+' ')||/\?/.test(t)||asksIn(t)) return null;
    var c=S.commits.filter(function(c){ return !c.undone&&onPlace(c).length }).pop(), now=m.at?new Date(m.at):new Date(); if(!c||(c.turn||0)<(S.turn||0)||!c.at||+now-Math.max(c.at,S.nextAt||0)>LIVE.soon) return null;
    var z=onPlace(c), a=z[z.length-1], tm=/^(\d\d):(\d\d)$/.exec(a.item.t||''); if(!tm||z.some(function(b){ return b.date!==a.date||b.item.sec!==a.item.sec })) return null;
    if(a.date===todayISO()&&Math.abs(tm[1]*60+ +tm[2]-now.getHours()*60-now.getMinutes())<=30) return null;
    if(!isFood(t.replace(/^(?:(?:да|ну|а|и|еще|плюс|со?) )+/,''))) return null;
    S.nextAt=+now;   // у добавки время того приёма, а «только что» считаем от самих слов
    return {at:a.date+'T'+a.item.t+':00',calendarMeal:a.item.sec};
  }
  /* «Не завтракал, курица 120», «вчера не ужинал, яблоко»: пропущенный приём и его день к еде не относятся (Пр157, 02.01.2027) */
  var SKIP_MEAL='(?:(?:я|мы|а|ну|сегодня|вчера|еще|пока|так и|снова|опять) )*',
      SKIPPED=new RegExp('^'+SKIP_MEAL+'(?:не '+SKIP_MEAL+'(?:позавтракал|завтракал|пообедал|обедал|поужинал|ужинал|полдничал)[аи]?|(?:завтрака|обеда|ужина|полдника) (?:сегодня |вчера )?не было|без (?:завтрака|обеда|ужина|полдника)(?=[,;.])|(?:завтрак|обед|ужин|полдник) (?:я )?пропустил[аи]?|пропустил[аи]? (?:завтрак|обед|ужин|полдник))(?: (?:сегодня|вчера|еще|пока))*\\s*(?:[,;.]\\s*|\\s)(?:(?:но|а|зато|и) )?(?=\\S)');
  function skippedMeal(m){
    if(m.liveDone||m.inbox||m.dry||m.kind==='photo'||typeof m.text!=='string'||/\?/.test(m.text)) return m;
    var t=nrm(m.text).replace(/\s+/g,' ').trim(), rest=t.replace(SKIPPED,'');
    if(rest===t) rest=t.replace(/[,;.]\s*(?:а |но |и )?(?:поза)?вчера (?:\S+ ){1,3}не (?:съ)?(?:ел|ела|ели)$/,'').replace(/^(?:поза)?вчера (?:\S+ ){0,3}не (?:съ)?(?:ел|ела|ели)(?: \S+)?[,;.]\s*(?:а |но |зато )?(?=\S)/,'');   // «рис 150, вчера хлеб не ел»: «вчера» — о хлебе
    if(rest===t||asksIn(rest)||!isFood(rest)) return m;
    return Object.assign({},m,{text:rest,heard:rest});
  }
  function replyPart(chat,m){
    boot(); m=skippedMeal(m); meatMode(m,state(chat));
    if(LIVE&&!m.liveDone&&typeof m.text==='string'){
      var LS=state(chat); LS.said=m.heard||m.text;
      CD=m.inbox||m.dry?null:lastDay(LS,nrm(m.text).trim().replace(/[?!.,…\s]+$/,''));
      var sure=!m.inbox&&!m.dry&&!LS.steps&&knowSaid(m), lt=sure&&HappyKnowledge.find(sure,true)?{text:m.text}:liveTurn(chat,LS,m);   // вопрос из базы слово в слово — не рассказ и не поправка
      if(lt&&lt.topic&&!m.inbox) LS.topic={id:m.id,text:lt.topic};
      if(lt&&lt.html!=null){ if(!m.inbox){ LS.turn=(LS.turn||0)+1; LS.q=lt.q||null } return withTail(lt.html,lt.tail) }
      if(lt&&lt.after!=null){ var la=replyPart(chat,Object.assign({},m,{liveDone:true})); var lq=LS.ask&&LS.ask.q&&LS.ask.q.line; return typeof la==='string'&&!m.inbox&&lq&&lq.ask==='pick'?la+lt.after:la }
      var nx=m.inbox||m.dry?null:sameMeal(LS,m); if(nx) m=Object.assign({},m,nx);
      if(lt){ m=Object.assign({},m,{text:lt.text,heard:m.heard||m.text,liveDone:true,comp:!!lt.comp},lt.late?{sorts:null}:null); if(lt.lead||lt.tail) return (lt.lead||'')+withTail(replyPart(chat,m),lt.tail) }
    }
    if(!m.inbox) state(chat).sorts=m.sorts||null;
    /* висит «Записать так?», а человек спрашивает другое («открыть цели», «цели», «где мой обед», «сколько сахара сегодня», «а вчера?») —
       предложение снимаем, фраза идёт как обычная; иначе она становилась едой вместо предложенного блюда (сверка З32, 15.12.2026) */
    var S0=state(chat);
    if(S0.offer&&!m.inbox&&!m.dry&&m.kind!=='photo'&&typeof m.text==='string'){
      var b0=nrm(m.text).trim().replace(/[?!.,…\s]+$/,'').replace(/\s+/g,' '), H0=helpData();
      if(!/\d/.test(b0)&&(H0&&H0.not_food&&new RegExp(H0.not_food).test(b0)||/^(?:а\s+)?(?:сколько|что я|что у меня|где|какой|какая|какие|покажи|открой|открыть)(?:\s|$)/.test(b0)||/^а (?:за )?(?:вчера|позавчера)$/.test(b0))) S0.offer=null;
    }
    m=diaryWording(state(chat),questionWording(state(chat),m));
    var S=state(chat), h, st, prevQ=S.q||null, previousJoke=S.joke;
    if(!m.inbox&&!m.dry){ S.q=null; QSET=null }
    LIBQ=!m.inbox&&!m.dry&&typeof m.text==='string'?nrm(m.text).trim().replace(/[?!.…\s]+$/,'').replace(/[?!,:]/g,' ').replace(/\s+/g,' '):'';
    if(SP) SP.on(true);
    try{
      if(S.clearWords&&!m.inbox&&!m.dry){
        var cleared=MealBotWords.answerClear(S,m.kind==='photo'?'':m.text||'');
        if(cleared) return cleared;
      }
      if(!m.inbox&&!m.dry&&m.kind!=='photo'&&typeof m.text==='string') st=removeCoffeeSugar(S,m);
      if(st==null&&!m.inbox&&!m.dry&&m.kind!=='photo'&&typeof m.text==='string'){ st=healthReply(chat,S,m); if(st==null&&!m.eaten&&!S.steps) st=knowExact(S,m); if(st!=null) S.final=m.id }
      if(st==null&&!m.inbox&&!m.dry&&!m.eaten&&m.kind!=='photo'&&typeof m.text==='string'){
        var wording=window.HappyMealSpeechData.question_wording, query=nrm(m.text).trim().replace(/[?!.…]+$/,'');
        var weekly=actRx(wording.weekly).exec(query), mine=actRx(wording.my_food).exec(query);
        if(S.steps&&S.steps.id==='goals'&&S.steps.v._said&&actRx(wording.past_weight).test(query)) st=bodyPast(query);
        else if(weekly) st=reviewAsk(wording.overview+weekly[1]);
        else if(actRx(wording.count_today).test(query)) st=p(esc(wording.count_text)+actItems(todayISO()).length+'.');
        else if(mine&&!S.steps){
          var mealW=/^(завтрак|обед|ужин|перекус)$/.test(mine[1])&&mealIn(mine[1]).mk;   // «где мой обед» — показать приём (З32, 15.12.2026)
          if(mealW){ var mealDay=curDate, inMeal=actItems(mealDay).filter(function(item){ return item.sec===mealW });
            if(!inMeal.length&&new Date().getHours()<6){ var nightDay=hisIso(-1), nightMeal=actItems(nightDay).filter(function(item){ return item.sec===mealW }); if(nightMeal.length){ mealDay=nightDay; inMeal=nightMeal } }   // ночью обед ушёл во вчера
            st=inMeal.length?p('«'+esc(hisSecName(mealW))+'»'+(mealDay!==todayISO()?' '+esc(hisWhen(mealDay)):''))+hisRows(inMeal):p(esc(actT(hisData().answer_no_source_meal,{When:'Сегодня',when:'сегодня',meal:hisSecName(mealW)}))) }
          if(!st) st=appHelp(m.text,true);
          if(!st){
            var entry=namedDiaryItem(todayISO(),mine[1]);
            if(entry) st=p('«'+esc(hisSecName(entry.sec))+'»')+hisRows([entry]);
            else if(isFood(mine[1])) st=p(esc(wording.my_missing));
          }
        }
        else if(!S.steps&&actRx(wording.target_weight).test(query)) st=targetWeightInfo();
        else if(S.steps&&S.steps.id==='goals'&&actRx(wording.target_weight).test(query)) st=p(esc(S.steps.v.target?actT(wording.target_wizard_has,{kg:fmt(S.steps.v.target)}):wording.target_wizard_later));   // в мастере целей (З32, 15.12.2026)
        else if(!S.steps&&!S.pend.length&&!S.offer&&!S.ask&&actRx(wording.goal_save).test(query)) st=p(esc(goalNum('k')>0?actT(wording.goal_saved,{kcal:fmt(goalNum('k'))}):wording.no_draft));
        else if(!S.steps&&actRx(wording.goal_labels).test(query)) st=goalInfo();
        if(!st) st=appHelp(m.text,true);
        if(st&&S.steps) delete S.steps.change;
        if(!st&&!S.steps) st=appAct(S,m.text,true);
        if(st&&S.steps) st+=MealBotSteps.again(S);
      }
      if(st==null&&SP&&!m.inbox&&!m.dry&&m.kind!=='photo'&&typeof m.text==='string'&&!S.ask&&!S.pend.length&&!S.offer&&!S.steps){
        var spoken=storyText(m.text);
        if(spoken!==m.text)m=Object.assign({},m,{text:spoken,storyOriginal:m.text});
      }
      /* «встал в шесть, в семь кофе, вечером устал» — еда сюда, про остальное сказать, где это отмечают (карта ситуаций 123, 124, 191) */
      var liveTail='';
      if(st==null&&!m.dry&&!S.steps){ var as=liveAside(m);
        if(as&&as.soon.length&&!m.inbox) S.soon={food:as.soon.join(', '),at:m.at?+new Date(m.at):Date.now()};
        if(as&&as.text){ liveTail=liveAsideHTML(as); m=Object.assign({},m,{text:as.text,wake:as.wake,woke:as.woke}) }
        else if(as&&!S.ask&&!S.pend.length&&!S.offer) st=liveAsideHTML(as) }
      if(st==null&&prevQ&&prevQ.kind==='eatenDay'&&S.pend.length&&!m.inbox&&!m.dry&&m.kind!=='photo'){
        st=followAsk(prevQ,m.text);
        if(st!=null&&S.ask) st+=askHTML(S);
      }
      if(st==null&&!m.inbox&&!m.dry&&m.kind!=='photo'&&typeof m.text==='string'&&(S.ask||S.pend.length||S.offer||S.steps&&S.steps.id==='unit')){ var beforeTurn=S.turn||0;S.turn=beforeTurn+1;st=infoReply(S,m.text); if(st!=null){ if(S.ask)st+=askHTML(S);if(S.steps&&S.steps.id==='unit')st+=MealBotSteps.again(S) } else { var askQ=S.ask&&S.ask.q, askList=askQ&&inlinePhrase(S,askQ); st=dialogueAnswer(S,m.text,m); if(st===''&&askList&&m.id) st=listReply(S,askQ.phraseId,m.id,askQ.line.fid&&S.pend.indexOf(askQ)<0?[askQ.line]:null,'Записал') }if(st==null)S.turn=beforeTurn }
      /* «запиши обед», «на обед» без еды → «Что было на обед?»; следующая фраза — в этот приём того же дня (08.12.2026, пачка «обед», словарь dialogue_answers.meal_wait_*) */
      if(st==null&&!m.inbox&&!m.dry&&m.kind!=='photo'&&typeof m.text==='string'){ var mw=mealWait(S,m); if(mw&&mw.html!=null) st=mw.html; else if(mw&&mw.text) m=Object.assign({},m,{text:mw.text}) }
      /* Meal 34 · приветствия и простые реплики — словарь small_talk (решение Астамура 05.12.2026): «привет» → «Привет! Что запишем?»,
         «спасибо» → «Пожалуйста!», «пока» → «Пока!»; приветствие в начале диктовки срезается и идёт первым в ответе, «спасибо»/«пока» в конце — молча */
      var talkLead='';
      if(st==null&&m.kind!=='photo'&&typeof m.text==='string'){ var tk=smallTalk(S,m,m.storyOriginal);
        if(tk&&tk.html!=null) st=tk.html;
        else if(tk&&tk.text){ talkLead=tk.lead||''; m=Object.assign({},m,{text:tk.text,thanks:/спасибо/.test(nrm(m.text))}) } }
      if(st==null){
        var turn=S.turn||0;
        st=diaryFollowup(chat,S,m);
        if(st!=null&&S.turn===turn)S.turn=turn+1;
      }
      if(st==null)st=calendarResume(chat,S,m);
      if(st==null)st=nightReply(S,m);
      /* замер тела — раньше шагов: «мой вес 80, талия 82» не уходит в мастер целей; посреди вопросов мастера замер записывается, и вопрос повторяется (один вес — ответ мастеру) */
      if(st==null&&!m.inbox&&!m.dry&&m.kind!=='photo'&&typeof m.text==='string'&&!(typeof MealBotSteps!=='undefined'&&MealBotSteps.active(S))){ var cn=canAct(m.text); if(cn&&cn.html!=null) st=cn.html; else if(cn&&cn.text) m=Object.assign({},m,{text:cn.text}) }   // «ты можешь …?» — умение или просьба
      if(st==null&&prevQ&&prevQ.savedMeasure!=null&&!m.inbox&&!m.dry&&m.kind!=='photo'&&
         !S.pend.length&&(S.commits||[]).length===prevQ.commits&&actRx(bodyData().past.undo_saved).test(LIBQ))
        st=actTap(S,['act','undo',String(prevQ.savedMeasure)]);
      if(st==null&&prevQ&&!m.inbox&&!m.dry&&m.kind!=='photo'&&!S.pend.length&&!(typeof MealBotSteps!=='undefined'&&MealBotSteps.active(S))) st=followAsk(prevQ,m.text);   // «а по белку?» — к прошлому вопросу (28.11.2026)
      var bsp=st==null&&!m.inbox&&!m.dry&&m.kind!=='photo'&&typeof m.text==='string'&&!S.bodyAsk?bodySplit(m.text):null;
      /* Meal 34.45 · диктовка из очереди (шорткат «Еда», навык): замер тоже пишется в «Замеры тела» (Астамур 01.12.2026) */
      if(st==null&&m.inbox&&m.kind!=='photo'&&typeof m.text==='string'){
        var bsI=!S.bodyAsk?bodySplit(m.text):null, sb=bodyInbox(S,m,bsI?bsI.body:m.text);   // «талия 83 см и банан 110 г» — замер и еда
        if(sb!=null&&bsI&&bsI.rest){ var restM=Object.assign({},m,{text:bsI.rest}); st=typeof sb==='string'?sb+withSwap(chat,S,restM):sb }
        else if(sb!=null) st=sb }
      if(bsp){ st=bodyAct(S,bsp.body); if(st!=null&&bsp.rest){ st+=withSwap(chat,S,Object.assign({},m,{text:bsp.rest})) } else if(st==null) bsp=null }
      if(st==null&&!m.inbox&&!m.dry&&m.kind!=='photo'&&typeof m.text==='string'){ st=bodyAct(S,m.text); if(st!=null&&typeof MealBotSteps!=='undefined'&&MealBotSteps.active(S)) st+=MealBotSteps.again(S) }
      if(st==null) st=steps(chat,S,m);
      if(S.closedChoice&&S.steps)S.closedChoice=null;
      if(st==null)st=closedChoiceReply(S,m);
      if(st!=null) h=st;
      else { h=withSwap(chat,S,m); if(typeof MealBotSteps!=='undefined'&&MealBotSteps.active(S)&&!m.inbox) h+=MealBotSteps.again(S) }
      if(talkLead&&typeof h==='string') h=p(esc(talkLead))+h;
      if(liveTail&&typeof h==='string') h+=liveTail;
    } finally { if(SP) SP.on(false) }
    if(!m.inbox&&!m.dry){
      var dayQuestion=/^(сколько (?:калорий|белка) я съел|что я ел) (сегодня|вчера|позавчера)$/.exec(nrm(m.text).trim().replace(/[?!.]+$/,''));
      if(dayQuestion&&!S.pend.length) QSET={kind:'dayQuestion',base:dayQuestion[1],day:dayQuestion[2]};
      S.q=QSET; QSET=null;
      if(previousJoke&&S.joke===previousJoke)S.joke=0;
    }
    syncLines(chat);
    if(typeof MealInbox!=='undefined') MealInbox.settle();
    return h;
  }
  /* Справочные вопросы о еде (Астамур 05.12.2026 «да», вместо второго коммита Codex З19): норма вещества, вес одной штуки,
     глютен и гликемический индекс, во сколько был приём пищи, сколько воды выпито. Ответ — только из базы и дневника,
     в дневник ничего не идёт и в «список недостающего» тоже (это не нехватка продукта). Слова вопросов — в словаре (food_facts). */
  function foodFacts(S,t){
    var C=(window.HappyMealSpeechData||{}).food_facts; if(!C) return null;
    var HINT='<p class="mlHint">Это справка. В дневник ничего не записал.</p>';
    if(actRx(C.gluten).test(t)) return p(esc(C.no_gluten))+HINT;
    if(actRx(C.insulin).test(t)) return p(esc(C.no_insulin))+HINT;
    if(actRx(C.index).test(t)) return p(esc(C.no_index))+HINT;
    if(actRx(C.water).test(t)) return factWater(C,t);
    var mt=actRx(C.meal_time).exec(t); if(mt) return factMealTime(C,mt);
    if(actRx(C.last_meal).test(t)) return factMealTime(C,null);
    var n=actRx(C.norm).exec(t), word=n&&(n[1]||n[2]||n[3]||n[4]||'').trim();
    if(word&&!actRx(C.norm_skip).test(word)){ var nr=factNorm(C,word); if(nr) return nr }
    var w=actRx(C.weight).exec(t); if(w) return factWeight((w[1]||w[2]||w[3]||'').trim())+HINT;
    return null;
  }
  function factDate(t){ return /(^| )вчера( |$)/.test(t)?hisIso(-1):curDate }
  function factWhen(iso){ return iso===todayISO()?'Сегодня':iso===hisIso(-1)&&curDate===todayISO()?'Вчера':cap(hisWhen(iso)) }
  function factWater(C,t,on){
    var iso=on||factDate(t), rx=actRx(C.water_food), ml=0, n=0;
    actItems(iso).forEach(function(x){ var f=FOODS[x.fid]; if(f&&rx.test(nrm(f.n))&&x.g>0){ ml+=x.g; n++ } });
    if(!n) return p(esc(factWhen(iso))+' воды в дневнике нет.')+'<p class="mlHint">'+esc(C.water_hint)+'</p>';
    return p(esc(factWhen(iso))+' по дневнику воды — <b>'+(ml>=1000?fmt(Math.round(ml/100)/10)+' л':fmt(Math.round(ml))+' мл')+'</b>.')+'<p class="mlHint">Считаю только записи воды, без чая, кофе и других напитков. В дневник ничего не записал.</p>';
  }
  function factMealTime(C,mt,on){
    var iso=on?on.iso:mt?factDate((mt[1]||'')+' '+(mt[3]||'')):curDate, items=actItems(iso), when=factWhen(iso);
    if(!mt&&!on){
      var timed=items.filter(function(x){ return x.t }).sort(function(a,b){ return String(a.t).localeCompare(String(b.t)) });
      if(!timed.length) return p(items.length?when+' еда записана без времени.':when+' в дневнике пока ничего нет.');
      var last=timed[timed.length-1];
      return p(when+' последняя запись — в <b>'+esc(last.t)+'</b>.')+hisRows(timed.filter(function(x){ return x.t===last.t }));
    }
    var noun=on?'':C.meal_nouns[mt[2].replace(/^по/,'').replace(/(ал|ил)$/,'')]||'завтрак', sk=on?on.sec:mealIn(noun).mk, name=hisSecName(sk);
    var list=items.filter(function(x){ return x.sec===sk });
    if(!list.length) return p(esc(when)+' «'+esc(name)+'» в дневнике не записан.');
    var times=Array.from(new Set(list.map(function(x){ return x.t }).filter(Boolean))).sort();
    if(!times.length) return p(esc(when)+' «'+esc(name)+'» записан без времени.')+hisRows(list);
    return p(esc(when)+' «'+esc(name)+'» — в <b>'+esc(times.join(', '))+'</b>.')+hisRows(list);
  }
  function factNorm(C,word){
    var e=nutrList().filter(function(x){ return x.re.test(' '+word+' ') })[0]; if(!e) return null;
    var m=nutrMeta(e.id); if(!m) return null;
    var head='<b>'+esc(e.title)+'</b>';
    if(!m.norm) return p(head+': общей нормы в день в Meal нет.')+p(esc(normNote(C)));
    var t=head+(m.lim?': не больше ':': норма в день — ')+fmt(m.norm)+' '+esc(m.u)+(m.own?' (твоя цель).':normFor()+'.');
    try{ var d=typeof jrCompute==='function'?jrCompute({a:curDate,b:curDate}):null;
      if(d&&!d.empty){ var v=nutrGot(d,e.id).v;
        if(v!=null) t+=' '+(curDate===todayISO()?'Сегодня':'За этот день')+' по дневнику — '+nutrNum(v)+' '+esc(m.u)+' ('+Math.round(v/m.norm*100)+' %).' } }catch(x){}
    return p(t)+p(esc(normNote(C)))+'<p class="mlHint">В дневник ничего не записал.</p>';
  }
  function factWeight(txt){
    var u; FILLOK=true; try{ u=understand(SP?SP.prepare(txt):txt) }catch(e){ u=null } finally{ FILLOK=false }   // обычный вариант из словаря, как при записи: «ложка сахара» — белый сахар
    var l=u&&u.lines.length===1?u.lines[0]:null, id=l&&(l.fid||(l.ask==='pick'&&!l.noAuto?l.alts[0]:null));
    if(!id||!FOODS[id]) return notSure(txt);
    var f=FOODS[id], q=1, un=defUnit(f), g;
    if(l.explicit&&l.u&&l.u!=='г'&&l.u!=='мл'){ q=l.q>0?l.q:1; un=l.u }
    g=un==='г'||un==='мл'?0:gramsFor(id,q,un);
    if(!(g>0)) return p(esc(f.n)+(l.explicit&&l.u&&l.u!=='г'&&l.u!=='мл'?': в базе нет веса меры «'+esc(l.u)+'».':': в базе нет веса одной штуки.'));
    return p(esc(f.n)+', '+fmt(q)+' '+esc(uLab(id,q,un))+' — в среднем <b>'+fmt(Math.round(g))+' г</b>.');
  }
  /* ответ «да» или свои граммы на предложение по диктовке шортката — тоже в момент той диктовки */
  function handle(chat,S,m){
    var at=m.at||(S.offer&&S.offer.at&&m.kind!=='photo'&&!m.inbox?S.offer.at:null);
    return at?atTime({at:at},function(){ return handle0(chat,S,m) }):handle0(chat,S,m);
  }
  function handle0(chat,S,m){
    SHUN=S.avoid&&S.avoid.check&&S.avoid.date===todayISO()?S.avoid.nots:[];
    if(SP&&(m.inbox||m.dry)&&m.kind!=='photo'&&typeof m.text==='string'){
      var cleaned=storyText(m.text);
      if(cleaned!==m.text)m=Object.assign({},m,{text:cleaned,storyOriginal:m.text});
    }
    var raw=m.kind==='photo'?m.det:m.text;
    if(!NEST&&!m.inbox&&!m.dry&&m.kind!=='photo'&&!m.dialogueCounted) S.turn=(S.turn||0)+1;   // счёт сообщений человека в диалоге
    /* Meal 33.9: живая речь → понятный разбору вид (числа словами, диапазон, «полбанана», поправки, пустышки, другие названия) */
    var asked=/\?\s*$/.test(String(raw).trim());
    if(m.inbox&&m.kind!=='photo'){
      var direct=unsupportedRequest(canData(),nrm(raw).trim().replace(/[?!.…]+$/,''));
      if(direct)return m.dry?{dry:1,clean:true,n:0}:direct;
    }
    if(m.normOf&&m.kind!=='photo'&&!m.inbox&&!m.dry&&!NEST){ var ns=nutrNormSource(m.normOf); if(ns) return ns }   // «откуда эта норма» после ответа о веществах (22.12.2026)
    /* Amurio Meal 34.74 · «почему у меня 2520 калорий», «откуда 157 г белка», «а источник?» — ответы из данных целей (bot-why.js, Астамур 08.12.2026) */
    if(m.kind!=='photo'&&!m.inbox&&!m.dry&&!NEST&&typeof MealBotWhy!=='undefined'){ var wy=MealBotWhy.say(S,raw); if(wy) return wy }
    /* «чего не хватает в моём рационе», «хватает ли меди», «дефицит железа», «много ли я ем соли», «чего у меня больше нормы» — из дневника (22.12.2026) */
    if(m.kind!=='photo'&&!m.inbox&&!m.dry&&!NEST){ var own=nutrOwn(raw), ownH=own&&nutrReply(own); if(ownH) return ownH }
    /* «бета-каротин это витамин A?», «K1 и K2 одно и то же?», «льняное масло заменит рыбу по омега-3?» — что во что превращается (22.12.2026) */
    if(m.kind!=='photo'&&!m.inbox&&!m.dry&&!NEST){ var fa=formAsk(raw); if(fa) return fa }
    /* Meal · новые умения бота пачками (bot-more-*.js, решение Астамура 19.12.2026): модуль узнаёт свою фразу (match) и отвечает (run); не его — null, разбор идёт дальше */
    if(m.kind!=='photo'&&!m.inbox&&!m.dry&&!NEST&&window.MealBotMore){ for(var mi=0;mi<MealBotMore.length;mi++){ var md=MealBotMore[mi], ma=null; try{ ma=md.match(raw) }catch(e){ ma=null } if(!ma) continue; var mh=md.run(ma,chat,S,raw,MORE_API); if(mh) return mh+(S.pend.length?askHTML(S):'') } }
    if(m.kind!=='photo'&&!m.inbox&&!m.dry&&!NEST){
      var question=nrm(raw).trim().replace(/[?!.]+$/,''), wording=window.HappyMealSpeechData.question_wording;
      var oa=oilAsk(S,raw); if(oa) return oa;   // вопросы о масле для жарки (08.12.2026)
      var fact=foodFacts(S,question); if(fact) return fact;
      if(actRx(portionData.diary_question.causal).test(question))
        return tipAsk(raw)||knowAsk(raw)||deferred('вопрос о приготовлении');
      if(actRx(wording.empty_product).test(question)) return notSure(question);
      if(actRx(wording.except_source).test(question)){
        var except=actRx(portionData.diary_question.excluded).exec(question);
        var group=except&&portionData.diary_question.groups.find(function(pair){return actRx(pair[0]).test(except[2]||except[3])});
        var sources=group&&whereAsk('где много '+(except[1]||except[4]),group[1]);
        return sources||deferred('вопрос о питании');
      }
      var remaining=actRx(portionData.diary_question.remaining).exec(question);
      if(remaining&&!goalKey(remaining[1])){
        var nutrient=nutrList().find(function(e){return e.re.test(remaining[1])});
        if(nutrient){
          var summary=jrCompute({a:curDate,b:curDate}), meta=nutrMeta(nutrient.id);
          if(!summary||summary.empty)return p('За сегодня пока ничего не записано.'+(meta&&meta.norm>0?' '+esc(nutrient.title)+': до '+(meta.own?'твоей цели':'общего ориентира для здоровых взрослых')+' — все '+fmt(meta.norm)+' '+esc(meta.u)+'.':''));   // пустой день — вся норма (З32 N156, 15.12.2026)
          var gotLeft=nutrGot(summary,nutrient.id), value=gotLeft.v;
          if(value!=null&&meta&&meta.norm>0&&!gotLeft.miss)
            return p(esc(nutrient.title)+': до '+(meta.own?'твоей цели':'общего ориентира для здоровых взрослых')+' осталось '+fmt(Math.max(0,meta.norm-value))+' '+esc(meta.u)+'.');
          return nutrAsk('сколько '+remaining[1]+' сегодня')
        }
      }
      if(actRx(portionData.diary_question.meal_time).test(question)) return deferred('вопрос о времени приёма пищи');
      if(m.referenceFood){
        var detail=productInfo('',m.referenceKey,m.referenceFood,m.referenceGrams);
        if(detail) QSET={kind:'info',parts:[FOODS[m.referenceFood].n],key:m.referenceKey,fid:m.referenceFood,grams:m.referenceGrams};
        return detail||notSure(question)
      }
      /* «что я ел на обед», «сколько калорий я съел на ужин» — только этот приём; перекус тоже (08.12.2026, пачка «обед»: раньше прямой вопрос давал весь день) */
      var mealQuery=/^(что я ел|сколько калорий я съел) (?:(сегодня|вчера) )?на (завтрак|обед|ужин|перекус)$/.exec(question);
      if(mealQuery){
        var date=mealQuery[2]==='вчера'?hisIso(-1):curDate, section=mealIn(mealQuery[3]).mk;
        var entries=actItems(date).filter(function(item){return item.sec===section});
        if(entries.length&&mealQuery[1]!=='что я ел'){ var ms=sumOf(entries); return p('«'+esc(hisSecName(section))+'» '+esc(hisWhen(date))+': <b>'+Math.round(ms.k)+' ккал</b>')+'<p class="mbSum">Б '+fmt(ms.p)+' г · Ж '+fmt(ms.f)+' г · У '+fmt(ms.c)+' г · записей: '+entries.length+'</p>' }
        if(entries.length) return p('«'+esc(hisSecName(section))+'»')+hisRows(entries);
        return p(esc(actT(hisData().answer_no_source_meal,{When:cap(hisWhen(date)),when:hisWhen(date),meal:hisSecName(section)})));
      }
      var past=/^(сколько калорий я съел|что я ел) (вчера|позавчера)$/.exec(question);
      if(past&&m.questionFollow) return actDay(hisIso(past[2]==='вчера'?-1:-2),past[1]!=='что я ел');
      if(m.questionReworded&&/^(?:сколько калорий я съел|что я ел) в /.test(question)){
        var weekday=actPast(question);if(weekday) return weekday;
      }
      var clarification=/^сколько (.+?) в (.+?), в (?:самом )?сыре$/.exec(question);
      if(clarification&&substanceOf(clarification[1])){
        var cheese=clarification[2].replace(/^(?:ста граммах|100 г) /,'');
        var calcium=productInfo(cheese,substanceOf(clarification[1]));
        if(calcium) QSET={kind:'info',parts:[cheese],word:clarification[1],key:substanceOf(clarification[1])};
        return calcium||notSure(cheese);
      }
      var single=/^сколько (.+?) в ([^,?]+)$/.exec(question);
      if(single&&(m.questionReworded||substanceOf(single[1])==='caf')&&!/(?:^| )(?:и|или|дневнике|день|неделю|среднем)(?: |$)/.test(single[2])){
        var key=substanceOf(single[1]);
        if(key){
          var result=productInfo(SP?SP.prepare(single[2]):single[2],key);
          if(result) QSET={kind:'info',parts:[single[2]],key:key,word:single[1]};
          return result||notSure(single[2]);
        }
        if(m.questionReworded) return deferred('вопрос о питании');
      }
      if(m.questionReworded&&/^сколько мне осталось /.test(question)){
        var metric=goalKey(question.split(' ')[3]);
        return metric?goalLeft(metric):nutrAsk(question+' сегодня')||deferred('вопрос о питании');
      }
      if(m.questionReworded&&question==='какая у меня цель по калориям') return goalInfo();
      if(/^(?:железо|железо что это здесь)$/.test(question)) return whereAsk('где много железа');
      if(actRx(wording.flavour).test(question)&&/чего (?:ему )?не хватает/.test(question))
        return tipAsk(raw)||knowAsk(raw)||deferred('вопрос о питании');
    }
    if(m.kind!=='photo'&&!m.inbox&&!m.dry&&!NEST){ var jk=jokeAsk(S,raw); if(jk) return jk }   // «расскажи анекдот» — кулинарный анекдот из словаря, без ИИ (26.11.2026)
    /* Meal 34 · личные слова человека: «пышка — это пончик», «я так называю», «мои слова», «забудь пышку» (bot-words.js, 27.11.2026); из шортката не запоминаю */
    if(!NEST&&m.kind!=='photo'&&typeof MealBotWords!=='undefined'){ var wd=MealBotWords.say(chat,S,raw,m);
      if(wd){ if(m.dry) return {dry:1,clean:true,n:0}; if(wd.rerun){ NEST++; var rh; try{ rh=handle0(chat,S,Object.assign({},m,{text:wd.rerun})) } finally { NEST-- } return wd.html+rh } return wd.html+(S.pend.length&&!m.inbox?askHTML(S):'') } }
    if(!NEST&&!m.inbox&&!m.dry&&m.kind!=='photo'&&typeof MealBotMine!=='undefined'){ var mn=MealBotMine.say(chat,S,raw); if(mn) return mn+(S.pend.length?askHTML(S):'') }   // Meal 34 · счётчик голосом, «мои счётчики», правка и удаление своего продукта (bot-mine.js, 24.11.2026)
    var ownAsked=typeof MealOwnProduct!=='undefined'&&MealOwnProduct.request(m.text);
    if(!NEST&&!m.inbox&&!m.dry&&m.kind!=='photo'&&!prepped&&!(ownAsked&&(ownAsked.how||ownAsked.dish))&&appAsked(m.text)){ var hq=appHelp(m.text); if(hq) return hq+(S.pend.length?askHTML(S):'') }   // «что ты умеешь», «где журнал» — справка раньше команд и «этого я пока не знаю» (23.12.2026); «как добавить свой продукт» отвечает ниже: заводит прямо в чате
    if(m.kind!=='photo'&&!m.inbox&&!m.eaten&&!m.dry&&!NEST){ var kitchen=knowAsk(raw,true); if(kitchen) return kitchen }
    if(m.kind!=='photo'&&!m.inbox&&!m.dry&&!NEST){ var ls=leastAsk(raw); if(ls) return ls; var fa=fullAsk(raw); if(fa) return fa; var cq=compareAsk(raw); if(cq) return cq; var rv=reviewAsk(raw); if(rv) return rv }   // «сравни гречку и рис», «где больше кальция: в X или Y» (27.11.2026)
    if(m.kind!=='photo'&&!m.inbox&&!m.dry&&!NEST&&!(habitAsk(m.heard||raw)&&!/(^|\s)(где|в ч[её]м|каких|какие)(\s|$)/.test(raw))){ var wh=whereAsk(raw); if(wh) return wh }   // «где много железа» — обычные источники из словаря, числа из базы
    if(m.kind!=='photo'&&!m.inbox&&!m.dry&&!NEST){ var sw=swapAsk(raw); if(sw) return sw }   // «чем заменить муку в сырниках» — замена из справочника
    if(m.kind!=='photo'&&!m.inbox&&!m.dry&&!NEST){ var tq=tipAsk(raw); if(tq) return tq }   // «когда солить рис» — кулинарный приём
    if(m.kind!=='photo'&&!m.inbox&&!m.dry&&!NEST){ var rq=rcpAsk(S,raw); if(rq) return rq }   // «рецепт плова» — рецепт из готового, а не «готовка на несколько человек»
    if(m.kind!=='photo'&&!m.inbox&&!m.dry&&!NEST){ var adv=advice(S,raw)||(m.heard&&m.heard!==raw?advice(S,m.heard):null); if(adv) return advLead(raw)+adv }   // «что съесть перед тренировкой» — совет из справочника, под ним блюда
    if(m.kind!=='photo'&&!m.inbox&&!m.dry&&!NEST){ var ad=adviceAsk(raw,m.haiku); if(ad) return ad }   // «сколько соли в день», «можно ли есть на ночь» — общий совет из справочника   // совет блюда — раньше «рецепт = готовка»
    if(m.kind!=='photo'&&!m.inbox&&!m.dry&&!NEST){ var kq=knowAsk(raw); if(kq) return kq }   // «суп третий день ещё годится», «где хранить бананы» — справочник без «как / почему»
    if(m.kind!=='photo'&&!m.inbox&&!m.dry&&!NEST){ var fa=fruitAsk(raw); if(fa) return fa }   // «сочная ягодка с одной косточкой» — по описанию не угадывать (словарь unknown_fruit, 27.11.2026)
    if(SP&&m.kind!=='photo'&&!asked){
      var beforePortion=raw;
      var share=sharedPortion(raw);
      if(share&&share.ask){
        var recipe=portionData.compound_and_intent_rules.find(function(x){return x.bot===shareWords.recipe});
        return m.dry?{dry:1,clean:false,n:0}:p(esc(recipe.reply_ru));
      }
      if(share) raw=share.text;
      else portionForms.forEach(function(rule){ raw=String(raw).replace(rule.pattern,rule.to) });
      if(raw!==beforePortion&&portionData.portion_names){
        if(typeof MealBotWords!=='undefined') raw=MealBotWords.apply(' '+raw+' ').trim();
        raw=raw.replace(/[а-яё]+/gi,function(word){ return portionData.portion_names[word.toLowerCase()]||word });
      }
      var cooked=cookedPortion&&cookedPortion.exec(nrm(raw).trim());
      if(cooked&&sim(cooked[1].split(' ')[0],cooked[4])>=1.8) raw=cooked[2]+' '+cooked[1]+' '+cooked[3];
      var reference=referredPortion(raw);
      if(reference&&reference.prompt){
        if(!m.dry&&!m.inbox) S.diaryFollowup={food:reference.food};
        return m.dry?{dry:1,clean:false,n:0}:p(esc(reference.prompt));
      }
      if(reference) raw=reference.text;
      var attached=attachedWaste&&attachedWaste.exec(raw);
      if(attached&&(m.inbox||m.dry)) raw=attached[1];
      else if(attached&&!NEST&&!S.ask){
        var previous=lastAdd(S), result=handle0(chat,S,Object.assign({},m,{text:attached[1],dialogueCounted:true})), current=lastAdd(S);
        if(current&&(!previous||current.item!==previous.item)&&!S.pend.length) result+=leftover(S,'вместе с '+attached[2])||'';
        return result;
      }
    }
    if(SP&&m.kind!=='photo'){ raw=shareEaten(raw,m.heard||m.text); var rcp=SP.recipe(raw); if(rcp&&!state(chat).ask){ var hp0=!m.inbox&&!m.dry&&!NEST&&appHelp(m.text); return hp0||p(esc(rcp)) } }   // «как сохранить свой рецепт» — справка, а не готовка
    if(SP&&m.kind!=='photo'&&!asked&&!hasW(RECIP,nrm(raw))&&!hasW(SUBJ,nrm(raw))){
      var intake=SP.cookedIntake(raw);
      if(intake&&intake.prompt){
        if(!m.dry&&!m.inbox) S.diaryFollowup={food:intake.food};
        return m.dry?{dry:1,clean:false,n:0}:p(esc(intake.prompt))
      }
      if(intake) raw=intake.text;
    }
    /* ответ на предложение записать блюдо по частям: «да» — как предложено; свои граммы — как сказал человек; так же блюдо запишется и в следующий раз */
    if(!NEST&&S.rewrite&&!S.pend.length&&!S.offer) S.rewrite=null;
    if(!NEST) LEFT=null;   // замена не состоялась, а человек уже говорит о другом
    var prepped=false; SAIDAS=nrm(String(raw)); FRESH=null; OFP=null; EATEN=!!(SP&&SP.eaten&&m.kind!=='photo'&&(m.eaten||m.ate||SP.eaten(String(raw)))); WEIGHED=!!(SP&&SP.weighed&&m.kind!=='photo'&&SP.weighed(String(raw)));
    /* Meal 34.90 · части записаны сразу, а следом «нет, с рисом» — меняется часть после «с», как раньше на вопросе «Записать так?» (Ой14) */
    var cpl=S.cpLast, cpOld; S.cpLast=null;
    if(m.kind!=='photo'&&!m.inbox&&!m.dry&&!NEST&&!S.ask&&!S.offer&&!S.pend.length&&typeof m.text==='string'){ var wo=without(S,m.text); if(wo==null) wo=onlyThis(S,m.text); if(wo==null) wo=notSuch(S,m.text); if(wo!=null) return wo }
    if(cpl&&m.kind!=='photo'&&!m.inbox&&!S.offer&&!S.pend.length&&S.commits.filter(function(c){ return !c.undone }).pop()===cpl.commit){
      /* поправка этой записи: «нет …», «с рисом», «не надо сахар» или снова названа её часть со своими граммами («блинов 105 г, сметаны не было»).
         Запись убираю и отвечаю так же, как раньше на вопрос «Записать так?» */
      var cpB=nrm(raw).trim(), cpC=cpB.replace(/^(нет|не|неа)[,.!\s]+/,'');
      var cpFix=/^(?:с|со|без)\s+\S/.test(cpC)||/не было|не надо|не нужно|не клал|не клала|без /.test(cpB)||/^(нет|неа|не надо|не нужно|не записывай|отмена|отмени)([,.!\s]|$)/.test(cpB)&&!/\d/.test(cpC);
      /* названы все части со своими граммами — новая запись вместо этой; названа одна часть («нет, изюма 30 г») — обычная поправка этой части */
      var cpLate=LIVE&&cpC===cpB&&cpl.commit.at&&(m.at?+new Date(m.at):Date.now())-cpl.commit.at>LIVE.soon;   // то же блюдо через час — ещё одна порция, а не замена (слова Астамура 23.12.2026)
      if(!cpFix&&!cpLate&&/\d/.test(cpC)&&!(LIVE&&LIVE.data()?actRx(LIVE.data().again):/(^|\s)(ещ[её]|и ещ[её]|потом|плюс|добав)/).test(cpB)){   /* «…и ещё 90 г помидоров» — уточнение с добавкой, а «ещё макароны с сыром» — новая порция */  try{ var cpU=core(SP?SP.prepare(cpC):cpC).lines.filter(function(l){ return l.fid });
        var cpHit=cpl.offer.parts.filter(function(x){ return cpU.some(function(l){ return l.fid===x.fid }) }).length;
        cpFix=Math.max(cpU.length,cpC.split(/\s+и\s+|,/).filter(function(x){ return /\S/.test(x) }).length)>=cpl.offer.parts.length&&(cpHit===cpl.offer.parts.length||cpHit>0&&cpC!==cpB) }catch(e){} }   // «нет, три котлеты и соуса 100 г» — «соуса» само по себе ищется иначе
      var cpNo=/^(нет|неа|не надо|не нужно|не записывай|отмена|отмени)[?!.,…\s]*$/, cpThanks=cpB==='нет'&&(m.thanks||/спасибо/.test(nrm(m.storyOriginal||m.heard||'')));   // «нет, спасибо» — больше ничего не нужно, а не отказ от записи
      if(cpFix&&!cpThanks&&cpNo.test(cpB)&&cpNo.test(nrm(m.heard||m.text).trim())){ if(undo(S,cpl.commit)) return p(cpl.commit.replaced&&cpl.commit.msg||'Хорошо, убрал эту запись.') }
      /* «нет, на обед», «нет, спасибо», «меньше», «с мужем» — другой еды не названо: обычная поправка. Раньше блюдо стиралось с ответом «ничего не записал» (25.12.2026) */
      else if(cpFix&&spoken(function(){ return liveFood(cpC) })&&(cpOld=onPlace(cpl.commit),retract(S,cpl.commit))){
        /* вес всего блюда был назван («фасоль с киноа 200 г») — новая добавка берёт граммы прежней: фасоль 67 г и рис 133 г */
        var cpPa=cpl.offer.parts; if(/^(?:с|со)\s+\S/.test(cpC)&&/\d/.test(cpl.offer.src)&&cpPa.length===2&&/\s(?:с|со)\s+\S/.test(cpl.offer.src)){ try{
          var cpW=cpl.offer.src.replace(/\s(?:с|со)\s+[^\d,]*?(?=\s*\d|\s*$)/,' '+cpC.trim()), cpN=core(SP?SP.prepare(cpC.replace(/^(?:с|со)\s+/,'')):cpC).lines.filter(function(l){ return l.fid })[0];
          if(cpN&&cpN.fid!==cpPa[1].fid) memSet(compKey(cpW),[cpPa[0],{fid:cpN.fid,q:cpPa[1].g,u:'г',g:cpPa[1].g}],cpl.offer.n) }catch(e){} }
        S.offer=cpl.offer; var cpWas=S.commits.length, cpBack=S.redo, cpH=handle(chat,S,m);
        if(S.commits.length===cpWas&&!S.ask&&!S.pend.length&&!S.offer){ S.redo=cpBack; redo(S); return handle(chat,S,m) }   // новой записи нет — прежняя остаётся
        if(S.commits.length>cpWas) instead(S,cpl.commit,cpOld); return (S.commits.length>cpWas&&!S.commits[S.commits.length-1].undone?p('Заменил прежнюю запись.'):'')+cpH;
      }
    }
    if(S.offer&&m.kind!=='photo'&&!m.inbox){ var ofr=S.offer; S.offer=null; if(ofr.nightDefault)m=Object.assign({},m,{nightDefault:true}); if(ofr.meal)m=Object.assign({},m,{calendarMeal:ofr.meal}); if(ofr.at){ m=Object.assign({},m,{at:ofr.at,inbox:ofr.inbox,eaten:true}) }
      var b0=nrm(raw).trim().replace(/[?!.,…\s]+$/,'');
      if(/^(нет|неа|не надо|не нужно|не записывай|отмена|отмени|пропусти)$/.test(b0)){ S.rewrite=null; return p('Хорошо, не записываю.') }
      if(actRx(dialogueData().offer_yes).test(b0)||/^(да|ага|угу|давай|ок|окей|хорошо|годится|верно|записывай|запиши|пиши|так)( так| запиши| записывай| давай)?$/.test(b0)){ memSet(ofr.key,ofr.parts,ofr.n); FRESH=ofr.key; raw=ofr.raw; prepped=true; EATEN=!!ofr.eaten; WEIGHED=!!ofr.weighed; LEFT=ofr.left||null }
      else { var cust=String(raw).replace(/^\s*(нет|не|неа)[,.!\s]+/i,'').replace(/^\s*(давай|лучше|пусть|запиши)\s+/i,''); if(SP){
          if(portionData.absent_component&&/\d/.test(cust)) cust=cust.replace(new RegExp(portionData.absent_component,'ig'),' ');
          cust=SP.prepare(cust);
        }
        OFP=ofr.parts; var cu=core(cust), good=cu.lines.filter(function(l){ return l.fid&&l.explicit&&!l.ask&&l.g>0 });
        if(good.length&&good.length===cu.lines.length) memSet(ofr.key,good.map(function(l){ return {fid:l.fid,q:l.q,u:l.u,g:l.g} }),ofr.n);
        /* Meal 34.52 · «фасоль с киноа 200 г» → «нет, с рисом» — меняется только часть после «с»: фасоль с рисом (Астамур, 02.12.2026) */
        var withP=/^\s*(?:с|со)\s+\S/i.test(cust)&&/\s(?:с|со)\s+\S/.test(ofr.src)&&ofr.raw.indexOf(ofr.src)>=0?ofr.src.replace(/\s(?:с|со)\s+[^\d,]*?(?=\s*\d|\s*$)/,' '+cust.trim()):null;
        if(withP){ OFP=null; return handle(chat,S,{kind:'text',text:ofr.raw.replace(ofr.src,withP),eaten:ofr.eaten||undefined,calendarMeal:ofr.meal||undefined}) }
        raw=ofr.raw.indexOf(ofr.src)>=0?ofr.raw.replace(ofr.src,cust.trim()):cust; if(ofr.meal&&!hasMeal(raw)) raw='на '+sec(ofr.meal).t+' '+raw; prepped=true; EATEN=!!ofr.eaten; WEIGHED=!!ofr.weighed; LEFT=ofr.left||null }
    }
    // Пока глагол и единицы сохранены, проверить короткое уточнение предыдущей строки.
    if(SP&&!S.ask&&!S.offer&&!m.inbox&&!m.dry&&m.kind!=='photo'&&lastAdd(S)&&!asked){
      var detail=nrm(raw).trim(), emptyWithFood=/^тарелк[а-я]* пуст[а-я]* \d+(?:\s*г)?[,\s]+с [а-я]+ \d+(?:\s*г)?$/.test(detail);
      if(emptyWithFood||(!/\d/.test(detail)&&/(половин|четверт|треть)/.test(detail))){
        var adjusted=leftover(S,emptyWithFood?detail:SP.prepare(detail),detail);
        if(typeof adjusted==='string') return adjusted;
      }
    }
    if(m.kind!=='photo'&&!prepped){
      /* «…это не считай» — сказанное в этом предложении в дневник не идёт */
      if(NOCOUNT.test(String(raw))&&!/^\s*(не\s+считай|не\s+записывай)/i.test(String(raw))){
        var keepS=String(raw).split(/(?<=[.!?;])\s+/).filter(function(x){ return !NOCOUNT.test(x) });
        if(!keepS.length||!tokensOf(keepS.join(' ')).length) return p('Хорошо, это не записываю.');
        raw=keepS.join(' ') }
      if(SP&&/(?:г|мл)\s*,?\s*(?:я\s+)?(?:съел[аи]?|выпил[аи]?)\s+(?:четверть|треть|половину)\s+и\s/i.test(raw)){
        raw=SP.prepare(raw); prepped=true;
      }
      LEFT=null; var lf=leftTarget(takeLeft(raw)); if(lf&&tokensOf(lf.text).length){ LEFT=lf; raw=lf.text }
    }
    var ORIG=nrm(String(raw)).trim().replace(/[?!.,…\s]+$/,'');
    if(SP&&m.kind!=='photo'&&!S.ask&&/(получил(ось|ась|ись|ся)|вышло)\s+\S+\s+(штук\S*|шт)(\s|,|$)/.test(ORIG)) return p('Похоже, это готовка: сколько получилось штук. В дневник не записал. Скажи, какая порция твоя.');   // как сказано, до разбора речи: по этому тексту узнаются вопросы «что я съел», «сколько я съел»
    /* Meal 34.45 · дата числом и в диктовке из очереди («10 ноября в 08:15: банан»); спросить там нельзя — при неясной дате текст остаётся как был (Астамур 01.12.2026) */
    if(m.kind!=='photo'&&!NEST&&!m.serviceOnly&&(m.inbox||!m.dry)){
      var calendar=calendarData(), ct=nrm(raw).trim();
      if(!actRx(calendar.commands).test(ct)&&!hisSaid(ct)&&!actRx(calendar.question).test(ct)&&!/\?/.test(raw)){
        var cal=calendarSpec(raw,true);
        /* неясная или будущая дата в диктовке из очереди: спросить там нельзя, а писать на сегодня — ошибка; не записать и назвать */
        if(cal.error&&cal.error!=='time'&&cal.fragment&&m.inbox&&isFood(SP?SP.prepare(raw.replace(cal.fragment,' ')):raw.replace(cal.fragment,' '))) return m.dry||m.onlyAsk?'':'<p class="mlHint">Не понял дату в диктовке: «'+esc(cal.fragment)+'». Не записал: «'+esc(String(raw).replace(/\s+/g,' ').trim())+'». Скажи это здесь с днём.</p>';
        if(cal.error&&!m.inbox&&(isFood(SP?SP.prepare(raw.replace(cal.fragment,' ')):raw.replace(cal.fragment,' '))||actRx(calendar.food_quantity).test(SP?SP.numbers(raw):raw))){S.whenAsk={kind:cal.error,raw:cal.raw,fragment:cal.fragment,injectDate:!!cal.injectDate,m:Object.assign({},m)};return calendarQuestion(cal.error)}
        if(!cal.error){raw=cal.text;if(cal.meal||cal.night)m=Object.assign({},m,{calendarMeal:cal.meal||m.calendarMeal,calendarDaypart:!!(cal.daypart||cal.night),calendarRecordText:calendarSpec(raw).text,nightDefault:!!cal.night})}
      }
    }
    if(SP&&m.kind!=='photo'&&!prepped){ raw=SP.prepare(vsegoFix(raw));
      if(!NEST&&!m.inbox&&!S.ask&&!S.offer&&!S.pend.length) raw=addAfter(S,raw);
      /* «ребёнок съел…» — ел не владелец дневника; «мне», «себе», «я» — пометка «это моё» (ставится здесь, пока слова не убраны как пустые) */
      raw=(' '+raw+' ').replace(/(^|\s)(ребенок|дети|малыш|сын|сынок|дочь|дочка|муж|жена|мама|папа|бабушка|дедушка|брат|сестра|гости|гость|друг|подруга|кот|кошка|собака|пес)\s+(?:не\s+)?⊙/g,'$1$2 ')
        .replace(/(^|\s)(мне|себе|сам|сама|у меня)(?=\s)/g,'$1⊙').replace(/\s+/g,' ').trim(); }
    /* Meal 34.40 · «бедро на обед, нет, на завтрак 140 г» — поправка приёма внутри фразы: берётся последний (аудит Codex A1, 29.11.2026) */
    raw=String(raw).replace(/(?:^|\s)(?:на|в)\s+(?:завтрак|обед|ужин|перекус|полдник)[\s,]+(?:нет|ой|не)[\s,]+((?:на|в)\s+(?:завтрак|обед|ужин|перекус|полдник)(?=[\s,.!]|$))/i,' $1');
    /* Meal 34.40 · ответ на «какой вариант записать?»: «да, первый вариант, это был рис», «рис выбираю первый» — слова «вариант», «выбираю», «да» не еда (аудит Codex A1) */
    if((S.ask||S.pend.length)&&!NEST&&!m.inbox&&m.kind!=='photo'&&/(^|[\s,])(?:вариант|варианта|выбираю|выбрал[аи]?|беру)(?=[\s,.!]|$)/i.test(raw)){ raw=String(raw).replace(/(^|[\s,])(?:вариант|варианта|выбираю|выбрал[аи]?|беру)(?=[\s,.!]|$)/gi,' ').replace(/^\s*(?:да|ага|угу)[\s,!.]+(?=\S)/i,'').replace(/(^|[\s,])(?:это\s+)?был[аио]?(?=[\s,.!]|$)/gi,' ').replace(/\s+/g,' ').trim();
      var ordW=/(^|[\s,])(?:перв|втор|трет)(?:ый|ая|ое|ую|ой|ий|ья|ье|ью)(?=[\s,.!]|$)/i; if(ordW.test(raw)&&tokensOf(raw.replace(ordW,' ').replace(FILL,' ')).length) raw=raw.replace(ordW,' ').replace(/[\s,]+/g,' ').trim(); }
    var RAW0=raw;
    var t=nrm(raw), now=m.at?new Date(m.at):new Date(), bare=t.trim().replace(/[?!.,…\s]+$/,'');
    if(!NEST) S.clock=m.at?+now:null;
    /* Meal 33.15 · диктовка шортката «Еда» (m.inbox) — данные о еде, а не команды: поправки и удаления из неё не выполняются */
    if(m.inbox&&hisSaid(bare)) return m.dry?{dry:1,clean:true,n:0}:p(esc(hisData().answer_inbox));   // Meal 34.12: «повтори вчерашний ужин» из шортката не выполняется
    if(m.inbox&&/^(отмени|отменить|убери|удали|сотри|замени|поменяй|перепиши|вместо|перенеси|перемести|верни|не записывай|не надо|стоп)(\s|$)/.test(bare))
      return m.dry?{dry:1,clean:true,n:0}:p('Это похоже на поправку, а не на еду. Из диктовок шортката поправки не выполняю — скажи это здесь, в диалоге.');
    /* Проверяем исходные слова: подготовка еды уже могла заменить «одну» числом. */
    var signals=window.HappyMealSpeechData.conversation_signals, signalText=nrm(m.text).replace(/[,;:!.…—–]+/g,' ').replace(/\s+/g,' ').trim().replace(/\?+$/,'');
    if(actRx(signals.pause).test(signalText))return p(esc(dialogueData().wait_answer));
    if(/^тест(\s|$|овая|овое|овый)/.test(bare)||actRx(signals.test).test(signalText)) return p('Это тест. В дневник ничего не добавляю.');
    /* «удали цели», «сбрось цели» — не удаление записи «цели» и не еда: сразу справка (словарь app_help.not_food, 08.12.2026) */
    if(!NEST&&!m.inbox&&!m.dry&&m.kind!=='photo'&&!prepped){ var H0=helpData(), b0=nrm(m.text).trim().replace(/[?!.,…\s]+$/,'').replace(/\s+/g,' '); if(H0&&H0.not_food&&new RegExp(H0.not_food).test(b0)){ var hn=appHelp(m.text); if(hn) return hn } }
    if(!NEST&&!m.inbox&&!m.dry&&m.kind!=='photo'&&!prepped){ var ac=appAct(S,m.text); if(ac) return ac+(S.pend.length?askHTML(S):'') }   // Meal 33.37: короткие команды «внеси за меня»
    /* Meal 34.13 · уточнение вторым сообщением и команды «отмени последнюю», «удали вчерашний», «убери изюм, оставь орехи» (Т4, Т8) */
    if(!m.inbox&&!m.dry&&m.kind!=='photo'&&!NEST){ var fu=followUp(chat,S,m,bare); if(fu!=null) return fu+(S.pend.length?askHTML(S):'') }
    /* «отмени кофе» — убрать одну запись; «перепиши: груша 250 г» — убрать последнее и записать заново */
    if(NEST) CD=null;
    if(/^(отмени|отменить|убери|удали|сотри|замени|поменяй|исправь|перепиши|вместо|перенеси|перемести)(\s|$)/.test(bare)){
      var dsw=dayWords(' '+bare+' ');
      if(dsw.shift){ var dy=new Date(curDate+'T12:00:00'); dy.setDate(dy.getDate()+dsw.shift); CD=isoOf(dy); bare=dsw.text.replace(/\s+/g,' ').trim(); raw=bare }
    }
    if(m.dry&&(/^(?:отмени|отменить|убери|удали|сотри)(\s|$)/.test(bare)||/[\s,](?:удали|убери|сотри)(?:\s+\S+)?$/.test(bare))) return '';   // проба (Amurio, очередь) ничего не удаляет: раньше «убери 55 г из вальдшнепа» в пробе удаляло запись (17.12.2026)
    if(!S.pend.length&&/^(удали|убери|сотри)(\s+(?:запись|записи|что-?нибудь|продукт|еду|что-?то))?$/.test(bare)) return delAsk(S);
    if(!S.pend.length&&/^(?:(?:нет|ой|а|и|стоп|зря|лучше|все-таки|ну|давай)[\s,]+)*(?:верни|вернуть|восстанови)(?:[\s,]+(?:обратно|назад|как было|запись|ее|его|их|это|все|пожалуйста|нет|ой|зря|стоп|лучше|все-таки))*$|^отмени отмену$/.test(bare)){ var rd=redo(S); if(rd) return rd }
    var cx=bare.match(/^(?:отмени|отменить|убери|удали|сотри)\s+(.+)$/);
    if(cx&&!S.pend.length){ var cr=cx[1].replace(/(^|\s)(последн\S*|запись|записи|это|все|всё|его|ее|её|их)(?=\s|$)/g,' ').trim(); if(tokensOf(cr).length) return removeCmd(S,cr,m.beforePair) }
    var rw=bare.match(/^(?:перепиши|запиши заново|заново|переделай)[\s,:]+(.+)$/);
    if(rw&&/\sна\s/.test(' '+rw[1]+' ')) rw=null;                                               // «перепиши грушу на банан» — ниже, заменой
    var rw2=bare.match(/^(?:замени|поменяй|исправь|перепиши|переделай)[\s,:]+на\s+(.+)$/);        // «замени на полбанана» — последнюю запись
    if(rw2&&S.ask&&S.ask.kind==='name'&&inlinePhrase(S,S.ask.q)){
      var target=S.ask.q, replacement=answer(S,rw2[1],true);
      return replacement==null?p('Выбери замену в строке продукта.'):replacement+(m.id?listReply(S,target.phraseId,m.id,target.line.fid?[target.line]:null,'Записал'):'');
    }
    if(rw2) rw=[bare,rw2[1]+sameWeight(S,rw2[1])];
    if(rw&&tokensOf(rw[1].replace(FILL,' ')).length){
      var lc=S.commits.filter(function(c){ return !c.undone&&c.add.some(function(a){ return day(a.date).items.indexOf(a.item)>=0 }) }).pop();
      S.rewrite=lc||null;
      var back=lc&&onPlace(lc)[0]; if(back&&back.date!==curDate&&!dayWords(' '+rw[1]+' ').shift&&!calendarSpec(rw[1]).date&&!actRx(dialogueData().today).test(nrm(m.text||''))) rw[1]=hisWhen(back.date)+(hasMeal(rw[1])?'':' на '+(sec(back.item.sec)||{}).t)+(back.item.tm?' в '+back.item.t:'')+' '+rw[1];
      var rwCal=calendarSpec(rw[1],true); if(rwCal.date&&!rwCal.error) rw[1]=rwCal.text;   // «18 декабря» здесь, внутри «перепиши», иначе не разбирается, и запись уходила в сегодня
      var hN, eat0=EATEN, wg0=WEIGHED; NEST++; try{ hN=handle(chat,S,{kind:'text',text:rw[1]}) } finally { NEST-- }
      EATEN=eat0; WEIGHED=wg0;
      if(!lc) return hN;
      if(!S.rewrite) return p('Прежнюю запись заменил.')+hN;
      if(S.pend.length||S.offer) return hN+'<p class="mlHint">Прежнюю запись пока оставил: уберу, когда запишу новую.</p>';
      S.rewrite=null; return hN+p('Прежнюю запись оставил как была.');
    }
    var MV=/(^|\s)(перенеси|перемести|переставь|перекинь|оставь|не трогай)(\s|$)|(^|\s)был[аои]?\s+(?:(?:раньше|позже|пораньше|попозже)[\s,]+)?(на|в|к)\s|(^|\s)(это|эти|то)\s+(на|в)\s/;
    if(m.kind!=='photo'&&MV.test(' '+bare+' ')){ var mvh=moveUndo(S,function(){ return moveCmd(chat,S,raw) }); if(mvh!=null) return mvh }
    /* Meal 34.40 · «стоп, нет, груша 145 г» — поправка, а не отмена: после «стоп» названа еда или вес (аудит Codex A1, 29.11.2026) */
    var stp=/^стоп[\s,!]+(?:нет[\s,!]+)?(.+)$/.exec(bare), stopFix=!!(stp&&(/\d/.test(stp[1])||tokensOf(stp[1].replace(FILL,' ')).length)&&lastAdd(S)&&!S.pend.length);
    if(!stopFix&&(/^(отмена|отмени|отменить|верни|не записывай|не надо|стоп)(\s|$)/.test(bare)||/^нет[\s,]+не надо$/.test(bare))){
      if(S.pend.length){ S.pend=[]; S.ask=null; S.rewrite=null; return p('Хорошо, не записываю.') }
      var counter=S.counterUndo;
      if(counter&&counter.index===(S.acts||[]).length-1&&counter.commits===S.commits.length&&S.acts[counter.index]){
        S.counterUndo=null; return actTap(S,['act','undo',String(counter.index)]);
      }
      var lastC=S.commits.filter(function(c){ return !c.undone }).pop();
      if(!lastC) return p('Отменять нечего: в этом диалоге я ещё ничего не записал.');
      if(!undo(S,lastC)) return p('Не получилось отменить.');
      if(lastC.msg) return p(esc(lastC.msg));
      if(lastC.del&&lastC.del.length&&!lastC.add.length) return p('Вернул: '+esc(lastC.del.map(function(a){ var f=FOODS[a.item.fid]; return f?f.n:'запись' }).join(', '))+'.');
      return p('Отменил последнюю запись: '+esc(lastC.add.filter(function(a){ return !a.hide }).map(function(a){ return foodName(a.line) }).join(', '))+'.');
    }
    if(!/\d/.test(bare)&&/(подожди|погоди|секунд|минутк|сейчас взвешу|взвешиваю|взвешу)/.test(bare)&&tokensOf(bare.replace(/подожди|погоди|секунд\S*|минутк\S*|взвеш\S*/g,' ').replace(FILL,' ')).length===0)
      return p('Жду. Ничего не записываю, пока не скажешь.');
    /* «сколько калорий в 100 г риса?» — вопрос о продукте, а не об итоге дня: ответ из базы, в дневник ничего не идёт */
    if(m.kind!=='photo'&&!m.inbox){ var ta=trainAsk(ORIG.trim()); if(ta) return ta }
    if(m.kind!=='photo'&&!m.inbox){ var ja=journalAsk(ORIG.trim()); if(ja) return ja }   // «как я спал», «была ли тренировка», «что было вчера» — из журналов Day и Sport (21.12.2026)   // «хватит ли белка на силовую», «можно ли уже тренироваться» — из дневника и замеров (17.12.2026)
    if(m.kind!=='photo'&&!m.inbox){ var ck=cookAsk(ORIG.trim(),asked); if(ck) return ck }   // «сколько варить гречку» — справочник готовки
    if(m.kind!=='photo'&&!m.inbox){ var nq=nutrAsk(ORIG.trim()); if(nq) return nq;
      if(actRx((window.HappyMealSpeechData.nutrient_own||{}).lack_other).test(ORIG.trim())) return offTopic() }   // «мне не хватает сна» — не еда и не вещество (22.12.2026)
    if(m.kind!=='photo'){var info=infoReply(S,bare,true);if(info!=null)return info}
    if(m.kind!=='photo'){ var ga=goalAsk(bare); if(ga){ if(typeof MealBotWhy!=='undefined'&&!NEST) MealBotWhy.note(S,bare); return ga } }
    if(/сколько\s+(я\s+)?(уже\s+|сегодня\s+|всего\s+)*(калори|ккал|набрал|съел)/.test(ORIG)&&!burnsAsk(ORIG)||/(калори\S*|ккал)\s+(я\s+)?(уже\s+)?(набрал|съел|за сегодня|сегодня)/.test(ORIG)) return todayTotals();
    if(/что\s+(я\s+)?(уже\s+|сегодня\s+)*(записал|записано|съел|ел)(\s|$)/.test(ORIG)||/^(покажи|что)\s+(записи|день|записано|за сегодня)/.test(ORIG)) return todayList();
    if(/(список|чего)\s+(недостающ|не хватает|нет в базе)|что\s+не\s+нашел|ненайденн/.test(bare)&&!/(^|\s)(эт(ому|ой)|блюд\S*|рецепт\S*)(\s|$)/.test(bare)) return missShow();
    var opq=typeof MealOwnProduct!=='undefined'&&!m.inbox&&(MealOwnProduct.request(m.text)||m.text!==bare&&MealOwnProduct.request(bare));
    if(opq&&opq.dish) return p('Своё блюдо собирается в чате «Рецепт»: продиктуй состав, например «салат: огурец 150 г, помидоры 200 г, ложка масла», и сохрани в «Мои рецепты».')+chips([['recipechat:x','Открыть «Рецепт»']]);
    if(opq&&opq.how&&typeof MealOwnProductFlow!=='undefined'&&MealOwnProductFlow) return p(esc(portionData.own_product.how_reply))+chips([['st:own:@start','Завести продукт']]);
    /* Meal 34.110 · знания и «пока не знаю» — после ответов из данных: «сколько белка в миндале» — числа продукта; знания — только на вопрос
       (Д153-01, «банан съел…» — запись), 23.12.2026. В ORIG знака вопроса уже нет, поэтому «недосып мешает похудению?» узнаём по asked. Вопрос без знака,
       как его слышит диктовка («панические атаки что делать», «норма сна для взрослого»), — когда еды во фразе нет: записывать нечего */
    var kr=m.kind!=='photo'&&!m.inbox&&!m.comp?!m.haiku&&!m.part&&m.heard&&knowRule(m.heard)||knowRule(ORIG.trim()+(asked?'?':''),m.haiku):'';   // «как недосып влияет на аппетит» — знания правил с источниками (shared/happy-know.js, 21.12.2026)
    if(kr&&!m.haiku&&!asked&&!HappyKnow.isQuestion(ORIG.trim(),true)&&!HappyKnowledge.topicAsk(ORIG.trim(),true)&&(EATEN||namesFood(ORIG)&&!asksIn(ORIG))&&!habitAsk(m.heard||ORIG)) kr=knowDrop();   // «кофе после обеда мешает спать» — не чашка кофе в дневник (24.12.2026)
    /* «что ты умеешь», «куда записать вес» — справка о приложении. Есть и карточка базы — справка отвечает только на «как, где, куда сделать»:
       «что можно пить в окне голодания?» — не о настройке фастинга */
    if(!NEST&&!m.inbox&&!m.dry&&m.kind!=='photo'&&!prepped&&(!kr||HOWTO.test(ORIG))){ var hp1=appHelp(m.text); if(hp1){ var kf=m.haiku?'':fastKnow(ORIG.trim()); if(kf){ S.final=m.id; return kf } if(kr) knowDrop(); return hp1+(S.pend.length?askHTML(S):'') } }
    if(kr){ S.final=m.id; return kr }
    if(m.kind!=='photo'&&!m.inbox&&!m.dry&&!NEST&&!m.haiku&&habitAsk(m.heard||ORIG)&&!namesFood(ORIG)){ var hg=knowGap(chat,ORIG.trim(),m,true); if(hg!=null) return hg }   // «ем один раз в день, это нормально» — справки нет: «пока не знаю», а не продукт «день»
    var QLEAD=/^(сколько|почему|зачем|как|какой|какая|какие|чего|чем|можно ли|посоветуй|что лучше)(\s|$)/;   // такой вопрос разбирается ниже: о еде — «пока не знаю» или модель, не о еде — короткий отказ (23.12.2026)
    if(m.kind!=='photo'&&!m.inbox&&!m.dry&&!NEST&&!/\d/.test(bare)&&(m.haiku||!QLEAD.test(bare))){ var kg=knowGap(chat,ORIG.trim(),m); if(kg!=null) return kg }   // вопрос вне знаний правил: не запись; ответ модели или «пока не знаю» (Астамур 21.12.2026)
    /* Meal 34.52 · «рис вместо гречки», «да не, рис вместо гречки, гречки не было» — новое названо первым; если рис только что добавлен
       поправкой «нет, рис», эта порция убирается, а рис встаёт на место гречки с её весом (Астамур, 02.12.2026) */
    var rv=!m.inbox&&bare.match(/^(?:(?:да|ну|ой|нет|не|так)[\s,.!]+)*([а-яё][^,]*?)\s+вместо\s+([а-яё][^,]*?)(?:\s*[,.!].*)?$/);
    if(rv&&!/\?/.test(raw)&&!/(^|\s)(можно|могу|нельзя|чем|что|какой|какая|какое|лучше)(\s|$)/.test(rv[1])&&findItem(rv[2])){ var ri=insteadText(S,rv[1],rv[2]); if(ri) return ri }
    var rp=bare.match(/^(?:замени|поменяй|исправь|перепиши|переделай)\s+(.+?)\s+на\s+(.+)$/)||bare.match(/^вместо\s+(.+?)\s+(?:запиши\s+|был[аио]?\s+|пил\S*\s+|ел\S*\s+)?(.+)$/)||bare.match(/^(?:нет\s*,?\s*)?не\s+(.+?)\s*,?\s+а\s+(.+)$/)||bare.match(/^(?:у\s+)?(.+?)\s+(?:(?:там\s+)?был[аои]?\s+)?не\s+[\d.,]+\s*[а-я]*\s*,?\s+а\s+(.+)$/);
    /* «вместо мяса съел тофу 150 г», а мяса в дневнике нет — записать съеденное (24.12.2026). Слова берём как сказаны: в словаре «курицы» уже «мясо курицы» */
    var insT=ORIG.replace(/^(?:(?:ой|ну|а|сегодня|я|решил[аи]?)[\s,]+)+(?=вместо )/,''),   // «ой, вместо гречки рис», «сегодня вместо сладкого съел орехи»
        insU='[\\s,]+(?:(?:не)?(?:больш|маленьк|полн|цел)[а-я]* )?(?:\\d|(?:один|одн[ауо]|дв[ае]|три|четыре|пять|пол|полтор[аы])(?=\\s)|половин|пол(?:стакан|порци|тарел|банк|пачк)|(?:чайн|столов|десертн)[а-я]* лож|лож[ке]|стакан|чаш[ке]|круж[ке]|кус(?:ок|оч|ка(?![а-я])|ков)|ломт|тарел|миск|бокал|рюмк|порци|штук|бан(?:к|оч)|пачк|горст|дол(?:ь|е)к|щепот|бутыл|грам|(?:гр?|мл|шт)(?![а-я])).*',
        ins=!m.inbox&&!S.ask&&!(S.pend||[]).length&&!/\?/.test(raw)&&(insT.match(/^вместо (.+?),? (?:я )?(?:съел|сьел|съесть|поел|скушал|выпил|пил|ел|был|взял|брал|налил|положил|добавил|намазал|сварил|пожарил|приготовил|сделал)[аио]? (.+)$/)||insT.match(new RegExp('^вместо ([а-я]+) ([а-я]+(?:'+insU+')?)$')));
    /* «вместо обычного молока взял овсяное 200 мл» — овсяное молоко, а не овсяные хлопья: продукт назван в первой половине, берём его оттуда, вид ставим в тот же падеж */
    var insN=ins&&/^[а-я]+(?:ого|его|ой|ей|ых|их) ([а-я]{3,})$/.exec(ins[1]), insA=insN&&new RegExp('^([а-я]{2,}?)(ое|ее|ый|ий|ой|ая|яя|ую|юю|ые|ие)(?=$|'+insU+')').exec(ins[2]);
    if(insA&&onlyAdj(insA[1]+insA[2])) ins[2]=insA[1]+({'ое':'ого','ый':'ого','ой':'ого','ее':'его','ий':/[гкх]$/.test(insA[1])?'ого':'его','ая':'ой','ую':'ой','яя':'ей','юю':'ей','ые':'ых','ие':'их'})[insA[2]]+' '+insN[1]+ins[2].slice(insA[0].length);
    if(ins&&numOf(ins[1].split(' ')[0])===null&&!mealIn(ins[1]).mk){ rp=[ins[0],ins[1],ins[2]];
      var insF=!/ (?:взял|брал|сделал|положил|добавил)[аио]? /.test(ins[0])||spoken(function(){ return liveFood(ins[2]) });   // «вместо работы сделал уборку» — не еда
      if(insF&&!findItem(ins[1])&&tokensOf(ins[2].replace(FILL,' ')).length){ NEST++; try{ return handle(chat,S,{kind:'text',text:ins[2],ate:EATEN}) } finally{ NEST-- } } }
    if(rp){ var rme=mealIn(rp[1]), rit=rme.mk&&rme.rest.trim()?namedDiaryItem(cd(),rme.rest.trim(),rme.mk):null;   // «в обед лосось был не 150, а 180» — запись этого приёма
      var rr=replaceCmd(S,rit?rme.rest.trim():rp[1],rp[2],rit||undefined); if(rr) return rr }
    var del=bare.match(/^(удали|убери|сотри)\s+(.+)$/);
    if(del) return removeCmd(S,del[2],m.beforePair);
    /* Meal 34.40 · «мандарин с завтрака убери» — глагол в конце (аудит Codex A1, 29.11.2026) */
    var del2=bare.match(/^(.+?)[\s,]+(удали|убери|сотри)(?:\s+(?:его|её|ее|их|пожалуйста))?$/);
    if(del2&&!/\d/.test(del2[1])&&!/(^|\s)(и|а|оставь|запиши|добавь)(\s|$)/.test(del2[1])){ var d2w=(' '+del2[1]+' ').replace(/[,]+/g,' ').replace(/\s(?:да|ну|не|ел[аи]?|пил[аи]?|съел[аи]?|я|этот|эту|это|эти|его|её|ее|их)(?=\s)/g,' ').replace(/\s+/g,' ').trim(); if(tokensOf(d2w.replace(FILL,' ')).length) return removeCmd(S,d2w) }
    /* остаток или отход следующим сообщением («остаток взвесила 35 г», «ветку выбросил, она 9 грамм») — правится прошлая запись, а не пишется новая (Т2, 25.11.2026) */
    if(!m.inbox&&!m.dry&&m.kind!=='photo'){ var lo=leftover(S,bare,m.text);
      if(lo&&lo.rest){ var hR; NEST++; try{ hR=handle(chat,S,{kind:'text',text:lo.rest}) } finally { NEST-- } return p('Тарелку не считаю.')+hR }
      if(lo!=null) return lo }
    /* «нет, …» — поправка последней записи; раньше ответа на вопрос, кроме вопроса «да / нет» */
    var no=bare.match(/^(?:(?:ой|ах|ай|блин|стоп|так)[\s,.!]+)*(?:нет|не так|неправильно|ошибся|ошиблась|исправь|поправь)(?:[\s,.!]+(.*))?$/);
    if(!no&&!S.ask&&!S.pend.length&&!m.inbox&&!m.dry){ var hw=hisWeight(S,bare); if(hw) no=[bare,hw] }
    /* «ой, рис» после «гречка 200 г» — поправка последней записи, как «нет, рис»: продукт меняется, мера та же; «ой, не гречка, рис» — так же
       (решение Астамура 26.11.2026). Только одно название без числа; «ой, ещё рис», «ой, и рис», «ой, забыл…», «ой, рис 150» — добавление, как раньше */
    if(!no&&!S.ask&&!m.inbox&&!m.dry&&lastAdd(S)){ var oj=bare.match(/^(?:ой|ах|ай|блин)[\s,.!]+(.+)$/);
      if(oj){ var oy=oj[1].replace(/[,.!]+/g,' ').replace(/\s+/g,' ').trim(), on=oy.match(/^не\s+([а-яё]{3,})\s+(.+)$/);
        if(on&&headOk(lastAdd(S).item.fid,tokensOf(on[1]))) oy=on[2];
        if(oy&&!/\d/.test(oy)&&!/(^|\s)(ещ[её]|и|а|плюс|забыл\S*|добав\S*|тоже|также|потом|не|без|с|со)(\s|$)/.test(oy)&&!hasMeal(oy)){
          var ou=understand(fixes(' '+oy+' ')); if(ou.lines.length===1&&!ou.orphan&&(ou.lines[0].fid||ou.lines[0].alts.length)) no=[bare,oy] } } }
    if(!no&&!S.ask&&lastAdd(S)&&hasMeal(bare)&&!tokensOf(bare.replace(FILL,' ')).length&&!/\d/.test(bare)) no=[bare,bare];
    if(no&&!m.inbox&&!(S.ask&&S.ask.kind==='again')&&lastAdd(S)){ var fixd=correct(S,no[1]||''); if(fixd!=null) return fixd+(S.pend.length?askHTML(S):'') }
    /* ответ на заданный вопрос */
    if(S.ask&&m.kind!=='photo'&&!m.inbox){
      var current=S.ask.q, inList=inlinePhrase(S,current), whole=current.line.portionShare||current.line.count, wrote=S.commits.length;
      var newFood=inList&&/^(?:добавь|добавить|ещё|еще|плюс)\s/i.test(bare);
      var ans=newFood?null:answer(S,S.ask.kind==='meal'?m.text:raw);
      if(ans!=null)return ans+(inList&&m.id?listReply(S,current.phraseId,m.id,current.line.fid&&S.pend.indexOf(current)<0&&S.commits.length>wrote||!whole&&(current.line.portionShare||current.line.count)?[current.line]:null,'Записал'):'');   // «пропусти» — не «Записал»; «половину» — вопрос в списке стал другим, записи ещё нет
    }
    /* «жареные, были целиком» без вопроса — уточнение последней записи; «с маслом» — масло рядом, а не другая гречка (01.01.2027) */
    var dw0=bare.replace(/[,.!]+/g,' ').replace(/(^|\s)(были|был|была|было|это|они|он|она|да|ну|все|всё|там|точнее)(?=\s|$)/g,' ').trim().split(/\s+/).filter(Boolean);
    if(!S.ask&&!m.inbox&&dw0.length&&!/\d/.test(bare)&&!/^со? масл/.test(dw0.join(' '))&&dw0.every(function(w){ return DESCR.test(w)||PREP.test(w) })&&lastAdd(S)){
      var ad0=lastAdd(S), base0=String(ad0.line.spoken||ad0.line.name||'').trim(), r0=understand(fixes(' '+base0+' '+dw0.join(' ')+' ')).lines[0], f0=r0&&(r0.fid||r0.alts[0]);
      if(f0&&f0===ad0.item.fid) return p('Так и записано: '+esc(foodName(ad0.line))+'.');
      if(f0){ ad0.line.alts=r0.alts.length?r0.alts:[f0]; var sw0=swapTo(S,ad0,f0); if(sw0) return sw0 }
    }
    if(ORD[bare]!=null&&!S.ask&&lastAdd(S)&&lastAdd(S).line.picked){ var sw1=swapTo(S,lastAdd(S),lastAdd(S).line.alts[ORD[bare]]); if(sw1) return sw1 }
    var ACK=(window.HappyMealSpeechData.small_talk||{}).ack; if(ACK&&actRx(ACK.words).test(bare)) return listWaiting(S,m.id)||p(esc(ACK.reply))+(S.pend.length?askHTML(S):'');   // «ага», «ок», «понял» — словарь small_talk.ack
    if(m.kind!=='photo'&&!S.ask){ var sa=suppAsk(chat,S,m,bare); if(sa) return sa }   // БАДы голосом
    if(!NEST&&!m.inbox&&!m.dry&&m.kind!=='photo'&&!prepped){ var hp=appHelp(m.text); if(hp) return hp+(S.pend.length?askHTML(S):'') }   // справка о приложении — после ответов из данных
    if(m.serviceOnly) return '';   // копия Amurio (08.12.2026): «ответит ли бот сам» — команды, справка, данные; разбор еды и отказы — дальше не идём, фразу берёт Haiku
    /* рассказ о дне: «в час суп, в шесть рыба, а утром кофе» — у каждой части своё время и приём (bot-live.js, карта ситуаций 3, 4, 178, 180) */
    var live=liveParts(S,t,now,m);
    if(!live&&dayWords(t).shift&&actRx(dialogueData().today).test(t)){ raw=raw.replace(/(^|[\s,.;:])сегодня(?=\s)/g,'$1').replace(/\s+/g,' ').trim(); RAW0=raw; t=nrm(raw) }   // день один на всю фразу
    if(live) m=Object.assign({},m,{calendarMeal:null,calendarDaypart:true,nightDefault:false});
    else if(m.calendarRecordText!=null){raw=SP?SP.prepare(m.calendarRecordText):m.calendarRecordText;RAW0=raw;t=nrm(raw);}
    if(m.pairRequest)return pairUnknown(m.pairRequest);
    /* время и разбор */
    t=t.replace(/^\s*(да|ага|угу)[\s,]+(?=\S)/,' ');
    if(SP) t=t.replace(/\s(?:а\s+|и\s+)?(?:до этого|перед этим|потом|затем|еще)\s+в\s+\d{1,2}\s*$/,' ');   // Meal 33.12
    t=t.replace(/(^|\s)(и|а|потом)\s+час\s+(еще|ещё)(?=\s)/g,'$1$2 $3 в час');   // «и час ещё кофе» — «в» потерялось: «час» — время, а не продукт (разбор диктовок 22.11.2026)
    var tt=takeTimes(t,now), work=fixes(tt.text);
    var why=DEFER.filter(function(d){ return d[0].test(work) })[0];
    if(why){
      /* Meal 33.12: понятное до непонятного места записывается, о непонятном бот говорит прямо. Всё, что после него, не трогается: к чему оно относится — неясно */
      if(SP&&m.kind!=='photo'&&!m.noDefer){
        var sg=String(m.text).split(/[,.;!?\n]+|\s(?:и|а)\s+/).map(function(x){ return x.trim() }).filter(Boolean), cutAt=-1;
        sg.some(function(x,i){ var nx=fixes(nrm(x)); if(DEFER.some(function(d){ return d[0].test(nx) })){ cutAt=i; return true } return false });
        var keepT=cutAt>0?sg.slice(0,cutAt).join(', '):'';
        if(keepT&&tokensOf(keepT.toLowerCase().replace(FILL,' ')).length){
          var hD; NEST++; try{ hD=handle(chat,S,{kind:'text',text:keepT,eaten:m.eaten,noDefer:true,at:m.at,inbox:m.inbox,dry:m.dry,onlyAsk:m.onlyAsk,noAsk:m.noAsk}) } finally { NEST-- }
          if(m.dry) return hD&&hD.dry?hD:{dry:1,clean:true,n:0};
          if(WHOLE&&/к врачу/.test(hD)) return hD;   // ответ уже учёл и «если пью литий»
          return hD+'<p class="mlHint">Дальше не разобрал: «'+esc(sg.slice(cutAt).join(', '))+'» — '+esc(why[1])+'. Это не записал. Скажи проще: продукт и вес.</p>';
        }
      }
      return deferred(why[1]);
    }
    if(asked||QLEAD.test(bare)){
      /* вопрос без единого слова о еде («какая погода завтра») — не по теме: короткий отказ. Разбор хлеба и круп 22.11.2026 */
      var qf=namesFood(work), ours=!qf&&!!window.HappyKnow&&HappyKnow.ours(ORIG);
      if((qf&&!/\d/.test(bare)||ours)&&m.kind!=='photo'&&!m.inbox&&!m.dry&&!NEST){ var kg2=knowGap(chat,ORIG.trim(),m,true); if(kg2!=null) return kg2 }   // вопрос о еде вне знаний правил — модель или «пока не знаю» (Астамур 21.12.2026)
      /* сон, тренировки, самочувствие, привычки — тоже наши темы: знаний об этом пока нет, но это не «я помогаю только с едой» (Астамур, 23.12.2026) */
      return qf?deferred('вопрос о питании'):ours?p(esc(HappyKnow.SAY[HappyKnow.lang()].none)):offTopic();
    }
    var multi=tt.hits.length>1, clauses;
    if(live) clauses=live.map(function(c){ return {text:fixes(' '+c.text+' '),hit:c.t?{t:c.t,approx:c.approx,shift:0,amb:0}:null,dayShift:c.shift,meal:c.meal,note:c.note} });
    else if(multi){
      /* несколько времён в одной диктовке: части фразы режутся по «ещё / потом / затем», у каждой — своё время */
      clauses=[].concat.apply([],t.replace(/(\d)\.(\d)/g,'$1,$2').split(/[.;!?\n]+|\s(?:а\s+)?(?:еще|потом|затем|после этого)\s/).map(function(c){ return splitAtTimes(c.trim()) })).filter(Boolean).map(function(c){ var x=takeTimes(' '+c+' ',now); return {text:fixes(x.text),hit:x.hits[0]||null,dayShift:x.dayShift} });
      pmFix(clauses.map(function(c){ return c.hit }));
      var lastHit=null; clauses.forEach(function(c){ if(c.hit) lastHit=c.hit; else c.hit=lastHit });
      var first=clauses.filter(function(c){ return c.hit })[0]; clauses.forEach(function(c){ if(!c.hit) c.hit=first?first.hit:null });
    } else clauses=[{text:work,hit:tt.hits[0]||null,dayShift:tt.dayShift}];
    var order=0, ready=[], asks=[], miss=[], latin=[], orphan=null, today=curDate===todayISO(), others=[], guessed=null, guessedAll=[], pastMidnight=today&&now.getHours()<5;
    /* человек не ответил на «не нашёл…», а сказал заново — прежний вопрос снимается */
    if(S.ask&&!inlinePhrase(S,S.ask.q)&&(S.ask.kind==='name'||S.ask.kind==='what')&&S.pend[0]===S.ask.q){ S.pend.shift(); S.ask=null }
    clauses.forEach(function(c){
      /* «мама пила чай, а я кофе 200 мл» — рядом чужой едок: «я», «мне» — граница своей еды, их нельзя выбросить как вставку (своя и чужая еда, 30.11.2026) */
      var ctx=c.text; if(SP&&(hasW(SUBJ,' '+ctx+' ')||hasW(RECIP,' '+ctx+' ')||OTHER_EATER&&OTHER_EATER.test(ctx))) ctx=(' '+ctx+' ').replace(OWNW,'$1⊙').trim();
      FILLOK=true; var u; try{ u=understand(ctx.replace(FILL,' ')) } finally { FILLOK=false }
      if(SP&&m.kind!=='photo') weighedLater(u.lines,ctx);
      if(c.meal||m.calendarMeal)u.tailMeal=c.meal||m.calendarMeal;
      if(c.note) u.lines.forEach(function(l){ l.when=c.note });
      if(m.sorts) sortTag(u.lines,m.sorts);
      /* «миндаль, вес скажу позже» — обычную порцию не подставляем: спрашиваем вес, следующее число — ответ (карта ситуаций, 200) */
      if(m.weighLater&&c===clauses[clauses.length-1]){ var wl=u.lines[u.lines.length-1]; if(wl&&(!wl.explicit||wl.usual)&&(wl.fid||wl.ask==='pick'&&wl.alts.length&&!wl.noAuto)){ if(!wl.fid){ wl.fid=wl.alts[0]; wl.st='ok'; wl.picked=true } wl.explicit=false; wl.usual=false; wl.approx=false; wl.q=null; wl.u=null; wl.g=null; wl.ask='qty' } }
      if(u.orphan) orphan=u.orphan;
      if(u.others) others=others.concat(u.others);
      var shift=(c.hit?c.hit.shift:0)+(c.dayShift||0), date=curDate;
      /* за полночь, до 05:00: «сегодня» и ещё не наступивший час — прошедший день (карта ситуаций 188) */
      if(pastMidnight&&!shift){
        if(c.hit&&mins(c.hit.t)>mins(hm(now))+30){
          shift=-1;
          /* «выпил кофе в шесть» в половине первого ночи: ближайшие прошедшие шесть — 18:00, а не 06:00 (25.12.2026). Названо несколько часов — они идут по порядку дня, не трогаем */
          if(c.hit.amb&&c.hit.amb<12&&+c.hit.t.slice(0,2)===c.hit.amb&&clauses.every(function(x){ return !x.hit||x.hit===c.hit })) c.hit.t=pad2(c.hit.amb+12)+c.hit.t.slice(2);
        }
        else if(!c.hit&&!u.tailMeal&&!u.lines.some(function(l){ return l.meal })&&/(^|\s)сегодня(?!\s+ночью)(?=[\s,.;!?]|$)/.test(nrm(m.heard||m.text))) u.tailMeal='dn';
      }
      if(shift){ var d=new Date(curDate+'T12:00:00'); d.setDate(d.getDate()+shift); date=isoOf(d) }
      /* «в 10» + «на обед» — 10 утра; «в 7» + «на ужин» — 19:00: час без «утра/вечера» читаем по названному приёму */
      if(c.hit&&c.hit.amb){ var mk=(u.lines.filter(function(l){ return l.meal })[0]||{}).meal||u.tailMeal, hr=byMeal(c.hit.amb,mk); if(hr!=null) c.hit.t=pad2(hr)+c.hit.t.slice(2) }
      var time=c.hit?c.hit.t:(today&&!shift?hm(now):null);
      if(u.tailMeal) u.lines.forEach(function(l){ if(!l.meal) l.meal=u.tailMeal });
      var small=kcalOf(u.lines), grp='g'+(++SEQ), ukinds=u.lines.map(function(l){ return l.meal }).filter(function(k,i,a){ return k&&a.indexOf(k)===i }).length+(clauses.length>1?1:0);
      u.lines.forEach(function(l){
        if(m.inbox) l.inbox=m.inbox;
        /* selected — чат открыт: недостающее показывается строкой списка. Приём из кнопки вверху чата берётся, только если кнопку нажал сам человек:
           это то же, что сказать «на завтрак» (время приёма, ночное «на ужин» — по тем же правилам). Кнопку не трогали — приём выбирает бот по времени
           и правилам приёмов, как раньше; для другого дня без времени — спрашивает */
        var selected=!m.inbox&&chat.section&&sec(chat.section)?chat.section:null;
        var saidMeal=!!l.meal&&!m.calendarDaypart&&ukinds<2;
        if(selected&&chat.sectionPicked&&!l.meal&&!c.hit) l.meal=selected;
        var sk=l.meal||(time?secFor(date,time,small):autoSec()), ld=date, needMeal=!l.meal&&!time;
        /* «на завтрак…», сказанное вечером без времени: время «сейчас» завтраку не ставим — иначе завтрак «начнётся» вечером */
        var lt=time, own=l.meal&&time?mealTimes(date,l.meal,null):[], en0early=false;
        if(l.meal&&!c.hit&&today&&!shift&&mins(time)<300&&ORDK.indexOf(l.meal)>=0){
          /* ночью «на ужин…» без времени — это про вчерашний ужин */
          var dy=new Date(date+'T12:00:00'); dy.setDate(dy.getDate()-1); ld=isoOf(dy); lt=mealTime(ld,l.meal,null); if(lt){ guessed=lt; guessedAll.push(lt) }
        }
        /* Meal 34.72 (Астамур 08.12.2026): приём назван без времени, а до его начала сегодня больше часа — «на обед» в 8 утра.
           В разговоре спрашиваем: съел сейчас, это вчерашний приём или это текущий приём. Только утром (до 12:00 и до начала обеда) и только если приём назван
           словами один: «вечером», кнопка приёма, несколько приёмов в одной фразе и днём «на ужин бутерброд» — сразу в приём, без вопроса. Диктовки шортката — как раньше */
        else if(saidMeal&&!c.hit&&today&&!shift&&!m.inbox&&ORDK.indexOf(l.meal)>=0&&!own.length&&mealStart(l.meal)!=null&&mealStart(l.meal)-mins(time)>60&&mins(time)<720&&(mealStart('pm')==null||mins(time)<mealStart('pm'))){ en0early=true }
        else if(l.meal&&!c.hit&&own.length&&mins(time)-own[own.length-1]>NEAR){ lt=hmOf(own[own.length-1]); guessed=lt; guessedAll.push(lt) }   // «на ужин ещё…» позже — к тому ужину
        else if(l.meal&&!c.hit&&(!time||secFor(date,time,small)!==l.meal)){ var mt0=time?movedTime(date,l.meal,time,null):{t:mealTime(date,l.meal,null),set:true}; lt=mt0.t; if(mt0.set&&lt){ guessed=lt; guessedAll.push(lt) } }
        var en={order:order++,line:l,date:ld,t:lt,tm:!!c.hit,approx:!!(c.hit&&c.hit.approx),sec:sk,nightDefault:!!m.nightDefault,fry:m.kind==='photo'?'':String(m.storyOriginal||m.text||'')};
        if(en0early){ en.early=true; en.grp=grp }
        var name=l.spoken||l.name;
        if(name){
          var at=norm(String(m.text||'')).indexOf(norm(name));
          en.heard=at>=0?m.text.slice(at,at+name.length):name;
        }
        if(needMeal){ en.needMeal=true; en.grp=grp }
        l.t=lt; l.tm=c.hit?1:0; l.sec=sk;
        var tc=m.kind!=='photo'&&l.ask!=='range'&&l.ask!=='waste'&&l.ask!=='inc'&&!l.inc&&!l.split&&!l.fromDish&&!l.waste?tapFor(l):null;
        if(tc&&tc.n){ en.tap=tc; l.fid=tc.c.fid; l.st='ok'; l.q=tc.n*tc.c.q; l.u=tc.c.u; l.g=Math.round(tc.n*tc.g*10)/10; l.explicit=true; l.ask=null; l.picked=false; l.count=null }
        else if(tc&&l.fid===tc.c.fid) l.tapMiss=tc.c;
        var namedCake=m.explicitMealAfterFear&&l.explicit&&l.name==='торт'&&l.alts.length&&/^торт\s/i.test((FOODS[l.alts[0]]||{}).n||'');
        var said0=String(l.name||'').split(' ').filter(Boolean), take0=namedCake||!l.noAuto&&l.alts.some(function(x){ return covers(x,said0) });
        /* «тушёные овощи» — не «Лосось тушёный на овощах», «жареные овощи» — не «Блины жареные с овощами»: сказанное там только гарнир.
           Есть продукт, который сам так называется, — берётся он; нет — вопрос, а не молча чужое блюдо */
        if(m.kind!=='photo'&&l.ask==='pick'&&!namedCake&&garnish(l.alts[0],said0)){ l.alts=ownFirst(l.alts,said0); take0=take0&&!garnish(l.alts[0],said0)&&covers(l.alts[0],said0) }
        /* «мясо из духовки» — не «Мясо куропатки», «рыба из духовки» — не «Рыба-меч»: какое мясо и какая рыба, не сказано */
        else if(m.kind!=='photo'&&l.ask==='pick'&&take0&&!namedCake&&narrow(l.alts[0],said0)){ l.alts=wider(l.alts,said0); take0=false }
        if(m.kind!=='photo'&&l.ask==='pick'&&take0){
          l.fid=l.alts[0]; l.st='ok'; l.g=gramsFor(l.fid,l.q,l.u); l.picked=true; l.ask=l.range?'range':needQty(l)?'qty':null;
        }
        // A partial match on a flavour, without the named food, is not an alternative.
        if(selected&&!en.tap&&l.ask==='pick'){
          var keys=String(l.spoken||l.name).split(/\s+/).filter(Boolean);
          var nouns=keys.filter(function(w){return !W_ADJL.test(w)&&!NEUTRAL.test(w)});
          /* сам названный продукт (первое существительное) среди вариантов есть — это варианты, бот предлагает их, как раньше:
             «творог пятипроцентный» — «Творог 5%», «сайра слитая» — «Сайра». Совпал только вкус — продукта в базе нет */
          if(nouns.length&&keys.length>1&&!l.alts.some(function(fid){return covers(fid,[nouns[0]])})){
            l.ask='name';l.st='none';l.alts=[];l.fid=null;l.formContext=formContext({text:l.raw||l.name});
          }
        }
        if(SP&&m.kind!=='photo'&&!en.tap){ var e1=EATEN; if(l.cookDish||inDish(l,l)) EATEN=true; rawNow(l,said0,l.comp); methodFix(l,said0); EATEN=e1;   // «съел курицы» — готовая, а не сырая
          if(l.ask==='pick'&&!l.fid&&!Object.keys(statesOf(said0)).length) l.alts=(l.alts||[]).map(function(x){ return rawGuess(x)&&cookedId(x)||x }).filter(function(x,i,a){ return a.indexOf(x)===i }) }   // варианты на выбор — тоже готовые
        // Если в исходной фразе спрашивали о виде той же еды, очистка
        // рассказа не даёт права выбрать ближайшую карточку или счётчик.
        if(m.storyOriginal&&!l.ask&&(l.picked||l.tapFirst||l.generic)&&l.fid&&SP.storyFoodLookup(m.storyOriginal)){
          var originalLines=core(fixes(nrm(SP.prepare(m.storyOriginal))).replace(FILL,' ')).lines;
          var foodWords=tokensOf(l.name), prior=originalLines.find(function(line){
            var priorWords=tokensOf(line.name);
            if(line.ask!=='pick'||!line.noAuto&&line.alts.some(function(id){return covers(id,priorWords)}))return false;
            return foodWords.some(function(word){return priorWords.some(function(old){return sim(word,old)>=1.8})});
          });
          if(prior){
            l.alts=[l.fid].concat(l.alts||[],prior.alts||[]).filter(function(id,i,ids){return id&&ids.indexOf(id)===i&&related(id,foodWords)});
            if(l.alts.length){ l.fid=null; l.st='pick'; l.ask='pick'; l.noAuto=true; l.picked=false; delete en.tap }
          }
        }
        if(reference&&(reference.part||reference.choose)&&!en.tap) referenceMeasure(l,reference);
        if(m.calculatedWeight&&l.u==='г'&&l.q===m.calculatedWeight)l.g=m.calculatedWeight;
        if(m.kind==='photo'){ l.ask=l.ask||'photo'; asks.push(en) }
        else if(!l.ask&&needMeal){ l.ask='meal'; asks.push(en) }
        else if(!l.ask&&en.early){ l.ask='early'; asks.push(en) }
        else if(!l.ask) ready.push(en);
        else if(l.ask==='name'&&!/[а-яё]/i.test(String(l.name||''))){ latin.push(en) }   // Meal 33.12: латиница без единого русского слова — не еда, в список недостающего не идёт
        else if(l.ask==='name'&&!l.explicit&&NOT_DID.test(nrm(l.name))) return;   // «всю ночь не спал, утром йогурт» — не еда: молча, а не «в базе нет: ночь не спал»
        else if(l.ask==='name'&&(!l.explicit||l.km)&&!selected&&!(SP&&SP.similarKind&&SP.similarKind(String(l.name||'')))) miss.push(l);
        /* Meal 34.12: напитка нет в базе («компот из фейхоа») — не просто «в базе нет», а вопрос с похожими того же вида (решение Астамура 24.11.2026) */   // «пельмени 200 г» — с весом тоже «в базе нет», а не «что это?» (хвосты разборов, 22.11.2026)
        else asks.push(en);
      });
    });
    /* латиница рядом с понятной едой («50 г хлеба и пять листиков basil») — не терять молча, а спросить название; одна латиница, как раньше, — «не нашёл еды» (диктовка id 132, 27.11.2026) */
    if(latin.length&&(ready.length||asks.length||miss.length)) latin.forEach(function(en){ asks.push(en) });
    if(m.kind!=='photo'&&SP){
      /* килограмм и больше одного продукта без слова «съел» — это покупка или готовка, а не порция: «взвесила фарш, полтора кило» */
      var INGR=/^(фарш|мясо|говядин|свинин|баранин|телятин|куриц|курин|филе|рыба|мука|сахар|крупа|рис|гречк|макарон|масло|картофел|лук|морков|капуст|яйц|творог|сыр)/;
      var big=ready.concat(asks).filter(function(en){ var l=en.line; if(!l.fid||en.tap||!l.explicit||isDrink(l.fid)) return false;
        return l.g>=3000||l.g>=1000&&(INGR.test(norm(FOODS[l.fid].n))||SP.group(FOODS[l.fid],'шт')>0&&SP.group(FOODS[l.fid],'шт')<=150) })[0];   // килограмм арбуза съесть можно; килограмм фарша или двадцать котлет — нет
      var speech=window.HappyMealSpeechData;
      var portion=big&&FOODS[big.line.fid];
      var namedAsDrunk=portion&&actRx(speech.quantity_phrases.beer_catalogue).test(portion.b||'')&&speech.other_eater.drank.some(function(verb){return ORIG.trim().startsWith(verb+' ')});
      if(big&&!EATEN&&!namedAsDrunk) return p('Похоже, это для готовки, а не съедено: '+esc(String(foodName(big.line)).split(/[,(—]/)[0].trim().toLowerCase())+' '+fmt(big.line.g)+' г. В дневник ничего не записал.')+'<p class="mlHint">Если это твоя порция — скажи вес. Или скажи, сколько из этого досталось тебе.</p>';
      // Основной разбор хранит миллилитры в граммах. У доли оставляем названную единицу.
      if(share&&share.unit==='мл'&&ready.length+asks.length===1){
        var volume=(ready[0]||asks[0]).line;
        if(volume.u==='г'&&volume.explicit) volume.u=share.unit;
      }
      if(LEFT&&LEFT.k&&!LEFT.target&&ready.length===0&&asks.length===1){
        var pending=asks[0].line;
        if(pending.ask==='qty'||pending.ask==='pick'&&!pending.explicit) pending.portionShare=LEFT.k;
        else if(pending.ask==='pick'){pending.q=Math.round(pending.q*LEFT.k*100)/100; pending.g=gramsFor(pending.alts[0],pending.q,pending.u)}
      }
      /* «не доела, половину оставила» */
      if(LEFT&&LEFT.minus){ var lr=ready.filter(function(en){ return en.line.fid&&(en.tap||en.line.g>0) }).pop(), ll=lr&&lr.line;
        if(lr&&lr.tap){ if(!LEFT.mg&&lr.tap.n>LEFT.minus) lr.tap.n-=LEFT.minus }
        else if(ll&&(LEFT.mg?ll.u==='г':ll.u!=='г')&&ll.q>LEFT.minus){ ll.q=Math.round((ll.q-LEFT.minus)*100)/100; ll.g=gramsFor(ll.fid,ll.q,ll.u); ll.left='не доедено — записал съеденную часть' }
        else if(ll){ ll.approx=true; ll.usual=true; ll.left='не доедено — сколько осталось? «Меньше» — половина' } }
      else if(LEFT) ready.forEach(function(en){ var l=en.line; if(en.tap||!l.fid||!(l.g>0)||!leftHit(l)) return;
        if(LEFT.k){ l.q=shareQuantity(l.q,LEFT.k,l.u); l.g=gramsFor(l.fid,l.q,l.u); l.approx=true; l.left='не доедено — записал съеденную часть' }
        else { l.approx=true; l.usual=true; l.left='не доедено — сколько осталось? «Меньше» — половина' } });
    }
    /* блюда «А с Б» нет в базе, а части понятны: не спрашиваю «что именно?» — записываю по отдельности сразу (с 34.90); вопрос «Записать так?» — только когда неясно, весь ли вес на блюдо */
    if(m.kind!=='photo'){
      var allEn=ready.concat(asks), cpL=[]; allEn.forEach(function(en){ var cp=en.line.comp; if(cp&&!cp.ok&&cpL.indexOf(cp)<0) cpL.push(cp) });
      /* Meal 34.52 · «фасоль с киноа 200 г» — у части нет обычной меры («фасоль»), но вес всего блюда назван: часть делит его с остальными,
         а не уходит в вопрос «сколько?», пока весь вес достаётся второй части (Астамур, 02.12.2026) */
      if(!m.noAsk) cpL.forEach(function(cp){ if(!cp.total||cp.totDone||cp.lines.length<2) return;
        var qa=cp.lines.filter(function(l){ return l.ask==='qty'&&l.fid&&l.g>0&&!l.count&&!l.explicit });
        if(qa.length&&qa.length<cp.lines.length&&cp.lines.every(function(l){ return qa.indexOf(l)>=0||l.fid&&l.g>0&&(!l.ask||l.ask==='meal') })) qa.forEach(function(l){ l.ask=null }) });
      var cp0=cpL.filter(function(cp){ return cp.lines.length>1&&cp.lines.every(function(l){ return l.fid&&l.g>0&&(!l.ask||l.ask==='meal') }) })[0];
      /* «яблоко и 160 г риса с грибами» — рядом другая еда, «это всё блюдо?» уже не спросить: названный вес — всё блюдо, как в «рис с грибами 160 г».
         Масло, сметана и другая добавка — сверх веса, как раньше (карта ситуаций, 200) */
      if(cp0&&cp0.alt&&!cp0.total&&restN0(allEn,cp0,miss)&&!toppings(cp0.src)){
        var ch0=cp0.lines[0], cu0=SP.usual(FOODS[ch0.fid],false), cg0=cu0?gramsFor(ch0.fid,1,cu0):0;
        if(cg0>0) ch0.g=cg0; cp0.total=cp0.alt.g; cp0.alt=null;
      }
      if(cp0) splitTotal(cp0);   // части стали понятны только сейчас («творог» — какой?): названный вес всего блюда — тот же
      /* Meal 34.90 · части понятны — записываю сразу, без «Записать так?» (правило «понятное записывает сразу», Астамур, 14.12.2026);
         вопрос остаётся, только когда неясно, весь ли вес — на блюдо («200 г — это всё блюдо?») */
      var cpAlt=cp0&&cp0.alt&&!restN0(allEn,cp0,miss)&&!takeTimes(nrm(RAW0),now).hits.length;
      /* не уверен сам человек («какой — не видно», «или») или после «с» не еда («со своей порцией») — спрашиваю, как раньше */
      var cpAsk=cp0&&(cpAlt||/(^|\s)(не знаю|не видно|не помню|не уверен[а-я]*|какой[- ]то|какой не|или)(\s|$)/.test(nrm(RAW0))||/(^|\s)(?:с|со)\s+(?:сво|мо[ейиюя]|тво|наш|ваш|порци)/.test(nrm(cp0.src)));
      if(cp0&&m.dry&&!cpAsk) cp0=null;   // проба копии Amurio: правила запишут сами
      if(cp0&&m.noAsk&&cpAsk) cp0=null;   // старая диктовка шортката: не спрашивать, части уйдут в «не записал» (30.11.2026); понятные части пишутся сразу (34.90)
      if(cp0){
        if(m.dry) return {dry:1,clean:false,n:0};
        S.offer={nightDefault:!!m.nightDefault,meal:m.calendarMeal||(hasMeal(RAW0)?mealIn(RAW0).mk:null),inbox:m.inbox||null,at:m.at||null,raw:RAW0,src:cp0.src,key:cp0.key,n:cp0.n||1,eaten:EATEN,weighed:WEIGHED,left:LEFT,parts:cp0.lines.map(function(l){ return {fid:l.fid,q:l.q,u:l.u,g:l.g} }),alt:cp0.alt&&!restN0(allEn,cp0,miss)&&!takeTimes(nrm(RAW0),now).hits.length?cp0.alt.text:null};
        var restN=allEn.filter(function(en){ return en.line.comp!==cp0 }).length+miss.length;
        if(!cpAsk){ var cpSaid=cp0.lines.map(function(l){ return esc(String(foodName(l)).split(/,\s|\(|—/)[0].trim().toLowerCase())+' '+fmt(l.g)+' г' }).join(' и ');
          var cpO=S.offer, cpH=handle(chat,S,{kind:'text',text:'да'}), cpLc=S.commits.filter(function(c){ return !c.undone }).pop();
          if(cpLc&&!S.offer) S.cpLast={commit:cpLc,offer:cpO};
          return typeof cpH==='string'&&!cp0.own?p((cp0.named?esc(cp0.name)+' в базе нет':'Одним блюдом этого в базе нет')+', поэтому по отдельности: '+cpSaid+'.')+cpH:cpH }
        return p((cp0.named?esc(cp0.name)+' в базе нет. Предлагаю':'Одним блюдом этого в базе нет — предлагаю')+' записать по отдельности: '+
            cp0.lines.map(function(l){ return esc(String(foodName(l)).split(/,\s|\(|—/)[0].trim().toLowerCase())+' '+fmt(l.g)+' г' }).join(' и ')+'.')+
          p(S.offer.alt?'Записать так? Или '+fmt(cp0.alt.g)+' г — это всё блюдо? Можно сказать и свои граммы.':'Записать так? Или скажи свои граммы.')+(restN?'<p class="mlHint">Остальное из сообщения запишу вместе с этим.</p>':'')+chips([['offer:1','Записать так']].concat(S.offer.alt?[['offer:2',fmt(cp0.alt.g)+' г на всё блюдо']]:[]));
      }
    }
    if(m.dry) return {dry:1,clean:!asks.length&&!(orphan&&!ready.length),n:ready.length,miss:miss.length,nameless:!!asks.length&&asks.every(function(en){ return en.line.ask==='what' })};   // miss — чего нет в базе (копия Amurio: такую фразу отдаёт Haiku), nameless — «съел жирное»: продукт не назван   // проба: будет ли вопрос; в дневник ничего не идёт
    if(m.onlyAsk) ready=[];   // диктовка уже записана на этом устройстве, после перезагрузки возвращаются только её вопросы
    /* «Днём в 14:00 ел банан», а банан на 14:00 уже в дневнике; «на обед был плов», а плов в обеде уже есть — рассказ о записанном, а не вторая порция
       (карта ситуаций, 212). Другое время, другой вес, «ещё» — новая порция: «названо дважды — съедено дважды» (Астамур, 23.12.2026) */
    var told=[], toldH='', spec=[], saidT=nrm(S.said||m.text||''), LD=LIVE&&LIVE.data();
    if(SP&&LD&&m.kind!=='photo'&&!m.inbox&&!m.calculatedWeight&&!actRx(LD.more_word).test(saidT)){
      var ate=actRx(LD.ate).test(saidT);
      ready=ready.filter(function(en){ var l=en.line; if(en.tap||l.comp||!l.fid||!en.t||!en.tm&&!(ate&&LD.ate_at[en.sec]&&actRx(LD.ate_at[en.sec]).test(saidT))) return true;
        var its=day(en.date).items.filter(function(x){ return x.fid===l.fid&&!(m.wrote&&m.wrote.indexOf(x.id)>=0)&&!told.some(function(y){ return y.x===x })&&(en.tm?x.t===en.t:x.sec===en.sec) }), x=its.filter(function(x){ return !l.explicit||l.usual||l.q===x.q&&l.u===x.u })[0];
        if(x){ told.push({x:x,en:en}); return false }
        /* порцию тогда взял бот, а теперь назван вес: «в 14:00 банан» и вечером «в 14:00 был банан 200 г» — тот же банан */
        var ad=S.commits.reduce(function(a,c){ return c.undone?a:a.concat(c.add) },[]).filter(function(a){ return (a.line.usual||!a.line.explicit)&&!a.spec&&its.indexOf(a.item)>=0 })[0];
        if(ad&&!writeGuard()){ exactly(ad,l); spec.push(ad) } return !ad });
      if(told.length){
        toldH=p(esc(LD.say.already))+hisRows(told.map(function(y){ return y.x }))+p(esc(LD.say.already_more.replace('{food}',String(told[0].en.heard||(FOODS[told[0].x.fid]||{}).n||'').toLowerCase())));
        guessedAll=guessedAll.filter(function(t){ return ready.concat(asks).some(function(en){ return en.t===t }) }); guessed=guessedAll[guessedAll.length-1]||null;   // время ставилось тому, что уже записано
      }
    }
    /* Meal 33.9: «…и груша» записана обычной мерой (≈), а следом «и груша 200 г» — это уточнение той записи, а не вторая груша */
    var lc0=S.commits[S.commits.length-1];
    if(SP&&m.kind!=='photo'&&!m.calculatedWeight&&lc0&&!lc0.undone&&lc0.at&&now-lc0.at<(LIVE?LIVE.soon:120000)){
      ready=ready.filter(function(en){ var l=en.line; if(l.usual||!l.explicit||en.tap) return true;
        var ad=lc0.add.filter(function(a){ return a.line.usual&&!a.spec&&a.item.fid===l.fid&&day(a.date).items.indexOf(a.item)>=0 })[0]; if(!ad) return true;
        exactly(ad,l); spec.push(ad); return false });
    }
    if(spec.length) touch();
    var specH=spec.length?p('Уточнил:')+'<div class="mlRows">'+spec.map(function(a){ return row(a.line,true) }).join('')+'</div>':'';
    if(toldH) specH=toldH+specH;
    if(specH&&!ready.length&&!asks.length&&!miss.length) return specH+(S.pend.length?askHTML(S):'');
    /* «Пакет 45» посреди диктовки — число без еды, а слово похоже на еду, которую часто путает распознавание («багет»): не теряю молча,
       спрашиваю с кнопкой догадки; догадки — в словаре (orphan_guess, диктовка 153, Астамур 12.12.2026) */
    var og=orphan&&m.kind!=='photo'?orphanGuess(orphan):null;
    if(og){ var gl={id:'l'+(++SEQ),raw:orphan,q:og.q,u:'г',fid:null,alts:[og.fid],st:'none',name:'',explicit:true,ask:'pick',guess:og.word,g:gramsFor(og.fid,og.q,'г')};
      asks.push({line:gl,date:curDate,t:today?hm(now):null,tm:false,approx:false,sec:autoSec()}) }
    else if(orphan&&!ready.length&&!asks.length&&!miss.length){
      var ol={id:'l'+(++SEQ),raw:orphan,q:null,u:null,fid:null,alts:[],st:'none',name:'',explicit:false,ask:'what'};
      asks.push({line:ol,date:curDate,t:today?hm(now):null,tm:false,approx:false,sec:autoSec()});
    }
    if(m.kind==='photo'){
      if(!asks.length) return p('Не узнал еду на фото. Скажи или напиши, что это.');
      S.pend=S.pend.concat(asks);
      return p('На фото, похоже:')+'<div class="mlRows">'+asks.map(function(en){ return row(en.line,en.line.st==='ok') }).join('')+'</div><p class="mlHint">Вес на глаз — проверь в списке и сохрани.</p>';
    }
    if(others.length&&!m.inbox&&!m.dry) S.given={t:others.join(' ').replace(MK,' '),turn:S.turn||0};   // чужая доля — для «я съел её порцию», «остальное доел» (Т6)
    var othH=others.length?'<p class="mlHint">Не записал — это не съедено тобой: «'+esc(others.join('», «').replace(MK,'').replace(/\s+/g,' ').trim())+'».</p>':'';
    if(!ready.length&&!asks.length&&othH&&!miss.length) return kidAsk(m.text)?knowCase(m.text)||adultsOnly():othH;   // «жена сварила борщ, а я съел тарелку пельменей» — своё «нет в базе» не теряется (сверка З33, 15.12.2026)
    if(ready.length&&live&&live.some(function(c){ return c.miss==='train' })) othH+='<p class="mlHint">'+esc(LIVE.data().say.train_when)+'</p>';
    if(!ready.length&&!asks.length){
      if(miss.length) return missingFood(S,miss,false)+othH;
      if(/^[\s,]*(?:я\s+)?(?:с?ъел[аи]?|поел[аи]?|с?кушал[аи]?|выпил[аи]?|пил[аи]?|запиши)[\s.,!…]*$/i.test(String(m.text||''))) return p('Что именно?');   // «Я съел.» и замолчал — переспросить (как в копии Amurio, 07.12.2026)
      if((S.pend.length||S.ask)&&!m.inbox&&!m.dry&&LIVE&&LIVE.no(m.text)) return listWaiting(S,m.id)||askHTML(S);   // «нет» на вопрос, где «нет» — не ответ: вопрос повторяется
      return p('Не нашёл здесь еды. Ничего не записал.');
    }
    /* то же сообщение второй раз подряд за две минуты — возможно, повтор, а не вторая порция */
    /* Диктовка шортката старше трёх дней (решение Астамура 30.11.2026): понятное записать, о непонятном не спрашивать —
       назвать одной строкой, чтобы старые вопросы не висели неделями и не держали очередь */
    var oldH='';
    if(m.noAsk&&asks.length){
      oldH='<p class="mlHint">Диктовка старше трёх дней, поэтому не спрашиваю. Не записал: «'+esc(asks.map(function(en){ var l=en.line; return String(l.name||l.spoken||l.raw||'').replace(/\s+/g,' ').trim() }).filter(Boolean).join('», «'))+'». Если нужно, скажи это здесь с весом и днём.</p>';
      asks=[];
      if(!ready.length&&!miss.length) return specH+othH+oldH;
    }
    var key=bare, h=specH;
    var lastIn=S.commits.filter(function(c){ return c.add.length }).pop(), stays=!lastIn||lastIn.add.some(function(a){ return day(a.date).items.indexOf(a.item)>=0 });   // прошлую запись уже отменили — это не повтор
    if(!m.inbox&&!m.calculatedWeight&&S.last&&S.last.key===key&&now-S.last.at<120000&&ready.length&&!S.pend.length&&stays){
      ready.forEach(function(en){ en.line.ask='again' }); S.pend=ready.concat(asks); return askHTML(S);
    }
    var phraseId=null;
    asks.forEach(function(en){ twoOf(en.line) });
    if(MEATIS==='сыр') asks.forEach(function(en){ en.line.cook=STOVE?'stove':'weigh' });   // «взвешиваю мясо» → «Какое?» → «говядина»: всё ещё сырое
    var entries=ready.concat(asks), first=entries[0];
    var fromComposer=!m.inbox&&m.id&&(m.kind==='text'||m.kind==='voice');
    var previous=fromComposer&&S.pend.find(q=>inlinePhrase(S,q)&&entries.every(en=>!en.tap&&en.date===q.date&&en.sec===q.sec));
    var singleClarification=!ready.length&&asks.length===1&&(canClarify(asks[0].line)||asks[0].line.ask==='name');
    if(previous){
      phraseId=previous.phraseId;
      var phrase=S.phrases[phraseId], offset=phrase.nextOrder;
      collapseQuestions(S,phraseId);
      phrase.addOpen=false;
      entries.forEach((en,i)=>{
        en.order=offset+(en.order==null?i:en.order);
        en.phraseId=phraseId;
        en.inlineList=true;
      });
      phrase.nextOrder=1+Math.max(...entries.map(en=>en.order));
      if(!(m.batch&&phrase.batch===m.batch))h+=listReply(S,phraseId,m.id,entries.map(en=>en.line));   // команды одного ответа Amurio — список в том же ответе, строка не нужна
    }else if(fromComposer&&(entries.length>1||singleClarification)){
      phraseId=m.id;
      var inline=entries.every(en=>!en.tap);
      S.phrases[phraseId]={text:m.text,batch:m.batch||null,cancelled:false,inline:inline,singleClarification:singleClarification,date:first.date,t:first.t,sec:first.sec,tm:first.tm,approx:first.approx,nextOrder:order};
      entries.forEach(en=>{en.phraseId=phraseId;en.inlineList=inline});
      if(inline){
        // Snapshot catalog IDs by dictated position before any in-place edits.
        S.phrases[phraseId].originalFoods=Object.fromEntries(entries.map(en=>[en.order,en.line.fid||null]));
        h+='<div data-phrase-list="'+esc(phraseId)+'"></div>';
      }
    }
    if(ready.length){
      var c=commit(S,ready);
      if(c===false) return p('Чтобы записывать, войди в аккаунт.');
      h+=commitHTML(c,!!phraseId)+phrasePart(phraseId,(guessed?timeNote(live?guessedAll.filter(function(x,i,a){ return a.indexOf(x)===i }).join(', '):guessed):'')+othH); S.last={key:key,at:+now,phraseId:phraseId}; othH='';
    }
    if(miss.length) h+=missingFood(S,miss,true);
    /* новое неясное — вперёд: человек сейчас об этом; прежний вопрос вернётся следом */
    var waiting=S.pend.length;
    if(asks.length){ S.pend=asks.concat(S.pend) }
    h+=othH+oldH;
    if(S.pend.length) h+=askHTML(S)+phrasePart(S.pend[0].phraseId,S.pend.length>1&&!inlinePhrase(S,S.pend[0])?'<p class="mlHint">Потом спрошу ещё: '+(S.pend.length-1)+'.</p>':'');
    if(phraseId&&!S.phrases[phraseId].inline)h+='<div class="mbPhraseFooter" data-phrase-footer="'+esc(phraseId)+'">'+chips([['cancelPhrase:'+phraseId,'Отменить']])+'</div>';
    return h;
  }
  /* список недостающего в базе: что бот не нашёл и у чего нет веса штуки. Лаборатория — в памяти этого браузера */
  var MISSK='happy-meal-bot-miss';   // прежнее место в браузере, только для переезда
  function missGet(){ var b=botBag('botMiss'); return Object.keys(b).map(function(k){ return b[k] }).filter(function(x){ return x&&typeof x==='object'&&x.name }).sort(function(a,b){ return String(a.at||'')<String(b.at||'')?-1:String(a.at||'')>String(b.at||'')?1:0 }) }
  function missPut(x){ var b=botBag('botMiss'); b[x.k]=x; var ks=Object.keys(b); if(ks.length>300){ missGet().slice(0,ks.length-300).forEach(function(y){ delete b[y.k] }) } botSave() }
  function missClear(){ if(typeof DB!=='undefined'&&DB&&typeof DB==='object') delete DB.botMiss; else delete BOTMEM.botMiss; botSave() }
  /* «ночь не спал», «не успел поесть», «сколько, не знаю» — о дне и о весе, а не о продукте. «Компот не допил» сюда не входит: он назван */
  var NOT_DID=new RegExp('^\\s(?:(?:вс[ея]|весь|всю|цел(?:ый|ую)|почти|пока|еще|уже|так|опять|снова|сегодня|вчера|ноч(?:ь|ью)|день|днем|утр(?:о|ом)|вечер(?:ом)?|сколько|вес|точно|я|мы|и|но|а|что|доп(?:ил|ивал)[аи]?|до(?:ел|едал)[аи]?)\\s)*н[еи]\\s'+
      '(?:до конца|голод[а-я]*|(?:[а-я]+\\s)?(?:[а-я]{2,}л(?:а|о|и)?(?:ся|сь)?|с?мог(?:ла|ли|у)?|знаю|помню|хочу|буду|люблю|ем|пью|сплю|считаю|взвешиваю|успеваю|готовлю|работаю|хочется|спится|получается|надо|нужно))\\s');
  function missingFood(S,miss,recorded){
    miss.forEach(function(l){ missLog('нет в базе',l.name,l.raw) }); S.wordMiss={w:String(miss[miss.length-1].name||'').trim(),raw:miss[miss.length-1].raw||'',turn:S.turn||0};
    var names=esc(miss.map(function(l){ return l.name }).join(', '));
    return p('В базе нет: «'+names+'»'+(recorded?' — не записал':'. Ничего не записал')+', добавил в список недостающего.')+ownChip(miss);
  }
  function missLog(kind,name,said){
    name=String(name||'').trim(); if(!name||name.length<2) return;
    if(!/[а-яё]/i.test(name)) return;   // Meal 33.12: «log food please» — не название еды
    var k=kind+'|'+name.toLowerCase(), x=botBag('botMiss')[k];
    if(x&&typeof x==='object'){ x=Object.assign({},x,{n:(x.n||1)+1,at:todayISO()}); if(said) x.said=String(said).slice(0,80) } else x={k:k,kind:kind,name:name,said:String(said||'').slice(0,80),n:1,at:todayISO()};
    try{ missPut(x) }catch(e){}
  }
  /* Переезд прежних списков из памяти браузера в дневник аккаунта (21.12.2026): правило «чей список» — HappyStore.adoptDeviceList.
     Записи сводятся с тем, что уже есть: сочетание — по ключу, недостающее — по ключу с суммой счётчиков. */
  function botAdopt(uid){
    if(typeof HappyStore==='undefined'||!HappyStore.adoptDeviceList||typeof DB==='undefined'||!DB) return Promise.resolve([]);
    function saved(){ try{ if(typeof RO!=='undefined'&&RO) return false; save(); return typeof saveNow==='function'?saveNow():true }catch(e){ return false } }
    return Promise.all([
      HappyStore.adoptDeviceList(COMBK,uid,function(old){
        if(!old||typeof old!=='object'||Array.isArray(old)) return;
        var b=botBag('botCombos'); Object.keys(old).forEach(function(k){ var v=old[k]; if(!b[k]&&v&&(Array.isArray(v)||v.parts)) b[k]=Array.isArray(v)?{n:1,parts:v}:v }); return saved() }),
      HappyStore.adoptDeviceList(MISSK,uid,function(old){
        if(!Array.isArray(old)) return;
        var b=botBag('botMiss'); old.forEach(function(x){ if(!x||typeof x!=='object'||!x.k||!x.name) return; var y=b[x.k];
          b[x.k]=y?Object.assign({},y,{n:(y.n||1)+(x.n||1),at:String(y.at||'')>String(x.at||'')?y.at:x.at}):{k:x.k,kind:x.kind,name:x.name,said:String(x.said||'').slice(0,80),n:x.n||1,at:x.at||todayISO()} });
        var ks=Object.keys(b); if(ks.length>300) missGet().slice(0,ks.length-300).forEach(function(y){ delete b[y.k] });
        return saved() })
    ]);
  }
  function missText(){
    var L=missGet(); if(!L.length) return '';
    var g={}; L.forEach(function(x){ (g[x.kind]=g[x.kind]||[]).push(x) });
    return Object.keys(g).map(function(k){ return k.charAt(0).toUpperCase()+k.slice(1)+':\n'+g[k].map(function(x){ return '- '+x.name+(x.n>1?' ×'+x.n:'')+(x.said&&x.said.toLowerCase()!==x.name.toLowerCase()?' — «'+x.said+'»':'') }).join('\n') }).join('\n\n');
  }
  function missShow(){
    var t=missText(); if(!t) return p('Список недостающего пуст: пока всё нашлось.');
    return p('Чего не хватает в базе:')+'<pre class="mbMiss">'+esc(t)+'</pre>'+chips([['misscopy:x','Скопировать список'],['missclear:x','Очистить список']]);
  }
  /* Meal 33.37 · справка о приложении (решение Астамура 22.11.2026): «где / как» о функции — ответ из словаря bot/household-ru.js (app_help)
     и кнопка, которая открывает нужный экран. В дневник ничего не идёт, в список недостающего — тоже. Покупку, выход и удаление бот сам не делает. */
  function helpData(){ var D0=typeof window!=='undefined'&&window.HappyMealSpeechData; return D0&&D0.app_help||null }
  function helpEntry(id){ var H=helpData(); return H?(H.entries||[]).filter(function(e){ return e.id===id })[0]||null:null }
  function helpFill(txt){
    var R=typeof MealPeriods!=='undefined'&&MealPeriods.rules?MealPeriods.rules(DB):{kcal:150,gap:20,fast:{on:false}}, f=R.fast||{}, ck=typeof MealPeriods!=='undefined'&&MealPeriods.clock?MealPeriods.clock:function(m){ return pad2(Math.floor(m/60)%24)+':'+pad2(m%60) };
    var ver=(String(document.title||'').match(/Update\s+([\d.]+)/)||[])[1];
    return String(txt).replace('{kcal}',R.kcal).replace('{gap}',R.gap).replace('{version}',ver?'Amurio Meal '+ver:'последняя версия')
      .replace('{fast}',f.on?'Сейчас включён: '+ck(f.a)+'–'+ck(f.b)+'.':'Сейчас выключен.').replace(/\s+$/,'');
  }
  function helpReply(e){ return p(esc(helpFill(e.answer)))+chips([['go:'+e.id,e.button]])+'<p class="mlHint">Это справка. В дневник ничего не записал.</p>' }
  /* названа ли во фразе еда: слово узнано целиком или с него начинается название похожего продукта. «Час» и «зал» — не еда */
  function namesFood(t){
    var QW=/^(сколько|почему|зачем|как|какой|какая|какие|какое|чего|чем|можно|посоветуй|что|лучше|для|при|без|или)$/;
    try{ return t.split(/[^а-яёa-z0-9-]+/).filter(function(w){ return w.length>2&&!QW.test(w) }).some(function(w){
      var l=(parseText(w).lines||[])[0]; if(!l) return false; if(l.fid&&l.st==='ok') return true;
      var st=norm(w).slice(0,4); return (l.alts||[]).some(function(id){ return FOODS[id]&&norm(FOODS[id].n).indexOf(st)===0 }) }) }catch(e){ return true }
  }
  function helpFood(t){ var u; FILLOK=false; try{ u=core(fixes(' '+t+' ')) }catch(err){ return false } return !!(u&&u.lines.some(function(l){ return l.fid||(l.alts&&l.alts.length) })) }
  /* Явный вопрос о разделе — до запуска мастера и разбора еды. Общие слова вроде
     «дневник» сами по себе ничего не перехватывают. Ответы и переходы общие. */
  function appTopic(topics,t){
    return Object.keys(topics).find(function(id){ return actRx('(?:^| )(?:'+topics[id]+')').test(t) });
  }
  function navigation(H,t){
    var N=H.navigation, is=function(key){return actRx(N[key]).test(t)};
    if(is('food_or_measure')) return null;
    if(is('menu_more')&&!actRx(H.menu.said).test(t)) return p(esc(H.menu.answer))+canMenu();
    if(is('identity')) return p(esc(N.identity_answer))+canMenu();
    if(is('privacy')) return p(esc(N.privacy_answer))+canBtn('account');
    if(is('billing')) return p(esc(N.billing_answer))+canBtn('store');
    if(is('account')) return helpReply(helpEntry('account'));
    if(is('open_report')) return helpReply(helpEntry('report'));
    if(is('purchase')) return helpReply(helpEntry('store'));
    if(is('missing')) return p(esc(N.missing_answer))+canBtn('own_product');
    if(is('limits')){
      var A=actData().settings;
      return p(esc(actT(N.limits_answer,{min:A.kcal_min,max:A.kcal_max})))+canBtn('goals');
    }
    var topic=is('explain_snack')?'snack_rule':is('where')&&!actRx(H.composition.said).test(t)&&appTopic(N.topics,t);
    if(topic==='units') return p(esc(N.units_answer))+chips([canData().skills.find(function(x){return x.id==='measures'}).button]);
    if(topic==='snack_rule') return p(esc(helpFill(helpEntry(topic).answer)))+canBtn('periods');
    return topic?helpReply(helpEntry(topic)):null;
  }
  /* вопрос о самом приложении: «как / где / куда + действие» или «что ты умеешь» (словарь app_help.ask_app) */
  function appAsked(text){
    var H=helpData(); if(!H) return false;
    var t=nrm(text).replace(/[?!.,…:;]+/g,' ').replace(/\s+/g,' ').trim();
    return !!t&&(actRx(H.ask_app).test(t)||!!H.menu&&new RegExp(H.menu.said).test(t));
  }
  function appHelp(text,early){
    var H=helpData(); if(!H) return null;
    var t=nrm(text).trim().replace(/[?!.,…\s]+$/,'').replace(/[,]/g,' ').replace(/\s+/g,' ').trim(); if(!t) return null;
    if(early) return navigation(H,t.replace(/[?!.…:;]+/g,' ').replace(/\s+/g,' ').trim());
    if(H.open_menu&&H.menu&&new RegExp(H.open_menu.said).test(t)) return p(esc(H.open_menu.answer))+chips((H.menu.buttons||[]).map(helpEntry).filter(Boolean).map(function(e){ return ['help:'+e.id,e.title] }));   // «открой» без раздела (З32, 15.12.2026)
    if(H.menu&&new RegExp(H.menu.said).test(t)) return p(esc(H.menu.answer))+chips((H.menu.buttons||[]).map(helpEntry).filter(Boolean).map(function(e){ return ['help:'+e.id,e.title] }));
    var cm=H.composition&&t.match(new RegExp(H.composition.said));
    if(cm){ var food=(cm[1]||'').trim(), id=null;
      if(food){ try{ var u=core(fixes(' '+food+' ')), l=u&&u.lines.length===1?u.lines[0]:null; id=l&&(l.fid||(l.ask==='pick'&&!l.noAuto?l.alts[0]:null)) }catch(err){} }
      if(id&&FOODS[id]) return p(esc(H.composition.answer_food))+'<div class="mlRows">'+row({fid:id,q:100,u:'г',g:100,name:''},true,'')+'</div>';
      return p(esc(H.composition.answer)) }
    var q=new RegExp(H.question_words).test(t)||/\?\s*$/.test(String(text));
    var bare=!q&&!/\d/.test(t)&&t.split(' ').length<=(H.max_bare_words||4);
    if(!q&&!bare) return null;
    var hit=(H.entries||[]).filter(function(e){ return (q||e.bare_ok)&&new RegExp(e.said).test(t) })[0];
    if(!hit) return null;
    if(hit.id==='journal'&&window.HappyKnow&&HappyKnow.goal(t)&&!/журнал|истори|статистик|запис|показател|прошл|вчерашн/.test(t)) return null;   // «как накачать пресс за месяц» — о цели, а не о прошлых днях
    if(bare&&!(H.not_food&&new RegExp(H.not_food).test(t))&&(helpFood(t)||(SP&&SP.eaten&&SP.eaten(String(text))))) return null;   // «цели» — не «курица целая» (07.12.2026)
    return helpReply(hit);
  }
  function helpOpen(id){
    var e=helpEntry(id), o=e&&e.open; if(!o||typeof go!=='function') return;
    go(o.screen);
    setTimeout(function(){
      try{
        if(o.call==='periods'&&typeof MealPeriods!=='undefined'&&MealPeriods.open){ MealPeriods.open(); return }
        var box=document.querySelector('[data-screen="'+o.screen+'"]'), label=o.click||o.find; if(!box||!label) return;
        var el=[].slice.call(box.querySelectorAll(o.click?'button':'h2,h3,button')).filter(function(x){ return x.offsetParent&&x.textContent.replace(/\s+/g,' ').trim().indexOf(label)===0 })[0];
        if(!el) return; el.scrollIntoView({block:'center'}); if(o.click) el.click();
      }catch(err){}
    },150);
  }
  function ownChip(miss){ return miss.length===1&&typeof MealOwnProductFlow!=='undefined'&&MealOwnProductFlow?chips([['ownname:'+encodeURIComponent(miss[0].name),'Завести свой продукт']]):'' }
  /* ── Meal 33.37 · короткие команды «внеси за меня» (слой 2 бота-гида, Астамур 23.11.2026): избранное, фастинг вкл/выкл
     и статус, базы продуктов, прошлые дни и среднее за неделю. Слова и ответы — в словаре (app_actions); каждое изменение —
     с кнопкой «Отменить». Покупка, выход, удаление и выгрузка через бота не делаются ── */
  function actData(){ var D0=typeof window!=='undefined'&&window.HappyMealSpeechData; return D0&&D0.app_actions||null }
  function actRx(s){ try{ return s?new RegExp(s):null }catch(e){ return null } }
  function actT(s,v){ return String(s||'').replace(/\{(\w+)\}/g,function(m,k){ return v&&v[k]!=null?v[k]:'' }) }
  function actUndoChip(S,fn,extra){ var A=actData(); S.acts=S.acts||[]; S.acts.push(fn); return chips([['act:undo:'+(S.acts.length-1),A.undo_button||'Отменить']].concat(extra||[])) }
  function actSignIn(){ return typeof writeGuard==='function'&&writeGuard()?p(esc(actData().answer_sign_in)):null }
  /* продукт из слов: {fid} — один; {alts} — выбрать; null — нет в базе */
  function actFood(t){ var u; FILLOK=false; try{ u=core(fixes(' '+t+' ')) }catch(e){ return null }
    var l=u&&u.lines.length===1?u.lines[0]:null; if(!l) return null;
    var al=(l.alts||[]).filter(function(id){ return FOODS[id]&&MealSources.available(DB,FOODS[id]) });
    if(l.fid&&FOODS[l.fid]&&l.ask!=='pick') return {fid:l.fid};
    if(al.length===1) return {fid:al[0]};
    return al.length?{alts:al.slice(0,4)}:(l.fid&&FOODS[l.fid]?{fid:l.fid}:null) }
  function actFav(S,on,fid){
    var A=actData().favorites, f=FOODS[fid]; if(!f) return null;
    if(isFav(fid)===on) return p(esc(on?A.answer_already_on:A.answer_already_off)+' <b>'+esc(f.n)+'</b>.');
    var g=actSignIn(); if(g) return g;
    setMealRowFavorite(fid,on); touch();
    return p(esc(on?A.answer_added:A.answer_removed))+'<div class="mlRows">'+row({fid:fid,q:100,u:'г',g:100,name:''},true,'')+'</div>'+
      actUndoChip(S,function(){ if(isFav(fid)!==on) return false; setMealRowFavorite(fid,!on); touch(); return true });
  }
  function actFavSaid(S,on,what){
    var A=actData().favorites, r=actFood(what);
    if(!r) return p(esc(actT(A.answer_none,{food:what})));
    if(r.fid) return actFav(S,on,r.fid);
    return p(esc(A.answer_pick))+chips(r.alts.map(function(id){ return ['act:fav:'+(on?1:0)+':'+id,FOODS[id].n] }));
  }
  /* «добавь это в избранное», «добавь в избранное» сразу после записи — продукт последней записи этого диалога (одна строка, не отменена).
     Без записи или строк несколько — спросить, что добавить; глагол «добавь» продуктом не ищется (иначе — «Фосфатная добавка») */
  function actFavLast(S,on){
    var A=actData().favorites, cs=S.commits||[];
    for(var i=cs.length-1;i>=0;i--){ var c=cs[i]; if(!c.add||!c.add.length) continue; if(c.undone) break;
      if(c.add.length!==1||(S.turn||0)-(c.turn||0)>2) break;
      var a=c.add[0], it=((DB.days[a.date]||{}).items||[]).filter(function(x){ return x===a.item||x.id&&x.id===a.item.id })[0];
      if(it&&FOODS[it.fid]) return actFav(S,on,it.fid); break }
    return p(esc(on?A.answer_which_add:A.answer_which_remove));
  }
  function actFavList(){
    var A=actData().favorites, L=(DB.favs||[]).filter(function(id){ return FOODS[id] });
    if(!L.length) return p(esc(A.answer_list_empty));
    return p(esc(A.answer_list))+'<div class="mlRows">'+L.slice(0,12).map(function(id){ return row({fid:id,q:100,u:'г',g:100,name:''},true,'') }).join('')+'</div>'+
      (L.length>12?'<p class="mlHint">И ещё '+(L.length-12)+'.</p>':'')+(helpEntry('favorites')?chips([['go:favorites','Открыть избранное']]):'');
  }
  function actFastOK(){ return typeof MealFast!=='undefined'&&typeof MealPeriods!=='undefined'&&MealPeriods.rules&&MealFast.turned }
  function actFastSet(S,on,said){
    var A=actData().fasting; if(!actFastOK()) return null;
    var R=MealPeriods.rules(DB), f=R.fast, ck=MealPeriods.clock, v={a:ck(f.a),b:ck(f.b)};
    var sc=on&&said&&String(said).match(actRx(A.scheme)), h=Math.round(((f.b-f.a+1440)%1440||1440)/6)/10;
    if(sc&&+sc[1]+ +sc[2]===24&&+sc[1]!==h) return p(esc(actT(A.answer_scheme_other,{a:v.a,b:v.b,h:String(h).replace('.',','),s:sc[1],e:sc[2]})))+chips([['go:fasting','Открыть']]);
    if(!!f.on===on) return p(esc(actT(on?A.answer_already_on:A.answer_already_off,v)));
    var g=actSignIn(); if(g) return g;
    var before=JSON.stringify(DB.mealRules||null), now=Date.now(), nf=MealFast.turned(f,on), hist=MealFast.record(DB,nf,now);
    DB.mealRules=Object.assign({kcal:R.kcal,gap:R.gap},DB.mealRules||{},{fast:nf,fastVersions:hist}); touch();
    var after=JSON.stringify(DB.mealRules), note='';
    if(on){ try{ note=MealFast.startNote?MealFast.startNote(now):'' }catch(e){} if(nf.d&&nf.d.length<7) note=(note?note+'. ':'')+A.answer_days }
    return p(esc(actT(on?A.answer_on:A.answer_off,v)))+(note?'<p class="mlHint">'+esc(note.replace(/\.?$/,'.'))+'</p>':'')+
      actUndoChip(S,function(){ if(JSON.stringify(DB.mealRules)!==after) return false; DB.mealRules=JSON.parse(before); if(!DB.mealRules) delete DB.mealRules; touch(); return true });
  }
  function actFastStatus(){
    var A=actData().fasting; if(!actFastOK()) return null;
    var R=MealPeriods.rules(DB), f=R.fast, ck=MealPeriods.clock, v={a:ck(f.a),b:ck(f.b)}, now=Date.now(), st=null;
    try{ st=MealFast.live(DB,now,MealFast.rows) }catch(e){}
    if(st&&st.state==='run'){ var pr=MealFast.progress(st,now); return p(actT(A.answer_run,{till:esc(pr.till),left:esc(pr.left)})) }
    if(st&&st.state==='broken') return p(esc(actT(A.answer_broken,{at:MealFast.clock(st.at),by:st.by&&st.by.name?' — '+st.by.name:''})));
    if(!f.on) return p(esc(actT(A.answer_off_status,v)))+chips([['act:fast:on','Включить фастинг']]);
    var up=null; try{ up=MealFast.nextStart(DB,now,MealFast.rows)||MealFast.upcoming(DB,now) }catch(e){}
    if(up) return p(esc(actT(A.answer_upcoming,{when:MealFast.when(up,now),at:MealFast.clock(up)})));
    return p(esc(actT(A.answer_on_idle,v)));
  }
  /* «Можно поесть?» при идущем окне — только факт: окно твоя настройка, еда прервёт фастинг сегодня (разбор Веры, 20.12.2026). */
  function actFastMayEat(){
    var A=actData().fasting; if(!actFastOK()) return null;
    var f=MealPeriods.rules(DB).fast, now=Date.now(), st=null; if(!f.on) return null;
    try{ st=MealFast.live(DB,now,MealFast.rows) }catch(e){}
    if(!st||st.state!=='run') return actFastStatus();
    return p(actT(A.answer_may_eat,{till:esc(MealFast.progress(st,now).till)}))+chips([['act:fast:eat',A.may_eat_yes],['act:fast:later',A.may_eat_no]]);
  }
  function actFastMayEatTap(yes){
    var A=actData().fasting, st=null, now=Date.now(); if(!actFastOK()) return null;
    try{ st=MealFast.live(DB,now,MealFast.rows) }catch(e){}
    if(yes) return p(esc(st&&st.state==='run'?A.answer_may_eat_yes:A.answer_may_eat_yes_free));
    return st&&st.state==='run'?p(esc(actT(A.answer_may_eat_no,{till:MealFast.progress(st,now).till}))):actFastStatus();
  }
  function actCatName(id){ var c=MealSources.catalog.filter(function(x){ return x.id===id })[0]; return c?c.name:id }
  function actCatApply(id,on){
    if(!MealSources.setEnabled(DB,id,on)) return false;
    var L={USDA:'MealUSDA',DESSERT:'MealDesserts',PRESERVE:'MealPreserves',GAME:'MealGame',KFCT:'MealKfct',CIQUAL:'MealCiqual',COFID:'MealCofid'}[id];
    if(on&&L&&window[L]&&window[L].load) try{ window[L].load() }catch(e){}
    try{ if(typeof rebuildLib==='function') rebuildLib() }catch(e){}
    touch(); return true;
  }
  function actCat(S,on,id){
    var A=actData().catalogs, v={name:actCatName(id)};
    if(MealSources.paid(id)&&!MealSources.purchased(id)) return p(esc(actT(A.answer_paid,v)))+chips([['go:store','Открыть «Сборники»']]);
    if(MealSources.enabled(DB,id)===on) return p(esc(actT(on?A.answer_already_on:A.answer_already_off,v)));
    var g=actSignIn(); if(g) return g;
    if(!actCatApply(id,on)) return p(esc(actT(A.answer_last,v)));
    return p(esc(actT(on?A.answer_on:A.answer_off,v)))+actUndoChip(S,function(){ if(MealSources.enabled(DB,id)!==on) return false; return actCatApply(id,!on) });
  }
  function actCatList(){
    var A=actData().catalogs;
    return p(esc(A.answer_list))+'<p class="mbSum">'+MealSources.catalog.filter(function(c){ return !MealSources.paid(c.id)||MealSources.purchased(c.id) })
      .map(function(c){ return esc(c.name)+' — '+(MealSources.enabled(DB,c.id)?'включена':'выключена') }).join('<br>')+'</p>'+chips([['go:catalogs','Открыть базы']]);
  }
  function actWhen(iso){ var t=todayISO(), y=new Date(t+'T12:00:00'); y.setDate(y.getDate()-1);
    if(iso===isoOf(y)) return 'вчера'; y.setDate(y.getDate()-1); if(iso===isoOf(y)) return 'позавчера';
    var d=new Date(iso+'T12:00:00'); return d.getDate()+' '+['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'][d.getMonth()] }
  function actItems(iso){ var e=DB.days&&DB.days[iso]; return (e&&e.items)||[] }
  function actDay(iso,kcalOnly,label){
    var A=actData().past_days, items=actItems(iso), w=label||actWhen(iso), open=chips([['act:day:'+iso,A.button_open]]);
    if(!items.length) return p(esc(actT(A.answer_day_empty,{when:w})))+open;
    var s=sumOf(items), h=p(esc(actT(A.answer_day,{when:w}))+' <b>'+Math.round(s.k)+' ккал</b>')+'<p class="mbSum">Б '+fmt(s.p)+' г · Ж '+fmt(s.f)+' г · У '+fmt(s.c)+' г · записей: '+items.length+'</p>';
    if(!kcalOnly) sectionsForDate(iso).forEach(function(S0){
      var it=items.filter(function(x){ return x.sec===S0.k }); if(!it.length) return;
      h+=p('«'+esc(S0.t)+'» · '+Math.round(sumOf(it).k)+' ккал')+'<div class="mlRows">'+it.map(function(x){ return row({fid:x.fid,q:x.q,u:x.u,g:x.g,name:''},true,x.t||'') }).join('')+'</div>';
    });
    return h+open;
  }
  function actWeek(){
    var A=actData().past_days, end=new Date(todayISO()+'T12:00:00'), got=[], from='', to='';
    for(var i=6;i>=0;i--){ var d=new Date(end); d.setDate(d.getDate()-i); var iso=isoOf(d), it=actItems(iso); if(i===6) from=iso; if(i===0) to=iso; if(it.length) got.push(sumOf(it)) }
    if(!got.length) return p(esc(A.answer_week_empty));
    var n=got.length, s=got.reduce(function(a,x){ a.k+=x.k; a.p+=x.p; a.f+=x.f; a.c+=x.c; return a },{k:0,p:0,f:0,c:0}), dm=function(iso){ var d=new Date(iso+'T12:00:00'); return d.getDate()+' '+['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'][d.getMonth()] }, rng=function(a,b){ return a.slice(0,7)===b.slice(0,7)?(+a.slice(8))+'–'+dm(b):dm(a)+' – '+dm(b) };
    return p(esc(actT(A.answer_week,{n:n,range:rng(from,to)}))+' <b>'+Math.round(s.k/n)+' ккал</b>')+'<p class="mbSum">Б '+fmt(s.p/n)+' г · Ж '+fmt(s.f/n)+' г · У '+fmt(s.c/n)+' г в день</p>';
  }
  function actPast(t){
    var A=actData().past_days, ate=actRx(A.ate).test(t), kc=actRx(A.kcal).test(t), sh=actRx(A.show).test(t);
    if(actRx(A.week_alone)&&actRx(A.week_alone).test(t)) return actWeek();
    if(!ate&&!kc&&!sh) return null;
    if((ate||kc)&&actRx(A.week).test(' '+t+' ')&&actRx(A.week_need).test(' '+t+' ')) return actWeek();
    var dw=dayWords(' '+t.replace(/(^|\s)(?:за\s+)?((?:прошл\S+\s+)?(?:понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье))(?=\s|$)/,' в $2')+' ');
    if(!dw.shift) return null;
    var d=new Date(curDate+'T12:00:00'); d.setDate(d.getDate()+dw.shift);
    if(ate&&!kc || t.startsWith(A.food_question+' ')) QSET={kind:'eatenDay'};
    return actDay(isoOf(d),kc&&!ate);
  }
  /* ── Meal 34 · вопрос-умение (Астамур 25.11.2026): «ты можешь записать замер?» → «Да», как сказать и кнопка на экран;
     конкретная просьба после «можешь» — обычная фраза; покупку, выход, выгрузку, тему — «Нет, сам». Слова — словарь can_do. ── */
  function canData(){ var D0=typeof window!=='undefined'&&window.HappyMealSpeechData; return D0&&D0.can_do||null }
  function canBtn(id){ var e=id&&typeof helpEntry==='function'&&helpEntry(id); return e?chips([['go:'+e.id,e.button]]):'' }
  /* {html} — ответ; {text} — просьба без «можешь», дальше как обычная фраза; null — не вопрос-умение */
  function canMenu(){ var H=typeof helpData==='function'&&helpData(); return H&&H.menu?chips(H.menu.buttons.map(function(id){ var e=helpEntry(id); return e?['go:'+e.id,e.title]:null }).filter(Boolean)):'' }
  function unsupportedRequest(C,t){
    var direct=C.never.find(function(rule){return rule.direct&&actRx(rule.direct).test(t)});
    if(!direct||SP&&SP.eaten(t)||C.direct_keep&&actRx(C.direct_keep).test(t))return null;
    return direct.answer?p(esc(direct.answer)):offTopic();
  }
  function canAct(text){
    var C=canData(); if(!C) return null;
    var t=nrm(text).trim().replace(/[?!.,…\s]+$/,'').replace(/\s+/g,' '), m0=t.match(actRx(C.ask));
    var words=t.replace(/[?!.,…:;]+/g,' ').replace(/\s+/g,' ').trim();
    if(!actRx(C.concrete).test(words)&&actRx(C.ability.question).test(words)){
      var topic=appTopic(C.ability.topics,words);
      if(topic) return skillReply(C,C.skills.find(function(x){return x.id===topic}));
    }
    if(!m0){
      var unavailable=unsupportedRequest(C,t);
      return unavailable?{html:unavailable}:null;
    }
    var rest=m0[1].trim(), w=rest.split(' '), able=actRx(C.capability).test(' '+t.slice(0,t.length-rest.length)+' ');
    if(C.verbs[w[0]]) w[0]=C.verbs[w[0]]; var cmd=w.join(' ');
    for(var i=0;i<C.never.length;i++) if(actRx(C.never[i].said).test(' '+rest+' ')) return {html:C.never[i].answer?p(esc(C.never[i].answer))+canBtn(C.never[i].help):offTopic()};
    if(actRx(C.concrete).test(' '+rest+' ')) return {text:cmd};   // «можешь записать банан 120 г» — просто просьба
    var specific=C.specific_questions.find(function(q){return actRx(q.rest).test(rest)});
    var sk=specific&&C.skills.find(function(x){return x.id===specific.skill});
    for(var j=0;j<C.skills.length&&!sk;j++) if(actRx(C.skills[j].said).test(' '+rest+' ')||actRx(C.skills[j].said).test(' '+cmd+' ')) sk=C.skills[j];   // «повторять» → «повтори»
    if(!able&&!specific){   // «можешь …» с чем-то кроме слов умения — просьба: «можешь удалить мой продукт сырники»
      var left=' '+w.slice(C.verbs[rest.split(' ')[0]]?1:0).join(' ')+' ';
      if(sk) left=left.replace(new RegExp(sk.said,'g'),' ').replace(new RegExp(sk.said,'g'),' ');
      left=left.split(' ').filter(function(x){ return x&&x.length>1&&C.stop.indexOf(x)<0&&!C.verbs[x] }).join(' ');
      if(left&&(sk||isFood(cmd))) return {text:cmd};
    }
    return sk?skillReply(C,sk,specific&&specific.answer):{html:p(esc(C.unknown))+canMenu()};
  }
  function skillReply(C,sk,answer){
    if(sk.id==='measures') QSET={kind:'unitHelp'};
    var btn=sk.menu?canMenu():sk.button?chips([sk.button]):canBtn(sk.help);
    if(sk.id==='counters') btn=chips([['st:counter:@start',window.HappyMealSpeechData.my_things.counter.new_button]]);
    if(sk.id==='composition') btn=canBtn('catalogs');
    if(sk.id==='food') btn=canBtn('diary');
    return {html:p(esc(answer||sk.answer))+btn+(sk.menu?'':'<p class="mlHint">'+esc(C.hint)+'</p>')};
  }
  /* ── Meal 34 · замеры тела со слов (Астамур 24.11.2026, «Да» на план): «талия 82, грудь 100» → общие «Замеры тела»
     (документ sport/body, тот же, что экран журнала, Day и Sport). Формат читает и пишет только shared/happy-measurements.js:
     здесь — разбор слов (словарь body_measurements) и вызов его read/compose/saveChanges/removeChanges. ── */
  function bodyData(){ var D0=typeof window!=='undefined'&&window.HappyMealSpeechData; return D0&&D0.body_measurements||null }
  function bodyDoc(){ try{ return typeof MealData!=='undefined'&&MealData.signedIn()&&typeof HappyMeasurements!=='undefined'?MealData.store.shared(HappyMeasurements.DOC.app,HappyMeasurements.DOC.name):null }catch(e){ return null } }
  function bodyWords(list){ return (list||[]).map(function(w){ return nrm(w).trim().split(' ') }).sort(function(a,b){ return b.length-a.length }) }
  function bodyAt(tk,i,ws){ for(var k=0;k<ws.length;k++){ var w=ws[k], ok=w.length&&i+w.length<=tk.length; for(var j=0;ok&&j<w.length;j++) if(tk[i+j]!==w[j]) ok=false; if(ok) return w.length } return 0 }
  function bodyNum(v){ return String(Math.round(v*10)/10).replace('.',',') }
  function bodyDate(iso){ return iso.slice(8,10)+'.'+iso.slice(5,7) }
  function bodyVal(key,v){ return bodyNum(v)+(key==='weight'?' кг':' см') }
  /* фраза → {segs:[{pl,side,v}], shift, strong} или null, если в ней есть что-то кроме замеров */
  function bodyParse(text){
    var B=bodyData(); if(!B) return null;
    if(SP&&SP.numbers) text=SP.numbers(nrm(text));   // Meal 34.40 · «шея тридцать семь сантиметров» — числа словами (аудит Codex A1)
    var t=nrm(String(text).replace(/(\d)[,.](\d)/g,'$1·$2')).replace(/[,;:!?.…—–-]+/g,' ').replace(/·/g,'.').replace(/(\d)(см|кг)(?=\s|$)/g,'$1 $2').replace(/\s+/g,' ').trim();
    if(!t) return null;
    if(text.includes('?')&&actRx(B.weight_statement).test(t)) return null;
    t=t.replace(actRx(B.dated_weight),'$1 $2');
    t=t.replace(actRx(B.spoken_half),'$1.5');
    var tk=t.split(' '), PL=B.places.map(function(x){ return {pl:x,ws:bodyWords(x.words)} }), SD={}, sideKeys=Object.keys(B.sides);
    sideKeys.forEach(function(k){ SD[k]=bodyWords(B.sides[k]) });
    var FL=bodyWords(B.fillers), ST=bodyWords(B.strong), DW={}; Object.keys(B.day_words||{}).forEach(function(k){ DW[k]=bodyWords(B.day_words[k]) });
    var segs=[], cur=null, side=null, last=null, shift=0, strong=false, i=0;
    while(i<tk.length){
      var w=tk[i], n, hit=0;
      for(var a=0;a<PL.length&&!hit;a++){ n=bodyAt(tk,i,PL[a].ws); if(n){ if(cur&&cur.v==null) return null; var pl0=PL[a].pl;
          if(side&&!pl0.pair&&tk[i+n-1]==='бедра'){ var th=B.places.filter(function(x){ return x.pair&&x.name==='бедро' })[0]; if(th) pl0=th }   // «обхват левого бедра» — бедро, а не бёдра (Meal 34.40, аудит Codex A1)
          cur={pl:pl0,side:side,v:null}; side=null; hit=n;
        for(var z=i;z<i+n;z++) if(bodyAt(tk,z,ST)) strong=true } }   // «обхват шеи 38» — точно замер
      if(hit){ i+=hit; continue }
      for(var b=0;b<sideKeys.length&&!hit;b++){ n=bodyAt(tk,i,SD[sideKeys[b]]); if(n){ hit=n; if(cur&&cur.v==null&&cur.pl.pair) cur.side=sideKeys[b]; else if(!cur&&last&&last.pl.pair&&!last.side) last.side=sideKeys[b]; else side=sideKeys[b] } }   // «бицепс 35 правый», «предплечье 28 оба»
      if(hit){ i+=hit; continue }
      if(/^\d+(\.\d+)?$/.test(w)){
        var v=parseFloat(w);
        if(!cur&&side&&last&&last.pl.pair){ cur={pl:last.pl,side:side,v:null}; side=null }   // «правый бицепс 35, левый 34»
        if(!cur||cur.v!=null) return null;
        cur.v=v; segs.push(cur); last=cur; cur=null; i++; continue }
      for(var d in DW){ n=bodyAt(tk,i,DW[d]); if(n){ hit=n; if(+d) shift=+d; break } }
      if(hit){ i+=hit; continue }
      n=bodyAt(tk,i,ST); if(n) strong=true;
      n=n||bodyAt(tk,i,FL); if(n){ i+=n; continue }
      return null;
    }
    if(cur||!segs.length) return null;
    for(var s=0;s<segs.length;s++){ var R=segs[s].pl.unit==='кг'?B.kg_range:B.cm_range; if(segs[s].v<R[0]||segs[s].v>R[1]) return {bad:segs[s]} }
    return {segs:segs,shift:shift,strong:strong};
  }
  /* что ещё спросить: сторона у парного места, верх или низ у живота */
  function bodyNeed(seg){ return seg.pl.pair&&!seg.side||seg.pl.choose&&!seg.key }
  function bodyAsk(S){
    var B=bodyData(), q=S.bodyAsk, seg=q.segs.filter(bodyNeed)[0];
    if(!seg) return null;
    var v={name:seg.pl.name.charAt(0).toUpperCase()+seg.pl.name.slice(1),v:bodyNum(seg.v)};
    if(seg.pl.pair) return p(esc(actT(B.ask_side,v)))+chips(B.side_chips.map(function(c){ return ['act:body:side:'+c[0],c[1]] }));
    return p(esc(actT(B.ask_choose,v)))+chips(seg.pl.choose.map(function(k){ return ['act:body:pick:'+k,B.choose_chips[k]] }));
  }
  function bodyFields(segs){ var f={};
    segs.forEach(function(s){ var ks=s.pl.pair?(s.side==='L'?[s.pl.pair[0]]:s.side==='R'?[s.pl.pair[1]]:s.pl.pair):[s.key||s.pl.key]; ks.forEach(function(k){ f[k]=s.v }) });
    return f }
  function bodySave(S,q){
    var B=bodyData(), g=actSignIn(); if(g) return g;
    var d=bodyDoc(); if(!d) return p(esc(actData().answer_sign_in));
    if(d.newer) return p(esc(B.answer_newer));
    var H=HappyMeasurements, st=H.read(d.all()), date=q.date, old=st.list.filter(function(x){ return x.date===date })[0]||null, f=bodyFields(q.segs), keys=Object.keys(f), m;
    var fresh=keys.filter(function(k){ return !old||old.values[k]!==f[k] });
    if(old&&!fresh.length) return p(esc(actT(B.same,{date:bodyDate(date)})))+'<p class="mbSum">'+keys.map(function(k){ return esc(B.labels[k]+' '+bodyVal(k,f[k])) }).join('<br>')+'</p>';
    var txt={}; keys.forEach(function(k){ txt[k]=String(f[k]) });
    try{ m=H.compose(st,date,txt,old); d.putMany(H.saveChanges(st,m,old?old.date:undefined)).catch(function(e){ try{ toast(e.message) }catch(_){} }) }catch(e){ return p(esc(e.message)) }
    var lines=keys.map(function(k){ var was=old&&old.values[k]!=null&&old.values[k]!==f[k]?' <small style="font-weight:400;opacity:.8">('+esc(actT(B.was,{v:bodyNum(old.values[k])}))+')</small>':''; return esc(B.labels[k]+' '+bodyVal(k,f[k]))+was });
    var help=typeof helpEntry==='function'&&helpEntry('measurements');
    QSET={kind:'body',past:B.past.last_word,place:q.segs.length===1?q.segs[0].pl.name:'',
      savedMeasure:(S.acts||[]).length,commits:(S.commits||[]).length};
    return p(esc(actT(B.saved,{date:bodyDate(date)})))+'<p class="mbSum">'+lines.join('<br>')+'</p><p class="mlHint">'+esc(B.saved_hint)+'</p>'+
      actUndoChip(S,function(){
        var d2=bodyDoc(); if(!d2||d2.newer) return false;
        var s2=H.read(d2.all()), now=s2.list.filter(function(x){ return x.date===date })[0];
        if(!now||JSON.stringify(now)!==JSON.stringify(m)) return false;
        var ch=old?H.saveChanges(s2,old,old.date):H.removeChanges(s2,date,'measure-deleted-'+Date.now()+'-'+Math.random().toString(36).slice(2,8)).changes;
        d2.putMany(ch).catch(function(e){ try{ toast(e.message) }catch(_){} }); return true },help?[['go:measurements',B.button_open]]:[]);
  }
  /* Meal 34.45 · замер из очереди диктовок (шорткат «Еда», навык happy-meal; Астамур 01.12.2026). День — день диктовки.
     Нужна сторона («бицепс 38») — вопрос кнопками, как в чате; очередь ждёт ответа (meal-inbox.js смотрит S.bodyAsk.inbox).
     Диктовка старше трёх дней (noAsk) — без вопроса: понятное записать, остальное назвать. «Бедро 98» без «см» — как раньше, едой.
     dry — проба очереди «будет ли вопрос»: ничего не пишет. onlyAsk — после перезагрузки: только вопрос, записанное не повторять. */
  function bodyInbox(S,m,text){
    var B=bodyData(); if(!B||typeof HappyMeasurements==='undefined'||S.bodyAsk) return null;
    var r=bodyParse(text); if(!r||r.bad) return null;
    if(r.segs.length===1&&r.segs[0].pl.food_like&&!r.strong) return null;
    var need=r.segs.filter(bodyNeed), ok=r.segs.filter(function(x){ return !bodyNeed(x) });
    if(m.dry) return need.length&&!m.noAsk?{dry:1,clean:false,n:0}:'';
    var d=new Date(curDate+'T12:00:00'); if(r.shift) d.setDate(d.getDate()+r.shift);
    var iso=isoOf(d); if(iso>todayISO()) iso=todayISO();
    if(m.noAsk&&need.length){
      var lost=need.map(function(x){ return x.pl.name+' '+bodyNum(x.v) }).join('», «');
      return (ok.length&&!m.onlyAsk?bodySave(S,{date:iso,segs:ok}):'')+'<p class="mlHint">Диктовка старше трёх дней, поэтому не спрашиваю. Не записал замер: «'+esc(lost)+'». Если нужно, скажи его здесь со стороной и днём.</p>' }
    if(m.onlyAsk&&!need.length) return '';
    S.bodyAsk={date:iso,segs:r.segs,inbox:m.inbox};
    return bodyGo(S);
  }
  function bodyGo(S){ var a=bodyAsk(S); if(a) return a; var q=S.bodyAsk; S.bodyAsk=null; return bodySave(S,q) }
  /* «какая у меня талия», «мои замеры» — ответ из замеров */
  function bodyQuery(text){
    var B=bodyData(), t=nrm(text).trim().replace(/[?!.,…\s]+$/,'').replace(/\s+/g,' '), d=bodyDoc(), m0;
    var isList=actRx(B.list).test(t), q=!isList&&t.match(actRx(B.query)), pl=null;
    if(q){ pl=bodyPlace(q[1].trim()); if(!pl) return null }
    if(!isList&&!pl) return null;
    if(!d) return actSignIn()||p(esc(actData().answer_sign_in));
    if(d.newer) return p(esc(B.answer_newer));
    var L=HappyMeasurements.read(d.all()).list, open=typeof helpEntry==='function'&&helpEntry('measurements')?chips([['go:measurements',B.button_open]]):'';
    QSET={kind:'body',past:B.past.last_word,place:pl?pl.name:''};
    if(isList){ var lst=L[L.length-1]; if(!lst) return p(esc(B.answer_empty));
      var ks=Object.keys(B.labels).filter(function(k){ return lst.values[k]!=null });
      return p(esc(actT(B.answer_list,{date:bodyDate(lst.date)})))+'<p class="mbSum">'+ks.map(function(k){ return esc(B.labels[k]+' '+bodyVal(k,lst.values[k])) }).join('<br>')+'</p>'+open }
    var keys=pl.pair||pl.choose||[pl.key], got=L.filter(function(x){ return keys.some(function(k){ return x.values[k]!=null }) });
    if(!got.length) return bodyMissing(pl)+open;
    var say=function(x){ return keys.filter(function(k){ return x.values[k]!=null }).map(function(k){ return (keys.length>1?B.labels[k]+' ':'')+bodyVal(k,x.values[k]) }).join(', ') };
    var a=got[got.length-1], b=got[got.length-2], nm=pl.name.charAt(0).toUpperCase()+pl.name.slice(1);
    return p(esc(actT(B.answer_last,{name:nm,v:say(a),date:bodyDate(a.date)}))+(b?' '+esc(actT(B.answer_prev,{v:say(b),date:bodyDate(b.date)})):''))+open;
  }
  /* «сравни замеры», «как изменилась талия за месяц», «насколько я похудел», «сравни замеры за октябрь и ноябрь» (Астамур 27.11.2026).
     По каждому месту: начало периода (последний замер до него, иначе первый в периоде) → последний замер. Слова — body_measurements.compare. */
  function bodyCompare(text){
    var B=bodyData(), C=B&&B.compare; if(!C) return null;
    var t=nrm(text).trim().replace(/[?!.,…\s]+$/,'').replace(/[,?!]/g,' ').replace(/\s+/g,' ');
    if(/\d+\s*(г|гр|грамм\S*|мл|шт\S*)(\s|$)/.test(t)) return null;
    var rx=function(k){ try{ return C[k]?new RegExp(C[k]):null }catch(e){ return null } };
    var cmp=rx('verb'), lost=rx('lost'), word=rx('word'), per=rx('period'), chg=rx('change'), since=rx('since_last');
    var tk=t.split(' '), pls=[], plAt=[];
    for(var i=0;i<tk.length;i++) B.places.forEach(function(x){ var n=bodyAt(tk,i,bodyWords(x.words)); if(n){ plAt.push(i); if(pls.indexOf(x)<0) pls.push(x) } });
    var isLost=lost&&lost.test(t), isCmp=cmp&&cmp.test(t), isChg=chg&&chg.test(t), isSince=since&&since.test(t), hasWord=word&&word.test(t), hasPer=per&&per.test(t);
    /* «насколько изменилась талия», «вырос бицепс?», «талия с прошлого раза» (Астамур 29.11.2026) */
    if(!(isLost||(isCmp||isChg||isSince)&&(hasWord||pls.length)||hasPer&&pls.length&&/(^|\s)(как|насколько|на сколько)(\s|$)/.test(t))) return null;
    /* в фразе есть еда («сравни куриную грудку и бедро по белку») — не замеры; «разница по талии» — замеры */
    if(!isLost&&!hasWord&&tk.some(function(w,i){ return w==='по'&&i+1<tk.length&&plAt.indexOf(i+1)<0 })) return null;
    /* «куриная грудь уменьшилась при жарке», «голень выросла в цене» — еда: у места-еды (грудь, бедро, голень, шея) лишних слов быть не должно */
    if(!isLost&&!hasWord&&!isCmp&&pls.length&&pls.every(function(x){ return x.food_like })){ var pw=rx('plain_words');
      if(!pw||tk.some(function(w,i){ return !plAt.some(function(j){ return i>=j&&i<j+3&&B.places.some(function(x){ return bodyAt(tk,j,bodyWords(x.words))>i-j }) })&&!pw.test(w) })) return null }
    var keys=null, own=pls.filter(function(x){ return x.key!=='weight' });
    if(isLost){ var lu=t.match(lost); lu=lu&&lu[1]||'';
      if(own.length&&!/^(кг|кило)/.test(lu)) keys=null;   // «насколько похудела талия» — талия
      else if(/^(см|санти)/.test(lu)){ keys=Object.keys(B.labels).filter(function(k){ return k!=='weight' }) }
      else keys=['weight'] }
    if(!keys&&pls.length){ keys=[]; pls.forEach(function(x){ (x.pair||x.choose||[x.key]).forEach(function(k){ if(keys.indexOf(k)<0) keys.push(k) }) }) }
    var d=bodyDoc(); if(!d) return actSignIn()||p(esc(actData().answer_sign_in));
    if(d.newer) return p(esc(B.answer_newer));
    var L=HappyMeasurements.read(d.all()).list.slice().sort(function(a,b){ return a.date<b.date?-1:a.date>b.date?1:0 });
    if(!L.length) return p(esc(B.answer_empty));
    /* период: «за неделю», «за 3 месяца», «за октябрь», «октябрь и ноябрь», «с октября» */
    var now=todayISO(), from=null, to=now, base2=null, mon=C.months||{}, ms=[];
    tk.forEach(function(w){ Object.keys(mon).forEach(function(st){ var r; try{ r=new RegExp('^(?:'+st+')') }catch(e){ return } if(r.test(w)&&ms.indexOf(mon[st])<0) ms.push(mon[st]) }) });
    var yr=+now.slice(0,4), mIso=function(m,end){ var y=m>+now.slice(5,7)?yr-1:yr, dd=new Date(y,m-1+(end?1:0),end?0:1); return isoOf(dd) };
    var sd=t.match(/(?:^|\s)с\s+(\d{1,2})(?:\s+(\S+)|\.(\d{1,2}))(?=\s|$)/), sdm=sd&&(sd[3]?+sd[3]:(function(w){ var r=0; Object.keys(mon).forEach(function(st){ if(!r){ try{ if(new RegExp('^(?:'+st+')').test(w)) r=mon[st] }catch(e){} } }); return r })(sd[2]||''));
    if(sd&&sdm>=1&&sdm<=12&&+sd[1]>=1&&+sd[1]<=31){ var sy=yr; if(isoOf(new Date(sy,sdm-1,+sd[1]))>now) sy--; from=isoOf(new Date(sy,sdm-1,+sd[1])); ms=[] }   // «с 1 ноября», «с 1.11»
    var nm=t.match(/(?:^|\s)за\s+(?:(\d{1,2}|два|две|три|четыре|пять|шесть)\s+)?(недел\S*|месяц\S*|год\S*|лет|дн\S*|день)(?=\s|$)/);
    if(ms.length>=2){ base2=[mIso(ms[0]),mIso(ms[0],true),mIso(ms[ms.length-1]),mIso(ms[ms.length-1],true)] }
    else if(from){}
    else if(ms.length===1){ if(/(^|\s)с\s+\S+/.test(t)) from=mIso(ms[0]); else { from=mIso(ms[0]); to=mIso(ms[0],true); if(to>now) to=now } }
    else if(nm){ var n=nm[1]?(/^\d/.test(nm[1])?+nm[1]:{'два':2,'две':2,'три':3,'четыре':4,'пять':5,'шесть':6}[nm[1]]):1, u=nm[2], dd=new Date(now+'T12:00:00');
      if(/^недел/.test(u)) dd.setDate(dd.getDate()-7*n); else if(/^месяц/.test(u)) dd.setMonth(dd.getMonth()-n); else if(/^(год|лет)/.test(u)) dd.setFullYear(dd.getFullYear()-n); else dd.setDate(dd.getDate()-n);
      from=isoOf(dd) }
    var all=keys||Object.keys(B.labels).filter(function(k){ return L.some(function(x){ return x.values[k]!=null }) });
    var lines=[], one=[];
    all.forEach(function(k){
      var has=L.filter(function(x){ return x.values[k]!=null&&x.date<=to }); if(!has.length) return;
      var cur=has[has.length-1], base;
      if(base2){ var in1=has.filter(function(x){ return x.date>=base2[0]&&x.date<=base2[1] }), in2=has.filter(function(x){ return x.date>=base2[2]&&x.date<=base2[3] });
        if(!in1.length||!in2.length){ one.push(k); return } base=in1[in1.length-1]; cur=in2[in2.length-1] }
      else if(isSince){ if(has.length<2){ one.push(k); return } base=has[has.length-2] }   // «с прошлого раза» — два последних
      else if(from){ var bef=has.filter(function(x){ return x.date<=from }); base=bef.length?bef[bef.length-1]:has.filter(function(x){ return x.date>=from })[0] }
      else base=has[0];
      if(!base||base.date===cur.date){ one.push(k); return }
      var a=base.values[k], b=cur.values[k], df=Math.round((b-a)*10)/10, u=k==='weight'?' кг':' см';
      lines.push(esc(cmpCap(B.labels[k]))+': '+bodyNum(a)+' → <b>'+bodyVal(k,b)+'</b> ('+(df===0?'без изменений':(df>0?'+':'−')+bodyNum(Math.abs(df))+u)+') · '+bodyDate(base.date)+' → '+bodyDate(cur.date));
    });
    var open=typeof helpEntry==='function'&&helpEntry('measurements')?chips([['go:measurements',B.button_open]]):'';
    QSET={kind:'body',place:pls.length?tk.filter(function(w,i){ return pls.some(function(x){ return bodyAt(tk,i,bodyWords(x.words)) }) }).join(' '):'',per:(t.match(/(?:^|\s)((?:за|с)\s+.+)$/)||[])[1]||''};
    if(!lines.length){
      var nm2=pls.length?pls.map(function(x){ return x.name }).join(', '):keys&&keys.length===1?B.labels[keys[0]]:'замеры';
      return p(esc(actT(C.answer_one,{name:nm2})))+open }
    return p(esc(C.answer_head))+'<p class="mbSum">'+lines.join('<br>')+'</p>'+(one.length?'<p class="mlHint">'+esc(actT(C.answer_one_hint,{names:one.map(function(k){ return B.labels[k] }).join(', ')}))+'</p>':'')+'<p class="mlHint">'+esc(C.hint)+'</p>'+open;
  }
  /* фраза человека: замер, ответ на вопрос замера, вопрос о замерах — или null (дальше как обычно) */
  /* «бицепс последний», «предпоследний бицепс», «бицепс 30 октября», «какой был бицепс в октябре», «сколько я весил месяц назад»,
     «сравни последний и предпоследний замер» (Астамур 28.11.2026). Слова — body_measurements.past. */
  function bodyMissing(place){
    return p(esc(actT(bodyData().past.missing,{place:place.genitive,example:place.example})));
  }
  function bodySideAt(tokens,i){
    var B=bodyData();
    function side(word){ return B.sides.L.includes(word)?'L':B.sides.R.includes(word)?'R':null }
    var first=side(tokens[i]);
    if(!first&&!tokens.slice(i+1,i+4).some(side)) return null;
    for(var j=0;j<B.places.length;j++){
      var pl=B.places[j]; if(!pl.pair) continue;
      var n=bodyAt(tokens,i+(first?1:0),bodyWords(pl.words.concat(pl.genitive)));
      var which=n&&(first||side(tokens[i+n]));
      if(which){
        var key=pl.pair[which==='L'?0:1], forms=B.past.sided[key];
        return {length:n+1,place:{key:key,name:B.labels[key],genitive:forms[0],example:forms[1],food_like:pl.food_like}};
      }
    }
    return null;
  }
  function bodyPlace(text){
    var B=bodyData(), tk=nrm(text).trim().split(' '), part=bodySideAt(tk,0);
    if(part&&part.length===tk.length) return part.place;
    return B.places.find(function(pl){
      return bodyAt(tk,0,bodyWords(pl.words))===tk.length ||
        pl.key==='weight'&&tk.length===1&&actRx(B.past.weight).test(text);
    });
  }
  function bodyPast(text,follow){
    var B=bodyData(), P=B&&B.past, C=B&&B.compare; if(!P) return null;
    var t=nrm(text).trim().replace(/[?!…]+$/,'').replace(/(\d{1,2})\.(\d{1,2})(?:\.(\d{2,4}))?/g,'$1/$2').replace(/[,.?!;:—–-]/g,' ').replace(/\s+/g,' ').trim();
    if(!t) return null;
    var rx=function(k){ try{ return P[k]?new RegExp(P[k]):null }catch(e){ return null } };
    var location=rx('location').exec(t);
    if(location&&(bodyPlace(location[1])||rx('word').test(location[1])&&location[1].split(' ').length===1)) return helpReply(helpEntry('measurements'));
    var relative=rx('relative_day').exec(t), asking=follow||rx('asking').test(t);
    var recentMonth=t.endsWith(' '+P.recent_month);
    var isTwo=rx('two').test(t), isPrev=!isTwo&&rx('prev').test(t), isLast=!isTwo&&!isPrev&&rx('last').test(t), isHist=rx('history').test(t);
    var cmp=C&&C.verb?new RegExp(C.verb):null;
    if(cmp&&cmp.test(t)&&!isTwo) return null;   // «сравни замеры за октябрь» — bodyCompare
    var snc=C&&C.since_last?new RegExp(C.since_last):null, chg=C&&C.change?new RegExp(C.change):null;
    if(snc&&snc.test(t)||chg&&chg.test(t)) return null;   // «талия с прошлого замера», «последний вес изменился?» — bodyCompare
    var now=todayISO(), yr=+now.slice(0,4), mon=C&&C.months||{}, date0=null, mFrom=null, mTo=null, mNum=0, used=[];
    var monOf=function(w){ var r=0; Object.keys(mon).forEach(function(st){ if(!r){ try{ if(new RegExp('^(?:'+st+')').test(w)) r=mon[st] }catch(e){} } }); return r };
    var week=asking&&rx('last_week').exec(t), weekday=asking&&rx('weekday').exec(t);
    if(weekday&&!relative){
      date0=hisIso(dayWords(weekday[0]).shift);
      t=t.replace(weekday[0],' ').trim().replace(/\s+/g,' ');
    }else if(week&&!relative){
      mFrom=isoOf(cmpMonday(curDate,-1)); mTo=jrIsoAdd(mFrom,6);
      t=t.replace(week[0],' ').trim().replace(/\s+/g,' ');
    }
    if(relative&&asking){
      var shift=Object.keys(B.day_words).find(function(k){return B.day_words[k].includes(relative[1])});
      if(shift!=null){date0=hisIso(+shift);t=t.replace(relative[0],' ').trim().replace(/\s+/g,' ')}
    }
    var tk=t.split(' ');
    var iso=function(y,m,d){ return y+'-'+(m<10?'0':'')+m+'-'+(d<10?'0':'')+d };
    var yOf=function(m,d){ var y=yr; if(iso(y,m,d||1)>now) y--; return y };
    for(var i=0;i<tk.length;i++){
      var dm=tk[i].match(/^(\d{1,2})\/(\d{1,2})$/);
      if(dm&&+dm[2]>=1&&+dm[2]<=12&&+dm[1]>=1&&+dm[1]<=31){ date0=iso(yOf(+dm[2],+dm[1]),+dm[2],+dm[1]); used.push(i); continue }
      if(/^\d{1,2}$/.test(tk[i])&&i+1<tk.length&&monOf(tk[i+1])){ var m1=monOf(tk[i+1]); date0=iso(yOf(m1,+tk[i]),m1,+tk[i]); used.push(i,i+1); i++; continue }
      var m2=monOf(tk[i]); if(m2&&!mNum){ mNum=m2; used.push(i) }
    }
    if(rx('prev_month').test(t)&&!mNum&&!date0){ var dd=new Date(now+'T12:00:00'); dd.setDate(1); dd.setMonth(dd.getMonth()-1); mNum=dd.getMonth()+1 }
    var ago=t.match(rx('ago'));
    if(ago&&!date0){ var n=ago[1]?(/^\d/.test(ago[1])?+ago[1]:{'два':2,'две':2,'три':3,'четыре':4,'пять':5,'шесть':6}[ago[1]]):1, u=ago[2], d2=new Date(now+'T12:00:00');
      if(/^недел/.test(u)) d2.setDate(d2.getDate()-7*n); else if(/^полгода/.test(u)) d2.setMonth(d2.getMonth()-6); else if(/^месяц/.test(u)) d2.setMonth(d2.getMonth()-n); else if(/^(год|лет)/.test(u)) d2.setFullYear(d2.getFullYear()-n); else d2.setDate(d2.getDate()-n);
      date0=isoOf(d2) }
    if(mNum&&!date0){ var y=yOf(mNum,1); mFrom=iso(y,mNum,1); mTo=isoOf(new Date(y,mNum,0)) }
    if(!(isTwo||isPrev||isLast||isHist||date0||mFrom)) return null;
    /* места; всё остальное должно быть служебным словом, иначе это не про замеры («последний банан») */
    var FL={}; (P.fillers||[]).forEach(function(w){ FL[nrm(w).trim()]=1 });
    var pls=[], wgt=rx('weight'), isWord=rx('word').test(t);
    for(var j=0;j<tk.length;j++){
      if(used.indexOf(j)>=0) continue;
      var part=bodySideAt(tk,j), hit=part?part.length:0;
      if(part&&!pls.some(function(x){return x.key===part.place.key})) pls.push(part.place);
      B.places.forEach(function(x){ if(hit) return; var n2=bodyAt(tk,j,bodyWords(x.words)); if(n2){ hit=n2; if(pls.indexOf(x)<0) pls.push(x) } });
      if(!hit&&wgt.test(' '+tk[j]+' ')){ hit=1; B.places.forEach(function(x){ if(x.key==='weight'&&pls.indexOf(x)<0) pls.push(x) }) }
      if(!hit) Object.keys(B.sides).forEach(function(k){ if(!hit) hit=bodyAt(tk,j,bodyWords(B.sides[k])) });
      if(hit){ j+=hit-1; continue }
      if(FL[tk[j]]) continue;
      if(ago&&ago[0].trim().split(' ').indexOf(tk[j])>=0) continue;
      return null;
    }
    if(!pls.length&&!isWord) return null;
    var d=bodyDoc(); if(!d) return actSignIn()||p(esc(actData().answer_sign_in));
    if(d.newer) return p(esc(B.answer_newer));
    var L=HappyMeasurements.read(d.all()).list.slice().sort(function(a,b){ return a.date<b.date?-1:a.date>b.date?1:0 });
    var open=typeof helpEntry==='function'&&helpEntry('measurements')?chips([['go:measurements',B.button_open]]):'';
    var nmL=pls.length?pls.map(function(x){ return x.name }).join(', '):'замеры';
    var mode=isTwo?'последний и предпоследний':date0?bodyDate(date0):recentMonth?P.recent_month:mFrom?'в '+((P.months_in||{})[mNum]||''):isHist?'история':isPrev?'предпоследний':P.last_word;
    QSET={kind:'body',past:mode,place:pls.length?nmL:''};
    var missing=pls.length===1?bodyMissing(pls[0])+open:null;
    if(!L.length) return missing||p(esc(B.answer_empty))+open;
    if(recentMonth){
      var end=new Date(now+'T12:00:00'), start=new Date(end.getFullYear(),end.getMonth(),0,12);
      start.setDate(Math.min(end.getDate(),start.getDate()));
      var since=isoOf(start);
      L=L.filter(function(x){return x.date>=since&&x.date<=now});
      if(!L.length) return p(esc(P.recent_empty))+open;
    }
    var hint='<p class="mlHint">'+esc(P.hint)+'</p>'+open;
    var keys=[]; (pls.length?pls:[]).forEach(function(x){ (x.pair||x.choose||[x.key]).forEach(function(k){ if(keys.indexOf(k)<0) keys.push(k) }) });
    if(!keys.length) keys=Object.keys(B.labels).filter(function(k){ return L.some(function(x){ return x.values[k]!=null }) });
    var nm=pls.length===1?cmpCap(pls[0].name):pls.length?cmpCap(pls.map(function(x){ return x.name }).join(', ')):'Замеры';
    var got=L.filter(function(x){ return keys.some(function(k){ return x.values[k]!=null }) });
    if(!got.length){ if(pls.length&&pls.every(function(x){ return x.food_like })&&!isWord&&!asking){QSET=null;return null}   // «грудь последняя» — может быть едой
      return missing||p(esc(actT(B.answer_none,{name:nmL})))+open }
    var say=function(x){ return keys.filter(function(k){ return x.values[k]!=null }).map(function(k){ return (keys.length>1?B.labels[k]+' ':'')+bodyVal(k,x.values[k]) }).join(', ') };
    var lead=pls.length?nm+', ':'';
    var box=function(list){ return '<p class="mbSum">'+list.map(function(x){ return esc(bodyDate(x.date)+' — '+say(x)) }).join('<br>')+'</p>' };
    if(isTwo){
      var lines=[];
      keys.forEach(function(k){ var h=L.filter(function(x){ return x.values[k]!=null }); if(h.length<2) return;
        var a=h[h.length-2], b=h[h.length-1], df=Math.round((b.values[k]-a.values[k])*10)/10, u=k==='weight'?' кг':' см';
        lines.push(esc(cmpCap(B.labels[k]))+': '+bodyNum(a.values[k])+' → <b>'+bodyVal(k,b.values[k])+'</b> ('+(df===0?'без изменений':(df>0?'+':'−')+bodyNum(Math.abs(df))+u)+') · '+bodyDate(a.date)+' → '+bodyDate(b.date)) });
      if(!lines.length) return p(esc(actT(P.answer_two_one,{name:nmL})))+open;
      return p(esc(C.answer_head))+'<p class="mbSum">'+lines.join('<br>')+'</p>'+hint }
    if(date0){
      var on=got.filter(function(x){ return x.date===date0 })[0];
      if(on) return p(esc(actT(P.answer_on,{name:nm,date:bodyDate(on.date),v:say(on)})))+hint;
      var bef=got.filter(function(x){ return x.date<date0 });
      if(bef.length){ var z=bef[bef.length-1]; return p(esc(actT(P.answer_before,{date0:bodyDate(date0),name:nmL,v:say(z),date:bodyDate(z.date)})))+hint }
      return p(esc(actT(P.answer_after,{date0:bodyDate(date0),name:nmL,v:say(got[0]),date:bodyDate(got[0].date)})))+hint }
    if(mFrom){
      var inM=got.filter(function(x){ return x.date>=mFrom&&x.date<=mTo }), mn=(P.months_in||{})[mNum]||'';
      if(week) return (inM.length?p(esc(nm+P.week_heading))+box(inM):p(esc(P.week_empty)))+hint;
      if(!inM.length) return p(esc(actT(P.answer_month_none,{month:mn,name:nmL})))+hint;
      if(inM.length===1) return p(esc(actT(P.answer_on,{name:nm,date:bodyDate(inM[0].date),v:say(inM[0])})))+hint;
      return p(esc(actT(P.answer_month,{name:nm,month:mn})))+box(inM)+hint }
    if(isHist||recentMonth){
      var tail=got.slice(-12);
      return p(esc(cmpCap(actT(P.answer_hist,{lead:lead}))))+box(tail)+(got.length>tail.length?'<p class="mlHint">'+esc(actT(P.answer_hist_more,{n:tail.length}))+'</p>':'')+hint }
    var a1=got[got.length-1], b1=got[got.length-2];
    if(isPrev){
      if(!b1) return p(esc(actT(P.answer_only,{name:nmL,v:say(a1),date:bodyDate(a1.date)})))+hint;
      return p(esc(cmpCap(actT(P.answer_prev,{lead:lead,v:say(b1),date:bodyDate(b1.date),v2:say(a1),date2:bodyDate(a1.date)}))))+hint }
    return p(esc(cmpCap(actT(P.answer_last,{lead:lead,v:say(a1),date:bodyDate(a1.date)}))))+hint;
  }
  function bodyAct(S,text){
    var B=bodyData(); if(!B||typeof HappyMeasurements==='undefined') return null;
    if(S.bodyAsk){ var t0=nrm(text).trim().replace(/[?!.,…\s]+$/,''), tk0=t0.split(' '), q=S.bodyAsk, seg=q.segs.filter(bodyNeed)[0], got=null;
      if(seg&&seg.pl.pair) Object.keys(B.sides).forEach(function(k){ if(!got&&bodyAt(tk0,0,bodyWords(B.sides[k]))===tk0.length) got=k });
      if(seg&&seg.pl.choose) seg.pl.choose.forEach(function(k){ if(!got&&bodyAt(tk0,0,bodyWords([B.choose_chips[k],B.labels[k],k==='upperAbs'?'верх':'низ']))===tk0.length) got=k });
      if(got){ if(seg.pl.pair) seg.side=got; else seg.key=got; return bodyGo(S) }
      if(q.food&&/^(замер|да|это замер)$/.test(t0)){ q.food=false; return bodyGo(S) }
      if(q.food&&/^(еда|это еда|нет)$/.test(t0)){ S.bodyAsk=null; return p(esc(B.answer_food)) }
      S.bodyAsk=null }
    var bp=bodyPast(text); if(bp) return bp;   // «предпоследний бицепс», «бицепс 30 октября» (28.11.2026)
    var bc=bodyCompare(text); if(bc) return bc;   // «сравни замеры», «насколько я похудел» (27.11.2026)
    var r=bodyParse(text);
    if(!r) return bodyQuery(text);
    if(r.bad){ if(r.bad.pl.unit==='кг') return null; return p(esc(actT(B.answer_range,{name:r.bad.pl.name.charAt(0).toUpperCase()+r.bad.pl.name.slice(1),v:bodyVal('',r.bad.v)}))) }   // вес вне границ — как раньше
    var only=r.segs.every(function(s){ return s.pl.unit==='кг' });
    /* «мой вес 80», «я вешу 80» — мастер целей, как раньше; «вес 82,4 кг» без «мой» — замер (Астамур 01.12.2026): раньше бот искал еду «вес».
       Посреди вопросов мастера один вес — ответ мастеру. Слова «мой вес» — goal_setup.weight_said. */
    if(only&&!r.strong){ var GS=(window.HappyMealSpeechData||{}).goal_setup||{};
      if(typeof MealBotSteps==='undefined'||MealBotSteps.active(S)||S.ask||S.pend.length||S.offer||!r.shift&&MealBotSteps.find(text,GS.weight_said)) return null }   // висит вопрос о еде — «вес 150» отвечает на него
    var d=new Date(curDate+'T12:00:00'); if(r.shift) d.setDate(d.getDate()+r.shift);
    var iso=isoOf(d); if(iso>todayISO()) iso=todayISO();
    S.bodyAsk={date:iso,segs:r.segs};
    if(r.segs.length===1&&r.segs[0].pl.food_like&&!r.strong){ S.bodyAsk.food=true; var s0=r.segs[0];
      return p(esc(actT(B.ask_food,{name:s0.pl.name,v:bodyNum(s0.v)})))+chips(B.food_chips.map(function(c){ return ['act:body:'+c[0],c[1]] })) }
    return bodyGo(S);
  }
  /* Meal 34.40 · замер и ещё что-то в одной фразе: «талия 83 см и банан 110 г», «шея 37 см и где журнал замеров» — замер пишется,
     остальное идёт своим путём; вопрос «где журнал замеров» уже закрыт ответом о записи (аудит Codex A1, 29.11.2026) */
  function bodySplit(text){
    var t=String(text||''), re=/\s*,\s*|\s+(?:и|а|а ещё|а еще|ещё|еще|плюс)\s+/g, mm, cut=[];
    while((mm=re.exec(t))) cut.push([mm.index,mm.index+mm[0].length]);
    for(var i=0;i<cut.length;i++){ var a=t.slice(0,cut[i][0]), b=t.slice(cut[i][1]);
      var JQ=/(?:журнал|замер|где\s+посмотр|где\s+увид)/;
      if(JQ.test(nrm(a))&&!/\d/.test(a)&&/\d\s*(?:см|сантиметр\S*)(?=[\s,.!?]|$)/.test(nrm(b))){ var rb=bodyParse(b); if(rb&&!rb.bad&&rb.segs.length) return {body:b,rest:''} }
      if(!/\d\s*(?:см|сантиметр\S*)(?=[\s,.!?]|$)|сантиметр/.test(nrm(a))) continue;
      var r=bodyParse(a); if(!r||r.bad||!r.segs.length) continue;
      if(bodyParse(t)) return null;
      return {body:a,rest:/(?:журнал|замер|где\s+посмотр|где\s+увид)/.test(nrm(b))&&!/\d/.test(b)?'':b} }
    return null;
  }
  function bodyTap(S,a){
    var B=bodyData(), q=S.bodyAsk; if(!B||!q) return null;
    if(a[2]==='food'){ S.bodyAsk=null; return p(esc(B.answer_food)) }
    if(a[2]==='body'){ q.food=false; return bodyGo(S) }
    var seg=q.segs.filter(bodyNeed)[0]; if(!seg) return null;
    if(a[2]==='side'&&seg.pl.pair) seg.side=a[3]; else if(a[2]==='pick'&&seg.pl.choose) seg.key=a[3]; else return null;
    return bodyGo(S);
  }
  /* Meal 34.12 · повтор, перенос на другой день, «верни овсянку» (Астамур 24.11.2026, «Да» на план). Слова и ответы — словарь
     app_actions.history. Еда во фразе — не повтор и не перенос: такие фразы идут обычным разбором. Повтор и перенос — коммиты бота
     (кнопка «Отменить», «отмени», «нет, на обед» работают как с обычной записью); перенос отменяется своим revert. */
  function hisRx(s){ return actRx(s)?new RegExp(actRx(s).source,'g'):null }
  function hisIso(shift){ var d=new Date(curDate+'T12:00:00'); d.setDate(d.getDate()+shift); return isoOf(d) }
  function hisWhen(iso){ return iso===todayISO()?'сегодня':actWhen(iso) }
  function hisMeals(text){ var SW=secWords(), ws=String(text).split(/\s+/).filter(Boolean), out=[];
    ws.forEach(function(w,i){ var n=norm(w); if(n.length<3) return; var k=Object.keys(SW).filter(function(x){ return isSecWord(n,x) })[0]; if(k) out.push({k:SW[k],prep:i>0&&/^(на|в|во|к)$/.test(ws[i-1])}) });
    return out }
  function hisRest(text,H){ var s=' '+text+' ';
    for(var n=0;n<3;n++) ['repeat_verb','copy_verb','same_as','last','whole_day','move_verb','filler'].forEach(function(k){ var r=hisRx(H[k]); if(r) s=s.replace(r,' ') });
    return s.replace(/\s+/g,' ').trim() }
  function hisFood(s){ return tokensOf(s).length>0||/\d/.test(s) }
  function hisSecName(k){ var S0=sec(k); return S0?S0.t:k }
  function hisRows(list){ return '<div class="mlRows">'+list.map(function(x){ return row({fid:x.fid,q:x.q,u:x.u,g:x.g,name:''},true,x.t||'') }).join('')+'</div>'+
    '<p class="mbSum">'+Math.round(sumOf(list).k)+' ккал</p>' }
  /* «ещё один», «ещё раз» спустя время — эта порция съедена сейчас, а не вместе с прошлой; сразу после записи — там же, где она (Астамур, 23.12.2026) */
  function portionNow(S,from,copy,date,at){
    var now=at?new Date(at):new Date(), last=S.commits.filter(function(c){ return !c.undone&&c.add.length }).pop();
    if(!LIVE||date!==todayISO()||last&&last.at&&+now-last.at<LIVE.soon&&last.add.some(function(a){ return from.indexOf(a.item)>=0 })) return copy;
    var t=hm(now), k=secFor(date,t,kcalOf(copy)); copy.forEach(function(y){ y.t=t; y.sec=k; delete y.tm }); return copy;
  }
  function hisCommit(S,date,list,extra){
    var c={id:'c'+(++S.seq),add:list.map(function(x){ return {date:x.__d||date,item:x,line:{fid:x.fid,q:x.q,u:x.u,g:x.g,name:'',alts:[x.fid]},en:{date:x.__d||date,sec:x.sec,t:x.t}} }),undone:false,at:S.clock||Date.now()};
    list.forEach(function(x){ delete x.__d });
    for(var k in extra) c[k]=extra[k];
    S.commits.push(c); return c }
  /* повтор: что и куда. null — не повтор */
  function hisRepeatPlan(t,H){
    var rv=actRx(H.repeat_verb).test(t), sa=actRx(H.same_as).test(t), dw=dayWords(t), ms=hisMeals(dw.text);
    if(!rv&&!sa&&dw.shift&&ms.length>1&&actRx(H.copy_verb).test(t)) rv=true;     // «вчерашний завтрак запиши на обед»
    if(!rv&&!sa) return null;
    var whole=actRx(H.whole_day).test(dw.text), last=actRx(H.last).test(dw.text);
    if(hisFood(hisRest(dw.text,H))) return null;                                   // «гречка как вчера 200 г» — это еда
    if(!rv&&!dw.shift&&!last) return null;                                         // «на ужин тоже» без дня — не повтор
    if(!dw.shift&&!ms.length&&!whole) return null;                                 // «повтори» одно — как раньше
    var src=null, tgt=null;
    if(ms.length>1){ var tp=ms.filter(function(m){ return m.prep }).pop()||ms[ms.length-1]; tgt=tp.k; src=(ms.filter(function(m){ return m!==tp })[0]||tp).k }
    else if(ms.length){ src=tgt=ms[0].k }
    var date=null;
    /* «повтори сегодняшний завтрак» — то же самое сейчас, а не вчерашний завтрак */
    if(!dw.shift&&src&&/(^|\s)сегодняшн/.test(t)){ if(ms.length<2) tgt=curDate===todayISO()&&autoSec()||src; return {date:curDate,src:src,tgt:tgt,shift:0,today:true} }
    if(dw.shift) date=hisIso(dw.shift);
    else for(var n=1;n<=60&&!date;n++){ var iso=hisIso(-n), it=actItems(iso); if(it.some(function(x){ return !src||x.sec===src })) date=iso }
    return {date:date,src:src,tgt:tgt,shift:dw.shift}
  }
  function hisRepeat(S,t,H){
    var P=hisRepeatPlan(t,H); if(!P) return null;
    var meal=P.src?hisSecName(P.src):'';
    if(!P.date) return p(esc(actT(H.answer_no_last_meal,{meal:meal||'день'})));
    var items=actItems(P.date).filter(function(x){ return !P.src||x.sec===P.src }), w=hisWhen(P.date);
    if(!items.length) return p(esc(actT(P.src?H.answer_no_source_meal:H.answer_no_source_day,{When:cap(w),when:w,meal:meal})));
    var to=curDate;
    function run(){
      if(writeGuard()) return p(esc(H.answer_sign_in));
      var nt=P.tgt&&P.tgt!==P.src?(P.today&&to===todayISO()&&P.tgt===autoSec()?hm(new Date()):mealTime(to,P.tgt,null)):null;
      var made=items.map(function(x){ var y=JSON.parse(JSON.stringify(x)); y.id='i'+MealData.id(); if(P.tgt&&P.tgt!==P.src){ y.sec=P.tgt; y.t=nt; delete y.tm } return y });
      made.forEach(function(y){ day(to).items.push(y) }); touch();
      var c=hisCommit(S,to,made), head=!P.src?actT(H.answer_copy_day,{when:w,n:made.length}):P.tgt!==P.src?actT(H.answer_repeat_to,{when:P.today?H.today_adj:w,src:meal,meal:hisSecName(P.tgt)}):actT(H.answer_repeat,{when:w,meal:meal});
      return p(esc(head))+hisRows(made)+chips([['undo:'+c.id,actData().undo_button||'Отменить']]) }
    /* такие же записи уже есть — спросить, а не задвоить молча */
    var here=actItems(to).filter(function(x){ return !P.tgt||x.sec===P.tgt });
    var dup=items.every(function(x){ return here.some(function(y){ return y.fid===x.fid&&y.g===x.g }) });
    if(dup){ S.acts=S.acts||[]; S.acts.push(run); return p(esc(H.answer_dup))+chips([['act:hisrun:'+(S.acts.length-1),H.button_dup_yes],['act:hisno:x',H.button_dup_no]]) }
    return run();
  }
  /* перенос на другой день: «перенеси кашу на вчера», «перенеси ужин на вчера», «нет, это было вчера» */
  function hisLast(S){ var c0=S.commits.filter(function(x){ return !x.undone&&x.add.some(function(a){ return day(a.date).items.indexOf(a.item)>=0 }) }).pop();
    return c0?c0.add.filter(function(a){ return day(a.date).items.indexOf(a.item)>=0 }).map(function(a){ return {x:a.item,from:a.date} }):[] }
  function hisMove(S,t,H){
    var list=null, to=null, tgt=null, form='';
    if(actRx(H.move_verb).test(t)){
      var td=t.match(actRx(H.to_day)); if(!td) return null;                        // «перенеси вчера кофе на обед» — прежний перенос внутри дня
      var dst=dayWords(' в '+td[1]+' '+t.slice(td.index+td[0].length)+' ');
      to=/^сегодня/.test(td[1])?curDate:dst.shift?hisIso(dst.shift):null; if(!to) return null;
      var dm=hisMeals(dst.text); tgt=dm.length?dm[0].k:null;
      if(hisFood(hisRest(dst.text,H))) return null;
      var sw=dayWords(' '+t.slice(0,td.index)+' '), from=sw.shift?hisIso(sw.shift):curDate, sm=hisMeals(sw.text), food=hisRest(sw.text,H);
      if(hisFood(food)){ var keep=CD; CD=from; var x=findItem(food); CD=keep; if(!x) return p('Не нашёл за '+esc(hisWhen(from))+' записи «'+esc(food)+'». Ничего не перенёс.'); list=[{x:x,from:from}] }
      else if(sm.length) list=actItems(from).filter(function(x){ return x.sec===sm[0].k }).map(function(x){ return {x:x,from:from} });
      else list=hisLast(S);
    } else {
      if(/(^|\s)(что|сколько|какой|какая|какие|чем|покажи|когда|где)(\s|$)/.test(t)) return null;
      if(!/(^|\s)(было|были|был|была|это|нет|ой)(\s|$)/.test(t)) return null;
      var dw=dayWords(t), now=!dw.shift&&/(^|\s)сегодня(?=\s|$)/.test(t); if(!dw.shift&&!now) return null;   // «нет, это было сегодня» — обратно (25.12.2026)
      if(hisFood(hisRest(dw.text,H))) return null;                                  // «вчера было 200 г гречки» — это еда
      if(takeTimes(nrm(SP?SP.prepare(dw.text):dw.text),new Date()).hits.length) return null;   // «это было вчера в восемь» — и день, и время: moveLast
      to=now?todayISO():hisIso(dw.shift); var mm=hisMeals(dw.text); tgt=mm.length?mm[0].k:null; list=hisLast(S); form='it';
      if(!list.length) return null;
    }
    if(!list.length) return p(esc(H.answer_move_none));
    if(list.every(function(o){ return o.from===to&&(!tgt||o.x.sec===tgt) })) return p(esc(actT(H.answer_move_same,{when:hisWhen(to)})));
    if(writeGuard()) return p(esc(H.answer_sign_in));
    var was=list.map(function(o){ return {x:o.x,from:o.from,sec:o.x.sec,t:o.x.t,tm:o.x.tm} });
    var nt=tgt?mealTime(to,tgt,list.map(function(o){ return o.x })):null;
    list.forEach(function(o){ var e=day(o.from); e.items=e.items.filter(function(y){ return y!==o.x });
      if(tgt&&o.x.sec!==tgt){ var mt=movedTime(to,tgt,o.x.t,null); o.x.sec=tgt; if(mt.set||!o.x.t){ o.x.t=mt.t||nt; delete o.x.tm } }
      day(to).items.push(o.x) });
    touch();
    var c=hisCommit(S,to,list.map(function(o){ return o.x }),{msg:'Отменил перенос: записи там, где были.',revert:function(){
      was.forEach(function(w0){ var e=day(to); e.items=e.items.filter(function(y){ return y!==w0.x }); w0.x.sec=w0.sec; w0.x.t=w0.t; if(w0.tm) w0.x.tm=w0.tm; else delete w0.x.tm; day(w0.from).items.push(w0.x) }) }});
    var secs=list.map(function(o){ return o.x.sec }).filter(function(k,i,a){ return a.indexOf(k)===i });
    return p(esc(actT(H.answer_moved,{when:hisWhen(to),meal:secs.map(hisSecName).join('», «')})))+hisRows(list.map(function(o){ return o.x }))+chips([['undo:'+c.id,actData().undo_button||'Отменить']]);
  }
  /* Meal 34.69 · перенос в другой приём того же дня (Астамур 07.12.2026, «Да»): «перенеси последние три записи в обед», «последние три — обед»,
     «перенеси ужин в обед», «это всё я съел на обед». «Это был обед» без «всё» — как раньше: последнее сообщение (moveLast). Слова — словарь app_actions.history */
  function hisMeal(S,t,H){
    var M=H.meal_move; if(!M) return null;
    if(dayWords(t).shift) return null;                                              // другой день — hisMove
    var ms=hisMeals(t); if(!ms.length) return null;
    var nm=t.match(actRx(M.last_n)), cnt=null;
    if(nm){ var w=nm[1]||'', unit=nm[2]||''; cnt=/^\d+$/.test(w)?+w:w?(M.count_words||{})[w]:null; if(cnt==null&&(M.one_unit||[]).indexOf(unit)>=0) cnt=1; if(!cnt) nm=null }
    var neg=t.match(actRx(M.not_meal)), negK=neg?(hisMeals(neg[0])[0]||{}).k:null;   // «в обед, а не в ужин»: ужин — откуда, не куда
    var ms2=hisMeals(t.replace(actRx(M.not_meal),' ')), tg=ms2.filter(function(m){ return m.prep });
    var tgt=tg.length?tg[0].k:(nm&&ms2.length===1)?ms2[0].k:null; if(!tgt) return null;
    var srcK=null; ms2.forEach(function(m){ if(!m.prep&&m.k!==tgt) srcK=m.k });
    var all=actRx(M.all).test(t), verb=actRx(H.move_verb).test(t), it=actRx(M.it_was).test(t);
    var rest=t.replace(actRx(M.last_n),' ').replace(actRx(M.not_meal),' ');
    for(var i=0;i<2;i++) ['move_verb','filler'].forEach(function(k){ var r=hisRx(H[k]); if(r) rest=rest.replace(r,' ') });
    rest=rest.replace(actRx(M.all),' ').replace(actRx(M.skip),' ');
    rest=rest.split(/\s+/).filter(function(w){ return w&&!(w.length>2&&Object.keys(secWords()).some(function(x){ return isSecWord(norm(w),x) })) }).join(' ');
    if(hisFood(rest)) return null;                                                   // названа еда — перенос по названию (moveCmd)
    var items=actItems(curDate).filter(function(x){ return !x.of }), list;
    if(nm) list=items.slice(-cnt);
    else if(srcK&&(verb||it||all)) list=items.filter(function(x){ return x.sec===srcK });
    else if(negK&&negK!==tgt&&(verb||all)) list=items.filter(function(x){ return x.sec===negK });
    else if(all&&(verb||it)){ var lx=items[items.length-1]; if(!lx) return p(esc(H.answer_move_none)); list=items.filter(function(x){ return x.sec===lx.sec }) }
    else return null;
    var fromK=srcK||(negK!==tgt?negK:null);
    if(!list.length) return p(esc(fromK&&!nm?actT(M.answer_no_source,{meal:hisSecName(fromK)}):H.answer_move_none));
    if(list.every(function(x){ return x.sec===tgt })) return p(esc(actT(M.answer_same,{meal:hisSecName(tgt)})));
    if(writeGuard()) return p(esc(H.answer_sign_in));
    var was=list.map(function(x){ return {x:x,sec:x.sec,t:x.t,tm:x.tm} });
    var mv=list.filter(function(x){ return x.sec!==tgt }), mt=movedTime(curDate,tgt,mv[0].t,mv), guess=null;
    mv.forEach(function(x){ x.sec=tgt; if(mt.set||!x.t){ x.t=mt.t||mealTime(curDate,tgt,mv); delete x.tm; guess=x.t } });
    touch();
    var c=hisCommit(S,curDate,list,{msg:'Отменил перенос: записи там, где были.',revert:function(){
      was.forEach(function(w0){ w0.x.sec=w0.sec; w0.x.t=w0.t; if(w0.tm) w0.x.tm=w0.tm; else delete w0.x.tm }) }});
    var n=list.length, word=n%10===1&&n%100!==11?M.word_1:(n%10>=2&&n%10<=4&&(n%100<10||n%100>=20))?M.word_2:M.word_5;
    var more=nm&&cnt>n?p(esc(actT(M.answer_fewer,{n:n}))):'';
    return p(esc(actT(M.answer_moved,{meal:hisSecName(tgt),n:n,word:word})))+hisRows(list)+(guess?timeNote(guess):'')+more+chips([['undo:'+c.id,actData().undo_button||'Отменить']]);
  }
  /* Meal 34.72 · удалить, перенести, поставить время для нескольких записей одной фразой — то же, что меню «Выбрать» руками
     (Астамур 08.12.2026, «Да»). Выбор: список названий, «последние N», весь приём, «всё кроме X», «записи в 20:00», «с 20:00 на 13:30»,
     вчерашние. Действие: удалить («Вернуть»), в приём, на день, время. Порядок приёмов — MealPeriods.bounds, как в меню:
     нарушил названным временем — вопрос с кнопками; время ставил сам — сдвигаю к границе. Одно название без глагола — прежние ветки. */
  var ACTRAW='';
  function bulkWord(n,M){ return n%10===1&&n%100!==11?M.word_1:(n%10>=2&&n%10<=4&&(n%100<10||n%100>=20))?M.word_2:M.word_5 }
  function hmMin(t){ var m=/^(\d{1,2}):(\d{2})$/.exec(String(t||'')); return m?+m[1]*60+ +m[2]:null }
  function bulkAct(S,t,H){
    var M=H.meal_move, B=H.bulk; if(!M||!B) return null;
    var w=' '+nrm(ACTRAW||t).replace(/[?!.…]+/g,' ').replace(/\s*,\s*/g,' , ').replace(/\s+/g,' ').trim()+' ';
    var del=actRx(B.del_verb).test(w.trim()), mv=actRx(H.move_verb).test(w), tv=actRx(B.time_verb).test(w), it=actRx(M.it_was).test(w);
    var selT=null, newT=null, m0;
    if((m0=w.match(actRx(B.from_time)))){ selT=pad2(+m0[1])+':'+m0[2]; w=w.replace(m0[0],' ') }
    else if((m0=w.match(actRx(B.sel_time)))){ selT=pad2(+m0[1])+':'+m0[2]; w=w.replace(m0[0],' ') }
    var exTxt=null; if((m0=w.match(actRx(B.except)))){ var after=w.slice(m0.index+m0[0].length), cut=after.search(/\s(?:в|на|во|к)\s/); exTxt=(cut>=0?after.slice(0,cut):after).trim(); w=w.slice(0,m0.index)+' '+(cut>=0?after.slice(cut):'') }
    var toDay=null; if(mv&&(m0=w.match(actRx(H.to_day)))){ var d0=dayWords(' в '+m0[1]+' '); toDay=/^сегодня/.test(m0[1])?curDate:d0.shift?hisIso(d0.shift):null; w=w.replace(m0[0],' ') }
    var dw=dayWords(w), selDate=dw.shift?hisIso(dw.shift):curDate; w=dw.text;
    if((m0=w.match(actRx(B.to_time)))){ newT=pad2(+m0[1])+':'+m0[2]; w=w.replace(m0[0],' ') }
    else { var tt=takeTimes(w,new Date()); if(tt.hits.length){ newT=tt.hits[0].t; w=tt.text } }
    var nm=w.match(actRx(M.last_n)), cnt=null;
    if(nm){ var cw=nm[1]||'', un=nm[2]||''; cnt=/^\d+$/.test(cw)?+cw:cw?(M.count_words||{})[cw]:null; if(cnt==null&&(M.one_unit||[]).indexOf(un)>=0) cnt=1; if(cnt) w=w.replace(nm[0],' '); else nm=null }
    var neg=w.match(actRx(M.not_meal)); if(neg) w=w.replace(neg[0],' ');
    var ms=hisMeals(w), tgt=null, selK=null;
    ms.forEach(function(m){ if(m.prep&&!tgt) tgt=m.k; else if(!m.prep) selK=m.k });
    if(selK&&tgt===selK) tgt=null;
    if(nm&&!tgt&&selK){ tgt=selK; selK=null }                                       // «последние три — обед»
    var all=actRx(M.all).test(w);
    /* что осталось — названия */
    function clean(z){ z=' '+z+' ';
      for(var i=0;i<2;i++) ['move_verb','filler'].forEach(function(k){ var r=hisRx(H[k]); if(r) z=z.replace(r,' ') });
      z=z.replace(hisRx(B.del_verb.replace(/^\^/,'(?:^|\\s)'))||/$^/,' ').replace(hisRx(B.time_verb)||/$^/,' ').replace(hisRx(M.all),' ').replace(hisRx(M.skip),' ').replace(hisRx(B.skip)||/$^/,' ');
      return z.split(/\s+/).filter(function(x){ return x&&!(x.length>2&&Object.keys(secWords()).some(function(k){ return isSecWord(norm(x),k) })) }).join(' ') }
    var rest=clean(w);
    if(/\d/.test(rest)) return null;                                                // количество — это еда, а не выбор
    var names=w.split(/\s*,\s*|\s+и\s+/).map(clean).filter(function(z){ return tokensOf(z).length });
    var items=actItems(selDate).filter(function(x){ return !x.of }), list=null, miss=[];
    if(selT) list=items.filter(function(x){ return x.t===selT });
    else if(nm) list=items.slice(-cnt);
    else if(names.length&&!all){
      if(names.length<2&&!(tv&&newT)) return null;                                 // одно название — прежние «удали X», «перенеси X»
      if(!del&&!mv&&!tv&&!/(^|\s)на\s+\d/.test(nrm(ACTRAW||t))) return null;          // «кофе и печенье в 16:00» — это новая еда
      var keep=CD; CD=selDate; list=[]; names.forEach(function(z){ var y=findItem(z); if(y&&list.indexOf(y)<0) list.push(y); else if(!y) miss.push(z) }); CD=keep;
      if(!list.length) return null }
    else if(selK){ if(!(del||mv||tv||it||all)) return null; list=items.filter(function(x){ return x.sec===selK }); if(!list.length) return (del||tgt||toDay||newT)?p(esc(actT(M.answer_no_source,{meal:hisSecName(selK)}))):null }
    else if((all||exTxt)&&(del||mv||tv||it)){ var lx=items[items.length-1]; if(!lx) return null; list=items.filter(function(x){ return x.sec===lx.sec }) }
    else return null;
    if(!(del||tgt||toDay||newT)) return null;
    if(nm&&!del&&!tgt&&!toDay&&!newT) return null;
    if(exTxt){ var keep2=CD; CD=selDate; var exs=exTxt.split(/\s*,\s*|\s+и\s+/).map(function(z){ var y=findItem(z); if(!y) miss.push(z); return y }).filter(Boolean); CD=keep2; list=list.filter(function(x){ return exs.indexOf(x)<0 }) }
    if(!list.length) return p(esc(B.answer_none));
    if(writeGuard()) return p(esc(H.answer_sign_in));
    var n=list.length, word=bulkWord(n,M), missP=miss.length?p(esc(actT(B.answer_miss,{names:miss.join('», «')}))):'';
    if(del){
      var dd=day(selDate), kept=dd.items.slice(); dd.items=dd.items.filter(function(x){ return list.indexOf(x)<0 }); touch();
      var cD=hisCommit(S,selDate,[],{msg:B.answer_restored,del:list.map(function(x){ return {date:selDate,item:x} }),revert:function(){ day(selDate).items=kept.concat(day(selDate).items.filter(function(y){ return kept.indexOf(y)<0 })) }});
      return p(esc(actT(B.answer_deleted,{n:n,word:word})))+hisRows(list)+missP+chips([['undo:'+cD.id,B.button_restore]]);
    }
    var to=toDay||selDate, plan=list.map(function(x){ return {x:x,sec:tgt||x.sec,t:newT||x.t} });
    var auto=false;
    if(tgt&&!newT){ var mt=movedTime(to,tgt,list[0].t,list); if(mt.set||!list[0].t){ var at=mt.t||mealTime(to,tgt,list); plan.forEach(function(o){ o.t=at }); auto=true } }
    return bulkRun(S,H,list,plan,selDate,to,auto,!!newT,missP);
  }
  function bulkRun(S,H,list,plan,from,to,auto,named,missP){
    var M=H.meal_move, B=H.bulk;
    var secs=typeof sectionsForDate==='function'?sectionsForDate(to):DB.sections;
    var others=actItems(to).filter(function(x){ return list.indexOf(x)<0&&!x.of });
    if(typeof MealPeriods!=='undefined'&&MealPeriods.bounds){
      for(var i=0;i<plan.length;i++){ var o=plan[i], b=MealPeriods.bounds(secs,others,list,o.sec), m=hmMin(o.t); if(m==null) continue;
        var bad=b.lo&&m<b.lo.m?{e:b.lo,dir:'lo'}:b.hi&&m>b.hi.m?{e:b.hi,dir:'hi'}:null; if(!bad) continue;
        if(auto&&!(b.lo&&b.hi&&b.lo.m>b.hi.m)){ plan.forEach(function(q){ if(q.sec===o.sec) q.t=bad.e.t }); continue }
        /* названное время ломает порядок: «Завтрак записан в 12:00» — записать в него, поставить время на границе или ничего не менять */
        S.acts=S.acts||[];
        var keepSec=plan.map(function(q){ return {x:q.x,sec:bad.e.k,t:q.t} }), atEdge=plan.map(function(q){ return {x:q.x,sec:q.sec,t:q.sec===o.sec?bad.e.t:q.t} });
        S.acts.push(function(){ return bulkRun(S,H,list,keepSec,from,to,false,true,'') }); var i1=S.acts.length-1;
        S.acts.push(function(){ return bulkRun(S,H,list,atEdge,from,to,false,true,'') }); var i2=S.acts.length-1;
        return p(esc(actT(B.answer_order,{meal:bad.e.s,time:bad.e.t,mine:hisSecName(o.sec),t:o.t})))+missP+
          chips([['act:hisrun:'+i1,actT(B.button_to_meal,{meal:bad.e.s})],['act:hisrun:'+i2,actT(B.button_at_edge,{mine:hisSecName(o.sec),time:bad.e.t})],['act:hisno:keep',B.button_keep]]);
      }
    }
    var was=list.map(function(x){ return {x:x,sec:x.sec,t:x.t,tm:x.tm} });
    plan.forEach(function(o){ var x=o.x;
      if(to!==from){ var e=day(from); e.items=e.items.filter(function(y){ return y!==x }); day(to).items.push(x) }
      x.sec=o.sec; if(o.t!==x.t){ x.t=o.t; if(named) x.tm=1; else delete x.tm } });
    touch();
    var c=hisCommit(S,to,list,{msg:B.answer_undone,revert:function(){
      was.forEach(function(w0){ if(to!==from){ var e=day(to); e.items=e.items.filter(function(y){ return y!==w0.x }); day(from).items.push(w0.x) } w0.x.sec=w0.sec; w0.x.t=w0.t; if(w0.tm) w0.x.tm=w0.tm; else delete w0.x.tm }) }});
    var n=list.length, word=bulkWord(n,M), sc=plan.map(function(o){ return o.sec }).filter(function(k,i,a){ return a.indexOf(k)===i }), moved=was.some(function(w0){ return w0.sec!==w0.x.sec })||to!==from;
    var head=moved?actT(to!==from?B.answer_moved_day:B.answer_moved,{when:hisWhen(to),where:'«'+sc.map(hisSecName).join('», «')+'»',n:n,word:word}):actT(B.answer_time,{time:plan[0].t,n:n,word:word});
    return p(esc(head))+hisRows(list)+(auto?timeNote(plan[0].t):'')+missP+chips([['undo:'+c.id,actData().undo_button||'Отменить']]);
  }
  /* «верни овсянку» — удалённое в этом разговоре, по названию */
  function hisRestore(S,t,H){
    var m=t.match(actRx(H.restore)); if(!m) return null;
    var what=m[1].replace(/(^|\s)(назад|обратно|как было|все|всё|это|его|ее|её|их|запись|записи|последн\S*|удаленн\S*|пожалуйста)(?=\s|$)/g,' ').replace(/\s+/g,' ').trim();
    var ws=tokensOf(what); if(!ws.length) return null;
    var u=understand(fixes(' '+what+' ')), fids=u.lines.map(function(l){ return l.fid }).concat.apply([],u.lines.map(function(l){ return l.alts||[] })).concat(u.lines.map(function(l){ return l.fid })).filter(Boolean);
    function hit(x){ var f=FOODS[x.fid], nw=(f?norm(f.n):'').split(/[^a-zа-я0-9]+/).filter(Boolean).concat(tokensOf(x.said||''));
      return fids.indexOf(x.fid)>=0||ws.every(function(w){ return nw.some(function(n){ return sim(w,n)>=1.8 }) }) }
    var c=S.commits.filter(function(c){ return !c.undone&&c.del&&c.del.length&&!c.add.length&&c.del.some(function(a){ return hit(a.item) }) }).pop();
    if(!c&&S.redo&&S.redo.c.add.some(function(a){ return hit(a.item) })){ var back=redo(S); if(back) return back }
    if(!c) return p(esc(actT(H.answer_restore_none,{food:what})));
    if(writeGuard()) return p(esc(H.answer_sign_in));
    if(!undo(S,c)) return p('Не получилось вернуть.');
    return p(esc(H.answer_restored))+hisRows(c.del.map(function(a){ return a.item }));
  }
  function hisAct(S,t){
    var H=hisData(); if(!H) return null; t=' '+t+' ';
    return hisRestore(S,t.trim(),H)||bulkAct(S,t,H)||hisMove(S,t,H)||hisRepeat(S,t,H)||hisMeal(S,t,H);
  }
  function hisData(){ var A=actData(); return A&&A.history||null }
  /* диктовка шортката похожа на повтор или перенос? — такое из шортката не выполняется */
  function hisSaid(t){ var H=hisData(); if(!H) return false; t=' '+nrm(t).trim()+' '; return !!hisRepeatPlan(t,H) }
  /* ── своя норма и правило перекуса одной фразой (Астамур 24.11.2026, «Да»): «поставь 1800 калорий», «белка 120 г в день»,
     «перекус меньше 200 ккал»; «скрой перекус» — честный ответ. Запись — та же, что экраны «Настроить цели» и «Приёмы пищи».
     Слова — словарь app_actions.settings: фраза целиком из этих слов и числа, иначе это не настройка («белок 120 грамм» — еда) ── */
  function setWords(t){ return t.replace(/(\d)\s*(ккал|кк|г|гр)(?=\s|$)/g,'$1 $2').split(' ').filter(Boolean) }
  function setAll(ws,ok,num){ var C=((window.HappyMealSpeechData||{}).numbers||{}), N=C.cardinals||{}, SC=C.scales||{};
    return ws.every(function(w){ return /^\d+([.,]\d+)?$/.test(w)||N[w]!=null||SC[w]!=null||ok.some(function(x){ return /\*$/.test(x)?w.indexOf(x.slice(0,-1))===0:w===x }) }) }
  function setHas(ws,list){ return ws.some(function(w){ return list.some(function(x){ return /\*$/.test(x)?w.indexOf(x.slice(0,-1))===0:w===x }) }) }
  function setNum(t){ var ns=typeof MealBotSteps!=='undefined'?MealBotSteps.numbers(t):(t.match(/\d+/g)||[]).map(Number); return ns.length===1?ns[0]:null }
  function goalNow(){
    var Hg=window.HappyGoals, d=todayISO(), vs=DB.goalVersions||[], last=Hg.goalFor(vs,d), legacy=DB.goals||{}, k=parseFloat(String(legacy.k||'').replace(',','.'));
    var g=last&&typeof last==='object'&&Object.keys(last).length?Object.assign({calc:{sex:'',activity:0,adjustment:10},shares:[25,27,48],method:'manual',calories:null},Hg.weightOnly(last),last)
      :Object.assign(Hg.weightOnly(null),{method:'manual',calories:k>0?Math.round(k):null,calc:{sex:'',activity:0,adjustment:10},
        shares:Hg.sharesFromGrams.apply(null,['p','f','c'].map(function(x){ return parseFloat(String(legacy[x]||'').replace(',','.'))||0 }))||[25,27,48]});
    if(k>0&&g.method==='manual') g.calories=Math.round(k);
    if(!Array.isArray(g.shares)||g.shares.length!==3) g.shares=[25,27,48];
    return g;
  }
  function goalSave(S,g){
    var Hg=window.HappyGoals, gr=Hg.grams(g), r1=function(x){ return String(Math.round(x*10)/10) }, before={v:JSON.parse(JSON.stringify(DB.goalVersions||[])),g:JSON.parse(JSON.stringify(DB.goals||{}))};
    MealAccount.saveGoals({versions:Hg.saveVersion(DB.goalVersions||[],g,todayISO()),goals:{k:String(Math.round(g.calories)),p:r1(gr[0]),f:r1(gr[1]),c:r1(gr[2])}});
    var after=JSON.stringify(DB.goals);
    return actUndoChip(S,function(){ if(JSON.stringify(DB.goals)!==after) return false; DB.goals={}; MealAccount.saveGoals({versions:before.v,goals:before.g}); return true });
  }
  function actSettings(S,t){
    var A=actData().settings; if(!A) return null;
    var ws=setWords(t), n, v;
    /* норма калорий */
    /* «моя норма 2000» — без слова «калории»: голое число при «норма»/«лимит» — калории, если оно в пределах нормы калорий (08.12.2026) */
    var bareK=!setHas(ws,A.kcal_words)&&A.kcal_bare&&setHas(ws,A.kcal_bare)&&setAll(ws,A.kcal_ok.concat(A.anchor,A.per_day))&&(n=setNum(t))!=null&&n>=A.kcal_min&&n<=A.kcal_max;
    if(bareK||setHas(ws,A.kcal_words)&&setAll(ws,A.kcal_ok.concat(A.kcal_words,A.anchor,A.per_day))&&(setHas(ws,A.anchor)||/(^|\s)в (день|сутки)(\s|$)/.test(t))){
      n=setNum(t); if(n==null) return null;
      if(!window.HappyGoals||typeof MealAccount==='undefined') return null;
      var warning=typeof MealBotGoals!=='undefined'&&MealBotGoals&&(MealBotGoals.minorGoalText(S.steps&&S.steps.id==='goals'?S.steps:null,Math.round(n))||MealBotGoals.lowCalorieText(Math.round(n)));
      if(warning) return p(esc(warning));
      if(n<A.kcal_min||n>A.kcal_max) return p(esc(actT(A.answer_kcal_bad,{min:A.kcal_min,max:A.kcal_max})));
      var g0=actSignIn(); if(g0) return g0;
      var g=goalNow(); if(g.calories===Math.round(n)) return p(esc(actT(A.answer_kcal_same,{k:Math.round(n)})))+MealBotGoals.caloriesNote(g.calories);
      g=Object.assign({},g,{method:'manual',calories:Math.round(n)}); delete g.calculationBase;
      var gr=HappyGoals.grams(g);
      return p(actT(A.answer_kcal,{k:'<b>'+Math.round(n)+' ккал</b>'}))+'<p class="mbSum">Б '+Math.round(gr[0])+' г · Ж '+Math.round(gr[1])+' г · У '+Math.round(gr[2])+' г</p>'+MealBotGoals.caloriesNote(g.calories)+goalSave(S,g);
    }
    /* белок, жиры, углеводы в день */
    var mk=null; Object.keys(A.macro_words||{}).forEach(function(k){ if(!mk&&setHas(ws,A.macro_words[k])) mk=k });
    if(mk&&setAll(ws,A.macro_ok.concat(A.macro_words[mk],A.anchor,A.per_day))&&(setHas(ws,A.anchor)||/(^|\s)в (день|сутки)(\s|$)/.test(t))){
      n=setNum(t); if(n==null||!(n>0)) return null;
      if(!window.HappyGoals||typeof MealAccount==='undefined') return null;
      var gm=goalNow(), i={p:0,f:1,c:2}[mk], nm=A.macro_names[mk];
      if(!(gm.calories>0)) return p(esc(actT(A.answer_macro_no_kcal,{m:nm})))+chips([['st:goals:@start',A.button_goals]]);
      var share=n*[4,9,4][i]/gm.calories*100;
      if(!(share>0&&share<95)) return p(esc(actT(A.answer_macro_bad,{m:nm,g:Math.round(n),k:Math.round(gm.calories)})));
      var g1=actSignIn(); if(g1) return g1;
      var ng=Object.assign({},gm,{shares:HappyGoals.redistribute(gm.shares,i,share)}), gg=HappyGoals.grams(ng);
      return p(actT(A.answer_macro,{m:nm,g:'<b>'+Math.round(n)+' г</b>',k:Math.round(gm.calories)}))+'<p class="mbSum">Б '+Math.round(gg[0])+' г · Ж '+Math.round(gg[1])+' г · У '+Math.round(gg[2])+' г</p>'+goalSave(S,ng);
    }
    /* правило перекуса: «меньше N ккал» */
    if(setHas(ws,A.snack_words)&&setHas(ws,A.snack_less)&&(!setHas(ws,['больше','более'])||setHas(ws,['не']))&&setAll(ws,A.snack_ok.concat(A.snack_words,A.snack_less,A.kcal_words))&&typeof MealPeriods!=='undefined'&&MealPeriods.rules){
      n=setNum(t); if(n==null) return null;
      if(!(n>=1&&n<=1000)||n!==Math.floor(n)) return p(esc(A.answer_snack_bad));
      var R=MealPeriods.rules(DB); if(R.kcal===n) return p(esc(actT(A.answer_snack_same,{k:n})));
      var g2=actSignIn(); if(g2) return g2;
      var before=JSON.stringify(DB.mealRules||null);
      DB.mealRules=Object.assign({kcal:R.kcal,gap:R.gap,fast:R.fast},DB.mealRules||{},{kcal:n}); touch();
      var after=JSON.stringify(DB.mealRules);
      return p(esc(actT(A.answer_snack,{k:n,was:R.kcal,gap:R.gap})))+actUndoChip(S,function(){ if(JSON.stringify(DB.mealRules)!==after) return false; DB.mealRules=JSON.parse(before); if(!DB.mealRules) delete DB.mealRules; touch(); return true });
    }
    /* «скрой перекус»: приём пищи скрыть нельзя */
    var mh=t.match(actRx(A.hide)); if(mh){
      var nmh=mh[1].replace(/^(раздел|прием|приемы)\s+/,''), sx=(DB.sections||[]).filter(function(x){ var a=nrm(String(x.t||'')).trim(); return a===nmh||a.indexOf(nmh)===0&&nmh.length>=4 })[0];
      if(!sx) return null;
      var preset=['am','pm','dn','sn'].indexOf(sx.k)>=0;
      return p(esc(actT(preset?A.answer_hide_main:A.answer_hide_own,{t:sx.t})))+(helpEntry('periods')?chips([['go:periods','Открыть приёмы пищи']]):'');
    }
    return null;
  }
  /* команда из фразы; не команда — null */
  function showSetting(S,t,text){
    var A=actData(), Q=A.show, m;
    if(actRx(Q.catalogs).test(t)) return actCatList();
    if(actRx(A.favorites.list).test(t)) return actFavList();
    if(actRx(Q.snack).test(t)) return p(esc(helpFill(helpEntry('snack_rule').answer)))+canBtn('periods');
    if((m=t.match(actRx(Q.hours)))){
      var row=MealPeriods.chain(DB).find(function(r){return m[1]===nrm(r.t).trim()||m[1].slice(0,-1)===nrm(r.t).trim()});
      return p(esc(row?row.t+' '+MealPeriods.clock(row.a)+'–'+MealPeriods.clock(row.b):Q.no_hours))+canBtn('periods');
    }
    if(actRx(Q.fast).test(t)&&actFastOK()){
      var f=MealPeriods.rules(DB).fast, btn=canBtn('fasting');
      if(!f.on) return actFastStatus()+btn;
      var now=Date.now(), current=MealFast.live(DB,now,MealFast.rows), today=MealFast.status(DB,todayISO(),now,MealFast.rows);
      var win=(current||today||{}).win, ck=MealPeriods.clock;
      var windowText=actT(Q.window,{a:ck(f.a),b:ck(f.b)});
      var end=win&&win.planned?actT(Q.end,{day:MealFast.when(win.end,now),time:MealFast.clock(win.end)}):Q.no_end;
      return p(esc(windowText+' '+end))+actFastStatus()+btn;
    }
    if((m=t.match(actRx(Q.my_goal)))){
      var key=actRx(Q.protein).test(m[1])?'p':'k';
      if(typeof MealBotWhy!=='undefined') MealBotWhy.note(S,t);
      return (goalNum(key)>0?goalLeft(key):p(esc(key==='p'?Q.no_protein:Q.no_calories)))+canBtn('goals');
    }
    if(!S.ask&&!S.pend.length&&!S.offer&&actRx(Q.goal_command).test(t)&&!/\?/.test(text)) return actSettings(S,t);
    return null;
  }
  function appAct(S,text,early){
    var A=actData(); if(!A) return null; ACTRAW=text;
    var t=nrm(text).trim().replace(/[?!.,…\s]+$/,'').replace(/[,]/g,' ').replace(/\s+/g,' ').trim(), m0; if(!t) return null;
    if(early) return showSetting(S,t,text);
    var F=A.favorites;
    if(F){
      if(actRx(F.list).test(t)) return actFavList();
      var clean=t.replace(new RegExp(F.polite,'g'),' ').replace(/\s+/g,' ').trim();
      var from=actRx(F.remove_scope), scope=from.test(clean)?from:actRx(F.add_scope);
      if(scope.test(clean)){
        var on=scope!==from, verb=on?F.add_verb:F.remove_verb;
        var item=clean.replace(scope,' ').replace(/\s+/g,' ').trim();
        var order=new RegExp('^(?:'+verb+') (.+)$|^(.+) (?:'+verb+')$').exec(item);
        var what=order&&(order[1]||order[2]);
        if(new RegExp('(?:^| )(?:'+verb+')(?: |$)').test(item)&&actRx(F.this_words).test(item.replace(new RegExp('(?:^| )(?:'+verb+')(?: |$)'),' ').trim())) return actFavLast(S,on);
        if(what&&(!on||tokensOf(what).length)&&(order[1]||!actRx(F.unsafe_subject).test(what)))
          return actFavSaid(S,on,what);
      }
      if((m0=t.match(actRx(F.add_short)))&&tokensOf(m0[1]).length){
        var rest=m0[1].replace(new RegExp('^(?:'+F.add_verb+')(?: |$)'),'').trim();
        if(rest!==m0[1]&&actRx(F.this_words).test(rest)) return actFavLast(S,true);
        return actFavSaid(S,true,m0[1]) }
    }
    var Fa=A.fasting;
    if(Fa&&actFastOK()){ if(actRx(Fa.off).test(t)) return actFastSet(S,false);
      if((m0=t.match(actRx(Fa.on)))) return actFastSet(S,true,m0[1]||'');
      if(actRx(Fa.status).test(' '+t+' ')) return actFastStatus();
      if(actRx(Fa.may_eat)&&actRx(Fa.may_eat).test(t)){ var me=actFastMayEat(); if(me) return me } }
    var st0=actSettings(S,t); if(st0) return st0;
    var C=A.catalogs;
    if(C&&typeof MealSources!=='undefined'){
      if(actRx(C.list).test(t)) return actCatList();
      var on=actRx(C.on).test(t), off=!on&&actRx(C.off).test(t);
      if(on||off){ var noun=actRx(C.noun).test(' '+t+' '), hit=(C.names||[]).filter(function(n){ return actRx(n.said).test(' '+t+' ')&&(noun||(n.strong&&actRx(n.strong).test(' '+t+' '))) });
        if(hit.length===1) return actCat(S,on,hit[0].id) } }
    if(A.history){ var hs=hisAct(S,t); if(hs) return hs }   // Meal 34.12: повтор, перенос на другой день, «верни овсянку»
    if(A.past_days) return actPast(t);
    return null;
  }
  function actTap(S,a){
    var A=actData(); if(!A) return null;
    if(a[1]==='undo'){ var fn=S.acts&&S.acts[+a[2]]; if(!fn) return null; S.acts[+a[2]]=null; var g=actSignIn(); if(g) return g; return p(esc(fn()?A.answer_undone:A.answer_undo_late)) }
    if(a[1]==='body') return bodyTap(S,a);
    if(a[1]==='fav') return actFav(S,a[2]==='1',a.slice(3).join(':'));
    if(a[1]==='hisrun'){ var fr=S.acts&&S.acts[+a[2]]; if(!fr) return null; S.acts[+a[2]]=null; return fr() }
    if(a[1]==='hisno') return p(esc(a[2]==='keep'&&A.history.bulk?A.history.bulk.answer_kept:A.history.answer_dup_no));
    if(a[1]==='suplog'){ var g0=actSignIn(); if(g0) return g0; var dt0=curDate, sc0=typeof autoSec==='function'?autoSec():null; Promise.resolve(typeof MealBotGuide!=='undefined'&&MealBotGuide&&MealBotGuide.pending(a[2])).then(function(){ return HappySupplements.logIntake({variantId:a[2],quantity:1,measureId:a[3]||'basis',date:dt0,time:null,section:sc0}) }).catch(function(e){ try{ toast(e.message) }catch(_){} }); return p('Записал приём. Он виден в дне и в разделе БАДов.') }   // своя добавка из чата: «Записать 1 капсулу»
    if(a[1]==='fast'&&(a[2]==='eat'||a[2]==='later')) return actFastMayEatTap(a[2]==='eat');
    if(a[1]==='fast') return actFastSet(S,a[2]==='on');
    if(a[1]==='day'){ curDate=a.slice(2).join(':'); try{ if(typeof renderDay==='function') renderDay(); if(typeof go==='function') go('day') }catch(e){} return null }
    return null;
  }

  /* Meal 34.30 · анекдоты (решение Астамура 26.11.2026): «расскажи анекдот», «пошути» — кулинарный анекдот из словаря (jokes), на «ещё один» — следующий.
     На четвёртую просьбу подряд — шуточный отказ «серьёзная программа» и предложение записать еду. Любое другое сообщение начинает счёт заново.
     Только когда в просьбе нет еды: «анекдот про борщ» — тоже анекдот, а «шуточный торт 100 г» — еда */
  function jokeAsk(S,raw){
    var J=(typeof window!=='undefined'&&window.HappyMealSpeechData||{}).jokes; if(!J||!(J.items||[]).length){ S.joke=0; return null }
    var t=nrm(raw).replace(/[?!.,…]+/g,' ').replace(/\s+/g,' ').trim();
    var ask=!/\d/.test(t)&&(J.ask||[]).some(function(w){ return new RegExp('(^|\\s)'+w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).test(t) });
    var more=!ask&&S.joke>0&&(actRx(J.follow).test(t)||(J.more||[]).some(function(w){ return t===w||t===w+' анекдот'||t===w+' шутку' }));
    if(!ask&&!more){ S.joke=0; return null }
    S.joke=(S.joke||0)+1;
    if(S.joke>J.items.length) return p(esc(J.enough));
    return p(esc(J.items[(S.joke-1)%J.items.length]))+(S.joke<J.items.length?'<p class="mlHint">Ещё один — скажи «ещё».</p>':'');
  }
  /* «сочная ягодка с одной косточкой», «похоже на личи, но кожура гладкая» — по описанию не угадывать: попросить название, предупредить про двойников.
     Слова — в словаре (unknown_fruit); ничего не записывает и в список недостающего не добавляет (решение Астамура 27.11.2026, пачка 4 «плоды») */
  var UFR=null;
  function fruitAsk(raw){
    var U=(typeof window!=='undefined'&&window.HappyMealSpeechData||{}).unknown_fruit; if(!U||!U.reply_ru) return null;
    if(!UFR) try{ UFR={}; ['subject','describe','compare_strong','compare_weak','not','names','quantity','strip_count'].forEach(function(k){ UFR[k]=new RegExp(U[k],k==='describe'?'g':'') }) }catch(e){ UFR=null; return null }
    var t=nrm(raw).replace(/[?!…;:,.]+/g,' ').replace(/\s+/g,' ').trim();
    t=t.replace(UFR.strip_count,' ');
    if(UFR.not.test(t)) return null;
    var name=UFR.names.test(t), qty=UFR.quantity.test(t), subj=UFR.subject.test(t), weak=UFR.compare_weak.test(t), d={};
    (t.match(UFR.describe)||[]).forEach(function(w){ d[w.slice(0,4)]=1 }); var nd=Object.keys(d).length;
    var hit=UFR.compare_strong.test(t)?!(qty&&name):!qty&&(subj&&!name&&(nd||weak)||subj&&name&&(nd>=2||weak)||name&&nd>=3||name&&weak&&nd>=1);
    return hit?p(esc(U.reply_ru))+(U.warn_ru?'<p class="mlHint">'+esc(U.warn_ru)+'</p>':''):null;
  }
  /* приветствия и простые реплики из словаря (small_talk, 05.12.2026). Вернёт {html} — фраза целиком реплика; {text, lead} — реплика срезана с краёв диктовки; null — не реплика */
  var STK=null;
  function smallTalkInit(){
    var T=(window.HappyMealSpeechData||{}).small_talk; if(!T||!T.groups||STK) return T;
    { var by={}, all=[];
      T.groups.forEach(function(g){ g.words.forEach(function(w){ var k=w.toLowerCase().replace(/ё/g,'е'); by[k]=g; all.push(k) }) });
      all.sort(function(a,b){ return b.length-a.length });
      var alt=all.map(function(w){ return w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/ /g,'\\s+') }).join('|'), E='(?=[\\s,.!?…;:—-]|$)';
      STK={by:by, one:new RegExp('^[\\s,.!?…;:—-]*('+alt+')'+E), fill:actRx(T.fillers), only:actRx(T.only_fillers), poke:actRx(T.poke_after),
           tail:new RegExp('[\\s,.!?…;:—-]+('+alt+')[\\s,.!?…;:—-]*$') } }
    return T;
  }
  function smallTalk(S,m,orig){
    var T=smallTalkInit(); if(!T||!T.groups||!STK) return null;
    var src=String(orig||m.text), s0=src.toLowerCase().replace(/ё/g,'е'), pos=0, seen=[], mm;   // фраза целиком — по исходным словам: разбор рассказа уже срезал «спасибо» в конце
    function key(x){ return x.replace(/\s+/g,' ').trim() }
    /* фраза целиком: только реплики и пустые слова («ну», «ой») */
    var whole=true;
    while(pos<s0.length){
      var rest=s0.slice(pos); if(!/[а-яa-z]/.test(rest)) break;
      mm=STK.one.exec(rest);
      if(mm){ var g=STK.by[key(mm[1])]; if(seen.indexOf(g)<0) seen.push(g); pos+=mm[0].length; continue }
      var fw=/^[\s,.!?…;:—-]*([а-яa-z]+)/.exec(rest);
      if(fw&&STK.fill&&STK.fill.test(fw[1])){ pos+=fw[0].length; continue }
      whole=false; break }
    if(whole&&!seen.length&&/[а-яa-z]/.test(s0)&&STK.only&&STK.only.test(s0.replace(/[^а-яa-z]+/g,' ').trim())) return m.dry?{html:{dry:1,clean:true,n:0}}:{html:p(esc(T.only_reply))+(!m.inbox&&(S.ask||S.pend.length)?askHTML(S):'')};
    if(whole&&seen.length){
      if(S.steps&&seen.every(function(g){ return g.id==='done' })) return null;   // «хватит», «всё» посреди шагов — ответ на вопрос шага
      var rr=seen.filter(function(g){ return g.rerun })[0];
      if(rr&&seen.every(function(g){ return g===rr||g.lead&&g.ask })) return {text:rr.rerun, lead:seen.filter(function(g){ return g.lead&&g.ask }).map(function(g){ return g.reply }).join(' ')};
      if(m.dry) return {html:{dry:1,clean:true,n:0}};
      var out=[]; seen.forEach(function(g){ if(g.reply&&out.indexOf(g.reply)<0) out.push(g.reply) });
      var waiting=!m.inbox&&(S.ask||S.pend.length);
      if(!m.inbox&&!waiting&&seen.some(function(g){ return g.ask })&&!seen.some(function(g){ return g.trail&&!g.lead||g.id==='done'||g.id==='full' })) out.push(T.ask);
      return {html:p(esc(out.join(' ')))+(waiting?listWaiting(S,m.id)||askHTML(S):'')} }
    /* края диктовки: приветствие и «спасибо» в начале, «спасибо», «пока», «отлично» в конце */
    src=String(m.text); s0=src.toLowerCase().replace(/ё/g,'е'); pos=0; var lead=[], cut=false;
    while(true){ var r2=s0.slice(pos); mm=STK.one.exec(r2); var g2=mm&&STK.by[key(mm[1])];
      if(g2&&g2.lead){ if(g2.ask&&lead.indexOf(g2.reply)<0) lead.push(g2.reply); pos+=mm[0].length; cut=true; continue }
      /* «пока, ещё яблоко» — «пока» в начале не еда; «пока с лососем» — блюдо поке */
      if(g2&&g2.id==='bye'&&key(mm[1])==='пока'&&!(STK.poke&&STK.poke.test(r2.slice(mm[0].length).replace(/^[\s,]+/,'')))){ pos+=mm[0].length; cut=true; continue }
      break }
    var end=s0.length;
    for(var k=0;k<3;k++){ var tm=STK.tail.exec(s0.slice(pos,end)), g3=tm&&STK.by[key(tm[1])]; if(!g3||!g3.trail) break;
      if(g3.id==='bye'&&key(tm[1])==='пока'&&/(^|\s)(поке|пока)\s*$/.test(s0.slice(pos,end-tm[0].length))) break;
      end-=tm[0].length; cut=true }
    if(!cut) return null;
    var left=src.slice(pos,end).replace(/^[\s,.!?…;:—-]+/,'').trim();
    if(!/[а-яa-z0-9]/i.test(left)) return null;
    return {text:left, lead:m.inbox?'':lead.join(' ')};
  }
  function offTopic(){ return p('Я помогаю только с едой и дневником Meal. Ничего не записал.') }

  /* ── совет блюда: «что на завтрак», «быстро», «белковое на ужин», «осталось 400 калорий» (решение Астамура 22.11.2026 «да»).
     Слова и пороги — в словаре (dish_advice). Отбор — из рецептов подборок экрана «Сборники» и «Моих рецептов»;
     в дневник совет не идёт: «Записать» открывает шторку «Подобрано», как в рецепте. Кухни и «из того, что есть» — из каталогов кухонь и состава (Астамур 23.11.2026 «да») */
  function kcalLeft(){
    var g=typeof goalOf==='function'?goalOf('k'):0; if(!(g>0)) return null;
    var d=todayISO(), it=day(d).items, s=typeof intakeSum==='function'?intakeSum(it,typeof supplementRows==='function'?supplementRows(d):[]):sumOf(it);
    return Math.round(g-(s&&s.k||0));
  }
  function has(t,forms){ return (forms||[]).some(function(f){ return t.indexOf(f)>=0 }) }
  /* продукты в тексте (фраза или состав): начало слова (stems) или слово целиком (words); text_fix склеивает «томатная паста», «яйцо куриное», «перец чёрный» */
  function advTxt(A,s){ s=nrm(s).replace(/[.,;:()«»"—–\/+-]+/g,' ').replace(/\s+/g,' ');
    (A.text_fix||[]).forEach(function(f){ s=s.replace(new RegExp(f[0],'g'),f[1]) }); return s.trim() }
  function ingHit(g,w){ return (g.words||[]).indexOf(w)>=0||(g.stems||[]).some(function(s){ return w.indexOf(s)===0 }) }
  function ingsIn(A,s){ var ws=advTxt(A,s).split(' '); return (A.ingredients||[]).filter(function(g){ return ws.some(function(w){ return ingHit(g,w) }) }) }
  function isBasic(A,c){ var s=advTxt(A,c); return (A.basics||[]).some(function(b){ return s.indexOf(b)===0 }) }
  /* «нужно ещё»: продукты состава, которых человек не назвал, без соли, воды, масла и специй; название — из словаря продуктов, иначе начало строки состава */
  function advNeed(A,x,ings){
    var out=[];
    (x.comps||[]).forEach(function(c){ if(!c||isBasic(A,c)) return;
      var gs=ingsIn(A,c); if(gs.some(function(g){ return ings.indexOf(g)>=0 })) return;
      var n=gs.length?gs[0].name_ru:String(c).split(/[,(—]/)[0].replace(/\s*\d.*$/,'').trim().toLowerCase(); if(n&&out.indexOf(n)<0) out.push(n) });
    return out;
  }
  function cuisineOf(A,t){ var c=null; (A.cuisines||[]).some(function(x){ if(has(t,x.forms)){ c=x; return true } return false }); return c }
  function cuisineMissing(A,t){ var c=null; (A.cuisines_missing||[]).some(function(x){ if(has(t,x.forms)){ c=x; return true } return false }); return c }
  function catOn(){ return typeof MealSources==='undefined'||MealSources.enabled(DB,'HM') }
  /* блюда своих каталогов кухонь: кавказские (kav, основной вариант df) и узбекские (с составом, не готовые продукты вроде катыка) */
  function catDishes(A,cui){
    var out=[], want=cui?cui.c||null:null;
    if((!cui||cui.from==='kav')&&typeof KAV!=='undefined'&&KAV&&KAV.done){ var seen={};
      KAV.f.forEach(function(r){ var m=(KAV.m||{})[r[0]]||{}; if(!m.c||(m.g&&!m.df)) return; if(want&&want.indexOf(m.c)<0) return;
        var head=String(r[1]).split(' — ')[0].trim(); if(seen[head.toLowerCase()]) return; seen[head.toLowerCase()]=1;
        var u=m.du||'порция', g=(m.por||{})[u]||100;
        out.push({kind:'kav',code:r[0],t:head,u:u,g:g,k:(r[4]||0)*g/100,p:(r[5]||0)*g/100,cui:m.c,text:head+' '+(r[2]||''),comps:null}) }) }
    if((!cui||cui.from==='uzbek')&&typeof FOODS!=='undefined') Object.keys(FOODS).forEach(function(id){ var f=FOODS[id];
      if(!f||f.catalogSource!=='HM-UZ'||!f.recipe||!Array.isArray(f.recipe.ingredients)||f.recipe.ingredients.length<2) return;
      var pk=Object.keys(f.por||{}), u=(f.por||{})['порция']?'порция':(f.defU&&(f.por||{})[f.defU]?f.defU:(pk[0]||'г')), g=u==='г'?100:gramsFor(id,1,u), n=sumOf([{fid:id,g:g}]);
      out.push({kind:'uz',fid:id,t:f.n,u:u,g:g,k:n.k||0,p:n.p||0,cui:'узбекская',text:f.n+' '+f.recipe.ingredients.map(function(i){ return i.name }).join(' '),comps:f.recipe.ingredients.map(function(i){ return i.name })}) });
    return out;
  }
  function catReady(cui){
    if(!cui||cui.from==='kav') return typeof KAV!=='undefined'&&KAV&&KAV.done;
    return typeof MealUzbek==='undefined'||MealUzbek.status()!=='loading';
  }
  /* prev — прошлая подборка: «что на ужин», следом «а из курицы»; check — из-за аллергии: под подборкой строка «Проверь состав» */
  function advice(S,raw,prev,check){
    var A=SP&&SP.advice?SP.advice():null; if(!A) return null;
    var R=A.reply_ru||{}, t=nrm(raw).replace(/[?!.,…]/g,' ').replace(/\s+/g,' ').trim(); if(SP.numbers) t=SP.numbers(t);
    var said=t, wo=withoutOf(A,t,raw); t=wo.rest; var T=' '+t.trim()+' ';
    var strong=!!prev||(A.ask_strong||[]).some(function(r){ r=new RegExp('(^|\\s)'+r); return r.test(said)||r.test(t) });
    var askW=(A.ask_weak||[]).some(function(w){ return new RegExp('(^|\\s)'+w+'(\\s|$)').test(T) });
    var weak=!strong&&askW&&(has(t,A.food_context)||wo.nots.length>0||!!wo.unknown);
    if(!strong&&!weak&&has(t,(A.no_cook||{}).forms)&&!/\d/.test(t)) strong=true;   // «перекус без готовки»
    if(!strong&&wo.nots.length&&/(^|\s)(?:развал|получ[аи]т|выйд[уе]т|схват|держ[аи]т|подним[еу]т)/.test(T)) return null;   // «без яиц сырники не развалятся?» — о готовке, а не «посоветуй блюдо без яиц»
    var cui=cuisineOf(A,t), miss=cui?null:cuisineMissing(A,t), anyCui=!cui&&!miss&&has(t,A.cuisine_any), hv=has(T,A.have_forms), ings=ingsIn(A,t);
    if(!strong&&!weak&&ings.length&&(A.ask_with_food||[]).some(function(r){ return new RegExp('(^|\\s)'+r).test(t.trim()) })) strong=true;   // «курица и рис — что сделать?»
    if(!strong&&!weak&&check&&/(?:^|\s)(?:рецепт|блюд)|(?:^|(?<!(?:^|\s)(?:после|за|на|во время|до|перед|с|от))\s)(?:завтрак|обед|ужин|перекус)/.test(t)) strong=true;   // «завтрак при аллергии на молоко», но не «после обеда аллергия на рыбу»
    if(!strong&&!weak&&!((cui||miss||anyCui||hv)&&askW)) return null;
    if(/(^|\s)(сколько|съел|съела|ел|ела|поел|поела|скушал|выпил|выпила|перекусил|перекусила|позавтракал|пообедал|поужинал|запиши|записал|записала|добавь)(\s|$)/.test(T)) return null;   // это запись или вопрос о продукте, а не совет
    if(!prev||check) avoidNote(S,raw,false,check);
    if(wo.allergy) return p(esc(((window.HappyMealSpeechData||{}).health_replies||{}).answer_medical||''));   // «у ребёнка аллергия на рыбу, что на обед» — тот же ответ, что и об аллергии самого человека
    var small=smallChild(raw); if(small) return small;
    /* «мне нельзя орехи», «я веган» сказано раньше в этом разговоре: сегодня подбираем без них. Раньше первыми шли арахисовая паста и миндаль (24.12.2026) */
    var ban=S.avoid&&S.avoid.date===todayISO()?S.avoid:null;
    if(ban){
      ban.nots.forEach(function(n){ if(!wo.nots.some(function(x){ return x.name_ru===n.name_ru })&&!ings.some(function(g){ return advBans(n,g) })) wo.nots.push(n) });
      if(ban.unknown&&!wo.unknown){ wo.unknown=ban.unknown; ban.unknown='' } }
    if(wo.unknown){ var no=p(esc(String(R.without_unknown||'').replace('{name}',wo.unknown))); if(prev) S.adv.html=no; return no }   // «без глютена»: в составе этого не видно — не обещаем
    if(miss){ missLog('кухня',miss.name_ru.replace(/ой$/,'ая'),raw); return p(esc(String(R.cuisine_missing||'').replace('{name}',cap(miss.name_ru)))) }
    if(cui&&!catOn()) return p(esc(R.cuisine_off||''));
    if(cui&&!catReady(cui)) return p(esc(R.cuisine_loading||''));
    if(anyCui&&!ings.length) return p(esc(R.cuisine_ask||''))+chips((A.cuisines||[]).map(function(c){ return ['advcui:'+c.id,cap(c.name_ru)] }));
    var want={meal:null,max:null,protein:has(t,(A.protein||{}).forms),light:has(t,(A.light||{}).forms),filling:has(t,(A.filling||{}).forms),kmax:null,ing:null,ings:ings,nots:wo.nots,cui:cui,note:'',check:!!(check||ban&&ban.check)};
    if(!cui) (A.meals||[]).some(function(m){ if(has(t,m.forms)){ want.meal=m; return true } return false });   // у блюд каталога нет приёма пищи
    if(has(t,(A.no_cook||{}).forms)) want.max=(A.no_cook||{}).max_min||3;
    else if(has(t,(A.quick||{}).forms)) want.max=(A.quick||{}).max_min||15;
    var mm=t.match(/(?:за|до|минут за|не больше|не дольше)\s+(\d{1,3})\s*(?:мин|минут\S*)|(\d{1,3})\s*(?:мин|минут\S*)/); if(mm) want.max=+(mm[1]||mm[2]);
    var km=t.match(/(\d{2,4})\s*(?:ккал|калори\S*|кал)(\s|$)/); if(km) want.kmax=+km[1];
    else if(has(t,A.left_forms)&&/калори|ккал|норм|цел/.test(t)){ var left=kcalLeft();
      if(left==null) want.note=R.no_goal||''; else if(left<=0){ want.note=R.over||''; want.light=true } else { want.kmax=left; want.left=true } }
    if(!ings.length){ var im=t.match(/(?:^|\s)(?:из|с|со)\s+([а-я-]{3,})/); if(im&&!/^(собой|утра|вечера|работы|тренировк|зала|чем|того|белк|протеин|калори|ккал|быстр)/.test(im[1])) want.ing=norm(im[1]).slice(0,4) }
    if(hv&&!ings.length&&!want.ing&&!cui) return p(esc(R.have_ask||''));   // «из того, что есть дома» — а что есть?
    if(prev) return cui||want.meal||want.max!=null||want.protein||want.light||want.filling||want.kmax!=null||want.ing||ings.length||wo.nots.length?advStart(S,A,advJoin(want,prev,/^(?:с|со|и|еще) /.test(t.trim()))):null;
    if(!cui&&!want.meal&&!want.max&&!want.protein&&!want.light&&!want.filling&&!want.kmax&&!want.ing&&!ings.length){
      var h=(S.clock?new Date(S.clock):new Date()).getHours(), mid=((A.meal_by_hour||[]).filter(function(x){ return h>=x[0]&&h<x[1] })[0]||[])[2];
      want.meal=(A.meals||[]).filter(function(m){ return m.id===mid })[0]||null; want.byHour=true }
    return advStart(S,A,want);
  }
  function advBans(n,g){ return (g.stems||[]).concat(g.words||[]).some(function(s){ return ingHit(n,s) }) }
  /* новое условие к прежней подборке: приём пищи, время, калории и «из чего» — последние названные, запреты складываются; «с рисом» после «из курицы» — курица и рис */
  function advJoin(w,o,also){
    var own=w.ings.length||w.ing, light=w.light, filling=w.filling;
    if(!w.meal&&!w.cui) w.meal=o.meal;
    if(!w.cui) w.cui=o.cui;
    if(w.max==null) w.max=o.max;
    if(w.kmax==null){ w.kmax=o.kmax; w.left=o.left }
    w.check=w.check||!!o.check; w.protein=w.protein||o.protein; w.light=light||!!o.light&&!filling; w.filling=filling||!!o.filling&&!light;
    if(!own){ w.ings=o.ings||[]; w.ing=o.ing } else if(also) w.ings=w.ings.concat((o.ings||[]).filter(function(g){ return w.ings.indexOf(g)<0 }));
    w.ings=w.ings.filter(function(g){ return !w.nots.some(function(n){ return advBans(n,g) }) });
    (o.nots||[]).forEach(function(n){ if(!w.nots.some(function(x){ return x.name_ru===n.name_ru })&&!w.ings.some(function(g){ return advBans(n,g) })) w.nots.push(n) });
    return w;
  }
  /* «мне нельзя орехи», «у меня аллергия на рыбу», «я веган»: до конца дня подборки в этом разговоре без них. told — сказано отдельной фразой; check — аллергия */
  function avoidNote(S,raw,told,check){
    var A=SP&&SP.advice?SP.advice():null, W=A&&A.without, al=W?allergyLine(W,raw):'', said=al||nrm(raw); if(!W||!W.avoid_keep||!new RegExp(W.avoid_keep).test(said)||!al&&new RegExp(W.allergy.none).test(said)) return;
    var s=said.replace(new RegExp(W.avoid_allergy,'g'),'нельзя'), wo=withoutOf(A,s.replace(/[?!.,…]/g,' ').replace(/\s+/g,' ').trim(),s), today=todayISO();
    if(!told||new RegExp(W.avoid_drinks).test(wo.unknown)) wo.unknown='';   // «не пью кофе» — подборка блюд от этого не меняется
    if(!wo.nots.length&&!wo.unknown) return;
    if(!S.avoid||S.avoid.date!==today) S.avoid={date:today,nots:[],unknown:''};
    wo.nots.forEach(function(n){ if(!S.avoid.nots.some(function(x){ return x.name_ru===n.name_ru })) S.avoid.nots.push(n) });
    if(wo.unknown) S.avoid.unknown=wo.unknown;
    if(check||al) S.avoid.check=true;
  }
  /* «Аллергия на орехи, а у мужа на рыбу» → «нельзя орехи, а у мужа нельзя рыбу»; '' — об аллергии не сказано или её нет */
  function allergyLine(W,raw){
    var L=W.allergy, s=(' '+nrm(raw)+' ').replace(/[,.!?;:…()«»"—–]+/g,' , ').replace(/\s+/g,' ').trim(), kept=[];
    if(!L||!/(?:^|\s)аллерг/.test(s)||new RegExp(L.none).test(s)) return '';
    s=s.replace(new RegExp('(^|\\s)'+L.drop+'(?=\\s|$)','g'),'$1').replace(new RegExp('(^|\\s)на (?!'+L.not_food+')','g'),'$1нельзя ');
    s=usedOf(W,s,function(w){ return '#'+(kept.push(w)-1) });   // «приготовить из творога» — не аллерген
    L.fix.forEach(function(f){ s=s.replace(new RegExp('(^|\\s)(?:'+f[0]+')(?=\\s|$)','g'),'$1'+f[1]) });
    return s.replace(/#(\d+)/g,function(a,i){ return kept[i] }).replace(/\s+/g,' ').trim();
  }
  /* слова после «из», «с» и «на»: «из курицы, риса и сыра», «на сливках» — из чего готовить; f — чем их заменить */
  function usedOf(W,s,f){
    var skip=new RegExp(W.avoid_skip), use=false;
    return s.split(' ').map(function(w){
      if(/^(?:из|с|со|на)$/.test(w)){ use=true; return w }
      if(w===','||/^(?:и|или)$/.test(w)) return w;
      if(w==='нельзя'||skip.test(w)) use=false;
      return use?f(w):w }).join(' ');
  }
  /* «У меня аллергия на орехи, что поесть» — подборка без орехов и строка «Проверь состав» (решение Астамура 24.12.2026). null — ответ прежний, «к врачу»:
     в фразе есть что-то ещё (симптом, болезнь, лекарство, возраст), продукт не назван или в рецептах его не видно */
  function allergyDish(chat,S,raw){
    var A=SP&&SP.advice?SP.advice():null, W=A&&A.without, line=W?allergyLine(W,raw):''; if(!line||smallChild(raw)) return null;
    var L=W.allergy, t=line.replace(/,/g,' ').replace(/\s+/g,' ').trim(), wo=withoutOf(A,t,line); if(!wo.nots.length||wo.unknown) return null;
    var plain=new RegExp(L.plain), hidden=new RegExp(L.hidden), rest=usedOf(W,wo.rest,function(w){ return ingsIn(A,w).length?'':w }).split(' ').filter(Boolean);
    if(rest.some(function(w){ return !plain.test(w) })||t.split(' ').some(function(w){ return hidden.test(w)&&wo.rest.split(' ').indexOf(w)<0 })) return null;
    var last=(chat.msgs||[]).filter(function(x){ return x.who!=='me'&&x.html }).pop(), prev=last&&S.adv&&S.adv.html&&last.html.indexOf(S.adv.html)>=0&&rest.indexOf('после')<0?S.adv.want:null;
    return spoken(function(){ return advice(S,line,null,true)||(prev?advice(S,line,prev,true):null) });
  }
  /* Ребёнок до трёх лет («сыну год», «внучке 9 месяцев», «грудничку»): вместо взрослой подборки — ответ о ребёнке, '' — не о нём.
     feed — вся фраза должна быть вопросом, чем кормить: «банан 100 г, а грудничку что дать» — ещё и запись */
  function smallChild(raw,feed){
    var A=SP&&SP.advice?SP.advice():null, C=(window.HappyMealSpeechData||{}).health_replies, x=LIVE&&A&&C?LIVE.small(raw,A.small_child):null; if(!x) return '';
    if(feed&&(x.rest==null||/\d/.test(x.rest)||SP.eaten(x.rest)||isFood(x.rest))) return '';
    return p(esc(actRx(C.two_year_old).test(x.text)?C.answer_two_year_old:C.answer_child));
  }
  /* малышу просят блюдо: на такую фразу вышла бы подборка */
  function smallDish(S,raw){ var h=smallChild(raw); return h&&spoken(function(){ return advice(S,raw) })?h:'' }
  /* «без молока», «без мяса и лука» (словарь dish_advice.without): {rest — фраза без этих слов, nots — чего не должно быть, unknown — чего в составе не видно} */
  function withoutOf(A,t,raw){
    var W=A.without, out={rest:t,nots:[],unknown:'',allergy:false}; if(!W) return out;
    function named(k){ var g=(W.genitive||{})[k.name_ru]; return g?Object.assign({},k,{name_ru:g}):k }
    function known(w){
      var G=(W.groups||[]).filter(function(g){ return new RegExp(g.said).test(w) })[0];
      if(G){ var of=(A.ingredients||[]).filter(function(g){ return (G.of||[]).indexOf(g.name_ru)>=0 });
        return {name_ru:G.name_ru, all:true, stems:of.reduce(function(a,g){ return a.concat(g.stems||[]) },G.stems||[]), words:of.reduce(function(a,g){ return a.concat(g.words||[]) },G.words||[])} }
      var ing=(A.ingredients||[]).filter(function(g){ return ingHit(g,w) })[0];
      if(ing) return {name_ru:w, stems:ing.stems||[], words:ing.words||[]};
      if((A.basics||[]).some(function(b){ return w.slice(0,4)===norm(b).slice(0,4) })||w.length<4) return null;
      var st=w.slice(0,Math.max(4,w.length-2)), seen=(typeof COLS!=='undefined'?COLS:[]).some(function(c){ return c.items.some(function(r){ return advTxt(A,r.x||'').split(' ').some(function(x){ return x.indexOf(st)===0 }) }) });
      return seen?{name_ru:w,plain:true,stems:[st],words:[]}:null }
    if(raw) t=avoided(A,W,raw,t,out,function(w){ var k=known(w); if(!k) return null;
      var own=!k.all&&(A.ingredients||[]).filter(function(g){ return ingHit(g,w) })[0]; return named(own?Object.assign({},k,{name_ru:own.name_ru}):k) },dish);
    /* «только не плов», «но не омлет» — не продукт, а блюдо: ищем в названиях */
    function dish(w){ var st=w.length<5?w.replace(/[аеиоуыюя]$/,''):w.slice(0,Math.max(4,w.length-2)); if(st.length<3) return null;
      var names=(typeof COLS!=='undefined'?COLS:[]).reduce(function(a,c){ return a.concat(c.items.map(function(r){ return r.t })) },catDishes(A,null).map(function(x){ return x.t }));
      return names.some(function(x){ return advTxt(A,x).split(' ')[0].indexOf(st)===0 })?{name_ru:genOf(w),dish:true,stems:[st],words:[]}:null }
    out.rest=t.replace(/(^|\s)без\s+([а-я-]+)((?:\s+(?:и|или|и без|без)\s+[а-я-]+)*)/g,function(all,sp,first,more){
      if(new RegExp(W.skip).test(first)) return all;
      var k=known(first); if(!k){ if(!out.unknown) out.unknown=first; return sp+more }
      out.nots.push(k);
      return sp+more.replace(/\s+(?:и без|или|и|без)\s+([а-я-]+)/g,function(a2,w){ var k2=known(w); if(!k2) return a2; out.nots.push(k2); return '' }) }).replace(/\s+/g,' ').trim();
    return out;
  }
  /* «Мне нельзя орехи, что на перекус», «что на ужин, только не рыбу», «кроме курицы и риса», «я веган»: названное здесь — запрет, а не продукт,
     из которого готовить (раньше на «мне нельзя орехи» бот предлагал миндаль). Возвращает фразу без этих слов, запреты складывает в out (23.12.2026) */
  function avoided(A,W,raw,t,out,product,dish){
    if(!W.avoid) return t;
    var ws=(' '+nrm(raw)+' ').replace(/[,.!?;:…()«»"—–]+/g,' , ').trim().split(/\s+/), line=ws.join(' '), hit=false, dishes={};
    if(new RegExp('(?:^|\\s)'+W.avoid_allergy+'(?=\\s)').test(line)){ out.allergy=true; return t }
    function known(w){ return dishes[w]||(dishes[w]=/^омлет/.test(w)&&dish(w)||product(w)||dish(w)) }
    /* «кроме котлет», «нет молока» уже в родительном падеже */
    function name(w,said){ return /^(?:кроме|нету?|непереносимость|исключая)$/.test(said)?w:genOf(w) }
    function ban(w){ var k=known(w); if(k&&!out.nots.some(function(n){ return n.name_ru===k.name_ru })) out.nots.push(k); return !!k }
    var skip=new RegExp(W.avoid_skip), vague=new RegExp(W.avoid_vague), can=function(w){ return !!w&&w!==','&&!skip.test(w)&&!vague.test(w)&&!!known(w) };
    (W.avoid_people||[]).forEach(function(x){ var r=new RegExp('(^|\\s)(?:'+x.said+')(?=\\s|$)'); if(r.test(line)){ hit=true; line=line.replace(r,'$1,'); x.nots.forEach(ban) } });
    ws=line.split(' ');
    var free=!has(t,A.have_forms)&&!/(?:^|\s)(?:из|есть)\s/.test(line), re=new RegExp('^(?:'+W.avoid+')$'), firm=new RegExp(W.avoid_firm);
    for(var i=0;i<ws.length;i++){
      var n=0; for(var k=3;k>0&&!n;k--) if(i+k<=ws.length&&re.test(ws.slice(i,i+k).join(' '))) n=k;
      if(!n) continue;
      var said=ws.slice(i,i+n).join(' '), j=i+n, got=[];
      /* вперёд: «не ем мясо и рыбу», «нельзя красное мясо» */
      while(j<ws.length){ var s=j; if(got.length) while(ws[s]===','||/^(?:и|или|ни)$/.test(ws[s])) s++;
        if(can(ws[s])){ got.push(s); j=s+1; continue }
        if(ws[s]&&/(?:ое|ую|ые|ий|ый|ого|их|ых)$/.test(ws[s])&&can(ws[s+1])){ got.push(s,s+1); j=s+2; continue }
        break }
      /* назад: «рыбу не ем», «орехи мне нельзя», «мясо, рыбу и яйца не ем» */
      if(!got.length&&said!=='не'){ var b=i-1, last=-1; while(/^(?:мне|я|мы|нам|ему|ей|он|она|вообще|совсем|никак|больше)$/.test(ws[b])) b--;
        while(b>=0){ if(can(ws[b])){ got.push(b); last=b; b--; continue }
          if(last>=0&&/^(?:и|или)$/.test(ws[b])&&can(ws[b-1])){ b--; continue }
          if(last>=0&&free&&ws[b]===','&&can(ws[b-1])&&(b<2||ws[b-2]===','||/^(?:и|или)$/.test(ws[b-2])||can(ws[b-2]))){ b--; continue }   // «люблю рыбу, мясо не ем» — запрет только на мясо
          break } }
      if(got.length){ hit=true; got.forEach(function(x){ var d=known(ws[x]); if(d&&(d.dish||d.plain)) d.name_ru=name(ws[x],said); ban(ws[x]); ws[x]='' }); for(var z=i;z<i+n;z++) ws[z]=''; for(z=i-1;z>=0&&(!ws[z]||/^(?:только|но|а|и|да|лишь|бы|главное|если|мне|я|нам|мы|ему|ей|он|она|вообще|совсем|никак|больше)$/.test(ws[z]));z--) ws[z]=''; i=Math.max(i+n,j)-1; continue }
      /* «мне нельзя сахар», «острое нельзя»: в рецептах этого не видно, так и говорим */
      var f=ws[i+n], w=firm.test(said)&&(f&&f!==','&&!skip.test(f)&&(f.length>2)?f:ws[i-1]&&ws[i-1]!==','&&vague.test(ws[i-1])?ws[i-1]:'');
      if(w&&!out.unknown){ hit=true; out.unknown=name(w,said) }
    }
    return hit?ws.filter(function(x){ return x&&x!==',' }).join(' '):t;
  }
  function genOf(w){ return w.replace(/[ое]е$/,function(e){ return e==='ее'?'его':'ого' }).replace(/ые$/,'ых').replace(/ие$/,'их').replace(/([гкхжчшщ])[уа]$/,'$1и').replace(/[уа]$/,'ы').replace(/[юяь]$/,'и').replace(/([бвгджзклмнпрстфхцчшщ])$/,'$1а') }
  function advStart(S,A,want){ S.adv={want:want,list:pool(A,want),shown:0,seq:(S.adv&&S.adv.seq||0)+1}; return advShow(S,A,true) }
  /* КБЖУ рецепта для совета: строка, где разбор оставил выбор («молоко» — какое?), считается по первому варианту, как справка «сколько калорий в…»;
     иначе такой рецепт выглядел бы легче, чем он есть, и попадал бы в «лёгкое» и «до 300 ккал» */
  function advNut(r){
    var ls=r.x?parseText(r.x).lines:recipeLinesAny(r), items=[];
    ls.forEach(function(l){ var id=l.fid||(l.alts&&l.alts[0]); if(!id||!FOODS[id]) return;
      var g=l.fid&&l.g>0?l.g:gramsFor(id,l.q,l.u); if(g>0) items.push({fid:id,g:g}) });
    return recipeSum(items);   // пустое у продукта — не ноль (правило Астамура 05.12.2026)
  }
  function recComps(r){
    if(r.x) return parseText(r.x).lines.map(function(l){ var id=l.fid||(l.alts&&l.alts[0]); return l.raw||(id&&FOODS[id]?FOODS[id].n:'') });
    return (r.lines||[]).map(function(l){ return FOODS[l.fid]?FOODS[l.fid].n:'' });
  }
  function pool(A,w){
    var out=[], favs=Array.isArray(DB.rfav)?DB.rfav:[], ings=w.ings||[];
    if(!w.cui){
      (typeof COLS!=='undefined'?COLS:[]).forEach(function(c){
        if(w.meal&&(w.meal.collections||[]).indexOf(c.k)<0) return;
        c.items.forEach(function(r){ out.push({kind:'col',r:r,col:c,t:r.t,min:r.min,text:r.x}) }) });
      if(!w.meal&&w.max==null) (DB.recipes||[]).forEach(function(r){ out.push({kind:'mine',r:r,col:null,t:r.t,min:null,mine:true,text:(r.lines||[]).map(function(l){ return FOODS[l.fid]?FOODS[l.fid].n:'' }).join(' ')}) });
      out.forEach(function(x){ var n=advNut(x.r); x.k=n.k||0; x.p=n.p||0 });
    }
    /* блюда каталогов кухонь: по кухне, а в «из курицы и риса» — тоже, если приём пищи не назван или это обед и ужин */
    if((w.cui||ings.length)&&w.max==null&&catOn()&&(!w.meal||(A.catalog_meals||[]).indexOf(w.meal.id)>=0)) out=out.concat(catDishes(A,w.cui));
    out=out.filter(function(x){
      if(!(x.k>0)) return false;
      if(w.max!=null&&!(x.min!=null&&x.min<=w.max)) return false;
      if(w.protein&&x.p*4/x.k<((A.protein||{}).min_share||0.25)) return false;
      if(w.light&&x.k>((A.light||{}).max_kcal||400)) return false;
      if(w.filling&&x.k<((A.filling||{}).min_kcal||400)) return false;
      if(w.kmax!=null&&x.k>w.kmax) return false;
      if((w.nots||[]).length){ if(x.kind==='kav') return false;   // у кавказских блюд состава нет: проверить нечем
        var nw=advTxt(A,x.t+' '+(x.text||(x.comps||(x.r?recComps(x.r):[])).join(' '))).split(' '); if(w.nots.some(function(g){ return nw.some(function(s){ return ingHit(g,s) }) })) return false }
      if(w.ing&&norm(x.text||'').split(/[^а-яa-z]+/).every(function(s){ return s.slice(0,4)!==w.ing })) return false;
      if(ings.length){ var ws=advTxt(A,x.text||'').split(' '); x.hit=ings.filter(function(g){ return ws.some(function(s){ return ingHit(g,s) }) }); if(!x.hit.length) return false;
        if(x.kind!=='kav'){ if(!x.comps&&x.r) x.comps=recComps(x.r); x.need=advNeed(A,x,ings) } }
      return true });
    out.forEach(function(x,i){ x.i=i; x.fav=!!(x.r&&favs.indexOf(x.r.id)>=0); x.need=x.need||null });
    out.sort(function(a,b){ return (ings.length?(b.hit.length-a.hit.length)||((a.need?a.need.length:9)-(b.need?b.need.length:9)):0)||((b.mine?1:0)-(a.mine?1:0))||((b.fav?1:0)-(a.fav?1:0))||(w.protein?b.p-a.p:0)||(w.light||w.kmax!=null?a.k-b.k:0)||(w.max!=null?a.min-b.min:0)||a.i-b.i });
    if(w.cui&&!ings.length&&!w.protein&&!w.light&&w.kmax==null){   // по кухне — разные блюда подряд, а не три хинкали
      var B={}, order=[]; out.forEach(function(x){ var k=String(x.t).toLowerCase().split(/\s+/)[0]; if(!B[k]){ B[k]=[]; order.push(k) } B[k].push(x) });
      var mix=[]; for(var r=0;mix.length<out.length;r++) order.forEach(function(k){ if(B[k][r]) mix.push(B[k][r]) }); out=mix }
    return out;
  }
  function advShow(S,A,first){
    var R=A.reply_ru||{}, a=S.adv, n=A.count||3, w=a.want, part=a.list.slice(a.shown,a.shown+n);
    if(!part.length) return a.html=p(esc(first?(w.cui?R.cuisine_none:R.none):R.more_none));
    var from=a.shown; a.shown+=part.length;
    var bits=[w.cui?w.cui.name_ru+' кухня':'', (w.ings||[]).length?'из: '+w.ings.map(function(g){ return g.name_ru }).join(', '):'', (w.nots||[]).length?'без '+w.nots.map(function(g){ return g.name_ru }).join(', '):'', w.meal?w.meal.name_ru:'', w.max!=null?'до '+w.max+' мин':'', w.protein?'с белком':'', w.light?'лёгкое':'', w.filling?'сытное':'', w.kmax!=null?(w.left?'осталось ':'до ')+w.kmax+' ккал':''].filter(Boolean);
    var h=(w.note?p(esc(w.note)):'')+p(first?(bits.length?'Вот что подойдёт ('+esc(bits.join(', '))+'):':'Вот что можно:'):'Ещё варианты:');
    h+=part.map(function(x,j){
      var key=a.seq+'.'+(from+j), cat=x.kind==='kav'||x.kind==='uz', por=cat?(x.u==='г'?Math.round(x.g)+' г':'1 '+x.u+' '+Math.round(x.g)+' г'):'';
      var meta=[por, x.min!=null?x.min+' мин':'', Math.round(x.k)+' ккал', 'белок '+Math.round(x.p)+' г', x.mine?'мой рецепт':'', cat&&!w.cui?x.cui+' кухня':''].filter(Boolean).join(' · ');
      var need=(w.ings||[]).length&&x.kind!=='kav'&&x.need?(x.need.length?(R.need||'нужно ещё')+': '+x.need.slice(0,4).join(', ')+(x.need.length>4?' и ещё '+(x.need.length-4):''):(R.have_all||'')):'';
      return '<div class="mbAdv"><b>'+esc(x.t)+'</b><div class="mbSum">'+esc(meta)+'</div>'+(need?'<div class="mbSum">'+esc(need)+'</div>':'')+
        chips((x.col||cat?[['advopen:'+key,'Открыть']]:[]).concat([['advlog:'+key,'Записать']]))+'</div>' }).join('');
    if(a.shown<a.list.length) h+=chips([['advmore','Ещё']]);
    if(w.check) h+=p(esc(R.check||''));
    return a.html=h+(first?'<p class="mlHint">'+esc(R.hint||'')+'</p>':'');
  }
  function advTap(S,a){
    var A=SP&&SP.advice?SP.advice():null;
    if(a[0]==='advmore') return S.adv&&A?advShow(S,A,false):null;
    if(a[0]==='advcui'){ var c=A&&(A.cuisines||[]).filter(function(x){ return x.id===a[1] })[0]; if(!c) return null;
      if(!catOn()) return p(esc((A.reply_ru||{}).cuisine_off||'')); if(!catReady(c)) return p(esc((A.reply_ru||{}).cuisine_loading||''));
      return advStart(S,A,{meal:null,max:null,protein:false,light:false,filling:false,kmax:null,ing:null,ings:[],cui:c,note:''}) }
    var k=String(a[1]||'').split('.'), x=S.adv&&S.adv.seq===+k[0]?S.adv.list[+k[1]]:null;
    if(!x){ var fr=typeof findRecipe==='function'?findRecipe(a[1]):null; if(fr) x={kind:fr.col?'col':'mine',r:fr.r,col:fr.col} }   // кнопки старых сообщений
    if(!x) return null;
    var fid=x.kind==='kav'?bindTmp(x.code):x.fid;
    if(a[0]==='advopen'){
      if(x.col){ openCol(x.col.k); ROPEN=x.r.id; renderCol(); return '' }
      if(fid&&FOODS[fid]&&typeof MealControls!=='undefined'){ MealControls.product({fid:fid,g:x.g}); return '' }
      return null }
    if(a[0]==='advsteps') return x.kind==='lib'?rcpSteps(x):null;
    if(a[0]==='advlog'){
      if(x.kind==='lib'){ var ll=rcpLibLines(x.lib); if(!ll) return p('База продуктов ещё загружается. Нажми «Записать порцию» ещё раз через пару секунд.'); openMatchLines(ll,{back:'chat',from:'recipe'}); return '' }
      if(x.r){ openMatchLines(recipeLinesAny(x.r),{back:'chat',from:'recipe'}); return '' }
      if(!fid||!FOODS[fid]) return null;
      openMatchLines([{id:'l'+(++SEQ),raw:'',q:x.u==='г'?x.g:1,u:x.u,g:x.g,fid:fid,alts:[],st:'ok',name:''}],{back:'chat',from:'recipe'}); return '' }
    return null;
  }
  function deferred(why){
    return p('Пока так не умею — '+esc(why)+'. Ничего не записал.')+'<p class="mlHint">Пока так не умею. Скажи проще: продукт и вес.</p>';
  }

  /* ── поправка уже записанного: кнопкой или словом («нет, 200 г», «нет, баранина», «нет, второй») ── */
  function touch(){ if(PROBING) return; saveB(); try{ if(typeof renderAll==='function') renderAll() }catch(e){} }
  /* в записи другой продукт: снимок прежнего (productRevision) снимаем, иначе название новое, а калории и состав остаются старые */
  function newFood(x,fid){ x.fid=fid; delete x.productRevision; delete x.productSnapshot }
  function swapTo(S,ad,fid){
    if(!fid||!FOODS[fid]) return null;
    if(writeGuard()) return p('Чтобы менять записи, войди в аккаунт.');
    if(String(fid).indexOf('bls:')===0&&FOODS[fid].tmp) blsUse(fid);
    var x=ad.item, l=ad.line;
    /* «две чашки кофе» по счётчику — две отметки; замена меняет обе, а не одну (Meal 34.40) */
    var cm0=(S.commits||[]).filter(function(c){ return c.add.indexOf(ad)>=0 })[0], sib=x.tap&&cm0?cm0.add.filter(function(a){ return a!==ad&&a.line===l&&a.item.tap===x.tap&&a.date===ad.date }):[];
    if(sib.length){ var ids=sib.map(function(a){ return a.item.id }), e0=day(ad.date); e0.items=e0.items.filter(function(y){ return ids.indexOf(y.id)<0 }); cm0.add=cm0.add.filter(function(a){ return sib.indexOf(a)<0 }); x.q=x.q*(1+sib.length); x.g=x.g*(1+sib.length) }
    newFood(x,fid); l.fid=fid; x.how=1; l.took=''; delete x.note; if(!(FOODS[fid].por||{})[x.u]&&x.u!=='г'&&!DEF[x.u]){ x.u='г'; x.q=x.g }
    x.g=l.each>0&&x.u!=='г'&&x.u!=='мл'?Math.round(x.q*l.each*10)/10:gramsFor(fid,x.q,x.u); l.q=x.q; l.u=x.u; l.g=x.g; l.picked=false;   // «две картошки по 100 г» и «варёные» — те же 200 г
    /* Meal 34.40 (Астамур 29.11.2026): заменил на продукт счётчика — это и отметка на счётчике; заменил с него на другой — отметка снимается */
    var note='';
    if(typeof tapRecheck==='function'){ var was=x.tap, more=tapRecheck(day(ad.date||curDate),x), cm=(S.commits||[]).filter(function(c){ return c.add.indexOf(ad)>=0 })[0];
      more.forEach(function(y){ if(cm) cm.add.push({date:ad.date,item:y,line:l,en:ad.en,hide:true}) });
      if(x.tap&&!was){ var tc=tapDef(x.tap); l.fid=x.fid; l.q=x.q; l.u=x.u; l.g=x.g; if(tc) note=p('Отметил в счётчике «'+esc(tc.t)+'»: +'+(1+more.length)+'.') }
      else if(was&&!x.tap) note=p('Со счётчика снял.') }
    touch();
    return p('Заменил:')+'<div class="mlRows">'+row(l,true)+'</div>'+note;
  }
  /* Перенос правит запись на месте, своей отметки у него не было: «перенеси банан на ужин», «отмени» стирало сам банан и всё, что сказано
     с ним в одной фразе (23.12.2026). Теперь «отмени» и кнопка возвращают день, приём и время, а записи остаются */
  function moveUndo(S,run,msg){
    var n=S.commits.length, days=[], was=[], said=[];
    function keep(o,ks){ var v=ks.map(function(k){ return [k,k in o,o[k]] }); return function(){ v.forEach(function(z){ if(z[1]) o[z[0]]=z[2]; else delete o[z[0]] }) } }
    function look(d){ if(days.indexOf(d)>=0) return; days.push(d); ((DB.days[d]||{}).items||[]).forEach(function(x){ was.push({d:d,x:x,s:[x.sec,x.t,x.tm].join(),back:keep(x,['sec','t','tm'])}) }) }
    function where(x){ return Object.keys(DB.days).filter(function(d){ return (DB.days[d].items||[]).indexOf(x)>=0 })[0] }
    look(cd()); S.commits.forEach(function(c){ if(!c.undone) c.add.forEach(function(a){ look(a.date); said.push({x:a.item,back:[keep(a,['date']),keep(a.en||{},['date','sec','t','tm','approx']),keep(a.line||{},['meal'])]}) }) });
    var h=run(); if(h==null) return h;
    var moved=was.filter(function(w){ return ((DB.days[w.d]||{}).items||[]).indexOf(w.x)<0?!!where(w.x):[w.x.sec,w.x.t,w.x.tm].join()!==w.s });
    if(!moved.length) return h;
    var fresh=S.commits.length===n, c={id:'c'+(++S.seq),add:[],del:[],undone:false,msg:msg||'Отменил перенос: записи там, где были.',revert:function(){
      moved.forEach(function(w){ var d=where(w.x); if(!d) return; if(d!==w.d){ var e=day(d); e.items=e.items.filter(function(y){ return y!==w.x }); day(w.d).items.push(w.x) }
        w.back(); said.forEach(function(s){ if(s.x===w.x) s.back.forEach(function(f){ f() }) }) }) }};
    S.commits.splice(n,0,c);   // сказанное следом («…, а на ужин плов») отменяется раньше переноса
    return fresh?h+chips([['undo:'+c.id,'Отменить']]):h;
  }
  /* Час без «утра» и «вечера» при переносе — по приёму записи; сегодня — уже прошедший: «омлет» в 19:30, следом «в 10» — 10:00, а не 22:00 (24.12.2026).
     Полчаса вперёд — округлил: «в 8» в 19:30 остаётся ужином. Приём назван («на ужин в 9») — как сказано */
  function movedHour(hit,said,sec,date){
    var h=hit.amb?byMeal(hit.amb,said||sec):null, t=h!=null?pad2(h)+hit.t.slice(2):hit.t;
    return hit.amb&&!said&&date===todayISO()&&+t.slice(0,2)>12&&mins(t)>mins(nowHM())+30?pad2(+t.slice(0,2)-12)+t.slice(2):t;
  }
  /* «нет, на завтрак», «нет, в 9 утра» — переносим всё, что записано последним сообщением */
  function moveLast(S,rest){
    function alive(a){ return day(a.date).items.indexOf(a.item)>=0 }
    var c0=S.commits.filter(function(x){ return !x.undone&&x.add.some(alive) }).pop(); if(!c0) return null;
    var c={add:c0.add.filter(alive)};                                          // удалённое и отменённое не переносим
    var t=nrm(rest).replace(/(^|\s)(ой|нет|неправильно|не так|ошибся|ошиблась|исправь|поправь|точнее|это|было|была|а)(?=[\s,.!]|$)/g,' ').replace(/[,.!]+/g,' ');
    var tt=takeTimes(' '+t+' ',new Date()), restT=tt.text.replace(FILL,' ');
    if(tokensOf(restT).length||/\d/.test(restT)) return null;                 // есть еда или числа — это не перенос
    var SW=secWords(), mk=null; restT.split(/\s+/).forEach(function(w){ var n=norm(w); if(n.length>2) Object.keys(SW).forEach(function(k){ if(isSecWord(n,k)) mk=SW[k] }) });
    var hitT=tt.hits[0]||null; if(!mk&&!hitT) return null;
    if(writeGuard()) return p('Чтобы менять записи, войди в аккаунт.');
    var guess=null, nt=hitT?movedHour(hitT,mk,c.add[0].item.sec,tt.dayShift?'':c.add[0].date):null;
    /* Meal 34.72 (Астамур 08.12.2026): ночью, до 05:00, «перенеси в ужин» — во вчерашний ужин, как «на ужин…» ночью */
    if(mk&&!nt&&ORDK.indexOf(mk)>=0&&c.add.every(function(a){ return a.date===todayISO()&&a.item.t&&mins(a.item.t)<300 })){
      var yd0=new Date(todayISO()+'T12:00:00'); yd0.setDate(yd0.getDate()-1); var yd=isoOf(yd0), yt=mealTime(yd,mk,null);
      c.add.forEach(function(a){ var e=day(a.date); e.items=e.items.filter(function(x){ return x!==a.item }); a.date=yd; a.en.date=yd; day(yd).items.push(a.item);
        if(yt){ a.item.t=yt; delete a.item.tm; a.en.t=yt; a.en.tm=false; a.en.approx=false } a.item.sec=mk; a.en.sec=mk; a.line.meal=mk });
      touch();
      return p('Перенёс: '+esc(whenText(c.add[0].en)))+'<div class="mlRows">'+c.add.filter(function(a){ return !a.hide }).map(function(a){ return row(a.line,true) }).join('')+'</div>'+(yt?timeNote(yt):'');
    }
    /* «это было вчера в восемь» — и день, и время: раньше переносилось что-то одно (24.12.2026). «Вчера в два ночи» — ночь после вчерашнего дня: дата сегодняшняя, как и была */
    if(nt&&tt.dayShift&&!(tt.dayShift===-1&&nt<'05:00')){ var toDay=new Date(curDate+'T12:00:00'); toDay.setDate(toDay.getDate()+tt.dayShift); toDay=isoOf(toDay);
      c.add.forEach(function(a){ if(a.date===toDay) return; var e=day(a.date); e.items=e.items.filter(function(x){ return x!==a.item }); a.date=toDay; a.en.date=toDay; day(toDay).items.push(a.item) }) }
    c.add.forEach(function(a){
      if(nt){ a.item.t=nt; a.item.tm=1; a.en.t=nt; a.en.tm=true; a.en.approx=hitT.approx }
      if(mk){ if(!nt){ var mt=movedTime(a.date,mk,a.item.t,c.add.map(function(z){ return z.item })); if(mt.set){ a.item.t=mt.t; delete a.item.tm; a.en.t=mt.t; a.en.tm=false; a.en.approx=false; guess=mt.t } }
        a.item.sec=mk; a.en.sec=mk; a.line.meal=mk }
      else if(nt&&!a.line.meal){ a.item.sec='__'; }
    });
    if(nt&&!mk){ var sm=kcalOf(c.add.map(function(a){ return a.item })); c.add.forEach(function(a){ if(a.item.sec==='__'){ var k=secFor(a.date,nt,sm); a.item.sec=k; a.en.sec=k } }) }
    touch();
    return p('Перенёс: '+esc(whenText(c.add[0].en)))+'<div class="mlRows">'+c.add.filter(function(a){ return !a.hide }).map(function(a){ return row(a.line,true) }).join('')+'</div>'+(guess?timeNote(guess):'');
  }
  /* перенос по названию: «кофе на завтрак, а перепёлки оставь», «перенеси кофе в обед», «это было на завтрак, а на ужин было 200 г плова» */
  function mealIn(txt){ var SW=secWords(), mk=null, rest=[]; String(txt).split(/\s+/).filter(Boolean).forEach(function(w){ var n=norm(w), k=n.length>2&&Object.keys(SW).filter(function(k){ return isSecWord(n,k) })[0]; if(k) mk=SW[k]; else rest.push(w) }); return {mk:mk,rest:rest.join(' ')} }
  function moveCmd(chat,S,text){
    var t=nrm(text).replace(/(\d)[.,](\d)/g,'$1,$2'), parts=t.split(/[.;!?]+|,?\s+а\s+|,\s*(?=на\s)/).map(function(c){ return c.trim() }).filter(Boolean);
    var out='', did=false, later=[];
    parts.forEach(function(c){
      if(/(^|\s)(оставь|не трогай|пусть\s+(будет|останется|остается))/.test(c)) return;
      if(/^(?:а\s+)?не\s+(?:на|в|во|к)\s+\S+$/.test(c)&&mealIn(c).mk&&!tokensOf(mealIn(c).rest.replace(/(^|\s)(а|не|на|в|во|к)(?=\s|$)/g,' ')).length) return;   // «в обед, а не в ужин» — откуда, не еда (Meal 34.69)
      var c2=c.replace(/(^|\s)(перенеси|перемести|переставь|перекинь|ой|нет|ошибся|ошиблась|это|эти|то|было|была|были|был|тоже|туда|исправь|поправь|раньше|позже|пораньше|попозже)(?=[\s,]|$)/g,' ').replace(/[,]+/g,' и ');
      var tt=takeTimes(' '+c2+' ',new Date()), mi=mealIn(tt.text), hitT=tt.hits[0]||null;
      if(!mi.mk&&!hitT){ later.push(c); return }
      var foodTxt=mi.rest.replace(/(^|\s)(на|в|во|к)(?=\s|$)/g,' ').replace(FILL,' ').replace(/\s+/g,' ').trim();
      if(!tokensOf(foodTxt).length){ var r=moveLast(S,c2); if(r){ out+=r; did=true } return }
      var hasQty=foodTxt.split(' ').some(function(w){ var k=kindOf(w); return k==='N'||k==='U' });
      var x=!hasQty&&findItem(foodTxt.replace(/(^|\s)и(?=\s|$)/g,' ').replace(/\s+/g,' ').trim());
      /* «отбивную, картошку и опята перенеси в обед» — несколько названий: каждое ищется отдельно (Meal 34.69) */
      var many=!x&&!hasQty&&foodTxt.split(/\s+и\s+/).map(function(z){ return z.trim() }).filter(Boolean);
      if(many&&many.length>1){ var found=[], miss=[]; many.forEach(function(z){ var y=findItem(z); if(y&&found.indexOf(y)<0) found.push(y); else if(!y) miss.push(z) });
        if(found.length){
          if(writeGuard()){ out+=p('Чтобы менять записи, войди в аккаунт.'); did=true; return }
          var nt2=hitT?movedHour(hitT,mi.mk,found[0].sec,cd()):null;
          var g2=null, mt2=mi.mk&&!nt2?movedTime(cd(),mi.mk,found[0].t,found):null;
          found.forEach(function(y){ if(nt2){ y.t=nt2; y.tm=1 } if(mi.mk){ if(mt2&&mt2.set){ y.t=mt2.t; delete y.tm; g2=mt2.t } y.sec=mi.mk } else { var k0=y.sec; y.sec='__'; y.sec=secFor(cd(),nt2,kcalOf(found))||k0 } });
          touch(); did=true;
          out+=p('Перенёс: '+esc(whenText({sec:found[0].sec,t:found[0].t,date:cd(),approx:hitT&&hitT.approx})))+'<div class="mlRows">'+found.map(function(y){ return row({fid:y.fid,q:y.q,u:y.u,g:y.g,name:''},true) }).join('')+'</div>'+(g2?timeNote(g2):'')+
            (miss.length?p('Не нашёл в записях: «'+esc(miss.join('», «'))+'». Это не трогал.'):'');
          return }
      }
      if(!x){ later.push(c); return }
      if(writeGuard()){ out+=p('Чтобы менять записи, войди в аккаунт.'); did=true; return }
      var nt=hitT?movedHour(hitT,mi.mk,x.sec,cd()):null;
      if(nt){ x.t=nt; x.tm=1 }
      var g1=null;
      if(mi.mk){ if(!nt){ var mt=movedTime(cd(),mi.mk,x.t,[x]); if(mt.set){ x.t=mt.t; delete x.tm; g1=mt.t } } x.sec=mi.mk } else { var keep=x.sec; x.sec='__'; x.sec=secFor(cd(),nt,kcalOf([x]))||keep }
      touch(); did=true;
      out+=p('Перенёс: '+esc(whenText({sec:x.sec,t:x.t,date:cd(),approx:hitT&&hitT.approx})))+'<div class="mlRows">'+row({fid:x.fid,q:x.q,u:x.u,g:x.g,name:''},true)+'</div>'+(g1?timeNote(g1):'');
    });
    if(!did) return null;
    later.forEach(function(c){ out+=handle(chat,S,{kind:'text',text:c}) });
    return out;
  }
  /* «борщ 250 г», следом «замени на лосося» — лосося тоже 250 г, как после «нет, лосось» (24.12.2026). Штуки и порции у другого продукта свои */
  function sameWeight(S,t){
    var ad=lastAdd(S), ws=tokensOf(t), it=ad&&ad.item;
    return it&&/^(?:г|мл)$/.test(it.u)&&ws.length&&!/[,+]|(?:^|\s)(?:и|с|со|или)\s/.test(t)&&!t.split(' ').some(function(w){ var k=kindOf(w); return k==='N'||k==='U' })&&ws.some(function(w){ return !onlyAdj(w)&&!DESCR.test(w) })?' '+String(it.q).replace('.',',')+' '+it.u:'' }
  /* «три блина», следом «по 90 г»; «рис 250 г», следом «там было 150 г» — вес только что записанного, как «нет, 150 г» (24.12.2026) */
  function hisWeight(S,t){
    var c=S.commits[S.commits.length-1], ad=c&&!c.undone&&(c.turn||0)>=(S.turn||0)-1&&c.add.length===1?lastAdd(S):null, it=ad&&ad.item;
    var m=it&&/^((?:(?:они|он|она|оно|там|все|каждый|каждая|каждое|было|были|был|была|оказалось|взвесила?|перевесила?|на самом деле|по факту)[\s,]+)*)(по\s+)?(\d+(?:,\d+)?\s*(?:г|гр|грам+[а-я]*|мл))$/.exec(t);
    return m&&(m[2]?it.u==='шт'&&it.q>1:m[1])?(m[2]||'')+m[3]:null }
  function lastAdd(S){ var c=S.commits.filter(function(x){ return !x.undone&&x.add.some(function(a){ return day(a.date).items.indexOf(a.item)>=0 }) }).pop(); if(!c) return null; var al=c.add.filter(function(a){ return day(a.date).items.indexOf(a.item)>=0 }), fo=al.filter(function(a){ return !a.item.of }); return (fo.length?fo:al)[(fo.length?fo:al).length-1] }
  var ORD={'первый':0,'первая':0,'первое':0,'первую':0,'второй':1,'вторая':1,'второе':1,'вторую':1,'третий':2,'третья':2,'третье':2,'третью':2};
  /* Meal 34.13 · остаток и отход следующим сообщением (разбор отчёта GPT, тема Т2, решение Астамура 25.11.2026).
     Только когда в сообщении нет другой еды. Вес сказан — из прошлой записи вычитается; доля («отпил четверть») — пишется доля;
     сказано без веса («последние две ложки оставила», «вместе с веткой») — бот спрашивает вес и ждёт число */
  var LO_W='(?:'+(weighing.waste?weighing.waste+'|':'')+'ветк\\S*|веточк\\S*|кожур\\S*|кожиц\\S*|косточк\\S*|кост(?:[ьи]\\S*|ям\\S*|ях)|шкурк\\S*|хвост\\S*|огрыз\\S*|скорлуп\\S*|кочерыж\\S*|очистк\\S*|отход\\S*)';
  var LO_X=/^(?:я|она|он|оно|они|их|его|ее|и|а|на|из|от|вычти|вычесть|отними|минус|остался|осталась|весом|весит|весила|весил|было|были|была|взвесил[аи]?|выбросил[аи]?|выкинул[аи]?|убрал[аи]?|срезал[аи]?|отрезал[аи]?|остальное|остальную|все|вс[её]|обратно|потом|г|гр|грамм\S*|мл|⊙|,)$/;
  function leftover(S,bare,original){
    var ad=lastAdd(S), before=ad&&structuredClone(ad.item), line=ad&&structuredClone(ad.line), en=ad&&structuredClone(ad.en), count=S.commits.length;
    var all=ad&&wholeDish(S,ad); if(all){ var h0=leftDish(S,all,bare,original); if(h0!=null) return h0 }
    return singleEditUndo(S,ad,before,line,count,leftover0(S,bare,original),en);
  }
  /* блюдо, записанное по частям («паста с сыром 300 г»): все его части из той же записи */
  function wholeDish(S,ad){
    var cp=ad.line&&ad.line.comp, c=cp&&cp.key&&S.commits.filter(function(x){ return x.add.indexOf(ad)>=0 })[0]; if(!c) return null;
    var list=c.add.filter(function(a){ return a.line&&a.line.comp&&a.line.comp.key===cp.key&&!a.item.of&&a.item.g>0&&day(a.date).items.indexOf(a.item)>=0 });
    return list.length>1&&list.length===c.add.filter(function(a){ return !a.item.of }).length?list:null;
  }
  /* «осталось 80», «половину не доел» — от всего блюда, а не от последней его части (раньше вычиталось из одного сыра) */
  function leftDish(S,list,bare,original){
    var G=list.reduce(function(s,a){ return s+a.item.g },0), main=list.slice().sort(function(a,b){ return b.item.g-a.item.g })[0];
    var it=structuredClone(main.item), fake={item:it,line:Object.assign({},main.line),date:main.date}; it.q=it.g=G; it.u='г'; fake.line.q=fake.line.g=G; fake.line.u='г';
    var h=leftover0(S,bare,original,fake); if(typeof h!=='string'||it.g===G) return h;
    var k=it.g/G, was=list.map(function(a){ return {a:a,item:structuredClone(a.item),q:a.line.q,u:a.line.u,g:a.line.g} });
    list.forEach(function(a){ var g=Math.max(1,Math.round(a.item.g*k)); a.item.q=a.line.q=g; a.item.u=a.line.u='г'; a.item.g=a.line.g=gramsFor(a.item.fid,g,'г') });
    touch();
    var c={id:'c'+(++S.seq),add:[],del:[],undone:false,msg:window.HappyMealSpeechData.diary_corrections.answer_correct_undo,revert:function(){ was.forEach(function(w){ Object.keys(w.a.item).forEach(function(x){ delete w.a.item[x] }); Object.assign(w.a.item,w.item); w.a.line.q=w.q; w.a.line.u=w.u; w.a.line.g=w.g }) }};
    S.commits.push(c);
    return h.replace(/<div class="mlRows">[\s\S]*$/,'')+'<div class="mlRows">'+list.map(function(a){ return row(a.line,true) }).join('')+'</div>'+chips([['undo:'+c.id,'Отменить']]);
  }
  function leftover0(S,bare,original,whole){
    var ad=whole||lastAdd(S); if(!ad) return null;
    var x=ad.item, l=ad.line, G=x.g; if(!(G>0)) return null;
    var t=' '+String(bare).replace(/[.!]+|,(?!\d)/g,' ').replace(/\s+/g,' ').trim()+' ';
    if(S.ask&&!(S.ask.kind==='left'&&S.left)) return null;
    var ot=' '+nrm(String(original||bare))+' '; if(/(?:^|\s)(?:доел|съел|поел|⊙)\S*\s+(?:\S+\s+)?остат/.test(ot)&&!/(?:^|\s)не\s+(?:доел|съел|поел|⊙)/.test(ot)) return null;   // «доел остатки торта 100 г» — это еда, не остаток прошлой записи (17.12.2026)
    var fnm=FOODS[x.fid]?norm(FOODS[x.fid].n).split(/[^a-zа-я0-9]+/).filter(Boolean):[];
    function isFood(w){ w=norm(w); return w.length>=3&&fnm.some(function(n){ return sim(w,n)>=1.8 }) }
    function only(re){ var r=t.replace(re,' ').replace(/[▽◇△≈⊕⊘]/g,' ').trim(); return !r||r.split(/\s+/).every(function(w){ return LO_X.test(w)||isFood(w) }) }
    function set(g,said,any){ g=Math.round(g*10)/10; if(!(g>0&&(any||g<G))) return p(esc(foodName(l))+': было '+fmt(G)+' г, так не сходится. Скажи ещё раз, сколько осталось или ушло в отход.');
      if(writeGuard()) return p('Чтобы менять записи, войди в аккаунт.');
      S.left=null; if(S.ask&&S.ask.kind==='left') S.ask=null;
      x.q=g; x.u='г'; x.g=gramsFor(x.fid,g,'г'); l.q=x.q; l.u=x.u; l.g=x.g; l.explicit=true; touch();
      return p('Поправил: было '+fmt(G)+' г, '+said+' — записал '+fmt(g)+' г.')+'<div class="mlRows">'+row(l,true)+'</div>' }
    /* Meal 34.40 · вес тарелки следующим сообщением (проверка аудита Codex, 29.11.2026): «тарелка пустая 120» — вычесть тарелку;
       «тарелка пустая 120, с яблоком 300» — 300 − 120; «нет, это вместе с тарелкой, без неё 180» — записать 180. Раньше тарелка
       считалась мерой еды: «120 тарелок» (36 кг) или замена на «компот… вместе с фруктами, 180 тарелок» */
    var TARE='(?:тарелк|тарелочк|миск|мисочк|чашк|контейнер|кастрюл|сковород|блюдц)\\S*', NW='(\\d+(?:,\\d+)?)\\s*(?:г|гр|грам\\S*)?(?=\\s)';
    if(new RegExp('(?:^|\\s)'+TARE).test(t)&&!/(?:^|\s)(?:после|остат\S*|осталось|доел\S*)(?=\s)/.test(t)){   // «…после еды с остатком 230» — правило «было и осталось»
      var tb=new RegExp('(?:^|\\s)без\\s+(?:не[её]|него|'+TARE+')\\s+'+NW).exec(t);
      if(tb) return set(num9(tb[1]),'без тарелки '+tb[1]+' г',true);
      var te=new RegExp('(?:^|\\s)(?:'+TARE+'\\s+(?:был[аио]?\\s+)?пуст\\S*|пуст\\S*\\s+'+TARE+')\\s+(?:весит\\s+|весила\\s+|была\\s+)?'+NW).exec(t);
      if(te){ var tw0=num9(te[1]), tt=new RegExp('(?:^|\\s)(?:вместе\\s+)?(?:с|со)\\s+(?:н[её]й\\s+|ним\\s+|([а-я]{3,})\\s+)'+NW).exec(t.slice(te.index+te[0].length));
        if(tt){ var fw=tt[1]?norm(tt[1]):'', fn=FOODS[x.fid]?norm(FOODS[x.fid].n).split(/[^a-zа-я0-9]+/):[];
          if(fw&&!fn.some(function(n){ return n&&sim(fw,n)>=1.8 })) return null;
          return set(num9(tt[2])-tw0,'с тарелкой '+tt[2]+' г, тарелка '+te[1]+' г',true) }
        return set(G-tw0,'тарелка '+te[1]+' г') } }
    /* тара на весах: «ой, на весах была ещё салфетка 3 г, вместе с косточкой эти 16» — салфетка не еда и не отход съеденного (Т7, 25.11.2026) */
    var tm=/(?:^|\s)(?:салфетк|бумажк|пакет|упаковк|контейнер|фольг|пергамент|тарелк|миск|чашк|стаканчик)\S*\s+(\d+(?:,\d+)?)\s*(?:г|гр|грам\S*)?(?=\s)/.exec(t);
    /* «какао чашка 180 грамм и печенье 30 грамм» — до чашки названа еда: чашка — мера, а не тара прошлой записи (карта ситуаций, 199) */
    if(tm&&tokensOf(t.slice(0,tm.index).replace(/(?:^|\s)(?:на|весах|весы|был[аио]?|лежал\S*|взвесил\S*|вместе|с|со|еще|там|эта|этой|сама|пустая|вычти|вычесть|отними|минус|без|ой|а|и|я)(?=\s|$)/g,' ').replace(FILL,' ')).some(function(w){ return w.length>=3&&!isFood(w) })) return null;
    /* Meal 34.40 · «на весах была тарелка 30 г, а каши я съела 150 г» — после тары названа другая еда: это новая запись, прошлую не трогаем (аудит Codex A1) */
    if(tm){ var tA=/\s(?:а|и)\s+(.+)$/.exec(t.slice(tm.index+tm[0].length));
      if(tA&&/\d/.test(tA[1])&&tokensOf(tA[1].replace(/(?:^|\s)(?:я|съел\S*|выпил\S*|поел\S*|⊙|г|гр|грам\S*)(?=\s|$)/g,' ').replace(FILL,' ')).some(function(w){ return !isFood(w) })) return {rest:tA[1].trim()} }
    if(tm&&/(?:^|\s)(?:весах|была|был|лежал\S*|вместе|еще|ещё|взвесил\S*)(?=\s)/.test(t)){ var tw=num9(tm[1]), g2;
      if(l.waste&&l.whole&&/(?:^|\s)(?:вместе|эти|этих|в\s+них|из\s+них|косточк\S*|кожур\S*|отход\S*)(?=\s)/.test(t)&&tw<l.waste){ l.waste=Math.round((l.waste-tw)*10)/10; g2=l.whole-l.waste }
      else g2=G-tw;
      if(g2>0){ if(writeGuard()) return p('Чтобы менять записи, войди в аккаунт.');
        x.q=Math.round(g2*10)/10; x.u='г'; x.g=gramsFor(x.fid,x.q,'г'); l.q=x.q; l.u=x.u; l.g=x.g; l.explicit=true; touch();
        return p('Поправил: '+esc(tm[0].trim().split(/\s+/)[0])+' '+fmt(tw)+' г не еда — записал '+fmt(x.g)+' г.')+'<div class="mlRows">'+row(l,true)+'</div>' } }
    /* «пицца 2 куска» и «не доел один», «один кусок оставила», «съел только один» — минус кусок, а не грамм (01.01.2027) */
    if(!whole&&x.u!=='г'&&x.u!=='мл'&&x.q>1&&x.q%1===0){
      var pcs=nrm(SP?SP.numbers(original||bare):original||bare).replace(/[.!,]+/g,' ').replace(/\s+/g,' ').trim(), PW='(?: (?:кус(?:ок|ка|очек|очка)|штук[а-я]*|шт|ломтик[а-я]*|ломт[а-я]+))?', LV='(?:не (?:доел|съел|осилил)[аи]?|оставил[аи]?|остал(?:ся|ась|ось|ись))',
          pm=new RegExp('^(?:(?:но|а|я|еще) )*'+LV+' (\\d)'+PW+'$|^(?:(?:но|а|я|еще) )*(\\d)'+PW+' (?:я )?'+LV+'$').exec(pcs), pe=pm?null:new RegExp('^(?:(?:но|а|я) )*(?:съел|осилил)[аи]? только (\\d)'+PW+'$').exec(pcs), pn=pm?x.q-(+(pm[1]||pm[2])):pe?+pe[1]:0;
      if(pn>0&&pn<x.q){ if(writeGuard()) return p('Чтобы менять записи, войди в аккаунт.');
        var pw0=x.q; x.g=keepG(x,pn,x.u); x.q=pn; S.left=null; if(S.ask&&S.ask.kind==='left') S.ask=null; l.q=x.q; l.g=x.g; l.explicit=true; touch();
        return p('Поправил: было '+fmt(pw0)+', съедено '+fmt(pn)+'.')+'<div class="mlRows">'+row(l,true)+'</div>' } }
    var spokenShare=actRx('^(?:я )?'+portionData.portion_followup.verbs+' (?:только )?('+Object.keys(portionData.portion_followup.shares).join('|')+')$').exec(nrm(original).trim().replace(/[.!]+$/,''));
    if(spokenShare){
      var eatenShare=portionData.portion_followup.shares[spokenShare[1]];
      return set(G*eatenShare,'съедено '+fmt(Math.round(eatenShare*100))+' %')
    }
    var m1;
    /* ответ на вопрос «сколько осталось?» одним числом */
    if(S.left&&(m1=/^\s*(\d+(?:,\d+)?)\s*(?:г|гр|грамм\S*|мл)?\s*$/.exec(t))) return set(G-+m1[1].replace(',','.'),(S.left==='w'?'отход ':'осталось ')+m1[1]+' г');
    S.left=null;
    var NUM='(\\d+(?:,\\d+)?)\\s*(?:г|гр|грам+\\S*|мл)?';
    var delta=/^\s*(?:минус(?: тарелк[а-я]*)?|не ⊙|доел не все[,]? осталось|⊙ не все осталось)\s+(\d+(?:,\d+)?)\s*(?:г|гр|грамм[а-я]*)?\s*$/.exec(t);
    if(delta&&(!/не ⊙/.test(t)||/^\s*не доел[аи]?\s/i.test(original||''))) return set(G-num9(delta[1]),'осталось '+delta[1]+' г');
    var fraction=/(?:^|\s)(0,\d+)(?=\s)/.exec(t);
    if(fraction&&!/\d/.test(t.replace(fraction[0],' '))&&!/(?:г|гр|грамм[а-я]*|мл)\s*$/.test(t)){
      var action=/(?:^|\s)(?:не ⊙|оста(?:лся|лась|лось)|оставил[аи]?|⊙)(?=\s)/g;
      var rest=t.replace(action,' ').replace(fraction[1],' ').replace(/(?:^|\s)(?:от|из|этой|порции|только|на|я)(?=\s)/g,' ').trim();
      if(action.test(t)&&(!rest||rest.split(/\s+/).every(isFood))){
        var share={'0,33':1/3,'0,67':2/3}[fraction[1]]||num9(fraction[1]);
        if(/не ⊙|остал|оставил/.test(t)) share=1-share;
        return set(G*share,'съедено '+fmt(Math.round(share*100))+' %');
      }
    }
    if((m1=new RegExp('(?:^|\\s)(?:остат\\S*|осталось|остался|осталась|оставш\\S*)\\s+(?:\\S+\\s+){0,2}?'+NUM+'(?=\\s)').exec(t))&&only(m1[0])) return set(G-+m1[1].replace(',','.'),'осталось '+m1[1]+' г');
    if((m1=new RegExp('(?:^|\\s)'+LO_W+'\\s+(?:\\S+\\s+){0,3}?'+NUM+'(?=\\s)').exec(t))&&only(m1[0])) return set(G-+m1[1].replace(',','.'),'отход '+m1[1]+' г');
    var fr=/(?:^|\s)(отпил[аи]?|отъел[аи]?|съел[аи]?|выпил[аи]?|поел[аи]?|отлил[аи]?|вылил[аи]?|оставил[аи]?|убрал[аи]?)?\s*(0,\d+)\s*(отпил[аи]?|отъел[аи]?|съел[аи]?|выпил[аи]?|поел[аи]?|отлил[аи]?|вылил[аи]?|оставил[аи]?|убрал[аи]?)?(?=\s)/.exec(t);
    if(fr&&(fr[1]||fr[3])&&only(fr[0])&&!/\d/.test(t.replace(fr[0],' '))){ var K={'0,67':2/3,'0,33':1/3}, k=K[fr[2]]||+fr[2].replace(',','.'), v=fr[1]||fr[3];
      if(/^(отлил|вылил|оставил|убрал)/.test(v)) k=1-k; return set(G*k,'съедено '+fmt(Math.round(k*100))+' %') }
    /* «половину пролила, остальное выпила», «половину отдал сыну» — столько из записанного не съедено (24.12.2026) */
    var lost=/^ (?:(?:а|и|я|но|из|них|него|нее)\s)*(0,\d+)\s(?:я\s)?(?:пролил|разлил|расплескал|выбросил|выкинул|отдал|скормил|уронил)[аи]?(?:\s(?:сын\S*|доч\S*|муж\S*|жен\S*|ребенк\S*|дет\S*|мам\S*|пап\S*|брат\S*|сестр\S*|друг\S*|подруг\S*|коллег\S*|собак\S*|кот\S*|кошк\S*|псу))? $/.exec(t);
    if(lost){ var lk={'0,33':2/3,'0,67':1/3}[lost[1]]||1-num9(lost[1]); return set(G*lk,'съедено '+fmt(Math.round(lk*100))+' %') }
    /* остаток или отход без веса — спросить вес */
    if(!/\d\s*(?:г|гр|грам|мл)/.test(t)&&(m1=/(?:^|\s)(?:вместе\s+)?(?:с\s+)?(ветк\S*|веточк\S*|кожур\S*|кожиц\S*|корк\S*|косточк\S*|кост\S*|шкурк\S*|хвост\S*|скорлуп\S*)(?=\s)/.exec(t))&&only(new RegExp('(?:^|\\s)(?:вместе|с|со|'+LO_W.slice(3,-1)+')(?=\\s)','g'))){
      S.left='w'; return p(esc(foodName(l))+' — '+fmt(G)+' г вместе с отходом. Сколько весит то, что не съедено? Скажи вес — вычту.') }
    if(!/\d\s*(?:г|гр|грам|мл)/.test(t)&&(/(?:^|\s)(?:оставил[аи]?|не\s+дое\S*|остатки?)(?=\s)/.test(t)||/(?:^|\s)не\s+дое/.test(ot))&&only(/(?:^|\s)(?:последн\S*|\d+|оставил[аи]?|не|⊙|дое\S*|остатки?|ложк\S*|ложечк\S*|кусоч\S*|кусок|куска|немного|чуть|чуть-чуть)(?=\s)/g)){
      S.left='r'; return p(esc(foodName(l))+' — записано '+fmt(G)+' г. Сколько граммов осталось? Скажи вес остатка — поправлю запись.') }
    if(/^\s*(?:мякоть|остальное|остальную)(?:\s+вс\S*)?\s*⊙?\s*$/.test(t)) return p('Так и записано: '+esc(foodName(l))+' — '+fmt(G)+' г.');
    return null;
  }
  /* Meal 34.13 · уточнение вторым сообщением и команды (разбор отчёта GPT, темы Т4 и Т8, решение Астамура 25.11.2026):
     второе сообщение о том же — правит прошлую запись, а не добавляет новую; «отмени только последнюю», «удали вчерашний», «убери изюм, оставь орехи» — выполняются */
  function num9(x){ return parseFloat(String(x).replace(',','.')) }
  function followUp(chat,S,m,bare){
    var ad=lastAdd(S), before=ad&&structuredClone(ad.item), line=ad&&structuredClone(ad.line), en=ad&&structuredClone(ad.en), count=S.commits.length;
    return singleEditUndo(S,ad,before,line,count,followUp0(chat,S,m,bare),en);
  }
  function followUp0(chat,S,m,bare){
    var t=' '+String(bare).replace(/[.!]+|,(?!\d)/g,' ').replace(/\s+/g,' ').trim()+' ', mm, ad=lastAdd(S);
    /* команды: «нет, отмени только последнюю запись», «убери изюм, оставь орехи», «удали вчерашний» */
    if((mm=/^\s*(?:(?:нет|ой|стоп)\s+)+((?:отмени|удали|убери|сотри)\s.*)$/.exec(t))) t=' '+mm[1];
    t=t.replace(/^(\s*(?:отмени|удали|убери|сотри))\s+только\s+/,'$1 ');
    if(/^\s*(?:отмени|удали|убери|сотри)\s+(?:последн\S*)(?:\s+(?:запис\S*|продукт|еду))?\s*$/.test(t)){
      var c0=S.commits.filter(function(x){ return !x.undone&&x.add.some(function(a){ return day(a.date).items.indexOf(a.item)>=0 }) }).pop();
      if(!c0) return p('Отменять пока нечего: в этом диалоге я ещё ничего не записал.');
      if(writeGuard()) return p('Чтобы менять записи, войди в аккаунт.');
      var a0=c0.add.filter(function(a){ return day(a.date).items.indexOf(a.item)>=0 }).pop(), e0=day(a0.date); e0.items=e0.items.filter(function(x){ return x!==a0.item }); touch();
      var cc={id:'c'+(++S.seq),add:[],del:[{date:a0.date,item:a0.item}],undone:false}; S.commits.push(cc);
      return p('Удалил последнюю запись:')+'<div class="mlRows">'+row({fid:a0.item.fid,q:a0.item.q,u:a0.item.u,g:a0.item.g,name:''},true,a0.item.t||'')+'</div>'+chips([['undo:'+cc.id,'Вернуть']]) }
    if((mm=/^\s*(?:удали|убери|сотри|отмени)\s+(вчерашн\S*|позавчерашн\S*|сегодняшн\S*)(?:\s+([а-я]{3,}))?\s*$/.exec(t))){
      var dd=new Date(curDate+'T12:00:00'); if(/^вчер/.test(mm[1])) dd.setDate(dd.getDate()-1); if(/^позавч/.test(mm[1])) dd.setDate(dd.getDate()-2);
      var di=isoOf(dd), its=day(di).items, w=mm[2]?norm(mm[2]):'', hit=null;
      var recent=S.commits.filter(function(x){ return !x.undone }).reduce(function(a,x){ return a.concat(x.add) },[]).filter(function(a){ return a.date===di&&its.indexOf(a.item)>=0 });
      var pool=recent.length?recent.map(function(a){ return a.item }):its.slice();
      for(var i=pool.length-1;i>=0&&!hit;i--){ var f=FOODS[pool[i].fid]; if(!w||f&&norm(f.n).split(/[^a-zа-я0-9]+/).some(function(n){ return sim(w,n)>=1.8 })) hit=pool[i] }
      if(!hit) return p('Не нашёл такой записи за '+(/^вчер/.test(mm[1])?'вчера':'этот день')+'. Ничего не удалил.');
      if(writeGuard()) return p('Чтобы менять записи, войди в аккаунт.');
      var e1=day(di); e1.items=e1.items.filter(function(x){ return x!==hit }); touch();
      var c1={id:'c'+(++S.seq),add:[],del:[{date:di,item:hit}],undone:false}; S.commits.push(c1);
      return p('Удалил:')+'<div class="mlRows">'+row({fid:hit.fid,q:hit.q,u:hit.u,g:hit.g,name:''},true,hit.t||'')+'</div>'+chips([['undo:'+c1.id,'Вернуть']]) }
    if((mm=/^\s*((?:удали|убери|сотри)\s+.+?)\s+(?:а\s+)?(?:оставь|остав|не трогай)\s+.+$/.exec(t))) return removeCmd(S,mm[1].replace(/^\S+\s+/,''));
    /* «после полуночи я про вчера вспомнил» — вступление, еды нет (Т5, 25.11.2026) */
    if(/^\s*(?:(?:после|за)\s+полуночи\s+)?(?:я\s+)?(?:про|за)\s+(?:вчера|вчерашн\S*|позавчера)\s+(?:вспомнил\S*|забыл\S*|расскажу|хочу\s+записать)\s*$/.test(t)) return p('Понял, про вчера. Скажи, что было и во сколько.');
    /* «всё съел», «процент — это жирность», «запиши по весу» — пояснения (Т7, 25.11.2026) */
    if(ad&&!S.ask&&/^\s*(?:я\s+)?(?:все|всё)\s+(?:съел\S*|выпил\S*|доел\S*|⊙)\s*$|^\s*(?:съел\S*|доел\S*)\s+(?:все|всё)\s*$/.test(t)) return p('Понял, так и записано.');
    if(/^\s*(?:процент\S*|%)\s+(?:это\s+)?(?:жирност\S*)\s*$/.test(t)) return p('Да, понял: это жирность.');
    if(!/\d/.test(t)&&/(?:^|\s)по\s+весу(?:\s|$)/.test(t)) return p('Хорошо. Скажи вес каждого, например: «сыр 20 г, хлеб 50 г».');
    if(/(?:^|\s)вместе\s+(?:на\s+весах\s+)?\d+(?:,\d+)?\s*(?:г|гр|грам\S*)?(?:\s|$)/.test(t)&&/(не\s+знаю|как\s+поделить|не\s+понимаю)/.test(t)) return p('Общий вес не делю наугад. Скажи на глаз, сколько одного из них, — второе посчитаю как остаток.');
    /* «я съел всю её порцию, она мою» и «было 125, остальное я доел» — своя доля после чужой (Т6, 25.11.2026) */
    var gv=S.given&&(S.turn||0)-S.given.turn<=2?S.given:null, gm=gv&&/(\d+(?:,\d+)?)\s*(?:г|гр|грам\S*|мл)?(?:\s|$)/.exec(gv.t);
    if(gv&&gm&&ad&&/(?:^|\s)(?:всю\s+)?(?:ее|её|его|их)\s+порци\S*/.test(t)){ var x9=ad.item, l9=ad.line, gw=num9(gm[1]); if(writeGuard()) return p('Чтобы менять записи, войди в аккаунт.');
      x9.q=gw; x9.u='г'; x9.g=gw; l9.q=gw; l9.u='г'; l9.g=gw; l9.explicit=true; touch(); S.given=null;
      return p('Поправил — записал твою порцию:')+'<div class="mlRows">'+row(l9,true)+'</div>' }
    if(gv&&gm&&(mm=/(?:^|\s)было\s+(\d+(?:,\d+)?)\s*(?:г|гр|грам\S*|мл)?\s.*(?:остальн\S*|остаток)\s*(?:я\s+)?(?:⊙|доел\S*|съел\S*|выпил\S*)?/.exec(t))){
      var tot=num9(mm[1]), gave=num9(gm[1]), food9=tokensOf(gv.t.replace(/(^|\s)(дал\S*|попробовать|свой|свою|свое|своё|отдал\S*|угостил\S*|брату|сестре|мужу|жене|сыну|дочке|дочери|маме|папе|другу|подруге|детям|ребенку)(?=\s|$)/g,' ')).join(' ');
      if(tot>gave&&food9){ S.given=null; var h9; NEST++; try{ h9=handle0(chat,S,Object.assign({},m,{text:food9+' '+fmt(tot-gave)+' г',eaten:true})) } finally { NEST-- } return p('Записал твою долю: '+fmt(tot)+' − '+fmt(gave)+' = '+fmt(tot-gave)+' г.')+h9 } }
    if(ad&&/^\s*(?:второе|второй|вторую|остальное)\s+целиком\s*$/.test(t)) return p('Понял, так и записано.');
    if(!ad||S.ask) return null;
    /* «не 140, а 210 г» — прежний вес выбирает порцию в последней диктовке. */
    var said=nrm(String(m.text||'')).trim(), newWeight;
    var weights=/^не\s/.test(said)&&/^не\s+(\d+(?:[,.]\d+)?)\s*(?:г|гр|грамм(?:а|ов)?)?[\s,]+а\s+(\d+(?:[,.]\d+)?)\s*(?:г|гр|грамм(?:а|ов)?)?[.!?]*$/.exec(SP?SP.numbers(said):said);
    if(weights){
      var earlier=S.commits.find(function(c){ return !c.undone&&c.add.indexOf(ad)>=0 });
      var matches=earlier.add.filter(function(a){
        return a.item.u==='г'&&!a.item.tap&&a.item.g===num9(weights[1])&&day(a.date).items.indexOf(a.item)>=0;
      });
      newWeight=num9(weights[2]);
      if(matches.length!==1||!Number.isFinite(newWeight)||newWeight<=0) return p('По прежнему весу не удалось выбрать запись. Назови продукт и новый вес.');
      ad=matches[0];
    }
    var x=ad.item, l=ad.line, fx=FOODS[x.fid], nm=fx?norm(fx.n).split(/[^a-zа-я0-9]+/).filter(Boolean):[];
    function isLast(w){ return nm.some(function(n){ return sim(norm(w),n)>=1.8 })||String(l.spoken||l.name||'').split(' ').some(function(n){ return n&&sim(norm(w),norm(n))>=1.8 }) }
    function setG(g,q,u){ if(writeGuard()) return p('Чтобы менять записи, войди в аккаунт.');
      x.q=q!=null?q:g; x.u=u||'г'; x.g=u?gramsFor(x.fid,x.q,x.u):g; l.q=x.q; l.u=x.u; l.g=x.g; l.explicit=true; twoDone(l,x); touch();
      return p('Поправил:')+'<div class="mlRows">'+row(l,true)+'</div>' }
    if(weights) return setG(newWeight);
    /* Meal 34.40 · поправки прошлой записи (аудит Codex A1, 29.11.2026):
       «оставь грушу, я ещё проверю вес», «пока не удаляй, уточню вес» — ничего не менять и ждать вес;
       «рису было 170 г всего», «всего съел 170 г, не добавка» — вес прошлой записи, а не вторая порция */
    if(!/\d/.test(t)&&(mm=/^\s*(?:пока\s+)?(?:оставь|не\s+удаляй|не\s+трогай|не\s+убирай|не\s+стирай)(?:\s+(.*))?$/.exec(t))&&!/(?:^|\s)(?:только|кроме|а|но|вс[её])(?=\s|$)/.test(t)){
      var kw=tokensOf(String(mm[1]||'').replace(/(?:^|\s)(?:я|ещ[её]|проверю|уточню|взвешу|перевешу|скажу|вес|погоди|подожди|пока|его|её|ее|их|это|запись|потом|сейчас)(?=\s|$)/g,' ').replace(FILL,' '));
      if(kw.every(isLast)) return p('Хорошо, ничего не менял: '+esc(foodName(l))+' — '+fmt(x.g)+' г. Скажи вес — поправлю.') }
    if((mm=/^\s*(?:а\s+)?([а-я]{3,})\s+(?:всего\s+)?(?:был[аио]?\s+)?(?:всего\s+)?(\d+(?:,\d+)?)\s*(?:г|гр|грам\S*|мл)?\s*(всего|в\s+сумме|итого)?\s*$/.exec(t))&&isLast(mm[1])&&(x.u==='г'||x.u==='мл')&&(mm[3]||/(?:^|\s)(?:всего|в\s+сумме|итого)(?=\s|$)/.test(' '+nrm(String(m.text||''))+' '))) return setG(num9(mm[2]));
    if((mm=/^\s*(?:а\s+)?(?:всего|в\s+сумме|итого)\s+(?:я\s+)?(?:съел\S*|выпил\S*|⊙|было)?\s*(\d+(?:,\d+)?)\s*(?:г|гр|грам\S*|мл)(?:\s+(?:а\s+)?не\s+добавк\S*)?\s*$/.exec(t))&&(x.u==='г'||x.u==='мл')) return setG(num9(mm[1]));
    /* «в стакане было молока 100 мл» → «в другом 50» → «выпила из обоих всё до дна» — второй стакан того же (разбор отчёта GPT, 25.11.2026) */
    if((mm=/^\s*(?:а\s+)?(?:в|во)\s+(?:другом|другой|втором|второй)(?:\s+(?:стакане|чашке|кружке|тарелке|миске|банке))?\s+(?:еще\s+|ещё\s+)?(\d+(?:,\d+)?)\s*(?:г|гр|грам\S*|мл)?\s*$/.exec(t))&&(x.u==='г'||x.u==='мл')) return setG(x.g+num9(mm[1]));
    if(/^\s*(?:⊙\s+)?(?:из\s+)?(?:обоих|обеих|обоих\s+стаканов|всех)\s+(?:все|всё)?\s*(?:до\s+дна|до\s+конца)?\s*$/.test(t)||/^\s*(?:выпил\S*|⊙)\s+(?:из\s+)?(?:обоих|обеих)\b/.test(t)&&/до\s+(?:дна|конца)/.test(t)) return p('Понял, так и записано: '+esc(foodName(l))+' — '+fmt(x.g)+' г.');
    /* «плюс ещё одну такую же» — ещё одна та же мера; «сыра ещё столько же, а хлеба больше не ел» — вдвое (разбор отчёта GPT, 25.11.2026) */
    if(/^\s*(?:и\s+)?(?:плюс\s+)?(?:еще|ещё)\s+(?:1|одну|один|одно)\s+(?:такую|такой|такое|такого)(?:\s+же)?\s*$/.test(t)&&x.u&&x.u!=='г'&&x.u!=='мл') return setG(null,x.q+1,x.u);
    if((mm=/^\s*([а-я]{3,})\s+(?:еще|ещё)\s+столько\s+же(?:\s+(?:а\s+)?([а-я]{3,})\s+больше\s+не\s+(?:⊙|ел[аи]?|пил[аи]?|съел[аи]?))?\s*$/.exec(t))){ var cA=(S.commits.filter(function(c){ return !c.undone&&c.add.indexOf(ad)>=0 })[0]||{add:[]}).add.filter(function(a){ return day(a.date).items.indexOf(a.item)>=0 }), wS=norm(mm[1]);
      var hA=cA.filter(function(a){ var f=FOODS[a.item.fid]; return f&&norm(f.n).split(/[^a-zа-я0-9]+/).some(function(n){ return sim(wS,n)>=1.8 }) }).pop();
      if(hA){ if(writeGuard()) return p('Чтобы менять записи, войди в аккаунт.'); var xi=hA.item, li=hA.line;
        if(xi.u==='г'||xi.u==='мл'){ xi.q=xi.g*2; xi.g=xi.q } else { xi.q=xi.q*2; xi.g=gramsFor(xi.fid,xi.q,xi.u) } if(li){ li.q=xi.q; li.g=xi.g } touch();
        return p('Поправил:')+'<div class="mlRows">'+row({fid:xi.fid,q:xi.q,u:xi.u,g:xi.g,name:''},true,xi.t||'')+'</div>' } }
    /* время и день: «завтрак сегодня был в одиннадцать», «ой, это было вчера в два ночи», «десять минут назад, нет, пять минут назад» */
    if((mm=/^\s*(?:ой\s+)?(?:(?:завтрак|обед|ужин|перекус|полдник)\s+(?:сегодня\s+)?был\S*|(?:это|он|она|оно)?\s*был[аио]?)\s+((?:вчера|позавчера|сегодня|в\s|до\s|около\s|\d).*)$/.exec(t))) return correct(S,mm[1]);
    if((mm=/^\s*\d+\s+минут\S*\s+назад\s+нет\s+(\d+\s+минут\S*\s+назад)\s*$/.exec(t))) return correct(S,mm[1]);
    /* «омлет», следом «в 7:30» — время той же записи, пока она свежая (24.12.2026) */
    var fresh=S.commits.filter(function(c){ return c.add&&c.add.indexOf(ad)>=0 })[0], tOnly=LIVE&&fresh&&fresh.at&&Date.now()-fresh.at<LIVE.soon&&takeTimes(t,new Date());
    if(tOnly&&tOnly.hits.length===1&&!/(?:^|\s)(?:и|тоже|также|еще|ещё|потом|затем|снова|опять|плюс)(?=\s)/.test(t)&&!tokensOf(tOnly.text.replace(FILL,' ')).length&&!/\d/.test(tOnly.text)) return correct(S,t);
    /* «первый был 28 г, второй 31» — общий вес штук */
    if((mm=/^\s*(?:перв\S*)\s+(?:был\S*\s+)?(\d+(?:,\d+)?)\s*(?:г|гр|грам\S*)?\s+(?:а\s+)?(?:втор\S*)\s+(?:был\S*\s+)?(\d+(?:,\d+)?)\s*(?:г|гр|грам\S*)?\s*$/.exec(t))){ var sg=+mm[1].replace(',','.')+ +mm[2].replace(',','.'); return setG(sg) }
    /* «тоже 125 г, каждое взвешивала отдельно» — вес последней записи */
    if((mm=/^\s*(?:и\s+)?(тоже\s+)?(\d+(?:,\d+)?)\s*(?:г|гр|грам\S*)((?:\s+(?:каждое|каждая|каждый|отдельно|взвешивал\S*))*)\s*$/.exec(t))&&(mm[1]||mm[3])) return setG(+mm[2].replace(',','.'));
    /* «чайную, самую маленькую» — мера последней записи */
    if((mm=/^\s*(чайн|столов|десертн)\S*(?:\s+(?:вот|самую|самая|маленьк\S*|ложк\S*|ложечк\S*))*\s*$/.exec(t))&&/(ст|ч|дес)\. л\./.test(String(x.u))){ var su={'чайн':'ч. л.','столов':'ст. л.','десертн':'дес. л.'}[mm[1]]; return setG(null,x.q,su) }
    /* «это вес без масла», «просто полила сверху, вес риса до этого был» — пояснение, в дневник ничего нового */
    if(/^\s*(?:это\s+)?(?:вес\s+)?без\s+[а-я]+\s*$/.test(t)||/(?:^|\s)вес\s+(?:\S+\s+)?до\s+этого\s+был/.test(t)) return p('Понял, '+esc(foodName(l))+' — '+fmt(x.g)+' г, так и записано.');
    /* «груша была ещё до полуночи, правильно», «второе целиком» — подтверждение */
    if((mm=/^\s*([а-я]{3,})\s+был[аио]?\s+(?:еще\s+|ещё\s+)?(.*?)\s*(?:правильно|верно|да|так)\s*$/.exec(t))&&isLast(mm[1])&&!/\d/.test(t)) return p('Да, так и записано: '+esc(foodName(l))+(x.t?', '+esc(x.t):'')+'.');
    /* «у одного желток не ела» после двух яиц — одно яйцо целиком и белок второго */
    if((mm=/^\s*у\s+(?:1|одного|одной)\s+(желток|белок)\s+не\s+(?:⊙|ел[аи]?|съел[аи]?)\s*$/.exec(t))&&/^яйц/.test(nm[0]||'')&&x.q>=2&&x.u!=='г'){
      if(writeGuard()) return p('Чтобы менять записи, войди в аккаунт.');
      x.g=keepG(x,x.q-1,x.u); x.q=x.q-1; l.q=x.q; l.g=x.g; touch();
      var other=mm[1]==='желток'?'белок':'желток'; NEST++; var h2; try{ h2=handle0(chat,S,Object.assign({},m,{text:'1 '+other+' яйца',eaten:true})) } finally { NEST-- }
      return p('Поправил: '+esc(foodName(l))+' — '+fmt(x.q)+' '+esc(uLab(x.fid,x.q,x.u))+'.')+h2 }
    /* «не фиников, инжиров сушёных», «беру назад, это про питьевой был» — тот же продукт, другое название: количество прежнее */
    if((mm=/^\s*не\s+([а-я]{3,})\s+(?:а\s+)?([а-я].*?)\s*$/.exec(t))&&isLast(mm[1])&&!/\d/.test(mm[2])) return correct(S,mm[2]);
    var head=headWord(l,x);
    if((mm=/^\s*(?:беру назад|я ошиб\S*|ошибся|ошиблась)\s+(?:это\s+)?(?:про\s+)?([а-я]+)(?:\s+был\S*)?\s*$/.exec(t))) return correct(S,(isLast(mm[1])?'':head+' ')+mm[1]);
    /* «каша овсяная» сразу после «кашей 250 г» — уточнение того же блюда; «оба ржаные» — уточнение того же продукта */
    var tw=t.trim().replace(/^(?:оба|обе|все|они|он|она|оно)\s+/,'').split(/\s+/).filter(Boolean);
    if(!/\d/.test(t)&&tw.length&&tw.length<=3&&(S.turn||0)-((S.commits.filter(function(c){ return c.add&&c.add.indexOf(ad)>=0 })[0]||{}).turn||-9)<=2){
      if(tw.every(function(w){ return DESCR.test(w)||onlyAdj(w) })) return correct(S,tw.every(function(w){ return DESCR.test(w) })?tw.join(' '):tw.join(' ')+' '+head);
      if(tw.length>=2&&isLast(tw[0])&&!isLast(tw[1])&&tw.slice(1).every(function(w){ return W_ADJL.test(norm(w))||DESCR.test(w) })) return correct(S,tw.join(' '));
    }
    /* «молоко» и следом «миндальное 200 мл», «творог» — «обезжиренный 180 г»: вид и вес той же записи, а не печенье и не кефир */
    var kc=S.commits.filter(function(c){ return c.add&&c.add.indexOf(ad)>=0 })[0];
    if(LIVE&&/\d/.test(t)&&!new RegExp('(?:^|\\s)'+LO_W+'(?=\\s|$)').test(t)&&kc&&kc.at&&(S.turn||0)-(kc.turn||-9)<=2){   // «кожура 18 г» — отход, его вычитает leftover
      var ka=kindAmount(t,ownWord(head,chat.msgs)||head+' '+nrm(x.said||''),x.fid), age=Date.now()-kc.at, own=ka?/^\s*(?:нет|не|это|он|она|оно|они|был[аои]?|точнее|вернее)(?=[\s,])/.test(nrm(m.heard||m.text))?'same':whoseKind(ka,head,x.fid):'';
      if(own==='other') ka=null;   // «докторская 50 г», «минеральная 300 мл» после гречки — другая еда: гречку не трогаем
      if(ka&&otherKind(ka,nrm(m.heard||m.text),nrm((x.said||'')+' '+(kc.add.length===1&&(S.turn||0)-(kc.turn||0)<=1&&(chat.msgs||[]).filter(function(z){ return z.who==='me'&&typeof z.text==='string'&&z.id!==m.id }).map(function(z){ return z.text }).pop()||'')))){ NEST++; try{ return handle0(chat,S,Object.assign({},m,{text:ka.kind+' '+head+' '+ka.amount})) } finally { NEST-- } }
      if(ka&&(age<LIVE.soon||age<3600000&&own==='same')) return correct(S,t) }   // позже пяти минут — только если такой вид есть: «кофе» и через полчаса «зелёный 300 мл» — о разном
    /* «сам чай не пила, сахар так съела», «выпил стакан кефира, а йогурт запечатан» — названное раньше не съедено: запись убирается */
    var nr=/(?:^|\s)(?:а\s+)?(?:сам[аио]?\s+)?([а-я]{3,})\s+(?:не\s+(?:пил[аи]?|ел[аи]?|ели|пили|трогал[аи]?|открывал[аи]?)|запечатан\S*|не\s+открыт\S*)(?=\s|$)/.exec(t);
    if(nr){ var items=S.commits.filter(function(c){ return !c.undone }).slice(-2).reduce(function(a,c){ return a.concat(c.add) },[]).filter(function(a){ return day(a.date).items.indexOf(a.item)>=0 }), w2=norm(nr[1]);
      var hitA=items.filter(function(a){ var f=FOODS[a.item.fid]; return f&&norm(f.n).split(/[^a-zа-я0-9]+/).some(function(n){ return sim(w2,n)>=1.8 }) }).pop();
      if(hitA){ if(writeGuard()) return p('Чтобы менять записи, войди в аккаунт.');
        var e2=day(hitA.date); e2.items=e2.items.filter(function(y){ return y!==hitA.item }); touch();
        var c2={id:'c'+(++S.seq),add:[],del:[{date:hitA.date,item:hitA.item}],undone:false}; S.commits.push(c2);
        var restT=(t.slice(0,nr.index)+' '+t.slice(nr.index+nr[0].length)).replace(/(^|\s)(?:так|тоже|все|вс[её]|⊙|сам[аио]?)(?=\s|$)/g,' ').trim(), h3='';
        var ws3=tokensOf(restT).filter(function(w){ return !items.some(function(a){ var f=FOODS[a.item.fid]; return f&&norm(f.n).split(/[^a-zа-я0-9]+/).some(function(n){ return sim(norm(w),n)>=1.8 }) }) });
        if(ws3.length){ NEST++; try{ h3=handle0(chat,S,Object.assign({},m,{text:restT})) } finally { NEST-- } }
        return p('Убрал — не съедено:')+'<div class="mlRows">'+row({fid:hitA.item.fid,q:hitA.item.q,u:hitA.item.u,g:hitA.item.g,name:''},true,hitA.item.t||'')+'</div>'+chips([['undo:'+c2.id,'Вернуть']])+h3 }
    }
    return null;
  }
  function singleEditUndo(S,ad,before,line,count,h,en){
    var source=ad&&S.commits.find(function(c){return c.add.indexOf(ad)>=0});
    if(!source||source.add.filter(function(a){return day(a.date).items.indexOf(a.item)>=0}).length!==1) return h;
    if(h!=null&&ad&&S.commits.length===count&&JSON.stringify(ad.item)!==JSON.stringify(before)){
      var linked=ad.en&&ad.en.line===ad.line;
      var c={id:'c'+(++S.seq),add:[],del:[],undone:false,msg:window.HappyMealSpeechData.diary_corrections.answer_correct_undo,revert:function(){
        function restore(target,source){Object.keys(target).forEach(function(k){delete target[k]});Object.assign(target,source)}
        restore(ad.item,before);restore(ad.line,line);if(en&&ad.en){restore(ad.en,en);if(linked)ad.en.line=ad.line;}
      }};
      S.commits.push(c); h+=chips([['undo:'+c.id,'Отменить']]);
    }
    return h;
  }
  function correct(S,rest){
    var ad=lastAdd(S), whole=ad&&tapFold(S,ad), before=ad&&structuredClone(ad.item), line=ad&&structuredClone(ad.line), en=ad&&structuredClone(ad.en), count=S.commits.length, h;
    function shot(){ return ad?JSON.stringify([day(ad.date).items.map(function(x){ return [x.id,x.fid,x.q,x.u,x.g] })]):'' }
    var was=shot(), same;
    try{ h=correct0(S,rest); same=was===shot() }finally{ if(whole) whole() }
    h=singleEditUndo(S,ad,before,line,count,h,en);
    /* поправка ничего не изменила — так и сказать, а не «Поправил» */
    if(before&&/^<p>(?:Поправил|Заменил):<\/p>/.test(h||'')&&S.commits.length===count&&same){
      var none=/<p>(?:В базе нет|Не нашёл) «[^»]*»[^<]*<\/p>/.exec(h);   // «топлёное 200 мл» после «молоко 200 мл»: вес тот же, а о виде сказать надо
      return p('Так и записано: '+esc(foodName(ad.line))+', '+esc(amtShort(whole?ad.line:ad.item))+'.')+(none?none[0]:'') }
    /* «нет, антоновка» после банана: заменил на обычное яблоко — сказать, что сорта в базе нет */
    if(ad&&S.sorts&&/^<p>(?:Поправил|Заменил):/.test(h||'')){ sortTag([ad.line],S.sorts); h+=sortLine([ad]) }
    return h;
  }
  /* «2 яйца» по счётчику — две отметки по одному. Поправка относится ко всему сказанному: на её время отметки складываются в одну запись,
     потом снова становятся по одной на порцию. Раньше «2 яйца» и «нет, 3» оставляли в дневнике четыре */
  function tapFold(S,ad){
    var x=ad.item, k=x.tap, fid=x.fid, e=day(ad.date), cm=k&&(S.commits||[]).filter(function(c){ return c.add.indexOf(ad)>=0 })[0]; if(!cm||typeof tapRecheck!=='function') return null;
    var sib=cm.add.filter(function(a){ return a!==ad&&a.line===ad.line&&a.item.tap===k&&a.date===ad.date&&e.items.indexOf(a.item)>=0 });
    if(sib.length){ e.items=e.items.filter(function(y){ return !sib.some(function(a){ return a.item===y }) }); cm.add=cm.add.filter(function(a){ return sib.indexOf(a)<0 }); x.q=Math.round(x.q*(1+sib.length)*100)/100; x.g=Math.round(x.g*(1+sib.length)*10)/10; ad.hide=false }
    return function(){
      if(x.fid!==fid||day(ad.date).items.indexOf(x)<0||x.tap&&x.tap!==k) return;
      delete x.tap; tapRecheck(day(ad.date),x).forEach(function(y){ cm.add.push({date:ad.date,item:y,line:ad.line,en:ad.en,hide:true}) }); touch();
    };
  }
  /* человек сказал «курица», а в записи «Куриное филе грудки» */
  function sameWord(q,o){ q=norm(q); o=norm(o); return sim(q,o)>=1.8||!!adjStem(q)&&adjStem(q)===adjStem(o)||q.length>4&&onlyAdj(o)&&!onlyAdj(q)&&o.slice(0,4)===q.slice(0,4) }
  function calledIn(a,q){ return tokensOf(nrm(a.item.said||a.line.spoken||a.line.name||'').replace(/\d+(?:[.,]\d+)?/g,' ')).some(function(o){ return sameWord(q,o) }) }
  /* что из записанного назвал человек: «курица» — «Куриное филе грудки», «рыба» и «мясо» — по коду каталога */
  function named(live,w){
    var ws=tokensOf(w).filter(function(x){ return kindOf(x)==='F' }), q=ws[ws.length-1], hit=q?live.filter(function(a){ return headOk(a.item.fid,ws) }):[]; if(!q||hit.length) return hit;
    var kind=(LIVE.data().own.groups||[]).filter(function(x){ return actRx(x[0]).test(q) })[0];
    return live.filter(function(a){ var b=(FOODS[a.item.fid]||{}).b; return kind&&b?actRx(kind[1]).test(b):calledIn(a,q) });
  }
  /* «рис с рыбой 250 г» и «нет, только рыба», «макароны не ел, только сыр»: лишнее убирается, вес оставшегося прежний.
     Раньше рыба писалась обычной порцией, а сыр второй раз (28.12.2026) */
  function onlyThis(S,text){
    var w=LIVE&&LIVE.only(text), ad=w&&lastAdd(S), lc=ad&&S.commits.filter(function(c){ return !c.undone&&c.add.indexOf(ad)>=0 })[0]; if(!lc||(lc.turn||0)<(S.turn||0)-1) return null;
    var live=lc.add.filter(function(a){ return !a.hide&&day(a.date).items.indexOf(a.item)>=0 }), keep=[], off;
    if(!live.length||!w.what.every(function(x){ var hit=named(live,x); keep=keep.concat(hit); return hit.length })) return null;
    if(live.length===1) return !w.not&&!lc.add.some(function(a){ return a.hide })&&!/(?:^|\s)(?:с|со)\s/.test(nrm((FOODS[ad.item.fid]||{}).n+' '+(ad.item.said||'')))?p('Так и записано: '+esc(foodName(ad.line))+'.'):null;   // «борщ 300 г» и «только борщ» — не вторая тарелка
    off=(w.not?named(live,w.not):live).filter(function(a){ return keep.indexOf(a)<0 });
    return off.length?removeItems(S,off.map(function(a){ return a.item })):null;
  }
  /* «чай с лимоном» и «без лимона», «сметаны не было», «не надо сахар» — убирается названное, остальное остаётся (bot-live.js, without).
     Раньше «без лимона» убирало чай и оставляло лимон, «без сахара» после «чая с лимоном» теряло обе записи,
     а после «кофе с молоком и сахаром» отвечало «так и записано» */
  function without(S,text){
    var w=LIVE&&LIVE.without(text), ad=w&&lastAdd(S), lc=ad&&S.commits.filter(function(c){ return !c.undone&&c.add.indexOf(ad)>=0 })[0]; if(!lc||(lc.turn||0)<(S.turn||0)-1) return null;
    var ws=tokensOf(w.what).filter(function(x){ return kindOf(x)==='F' }); if(!ws.length||!w.plain&&!liveFood(w.what)) return null;
    var live=lc.add.filter(function(a){ return !a.hide&&day(a.date).items.indexOf(a.item)>=0 }), hit=live.filter(function(a){ return headOk(a.item.fid,ws) });
    if(!hit.length&&live.length>1) hit=named(live,ws[ws.length-1]);
    if(hit.length===1&&(live.length>1||!w.plain)) return removeItem(S,hit[0].item);
    if(hit.length) return null;
    var lk=LIVE.lacks('x без '+w.what), has=function(n){ return !!lk&&!!lk.rules.length&&!LIVE.fits(lk.rules,n) };   // «без мяса» после «Котлета из говядины»: слова «мясо» в названии нет, а мясо есть
    /* названо в самом блюде: «кофе с молоком и сахаром» → «кофе с молоком» */
    for(var i=live.length-1;i>=0;i--){
      var a=live[i], f=FOODS[a.item.fid], nw=nrm(f?f.n:'').split(/[^а-яa-z]+/).filter(Boolean), at=-1;
      nw.forEach(function(o,k){ if(k&&at<0&&sameWord(ws[ws.length-1],o)) at=k });
      if(at<0&&!has(f?f.n:'')) continue;
      if(at>=0&&(nw[at-1]==='без'||nw[at-2]==='без')) return p('Так и записано: '+esc(foodName(a.line))+'.');
      var src=nrm(String(a.item.said||a.line.spoken||a.line.name||'')).replace(/\d+(?:[.,]\d+)?\s*(?:г|гр|мл|шт)?(?=\s|$)/g,' ').replace(/\s+/g,' ').trim(), sw=src.split(' '), out=[], cut=false;
      sw.forEach(function(o){ if(!cut&&out.length&&sameWord(ws[ws.length-1],o)){ cut=true; if(/^(и|с|со)$/.test(out[out.length-1])) out.pop() } else out.push(o) });
      out=out.join(' ').replace(/\s(с|со)\sи\s/,' $1 ').replace(/^(\S+)\s+и\s+(?=\S+(?:ом|ем|ой|ей|ью|ами|ями)$)/,'$1 с ').replace(/\s+(?:и|с|со)$/,'');
      var tries=[out+' без '+w.what,out].concat(cut?[]:[src+' без '+w.what]), cur=curDate;
      for(var j=0;j<tries.length;j++){
        var u=understand(fixes(' '+tries[j]+' ')), n=u.lines.length===1?u.lines[0]:null, id=n&&(n.fid||n.alts[0]); if(!id||id===a.item.fid||!headOk(id,[words(a.item.fid)[0]])) continue;
        var iw=nrm(FOODS[id].n).split(/[^а-яa-z]+/).filter(Boolean), bad=iw.some(function(o,k){ return sameWord(ws[ws.length-1],o)&&iw[k-1]!=='без'&&iw[k-2]!=='без' }); if(bad||has(FOODS[id].n)) continue;
        a.line.alts=n.alts.length?n.alts:[id];
        var before=structuredClone(a.item), line=structuredClone(a.line), en=a.en&&structuredClone(a.en), count=S.commits.length;
        return singleEditUndo(S,a,before,line,count,swapTo(S,a,id),en);
      }
      if(at<0&&live.length>1&&has(nw[0])) return removeItem(S,a.item);   // «рис с курицей» и «без мяса»
      return p('Не нашёл «'+esc(tries[0].trim())+'». Запись оставил как была.');
    }
    return p('Понял, так и записано.');
  }
  /* «хлеб» и «не белый», «кофе» и «не сладкий»: чего в записанном нет. Нет и в названии — так и записано; есть («чай чёрный» и «не чёрный») — спросить, что поправить.
     Раньше искало «белый» и «сладкий» по всей базе и записывало зельц и моллюсков (24.12.2026) */
  function notSuch(S,text){
    /* «йогурт» и «не творог», «сыр» и «не сырой»: слова нет в записанном — так и записано */
    function notFood(S,t){ var x=/^(?:(?:нет|ой|но|а|и|да|ну|это) )*не ([а-я]{3,})$/.exec(nrm(t).replace(/[!.,;:…]+/g,' ').replace(/\s+/g,' ').trim()), z=x&&lastAdd(S); if(!z) return null;
      if(/^(?:сыр|сух)(?:ой|ая|ое|ые|ие)$/.test(x[1])) return {not:'(?:^|[^а-я])'+x[1].slice(0,3)+'(?:ой|ая|ое|ые|ие)(?![а-я])'};
      return tokensOf(x[1]).some(function(q){ return kindOf(q)==='F' })&&liveFood(x[1])&&!headOk(z.item.fid,tokensOf(x[1]))?{not:'(?!)'}:null }
    var w=LIVE&&(LIVE.notKind(text)||notFood(S,text)), ad=w&&lastAdd(S), lc=ad&&S.commits.filter(function(c){ return !c.undone&&c.add.indexOf(ad)>=0 })[0]; if(!lc||(lc.turn||0)<(S.turn||0)-1) return null;
    if(w.sweet||w.salty) return without(S,w.sweet?'без сахара':'без соли');
    var bad=lc.add.filter(function(a){ return !a.hide&&FOODS[a.item.fid]&&day(a.date).items.indexOf(a.item)>=0&&!LIVE.fits([{not:w.not}],FOODS[a.item.fid].n) });
    return p(bad.length?'Что поправить в «'+esc(foodName(bad[0].line))+'»? Скажи вес или продукт — или «отмени».':'Понял, так и записано.');
  }
  /* «готовая», «это сырой вес», «160 это сырой», «исправь на сухую» после записи: тот же продукт в другом состоянии, вес прежний (карта ситуаций 177).
     Что менять: названное («курица сырая»), иначе мясо, которое бот взял сам, иначе последнее, у чего такое состояние бывает. null — менять нечего */
  var RAWN=/(?:^|[^а-я])сыр(?:ой|ая|ое|ые)(?=[^а-я]|$)/, DRYN=/(?:^|[^а-я])сух(?:ой|ая|ое|ие)(?=[^а-я]|$)/;
  function stateOf(a,kind){
    var fid=a.item.fid, l=a.line, n=norm(FOODS[fid].n), raw=RAWN.test(n), dry=DRYN.test(n), bq, u, ids; if(isOwn(fid)) return null;
    if(kind==='ready'){
      if(raw||!dry&&!COOKEDN.test(n)&&cookedId(fid)) return cookedId(fid);
      if(!dry) return COOKEDN.test(n)?fid:null }
    else if(kind==='dry'?dry:raw||dry) return fid;
    else if(kind!=='dry'){ ids=(l.alts||[]).filter(function(x){ return FOODS[x]&&cookedId(x)===fid }); if(ids.length) return ids[0]; ids=meatOf(rawId(fid))&&rawId(fid); if(ids) return ids }
    bq=tokensOf(nrm(a.item.said||l.spoken||l.name||'').replace(/\d+(?:[.,]\d+)?/g,' ')).filter(function(w){ return kindOf(w)==='F'&&!METHW.test(norm(w))&&!Object.keys(statesOf([norm(w)])).length }).join(' '); if(!bq) return null;
    u=spoken(function(){ return understand(fixes(' '+bq+' '+(kind==='ready'?'варёная':kind==='dry'?'сухая':'сырая')+' ')) }); if(u.lines.length!==1) return null;
    ids=[u.lines[0].fid].concat(u.lines[0].alts||[]).filter(function(x){ var y=x&&FOODS[x]?norm(FOODS[x].n):''; return y&&(kind==='ready'?COOKEDN.test(y):kind==='raw'&&RAWN.test(y)||DRYN.test(y))&&headOk(x,tokensOf(bq)) });
    return ids[0]||null;
  }
  function stateFix(S,lc,st){
    var live=lc?lc.add.filter(function(a){ return !a.hide&&!a.item.tap&&FOODS[a.item.fid]&&day(a.date).items.indexOf(a.item)>=0 }):[], nw=st.name?tokensOf(fixes(' '+st.name+' ')).filter(function(w){ return kindOf(w)==='F' }):[], gen=/^мяс[оа]$/.test(st.name)?'мясо':/^рыб[ауы]$/.test(st.name)?'рыба':'';   // «мясо сырое» — обо всём мясе
    if(st.name&&!gen){ if(!nw.length) return null; live=live.filter(function(a){ return headOk(a.item.fid,nw)||nw.every(function(q){ return tokensOf(nrm(a.item.said||'')).some(function(w){ return sim(norm(q),norm(w))>=1.8 }) }) }) }
    if(!live.length) return null;
    if(st.n!=null&&!live.some(function(a){ return a.item.g===st.n||a.item.q===st.n })&&(st.name||live.length>1)) return null;   // «сырая говядина 150 г» после «говядина 160 г» — новая порция
    if(st.kind==='method'&&!st.fix&&st.name&&!st.all&&(st.n==null||st.n===live[live.length-1].item.g)&&!lacksState(live[live.length-1].item.fid,[st.how])) return {html:p('Так и записано: '+esc(foodName(live[live.length-1].line))+'.')};   // «варёное яйцо» после «два варёных яйца»
    if(st.kind==='method') return st.bare||!live.some(function(a){ return meatOf(a.item.fid)||COOKEDN.test(norm(FOODS[a.item.fid].n)) })?null:{text:'нет, '+st.how+(st.name?' '+st.name:'')+(st.n!=null?' '+st.n+(st.n<20?'':' г'):'')};
    var can=live.map(function(a){ return {a:a,fid:stateOf(a,st.kind)} }).filter(function(x){ return x.fid&&(!gen||(meatOf(x.a.item.fid)||meatOf(x.fid))===gen) }); if(!can.length) return null;
    var took=can.filter(function(x){ return x.a.line.took }), meat=can.filter(function(x){ return meatOf(x.a.item.fid)||meatOf(x.fid) }), dry=can.filter(function(x){ return DRYN.test(norm(FOODS[x.fid].n)) });
    var from=st.kind==='dry'?(dry.length?dry:can):st.all?(st.all==='both'&&meat.length>1?meat:can):took.length?took:st.kind==='raw'&&meat.length?meat:can, list=(st.many||(gen||st.neut&&!st.name)&&took.length>1)&&from.length>1&&st.kind!=='dry'?from:from.slice(-1);   // «Мясо взял готовым. Если сырое, скажи» — «сырое» обо всём мясе
    var out='', kept=[], changed=[];
    list.forEach(function(x){ if(x.fid===x.a.item.fid&&(st.n==null||st.n===x.a.item.g)){ x.a.line.took=''; x.a.line.said=true; x.a.item.how=1; delete x.a.item.note; kept.push(x); return } changed.push(x) });
    if(!changed.length){ touch(); return {html:p('Так и записано: '+esc(kept.map(function(x){ return foodName(x.a.line) }).join('; '))+'.')} }
    if(writeGuard()) return {html:p('Чтобы менять записи, войди в аккаунт.')};
    var was=changed.map(function(x){ return {a:x.a,item:structuredClone(x.a.item),line:structuredClone(x.a.line)} });
    changed.forEach(function(x){ var a=x.a, l=a.line, old=a.item.fid; l.alts=[x.fid,old].concat((l.alts||[]).filter(function(y){ return y!==x.fid&&y!==old }));
      if(st.n!=null){ a.item.q=st.n; if(st.n>=20) a.item.u='г'; delete a.item.approx; l.approx=false; l.usual=false; l.explicit=true } swapTo(S,a,x.fid); l.said=true; learn(l); out+=row(l,true) });
    var c={id:'c'+(++S.seq),add:[],del:[],undone:false,msg:window.HappyMealSpeechData.diary_corrections.answer_correct_undo,revert:function(){ was.forEach(function(w){ [[w.a.item,w.item],[w.a.line,w.line]].forEach(function(z){ Object.keys(z[0]).forEach(function(k){ delete z[0][k] }); Object.assign(z[0],z[1]) }) }) }};
    S.commits.push(c);
    return {html:p('Заменил:')+'<div class="mlRows">'+out+'</div>'+chips([['undo:'+c.id,'Отменить']])};
  }
  /* количество без названия продукта: «нет, три», «нет, два куска», «полтора стакана». Раньше «хлеб» → «нет, три куска» ставило 3 г, «кофе» → «нет, два» — 2 г.
     Голое небольшое число — в мере самой записи; «кусок» у хлеба и сыра — ломтик; меры без веса и «гречка 200 г» → «нет, два» не угадываются: {ask} — переспросить */
  /* та же мера, другое число: вес штуки остаётся прежним («четыре мандарина по 60 г», «нет, три» — 180 г, а не три обычных) */
  function keepG(x,q,u){ return x.u===u&&u!=='г'&&u!=='мл'&&x.q>0&&x.g>0?Math.round(x.g/x.q*q*10)/10:gramsFor(x.fid,q,u) }
  function amountFor(fid,orphan,cur){
    var f=FOODS[fid], w=parseText((tokensOf(norm(f?f.n:''))[0]||'продукт')+' '+orphan).lines[0]; if(!w||!w.explicit) return null;
    var bare=String(orphan).trim().split(/\s+/).every(function(x){ return numOf(norm(x.replace(/(\d)[.,](\d)/g,'$1#$2')))!==null }), own=cur&&cur.u&&cur.u!=='г'&&cur.u!=='мл'?cur.u:null, per=own&&gramsFor(fid,1,own);
    if(bare&&own&&(w.q<10||w.q<30&&per<=30&&own!=='ч. л.'&&own!=='ст. л.')) return {q:w.q,u:own};
    if(bare&&!own&&cur&&cur.g>=30&&w.q<10) return {ask:1};
    if(SP&&f&&w.u&&w.u!=='г'&&w.u!=='мл'&&!SP.weight(f,w.u)){
      if(w.u==='кусок'&&((f.por||{})['ломтик']||SP.group(f,'ломтик'))) return {q:w.q,u:'ломтик'};
      if(w.u==='порция'&&SP.usual(f,false)) return {q:w.q,u:SP.usual(f,false)};
      return {ask:1} }
    return {q:w.q,u:w.u};
  }
  function correct0(S,rest){
    var ad=lastAdd(S); if(!ad) return p('Поправлять пока нечего: в этом диалоге я ещё ничего не записал.');
    var back=window.HappyMealSpeechData.diary_corrections.answer_correct_undo, mv=moveUndo(S,function(){ return moveLast(S,rest) },back); if(mv) return mv;
    if(hasMeal(rest)||takeTimes(nrm(rest),new Date()).hits.length){ var mv2=moveUndo(S,function(){ return moveCmd(CH.meal,S,rest) },back); if(mv2!=null) return mv2 }
    /* Meal 34.40 · «нет, яблоко было на самом деле киви 92 г» — называется прошлое, потом верное (аудит Codex A1, 29.11.2026) */
    var wasM=/^\s*(?:в\s+|во\s+)?([а-яё]{3,})\s+(?:был[аио]?|были)\s+(?:(?:на\s+самом\s+деле|вообще-то|вообще|точнее|всё-таки|все-таки)\s+)?(.+)$/.exec(nrm(rest));
    if(wasM&&headOk(ad.item.fid,[norm(wasM[1])])&&tokensOf(wasM[2]).length&&!headOk(ad.item.fid,tokensOf(wasM[2]))) rest=wasM[2];
    var l=ad.line, x=ad.item, r=nrm(rest).replace(/(^|\s)(неправильно|не так|не то|ошибся|ошиблась|исправь|поправь|точнее|на|было|была|это|там|а)(?=\s|$)/g,' ').replace(/(?<!\d)[,.!]+|[,.!]+(?!\d)/g,' ').replace(/\s+/g,' ').trim();   // запятая в «нет, 1,5 стакана» — часть числа: раньше выходило 5 стаканов
    if(!r) return p('Что поправить в «'+esc(foodName(l))+'»? Скажи вес или продукт — или «отмени».');
    if(ORD[r]!=null){ var f0=l.alts[ORD[r]]; return (f0&&swapTo(S,ad,f0))||p('Такого варианта не было.') }
    if(/^(больше|меньше|побольше|поменьше)$/.test(r)) return p('Сколько? Скажи, например: «нет, 250 г».');
    /* «два стейка по 200 г» — «нет, по 250»: вес каждой штуки, а не всего (24.12.2026) */
    var per=/^(?:кажд[а-я]+ |штука |они )*по (\d+(?:[.,]\d+)?)(?: ?(?:г|гр|грам[а-я]*))?(?: кажд[а-я]+| штука| штуку)?$/.exec(r), pw=per&&+per[1].replace(',','.');
    if(pw>=5&&x.q>0&&x.u!=='г'&&x.u!=='мл'){ if(writeGuard()) return p('Чтобы менять записи, войди в аккаунт.');
      l.each=pw; x.g=Math.round(x.q*pw*10)/10; delete x.approx; l.q=x.q; l.u=x.u; l.g=x.g; l.explicit=true; l.approx=false; l.usual=false; touch(); learn(l);
      return p('Поправил:')+'<div class="mlRows">'+row(l,true)+'</div>' }
    /* «нет, обезжиренный 180 г» — сперва вид, потом вес. Такого вида в базе нет — вес всё равно правится, а про вид сказано */
    var hw=headWord(l,x), ka=kindAmount(r,typeof D!=='undefined'&&D&&ownWord(hw,D.msgs)||hw+' '+nrm(x.said||''),x.fid);
    if(ka){ var was=x.fid, kh=correct0(S,ka.kind), kw=kh==null?null:amountFor(x.fid,ka.amount,x);
      if(kh!=null&&(!kw||kw.ask||writeGuard())) return kh;
      if(kw){ x.g=keepG(x,kw.q,kw.u); x.q=kw.q; x.u=kw.u; delete x.approx; l.q=x.q; l.u=x.u; l.g=x.g; l.explicit=true; l.approx=false; l.usual=false; twoDone(l,x); touch(); learn(l);
        var none=/^<p>((?:В базе нет|Не нашёл) «[^»]*»)/.exec(kh);
        return p(x.fid===was?'Поправил:':'Заменил:')+'<div class="mlRows">'+row(l,true)+'</div>'+(none?p(none[1]+(/^В/.test(none[1])?', добавил в список недостающего.':', вид оставил прежний.')):'') } }
    /* «нет, жареные без кожи» — уточнение того же продукта */
    var rw=r.split(' ').filter(Boolean);
    if(rw.length&&!/\d/.test(r)&&rw.every(function(w){ return DESCR.test(w)||PREP.test(w) })){
      if(rw.every(plainWord)&&!Object.keys(statesOf(words(x.fid))).some(function(k){ return k!=='raw' })) return p('Так и записано: '+esc(foodName(l))+'.');
      var bq=String(l.spoken||l.name||'').trim(), how0=/^(?:об|за|под|при)?(?:варен|отварн|жарен|тушен|запечен|печен|копчен)/;
      if(rw.some(function(w){ return how0.test(norm(w)) })) bq=bq.split(' ').filter(function(w){ return !how0.test(norm(w)) }).join(' ')||bq;   // «картошка жареная» и «нет, варёная» — варёная, а не «жареная из отварной»
      var rr=understand(fixes(' '+bq+' '+r+' ')).lines[0], ff=rr&&[rr.fid].concat(rr.alts||[]).filter(function(a){ return a&&!lacksState(a,rw) })[0];
      if(ff&&ff===x.fid) return p('Так и записано: '+esc(foodName(l))+'.');
      if(ff){ l.alts=rr.alts.length?rr.alts:[ff]; return swapTo(S,ad,ff) }
      return p('Не нашёл «'+esc(bq+' '+r)+'». Запись оставил как была.');
    }
    /* «хлеб» → «нет, белый» — белый хлеб, а не зельц белый; «рыба» → «нет, красная» — не смородина */
    var hw=rw.length<=3&&rw.every(function(w){ return DESCR.test(w)||onlyAdj(w) })?headWord(l,x):''; if(hw) r=r+' '+hw;
    var u=understand(fixes(' '+r+' '));
    if(!u.lines.length&&u.orphan){
      var w=amountFor(x.fid,u.orphan,x); if(!w) return null;
      if(w.ask) return p('Сколько? Скажи, например: «нет, 250 г».');
      if(writeGuard()) return p('Чтобы менять записи, войди в аккаунт.');
      x.g=keepG(x,w.q,w.u); x.q=w.q; x.u=w.u; l.q=x.q; l.u=x.u; l.g=x.g; twoDone(l,x); touch(); learn(l);
      return p('Поправил:')+'<div class="mlRows">'+row(l,true)+'</div>';
    }
    if(u.lines.length===1){
      var n=u.lines[0], fid=n.fid||n.alts[0];
      /* Meal 34.40 · «нет, в яблоке 204 грамма» — тот же продукт, только вес: вид не меняется (аудит Codex A1, 29.11.2026) */
      var rt0=tokensOf(r.replace(/^(?:в|во)\s+/,'').replace(/\d+(?:[.,]\d+)?/g,' ')).filter(function(w){ return kindOf(w)==='F' });
      function saidAs(it){ var sw=tokensOf(nrm(it.said||'').replace(/\d+(?:[.,]\d+)?/g,' ')).filter(function(w){ return kindOf(w)==='F' }); return !!rt0.length&&sw.length<=rt0.length&&rt0.every(function(q){ return sw.some(function(w){ return sim(q,w)>=1.8 }) }) }
      if(n.explicit&&rt0.length&&(headOk(x.fid,rt0)&&rt0.every(function(q){ return words(x.fid).some(function(w){ return sim(q,w)>=1.8 }) })||saidAs(x))){ if(writeGuard()) return p('Чтобы менять записи, войди в аккаунт.');
        x.g=keepG(x,n.q,n.u); x.q=n.q; x.u=n.u; delete x.approx; l.q=x.q; l.u=x.u; l.g=x.g; l.approx=false; l.usual=false; touch();
        return p('Поправил:')+'<div class="mlRows">'+row(l,true)+'</div>' }
      /* «нет, гречки 150» после «гречка и масло» — поправка той записи, о которой сказано, а не последней */
      var cL=S.commits.filter(function(c){ return !c.undone&&c.add.indexOf(ad)>=0 })[0], rt=tokensOf(r);
      var named=cL&&fid&&cL.add.filter(function(a){ return a!==ad&&day(a.date).items.indexOf(a.item)>=0&&(a.item.fid===fid||rt.length&&headOk(a.item.fid,rt)||n.explicit&&saidAs(a.item)) })[0];
      /* Meal 34.52 · «нет, рис» после «200 г гречки и два яйца» — не сказано, что менять: рис добавляется, кнопки «Вместо: …» (Астамур, 02.12.2026) */
      var live=cL?cL.add.filter(function(a){ return !a.hide&&day(a.date).items.indexOf(a.item)>=0 }):[];
      if(!named&&fid&&live.length>1&&!(x.fid===fid||rt.length&&headOk(x.fid,rt))) return addInstead(S,live,rest);
      if(named&&!(x.fid===fid||rt.length&&headOk(x.fid,rt))){
        ad=named; l=ad.line; x=ad.item;
        if(n.explicit){ if(writeGuard()) return p('Чтобы менять записи, войди в аккаунт.');
          var part=tapFold(S,ad);
          x.g=keepG(x,n.q,n.u); x.q=n.q; x.u=n.u; delete x.approx; l.q=x.q; l.u=x.u; l.g=x.g; l.approx=false; l.usual=false; if(part) part(); touch(); learn(l);
          return p('Поправил:')+'<div class="mlRows">'+row(l,true)+'</div>' }
      }
      /* «нет, красный перец» после «Перец сладкий красный» — так и записано */
      if(hw&&!n.explicit&&rw.every(plainWord)) return p('Так и записано: '+esc(foodName(l))+'.');
      var rf=r.split(' ').filter(function(q){ return q&&!/\d/.test(q)&&!PREP.test(q) }).map(norm), kinds=rf.length>1?kindWords(rf):[];
      if(kinds.length&&!/\d/.test(r)&&rf.every(function(q){ return words(x.fid).some(function(wd){ return sim(q,wd)>=1.8||adjStem(q)&&adjStem(q)===adjStem(wd) }) })) return p('Так и записано: '+esc(foodName(l))+'.');
      /* «нет, девять процентов», «нет, варёная» — слово из предложенных вариантов */
      var byAlt=l.alts.filter(function(a){ return a!==x.fid&&tokensOf(r).every(function(q){ return words(a).some(function(wd){ return sim(q,wd)>=1.8||adjStem(q)&&adjStem(q)===adjStem(wd) }) }) })[0];
      /* «нет, бурый рис», «нет, молоко 1,5%»: названное нашлось само — берём его, а не вариант прошлой записи с похожим словом */
      var pct=/(\d+(?:,\d+)?)\s*(?:%|процент)/.exec(r.replace(/(\d)\.(\d)/g,'$1,$2')), pctOf=function(id){ var z=/(\d+(?:,\d+)?)\s*%/.exec(String(FOODS[id].n).replace(/(\d)\.(\d)/g,'$1,$2')); return !pct||!!z&&z[1]===pct[1] };
      var exact=n.fid&&n.fid!==x.fid&&FOODS[n.fid]&&pctOf(n.fid)&&tokensOf(r).filter(function(q){ return kindOf(q)==='F' }).every(function(q){ return words(n.fid).some(function(wd){ return sim(q,wd)>=1.8||adjStem(q)&&adjStem(q)===adjStem(wd) }) });
      if(byAlt&&!exact&&pctOf(byAlt)) fid=byAlt;
      else if(rf.length>1&&fid&&!n.fid&&(!sameKind(fid,rf)&&!(/птиц/i.test(FOODS[fid].n)&&rf.some(function(w){ return /^курин/.test(w) }))||lacksState(fid,rf))) fid=null;   // «нет, морская капуста»: в базе её нет, соседнюю не подставляем; «куриная котлета» — «Котлета из птицы»
      if(!fid){ missLog('нет в базе',r,rest); return p('В базе нет «'+esc(r)+'». Запись оставил как была, а это добавил в список недостающего.') }
      /* «нет, свинина» — такая же готовая, как «свинина 160 г» */
      var tk=n; if(SP&&!n.fid&&n.ask==='pick'&&!n.noAuto&&fid&&fid===n.alts[0]){ tk=Object.assign({},n,{fid:fid,st:'ok',alts:n.alts.slice()}); methodFix(tk,String(n.name||'').split(' ').filter(Boolean)); fid=tk.fid }
      if(!n.explicit&&fid===x.fid) return p('Так и записано: '+esc(foodName(l))+'.');
      if(n.explicit){ x.q=n.q; x.u=n.u }
      l.alts=tk.alts.length?tk.alts:l.alts;
      var done=swapTo(S,ad,fid);
      if(done&&tk.took&&tk.fid===fid&&x.fid===fid){ l.took=tk.took; l.kind=tk.kind; x.note=tk.took==='готов'?'взял готовое':''; if(!x.note) delete x.note; delete x.how; done+=tookLine([{line:l,item:x}]) }
      return done;
    }
    return null;
  }

  /* Meal 34.52 · «нет, рис» после нескольких продуктов — рис отдельной записью, а под ней кнопки «Вместо: гречка 200 г», «Вместо: яйцо 2 шт» */
  function addInstead(S,live,txt){
    var n0=S.commits.length, h; NEST++; try{ h=handle(CH.meal,S,{kind:'text',text:txt,eaten:true}) } finally { NEST-- }
    var c=S.commits.length>n0?S.commits[S.commits.length-1]:null, a=c&&!c.undone&&c.add.length===1?c.add[0]:null;
    if(!a) return h;
    var t0=live[0].item; if(a.date===live[0].date){ ['sec','t','tm'].forEach(function(k){ if(t0[k]!=null) a.item[k]=t0[k]; else delete a.item[k] }); touch() }
    S.instead={commit:c.id,fid:a.item.fid,targets:live};
    return h+p(window.HappyMealSpeechData.diary_corrections.instead_hint)+chips(live.map(function(t,i){ var nm=String(foodName(t.line)).split(/,\s|\(|—/)[0].trim().toLowerCase(), k=(S.commits.filter(function(cc){ return cc.add.indexOf(t)>=0 })[0]||{add:[]}).add.filter(function(b){ return b.line===t.line&&day(b.date).items.indexOf(b.item)>=0 }).length;
      var q=t.item.u==='г'||t.item.u==='мл'?fmt(t.item.g)+' г':fmt(t.item.q*k)+' '+t.item.u; return ['instead:'+i,'Вместо: '+nm+' '+q] }));
  }
  /* кнопка «Вместо: гречка» или «рис вместо гречки» после addInstead: добавленная порция убирается, рис встаёт на место гречки с её весом */
  function insteadDo(S,target,qty){
    var st=S.instead; S.instead=null;
    if(st&&st.fid===qty.fid){ var c=S.commits.filter(function(x){ return x.id===st.commit })[0]; if(c&&!c.undone) undo(S,c) }
    if(!target||day(target.date).items.indexOf(target.item)<0) return p('Этой записи уже нет. Ничего не менял.');
    var x=target.item; if(!qty.explicit&&x.u!=='г'&&x.u!=='мл'){ x.q=x.g; x.u='г' } else if(qty.explicit){ x.q=qty.q; x.u=qty.u }
    return swapTo(S,target,qty.fid);
  }
  function insteadText(S,to,what){
    var u=understand(fixes(' '+to+' ')), n=u.lines.length===1?u.lines[0]:null, nf=n&&(n.fid||n.alts[0]); if(!nf) return null;
    var st=S.instead, tg=st&&st.targets.filter(function(t){ return day(t.date).items.indexOf(t.item)>=0&&headOk(t.item.fid,tokensOf(what)) })[0];
    if(tg) return insteadDo(S,tg,{fid:nf,explicit:n.explicit,q:n.q,u:n.u});
    return replaceCmd(S,what,to);
  }
  /* поправка части блюда «А с Б» запоминается: в следующий раз блюдо запишется уже с ней */
  function learn(l){
    var cp=l&&l.comp; if(!cp||!cp.key||!cp.lines) return;
    var ps=cp.lines.filter(function(x){ return x.fid&&x.g>0 }).map(function(x){ return {fid:x.fid,q:x.q,u:x.u,g:x.g} });
    if(ps.length) memSet(cp.key,ps,cp.n);
  }
  /* нажатие кнопки в ответе */
  function choiceStep(chat,S){
    return {pend:structuredClone(S.pend),id:S.ask.id,kind:S.ask.kind,messages:chat.msgs.length};
  }
  function rememberChoice(S,before,step){
    if(step&&S.commits.length===before+1) S.commits[before].choiceStep=step;
  }
  function cancelPhrase(chat,S,id){
    var phrase=S.phrases[id];
    if(!phrase||phrase.cancelled||writeGuard())return;
    phrase.cancelled=true;
    var removed=new Set(), dates=new Set();
    S.commits.forEach(function(c){
      var owned=c.add.filter(a=>a.en.phraseId===id);
      if(!owned.length)return;
      owned.forEach(a=>{removed.add(a.item.id);dates.add(a.date)});
      if(owned.length===c.add.length)c.undone=true;
      else c.add=c.add.filter(a=>a.en.phraseId!==id);
    });
    dates.forEach(date=>{var d=day(date);d.items=d.items.filter(item=>!removed.has(item.id))});
    S.commits.forEach(function(c){
      if(c.del)c.del=c.del.filter(a=>!removed.has(a.item.id));
      if(c.choiceStep)c.choiceStep.pend=c.choiceStep.pend.filter(q=>q.phraseId!==id);
    });
    S.pend=S.pend.filter(q=>q.phraseId!==id);
    var resume=S.ask&&S.ask.q.phraseId===id;
    if(resume)S.ask=null;
    if(S.last&&S.last.phraseId===id)S.last=null;
    if(removed.has(S.editItem))S.editItem=null;
    var source=chat.msgs.findIndex(m=>m.id===id);
    // The immediately preceding editing step is the original unsent phrase.
    // An older action must leave a newer conversation and any unsent text intact.
    if(source>=0&&source===chat.msgs.length-2&&!TA.value){
      chat.msgs.splice(source);
      TA.value=phrase.text;syncInput(true);
    }
    syncLines(chat);
    if(resume&&S.pend.length){
      var next=askHTML(S);
      if(next)chat.msgs.push({id:'b'+(++chat.seq),who:'bot',kind:'reply',html:next});
    }
    touch();renderChat();
    toast('Фраза отменена');
  }
  function tap(action,label){
    var chat=CH.meal; if(D!==chat) return;
    var S=state(chat), a=action.split(':'), h=null;
    if(S.clearWords&&!(a[0]==='words'&&a[1]==='clear'&&a[2]===S.clearWords.token)) delete S.clearWords;
    if(a[0]==='cancelPhrase'){cancelPhrase(chat,S,a[1]);return}
    if(a[0]==='go'){ helpOpen(a[1]); return }
    if(a[0]==='libretry'){ MealReplacement.retry(); botSay(p('Загружаю базы ещё раз…'),200);   // «Повторить» под «Базы не загрузились» (17.12.2026)
      var tries=0, again=setInterval(function(){ tries++; if(MealReplacement.loading()&&tries<90) return; clearInterval(again); if(D!==chat) return; var h2=S.pend.length?askHTML(S):''; if(h2) botSay(h2,200); else renderChat() },1000); return }
    if(a[0]==='minus'){ var mx=actItems(a[1])[+a[2]]; chat.msgs.push({id:'m'+(++chat.seq),who:'me',kind:'text',text:label,tapped:1}); botSay(mx?minusApply(S,a[1],mx,Number(a[3])):p('Запись уже изменилась. Скажи ещё раз, из чего вычесть.'),260); return }   // «Из чего вычесть?» (17.12.2026)
    if(a[0]==='shop'){ try{ if(typeof go==='function') go('recipes'); setTimeout(function(){ try{ HappyCollections.openCatalog(a[1]) }catch(e){} },150) }catch(e){} return }   // каталог в магазине — только открыть (17.12.2026)
    if(a[0]==='cmpshare'){ cmpShare(a[1]); return }
    if(a[0]==='cmpfull'){ cmpFull(a[1]); return }   // «Открыть таблицу» — полный состав на отдельном листе (05.12.2026)
    if(a[0]==='jrreport'){ rvReport(a[1],a[2]); return }   // «Отчёт за период» под обзором — отчёт журнала на эти даты   // таблица сравнения — «Поделиться» (CSV)
    if(a[0]==='act'&&a[1]==='day'){ actTap(S,a); return }
    if(a[0]==='help'){ var he=helpEntry(a[1]); if(!he) return; chat.msgs.push({id:'m'+(++chat.seq),who:'me',kind:'text',text:label,tapped:1}); botSay(helpReply(he),260); return }
    var latest=S.commits[S.commits.length-1];
    if(a[0]==='undo'&&latest&&latest.id===a[1]&&latest.choiceStep&&
       chat.msgs.length===latest.choiceStep.messages+2){
      var previous=latest.choiceStep;
      if(!undo(S,latest)) return;
      S.pend=previous.pend;
      S.ask={id:previous.id,kind:previous.kind,q:S.pend[0]};
      chat.msgs.splice(previous.messages);
      syncLines(chat); renderChat();
      return;
    }
    var inlineAction=a[0]!=='ownnew'&&S.ask&&S.ask.id===a[1]&&inlinePhrase(S,S.ask.q);
    var step=!inlineAction&&S.ask&&S.ask.id===a[1]&&['pick','num','unit','cnt'].includes(a[0])?choiceStep(chat,S):null;
    var before=S.commits.length;
    if(SP) SP.on(true);
    try{ h=tapInner(chat,S,a); rememberChoice(S,before,step) } finally { if(SP) SP.on(false) }
    if(h==null) return;
    syncLines(chat);
    if(typeof MealInbox!=='undefined') MealInbox.settle();
    if(inlineAction){resumeList(chat,h);return}
    chat.msgs.push({id:'m'+(++chat.seq),who:'me',kind:'text',text:label,tapped:1});
    botSay(h,260);
  }
  function tapInner(chat,S,a){
    var h=null;
    if(a[0]==='act') return actTap(S,a);
    if(a[0]==='healthweek') return replyPart(chat,{kind:'text',text:window.HappyMealSpeechData.health_replies.week_button});
    if(a[0]==='healthfood'){
      var food=(S.healthFood||[])[+a[1]]; if(!food) return null;
      S.healthFood[+a[1]]=null;
      return withSwap(chat,S,{kind:'text',text:food,eaten:true});
    }
    if(a[0]==='nighttime'){
      var nc=S.commits.find(function(c){return c.id===a[1]}), nt=a.slice(2).join(':'), C=calendarData();
      if(!nc||nc.undone||C.night_times.indexOf(nt)<0||writeGuard())return null;
      return nightTime(S,nc,nt);
    }
    if(a[0]==='sugar') return removeCoffeeSugar(S,{text:'нет, не надо сахар'},a.slice(1).join(':'));
    if(a[0]==='instead'){ var st=S.instead, tg=st&&st.targets[+a[1]]; if(!tg) return p('Эту запись уже не поменять. Скажи, например: «рис вместо гречки».'); return insteadDo(S,tg,{fid:st.fid,explicit:false}) }
    if(a[0]==='rmi'){ var rx=(S.rmList||[])[+a[1]]; if(!rx||!dayOf(rx)) return p('Этой записи уже нет.'); S.rmList=null; return removeItem(S,rx) }
    if(a[0]==='undo'){ var c=S.commits.filter(function(x){ return x.id===a[1] })[0]; if(!c||c.undone) return;
      h=undo(S,c)?p(c.msg||(c.del?'Вернул запись.':'Отменил. Этих записей в дневнике больше нет.')):null }
    else if(a[0]==='swap'){ var c2=S.commits.filter(function(x){ return x.id===a[1] })[0], ad=c2&&!c2.undone&&c2.add[+a[2]]; if(!ad) return;
      h=swapTo(S,ad,ad.line.alts[+a[3]]) }
    else if(a[0]==='both'){ var c4=S.commits.filter(function(x){ return x.id===a[1] })[0], ad4=c4&&!c4.undone&&c4.add[+a[2]], two=ad4&&ad4.line.two;   // «200 или 250?» — нажатое число вместо середины
      if(!two||day(ad4.date).items.indexOf(ad4.item)<0||writeGuard()) return;
      var l4=ad4.line; l4.q=ad4.item.q=two[+a[3]]; l4.g=ad4.item.g=gramsFor(l4.fid,l4.q,l4.u); twoDone(l4,ad4.item);
      touch(); h=p('Поправил:')+'<div class="mlRows">'+row(l4,true)+'</div>'+twoAsk(twoRows(c4)) }
    else if(a[0]==='less'||a[0]==='more'){ var c3=S.commits.filter(function(x){ return x.id===a[1] })[0]; if(!c3||c3.undone||writeGuard()) return;
      var kf=a[0]==='less'?0.5:1.5; c3.add.forEach(function(ad){ var l=ad.line; if(!l.usual) return; l.q=Math.round(l.q*kf*100)/100; l.g=gramsFor(l.fid,l.q,l.u); ad.item.q=l.q; ad.item.g=l.g });
      touch(); h=commitHTML(c3) }
    else if(a[0]==='offer'){ if(!S.offer) return;
      if(a[1]==='2'&&S.offer.alt){ var of2=S.offer; S.offer=null; h=handle(chat,S,{kind:'text',text:of2.alt,eaten:of2.eaten||undefined,inbox:of2.inbox||undefined,at:of2.at||undefined}); if(S.offer) h=handle(chat,S,{kind:'text',text:'да'}) }
      else h=handle(chat,S,{kind:'text',text:'да'}) }
    else if(a[0]==='rcpshow'){ var rk=String(a[1]||'').split('.'), rl=S.adv&&S.adv.seq===+rk[0]?S.adv.list:null, rx=rl&&rl[+rk[1]]; if(!rx) return;
      h=rcpShow(S,[rx].concat(rl.filter(function(y){ return y!==rx }))) }   // «Есть ещё: плов с говядиной» — показать этот рецепт
    else if(/^adv/.test(a[0])){ h=advTap(S,a); if(h==='') return }
    else if(a[0]==='cmpre'){ var ct=CMP_T[a[1]]; if(!ct||!ct.parts) return; h=cmpProducts(ct.parts,ct.key,ct.less); if(!h) return }   // «Сравнить с 9%» — ближайшая жирность из базы
    else if(a[0]==='cmpt'){ h=compareAsk('сравни '+decodeURIComponent(a.slice(1).join(':'))); if(!h) return }   // «Сравнить состав» под «кефир или йогурт»
    else if(a[0]==='nwhere'){ var ne=nutrList().filter(function(e){ return e.id===a[1] })[0]; if(!ne) return; h=whereReply([ne]); if(!h) return }   // кнопка «какой витамин»
    else if(a[0]==='sheet'){ openSheet(chat); return }
    else if(a[0]==='st'&&S.minorSelf&&(a[1]==='goals'||a[1]==='fast')) return p(esc(window.HappyMealSpeechData.health_replies.answer_child));
    else if(a[0]==='st'){ h=typeof MealBotSteps!=='undefined'?MealBotSteps.tap(chat,S,a):null }
    else if(a[0]==='more'){ var mt=(window.MealBotMore||[]).filter(function(x){ return x.id===a[1] })[0]; h=mt&&mt.tap?mt.tap(chat,S,a,MORE_API):null }   // кнопки модулей bot-more-*.js: data-bot="more:<id>:…"
    else if(a[0]==='mine'){ h=typeof MealBotMine!=='undefined'?MealBotMine.tap(chat,S,a):null }
    else if(a[0]==='words'){ h=typeof MealBotWords!=='undefined'?MealBotWords.tap(chat,S,a):null }
    else if(a[0]==='why'){ h=typeof MealBotWhy!=='undefined'?MealBotWhy.tap(chat,S,a):null }
    else if(a[0]==='ownnew'||a[0]==='ownname'){ if(typeof MealBotSteps==='undefined') return;
      var oq=a[0]==='ownnew'&&S.ask&&S.ask.id===a[1]?S.ask.q:null, onm=oq?(oq.heard||oq.line.spoken||oq.line.name||''):decodeURIComponent(a.slice(1).join(':'));
      if(a[0]==='ownnew'&&!oq) return;
      h=MealBotSteps.start(chat,'own',oq?{suggest:onm,askId:a[1]}:{suggest:onm}) }
    else if(a[0]==='recipechat'){ if(typeof openChat==='function') openChat('text','recipe'); return }
    else if(a[0]==='misscopy'){ var mt=missText(); try{ navigator.clipboard.writeText(mt).then(function(){ toast('Список скопирован') },function(){ toast('Не скопировалось — выдели текст вручную') }) }catch(e){ toast('Не скопировалось — выдели текст вручную') } return }
    else if(a[0]==='missclear'){ try{ missClear() }catch(e){} h=p('Список очистил.') }
    else h=tapDo(S,a[0],a[1],a[2]);
    return h;
  }
  /* неясное — в шторку «Подобрано»: там поиск по всей библиотеке; время и раздел строк сохраняются */
  function replaceMissing(chat,id,fid){
    var S=state(chat), a=S.ask;
    if(chat!==D||!a||a.id!==id||S.pend[0]!==a.q) return;
    if(a.kind!=='name'&&!canClarify(a.q.line)) return;
    if(String(fid).indexOf('bls:')===0) blsUse(fid);
    var food=FOODS[fid];
    if(!food||!MealSources.available(DB,food)||writeGuard()) return;
    var step=inlinePhrase(S,a.q)?null:choiceStep(chat,S), before=S.commits.length;
    var q=a.q, l=q.line, measure=l.namedMeasure;
    q.replacementChoice=true;
    var quantity=measure?measure.q:l.q, unit=measure&&measure.u||l.u;
    if(measure&&!measure.u&&quantity<=10&&Number.isInteger(quantity)) unit='шт';
    var liquid=isDrink(fid)||((food.por||{}).мл>0)||/^N/.test(food.b||'')||
      /напиток|молоко|кефир|квас|компот|лимонад|сок|нектар|сироп|вода|чай|кофе|бульон|пиво|вино|смузи/i.test(food.n.split(/[,;(]/)[0]);
    var volume=['л','мл','стакан','чашка','кружка','бокал','шот'].includes(unit);
    var compatible=unit==='г'||unit==='кг'||(volume&&liquid)||unitList(food).includes(unit)||
      (SP&&SP.group(food,unit)>0)||((unit==='шт')&&pieceUnit(fid));
    if(unit==='шт'&&!(food.por||{})['шт']&&pieceUnit(fid)) unit=pieceUnit(fid);
    l.alts=[fid]; l.picked=false; l.count=null; l.countU=null;
    setFood(l,fid);
    var html;
    q.sec=q.sec||chat.section; q.secSet=true; l.sec=q.sec;
    if((measure||l.explicit)&&compatible){
      l.q=quantity; l.u=unit; l.explicit=true; l.g=gramsFor(fid,quantity,unit);
      html=finish(S,resolved(S));
    } else {
      l.explicit=false; l.namedMeasure=null; l.ask='qty';
      html=askHTML(S);
    }
    syncLines(chat);
    if(inlinePhrase(S,q)){resumeList(chat,html);return}
    rememberChoice(S,before,step);
    chat.msgs.push({id:'m'+(++chat.seq),who:'me',kind:'text',text:food.n,tapped:1});
    botSay(html,260);
  }
  function openSheet(chat){
    var S=state(chat); if(!S.pend.length) return;
    var f=S.pend[0];
    M={mode:'diary',said:'',lines:S.pend.map(function(q){ var l=q.line; if(l.st==='none'||!l.fid&&!l.alts.length) l.st='none'; else if(!l.fid) l.st='pick'; l.from='text'; return l }),
       sec:f.sec||autoSec(),open:null,t:f.t||(curDate===todayISO()?nowHM():null),tm:!!f.tm,man:false,back:'day',fromChat:true};
    FIND=null; go('match'); renderMatch();
  }

  /* ── выбор продукта: простое слово — базовый продукт, а не блюдо с ним и не сушёный вариант ──
     Вызывается из parseText. true — совпадение из подключённых библиотек «рыхлое»: сначала спросить основную базу. */
  function words(id){ var f=FOODS[id]; return f?norm(f.n).split(/[^a-zа-я0-9%]+/).filter(Boolean):[] }
  function extraState(id,food){ var fs=statesOf(words(id)), qs=statesOf(food); return Object.keys(fs).some(function(k){ return k!=='raw'&&!qs[k] }) }
  function headOk(id,food){ var w=words(id)[0]; return !!w&&food.some(function(q){ return sim(q,w)>=1.8 }) }
  /* Meal 33.9: «отварная» покрыта названием «…, варёное» — тот же способ приготовления другим словом */
  function covers(id,food){ var ws=words(id), fs=statesOf(ws); return food.every(function(q){ return ws.some(function(w){ return sim(q,w)>=1.8||adjStem(q)&&adjStem(q)===adjStem(w) })||STF.some(function(pp){ return pp[1].test(q)&&fs[pp[0]] }) }) }
  /* сказанный продукт в этом блюде — только добавка после «с», «на», «в»: «овощи» в «Лосось тушёный на овощах» */
  function foodNouns(food){ return food.filter(function(w){ var n=norm(w); return !W_ADJL.test(n)&&!NEUTRAL.test(n)&&!PREP.test(n)&&!STF.some(function(pp){ return pp[1].test(n) })&&!/^\d/.test(n) }) }
  /* варианты, где сказанное — сам продукт, вперёд; таких нет — добавляются найденные по одному названию без способа («овощи») */
  function ownFirst(alts,food){
    /* сказано «тушёные», «жареные» — маринованные и сырые первыми не предлагаются */
    var hot=food.some(function(w){ return /^(?:тушен|жарен|варен|отварн|запечен|печен)/.test(norm(w)) }), nn=foodNouns(food);
    function own(x){ return !garnish(x,food)&&!(hot&&/маринован|солен|квашен|сушен|вялен|консерв|свеж|заморож|сыр(?:ой|ая|ые|ое)(?![а-я])/.test(norm(FOODS[x].n))) }
    var list=alts.filter(own);
    if(!list.length&&nn.length<food.length){ var r=parseText(nn.join(' ')).lines[0]; list=(r?[r.fid].concat(r.alts||[]):[]).filter(function(x,i,a){ return x&&FOODS[x]&&a.indexOf(x)===i&&headOk(x,nn)&&own(x) }).slice(0,2) }
    return list.concat(alts.filter(function(x){ return list.indexOf(x)<0 })).slice(0,4);
  }
  /* сказано только «мясо» или «рыба», а в названии — чьё оно */
  function narrow(id,food){
    var nn=foodNouns(food); if(nn.length!==1||!/^(?:мяс|рыб)/.test(norm(nn[0]))||!FOODS[id]) return false;
    return norm(FOODS[id].n).split(/[,(]/)[0].split(/[^а-я]+/).some(function(w){ return w.length>2&&!/^(?:мяс|рыб|филе|фарш)/.test(w)&&!W_ADJL.test(w)&&!NEUTRAL.test(w)&&!PREP.test(w) });
  }
  /* сначала то, что человек обычно ест под этим словом, приготовленное так, как сказано */
  function wider(alts,food){
    var nn=foodNouns(food), how=food.filter(function(w){ return nn.indexOf(w)<0 }), r=parseText(nn.join(' ')).lines[0], ids=r?[r.fid].concat(r.alts||[]).filter(Boolean):[], w=ids[0]&&norm(FOODS[ids[0]].n).split(/[^а-я]+/)[0], out=[];
    if(w&&how.length){ var r2=parseText(w+' '+how.join(' ')).lines[0], id=r2&&(r2.fid||(r2.alts||[])[0]); if(id&&headOk(id,[w])) out.push(id) }
    return out.concat(ids.slice(0,2),alts).filter(function(x,i,a){ return FOODS[x]&&a.indexOf(x)===i }).slice(0,4);
  }
  function garnish(id,food,of){
    var nn=foodNouns(food); if(!nn.length||!FOODS[id]) return false;
    var ws=nrm(FOODS[id].n).split(/[^а-яa-z]+/).filter(Boolean), at=ws.findIndex(function(w,i){ return i&&(/^(с|со|на|в|под)$/.test(w)||of&&w==='из') }); if(at<0) return false;
    function has(list){ return nn.some(function(q){ return list.some(function(w){ return sim(norm(q),norm(w))>=1.8 }) }) }
    return !has(ws.slice(0,at))&&has(ws.slice(at+1));
  }
  function related(id,food){ var ws=words(id); return food.some(function(q){ return ws.some(function(w){ return sim(q,w)>=1||adjStem(q)&&adjStem(q)===adjStem(w) }) }) }
  /* название — это и есть сказанное слово: «Груша, сырая» для «груша»; «Грибы шиитаке» для «грибы» — нет */
  /* название до « — » (у блюд каталогов кухонь после тире — описание) целиком названо словами человека */
  function headExact(id,food){ var f=FOODS[id]; if(!f) return false; var ws=norm(String(f.n).split(' — ')[0]).split(/[^a-zа-я0-9%]+/).filter(Boolean);
    return ws.length>0&&ws.every(function(w){ return PREP.test(w)||NEUTRAL.test(w)||/^\d/.test(w)||food.some(function(q){ return sim(q,w)>=1.8||adjStem(q)&&adjStem(q)===adjStem(w) }) }) }
  function exactName(id,food){ return words(id).every(function(w){
    return PREP.test(w)||NEUTRAL.test(w)||/^(напиток|сырой|сырая|сырое|сырые|\d.*)$/.test(w)||food.some(function(q){ return sim(q,w)>=1.8||adjStem(q)&&adjStem(q)===adjStem(w) }) }) }
  /* варианты почти не отличаются по калориям — вопрос ничего не меняет («соль морская» или «каменная») */
  function sameKcal(ids){ var ks=ids.map(function(a){ return FOODS[a]?FOODS[a].k||0:0 }), mx=Math.max.apply(null,ks), mn=Math.min.apply(null,ks); return mx-mn<=Math.max(8,0.15*mx) }
  function clean(id,food){ var ws=words(id), qs=statesOf(food), fs=statesOf(ws);
    for(var k in qs){ if(k!=='raw'&&!fs[k]) return false }              // «солёных помидор» — не «Помидоры, сырые»
    return headOk(id,food)&&!extraState(id,food)&&food.every(function(q){
    return NEUTRAL.test(q)||STF.some(function(pp){ return pp[1].test(q) })||ws.some(function(w){ return sim(q,w)>=1.8||adjStem(q)&&adjStem(q)===adjStem(w) }) }) }
  /* «белый», «козье», «обезжиренный» — уточнение; «мороженое», «пирожное», «жаркое» — сами еда */
  var ADJ_POSS=/^(?:коз|овеч|коров|кобыл|говяж|индюш|индюшач|кролич|рыб|медвеж|олен|телячь|теляч)(?:ий|ье|ья|ьи|ьей|ью|ьего|ьих)$/, ADJ_FOOD=/^(?:морожен|пирожн|жарк|заливн|отбивн|шампанск|спиртн|съестн|сладкое$|горькая$|итог|всего$|ничего$|много$|немного$|этого$|такого$|другого$|самого$|одного$|строго$|какого$|некоторого$|хорош|отличн|прекрасн|замечательн|друг(?:ой|ая|ое|ие)$|так(?:ой|ая|ое|ие)$)/;
  function onlyAdj(w){ var n=norm(w); return (W_ADJL.test(n)||ADJ_POSS.test(n))&&!ADJ_FOOD.test(n) }
  function headWord(l,x){
    var noun=function(w){ return w&&!W_ADJL.test(norm(w))&&!ADJ_POSS.test(norm(w))&&!/^\d/.test(w) }, own=String(l.spoken||'').split(' ').filter(noun)[0]; if(own) return own;
    return x&&tokensOf(nrm(x.said||'')).filter(function(w){ return noun(w)&&w.length>2&&!PREP.test(w)&&related(x.fid,[w]) })[0]||String(l.name||'').split(' ').filter(noun)[0]||'';   // «курица», а не «мясо» из «Мясо курицы…»
  }
  /* слово, которым еду назвал сам человек: «картошка», а не «картофель», «курица», а не «мясо курицы» — с ним согласован вид: «солёный 60 г» не о картошке */
  function ownWord(head,msgs){
    var h=norm(head), hit='';
    (msgs||[]).filter(function(z){ return z.who==='me'&&typeof z.text==='string' }).slice(-4,-1).reverse().some(function(z){ return nrm(z.text).split(/[^а-я-]+/).some(function(w){
      if(w.length<3||onlyAdj(w)||PREP.test(w)||sim(w,h)>=1.8||!tokensOf(fixes(nrm(SP?SP.prepare(w):' '+w+' '))).some(function(q){ return sim(norm(q),h)>=1.8 })) return false;
      hit=w; return true }) });
    return hit;
  }
  /* «приготовил плов на четверых, съел 300 грамм», «пиццу на двоих, я съел два куска» — своя порция названа: это запись, а не готовка, «на четверых» лишнее */
  function shareEaten(raw,said){
    if(!/(?:^|\s)(?:съел|сьел|скушал|выпил)[аи]? (?:я |только |из них )*(?:\d|пол|четверт|трет|вес[ьё]|всю|все(?=\s|$)|сто|двест|трист|один|одн|дв[аеу]|три|четыр|пят|шест|сем|восем|девят|десят|пар[уы]|нескольк|кус|ломт|тарел|мис|порци|чаш|круж|стакан|бокал|штук)/.test(nrm(said))) return raw;
    return raw.replace(/\s+на (?:двоих|троих|четверых|пятерых|шестерых|всех|(?:всю )?семью|(?:два|три|четыре) дня|неделю)(?=[\s,.;!]|$)/gi,'');
  }
  /* «жареная», «солёный», «гриль» — вид еды; «масло», «печень», «соленья», «тушёнка» начинаются так же, но это другая еда */
  function kindWord(w){ return DESCR.test(w)&&/(?:[ыио]й|[ая]я|[ое]е|[ыи]е|[ыи]х|[ое]го|[ую]ю|^гриль|^целиком)$/.test(w) }
  /* «обезжиренный 180 г», «пшённая, 180 грамм», «бурый 200» — вид и вес еды, названной только что: {kind, amount}; null — это не оно */
  function kindAmount(text,noun,fid){
    if(!SP||!LIVE||!noun) return null;
    var t=nrm(SP.numbers(text)).replace(/[.!]+\s*$/,'').replace(/,(?!\d)/g,' ').replace(/\s+/g,' ').trim().replace(/^(?:(?:нет|это|она|он|оно|они|был[аио]?|ну|а|да|и) )+/,'');
    var m=/^((?:[а-я-]+ ){1,3})(\d+(?:[.,]\d+)?)(?: ?([а-я.]+))?$/.exec(t), ws=m?m[1].trim().split(' '):[];
    if(!m||!ws.every(function(w){ return kindWord(w)||onlyAdj(w) })||(m[3]?!unitOf(m[3]):num9(m[2])<20)) return null;
    var ns=String(noun).split(' ').filter(function(w){ return /^[а-я-]{3,}$/.test(w)&&!onlyAdj(w)&&!PREP.test(w) }).filter(function(w,i){ return !i||!DESCR.test(w) }),   // «печень», «масло», «варенье» — еда, а не «печёная», «на масле», «варёная»
      own=fid?words(fid).filter(function(w){ return ns.some(function(n){ return sim(norm(n),w)>=1.8&&!(/^картош/.test(n)&&/^картоф/.test(w)) }) }):[];   // род — по слову человека: «солёный» не о картошке
    var many=ns.some(function(n){ return /[ыи]$|(?:ов|ев)$|^яйца$/.test(n) });   // «сушёные 20 г» — не о гречке и не об одном яблоке, а о бананах может быть
    return ns.length&&ws.every(function(w){ return (many||!/[ыи]е$/.test(w))&&ns.concat(own).some(function(n){ return LIVE.agree(w,n) }) })?{kind:ws.join(' '),amount:m[2]+' '+(m[3]||'г')}:null;
  }
  /* меряют ли эту еду миллилитрами */
  function pours(fid,head){ var f=FOODS[fid]||{n:''}; return isDrink(fid)||(f.por||{}).мл>0||/^(?:молок|кефир|ряженк|сливк|сметан|йогурт|сок|сироп|мед|масл|соус|суп|борщ|щи|ух[аи]|бульон|окрошк|рассольник|солянк|смузи|коктейл|компот|кисел|вод[аы]|вин[оа]|пив[оа])/.test(norm(head))||/напиток|молоко|кефир|квас|компот|лимонад|сок|нектар|сироп|вода|чай|кофе|бульон|пиво|вино|смузи/i.test(f.n.split(/[,;(]/)[0]) }
  /* чей это вид. 'same' — такой есть у названной раньше еды: «чёрный» после хлеба; 'other' — за словом своя еда: «докторская» — колбаса, «минеральная» — вода; '' — в базе такого вида нет: «козий» после сыра */
  function whoseKind(ka,head,fid){
    var ws=ka.kind.split(' '), h=norm(head), like=function(w){ return sim(norm(w),h)>=1.8 }, ml=/ (?:мл|л|литр\S*)$/.test(ka.amount);
    if(ml&&fid&&!pours(fid,h)) return 'other';   // «светлое 500 мл» после курицы — не о курице
    /* «домашние», «обычный» — ничего о виде; «свежие 100 г» — об огурцах и рыбе, а после макарон о чём-то другом (b — код BLS: F, G, K, T — фрукты, овощи, картофель с грибами, рыба) */
    if(ws.every(function(w){ return NEUTRAL.test(norm(w))||NOTKIND.test(norm(w)) })) return ws.some(function(w){ return /^свеж/.test(w) })&&fid&&!/^[FGKT]/.test(FOODS[fid].b||'')?'other':'';
    if(foodNouns(tokensOf(fixes(' '+ka.kind+' '))).some(function(w){ return ws.indexOf(w)<0&&!like(w) })) return 'other';
    var said=fixes(' '+ka.kind+' '+head+' '), ls=understand(fixes(said+ka.amount+' ')).lines, l=ls.length===1?ls[0]:null, kinds=[ws,tokensOf(said).filter(function(w){ return onlyAdj(w)||DESCR.test(w) })];
    /* названная еда и вид — в самом названии, а не в добавке: «Шоколад сливочный с кофе» — не вид кофе, «Салат с цельнозерновыми макаронами» — не вид салата */
    var part=function(id,cut){ return nrm(FOODS[id].n).split(cut)[0].split(/[^а-яa-z0-9-]+/).filter(Boolean) }, main=function(id){ return part(id,/ (?:с|со|на|в|из|для|под) /).some(like) };
    var kindIn=function(id,k){ return k.length>0&&covers(id,k)&&k.every(function(q){ return DESCR.test(q)||part(id,/ (?:с|со) /).some(function(w){ return sim(norm(q),norm(w))>=1&&norm(q)[0]===norm(w)[0]||adjStem(q)&&adjStem(q)===adjStem(w)||possStem(q)&&possStem(q)===possStem(w) }) }) };
    /* «солёной свининой» и «с цельнозерновыми макаронами» — о добавке; «сушёные» — не «сухая смесь» */
    var adds=function(id){ var w=nrm(FOODS[id].n).split(/ (?:с|со) /).slice(1).join(' ').split(/[^а-яa-z0-9-]+/); return ws.some(function(q){ return adjStem(q)&&w.some(function(x){ return adjStem(x)===adjStem(q) }) }) };
    var dried=ws.some(function(w){ return /^сушен/.test(w) }), fits=function(id){ return !adds(id)&&(!dried||part(id,/ (?:с|со) /).some(function(w){ return /^(?:суш|вялен)/.test(w) })) };
    if(l&&l.fid&&(main(l.fid)||!covers(l.fid,[h]))&&fits(l.fid)) return 'same';
    if(l&&(l.alts||[]).some(function(id){ return FOODS[id]&&main(id)&&fits(id)&&kinds.some(function(k){ return kindIn(id,k) }) })) return 'same';
    if(ws.some(function(w){ var home=LIVE.kindHome(w,ml); return home&&!like(home) })||dried) return 'other';
    /* «светлое 500 мл» после яблока, «зелёный 300 мл» после кофе: само слово — другой напиток */
    var one=/ (?:мл|л|литр\S*)$/.test(ka.amount)&&fid?understand(fixes(' '+ka.kind+' '+ka.amount+' ')).lines:[];
    return one.length===1&&isDrink(one[0].fid||!isDrink(fid)&&(one[0].alts||[])[0])?'other':'';
  }
  /* «печенье овсяное 40 г» и следом «шоколадное 30 г»: у первого назван свой вид, у второго другой — это второе печенье, а не поправка («нет, шоколадное 30 г») */
  function otherKind(ka,said,was){
    var kinds=function(list){ return list.filter(function(w){ return onlyAdj(w)&&!DESCR.test(w)&&!plainWord(w) }).map(function(w){ return adjStem(norm(w)) }).filter(Boolean) };
    if(/^\s*(?:нет|не|это|он|она|оно|они|был[аои]?|точнее|вернее)(?=[\s,])/.test(said)) return false;
    var a=kinds(tokensOf(was)), b=kinds(ka.kind.split(' '));
    return b.length>0&&(a.length>0||/\d\s*(?:%|процент)/.test(was))&&b.every(function(n){ return a.indexOf(n)<0 });
  }
  /* «вкусная», «домашняя», «свежая» — ничего не меняют в том, что записано */
  function plainWord(w){ var n=norm(w); return NOTKIND.test(n)||NEUTRAL.test(n)||/^сыр(?:ой|ая|ое|ые)$/.test(n) }
  /* назван способ («копчёный», «солёные»), а в названии продукта его нет */
  function lacksState(id,food){ var qs=statesOf(food), fs=statesOf(words(id)); return Object.keys(qs).some(function(k){ return k!=='raw'&&!fs[k] }) }
  /* уточнения вида («красная», «морская», «козий») есть в названии или в словах, которыми этот продукт раньше записан. Размер, способ и похвала — не вид */
  var NOTKIND=/^(?:(?:не|мало|полу|низко)?жирн|мо[йяе]|сво[йяе]|наш|так(?:ой|ая|ое|ие|ую)|друг|цел(?!ьнозерн)|больш|маленьк|средн|крупн|мелк|вкусн|любим|готов|магазинн|купленн|покупн|как(?:ой|ая|ое|ие)|этот|эта|сам|кажд|перв|втор|последн|дешев|дорог|хорош|нов|стар|горяч|холодн|тепл|остывш|фермерск|деревенск|настоящ|прошл|вчерашн|сегодняшн|кругл|длинн|среднезерн)/;
  function kindWords(food){ return food.filter(function(w){ return W_ADJL.test(w)&&!NEUTRAL.test(w)&&!NOTKIND.test(w)&&!STF.some(function(p){ return p[1].test(w) }) }) }
  /* цвет яблока или винограда ничего не меняет, если такого цвета в базе нет («зелёное яблоко»); «красная капуста» и «чёрная смородина» есть, это другой продукт */
  var COLOR=/^(?:красн|зелен|желт|черн|бел|розов|оранжев|фиолетов|син|темн|светл)/;
  function idleColor(q,id){
    var f=FOODS[id]; if(!COLOR.test(q)||!f||!/^[FG]/.test(f.b||'')) return false;
    var h=words(id)[0]; return !Object.keys(FOODS).some(function(k){ var g=FOODS[k]; if(!g||norm(g.n).indexOf(q.slice(0,4))<0) return false; var w=words(k); return sim(h,w[0])>=1.8&&w.some(function(x){ return adjStem(q)&&adjStem(q)===adjStem(x)||sim(q,x)>=1 }) });
  }
  function possStem(w){ var m=/^([а-я]{3,}?)(?:ий|ье|ья|ьи|ьей|ью|ьего|ьем|ьих|ьим)$/.exec(w); return m&&ADJ_POSS.test(m[1]+'ий')?m[1]:'' }
  function sameKind(id,food,said){
    var qs=kindWords(food).filter(function(q){ return !idleColor(q,id) }), ws=qs.length?words(id):[]; if(!qs.length) return true;
    if(said) Object.keys(DB.days||{}).forEach(function(d){ ((DB.days[d]||{}).items||[]).forEach(function(x){ if(x.fid===id&&x.said) ws=ws.concat(tokensOf(nrm(x.said))) }) });
    return qs.every(function(q){ return ws.some(function(w){ return sim(q,w)>=1||adjStem(q)&&adjStem(q)===adjStem(w)||possStem(q)&&possStem(q)===possStem(w) }) });
  }
  /* «белого» = «белый»: у коротких корней общий разбор слов осторожничает, прилагательные сравниваем по основе */
  function adjStem(w){ var m=String(w).match(/^(.{3,})(ый|ий|ой|ая|яя|ое|ее|ые|ие|ого|его|ому|ему|ую|юю|ых|их|ым|им|ыми|ими)$/); return m?m[1]:'' }
  function loose(id,food){
    var f=FOODS[id]; if(!f) return false;
    var src=String(f.src||'');
    /* блюдо каталога кухни (bls:Z…), уже записанное раньше и потому лежащее в списке: слово не в начале его названия — как у справочников,
       ищем дальше по базе. Иначе после «свадебного супа» «бульон с фрикадельками» находил свадебный суп (23.11.2026) */
    if(src==='BLS'&&/^bls:Z/.test(String(id))&&!f.mine&&!headOk(id,food)) return true;
    /* так же любое записанное раньше блюдо, где сказанное — только его состав: после котлеты «жареная говядина» — сама говядина, а не «Котлета из говядины и свинины» и не соседи по справочнику */
    if(src==='BLS'&&/^bls:/.test(String(id))&&!f.mine&&!headOk(id,food)&&garnish(id,food,true)) return true;
    if(src==='BLS'||src==='Мои'||f.mine) return false;      // свой короткий список и свои продукты — как раньше
    if(!headOk(id,food)||extraState(id,food)) return true;  // «говядина» → «Машкичири с говядиной», «хурма» → «Хурма сушёная»
    return /MEXT|USDA|KFCT|CIQUAL/.test(src);                      // большие справочники — после основной базы (Meal 33.9: и корейский KFCT — иначе один и тот же продукт находился то в нём, то в основной базе)
  }
  /* среди точных совпадений сначала те, где слово — само название и нет лишнего способа приготовления */
  function rank(list,food){
    /* Meal 33.10: у продукта своего короткого списка слово может стоять в словах поиска, а не в названии: «Томаты» — это и «помидоры» */
    function head(id){ var f=FOODS[id]; return headOk(id,food)||!!(f&&f.w&&String(id).indexOf('bls:')!==0&&/^(BLS|Мои)$/.test(String(f.src||''))&&f.w.some(function(w){ return food.some(function(q){ return sim(q,w)>=1.8 }) })) }
    return list.map(function(x,i){ return {x:x,i:i,p:(head(x.id)?0:2)+(extraState(x.id,food)?1:0)+(/^(BLS|Мои)$/.test(String((FOODS[x.id]||{}).src||''))?0:1.5)+((FOODS[x.id]||{}).mine?-0.5:0)+(/\s(с|со)\s/.test(' '+String((FOODS[x.id]||{}).n||'').toLowerCase()+' ')&&food.length<2?0.75:0)} })
      .sort(function(a,b){ return a.p-b.p||a.i-b.i }).map(function(o){ return o.x });
  }
  /* включение: проба на этом устройстве (раздел «Для разработчика»). Выключен — Meal работает как без бота */
  var ONK='happy-meal-bot';
  /* Meal 33.12: бот включён у всех (решение Астамура 18.11.2026 23:36). Выключают его в «Для разработчика»; в ячейке хранится только «выключен» */
  function on(){ try{ return localStorage.getItem(ONK)!=='0' }catch(e){ return true } }
  function setOn(v){ try{ if(v) localStorage.removeItem(ONK); else localStorage.setItem(ONK,'0') }catch(e){} }
  function wire(){
    wireSavedRows();
    var sw=document.getElementById('mealBotSwitch'); if(!sw) return;
    sw.checked=on();
    sw.addEventListener('change',function(){ setOn(sw.checked); if(typeof CH!=='undefined'&&typeof newChat==='function'){ var sq=CH.meal.seq; CH.meal=newChat('meal'); CH.meal.seq=sq; if(typeof D!=='undefined'&&D&&D.kind==='meal') D=CH.meal }
      if(typeof toast==='function') toast(sw.checked?'Бот записи еды включён':'Бот записи еды выключен') });
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',wire); else wire();
  function hello(chat){ if(!on()||typeof MealBotGoals==='undefined'||!MealBotGoals) return ''; var h=MealBotGoals.hello(chat); if(h) boot(); return h }
  /* MORE_API — внутренние функции бота для модулей bot-more-*.js (19.12.2026). Модули дописывают сюда строки вида MORE_API.имя=выражение; */
  var MORE_API={ready:function(id){ return cookNow(id)&&cookedId(id)||id },state:state,p:p,esc:esc,chips:chips,actUndoChip:actUndoChip,curDay:function(){ return curDate },day:day,touch:touch};
  /* MORE_API: дописывать ниже */
  MORE_API.findItem=findItem;
  MORE_API.tapDo=tapDo;
  MORE_API.undo=undo;
  return {two:splitRequests,beside:ateBeside,pillSaid:pillSaid,unkept:unkept,knowCard:knowCard,gaveUp:gaveUp,inBase:inBase,doctorAsk:doctorAsk,adopt:botAdopt,missList:missGet,oil:{info:oilInfo,toggle:oilToggle,follow:oilFollow},help:function(t){ try{ return !!appHelp(t) }catch(e){ return false } },minusLike:minusLike,hello:hello,portionEntry:portionEntry,renderGroups:renderGroups,similarFoods:similarFoods,on:on,setOn:setOn,replaceMissing:replaceMissing,feed:feed,probe:probe,reply:reply,tap:tap,openSheet:openSheet,loose:loose,headOk:headOk,rank:rank,understand:understand,takeTimes:takeTimes,state:state,foodOf:actFood,supFind:supFind,linesOf:function(t){ FILLOK=false; MEATIS=''; EATEN=WEIGHED=READY=STOVE=false;   /* состав рецепта — сырой, как взвешивают перед готовкой; сказанное до этого не считается */ try{ return core(fixes(' '+t+' ')).lines.map(function(l){ var id=l.fid&&l.ask!=='pick'?l.fid:(l.alts||[]).filter(function(x){ return FOODS[x]&&MealSources.available(DB,FOODS[x]) })[0]||l.fid||null; return {fid:id&&FOODS[id]?id:null,q:l.q,u:l.u,g:l.g,name:l.name||l.spoken||''} }) }catch(e){ return null } },rowHTML:function(l){ return row({fid:l.fid,q:l.q,u:l.u,g:l.g,name:''},true,'') },undoChip:function(fn,kind){ var S=state(CH.meal),h=actUndoChip(S,fn); if(kind==='counter') S.counterUndo={index:S.acts.length-1,commits:S.commits.length}; return h }};
})();
