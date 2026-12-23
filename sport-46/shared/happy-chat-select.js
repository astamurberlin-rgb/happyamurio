/* Общий выбор сообщений в чате (Астамур 21.12.2026: «то же самое в Sport и Day — удалить и скопировать», «сперва в дизайн-систему»,
   «убрать шапку и сделать так, как в Meal»). Поведение как у чата Meal (meal-34/chat-gestures.js), дизайн-система, раздел «Чат»:
   · потянул переписку влево — сообщения уезжают на --happy-size-chat-time, справа время (ставится, когда сообщение появилось);
   · подержал сообщение 0,45 с (на компьютере — правая кнопка) — сразу выбор, без меню: кружки у всех сообщений, подержанное отмечено;
     сверху «Очистить переписку» и «Готово», внизу вместо строки ввода капсула: «Копировать» слева, «Выбрано: N»,
     «Выбрать всё» («Снять выбор», когда отмечено всё) и корзина справа;
   · «Копировать» — текст выбранных по порядку, между ними пустая строка, выбор закрывается;
   · корзина убирает сообщения только из переписки (записи в приложении остаются), короткое сообщение с «Вернуть».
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
   }). Числа — токены дизайн-системы; вид — happy-chat-select.css. */
(function(){
'use strict';
if(window.HappyChatSelect) return;
var HOLD=450, MOVE=8;
var COPY='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-7A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8"/></svg>';
var BIN='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 7h15M9.5 7V4.8h5V7M6.5 7l.9 12.2a1.6 1.6 0 0 0 1.6 1.5h6a1.6 1.6 0 0 0 1.6-1.5L17.5 7M10 11v6M14 11v6"/></svg>';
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
    if(row) hold=setTimeout(function(){ mode='held'; held=true; start(row) },HOLD);
  },{passive:true});
  box.addEventListener('pointermove',function(e){
    if(e.pointerId!==pid||mode&&mode!=='swipe') return;
    var dx=e.clientX-sx, dy=e.clientY-sy;
    if(!mode){
      if(Math.abs(dx)<MOVE&&Math.abs(dy)<MOVE) return;
      clearTimeout(hold);
      if(dx<0&&Math.abs(dx)>Math.abs(dy)){ mode='swipe'; clearTimeout(back); edge(); box.classList.add('hcsTimes','hcsDrag') } else { mode='scroll'; return }
    }
    var max=token('--happy-size-chat-time',56), d=Math.max(0,-dx);
    setSwipe(Math.round(d<max?d:max+(d-max)*.25));
  },{passive:true});
  var end=function(e){ if(e&&e.pointerId!==pid) return; clearTimeout(hold); var was=mode; pid=null; mode=null; if(was==='swipe') release() };
  box.addEventListener('pointerup',end); box.addEventListener('pointercancel',end);
  box.addEventListener('contextmenu',function(e){
    var row=rowOf(e.target); if(!row||skip(e.target)) return;
    e.preventDefault(); if(sel||held) return; clearTimeout(hold); start(row);
  });

  /* выбор */
  var picked=function(){ return rows().filter(function(r){ return r.classList.contains('hcsPick') }) };
  var count=function(){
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
  box.addEventListener('click',function(e){
    if(!sel) return;
    e.preventDefault(); e.stopPropagation();
    if(held){ held=false; return }   // палец, который держал сообщение, отпустили: оно уже отмечено
    var row=rowOf(e.target); if(!row) return;
    row.classList.toggle('hcsPick'); count();
  },true);
  new MutationObserver(function(){ if(sel){ rows().forEach(function(r){ r.classList.add('hcsRow') }); place(); count() } }).observe(box,{childList:true});
  document.addEventListener('keydown',function(e){ if(e.key==='Escape'&&sel){ e.stopPropagation(); stop() } },true);
  if(o.open) setInterval(function(){ if(sel&&!o.open()) stop() },400);   // чат закрыли — выбор снят

  head.querySelector('[data-hcs="done"]').addEventListener('click',stop);
  head.querySelector('[data-hcs="clear"]').addEventListener('click',function(){ stop(); if(o.clear) o.clear() });
  copyB.addEventListener('click',function(){   // как в WhatsApp: скопировал — выбор закрыт
    var text=picked().map(textOf).filter(Boolean).join('\n\n'); stop(); if(!text) return;
    try{ navigator.clipboard.writeText(text).then(function(){ say('Скопировано') },function(){ say('Не получилось скопировать') }) }catch(e){ say('Не получилось скопировать') }
  });
  allB.addEventListener('click',function(){
    var rs=rows(), full=rs.length&&picked().length>=rs.length;
    rs.forEach(function(r){ r.classList.toggle('hcsPick',!full) }); count();
  });
  delB.addEventListener('click',function(){
    var gone=picked(); stop(); if(!gone.length) return;
    var saved=[];   // что и куда вернуть: элемент и сосед после него
    gone.forEach(function(r){ [r].concat(o.extra?o.extra(r)||[]:[]).forEach(function(el){ if(el&&el.parentNode) saved.push({el:el,parent:el.parentNode,next:el.nextSibling}) }) });
    saved.forEach(function(s){ s.parent.removeChild(s.el) });
    var n=gone.length;
    say(n===1?'Сообщение удалено':'Удалено сообщений: '+n,function(){
      for(var i=saved.length-1;i>=0;i--){ var s=saved[i]; s.parent.insertBefore(s.el,s.next&&s.next.parentNode===s.parent?s.next:null) }
    });
  });
  return {stop:stop, on:function(){ return sel }};
}
window.HappyChatSelect={attach:attach};
})();
