/* Чат бота Sport · ответы пачки S13 (Астамур, 22.12.2026): сделано или только в плане. Разбор — bot/commands-s13.js.
   · programNow — какую программу человек сейчас собирает: открыта правка программы на экране (open) или её только что создали,
     открыли или меняли в чате; следующая фраза о другом её забывает;
   · s13_planDay — «добавь жим в завтрашнюю тренировку»: упражнение идёт в программу, которая стоит в расписании на этот день.
   Claude · 22.12.2026 */
(()=>{
 const X=window.SportBotExtra=window.SportBotExtra||{};
 const own=id=>{const t=id&&templates().find(x=>x.id===id);return t&&!t.recommended?t:null;};
 const ABOUT=/^(?:s3_createProgram|s3_programAdd|s3_planSets|s13_planDay|s7_(?:edit|open|rename)Program|s7_plan\S*|s7_programIcon)$/;
 let talk=null;
 X.programNow=()=>{
  const form=document.getElementById('wf-tpl-form'),open=own(form?.dataset.id);if(open)return {id:open.id,title:open.title,open:true};
  const t=own(talk);return t?{id:t.id,title:t.title,open:false}:null;
 };
 // программу сохранил чат — о ней и речь
 if(typeof storeSportTemplate==='function'){const store=storeSportTemplate;storeSportTemplate=function(t,...rest){const out=store(t,...rest);if(document.body.classList.contains('sport-chat-on')&&t?.id)talk=t.id;return out;};}
 {const done=X.statusDone;X.statusDone=kind=>{done?.(kind);if(!ABOUT.test(kind))talk=null;};}
 for(const k of ['s7_openProgram','s7_editProgram']){const run=X[k];if(run)X[k]=(a,ctx,ui)=>{if(own(a.templateId))talk=a.templateId;run(a,ctx,ui);};}

 X.s13_planDay=(a,ctx,ui)=>{
  const t=dayNow();let day=a.relative?plusDays(t,a.relative==='tomorrow'?1:2):null;
  if(!day)for(let i=0;i<7&&!day;i++){const d=plusDays(t,i);if(new Date(d+'T12:00:00Z').getUTCDay()===a.weekday%7)day=d;}
  const seen=new Set(),list=plannedOccurrences(day,day).filter(o=>o.status!=='cancelled'&&!o.workoutId&&own(o.templateId)&&!seen.has(o.templateId)&&seen.add(o.templateId));
  const add={kind:'s3_programAdd',items:a.items,missing:a.missing||[],query:null};
  if(!list.length)ui.hint(ui.bubble('На '+ruDateText(day)+' в расписании ничего нет.'),'Упражнение можно положить в программу, а программу поставить на этот день.');
  else if(list.length===1)ui.hint(ui.bubble('На '+ruDateText(day)+' стоит «'+own(list[0].templateId).title+'».'),'Упражнение добавится в саму программу.');
  X.s3_programAdd({...add,templateId:list.length===1?list[0].templateId:null,options:list.length>1?list.map(o=>o.templateId):[]},ctx,ui);
 };
})();
