/* Переходы виджета таймера (Астамур 28.11.2026): кружок ↔ плашка ↔ таймер во весь экран.
 * Одно место для всех плашек внизу (подход, перерыв, таймер упражнения, отдельный таймер).
 * - Тянешь за ручку вверх — растёт сама плашка: низ на месте, верхний край под пальцем, по пути она расширяется
 *   и перетекает в фон таймера. Отпустил высоко или взмахнул — доезжает до полного экрана и становится таймером;
 *   отпустил низко — сжимается обратно в плашку. Тап по плашке — то же раскрытие само.
 * - Закрыл таймер (ручка, ×, Escape) — экран сжимается обратно в плашку.
 * - Плашку таймера можно смахнуть вниз или вбок: она сворачивается в кружок с кольцом (вбок — у того края). Тап по кружку — снова плашка.
 * - Плашка, которую перерисовали на месте (пауза, смена режима), появляется без повторной анимации. */
const TPILL_SEL='#rest-pill-root .floating-rest-pill,#free-timer-root .floating-rest-pill';
let tpillQuiet=false,tpillDown=null,tpillMini=false,tpillDrag=null,tpillDragAt=0,tpillRise=null,tpillSheetGoneAt=0,tpillLayerNow=null;
function tpillCalm(){try{return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;}catch{return false;}}
function tpillIsTimer(pill){return pill.classList.contains('td-player-pill');}
function tpillSetMini(on){tpillMini=!!on;document.querySelectorAll(TPILL_SEL).forEach(p=>p.classList.toggle('is-mini',tpillMini&&tpillIsTimer(p)));}
/* Перерыв сворачивается так же, как таймер (Астамур 19.12.2026): смахнул зелёную плашку — зелёный кружок, тап — снова плашка.
 * Раньше смахивание прятало перерыв, а на его место вставал фиолетовый кружок упражнения с экрана — «другой таймер».
 * Свёрнутость перерыва живёт в самой плашке: новый перерыв появляется раскрытым. */
