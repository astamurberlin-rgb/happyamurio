/* Чат Meal: время свайпом и выбор нескольких — как в WhatsApp (Астамур 19.12.2026, макет «Чат Meal · макет»).
   · Потянул переписку влево — все сообщения уезжают на --happy-size-chat-time, справа время (data-at из msgAttrs). Отпустил — вернулись.
   · Подержал сообщение — сразу выбор (Астамур 20.12.2026: без меню, кружки у всех сообщений сразу), подержанное уже отмечено.
     Сверху «Очистить переписку» и «Готово»; внизу вместо строки ввода капсула: «Копировать» слева, «Выбрано: N»,
     «Выбрать всё» («Снять выбор», когда отмечено всё) и корзина справа.
   Удаление убирает сообщение только из переписки (записи в дневнике остаются); в коротком сообщении — «Вернуть».
   Приветствие бота не удаляется и не выбирается. Нажатия по чипам, полям, строкам еды (у них свой свайп) жест не перехватывает. */
(function(){
'use strict';
var box=document.getElementById('mlChat');
if(!box||window.MealChatGestures) return;
var head=document.getElementById('chatSelHead'), bar=document.getElementById('chatSelBar'),
    nEl=document.getElementById('chatSelN'), delB=document.getElementById('chatSelDel'),
    copyB=document.getElementById('chatSelCopy'), allB=document.getElementById('chatSelAll');
var HOLD=450, MOVE=8;
var SKIP='button,a,input,textarea,select,label,[data-bot],[data-info-food],[data-replacement-food],.draftSection,.draftSlide,.mrSearch,.mbCmp,.mlRes,.mlDots';
function token(name,fallback){ var v=parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)); return v>0?v:fallback }
function chat(){ return typeof D!=='undefined'?D:null }
function deletable(r){ return !!r&&(r.hasAttribute('data-mid')||r.classList.contains('past')) }
function rowsAll(){ return [].slice.call(box.querySelectorAll('.mlMsg')).filter(deletable) }
function pastRows(){ return [].slice.call(box.querySelectorAll('.mlMsg.past')) }
function keyOf(r){ return r.hasAttribute('data-mid')?'m:'+r.getAttribute('data-mid'):'p:'+pastRows().indexOf(r) }
function rerender(){ try{ renderChat({keepScroll:true}) }catch(e){} }
function say(text,undo){ if(typeof toast==='function') toast(text,undo) }

/* ── свайп влево: время ── */
var sx=0, sy=0, mode=null, pid=null, hold=0, back=0, held=false;   // held: выбор начат долгим нажатием — следующий «клик» того же пальца не считать
function setSwipe(d){ box.style.setProperty('--chat-swipe',d+'px') }
function release(){
  box.classList.remove('mlDrag'); setSwipe(0);
  clearTimeout(back); back=setTimeout(function(){ if(mode!=='swipe'){ box.classList.remove('mlTimes'); box.style.removeProperty('--chat-swipe') } },260);
}
box.addEventListener('pointerdown',function(e){
  if(e.pointerType==='mouse'&&e.button!==0) return;
  sx=e.clientX; sy=e.clientY; pid=e.pointerId; mode=null; clearTimeout(hold); held=false;
  if(sel){ mode='sel'; return }
  if(e.target.closest(SKIP)){ mode='skip'; return }
  var row=e.target.closest('.mlMsg');
  if(row&&e.target.closest('.mlB')) hold=setTimeout(function(){ mode='held'; held=true; startSel(row) },HOLD);
},{passive:true});
box.addEventListener('pointermove',function(e){
  if(e.pointerId===pid&&mode==='sel'){   // в выборе провёл слева направо — выбор закрыт (как в Day, Астамур 23.12.2026)
    var rx=e.clientX-sx, ry=Math.abs(e.clientY-sy);
    if(rx>=token('--happy-size-chat-time',56)&&rx>ry*2){ mode='skip'; leave() }
    return;
  }
  if(e.pointerId!==pid||mode&&mode!=='swipe') return;
  var dx=e.clientX-sx, dy=e.clientY-sy;
  if(!mode){
    if(Math.abs(dx)<MOVE&&Math.abs(dy)<MOVE) return;
    clearTimeout(hold);
    if(dx<0&&Math.abs(dx)>Math.abs(dy)){ mode='swipe'; clearTimeout(back); box.classList.add('mlTimes','mlDrag') } else { mode='scroll'; return }
  }
  var max=token('--happy-size-chat-time',56), d=Math.max(0,-dx);
  setSwipe(Math.round(d<max?d:max+(d-max)*.25));
},{passive:true});
function end(e){
  if(e&&e.pointerId!==pid) return;
  clearTimeout(hold);
  var was=mode; pid=null; mode=null;
  if(was==='swipe') release();
}
box.addEventListener('pointerup',end); box.addEventListener('pointercancel',end);
box.addEventListener('contextmenu',function(e){      // компьютер: правая кнопка — тоже выбор; на телефоне — без системного меню
  var row=e.target.closest('.mlMsg');
  if(!row||!e.target.closest('.mlB')||e.target.closest(SKIP)) return;
  e.preventDefault(); if(sel||held) return;
  clearTimeout(hold); startSel(row);
});

