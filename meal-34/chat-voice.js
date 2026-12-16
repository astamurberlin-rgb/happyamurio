/* Meal 34 · разговор голосом в чате «Что съел» — бесплатно, на средствах телефона (Астамур 08.12.2026, пачка 2 переноса из копии Amurio).
   Микрофон в открытом чате: «Слушаю…» → живой текст по ходу речи → фраза уходит боту как обычное сообщение → ответ вслух голосом
   телефона (меры словами: «150 граммов») → снова «Слушаю…». «Стоп», «хватит» или две паузы без слов — разговор выключен.
   16.12.2026: «Слушаю…» и «тук» — когда микрофон уже слышит; пауза в середине фразы её не обрывает (ждём 2 с тишины).
   Распознавание — Safari (webkitSpeechRecognition), голос — speechSynthesis; ни Google, ни моделей, расходов нет.
   Где телефон распознавание не даёт (с иконки «Домой» iOS может отказать), микрофон работает как раньше: курсор в поле,
   говорить через микрофон клавиатуры. Отказ запоминается на устройстве, следующее нажатие сразу ставит курсор. */
(function(){
'use strict';
var SR=window.SpeechRecognition||window.webkitSpeechRecognition;
if(!SR||typeof window.startRec!=='function') return;
var NOSR_KEY='meal-voice-nosr', talk=false, rec=null, quiet=0, live=null, heard=false;
function noSR(){ try{ return localStorage.getItem(NOSR_KEY)==='1' }catch(e){ return false } }
function markNoSR(){ try{ localStorage.setItem(NOSR_KEY,'1') }catch(e){} }
function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c] }) }
function render(){ try{ renderChat() }catch(e){} }
function note(t){ D.msgs.push({id:'b'+(++D.seq),who:'bot',kind:'reply',html:'<p class="mlHint">'+esc(t)+'</p>'}); render() }
function mealChat(){ return typeof MealBot!=='undefined'&&MealBot.on()&&typeof D!=='undefined'&&D&&D.kind==='meal' }

/* ── голос телефона ── */
function ruVoices(){ try{ return speechSynthesis.getVoices().filter(function(x){ return /^ru/i.test(x.lang) }) }catch(e){ return [] } }
function rank(x){ return /premium|высок/i.test(x.name)?2:/enhanced|улучш/i.test(x.name)?1:0 }
function ruVoice(){
  var v=ruVoices(), want=null; try{ want=localStorage.getItem('meal-voice-name') }catch(e){}
  for(var i=0;i<v.length;i++) if(v[i].name===want) return v[i];
  return v.slice().sort(function(a,b){ return rank(b)-rank(a) })[0]||null;
}
/* меры словами: голос читал «150 г» как «150 года» (Астамур 06.12.2026) */
var UNITS={'г':['грамм','грамма','граммов'],'гр':['грамм','грамма','граммов'],'кг':['килограмм','килограмма','килограммов'],'мл':['миллилитр','миллилитра','миллилитров'],
  'л':['литр','литра','литров'],'ккал':['килокалория','килокалории','килокалорий'],'шт':['штука','штуки','штук'],'%':['процент','процента','процентов'],
  'чл':['чайная ложка','чайные ложки','чайных ложек'],'стл':['столовая ложка','столовые ложки','столовых ложек']};
function unitWord(n,u){ var f=UNITS[u]; if(/[.,]/.test(n)) return u==='шт'?'штуки':u==='чл'?'чайной ложки':u==='стл'?'столовой ложки':f[1];
  var k=+n%100, d=k%10; return k>10&&k<20?f[2]:d===1?f[0]:d>=2&&d<=4?f[1]:f[2] }
function sayUnits(t){ return String(t).replace(/(\d+(?:[.,]\d+)?)\s*(ккал|кг|мл|гр|г|л|шт|%|ч\.\s?л\.?|ст\.\s?л\.?)(?=[\s.,;:!?)]|$)/g,function(a,n,u){ return n+' '+unitWord(n,u.replace(/[.\s]/g,'')) }) }
function spoken(html){
  var d=document.createElement('div'); d.innerHTML=html;
  d.querySelectorAll('.mlHint,.mbChips,button,script,style').forEach(function(x){ x.remove() });
  var t=d.textContent.replace(/\s+/g,' ').trim();
  if(!t&&/data-food-receipt/.test(html)) t='Записал.';
  return t.slice(0,320);
}
function say(text,next){
  if(!text||!window.speechSynthesis){ next&&next(); return }
  text=sayUnits(text); stage('Отвечаю…');
  try{ if(speechSynthesis.speaking||speechSynthesis.pending) speechSynthesis.cancel() }catch(e){}
  var u=new SpeechSynthesisUtterance(text), done=false, started=false; u.lang='ru-RU'; var v=ruVoice(); if(v) u.voice=v;
  var fin=function(){ if(done) return; done=true; next&&next() };
  u.onstart=function(){ started=true; heard=true };
  u.onend=fin; u.onerror=fin; setTimeout(fin,Math.min(20000,1500+text.length*90));   // iOS иногда не присылает onend
  setTimeout(function(){ if(!started&&!heard&&talk) note('Не слышно ответа? Проверь беззвучный режим (переключатель сбоку iPhone) и громкость.') },3000);
  try{ speechSynthesis.speak(u) }catch(e){ fin() }
}