function tpillFolds(pill){return tpillIsTimer(pill)||!!pill.closest('#rest-pill-root');}
function tpillFold(pill,on){if(tpillIsTimer(pill))tpillSetMini(on);else pill.classList.toggle('is-mini',!!on);}
// Открыть таймер этой плашки; instant — без своей анимации листа (его место уже заняла растянутая плашка).
function tpillOpen(pill,instant=false){
  tpillRise={instant};
  try{
    if(pill.classList.contains('td-free-pill'))openFreeTimer();
    else{const ei=tdialWidgetEi();if(Number.isInteger(ei))tdialFromWidget(ei);}
  }finally{tpillRise=null;}
  const opened=!!document.querySelector('#modal-root .td-root');if(opened)tpillSetMini(false);return opened;
}
// Таймер во весь экран, до самых краёв и низа (Астамур 28.11.2026); на широком экране — до 460 по центру, как в CSS листа.
function tpillTarget(){const w=Math.min(innerWidth,460);return {left:(innerWidth-w)/2,right:(innerWidth+w)/2,top:0,bottom:innerHeight};}
const tpillLerp=(a,b,t)=>a+(b-a)*t;
// Растущая плашка: копия плашки внизу, над ней — фон таймера, который проявляется по мере роста.
function tpillLayerMake(pill){
  tpillLayerDrop();
  const r=pill.getBoundingClientRect(),cs=getComputedStyle(pill),root=pill.parentElement,el=document.createElement('div');
  el.className='tp-stretch'+(pill.closest('#rest-pill-root')&&!pill.classList.contains('floating-set-pill')?' tp-rest':'');el.setAttribute('aria-hidden','true');el.setAttribute('inert','');
  const face=pill.cloneNode(true);face.classList.add('tp-face');face.classList.remove('is-mini');face.removeAttribute('tabindex');face.removeAttribute('role');face.style.width=r.width+'px';face.style.height=r.height+'px';
  face.querySelectorAll('button,input').forEach(n=>{n.tabIndex=-1;});
  // Копия берёт текущее время плашки (cloneNode переносит только исходное значение поля).
  const src=pill.querySelectorAll('input');face.querySelectorAll('input').forEach((n,i)=>{if(src[i])n.value=src[i].value;});
  const bg=document.createElement('div');bg.className='tp-stretch-bg';el.append(bg);
  // Внутри растущей плашки сразу виден сам таймер: он проявляется сверху, пока плашка растёт.
  const to=tpillTarget(),html=tpillPreview(pill);let view=null;
  if(html){view=document.createElement('div');view.className='tp-stretch-view';view.style.width=(to.right-to.left)+'px';view.style.height=(to.bottom-to.top)+'px';view.innerHTML='<div class="tp-stretch-grip"></div>'+html;el.append(view);}
  el.append(face);document.body.append(el);
  document.body.classList.add('tp-stretching');root.classList.add('tp-hide');
  const L={el,bg,face,view,pill,root,from:{left:r.left,right:r.right,top:r.top,bottom:r.bottom},rad:Math.min(parseFloat(cs.borderTopLeftRadius)||1e9,r.height/2),to};
  tpillLayerNow=L;tpillLayerAt(L,0);return L;
}
// Что будет на экране таймера: тот же вид, что откроется (для плашки подхода — без него, там таймер ещё не создан).
function tpillPreview(pill){
  try{
    if(pill.classList.contains('td-free-pill'))return freeTimerBody();
    const own=Number(pill.dataset.tdialEi),ei=Number.isInteger(own)&&pill.dataset.tdialEi!=null?own:tdialWidgetEi();
    if(Number.isInteger(ei)&&state.active?.exercises[ei]&&exerciseHasMetric(state.active.exercises[ei],'seconds')){
      // Подход на время ещё не стал таймером (это случится при открытии): кнопки в превью как у идущего таймера.
      const t=state.active.countdown,html=tdialBody(ei);
      return t&&t.kind==='set'&&t.ei===ei&&t.running?html.replace('>Старт</button>','>Пауза</button>'):html;
    }
  }catch{}
  return '';
}
// t: 0 — плашка, 1 — полный экран. top — верхний край (при жесте под пальцем).
// Сначала растёт только вверх: низ, бока и скругления на месте, пока зазор сверху не сравняется с зазором от плашки до низа экрана.
// С этой точки — во все стороны сразу до полного экрана (Астамур 28.11.2026).
function tpillLayerAt(L,t,top=tpillLerp(L.from.top,L.to.top,t)){
  const span=Math.max(1,L.from.top-L.to.top),t0=Math.max(0,Math.min(.95,(L.from.top-(L.to.bottom-L.from.bottom))/span));
  L.t=t;const g=Math.max(0,Math.min(1,(t-t0)/(1-t0))),f=L.from,o=L.to,left=tpillLerp(f.left,o.left,g),right=tpillLerp(f.right,o.right,g),bottom=tpillLerp(f.bottom,o.bottom,g);
  const st=L.el.style;st.left=left+'px';st.width=(right-left)+'px';st.top=top+'px';st.height=Math.max(f.bottom-f.top,bottom-top)+'px';
  const tr=tpillLerp(L.rad,0,g),br=tpillLerp(L.rad,0,g);st.borderRadius=`${tr}px ${tr}px ${br}px ${br}px`;
  L.bg.style.opacity=String(Math.min(1,t*1.6));L.face.style.opacity=String(Math.max(0,1-t*2.4));
  if(L.view){const big=L.view.querySelector('[data-player-time],[data-free-time],[data-tdial-rest-time]'),src=L.pill.querySelector('input[readonly],[data-rest-pill-time],input');if(big&&src?.value)big.textContent=src.value;L.view.style.opacity=String(Math.max(0,Math.min(1,(t-.15)/.45)));L.view.style.left=(L.to.left-left)+'px';}
}
function tpillLayerDrop(){const L=tpillLayerNow;if(!L)return;tpillLayerNow=null;clearTimeout(L.timer);L.el.remove();L.root.classList.remove('tp-hide');document.body.classList.remove('tp-stretching');}
// Доводка по кадрам (не CSS-переходом), чтобы порядок «сначала вверх, потом вниз» сохранялся и в анимации.
function tpillLayerRun(L,t,ms,done){
  L.el.style.transition='none';L.bg.style.transition=L.face.style.transition='none';if(L.view)L.view.style.transition='none';
  let start=null;const from=L.t??0,ease=x=>1-Math.pow(1-x,3);ms=Math.max(160,ms*Math.abs(t-from));
  const step=now=>{if(tpillLayerNow!==L)return;if(start==null)start=now;const k=Math.max(0,Math.min(1,(now-start)/ms));tpillLayerAt(L,from+(t-from)*ease(k));if(k<1)requestAnimationFrame(step);else done();};
  requestAnimationFrame(step);
}
// Раскрыть: доехать до полного экрана, под копией открыть таймер и убрать копию.
function tpillGrow(L,ms=440){
  tpillLayerRun(L,1,ms,()=>{const ok=tpillOpen(L.pill.isConnected?L.pill:document.querySelector(TPILL_SEL)||L.pill,true);
    requestAnimationFrame(()=>{L.el.style.transition='opacity .12s linear';L.el.style.opacity='0';setTimeout(()=>{if(tpillLayerNow===L)tpillLayerDrop();},130);});if(!ok)tpillLayerDrop();});
}
function tpillShrink(L,ms=360){tpillLayerRun(L,0,ms,()=>tpillLayerDrop());}
/* Открывать во весь экран есть что только у упражнения со временем (циферблат). Старый плеер «Круг 1» убран
 * (Астамур 29.11.2026): у упражнения без времени виджет перерыва не раскрывается, всё нужное — на нём самом. */
