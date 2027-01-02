/* Чат Meal: время свайпом, выбор нескольких и ответ на сообщение — общий shared/happy-chat-select.js, как в Day и Sport (01.01.2027,
   до этого свой код с тем же поведением). Здесь только то, что есть у одного Meal:
   · переписка рисуется заново целиком (renderChat), поэтому сообщение узнаём по номеру, а не по элементу;
   · удаление убирает сообщение из D.msgs и из переписки до перезагрузки (.past); записи в дневнике остаются; «Вернуть» — в коротком сообщении.
   Приветствие бота не удаляется и не выбирается. Нажатия по чипам, полям, строкам еды (у них свой свайп) жест не перехватывает.
   Что значит фраза с цитатой — chat-reply.js. В чате рецептов ответа нет: подержал — сразу выбор. */
(function(){
'use strict';
var box=document.getElementById('mlChat'), comp=document.getElementById('mlComp');
if(!box||window.MealChatGestures) return;
var SKIP='button,a,input,textarea,select,label,[data-bot],[data-info-food],[data-replacement-food],.draftSection,.draftSlide,.mrSearch,.mbCmp,.mlRes,.mlDots';
function rows(){ return [].slice.call(box.querySelectorAll('.mlMsg')).filter(function(r){ return r.hasAttribute('data-mid')||r.classList.contains('past') }) }
function pastRows(){ return [].slice.call(box.querySelectorAll('.mlMsg.past')) }
function rerender(){ try{ renderChat({keepScroll:true}) }catch(e){} }
function say(text,undo){ if(typeof toast==='function') toast(text,undo) }

/* ── удаление: из переписки, с «Вернуть» ── */
function remove(rows){
  var c=D; if(!rows.length) return;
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
  if(c===D) rerender();
  var n=rows.length;
  say(n===1?'Сообщение удалено':'Удалено сообщений: '+n,function(){
    if(pm) pm.html=pastWas;
    before.forEach(function(m,i){
      if(gone.indexOf(m)<0||c.msgs.indexOf(m)>=0) return;
      var at=0; for(var k=i-1;k>=0;k--){ var p=c.msgs.indexOf(before[k]); if(p>=0){ at=p+1; break } }
      c.msgs.splice(at,0,m);
    });
    if(c===D) rerender();
  });
}

var chat=HappyChatSelect.attach({thread:box, host:box.parentNode, bar:comp, skip:SKIP,
  hide:function(){ return [comp.querySelector('.mlCompRow'),document.getElementById('mlSug')] },
  rows:rows, key:MealReply.key, remove:remove, toast:say,
  hold:function(t){ return !!t.closest('.mlB') }, face:function(r){ return r.querySelector('.mlB') },
  open:function(){ return document.body.classList.contains('chatOn') },
  clear:function(){ if(typeof clearChat==='function') clearChat() },
  reply:Object.assign({form:comp.querySelector('.mlCompRow'),field:document.getElementById('mlText')},MealReply.reply)});
/* цитата в отправленном сообщении: нажал — переписка едет к исходному */
box.addEventListener('click',function(e){ var b=e.target.closest('button.hcsRef'); if(b&&!chat.on()) chat.jump(MealReply.rowBy(b.getAttribute('data-ref'))) });
window.MealChatGestures={rendered:function(){ if(!MealReply.reply.on()) chat.quote(null); chat.rendered() },quote:chat.quote};
})();
