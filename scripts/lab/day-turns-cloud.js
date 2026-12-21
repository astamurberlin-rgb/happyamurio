/* Лаборатория Day: фразы чата дня — в облако страницы лаборатории (16.12.2026, «Да» Астамура).
 * Только для закрытой страницы лаборатории на claude.ai (вставляет scripts/lab/build-app-lab.py day); в приложение и на сайт
 * не попадает. Как журнал разговоров Meal (ai_shared.meal_haiku_turns), но страница лаборатории не может писать в Supabase:
 * пишем в базу самой страницы (capability db), Claude читает её отсюда (db_query) и разбирает.
 *
 * Одна фраза = один документ day_turns/<id>: фраза, ответы бота после неё, нажатые кнопки, время, метка сборки.
 * Сброс лаборатории и «Очистить» переписку их не стирают. Записи старше 30 дней удаляются при открытии (как в Meal).
 * Нет базы (страница открыта не на claude.ai или без входа) — скрипт молчит, чат работает как раньше.
 * Поля status/note ставит Claude при разборе; страница их не трогает.
 * — Claude · 16.12.2026 */
(function(){
'use strict';
var KEEP_DAYS=30, PAUSE=1500, COL='day_turns';
var thread=document.querySelector('#day-chat .dc-thread');
if(!thread||!window.claude||typeof window.claude.use!=='function')return;
var root=document.documentElement;
root.dataset.dayTurns='wait';
var db=null, cur=null, seen=new WeakSet(), queue=[];
var build=(document.querySelector('meta[name="amurio-lab-build"]')||{}).content||'';
function lab(){return ((document.getElementById('labVer')||{}).textContent||'').trim()}
function pad(n){return (n<10?'0':'')+n}
function localNow(){var d=new Date(),o=-d.getTimezoneOffset(),s=o<0?'-':'+';o=Math.abs(o);
 return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+' '+pad(d.getHours())+':'+pad(d.getMinutes())+':'+pad(d.getSeconds())+' '+s+pad(o/60|0)+':'+pad(o%60)}
function text(box){var c=box.cloneNode(true);c.querySelectorAll('.dc-options').forEach(function(x){x.remove()});return (c.textContent||'').trim().slice(0,2000)}
/* подсказки ответа — строка после облачка (box.dcOptions, 21.12.2026), ушедшая строка не считается */
function options(box){var g=box.dcOptions;return Array.from(g?(g.hidden?[]:g.querySelectorAll('button:not(:disabled)')):box.querySelectorAll('.dc-options button')).map(function(b){return (b.textContent||'').trim()}).slice(0,20)}
function id(){return Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8)}
/* запись одного документа: по одной за раз, после паузы в разговоре */
function later(t){clearTimeout(t.timer);t.timer=setTimeout(function(){save(t)},PAUSE)}
async function save(t){
 if(!db){if(queue.indexOf(t)<0)queue.push(t);return}
 if(t.busy){t.again=true;return}
 t.busy=true;t.again=false;
 var body={at:t.at,local:t.local,phrase:t.phrase,bot:t.bot.slice(0,40),pressed:t.pressed.slice(0,40),build:build,lab:lab(),status:'new'};
 try{await db.collection(COL).doc(t.id).set(body);root.dataset.dayTurns='on'}
 catch(e){root.dataset.dayTurns='error';if(e&&e.code==='unavailable'){t.busy=false;setTimeout(function(){save(t)},1500+Math.random()*1500);return}}
 t.busy=false;if(t.again)save(t);
}
function start(phrase){if(cur)save(cur);cur={id:id(),at:new Date().toISOString(),local:localNow(),phrase:phrase,bot:[],pressed:[]};later(cur)}
function look(box){
 if(seen.has(box)||!box.classList||!box.classList.contains('dc-msg'))return;
 seen.add(box);
 if(box.classList.contains('dc-mine')){start(text(box));return}
 if(!cur)return;   // приветствие до первой фразы
 var line={text:text(box)},o=options(box);if(o.length)line.buttons=o;
 cur.bot.push(line);later(cur);
 /* кнопки и строки, добавленные в тот же пузырь позже */
 var t=cur,i=t.bot.length-1;
 new MutationObserver(function(){t.bot[i]={text:text(box)};var o2=options(box);if(o2.length)t.bot[i].buttons=o2;later(t)}).observe(box,{childList:true,subtree:true,characterData:true});
}
new MutationObserver(function(list){
 list.forEach(function(m){m.addedNodes.forEach(look)});
 if(!thread.children.length&&cur){save(cur);cur=null}
}).observe(thread,{childList:true});
thread.addEventListener('click',function(e){
 var b=e.target.closest&&e.target.closest('.dc-options button');
 if(!b||!cur)return;
 cur.pressed.push({text:(b.textContent||'').trim().slice(0,200),local:localNow()});later(cur);
},true);
/* «Очистить» переписку: следующая фраза — новый разговор, приветствие к старой фразе не цепляем */
document.addEventListener('click',function(e){if(e.target.closest&&e.target.closest('#day-chat .dc-clear')&&cur){clearTimeout(cur.timer);save(cur);cur=null}},true);
addEventListener('pagehide',function(){if(cur){clearTimeout(cur.timer);save(cur)}});
document.addEventListener('visibilitychange',function(){if(document.hidden&&cur){clearTimeout(cur.timer);save(cur)}});
/* база приходит позже первого запуска скрипта */
window.claude.use('db').then(async function(d){
 if(!d){root.dataset.dayTurns='off';return}
 db=d;root.dataset.dayTurns='on';
 queue.splice(0).forEach(save);
 try{
  var old=new Date(Date.now()-KEEP_DAYS*864e5).toISOString();
  var snap=await db.collection(COL).where('at','<',old).limit(100).get();
  for(var i=0;i<snap.docs.length;i++)await db.collection(COL).doc(snap.docs[i].id).delete();
 }catch(e){}
},function(){root.dataset.dayTurns='off'});
})();
