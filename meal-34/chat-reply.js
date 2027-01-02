/* Чат Meal: ответ на сообщение (Астамур, 24.12.2026 и 01.01.2027: «чтобы было понятно, о чём мы спрашиваем»), как в Day и Sport.
   Подержал сообщение или потянул вправо — фраза относится к нему, а не к последней записи. Вид и жесты — общий
   shared/happy-chat-select.js (подключён в chat-gestures.js), здесь только смысл ответа:
   · каждое сообщение помнит, что по нему записано (META: items), какой вопрос в нём задан (ask) и какие правки сделаны (cids);
   · слова разбирает тот же бот, что и без цитаты: выбранная запись на время разбора становится последней (focus), другой открытый вопрос
     отложен и ждёт дальше;
   · записи уже нет — бот так и говорит и новую не заводит; беда в словах — как всегда, раньше всего. */
window.MealReply=(function(){
'use strict';
var Q={gone:'Этой записи уже нет. Ничего не изменил.',none:'У этого сообщения нет записи. Ничего не изменил.',closed:'Этот вопрос уже закрыт. Ничего не записал.',
  which:'О какой записи речь?',later:'После этого запись уже менялась. Ничего не изменил.'};
var NUMS='ноль|один|одна|два|две|три|четыре|пять|шесть|семь|восемь|девять|десять|пятнадцать|двадцать|тридцать|сорок|пятьдесят|шестьдесят|семьдесят|восемьдесят|девяносто|сто|двести|триста|четыреста|пятьсот|полтора|полторы|половин[ау]|пол';
var BARE=/^(?:нет )?(?:удали|удалить|убери|убрать|сотри|стереть|вычеркни|отмени|отменить|отмена)(?: (?:это|эту|этот|эти|его|ее|их|все|всё|запись|записи|из дневника|пожалуйста))*$|^(?:нет )?(?:я )?(?:это |этого |его |ее )?(?:я )?не (?:ела?|пила?|съела?|выпила?)(?: (?:это|этого|его|ее))?$/;
var BACK=/^(?:нет )?(?:отмени|отменить|отмена|верни|вернуть|откати)(?: (?:это|эту|этот|его|ее|их|все|как было|обратно|назад|запись|удаление|исправление|правку|пожалуйста))*$/;
var AMOUNT=new RegExp('^(?:(?:\\d+(?:[.,]\\d+)?|'+NUMS+')\\s*)+(?:г|гр|грамм\\S*|мл|миллилитр\\S*|кг|л|литр\\S*|шт\\S*|штук\\S*|порци\\S*|тарел\\S*|чаш\\S*|стакан\\S*|ломт\\S*|куск\\S*|ложк\\S*)?$');
var FIX=/^(?:нет|не|неа|ой|точнее|вернее|исправь|поправь|замени|поменяй|там было|было|это был[аои]?|ошиб\S*)(?= |$)/;
var TOUCH=/^(?:(?:это|он|она|оно|я) )?(?:был[аои]? |съела? |ела? )?(?:на|в|во|вчера|позавчера|утром|днем|вечером|ночью) ?(?:(?:завтрак|обед|ужин|перекус|час|полдень|полночь|утра|дня|вечера|ночи|\d\S*) ?)*$|не доел|половин|остал/;
var ASKS=/\?\s*$|^\s*(?:а\s+)?(?:сколько|как|какой|какая|какие|какую|когда|чем|что|почему|зачем|можно|покажи|хватит|где)(?=\s|$)/i;
var PRON=/(^|\s)(?:в н[её]м|в ней|в них|в этом|в этой|его|ее|её|их|это|этого|этот|эту|эта|он|она|оно|они|там)(?=\s|$)/gi;
var row=null, tapped=null;                     // цитата над полем
function plain(t){ return String(t||'').toLowerCase().replace(/ё/g,'е').replace(/[.!?…,;:«»"]+(?=\s|$)/g,' ').replace(/,\s/g,' ').replace(/\s+/g,' ').trim() }
function p(t){ return '<p>'+t+'</p>' }
function S(){ return MealBot.state(D) }
function metas(){ return D.replyMeta||(D.replyMeta={}) }
function metaOf(id){ var M=metas(); return M[id]||(M[id]={items:[],cids:[],ask:null,q:null}) }

/* ── что сделало сообщение: сверяем дневник до и после него ── */
function dates(){ var all=Object.keys(DB.days||{}).sort().slice(-15); if(all.indexOf(curDate)<0) all.push(curDate); return all }
function sig(x){ return [x.fid,x.q,x.u,x.g,x.t||'',x.sec].join('|') }
function shot(){ var o={}; dates().forEach(function(d){ ((DB.days[d]||{}).items||[]).forEach(function(x){ o[x.id]=d+'|'+sig(x) }) }); return o }
function base(){ if(D.kind==='meal'&&MealBot.on()){ D.replyShot=shot(); D.replyCut=S().seq } }
/* зовётся перед каждой отрисовкой переписки */
function note(){
  if(D.kind!=='meal'||typeof MealBot==='undefined'||!MealBot.on()||typeof DB==='undefined') return;
  var seen=D.replySeen||(D.replySeen={}), fresh=null, s=S();
  D.msgs.forEach(function(m){ if(m.who!=='bot'||m.id==null||m.kind==='past') return; var h=m.kind+(m.html||''); if(seen[m.id]!==h){ seen[m.id]=h; fresh=m } });
  if(!fresh) return;
  var was=D.replyShot, now=shot(), M=metaOf(fresh.id);
  if(was) Object.keys(now).forEach(function(id){ if(was[id]!==now[id]&&!M.items.some(function(x){ return x.id===id })) M.items.push({id:id,was:was[id]||null}) });
  M.items.forEach(function(x){ if(now[x.id]) x.sig=now[x.id] });
  s.commits.forEach(function(c){ var n=+String(c.id).slice(1); if(n>(D.replyCut||0)&&M.cids.indexOf(c.id)<0) M.cids.push(c.id) });
  D.replyShot=now; D.replyCut=s.seq;
  var a=s.ask; if(a&&a.q&&!D.msgs.some(function(m){ var x=m.id!=null&&metas()[m.id]; return x&&x.ask&&x.ask.q===a.q&&x.ask.id===a.id })) M.ask={id:a.id,kind:a.kind,q:a.q,copy:structuredClone(a.q)};
  if(s.q) M.q=s.q;
}

/* ── сообщения на экране ── */
function box(){ return document.getElementById('mlChat') }
function mine(r){ return r.classList.contains('me') }
function around(r){ var out=[r]; if(mine(r)) for(var b=(out=[],r.nextElementSibling);b&&!(b.classList.contains('mlMsg')&&mine(b));b=b.nextElementSibling) if(b.classList.contains('mlMsg')) out.push(b); return out }
function msgOf(r){ var id=r.getAttribute('data-mid'); return id&&D.msgs.filter(function(m){ return String(m.id)===id })[0]||null }
/* записи сообщения: по памяти, по его строкам (номер действия внутри), после перезагрузки — по data-rec */
function itemsOf(r){
  var M=metas()[r.getAttribute('data-mid')], m=msgOf(r), ids=M?M.items.map(function(x){ return x.id }):[], html=m&&m.html||'', s=S();
  (html.match(/data-(?:food-receipt|chat-foods)="(c\d+)"/g)||[]).concat(M?M.cids.map(function(c){ return '"'+c+'"' }):[]).forEach(function(z){ var id=/"(.+)"/.exec(z)[1];
    s.commits.forEach(function(c){ if(c.id===id) c.add.forEach(function(a){ ids.push(a.item.id) }) }) });
  (html.match(/data-phrase-(?:list|part)="(m\d+)"/g)||[]).forEach(function(z){ var id=/"(.+)"/.exec(z)[1]; s.commits.forEach(function(c){ c.add.forEach(function(a){ if(a.en&&a.en.phraseId===id) ids.push(a.item.id) }) }) });
  (r.getAttribute('data-rec')||'').split(',').forEach(function(x){ if(x) ids.push(x) });
  return ids.filter(function(x,i){ return ids.indexOf(x)===i });
}
function rec(r){ return itemsOf(r).join(',') }   // для переписки после перезагрузки (chatKeep)
function find(id){ var all=Object.keys(DB.days||{}); for(var i=all.length-1;i>=0;i--){ var x=((DB.days[all[i]]||{}).items||[]).filter(function(y){ return y.id===id })[0]; if(x) return {date:all[i],item:x} } return null }
function name(x){ var f=MealProducts.forItem(x,FOODS,DB)||FOODS[x.fid]; return f?f.n:'Запись' }
function text(r){
  var b=r.querySelector('.mlB'); if(!b) return '';
  if(b.querySelector('img')) return 'Фото';
  var live=mine(r)?[]:itemsOf(r).map(find).filter(function(f){ return f&&!f.item.of });   // запись — названием и весом, без итогов и времени
  if(live.length) return live.map(function(f){ return name(f.item)+' '+amtShort(f.item) }).join(', ');
  var c=b.cloneNode(true); c.querySelectorAll('.hcsRef,.k,.mbChips,.mlHint,svg,input,.draftTrashRail,button:not(.mlHead),[data-hcs-skip]').forEach(function(x){ x.remove() });
  c.querySelectorAll('p,div,li,b,small,span').forEach(function(x){ x.append(' ') });
  return c.textContent.replace(/\s+([.,:;?!])/g,'$1').replace(/\s+/g,' ').trim();
}
function openAsk(M){ var a=M&&M.ask, s=S(); return a&&(s.ask&&s.ask.q===a.q||s.pend.indexOf(a.q)>=0)?a:null }
function title(r){ var M=metas()[r.getAttribute('data-mid')]; return mine(r)?'Ответ себе':M&&M.ask?'Ответ на вопрос':itemsOf(r).length?'Про эту запись':'Ответ Amurio Meal' }
/* готовые ответы вопроса, который ещё ждёт */
function options(r){
  var a=!mine(r)&&openAsk(metas()[r.getAttribute('data-mid')]); if(!a) return [];
  return [].map.call(r.querySelectorAll('[data-bot]'),function(b){ return [b.getAttribute('data-bot'),b.textContent.trim()] }).filter(function(x){ return x[0].split(':')[1]===a.id&&x[1] })
    .map(function(x){ return {name:x[1],run:function(){
      var ref={id:key(r),who:'Amurio Meal',text:text(r)}, n=D.msgs.length; MealChatGestures.quote(null);
      aside(a,function(){ MealBot.tap(x[0],x[1]) });
      var m=D.msgs.slice(n).filter(function(y){ return y.who==='me' })[0]; if(m){ m.ref=ref; renderChat() } }} });
}
function key(r){ return r.hasAttribute('data-mid')?r.getAttribute('data-mid'):'p:'+[].indexOf.call(box().querySelectorAll('.mlMsg.past'),r) }
function rowBy(k){ k=String(k); return k.indexOf('p:')===0?box().querySelectorAll('.mlMsg.past')[+k.slice(2)]||null:[].filter.call(box().querySelectorAll('.mlMsg[data-mid]'),function(r){ return r.getAttribute('data-mid')===k })[0]||null }

/* цитата уходит вместе с сообщением */
function take(m){
  if(D.kind!=='meal') return m;
  if(row&&row.isConnected){ m.ref={id:key(row),who:mine(row)?'Ты':'Amurio Meal',text:text(row)}; MealChatGestures.quote(null) }
  else if(D.replyFollow&&FIX.test(plain(m.text))&&!S().ask&&!S().pend.length&&rowBy(D.replyFollow)) m.about=D.replyFollow;   // «нет, 70» сразу после ответа с цитатой — о той же записи
  D.replyFollow=null; return m;
}
function block(ref){ return '<button type="button" class="hcsRef" data-ref="'+escH(ref.id)+'"><b>'+escH(ref.who)+'</b><span>'+escH(ref.text)+'</span></button>' }

/* ── ответ ── */
/* выбранный вопрос — единственный на время ответа; другие ждут дальше */
function aside(a,run){
  var s=S(), ask=s.ask, pend=s.pend.slice(), rest={offer:s.offer,steps:s.steps};
  s.offer=s.steps=null; s.pend=a?[a.q]:[]; s.ask=a?{id:a.id,kind:a.kind,q:a.q}:null;
  try{ return run() } finally {
    var others=pend.filter(function(q){ return !a||q!==a.q }), mineNow=s.pend.filter(function(q){ return others.indexOf(q)<0 });
    s.pend=mineNow.concat(others);
    if(!s.ask&&ask&&others.indexOf(ask.q)>=0) s.ask=ask;
    if(s.ask&&s.pend[0]!==s.ask.q&&s.pend.indexOf(s.ask.q)>0) s.pend.unshift(s.pend.splice(s.pend.indexOf(s.ask.q),1)[0]);
    if(!s.offer) s.offer=rest.offer; if(!s.steps) s.steps=rest.steps;
  }
}
function adOf(id){
  var f=find(id), s=S(); if(!f) return null;
  for(var i=s.commits.length-1;i>=0;i--){ var c=s.commits[i], a=!c.undone&&c.add.filter(function(y){ return y.item===f.item })[0]; if(a) return {c:c,a:a} }
  var x=f.item, c2={id:'c'+(++s.seq),undone:false,turn:0,add:[{date:f.date,item:x,line:{fid:x.fid,q:x.q,u:x.u,g:x.g,name:'',raw:x.said||'',alts:[x.fid]},en:{date:f.date,sec:x.sec,t:x.t}}]};   // запись из переписки до перезагрузки
  s.commits.unshift(c2); return {c:c2,a:c2.add[0]};
}
/* блюдо по частям и его масло — одна запись */
function groups(ids){
  var out=[], list=ids.map(adOf).filter(Boolean);
  list.forEach(function(x){
    var k=x.a.line&&x.a.line.comp&&x.a.line.comp.key, of=x.a.item.of;
    var g=out.filter(function(y){ return y.c===x.c&&(k&&y.k===k||of&&y.list.some(function(z){ return z.item.id===of })) })[0];
    if(g) g.list.push(x.a); else if(!of||!list.some(function(z){ return z.a.item.id===of })) out.push({c:x.c,k:k,list:[x.a]});
    else out.push({c:x.c,k:k,list:[x.a]});
  });
  return out;
}
function label(g){ return g.list.filter(function(a){ return !a.item.of }).map(function(a){ return name(a.item) }).join(' и ')||name(g.list[0].item) }
/* выбранная запись — последняя и только что сделанная */
function focus(g,run){
  var s=S(), was=s.commits, at=g.c.at, turn=g.c.turn, cp=s.cpLast, all=g.c.add.filter(function(a){ return find(a.item.id) }), whole=g.list.length>=all.length, c=g.c;
  if(!whole) c={id:g.c.id,add:g.list.slice(),undone:false};
  c.at=Date.now(); c.turn=s.turn||0; if(cp&&cp.commit!==c) s.cpLast=null;
  var line=s.commits=was.filter(function(x){ return x!==g.c }).concat(c), n=line.length;
  try{ return run() } finally {
    if(whole){ c.turn=turn; if(at) c.at=at; else delete c.at } else if(c.undone) g.c.add=g.c.add.filter(function(a){ return c.add.indexOf(a)<0 });
    s.commits=was.concat(s.commits.slice(n).filter(function(x){ return was.indexOf(x)<0 }));
    if(!s.cpLast&&cp&&!cp.commit.undone&&cp.commit!==c) s.cpLast=cp;
  }
}
function trouble(t){ var K=window.HappyKnowledge; return !!(K&&(K.crisis&&K.crisis(t)||K.trouble&&K.trouble(t))) }
function words(t){ return plain(t).split(' ').filter(function(w){ return w.length>=3&&!/^(?:нет|это|был\S*|там|грам\S*|удали|убери|отмени)$/.test(w) }) }
function named(t,g){ var ws=words(t); return g.list.some(function(a){ var n=plain(name(a.item)+' '+(a.item.said||'')).split(/[ ,()]+/); return ws.some(function(w){ return n.some(function(z){ return z.length>=3&&z.slice(0,Math.max(3,Math.min(w.length,z.length)-2))===w.slice(0,Math.max(3,Math.min(w.length,z.length)-2)) }) }) }) }
function about(g,t,m,go){
  var x=g.list[0].item, q=plain(t);
  if(BARE.test(q)) return MealBot.api.removeItems(S(),g.list.map(function(a){ return a.item }).concat(kids(g.list)));
  if(AMOUNT.test(q)) return focus(g,function(){ return go(Object.assign({},m,{text:'нет, '+t})) });
  if(ASKS.test(t)&&!named(t,g)){
    S().q={kind:'info',parts:[name(x)],key:'all',fid:x.fid,grams:x.g};   // «а белка?», «сколько калорий?» — об этом продукте
    PRON.lastIndex=0; var has=PRON.test(t); PRON.lastIndex=0;
    if(has||!/^а\s/i.test(t)) m=Object.assign({},m,{text:ask(t,g,x)});
  }
  return focus(g,function(){ return go(m) });
}
function kids(list){ var out=[]; list.forEach(function(a){ var f=find(a.item.id); if(f) DB.days[f.date].items.forEach(function(y){ if(y.of===a.item.id&&!list.some(function(z){ return z.item===y })&&out.indexOf(y)<0) out.push(y) }) }); return out }
function ask(t,g,x){
  var n=name(x).replace(/\([^)]*\)/g,' ').replace(/,/g,' ').replace(/\s+/g,' ').trim().toLowerCase(), b=t.replace(/[?.!]+\s*$/,'').replace(/^\s*а\s+/i,'').replace(PRON,'$1').replace(/\s+/g,' ').trim(), w=x.u==='г'?Math.round(x.q)+' г ':'';
  return /^сколько (?!раз|хранить|варить|жарить)/i.test(b)?b+' в '+w+n+'?':b+' '+n+'?';
}
function answer(m,go){
  if(D.kind!=='meal') return go(m);
  base();
  var id=m.ref?m.ref.id:m.about, r=id!=null&&typeof m.text==='string'?rowBy(id):null; if(!r) return go(m);
  var h=reply(m,r,go);
  D.replyNext=m.id; return typeof h==='string'?h.replace('Удалил последнюю запись:','Удалил:'):h;
}
function reply(m,r,go){
  var t=m.text, q=plain(t), s=S(), boxes=around(r), Ms=boxes.map(function(b){ return metas()[b.getAttribute('data-mid')] }).filter(Boolean);
  if(trouble(t)) return go(m);
  var ids=[]; boxes.forEach(function(b){ itemsOf(b).forEach(function(x){ if(ids.indexOf(x)<0) ids.push(x) }) });
  var live=ids.filter(find), a=Ms.map(openAsk).filter(Boolean)[0]||null, shutQ=!a&&Ms.map(function(M){ return M.ask }).filter(Boolean)[0]||null;
  /* вопрос бота: ответ идёт в него; пропущенный и отменённый снова принимает ответ */
  if(a&&!BARE.test(q)&&!(live.length&&FIX.test(q))) return aside(a,function(){ return go(m) });
  if(shutQ&&!live.length&&!BARE.test(q)&&!BACK.test(q)&&!FIX.test(q)&&!ASKS.test(t)){
    var l=shutQ.q.line, still=l&&s.commits.some(function(x){ return !x.undone&&x.add.some(function(y){ return (y.line===l||l.id&&y.line&&y.line.id===l.id)&&find(y.item.id) }) });
    if(!still){ shutQ.q=structuredClone(shutQ.copy); return aside(shutQ,function(){ return go(m) }) }
    if(!mine(r)&&AMOUNT.test(q)) return p(Q.closed);
  } else if(shutQ&&!mine(r)&&AMOUNT.test(q)) return p(Q.closed);
  /* «верни», «отмени» под поправкой или удалением */
  var cs=s.commits.filter(function(c){ return !c.undone&&(c.revert||(c.del||[]).length)&&Ms.some(function(M){ return M.cids.indexOf(c.id)>=0 }) });
  if(BACK.test(q)&&cs.length){
    var c=cs[cs.length-1], moved=Ms.some(function(M){ return M.items.some(function(x){ var f=find(x.id); return x.was&&x.sig&&f&&f.date+'|'+sig(f.item)!==x.sig }) });
    if(moved) return p(Q.later);
    return MealBot.api.undo(s,c)?p(escH(c.msg||'Вернул запись.')):p(Q.gone);
  }
  if(!live.length){
    if(BARE.test(q)||BACK.test(q)||AMOUNT.test(q)||FIX.test(q)||TOUCH.test(q)) return p(ids.length||cs.length?Q.gone:Q.none);
    if(Ms[0]&&Ms[0].q) s.q=Ms[0].q;   // «а железа?» — о том же, что и ответ в цитате
    return aside(null,function(){ return go(m) });
  }
  var gs=groups(live), g=gs.length===1?gs[0]:null;
  if(!g){ var hit=gs.filter(function(x){ return named(t,x) }); if(hit.length===1) g=hit[0]; else if(hit.length>1) return aside(null,function(){ return go(m) }) }
  if(!g&&TOUCH.test(q)&&!/не доел|половин|остал/.test(q)&&gs.every(function(x){ return x.c===gs[0].c })) g={c:gs[0].c,list:[].concat.apply([],gs.map(function(x){ return x.list }))};   // «это было вчера», «на ужин» — о всей фразе
  if(!g&&BARE.test(q)&&/(?:^| )(?:все|их|записи)(?= |$)/.test(q)) return MealBot.api.removeItems(s,live.map(function(x){ return find(x).item }));
  if(!g&&!(BARE.test(q)||AMOUNT.test(q)||FIX.test(q)||TOUCH.test(q)||ASKS.test(t))) return aside(null,function(){ return go(m) });
  if(!g){ s.replyWhich={text:t,gs:gs}; return p(Q.which)+MealBot.api.chips(gs.map(function(x,i){ return ['replyto:'+i,label(x)] })) }
  return aside(null,function(){ return about(g,t,m,go) });
}
/* «О какой записи речь?» — нажали запись */
function pick(chat,i){
  var s=S(), w=s.replyWhich, g=w&&w.gs[i]; if(!g) return p(Q.closed);
  s.replyWhich=null; base(); g.list=g.list.filter(function(a){ return find(a.item.id) }); if(!g.list.length) return p(Q.gone);
  return aside(null,function(){ return about(g,w.text,{id:'m'+(++chat.seq),who:'me',kind:'text',text:w.text},function(m){ return MealBot.reply(chat,m) }) });
}
/* ответ на экране: следующее «нет, 70» — о нём же */
function rendered(){ if(!D.replyNext) return; var i=D.msgs.map(function(m){ return m.id }).indexOf(D.replyNext), b=i>=0&&D.msgs[i+1]; if(b&&b.kind!=='typing'){ if(metas()[b.id]&&metas()[b.id].items.length) D.replyFollow=b.id; D.replyNext=null } }
return {note:note,rendered:rendered,take:take,block:block,answer:answer,pick:pick,rec:rec,key:key,rowBy:rowBy,
  reply:{on:function(){ return D.kind==='meal'&&typeof MealBot!=='undefined'&&MealBot.on() },mine:mine,title:title,text:text,options:options,change:function(r){ row=r }}};
})();
