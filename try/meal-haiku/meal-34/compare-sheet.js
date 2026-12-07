/* Happy Meal · полный состав продуктов — таблица на отдельном листе (решение Астамура 05.12.2026: «на отдельном листе это лучше
   выглядит»). Для вопросов, где показателей много: витамины, минералы, полный состав. Короткое сравнение калорий и БЖУ остаётся
   таблицей в облачке чата (bot-replacement.css, .mbCmp).

   Вид — по образцу таблицы замеров тела (классы shared/happy-measurements.css): слева закреплены названия показателей с единицами,
   сверху — продукты (дни, приёмы пищи), столбцы в полоску; лист листается вниз и вбок, строка продуктов и столбец названий стоят
   на месте. Лист — общий лист Happy (HappyScreens.sheet). Внизу «Поделиться», как у замеров.

   Числа и слова собирает бот, здесь только вид:
   MealCompareSheet.open({
     title: 'Состав на 100 г',                       // заголовок листа
     description: 'Гречка, рис, овсянка',             // подзаголовок: что сравниваем
     products: ['Гречка варёная', 'Рис варёный', …],  // столбцы
     groups: [{title: 'Витамины', rows: [{name: 'Витамин A', unit: 'мкг', values: ['0', '42', null]}]}],
     share: function(button){ … }                     // «Поделиться» (файл CSV); нет — кнопки нет
   })
   values — числа или строки, как их пишет бот («4,4»); null — «нет данных» (показателя в базе нет, это не ноль).
   — Claude · 05.12.2026 */
window.MealCompareSheet=(function(){
  'use strict';
  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c] }) }
  function num(v){ return typeof v==='number'?String(v).replace('.',','):String(v) }
  var SHARE='<svg class="hm-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5v11M7.5 8 12 3.5 16.5 8"/><path d="M8 11H6.5A2.5 2.5 0 0 0 4 13.5v4A2.5 2.5 0 0 0 6.5 20h11a2.5 2.5 0 0 0 2.5-2.5v-4a2.5 2.5 0 0 0-2.5-2.5H16"/></svg>';

  /* таблица: строка продуктов сверху, у групп — строка с названием группы */
  function html(o){
    var P=o.products||[], h='<div class="hm mbFull" data-hm-colors="app"><div class="hm-grid-wrap"><table class="hm-grid"><thead><tr><th class="hm-label" scope="col">'+esc(o.corner||'на 100 г')+'</th>'+
      P.map(function(p){ return '<th scope="col">'+esc(p)+'</th>' }).join('')+'</tr></thead><tbody>';
    (o.groups||[]).forEach(function(g){
      if(g.title) h+='<tr class="mbGrp"><th class="hm-label" scope="rowgroup">'+esc(g.title)+'</th>'+P.map(function(){ return '<td></td>' }).join('')+'</tr>';
      (g.rows||[]).forEach(function(r){
        h+='<tr><th class="hm-label" scope="row">'+esc(r.name)+(r.unit?'<small>'+esc(r.unit)+'</small>':'')+'</th>'+
          P.map(function(_,i){ var v=(r.values||[])[i]; return v==null?'<td><small>нет данных</small></td>':'<td><b>'+esc(num(v))+'</b></td>' }).join('')+'</tr>';
      });
    });
    h+='</tbody></table></div>';
    if(typeof o.share==='function') h+='<div class="hm-output"><button type="button" class="hm-button" data-cmp-share>'+SHARE+' Поделиться</button></div>';
    return h+'</div>';
  }

  function open(o){
    o=o||{};
    if(!window.HappyScreens||typeof HappyScreens.sheet!=='function') return null;
    var s=HappyScreens.sheet({title:o.title||'Состав на 100 г',description:o.description||''});
    s.el.classList.add('mbFullSheet');
    s.body.innerHTML=html(o);
    var b=s.body.querySelector('[data-cmp-share]');
    if(b) b.addEventListener('click',function(){ try{ o.share(b) }catch(e){} });
    return s;
  }

  return {open:open,html:html};
})();
