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
 * 4. medical(text) — личный вопрос о здоровье, на который справки нет и не будет (23.12.2026): «почему третий день болит голова»,
 *    «холестерин 6,2 это плохо?», «сколько мелатонина мне пить», «забыл выпить таблетку». Возвращает прежние слова Meal «Этот вопрос —
 *    к врачу…» и «дозу… уточни у врача или фармацевта». Если у базы есть точный ответ («почему болят колени»), молчит.
 *    answer() её не зовёт: каждое приложение ставит её после своих правил и перед базой.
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
 if(/^(а |это )*правда что (?!то |нибудь )/.test(t))return true;   // «правда, что мышцы превращаются в жир» — вопрос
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
/* Наши темы кроме еды: сон, тренировки, самочувствие, привычки. Нет ответа — говорим «пока не знаю», а не «я помогаю только с едой» (Астамур, 23.12.2026) */
var ALSO=/ (стресс\S*|тревог\S*|тревож\S*|привыч\S*|кур(ить|ю|ишь|ит|ение|ения)|сигарет\S*|вейп\S*|никотин\S*|витамин\S*|омег\S*|магни\S*|креатин\S*|добавк\S*|бад(ы|ов)?|растяж\S*|размин\S*|гантел\S*|штанг\S*|гир(я|и|ь|ю|ей)|турник\S*|отжима\S*|присед\S*|пульс\S*|здоров\S*|уста(ю|ешь|ет|вш\S*|ть)|зева\S*|сплю|засыпа\S*|засн\S*|усн\S*|просыпа\S*|просну\S*|встава\S*|медит\S*|расслаб\S*|восстан\S*|сил) /;
function ours(text){var t=norm(text);return [SLEEP,TRAIN,MOOD,ALSO,OUTSIDE].some(function(re){return has(re,t)})}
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
function fromBase(text,app,L,chat){
 var B=root.HappyKnowledge;if(!B||L!=='ru')return null;
 /* Day: «как X влияет на Y» — «Связи» по записям человека, не база */
 if(app==='day'&&/влия|связ|завис|от чего|помога\S* .*от /i.test(String(text)))return null;
 var r=B.answer(text,{app:app||'',chat:!!chat});if(!r)return null;var out=shape(r,L);
 log({app:app||null,q:String(text||'').slice(0,500),topic:out.topic,by:'rules',a:out.title});
 return out;
}
/* карточка базы → ответ, каким его рисует бот: заголовок, строки, источники */
function shape(r,L){
 var parts=String(r.text).split('\n'),body=parts[0],m=/^(.+?[.!?])\s+(.+)$/.exec(body);
 var out={topic:'kb:'+r.id,title:m?m[1]:body,lines:(m?[m[2]]:[]).concat(parts.slice(1)),sources:r.kind==='source'?[]:(r.sources||[]).map(function(x){return {t:x.t,url:x.url}}),sourcesWord:SAY[L].sources};
 if(r.kind==='source'||r.kind==='crisis'||r.urgent){out.title=r.text;out.lines=[];}
 return out;
}
/* Для чата с Haiku. sure — ответить сразу: тревожная фраза, «откуда это?» или вопрос из базы слово в слово. Остальное решает Haiku,
   поэтому четыре темы выше тут не спрашиваем: они узнают вопрос по паре слов и часто отвечают о соседнем.
   card — карточка, которую выбрал Haiku: вид и источники те же, что у ответа правил; card('crisis') — текст помощи. */
