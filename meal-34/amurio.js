/* Amurio в основном Meal (11.12.2026, решение Астамура): правила бота + Haiku под переключателем «Amurio (Haiku)» в разделе
 * «Для разработчика». Файл грузится, только когда переключатель включён (index.html, MealAmurio); у остальных бот на правилах.
 *
 * Сначала правила бота: что они записывают целиком или о чём сами спрашивают — пишут они, бесплатно. Остальное — функция
 * meal-bot-model (Haiku 5.5). Модель в дневник сама не пишет: каждую строку разбора записывает бот приложения в ЭТОТ дневник
 * (настоящий дневник вошедшего). Править и удалять — только записи не старше 5 минут (замок на сервере).
 * Вход: временный пропуск настоящего входа Meal (MealData.account.token()); функция пускает только аккаунт владельца.
 * Вопрос без ответа в базе — поиск в интернете (mode "web", пределы на сервере). Разговор голосом — Google (распознавание и
 * голос Charon, месячный предел на сервере), при отказе или пределе — бесплатно голосом телефона.
 * Было: пробная копия try/meal-haiku (scripts/lab/haiku-chat.js, 05–11.12.2026).
 * — Claude · 11.12.2026 */
(function(){
'use strict';
var FN='https://geqziziycpclhnucnsyx.supabase.co/functions/v1/meal-bot-model';
if(typeof MealBot==='undefined'||window.HaikuChat)return;
var ON_KEY='meal-amurio';
function amurioOn(){try{return MealBot.on()&&localStorage.getItem(ON_KEY)==='1'}catch(e){return false}}
function hdr(at){return {'content-type':'application/json',authorization:'Bearer '+at}}
async function token(){try{return MealData&&MealData.account?await MealData.account.token():null}catch(e){return null}}
var NOLOGIN='<p>Amurio не видит входа в Meal. Войди в аккаунт и попробуй ещё раз.</p>';
var NOACCESS='<p>Amurio пока работает только для аккаунта владельца. Бот отвечает правилами.</p>';
var NOTE=[],ADDED={}, lastQA=null, prev=null, pending=null, spent=0, count=0, asks={}, askSeq=0;
function pad(n){return String(n).padStart(2,'0')}
function localNow(){var d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+'T'+pad(d.getHours())+':'+pad(d.getMinutes())+':'+pad(d.getSeconds())}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function nameOf(x){var f=x.fid&&FOODS[x.fid];return f?f.n:(x.name||x.n||'продукт')}
function records(today){
 var out=[];
 Object.keys(DB.days||{}).forEach(function(d){
  if(d!==today&&!(ADDED.__days&&ADDED.__days[d]))return;
  (DB.days[d].items||[]).forEach(function(x){
   out.push({id:x.id,date:d,time:x.t||'',product:nameOf(x),amount:x.q!=null?x.q:null,unit:x.u||'',added:ADDED[x.id]||'2000-01-01T00:00:00'});
  });
 });
 return out;
}
function allIds(){var s={};Object.keys(DB.days||{}).forEach(function(d){(DB.days[d].items||[]).forEach(function(x){s[x.id]=d})});return s}
function findItem(id){var ds=Object.keys(DB.days||{});for(var i=0;i<ds.length;i++){var it=DB.days[ds[i]].items||[];for(var j=0;j<it.length;j++)if(it[j].id===id)return {date:ds[i],item:it[j]}}return null}
function num(v){return String(v).replace('.',',')}
/* размер без числа («американо большой») — мера тоже идёт в фразу: без неё бот брал чужое число (17.12.2026: «Американо 3 шт») */
function phraseOf(c){return [c.product,c.amount!=null?num(c.amount)+(c.unit?' '+c.unit:''):(c.unit&&!/^(?:г|гр|мл|шт|кг|л)\.?$/.test(c.unit)?c.unit:''),c.time?'в '+c.time:''].filter(Boolean).join(' ')}
function refresh(){try{save()}catch(e){}try{renderDay()}catch(e){}}
/* строку разбора записывает бот приложения: как фразу, на нужный день */
var BATCH=0;   // команды одного ответа Amurio: бот дописывает их в один список без строки «Добавил … выше» (17.12.2026)
function write(chat,c,t,result,batch){
 var today=t.slice(0,10);
 if(!c.time&&(!c.date||c.date===today))c=Object.assign({},c,{time:t.slice(11,16)});   // время не названо — время фразы (иначе бот приложения ставит время приёма)
 var before=allIds(),m={id:'m'+(++chat.seq),who:'me',kind:'text',text:phraseOf(c)};if(batch)m.batch=batch;
 if(c.date&&c.date!==today)m.at=new Date(c.date+'T12:00:00');
 var h='';try{h=MealBot.feed(chat,m)||'';if(result)result.ok=true}catch(e){h='<p>Не получилось записать «'+esc(m.text)+'».</p>'}
 var after=allIds(),ids=Object.keys(after).filter(function(id){return !before[id]});
 if(result)result.ids=ids;
 ids.forEach(function(id){ADDED[id]=t;(ADDED.__days=ADDED.__days||{})[after[id]]=1;
  var f=findItem(id);if(f)NOTE.push('Записал: '+nameOf(f.item)+(f.item.q!=null?' '+f.item.q+' '+(f.item.u||''):'')+(f.item.t?' в '+f.item.t:'')+(f.date!==today?' ('+f.date+')':''))});
 return h;
}
function remove(id){var f=findItem(id);if(!f)return null;NOTE.push('Убрал: '+nameOf(f.item)+(f.item.t?' из '+f.item.t:''));DB.days[f.date].items=DB.days[f.date].items.filter(function(x){return x.id!==id});refresh();return f}
function change(chat,c,t){
 var f=findItem(c.target);if(!f)return '<p>Не нашёл запись, которую надо поправить.</p>';
 var x=f.item,merged={product:c.product||nameOf(x),amount:c.amount!=null?c.amount:x.q,unit:c.amount!=null?c.unit:x.u,time:c.time||x.t||'',date:c.date||f.date};
 /* Не отдаём исправление в чужой незаконченный диалог: он может записать другой продукт. */
 var S=chat.bot;
 if(S&&((S.pend||[]).length||S.ask||S.offer||S.steps))return '<p>Сначала закончи или отмени предыдущий вопрос. Исходную запись оставил.</p>';
 var prev=(S&&S.commits||[]).slice(),result={},h=write(chat,merged,t,result);S=chat.bot;
 var fresh=(S&&S.commits||[]).filter(function(cm){return prev.indexOf(cm)<0}),cm=fresh.length===1?fresh[0]:null;
 /* Новый ID сам по себе не доказывает успешную запись: исключение, частичный ответ, незакрытый вопрос, иной день или нет commit. */
 if(!result.ok||!cm||cm.undone||!result.ids.length||!cm.add||cm.add.length!==result.ids.length||
    !cm.add.every(function(a){return a.date===merged.date&&result.ids.indexOf(a.item.id)>=0})||
    (S.pend||[]).length||S.ask||S.offer||S.steps||/В базе нет:|не записал|не получилось записать/i.test(h)){
  var msg='Исходную запись оставил. Замена не завершена.';
  if(result.ids&&result.ids.length)msg+=' Часть новых записей появилась — проверь дневник перед повтором.';
  NOTE.push(msg);return '<p>'+esc(msg)+'</p>'+h;
 }
 /* Штатная отмена Meal удалит новую запись и вернёт прежнюю со всеми полями и датой. */
 cm.del=(cm.del||[]).concat([f]);cm.msg='Отменил замену. Прежнюю запись вернул.';
 remove(c.target);
 return '<p>Убрал «'+esc(nameOf(x))+'»'+(x.t?' из '+esc(x.t):'')+'.</p>'+h;
}
function meta(j){return '<p class="mlHint">Amurio · Haiku 5.5 · '+(j.ms_model?num((j.ms_model/1000).toFixed(1))+' с':'?')+' · $'+(j.cost_usd||0).toFixed(5)+(j.guarded?' · замок 5 минут':'')+' · за сессию $'+spent.toFixed(4)+'</p>'}
function buttons(list,key){return '<div class="mbChips">'+list.map(function(o,i){return '<button type="button" class="chip" data-haiku-ask="'+key+'" data-haiku-opt="'+i+'">'+esc(o)+'</button>'}).join(' ')+'</div>'}
var NOANS=/Этого я пока не знаю|Пока так не умею|Пока не знаю|такой карточки в справочнике ещё нет|В базе нет: «|Не понял, какой продукт/;   // «Не понял, какой продукт» — правила не узнали продукт в вопросе: пересказ Haiku, потом поиск (17.12.2026)
var QUESTION={short_question:1,advice:1,records_question:1};
function plain(h){return String(h||'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim()}
function sourcesHTML(list){return list&&list.length?'<p class="mlHint">Источники: '+list.map(function(x){return '<a href="'+esc(x.url)+'" target="_blank" rel="noopener noreferrer">'+esc(x.title)+'</a>'}).join(', ')+'</p>':''}
/* вопрос, на который в базе нет ответа: Haiku ищет в интернете; случай пишется в журнал на сервере */
async function webTurn(chat,text,ctx,slot,at,t,gap){
 var nowMs=Date.parse(t+'Z'),body={mode:'web',text:gap&&gap.ask||text,now:t};
 if(gap)body.gap={id:gap.id||null,v:gap.v,ask:gap.ask||''};
 else if(lastQA&&nowMs-lastQA.ms<600e3)body.previous={text:lastQA.text,answer:lastQA.answer};
 var j;
 try{var r=await fetch(FN,{method:'POST',headers:hdr(at),body:JSON.stringify(body)});
  j=await r.json().catch(function(){return {}});j.http=r.status}catch(e){j={http:0}}
 if(j.http===429){show(chat,slot,'<p>В базе ответа нет, а поиски в интернете на сегодня кончились (30 в день). Вопрос можно задать завтра.</p>',ctx);return}
 if(j.http!==200||!j.answer){show(chat,slot,'<p>В базе ответа нет, и найти в интернете не получилось ('+esc(j.error||'нет связи')+').</p>',ctx);return}
 spent+=j.cost_usd||0;lastQA={ms:nowMs,text:text,answer:j.answer,id:slot.id,know:!!gap,from:gap?sourcesHTML(j.sources)||'<p>Источника у этого ответа нет.</p>':''};
 if(gap)HappyKnowledge.forget();
 show(chat,slot,'<p>'+esc(j.answer)+'</p>'+sourcesHTML(j.sources)+
  '<p class="mlHint">'+(j.searches?'В базе ответа нет — нашла в интернете':'Ответ без источника: Amurio не искал, в базу знаний не берём, вопрос записан как пробел')+' · '+num(((j.ms_model||0)/1000).toFixed(1))+' с · $'+(j.cost_usd||0).toFixed(4)+
  ' · поисков сегодня '+(j.used_today||0)+' из '+(j.limit||30)+(j.logged===false?' · в журнал не записалось':'')+'</p>',ctx);
}
/* ── вопрос к базе знаний ──
   Правила не ответили — чем отвечать, решает Haiku (mode "know"). Телефон прикладывает оглавление базы и пять самых похожих карточек целиком,
   обратно приходит только решение: карточка, правила приложения, справка, «к врачу», поиск, «не наша тема» или номер помощи. Текст карточки и источники
   показывает телефон. Самих записей дневника в запросе нет, числа в ответе правил закрыты знаком «…». Тревожную фразу, которую
   узнали правила, сюда не отправляем: на неё сразу отвечает текст помощи. */
var KSAY={kept:'В дневник ничего не записал.',none:'Этого я пока не знаю.',records:'В записях этого нет.',
 doctor:'С вопросами о болезнях, беременности, детях и лекарствах — к врачу. Я даю только общие советы для здоровых взрослых.',
 off:'Я отвечаю про еду, сон, самочувствие, привычки и тренировки.',fact:'Общеизвестное, без источника.',
 plain:'Это общеизвестное, отдельного источника у меня нет.',under:'Источник, если он есть, указан под ответом.'};
var KWAIT=15000;
function canKnow(){var K=window.HappyKnow,B=window.HappyKnowledge;return !!(K&&K.card&&B&&B.top&&K.lang()==='ru')}
/* «а перед сном?» сразу после ответа — продолжение. Без знака вопроса (голос) — тоже, если в словах нет еды: «а на ужин рис» — запись */
function follows(chat,m){
 var t=String(m.text||'').trim(),i=chat.msgs.indexOf(m);
 if(!lastQA||!lastQA.know||i<1||chat.msgs[i-1].id!==lastQA.id||Date.parse(localNow()+'Z')-lastQA.ms>600e3)return false;
 if(!/^(?:а|и)\s/i.test(t)||t.split(/\s+/).length>6)return false;
 return /\?$/.test(t)||!seesFood(m);
}
/* видит ли разбор еду во фразе; считается один раз на фразу */
var PR={};
function probed(m){
 if(PR.id!==m.id||PR.text!==m.text){PR={id:m.id,text:m.text,r:null};try{PR.r=MealBot.probe({id:m.id,who:'me',kind:'text',text:m.text,eaten:m.eaten})}catch(e){}}
 return PR.r;
}
function seesFood(m){var r=probed(m);return !!(r&&r.n>0)}
/* правила задали вопрос или ведут настройку и ждут ответа */
function waiting(S){return !!(S.ask||S.pend&&S.pend.length||S.offer||S.mealWait||S.whenAsk||window.MealBotSteps&&MealBotSteps.active(S))}
var ORDER=/^(?:удали|убери|сотри|отмени|верни|перенеси|перемести|замени|поменяй|исправь|поправь|перепиши|запиши|добавь|внеси|открой|покажи|включи|выключи|поставь|настрой|создай|заведи|повтори|скопируй|напомни|разбуди|посоветуй|составь|сделай|посчитай|найди|проверь)(?=[\s,.!?]|$)/i;
var TAKEN=/(?:^|\s)(?:с?ъел[аи]?|поел[аи]?|ел[аи]?|с?кушал[аи]?|выпил[аи]?|пил[аи]?|принял[аи]?|запиши|добавь|таблет\S*|капсул\S*)(?=[\s,.!?]|$)/i;
/* вопрос по форме; «портит ли кофе зубы», «вредна ли соль» тоже вопрос: в общем happy-know.js «ли» узнаётся только после «можно», «нужно» и похожих слов.
   «кофе обезвоживает или нет» — то же самое */
function asksIt(t){return HappyKnow.isQuestion(t,true)||/^(?:(?:а|и|ну|скажи|подскажи)\s+)?[а-яё-]+\s+ли(?=[\s,?]|$)/i.test(t)||/\sили\s+нет[\s?!.]*$/i.test(t)}
/* количество без названия еды («двумя ложками», «не 140, а 210») — уточнение для правил, а не жалоба */
var PART=/\d|(?:^|\s)(?:грамм|гр(?=\s|$)|мл|литр|кило|штук|ложк|ложеч|тарел|полтарел|миск|стакан|чаш|круж|порци|кус(?:ок|оч|к)|полови|столько)/i;
/* привычка, а не запись: «пью мало воды», «ем много сладкого», «почти не ем овощи». Количества в ней нет, стакан воды из неё не запишешь */
var HABIT=/(?:^|[\s,])(?:(?:мало|много|редко|часто|слишком|почти\s+не)\s+(?:ем|пью)|(?:ем|пью)\s+(?:мало|много|редко|часто|слишком))(?=[\s,.!?]|$)/i;
function habit(t){return HABIT.test(t)&&!TAKEN.test(t)&&!PART.test(t)}
/* Фраза для базы знаний: вопрос или жалоба, похожая на карточку («не могу уснуть из-за стресса»). Не о своих записях и не команда.
   Если разбор видит во фразе еду, она идёт прежним путём: ни одна запись не должна потеряться. Жалоба без вопроса — от трёх слов и
   не рассказ о съеденном или принятом («две таблетки витамина С»). */
function knowAsk(chat,m){
 var t=String(m&&m.text||'').trim();
 if(pending||!t||!canKnow()||ORDER.test(t))return false;
 if(follows(chat,m))return true;
 if(HappyKnow.personal(t))return false;
 var asks=asksIt(t),digit=/\d/.test(t);
 if(asks&&!digit)return true;
 if(waiting(MealBot.state(chat)))return false;   // «пятипроцентный?» — ответ на вопрос правил
 if(habit(t))return true;
 if(!asks&&!/\?$/.test(t)&&(digit||t.split(/\s+/).length<3||TAKEN.test(t)))return false;
 if((digit||!/\?$/.test(t))&&!HappyKnowledge.near(t))return false;
 return !seesFood(m);
}
/* Правила ответили, но и в базе есть карточка об этом: чей ответ о том, что спросили, решает Haiku. Сразу показываем: помощь и медицинские отказы,
   точный ответ базы (S.final), состав продукта («Это справка из базы.»), всё, что изменило дневник, и вопрос самих правил — его ждёт человек.
   Беду узнаём ещё раз: такая фраза к Haiku не уходит, в каком бы месте бота на неё ни ответили. */
function judged(chat,m,h,was,same){
 var S=MealBot.state(chat);
 if(S.final===m.id||HappyKnowledge.crisis(m.text)||!same||was!==acted(S)||waiting(S)||/^(?:Записал|Добавил|Удалил|Убрал|Заменил|Перен[её]с|Отменил|Вернул|Поставил|Включил|Выключил|Открыл|Сохранил|Готово)/.test(plain(h))||/Это справка из базы\./.test(h)&&!/нет данных для этого продукта/.test(h))return false;
 return HappyKnowledge.near(follows(chat,m)?lastQA.text+' '+m.text:m.text);
}
function acted(S){return (S.commits||[]).length+'/'+(S.acts||[]).length}
/* «Это не про еду, сюда не записал: «живот крутит»» — не ответ, а отсылка в другое приложение. Рассказу о дне («проснулся в семь, погулял») её хватает.
   На вопрос и жалобу («болит зуб, что выпить», «чувствую себя одиноко») отвечает Haiku, а отсылка остаётся на случай, если ему нечего сказать */
var ASIDE=/^Это не про еду, сюда не записал/,
 DAYLOG=/\d|(?:^|[\s,])(?:проснул|встал|л[её]г(?:ла)?(?=[\s,.!]|$)|уснул|заснул|(?:по)?спал|выспал|(?:по|от)?работал|(?:по|про)?гулял|медитировал|(?:по)?читал|принял|был[аи]?(?=[\s,.!]|$)|пробежал|(?:по)?бегал|(?:по|про)?плавал|проплыл|отжал|отжимал|подтянул|подтягивал|приседал|(?:по)?качал|(?:по)?тренировал|(?:по|про)?занимал|сходил|ходил|сделал|про[шй]|прош[её]л|(?:по)?катал|проехал)/i;
function aside(m,h){return canKnow()&&ASIDE.test(plain(h))&&(asksIt(m.text)||!DAYLOG.test(m.text))}
/* ответ правил для Haiku — без кнопок, подписи, скобок и чисел: цифры дневника не уходят, а о чём ответ, видно и так */
function hushed(t){return String(t||'').replace(/&nbsp;/g,' ').replace(/\s*\([^)]*\)/g,'').replace(/\d+(?:[.,:\s–-]\d+)*/g,'…').slice(0,300)}
function ruleSays(h){return hushed(spoken(h))}
/* «откуда это?» после ответа не из базы; о карточке базы на это отвечает сама база */
function whenceTurn(chat,m,ctx){
 if(!canKnow()||!lastQA||!lastQA.from||Date.parse(localNow()+'Z')-lastQA.ms>600e3||!HappyKnowledge.whence(m.text))return false;
 NOTE=[];var slot={id:'b'+(++chat.seq),who:'bot',kind:'typing',text:''};chat.msgs.push(slot);chat.busy++;
 show(chat,slot,lastQA.from,ctx);return true;
}
/* правила бота на вопрос: еду не разбирают, в дневник не пишут; ответа нет — пустая строка */
function ruled(ctx,m,text){
 var h='';try{h=ctx.respond(Object.assign({},m,{text:text,serviceOnly:true,haiku:canKnow()}))||''}catch(e){h=''}
 var t=plain(h);return !t||NOANS.test(t)||SVCNO.test(t)?'':h;
}
async function knowTurn(chat,m,ctx,text,slot,rule){
 var B=HappyKnowledge,q=String(text).trim(),back=follows(chat,m)?lastQA:null;
 if(!slot){NOTE=[];slot={id:'b'+(++chat.seq),who:'bot',kind:'typing',text:'Amurio думает'};chat.msgs.push(slot);chat.busy++;ctx.render()}
 var at=await token();
 if(!at&&!rule){show(chat,slot,NOLOGIN,ctx);return}
 var t=localNow(),nowMs=Date.parse(t+'Z'),all=B.titles(),j={http:0},
  body={mode:'know',text:q,now:t,via:m.voice?'voice':'chat',v:B.version(),titles:all.map(function(e){return e.q}),
   cards:B.top(back?back.text+' '+q:q).map(function(x){var i=all.findIndex(function(e){return e.id===x.id});return {n:i+1,a:all[i].a||'Срочно: звонить в скорую.'}})};
 if(back)body.previous={text:back.text,answer:back.title||hushed(back.answer),card:!!back.title};
 var away=!!rule&&ASIDE.test(plain(rule));
 if(rule&&!away)body.rule=ruleSays(rule);
 var stop=new AbortController(),timer=setTimeout(function(){stop.abort()},KWAIT);
 if(at)try{var r=await fetch(FN,{method:'POST',headers:hdr(at),body:JSON.stringify(body),signal:stop.signal});
  j=await r.json().catch(function(){return {}});j.http=r.status}catch(e){j={http:0}}
 clearTimeout(timer);
 if(!rule&&(j.http===401||j.http===403)){show(chat,slot,NOACCESS,ctx);return}
 var d=j.http===200&&j.result&&j.result.do?j.result:null,html='',title='';   // без do — на сервере ещё прежняя функция
 var say=function(h,from){
  if(!title)HappyKnowledge.forget();
  lastQA={ms:nowMs,text:q,answer:spoken(h),title:title,from:title?'':'<p>'+esc(from||KSAY.under)+'</p>',id:slot.id,know:true};
  show(chat,slot,h+(d?meta(j):''),ctx)};
 var line=function(a,b){return '<p>'+esc(a)+'</p><p class="mlHint">'+esc((b?b+' ':'')+KSAY.kept)+'</p>'};
 var again=slot.vague?'<p>'+esc(slot.vague)+'</p>':'';
 if(!d&&again){show(chat,slot,again,ctx);return}
 if(!d){   /* нет входа, доступа, связи или ответа — как без Haiku: ответ правил, карточка по словам или честное «не знаю» */
  if(rule){say(rule+'<p class="mlHint">Правила бота · без Haiku · $0</p>');return}
  var e=B.find(q);if(e){html=MealBot.knowCard(e.id);title=e.q}
  say((html||line(KSAY.none))+'<p class="mlHint">Amurio не ответил ('+esc(j.error||'нет связи')+').</p>');return;
 }
 spent+=j.cost_usd||0;count++;prev={ms:nowMs,text:q};setTimeout(spendShow,800);
 if(j.turn_id)slot.turn={id:j.turn_id,at:at};
 /* тревожная фраза другими словами, чем знают правила: тот же текст помощи, и следующей фразе она уже не «прошлый вопрос» */
 if(d.do==='help'){prev=lastQA=null;show(chat,slot,MealBot.knowCard('crisis')+meta(j),ctx);return}
 if(d.do==='card'&&all[d.card-1]){html=MealBot.knowCard(all[d.card-1].id);if(html){title=all[d.card-1].q;say(html);return}}
 if(d.do==='own'){
  html=d.ask&&ruled(ctx,m,d.ask)||rule||'';if(html){say(html);return}   // в ask — вопрос попроще: ответ правил был не о том
  if(HappyKnow.personal(d.ask||q)){say(line(KSAY.records));return}
 }
 if(d.do==='fact'&&d.text){say(line(d.text,KSAY.fact),KSAY.plain);return}
 if(d.do==='doctor'){say(line(KSAY.doctor));return}
 if((d.do==='off'||d.do==='own')&&again){show(chat,slot,again+meta(j),ctx);return}
 if(d.do==='off'){say(away?rule:line(KSAY.off));return}
 slot.text='Ищу в интернете';ctx.render();
 return webTurn(chat,q,ctx,slot,at,t,{ask:d.ask,id:j.gap_id,v:B.version()});
}
/* журнал разговоров: что копия в итоге показала (текст ответа без кнопок и подписи) */
function outcome(tr,html){
 var d=document.createElement('div');d.innerHTML=html;
 d.querySelectorAll('.mlHint,button,form').forEach(function(x){x.remove()});
 var t=(NOTE.length?NOTE.join('; ')+(plain(d.innerHTML)?' · ':''):'')+plain(d.innerHTML);NOTE=[];
 t=t.slice(0,1200)||'(пусто)';
 try{fetch(FN,{method:'POST',headers:hdr(tr.at),
  body:JSON.stringify({mode:'outcome',id:tr.id,text:t,now:localNow()})}).catch(function(){})}catch(e){}
}
function show(chat,slot,html,ctx){
 chat.busy--;
 var i=chat.msgs.indexOf(slot);if(i<0)return;
 chat.msgs[i]={id:slot.id,who:'bot',kind:'reply',html:html};if(slot.turn)chat.msgs[i].haikuTurn=slot.turn.id;   /* журнал разговоров (bot-journal.js) связывает ответ с разбором Haiku */
 var say=NOTE.length?NOTE.join('. ').replace(/ в \d\d:\d\d/g,'')+'.':'';
 if(slot.turn)outcome(slot.turn,html);
 if(chat===D)ctx.render();
 if(talk)speakThen(say&&!/<button|data-haiku-ask/.test(html)?say:spoken(html),listen);
}
/* ── разговор голосом ── */
var SR=window.SpeechRecognition||window.webkitSpeechRecognition, talk=false, rec=null, quiet=0, btn=null;
function spoken(html){
 var d=document.createElement('div');d.innerHTML=html;
 d.querySelectorAll('.mlHint,.mbChips,button').forEach(function(x){x.remove()});
 var t=plain(d.innerHTML);
 if(!t&&/data-food-receipt/.test(html))t='Записал.';
 return t.slice(0,320);
}
var heard=false;   // голос телефона хоть раз зазвучал (onstart) — иначе подскажем про беззвучный режим
/* русские голоса телефона: сначала выбранный человеком, потом улучшенный (Enhanced/Premium), потом любой */
function ruVoices(){try{return speechSynthesis.getVoices().filter(function(x){return /^ru/i.test(x.lang)})}catch(e){return []}}
function voiceRank(x){return /premium|высок/i.test(x.name)?2:/enhanced|улучш/i.test(x.name)?1:0}
function ruVoice(){
 var v=ruVoices();
 for(var i=0;i<v.length;i++)if(v[i].name===selectedPhone)return v[i];
 return v.slice().sort(function(a,b){return voiceRank(b)-voiceRank(a)})[0]||null;
}
function voiceNote(){
 var v=ruVoices(),cur=ruVoice();
 if(ttsMode()==='google')return 'Голос Google: '+googleVoice()+'.';
 if(!v.length)return 'Русского голоса в этом браузере нет.';
 return 'Голос телефона: '+(cur?cur.name:'?')+(v.length>1?'; «другой голос» — сменить':'')+'. «Голос Google» — сравнить.';
}
/* кто читает вслух: голос телефона (бесплатно) или Google Chirp 3 HD через функцию (ключ только на сервере) */
var GOOGLE_VOICES=['Aoede','Kore','Leda','Charon','Puck','Orus'];
var VOICE_MODE_KEY='meal-haiku-amurio-voice-mode'; // прежнее переключение на телефон не переносим в новый выбор
var selectedTts='google',selectedGoogle='Charon',selectedPhone=null;
try{
 if(localStorage.getItem(VOICE_MODE_KEY)==='phone')selectedTts='phone';
 var savedGoogle=localStorage.getItem('meal-haiku-google-voice');
 if(GOOGLE_VOICES.includes(savedGoogle))selectedGoogle=savedGoogle;
 selectedPhone=localStorage.getItem('meal-haiku-voice');
}catch(e){}
function ttsMode(){return selectedTts}
function googleVoice(){return selectedGoogle}
function setTts(mode){selectedTts=mode;try{localStorage.setItem(VOICE_MODE_KEY,mode)}catch(e){}}
function setPhoneVoice(voice){selectedPhone=voice;try{localStorage.setItem('meal-haiku-voice',voice)}catch(e){}}
var AUD=null,gWarn=false;
function unlockAudio(){   // iOS даёт играть звук только после касания: заводим один плеер прямо в нажатии
 try{if(!AUD){AUD=new Audio();AUD.preload='auto'}AUD.muted=true;AUD.src='data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';var p=AUD.play();if(p&&p.catch)p.catch(function(){})}catch(e){}
}
/* меры вслух словами (06.12.2026, Астамур: «150 г» голос читал «150 года»): «150 г» → «150 граммов», «1 шт» → «1 штука» */
var UNITS={'г':['грамм','грамма','граммов'],'гр':['грамм','грамма','граммов'],'кг':['килограмм','килограмма','килограммов'],'мл':['миллилитр','миллилитра','миллилитров'],
 'л':['литр','литра','литров'],'ккал':['килокалория','килокалории','килокалорий'],'шт':['штука','штуки','штук'],'%':['процент','процента','процентов'],
 'чл':['чайная ложка','чайные ложки','чайных ложек'],'стл':['столовая ложка','столовые ложки','столовых ложек']};
function unitWord(n,u){var f=UNITS[u];if(/[.,]/.test(n))return u==='шт'?'штуки':u==='чл'?'чайной ложки':u==='стл'?'столовой ложки':f[1];
 var k=+n%100,d=k%10;return k>10&&k<20?f[2]:d===1?f[0]:d>=2&&d<=4?f[1]:f[2]}
function sayUnits(t){return String(t).replace(/(\d+(?:[.,]\d+)?)\s*(ккал|кг|мл|гр|г|л|шт|%|ч\.\s?л\.?|ст\.\s?л\.?)(?=[\s.,;:!?)]|$)/g,function(a,n,u){
 var k=u.replace(/[.\s]/g,'');return n+' '+unitWord(n,k)})}
function speakThen(text,next){
 if(!text){next&&next();return}
 text=sayUnits(text);
 if(talk)stage('Отвечаю…');
 if(ttsMode()==='google'){googleSay(text,next);return}
 phoneSay(text,next);
}
var SAID=new Map();
function voiceCache(voice){if(!SAID.has(voice))SAID.set(voice,new Map());return SAID.get(voice)}
/* дежурные фразы (06.12.2026, «да» Астамура): разом с сервера при входе, дальше звучат сразу. Сервер берёт их из своего кэша — к Google они идут один раз */
var preloaded=new Set();
function dutyPhrases(){
 var out=['Да, слушаю.','Слушаю.','Записал.','Ничего не записал.','Не разобрал. Повтори, что съел?','Жду'];
 var T=((window.HappyMealSpeechData||{}).small_talk)||null;
 if(T&&T.groups){T.groups.forEach(function(g){if(g.reply){out.push(g.reply);if(g.ask&&T.ask)out.push(g.reply+' '+T.ask)}});if(T.ask)out.push(T.ask);if(T.ack&&T.ack.reply)out.push(T.ack.reply)}
 return out.filter(function(x,i,a){return x&&a.indexOf(x)===i}).slice(0,60);
}
async function preloadVoice(){
 if(ttsMode()!=='google')return;
 var voice=googleVoice();
 var at=await token();if(!at||preloaded.has(voice))return;
 preloaded.add(voice);
 try{var r=await fetch(FN,{method:'POST',headers:hdr(at),
   body:JSON.stringify({mode:'tts',text:'batch',batch:dutyPhrases(),voice:voice,now:localNow()})});
  var j=await r.json().catch(function(){return {}});
  if(j.audios)for(var k in j.audios)voiceCache(voice).set(k,j.audios[k]);else preloaded.delete(voice)}catch(e){preloaded.delete(voice)}
}
async function googleSay(text,next){
 var done=false,fin=function(){if(done)return;done=true;next&&next()};
 var voice=googleVoice(),cache=voiceCache(voice),at=await token(),j={};
 if(cache.has(text))j={audio:cache.get(text)};   // короткие повторяющиеся фразы («Да, слушаю.») — один раз с сервера
 else if(at){try{var r=await fetch(FN,{method:'POST',headers:hdr(at),
   body:JSON.stringify({mode:'tts',text:text,voice:voice,now:localNow()})});j=await r.json().catch(function(){return {}})}catch(e){j={error:'нет связи'}}}
 else j={error:'нет входа'};
 if(j.audio&&text.length<=40)cache.set(text,j.audio);
 if(!j.audio){
  if(!gWarn&&j.error!=='tts_limit'&&j.error!=='tts_month'){gWarn=true;note('Голос Google не ответил ('+(j.error==='no_tts_key'?'ключ Google ещё не подключён':j.error==='tts_limit'?'дневной предел 30 000 знаков':esc(String(j.error||'ошибка')))+'). Читаю голосом телефона.')}
  phoneSay(text,next);return;
 }
 try{if(!AUD)AUD=new Audio();AUD.muted=false;AUD.onended=fin;AUD.onerror=fin;AUD.src='data:audio/mpeg;base64,'+j.audio;
  setTimeout(fin,Math.min(30000,3000+text.length*120));
  var p=AUD.play();if(p&&p.catch)p.catch(function(){phoneSay(text,next);done=true})}catch(e){phoneSay(text,next)}
}
function phoneSay(text,next){
 if(!window.speechSynthesis){next&&next();return}
 try{if(speechSynthesis.speaking||speechSynthesis.pending)speechSynthesis.cancel()}catch(e){}   // cancel прямо перед speak на iOS иногда глушит фразу
 var u=new SpeechSynthesisUtterance(text),done=false,started=false;u.lang='ru-RU';var v=ruVoice();if(v)u.voice=v;
 var fin=function(){if(done)return;done=true;next&&next()};
 u.onstart=function(){started=true;heard=true};
 u.onend=fin;u.onerror=fin;setTimeout(fin,Math.min(20000,1500+text.length*90));   // iOS иногда не присылает onend
 setTimeout(function(){if(!started&&!heard&&talk)note('Не слышно голоса? Проверь беззвучный режим (переключатель сбоку iPhone) и громкость. Голос — это озвучка самого телефона, не Amurio.')},3000);
 try{speechSynthesis.speak(u)}catch(e){fin()}
}
function note(t){D.msgs.push({id:'b'+(++D.seq),who:'bot',kind:'reply',html:'<p class="mlHint">'+esc(t)+'</p>'});(CTX||DEF()).render()}
var NOSR='Распознавание речи в этом окне недоступно. На iPhone открой amurio.app/try/meal-haiku/ в Safari (не с иконки на экране «Домой») и проверь, что включена Диктовка: Настройки → Основные → Клавиатура → Диктовка.';
/* Голосовой режим Haiku: оставляем «Слушаю…» и «Стоп», время на экране не показываем. */
function stage(t){var s=document.querySelector('.mlRec span:not(.mlBars)');if(s)s.textContent=t}
function recUI(on){
 document.body.classList.toggle('rec',on);window.REC=on?1:null;
 var timer=document.getElementById('mlRecT');if(timer)timer.style.display=on?'none':'';
 if(on)stage('Секунду…');   // «Слушаю…» — когда микрофон уже слышит (16.12.2026)
}
function setTalk(on,msg){
 talk=on;quiet=0;recUI(on);
 if(btn)btn.textContent=on?'Стоп':'Голосом';
 if(!on){try{rec&&rec.abort&&rec.abort()}catch(e){}micStop();rec=null;liveDrop();try{speechSynthesis.cancel()}catch(e){}try{AUD&&AUD.pause()}catch(e){}if(msg)note(msg);else try{(CTX||DEF()).render()}catch(e){}}
}
/* ── распознавание Google (06.12.2026, Астамур: «диктовку телефона убираем»): микрофон → 16 кГц → фраза до паузы → функция mode "stt".
   Пока говорит голос — микрофон выключен (iOS при открытом микрофоне делает звук тише и слышит сам себя). */
var STT=true,MIC=null;
function micStop(){if(!MIC)return;try{MIC.proc.disconnect();MIC.src.disconnect()}catch(e){}try{MIC.stream.getTracks().forEach(function(t){t.stop()})}catch(e){}MIC=null}
function b64pcm(chunks,rate){
 /* 16.12.2026: перед понижением частоты — фильтр (раньше брали каждый третий отсчёт, звук для Google искажался) */
 var n=0;chunks.forEach(function(c){n+=c.length});var all=new Float32Array(n),o=0;chunks.forEach(function(c){all.set(c,o);o+=c.length});
 var step=rate/16000,len=Math.floor(n/step),buf=new Uint8Array(len*2),H=step>1?Math.ceil(4*step):0,h=new Float32Array(2*H+1),fc=7200/rate,sum=0;
 for(var k=-H;k<=H;k++){var x=k===0?2*fc:Math.sin(2*Math.PI*fc*k)/(Math.PI*k);x*=0.54+0.46*Math.cos(Math.PI*k/(H+1));h[k+H]=x;sum+=x}
 for(k=0;k<h.length;k++)h[k]/=sum||1;
 var at=function(j){if(!H)return all[j]||0;var s=0;for(var q=-H;q<=H;q++){var v=all[j+q];if(v!==undefined)s+=v*h[q+H]}return s};
 for(var i=0;i<len;i++){var p=i*step,j=Math.floor(p),f=p-j,v=at(j);if(f>0)v=v*(1-f)+at(j+1)*f;
  v=Math.max(-1,Math.min(1,v));var y=v<0?v*0x8000:v*0x7fff;y=y|0;buf[2*i]=y&255;buf[2*i+1]=(y>>8)&255}
 var str='';for(var k2=0;k2<buf.length;k2+=0x8000)str+=String.fromCharCode.apply(null,buf.subarray(k2,k2+0x8000));return btoa(str);
}
/* «тук» — можно говорить (16.12.2026) */
function tone(ac){try{var o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime;o.frequency.value=880;o.type='sine';
 g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(0.18,t+0.01);g.gain.exponentialRampToValueAtTime(0.0001,t+0.09);
 o.connect(g);g.connect(ac.destination);o.start(t);o.stop(t+0.1)}catch(e){}}
/* живой текст и живая волна (07.12.2026, Астамур выбрал «iPhone + Google запасным»):
   микрофон пишет речь всё время; рядом слушает распознавание Safari и показывает слова по ходу речи.
   Safari 2 с речи не дал ни слова — та же запись уходит в Google, и до конца разговора сразу Google (SAF=false). */
var SAF=null;   // null — не проверяли, true — Safari слышит, false — только Google
function bars(level){
 var b=document.querySelector('.mlRec .mlBars');if(!b)return;
 if(level==null){b.classList.remove('live');b.querySelectorAll('i').forEach(function(i){i.style.height=''});return}
 b.classList.add('live');var w=[.55,.8,1,.8,.55],v=Math.min(1,level*14);
 b.querySelectorAll('i').forEach(function(i,k){i.style.height=Math.round(4+18*v*w[k]*(.75+Math.random()*.5))+'px'});
}
/* слова по ходу речи — сообщением в чате, как будто набираются (в полосе помещается ~12 букв) */
var LIVE=null;
function live(t){t=String(t||'').trim();if(!t)return;
 if(!LIVE){LIVE={id:'m'+(++D.seq),who:'me',kind:'text',text:t,voice:true,live:true};D.msgs.push(LIVE)}else LIVE.text=t;
 (CTX||DEF()).render()}
function liveDrop(){if(!LIVE)return;var k=D.msgs.indexOf(LIVE);if(k>=0)D.msgs.splice(k,1);LIVE=null}
if(!document.getElementById('haikuLiveCss')){var st=document.createElement('style');st.id='haikuLiveCss';
 st.textContent='.mlBars.live i{animation:none!important;transition:height .08s linear}';
 (document.head||document.documentElement).appendChild(st)}
async function gListen(){
 if(!talk||rec)return;
 /* 16.12.2026 (Астамур: «включается поздно, первое слово теряется», говорит издалека, у плиты):
    «Слушаю…» и «тук» — только когда микрофон и Safari уже слышат; 1,5 с звука до начала речи хранится; порог для тихого голоса ниже;
    фраза кончается после 2 с тишины, а не на первой паузе Safari; Safari оборвал фразу посередине — вся запись уходит в Google. */
 var me=rec={stop:micStop};stage('Секунду…');
 var stream;try{stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}})}
 catch(e){rec=null;setTalk(false,'Нет доступа к микрофону: разреши его для amurio.app (Safari → значок «аА» в адресной строке → Настройки веб-сайта → Микрофон).');return}
 if(!talk){stream.getTracks().forEach(function(t){t.stop()});rec=null;return}
 var AC=window.AudioContext||window.webkitAudioContext;if(!window.__hac)window.__hac=new AC();var ac=window.__hac;try{ac.resume()}catch(e){}
 var src=ac.createMediaStreamSource(stream),proc=ac.createScriptProcessor(4096,1,1),rate=ac.sampleRate,PRE=Math.ceil(1.5*rate/4096),MAXN=14.5*rate,
  chunks=[],pre=[],n=0,spoke=false,loud=0,run=0,lastV=0,t0=Date.now(),start=0,spokeAt=0,done=false,floor=0.006,ready=false,quietTill=0,gotAudio=false;
 MIC={stream:stream,src:src,proc:proc};
 /* Safari рядом с записью: живой текст */
 var srWant=!!SR&&SAF!==false,sr=null,srText='',srDone='',srAudio=false,srTries=0,srEndAt=0,srGap=false;
 var srKill=function(){var r=sr;sr=null;try{r&&r.abort()}catch(e){}};
 me.abort=function(){done=true;srKill();bars(null)};   // «Стоп»: Safari рядом тоже выключить
 var goReady=function(){if(ready||done||!talk)return;ready=true;start=Date.now();stage('Слушаю…');if(!spoke){tone(ac);quietTill=start+450}};
 var maybeReady=function(){if(gotAudio&&(!srWant||srAudio||SAF===false||Date.now()-t0>1500))goReady()};
 var srStart=function(){
  if(!SR||SAF===false||done||!talk)return;
  var r;try{r=new SR()}catch(e){SAF=false;return}
  sr=r;r.lang='ru-RU';r.interimResults=true;r.continuous=false;r.maxAlternatives=1;
  r.onaudiostart=function(){if(sr!==r)return;srAudio=true;maybeReady()};
  r.onresult=function(e){if(sr!==r||done)return;var t='';for(var i=0;i<e.results.length;i++)t+=e.results[i][0].transcript;
   t=t.trim();if(!t)return;srText=(srDone?srDone+' ':'')+t;SAF=true;live(srText)};
  r.onerror=function(e){if(sr!==r)return;var c=e&&e.error;if(c==='not-allowed'||c==='service-not-allowed'||c==='audio-capture'){SAF=false;sr=null;maybeReady()}};
  r.onend=function(){if(sr!==r)return;sr=null;if(done)return;
   if(srText!==srDone){srDone=srText;srEndAt=Date.now();srStart();return}   // Safari закончил на паузе — слушает дальше, конец фразы решает тишина
   if(!spoke&&++srTries<=3)srStart()};                                     // закончил до начала речи — слушает дальше
  try{r.start()}catch(e){sr=null;SAF=false}
 };
 var finish=async function(heardSpeech){
  if(done)return;done=true;bars(null);
  var t=srText;srKill();micStop();rec=null;liveDrop();if(!talk){(CTX||DEF()).render();return}
  if(t&&!(srGap&&STT)){quiet=0;heardText(t);return}        // Safari расслышал фразу целиком — Google не нужен
  if(!heardSpeech){if(++quiet>=2)setTalk(false,'Разговор голосом выключен: две паузы без слов.');else gListen();return}
  stage('Распознаю…');
  var at=await token(),j={};
  try{var r=await fetch(FN,{method:'POST',headers:hdr(at),body:JSON.stringify({mode:'stt',text:'stt',audio:b64pcm(chunks,rate),now:localNow()})});j=await r.json().catch(function(){return {}})}catch(e){j={error:'нет связи'}}
  if(!talk)return;
  if(j.error==='no_stt_key'||j.error==='stt_limit'||j.error==='stt_month'||(j.error==='stt'&&j.status===403)){STT=false;if(t){quiet=0;heardText(t);return}if(SR){listen();return}setTalk(false,NOSR);return}   // предел дня или месяца (08.12.2026) — молча на распознавание телефона
  var g=String(j.text||'').trim();
  if(!g&&t){quiet=0;heardText(t);return}    // Google не ответил — берём, что расслышал Safari
  if(j.error){setTalk(false,'Распознавание не ответило ('+(j.error==='stt_limit'?'дневной предел 30 минут':esc(String(j.error)))+').');return}
  if(!g){if(++quiet>=2)setTalk(false,'Разговор голосом выключен: два раза не расслышал.');else speakThen('Не расслышал. Повтори?',gListen);return}
  if(SR&&SAF!==true)SAF=false;              // Google расслышал, а Safari молчал — дальше только Google
  heardText(g);
 };
 proc.onaudioprocess=function(e){
  if(done)return;var d=e.inputBuffer.getChannelData(0),sum=0;for(var i=0;i<d.length;i++)sum+=d[i]*d[i];var rms=Math.sqrt(sum/d.length),now=Date.now();
  if(!gotAudio){gotAudio=true;maybeReady()}else if(!ready)maybeReady();
  bars(rms);
  var c=new Float32Array(d);
  if(!spoke){
   pre.push(c);if(pre.length>PRE)pre.shift();
   var thr=Math.max(0.008,floor*2.5);
   if(now<quietTill)loud=0;else if(rms>thr)loud++;else{loud=0;floor=rms<floor?floor*0.6+rms*0.4:floor*0.97+Math.min(rms,0.05)*0.03}   // «тук» не учим; вниз быстро, вверх медленно
   if(loud>=2){spoke=true;spokeAt=now;chunks=pre.slice();n=0;chunks.forEach(function(x){n+=x.length});lastV=now;if(!ready)goReady()}
   else if(srEndAt&&srText===srDone&&now-srEndAt>2000)finish(true);   // Safari расслышал и закончил, а порог молчит
   else if(ready&&now-start>8000)finish(false);
   return}
  chunks.push(c);n+=c.length;var voice=rms>Math.max(0.006,floor*1.8);run=voice?run+1:0;if(run>=2)lastV=now;
  if(run>=4&&srEndAt&&now-srEndAt>400)srGap=true;     // после конца Safari снова голос — фраза была оборвана
  if(sr&&!srText&&now-spokeAt>2000)srKill();   // 2 с речи без слов от Safari — дальше пишем для Google
  if(srEndAt&&!srGap&&srText===srDone&&now-srEndAt>2000)finish(true);   // Safari закончил фразу: 2 с ни слов, ни голоса
  else if(now-lastV>2000){chunks=chunks.slice(0,Math.max(1,chunks.length-Math.floor(1.6*rate/4096)));finish(true)}   // тишину в конце Google не шлём
  else if(n>=MAXN)finish(true);
 };
 src.connect(proc);proc.connect(ac.destination);
 if(srWant)srStart();
}
function heardText(t){
 quiet=0;
 if(/^(хватит|стоп|выключи|закончим)(?=$|[\s,.!?])/i.test(t)){setTalk(false);return}
 if(voiceCmd(t))return;
 stage('Думаю…');
 var chat=D,m={id:'m'+(++chat.seq),who:'me',kind:'text',text:t,voice:true};chat.msgs.push(m);
 CTX=CTX||DEF();
 if(isTalk(t)&&talkTurn(chat,m,CTX))return;   // «привет», «спасибо» голосом — тоже правилами, как текстом
 if(halfTurn(chat,m,CTX))return;
 if(whenceTurn(chat,m,CTX))return;
 if(rulesOwn(chat,m)&&rulesTurn(chat,m,CTX))return;   // голосом тоже сначала правила (07.12.2026): Haiku — только если они не поняли
 if(knowAsk(chat,m)){if(!svcTurn(chat,m,CTX))knowTurn(chat,m,CTX,t);return}
 turn(chat,t,CTX,m);
}
function listen(){
 if(!talk||rec)return;
 if(STT&&navigator.mediaDevices&&navigator.mediaDevices.getUserMedia){gListen();return}
 if(!SR){setTalk(false,NOSR);return}
 var r=new SR(),got=false;rec=r;r.lang='ru-RU';r.interimResults=false;r.maxAlternatives=1;
 stage('Слушаю…');
 r.onresult=function(e){
  var t=String(e.results[0][0].transcript||'').trim();if(!t)return;got=true;rec=null;heardText(t);
 };
 r.onerror=function(e){var c=e&&e.error;
  if(c==='not-allowed')setTalk(false,'Нет доступа к микрофону: разреши его для amurio.app (Safari → значок «аА» в адресной строке → Настройки веб-сайта → Микрофон).');
  else if(c==='service-not-allowed')setTalk(false,NOSR);
  else if(c==='audio-capture')setTalk(false,'Микрофон занят или не найден.')};
 r.onend=function(){rec=null;if(!talk||got)return;if(++quiet>=2)setTalk(false,'Разговор голосом выключен: две паузы без слов.');else listen()};
 try{r.start()}catch(e){rec=null;setTalk(false,'Не получилось включить микрофон.')}
}
/* команды голоса — и голосом, и текстом в чате */
function voiceCmd(t){
 var next=talk?listen:null;
 if(/голос[а-яё]*\s+(гугл|google)|(гугл|google)[а-яё]*\s+голос/i.test(t)){setTts('google');note('Читаю голосом Google.');speakThen('Теперь так звучит голос Google.',next);return true}
 if(/голос[а-яё]*\s+телефона|телефонн[а-яё]*\s+голос/i.test(t)){setTts('phone');note('Читаю голосом телефона.');speakThen('Теперь так звучит голос телефона.',next);return true}
 if(/(друг[а-яё]*|смени[а-яё]*|поменя[а-яё]*)\s+голос/i.test(t)){
  if(ttsMode()==='google')setTts('phone');
  var vs=ruVoices(),c=ruVoice(),k=vs.indexOf(c),nx=vs[(k+1)%Math.max(vs.length,1)];
  if(nx)setPhoneVoice(nx.name)
  note(voiceNote());speakThen('Так звучит этот голос.',next);return true}
 return false;
}
function DEF(){return {render:renderChat,respond:respond}}
/* начать разговор — только прямо из нажатия: iOS разрешает голос и микрофон лишь от касания */
var told=false;
function startTalk(){
 if(talk){setTalk(false);return}
 CTX=CTX||DEF();
 if(!SR&&!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia)){note(NOSR);return}
 setTalk(true);try{var AC=window.AudioContext||window.webkitAudioContext;if(!window.__hac)window.__hac=new AC();window.__hac.resume()}catch(e){}unlockAudio();
 /* подсказку «Говори — отвечу вслух…» убрали (07.12.2026, Астамур): полоса «Слушаю…» с волной и квадрат «Стоп» говорят сами */
 if(ttsMode()==='google')googleSay('Да, слушаю.',listen);   // в режиме Google и приветствие голосом Google (Астамуру голос телефона здесь «звучит стрёмно», 06.12): плеер уже открыт нажатием
 else phoneSay('Слушаю.',listen);   // первая фраза — голосом телефона прямо в нажатии
}
function setGoogleVoice(voice){
 if(!GOOGLE_VOICES.includes(voice))return;
 selectedGoogle=voice;setTts('google');
 try{localStorage.setItem('meal-haiku-google-voice',voice)}catch(e){}
}
function addVoiceMenu(isMealChat){
 var menu=document.createElement('div');menu.id='amurioVoiceMenu';menu.hidden=true;
 var label=document.createElement('label');label.htmlFor='amurioVoiceChoice';label.textContent='Голос Amurio';
 var choice=document.createElement('select');choice.id=label.htmlFor;
 menu.append(label,choice);
 document.getElementById('mlSug').before(menu);
 function voices(){
  choice.replaceChildren();
  var google=document.createElement('optgroup');google.label='Google Chirp 3 HD';
  GOOGLE_VOICES.forEach(function(voice){google.append(new Option(voice,'google:'+voice))});
  var phone=document.createElement('optgroup');phone.label='Телефон';
  var available=ruVoices();
  if(available.length)available.forEach(function(voice){phone.append(new Option(voice.name,'phone:'+voice.name))});
  else if(window.speechSynthesis)phone.append(new Option('Системный голос','phone:'));
  choice.append(google);if(phone.children.length)choice.append(phone);
  var current=ruVoice();
  choice.value=ttsMode()==='google'?'google:'+googleVoice():'phone:'+(current?current.name:'');
 }
 function close(clear){
  menu.hidden=true;
  if(clear&&TA.value.trim()==='/'){TA.value='';syncInput(true)}
 }
 function open(){
  if(!menu.hidden)return;
  voices();menu.hidden=false;
 }
 function syncMenu(){if(isMealChat()&&!talk&&TA.value.trim()==='/')open();else close(false)}
 TA.setAttribute('aria-controls',menu.id);
 TA.addEventListener('input',syncMenu);
 TA.addEventListener('keydown',function(e){
  if(e.key==='ArrowDown'&&!menu.hidden){e.preventDefault();choice.focus()}
 });
 document.addEventListener('keydown',function(e){
  if(e.key==='Escape'&&!menu.hidden){e.preventDefault();close(true);TA.focus()}
 });
 document.addEventListener('pointerdown',function(e){if(!menu.hidden&&e.target!==TA&&!menu.contains(e.target)){
  if(e.target.closest('#mlMic'))return;
  close(true);
 }});
 if(window.speechSynthesis)speechSynthesis.addEventListener('voiceschanged',function(){if(!menu.hidden)voices()});
 choice.addEventListener('change',function(){
  var value=choice.value;
  if(value.startsWith('google:'))setGoogleVoice(value.slice(7));
  else if(value.startsWith('phone:')){setPhoneVoice(value.slice(6));setTts('phone')}
  close(true);
 });
 var send=window.sendText;window.sendText=function(){
  if(isMealChat()&&TA.value.trim()==='/'){open();choice.focus();return}
  return send();
 };
}
function installVoiceMenu(){
 var style=document.createElement('style');
 style.textContent=`
  /* Ожидание ответа Amurio: точки мерцают, не сдвигаются. */
  #mlChat .mlDots{--lab-reply-cycle:1.65s;--lab-reply-delay-2:.19s;--lab-reply-delay-3:.38s}
  #mlChat .mlDots i{opacity:.4;animation:amurioReplyFade var(--lab-reply-cycle) ease-in-out infinite}
  #mlChat .mlDots i:nth-child(2){animation-delay:var(--lab-reply-delay-2)}
  #mlChat .mlDots i:nth-child(3){animation-delay:var(--lab-reply-delay-3)}
  @keyframes amurioReplyFade{0%,65%,100%{opacity:.4}22%,37%{opacity:.95}}
  @media (prefers-reduced-motion:reduce){#mlChat .mlDots i{animation:none;opacity:.72}}
  #amurioVoiceMenu{display:flex;align-items:center;flex-wrap:wrap;gap:var(--happy-space-8);
   margin-bottom:var(--happy-space-8);padding:var(--happy-space-8) var(--happy-space-12);
   border-radius:var(--happy-radius-sheet);background:var(--happy-tab-bar-bg);
   color:var(--happy-dock-ink);box-shadow:var(--happy-shadow-chat-composer)}
  #amurioVoiceMenu[hidden]{display:none}
  #amurioVoiceMenu label{font-weight:var(--happy-type-button-weight)}
  #amurioVoiceChoice{flex:1;min-width:0;min-height:var(--happy-size-chat-control);
   padding-inline:var(--happy-space-8);font:inherit;border-radius:var(--happy-radius-field);
   color:inherit;background:var(--happy-ink);border:var(--happy-size-select-rule) solid var(--happy-dock-accent)}
 `;
 document.head.append(style);
 addVoiceMenu(function(){return amurioOn()&&chatOpen()&&D.kind==='meal'});
}
function initVoiceChat(){
 if(document.getElementById('amurioVoiceMenu'))return;
 installVoiceMenu();
 /* большая кнопка с микрофоном в открытом чате — тоже разговор голосом с Haiku (в Meal она ставит курсор для диктовки клавиатуры) */
 var haiku=amurioOn;
 if(typeof window.startRec==='function'){var orig=window.startRec;window.startRec=function(){if(haiku()&&D&&D.kind==='meal'){if(!talk)startTalk()}else orig()}}
 /* «Стоп» на месте стрелки: Meal зовёт stopRec, когда REC задан */
 if(typeof window.stopRec==='function'){var os=window.stopRec;window.stopRec=function(){if(talk)setTalk(false);else os()}}
 /* микрофон при закрытом чате: открыть чат сразу в голосовом режиме, без клавиатуры */
 if(typeof window.openChat==='function'){var oc=window.openChat;window.openChat=function(mode,kind){
  if(mode==='voice'&&haiku()&&(kind||'meal')==='meal'){oc(null,kind);if(!talk)startTalk();return}
  return oc(mode,kind)}}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initVoiceChat);else initVoiceChat();
