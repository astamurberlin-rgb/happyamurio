/* Бот Day · живая речь (карта ситуаций; Астамур, 23.12.2026: «исправляй, и ты можешь это без меня делать»).
   Всё, чего бот не понял, даже вопрос или просьбу, он предлагал «Записать это в дневник?». Здесь он узнаёт такие фразы:
     first(фраза) — на что отвечал не то: вопросы о сне и прошлых днях, справки, просьбы, замечания боту. Раньше остальных правил;
     last(фраза)  — что может быть своим тегом или шкалой («у меня паника», «мне грустно»): когда своих отметок во фразе нет;
     waits(фраза) — «подожди, сейчас скажу»: вопрос бота остаётся открытым;
     unname(фраза) — та же фраза без «Амурио, …».
   Разбор — чистые функции над строкой: tests/live.test.cjs, фразы tests/day-bot/phrases-live.json (придуманы заново, не диктовки).
   run — действие. Чаще всего это та же просьба словами, которые бот уже понимал: {kind:'as', text:'итоги недели'}.
   Данные и ответы даёт чат (LIVE_API в chat.js). Сам модуль ничего не хранит. — Claude · 23.12.2026 */
(function (root) {
  'use strict';
  const low = s => String(s == null ? '' : s).toLocaleLowerCase('ru').replace(/ё/g, 'е').replace(/[«»"„“”]/g, ' ').replace(/\s+/g, ' ').trim();
  const bare = s => low(s).replace(/[?!.…\s]+$/u, '');                                                     // без знаков в конце
  const flat = s => bare(s).replace(/[,;:]+|\s[—–-]+\s/gu, ' ').replace(/\s+/g, ' ').trim();               // и без запятых
  const E = '(?![а-яa-z0-9])';
  const cap = s => s ? s[0].toLocaleUpperCase('ru') + s.slice(1) : s;

  /* ═════ Имя и «подожди» ═════ */
  const NAME = /^\s*(?:(?:слушай|послушай|эй|окей|ок|ну|а)[\s,]+)?амурио(?=[\s,.!?:]|$)[\s,.!?:—–-]*/iu;
  const NAME_COMMA = /^\s*(?:(?:слушай|послушай|эй|окей|ок|ну|а)[\s,]+)?амурио\s*[,.!?:][\s,.!?:—–-]*/iu;
  const HELLO_NAME = /^\s*(?:привет|здравствуй|доброе утро|добрый день|добрый вечер)[\s,]+амурио(?=[\s,.!:])[\s,.!:—–-]+(?=\S)/iu;
  const NAME_END = /(?:\s*,\s*|(?<!(?:^|\s)(?:с|со|у|к|о|об|от|из|для|про|над|без|на|в|за|по|и|такой|такое|такая|это))\s+)амурио([\s.!?]*)$/iu, NAME_END_COMMA = /\s*,\s*амурио([\s.!?]*)$/iu;
  // own — «Амурио» есть среди своих названий («Амурио 3 часа»): тогда обращение — только с запятой.
  function unname(raw, own = false) {
    const text = String(raw == null ? '' : raw);
    return text.replace(HELLO_NAME, '').replace(own ? NAME_COMMA : NAME, '').replace(own ? NAME_END_COMMA : NAME_END, (_, end) => end.includes('?') ? '?' : '').trim();
  }

  // Слова-паузы в начале диктовки: «ой, кофе», «так, погулял», «короче, кофе два» (карта ситуаций 192).
  const FALSE_START = /^(?:(?:(?:ой|ай|э+м*(?:-э+м*)*|х?м+(?:-м+)*)(?=[\s,.…])[\s,.…]*|(?:так|ну|вот|блин|короче|короче говоря|слушай|смотри|значит|итак|в общем|типа)\s*(?:[,.…:]|\s[—–-]\s)[\s,.…—–-]*|что\s+(?:(?:там|тут|у меня|же)\s+)?ещ[её]\s*[,.…](?![^?]*\?)(?!\s*(?:кроме|помимо|если|чтобы|интересно))[\s,.…]*(?:(?:ага|угу|точно|а|да|вспомнил[аи]?)\s*[,.…]\s*)?))+(?=\S)/iu;
  // «Проснулся, в 7 утра», «лёг, в 23:30», «тренировка, час»: диктовка ставит запятую перед временем. Часть, где только время или длительность, — о том, что сказано перед ней (24.12.2026).
  const NUM_SAID = 'один|одну|два|две|три|четыре|пять|шесть|семь|восемь|девять|десять|одиннадцать|двенадцать', HOURS_SAID = '(?:час(?:а|ов|ик)?|минут(?:а|ы|у|ок)?|мин)';
  const TIME_TAIL = new RegExp('(?<=[\\p{L}\\p{N}])\\s*,\\s*(?=(?:(?:(?:примерно|где-то|около|ровно|ближе)\\s+)?(?:в|во|к|около)\\s+(?:\\d{1,2}(?:[:.]\\d{2})?|' + NUM_SAID + '|час|полдень|полночь|пол\\s?[а-яё]{4,}|половин[уе]\\s+[а-яё]+|часа|двух|тр[её]х|четыр[её]х|пяти|шести|семи|восьми|девяти|десяти|одиннадцати|двенадцати)(?:\\s+(?:час(?:а|ов)?|утра|дня|вечера|ночи))*' +
    '|(?:(?:примерно|где-то|около|почти)\\s+)?(?:(?:(?:\\d+(?:[.,]\\d+)?|' + NUM_SAID + '|полтора|пару|пара|несколько)\\s+)?' + HOURS_SAID + '|полчаса|полчасика)(?:\\s+(?:с половиной|\\d+\\s+мин[а-яё]*))?|(?:(?:примерно|где-то|около|почти|всего)\\s+)*(?:часов|часа|минут)\\s+(?:\\d{1,2}|' + NUM_SAID + '|пятнадцать|двадцать|тридцать|сорок|полтора)(?:\\s+с половиной)?)\\s*(?:[,.;!]|$))', 'giu');
  const HAS_TIME = new RegExp('\\d|(?<![а-яё])(?:' + NUM_SAID + '|полтора|полчаса|' + HOURS_SAID + ')(?![а-яё])', 'iu'), ONLY_DATE = /^(?:\s|вчера|сегодня|позавчера|утром|днём|днем|вечером|ночью|потом|затем|ну|так|а|и|да|нет)*$/iu;
  const SLEEP_SAID = /(?<![а-яё])(?:просну|вста(?:л|ю)|подня(?:л|ли)|подъ[её]м|л[её]г|улёг|улег|усну|засну|отбой|спать)/iu;   // время на часах — только о подъёме и отбое: «энергия бодро, в 10 утра» и так понятно
  const timeTail = t => t.replace(TIME_TAIL, (m, at) => {
    const before = t.slice(0, at).split(/[,.;!?]/u).at(-1), clock = /^\s*,\s*(?:(?:примерно|где-то|около|ровно|ближе)\s+)?(?:в|во|к|около)\s/iu.test(t.slice(at));
    return HAS_TIME.test(before) || ONLY_DATE.test(before) || (clock && !SLEEP_SAID.test(before)) ? m : ' ';
  });
  // Диктовка ставит точку там, где была пауза: «Лёг в час. Встал в восемь.» — то же, что через запятую. Текст, который просят записать дословно, и отдельную просьбу («…Исправь.») не трогаем.
  const VERBATIM = /^[^\p{L}]*(?:(?:амурио|а|ну|и|так|пожалуйста)[\s,]+)*(?:запиш|записать|добав|внес|допиш|сделай запись|замет|дневник)|[.…]\s+(?:(?:а|и|ну|пожалуйста)\s+)*(?:исправ|поправ|измени|поменяй|отмени|удали|убери|замени|верни|запиши|отметь|добавь|создай|покажи|открой)/iu;
  const SHORTENED = '(?:ч|мин|сек|г|гр|кг|мг|мл|л|шт|км|м|см|т|д|п|е|к|н|э|др|пр|руб|тыс|ст|ул)';
  const PAUSED = new RegExp('(?<=[\\p{L}\\d%)»])(?<!(?:^|[\\s\\d.])' + SHORTENED + ')[.…]+\\s+(?=[\\p{L}\\d«])(\\p{Lu}(?!\\p{Lu}))?', 'gu');
  function pauses(raw) {
    const out = VERBATIM.test(raw) ? raw : raw.replace(PAUSED, (all, first) => ', ' + (first || '').toLowerCase());
    return out === raw ? raw : out.replace(/(?<=[\p{L}\d%)»])\.\s*$/u, '');
  }
  // «И выпил кофе», «да, а ещё погулял»: союз перед сделанным мешал найти свою отметку (25.12.2026).
  const AND_ALSO = /^((?:да|ага|угу|нет)[\s,]+)?(?:и|а\s+ещ[её])\s+(?:ещ[её]\s+)?(?=(?:я\s+)?[а-яё]{2,}(?:л|ла|лся|лась)(?=[\s,.]|$))/iu;
  const lead = raw => timeTail(spokenClock(String(raw == null ? '' : raw).replace(FALSE_START, '').replace(AND_ALSO, '$1')));

  const PAUSE = '(?:ой|а|ну|так|блин|э+|не|нет|погоди(?:те)?|подожди(?:те)?|постой(?:те)?|секунд(?:очк)?у|минут(?:очк)?у|момент|пока|но|да|слушай)(?:-ка)?';
  const PAUSES = new RegExp('^(?:' + PAUSE + '[\\s,.!…—–-]+)+', 'u');
  const HOLD = /^(?:я |это |я это )?(?:(?:еще|пока) (?:это )?не (?:все|договорил[аи]?|сказал[аи]?|назвал[аи]?|все (?:сказал|назвал)[аи]?)|не все(?: еще| пока)?|не договорил[аи]?|(?:сейчас|щас|ща) (?:все )?(?:скажу|назову|посмотрю|вспомню|гляну|проверю|договорю|подумаю|досчитаю)|дай(?:те)? (?:мне )?(?:подумать|вспомнить|договорить|сказать|посмотреть|глянуть|проверить|сообразить)|(?:еще )?(?:думаю|вспоминаю)|(?:потом|позже|попозже) (?:скажу|назову|доскажу)|скажу (?:чуть )?(?:позже|попозже|потом))[\s,.!…]*$/u;
  const HOLD_BARE = /^(?:(?:ой|а|ну|так|нет|эй)[\s,]+)*(?:погоди|подожди|постой|секунду|секундочку|минутку|минуточку|момент|одну (?:секунду|минуту|минутку)|(?:подожди|погоди) (?:секунду|минуту|немного|чуть-чуть|пока))(?:те)?(?:-ка)?[\s,.!…]*$/u;
  function waits(raw) {
    const t = low(raw);
    if (!t || /[\d?]/.test(t)) return false;
    return HOLD_BARE.test(t) || HOLD.test(t) || HOLD.test(t.replace(PAUSES, ''));
  }

  /* ═════ «Да» и «нет» на вопрос бота ═════
     Раньше годилось только точное название кнопки: «да» на «Под «на 5» ты имеешь в виду «полон сил»?» получало «Не разобрал».
     names — названия вариантов, prompt — сам вопрос. Возвращает номер варианта, 'again' — вопрос повторить, null — это не ответ. */
  const LEAD = '^(?:(?:ну|о|а|ой|так)[\\s,]+)*';
  const YES = new RegExp(LEAD + '(?:(?:да|ага|угу)(?:[\\s,]+(?:да|ага|верно|точно|давай|конечно|можно|хочу|нужно|надо|именно|правильно|все верно|все правильно|так и есть|так и запиши|запиши|записывай|создай|создавай|отметь|сохрани|заведи|удали|удаляй|убери|исправь))*|давай(?:те)?|ок(?:ей)?|хорошо|конечно|можно|верно|точно|именно|правильно|так и есть|все верно|все правильно|хочу)(?:[\\s,]+(?:пожалуйста|спасибо))?$', 'u');
  const NO = new RegExp(LEAD + '(?:(?:нет|неа|не)(?:[\\s,]+(?:нет|не надо|не нужно|не хочу|не стоит|не записывай|не то|не так|спасибо))*|не (?:надо|нужно|хочу|стоит|записывай|сейчас|то|так)|пропусти|отмена|потом|позже)(?:[\\s,]+(?:пожалуйста|спасибо))?$', 'u');
  const SKIP = /^(?:не надо|пропустить|не записывать|отмена|хватит|не сейчас|не запоминать|оставить)(?:$|[\s,])/, DECLINE = n => SKIP.test(n) || /^нет(?:$|,)/.test(n), OTHER = /^(?:выбрать друг|друг)/, DESTROY = /^(?:удалить|очистить|стереть)/;
  const roots = s => new Set(low(s).replace(/[^а-яa-z0-9]+/g, ' ').split(' ').filter(w => w.length > 4).map(w => w.slice(0, 5)));
  function yesNo(raw, names, prompt) {
    const t = bare(raw), all = names.map(bare);
    if (NO.test(t)) {
      const at = re => all.findIndex(n => re.test(n)), plain = /^(?:(?:ну|о|а|ой|так)[\s,]+)*(?:нет|неа|не|не то|не так)(?:[\s,]+(?:нет|не то|не так))*$/.test(t);
      // «Нет» на «Да, полон сил?» — другая подпись; «нет» на шкалу с подписью «нет сил» — неясно, спрашиваем ещё раз.
      const order = plain ? [at(/^выбрать друг/), at(/^нет(?:$|,)/), at(/^нет /) >= 0 ? 'again' : -1, at(SKIP)] : [at(SKIP), all.some(n => /^да(?:$|[\s,])/.test(n)) ? at(/^нет(?:$|,)/) : -1];
      return order.find(i => i === 'again' || i >= 0) ?? null;
    }
    if (!YES.test(t)) return null;
    const yes = all.findIndex(n => /^да(?:$|[\s,])/.test(n));
    if (yes >= 0) return yes;
    const fit = all.map((n, i) => i).filter(i => !DECLINE(all[i]) && !OTHER.test(all[i]));
    // Кнопок «записать» несколько — «да» относится к той, о которой сам вопрос: «Создать и записать?» — «Создать «Медитация»».
    const asked = roots((String(prompt || '').match(/[^.!?\n]*\?/gu) || ['']).at(-1)), near = fit.length > 1 ? fit.filter(i => [...roots(all[i])].some(w => asked.has(w))) : fit;
    // Удаление — только по ясному «да».
    return near.length === 1 && (!DESTROY.test(all[near[0]]) || /^(?:ну |а |так )*да(?:$|[\s,])/.test(t)) ? near[0] : 'again';
  }

  /* ═════ Оценка словом или числом ═════
     Ответ на «Как отметить шкалу «Энергия»?» и поправка сразу после отметки: «три», «нет, средне», «наверное, двойка», «3 из 5».
     Раньше бот повторял вопрос, а «нет, средне» на «Под «на 2» ты имеешь в виду «слегка»?» записывал как «нет» (перепроверка 23.12.2026).
     forms — названия каждой подписи по порядку, names — как зовут саму шкалу, numbers — числа словами, first — с какого числа шкала начинается.
     Возвращает номер подписи с нуля, 'skip' — «не знаю», null — это не оценка. */
  const SOFT = /^(?:нет|не так|неа|ой|ай|ну|а|да|ага|угу|так|и|хотя|наверно(?:е)?|скорее всего|скорее|пожалуй|лучше|я думаю|думаю|пусть(?: будет)?|ладно|тогда|давай(?:те)?|постав(?:ь|им)|запиш(?:и|ем)|отмет(?:ь|им)|исправь|поправь|измени|поменяй|замени|смени|это|там|тут|где-то|где то|примерно|приблизительно|около|на|все-таки|все таки|все же|сейчас|сегодня|будет|был[аои]?|точнее|вернее|то есть|короче|типа|как бы|видимо|кажется|вроде бы|вроде|у меня|я бы (?:сказал|поставил)[аи]?|я|мне|оценк[ауи]|уровень|вариант|балл(?:а|ов)?)(?= )/u;
  const SOFT_END = / (?:наверно(?:е)?|пожалуй|скорее всего|скорее|я думаю|думаю|сейчас|сегодня|давай|пусть будет|кажется|вроде бы|вроде|где-то|где то|примерно|что ли|балл(?:а|ов)?|вариант|по шкале|пожалуйста|спасибо)$/u;
  const NO_IDEA = /^(?:(?:ну|да|ой|я|даже|пока|честно)[\s,]+)*(?:не знаю|без понятия|понятия не имею|не могу (?:сказать|определить(?:ся)?|оценить|понять)|(?:сложно|трудно) (?:сказать|оценить|понять|определить)|затрудняюсь(?: ответить)?|не (?:уверен[а]?|понимаю|помню))(?:[\s,]+(?:даже|пока|честно|если честно))?$/u;
  const MOST = /^(?:максимум|максимально|максимальн(?:ая|ый|ое)|по максимуму|выше некуда)$/u, LEAST = /^(?:минимум|минимально|минимальн(?:ая|ый|ое)|по минимуму|ниже некуда)$/u;
  function level(raw, forms, {names = [], numbers = [], first = 1} = {}) {
    const said = flat(raw), last = forms.length - 1;
    if (!said || /\?\s*$/.test(String(raw)) || last < 1) return null;
    if (NO_IDEA.test(said)) return 'skip';
    const count = t => /^\d{1,2}$/.test(t) ? +t : (i => i < 0 ? null : i + 1)(numbers.findIndex(f => f.includes(t)));
    const at = t => {
      const i = forms.findIndex(f => f.includes(t));
      if (i >= 0) return i;
      if (MOST.test(t)) return last;
      if (LEAST.test(t)) return 0;
      const of = / из (\S+)$/u.exec(t), n = count(of ? t.slice(0, of.index) : t);
      // «3 из 5» — деление этой шкалы, «7 из 10» у шкалы с пятью подписями — нет.
      return n === null || (of && count(of[1].replace(/^(пят|шест|сем|десят)и$/u, '$1ь')) !== last + first) || n < first || n > last + first ? null : n - first;
    };
    // Одно «нет» — не подпись «нет», а отказ: его разбирает yesNo.
    if (/^(?:(?:ну|а|ой|да)\s+)*(?:нет|неа|не)(?:\s+(?:нет|не то|не так))*$/u.test(said)) return null;
    const strip = t => {
      for (;;) {
        const hit = at(t);
        if (hit !== null) return hit;
        const own = names.find(n => t.startsWith(n + ' ')), next = own ? t.slice(own.length + 1) : t.replace(SOFT, '').trim();
        if (next === t) return null;
        t = next;
      }
    };
    for (let t = said;;) {
      const hit = strip(t);
      if (hit !== null) return hit;
      const own = names.find(n => t.endsWith(' ' + n)), next = own ? t.slice(0, -own.length - 1) : t.replace(SOFT_END, '');
      if (next === t) return null;
      t = next;
    }
  }

  /* Сколько — поправкой сразу после счётчика или времени: «нет, четыре», «точнее полтора часа», «исправь на три».
     Возвращает {n} без единицы или {min} в минутах; bare — без слова поправки. Есть другие слова — null. */
  function amount(raw) {
    let t = flat(raw);
    const said = t;
    if (!t || /\?\s*$/.test(String(raw))) return null;
    for (let next; (next = t.replace(SOFT, '').trim()) !== t;) t = next;
    for (let next; (next = t.replace(SOFT_END, '')) !== t;) t = next;
    const min = minutesOf(t), bare = t === said;
    if (min) return {min, bare};
    const m = new RegExp('^(\\d+(?:[.,]\\d+)?|' + words(NUMS) + ')( с половиной)?$', 'u').exec(t), n = m ? (NUMS[m[1]] ?? +m[1].replace(',', '.')) + (m[2] ? .5 : 0) : 0;
    return n >= 1 ? {n, bare} : null;
  }

  /* ═════ Время словами ═════ */
  const HOURS = {час:1, часу:1, часа:1, два:2, двух:2, три:3, трех:3, четыре:4, четырех:4, пять:5, пяти:5, шесть:6, шести:6, семь:7, семи:7, восемь:8, восьми:8,
    девять:9, девяти:9, десять:10, десяти:10, одиннадцать:11, одиннадцати:11, двенадцать:12, двенадцати:12};
  const ORDER = ['перв','втор','трет','четверт','пят','шест','седьм','восьм','девят','десят','одиннадцат','двенадцат'];
  const PAST_HOUR = {пять:5, десять:10, пятнадцать:15, двадцать:20, 'двадцать пять':25, тридцать:30, сорок:40, 'сорок пять':45, пятьдесят:50};
  const words = o => Object.keys(o).sort((a, b) => b.length - a.length).join('|');
  const CLOCK = '(?:(\\d{1,2})[:.](\\d{2})|пол(?:овин[уае])?\\s*(' + ORDER.join('|') + ')(?:ого|ьего|его)|(\\d{1,2}|' + words(HOURS) + ')(?:\\s+час(?:а|ов)?)?(?:\\s+(\\d{2}|' + words(PAST_HOUR) + ')(?:\\s+минут)?)?|(полночь|полночи))(?:\\s+(утра|дня|вечера|ночи))?';
  const two = n => String(n).padStart(2, '0');
  /* Время, как его говорят, → цифрами: «без двадцати восемь» — 7:40, «в двадцать минут восьмого» — 7:20, «в четверть первого» — 12:15, «часов в восемь» — «примерно в восемь».
     Дальше его понимают те же правила, что и «в 7:40»; в дневник идут слова человека (24.12.2026). */
  const CLOCK_PREP = '(?:в|во|к|ко|около|до|с|со|после)', HOUR_SAID = 'час|два|три|четыре|пять|шесть|семь|восемь|девять|десять|одиннадцать|двенадцать', NTH_HOUR = '(' + ORDER.join('|') + ')(?:ого|ьего|его)(?![а-яё])(?!\\s+(?:числа|январ|феврал|март|апрел|ма[йя]|июн|июл|август|сентябр|октябр|ноябр|декабр))';
  const LESS = {одной:1, двух:2, трех:3, четырех:4, пяти:5, шести:6, семи:7, восьми:8, девяти:9, десяти:10, четверти:15, пятнадцати:15, двадцати:20, 'двадцати пяти':25};
  const PAST_SAID = {...PAST_HOUR, одна:1, две:2, три:3, четыре:4, шесть:6, семь:7, восемь:8, девять:9, четверть:15}, ZERO = {один:1, одна:1, два:2, две:2, три:3, четыре:4, пять:5, шесть:6, семь:7, восемь:8, девять:9, ноль:0};
  const LESS_THAN = new RegExp('(?<![а-яё])(' + CLOCK_PREP + '\\s+)?без\\s+(' + words(LESS) + '|\\d{1,2})(?:\\s+минут[ыу]?)?\\s+(' + HOUR_SAID + '|\\d{1,2})(?![\\dа-яё]|[.,:]\\d|\\s*(?:%|кг|г|км|мл|л|раз|минут|руб)(?![а-яё]))', 'giu');
  const MINUTES_OF = new RegExp('(?<![а-яё\\d])(' + CLOCK_PREP + '\\s+)?(?:(' + words(PAST_SAID) + '|\\d{1,2})\\s+минут[ыу]?|(четверть))\\s+' + NTH_HOUR, 'giu');
  const HALF_SPAN = new RegExp('(?<=(?<![а-яё])(?:с|со|до)\\s+)пол(?:овин[ыуе])?[\\s-]*' + NTH_HOUR, 'giu'), HALF_DASH = new RegExp('(?<![а-яё])пол-(?=' + NTH_HOUR + ')', 'giu');
  const DASHED = new RegExp('(?<=(?<![а-яё])' + CLOCK_PREP + '\\s+)([01]?\\d|2[0-3])-([0-5]\\d)(?![\\d-]|\\s*(?:%|мин|сек|раз|кг|км|м|шаг|час|дн|чел|л|г)(?![а-яё]{4}))', 'giu');
  const ZEROS = new RegExp('(?<=(?<![а-яё])' + CLOCK_PREP + '\\s+)(' + HOUR_SAID + '|\\d{1,2})\\s+(?:ноль|нуль)\\s+(' + words(ZERO) + '|\\d)(?![\\dа-яё])', 'giu');
  const HOURS_AT = new RegExp('(?<!(?:\\d|(?:' + HOUR_SAID + '|пар[уа]|несколько|много|мало|сколько|полтора|несколько))\\s+)(?<![а-яё])час(?:ов|а|иков|ика)\\s+(?=(?:в|к|около)\\s+(?:\\d{1,2}(?!\\d)|' + words(HOURS) + ')(?![а-яё]))', 'giu');
  const said = w => String(w).toLocaleLowerCase('ru').replace(/ё/gu, 'е').replace(/\s+/gu, ' '), at12 = h => h || 12;
  function spokenClock(raw) {
    const hourOf = w => HOURS[said(w)] ?? +w, at = (prep, h, min) => (prep || 'в ') + h + ':' + two(min);
    return raw.replace(LESS_THAN, (all, prep, less, hour) => {
        const n = LESS[said(less)] ?? +less, h = hourOf(hour);
        return n > 0 && n < 31 && h > 0 && h < 25 ? at(prep, at12(h - 1), 60 - n) : all;
      })
      .replace(MINUTES_OF, (all, prep, min, quarter, nth) => { const n = quarter ? 15 : PAST_SAID[said(min)] ?? +min; return n < 60 ? at(prep, at12(ORDER.indexOf(said(nth))), n) : all; })
      .replace(HALF_SPAN, (all, nth) => at12(ORDER.indexOf(said(nth))) + ':30').replace(HALF_DASH, 'пол')
      .replace(ZEROS, (all, hour, min) => hourOf(hour) < 25 ? hourOf(hour) + ':' + two(ZERO[said(min)] ?? +min) : all)
      .replace(DASHED, '$1:$2').replace(HOURS_AT, 'примерно ').replace(/(?<=(?<![а-яё])с\s+)полуночи(?![а-яё])/giu, 'полночи');
  }
  /* Совпавшие части CLOCK → «ЧЧ:ММ». when: bed — отбой («в одиннадцать» — 23:00, «в час» — 01:00), rise — подъём, day — днём */
  function clock(m, when) {
    const [hm, mm, half, hour, past, midnight, part] = m;
    let h, min = 0;
    if (midnight) h = 0;
    else if (hm != null) { h = +hm; min = +mm; }
    else if (half) { h = ORDER.indexOf(half); min = 30; }
    else { h = HOURS[hour] ?? +hour; min = past ? PAST_HOUR[past] ?? +past : 0; }
    if (!(h >= 0 && h < 25 && min >= 0 && min < 60)) return null;
    if (h === 24) h = 0;
    if (h < 13) {
      const bare = !/^0/.test(hm || hour || '');   // «07:00» и «0:30» — уже точное время
      if (part) { if (/^(?:дня|вечера)$/.test(part) && h < 12) h += 12; else if (/^(?:ночи|утра)$/.test(part) && h === 12) h = 0; }
      else if (bare && when === 'bed') { if (h === 12) h = 0; else if (h >= 7) h += 12; }
      else if (bare && when === 'day' && h < 8) h += 12;
    }
    return two(h % 24) + ':' + two(min);
  }
  /* «Кофе в 15:30», «кофе в девять»: у нажатия счётчика своё время. now — «ЧЧ:ММ» сейчас, для прошлого дня null. Без «утра» и «вечера»
     берём ближайшее прошедшее: в 19:30 «в пять» — 17:00, «в девять» — 09:00. Возвращает время и фразу без него. */
  const AT = new RegExp('(?:^|\\s)(?:(?:где-то|примерно|ровно|ближе)\\s+)*(?:в|во|к|около)\\s+' + CLOCK + '(?=[\\s.,;!]|$)', 'u');
  const PART_OF_DAY = [['утром', t => t >= '04:00' && t < '12:00'], ['днем', t => t >= '11:00' && t < '18:00'], ['вечером', t => t >= '16:00'], ['ночью', t => t >= '21:00' || t < '06:00']];
  // «В семь» — 07:00 и 19:00, «утром в семь» и «в 7 утра» — только 07:00.
  function hoursOf(m, t) {
    const said = clock(m.slice(1, 8));
    if (!said) return [];
    const h = +said.slice(0, 2);
    if (m[7] || m[6] || h > 12 || /^0/.test(m[1] || m[4] || '')) return [said];
    const both = [two(h % 12) + said.slice(2), two(h % 12 + 12) + said.slice(2)], part = PART_OF_DAY.find(([w]) => new RegExp('(?:^|\\s)' + w + E, 'u').test(t));
    const fit = part ? both.filter(part[1]) : [];
    return fit.length ? fit : both;
  }
  function tapTime(raw, now) {
    const t = low(raw), m = AT.exec(t);
    if (!m) return null;
    const rest = (t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length)).trim(), both = hoursOf(m, t);
    if (!both.length || AT.test(rest)) return null;
    const time = now ? both.filter(x => x <= now).pop() : both[both[1] && +both[0].slice(0, 2) < 6 ? 1 : 0];
    return time ? {time, rest} : null;
  }
  /* Рассказ идёт по порядку: «встал в шесть, в семь кофе, в час ещё кофе, в пять третий» — 06:00, 07:00, 13:00, 17:00. Час без «утра»
     и «вечера» — первый после предыдущего, а не ближайший к «сейчас». after — время, после которого всё было. Возвращает части с точным
     временем; если по порядку не выходит, части остаются как есть. */
  function inOrder(parts, now, after = null) {
    const said = parts.map(part => {
      const t = low(part), m = AT.exec(t);
      if (!m || AT.test(t.slice(m.index + m[0].length))) return null;
      const both = hoursOf(m, t), up = new RegExp('(?:^|\\s)' + RISE + E, 'u').test(t);
      return new RegExp('(?:^|\\s)' + BED + E, 'u').test(t) ? null : {t, m, both:(up ? both.slice(0, 1) : both).filter(x => !now || x <= now)};
    });
    const seq = said.filter(Boolean);
    if (!seq.length || (seq.length < 2 && !after)) return parts;
    const from = start => {
      const out = [];
      for (const x of seq) { const next = x.both.find(t => t >= (out.at(-1) || start)); if (!next) return null; out.push(next); }
      return out;
    };
    // Сегодня первый час — ближайший прошедший; у прошлого дня — как у одной отметки (tapTime): «вчера кофе в 8 и в 11» — утро, «в 3 и в 5» — день.
    const [first, second] = seq[0].both, late = now || second && first < '06:00';
    const times = after ? from(after) : (late ? [second, first] : [first, second]).filter(Boolean).map(from).find(Boolean);
    if (!times) return parts;
    return parts.map((part, i) => {
      const x = said[i];
      return x ? (x.t.slice(0, x.m.index) + ' в ' + times[seq.indexOf(x)] + ' ' + x.t.slice(x.m.index + x.m[0].length)).replace(/\s+/g, ' ').trim() : part;
    });
  }
  const mins = t => +t.slice(0, 2) * 60 + +t.slice(3);
  const lasting = (a, b) => (mins(b) - mins(a) + 1440) % 1440;

  /* ═════ Сон и подъём ═════ */
  const BED = '(?:лег(?:ла)?|заснул[аи]?|уснул[аи]?|отрубил(?:ся|ась)|отбой(?: был)?|(?:пошел|пошла|ушел|ушла|отправил(?:ся|ась)|завалил(?:ся|ась)|упал[аи]?|рухнул[аи]?)\\s+спать)', NAP = '(?:прилег(?:ла)?|задремал[аи]?|вздремнул[аи]?|прикорнул[аи]?)';
  const RISE = '(?:встал[аи]?|проснул(?:ся|ась)|поднял(?:ся|ась)|подъем(?: был)?|разбудили|проспал[аи]?|спал[аи]?)';
  // «Вырубился в десять» — отбой, только когда больше ничего не названо: «телефон вырубился в десять» — не о сне.
  const OUT = '(?:вырубил(?:ся|ась)|отключил(?:ся|ась))';
  const FILL_WORDS = 'а|и|ну|вот|но|я|сегодня|вчера|(?:этой|прошлой|минувшей) ночью|вечером|утром|ночью|днем|опять|снова|только|уже|спать|поздно|рано|наконец|потом|в итоге|кажется|вроде|сам|сама|меня|от будильника|по будильнику|без будильника|с кровати|из кровати|в кровать|в постель|быстро|сразу|под утро|наверное|наверно', FILL = '(?:(?:' + FILL_WORDS + ')\\s+)*';
  const ABOUT = '((?:(?:где-то|примерно|около|ближе|уже|только|аж|ровно)\\s+)*(?:(?:в|во|к|до|около|после)\\s+))';
  const SAID = new RegExp('^' + FILL + '(' + BED + '|' + OUT + '|' + NAP + '|' + RISE + ')\\s+' + FILL + ABOUT + CLOCK + '(?:\\s+(?:я|утром|ночью|ровно))?$', 'u');
  const FROM_TO = new RegExp('^' + FILL + '(' + NAP + '|(?:по|про)?спал[аи]?)\\s+' + FILL + 'с\\s+' + CLOCK + '\\s+до\\s+' + CLOCK + '(?:\\s+(утром|днем))?$', 'u');
  const UP_DOWN = '(?:' + BED + '|' + NAP + '|встал[аи]?|проснул(?:ся|ась)|поднял(?:ся|ась))', VERBS = new RegExp('(?<=[а-я0-9])\\s+(?=' + UP_DOWN + E + ')', 'gu');
  // День, названный в части фразы: «вчера», «сегодня» или другой прошлый — «позавчера», «в субботу», «20 декабря», «три дня назад».
  const dayIn = part => {
    const q = ' ' + flat(part);
    return / позавчера(?= |$)| (?:на прошлой неделе|на (?:прошлых )?выходных|\d{1,2}-?го(?: числа)?|\d{1,2} числа)(?= |$)/u.test(q) || SLEEP_DAY.test(q) || /^ (?:за )?\d{1,2}\.(?:0[1-9]|1[0-2])(?:\.\d{2,4})?(?= |$)/u.test(q) ? 'other'
      : / вчера(?= |$)/u.test(q) ? 'yesterday' : / сегодня(?= |$)/u.test(q) ? 'today' : null;
  };
  /* Час сна (24.12.2026). Точный (sure) — «14», «07:00», «в 2 часа дня», «утром в семь». Голые «семь», «в час» бывают и утром, и вечером: какой из них, видно
     по второму часу и по «сейчас». part — названа часть суток, word — «ночи», «утра» или «дня»: второй час тогда рядом («лёг в 2 часа дня, встал в 4»). */
  const byNoon = t => two(+t.slice(0, 2) + 12) + t.slice(2), smallHour = t => t > '00:59' && t < '04:00';
  const NIGHTLY = /(?:^| )(?:ночью|утром|рано|под утро)(?= |$)/, NAPPED = new RegExp('(?:^| )(?:' + NAP + '|поспать|подремать|вздремнуть|отдохнуть|полежать)' + E, 'u'), DOZED = /(?:^| )(?:поспал|подремал|отдохнул|полежал)[аи]?(?= |$)/;
  function sleepHour(m, role, near) {
    const [hm, , , hour, , midnight, part] = m, raw = hm || hour || '', early = role !== 'rise' && !part && !midnight && !/^(?:12|двенадцат)/.test(raw) && /(?:^| )(?:утром|под утро)(?= |$)/.test(near);
    const t = clock(early ? [...m.slice(0, 6), 'утра'] : m, role);
    return t && {t, sure:!!midnight || !!part || NIGHTLY.test(near) || /^0/.test(raw) || +raw > 12, word:!!part && part !== 'вечера', part:!!part};
  }
  /* Оба часа голые. Больше шестнадцати часов не спят: «лёг в шесть, встал в два» — в два дня, «лёг в семь, встал в двенадцать» — в семь утра.
     Когда годятся оба чтения («лёг в одиннадцать, встал в час», «в три, встал в четыре», «в девять, встал в десять»), возвращает null: не угадываем. */
  function bareHours(bed, rise, passed) {
    const vague = smallHour(rise);
    if ((lasting(bed, rise) > 960 || bed === rise) && rise < '12:00') rise = byNoon(rise);
    if (bed >= '19:00' && lasting(bed, rise) > 720) {
      if (lasting(bed, rise) <= 840) return null;
      bed = two(+bed.slice(0, 2) - 12) + bed.slice(2);
    }
    return rise < '12:00' && passed(byNoon(rise)) && (vague || bed < '07:00' && lasting(bed, rise) < 120) ? null : {bed, rise};
  }
  /* Хотя бы один час точный: «лёг в 22, встал в семь», «лёг в 2 часа дня, встал в 4», «спал с 12 до 14». У голого часа два чтения, near — короче двенадцати часов,
     far — на двенадцать длиннее. Берём near, а когда годятся оба («лёг в 23, встал в час», «лёг в 12, встал в 14»), — null.
     pair — часы сказаны вместе: «с 12 до 14», «с часу до трёх дня». */
  const byDay = t => t >= '11:00' && t < '19:00', atMorning = t => t >= '04:00' && t <= '12:00';
  function exactHours(bed, rise, pair, passed) {
    const read = (b, r) => ({bed:b, rise:r, min:lasting(b, r)}), other = t => two((+t.slice(0, 2) + 12) % 24) + t.slice(2), said = read(bed.t, rise.t);
    if (bed.sure && rise.sure) return said.min && said.min <= 1200 ? said : null;
    const twin = bed.sure ? read(bed.t, other(rise.t)) : read(other(bed.t), rise.t), [near, far] = said.min && said.min <= 720 ? [said, twin] : [twin, said];
    const nap = byDay(near.bed) && near.rise > near.bed, late = far.bed >= '19:00' || far.bed < '07:00';
    if (bed.sure) {
      if (near.min > 120) return near;
      if (nap) return bed.word ? near : null;   // «лёг в 2 часа дня, встал в 4» — в 16:00; «в 17, встал в 7» — и так, и так
      if (atMorning(near.rise)) return near;
      if (atMorning(far.rise)) return bed.part && (pair || far.bed < '21:00') ? null : far;   // «лёг в 22, встал в 11»
      return pair || !passed(far.rise) ? near : null;
    }
    if (!pair) return near.min > (nap && late ? 240 : late ? 120 : 119) ? near : null;
    if (rise.part) return late && near.min <= 120 && near.bed >= '10:00' && near.bed < '13:00' ? null : near;   // «с 11 до 12 дня» — и час, и тринадцать
    return nap && far.bed < '07:00' && far.bed > '00:59' && far.min <= 960 ? null : near;   // «с 2 до 16»
  }
  /* Отбой и подъём → ночь или дневной сон. Лёг днём и в тот же день встал — дневной: «спал с 14 до 15». Час-другой утром или вечером — ни то, ни другое:
     записанную ночь им не заменяем. null — не угадываем. */
  function sleepOf(bed, rise, pair, passed) {
    const got = bed.sure || rise.sure ? exactHours(bed, rise, pair, passed) : bareHours(bed.t, rise.t, passed);
    if (!got) return null;
    const {bed:from, rise:to} = got, min = lasting(from, to);
    if (from >= '19:00' && to > from || from >= '07:00' && from < '11:00' && min <= 120) return null;
    return {bed:from, rise:to, nap:byDay(from) && to > from && min <= 480};
  }
  const LEAD_IN = /^(?:(?:а|и|но|ну|я|вчера|сегодня|потом|рано|утром|(?:(?:этой|прошлой) )?ночью|под утро) ?)+$/;
  // Дневное время уже прошло? До 05:00 прошёл весь прошлый день, а у прошлого дня, со страницы которого открыт чат, — все его часы (openDay ставит chat.js).
  const openDay = {past:() => false};
  const timeNow = () => { const t = typeof nowHM === 'function' ? nowHM() : '23:59'; return t < '05:00' || openDay.past() ? '23:59' : t; };
  // Дневной сон: ещё не наступивший не пишем, а до пяти утра «спал с 14 до 15» — о прошедшем дне. day — «вчера» во фразе.
  function napOf(from, to, day) {
    const now = typeof nowHM === 'function' && !openDay.past() ? nowHM() : '23:59';
    return day || to <= timeNow() ? {kind:'nap', from, to, ...(day || now < '05:00' && to > now ? {day:'yesterday'} : {})} : null;
  }
  /* «лёг в час, встал в восемь», «а проснулся я в 6:20», «прилёг в два и проспал до трёх» → отбой, подъём и остальная фраза.
     Вопрос, другой день и слова без часа — не сюда: их разбирают прежние правила. Прошлый день целиком — тоже: в «вчера встал в шесть, выпил кофе»
     кофе иначе уйдёт в сегодня (24.12.2026). */
  function slept(raw) {
    const text = String(raw == null ? '' : raw);
    if (/\?/.test(text) || !new RegExp('(?:' + BED + '|' + OUT + '|' + NAP + '|' + RISE + ')' + E, 'u').test(low(text))) return null;
    const out = {kind:'sleep', bed:null, about:null, rise:null, rest:''}, rest = [];
    let nap = /(?:^|\s)днем(?=\s|$)/.test(bare(text)), seen = 0, when = null, vague = false, prev = '', lay = null;
    // «Задремал в одиннадцать, проснулся в семь» — скорее ночь: дневной сон дольше трёх с половиной часов — только со словом «днём».
    const saidDay = nap, hours = {}, asNap = (from, to, day) => from >= '06:00' && from < '21:00' && to > from && lasting(from, to) <= (saidDay ? 480 : 210) ? napOf(from, to, day) : null;
    const all = FROM_TO.exec(bare(text));
    if (all) {
      nap = nap || new RegExp('^' + NAP + '$', 'u').test(all[1]);
      const lead = bare(text).split(/\sс\s/u)[0], start = all.slice(2, 9), end = all.slice(9, 16), day = dayIn(text) === 'yesterday' ? 'yesterday' : null, passed = t => !!day || t <= timeNow();
      if (all[16] === 'утром' && !end[6]) end[6] = 'утра';
      const from = sleepHour(start, nap ? 'day' : 'bed', lead), to = sleepHour(end, nap ? 'day' : 'rise', /ночью/.test(lead) ? lead : '');
      if (!from || !to) return null;
      if (nap) return asNap(from.t, to.t, day);
      const x = clock(start, 'day'), y = clock(end, 'day');
      // «Спал с двух до трёх» — дневной сон, а не час ночи; «с двух до пяти» и «с пяти до семи» — и так, и так.
      if (!from.sure && !to.sure && from.t < '07:00' && x < y && passed(y) && lasting(x, y) <= 210) return from.t < '05:00' && lasting(x, y) <= 120 ? napOf(x, y, day) : null;
      const got = sleepOf(from, to, true, passed);
      if (got?.nap) return napOf(got.bed, got.rise, day);
      return got && {...out, bed:got.bed, rise:got.rise, ...(day ? {day} : {})};
    }
    const {parts, theirs} = whoSlept(text.replace(/[.!…]+\s*$/u, '').split(/\s*[,;]\s*|\s+(?:и|а потом|потом|затем)\s+/u));
    for (const part of parts) {
      const p = bare(part), m = p && !theirs.has(part) && SAID.exec(p), own = dayIn(p), near = LEAD_IN.test(prev) ? prev + ' ' + p : p;   // «ночью встал в три»: «ночью» — отдельная часть
      prev = p;
      if (own) when = own;
      if (!m) { if (p) rest.push({text:part.trim(), own, when}); continue; }
      const verb = m[1], how = m[2].trim(), isNap = new RegExp('^' + NAP + '$', 'u').test(verb), up = new RegExp('^' + RISE + '$', 'u').test(verb);
      if (up && /спал/.test(verb) !== /(?:^|\s)до$/.test(how) && /спал/.test(verb)) { rest.push({text:part.trim(), own, when}); continue; }   // «спал в девять» — не время подъёма
      if (isNap) nap = true;
      const at = sleepHour(m.slice(3, 10), nap ? 'day' : up ? 'rise' : 'bed', near);
      if (!at || (up ? out.rise : out.bed) || when === 'other') return null;
      // «Вчера встал в семь, лёг в одиннадцать», «встал в семь, прилёг в два»: лёг уже после этого подъёма, одной ночи из них не выйдет (24.12.2026).
      // В полдвенадцатого вечера и «встал в семь, лёг в одиннадцать» — уже о сегодняшнем вечере.
      if (!up && out.rise && (nap || out.day || when !== 'yesterday' && typeof nowHM === 'function' && at.t >= '19:00' && at.t <= timeNow())) return null;
      // «Проснулся в три ночи», «разбудили ночью» — не подъём. «Прилёг, проснулся в пять» — не утро.
      if (up && !out.bed && (/^(?:проснул|разбуд)/.test(verb) && (m[9] === 'ночи' || /(?:^| )ночью(?= |$)/.test(near)) || rest.some(x => NAPPED.test(bare(x.text))))) return null;
      hours[up ? 'rise' : 'bed'] = at;
      if (up) vague = !nap && !at.sure && smallHour(at.t); else lay = when;
      seen++;
      // «Вчера встал в восемь» — прошлая ночь; «вчера лёг в час, встал в восемь» — ночь на сегодня, и дальше речь о сегодня.
      if (up && out.bed && !own && !nap) when = null;
      if (up) { out.rise = at.t; if (when === 'yesterday') out.day = 'yesterday'; }
      else { out.bed = at.t; if (/(?:где-то|примерно|около|ближе|к|до|после)$/.test(how)) out.about = p.replace(new RegExp('^' + FILL, 'u'), '').trim(); }
    }
    if (!seen) return null;
    // Длинный рассказ о дне бот целиком предлагает в дневник: одну строку из него не выдёргиваем.
    const more = rest.filter(x => !/^(?:(?:а|и|но|ну|я|нет|ой|не так|точнее|вернее|вчера|сегодня|(?:этой|прошлой|минувшей) ночью|ночью|утром|дн[её]м|вечером|спать)\s*)+$/iu.test(x.text));
    if (nap) return out.bed && out.rise && !more.length ? asNap(out.bed, out.rise, when === 'yesterday') : null;
    if (more.length > 2) return null;
    // Остальное — о прошлом дне, а сам день назван у сна, или дни в нём разные: такую фразу целиком разбирает карточка.
    const past = more.map(x => x.when === 'yesterday' || x.when === 'other');
    if (past[0] && !more[0].own || past.length > 1 && (past[0] !== past[1] || past[0] && more[1].own && more[1].own !== more[0].own)) return null;
    const passed = t => out.day === 'yesterday' || t <= timeNow();
    if (out.bed && out.rise) {
      const got = sleepOf(hours.bed, hours.rise, false, passed);
      if (!got) return null;
      if (got.nap) return more.length ? null : napOf(got.bed, got.rise, lay === 'yesterday');
      Object.assign(out, {bed:got.bed, rise:got.rise});
    } else if (vague && passed(byNoon(out.rise))) {
      if (more.some(x => DOZED.test(bare(x.text)))) return null;   // «поспал часок, встал в три» — не утро
      Object.assign(out, {rise:byNoon(out.rise), noon:true});   // «встал в час» — 13:00
    }
    out.rest = more.map(x => x.text).join(', ');
    return {...out, hours};
  }
  // «Отбой 23:00. Скажи, во сколько был подъём» — «в семь», «7:30», «около восьми, потом гулял»: это и есть подъём. Одно число («7», «семь») — только если
  // вопрос был последним (last): после «лёг в час, выпил кофе» слово «три» может быть и о кофе (24.12.2026).
  const JUST_HOUR = new RegExp('^' + FILL + '(?:' + ABOUT + ')?(?:(?:где-то|примерно)\\s+)?' + CLOCK + '(?:\\s+(?:утром|ровно))?$', 'u');
  function riseSaid(raw, last) {
    const [hour, ...rest] = spokenClock(String(raw == null ? '' : raw)).split(/\s*,\s*/u), t = bare(hour), m = /\?/.test(raw) ? null : JUST_HOUR.exec(t);
    if (!m || (!last && m[5] && !m[1] && !m[6] && !m[8])) return null;
    return ['встал ' + (m[1] ? '' : 'в ') + t.replace(new RegExp('^' + FILL + '(?:(?:где-то|примерно)\\s+(?!' + CLOCK_PREP + '\\s))?', 'u'), ''), ...rest].join(', ');
  }
  /* «Спал шесть часов», «поспал днём полчаса». nap — дневной сон */
  const HOW_SLEPT = '(?:плохо|хорошо|отлично|нормально|ужасно|крепко|чутко|беспокойно|тревожно|урывками|прерывисто|с перерывами|мало|немного)';
  const SLEPT = new RegExp('^' + FILL + '(?:(?:не )?выспал(?:ся|ась) )?((?:про|по)?спал[аи]?|отоспал(?:ся|ась)|вздремнул[аи]?|подремал[аи]?|дремал[аи]?)\\s+(?:(?:' + HOW_SLEPT + '|' + FILL_WORDS + ')\\s+)*(?:(?:где-то|примерно|около|всего|почти|часов|часа)\\s+)*(.+)$', 'u');
  // «Спал 7:30», «спал 7,5 часов», «сон семь с половиной»: у сна это длительность.
  const hoursLong = raw => String(raw).replace(/(?<=(?:^|\s)(?:(?:про|по)?спал[аи]?|сон)\s+)(\d|1[0-4]):([0-5]\d)(?=\s*(?:[.,;!]|$))/iu, '$1 часов $2 минут')
    .replace(/(\d{1,2})[,.](\d)\s*ч(?:ас(?:а|ов)?)?(?![а-яё])/giu, (all, h, tenth) => h + ' часов ' + tenth * 6 + ' минут');
  const asClock = said => { const m = new RegExp('^(\\d{1,2}|' + words(NUMS) + ') с половиной$', 'u').exec(said); return m ? minutesOf(m[1] + ' с половиной часов') : 0; };
  function sleptFor(raw) {
    // «Часов шесть поспал», «семь часов спал» — как «поспал часов шесть».
    const q = raw.replace(/ (?:не )?выспал(?:ся|ась)$/u, '').replace(new RegExp('^(' + FILL + ')((?:(?:где-то|примерно|около|всего|почти) )*(?:(?:часов|часа) )?\\S+(?: с половиной)?(?: (?:час(?:а|ов)?))?(?: \\S+ минут)?) ((?:про|по)?спал[аи]?)$', 'u'), (all, head, much, verb) => minutesOf(much.replace(/^(?:(?:где-то|примерно|около|всего|почти) )*(?:(?:часов|часа) )?/u, '').replace(/^(\S+)$/u, '$1 часов')) && /час/.test(much) ? head + verb + ' ' + much : all);
    const m = SLEPT.exec(q);
    if (!m || /(?:^| )(?:назад|через|до|после|с(?! половиной)|из|раз|раза|как|плохо|хорошо)(?: |$)/.test(m[2])) return null;
    const min = minutesOf(m[2]) || asClock(m[2]) || (/^(?:.*\s)?час(?:ов|а)\s/.test(q.slice(0, q.length - m[2].length)) ? minutesOf(m[2] + ' часов') : 0);
    if (!min || min > 1200) return null;
    const nap = /(?:^| )днем(?= |$)/.test(q) || /дрем/.test(m[1]) || (m[1].startsWith('по') && min <= 150);
    return {kind:nap ? 'nap_for' : 'slept_for', min, lasts:m[2], how:new RegExp('(?:^| )' + HOW_SLEPT + '(?= |$)', 'u').test(q), day:/(?:^| )вчера(?= |$)/.test(q) ? 'yesterday' : null};
  }
  // «Сон 7 часов»: своя шкала или счётчик «Сон» главнее — это проверяет запись.
  function sleepNoun(q) {
    const m = /^(?:(?:сегодня|ночью|мой|ночной|вчера) )*(?:сон|сна)(?: был[ао]?)?(?: (?:где-то|примерно|около|всего|почти))* (.+)$/u.exec(q), min = m ? minutesOf(m[1]) || asClock(m[1]) : 0;
    return min && min <= 1200 ? {kind:'slept_for', min, lasts:m[1], day:/(?:^| )вчера(?= |$)/.test(q) ? 'yesterday' : null, noun:true} : null;
  }
  const NUMS = {пол:.5, полтора:1.5, один:1, одну:1, два:2, две:2, три:3, четыре:4, пять:5, шесть:6, семь:7, восемь:8, девять:9, десять:10, одиннадцать:11, двенадцать:12,
    пятнадцать:15, двадцать:20, 'двадцать пять':25, тридцать:30, 'тридцать пять':35, сорок:40, 'сорок пять':45, пятьдесят:50};
  function minutesOf(text) {
    const t = low(text).replace(/(\d),(\d)/g, '$1.$2'), n = x => x == null ? 1 : NUMS[x] ?? +x, N = '(\\d+(?:\\.\\d+)?|' + words(NUMS) + ')';
    if (/^полчас(?:а|ика)$/.test(t)) return 30;
    let m = new RegExp('^(?:' + N + '\\s+)?(?:с половиной\\s+)?час(?:а|ов|ок|ик|ика|иков)?(?:\\s+(?:и\\s+)?(?:' + N + '(?:\\s*мин(?:ут[ыу]?)?)?|(с половиной)))?$', 'u').exec(t);   // «час двадцать»
    if (m) return Math.round((n(m[1]) + (/с половиной/.test(t) ? .5 : 0)) * 60 + (m[2] ? n(m[2]) : 0));
    m = new RegExp('^' + N + '\\s*мин(?:ут[ыу]?)?$', 'u').exec(t);
    return m ? Math.round(n(m[1])) : 0;
  }
  /* Оговорка в числе: «работал два часа, нет, три» — три часа, «выпил два кофе, точнее три» — три. Возвращает поправленную фразу или null. */
  const SO_MANY = '(?:\\d+(?:[.,]\\d+)?|' + words(NUMS) + ')', UNIT = '(?:час(?:а|ов)?|минут(?:а|у|ы)?)';
  const AMENDED = new RegExp('^(.+?)[\\s,;…]+(?:(?:ой|хотя|а)[\\s,]+)*(?:нет|точнее|вернее|то есть|ой)[\\s,]+(?:(?:все-таки|всего|скорее|наверное)\\s+)*(' + SO_MANY + '(?:\\s+с половиной)?)?\\s*(' + UNIT + ')?$', 'u');
  function amend(raw) {
    const m = AMENDED.exec(bare(raw));
    if (!m || !(m[2] || m[3])) return null;
    const time = new RegExp('(?:(?<![а-я\\d])' + SO_MANY + '(?:\\s+с половиной)?\\s+)?(?<![а-я])(' + UNIT + ')(?![а-я])(?:\\s+с половиной)?', 'u'), many = new RegExp('(?<![а-я\\d])' + SO_MANY + '(?![а-я\\d])', 'u');
    if (time.test(m[1])) return m[1].replace(time, (_, unit) => ((m[2] || '') + ' ' + (m[2] === 'полтора' ? 'часа' : m[3] || unit)).trim());
    return m[2] && !m[3] && many.test(m[1]) ? m[1].replace(many, m[2]) : null;
  }

  /* ═════ «10 минут назад», «только что» ═════
     Это время: сейчас минус названное. Слова оставались в названии («Не нашёл подходящий тег»), запись рядом с ними пропадала молча,
     а «закончил работать полчаса назад» прибавляло полчаса работы. Дальше «в 19:20» понимают те же правила, что и время на часах,
     в дневник идут слова человека (25.12.2026).
     now — «ЧЧ:ММ». day({before — начало фразы, here — начало её части, word — «час назад», part — часть фразы без этих слов, said — с ними, many — «назад» названо не один раз}):
     '' — день и так сегодняшний, «сегодня » — слово нужно, null — часть не трогать, FIRST — другой день назван раньше, в своей части:
     «вчера работал 8 часов, сейчас выпил кофе» — это «выпил кофе, вчера работал 8 часов», у каждой части свой день. */
  const OF_MANY = {полутора:1.5, двух:2, трех:3, четырех:4, пяти:5, шести:6, семи:7, восьми:8, девяти:9, десяти:10, пятнадцати:15, двадцати:20, тридцати:30, сорока:40, пару:2, пара:2};
  const SPAN_N = '(?:\\d{1,3}(?:[.,]\\d)?|' + words({...NUMS, ...OF_MANY}).replace(/е/g, '[её]') + ')', SPAN_NN = SPAN_N + '(?:\\s*[-–—]\\s*' + SPAN_N + ')?';
  const SPAN_H = 'час(?:а|ов|ика?|иков)?', SPAN_M = 'мин(?:ут(?:[аыу]|к[уаи]|очк[уаи]|ок)?)?';
  const SPAN = 'полчас(?:а|ика)|час[-–](?:два|полтора|другой)|несколько\\s+час(?:ов|иков)|(?:' + SPAN_NN + '\\s+(?:с\\s+половиной\\s+)?)?' + SPAN_H + '(?:\\s+(?:с\\s+половиной|(?:и\\s+)?' + SPAN_NN + '(?:\\s+' + SPAN_M + ')?))?|(?:(?:' + SPAN_NN + '|несколько)\\s+)?' + SPAN_M + '(?:\\s+' + SPAN_NN + ')?';
  const AGO = new RegExp('(?<![а-яё\\d])(?:(?:где-то|примерно|приблизительно|буквально|может(?:\\s+быть)?|наверное?|почти|уже|вот|ровно|всего|как\\s+раз|с|около|порядка|(?:чуть\\s+|немного\\s+)?(?:больше|меньше|более|менее)(?:\\s+чем)?)\\s+)*(' + SPAN + ')\\s+(?:тому\\s+)?назад(?![а-яё])', 'giu');
  const JUST = /(?<![а-яё])(?:(?:вот|буквально|прямо|совсем|как\s+раз)\s+)*(?:только(?:\s+|-)что|только-только)(?![а-яё])/iu, NOW_SAID = /(?<![а-яё])(?:сейчас|щас)(?![а-яё])/iu;
  // «Верни то, что я только что удалил», «я же только что сказал» — о разговоре с ботом, а не о деле.
  const OF_TALK = /(?<![а-яё])(?:ты|вы|бот)\s+(?:(?:же|уже|это)\s+)*только(?:\s+|-)что|(?<![а-яё])[а-яё]*(?:сказал|говорил|писал|диктовал|метил|спросил|спрашивал|ответил|добавил|удалил|ст[её]р|убрал|создал|исправил|поправил|изменил|поменял|назвал|внес|вв[её]л|перен[её]с|отменил)(?:а|и)?(?![а-яё])/iu;
  const NOT_DEED = /^(?:(?:а|и|ну|так)[\s,]+)*(?:что|сколько|когда|где|кто|как(?:ой|ая|ое|ие)?|почему|зачем|покажи|найди|прочитай|расскажи|удали|сотри|убери|верни|отмени|добавь|прибавь|отметь|поставь)(?![а-яё])/iu;
  const FIRST = '\u0001', CLAUSE = /\s*[,;.!]+(?=\s|$)\s*(?:(?:а|и|но|потом)\s+)?|(?:^|\s+)(?:а|но)\s+|\s+и\s+(?=\u0001)/u;
  const NO_MARK = /^(?:(?:я|мы)\s+)?(?:(?:(?:за|о)кончил|начал)[аи]?|с|со|из)(?![а-яё])[^,;.!?]*$/iu;   // «только что закончил работать»: записывать нечего, вопрос о дневнике
  const UP_OR_DOWN = /(?<![а-яё])(?:проснул(?:ся|ась)|встал[аи]?|поднял(?:ся|ась)|л[её]г|легла|уснул[аи]?|заснул[аи]?)(?=\s*(?:$|[,;.!…]|(?:и|а|но)\s))/iu;
  function spanOf(text) {
    let t = low(text).replace(new RegExp('(' + SPAN_N + ')\\s*[-–—]\\s*' + SPAN_N, 'u'), '$1');   // «минут 10–15»
    if (/^несколько/u.test(t)) return /мин/u.test(t) ? 5 : 0;   // «несколько часов назад» — времени нет
    if (/^час[-–]/u.test(t)) return 60;
    t = t.replace(new RegExp('(?<![а-я])(?:' + words(OF_MANY) + ')(?![а-я])', 'gu'), w => OF_MANY[w]).replace(/минут(?:ок|(?:к|очк)[уаи])/u, 'минут')
      .replace(new RegExp('^(часа|часов|мин(?:ут)?) (' + SPAN_N + ')( с половиной)?$', 'u'), '$2$3 $1');   // «минут десять», «часа два»
    return /^мин/u.test(t) ? 1 : minutesOf(t);
  }
  function ago(raw, now, day = () => '') {
    let text = String(raw == null ? '' : raw);
    if (!/назад|только|сейчас|щас/iu.test(text) || /\?\s*$/u.test(text) || asks(text) || NOT_DEED.test(text)) return text;
    const many = (text.match(AGO) || []).length > 1, on = (all, at, t) => {
      const before = t.slice(0, at), left = /\sи\s+$/iu.test(before) ? '' : before.split(CLAUSE).at(-1), right = t.slice(at + all.length).split(CLAUSE)[0];
      return {before, here:left, word:all, part:left + ' ' + right, said:left + all + right, many};
    };
    text = text.replace(AGO, (all, span, at, t) => {
      const min = spanOf(span), left = mins(now) - min, clock = left => 'в ' + two(Math.floor(left / 60)) + ':' + two(left % 60);
      if (!min || left < -1440) return all;
      const said = day(on(all, at, t));
      return said === null ? all : left < 0 ? 'вчера ' + clock(left + 1440) : said + clock(left);
    });
    if (!OF_TALK.test(text)) text = text.replace(JUST, (all, at, t) => {
      const place = on(all, at, t), said = NO_MARK.test((place.before + ' ' + t.slice(at + all.length)).trim()) ? null : day(place);
      return said === null ? all : said + (UP_OR_DOWN.test(place.part) ? 'в ' + now : '');
    });
    text = text.replace(NOW_SAID, (all, at, t) => day(on(all, at, t)) || all);
    if (text.includes(FIRST)) {
      const parts = text.split(CLAUSE).filter(p => p.trim()), at = parts.findIndex(p => p.includes(FIRST));   // «вчера гулял, час назад выпил кофе, тревога слегка»: тревога тоже сегодня
      text = [...parts.slice(at), ...parts.slice(0, at)].join(', ').replaceAll(FIRST, '');
    }
    return text === String(raw) ? text : text.replace(/^[\s,]+|(?<=[а-яё])\s*,\s*$/giu, '').replace(/\s+(?=[,.!]|$)|(?<=\s)\s+/gu, '');
  }

  /* ═════ Дело другими словами ═════
     «Пью кофе», «выпил две таблетки», «выпил кофе с таблеткой», «забыл принять таблетку», «ложусь спать» не узнавали своей отметки и уходили в дневник,
     а «иду работать» рядом с делом предлагалось новой отметкой (диктовки, 28.12.2026).
     plainly возвращает {text, pills}: ту же фразу словами, которые правила уже знают, и названо ли, сколько таблеток, — тег этого не хранит.
     own(часть) — есть ли у человека такая отметка, place(часть) — назван ли его раздел, now — «ЧЧ:ММ», today — пишем за сегодня. Менять нечего — text прежний. */
  const PIECES = /(\s*[;.!…]+(?=\s|$)\s*|\s*,(?!\d)\s*(?:(?:а|и|но|потом|затем)\s+)?|\s+(?:и|а|но)\s+)/iu;
  const TOOK = '(?:выпил|принял|пил|принимал|проглотил)[аи]?', PILL = '(?:таблетк[ауи]|таблеток|таблеточк[ауи]|пол-?таблетки|лекарств[оа]|препарат)';
  const PILL_ONE = /^(?:1|один|одну|одна|сво[юеи]|мо[юеи]|последн(?:юю|яя|ее)|перв(?:ую|ое)|очередн(?:ую|ое)|эт[уои]|нужн(?:ую|ое))$/u;
  const PILL_MANY = /^(?:[2-4]|дв[ае]|три|четыре|пару|полторы|половин(?:у|к[уи])|четверть|обе|еще|втор(?:ую|ое)|треть(?:ю|е)|четверт(?:ую|ое))$/u;
  const PILL_BESIDE = /^(?:я|уже|только|вот|ну|наконец|сегодня|вчера|позавчера|утром|днем|вечером|ночью|сразу|сейчас|за|после|до|перед|в|на|завтрак(?:а|ом)?|обед(?:а|ом)?|ужин(?:а|ом)?)$/u;
  const BY_MEAL = /(?<=^|\s)(?:(?:сразу\s+)?(?:после|до|перед|во\s+время|с)\s+ед(?:ы|ой)|натощак|на\s+(?:голодный|пустой|полный|сытый)\s+желудок)(?=\s|$)/giu;
  const BY_BED = /(?<=^|\s)(?:перед\s+(?:самым\s+)?сном|до\s+сна|на\s+ночь)(?=\s|$)/giu;
  const CLOCK_AT = /(?<=^|\s)(?:(?:где-то|примерно)\s+)?(?:в|во|около|к)\s+\d{1,2}(?:[:.]\d\d)?(?:\s+(?:час(?:а|ов)?|утра|дня|вечера|ночи))?(?=\s|$)/giu;
  const SIP = '(?:кофе|капучино|латте|эспрессо|американо|раф|какао|матч[ау]|цикорий|ча[йя]|чаек|чайку|сок|компот|морс|кефир|молоко|кол[ау]|квас|лимонад|кисель|энергетик|смузи)';
  const SIP_WITH = {кофе:'кофе', капучино:'капучино', латте:'латте', какао:'какао', чаем:'чай', соком:'сок', компотом:'компот', морсом:'морс', кефиром:'кефир', молоком:'молоко', водой:null, водичкой:null};
  const TOOK_IN = new RegExp('(?:^|\\s)' + TOOK + '(?=\\s|$)', 'iu');
  const DRANK_WITH_PILL = new RegExp('^(.*?(?:^|\\s))(' + TOOK + ')\\s+(\\S+(?:\\s+\\S+){0,2}?)\\s+с\\s+(?:таблетк(?:ой|ами)|таблеточк(?:ой|ами)|лекарств(?:ом|ами))(?=\\s|$)(.*)$', 'iu');
  const PILL_WITH_DRINK = new RegExp('^(.*?' + TOOK + '.*?\\s' + PILL + ')\\s+(?:и\\s+)?(?:со?|запи(?:л|ла|л[аи]?\\s+его))\\s+(?:стаканом\\s+|чашкой\\s+)?(' + words(SIP_WITH) + ')$', 'iu');
  const WASHED = new RegExp('^((?:\\S+\\s+)??)запил[аи]?\\s+((?:\\S+\\s+)??' + PILL + ')\\s+(' + words(SIP_WITH) + ')$', 'iu'), WASHED_AFTER = new RegExp('^(?:(?:и|потом|сразу)\\s+)*запил[аи]?\\s+(?:(?:ее|его|их)\\s+)?(' + words(SIP_WITH) + ')$', 'iu');
  // «Пью кофе каждый день», «пью кофе третий год» — привычка, а не чашка.
  const DRINKING = /^((?:(?:я|сейчас|щас|а|ну|вот|уже|опять|снова|сижу)\s+)*)(?:пью|попиваю|допиваю)\s+(.+)$/iu;
  const HABIT = /(?:^| )(?:кажд\S+|обычно|всегда|часто|реже|редко|чаще|много|мало|больше|меньше|иногда|только|без|не|по|раза?|день|дня|дней|недел\S*|месяц\S*|год\S*|лет|если|когда|чтобы|потому|вместо|или)(?: |$)/u;
  const SIPS = new RegExp('^(?:(?:перв(?:ый|ую)|втор(?:ой|ую)|трет(?:ий|ью)|четверт(?:ый|ую)|еще|один|одну|сво[йю]|утренн(?:ий|юю)|вечерн(?:ий|юю)|горяч(?:ий|ее)|зелен(?:ый|ого)|черн(?:ый|ого)|чашк[уи]|чашечк[уи]|кружк[уи]|стакан|стаканчик) )*' + SIP + '(?= |$)', 'u');
  const FORGOT = /^((?:(?:я|сегодня|вчера|утром|днем|днём|вечером|опять|снова|совсем|чуть|ой|блин)\s+)*)забыл[аи]?\s+([а-яё]{2,}ть(?:ся)?)(?:\s+(.+))?$/iu, OF_NOTES = /^(?:отме|запис|запиш|сказ|напис|добав|внес|указ|постав|продикт|упомян|зафикс|включ|выключ|спрос|узна|купить|сообщ)/u;
  const LACKS = {тревоги:'тревога', тревожности:'тревожность', сонливости:'сонливость'}, NONE_OF = new RegExp('^(?:(?:сегодня|сейчас|вообще|совсем|больше) )*(?:(' + words(LACKS) + ')(?: (?:совсем|вообще|больше|сегодня))* нет|нет (?:совсем )?(' + words(LACKS) + '))$', 'u');
  const THERE_IS = /^(?:есть ((?!(?:хочу|хочется|буду|надо|нужно|пора|не)(?: |$))[а-я-]+(?: [а-я-]+)?)|((?!(?:хочу|хочется|буду|надо|нужно|пора|не|иду|пошел|пошла|сел[аи]?|начал[аи]?|силы|время)(?: |$))[а-я-]+(?: [а-я-]+)?) есть)$/u;
  const GOING = /^(?:(?:а|и|я|потом|сейчас|щас|теперь|уже|скоро) )*(?:иду|сажусь|еду|начинаю|пойду|поеду|сяду|выхожу|бегу|приступаю|отправляюсь)(?: \S+){1,4}$/u;
  // «Ложусь спать», «всё, я спать», «лёг» без часа поздно вечером или ночью — отбой сейчас. Днём это сон среди дня, о нём прежние правила.
  const TO_BED = /^(?:(?:все|ну|ладно|так|а|и|я|уже|наконец|теперь|сейчас|щас|ок|окей|короче|вот|пора) )*(?:(?:ложусь|лег|легла|лягу|укладываюсь|улегся|улеглась)(?: (?:уже|сейчас|спать|в (?:кровать|постель)))*|(?:(?:иду|пошел|пошла|пойду|ушел|ушла|отправляюсь) )?(?:уже )?(?:спать|в (?:кровать|постель)|на боковую)|отбой)$/u;
  const IS_LATE = now => now >= '19:00' || now < '05:00';
  // Лекарство рядом со словами, которые его не называют: «две таблетки», «последнюю», «после еды». Названо другое («от головы», «все») — null.
  function pillOnly(part, now, place) {
    let q = ' ' + part.trim() + ' ', many = false, took = 0, pills = 0;
    q = q.replace(BY_MEAL, ' ');
    if ((now >= '17:00' || now < '05:00') && !place(part)) q = q.replace(BY_BED, ' ');
    const clocks = [], out = [];
    q = q.replace(CLOCK_AT, m => { clocks.push(m.trim()); return ' \u0002 '; });
    for (const w of q.trim().split(/\s+/)) {
      const x = low(w).replace(/[^а-я\d-]/gu, '');
      if (w === '\u0002') out.push(clocks.shift());
      else if (new RegExp('^' + TOOK + '$', 'u').test(x)) { took++; out.push(w); }
      else if (new RegExp('^' + PILL + '$', 'u').test(x)) { pills++; if (/^пол/u.test(x)) many = true; out.push(/^(?:таблеточк|пол)/u.test(x) ? 'таблетку' : x === 'таблеток' ? 'таблетки' : w); }
      else if (PILL_MANY.test(x)) many = true;
      else if (PILL_BESIDE.test(x)) out.push(w);
      else if (!PILL_ONE.test(x)) return null;
    }
    return took < 2 && pills === 1 ? {text:out.join(' '), took:took === 1, many} : null;
  }
  function plainly(raw, {now, own, place = () => false, today = true}) {
    const text = String(raw == null ? '' : raw), same = {text, pills:false};
    if (!/[а-яё]/iu.test(text) || /\?/u.test(text) || asks(text) || NOT_DEED.test(text)) return same;
    const cut = text.split(PIECES), list = [];
    for (let i = 0; i < cut.length; i += 2) if (cut[i].trim()) list.push({sep:i ? cut[i - 1] : '', part:cut[i], tail:cut[i + 1] || ''});
    if (!list.length || list.length > 12) return same;
    const alone = list.length === 1, q = list.map(x => flat(x.part)), asleep = q.some(x => new RegExp('(?:^| )' + UP_DOWN + E, 'u').test(x) && !TO_BED.test(x));
    const mine = list.map(x => own(x.part));
    let took = false, pills = false, dosed = false;
    const verb = part => (/(?:^|\s)((?:выпил|принял)[аи]?)(?=\s|$)/iu.exec(part) || [])[1] || 'выпил';
    list.forEach((x, i) => {
      const part = x.part.trim(), before = took;
      let m;
      took = false;
      if (today && IS_LATE(now) && TO_BED.test(q[i]) && !mine[i]) { if (!asleep) x.to = 'лёг в ' + now; else if (!alone) x.to = ''; return; }
      const pill = pillOnly(part, now, place);
      if (pill) {
        took = dosed = true;
        x.to = pill.took ? pill.text : before || !alone && list.some((y, n) => n !== i && mine[n]) ? 'выпил ' + pill.text.replace(/^таблетка$/iu, 'таблетку') : null;
        if (x.to && pill.many) pills = true;
        return;
      }
      if ((m = DRANK_WITH_PILL.exec(part))) { took = dosed = true; const cup = m[2] + ' ' + m[3]; x.to = m[1] + (own(cup) ? cup + ', ' + m[2] : m[2]) + ' таблетку' + m[4]; return; }
      if ((m = PILL_WITH_DRINK.exec(part)) || (m = WASHED.exec(part))) {
        const cup = SIP_WITH[low(m[m.length - 1])], dose = pillOnly(m.length > 3 ? m[1] + 'выпил ' + m[2] : m[1], now, place);
        if (dose) { took = dosed = true; if (dose.many) pills = true; x.to = dose.text + (cup && own('выпил ' + cup) ? ', выпил ' + cup : ''); return; }
      }
      if (dosed && (m = WASHED_AFTER.exec(part))) { const cup = SIP_WITH[low(m[1])]; x.to = cup && own('выпил ' + cup) ? 'выпил ' + cup : ''; return; }
      if ((m = FORGOT.exec(part)) && !OF_NOTES.test(low(m[2]))) {
        const dose = /^(?:выпить|принять|попить|пить|принимать)$/iu.test(m[2]) && m[3] && pillOnly(m[3], now, place), not = m[1] + didIt(low(m[2])) + (m[3] ? ' ' + m[3] : '');
        if (dose && !dose.took) x.to = m[1] + 'забыл ' + (/^прин/iu.test(m[2]) ? 'принять ' : 'выпить ') + dose.text;
        else if (own(not)) x.to = m[1] + 'не ' + not.slice(m[1].length);
        return;
      }
      if ((m = DRINKING.exec(part)) && !HABIT.test(low(m[2]))) {
        const dose = pillOnly(m[2], now, place), nowSaid = /(?:сейчас|щас)/iu.test(m[1]);
        if (SIPS.test(low(m[2]))) { x.to = m[1] + 'выпил ' + m[2]; x.fresh = took = true; }
        else if (dose && !dose.took && (nowSaid || /^таблетк[ау]$/iu.test(dose.text))) { x.to = m[1] + 'выпил ' + dose.text; x.fresh = took = dosed = true; if (dose.many) pills = true; }
        return;
      }
      took = TOOK_IN.test(part);
      if (alone) return;
      if ((m = NONE_OF.exec(q[i]))) x.to = LACKS[m[1] || m[2]] + ' нет';
      else if ((m = THERE_IS.exec(q[i]))) x.to = m[1] || m[2];
      else if (!mine[i] && GOING.test(q[i]) && list.some((y, n) => n !== i && (mine[n] || y.to))) x.to = '';
    });
    // «Пью кофе и не могу уснуть» — жалоба, а не чашка: рядом должны стоять другие дела человека.
    if (!alone && list.some((x, i) => !x.fresh && x.to == null && !mine[i])) for (const x of list) if (x.fresh) x.to = null;
    if (!list.some(x => x.to != null && x.to !== x.part.trim())) return same;
    const left = list.filter(x => x.to !== '');
    if (!left.length) return same;
    return {text:left.map((x, i) => (i ? x.sep || ', ' : '') + (x.to ?? x.part)).join('') + (left.at(-1) === list.at(-1) ? list.at(-1).tail : ''), pills:pills && list.some(x => x.to)};
  }

  /* ═════ Не сегодняшнее и не своё ═════
     «Планирую работать 8 часов», «в прошлом году работал по 12», «каждый день работаю 8 часов» прибавлялись к сегодняшнему счётчику,
     «раньше тревога была 5» и «у мамы тревога 5» спрашивали сегодняшнюю оценку (проверка карты ситуаций, 23.12.2026).
     aside(фраза) — чья это отметка и о каком времени: 'plan' — ещё не сделано, 'past' — было когда-то или бывает обычно,
     'other' — другой человек, null — рассказ о себе и о сегодня. before — ответ о прошлой части той же фразы. */
  const AT_FIRST = '^(?:(?:я|мы|мне|нам|а|и|но|ну|вот|кстати|вообще|сегодня|сейчас|утром|днем|вечером|ночью|потом|затем|позже|еще|опять|снова|тоже|теперь|весь день|после (?:обеда|работы|ужина|завтрака)|(?:на|в) выходн(?:ых|ые)) )*';
  // Прошедшее время глагола: «работал», «гуляла». «Был», «стала» — не дело: «у мамы была тревога».
  const DID_IT = '(?!(?:был[аои]?|стал[аои]?|начал\\S*|или|если|дела|мало|сила|силы|школа|зал|стол)(?: |$))[а-я]{2,}(?:л|ла|ли|лся|лась|лись)(?= |$)';
  // «Пришлось», «смог», «удалось поработать» — сделано, их здесь нет.
  const TO_DO = new RegExp(AT_FIRST + '(?:планирую|планируем|собираюсь|собираемся|собирал(?:ся|ась|ись)|намерен[аы]?|буду|будем|хочу|хотим|хотел[аи]?|хочется|хотелось|надо|нужно|необходимо|придется|предстоит|долж(?:ен|на|ны)|обязан[аы]?|могу|можем|попробую|постараюсь|думаю|осталось)((?: \\S+){0,6}?) ([а-я]{2,}(?:ть|ться|ти|тись|чь|чься))(?= |$)', 'u');
  // Просьба боту («хочу отметить: работал 8 часов»), число и состояние — не план.
  const TO_BOT = /ость$|^(?:пять|шесть|семь|восемь|девять|десять|\S+дцать|ночь|мать|дочь|часть|опять|быть|стать|есть|пить|спать|плакать|жить|курить|бросить|похудеть)$|^(?:запис|запиш|отме[тч]|помет|добав|прибав|убав|постав|став|выстав|простав|внес|занес|ввес|созда|завес|завод|удал|убра|убир|стер|исправ|поправ|измен|поменя|менят|смен|замен|перенес|переимен|назва|настро|посмотр|глян|увид|узна|поня|сравн|показ|спрос|сказ|рассказ|поговор|сохран|верн|отмен|откры|закры|найт|включ|выключ|отключ|скры|вест|следит|отслеж|счита|посчита|подсчита|сброс|очист|напомн|вспомн|уточн|сообщ|скача|выгруз|отправ|зна)/;
  const LONG_AGO = new RegExp('(?:^| )(?:(?:в|на) (?:поза)?прошл(?:ом|ой|ые|ых) (?:году|годы|годах|месяце|работе)|когда-то|в (?:детстве|юности|молодости|школе|универе|университете|институте|армии|студенчестве)|на старой работе|(?:\\S+ )?(?:год|года|лет|полгода|месяц|месяца|месяцев) (?:тому )?назад|в (?:19|20)\\d\\d(?: году)?|(?:прошл(?:ым|ой) )?(?:летом|осенью|весной|зимой))(?= |$)|^(?:(?:я|а|и|но|ну|вот|да|вообще|у меня) )*раньше (?!обычного|чем|времени|срока|всех|на |лег|встал|проснул)|(?:^| )раньше (?:я|у меня|был[аои]?|всегда)(?= |$)', 'u');
  const EACH = '(?:кажд(?:ый|ую|ое|ые) (?:день|будний день|вечер|утро|ночь|неделю|выходные|понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье)|по (?:будням|выходным|утрам|вечерам|ночам|понедельникам|вторникам|средам|четвергам|пятницам|субботам|воскресеньям)|ежедневно)';
  const USUALLY = new RegExp('(?<!(?:^| )как )(?<=^| )(?:обычно|как правило|в среднем|иногда|бывает|бывало|' + EACH + ')(?= |$)', 'u');
  const KIN = 'мам(?:а|очка|уля)|мать|пап(?:а|очка|уля)|отец|муж|жена|супруга?|сын(?:ок|ишка|уля)?|доч(?:ь|ка|енька)|брат(?:ик|ишка)?|сестр(?:а|енка|ичка)|друг|подруга|бабушка|бабуля|дедушка|дед|тет(?:я|ка)|дядя|племянни(?:к|ца)|внук|внучка|парень|девушка|ребенок|дети|малыш|сосед(?:ка)?|коллега|начальни(?:к|ца)|шеф|родители|друзья|свекровь|теща|тесть|свекор|зять|невестка';
  const KIN_OF = 'мам(?:ы|очки|ули)|матери|пап(?:ы|очки|ули)|отца|мужа|жены|супруг[аи]|сын(?:а|ишки|ули)|доч(?:ери|ки|еньки)|брат(?:а|ика|ишки)|сестр(?:ы|енки|ички)|друга|подруги|бабушки|бабули|дедушки|деда|тет(?:и|ки)|дяди|племянни(?:ка|цы)|внука|внучки|парня|девушки|ребенка|детей|малыша|сосед(?:а|ки)|коллеги|начальни(?:ка|цы)|шефа|родителей|друзей|свекрови|тещи|тестя|свекра|зятя|невестки';
  const WHOSE = '(?:(?:мо(?:й|я|и|его|ей|их)|наш(?:а|и|его|ей|их)?|младш\\S+|старш\\S+) )*', THEIR_DAY = '(?:(?:тоже|сегодня|вчера|опять|уже|только что|утром|днем|вечером|еще|там) )*';
  // «У мамы пил кофе» — это о себе: дело сделано в гостях.
  const THEIRS = new RegExp('^(?:(?:а|и|но|ну|вот|сегодня|вчера|сейчас|утром|днем|вечером|опять|еще) )*(?:у ' + WHOSE + '(?:' + KIN_OF + ') (?!(?:.* )?' + DID_IT + ')\\S|' + WHOSE + '(?:' + KIN + ') ' + WHOSE + THEIR_DAY + DID_IT + ')', 'u');
  const ME_TOO = /(?:^| )(?:я|меня|мне|мной|мною|мы|нас|нам|нами)(?: |$)/;
  /* Чужой сон (28.12.2026): «ребёнок проснулся в 9», «муж лёг в час», «Маша встала в 8» вставали подъёмом и отбоем самого человека. Кто спал, сказано прямо
     перед глаголом, и дальше речь о нём же, пока не названо «я»: «сын уснул в девять, проснулся в семь». Имён, похожих на обычные слова
     («Роман», «Вера»), в списке нет. */
  const PETS = 'кот|кошка|котенок|собака|пес|щенок', NAMES = 'саша|александр|паша|павел|миша|михаил|дима|дмитрий|вова|владимир|леша|алексей|сережа|сергей|андрей|антон|артем|макс|максим|никита|ваня|иван|петя|петр|коля|николай|олег|игорь|илья|кирилл|костя|денис|женя|евгений|рома|юра|юрий|гриша|егор|федя|федор|тимофей|тимур|матвей|марк|стас|вадим|витя|виктор|толя|боря|борис|гоша|даня|даниил|глеб|арсений|руслан|ярослав|степа|степан|сеня|семен|лева|леня|вася|василий|артур|маша|мария|даша|дарья|катя|екатерина|аня|анна|настя|анастасия|лена|елена|оля|ольга|таня|татьяна|наташа|наталья|ира|ирина|юля|юлия|света|светлана|ксюша|ксения|полина|соня|софия|софья|алиса|вика|виктория|лиза|елизавета|алина|арина|марина|кристина|диана|карина|галя|галина|люда|люба|надя|нина|варя|варвара|ева|яна|кира|милана|василиса|ульяна|вероника|валя|инна|алла|жанна|лариса|оксана|тамара';
  const THEIR_SLEEP = new RegExp('^' + FILL + '(?:у (?:меня|нас) )?' + WHOSE + '(?:' + KIN + '|' + PETS + '|' + NAMES + ') ' + WHOSE + '(?:(?!(?:я|меня) )(?:' + FILL_WORDS + '|тоже|еще|там) )*(?<verb>' + UP_DOWN + ')' + E, 'u'), SLEEPS = new RegExp('(?:^| )' + UP_DOWN + E, 'u');
  const PET_SLEEP = new RegExp('^' + FILL + WHOSE + '(?:' + PETS + ') ', 'u'), other = raw => PET_SLEEP.test(bare(raw)) ? SAY.pet : SAY.someone;
  const theirSleep = q => { const m = THEIR_SLEEP.exec(q); return m && {verb:m.groups.verb, at:q.slice(m[0].length).trim()}; };
  /* Части фразы о сне: какие режутся на глаголы, а какие целиком о другом (theirs). «Ребёнок проснулся в 9, а я в 7» — подъём в семь,
     «проснулся в 6 и я вместе с ним» — в шесть. */
  function whoSlept(clauses) {
    const theirs = new Set(), cut = new RegExp(VERBS.source.replace(/е/g, '[её]'), 'giu');
    let away = null, last = null;
    const parts = clauses.flatMap(c => theirSleep(bare(c)) ? c.split(/(?<!\s(?:а|но|и))\s+(?=(?:(?:а|но|и)\s+)?я\s)/iu) : [c]).flatMap(c => {
      const q = bare(c), was = away;
      away = aside(c, away);
      if (away === 'other') { theirs.add(c); last = theirSleep(q) || last; return [c]; }
      const me = was === 'other' && last && /^(?:(?:а|и|но) )?я (?:(тоже|(?:вместе )?с (?:ним|ней|ними))|(.+))$/u.exec(q), at = me && (me[1] ? last.at : me[2]);
      const said = at && (new RegExp('^(?:' + BED + '|' + NAP + ')$', 'u').test(last.verb) ? 'отбой ' : /^просн/.test(last.verb) ? 'проснулся ' : 'подъем ') + at;
      return said && SAID.test(said) ? [said] : c.split(cut);
    });
    return {parts, theirs};
  }
  const DID_ANY = new RegExp('(?:^| )' + DID_IT, 'u'), DO_ANY = /(?:^| )[а-я]{2,}(?:ть|ться|ти|тись|чь|чься)(?= |$)/u;
  function aside(raw, before = null) {
    const q = flat(raw);
    if (!q) return before;
    if (THEIRS.test(q) && !ME_TOO.test(q)) return 'other';
    const their = THEIR_SLEEP.exec(q);
    if (their ? !ME_TOO.test(q.slice(their[0].length)) : before === 'other' && SLEEPS.test(q) && !ME_TOO.test(q)) return 'other';
    if (LONG_AGO.test(q) || USUALLY.test(q)) return 'past';
    const todo = TO_DO.exec(q);
    if (todo && !DID_ANY.test(todo[1]) && !TO_BOT.test(todo[2])) return 'plan';
    // «Раньше работал по 12 часов, гулял по часу»: время то же, пока не сказано другое. «Планирую поработать, потом погулять» — тоже план.
    if (!before || before === 'other' || /(?:^| )(?:сегодня|сейчас|теперь|вчера|уже|только что)(?: |$)/.test(q)) return null;
    return (before === 'past' ? DID_ANY : DO_ANY).test(q) ? before : null;
  }

  /* «Выпил кофе» — «ой, это был чай», «это не кофе, а чай»: кофе оставался, а слова шли в дневник (23.12.2026).
     Возвращает {now, was, sure}: что было на самом деле, что названо ошибкой и ясно ли, что это поправка («это был тяжёлый день» — не ясно);
     null — это не поправка. */
  const SORRY = '(?:(?:ой|нет|не|а|ну|блин|стоп|погоди|подожди|упс|ошибка|ошибочка|(?:я )?(?:ошибся|ошиблась|оговорился|оговорилась|перепутала?)|не так|не то|точнее|вернее|извини|прости|хотя) )';
  const THING = '(?!не |а )\\S+(?: (?!не |а )\\S+){0,2}';
  const WRONG_THING = [
    new RegExp('^' + SORRY + '*(?:это )?(?:был[аои]? )?не (?<was>' + THING + ') а (?<now>' + THING + ')$', 'u'),
    new RegExp('^' + SORRY + '*(?:это )?(?:был[аои]? )?(?<now>' + THING + ') а не (?<was>' + THING + ')$', 'u'),
    new RegExp('^(?<sorry>' + SORRY + ')*это был[аои]? (?<now>' + THING + ')$', 'u'),
    new RegExp('^' + SORRY + '+это (?<now>' + THING + ')$', 'u')
  ];
  // «Выпил кофе» — «нет, чай»: названо другое питьё. Остальное после «нет» — не поправка («нет, спасибо», «нет, потом»).
  const DRINK = /^(?:(?:просто|обычн\S+|зелен\S+|черн\S+|травян\S+|мятн\S+|горяч\S+) )?(?:чай|чая|чаек|кофе|какао|вод[аы]|водичка|сок|компот|кола|молоко|кефир|цикорий|матча|латте|капучино|раф|эспрессо|американо|пиво|вино|квас|морс|лимонад|кисель|энергетик)(?: (?!тоже|еще|также|потом|позже|не |и |был|буд|хоч|пил|пью|вып)\S+)?$/u;
  // «Это не я, это жена», «это муж выпил», «нет, не кофе».
  const NOT_ME = new RegExp('^' + SORRY + '*(?:(?:это|там|тут) )?(?:был[аои]? )?(?:у ' + WHOSE + '(?:' + KIN_OF + ')(?: было)?|не (?:я|мо(?:е|я|й|и)|у меня|про меня|обо мне)(?: ' + DID_IT + ')?(?: (?:а |это )*' + WHOSE + '(?:' + KIN + '|' + KIN_OF + '|он|она)(?: ' + DID_IT + ')?)?|' + WHOSE + '(?:' + KIN + ')(?: ' + DID_IT + ')?(?: (?:а )?не я)?)$', 'u');
  const NOT_IT = new RegExp('^' + SORRY + '*(?:это )?(?:был[аои]? )?не (?<was>' + THING + ')$', 'u'), JUST_NO = new RegExp('^(?:(?:ой|а|ну) )*(?:нет|не|точнее|вернее|ошибка|ошибся|ошиблась|перепутала?|оговорил(?:ся|ась)) (?<now>' + THING + ')$', 'u');
  const NO_THING = /\d|^(?:так|то|все|вчера|позавчера|накануне|завтра|сегодня|утром|днем|вечером|ночью|в|на|за|после|до|перед|для|с|у|к|давно|недавно|правда|шутка|неправда|ошибка|ошибочка|случайность|я|мое|моя|мой|очень|просто|так(?:ой|ая|ое|ие)|сам[аои]?|зря|напрасно|много|мало)(?: |$)|(?:^| )(?:день|вечер|утро|ночь|неделя|месяц|год|раз|случай|сон|кошмар|ужас|праздник|подарок|сюрприз)(?: |$)|(?:^| )(?:вкусн|крут|здоров|классн|отличн|прекрасн|ужасн|страшн|трудн|тяжел|сложн|легк|весел|скучн|больн|приятн|неприятн|полезн|вредн|случайн|нечаянн|поздн|ранн|рано|хорош|плох|лучш|худш|перв|втор|трет|последн|лишн|сильн|слаб|долг|быстр|нормальн|обычн)[а-я]*(?: |$)/;
  function wrongThing(raw) {
    const q = flat(raw);
    for (const re of WRONG_THING) {
      const m = re.exec(q);
      if (m) return NO_THING.test(m.groups.now) ? null : {now:m.groups.now, was:m.groups.was || null, sure:re !== WRONG_THING[2] || !!m.groups.sorry};
    }
    if (NOT_ME.test(q)) return {other:true};
    const it = NOT_IT.exec(q), no = JUST_NO.exec(q);
    return it && !NO_THING.test(it.groups.was) ? {now:null, was:it.groups.was, sure:true} : no && DRINK.test(no.groups.now) ? {now:no.groups.now, was:null, sure:false} : null;
  }

  /* «Выпил таблетку» — «ой, ещё не выпил», «поправка: не выпил, она кончилась», «нет, таблетку не пил»: дело названо, а вещь не всегда
     (диктовки, 28.12.2026). Возвращает {verb, thing, why}: дело, что названо при нём и причина словами человека. О той ли это записи, решает чат. */
  const BACK_OPEN = /^(?:(?:ой|нет|не так|не то|а|ну|блин|стоп|погоди|подожди|упс|ошибка|ошибочка|(?:я )?(?:ошибся|ошиблась|оговорился|оговорилась|перепутала?)|точнее|вернее|извини|прости|хотя|поправка|поправочка|исправление|уточнение|на самом деле|в смысле)(?:[\s,:.—–-]+|$))+/u;
  const TAKE_BACK = /^(?:(?:я|еще|пока|так и|вообще|сегодня|вчера|на самом деле) )*(?:(?<a>(?!я |еще |пока |так |и |а |но |это )[а-я]+) (?:(?:я|еще|пока|так и|сегодня|вчера) )*)?не (?<verb>[а-я]{2,}л(?:а|и|ся|ась|ись)?)(?: (?:я|еще|пока|же|сегодня|вчера))*(?: (?<b>[а-я]+(?: [а-я]+)?))?$/u;
  function takeBack(raw) {
    const said = low(raw).replace(/[.!…\s]+$/u, '');
    if (/\?/.test(said)) return null;
    const [head, ...more] = said.replace(BACK_OPEN, '').split(/\s*[,;:.—–]+\s*|\s+(?=(?:потому что|так как|ведь|оказалось|просто) )/u).filter(Boolean), m = TAKE_BACK.exec(head || '');
    if (!m) return null;
    const {verb, a, b} = m.groups;
    return a && b ? null : {verb, thing:(a || b || '').replace(/(?:^| )(?:сегодня|вчера|еще|пока)$/u, '').trim(), why:more.join(', ').replace(/^(?:но|а|и|зато) /u, '')};
  }

  /* ═════ Слова вокруг своей отметки ═════
     «Опять тревога 4», «ребёнок болеет, тревога 4» показывали пустую шкалу, и названное число терялось; «как всегда выпил кофе»,
     «успел погулять», «гулял с собакой 40 минут» не находили своей отметки (проверка карты ситуаций, 24.12.2026). */
  const AROUND = /(?<=^|[\s,])(?:опять|снова|все еще|все так же|по-прежнему|как всегда|как обычно|по традиции|по привычке|думаю|(?:мне )?кажется|похоже|пожалуй|если коротко|коротко говоря|буду крат(?:ок|ка)|скажу коротко|честно говоря|если честно|на самом деле|в целом|в общем|вообще|наконец-то|наконец)(?=[\s,.]|$)(?:,? что(?=\s))?[\s,]*/gu;
  const KIN_WITH = 'мам(?:ой|очкой|улей)|матерью|пап(?:ой|очкой|улей)|отцом|мужем|женой|супруг(?:ом|ой)|сын(?:ом|ишкой|улей)|доч(?:ерью|кой|енькой)|брат(?:ом|иком|ишкой)|сестр(?:ой|енкой|ичкой)|другом|подругой|бабушкой|бабулей|дедушкой|дедом|тет(?:ей|кой)|дядей|племянни(?:ком|цей)|внуком|внучкой|парнем|девушкой|ребенком|детьми|малыш(?:ом|кой)|сосед(?:ом|кой)|коллег(?:ой|ами)|друзьями|подругами|родителями|ребятами|семьей|компанией|собак(?:ой|ами)|псом|щенком|тренером|инструктором|психологом|начальником|шефом';
  const COMPANY = new RegExp('(?<=^|[\\s,])(?:вместе )?со? (?:(?:мо(?:им|ей|ими)|наш(?:им|ей|ими)|младш\\S+|старш\\S+) )*(?:' + KIN_WITH + ')(?=[\\s,.]|$)[\\s,]*', 'gu');
  // «Успел погулять» — погулял. План («хочу успеть погулять») сюда не попадает: aside.
  const MANAGED = /(?<=^|[\s,])(?:успел[аи]?|смог(?:ла|ли)?|сумел[аи]?|удалось|получилось)((?: (?:все-таки|наконец|наконец-то|сегодня|утром|днем|вечером|немного|чуть-чуть|чуть))*) ([а-я]{2,}[аеиоуыя]ть(?:ся)?)(?=[\s,.]|$)/u;
  const didIt = verb => verb.replace(/ться$/u, 'лся').replace(/ть$/u, 'л');
  // Та же фраза без этих слов; null — убирать нечего. Есть ли в ней своя отметка, смотрит чат.
  function around(raw) {
    const t = low(raw);
    if (/\?/.test(t) || aside(raw)) return null;
    // «Погулял с Леной»: имя узнаём по большой букве.
    const q = low(String(raw).replace(/(?<=^|\s)(?:вместе )?[Сс]о? [А-ЯЁ][а-яё]+(?:ой|ей|ом|ем|ью)(?=[\s,.]|$)/gu, ' ')).replace(MANAGED, (all, more, verb) => (more + ' ' + didIt(verb)).trim()).replace(COMPANY, '').replace(AROUND, '').replace(/\s+/gu, ' ').replace(/[\s,]+$/u, '').trim();
    return q && q !== t && !asks(q) ? q : null;
  }
  const COUNT_WORD = '(?:\\d{1,2}|один|одна|два|две|три|четыре|пять|шесть|семь|восемь|девять|десять)';
  // «Обычно тревога 2, сегодня 4» — сегодня тревога 4.
  const NOW_IS = new RegExp('^(?:(?:у меня|я) )?(?:(?:обычно|в среднем|чаще всего|как правило)(?: у меня)? (?<a>\\S+(?: \\S+)?)|(?<b>\\S+(?: \\S+)?) (?:обычно|в среднем|чаще всего|как правило))(?: (?:бывает|был[ао]?))? (?:на )?' + COUNT_WORD + ' (?:а |но )?(?:сегодня|сейчас|теперь)(?: (?:уже|аж|вот|целых))? (?:на )?(?<n>' + COUNT_WORD + ')$', 'u');
  function nowIs(raw) { const m = NOW_IS.exec(flat(raw)); return m ? (m.groups.a || m.groups.b) + ' ' + m.groups.n : null; }
  // Число рядом с названием своей шкалы («тревога 4 из-за работы»); names — как шкалу зовут. Ответ — «тревога 4» или null.
  function numbered(raw, names) {
    const t = flat(low(raw).replace(AROUND, ''));
    for (const name of [...names].map(flat).filter(Boolean).sort((a, b) => b.length - a.length)) {
      const m = new RegExp('(?:^| )' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?: (?:на|примерно|где-то|около|был[ао]?|сегодня|сейчас|у меня|уже))* (' + COUNT_WORD + ')(?: балл\\S*)?(?= |$)(?! (?:из \\d|или|раз|час|мин|сек|дн[яе]|день|недел|месяц|год|лет|кг|км|г |чаш|стакан|круж|порц|шту|литр|ложк))', 'u').exec(t);
      if (m) return name + ' ' + m[1];
    }
    return null;
  }

  /* «Планирую работать 8 часов» — «уже отработал», «у мамы тревога 5» — «и у меня»: дело названо фразой раньше (24.12.2026).
     was — {text, kind} той фразы; возвращает её же, но о себе и о сделанном, или null. */
  const ROOT = verb => verb.replace(/(?:л|ла|ли|лся|лась|лись|ть|ться)$/u, '').replace(/^(?:по|от|вы|с|на|про|за|до|при|у)(?=[а-я]{3})/u, '').slice(0, 4);
  function afterAway(raw, was) {
    const q = flat(raw), text = low(was.text);
    if (was.kind === 'other') {
      const mine = new RegExp('^(?:(?:а|и|ну|да|вот) )*у меня (?:на )?(' + COUNT_WORD + ')$', 'u').exec(q);
      if (!mine && !/^(?:(?:а|и|ну|да|вот) )*(?:(?:у меня|я|мне)(?: (?:тоже|то же(?: самое)?|так же|так(?:ая|ой|ое) же|столько же))?|тоже у меня)$/u.test(q)) return null;
      const me = text.replace(new RegExp('^((?:(?:а|и|но|ну|вот|сегодня|вчера|сейчас|опять|еще) )*)(?:у ' + WHOSE + '(?:' + KIN_OF + '|него|нее)|' + WHOSE + '(?:' + KIN + '|он|она))(?= )', 'u'), (all, before) => before + (/^у /u.test(all.slice(before.length)) ? 'у меня' : 'я')).replace(/ тоже(?= )/u, '');
      if (me === text) return null;
      return !mine ? me : new RegExp('(?:^| )' + COUNT_WORD + '(?= |$)', 'u').test(me) ? me.replace(new RegExp('(^| )' + COUNT_WORD + '(?= |$)', 'u'), '$1' + mine[1]) : null;
    }
    if (was.kind !== 'plan' || /(?:^| )(?:завтра|послезавтра)(?: |$)/u.test(text)) return null;
    const plan = TO_DO.exec(flat(text)), m = /^(?:(?:да|ну|все|вот|ага|ура) )*(?:я )?(?:(?:уже|все|это) )*([а-я]{3,})(?: (?:уже|все|это|сегодня))*$/u.exec(q);
    if (!plan || !m || !(/^(?:сделал[аи]?|сделано|готово|выполнил[аи]?|выполнено)$/u.test(m[1]) || DID_ANY.test(m[1]) && ROOT(m[1]) === ROOT(plan[2]))) return null;
    return ((plan[1] || '') + ' ' + didIt(plan[2]) + flat(text).slice(plan.index + plan[0].length)).replace(/\s+/gu, ' ').trim();
  }
  const NIGHT = '(?:сегодня ночью|этой ночью|прошлой ночью|в эту ночь|вчера вечером|вчера ночью|вчера утром|сегодня утром|сегодня|вчера|позавчера|ночью|утром)';
  const ASK = '^(?:(?:а|ну|и|скажи|покажи|напомни|подскажи|посмотри|не помнишь)[\\s,]+)*';
  const SLEEP_ASK = new RegExp(ASK + '(?:(?:во сколько|когда|в каком часу)(?: (?:я|у меня|же))*(?: (' + NIGHT + '))?(?: я)? (?:(лег(?:ла)?|ложил(?:ся|ась)|заснул[аи]?|уснул[аи]?|был отбой)|(встал[аи]?|вставал[аи]?|проснул(?:ся|ась)|просыпал(?:ся|ась)|поднял(?:ся|ась)|был подъем))(?: спать)?|(?:сколько|сколько часов|сколько времени)(?: (?:я|у меня|же))*(?: (' + NIGHT + '))?(?: я)? ((?:про|по)?спал[аи]?|длился сон))(?: (' + NIGHT + '))?$', 'u');
  // «Сколько часов сна у меня вышло» — то же, что «сколько я спал».
  const SLEEP_GOT = new RegExp('(' + ASK.slice(1) + 'сколько )(?:часов |времени )?(?:у меня )?сна(?: у меня)?(?: (?:вышло|получилось|набралось|было))(?: у меня)?(?= |$)', 'u');
  const SLEEP_DAY = / ((?:(?:в|во|за) (?:прошл[а-я]+ )?(?:понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье)|\d{1,2}(?:-?го)? (?:январ|феврал|март|апрел|ма[йя]|июн|июл|август|сентябр|октябр|ноябр|декабр)[а-я]*|\S+ (?:день|дня|дней) назад))(?= |$)/u;
  // «Как я спал», «как спалось в пятницу», «как сон»: когда лёг, встал и сколько вышло. Своя шкала «Сон» главнее (RUN.sleep_ask).
  const SLEEP_HOW = new RegExp(ASK + 'как(?: (?:я|мне|у меня|же|там|мой|прошел|был))* (?:(' + NIGHT + ') )?(?:(?:про|по)?спал[аи]?|спалось|сон)(?: (' + NIGHT + '))?$', 'u');
  function sleepAsk(q) {
    // «Сколько я спал в субботу» — ночь на субботу, «во сколько лёг в субботу» — следующая.
    const on = SLEEP_DAY.exec(' ' + q), text = on ? (' ' + q).replace(on[0], '').trim() : q, how = SLEEP_HOW.exec(text), m = how ? ['', , , , how[1], , how[2]] : SLEEP_ASK.exec(text.replace(SLEEP_GOT, '$1я спал'));
    if (!m) return null;
    const said = m[1] || m[4] || m[6] || '', bed = !!m[2];
    if (on) return said ? null : {kind:'sleep_ask', back:0, day:on[1], bed, ...(how && {how:true})};
    // Ночь — по дню подъёма. «Во сколько я вчера лёг» — ночь на сегодня, «сколько я вчера спал» — ночь на вчера.
    const back = /позавчера/.test(said) ? (bed ? 1 : 2) : /^вчера(?: утром)?$/.test(said) ? (bed ? 0 : 1) : 0;
    return {kind:'sleep_ask', back, ...(how && {how:true})};
  }

  // «Сколько я спал за неделю», «средний сон за месяц», «сколько я сплю» — среднее по ночам из записей.
  const SLEEP_SPAN = new RegExp(ASK + '(?:сколько(?: часов| времени)?(?: (?:я|у меня|же|в среднем|обычно))* (?:сплю|спал[аи]?|длится сон|длился сон)|(?:проанализируй |оцени )?(?:мне )?(?:мой |какой (?:у меня )?)?(?:средний сон|средняя (?:длительность|продолжительность) сна|сон в среднем|сон))((?: (?:я|в среднем|обычно))*)(?: (за|на|в|с) (.+))?$', 'u');
  const SLEEP_HOW_SPAN = new RegExp(ASK + 'как(?: (?:я|мне|у меня|же|там|мой|прошел|был))* (?:(?:про|по)?спал[аи]?|спалось|сплю|сон)$', 'u');
  function sleepSpan(q) {
    const on = WHEN.exec(' ' + q);
    if (SLEEP_HOW_SPAN.test(on ? (' ' + q).replace(on[0], ' ').replace(/\s+/g, ' ').trim() : q) && (on ? /недел|месяц|дн(?:я|ей)$|суток/.test(on[1]) || new RegExp('^(?:за|в) ' + MONTHS + '$', 'u').test(on[1]) : /сплю/.test(q))) return {kind:'sleep_span', when:on ? on[1] : 'за месяц', noun:true, how:true};
    const m = SLEEP_SPAN.exec(q);
    if (!m || (m[3] ? !/недел|месяц|дн(?:я|ей)|год|январ|феврал|март|апрел|ма[ейя](?: |$)|июн|июл|август|сентябр|октябр|ноябр|декабр/.test(m[3]) || /\d{1,2} (?:январ|феврал|март|апрел|ма[ейя]|июн|июл|август|сентябр|октябр|ноябр|декабр)/.test(m[3]) : !/средн|обычно|сплю|^(?:проанализируй|оцени|покажи)/.test(q))) return null;
    return {kind:'sleep_span', when:m[3] ? m[2] + ' ' + m[3].replace(/ (?:в среднем|обычно)$/, '') : 'за месяц', noun:!/сплю|спал/.test(q)};
  }

  /* ═════ Свои отметки за прошлый день или период ═════
     «Какая энергия была вчера» отвечало «Могу показать отметки за сегодня», «как энергия в субботу» молча показывало сегодняшний день,
     «сколько кофе в субботу» предлагало отметить кофе. what — о чём спрашивают словами человека, when — когда. */
  const MONTHS = '(?:январ|феврал|март|апрел|ма[йяе]|июн|июл|август|сентябр|октябр|ноябр|декабр)[а-я]*';
  const WHEN = new RegExp('(?:^| )((?:(?:за|на|в|во|с) )?(?:эт|прошл|последн|прошедш)[а-я]* (?:недел[юяеи]|месяц[ае]?)|за (?:весь |всю )?(?:неделю|месяц)|(?:(?:за|в|во) )?(?:прошл[а-я]+ )?(?:понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье)|(?:за |в )' + MONTHS + '|(?:за )?\\d{1,2}(?:-?го)? ' + MONTHS + '|(?:за )?(?:позавчера|вчера)|\\S+ (?:день|дня|дней) назад|за (?:последние )?\\S+ (?:дня|дней|суток))(?= |$)', 'u');
  const OWN_ASK = /^(?:(?:а|и|ну|покажи|скажи|напомни) )*(как(?:ая|ой|ое|ие|им|ую)?|что (?:с|со|у меня с|у меня со)|сколько) /u;
  const OWN_FILL = /(?:^| )(?:у меня|я|мне|мой|моя|мое|мои|был|была|было|были|там|тогда|всего|раз|обстоят дела с|обстояли дела с|дела с|дела со|с|со)(?= |$)/gu;
  const ADVICE = /(?:^| )(?:можно|нужно|надо|стоит|стоят|лучше|полезно|вредно|долж\S+|следует|норма|нормально|нормой)(?: |$)/u;
  function ownAsk(q, mark) {
    // «Энергия вчера?» — тоже вопрос, но только со знаком: без него это может быть отметка за вчера.
    const m = OWN_ASK.exec(q) || (mark ? ['', ''] : null), all = m && (m[0] ? q.slice(m[0].length - 1) : ' ' + q), when = m && WHEN.exec(all);
    if (!when) return null;
    const said = all.slice(0, when.index) + ' ' + all.slice(when.index + when[0].length);
    const what = said.replace(OWN_FILL, ' ').replace(OWN_FILL, ' ').replace(/\s+/g, ' ').trim();
    // «Сколько можно кофе за неделю» — вопрос к справке, а не к записям.
    if (!what || what.split(' ').length > 4 || ADVICE.test(what) || /(?:^| )заметк[аиу]$/u.test(what) || /(?:^| )(?:больше|меньше|чаще|реже) .*(?:^| )чем(?: |$)/u.test(what)) return null;
    return {kind:'own', what, when:when[1], word:m[1]};
  }

  // «Пил ли я кофе сегодня», «я уже отметил энергию?» — есть ли такая отметка. «Отметил», «пил» — общие слова, «гулял» — сама отметка.
  const DID = /^(?:отмечал|отметил|записал|записывал|ставил|поставил|указал|указывал|пил|выпил|попил|принял|принимал|делал|сделал)а?$/u;
  function whether(q, mark) {
    const m = /^(?:(?:а|и) )?(?:(?:уже|сегодня) )*([а-я]{2,}(?:л|ла|лся|лась)) ли я(?= |$)(.*)$/u.exec(q) || mark && /^(?:(?:а|и) )?(?=.*(?:^| )(?:я|уже) )(?:(?:я|уже|сегодня|вчера|позавчера) )+([а-я]{2,}(?:л|ла|лся|лась))(?= |$)(.*)$/u.exec(q.replace(/^(?:а |и )?((?!(?:я|уже|сегодня|вчера|позавчера) )\S+) ((?:(?:я|уже|сегодня|вчера|позавчера) )+)(\S+)$/u, '$2$3 $1'));
    if (!m) return null;
    const when = WHEN.exec(' ' + q), rest = m[2].replace(WHEN, ' ').replace(/(?:^| )(?:уже|сегодня|сейчас|тут|здесь|вчера|позавчера)(?= |$)/gu, ' ').replace(/\s+/g, ' ').trim();
    const what = ((DID.test(m[1]) ? '' : m[1] + ' ') + rest).trim();
    return what && what.split(' ').length < 4 ? {kind:'own', what, when:when ? when[1] : 'сегодня', word:'ли'} : null;
  }

  /* «А на прошлой?», «а в субботу?», «а тревожность?» — тот же вопрос о другом времени или о другой отметке. */
  const SHORT_WHEN = {'на прошлой':'на прошлой неделе', 'на этой':'на этой неделе', 'за прошлую':'за прошлую неделю', 'за эту':'за эту неделю', 'за прошлый':'за прошлый месяц', 'в прошлом':'в прошлом месяце', 'за этот':'за этот месяц'};
  function follow(raw) {
    const q = flat(raw), m = /^(?:(?:а|и|ну) )+(\S.*)$/u.exec(q);
    if (!m) return null;
    const w = SHORT_WHEN[m[1]] ? null : WHEN.exec(' ' + m[1]) || /(?:^| )(сегодня)(?= |$)/u.exec(m[1]), when = SHORT_WHEN[m[1]] || (w ? w[1] : null);
    const what = SHORT_WHEN[m[1]] ? '' : (' ' + m[1]).replace(w ? w[0] : '', ' ').trim().replace(/^(?:как(?:ая|ой|ое|ие)?|сколько|что с|что со|с|со|по|про|насчет) /u, '');
    if (!what) return {kind:'follow', when};
    return /\?\s*$/.test(String(raw)) && what.split(' ').length < 3 && !new RegExp(WHAT + '(?: |$)', 'u').test(what) ? {kind:'follow', when, what} : null;
  }

  // О чём спросили перед «а вчера?»: об одной отметке, о ночи или обо всём дне. «Сколько кофе» без дня — вопрос о сегодня.
  function askedBefore(text) {
    const q = flat(text), kind = first(text);
    if (kind?.kind === 'as' && /^что я отметил /u.test(kind.text) || new RegExp('^что (?:у меня )?было(?: сегодня|' + WHEN.source + ')$', 'u').test(q)) return {say:'что я отметил '};
    if (kind?.kind === 'sleep_ask') return {say:SLEEP_ASK.exec(q)?.[2] ? 'во сколько я лег ' : 'сколько я спал '};
    const own = ownAsk(q), now = own || ownAsk(q.replace(/(?:^| )сегодня(?= |$)/gu, '').trim() + ' вчера');
    // «Как наладить сон» — вопрос к справке, продолжать его днём нечем.
    return !now || /[а-я](?:ть|ться|ти|чь)(?: |$)/u.test(now.what) ? null : {...now, when:own ? own.when : 'сегодня'};
  }

  /* ═════ Короткие вопросы самому боту ═════ */
  const HEAR = /^(?:(?:а|эй|ау|алло|бот)[\s,]+)*(?:(?:ты )?(?:меня )?(?:слышишь|слышно)(?: меня)?|ты (?:еще |там |вообще )*(?:тут|здесь|на связи|работаешь|спишь|уснул|завис)|(?:алло|ау|прием)(?:[\s,]+(?:алло|ау|прием))*)$/u;
  const SURE = /^(?:(?:а|ну|так|ты)[\s,]+)*(?:точно |уже |все |это |правда )*(?:записал|сохранил|отметил|внес|поставил)(?: ты)?(?: (?:это|все|точно|его|ее))*$/u;
  const SOURCE = /^(?:(?:а|и|ну) )*(?:это (?:точно |правда )?(?:доказано|правда|научно|проверено|факт)|откуда (?:ты )?(?:это |такое )?(?:взял|знаешь|узнал|известно|взялось|инфа|информация|такие данные|такие цифры|цифры)(?: это| такое)?|(?:(?:дай|покажи|назови|где|какой|какие|есть) )?(?:твой |свой |тут )?(?:источник|источники|пруф|пруфы|ссылк[аиу]))$/u;
  const DEL_THIS = '(?:это|ее|его|последнее|эту (?:запись|отметку))', DEL_VERB = '(?:удалить|убрать|стереть|отменить)';
  const HOW_DEL = new RegExp('^(?:(?:а|и|ну) )*как (?:мне |теперь |можно )*(?:' + DEL_THIS + ' ' + DEL_VERB + '|' + DEL_VERB + ' ' + DEL_THIS + ')$', 'u');
  const CAN_DEL = new RegExp('^(?:(?:а|и|ну|ты) )*(?:можно|можешь|сможешь|хочу) (?:' + DEL_THIS + ' ' + DEL_VERB + '|' + DEL_VERB + ' ' + DEL_THIS + ')$|^(?:(?:а|и|ну|нет|ой|лучше|давай|тогда) )*(?:убери|удали|сотри|вычеркни|' + DEL_VERB + ')(?: пожалуйста)?$', 'u');

  /* ═════ Та же просьба знакомыми словами ═════ */
  const PERIOD = '(?:за (?:эту |прошлую |последнюю )?неделю|на (?:этой|прошлой) неделе|за (?:этот |прошлый |последний )?месяц|в этом месяце|за (?:последние )?\\S+ дн(?:я|ей))';
  const DAY_OF = {понедельник:'понедельник', вторник:'вторник', среда:'среду', четверг:'четверг', пятница:'пятницу', суббота:'субботу', воскресенье:'воскресенье'};
  const DATE = '(вчера|позавчера|сегодня|\\d{1,2}(?:-?го)? (?:январ|феврал|март|апрел|ма[яй]|июн|июл|август|сентябр|октябр|ноябр|декабр)[а-я]*|(?:прошл\\S+ )?(?:понедельник|вторник|сред[уы]|четверг|пятниц[уы]|суббот[уы]|воскресенье)|\\S+ (?:день|дня|дней) назад)';
  const dayOf = d => /вчера|сегодня/.test(d) ? 'что я отметил ' + d : /\d|назад/.test(d) ? 'что было ' + d.replace(/-?го(?= )/, '') : 'что было в ' + d.replace(/ы$/, 'у');
  const ASKS_DAY = '(?:(?:а|и|ну|покажи|скажи|напомни) )*(?:что|какие) (?:(?:я|у меня|же|там|было|были|все) )*', MARKED = '(?:отме(?:чал|тил)[аи]?|запис(?:ал|ывал)[аи]?|с?делал[аи]?|чувствовал[аи]?|ощущал[аи]?|успел[аи]? (?:отметить|записать|сделать)|отмечен[оы]|записан[оы]|отметки|записи)';
  const PART = '((?:рано |поздно )?(?:утром|днем|вечером)|перед сном|(?:за|на|в) (?:завтрак(?:ом)?|обед(?:ом)?|ужин(?:ом)?))';
  const DAY_PART = new RegExp('^' + ASKS_DAY + '(?:' + MARKED + ' )?(?:(?:я|у меня|было) )*(?:(?:(?:за|на|в|во) )?' + DATE + ' ' + PART + '|' + PART + ' (?:(?:за|на|в|во) )?' + DATE + ')(?: (?:(?:я|у меня|было|были) )*(?:' + MARKED + '|было))?$', 'u');
  const MY = '(?:(?:а|и|ну|где|какие|покажи|показать|открой|найди|дай|посмотреть|хочу|мне|мои|моя|мой|все|были|у меня|как) )*';
  const MED = '(?:лекарств|таблет|препарат|антибиотик|витамин|бад|добавк|капл|капсул|антидепрессант|укол|мазь|мази)';
  const PILLS = '(?:лекарств|таблет|препарат|антибиотик|капл|капсул|антидепрессант|укол|мазь|мази)';
  const ON = d => /\d|назад|вчера|сегодня/.test(d) ? d.replace(/-?го(?= )/, '') : 'в ' + d.replace(/ы$/, 'у');
  // «Этот месяц и прошлый» правила сравнения знают только по именам: «сравни декабрь и ноябрь».
  const MONTH_NAME = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
  const twoMonths = () => { const n = +(typeof todayISO === 'function' ? todayISO() : new Date().toISOString()).slice(5, 7) - 1; return 'сравни ' + MONTH_NAME[n] + ' и ' + MONTH_NAME[(n + 11) % 12]; };
  // Фраза, на которую меняем, сама узнаётся этими же правилами: берём сразу её дело.
  const via = text => first(text) || text;
  // «Я лучше сплю, когда гуляю?» — «как прогулка влияет на сон».
  const WHEN_I = {гуляю:'прогулка', 'хожу пешком':'прогулка', тренируюсь:'тренировка', 'занимаюсь спортом':'тренировка', медитирую:'медитация', 'пью кофе':'кофе', 'не пью кофе':'кофе', 'пью алкоголь':'алкоголь'};
  // «Посмотреть прошлую неделю»: за какой срок что показать.
  const SPANS = {'прошлую неделю':'что было на прошлой неделе', 'прошлый месяц':'что было в прошлом месяце', 'эту неделю':'итоги недели', неделю:'итоги недели', 'этот месяц':'итоги месяца', месяц:'итоги месяца', 'вчерашний день':'что было вчера', 'сегодняшний день':'что я отметил сегодня'};
  const SAME = [
    /* ── Те же просьбы другими словами (перепроверка 23.12.2026) ── */
    // «Я спал сколько?», «спал сколько» (диктовки, 28.12.2026).
    [/^(?:(?:а|и|ну|так) )*(?:(?:я|сегодня|вчера|ночью) )*(?:по|про)?спал[аи]? (?:(?:я|сегодня|вчера|ночью|там|в итоге|всего) )*сколько(?: (?:часов|времени|я|всего|сегодня|вчера|ночью|в итоге))*$/u, m => via('сколько я спал' + (/(?:^| )вчера(?: |$)/.test(m[0]) ? ' вчера' : ''))],
    [/^(?:а )?((?!как |что |на |в |за |во |до )\S+(?: \S+)?) сколько(?: (?:я|у меня|уже|было|всего|там))* (?:за )?(сегодня|вчера)$/u, m => ({kind:'own', what:m[1], when:m[2], word:'сколько'})],
    [/^(?:а )?(?:много|мало|долго) ли я (?:(?:уже|сегодня|вчера) )*(\S+л(?:а|ся|ась)?)(?: (?:за )?(сегодня|вчера))?$/u, m => ({kind:'own', what:m[1], when:/вчера/.test(m[0]) ? 'вчера' : 'сегодня', word:'сколько'})],
    [/^(?:(?:а|и|ну) )*сколько (?:(?:я|у меня|уже|всего|(?:за )?сегодня|(?:за )?вчера|стаканов|стаканчиков|литров|миллилитров|мл) )*воды(?: (?:я|у меня|уже|всего|(?:за )?сегодня|(?:за )?вчера|(?:вы)?пил[аи]?|было|вышло))*$/u, m => ({kind:'own', what:'воды', when:/вчера/.test(m[0]) ? 'вчера' : 'сегодня', word:'сколько'})],
    [new RegExp('^(?:(?:а|и|ну) )*сколько (?:(сегодня|вчера) )?(?:чаш(?:ек|ки)|чашечек|кружек|кружки|стаканов|стаканчиков|порций) (\\S+)(?: (?:(?:я|у меня|уже|всего|было|вышло|получилось|(?:вы)?пил[аи]?)(?: |$))*)?(?:(?:за )?(сегодня|вчера))?(?: (?:(?:вы)?пил[аи]?|было|вышло))?$', 'u'), m => 'сколько ' + m[2] + ' я ' + (m[1] || m[3] || 'сегодня') + ' выпил'],
    [/^(?:а )?эт(?:а|от) (неделя|месяц) (?:(?:у меня|был[а]?|вышла|вышел|получилась|получился|прошла|прошел) )*(?:лучше|хуже|легче|тяжелее|спокойнее|активнее|бодрее|веселее)(?: чем)? (?:прошл\S+|предыдущ\S+)$/u, m => m[1] === 'неделя' ? 'сравни эту неделю и прошлую' : twoMonths()],
    [/^(?:а )?сравни(?:ть|м)? эт(?:от|им) месяц(?:ем)? (?:и|с|со) прошл(?:ый|ым)(?: месяц(?:ем)?)?$/u, () => twoMonths()],
    [/^(?:(?:а|и|ну) )*откуда (?:(?:ты|у тебя|тут|здесь|такие|взялись) )*(?:(?:взял|знаешь|узнал|видишь|понял) (?:(?:что|сколько|как|во сколько) )?(?:я )?(?:(?:по|про)?спал|заснул|уснул|лег|встал)[аи]?(?: .*)?|(?:данные|цифры|сведения|информация|инфа) (?:о|про|за) (?:моем сне|мой сон|сне|сон))$/u, () => via('сколько я спал сегодня')],
    [/^(?:(?:а|и|ну|найди|покажи|поищи|посмотри|вспомни) )*(?:(?:то )?(?:где|когда|что) )я (?:там )?(?:писал|говорил|записывал|упоминал|рассказывал)[аи]? (?:про|об?|обо) (.+)$/u, m => 'найди запись про ' + m[1]],
    [new RegExp('^(?:(?:а|и|ну|покажи|скажи|напомни) )*что (?:(?:я|у меня|было|есть|там|написано|записано|писал[аи]?|записал[аи]?) )*в (?:моем )?дневнике(?: (?:было|есть|написано|записано))?(?: (?:за|на|от|в|во))? ' + DATE + '(?: (?:было|написано|записано))?$', 'u'), m => via('что я писал ' + ON(m[1]))],
    [new RegExp('^(?:(?:а|и|ну) )*(?:какие|что за)(?: у меня)? (?:дела|задачи|заботы)(?: у меня)?(?: (?:на|в|во))? (сегодня|завтра|послезавтра|понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье)(?: у меня)?$', 'u'), m => ({kind:'plan_day', day:m[1]})],
    [new RegExp('^(?:(?:а|и|ну) )*(?:где|как)(?: (?:мне|тут|здесь|можно))* (?:посмотреть|увидеть|найти|открыть)(?: (?:записи|отметки|итоги|мои|мою|мой|за|про))* (' + Object.keys({'прошлую неделю':1, 'прошлый месяц':1, 'эту неделю':1, 'этот месяц':1, 'вчерашний день':1, 'сегодняшний день':1, неделю:1, месяц:1}).join('|') + ')$', 'u'), m => SPANS[m[1]]],
    [/^(?:(?:а|и|ну|вот|так) )*(?:где|как)(?: (?:мне|тут|здесь|потом|можно))* (?:это|все это|их|его|ее) (?:посмотреть|увидеть|найти|смотреть)$|^(?:(?:а|и|ну) )*(?:где|как)(?: (?:мне|тут|здесь|потом|можно))* (?:посмотреть|увидеть|найти|смотреть) (?:это|все это|их)$/u, 'покажи мои записи'],
    [/^(?:(?:а|и|ну|можешь|можно|как|хочу) )*(?:сделай|сделать|поставь|поставить|измени|изменить|поменяй|поменять|увеличь|увеличить|уменьши|уменьшить)(?: мне)? (?:(?:буквы|текст|шрифт|надписи|размер (?:шрифта|текста|букв))(?: (?:побольше|покрупнее|больше|крупнее|поменьше|меньше|мельче|помельче))?|(?:побольше|покрупнее|больше|крупнее|поменьше|меньше|мельче) (?:буквы|текст|шрифт|надписи))$|^(?:а )?размер (?:шрифта|текста|букв)$/u, 'сделай шрифт крупнее'],
    [/^(?:добавь|создай|заведи)(?: мне)?(?: нов(?:ую|ый))? (?:метку|ярлык|хештег|хэштег) (?!(?:за|на|в|о|что|сегодня|вчера)(?: |$))(\S+(?: \S+)?)$/u, m => 'добавь тег ' + m[1]],
    [/^(?:(?:а|и) )*(?:видны|видно|видишь|попадают|приходят|переносятся|показываются|появляются|есть) ли (?:(?:ты|мои|здесь|тут|сюда|в day|в дей) )*(?:тренировк[иу]|занятия|пробежк[иу])(?: (?:из (?:спорта|sport)|в day|в дей|сюда|здесь|тут))*$/u, () => ({kind:'sport_link'})],
    [/^(?:(?:а|и|ну) )*когда (?:я )?(?:последний раз|в последний раз) (?:я )?(?:был[аи]? (?:в (?:зале|спортзале|качалке)|на тренировке)|ходил[аи]? (?:в (?:зал|спортзал|качалку)|на тренировку)|тренировал(?:ся|ась)|занимал(?:ся|ась) (?:спортом|в зале))$/u, () => via('когда была последняя тренировка')],
    [/^(?:(?:а|и|ну) )*(?:что|чего)(?: (?:мне|тут|можно|такое|такого|бы))* (?:поделать|сделать|делать) (?:.+ )?(?:для спокойствия|чтобы успокоиться|чтобы расслабиться|для расслабления)$|^(?:(?:а|и|ну) )*(?:помоги|помогите|хочу|надо|нужно|как|как бы|чем (?:бы )?заняться чтобы)(?: (?:мне|немного|чуть|просто|быстро))* (?:расслабиться|отвлечься(?: от (?:стресса|напряжения|мыслей))?|снять (?:стресс|напряжение))$/u, () => ({kind:'fact', q:'как справиться со стрессом?'})],
    [/^(?:(?:а|и|ну) )*что (?:мне )?(?:мешает|может мешать|не дает)(?: мне)?(?: \S+)? (?:уснуть|заснуть|засыпать|спать)$/u, () => ({kind:'fact', q:'не могу уснуть, что делать?'})],
    [/^(?:(?:а|и|ну) )*(?:почему|отчего|из-за чего) (?:(?:я|у меня|мне) )*(?:так(?:ой|ая|ое)? )?(?:тревож\S+|нервн\S+|нервнича\S+|волну\S+|беспоко\S+)(?: (?:я|у меня|мне))? (по утрам|утром|по вечерам|вечером|днем|по ночам|ночью)$|^(?:(?:а|и|ну) )*(?:почему|отчего|из-за чего) (по утрам|утром|по вечерам|вечером|днем) (?:(?:я|у меня|мне) )*(?:так )?(?:нервн\S+|нервнича\S+|волну\S+|беспоко\S+)$/u, m => 'почему ' + (m[1] || m[2]) + ' тревожно'],
    [/^(?:(?:а|и|ну) )*(?:почему|отчего|из-за чего) (по утрам|утром|по вечерам|вечером|днем) (?:я |у меня )?(?:так )?тревожн(?:ый|ая|ость)$/u, m => 'почему ' + m[1] + ' тревожно'],
    [/^(?:(?:а|и|ну|покажи|какая|какой) )*(?:у меня )?средн(?:яя|ий|ее|юю)(?: моя| мой)? (?!сон(?: |$))(\S+) (за неделю|за месяц|на этой неделе|на прошлой неделе|в этом месяце|в прошлом месяце)$/u, m => 'какая ' + m[1] + ' была ' + ({'за неделю':'на этой неделе', 'за месяц':'в этом месяце'}[m[2]] || m[2])],
    [new RegExp('^(?:(?:а|и|ну|правда|правда ли|у меня|мне) )*(?:что )?(?:я )?(?:лучше|хуже|крепче|дольше|больше|меньше|бодрее|спокойнее)(?: ли)? (?:я )?(?:(сплю|высыпаюсь|сон)|(тревоги|тревожусь|тревожности|нервничаю)|(энергии|сил))? ?(?:когда|если) (?:я )?(' + Object.keys(WHEN_I).join('|') + ')$', 'u'), m => 'как ' + WHEN_I[m[4]] + ' влияет на ' + (m[2] || /спокойнее/.test(m[0]) ? 'тревогу' : m[3] || /бодрее/.test(m[0]) ? 'энергию' : 'сон')],
    [/^(?:(?:а|и|ну|ли) )*(?:менялся|изменился|меняется|растет|вырос|упал|снизился|уменьшился|увеличился)(?: ли)?(?: у меня)? (?:мой )?вес(?: .*)?$|^(?:(?:а|и|ну) )*как (?:меняется|менялся|изменился) (?:мой )?вес(?: .*)?$/u, () => ({kind:'weight'})],
    [/^(?:(?:а|и|ну) )*(?:(?:возьми|бери|забери|подтяни|загрузи|импортируй|покажи) )(?:мои )?шаги(?: .*)?$/u, () => ({kind:'steps', asked:true})],
    [/^(?:(?:а|и|ну) )*(?:проверь|посмотри|глянь|скажи)(?: (?:пожалуйста|там))* (?:(?:отмечен[аоы]?|записан[аоы]?|стоит|есть) ли )?(\S+(?: (?!за )\S+)?) (?:за )?(сегодня|вчера) (?:отмечен[аоы]?|записан[аоы]?|стоит|есть)(?: или нет| ли)?$/u, m => ({kind:'own', what:m[1], when:m[2], word:'сколько'})],
    [/^(?:(?:а|и|ну) )*как (?:я|мой день|мои дела|у меня дела) сегодня$|^(?:(?:а|и|ну) )*как (?:я|мой день) (?:сегодня )?(?:по записям|по отметкам)$/u, 'как прошёл мой день'],
    [/^(?:(?:подведи|подвести|подведем|подбей|дай|сделай|покажи|расскажи|хочу) )?(?:мне )?(?:итог|итоги)(?: за| по)?(?: (?:мой|моего|этого|сегодняшнего|сегодняшний))? (?:дня|день|сегодня)$|^(?:подведи|подвести|подведем) (?:итог|итоги)$/u, 'итоги дня'],
    [/^(?:(?:подведи|подвести|подведем|подбей|дай|сделай|покажи|расскажи|хочу) )?(?:мне )?(?:итог|итоги|сводк[ау])(?: за| по)?(?: (?:мою|моей|эту|этой|последнюю|прошедшую))? недел[юи]$/u, 'итоги недели'],
    [/^(?:(?:подведи|подвести|подведем|подбей|дай|сделай|покажи|расскажи|хочу) )?(?:мне )?(?:итог|итоги|сводк[ау])(?: за| по)?(?: (?:мой|моего|этот|этого|последний|прошедший))? месяц[а]?$/u, 'итоги месяца'],
    // «Мои записи за вчера», «где отметки за 19 декабря» — показать, а не записать за этот день.
    [new RegExp('^' + MY + '(?:запись|записи|отметк[аи])(?: (?:за|на|от|в|во))? ' + DATE + '$', 'u'), m => dayOf(m[1])],
    [DAY_PART, m => ({kind:'own', what:m[2] || m[3], when:m[1] || m[4], word:'что'})],
    [new RegExp('^(?:(?:а|и|напомни|скажи) )*(?:какие|какое|какой|что за|сколько) ' + PILLS + '\\S* (?:(?:я|мне) )*(?:' + DATE + ' )?(?:я )?(?:(?:вы)?пил[аи]?|принимал[аи]?|принял[аи]?)(?: ' + DATE + ')?$', 'u'), m => dayOf(m[1] || m[2] || 'сегодня')],
    [new RegExp('^' + MY + '(?:журнал|лент[ау]|день|итоги?|сводк[ау])(?: (?:за|на|от|в|во))? ' + DATE + '$', 'u'), m => dayOf(m[1])],
    [new RegExp('^(?:(?:а|и|напомни|скажи) )*что (?:я )?(?:' + DATE + ' )?(?:я )?(?:вы|по)?пил[аи]?$|^(?:(?:а|и|напомни|скажи) )*что (?:я )?(?:вы|по)?пил[аи]? (?:(?:за|на|в|во) )?' + DATE + '$', 'u'), m => dayOf(m[1] || m[2] || 'сегодня')],
    [/^как (?:у меня )?(?:прошла|прошел|проходит|идет) (?:моя |мой )?эт\S+ (неделя|месяц)$/u, m => 'что было ' + (m[1] === 'неделя' ? 'на этой неделе' : 'в этом месяце')],
    [new RegExp('^' + MY + '(?:журнал|лент[ау]|записи|отметки|итоги?|сводк[ау])(?: (?:за|на))? (вчера|сегодня)шний день$', 'u'), m => 'что я отметил ' + (m[1] || 'сегодня')],
    [/^как (?:у меня )?(?:прошла|прошел) (?:моя |мой )?(прошл\S+ (?:неделя|месяц))$|^(?:(?:покажи|дай|подведи|расскажи|открой|мне|мои) )*(?:итоги?|сводк[ау]|записи|отметки|журнал)(?: (?:за|по|на))? (прошл\S+ (?:недел\S|месяц\S?))$/u, m => 'что было ' + (/недел/.test(m[1] || m[2]) ? 'на прошлой неделе' : 'в прошлом месяце')],
    // «Что я вчера записывал», «что я делал в субботу», «что записано за вчера»: порядок слов любой, ответ — отметки этого дня.
    [new RegExp('^' + ASKS_DAY + '(?:(?:за|на|в|во) )?' + DATE + ' (?:(?:я|у меня|было|были|все) )*' + MARKED + '$', 'u'), m => dayOf(m[1])],
    [new RegExp('^' + ASKS_DAY + MARKED + '(?: (?:я|у меня|было|были|все))*(?: (?:за|на|в|во))? ' + DATE + '$', 'u'), m => dayOf(m[1])],
    [new RegExp('^' + MY + '(?:записи|отметки)(?: за| по)? (?:(?:эту|последнюю|прошедшую|этой) )?недел[юи]$', 'u'), 'итоги недели'],
    [new RegExp('^' + MY + '(?:записи|отметки)(?: за| по)? (?:(?:этот|последний|прошедший) )?месяц$', 'u'), 'итоги месяца'],
    [new RegExp('^' + MY + '(?:заметки|записи (?:из |в )?дневник[ае])$', 'u'), () => ({kind:'diary_list', when:'за месяц'})],
    [new RegExp('^' + MY + '(?:заметки|записи (?:из |в )?дневник[ае]) (за .+)$', 'u'), m => ({kind:'diary_list', when:m[1]})],
    [/^(?:где|куда делись|куда пропали|как (?:посмотреть|найти|увидеть))(?: (?:мне|мои|все|тут))* (?:записи|отметки)$/u, 'покажи мои записи'],
    [/^как(?: (?:мне|тут|здесь|можно))* (?:добавить|создать|завести|сделать)(?: (?:новый|свой|еще один|себе))* (счетчик|раздел)$/u, m => 'создай ' + m[1]],
    // «Когда была последняя прогулка», «когда я болел», «когда я пил кофе последний раз» — то же, что «когда последний раз …».
    [/^(?:а )?когда (?:у меня )?(?:был[аои]? )(?:у меня )?(?:мо\S+ |сам\S+ )?последн(?:ий|яя|ее|ие) (?!раз(?: |$))(.+)$/u, m => 'когда последний раз ' + m[1]],
    [/^(?:а )?когда я (\S+л(?:а|ся|ась)?(?: \S+){0,3}) (?:в )?последний раз$/u, m => 'когда я последний раз ' + m[1]],
    [/^(?:а )?когда я ((?!лег|лож|вста|просн|просып|засн|засып|усн|подн|спал|был)\S+(?:л|ла|лся|лась)(?: (?!(?:на|за|в|во|до|с|и|то)(?: |$)|\S+л(?:а|о|и|ся|ась|ось|ись)?(?: |$))\S+){0,2})$/u, m => 'когда я последний раз ' + m[1]],
    [/^(?:а )?когда я (\S+л(?:а|ся|ась)?(?: \S+)?) ((?:на|за|в) (?:\S+ )?(?:недел[яеию]|месяц[ае]?))$/u, m => 'в какие дни я ' + m[1] + ' ' + m[2]],
    [/^(?:а )?что (?:у меня )?(вчера|позавчера)$/u, m => 'что я отметил ' + m[1]],
    // «Какие теги были в субботу»: отметки названного дня. Про вчера и сегодня отвечает список тегов.
    [new RegExp('^(?:а )?какие(?: у меня)? теги(?: (?:у меня|я|были|стоят|стояли|отмечены|отметил[аи]?|отмечал[аи]?))*(?: (?:в|во|за))? ' + DATE + '$', 'u'), m => /^(?:вчера|сегодня)$/.test(m[1]) ? null : dayOf(m[1])],
    [/^(?:а )?(?:о чем|про что) (?:ты |с тобой )?(?:можешь|можно|умеешь)(?: мне)? (?:рассказать|говорить|поговорить|спросить|спрашивать)$/u, 'что ты умеешь'],
    [/^как (?:работа[ею]т|устроен[аы]?)(?: (?:тут|здесь|этот|эта|мой|моя))* (счетчик|тег|шкала|раздел)[иы]?$/u, m => 'что такое ' + m[1]],
    [/^(?:(?:как|где)(?: (?:мне|тут|здесь|можно))* )?(?:(?:поменять|сменить|изменить|переключить|поменяй|смени|измени|переключи) язык(?: приложения| интерфейса)?(?: на \S+)?|(?:удалить|удали) (?:мой |свой )?(?:аккаунт|профиль))$|^(?:открой|покажи|где)(?: мой)? аккаунт$/u, 'открой мой профиль'],
    [/^(?:как|можно ли|можно|хочу)(?: (?:мне|тут|здесь|можно))* (?:выгрузить|скачать|сохранить|экспортировать|перенести)(?: (?:мой|мои|все|весь|свои|свой))* (?:дневник|данные|записи|отметки)(?: (?:на телефон|в файл|на компьютер|себе|из приложения))?$/u, 'скачай дневник'],
    [/^(?:как|можно ли|можно|где|а)?(?: ?(?:мне|тут|здесь|можно))* ?(?:удалить|убрать|стереть|удали|убери|сотри)(?: (?:мою|свою|неправильную|неверную|лишнюю|ошибочную|старую|одну|эту))* (?:запись|отметку|записи|отметки)$/u, () => ({kind:'howto', what:'del'})],
    [/^(?:как|можно ли|можно|где|а)?(?: ?(?:мне|тут|здесь|можно))* ?(?:исправить|поправить|изменить|поменять|отредактировать|исправь|поправь|измени|поменяй)(?: (?:мою|свою|неправильную|неверную|ошибочную|старую|одну|эту))* (?:запись|отметку|оценку|записи|отметки|оценки)$/u, () => ({kind:'howto', what:'fix'})],
    [/^как (?:прошла|прошел|прошло|прошёл) (?:моя |мой |мое )?(прошл\S+ )?(понедельник|вторник|среда|четверг|пятница|суббота|воскресенье)$/u, m => 'что было в ' + (m[1] ? (/(?:а|ь)$/.test(m[2]) && m[2] !== 'воскресенье' ? 'прошлую ' : m[2] === 'воскресенье' ? 'прошлое ' : 'прошлый ') : '') + DAY_OF[m[2]]],
    [/^как (?:прош(?:ел|ла|ло) )?(?:вчера(?:шний)?|мой вчерашний)(?: прош(?:ел|ла|ло))?(?: (?:день|мой день))?$/u, 'что было вчера'],
    [/^(?:очисти|сотри|удали|убери|обнули)(?: (?:весь|мой|целый))* сегодняшний день$/u, 'очисти день'],
    [/^(?:очисти|сотри|удали|убери|обнули)(?: (?:весь|мой|целый))* вчерашний день$/u, 'удали всё за вчера'],
    [/^(?:удали|убери|сотри|вычеркни)(?: (?:мой|мою|мое))? последн(?:ий|юю|ее|яя) (?!(?:запись|отметку|отметка|сообщение|строк|действие|нажатие|раз|фраз|тренировк|прием))(\S+(?: \S+)?)$/u, m => 'убери ' + m[1]],
    [/^(?:что|как)(?: (?:мне|тебе|тут|здесь|с тобой))?(?: (?:можно|нужно|надо))?(?: (?:тебе|мне|с тобой|у тебя))? (?:говорить|сказать|писать|спрашивать|спросить|разговаривать|общаться|просить)(?: (?:с тобой|тебе|тебя|у тебя))?$|^(?:какие|покажи) (?:есть )?(?:команды|фразы)(?: (?:есть|ты (?:понимаешь|знаешь)|у тебя))*$|^(?:что|какие слова|какие фразы|какие команды) ты (?:понимаешь|знаешь)$/u, 'что ты умеешь'],
    [/^(?:а )?(?:это )?(?:точно )?(?:записалось|записал[аи]?сь|сохранилось|все записалось)(?: (?:отдельно|все|это))*(?: что я (?:делал[аи]?|отмечал[аи]?|говорил[аи]?).*)?$|^(?:а )?(?:что|чего) ты (?:уже |сейчас |там |все )?(?:записал|отметил|сохранил)$/u, 'что я отметил сегодня'],
    [new RegExp('^(?:мне )?(?:врач|доктор|терапевт|невролог|психиатр|эндокринолог|кардиолог|гинеколог|дерматолог|лор|хирург)\\S* (?:прописал|назначил|выписал)[аи]? (?:мне )?(?:курс |прием )?((?:(?!хочу|надо|нужно|буду|давай|и |я )\\S+ ?){1,8}?)(?:и )?(?:я )?(?:хочу|надо|нужно|буду|давай) (?:отмечать|записывать|фиксировать|отслеживать|вести)(?: (?:его|их|это|ее|прием|приемы|приема|каждый день|когда пью|как пью|как принимаю))*$', 'u'),
      m => { const name = m[1].replace(/ на (?:неделю|полторы недели|месяц|(?:\S+ )?(?:недел\S*|дн\S*|месяц\S*|курс\S*))(?= |$).*/u, '').replace(/ (?:по )?\d.*$/u, '').trim(); return name && name.split(' ').length <= 3 ? 'хочу отмечать ' + name : null; }],
    [new RegExp('^(?:запиши|сохрани|покажи|дай)? ?(?!а |и |ну |сколько|какая|какой|какие|как |что |.* ли |(?:мои |все |мне )*(?:заметк|запис|отметк|дневник|итог|сводк))(\\S+(?: \\S+){0,2}) (' + PERIOD + ')$', 'u'), m => ({kind:'counter_span', name:m[1], when:m[2]})]
  ];

  /* ═════ Справки: вопрос словами, которые база узнаёт ═════ */
  const FACTS = [
    [q => /коф(?:е|еин)/.test(q) && !/последн\S+ раз/.test(q) && /до (?:какого часа|скольки|какого времени)|после (?:какого часа|скольки|какого времени)|(?:во сколько|когда) (?:лучше |уже |надо |нужно |можно )*(?:не пить|перестать пить|пить последн|выпить последн|последн)|за сколько (?:часов |времени )?до сна/u.test(q), 'за сколько часов до сна не пить кофе?'],
    [q => /^(?:что (?:мне )?(?:можно |нужно |надо )?(?:с)?делать чтобы|как(?: мне)?(?: можно)?(?: все-таки)?|помоги(?: мне)?|посоветуй как|научи(?: меня)?)(?: (?:побыстрее|быстрее|быстро|скорее|поскорее|легче|легко|лучше|наконец|все-таки|нормально|сейчас|вовремя|вечером|ночью))* (?:уснуть|заснуть|засыпать)(?: |$)/u.test(q), 'не могу уснуть, что делать?'],
    [q => /^(?:(?:я )?хочу|как(?: мне)?(?: можно)?|что (?:мне )?(?:с)?делать чтобы|помоги(?: мне)?|посоветуй как|хотел[аи]? бы)(?: (?:наконец|все-таки|начать|нормально|всегда))* (?:(?:лучше|крепче|хорошо|нормально|глубже|спокойнее|спокойно|больше) (?:спать|высыпаться)|высыпаться|выспаться|(?:наладить|улучшить) (?:сон|режим сна))(?: |$)/u.test(q), 'как улучшить сон?'],
    [q => /^(?:дай|подскажи|покажи|посоветуй|предложи|нужн[оаы]|есть|какие есть|какое есть|хочу)(?: (?:мне|какое-нибудь|какую-нибудь|какие-нибудь|простое|быстрое|короткое|простую|быструю))* (?:упражнени\S*|техник\S*|практик\S*|способ\S*)(?: \S+)? (?:от|против|при|для снятия|чтобы снять) (?:тревог\S*|тревожност\S*|паник\S*|стресс\S*|волнени\S*)/u.test(q), 'что делать с тревогой?']
  ];
  // Чего в базе нет: честный отказ вместо справки о другом («как меньше сидеть в телефоне» получал совет для глаз).
  const PHONE = /^(?:как|что (?:с)?делать чтобы|помоги)(?: \S+){0,3} (?:меньше|реже|перестать|отвыкнуть|бросить|прекратить|не)(?: \S+){0,3} (?:телефон\S*|экран\S*|соцсет\S*|лент\S*|тикток\S*|инстаграм\S*|рилс\S*)$/u;
  const PHONE_ASK = 'как меньше сидеть в телефоне?', VAPE_ASK = 'вреден ли вейп?';
  const VAPE = /(?:^| )(?:вейп\S*|электронк\S*|электронн\S+ сигарет\S*|айкос\S*|снюс\S*|под систем\S*)(?: |$)/u;

  /* ═════ Просьбы и замечания боту ═════ */
  const WRONG = /^(?:(?:нет|да|ну|но|опять|снова|все|блин)[\s,]+)*(?:(?:ты|вы|бот) (?:меня |опять |снова |совсем |вообще |все )*не (?:так |то |туда )?(?:понял|поняли|понимаешь|понимаете)(?: меня)?|ты (?:все )?(?:перепутал|напутал|ошибся)|я (?:не (?:это|то|об этом|про это|так)|(?:совсем |вообще )?(?:другое|не об этом)) (?:просил[аи]?|имел[аи]? в виду|говорил[аи]?|сказал[аи]?|спрашивал[аи]?|хотел[аи]?)|я (?:просил|имел|говорил|спрашивал)[аи]? (?:в виду )?(?:не это|другое|совсем другое|не об этом)|(?:это )?(?:совсем |вообще )?не то(?: записал| что я просил[аи]?| что надо)?|(?:это |ты |записал |записано )*(?:совсем |вообще )?(?:не так|не туда|неправильно|неверно|не то)(?: (?:записал|записалось|записано|понял))?|ерунда(?: какая-то)?|чушь(?: какая-то)?)$/u;
  const TALK = [
    // «Не туда написал», «ошибся, это не сюда»: слова были не для Day. «Не туда записал» — замечание боту, это WRONG (диктовки, 28.12.2026).
    ['not_here', /^(?:(?:ой|упс|блин|извини|извините|прости|простите|сорри|пардон|нет|так|стоп|а|ну|я|ошибся|ошиблась|ошибка|ошибочка) )*(?:(?:это|я|мы|был[аои]?|сообщение|вообще|случайно|кажется|похоже|опять) )*(?:(?:не туда|не сюда|не в (?:тот|этот) (?:чат|дневник|бот)|не в то(?: приложение)?|не в ту программу|не тебе|не в дневник) (?:написал|сказал|отправил|попал|надиктовал|продиктовал|наговорил|говорил|хотел)[аи]?|не сюда|не в (?:тот|этот) (?:чат|дневник|бот)|не в то приложение|не тебе|не для (?:тебя|дневника|этого чата|этого дневника|дэй|day|записи)|(?:перепутал|спутал)[аи]? (?:чат|чаты|приложени[ея]|окно|окна|программ[уы]))$/u],
    ['about', /^(?:а )?(?:кто|что) так(?:ой|ая|ое) амурио$|^(?:а )?(?:кто|чья ты|чей ты) (?:тебя|это|этого бота|бота) (?:сделал|создал|придумал|написал|разработал|обучил)$|^(?:а )?(?:кем|чем) ты (?:создан|сделан|являешься)$|^(?:а )?ты (?:искусственный интеллект|нейросеть|ии|чат гпт|chatgpt|настоящий|программа|алгоритм)$/u],
    ['remind', /^(?:а |и )?(?:разбуди|разбудишь|будить|напоминай|будешь напоминать|можешь (?:разбудить|напомнить|напоминать))(?: |$)/u],
    ['keep', /^(?:а )?(?:сохрани|сохранить|запиши|записать|запомни|перенеси|скопируй)(?: (?:пожалуйста|мне|весь|всю|наш|нашу|этот|эту|это|все это|мой|текущий))* (?:разговор|диалог|чат|переписку|беседу)(?: .*)?$|^(?:сохрани|запиши|перенеси|отправь)(?: (?:это|все|все это|его))* в (?:диалоги|диалог|разговоры|архив(?: диалогов)?)$|^(?:а )?(?:сохрани|запиши|запомни|зафиксируй)(?: (?:пожалуйста|все|мне))*(?: то)? (?:что|о чем) мы (?:(?:сейчас|тут|здесь|сегодня|с тобой) )*(?:обсудили|обсуждали|говорили|поговорили|проговорили|решили|наговорили)$|^(?:а )?(?:где|куда) (?:сохраняется|хранится|лежит|сохраняются|хранятся) (?:наш |мой |этот )?(?:разговор|диалог|чат|переписка|диалоги|разговоры)$/u],
    ['person', /^(?:можно |хочу |давай |а )*(?:заведи|завести|создай|создать|сделай|сделать|веди|вести|открой|добавь|добавить|записывай|записывать)(?: (?:мне|еще|второй|отдельный|новый))* (?:дневник|профиль|аккаунт|день|раздел|записи|отметки|человека)?(?: |$)(?:для |за |на )?(?:мо(?:ей|его|их|ю) )?(?:жен[уыие]\S*|муж[ау]?|сын[ау]?|дочк[иеу]|дочер[иь]|дочь|ребен\S+|мам[ыеу]|пап[ыеу]|подруг[иеу]|друг[ау]|брат[ау]|сестр[ыеу]|бабушк[иеу]|дедушк[иеу]|родител\S+|другого человека|второго человека)$|^(?:а )?(?:можно|можешь|ты можешь)(?: ли)?(?: здесь| тут)? (?:вести|записывать|отмечать) (?:двоих|двух человек|нескольких|второго человека|другого человека)$/u],
    ['rule', /^(?:а )?(?:запомни|учти|имей в виду|помни)(?: (?:пожалуйста|что|на будущее))* (?:по (?:понедельник|вторник|сред|четверг|пятниц|суббот|воскресень|будн|выходн|утр|вечер)[а-я]*|кажд[а-я]+|я (?:никогда|всегда|обычно|не )|у меня (?:всегда|обычно)|мне (?:нельзя|не надо|не нужно)|(?:мой|моя|мое|мои) )(?: ?|$)|^(?:а )?(?:\S+ )?(?:считай|учитывай|принимай|пиши|записывай|отмечай) (?:(?:мне|всегда|теперь|дальше) )*\S+ (?:двойн\S+|тройн\S+|за (?:два|две|три|полтора)|как \S+)$|^(?:а )?\S+ (?:считай|учитывай|принимай) (?:всегда |теперь )?(?:двойн\S+|тройн\S+|за (?:два|две|три)|как \S+)$|^(?:а )?(?:всегда|каждый раз|больше (?:никогда )?не|никогда не|впредь|с этого момента|отныне) (?:меня )?(?:спрашивай|уточняй|записывай|отмечай|пиши|считай|показывай|говори|задавай|предлагай|переспрашивай)(?: |$)|^помнишь (?:о чем|что|как) мы (?:договорились|договаривались|решили)/u],
    ['send', /^(?:а )?(?:можешь |можно |как |хочу )*(?:отправь|отправить|пошли|послать|скинь|скинуть|перешли|переслать|покажи|показать|передай|передать)(?: (?:это|мне|мой|мою|мои|все|все это|эти|журнал|отчет|записи|данные|дневник|отметки|за неделю|за месяц))* (?:мо(?:ему|ей|им) )?(?:врач[ау]?|доктор[ау]|психолог[ау]|психотерапевт[ау]|психиатр[ау]|невролог[ау]|терапевт[ау]|тренер[ау]|жене|мужу|маме|семье|подруге|другу|кому-нибудь|специалист[ау])$|^(?:а )?(?:как|можно(?: ли)?|хочу)(?: мне)? (?:поделиться|делиться)(?: (?:этим|всем|моим|своим))*(?: (?:журналом|записями|дневником|отметками|отчетом|данными))?(?: с .+)?$/u],
    ['start', /^(?:а )?с (?:каких|какой|чего)(?: мне)?(?: лучше)? (?:шкал[ыау]?|тег[аов]*|отмет\S*)(?: мне)?(?: лучше)? (?:начать|начинать|начинают)$|^(?:а )?какие (?:шкалы|теги|отметки)(?: мне)? (?:лучше |нужно |надо |стоит |можно )*(?:завести|выбрать|взять|добавить|поставить|вести|отмечать|отслеживать)$|^(?:а )?(?:за чем|что)(?: мне)?(?: лучше| стоит| полезно| имеет смысл| бы)* (?:понаблюдать|наблюдать|последить|следить|отслеживать|отмечать|замечать)(?: в себе| за собой| каждый день)*(?: чтобы .+)?$/u],
    ['practice', /^(?:(?:а|ну) )?(?:подбери|посоветуй|дай|предложи|найди|покажи|какие(?: у тебя)?(?: есть| бывают)?|есть(?: ли)?|какую|порекомендуй|хочу)(?: (?:мне|у тебя|какую-нибудь|какие-нибудь|какая-нибудь|простую|короткую|легкую|быструю|небольшую|новую|сделать|попробовать))* (?:практик[уиа]|медитаци[юиюй]|дыхательн\S+ (?:упражнени\S+|практик\S+)|упражнени\S+ (?:на|для) (?:дыхани\S+|расслаблени\S+|осознанност\S+))(?: (?:на|для|от|перед|после|по|в|осознанности|дыхания|есть|сейчас).*)?$/u]
  ];
  const STEPS = /(?:^| )(?:шаг(?:и|ов|а|ам)?|шагомер\S*)(?: |$)/u;
  // «Кофе и нервы», «джетлаг и тренировки» — тема разговора, а не отметка. «Тренировка и сон», «кофе и головная боль» — записи дня, их не трогаем.
  const PAIR = /^(?:(?:а|про|о|об) )?([а-я-]+(?: [а-я-]+)?) и ([а-я-]+(?: [а-я-]+)?)$/u,
    THEME = /^(?:нерв(?:ы|ов|ами|ах)|нервозност\S*|джетлаг\S*|(?:сменн|ночн|посменн)\S+ (?:график\S*|работ\S*|смен\S*)|давлени[ея]|похудени[ея]|иммунитет\S*|беременност\S*|здоровь[ея]|потенци[яи])$/u,
    THEME_SLEEP = /^(?:сон|сна|сне)$/u, CAUSE = /^(?:кофе|кофеин\S*|чай|энергетик\S*|алкоголь|вино|пиво|экран\S*|телефон\S*|гаджет\S*|тренировки|спорт|стресс)$/u;
  function pairAsk(q) {
    const m = PAIR.exec(q); if (!m) return null;
    const [, x, y] = m, sleep = (a, b) => THEME_SLEEP.test(a) && CAUSE.test(b);
    if (THEME.test(y) || sleep(y, x)) return {kind:'pair', x, y, theme:y};
    return THEME.test(x) ? {kind:'pair', x, y, theme:x} : sleep(x, y) ? {kind:'pair', x:y, y:x, theme:x} : null;
  }
  // «Сколько шагов в день нужно», «10 000 шагов — это обязательно?» — о норме, а не о своих шагах: отвечает база знаний.
  const STEPS_NORM = /(?:^| )(?:нужн[оы]|надо|следует|необходимо|обязательн\S*|достаточно|хватит|хватает|норм[аыу]|рекоменд\S*|совету\S*|полезн\S*|миниму\S*|стоит|здоров\S*|похуде\S*)(?: |$)/u, STEPS_OWN = /(?:^| )(?:прош(?:ел|ла|ли)|сделал[аи]?|у меня|мои|моих|осталось|вчера|сегодня|в среднем|я(?! долж))(?: |$)/u, STEPS_DAY = /(?:^| )(?:(?:в|на) день|при \S+)(?: |$)/u;
  const SPORT_NEXT = /^(?:а )?(?:когда|во сколько)(?: (?:у меня|мне|будет|там))* (?:следующ\S+|ближайш\S+|очередн\S+) (?:тренировка|занятие|зал|спорт)$|^(?:а )?(?:когда|во сколько)(?: (?:у меня|мне|будет|там|моя|сегодня|завтра))* (?:тренировка|занятие)(?: (?:у меня|будет|сегодня|завтра))*$|^(?:а )?когда(?: мне| я| у меня)*(?: (?:снова|опять|следующий раз))? (?:в зал|на тренировку|тренироваться|тренируюсь)$|^(?:какая|покажи)(?: у меня)? (?:следующ\S+|ближайш\S+) (?:тренировка|тренировку)$/u;
  const SPORT_COUNT = /^(?:а )?сколько(?: у меня)?(?: еще)? (?:тренировок|занятий)(?: у меня)?(?: (?:запланировано|в плане|по плану|в расписании|стоит|намечено|будет|осталось))+(?: (?:на|в|до конца) (?:этой |эту |следующ\S+ )?недел[юеи])?$/u;
  const SPORT_LAST = /^(?:а )?(?:сколько|какой вес|какие веса|с каким весом|что)(?: я| у меня| было)* (?:жал[аи]?|приседал[аи]?|тянул[аи]?|поднимал[аи]?|подтягивал(?:ся|ась)|отжимал(?:ся|ась)|делал[аи]? (?:в зале|на тренировке)|брал[аи]?)(?: \S+){0,2} (?:в прошлый раз|в последний раз|на прошлой тренировке|на последней тренировке|вчера|позавчера)$/u;
  const SPORT_LINK = /^(?:а )?(?:почему|где|куда)(?: (?:мои|моя|мо[йе]))? (?:тренировк[аи]|занятия|пробежк[аи])(?: из (?:спорта|sport))?(?: (?:не (?:видно|видны|видна|появил\S+|отображ\S+|показыва\S+|пришл\S+|попал\S+|перен\S+)|нет|пропал\S+|делись|исчезли|из (?:спорта|sport)))(?: (?:в|из|на)? ?(?:day|дей|дэй|дне|дня|журнале|здесь|тут|спорта|sport))*$/u;
  const WEEKDAYS = ['воскресенье', 'понедельник', 'вторник', 'среду', 'четверг', 'пятницу', 'субботу'], MONTH_NAMES = ['январ', 'феврал', 'март', 'апрел', 'ма', 'июн', 'июл', 'август', 'сентябр', 'октябр', 'ноябр', 'декабр'];
  const PLAN = '^(?:а )?(?:что|(?:как(?:ие|ой) )?(?:у меня )?(?:мо[ий] )?план(?:ы)?|(?:мое )?расписание|(?:как(?:ая|ие|ое) )?(?:у меня )?(?:будет |будут )?(?:тренировк[аи]|занятие))(?: там| же)?(?: у меня)?(?: (?:запланировано|в планах|по плану|намечено|на|в|во|в расписании|стоит))*(?: у меня)? ';
  const PLAN_DAY = new RegExp(PLAN + '(сегодня|завтра|послезавтра|' + WEEKDAYS.join('|') + '|\\d{1,2} (?:' + MONTH_NAMES.join('|') + ')[а-я]*)(?: (?:по плану|в планах|запланировано|в расписании))?$', 'u');
  const PLAN_WEEK = new RegExp(PLAN + '(?:(?:эту|этой|следующ\\S+) )?недел[юе](?: (?:по плану|в планах|запланировано|в расписании))?$', 'u');
  // «Какие заметки вчера»: заметки дня и разделов показывает чат (recordAsk).
  const NOTES_OF = new RegExp('(?:^| )заметк(?:и|у)(?= ).* (?:сегодня|вчера|позавчера|' + DATE + ')$', 'u');
  const DIARY = new RegExp(ASK + '(?:что я (?:писал[аи]?|записывал[аи]?|написал[аи]?)(?: (?:в дневник|в дневнике|в заметках|в заметки|в блокнот))?|(?:покажи|найди|открой|прочитай|дай|какие(?: у меня)?(?: были)?)(?: (?:мне|мои|все|мой))* (?:заметки|записи (?:в|из) дневник[ае]|записи дневника|дневник|дневниковые записи)) (.+)$', 'u');
  const IDEA = /^\s*(?:запиши|запомни|сохрани|зафиксируй)(?:\s+(?:мне|мою|такую|новую|важную|одну))*\s+(идею|мысль|наблюдение|вопрос|цитату|воспоминание|сон)(?:\s*[:,—–-]+\s*|\s+(?:о том,?\s+)?что\s+)(\S[\s\S]*)$/iu;
  const IDEA_NAME = {идею:'Идея', мысль:'Мысль', наблюдение:'Наблюдение', вопрос:'Вопрос', цитату:'Цитата', воспоминание:'Воспоминание', сон:'Сон'};
  const TEACH = /^(?:(?:запомни|учти|знай)[\s,]+)?(?:что )?(?:когда|если) (?:я )?(?:говорю|скажу|пишу|напишу|называю)[\s,:]+(.+?)(?:[\s,]+|\s+[—–-]\s+)(?:то )?(?:это значит|это|значит|я имею в виду|имею в виду|означает)[\s,:]+(.+?)(?:[\s,]+(?:а )?не .+)?$/u;
  const SIMPLER = /^(?:(?:я|ничего|что-то|ну|а|блин)[\s,]+)*(?:(?:не (?:понял[аи]?|понятно|понимаю)|непонятно|сложно|заумно)[\s,]+)?(?:(?:объясни|скажи|расскажи|напиши|повтори|можно|давай|ответь)(?: мне| это| пожалуйста)*)[\s,]+(?:проще|попроще|покороче|короче|простыми словами|своими словами|по-простому|понятнее|еще раз(?: проще)?)$/u;
  const UNLESS = /^(?:(?:а|и|ну)[\s,]+)*(?:запиши|добавь|внеси|отметь|поставь)[\s,:]+(.+?)[\s,]+если (?:(?:я|ты|мы|его|ее|их|это|этого|там|вдруг|еще|уже)\s+)*не (?:записал|записывал|записан|внес|вносил|добавил|добавлял|отметил|отмечал|отмечен|ставил|поставил)[а-я]*(?:\s+(?:еще|его|ее|их|это|раньше|сегодня))*$/u;
  const UNLESS_FIRST = /^(?:(?:а|и|ну)[\s,]+)*если (?:(?:у меня|сегодня|там|вдруг|еще)\s+)*(.+?)\s+(?:(?:еще|сегодня|там|вдруг)\s+)*не (?:отмечен|записан|внесен|добавлен|стоит)[аоы]?(?:\s+(?:еще|сегодня))*[\s,]+(?:то\s+)?(?:отметь|запиши|добавь|поставь|внеси)(?:\s+(?:ее|его|их|это))?$/u;
  const WEIGHT = /^(?:(?:я|сегодня|утром|мой|вчера|взвесил(?:ся|ась)|встал[аи]? на весы|на весах|вешу|весы показали|вес)[\s,:—–-]+)+(?:сегодня |был |сейчас |уже |ровно |около )*(\d{2,3}(?:[.,]\d{1,2})?|\d{2,3} и \d)(?:\s*(?:кг|килограмм(?:а|ов)?|кило))?$/u;
  const UNDO = /^(?:(?:нет|ой|а|ну)[\s,]+)*(?:отмени|отменить|верни(?: как было| обратно)?|вернуть|откати)(?: (?:это|последнее|последнюю запись|последнюю отметку|запись|отметку|обратно|назад|действие))*$/u;
  const SHOTS = /^(?:(?:я|уже|сегодня|только что|утром|днем|вечером|еще|один|одно|одну)\s+)*(?:(?:выпил[аи]?|пил[аи]?|взял[аи]?|был|было|купил[аи]?)\s+)?(?:(?:один|одно|еще)\s+)?(?:(двойн(?:ой|ое))\s+(?:капучино|капуччино|эспрессо|латте|раф|американо|кофе|флэт уайт)|(?:капучино|капуччино|эспрессо|латте|раф|американо|кофе|флэт уайт)\s+(?:с|со|на|в)\s+(двумя|два|две|двух|тремя|три|трех|2|3)\s+(?:шот(?:ами|а|ах|ов)?|порци\S+))$/u;
  const USUAL_ASK = /^(.+?)[\s,]+(?:это|а это|как это)\s+(?:(ниже|выше|меньше|больше|хуже|лучше)\s+(?:обычного|обычной|моего обычного|чем обычно|среднего)|(как обычно|нормально для меня|обычно для меня)|(?:очень |слишком |совсем )?(?:мало|много|маловато|многовато|низко|высоко))$/u;
  // «Выпил кофе, который это по счёту?»: счёт бот называет вместе с записью («стало 2»).
  const NTH = /^((?=.*(?:\S+л(?:а|и|ся|ась|ись)?|еще|плюс|запиши|добавь|отметь|\d)(?: |$)).+?)(?:\s*,\s*(?:(?:и|а)\s+)?|\s+(?:и|а)\s+)(?:(?:(?:это|он|она|уже) )*(?:который|какой|какая|которая|какое)(?: (?:это|уже|он|она|сегодня|за сегодня|за день|по сч[её]ту))+|сколько(?: (?:это|всего|уже|получается|вышло|стало|теперь|их|у меня|было|кофе|чая|раз|сигарет|чашек|за сегодня|сегодня|за день))+)$/u;
  const AS_USUAL = /^(.+?)[\s,]+(?:(?:такая же |такой же |так же |все )?как (обычно|всегда|вчера))$/u;
  const RIGHT = /^(?:(?:ну|вот|да|теперь|сейчас|о|ага|угу)[\s,]+)*(?:все (?:верно|правильно|так|точно)|верно|правильно|так и есть|именно(?: так)?|точно)$/u;

  /* ═════ Реплики, в которых записывать нечего ═════ */
  const PRAISE = /^(?:спасибо(?: (?:тебе|большое|огромное|за [а-я]+(?: [а-я]+)?))*[\s,.!]+)?(?:(?:ну|вот|да|ого|вау|о|ты|какой ты|какой|какая|просто|очень|все|бот|сегодня ты)[\s,]+)*(?:молодец|молодчина|умница|умничка|(?:самый )?(?:лучший|крутой|умный|полезный)(?: бот| помощник)?|хорош(?:ий|ая) (?:бот|помощник|работа|ответ|вопрос)|отличн(?:ый|ая) (?:бот|помощник|работа|ответ|вопрос)|хорошо (?:работаешь|сделано|придумано)|мне нравится как ты [а-я]+|(?:(?:очень|реально|сильно) )?(?:мне )?(?:(?:очень|реально|сильно) )?помог(?:аешь)?(?: мне)?|так держать)(?:[\s,]+(?:спасибо|бот|молодец|так и (?:записывай|продолжай|держи)|продолжай|дальше так же|отлично|супер))*$/u;
  const BYE = /^(?:(?:ну|все|ладно|хорошо|ок|окей|спасибо)[\s,.!]+)*(спокойной ночи|доброй ночи|пока(?:-пока)?|до завтра|до свидания|до встречи|до вечера)(?:[\s,]+(?:бот|амурио))?$/u;
  const THANKS = /^(?:(?:ну|да|вот|о|так|все|теперь|хорошо|ладно|ок|окей|понятно|ясно|понял[аи]?|принято|угу|ага|супер|отлично|класс|классно|здорово|круто|прекрасно)[\s,.!]+)+(?:большое |огромное )?(?:спасибо|спс|благодарю)(?:[\s,]+(?:большое|огромное|тебе|бот|амурио))*$/u;
  // «Ну всё», «на сегодня всё»: человек закончил, записывать нечего (карта ситуаций 194).
  const DONE = /^(?:(?:ну|вот|и|так|а|да|ладно|ок|окей|хорошо|на сегодня|на этом|на сейчас|пока(?: что)?|это|у меня)[\s,]+)*(?:все|хватит|достаточно|больше ничего|закончили)(?:[\s,]+(?:пока(?: что)?|на сегодня|на этом|на сейчас|спасибо|хватит|больше ничего|закончили))*$/u;
  const FINE = /^(?:(?:ну|да|вот|о|так|все|теперь)[\s,]+)*(?:хорошо|ладно|ок|окей|понятно|ясно|понял[аи]?|принято|да|угу|ага|договорились|согласен|согласна|супер|отлично|класс|классно|здорово|круто|прекрасно)$/u;
  const LOST = /^(?:(?:ну|это|этот|эту|эм+|э+|м+|короче|в общем|так|вот|а|и|как его|как ее|как там его|как там|как это|как же|как бы|типа|самое|это самое|забыл[аи]? слово|получается|значит|то есть|блин|слушай|там|тут|еще|сегодня я|я сегодня)[\s,.…]*)+$/u;
  const REMARK = /^(?:(?:а|ну|кстати|между прочим|вообще-то|оказывается|говорят|я слышал[аи]?|слышал[аи]?|я читал[аи]?|читал[аи]?|знаешь|а ты знаешь|ты знаешь)[\s,]+)+(?:что[\s,]+)?(.{8,})$/u;
  const REMARK_AS = [[/(?:син\S+ свет|экран|телефон|гаджет)\S*.*(?:мелатонин|сон|сна|спать|засып)/u, 'синий свет мешает спать?']];

  /* ═════ Плохо прямо сейчас: своей отметки нет — ответ из базы, а не «в дневник» ═════ */
  const HELP_TAIL = '(?:[\\s,]+(?:помоги|помогите|что делать|как быть|мне|сейчас|прямо сейчас|очень|сильно|опять|снова))*$';
  const NOW = '^(?:(?:у меня|меня|мне|я|очень|сильно|так|как-то|сейчас|никак|просто|что-то|опять|снова|кажется|похоже|начинается|началась|накрывает|накрыла|накрыло)[\\s,]+)*';
  const HELP = [
    ['panic', new RegExp(NOW + '(?:паник[ауи]|паническ[а-я]+ атак[ауи]|паникую)' + HELP_TAIL, 'u'), 'что делать при панической атаке?'],
    ['calm', new RegExp(NOW + '(?:(?:не могу|не получается|не выходит)(?: никак)? успокоиться|трясет от тревоги|тревожно(?=[\\s,]+(?:помоги|помогите|что делать|как быть))|сильная тревога|волна тревоги|помоги(?:те)?(?: мне)? успокоиться)' + HELP_TAIL, 'u'), 'что делать с тревогой?'],
    ['awake', new RegExp(NOW + '(?:(?:не могу|не получается|не выходит)(?: никак)? (?:уснуть|заснуть)|не спится|сна ни в одном глазу)' + HELP_TAIL, 'u'), 'не могу уснуть, что делать?']
  ];
  const LOW = new RegExp(NOW + '(?:(?:чувствую себя|мне|ощущаю себя) ?(?:очень |так |совсем )?одинок\\S*|одиноко(?: по вечерам| вечерами)?|грустно|тоскливо|(?:паршиво|погано|скверно|тяжело|тоскливо|пусто) на душе|на душе (?:очень |так |как-то )?(?:паршиво|погано|скверно|тяжело|тоскливо|пусто|грустно)|плохое настроение|настроение (?:плохое|ужасное|на нуле|паршивое|никакое)|(?:совсем |вообще )?ничего не (?:хочется|хочу|радует)|(?:нет|пропал[ао]?)(?: никакого)? (?:желани[яе]|настроени[яе])(?: ни на что| что-либо делать)?)(?:[\\s,]+(?:сегодня|сейчас|опять|снова|совсем|очень|весь день|по вечерам))*$', 'u');

  /* ═════ Несколько дел в одной фразе ═════ */
  const NEIGHBOR = /^(?:(?:я|потом|еще|сегодня|утром|днем|вечером|затем|и|а)\s+)*(?:пробежал(?:ся|ась)?[аи]?|пробежка|бегал[аи]?|проплыл[аи]?|(?:по)?плавал[аи]?|отжал(?:ся|ась)|отжимал(?:ся|ась)|подтянул(?:ся|ась)|подтягивал(?:ся|ась)|приседал[аи]?|присел[аи]?(?= (?:\d|со? штанг))|(?:по|вы)?жал[аи]?(?= (?:\d|сотк|штанг|леж))|потренировал(?:ся|ась)|жим|присед|становая|съел[аи]?|поел[аи]?|скушал[аи]?|позавтракал[аи]?|пообедал[аи]?|поужинал[аи]?|перекусил[аи]?)(?=\s|$)/u;
  const FIX = /^(?:(?:а|и|еще|но)\s+)*(?:(?:исправь|поправь|измени|поменяй)\s+\S+.*\s+на\s+\S+|\S+(?:\s+\S+)?\s+(?:исправь|поправь|измени|поменяй)\s+на\s+\S+)$/u;
  const FIX_AND = /^(\S+(?:\s+\S+){0,2}?\s+не\s+\S+?\s*,?\s+а\s+[^\s,]+)(?:\s*,\s*|\s+(?=(?:и|а|плюс)\s))(?:(?:и|а|ещё|еще|также|плюс)\s+)*(\S.*)$/iu;
  /* «Энергия средне, а вчера сколько было?»: отметка и вопрос о записях одной фразой. Раньше бот отвечал, а отметка терялась молча;
     теперь отметка пишется, потом ответ (законы бота, 23.12.2026). «Тревога сильная, что делать?» — просьба о совете, её не режем. */
  const LOG_WHEN = '(?:вчера|позавчера|сегодня|раньше|до этого|обычно|в среднем|за (?:сегодня|вчера|день|неделю|месяц)|в прошлый раз|на (?:этой|прошлой) неделе|в (?:понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье))';
  const LOG_ASK = new RegExp('^(?:(?:а|и|но|ну|кстати|слушай|скажи|подскажи|напомни|это|у меня|мне|я|уже|всего|' + LOG_WHEN + ') )*(?!(?:что|как) (?:делать|быть)(?: |$))(?:[а-я]{3,} ){0,2}(?:(?:во )?скольк[оиу]|как(?:ой|ая|ое|ие)|котор(?:ый|ая|ое)|когда|как часто|что (?:я|было|еще))(?: |$)|^(?:(?:а|и|но|ну) )*(?:(?:я|' + LOG_WHEN + ') )+[а-я]+л(?:а|ся|ась)?$', 'u');   // и «а вчера я умывался?»
  const LOG_WORD = new RegExp('(?:^| )(?:' + LOG_WHEN + '|уже|всего|итого|раз|был[аои]?|осталось|я)(?: |$)', 'u');
  const LOG_ADVICE = /(?:^| )(?:можно|нельзя|нужно|надо|лучше|стоит|должн\S+|нормальн\S+|норма|хватит)(?: |$)/u;
  const NO_FACT = /(?:^| )(?:сколько|скольки|как|какой|какая|какое|какие|почему|зачем|отчего|когда|где|кто|чем|что|покажи|скажи|расскажи|напомни|найди|сравни|удали|убери|открой|если)(?: |$)/u;
  /* «меньше тревоги, когда гуляю?» — вопрос о связи, а не отметка */
  const COMPARE = /(?:^| )(?:меньше|больше|лучше|хуже|чаще|реже|легче|тяжелее|быстрее|дольше)(?: |$)/u;
  function factAsk(raw) {
    const text = String(raw || '').trim();
    if (text.indexOf('?') < 0 || !/^[^?]+\?+$/u.test(text)) return null;
    for (const m of text.matchAll(/\s*(?:[,;]|[.!…]+|\s[—–-])\s+/gu)) {
      const fact = text.slice(0, m.index).trim(), ask = text.slice(m.index + m[0].length).replace(AND, '').trim();
      if (!fact || NO_FACT.test(flat(fact)) || COMPARE.test(flat(fact)) || /(?:^| )по счету(?: |$)/u.test(flat(ask))) continue;
      if (LOG_ASK.test(flat(ask)) && LOG_WORD.test(flat(ask)) && !LOG_ADVICE.test(flat(ask))) return {kind:'fact_ask', fact, ask};
    }
    return null;
  }
  function parts(raw) {
    const both = !/\?/.test(raw) && FIX_AND.exec(String(raw).trim().replace(/[.!…]+$/u, ''));
    if (both) return {kind:'parts', fix:both[1], other:both[2]};
    const list = String(raw).replace(/[.!…]+\s*$/u, '').split(/\s*[,;]\s*(?:(?:и|а|но|а еще|и еще|еще|потом)\s+)?|\s+(?:и еще|а еще|и|а)\s+/iu).map(x => x.trim()).filter(Boolean);
    if (list.length < 2 || list.length > 8 || /\?/.test(raw)) return null;
    const fix = list.filter(x => FIX.test(bare(x))), near = list.filter(x => NEIGHBOR.test(bare(x)));
    if (fix.length === 1 && list.length === 2) return {kind:'parts', fix:fix[0], other:list.find(x => x !== fix[0])};
    const own = list.filter(x => !near.includes(x)).join(', '), kb = globalThis.HappyKnowledge;
    // «Съел вечером суши и утром плюс полтора кило, как такое может быть» — один вопрос с готовой справкой, а не еда и запись (24.12.2026).
    if (kb?.exact?.(raw) && !kb.find(own)) return null;
    if (near.length && near.length < list.length) return {kind:'parts', near, own};
    return null;
  }
  /* «гулял сорок минут»: тег «Прогулка» есть, а минуты он не хранит. what — фраза без времени */
  const AMOUNT = '(?:\\d+(?:[.,]\\d+)?|один|одну|два|две|три|четыре|пять|шесть|семь|восемь|девять|десять|пятнадцать|двадцать(?: пять)?|тридцать(?: пять)?|сорок(?: пять)?|пятьдесят)';
  const LASTS = new RegExp('(?:^|\\s)((?:(?:на|около|примерно|где-то|почти|целый|целых|минут)\\s+)*(?:полчасика|полчаса|полтора\\s+часа|(?:' + AMOUNT + '\\s+)?(?:час(?:а|ов|ик|ика)?|минут(?:ы|у|ок)?|мин)(?:\\s+(?:и\\s+)?' + AMOUNT + '\\s*(?:минут[ыу]?|мин))?))(?=\\s|$)', 'u');
  const ASIDE = /(?:^| )(?:перед|после|до) (?:работ\S+|уч[её]б\S+|школ\S+|занят\S+|тренировк\S+|зал\S*|сн\S+|душ\S*)(?= |$)/u;
  function timed(q) {
    const m = LASTS.exec(q);
    if (!m || /^ (?:ночи|утра|дня|вечера)(?: |$)/u.test(q.slice(m.index + m[0].length)) || /(?:^| )(?:сколько|назад|через|раз|до|после|каждый|каждую|каждое)(?: |$)/u.test(q.replace(ASIDE, ' '))) return null;
    const what = (q.slice(0, m.index) + ' ' + q.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim().replace(ASIDE, ' ').trim();
    return what && what.split(' ').length <= 4 && !LASTS.test(what) ? {kind:'timed', what, lasts:m[1].trim()} : null;
  }
  const FOOD = /(?:^| )(?:каш\S*|суп\S*|борщ\S*|щи|салат\S*|гречк\S*|рис\S?|макарон\S*|паст[аыуе]|курин\S*|куриц\S*|мяс\S*|котлет\S*|рыб\S*|лосос\S*|яйц\S*|яичниц\S*|омлет\S*|творо\S*|сыр\S*|хлеб\S*|бутерброд\S*|йогурт\S*|фрукт\S*|банан\S*|яблок\S*|овощ\S*|картош\S*|пюре|пицц\S*|бургер\S*|блин\S*|овсянк\S*|пельмен\S*|сосиск\S*|колбас\S*|шаурм\S*|суши|ролл\S*|печень\S*|шоколад\S*|торт\S*|морожен\S*)(?= |$)/u;

  /* ═════ Еда списком ═════
     «Два яйца и чай», «запиши отсюда: гречка 200» — без «съел» бот предлагал дневник (диктовки, 28.12.2026). Еду ведёт Meal.
     Одно слово без количества («борщ», «яблоко») не трогаем: так называют и свою отметку. Только напитки — тоже прежние правила.
     Слова с окончаниями: «каша», но не «кашель», «ягоды», но не «ягодицы», «сыр», но не «сыро». Сахара здесь нет: «сахар 6» — анализ. */
  const DISH = '(?:' + ['каш(?:а|и|у|ей|ка|ку|ки)', 'рис(?:а|ом)?', 'плов(?:а|ом)?', 'паст(?:а|ы|у|ой)', 'суп(?:а|ом|ы|чик|чика)?', 'щ(?:и|ей)', 'мяс(?:о|а|ом|цо)', 'рыб(?:а|ы|у|ой|ка|ки|ку)', 'сыр(?:а|ом|ы|ок|ка|ки|ков)?',
    'печень(?:е|я|ем|ка|ки|ку)', 'печенек', 'печенк[аиу]', 'джем(?:а|ом)?', 'мед(?:а|ом)?', 'гриб(?:ы|ов|ами)', 'ягод(?:а|ы|ами)?', 'миндал(?:ь|я|ем)', 'блин(?:а|ы|ов|чик[а-я]{0,2})', 'сал(?:о|а|ом)', 'масл(?:о|а|ом)', 'слив(?:а|ы)', 'суши', 'нут(?:а|ом)?', 'манго', 'киви', 'кешью', 'мюсли', 'оливье', 'пюре',
    '(?:овсянк|гречк|перловк|пшенк|манк|булгур|кускус|киноа|макарон|спагетти|лапш|лагман|картош|картофел|борщ|солянк|бульон|рассольник|окрошк|харчо|шурп|шашлык|котлет|тефтел|фрикадел|голубц|куриц|курочк|грудк|крылышк|индейк|говядин|свинин|баранин|стейк|лосос|семг|форел|тунец|тунц|скумбри|сельд|селедк|минта|кревет|кальмар|яйц|яиц|яич|омлет|творо|сырник|сулугуни|брынз|моцарел|молок|кефир|ряженк|йогурт|сметан|сливк|хлеб|булоч|булк|батон|лаваш|лепеш|бутерброд|сэндвич|сендвич|тост|круассан|пирог|пирож|торт|кекс|пряник|вафл|вафель|конфет|шоколад|морожен|зефир|мармелад|халв|варень|запеканк|олад|пельмен|вареник|хинкал|хачапури|чебурек|сосис|сардел|колбас|ветчин|бекон|шаурм|шаверм|бургер|гамбургер|чизбургер|пицц|ролл|нагетс|наггетс|салат|винегрет|огур|помидор|капуст|морков|кабач|баклажан|броккол|фасол|горох|горош|чечевиц|кукуруз|авокадо|хумус|овощ|фрукт|яблок|яблоч|банан|груш|апельсин|мандарин|виноград|персик|абрикос|хурм|ананас|арбуз|дын|клубник|малин|черник|вишн|черешн|изюм|кураг|чернослив|финик|орех|ореш|фундук|арахис|фисташ|семеч|чипс|сухарик|попкорн|гранол|хлопь)[а-я]{0,5}'].join('|') + ')';
  const BREW = '(?:ча[йяюе][а-я]{0,2}|кофе[а-я]{0,2}|латте|капучино|какао|сок[а-я]{0,2}|компот[а-я]{0,2}|морс[а-я]{0,2}|кисел[а-я]{1,2}|лимонад[а-я]{0,2}|кол[аыу]|вод[аыу]|водич[а-я]{2,3}|смузи|коктейл[а-я]{1,2})';
  const MUCH = '(?:\\d+(?:[.,]\\d+)?|пол|половин[а-я]{1,2}|полтор[аы]|од(?:ин|на|но|ну)|дв[ае]|три|четыре|пять|шесть|семь|восемь|девять|десять|пятнадцать|двадцать|тридцать|сорок|пятьдесят|шестьдесят|семьдесят|восемьдесят|девяносто|сто|двести|триста|четыреста|пятьсот|пар[ау]|несколько|немного|чуть-чуть|кус(?:ок|ка|ки|очек|очка)|ломтик[а-я]{0,2}|тарел[а-я]{2,3}|миск[аиу]|чаш[а-я]{2,3}|круж[а-я]{2,3}|стакан[а-я]{0,3}|порци[а-я]|лож[а-я]{2,3}|горст[а-я]{1,2}|пач[а-я]{2,3}|бан[а-я]{2,3}|бутыл[а-я]{2,3}|пакет[а-я]{0,3}|упаков[а-я]{2,3}|дол[а-я]{2,3}|плитк[аиу]|(?:\\d+ ?)?(?:г|гр|грамм[а-я]{0,2}|кг|кило|килограмм[а-я]{0,2}|мл|миллилитр[а-я]{0,2}|л|литр[а-я]{0,2}|шт|штук[аиу]?))';
  const SORT = '(?!зубн)[а-я-]+(?:ый|ий|ой|ая|яя|ое|ее|ые|ие|ого|его|ую|юю|ых|их|ым|им|ыми|ими)';
  const MENU_LEAD = /^(?:(?:ну|вот|так|слушай|пожалуйста|и|а|еще|потом|сегодня) )*(?:(?:запиши|запишем|записать|отметь|добавь|внеси|запомни|зафиксируй)(?: (?:мне|пожалуйста|отсюда|сюда|еще|еду|в еду|что))*[\s:,—–-]+)?(?<when>(?:(?:вчера|позавчера|утром|днем|вечером|ночью) ?)*)(?:(?:я )?(?:завтракал|обедал|ужинал)[аи]?[\s:,—–-]+)?/u;
  const ATE_IT = /^(?:я )?(?:(?:съел|поел|скушал|выпил|попил|пил|допил|доел)[аи]?|ем|пью|доедаю|допиваю) (?=\S)/u;
  const ATE_TOLD = /^(?:я )?(?:съел|поел|скушал|выпил|попил|пил|допил)[аи]? /u;   // «съел гречку 200, погулял» — каждое со своим словом: это прежние правила
  const MENU_PART = new RegExp('^(?:(?:и|а|еще|потом|плюс|где-то|примерно|около|там|вот) )*(?<drink>(?<much>(?:' + MUCH + ' )+)?(?:' + SORT + ' ){0,3}(?:(?<dish>' + DISH + ')|(?<sip>' + BREW + ')))(?: ' + DISH + ')?(?: ' + SORT + '){0,2}(?: (?:на|без|из|в|по) [а-я]+)?(?: вкрутую| всмятку)?(?: со? (?:' + SORT + ' ){0,2}(?:(?<by>' + DISH + ')|[а-я]+)(?: ' + SORT + ')?)?(?<more>(?: ' + MUCH + ')+)?$', 'u');
  const FOR_TIME = /(?: (?:около|примерно|где-то|почти))?(?: (?:\d+|од(?:ин|ну)|дв[ае]|три|четыре|пять|десять|пятнадцать|двадцать|тридцать|сорок|пятьдесят|полтора))? (?:мин|минут[ауы]?|час(?:а|ов|ик)?|полчаса)$/u;   // «погулял час»
  const ADDS = /^(?:молок|слив|мед|лимон|варень)/u;   // «кофе с молоком» — чашка кофе, а не еда
  /* Части о еде: {text, solid, own} — слова человека, еда это или напиток, и что в них может быть своей отметкой («кофе» в «кофе с круассаном»).
     rest — остальное, when — «вчера», «утром» в начале. Еды нет или это одно слово — null. Свои ли это отметки, смотрит чат. */
  function menu(raw) {
    const said = low(raw).replace(/[.!…\s]+$/u, ''), told = String(raw).toLocaleLowerCase('ru').replace(/[«»"„“”]/g, ' ').replace(/\s+/g, ' ').trim();   // told — то же с «ё», для ответа
    if (/\?/.test(said)) return null;
    const rest = [], eaten = [], own = text => told.substr(said.indexOf(text), text.length), [open] = MENU_LEAD.exec(said), when = MENU_LEAD.exec(said).groups.when.trim();
    const mark = /(?:отметь|добавь|внеси|зафиксируй) /u.test(open);   // «отметь овощи и фрукты» — просьба о своей отметке, «добавь два яйца» — еда
    let clear = 0, plain = 0;
    for (const text of said.replace(MENU_LEAD, '').split(/\s*[,;+]\s*(?:(?:и|а|еще|потом|плюс) )*|\s+(?:и еще|а еще|и|плюс)\s+|\.\s+/u).map(x => x.trim()).filter(Boolean)) {
      const what = text.replace(ATE_IT, ''), g = MENU_PART.exec(what)?.groups;
      if (!g) { rest.push(own(text)); continue; }
      const by = !!g.by && !(g.sip && ADDS.test(g.by));
      if (!ATE_TOLD.test(text)) plain++;
      eaten.push({text:own(what), solid:!!g.dish || by, own:own(g.sip && by ? g.drink : what)});
      if (g.dish && (g.much || g.more) || by && !mark) clear++;
    }
    return plain && eaten.some(x => x.solid) && (clear || eaten.length > 1 && !mark) ? {eaten, rest, when} : null;
  }

  /* ═════ Вопрос и просьба без знака «?» ═════
     Диктовка знак теряет, и «что выпить от изжоги» бот предлагал записать в дневник. Здесь только явные начала вопроса:
     «как же я устал», «когда гулял, встретил друга», «какой прекрасный день», «сколько можно работать» остаются рассказом. */
  const INTRO = /^(?:(?:а|и|ну|так|вот|слушай|смотри|скажи|подскажи|объясни|поясни|расскажи|ответь|напомни|пожалуйста|интересно|мне|хочу|хотел[аи]?|бы|узнать|знать|спросить|вопрос|можешь|сказать|подсказать|объяснить|рассказать|не подскажешь|подскажешь|(?:ты )?(?:случайно )?не знаешь|знаешь|как (?:ты )?(?:думаешь|считаешь))[\s,:]+)+(?=\S)/u;
  const VERB = '(?!(?:путь|мать|часть|пять|шесть|девять|десять|опять|чуть|хоть|ночь|дочь|речь|память|усталость|радость|новость|кровать|бодрость|сонливость|слабость|тревожность|\\S+надцать|\\S+дцать) ?)[а-я]+(?:ть|ти|чь)(?:ся|сь)?';
  const CUE = '(?:лучше|можно|нужн[аоы]?|нужен|надо|стоит|следует|должен|должн[аоы]|полезн\\S*|вредн\\S*|опасн\\S*|нормальн\\S*|норм[аыу]|быва[ею]т|есть|считается|считаются|влия[ею]т|помога[ею]т|действу[ею]т|работа[ею]т|называется|значит|означает|отлича[ею]тся|завис[ия]т|хватает|привод[ия]т|ведет|нужны|содержится|усваивается|длится|берется|берутся|появля[ею]тся|возника[ею]т|происходит|выбрать|завести)';
  const WHAT = '^(?:как|что|чем|где|куда|когда|кого|кому|зачем|отчего|откуда|какой|какая|какое|какие|какую|каким|каких|сколько|(?:с|со|от|из|из-за|из за|для|до|за|через|на|в|во|к|по|о|об|у) (?:чего|чем|что|сколько|скольки|какого|каком|какой|каких|каким|какие|чему|кого))';
  const INSIDE = '(?: (?!тем |я |мы |же |только |бы |ни |угодно |то |ж |\\S+л(?:а|о|и|ся|ась|ось|ись)? )\\S+){0,3}? ';
  const Q = [
    new RegExp(WHAT + INSIDE + VERB + '(?: |$)', 'u'), new RegExp(WHAT + INSIDE + CUE + '(?: |$)', 'u'),
    /^зачем (?:человеку|людям|организму|телу|мозгу)(?: |$)|^кто (?:придумал|изобрел|открыл)(?: |$)/u,
    /^(?:можно|нужно|надо|стоит|правда|вредно|полезно|нормально|опасно|есть|бывает|хватит|хватает|влияет|влияют|помогает|помогают|поможет|помогут|работает|действует|должен|должна|должны|может|могу|можем|обязательно|реально|возможно|плохо|хорошо|важно|лучше|много|мало|достаточно|считается|действительно|имеет) ли (?!это )(?!.*(?:^| )(?:было|не знаю)(?: |$))/u,
    /^(?:что|кто) (?:такое|такой|такая|такие)(?: |$)|^(?:что|кто) это (?:такое|такой|значит)|^в чем (?:разница|смысл|причин|польза|вред|отлич|прав|секрет)|^чем (?:\S+ )?(?:отлича|полез|вред|опас|хорош|плох|грозит)/u,
    /^почему(?! то(?: |$))(?!.*(?:^| )(?:так(?:ой|ая|ие)|никто|никому|вечно|одинок\S*|несчаст\S*|все (?:так|против|плохо|идет)|жизнь)(?: |$))(?! (?:же |это |сегодня |опять |снова |вдруг )*(?:мне|я|меня) (?:\S+ ){0,2}(?:груст|печаль|тоск|плохо|паршив|хренов|тошно|обидно|пусто|больно|реву|плачу|устал)\S*(?: (?:сегодня|сейчас|опять|снова|все|время|постоянно|стало|становится))*$)/u,
    /^сколько(?! то(?: |$)| всего (?:я|мы|сделал|успел|случил|произош|было|сегодня|за сегодня))/u,
    /^(?:где|куда)(?: (?:мне|мои|моя|мой|мое|тут|здесь|все|находятся|находится|лежат|лежит|хранятся|хранится|искать|делись|пропали|исчезли|подевались))+ (?:запис|отметк|заметк|шкал|тег|счетчик|настройк|данные|раздел|дневник|журнал|статистик|график|истори|кнопк|правил)/u,
    /^(?:где|куда) (?:запис|отметк|заметк|шкал|тег|счетчик|настройк|данные|раздел|дневник|журнал|статистик|график|истори|кнопк|правил)/u,
    /^(?:как|насколько) часто(?: |$)|^с какой частотой(?: |$)/u,
    /^(?:не )?(?!мало )\S+л(?:а|о|и|ся|ась|ось|ись)? ли (?!бо(?: |$))/u,
    /^какое сегодня число$|^какой сегодня день(?: недели)?$/u
  ];
  // «Какое у меня было давление на прошлой неделе», «сколько было кофе вчера» — вопрос о записях, а не рассказ.
  const WAS = /^(?:какой|какая|какое|какие|каким|какую|сколько|где|во сколько|когда(?! (?:\S+ ){6}))(?: именно)? (?:у меня (?:тогда |там )?(?:было|была|был|были)|(?:было|был|была|были) у меня|(?:был|была|было|были) (?:мой|моя|мое|мои))(?: |$)|^сколько (?:было|вышло|получилось|набралось) \S+(?: \S+)? (?:вчера|позавчера|сегодня|за |на (?:этой|прошлой)|в )/u;
  // Не вопрос, хоть и начинается с вопросительного слова: восклицание, «когда … , то …», «чем больше, тем лучше», «не знаю, как …».
  const WOW = '(?:счастье|удовольствие|кайф|лень|ужас|кошмар|красота|радость|прелесть|жесть|позор|облегчение|наслаждение|глупость|тоска|скука|мука|дурак|дура|молодец|блаженство|благодать|бред|стыд)';
  const FEEL = '(?:надоел[оаи]?|тяжело|приятно|сложно|трудно|хорошо|здорово|классно|круто|страшно|обидно|жаль|жалко|лень|скучно|грустно|плохо|больно|неохота|люблю|ненавижу|устал[аи]?|рад[а]?|повезло|красиво|вкусно|мило|чудесно|прекрасно|замечательно|неприятно|странно)';
  const EXCLAIM = new RegExp('^как(?:ой|ая|ое|ие) (?:же |это |все-таки )?' + WOW + '(?: |$)|^как (?:мне |нам |же |это |все-таки |иногда |порой )*' + FEEL + '(?: |$)|^сколько (?:же )?можно(?: \\S+)?$|^сколько (?:же )?стоят мои |^сколько (?:всего|всякого|всякой всячины|работы|проблем|забот)(?: \\S+){0,2} (?:навалил|накопил|свалил|случил|произош|нападал|набрал)\\S*(?: \\S+){0,2}$|^сколько (?:раз (?:говорить|повторять|себе|я себе|обещал)|лет сколько|(?:сил|нервов|радости|счастья|эмоций|впечатлений|шума|дел|народу|людей)(?: |$))', 'u');
  const NO_ASK = /(?:^| )(?:смысл жи\S+|не знаю|не понимаю|не помню|непонятно|не могу понять|хочется|охота|было)(?: |$)|^чем .* тем |^как (?:пить дать|знать$|сказать$|говорится|назло|обычно|всегда|только|раз |следует|будто|бы|же)|^что (?:и говорить|сказать$|ни|бы ни|угодно|ж(?: |$))|^(?:как|что|где|куда|когда|сколько|чем|почему|зачем|кто|какой|какая|какие|кому)(?:-| )(?:то|нибудь)(?: |$)/u;
  // «А сколько я сегодня работал?» — тот же вопрос без «а». «А за месяц?», «а когда не гуляю?» — продолжение прежнего, его не трогаем.
  const AND = /^(?:(?:а|и|ну|но|да|так|вот)[\s,]+)+/iu;
  const AND_ASK = /^(?:(?:во|на|за|со|с) )?(?:сколько|скольки|что|чем|кто|где|куда|когда|почему|зачем|отчего|как(?:ой|ая|ое|ие|ую|им)?) (?:.* )?(?:был[аои]?|у меня|я (?:\S+ )*?\S+л(?:а|и|ся|ась|ись)?)(?: |$)/u;
  function plainAsk(raw) {
    const text = String(raw == null ? '' : raw).replace(AND, '');
    return text !== raw && AND_ASK.test(flat(text)) ? text : raw;
  }
  function asks(raw) {
    const text = String(raw == null ? '' : raw);
    if (/\?/.test(text) || !/[а-яё]/iu.test(text)) return false;
    // Вопрос — первая часть фразы: «какая погода, надо гулять» — не вопрос.
    const all = bare(text), said = all.replace(INTRO, ''), head = said.split(/\s*[,;:]\s*/)[0];
    if (/^(?:расскажи|объясни|поясни|посоветуй|порекомендуй|научи)(?: |$)/u.test(all)) return true;
    return WAS.test(head) || !NO_ASK.test(flat(said)) && !EXCLAIM.test(flat(said)) && Q.some(re => re.test(head));
  }
  // «Что приготовить на ужин» — это к Meal, а не вопрос о разделе «Ужин».
  const COOK = /^(?:(?:а|и|ну|подскажи|посоветуй|скажи)\s+)*(?:что|чего|чем)(?: (?!я |мы )\S+){0,3}? (?:приготовить|сготовить|поесть|съесть|покушать|перекусить|поужинать|пообедать|позавтракать)(?: |$)|^(?:(?:а|и|ну)\s+)*(?:что|чего|сколько) (?:я )?(?:(?:сегодня|вчера|утром|днем|вечером|уже) )*(?:я )?(?:съел|ел|поел|кушал|скушал)[аи]?(?: |$)|(?:^| )рецепт\S*(?: |$)/u;
  // «Когда я последний раз ел рыбу» — тоже к Meal, если такой отметки в Day нет.
  const ATE = /^(?:а )?(?:(?:когда|как давно|сколько раз|как часто)(?: (?:я|последний раз))*|что (?:мы|вы)(?: (?:вчера|сегодня))?) (?:(?:по|съ)?ел[аи]?|кушал[аи]?)(?: (\S+(?: \S+){0,4}))?$/u;
  // «Открой настройки», «где журнал»: экраны приложения по названию.
  const OPEN = /^(?:(?:а|ну|пожалуйста)\s+)*(?:открой|покажи|открыть|перейди (?:в|на|к)|зайди в|где(?: (?:у тебя|тут|здесь|находится|находятся|найти|посмотреть|мой|моя|мои))*|как (?:открыть|найти|попасть (?:в|на)|зайти в|посмотреть))(?: (?:мне|мой|мою|мои))* (.+)$/u;
  const SCREENS = [['settings', /^настройк[иу](?: (?:приложения|day))?$/], ['day-chat-rules', /^(?:правила(?: (?:бота|чата))?|примеры(?: фраз)?|инструкци[яю])(?: пожалуйста)?$/],
    ['day', /^(?:день|главн(?:ая|ую|ый)(?: (?:страниц[ау]|экран))?)$/], ['trends', /^(?:журнал|статистик[ау]|график[иа]?|календарь|истори[юя](?: отметок)?)$/], ['links', /^связи$/],
    ['sport', /^(?:(?:amurio |амурио )?(?:sport|спорт)|(?:мои )?тренировк[иу])$/], ['meal', /^(?:(?:amurio |амурио )?(?:meal|мил|миил)|(?:дневник )?ед[уыа])$/], ['mind', /^практик[иу]$/]];
  // Поручение, которого бот не умеет: «поставь таймер», «отключи уведомления», «найди рецепт». Отметку просят другими словами.
  // «Сделай пометку: …» — это запись, а не поручение: заметка идёт в заметку дня, остальное разбирается само.
  const JOT = /^(?:(?:а|и|ну|слушай|пожалуйста|давай)[\s,]+)*(?:сделай|сделать|поставь|оставь)(?: мне)?(?: небольшую| короткую)? (пометку|пометочку|заметку|заметочку|запись|отметку)(?: (?:что|о том,? что))?(?:\s*[:—–-]\s*|,?\s+)(\S.*)$/iu;
  const ORDER_TO = /^(?:(?:а|и|ну|слушай|пожалуйста|ты|бот|можешь|мне)[\s,]+)*(?!сделай (?:мне )?(?:\S+ )?(?:пометку|заметку|запись|отметку))(?:открой|покажи|включи|выключи|отключи|найди|позвони|посчитай|составь|сделай|придумай|проанализируй|проверь|закрой|запусти|останови|настрой|синхронизируй|обнови|загрузи|распечатай|подключи|нарисуй|построй|переключи|установи|заблокируй|скачай|выгрузи|(?:поставь|заведи|включи) (?:таймер|секундомер|будильник)|открыть|показать|включить|выключить|отключить|найти|позвонить|посчитать|составить)(?: |$)/u;

  // «Кого я встретил в субботу», «с кем я гулял вчера», «во сколько я пришёл домой в пятницу»: такое есть только в дневнике.
  const STORY = /^(?:(?:а|и|ну|напомни|скажи|подскажи|не помнишь) )*(?:(?:(?:с|у|к|ко|о|об|про|за|от|для|на|в) )?(?:кого|кем|кому|ком|что|чем|чего|какой|каком|какую)(?: \S+)?|куда|где|откуда|(?:во|до|со) скольк[иоу]|когда)(?: (?:же|именно|еще|там|тогда|вчера|позавчера))* (?:я|мы) (?!(?:\S+ ){0,3}?(?:(?:по|съ)?ел[аи]?|кушал[аи]?)(?: |$))(?:\S+ ){0,3}?\S+(?:л|ла|ли|лся|лась|лись)(?: |$)/u;
  const LI = /^(?:(?:а|и|не помнишь|скажи) )*(?:не )?(?!мало )\S+л(?:а|о|и|ся|ась|ось|ись)? ли(?: |$)/u;
  function first(raw) {
    if (!/[а-яё]/iu.test(String(raw || ''))) return null;
    const q = flat(raw), b = bare(raw), split = factAsk(raw);
    if (split) return split;
    let m = IDEA.exec(String(raw));
    if (m) return {kind:'idea', name:IDEA_NAME[low(m[1])], text:m[2].trim()};
    const s = slept(raw);
    if (s) return s;
    const ask = sleepAsk(q) || sleepNoun(flat(hoursLong(raw))) || sleepSpan(q);
    if (ask) return ask;
    const sleptHow = !/\?/.test(String(raw)) && sleptFor(flat(hoursLong(raw)));   // «Спал плохо, часов пять», «спал 7:30»: длительность названа, шкала сна не нужна
    if (sleptHow && (sleptHow.how || hoursLong(raw) !== String(raw) || sleptHow.kind === 'slept_for' && /(?<![а-яё])поспал/iu.test(raw))) return sleptHow;   // «поспал шесть часов» — ночь, а не дневной сон
    m = !/\?/.test(String(raw)) && JOT.exec(String(raw).trim());
    const book = m && /^в (?:мой )?дневник[е]?(?:\s*[:—–-]\s*|,?\s+)(\S.*)$/iu.exec(m[2]);
    if (book) return {kind:'as', text:'запиши в дневник: ' + book[1]};
    if (m && !/^(?:в|во|на|к|за|о|об|по)\s/iu.test(m[2])) return {kind:'as', text:/^(?:помет|замет)/iu.test(m[1]) ? 'добавь заметку ' + m[2] : m[2]};
    if (HEAR.test(b)) return {kind:'hear'};
    if (SURE.test(b) && (/\?\s*$/.test(String(raw)) || /^(?:\S+ )*ты(?: |$)/u.test(b))) return {kind:'sure'};
    if (SOURCE.test(q)) return {kind:'source'};
    if (HOW_DEL.test(q)) return {kind:'howto', what:'del'};
    if (CAN_DEL.test(q)) return {kind:'del_last'};
    m = ATE.exec(q);
    if (m) return {kind:'ate', what:m[1]};
    for (const [re, to] of SAME) {
      m = re.exec(q);
      const hit = m && (typeof to === 'function' ? to(m) : to);
      if (hit) return typeof hit === 'string' ? {kind:'as', text:hit} : hit;
    }
    const after = follow(raw);
    if (after) return after;
    m = new RegExp('^(?:а )?как (?:мне |тут |здесь |можно |лучше |правильно )*(?:записывать|отмечать|записать|отметить|вести|фиксировать) (?:прием )?(?:мо[ейию]\\S* )?(' + MED + '\\S*)(?: .*)?$', 'u').exec(q);
    if (m) return {kind:'med_how', name:/^лекарств/.test(m[1]) ? 'лекарство' : m[1]};
    m = new RegExp('^(?:(?:мне|врач|доктор|терапевт|невролог|сегодня|вчера) )*(?:назначил[аи]?|прописал[аи]?|выписал[аи]?|посоветовал[аи]?|начал[аи]? (?:пить|принимать)|пью|принимаю) (?:пить |принимать |новые |новое |новый )?(\\S+(?: [a-zдес]\\d{0,2}(?= ))?)(?: (?!как )\\S+){0,5} как (?:(?:мне|его|ее|их|это|тут|здесь|лучше|правильно|теперь) )*(?:отмечать|записывать|отметить|записать|вести|фиксировать)$', 'u').exec(q);
    if (m) return {kind:'med_how', name:/^(?:лекарств|таблет|препарат)/.test(m[1]) ? 'лекарство' : m[1]};
    for (const [fits, ask_] of FACTS) if (fits(q)) return {kind:'fact', q:ask_};
    // Ответ в базе появился (1.4: «Как меньше сидеть в телефоне?», «Вреден ли вейп?») — отвечает он, а не отказ. Нет его — отказ прежний.
    const kb = globalThis.HappyKnowledge, inBase = x => !!kb?.exact?.(x), vapeCard = VAPE.test(q) && kb?.find?.(raw);
    if (PHONE.test(q)) return inBase(PHONE_ASK) ? {kind:'fact', q:PHONE_ASK} : {kind:'no_fact', about:'screen'};
    if (vapeCard && VAPE.test(flat(vapeCard.q))) return {kind:'fact', q:raw};
    if (VAPE.test(q) && /(?:^| )(?:вред\S*|(?:без)?опас(?:ен|н\S*)|хуже|лучше|можно ли|как бросить|что будет)(?: |$)/u.test(q)) return /(?:^| )(?:вейп|электрон|под систем)/u.test(q) && inBase(VAPE_ASK) ? {kind:'fact', q:VAPE_ASK} : {kind:'no_fact'};
    if (WRONG.test(b)) return {kind:'wrong'};
    for (const [kind, re] of TALK) if (re.test(q)) return {kind};
    const pair = !/[,.;]/.test(String(raw).trim().replace(/[.!?]+$/, '')) && pairAsk(q);
    if (pair) return pair;
    if (STEPS.test(q) && !/^(?:первы|следующ|план|шаг за шагом)/.test(q) && !((STEPS_NORM.test(q) || STEPS_DAY.test(q) && inBase(raw)) && !STEPS_OWN.test(q) && (/\?/.test(String(raw)) || /(?:^| )(?:сколько|как(?:ая|ой|ое|ие)|ли|зачем|почему)(?: |$)/u.test(q)))) return {kind:'steps', asked:/\?\s*$/.test(String(raw)) || /(?:^| )(?:сколько|какой|где|как|покажи|есть ли|считаешь|видишь)(?: |$)/u.test(q)};
    if (SPORT_NEXT.test(q)) return {kind:'sport_next'};
    if (SPORT_COUNT.test(q)) return {kind:'sport_count'};
    if (SPORT_LAST.test(q)) return {kind:'sport_last'};
    if (SPORT_LINK.test(q)) return {kind:'sport_link'};
    m = PLAN_DAY.exec(q);
    // «Что сегодня» без слова о плане — вопрос об отметках; «что в пятницу» — о ближайшей, и кнопка про прошедшую.
    const near = m && !/сегодня|завтра/.test(m[1]);
    if (near && /^(?:а )?что (?:там )?(?:(?:на|в|во) )?(?:\d+ )?\S+$/u.test(q)) return {kind:'plan_day', day:m[1], past:true};
    if (m && (/завтра/.test(m[1]) || /план|запланир|намеч|расписан/.test(q) || m[1] !== 'сегодня' && /(?:^| )у меня(?: |$)|^(?:какие )?тренировки/.test(q) || near && /тренировк|занятие/.test(q))) return {kind:'plan_day', day:m[1]};
    if (PLAN_WEEK.test(q) && /план|запланир|намеч|расписан|тренировк/.test(q)) return {kind:'sport_count'};
    if (/^(?:а )?(?:какая|какой|что|когда)(?: (?:была|было|у меня|я))*(?: (?:моя|мой|сама))? (?:последн\S+|сам\S+ последн\S+) (?:запись|отметка)(?: (?:в day|в журнале))?(?: (?:была|вчера|сегодня|ночью|вечером|перед сном|на ночь|этой ночью|вчера вечером))*$|^(?:что|когда) я (?:последн\S+|в последний раз) (?:записал|отметил|записывал|отмечал)[аи]?(?: что-нибудь| что-то)?(?: (?:вчера|сегодня|ночью))?$/u.test(q))
      return {kind:'last_mark', night:/ноч|сном|вчера/.test(q)};
    m = !NOTES_OF.test(q) && DIARY.exec(q);
    if (m) return {kind:'diary_list', when:m[1]};
    m = TEACH.exec(b);
    if (m) return {kind:'teach', word:m[1].replace(/[\s,]+$/, ''), means:m[2].trim()};
    if (SIMPLER.test(b)) return {kind:'simpler'};
    if (/^(?:а )?сравни(?:ть|м)? \S+ .*(?:и|с|со) \S+/u.test(q)) return {kind:'compare', text:q.replace(/^(?:а )?сравни(?:ть|м)? /u, 'сравни ')};
    m = UNLESS.exec(b) || UNLESS_FIRST.exec(b);
    if (m) return {kind:'unless', what:m[1].trim()};
    if (UNDO.test(b)) return {kind:'undo'};
    if (WEIGHT.test(b) && /вес|взвес|вешу/.test(b)) return {kind:'weight'};
    m = SHOTS.exec(b);
    if (m) return {kind:'shots', n:m[1] ? 2 : /^(?:дв|2)/.test(m[2]) ? 2 : 3};
    m = USUAL_ASK.exec(b);
    if (m) return {kind:'usual', what:m[1].trim(), than:m[2] || ''};
    m = NTH.exec(b);
    if (m) return {kind:'nth', what:m[1].trim()};
    m = !/\?/.test(String(raw)) && AS_USUAL.exec(b);
    if (m) return {kind:'as_usual', what:m[1].trim(), like:m[2]};
    if (RIGHT.test(b)) return {kind:'right'};
    // «Сколько стоит кофе» — цена, а не справка о кофеине; «сколько стоит спать» — совет.
    if (/^(?:а )?(?:сколько (?:сейчас )?сто(?:ит|ят)|поч[её]м|какая цена) (?!мои |\S+(?:ть|ться|ти|чь)(?: |$))/u.test(q)) return {kind:'order'};
    // «Что я вчера купил, то сегодня съел» — рассказ: после вопроса идёт вторая часть.
    m = (/\?/.test(String(raw)) || !/л(?:а|и|ся|ась|ись)?(?: [^,;]*)?[,;]/u.test(b)) && STORY.exec(q);
    const day = m && WHEN.exec(' ' + q);
    if (day && !/следующ|завтра/.test(q)) return {kind:'diary_list', when:day[1]};
    const mark = /\?\s*$/.test(String(raw)), own = ownAsk(q, mark) || whether(q, mark);
    if (own) return own;
    // «Сколько кофе» при своём счётчике — сколько отмечено сегодня, а не справка о кофеине.
    m = /^(?:(?:а|и|ну|покажи|скажи|напомни) )*сколько (?:(?:у меня|я|всего|уже|там) )*(\S+(?: \S+)?)$/u.exec(q);
    if (m && !ADVICE.test(m[1]) && !/(?:^| )(?:сегодня|день)(?: |$)|[а-я](?:ть|ться|ти|чь)(?: |$)/u.test(m[1])) return {kind:'own_now', what:m[1]};
    const eaten = menu(raw), told = parts(raw) || (/[,;]|\s(?:и|а|но)\s/u.test(low(raw).replace(/(час(?:а|ов)?) и (?=\S+(?: \S+)? минут|полчаса)/u, '$1 ')) ? null : timed(q));
    return eaten ? {kind:'food', ...eaten, told} : told;
  }
  function last(raw) {
    if (!/[а-яё]/iu.test(String(raw || ''))) return null;
    const q = flat(raw), b = bare(raw);
    for (const [about, re, ask] of HELP) if (re.test(q)) return {kind:'help', about, q:ask};
    if (LOW.test(q)) return {kind:'low', q:'плохое настроение, что делать?'};
    const long = !/\?/.test(String(raw)) && sleptFor(q);
    if (long) return long;
    let m;
    if (PRAISE.test(b)) return {kind:'praise'};
    if (THANKS.test(b)) return {kind:'thanks'};
    m = BYE.exec(b);
    if (m) return {kind:'bye', said:m[1]};
    if (DONE.test(b)) return {kind:'done'};
    if (RIGHT.test(b) || FINE.test(b)) return {kind:'fine'};
    if (LOST.test(b)) return {kind:'lost'};
    m = REMARK.exec(b);
    if (m && !asks(raw)) { const as = REMARK_AS.find(x => x[0].test(m[1])); return {kind:'remark', q:as ? as[1] : m[1].replace(/[\s,.]+$/, '') + '?'}; }
    m = /^(?:на )?(завтрак|обед|ужин|перекус|полдник)(?: (?:был|была|было|были))?\s*(?:[:—–-]+|\s)\s*(\S.+)$/u.exec(b);
    if (m && FOOD.test(' ' + m[2])) return {kind:'food'};
    m = OPEN.exec(b);
    const screen = m ? SCREENS.find(x => x[1].test(m[1])) : SCREENS.slice(0, 2).find(x => x[1].test(b));
    if (screen) return {kind:'open', screen:screen[0]};
    if (ORDER_TO.test(b) || /^(?:который|сколько)(?: сейчас)? (?:час|времени)(?: сейчас)?$/u.test(q)) return /калори|ккал|кбжу|белк|углевод/.test(q) ? {kind:'food'} : {kind:'order'};
    if (COOK.test(q)) return {kind:'cook'};
    // «Был ли я у врача в пятницу», «звонил ли я маме вчера»: своей отметки нет — остаётся дневник этого дня.
    const day = (LI.test(q) || /\?\s*$/.test(String(raw)) && whether(q, true)) && WHEN.exec(' ' + q);
    if (day) return {kind:'diary_list', when:day[1]};
    const li = LI.test(q) && whether(q);
    if (li && li.what.split(' ').length < 3) return {kind:'own_none', what:li.what};
    const own = ownAsk(q);
    if (own && own.word && !EXCLAIM.test(q) && own.what.split(' ').length < (own.word === 'как' ? 2 : 3) && !/(?:^| )(?:день|дни|неделя|месяц|утро|вечер|ночь|дела|жизнь|люд\S+|раз|\S+(?:о|[аеиуы]л|[аеиуы]л[аи]))$/u.test(own.what)) return {kind:'own_none', what:own.what};
    if (asks(raw)) return {kind:'asked'};
    return null;
  }

  /* ═════ Ответы ═════
     api — LIVE_API из chat.js: пузырь, вопрос, прежний путь фразы (submit), справка, соседние приложения.
     ctx.prior — вопрос бота, который был открыт; ctx.open — тот же вопрос, если он об отметке: после своего дела бот его повторяет.
     Не вернул дело (false) — фраза идёт по прежним правилам. */
  const SAY = {
    hello:'Да, слушаю.', notYet:'Пока нет, жду ответа на вопрос.', wait:'Жду. Ничего не записываю, пока не скажешь.',
    wrong:'Скажи по-другому, например «%e» или «что я отметил вчера».', wrongUndo:'Убрать последнюю запись',
    notHere:'Хорошо, не записываю.', notHereSaved:'Понял, это не сюда. Последняя запись пока на месте.',
    lost:'Что отметим? Скажи просто, например «%e».',
    praise:'Рад помочь!', fine:'Хорошо. Если это об отметке, назови шкалу, например «%e».', ok:'Хорошо.',
    keep:'Переписка остаётся здесь, пока открыт Day, отдельно её не сохраняю. Важное скажи так: «запиши в дневник: …», и оно останется.',
    someone:'Понял, речь о другом человеке.', pet:'Понял, речь не о тебе.',
    person:'Дневник здесь один, для одного человека. Другому человеку нужен свой вход в Happy.',
    rule:'Запоминать такие правила пока не умею. Ничего не записал.',
    send:'Отправить сам не могу. Сделай картинку журнала или скачай данные: их можно переслать.', picture:'Картинка журнала', data:'Скачать данные',
    start:'Начни с одной шкалы и отмечай её раз в день. У тебя уже есть: %s.', startNone:'Начни с одной шкалы и отмечай её раз в день.', pick:'Подобрать шкалы', watch:'Начать наблюдение', mark:'Отметить «%s»',
    practice:'Готовых практик у меня нет. В «Осознанности» можно завести свою и поставить её в расписание. Сделаешь, скажи: «запиши практику: дыхание 5 минут».', open:'Открыть «Осознанность»',
    steps:'Шагов в Day нет: с телефона они сюда не приходят.',
    weight:'Вес из чата пока не пишу. Добавь его в «Замерах тела».', body:'Открыть замеры тела',
    minutes:'Минуты тег «%s» не хранит, отметил только сам факт.', tablets:'Сколько таблеток, тег не хранит.',
    later:'«%s» скажи ещё раз после ответа.',
    simpler:'Скажи, что объяснить проще: повтори вопрос другими словами.', short:'Коротко: ',
    low:'Записать это в дневник? Ещё могу рассказать, что помогает при плохом настроении.', lowYes:'В дневник', lowTip:'Что помогает', lowNo:'Не надо',
    teach:'Свои слова запоминаю только для тегов. Тега «%s» у тебя нет.', teachScale:'Свои слова запоминаю только для тегов, а «%s» — шкала. Скажи, например, «%e».', teachMake:'Завести тег «%s»',
    med:'Отмечай его тегом: заведи тег один раз, потом говори «принял %s», и я поставлю отметку с временем.', medHas:'Тег «%s» уже есть. Скажи «принял %s», и я поставлю отметку с временем.',
    undone:'Отменил последнюю запись.', back:'Вернул: %s.', undoNone:'Отменять нечего.', already:'Уже отмечено · ', again:'Сегодня уже есть: %s. Добавить ещё?', add:'Добавить', no:'Не надо', left:'Хорошо, ничего не добавил.',
    few:'Отметок «%s» пока мало, сравнить не с чем.', usual:'«%s» за последние 4 недели чаще всего «%u», отметок %n. «%v» — %c.',
    asUsual:'«%s» за последние 4 недели чаще всего «%u». Отметить «%u»?', asYesterday:'Вчера последняя отметка «%s» была «%u». Отметить «%u»?', other:'Другая оценка',
    noDiary:'%d записей в дневнике нет.', diary:'В дневнике за %d:', openDiary:'Открыть дневник',
    noNight:'Сна за ночь на %d в записях нет.', lastEvening:' Последняя запись вечером была в %t: %e. Во сколько был отбой, по ней не видно.', noNightHint:' Скажи, например, «лёг в час, встал в восемь», и запишу.',
    sleepSpan:'Сон, %p: в среднем %m. Ночей в записях: %n.', noNights:'Сна за %p в записях нет.',
    ownNone:'Не нашёл «%s» среди твоих шкал, тегов и счётчиков.', cook:'Еда, продукты и рецепты в Meal.', train:'Тренировки и упражнения в Sport.', howDel:'Назови отметку, например «удали отметку %s», или скажи «удали последнюю запись».', howFix:'Скажи, что поменять, например «%s не %a, а %b».',
    tracker:'Данные из %s.', byHand:'Записано с твоих слов.', has:'%n Твои слова записать в заметку дня?', toNote:'В заметку дня', keepNight:'Хорошо, оставил как есть.',
    bed:'Отбой %b. Скажи, во сколько был подъём, и запишу сон.', rise:'Подъём %r. Какая оценка у шкалы «%s»? Время поставлю вместе с ней.',
    goodNight:'Спокойной ночи!', bedNow:' Утром скажи, например, «встал в 8», и запишу сон.',
    noLast:'Записей пока нет.', noLastNight:'Прошлым вечером и ночью записей нет.', last:'Последняя запись: %d, %t, %e.',
    sportOff:'Расписание приходит из Happy Sport, а связи с ним сейчас нет. Проверь её в настройках.', sportNone:'В плане на ближайшие две недели тренировок нет. План ведёт Sport.',
    next:'Следующая тренировка: %p.', week:'На %w запланировано %n:', weekNone:'На %w тренировок в плане нет.', plans:'%d в плане:', wasOn:'Отметки за %d', plansNone:'%d в плане ничего нет. Day видит расписание тренировок и практик, других планов у него нет.',
    sets:'Подходы и веса хранит Sport.', lastWorkout:' Последняя тренировка в Day: %d, «%t».',
    link:'Связь с Sport включена. Сюда приходят законченные тренировки, когда есть интернет.', linkNew:' Нет новой? Закончи её в Sport и открой Day ещё раз.', linkOff:'Связь с Sport выключена, поэтому тренировок здесь нет. Включить?', turnOn:'Включить'
  };
  const fill = (text, v) => text.replace(/%([a-z])/g, (all, k) => v[k] ?? all);
  const clean = x => DaySpeech.clean(x);
  const quote = x => '«' + x + '»';
  const line = (box, text) => { const row = document.createElement('strong'); row.textContent = text; box.append(row); };
  const stemOf = w => w.length > 5 ? w.slice(0, -2) : w.length > 3 ? w.slice(0, -1) : w;
  // Своё название в другой форме слова: «экранного времени» — «Экранное время».
  const named = (list, said, nameOf) => {
    const have = clean(said).split(' ');
    return list.filter(x => clean(nameOf(x)).split(' ').every(w => have.some(h => h === w || h.startsWith(stemOf(w)) || h.length > 2 && w.startsWith(stemOf(h)))));
  };
  // Пример — из шкал самого человека: «энергия средне».
  function example() {
    const keys = DayChatMarks.current().scales || [], m = DB.metrics.find(x => keys.includes(x.k)) || DB.metrics[0];
    const words = m ? DaySpeech.choices(m) : [], mid = words[Math.floor((words.length - 1) / 2)];
    return m && mid ? m.t.toLocaleLowerCase('ru') + ' ' + mid.label : 'нет сил';
  }
  const care = () => typeof SelfCare !== 'undefined' && SelfCare.data ? SelfCare.data() : HappyCare.init(DB, todayISO());
  const events = d => { try { return jEvents(d).filter(x => /^\d{2}:\d{2}/.test(x.t) && !(x.src && x.src[1] === 'hk')).map(x => ({...x, at:x.t.slice(0, 5)})).sort((a, b) => a.at < b.at ? -1 : a.at > b.at ? 1 : 0); } catch (e) { return []; } };
  const eventText = x => { const more = x.pills?.length ? x.pills.slice(0, 2).join(', ') : x.sub || ''; return quote(x.title + (more ? ': ' + more : '')); };
  const lastEvening = date => [...events(isoAdd(date, -1)).filter(x => x.at >= '18:00').map(x => ({...x, d:isoAdd(date, -1)})), ...events(date).filter(x => x.at < '05:00').map(x => ({...x, d:date}))].at(-1);
  const WEEKDAY = ['в воскресенье', 'в понедельник', 'во вторник', 'в среду', 'в четверг', 'в пятницу', 'в субботу'];
  const weekday = d => new Date(d + 'T12:00:00').getDay();
  const planText = p => p.title + ', ' + WEEKDAY[weekday(p.date)] + ' ' + ruDate(p.date) + (p.start ? ' в ' + p.start.slice(11, 16) : '') + (p.minutes ? ', ' + p.minutes + ' мин' : '');
  const plansOf = (from, to) => { const out = []; for (let d = from; d <= to; d = isoAdd(d, 1)) for (const p of HappyCare.activity(care(), d).plans) out.push({...p, date:d}); return out; };
  const sportOn = () => HappyCare.activity(care(), todayISO()).connected || plansOf(todayISO(), isoAdd(todayISO(), 14)).length > 0;
  const lastWorkout = () => { for (let i = 0, d = todayISO(); i < 60; i++, d = isoAdd(d, -1)) { const w = HappyCare.activity(care(), d).workouts.at(-1); if (w) return {...w, date:d}; } return null; };

  /* Сон словами — day.sleep с src:'manual': Журнал пишет «записан вручную», его же читают выгрузка и вопрос «сколько я спал».
     Ночь из Apple Health словами не переписываем, кроме подъёма: слова человека о нём главнее трекера (Астамур 28.12.2026) и живут рядом
     с его данными — more-night.js. Остальное сказанное о такой ночи — в заметку дня, если он скажет. */
  const night = date => { const c = slOf(date); return c && c.asl ? c : null; };
  const byHand = c => c.man && !c.summaryOnly;
  const nightText = (date, c) => 'Ночь на ' + ruDate(date) + ': ' + (c.b && c.w ? 'отбой ' + c.b + ', подъём ' + c.w + (c.said && c.w !== c.own ? ' с твоих слов (по трекеру ' + c.own + ')' : '') + ', ' : '') + 'сон ' + durRu(c.asl) + '. '
    + (c.late && !c.said ? 'Трекер выключен в ' + c.off + '. ' : '') + (byHand(c) ? SAY.byHand : fill(SAY.tracker, {s:c.src}));
  function saveNight(api, date, min, bed, rise) {
    const stop = DayChatMarks.available(date);
    if (stop) { api.bubble(stop + ' Фраза осталась в чате.'); return false; }
    const entry = day(date), had = 'sleep' in entry, old = entry.sleep;
    const put = e => { if (had) e.sleep = old; else delete e.sleep; };
    entry.sleep = {src:'manual', min, ...(bed && rise ? {b:bed, w:rise} : {}), ...(old?.ask ? {ask:old.ask} : {})};   // ask — об этой ночи уже спрашивали (more-night.js)
    const mark = JSON.stringify(entry.sleep);
    if (!saveNow()) { put(entry); throw Error('Не удалось сохранить.'); }
    renderDay(); api.forget();   // «отмени последнее» теперь о сне, а не о прежней отметке
    const box = api.bubble('Сохранено · ' + ruDate(date));
    line(box, 'Сон ' + durRu(min) + (bed && rise ? ' · отбой ' + bed + ', подъём ' + rise : ''));
    api.undoButton(box, [{undo() {
      const now = DB.days[date];
      if (!now || JSON.stringify(now.sleep) !== mark) throw Error('Сон уже изменился. Отменить нельзя.');
      put(now);
      if (!saveNow()) throw Error('Не удалось сохранить.');
      renderDay();
    }}], 'Отменено · ' + ruDate(date) + ' · сон');
    api.own(box, 'сон ' + date);
    return true;
  }
  const ownSleep = () => [...DB.metrics, ...(DB.counters || []), ...DayChatMarks.counters()].some(x => /(?:^|[^а-яё])с(?:он|на)(?![а-яё])/iu.test(x.t || ''));
  const wakeScale = () => DB.metrics.find(m => m.k === 'wakeup' || clean(m.t) === 'подъем');
  // «Спал семь часов» в половине первого ночи — о прошлой ночи: в эту столько не проспать, если не лечь до восьми вечера.
  const lastNight = a => { const [h, m] = nowHM().split(':').map(Number); return a.kind === 'slept_for' && !a.on && !a.page && h < 5 && a.min > (h + 4) * 60 + m; };
  // После сна — оценка подъёма, если её сегодня ещё нет. Прежний вопрос, на который не ответили, не повторяем (законы бота, 23.12.2026).
  function afterSleep(api, date, ctx, a, raw) {
    if (a.rest) { restOf(api, a, raw, date === todayISO() ? a.rise : null); return; }
    if (a.part) return;
    const m = wakeScale();
    if (m && date === todayISO() && !DayChatMarks.marksOf(date, m.k).length) api.askScale(m);
  }
  // Остальное в той же фразе: «встал в шесть, в семь кофе» — кофе в 07:00. В дневник, если до него дойдёт, пойдут все слова человека.
  function restOf(api, a, raw, after) {
    if (a.bed && a.rise && a.rest) a = {...a, rest:a.rest.split(', ').filter(x => !sleptFor(flat(x))).join(', ')};   // «Лёг в час, встал в восемь, спал семь часов»: ночь уже записана
    if (!a.rest) return;
    // «Лёг в два ночи, как вернуть режим»: справка узнаёт вопрос по всей фразе, а не по одному остатку (24.12.2026).
    if (asks(a.rest) && api.fact(raw, raw)) return;
    api.rest(inOrder(a.rest.split(', '), nowHM(), after).join(', '), raw);
  }
  function trackerNight(api, date, c, raw) {
    api.ask(fill(SAY.has, {n:nightText(date, c)}), [
      {name:SAY.toNote, run:() => DayChatText.note(date, cap(raw.trim()), {ask:api.ask, bubble:api.bubble, button:api.button})},
      {name:SAY.no, run:() => api.bubble(SAY.keepNight)}
    ]);
  }

  /* Отбой, названный вечером или ночью, лежит в дневнике до подъёма: утром «встал в 8» найдёт его, даже если Day закрывали или открыли
     на другом устройстве («Да» Астамура, 29.12.2026). Одно место, DB.selfCare.bed = {date — чья это ночь, t, eve — вечер накануне}:
     пишется вечером и ночью, утренний отбой только поправляет уже записанный;
     новый отбой заменяет прежний, записанная ночь его убирает, чужой день не читается. Не сохранилось — помнит открытый чат, как раньше. */
  const bedNear = t => t >= '19:00' || t < '05:00';
  function keepBed(bed) {
    const care = DB.selfCare, old = care?.bed;
    if (!care || !bed && !old || !DayData.signedIn() || RO) return;
    if (bed) care.bed = bed; else delete care.bed;
    if (!saveNow()) { if (old) care.bed = old; else delete care.bed; }
  }
  function keptBed(date) {
    const b = DB.selfCare?.bed;
    if (!b || !/^\d\d:\d\d$/.test(b.t || '') || !(b.date === date || b.eve === date && date === todayISO()) || night(b.date)) return null;
    return {date:b.date, bed:b.t, hours:{bed:{t:b.t, sure:true}}, ...(b.eve ? {eve:b.eve} : {})};
  }

  const RUN = {
    as(a, api) { api.submit(api.pastDay(a.text) || a.text); },   // после полуночи «сегодня» — прошедший день
    sleep(a, api, raw, ctx) {
      const today = todayISO(), memo = api.memo;
      // «Проснулся в четыре, как снова уснуть» — просьба о совете ночью, а не подъём: отвечает база (24.12.2026).
      if (a.rise && !a.bed && a.rest && asks(a.rest) && /(?:^| )(?:уснуть|заснуть|засыпать)(?: |$)/u.test(flat(a.rest))) return false;
      // a.on — прошлый день, названный в фразе: подъём того дня, а отбой — ночь после него. a.page — чат открыт со страницы прошлого дня.
      if (a.on && a.on !== isoAdd(today, -1)) return false;
      // Подъём позже, чем сейчас («встал в восемь», а на часах час ночи), — это прошлое утро.
      // «Лёг в 23:30», «ложусь спать» вечером — уже следующая ночь, она стоит за завтрашним числом: утром «встал в 8» найдёт этот отбой (28.12.2026).
      const eve = a.bed && !a.rise && !a.on && !a.page && a.day !== 'yesterday' && a.bed >= '19:00' && a.bed <= nowHM();
      const date = a.page || (eve ? isoAdd(today, 1) : null) || (a.on ? (a.bed ? today : a.on) : null) || (a.day === 'yesterday' || (a.rise && a.rise > nowHM() && !(a.fix && nowHM() >= '05:00')) || (!a.rise && a.bed < (nowHM() < '05:00' ? '19:00' : '12:00') && a.bed > nowHM()) ? isoAdd(today, -1) : today);
      let said = memo.night && (memo.night.date === date || memo.night.eve === date) ? memo.night : keptBed(date) || {};   // «лёг в 23:30» — «встал в 8» в тот же вечер: речь о прошлой ночи
      // Утром «встал в семь», а вечером «лёг в одиннадцать» — это уже следующая ночь.
      if (a.bed && !a.rise && !said.bed && a.bed >= '19:00' && a.bed <= nowHM()) said = {};
      // «Проснулся в четыре» после «встал в восемь» — ночью или после дневного сна: записанный подъём им не заменяем. Поправка — «нет, встал в девять», близкий час или более позднее утро («проснулся в четыре» — «встал в восемь»).
      const m = wakeScale(), section = DB.sections.find(s => m && s.scales?.includes(m.k)) || DB.sections[0], filled = section && ((DB.days[date] || {}).cp || {})[section.k];
      const c = night(date), tracked = c && !byHand(c);
      if (tracked && globalThis.DayNight) a = {...a, rest:DayNight.besides(a.rest)};
      const was = a.rise && !a.bed && !a.fix && (tracked ? c.w : !(said.bed && !said.rise) && (c?.w || (filled?.tm === 'm' && filled.time)));
      const far = was && Math.abs(mins(a.rise) - mins(was)) > 180 && !(a.rise > was && a.rise < (/(?:^|[\s,])(?:встал|поднял(?:ся|ась))/iu.test(raw) ? '13:00' : '12:00')) && !/(?:^|[\s,])(?:нет|ой|точнее|вернее|то есть|не так|неправда|не ?верно|на самом деле|ошиб(?:ся|лась))(?=[\s,])/iu.test(raw);
      // Ночь уже есть в записях, а дальше сказано ещё что-то: «лёг в час, встал в восемь, выпил кофе» — это не теряем.
      const known = () => { if (!a.rest && !a.part) { trackerNight(api, date, c, raw); return; } api.bubble(nightText(date, c)); restOf(api, a, raw, null); };
      if (far && tracked && a.rise < was && globalThis.DayNight) {
        // Час далеко от трекера: человек мог лечь снова. Бот спросит, как было, когда запишет остальное (more-night.js, 28.12.2026).
        if (DayNight.unsure(date, a.rise, raw)) restOf(api, a, raw, null); else known();
        return;
      }
      if (far || was && !tracked && /(?:^|[\s,])(?:снова|опять|ещ[её] раз)(?=[\s,])/iu.test(raw)) return false;
      // «Лёг в десять» — «встал в два»: четыре часа сна, а не шестнадцать; «лёг в пять» — «встал в час»: восемь, а не двадцать.
      const early = a.noon && !a.bed && said.bed && two(+a.rise.slice(0, 2) - 12) + a.rise.slice(2), long = early ? lasting(said.bed, early) : 0;
      if (long >= 180 && long <= 960) a = {...a, rise:early};
      let bed = a.bed || said.bed, rise = a.rise || said.rise;
      // Часы из двух сообщений понимаем вместе, как в одной фразе: «лёг в семь» — «встал в двенадцать» — с семи утра, «лёг в 14» — «в 15:30» — дневной сон.
      const hours = {...said.hours, ...a.hours}, joined = hours.bed && hours.rise && !(a.bed && a.rise);
      const both = joined ? sleepOf({...hours.bed, word:hours.bed.word || hours.bed.t < '17:00'}, hours.rise, false, t => date !== today || t <= timeNow()) : null;
      if (joined && !both && (lasting(bed, rise) || 1440) > 960) return false;   // «лёг в 14» — «в два часа дня»: такой ночи не бывает
      if (both?.nap) { delete memo.night; return RUN.nap({from:both.bed, to:both.rise, rest:a.rest, day:date !== today && !a.page}, api); }
      if (both) ({bed, rise} = both);
      if (!bed && c && !tracked && c.b) bed = c.b;   // «встал в восемь», а ночь со слов уже записана: отбой в ней прежний
      memo.night = {date, bed, rise, hours:bed && rise ? {bed:{t:bed, sure:true}, rise:{t:rise, sure:true}} : hours, ...(eve ? {eve:today} : {})};
      if (a.bed && !rise && !tracked && !a.page && !a.on && a.day !== 'yesterday' && date >= today && bedNear(a.bed) && (bedNear(nowHM()) || keptBed(date))) keepBed({date, t:a.bed, ...(eve ? {eve:today} : {})});
      if (tracked) {
        if (!a.rise || !globalThis.DayNight) { known(); return; }
        // Подъём назван, а ночь уже есть в трекере: ставим сразу, отбой остаётся по трекеру. Не вышло — бот уже попросил другое время.
        const set = a.rise === c.w ? !!api.bubble(nightText(date, c)) : DayNight.said(api, date, a.rise, a.bed);
        if (a.fix || !set) restOf(api, a, raw, null); else afterSleep(api, date, ctx, a, raw);
        return;
      }
      if (bed && rise) {
        // Прошлая ночь тоже сразу: дата стоит в ответе, рядом «Отменить» (Астамур, 24.12.2026).
        if (saveNight(api, date, lasting(bed, rise) || 1440, bed, rise)) { if (DB.selfCare?.bed?.date === date || DB.selfCare?.bed?.eve === date) keepBed(null); if (a.fix) restOf(api, a, raw, null); else afterSleep(api, date, ctx, a, raw); }
        return;
      }
      // «Ложусь спать»: сначала остальное из фразы, потом «Спокойной ночи!». Кому сон приносит трекер, тому слова о нём не нужны.
      if (a.bed === nowHM() && (eve || a.bed < '05:00')) {
        const worn = [today, isoAdd(today, -1)].some(d => { const n = night(d); return n && !byHand(n); });
        const left = (a.rest || '').split(', ').filter(x => !/^(?:(?:ну|вот|ладно|всем|и|все) )*(?:все|ладно|хорошо|пока|до завтра|(?:спокойной|доброй) ночи)$/u.test(flat(x))).join(', ');
        const bye = () => api.bubble(SAY.goodNight + (worn ? '' : SAY.bedNow));
        restOf(api, {...a, rest:left}, raw, null);
        if (left) setTimeout(bye, 0); else bye();
        return;
      }
      if (a.bed) { api.bubble(fill(SAY.bed, {b:(a.about ? 'около ' : '') + bed})); Object.assign(memo.night, {asked:api.phrase(), turn:api.turn()}); restOf(api, a, raw, null); return; }
      // Сказан только подъём: это время раздела «Утро» — того, где стоит шкала «Подъём».
      if (!section || date !== today || !api.sectionTime) return false;
      if (filled || !m) { if (api.sectionTime(section, rise) === false) return false; afterSleep(api, date, ctx, a, raw); return; }
      if (a.part) return 'later';   // вопрос о подъёме — после остальных частей фразы
      const ask = () => api.askScale(m, fill(SAY.rise, {r:rise, s:m.t}), () => api.sectionTime(section, rise));
      if (!a.rest) { ask(); return; }
      // «Встал в восемь, выпил кофе»: сначала остальное, вопрос о подъёме — последним.
      restOf(api, a, raw, rise);
      setTimeout(() => { if (api.asking()) api.bubble(fill(SAY.rise, {r:rise, s:m.t})); else ask(); }, 0);
    },
    slept_for(a, api, raw, ctx) {
      if ((a.noun || a.how) && ownSleep()) return false;   // «спал плохо, часов пять»: своя шкала сна главнее
      const sure = a.on || a.page, past = !sure && (a.day === 'yesterday' || lastNight(a)), date = sure || isoAdd(todayISO(), past ? -1 : 0), c = night(date);
      if (c && !byHand(c)) { trackerNight(api, date, c, raw); return; }
      if (saveNight(api, date, a.min)) afterSleep(api, date, ctx, a, raw);
    },
    nap(a, api) { const span = ' с ' + a.from + ' до ' + a.to; api.submit((a.day ? 'вчера ' : '') + (a.rest ? 'спал' + span + ', ' + a.rest : 'дневной сон' + span)); },
    nap_for(a, api) { api.submit((a.day ? 'вчера ' : '') + 'дневной сон ' + a.min + ' минут'); },
    sleep_ask(a, api) {
      if (a.how && ownSleep()) return false;
      // До утра «сколько я сегодня спал» — о прошлой ночи: этой в записях ещё нет.
      const on = a.day && api.period(a.day);
      if (a.day && (!on || on.from !== on.to)) return false;
      const last = on ? isoAdd(on.from, a.bed ? 1 : 0) : isoAdd(todayISO(), -a.back), early = !on && nowHM() < '05:00' && !night(last), date = early ? isoAdd(last, -1) : last, c = night(date);
      if (c) { api.bubble(nightText(date, c)); return; }
      if (a.how && !a.day) return false;   // ночи нет — прежний ответ о близких шкалах: «Подъём», «Сонливость»
      const e = lastEvening(date);
      api.bubble(fill(SAY.noNight, {d:ruDate(date)}) + (e ? fill(SAY.lastEvening, {t:e.at, e:eventText(e)}) : '') + SAY.noNightHint);
    },
    compare(a, api) { return api.compare(a.text); },
    last_mark(a, api) {
      const today = todayISO();
      let e = a.night ? lastEvening(today) : null;
      if (!a.night) for (let i = 0, d = today; i < 60 && !e; i++, d = isoAdd(d, -1)) { const x = events(d).at(-1); if (x) e = {...x, d}; }
      api.bubble(e ? fill(SAY.last, {d:ruDate(e.d), t:e.at, e:eventText(e)}) : a.night ? SAY.noLastNight : SAY.noLast);
    },
    counter_span(a, api) {
      const own = named([...(DB.taps || []), ...(DB.counters || [])], a.name, c => c.t);
      if (own.length !== 1) return false;
      api.submit('сколько ' + own[0].t.toLocaleLowerCase('ru') + ' ' + a.when);
    },
    shots(a, api) {
      const own = (DB.taps || []).filter(c => /(?:^|\s)шот/.test(clean(c.t)));
      if (own.length !== 1) return false;
      api.submit(own[0].t.toLocaleLowerCase('ru') + ' ' + a.n);
    },
    med_how(a, api) {
      const tags = [...new Set(DB.sections.flatMap(s => s.tags || []))], own = tags.find(t => named([t], a.name, x => x).length);
      if (own) { api.bubble(fill(SAY.medHas, {s:own}).replace('%s', own.toLocaleLowerCase('ru'))); return; }
      api.bubble(fill(SAY.med, {s:a.name})); api.submit('хочу отмечать ' + a.name);
    },
    fact(a, api, raw) { return api.fact(a.q, raw); },
    no_fact(a, api, raw) {
      const own = a.about === 'screen' && (DB.counters || []).find(c => c.k === 'screen' || /экран/.test(clean(c.t)));
      api.noFact(raw, own ? {line:'Могу показать, сколько у тебя «' + own.t + '» за неделю.', button:{name:'Показать', run:() => api.submit('сколько ' + own.t.toLocaleLowerCase('ru') + ' за неделю')}} : null);
    },
    wrong(a, api) {
      const box = api.bubble(fill(SAY.wrong, {e:example()}));
      if (api.justSaved()) api.button(box, SAY.wrongUndo, () => api.removeLast());
    },
    about(a, api) { api.offTopic('about'); },
    remind(a, api) { api.offTopic('remind'); },
    keep(a, api, raw) {
      const book = (DB.selfCare?.books || []).find(b => /^(?:диалог|разговор|переписк|архив)/.test(clean(b.name)));
      if (book && /диалог|разговор|переписк|архив/.test(low(raw))) return false;
      api.bubble(SAY.keep);
    },
    person(a, api) { api.bubble(SAY.person); },
    rule(a, api) { api.bubble(SAY.rule); },
    send(a, api) {
      const box = api.bubble(SAY.send);
      api.button(box, SAY.picture, () => api.submit('сделай картинку журнала за месяц'));
      api.button(box, SAY.data, () => api.exportData());
    },
    start(a, api) {
      const scales = [...new Set([...(DayChatMarks.current().scales || []), ...DB.sections.flatMap(s => s.scales || [])])].map(k => DB.metrics.find(m => m.k === k)).filter(Boolean);
      const box = api.bubble(scales.length ? fill(SAY.start, {s:scales.slice(0, 4).map(m => quote(m.t)).join(', ')}) : SAY.startNone);
      if (scales[0]) api.button(box, fill(SAY.mark, {s:scales[0].t}), () => api.askScale(scales[0]));
      api.button(box, SAY.pick, () => api.submit('подбери мне шкалы'));
      api.button(box, SAY.watch, () => api.submit('заведи наблюдение на месяц'));
    },
    practice(a, api) { api.button(api.bubble(SAY.practice), SAY.open, () => api.submit('открой осознанность')); },
    steps(a, api) {
      if (!a.asked || named([...(DB.taps || []), ...(DB.counters || []), ...DB.metrics], 'шаги', x => x.t).length) return false;
      api.bubble(SAY.steps);
    },
    weight(a, api) {
      if (named([...DB.metrics, ...(DB.taps || []), ...(DB.counters || [])], 'вес', x => x.t).length) return false;
      api.button(api.bubble(SAY.weight), SAY.body, () => api.submit('открой замеры тела'));
    },
    sport_next(a, api) {
      if (!sportOn()) { api.bubble(SAY.sportOff); return; }
      const today = todayISO(), p = plansOf(today, isoAdd(today, 14)).find(x => !/completed|partial|cancel|skip/.test(x.status || '') && (x.date > today || !x.start || x.start.slice(11, 16) > nowHM()));
      if (p) api.bubble(fill(SAY.next, {p:planText(p)})); else api.toApp('sport', SAY.sportNone);
    },
    sport_count(a, api, raw) {
      if (!sportOn()) { api.bubble(SAY.sportOff); return; }
      const next = /следующ/.test(low(raw)), today = todayISO(), monday = isoAdd(today, -((weekday(today) + 6) % 7) + (next ? 7 : 0)), list = plansOf(monday, isoAdd(monday, 6)), w = next ? 'следующую неделю' : 'эту неделю';
      if (!list.length) { api.bubble(fill(SAY.weekNone, {w})); return; }
      const box = api.bubble(fill(SAY.week, {w, n:list.length}));
      for (const p of list) line(box, planText(p));
    },
    // Своя отметка с таким названием — запись; база ответа не знает — тоже прежний путь.
    pair(a, api, raw) { return !api.ownIn(a.theme, true) && api.fact(a.x + ' и ' + a.y + '?', raw) ? undefined : false; },
    plan_day(a, api, raw) {
      const today = todayISO(), n = WEEKDAYS.indexOf(a.day), near = {сегодня:0, завтра:1, послезавтра:2}[a.day];
      let date = isoAdd(today, near ?? (n < 0 ? 0 : (n - weekday(today) + 7) % 7));
      if (near == null && n < 0) {
        const [day, month] = a.day.split(' '), at = y => y + '-' + two(MONTH_NAMES.findIndex(m => month.startsWith(m) && (m !== 'ма' || month.length < 4)) + 1) + '-' + two(+day);
        date = at(+today.slice(0, 4)); if (date < today && a.past) return api.submit('что было ' + a.day); if (date < today) date = at(+today.slice(0, 4) + 1);
        if (isoAdd(date, 0) !== date) return false;
      }
      const plans = plansOf(date, date), own = HappyCare.scheduled(care(), date), d = near == null && n < 0 ? ruDate(date) : cap((n < 0 ? '' : n === 2 ? 'во ' : 'в ') + a.day) + ', ' + ruDate(date) + ',';
      // «Какие планы на сегодня» без единого плана — не о записях: ответ прежний, «Это не ко мне».
      if (!plans.length && !own.length && /^(?:(?:а|и|ну) )*какие (?:у меня )?планы(?= )/u.test(flat(raw)) && a.day === 'сегодня') return false;
      const box = api.bubble(fill(plans.length || own.length ? SAY.plans : SAY.plansNone, {d})), was = a.past && n >= 0 && ruDate(isoAdd(date, -7));
      if (was) api.button(box, fill(SAY.wasOn, {d:was}), () => api.submit('что было ' + was));
      if (!plans.length && !own.length) return;
      for (const x of [...plans.map(p => ({t:p.start ? p.start.slice(11, 16) : '', s:'тренировка «' + p.title + '»', m:p.minutes})), ...own.map(p => ({t:p.time, s:'практика «' + p.name + '»', m:p.minutes}))].sort((x, y) => x.t < y.t ? -1 : 1))
        line(box, (x.t ? x.t + ' · ' : '') + x.s + (x.m ? ' · ' + x.m + ' мин' : ''));
    },
    sport_last(a, api) { const w = lastWorkout(); api.toApp('sport', SAY.sets + (w ? fill(SAY.lastWorkout, {d:ruDate(w.date), t:w.title}) : '')); },
    sport_link(a, api) {
      const on = typeof DayAppLinks === 'undefined' || DayAppLinks.on('sport');
      if (!on) { api.ask(SAY.linkOff, [{name:SAY.turnOn, run:() => api.submit('включи связь со спортом')}, {name:SAY.no, run:() => api.bubble(SAY.ok)}]); return; }
      const w = lastWorkout();
      api.bubble(SAY.link + (w ? fill(SAY.lastWorkout, {d:ruDate(w.date), t:w.title}) : '') + SAY.linkNew);
    },
    diary_list(a, api, raw) {
      const p = api.period(a.when);
      // «Что я писал в дневнике сегодня» бот понимал и раньше.
      if (!p || p.from === todayISO() && /что я/.test(low(raw))) return false;
      const all = (DB.selfCare?.entries || []).filter(e => e.date >= p.from && e.date <= p.to).map(e => ({d:e.date, t:e.time, s:quote(e.title), id:e.id}));
      for (const [d, e] of Object.entries(DB.days)) if (d >= p.from && d <= p.to && e.note) all.push({d, t:'', s:'заметка дня: ' + String(e.note).split('\n')[0].slice(0, 80)});
      all.sort((x, y) => (x.d + x.t < y.d + y.t ? -1 : 1));
      if (!all.length) {
        const box = api.bubble(fill(SAY.noDiary, {d:cap('за ' + p.name)}));
        if (p.from === p.to && !/дневник|заметк/.test(low(raw))) api.button(box, fill(SAY.wasOn, {d:ruDate(p.from)}), () => api.submit('что было ' + ruDate(p.from)));
        return;
      }
      const box = api.bubble(fill(SAY.diary, {d:p.name}) + (all.length > 6 ? ' записей ' + all.length + ', последние 6.' : ''));
      for (const x of all.slice(-6)) line(box, (p.from === p.to ? '' : ruDate(x.d) + (x.t ? ', ' : ' · ')) + (x.t ? x.t + ' · ' : '') + x.s);
      if (typeof SelfCare !== 'undefined' && SelfCare.open) api.button(box, SAY.openDiary, () => SelfCare.open('diary'));
    },
    idea(a, api, raw) {
      const ui = {ask:api.ask, bubble:api.bubble, button:api.button}, key = low(a.name).slice(0, a.name === 'Сон' ? 2 : -1);
      const book = (DB.selfCare?.books || []).find(b => clean(b.name).split(' ')[0].startsWith(key) && clean(b.name).split(' ').length === 1);
      if (book) return DayChatText.book('Запиши в блокнот «' + book.name + '»: ' + a.text, ui, api.submit);
      if (a.name === 'Сон') return false;
      DayChatText.diary(api.day(raw), a.name + ': ' + a.text, ui);
    },
    teach(a, api) {
      const tag = typeof DayMyWords !== 'undefined' && DayMyWords.tagsOf(a.means);
      if (tag) { api.submit('запомни: ' + a.word + ' — это ' + tag[0]); return; }
      const name = cap(a.means), scale = api.scaleSaid(a.means);
      if (scale) { api.bubble(fill(SAY.teachScale, {s:scale.t, e:scale.t.toLocaleLowerCase('ru') + ' ' + (DaySpeech.choices(scale)[0]?.label || '')})); return; }
      if (name.split(' ').length > 3) return false;
      api.button(api.bubble(fill(SAY.teach, {s:name})), fill(SAY.teachMake, {s:name}), () => api.newTag(name));
    },
    simpler(a, api) {
      const text = api.lastFact();
      if (!text) { if (ctxOpen(api)) return false; api.bubble(SAY.simpler); return; }
      const first = text.split(/(?<=[.!?])\s+(?=\p{Lu})/u).filter(x => x.length > 24)[0];
      api.bubble(SAY.short + (first ? first[0].toLocaleLowerCase('ru') + first.slice(1) : text));
    },
    unless(a, api, raw) {
      const date = api.day(raw), sections = DayChatMarks.sections(date), found = DayTagSpeech.parse('отметь ' + a.what, sections, DayChatMarks.current());
      const names = [...new Set((found?.groups || []).flatMap(g => g.choices || []).map(r => r.tag))];
      if (names.length === 1) {
        const on = DayChatMarks.tagsOf(date).filter(r => r.tag === names[0]);
        if (!on.length) { api.submit('отметь ' + a.what); return; }
        const box = api.bubble(SAY.already + ruDate(date));
        for (const r of on) line(box, r.section.t + ' → ' + r.tag);
        return;
      }
      const tap = DayQuantity.read(a.what, DayChatMarks.counters(), sections)?.matches || [];
      if (tap.length === 1) {
        const c = tap[0].counter, n = tapTotal(DB.days[date] || {}, c.k), t = ((DB.days[date] || {}).taps?.[c.k] || []).at(-1)?.t;
        if (!n) { api.submit(a.what); return; }
        api.ask(fill(SAY.again, {s:c.t + ' ' + n + (t ? ', последний раз в ' + t : '')}), [{name:SAY.add, run:() => api.submit(a.what)}, {name:SAY.no, run:() => api.bubble(SAY.left)}]);
        return;
      }
      const scale = api.scaleSaid(a.what), marks = scale ? DayChatMarks.marksOf(date, scale.k) : [];
      if (!marks.length) { api.submit('отметь ' + a.what); return; }
      const box = api.bubble(SAY.already + ruDate(date));
      for (const m of marks) line(box, m.section.t + ' → ' + scale.t + ' → ' + api.label(scale, m.value));
    },
    undo(a, api, raw, ctx) {
      // «Отмени последнее» про отметку, тег, нажатие и время бот умел и раньше: снимет запись и покажет, что снял.
      const last = /последн/.test(low(raw));
      if (last && api.saved()) return false;
      if (api.undoLast(ctx.prior)) return;
      if (last) return false;
      api.bubble(ctx.prior ? 'Хорошо, ничего не записываю.' : SAY.undoNone);
    },
    // Счётчик ли это, знает разбор чисел: «прочитал книгу, которая…» и остальное идёт прежним правилам.
    nth(a, api) {
      const found = DayQuantity.read(a.what, DayChatMarks.counters(), DayChatMarks.sections(todayISO()))?.matches || [];
      if (found.length !== 1 && !DayScaleWords.counterAdd.missing.some(x => x.re.test(clean(a.what)))) return false;
      api.submit(a.what);
    },
    usual(a, api) {
      const m = api.scaleSaid(a.what); if (!m) return false;
      const list = DaySpeech.choices(m).slice().sort((x, y) => x.value - y.value), now = api.level(m, a.what);
      if (!now || now === 'skip') return false;
      const all = []; for (let i = 0; i < 28; i++) for (const x of DayChatMarks.marksOf(isoAdd(todayISO(), -i), m.k)) all.push(x.value);
      if (all.length < 5) api.bubble(fill(SAY.few, {s:m.t}));
      else {
        const labels = all.map(v => api.label(m, v)), count = {}; for (const l of labels) count[l] = (count[l] || 0) + 1;
        const top = Object.entries(count).sort((x, y) => y[1] - x[1])[0][0], at = l => list.findIndex(o => o.label === l), diff = list.findIndex(o => o.value === now.value) - at(top);
        api.bubble(fill(SAY.usual, {s:m.t, u:top, n:all.length, v:now.label, c:diff === 0 || at(top) < 0 ? 'как обычно' : diff < 0 ? 'ниже обычного' : 'выше обычного'}));
      }
      api.submit(a.what);
    },
    as_usual(a, api) {
      const m = api.scaleSaid(a.what); if (!m) return false;
      const from = a.like === 'вчера' ? 1 : 0, all = [];
      for (let i = from; i < (from ? 2 : 28); i++) for (const x of DayChatMarks.marksOf(isoAdd(todayISO(), -i), m.k)) all.push(api.label(m, x.value));
      if (!all.length || !from && all.length < 5) return false;
      const count = {}; for (const l of all) count[l] = (count[l] || 0) + 1;
      const u = from ? all.at(-1) : Object.entries(count).sort((x, y) => y[1] - x[1])[0][0];
      api.ask(fill(from ? SAY.asYesterday : SAY.asUsual, {s:m.t, u}), [
        {name:'Отметить', also:['да', 'ага', 'угу', 'давай'], run:() => api.submit(m.t.toLocaleLowerCase('ru') + ' ' + u)},
        {name:SAY.other, run:() => api.askScale(m)}, {name:SAY.no, run:() => api.bubble(SAY.ok)}
      ]);
    },
    right(a, api, raw, ctx) { if (!yes(ctx, api)) return false; },
    praise(a, api, raw, ctx) { if (/так и (?:запис|запиш|пиш)|(?:все )?(?:верно|правильно)/.test(low(raw)) && yes(ctx, api)) return; api.bubble(SAY.praise); },
    fine(a, api, raw, ctx) { if (ctx.open) { api.again(ctx.open); return; } api.bubble(RIGHT.test(bare(raw)) ? SAY.ok : fill(SAY.fine, {e:example()})); },
    bye(a, api) { api.bubble(cap(a.said) + '!'); },
    thanks(a, api) { api.bubble(DayScaleWords.refuse.thanksSay); },
    lost(a, api, raw, ctx) { if (ctx.open) { api.again(ctx.open); return; } api.bubble(fill(SAY.lost, {e:example()})); },
    remark(a, api, raw) { return api.fact(a.q, raw); },
    help(a, api, raw) { if (!api.fact(a.q, raw)) return false; if (a.about === 'calm') api.button(api.last(), SAY.open, () => api.submit('открой осознанность')); },
    low(a, api, raw) {
      api.ask(SAY.low, [
        {name:SAY.lowYes, run:() => DayChatText.diary(api.day(raw), cap(raw.trim()), {ask:api.ask, bubble:api.bubble, button:api.button})},
        {name:SAY.lowTip, also:['расскажи', 'да расскажи', 'давай расскажи', 'помогает', 'посоветуй', 'подскажи'], run:() => { api.fact(a.q, raw); }}, {name:SAY.lowNo, run:() => api.bubble(SAY.ok)}
      ]);
    },
    food(a, api, raw, ctx) {
      if (!a.eaten) return api.neighbor('поел');
      const past = () => !!a.told && run(a.told, api, raw, ctx);   // не наш случай — прежние правила
      if (ctx.prior?.reply && !ctx.prior.idle) return past();   // бот ждёт название или запись
      // Своё главнее: «овсянка и кофе» при своём счётчике — чашка, «чай» при своём теге — тег. Остальное во фразе — тоже своё, иначе это рассказ («купил хлеб, молоко, яйца»).
      const own = a.eaten.filter(x => api.ownIn(x.own) || !api.isNeighbor('поел ' + x.own)), eaten = a.eaten.filter(x => !own.includes(x) || x.own !== x.text), rest = [...own.map(x => x.own), ...a.rest];
      if (!eaten.some(x => x.solid) || !rest.every(x => api.ownIn(x) || api.ownIn(x.replace(FOR_TIME, '')))) return past();
      const list = eaten.map(x => x.text).join(', ');
      if (!rest.length) return api.neighbor('поел ' + list);
      api.neighbor('поел', quote(cap(list)) + ': ');
      api.submit([a.when, rest.join(', ')].filter(Boolean).join(' '));
    },
    // Слова были не для Day: вопрос бота закрываем, а только что записанное убирает человек.
    not_here(a, api, raw, ctx) {
      if (ctx.prior && !ctx.prior.idle) { api.accept(ctx.prior, () => { api.bubble(SAY.notHere); }); return; }
      const saved = api.justSaved(), box = api.bubble(saved ? SAY.notHereSaved : SAY.notHere);
      if (saved) api.button(box, SAY.wrongUndo, () => api.removeLast());
    },
    // Знак «?» возвращаем и спрашиваем заново: ответит справка, а не найдётся — «Не понял вопрос» с примерами.
    asked(a, api, raw) {
      if (api.memo.asked) return false;   // уже спрашивали этот же вопрос со знаком «?»
      api.memo.asked = true;
      try { api.submit(raw.trim().replace(AND, '').replace(/[.!…\s]+$/u, '') + '?'); } finally { api.memo.asked = false; }
    },
    hear(a, api) { api.bubble(SAY.hello); },
    done(a, api) { api.bubble(SAY.ok); },
    // «Записал?»: показываем день последней записи. Вопрос бота ещё открыт, а записи под ним нет — значит, не записано. «Что ещё отметим?» (idle) ответа не ждёт.
    sure(a, api, raw, ctx) {
      const open = ctx.open || (Array.isArray(ctx.prior) && ctx.prior.length && !ctx.prior.links && !ctx.prior.idle && /\?/.test(ctx.prior.prompt || '') ? ctx.prior : null);
      const said = api.savedSay();
      if (said) api.bubble(said); else if (open && !api.justSaved()) api.bubble(SAY.notYet); else api.dayMarks(api.savedDay(), {});
      if (open) api.again(open);
    },
    source(a, api) {
      const text = api.lastSources();
      if (!text) return false;
      api.bubble(text);
    },
    del_last(a, api) { if (api.justSaved()) api.submit('удали последнюю запись'); else return RUN.howto({what:'del'}, api); },
    follow(a, api, raw, ctx) {
      const memo = api.memo, last = memo.own && api.turn() - memo.own.turn <= 2 ? memo.own : memo.day && api.turn() - memo.day.turn <= 2 ? memo.day : askedBefore(api.said());
      if (!last) return false;
      // Ночью «сегодня» было о прошедшем дне, значит «а вчера?» — о дне перед ним.
      const late = last.late || nowHM() < '05:00' && !WHEN.test(' ' + flat(api.said())), when = late && {сегодня:'вчера', вчера:'позавчера', позавчера:'3 дня назад'}[a.when] || a.when;
      if (last.say) {
        if (a.what || !when) return false;
        const next = first(last.say + when);
        memo.day = {say:last.say, late, turn:api.turn()};
        return next ? RUN[next.kind](next, api, raw, ctx) : false;
      }
      const part = t => DaySpeech.target(clean(t), DB.sections, DayScaleWords);
      // «А утром?» — та же шкала утром, «а тревожность?» — другая шкала за то же время.
      const what = !a.what ? last.what : part(a.what).targets.length && !part(a.what).text.trim() ? part(last.what).text.trim() + ' ' + a.what : a.what;
      const done = RUN.own({...last, what, when:when || (late && last.when === 'сегодня' ? 'вчера' : last.when)}, api, raw, ctx);
      if (done === false) memo.own = last; else if (memo.own) memo.own.late = late;
      return done;
    },
    own_now(a, api, raw, ctx) {
      if (![...(DB.taps || []), ...(DB.counters || [])].some(c => named([c], a.what, x => x.t).length)) return false;
      const late = nowHM() < '05:00', done = RUN.own({what:a.what, when:late ? 'вчера' : 'сегодня', word:'сколько'}, api, raw, ctx);
      if (done !== false && api.memo.own) api.memo.own.late = late;
      return done;
    },
    own(a, api, raw) {
      const p = a.when === 'сегодня' ? {from:todayISO(), to:todayISO()} : api.period(a.when);
      if (!p) return false;
      api.memo.own = {what:a.what, when:a.when, word:a.word, turn:api.turn()};
      const one = list => list.length === 1 ? list[0] : null, day = p.from === p.to && !/недел|месяц| (?:дня|дней|суток)$/u.test(a.when) && !new RegExp('^(?:за|в) ' + MONTHS + '$', 'u').test(a.when), counters = DB.counters || [], text = 'сколько ' + a.what;
      const place = DaySpeech.target(clean(a.what), DB.sections, DayScaleWords), section = place.targets.length === 1 ? place.targets[0] : null, thing = section ? place.text : a.what;
      if (!thing || /^(?:мой )?день$|^(?:себя )?чувствовал[аи]?(?: себя)?$/u.test(thing)) return section ? day && api.dayMarks(p.from, {section}) : day ? api.submit('что было ' + a.when) : false;
      const scale = api.scaleSaid(thing) || one(named(DB.metrics, thing, m => m.t));
      if (scale) return day ? api.dayMarks(p.from, {metric:scale, section}) : api.span('как ' + scale.t.toLocaleLowerCase('ru') + ' ' + a.when);
      const cups = a.what.replace(/^(?:чаш(?:ек|ки)|чашечек|кружек|кружки|стаканов|стаканчиков|порций|доз) (?=\S)/u, '');
      const tapOf = what => one(DayQuantity.countQuestion('сколько ' + what, DayChatMarks.counters(), DB.sections)?.matches || [])?.counter || one(named(DB.taps || [], what, c => c.t));
      // «Сколько воды» при своём счётчике «Стакан воды» — о нём, а не «Воду ведёт Meal».
      const water = /^(?:(?:вы|по)?пил[аи]? )?вод[аыеу](?: (?:вы|по)?пил[аи]?)?$/u.test(cups);
      const tap = tapOf(a.what) || cups !== a.what && tapOf(cups) || water && one((DB.taps || []).filter(c => /(?:^| )вод[аы](?: |$)/u.test(clean(c.t)))) || null;
      const timed = !tap && (DayQuantity.durationQuestion(text, counters) || one(named(counters, a.what, c => c.t))), item = tap || timed;
      if (!item && water) return api.neighbor('сколько воды') || (api.toApp('meal', DayScaleWords.mealSport.water), true);
      if (!item) {
        if (api.isNeighbor(raw)) return false;   // «сколько тренировок» считает Sport
        const tags = [...new Set(DB.sections.flatMap(s => s.tags || []))], tag = one(named(tags, a.what, t => t)) || one(tags.filter(t => (DayScaleWords.tags.forms[clean(t)] || []).includes(clean(a.what))));
        // «Отмечен ли …» прежние правила понимают о сегодня и вчера; о другом дне отвечаем теми же словами сами.
        if (tag && day && p.from < isoAdd(todayISO(), -1)) {
          const on = DayChatMarks.tagsOf(p.from).filter(r => r.tag === tag);
          return api.bubble(ruDate(p.from) + ' · тег ' + quote(tag) + (on.length ? ' отмечен: ' + on.map(r => r.section.t).join(', ') + '.' : ' не отмечен.'));
        }
        return tag ? api.submit(day ? 'отмечен ли ' + tag.toLocaleLowerCase('ru') + ' ' + a.when : 'как часто ' + tag.toLocaleLowerCase('ru') + ' ' + a.when) : false;
      }
      if (!day) return api.span('сколько ' + item.t.toLocaleLowerCase('ru') + ' ' + a.when);
      const n = tap ? tapTotal(DB.days[p.from], tap.k) : cntVal(DB.days[p.from] || {}, timed.k) || 0;
      api.bubble((p.from === todayISO() ? '' : ruDate(p.from) + ' · ') + item.t + ': ' + (!n ? 'не отмечено' : tap ? n : durRu(n)));   // за сегодня — без даты (Астамур, 23.12.2026)
    },
    own_none(a, api) { api.bubble(fill(SAY.ownNone, {s:a.what})); },
    order(a, api) { api.offTopic('off'); },
    open(a, api) {
      if (a.screen === 'mind') api.submit('открой осознанность');
      else if (a.screen === 'meal' || a.screen === 'sport') api.toApp(a.screen, SAY[a.screen === 'meal' ? 'cook' : 'train']);
      else go(a.screen);
    },
    cook(a, api) { api.toApp('meal', SAY.cook); },
    ate(a, api) {
      if (a.what && named([...new Set(DB.sections.flatMap(s => s.tags || [])), ...(DB.taps || []).map(c => c.t)], a.what, x => x).length) return false;
      api.toApp('meal', SAY.cook);
    },
    howto(a, api) {
      const today = todayISO(), last = DayChatMarks.allMarks(today).at(-1), m = last?.metric || DB.metrics[0];
      if (!m) return false;
      const name = m.t.toLocaleLowerCase('ru'), words = DaySpeech.choices(m), now = last ? api.label(m, last.value) : words[0]?.label, other = words.find(w => w.label !== now)?.label;
      if (a.what === 'del') api.bubble(fill(SAY.howDel, {s:name}));
      else if (now && other) api.bubble(fill(SAY.howFix, {s:name, a:now, b:other})); else return false;
    },
    sleep_span(a, api) {
      if (a.noun && ownSleep()) return false;
      const p = api.period(a.when);
      if (!p) return false;
      const all = [];
      for (let d = p.from; d <= p.to; d = isoAdd(d, 1)) { const c = night(d); if (c) all.push(c.asl); }
      if (a.how && !all.length) return false;   // как в sleep_ask: ночей нет — прежний ответ о близких шкалах
      const span = p.from === p.to ? ruDate(p.from) : ruDate(p.from) + ' – ' + ruDate(p.to);
      api.bubble(all.length ? fill(SAY.sleepSpan, {p:span, m:durRu(Math.round(all.reduce((x, y) => x + y, 0) / all.length)), n:all.length}) : fill(SAY.noNights, {p:span}) + SAY.noNightHint);
    },
    fact_ask(a, api, raw, ctx) {
      const name = api.ownIn(a.fact);
      if (!name) return false;
      // «А вчера сколько было?» — о той же отметке: называем её; «а сколько я работал?» — вопрос сам назвал своё.
      const q = api.ownIn(a.ask, true) || /(?:^| )я(?: |$)/u.test(flat(a.ask)) || name === ' ' ? a.ask : name + ' ' + a.ask;
      api.say(a.fact);
      api.after(() => {
        if (api.asking()) api.bubble(fill(SAY.later, {s:cap(a.ask)})); else api.say(q);
      });
    },
    parts(a, api, raw) {
      // Сначала поправка: новая отметка чаще кончается вопросом («Под «на 2» ты имеешь в виду «слегка»?»).
      if (a.fix) {
        api.submit(a.fix);
        api.after(() => { if (api.asking()) api.bubble(fill(SAY.later, {s:a.other})); else api.submit(a.other); });
        return;
      }
      const near = a.near.filter(x => api.isNeighbor(x));
      if (near.length !== a.near.length) return false;
      for (const x of near) api.neighbor(x, quote(cap(x)) + ': ');
      if (!api.storyAsk(raw, a.own)) api.submit(a.own);   // «съел рыбу, как часто её можно есть» — вопрос о съеденном
    },
    timed(a, api, raw, ctx) {
      const date = todayISO(), sections = DayChatMarks.sections(date);
      if (DayQuantity.duration(raw, DB.counters, sections) || DayQuantity.missingActivity(raw, DB.counters, sections)) return false;
      const found = DayTagSpeech.parse(a.what, sections, DayChatMarks.current()), names = [...new Set((found?.groups || []).flatMap(g => g.confirm ? [] : g.choices || []).map(r => r.tag))];
      if (names.length !== 1) return false;
      api.submit(a.what);
      if (api.asking()) return;
      api.bubble(fill(SAY.minutes, {s:names[0]}));
    }
  };
  const ctxOpen = api => api.asking();
  // «Вот теперь всё верно» на вопрос с ответом «Да, средне» — это «Да».
  function yes(ctx, api) {
    const hit = Array.isArray(ctx.prior) && ctx.prior.find(o => /^Да(?:$|[\s,])/.test(o.name) || (o.also || []).includes('да'));
    if (!hit) return false;
    api.accept(ctx.prior, () => { hit.run(); });
    return true;
  }
  function run(action, api, raw, ctx = {}) {
    const f = action && RUN[action.kind];
    const done = !!f && f(action, api, String(raw || ''), ctx);
    return !!f && (done === 'later' ? done : done !== false);
  }

  /* Обороты, где число или отметка терялись (проба сайта 01.01.2027). Фраза разбирается так, как её поняли бы без оборота, в дневник и в чат
     идут слова как сказаны. Не подошло ничего — фраза прежняя. Вопросы, планы и отрицание не трогаем. */
  const DIG = {один:1, одного:1, единицы:1, единички:1, два:2, двух:2, двойки:2, две:2, три:3, трёх:3, трех:3, тройки:3, четыре:4, четырёх:4, четырех:4, пять:5, пяти:5};
  const SCALE_SAID = '(тревог[аиу]|тревожность|тревожности|энерги[яиюе]|мотиваци[яиюе]|настроение)', N5 = '([1-5](?![\\d:]|[.,]\\d)|' + words(DIG) + ')';
  const PLACED = '(?:из\\s+дома|дома|в\\s+офисе|на\\s+(?:даче|работе|удал[её]нке|объекте)|удал[её]нно|над\\s+[а-яё]+(?:\\s+[а-яё]+)?|за\\s+(?:ноутом|ноутбуком|компьютером|компом)|в\\s+кафе|в\\s+коворкинге)';
  const WORKED = '(?:по|от)?работал[аи]?', FROM_TO_H = '(с\\s+' + CLOCK + '\\s+до\\s+' + CLOCK + ')';
  const WALKED = '(?:по|про)?гулял(?:а|и|ся|ась|ись)?', WALK_SPAN = '(?:полчаса|час|полтора часа|пару часов|(?:\\d+|' + words(DIG) + '|десять|пятнадцать|двадцать|тридцать|сорок)\\s+(?:минут[ыу]?|часа?|часов))';
  const WALK_WITH = '(?:(?:с|со)\\s+(?:собакой|собаками|псом|коляской|реб[её]нком|детьми|сыном|дочкой|дочерью|мужем|женой|другом|подругой|друзьями|мамой|папой|бабушкой)|(?:в|во|по|под|на|у|около|вдоль)\\s+(?:парке|парку|лесу|лесе|дворе|сквере|городу|городе|центру|району|улице|набережной|бульвару|берегу|берега|моря|озера|озеру|реки|дожд[её]м|снегом|солнышке|солнце|воздухе|свежем\\s+воздухе))';
  function workSpan(m, i) {   // «с девяти до шести» → минуты; без «утра» и «вечера» конец раньше начала — вечер
    const at = (hm, mm, half, hour, past, midnight, part) => {
      const t = clock([hm, mm, half, hour, past, midnight, part], 'rise'); return t ? [mins(t), !!part] : null;
    }, a = at(...m.slice(i, i + 7)), b = at(...m.slice(i + 7, i + 14));
    if (!a || !b) return 0;
    let d = b[0] - a[0]; if (d <= 0) d += b[1] ? 1440 : 720;
    return d > 0 && d <= 960 ? d : 0;
  }
  const hourWords = min => (min >= 60 ? Math.floor(min / 60) + ' ч' : '') + (min % 60 ? (min >= 60 ? ' ' : '') + min % 60 + ' мин' : '');
  // «вчера тревога была 5, сейчас 2»: старое число — в названный день или часть дня, новое — в «Сейчас»
  const DATED = /(?:^|[\s,])(?:вчера|позавчера|(?:в|во)\s+(?:понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье)|(?:с\s+)?утр(?:ом|а)|дн[её]м|вечером|ночью|(?:в|на|после|до)\s+обеда?|\d{1,2}\s+[а-яё]+|\S+\s+назад)(?=[\s,]|$)/iu;
  // «вчера тревога была 5, потом стала 3»: оба числа вчерашние, пишется последнее, в тот же день
  const PAST_DAY = /(?:^|[\s,])(?:вчера|позавчера|(?:в|во)\s+(?:прошл[а-яё]+\s+)?(?:понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье)|\d{1,2}\s+(?:январ|феврал|март|апрел|ма[яй]|июн|июл|август|сентябр|октябр|ноябр|декабр)[а-яё]*|(?:дн[яей]+|день|недел[а-яё]+)\s+назад)(?=[\s,]|$)/iu;
  /* Сон короче обычного (Пр178, 02.01.2027): «отбой 23:00», «в 23 лёг, в 7 встал», «сон с 23 до 7», «спал 7 ч 20 мин» — те же слова, что бот уже знает. */
  function sleepWords(raw) {
    if (/\?|(?:^|[\s,])(?:завтра|буду|хочу|планирую|если|как|почему|сколько|не)(?=[\s,]|$)/iu.test(raw) || !/(?<![а-яё])(?:лёг|лег|легла|ложил|уснул|заснул|встал|вставал|просну|отбой|подъ[её]м|сон(?![а-яё])|спал|поспа|высп)/iu.test(raw)) return raw;
    const T = '(?:[01]?\\d|2[0-4])(?:[:.-][0-5]\\d)?', WORD = '(?:полночь|двенадцать|час|два|три|четыре|пять|шесть|семь|восемь|девять|десять|одиннадцать)', AT = '(?:' + T + '|' + WORD + ')(?:\\s+(?:утра|вечера|ночи))?', S = '(?<![а-яё\\d])', E = '(?![а-яё\\d:])', rx = x => new RegExp(x, 'giu');
    return raw
      // «в двадцать три тридцать», «в двадцать три часа»
      .replace(rx(S + 'в\\s+(двадцать)\\s+(один|одна|два|три)(?:\\s+(пятнадцать|двадцать|тридцать|сорок)(?:\\s+(пять))?|\\s+часа?)' + E), (x, t, u, m, five) => 'в ' + (20 + {один:1, одна:1, два:2, три:3}[u.toLowerCase()]) + ':' + String(m ? {пятнадцать:15, двадцать:20, тридцать:30, сорок:40}[m.toLowerCase()] + (five ? 5 : 0) : 0).padStart(2, '0'))
      .replace(rx(S + '(отбой|подъ[её]м)\\s*[:—–-]?\\s+(' + T + ')' + E), (x, w, t) => /^п/iu.test(w) && /^[1-5]$/.test(t) ? x : w + ' в ' + t)   // «подъём 4» — оценка, а не час
      .replace(rx(S + 'ложил(ся|ась)' + E), (x, e) => e === 'ась' ? 'легла' : 'лёг').replace(rx(S + 'вставал(а?)' + E), 'встал$1')
      .replace(rx(S + '((?:лёг|лег|легла|уснул[а]?|заснул[а]?|встал[а]?|проснул(?:ся|ась))\\s+)(?=пол[а-яё]{4,}го' + E + ')'), '$1в ')
      // «в 23 лёг», «в 7 встал»: сначала дело, потом час
      .replace(rx('(^|[,;.]\\s*|\\sи\\s+|\\sа\\s+)(?:я\\s+)?(в\\s+' + AT + ')\\s+(лёг|лег|легла|встал[а]?|проснул(?:ся|ась)|уснул[а]?|заснул[а]?)(?=\\s*(?:[,;.]|$|и\\s|а\\s))'), '$1$3 $2')
      .replace(rx('^(\\s*(?:(?:сегодня|вчера)\\s+)?)с\\s+(' + AT + ')\\s+до\\s+(' + AT + ')\\s+(спал[а]?)(?=\\s*[.!]?$)'), '$1$4 с $2 до $3')
      .replace(rx('^(\\s*(?:(?:сегодня|вчера)\\s+)?)сон\\s*:?\\s+(?:с\\s+)?(' + AT + ')\\s*(?:до|[—–-])\\s*(' + AT + ')(?=\\s*[.!]?$)'), '$1спал с $2 до $3')
      .replace(rx('(^\\s*(?:(?:сегодня|вчера)\\s+)?|,\\s*)(?:сон|удалось\\s+поспать|выспал(?:ся|ась),)\\s*:?\\s+(?=\\d{1,2}(?:[.,]5)?\\s*(?:ч|час[а-яё]*)' + E + ')'), '$1спал ')
      .replace(rx(S + '(\\d{1,2}(?:[.,]5)?)\\s*ч\\.?(?:\\s*(\\d{1,2})\\s*м(?:ин)?\\.?)?' + E), (x, h, m) => h + ' ' + (+h === 1 ? 'час' : /^[234]$/.test(h) ? 'часа' : 'часов') + (m ? ' ' + m + ' минут' : ''));
  }
  /* Несколько оценок одной фразой (Пр166, Пр167, Пр174–Пр176, Пр179, 02.01.2027): «вчера тревога 4, сегодня 2», «по тревоге 4, по энергии 2», «тревога и энергия по 4», «4 из 5».
     Читаем, только если в фразе нет ни одного другого слова; names — шкалы человека: [{key, title, forms}]. Возвращает готовые фразы по порядку или null — фраза идёт обычным путём. */
  const MARK_WHEN = [[/^(?:позавчера(?:шн[а-яё]+)?)/u, 'позавчера', 1], [/^(?:вчера(?:шн[а-яё]+)?)/u, 'вчера', 1], [/^(?:сегодня(?:шн[а-яё]+)?)/u, 'сегодня', 1], [/^(?:сейчас|щас|теперь)/u, 'сейчас', 1],
    [/^(?:с утра|утром|к утру)/u, 'утром', 0], [/^дн[её]м/u, 'днём', 0], [/^(?:в обед|к обеду)/u, 'в обед', 0], [/^(?:вечером|к вечеру|под вечер)/u, 'вечером', 0], [/^ночью/u, 'ночью', 0]];
  const MARK_VALUE = {единица:1, единичка:1, единицу:1, двойка:2, двойку:2, двоечка:2, тройка:3, тройку:3, троечка:3, четвёрка:4, четверка:4, четвёрку:4, четверку:4, пятёрка:5, пятерка:5, пятёрку:5, пятерку:5, один:1, одного:1, два:2, двух:2, три:3, трёх:3, трех:3, четыре:4, четырёх:4, четырех:4, пять:5, пяти:5};
  const MARK_FILL = /^(?:был[аои]?|уже|где-то|примерно|около|уровень|оценка|за|на|до|стал[аои]?|балла?|баллов|(?:под|об)нял(?:ся|ась|ось)|поднял(?:ся|ась|ось)|упал[аои]?|вырос(?:ла|ло)?|снизил(?:ся|ась|ось)|опустил(?:ся|ась|ось))(?![а-яё])/u;
  /* Сразу после нажатия счётчика (Пр177): «+1», «и ещё один», «ещё чашку» — ещё одно; «их было два», «всего два» — поправка; «убери один» — на одно меньше. count — сколько записала прошлая фраза. */
  function tapWords(raw, count) {
    const t = flat(raw), N = '(один|одна|одну|два|две|три|четыре|пять|[1-9])', num = x => ({один:1, одна:1, одну:1, два:2, две:2, три:3, четыре:4, пять:5}[x] || +x);
    if (/^(?:ну |а |и )?(?:ещ[её]|ещ[её] раз|ещ[её] (?:чашк[аеу]|чашечк[аеу]|стакан|порци[яю]|столько же|одн[ау] (?:чашк[аеу]|порци[яю])))$/u.test(t)) return 'ещё один';
    let m = new RegExp('^(?:и ещ[её]|плюс|и плюс|[+]) ?' + N + '$', 'u').exec(t) || /^\s*[+]\s*([1-9])\s*$/u.exec(String(raw));
    if (m) return 'ещё ' + (num(m[1]) === 1 ? 'один' : m[1]);
    if ((m = new RegExp('^(?:их |там )?(?:было|всего|всего было|было всего) ' + N + '$', 'u').exec(t))) return 'нет, ' + m[1];
    if ((m = new RegExp('^(?:минус|убери|убавь|сними|вычти) ' + N + '$', 'u').exec(t)) && num(m[1]) <= count) return num(m[1]) === count ? 'отмени' : 'нет, ' + (count - num(m[1]));
    return null;
  }
  function spread(raw, names) {
    let t = String(raw).toLowerCase().trim().replace(/[.!]+$/u, '');
    if (!t || t.length > 160 || /\?|\d[:.]\d|\d\d/u.test(t)) return null;
    const stem = f => f.length > 5 ? f.replace(/[аяьейоиую]+$/u, '') : f, clauses = [[]];
    const scales = names.flatMap(n => n.forms.map(f => f.toLowerCase()).filter(f => /^[а-яё]{4,}$/u.test(f) && !/(?:л|ла|лся|лась)$/u.test(f)).map(f => ({n, s:stem(f)}))).sort((a, b) => b.s.length - a.s.length);
    let odd = /\n|^за\s+(?:поза)?вчера/u.test(t);
    while (t) {
      let m;
      if ((m = /^\s*(?:[,;.\n]\s*(?:(?:а|и|но)\s+)?)+/u.exec(t)) || (m = /^\s+(?:а|и|но)\s+/u.exec(t)) || (m = /^и\s+/u.exec(t))) { if (clauses.at(-1).length) clauses.push([]); t = t.slice(m[0].length); continue; }
      if ((m = /^(?:\s+|[:—–=-]\s*)/u.exec(t))) { t = t.slice(m[0].length); continue; }
      const c = clauses.at(-1), when = MARK_WHEN.find(([re]) => (m = re.exec(t)) && !/[а-яё]/u.test(t[m[0].length] || ''));
      if (when) { c.push({w:when[1], day:when[2]}); if (/шн/u.test(m[0])) odd = true; t = t.slice(m[0].length); continue; }
      if ((m = /^([1-5]|[а-яё]+)(\s*(?:из|\/)\s*(?:5|пяти))?(?![а-яё\d/])/u.exec(t)) && (/^\d/u.test(m[1]) || MARK_VALUE[m[1]])) { c.push({v:+m[1] || MARK_VALUE[m[1]]}); if (m[2]) odd = true; t = t.slice(m[0].length); continue; }
      if ((m = /^по(?![а-яё])/u.exec(t))) { c.push({by:true}); odd = true; t = t.slice(2); continue; }
      if ((m = /^(?:тоже|так же|также|столько же)(?![а-яё])/u.exec(t))) { c.push({same:true}); odd = true; t = t.slice(m[0].length); continue; }
      if ((m = MARK_FILL.exec(t))) { if (/^(?:уровень|оценка|под|об|упа|вы|сниз|опу)/u.test(m[0])) odd = true; t = t.slice(m[0].length); continue; }
      m = /^[а-яё]+/u.exec(t); const hit = m && scales.find(x => m[0].startsWith(x.s) && m[0].length - x.s.length <= 3);
      if (!hit) return null;
      c.push({x:hit.n}); t = t.slice(m[0].length);
    }
    const marks = []; let day = null, part = null, wait = [], values = [], fresh = false;
    for (const c of clauses.filter(c => c.length)) {
      const w = c.filter(k => k.w), x = c.filter(k => k.x).map(k => k.x), v = c.filter(k => k.v).map(k => k.v), same = c.some(k => k.same), by = c.some(k => k.by);
      if (w.length > 2 || w.length === 2 && w[0].day === w[1].day) return null;
      if (w.length) { const d = w.find(k => k.day), p = w.find(k => !k.day); if (d) { day = d.w; part = null; } part = p ? p.w : part; fresh = true; }
      const put = (n, value) => marks.push({n, value, when:[day, part].filter(Boolean).join(' ')});
      if (wait.length) {
        if (x.length === 1 && v.length === 1 && (by || wait.length + 1 === 2 && c[0].x && clauses.length === 2 && /^\s*и\s/iu.test(raw))) { for (const n of [...wait, x[0]]) put(n, v[0]); wait = []; odd = true; continue; }
        if (x.length && !v.length && !same) { wait.push(...x); continue; }
        if (x.length === 1 && v.length === 1) { wait.push(x[0]); values.push(v[0]); continue; }
        if (!x.length && v.length === 1) { values.push(v[0]); if (values.length === wait.length) { wait.forEach((n, i) => put(n, values[i])); wait = []; values = []; odd = true; } continue; }
        return null;
      }
      if (x.length === v.length && x.length) { if (x.length > 1) odd = true; x.forEach((n, i) => put(n, v[i])); continue; }
      if (x.length === 1 && !v.length && same && marks.length) { put(x[0], marks.at(-1).value); continue; }
      if (!x.length && v.length === 1 && w.length && marks.length) { put(marks.at(-1).n, v[0]); continue; }
      if (x.length && !v.length && !same) { wait.push(...x); continue; }
      return null;
    }
    if (wait.length || !marks.length) return null;
    // «Тревога 4, сейчас 2» — было и стало: это читает «reword»
    if (marks.some((m, i) => !m.when && marks.some((k, j) => j > i && k.n === m.n))) return null;
    const groups = []; for (const m of marks) { const g = groups.find(g => g.when === m.when); if (g) { if (g.list.some(k => k.n === m.n)) return null; g.list.push(m); } else groups.push({when:m.when, list:[m]}); }
    if (groups.length > 3 || groups.length < 2 && !odd) return null;
    return groups.map(g => (g.when ? g.when + ' ' : '') + g.list.map(m => m.n.title.toLowerCase() + ' ' + m.value).join(', '));
  }
  function reword(raw, walk) {
    if (/\?|(?:^|[\s,])(?:завтра|буду|хочу|планирую|если|как|почему|сколько|не)(?=[\s,]|$)/iu.test(raw)) return raw;
    let t = String(raw).replace(/^(\s*(?:(?:я|сегодня|вчера)\s+)*выпил[аи]?)\s+уже\s+(?=(?:\d|один|одну|два|две|три|четыре)(?![а-яё:]))/iu, '$1 '), m; const E2 = '(?=\\s*(?:[,.;!]|$))', S2 = '(?<![а-яё])', rx = x => new RegExp(x, 'iu');
    // «тревога 4, сейчас уже 2», «была 5, сейчас где-то 4» — то же «была — сейчас»; «сейчас нет» — единица, «сейчас прошла» — шкала «Сейчас» спросит
    t = t.replace(rx(S2 + SCALE_SAID + '\\s+(?:был[ао]?\\s+)?(?:на\\s+)?' + N5 + '[\\s,]+(?:а\\s+|но\\s+)?(?:сейчас|теперь)\\s+(?:(?:уже|только|лишь|всего|где-то|примерно|около|вроде|на|стал[ао]?)\\s+)*' + N5 + E2), '$1 была $2, сейчас $3');
    m = rx(S2 + SCALE_SAID + '\\s+(?:был[ао]?\\s+)?(?:на\\s+)?' + N5 + '[\\s,]+(?:а\\s+|но\\s+)?(?:сейчас|теперь)\\s+(?:(?:уже|совсем|почти|вроде|ее|её|меня)\\s+)*(нет|прошл[ао]|уш(?:ла|ло)|отпустил[ао]|спал[ао]|стихл[ао]|исчезл[ао])' + E2).exec(t);
    if (m && (/^тревож|^тревог/iu.test(m[1]) || /^нет$/iu.test(m[3]))) { const gone = /^тревож|^тревог/iu.test(m[1]) && m[3].toLowerCase() === 'нет' && !/почти/iu.test(m[0]) ? ' 1' : ''; t = gone ? t.slice(0, m.index) + m[1] + ' была ' + m[2] + ', сейчас 1' + t.slice(m.index + m[0].length) : PAST_DAY.test(t.slice(0, m.index)) ? t.slice(0, m.index) + m[1] + ' ' + m[2] + t.slice(m.index + m[0].length) : DATED.test(t.slice(0, m.index)) ? t.slice(0, m.index) + m[1] + ' ' + m[2] + ', сейчас ' + m[1] + t.slice(m.index + m[0].length) : t.slice(0, m.index) + 'сейчас ' + m[1] + t.slice(m.index + m[0].length); }
    // «тревога была четыре, стала два» — сейчас два; «энергия стала четыре», «тревога снизилась до двух», «тревога теперь два»
    t = t.replace(rx(S2 + SCALE_SAID + '\\s+(?:с\\s+утра\\s+|утром\\s+|сначала\\s+)?(?:был[ао]?)\\s+' + N5 + '[\\s,]+(?:а\\s+|но\\s+|потом\\s+|сейчас\\s+|теперь\\s+|уже\\s+)*(?:стал[ао]?\\s+|сейчас\\s+|теперь\\s+|потом\\s+)+' + N5 + E2), (x, name, was, now, at, all) => PAST_DAY.test(all.slice(0, at)) && !/сейчас|теперь/iu.test(x) ? name + ' ' + (DIG[now.toLowerCase()] || now) : DATED.test(all.slice(0, at)) || /утр/iu.test(x) ? (/утр/iu.test(x) && !DATED.test(all.slice(0, at)) ? 'утром ' : '') + name + ' ' + (DIG[was.toLowerCase()] || was) + ', сейчас ' + name + ' ' + (DIG[now.toLowerCase()] || now) : name + ' ' + now);
    t = t.replace(rx(S2 + SCALE_SAID + '\\s+(?:уже\\s+|теперь\\s+|сейчас\\s+)*(?:(?:снизи|опусти|подня|повыси|увеличи|уменьши)(?:лась|лось)\\s+до|(?:упала|выросла|дошла|спала|поднялась|подросла)\\s+до|стал[ао]?(?:\\s+(?:на|уже))?|теперь)\\s+' + N5 + E2), (x, name, now) => name + ' ' + (DIG[now.toLowerCase()] || now));
    // «тревога с четырёх упала до двух»
    t = t.replace(rx(S2 + SCALE_SAID + '\\s+с\\s+' + N5 + '\\s+(?:упала|выросла|спала|снизилась|опустилась|поднялась|дошла)\\s+до\\s+' + N5 + E2), (x, name, was, now) => name + ' ' + (DIG[now.toLowerCase()] || now));
    // «энергия на нуле», «мотивация на максимуме»: край шкалы назван
    t = t.replace(rx(S2 + '(тревог[аи]|тревожность|энерги[яи]|мотиваци[яи])\\s+(?:на\\s+(?:нуле|минимуме)|ноль|нулевая|минимальная|минимум)' + E2), '$1 1');
    t = t.replace(rx(S2 + '(тревог[аи]|тревожность|энерги[яи]|мотиваци[яи])\\s+(?:на\\s+(?:максимуме|пике|всю\\s+катушку)|максимальная|максимум)' + E2), '$1 5');
    // «работал из дома с девяти до шести» — часы те же, что и без места
    t = t.replace(rx(S2 + '(' + WORKED + ')\\s+' + PLACED + '\\s+(?=с\\s+' + CLOCK + '\\s+до)'), '$1 ').replace(rx('(' + FROM_TO_H + ')\\s+(?:без\\s+(?:обеда|перерыва|перерывов))' + E2), '$1');
    // «работал с 9 до 18, обед час» — восемь часов: обед не работа. «Обед с часу до двух» — два куска работы
    m = rx('^(\\s*(?:(?:сегодня|вчера|я)\\s+)*)(' + WORKED + ')\\s+с\\s+(' + CLOCK + ')\\s+до\\s+(' + CLOCK + ')[\\s,]+(?:обед(?:ал[аи]?)?|перерыв(?:\\s+на\\s+обед)?)\\s+(?:был\\s+)?с\\s+(' + CLOCK + ')\\s+до\\s+(' + CLOCK + ')' + E2).exec(t);
    if (m) t = m[1] + m[2] + ' с ' + m[3] + ' до ' + m[19] + ' и с ' + m[27] + ' до ' + m[11] + t.slice(m[0].length);
    else {
      const LUNCH = '(час|полчаса|полтора\\s+часа|два\\s+часа|(?:\\d{1,2}|пятнадцать|двадцать|тридцать|сорок)\\s+минут)', OFF = {час:60, полчаса:30, 'полтора часа':90, 'два часа':120, пятнадцать:15, двадцать:20, тридцать:30, сорок:40};
      m = rx('^(\\s*(?:(?:сегодня|вчера|я)\\s+)*' + WORKED + ')\\s+с\\s+' + CLOCK + '\\s+до\\s+' + CLOCK + '[\\s,]+(?:(?:(?:из\\s+них|минус|вычти|без)\\s+)?' + LUNCH + '\\s+(?:на\\s+обед|обеда|обед(?:ал[аи]?)?|перерыв[а]?)|(?:(?:с\\s+)?перерыв(?:ом)?(?:\\s+на\\s+обед)?|(?:с\\s+)?обед(?:ом)?)\\s+(?:был\\s+|в\\s+)?' + LUNCH + ')' + E2).exec(t);
      // «обед в час» — время, а не длина
      if (m && !/обед\s+в\s+час/iu.test(t)) {
        const all = workSpan(m, 2), said = (m[16] || m[17]).toLowerCase().replace(/\s+/g, ' '), off = OFF[said] || OFF[said.split(' ')[0]] || +said.split(' ')[0] || 0;
        if (all && off && off < all) t = m[1] + ' ' + hourWords(all - off) + t.slice(m[0].length);
      }
      // «работал 8 часов, обед час» — работал он восемь: обед не прибавляется и не вычитается
      t = t.replace(rx('^(\\s*(?:(?:сегодня|вчера|я)\\s+)*' + WORKED + '\\s+(?:\\d+(?:[.,]\\d+)?|[а-яё]+)\\s+час(?:а|ов)?)[\\s,]+(?:(?:обед(?:ал[аи]?)?|перерыв(?:\\s+на\\s+обед)?)\\s+(?:был\\s+)?' + LUNCH + '|' + LUNCH + '\\s+(?:обед(?:ал[аи]?)?|на\\s+обед|перерыв))' + E2), '$1');
    }
    // «встал в полдень» — в 12; «в полседьмого без будильника» — будильник часа не меняет; «на двоечку» — на двойку
    t = t.replace(rx(S2 + '(встал[аи]?|поднял(?:ся|ась|ись)|проснул(?:ся|ась|ись))\\s+(?:в|к)\\s+(?:полдень|полудню)(?![а-яё])'), '$1 в 12').replace(rx(S2 + '((?:встал|поднял|проснул)[а-яё]*\\s+[^,.;]*?)[\\s,]+(?:без\\s+будильника|по\\s+будильнику|сам[аи]?)' + E2), '$1')
      .replace(/(?<![а-яё])на (едини|дво|тро|четв[её]р|пят[её]р)(?:чечку|ечку|очку)(?![а-яё])/giu, (x, k) => 'на ' + ({едини:'единицу', дво:'двойку', тро:'тройку'}[k.toLowerCase()] || (/^пят/i.test(k) ? 'пятёрку' : 'четвёрку'))).replace(/(на (?:единицу|двойку|тройку|четв[её]рку|пят[её]рку)) из (?:5|пяти)(?![а-яё])/iu, '$1');
    if (!walk) return t;   // тега «Прогулка» у человека нет: фраза остаётся как сказана
    // «час погулял с собакой», «сходили погулять», «погулял в парке» — прогулка
    t = t.replace(rx('(^|[,;]\\s*|(?:^|\\s)и\\s+)(?:(?:сходил|ходил|вышел|вышла|выходил|выбрал(?:ся|ась|ись))[аи]?\\s+(?:с\\s+[а-яё]+\\s+)?(?:по)?гулять|(?:долго|немного|хорошо|чуть-чуть|просто' + (rx('^\\s*вечером\\s+' + WALKED + '\\s*[.!]?$').test(t) ? '' : '|вечером') + ')\\s+' + WALKED + ')' + E2), '$1погулял');   // одно «вечером гулял» — как «гулял вечером»: в «Вечере» тега нет, где отметить, спросит
    t = t.replace(rx('(^|[,;]\\s*)(?:вечерняя|утренняя|дневная|короткая|долгая|длинная|небольшая)\\s+прогулка' + E2), '$1прогулка');
    t = t.replace(rx('(^|[,;]\\s*)(?:(' + WALK_SPAN + ')\\s+)?(' + WALKED + ')(?:\\s+(' + WALK_SPAN + '))?\\s+' + WALK_WITH + '(?:\\s+(' + WALK_SPAN + '))?' + E2), (x, a, s1, verb, s2, s3) => a + 'погулял' + (s1 || s2 || s3 ? ' ' + (s1 || s2 || s3) : ''));
    return t;
  }

  root.DayLive = {lastNight, riseSaid, unname, lead, reword, sleepWords, spread, tapWords, pauses, waits, yesNo, level, amount, tapTime, inOrder, amend, ago, FIRST, plainly, aside, other, drink:raw => DRINK.test(flat(raw)), did:raw => DID_ANY.test(' ' + flat(raw)), wrongThing, around, nowIs, numbered, afterAway, takeBack, menu, asks, plainAsk, first, last, lasting, openDay, run, SAY};
  if (typeof module !== 'undefined') module.exports = root.DayLive;
})(globalThis);