function sure(text,app,forced){
 if(crisisOf(text))return answer(text,app,forced);
 var B=root.HappyKnowledge;return B&&B.sure&&B.sure(text)?fromBase(text,app,lang(forced),true):null;
}
function card(id,app,forced){var L=lang(forced),B=root.HappyKnowledge,r=L==='ru'&&B&&B.card?B.card(id,{app:app||''}):null;return r?shape(r,L):null}
function crisisOf(text){var B=root.HappyKnowledge;return !!(B&&B.crisis&&B.crisis(text))}
function answer(text,app,forced){
 /* «Не хочется жить», «мне очень плохо, помогите»: только текст помощи с номером экстренной службы по стране — без справки,
    без модели и без записи в журнал вопросов (решение в канале 21.12.2026). */
 if(crisisOf(text)){var c=root.HappyKnowledge.answer(text,{app:app||''});return {topic:'crisis',title:c.text,lines:[],sources:[],sourcesWord:SAY[lang(forced)].sources}}
 /* вопрос записан в базе слово в слово — отвечает его карточка: темы выше узнают вопрос по паре слов и могут ответить о соседнем
    («улучшают ли тренировки сон?» — «Недосып и тренировка»). «Сколько спать» отвечает по-прежнему сама: это и есть её вопрос */
 var k=topicOf(text),B=root.HappyKnowledge,own=!!(B&&B.sure&&B.sure(text));
 if(!k||k.k!=='sleep_hours'&&own){var kb=fromBase(!own&&sore(' '+norm(text)+' ')?'болят мышцы после тренировки, что делать?':text,app,lang(forced));if(kb||!k)return kb}
 var L=lang(forced),x=k.t[L];
 var out={topic:k.k,title:x[0],lines:x[1].slice(),sources:k.src.map(function(s){return SRC[s]}),sourcesWord:SAY[L].sources};
 log({app:app||null,q:String(text||'').slice(0,500),topic:k.k,by:'rules',a:k.t.ru[0]});
 return out;
}
/* «как недосып влияет на тренировку у меня» в Day — это «Связи» по записям человека: правила Day спрашивают об этом сами */
/* о своих записях или продолжение прежнего вопроса («а за февраль?», «а нога?») — это правилам приложения, не модели */
var RECORDS=/ (за (эту |прошлую |ту |всю )?(неделю|месяц|год|день|сутки|всё время|все время|январь|февраль|март|апрель|май|июнь|июль|август|сентябрь|октябрь|ноябрь|декабрь|\d+ (дн\S*|недел\S*|месяц\S*))|в среднем|последний раз|в последний раз|когда последний|сколько раз|как часто) /;
function personal(text){if(crisisOf(text))return false;var t=norm(text);if(has(RECORDS,t)||/^(а|и) /.test(t)&&t.split(' ').length<=4)return true;return has(/ (у меня|мой|моя|моё|мое|мои|моих|моим|в моих|по моим|по записям|в записях|в дневнике) /,t)||/^(а |и )?(как|сколько|когда|во сколько|что|где|чем|какой|какая|какие|какое) (я|мне|меня)( |$)/.test(t)}

/* ── личный вопрос о здоровье (карта ситуаций 135–137, 23.12.2026) ──
   «Почему у меня третий день болит голова», «сколько мелатонина мне пить», «расшифруй мой анализ крови», «забыл выпить таблетку,
   что делать»: причину, дозу и анализ бот не толкует и о симптомах не расспрашивает — отправляет к врачу прежними словами Meal
   (health_replies, answer_medical и answer_supplement). Точная справка базы («почему сводит ноги ночью», «потянул спину, что делать»)
   остаётся справкой. Приложение спрашивает medical() после своих правил и до базы; null — вопрос не об этом. */
