/* Happy: язык интерфейса (HappyI18n). Проба 05.12.2026 в лаборатории Sport, в выпуски не подключено.
 * Астамур 05.12.2026: язык — настройка аккаунта (профиль, рядом с «Единицами измерения»), одна на три приложения;
 * пока не выбран — язык телефона, если он есть среди переводов, иначе русский.
 *
 * Как работает проба: код приложений пишет экраны по-русски, как раньше; этот модуль поверх экрана заменяет русский
 * текст переводом из словаря выпуска (<папка выпуска>/i18n/<язык>.json, его собирает i18n/tools/make_app_dict.py
 * из переводов в i18n/). Ищет: точную строку; строку с подстановками («{n} мин» → «{n} min»); части через « · » и « — »;
 * число со словом. Чего нет в словаре — остаётся по-русски и попадает в HappyI18n.missing() для сверки.
 * Не трогает: поля ввода, то, что человек пишет сам (contenteditable), стили и скрипты, элементы с translate="no".
 * Русский оригинал каждого заменённого места помнится: смена языка и возврат к русскому — без перезагрузки.
 *
 *   HappyI18n.set(lang)   — 'ru' | 'en' | 'de' | 'es' | '' (пусто — язык телефона); запоминает на устройстве до входа
 *   HappyI18n.lang        — язык, который сейчас на экране; HappyI18n.effective(chosen) — что покажется для выбора
 *   HappyI18n.t(ru)       — перевод одной русской строки (или она сама), для кода, который захочет спросить напрямую
 *   HappyI18n.missing()   — русские тексты на экране, которых не нашлось в словаре
 * — Claude · 05.12.2026 */
