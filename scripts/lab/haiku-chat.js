/* Пробная копия Meal с Haiku в чате (scripts/lab/build-app-lab.py --site-trial --haiku). Только в пробной копии, в выпуски не попадает.
 *
 * Кнопка «Отправить» в чате еды идёт не к правилам, а к языковой модели: фраза → функция meal-bot-model (Haiku 5.5) → разбор.
 * Модель в дневник сама не пишет: каждую строку разбора («гречка 150 г в 13:10») записывает бот приложения — так же, как
 * диктовку шортката, с поиском по каталогам Meal. Дневник — придуманный аккаунт пробной копии.
 *
 * Вход для модели: функция пускает только аккаунт Астамура. Пробная копия берёт из настоящего входа Meal на этом устройстве
 * один временный пропуск (access token, живёт около часа) — до того, как site-trial.js отделит память (window.HaikuPass).
 * Ключ дневника и пропуск для продления она не читает, сама ничего не пишет и вход не продлевает.
 * Нет пропуска (в этом браузере нет входа в Meal или он устарел) — можно войти прямо в копии почтой и паролем: это отдельный
 * вход только для Haiku, живёт в памяти страницы до её закрытия, нигде не сохраняется и настоящий вход Meal не трогает.
 *
 * Вопросы (05.12.2026, «да» Астамура): вопрос о своих записях, продукте или готовке сначала получает бот приложения — его
 * справочник «Как готовить» и данные. Нет ответа в базе — Haiku ищет в интернете (функция, mode "web": до 2 поисков на вопрос,
 * 30 в день); каждый такой случай сервер пишет в журнал ai_shared.meal_web_questions — что спрашивают и чего нет в базе.
 *
 * Разговор голосом (05.12.2026, просьба Астамура): кнопка «Голосом» в шапке чата — слушает фразу (распознавание речи
 * телефона), отправляет, читает ответ встроенным голосом телефона и снова слушает. «Хватит» или «стоп», кнопка «Стоп»
 * или две паузы подряд без слов — разговор выключается. Голос и распознавание бесплатные, платится только Haiku.
 * — Claude · 05.12.2026 */
