/* Лаборатории Day, Meal и Sport: открываются по-русски, пока человек сам не выбрал язык (просьба Астамура 21.12.2026).
 * Только для закрытой страницы лаборатории (scripts/lab/build-app-lab.py); в выпуски не попадает — на сайте
 * язык по-прежнему берётся из телефона. Язык телефона для модуля HappyI18n подменяется русским; выбор языка
 * в профиле и сохранённый на устройстве выбор работают как обычно. Должен стоять раньше shared/happy-i18n.js.
 * — Claude · 21.12.2026 */
(function(){
'use strict';
try{
 Object.defineProperty(navigator,'languages',{configurable:true,get:function(){return ['ru']}});
 Object.defineProperty(navigator,'language',{configurable:true,get:function(){return 'ru'}});
}catch(e){}
})();