document.addEventListener('keydown',function(e){ if(e.key==='Escape'&&sel) stopSel() });
/* ── копирование: текст выбранных сообщений по порядку, между ними пустая строка ── */
function textOf(b){
  var c=b.cloneNode(true); c.querySelectorAll('button,.mbChips,input,svg').forEach(function(x){ x.remove() });
  c.style.cssText='position:fixed;left:-9999px;top:0;white-space:normal'; document.body.appendChild(c);   // innerText видит переносы строк только у элемента в странице
  var t=(c.innerText||c.textContent||''); c.remove();
  return t.replace(/[ \t]+\n/g,'\n').replace(/\n{3,}/g,'\n\n').trim();
}
function copyRows(rows){
  var text=rows.map(function(r){ var b=r.querySelector('.mlB'); return b?textOf(b):'' }).filter(Boolean).join('\n\n');
  if(!text) return;
  try{ navigator.clipboard.writeText(text).then(function(){ say('Скопировано') },function(){ say('Не получилось скопировать') }) }catch(e){ say('Не получилось скопировать') }
}

/* ── удаление: из переписки, с «Вернуть» ── */
function remove(rows){
  var c=chat(); if(!c||!rows.length) return;
  var before=c.msgs.slice(), gone=[];
  var ids=rows.map(function(r){ return r.getAttribute('data-mid') }).filter(Boolean);
  var all=pastRows(), idx=rows.filter(function(r){ return !r.hasAttribute('data-mid')&&r.classList.contains('past') }).map(function(r){ return all.indexOf(r) });
  var pm=null, pastWas=null;
  if(idx.length){
    pm=c.msgs.filter(function(m){ return m.kind==='past' })[0];
    if(pm){
      pastWas=pm.html;
      var tmp=document.createElement('div'); tmp.innerHTML=pm.html;
      var els=tmp.querySelectorAll('.mlMsg'); idx.forEach(function(i){ if(els[i]) els[i].remove() });
      pm.html=tmp.innerHTML; if(!tmp.querySelector('.mlMsg')) gone.push(pm);
    }
  }
  c.msgs.forEach(function(m){ if(ids.indexOf(m.id)>=0) gone.push(m) });
  var keep=c.msgs.filter(function(m){ return gone.indexOf(m)<0 });
  c.msgs.splice.apply(c.msgs,[0,c.msgs.length].concat(keep));
  if(c===chat()) rerender();
  var n=rows.length;
  say(n===1?'Сообщение удалено':'Удалено сообщений: '+n,function(){
    if(pm) pm.html=pastWas;
    before.forEach(function(m,i){
      if(gone.indexOf(m)<0||c.msgs.indexOf(m)>=0) return;
      var at=0; for(var k=i-1;k>=0;k--){ var p=c.msgs.indexOf(before[k]); if(p>=0){ at=p+1; break } }
      c.msgs.splice(at,0,m);
    });
    if(c===chat()) rerender();
  });
}

