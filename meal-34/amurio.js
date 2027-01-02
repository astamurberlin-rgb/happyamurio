/* Amurio в основном Meal (11.12.2026, решение Астамура): правила бота + Haiku под переключателем «Amurio (Haiku)» в разделе
 * «Для разработчика». Файл грузится, только когда переключатель включён (index.html, MealAmurio); у остальных бот на правилах.
 *
 * Сначала правила бота: что они записывают целиком или о чём сами спрашивают — пишут они, бесплатно. Остальное — функция
 * meal-bot-model (Haiku 5.5). Модель в дневник сама не пишет: каждую строку разбора записывает бот приложения в ЭТОТ дневник
 * (настоящий дневник вошедшего). Править и удалять — только записи не старше 5 минут (замок на сервере).
 * Вход: временный пропуск настоящего входа Meal (MealData.account.token()); функция пускает только аккаунт владельца.
 * Вопрос без ответа в базе — поиск в интернете (mode "web", пределы на сервере). Разговор голосом — Google (распознавание и
 * голос Charon, месячный предел на сервере), при отказе или пределе — бесплатно голосом телефона.
 * До первой отправки человек даёт разрешение (Астамур, 02.01.2027: shared/happy-privacy.js). Без «да» на фразы отвечают правила бота,
 * без «да» на голос речь распознаёт и читает сам телефон.
 * Было: пробная копия try/meal-haiku (scripts/lab/haiku-chat.js, 05–11.12.2026).
 * Скилл «быстрая запись» (23.12.2026): Haiku видит последние сообщения и прошлые записи тех же продуктов, проверяет по смыслу то, что
 * правила уже записали, и правит запись на месте. Фразы и счёт: bot-libraries/skills/bystraya-zapis.
 * — Claude · 11.12.2026 */
