/* Meal (22.12.2026) · формы витаминов и эквиваленты (Астамур 22.12.2026: «Да, как на снимках»; «объяснить человеку коротко про эквиваленты,
 * а не просто выдавать их за один витамин»).
 *
 * MealProducts.value — число таблицы как есть: его показывает карточка продукта. Здесь — число в счёте нормы: его складывают журнал,
 * выгрузка и бот. Форма идёт в витамин, только если пересчёт даёт источник нормы (EFSA, см. data/NUTRIENT-NORMS.md):
 *   A   — ретиноловый эквивалент: ретинол + бета-каротин / 6 + другие каротиноиды с активностью витамина A / 12. BLS, USDA, MEXT, KFCT и Ciqual
 *         пишут активность ретинола (те же части / 12 и / 24), поэтому A = 2 × число таблицы − ретинол. CoFID уже считает как EFSA;
 *   B3  — ниациновый эквивалент: ниацин + триптофан / 60. Триптофана в таблице нет — известная часть, один ниацин;
 *   K   — K1 (норма дана для него); одной суммой с K2 — только где таблица их не делит. K2 рядом, не прибавляется;
 *   E   — альфа-токоферол, B9 — фолатные эквиваленты (фолиевая кислота × 1,7): готовые числа таблиц, выбирает MealProducts.fieldFor.
 *
 *   MealForms.day(food,key,readBls)  — показатель на 100 г в счёте нормы, null — нет данных;
 *   MealForms.row(values,key)        — то же для приёма добавки (values — вещества порции);
 *   MealForms.card(food,key,readBls) — {v, how} для карточки продукта и вопроса о продукте: число таблицы, а если его нет — расчёт и из чего он;
 *   MealForms.gives(id)              — сколько витамина даёт единица формы: {to, k, u} или null;
 *   MealForms.why(id)                — короткое пояснение, что во что превращается.
 */