(function(root){
'use strict';
const LANGS=['ru','en','de','es'],NAMES={ru:'Русский',en:'English',de:'Deutsch',es:'Español'};
const CACHE='happy-language-v1',CYR=/[А-Яа-яЁё]/,ATTRS=['placeholder','title','aria-label','alt'];
const SKIP=new Set(['SCRIPT','STYLE','NOSCRIPT','TEXTAREA','CODE','PRE','svg','SVG']);
const INLINE=new Set(['B','STRONG','I','EM','U','SMALL','SUP','SUB','BR','MARK','S']);
const norm=s=>String(s).replace(/\s+/g,' ').trim();
let lang='ru',dict=null,memo=new Map(),missing=new Set(),observer=null,pending=new Set(),scheduled=false,want='ru',loads={};
const texts=new Map(),attrs=new Map(),inlines=new Map();   // узел → {ru, out}: чтобы вернуть русский и не переводить своё

function phone(){
 const list=(root.navigator&&(root.navigator.languages||[root.navigator.language]))||[];
 for(const l of list){const c=String(l||'').slice(0,2).toLowerCase();if(LANGS.includes(c))return c}
 return 'ru';
}
const effective=chosen=>LANGS.includes(chosen)?chosen:phone();
function cached(){try{return root.localStorage.getItem(CACHE)||''}catch(e){return ''}}
function remember(chosen){try{chosen?root.localStorage.setItem(CACHE,chosen):root.localStorage.removeItem(CACHE)}catch(e){}}

/* ── словарь ── */
function compile(d){
 const tpl=[];
 for(const [ru,out] of d.tpl||[]){
  // подстановка сразу за русской буквой («подход{x2}», «стал{p}») — русское окончание: ловим 0–3 буквы,
  // в переводе её нет или она станет окончанием множественного числа (ending); перед буквой («{n}к») — не берём
  if(/\}[A-Za-zА-Яа-яЁё]/.test(ru))continue;
  const parts=ru.split(/(\{[^{}]*\})/),names=[],ends=new Set();let re='^',longest='';
  parts.forEach((p,i)=>{
   if(/^\{[^{}]*\}$/.test(p)){
    names.push(p);
    if(i>0&&/[А-Яа-яЁё]$/.test(parts[i-1])){ends.add(p);re+='([а-яё]{0,3})'}else re+='([\\s\\S]+?)';
   }
   else{re+=p.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');if(p.length>longest.length)longest=p}
  });
  // шаблон без русского «якоря» хотя бы из трёх букв ловил бы что угодно («{x} на {y}» превращал «на» внутри любой фразы)
  if((longest.match(/[А-Яа-яЁё]/g)||[]).length<3)continue;
  tpl.push({re:new RegExp(re+'$'),names,ends,out,longest});
 }
 tpl.sort((a,b)=>b.longest.length-a.longest.length);
 // forms: русская форма слова после числа → [после 1, после других чисел] (08.12.2026)
 // ctx: перевод по месту — одно русское слово, разный смысл («Отменить»: Undo в боте, Cancel в листе); место ставит data-i18n-ctx (13.12.2026)
 const ctx=new Map(Object.entries(d.ctx||{}).map(([k,v])=>[k,new Map(Object.entries(v||{}))]));
 return {exact:new Map(Object.entries(d.exact||{})),tpl,forms:new Map(Object.entries(d.forms||{})),usda:d.usda||null,ctx};
}
/* номер выпуска в адресе словаря: новый выпуск — новый словарь, а не старый из кэша браузера (08.12.2026).
   Берётся из ?v= у этого файла или из заголовка «… · Update 46.20» (в Sport общие файлы встроены в страницу). */
const VQ=(()=>{try{const src=document.currentScript&&document.currentScript.src||'';const m=/[?&]v=([\w.]+)/.exec(src)||/Update\s+([\d.]+)/.exec(document.title||'');return m?'?v='+m[1]:''}catch(e){return ''}})();
/* доп. файлы словаря (Meal: названия продуктов из баз) — после строк интерфейса: точная строка интерфейса важнее */
function merge(main,extras){
 for(const x of extras)for(const [k,v] of Object.entries(x.exact||{}))if(!main.exact.has(k))main.exact.set(k,v);
 return main;
}
function load(l){
 if(l==='ru')return Promise.resolve(null);
 if(!loads[l])loads[l]=fetch('i18n/'+l+'.json'+VQ,{cache:'force-cache'}).then(r=>{if(!r.ok)throw Error('словарь '+l+': '+r.status);return r.json()})
  .then(d=>Promise.all((d.extra||[]).map(x=>fetch('i18n/'+x+'.'+l+'.json'+VQ,{cache:'force-cache'}).then(r=>r.ok?r.json():{}).catch(()=>({}))))
   .then(extras=>merge(compile(d),extras)))
  .catch(e=>{delete loads[l];throw e});
 return loads[l];
}
function lastNumber(m,i){
 for(let j=i;j>=1;j--){const x=/([−\-]?\d[\d\s]*(?:[.,]\d+)?)\s*$/.exec(m[j]||'');if(x)return parseFloat(x[1].replace(/\s/g,'').replace(',','.'))}
 return null;
}
/* «1 Tage», «1 sets» из шаблона с готовым множественным словом → «1 Tag», «1 set»: форма после 1 из forms (08.12.2026) */
let ONE=null;
function single(out){
 if(!dict.forms.size||!/(^|[^\d.,])1 /.test(out))return out;
 if(!ONE||ONE.d!==dict){ONE={d:dict,m:new Map()};for(const f of dict.forms.values())if(f[0]!==f[1])ONE.m.set(f[1],f[0])}
 return out.replace(/(^|[^\d.,])1 ([\p{L}-]+)/gu,(all,pre,w)=>ONE.m.has(w)?pre+'1 '+ONE.m.get(w):all);
}
/* несколько предложений, собранных кодом из разных строк: каждое — по отдельности (08.12.2026) */
function fromSentences(text){
 const parts=text.split(/(?<=[.!?…])\s+(?=[А-ЯЁA-Z«"0-9])/);if(parts.length<2)return null;
 const out=[];for(const p of parts){if(!CYR.test(p)){out.push(p);continue}const x=tr(norm(p));if(x===null)return null;out.push(x)}
 return out.join(' ');
}
function fromTemplate(text){
 for(const t of dict.tpl){
  if(!text.includes(t.longest))continue;
  const m=t.re.exec(text);if(!m)continue;
  let out=t.out;
  t.names.forEach((name,i)=>{
   let v=m[i+1];
   // русское окончание: в английском и испанском множественное — «s»; решает число перед словом, а не русская буква
   // («21 подход» — по-русски без окончания, по-английски sets)
   if(t.ends.has(name)){const num=lastNumber(m,i);v=lang==='de'?'':(num===null?(v?'s':''):(num===1?'':'s'))}
   else if(CYR.test(v)){const x=tr(norm(v));if(x!==null)v=x}
   out=out.split(name).join(v);
  });
  return single(out);
 }
 return null;
}
// « → » — путь в справочнике; «: » («Завтрак: начало») — только после шаблонов, чтобы не ломать «Записал: «{x}»» (08.12.2026)
function fromParts(text,seps=[' · ',' — ',' / ',' → ']){
 for(const sep of seps){
  if(!text.includes(sep))continue;
  const parts=text.split(sep),out=[];let ok=true;
  for(const p of parts){if(!CYR.test(p)){out.push(p);continue}const x=tr(norm(p));if(x===null){ok=false;break}out.push(x)}
  if(ok)return out.join(sep);   // не вышло по этому знаку — пробуем следующий («Тема — По умолчанию · исходное», 08.12.2026)
 }
 return null;
}
const MONTHS=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
const SHORT=['янв','фев','мар','апр','мая','июн','июл','авг','сен','окт','ноя','дек'];
const PREP={en:{'с':'from','до':'until','по':'through'},de:{'с':'ab','до':'bis','по':'bis'},es:{'с':'desde el','до':'hasta el','по':'hasta el'}};
function fromDate(text){
 const m=/^(\d{1,2}) ([а-яё]+)\.?(?: (\d{4}))?$/.exec(text);if(!m)return null;
 let mon=MONTHS.indexOf(m[2]),style='long';
 if(mon<0){mon=SHORT.findIndex(s=>m[2].startsWith(s)&&m[2].length<=4);style='short'}
 if(mon<0)return null;
 const y=m[3]?+m[3]:2000,o={day:'numeric',month:style};if(m[3])o.year='numeric';
 try{return new Intl.DateTimeFormat(lang,o).format(new Date(Date.UTC(y,mon,+m[1],12)))}catch(e){return null}
}
/* у числа не 1 в английском, немецком и испанском — множественное: «3 подхода» → форма «подходов» */
function many(word){
 const w=word.toLowerCase(),stem=w.slice(0,-1),list=[stem+'ов',stem+'ей',stem+'ев',stem+'й',stem+'ь',stem,w.slice(0,-2)+'ок',w.slice(0,-2)+'ек'];
 for(const c of list)if(c!==w&&dict.exact.has(c))return dict.exact.get(c);
 return null;
}
/* число и слово: форма по числу из словаря (forms) — «2 стакана» → «2 glasses», «1 подход» → «1 Satz» (08.12.2026);
   «2 стакана воды» — слово меры и остаток фразы по отдельности */
function byNumber(n,w){
 if(!dict.forms.size)return null;
 const pick=f=>{let x=f[n===1?0:1];if(lang!=='de'&&/^[А-ЯЁ]/.test(w))x=x[0].toUpperCase()+x.slice(1);return x};
 const lw=w.toLowerCase();
 if(dict.forms.has(lw))return pick(dict.forms.get(lw));
 // «ст. л. мёда»: самая длинная форма меры в начале, дальше — остаток фразы
 const words=lw.split(' ');
 for(let k=Math.min(3,words.length-1);k>=1;k--){
  const head=words.slice(0,k).join(' ');if(!dict.forms.has(head)||!dict.forms.get(head)[2])continue;   // только меры («3 дня назад» — не мера)
  const rest=w.split(' ').slice(k).join(' '),r=tr(rest);if(r===null)return null;
  const unit=pick(dict.forms.get(head));
  return lang==='en'||lang==='de'?unit+' '+(lang==='en'?'of ':'')+r:unit+' de '+r;
 }
 return null;
}
/* дробная часть: в английском точка, в немецком и испанском запятая, как по-русски */
function number(s){return lang==='en'?s.replace(/(\d),(\d)/g,'$1.$2'):s}
function fromNumber(text){
 const d=fromDate(text);if(d)return d;
 // «≈ 148 г», «= 20 г» — знак и количество; «Яйцо +1 шт» — счётчик: название и прибавка (08.12.2026)
 let z=/^([≈=~<>≤≥±]) (\S[\s\S]*)$/.exec(text);
 if(z){const x=tr(norm(z[2]));if(x!==null)return z[1]+' '+x}
 z=/^(\S[\s\S]*?) \+(\d[\d.,]*(?: [\s\S]+)?)$/.exec(text);
 if(z){const a=tr(norm(z[1])),b=tr(norm(z[2]));if(a!==null&&b!==null)return a+' +'+b}
 // «8 декабря, 10:00–11:00» — дата и остаток через запятую; «с 8 декабря» — с предлогом (08.12.2026)
 let q=/^(\d{1,2} [а-яё]+\.?(?: \d{4})?), ([\s\S]+)$/.exec(text);
 if(q){const a=fromDate(q[1]),b=CYR.test(q[2])?tr(norm(q[2])):q[2];if(a&&b!==null)return a+', '+b}
 q=/^(с|до|по) (\d{1,2} [а-яё]+\.?(?: \d{4})?)$/.exec(text);
 if(q){const a=fromDate(q[2]),w=(PREP[lang]||{})[q[1]];if(a&&w)return w+' '+a}
 // «0/62 г» — съедено из нормы: число через дробь и единица
 let m=/^([−+\-]?\d[\d\s.,:]*(?:\/\s*\d[\d\s.,]*)?)\s*(\S[\s\S]*)$/.exec(text);
 if(m&&CYR.test(m[2])){
  const n=parseFloat(m[1].replace(/\s/g,'').replace(',','.')),w=norm(m[2]);
  const x=byNumber(n,w)||(n!==1&&/^[а-яё]+[аяиы]$/i.test(w)&&many(w))||tr(w);
  if(x!==null)return number(m[1].trim())+(/^[%°]/.test(x)?'':' ')+x;
 }
 // «1 из 8», «из 750 мкг», «до 2 л»: короткий предлог, число и единица (у шаблона «из {n}» нет русского «якоря») (08.12.2026)
 m=/^(\d+) из (\d+)$/.exec(text);
 if(m){const w=tr('из');if(w!==null)return m[1]+' '+w+' '+m[2]}
 m=/^(из|до|от|по|около)\s+([−+\-]?\d[\d\s.,]*)(?:\s+(\S[\s\S]*))?$/.exec(text);
 if(m){
  const w=tr(m[1]),n=parseFloat(m[2].replace(/\s/g,'').replace(',','.'));
  const u=m[3]?(byNumber(n,norm(m[3]))||tr(norm(m[3]))):'';
  if(w!==null&&u!==null)return w+' '+number(m[2].trim())+(u?' '+u:'');
 }
 m=/^([\s\S]*\S)\s+([−+\-]?\d[\d.,:]*)$/.exec(text);
 if(m&&CYR.test(m[1])){const x=tr(norm(m[1]));if(x!==null)return x+' '+m[2]}
 return null;
}
/* «ягодицы» в списке через « · », а в словаре «Ягодицы»: та же строка с другой первой буквой */
function caseless(text){
 const first=text[0],other=first===first.toUpperCase()?first.toLowerCase()+text.slice(1):first.toUpperCase()+text.slice(1);
 if(other===text||!dict.exact.has(other))return null;
 const x=dict.exact.get(other);
 if(lang==='de')return x;   // в немецком существительные всегда с большой
 return first===first.toUpperCase()?x[0].toUpperCase()+x.slice(1):x[0].toLowerCase()+x.slice(1);
}
/* «Обед» в кавычках: переводится то, что внутри, кавычки — по языку (“…”, „…“, «…») (08.12.2026) */
const QUOTES={en:['“','”'],de:['„','“'],es:['«','»']};
function quoted(text){
 const m=/^«([^«»]+)»$/.exec(text);if(!m)return null;
 const x=tr(norm(m[1]));if(x===null)return null;
 const q=QUOTES[lang]||['«','»'];return q[0]+x+q[1];
}
function tr(text){
 if(!dict)return null;
 if(memo.has(text))return memo.get(text);
 memo.set(text,null);   // защита от круга
 let out=dict.exact.has(text)?dict.exact.get(text):null;
 if(out===null)out=caseless(text);
 if(out===null)out=quoted(text);
 // «3 подхода · 10 повт.» — сначала по частям, чтобы число осталось со своим словом;
 // «3 подхода» — число и слово из словаря надёжнее шаблона «{n} подхода» (там это мог быть «подход номер n»)
 if(out===null)out=fromParts(text);
 if(out===null)out=fromNumber(text);
 if(out===null)out=fromTemplate(text);
 if(out===null)out=fromParts(text,[': ',', ']);
 if(out===null)out=fromSentences(text);
 memo.set(text,out);
 return out;
}
/* перевод с местом: элемент или его родитель с data-i18n-ctx — сначала словарь этого места, нет там — обычный перевод */
function trAt(text,el){
 const c=el&&el.closest&&el.closest('[data-i18n-ctx]'),m=c&&dict&&dict.ctx&&dict.ctx.get(c.getAttribute('data-i18n-ctx'));
 return m&&m.has(text)?m.get(text):tr(text);
}
function t(ru){const x=lang==='ru'?null:tr(norm(ru));return x===null?ru:x}
/* текст не для экрана — выгрузка, «Поделиться», картинка отчёта, файл календаря (08.12.2026): строка за строкой, как на экране;
   ЗАГЛАВНЫЕ остаются заглавными. По-русски — как есть. */
function text(s){
 if(s==null||lang==='ru'||!dict)return s;
 return String(s).split('\n').map(line=>{
  const m=/^(\s*)([\s\S]*?)(\s*)$/.exec(line);if(!m[2]||!CYR.test(m[2]))return line;
  const caps=/[А-ЯЁ]{2}/.test(m[2])&&!/[а-яё]/.test(m[2]);
  const low=caps?m[2][0]+m[2].slice(1).toLowerCase():m[2];
  let x=t(low);if(x===low)x=t(m[2]);
  if(x!==low&&x!==m[2]&&caps)x=x.toUpperCase();
  return m[1]+x+m[3];
 }).join('\n');
}

/* ── экран ── */
function skipped(el){
 for(let e=el;e&&e.nodeType===1;e=e.parentNode){
  if(SKIP.has(e.nodeName)||e.isContentEditable||e.getAttribute('translate')==='no')return true;
 }
 return false;
}
function doText(n){
 const rec=texts.get(n),cur=n.data;
 if(rec&&cur===rec.out)return;
 if(rec)texts.delete(n);
 if(lang==='ru'||!CYR.test(cur)||!n.parentNode||skipped(n.parentNode))return;
 const x=trAt(norm(cur),n.parentNode);
 if(x===null){missing.add(norm(cur));return}
 const out=cur.match(/^\s*/)[0]+x+cur.match(/\s*$/)[0];
 texts.set(n,{ru:cur,out});n.data=out;
}
function doAttrs(el){
 for(const a of ATTRS.concat(el.nodeName==='INPUT'&&/^(button|submit)$/i.test(el.type)?['value']:[])){
  const cur=el.getAttribute(a);if(cur===null)continue;
  const key=el,map=attrs.get(key)||{},rec=map[a];
  if(rec&&cur===rec.out)continue;
  if(lang==='ru'||!CYR.test(cur))continue;
  const x=trAt(norm(cur),el);if(x===null){missing.add(norm(cur));continue}
  map[a]={ru:cur,out:x};attrs.set(key,map);el.setAttribute(a,x);
 }
}
/* абзац с <b>, <br> и подобными без атрибутов — одной строкой, как он записан в словаре */
function inlineForm(el){
 let s='',hasText=false,hasTag=false;
 for(const c of el.childNodes){
  if(c.nodeType===3){s+=c.data;if(CYR.test(c.data))hasText=true}
  else if(c.nodeType===1){
   if(!INLINE.has(c.nodeName)||c.attributes.length)return null;
   if(c.nodeName==='BR'){s+='<br>';hasTag=true;continue}
   const inner=inlineForm(c);if(inner===null)return null;
   s+='<'+c.nodeName.toLowerCase()+'>'+inner.s+'</'+c.nodeName.toLowerCase()+'>';hasTag=true;if(inner.hasText)hasText=true;
  }
  else if(c.nodeType!==8)return null;
 }
 return {s,hasText,hasTag};
}
function doInline(el){
 const rec=inlines.get(el);
 if(rec&&el.innerHTML===rec.out)return true;
 if(lang==='ru')return false;
 const f=inlineForm(el);if(!f||!f.hasTag||!f.hasText)return false;
 // абзац с тегами — только точная строка словаря: шаблон с подстановками мог бы переставить теги и числа;
 // нет точной — переводим кусочки текста по одному, как обычно
 const k=norm(f.s),x=dict.exact.has(k)?dict.exact.get(k):null;if(x===null)return false;
 const before=el.innerHTML;el.innerHTML=x;inlines.set(el,{ru:before,out:el.innerHTML});
 return true;
}
function walk(node){
 if(node.nodeType===3){doText(node);return}
 if(node.nodeType!==1&&node.nodeType!==9&&node.nodeType!==11)return;
 // поле ввода: текст внутри — то, что пишет человек, а подсказка-образец (placeholder) — интерфейс
 if(node.nodeName==='TEXTAREA'){if(!skipped(node.parentNode))doAttrs(node);return}
 if(node.nodeType===1){if(skipped(node))return;doAttrs(node);if(doInline(node))return}
 for(let c=node.firstChild;c;c=c.nextSibling)walk(c);
}
function flush(){
 scheduled=false;
 const list=[...pending];pending.clear();
 for(const n of list)if(n.isConnected)walk(n);
}
function queue(n){pending.add(n);if(!scheduled){scheduled=true;root.queueMicrotask(flush)}}
function watch(){
 if(observer||!root.MutationObserver||!root.document)return;
 observer=new MutationObserver(list=>{
  if(lang==='ru')return;
  for(const m of list){
   if(m.type==='childList')m.addedNodes.forEach(queue);
   else if(m.type==='characterData')queue(m.target);
   else if(m.type==='attributes')queue(m.target);
  }
 });
 observer.observe(root.document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:ATTRS.concat('value')});
}
function restore(){
 for(const [n,r] of texts)if(n.isConnected&&n.data===r.out)n.data=r.ru;
 for(const [el,map] of attrs)if(el.isConnected)for(const a in map)if(el.getAttribute(a)===map[a].out)el.setAttribute(a,map[a].ru);
 for(const [el,r] of inlines)if(el.isConnected&&el.innerHTML===r.out)el.innerHTML=r.ru;
 texts.clear();attrs.clear();inlines.clear();
}
async function apply(l){
 want=l;
 const d=await load(l);
 if(want!==l)return;               // пока грузился словарь, выбрали другой язык
 restore();memo=new Map();missing=new Set();dict=d;lang=l;
 if(root.document){
  root.document.documentElement.lang=l;
  if(l!=='ru'){watch();walk(root.document.documentElement)}
 }
 try{root.dispatchEvent(new CustomEvent('happy-language',{detail:{lang:l}}))}catch(e){}
}
/* выбор из профиля аккаунта: '' — как на телефоне */
function set(chosen){
 chosen=LANGS.includes(chosen)?chosen:'';
 remember(chosen);
 const l=effective(chosen);
 if(l===want)return Promise.resolve();
 return apply(l).catch(()=>{});
}

/* доп. данные словаря для кода приложения: HappyI18n.data('usda') — подписи мер USDA (Meal) */
function data(name){return dict&&lang!=='ru'?dict[name]||null:null}
root.HappyI18n={LANGS,NAMES,set,t,text,effective,phone,data,
 get lang(){return lang},
 missing:()=>[...missing].sort()};
/* до входа и до загрузки профиля — то, что выбрано на этом устройстве в прошлый раз (или язык телефона) */
if(root.document){
 const start=()=>{const l=effective(cached());if(l!=='ru')apply(l).catch(()=>{})};
 if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',start,{once:true});else start();
}
})(typeof globalThis!=='undefined'?globalThis:this);
