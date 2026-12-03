/* Лаборатория: плашка с цифрами клавиатуры для пробы на iPhone (happy-keyboard.js). Только лабораторная и пробная копии
 * (scripts/lab/build-app-lab.py --keyboard-badge); в выпуски не попадает.
 * Показывает то, что страница знает о себе: высоту окна, видимую часть и её сдвиг, место меню и строки ввода,
 * скрыта ли нижняя зона и видит ли страница клавиатуру. Нажатия пропускает сквозь себя. Снимок экрана с плашкой — и видно,
 * что телефон сделал со страницей.
 * — Claude · 02.12.2026 */
(function(){
'use strict';
var box=document.createElement('div');
box.setAttribute('aria-hidden','true');
box.style.cssText='position:fixed;left:8px;bottom:calc(var(--happy-kb-bottom,0px) + 150px);z-index:2147483647;pointer-events:none;'+
 'padding:6px 8px;border-radius:10px;background:rgba(0,0,0,.72);color:#fff;font:600 11px/1.35 ui-monospace,Menlo,monospace;white-space:pre;max-width:60vw';
function place(el,k){        // где стоит в видимой части: от её верха
 if(!el)return 'нет';
 var c=getComputedStyle(el),r=el.getBoundingClientRect(),top=k.seenAt?k.seenAt[0]:0;
 if(c.display==='none'||!r.height)return 'нет на экране';
 if(c.visibility==='hidden'||+c.opacity<0.02)return 'скрыто';
 return Math.round(r.top-top)+'–'+Math.round(r.bottom-top);
}
// Проба «одна полоса»: адрес с ?strip — основной цвет страницы не меняется, цвет под страницей задаёт только полоса.
if(/[?&]strip\b/.test(location.search))document.documentElement.setAttribute('data-happy-kb-strip-only','');
// Как курсор попал в поле и что было после: «мы» — курсор поставил общий код (телефон не должен подъезжать),
// «телефон» — сам телефон; дальше — сколько раз после этого телефон сдвигал страницу.
var how='—',ours=false,moves=0;
document.addEventListener('mousedown',function(e){ours=e.defaultPrevented},false);
document.addEventListener('focusin',function(e){var t=e.target;moves=0;how=(ours?'мы':'телефон')+' '+(t.type||t.tagName.toLowerCase())+(t.closest&&t.closest('[data-happy-kb-under]')?' в разделе':' вне раздела');ours=false},true);
if(window.visualViewport)visualViewport.addEventListener('scroll',function(){if(visualViewport.offsetTop>1){moves++;how=how.replace(/ · сдвигов \d+$/,'')+' · сдвигов '+moves}});
function nested(){try{return window.self!==window.top}catch(e){return true}}
function draw(){
 var k=window.HappyKeyboard&&HappyKeyboard.state();
 if(!k){box.textContent='клавиатура: кода нет';return}
 // Плашка стоит над клавиатурой и там, где числа --happy-kb-* на страницу не пишутся (нет главного экрана с пометкой — Sport).
 var framed=!!document.querySelector('[data-happy-kb-frame]');
 box.style.bottom='calc(var(--happy-kb-bottom,'+k.bottom+'px) + 150px)';
 var home=navigator.standalone===true||(window.matchMedia&&matchMedia('(display-mode: standalone)').matches);
 box.textContent=
  'окно '+k.window+' · видно '+k.visible+' · сдвиг '+k.shift+'\n'+
  'не видно: сверху '+k.top+' · снизу '+k.bottom+' · часы '+k.safeTop+' из '+k.safeTopRest+'\n'+
  'меню '+place(document.querySelector('.dock'),k)+'\n'+
  'строка ввода '+place(document.querySelector('.mlCompRow,.dc-compose'),k)+' из '+(k.seenAt?k.seenAt[1]-k.seenAt[0]:k.visible)+'\n'+
  'поле: '+(k.open?'да':'нет')+' · клавиатуру вижу: '+(k.seen?'да':'нет')+' · верю: '+(k.trusted?'да':'нет')+'\n'+
  'экран подогнан: '+(!framed?'здесь не нужно':document.querySelector('.happy-kb-frame')?'да':k.seen?'нет, он под клавиатурой':'нет')+' · поправка '+k.nudge[0]+' / '+k.nudge[1]+'\n'+
  'цвет под страницей: '+(k.floor||'нет')+(document.documentElement.hasAttribute('data-happy-kb-strip-only')?' · одна полоса':'')+'\n'+
  'под клавиатурой: '+(k.beneath?'да':'нет')+' · страница '+k.pageY+' из '+k.restY+' · возвращал '+k.backs+' · '+how+'\n'+
  (nested()?'во вложенном окне':'страница сама')+(home?' · значок':'')+(k.phone?'':' · не телефон');
}
function start(){document.body.appendChild(box);draw();setInterval(draw,250);
 if(window.visualViewport){visualViewport.addEventListener('resize',draw);visualViewport.addEventListener('scroll',draw)}}
if(document.body)start();else document.addEventListener('DOMContentLoaded',start);
})();
