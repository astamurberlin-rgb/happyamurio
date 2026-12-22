/* Day 59 · замеры тела на экране «Журнал» — общий экран shared/happy-measurements.js, один для Day, Meal и Sport:
   тот же вид и те же действия. Замеры — общий документ sport/body общего модуля: записал в Day — видно в Sport,
   и наоборот. Здесь только подключение: вкладки «Журнал · Наблюдения · Замеры» (месяц наблюдений рисует day-obs.js, 22.12.2026) и место под экран. */
(function(root){
  'use strict';
  const screen=document.querySelector('[data-screen="trends"]');if(!screen||!root.HappyMeasurements)return;
  const tabs=document.createElement('div');tabs.className='happy-measurement-tabs';tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Раздел журнала');
  tabs.innerHTML='<button type="button" aria-pressed="true">Журнал</button><button type="button" aria-pressed="false">Наблюдения</button><button type="button" aria-pressed="false">Замеры</button>';
  const content=document.createElement('div');content.className='happy-journal-content';
  while(screen.firstChild)content.appendChild(screen.firstChild);
  /* Day 59.2: слово «Журнал» уже на переключателе и в меню — крупный заголовок под переключателем не показывается (Астамур 15.11.2026) */
  const title=content.querySelector(':scope>.top>h1');if(title)title.hidden=true;
  const panel=document.createElement('section');panel.className='day-measurements';panel.hidden=true;
  panel.dataset.hmColors='app';   // полосы таблицы — в цвет приложения, как столбец названий (Астамур 20.11.2026)
  const cal=document.createElement('section');cal.id='obsCal';cal.hidden=true;
  screen.append(tabs,content,cal,panel);
  const buttons=[...tabs.querySelectorAll('button')];
  const doc=()=>root.DayData&&root.DayData.signedIn()?root.DayData.store.shared(root.HappyMeasurements.DOC.app,root.HappyMeasurements.DOC.name):null;
  /* tab: 0 — журнал, 1 — наблюдения, 2 — замеры; show(true) — замеры, show(false) — журнал, как раньше */
  function show(tab){
    tab=tab===true?2:+tab||0;const measurements=tab===2;cal.hidden=tab!==1;if(tab===1&&root.DayObs)DayObs.calendar();
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(tab===i)));
    content.hidden=tab!==0;panel.hidden=!measurements;
    if(measurements)root.HappyMeasurements.mount(panel,{doc,askSignIn:root.askSignIn,toast:root.toast,
      goal:function(){try{return root.HappyGoals.weightKind([])}catch(e){return null}}});   // цвет по общей цели веса из Meal и Sport (18.11.2026)
    else root.HappyMeasurements.unmount();
  }
  buttons.forEach((b,i)=>b.addEventListener('click',()=>show(i)));
  /* ушли с экрана журнала — в следующий раз он открывается с вкладки «Журнал» */
  root.DayMeasurements={navigate(name){if(name!=='trends'&&content.hidden)show(0)},show};
})(globalThis);
