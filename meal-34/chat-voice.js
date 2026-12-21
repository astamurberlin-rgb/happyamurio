/* Meal 34 · разговор голосом в чате «Что съел» — бесплатно, на средствах телефона (Астамур 08.12.2026, пачка 2 переноса из копии Amurio).
   Микрофон в открытом чате: «Слушаю…» → живой текст по ходу речи → фраза уходит боту как обычное сообщение → ответ вслух голосом
   телефона (меры словами: «150 граммов») → снова «Слушаю…». «Стоп», «хватит», «давай пока», «всё, спасибо», «бросай трубку» (прощание без других слов) или две паузы без слов — разговор выключен.
   16.12.2026: «Слушаю…» и «тук» — когда микрофон уже слышит; пауза в середине фразы её не обрывает (ждём 2 с тишины).
   Распознавание — Safari (webkitSpeechRecognition), голос — speechSynthesis; ни Google, ни моделей, расходов нет.
   Где телефон распознавание не даёт (с иконки «Домой» iOS может отказать), микрофон работает как раньше: курсор в поле,
   говорить через микрофон клавиатуры. Отказ запоминается на устройстве, следующее нажатие сразу ставит курсор.
   20.12.2026 (Астамур): слова по ходу речи — прямо в поле ввода, а не облачком; пока слушаю, на большой кнопке в доке звуковая
   волна; пока бот думает и отвечает — снова микрофон: нажал — перебил и говоришь; заговорил поверх ответа — тоже перебил.
   Два режима большой кнопки в чате: нажал — живой разговор (как раньше), держишь — запись, отпустил — фраза ушла боту. */
