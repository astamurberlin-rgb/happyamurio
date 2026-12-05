/* Пробная копия Meal с Haiku в чате (scripts/lab/build-app-lab.py --site-trial --haiku). Только в пробной копии, в выпуски не попадает.
 *
 * Кнопка «Отправить» в чате еды идёт не к правилам, а к языковой модели: фраза → функция meal-bot-model (Haiku 5.5) → разбор.
 * Модель в дневник сама не пишет: каждую строку разбора («гречка 150 г в 13:10») записывает бот приложения — так же, как
 * диктовку шортката, с поиском по каталогам Meal. Дневник — придуманный аккаунт пробной копии.
 *
 * Вход для модели: функция пускает только аккаунт Астамура. Пробная копия берёт из настоящего входа Meal на этом устройстве
 * один временный пропуск (access token, живёт около часа) — до того, как site-trial.js отделит память (window.HaikuPass).
 * Ключ дневника и пропуск для продления она не читает, сама ничего не пишет и вход не продлевает: пропуск истёк —
 * открыть настоящий Meal на минуту и обновить эту страницу.
 * — Claude · 05.12.2026 */
(function(){
'use strict';
var FN='https://geqziziycpclhnucnsyx.supabase.co/functions/v1/meal-bot-model';
var pass=window.HaikuPass;
if(!pass||typeof MealBot==='undefined')return;
var ADDED={}, prev=null, pending=null, spent=0, count=0, asks={}, askSeq=0;
function pad(n){return String(n).padStart(2,'0')}
function localNow(){var d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+'T'+pad(d.getHours())+':'+pad(d.getMinutes())+':'+pad(d.getSeconds())}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function nameOf(x){var f=x.fid&&FOODS[x.fid];return f?f.n:(x.name||x.n||'продукт')}
function records(today){
 var out=[];
 Object.keys(DB.days||{}).forEach(function(d){
  if(d!==today&&!(ADDED.__days&&ADDED.__days[d]))return;
  (DB.days[d].items||[]).forEach(function(x){
   out.push({id:x.id,date:d,time:x.t||'',product:nameOf(x),amount:x.q!=null?x.q:null,unit:x.u||'',added:ADDED[x.id]||'2000-01-01T00:00:00'});
  });
 });
 return out;
}
function allIds(){var s={};Object.keys(DB.days||{}).forEach(function(d){(DB.days[d].items||[]).forEach(function(x){s[x.id]=d})});return s}
function findItem(id){var ds=Object.keys(DB.days||{});for(var i=0;i<ds.length;i++){var it=DB.days[ds[i]].items||[];for(var j=0;j<it.length;j++)if(it[j].id===id)return {date:ds[i],item:it[j]}}return null}
function num(v){return String(v).replace('.',',')}
function phraseOf(c){return [c.product,c.amount!=null?num(c.amount)+(c.unit?' '+c.unit:''):'',c.time?'в '+c.time:''].filter(Boolean).join(' ')}
function refresh(){try{save()}catch(e){}try{renderDay()}catch(e){}}
/* строку разбора записывает бот приложения: как фразу, на нужный день */
function write(chat,c,t){
 var today=t.slice(0,10),before=allIds(),m={id:'m'+(++chat.seq),who:'me',kind:'text',text:phraseOf(c)};
 if(c.date&&c.date!==today)m.at=new Date(c.date+'T12:00:00');
 var h='';try{h=MealBot.feed(chat,m)||''}catch(e){h='<p>Не получилось записать «'+esc(m.text)+'».</p>'}
 var after=allIds();Object.keys(after).forEach(function(id){if(!before[id]){ADDED[id]=t;(ADDED.__days=ADDED.__days||{})[after[id]]=1}});
 return h;
}
function remove(id){var f=findItem(id);if(!f)return null;DB.days[f.date].items=DB.days[f.date].items.filter(function(x){return x.id!==id});refresh();return f}
function change(chat,c,t){
 var f=findItem(c.target);if(!f)return '<p>Не нашёл запись, которую надо поправить.</p>';
 var x=f.item,merged={product:c.product||nameOf(x),amount:c.amount!=null?c.amount:x.q,unit:c.amount!=null?c.unit:x.u,time:c.time||x.t||'',date:c.date||f.date};
 remove(c.target);
 return '<p>Убрал «'+esc(nameOf(x))+'»'+(x.t?' из '+esc(x.t):'')+'.</p>'+write(chat,merged,t);
}
function meta(j){return '<p class="mlHint">Haiku · '+(j.ms_model?num((j.ms_model/1000).toFixed(1))+' с':'?')+' · $'+(j.cost_usd||0).toFixed(5)+(j.guarded?' · замок 5 минут':'')+' · за сессию $'+spent.toFixed(4)+'</p>'}
function buttons(list,key){return '<div class="mbChips">'+list.map(function(o,i){return '<button type="button" class="chip" data-haiku-ask="'+key+'" data-haiku-opt="'+i+'">'+esc(o)+'</button>'}).join(' ')+'</div>'}
function show(chat,slot,html,ctx){
 chat.busy--;
 var i=chat.msgs.indexOf(slot);if(i<0)return;
 chat.msgs[i]={id:slot.id,who:'bot',kind:'reply',html:html};
 if(chat===D)ctx.render();
}
async function turn(chat,text,ctx){
 var slot={id:'b'+(++chat.seq),who:'bot',kind:'typing',text:'Haiku думает'};
 chat.msgs.push(slot);chat.busy++;ctx.render();
 var at=pass.token();
 if(!at){show(chat,slot,'<p>Нет входа для Haiku: открой настоящий Meal на этом телефоне на минуту, потом обнови эту страницу.</p>',ctx);return}
 var t=localNow(),nowMs=Date.parse(t+'Z'),body={text:text,now:t,source:'chat',records:records(t.slice(0,10))};
 if(pending)body.pending=pending;
 if(prev&&nowMs-prev.ms<600e3)body.previous={text:prev.text,seconds_ago:(nowMs-prev.ms)/1000};
 var j;
 try{var r=await pass.fetch(FN,{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+at},body:JSON.stringify(body)});
  j=await r.json().catch(function(){return {}});j.http=r.status}catch(e){j={http:0}}
 if(j.http===401){show(chat,slot,'<p>Сервер не пустил: вход устарел. Открой настоящий Meal на минуту и обнови эту страницу.</p>',ctx);return}
 if(j.http!==200||!j.result){show(chat,slot,'<p>Haiku не ответила ('+esc(j.error||'нет связи')+'). Попробуй ещё раз.</p>',ctx);return}
 pending=null;prev={ms:nowMs,text:text};count++;spent+=j.cost_usd||0;
 var res=j.result,h='',ask=null,wrote=false;
 (res.commands||[]).forEach(function(c){
  if(c.op==='ask'){ask=c;return}
  if(c.op==='add'&&c.product){h+=write(chat,c,t);wrote=true}
  else if(c.op==='change'){h+=change(chat,c,t);wrote=true}
  else if(c.op==='delete'){var f=remove(c.target);if(f){h+='<p>Удалил «'+esc(nameOf(f.item))+'».</p>';wrote=true}}
 });
 if(res.reply&&!(ask&&res.reply===ask.question)&&!wrote)h+='<p>'+esc(res.reply)+'</p>';
 if(ask){
  var key='a'+(++askSeq);asks[key]=ask;
  h+='<p>'+esc(ask.question)+'</p>'+(ask.options&&ask.options.length?buttons(ask.options,key):'');
  if(ask.guard!=='old_record')pending=ask.question+(ask.options?' ('+ask.options.join(' / ')+')':'');
 }
 if(!h)h='<p>Ничего не записал.</p>';
 show(chat,slot,h+meta(j),ctx);
}
var CTX=null;
document.addEventListener('click',function(e){
 var b=e.target.closest&&e.target.closest('[data-haiku-ask]');if(!b||!CTX)return;
 e.preventDefault();e.stopPropagation();
 var ask=asks[b.getAttribute('data-haiku-ask')],opt=ask&&ask.options[+b.getAttribute('data-haiku-opt')];if(!ask||!opt)return;
 delete asks[b.getAttribute('data-haiku-ask')];
 var chat=D;chat.msgs.push({id:'m'+(++chat.seq),who:'me',kind:'text',text:opt});
 if(ask.guard==='old_record'){
  pending=null;
  var yes=opt==='Удалить'||opt==='Заменить',h;
  if(!yes)h='<p>Оставил как было.</p>';
  else if(ask.change)h=change(chat,Object.assign({},ask.change,{target:ask.target}),localNow());
  else{var f=remove(ask.target);h=f?'<p>Удалил «'+esc(nameOf(f.item))+'».</p>':'<p>Запись уже убрана.</p>'}
  chat.msgs.push({id:'b'+(++chat.seq),who:'bot',kind:'reply',html:h});CTX.render();return;
 }
 turn(chat,opt,CTX);
},true);
window.HaikuChat={take:function(chat,m,ctx){if(chat.kind!=='meal'||!MealBot.on())return false;CTX=ctx;turn(chat,m.text,ctx);return true}};
})();
