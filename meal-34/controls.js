/* Calendar drafts and product facts; no network requests or diary copies. */
(function(root){
'use strict';
var doc=root.document,box,prior,outside=[],draft,edge,month,line,basis='portion',viewportCleanup;
function e(id){return doc.getElementById(id)}
function date(s){return s.split('-').reverse().join('.')}
function modal(title,html,kind,headExtra){
 if(box)close();prior=doc.activeElement;box=doc.createElement('section');box.className='meal-modal '+kind;box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-labelledby','mcTitle');
 var sheet=kind==='mc-product'||kind==='mc-correction';
 box.innerHTML='<div class="mc-shell">'+(sheet?'<button class="mc-grab" id="mcDismiss" aria-label="Закрыть карточку, отменив несохранённые изменения"><span></span></button>':'')+'<header class="mc-head"><h2 id="mcTitle">'+root.escH(title)+'</h2>'+(headExtra||'')+(sheet?'':'<button class="mlIco" id="mcClose" aria-label="Закрыть">×</button>')+'</header>'+html+'</div>';
 if(kind==='mc-product'){
   var shell=box.querySelector('.mc-shell'), heading=doc.createElement('div');
   heading.className='mc-product-heading';
   shell.prepend(heading);
   heading.append(shell.querySelector('.mc-grab'),shell.querySelector('.mc-head'));
 }
 doc.body.appendChild(box);outside=Array.from(doc.body.children).filter(n=>n!==box).map(n=>{var was=n.inert;n.inert=true;return [n,was]});doc.body.classList.add('meal-report-open');var dismiss=e(sheet?'mcDismiss':'mcClose');dismiss.onclick=close;box.addEventListener('click',function(ev){if(ev.target===box)close()});if(sheet){bindSwipe(box.querySelector('.mc-shell'));fitViewport()}
 box.addEventListener('keydown',function(ev){if(ev.key==='Escape'){ev.preventDefault();close()}if(ev.key==='Tab'){var nodes=Array.from(box.querySelectorAll('button,input,select,a[href],summary')).filter(n=>!n.disabled&&n.getClientRects().length),first=nodes[0],last=nodes[nodes.length-1];if(ev.shiftKey&&doc.activeElement===first){ev.preventDefault();last.focus()}else if(!ev.shiftKey&&doc.activeElement===last){ev.preventDefault();first.focus()}}});dismiss.focus({preventScroll:true});
}

// Use the visible viewport while the mobile keyboard is open; never autofocus an input.
function fitViewport(){var vv=root.visualViewport;if(!vv)return;var target=box;function fit(){target.style.setProperty('--mc-viewport-height',vv.height+'px');target.style.top=vv.offsetTop+'px';target.style.bottom='auto';target.style.height=vv.height+'px'}fit();vv.addEventListener('resize',fit);vv.addEventListener('scroll',fit);viewportCleanup=function(){vv.removeEventListener('resize',fit);vv.removeEventListener('scroll',fit)}}
// Swipe starts on the handle/header or at the top of non-interactive content.
// Inputs and horizontal meal chips never trigger dismissal; native scrolling wins below top.
function bindSwipe(shell){
 var start=null;
 function begin(x,y,target){var header=!!target.closest('.mc-grab,.mc-head');if(target.closest('input,select,textarea,a,button')&&!target.closest('.mc-grab'))return;start={x:x,y:y,header:header,top:shell.scrollTop<=1};}
 function finish(x,y){if(start&&(start.header||start.top)&&y-start.y>80&&Math.abs(x-start.x)<Math.min(60,(y-start.y)*.6))close();start=null;}
 shell.addEventListener('touchstart',function(ev){start=null;if(ev.touches.length===1)begin(ev.touches[0].clientX,ev.touches[0].clientY,ev.target)},{passive:true});
 shell.addEventListener('touchend',function(ev){if(ev.changedTouches.length)finish(ev.changedTouches[0].clientX,ev.changedTouches[0].clientY)},{passive:true});
 shell.addEventListener('touchcancel',function(){start=null});
 shell.addEventListener('pointerdown',function(ev){if(ev.pointerType==='touch')return;start=null;begin(ev.clientX,ev.clientY,ev.target)});
 shell.addEventListener('pointerup',function(ev){if(ev.pointerType!=='touch')finish(ev.clientX,ev.clientY)});
 shell.addEventListener('pointercancel',function(){start=null});
}
function close(){if(!box)return;if(viewportCleanup){viewportCleanup();viewportCleanup=null}box.remove();box=null;outside.forEach(x=>x[0].inert=x[1]);outside=[];doc.body.classList.remove('meal-report-open');if(prior&&doc.contains(prior))prior.focus()}
function calendar(){
 var today=root.todayISO(),year=+month.slice(0,4),m=+month.slice(5),maxYear=+today.slice(0,4),months=['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
 e('mcCalendar').innerHTML='<div class="mc-boundaries">'+[['a','От'],['b','До']].map(x=>'<button class="happy-button '+(edge===x[0]?'primary':'')+'" data-edge="'+x[0]+'" aria-pressed="'+(edge===x[0])+'">'+x[1]+'<b>'+date(draft[x[0]])+'</b></button>').join('')+'</div><div class="mc-month"><button class="mlIco" data-month="-1" aria-label="Предыдущий месяц" '+(month==='1900-01'?'disabled':'')+'>‹</button><label><span class="mc-sr">Месяц</span><select id="mcMonth">'+months.map((n,i)=>'<option value="'+(i+1)+'" '+(i+1===m?'selected':'')+' '+(year===maxYear&&i+1>+today.slice(5,7)?'disabled':'')+'>'+n+'</option>').join('')+'</select></label><label><span class="mc-sr">Год</span><input id="mcYear" type="number" inputmode="numeric" min="1900" max="'+maxYear+'" value="'+year+'"></label><button class="mlIco" data-month="1" aria-label="Следующий месяц" '+(month===today.slice(0,7)?'disabled':'')+'>›</button></div><div class="mc-grid">'+['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(n=>'<small>'+n+'</small>').join('')+root.MealReport.calendarDays(month,today).map(d=>d?'<button data-day="'+d.date+'" aria-label="'+date(d.date)+'" aria-pressed="'+(d.date===draft.a||d.date===draft.b)+'" class="'+(d.date>=draft.a&&d.date<=draft.b?'in-range ':'')+(d.date===draft.a||d.date===draft.b?'endpoint':'')+'" '+(d.disabled?'disabled':'')+'>'+d.day+'</button>':'<span></span>').join('')+'</div><p class="happy-note" role="status">'+(edge==='a'?'Выбери начало периода':'Выбери конец периода')+'</p>';
}
function openPeriod(){draft=root.MealReport.copyRange(root.jrRange());edge='a';month=draft.a.slice(0,7);modal('Период журнала','<div id="mcCalendar"></div><div class="happy-actions"><button class="happy-button" id="mcCancel">Отмена</button><button class="happy-button primary" id="mcApply">Применить</button></div>','mc-calendar');calendar();e('mcCancel').onclick=close;e('mcApply').onclick=function(){root.JR_RNG=root.MealReport.copyRange(draft);root.JR_PER='custom';root.JR_ROW=null;close();root.renderJournal();doc.querySelector('[data-per="custom"]').focus()};
 box.addEventListener('click',function(ev){var b=ev.target.closest('button');if(!b)return;if(b.dataset.edge){edge=b.dataset.edge;calendar()}if(b.dataset.day){var picked=root.MealReport.pickDate(draft,b.dataset.day,edge);draft={a:picked.a,b:picked.b};edge=picked.edge;calendar()}if(b.dataset.month){var d=new Date(month+'-15T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+Number(b.dataset.month));month=d.toISOString().slice(0,7);calendar()}});
 box.addEventListener('change',function(ev){if(ev.target.id!=='mcYear'&&ev.target.id!=='mcMonth')return;var y=Math.max(1900,Math.min(+root.todayISO().slice(0,4),Number(e('mcYear').value)||+month.slice(0,4))),m=String(e('mcMonth').value).padStart(2,'0');month=(String(y)+'-'+m);if(month>root.todayISO().slice(0,7))month=root.todayISO().slice(0,7);calendar()});
}
var USDA_TECH_NAMES={
 'prop:usda:1005':'Углеводы по разности (с клетчаткой)',
 'prop:usda:1007':'Зола',
 'prop:usda:1062':'Энергия в килоджоулях',
 'prop:usda:1104':'Витамин А в международных единицах',
 'prop:usda:1110':'Витамин Д в международных единицах',
 'prop:usda:1242':'Витамин Е, добавленный',
 'prop:usda:1246':'Витамин В12, добавленный'
};
/* 22.12.2026: число в карточке — из таблицы. Под названием мелко: сколько идёт в счёт нормы, если у нормы другой пересчёт (витамин A), или из чего
   число посчитано, когда готового в таблице нет (nutrient-forms.js) */
function formNote(f,x,c,grams){
 var t=c.how;
 if(!t&&x.key==='vA'&&c.v>0&&root.MealForms){var d=root.MealForms.day(f,'vA',root.blsVal);if(d-c.v>=c.v*.02&&(d-c.v)*grams/100>=1)t='в норму идёт '+new Intl.NumberFormat('ru-RU',{maximumFractionDigits:0}).format(d*grams/100)+' мкг: EFSA ценит каротин вдвое выше таблицы'}
 return t?'<small class="mc-form">'+root.escH(t)+'</small>':'';
}
/* Meal 31.1 (поручение Астамура 13.11, доска «Проверить карточки ⓘ»): в карточке — состав и коротко, откуда он; методика, исследовательские пояснения
   и служебные сведения остаются в данных каталога, на экран не выводятся. Без легенды значков: ≈ и «следы» понятны сами. */
function factsHTML(f,grams,caption){
 var fs=root.MealReport.fields(root.BLS&&root.BLS.keys),groups=[['main','Калории и БЖУ']].concat(root.MealReport.groups),P=root.MealProducts;
 /* вещества сверх обычного списка (кофеин, теобромин, холин, селен…) — строкой в своей группе, но только у продукта, где база их указала;
    своё свойство каталога с тем же веществом ниже не повторяется (Астамур, 02.12.2026) */
 if(root.HappySubstances&&!f.supplement){var seen={};fs.forEach(function(x){seen[x.key]=1});
  root.HappySubstances.fields.concat(root.HappySubstances.journal||[]).forEach(function(x){if(seen[x.key])return;var field=P.fieldFor(f,x.key);if(P.value(f,x.key,root.blsVal)!=null||field&&field.status==='not_detected')fs.push({key:x.key,title:x.title,unit:x.unit,group:x.group})})}
 var own=f.composition?f.composition.fields.filter(function(x){return x.kind==='custom'&&!(P.aliasOf&&P.aliasOf(x.key,f))}):[];
 function amount(v,unit,status,field){if(root.MealCatalog)return root.MealCatalog.amount(v,unit,field,grams/(f.composition&&f.composition.basisGrams||100));return status==='not_detected'?'Не обнаружено':v==null?'—':new Intl.NumberFormat('ru-RU',{maximumFractionDigits:3}).format(v)+' '+root.escH(unit)}
 return (root.MealCatalog?root.MealCatalog.variantHTML(f,true):'')+'<p class="happy-note">'+root.escH(caption||'На 100 г')+'</p>'+(root.MealUSDA?root.MealUSDA.carbHTML(f,grams):'')+groups.map(g=>'<section class="happy-card"><h3>'+g[1]+'</h3><dl>'+fs.filter(x=>x.group===g[0]).map(x=>{var c=root.MealForms?root.MealForms.card(f,x.key,root.blsVal):{v:root.MealProducts.value(f,x.key,root.blsVal),how:''},n=c.v,field=c.how?null:root.MealProducts.fieldFor(f,x.key);
  return '<div><dt>'+root.escH(x.title)+formNote(f,x,c,grams)+'</dt><dd>'+amount(n==null?null:n*grams/100,x.unit,field&&field.status,field)+'</dd></div>'}).join('')+'</dl></section>').join('')+
 (own.length?'<section class="happy-card"><h3>'+ (f.catalogSource?'Дополнительные показатели источника':'Пользовательские свойства')+'</h3><dl>'+own.map(x=>'<div><dt>'+root.escH(USDA_TECH_NAMES[x.key]||x.name)+(x.mapsTo?' · '+root.escH(x.mapsTo):'')+'</dt><dd>'+amount(x.value==null?null:x.value*grams/f.composition.basisGrams,x.unit,x.status,x)+'</dd></div>').join('')+'</dl></section>':'')+
 
 (root.MealCatalog?root.MealCatalog.infoHTML(f):'')+
 '<p class="happy-note mc-source-attribution">'+root.escH(root.MealCatalog&&root.MealCatalog.sourceFooter(f)|| (f.composition?'Свой продукт':f.b?'BLS 4.0 · Max Rubner-Institut (2025)':f.src==='этикетка'?'По этикетке производителя':f.src==='оценка'?'Оценка Happy Meal':f.src||'Источник не указан'))+
 (!f.catalogSource&&f.b?' <a href="https://www.blsdb.de/" target="_blank" rel="noopener noreferrer">BLS ↗</a>':'')+'</p>';
}
function paintFavorite(){
 var button=e('mcProductFavorite'),on=root.isFav(line.fid);
 button.classList.toggle('on',on);
 button.setAttribute('aria-pressed',String(on));
 button.setAttribute('aria-label',on?'Убрать из избранного':'В избранное');
}
function toggleFavorite(){
 var id=line.fid;
 root.setMealRowFavorite(id,!root.isFav(id));paintFavorite();
}
function facts(){
 if(e('mcProductFavorite'))paintFavorite();
 var f=root.MealProducts.forItem(line,root.FOODS,root.DB),grams=basis==='100'?100:line.g;
 e('mcFacts').innerHTML=factsHTML(f,grams,basis==='100'?'На 100 г':'Порция: '+root.fmt(grams)+' г');
 box.querySelectorAll('[data-basis]').forEach(b=>{b.classList.toggle('primary',b.dataset.basis===basis);b.setAttribute('aria-pressed',String(b.dataset.basis===basis))});
}
function product(l){if(!root.FOODS[l.fid])return;line={fid:l.fid,g:l.g||100,productSnapshot:l.productSnapshot,productRevision:l.productRevision};basis='portion';var food=root.MealProducts.forItem(line,root.FOODS,root.DB),own=(root.DB.foods||[]).some(f=>f.id===l.fid);modal(food.n,(own?'<div class="up-facts-actions"><button class="happy-button" id="mcEdit">Редактировать продукт</button></div>':'')+(l.catalogBrowse?'<button class="happy-button primary mc-catalog-add" id="mcCatalogAdd">Добавить в дневник</button>':'')+'<div class="mc-basis"><button class="happy-button" data-basis="portion">Порция</button><button class="happy-button" data-basis="100">На 100 г</button></div><div id="mcFacts"></div>','mc-product','<button type="button" class="mlStar" id="mcProductFavorite">'+root.STARI+'</button>');e('mcProductFavorite').onclick=toggleFavorite;facts();if(e('mcCatalogAdd'))e('mcCatalogAdd').onclick=function(){var f=root.FOODS[line.fid],mass=f.por['порция']||100;close();root.openMatchLines([{id:'l'+(++root.SEQ),fid:f.id,q:mass,u:'г',g:mass,st:'ok',alts:[],raw:'',name:f.n}],{back:'recipes'});root.M.open=root.M.lines[0].id;root.renderMatch()};if(own)e('mcEdit').onclick=function(){close();root.MealProductEditor.edit(root.FOODS[l.fid])};box.addEventListener('click',ev=>{var v=ev.target.closest('[data-catalog-preview]');if(v){line.fid=v.dataset.catalogPreview;delete line.productSnapshot;delete line.productRevision;e('mcTitle').textContent=root.FOODS[line.fid].n;facts();return}var b=ev.target.closest('[data-basis]');if(b){basis=b.dataset.basis;facts()}});}
function correct(where,id){
 var item=root.lineOf(where,id);if(!item)return;
 var timed=where==='s'||root.M.mode!=='recipe',context={date:root.curDate,item:item,draft:root.M},current=root.MealProducts.forItem(item,root.FOODS,root.DB),selected={fid:item.fid,sec:item.sec||(where==='m'?root.M.sec:root.SECK)},results=[];
 var time=root.mlEntryTime(item,where==='m'?root.M.t:null,where==='m'&&root.M.tm).t||'';
 modal('Корректировка','<p class="mc-correction-name">'+root.escH(current?current.n:item.name||'Продукт')+'</p>'+
   (timed?'<section class="happy-card"><h3>Переместить в</h3><div class="mc-meals" role="group" aria-label="Приём пищи">'+(root.sectionsForDate?root.sectionsForDate(root.curDate):root.DB.sections).map(s=>'<button class="happy-button'+(s.k===selected.sec?' primary':'')+'" data-correction-meal="'+root.escH(s.k)+'" aria-pressed="'+(s.k===selected.sec)+'">'+root.escH(s.t)+'</button>').join('')+'</div></section>':'')+
   '<section class="happy-card"><h3>Заменить продукт</h3><label class="mc-sr" for="mcCorrectionSearch">Найти замену</label><input class="happy-input" id="mcCorrectionSearch" type="search" placeholder="Найти продукт…" autocomplete="off"><p class="happy-note" id="mcCorrectionPicked">Текущий: '+root.escH(current?current.n:item.name||'Продукт')+'</p><div id="mcCorrectionResults"></div></section>'+
   '<div class="mc-basis" role="group" aria-label="Количество для состава"><button class="happy-button" data-basis="portion">Порция</button><button class="happy-button" data-basis="100">На 100 г</button></div><div id="mcFacts"></div>'+
   '<p class="happy-note happy-error" id="mcCorrectionError" role="status" aria-live="polite"></p><footer class="mc-correction-footer"><button class="happy-button" id="mcCorrectionCancel">Отмена</button><button class="happy-button primary" id="mcCorrectionSave">Применить</button></footer>',
   'mc-correction',timed?'<label class="mc-correction-time"><span data-i18n-ctx="clock">Время</span><input id="mcCorrectionTime" class="datePill mlSectionTime" type="text" inputmode="numeric" placeholder="ЧЧ:ММ" aria-label="Время продукта" value="'+root.escH(time)+'"></label>':'');
 line={fid:item.fid,g:item.g||100,productSnapshot:item.productSnapshot,productRevision:item.productRevision};basis='portion';facts();
 var timeInput=e('mcCorrectionTime');
 if(timeInput){var accepted=time;/* 27.4: набор поверх полного времени начинается заново с новой цифры */timeInput.onbeforeinput=function(ev){root.mlTimeRestart(timeInput,ev)};timeInput.oninput=function(ev){var next=root.mlTimeMask(timeInput.value,String(ev.inputType||'').indexOf('delete')===0);if(next===null){timeInput.value=accepted;e('mcCorrectionError').textContent='Часы: 00–23, минуты: 00–59';timeInput.setAttribute('aria-invalid','true')}else{accepted=next;timeInput.value=next;timeInput.removeAttribute('aria-invalid');e('mcCorrectionError').textContent=''}}}
 e('mcCorrectionSearch').oninput=function(){
   var q=this.value.trim();results=q?root.searchLib(q):[];
   e('mcCorrectionResults').innerHTML=results.slice(0,25).map(f=>'<button class="happy-button mc-replacement" data-correction-food="'+root.escH(f.id)+'" aria-pressed="'+(selected.fid===f.id)+'"><span>'+root.escH(f.n)+'</span><small>'+(f.k==null?'—':Math.round(f.k))+' ккал / 100 г</small></button>').join('')+(q&&!results.length?'<p class="happy-note">Продукт не найден</p>':'');
 };
 box.addEventListener('click',function(ev){var b=ev.target.closest('button');if(!b)return;
   if(b.dataset.basis){basis=b.dataset.basis;facts()}
   if(b.dataset.correctionMeal!=null){selected.sec=b.dataset.correctionMeal;box.querySelectorAll('[data-correction-meal]').forEach(n=>{var on=n.dataset.correctionMeal===selected.sec;n.setAttribute('aria-pressed',String(on));n.setAttribute('aria-checked',String(on))})}
   if(b.dataset.correctionFood||b.dataset.catalogPreview){var f=b.dataset.catalogPreview?root.FOODS[b.dataset.catalogPreview]:results.find(f=>f.id===b.dataset.correctionFood);if(!f)return;selected.fid=f.id;line={fid:f.id,g:item.g||100};if(f.id===item.fid){line.productSnapshot=item.productSnapshot;line.productRevision=item.productRevision}facts();e('mcCorrectionPicked').textContent='Выбрано: '+f.n;box.querySelectorAll('[data-correction-food]').forEach(n=>{var on=n.dataset.correctionFood===selected.fid;n.setAttribute('aria-pressed',String(on));n.setAttribute('aria-checked',String(on))})}
 });
 e('mcCorrectionCancel').onclick=close;
 e('mcCorrectionSave').onclick=function(){
   try{root.applyProductCorrection(where,id,{fid:selected.fid,sec:selected.sec,time:timeInput?timeInput.value:''},context)}catch(ex){e('mcCorrectionError').textContent=ex.message;e('mcCorrectionError').scrollIntoView({block:'nearest'});return}
   close();root.keep(where);root.rer(where);root.toast('Изменения сохранены');
 };
}
function plural(n,a,b,c){var m=n%10,h=n%100;return m===1&&h!==11?a:m>=2&&m<=4&&(h<12||h>14)?b:c}
/* Перенести отмеченные записи: три барабана — приём, часы, минуты (просьба Астамура 08.12.2026).
   Приём не начинается раньше конца прежнего и не позже начала следующего — проверка moveProblem в index.html. */
function moveSection(from,ids){
 var items=root.itemsOf(from).filter(x=>ids.indexOf(x.id)>=0);if(!items.length)return;
 var H=root.HappyScreens,date=root.curDate,secs=root.sectionsForDate?root.sectionsForDate(date):root.DB.sections,to=from,time=root.intakeTime(items,[])||root.nowHM(),two=n=>('0'+n).slice(-2);
 var v=+time.slice(0,2)*60+ +time.slice(3);
 var sh=H.sheet({title:'Перенести'});sh.el.classList.add('mc-move-sheet');
 sh.body.innerHTML='<div class="mc-move-wheels"><div data-w="s"></div><div data-w="h"></div><div data-w="m"></div></div><p class="happy-note happy-error mc-move-error" role="status" aria-live="polite"></p><div class="mc-move-tip"></div>'+H.actions({label:'Перенести',action:'save'},{label:'Отмена',action:'cancel'});
 var err=sh.body.querySelector('.mc-move-error'),tipBox=sh.body.querySelector('.mc-move-tip'),save=sh.body.querySelector('[data-hs="save"]');
 var hh=[],mm=[];for(var h=0;h<24;h++)hh.push({value:h,label:two(h)});for(var m=0;m<60;m++)mm.push({value:m,label:two(m)});
 var sw=H.wheel(sh.body.querySelector('[data-w="s"]'),{id:'mc-move-sec',label:'Приём',options:secs.map(s=>({value:s.k,label:s.t})),value:from,onChange:function(k){to=k;ready()}});
 H.wheel(sh.body.querySelector('[data-w="h"]'),{id:'mc-move-h',label:'Часы',options:hh,value:Math.floor(v/60),onChange:function(x){v=x*60+v%60;ready()}});
 H.wheel(sh.body.querySelector('[data-w="m"]'),{id:'mc-move-m',label:'Минуты',options:mm,value:v%60,onChange:function(x){v=Math.floor(v/60)*60+x;ready()}});
 function hm(){return two(Math.floor(v/60))+':'+two(v%60)}
 function ready(){
   var t=hm(),changed=t!==time,target=to!==from?to:null,bad=(target||changed)?root.moveProblem(from,ids,target,changed?t:''):'',tip=bad&&changed?root.moveSuggest(from,ids,target,t):null;
   err.textContent=bad;tipBox.innerHTML=tip?'<button type="button" class="mc-move-tiplink" data-tip="'+root.escH(tip.k)+'">Записать в «'+root.escH(tip.t)+'»</button>':'';
   save.disabled=!!bad||!target&&!changed;
 }
 sh.body.addEventListener('click',function(ev){
   var tb=ev.target.closest('[data-tip]');if(tb){to=tb.dataset.tip;sw.set(to);ready();return}
   var b=ev.target.closest('[data-hs]');if(!b)return;
   if(b.dataset.hs==='cancel'){sh.close();return}
   if(save.disabled)return;
   if(root.curDate!==date){err.textContent='День изменился. Открой перенос заново.';return}
   var t=hm(),changed=t!==time,target=to!==from?to:null,k;
   try{k=root.moveSectionItems(from,ids,target,changed?t:'')}catch(ex){err.textContent=ex.message;return}
   var w=k+' '+plural(k,'запись','записи','записей');sh.close();root.SECSEL=null;root.renderDay();
   if(target){root.openSec(target);root.toast('Перенесено в «'+root.sec(target).t+'» · '+w+(changed?' · '+t:''))}else{root.renderSec();root.toast('Новое время '+t+' · '+w)}
 });
 ready();
}
root.MealReport.openPeriod=openPeriod;root.MealControls={product:product,correct:correct,factsHTML:factsHTML,moveSection:moveSection};
})(window);
