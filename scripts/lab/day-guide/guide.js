/* Макет «чат показывает дорогу» (Amurio Day, просьба Астамура 23.12.2026). Только лаборатория (build-app-lab.py --guide).
 *
 * 1. Свёрнутый чат. Чёрточку тянут вниз — чат опускается, под ним живая страница; вверх — разворачивается; ещё ниже — закрывается.
 *    Чат тот же (#day-chat): переписка, строка ввода и правила бота работают и в свёрнутом виде.
 * 2. Дорога (route). На «где…» бот отвечает словами и предлагает показать: открывает экран, обводит кнопку кольцом, ждёт нажатия
 *    и ведёт дальше. Ушёл в сторону — предлагает вернуться. Может сделать шаг сам.
 * 3. Время и название раздела бот меняет словами — на экране полоска едет сразу.
 * — Claude · 23.12.2026 */
(function(){
'use strict';
const $=(s,r)=>(r||document).querySelector(s),$$=(s,r)=>Array.from((r||document).querySelectorAll(s));
const app=$('.app'),chat=$('#day-chat'),thread=$('.dc-thread',chat),form=$('.dc-compose',chat),field=$('textarea',chat),send=$('[type=submit]',chat),grip=$('.grip',chat),dock=$('.dock'),fab=$('#fab');
if(!app||!chat||!thread||typeof window.go!=='function')return;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),wait=ms=>new Promise(r=>setTimeout(r,ms));
const calm=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
const norm=s=>String(s||'').toLowerCase().replace(/ё/g,'е').replace(/[«»"!.,?]/g,' ').replace(/\s+/g,' ').trim();
const screenOf=n=>$('.screen[data-screen="'+n+'"]');
const PAGES=['day','trends','links','settings','marks'];

/* ───── свёрнутый чат ───── */
const back=document.createElement('i');back.className='dg-back';chat.prepend(back);
const stepEl=document.createElement('span');stepEl.className='dg-step';grip.after(stepEl);
const S={view:'sheet',alpha:.5,over:false,y:0,low:0,anim:0,under:'day',comp:false,scroll:{},resting:'full'};
const H=()=>app.clientHeight;
const kbOn=()=>document.documentElement.classList.contains('happy-kb');
const pageField=()=>{const a=document.activeElement;return kbOn()&&a&&!chat.contains(a)&&a.matches('input,textarea,[contenteditable]')};
/* клавиатура открыта для поля страницы: экран остаётся под ней, поэтому подсказку поднимаем сами */
function kbGap(){if(!pageField()||!window.visualViewport)return 0;const r=app.getBoundingClientRect(),v=visualViewport,g=r.bottom-(v.offsetTop+v.height);return g>120?g:0}
function composerOn(){return !pageField()&&(S.view!=='card'||S.comp||chat.contains(document.activeElement))}
function cardLift(){return S.view==='card'?(kbOn()?8:Math.max(8,app.getBoundingClientRect().bottom-dock.getBoundingClientRect().top+10)):0}
function contentHeight(){
 const kids=Array.from(thread.children).filter(x=>x.offsetHeight&&!x.hidden),bots=kids.filter(x=>x.matches('.dc-msg:not(.dc-mine)'));
 if(!kids.length)return 60;
 const from=bots.length?bots[bots.length-1]:kids[kids.length-1],last=kids[kids.length-1];
 return last.offsetTop+last.offsetHeight-from.offsetTop;
}
function lowTop(){
 const st=chat.style,keep=st.cssText;st.left=st.right=(S.view==='card'?14:0)+'px';st.setProperty('--dg-p','1');st.setProperty('--dg-k',composerOn()?'1':'0');   // меряем в том виде, в каком встанет
 const cs=getComputedStyle(thread),want=parseFloat(cs.paddingTop)+contentHeight()+parseFloat(cs.paddingBottom),max=H()*(kbOn()?.8:.6);
 st.cssText=keep;
 chat.classList.toggle('dg-long',want>max);
 return Math.round(H()-cardLift()-kbGap()-Math.min(want,max));
}
function place(y){
 const low=S.low||lowTop(),p=clamp(y/low,0,1),st=chat.style,drop=Math.max(0,y-low),k=composerOn()?1:0;
 S.y=y;
 const c=S.view==='card'?p:0;
 st.top=y+'px';st.left=st.right=14*c+'px';st.bottom=(cardLift()*c+kbGap()*p-drop)+'px';
 st.setProperty('--dg-p',p.toFixed(4));st.setProperty('--dg-k',(1-p*(1-k)).toFixed(4));st.setProperty('--dg-alpha',S.alpha);
 chat.classList.toggle('dg-nocomp',!k&&p>.6);chat.classList.toggle('dg-strip',pageField());
 const b=document.body.style;
 b.setProperty('--dg-page',clamp((p-.2)/.55,0,1).toFixed(3));
 b.setProperty('--dg-h',Math.max(0,H()-Math.max(y,low*.55))+'px');
 thread.scrollTop=thread.scrollHeight;
}
/* кривая листа из дизайн-системы: cubic-bezier(.25,.8,.25,1) */
function ease(t){let a=0,b=1,m=t;for(let i=0;i<16;i++){m=(a+b)/2;const x=3*(1-m)*(1-m)*m*.25+3*(1-m)*m*m*.25+m*m*m;if(x<t)a=m;else b=m}return 3*(1-m)*(1-m)*m*.8+3*(1-m)*m*m+m*m*m}
function halt(){cancelAnimationFrame(S.anim);clearTimeout(S.safe);S.move=(S.move||0)+1;const f=S.res;S.res=null;if(f)f(false)}   // прерванное движение отпускает того, кто его ждал
function slide(to,ms){
 halt();
 const from=S.y;if(calm()||!ms||Math.abs(to-from)<1){place(to);return Promise.resolve(true)}
 return new Promise(res=>{const t0=performance.now(),id=S.move;S.res=res;
  const done=()=>{if(S.move!==id)return;S.move++;S.res=null;cancelAnimationFrame(S.anim);clearTimeout(S.safe);place(to);res(true)};
  const tick=now=>{if(S.move!==id)return;const t=clamp((now-t0)/ms,0,1);place(from+(to-from)*ease(t));if(t<1)S.anim=requestAnimationFrame(tick);else done()};
  S.anim=requestAnimationFrame(tick);S.safe=setTimeout(done,ms+250)});
}
function tabs(name){$$('.tab').forEach(t=>t.classList.toggle('on',t.dataset.go===(name==='marks'||(name||'').startsWith('care-settings-')?'settings':name)))}
/* из развёрнутого чата — в слой поверх страницы, ещё не сдвигая */
function lift(){
 if(S.over)return;
 const page=screenOf(S.under)||screenOf('day');
 chat.classList.remove('on');chat.classList.add('dg');chat.dataset.view=S.view;document.body.classList.add('dg-over');
 page.classList.add('on');if(S.scroll[S.under]!=null)page.scrollTop=S.scroll[S.under];tabs(S.under);
 S.over=true;S.low=lowTop();place(0);
}
/* обратно: обычный экран чата */
function settleFull(){
 const page=$('.app>.screen.on');if(page){S.scroll[page.dataset.screen]=page.scrollTop;page.classList.remove('on')}
 clean();chat.classList.add('on');tabs('');S.resting='full';thread.scrollTop=thread.scrollHeight;
}
function clean(){
 halt();S.over=false;S.comp=false;S.y=0;
 chat.classList.remove('dg','dg-low','dg-nocomp','dg-strip','dg-long','dg-hint');chat.removeAttribute('style');
 document.body.classList.remove('dg-over');for(const v of['--dg-page','--dg-h'])document.body.style.removeProperty(v);
}
async function toLow(ms){
 if(!S.over){if(!chat.classList.contains('on')){chat.classList.add('on');S.under=($('.app>.screen.on:not(#day-chat)')||{dataset:{}}).dataset.screen||S.under;$$('.app>.screen.on:not(#day-chat)').forEach(x=>x.classList.remove('on'))}lift()}
 chat.classList.add('dg-low');S.resting='low';S.low=lowTop();
 const ok=await slide(S.low,ms==null?420:ms);if(ok)refit(160);return ok;
}
async function toFull(){if(!S.over)return;chat.classList.remove('dg-low');S.resting='moving';if(await slide(0,420))settleFull()}
async function close(){if(!S.over)return;stop();S.resting='moving';if(await slide(H()+20,320)){clean();S.resting='off'}}
/* сообщение прибавилось, строка ввода выросла, клавиатура — свёрнутый чат встаёт по росту последнего ответа */
let fitTimer=0;
function refit(ms){if(!S.over||S.drag||S.resting!=='low')return;const n=lowTop();if(Math.abs(n-S.low)<1&&Math.abs(S.y-n)<1){place(n);return}S.low=n;slide(n,ms==null?260:ms).then(ok=>{const el=ok&&aim&&aim.get();if(el&&!S.drag)bring(el,320)})}
function later(ms){clearTimeout(fitTimer);fitTimer=setTimeout(()=>refit(ms),16)}
new MutationObserver(()=>later()).observe(thread,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','disabled']});
new ResizeObserver(()=>later(0)).observe(app);new ResizeObserver(()=>later(120)).observe(form);
if(window.visualViewport)for(const e of['resize','scroll'])visualViewport.addEventListener(e,()=>later(0));
document.addEventListener('focusin',()=>setTimeout(()=>refit(200),30));
document.addEventListener('focusout',()=>setTimeout(()=>{if(S.comp&&!chat.contains(document.activeElement)&&!field.value)S.comp=false;refit(200)},180));

/* палец на чёрточке; в свёрнутом виде — и на самом облачке */
function grab(e){
 if(e.button>0)return;
 const onGrip=e.target.closest&&e.target.closest('.grip')===grip,full=chat.classList.contains('on');
 if(!onGrip&&!(S.over&&S.resting==='low'&&!chat.classList.contains('dg-long')&&thread.contains(e.target)))return;
 if(onGrip)e.stopPropagation();
 S.drag={id:e.pointerId,y0:e.clientY,from:S.over?S.y:0,y:e.clientY,t:e.timeStamp,v:0,on:false,grip:onGrip,full};
}
function drag(e){
 const d=S.drag;if(!d||e.pointerId!==d.id)return;
 const dy=e.clientY-d.y0;
 if(!d.on){const slack=d.grip?4:9;if(Math.abs(dy)<slack)return;d.on=true;if(d.full)lift();halt();d.from=S.y;d.y0+=Math.sign(dy)*slack;try{chat.setPointerCapture(e.pointerId)}catch(_){}chat.classList.remove('dg-hint')}
 const now=e.timeStamp;if(now>d.t)d.v=.6*d.v+.4*(e.clientY-d.y)/(now-d.t);d.t=now;d.y=e.clientY;   // время касания, а не обработки: первый кадр над страницей бывает долгим
 const y=Math.max(0,d.from+e.clientY-d.y0);chat.classList.toggle('dg-low',y>S.low*.72);place(y);
}
async function drop(e,cancel){
 const d=S.drag;if(!d||e.pointerId!==d.id)return;S.drag=null;
 if(!d.on){if(d.grip&&!cancel){if(d.full)toLow();else toFull()}return}
 S.eat=performance.now();
 const v=e.timeStamp-d.t>70?0:d.v,aim=S.y+v*170;   // палец постоял — броска нет
 if((d.from<S.low*.5?S.y:aim)>S.low+(H()-S.low)*.42)return close();   // из развёрнутого чата одним броском не закрыть
 if(v<-.45||(v<=.45&&aim<S.low*.5))return toFull();   // короткий быстрый бросок — на следующую ступень, сколько бы ни прошёл палец
 toLow(Math.abs(S.y-S.low)<40?220:360);
}
chat.addEventListener('pointerdown',grab,true);
document.addEventListener('pointermove',drag);document.addEventListener('pointerup',e=>drop(e));document.addEventListener('pointercancel',e=>drop(e,true));
chat.addEventListener('click',e=>{if(S.eat&&performance.now()-S.eat<350){e.stopPropagation();e.preventDefault()}},true);   // тянул, а не нажимал
grip.addEventListener('keydown',e=>{if(!['Enter',' ','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();e.stopPropagation();if(e.key==='ArrowUp')toFull();else if(e.key==='ArrowDown')S.over?close():toLow();else S.over?toFull():toLow()});
/* микрофон при свёрнутом чате — строка ввода, как и в открытом */
document.addEventListener('click',e=>{if(!S.over||!e.target.closest||!e.target.closest('#fab'))return;e.stopPropagation();e.preventDefault();
 const was=composerOn();S.comp=true;place(S.y);if(!was&&!calm())form.animate([{opacity:.02},{opacity:1}],{duration:240,easing:'ease-out'});   // строка видна сразу: из невидимой общий модуль клавиатуры забирает курсор
 refit(260);if(!window.DayGuideDemo||!DayGuideDemo.running())field.focus()},true);

/* переходы приложения: чат остаётся поверх */
const realGo=window.go;
window.go=function(name){
 const was=($('.app>.screen.on')||{dataset:{}}).dataset.screen;
 if(S.over&&name==='day-chat'){toFull();return}
 if(name==='day-chat'){S.under=PAGES.includes(was)?was:'day';const p=screenOf(S.under);S.scroll[S.under]=p?p.scrollTop:0}
 if(S.over)chat.classList.remove('on');
 realGo.apply(this,arguments);
 if(S.over){S.under=name;place(S.y);moved(name)}
};

/* ───── слова в чате ───── */
function rich(box,text){box.textContent='';String(text).replace(/ —/g,'\u00a0—').split(/(\*[^*]+\*|\d\d:\d\d–\d\d:\d\d)/).forEach(t=>{if(!t)return;const b=t[0]==='*'?document.createElement('b'):/^\d\d:\d\d–/.test(t)?document.createElement('span'):null;if(!b){box.append(t);return}b.textContent=t[0]==='*'?t.slice(1,-1):t;if(t[0]!=='*')b.className='dg-nb';box.append(b)})}
function mine(text){hush();const b=document.createElement('div');b.className='dc-msg dc-mine';b.textContent=text;b.setAttribute('translate','no');thread.append(b);thread.scrollTop=thread.scrollHeight;return b}
function hush(){$$('.dc-options',thread).forEach(g=>{if(!g.dataset.keep)g.hidden=true})}   // ответил — прежние подсказки ушли
let typing=0;
function bot(text,pills){
 const box=document.createElement('div');box.className='dc-msg';rich(box,text);box.setAttribute('translate','no');thread.append(box);
 let group=null;
 if(pills&&pills.length){group=document.createElement('div');group.className='dc-options dg-wait';
  for(const p of pills){const b=document.createElement('button');b.type='button';b.textContent=p.name;if(p.undo)b.className='dc-undo';b.dgSay=[norm(p.name),norm(p.say)].filter(Boolean);
   b.onclick=()=>{if(!p.undo&&!p.raw)mine(p.say||p.name);p.run(box)};group.append(b)}
  box.dcOptions=group;box.after(group)}
 thread.scrollTop=thread.scrollHeight;
 const id=++typing,shown=()=>{if(group){group.classList.remove('dg-wait');group.classList.add('dg-show')}};
 box.ready=calm()?(shown(),Promise.resolve()):type(box,()=>typing===id).then(shown);
 return box;
}
/* печатается по буквам, весь ответ — до 1,2 с */
async function type(box,live){
 const parts=[];const walk=document.createTreeWalker(box,NodeFilter.SHOW_TEXT);while(walk.nextNode())parts.push(walk.currentNode);
 const total=parts.reduce((n,x)=>n+x.length,0),ms=Math.min(1200,total*16),t0=performance.now();
 const spans=parts.map(n=>{const a=document.createElement('span'),r=document.createElement('span'),t=n.data;r.className='dg-rest';r.textContent=t;n.replaceWith(a,r);return{a,r,t}});
 const cur=document.createElement('i');cur.className='dg-cur';
 while(live()&&box.isConnected){const n=Math.floor(total*Math.min(1,(performance.now()-t0)/ms));let left=n;
  for(const s of spans){const k=clamp(left,0,s.t.length);if(s.a.textContent.length!==k){s.a.textContent=s.t.slice(0,k);s.r.textContent=s.t.slice(k)}if(left>=0&&left<=s.t.length)s.a.after(cur);left-=s.t.length}
  if(n>=total)break;await new Promise(r=>requestAnimationFrame(r))}
 cur.remove();for(const s of spans){s.a.replaceWith(s.t);s.r.remove()}box.normalize();
}

/* ───── кольцо и прокрутка к месту ───── */
const ring=document.createElement('div');ring.className='dg-ring';ring.setAttribute('aria-hidden','true');app.append(ring);
let aim=null,loop=0;
/* pad — число, [по ширине, по высоте] или {x,t,b,also}: also — подписи, которые обводим вместе с местом */
function point(get,pad){const q=pad==null?5:pad;aim=get?Object.assign({get,x:0,t:0,b:0},q.length?{x:q[0],t:q[1],b:q[1]}:typeof q==='object'?q:{x:q,t:q,b:q}):null;
 if(!aim){ring.classList.remove('on');return}cancelAnimationFrame(loop);follow()}
function boxOf(el,also){const r=el.getBoundingClientRect();if(!also)return r;let l=r.left,t=r.top,R=r.right,b=r.bottom;
 for(const x of $$(also,el)){const q=x.getBoundingClientRect();if(!q.width||getComputedStyle(x).visibility==='hidden')continue;l=Math.min(l,q.left);t=Math.min(t,q.top);R=Math.max(R,q.right);b=Math.max(b,q.bottom)}
 return{left:l,top:t,right:R,bottom:b,width:R-l,height:b-t}}
function follow(){
 if(!aim)return;const el=aim.get(),r=el&&boxOf(el,aim.also);
 const inDock=el&&dock.contains(el),host=inDock?document.body:app;if(ring.parentNode!==host)host.append(ring);
 const o=inDock?{left:0,top:0}:app.getBoundingClientRect(),bottom=S.over&&!inDock?o.top+S.y:innerHeight;
 const seen=r&&r.width>0&&r.top+r.height*.6<bottom&&r.bottom>20&&!($('#happy-screens dialog[open],.icLayer.on'));
 if(seen){const w=r.width+aim.x*2,h=r.height+aim.t+aim.b,rad=parseFloat(getComputedStyle(el).borderTopLeftRadius)||12;
  ring.style.transform='translate('+(r.left-o.left-aim.x)+'px,'+(r.top-o.top-aim.t)+'px)';ring.style.width=w+'px';ring.style.height=h+'px';ring.style.borderRadius=Math.min(Math.max(rad+aim.t,14),h/2)+'px';
  ring.style.setProperty('--sx',(1+18/w).toFixed(3));ring.style.setProperty('--sy',(1+18/h).toFixed(3))}
 ring.classList.toggle('on',!!seen&&!S.quiet);
 loop=requestAnimationFrame(follow);
}
function bring(el,ms){
 const scr=el&&el.closest('.screen');if(!scr)return Promise.resolve();
 const o=app.getBoundingClientRect().top,r=el.getBoundingClientRect(),floor=o+(S.over?(S.resting==='low'?S.low:S.y):H()-90),top=o+54;
 if(r.top>=top&&r.bottom<=floor-18)return Promise.resolve();
 const from=scr.scrollTop,to=clamp(from+(r.top+r.height/2)-(top+(floor-top)*.55),0,scr.scrollHeight-scr.clientHeight);
 if(calm()||Math.abs(to-from)<2){scr.scrollTop=to;return Promise.resolve()}
 return new Promise(res=>{const t0=performance.now(),d=ms||520;(function f(n){const t=clamp((n-t0)/d,0,1);scr.scrollTop=from+(to-from)*(t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2);if(t<1)requestAnimationFrame(f);else res()})(t0)});
}

/* ───── разделы: завести, назвать, поставить время ───── */
const clock=m=>('0'+Math.floor((m%1440||(m?1440:0))/60)).slice(-2)+':'+('0'+m%60).slice(-2);
const own=()=>DayPeriods.rows().filter(r=>!r.lock&&typeof r.a==='number');
const rowOf=k=>DayPeriods.rows().find(r=>r.s.k===k);
const secBy=k=>(DB.sections||[]).find(s=>s.k===k);
/* «с 10 до 18», «10:30–12», «с 10 утра до 6 вечера»; «с 10 до 6» — до шести вечера */
function hours(text){
 const t=norm(text.replace(/[.](?=\d\d)/g,':').replace(/,/g,' ')).replace(/(\d{1,2})(:\d\d)?\s*(?:ч\S*\s*)?(утра|дня|вечера|ночи)/g,(_,h,x,w)=>(+h<12&&/дня|вечера/.test(w)?+h+12:+h)+(x||''));
 const m=t.match(/(?:^|\s)(?:с|со)?\s*(\d{1,2})(?::(\d\d))?\s*(?:ч\S*\s*)?(?:до|по|-|–|—)\s*(\d{1,2})(?::(\d\d))?/);
 if(!m)return null;const a=+m[1]*60+(+m[2]||0);let b=+m[3]*60+(+m[4]||0);if((+m[2]||0)>59||(+m[4]||0)>59||a>1439||b>1440)return{bad:'Такого времени не бывает. Напиши, например, «с 10 до 18».'};
 if(b<=a&&b<720&&b+720>a)b+=720;if(b<=a)return{bad:'Через полночь словами пока не поставлю. Напиши, например, «с 10 до 18».'};
 return{a:Math.round(a/15)*15,b:Math.round(b/15)*15}}
/* соседи после перемены времени: в сутках нет дыр */
function near(k){const w=own().sort((x,y)=>x.a-y.a),i=w.findIndex(r=>r.s.k===k),p=w[i-1],n=w[i+1],t=[];
 if(p)t.push('«'+p.s.t+'» теперь до '+clock(p.b));if(n)t.push('«'+n.s.t+'» с '+clock(n.a));return t.length?t.join(', ')+'.':''}
/* полоска едет настоящим жестом приложения: соседи сдвигаются по его же правилам */
async function glide(k,t){
 const tr=()=>$('#dayPeriods .dp-trk[data-k="'+k+'"]');if(!tr())return put(k,t);
 const one=async(e,v)=>{const h=$('.dp-hd[data-e="'+e+'"]',tr()),r=tr().getBoundingClientRect(),q=h.getBoundingClientRect(),x0=q.left+q.width/2,x1=r.left+v/1440*r.width,y=q.top+q.height/2;
  if(Math.abs(x1-x0)<1)return;const ev=(n,x)=>h.dispatchEvent(new PointerEvent(n,{bubbles:true,cancelable:true,pointerId:77,pointerType:'touch',isPrimary:true,button:n==='pointermove'?-1:0,clientX:x,clientY:y}));
  ev('pointerdown',x0);const t0=performance.now(),d=calm()?1:620;
  await new Promise(res=>{(function f(n){const u=clamp((n-t0)/d,0,1);ev('pointermove',x0+(x1-x0)*ease(u));if(u<1)requestAnimationFrame(f);else res()})(t0)});ev('pointerup',x1)};
 const cur=rowOf(k);if(t.a>=cur.b){await one('b',t.b);await one('a',t.a)}else{await one('a',t.a);await one('b',t.b)}
 const got=rowOf(k);if(got.a!==t.a||got.b!==t.b)put(k,t);
}
function put(k,t){const s=secBy(k),w=own().map(r=>r.s).sort((x,y)=>x.a-y.a),i=w.indexOf(s);s.a=t.a;w.slice(0,i).reverse().forEach((p,j)=>{if(p.a>t.a-15*(j+1))p.a=Math.max(0,t.a-15*(j+1))});w.slice(i+1).forEach((n,j)=>{if(j===0||n.a<t.b+15*j)n.a=t.b+15*j});
 DayPeriods.tile(w);save();paint()}
function paint(){try{renderDay()}catch(e){}try{renderLinks()}catch(e){}if($('[data-screen="marks"].on'))DayPeriods.render()}
function rename(k,name){const x=$('.dp-nmi[data-dp-nm="'+k+'"]');if(x){x.value=name;x.dispatchEvent(new Event('change',{bubbles:true}));if(x===document.activeElement)x.blur()}else{secBy(k).t=name;save();paint()}}
function tidyName(t){t=String(t).replace(/[«»".!?]/g,'').replace(/^\s*(назови|название|пусть будет|пусть)\s+(его\s+|раздел\s+)?/i,'').trim().slice(0,40);return t?t[0].toUpperCase()+t.slice(1):''}
const taken=n=>(DB.sections||[]).some(s=>norm(s.t)===norm(n));
function addSection(name,t){
 const before=JSON.stringify(DB.sections),N={k:'s'+Date.now(),t:name,h:'',scales:[],tags:[]};
 const L=own().slice().sort((x,y)=>(Math.min(y.b,1440)-y.a)-(Math.min(x.b,1440)-x.a))[0];
 const cut=Math.round((L.a+Math.min(L.b,1440))/30)*15;N.a=cut;N.b=L.b;
 const after=DayPeriods.rows().find(r=>typeof r.a==='number'&&r.a>cut);DB.sections.splice(after?DB.sections.indexOf(after.s):DB.sections.length,0,N);L.s.b=cut;
 if(t)put(N.k,t);else{DayPeriods.tile(own().map(r=>r.s));save();paint()}
 return {k:N.k,undo(){const v=JSON.parse(before);DB.sections.splice(0,DB.sections.length,...v);save();paint()}};
}

/* ───── дорога ───── */
let G=null;
function stop(){G=null;clearInterval(stop.t);point(null);stepEl.textContent='';ask=null;hint('')}
const hold=field.placeholder;function hint(t){field.placeholder=t||hold}   // строка ввода подсказывает, чего бот ждёт
let ask=null;   // бот ждёт ответа словами: функция(текст) → true, если понял
const settingsRow=re=>()=>$$('[data-screen="settings"] :is(button,.happy-app-links)').find(b=>b.offsetParent&&re.test(norm(b.textContent)));
const tabOf=n=>()=>$('.tab[data-go="'+n+'"]');
async function run(route,ctx){
 stop();G={route,i:-1,ctx:ctx||{}};
 const first=route.steps[0];
 if(first.open)await openUnder(first.open);
 next();
}
/* экран меняется под чатом, потом чат опускается и открывает его */
async function openUnder(name){
 const fn=typeof name==='function'?name:()=>realGo(name);
 if(!S.over){if(chat.classList.contains('on')){fn();S.under=($('.app>.screen.on:not(#day-chat)')||screenOf('day')).dataset.screen;$$('.app>.screen.on').forEach(x=>x.classList.remove('on'));chat.classList.add('on');delete S.scroll[S.under]}else{fn();return}}
 else{fn();S.under=($('.app>.screen.on')||screenOf('day')).dataset.screen;place(S.y)}
}
async function next(){
 const g=G;if(!g)return;clearInterval(stop.t);point(null);ask=null;
 g.i++;const s=g.route.steps[g.i],many=g.route.steps.filter(x=>!x.end).length;
 if(!s){stop();return}
 stepEl.textContent=many>1&&!s.end?'Шаг '+(g.i+1)+' из '+many:'';
 if(g.i>0&&s.open)await openUnder(s.open);
 if(s.pause)await wait(s.pause);if(G!==g)return;
 const say=typeof s.say==='function'?s.say(g.ctx):s.say,pills=typeof s.pills==='function'?s.pills(g.ctx):s.pills;
 const box=bot(say,pills);g.pills=pills||[];
 if(!S.over||S.resting!=='low'){await toLow();if(!run.hinted){run.hinted=true;chat.classList.add('dg-hint')}}else refit();
 if(G!==g||g.route.steps[g.i]!==s)return;
 if(s.target){const find=()=>s.target(g.ctx);await wait(60);const el=find();if(el)await bring(el);if(G!==g||g.route.steps[g.i]!==s)return;point(find,s.pad)}
 if(s.hear)ask=t=>s.hear(t,g.ctx);hint(s.ph||'Напиши, если не видно');
 g.box=box;
 if(s.done){if(s.arm)s.arm(g.ctx);const id=g.i;stop.t=setInterval(()=>{if(G!==g||g.i!==id){return}if(s.done(g.ctx)){clearInterval(stop.t);hush();next()}},140)}
}
/* человек сам ушёл на другой экран */
function moved(name){
 const g=G;if(!g)return;const s=g.route.steps[g.i],ok=(s&&s.on)||[];if(ok.includes(name)||(s&&s.done&&s.done(g.ctx)))return;
 if(s&&s.end){stop();return}   // всё уже показано — не удерживаем
 const T={day:'главный экран',trends:'«Журнал»',links:'«Связи»',settings:'настройки'}[name]||'другой экран';
 point(null);clearInterval(stop.t);const at=g.i;stepEl.textContent='';hush();
 bot('Это '+T+'. Вернуться к шагу «'+(s.short||'как раньше')+'»?',[{name:'Вернуться',run:()=>{if(G!==g)return;g.i=at-1;const b=s.back||s.open||g.route.steps[0].open;openUnder(b).then(next)}},{name:'Хватит',run:()=>{stop();bot('Хорошо.')}}]);
}

const NAMES=['Учёба','Работа'],STRIP={x:6,t:5,b:3,also:'.dp-hd>span'};   // полоска времени обводится вместе с подписями
const newRow=c=>$('#dayPeriods .dp-row[data-k="'+c.k+'"]');
const timeHear=(t,c,then)=>{const h=hours(t);if(!h)return false;if(h.bad){bot(h.bad);return true}
 clearInterval(stop.t);point(null);S.quiet=true;hush();glide(c.k,h).then(()=>{S.quiet=false;then()});return true};
const finishSay=c=>{const r=rowOf(c.k);return 'Готово: *'+r.s.t+'*, '+clock(r.a)+'–'+clock(r.b)+'. '+near(c.k)+' Шкалы и теги — ниже, на этой же странице.'};

const SECTION={id:'section',steps:[
 {open:'settings',on:['settings','marks'],short:'открыть разделы',say:'Это *Настройки*. Нажми строку *Настроить разделы главного экрана*.',
  target:settingsRow(/^настроить разделы/),pad:[9,-3],pills:[{name:'Открой сам',run:()=>window.go('marks')}],done:()=>!!$('[data-screen="marks"].on')},
 {on:['marks'],back:'marks',short:'добавить раздел',say:'Здесь все разделы дня. Новый — внизу: нажми *Добавить период*.',
  target:()=>$('#dayPeriods [data-dp="add"]'),arm:c=>{c.had=DB.sections.map(s=>s.k)},pills:[{name:'Нажми сам',run:()=>$('#dayPeriods [data-dp="add"]').click()}],
  done:c=>{const n=DB.sections.find(s=>!c.had.includes(s.k)&&!/^ob_/.test(s.k));if(n)c.k=n.k;return !!n}},
 {on:['marks'],back:'marks',short:'назвать раздел',pause:620,say:'Раздел появился. Впиши название в строку или выбери:',
  target:c=>{const r=newRow(c);return r&&$('.dp-ed',r)},pad:[6,-3],ph:'Название раздела',pills:c=>NAMES.filter(n=>!taken(n)).map(n=>({name:n,run:()=>rename(c.k,n)})),
  hear:(t,c)=>{if(hours(t)){bot('Время — следующий шаг. Сначала название: впиши его в строку или напиши мне.');return true}const n=tidyName(t);if(!n||n.split(' ').length>4)return false;if(taken(n)){bot('Раздел «'+n+'» уже есть. Назови иначе.');return true}rename(c.k,n);return true},
  done:c=>{const s=secBy(c.k);return !!s&&!/^Период( \d+)?$/.test(s.t)}},
 {on:['marks'],back:'marks',short:'поставить время',say:'Теперь время. Потяни край полоски или напиши мне, с какого по какой час.',
  target:c=>{const r=newRow(c);return r&&$('.dp-trk',r)},pad:STRIP,ph:'С 10 до 18',arm:c=>{const r=rowOf(c.k);c.t0=r.a+'-'+r.b;c.still=0;c.last=c.t0},
  pills:c=>['С 10 до 18','С 9 до 13'].map(n=>({name:n,run:()=>timeHear(n,c,next)})),hear:(t,c)=>timeHear(t,c,next),
  done:c=>{const r=rowOf(c.k);if(!r)return false;const n=r.a+'-'+r.b;c.still=n===c.last?c.still+1:0;c.last=n;return n!==c.t0&&c.still>8}},
 {end:true,on:['marks','day'],say:finishSay,target:newRowTrack,pad:STRIP,ph:'С 11 до 17',hear:(t,c)=>change(t,c),pills:c=>endPills(c)}
]};
/* раздел уже есть: название и время меняются словами, на экране видно сразу */
function change(t,c){
 if(/^\s*(назови|переименуй)/i.test(t)){const n=tidyName(t.replace(/^\s*переименуй(\s+(в|на))?/i,'назови'));if(!n)return false;if(taken(n)){bot('Раздел «'+n+'» уже есть. Назови иначе.');return true}rename(c.k,n);bot('Теперь раздел называется *'+n+'*.',endPills(c));return true}
 return timeHear(t,c,()=>{const r=rowOf(c.k);bot('*'+r.s.t+'*, '+clock(r.a)+'–'+clock(r.b)+'. '+near(c.k),endPills(c));point(()=>newRowTrack(c),STRIP)});
}
function newRowTrack(c){const r=newRow(c);return r&&$('.dp-trk',r)}
function endPills(c){return [{name:'На главном',say:'Покажи на главном',run:()=>run(HOME,c)},{name:'Готово',run:()=>later2(close)}]}
function later2(f){setTimeout(f,450)}
const HOME={id:'home',steps:[{end:true,open:'day',on:['day'],say:c=>'Вот *'+secBy(c.k).t+'* на главном экране. Нажми, когда захочешь отметить, как прошло.',target:c=>$('#dayList [data-open="'+c.k+'"]'),pad:3,pills:[{name:'Готово',run:()=>later2(close)}]}]};
/* раздел сделал бот: показать, что вышло */
const SEE={id:'see',steps:[{end:true,open:()=>{realGo('marks')},on:['marks'],say:c=>'Вот *'+secBy(c.k).t+'*. Поменять можно здесь или словами: «с 11 до 17», «назови Курсы».',target:newRowTrack,pad:STRIP,ph:'С 11 до 17',hear:(t,c)=>change(t,c),pills:c=>endPills(c)}]};

/* «Настрой сам»: два вопроса — и раздел есть */
function self(){
 stop();
 const name=t=>{if(hours(t)){bot('Сначала название, потом время. Как назвать раздел?');return true}const n=tidyName(t);if(!n||n.split(' ').length>4)return false;if(taken(n)){bot('Раздел «'+n+'» уже есть. Назови иначе.');return true}
  ask=null;bot('С какого по какой час?',['С 10 до 18','С 9 до 13'].map(x=>({name:x,run:()=>time(n,x)})));ask=x=>time(n,x);hint('С 10 до 18');return true};
 const time=(n,x)=>{const h=hours(x);if(!h)return false;if(h.bad){bot(h.bad);return true}
  ask=null;hint('');const made=addSection(n,h);
  bot('Раздел добавлен: *'+n+'*, '+clock(h.a)+'–'+clock(h.b)+'. '+near(made.k),[{name:'Отменить',undo:true,run:box=>{made.undo();hush();rich(box,'Отменено · раздел «'+n+'» убран')}},{name:'Покажи',run:()=>run(SEE,{k:made.k})}]);return true};
 bot('Как назвать раздел?',NAMES.filter(n=>!taken(n)).map(n=>({name:n,run:()=>name(n)})));ask=name;hint('Название раздела');
}

/* Карта приложения: слова вопроса → ответ и место. С неё начинается обучение бота. */
const one=(say,open,target,extra)=>({steps:[Object.assign({open,say,target,end:true,on:[typeof open==='string'?open:'marks'],pills:[{name:'Готово',run:()=>later2(close)}]},extra||{})]});
const firstOwn=()=>{const r=own()[0];return r&&$('#dayPeriods .dp-trk[data-k="'+r.s.k+'"]')};
const MAP=[
 {re:/((?:^| )нов\S* раздел|раздел\S* (добав|созда|завест|настро)|(добав|созда|завест|настро)\S* (нов\S* )?раздел)/,section:true},
 {re:/(врем\S* раздел|раздел\S* врем|час\S* раздел)/,word:'Время раздела — полоска под его названием, в настройках.',route:one('Вот полоски времени. Потяни край: начало или конец раздела.','marks',firstOwn,{pad:STRIP})},
 {re:/(переимен\S* раздел|названи\S* раздел|раздел\S* (переимен|назва)|иконк\S* раздел)/,word:'Название и иконка раздела — в настройках, на его строке.',route:one('Нажми на строку раздела: название станет полем, рядом иконка.','marks',()=>{const r=own()[0];return r&&$('#dayPeriods .dp-row[data-k="'+r.s.k+'"] .dp-shd')},{pad:0})},
 {re:/наблюден/,word:'Наблюдения — в настройках, рядом с разделами.',route:one('Наблюдения — вторая вкладка сверху. Нажми *Наблюдения*.','marks',()=>$$('[data-screen="marks"] button').find(b=>/^наблюдения$/.test(norm(b.textContent))),{pad:0})},
 {re:/(раздел)/,word:'Разделы дня — в настройках.',route:one('Вот разделы. Нажми на строку, чтобы раскрыть её.','marks',()=>$('#dayPeriods .dp-row .dp-shd'),{pad:0})},
 {re:/(тем[ауы](?![а-я])|цвет|фон(?![а-я])|оформлен|внешн)/,word:'Тема — в настройках.',route:one('Нажми *Настроить тему*.','settings',settingsRow(/^настроить тему/),{pad:[9,-3]})},
 {re:/(цел[ьи](?![а-я])|целей)/,word:'Цели — в настройках.',route:one('Нажми *Настроить цели*.','settings',settingsRow(/^настроить цели/),{pad:[9,-3]})},
 {re:/(скача|выгруз|экспорт)/,word:'«Скачать данные» — в профиле.',route:one('Нажми *Настроить профиль*, внутри будет «Скачать данные».','settings',settingsRow(/^настроить профиль/),{pad:[9,-3]})},
 {re:/(профил|(?:^| )имя(?![а-я])|аватар)/,word:'Профиль — в настройках.',route:one('Нажми *Настроить профиль*.','settings',settingsRow(/^настроить профиль/),{pad:[9,-3]})},
 {re:/(meal|sport|(?:^| )мил(?![а-я])|спорт|связк)/,word:'Связка с Meal и Sport — в настройках.',route:one('Вот связка. Выключатель справа включает и выключает обмен.','settings',()=>$('[data-screen="settings"] .happy-app-links.happy-card'),{pad:2})},
 {re:/(правил\S* бот|что ты умеешь)/,word:'Правила бота — внизу настроек.',route:one('Нажми *Правила бота*.','settings',()=>{const b=$('#openDayBotRules');return b&&(b.closest('.card')||b)},{pad:2})},
 {re:/(осознанност|самочувстви|дневник\S* настро|настро\S* дневник|кнопк\S* на главн)/,word:'Это в настройках, блок «Настройки „Сейчас“».',route:one('Вот блок. Нажми строку, чтобы настроить; выключатель убирает кнопку с главного экрана.','settings',settingsRow(/^самочувствие/),{pad:[9,-3]})},
 {re:/(журнал|вчера|истори\S* отмет|прошл\S* дн|календар)/,word:'Прошлые дни — в «Журнале», вторая кнопка внизу.',route:one('Это *Журнал*. Он открывается этой кнопкой, день выбирается сверху.','trends',tabOf('trends'),{pad:[0,2],on:['trends']})},
 {re:/(связ[иь]|влия|совпад|статистик)/,word:'Это в «Связях», третья кнопка внизу.',route:one('Это *Связи*. Они открываются этой кнопкой, период выбирается сверху.','links',tabOf('links'),{pad:[0,2],on:['links']})},
 {re:/счетчик/,word:'Счётчики — на главном экране, под разделами.',route:one('Вот счётчики. Плюс прибавляет, новый заводится кнопкой *Новый счётчик*.','day',()=>$('[data-screen="day"] .tpSec'),{pad:3})},
 {re:/настройк/,word:'Настройки — последняя кнопка внизу.',route:one('Это *Настройки*. Они открываются этой кнопкой.','settings',tabOf('settings'),{pad:[0,2]})}
];
const WHERE=/^(а |и |ну |скажи |подскажи )*(где|куда|как (мне |тут |здесь )?(настро|найти|добав|созда|завест|помен|измен|откры|попасть|посмотр|переимен|скача)|покажи,? где|не (могу найти|нахожу)|((я )?(хочу|могу)|мне нуж\S*|можно|помоги|объясни|научи)( мне| ли)? (.* )?(настро|найти|добав|созда|завест|помен|измен|откры|посмотр|переимен|скача)|((я )?хочу|мне нуж\S*) (.* )?раздел)/;

function answer(text){
 const n=norm(text),st=G&&G.route.steps[G.i],by=$$('.dc-options.dg-show:not([hidden]) button',thread).reverse().find(b=>b.dgSay&&b.dgSay.includes(n));
 if(by){by.click();return true}   // написал то же, что на кнопке
 if(st&&!st.end&&/^((я )?(ничего )?не (вижу|видно|нахожу|нашлось|могу найти|понимаю|получается|выходит)|где (это|она|он))/.test(n)){const el=st.target&&st.target(G.ctx),p=G.pills;mine(text);if(el)bring(el);
  bot(p.length===1?'Место обведено белым кольцом. Могу нажать вместо тебя.':'Место обведено белым кольцом. Можно и словами: напиши, я поставлю.',p);return true}
 if(st&&!st.end&&/^(давай |лучше )?(сделай|нажми|открой|настрой)( это| все)? (сам|за меня|вместо меня)$|^(сделай|нажми|открой|дальше|давай|сам)$/.test(n)){const p=G.pills;mine(text);if(p.length===1)p[0].run();else bot('Здесь выбираешь ты: напиши словами, я поставлю.',p);return true}
 if(ask&&/^(стоп|хватит|отмена|не надо|передумал|передумала)$/.test(n)&&!S.over){mine(text);stop();bot('Хорошо.');return true}
 if(ask&&!WHERE.test(n)&&!/^(стоп|хватит|отмена|закрой|готово|спасибо)$/.test(n)){const f=ask,open=$$('.dc-options:not([hidden])',thread),b=mine(text);if(f(text)!==false)return true;b.remove();open.forEach(g=>{g.hidden=false})}
 if((G||S.over)&&/^(стоп|хватит|отмена|закрой|готово|спасибо)$/.test(n)){mine(text);later2(close);return true}
 if(!WHERE.test(n))return false;
 const hit=MAP.find(m=>m.re.test(n));if(!hit)return false;
 mine(text);stop();
 if(hit.section)bot('Разделы дня — в настройках. Показать, где это, или настроить вместо тебя?',[{name:'Покажи',run:()=>run(SECTION)},{name:'Настрой сам',run:self}]);
 else bot(hit.word,[{name:'Покажи',run:()=>run(hit.route)}]);
 return true;
}
chat.addEventListener('submit',e=>{const t=field.value.trim();if(!t)return;if(answer(t)){e.preventDefault();e.stopImmediatePropagation();field.value='';field.dispatchEvent(new Event('input',{bubbles:true}));send.disabled=true}},true);
/* нажал обведённое, и поверх открылось окно (тема, цели, профиль, сам раздел) — дорога пройдена */
document.addEventListener('click',e=>{if(!G||!G.route.steps[G.i]||!G.route.steps[G.i].end||!aim)return;const el=aim.get();if(el&&el.contains(e.target)&&e.isTrusted&&el.closest('[data-screen="settings"],#dayList'))setTimeout(()=>{point(null);close()},120)},true);

window.DayGuide={state:S,view(v){S.view=v;chat.dataset.view=v;S.comp=false;if(S.over){S.low=lowTop();place(S.resting==='low'?S.low:S.y)}},alpha(a){S.alpha=a;if(S.over)place(S.y)},
 ask:answer,say:bot,low:()=>toLow(),full:()=>toFull(),close,stop,busy:()=>!!G,reset(){stop();clean();S.scroll={};S.under='day';run.hinted=false}};
})();