setTimeout(preloadVoice,3000);
/* вопрос по форме или жалоба: еды в ней разбор не видит, и о съеденном или о количестве человек не говорит («веса не идут уже месяц», «спина ноет после зала») */
function askish(m,text){
 return canKnow()&&!ORDER.test(text)&&(asksIt(text)||habit(text)||/\?\s*$/.test(text)||(HappyKnowledge.near(text)||!TAKEN.test(text)&&!PART.test(text))&&!seesFood(Object.assign({},m,{text:text})));
}
/* не обрывок записи («вчера вечером», «двести грамм»), а сказанная целиком мысль */
function remark(t){return !PART.test(t)&&!TAKEN.test(t)&&(String(t).trim().split(/\s+/).length>2||HappyKnowledge.near(t))}
/* Разбор назвал фразу вопросом. На вопрос правила отвечают без записи еды; остальное они, как и раньше, разбирают целиком: Haiku мог ошибиться,
   а запись теряться не должна */
function byRules(ctx,m,text){
 if(askish(m,text))return ruled(ctx,m,text);
 try{return ctx.respond(Object.assign({},m,{text:text}))||''}catch(e){return ''}
}
async function turn(chat,text,ctx,m){
 var slot={id:'b'+(++chat.seq),who:'bot',kind:'typing',text:'Amurio думает'};
 chat.msgs.push(slot);chat.busy++;ctx.render();
 var at=await token();
 if(!at){show(chat,slot,NOLOGIN,ctx);return}
 var t=localNow(),nowMs=Date.parse(t+'Z'),body={text:text,now:t,source:'chat',via:m&&m.voice?'voice':'chat',records:records(t.slice(0,10))};
 if(pending)body.pending=pending;
 if(prev&&nowMs-prev.ms<600e3)body.previous={text:prev.text,seconds_ago:(nowMs-prev.ms)/1000};
 var j;
 try{var r=await fetch(FN,{method:'POST',headers:hdr(at),body:JSON.stringify(body)});
  j=await r.json().catch(function(){return {}});j.http=r.status}catch(e){j={http:0}}
 if(j.http===401||j.http===403){show(chat,slot,NOACCESS,ctx);return}
 if(j.http!==200||!j.result){show(chat,slot,'<p>Amurio не ответил ('+esc(j.error||'нет связи')+'). Попробуй ещё раз.</p>',ctx);return}
 pending=null;prev={ms:nowMs,text:text};count++;spent+=j.cost_usd||0;
 setTimeout(spendShow,800);
 NOTE=[];if(j.turn_id)slot.turn={id:j.turn_id,at:at};
 var res=j.result,h='',ask=null,wrote=false;
 var acts=(res.commands||[]).filter(function(c){return c.op!=='none'});
 /* «чувствую себя одиноко»: разбор видит, что фраза не о еде и не о приложении, записывать нечего — чем ответить, решает knowTurn.
    «в виноградном соке тоже есть танины» разбор не понял, «не успеваю завтракать» отнёс к еде, хотя записывать нечего: это замечание или жалоба, а не запись.
    Нечего сказать — прежнее «Повтори, что съел?» */
 var vague=(res.kind==='unclear'||res.kind==='food_log')&&!acts.length&&!!m&&canKnow()&&remark(m.text),off=(res.kind==='off_topic'||vague)&&!!m&&canKnow()&&!ORDER.test(m.text);
 if(vague)slot.vague=res.reply;
 if((QUESTION[res.kind]||off)&&!acts.length&&ctx.respond&&m){
  /* вопрос — сначала бот приложения: «Как готовить», состав, записи дневника */
  var bh=off?ruled(ctx,m,m.text):byRules(ctx,m,m.text),bt=plain(bh);
  if(bh&&!NOANS.test(bt)){lastQA={ms:nowMs,text:text,answer:bt.slice(0,600)};show(chat,slot,bh+meta(j),ctx);return}
  /* правила не поняли фразу целиком — Haiku пересказал вопрос просто (plain_question): ответ берём из наших карточек и данных,
     модель его не пишет; случай уходит в журнал разговоров, чтобы частое перенести в правила (Астамур 15–16.12.2026) */
  var pq=String(res.plain_question||'').trim(),ph='',know=res.kind!=='records_question'&&canKnow();
  if(pq&&pq.toLowerCase()!==String(text).trim().toLowerCase()){
   ph=byRules(ctx,m,pq);var pt=plain(ph);if(NOANS.test(pt))ph='';
   if(ph&&!know){NOTE.push('Пересказ: '+pq);lastQA={ms:nowMs,text:text,answer:pt.slice(0,600)};show(chat,slot,ph+meta(j),ctx);return}
   text=pq;   // поиск — по простому вопросу: он короче и точнее
  }
  /* в knowTurn идут слова человека: пересказ теряет тревогу и смысл («веса не идут» о штанге → «почему не меняется вес»). Ответ правил на пересказ — только
     предложение, подходит ли он, решает Haiku */
  if(know){knowTurn(chat,m,ctx,m.text,slot,ph);return}
  if(res.kind!=='records_question'){slot.text='Ищу в интернете';ctx.render();return webTurn(chat,text,ctx,slot,at,t)}
  show(chat,slot,(bh||'<p>Не нашёл ответа.</p>')+meta(j),ctx);return;
 }
 var batch='h'+(++BATCH);
 (res.commands||[]).forEach(function(c){
  if(c.op==='ask'){ask=c;return}
  if(c.op==='add'&&c.product){h+=write(chat,c,t,null,batch);wrote=true}
  else if(c.op==='change'){h+=change(chat,c,t);wrote=true}
  else if(c.op==='delete'){var f=remove(c.target);if(f){h+='<p>Удалил «'+esc(nameOf(f.item))+'».</p>';wrote=true}}
 });
 /* ответ — начало вопроса («Какие орешки?» при вопросе «Какие орешки? Это миндаль?») — не повторяем */
 var sameQ=function(a,q){a=plain(a).toLowerCase().replace(/[\s.!?…]+$/,'');q=plain(q).toLowerCase();return !!a&&q.indexOf(a)===0};
 if(res.reply&&!(ask&&sameQ(res.reply,ask.question))&&!wrote)h+='<p>'+esc(res.reply)+'</p>';
 if(ask){
  var key='a'+(++askSeq);asks[key]=ask;
  h+='<p>'+esc(ask.question)+'</p>'+(ask.options&&ask.options.length?buttons(ask.options,key):'');
  if(ask.guard!=='old_record')pending=ask.question+(ask.options?' ('+ask.options.join(' / ')+')':'');
 }
 if(!h)h='<p>Ничего не записал.</p>';
 show(chat,slot,h+meta(j),ctx);
}
var CTX=null;
document.addEventListener('click',function(e){
 var b=e.target.closest&&e.target.closest('[data-haiku-ask]');if(!b||!CTX)return;
 e.preventDefault();e.stopPropagation();
 var ask=asks[b.getAttribute('data-haiku-ask')],opt=ask&&ask.options[+b.getAttribute('data-haiku-opt')];if(!ask||!opt)return;
 delete asks[b.getAttribute('data-haiku-ask')];
 var chat=D,mo={id:'m'+(++chat.seq),who:'me',kind:'text',text:opt};chat.msgs.push(mo);
 if(ask.guard==='old_record'){
  pending=null;
  var yes=opt==='Удалить'||opt==='Заменить',h;
  if(!yes)h='<p>Оставил как было.</p>';
  else if(ask.change)h=change(chat,Object.assign({},ask.change,{target:ask.target}),localNow());
  else{var f=remove(ask.target);h=f?'<p>Удалил «'+esc(nameOf(f.item))+'».</p>':'<p>Запись уже убрана.</p>'}
  chat.msgs.push({id:'b'+(++chat.seq),who:'bot',kind:'reply',html:h});CTX.render();return;
 }
 turn(chat,opt,CTX,mo);
},true);
/* приветствия и простые реплики (словарь small_talk, Meal 34.64): фраза целиком из таких слов — отвечают правила бота, Haiku не зовём */
var TALK=null;
function isTalk(t){
 var T=((window.HappyMealSpeechData||{}).small_talk)||null;if(!T||!T.groups)return false;
 if(!TALK){var all=[];T.groups.forEach(function(g){g.words.forEach(function(w){all.push(w.toLowerCase().replace(/ё/g,'е'))})});
  all.sort(function(a,b){return b.length-a.length});
  TALK={one:new RegExp('^[\\s,.!?…;:—-]*('+all.map(function(w){return w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/ /g,'\\s+')}).join('|')+')(?=[\\s,.!?…;:—-]|$)'),
   fill:T.fillers?new RegExp(T.fillers):null,ack:T.ack&&T.ack.words?new RegExp(T.ack.words):null}}
 var s=String(t||'').toLowerCase().replace(/ё/g,'е').trim(),seen=0,mm;
 if(TALK.ack&&TALK.ack.test(s.replace(/[\s,!?.…]+$/,'')))return !pending;
 while(/[а-яa-z]/.test(s)){
  mm=TALK.one.exec(s);if(mm){seen++;s=s.slice(mm[0].length);continue}
  var fw=/^[\s,.!?…;:—-]*([а-яa-z]+)/.exec(s);if(fw&&TALK.fill&&TALK.fill.test(fw[1])){s=s.slice(fw[0].length);continue}
  return false}
 return seen>0;
}
function talkTurn(chat,m,ctx){
 var h='';try{h=ctx.respond(m)||''}catch(e){h=''}
 if(!h)return false;
 NOTE=[];var slot={id:'b'+(++chat.seq),who:'bot',kind:'typing',text:''};chat.msgs.push(slot);chat.busy++;
 show(chat,slot,h,ctx);return true;
}
/* сначала правила бота (06.12.2026, «да» Астамура): фразу, которую правила записывают целиком и без вопроса, пишут они — бесплатно и по каталогам
   приложения («орешки со сгущёнкой» → «Орешки с варёной сгущёнкой»). Ждёт ответа вопрос правил — отвечают они же. Haiku — только для остального. */