function tpillCanOpen(pill){if(pill.classList.contains('td-free-pill'))return true;const ei=tdialWidgetEi();return Number.isInteger(ei)&&exerciseHasMetric(state.active?.exercises[ei],'seconds');}
function tpillTapOpen(pill){if(tpillCalm()){tpillOpen(pill);return;}tpillGrow(tpillLayerMake(pill));}
// Лист таймера: из плашки — без своей анимации; со значка — снизу; возврат из настроек — мягко проявляется.
{const openSheetBeforePill=openSheet;
 openSheet=function(title,html,kind=''){
  const had=!!document.getElementById('overlay')||performance.now()-tpillSheetGoneAt<250;
  openSheetBeforePill(title,html,kind);
  const sheet=document.querySelector('#modal-root .sheet');if(!sheet||kind!=='exercise-player'||!sheet.querySelector('.td-root')||tpillCalm())return;
  if(tpillRise?.instant){sheet.classList.add('td-instant');return;}
  document.body.classList.add('td-moving');
  sheet.classList.add(had?'td-fade':'td-rise');
  sheet.addEventListener('animationend',e=>{if(e.target===sheet){sheet.classList.remove('td-rise','td-fade');document.body.classList.remove('td-moving');}});
 };
 const closeSheetBeforePill=closeSheet;
 closeSheet=function(...args){
  const overlay=document.getElementById('overlay'),sheet=overlay?.querySelector('.sheet');
  // Свернул таймер — он ложится в раскрытую плашку, не в кружок (Астамур 03.12.2026), и после «Дальше» в зелёном таймере тоже (19.12.2026).
  if(sheet?.querySelector('.td-root'))tpillSetMini(false);
  const finish=()=>{if(overlay)tpillSheetGoneAt=performance.now();document.body.classList.remove('td-moving');return closeSheetBeforePill(...args);};
  if(tpillQuiet||!sheet||!sheet.querySelector('.td-root')||tpillCalm()||typeof sheetDismissedNow!=='function'||!sheetDismissedNow())return finish();
  // Сжаться в плашку, которая останется после закрытия. Плашки нет — лист просто уезжает вниз.
  const pill=[...document.querySelectorAll(TPILL_SEL)].find(p=>p.getClientRects().length);
  if(!pill){sheet.style.transition='transform .26s cubic-bezier(.4,0,.6,1)';sheet.style.transform=`translateY(${innerHeight}px)`;
    setTimeout(()=>{if(document.getElementById('overlay')===overlay){if(typeof sheetMarkDismiss==='function')sheetMarkDismiss();finish();}},260);return;}
  const L=tpillLayerMake(pill);tpillLayerAt(L,1);
  const result=finish();tpillShrink(L);return result;
 };}