var DRUG='(?:таблет|лекарств|антибиотик|антидепрессант|препарат|инсулин|гормон|снотворн|успокоительн|обезбол|жаропонижающ|парацетамол|ибупрофен|нурофен|анальгин|аспирин|но-шп|но шп|статин|метформин|корвалол|валокордин|валосердин|новопассит|ново-пассит|персен|афобазол|фенибут|феназепам|димедрол|донормил|супрастин|тавегил|цетиризин|лоратадин|кеторол|нимесулид|найз|диклофенак|цитрамон|пенталгин|спазмалгон|омепразол|омез|лоперамид|эналаприл|амлодипин|бисопролол|эутирокс|тироксин|преднизолон|амоксициллин|азитромицин|флуоксетин|сертралин|амитриптилин|атаракс|трамадол|семаглутид|оземпик)\\S*';
var SUPP='(?:мелатонин|магни|витамин|омег|цинк|железа|йод|кальци|глицин|валериан|валерьян|пустырник|ашваганд|рыбьего жира|д3|d3|в12|b12)\\S*';
var ACHE='(?:бол(?:ит|ят|ел[аои]?|ь|и)|ноет|ноют|колет|жжет|щиплет|немеют?|онемел\\S*|отека(?:ет|ют)|отек\\S*|опух\\S*|распух\\S*|(?:под)?тошнит|подташнивает|рвет|вырвало|кружится|темнеет в глазах|чешется|чешутся|чешусь|сыпь|высыпан\\S*|прыщи|температур\\S*|лихорад\\S*|кашляю|кашель|понос|диаре\\S*|запор\\S*|вздут\\S*|вздувает\\S*|дрожат|трясутся|дергается|выпадают волосы|волосы выпадают|синяки|кров(?:ь|оточ\\S*)|давит|покалывает|знобит)';
/* температура масла, духовки, спальни — не жалоба: «при какой температуре масло начинает дымить» */
var HEAT=/ (?:(?:при|до|на|под) (?:какой|такой|этой|комнатной|высокой|низкой|нужной|разной|\d+(?: градус\S*)?)|как(?:ая|ой|ую)(?: (?:нужна|должна быть|лучше|внутренняя|безопасная))?) температур\S*(?! тела)| температур\S* (?:готовности|прожарки|нагрева|сердцевины|середины|индейки|говядины|свинины|стейка|фарша|масла|воды|духовки|печи|жарки|варки|запекания|выпечки|внутри|хранения|воздуха|помещения|подачи|плавления|кипения|мяса|курицы|рыбы|(?:в|у) (?:духовке|спальне|комнате|холодильнике|морозилке|зале|помещении|печи|масла|мяса|курицы))(?= )| (?:духовк|спальн|комнат|холодильник|морозил|помещени|печь|печи)\S* (?:(?!с )\S+ ){0,2}температур\S*/g;
var LAB='(?:холестерин|ферритин|гемоглобин|глюкоза|ттг|тестостерон|лейкоциты|тромбоциты|эритроциты|билирубин|креатинин|соэ|срб|алт|аст|пролактин|кортизол|мочевина|мочевая кислота|инсулин|витамин д|витамин d|в12|b12|железо|кальций|калий|натрий|гликированный гемоглобин)';
var VERDICT='(?:это (?:\\S+ )?(?:много|мало|плохо|норма|нормально|опасно|хорошо|высок\\S*|низк\\S*|серьезно)|что (?:это )?(?:значит|означает|делать)|норм(?:а|ально)?$|плохо$|мало$|много$|опасно$|в норме)';
/* анализ, пропущенная таблетка, «что со мной»: справка базы тут не к месту даже точная */
var MED_FIRST=[
 ' (?:забыл[аи]?|пропустил[аи]?|не (?:выпил|принял|вколол)[аи]?) (?:\\S+ ){0,4}(?:'+DRUG+'|дозу|укол) (?:\\S+ ){0,4}(?:что|как|можно|нужно|надо|страшно|опасно) ',
 ' (?:расшифру|растолку|объясни|посмотри|разбер|прокомментиру|проверь|оцени|прочитай|глянь)\\S* (?:\\S+ ){0,3}(?:анализ\\S*|узи|мрт|экг|рентген\\S*|снимок|снимк\\S*|заключени\\S*|выписк\\S*|результат\\S* (?:анализ|обследован)\\S*) ',
 ' (?:что (?:значит|значат|означа\\S+|показыва\\S+|не так с)|нормальн\\S* ли|хорош\\S* ли|плох\\S* ли) (?:\\S+ ){0,3}(?:анализ\\S*|узи|мрт|экг|рентген\\S*) ',' анализ\\S* (?:\\S+ ){0,3}(?:плох\\S*|хорош\\S*|нормальн\\S*|что делать|что (?:это )?значит) ',
 ' '+LAB+' (?:\\S+ ){0,3}\\d+(?: \\d+)?(?! (?:\\d+ )?(?:г|гр|грамм\\S*|мг|мкг|ккал|мл|таблет\\S*|капсул\\S*|ме) ) (?:\\S+ ){0,3}'+VERDICT,
 ' (?:сахар|глюкоза)(?: (?:в крови|натощак|утром|у меня|сейчас|был|показал\\S*))* \\d{1,2} \\d (?:\\S+ ){0,3}'+VERDICT,' сахар в крови (?:\\S+ ){0,3}\\d+ (?:\\S+ ){0,3}'+VERDICT,
 ' давлени\\S* (?:\\S+ ){0,3}\\d{2,3}(?: на)? \\d{2,3} (?:\\S+ ){0,3}'+VERDICT,
 ' что (?:это )?со мной(?! делать)(?: |$)',' (?:что это (?:может быть|за (?:болезнь|сыпь|боль|шишка|пятн\\S*))|как(?:ая|ой) у меня (?:болезнь|диагноз)|чем я бол(?:ен|ьна|ею)|поставь (?:мне )?диагноз|у меня (?:\\S+ )?(?:диабет|рак|гастрит|язва|анемия|аппендицит|онкология|опухоль|рассеянный склероз)(?= (?:или|что)))'
].map(function(x){return new RegExp(x)});
/* чем лечить, что принять, можно ли бросить лекарство: у базы бывает точный ответ («можно ли сочетать добавки с лекарствами») */
var MED_WHAT=[
 ' (?:можно|нужно|надо|стоит|пора) (?:ли )?(?:мне )?(?:\\S+ )?(?:бросить|бросать|отменить|отменять|снизить|уменьшить|увеличить|повысить|перестать|прекратить|сменить|заменить|пропустить|пить|принимать|начать|совмещать|сочетать) (?:\\S+ ){0,3}'+DRUG,
 ' (?:что|как(?:ую|ие|ой|ое)|чем) (?:\\S+ ){0,3}'+DRUG+' (?:\\S+ ){0,3}(?:пить|выпить|принимать|принять|лучше|помога\\S+|помогут|от|при|взять|купить) ',' как(?:ую|ие|ой) (?:\\S+ ){0,2}(?:мазь|капли|сироп от|спрей) ',
 ' что (?:мне |лучше |можно )*(?:принять|выпить|попить|помазать|закапать) (?:\\S+ )?от (?:\\S+ )?(?:бол[иь]|температур\\S*|кашля|простуды|живота|давления|аллергии|насморка|тошноты|поноса|запора|горла|гриппа|мигрени)',
 ' чем (?:мне |лучше |можно )*(?:лечить\\S*|вылечить\\S*|полечить\\S*|снять боль|сбить температуру|обезболить) ',' как (?:мне |лучше |быстро |быстрее |можно )*(?:лечить|вылечить|сбить температуру|снять боль) '
].map(function(x){return new RegExp(x)});
var MED_WHY=new RegExp(' (?:почему|отчего|от чего|из-за чего|из за чего|с чего|что значит|к чему) (?:\\S+ ){0,7}'+ACHE+' ');
var MED_DO=new RegExp(' '+ACHE+' (?:\\S+ ){0,6}(?:что (?:мне |теперь |с этим )?делать|как быть|что это|чем помочь|это (?:опасно|серьезно|нормально|страшно))(?: |$)| что делать (?:если |когда |при )(?:\\S+ ){0,5}'+ACHE+' | (?:помоги|помогите) (?:\\S+ ){0,3}'+ACHE+' ');
var MED_DOSE=new RegExp(' (?:сколько|какую доз\\S*|какая доз\\S*|как(?:ое|ие) количеств\\S*|по сколько) (?:\\S+ ){0,3}(?:(?:'+DRUG+') (?:\\S+ ){0,3}(?:можно|нужно|надо|в день)|(?:'+DRUG+'|'+SUPP+'|капель \\S+) (?:\\S+ ){0,3}(?:пить|выпить|принимать|принять|колоть|за раз|на ночь)) | (?:сколько|какую доз\\S*) (?:мне |можно |нужно |надо |лучше |стоит )+(?:пить|выпить|принимать|принять|колоть) (?:\\S+ ){0,2}(?:'+DRUG+'|'+SUPP+') | как(?:ая|ую|ой|ие) (?:\\S+ ){0,4}доз\\S* (?:\\S+ ){0,2}(?:'+DRUG+'|'+SUPP+') |^ доз(?:а|ировка) (?:'+DRUG+'|'+SUPP+') (?:\\S{1,3} )?(?:(?:на|в|за|для|при) \\S+ ){0,2}$');
/* о своих записях («сколько магния я выпил», «сколько раз я пропустил таблетки») и о составе («сколько магния в орехах») */
var MED_NOT=/ (?:сколько раз|я (?:уже |сегодня |вчера )?(?:выпил|принял|пил|съел|принимал)\S*|за (?:неделю|месяц|вчера|сегодня)|в (?!день|сутки|неделю|норме|крови|глазах|боку|груди|животе|голове|спине|горле|ухе|пояснице|правом|левом)\S+) *$/;
/* «почему болят ноги после тренировки» — обычная мышечная боль: на неё у базы есть справка, как отличить её от травмы */
var SORE=[/ (?:бол(?:ят|ит|ели|ело|еть)|ноют|ноет|забиты|забились|крепатура) /,/ (?:ног[иа]|рук[иа]|мышц[аы]|икр[ыа]|бедр[аоы]|ягодиц\S*|пресс|грудные|бицепс\S*|трицепс\S*|квадрицепс\S*|все тело|крепатура) /,
 / после (?:\S+ ){0,2}(?:трениров|зал|присед|бег|пробежк|нагрузк|занят|силов|станов|жим|выпад|подтягив|отжим|качалк)/,/ (?:почему|отчего|от чего|нормально|что делать|сколько|как долго|как быть) /];