function askLike(t){t=String(t||'').toLowerCase().trim();return /\?[\s.!…]*$/.test(t)||/^(?:а\s+|и\s+|слушай[,\s]+)?(?:ты\s+)?(?:можешь|сможешь|умеешь|мог\s+бы|сколько|какой|какая|какое|какие|что|почему|зачем|как|где|когда|можно|хватит|хватило|достаточно|посмотри|найди|узнай)(?=[\s,]|$)/.test(t)}
function rulesOwn(chat,m){
 if(pending||!m||typeof m.text!=='string'||!m.text.trim())return false;
 if(knowAsk(chat,m))return false;   // вопрос — не ответ на открытую карточку: сначала правила без разбора еды (svcTurn), потом knowTurn
 var S=MealBot.state(chat);
 /* открыта карточка «не нашёл X», а человек спрашивает («ты можешь посмотреть вальшнеп в интернете, хотя бы сколько белка?») — это не ответ
    карточке: вопрос идёт обычным путём, правила о составе или Haiku и поиск (17.12.2026; было: правила писали «В базе нет: «посмотреть…»») */
 var nameOnly=(S.pend||[]).length&&(S.pend||[]).every(function(q){return q.line&&q.line.ask==='name'})&&(!S.ask||!S.ask.q||!S.ask.q.line||S.ask.q.line.ask==='name');
 if(S.ask||(S.pend&&S.pend.length)){if(!(nameOnly&&askLike(m.text)))return true}
 /* правила ждут ответа: «Записать так?», «Что было на обед?», уточнение даты — отвечают они же (08.12.2026: «всё правильно» уходило в Haiku, запись терялась) */
 if(S.offer||S.mealWait||S.whenAsk)return true;
 /* идёт настройка (цели, время приёмов, фастинг) или фраза её начинает — отвечают правила, вопрос не теряется (07.12.2026: «24.05 1986» ушло в Haiku) */
 if(window.MealBotSteps&&(MealBotSteps.active(S)||MealBotSteps.starts&&MealBotSteps.starts(m.text)))return true;
 /* справка о приложении («цели», «открой настройки») — тоже правила: ответ из приложения, с кнопкой (07.12.2026) */
 if(MealBot.help&&MealBot.help(m.text))return true;
 /* «вычти из обеда 55 г костей», «от вальдшнепа осталось 55 г» — правка записанного, её делают правила (17.12.2026) */
 if(MealBot.minusLike&&MealBot.minusLike(m.text))return true;
 /* одна мера без еды («Тарелка», «одну миску») — переспрашивают правила («тарелка — чего?»), тогда и ответ разбирают они (11.12.2026: ответ «Суп шурпа» на вопрос Haiku дал лишнюю соль) */
 if(/^[\s,]*(?:(?:одн[аауо]|одну|ещ[её])\s+)?(?:больш\S*\s+|маленьк\S*\s+|глубок\S*\s+)?(?:тарелк|миск|чашк|кружк|стакан|порци|пиал|бокал|кус(?:ок|очек|ка|ки)|ложк|половник)\S*[\s.,!?…]*$/i.test(m.text))return true;
 var r=probed(m);
 return !!(r&&r.clean&&r.n>0&&!r.miss);   // всё понято: есть запись, нет вопроса и нет «В базе нет: …»
}
function rulesTurn(chat,m,ctx,svc){
 var t=localNow(),today=t.slice(0,10),before=allIds(),h='',asks=!!svc&&knowAsk(chat,m),was=acted(MealBot.state(chat));
 NOTE=[];try{h=ctx.respond(svc?Object.assign({},m,{serviceOnly:true,haiku:canKnow()}):m)||''}catch(e){h=''}
 if(!h||svc&&(NOANS.test(plain(h))||SVCNO.test(plain(h))))return false;
 if(svc&&!pending&&aside(m,h)&&was===acted(MealBot.state(chat))){knowTurn(chat,m,ctx,m.text,null,h);return true}
 var after=allIds();Object.keys(after).forEach(function(id){if(!before[id]){ADDED[id]=t;(ADDED.__days=ADDED.__days||{})[after[id]]=1;
  var f=findItem(id);if(f)NOTE.push('Записал: '+nameOf(f.item)+(f.item.q!=null?' '+f.item.q+' '+(f.item.u||''):'')+(f.item.t?' в '+f.item.t:'')+(f.date!==today?' ('+f.date+')':''))}});
 if(asks&&judged(chat,m,h,was,Object.keys(before).sort().join()===Object.keys(after).sort().join())){knowTurn(chat,m,ctx,m.text,null,h);return true}
 prev={ms:Date.parse(t+'Z'),text:m.text};
 var slot={id:'b'+(++chat.seq),who:'bot',kind:'typing',text:''};chat.msgs.push(slot);chat.busy++;
 if(asks){   /* «а перед сном?» после быстрого ответа — тоже продолжение */
  var own=HappyKnowledge.sure(m.text);if(!own)HappyKnowledge.forget();
  lastQA={ms:prev.ms,text:m.text,answer:spoken(h),from:own?'':'<p>'+esc(KSAY.under)+'</p>',id:slot.id,know:true};
 }
 show(chat,slot,h+'<p class="mlHint">Правила бота · без Haiku · $0</p>',ctx);return true;
}
/* бот ответил сам — команда, справка, данные приложения («поставь 1800 калорий», «вес 82», «удали последнее»): отвечают правила (08.12.2026, пачка 3 настроек).
   Правила тут не разбирают еду и не отказывают (serviceOnly в bot.js): пустой ответ или «пока не умею» — фразу берёт Haiku */
