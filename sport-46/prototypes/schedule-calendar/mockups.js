// Макеты «Календарь тренировки» (концепты A/B/C, 12.12.2026): как из виджета расписания открыть календарь и выбрать даты нажатием.
// Открывает лабораторию Sport, страницу «Тренажёрный зал». В приложение не входит.  node mockups.js http://localhost:8765/ /out/dir
const {chromium}=require('playwright');const fs=require('fs'),path=require('path');
const [url,out]=[process.argv[2],process.argv[3]];fs.mkdirSync(out,{recursive:true});
const css=fs.readFileSync(path.join(__dirname,'../schedule-widget/mockups.css'),'utf8')+fs.readFileSync(path.join(__dirname,'mockups.css'),'utf8');
const W=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];const I=n=>`__ICON_${n}__`;
// first: колонка первого числа (0 = Пн). Декабрь 2026 начинается во вторник, январь 2027 — в пятницу.
const grid=(cls,first=1,n=31,today=12)=>{let h=W.map(d=>`<span class="wd">${d}</span>`).join('')+'<span></span>'.repeat(first);for(let d=1;d<=n;d++)h+=`<span class="d ${cls[d]||''}${today&&d<today?' past':''}${d===today?' today':''}">${d}</span>`;return `<div class="sc-grid">${h}</div>`;};
const month=(t='Декабрь 2026')=>`<div class="sc-month">${I('caret-left')}<span>${t}</span>${I('caret-right')}</div>`;
const on=(days,extra={})=>Object.assign(Object.fromEntries(days.map(d=>[d,'on'])),extra);
const head=`<div class="sw-head"><span class="sw-title">${I('calendar-blank')}Расписание тренировки</span><button class="sw-link">Готово</button></div>`;
const time=`<div class="sw-time"><span>Время</span><b>18:00 · 1 ч</b></div>`;
const seg=i=>`<div class="sw-seg"><span${i===0?' class="on"':''}>Только эти дни</span><span${i===1?' class="on"':''}>Каждую неделю</span></div>`;
const save=`<button class="button primary sc-save">Сохранить</button>`;
const act=(a,b)=>`<div class="sw-actions"><button class="button">${a}</button><button class="button">${b}</button></div>`;
const next=(s,b)=>`<div class="sw-next"><small>${s}</small><b>${b}</b></div>`;
const card=b=>`<section class="card sw">${b}</section>`;
const narrow=(sub,hot)=>`<section class="card sw sw-narrow"><button class="sw-bar${hot?' hot':''}">${I('calendar-blank')}<span class="sw-summary-text"><b>Расписание тренировки</b><small>${sub}</small></span>${I('caret-right')}</button></section>`;
const back=`<button class="sc-back">${I('caret-left')}Тренажёрный зал</button>`;
const week=[14,16,18,21,23,25,28,30];
const others={13:'oth',15:'oth',17:'oth',20:'oth',22:'oth',24:'oth',27:'oth',29:'oth',31:'oth'};
const S={
 // A — календарь раскрывается прямо в виджете
 A1:{html:card(head+month()+grid({})+`<p class="sw-hint">Нажми на дни тренировки</p>`)},
 A2:{html:card(head+month()+grid(on(week))+seg(1)+time+save)},
 A3:{html:card(head+month()+grid(on(week,{16:'on sel'}))+next('Только этот день','Ср, 16 декабря, 18:00')+act('Перенести','Отменить'))},
 // B — отдельная страница «Даты тренировки»
 B1:{html:narrow('Не запланировано',true),keep:true},
 B2:{page:'Даты тренировки',html:back+`<section class="card sc-page"><div class="sc-month plain">Декабрь 2026</div>${grid(on(week))}<div class="sc-month plain">Январь 2027</div>${grid(on([1,4,6,8]),4,14,0)}</section><section class="card sc-page">${seg(1)+time+save}</section>`},
 B3:{page:'Даты тренировки',html:back+`<section class="card sc-page"><div class="sc-month plain">Декабрь 2026</div>${grid(on(week,{16:'off sel',17:'on'}))}${next('Перенесена со среды, 16 декабря','Чт, 17 декабря, 18:00')+act('Перенести','Отменить')}</section><section class="card sc-page">${seg(1)+time+save}</section>`},
 // C — общий календарь всех тренировок
 C1:{page:'Календарь',html:back+`<section class="card sc-page">${month()+grid(on(week,others))}<div class="sc-legend"><span><i></i>Тренажёрный зал</span><span><i class="o"></i>другие тренировки</span></div></section>`},
 C2:{page:'Календарь',html:back+`<section class="card sc-page">${month()+grid(on(week,Object.assign({},others,{16:'on sel'})))}</section><section class="card sc-page">${next('Ср, 16 декабря','Тренажёрный зал · 18:00')+act('Перенести','Отменить')}</section>`},
 C3:{page:'Календарь',html:back+`<section class="card sc-page">${month()+grid(on(week,Object.assign({},others,{19:'sel'})))}</section><section class="card sc-page">${next('Сб, 19 декабря','Тренировок нет')+`<p class="sw-hint" style="text-align:left">Поставить «Тренажёрный зал» на этот день</p>`+act('Один раз','Каждую субботу')}</section>`},
};
(async()=>{const b=await chromium.launch();
for(const [key,s] of Object.entries(S)){
 const p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,locale:'ru-RU'});
 await p.goto(url);await p.waitForTimeout(3500);
 await p.getByText('Тренажёрный зал').first().click();await p.waitForTimeout(1500);
 await p.evaluate(({s,css})=>{
  const st=document.createElement('style');st.textContent=css;document.head.append(st);
  const body=document.querySelector('.panel-screen .panel-body');
  const h=s.html.replace(/__ICON_([a-z-]+)__/g,(m,n)=>icon(n));
  const box=document.createElement('div');box.innerHTML=h;
  if(s.page){const head=body.querySelector('.training-heading');head.querySelector('h1').textContent=s.page;[...body.children].forEach(e=>{if(e!==head)e.remove();});head.before(box.querySelector('.sc-back'));head.after(...box.childNodes);}
  else{const old=body.querySelector('.sw');old.after(...box.childNodes);old.remove();}
  document.querySelectorAll('.lab-badge,[class*="lab-check"]').forEach(e=>e.remove());
 },{s,css});
 await p.waitForTimeout(400);
 await p.screenshot({path:path.join(out,key+'.png')});await p.close();console.log(key);
}
await b.close();})();