var NOT_SORE=/ (?:колен|спин|поясниц|плеч|локт|запяст|стоп|пятк|сустав|голен|живот|голов|груд[ьи] |резк|остр|отек|опух|син[яе])/;
/* «почему болят мышцы на второй день» — та же боль, хотя тренировка не названа (24.12.2026) */
var SORE_DAY=[SORE[0],/ (?:мышц[аы]|крепатур[аы]) /,/ на (?:второй|2|третий|3|следующий|другой) день /,SORE[3]];
function sore(t){return !NOT_SORE.test(t)&&[SORE,SORE_DAY].some(function(l){return l.every(function(x){return x.test(t)})})}
function medical(text){
 var raw=String(text||'').trim(),t=(' '+norm(raw)+' ').replace(HEAT,' градусы '),B=root.HappyKnowledge;
 if(t.length<8||crisisOf(raw)||MED_NOT.test(t)||sore(t))return null;
 var hit=function(x){return x.test(t)},first=MED_FIRST.some(hit),dose=!first&&MED_DOSE.test(t),what=!first&&!dose&&MED_WHAT.some(hit);
 if(!first&&!dose&&!what&&!MED_WHY.test(t)&&!MED_DO.test(t))return null;
 /* точная справка базы лучше отсылки: «почему сводит ноги ночью» — ответ, а не «к врачу»; о лекарстве — только справка о лекарстве */
 var e=!first&&!dose&&B&&B.exact&&B.exact(raw)&&B.find(raw);
 if(e&&(!what||new RegExp(DRUG).test(norm(e.q))))return null;
 if(/ колен/.test(t)&&B&&(e=B.find(raw))&&e.id==='k30-50')return null;   // «болит колено, что делать» — справка о коленях при беге и приседаниях
 var W=SAY[lang()];
 return {topic:dose?'dose':'doctor',title:dose?W.dose:W.doctor,lines:[],sources:[],sourcesWord:W.sources};
}

