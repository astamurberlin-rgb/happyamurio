// Макеты виджета «Расписание» (концепты A/B/C, 12.12.2026). Открывает лабораторию Sport, страницу «Тренажёрный зал»,
// убирает нижний раздел «Расписание» и ставит виджет под «Начать». В приложение не входит.
// node mockups.js http://localhost:8765/ /out/dir
const {chromium}=require('playwright');const fs=require('fs'),path=require('path');
const [url,out]=[process.argv[2],process.argv[3]];fs.mkdirSync(out,{recursive:true});
const css=fs.readFileSync(path.join(__dirname,'mockups.css'),'utf8');
const W=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
const days=(on=[],opt={})=>`<div class="sw-days${opt.small?' small':''}">${W.map((d,i)=>`<span class="sw-day${on.includes(i)?' on':''}${opt.today===i?' today':''}${(opt.off||[]).includes(i)?' off':''}">${opt.small?'':d}<b>${opt.small?d:d}</b></span>`).join('')}</div>`.replace(/<span class="sw-day([^"]*)">([^<]*)<b>/g,(m,c,l)=>`<span class="sw-day${c}">${opt.small?'':''}<b>`);
const cal=(cls)=>{let h=W.map(d=>`<span class="wd">${d}</span>`).join('');for(let n=7;n<=20;n++)h+=`<span class="d ${cls[n]||''}${n<12?' past':''}">${n}</span>`;return `<div class="sw-cal">${h}</div>`;};
const I=n=>`__ICON_${n}__`;
const head=(right)=>`<div class="sw-head"><span class="sw-title">${I('calendar-blank')}Расписание</span>${right||''}</div>`;
const calLink=`<button class="sw-link">Календарь${I('caret-right')}</button>`;
const card=b=>`<section class="card sw">${b}</section>`;
const S={
 'A1':card(head(calLink)+days([],{today:5})+`<div class="sw-time"><span>Время</span><b>18:00 · 1 ч</b></div><p class="sw-hint">Нажми на дни — тренировка встанет в расписание</p><button class="text-btn" style="align-self:center">Один раз, на дату</button>`),
 'A2':card(head(calLink)+days([0,2,4],{today:5})+`<div class="sw-time"><span>Время</span><b>18:00 · 1 ч</b></div><div class="sw-next"><small>Ближайшая</small><b>Пн, 14 декабря, 18:00</b></div><div class="sw-actions"><button class="button">Перенести</button><button class="button">Отменить</button></div>`),
 'A3':card(head(calLink)+days([0,2,4],{today:5,off:[0]})+`<div class="sw-time"><span>Время</span><b>18:00 · 1 ч</b></div><div class="sw-next"><small>Пн, 14 декабря отменена · ближайшая</small><b>Ср, 16 декабря, 18:00</b></div><div class="sw-actions"><button class="button">Перенести</button><button class="button">Отменить</button></div>`)+`<div class="sw-toast">Пн, 14 декабря отменена <b>Вернуть</b></div>`,
 'B1':card(head(`<button class="sw-link">Готово</button>`)+`<div class="sw-seg"><span>Один раз</span><span class="on">По дням недели</span></div>`+days([0,2,4],{today:5})+`<div class="sw-time"><span>С 14 декабря, время</span><b>18:00 · 1 ч</b></div><div class="sw-time"><span>Напоминание</span><b>за 30 мин</b></div>`),
 'B2':card(head(`<button class="sw-link">Изменить</button>`)+`<div class="sw-sub">${days([0,2,4],{small:true})}</div><div><div class="sw-row"><span class="t"><b>Пн, 14 декабря</b><small>18:00–19:00</small></span><span class="more">⋯</span></div><div class="sw-row"><span class="t"><b>Ср, 16 декабря</b><small>18:00–19:00</small></span><span class="more">⋯</span></div><div class="sw-row"><span class="t"><b>Пт, 18 декабря</b><small>18:00–19:00</small></span><span class="more">⋯</span></div></div><button class="sw-link" style="align-self:center">Все даты в календаре${I('caret-right')}</button>`),
 'B3':card(head(`<button class="sw-link">Изменить</button>`)+`<div class="sw-sub">${days([0,2,4],{small:true})}</div><div><div class="sw-row open"><span class="t"><b>Пн, 14 декабря</b><small>Только этот день</small></span><span class="more">${I('x')}</span><div class="sw-time"><span>Перенести на</span><b>вт, 15 декабря, 19:00</b></div><div class="sw-actions"><button class="button primary">Перенести</button><button class="button">Отменить</button></div></div><div class="sw-row"><span class="t"><b>Ср, 16 декабря</b><small>18:00–19:00</small></span><span class="more">⋯</span></div><div class="sw-row"><span class="t"><b>Пт, 18 декабря</b><small>18:00–19:00</small></span><span class="more">⋯</span></div></div><button class="sw-link" style="align-self:center">Все даты в календаре${I('caret-right')}</button>`),
 'C1':card(head(calLink)+cal({12:'today',15:'sel'})+`<div class="sw-next"><small>Выбран день</small><b>Вт, 15 декабря</b></div><div class="sw-actions"><button class="button">Один раз</button><button class="button">По вторникам</button></div>`),
 'C2':card(head(calLink)+cal({7:'on',9:'on',11:'on',12:'today',14:'on sel',16:'on',18:'on'})+`<div class="sw-sub"><div class="sw-next"><small>Пн, 14 декабря</small><b>18:00–19:00</b></div><span class="sched-tag">Пн · Ср · Пт</span></div><div class="sw-actions"><button class="button">Перенести</button><button class="button">Отменить</button></div>`),
 'C3':card(head(calLink)+cal({7:'on',9:'on',11:'on',12:'today',14:'on',16:'off',17:'on sel',18:'on'})+`<div class="sw-sub"><div class="sw-next"><small>Чт, 17 декабря · со среды</small><b>18:00–19:00</b></div><span class="sched-tag">Пн · Ср · Пт</span></div><div class="sw-actions"><button class="button">Перенести</button><button class="button">Вернуть</button></div>`),
};
(async()=>{const b=await chromium.launch();
for(const [key,html] of Object.entries(S)){
 const p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,locale:'ru-RU'});
 await p.goto(url);await p.waitForTimeout(3500);
 await p.getByText('Тренажёрный зал').first().click();await p.waitForTimeout(1500);
 await p.evaluate(({html,css})=>{
  const st=document.createElement('style');st.textContent=css;document.head.append(st);
  const body=document.querySelector('.panel-screen .panel-body');
  const t=[...body.querySelectorAll('.section-title')].find(e=>e.textContent.trim()==='Расписание');t?.nextElementSibling?.remove();t?.remove();
  const h=html.replace(/__ICON_([a-z-]+)__/g,(m,n)=>icon(n));
  const bar=body.querySelector('.workout-overview');const box=document.createElement('div');box.innerHTML=h;
  const toast=box.querySelector('.sw-toast');if(toast)document.body.append(toast);
  bar.after(...box.childNodes);
  document.querySelectorAll('.lab-badge,[class*="lab-check"]').forEach(e=>e.remove());
 },{html,css});
 await p.waitForTimeout(400);
 await p.screenshot({path:path.join(out,key+'.png')});await p.close();console.log(key);
}
await b.close();})();