// Жест: вверх — плашка растёт под пальцем; вниз на плашке таймера — свернуть в кружок.
window.addEventListener('pointerdown',event=>{
  const pill=event.target.closest?.(TPILL_SEL);if(!pill||event.button>0||event.target.closest('input')||tpillLayerNow)return;
  tpillDrag={id:event.pointerId,x:event.clientX,y:event.clientY,pill,axis:''};
},true);
function tpillLive(g){if(!g.pill.isConnected)g.pill=document.querySelector(TPILL_SEL);return g.pill;}
window.addEventListener('pointermove',event=>{
  const g=tpillDrag;if(!g||g.id!==event.pointerId)return;
  const dx=event.clientX-g.x,dy=event.clientY-g.y;
  if(!g.axis){if(Math.hypot(dx,dy)<8)return;g.axis=Math.abs(dy)>Math.abs(dx)?'y':'x';}
  // Вбок на плашке таймера — плашка едет за пальцем; отпустил — свернулась в кружок у того края (Астамур 29.11.2026).
  if(g.axis==='x'){const pill=tpillLive(g);if(!pill||pill.classList.contains('is-mini')||!tpillFolds(pill))return;g.dx=dx;pill.style.transition='none';pill.style.transform=`translateX(${Math.round(dx)}px)`;pill.style.opacity=String(Math.max(.4,1-Math.abs(dx)/400));return;}
  if(g.axis!=='y')return;
  g.prev=g.last;g.last={y:event.clientY,t:performance.now()};
  const pill=tpillLive(g);if(!pill){tpillDrag=null;return;}
  if(!g.layer&&dy<0&&!pill.classList.contains('is-mini')&&!tpillCalm()&&tpillCanOpen(pill)){
    pill.style.transition='none';pill.style.transform='';
    try{document.body.setPointerCapture(g.id);}catch{}
    g.layer=tpillLayerMake(pill);g.layer.el.style.transition='none';
  }
  if(g.layer){const L=g.layer,span=Math.max(1,L.from.top-L.to.top),top=Math.max(L.to.top,Math.min(L.from.top,L.from.top+dy));tpillLayerAt(L,(L.from.top-top)/span,top);return;}
  pill.style.transition='none';pill.style.transform=`translateY(${Math.round(Math.max(0,Math.min(dy*.4,28)))}px)`;
},true);
function tpillEnd(event,cancel){
  const g=tpillDrag;if(!g||g.id!==event.pointerId)return;tpillDrag=null;if(!g.axis)return;
  tpillDragAt=Date.now();try{document.body.releasePointerCapture(g.id);}catch{}
  const dy=event.clientY-g.y;
  if(g.axis==='x'){const pill=tpillLive(g);if(!pill||pill.classList.contains('is-mini')||!tpillFolds(pill))return;event.stopImmediatePropagation();pill.style.transition='';pill.style.transform='';pill.style.opacity='';const dx=event.clientX-g.x;if(!cancel&&Math.abs(dx)>60){tpillSetSide(dx>0?'right':'left');tpillFold(pill,true);}return;}
  if(g.layer){
    // Скорость пальца в конце: быстрый взмах вверх тоже раскрывает, вниз — сжимает.
    const v=g.prev&&g.last&&g.last.t>g.prev.t?(g.last.y-g.prev.y)/(g.last.t-g.prev.t):0;
    const open=!cancel&&!(v>.3)&&(dy<-140||(dy<-24&&v<-.45));
    if(open)tpillGrow(g.layer);else tpillShrink(g.layer);
    return;
  }
  const pill=tpillLive(g);if(!pill)return;
  if(!cancel&&dy>30&&tpillFolds(pill))tpillFold(pill,true);
  pill.style.transition='';pill.style.transform='';
}
window.addEventListener('pointerup',event=>tpillEnd(event,false),true);
window.addEventListener('pointercancel',event=>tpillEnd(event,true),true);
window.addEventListener('click',event=>{
  const pill=event.target.closest?.(TPILL_SEL);if(!pill)return;
  const stop=()=>{event.preventDefault();event.stopImmediatePropagation();};
  if(Date.now()-tpillDragAt<400){stop();return;}
  if(pill.classList.contains('is-mini')){stop();tpillFold(pill,false);return;}
  if(event.target.closest('button,input'))return;
  if(!tpillCanOpen(pill))return;
  stop();tpillTapOpen(pill);
},true);
window.addEventListener('keydown',event=>{
  if(event.key!=='Enter'&&event.key!==' ')return;const pill=event.target;if(!pill.matches?.(TPILL_SEL))return;
  event.preventDefault();if(pill.classList.contains('is-mini'))tpillFold(pill,false);else tpillTapOpen(pill);
},true);
// Плашку перерисовали на месте — без повторного «появления»; кружок остаётся кружком.
function tpillWatch(){
  if(typeof MutationObserver!=='function')return;
  for(const id of ['rest-pill-root','free-timer-root']){
    const root=document.getElementById(id);if(!root||root.dataset.tpWatch)continue;root.dataset.tpWatch='1';
    new MutationObserver(list=>{
      let removed=false,added=null;
      for(const m of list){for(const n of m.removedNodes)if(n.classList?.contains('floating-rest-pill'))removed=true;for(const n of m.addedNodes)if(n.classList?.contains('floating-rest-pill'))added=n;}
      if(!added||!added.isConnected)return;
      if(removed)added.classList.add('tp-still');
      if(tpillMini&&tpillIsTimer(added))added.classList.add('is-mini');
    }).observe(root,{childList:true});
  }
}
tpillWatch();setInterval(tpillWatch,500);