(function(){
'use strict';
var FN='https://geqziziycpclhnucnsyx.supabase.co/functions/v1/meal-bot-model';
var pass=window.HaikuPass;
if(!pass||typeof MealBot==='undefined')return;
var AUTH='https://geqziziycpclhnucnsyx.supabase.co/auth/v1/token?grant_type=',KEY='sb_publishable_I8tmZHGlz7CJn9SavbApCg_gg1G890r';
var own=null, waiting=null;   // свой вход для Haiku: только в памяти страницы
async function grant(type,body){
 var r=await pass.fetch(AUTH+type,{method:'POST',headers:{apikey:KEY,'content-type':'application/json'},body:JSON.stringify(body)});
 var j=await r.json().catch(function(){return {}});
 if(!r.ok||!j.access_token)throw new Error(r.status===400?'Почта или пароль не подходят.':'Не получилось войти.');
 return {at:j.access_token,rt:j.refresh_token,exp:Date.now()+(j.expires_in||3600)*1000};
}
/* ключ копии (06.12.2026, выбор Астамура «Ключ копии + предел»): без входа в настоящий Meal копия пускает к Haiku сама,
   без второй формы входа. Ключ виден в коде страницы — поэтому сервер даёт по нему не больше 300 разборов в день */
var COPY_KEY='mhc_WtM3hzXKA7k3riPLBVq1PMSAm7Zc0w8U';
function hdr(at){var h={'content-type':'application/json'};if(at===COPY_KEY)h['x-copy-key']=COPY_KEY;else h.authorization='Bearer '+at;return h}
async function token(){
 var t=pass.token();if(t)return t;
 if(!own)return COPY_KEY;
 if(Date.now()<own.exp-60000)return own.at;
 try{own=await grant('refresh_token',{refresh_token:own.rt});return own.at}catch(e){own=null;return COPY_KEY}
}
function loginHTML(){return '<p>Amurio не видит входа в Meal в этом браузере. Войди здесь — это вход только для Amurio: он живёт, пока открыта страница, записи остаются в придуманном дневнике.</p>'+
 '<form data-haiku-login><input class="happy-input" type="email" name="e" autocomplete="username" placeholder="Почта" required> '+
 '<input class="happy-input" type="password" name="p" autocomplete="current-password" placeholder="Пароль" required> '+
 '<div class="mbChips"><button type="submit" class="chip">Войти для Amurio</button></div></form>'+
 '<p class="mlHint">Входишь через Google? Тогда открой amurio.app/meal/ в этом браузере, войди и обнови эту страницу.</p>'}
var NOTE=[],ADDED={}, lastQA=null, prev=null, pending=null, spent=0, count=0, asks={}, askSeq=0;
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
 var today=t.slice(0,10);
 if(!c.time&&(!c.date||c.date===today))c=Object.assign({},c,{time:t.slice(11,16)});   // время не названо — время фразы (иначе бот приложения ставит время приёма)
 var before=allIds(),m={id:'m'+(++chat.seq),who:'me',kind:'text',text:phraseOf(c)};
 if(c.date&&c.date!==today)m.at=new Date(c.date+'T12:00:00');
 var h='';try{h=MealBot.feed(chat,m)||''}catch(e){h='<p>Не получилось записать «'+esc(m.text)+'».</p>'}
 var after=allIds();Object.keys(after).forEach(function(id){if(!before[id]){ADDED[id]=t;(ADDED.__days=ADDED.__days||{})[after[id]]=1;
  var f=findItem(id);if(f)NOTE.push('Записал: '+nameOf(f.item)+(f.item.q!=null?' '+f.item.q+' '+(f.item.u||''):'')+(f.item.t?' в '+f.item.t:'')+(f.date!==today?' ('+f.date+')':''))}});
 return h;
}
function remove(id){var f=findItem(id);if(!f)return null;NOTE.push('Убрал: '+nameOf(f.item)+(f.item.t?' из '+f.item.t:''));DB.days[f.date].items=DB.days[f.date].items.filter(function(x){return x.id!==id});refresh();return f}
function change(chat,c,t){
 var f=findItem(c.target);if(!f)return '<p>Не нашёл запись, которую надо поправить.</p>';
 var x=f.item,merged={product:c.product||nameOf(x),amount:c.amount!=null?c.amount:x.q,unit:c.amount!=null?c.unit:x.u,time:c.time||x.t||'',date:c.date||f.date};
 /* сначала новое, потом убрать старое (06.12.2026, «да» Астамура): не записалось, бот спросил или сломался — старая запись остаётся */
 var before=allIds(),h=write(chat,merged,t),after=allIds(),fresh=Object.keys(after).filter(function(id){return !before[id]});
 if(!fresh.length)return '<p>«'+esc(nameOf(x))+'»'+(x.t?' в '+esc(x.t):'')+' пока оставил.</p>'+(plain(h)?h:'<p>Не нашёл «'+esc(merged.product)+'» в базе.</p>');
 remove(c.target);
 /* «Отменить» под новой записью возвращает и старую: кладём её в ту же запись бота как удалённую */
 try{var S=chat.bot,cm=S&&S.commits&&S.commits.filter(function(k){return !k.undone&&(k.add||[]).some(function(a){return fresh.indexOf(a.item.id)>=0})}).pop();
  if(cm){cm.del=(cm.del||[]).concat([{date:f.date,item:x}]);refresh()}}catch(e){}
 return '<p>Убрал «'+esc(nameOf(x))+'»'+(x.t?' из '+esc(x.t):'')+'.</p>'+h;
}
function meta(j){return '<p class="mlHint">Amurio · Haiku 5.5 · '+(j.ms_model?num((j.ms_model/1000).toFixed(1))+' с':'?')+' · $'+(j.cost_usd||0).toFixed(5)+(j.guarded?' · замок 5 минут':'')+' · за сессию $'+spent.toFixed(4)+'</p>'}
function buttons(list,key){return '<div class="mbChips">'+list.map(function(o,i){return '<button type="button" class="chip" data-haiku-ask="'+key+'" data-haiku-opt="'+i+'">'+esc(o)+'</button>'}).join(' ')+'</div>'}
var NOANS=/Пока так не умею|Пока не знаю|такой карточки в справочнике ещё нет|В базе нет: «/;
var QUESTION={short_question:1,advice:1,records_question:1};
function plain(h){return String(h||'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim()}
function sourcesHTML(list){return list&&list.length?'<p class="mlHint">Источники: '+list.map(function(x){return '<a href="'+esc(x.url)+'" target="_blank" rel="noopener noreferrer">'+esc(x.title)+'</a>'}).join(', ')+'</p>':''}
/* вопрос, на который в базе нет ответа: Haiku ищет в интернете; случай пишется в журнал на сервере */
async function webTurn(chat,text,ctx,slot,at,t){
 var nowMs=Date.parse(t+'Z'),body={mode:'web',text:text,now:t};
 if(lastQA&&nowMs-lastQA.ms<600e3)body.previous={text:lastQA.text,answer:lastQA.answer};
 var j;
 try{var r=await pass.fetch(FN,{method:'POST',headers:hdr(at),body:JSON.stringify(body)});
  j=await r.json().catch(function(){return {}});j.http=r.status}catch(e){j={http:0}}
 if(j.http===429){show(chat,slot,'<p>В базе ответа нет, а поиски в интернете на сегодня кончились (30 в день). Вопрос можно задать завтра.</p>',ctx);return}
 if(j.http!==200||!j.answer){show(chat,slot,'<p>В базе ответа нет, и найти в интернете не получилось ('+esc(j.error||'нет связи')+').</p>',ctx);return}
 spent+=j.cost_usd||0;lastQA={ms:nowMs,text:text,answer:j.answer};
 show(chat,slot,'<p>'+esc(j.answer)+'</p>'+sourcesHTML(j.sources)+
  '<p class="mlHint">'+(j.searches?'В базе ответа нет — нашла в интернете':'Ответ без источника: Amurio не искал, в базу знаний не берём, вопрос записан как пробел')+' · '+num(((j.ms_model||0)/1000).toFixed(1))+' с · $'+(j.cost_usd||0).toFixed(4)+
  ' · поисков сегодня '+(j.used_today||0)+' из '+(j.limit||30)+(j.logged===false?' · в журнал не записалось':'')+'</p>',ctx);
}
/* журнал разговоров: что копия в итоге показала (текст ответа без кнопок и подписи) */
function outcome(tr,html){
 var d=document.createElement('div');d.innerHTML=html;
 d.querySelectorAll('.mlHint,button,form').forEach(function(x){x.remove()});
 var t=(NOTE.length?NOTE.join('; ')+(plain(d.innerHTML)?' · ':''):'')+plain(d.innerHTML);NOTE=[];
 t=t.slice(0,1200)||'(пусто)';
 try{pass.fetch(FN,{method:'POST',headers:hdr(tr.at),
  body:JSON.stringify({mode:'outcome',id:tr.id,text:t,now:localNow()})}).catch(function(){})}catch(e){}
}
function show(chat,slot,html,ctx){
 chat.busy--;
 var i=chat.msgs.indexOf(slot);if(i<0)return;
 chat.msgs[i]={id:slot.id,who:'bot',kind:'reply',html:html};
 var say=NOTE.length?NOTE.join('. ').replace(/ в \d\d:\d\d/g,'')+'.':'';
 if(slot.turn)outcome(slot.turn,html);
 if(chat===D)ctx.render();
 if(talk)speakThen(say&&!/<button|data-haiku-ask/.test(html)?say:spoken(html),listen);
}
/* ── разговор голосом ── */
var SR=window.SpeechRecognition||window.webkitSpeechRecognition, talk=false, rec=null, quiet=0, btn=null;
function spoken(html){
 var d=document.createElement('div');d.innerHTML=html;
 d.querySelectorAll('.mlHint,.mbChips,button').forEach(function(x){x.remove()});
 var t=plain(d.innerHTML);
 if(!t&&/data-food-receipt/.test(html))t='Записал.';
 return t.slice(0,320);
}
var heard=false;   // голос телефона хоть раз зазвучал (onstart) — иначе подскажем про беззвучный режим
/* русские голоса телефона: сначала выбранный человеком, потом улучшенный (Enhanced/Premium), потом любой */
function ruVoices(){try{return speechSynthesis.getVoices().filter(function(x){return /^ru/i.test(x.lang)})}catch(e){return []}}
function voiceRank(x){return /premium|высок/i.test(x.name)?2:/enhanced|улучш/i.test(x.name)?1:0}
function ruVoice(){
 var v=ruVoices(),pick=null;try{pick=localStorage.getItem('meal-haiku-voice')}catch(e){}
 for(var i=0;i<v.length;i++)if(v[i].name===pick)return v[i];
 return v.slice().sort(function(a,b){return voiceRank(b)-voiceRank(a)})[0]||null;
}
function voiceNote(){
 var v=ruVoices(),cur=ruVoice();
 if(!v.length)return 'Русского голоса в этом браузере нет.';
 if(ttsMode()==='google')return 'Читает голос Google (Chirp 3 HD). «Голос телефона» — переключить.';
 return 'Голос телефона: '+(cur?cur.name:'?')+(v.length>1?'; «другой голос» — сменить':'')+'. «Голос Google» — сравнить.';
}
if(window.speechSynthesis&&'onvoiceschanged' in speechSynthesis)try{speechSynthesis.addEventListener('voiceschanged',function(){})}catch(e){}
/* кто читает вслух: голос телефона (бесплатно) или Google Chirp 3 HD через функцию (ключ только на сервере) */
function ttsMode(){try{return localStorage.getItem('meal-haiku-tts')==='phone'?'phone':'google'}catch(e){return 'google'}}   // по умолчанию Google (Астамур 06.12: «намного лучше» голоса телефона); копия без памяти браузера — иначе выбор терялся бы при каждой загрузке
function setTts(m){try{localStorage.setItem('meal-haiku-tts',m)}catch(e){}if(vbtn)vbtn.textContent=m==='google'?'Голос: Google':'Голос: телефон'}
var AUD=null,gWarn=false,vbtn=null;
function unlockAudio(){   // iOS даёт играть звук только после касания: заводим один плеер прямо в нажатии
 try{if(!AUD){AUD=new Audio();AUD.preload='auto'}AUD.muted=true;AUD.src='data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';var p=AUD.play();if(p&&p.catch)p.catch(function(){})}catch(e){}
}
/* меры вслух словами (06.12.2026, Астамур: «150 г» голос читал «150 года»): «150 г» → «150 граммов», «1 шт» → «1 штука» */
var UNITS={'г':['грамм','грамма','граммов'],'гр':['грамм','грамма','граммов'],'кг':['килограмм','килограмма','килограммов'],'мл':['миллилитр','миллилитра','миллилитров'],
 'л':['литр','литра','литров'],'ккал':['килокалория','килокалории','килокалорий'],'шт':['штука','штуки','штук'],'%':['процент','процента','процентов'],
 'чл':['чайная ложка','чайные ложки','чайных ложек'],'стл':['столовая ложка','столовые ложки','столовых ложек']};
function unitWord(n,u){var f=UNITS[u];if(/[.,]/.test(n))return u==='шт'?'штуки':u==='чл'?'чайной ложки':u==='стл'?'столовой ложки':f[1];
 var k=+n%100,d=k%10;return k>10&&k<20?f[2]:d===1?f[0]:d>=2&&d<=4?f[1]:f[2]}
function sayUnits(t){return String(t).replace(/(\d+(?:[.,]\d+)?)\s*(ккал|кг|мл|гр|г|л|шт|%|ч\.\s?л\.?|ст\.\s?л\.?)(?=[\s.,;:!?)]|$)/g,function(a,n,u){
 var k=u.replace(/[.\s]/g,'');return n+' '+unitWord(n,k)})}
function speakThen(text,next){
 if(!text){next&&next();return}
 text=sayUnits(text);
 if(talk)stage('Отвечаю…');
 if(ttsMode()==='google'){googleSay(text,next);return}
 phoneSay(text,next);
}
var SAID={};
/* дежурные фразы (06.12.2026, «да» Астамура): разом с сервера при входе, дальше звучат сразу. Сервер берёт их из своего кэша — к Google они идут один раз */
var preloaded=false;
function dutyPhrases(){
 var out=['Да, слушаю.','Слушаю.','Записал.','Ничего не записал.','Не разобрал. Повтори, что съел?','Жду'];
 var T=((window.HappyMealSpeechData||{}).small_talk)||null;
 if(T&&T.groups){T.groups.forEach(function(g){if(g.reply){out.push(g.reply);if(g.ask&&T.ask)out.push(g.reply+' '+T.ask)}});if(T.ask)out.push(T.ask);if(T.ack&&T.ack.reply)out.push(T.ack.reply)}
 return out.filter(function(x,i,a){return x&&a.indexOf(x)===i}).slice(0,60);
}
async function preloadVoice(){
 if(preloaded||ttsMode()!=='google')return;
 var at=await token();if(!at)return;
 preloaded=true;
 try{var r=await pass.fetch(FN,{method:'POST',headers:hdr(at),
   body:JSON.stringify({mode:'tts',text:'batch',batch:dutyPhrases(),voice:'Aoede',now:localNow()})});
  var j=await r.json().catch(function(){return {}});
  if(j.audios)for(var k in j.audios)SAID[k]=j.audios[k];else preloaded=false}catch(e){preloaded=false}
}
async function googleSay(text,next){
 var done=false,fin=function(){if(done)return;done=true;next&&next()};
 var at=await token(),j={};
 if(SAID[text])j={audio:SAID[text]};   // короткие повторяющиеся фразы («Да, слушаю.») — один раз с сервера
 else if(at){try{var r=await pass.fetch(FN,{method:'POST',headers:hdr(at),
   body:JSON.stringify({mode:'tts',text:text,voice:'Aoede',now:localNow()})});j=await r.json().catch(function(){return {}})}catch(e){j={error:'нет связи'}}}
 else j={error:'нет входа'};
 if(j.audio&&text.length<=40)SAID[text]=j.audio;
 if(!j.audio){
  if(!gWarn){gWarn=true;note('Голос Google не ответил ('+(j.error==='no_tts_key'?'ключ Google ещё не подключён':j.error==='tts_limit'?'дневной предел 30 000 знаков':esc(String(j.error||'ошибка')))+'). Читаю голосом телефона.')}
  phoneSay(text,next);return;
 }
 try{if(!AUD)AUD=new Audio();AUD.muted=false;AUD.onended=fin;AUD.onerror=fin;AUD.src='data:audio/mpeg;base64,'+j.audio;
  setTimeout(fin,Math.min(30000,3000+text.length*120));
  var p=AUD.play();if(p&&p.catch)p.catch(function(){phoneSay(text,next);done=true})}catch(e){phoneSay(text,next)}
}
function phoneSay(text,next){
 if(!window.speechSynthesis){next&&next();return}
 try{if(speechSynthesis.speaking||speechSynthesis.pending)speechSynthesis.cancel()}catch(e){}   // cancel прямо перед speak на iOS иногда глушит фразу
 var u=new SpeechSynthesisUtterance(text),done=false,started=false;u.lang='ru-RU';var v=ruVoice();if(v)u.voice=v;
 var fin=function(){if(done)return;done=true;next&&next()};
 u.onstart=function(){started=true;heard=true};
 u.onend=fin;u.onerror=fin;setTimeout(fin,Math.min(20000,1500+text.length*90));   // iOS иногда не присылает onend
 setTimeout(function(){if(!started&&!heard&&talk)note('Не слышно голоса? Проверь беззвучный режим (переключатель сбоку iPhone) и громкость. Голос — это озвучка самого телефона, не Amurio.')},3000);
 try{speechSynthesis.speak(u)}catch(e){fin()}
}
function note(t){D.msgs.push({id:'b'+(++D.seq),who:'bot',kind:'reply',html:'<p class="mlHint">'+esc(t)+'</p>'});(CTX||DEF()).render()}
var NOSR='Распознавание речи в этом окне недоступно. На iPhone открой amurio.app/try/meal-haiku/ в Safari (не с иконки на экране «Домой») и проверь, что включена Диктовка: Настройки → Основные → Клавиатура → Диктовка.';
/* голосовой режим (06.12.2026, Астамур): микрофон сразу включает разговор; вместо поля — «Слушаю…» с часами, вместо стрелки — «Стоп» (body.rec из самого Meal) */
var tT=null,t0=0;
function stage(t){var s=document.querySelector('.mlRec span:not(.mlBars)');if(s)s.textContent=t}
function recUI(on){
 document.body.classList.toggle('rec',on);window.REC=on?1:null;clearInterval(tT);
 if(on){t0=Date.now();stage('Слушаю…');var el=document.getElementById('mlRecT');
  tT=setInterval(function(){var s=Math.floor((Date.now()-t0)/1000);if(el)el.textContent=Math.floor(s/60)+':'+('0'+s%60).slice(-2)},1000)}
}
function setTalk(on,msg){
 talk=on;quiet=0;recUI(on);
 if(btn)btn.textContent=on?'Стоп':'Голосом';
 if(!on){try{rec&&rec.abort&&rec.abort()}catch(e){}micStop();rec=null;try{speechSynthesis.cancel()}catch(e){}try{AUD&&AUD.pause()}catch(e){}if(msg)note(msg)}
}
/* ── распознавание Google (06.12.2026, Астамур: «диктовку телефона убираем»): микрофон → 16 кГц → фраза до паузы → функция mode "stt".
   Пока говорит голос — микрофон выключен (iOS при открытом микрофоне делает звук тише и слышит сам себя). */
var STT=true,MIC=null;
function micStop(){if(!MIC)return;try{MIC.proc.disconnect();MIC.src.disconnect()}catch(e){}try{MIC.stream.getTracks().forEach(function(t){t.stop()})}catch(e){}MIC=null}
function b64pcm(chunks,rate){
 var n=0;chunks.forEach(function(c){n+=c.length});var all=new Float32Array(n),o=0;chunks.forEach(function(c){all.set(c,o);o+=c.length});
 var step=rate/16000,len=Math.floor(n/step),buf=new Uint8Array(len*2);
 for(var i=0;i<len;i++){var v=Math.max(-1,Math.min(1,all[Math.floor(i*step)]||0));var x=v<0?v*0x8000:v*0x7fff;x=x|0;buf[2*i]=x&255;buf[2*i+1]=(x>>8)&255}
 var str='';for(var k=0;k<buf.length;k+=0x8000)str+=String.fromCharCode.apply(null,buf.subarray(k,k+0x8000));return btoa(str);
}
async function gListen(){
 if(!talk||rec)return;
 rec={stop:micStop};stage('Слушаю…');
 var stream;try{stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}})}
 catch(e){rec=null;setTalk(false,'Нет доступа к микрофону: разреши его для amurio.app (Safari → значок «аА» в адресной строке → Настройки веб-сайта → Микрофон).');return}
 if(!talk){stream.getTracks().forEach(function(t){t.stop()});rec=null;return}
 var AC=window.AudioContext||window.webkitAudioContext;if(!window.__hac)window.__hac=new AC();var ac=window.__hac;try{ac.resume()}catch(e){}
 var src=ac.createMediaStreamSource(stream),proc=ac.createScriptProcessor(4096,1,1),chunks=[],pre=[],spoke=false,lastV=Date.now(),start=Date.now(),done=false,floor=0.008;
 MIC={stream:stream,src:src,proc:proc};
 var finish=async function(heardSpeech){
  if(done)return;done=true;micStop();rec=null;if(!talk)return;
  if(!heardSpeech){if(++quiet>=2)setTalk(false,'Разговор голосом выключен: две паузы без слов.');else gListen();return}
  stage('Распознаю…');
  var at=await token(),j={};
  try{var r=await pass.fetch(FN,{method:'POST',headers:hdr(at),body:JSON.stringify({mode:'stt',text:'stt',audio:b64pcm(chunks,ac.sampleRate),now:localNow()})});j=await r.json().catch(function(){return {}})}catch(e){j={error:'нет связи'}}
  if(!talk)return;
  if(j.error==='no_stt_key'||(j.error==='stt'&&j.status===403)){STT=false;if(SR){listen();return}setTalk(false,NOSR);return}
  if(j.error){setTalk(false,'Распознавание не ответило ('+(j.error==='stt_limit'?'дневной предел 30 минут':esc(String(j.error)))+').');return}
  var t=String(j.text||'').trim();
  if(!t){speakThen('Не расслышал. Повтори?',gListen);return}
  heardText(t);
 };
 proc.onaudioprocess=function(e){
  if(done)return;var d=e.inputBuffer.getChannelData(0),sum=0;for(var i=0;i<d.length;i++)sum+=d[i]*d[i];var rms=Math.sqrt(sum/d.length),now=Date.now();
  var c=new Float32Array(d);
  if(!spoke){pre.push(c);if(pre.length>3)pre.shift();if(rms>Math.max(0.02,floor*3)){spoke=true;chunks=pre.slice();lastV=now}else floor=floor*0.95+rms*0.05;if(now-start>7000)finish(false);return}
  chunks.push(c);if(rms>Math.max(0.015,floor*2.2))lastV=now;
  if(now-lastV>1100||now-start>14000)finish(true);
 };
 src.connect(proc);proc.connect(ac.destination);
}
function heardText(t){
 quiet=0;
 if(/^(хватит|стоп|выключи|закончим)(?=$|[\s,.!?])/i.test(t)){setTalk(false);return}
 if(voiceCmd(t))return;
 stage('Думаю…');
 var chat=D,m={id:'m'+(++chat.seq),who:'me',kind:'text',text:t,voice:true};chat.msgs.push(m);
 CTX=CTX||DEF();
 if(isTalk(t)&&talkTurn(chat,m,CTX))return;   // «привет», «спасибо» голосом — тоже правилами, как текстом
 turn(chat,t,CTX,m);
}
function listen(){
 if(!talk||rec)return;
 if(STT&&navigator.mediaDevices&&navigator.mediaDevices.getUserMedia){gListen();return}
 if(!SR){setTalk(false,NOSR);return}
 var r=new SR(),got=false;rec=r;r.lang='ru-RU';r.interimResults=false;r.maxAlternatives=1;
 stage('Слушаю…');
 r.onresult=function(e){
  var t=String(e.results[0][0].transcript||'').trim();if(!t)return;got=true;rec=null;heardText(t);
 };
 r.onerror=function(e){var c=e&&e.error;
  if(c==='not-allowed')setTalk(false,'Нет доступа к микрофону: разреши его для amurio.app (Safari → значок «аА» в адресной строке → Настройки веб-сайта → Микрофон).');
  else if(c==='service-not-allowed')setTalk(false,NOSR);
  else if(c==='audio-capture')setTalk(false,'Микрофон занят или не найден.')};
 r.onend=function(){rec=null;if(!talk||got)return;if(++quiet>=2)setTalk(false,'Разговор голосом выключен: две паузы без слов.');else listen()};
 try{r.start()}catch(e){rec=null;setTalk(false,'Не получилось включить микрофон.')}
}
/* команды голоса — и голосом, и текстом в чате */
function voiceCmd(t){
 var next=talk?listen:null;
 if(/голос[а-яё]*\s+(гугл|google)|(гугл|google)[а-яё]*\s+голос/i.test(t)){setTts('google');note('Читаю голосом Google.');speakThen('Теперь так звучит голос Google.',next);return true}
 if(/голос[а-яё]*\s+телефона|телефонн[а-яё]*\s+голос/i.test(t)){setTts('phone');note('Читаю голосом телефона.');speakThen('Теперь так звучит голос телефона.',next);return true}
 if(/(друг[а-яё]*|смени[а-яё]*|поменя[а-яё]*)\s+голос/i.test(t)){
  if(ttsMode()==='google')setTts('phone');
  var vs=ruVoices(),c=ruVoice(),k=vs.indexOf(c),nx=vs[(k+1)%Math.max(vs.length,1)];
  if(nx)try{localStorage.setItem('meal-haiku-voice',nx.name)}catch(e){}
  note(voiceNote());speakThen('Так звучит этот голос.',next);return true}
 return false;
}
function DEF(){return {render:renderChat,respond:respond}}
/* начать разговор — только прямо из нажатия: iOS разрешает голос и микрофон лишь от касания */
var told=false;
function startTalk(){
 if(talk){setTalk(false);return}
 CTX=CTX||DEF();
 if(!SR&&!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia)){note(NOSR);return}
 setTalk(true);try{var AC=window.AudioContext||window.webkitAudioContext;if(!window.__hac)window.__hac=new AC();window.__hac.resume()}catch(e){}unlockAudio();
 if(!told){told=true;note('Говори — отвечу вслух и снова послушаю. «Хватит» или квадрат справа — выключить.')}
 if(ttsMode()==='google')googleSay('Да, слушаю.',listen);   // в режиме Google и приветствие голосом Google (Астамуру голос телефона здесь «звучит стрёмно», 06.12): плеер уже открыт нажатием
 else phoneSay('Слушаю.',listen);   // первая фраза — голосом телефона прямо в нажатии
}
function addButton(){
 var clear=document.getElementById('chatClear');if(!clear||vbtn)return;
 vbtn=document.createElement('button');vbtn.type='button';vbtn.className='mini';vbtn.id='haikuVoice';setTts(ttsMode());
 vbtn.addEventListener('click',function(){var m=ttsMode()==='google'?'phone':'google';setTts(m);unlockAudio();if(m==='google')preloadVoice();note(m==='google'?'Ответы читает голос Google.':'Ответы читает голос телефона.')});
 clear.insertAdjacentElement('afterend',vbtn);
 /* большая кнопка с микрофоном в открытом чате — тоже разговор голосом с Haiku (в Meal она ставит курсор для диктовки клавиатуры) */
 var haiku=function(){return window.MealBot&&MealBot.on&&MealBot.on()};
 if(typeof window.startRec==='function'){var orig=window.startRec;window.startRec=function(){if(haiku()&&D&&D.kind==='meal'){if(!talk)startTalk()}else orig()}}
 /* «Стоп» на месте стрелки: Meal зовёт stopRec, когда REC задан */
 if(typeof window.stopRec==='function'){var os=window.stopRec;window.stopRec=function(){if(talk)setTalk(false);else os()}}
 /* микрофон при закрытом чате: открыть чат сразу в голосовом режиме, без клавиатуры */
 if(typeof window.openChat==='function'){var oc=window.openChat;window.openChat=function(mode,kind){
  if(mode==='voice'&&haiku()&&(kind||'meal')==='meal'){oc(null,kind);if(!talk)startTalk();return}
  return oc(mode,kind)}}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',addButton);else addButton();
setTimeout(preloadVoice,3000);
async function turn(chat,text,ctx,m){
 var slot={id:'b'+(++chat.seq),who:'bot',kind:'typing',text:'Amurio думает'};
 chat.msgs.push(slot);chat.busy++;ctx.render();
 var at=await token();
 if(!at){waiting={text:text,m:m};show(chat,slot,loginHTML(),ctx);return}
 var t=localNow(),nowMs=Date.parse(t+'Z'),body={text:text,now:t,source:'chat',via:m&&m.voice?'voice':'chat',records:records(t.slice(0,10))};
 if(pending)body.pending=pending;
 if(prev&&nowMs-prev.ms<600e3)body.previous={text:prev.text,seconds_ago:(nowMs-prev.ms)/1000};
 var j;
 try{var r=await pass.fetch(FN,{method:'POST',headers:hdr(at),body:JSON.stringify(body)});
  j=await r.json().catch(function(){return {}});j.http=r.status}catch(e){j={http:0}}
 if(j.http===401){own=null;waiting={text:text,m:m};show(chat,slot,'<p>Сервер не пустил этот вход.</p>'+loginHTML(),ctx);return}
 if(j.http!==200||!j.result){show(chat,slot,'<p>Amurio не ответил ('+esc(j.error||'нет связи')+'). Попробуй ещё раз.</p>',ctx);return}
 pending=null;prev={ms:nowMs,text:text};count++;spent+=j.cost_usd||0;
 NOTE=[];if(j.turn_id)slot.turn={id:j.turn_id,at:at};
 var res=j.result,h='',ask=null,wrote=false;
 var acts=(res.commands||[]).filter(function(c){return c.op!=='none'});
 if(QUESTION[res.kind]&&!acts.length&&ctx.respond&&m){
  /* вопрос — сначала бот приложения: «Как готовить», состав, записи дневника */
  var bh='';try{bh=ctx.respond(m)||''}catch(e){bh=''}
  var bt=plain(bh);
  if(bh&&!NOANS.test(bt)){lastQA={ms:nowMs,text:text,answer:bt.slice(0,600)};show(chat,slot,bh+meta(j),ctx);return}
  if(res.kind!=='records_question'){slot.text='Ищу в интернете';ctx.render();return webTurn(chat,text,ctx,slot,at,t)}
  show(chat,slot,(bh||'<p>Не нашёл ответа.</p>')+meta(j),ctx);return;
 }
 (res.commands||[]).forEach(function(c){
  if(c.op==='ask'){ask=c;return}
  if(c.op==='add'&&c.product){h+=write(chat,c,t);wrote=true}
  else if(c.op==='change'){h+=change(chat,c,t);wrote=true}
  else if(c.op==='delete'){var f=remove(c.target);if(f){h+='<p>Удалил «'+esc(nameOf(f.item))+'».</p>';wrote=true}}
 });
 /* ответ — начало вопроса («Какие орешки?» при вопросе «Какие орешки? Это миндаль?») — не повторяем */
 var sameQ=function(a,q){a=plain(a).toLowerCase().replace(/[\s.!?…]+$/,'');q=plain(q).toLowerCase();return !!a&&q.indexOf(a)===0};
 if(res.reply&&!(ask&&sameQ(res.reply,ask.question))&&!wrote)h+='<p>'+esc(res.reply)+'</p>';
 if(ask){
  var key='a'+(++askSeq);asks[key]=ask;
  h+='<p>'+esc(ask.question)+'</p>'+(ask.options&&ask.options.length?buttons(ask.options,key):'');
  if(ask.guard!=='old_record')pending=ask.question+(ask.options?' ('+ask.options.join(' / ')+')':'');
 }
 if(!h)h='<p>Ничего не записал.</p>';
 show(chat,slot,h+meta(j),ctx);
}
var CTX=null;
document.addEventListener('submit',async function(e){
 var f=e.target.closest&&e.target.closest('[data-haiku-login]');if(!f)return;
 e.preventDefault();e.stopPropagation();
 var b=f.querySelector('button');b.disabled=true;b.textContent='Вхожу…';
 try{own=await grant('password',{email:f.e.value.trim(),password:f.p.value})}
 catch(err){b.disabled=false;b.textContent='Войти для Amurio';
  var n=f.querySelector('.mlHint')||f.appendChild(Object.assign(document.createElement('p'),{className:'mlHint'}));n.textContent=err.message;return}
 f.p.value='';
 var chat=D;chat.msgs.push({id:'b'+(++chat.seq),who:'bot',kind:'reply',html:'<p>Вошёл. Amurio на связи.</p>'});preloadVoice();
 CTX=CTX||DEF();CTX.render();
 if(waiting){var w=waiting;waiting=null;turn(chat,w.text,CTX,w.m)}
},true);
document.addEventListener('click',function(e){
 var b=e.target.closest&&e.target.closest('[data-haiku-ask]');if(!b||!CTX)return;
 e.preventDefault();e.stopPropagation();
 var ask=asks[b.getAttribute('data-haiku-ask')],opt=ask&&ask.options[+b.getAttribute('data-haiku-opt')];if(!ask||!opt)return;
 delete asks[b.getAttribute('data-haiku-ask')];
 var chat=D,mo={id:'m'+(++chat.seq),who:'me',kind:'text',text:opt};chat.msgs.push(mo);
 if(ask.guard==='old_record'){
  pending=null;
  var yes=opt==='Удалить'||opt==='Заменить',h;
  if(!yes)h='<p>Оставил как было.</p>';
  else if(ask.change)h=change(chat,Object.assign({},ask.change,{target:ask.target}),localNow());
  else{var f=remove(ask.target);h=f?'<p>Удалил «'+esc(nameOf(f.item))+'».</p>':'<p>Запись уже убрана.</p>'}
  chat.msgs.push({id:'b'+(++chat.seq),who:'bot',kind:'reply',html:h});CTX.render();return;
 }
 turn(chat,opt,CTX,mo);
},true);
/* приветствия и простые реплики (словарь small_talk, Meal 34.64): фраза целиком из таких слов — отвечают правила бота, Haiku не зовём */
var TALK=null;
function isTalk(t){
 var T=((window.HappyMealSpeechData||{}).small_talk)||null;if(!T||!T.groups)return false;
 if(!TALK){var all=[];T.groups.forEach(function(g){g.words.forEach(function(w){all.push(w.toLowerCase().replace(/ё/g,'е'))})});
  all.sort(function(a,b){return b.length-a.length});
  TALK={one:new RegExp('^[\\s,.!?…;:—-]*('+all.map(function(w){return w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/ /g,'\\s+')}).join('|')+')(?=[\\s,.!?…;:—-]|$)'),
   fill:T.fillers?new RegExp(T.fillers):null,ack:T.ack&&T.ack.words?new RegExp(T.ack.words):null}}
 var s=String(t||'').toLowerCase().replace(/ё/g,'е').trim(),seen=0,mm;
 if(TALK.ack&&TALK.ack.test(s.replace(/[\s,!?.…]+$/,'')))return !pending;
 while(/[а-яa-z]/.test(s)){
  mm=TALK.one.exec(s);if(mm){seen++;s=s.slice(mm[0].length);continue}
  var fw=/^[\s,.!?…;:—-]*([а-яa-z]+)/.exec(s);if(fw&&TALK.fill&&TALK.fill.test(fw[1])){s=s.slice(fw[0].length);continue}
  return false}
 return seen>0;
}
function talkTurn(chat,m,ctx){
 var h='';try{h=ctx.respond(m)||''}catch(e){h=''}
 if(!h)return false;
 NOTE=[];var slot={id:'b'+(++chat.seq),who:'bot',kind:'typing',text:''};chat.msgs.push(slot);chat.busy++;
 show(chat,slot,h,ctx);return true;
}
/* сначала правила бота (06.12.2026, «да» Астамура): фразу, которую правила записывают целиком и без вопроса, пишут они — бесплатно и по каталогам
   приложения («орешки со сгущёнкой» → «Орешки с варёной сгущёнкой»). Ждёт ответа вопрос правил — отвечают они же. Haiku — только для остального. */
