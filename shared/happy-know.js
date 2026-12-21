/* Знания правил и вопросы, которых правила не знают (Астамур, 21.12.2026). Общий файл Day, Meal и Sport.
 *
 * Его слова: «как недосып влияет на качество тренировки — это, в принципе, ответ известный. Поэтому это наша тема»;
 * «на такие подхваты, где у нас нету знаний, хайку отправить… мы должны собирать эти все вопросы-ответы и потом отрабатывать их».
 *
 * 1. answer(text) — ответ правил из своих знаний: сон и тренировка, сон и аппетит, сон и самочувствие, сколько спать.
 *    Тексты — по обзорам исследований (источники в ответе), без диагнозов, лекарств и «иди к врачу» (его правило 21.12.2026:
 *    специалист — только если человек сам спросил о лечении). Про боль, таблетки, бессонницу, детей и беременность знания
 *    молчат: эти фразы остаются своим правилам приложения.
 * 2. isQuestion(text) — фраза спрашивает, а не рассказывает. Бот, который не нашёл ответа в правилах, такую фразу
 *    не пишет в записи.
 * 3. gap(text, app, show) — вопрос, которого правила не знают. Записи нет. Если страница дала модель (window.HappyKnowModel —
 *    в лаборатории это scripts/lab/lab-ask.js; на сайте модель позовётся после экрана согласия на ИИ), бот сначала говорит
 *    «Ищу ответ…», потом show() кладёт ответ модели. Нет модели — бот честно говорит, что пока не знает.
 *    Каждый такой вопрос и ответ уходит в window.HappyKnowLog, если страница его дала (лаборатория пишет в базу страницы,
 *    Claude потом переносит частые вопросы в знания правил).
 * Ничего не пишет в записи и не читает их. — Claude · 21.12.2026 */