/* ── полоса «Слушаю…» и кнопка «Стоп» (вёрстка уже есть в чате: .mlRec, body.rec) ── */
function stage(t){ var s=document.querySelector('.mlRec span:not(.mlBars)'); if(s) s.textContent=t }
function waveOn(on){ var b=document.querySelector('.mlRec .mlBars'); if(b) b.classList.toggle('quiet',!on) }
function recUI(on){
  document.body.classList.toggle('rec',on); window.REC=on?1:null;
  var timer=document.getElementById('mlRecT'); if(timer) timer.style.display=on?'none':'';
  if(on){ stage('Секунду…'); waveOn(false) }
  try{ syncInput(true) }catch(e){}
}
function liveSet(t){ t=String(t||'').trim(); if(!t) return;
  if(!live){ live={id:'m'+(++D.seq),who:'me',kind:'voice',text:t,live:true}; D.msgs.push(live) } else live.text=t;
  render() }
function liveDrop(){ if(!live) return; var k=D.msgs.indexOf(live); if(k>=0) D.msgs.splice(k,1); live=null }
function setTalk(on,msg){
  talk=on; quiet=0; pend=''; recUI(on);
  if(!on){ var r=rec; rec=null; try{ r&&r.abort() }catch(e){} liveDrop(); try{ speechSynthesis.cancel() }catch(e){} render(); if(msg) note(msg) }
}
/* распознавание недоступно: дальше микрофон ставит курсор, говорить — микрофоном клавиатуры */
function fallback(){
  markNoSR(); setTalk(false,'Здесь телефон не даёт распознавать речь. Нажми на поле ввода и говори через микрофон клавиатуры — я пойму так же.');
}

/* ── сигнал «можно говорить» (16.12.2026, Астамур: «включается поздно, первое слово теряется»):
   «Слушаю…» и короткий «тук» — только когда микрофон уже слышит (audiostart), а не в момент нажатия. ── */
var AC=null;
function tone(){ try{ if(!AC){ var C=window.AudioContext||window.webkitAudioContext; if(!C) return; AC=new C() }
  try{ AC.resume() }catch(e){}
  var o=AC.createOscillator(), g=AC.createGain(), t=AC.currentTime; o.frequency.value=880; o.type='sine';
  g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(0.18,t+0.01); g.gain.exponentialRampToValueAtTime(0.0001,t+0.09);
  o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t+0.1) }catch(e){} }
/* ── слушать одну фразу ──
   Пауза в середине фразы её не обрывает (16.12.2026): Safari заканчивает распознавание на первой паузе — тогда слушаем дальше
   ещё до TAIL мс; заговорил снова — слова приклеиваются к фразе, промолчал — фраза уходит боту целиком. */
