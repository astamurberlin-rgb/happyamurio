/* Day-бот · пачка D1 (решение Астамура 19.12.2026): новые умения бота без языковой модели.
   Заметка и время раздела, время нажатия, порция счётчика Meal, поиск и правка записи дневника, практики «Осознанности»,
   удаление отметок за несколько дней, замеры тела, тренировки на день. match — чистая функция (строки и регулярные
   выражения); run меняет данные тем же путём, что рука, и даёт «Отменить». — Claude · 19.12.2026 */
(function () {
  'use strict';

  /* ═════ Разбор фразы: только строки ═════ */
  const norm = s => String(s == null ? '' : s).toLowerCase().replace(/ё/g, 'е');
  const tidy = s => norm(s).replace(/[«»"„“”]/g, ' ').replace(/\s+/g, ' ').trim();
  const pad = n => String(n).padStart(2, '0');
  const PART = 'утра|дня|вечера|ночи', END = '(?=\\s|$|[,;])';
  const HOURS = {час:1, один:1, одну:1, два:2, три:3, четыре:4, пять:5, шесть:6, семь:7, восемь:8, девять:9, десять:10, одиннадцать:11, двенадцать:12};
  const ORD = {первого:1, второго:2, третьего:3, четвертого:4, пятого:5, шестого:6, седьмого:7, восьмого:8, девятого:9, десятого:10, одиннадцатого:11, двенадцатого:12};
  const MINW = {'двадцать пять':25, 'сорок пять':45, пять:5, десять:10, пятнадцать:15, двадцать:20, тридцать:30, сорок:40, пятьдесят:50};
  function hm(h, m, part) {
    if (!Number.isInteger(h) || !Number.isInteger(m)) return null;
    if (part === 'вечера' && h < 12) h += 12;
    else if (part === 'дня' && h < 7) h += 12;
    else if (part === 'ночи' && h === 12) h = 0;
    return h >= 0 && h < 24 && m >= 0 && m < 60 ? pad(h) + ':' + pad(m) : null;
  }
  const hourOf = x => /^\d+$/.test(x) ? +x : HOURS[x];
  // «в 15:30», «в половине девятого», «в 8 утра», «в 13»
  const CLOCKS = [
    [new RegExp('(?:^|\\s)(?:(?:в|на|к)\\s+|[—-]\\s*)?(\\d{1,2})[:.](\\d{2})(?:\\s+(' + PART + '))?' + END), x => hm(+x[1], +x[2], x[3])],
    [new RegExp('(?:^|\\s)(?:в\\s+)?(?:половине\\s+|пол\\s?)(' + Object.keys(ORD).join('|') + ')(?:\\s+(' + PART + '))?' + END), x => hm(ORD[x[1]] - 1, 30, x[2])],
    [new RegExp('(?:^|\\s)в\\s+(\\d{1,2}|' + Object.keys(HOURS).join('|') + ')(?:\\s+час(?:а|ов)?)?\\s+(' + PART + ')' + END), x => hm(hourOf(x[1]), 0, x[2])],
    [new RegExp('(?:^|\\s)в\\s+(\\d{1,2})(?:\\s+час(?:а|ов)?)?(?!\\s*(?:мин|раз|дн))' + END), x => hm(+x[1], 0, null)]
  ];
  // «10 минут», «на 5 мин», «полчаса», «полтора часа», «час»
  const MINUTES = [
    [new RegExp('(?:^|\\s)(?:на\\s+)?(\\d+(?:[.,]\\d+)?)\\s*(?:минут[уы]?|мин\\.?)' + END), x => +x[1].replace(',', '.')],
    [new RegExp('(?:^|\\s)(?:на\\s+)?(' + Object.keys(MINW).join('|') + ')\\s+минут[уы]?' + END), x => MINW[x[1]]],
    [new RegExp('(?:^|\\s)(?:на\\s+)?полтора\\s+часа' + END), () => 90],
    [new RegExp('(?:^|\\s)(?:на\\s+)?полчаса' + END), () => 30],
    [new RegExp('(?:^|\\s)(?:на\\s+)?(\\d+(?:[.,]\\d+)?)\\s*(?:час(?:а|ов)?|ч)' + END), x => +x[1].replace(',', '.') * 60],
    [new RegExp('(?:^|\\s)(?:на\\s+)?час' + END), () => 60]
  ];
  function scan(list, s) {
    for (const [re, value] of list) {
      const m = re.exec(s), v = m && value(m);
      if (v == null || !(typeof v === 'string' || v > 0)) continue;
      return {value: v, cut: (s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim()};
    }
    return null;
  }
  const readClock = s => scan(CLOCKS, s), readMinutes = s => scan(MINUTES, s);
  const WDAY = [['понедельник', 1], ['вторник', 2], ['сред', 3], ['четверг', 4], ['пятниц', 5], ['суббот', 6], ['воскресень', 0]];
  const WDRE = '(?:^|\\s|,)(?:по|в|во|и|кажд\\S+)\\s+(понедельник\\S*|вторник\\S*|сред(?:у|ам|ы|а)|четверг\\S*|пятниц\\S*|суббот\\S*|воскресень\\S*)';
  function readDays(q) {
    if (/(?:^|\s)(?:каждый\s+день|ежедневно)(?=\s|$|[,:])/.test(q)) return [1, 2, 3, 4, 5, 6, 0];
    if (/(?:^|\s)(?:по\s+будням|в\s+будни)(?=\s|$|[,:])/.test(q)) return [1, 2, 3, 4, 5];
    if (/(?:^|\s)(?:по\s+выходным|в\s+выходные)(?=\s|$|[,:])/.test(q)) return [6, 0];
    const out = [], re = new RegExp(WDRE, 'g');
    let m;
    while ((m = re.exec(q))) { const d = WDAY.find(x => m[1].startsWith(x[0])); if (d && !out.includes(d[1])) out.push(d[1]); }
    return out.length ? out : null;
  }
  const dayIn = q => /(?:^|\s)завтра(?=\s|$)/.test(q) ? 'tomorrow' : /(?:^|\s)вчера(?=\s|$)/.test(q) ? 'yesterday' : 'today';

  function sport(q) {
    if (!/(?:^|\s)трениров/.test(q) || /(?:недел|месяц)/.test(q)) return null;
    if (!/^(?:а\s+)?(?:(?:какие|какая)\s+(?:у меня\s+)?(?:(?:сегодня|завтра|вчера)\s+)?(?:будут\s+|будет\s+|были\s+|была\s+)?тренировк|(?:покажи\s+)?расписание\s+тренировок|что\s+(?:у меня\s+)?(?:(?:сегодня|завтра|вчера)\s+)?(?:по|с)\s+тренировк|есть\s+ли\s+(?:у меня\s+)?(?:(?:сегодня|завтра|вчера)\s+)?тренировк|покажи\s+(?:мои\s+)?тренировки)/.test(q)) return null;
    return {kind:'d1_sport_plan', day: dayIn(q)};
  }
  function body(q) {
    if (/^(?:открой|покажи|открыть)\s+(?:мои\s+)?замеры(?:\s+тела)?$/.test(q) || /^замеры\s+тела$/.test(q)) return {kind:'d1_body', open:true};
    const m = q.match(/^(?:а\s+)?(?:как(?:ой|ая|ие|ими)\s+(?:у меня\s+)?(?:сейчас\s+)?(?:был[аио]?\s+|были\s+)?(?:мо[йяи]\s+)?(вес|талия|замеры(?:\s+тела)?|обхват(?:\s+\S+)?)|сколько\s+я\s+(?:сейчас\s+)?(вешу|весил[аи]?))(?:\s|$)/);
    return m ? {kind:'d1_body', open:false, what: m[2] ? 'вес' : m[1].split(' ')[0] === 'замеры' ? 'замеры' : m[1]} : null;
  }
  // Один день бот удаляет сам; здесь — только несколько дней.
  function wipe(q) {
    const m = q.match(/^(?:удали|убери|сотри|очисти|удалить)\s+(?:все\s+)?(?:(отметки|записи|теги|счетчики)\s+)?за\s+(.+)$/);
    if (!m) return null;
    const scope = m[1] === 'теги' ? 'tags' : m[1] === 'счетчики' ? 'counters' : 'all', r = m[2].trim();
    const words = {два:2, три:3, четыре:4, пять:5, шесть:6, семь:7}, days = (n, skip) => ({kind:'d1_journal_wipe', span:'days', n, skip, scope});
    let x;
    if (/^(?:прошлые\s+|эти\s+)?выходные$/.test(r)) return {kind:'d1_journal_wipe', span:'weekend', scope};
    if ((x = r.match(/^(?:последние\s+|прошлые\s+)?(\d{1,2}|два|три|четыре|пять|шесть|семь)\s+(?:дня|дней|суток)$/))) {
      const n = /^\d+$/.test(x[1]) ? +x[1] : words[x[1]];
      return n >= 2 && n <= 31 ? days(n, 0) : null;
    }
    if (/^(?:последнюю\s+|всю\s+)?неделю$/.test(r)) return days(7, 0);
    if (/^(?:вчера и сегодня|сегодня и вчера)$/.test(r)) return days(2, 0);
    if (/^(?:позавчера и вчера|вчера и позавчера)$/.test(r)) return days(2, 1);
    return null;
  }
  function voice(q) {
    if (/:\s*\S/.test(q) || !/(?:голосов|аудио|(?:^|\s)голос(?:ом)?(?:\s|$))/.test(q) || !/(?:дневник|запис[ьи]|заметк)/.test(q)) return null;
    if (!/^(?:запиши|запишем|надиктуй|надиктую|продиктуй|прикрепи|добавь|приложи|хочу|можно)(?:\s|$)/.test(q)) return null;
    return {kind:'d1_diary_voice', how: /(?:аудиофайл|аудио\s*файл|прикрепи|приложи|(?:^|\s)файл)/.test(q) ? 'file' : 'record'};
  }
  function find(q) {
    const m = q.match(/^(?:найди|найти|поищи|ищи|поиск|отыщи)\s+(.+)$/);
    if (!m || !/(?:запис|дневник|блокнот)/.test(m[1])) return null;
    const query = m[1]
      .replace(/^(?:мне\s+)?(?:в\s+(?:моем\s+|моих\s+)?(?:дневнике|записях|блокнотах|блокноте)|по\s+(?:дневнику|записям)|все\s+записи|запис[ьи](?:\s+в\s+дневнике)?)\s*/, '')
      .replace(/^[:—-]\s*/, '')
      .replace(/^(?:запис[ьи]\s+)?(?:про|о|об|со\s+словом|со\s+словами|слово|слова|где\s+(?:есть|было)|с\s+текстом|по\s+слову)\s+/, '').trim();
    return {kind:'d1_diary_find', query};
  }
  const WHICH = {последн:'last', утренн:'morning', дневн:'day', вечерн:'evening', ночн:'night', вчерашн:'yesterday', сегодняшн:'today'};
  const SELRE = '(последн|утренн|дневн|вечерн|ночн|вчерашн|сегодняшн)(?:ей|ой|юю|ую|яя|ая)';
  function entryEdit(q) {
    let m = q.match(new RegExp('^(?:допиши|допишем|добавь|дополни)\\s+(?:к|в)\\s+(?:' + SELRE + '\\s+)?запис[иь](?:\\s+(?:про|о|об)\\s+([^:]+?))?\\s*[:—]\\s*(.+)$'));
    // «допиши к последней записи: …» бот умеет сам
    if (m && (m[1] || m[2]) && !(m[1] === 'последн' && !m[2])) return {kind:'d1_diary_edit', op:'append', which: m[2] ? 'about' : WHICH[m[1]], about: m[2] ? m[2].trim() : '', text: m[3].trim()};
    m = q.match(new RegExp('^(?:исправь|поправь|замени|поменяй)\\s+в\\s+' + SELRE + '\\s+записи\\s+(?:слово\\s+|слова\\s+)?(.+?)\\s+на\\s+(.+)$'));
    if (m) return {kind:'d1_diary_edit', op:'replace', which: WHICH[m[1]], from: m[2].trim(), to: m[3].trim()};
    m = q.match(new RegExp('^(?:переименуй|назови|озаглавь)\\s+' + SELRE + '\\s+запись\\s*(?:в\\s+|как\\s+|[:—]\\s*)?(.+)$'));
    return m ? {kind:'d1_diary_edit', op:'title', which: WHICH[m[1]], title: m[2].trim()} : null;
  }
  const MINDW = /(?:практик|медитаци|дыхани|дыхательн|осознанност)/;
  const clean = (s, words) => s.replace(/[:,—]/g, ' ').replace(new RegExp('(?:^|\\s)(?:' + words + ')(?=\\s|$)', 'g'), ' ').replace(/\s+/g, ' ').trim();
  function mind(q, asked) {
    if (!MINDW.test(q) || /тренировк/.test(q)) return null;
    if (/^(?:а\s+)?(?:сколько|какая|какой|покажи)\s/.test(q) && /(?:практик|осознанност)/.test(q) && /(?:сколько|цел[ьи]|покажи|минут)/.test(q) && !/(?:недел|месяц|расписани)/.test(q))
      return {kind:'d1_mind_minutes', day: dayIn(q)};
    if (asked || /(?:дневник|блокнот|заметк)/.test(q)) return null;
    let m, s, time = null, minutes = null;
    const take = () => { const c = readClock(s); if (c) { time = c.value; s = c.cut; } const d = readMinutes(s); if (d) { minutes = d.value; s = d.cut; } };
    if (/(?:из|по)\s+расписани[яю]/.test(q) && (m = q.match(/^(?:отметь|отметить|отметим|выполнил[аи]?|сделал[аи]?|засчитай|запиши)\s+(.+)$/))) {
      const rest = m[1].replace(/\s*(?:из|по)\s+расписани[яю]\s*/, ' ');
      const part = /утренн/.test(rest) ? 'morning' : /дневн/.test(rest) ? 'day' : /вечерн/.test(rest) ? 'evening' : null;
      return {kind:'d1_mind_mark', name: clean(rest, '(?:утренн|дневн|вечерн)\\S*|практик\\S*|сегодня|мою|мой|мое'), part};
    }
    if ((m = q.match(/^(?:поставь|запланируй|добавь|внеси|запиши)\s+(.+)$/))) {
      const days = readDays(q), once = /(?:^|\s)(завтра|сегодня|послезавтра)(?=\s|$)/.exec(q);
      if (/в\s+расписание/.test(q) || days || (once && /^(?:поставь|запланируй)/.test(q))) {
        s = m[1]; take();
        s = s.replace(/(?:^|\s)(?:в\s+расписание(?:\s+практик)?|каждый\s+день|ежедневно|по\s+будням|в\s+будни|по\s+выходным|в\s+выходные|один\s+раз|разово|завтра|сегодня|послезавтра)(?=\s|$|[,:])/g, ' ').replace(new RegExp(WDRE, 'g'), ' ');
        return {kind:'d1_mind_plan', name: clean(s, 'практик[уаи]?|на|в|по|и'), repeat: days ? 'weekly' : 'once', days: days || [],
          when: days || !once ? null : once[1] === 'завтра' ? 'tomorrow' : once[1] === 'послезавтра' ? 'after' : 'today', time, minutes};
      }
    }
    if (/^(?:исправь|поправь|измени|поменяй)\s/.test(q) && /(?:практик|медитаци)/.test(q)) {
      s = q.replace(/^\S+\s+/, '');
      let from = null;
      const sw = s.match(/(?:^|\s)не\s+(\d+)\s*(?:минут\S*|мин)?\s*,?\s*а\s+(\d+)\s*(?:минут\S*|мин)?/);
      if (sw) { from = +sw[1]; minutes = +sw[2]; s = s.replace(sw[0], ' '); const c = readClock(s); if (c) { time = c.value; s = c.cut; } }
      else take();
      if (minutes == null && !time) return null;
      return {kind:'d1_mind_edit', name: clean(s, 'время|длительность|практик\\S*|на|в|по|сегодня'), from, minutes, time};
    }
    m = q.match(/^(?:запиши|запишем|записать|добавь|отметь|внеси)\s+(?:в\s+осознанность|практику|практика)\s*[:—]?\s*(.*)$/) || q.match(/^практика\s*[:—]\s*(.+)$/);
    if (!m) return null;
    s = m[1]; take();
    return {kind:'d1_mind_log', name: clean(s, 'на|в|сегодня'), minutes, time};
  }
  function portion(q) {
    const m = q.match(/^(?:я\s+)?(?:съел[аи]?|съем|добавь|плюс|еще|запиши|отметь|поел[аи]?)\s+(?:(\d+|одну|две|три|четыре|пять)\s+)?порци[юияй]\s*(.*)$/);
    if (!m) return null;
    const n = m[1] ? (/^\d+$/.test(m[1]) ? +m[1] : {одну:1, две:2, три:3, четыре:4, пять:5}[m[1]]) : 1;
    return n >= 1 && n <= 9 ? {kind:'d1_meal_portion', count: n, name: m[2].trim()} : null;
  }
  // «Добавь заметку к утру: …» бот умеет сам — здесь без «добавь».
  function sectionNote(q) {
    const m = q.match(/^(?:(?:запиши|сделай|оставь|напиши|продиктуй|продиктую|надиктуй)\s+)?заметк[ауи]\s+(?:к|ко|для|в)\s+(?:разделу?\s+|раздела\s+)?([^:—]+?)\s*(?:[:—]\s*(.*))?$/);
    if (!m || /^(?:дневник|блокнот|дн[юя]|день)/.test(m[1])) return null;
    return {kind:'d1_section_note', section: m[1].trim(), text: (m[2] || '').trim()};
  }
  const SECW = /^(?:утр[оауе]|завтрак[ау]?|обед[ау]?|ужин[ау]?|вечер[ау]?|полдник[ау]?|перекус[ау]?|подъем[ау]?)$/;
  const NTH = [[/^перв/, 1], [/^втор(?:ой|ая|ое|ого|ую)$/, 2], [/^трет/, 3], [/^четверт/, 4], [/^пят(?:ый|ая|ое|ого|ую)$/, 5], [/^последн/, 'last']];
  function target(raw, time) {
    const words = clean(raw.replace(/-+\s*$/, ''), 'сегодня|раздела?|на|в|у').split(' ').filter(Boolean);
    let nth = null;
    if (words.length > 1) { const hit = NTH.find(x => x[0].test(words[0])); if (hit) { nth = hit[1]; words.shift(); } }
    const name = words.join(' ');
    if (!name || words.length > 3 || /^(?:я|ты|он|она|оно|они|мы|это|там|тут|вчера|завтра|все)$/.test(words[0])) return null;
    if (nth == null && SECW.test(name)) return {kind:'d1_section_time', section: name, time, clear:false};
    return {kind:'d1_tap_time', name, nth, time};
  }
  function clock(q) {
    let m = q.match(/^(?:сотри|убери|удали|сбрось|очисти)\s+время\s+(?:раздела\s+)?(\S+(?:\s\S+)?)$/);
    if (m) return {kind:'d1_section_time', section: m[1], time:null, clear:true};
    m = q.match(/^(?:поставь|измени|поменяй|поправь|исправь|установи|запиши)\s+время\s+(.+)$/) || q.match(/^время\s+(.+)$/);
    if (m) { const c = readClock(m[1]); return c ? target(c.cut, c.value) : null; }
    // «Последний раз пил кофе в 15:00», «в 19:20 был кофе» — то же, что «кофе был в …» (29.12.2026).
    m = q.match(/^(?:я\s+)?последний\s+раз\s+(?:я\s+)?(?:вы)?(?:пил|курил)[аи]?\s+(.+?)\s+(в\s+\S+(?:\s+(?:утра|дня|вечера|ночи))?)$/);
    if (m) { const c = readClock(m[2]); return c && !c.cut ? target('последний ' + m[1], c.value) : null; }
    q = q.replace(/^(в\s+\d{1,2}:\d\d)\s+(был[аио]?)\s+(.+)$/, '$3 $2 $1');
    m = q.match(/^(?:а\s+)?(.+?)\s+(?:был[аио]?|начал(?:ся|ась|ось))\s+(.+)$/);
    if (m && !/[:,]/.test(m[1])) {
      const c = readClock(m[2].replace(/(?:^|\s)сегодня(?=\s|$)/g, ' ').trim());
      if (c && !c.cut) return target(m[1], c.value);
    }
    return null;
  }
  function match(text) {
    const raw = tidy(text);
    if (!raw || raw.length > 300) return null;
    const asked = /\?\s*$/.test(raw), q = raw.replace(/[?.!\s]+$/, '');
    return sport(q) || body(q) || mind(q, asked) || (asked ? null : voice(q) || find(q) || entryEdit(q) || portion(q) || clock(q));   // удаление за несколько дней не берём: утверждённое правило «За несколько дней сразу не удаляю. Назови один день.»; заметку к разделу («заметка к обеду: …») бот Day уже пишет сам — сверка с набором «Дневник и заметки», 19.12.2026
  }

  /* ═════ Дела: данные приложения ═════ */
  const OFF = 'Записи Day сейчас недоступны. Это пока только руками.';
  const copy = x => (x == null ? x : JSON.parse(JSON.stringify(x)));
  const cap = s => { s = String(s || '').trim(); return s ? s[0].toLocaleUpperCase('ru') + s.slice(1) : s; };
  const num = v => (Math.round(v * 10) / 10).toLocaleString('ru-RU');
  const plural = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? b : c;
  const shift = (date, n) => { const d = new Date(date + 'T12:00:00'); d.setDate(d.getDate() + n); return isoOf(d); };
  const dateRu = date => typeof ruDate === 'function' ? ruDate(date) : date;
  const now = () => typeof nowHM === 'function' ? nowHM() : pad(new Date().getHours()) + ':' + pad(new Date().getMinutes());
  const DAYW = {today:'Сегодня', yesterday:'Вчера', tomorrow:'Завтра', after:'Послезавтра'};
  const dayDate = d => shift(todayISO(), {tomorrow:1, yesterday:-1, after:2}[d] || 0);
  const owner = () => { try { return DayData.account.current().uid; } catch (e) { return null; } };
  const guard = () => { const who = owner(); return fn => () => { if (owner() !== who) throw Error('Аккаунт изменился. Повтори фразу.'); return fn(); }; };
  function line(box, text) { if (!box || typeof document === 'undefined') return; const s = document.createElement('strong'); s.textContent = text; box.append(s); }
  function persist() { if (typeof saveNow !== 'function' || !saveNow()) throw Error('Не удалось сохранить.'); }
  function paint() {
    try { if (typeof renderDay === 'function') renderDay(); } catch (e) { /* экран дня не открыт */ }
    try { if (typeof renderTapSheet === 'function') renderTapSheet(); } catch (e) { /* листа нажатий нет */ }
  }
  function blocked(date) {
    if (typeof DayChatMarks !== 'undefined' && DayChatMarks.available) return DayChatMarks.available(date) || '';
    return DB.days && DB.days[date] && DB.days[date].locked ? 'День закрыт — открой замок, чтобы менять.' : '';
  }
  // Чат открыт со страницы прошлого дня («Пишу в «Сейчас» · 21 декабря»): правка идёт в тот день. «Кофе был в 8» двигало сегодняшнюю чашку (24.12.2026).
  const dayOf = (api, said) => api.day ? api.day(said) : todayISO();
  const dayWord = date => date === todayISO() ? 'сегодня' : dateRu(date);
  const care = () => typeof SelfCare !== 'undefined' && SelfCare.data ? SelfCare.data() : HappyCare.init(DB, todayISO());
  // Пузырь «сохранено» со строкой и «Отменить».
  function saved(api, head, text, undo, undone) { const box = api.bubble(head); line(box, text); api.undoButton(box, [{undo}], undone); return box; }
  // Слова человека с его регистром.
  function orig(answer, piece) { const i = norm(answer).lastIndexOf(piece); return !piece || i < 0 ? piece || '' : String(answer).slice(i, i + piece.length); }
  const afterColon = answer => { const i = String(answer).search(/[:—]/); return i < 0 ? '' : String(answer).slice(i + 1).trim(); };
  function nominative(w) {
    const l = norm(w);
    if (l.length < 4) return w;
    if (/юю$/.test(l)) return w.slice(0, -2) + 'яя';
    if (/ую$/.test(l)) return w.slice(0, -2) + 'ая';
    if (/ю$/.test(l)) return w.slice(0, -1) + 'я';
    return /у$/.test(l) ? w.slice(0, -1) + 'а' : w;
  }
  const newName = raw => cap(raw.split(/\s+/).map(nominative).join(' '));
  function sameWord(a, b) {
    if (a === b) return true;
    const n = Math.min(a.length, b.length);
    let i = 0; while (i < n && a[i] === b[i]) i++;
    return n >= 3 && i >= Math.max(3, Math.max(a.length, b.length) - 2);
  }
  // Свои названия в другой форме слова: «обеду» — «Обед», «овощей» — «Овощи».
  function pickBy(list, said, nameOf) {
    const want = tidy(said).split(' ').filter(Boolean);
    if (!want.length) return [];
    const words = x => tidy(nameOf(x)).split(' ').filter(Boolean);
    const hits = list.filter(x => { const have = words(x); return want.every(w => have.some(h => sameWord(w, h))); });
    const exact = hits.filter(x => words(x).length === want.length);
    return exact.length ? exact : hits;
  }
  const sectionsBy = said => { const s = tidy(said).replace(/^раздел[ау]?\s+/, ''); const w = (DB.sections || []).filter(x => x.w && tidy(x.w) === s); return w.length ? w : pickBy(DB.sections || [], s, x => x.t); };
  const stems = q => tidy(q).split(' ').filter(w => w.length > 1).map(w => w.length > 6 ? w.slice(0, -2) : w.length > 4 ? w.slice(0, -1) : w);
  // Один вариант — сразу, несколько — вопрос кнопками.
  function choose(api, prompt, items, nameOf, act) {
    if (items.length === 1) return act(items[0]);
    const g = guard();
    api.ask(prompt, items.slice(0, 6).map((x, i) => ({name: nameOf(x, i), run: g(() => act(x))})).concat([{name:'Отмена', run:() => api.bubble('Хорошо, ничего не меняю.')}]));
  }
  // Вопрос с ответом словами: ответ первым получает reply (pending.flow в chat.js).
  function askText(api, prompt, options, reply) {
    const list = options.concat([{name:'Отмена', run:() => api.bubble('Хорошо, ничего не записываю.')}]);
    list.flow = true;
    list.reply = said => {
      const t = tidy(said).replace(/[.!]+$/, '');
      if (/^(?:не надо|нет|отмени|стоп)$/.test(t)) { api.bubble('Хорошо, ничего не записываю.'); return true; }
      return list.some(o => tidy(o.name) === t) ? false : reply(String(said).trim(), t);
    };
    api.ask(prompt, list);
  }

  // Раздел дня: заметка и время — через HappyCare.editSection, как сохраняет сам раздел.
  function writeSection(api, section, change, doneLine, date) {
    const stop = blocked(date), k = section.k;
    if (stop) { api.bubble(stop); return; }
    const draft = ((DB.selfCare && DB.selfCare.wheelDrafts || {})[date] || {})[k];
    if (draft && draft.dirty) { api.bubble('В разделе «' + section.t + '» открыт черновик. Сохрани или отмени его и повтори фразу.'); return; }
    const d = day(date), had = k in d.cp, old = copy(d.cp[k] || null), cp = d.cp[k] || {};
    const next = HappyCare.editSection(cp, cp, change({...cp}), {id: HappyCare.uid()}, {t: now(), ms: Date.now()});
    if (!next) { api.bubble('В разделе «' + section.t + '» ' + dayWord(date) + ' нет отметок, а время без отметки не сохраняется. Сначала отметь шкалу или тег.'); return; }
    d.cp[k] = next;
    try { persist(); } catch (e) { if (had) d.cp[k] = old; else delete d.cp[k]; throw e; }
    paint();
    const mark = JSON.stringify(next);
    saved(api, 'Сохранено · ' + dateRu(date), doneLine, () => {
      const cur = DB.days[date] && DB.days[date].cp;
      if (!cur || JSON.stringify(cur[k]) !== mark) throw Error('Раздел уже изменился. Отменить нельзя.');
      if (had) cur[k] = old; else delete cur[k];
      persist(); paint();
    }, 'Отменено · ' + dateRu(date) + ' · ' + section.t);
  }
  function setTime(api, section, time, date) {
    const cp = ((DB.days[date] || {}).cp || {})[section.k] || {};
    if (!time && cp.tm !== 'm') { api.bubble('У раздела «' + section.t + '» ' + dayWord(date) + ' своё время не стоит. Стирать нечего.'); return true; }
    if (time && cp.tm === 'm' && cp.time === time) { api.bubble(section.t + ': уже ' + time + '.'); return true; }
    writeSection(api, section, c => {
      if (time) { if (c.tm !== 'm' && c.time) c.t0 = c.time; c.time = time; c.tm = 'm'; }
      else { if (c.t0) c.time = c.t0; else delete c.time; delete c.t0; delete c.tm; }
      return c;
    }, section.t + (time ? ' → время ' + time : ' → своё время убрано'), date);
    return true;
  }

  // «Осознанность»: записать практику тем же HappyCare.addPractice, что форма «Записать практику».
  function addPractice(api, date, v) {
    const stop = blocked(date);
    if (stop) { api.bubble(stop); return; }
    const p = HappyCare.addPractice(DB, date, v.time || now(), v.minutes, v.name || 'Практика', v.planId || null);
    const drop = () => { const d = HappyCare.dayData(DB, date); d.practices = d.practices.filter(x => x.id !== p.id); };
    try { persist(); } catch (e) { drop(); throw e; }
    paint();
    api.own(saved(api, 'Практика записана · ' + dateRu(date), p.time + ' · ' + p.name + ' · ' + num(p.minutes) + ' мин', () => {
      if (!HappyCare.readDay(DB, date).practices.some(x => x.id === p.id)) throw Error('Практика уже удалена.');
      drop(); persist(); paint();
    }, 'Отменено · ' + p.name));
  }
  const partOf = t => { const h = +String(t).slice(0, 2); return h < 12 ? 'morning' : h < 18 ? 'day' : 'evening'; };

  // Дневник.
  const entries = () => (DB.selfCare && DB.selfCare.entries) || [];
  const hay = e => norm([e.title, e.text].concat((e.additions || []).map(x => x.text)).join(' '));
  const byNewest = () => entries().slice().sort((x, y) => (y.date + ' ' + y.time).localeCompare(x.date + ' ' + x.time));
  const entryName = e => dateRu(e.date) + ', ' + e.time + ' «' + e.title + '»';
  function openEntry(api, box, e) {
    if (typeof SelfCare !== 'undefined' && SelfCare.open) api.button(box, 'Открыть запись', () => { try { SelfCare.open('entry', e.id); } catch (x) { api.bubble(x.message); } });
  }
  function pickEntries(a) {
    const all = byNewest(), t = todayISO(), h = e => +String(e.time).slice(0, 2);
    if (a.which === 'about') { const w = stems(a.about); return w.length ? all.filter(e => w.every(s => hay(e).includes(s))) : []; }
    const by = {last: () => true, today: e => e.date === t, yesterday: e => e.date === shift(t, -1), morning: e => h(e) >= 4 && h(e) < 12,
      day: e => h(e) >= 12 && h(e) < 18, evening: e => h(e) >= 18, night: e => h(e) < 4 || h(e) >= 22};
    return all.filter(by[a.which]).slice(0, 1);
  }
  function editEntry(api, e, a, answer) {
    const date = a.op === 'append' ? todayISO() : e.date, stop = blocked(date);
    if (stop) { api.bubble(stop); return; }
    const live = () => { const x = entries().find(y => y.id === e.id); if (!x) throw Error('Эта запись уже удалена.'); return x; };
    if (a.op === 'append') {
      const text = afterColon(answer) || a.text, add = HappyCare.appendEntry(DB, e.id, date, now(), text);
      add.text = text;
      const drop = () => {
        const x = live(), at = x.additions.findIndex(y => y.id === add.id), ev = (DB.days[date] && DB.days[date].care && DB.days[date].care.events) || [];
        if (at < 0) throw Error('Эта добавка уже удалена.');
        x.additions.splice(at, 1);
        const i = ev.findIndex(y => y.type === 'diary-appended' && y.additionId === add.id); if (i >= 0) ev.splice(i, 1);
      };
      try { persist(); } catch (x) { drop(); throw x; }
      paint();
      openEntry(api, saved(api, 'Дописано · ' + entryName(e), text, () => { drop(); persist(); paint(); }, 'Отменено · запись «' + e.title + '» как была'), e);
      return;
    }
    const old = {title: e.title, text: e.text, autoTitle: e.autoTitle};
    let what;
    if (a.op === 'replace') {
      if (e.body) { api.bubble('В записи «' + e.title + '» есть оформление, её текст пока правится только руками: «⋯» → «Редактировать».'); return; }
      const i = norm(e.text).indexOf(a.from), to = orig(answer, a.to);
      if (i < 0) { openEntry(api, api.bubble('Не нашёл «' + a.from + '» в записи «' + e.title + '». Ничего не изменил.'), e); return; }
      e.text = e.text.slice(0, i) + to + e.text.slice(i + a.from.length);
      if (e.autoTitle) e.title = e.text.trim().split('\n')[0].slice(0, 70) || e.title;
      what = '«' + a.from + '» → «' + to + '»';
    } else { e.title = cap(orig(answer, a.title)).slice(0, 120); e.autoTitle = false; what = '«' + old.title + '» → «' + e.title + '»'; }
    const mark = e.title + '\n' + e.text;
    try { persist(); } catch (x) { Object.assign(e, old); throw x; }
    paint();
    openEntry(api, saved(api, 'Исправлено · ' + dateRu(e.date) + ', ' + e.time, what, () => {
      const x = live();
      if (x.title + '\n' + x.text !== mark) throw Error('Запись уже изменилась. Отменить нельзя.');
      Object.assign(x, old); persist(); paint();
    }, 'Отменено · запись как была'), e);
  }

  const RUN = {
    d1_section_note(a, api, answer) {
      const found = sectionsBy(a.section);
      if (found.length !== 1) return false;
      const section = found[0];
      const write = text => writeSection(api, section, cp => { cp.note = cp.note ? cp.note + '\n' + text : text; return cp; }, section.t + ' → заметка: ' + text, dayOf(api, answer));
      const text = a.text ? afterColon(answer) || a.text : '';
      if (text) write(text);
      else askText(api, 'Что записать в заметку раздела «' + section.t + '»? Напиши или продиктуй.', [], said => { if (!said || /\?$/.test(said)) return false; write(said); return true; });
    },
    d1_section_time(a, api, answer) {
      const found = sectionsBy(a.section);
      return found.length === 1 ? setTime(api, found[0], a.clear ? null : a.time, dayOf(api, answer)) : false;
    },
    // Время нажатия: как пилюля времени в листе нажатий (rec.t и save()).
    d1_tap_time(a, api, answer) {
      const date = dayOf(api, answer), counters = pickBy(DB.taps || [], a.name, c => c.t);
      if (!counters.length) { const s = a.nth == null ? sectionsBy(a.name) : []; return s.length === 1 ? setTime(api, s[0], a.time, date) : false; }
      const tapsOf = c => ((DB.days[date] || {}).taps || {})[c.k] || [];
      const set = (c, rec) => {
        const stop = blocked(date), old = rec.t || null, id = rec.counterEventId;
        if (stop) { api.bubble(stop); return; }
        if (typeof save !== 'function') { api.bubble(OFF); return; }
        if (old === a.time) { api.bubble(c.t + ': уже ' + a.time + '.'); return; }
        rec.t = a.time; save(); paint();
        saved(api, 'Сохранено · ' + dateRu(date), c.t + ': ' + (old || 'без времени') + ' → ' + a.time, () => {
          const r = tapsOf(c).find(x => x === rec || (id && x.counterEventId === id));
          if (!r || r.t !== a.time) throw Error('Нажатие уже изменилось. Отменить нельзя.');
          r.t = old; save(); paint();
        }, 'Отменено · ' + dateRu(date) + ' · ' + c.t);
      };
      choose(api, 'У какого счётчика поправить время?', counters, c => c.t, c => {
        const list = tapsOf(c), order = list.map((x, i) => ({x, i})).sort((p, q) => (p.x.t || '99').localeCompare(q.x.t || '99') || p.i - q.i).map(o => o.x);
        /* «Кофе был в 15:00», «последний кофе был три часа назад» — ещё одно нажатие, прежние стоят на месте. Есть нажатие в пределах часа, без времени
           или только что записанное — вопрос, оно ли это. «Последний» сразу после «выпил кофе» — время этого нажатия (координатор, 29.12.2026). */
        if ((a.nth == null || a.nth === 'last') && api.justTap) {
          const just = api.justTap(c, date), mine = just && order.find(x => just.includes(x.counterEventId || x.id)), mins = t => +t.slice(0, 2) * 60 + +t.slice(3);
          if (mine && a.nth === 'last') return set(c, mine);
          if (list.length === 1 && !list[0].t) return set(c, list[0]);   // единственное нажатие без времени — ему его и ставят
          const gap = x => x.t ? Math.abs(mins(x.t) - mins(a.time)) : 0, same = order.find(x => x.t === a.time);
          const near = same || mine || order.filter(x => gap(x) <= 60).sort((p, q) => gap(p) - gap(q))[0];
          const add = () => api.submit((date === shift(todayISO(), -1) && api.day() !== date ? 'вчера ' : '') + c.t + ' в ' + a.time);
          if (!near) return add();
          if (same) return set(c, same);
          const g = guard();
          api.ask('«' + c.t + '» уже стоит ' + (near.t ? 'в ' + near.t : 'без времени') + '. Это та же запись?', [
            {name:'Да, исправить на ' + a.time, run:g(() => set(c, near))}, {name:'Нет, добавить ещё', run:g(add)}, {name:'Отмена', run:() => api.bubble('Хорошо, ничего не меняю.')}]);
          return;
        }
        if (!list.length) { api.bubble(cap(dayWord(date)) + ' «' + c.t + '» без нажатий. Менять нечего.'); return; }
        const rec = a.nth === 'last' ? order.filter(x => x.t).pop() || order[order.length - 1] : a.nth ? order[a.nth - 1] : null;
        if (rec) set(c, rec);
        else if (a.nth) api.bubble(cap(dayWord(date)) + ' у «' + c.t + '» ' + list.length + ' ' + plural(list.length, 'нажатие', 'нажатия', 'нажатий') + '. Такого по счёту нет.');
        else choose(api, 'Какое нажатие «' + c.t + '» поправить?', order, (r, i) => (i + 1) + ' · ' + (r.t || 'без времени'), r => set(c, r));
      });
    },
    // Порция счётчика Meal: та же tapAdd, что у кнопки «+» на главной; отмена — её «−» (tapUndo).
    d1_meal_portion(a, api) {
      if (typeof tapAdd !== 'function' || typeof tapUndo !== 'function' || typeof tapTotal !== 'function') return false;
      const mine = (DB.taps || []).filter(c => c.mealCounterId), list = a.name ? pickBy(mine, a.name, c => c.t) : mine;
      if (!list.length) return false;   // счётчика еды с таким названием на главной нет — дальше ответит правило про Meal
      choose(api, 'В какой счётчик еды добавить порцию?', list, c => c.t, c => {
        const date = todayISO(), stop = blocked(date), total = () => tapTotal(DB.days[date] || {}, c.k);
        if (typeof curDate !== 'undefined' && curDate !== date) { api.bubble('На главной открыт другой день: ' + dateRu(curDate) + '. Порцию из чата пишу только за сегодня — открой сегодняшний день и повтори.'); return; }
        if (stop) { api.bubble(stop); return; }
        const before = total();
        for (let i = 0; i < a.count; i++) tapAdd(c.k);
        const after = total(), added = after - before;
        if (added <= 0) { api.bubble('Порция не добавилась. Проверь связь с Happy Meal в настройках.'); return; }
        api.own(saved(api, 'Сохранено · ' + dateRu(date), c.t + ' +' + added + (c.mealPortion ? ' · порция ' + c.mealPortion : '') + ' · стало ' + after + ' · Happy Meal', () => {
          if ((typeof curDate !== 'undefined' && curDate !== date) || total() !== after) throw Error('Счётчик уже изменился. Порция снимается кнопкой «−» на главной.');
          for (let i = 0; i < added; i++) tapUndo(c.k);
        }, 'Отменено · ' + dateRu(date) + ' · ' + c.t));
      });
    },
    d1_diary_find(a, api) {
      const search = query => {
        const w = stems(query);
        if (!w.length) return false;
        // Заметки дня — тоже слова человека: «найди запись про друга» их пропускало (карта ситуаций 70, 23.12.2026).
        const notes = Object.entries(DB.days).filter(([, x]) => x.note).map(([date, x]) => ({date, time:'', note:true, title:String(x.note).split('\n')[0].slice(0, 60), text:x.note}));
        const found = byNewest().concat(notes).filter(e => w.every(s => hay(e).includes(s))).sort((x, y) => (y.date + ' ' + y.time).localeCompare(x.date + ' ' + x.time));
        if (!found.length) { api.bubble('Не нашёл в дневнике записей со словами «' + query + '».'); return true; }
        const box = api.bubble('В дневнике ' + found.length + ' ' + plural(found.length, 'запись', 'записи', 'записей') + ' со словами «' + query + '»' + (found.length > 6 ? ', последние 6:' : ':'));
        for (const e of found.slice(0, 6)) line(box, e.note ? dateRu(e.date) + ', заметка дня «' + e.title + '»' : entryName(e));
        if (typeof SelfCare !== 'undefined' && SelfCare.open) for (const e of found.filter(x => !x.note).slice(0, 3)) api.button(box, 'Открыть «' + e.title.slice(0, 24) + '»', () => { try { SelfCare.open('entry', e.id); } catch (x) { api.bubble(x.message); } });
        return true;
      };
      if (!search(a.query)) askText(api, 'Какое слово искать в дневнике? Напиши или продиктуй.', [], said => search(tidy(said)));
    },
    d1_diary_edit(a, api, answer) {
      const found = pickEntries(a);
      if (!found.length) { api.bubble(entries().length ? 'Не нашёл такую запись в дневнике. Ничего не изменил.' : 'В дневнике пока нет записей.'); return; }
      choose(api, 'Какую запись поправить?', found, e => entryName(e).slice(0, 44), e => editEntry(api, e, a, answer));
    },
    d1_diary_voice(a, api) {
      const box = api.bubble((a.how === 'file' ? 'Аудиофайл пока прикрепляется только руками: в дневнике скрепка «Прикрепить аудиофайл».' :
        'Голос пока записывается только руками: в дневнике кнопка «Записать голос», потом «Остановить запись».') + ' Текст запишу отсюда: «запиши в дневник: …».');
      if (typeof SelfCare !== 'undefined' && SelfCare.open) api.button(box, 'Открыть дневник', () => { try { SelfCare.open('diary'); } catch (x) { api.bubble(x.message); } });
    },
    d1_mind_log(a, api, answer) {
      const date = dayOf(api, answer), v = {name: a.name ? newName(a.name) : 'Практика', time: a.time, minutes: a.minutes};
      if (v.minutes) { addPractice(api, date, v); return; }
      const g = guard();
      askText(api, 'Сколько минут длилась практика «' + v.name + '»?', [5, 10, 15, 20].map(n => ({name: String(n), run: g(() => addPractice(api, date, {...v, minutes: n}))})), (said, t) => {
        const m = readMinutes(t), n = m ? m.value : /^\d+(?:[.,]\d+)?$/.test(t) ? +t.replace(',', '.') : null;
        if (!n) return false;
        addPractice(api, date, {...v, minutes: n}); return true;
      });
    },
    d1_mind_mark(a, api, answer) {
      const date = dayOf(api, answer), all = HappyCare.scheduled(care(), date);
      let list = a.part ? all.filter(p => partOf(p.time) === a.part) : all;
      if (a.name) list = pickBy(list, a.name, p => p.name);
      if (!list.length) { api.bubble(all.length ? 'Не нашёл такую практику в расписании на ' + dayWord(date) + '. Есть: ' + all.map(p => p.time + ' ' + p.name).join(', ') + '.' : 'В расписании на ' + dayWord(date) + ' практик нет.'); return; }
      choose(api, 'Какую практику отметить?', list, p => p.time + ' · ' + p.name, p => {
        if (HappyCare.readDay(DB, date).practices.some(x => x.planId === p.id)) { api.bubble('«' + p.name + '» ' + dayWord(date) + ' уже отмечена.'); return; }
        addPractice(api, date, {name: p.name, time: p.time, minutes: p.minutes, planId: p.id});
      });
    },
    d1_mind_edit(a, api, answer) {
      const date = dayOf(api, answer), all = HappyCare.readDay(DB, date).practices;
      let list = a.name ? pickBy(all, a.name, p => p.name) : all;
      if (a.from != null && list.some(p => p.minutes === a.from)) list = list.filter(p => p.minutes === a.from);
      if (!list.length) { api.bubble(all.length ? 'Не нашёл такую практику в «Выполнено» за ' + dayWord(date) + '. Есть: ' + all.map(p => p.time + ' ' + p.name).join(', ') + '.' : cap(dayWord(date)) + ' записанных практик нет.'); return; }
      choose(api, 'Какую практику исправить?', list, p => p.time + ' · ' + p.name + ' · ' + num(p.minutes) + ' мин', p => {
        const stop = blocked(date), old = {time: p.time, minutes: p.minutes}, next = {time: a.time || p.time, minutes: a.minutes == null ? p.minutes : Math.round(a.minutes * 100) / 100};
        if (stop) { api.bubble(stop); return; }
        if (!(next.minutes > 0 && next.minutes <= 1440)) { api.bubble('Длительность — от 0,1 до 1440 минут.'); return; }
        if (next.time === old.time && next.minutes === old.minutes) { api.bubble(p.name + ': уже ' + p.time + ', ' + num(p.minutes) + ' мин.'); return; }
        Object.assign(p, next);
        try { persist(); } catch (e) { Object.assign(p, old); throw e; }
        paint();
        saved(api, 'Исправлено · ' + dateRu(date), p.name + ': ' + old.time + ', ' + num(old.minutes) + ' мин → ' + p.time + ', ' + num(p.minutes) + ' мин', () => {
          const x = HappyCare.dayData(DB, date).practices.find(y => y.id === p.id);
          if (!x || x.time !== next.time || x.minutes !== next.minutes) throw Error('Практика уже изменилась. Отменить нельзя.');
          Object.assign(x, old); persist(); paint();
        }, 'Отменено · ' + p.name);
      });
    },
    // Расписание: та же запись, что делает лист «Новая практика» (schedule, scheduleEnabled, rememberPlan).
    d1_mind_plan(a, api) {
      const t = todayISO(), c = care(), minutes = a.minutes == null ? 10 : Math.round(a.minutes);
      if (!a.name) { api.bubble('Какую практику поставить? Например: «поставь медитацию по будням в 8 утра на 10 минут».'); return; }
      if (!a.time) { api.bubble('На какое время поставить? Например: «поставь ' + a.name + ' ' + (a.repeat === 'weekly' ? 'по будням' : 'завтра') + ' в 8 утра на 10 минут».'); return; }
      if (minutes < 1 || minutes > 1440) { api.bubble('Длительность — от 1 до 1440 минут, целым числом.'); return; }
      const date = a.repeat === 'once' ? dayDate(a.when || 'today') : t, was = c.goals.scheduleEnabled;
      const plan = {id: HappyCare.uid(), name: newName(a.name), time: a.time, minutes, kind: a.repeat, date, days: a.repeat === 'weekly' ? a.days : [], since: t, enabled: true};
      const drop = () => { c.schedule = c.schedule.filter(x => x.id !== plan.id); c.goals.scheduleEnabled = was; HappyCare.rememberPlan(c, t); };
      c.schedule.push(plan); c.goals.scheduleEnabled = true; HappyCare.rememberPlan(c, t);
      try { persist(); } catch (e) { drop(); throw e; }
      paint();
      const WD = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'], when = a.repeat === 'weekly' ? [1, 2, 3, 4, 5, 6, 0].filter(d => a.days.includes(d)).map(d => WD[d]).join(', ') : dateRu(date);
      api.own(saved(api, 'Практика в расписании', plan.time + ' · ' + plan.name + ' · ' + minutes + ' мин · ' + when + (a.minutes == null ? ' · длительность по умолчанию' : ''), () => {
        if (!care().schedule.some(x => x.id === plan.id)) throw Error('Практика уже убрана из расписания.');
        drop(); persist(); paint();
      }, 'Отменено · «' + plan.name + '» убрана из расписания'));
    },
    d1_mind_minutes(a, api) {
      const date = dayDate(a.day), mins = HappyCare.mindMinutes(DB, date), goal = HappyCare.mindGoal(care(), date);
      api.bubble(DAYW[a.day] + ' · ' + dateRu(date) + ' · практики: ' + num(mins) + (goal.value > 0 ? ' из ' + num(goal.value) : '') + ' мин.' +
        (goal.value > 0 ? ' Цель — ' + (goal.source === 'schedule' ? 'сумма практик в расписании.' : 'твоя личная.') : ' Цели на этот день нет.'));
    },
    // Несколько дней: то же удаление, что «удали всё за сегодня» (DayChatMarks.wipeDay), по дням, с одной «Отменить».
    d1_journal_wipe(a, api) {
      if (typeof DayChatMarks === 'undefined' || !DayChatMarks.wipeWhat || !DayChatMarks.wipeDay) { api.bubble(OFF); return; }
      const t = todayISO();
      let dates, s = t;
      if (a.span === 'weekend') { while (new Date(s + 'T12:00:00').getDay() !== 0) s = shift(s, -1); dates = [shift(s, -1), s]; }
      else dates = Array.from({length: a.n}, (_, i) => shift(t, -(a.skip + a.n - 1 - i)));
      const text = w => [w.scales && w.scales + ' ' + plural(w.scales, 'отметка шкалы', 'отметки шкал', 'отметок шкал'), w.tags && w.tags + ' ' + plural(w.tags, 'тег', 'тега', 'тегов')]
        .concat((w.taps || []).map(x => x.t + ' — ' + x.n), (w.times || []).map(x => x.t + ' — ' + (typeof durRu === 'function' ? durRu(x.m) : x.m + ' мин'))).filter(Boolean).join(', ');
      const rows = dates.map(d => ({d, stop: blocked(d), text: text(DayChatMarks.wipeWhat(d, a.scope))})).filter(r => r.text);
      const open = rows.filter(r => !r.stop), span = dateRu(dates[0]) + ' – ' + dateRu(dates[dates.length - 1]);
      if (!open.length) { api.bubble(span + ': ' + (rows.length ? 'дни закрыты замком. Ничего не удалил.' : 'удалять нечего.')); return; }
      const g = guard();
      api.ask(span + ' · Удалить? Дневник и заметки останутся.', [{name:'Удалить', run: g(() => {
        const receipts = [];
        try { for (const r of open) receipts.push(DayChatMarks.wipeDay(r.d, a.scope)); }
        catch (e) { for (const r of receipts.reverse()) r.undo(); throw e; }
        api.undoButton(api.bubble('Удалено за ' + open.map(r => dateRu(r.d)).join(', ') + '.'), receipts, 'Отменено · всё вернул как было');
      })}, {name:'Оставить', run:() => api.bubble('Хорошо, ничего не удаляю.')}], rows.map(r => dateRu(r.d) + ': ' + r.text + (r.stop ? ' · день закрыт, не трону' : '')));
    },
    d1_body(a, api) {
      const can = typeof go === 'function' && typeof DayMeasurements !== 'undefined' && DayMeasurements.show;
      const open = () => { go('trends'); DayMeasurements.show(true); };
      if (!can) { api.bubble('Замеры тела — в Журнале, вкладка «Замеры». Открыть их отсюда пока не могу.'); return; }
      if (a.open) { open(); return; }
      api.button(api.bubble('Цифры замеров словами пока не читаю: ' + (a.what === 'замеры' ? 'они' : a.what) + ' по датам — на вкладке «Замеры» в Журнале.'), 'Открыть замеры тела', () => { try { open(); } catch (e) { api.bubble(e.message); } });
    },
    d1_sport_plan(a, api) {
      const date = dayDate(a.day), act = HappyCare.activity(care(), date), head = DAYW[a.day] + ' · ' + dateRu(date);
      if (!act.connected && !act.plans.length) { api.bubble('Расписание тренировок приходит из Happy Sport. Сейчас его здесь нет: проверь вход и связь с Sport в настройках.'); return; }
      if (!act.plans.length && !act.workouts.length) { api.bubble(head + ': тренировок в расписании нет.'); return; }
      const box = api.bubble(head + ' · тренировки:');
      for (const p of act.plans) line(box, p.start.slice(11, 16) + ' · ' + p.title + ' · ' + p.minutes + ' мин · ' + (/completed|partial/.test(p.status) ? 'выполнено' : 'план'));
      for (const w of act.workouts) line(box, w.start.slice(11, 16) + ' · ' + w.title + ' · ' + num(w.duration / 60) + ' мин · записано');
    }
  };

  function run(action, api, answer) {
    const f = RUN[action && action.kind];
    if (!f) return false;
    if (typeof DB === 'undefined' || typeof todayISO !== 'function' || typeof isoOf !== 'function') { api.bubble(OFF); return true; }
    if (/^d1_(?:section|mind|sport|tap_time|diary_edit)/.test(action.kind) && typeof HappyCare === 'undefined') { api.bubble(OFF); return true; }
    return f(action, api, String(answer || '')) !== false;
  }

  // Время раздела словами о подъёме («проснулся в 6:20») ставит live.js тем же путём, что «утро было в 6:20».
  globalThis.DayBotSectionTime = (api, section, time) => setTime(api, section, time, todayISO());
  const M = {id:'d1', match, run};
  (globalThis.DayBotMore = globalThis.DayBotMore || []).push(M);
  if (typeof module !== 'undefined') module.exports = M;
})();
