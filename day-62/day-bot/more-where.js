/* Day-бот · «где это в приложении» (Астамур, 23.12.2026: «когда человеку нужно объяснить, где что лежит, приложение могло бы
   перейти на ту страницу, а чат продолжал работать»). Бот отвечает словами и предлагает показать: дорогу ведёт guide.js.
   match — чистая функция: вопрос о месте узнаётся, только если в нём нет ни одного постороннего слова. Поэтому «где тег
   тренировка» и «где посмотреть связь кофе и сна» остаются тем, кто на них уже отвечает.
   level:'app' — раньше общей справки: иначе «как сменить тему» становилось вопросом о сменной работе. — Claude · 23.12.2026 */
(function () {
  'use strict';
  const words = s => String(s == null ? '' : s).toLowerCase().replace(/ё/g, 'е').replace(/[«»"„“”!?.,:;()—–]/g, ' ').split(/\s+/).filter(Boolean);
  const set = s => new Set(s.split(/\s+/));

  /* Слова, которые ничего не меняют */
  const GLUE = set('а и ну же ли бы или то так вот типа тут здесь там я мы ты мне меня у мой моя мое мои моих мою мной свой своя свое свои свою в во на из с со к ко для до по про о об от ' +
    'это эта этот эту эти можно нужно надо вообще сам самому самой быстро есть находится находятся лежит лежат все всё весь пожалуйста скажи подскажи объясни ' +
    'приложение приложения приложении day дэй happy amurio экран экрана экране главный главного главном настройки настройках настроек');
  /* Что хотят сделать */
  const DO = {
    find: 'найти нашел нахожу посмотреть смотреть увидеть вижу видно открыть открывается открываются зайти войти попасть перейти искать глянуть узнать прочитать',
    set: 'настроить настраивать настраивается настраиваются поменять менять меняется меняются изменить изменять сменить поставить выбрать выставить задать указать редактировать исправить править сдвинуть двигать',
    add: 'добавить добавлять добавляется создать создавать завести заводить сделать начать запустить',
    on: 'включить подключить связать соединить привязать включается',
    off: 'отключить выключить убрать удалить удалять убирать скрыть спрятать отвязать удаляется',
    name: 'переименовать назвать называть',
    move: 'переставить передвинуть местами порядок',
    take: 'скачать выгрузить экспортировать сохранить'
  };
  const KIND = new Map(); for (const k in DO) for (const w of DO[k].split(' ')) KIND.set(w, k);

  const SEC = /^(?:раздел|период)(?:а|у|ом|е|ы|ов|ам|ами|ах)?$/, OWN = /^(?:дня|свой|один|еще|новый|нового|новые)$/;
  /* need — хоть одно такое слово обязательно; also — что ещё может стоять рядом; when — условие на сам вопрос:
     q.where — «где», «куда»; q.open — «открой», «покажи»; q.want — «хочу», «можно ли»; q.do — что хотят сделать */
  const RULES = [
    {place:'new', need:SEC, also:OWN, tail:true, when:q => !q.open && (q.do.has('add') || q.has(/^нов/) && !q.do.has('off'))},
    {place:'time', need:/^(?:время|времени|часы|час|начало|конец|границ[ыу]|длительность)$/, also:SEC, when:q => q.has(SEC) && !q.open},
    {place:'name', need:SEC, also:/^(?:названи[ея]|имя|иконк[аиу]|значок|значка|подпись|подписи|дня)$/, when:q => !q.open && (q.do.has('name') || q.has(/^(?:назван|имя|иконк|знач|подпис)/))},
    {place:'delete', need:SEC, also:/^дня$/, when:q => !q.open && q.do.has('off')},
    {place:'order', need:SEC, also:/^дня$/, when:q => !q.open && q.do.has('move')},
    {place:'sections', need:SEC, also:/^(?:дня|список)$/, when:q => q.where || q.open || q.lost || q.do.has('find') || q.do.has('set')},
    {place:'obs', need:/^наблюдени/, also:/^(?:мои|новое|список|раздел)$/, when:() => true},
    {place:'look', need:/^(?:тем[ауы]|цвет[а]?|цвета|фон|фона|оформлени[ея]|внешний)$/, also:/^(?:вид|другую|другой)$/, when:q => q.where || q.do.has('set')},
    {place:'language', need:/^язык[а]?$/, also:/^(?:английск|немецк|испанск|русск|друг)/, when:q => !q.open || q.size === 1},
    {place:'export', need:/^(?:данные|данных|записи|отметки|историю|csv|таблицу|файл)$/, when:q => q.do.has('take')},
    {place:'profile', need:/^(?:профил[ьяе]|имя|фото|фотографию|аватар[а]?|аватарку|аккаунт[а]?)$/, when:q => q.where || q.open || q.lost || q.do.has('find') || q.do.has('set')},
    {place:'apps', need:/^(?:meal|мил|милом|sport|спорт|спортом|спорте)$/, also:/^(?:связ[ькаиу]+|связку|связка|обмен)$/, when:q => q.do.has('on') || q.do.has('off') || q.has(/^(?:связ|обмен)/)},
    {place:'rules', need:/^правил[а]?$/, also:/^(?:бота|чата|бот)$/, when:q => q.has(/^(?:бот|чат)/)},
    {place:'now', need:/^(?:осознанност|самочувстви|дневник|состояни)/, also:/^(?:текущее|кнопк[ауи]|сейчас)$/, when:q => q.do.has('set') || q.do.has('off') || q.do.has('on')},
    {place:'journal', need:/^(?:журнал[ае]?|истори[яюи]|вчера|вчерашн\S+|прошл\S+|прошедш\S+|календар[ьяе]|старые|предыдущ\S+)$/, also:/^(?:д(?:ень|ни|ня|ней)|недел[яюи]|месяц[а]?|запис[иь]|записей|отмет\S+)$/,
      when:q => q.where || q.lost || q.do.has('find') || q.open && q.size === 1 && q.has(/^(?:журнал|календар)/)},
    {place:'links', need:/^(?:связ[ьией]+|статистик[аиу]|влияет|влияют|влияни[ея]|совпадени[яй])$/, also:/^(?:что|чего|моя)$/, when:q => q.where || q.lost || q.do.has('find')},
    {place:'counterNew', need:/^счетчик[аи]?$/, also:/^(?:новый|свой|еще|один)$/, when:q => !q.open && !q.want && (q.do.has('add') || q.has(/^нов/))},
    {place:'counters', need:/^счетчик[аиов]*$/, when:q => q.where || q.open || q.lost || q.do.size > 0}
  ];

  function match(text) {
    if (String(text || '').length > 90) return null;
    const all = words(text); if (!all.length || all.length > 14) return null;
    const lo = all.join(' ');
    const where = all.includes('где') || all.includes('куда'), how = all.includes('как'),
      lost = /^(?:а |ну )?(?:я )?(?:никак )?не (?:могу найти|нахожу|вижу|найду|нашел|нашла)(?: |$)/.test(lo),
      open = /^(?:открой|покажи|открыть)(?: |$)/.test(lo),
      want = /^(?:а |ну )?(?:(?:я )?(?:хочу|хотел бы|хотела бы)|мне (?:нужен|нужно|надо|нужна|бы)|можно(?: ли)?|можешь|могу(?: ли)?|помоги|научи)(?: |$)/.test(lo);
    if (!where && !how && !lost && !open && !want) return null;
    const rest = [], did = new Set();
    for (const w of all) {
      if (KIND.has(w)) did.add(KIND.get(w));
      else if (!GLUE.has(w) && !/^(?:где|куда|как|не|могу|найду|нашла|никак|открой|покажи|хочу|хотел|хотела|нужен|нужна|можешь|помоги|научи|объясни)$/.test(w)) rest.push(w);
    }
    const q = {where, how, lost, open, want, do:did, size:rest.length, has:re => rest.some(w => re.test(w))};
    for (const r of RULES) {
      if (!rest.some(w => r.need.test(w)) || !r.when(q)) continue;
      let bad = rest.filter(w => !r.need.test(w) && !(r.also && r.also.test(w)));
      // «как добавить раздел Учёба» — название после слова «раздел» вопроса не меняет
      if (bad.length && bad.length < 4 && r.tail && rest.slice(-bad.length).every((w, i) => w === bad[i]) && SEC.test(rest[rest.length - bad.length - 1] || '')) bad = [];
      if (!bad.length) return {kind:'where', place:r.place, word:rest.find(w => r.need.test(w))};
    }
    return null;
  }
  /* Ответ на такой вопрос уже принят (день сменить, время разделов, настройки, цели) — его даёт appInfo */
  const said = text => { try { const W = DayScaleWords.appInfo, s = DaySpeech.clean(DaySpeech.repairDictation(text, DayScaleWords)).replace(/[?.!]+$/u, '').trim(); return W.rules.some(r => r.kind !== 'look' && r.re.test(s)); } catch (e) { return false; } };

  const SAY = {
    new:'Разделы дня — в настройках. Показать, где это, или настроить вместо тебя?',
    time:'Время раздела — полоска под его названием, в настройках.',
    name:'Название и иконка раздела — в настройках, в его строке.',
    delete:'Раздел убирают в настройках: раскрой его строку, внизу «Удалить период». Могу и я: скажи «убери раздел Полдник».',
    sections:'Разделы дня — в настройках.',
    obs:'Наблюдения — в настройках, рядом с разделами.',
    language:'Язык — в профиле, а профиль — в настройках.',
    export:'«Скачать данные» — в профиле, а профиль — в настройках.',
    profile:'Профиль — в настройках.',
    person:'Это в профиле, а профиль — в настройках.',
    apps:'Связка с Meal и Sport — в настройках.',
    rules:'Правила бота — внизу настроек.',
    now:'Это в настройках, в блоке «Сейчас».',
    journal:'Прошлые дни — в «Журнале»: внизу, слева от микрофона.',
    links:'Это в «Связях»: внизу, справа от микрофона.',
    counters:'Счётчики — на главном экране, под разделами.',
    counterNew:'Новый счётчик — на главном экране, под разделами. Могу и я: скажи «заведи счётчик Кофе».'
  };
  /* Куда открыть, если показать дорогу нечем */
  const PAGE = {journal:'trends', links:'links', counters:'day', counterNew:'day', new:'marks', time:'marks', name:'marks', delete:'marks', sections:'marks', obs:'marks'};
  const show = place => { const G = globalThis.DayGuide; if (G && G.show(place)) return; if (typeof go === 'function') go(PAGE[place] || 'settings'); };

  function run(a, api, answer) {
    if (!a || a.kind !== 'where' || said(answer)) return false;
    if (a.place === 'order') { const d3 = (globalThis.DayBotMore || []).find(m => m.id === 'd3'); return !!d3 && d3.run({kind:'d3_reorder', what:'sections'}, api, answer); }
    if (a.place === 'look') { const W = DayScaleWords.appInfo; api.button(api.bubble(W.say.look), W.open.look[0], () => show('look')); return true; }
    if (globalThis.DayGuide) DayGuide.stop();   // новый вопрос — прежняя дорога кончилась
    const text = a.place === 'profile' && !/^профил/.test(a.word) ? SAY.person : SAY[a.place];
    const pills = [{name:'Покажи', also:['да', 'показать', 'покажи где', 'открой'], run:() => show(a.place)}];
    if (a.place === 'new' && globalThis.DayGuide) pills.push({name:'Настрой сам', also:['настрой', 'сам', 'сделай сам', 'сделай', 'ты', 'настрой ты', 'настрой вместо меня'], run:() => DayGuide.self()});
    pills.guide = true;
    api.ask(text, pills);
    return true;
  }

  /* Ответ бота, который не про «где…», тоже бывает объяснением: «открой замок», «связка — в настройках». По его словам узнаём
     место, дальше показывает guide.js. Новый ответ с «нажми» или «это в настройках» — строка сюда. — Claude · 24.12.2026 */
  const shut = () => { try { return !!DB.days[curDate].locked; } catch (e) { return false; } };   // замок на экране — этого дня
  const HERE = [
    [/открой замок/i, 'lock', shut],
    [/связ(?:ь|ку) с (?:Happy )?(?:Meal|Sport)[^.]* в настройках|блок «Связка с»/, 'apps'],
    [/блок «Настройки „Сейчас“»/, 'now'],
    [/зажми «≡» у кнопки/, 'nowOrder'],
    [/зажми ручку в строке раздела/, 'order'],
    [/Раздел переименовать пока не умею|кружок слева от названия в раскрытой строке/, 'name'],
    [/ручки на шкале времени раздела|Время разделов словами пока не меняю/, 'time'],
    [/кнопкой «−» на главной/, 'counters'],
    [/календарик в полоске периода/, 'period'],
    [/^Цели я пока не веду/, 'goals'],
    [/^Внешний вид я не меняю/, 'look'],
    [/^Настройки — последняя вкладка внизу/, 'settings'],
    [/в «Журнале»: внизу/, 'journal'],
    [/в «Связях»: внизу/, 'links']
  ];
  const here = text => { const r = HERE.find(r => r[0].test(text) && (!r[2] || r[2]())); return r ? r[1] : ''; };

  const M = {id:'where', early:'app', match, run, SAY, here};
  (globalThis.DayBotMore = globalThis.DayBotMore || []).push(M);
  if (typeof module !== 'undefined') module.exports = M;
})();