var SVCNO=/Не нашёл|Отменять пока нечего/;   // правила не нашли запись — пусть Haiku посмотрит записи дня сам
function svcTurn(chat,m,ctx){
 if(pending||!m||typeof m.text!=='string'||!m.text.trim())return false;
 return rulesTurn(chat,m,ctx,true);
}
/* «Я съел.» без продолжения — человек замолчал на полуслове, распознавание отдало кусок (06.12.2026): переспросить без Haiku */
function halfTurn(chat,m,ctx){
 if(pending||!/^[\s,]*(?:(?:и|а)\s+)?(?:ещ[её]\s+)?(?:я\s+)?(?:ещ[её]\s+)?(?:с?ъел[аи]?|поел[аи]?|с?кушал[аи]?|выпил[аи]?|пил[аи]?|запиши)[\s.,!…]*$/i.test(String(m.text||'')))return false;
 NOTE=[];var slot={id:'b'+(++chat.seq),who:'bot',kind:'typing',text:''};chat.msgs.push(slot);chat.busy++;
 show(chat,slot,'<p>Что именно?</p>',ctx);return true;
}
/* расход Amurio своего аккаунта: строка в «Для разработчика» (11.12.2026, вопрос Астамура «сколько тратится»).
   Сервер считает по журналам: Haiku и поиск — по счёту модели, голос Google — по прейскуранту (supabase/meal_ai_spend.sql) */
