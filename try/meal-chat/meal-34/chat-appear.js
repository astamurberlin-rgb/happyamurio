/* Чат Meal: ответ бота печатается по буквам (Астамур 20.12.2026, вариант B макета «Чат Meal · анимация ответа»).
   Новое облачко бота сразу встаёт своего размера (переписка не прыгает), текст в нём набирается с мигающим курсором;
   строки еды, кнопки и таблицы появляются целиком, когда до них дошёл набор. Весь ответ — не дольше ~1,2 с.
   Облачко анимируется один раз: старые сообщения, переписка после перезагрузки, правки уже показанного ответа — без набора.
   «Ищу в каталогах…» не считается ответом: настоящий ответ на его месте печатается. Вызов — из renderChat(). */
(function(){
'use strict';
if(window.MealChatAppear) return;
var seen=new WeakMap(), MAX=1200, STEP=18;
var WHOLE='button,input,textarea,select,svg,img,table,.mbChips,[data-bot],[role="status"]';
function calm(){ try{ return matchMedia('(prefers-reduced-motion: reduce)').matches }catch(e){ return false } }
function units(root){
  var out=[];
  (function walk(el){
    [].slice.call(el.childNodes).forEach(function(n){
      if(n.nodeType===3){ if(n.nodeValue) out.push({t:n,s:n.nodeValue}); return }
      if(n.nodeType!==1) return;
      if(n.matches(WHOLE)||n.querySelector(WHOLE)){ out.push({e:n}); return }   // строка еды, чипы, таблица — целиком
      walk(n);
    });
  })(root);
  return out;
}
/* Сначала облачко скрыто на один кадр: перевод интерфейса (shared/happy-i18n.js) успевает заменить русские строки,
   и печатается уже текст на языке интерфейса — без мелькания русского при английском. */
function type(b){
  b.setAttribute('data-ap','wait');
  setTimeout(function(){ if(b.isConnected) start(b); else b.removeAttribute('data-ap') },40);
}
function start(b){
  var r=b.getBoundingClientRect(); if(!r.width){ b.removeAttribute('data-ap'); return }
  var list=units(b), total=0; list.forEach(function(u){ if(u.t) total+=u.s.length });
  if(!total){ b.removeAttribute('data-ap'); return }
  b.setAttribute('data-ap',''); b.style.width=r.width+'px'; b.style.height=r.height+'px';   // размер ответа сразу: набор идёт внутри
  list.forEach(function(u){ if(u.t) u.t.nodeValue=''; else u.e.classList.add('apw') });
  var caret=document.createElement('span'); caret.className='apCaret'; caret.setAttribute('aria-hidden','true');
  var per=Math.max(1,Math.ceil(total/(MAX/STEP))), i=0, k=0;
  function done(){ caret.remove(); b.removeAttribute('data-ap'); b.style.width=''; b.style.height='';
    list.forEach(function(u){ if(u.t) u.t.nodeValue=u.s; else u.e.classList.remove('apw','on') });
    if(typeof chatKeepSoon==='function') chatKeepSoon() }   // переписка на устройстве — с полным текстом, а не с недопечатанным
  (function tick(){
    if(!b.isConnected){ return }                       // переписку перерисовали — там ответ уже целиком
    var left=per;
    while(left>0&&i<list.length){
      var u=list[i];
      if(u.e){ u.e.classList.add('on'); i++; k=0; continue }
      var n=Math.min(left,u.s.length-k); k+=n; left-=n; u.t.nodeValue=u.s.slice(0,k);
      if(u.t.parentNode) u.t.parentNode.insertBefore(caret,u.t.nextSibling);
      if(k>=u.s.length){ i++; k=0 }
    }
    if(i>=list.length){ done(); return }
    setTimeout(tick,STEP);
  })();
}
window.MealChatAppear={
  rendered:function(box,chat){
    if(!box||!chat) return;
    var set=seen.get(chat), first=!set; if(first){ set=new Set(); seen.set(chat,set) }
    [].forEach.call(box.querySelectorAll('.mlMsg.bot[data-mid]'),function(row){
      var id=row.getAttribute('data-mid'), b=row.querySelector('.mlB');
      if(!b||set.has(id)) return;
      if(b.querySelector('[role="status"]')) return;   // «Ищу в каталогах…» — ждём настоящий ответ
      set.add(id);
      if(!first&&!row.classList.contains('past')&&!calm()) type(b);
    });
  }
};
})();
