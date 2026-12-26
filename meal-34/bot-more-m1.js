/* Happy Meal · новые умения бота, пачка M1 (решение Астамура 19.12.2026): ответ на «Какой именно?» номером варианта,
   способ приготовления / часть туши / жирность, масло для жарки, кольцо энергии, количество и мера, замена продукта,
   время записи и приёма, удаление всего приёма, «верни, что удалил». match — чистая функция (строка и регулярные
   выражения); run и tap меняют данные тем же путём, что рука (setFood, mlStamp, MealBot.oil.toggle…), с «Отменить».
   — Claude · 19.12.2026 */
(function(){'use strict';
  var NUMS={'один':1,'два':2,'три':3,'первый':1,'второй':2,'третий':3};
  var VIEW={'съедено':'eat','баланс':'bal','потрачено':'spent'}, VNAME={eat:'съедено',bal:'баланс',spent:'потрачено'};
  var METH='(?:сыр(?:ой|ая|ое|ые|ую|ым)|свеж(?:ий|ая|ее|ие|ую)|варен[а-я]*|отварн[а-я]*|жарен[а-я]*|обжарен[а-я]*|тушен[а-я]*|запечен[а-я]*|копчен[а-я]*|на гриле|гриль|на пару)';
  var WQ='(?:пол|полтора|полторы|один|одну|одна|одно|два|две|три|четыре|пять|шесть|семь|восемь|девять|десять)';
  var GU='(?:г|гр|грамм[а-я]*|кг|кило[а-я]*|мл|л|литр[а-я]*)';
  var MU='(?:шт[а-я]*|(?:столов[а-я]+ |чайн[а-я]+ )?лож[а-я]+|ст л|ч л|стакан[а-я]*|чаш[а-я]+|круж[а-я]+|тарел[а-я]+|кус[а-я]+|ломтик[а-я]*|порци[а-я]*|горст[а-я]*|зубчик[а-я]*|пуч[а-я]+)';
  var AM='(\\d+(?:[.,]\\d+)? ?(?:'+GU+'|'+MU+')?|'+WQ+' (?:'+GU+'|'+MU+')|'+MU+')';
  var QRE=new RegExp('^(?:исправь|поправь|измени|поменяй|поставь|установи) (?:(?:количество|вес|порцию|меру) )?(?:у |для )?(.+?) (?:на |до |в |- |— )?'+AM+'$');
  var ISG=new RegExp('^(?:\\d+(?:[.,]\\d+)?|'+WQ+') ?(?:'+GU+')?$');
  var VA=new RegExp('^(.+?) ('+METH+') а не '+METH+'$'), VD=new RegExp('^(?:сделай|поставь) (.+?) ('+METH+')$');
  var VB=/^(?:поменяй|смени|измени|выбери|поставь|исправь) (способ(?: приготовления)?|вариант|часть туши|жирность) (?:у |для )?(.+?) (?:на|-|—) (.+)$/;
  var VC=/^у (.+?) (способ(?: приготовления)?|вариант|часть туши|жирность)(?: -| —|:)? (.+)$/;
  var BADN=/(калори|ккал|белк|белок|жир[аыо]?( |$)|углевод|клетчатк|норм[аыу]|цел[ьи]|счетчик|фастинг|слов[оа]( |$)|приложени|тем[ауы]( |$)|баз[ауы]( |$)|время|рецепт|продукт)/;
  var DAYW=/(^| )(вчера[а-я]*|позавчера[а-я]*|завтра)( |$)/, MEALW=/^(?:завтрак|обед|ужин|перекус|полдник|сегодня)/;
  function N(t){ return String(t||'').toLowerCase().replace(/ё/g,'е').replace(/[«»"“”!?…]+/g,' ').replace(/[.,;]+(?=\s|$)/g,' ').replace(/\s+/g,' ').trim() }
  function okName(n){ return !!n&&!DAYW.test(n)&&!/^(на|до|в|меня|вес|рост|количество|меру|порцию)$/.test(n)&&!/^на /.test(n) }
  function vkind(w){ return w.indexOf('жирн')===0?'m1_fat':w.indexOf('часть')===0?'m1_cut':'m1_variant' }

  /* ── чистый разбор фразы ── */
  function match(text){
    var t=N(text), m; if(!t||t.length>120) return null;
    if((m=t.match(/^(?:вариант|номер)(?: номер)? (\d|один|два|три|первый|второй|третий)$/))) return {kind:'m1_pick',n:NUMS[m[1]]||+m[1]};
    if(/^последний(?: вариант)?$/.test(t)) return {kind:'m1_pick',n:'last'};
    if(/^(?:друго[ей]|другой вариант|другое название|ни один(?: из них| не подходит)?|ничего из этого|нет в списке|нет такого варианта|найти|поиск|найти другой)$/.test(t)) return {kind:'m1_pick_other'};
    if((m=t.match(/^(?:переключи|покажи|поставь|открой) (?:на )?кольц[оеа](?: энергии)? (?:на )?(съедено|баланс|потрачено)$/))||(m=t.match(/^покажи (?:на кольце )?(съедено|потрачено|баланс)(?: на кольце)?$/))) return {kind:'m1_ring',view:VIEW[m[1]]};
    if(/^(?:какой (?:у меня )?(?:сегодня )?)?баланс(?: калорий| энергии)?(?: (?:за )?сегодня)?$/.test(t)) return {kind:'m1_ring',view:'bal'};
    if(/^(?:покажи )?сколько (?:я )?(?:сегодня )?(?:калорий |ккал )?(?:я )?(?:потратил[аи]?|сжег|сожгл[аи]|потрачено)(?: калорий| ккал)?(?: (?:за )?сегодня)?$/.test(t)) return {kind:'m1_ring',view:'spent'};
    if(/^(?:верни|восстанови)(?: мне)?(?: последн[а-я]+)?(?: то)?(?: что)?(?: я)?(?: только что| сейчас| недавно)? (?:удалил[аи]?|убрал[аи]?|стер(?:ла|ли)?|удален[а-я]*(?: запис[а-я]*)?)$/.test(t)) return {kind:'m1_undo',what:'del'};
    if(/^(?:отмени|верни) (?:последнее (?:действие|изменение)|как было|назад последнее изменение)$/.test(t)||/^отмени(?: то)? что(?: ты)?(?: сейчас| только что)? сделал$/.test(t)) return {kind:'m1_undo',what:'last'};
    if((m=t.match(/^(убери|удали|сотри|очисти) (?:(весь|всю|все) )?(?:записи )?(?:из |в |за )?(завтрак|обед|ужин|перекус|полдник)[а-я]*( целиком| полностью)?$/))&&(m[2]||m[4]||m[1]==='очисти')) return {kind:'m1_del_meal',meal:m[3]};
    if((m=t.match(/^(?:добавь|поставь|отметь|включи) (?:к |у |для )?(.+?) масло (?:для|на) жарк[иу]$/))||(m=t.match(/^(?:добавь|поставь|отметь|включи) масло (?:для|на) жарк[иу] (?:к|у|для) (.+)$/))) return okName(m[1])?{kind:'m1_oil',on:true,name:m[1]}:null;
    if((m=t.match(/^(?:убери|сними|удали|выключи) масло (?:для|на|от) жарк[иу](?: (?:у|с|со|от|из) (.+))?$/))||(m=t.match(/^(?:убери|сними|удали) (?:у |с |от )(.+?) масло (?:для|на) жарк[иу]$/))) return !m[1]||okName(m[1])?{kind:'m1_oil',on:false,name:m[1]||''}:null;
    var tm=t.match(/^(?:поставь|установи|укажи) (?:у |для )?(.+?) время (?:на |в )?(\d{1,2})[:. ](\d{2})$/), tn=tm?tm[1]:null;
    if(!tm&&(tm=t.match(/^(?:поставь|установи|укажи) время (?:на |в )?(\d{1,2})[:. ](\d{2}) (?:у |для )?(.+)$/))){ tn=tm[3]; tm=[0,0,tm[1],tm[2]] }
    if(tm) return +tm[2]<24&&+tm[3]<60&&okName(tn)?{kind:'m1_time',name:tn,time:('0'+(+tm[2])).slice(-2)+':'+tm[3]}:null;
    if((m=t.match(VB))) return okName(m[2])?{kind:vkind(m[1]),name:m[2],to:m[3]}:null;
    if((m=t.match(VC))) return okName(m[1])?{kind:vkind(m[2]),name:m[1],to:m[3]}:null;
    if((m=t.match(VA))||(m=t.match(VD))) return okName(m[1])&&!BADN.test(m[1])?{kind:'m1_variant',name:m[1],to:m[2]}:null;
    if((m=t.match(/^(?:поменяй|смени|измени) меру (.+?) на (.+)$/))) return okName(m[1])&&!BADN.test(m[1])?{kind:'m1_unit',name:m[1],amount:m[2]}:null;   // «поменяй меру риса на ложки» — мера, не замена продукта
    if((m=t.match(/^(?:замени|поменяй|смени) (.+?) на (.+)$/))&&!/\d/.test(t)) return okName(m[1])&&!BADN.test(m[1])&&!BADN.test(m[2])&&!MEALW.test(m[2])&&!DAYW.test(m[2])?{kind:'m1_replace',name:m[1],to:m[2]}:null;
    if((m=t.match(QRE))) return okName(m[1])&&!BADN.test(m[1])?{kind:ISG.test(m[2])?'m1_qty':'m1_unit',name:m[1],amount:m[2]}:null;
    return null;
  }

  /* ── общие помощники ── */
  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c] }) }
  function low(s){ return String(s||'').toLowerCase().replace(/ё/g,'е') }
  function guard(){ try{ return typeof writeGuard==='function'&&writeGuard() }catch(e){ return true } }
  function nmOf(x){ var f=FOODS[x.fid]; return f?f.n:'продукт' }
  function rows(list){ return '<div class="mlRows">'+list.map(function(x){ return window.MealBot&&MealBot.rowHTML?MealBot.rowHTML(x):'' }).join('')+'</div>' }
  function nf(api,name){ return api.p('Не нашёл за этот день записи «'+esc(name)+'». Ничего не менял.') }
  function signIn(api){ return api.p('Чтобы менять записи, войди в аккаунт.') }
  function snap(list){ return list.map(function(x){ return [x,JSON.parse(JSON.stringify(x))] }) }
  function restore(api,date,sn){ var its=api.day(date).items; if(!sn.every(function(s){ return its.indexOf(s[0])>=0 })) return false;
    sn.forEach(function(s){ Object.keys(s[0]).forEach(function(k){ delete s[0][k] }); Object.assign(s[0],s[1]) }); return true }
  /* кнопка «Отменить»; S.m1u — последнее моё действие, для «отмени последнее действие» */
  function undoChip(api,S,fn,del){ var h=api.actUndoChip(S,function(){ if(guard()||fn()===false) return false; api.touch(); return true });
    S.m1u={i:S.acts.length-1,c:(S.commits||[]).length,del:!!del}; return h }
  function secOf(api,w){ w=low(w).trim(); if(!w||w.indexOf(' ')>=0) return null; if(/^полдник/.test(w)) w='перекус';
    var L=typeof sectionsForDate==='function'?sectionsForDate(api.curDay()):[];
    return L.filter(function(s){ var t=low(s.t); return t.indexOf(' ')<0&&t.slice(0,4)===w.slice(0,4)&&Math.abs(t.length-w.length)<=3 })[0]||null }
  function inSec(api,k){ return api.day(api.curDay()).items.filter(function(x){ return x.sec===k }) }
  function suppItem(x){ try{ return typeof mlSuppFood==='function'&&!!mlSuppFood(x) }catch(e){ return false } }

  /* смена продукта записи — как выбор в строке: setFood, граммы и мера остаются */
  function swap(S,api,x,fid,word){
    if(String(fid).indexOf('bls:')===0&&typeof blsUse==='function') blsUse(fid);
    if(!FOODS[fid]) return null;
    if(fid===x.fid) return api.p('Так и записано: '+esc(nmOf(x))+'.');
    if(guard()) return signIn(api);
    var date=api.curDay(), sn=snap([x]), more=[];
    setFood(x,fid); try{ if(typeof tapRecheck==='function') more=tapRecheck(api.day(date),x)||[] }catch(e){}
    api.touch();
    return api.p(word+':')+rows([x])+undoChip(api,S,function(){ var d=api.day(date); if(more.length) d.items=d.items.filter(function(y){ return more.indexOf(y)<0 }); return restore(api,date,sn) });
  }

  /* 1 · ответ на «Какой именно?» */
  function pick(a,S,api){
    var k=S.ask, q=k&&k.q; if(!k||k.kind!=='pick'||S.pend[0]!==q) return null;
    var l=q.line, i=a.n==='last'?Math.min(3,l.alts.length)-1:a.n-1, fid=l.alts[i];
    if(!fid||i>2) return api.p('Такого варианта нет. Назови «первый», «второй» или «третий».');
    if(S.pend.length!==1||!l.explicit||q.needMeal||q.early||l.portionShare) return api.p('Скажи «первый», «второй» или «третий» — или нажми на вариант.');
    return api.tapDo(S,'pick',k.id,String(i))||api.p('Записал: '+esc(FOODS[fid]?FOODS[fid].n:'продукт')+'.');
  }
  function pickOther(S,api){
    var k=S.ask; if(!k||k.kind!=='pick') return null;
    return api.p('Назови продукт точнее — с жирностью или способом: «творог 5 %», «курица варёная». Найти в базе руками — лупа в строке продукта.');
  }

  /* 2 · способ приготовления, вариант, часть туши, жирность */
  function byWords(list,to){
    var G=[[/сыр|свеж/,/сыр|свеж|без обработ/],[/вар/,/вар/],[/жар/,/жар/],[/туш/,/туш/],[/запеч|духов/,/запеч|духовк/],[/грил/,/грил/],[/(^| )пар/,/(^| )пар/],[/копч/,/копч/]];
    var g=G.filter(function(x){ return x[0].test(to) })[0], ws=to.split(' ').filter(function(w){ return w.length>2 }).map(function(w){ return w.slice(0,4) });
    return list.filter(function(v){ var l=low(v.label); return g?g[1].test(l):ws.length>0&&ws.every(function(w){ return l.indexOf(w)>=0 }) });
  }
  function variant(a,S,api,mode){
    var x=api.findItem(a.name); if(!x) return nf(api,a.name);
    var f=FOODS[x.fid], list=[], F=null;
    if(f&&f.b&&mode==='v'&&typeof blsVariants==='function') list=blsVariants(f.b);
    else if(f&&f.b&&mode!=='v'&&typeof blsFamily==='function'){ F=blsFamily(f.b); if(F&&(mode==='c')===(F.title==='Часть туши')) list=F.list }
    var what=mode==='v'?'способа приготовления':mode==='c'?'части туши':'жирности';
    if(list.length<2) return api.p('У «'+esc(nmOf(x))+'» выбора '+what+' в базе нет. Другой продукт — скажи «замени … на …» или выбери руками в строке.');
    var hit=null, num=parseFloat(String(a.to).replace(',','.'));
    if(mode==='f'&&!isNaN(num)){ var best=null; list.forEach(function(v){ var m=String(v.label).match(/\d+(?:,\d+)?/), val=m?parseFloat(m[0].replace(',','.')):v.fat, d=Math.abs(val-num); if(!best||d<best.d) best={v:v,d:d} }); if(best&&best.d<=0.3) hit=best.v }
    else hit=byWords(list,low(a.to))[0]||null;
    if(!hit) return api.p('Такого у «'+esc(nmOf(x))+'» нет. Есть: '+esc(list.map(function(v){ return low(v.label) }).join(', '))+'.');
    var fid=hit.fid||null;
    if(!fid&&mode!=='v'){ fid='bls:'+hit.code; if(typeof blsUse==='function') blsUse(fid); if(!FOODS[fid]) fid=null }
    if(!fid&&typeof varFid==='function') fid=varFid(hit.code);
    return (fid&&swap(S,api,x,fid,'Поменял'))||api.p('Этот вариант сейчас не открылся. Выбери его руками в строке продукта.');
  }

  /* 3 · масло для жарки — та же пилюля «+ Масло · N г» */
  function oil(a,S,api){
    var O=window.MealBot&&MealBot.oil; if(!O) return null;
    var date=api.curDay(), d=api.day(date), x=null;
    if(a.name){ x=api.findItem(a.name); if(!x) return nf(api,a.name) }
    else { var o=d.items.filter(function(y){ return y.of }).pop(); x=o&&d.items.filter(function(y){ return y.id===o.of })[0]; if(!x) return api.p('Масла для жарки в записях этого дня нет.') }
    if(x.of) x=d.items.filter(function(y){ return y.id===x.of })[0]||x;
    var info=O.info(x,date);
    if(!info) return api.p('У «'+esc(nmOf(x))+'» отметки масла для жарки нет: она есть только у жареного без масла. Масло можно записать отдельным продуктом.');
    if(info.on===a.on) return api.p(a.on?'Масло у «'+esc(nmOf(x))+'» уже отмечено: '+fmt(info.g)+' г.':'Масла для жарки у «'+esc(nmOf(x))+'» и так нет.');
    if(guard()) return signIn(api);
    var ro=O.toggle(date,x); if(!ro) return api.p('Не получилось поставить масло. Попробуй пилюлей в строке записи.');
    api.touch();
    return api.p(ro.on?'Добавил масло для жарки к «'+esc(nmOf(x))+'»: '+fmt(ro.items[0].g)+' г.':'Убрал масло для жарки у «'+esc(nmOf(x))+'».')+
      undoChip(api,S,function(){ var e=api.day(date); if(ro.on) e.items=e.items.filter(function(y){ return ro.items.indexOf(y)<0 });
        else { if(e.items.indexOf(x)<0) return false; ro.items.forEach(function(y){ if(e.items.indexOf(y)<0) e.items.splice(e.items.indexOf(x)+1,0,y) }) } });
  }

  /* 4 · кольцо энергии: съедено, баланс, потрачено */
  function setView(v){ if(RO||!MealData.signedIn()) window.ER_GUEST=v; else { window.ER_GUEST=null; DB.energyView=v; save() } try{ renderDay() }catch(e){} }
  function ring(a,S,api){
    if(typeof erMode!=='function'||typeof intakeSum!=='function') return null;
    var date=api.curDay(), s=intakeSum(api.day(date).items,typeof supplementRows==='function'?supplementRows(date):[]), sp=typeof erSportDay==='function'?erSportDay(date):null;
    var eat=s.k==null?null:Math.round(s.k), spent=sp&&sp.k!=null?Math.round(sp.k):null, t;
    if(a.view==='eat') t=eat==null?'Калории у записей не указаны.':'Съедено <b>'+eat+' ккал</b>.';
    else if(spent==null) t='Потраченного за день пока нет: оно приходит из Happy Sport.'+(sp&&sp.wo!=null?' На тренировках — '+Math.round(sp.wo)+' ккал.':'')+(eat!=null?' Съедено '+eat+' ккал.':'');
    else if(a.view==='spent') t='Потрачено <b>'+spent+' ккал</b>.'+(eat!=null?' Съедено '+eat+' ккал.':'');
    else t=eat==null?'Баланса нет: калории у записей не указаны.':'Баланс <b>'+(eat-spent>0?'+':eat-spent<0?'−':'')+Math.abs(eat-spent)+' ккал</b>: съедено '+eat+', потрачено '+spent+'.';
    var prev=erMode(); if(prev===a.view) return api.p(t)+'<p class="mlHint">Кольцо в дневнике уже показывает «'+VNAME[a.view]+'».</p>';
    setView(a.view);
    return api.p(t)+'<p class="mlHint">Кольцо в дневнике переключил на «'+VNAME[a.view]+'».</p>'+undoChip(api,S,function(){ setView(prev) });
  }

  /* 5 и 6 · количество и мера записи */
  function qty(a,S,api){
    var x=api.findItem(a.name); if(!x) return nf(api,a.name);
    var f=FOODS[x.fid]; if(!f||suppItem(x)||typeof parsePortion!=='function') return api.p('У «'+esc(nmOf(x))+'» количество пока меняется только руками — в раскрытой строке записи.');
    var r=parsePortion(a.amount,x.fid), units=typeof unitList==='function'?unitList(f,x.u):['г'];
    if(!(r.q>0)) return api.p('Не понял количество. Скажи, например: «исправь грушу на 180 г».');
    if(units.indexOf(r.u)<0) return api.p('У «'+esc(f.n)+'» меры «'+esc(r.u)+'» нет. Есть: '+esc(units.map(function(u){ return u==='г'?'граммы':typeof unitName==='function'?unitName(f,u):u }).join(', '))+'.');
    var g=gramsFor(x.fid,r.q,r.u);
    if(x.q===r.q&&x.u===r.u) return api.p('Так и записано: '+esc(f.n)+' — '+esc(amtShort(x))+'.');
    if(g>3000) return api.p('Получается '+fmt(g)+' г — больше 3 кг. Проверь число и скажи ещё раз.');
    if(guard()) return signIn(api);
    var date=api.curDay(), sn=snap([x]), was=amtShort(x);
    x.q=r.q; x.u=r.u; x.g=g; delete x.tap; delete x.approx; api.touch();
    return api.p('Поправил (было '+esc(was)+'):')+rows([x])+undoChip(api,S,function(){ return restore(api,date,sn) });
  }

  /* 7 · замена продукта: один найден — меняю, несколько — кнопки */
  function replace(a,S,api){
    var x=api.findItem(a.name); if(!x) return null;
    var r=null; try{ r=window.MealBot&&MealBot.foodOf?MealBot.foodOf(a.to):null }catch(e){}
    if(!r) return null;
    if(r.fid) return swap(S,api,x,r.fid,'Заменил');
    var ids=r.alts.map(function(id){ return api.ready?api.ready(id):id }).filter(function(id,i,l){ return l.indexOf(id)===i });   // мясо и рыба в чате — готовые (Астамур, 23.12.2026)
    return api.p('На что заменить «'+esc(nmOf(x))+'»?')+api.chips(ids.map(function(id){ return ['more:m1:rep:'+x.id+':'+id,FOODS[id].n] }));
  }

  /* 8 · время записи или всего приёма — mlStamp, с проверкой порядка приёмов */
  function time(a,S,api){
    var t=typeof mlNormTime==='function'?mlNormTime(a.time):null; if(!t) return null;
    var date=api.curDay(), s0=secOf(api,a.name), list, k, head, note='';
    if(s0){ k=s0.k; list=inSec(api,k); if(!list.length) return api.p('В «'+esc(s0.t)+'» за этот день записей нет.'); head='Поставил «'+esc(s0.t)+'» время '+t+':';
      try{ if(supplementRows(date,k).length) note='<p class="mlHint">Время добавок в этом приёме — пока только руками.</p>' }catch(e){} }
    else { var x=api.findItem(a.name); if(!x) return nf(api,a.name); list=[x]; k=x.sec; head='Поставил время '+t+':' }
    var bad=''; try{ bad=moveProblem(k,list.map(function(y){ return y.id }),null,t) }catch(e){}
    if(bad) return api.p(esc(bad));
    if(list.every(function(y){ return y.t===t })) return api.p('Время и так '+t+'.');
    if(guard()) return signIn(api);
    var sn=snap(list); mlStamp(list,t); api.touch();
    return api.p(head)+rows(list)+note+undoChip(api,S,function(){ return restore(api,date,sn) });
  }

  /* 9 · удалить весь приём — как «Выбрать» → все → «Удалить выбранное» */
  function delMeal(a,S,api){
    var s0=secOf(api,a.meal); if(!s0) return null;
    var date=api.curDay(), d=api.day(date), list=inSec(api,s0.k);
    if(!list.length) return api.p('В «'+esc(s0.t)+'» за этот день записей нет.');
    if(guard()) return signIn(api);
    var kept=d.items.slice(); d.items=d.items.filter(function(y){ return list.indexOf(y)<0 }); api.touch();
    var sup=0; try{ sup=supplementRows(date,s0.k).length }catch(e){}
    return api.p('Удалил из «'+esc(s0.t)+'» записей: '+list.length+'.')+rows(list)+(sup?'<p class="mlHint">Добавки в этом приёме остались: их убирают в разделе БАДов.</p>':'')+
      undoChip(api,S,function(){ var e=api.day(date); e.items=kept.concat(e.items.filter(function(y){ return kept.indexOf(y)<0 })) },true);
  }

  /* 10 · «верни, что удалил», «отмени последнее действие» */
  function runAct(S,api){ var u=S.m1u, fn=u&&S.acts&&S.acts[u.i]; if(!fn) return null; S.acts[u.i]=null; S.m1u=null; return api.p(fn()?'Вернул как было.':'Вернуть уже не получится: запись с тех пор изменилась.') }
  function lastCommit(S,test){ var L=S.commits||[]; for(var i=L.length-1;i>=0;i--) if(!L[i].undone&&test(L[i])) return L[i]; return null }
  function undoLast(a,S,api){
    var u=S.m1u, mine=u&&S.acts&&S.acts[u.i]&&(S.commits||[]).length===u.c, c;
    if(a.what==='del'){
      if(mine&&u.del) return runAct(S,api);
      c=lastCommit(S,function(c){ return c.del&&c.del.length&&!(c.add&&c.add.length) });
      if(!c) return api.p('В этом разговоре я ничего не удалял. Удалённое руками возвращает кнопка «Вернуть» во всплывающем сообщении — пока только она.');
      if(guard()) return signIn(api);
      if(!api.undo(S,c)) return api.p('Не получилось вернуть.');
      return api.p('Вернул: '+esc(c.del.map(function(d){ var f=FOODS[d.item.fid]; return f?f.n:'запись' }).join(', '))+'.');
    }
    if(mine) return runAct(S,api);
    c=lastCommit(S,function(){ return true });
    if(!c) return api.p('Отменять нечего: в этом разговоре я ещё ничего не менял. Сделанное руками отменяет кнопка во всплывающем сообщении.');
    if(guard()) return signIn(api);
    return api.undo(S,c)?api.p(esc(c.msg||'Отменил последнее действие.')):api.p('Не получилось отменить.');
  }

  function run(a,chat,S,raw,api){
    if(!a||typeof FOODS==='undefined'||typeof DB==='undefined') return null;
    switch(a.kind){
      case 'm1_pick': return pick(a,S,api);
      case 'm1_pick_other': return pickOther(S,api);
      case 'm1_variant': return variant(a,S,api,'v');
      case 'm1_cut': return variant(a,S,api,'c');
      case 'm1_fat': return variant(a,S,api,'f');
      case 'm1_oil': return oil(a,S,api);
      case 'm1_ring': return ring(a,S,api);
      case 'm1_qty': case 'm1_unit': return qty(a,S,api);
      case 'm1_replace': return replace(a,S,api);
      case 'm1_time': return time(a,S,api);
      case 'm1_del_meal': return delMeal(a,S,api);
      case 'm1_undo': return undoLast(a,S,api);
    }
    return null;
  }
  /* кнопки more:m1:rep:<id записи>:<id продукта> */
  function tap(chat,S,a,api){
    if(a[2]!=='rep') return null;
    var x=api.day(api.curDay()).items.filter(function(y){ return y.id===a[3] })[0];
    if(!x) return api.p('Этой записи уже нет.');
    return swap(S,api,x,a.slice(4).join(':'),'Заменил')||api.p('Этот продукт сейчас не открылся. Замени руками — лупой в строке.');
  }
  var M={id:'m1',match:match,run:run,tap:tap};
  /* Стык с основным ботом (Claude, 19.12.2026, сверка с фразами сценариев Meal): основной бот уже сам правит то, что записал
     в этом чате, другие дни («вчера», «три дня назад»), «удали весь ужин», ответ «Другое» и цели — это ему.
     Модуль берёт правку только записей, сделанных руками или до перезагрузки. */
  var match0=M.match, run0=M.run;
  M.match=function(text){
    var a=match0(text); if(!a) return null;
    var t=String(text||'').toLowerCase().replace(/ё/g,'е');
    if(a.kind==='m1_del_meal'||a.kind==='m1_pick_other') return null;
    if(/(^|\s)(вчера\S*|позавчера\S*|назад|цел\S*)(\s|$)/.test(t)) return null;
    return a;
  };
  M.run=function(a,chat,S,raw,api){
    if(/^m1_(qty|unit|replace)$/.test(a.kind)&&api.findItem){
      var x=null; try{ x=api.findItem(a.name) }catch(e){}
      var mine=x&&(S.commits||[]).some(function(c){ return !c.undone&&(c.add||[]).some(function(ad){ return ad.item===x||(ad.item&&x.id&&ad.item.id===x.id) }) });
      if(mine) return null;
    }
    return run0(a,chat,S,raw,api);
  };
  if(typeof window!=='undefined') (window.MealBotMore=window.MealBotMore||[]).push(M);
  if(typeof module!=='undefined') module.exports=M;
})();
