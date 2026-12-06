/* Пробная копия Meal с Haiku в чате (scripts/lab/build-app-lab.py --site-trial --haiku). Только в пробной копии, в выпуски не попадает.
 *
 * Микрофон и ввод текста используют один обработчик. Дежурные реплики берутся из словаря Meal, остальные разбирает meal-bot-model.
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
 * или две паузы подряд без слов — разговор выключается. Готовые MP3 играют со страницы. Для произвольной озвучки Google используется сервер.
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
function loginHTML(){return '<p>Haiku не видит входа в Meal в этом браузере. Войди здесь — это вход только для Haiku: он живёт, пока открыта страница, записи остаются в придуманном дневнике.</p>'+
 '<form data-haiku-login><input class="happy-input" type="email" name="e" autocomplete="username" placeholder="Почта" required> '+
 '<input class="happy-input" type="password" name="p" autocomplete="current-password" placeholder="Пароль" required> '+
 '<div class="mbChips"><button type="submit" class="chip">Войти для Haiku</button></div></form>'+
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
 remove(c.target);
 return '<p>Убрал «'+esc(nameOf(x))+'»'+(x.t?' из '+esc(x.t):'')+'.</p>'+write(chat,merged,t);
}
function meta(j){return '<p class="mlHint">Haiku · '+(j.ms_model?num((j.ms_model/1000).toFixed(1))+' с':'?')+' · $'+(j.cost_usd||0).toFixed(5)+(j.guarded?' · замок 5 минут':'')+' · за сессию $'+spent.toFixed(4)+'</p>'}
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
  '<p class="mlHint">'+(j.searches?'В базе ответа нет — нашла в интернете':'Ответ без источника: Haiku не искала, в базу знаний не берём, вопрос записан как пробел')+' · '+num(((j.ms_model||0)/1000).toFixed(1))+' с · $'+(j.cost_usd||0).toFixed(4)+
  ' · поисков сегодня '+(j.used_today||0)+' из '+(j.limit||30)+(j.logged===false?' · в журнал не записалось':'')+'</p>',ctx);
}
/* журнал разговоров: что копия в итоге показала (текст ответа без кнопок и подписи) */
function outcome(tr,html,notes){
 var d=document.createElement('div');d.innerHTML=html;
 d.querySelectorAll('.mlHint,button,form').forEach(function(x){x.remove()});
 var t=(notes.length?notes.join('; ')+(plain(d.innerHTML)?' · ':''):'')+plain(d.innerHTML);
 t=t.slice(0,1200)||'(пусто)';
 try{pass.fetch(FN,{method:'POST',headers:hdr(tr.at),
  body:JSON.stringify({mode:'outcome',id:tr.id,text:t,now:localNow()})}).catch(function(){})}catch(e){}
}
function show(chat,slot,html,ctx){
 chat.busy--;
 var i=chat.msgs.indexOf(slot);if(i<0)return;
 chat.msgs[i]={id:slot.id,who:'bot',kind:'reply',html:html};
 if(slot.turn)outcome(slot.turn,html,slot.notes||[]);
 if(chat===D)ctx.render();
 if(talk&&chat===D){
  var reply=spoken(html);
  speakThen(slot.speech||(claimsConfirmation(reply)?'Проверь запись в дневнике.':reply),listen);
 }
}
/* ── разговор голосом ── */
var SR=window.SpeechRecognition||window.webkitSpeechRecognition, talk=false, rec=null, quiet=0, btn=null;
function claimsConfirmation(text){
 return /(?:^|[.!?]\s*)(?:(?:да|готово)[,.!]?\s+)?(?:я\s+)?(?:записан[оаы]?|записал[аи]?|сохранено|сохранил[аи]?|добавлено|добавил[аи]?)(?=$|[^а-яё])/i.test(String(text||'').trim());
}
function spoken(html){
 var d=document.createElement('div');d.innerHTML=html;
 d.querySelectorAll('.mlHint,.mbChips,button').forEach(function(x){x.remove()});
 var t=plain(d.innerHTML);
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
 if(ttsMode()==='google')return 'Голос Amurio — '+googleVoice()+'.';
 var cur=ruVoice();
 return cur?'Голос телефона — '+cur.name+'.':'Используется голос телефона.';
}
if(window.speechSynthesis&&'onvoiceschanged' in speechSynthesis)try{speechSynthesis.addEventListener('voiceschanged',function(){})}catch(e){}
/* кто читает вслух: голос телефона (бесплатно) или Google Chirp 3 HD через функцию (ключ только на сервере) */
function ttsMode(){try{return localStorage.getItem('meal-haiku-tts')==='phone'?'phone':'google'}catch(e){return 'google'}}   // по умолчанию Google (Астамур 06.12: «намного лучше» голоса телефона); копия без памяти браузера — иначе выбор терялся бы при каждой загрузке
var voices=['Charon','Wavenet-B'];
function googleVoice(){try{return localStorage.getItem('meal-haiku-google-voice')==='Wavenet-B'?'Wavenet-B':'Charon'}catch(e){return 'Charon'}}
function setTts(m,voice){
 try{localStorage.setItem('meal-haiku-tts',m);if(voice)localStorage.setItem('meal-haiku-google-voice',voice)}catch(e){}
 if(vbtn)vbtn.textContent='Голос: '+(m==='phone'?'телефон':googleVoice());
}
var AUD=null,gWarn=false,vbtn=null;
function unlockAudio(){   // iOS даёт играть звук только после касания: заводим один плеер прямо в нажатии
 try{if(!AUD){AUD=new Audio();AUD.preload='auto'}AUD.muted=true;AUD.src='data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';var p=AUD.play();if(p&&p.catch)p.catch(function(){})}catch(e){}
}
function speakThen(text,next){
 if(!text){next&&next();return}
 if(ttsMode()==='google'){googleSay(text,next);return}
 phoneSay(text,next);
}
// В пакет попадают только готовые MP3. Один и тот же файл служит для ответа и пробы голоса.
var SAID=new Map(), savedReply='Записано.', listenReply='Да, слушаю.';
function clipId(text){
 if(text===listenReply)return 'listen';
 if(text===savedReply)return 'saved';
 var t=(window.HappyMealSpeechData||{}).small_talk;
 if(!t)return '';
 if(text===t.ask)return 'ask';
 if(t.ack&&text===t.ack.reply)return 'ack';
 var group=t.groups.find(function(g){return ['greet','thanks','bye','how'].includes(g.id)&&text===g.reply+(g.ask?' '+t.ask:'')});
 return group?group.id:'';
}
function packed(voice,id){return ((window.HaikuVoiceClips||{})[voice]||{})[id]||''}
var playback=0,playTimer,packWarn=false;
function stopAudio(){
 playback++;clearTimeout(playTimer);
 if(AUD){AUD.onended=AUD.onerror=null;AUD.pause()}
}
function playMp3(base64,next,failed){
 stopAudio();var run=playback;
 function end(cb){if(playback!==run)return;stopAudio();if(cb)cb()}
 if(!AUD)AUD=new Audio();
 AUD.muted=false;AUD.onended=function(){end(next)};AUD.onerror=function(){end(failed)};
 AUD.src='data:audio/mpeg;base64,'+base64;
 playTimer=setTimeout(function(){end(next)},30000);
 try{var play=AUD.play();if(play)play.catch(function(){end(failed)})}catch(e){end(failed)}
}
async function googleSay(text,next){
 var voice=googleVoice(),id=clipId(text),key=voice+'|'+text;
 var audio=packed(voice,id)||SAID.get(key);
 function phone(){phoneSay(text,next)}
 if(id&&!audio){
  if(!packWarn){packWarn=true;note('Для этой реплики пока используется голос телефона.')}
  phone();return;
 }
 var run=playback;
 if(!audio){
  try{
   var at=await token();
   var r=await pass.fetch(FN,{method:'POST',headers:hdr(at),body:JSON.stringify({mode:'tts',text:text,voice:voice,now:localNow()})});
   var j=await r.json();
   if(j.voice===voice)audio=j.audio;
   if(audio&&text.length<=40)SAID.set(key,audio);
  }catch(e){}
 }
 if(run!==playback)return;
 if(audio){playMp3(audio,next,phone);return}
 if(!gWarn){gWarn=true;note('Голос Google недоступен. Читаю голосом телефона.')}
 phone();
}
function phoneSay(text,next){
 if(!window.speechSynthesis){next&&next();return}
 try{if(speechSynthesis.speaking||speechSynthesis.pending)speechSynthesis.cancel()}catch(e){}   // cancel прямо перед speak на iOS иногда глушит фразу
 var u=new SpeechSynthesisUtterance(text),done=false,started=false;u.lang='ru-RU';var v=ruVoice();if(v)u.voice=v;
 var fin=function(){if(done)return;done=true;next&&next()};
 u.onstart=function(){started=true;heard=true};
 u.onend=fin;u.onerror=fin;setTimeout(fin,Math.min(20000,1500+text.length*90));   // iOS иногда не присылает onend
 setTimeout(function(){if(!started&&!heard&&talk)note('Не слышно голоса? Проверь беззвучный режим (переключатель сбоку iPhone) и громкость. Голос — это озвучка самого телефона, не Haiku.')},3000);
 try{speechSynthesis.speak(u)}catch(e){fin()}
}
function note(t){D.msgs.push({id:'b'+(++D.seq),who:'bot',kind:'reply',html:'<p class="mlHint">'+esc(t)+'</p>'});(CTX||DEF()).render()}
var NOSR='Распознавание речи в этом окне недоступно. На iPhone открой amurio.app/try/meal-haiku/ в Safari (не с иконки на экране «Домой») и проверь, что включена Диктовка: Настройки → Основные → Клавиатура → Диктовка.';
function setTalk(on,msg){
 talk=on;quiet=0;resumeListening=false;
 if(btn)btn.textContent=on?'Стоп':'Голосом';
 if(!on){stopAudio();try{rec&&rec.abort()}catch(e){}rec=null;try{speechSynthesis.cancel()}catch(e){}if(msg)note(msg)}
}
var resumeListening=false;
function listen(){
 if(!talk)return;
 if(rec){resumeListening=true;return}
 resumeListening=false;
 if(!SR){setTalk(false,NOSR);return}
 var r=new SR(),got=false;rec=r;r.lang='ru-RU';r.interimResults=false;r.maxAlternatives=1;
 if(btn)btn.textContent='Слушаю… Стоп';
 r.onresult=function(e){
  var t=String(e.results[0][0].transcript||'').trim();if(!t)return;got=true;quiet=0;
  if(/^(хватит|стоп|выключи|закончим)[.!?…]*$/i.test(t)){rec=null;setTalk(false,'Разговор голосом выключен.');return}
  if(btn)btn.textContent='Стоп';
  var chat=D,m={id:'m'+(++chat.seq),who:'me',kind:'text',text:t,voice:true};chat.msgs.push(m);
  CTX=CTX||DEF();dispatch(chat,m,CTX);
 };
 r.onerror=function(e){var c=e&&e.error;
  if(c==='not-allowed')setTalk(false,'Нет доступа к микрофону: разреши его для amurio.app (Safari → значок «аА» в адресной строке → Настройки веб-сайта → Микрофон).');
  else if(c==='service-not-allowed')setTalk(false,NOSR);
  else if(c==='audio-capture')setTalk(false,'Микрофон занят или не найден.')};
 r.onend=function(){if(rec!==r)return;rec=null;if(!talk)return;if(got){if(resumeListening){resumeListening=false;listen()}return}if(++quiet>=2)setTalk(false,'Разговор голосом выключен: две паузы без слов.');else listen()};
 try{r.start()}catch(e){rec=null;setTalk(false,'Не получилось включить микрофон.')}
}
/* команды голоса — и голосом, и текстом в чате */
function voiceCmd(t){
 var next=talk?listen:null;
 t=String(t||'').trim().toLowerCase().replace(/[,.!?…]+$/,'').trim();
 if(/^(?:голос[а-яё]*\s+(?:гугл|google)|(?:гугл|google)[а-яё]*\s+голос)$/i.test(t)){setTts('google');note('Читаю голосом Google.');speakThen(listenReply,next);return true}
 if(/^(?:голос[а-яё]*\s+телефона|телефонн[а-яё]*\s+голос)$/i.test(t)){setTts('phone');note('Читаю голосом телефона.');speakThen('Теперь так звучит голос телефона.',next);return true}
 if(/^(?:друг[а-яё]*|смени[а-яё]*|поменя[а-яё]*)\s+голос$/i.test(t)){
  var other=googleVoice()===voices[0]?voices[1]:voices[0];
  setTts('google',other);note('Выбран голос '+other+'.');
  var sample=packed(other,'listen')||packed(other,'preview');
  if(sample)playMp3(sample,next,next);else if(next)next();
  return true}
 return false;
}
function DEF(){return {render:renderChat,respond:respond}}
/* начать разговор — только прямо из нажатия: iOS разрешает голос и микрофон лишь от касания */
function startTalk(){
 if(talk){setTalk(false,'Разговор голосом выключен.');return}
 CTX=CTX||DEF();
 if(!SR){note(NOSR);return}
 setTalk(true);unlockAudio();
 note('Разговор голосом: говори, я отвечу вслух и снова послушаю. «Хватит» — выключить. '+voiceNote());
 if(ttsMode()==='google')googleSay(listenReply,listen);   // в режиме Google и приветствие голосом Google (Астамуру голос телефона здесь «звучит стрёмно», 06.12): плеер уже открыт нажатием
 else phoneSay('Слушаю.',listen);   // первая фраза — голосом телефона прямо в нажатии
}
function addButton(){
 var clear=document.getElementById('chatClear');if(!clear||btn)return;
 btn=document.createElement('button');btn.type='button';btn.className='mini';btn.id='haikuTalk';btn.textContent='Голосом';
 btn.addEventListener('click',startTalk);
 clear.insertAdjacentElement('afterend',btn);
 vbtn=document.createElement('button');vbtn.type='button';vbtn.className='mini';vbtn.id='haikuVoice';setTts(ttsMode());
 vbtn.setAttribute('aria-haspopup','dialog');
 vbtn.addEventListener('click',openVoices);
 btn.insertAdjacentElement('afterend',vbtn);
 /* большая кнопка с микрофоном в открытом чате — тоже разговор голосом с Haiku (в Meal она ставит курсор для диктовки клавиатуры) */
 if(typeof window.startRec==='function'){var orig=window.startRec;window.startRec=function(){if(window.MealBot&&MealBot.on&&MealBot.on()&&D&&D.kind==='meal')startTalk();else orig()}}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',addButton);else addButton();
function openVoices(){
 if(talk)setTalk(false);
 var dialog=jrPerSheet('Голос Amurio','');
 function finish(){stopAudio();jrPerSheetClose();vbtn.focus()}
 voices.concat('телефон').forEach(function(name){
  var row=document.createElement('p');row.className='happy-actions';
  var select=document.createElement('button');select.type='button';select.className='happy-button';
  var selected=ttsMode()==='phone'?name==='телефон':name===googleVoice();
  select.textContent=(selected?'✓ ':'')+(name==='телефон'?'Голос телефона':name);
  select.setAttribute('aria-pressed',String(selected));
  select.onclick=function(){setTts(name==='телефон'?'phone':'google',name==='телефон'?null:name);finish()};
  row.appendChild(select);
  if(name!=='телефон'){
   var sample=packed(name,'listen')||packed(name,'preview');
   if(sample){
    var play=document.createElement('button');play.type='button';play.className='mini';
    play.textContent='▶';play.setAttribute('aria-label','Послушать '+name);
    play.onclick=function(){playMp3(sample,null,function(){note('Не удалось воспроизвести образец '+name+'.')})};row.appendChild(play);
   }else{
    var link=document.createElement('a');link.textContent='Образец Google ↗';link.target='_blank';link.rel='noopener';
    var code=name==='Charon'?'ru-RU-Chirp3-HD-Charon':'ru-RU-Wavenet-B';
    link.href='https://docs.cloud.google.com/text-to-speech/docs/list-voices-and-types#list_of_all_supported_languages:~:text='+code;
    link.setAttribute('aria-label','Послушать '+name+' в каталоге Google');row.appendChild(link);
   }
  }
  dialog.appendChild(row);
 });
 var close=document.createElement('button');close.type='button';close.className='mini';close.textContent='Закрыть';
 close.onclick=function(){finish()};dialog.appendChild(close);
 close.focus();
}
async function turn(chat,text,ctx,m){
 var slot={id:'b'+(++chat.seq),who:'bot',kind:'typing',text:'Haiku думает'};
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
 if(j.http!==200||!j.result){show(chat,slot,'<p>Haiku не ответила ('+esc(j.error||'нет связи')+'). Попробуй ещё раз.</p>',ctx);return}
 pending=null;prev={ms:nowMs,text:text};count++;spent+=j.cost_usd||0;
 NOTE=[];if(j.turn_id)slot.turn={id:j.turn_id,at:at};
 var res=j.result,h='',ask=null,wrote=false,allAdded=true;
 var before=allIds();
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
  if(c.op==='add'){
   var notesBefore=NOTE.length;
   if(c.product){h+=write(chat,c,t);wrote=true}
   if(NOTE.length===notesBefore)allAdded=false;
  }
  else if(c.op==='change'){h+=change(chat,c,t);wrote=true}
  else if(c.op==='delete'){var f=remove(c.target);if(f){h+='<p>Удалил «'+esc(nameOf(f.item))+'».</p>';wrote=true}}
 });
 // Подтверждение записи выдаёт приложение после записи на устройство.
 var claimsSave=claimsConfirmation(res.reply);
 if(res.reply&&!(ask&&res.reply===ask.question)&&!wrote&&!claimsSave)h+='<p>'+esc(res.reply)+'</p>';
 if(ask){
  var key='a'+(++askSeq);asks[key]=ask;
  h+='<p>'+esc(ask.question)+'</p>'+(ask.options&&ask.options.length?buttons(ask.options,key):'');
  if(ask.guard!=='old_record')pending=ask.question+(ask.options?' ('+ask.options.join(' / ')+')':'');
 }
 slot.notes=NOTE.slice();NOTE=[];
 var added=Object.keys(allIds()).filter(function(id){return !before[id]});
 if(added.length||slot.notes.length){
  var ok=false;
  try{ok=MealData.signedIn()&&!MealData.outdated()&&saveNow()&&await MealData.written()}catch(e){}
  if(!ok){
   slot.notes=[];show(chat,slot,'<p>Не удалось подтвердить сохранение на телефоне. Проверь дневник.</p>'+meta(j),ctx);return;
  }
  var state=MealBot.state(chat);
  if(allAdded&&added.length&&added.every(findItem)&&!ask&&!state.ask&&!state.pend.length&&!state.offer&&!/[?]/.test(spoken(h)))slot.speech=savedReply;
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
 catch(err){b.disabled=false;b.textContent='Войти для Haiku';
  var n=f.querySelector('.mlHint')||f.appendChild(Object.assign(document.createElement('p'),{className:'mlHint'}));n.textContent=err.message;return}
 f.p.value='';
 var chat=D;chat.msgs.push({id:'b'+(++chat.seq),who:'bot',kind:'reply',html:'<p>Вошёл. Haiku на связи.</p>'});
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
 while(/[^\s,.!?…;:—-]/.test(s)){
  mm=TALK.one.exec(s);if(mm){seen++;s=s.slice(mm[0].length);continue}
  var fw=/^[\s,.!?…;:—-]*([а-яa-z]+)/.exec(s);if(fw&&TALK.fill&&TALK.fill.test(fw[1])){s=s.slice(fw[0].length);continue}
  return false}
 return seen>0;
}
function talkTurn(chat,m,ctx,h){
 if(!h)try{h=ctx.respond(m)||''}catch(e){h=''}
 if(!h)return false;
 NOTE=[];var slot={id:'b'+(++chat.seq),who:'bot',kind:'typing',text:''};chat.msgs.push(slot);chat.busy++;
 show(chat,slot,h,ctx);return true;
}
function dispatch(chat,m,ctx){
 if(voiceCmd(m.text||'')){ctx.render();return}
 var data=window.HappyMealSpeechData;
 var command=data&&data.speech_fixes&&data.speech_fixes.find(function(rule){return rule.id==='sf_zapishi_edu'});
 var text=String(m.text||'').trim().toLowerCase().replace(/[,.!?…]+$/,'').trim();
 var state=MealBot.state(chat);
 if(!pending&&!state.ask&&!state.pend.length&&!state.offer&&command&&text&&text.replace(new RegExp(command.match),'').trim()===''){
  talkTurn(chat,m,ctx,'<p>'+esc(data.small_talk.ask)+'</p>');return;
 }
 if(isTalk(m.text)&&talkTurn(chat,m,ctx))return;
 turn(chat,m.text,ctx,m);
}
window.HaikuChat={take:function(chat,m,ctx){
 if(chat.kind!=='meal'||!MealBot.on())return false;
 CTX=ctx;dispatch(chat,m,ctx);return true;
}};
})();
