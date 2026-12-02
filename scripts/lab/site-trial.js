/* Пробная копия на сайте amurio.app (scripts/lab/build-app-lab.py --site-trial): лаборатория одного приложения по
 * отдельному адресу того же сайта — чтобы проверить на iPhone то, что видно только настоящей странице в Safari и со значка
 * «Домой» (например, клавиатуру). В выпуски не попадает.
 *
 * Сайт у пробной копии и у настоящих Day, Meal и Sport один, а значит, одна и память браузера. Поэтому всё своё
 * (вход и записи придуманного аккаунта) пробная копия держит отдельно, под именами happy-site-trial:… — в двух ячейках
 * памяти вкладки и в своих базах на устройстве; новая вкладка начинает с чистого листа. Настоящий вход, настоящие
 * записи на устройстве, каталоги и копии для работы без сети она не читает и не меняет; вкладки настоящих приложений
 * её не слышат.
 * Этот файл вставляется в страницу первым. Если отделить память не удалось, страница не открывается.
 * — Claude · 02.12.2026 */
(function(){
'use strict';
var tab=null;try{tab=window.sessionStorage}catch(e){}     // настоящая память вкладки: только две свои ячейки
function memory(cell){var m=new Map(),name='happy-site-trial:'+cell;
 try{JSON.parse(tab.getItem(name)||'[]').forEach(function(pair){m.set(pair[0],pair[1])})}catch(e){}
 function keep(){try{tab.setItem(name,JSON.stringify(Array.from(m)))}catch(e){}}
 return {getItem:function(k){k=String(k);return m.has(k)?m.get(k):null},setItem:function(k,v){m.set(String(k),String(v));keep()},removeItem:function(k){m.delete(String(k));keep()},
 clear:function(){m.clear();keep()},key:function(i){var keys=Array.from(m.keys());return i<keys.length?keys[i]:null},get length(){return m.size}}}
var fresh=true;try{fresh=!tab.getItem('happy-site-trial:local')}catch(e){}
var local=memory('local'),session=memory('session'),ok=false;
// Базы на устройстве — только свои: к каждому имени добавляется happy-site-trial:, чужих баз копия не видит.
var real=null,P='happy-site-trial:';try{real=window.indexedDB}catch(e){}
var bases=real&&{open:function(name,version){return version===undefined?real.open(P+name):real.open(P+name,version)},
 deleteDatabase:function(name){return real.deleteDatabase(P+name)},cmp:function(a,b){return real.cmp(a,b)},
 databases:function(){return (real.databases?real.databases():Promise.resolve([])).then(function(list){
  return list.filter(function(d){return String(d.name).indexOf(P)===0}).map(function(d){return {name:d.name.slice(P.length),version:d.version}})})}};
if(bases&&fresh)bases.databases().then(function(list){list.forEach(function(d){bases.deleteDatabase(d.name)})}).catch(function(){});   // новая вкладка — с чистого листа

function Silent(){}                       // вкладки настоящих приложений пробную копию не слышат
Silent.prototype.postMessage=Silent.prototype.close=Silent.prototype.addEventListener=Silent.prototype.removeEventListener=function(){};
try{
 Object.defineProperty(window,'localStorage',{value:local,configurable:false,writable:false});
 Object.defineProperty(window,'sessionStorage',{value:session,configurable:false,writable:false});
 Object.defineProperty(window,'indexedDB',{value:bases||undefined,configurable:false,writable:false});
 Object.defineProperty(window,'caches',{value:undefined,configurable:false,writable:false});
 Object.defineProperty(window,'BroadcastChannel',{value:Silent,configurable:false,writable:false});
 // копию для работы без сети пробная страница не ставит и чужую не трогает
 var worker={register:function(){return Promise.reject(new Error('Пробная копия работает без копии на устройстве'))},getRegistration:function(){return Promise.resolve(undefined)},
  getRegistrations:function(){return Promise.resolve([])},ready:new Promise(function(){}),controller:null,addEventListener:function(){},removeEventListener:function(){}};
 if('serviceWorker' in navigator)Object.defineProperty(navigator,'serviceWorker',{value:worker,configurable:false,writable:false});
 ok=window.localStorage===local&&localStorage===local&&window.sessionStorage===session&&sessionStorage===session&&
  window.indexedDB===(bases||undefined)&&indexedDB===(bases||undefined)&&window.caches===undefined&&typeof caches==='undefined'&&
  window.BroadcastChannel===Silent&&(!('serviceWorker' in navigator)||navigator.serviceWorker===worker);
}catch(e){ok=false}
// правки памяти настоящими приложениями в соседних вкладках до пробной копии не доходят
window.addEventListener('storage',function(e){e.stopImmediatePropagation()},true);
window.HAPPY_SITE_TRIAL=ok;
if(!ok){
 try{window.stop()}catch(e){}
 document.documentElement.innerHTML='<body style="font:16px -apple-system,sans-serif;padding:24px">Пробная копия не открылась: этот браузер не дал ей работать отдельно от настоящих приложений. Ничего не изменено.</body>';
 throw new Error('Пробная копия: память браузера не отделена');
}
})();