/* Смахнуть таймер вниз — он под пальцем сжимается обратно в свою плашку (Астамур 28.11.2026): за ручку или за верх
   таймера (название, циферблат). Отпустил ниже — стал плашкой; отпустил высоко — снова таймер. Тап по ручке — то же сжатие.
   Плашки нет (таймер ещё не запускали) — ручка работает как у обычного листа. */
function tpillDownPill(){return [...document.querySelectorAll(TPILL_SEL)].find(p=>p.getClientRects().length);}
function tpillDownStart(event){
  if(event.button>0||tpillLayerNow||tpillCalm())return false;
  const t=event.target,sheet=t.closest?.('#modal-root .exercise-player-sheet');if(!sheet||!sheet.querySelector('.td-root'))return false;
  const onGrip=!!t.closest('.grip'),onTop=!!t.closest('.td-top')&&!t.closest('button,input,label,a,[data-action]');
  if(!onGrip&&!onTop)return false;if(!tpillDownPill())return false;
  tpillDown={id:event.pointerId,x:event.clientX,y:event.clientY,grip:onGrip,axis:''};return true;
}
window.addEventListener('pointerdown',event=>{if(tpillDownStart(event)&&tpillDown.grip){event.stopImmediatePropagation();}},true);
window.addEventListener('pointermove',event=>{
  const g=tpillDown;if(!g||g.id!==event.pointerId)return;
  const dx=event.clientX-g.x,dy=event.clientY-g.y;
  if(!g.axis){if(Math.hypot(dx,dy)<8)return;g.axis=dy>0&&dy>Math.abs(dx)?'down':'no';if(g.axis==='no'){tpillDown=null;return;}}
  event.stopImmediatePropagation();g.prev=g.last;g.last={y:event.clientY,t:performance.now()};
  if(!g.layer){
    const pill=tpillDownPill();if(!pill){tpillDown=null;return;}
    g.layer=tpillLayerMake(pill);tpillLayerAt(g.layer,1);
    try{document.body.setPointerCapture(g.id);}catch{}
    tpillQuiet=true;try{closeSheet();}finally{tpillQuiet=false;}
  }
  const L=g.layer,span=Math.max(1,L.from.top-L.to.top),top=Math.max(L.to.top,Math.min(L.from.top,L.to.top+dy));
  tpillLayerAt(L,(L.from.top-top)/span,top);
},true);
function tpillDownEnd(event,cancel){
  const g=tpillDown;if(!g||g.id!==event.pointerId)return;tpillDown=null;event.stopImmediatePropagation();
  try{document.body.releasePointerCapture(g.id);}catch{}
  if(!g.layer){if(g.grip&&!cancel&&!g.axis){tpillDragAt=Date.now();if(typeof sheetMarkDismiss==='function')sheetMarkDismiss();closeSheet();}return;}
  tpillDragAt=Date.now();
  const dy=event.clientY-g.y,v=g.prev&&g.last&&g.last.t>g.prev.t?(g.last.y-g.prev.y)/(g.last.t-g.prev.t):0;
  const back=cancel||(v<-.3)||(dy<120&&!(v>.45));
  if(back)tpillGrow(g.layer);else tpillShrink(g.layer);
}
window.addEventListener('pointerup',event=>tpillDownEnd(event,false),true);
window.addEventListener('pointercancel',event=>tpillDownEnd(event,true),true);
// Касания по ручке такого таймера не доходят до обычного «потяни лист» (он двигал бы весь лист и закрывал его рывком).
for(const type of ['touchstart','touchmove','touchend'])window.addEventListener(type,event=>{
  const grip=event.target.closest?.('#modal-root .exercise-player-sheet .grip');if(!grip||!grip.closest('.sheet').querySelector('.td-root')||!tpillDownPill()||tpillCalm())return;
  event.stopImmediatePropagation();if(event.cancelable)event.preventDefault();
},{capture:true,passive:false});
window.addEventListener('click',event=>{if(Date.now()-tpillDragAt<400&&event.target.closest?.('#modal-root .grip')){event.preventDefault();event.stopImmediatePropagation();}},true);

