/* Запись голосом в чате бота Sport — как в Meal (Астамур 18.12.2026, карточка «Запись как в Meal»; образец meal-34/chat-voice.js,
   дизайн-система «Строка ввода», «Запись»). Микрофон: «Секунду…» → «Слушаю…» с полосками → живой текст по ходу речи → фраза уходит
   боту как обычное сообщение → ответ вслух голосом телефона → снова «Слушаю…». «Стоп», «хватит» или две паузы без слов — запись
   выключена. Пауза в середине фразы её не обрывает (ждём 2 с тишины). Распознавание — Safari (webkitSpeechRecognition), голос —
   speechSynthesis, без моделей и расходов. Где телефон распознавание не даёт, микрофон ставит курсор в поле (диктовка клавиатуры);
   отказ запоминается на устройстве. Общий файл для Meal и Sport — следующим шагом, через shared/. */
(()=>{
 const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
 const NOSR='sport-voice-nosr',C=()=>window.SportBotChat;
 let talk=false,rec=null,quiet=0,heard=false,pend='',AC=null;
 const noSR=()=>{try{return localStorage.getItem(NOSR)==='1';}catch{return false;}};
 const markNoSR=()=>{try{localStorage.setItem(NOSR,'1');}catch{}};
 const $=s=>document.querySelector('.sc-compose '+s);

 /* голос телефона; меры словами: «60 кг» — «60 килограммов», «×» — «на» */
 function ruVoice(){try{const v=speechSynthesis.getVoices().filter(x=>/^ru/i.test(x.lang));const r=x=>/premium|высок/i.test(x.name)?2:/enhanced|улучш/i.test(x.name)?1:0;return v.sort((a,b)=>r(b)-r(a))[0]||null;}catch{return null;}}
 function kg(n){const k=Math.round(+n)%100,d=k%10;return k>10&&k<20?'килограммов':d===1&&!/[.,]/.test(n)?'килограмм':d>=2&&d<=4?'килограмма':'килограммов';}
 function spoken(t){return String(t).replace(/(\d+(?:[.,]\d+)?)\s*кг/g,(a,n)=>n+' '+kg(n)).replace(/(\d+(?:[.,]\d+)?)\s*ступ\./g,'$1 ступени').replace(/\s*×\s*/g,' на ').replace(/\s*·\s*/g,', ').slice(0,320);}
 function say(text,next){
  if(!text||!window.speechSynthesis){next&&next();return;}
  stage('Отвечаю…');
  try{if(speechSynthesis.speaking||speechSynthesis.pending)speechSynthesis.cancel();}catch{}
  const u=new SpeechSynthesisUtterance(spoken(text));let done=false,started=false;u.lang='ru-RU';const v=ruVoice();if(v)u.voice=v;
  const fin=()=>{if(done)return;done=true;next&&next();};
  u.onstart=()=>{started=true;heard=true;};u.onend=fin;u.onerror=fin;setTimeout(fin,Math.min(20000,1500+text.length*90));   // iOS иногда не присылает onend
  setTimeout(()=>{if(!started&&!heard&&talk)C().note('Не слышно ответа? Проверь беззвучный режим (переключатель сбоку iPhone) и громкость.');},3000);
  try{speechSynthesis.speak(u);}catch{fin();}
 }

 /* полоса «Слушаю…» и «Стоп» */
 function stage(t){const s=$('.sc-stage');if(s)s.textContent=t;}
 function waveOn(on){$('.sc-bars')?.classList.toggle('quiet',!on);}
 function recUI(on){document.body.classList.toggle('sc-rec-on',on);const b=$('.sc-send');if(b){b.classList.toggle('is-empty',!on&&!$('textarea')?.value.trim());b.setAttribute('aria-label',on?'Стоп':'Отправить');}if(on){stage('Секунду…');waveOn(false);}}
 function setTalk(on,msg){
  talk=on;quiet=0;pend='';recUI(on);
  if(!on){const r=rec;rec=null;try{r&&r.abort();}catch{}C()?.liveDrop();try{speechSynthesis.cancel();}catch{}if(msg)C().note(msg);}
 }
 function fallback(){markNoSR();setTalk(false,'Здесь телефон не даёт распознавать речь. Нажми на поле ввода и говори через микрофон клавиатуры — я пойму так же.');$('textarea')?.focus();}
 /* «тук» — когда микрофон уже слышит */
 function tone(){try{if(!AC){const A=window.AudioContext||window.webkitAudioContext;if(!A)return;AC=new A();}try{AC.resume();}catch{}
  const o=AC.createOscillator(),g=AC.createGain(),t=AC.currentTime;o.frequency.value=880;o.type='sine';
  g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(0.18,t+0.01);g.gain.exponentialRampToValueAtTime(0.0001,t+0.09);
  o.connect(g);g.connect(AC.destination);o.start(t);o.stop(t+0.1);}catch{}}

 /* слушать одну фразу; на паузе — слушать хвост ещё TAIL мс */
 const TAIL=2000;
 const join=(a,b)=>{a=String(a||'').trim();b=String(b||'').trim();return !a?b:!b?a:a+' '+b;};
 function listen(tail){
  if(!talk||rec)return;
  let r,got='',ready=false,timer=null;
  const flush=()=>{if(timer){clearTimeout(timer);timer=null;}const t=tail?pend:'';pend='';if(t){heardText(t);return true;}return false;};
  try{r=new SR();}catch{if(flush())return;fallback();return;}
  rec=r;r.lang='ru-RU';r.interimResults=true;r.continuous=false;r.maxAlternatives=1;
  const markReady=()=>{if(ready||rec!==r)return;ready=true;if(!tail){stage('Слушаю…');tone();}};
  if(!tail){stage('Секунду…');waveOn(false);}
  r.onaudiostart=markReady;setTimeout(markReady,1200);
  if(tail)timer=setTimeout(()=>{if(rec!==r||got)return;rec=null;try{r.abort();}catch{}const t=pend;pend='';if(t)heardText(t);else listen();},TAIL);
  r.onspeechstart=()=>{if(rec===r){markReady();waveOn(true);}};
  r.onresult=e=>{if(rec!==r)return;let t='';for(let i=0;i<e.results.length;i++)t+=e.results[i][0].transcript;got=t.trim();if(got){if(timer){clearTimeout(timer);timer=null;}C().liveSet(join(pend,got));}};
  r.onerror=e=>{if(rec!==r)return;const c=e&&e.error;
   if(c==='service-not-allowed'){rec=null;if(flush())return;fallback();}
   else if(c==='not-allowed'){rec=null;if(flush())return;setTalk(false,'Нет доступа к микрофону. Разреши его для этого сайта: Safari → «аА» в адресной строке → Настройки веб-сайта → Микрофон.');}
   else if(c==='audio-capture'){rec=null;if(flush())return;setTalk(false,'Микрофон занят или не найден.');}};
  r.onend=()=>{if(rec!==r)return;rec=null;if(timer){clearTimeout(timer);timer=null;}if(!talk)return;
   if(got){pend=join(pend,got);listen(true);return;}
   if(pend){const t=pend;pend='';heardText(t);return;}
   if(++quiet>=2)setTalk(false,'Запись выключена: две паузы без слов.');else listen();};
  try{r.start();}catch{rec=null;if(flush())return;fallback();}
 }
 /* фраза услышана — боту как обычное сообщение, ответ вслух, потом снова слушать */
 function heardText(t){
  quiet=0;C().liveDrop();
  if(/^(хватит|стоп|выключи|закончим|пока)(?=$|[\s,.!?])/i.test(t)){setTalk(false);return;}
  stage('Думаю…');C().say(t);
  say(C().lastReply(),()=>listen());
 }
 function start(){
  if(talk)return;setTalk(true);
  try{if(!AC){const A=window.AudioContext||window.webkitAudioContext;if(A)AC=new A();}AC&&AC.resume();}catch{}   // звук iOS разрешает только из нажатия
  say('Слушаю.',()=>listen());
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&talk)setTalk(false);});
 window.SportBotVoice={can:()=>!!SR&&!noSR(),on:()=>talk,start,stop:()=>{if(talk)setTalk(false);},toggle:()=>talk?setTalk(false):start(),reset:()=>{try{localStorage.removeItem(NOSR);}catch{}}};
})();