(function(){
'use strict';
var FN='https://geqziziycpclhnucnsyx.supabase.co/functions/v1/meal-bot-model';
if(typeof MealBot==='undefined'||window.HaikuChat)return;
var ON_KEY='meal-amurio';
function may(what){return window.HappyPrivacy&&typeof MealData!=='undefined'&&MealData.account?HappyPrivacy.allowed(MealData.account,what):false}   // да, нет или null — ещё не спрашивали
function switchOn(){try{return MealBot.on()&&localStorage.getItem(ON_KEY)==='1'}catch(e){return false}}
function amurioOn(){return switchOn()&&may('text')===true}
function hdr(at){return {'content-type':'application/json',authorization:'Bearer '+at}}
async function token(){try{return MealData&&MealData.account?await MealData.account.token():null}catch(e){return null}}
var NOLOGIN='<p>Amurio не видит входа в Meal. Войди в аккаунт и попробуй ещё раз.</p>';
var NOACCESS='<p>Amurio пока работает только для аккаунта владельца. Бот отвечает правилами.</p>';
var NOTE=[],ADDED={}, lastQA=null, prev=null, pending=null, spent=0, count=0, asks={}, askSeq=0;
function pad(n){return String(n).padStart(2,'0')}
function localNow(){var d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+'T'+pad(d.getHours())+':'+pad(d.getMinutes())+':'+pad(d.getSeconds())}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function nameOf(x){var f=x.fid&&FOODS[x.fid];return f?f.n:(x.name||x.n||'продукт')}
/* порция словами, как на экране: «3 ломтика», а не ключ меры каталога «3 slice (4" dia…» — эту строку читает голос (ошибка от проекта Meal, 24.12.2026) */
function nameAmount(x){return nameOf(x)+(x.q!=null?', '+(x.fid&&FOODS[x.fid]?amtShort(x):x.q+' '+(x.u||'')):'')}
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
function refresh(){if(TRYING)return;try{save()}catch(e){}try{renderDay()}catch(e){}}
/* строку разбора записывает бот приложения: как фразу, на нужный день */
/* ── что Haiku знает кроме фразы (23.12.2026, Астамур: «немножко предыдущих сообщений посмотреть», «какое мясо до этого было записано») ──
   TALKS — последние сообщения обеих сторон. free — человек сказал не только еду и вес: такое сообщение может подсказать, готовит он или ест. */
var TALKS=[],TALK_MS=3600e3;
/* тревожная фраза и ответ на неё в следующий запрос не идут: разговор для Haiku начинается заново */
function alarm(t){var B=window.HappyKnowledge;return !!(B&&B.crisis&&B.crisis(String(t||'')))}
function remember(chat,text,m,guess){
 if(TALKS.chat!==chat){TALKS=[];TALKS.chat=chat}
 if(m)TALKS.hush=alarm(text);if(TALKS.hush){TALKS.length=0;return}
 if(m)TALKS.had=allIds();
 text=plain(text);if(text)TALKS.push({id:m?m.id:'',ms:Date.now(),me:!!m,free:!!m,guess:!!guess,text:text.slice(0,160)});
 if(TALKS.length>16)TALKS.shift();
 if(!m&&TALKS.had){var ids=Object.keys(allIds()).filter(function(id){return !TALKS.had[id]});for(var i=TALKS.length-1;i>=0;i--){TALKS[i].ids=ids;if(TALKS[i].me)break}}   // что записано по этому сообщению
}
/* отменённое не подсказывает: «жареная картошка», кнопка «Отменить», «картошка» — вторая уже не жареная (23.12.2026) */
function undone(chat){
 var now=allIds(),off={};(MealBot.state(chat).commits||[]).forEach(function(c){if(c.undone)(c.add||[]).forEach(function(a){if(a&&a.item&&!now[a.item.id])off[a.item.id]=1})});
 return function(x){return !!(x.ids&&x.ids.length&&x.ids.every(function(id){return off[id]}))};
}
function talkBefore(chat,m){
 if(TALKS.chat!==chat)return [];
 var i=m?TALKS.findIndex(function(x){return x.id===m.id}):-1,now=Date.now(),off=undone(chat);
 return (i<0?TALKS:TALKS.slice(0,i)).filter(function(x){return now-x.ms<TALK_MS&&!off(x)}).slice(-6);
}
/* «Взял овсяную кашу. Если другая, поправлю» — и следом «рисовая, на молоке»: короткая фраза без числа уточняет догадку, а правила записали бы рис и молоко новой едой */
function afterGuess(chat,m){
 var a=talkBefore(chat,m),x=a[a.length-1],t=String(m.text||'');
 if(x&&/^(?:это\s+)?(?:был[аио]?\s+)?сорта?\s/i.test(t))return true;
 return !!x&&x.guess&&Date.now()-x.ms<600e3&&!TAKEN.test(t)&&letters(t).length<6&&(!PART.test(t)||kindOnly(t));
}
/* общее слово: вид выбрали правила. Следом «пармезан», «миндаль» — чаще уточнение, чем новая еда */
var GENERAL=/^(?:сыр|рыб|мяс|птиц|суп|каш|салат|сок|пирог|пирож|торт|десерт|выпечк|орех|орешк|колбас|сосис|ягод|фрукт|овощ|гриб|печень|хлеб|чай|кофе|макарон|паст|конфет|булк|булоч|фарш|котлет|картош|напит)/;
/* «пшённая, 180 грамм», «с капустой, кусок»: назван только вид, самого продукта нет */
function kindOnly(t){var w=letters(t).filter(function(x){return !EMPTY.test(x)});return w.length>0&&w.every(function(x){return x.length>4&&/(?:[иыо]й|[ая]я|[ое]е|[ыи]е|[ую]ю)$/.test(x)})}
function letters(t){return String(t||'').toLowerCase().replace(/ё/g,'е').match(/[а-яa-z]+/g)||[]}
function alike(a,b){return a===b||a.length>2&&b.length>2&&sim(a,b)>=1.8}
/* «чашка чая» и «Чай зелёный»: короткие слова сравниваем по основе */
function stem(w){return w.replace(/(?:ами|ями|ов|ев|ей|ом|ем|ам|ям|ах|ях|[аяоеиыуюьй])$/,'')}
function sameWord(a,b){return alike(a,b)||stem(a).length>1&&stem(a)===stem(b)}
/* как человек записывал эти же продукты раньше: до пяти строк за 45 дней, по одной на день и продукт, новые в конце */
var PAST_DAYS=45;
function pastOf(text,today){
 var ask=letters(text).filter(function(w){return w.length>2&&!EMPTY.test(w)}),from=new Date(Date.parse(today)-PAST_DAYS*864e5).toISOString().slice(0,10),out=[];
 if(!ask.length)return out;
 Object.keys(DB.days||{}).filter(function(d){return d>=from&&d<today}).sort().reverse().some(function(d){
  (DB.days[d].items||[]).slice().reverse().forEach(function(x){
   var n=nameOf(x);if(x.of||out.length>4||out.some(function(o){return o.date===d&&o.product===n}))return;
   var head=letters(n.split(/[(—]/)[0]);
   if(ask.some(function(w){return head.some(function(h){return sameWord(w,h)})}))out.push({date:d,product:n,amount:x.q!=null?x.q:null,unit:x.u||''});
  });
  return out.length>4});
 return out.reverse();
}
/* «кефир 300», а раньше всегда «Кефир 1%»: вид человек не назвал, правила взяли обычный. Берём тот же продукт другого вида: другая жирность или определение
   («Чай зелёный» — «Чай чёрный»), а не другое блюдо («рис» — «Рис с овощами») */
function headOf(n){return letters(String(n||'').split(/[,(—]/)[0])}
function fatOf(n){return (String(n||'').match(/\d+(?:[.,]\d+)?(?=\s*%)/)||[''])[0].replace(',','.')}
/* Жирность — тот же сорт: нужной в базе может не быть («кефир 1%»). Ближайшую берём, но не молча. Насколько названная мимо той, что в названии:
   0 — та самая («2–3 %», «до 0,5 %» тоже), 99 — в названии её нет. Доли смеси в скобках («45–59% какао — 90%») не считаем */
function fatGap(want,name){
 var a=parseFloat(want),best=99;
 (String(name).replace(/\([^)]*—[^)]*\)/g,' ').replace(/(\d),(?=\d)/g,'$1.').match(/(?:до\s+|\d+(?:\.\d+)?\s*[–-]\s*)?\d+(?:\.\d+)?(?=\s*%)/g)||[]).forEach(function(s){
  var n=s.match(/\d+(?:\.\d+)?/g).map(Number),lo=/^до/.test(s)?0:n[0],hi=n[n.length-1];
  best=Math.min(best,a>=lo&&a<=hi?0:Math.min(Math.abs(a-lo),Math.abs(a-hi)))});
 return best;
}
/* «однопроцентный» словами: число ставит разбор правил. '' — жирность не называли или она есть в базе */
function fatLack(product,line,name){var w=fatOf(product)||fatOf(line&&line.spoken);return w&&+w<100&&fatGap(w,name)>Math.max(.3,Math.min(w*.1,3))?w:''}
/* Правила взяли не ту жирность, а нужная в каталогах есть («фарш говяжий 20% жира»): ищем её тем же поиском, что и на экране */
function fatRow(product,line,now){
 if(!fatLack(product,line,now))return null;
 var l=[],st=rawOf(product)||rawOf(now),w=letters(product).filter(function(x){return x.length>2&&!PLAIN.test(x)&&!/^(?:жир|процент)/.test(x)});if(!w.length)return null;
 try{l=searchLib(w.join(' '))}catch(e){}
 l=l.filter(function(f){var n=letters(f.n);return MealSources.available(DB,f)&&!fatLack(product,line,f.n)&&w.every(function(a){return n.some(function(o){return kin(a,o)})})&&headOf(f.n).some(function(o){return w.some(function(a){return kin(a,o)})})});
 return l.filter(function(f){return rawOf(f.n)===st})[0]||l[0]||null;
}
function kindred(a,b){
 var x=headOf(a),y=headOf(b),odd=function(p,q){return p.filter(function(w){return w.length>2&&!q.some(function(o){return kin(w,o)})})},o=odd(x,y),
  adj=function(w){return /(?:[иыо]й|[ая]я|[ое]е|[ыи]е)$/.test(w)};
 return x.some(function(w){return !adj(w)&&y.some(function(v){return kin(w,v)})})&&o.every(adj)&&odd(y,x).every(adj)&&(o.length>0||!!fatOf(a)&&fatOf(a)!==fatOf(b));
}
function pastKind(a,today,text){
 if(/%|процент/.test(text)||headOf(a.line.spoken).some(function(w){return w.length>4&&/(?:[иыо]й|[ая]я|[ое]е|[ыи]е|[ую]ю)$/.test(w)}))return '';   // вид человек назвал сам
 var now=nameOf(a.item),p=pastOf(a.line.spoken||now,today).filter(function(x){return x.product===now||kindred(x.product,now)});
 return p.length&&!p.some(function(x){return x.product===now})?p[p.length-1].product:'';
}
/* Сорта и марки из таблицы правил (live_speech.sorts). О них правила говорят сами, прямо под записью: «Сорта «Кавендиш» в базе нет, записал обычный банан».
   sortTold — у этой записи уже сказано, второй раз не повторяем */
function sortsIn(text){try{return MealBotLive.sorts(text)}catch(e){return null}}
function sortTold(chat,id){var a=entryOf(chat.bot,id);return !!(a&&a.line&&a.line.sort)}
/* на экране это подсказка под записью, а подсказки голосом не читаются: говорим сами, той же строкой в журнал */
function sayTold(chat,id){var x=sortTold(chat,id)?MealBotLive.sortSaid(entryOf(chat.bot,id).line.sort).replace(/\.$/,''):'';if(x&&NOTE.indexOf(x)<0)NOTE.push(x)}
/* слова фразы, которые ни в одну запись не вошли и что-то могут значить: «жарю», «или», «не доел», «вчерашнюю» */
var EMPTY=/^(?:и|а|с|со|в|во|на|за|по|из|к|от|до|у|я|мы|мне|себе|меня|это|тут|там|ну|вот|так|же|еще|плюс|потом|затем|тоже|также|сегодня|утром|днем|вечером|ночью|час[а-я]*|минут[а-я]*|полчаса|назад|сейчас|только|что|примерно|около|завтрак[а-я]*|обед[а-я]*|ужин[а-я]*|перекус[а-я]*|полдник[а-я]*|запиши|добавь|внеси|был[аио]?|(?:съ)?ел[аи]?|съел[аи]?|поел[аи]?|с?кушал[аи]?|(?:вы)?пил[аи]?|г|гр|грамм[а-я]*|кг|кило[а-я]*|мл|миллилитр[а-я]*|л|литр[а-я]*|шт|штук[а-я]*|ложк[а-я]*|ложек|ложеч[а-я]*|стакан[а-я]*|чаш[а-я]*|круж[а-я]*|тарел[а-я]*|миск[а-я]*|кус(?:ок|очек|к[а-я]*|очк[а-я]*)|ломт[а-я]*|порци[а-я]*|од(?:ин|на|но|ну|ной)|дв[ае]|три|четыре|пять|шесть|семь|восемь|девять|десять|[а-я]+надцать|[а-я]+дцать|сорок|сто|двести|триста|четыреста|[а-я]+сот|полтор[а-я]*|пар[ау])$/;
function leftover(text,adds){
 var raw=[],k=sortsIn(text);if(k)text=k.text;   // «банан кавендиш»: о сорте правила уже сказали сами
 adds.forEach(function(a){raw=raw.concat(letters(a.line.raw),letters(a.line.spoken),letters(a.line.name))});
 return letters(text).filter(function(w){return !EMPTY.test(w)&&!raw.some(function(x){return alike(w,x)})});
}
function commitOf(S,id){return (S&&S.commits||[]).filter(function(c){return !c.undone&&(c.add||[]).some(function(a){return a.item.id===id})})[0]||null}
function entryOf(S,id){var c=commitOf(S,id);return c?c.add.filter(function(a){return a.item.id===id})[0]:null}
function takeOff(date,id){DB.days[date].items=DB.days[date].items.filter(function(x){return x.id!==id})}
/* Haiku повторяет название каталога как в записях («Макароны, варёные», «Говядина для варки (огузок), сырая»), а разбор фразы режет его по запятой и находит другое.
   Количество и время разбирают правила, продукт берём по точному названию. Если без запятых правила его не узнают, количество и время разбираем на простом продукте. */
function low(t){return String(t||'').toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ').trim()}
function exact(name){
 var key=low(name),k;if(!/[,(«]/.test(key))return '';
 for(k in FOODS)if(FOODS[k]&&low(FOODS[k].n)===key&&MealSources.available(DB,FOODS[k]))return k;
 return '';
}
function bare(name){return String(name).replace(/\([^)]*\)/g,' ').replace(/[«»"]/g,' ').replace(/,(?!\d)/g,' ').replace(/\s+/g,' ').trim()}
function standIn(c){return /^(?:мл|л|стакан|чаш|круж|бокал)/.test(c.unit||'')?'айран':c.amount==null||/порци|тарел|миск|пиал/.test(c.unit||'')?'борщ':'спаржа'}
/* productRevision — снимок состава прежнего продукта: с ним калории считались бы по нему */
function refood(x,fid){if(/^bls:/.test(fid)&&FOODS[fid].tmp)blsUse(fid);x.fid=fid;delete x.note;delete x.productRevision;delete x.productSnapshot}
/* вес штуки назвал человек: «две груши по 150 г» — 2 штуки, 300 г. Другое время, число или вид продукта его не меняют. 0 — вес обычный, из каталога */
function ownWeight(was,x){
 if(was.u!==x.u||x.u==='г'||x.u==='мл'||!(was.q>0&&was.g>0)||Math.abs(was.g-gramsFor(was.fid,was.q,was.u))<.5)return 0;
 return Math.round(was.g/was.q*x.q*10)/10;
}
function setFood(a,fid){
 var x=a.item,was={fid:x.fid,q:x.q,u:x.u,g:x.g};refood(x,fid);
 if(x.u!=='г'&&x.u!=='мл'&&!(FOODS[fid].por||{})[x.u]&&!window.DEF[x.u]){x.u='г';x.q=x.g}
 x.g=ownWeight(was,x)||gramsFor(fid,x.q,x.u);
 if(a.line)Object.assign(a.line,{fid:fid,q:x.q,u:x.u,g:x.g,name:FOODS[fid].n,took:'',cooked:false,picked:false,usual:false,asBefore:false,habit:false,sameAs:false});
}
/* что бот приложения только что записал: строки без приправ и отметок счётчика */
function madeBy(S,ids){return ids.map(function(id){return entryOf(S,id)}).filter(function(a){return a&&!a.hide&&!a.item.of&&!a.item.tap})}
function unwrite(chat,ids){
 var S=chat.bot;ids.forEach(function(id){var f=findItem(id),c=commitOf(S,id);if(f)takeOff(f.date,id);if(c){c.add=c.add.filter(function(a){return a.item.id!==id});if(!c.add.length)c.undone=true}});
 closeOpen(chat);
}
/* одна фраза в бот приложения; ids — что появилось в дневнике, first — вид, взятый из его вопроса «какой вариант?».
   Продукт известен точно (название каталога или выбранный вид) — правила разбирают количество и время на простом продукте, потом ставим нужный. */
function put(chat,c,m){
 var before=allIds(),had=Object.assign({},DB.bls),news=function(b){return Object.keys(allIds()).filter(function(id){return !b[id]})},
  go=function(p){m.text=phraseOf(p);return MealBot.feed(chat,m)||''},
  fid=c.fid||exact(c.product),h=go(/[,(«]/.test(c.product||'')?Object.assign({},c,{product:bare(c.product)}):c),one=fid?null:pickFirst(chat,c.product),keep='',mid=before;
 if(one){
  fid=one.fid;if(c.amount==null||news(before).length)c=Object.assign({},c,{amount:one.q,unit:one.u});
  if(news(before).length){keep=h;mid=allIds()}   // вопрос был о части блюда, остальное уже записано
 }
 if(!fid){
  var s=madeBy(chat.bot,news(before)),row=s.length===1&&s[0].line&&fatRow(c.product,s[0].line,nameOf(s[0].item));if(row){setFood(s[0],row.id);refresh()}
  return {h:h,first:'',ids:news(before)};
 }
 if(keep||madeBy(chat.bot,news(before)).length!==1){if(!keep)unwrite(chat,news(before));m.id='m'+(++chat.seq);h=go(Object.assign({},c,{product:standIn(c)}))}
 var a=madeBy(chat.bot,news(mid));if(a.length===1&&a[0].item.fid!==fid){setFood(a[0],fid);refresh()}
 forget(had);
 return {h:keep+h,first:one?FOODS[fid].n:'',ids:news(before)};
}
/* Продукт общего каталога приложение запоминает при первой записи (DB.bls), и дальше его находят поиск и бот. Записанное на пробу и простой продукт,
   на котором разбирали вес, человек не ел: что появилось в памяти и не стоит ни в одной записи, снова становится просто строкой каталога */
function forget(had){
 var used={};Object.keys(DB.days||{}).forEach(function(d){(DB.days[d].items||[]).forEach(function(x){used[x.fid]=1})});
 Object.keys(DB.bls||{}).forEach(function(code){
  var id='bls:'+code,f=FOODS[id],i;if(had[code]||used[id])return;
  delete DB.bls[code];if(!f)return;f.tmp=1;BLS_TMP[id]=f;i=LIST.indexOf(f);if(i>=0)LIST.splice(i,1)});
}
/* Что бот приложения записал бы по этим словам. Пробная запись идёт в отдельный чат и сразу снимается: разговор человека и его дневник не меняются.
   На время пробы приложение ничего не сохраняет, не перерисовывает и не считает фастинг прерванным. */
var TRYING=false;
var TRIED=0;   // сколько записей вышло на последней пробе
function trial(c,date,today){
 var chat=newChat('meal'),m={id:'m1',who:'me',kind:'text'},ids=[],before=allIds(),first='',had=Object.assign({},DB.bls),bags=['botMiss','botCombos'].map(function(k){return [k,DB[k]&&structuredClone(DB[k])]}),
  fast=window.MealFast,keep=[save,renderAll,fast&&fast.recorded];if(date!==today)m.at=new Date(date+'T12:00:00');
 TRYING=true;window.save=window.renderAll=function(){};if(fast)fast.recorded=function(){return false};
 try{
  try{var w=put(chat,c,m);ids=w.ids;first=w.first}catch(e){ids=Object.keys(allIds()).filter(function(id){return !before[id]})}
  var a=chat.bot?madeBy(chat.bot,ids):[],f=a.length===1?findItem(a[0].item.id):null;TRIED=a.length;
  ids.forEach(function(id){var x=findItem(id);if(x)takeOff(x.date,id)});
  bags.forEach(function(b){if(b[1])DB[b[0]]=b[1];else delete DB[b[0]]});forget(had);
 }finally{TRYING=false;window.save=keep[0];window.renderAll=keep[1];if(fast)fast.recorded=keep[2]}
 return f?{item:f.item,date:f.date,line:a[0].line,en:a[0].en,first:first}:null;
}
/* Сорт Haiku называет отдельно от продукта: «дыня» и «колхозница». Есть такой в каталогах — берём его, нет — остаётся сам продукт, и мы говорим об этом
   (Астамур, 23.12.2026: «сорта нет, есть просто банан, наиболее подходящий»). null — такого сорта нет */
function sorted(c,name,date,today){
 var p=Object.assign({},c,{product:name+' '+c.sort}),w=letters(c.sort).filter(function(x){return x.length>2}),probe=function(q){try{return trial(q,date,today)}catch(e){return null}};delete p.sort;
 var x=probe(p),own=x?letters(nameOf(x.item)):[],has=function(l){return l.some(function(a){return own.some(function(o){return kin(a,o)})})},y=null;
 if(x&&has(w)){
  if(has(letters(name)))return p;
  /* «томаты» — в каталоге «Помидор ребристый или «Бычье сердце»»: слово другое, а продукт тот же, если по обоим словам бот записал бы одно */
  y=probe(Object.assign({},p,{product:name}));var z=y&&probe(Object.assign({},p,{product:headOf(nameOf(x.item))[0]}));
  if(z&&z.item.fid===y.item.fid)return p;
 }
 /* Правила узнают не все сорта каталогов («груша конференция»): прежде чем сказать «в базе нет», смотрим тем же поиском, что и на экране.
    Из нескольких берём тот же вид, что у самого продукта: «рис» пишется варёным, значит, и басмати варёный */
 var l=[];try{l=searchLib(name+' '+c.sort)}catch(e){}
 l=l.filter(function(f){var n=letters(f.n),ok=function(a){return n.some(function(o){return alike(a,o)})};return MealSources.available(DB,f)&&w.length&&w.every(ok)&&letters(name).some(function(a){return a.length>2&&ok(a)})});
 y=y||probe(Object.assign({},p,{product:name}));
 var f=y&&l.filter(function(f){return rawOf(f.n)===rawOf(nameOf(y.item))})[0]||l[0];
 if(f)return Object.assign(p,{product:f.n,fid:f.id});
 /* сорт записан в каталоге иначе («Яблоко Pink Lady»), но правила его знают: с этим словом они без вопроса берут другую строку того же продукта */
 return x&&y&&!x.first&&x.item.fid!==y.item.fid&&has(letters(name))?p:null;
}
/* Марка — тот же сорт: «творог простоквашино» правила пишут простоквашей, «масло вологодское» не пишут вовсе. Слова, которых нет ни в одном названии каталогов,
   отделяем от продукта, если без них названного находится больше. Главное слово не отделяем: «окрошка на квасе» без него — квас. Про «суп солянка» честнее
   сказать, что её нет, чем записать другой суп */
var NOUN=/^(?:морожен|пирожн|жарко|заливн)/,WIDE=/^(?:суп|салат|пирог|торт|десерт|выпечк|блюд|рыб|мяс|птиц|ягод|фрукт|овощ|гриб|каш|напит|соус)/;
function root(w){var r=w.replace(/(?:[оеыи]го|[оеыи]му|[ыи]ми|[ыио]й|[ая]я|[ое]е|[ыи]е|[ую]ю|[ыи]х|[ыи]м)$/,'');return r.length>2&&r!==w?r:stem(w)}
function listed(w){try{return searchLib(w).some(function(f){return letters(f.n).some(function(o){return root(o)===root(w)})})}catch(e){return true}}
function branded(c,date,today){
 if(c.sort||c.fid||!c.product||/[,(«](?!\d)/.test(c.product))return c;
 var w=String(c.product).trim().split(/\s+/),big=function(x){return letters(x).filter(function(y){return y.length>2})},odd=w.filter(function(x){return big(x).length&&!big(x).some(listed)}),
  head=w.filter(function(x){return big(x).length&&(NOUN.test(low(x))||!kindOnly(x))})[0];
 if(!odd.length||!head||odd.indexOf(head)>=0)return c;
 var from=w.indexOf(odd[0]),to=w.lastIndexOf(odd[odd.length-1]);
 if(w.slice(from,to+1).every(function(x){return odd.indexOf(x)>=0||!big(x).length&&letters(x).length}))odd=w.slice(from,to+1);   // «домик в деревне» — целиком
 var probe=function(q){try{return trial(Object.assign({},c,{product:q}),date,today)}catch(e){return null}},
  hits=function(x){var n=letters(nameOf(x.item)).map(root);return big(c.product).filter(function(a){return n.indexOf(root(a))>=0}).length},
  own=function(x){return !!x&&letters(nameOf(x.item)).some(function(o){return kin(root(low(head)),root(o))})},
  x=probe(c.product),q=w.filter(function(y){return odd.indexOf(y)<0}).join(' '),y=probe(q);
 if(!own(y)&&q!==head){y=probe(q=head);odd=w.filter(function(z){return z!==head})}   // «мороженое чистая линия»: «чистая» в каталогах есть, но не о мороженом
 if(!own(y)||(x?hits(y)<hits(x)||hits(y)===hits(x)&&!(x.first&&!y.first):WIDE.test(low(head))))return c;
 return Object.assign({},c,{product:q,sort:odd.join(' ')});
}
function unsorted(c){c=Object.assign({},c);delete c.sort;return c}
function noSort(sort,name,kept){
 var k=sortsIn(headOf(name)[0]+' '+sort),x=k&&k.list.length===1?k.list[0]:null,n=String(x?x.name:sort).trim();   // начало строки — как у правил, название — то, что записано на самом деле
 return (x?(x.brand?'Марки':'Сорта')+' «'+n.charAt(0).toUpperCase()+n.slice(1)+'» в базе нет':'В базе нет «'+n+'»')+', '+(kept?'оставил':'взял самое близкое')+': '+name+'.';
}
var MISSING=/(?:В базе нет|Сорта|Марки) «[^»]*»/g;
/* «Какой вариант записать?» после разбора Haiku не оставляем: берём самый близкий (просил варёное — первый варёный) и говорим об этом. null — вопроса не было */
function pickFirst(chat,name){
 var S=chat.bot,l=S&&S.ask&&S.ask.kind==='pick'&&S.ask.q&&S.ask.q.line;if(!l)return null;
 var DRY=/суш[её]н|сушк|порош|концентр/i,alts=(l.alts||[]).filter(function(a){return FOODS[a]}).slice(0,8),wet=alts.filter(function(a){return !DRY.test(FOODS[a].n)}),want=rawOf(name||'');
 if(wet.length&&!DRY.test(name||''))alts=wet;   // «опята солёные» — не «Опята, после сушки»: калорий в сушёном в десять раз больше
 /* из подходящих — тот, где больше названных слов: «фарш говяжий 20% жира» — это «Фарш говяжий», а не «Свинина, фарш, 16% жира» */
 var said=letters(name).filter(function(w){return w.length>2&&!PLAIN.test(w)&&!/^жир/.test(w)}),hits=function(a){var n=letters(FOODS[a].n);return said.filter(function(w){return n.some(function(o){return kin(w,o)})}).length},
  fit=alts.filter(function(a){return want&&rawOf(FOODS[a].n)===want}),fid=(fit.length?fit:alts).slice().sort(function(a,b){return hits(b)-hits(a)})[0];if(!fid)return null;
 var row=fatRow(name,l,FOODS[fid].n),own=l.choiceQ&&l.choiceQ[fid]||l,g=/[a-z]/i.test(own.u||'')?gramsFor(fid,own.q,own.u):0;closeOpen(chat);
 return {fid:row?row.id:fid,q:g||own.q,u:g?'г':own.u};   // меру зарубежного каталога («slice») правила в словах не поймут, поэтому граммы
}
/* Правка записи на месте, как у самих правил («сырая» после «говядина 160 г»): строка остаётся где была, меняется только названное, «Отменить» возвращает прежнюю.
   guess — так решил Haiku, а не сказал человек: такое состояние в следующий раз не «как раньше». null — на месте не вышло. */
function mend(chat,c,t,guess){
 var f=findItem(c.target);if(!f||f.item.tap)return null;
 var S=MealBot.state(chat),x=f.item,a=entryOf(S,x.id),today=t.slice(0,10),now=nameOf(x),
  own=letters(now).concat(a?letters(a.line.spoken):[]),nw=letters(c.product).filter(function(w){return !own.some(function(o){return alike(w,o)})}),other=nw.length>0||!!fatOf(c.product)&&fatOf(c.product)!==fatOf(now),
  grams=c.amount!=null&&(/^(?:г|гр|мл)\.?$/.test(c.unit||'')||!c.unit&&(x.u==='г'||x.u==='мл')),amt=c.amount!=null||!!c.whole,move=!!c.time||!!c.date&&c.date!==f.date,got=null,none='';
 if(other||move||amt&&!grams){
  /* сама исправляемая запись и такие же рядом на время пробы убраны: иначе «запекал в духовке» для правил — повтор уже записанной свинины, «помидор два огурца»
     снова берёт двойку из неё же, а «вода, 1 стакан в 9:00» — рассказ о второй такой же строке */
  var ask=function(p){
   var day=DB.days[f.date],all=day.items;
   day.items=all.filter(function(y){return y!==x&&y.fid!==x.fid&&!nw.some(function(w){return letters(nameOf(y)).some(function(o){return kin(w,o)})})});
   try{return trial({product:p,fid:p===c.product?c.fid:'',amount:amt?c.amount:x.g,unit:amt?c.unit||(other?'':x.u):'г',time:c.time||x.t},c.date||f.date,today)}
   finally{day.items=all}};
  got=ask(other?c.product:a&&a.line.spoken||c.product||now);
  if(other&&!got&&TRIED>1&&/\sсо?\s/.test(c.product))return null;   // «чай с сахаром» — «нет, с мёдом»: одного такого продукта в базе нет, чай и мёд запишутся вместо прежней записи
  /* нового слова нет в найденном: «Крупа перловая варёная (каша)» Haiku назвала по образцу записи, а в каталоге это «Перловка варёная» */
  var has=function(g){return nw.some(function(w){return letters(nameOf(g.item)).some(function(o){return kin(w,o)})})};
  /* «Говядина для варки (огузок), тушёная» в каталоге нет: ищем словами человека — «говядина тушёная» */
  if(other&&a&&(!got||got.item.fid===x.fid||nw.length&&!has(got))){var g2=ask((a.line.spoken||letters(now)[0])+' '+nw.join(' '));if(g2&&g2.item.fid!==x.fid&&(nw.length?has(g2):!got||got.item.fid===x.fid))got=g2}
  if(other&&got&&got.first&&nw.length&&!has(got))none='Взял самое близкое: '+nameOf(got.item)+'. Если другое, поправлю.';
  var lack=other&&got?fatLack(c.product,got.line,nameOf(got.item)):'';
  if(lack){   // такой жирности нет: ближе то, что записано, — оставляем его
   var near=sameFood(x,got.item)&&fatGap(lack,now)<=fatGap(lack,nameOf(got.item));none=noSort(c.product,near?now:nameOf(got.item),near);
   if(near){other=false;got=move||amt&&!grams?ask(a&&a.line.spoken||now):null}
  }
  if(!got&&(other||move||amt&&!grams))return null;
 }
 var was={date:f.date,at:DB.days[f.date].items.indexOf(x),item:structuredClone(x),line:a&&structuredClone(a.line),en:a&&structuredClone(a.en)};
 if(other&&got.item.fid!==x.fid){
  refood(x,got.item.fid);if(got.item.how&&!guess)x.how=1;else delete x.how;
  if(!amt&&x.u!=='г'&&x.u!=='мл'&&!(FOODS[x.fid].por||{})[x.u]&&!window.DEF[x.u]){x.u='г';x.q=x.g}
 }
 if(amt){x.q=grams?c.amount:got.item.q;x.u=grams?(x.u==='мл'?'мл':'г'):got.item.u;delete x.approx}
 x.g=ownWeight(was.item,x)||gramsFor(x.fid,x.q,x.u);
 if(move){['t','sec','tm'].forEach(function(k){if(got.item[k]!=null)x[k]=got.item[k];else delete x[k]});
  if(got.date!==f.date){takeOff(f.date,x.id);DB.days[got.date].items.push(x)}}
 if(x.fid===was.item.fid&&x.g===was.item.g&&x.q===was.item.q&&x.t===was.item.t&&!move)return {same:true,item:x,none:none};
 if(a){Object.assign(a.line,{fid:x.fid,q:x.q,u:x.u,g:x.g,took:'',cooked:false,picked:false,usual:false,asBefore:false,habit:false,sameAs:false});
  if(move){a.date=got.date;a.en=Object.assign({},a.en,{date:got.date,t:got.en.t,sec:got.en.sec,tm:got.en.tm,approx:!!c.approx})}}
 var back=function(){
  var g=findItem(x.id);if(g)takeOff(g.date,x.id);Object.keys(x).forEach(function(k){delete x[k]});Object.assign(x,was.item);if(g)DB.days[was.date].items.splice(was.at,0,x);
  if(a){Object.keys(a.line).forEach(function(k){delete a.line[k]});Object.assign(a.line,was.line);a.en=was.en;a.date=was.date}};
 refresh();
 var fid=x.fid!==was.item.fid;NOTE.push((fid?'Заменил «'+now+'» на: ':'Поправил: ')+nameAmount(x)+(move?' в '+x.t:''));
 return {item:x,back:back,none:none,html:'<p>'+(fid?'Заменил:':move?'Перенёс на '+esc(x.t||'')+':':'Поправил:')+'</p><div class="mlRows">'+MealBot.rowHTML({fid:x.fid,q:x.q,u:x.u,g:x.g})+'</div>'};
}
/* «горошек» без меры Haiku иногда пишет «1 порция». Сколько это граммов, правила не знают и спрашивают, а без меры берут обычную порцию сами (24.12.2026) */
function unsaid(c,text){
 if(c.amount!==1||!/^порци/i.test(c.unit||'')||/порци/i.test(text))return c;
 c=Object.assign({},c);delete c.amount;delete c.unit;return c;
}
/* «убрать помидор» и «добавить помидор» в одном ответе — та же запись с другим числом: правим её на месте */
function paired(chat,list,text){
 var out=(list||[]).map(function(c){return unsaid(c,text)});
 out.filter(function(c){return c.op==='delete'}).forEach(function(d){
  var f=findItem(d.target),a=f&&entryOf(MealBot.state(chat),f.item.id);if(!f)return;
  var own=letters(nameOf(f.item)).concat(a?letters(a.line.spoken):[]),n=out.filter(function(c){return c.op==='add'&&letters(c.product).some(function(w){return w.length>2&&own.some(function(o){return kin(w,o)})})})[0];
  if(n)out=out.filter(function(c){return c!==d&&c!==n}).concat(Object.assign({},n,{op:'change',target:d.target,whole:true}));
 });
 return out;
}
/* кнопка отмены правок и удалений одного ответа; возвращает их отмена самих правил (undo) */
function undoChip(chat,backs,label){
 if(!backs.length)return '';
 var S=MealBot.state(chat),id='c'+(++S.seq);
 S.commits.push({id:id,add:[],del:[],undone:false,msg:'Отменил. Запись снова прежняя.',revert:function(){backs.slice().reverse().forEach(function(b){b()})}});
 return '<div class="mbChips"><button type="button" class="chip" data-bot="undo:'+id+'">'+esc(label)+'</button></div>';
}
function dropped(f){return function(){if(!findItem(f.item.id))DB.days[f.date].items.push(f.item)}}
/* Запись уже сделана, вопросов сверху не надо: «Записал кекс. Сколько съел?» → «Записал кекс.» Вопрос о том, что не записано, оставляем словами: «50 г» не записал. */
function calm(line){
 return (String(line||'').match(/[^.!?…]+[.!?…]*/g)||[]).map(function(s){
  if(!/\?\s*$/.test(s))return s;
  return /не\s+(?:запис|понял|разобрал|расслыш)/i.test(s)?s.replace(/,[^,?]*\?\s*$/,'.').replace(/\?\s*$/,'.'):''}).join('').trim();
}
/* команд несколько, а вопрос правил один («Сколько граммов в одной мере…?»): правила повторяют его после каждой записи, оставляем последний */
function once(h){
 var t=document.createElement('template'),seen={};t.innerHTML=h;
 [].slice.call(t.content.children).reverse().forEach(function(e){if(!/^(?:P|DIV)$/.test(e.tagName)||e.hasAttribute('data-phrase-list')||e.hasAttribute('data-food-receipt'))return;var k=e.outerHTML;if(seen[k])e.remove();else seen[k]=1});
 return t.innerHTML;
}
/* продукта нет в базе, правила так и сказали: «Записал окрошку» от Haiku о нём было бы неправдой */
function odd(c,ids){
 var got=[].concat.apply([],(ids||[]).map(function(id){var f=findItem(id);return f?letters(nameOf(f.item)):[]}));if(!got.length)return [];
 return [c].concat(c.parts||[]).reduce(function(o,p){return o.concat(letters(p.product).filter(function(w){return w.length>3&&!STATE.test(w)&&!/^(?:готов|сыр(?:ой|ая|ое|ые)$|больш|маленьк)/.test(w)&&!got.some(function(g){return kin(w,g)})}))},[]);
}
function honest(line,lost){
 if(!lost.length||!line)return line;
 var all=line.match(/[^.!?…]+[.!?…]*/g)||[],left=all.filter(function(s){return !letters(s).some(function(w){return w.length>3&&lost.some(function(p){return letters(p).some(function(o){return kin(w,o)})})})});
 return left.length===all.length?line:left.filter(function(s){return !/^\s*если/i.test(s)}).join('').trim();
}
/* «на завтрак омлет», «утром кофе»: часть дня Haiku иногда теряет, и завтрак уходил в обед. Время ставят сами правила, как и без Haiku.
   Берём его, только если часть дня названа одна, стоит рядом с едой, а времени и дня нет ни у одной записи. null — менять нечего */
var PARTDAY=/(?:^|[\s,.;!?])(утром|(?:на|за)\s+завтрак(?:ом)?|дн[её]м|(?:в|на|за)\s+обед(?:ом)?|вечером|(?:на|за)\s+ужин(?:ом)?)(?=[\s,.;!?]|$)/i;
function partTime(list,text,t){
 var adds=list.filter(function(c){return c.op==='add'&&c.product}),cl=String(text||'').split(/[,.;!?]+|\s(?:а|но)\s/i),at=-1,part='',n=0;
 cl.forEach(function(s,i){var p=s.match(PARTDAY);if(p){n++;at=i;part=p[1]}});
 if(!adds.length||n!==1||list.some(function(c){return c.time||c.date})||/(?:^|\s)(?:не|вчера|позавчера)(?=\s|$)/i.test(cl[at]))return null;
 var where=function(c){return cl.findIndex(function(s){return letters(s).some(function(w){return w.length>2&&letters(c.product).some(function(o){return kin(w,o)})})})};
 if(!adds.some(function(c){return where(c)===at}))return null;   // «утром бегал, съел банан»: утро не о банане
 var later=/(?:^|\s)(?:сейчас|только\s+что|потом|затем|после)(?=\s|$)/i.test(cl.slice(at).join(' ')),x=null,today=t.slice(0,10);
 try{x=trial({product:part+' спаржа',amount:1,unit:'г'},today,today)}catch(e){}
 if(!x||!x.item.t||x.date===today&&x.item.t===t.slice(11,16))return null;
 return {time:x.item.t,date:x.date,fits:function(c){var i=where(c);return c.op==='add'&&!!c.product&&(i===at||!later&&(i>at||i<0))}};
}
/* «бычье сердце» сразу после «помидоры 180 грамм» — не новая еда, а сорт только что записанной: в каталоге это «Помидор ребристый или «Бычье сердце»»,
   а просто «помидор» правила записали бы той же строкой. null — это другой продукт */
function lateSort(c,list,text,t){
 var today=t.slice(0,10),probe=function(p){try{return trial({product:p},today,today)}catch(e){return null}};
 if(c.sort||c.amount!=null||c.time||c.date||list.length!==1||AGAIN.test(text))return null;
 var near=((DB.days[today]||{}).items||[]).filter(function(i){return justNow(i.id)&&!i.of&&!i.tap});if(!near.length)return null;
 var x=probe(c.product),y=x&&probe(headOf(nameOf(x.item))[0]);if(!y||y.item.fid===x.item.fid)return null;
 near=near.filter(function(i){return i.fid===y.item.fid});
 return near.length===1?{op:'change',target:near[0].id,product:c.product}:null;
}
var BATCH=0;   // команды одного ответа Amurio: бот дописывает их в один список без строки «Добавил … выше» (17.12.2026)
/* own — что этот же ответ Haiku уже записал: «две груши, каждая по 150 грамм» — две команды подряд, и правила не должны считать вторую повтором первой */
function write(chat,c,t,result,batch,own){
 var today=t.slice(0,10);
 if(!c.time&&(!c.date||c.date===today))c=Object.assign({},c,{time:t.slice(11,16)});   // время не названо — время фразы (иначе бот приложения ставит время приёма)
 var before=allIds(),m={id:'m'+(++chat.seq),who:'me',kind:'text',text:phraseOf(c)};if(batch)m.batch=batch;if(own)m.wrote=own;
 if(c.date&&c.date!==today)m.at=new Date(c.date+'T12:00:00');
 MealBot.state(chat).last=null;   // «один утром, один днём» — две записи: повтор слов здесь не случайный, его разобрал Haiku
 var h='';try{var w=put(chat,c,m);h=w.h;if(result){result.ok=true;if(w.first)result.first=w.first}}catch(e){h='<p>Не получилось записать «'+esc(phraseOf(c))+'».</p>'}
 var after=allIds(),ids=Object.keys(after).filter(function(id){return !before[id]});
 if(result)result.ids=ids;
 ids.forEach(function(id){ADDED[id]=t;(ADDED.__days=ADDED.__days||{})[after[id]]=1;
  var f=findItem(id);if(f)NOTE.push('Записал: '+nameAmount(f.item)+(f.item.t?' в '+f.item.t:'')+(f.date!==today?' ('+f.date+')':''))});
 ids.forEach(function(id){sayTold(chat,id)});
 return h;
}
function remove(id){var f=findItem(id);if(!f)return null;NOTE.push('Убрал: '+nameOf(f.item)+(f.item.t?' из '+f.item.t:''));DB.days[f.date].items=DB.days[f.date].items.filter(function(x){return x.id!==id});refresh();return f}
function change(chat,c,t){
 var f=findItem(c.target);if(!f)return '<p>Не нашёл запись, которую надо поправить.</p>';
 c=branded(c,c.date||f.date,t.slice(0,10));
 if(c.sort){   // «это был кавендиш» после банана
  var now=nameOf(f.item),of=c.product||headOf(now).join(' '),s=sorted(c,of,c.date||f.date,t.slice(0,10));if(s)return change(chat,s,t);
  var p=unsorted(c),own=letters(of).some(function(w){return letters(now).some(function(o){return kin(w,o)})});if(own)delete p.product;
  var h0=p.product||p.amount!=null||p.time||p.date?change(chat,p,t):'';
  f=findItem(c.target);return h0+'<p>'+esc(noSort(c.sort,f?nameOf(f.item):p.product||of,own))+'</p>';
 }
 var at=mend(chat,c,t);
 if(at)return (!at.same?at.html+undoChip(chat,[at.back],'Отменить'):at.none?'':'<p>Так и записано: '+esc(nameOf(at.item))+'.</p>')+(at.none?'<p>'+esc(at.none)+'</p>':'');
 var x=f.item,merged={product:c.product||nameOf(x),amount:c.amount!=null?c.amount:x.q,unit:c.amount!=null?c.unit:x.u,time:c.time||x.t||'',date:c.date||f.date};
 /* Не отдаём исправление в чужой незаконченный диалог: он может записать другой продукт. */
 var S=chat.bot;
 if(S&&((S.pend||[]).length||S.ask||S.offer||S.steps))return '<p>Сначала закончи или отмени предыдущий вопрос. Исходную запись оставил.</p>';
 /* пока пишется новое, прежней записи в дне нет: иначе «чай» из «чай с мёдом» — опять тот же чай с сахаром. Не вышло — она снова на своём месте */
 var prev=(S&&S.commits||[]).slice(),result={},h='',at0=DB.days[f.date].items.indexOf(x),
  old=function(){if(!findItem(x.id))DB.days[f.date].items.splice(at0,0,x);refresh()};
 takeOff(f.date,x.id);
 try{h=write(chat,merged,t,result)}catch(e){old();throw e}
 S=chat.bot;
 var fresh=(S&&S.commits||[]).filter(function(cm){return prev.indexOf(cm)<0}),cm=fresh.length===1?fresh[0]:null;
 /* Новый ID сам по себе не доказывает успешную запись: исключение, частичный ответ, незакрытый вопрос, иной день или нет commit. */
 if(!result.ok||!cm||cm.undone||!result.ids.length||!cm.add||cm.add.length!==result.ids.length||
    !cm.add.every(function(a){return a.date===merged.date&&result.ids.indexOf(a.item.id)>=0})||
    (S.pend||[]).length||S.ask||S.offer||S.steps||/В базе нет:|не записал|не получилось записать/i.test(h)){
  old();
  var msg='Исходную запись оставил. Замена не завершена.';
  if(result.ids&&result.ids.length)msg+=' Часть новых записей появилась — проверь дневник перед повтором.';
  NOTE.push(msg);return '<p>'+esc(msg)+'</p>'+h;
 }
 /* Штатная отмена Meal удалит новую запись и вернёт прежнюю со всеми полями и датой. */
 cm.del=(cm.del||[]).concat([f]);cm.msg='Отменил замену. Прежнюю запись вернул.';
 NOTE.push('Убрал: '+nameOf(x)+(x.t?' из '+x.t:''));refresh();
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
 if(j.http===429){show(chat,slot,ifPain('<p>В базе ответа нет, а поиски в интернете на сегодня кончились (30 в день). Вопрос можно задать завтра.</p>',text),ctx);return}
 if(j.http!==200||!j.answer){show(chat,slot,ifPain('<p>В базе ответа нет, и найти в интернете не получилось ('+esc(j.error||'нет связи')+').</p>',text),ctx);return}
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
 var t=String(m.text||'').trim(),i=chat.msgs.indexOf(m)-1;
 if(!lastQA||!lastQA.know)return false;
 while(i>0&&chat.msgs[i].who==='bot'&&chat.msgs[i].id!==lastQA.id)i--;   // под ответом бывает запись из той же фразы
 if(i<0||chat.msgs[i].id!==lastQA.id||Date.parse(localNow()+'Z')-lastQA.ms>600e3)return false;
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
var PART=/\d|(?:^|\s)(?:грамм|гр(?=\s|$)|мл(?![а-яё])|литр|кило|штук|ложк|ложеч|тарел|полтарел|миск|стакан|чаш|круж(?:к|ек|еч)|порци|кус(?:ок|оч|к)|полови|столько)/i;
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
/* «как часто взвешиваться», «сколько раз в неделю ходить в зал» звучат как вопрос о своих записях. Правилам ответить нечем, а карточка в базе есть — решает Haiku */
function baseAsk(chat,m){
 var t=String(m&&m.text||'').trim();
 return !pending&&!!t&&canKnow()&&!ORDER.test(t)&&!waiting(MealBot.state(chat))&&MealBot.inBase(t)&&!seesFood(m);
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
 DAYLOG=/\d|(?:^|[\s,])(?:проснул|встал|л[её]г(?:ла)?(?=[\s,.!]|$)|уснул|заснул|(?:по)?спал|выспал|(?:по|от)?работал|(?:по|про)?гулял|медитировал|(?:по)?читал|принял|был[аи]?(?=[\s,.!]|$)|пробежал|(?:по)?бегал|(?:по|про)?плавал|проплыл|отжал|отжимал|подтянул|подтягивал|приседал|(?:по)?качал|(?:по)?тренировал|(?:по|про)?занимал|сходил|ходил|сделал|про[шй]|прош[её]л|(?:сегодня|вчера|утром|вечером)\s+(?:был[аои]?\s+)?(?:трениров|пробежк|зал(?=[\s,.!]|$)|бассейн|йог|растяжк)|(?:по)?катал|проехал)/i;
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
/* правила бота на вопрос: еду не разбирают, в дневник не пишут; ответа нет — пустая строка. alone — Haiku не ответил: правила говорят то же, что без него */
function ruled(ctx,m,text,alone){
 var h='';try{h=ctx.respond(Object.assign({},m,{text:text,serviceOnly:true,haiku:!alone&&canKnow()}))||''}catch(e){h=''}
 var t=plain(h);return !t||NOANS.test(t)||SVCNO.test(t)?'':h;
}
/* «муж отключился», «пульс 180 и сейчас упаду»: правила этих слов не знают, беду увидел Haiku и назвал её вид (help): нужна скорая, нужен врач, человек не хочет
   жить или опасен другой человек. Текст на каждый вид один на три приложения (shared/happy-knowledge.js). Приложение показывает его сразу,
   в дневник фраза не идёт, следующей фразе она уже не «прошлый вопрос» */
function aid(res,text){return MealBot.knowCard('crisis',res.help,text)}   // text — слова человека: по ним под текстом встают первые шаги
function sos(chat,slot,j,ctx,text){prev=lastQA=pending=slot.next=null;slot.help=true;show(chat,slot,aid(j.result,text)+meta(j),ctx);TALKS.length=0}
/* Не поняли ни правила, ни Haiku, а в словах боль, кровь или температура: под обычным ответом строка «Если кому-то плохо прямо сейчас, звони 112» (Астамур, 24.12.2026).
   Правила уже поставили её сами — второй раз не пишем */
function ifPain(h,t){var s=HappyKnowledge.pain?HappyKnowledge.pain(t):'';return s&&plain(h).indexOf(s)<0?h.replace(/<p class="mlHint">|$/,function(x){return '<p>'+esc(s)+'</p>'+x}):h}
async function knowTurn(chat,m,ctx,text,slot,rule){
 var B=HappyKnowledge,q=String(text).trim(),back=follows(chat,m)?lastQA:null;
 if(!slot){NOTE=[];slot={id:'b'+(++chat.seq),who:'bot',kind:'typing',text:'Amurio думает',saved:m.saved,next:m.next};chat.msgs.push(slot);chat.busy++;ctx.render()}
 var at=await token();
 if(!at&&!rule){show(chat,slot,ifPain(NOLOGIN,m.text),ctx);return}
 var t=localNow(),nowMs=Date.parse(t+'Z'),all=B.titles(),j={http:0},
  body={mode:'know',text:q,now:t,via:m.voice?'voice':'chat',v:B.version(),titles:all.map(function(e){return e.q}),
   cards:B.top(back?back.text+' '+q:q).map(function(x){var i=all.findIndex(function(e){return e.id===x.id});return {n:i+1,a:all[i].a||'Срочно: звонить в скорую.'}})};
 if(back)body.previous={text:back.text,answer:back.title||hushed(back.answer),card:!!back.title};
 var hit=B.find(q,true);if(hit)body.found=all.findIndex(function(e){return e.id===hit.id})+1;   // карточка, у которой в вопросе нашлись все главные слова
 var away=!!rule&&ASIDE.test(plain(rule));
 if(rule&&!away)body.rule=ruleSays(rule);
 var stop=new AbortController(),timer=setTimeout(function(){stop.abort()},KWAIT);
 if(at)try{var r=await fetch(FN,{method:'POST',headers:hdr(at),body:JSON.stringify(body),signal:stop.signal});
  j=await r.json().catch(function(){return {}});j.http=r.status}catch(e){j={http:0}}
 clearTimeout(timer);
 if(!rule&&(j.http===401||j.http===403)){show(chat,slot,ifPain(NOACCESS,m.text),ctx);return}
 var d=j.http===200&&j.result&&j.result.do?j.result:null,html='',title='';   // без do — на сервере ещё прежняя функция
 var say=function(h,from){
  if(!title)HappyKnowledge.forget();
  lastQA={ms:nowMs,text:q,answer:spoken(h),title:title,from:title?'':'<p>'+esc(from||KSAY.under)+'</p>',id:slot.id,know:true};
  show(chat,slot,h+(d?meta(j):''),ctx)};
 var line=function(a,b){return '<p>'+esc(a)+'</p><p class="mlHint">'+esc((b?b+' ':'')+KSAY.kept)+'</p>'};
 var again=slot.vague?'<p>'+esc(slot.vague)+'</p>':'';
 if(!d&&again){show(chat,slot,ifPain(again,m.text),ctx);return}
 if(!d){   /* нет входа, доступа, связи или ответа — как без Haiku: ответ одних правил, карточка по словам, «к врачу» или честное «не знаю».
              rule — ответ для Haiku, соседний по теме; одни правила находят свою карточку («ванна перед сном помогает уснуть?») */
  var e=B.find(q),solo=ruled(ctx,m,q,true),sick=!solo&&!e&&MealBot.doctorAsk(q);
  if(solo){rule=solo;if(MealBot.state(chat).final===m.id)title=e?e.q:q}
  if(!sick&&rule&&!(e&&MealBot.gaveUp(rule))){say(rule+'<p class="mlHint">Правила бота · без Haiku · $0</p>');return}   // «замеров пока нет» на «почему вес вырос за день» — не ответ, карточка лучше
  if(e){html=MealBot.knowCard(e.id,'',m.text);title=e.q}
  say((html||(sick?line(KSAY.doctor):ifPain(line(KSAY.none),m.text)))+'<p class="mlHint">Amurio не ответил ('+esc(j.error||'нет связи')+').</p>');return;
 }
 spent+=j.cost_usd||0;count++;prev={ms:nowMs,text:q};setTimeout(spendShow,800);
 if(j.turn_id)slot.turn={id:j.turn_id,at:at};
 if(d.do==='help'){sos(chat,slot,j,ctx,m.text);return}
 /* выбрана норма здорового взрослого, а спрашивают при болезни, о лекарстве, о беременной или ребёнке: к врачу */
 if(d.do==='card'&&all[d.card-1]&&B.adultOnly(all[d.card-1].id,(back?back.text+' ':'')+q))d={do:'doctor'};
 if(d.do==='card'&&all[d.card-1]){html=MealBot.knowCard(all[d.card-1].id,'',m.text);if(html){title=all[d.card-1].q;say(html);return}}
 if(d.do==='own'){
  html=d.ask&&ruled(ctx,m,d.ask)||rule||'';if(html){say(html);return}   // в ask — вопрос попроще: ответ правил был не о том
  if(HappyKnow.personal(d.ask||q)){say(line(KSAY.records));return}
 }
 if(d.do==='fact'&&d.text){say(line(d.text,KSAY.fact),KSAY.plain);return}
 if(d.do==='doctor'){say(line(KSAY.doctor));return}
 if((d.do==='off'||d.do==='own')&&again){show(chat,slot,ifPain(again,m.text)+meta(j),ctx);return}
 if(d.do==='off'){say(ifPain(away?rule:line(KSAY.off),m.text));return}
 if(slot.vague!=null&&!asksIt(q)){   // замечание, а не вопрос: в интернете искать нечего, но число из каталога показать можно («в бананах вроде много калия»)
  html=d.ask&&ruled(ctx,m,d.ask);if(html){say(html);return}
  show(chat,slot,ifPain(again||'<p>Ничего не записал.</p>',m.text)+meta(j),ctx);return}
 slot.text='Ищу в интернете';ctx.render();
 return webTurn(chat,q,ctx,slot,at,t,{ask:d.ask,id:j.gap_id,v:B.version()});
}
/* журнал разговоров: что копия в итоге показала (текст ответа без кнопок и подписи) */
function shown(html){
 var d=document.createElement('div');d.innerHTML=html;
 d.querySelectorAll('.mlHint,button,form').forEach(function(x){x.remove()});
 return NOTE.concat(plain(d.innerHTML)||[]).join(' · ');
}
function outcome(tr,t){
 t=t.slice(0,1200)||'(пусто)';
 try{fetch(FN,{method:'POST',headers:hdr(tr.at),
  body:JSON.stringify({mode:'outcome',id:tr.id,text:t,now:localNow()})}).catch(function(){})}catch(e){}
}
/* line — что Haiku взял сам: вслух после «Записал: …». hush — вслух скажет проверка (second), когда закончит.
   slot.saved — еда из этой же фразы записана рядом: «В дневник ничего не записал» с ней спорит. slot.next — второй шаг той же фразы, вслух — после первого.
   slot.whole — в line весь ответ правил, а не только то, что взял Haiku: вслух и запись, и ответ, даже если под ответом есть кнопки */
function show(chat,slot,html,ctx,line,hush,guess){
 chat.busy--;
 if(slot.saved)html=MealBot.unkept(html);
 var i=chat.msgs.indexOf(slot);if(i<0)return;
 chat.msgs[i]={id:slot.id,who:'bot',kind:'reply',html:html};if(slot.turn)chat.msgs[i].haikuTurn=slot.turn.id;   /* журнал разговоров (bot-journal.js) связывает ответ с разбором Haiku */
 var say=notes(line),text=shown(html);NOTE=[];remember(chat,text,null,guess||/поправлю/i.test(line||''));
 if(slot.turn)outcome(slot.turn,slot.help?'номер помощи':text);   // о беде в журнале только счёт: по тексту был бы виден её вид
 if(chat===D)ctx.render();
 if(talk&&!hush)speakThen(say&&(slot.whole||!/<button|data-haiku-ask/.test(html))?say:spoken(html),slot.next||listen);
 else if(slot.next&&!talk)slot.next();
}
function notes(line){return NOTE.length?NOTE.concat(line?[line.replace(/[.\s]+$/,'')]:[]).join('. ').replace(/ в \d\d:\d\d/g,'')+'.':''}
/* ── разговор голосом ── */
var SR=window.SpeechRecognition||window.webkitSpeechRecognition, talk=false, rec=null, quiet=0, btn=null;
function spoken(html){
 var d=document.createElement('div');d.innerHTML=html;
 d.querySelectorAll('.mlHint,.mbChips,button').forEach(function(x){x.remove()});
 var t=plain(d.innerHTML).replace(/&nbsp;/g,' ');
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
function ttsMode(){return may('voice')===true?selectedTts:'phone'}
/* человек сам выбрал голос Google, а разрешения на голос нет — спросить */
function withVoice(go){HappyPrivacy.request(MealData.account,'voice',{voice:true,again:true}).then(function(yes){if(yes)go()})}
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
 CTX=CTX||DEF();remember(chat,t,m);
 if(isTalk(t)&&talkTurn(chat,m,CTX))return;   // «привет», «спасибо» голосом — тоже правилами, как текстом
 if(halfTurn(chat,m,CTX))return;
 if(whenceTurn(chat,m,CTX))return;
 if(rulesOwn(chat,m)&&rulesTurn(chat,m,CTX))return;   // голосом тоже сначала правила (07.12.2026): Haiku — только если они не поняли
 if((knowAsk(chat,m)||baseAsk(chat,m)||beside(chat,m)||MealBot.pillSaid(m))&&svcTurn(chat,m,CTX))return;   // «пропустил таблетку» голосом — та же справка, что текстом (28.12.2026)
 if(!askTurn(chat,m,CTX))turn(chat,t,CTX,m);
}
function listen(){
 if(!talk||rec)return;
 if(STT&&may('voice')===true&&navigator.mediaDevices&&navigator.mediaDevices.getUserMedia){gListen();return}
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
 if(/голос[а-яё]*\s+(гугл|google)|(гугл|google)[а-яё]*\s+голос/i.test(t)){withVoice(function(){setTts('google');note('Читаю голосом Google.');speakThen('Теперь так звучит голос Google.',next)});return true}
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
/* Нажали микрофон, а о разрешении ещё не спрашивали: спрашиваем, дальше человек нажимает сам — iPhone включает звук и микрофон только от касания */
function pressTalk(plain){
 if(talk)return;
 if(may('voice')!==null){startTalk();return}
 HappyPrivacy.request(MealData.account,'voice',{voice:true}).then(function(){if(amurioOn())toast('Готово. Нажми микрофон ещё раз');else if(may('text')===null&&plain)plain()});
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
  if(value.startsWith('google:'))withVoice(function(){setGoogleVoice(value.slice(7))});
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
 var haiku=function(){return switchOn()&&may('text')!==false};
 if(typeof window.startRec==='function'){var orig=window.startRec;window.startRec=function(){if(haiku()&&D&&D.kind==='meal')pressTalk(orig);else orig()}}
 /* «Стоп» на месте стрелки: Meal зовёт stopRec, когда REC задан */
 if(typeof window.stopRec==='function'){var os=window.stopRec;window.stopRec=function(){if(talk)setTalk(false);else os()}}
 /* микрофон при закрытом чате: открыть чат сразу в голосовом режиме, без клавиатуры */
 if(typeof window.openChat==='function'){var oc=window.openChat;window.openChat=function(mode,kind){
  if(mode==='voice'&&haiku()&&(kind||'meal')==='meal'){oc(null,kind);pressTalk();return}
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
/* то, что Haiku видит кроме самой фразы; wrote — номера записей, которые правила только что сделали по этой фразе */
function asks4(chat,m,text,t,wrote){
 var today=t.slice(0,10),body={text:text,now:t,source:'chat',via:m&&m.voice?'voice':'chat',records:records(today),past:pastOf(text,today),
  talk:talkBefore(chat,m).map(function(x){return {min:Math.round((Date.now()-x.ms)/60e3),me:x.me,text:x.text}})};
 if(wrote)body.wrote=wrote;
 return body;
}
async function turn(chat,text,ctx,m,open){
 var slot={id:'b'+(++chat.seq),who:'bot',kind:'typing',text:'Amurio думает',next:m&&m.next};
 chat.msgs.push(slot);chat.busy++;ctx.render();
 var at=await token(),failed=function(h){slot.next=null;show(chat,slot,ifPain(h,text),ctx)};
 if(!at){failed(NOLOGIN);return}
 var t=localNow(),nowMs=Date.parse(t+'Z'),body=asks4(chat,m,text,t);
 if(open||pending)body.pending=open||pending;
 if(prev&&nowMs-prev.ms<600e3)body.previous={text:prev.text,seconds_ago:(nowMs-prev.ms)/1000};   // для прежней функции на сервере, новая берёт talk
 var j;
 try{var r=await fetch(FN,{method:'POST',headers:hdr(at),body:JSON.stringify(body)});
  j=await r.json().catch(function(){return {}});j.http=r.status}catch(e){j={http:0}}
 if(j.http===401||j.http===403){failed(NOACCESS);return}
 if(j.http!==200||!j.result){failed('<p>Amurio не ответил ('+esc(j.error||'нет связи')+'). Попробуй ещё раз.</p>');return}
 pending=null;prev={ms:nowMs,text:text};count++;spent+=j.cost_usd||0;
 setTimeout(spendShow,800);
 NOTE=[];if(j.turn_id)slot.turn={id:j.turn_id,at:at};
 var res=j.result,h='',ask=null,wrote=false;
 if(res.kind==='help'){sos(chat,slot,j,ctx,text);return}
 var acts=(res.commands||[]).filter(function(c){return c.op!=='none'});
 /* «съел лишнего, что теперь делать»: на вопрос отвечаем отдельно, записывать рядом нечего. Переспрашиваем, только если есть из чего выбрать */
 if(m&&m.none&&!acts.some(function(c){return c.op!=='ask'||(c.options||[]).length})){slot.next=null;m.none(slot,j);return}
 /* «чувствую себя одиноко»: разбор видит, что фраза не о еде и не о приложении, записывать нечего — чем ответить, решает knowTurn.
    «в виноградном соке тоже есть танины» разбор не понял, «не успеваю завтракать» отнёс к еде, хотя записывать нечего: это замечание или жалоба, а не запись.
    Нечего сказать — прежнее «Повтори, что съел?» */
 /* «ставлю кастрюлю», «сажусь ужинать», «заказал роллы» — не вопрос к базе: Haiku понял, что человек занят едой, а записывать пока нечего */
 var busy=/^(?:съел|готовит|поправка|ответ|нечего писать)$/.test(res.meaning||'')||/^\s*жду/i.test(res.reply||''),
  vague=!busy&&(res.kind==='unclear'||res.kind==='food_log')&&!acts.length&&!!m&&canKnow()&&remark(m.text),off=(res.kind==='off_topic'&&!(res.reply&&!asksIt(m?m.text:'')&&DAYLOG.test(m?m.text:''))||vague)&&!!m&&canKnow()&&!ORDER.test(m.text);
 if(vague)slot.vague=res.reply;
 if((QUESTION[res.kind]||off)&&!acts.length&&ctx.respond&&m){
  /* вопрос — сначала бот приложения: «Как готовить», состав, записи дневника. «арахис это боб, а не орех» — мысль о еде (meaning «другое»):
     правила отвечают, но в дневник не пишут */
  var asked=off||res.meaning==='другое'?ruled:byRules,bh=asked(ctx,m,m.text),bt=plain(bh),aways=off&&ASIDE.test(bt);
  if(bh&&!NOANS.test(bt)&&!aways){lastQA={ms:nowMs,text:text,answer:bt.slice(0,600)};show(chat,slot,bh+meta(j),ctx);return}
  /* правила не поняли фразу целиком — Haiku пересказал вопрос просто (plain_question): ответ берём из наших карточек и данных,
     модель его не пишет; случай уходит в журнал разговоров, чтобы частое перенести в правила (Астамур 15–16.12.2026) */
  var pq=String(res.plain_question||'').trim(),ph=aways?bh:'',know=res.kind!=='records_question'&&canKnow();
  if(pq&&pq.toLowerCase()!==String(text).trim().toLowerCase()){
   ph=asked(ctx,m,pq);var pt=plain(ph);if(NOANS.test(pt))ph='';
   if(ph&&!know){NOTE.push('Пересказ: '+pq);lastQA={ms:nowMs,text:text,answer:pt.slice(0,600)};show(chat,slot,ph+meta(j),ctx);return}
   text=pq;   // поиск — по простому вопросу: он короче и точнее
  }
  /* в knowTurn идут слова человека: пересказ теряет тревогу и смысл («веса не идут» о штанге → «почему не меняется вес»). Ответ правил на пересказ — только
     предложение, подходит ли он, решает Haiku */
  if(know){knowTurn(chat,m,ctx,m.text,slot,ph);return}
  if(res.kind!=='records_question'){slot.text='Ищу в интернете';ctx.render();return webTurn(chat,text,ctx,slot,at,t)}
  show(chat,slot,(bh||'<p>Не нашёл ответа.</p>')+meta(j),ctx);return;
 }
 var batch='h'+(++BATCH),first=[],made=[],lost=[],alien=[],none=[],list=paired(chat,res.commands,text),part=partTime(list,text,t),mute=false;
 if(open&&acts.length)closeOpen(chat);
 list.forEach(function(c){
  if(part&&part.fits(c))c=Object.assign({},c,{time:part.time,date:part.date,approx:true});
  else if(c.op==='add'&&c.product){var ls=lateSort(c,list,text,t);if(ls){c=ls;mute=true}}
  if(c.op==='ask'){
   /* уточнили сорт давней записи: спрашивать «Заменить?» незачем, если такого сорта нет */
   var k=c.guard==='old_record'&&c.change&&c.change.sort?c.change:null,o=k&&findItem(c.target);
   if(o&&!sorted(k,k.product||headOf(nameOf(o.item)).join(' '),o.date,t.slice(0,10))){none.push(noSort(k.sort,nameOf(o.item),true));return}
   ask=c;return}
  if(c.op==='add'&&c.product){c=branded(c,c.date||t.slice(0,10),t.slice(0,10));var w={},so=c.sort?sorted(c,c.product,c.date||t.slice(0,10),t.slice(0,10)):null,miss=c.sort&&!so?c.sort:'';c=so||unsorted(c);h+=write(chat,c,t,w,batch,made);
   var ns=(w.ids||[]).map(function(id){var f=findItem(id);return f?nameOf(f.item):''}).filter(Boolean),e1=ns.length===1&&entryOf(MealBot.state(chat),w.ids[0]);
   if(!miss&&e1&&fatLack(c.product,e1.line,ns[0]))miss=c.product;
   if(miss&&ns.length)none.push(noSort(miss,ns.join('; ')));made=made.concat(w.ids||[]);if(!(w.ids||[]).length)lost.push(c.product);else if(!w.ids.some(function(id){return sortTold(chat,id)}))alien=alien.concat(odd(c,w.ids));wrote=true;if(w.first)first.push(w.first);if(!saysState(text))byGuess(w.ids)}
  else if(c.op==='change'){var ch=change(chat,c,t);h+=ch;wrote=true;if(acts.length===1&&/^<p>Так и записано/.test(ch))mute=true}
  else if(c.op==='delete'){var f=remove(c.target);if(f){h+='<p>Удалил «'+esc(nameOf(f.item))+'».</p>'+undoChip(chat,[dropped(f)],'Вернуть');wrote=true}}
 });
 if(acts.length>1)h=once(h);
 if(part&&made.length)h+='<p class="mlHint">Время поставил сам: '+esc(part.time)+'. Не так — скажи: «нет, в 8 утра».</p>';
 /* ответ — начало вопроса («Какие орешки?» при вопросе «Какие орешки? Это миндаль?») — не повторяем */
 var sameQ=function(a,q){a=plain(a).toLowerCase().replace(/[\s.!?…]+$/,'');q=plain(q).toLowerCase();return !!a&&q.indexOf(a)===0};
 /* записано и что-то взято за человека — Haiku говорит что; прежняя функция (без meaning) пишет туда лишнее */
 var line=mute||wrote&&!res.meaning?'':honest(String(res.reply||'').trim(),lost);
 if(ask&&sameQ(line,ask.question))line='';else if(made.length)line=calm(line);
 if(line&&alien.length){var rest=honest(line,alien);if(rest!==line)line=('Взял самое близкое: '+made.map(function(id){var f=findItem(id);return f?nameOf(f.item):''}).filter(Boolean).join('; ')+'. Если другое, поправлю. '+rest).trim()}
 var gone=(none.join(' ')+' '+plain(h)).match(MISSING)||[];
 if(gone.length)line=honest(line,gone.map(function(x){return x.replace(/^[^«]*«|»$/g,'')}).filter(Boolean));
 if(none.length)line=(none.join(' ')+' '+line).trim();
 if(!line&&first.length)line='Взял: '+first.join('; ')+'. Если другое, поправлю.';
 if(line){
  line=line.replace(/[^.!?…]$/,'$&.');h+='<p>'+esc(line)+'</p>';
  /* что взято, уже сказал Haiku: подсказку правил «Взял самое близкое…» о том же не повторяем */
  if(/взял|записал/i.test(line))madeBy(MealBot.state(chat),made).forEach(function(a){a.line.picked=false;a.line.took=''});
 }
 if(ask){
  var key='a'+(++askSeq);asks[key]=ask;
  h+='<p>'+esc(ask.question)+'</p>'+(ask.options&&ask.options.length?buttons(ask.options,key):'');
  if(ask.guard!=='old_record')pending=ask.question+(ask.options?' ('+ask.options.join(' / ')+')':'');
 }
 if(!h)h=/^(?:поправка|ответ)$/.test(res.meaning||'')?'<p>Оставил как есть.</p>':'<p>Ничего не записал.</p>';
 if(!acts.length&&/^(?:unclear|off_topic)$/.test(res.kind))h=ifPain(h,text);
 show(chat,slot,h+meta(j),ctx,line);
}
/* Состояние назвал человек или его вывел по смыслу Haiku («жарю» — сырое). Выведенное в следующий раз не «как раньше». */
function saysState(t){return /(?:^|[^а-яё])(?:сыр(?:ой|ая|ое|ые|ого|ую|ых|ым|ом)|сух(?:ой|ая|ое|ие|ого|ую|их|им)|готов(?:ый|ая|ое|ые|ого|ую|ых|ым)|(?:с|от|об|за|под)?(?:вар[её]н|жарен|туш[её]н|печ[её]н|копч[её]н)|на\s+пару|гриль)/i.test(t)}
function byGuess(ids){(ids||[]).forEach(function(id){var f=findItem(id);if(f&&f.item.how)delete f.item.how})}
/* вопрос правил, на который человек ответил по-своему: ответ разобрал Haiku, старый вопрос закрываем */
function closeOpen(chat){var S=chat.bot,q=S&&S.ask&&S.ask.q;if(!q)return;S.pend=(S.pend||[]).filter(function(p){return p!==q&&(!q.phraseId||p.phraseId!==q.phraseId)});S.ask=null}
/* ── проверка по смыслу ──
   Правила пишут сразу и знают слова, но не смысл: «разогреваю сковородку», следом «индейка 210» — для них готовая индейка. Запись уже на экране, а Haiku сверяет её
   с фразой, разговором и прошлыми записями. Верно — молчит. Ошибка — правит эту же строку и говорит почему, кнопка возвращает как было. Вопросов не задаёт.
   Проверяется не всё: только если в фразе остались слова, которых нет в записи, продуктов три и больше, или сырое и готовое выбрали правила, а перед этим
   человек говорил не о записях. */
var STATE=/сыр(?:ой|ая|ое|ые)(?![а-я])|сух(?:ой|ая|ое|ие)(?![а-я])|вар[её]н|жарен|туш[её]н|запеч|приготовл/i,LOOK_MS=8000,looks=0;
var AGAIN=/(?:^|[^а-яё])(?:ещ[её]|снова|опять|втор|добавк|добав|тоже|кажд)/i;
/* та же еда из прежней фразы, записанная до пяти минут назад: «пюре 180», следом «пюре 210» — уточнение, а не вторая порция */
function justNow(id){return !!ADDED[id]&&Date.parse(localNow()+'Z')-Date.parse(ADDED[id]+'Z')<3e5}
function justSame(adds,text){
 if(AGAIN.test(text)||adds.length!==1)return [];
 var x=adds[0].item;
 return ((DB.days[(findItem(x.id)||{}).date]||{}).items||[]).filter(function(y){return y!==x&&y.fid===x.fid&&!y.of&&!y.tap&&(y.q!==x.q||y.u!==x.u)&&justNow(y.id)}).map(function(y){return y.id});
}
/* «яблоко 180 грамм», следом «это голден»: вес не назван, а такая же еда записана только что — похоже на уточнение, а не на вторую порцию */
function justKin(adds,text){
 if(AGAIN.test(text)||PART.test(text)||adds.length!==1)return false;
 var x=adds[0].item;
 return ((DB.days[(findItem(x.id)||{}).date]||{}).items||[]).some(function(y){return y!==x&&!y.of&&!y.tap&&justNow(y.id)&&sameFood(x,y)});
}
function unsure(chat,m,adds,left){
 if(!adds.length||pending)return false;
 if(left.length||adds.length>2)return true;
 var day=localNow().slice(0,10);
 if(adds.some(function(a){return (a.line.sameAs||a.line.habit)&&a.item.u==='шт'&&a.item.q>1||pastKind(a,day,m.text)})||justSame(adds,m.text).length||justKin(adds,m.text))return true;
 var guess=!saysState(m.text)&&adds.some(function(a){return a.line.took||STATE.test(nameOf(a.item))});
 if(!guess)return false;
 if(/(?:^|\s)(?:съел|поел|скушал)/i.test(m.text)&&adds.some(function(a){return /сыр(?:ой|ая|ое|ые)(?![а-я])|сух(?:ой|ая|ое|ие)(?![а-я])/i.test(nameOf(a.item))}))return true;
 return talkBefore(chat,m).some(function(x){return x.me&&x.free});
}
/* Правка нужна, когда меняется смысл: сырое или готовое, количество, время, другой названный продукт. «Лопатка баранья» на слово «баранина» — обычный выбор правил:
   такую правку Haiku не принимаем, человек увидел бы лишнюю замену */
function kin(a,b){return alike(a,b)||a.length>3&&b.length>3&&a.slice(0,4)===b.slice(0,4)}
function rawOf(n){return /сыр(?:ой|ая|ое|ые)(?![а-я])|сух(?:ой|ая|ое|ие)(?![а-я])|хлопья(?! вар)/i.test(n)?'сырое':STATE.test(n)||/каша|готов/i.test(n)?'готовое':''}
/* «пожарил 400 г фарша, съел 100»: съедено готовое, правила так и записали. «Сырой» здесь берём, только если это слово сказал человек (24.12.2026) */
var MADE=/(?:^|[^а-яё])(?:[а-яё]{0,3}(?:варил|жарил|тушил|готовил|пекл|пёк|пек)[аи]?|разогрел[аи]?)(?![а-яё]).*(?:съел|поел|скушал|себе|отрезал|попробовал)/i,RAWSAID=/(?:^|[^а-яё])(?:сыр|сух)(?:ой|ая|ое|ые|ие|ого|ую|ых|их|ым|им|ом|ем)(?![а-яё])/i;
function matters(c,x,text){
 var now=nameOf(x),old=letters(now),want=rawOf(c.product||''),u=c.unit||'',gram=/^(?:г|гр|мл)?\.?$/.test(u);
 /* «ложка ткемали» записана порцией: число то же, мера другая. Другую меру берём, только если человек её назвал */
 var said=/л\.$/.test(u)?/ложк|ложеч/i.test(text):letters(u).some(function(w){return letters(text).some(function(o){return alike(w,o)})});
 var same=c.amount===x.q&&(u===x.u||gram&&/^(?:г|мл)$/.test(x.u)||!u||!said)||c.amount===x.g&&gram;
 if(c.whole||c.amount!=null&&!same||c.time&&c.time!==x.t||c.date)return true;
 return !!c.product&&(!!want&&want!==rawOf(now)&&!(want==='сырое'&&MADE.test(text)&&!RAWSAID.test(text))||letters(c.product).some(function(w){return w.length>2&&letters(text).some(function(o){return kin(w,o)})&&!old.some(function(o){return kin(w,o)})}));
}
/* «готовит» значит сырой вес. Смысл Haiku видит сходу, а в команде пишет «минтай жареный на масле», «курица запечённая» или не пишет ничего: сырую пару
   ставим сами, теми же словами, что и по верной команде. null — запись и так сырая или сырой такой еды в базе нет (24.12.2026) */
var GRAIN=/(?:^|[^а-яё])(?:рис|греч|круп|каш|овсян|перлов|пш[её]н|булгур|кускус|киноа|полб|ячнев|манн|макарон|спагетти|паст|лапш|вермишел|чечевиц|фасол|нут|горох|маш)/i;
function uncook(chat,a,t){
 var f=findItem(a.item.id),now=f?nameOf(f.item):'',was=f&&Object.assign({},f.item);if(rawOf(now)!=='готовое')return null;
 var x=mend(chat,{target:was.id,product:(GRAIN.test(now)?'сухой ':'сырой ')+(a.line.spoken||headOf(now)[0])},t,true);if(!x||x.same)return null;
 if(rawOf(nameOf(x.item))==='сырое'&&sameFood(was,x.item)&&!x.none)return x;
 x.back();NOTE.pop();refresh();return null;
}
/* Haiku пересказал уже записанное вместо того, чтобы промолчать: второй раз не пишем */
function repeats(c,adds){
 var w=letters(c.product).filter(function(x){return x.length>2});
 return adds.some(function(a){if(!findItem(a.item.id))return false;var own=letters(nameOf(a.item)).concat(letters(a.line.spoken),letters(a.line.raw));
  return w.some(function(x){return own.some(function(o){return kin(x,o)})})&&(c.amount==null||c.amount===a.item.q||c.amount===a.item.g)});
}
/* Убрать запись проверка может, только если записывать было нечего («хотел съесть и передумал»), одно и то же записано дважды из одной фразы или человек сам
   просил не повторять («если ещё не записано»). Та же еда, названная снова через время, — вторая порция, а не повтор (Астамур, 23.12.2026) */
var ONCE=/(?:если|не помню|кажется|вроде|может)[^.!?]*(?:запис|внес|внёс|добав|отмеч|там)|(?:уже|ещ[её] не)\s+(?:запис|внес|внёс|добав|отмеч)/i;
var PLAIN=/^(?:мяс|филе|без|кож|кост|сыр(?:ой|ая|ое|ые)$|сух|вар|жар|туш|запеч|обжар|приготовл|масл|духовк|гриль|свеж|мышечн|ткань)/;
function sameFood(a,b){var x=letters(nameOf(a)).filter(function(w){return w.length>2&&!PLAIN.test(w)}),y=letters(nameOf(b));return a.fid===b.fid||x.some(function(w){return y.some(function(o){return kin(w,o)})})}
/* «кофе выпил, круассан не стал», «съел только котлету»: этого человек не ел, сам сказал. Хоть одна запись из фразы остаётся (24.12.2026) */
var LEFT=/(?:^|[^а-яё])(?:не\s+(?:стал[аи]?|съел[аи]?|ел[аи]?|доел[аи]?|выпил[аи]?|пил[аи]?|допил[аи]?|осилил[аи]?|тронул[аи]?|притронул\S*|успел[аи]?|смог(?:ла|ли)?|буду|хочу|захотел[аи]?)|только|лишь|оставил[аи]?|отдал[аи]?|выбросил[аи]?|вернул[аи]?|отказал\S*)(?=[^а-яё]|$)/i;
function spare(f,res,ids,text,a){
 if(LEFT.test(text)&&ids.some(function(x){return x!==f.item.id&&findItem(x)}))return true;
 var guess=!a||!a.line.explicit||a.line.usual||a.line.habit||a.line.sameAs||a.line.approx;   // «разделываю курицу, филе 330»: «курица, 1 кусок» человек не взвешивал
 return res.meaning==='нечего писать'||(DB.days[f.date].items||[]).some(function(y){
  return y!==f.item&&!y.of&&(ids.indexOf(y.id)>=0&&y.t===f.item.t||ONCE.test(text)||guess&&y.fid===f.item.fid&&justNow(y.id)&&!AGAIN.test(text))&&(y.fid===f.item.fid||kin(letters(nameOf(y))[0]||'',letters(nameOf(f.item))[0]||'')||guess&&sameFood(f.item,y))})}
async function second(chat,m,ctx,adds,html,id,said,next){
 var t=localNow(),was={},ids=adds.map(function(a){was[a.item.id]=JSON.stringify([a.item.fid,a.item.q,a.item.u,a.item.t]);return a.item.id}),say=notes(said),h='',line='',j={};
 var S0=MealBot.state(chat),split=(S0.cpLast&&S0.cpLast.commit&&S0.cpLast.commit.add||[]).map(function(a){return a.item.id}),twins=justSame(adds,m.text),kinds={};
 adds.forEach(function(a){kinds[a.item.id]=pastKind(a,t.slice(0,10),m.text)});
 var fresh=function(x){var f=findItem(x);return !!was[x]&&!!f&&JSON.stringify([f.item.fid,f.item.q,f.item.u,f.item.t])===was[x]};
 looks++;NOTE=[];
 var at=await token(),stop=new AbortController(),timer=setTimeout(function(){stop.abort()},talk?LOOK_MS/2:LOOK_MS);
 if(at)try{var r=await fetch(FN,{method:'POST',headers:hdr(at),body:JSON.stringify(asks4(chat,m,m.text,t,ids)),signal:stop.signal});
  j=await r.json().catch(function(){return {}});j.http=r.status}catch(e){j={}}
 clearTimeout(timer);looks--;
 var i=chat.msgs.findIndex(function(x){return x.id===id});
 if(j.http===200&&j.checked&&j.result&&i>=0){   // без checked на сервере прежняя функция: она разобрала бы фразу заново
  spent+=j.cost_usd||0;count++;setTimeout(spendShow,800);
  var S=MealBot.state(chat),own=NOTE,backs=[],named=[],made=[],lost=[],none='',fail=false,skip=false,twice=false,TURN={change:0,add:1,delete:2},miss=function(x){none=(none+' '+x).trim()};NOTE=[];
  var moved=(j.result.commands||[]).filter(function(c){return c.op==='change'&&fresh(c.target)&&c.amount!=null}).map(function(c){return {id:c.target,q:c.amount}});
  if(!(S.ask||(S.pend||[]).length||S.offer))paired(chat,j.result.commands,m.text).filter(function(c){return c.op in TURN}).sort(function(a,b){return TURN[a.op]-TURN[b.op]}).forEach(function(c){
   if(fail)return;
   if(c.op!=='delete')c=branded(c,t.slice(0,10),t.slice(0,10));
   /* «творог простоквашино 200 грамм»: творог записан порцией, а вес остался у марки. Это та же запись, а не вторая: вес ставим ей */
   if(c.op==='add'&&c.product&&c.amount!=null&&!AGAIN.test(m.text)){
    var own1=adds.filter(function(a){var n=letters(nameOf(a.item));return fresh(a.item.id)&&(!a.line.explicit||a.line.usual||a.line.habit)&&letters(c.product).every(function(w){return w.length<3||n.some(function(o){return kin(w,o)})})});
    if(own1.length===1)c={op:'change',target:own1[0].item.id,amount:c.amount,unit:c.unit,sort:c.sort,time:c.time,date:c.date};
   }
   if(c.op==='change'&&fresh(c.target)){
    var it=findItem(c.target).item,k=kinds[c.target];
    if(c.sort){   // «хурма королёк» правила записали хурмой
     var so=sorted(c,c.product||headOf(nameOf(it)).join(' '),findItem(c.target).date,t.slice(0,10));
     if(so)c=Object.assign(so,{kind:true});else{if(!sortTold(chat,c.target))miss(noSort(c.sort,nameOf(it)));skip=true;c=unsorted(c);if(c.amount==null&&!c.time&&!c.date)return;delete c.product}}
    if(k&&c.product&&(low(c.product)===low(k)||headOf(c.product).every(function(w){return headOf(k).some(function(o){return kin(w,o)})})&&(!fatOf(c.product)||fatOf(c.product)===fatOf(k))))c=Object.assign({},c,{product:k,kind:true});
    if(!c.kind&&!matters(c,it,m.text)||(c.amount!=null||c.whole)&&split.indexOf(c.target)>=0){skip=true;return}
    var x=mend(chat,c,t,!saysState(m.text));if(!x){fail=true;return}if(x.none){miss(x.none);skip=true}if(!x.same){backs.push(x.back);if(!x.none)named.push(nameOf(x.item))}}
   else if(c.op==='change'){   // запись из другой фразы проверка не правит, кроме сорта, названного следом: «антоновка» после яблока
    var g=c.sort&&justNow(c.target)&&findItem(c.target),sg=g&&sorted(c,c.product||headOf(nameOf(g.item)).join(' '),g.date,t.slice(0,10)),y=sg&&mend(chat,sg,t);
    if(y&&!y.same){backs.push(y.back);named.push(nameOf(y.item))}else if(g&&!y&&!sortTold(chat,c.target))miss(noSort(c.sort,nameOf(g.item),true));
    /* «рис был басмати»: сорт прежней записи, значит, рис, который правила записали по этой фразе ещё раз, лишний */
    if(g&&!PART.test(m.text)&&!AGAIN.test(m.text))ids.forEach(function(id){var e=fresh(id)&&findItem(id),r=e&&sameFood(g.item,e.item)&&remove(id);if(r){backs.push(dropped(r));twice=true}});
    skip=true}
   else if(c.op==='delete'){
    var into=fresh(c.target)&&findItem(c.target).item.q,same=moved.some(function(x){return x.id!==c.target&&x.q===into});
    if(!(fresh(c.target)&&(same||spare(findItem(c.target),j.result,ids,m.text,entryOf(S,c.target)))||twins.indexOf(c.target)>=0)){skip=true;return}
    var f=remove(c.target);if(f){backs.push(dropped(f));if(named.indexOf(nameOf(f.item))>=0)twice=true;else named.push('убрал «'+nameOf(f.item)+'»')}}
   else if(c.op==='add'&&c.product){if(repeats(c,adds)){skip=true;return}var w={},sa=c.sort&&sorted(c,c.product,c.date||t.slice(0,10),t.slice(0,10)),no=sa?'':c.sort;h+=write(chat,sa||unsorted(c),t,w,null,made);made=made.concat(w.ids||[]);if(!(w.ids||[]).length)lost.push(c.product);else if(no)miss(noSort(no,nameOf(findItem(w.ids[0]).item)));if(!saysState(m.text))byGuess(w.ids)}
  });
  if(!fail&&j.result.meaning==='готовит'&&!saysState(m.text)&&!MADE.test(m.text))adds.forEach(function(a){
   var u=fresh(a.item.id)&&uncook(chat,a,t);if(u){backs.push(u.back);named.push(nameOf(u.item))}});
  /* одна правка не вышла — отменяем все: «курица с рисом» одним блюдом не нашлась, а рис отдельно уже убран */
  if(fail){backs.reverse().forEach(function(b){b()});unwrite(chat,made);refresh();backs=[];h='';NOTE=[]}
  var html2=html+'<p class="mlHint">Правила бота, проверил Haiku'+meta(j).replace(/^<p class="mlHint">Amurio · Haiku 5\.5/,'');
  if(h||backs.length||none){
   line=skip?'':honest(calm(j.result.reply),lost);if(!line)line=(named.length?'Поправил: '+named.join('; ')+'.':'')+(twice?' Повтор убрал.':'');line=(line+' '+none).trim();
   html2=html+'<p>'+esc(line)+'</p>'+h+undoChip(chat,backs,'Вернуть как было')+meta(j);
   say=(line?line.replace(/[.\s]+$/,'')+'. ':'')+notes();remember(chat,line);
  }
  /* «выпил литр водки, вино и пиво» — правила записали напитки, а Haiku увидел беду: номер помощи над записью, сама запись остаётся,
     поэтому из карточки берём текст и первые шаги, без «ничего не записал» */
  var sosHTML=j.result.kind==='help'?aid(j.result,m.text).split('<p class="mlHint">')[0]:'';
  if(sosHTML){html2=sosHTML+html2;say=spoken(sosHTML);prev=lastQA=null;TALKS.length=0}
  chat.msgs[i]=Object.assign({},chat.msgs[i],{html:html2});if((h||backs.length||none||sosHTML)&&chat===D)ctx.render();
  if(j.turn_id)outcome({id:j.turn_id,at:at},'Проверка записи: '+(sosHTML?'номер помощи':line||h?NOTE.concat(line||[]).join(' · '):fail?'правка не вышла, оставил как было':'верно'));
  NOTE=own;
 }
 if(talk)speakThen(say||spoken(html),next||listen);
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
 remember(chat,opt,mo);turn(chat,opt,CTX,mo);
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
/* «груша 200 г и покажи день», «банан 100 г и поставь 1800 калорий»: в одной фразе еда и просьба. Делят её правила (splitRequests в bot.js). Раньше такая фраза
   уходила в svcTurn: просьбу бот выполнял, а еда терялась молча (23.12.2026). Еду правила понимают — делают обе просьбы сами, не понимают — разбирает Haiku.
   Ответ — слова одной еды; '' — просьба одна */
function mixed(m){
 var p=null;try{p=MealBot.two&&MealBot.two(String(m&&m.text||''))}catch(e){}
 var f=(p||[]).filter(function(x){return x.kind==='food'});return f.length&&f.length<p.length?f.map(function(x){return x.text}).join(', '):'';
}
/* «съел банан, у меня аллергия на рыбу, что поесть»: рядом с вопросом названо съеденное (MealBot.beside). Вопрос уходил в svcTurn или в базу, а запись
   терялась молча (28.12.2026). Еду правила понимают — пишут и отвечают сами, как без Haiku. Не понимают — они отвечают на вопрос, а еду записывает Haiku.
   Не знают ответа — на вопрос после записи отвечает Haiku. Считается один раз на фразу */
var BS={};
function beside(chat,m){
 if(pending||waiting(MealBot.state(chat)))return null;
 if(BS.id!==m.id||BS.text!==m.text){BS={id:m.id,text:m.text,r:null};try{BS.r=MealBot.beside(m)}catch(e){}}
 return BS.r;
}
function rulesOwn(chat,m){
 if(pending||!m||typeof m.text!=='string'||!m.text.trim())return false;
 if(afterGuess(chat,m))return false;
 var food=mixed(m),part=food&&probed({id:m.id+'+',text:food,eaten:m.eaten});if(food&&!waiting(MealBot.state(chat)))return !!(part&&part.clean&&part.n>0&&!part.miss);
 var ate=beside(chat,m);if(ate&&ate.clear)return true;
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
/* Правила отказались, а человек занят едой: «сварил на всех, себе 350», «съел половину», «варю плов», «настроение так себе, съел шоколадку» — разберёт Haiku.
   Сон, шаги и тренировку без еды правила отводят сами. */
var PARTY=/^(?:Похоже, это готовка|Сколько граммов было в съеденной части)/,NOTFOOD=/^(?:Это не про еду, сюда не записал|Пока ничего не записано)/,MEALW=/(?:^|\s)(?:завтрак|обед|ужин|перекус|полдник)/i;
var NOBASE=/^(?:В базе нет «[^»]*»(?:\. Запись оставил как была| — запись «)|Не нашёл «[^»]*»\. Запись оставил как была)/;
function refused(h,t,late){
 h=plain(h);if(late&&/^Так и записано/.test(h)||PARTY.test(h)||NOBASE.test(h))return true;   // «хотя нет, это сырой вес», «однопроцентный» — уточнение, а не продукт «вес»
 if(!NOTFOOD.test(h))return false;
 var said=letters((h.match(/«[^»]*»/g)||[]).join(' '));   // «лёг в час, утром кофе и сырник»: названо не едой только начало, остальное потеряно
 return TAKEN.test(t)||MEALW.test(t)||said.length>0&&letters(t).some(function(w){return !EMPTY.test(w)&&!said.some(function(o){return alike(w,o)})});
}
function snap(S){var o={};Object.keys(S).forEach(function(k){o[k]=Array.isArray(S[k])?S[k].slice():S[k]});return o}
function rewind(S,o){Object.keys(S).forEach(function(k){if(!(k in o))delete S[k]});Object.keys(o).forEach(function(k){S[k]=o[k]})}
/* открытый вопрос правил словами: «Какой вариант записать: рыба, 180 г? (Лосось…, Треска…)» */
function openText(S){
 var l=S.ask&&S.ask.kind==='pick'&&S.ask.q&&S.ask.q.line;if(!l)return '';
 return 'Какой вариант записать: '+(l.spoken||l.name)+(l.explicit&&l.q!=null?', '+num(l.q)+' '+(l.u||''):'')+'? ('+(l.alts||[]).filter(function(a){return FOODS[a]}).slice(0,4).map(function(a){return FOODS[a].n}).join(' / ')+')';
}
function rulesTurn(chat,m,ctx,svc){
 var t=localNow(),today=t.slice(0,10),before=allIds(),h='',asks=!!svc&&knowAsk(chat,m),S=MealBot.state(chat),was=acted(S),kept=snap(S),miss=DB.botMiss&&structuredClone(DB.botMiss),open=svc?'':openText(S),
  ate=svc?null:beside(chat,m);
 NOTE=[];try{h=ctx.respond(svc?Object.assign({},m,{serviceOnly:true,haiku:canKnow()}):ate&&canKnow()?Object.assign({},m,{askHaiku:true}):m)||''}catch(e){h=''}
 if(!h||svc&&(NOANS.test(plain(h))||SVCNO.test(plain(h))))return false;
 var idle=was===acted(S)&&Object.keys(allIds()).sort().join()===Object.keys(before).sort().join();
 if(idle&&!asks&&!waiting(kept)&&refused(h,m.text,!talkBefore(chat,m).some(function(x){return Date.now()-x.ms<3e5}))){rewind(S,kept);if(miss)DB.botMiss=miss;else delete DB.botMiss;return false}
 /* ответ на вопрос правил они не поняли («не знаю какая, белая») — второй раз не спрашиваем, решает Haiku */
 if(open&&idle&&/жду ответа/.test(plain(h))){rewind(S,kept);turn(chat,m.text,ctx,m,open);return true}
 if(svc&&!pending&&was===acted(MealBot.state(chat))&&(aside(m,h)||MealBot.gaveUp(h)&&baseAsk(chat,m))){knowTurn(chat,m,ctx,m.text,null,h);return true}
 var after=allIds();Object.keys(after).forEach(function(id){if(!before[id]){ADDED[id]=t;(ADDED.__days=ADDED.__days||{})[after[id]]=1;
  var f=findItem(id);if(f)NOTE.push('Записал: '+nameAmount(f.item)+(f.item.t?' в '+f.item.t:'')+(f.date!==today?' ('+f.date+')':''))}});
 Object.keys(after).forEach(function(id){if(!before[id])sayTold(chat,id)});
 /* «съел банан, забыл выпить таблетку, что делать»: справка о лекарстве записывает еду сама, второй шаг записал бы её ещё раз (28.12.2026) */
 var wrote=!!m.next&&Object.keys(after).some(function(id){return !before[id]});
 if(wrote)m=Object.assign({},m,{next:null});
 if(asks&&judged(chat,m,h,was,Object.keys(before).sort().join()===Object.keys(after).sort().join())){knowTurn(chat,m,ctx,m.text,null,h);return true}
 prev=alarm(m.text)?null:{ms:Date.parse(t+'Z'),text:m.text};
 var later=!!ate&&S.askHaiku===m.id,said=ate&&ate.ask&&!later||wrote?spoken(h):'',
  slot={id:'b'+(++chat.seq),who:'bot',kind:'typing',text:'',saved:m.saved,whole:!!said,next:later?function(){knowTurn(chat,Object.assign({},m,{saved:true}),ctx,m.text)}:/data-help/.test(h)?null:m.next};chat.msgs.push(slot);chat.busy++;
 if(asks||said||m.saved){   /* «а перед сном?» после быстрого ответа — тоже продолжение */
  var own=HappyKnowledge.sure(m.text);if(!own)HappyKnowledge.forget();
  lastQA={ms:Date.parse(t+'Z'),text:m.text,answer:spoken(h),from:own?'':'<p>'+esc(KSAY.under)+'</p>',id:slot.id,know:true};
 }
 var adds=Object.keys(after).filter(function(id){return !before[id]}).map(function(id){return entryOf(S,id)}).filter(function(a){return a&&!a.hide&&!a.item.of&&!a.item.tap}),
  left=leftover(ate?ate.did:mixed(m)||m.text,adds),mine=TALKS.filter(function(x){return x.id===m.id})[0],look=!svc&&unsure(chat,m,adds,left),note=NOTE.slice();
 if(mine)mine.free=!adds.length||left.length>0;
 show(chat,slot,h+'<p class="mlHint">Правила бота · без Haiku · $0</p>',ctx,said,look,adds.length===1&&GENERAL.test(low(adds[0].line.spoken)));
 if(look){NOTE=note;second(chat,m,ctx,adds,h,slot.id,said,slot.next)}
 return true;
}
/* бот ответил сам — команда, справка, данные приложения («поставь 1800 калорий», «вес 82», «удали последнее»): отвечают правила (08.12.2026, пачка 3 настроек).
   Правила тут не разбирают еду и не отказывают (serviceOnly в bot.js): пустой ответ или «пока не умею» — фразу берёт Haiku */
var SVCNO=/Не нашёл|Отменять пока нечего/;   // правила не нашли запись — пусть Haiku посмотрит записи дня сам
function svcTurn(chat,m,ctx){
 if(pending||!m||typeof m.text!=='string'||!m.text.trim()||mixed(m))return false;
 var ate=beside(chat,m),was=prev;   // сама эта фраза для Haiku не «предыдущая»
 return rulesTurn(chat,ate?Object.assign({},m,{saved:true,next:function(){prev=was;turn(chat,ate.did,ctx,Object.assign({},m,{text:ate.did,none:function(slot,j){show(chat,slot,'<p>'+KSAY.kept+'</p>'+meta(j),ctx)}}))}}):m,ctx,true);
}
/* вопрос, которого правила не знают, — Haiku. Рядом съеденное, которого они не поняли, — сначала запись, потом ответ */
function askTurn(chat,m,ctx){
 if(mixed(m))return false;
 var ate=beside(chat,m),know=function(more){knowTurn(chat,more?Object.assign({},m,more):m,ctx,m.text)};
 if(ate&&ate.ask&&canKnow()){turn(chat,ate.did,ctx,Object.assign({},m,{text:ate.did,next:function(){know({saved:true})},none:function(slot){knowTurn(chat,m,ctx,m.text,slot)}}));return true}
 if(!knowAsk(chat,m)&&!baseAsk(chat,m))return false;
 know();return true;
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
/* О разрешении ещё не спрашивали: спрашиваем, пока фраза никуда не ушла. «Не сейчас», нет связи или доступа — отвечают правила бота.
   Человеку плохо — не спрашиваем: помощь бот показывает сразу */
function askFirst(chat,m,ctx){
 if(alarm(m.text)||HappyKnowledge.pain&&HappyKnowledge.pain(m.text||''))return false;
 var slot={id:'b'+(++chat.seq),who:'bot',kind:'typing',text:''};chat.msgs.push(slot);chat.busy++;ctx.render();
 HappyPrivacy.request(MealData.account,'text',{voice:true}).then(function(yes){
  chat.busy--;var i=chat.msgs.indexOf(slot);if(i<0)return;
  if(yes){chat.msgs.splice(i,1);if(window.HaikuChat.take(chat,m,ctx))return;chat.msgs.splice(i,0,slot)}
  chat.msgs[i]={id:slot.id,who:'bot',kind:'reply',html:ctx.respond(m)};ctx.render();
 });
 return true;
}
window.HaikuChat={take:function(chat,m,ctx){if(chat.kind!=='meal'||!switchOn())return false;if(may('text')===null)return askFirst(chat,m,ctx);if(!amurioOn())return false;CTX=ctx;if(voiceCmd(m.text||'')){ctx.render();return true}remember(chat,m.text,m);if(isTalk(m.text)&&talkTurn(chat,m,ctx))return true;if(halfTurn(chat,m,ctx))return true;if(whenceTurn(chat,m,ctx))return true;if(rulesOwn(chat,m)&&rulesTurn(chat,m,ctx))return true;if(svcTurn(chat,m,ctx))return true;if(!askTurn(chat,m,ctx))turn(chat,m.text,ctx,m);return true}};
})();
