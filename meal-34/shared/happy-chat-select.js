/* Общий выбор сообщений в чате (Астамур 21.12.2026: «то же самое в Sport и Day — удалить и скопировать», «сперва в дизайн-систему»,
   «убрать шапку и сделать так, как в Meal»). Поведение как у чата Meal (meal-34/chat-gestures.js), дизайн-система, раздел «Чат»:
   · потянул переписку влево — сообщения уезжают на --happy-size-chat-time, справа время (ставится, когда сообщение появилось);
   · подержал сообщение 0,45 с (на компьютере — правая кнопка) — выбор (в чате с ответом — через меню, ниже): кружки у всех сообщений, подержанное отмечено;
     сверху «Очистить переписку» и «Готово», внизу вместо строки ввода капсула: «Копировать» слева, «Выбрано: N»,
     «Выбрать всё» («Снять выбор», когда отмечено всё) и корзина справа;
   · «Копировать» — текст выбранных по порядку, между ними пустая строка, выбор закрывается;
   · корзина убирает сообщения только из переписки (записи в приложении остаются), короткое сообщение с «Вернуть»;
   · из выбора выходят, ничего не удаляя (Астамур 23.12.2026): «Готово», снята последняя галочка или провёл слева направо.
     Был виден конец переписки — он и остаётся над строкой ввода.
   Ответ на сообщение (Астамур 24.12.2026: «либо ответить, либо выбрать несколько») — если чат передал reply:
   · подержал сообщение (на компьютере — правая кнопка) — меню из двух строк: «Ответить» и «Выбрать несколько»;
     фон не темнеет, остальные сообщения бледнеют; «Копировать» и корзина — внутри выбора;
   · потянул сообщение вправо на --happy-size-chat-time — сразу ответ; от самого края экрана — жест телефона «назад»;
   · цитата встаёт над полем внутри строки ввода, нажал на неё — переписка едет к исходному сообщению, крестик её снимает.
   Подключение: HappyChatSelect.attach({
     thread,            переписка (прокручивается)
     host,              лист чата: туда встаёт строка «Очистить переписку · Готово»
     bar,               куда встаёт капсула выбора (рядом со строкой ввода)
     hide,              что прятать на время выбора (строка ввода, подсказки) — список элементов или функция
     rows(),            сообщения, которые можно выбрать (приветствие бота — нет)
     extra(row),        что убрать вместе с сообщением (например, строку кнопок под ним)
     skip,              куда нажатие не начинает выбор (кнопки, поля)
     open(),            чат открыт (закрыли — выбор снимается)
     clear(),           «Очистить переписку»
     toast(text, undo)  короткое сообщение с «Вернуть»
     hold(target),      необязательно: за что держать сообщение (облачко, а не пустое место рядом с ним)
     face(row),         необязательно: облачко внутри строки переписки — к нему встаёт меню
     key(row),          необязательно: номер сообщения. Чат, который рисует переписку заново, даёт его и после
                        перерисовки зовёт rendered(): отметки, меню и цитата остаются на своих сообщениях
     remove(rows),      необязательно: убрать сообщения самому (тост с «Вернуть» — тоже сам)
     reply:{            необязательно: ответ на сообщение
       on(),            необязательно: в этом чате сейчас можно отвечать (нет — подержал, и сразу выбор)
       form, field,     строка ввода и поле: цитата встаёт в начало form, курсор — в field
       mine(row),       это сообщение человека
       title(row),      подпись цитаты: «Ответ на вопрос», «Про эту запись»
       text(row),       сообщение одной строкой
       options(row),    ответы вопроса, который ещё ждёт: [{name, run}]
       change(row)      цитата встала (row) или снята (null)
     }
   }) → {stop, on, quote(row) — поставить или снять цитату, block(row, кто) — цитата для отправленного сообщения,
       jump(row) — показать сообщение, rendered() — переписку перерисовали}. Числа — токены дизайн-системы; вид — happy-chat-select.css. */