/* Круглый виджет сам (Астамур 28.11.2026): на экране открытое упражнение на время — снизу сам появляется свёрнутый
 * кружок его таймера. Упражнение ушло с экрана или его свернули — кружок уезжает. Кружок можно смахнуть влево или
 * вправо: он встаёт у того края, оттуда же выезжает и туда же уезжает. Тап по кружку — плашка, как раньше.
 * Идущий таймер не трогаем: он виден всегда (решение 28.11: свёрнутый таймер продолжает идти в виджете). */
const TPILL_SIDE_KEY='sport-timer-widget-side';
function tpillSide(){try{return localStorage.getItem(TPILL_SIDE_KEY)==='right'?'right':'left';}catch{return 'left';}}
function tpillSetSide(side){try{localStorage.setItem(TPILL_SIDE_KEY,side);}catch{}const root=document.getElementById('rest-pill-root');if(root)root.dataset.side=side;}
// Упражнение на время для кружка — то, до которого докрутили: карточка, что стоит на уровне кружка (последняя, чей
// верх выше середины кружка). Она на время — кружок виден, нет — спрятан. Между упражнениями на время кружок стоит,
// меняются только значения (Астамур 02.12.2026: на «Подтягивании» кружок от «Прыжка» выше смотрелся чужим и мигал).
function tpillIdleEi(prev=null){
  const w=state.active,p=w?.exercisePlayer;if(!w||(p&&!p.finished&&(p.running||p.elapsed>0)))return null;
  // Открыт таймер этого упражнения — его плашка остаётся под ним (не прячется): свернул таймер — он сжимается сразу в неё,
  // без кружка, который потом раскрывается (Астамур 03.12.2026).
  const open=document.querySelector('#modal-root .td-root');
  if(open){const ei=Number(open.dataset.playerEi),e=w.exercises[ei];return e&&exerciseHasMetric(e,'seconds')?ei:null;}
  if(document.querySelector('#modal-root .sheet')||!document.querySelector('.active-workout'))return null;
  const cards=[...document.querySelectorAll('.active-workout [data-exercise-card]')].map(card=>({card,r:card.getBoundingClientRect()})).filter(c=>c.r.height);
  const timedAt=y=>{let at=null;for(const c of cards)if(c.r.top<=y)at=c;if(!at||at.r.bottom<0)return null;
    const ei=Number(at.card.dataset.exerciseCard),e=w.exercises[ei],body=document.getElementById('exercise-body-'+ei);
    return e&&body&&!body.hidden&&body.getClientRects().length&&exerciseMetrics(e).includes('seconds')?ei:null;};
  // Запас у стыка карточек: решение меняется, только когда стык ушёл от кружка на TPILL_EDGE в любую сторону, —
  // палец, замерший у стыка, не заставляет кружок мигать (Астамур 02.12.2026).
  const line=innerHeight-TPILL_LINE_FROM_BOTTOM,above=timedAt(line-TPILL_EDGE),below=timedAt(line+TPILL_EDGE);
  if((above==null)===(below==null))return below;
  return prev!=null?(below??above):null;
}
const TPILL_EDGE=40;
// Раскрытая плашка кружка ушла с экрана раскрытой (вернётся раскрытой); сворачивание перед уходом — по времени clip-path.
let tpillIdleOpen=false,tpillIdleFoldTimer=0;const TPILL_FOLD_MS=340;
// Середина кружка от низа экрана (он стоит над нижней панелью). Число постоянное: если брать место самого кружка,
// граница сдвигается, когда он появляется, и он мигает.
const TPILL_LINE_FROM_BOTTOM=136;
function tpillIdleContext(ei){
  const e=state.active.exercises[ei],pre=playerPreview(ei),down=pre.mode!=='stopwatch',next=e.sets.find(s=>!s.done);
  const value=down?(Number(next?.seconds)||playerProgram(pre)[0]?.workSeconds||0):0;
  return {p:null,e,ei,down,running:false,value,progress:0};
}
// Переносит в живой элемент a атрибуты и текст из такого же по устройству элемента b; у корня class и style не трогает.
function tpillMorph(a,b,top){
  for(const {name,value} of [...b.attributes])if(!(top&&(name==='class'||name==='style'))&&a.getAttribute(name)!==value)a.setAttribute(name,value);
  for(const {name} of [...a.attributes])if(!(top&&(name==='class'||name==='style'))&&!b.hasAttribute(name))a.removeAttribute(name);
  if(a.tagName==='INPUT'&&a.value!==b.getAttribute('value'))a.value=b.getAttribute('value')||'';
  const ac=a.childNodes,bc=b.childNodes;
  const same=ac.length===bc.length&&[...ac].every((n,i)=>n.nodeType===bc[i].nodeType&&n.nodeName===bc[i].nodeName);
  if(!same){a.replaceChildren(...[...bc].map(n=>n.cloneNode(true)));return;}
  ac.forEach((n,i)=>{if(n.nodeType===3){if(n.nodeValue!==bc[i].nodeValue)n.nodeValue=bc[i].nodeValue;}else if(n.nodeType===1)tpillMorph(n,bc[i],false);});
}
// Уезжает копия: сам виджет освобождает место сразу, копия доезжает до края и исчезает.
function tpillLeave(pill,side){
  if(!pill?.isConnected||tpillCalm())return;
  const r=pill.getBoundingClientRect(),ghost=pill.cloneNode(true);
  ghost.classList.remove('tp-enter');ghost.classList.add('tp-ghost',side==='right'?'tp-out-r':'tp-out-l');
  Object.assign(ghost.style,{position:'fixed',left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px',margin:'0',zIndex:'70',pointerEvents:'none'});
  ghost.setAttribute('aria-hidden','true');ghost.removeAttribute('tabindex');
  const holder=document.getElementById('rest-pill-root');(holder||document.body).after?.(ghost)||document.body.append(ghost);
  setTimeout(()=>ghost.remove(),320);
}
{const updateFloatingSetBeforeIdle=updateFloatingSet;
 updateFloatingSet=function(root){
  root.dataset.side=tpillSide();
  const was=root.dataset.signature||'',wasIdle=was.startsWith('tidle:');
  const shown=updateFloatingSetBeforeIdle(root);
  if(shown)return true;
  // Идёт перерыв — виден зелёный виджет перерыва, а не кружок таймера (Астамур 29.11.2026).
  const prevEi=wasIdle?Number(was.split(':')[1]):null;
  const ei=typeof tdialRestVisible==='function'&&tdialRestVisible()?null:tpillIdleEi(prevEi);
  if(ei==null){
    if(!wasIdle)return false;
    const pill=root.querySelector('.td-player-pill');
    // Раскрытая плашка уходит в два шага: сначала сворачивается в кружок на месте, потом кружок уезжает.
    // Вернётся — выедет кружком и снова раскроется (Астамур 02.12.2026).
    if(pill&&!pill.classList.contains('is-mini')&&!tpillCalm()){
      if(!root.dataset.tpFolding){root.dataset.tpFolding='1';tpillIdleOpen=true;pill.classList.add('is-mini');
        tpillIdleFoldTimer=setTimeout(()=>{tpillIdleFoldTimer=0;if(!root.dataset.tpFolding)return;delete root.dataset.tpFolding;const p=root.querySelector('.td-player-pill');if(p)tpillLeave(p,root.dataset.side);root.innerHTML='';root.dataset.signature='';tpillMini=true;},TPILL_FOLD_MS);}
      return true;
    }
    if(root.dataset.tpFolding)return true;
    if(pill?.classList.contains('is-mini'))tpillLeave(pill,root.dataset.side);
    if(pill)tpillIdleOpen=!pill.classList.contains('is-mini');
    root.innerHTML='';root.dataset.signature='';return false;
  }
  // Пока плашка сворачивалась, упражнение снова на месте — разворачиваем обратно, без ухода.
  if(root.dataset.tpFolding){delete root.dataset.tpFolding;clearTimeout(tpillIdleFoldTimer);tpillIdleFoldTimer=0;tpillIdleOpen=false;root.querySelector('.td-player-pill')?.classList.remove('is-mini');tpillMini=false;}
  const c=tpillIdleContext(ei),signature='tidle:'+ei+':'+c.down;
  if(was!==signature){
    // Кружок уже стоит и перешёл на другое упражнение — это тот же самый кружок: меняются только значения внутри,
    // сам элемент не пересоздаётся (новый элемент со стеклом в Safari заметно мигал — Астамур 02.12.2026, v112).
    const old=wasIdle&&root.querySelector('.td-player-pill');
    if(old){const t=document.createElement('div');t.innerHTML=tdialPlayerPillMarkup(c);tpillMorph(old,t.firstElementChild,true);root.dataset.signature=signature;}
    else{
      root.innerHTML=tdialPlayerPillMarkup(c);root.dataset.signature=signature;tpillSetMini(true);
      const pill=root.querySelector('.td-player-pill');if(pill){pill.classList.add('is-mini','tp-enter','tp-still');setTimeout(()=>{pill.classList.remove('tp-enter');
        // Уезжала раскрытой — выехала кружком и раскрывается обратно.
        if(tpillIdleOpen&&pill.isConnected){tpillIdleOpen=false;tpillSetMini(false);}},360);}
    }
  }
  const input=root.querySelector('[data-tdial-pill-time]');if(input)input.value=playerDisplay(c.value,c.down);
  if(typeof positionFloatingRest==='function')positionFloatingRest(root);return true;
 };}
// Прокрутка и сворачивание карточек меняют, что на экране, — виджет пересчитывается (не чаще кадра).
{let queued=false;document.addEventListener('scroll',()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;if(state.active&&typeof updateFloatingRest==='function')updateFloatingRest();});},{capture:true,passive:true});}
// Смахнуть кружок влево или вправо — он встаёт у того края.
{let sw=null;
 window.addEventListener('pointerdown',event=>{const pill=event.target.closest?.('#rest-pill-root .td-player-pill.is-mini');sw=pill?{pill,x:event.clientX,y:event.clientY,dx:0,on:false}:null;},true);
 window.addEventListener('pointermove',event=>{if(!sw)return;const dx=event.clientX-sw.x,dy=event.clientY-sw.y;if(!sw.on&&Math.abs(dx)>10&&Math.abs(dx)>Math.abs(dy))sw.on=true;if(!sw.on)return;sw.dx=dx;sw.pill.style.transition='none';sw.pill.style.translate=dx+'px 0';},true);
 const end=()=>{if(!sw)return;const {pill,dx,on}=sw;sw=null;if(!on)return;tpillDragAt=Date.now();pill.style.transition='';pill.style.translate='';if(Math.abs(dx)>40)tpillSetSide(dx>0?'right':'left');};
 window.addEventListener('pointerup',end,true);window.addEventListener('pointercancel',end,true);}