function usd(v){v=+v||0;return '$'+num(v<1?v.toFixed(4):v.toFixed(2))}
async function spendShow(){
 var el=document.getElementById('amurioSpend');if(!el)return;
 if(!amurioOn()){el.hidden=true;return}
 var at=await token();if(!at)return;
 try{var r=await fetch(FN,{method:'POST',headers:hdr(at),body:JSON.stringify({mode:'spend',text:'spend',now:localNow()})}),j=await r.json().catch(function(){return {}});
  if(!r.ok||j.month==null)return;
  el.textContent='Расход Amurio: сегодня '+usd(j.today)+', за месяц '+usd(j.month)+' ('+(j.phrases_month||0)+' фраз).';el.hidden=false}catch(e){}
}
(function(){var sw=document.getElementById('mealAmurioSwitch');if(sw)sw.addEventListener('change',function(){setTimeout(spendShow,50)})})();
setTimeout(spendShow,1500);
window.HaikuChat={take:function(chat,m,ctx){if(chat.kind!=='meal'||!amurioOn())return false;CTX=ctx;if(voiceCmd(m.text||'')){ctx.render();return true}if(isTalk(m.text)&&talkTurn(chat,m,ctx))return true;if(halfTurn(chat,m,ctx))return true;if(whenceTurn(chat,m,ctx))return true;if(rulesOwn(chat,m)&&rulesTurn(chat,m,ctx))return true;if(svcTurn(chat,m,ctx))return true;if(knowAsk(chat,m)){knowTurn(chat,m,ctx,m.text);return true}turn(chat,m.text,ctx,m);return true}};
})();