(function(root){
'use strict';
var FORMAT=1;
function norm(s){return String(s==null?'':s).toLowerCase().replace(/ё/g,'е').replace(/[«»"“”'.,!?;:()…]+/g,' ').replace(/\s[-—–]+\s/g,' ').replace(/\s+/g,' ').trim()}
function has(re,t){return re.test(' '+t+' ')}

/* ── вопрос или рассказ ── */
var LEAD=/^(как|почему|зачем|отчего|откуда|что|чем|какой|какая|какое|какие|каким|какую|сколько|когда|где|куда|правда|разве|можно|нельзя|нужно|надо|стоит|влияет|вредно|полезно|бывает|есть ли|а как|а почему|а что|а сколько|а можно|а если|и как|и что|скажи|подскажи|объясни|расскажи)( |$)/;
var NOT_ASK=/^(как обычно|как всегда|как и вчера|как вчера|как раньше|что-то|что то|когда-то|когда то|где-то|где то|сколько-то|чем-то)( |$)|^когда (не )?[а-я]+(л|ла|ли|лся|лась|лись)( |$)|^как (не )?[а-я]+(л|ла|ли|лся|лась|лись)( |$)|^где [а-я]+(л|ла|ли)( |$)/;
/* strict — по вопросительному слову в начале или «?» вместе с «ли», «влияет», «почему» (Meal: «чай с сахаром?» и
   «плохо спал, устал?» — это могут быть записи с переспросом) */
function isQuestion(text,strict){
 var raw=String(text||'').trim(),t=norm(raw);
 /* тревожная фраза — сразу к тексту помощи (answer), не к записи и не к модели */
 if(crisisOf(raw))return true;
 if(!t)return false;
 if(NOT_ASK.test(t))return false;
 if(/\?\s*$/.test(raw)&&(!strict||has(/ (ли|влияет|влияют|влияние|почему|зачем|отчего) /,t)))return true;
 var soft=/^(можно|нельзя|нужно|надо|стоит|правда|вредно|полезно|бывает)( |$)/.test(t);
 if(soft&&!has(/ (ли|разве) /,t))return false;   // «надо поспать перед тренировкой», «правда не выспался» — рассказ
 return LEAD.test(t)||has(/ (ли|разве) /,t)&&/^(можно|нужно|надо|стоит|влияет|вредно|полезно|правда|нормально|плохо|хорошо|бывает|опасно|важно)/.test(t);
}

/* ── знания правил ── */
var SRC={
 craven:{t:'Craven et al., Sports Medicine, 2022',url:'https://pmc.ncbi.nlm.nih.gov/articles/PMC9584849/'},
 khatib:{t:'Al Khatib et al., European Journal of Clinical Nutrition, 2017',url:'https://www.nature.com/articles/ejcn2016201'},
 spiegel:{t:'Spiegel et al., Annals of Internal Medicine, 2004',url:'https://pubmed.ncbi.nlm.nih.gov/15583226/'},
 pilcher:{t:'Pilcher & Huffcutt, Sleep, 1996',url:'https://pubmed.ncbi.nlm.nih.gov/8776790/'},
 watson:{t:'Watson et al., Sleep, 2015',url:'https://pmc.ncbi.nlm.nih.gov/articles/PMC4434546/'}
};
/* Тексты на языке приложения (как в shared/happy-journal.js): ru, en, de, es. Понимает бот пока только русские фразы. */
var TOPICS=[
 {k:'sleep_train',src:['craven'],t:{
  ru:['Недосып и тренировка',['После короткой ночи результат в среднем ниже, примерно на 7–8%. Сильнее всего страдают упражнения на технику и точность.',
   'Чем дольше ты на ногах перед тренировкой, тем заметнее спад: вечером после недосыпа хуже, чем утром.',
   'Если не выспался, авторы обзора советуют тренироваться утром.']],
  en:['Short sleep and workouts',['After a short night, performance drops by about 7–8% on average. Skill and accuracy drills suffer most.',
   'The longer you’ve been awake before a workout, the bigger the drop: an evening workout after poor sleep goes worse than a morning one.',
   'If you slept badly, the review’s authors suggest working out in the morning.']],
  de:['Schlafmangel und Training',['Nach einer kurzen Nacht sinkt die Leistung im Schnitt um etwa 7–8 %. Am stärksten leiden Technik- und Präzisionsübungen.',
   'Je länger du vor dem Training schon wach bist, desto deutlicher der Abfall: Abends nach wenig Schlaf geht es schlechter als morgens.',
   'Wenn du schlecht geschlafen hast, raten die Autoren der Übersichtsarbeit, morgens zu trainieren.']],
  es:['Dormir poco y entrenar',['Tras una noche corta, el rendimiento baja de media un 7–8 %. Lo que más sufre son los ejercicios de técnica y precisión.',
   'Cuanto más tiempo llevas despierto antes de entrenar, mayor es la caída: por la tarde, tras dormir poco, va peor que por la mañana.',
   'Si has dormido mal, los autores de la revisión aconsejan entrenar por la mañana.']]}},
 {k:'sleep_food',src:['khatib','spiegel'],t:{
  ru:['Недосып и аппетит',['Когда мало спишь, сильнее хочется есть, особенно сладкого и мучного: гормона голода становится больше, гормона сытости меньше.',
   'В опытах после короткой ночи люди съедали в среднем на 385 ккал больше, а тратили столько же.',
   'Так что лишний голод после плохой ночи — обычное дело, а не слабая воля.']],
  en:['Short sleep and appetite',['When you sleep little, you feel hungrier, especially for sweets and starchy food: the hunger hormone goes up and the fullness hormone goes down.',
   'In studies, people ate about 385 kcal more on average after a short night, while burning the same.',
   'So extra hunger after a bad night is normal, not a lack of willpower.']],
  de:['Schlafmangel und Appetit',['Wenn du wenig schläfst, hast du mehr Hunger, besonders auf Süßes und Stärkehaltiges wie Brot und Nudeln: Das Hungerhormon steigt, das Sättigungshormon sinkt.',
   'In Studien aßen Menschen nach einer kurzen Nacht im Schnitt 385 kcal mehr und verbrauchten gleich viel.',
   'Mehr Hunger nach einer schlechten Nacht ist also normal und kein Mangel an Willenskraft.']],
  es:['Dormir poco y apetito',['Cuando duermes poco, tienes más hambre, sobre todo de dulces y harinas: sube la hormona del hambre y baja la de la saciedad.',
   'En los estudios, tras una noche corta la gente comía de media 385 kcal más y gastaba lo mismo.',
   'Así que el hambre extra después de una mala noche es normal, no falta de voluntad.']]}},
 {k:'sleep_mood',src:['pilcher'],t:{
  ru:['Недосып и самочувствие',['Недосып сильнее всего бьёт по настроению, меньше — по вниманию и движениям.']],
  en:['Short sleep and how you feel',['Short sleep hits mood hardest, and attention and movement less.']],
  de:['Schlafmangel und Befinden',['Schlafmangel trifft die Stimmung am stärksten, Aufmerksamkeit und Bewegung weniger.']],
  es:['Dormir poco y cómo te sientes',['La falta de sueño afecta sobre todo al ánimo, y menos a la atención y al movimiento.']]}},
 {k:'sleep_hours',src:['watson'],t:{
  ru:['Сколько спать',['Взрослым советуют спать 7 часов и больше, и так регулярно.',
   'Больше 9 часов может подойти молодым, после долгого недосыпа или во время болезни.']],
  en:['How much sleep you need',['Adults are advised to sleep 7 hours or more, on a regular basis.',
   'Young adults, people catching up on lost sleep or those who are ill may do well with more than 9 hours.']],
  de:['Wie viel Schlaf du brauchst',['Erwachsenen wird empfohlen, regelmäßig 7 Stunden oder mehr zu schlafen.',
   'Junge Erwachsene, Menschen nach längerem Schlafmangel oder bei Krankheit kann auch mehr als 9 Stunden guttun.']],
  es:['Cuánto dormir',['A los adultos se les aconseja dormir 7 horas o más, de forma habitual.',
   'Los adultos jóvenes, quien recupera sueño atrasado o quien está enfermo pueden necesitar más de 9 horas.']]}}
];
var SLEEP=/ (сон|сна|сну|сном|сне|спать|спишь|поспать|поспал\S*|выспа\S*|выспл\S*|высып\S*|недосып\S*|недоспа\S*|не ?досыпа\S*|бессонн(ой|ая|ую|ые|ых) ноч\S*|ночь без сна|мало сплю|мало спал\S*|плохо сплю|плохо спал\S*|не ?спал\S*|сплю|ночной сон) /;
var TRAIN=/ (тренир\S*|трениров\S*|зал|в зал|спорт\S*|бег|бега|бегать|пробежк\S*|сил[аеуы]|силов\S*|выносливост\S*|нагрузк\S*|упражнен\S*|подход\S*|качалк\S*|соревнован\S*|результат\S*|мышц\S*|кардио|заниматься|позаниматься|качаться) /;
var FOOD=/ (аппетит\S*|голод\S*|хочется есть|хочу есть|тянет на|сладк\S*|мучн\S*|переед\S*|жор|жрать|калори\S*|ккал|худе\S*|похуд\S*|вес|веса|весе|набор веса|набираю|еда|еды|есть больше|ем больше) /;
var MOOD=/ (настроени\S*|самочувстви\S*|раздраж\S*|злюсь|злой|концентрац\S*|внимани\S*|соображ\S*|реакци\S*|энерги\S*|бодр\S*|устал\S*|усталост\S*|сонлив\S*|работоспособн\S*|памят\S*|чувствую себя|состояни\S*) /;
var HOURS=/ (сколько (нужно |надо |часов |должен |стоит )*спать|сколько часов сна|норма сна|норму сна|сколько сна|достаточно ли (спать|сна)|хватает ли сна|сколько нужно сна) /;
var OUTSIDE=/ (болит|боль|боли|болел\S*|кружит\S*|головокруж\S*|тошн\S*|обморок\S*|давлени\S*|сердц\S*|сердеч\S*|таблет\S*|лекарств\S*|снотворн\S*|мелатонин\S*|бессонниц\S*|апноэ|храп\S*|беремен\S*|ребен\S*|ребён\S*|детей|детям|ребенку|депресс\S*|умереть|суицид\S*) /;
var MINE=/ (я|мой|моя|мое|моё|мои|моего|моей|моему|моих|мне|меня|у меня) /;
function topicOf(text){
 var t=norm(text);
 if(!t||!isQuestion(text,true)||has(OUTSIDE,t))return null;   // знания — только на вопрос с вопросительным словом («плохо спал, устал?» — запись)
 /* «как я спал», «сколько часов сна у меня было» — о своих записях: это вопрос журналу и правилам приложения */
 if(has(MINE,t)&&!has(TRAIN,t)&&!has(FOOD,t)&&!has(MOOD,t))return null;
 /* обратная связь — «как тренировка (еда, кофе) влияет на сон», «полезно ли спать после еды»: это не про недосып */
 if(has(/ (влияет|влияют|действует|действуют|сказывается|сказываются) на (сон|сна|засыпание|качество сна) | спать (после|перед) | на (сон|засыпание|качество сна) $/,t)||/^что (влияет|мешает|помогает) /.test(t))return null;
 if(has(HOURS,t))return TOPICS[3];
 if(!has(SLEEP,t))return null;
 if(has(TRAIN,t))return TOPICS[0];
 if(has(FOOD,t))return TOPICS[1];
 if(has(MOOD,t))return TOPICS[2];
 if(/^(как|что) (влияет|делает|будет) /.test(t)||has(/ (влияет|влияние|последстви\S*|чем (вреден|опасен|плох)) /,t))return TOPICS[2];
 return null;
}
/* язык ответа: forced — когда приложение отвечает на языке фразы (Day: русская фраза — русский ответ), иначе язык экрана */
function lang(forced){var I=root.HappyI18n,l=forced||I&&I.lang;return /^(ru|en|de|es)$/.test(l||'')?l:'ru'}
/* Общая база знаний ботов (shared/happy-knowledge.js, 21.12.2026): 120 ответов о сне, еде, тренировках, воде, весе и
   самочувствии. Свои темы этого файла (на четырёх языках) — первыми; не нашлось, а язык русский — ответ из базы:
   первое предложение — заголовок, дальше текст и строка «что и где отметить», источники — справочники и научные. */
function fromBase(text,app,L){
 var B=root.HappyKnowledge;if(!B||L!=='ru')return null;
 /* Day: «как X влияет на Y» — «Связи» по записям человека, не база */
 if(app==='day'&&/влия|связ|завис|от чего|помога\S* .*от /i.test(String(text)))return null;
 var r=B.answer(text,{app:app||''});if(!r)return null;
 var parts=String(r.text).split('\n'),body=parts[0],m=/^(.+?[.!?])\s+(.+)$/.exec(body);
 var out={topic:'kb:'+r.id,title:m?m[1]:body,lines:(m?[m[2]]:[]).concat(parts.slice(1)),sources:r.kind==='source'?[]:(r.sources||[]).map(function(x){return {t:x.t,url:x.url}}),sourcesWord:SAY[L].sources};
 if(r.kind==='source'||r.urgent){out.title=r.text;out.lines=[];}
 log({app:app||null,q:String(text||'').slice(0,500),topic:out.topic,by:'rules',a:out.title});
 return out;
}
function crisisOf(text){var B=root.HappyKnowledge;return !!(B&&B.crisis&&B.crisis(text))}
function answer(text,app,forced){
 /* «Не хочется жить», «мне очень плохо, помогите»: только текст помощи с номером экстренной службы по стране — без справки,
    без модели и без записи в журнал вопросов (решение в канале 21.12.2026). */
 if(crisisOf(text)){var c=root.HappyKnowledge.answer(text,{app:app||''});return {topic:'crisis',title:c.text,lines:[],sources:[],sourcesWord:SAY[lang(forced)].sources}}
 var k=topicOf(text);if(!k)return fromBase(text,app,lang(forced));var L=lang(forced),x=k.t[L];
 var out={topic:k.k,title:x[0],lines:x[1].slice(),sources:k.src.map(function(s){return SRC[s]}),sourcesWord:SAY[L].sources};
 log({app:app||null,q:String(text||'').slice(0,500),topic:k.k,by:'rules',a:k.t.ru[0]});
 return out;
}
/* «как недосып влияет на тренировку у меня» в Day — это «Связи» по записям человека: правила Day спрашивают об этом сами */
/* о своих записях или продолжение прежнего вопроса («а за февраль?», «а нога?») — это правилам приложения, не модели */
var RECORDS=/ (за (эту |прошлую |ту |всю )?(неделю|месяц|год|день|сутки|всё время|все время|январь|февраль|март|апрель|май|июнь|июль|август|сентябрь|октябрь|ноябрь|декабрь|\d+ (дн\S*|недел\S*|месяц\S*))|в среднем|последний раз|в последний раз|когда последний|сколько раз|как часто) /;
function personal(text){if(crisisOf(text))return false;var t=norm(text);if(has(RECORDS,t)||/^(а|и) /.test(t)&&t.split(' ').length<=4)return true;return has(/ (у меня|мой|моя|моё|мое|мои|моих|моим|в моих|по моим|по записям|в записях|в дневнике) /,t)||/^(а |и )?(как|сколько|когда|во сколько|что|где|чем|какой|какая|какие|какое) (я|мне|меня)( |$)/.test(t)}

/* ── вопрос вне знаний правил ── */
var SAY={
 ru:{kept:'В дневник ничего не записал.',wait:'Ищу ответ…',none:'Этого я пока не знаю. Ничего не записал.',failed:'Ответ найти не получилось. Ничего не записал.',
  note:'Ответ подобрал ИИ: правила этого ещё не знают. В записи ничего не добавил.',sources:'Источники'},
 en:{kept:'Nothing logged in the diary.',wait:'Looking for an answer…',none:'I don’t know this yet. Didn’t log anything.',failed:'Couldn’t find an answer. Didn’t log anything.',
  note:'AI picked this answer: the rules don’t know it yet. Nothing was added to your entries.',sources:'Sources'},
 de:{kept:'Nichts ins Tagebuch eingetragen.',wait:'Ich suche eine Antwort…',none:'Das weiß ich noch nicht. Nichts eingetragen.',failed:'Keine Antwort gefunden. Nichts eingetragen.',
  note:'Diese Antwort hat eine KI herausgesucht: Die Regeln kennen sie noch nicht. Nichts wurde eingetragen.',sources:'Quellen'},
 es:{kept:'No he registrado nada en el diario.',wait:'Buscando una respuesta…',none:'Todavía no lo sé. No he registrado nada.',failed:'No he encontrado respuesta. No he registrado nada.',
  note:'Esta respuesta la eligió una IA: las reglas aún no la conocen. No se añadió nada a tus registros.',sources:'Fuentes'}
};
function log(e){
 var f=root.HappyKnowLog;if(typeof f!=='function')return;
 try{f(Object.assign({at:new Date().toISOString(),format:FORMAT},e))}catch(x){}
}
/* show(reply) кладёт ответ модели на место «Ищу ответ…»: reply = {lines,sources,note}. Возвращает ответ, который бот
   показывает сразу: {lines,wait}. Ответ модели — только текст: приложение вставляет его как текст, не как разметку. */
function gap(text,app,show,forced){
 var q=String(text||'').trim().slice(0,500),model=root.HappyKnowModel;
 var L=lang(forced),W=SAY[L];
 if(typeof model!=='function'){log({app:app,q:q,by:'none'});return {lines:[W.none],wait:false}}
  Promise.resolve().then(function(){return model(q,app,L)}).then(function(r){
  r=r||{};var a=String(r.text||'').trim();
  if(!a){log({app:app,q:q,by:'model',a:'',err:'empty',model:r.model||''});show&&show({lines:[W.failed],sources:[],note:''});return}
  var src=(r.sources||[]).filter(function(x){return x&&/^https:\/\//.test(String(x.url||''))}).slice(0,3).map(function(x){return {t:String(x.title||x.url).slice(0,160),url:String(x.url)}});
  log({app:app,q:q,by:'model',a:a.slice(0,2000),model:r.model||'',sources:src});
  show&&show({lines:a.split(/\n+/).map(function(s){return s.trim()}).filter(Boolean).slice(0,6),sources:src,sourcesWord:W.sources,note:W.note});
 },function(e){
  log({app:app,q:q,by:'model',a:'',err:String(e&&(e.code||e.message)||e).slice(0,200)});
  show&&show({lines:[W.failed],sources:[],note:''});
 });
 return {lines:[W.wait],wait:true};
}
var api={FORMAT:FORMAT,isQuestion:isQuestion,answer:answer,topicOf:function(t){var k=topicOf(t);return k?k.k:null},personal:personal,gap:gap,lang:lang,SAY:SAY,TOPICS:TOPICS,SOURCES:SRC};
if(typeof module==='object'&&module.exports)module.exports=api;
root.HappyKnow=api;
})(typeof window!=='undefined'?window:globalThis);
