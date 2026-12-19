/* Search preferences only. Source foods and historical compositions stay intact. */
(function(root){
'use strict';
var catalog=[
  {id:'BLS',name:'BLS · Германия'},
  {id:'USDA',name:'USDA · США'},
  {id:'MEXT',name:'MEXT · Япония'},
  {id:'KFCT',name:'KFCT · Южная Корея'},   // Meal 33.4: 3 366 корейских продуктов; включён у всех (Астамур 17.11.2026). off:true — выключен, пока не включили
  {id:'CIQUAL',name:'Ciqual · Франция'},
  {id:'COFID',name:'CoFID · Великобритания'},
  {id:'HM',name:'Happy Meal · рецепты'},
  {id:'DESSERT',name:'Десерты · коллекция'},
  {id:'PRESERVE',name:'Сладкие заготовки'},   // Meal 33.3: варенья, джемы, компоты, фрукты в сиропе, цукаты
  {id:'GAME',name:'Дичь'},   // 11.12.2026: платный каталог «Дичь» — без покупки не ищется и в настройках его нет
  {id:'OWN',name:'Мои продукты'},
  {id:'SUPP',name:'БАДы'}   // Meal 29: шаблоны каталога БАДов и свои варианты в поиске (прототип H068)
];
function preferences(db){
  var saved=db&&db.foodSources||{},out={};
  catalog.forEach(function(s){out[s.id]=s.off?saved[s.id]===true:saved[s.id]!==false});   // Meal 33.4: off — выключен, пока не включили
  if(!catalog.some(function(s){return out[s.id]}))out.BLS=true;
  return out;
}
/* Meal 30 (Астамур 12.11 10:14): платный набор без покупки — как отключённый: не ищется, в настройках каталогов
   его нет; купил — подключён. Платным пока считается только «БАДы»; остальные — дописать сюда, когда решено. */
var PAID=['SUPP','GAME'];   // «Дичь» — платный каталог (решение Астамура 10.12.2026)
function paid(id){return PAID.indexOf(id)>=0}
function purchased(id){if(!paid(id))return true;var C=root.HappyCollections;return !C||typeof C.isPurchased!=='function'||C.isPurchased(id)===true}
function enabled(db,id){return preferences(db)[id]!==false&&purchased(id)}
function sourceOf(f){
  if(!f)return null;
  if(f.supplement||String(f.id||'').indexOf('supp:')===0)return 'SUPP';   // Meal 30: продукт-добавка счётчика — из набора «БАДы»
  if(f.src==='Мои')return 'OWN';
  if(f.catalogSource==='HM-PRESERVE')return 'PRESERVE';   // Meal 33.3: свои карточки каталога; записи BLS и USDA из него остаются в своих базах
  if(f.catalogSource==='HM-GAME')return 'GAME';   // свои карточки каталога «Дичь»; записи BLS, USDA и MEXT из него остаются в своих базах
  if(f.catalogSource==='HM-DESSERT')return 'DESSERT';   // Update 25: собственные карточки библиотеки десертов; записи BLS/USDA/кухонь из коллекции остаются в своих базах
  if(f.catalogSource==='MEXT'||String(f.id).indexOf('mext:')===0)return 'MEXT';
  if(f.catalogSource==='CIQUAL'||String(f.id).startsWith('ciqual:'))return 'CIQUAL';
  if(f.catalogSource==='COFID'||String(f.id).indexOf('cofid:')===0)return 'COFID';
  if(f.catalogSource==='KFCT'||String(f.id).indexOf('kfct:')===0)return 'KFCT';   // Meal 33.4
  if(f.catalogSource==='HM-JP'||f.kav||/^Z/.test(f.b||'')||/^bls:Z/.test(f.id||''))return 'HM';
  if(f.catalogSource==='USDA'||f.src==='USDA')return 'USDA';
  if(f.src==='BLS'||f.b||/^bls:/.test(f.id||''))return 'BLS';
  return 'HM';
}
function available(db,f){return !!f&&enabled(db,sourceOf(f))}
function codeEnabled(db,code){return enabled(db,/^Z/.test(String(code))?'HM':'BLS')}
function setEnabled(db,id,on){
  if(!db||!catalog.some(function(s){return s.id===id}))return false;
  // Meal 29: отметки каталогов, которых этот выпуск не знает (из более новых), сохраняются как были
  var saved=db.foodSources&&typeof db.foodSources==='object'?db.foodSources:{},next=preferences(db);
  Object.keys(saved).forEach(function(k){if(!(k in next)&&typeof saved[k]==='boolean')next[k]=saved[k]});next[id]=!!on;
  if(!catalog.some(function(s){return next[s.id]}))return false;
  db.foodSources=next;return true;
}
/* Поиск: слово запроса — с начала слова (16.12.2026, сверка аудита AFCD): «нут» не находит «внутренняя» и «минута».
   Слово от 5 букв можно найти и внутри составного («молочный» → «кисломолочный»). «Сыр» не находит «сырой», «сырокопчёный». */
var CHEESE=/^сыр(а|у|ом|е|ы|ов|ам|ами|ах)?$/, RAWISH=/^сыр(ой|ая|ое|ые|ых|ым|ую|ого|ому|ыми|ье|ья|о(?!к))/;
function wordHit(t,w){
 if(!t||!w)return false;
 if(CHEESE.test(t)&&RAWISH.test(w))return false;
 return w.indexOf(t)===0||(t.length>=5&&w.indexOf(t)>0);
}
var LETTER=/[\p{L}\p{N}%]/u;
function textHit(t,text){   // быстро: сначала обычный поиск подстроки, слова режем только вокруг найденного
 text=String(text||'');var i=text.indexOf(t);if(i<0||!t)return false;
 var cheese=CHEESE.test(t);if(t.length>=5&&!cheese)return true;
 for(;i>=0;i=text.indexOf(t,i+1)){
  if(i>0&&LETTER.test(text[i-1]))continue;
  if(!cheese)return true;
  var end=i;while(end<text.length&&LETTER.test(text[end]))end++;
  if(!RAWISH.test(text.slice(i,end)))return true;
 }
 return false;
}
/* Условия в названии (16.12.2026): «кроме рыбного» — не для «рыбный бульон»; «без соли» в конец для «с солью» и наоборот;
   «из свежей, варёная» — в конец для «сырая …»: «из» называет сырьё, а не то, что съедено. */
function nrm(x){return String(x||'').normalize('NFKC').toLowerCase().replace(/ё/g,'е')}
function stem(a,b){var n=0,m=Math.min(a.length,b.length);while(n<m&&a[n]===b[n])n++;return n>=Math.max(3,m-2)}
var FRESH=/^(свеж|сыр|сух|суш)/, COOKED=/^(вар|отвар|запеч|жар|туш|припущ|приготовл|выпеч|boiled|baked|cooked|fried|roasted|steamed|stewed|grilled)/, FILLER=/^(добавлени|добавленн|added)/;
function after(name,marker){
 var out=[];name.split(/[,;()]/).forEach(function(part){var ws=part.split(/[^\p{L}\p{N}]+/u).filter(Boolean),i=ws.indexOf(marker);if(i<0)return;ws.slice(i+1).forEach(function(w){if(!FILLER.test(w))out.push(w)})});return out;
}
function nextWord(words,i){for(var j=i+1;j<words.length;j++)if(!FILLER.test(words[j]))return words[j];return ''}
function conflict(f,q){
 var words=nrm(q).split(/[^\p{L}\p{N}]+/u).filter(Boolean);if(!words.length)return 0;
 var names=Object.values(f.names||{ru:f.n}).map(nrm),rel=function(list,w){return list.some(function(x){return stem(x,w)})};
 var except=[].concat.apply([],names.map(function(n){return after(n,'кроме').concat(after(n,'except'))}));
 if(except.length&&words.some(function(w){return w.length>=3&&rel(except,w)}))return 2;
 for(var i=0;i<words.length;i++){
  var x=nextWord(words,i);if(!x)continue;
  if(words[i]==='без'&&names.some(function(n){var ws=n.split(/[^\p{L}\p{N}]+/u);return ws.some(function(w,k){return (w==='с'||w==='со'||w==='with')&&stem(nextWord(ws,k),x)})&&!rel(after(n,'без'),x)}))return 1;
  if((words[i]==='с'||words[i]==='со')&&names.some(function(n){return rel(after(n,'без'),x)||rel(after(n,'no'),x)}))return 1;
 }
 var origin=[].concat.apply([],names.map(function(n){return after(n,'из').slice(0,1).concat(after(n,'from').slice(0,1))}));
 var cooked=names.some(function(n){return n.split(/[^\p{L}\p{N}]+/u).some(function(w){return COOKED.test(w)})});
 if(cooked&&origin.length&&words.some(function(w){return FRESH.test(w)&&!COOKED.test(w)&&origin.some(function(o){return FRESH.test(o)})})&&!words.some(function(w){return COOKED.test(w)}))return 1;
 return 0;
}
function arrange(list,q){
 var keep=[],last=[];list.forEach(function(f){var c=conflict(f,q);if(c===2)return;(c?last:keep).push(f)});return keep.concat(last);
}
// Priority only breaks equivalent textual matches; an exact state/name wins first.
function compare(a,b,q){
 function norm(x){return String(x||'').normalize('NFKC').toLowerCase().replace(/ё/g,'е')}
 function score(f){var query=norm(q).trim(), names=Object.values(f.names||{ru:f.n}).map(norm), hay=names.join(' ')+' '+norm((f.w||[]).join(' '));
 if(names.includes(query))return 4;
 var tokens=query.split(/[^\p{L}\p{N}]+/u).filter(Boolean);if(!tokens.length||!tokens.every(t=>textHit(t,hay)))return 0;
 // A standalone ingredient outranks a compound dish mentioning that ingredient.
 var specific=0;names.forEach(function(n){if(tokens.every(t=>textHit(t,n))){var count=n.split(/[^\p{L}\p{N}]+/u).filter(Boolean).length;specific=Math.max(specific,tokens.length/Math.max(count,tokens.length))}});return 2+specific;
 }
 // Карточка Foundation без калорий, белка, жира или углеводов дневника не встаёт выше подходящей полной карточки (09.12.2026):
 // иначе бот писал «сыр чеддер» без углеводов вместо полной карточки KFCT.
 function partial(f){return f.catalogDataset==='foundation'&&(f.k==null||f.p==null||f.f==null||f.c==null)}
 var sa=score(a),sb=score(b);
 if(partial(a)&&!partial(b)&&sb>=2)sa=Math.min(sa,sb-1e-6);else if(partial(b)&&!partial(a)&&sa>=2)sb=Math.min(sb,sa-1e-6);
 var match=sb-sa;if(match)return match;
 var order={OWN:-1,BLS:0,USDA:1,MEXT:2,KFCT:2,CIQUAL:2,COFID:2,HM:3,DESSERT:3,PRESERVE:3,GAME:3};return (order[sourceOf(a)]??4)-(order[sourceOf(b)]??4);
}
function preferFoundation(sorted){
 if(!root.MealUSDA)return sorted;
 var positions=new Map(sorted.map(function(food,i){return [food.id,i]}));
 sorted.forEach(function(food,i){
  if(food.catalogDataset!=='foundation')return;
  var match=root.MealUSDA.srMatch(food.id),prior=match&&positions.get(match.sr);
  if(typeof prior==='number'&&prior<i){
   sorted[i]=sorted[prior];
   sorted[prior]=food;
  }
 });
 return sorted;
}
root.MealSources={compare:compare,wordHit:wordHit,textHit:textHit,conflict:conflict,arrange:arrange,preferFoundation:preferFoundation,catalog:catalog,preferences:preferences,enabled:enabled,sourceOf:sourceOf,available:available,codeEnabled:codeEnabled,setEnabled:setEnabled,paid:paid,purchased:purchased};
})(typeof window!=='undefined'?window:globalThis);
