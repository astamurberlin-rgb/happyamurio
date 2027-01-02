/* Второй слой ботов Day и Sport (Астамур, 28.12.2026: «Только непонятые»). Правила бота фразу не поняли — её один раз читает Haiku на нашем
 * сервере (supabase/functions/meal-bot-model, mode "second") и говорит, что показать: помощь при беде, карточку базы, ясную фразу для бота.
 * Тексты, записи и счёт — у бота. Ничего не подошло, нет связи, входа или доступа — остаётся прежний ответ бота.
 * Уходит сама фраза и названия отметок человека, записи не уходят. Понятые фразы телефон не покидают. До первой отправки спрашиваем
 * разрешение (Астамур, 02.01.2027: shared/happy-privacy.js): без «да» человека фраза не уходит.
 * Включён (Астамур, 02.01.2027: «Справится Haiku, включим её в Day и Sport»), выключатель — в «Для разработчика». Сервер пускает только
 * аккаунт владельца: без входа фраза не уходит, а после отказа сервера до новой загрузки страницы больше не посылаем.
 *
 * on(app), set(app, да) — переключатель на этом устройстве.
 * look(o) — разобрать фразу: o.app, o.text, o.names() — названия отметок, o.account — вход (token, current), o.old — облачка прежнего ответа,
 *   o.part — часть фразы бот уже записал: Haiku может добавить помощь, карточку или вопрос, но не ещё одну запись,
 *   o.wait(текст) — облачко ожидания, o.alive() — переписка та же, o.drop(облачка) — убрать насовсем,
 *   o.help(вид, текст), o.card(номер, текст), o.say(фраза, да) — понял ли её бот; «да» — запись уже сделана, и «Не понял вопрос» под ней остаётся.
 * long(текст) — рассказ длиннее восьми слов: его отдают и тогда, когда бот ответил, что писать нечего.
 * next() — человек пишет дальше: прежний ответ возвращается на место. Помощь при беде покажем и после этого.
 * — Claude со слов Астамура · 01.01.2027 */
(function(root){'use strict';
var FN='https://geqziziycpclhnucnsyx.supabase.co/functions/v1/meal-bot-model',LIMIT=600,WAIT=9000,cur=null,refused='';
var SAY={wait:'Разбираюсь…',heard:'Понял так: «%s»'};
function key(app){return 'happy-'+app+'-amurio'}
function on(app){try{return root.localStorage.getItem(key(app))!=='0'}catch(e){return false}}
function set(app,yes){try{root.localStorage.setItem(key(app),yes?'1':'0');if(yes)refused=''}catch(e){}}
function uid(a){var c=a&&a.current&&a.current();return c&&c.uid||''}
function localNow(){var d=new Date();return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,19)}
function hide(nodes,yes){nodes.forEach(function(n){n.hidden=yes})}
function card(all,i){return {n:i+1,a:all[i].a||'Срочно: звонить в скорую.'}}
/* Разрешение: ответ уже есть или спросить сейчас. Спрашиваем того, кому помощник открыт, и пока человек не пишет дальше */
function allow(o,me){
 var P=root.HappyPrivacy;if(P.allowed(o.account,'text'))return Promise.resolve(true);
 return P.available(o.account).then(function(yes){return yes&&!me.late&&o.alive()&&P.ask(o.account)});
}

async function ask(o){
 var B=root.HappyKnowledge,at=null;
 try{at=await o.account.token()}catch(e){}
 if(!at)return null;
 var all=B.titles(),at0=function(id){return all.findIndex(function(e){return e.id===id})},hit=B.find(o.text,true);
 var body={mode:'second',app:o.app,text:o.text,now:localNow(),v:B.version(),names:o.names(),titles:all.map(function(e){return e.q}),cards:B.top(o.text).map(function(x){return card(all,at0(x.id))})};
 if(hit)body.found=at0(hit.id)+1;
 var stop=new AbortController(),timer=setTimeout(function(){stop.abort()},WAIT);
 try{
  var r=await root.fetch(FN,{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+at},body:JSON.stringify(body),signal:stop.signal}),j=await r.json();
  if(r.status===401)refused=uid(o.account);
  if(r.status!==200||!j.result)return null;
  // «Сколько спать» — норма здорового: при болезни, беременности и о ребёнке такую карточку не показываем
  var c=j.result.card?all[j.result.card-1]:null;
  return {help:j.result.help||'',card:c&&!(B.adultOnly&&B.adultOnly(c.id,o.text))?c.id:'',say:String(j.result.say||'')};
 }catch(e){return null}finally{clearTimeout(timer)}
}
// «выпил магний, сколько магния было сегодня?» — только вопрос, когда запись уже сделал сам бот
function question(say){var q=say.split(/,\s+|[.!]\s+/).pop();return /\?\s*$/.test(q)?q:''}

function look(o){
 if(!on(o.app)||!root.HappyKnowledge||!root.fetch||!o.old.length||o.text.length>LIMIT||!/[а-яё]/i.test(o.text))return null;
 var who=uid(o.account);if(!who||who===refused)return null;
 next();
 var pain=root.HappyKnow&&root.HappyKnow.pain?root.HappyKnow.pain(o.text):'',me={late:false};
 var may=root.HappyPrivacy?root.HappyPrivacy.allowed(o.account,'text'):false;
 if(may===false||may===null&&pain)return null;   // человеку плохо — не время спрашивать о разрешении
 hide(o.old,true);
 var wait=o.wait(SAY.wait+(pain?'\n\n'+pain:''));
 me.back=function(){if(me.late)return;me.late=true;o.drop([wait]);hide(o.old,false)};
 cur=me;
 return allow(o,me).then(function(yes){return yes?ask(o):null}).then(function(r){
  if(!o.alive()||uid(o.account)!==who)return 'gone';
  if(r&&r.help){if(!me.late){me.late=true;o.drop([wait].concat(o.old))}o.help(r.help,o.text);return 'help'}
  if(me.late)return 'late';
  var say=r?o.part?question(r.say):r.say:'',done=false,asked=false;
  if(say){
   wait.textContent=SAY.heard.replace('%s',function(){return say});
   // запись и вопрос — по очереди, как сказанные отдельно: вместе бот иногда отвечал на вопрос, а запись терял
   var q=question(say),fact=q&&say.slice(0,say.length-q.length).replace(/[\s,.!]+$/,'');
   if(/^когда /i.test(q))asked=o.say(q);   // «прогулялся, а до этого когда выходил» — ответ о прошлом разе, а не о том, что записали сейчас
   done=q?!!fact&&o.say(fact):o.say(say);
   if(q&&!asked)asked=o.say(q,done&&!r.card);
   done=done||asked;
  }
  if(asked)r.card='';   // на свой вопрос бот ответил из записей — соседняя справка лишняя
  if(!done&&!(r&&r.card)){me.back();return 'none'}
  me.late=true;o.drop(done?o.old:[wait].concat(o.old));
  if(r.card)o.card(r.card,o.text);
  if(pain)o.wait(pain);
  return done?r.card?'both':'say':'card';
 }).catch(function(){if(o.alive())me.back();return 'none'}).finally(function(){if(cur===me)cur=null});
}
function next(){if(cur){cur.back();cur=null}}
function long(text){return (String(text).match(/[а-яё]+/gi)||[]).length>8}   // рассказ, а не короткий вопрос
root.HappySecond={on:on,long:long,set:set,look:look,next:next,SAY:SAY};
})(typeof window!=='undefined'?window:globalThis);
