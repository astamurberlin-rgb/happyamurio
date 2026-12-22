/* Показ макета: пульт (вид, прозрачность, сценарии) и «палец», который проходит сценарий сам на настоящем приложении.
 * Коснулся экрана во время показа — показ останавливается, дальше управляет человек. Только лаборатория. — Claude · 23.12.2026 */
(function(){
'use strict';
const $=(s,r)=>(r||document).querySelector(s),$$=(s,r)=>Array.from((r||document).querySelectorAll(s));
const G=window.DayGuide;if(!G)return;
const wait=ms=>new Promise(r=>setTimeout(r,ms)),chat=$('#day-chat'),thread=$('.dc-thread'),field=$('#day-chat textarea'),send=$('#day-chat [type=submit]');
const NOTE={sheet:'Чат опускается вниз целиком: видно последний ответ и строку ввода. Ближе всего к твоей идее.',
 card:'Одна карточка над меню, страницы видно больше всего. Строка ввода появляется по микрофону.',
 bare:'Облачка висят прямо над страницей, без листа. Самый лёгкий вид, но текст спорит со страницей.'};
const pill=document.createElement('button');pill.type='button';pill.className='dm-pill';pill.textContent='Макет';pill.hidden=true;
const box=document.createElement('section');box.className='dm';box.hidden=true;box.setAttribute('aria-label','Пульт макета');
box.innerHTML='<button type="button" class="dm-x" aria-label="Закрыть пульт">×</button><h2>Чат показывает дорогу</h2>'+
 '<p>Настоящий Day с вымышленными записями. Коснись экрана во время показа, и дальше управляешь ты.</p>'+
 '<span class="dm-row">Свёрнутый чат</span><div class="dm-seg">'+[['sheet','Лист'],['card','Карточка'],['bare','Облачка']].map(v=>'<button type="button" data-v="'+v[0]+'">'+v[1]+'</button>').join('')+'</div><p class="dm-note"></p>'+
 '<div class="dm-range"><label for="dmA">Прозрачность</label><input id="dmA" type="range" min="0" max="80" step="5"><output></output></div>'+
 '<span class="dm-row">Показ: «Где настроить новый раздел?»</span><div class="dm-go"><button type="button" class="main" data-run="show">Покажи</button><button type="button" class="main" data-run="self">Настрой сам</button><button type="button" class="wide" data-run="hand">Попробую руками</button></div>';
const finger=document.createElement('div');finger.className='dm-finger';finger.innerHTML='<i></i>';
document.body.append(finger,box,pill);
let view='sheet',clear=50,token=0,base=null,fx=innerWidth*.8,fy=innerHeight*.7;
function paint(){$$('[data-v]',box).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===view)));$('.dm-note',box).textContent=NOTE[view];$('#dmA').value=clear;$('output',box).textContent=clear+'%';G.view(view);G.alpha(1-clear/100)}
function open(){halt();box.hidden=false;pill.hidden=true}
function shut(){box.hidden=true;pill.hidden=false}
box.addEventListener('click',e=>{const v=e.target.closest('[data-v]'),r=e.target.closest('[data-run]');
 if(v){view=v.dataset.v;paint()}else if(e.target.closest('.dm-x'))shut();else if(r)start(r.dataset.run)});
$('#dmA').addEventListener('input',e=>{clear=+e.target.value;paint()});
pill.addEventListener('click',open);
function halt(){token++;finger.classList.remove('on')}
document.addEventListener('pointerdown',e=>{if(e.isTrusted&&finger.classList.contains('on')&&!e.target.closest('.dm,.dm-pill')){halt();pill.textContent='Макет';if(typeof toast==='function')toast('Дальше управляешь ты')}},true);

/* палец */
const live=t=>{if(t!==token)throw 'stop'};
const mid=el=>{const r=el.getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]};
const smooth=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
function put(x,y,k){fx=x;fy=y;finger.style.transform='translate('+x+'px,'+y+'px) scale('+(k||1)+')'}
async function move(t,x,y,ms,on){const a=fx,b=fy,d=ms||Math.min(760,260+Math.hypot(x-a,y-b)*1.1),t0=performance.now();
 for(;;){live(t);const u=Math.min(1,(performance.now()-t0)/d),e=smooth(u);put(a+(x-a)*e,b+(y-b)*e,on?.84:1);if(on)on(fx,fy);if(u>=1)return;await new Promise(r=>requestAnimationFrame(r))}}
async function tap(t,find,act){let el;for(let i=0;i<60&&!(el=typeof find==='function'?find():$(find));i++){await wait(100);live(t)}if(!el)throw 'stop';
 await move(t,...mid(el));const p=mid(el);if(Math.hypot(p[0]-fx,p[1]-fy)>6)await move(t,...p,200);
 put(fx,fy,.8);finger.classList.remove('tap');void finger.offsetWidth;finger.classList.add('tap');await wait(150);live(t);put(fx,fy,1);if(act)act(el);else el.click();await wait(200);live(t)}