/* ── вопрос вне знаний правил ── */
var SAY={
 ru:{doctor:'Этот вопрос — к врачу. Он подскажет с учётом твоего состояния и лечения.',dose:'Подходящую тебе дозу или совместимость добавок уточни у врача или фармацевта.',
  kept:'В дневник ничего не записал.',wait:'Ищу ответ…',none:'Этого я пока не знаю. Ничего не записал.',failed:'Ответ найти не получилось. Ничего не записал.',
  note:'Ответ подобрал ИИ: правила этого ещё не знают. В записи ничего не добавил.',sources:'Источники'},
 en:{doctor:'This is a question for a doctor, who can take your condition and treatment into account.',dose:'Ask a doctor or pharmacist about the right dose for you or whether the supplements go together.',
  kept:'Nothing logged in the diary.',wait:'Looking for an answer…',none:'I don’t know this yet. Didn’t log anything.',failed:'Couldn’t find an answer. Didn’t log anything.',
  note:'AI picked this answer: the rules don’t know it yet. Nothing was added to your entries.',sources:'Sources'},
 de:{doctor:'Das ist eine Frage für den Arzt: Er kann deinen Zustand und deine Behandlung berücksichtigen.',dose:'Welche Dosis zu dir passt oder ob sich die Präparate vertragen, klärst du am besten mit Arzt oder Apotheke.',
  kept:'Nichts ins Tagebuch eingetragen.',wait:'Ich suche eine Antwort…',none:'Das weiß ich noch nicht. Nichts eingetragen.',failed:'Keine Antwort gefunden. Nichts eingetragen.',
  note:'Diese Antwort hat eine KI herausgesucht: Die Regeln kennen sie noch nicht. Nichts wurde eingetragen.',sources:'Quellen'},
 es:{doctor:'Esta pregunta es para el médico, que puede tener en cuenta tu estado y tu tratamiento.',dose:'Consulta con el médico o el farmacéutico la dosis adecuada para ti o si los suplementos son compatibles.',
  kept:'No he registrado nada en el diario.',wait:'Buscando una respuesta…',none:'Todavía no lo sé. No he registrado nada.',failed:'No he encontrado respuesta. No he registrado nada.',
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
var api={FORMAT:FORMAT,isQuestion:isQuestion,answer:answer,sure:sure,card:card,medical:medical,topicOf:function(t){var k=topicOf(t);return k?k.k:null},personal:personal,ours:ours,gap:gap,lang:lang,SAY:SAY,TOPICS:TOPICS,SOURCES:SRC};
if(typeof module==='object'&&module.exports)module.exports=api;
root.HappyKnow=api;
})(typeof window!=='undefined'?window:globalThis);
