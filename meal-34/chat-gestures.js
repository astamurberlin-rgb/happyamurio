/* Чат Meal: время свайпом, меню сообщения и выбор нескольких — как в WhatsApp (Астамур 19.12.2026, макет «Чат Meal · макет»).
   · Потянул переписку влево — все сообщения уезжают на --happy-size-chat-time, справа время (data-at из msgAttrs). Отпустил — вернулись.
   · Подержал сообщение — оно приподнято, остальное притушено, под ним меню: «Копировать», «Выбрать», «Удалить».
     Меню — общее меню приложений ([data-happy-menu], shared/happy-select.js); сверху время сообщения.
   · «Выбрать» — кружки у сообщений; сверху «Очистить переписку» и «Готово», внизу вместо строки ввода — «Выбрано: N» и корзина.
   Удаление убирает сообщение только из переписки (записи в дневнике остаются); в коротком сообщении — «Вернуть».
   Приветствие бота не удаляется и не выбирается. Нажатия по чипам, полям, строкам еды (у них свой свайп) жест не перехватывает. */
(function(){
'use strict';
var box=document.getElementById('mlChat');
if(!box||window.MealChatGestures) return;
var head=document.getElementById('chatSelHead'), bar=document.getElementById('chatSelBar'),
    nEl=document.getElementById('chatSelN'), delB=document.getElementById('chatSelDel');
var HOLD=450, MOVE=8;
var SKIP='button,a,input,textarea,select,label,[data-bot],[data-info-food],[data-replacement-food],.draftSection,.draftSlide,.mrSearch,.mbCmp,.mlRes,.mlDots';
var ICON={
  copy:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-7A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8"/></svg>',
  pick:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M8.3 12.3l2.5 2.5 5-5.2"/></svg>',
  del:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 7h15M9.5 7V4.8h5V7M6.5 7l.9 12.2a1.6 1.6 0 0 0 1.6 1.5h6a1.6 1.6 0 0 0 1.6-1.5L17.5 7M10 11v6M14 11v6"/></svg>'
};
function token(name,fallback){ var v=parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)); return v>0?v:fallback }
function chat(){ return typeof D!=='undefined'?D:null }
function deletable(r){ return !!r&&(r.hasAttribute('data-mid')||r.classList.contains('past')) }
function pastRows(){ return [].slice.call(box.querySelectorAll('.mlMsg.past')) }
function keyOf(r){ return r.hasAttribute('data-mid')?'m:'+r.getAttribute('data-mid'):'p:'+pastRows().indexOf(r) }
function rerender(){ try{ renderChat({keepScroll:true}) }catch(e){} }
function say(text,undo){ if(typeof toast==='function') toast(text,undo) }

