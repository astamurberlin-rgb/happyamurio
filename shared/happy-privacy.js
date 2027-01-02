/* Согласие и разрешения — общие для Day, Meal и Sport (Астамур, 02.01.2027: «это галочка должно быть. Все, и согласие, и возраст»).
 *
 * Три галочки: политика, записи о здоровье с хранением в Германии, возраст от 16 лет. Стоят в форме почты и на экране перед входом
 * через Google, без них кнопки бледные. Кто вошёл без них (аккаунт появился раньше или через «Войти»), отмечает один раз: экраны —
 * в shared/happy-welcome.js. Помощник Amurio спрашивает отдельно, до первой отправки фразы или голоса: до «да» ничего не уходит.
 * Ответы хранит вход (shared/happy-account.js, permit): в аккаунте, копия — на устройстве, поэтому всё работает и без сети.
 *
 * Поменялся смысл галочек или политики — новая VERSION, и каждый отметит их заново. Правка слова номер не меняет.
 *
 *   ticks() — галочки и строка о тесте; ready(box) — отмечены все; consent(how) — запись согласия: 'email' | 'google' | 'account';
 *   given(account) — согласие этой версии уже есть;
 *   allowed(account, 'text' | 'voice') — да, нет или null, если ещё не спрашивали; available(account) — открыт ли помощник аккаунту;
 *   ask(account, {voice, keep}) — лист «Помощник Amurio», обещает да или нет; keep — закрыли лист, прежний ответ остаётся;
 *   request(account, 'text' | 'voice', {voice, again}) — можно ли отправить: ответ уже есть или спросить сейчас; again — человек сам
 *   включает помощника, спросить и после прежнего «Не сейчас»;
 *   open({account, exportData, remove}) — лист «Разрешения» в профиле; leave(…) — скачать записи и удалить аккаунт.
 * — Claude · 02.01.2027 */
(function(root){
'use strict';
const VERSION='2027-01-02',AGE=16,POLICY='https://amurio.app/privacy/';
const S=()=>root.HappyScreens;
const link=(text,cls,more)=>'<a class="'+(cls||'hs-text-link')+'" href="'+POLICY+'" target="_blank" rel="noopener"'+(more||'')+'>'+text+'</a>';
const linkRow=()=>link('Политика конфиденциальности','hs-text-link hs-link-row');
const permits=account=>account?.permits?.()||{};
const stamp=()=>({v:VERSION,at:Date.now(),lang:root.HappyI18n?.lang||'ru'});

/* ── галочки ── */
const tick=(name,text,note)=>'<label class="hs-agree-tick"><input type="checkbox" name="'+name+'" required><span>'+text+(note?'<small>'+note+'</small>':'')+'</span></label>';
function ticks(){
 return '<div class="hs-agree">'+
  tick('privacyConsent','Я принимаю '+link('политику конфиденциальности'))+
  tick('healthConsent','Разрешаю обрабатывать мои '+link('записи о здоровье','',' data-privacy="records"')+' и хранить их в Германии',
   'Для дневника: питание, сон, самочувствие, тренировки, замеры, фото и голос')+
  tick('ageConsent','Мне есть '+AGE+' лет')+
  '<p class="hs-agree-note">Идёт тест: фразы и диктовки, которые бот не понял, уходят текстом на разбор. Перед первым разом спросим отдельно.</p></div>';
}
const ready=box=>[...box.querySelectorAll('input')].every(i=>i.checked);
const consent=how=>({...stamp(),how,policy:true,health:true,age:AGE});
// Номер — дата: согласие из более новой версии приложения подходит и этой.
const given=account=>String(permits(account).consent?.v||'')>=VERSION;
function records(){
 const part=(title,text)=>'<section><h3>'+title+'</h3><p>'+text+'</p></section>';
 S().sheet({title:'Записи о здоровье'}).body.innerHTML='<div class="hs-explain">'+
  part('Что это','Питание и добавки, сон, самочувствие и настроение, тренировки, замеры тела, фото и голосовые заметки.')+
  part('Зачем','Чтобы вести твой дневник и показывать его на всех твоих устройствах.')+
  part('Где','Зашифрованная копия лежит на сервере компании Supabase в Германии, во Франкфурте.')+
  part('Сколько хранится','Пока есть аккаунт.')+
  part('Как отозвать','В любой момент: профиль, «Разрешения». Записи можно скачать, потом аккаунт удалится.')+
  '</div>'+linkRow();
}
// Ссылка внутри подписи открывает лист и галочку не ставит.
root.document?.addEventListener('click',e=>{if(e.target.closest?.('[data-privacy="records"]')){e.preventDefault();records()}});

/* ── помощник Amurio ── */
function allowed(account,what){
 const p=permits(account).assistant;if(!p)return null;
 return what==='voice'&&p.text?p.voice??null:!!p.text;   // в Day и Sport голос никуда не уходит, там о нём не спрашивали
}
/* Открыт ли помощник этому аккаунту: пустой запрос без фразы. 400 — пустил и ждёт фразу, 401 — закрыт. Ответ помним до новой загрузки. */
const known=new Map();
async function available(account){
 const uid=account?.current?.()?.uid;if(!uid||!root.fetch)return false;
 if(known.has(uid))return known.get(uid);
 try{
  const r=await root.fetch(root.HappyAccount.CLOUD.url+'/functions/v1/meal-bot-model',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+await account.token()},body:'{}'});
  if(r.status===400||r.status===401)known.set(uid,r.status===400);
  return r.status===400;
 }catch(e){return false}
}
let asking=null;
function ask(account,o={}){
 if(asking)return asking;
 const was=permits(account).assistant||{},voice=!!o.voice;
 return asking=new Promise(done=>{
  let answer=null;
  const sheet=S().sheet({title:'Помощник Amurio',description:'Разбирает фразы, которые бот не понял. Без него дневник работает как раньше.',onClose:async()=>{
   asking=null;
   // «Не сейчас» на вопрос о голосе прежнее «да» на фразы не отменяет
   if(answer||!o.keep)await account.permit('assistant',{...stamp(),text:!!(answer||was.text),voice:voice?!!answer?.voice:was.voice}).catch(()=>{});
   done(!!allowed(account,o.what));
  }});
  const choice=(name,on,text,note)=>'<label class="hs-agree-tick"><input type="checkbox" name="'+name+'"'+(on?' checked':'')+'><span>'+text+'<small>'+note+'</small></span></label>';
  sheet.body.innerHTML='<div class="hs-choices">'+
   choice('text',was.text,'Разрешаю отправлять ему мои фразы','Набранные и надиктованные, текстом. Их читает Claude, модель компании Anthropic, США. Вместе с ними уходят названия твоих отметок, а в Meal ещё записи дня, похожие прошлые записи и последние сообщения чата.')+
   (voice?choice('voice',was.voice,'Разрешаю отправлять мой голос','В чате Meal речь распознаёт и озвучивает Google Cloud. Запись голоса мы не храним.'):'')+'</div>'+
   '<p class="hs-agree-note">'+(voice?'Фразы и голос':'Фразы')+' могут обрабатывать и вне Европы. Выключить можно в любой момент в профиле.</p>'+linkRow()+
   '<div class="hs-actions"><button type="button" class="hs-btn hs-primary" data-assistant="yes">Включить</button><button type="button" class="hs-btn hs-cancel" data-assistant="no">Не сейчас</button></div>';
  const box=name=>!!sheet.body.querySelector('[name="'+name+'"]')?.checked,yes=sheet.body.querySelector('[data-assistant="yes"]');
  const sync=()=>{yes.disabled=!box('text')};sync();
  sheet.body.addEventListener('change',sync);
  sheet.body.addEventListener('click',e=>{
   const b=e.target.closest('[data-assistant]');if(!b)return;
   if(b.dataset.assistant==='yes')answer={voice:box('voice')};
   sheet.close();
  });
 });
}
async function request(account,what,o={}){
 const now=allowed(account,what);
 if(now||now===false&&!o.again)return now;
 if(!await available(account))return false;
 return ask(account,{...o,what,keep:now===false});
}