/* ── выбор нескольких ── */
var sel=false, picked=[];
function count(){
  var n=box.querySelectorAll('.mlMsg.mlPick').length, all=rowsAll().length, full=!!all&&n>=all;
  nEl.textContent='Выбрано: '+n; delB.disabled=copyB.disabled=!n; allB.disabled=!all;
  allB.textContent=full?'Снять выбор':'Выбрать всё'; allB.setAttribute('aria-pressed',String(full));
}
/* Сверху в выборе встаёт строка «Очистить переписку · Готово», и переписка тает ниже неё (chat-gestures.css).
   Отступ сверху растёт на её высоту — прокрутку сдвигаем на столько же, чтобы сообщения не прыгали. */
function shiftScroll(on){
  var before=parseFloat(getComputedStyle(box).paddingTop)||0;
  box.classList.toggle('mlSel',on);
  var after=parseFloat(getComputedStyle(box).paddingTop)||0;
  if(after!==before) box.scrollTop+=after-before;
}
function startSel(row){
  sel=true; picked=[]; shiftScroll(true); document.body.classList.add('mlSelOn'); head.hidden=false; bar.hidden=false;
  if(deletable(row)){ row.classList.add('mlPick'); picked.push(keyOf(row)) }
  count();
}
function stopSel(){
  sel=false; picked=[]; held=false; shiftScroll(false); document.body.classList.remove('mlSelOn'); head.hidden=true; bar.hidden=true;
  [].forEach.call(box.querySelectorAll('.mlPick'),function(r){ r.classList.remove('mlPick') });
}
function pickedRows(){ return [].slice.call(box.querySelectorAll('.mlMsg.mlPick')) }
/* Из выбора выходят, ничего не удаляя и не копируя (Астамур 23.12.2026, как в Day): «Готово», снята последняя галочка
   или провёл по переписке слева направо. Был виден конец переписки — он и остаётся над строкой ввода. */
function atEnd(){ return box.scrollHeight-box.scrollTop-box.clientHeight<4 }
function leave(){ if(!sel) return; var end=atEnd(); stopSel(); if(end) box.scrollTop=box.scrollHeight }
function leaveIfEmpty(){ if(sel&&!pickedRows().length) leave() }
box.addEventListener('click',function(e){
  if(!sel) return;
  e.preventDefault(); e.stopPropagation();
  if(held){ held=false; return }   // палец, который держал сообщение, отпустили: оно уже отмечено
  var row=e.target.closest('.mlMsg'); if(!deletable(row)) return;
  var k=keyOf(row), i=picked.indexOf(k);
  if(i<0){ picked.push(k); row.classList.add('mlPick') } else { picked.splice(i,1); row.classList.remove('mlPick') }
  count(); leaveIfEmpty();
},true);
document.getElementById('chatSelDone').addEventListener('click',leave);
document.getElementById('chatSelClear').addEventListener('click',function(){ stopSel(); if(typeof clearChat==='function') clearChat() });
delB.addEventListener('click',function(){
  var rows=pickedRows(); stopSel(); remove(rows);
});
copyB.addEventListener('click',function(){   // как в WhatsApp: скопировал — выбор закрыт
  var rows=pickedRows(); if(!rows.length) return; copyRows(rows); stopSel();
});
allB.addEventListener('click',function(){
  var rows=rowsAll(), full=rows.length&&pickedRows().length>=rows.length;
  picked=[];
  rows.forEach(function(r){ r.classList.toggle('mlPick',!full); if(!full) picked.push(keyOf(r)) });
  count(); leaveIfEmpty();   // «Снять выбор» снял все галочки — выбор закрыт
});
/* чат закрыли — выбор убираем */
new MutationObserver(function(){ if(!document.body.classList.contains('chatOn')&&sel) stopSel() })
  .observe(document.body,{attributes:true,attributeFilter:['class']});

window.MealChatGestures={
  rendered:function(){   // переписку перерисовали: вернуть отметки выбора
    if(!sel) return;
    var all=pastRows();
    picked.forEach(function(k){
      var r=k.charAt(0)==='m'?box.querySelector('.mlMsg[data-mid="'+(window.CSS&&CSS.escape?CSS.escape(k.slice(2)):k.slice(2))+'"]'):all[+k.slice(2)];
      if(r) r.classList.add('mlPick');
    });
    count();
  }
};
})();