/* ── свайп влево: время ── */
var sx=0, sy=0, mode=null, pid=null, hold=0, back=0;
function setSwipe(d){ box.style.setProperty('--chat-swipe',d+'px') }
function release(){
  box.classList.remove('mlDrag'); setSwipe(0);
  clearTimeout(back); back=setTimeout(function(){ if(mode!=='swipe'){ box.classList.remove('mlTimes'); box.style.removeProperty('--chat-swipe') } },260);
}
box.addEventListener('pointerdown',function(e){
  if(e.pointerType==='mouse'&&e.button!==0) return;
  sx=e.clientX; sy=e.clientY; pid=e.pointerId; mode=null; clearTimeout(hold);
  if(sel){ mode='sel'; return }
  if(e.target.closest(SKIP)){ mode='skip'; return }
  var row=e.target.closest('.mlMsg');
  if(row&&e.target.closest('.mlB')) hold=setTimeout(function(){ mode='menu'; openMenu(row) },HOLD);
},{passive:true});
box.addEventListener('pointermove',function(e){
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
  var was=mode; pid=null; if(mode!=='menu') mode=null;
  if(was==='swipe') release();
}
box.addEventListener('pointerup',end); box.addEventListener('pointercancel',end);
box.addEventListener('contextmenu',function(e){      // компьютер: правая кнопка — то же меню
  var row=e.target.closest('.mlMsg');
  if(sel||!row||!e.target.closest('.mlB')||e.target.closest(SKIP)) return;
  e.preventDefault(); clearTimeout(hold); mode='menu'; openMenu(row);
});

/* ── меню сообщения ── */
var layer=null;
function closeMenu(){ if(layer){ layer.remove(); layer=null } mode=null }
function openMenu(row){
  closeMenu(); mode='menu';
  var b=row.querySelector('.mlB'); if(!b) return;
  var r=b.getBoundingClientRect(), vw=window.innerWidth, vh=(window.visualViewport&&window.visualViewport.height)||window.innerHeight;
  layer=document.createElement('div'); layer.className='mlCtx'; layer.innerHTML='<div class="mlCtxVeil"></div>';
  var lift=document.createElement('div'); lift.className='mlCtxLift';
  var shell=document.createElement('div'); shell.className=row.className.replace(/\b(mlPick|live)\b/g,'').trim();
  var copy=b.cloneNode(true); copy.style.cssText='top:'+r.top+'px;left:'+r.left+'px;width:'+r.width+'px';
  shell.appendChild(copy); lift.appendChild(shell); layer.appendChild(lift);
  var at=row.getAttribute('data-at'), can=deletable(row);
  var menu=document.createElement('div'); menu.className='mlCtxMenu'; menu.setAttribute('data-happy-menu',''); menu.setAttribute('role','menu');
  menu.innerHTML=(at?'<div class="hsel-group">Сегодня, '+at+'</div>':'')+
    '<button type="button" role="menuitem" data-a="copy"><span>Копировать</span>'+ICON.copy+'</button>'+
    (can?'<button type="button" role="menuitem" data-a="pick"><span>Выбрать</span>'+ICON.pick+'</button>'+
         '<button type="button" role="menuitem" data-a="del" class="mlCtxDel"><span>Удалить</span>'+ICON.del+'</button>':'');
  layer.appendChild(menu); document.body.appendChild(layer);
  var gap=token('--happy-space-8',8), edge=token('--happy-space-chat-composer-side',14);
  var mh=menu.offsetHeight, mw=menu.offsetWidth, comp=document.getElementById('mlComp'), floor=comp?comp.getBoundingClientRect().top:vh;
  var top=r.bottom+gap+mh<=floor-gap?r.bottom+gap:(r.top-gap-mh>=gap*4?r.top-gap-mh:Math.max(gap,floor-gap-mh));
  var left=row.classList.contains('me')?Math.min(r.right,vw-edge)-mw:Math.max(edge,r.left);
  menu.style.top=top+'px'; menu.style.left=Math.max(edge,Math.min(left,vw-edge-mw))+'px';
  layer.querySelector('.mlCtxVeil').addEventListener('pointerdown',function(e){ e.preventDefault(); closeMenu() });
  menu.addEventListener('click',function(e){
    var a=e.target.closest('button'); if(!a) return;
    var act=a.getAttribute('data-a'); closeMenu();
    if(act==='copy') copyText(b);
    if(act==='pick') startSel(row);
    if(act==='del') remove([row]);
  });
  var first=menu.querySelector('button'); if(first) try{ first.focus({preventScroll:true}) }catch(e){}
}
document.addEventListener('keydown',function(e){ if(e.key==='Escape'){ if(layer) closeMenu(); else if(sel) stopSel() } });
function copyText(b){
  var c=b.cloneNode(true); c.querySelectorAll('button,.mbChips,input,svg').forEach(function(x){ x.remove() });
  var text=(c.innerText||c.textContent||'').replace(/\n{3,}/g,'\n\n').trim();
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
function count(){ var n=box.querySelectorAll('.mlMsg.mlPick').length; nEl.textContent='Выбрано: '+n; delB.disabled=!n }
function startSel(row){
  sel=true; picked=[]; box.classList.add('mlSel'); document.body.classList.add('mlSelOn'); head.hidden=false; bar.hidden=false;
  if(deletable(row)){ row.classList.add('mlPick'); picked.push(keyOf(row)) }
  count();
}
function stopSel(){
  sel=false; picked=[]; box.classList.remove('mlSel'); document.body.classList.remove('mlSelOn'); head.hidden=true; bar.hidden=true;
  [].forEach.call(box.querySelectorAll('.mlPick'),function(r){ r.classList.remove('mlPick') });
}
box.addEventListener('click',function(e){
  if(!sel) return;
  e.preventDefault(); e.stopPropagation();
  var row=e.target.closest('.mlMsg'); if(!deletable(row)) return;
  var k=keyOf(row), i=picked.indexOf(k);
  if(i<0){ picked.push(k); row.classList.add('mlPick') } else { picked.splice(i,1); row.classList.remove('mlPick') }
  count();
},true);
document.getElementById('chatSelDone').addEventListener('click',stopSel);
document.getElementById('chatSelClear').addEventListener('click',function(){ stopSel(); if(typeof clearChat==='function') clearChat() });
delB.addEventListener('click',function(){
  var rows=[].slice.call(box.querySelectorAll('.mlMsg.mlPick')); stopSel(); remove(rows);
});
/* чат закрыли — выбор и меню убираем */
new MutationObserver(function(){ if(!document.body.classList.contains('chatOn')){ if(sel) stopSel(); if(layer) closeMenu() } })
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