(function(){
'use strict';
if(window.HappyChatSelect) return;
var HOLD=450, MOVE=8, EDGE=24;   // EDGE — от левого края экрана жест телефона «назад»
var COPY='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-7A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8"/></svg>';
var BIN='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 7h15M9.5 7V4.8h5V7M6.5 7l.9 12.2a1.6 1.6 0 0 0 1.6 1.5h6a1.6 1.6 0 0 0 1.6-1.5L17.5 7M10 11v6M14 11v6"/></svg>';
var REPLY='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 6L4.5 11.5 10 17"/><path d="M5 11.5h8a6 6 0 0 1 6 6V19"/></svg>';
var PICK='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M8.3 12.3l2.6 2.6 4.8-5.2"/></svg>';
var CROSS='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>';
function token(name,fallback){ var v=parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)); return v>0?v:fallback }
function hhmm(d){ return ('0'+d.getHours()).slice(-2)+':'+('0'+d.getMinutes()).slice(-2) }
function textOf(el){
  var c=el.cloneNode(true); c.querySelectorAll('button,input,textarea,select,svg,img,[data-hcs-skip]').forEach(function(x){ x.remove() });
  c.style.cssText='position:fixed;left:-9999px;top:0;white-space:pre-line'; document.body.appendChild(c);   // innerText видит переносы только у элемента в странице
  var t=(c.innerText||c.textContent||''); c.remove();
  return t.replace(/[ \t]+\n/g,'\n').replace(/\n{3,}/g,'\n\n').trim();
}
function attach(o){
  var box=o.thread, sel=false, held=false, sx=0, sy=0, mode=null, pid=null, hold=0, back=0;
  var rows=function(){ return (o.rows()||[]).filter(function(r){ return r.parentNode===box||box.contains(r) }) };
  var hide=function(){ return typeof o.hide==='function'?o.hide():(o.hide||[]) };
  var say=function(t,undo){ if(o.toast) o.toast(t,undo) };
  box.classList.add('hcsThread');

  /* время: у каждого нового сообщения — когда оно появилось */
  var stamp=function(){ var t=hhmm(new Date()); rows().forEach(function(r){ if(!r.hasAttribute('data-at')) r.setAttribute('data-at',t) }) };
  stamp(); new MutationObserver(stamp).observe(box,{childList:true});

  /* строка сверху и капсула снизу */
  var head=document.createElement('div'); head.className='hcsHead'; head.hidden=true;
  head.innerHTML='<button type="button" class="hcsText" data-hcs="clear">Очистить переписку</button><button type="button" class="hcsText" data-hcs="done">Готово</button>';
  var bar=document.createElement('div'); bar.className='hcsBar'; bar.hidden=true;
  bar.innerHTML='<button type="button" class="hcsCopy" data-hcs="copy" aria-label="Копировать" disabled>'+COPY+'</button>'+
    '<span class="hcsN">Выбрано: 0</span><button type="button" class="hcsText hcsAll" data-hcs="all" aria-pressed="false">Выбрать всё</button>'+
    '<button type="button" class="hcsBin" data-hcs="del" aria-label="Удалить выбранные" disabled>'+BIN+'</button>';
  (o.host||box.parentNode).classList.add('hcsHost'); (o.host||box.parentNode).appendChild(head); (o.bar||o.host||box.parentNode).appendChild(bar);
  var nEl=bar.querySelector('.hcsN'), copyB=bar.querySelector('[data-hcs="copy"]'), delB=bar.querySelector('[data-hcs="del"]'), allB=bar.querySelector('[data-hcs="all"]');

  /* свайп влево — время */
  var setSwipe=function(d){ box.style.setProperty('--chat-swipe',d+'px') };
  var release=function(){ box.classList.remove('hcsDrag'); setSwipe(0); clearTimeout(back);
    back=setTimeout(function(){ if(mode!=='swipe'){ box.classList.remove('hcsTimes'); box.style.removeProperty('--chat-swipe') } },260) };
  /* время встаёт у правого края переписки, как в Meal: каждому сообщению — его расстояние до края */
  var edge=function(){ var b=box.getBoundingClientRect(), pr=parseFloat(getComputedStyle(box).paddingRight)||0;
    rows().forEach(function(r){ r.style.setProperty('--hcs-gap',Math.max(0,Math.round(b.right-pr-r.getBoundingClientRect().right))+'px') }) };
  var rowOf=function(t){ var rs=rows(); for(var e=t;e&&e!==box;e=e.parentNode) if(rs.indexOf(e)>=0) return e; return null };
  var skip=function(t){ return !!(t.closest&&t.closest(o.skip||'button,a,input,textarea,select,label')) };
  box.addEventListener('pointerdown',function(e){
    if(e.pointerType==='mouse'&&e.button!==0) return;
    sx=e.clientX; sy=e.clientY; pid=e.pointerId; mode=null; clearTimeout(hold); held=false;
    if(sel){ mode='sel'; return }
    if(skip(e.target)){ mode='skip'; return }
    var row=rowOf(e.target);
    pull=null;
    if(row&&(!o.hold||o.hold(e.target))) hold=setTimeout(function(){ mode='held'; held=true; begin(row) },HOLD);
  },{passive:true});
  box.addEventListener('pointermove',function(e){
    if(e.pointerId===pid&&mode==='sel'){ var rx=e.clientX-sx; if(rx>=token('--happy-size-chat-time',56)&&rx>Math.abs(e.clientY-sy)*2){ mode='skip'; leave() } return }   // провёл слева направо — выбор закрыт
    if(e.pointerId!==pid||mode&&mode!=='swipe'&&mode!=='pull') return;
    var dx=e.clientX-sx, dy=e.clientY-sy;
    if(!mode){
      if(Math.abs(dx)<MOVE&&Math.abs(dy)<MOVE) return;
      clearTimeout(hold);
      if(dx<0&&Math.abs(dx)>Math.abs(dy)){ mode='swipe'; clearTimeout(back); edge(); box.classList.add('hcsTimes','hcsDrag') }
      else if(can()&&dx>Math.abs(dy)&&sx>=EDGE&&(pull=rowOf(e.target))){ mode='pull'; pull.classList.add('hcsPull','hcsDrag'); pull.appendChild(arrow) }
      else { mode='scroll'; return }
    }
    var max=token('--happy-size-chat-time',56), d=Math.max(0,mode==='pull'?dx:-dx);
    if(mode==='pull'){ far=d>=max; pull.style.setProperty('--hcs-pull',Math.round(d<max?d:max+(d-max)*.25)+'px'); pull.style.setProperty('--hcs-pull-at',Math.min(1,d/max).toFixed(2)); return }
    setSwipe(Math.round(d<max?d:max+(d-max)*.25));
  },{passive:true});
  var end=function(e){ if(e&&e.pointerId!==pid) return; clearTimeout(hold); var was=mode; pid=null; mode=null; if(was==='swipe') release(); if(was==='pull') letGo(far&&e&&e.type==='pointerup') };
  box.addEventListener('pointerup',end); box.addEventListener('pointercancel',end);
  box.addEventListener('contextmenu',function(e){
    var row=rowOf(e.target); if(!row||skip(e.target)||o.hold&&!o.hold(e.target)) return;
    e.preventDefault(); if(sel||held) return; clearTimeout(hold); begin(row);
  });

  /* ответ на сообщение: меню, потянуть вправо, цитата над полем */
  var pull=null, far=false, ref=null, src=null, R=o.reply;
  var keyOf=function(row){ return o.key&&row?o.key(row):null }, refKey=null, srcKey=null, picks=[];
  var make=function(tag,cls,html){ var x=document.createElement(tag); x.className=cls; if(tag==='button') x.type='button'; if(html) x.innerHTML=html; return x };
  var arrow=make('span','hcsArrow',REPLY);
  var letGo=function(yes){
    var row=pull; pull=null; far=false; if(!row) return;
    row.classList.remove('hcsDrag'); row.style.setProperty('--hcs-pull','0px'); row.style.setProperty('--hcs-pull-at','0');
    setTimeout(function(){ if(pull===row) return; row.classList.remove('hcsPull'); row.style.removeProperty('--hcs-pull'); row.style.removeProperty('--hcs-pull-at'); if(arrow.parentNode===row) arrow.remove() },260);
    if(yes) answer(row);
  };
  var can=function(){ return !!R&&(!R.on||R.on()) };
  function begin(row){ if(can()) openMenu(row); else start(row) }
  var veil, menu, bar2, goB, optsEl;
  if(R){
    var hostEl=o.host||box.parentNode;
    veil=make('div','hcsVeil'); veil.hidden=true;
    menu=make('div','hcsMenu','<button type="button" class="hcsReply" role="menuitem">'+REPLY+'<span>Ответить</span></button><button type="button" role="menuitem">'+PICK+'<span>Выбрать несколько</span></button>');
    menu.setAttribute('role','menu'); menu.hidden=true; hostEl.appendChild(veil); hostEl.appendChild(menu);
    bar2=make('div','hcsQuote'); bar2.hidden=true;
    goB=make('button','hcsQuoteGo','<b></b><span></span>');
    var x=make('button','hcsQuoteX',CROSS); x.setAttribute('aria-label','Убрать цитату');
    optsEl=make('div','hcsQuoteOpts'); bar2.append(goB,x,optsEl); R.form.insertBefore(bar2,R.form.firstChild);
    goB.addEventListener('click',function(){ jump(ref) });
    x.addEventListener('click',function(){ quote(null) });
    document.addEventListener('pointerdown',function(e){ held=false; if(src&&!menu.contains(e.target)&&!veil.contains(e.target)) shut() },true);   // нажал мимо чата — меню закрыто
    veil.addEventListener('click',function(){ if(held){ held=false; return } shut() });   // палец, который держал сообщение, отпустили
    veil.addEventListener('contextmenu',function(e){ e.preventDefault() });
    menu.addEventListener('click',function(e){
      var b=e.target.closest('button'), row=src; if(!b||held){ held=false; return } shut();
      if(!row||!row.parentNode) return; if(b.classList.contains('hcsReply')) answer(row); else { quote(null); start(row) }
    });
  }
  var face=function(row){ return o.face&&o.face(row)||row };
  function paint(row){
    rows().forEach(function(r){ r.classList.toggle('hcsOwn',!!R.mine(r)) });
    box.classList.add('hcsFade'); row.classList.add('hcsSrc'); hide().forEach(function(x){ if(x) x.classList.add('hcsDim') });
  }
  function openMenu(row){
    src=row; srcKey=keyOf(row); paint(row);
    veil.hidden=menu.hidden=false; menu.classList.toggle('hcsRight',!!R.mine(row));
    var h=menu.offsetParent.getBoundingClientRect(), r=face(row).getBoundingClientRect(), gap=token('--happy-space-8',8), own=R.mine(row);
    var floor=R.form.getBoundingClientRect().top-gap, y=r.bottom+gap;            // ниже строки ввода меню не встаёт
    if(y+menu.offsetHeight>floor) y=r.top-gap-menu.offsetHeight;
    if(y<gap+token('--happy-size-chat-fade',44)&&r.bottom>h.top) y=Math.min(floor-menu.offsetHeight,Math.max(y,gap+token('--happy-size-chat-fade',44)));   // сообщение выше экрана — меню поверх него
    menu.style.top=Math.round(y-h.top)+'px';
    menu.style.left=own?'auto':Math.round(r.left-h.left)+'px'; menu.style.right=own?Math.round(h.right-r.right)+'px':'auto';
  }
  function shut(){
    if(!src) return;
    src.classList.remove('hcsSrc'); src=null; box.classList.remove('hcsFade'); hide().forEach(function(x){ if(x) x.classList.remove('hcsDim') });
    veil.hidden=menu.hidden=true;
  }
  function answer(row){ quote(row); if(R.field) R.field.focus({preventScroll:true}) }
  function quote(row){
    if(!R||row===ref&&!row) return;
    var end=box.scrollHeight-box.scrollTop-box.clientHeight<8;
    ref=row||null; refKey=keyOf(ref); bar2.hidden=!ref; optsEl.replaceChildren(); optsEl.hidden=true;
    if(ref){
      goB.firstChild.textContent=R.title(ref); goB.lastChild.textContent=R.text(ref);
      var list=R.options&&R.options(ref)||[]; optsEl.hidden=!list.length;
      list.forEach(function(x){ var b=make('button','hcsQuoteOpt'); b.textContent=x.name; b.addEventListener('click',x.run); optsEl.appendChild(b) });
    }
    if(R.change) R.change(ref);
    if(end) requestAnimationFrame(function(){ requestAnimationFrame(function(){ box.scrollTop=box.scrollHeight }) });   // был виден конец переписки — он и остаётся над цитатой
  }
  function jump(row){
    if(!row||!row.isConnected||sel) return;
    var f=face(row); f.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});
    f.classList.add('hcsFlash'); setTimeout(function(){ f.classList.remove('hcsFlash') },900);
  }
  function block(row,who){
    var b=make('button','hcsRef','<b></b><span></span>'); b.firstChild.textContent=who; b.lastChild.textContent=R.text(row);
    b.addEventListener('click',function(){ jump(row) }); return b;
  }

  /* выбор */
  var picked=function(){ return rows().filter(function(r){ return r.classList.contains('hcsPick') }) };
  var count=function(){
    picks=o.key?picked().map(keyOf):picks;
    var n=picked().length, all=rows().length, full=!!all&&n>=all;
    nEl.textContent='Выбрано: '+n; delB.disabled=copyB.disabled=!n; allB.disabled=!all;
    allB.textContent=full?'Снять выбор':'Выбрать всё'; allB.setAttribute('aria-pressed',String(full));
  };
  /* кружок встаёт у левого края переписки, и у своих сообщений справа тоже */
  var place=function(){ var b=box.getBoundingClientRect(), pl=parseFloat(getComputedStyle(box).paddingLeft)||0;
    rows().forEach(function(r){ r.style.setProperty('--hcs-left',Math.max(0,Math.round(r.getBoundingClientRect().left-b.left-pl))+'px') }) };
  var mark=function(on){
    var before=parseFloat(getComputedStyle(box).paddingTop)||0;
    box.classList.toggle('hcsSel',on); document.body.classList.toggle('hcsOn',on);
    rows().forEach(function(r){ r.classList.toggle('hcsRow',on) }); if(on) place();
    var after=parseFloat(getComputedStyle(box).paddingTop)||0;
    if(after!==before) box.scrollTop+=after-before;   // строка сверху сдвигает переписку — прокрутку на столько же, чтобы не прыгала
  };
  function start(row){
    sel=true; mark(true); head.hidden=false; bar.hidden=false; hide().forEach(function(x){ if(x) x.classList.add('hcsHidden') });
    if(row) row.classList.add('hcsPick'); count();
  }
  function stop(){
    sel=false; held=false; mark(false); head.hidden=true; bar.hidden=true; hide().forEach(function(x){ if(x) x.classList.remove('hcsHidden') });
    [].forEach.call(box.querySelectorAll('.hcsPick'),function(r){ r.classList.remove('hcsPick') });
  }
  var atEnd=function(){ return box.scrollHeight-box.scrollTop-box.clientHeight<4 };
  function leave(){ if(!sel) return; var end=atEnd(); stop(); if(end) box.scrollTop=box.scrollHeight }
  var leaveIfEmpty=function(){ if(sel&&!picked().length) leave() };
  /* переписку нарисовали заново: те же сообщения — другие элементы */
  function rendered(){
    if(!o.key) return;
    var by=function(k){ return k==null?null:rows().filter(function(r){ return keyOf(r)===k })[0]||null };
    if(ref){ var r=by(refKey); if(r) ref=r; else quote(null) }
    if(src){ var x=by(srcKey); if(x){ src=x; paint(x) } else shut() }
    if(sel){ var was=picks.slice(); rows().forEach(function(r){ r.classList.add('hcsRow'); r.classList.toggle('hcsPick',was.indexOf(keyOf(r))>=0) }); place(); count() }
  }
  box.addEventListener('click',function(e){
    if(!sel) return;
    e.preventDefault(); e.stopPropagation();
    if(held){ held=false; return }   // палец, который держал сообщение, отпустили: оно уже отмечено
    var row=rowOf(e.target); if(!row) return;
    row.classList.toggle('hcsPick'); count(); leaveIfEmpty();
  },true);
  new MutationObserver(function(){ if(sel&&!o.key){ rows().forEach(function(r){ r.classList.add('hcsRow') }); place(); count() } }).observe(box,{childList:true});
  document.addEventListener('keydown',function(e){ if(e.key!=='Escape') return;
    if(sel){ e.stopPropagation(); stop() } else if(src){ e.stopPropagation(); shut() } else if(ref){ e.stopPropagation(); quote(null) } },true);
  if(o.open) setInterval(function(){ if(!o.open()){ if(sel) stop(); if(src) shut() } },400);   // чат закрыли — выбор снят

  head.querySelector('[data-hcs="done"]').addEventListener('click',leave);
  head.querySelector('[data-hcs="clear"]').addEventListener('click',function(){ stop(); if(o.clear) o.clear() });
  copyB.addEventListener('click',function(){   // как в WhatsApp: скопировал — выбор закрыт
    var text=picked().map(textOf).filter(Boolean).join('\n\n'); stop(); if(!text) return;
    try{ navigator.clipboard.writeText(text).then(function(){ say('Скопировано') },function(){ say('Не получилось скопировать') }) }catch(e){ say('Не получилось скопировать') }
  });
  allB.addEventListener('click',function(){
    var rs=rows(), full=rs.length&&picked().length>=rs.length;
    rs.forEach(function(r){ r.classList.toggle('hcsPick',!full) }); count(); leaveIfEmpty();   // «Снять выбор» снял все галочки — выбор закрыт
  });
  delB.addEventListener('click',function(){
    var gone=picked(); stop(); if(!gone.length) return;
    if(o.remove){ o.remove(gone); return }
    var saved=[];   // что и куда вернуть: элемент и сосед после него
    gone.forEach(function(r){ [r].concat(o.extra?o.extra(r)||[]:[]).forEach(function(el){ if(el&&el.parentNode) saved.push({el:el,parent:el.parentNode,next:el.nextSibling}) }) });
    saved.forEach(function(s){ s.parent.removeChild(s.el) });
    if(ref&&gone.indexOf(ref)>=0) quote(null);
    var n=gone.length;
    say(n===1?'Сообщение удалено':'Удалено сообщений: '+n,function(){
      for(var i=saved.length-1;i>=0;i--){ var s=saved[i]; s.parent.insertBefore(s.el,s.next&&s.next.parentNode===s.parent?s.next:null) }
    });
  });
  return {stop:stop, on:function(){ return sel }, quote:quote, block:block, jump:jump, rendered:rendered};
}
window.HappyChatSelect={attach:attach};
})();