function rulesOwn(chat,m){
 if(pending||!m||typeof m.text!=='string'||!m.text.trim())return false;
 var S=MealBot.state(chat);if(S.ask||(S.pend&&S.pend.length))return true;
 var r=null;try{r=MealBot.probe({id:m.id,who:'me',kind:'text',text:m.text,eaten:m.eaten})}catch(e){r=null}
 return !!(r&&r.clean&&r.n>0&&!r.miss);   // всё понято: есть запись, нет вопроса и нет «В базе нет: …»
}
function rulesTurn(chat,m,ctx){
 var t=localNow(),today=t.slice(0,10),before=allIds(),h='';
 NOTE=[];try{h=ctx.respond(m)||''}catch(e){h=''}
 if(!h)return false;
 var after=allIds();Object.keys(after).forEach(function(id){if(!before[id]){ADDED[id]=t;(ADDED.__days=ADDED.__days||{})[after[id]]=1;
  var f=findItem(id);if(f)NOTE.push('Записал: '+nameOf(f.item)+(f.item.q!=null?' '+f.item.q+' '+(f.item.u||''):'')+(f.item.t?' в '+f.item.t:'')+(f.date!==today?' ('+f.date+')':''))}});
 prev={ms:Date.parse(t+'Z'),text:m.text};
 var slot={id:'b'+(++chat.seq),who:'bot',kind:'typing',text:''};chat.msgs.push(slot);chat.busy++;
 show(chat,slot,h+'<p class="mlHint">Правила бота · без Haiku · $0</p>',ctx);return true;
}
/* «Я съел.» без продолжения — человек замолчал на полуслове, распознавание отдало кусок (06.12.2026): переспросить без Haiku */
function halfTurn(chat,m,ctx){
 if(pending||!/^[\s,]*(?:я\s+)?(?:с?ъел[аи]?|поел[аи]?|с?кушал[аи]?|выпил[аи]?|пил[аи]?|запиши)[\s.,!…]*$/i.test(String(m.text||'')))return false;
 NOTE=[];var slot={id:'b'+(++chat.seq),who:'bot',kind:'typing',text:''};chat.msgs.push(slot);chat.busy++;
 show(chat,slot,'<p>Что именно?</p>',ctx);return true;
}
window.HaikuChat={take:function(chat,m,ctx){if(chat.kind!=='meal'||!MealBot.on())return false;CTX=ctx;if(voiceCmd(m.text||'')){ctx.render();return true}if(isTalk(m.text)&&talkTurn(chat,m,ctx))return true;if(halfTurn(chat,m,ctx))return true;if(rulesOwn(chat,m)&&rulesTurn(chat,m,ctx))return true;turn(chat,m.text,ctx,m);return true}};
})();
