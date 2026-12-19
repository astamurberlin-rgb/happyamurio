/* Day-бот · пачка D2 (решение Астамура 19.12.2026): новые умения бота без языковой модели.
   Другой день и замок дня, перенос тегов в свои разделы, счётчики (завести счётчик времени, переименовать, потолок, убрать,
   убрать счётчик Meal со страницы Day, порядок), дневник (фильтр по вложениям, печать и PDF; оформление, чек-лист и вложения —
   подсказка, где это руками), «Осознанность» (удалить практику, изменить и убрать практику в расписании, цель круга).
   match — чистая функция (строки и регулярные выражения); run меняет данные тем же путём, что рука, и даёт «Отменить».
   — Claude · 19.12.2026 */
(function () {
  'use strict';

  /* ═════ Разбор фразы: только строки ═════ */
  const norm = s => String(s == null ? '' : s).toLowerCase().replace(/ё/g, 'е');
  const tidy = s => norm(s).replace(/[«»"„“”]/g, ' ').replace(/\s+/g, ' ').trim();
  const pad = n => String(n).padStart(2, '0');
  const cut = (s, m) => (s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim();
  const numOf = x => +String(x).replace(',', '.');
  const MON = ['янв', 'фев', 'мар', 'апр', 'ма', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  // «вчера», «позавчерашний день», «3 дня назад», «28.11», «28 ноября»
  function dayOf(s) {
    s = s.replace(/(?:^|\s)(?:день|за|на|число)(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim();
    let m;
    if (/^сегодня(?:шн\S+)?$/.test(s)) return {off: 0};
    if (/^вчера(?:шн\S+)?$/.test(s)) return {off: -1};
    if (/^позавчера(?:шн\S+)?$/.test(s)) return {off: -2};
    if ((m = s.match(/^(\d{1,2})\s+(?:дн\S+|суток)\s+назад$/))) return {off: -m[1]};
    if ((m = s.match(/^(\d{1,2})[.\/](\d{1,2})$/))) return {d: +m[1], m: +m[2]};
    if ((m = s.match(/^(\d{1,2})(?:-?го)?\s+([а-я]+)$/))) { const i = MON.findIndex(x => m[2].startsWith(x)); if (i >= 0) return {d: +m[1], m: i + 1}; }
    return null;
  }
  function clockIn(s) {
    let m = /(?:^|\s)(?:(?:на|в|к)\s+)?(\d{1,2})[:.](\d{2})(?=\s|$)/.exec(s), h, mi = 0;
    if (m) { h = +m[1]; mi = +m[2]; }
    else if ((m = /(?:^|\s)(?:на|в|к)\s+(\d{1,2})(?!\d|\s*мин|[:.]\d)(?:\s+час\S*)?(?:\s+(утра|дня|вечера|ночи))?(?=\s|$)/.exec(s))) {
      h = +m[1];
      if (m[2] === 'вечера' && h < 12) h += 12; else if (m[2] === 'дня' && h < 7) h += 12; else if (m[2] === 'ночи' && h === 12) h = 0;
    } else return null;
    return h < 24 && mi < 60 ? {time: pad(h) + ':' + pad(mi), cut: cut(s, m)} : null;
  }
  const MINS = [
    [/(?:^|\s)(\d+(?:[.,]\d+)?)\s*(?:минут\S*|мин\.?)(?=\s|$)/, m => numOf(m[1])],
    [/(?:^|\s)полчаса(?=\s|$)/, () => 30],
    [/(?:^|\s)(\d+(?:[.,]\d+)?)\s*(?:час\S*|ч)(?=\s|$)/, m => numOf(m[1]) * 60],
    [/(?:^|\s)час(?=\s|$)/, () => 60]
  ];
  function minutesIn(s) { for (const [re, f] of MINS) { const m = re.exec(s); if (m) return {value: f(m), cut: cut(s, m)}; } return null; }

  function lock(q) {
    const on = /^(?:закрой|запри|заблокируй|защити|поставь\s+замок)(?=\s|$)/.test(q), off = /^(?:открой|разблокируй|отопри|сними\s+замок|убери\s+замок)(?=\s|$)/.test(q);
    if (!on && !off) return null;
    if (!/(?:замок|замк|правок|правк|изменени|блокируй)/.test(q) && !(on && /^закрой\s+(?:\S+\s+)?день$/.test(q))) return null;
    const rest = q.replace(/^(?:поставь|сними|убери)\s+замок|^\S+/, '')
      .replace(/(?:^|\s)(?:замок|замком|с|со|у|от\s+правок|для\s+правок|от\s+изменений|для\s+изменений)(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim();
    const d = rest && rest !== 'день' ? dayOf(rest) : {off: 0};
    return d ? {kind: 'd2_day_lock', on, ...d} : null;
  }
  function dayOpen(q) {
    const m = q.match(/^(?:открой|покажи|выбери|перейди\s+(?:на|к)|переключи(?:сь)?\s+на)\s+(.+)$/), d = m && dayOf(m[1]);
    return d ? {kind: 'd2_day_open', ...d} : null;
  }
  function tagsFix(q) {
    if (/^(?:перенеси|верни|разложи|расставь)\s+теги\s+(?:в|по)\s+(?:свои|своим|нужные|нужным|правильные|правильным)\s+раздел(?:ы|ам)$/.test(q) ||
      /^(?:покажи\s+|проверь\s+)?теги\s+не\s+в\s+сво(?:ем|их)\s+раздел(?:е|ах)$/.test(q)) return {kind: 'd2_tags_fix', op: 'move'};
    return /^оставь\s+теги\s+(?:как\s+есть|на\s+месте|где\s+(?:они\s+)?есть)$/.test(q) ? {kind: 'd2_tags_fix', op: 'keep'} : null;
  }
  const VSET = '(?:(?:поставь|измени|поменяй|сделай|задай)\\s+)?';
  const ORDER = {первым: 'first', 'в начало': 'first', наверх: 'first', 'в самый верх': 'first', последним: 'last', 'в конец': 'last', вниз: 'last', 'в самый низ': 'last', выше: 'up', вверх: 'up', ниже: 'down'};
  function counter(q) {
    let m;
    if ((m = q.match(/^(?:заведи|создай|добавь|сделай|новый)\s+(?:новый\s+)?(?:счетчик\s+времени|тег\s+с\s+временем)\s+(.+)$/))) {
      const c = /[,\s]*(?:с\s+)?потол(?:ок|ком)\s*[—:-]?\s*(?:в\s+)?(\d+(?:[.,]\d+)?)\s*(?:час\S*|ч)?\s*$/.exec(m[1]);
      const name = (c ? m[1].slice(0, c.index) : m[1]).replace(/^[\s,:—-]+|[\s,:—-]+$/g, '');
      return name ? {kind: 'd2_counter_new', name, max: c ? numOf(c[1]) : null} : null;
    }
    if ((m = q.match(/^(?:переименуй|назови)\s+счетчик\s+(?:времени\s+)?(.+?)\s+(?:в|на|как)\s+(.+)$/))) return {kind: 'd2_counter_edit', op: 'rename', name: m[1], to: m[2]};
    if ((m = q.match(new RegExp('^' + VSET + 'шаг\\s+(?:у\\s+)?счетчика\\s+(.+?)\\s*(?:[—:-]\\s*|\\s(?:на|в|по)\\s+|\\s)(\\d+)$')))) return {kind: 'd2_counter_edit', op: 'step', name: m[1], value: +m[2]};
    if ((m = q.match(new RegExp('^' + VSET + 'потолок\\s+(?:у\\s+|для\\s+)?(?:счетчика\\s+)?(?:времени\\s+)?(.+?)\\s*(?:[—:-]\\s*|\\s(?:на|в|до)\\s+|\\s)(\\d+(?:[.,]\\d+)?)(?:\\s*(?:час\\S*|ч))?$'))))
      return {kind: 'd2_counter_edit', op: 'max', name: m[1], value: numOf(m[2])};
    if ((m = q.match(/^(?:убери|удали|скрой|спрячь)\s+счетчик\s+(?:времени\s+)?(.+?)(\s+(?:из|с|со)\s+(?:страницы\s+)?(?:happy\s+)?(?:day|дня|главной|главного\s+экрана))?$/)))
      return {kind: m[2] ? 'd2_meal_hide' : 'd2_counter_remove', name: m[1]};
    if ((m = q.match(/^(поставь|перемести|передвинь|подними|опусти)\s+счетчик\s+(?:времени\s+)?(.+?)(?:\s+(первым|последним|в\s+начало|в\s+конец|в\s+самый\s+верх|в\s+самый\s+низ|выше|ниже|наверх|вниз|вверх))?$/))) {
      const to = m[3] ? ORDER[m[3]] : m[1] === 'подними' ? 'up' : m[1] === 'опусти' ? 'down' : null;
      return to ? {kind: 'd2_counter_order', name: m[2], to} : null;
    }
    return null;
  }
  const STYLE = [[/^чек/, 'check'], [/^нумер/, 'number'], [/^(?:списк|маркир)/, 'bullet'], [/жирн/, 'bold'], [/^курсив/, 'italic'], [/^подзаг/, 'heading'], [/^подчерк/, 'underline']];
  const PIC = '(?:фото\\S*|снимок|картинк\\S*)', SND = '(?:аудио\\S*|голосов\\S+)';
  function diary(q) {
    let m;
    if ((m = q.match(/^(?:запиши|запишем|добавь|внеси)\s+в\s+дневник\s+(чек-?\s?лист\S*|чеклист\S*|нумерованн\S+\s+списк\S+|маркированн\S+\s+списк\S+|списк\S+(?:\s+с\s+точками)?|жирн\S+|полужирн\S+|курсив\S*|подзаголовк\S+|подчеркнут\S+)\s*[:—-]?\s*(.+)$/)))
      return {kind: 'd2_diary_format', style: STYLE.find(x => x[0].test(m[1]))[1], text: m[2]};
    if ((m = q.match(/^(?:отметь|поставь\s+галочку|вычеркни|зачеркни|сними\s+галочку)\s+(?:(?:в|у|на|с)\s+)?(?:списке|чек-?листе|чеклисте|пункт[ае]?)\s+(.+)$/) ||
      q.match(/^(?:отметь|вычеркни|зачеркни)\s+(.+?)\s+в\s+(?:списке|чек-?листе|чеклисте)$/))) return {kind: 'd2_diary_check', item: m[1]};
    if ((m = q.match(/^(?:покажи|оставь|отфильтруй|выбери)\s+(?:мне\s+)?(?:только\s+)?(?:все\s+)?записи\s+(?:дневника\s+|в\s+дневнике\s+)?(?:с|со)\s+(фото\S*|аудио\S*|голос\S*|картинк\S*|снимк\S*)$/)))
      return {kind: 'd2_diary_filter', filter: /^(?:аудио|голос)/.test(m[1]) ? 'audio' : 'photo'};
    if (/^(?:сбрось|убери|сними|выключи)\s+фильтр\S*\s+(?:записей|дневника|в\s+дневнике|по\s+вложениям)$/.test(q) || /^покажи\s+все\s+записи\s+(?:дневника|в\s+дневнике)$/.test(q))
      return {kind: 'd2_diary_filter', filter: 'all'};
    if (new RegExp('^(?:добавь|прикрепи|приложи|вставь|загрузи|сними)\\s+' + PIC + '(?:\\s+.+)?$').test(q)) return {kind: 'd2_diary_photo'};
    const noted = /(?:запис|дневник|вложени)/.test(q);
    if (noted && (m = q.match(new RegExp('^(убери|удали|вырежи|переставь|перемести|передвинь)\\s+(?:' + PIC + '|' + SND + '|вложени\\S+)(?:\\s+.+)?$'))))
      return {kind: 'd2_diary_attach', op: /^(?:убери|удали)$/.test(m[1]) ? 'remove' : 'move'};
    if (noted && (m = q.match(new RegExp('^(?:покажи|открой|рассмотри|увеличь|включи|проиграй|послушай|воспроизведи|прослушай)\\s+(?:мне\\s+)?(?:последн\\S+\\s+)?(' + PIC + '|' + SND + ')(?:\\s+.+)?$'))))
      return {kind: 'd2_diary_media', what: /^(?:аудио|голос)/.test(m[1]) ? 'audio' : 'photo'};
    if ((m = q.match(/^(распечатай|напечатай|печать|сохрани|выгрузи|скачай|экспортируй)\s+(.+)$/)) && /(?:дневник|запис)/.test(m[2])) {
      const pdf = /(?:pdf|пдф)/.test(m[2]), r = m[2];
      if (!pdf && !/^(?:распечатай|напечатай|печать)$/.test(m[1])) return null;
      return {kind: 'd2_diary_print', pdf, span: /(?:последн\S+|эту)\s+запись/.test(r) ? 'last' : /сегодня/.test(r) ? 'today' : /вчера/.test(r) ? 'yesterday' : /недел/.test(r) ? 'week' : /месяц/.test(r) ? 'month' : 'all'};
    }
    return null;
  }
  const MINDW = /(?:практик|медитаци|дыхани|дыхательн|осознанност)/;
  const nameOf = s => s.replace(/[:,—]/g, ' ').replace(/(?:^|\s)(?:(?:утренн|дневн|вечерн|сегодняшн|вчерашн|последн)\S*|практик\S*|запис\S*|в\s+расписании|сегодня|вчера|на|в|по|из|за|мою|мой|мое)(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim();
  const partIn = s => /утренн/.test(s) ? 'morning' : /дневн/.test(s) ? 'day' : /вечерн/.test(s) ? 'evening' : null;
  function mind(q) {
    if (/(?:тренировк|счетчик|шкал|(?:^|\s)тег)/.test(q)) return null;
    let m, c, d;
    if (MINDW.test(q) && /^(?:(?:поставь|задай|установи|убери|сними|хочу)\s+)?(?:мо[юя]\s+)?цел[ьи](?=\s|$)/.test(q)) {
      if (/^(?:убери|сними)/.test(q) || /без\s+цели/.test(q)) return {kind: 'd2_mind_goal', mode: 'none'};
      if (/расписани/.test(q)) return {kind: 'd2_mind_goal', mode: 'schedule'};
      d = minutesIn(q);
      return {kind: 'd2_mind_goal', mode: 'manual', minutes: d ? d.value : null};
    }
    if ((m = q.match(/^(?:убери|удали|сними|вычеркни|исключи)\s+(.+?)\s+из\s+расписани[яю](?:\s+практик)?$/))) return {kind: 'd2_plan_remove', name: nameOf(m[1]), part: partIn(m[1])};
    if ((m = q.match(/^(?:перенеси|передвинь|сдвинь|переставь)\s+(.+)$/)) && (MINDW.test(q) || /расписани/.test(q)) && (c = clockIn(m[1])))
      return {kind: 'd2_plan_edit', name: nameOf(c.cut), part: partIn(q), time: c.time, minutes: null};
    if ((m = q.match(/^(?:сделай\s+|в\s+расписании\s+)(.+)$/)) && /расписани/.test(q)) {
      d = minutesIn(m[1]); c = clockIn(d ? d.cut : m[1]);
      if (c || d) return {kind: 'd2_plan_edit', name: nameOf(c ? c.cut : d.cut), part: partIn(q), time: c ? c.time : null, minutes: d ? d.value : null};
    }
    if ((m = q.match(/^(удали|сотри|убери|отмени)\s+(.+)$/)) && MINDW.test(m[2]) && !/(?:расписани|цел[ьи]|дневник|блокнот)/.test(q))
      return {kind: 'd2_mind_delete', name: nameOf(m[2]), day: /вчера/.test(q) ? 'yesterday' : 'today', soft: /^(?:убери|отмени)/.test(q), last: /последн/.test(q)};
    return null;
  }
  function match(text) {
    const raw = tidy(text);
    if (!raw || raw.length > 300 || /\?\s*$/.test(raw)) return null;
    const q = raw.replace(/[.!\s]+$/, '');
    return lock(q) || dayOpen(q) || tagsFix(q) || counter(q) || diary(q) || mind(q);
  }

  /* ═════ Дела: данные приложения ═════ */
  const OFF = 'Записи Day сейчас недоступны. Это пока только руками.';
  const cap = s => { s = String(s || '').trim(); return s ? s[0].toLocaleUpperCase('ru') + s.slice(1) : s; };
  const num = v => (Math.round(v * 10) / 10).toLocaleString('ru-RU');
  const plural = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? b : c;
  const shift = (date, n) => { const d = new Date(date + 'T12:00:00'); d.setDate(d.getDate() + n); return isoOf(d); };
  const dateRu = date => typeof ruDate === 'function' ? ruDate(date) : date;
  const now = () => typeof nowHM === 'function' ? nowHM() : pad(new Date().getHours()) + ':' + pad(new Date().getMinutes());
  const care = () => typeof SelfCare !== 'undefined' && SelfCare.data ? SelfCare.data() : HappyCare.init(DB, todayISO());
  const canOpen = () => typeof SelfCare !== 'undefined' && SelfCare.open && typeof document !== 'undefined';
  function line(box, text) { if (!box || typeof document === 'undefined') return; const s = document.createElement('strong'); s.textContent = text; box.append(s); }
  function persist() { if (typeof saveNow !== 'function' || !saveNow()) throw Error('Не удалось сохранить.'); }
  function paint() { for (const f of ['renderDay', 'renderLinks', 'renderTapSheet']) try { if (typeof globalThis[f] === 'function') globalThis[f](); } catch (e) { /* экран не открыт */ } }
  function blocked(date) {
    if (typeof DayChatMarks !== 'undefined' && DayChatMarks.available) return DayChatMarks.available(date) || '';
    return DB.days && DB.days[date] && DB.days[date].locked ? 'День закрыт — открой замок, чтобы менять.' : '';
  }
  // Изменить, сохранить, показать строку и «Отменить»; запись не прошла — вернуть как было.
  function change(api, head, text, apply, revert, undone) {
    apply();
    try { persist(); } catch (e) { revert(); throw e; }
    paint();
    const box = api.bubble(head);
    line(box, text);
    api.undoButton(box, [{undo() { revert(); persist(); paint(); }}], undone);
    return box;
  }
  function orig(answer, piece) { const i = norm(answer).lastIndexOf(piece); return !piece || i < 0 ? piece || '' : String(answer).slice(i, i + piece.length); }
  const afterColon = answer => { const i = String(answer).search(/[:—]/); return i < 0 ? '' : String(answer).slice(i + 1).trim(); };
  function sameWord(a, b) {
    if (a === b) return true;
    const n = Math.min(a.length, b.length);
    let i = 0; while (i < n && a[i] === b[i]) i++;
    return n >= 3 && i >= Math.max(3, Math.max(a.length, b.length) - 2);
  }
  function pickBy(list, said, nameOfItem) {
    const want = tidy(said).split(' ').filter(Boolean);
    if (!want.length) return [];
    const words = x => tidy(nameOfItem(x)).split(' ').filter(Boolean);
    const hits = list.filter(x => { const have = words(x); return want.every(w => have.some(h => sameWord(w, h))); });
    const exact = hits.filter(x => words(x).length === want.length);
    return exact.length ? exact : hits;
  }
  function choose(api, prompt, items, label, act) {
    if (items.length === 1) return act(items[0]);
    api.ask(prompt, items.slice(0, 6).map(x => ({name: label(x), run: () => act(x)})).concat([{name: 'Отмена', run: () => api.bubble('Хорошо, ничего не меняю.')}]));
  }
  function openBtn(api, box, label, kind, id) {
    if (canOpen()) api.button(box, label, () => { try { SelfCare.open(kind, id); } catch (e) { api.bubble(e.message); } });
  }
  const byHand = (api, text, label, kind, id) => openBtn(api, api.bubble(text), label || 'Открыть дневник', kind || 'diary', id);
  function isoRef(a) {
    const t = todayISO();
    if (a.off != null) return shift(t, a.off);
    const y = +t.slice(0, 4), iso = yy => yy + '-' + pad(a.m) + '-' + pad(a.d);
    let s = iso(y);
    if (s > t) s = iso(y - 1);
    const d = new Date(s + 'T12:00:00');
    return !isNaN(d) && isoOf(d) === s ? s : null;
  }
  // Счётчики нажатий и счётчики времени одним списком.
  const counters = () => (DB.taps || []).map(c => ({c, list: DB.taps, tap: true})).concat((DB.counters || []).map(c => ({c, list: DB.counters, tap: false})));
  function withCounter(api, name, prompt, act) {
    const all = counters(), found = pickBy(all, name, x => x.c.t);
    if (!found.length) { api.bubble('Не нашёл счётчик «' + name + '».' + (all.length ? ' Есть: ' + all.map(x => x.c.t).join(', ') + '.' : '')); return; }
    choose(api, prompt, found, x => x.c.t + (x.tap ? '' : ' · время'), act);
  }
  function removeCounter(api, x) {
    const c = x.c;
    if (c.mealCounterId) {   // счётчик Meal: та же отметка, что свайп на главной (HappyDayCounters.hide)
      if (typeof HappyDayCounters === 'undefined' || !HappyDayCounters.hide) { api.bubble(OFF); return; }
      if (typeof writeGuard === 'function' && writeGuard()) return;
      const undo = HappyDayCounters.hide(c.mealCounterId);
      if (typeof undo !== 'function') { api.bubble('«' + c.t + '» убрать не получилось. Проверь связь с Happy Meal в настройках.'); return; }
      const box = api.bubble('Убрано со страницы Day');
      line(box, '«' + c.t + '». В Happy Meal счётчик и записанные порции остаются.');
      api.undoButton(box, [{undo}], 'Отменено · «' + c.t + '» снова на главной');
      return;
    }
    const i = x.list.indexOf(c);
    change(api, 'Счётчик убран', '«' + c.t + '». Прошлые записи остаются.', () => { x.list.splice(i, 1); },
      () => { if (x.list.includes(c)) throw Error('Счётчик уже на месте.'); x.list.splice(Math.min(i, x.list.length), 0, c); }, 'Отменено · «' + c.t + '» на месте');
  }
  // Дневник.
  const entries = () => (DB.selfCare && DB.selfCare.entries) || [];
  const byNewest = () => entries().slice().sort((x, y) => (y.date + ' ' + y.time).localeCompare(x.date + ' ' + x.time));
  const mediaOf = e => (e.media || []).concat(...(e.additions || []).map(a => a.media || []));
  const tap = sel => { const b = document.querySelector(sel); if (!b || b.disabled) return false; b.click(); return true; };
  function writePlain(api, text) {
    const date = todayISO(), stop = blocked(date);
    if (stop) { api.bubble(stop); return; }
    const c = care(), book = (c.books.find(b => b.id === c.lastDiaryBook) || c.books[0]).id;
    let e;
    change(api, 'Записано в дневник · ' + dateRu(date), text, () => { e = HappyCare.addEntry(DB, date, now(), text.split('\n')[0].slice(0, 70), text, book); e.autoTitle = true; }, () => {
      const list = care().entries, i = list.findIndex(x => x.id === e.id), ev = HappyCare.dayData(DB, date).events, j = ev.findIndex(x => x.entryId === e.id && x.type === 'diary-created');
      if (i < 0) throw Error('Запись уже удалена.');
      list.splice(i, 1); if (j >= 0) ev.splice(j, 1);
    }, 'Отменено · запись убрана');
  }
  // «Осознанность»: практики расписания по названию и времени дня.
  const partOf = t => { const h = +String(t).slice(0, 2); return h < 12 ? 'morning' : h < 18 ? 'day' : 'evening'; };
  function withPlan(api, a, prompt, act) {
    const c = care(), all = c.schedule.filter(x => x.enabled !== false);
    let list = a.part ? all.filter(p => partOf(p.time) === a.part) : all;
    if (a.name) list = pickBy(list, a.name, p => p.name);
    if (!list.length) { api.bubble(all.length ? 'Не нашёл такую практику в расписании. Есть: ' + all.map(p => p.time + ' ' + p.name).join(', ') + '.' : 'Расписание практик пустое.'); return; }
    choose(api, prompt, list, p => p.time + ' · ' + p.name, p => act(c, p));
  }
  const SPAN = {today: 'сегодня', yesterday: 'вчера', week: '7 дней', month: '30 дней', all: 'всё время'};
  const FILTER = {all: 'Все', photo: 'С фото', audio: 'С аудио'};

  const RUN = {
    // Другой день: то же, что выбор даты в плашке (curDate и renderAll).
    d2_day_open(a, api) {
      const date = isoRef(a), t = todayISO();
      if (!date) { api.bubble('Не понял дату. Например: «покажи позавчера» или «открой 28 ноября».'); return; }
      if (typeof curDate === 'undefined' || typeof renderAll !== 'function') { api.bubble(OFF); return; }
      curDate = date; renderAll();
      const box = api.bubble('Открыт день: ' + dateRu(date) + '. «День», «Дневник» и «Осознанность» покажут его.');
      if (typeof go === 'function') api.button(box, 'Открыть «День»', () => go('day'));
      if (date !== t) api.button(box, 'Вернуть сегодня', () => { curDate = todayISO(); renderAll(); api.bubble('Открыт сегодняшний день.'); });
    },
    // Замок дня: то же поле locked, что у кнопки с замком.
    d2_day_lock(a, api) {
      const date = isoRef(a);
      if (!date) { api.bubble('Не понял дату. Например: «закрой вчерашний день от правок».'); return; }
      if (typeof day !== 'function') { api.bubble(OFF); return; }
      const e = day(date), was = !!e.locked;
      if (was === a.on) { api.bubble(dateRu(date) + ': день уже ' + (a.on ? 'закрыт.' : 'открыт.')); return; }
      change(api, a.on ? 'День закрыт' : 'День открыт', dateRu(date) + (a.on ? ' · правки выключены' : ' · можно менять'), () => { e.locked = a.on; },
        () => { day(date).locked = was; }, 'Отменено · ' + dateRu(date) + (was ? ' снова закрыт' : ' снова открыт'));
    },
    // Теги не в своём разделе: тот же перенос, что кнопка «Перенести» в окне.
    d2_tags_fix(a, api) {
      if (typeof misplacedTags !== 'function' || typeof sec !== 'function') { api.bubble(OFF); return; }
      const list = misplacedTags(), keep = () => { DB.tagFix = true; persist(); api.bubble('Хорошо, теги остаются как есть.'); };
      if (!list.length) { api.bubble('Тегов не в своём разделе не нашёл.'); return; }
      if (a.op === 'keep') { keep(); return; }
      const rows = list.slice(0, 6).map(x => dateRu(x.d) + ', ' + sec(x.from).t + ': ' + x.t + ' → ' + sec(x.to).t).join('; ') + (list.length > 6 ? '; и ещё ' + (list.length - 6) : '');
      api.ask('Теги не в своём разделе: ' + rows + '. Перенести?', [{name: 'Перенести', run() {
        const days = [...new Set(list.map(x => x.d))], before = {}, after = {}, was = DB.tagFix;
        change(api, 'Теги перенесены', 'Отметок: ' + list.length, () => {
          for (const d of days) before[d] = JSON.stringify(DB.days[d].cp);
          for (const x of list) {
            const cp = DB.days[x.d].cp, to = cp[x.to] || (cp[x.to] = {}), from = cp[x.from], at = from.tagAt && from.tagAt[x.t];
            (to.tags || (to.tags = {}))[x.t] = true;
            if (at) { (to.tagAt || (to.tagAt = {}))[x.t] = at; delete from.tagAt[x.t]; }
            delete from.tags[x.t];
          }
          DB.tagFix = true;
          for (const d of days) after[d] = JSON.stringify(DB.days[d].cp);
        }, () => {
          if (days.some(d => JSON.stringify(DB.days[d].cp) !== after[d])) throw Error('Отметки уже изменились. Отменить нельзя.');
          for (const d of days) DB.days[d].cp = JSON.parse(before[d]);
          DB.tagFix = was;
        }, 'Отменено · теги как были');
      }}, {name: 'Оставить', run: keep}]);
    },
    // Новый счётчик времени: та же запись, что лист «Новый счётчик времени».
    d2_counter_new(a, api, answer) {
      const name = cap(orig(answer, a.name)).slice(0, 40), max = Math.min(24, a.max > 0 ? a.max : 4);
      if (typeof nameTaken === 'function' && nameTaken(DB.counters, name)) { api.bubble('Счётчик времени «' + name + '» уже есть.'); return; }
      const c = {k: 'n' + Date.now(), t: name, max};
      change(api, 'Счётчик времени добавлен', name + ' · потолок ' + num(max) + ' ч' + (a.max > 0 ? '' : ' · потолок по умолчанию'), () => { DB.counters.push(c); },
        () => { const i = DB.counters.indexOf(c); if (i < 0) throw Error('Счётчик уже убран.'); DB.counters.splice(i, 1); }, 'Отменено · «' + name + '» убран');
    },
    d2_counter_edit(a, api, answer) {
      withCounter(api, a.name, 'Какой счётчик изменить?', x => {
        const c = x.c;
        if (c.mealCounterId) { api.bubble('Название, продукт и порция счётчика «' + c.t + '» настраиваются в Happy Meal.'); return; }
        if (a.op === 'step') { api.bubble('Шаг у счётчиков сейчас один: нажатие прибавляет 1. Несколько сразу — словами: «ещё три ' + c.t.toLowerCase() + '».'); return; }
        if (a.op === 'max') {
          if (x.tap) { api.bubble('У счётчика нажатий «' + c.t + '» потолка нет. Потолок есть у счётчика времени.'); return; }
          const v = Math.min(24, a.value), old = c.max;
          if (!(v > 0)) { api.bubble('Потолок — от 0 до 24 часов.'); return; }
          if (old === v) { api.bubble(c.t + ': потолок уже ' + num(v) + ' ч.'); return; }
          change(api, 'Потолок изменён', c.t + ': ' + num(old || 4) + ' ч → ' + num(v) + ' ч', () => { c.max = v; },
            () => { if (c.max !== v) throw Error('Счётчик уже изменился. Отменить нельзя.'); c.max = old; }, 'Отменено · ' + c.t);
          return;
        }
        const t = cap(orig(answer, a.to)).slice(0, 40), old = c.t;
        if (!t || t === old) { api.bubble('Счётчик уже называется «' + old + '».'); return; }
        if (typeof nameTaken === 'function' && nameTaken(x.list, t, x.list.indexOf(c))) { api.bubble('Такое название уже есть: ' + t + '.'); return; }
        change(api, 'Счётчик переименован', '«' + old + '» → «' + t + '». Прошлые записи остаются при нём.', () => { c.t = t; },
          () => { if (c.t !== t) throw Error('Счётчик уже изменился. Отменить нельзя.'); c.t = old; }, 'Отменено · снова «' + old + '»');
      });
    },
    d2_counter_remove(a, api) { withCounter(api, a.name, 'Какой счётчик убрать?', x => removeCounter(api, x)); },
    d2_meal_hide(a, api) { withCounter(api, a.name, 'Какой счётчик убрать со страницы Day?', x => removeCounter(api, x)); },
    // Порядок: та же commitDrag, что перетаскивание за ручку.
    d2_counter_order(a, api) {
      withCounter(api, a.name, 'Какой счётчик переставить?', x => {
        const c = x.c, list = x.list, from = list.indexOf(c), kind = x.tap ? 'tap' : 'cnt';
        if (c.mealCounterId) { api.bubble('Место счётчика «' + c.t + '» задаёт Happy Meal. Его не переставляю.'); return; }
        if (typeof commitDrag !== 'function') { api.bubble(OFF); return; }
        const to = Math.max(0, Math.min(list.length - 1, {first: 0, last: list.length - 1, up: from - 1, down: from + 1}[a.to]));
        if (to === from) { api.bubble('«' + c.t + '» уже на этом месте.'); return; }
        if (typeof writeGuard === 'function' && writeGuard()) return;
        commitDrag(kind, from, to);
        const box = api.bubble('Порядок изменён');
        line(box, list.map(y => y.t).join(', '));
        api.undoButton(box, [{undo() { const i = list.indexOf(c); if (i < 0) throw Error('Счётчик уже убран.'); commitDrag(kind, i, from); }}], 'Отменено · порядок как был');
      });
    },
    // Фильтр записей: открываю дневник и нажимаю ту же кнопку фильтра.
    d2_diary_filter(a, api) {
      if (!canOpen()) { api.bubble('Фильтр — в дневнике: кнопка «Фильтры записей», затем «Все», «С фото», «С аудио».'); return; }
      SelfCare.open('diary');
      const fb = document.querySelector('[data-jd="filters"]');
      if (fb && fb.getAttribute('aria-expanded') === 'false') fb.click();
      api.bubble(tap('[data-jd="filter"][data-filter="' + a.filter + '"]') ? 'Дневник открыт, фильтр записей: «' + FILTER[a.filter] + '».' : 'Дневник открыт. Фильтр — кнопка «Фильтры записей».');
    },
    d2_diary_format(a, api, answer) {
      const raw = afterColon(answer) || orig(answer, a.text), list = /^(?:check|bullet|number)$/.test(a.style);
      const text = list ? raw.split(/\s*[,;]\s*/).filter(Boolean).join('\n') : raw;
      api.ask((list ? 'Списки и чек-лист' : 'Стиль текста') + ' пока ставятся только руками: кнопки «Аа» и «Список» в редакторе записи. Записать простым текстом' + (list ? ', по строке на пункт?' : '?'), [
        {name: 'Записать текстом', run: () => writePlain(api, text)},
        {name: 'Открыть дневник', run: () => { if (canOpen()) SelfCare.open('diary'); else api.bubble('Дневник отсюда открыть не могу.'); }},
        {name: 'Отмена', run: () => api.bubble('Хорошо, ничего не записываю.')}]);
    },
    d2_diary_check(a, api) {
      const w = norm(a.item), e = byNewest().find(x => norm([x.title, x.text].join(' ')).includes(w));
      const box = api.bubble('Галочку у пункта пока ставлю только руками: нажми на пункт в тексте записи.' + (e ? '' : ' Запись с «' + a.item + '» не нашёл.'));
      if (e) openBtn(api, box, 'Открыть «' + String(e.title).slice(0, 24) + '»', 'entry', e.id);
    },
    d2_diary_photo(a, api) { byHand(api, 'Фото пока добавляется только руками: в дневнике кнопка «Добавить фото» — «Снять камерой», «Из фотографий» или «Из файлов».'); },
    d2_diary_attach(a, api) {
      byHand(api, a.op === 'move' ? 'Вложение пока переставляется только руками: в редакторе записи «Вырезать» у вложения, потом «Вставить» на новом месте.' :
        'Вложение пока убирается только руками: в редакторе записи «×» на фотографии или «Убрать» у аудио.');
    },
    d2_diary_media(a, api) {
      const e = byNewest().find(x => mediaOf(x).some(m => m.kind === a.what)), photo = a.what === 'photo';
      if (!e) { api.bubble('В дневнике нет записей с ' + (photo ? 'фото.' : 'аудио.')); return; }
      byHand(api, 'Последняя запись с ' + (photo ? 'фото' : 'аудио') + ': ' + dateRu(e.date) + ', ' + e.time + ' «' + e.title + '». ' +
        (photo ? 'Нажми на фотографию, чтобы рассмотреть.' : 'В записи — «Воспроизвести» и ползунок «Позиция записи».'), 'Открыть запись', 'entry', e.id);
    },
    // Печать и PDF: открываю предпросмотр теми же кнопками, что рука; «Напечатать» или «Сохранить PDF» — за тобой.
    d2_diary_print(a, api) {
      const t = todayISO(), from = {today: t, yesterday: shift(t, -1), week: shift(t, -6), month: shift(t, -29)}[a.span], next = a.pdf ? '«Сохранить PDF»' : '«Напечатать» или «Сохранить PDF»';
      const list = byNewest().filter(e => a.span === 'yesterday' ? e.date === from : !from || e.date >= from);
      if (!list.length) { api.bubble('В дневнике нет записей' + (a.span === 'last' || a.span === 'all' ? '.' : ' за ' + SPAN[a.span] + '.')); return; }
      if (!canOpen()) { api.bubble('Печать — в дневнике: «⋯» → «Печать» или «Выбрать и распечатать».'); return; }
      if (a.span === 'last') {
        SelfCare.open('entry', list[0].id);
        api.bubble(tap('[data-jd="print-one"]') ? 'Открыт предпросмотр записи «' + list[0].title + '». Дальше — ' + next + '.' : 'Запись открыта. Печать — «⋯» → «Печать».');
        return;
      }
      SelfCare.open('diary');
      if (!tap('[data-jd="select"]')) { api.bubble('Дневник открыт. Печать — «⋯» → «Выбрать и распечатать».'); return; }
      let n = 0;
      for (const e of list) {
        const row = Array.from(document.querySelectorAll('[data-jd="row"]')).find(r => r.dataset.id === e.id);
        if (row && row.getAttribute('aria-pressed') !== 'true') { row.click(); n++; }
      }
      if (!n || !tap('[data-jd="print-selection"]')) { tap('[data-jd="cancel-selection"]'); api.bubble('В открытом разделе дневника записей за ' + SPAN[a.span] + ' нет. Выбери другой раздел и «⋯» → «Выбрать и распечатать».'); return; }
      api.bubble('Выбрано: ' + n + ' ' + plural(n, 'запись', 'записи', 'записей') + ' за ' + SPAN[a.span] + ', открыт предпросмотр. Дальше — ' + next + '.');
    },
    // Записанная практика: то же удаление, что «Удалить» в листе «Практика».
    d2_mind_delete(a, api) {
      const date = a.day === 'yesterday' ? shift(todayISO(), -1) : todayISO(), all = HappyCare.readDay(DB, date).practices;
      let list = a.name ? pickBy(all, a.name, p => p.name) : all;
      if (a.last && list.length) list = list.slice(-1);
      if (!list.length) {
        if (a.soft) return false;   // «убери медитацию» может быть тегом — пусть ответит бот
        api.bubble(all.length ? 'Не нашёл такую практику в «Выполнено» за ' + dateRu(date) + '. Есть: ' + all.map(p => p.time + ' ' + p.name).join(', ') + '.' : dateRu(date) + ': записанных практик нет.');
        return;
      }
      choose(api, 'Какую практику удалить?', list, p => p.time + ' · ' + p.name + ' · ' + num(p.minutes) + ' мин', p => {
        const stop = blocked(date), arr = () => HappyCare.dayData(DB, date).practices, i = arr().findIndex(x => x.id === p.id);
        if (stop) { api.bubble(stop); return; }
        if (i < 0) { api.bubble('Эта практика уже удалена.'); return; }
        change(api, 'Практика удалена · ' + dateRu(date), p.time + ' · ' + p.name + ' · ' + num(p.minutes) + ' мин', () => { arr().splice(i, 1); },
          () => { const l = arr(); if (l.some(x => x.id === p.id)) throw Error('Практика уже на месте.'); l.splice(Math.min(i, l.length), 0, p); }, 'Отменено · ' + p.name + ' на месте');
      });
    },
    // Расписание: те же поля и rememberPlan, что лист «Практика в расписании».
    d2_plan_edit(a, api) {
      withPlan(api, a, 'Какую практику в расписании изменить?', (c, p) => {
        const old = {time: p.time, minutes: p.minutes}, next = {time: a.time || p.time, minutes: a.minutes == null ? p.minutes : Math.round(a.minutes)};
        if (!(next.minutes >= 1 && next.minutes <= 1440)) { api.bubble('Длительность — от 1 до 1440 минут, целым числом.'); return; }
        if (next.time === old.time && next.minutes === old.minutes) { api.bubble(p.name + ': уже ' + p.time + ', ' + num(p.minutes) + ' мин.'); return; }
        const set = v => { Object.assign(p, v); HappyCare.rememberPlan(c, todayISO()); };
        change(api, 'Расписание изменено', p.name + ': ' + old.time + ', ' + num(old.minutes) + ' мин → ' + next.time + ', ' + num(next.minutes) + ' мин', () => set(next),
          () => { if (p.time !== next.time || p.minutes !== next.minutes) throw Error('Практика уже изменилась. Отменить нельзя.'); set(old); }, 'Отменено · ' + p.name);
      });
    },
    d2_plan_remove(a, api) {
      withPlan(api, a, 'Какую практику убрать из расписания?', (c, p) => {
        const i = c.schedule.indexOf(p);
        change(api, 'Убрано из расписания', p.time + ' · ' + p.name + ' · с сегодняшнего дня', () => { c.schedule.splice(i, 1); HappyCare.rememberPlan(c, todayISO()); }, () => {
          if (c.schedule.includes(p)) throw Error('Практика уже в расписании.');
          c.schedule.splice(Math.min(i, c.schedule.length), 0, p); HappyCare.rememberPlan(c, todayISO());
        }, 'Отменено · «' + p.name + '» снова в расписании');
      });
    },
    // Цель круга: те же поля, что форма Настройки → Осознанность.
    d2_mind_goal(a, api) {
      const c = care(), g = c.goals, old = {scheduleEnabled: g.scheduleEnabled, mindManual: g.mindManual};
      if (a.mode === 'manual' && !(a.minutes > 0 && a.minutes <= 1440)) { api.bubble('Сколько минут в день? Например: «цель по практикам — 20 минут в день».'); return; }
      const next = a.mode === 'schedule' ? {scheduleEnabled: true, mindManual: old.mindManual} : {scheduleEnabled: false, mindManual: a.mode === 'none' ? null : a.minutes};
      if (next.scheduleEnabled === !!old.scheduleEnabled && next.mindManual === old.mindManual) { api.bubble('Цель по практикам уже такая.'); return; }
      const set = v => { Object.assign(g, v); HappyCare.rememberPlan(c, todayISO()); };
      change(api, 'Цель «Осознанности»', a.mode === 'schedule' ? 'Полный круг — сумма практик в расписании' : a.mode === 'none' ? 'Цели нет' : 'Полный круг — ' + num(a.minutes) + ' мин в день', () => set(next),
        () => { if (g.scheduleEnabled !== next.scheduleEnabled || g.mindManual !== next.mindManual) throw Error('Цель уже изменилась. Отменить нельзя.'); set(old); }, 'Отменено · цель как была');
    }
  };

  function run(action, api, answer) {
    const f = RUN[action && action.kind];
    if (!f) return false;
    if (typeof DB === 'undefined' || typeof todayISO !== 'function' || typeof isoOf !== 'function') { api.bubble(OFF); return true; }
    if (/^d2_(?:mind|plan|diary_format)/.test(action.kind) && typeof HappyCare === 'undefined') { api.bubble(OFF); return true; }
    return f(action, api, String(answer || '')) !== false;
  }

  const M = {id: 'd2', match, run};
  (globalThis.DayBotMore = globalThis.DayBotMore || []).push(M);
  if (typeof module !== 'undefined') module.exports = M;
})();
