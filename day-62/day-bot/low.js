/* Свёрнутый чат дня (Астамур, 23.12.2026: «свернуть его чуть-чуть ниже… прозрачным немножко… и потом можно обратно развернуть
   за чёрточку»; из трёх видов выбрал «облачка»). Чат тот же, #day-chat: переписка, строка ввода и правила бота работают и внизу,
   а под ним живая страница — её листают и нажимают. Вид — guide.css, образец — дизайн-система, «Свёрнутый чат».

   Три места: во весь экран · внизу (высота по последнему ответу бота) · закрыт.
   Чёрточка: тянешь — чат едет за пальцем, нажал — следующее место; с клавиатуры — Enter и стрелки, Escape закрывает.
   Весь ответ внизу виден — тянуть можно и за облачко. Во весь экран — с любого места, когда переписка в самом начале
   (правило листов Day, 30.11.2026).

   Страницы меняет go() из index.html: она зовёт leave(имя) до перехода и moved(имя) после. Чат внизу остаётся поверх
   страниц PAGES; раздел, дневник и остальные экраны его закрывают. — Claude */
(()=>{
 'use strict';
 const app=document.querySelector('.app'),chat=document.getElementById('day-chat');
 if(!app||!chat||!chat.querySelector||!window.MutationObserver)return;
 const thread=chat.querySelector('.dc-thread'),form=chat.querySelector('.dc-compose'),grip=chat.querySelector('.grip');
 const PAGES=['day','trends','links','settings','marks'];
 const el=(tag,cls)=>{const x=document.createElement(tag);x.className=cls;return x;};
 const glass=el('i','dcl-glass'),step=el('span','dcl-step');chat.prepend(glass);grip.after(step);

 /* over — чат лежит слоем над страницей; rest — где стоит: full, low, off или moving */
 const S={over:false,rest:'off',y:0,low:0,under:'day',scroll:0,head:null,drag:null,own:false,ate:0,move:0};
 const heard=[],gone=[];   // кому сказать: человек перешёл на другую страницу; чат закрылся
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),H=()=>app.clientHeight;
 const calm=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
 const ms=name=>(parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--happy-motion-'+name))||.3)*1000;
 const page=()=>app.querySelector('.screen.on:not(#day-chat)');
 const kbOn=()=>document.documentElement.classList.contains('happy-kb');
 /* Клавиатура открыта для поля страницы (название раздела): страница остаётся под ней, поэтому чат поднимаем сами, без строки ввода */
 const pageField=()=>{const a=document.activeElement;return kbOn()&&a&&!chat.contains(a)&&a.matches('input,textarea,[contenteditable]');};
 function kbGap(){
  if(!pageField()||!window.visualViewport)return 0;
  const gap=app.getBoundingClientRect().bottom-(visualViewport.offsetTop+visualViewport.height);
  return gap>120?gap:0;
 }

 /* ── сколько места нужно внизу: ответ бота на последнюю фразу; у шага дороги — сам шаг (head) ── */
 function answerHeight(){
  const kids=Array.from(thread.children).filter(x=>x.offsetHeight&&!x.hidden);
  if(!kids.length)return 60;
  let from=null;
  for(let i=kids.length-1;i>=0;i--){
   const k=kids[i];if(k.classList.contains('dc-mine'))break;
   if(k.classList.contains('dc-msg')){from=k;if(k===S.head)break;}
  }
  const last=kids[kids.length-1];
  return last.offsetTop+last.offsetHeight-(from||last).offsetTop;
 }
 function lowTop(){
  const st=chat.style,p=st.getPropertyValue('--low-p'),k=st.getPropertyValue('--low-k');
  st.setProperty('--low-p','1');st.setProperty('--low-k',pageField()?'0':'1');   // меряем в том виде, в каком чат встанет
  const cs=getComputedStyle(thread),want=parseFloat(cs.paddingTop)+answerHeight()+parseFloat(cs.paddingBottom),max=H()*(kbOn()?.8:.6);
  if(p)st.setProperty('--low-p',p);if(k)st.setProperty('--low-k',k);
  const floor=H()-kbGap(),y=clearField(floor-Math.min(want,max),floor);
  chat.classList.toggle('dcl-long',want>floor-y+1);
  return Math.round(y);
 }
 /* человек печатает в поле страницы — чат его не накрывает: сначала подвинуть страницу, не хватило — чат ниже */
 function clearField(y,floor){
  const a=pageField()&&document.activeElement;if(!a)return y;
  const air=56,top=app.getBoundingClientRect().top,sc=a.closest('.screen');   // 40 — начало стекла над чатом и зазор
  let over=a.getBoundingClientRect().bottom-top+air-y;
  if(over>0&&sc){sc.scrollTop+=over;over=a.getBoundingClientRect().bottom-top+air-y;}
  return over>0?Math.min(floor,y+over):y;
 }
 /* ── поставить чат на высоту y: 0 — во весь экран, S.low — внизу, H — за краем ── */
 function put(y){
  const low=S.low||lowTop(),p=clamp(y/low,0,1),bar=pageField()?0:1,st=chat.style,body=document.body.style;
  S.y=y;
  st.top=y+'px';st.bottom=(kbGap()*p-Math.max(0,y-low))+'px';
  st.setProperty('--low-p',p.toFixed(4));st.setProperty('--low-k',(1-p*(1-bar)).toFixed(4));
  chat.classList.toggle('dcl-nobar',!bar&&p>.6);
  body.setProperty('--low-page',clamp((p-.2)/.55,0,1).toFixed(3));
  body.setProperty('--low-h',Math.max(0,H()-Math.max(y,low*.55))+'px');
  thread.scrollTop=thread.scrollHeight;
 }
 /* кривая листа, --happy-ease-sheet: cubic-bezier(.25,.8,.25,1) */
 function ease(t){
  let a=0,b=1,m=t;
  for(let i=0;i<16;i++){m=(a+b)/2;const x=3*(1-m)*(1-m)*m*.25+3*(1-m)*m*m*.25+m*m*m;if(x<t)a=m;else b=m;}
  return 3*(1-m)*(1-m)*m*.8+3*(1-m)*m*m+m*m*m;
 }
 /* Прерванное движение отпускает того, кто его ждал: slide() вернёт false */
 function halt(){cancelAnimationFrame(S.frame);clearTimeout(S.safe);S.move++;const free=S.free;S.free=null;if(free)free(false);}
 function slide(to,time){
  halt();
  const from=S.y;
  if(calm()||!time||Math.abs(to-from)<1){put(to);return Promise.resolve(true);}
  return new Promise(res=>{
   const t0=performance.now(),id=S.move;S.free=res;
   const done=()=>{if(S.move!==id)return;S.move++;S.free=null;cancelAnimationFrame(S.frame);clearTimeout(S.safe);put(to);res(true);};
   const tick=now=>{if(S.move!==id)return;const t=clamp((now-t0)/time,0,1);put(from+(to-from)*ease(t));if(t<1)S.frame=requestAnimationFrame(tick);else done();};
   S.frame=requestAnimationFrame(tick);S.safe=setTimeout(done,time+250);   // вкладка в фоне кадров не даёт
  });
 }

 /* ── места ── */
 function label(){grip.setAttribute('aria-label',S.over?'Развернуть чат':'Свернуть чат');}
 const micSays=()=>{if(typeof updateDayDiskLabel==='function')updateDayDiskLabel(S.over?'day-chat':'day');};
 /* Из чата во весь экран — слоем над страницей, пока не сдвигая. Страница открывается обычным переходом: перерисована и свежая */
 function lift(){
  if(S.over)return;
  chat.classList.add('dcl');document.body.classList.add('dcl-over');
  S.over=true;S.y=0;S.low=0;S.own=true;
  try{go(S.under);}finally{S.own=false;}
  S.low=lowTop();put(0);if(page())page().scrollTop=S.scroll;   // запас снизу уже есть — место у конца страницы не теряется
  label();micSays();
 }
 function drop(){
  halt();S.over=false;S.rest='off';S.y=0;S.head=null;
  chat.classList.remove('dcl','dcl-low','dcl-long','dcl-nobar','dcl-hint','dcl-away');
  for(const v of ['top','bottom','--low-p','--low-k'])chat.style.removeProperty(v);
  document.body.classList.remove('dcl-over');
  for(const v of ['--low-page','--low-h'])document.body.style.removeProperty(v);
  label();
 }
 async function low(time){
  if(!S.over){if(!chat.classList.contains('on'))return false;lift();}
  chat.classList.add('dcl-low');S.rest='low';S.low=lowTop();
  const ok=await slide(S.low,time==null?ms('sheet'):time);
  if(ok){refit(160);fitted.forEach(f=>f());}
  return ok;
 }
 async function full(){
  if(!S.over)return;
  chat.classList.remove('dcl-low','dcl-hint');S.rest='moving';
  if(!await slide(0,ms('sheet')))return;
  const at=page()?page().scrollTop:0;                                          // запас снизу сейчас уйдёт, и страница подпрыгнет — место помним до этого
  drop();go('day-chat');S.scroll=at;S.rest='full';
 }
 async function close(){
  if(!S.over||chat.classList.contains('dcl-away'))return;
  gone.forEach(f=>f());
  S.rest='moving';chat.classList.add('dcl-away');
  if(chat.contains(document.activeElement))document.activeElement.blur();
  await slide(H()+20,ms('sheet')*.76);
  if(!S.over)return;
  drop();window.DayScaleChat?.navigate(S.under,'day-chat');micSays();
 }

 /* ── переходы приложения ── */
 function leave(name){
  const was=(app.querySelector('.screen.on')||{dataset:{}}).dataset.screen;
  if(name==='day-chat'){
   if(S.over){if(!chat.classList.contains('dcl-away')){full();return true;}drop();}
   if(was!=='day-chat'){S.under=PAGES.includes(was)?was:was==='day-chat-rules'?'settings':'day';S.scroll=S.under===was?page().scrollTop:0;}
   S.rest='full';return false;
  }
  if(S.over&&!PAGES.includes(name))close();
  else if(!S.over)S.rest='off';
  return false;
 }
 function moved(name){
  if(!S.over||!PAGES.includes(name))return;
  S.under=name;put(S.y);micSays();
  if(!S.own)heard.forEach(f=>f(name));
 }
 /* открыть страницу под чатом, не считая это уходом человека */
 function open(name){
  if(!S.over){S.under=name;S.scroll=0;return;}
  S.own=true;try{go(name);}finally{S.own=false;}
 }

 /* ── ответ прибавился, строка ввода выросла, выехала клавиатура — чат внизу встаёт по росту ответа ── */
 let fitTimer=0;const fitted=[];
 function refit(time){
  if(!S.over||S.drag?.on||S.rest!=='low')return;
  const y=lowTop();
  if(Math.abs(y-S.low)<1&&Math.abs(S.y-y)<1){put(y);return;}
  S.low=y;slide(y,time==null?ms('chat-low-fit'):time).then(ok=>{if(ok)fitted.forEach(f=>f());});
 }
 const later=time=>{clearTimeout(fitTimer);fitTimer=setTimeout(()=>refit(time),16);};
 new MutationObserver(()=>later()).observe(thread,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['hidden','disabled']});
 if(window.ResizeObserver){new ResizeObserver(()=>later(0)).observe(app);new ResizeObserver(()=>later(120)).observe(form);}
 if(window.visualViewport)for(const e of ['resize','scroll'])visualViewport.addEventListener(e,()=>later(0));
 document.addEventListener('focusin',()=>{if(S.over)setTimeout(()=>refit(200),30);});
 document.addEventListener('focusout',()=>{if(S.over)setTimeout(()=>refit(200),180);});

 /* ── палец ── */
 const TAP='button,input,textarea,select,a,label,[role="button"]';
 const picking=()=>document.body.classList.contains('hcsOn');   // идёт выбор сообщений — у него свои жесты
 chat.addEventListener('pointerdown',e=>{
  if(e.button>0||picking()||S.drag?.on)return;
  const onGrip=grip.contains(e.target),big=chat.classList.contains('on');
  const answer=S.over&&S.rest==='low'&&!chat.classList.contains('dcl-long')&&thread.contains(e.target);
  const pull=big&&thread.scrollTop<=0&&thread.contains(e.target)&&!e.target.closest(TAP);
  if(!onGrip&&!answer&&!pull)return;
  if(onGrip)e.preventDefault();
  S.drag={id:e.pointerId,x0:e.clientX,y0:e.clientY,from:S.over?S.y:0,y:e.clientY,t:e.timeStamp,v:0,on:false,grip:onGrip,big,pull:pull&&!onGrip};
 });
 document.addEventListener('pointermove',e=>{
  const d=S.drag;if(!d||e.pointerId!==d.id)return;
  const dy=e.clientY-d.y0,dx=Math.abs(e.clientX-d.x0);
  if(!d.on){
   if(picking()){S.drag=null;return;}
   if(d.pull&&(dy<-6||dx>10&&dx>Math.abs(dy))){S.drag=null;return;}   // листает переписку или тянет её вбок — время сообщений
   const slack=d.grip?4:10;
   if(Math.abs(dy)<slack||!d.grip&&Math.abs(dy)<=dx*1.5)return;
   d.on=true;if(d.big)lift();halt();d.from=S.y;d.y0+=Math.sign(dy)*slack;chat.classList.remove('dcl-hint');
   try{chat.setPointerCapture(e.pointerId);}catch(_){ /* палец уже ушёл */ }
  }
  if(e.timeStamp>d.t)d.v=.6*d.v+.4*(e.clientY-d.y)/(e.timeStamp-d.t);   // время касания, а не обработки: первый кадр над страницей бывает долгим
  d.t=e.timeStamp;d.y=e.clientY;
  const y=Math.max(0,d.from+e.clientY-d.y0);
  chat.classList.toggle('dcl-low',y>S.low*.72);put(y);
 });
 function lose(e,cancel){
  const d=S.drag;if(!d||e.pointerId!==d.id)return;
  S.drag=null;
  if(!d.on){if(d.grip&&!cancel)d.big?low():full();return;}
  S.ate=performance.now();
  const v=e.timeStamp-d.t>70?0:d.v,aim=S.y+v*170,big=d.from<S.low*.5;   // палец постоял — броска нет
  if((big?S.y:aim)>S.low+(H()-S.low)*.42){close();return;}              // из чата во весь экран одним броском не закрыть
  if(v<-.45||v<=.45&&aim<S.low*.5){full();return;}                       // короткий быстрый бросок — на следующее место
  low(Math.abs(S.y-S.low)<40?220:360);
 }
 document.addEventListener('pointerup',e=>lose(e));document.addEventListener('pointercancel',e=>lose(e,true));
 /* переписка в самом начале и палец пошёл вниз — телефон её не прокручивает, лист тянем мы */
 thread.addEventListener('touchmove',e=>{const d=S.drag;if(d&&d.pull&&e.cancelable&&(d.on||e.touches[0].clientY>d.y0))e.preventDefault();},{passive:false});
 /* тянул, а не нажимал */
 chat.addEventListener('click',e=>{if(performance.now()-S.ate<350&&S.ate){e.stopPropagation();e.preventDefault();}},true);
 grip.addEventListener('keydown',e=>{
  if(!['Enter',' ','ArrowUp','ArrowDown'].includes(e.key))return;
  e.preventDefault();e.stopPropagation();
  if(e.key==='ArrowUp')full();
  else if(e.key==='ArrowDown')S.over?close():low();
  else S.over?full():low();
 });
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&S.over&&!e.defaultPrevented&&!document.querySelector('dialog[open],.icLayer.on,.ask.on,.imp.on'))close();});
 label();

 window.DayChatLow={
  on:()=>S.over,state:S,low,full,close,leave,moved,open,
  step(text){step.textContent=text||'';},
  head(box){S.head=box;later();},                     // с этого сообщения начинается то, что видно внизу
  hint(){chat.classList.add('dcl-hint');},            // чёрточка один раз качнётся: за неё тянут
  floor:()=>app.getBoundingClientRect().top+(S.over?(S.rest==='low'?S.low:S.y):H()),   // нижний край видимой части страницы
  onmove:f=>heard.push(f),onclose:f=>gone.push(f),onfit:f=>fitted.push(f)
 };
})();