var TAIL=2000, pend='';
function joinText(a,b){ a=String(a||'').trim(); b=String(b||'').trim(); return !a?b:!b?a:a+' '+b }
function listen(tail){
  if(!talk||rec) return;
  var r, got='', fin=false, ready=false, timer=null;
  var flush=function(){ if(timer){ clearTimeout(timer); timer=null } var t=tail?pend:''; pend=''; if(t){ heardText(t); return true } return false };   // распознанное в хвосте не теряем
  try{ r=new SR() }catch(e){ if(flush()) return; fallback(); return }
  rec=r; r.lang='ru-RU'; r.interimResults=true; r.continuous=false; r.maxAlternatives=1;
  var markReady=function(){ if(ready||rec!==r) return; ready=true; if(!tail){ stage('Слушаю…'); tone() } };
  if(!tail){ stage('Секунду…'); waveOn(false) }
  r.onaudiostart=markReady;
  setTimeout(markReady,1200);   // браузер без audiostart — всё равно показать «Слушаю…»
  if(tail) timer=setTimeout(function(){ if(rec!==r||got) return; rec=null; try{ r.abort() }catch(e){} var t=pend; pend=''; if(t) heardText(t); else listen() },TAIL);
  r.onspeechstart=function(){ if(rec===r){ markReady(); waveOn(true) } };
  r.onresult=function(e){ if(rec!==r) return; var t=''; fin=false;
    for(var i=0;i<e.results.length;i++){ t+=e.results[i][0].transcript; if(e.results[i].isFinal) fin=true }
    got=t.trim(); if(got){ if(timer){ clearTimeout(timer); timer=null } liveSet(joinText(pend,got)) } };
  r.onerror=function(e){ if(rec!==r) return; var c=e&&e.error;
    if(c==='service-not-allowed'){ rec=null; if(flush()) return; fallback() }
    else if(c==='not-allowed'){ rec=null; if(flush()) return; setTalk(false,'Нет доступа к микрофону. Разреши его для этого сайта: Safari → «аА» в адресной строке → Настройки веб-сайта → Микрофон.') }
    else if(c==='audio-capture'){ rec=null; if(flush()) return; setTalk(false,'Микрофон занят или не найден.') } };
  r.onend=function(){ if(rec!==r) return; rec=null; if(timer){ clearTimeout(timer); timer=null } if(!talk) return;
    if(got){ pend=joinText(pend,got); listen(true); return }          // фраза могла не кончиться — слушаем хвост
    if(pend){ var t=pend; pend=''; heardText(t); return }
    if(++quiet>=2) setTalk(false,'Разговор голосом выключен: две паузы без слов.'); else listen() };
  try{ r.start() }catch(e){ rec=null; if(flush()) return; fallback() }
}
/* фраза услышана — боту как обычное сообщение; ответ вслух, потом снова слушать */
function heardText(t){
  quiet=0; liveDrop();
  if(/^(хватит|стоп|выключи|закончим|пока)(?=$|[\s,.!?])/i.test(t)){ setTalk(false); return }
  if(/(друг[а-яё]*|смени[а-яё]*|поменя[а-яё]*)\s+голос/i.test(t)){
    var vs=ruVoices(), c=ruVoice(), nx=vs[(vs.indexOf(c)+1)%Math.max(vs.length,1)];
    if(nx) try{ localStorage.setItem('meal-voice-name',nx.name) }catch(e){}
    note(nx?'Голос телефона: '+nx.name+'.':'Другого русского голоса на телефоне нет.'); say('Так звучит этот голос.',function(){ listen() }); return }
  stage('Думаю…');
  var chat=D, before=chat.msgs.length;
  TA.value=t; sendText();
  var me=chat.msgs[before]; if(me&&me.who==='me') me.kind='voice';
  render();
  var t0=Date.now();
  (function wait(){
    if(!talk) return;
    var rest=chat.msgs.slice(before+1), last=rest.filter(function(m){ return m.who==='bot'&&m.kind==='reply' }).pop();
    var busy=chat.busy>0||rest.some(function(m){ return m.kind==='typing' })||(last&&/role="status"/.test(last.html||'')&&/Ищу в каталогах/.test(last.html||''));
    if((busy||!last)&&Date.now()-t0<9000){ setTimeout(wait,150); return }
    say(last?spoken(last.html||''):'',function(){ listen() });
  })();
}
function startTalk(){
  if(talk){ setTalk(false); return }
  setTalk(true);
  try{ if(!AC){ var C=window.AudioContext||window.webkitAudioContext; if(C) AC=new C() } AC&&AC.resume() }catch(e){}   // звук «тук» iOS разрешает только из нажатия
  say('Слушаю.',function(){ listen() });   // первая фраза — прямо в нажатии: iOS даёт звук только от касания
}

/* ── подключение к кнопкам чата ── */
var origStart=window.startRec, origStop=window.stopRec, origOpen=window.openChat;
window.startRec=function(){ if(mealChat()&&!noSR()){ if(!talk) startTalk() } else origStart() };
window.stopRec=function(){ if(talk) setTalk(false); else origStop() };
if(typeof origOpen==='function') window.openChat=function(mode,kind){
  if(mode==='voice'&&(kind||'meal')==='meal'&&typeof MealBot!=='undefined'&&MealBot.on()&&!noSR()){ origOpen(null,kind); if(!talk) startTalk(); return }
  return origOpen(mode,kind) };
/* ушёл из чата или очистил его — разговор выключается */
document.addEventListener('visibilitychange',function(){ if(document.hidden&&talk) setTalk(false) });
var st=document.createElement('style');
st.textContent='.mlRec .mlBars.quiet i{animation-play-state:paused;height:6px}';
document.head.appendChild(st);
window.MealVoice={on:function(){ return talk }, stop:function(){ if(talk) setTalk(false) }, reset:function(){ try{ localStorage.removeItem(NOSR_KEY) }catch(e){} }, heard:heardText};
})();
