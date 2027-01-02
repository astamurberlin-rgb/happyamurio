/* Бот Day · тумблер прототипа (решение Астамура 01.12.2026: «Тумблер: я и демо»).
   На сайте бот выключен у всех. Тумблер «Бот дня (прототип)» — в скрытом разделе «Для разработчика»
   (долгое нажатие на строку версии) и виден только аккаунту Астамура и демо-аккаунту. Включён — круглая кнопка
   на главной открывает «Чат дня»; выключен — кнопка работает как раньше (отметить самочувствие голосом).
   Тумблер помнит устройство. В лаборатории (HAPPY_LAB) бот включён, пока его не выключили. — Claude · 01.12.2026 */
(function(){
 'use strict';
 var KEY='happy-day-bot-prototype',EMAILS=['astamurberlin@gmail.com','amuriotoday@gmail.com'];
 function email(){try{var a=window.DayBoot&&DayBoot.account,c=a&&a.current&&a.current();return String(c&&c.email||'').trim().toLowerCase()}catch(e){return ''}}
 function allowed(){return !!window.HAPPY_LAB||EMAILS.indexOf(email())>=0}
 function stored(){try{return localStorage.getItem(KEY)}catch(e){return null}}
 function on(){if(!allowed())return false;var s=stored();return s==='1'||(!!window.HAPPY_LAB&&s!=='0')}
 function set(v){try{localStorage.setItem(KEY,v?'1':'0')}catch(e){}paint()}
 function paint(){
  var row=document.getElementById('devDayBotRow'),box=document.getElementById('devDayBot');
  if(row)row.hidden=!allowed();
  if(box)box.checked=on();
  var second=document.getElementById('devDaySecond');
  if(second)second.checked=!!window.HappySecond&&HappySecond.on('day');
  var fab=document.getElementById('fab'),home=document.querySelector('[data-screen="day"].on');
  if(fab&&home)fab.setAttribute('aria-label',on()?'Открыть чат дня':'Отметить самочувствие голосом');
 }
 document.addEventListener('change',async function(e){
  if(e.target&&e.target.id==='devDaySecond'&&window.HappySecond){   // второй слой: непонятое читает Haiku (01.01.2027)
   var box=e.target;if(box.checked)box.checked=await HappyPrivacy.request(DayBoot.account,'text',{again:true});   // без разрешения человека не включаем (02.01.2027)
   HappySecond.set('day',box.checked);
   if(typeof window.toast==='function')window.toast(box.checked?'Amurio включён':'Amurio выключен');
   return;
  }
  if(!e.target||e.target.id!=='devDayBot')return;
  set(e.target.checked);
  if(typeof window.toast==='function')window.toast(e.target.checked?'Бот дня включён: круглая кнопка на главной открывает чат':'Бот дня выключен');
 });
 document.addEventListener('pointerdown',paint,true);
 if(window.DayBoot&&DayBoot.ready&&DayBoot.ready.then)DayBoot.ready.then(paint,paint);
 window.DayBotSwitch={on:on,allowed:allowed,set:set,paint:paint};
})();