(function(root){
'use strict';
var CARO=1000/6, CARX=1000/12;   // мкг витамина A из 1 мг бета-каротина и других каротиноидов (EFSA)
function P(){return root.MealProducts}
function fin(x){return typeof x==='number'&&Number.isFinite(x)?x:null}
function sum(g,parts){var s=null;Object.keys(parts).forEach(function(k){var v=g(k);if(v!=null)s=(s||0)+v*parts[k]});return s}

/* Одно и то же вещество под другим названием таблицы */
var SAME={
 bcar:function(g){var v=g('bcar');if(v!=null)return v;v=g('bceq');return v!=null?v:sum(g,{bcar_trans:.001,bcar_cis:.001})},   // CoFID часто даёт только каротины в пересчёте на бета-каротин
 bcry:function(g){var v=g('bcry'),c=v==null?g('cofid_crypt'):null;return v!=null?v:c==null?null:c/1000},
 na:function(g){var v=g('na'),s=v==null?g('salt'):null;return v!=null?v:s==null?null:s*400},
 salt:function(g){var v=g('na');return v!=null?v*2.5/1000:g('salt')},
 /* 18:3 без разделения (USDA, CoFID): где известны оба числа, ALA — 94 % его и больше у трёх продуктов из четырёх */
 ala3:function(g){var v=g('ala3');return v!=null?v:g('fa18_3')}
};
/* Итог, которого в таблице нет, — сумма его частей: «Омега-3, всего» не может быть меньше ЭПК + ДГК */
var TOTAL={n6:{la:1},phst:{camp:1,stig:1,bsit:1},isof:{daidzein:1,genistein:1},lut:{lutein:.001,zeaxanthin:.001}};

function others(g){return sum(g,{carx:1,acar:1})}
function vitaminA(g,m){
 var a=g('vA'),r=g('ret'),b=SAME.bcar(g),o=others(g),y=SAME.bcry(g);if(y!=null)o=(o||0)+y;
 if(a==null){var s=(r||0)+(b||0)*CARO+(b!=null&&g('bcar')==null?0:o||0)*CARX;return s>0?s:null}   // готового числа нет, но есть каротин или ретинол
 if(!m.rae)return a;
 var parts=(b||0)*CARO/2+(o||0)*CARX/2,rest=r==null?null:Math.max(0,a-r);   // каротиновая часть числа таблицы: по составу и по разности
 return a+(rest==null||b!=null&&rest>2*parts+50?parts:rest);         // числа таблицы не сходятся (паштет USDA) — удваиваем только то, что пришло из каротина
}
function retinol(g,m){
 var r=g('ret');if(r!=null||!m.rae)return r;
 var a=g('vA'),b=SAME.bcar(g);if(a==null)return null;
 if(b==null)return m.animal?a:null;
 r=a-b*CARO/2-(others(g)||0)*CARX/2;return r<Math.max(2,a*.01)?0:r;   // меньше — округление таблицы, а не ретинол
}
function calc(key,g,m){
 if(key==='vA')return vitaminA(g,m);
 if(key==='ret')return retinol(g,m);
 if(key==='b3ne'){var n=g('b3ne');if(n!=null)return n;n=g('b3');if(n==null)return null;return n+(g('trp')||0)*1000/60}
 if(key==='b3'){var v=g('b3'),e=v==null?g('b3ne'):null,t=e==null?null:g('trp');return v!=null?v:t==null?null:Math.max(0,e-t*1000/60)}
 if(key==='n3'){var w=g('n3');return w!=null?w:sum(function(k){return k==='ala3'?SAME.ala3(g):g(k)},{ala3:1,epa:.001,dpa:.001,dha:.001})}
 if(SAME[key])return SAME[key](g);
 var x=g(key);return x==null&&TOTAL[key]?sum(g,TOTAL[key]):x;
}
/* Чем таблица меряет витамин A: rae — активность ретинола (надо перевести), иначе уже счёт EFSA — CoFID (RETEQU), справочник заготовок (РЭ) и
   число человека с этикетки. animal — мясо, рыба, жиры, яйца и колбасы BLS: каротина в них нет, весь витамин A — ретинол */
function measure(food){
 if(food.composition){var f=P().fieldFor(food,'vA');
  return {rae:!!f&&f.status==='value'&&f.sourceIdentifier!=='RETEQU'&&food.catalogSource!=='HM-PRESERVE'&&!/Сладкие заготовки/.test(f.source||'')&&f.origin!=='user'&&f.origin!=='laboratory'}}
 if(food.b&&!food.counterValues)return {rae:true,animal:/^[TUVEQ]/.test(food.b)};
 return {};
}
var MEASURED={vA:1,ret:1};
function day(food,key,readBls){
 if(!food)return null;
 return fin(calc(key,function(k){return P().value(food,k,readBls)},MEASURED[key]?measure(food):{}));
}
function row(values,key){return values?fin(calc(key,function(k){return fin(values[k])},{})):null}

var HOW={b3ne:'ниацин и триптофан вместе',b3:'без ниацина из триптофана',ret:'витамин A без каротина',salt:'натрий × 2,5',na:'соль ÷ 2,5',n3:'сумма ALA, EPA, DPA и DHA',ala3:'18:3 без разделения',vA:'из каротина',phst:'сумма известных',isof:'сумма известных',lut:'лютеин и зеаксантин вместе'};
function card(food,key,readBls){
 var t=food?P().value(food,key,readBls):null;if(t!=null||!HOW[key])return {v:t,how:''};
 var f=P().fieldFor(food,key);if(f&&f.status==='not_detected'||key==='b3ne'&&P().value(food,'trp',readBls)==null)return {v:null,how:''};   // эквивалент без триптофана в таблице — «нет данных»
 var v=day(food,key,readBls);return {v:v,how:v==null?'':HOW[key]};
}

var GIVES={ret:['vA',1,'мкг'],bcar:['vA',CARO,'мкг'],acar:['vA',CARX,'мкг'],bcry:['vA',CARX,'мкг'],carx:['vA',CARX,'мкг'],trp:['b3ne',1000/60,'мг'],fola:['b9',1.7,'мкг']};
function gives(id){var x=GIVES[id];return x?{to:x[0],k:x[1],u:x[2]}:null}

/* Пояснения: по одному-два коротких предложения, без совета. Пересчёт назван вместе с тем, кто его даёт */
var WHY={
 vA:'Готовый витамин A — это ретинол. Бета-каротин — другое вещество: организм сам делает из него витамин A, в среднем 1 мкг из 6 (счёт EFSA).',
 vD:'D3 и D2 — две формы витамина D, в норму идут обе. Часть таблиц пишет их одним числом.',
 vE:'Норма дана для альфа-токоферола. Другие токоферолы похожи, но витамин E не заменяют.',
 vK:'Норма дана для K1. K2 — другая форма, своей нормы у неё нет. Часть таблиц пишет K1 и K2 одним числом.',
 b3ne:'Ниацин — это сам B3. Триптофан — аминокислота из белка: организм делает из неё ниацин, 1 мг из 60 (счёт EFSA).',
 b9:'Фолиевая кислота — добавленная форма. Она усваивается лучше фолата из еды, поэтому 1 мкг идёт за 1,7 (счёт EFSA).',
 epadha:'ALA из масел и орехов сюда не входит: организм делает из неё очень мало EPA и DHA.',
 ala3:'Это омега-3 из масел и орехов. EPA и DHA из рыбы она не заменяет: организм делает их из неё очень мало.',
 met:'Норма дана на пару: цистеин организм делает из метионина.',
 phe:'Норма дана на пару: тирозин организм делает из фенилаланина.'
};
function why(id){return WHY[id]||''}
root.MealForms={day:day,row:row,card:card,gives:gives,why:why};
})(typeof window!=='undefined'?window:globalThis);
