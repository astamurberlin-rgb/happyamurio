/* Day · витрина для Meal и Sport (Астамур 21.12.2026: «Если журнал подключен… видны все отметки всех 3 приложений»).
   То, что лента дня Day показывает от самого Day, — шкалы, теги, сон, счётчики, время занятий, практики, «Как ты сейчас»,
   заметки — Day кладёт в свой документ day/feed за последние HappyJournal.DAYS дней (формат — shared/happy-journal.js).
   Еда Meal и тренировки Sport сюда не идут: у них свои витрины. Функции и настройки Day соседям не видны.
   Пишется только разница, после записи дневника и при открытии; без входа ничего не пишется.
   — Claude · 21.12.2026 */
(function(root){'use strict';
  var timer=null;
  function own(o){ return !!o&&(!o.src||(o.src[1]!=='meal'&&o.src[1]!=='sport')) }
  function back(date,n){ var d=new Date(date+'T12:00:00Z'); d.setUTCDate(d.getUTCDate()-n); return d.toISOString().slice(0,10) }
  function write(){
    timer=null;
    var J=root.HappyJournal;
    if(!J||!root.DayData||!root.DayData.signedIn()||typeof root.jEvents!=='function'||typeof root.todayISO!=='function'||!root.DB) return false;
    var today=root.todayISO(), first=back(today,J.DAYS-1), wanted=new Map();
    Object.keys(root.DB.days||{}).sort().forEach(function(d){
      if(d<first||d>today) return;
      var r=null; try{ r=J.dayRecord(root.jEvents(d).filter(own)) }catch(e){ return }
      if(r) wanted.set(d,r);
    });
    return root.DayData.publish('feed',wanted);
  }
  function later(){ clearTimeout(timer); timer=setTimeout(write,1500) }
  root.DayFeed={write:write,later:later,own:own};
})(window);