/* ── «Разрешения» в профиле ── */
const when=p=>'Дано '+S().dateText(new Date(p.at).toLocaleDateString('sv'));   // «sv» пишет дату как 2027-01-02
function open(o){
 const A=o.account,uid=A.current()?.uid,sheet=S().sheet({title:'Разрешения'});
 const row=(name,title,note,on)=>'<div class="hs-switch-row hs-permit"><span><b>'+title+'</b><small>'+note+'</small></span>'+
  '<button type="button" class="hs-switch" role="switch" aria-label="'+title+'" aria-checked="'+on+'" data-permit="'+name+'"><b></b></button></div>';
 let helper=!!permits(A).assistant;
 function paint(){
  const {consent:c,assistant:a}=permits(A);
  sheet.body.innerHTML='<div class="hs-permits">'+
   row('consent','Записи о здоровье','Сервер в Германии.'+(c?' '+when(c):''),!!c)+
   (helper?row('assistant','Помощник Amurio',a?.text?when(a):'Не дано',!!a?.text):'')+'</div>'+
   '<p class="hs-agree-note">Без разрешения на записи дневник не работает: их можно скачать, потом аккаунт удалится.</p>'+linkRow();
 }
 paint();
 if(!helper)available(A).then(yes=>{if(yes&&!sheet.closed){helper=true;paint()}});
 sheet.body.addEventListener('click',async e=>{
  const b=e.target.closest('[data-permit]');if(!b||A.current()?.uid!==uid)return;
  if(b.dataset.permit==='consent'){sheet.close();leave(o,'Отозвать разрешение?','Оставить');return}
  if(b.getAttribute('aria-checked')==='true')await A.permit('assistant',{...stamp(),text:false}).catch(err=>S().toast(err.message));
  else await ask(A,{voice:A.app==='meal',keep:true});
  if(!sheet.closed)paint();
 });
}
/* Без разрешения на записи дневник не работает: скачать их и удалить аккаунт — или передумать. */
function leave(o,title,stay){
 const sheet=S().sheet({title,description:'Без разрешения на записи дневник не работает. Записи можно скачать, потом аккаунт удалится.'});
 sheet.body.innerHTML='<div class="hs-actions">'+(o.exportData?'<button type="button" class="hs-btn hs-glass-btn" data-leave="export">Скачать данные</button>':'')+
  '<button type="button" class="hs-btn hs-delete-confirm" data-leave="remove">Удалить аккаунт</button>'+
  '<button type="button" class="hs-btn hs-cancel" data-leave="stay">'+stay+'</button></div>';
 sheet.body.addEventListener('click',e=>{
  const b=e.target.closest('[data-leave]');if(!b)return;
  if(b.dataset.leave==='export'){o.exportData();return}
  sheet.close();if(b.dataset.leave==='remove')o.remove();
 });
}
root.HappyPrivacy={VERSION,POLICY,ticks,ready,consent,given,allowed,available,ask,request,open,leave,link};
})(typeof globalThis!=='undefined'?globalThis:this);