(function(){
'use strict';
var SR=window.SpeechRecognition||window.webkitSpeechRecognition;
if(!SR||typeof window.startRec!=='function') return;
var NOSR_KEY='meal-voice-nosr', talk=false, rec=null, quiet=0, live=null, heard=false, turn=0, stopSay=null;   // turn: перебил — ответ на прошлую фразу уже не озвучивать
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
/* ── пока бот читает вслух, голубым горит слово, которое звучит сейчас; прочитанное снова белое (Астамур 20.12.2026).
   Слово берём из голоса: телефон сообщает, какое слово он говорит. Не сообщает — идём по времени, цифры дольше
   (их читают словами). Подсветка — выделение браузера поверх текста (CSS ::highlight), сам текст облачка не трогаем:
   ни перевод интерфейса, ни набор по буквам, ни сохранённая переписка её не видят. Нет такого выделения (старый iOS) — без подсветки. ── */
var canMark=!!(window.CSS&&CSS.highlights&&window.Highlight);
function marker(mid,src){
  if(!canMark||!mid) return null;
  var ws=null, cur=-1, n=src.length;
  function collect(){
    var row=document.querySelector('#mlChat .mlMsg.bot[data-mid="'+CSS.escape(String(mid))+'"]'), b=row&&row.querySelector('.mlB');
    if(!b||b.hasAttribute('data-ap')) return null;   // ещё печатается по буквам — подождём
    var out=[], tw=document.createTreeWalker(b,NodeFilter.SHOW_TEXT,{acceptNode:function(t){
      return t.parentNode.closest('.mlHint,.mbChips,button,script,style')?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT }});
    for(var t=tw.nextNode();t;t=tw.nextNode()){ var re=/\S+/g, m;
      while((m=re.exec(t.data))){ var r=document.createRange(); r.setStart(t,m.index); r.setEnd(t,m.index+m[0].length); out.push(r) } }
    return out.length?out:null;
  }
  return {
    show:function(i){
      if(!ws||!ws[0].startContainer.isConnected){ ws=collect(); cur=-1 } if(!ws) return;
      var j=ws.length===n?i:Math.round(i*(ws.length-1)/Math.max(1,n-1));   // другой язык интерфейса — по доле сказанного
      j=Math.max(0,Math.min(ws.length-1,j)); if(j===cur) return; cur=j;
      try{ CSS.highlights.set('mlRead',new Highlight(ws[j])) }catch(e){}
    },
    clear:function(){ try{ CSS.highlights.delete('mlRead') }catch(e){} }
  };
}
function say(text,next,mid){
  hearing(false);
  if(!text||!window.speechSynthesis){ next&&next(); return }
  var src=text.split(/\s+/).filter(Boolean); text=sayUnits(text); stage('Отвечаю…');
  var at=[], pos=0; src.forEach(function(w){ var k=text.indexOf(w,pos); if(k<0||k>pos+40) k=pos; else pos=k+w.length; at.push(k) });   // где в сказанном каждое слово облачка
  var mk=marker(mid,src), tick=null, told=false;
  var unmark=function(){ clearTimeout(tick); if(mk) mk.clear() };
  var walk=function(i){ if(told||i>=src.length) return; mk.show(i); var w=src[i], d=(w.match(/\d/g)||[]).length;
    tick=setTimeout(function(){ walk(i+1) },70*(w.length-d)+260*d+110+(/[.,:;!?…]$/.test(w)?260:0)) };
  try{ if(speechSynthesis.speaking||speechSynthesis.pending) speechSynthesis.cancel() }catch(e){}
  var u=new SpeechSynthesisUtterance(text), done=false, started=false; u.lang='ru-RU'; var v=ruVoice(); if(v) u.voice=v;
  var fin=function(){ if(done) return; done=true; unmark(); stopSay=null; barge(); next&&next() };
  stopSay=function(){ done=true; unmark(); stopSay=null; barge() };
  u.onstart=function(){ started=true; heard=true; if(mk) walk(0) };
  u.onboundary=function(e){ if(!mk||done||e.name&&e.name!=='word') return; told=true; clearTimeout(tick);
    var i=0; while(i+1<at.length&&at[i+1]<=e.charIndex) i++; mk.show(i) };
  u.onend=fin; u.onerror=fin; setTimeout(fin,Math.min(20000,1500+text.length*90));   // iOS иногда не присылает onend
  setTimeout(function(){ if(!started&&!heard&&talk) note('Не слышно ответа? Проверь беззвучный режим (переключатель сбоку iPhone) и громкость.') },3000);
  try{ speechSynthesis.speak(u) }catch(e){ fin(); return }
  if(talk&&text.length>12) setTimeout(function(){ if(!done&&talk) barge(text) },350);   // короткое «Слушаю.» не перебиваем
}
/* ── перебить голосом: пока бот говорит, слушаем; свои же слова бота из динамика не считаем ──
   Слово «наше», если оно есть в тексте ответа. Заговорил своими словами — ответ замолкает, фраза пишется дальше. */
var brec=null;
function words(t){ return String(t||'').toLowerCase().replace(/ё/g,'е').match(/[a-zа-я0-9]+/g)||[] }
function echo(heard,said){ var w=words(heard), s=words(said), own=0; if(!w.length) return true;
  w.forEach(function(x){ if(s.some(function(y){ return y===x||x.length>3&&y.indexOf(x.slice(0,4))===0 })) own++ });
  return own/w.length>=0.5 }
function barge(said){
  var old=brec; brec=null; if(old) try{ old.abort() }catch(e){}
  if(!said||!talk||!SR||rec) return;
  var r; try{ r=new SR() }catch(e){ return }
  brec=r; r.lang='ru-RU'; r.interimResults=true; r.continuous=true; r.maxAlternatives=1;
  r.onresult=function(e){ if(brec!==r) return; var t='';
    for(var i=0;i<e.results.length;i++) t+=e.results[i][0].transcript;
    t=t.trim(); if(!t||echo(t,said)) return;
    brec=null; try{ r.abort() }catch(x){}
    interrupt(t);
  };
  r.onerror=r.onend=function(){ if(brec===r) brec=null };
  try{ r.start() }catch(e){ brec=null }
}
/* перебил ответ (голосом или кнопкой): ответ замолкает, сразу слушаю */
function interrupt(t){
  if(!talk) return;
  turn++; if(stopSay) stopSay();   // ответ замолкает, ответ на прошлую фразу больше не озвучиваем
  pend=t?String(t).trim():''; if(pend) liveSet(pend);
  try{ speechSynthesis.cancel() }catch(e){}
  if(!rec) listen(!!pend);
}

/* ── поле ввода и кнопка «Стоп» во время разговора (body.rec и body.vText — стили в index.html) ── */
/* Что сейчас — подсказкой в самом поле ввода («Слушаю…», «Думаю…», «Отвечаю…»); слова по ходу речи — текстом поля. */
var HINT='Например: творог 200 г';
function stage(t){ if(TA) TA.placeholder=t }
function waveOn(on){ document.body.classList.toggle('vQuiet',!on) }
function hearing(on){ document.body.classList.toggle('vHear',!!on); if(on) waveOn(false) }   // волна на большой кнопке — только пока слушаю
function recUI(on){
  document.body.classList.toggle('rec',on); document.body.classList.toggle('vText',on); window.REC=on?1:null;
  if(TA){ TA.readOnly=on; if(!on) TA.placeholder=HINT }
  if(on){ stage('Секунду…'); waveOn(false) } else hearing(false);
  try{ syncInput(true) }catch(e){}
}
function liveSet(t){ t=String(t||'').trim(); if(!t||!TA) return; live=t; TA.value=t; try{ syncInput(true) }catch(e){} }
function liveDrop(){ live=null; if(TA&&talk){ TA.value=''; try{ syncInput(true) }catch(e){} } }
/* Выключение разговора: недосказанное остаётся в поле — можно поправить и отправить руками. */
function setTalk(on,msg){
  talk=on; quiet=0; pend=''; ptt=false; barge(); recUI(on);
  if(!on){ var r=rec; rec=null; try{ r&&r.abort() }catch(e){} live=null; try{ speechSynthesis.cancel() }catch(e){} render(); if(msg) note(msg) }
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
  rec=r; r.lang='ru-RU'; r.interimResults=true; r.continuous=!!ptt; r.maxAlternatives=1;
  var markReady=function(){ if(ready||rec!==r) return; ready=true; if(!tail){ stage(ptt?'Говори — отпустишь, отправлю':'Слушаю…'); tone() } };
  hearing(true);
  if(!tail){ stage('Секунду…'); waveOn(false) }
  r.onaudiostart=markReady;
  setTimeout(markReady,1200);   // браузер без audiostart — всё равно показать «Слушаю…»
  if(tail&&!ptt) timer=setTimeout(function(){ if(rec!==r||got) return; rec=null; try{ r.abort() }catch(e){} var t=pend; pend=''; if(t) heardText(t); else listen() },TAIL);
  r.onspeechstart=function(){ if(rec===r){ markReady(); waveOn(true) } };
  r.onresult=function(e){ if(rec!==r) return; var t=''; fin=false;
    for(var i=0;i<e.results.length;i++){ t+=e.results[i][0].transcript; if(e.results[i].isFinal) fin=true }
    got=t.trim(); if(got){ if(timer){ clearTimeout(timer); timer=null } liveSet(joinText(pend,got)) } };
  r.onerror=function(e){ if(rec!==r) return; var c=e&&e.error;
    if(c==='service-not-allowed'){ rec=null; if(flush()) return; fallback() }
    else if(c==='not-allowed'){ rec=null; if(flush()) return; setTalk(false,'Нет доступа к микрофону. Разреши его для этого сайта: Safari → «аА» в адресной строке → Настройки веб-сайта → Микрофон.') }
    else if(c==='audio-capture'){ rec=null; if(flush()) return; setTalk(false,'Микрофон занят или не найден.') } };
  r.onend=function(){ if(rec!==r) return; rec=null; if(timer){ clearTimeout(timer); timer=null } if(!talk) return;
    if(ptt){ pend=joinText(pend,got); if(!pttUp){ listen(true); return } pttDone(); return }   // держит — слушаем дальше; отпустил — отправить
    if(got){ pend=joinText(pend,got); listen(true); return }          // фраза могла не кончиться — слушаем хвост
    if(pend){ var t=pend; pend=''; heardText(t); return }
    if(++quiet>=2) setTalk(false,'Разговор голосом выключен: две паузы без слов.'); else listen() };
  try{ r.start() }catch(e){ rec=null; if(flush()) return; fallback() }
}
/* прощание выключает живой разговор (Астамур 20.12.2026): «давай пока», «всё, спасибо», «бросай трубку», «хватит», «стоп»…
   Считается прощанием, только если во фразе нет ничего, кроме таких слов и слов-связок: «пока ел банан» — это еда, не прощание. */
var BYE_FILL=' давай давайте ну ладно ок окей хорошо тогда спасибо благодарю большое на сегодня этом это мне уже пожалуй короче так вот всем ';
var BYE_WORD=' пока покеда до свидания встречи связи завтра бывай прощай отбой хватит стоп выключи выключись выключайся заканчивай закончим заканчиваем закругляемся конец бросай брось положи клади вешай трубку отключайся отключись отключи разговор ';
function isBye(t){
  var w=String(t||'').toLowerCase().replace(/ё/g,'е').match(/[a-zа-я]+/g)||[]; if(!w.length||w.length>8) return false;
  var bye=0, all=0, rest=0;
  w.forEach(function(x){ if(BYE_WORD.indexOf(' '+x+' ')>=0) bye++; else if(x==='все') all++; else if(BYE_FILL.indexOf(' '+x+' ')<0) rest++ });
  if(rest) return false;
  return bye>0||all>0;   // «пока», «бросай трубку» — прощание; «всё», «всё, спасибо», «на этом всё» — тоже
}
/* фраза услышана — боту как обычное сообщение; ответ вслух, потом снова слушать */
function heardText(t){
  quiet=0; liveDrop(); hearing(false);
  if(isBye(t)){ setTalk(false); return }
  if(/(друг[а-яё]*|смени[а-яё]*|поменя[а-яё]*)\s+голос/i.test(t)){
    var vs=ruVoices(), c=ruVoice(), nx=vs[(vs.indexOf(c)+1)%Math.max(vs.length,1)];
    if(nx) try{ localStorage.setItem('meal-voice-name',nx.name) }catch(e){}
    note(nx?'Голос телефона: '+nx.name+'.':'Другого русского голоса на телефоне нет.'); say('Так звучит этот голос.',function(){ listen() }); return }
  stage('Думаю…');
  var chat=D, before=chat.msgs.length;
  TA.value=t; sendText();
  var me=chat.msgs[before]; if(me&&me.who==='me') me.kind='voice';
  render();
  if(ptt){ setTalk(false); return }   // запись удержанием: ответ — текстом, без голоса
  var t0=Date.now(), my=++turn;
  (function wait(){
    if(!talk||my!==turn) return;
    var rest=chat.msgs.slice(before+1), last=rest.filter(function(m){ return m.who==='bot'&&m.kind==='reply' }).pop();
    var busy=chat.busy>0||rest.some(function(m){ return m.kind==='typing' })||(last&&/role="status"/.test(last.html||'')&&/Ищу в каталогах/.test(last.html||''));
    if((busy||!last)&&Date.now()-t0<9000){ setTimeout(wait,150); return }
    say(last?spoken(last.html||''):'',function(){ listen() },last&&last.id);
  })();
}
/* ── держишь большую кнопку — запись; отпустил — фраза ушла боту (20.12.2026) ── */
var ptt=false, pttUp=false;
function pttStart(){
  if(talk) setTalk(false);
  setTalk(true); ptt=true; pttUp=false;
  try{ if(!AC){ var C=window.AudioContext||window.webkitAudioContext; if(C) AC=new C() } AC&&AC.resume() }catch(e){}
  listen();
}
function pttEnd(){
  if(!ptt||!talk) return; pttUp=true;
  if(rec) try{ rec.stop() }catch(e){ pttDone() } else pttDone();   // stop() — распознанное до конца придёт в onend
}
function pttDone(){
  var t=joinText(pend,'').trim(); pend='';
  if(t) heardText(t); else setTalk(false);
}
function startTalk(){
  if(talk){ setTalk(false); return }
  setTalk(true);
  try{ if(!AC){ var C=window.AudioContext||window.webkitAudioContext; if(C) AC=new C() } AC&&AC.resume() }catch(e){}   // звук «тук» iOS разрешает только из нажатия
  say('Слушаю.',function(){ listen() });   // первая фраза — прямо в нажатии: iOS даёт звук только от касания
}

/* ── подключение к кнопкам чата ── */
var origStart=window.startRec, origStop=window.stopRec, origOpen=window.openChat;
/* большая кнопка в чате: не говорю — живой разговор; бот думает или отвечает — перебить и говорить; слушаю — выключить */
window.startRec=function(){
  if(!(mealChat()&&!noSR())){ origStart(); return }
  if(!talk){ startTalk(); return }
  if(ptt) return;
  if(rec&&document.body.classList.contains('vHear')) setTalk(false); else interrupt('');
};
window.stopRec=function(){ if(talk) setTalk(false); else origStop() };
if(typeof origOpen==='function') window.openChat=function(mode,kind){
  if(mode==='voice'&&(kind||'meal')==='meal'&&typeof MealBot!=='undefined'&&MealBot.on()&&!noSR()){ origOpen(null,kind); if(!talk) startTalk(); return }
  return origOpen(mode,kind) };
/* ушёл из чата или очистил его — разговор выключается */
document.addEventListener('visibilitychange',function(){ if(document.hidden&&talk) setTalk(false) });
/* нажал на поле ввода во время разговора — разговор выключается, текст остаётся, можно писать */
if(TA) TA.addEventListener('pointerdown',function(){ if(talk){ setTalk(false); try{ TA.focus() }catch(e){} } });
window.MealVoice={on:function(){ return talk }, canHold:function(){ return mealChat()&&!noSR() }, holdStart:pttStart, holdEnd:pttEnd, stop:function(){ if(talk) setTalk(false) }, reset:function(){ try{ localStorage.removeItem(NOSR_KEY) }catch(e){} }, heard:heardText};
})();