const button=name=>()=>$$('.dc-options:not([hidden]):not(.dg-wait) button',thread).reverse().find(b=>b.textContent===name&&!b.disabled&&b.offsetParent);
async function letters(t,el,text,name){for(let i=1;i<=text.length;i++){live(t);el.value=text.slice(0,i);if(name)el.parentNode.setAttribute('data-v',el.value);else el.dispatchEvent(new Event('input',{bubbles:true}));await wait(text[i-1]===' '?70:46)}}
async function say(t,text){if(getComputedStyle($('.dc-compose')).opacity<.5)await tap(t,'#fab');await wait(350);await letters(t,field,text);await wait(380);await tap(t,()=>send)}
/* дождаться ответа и дать его прочитать: длиннее ответ — дольше пауза */
async function heard(t,ms){let m;for(let i=0;i<80;i++){await wait(100);live(t);m=$$('.dc-msg:not(.dc-mine)',thread).pop();if(m&&!$('.dg-cur',m)&&(!m.ready||await Promise.race([m.ready.then(()=>true),wait(1)])))break}await wait(Math.max(ms||900,Math.min(2400,(m?m.textContent.length:0)*20)));live(t)}
/* потянуть чёрточку настоящим жестом */
async function pull(t,to,ms){const g=$('#day-chat .grip'),[x,y]=mid(g);await move(t,x,y);const ev=(n,Y)=>g.dispatchEvent(new PointerEvent(n,{bubbles:true,cancelable:true,pointerId:88,pointerType:'touch',isPrimary:true,button:n==='pointermove'?-1:0,clientX:x,clientY:Y}));
 put(x,y,.84);ev('pointerdown',y);try{await move(t,x,to,ms||760,(a,b)=>ev('pointermove',b));await wait(90)}finally{ev('pointerup',fy)}await wait(520);live(t)}

function reset(){
 G.reset();if(typeof closeCard==='function')try{closeCard()}catch(e){}
 if(!base)base=JSON.stringify(DB.sections);else{DB.sections.splice(0,DB.sections.length,...JSON.parse(base));save()}
 thread.replaceChildren();field.value='';field.dispatchEvent(new Event('input',{bubbles:true}));
 go('day');try{renderDay()}catch(e){}const d=$('[data-screen="day"]');d.scrollTop=0;
}
async function start(kind){
 halt();const t=token;shut();reset();paint();
 if(kind==='hand'){await wait(250);go('day-chat');await wait(500);G.say('Спроси, где что лежит, — словами или отсюда:',['Где настроить новый раздел?','Где поменять тему?','Где прошлые дни?','Как скачать данные?'].map(q=>({name:q,raw:true,run:()=>G.ask(q)})));return}
 pill.textContent='Стоп';put(innerWidth*.72,innerHeight*.62,1);finger.classList.add('on');
 try{
  await wait(500);await tap(t,'#fab');await wait(700);live(t);
  await say(t,'Где мне настроить новый раздел?');await heard(t,900);
  if(kind==='show')await show(t);else await self(t);
  await wait(900);live(t);finger.classList.remove('on');pill.textContent='Макет';open();
 }catch(e){if(e!=='stop')throw e;pill.textContent='Макет'}
}
async function show(t){
 await tap(t,button('Покажи'));await wait(900);await heard(t,900);
 await tap(t,()=>$$('[data-screen="settings"] button').find(b=>/^Настроить разделы/.test(b.textContent.trim())));await heard(t,900);
 await tap(t,'#dayPeriods [data-dp="add"]');await wait(700);await heard(t,700);
 const name=()=>$('#dayPeriods .dp-open .dp-nmi');await tap(t,name,()=>{});await letters(t,name(),'Учёба',true);await wait(300);name().dispatchEvent(new Event('change',{bubbles:true}));await heard(t,900);
 await say(t,'с 10 до 18');await wait(1500);await heard(t,1700);
 await pull(t,innerHeight*.07,800);await wait(1500);live(t);          // развернуть за чёрточку
 await pull(t,innerHeight*.6,760);await wait(900);live(t);            // и снова вниз
 await tap(t,button('На главном'));await wait(500);await heard(t,1500);
 await tap(t,button('Готово'));await wait(700);
}
async function self(t){
 await tap(t,button('Настрой сам'));await heard(t,600);
 await say(t,'Учёба');await heard(t,600);
 await say(t,'с 10 до 18');await heard(t,1500);
 await tap(t,button('Покажи'));await wait(900);await heard(t,1300);
 await say(t,'с 11 до 17');await wait(1500);await heard(t,1500);
 await tap(t,button('На главном'));await wait(500);await heard(t,1400);
 await tap(t,button('Готово'));await wait(700);
}
window.DayGuideDemo={running:()=>finger.classList.contains('on'),start,open,set(v,a){view=v||view;if(a!=null)clear=a;paint()}};
/* пульт — когда лаборатория вошла и показала главную */
(async()=>{for(let i=0;i<150;i++){await wait(200);if(typeof DB!=='undefined'&&DB.sections&&DB.sections.length&&typeof DayData!=='undefined'&&DayData.signedIn&&DayData.signedIn()&&!document.body.classList.contains('loading')&&!$('#splash')?.offsetParent)break}
 await wait(500);paint();open()})();
})();
