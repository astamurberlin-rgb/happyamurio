/* Лаборатория одного приложения (Day, Meal или Sport): сама входит вымышленным аккаунтом лаборатории.
 * Только для закрытой страницы лаборатории (scripts/lab/build-app-lab.py). В выпуски не попадает: на сайте вход обычный.
 * Делает то же, что человек руками: «Уже есть аккаунт? Войти» → «Проверка» → «Заполнить пример» → «Войти».
 * — Claude · 16.11.2026, для трёх приложений — 17.11.2026 */
(function(){
'use strict';
/* Пробная копия на сайте (build-app-lab.py --site-trial): входим без экрана «Войти». На настоящем сайте iPhone, увидев поле
 * пароля, предлагает подставить настоящий сохранённый пароль от amurio.app и сжимает окно своим листом — пробной копии это
 * ни к чему (Астамур, 02.12.2026). Не вышло за шесть секунд — входим как обычно, через экран. */
var direct=window.HAPPY_TRIAL_LOGIN,started=Date.now(),asked=false;
function data(){try{return MealData}catch(e){}try{return DayData}catch(e){}try{return SportData}catch(e){}return null}
var tries=0,timer=setInterval(direct?quick:step,250);
function quick(){
 var d=data();
 if(d&&d.signedIn&&d.signedIn()){clearInterval(timer);return}
 if(Date.now()-started>6000){clearInterval(timer);timer=setInterval(step,250);return}
 if(asked||!d||!d.account||document.readyState!=='complete')return;
 // приложение уже решило, что входа нет, и показало первый экран — раньше входить рано
 var welcome=document.querySelector('[data-hw="to-login"]');
 if(!welcome||!welcome.offsetParent)return;
 asked=true;
 try{Promise.resolve(d.account.signIn(direct.email,direct.password)).catch(function(){asked=false})}catch(e){asked=false}   // не вышло — пробуем ещё
}
function step(){
 if(++tries>80){clearInterval(timer);return}
 var toLogin=document.querySelector('[data-hw="to-login"]');
 if(toLogin&&toLogin.offsetParent){toLogin.click();return}
 var email=document.querySelector('#happy-screens [name="email"]'),pass=document.querySelector('#happy-screens [name="password"]');
 if(!email||!email.offsetParent){if(tries>12)clearInterval(timer);return}
 if(!pass.value){var labBtn=document.getElementById('happy-lab-button');if(!labBtn)return;labBtn.click();var fill=document.querySelector('[data-lab="fill"]');if(fill)fill.click();return}
 var form=email.closest('form'),submit=form&&form.querySelector('button[type=submit]');
 if(submit){clearInterval(timer);submit.click()}
}
})();
