/* Прокрутка за открытым листом или окном — один кусок на Day, Meal и Sport.
   Астамур 21.11.2026 (аудит, «Свой период»): «за размытым фоном можно скролить, это много где ещё такое».
   На iPhone `overflow:hidden` у body не останавливает прокрутку пальцем: страница под листом едет.
   Здесь: пока палец ведёт по слою поверх страницы (лист, затемнение, окно), прокручивается только то,
   что внутри слоя и само умеет прокручиваться, и только пока ему есть куда; дальше жест гасится и
   страница под слоем стоит. Касания вне таких слоёв не трогаем — обычные экраны прокручиваются как раньше.
   Слои перечислены ниже (полный проход по Day, Meal и Sport 02.12.2026 — все слои с position:fixed поверх страницы): листы Day и Meal (.imp), окна Day (.jDlgW, .icLayer), листы и окна Sport (.overlay,
   .exercise-ask, .workout-pop) и лист-раздел Sport (.panel-screen: тренировка, упражнение — Астамур 02.12.2026:
   «по пустому месту вожу вниз-вверх — прокручивается экран за открытой страницей»), общие экраны (.hs-sheet-layer, .hm-dialog-shade), окна Meal (.meal-modal), нижнее меню трёх приложений (.dock — 12.12.2026: палец у кружка меню над листом занятия тянул страницу под листом).
   — Claude · 21.11.2026 */
(function(root){
 'use strict';
 if(!root.document||root.HappyScrollLock)return;
 const doc=root.document;
 const LAYERS='.imp.on,.jDlgW,.icLayer,.overlay,.panel-screen,.exercise-ask,.workout-pop,.hs-sheet-layer,.hm-dialog-shade,.meal-modal'
  // проход по трём приложениям 02.12.2026: остальные слои поверх страницы
  +',.hs-page,.hm-dialog,.hs-delete-dialog,.hsel-layer,.hm-menu,.ask,.food-counter-editor,.jShot,.jd-dialog,.mlFanScrim,.meal-report,.up-editor,.set-name-menu,.wf-ex-menu'
  // нижнее меню лежит поверх листов: протягивание по нему никогда не двигает страницу, как в приложениях iPhone, нажатия как раньше (Астамур 12.12.2026)
  +',.dock';
 let y0=0,x0=0,layer=null;
 function scrollsY(el){
  if(el.scrollHeight<=el.clientHeight+1)return false;
  const o=getComputedStyle(el).overflowY;return o==='auto'||o==='scroll';
 }
 function scrollsX(el){
  if(el.scrollWidth<=el.clientWidth+1)return false;
  const o=getComputedStyle(el).overflowX;return o==='auto'||o==='scroll';
 }
 doc.addEventListener('touchstart',e=>{
  const t=e.touches[0];if(!t)return;y0=t.clientY;x0=t.clientX;
  layer=e.target.closest?e.target.closest(LAYERS):null;
 },{passive:true,capture:true});
 doc.addEventListener('touchmove',e=>{
  if(!layer||!layer.isConnected||e.touches.length>1)return;
  const t=e.touches[0],dy=t.clientY-y0,dx=t.clientX-x0;
  // поля ввода с выделением текста, ползунки и свои жесты (touch-action) решают сами
  const tag=e.target.tagName;if(tag==='INPUT'&&e.target.type==='range')return;
  for(let el=e.target;el&&el!==layer.parentElement;el=el.parentElement){
   if(Math.abs(dx)>Math.abs(dy)){if(scrollsX(el))return;continue}
   if(!scrollsY(el))continue;
   const top=el.scrollTop<=0,bottom=el.scrollTop+el.clientHeight>=el.scrollHeight-1;
   if((dy>0&&!top)||(dy<0&&!bottom))return;   // внутри есть куда ехать — пусть едет
   break;                                       // упёрлись в край — дальше страницу не тянем
  }
  if(e.cancelable)e.preventDefault();
 },{passive:false,capture:true});
 root.HappyScrollLock={layers:LAYERS};
})(globalThis);
