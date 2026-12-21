/* Журнал разговоров с ботом Meal (18.12.2026, «да» Астамура).
   Переключатель «Журнал разговоров» в «Для разработчика». Включён и человек согласился — каждая его фраза боту
   (текстом, голосом или кнопкой) уходит на сервер вместе с ответом: кто ответил (правила, Amurio на Haiku, поиск),
   что бот показал, что появилось, поменялось или пропало в дневнике и на какой вопрос бота человек отвечал.
   Пишет функция meal-bot-model (mode "journal") в ai_shared.meal_bot_turns, 30 дней, только аккаунты из её списка
   и только после согласия. Сервер без согласия строку не пишет. Haiku журнал не вызывает: он бесплатный. */
(function(){
'use strict';
if(window.MealBotJournal)return;
var FN='https://geqziziycpclhnucnsyx.supabase.co/functions/v1/meal-bot-model';
var KEY='meal-journal';
var VERSION=(function(){var el=document.querySelector('[data-app-version]');return el?el.getAttribute('data-app-version'):''})();
var logged=typeof WeakSet==='function'?new WeakSet():null, snap=null, timer=null, primed=false;

function on(){try{return localStorage.getItem(KEY)==='1'}catch(e){return false}}
function setOn(v){try{if(v)localStorage.setItem(KEY,'1');else localStorage.removeItem(KEY)}catch(e){}}
async function token(){try{return typeof MealData!=='undefined'&&MealData.account?await MealData.account.token():null}catch(e){return null}}
function pad(n){return (n<10?'0':'')+n}
function localNow(){var d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+'T'+pad(d.getHours())+':'+pad(d.getMinutes())+':'+pad(d.getSeconds())}
async function call(body){
 var at=await token();if(!at)return {http:0,error:'нет входа'};
 body.now=localNow();
 try{var r=await fetch(FN,{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+at},body:JSON.stringify(body)});
  var j=await r.json().catch(function(){return {}});j.http=r.status;return j}catch(e){return {http:0,error:'нет связи'}}
}

/* текст ответа без кнопок и подписи; подпись отдельно — по ней видно, кто ответил */
function shown(html){
 html=String(html||'');
 /* записи и списки бот рисует по данным (как в чате): иначе в журнале пусто */
 if(/data-(?:food-receipt|chat-foods|phrase-list|phrase-part|phrase-footer)/.test(html)&&typeof MealBot!=='undefined'&&MealBot.renderGroups){
  try{html=MealBot.renderGroups(CH.meal,html)||html}catch(e){}
 }
 return html;
}
function plain(html){
 var d=document.createElement('div');d.innerHTML=shown(html);
 d.querySelectorAll('svg,input,select,textarea,img,.mlHint').forEach(function(x){x.remove()});
 /* кнопки — в скобках: видно и записанное (название строки — кнопка), и варианты, что предлагал бот */
 d.querySelectorAll('button').forEach(function(x){var t=x.innerHTML.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();x.replaceWith(t?' ['+t+'] ':' ')});
 var t=document.createElement('textarea');t.innerHTML=d.innerHTML.replace(/<[^>]+>/g,' ');
 return t.value.replace(/\s+/g,' ').replace(/ ([.,:;!?])/g,'$1').trim();
}
function hints(html){
 var d=document.createElement('div');d.innerHTML=String(html||'');
 return [].map.call(d.querySelectorAll('.mlHint'),function(x){return x.textContent}).join(' ');
}
function routeOf(bots){
 var h=bots.map(function(b){return hints(b.html)}).join(' ');
 if(/в интернете|Amurio не искал/.test(h))return 'web';
 if(/Amurio · Haiku/.test(h))return 'haiku';
 return 'rules';
}

/* дневник: снимок записей, чтобы увидеть, что фраза записала, поменяла или удалила */
function itemName(x){var F=typeof FOODS!=='undefined'?FOODS:{};var f=x.fid&&F[x.fid];return f?f.n:(x.name||x.n||'продукт')}
function snapshot(){
 var s={};if(typeof DB==='undefined'||!DB.days)return s;
 Object.keys(DB.days).forEach(function(d){(DB.days[d].items||[]).forEach(function(x){
  s[x.id]={name:itemName(x),q:typeof x.q==='number'?x.q:null,u:x.u||'',t:x.t||'',date:d};
 })});
 return s;
}
function sig(r){return [r.name,r.q,r.u,r.t,r.date].join('|')}
function diff(a,b){
 var out=[];
 Object.keys(b).forEach(function(id){if(!a[id])out.push(Object.assign({op:'add'},b[id]));else if(sig(a[id])!==sig(b[id]))out.push(Object.assign({op:'change'},b[id]))});
 Object.keys(a).forEach(function(id){if(!b[id])out.push(Object.assign({op:'del'},a[id]))});
 return out.slice(0,30);
}

/* что уже есть в чате к моменту включения — не пишем */
function prime(){
 var chat=typeof CH!=='undefined'&&CH.meal;if(!chat)return;
 chat.msgs.forEach(function(m){if(logged&&m&&m.who==='me')logged.add(m)});
 snap=snapshot();primed=true;
}
function lastBotBefore(msgs,i){
 for(var k=i-1;k>=0;k--){var x=msgs[k];if(x.who==='me')return '';if(x.who==='bot'&&x.kind!=='typing'&&x.kind!=='past')return plain(x.html).slice(0,600)}
 return '';
}
function tick(){
 if(!on()||!logged)return;
 var chat=typeof CH!=='undefined'&&CH.meal;if(!chat)return;
 if(!primed){prime();return}
 if(chat.busy>0)return;
 var msgs=chat.msgs, entries=[];
 for(var i=0;i<msgs.length;i++){
  var m=msgs[i];
  if(!m||m.who!=='me'||logged.has(m)||m.live||m.kind!=='text'&&m.kind!=='photo')continue;
  var bots=[],k=i+1;
  for(;k<msgs.length&&msgs[k].who!=='me';k++)if(msgs[k].who==='bot'&&msgs[k].kind!=='typing'&&msgs[k].html)bots.push(msgs[k]);
  if(!bots.length)continue;   // ответа ещё нет — дождёмся
  logged.add(m);
  var turnId=null;bots.forEach(function(b){if(Number.isInteger(b.haikuTurn))turnId=b.haikuTurn});
  entries.push({phrase:m.kind==='photo'?'(фото)':String(m.text||'').slice(0,600),via:m.tapped?'tap':m.voice?'voice':'chat',
   prev_bot:lastBotBefore(msgs,i),reply:bots.map(function(b){return plain(b.html)}).join(' ¶ ').slice(0,2000),
   route:routeOf(bots),haiku_turn_id:turnId,app_version:VERSION});
 }
 if(!entries.length)return;
 /* перемены в дневнике с прошлого раза — к последней фразе: правила пишут сразу, Haiku — после ответа */
 var now=snapshot();entries[entries.length-1].written=diff(snap||{},now);snap=now;
 entries.forEach(function(e){call({mode:'journal',text:'log',entry:e})});
}
function start(){if(!timer)timer=setInterval(tick,1500)}
function stop(){if(timer){clearInterval(timer);timer=null}primed=false}

/* согласие — один раз на аккаунт, хранит сервер */
var CONSENT='Мы видим твои разговоры с ботом за последние 30 дней и разбираем их, чтобы бот стал лучше. Сохраняются фразы (текстом и голосом), ответы бота и что он записал в дневник. Журнал не зашифрован ключом дневника и хранится на сервере до 30 дней. Выключить можно здесь же.';
function consentDialog(){
 return new Promise(function(done){
  var w=document.createElement('div');w.className='ask on';w.id='journalConsent';
  w.setAttribute('role','dialog');w.setAttribute('aria-modal','true');w.setAttribute('aria-labelledby','journalConsentTitle');
  var box=document.createElement('div');box.className='askBox';
  var h=document.createElement('h3');h.id='journalConsentTitle';h.textContent='Журнал разговоров';
  var p=document.createElement('p');p.className='happy-note';p.textContent=CONSENT;
  var acts=document.createElement('div');acts.className='happy-actions';acts.style.marginTop='16px';
  var no=document.createElement('button');no.type='button';no.className='happy-button';no.textContent='Не сейчас';
  var yes=document.createElement('button');yes.type='button';yes.className='happy-button primary';yes.textContent='Согласиться';
  acts.append(no,yes);box.append(h,p,acts);w.append(box);document.body.append(w);
  function close(v){w.remove();done(v)}
  no.addEventListener('click',function(){close(false)});
  yes.addEventListener('click',function(){close(true)});
  w.addEventListener('click',function(e){if(e.target===w)close(false)});
  yes.focus();
 });
}
function say(t){if(typeof toast==='function')toast(t)}
async function turnOn(sw){
 var st=await call({mode:'journal',text:'status'});
 if(st.http===401||st.http===403){sw.checked=false;say('Журнал разговоров для этого аккаунта не включён');return}
 if(st.http!==200){sw.checked=false;say('Не получилось связаться с сервером, попробуй ещё раз');return}
 if(!st.consent){
  if(!await consentDialog()){sw.checked=false;return}
  var c=await call({mode:'journal',text:'consent'});
  if(c.http!==200||!c.consent){sw.checked=false;say('Согласие не сохранилось, попробуй ещё раз');return}
 }
 setOn(true);prime();start();say('Журнал разговоров включён');
}
var sw=document.getElementById('mealJournalSwitch');
if(sw){
 sw.checked=on();
 sw.addEventListener('change',function(){
  if(sw.checked)turnOn(sw);else{setOn(false);stop();say('Журнал разговоров выключен')}
 });
}
if(on())start();
window.MealBotJournal={on:on,tick:tick};
})();
