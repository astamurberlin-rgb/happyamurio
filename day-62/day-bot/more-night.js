/* Записи раньше конца сна (мысль Астамура 28.12.2026 и его выбор на карточках в тот же день).
   Человек встал, забыл выключить трекер сна и уже что-то отметил. Бот пишет сразу, как сказано, а потом замечает, что запись
   попала внутрь сна, и один раз за ночь спрашивает, как было. Подъём: слова человека, потом конец последней фазы сна, потом
   выключение трекера (HappyCare.night). Поправка живёт рядом с данными трекера и их не меняет: day.sleep.up — подъём со слов
   человека, day.sleep.ask — что с вопросом: open — задан, off — «Трекер остался включён», more — «Потом был ещё сон»,
   said — время назвал сам человек.
     check(ночь, дела) — само правило, чистая функция: tests/night.test.cjs, придуманные ночи tests/night-cases.json;
     match(фраза) — поправка подъёма словами: tests/day-bot/phrases-more-night.json;
     before, after — чат зовёт до фразы и после неё, waits — вопрос задан и ждёт, hears — фраза о трекере без вопроса, reply — ответ на вопрос;
     said, unsure — «встал в девять», когда ночь есть в трекере (live.js): ставим сразу или спрашиваем, если час далеко.
   Разговоры целиком: tests/day-bot/night.json (replay.mjs --night). — Claude · 28.12.2026 */
(function () {
  'use strict';
  const NEAR = 15;    // до конца сна меньше четверти часа — молчим
  const AGAIN = 90;   // после дела ещё полтора часа сна — человек мог лечь снова
  const FALL = 30;    // первые полчаса сна: трекер мог поторопиться
  const HABIT = 60;   // за сколько дней смотреть прошлые ответы

  const SAY = {
    many:'%w до %t, а записи идут с %u: %l. Как было?', one:'%w до %t, а %l в %u. Как было?',
    manyTold:'%w в %t, а записи идут с %u: %l. Как было?', oneTold:'%w в %t, а %l в %u. Как было?', far:'%w до %t, а подъём с твоих слов в %u. Как было?',
    tracker:'По трекеру сон', trackerWas:'Вчера по трекеру сон', told:'С твоих слов подъём', toldWas:'С твоих слов вчера подъём',
    off:'Трекер остался включён', more:'Потом был ещё сон', up:'Подъём в %u', inside:'По трекеру в это время был сон.',
    earlier:' Если подъём был раньше, напиши время.', first:' Ставлю по первой записи. Если подъём был в другое время, напиши.',
    twice:' Ставлю по первой записи, как в прошлые два раза. Если подъём был в другое время, напиши.', bed:' Отбой оставил по трекеру: %b.',
    was:'По трекеру было %t.', wasTold:'Было %t.', hour:'Во сколько был подъём?',
    early:'Подъём %u раньше, чем начался сон: %b. Напиши другое время.', ahead:'Сейчас %n, подъём %u ещё впереди. Напиши другое время.',
    lies:'%s Напиши, как было.', stop:'%s Был раньше — напиши время.', notSo:'%s Было не так — напиши время.',
    nowSaid:'Подъём %u с твоих слов, по трекеру %t.', nowTold:'Подъём %u с твоих слов.', nowTail:'Подъём и так %u: это конец последней фазы сна, трекер выключен в %o.', nowTracker:'По трекеру подъём %u.',
    span:'По трекеру отбой %b, подъём %u.', whyTracker:'Это время из трекера: в %o он выключен.', whyTail:'Это конец последней фазы сна, трекер выключен в %o.', whySaid:'Это время с твоих слов, по трекеру %t.', whyTold:'Это время с твоих слов.',
    wasEarlier:' Был раньше — напиши время.', same:'Подъём и так по трекеру: %t.'
  };
  const fill = (text, v) => text.replace(/%([a-z])/g, (all, k) => v[k] ?? all);
  const hm = x => HappyCare.hmOf(x), minOf = t => HappyCare.minOf(t);
  const lower = s => String(s).replace(/^[А-ЯЁ](?![А-ЯЁ])/u, c => c.toLocaleLowerCase('ru'));   // «Витамин D» — «витамин D», «СПА» и «Instagram» — как есть

  /* ═════ Правило ═════
     n — HappyCare.night, acts — дела [{at, name}], at — минуты от полуночи дня подъёма. told — человек сам сказал, что забыл трекер.
     null — молчим. at — начало последней цепочки дел: между соседними не больше полутора часов сна. again — после них сна ещё много. */
  function check(n, acts, told = false) {
    const inside = acts.filter(a => a.at >= n.start && a.at < n.end).sort((a, b) => a.at - b.at);
    // Трекер сам видел бодрствование рядом — спорить не о чем.
    const seen = a => n.rows.some(r => r.k === 'A' && r.to < n.end && a.at >= r.from - NEAR && a.at <= r.to + NEAR);
    const odd = inside.filter(a => !seen(a) && (told || n.end - a.at >= NEAR) && a.at - n.first >= FALL), last = odd[odd.length - 1];
    if (!last) return null;
    let i = inside.indexOf(last);
    while (i > 0 && HappyCare.asleep(n.rows, inside[i - 1].at, inside[i].at) <= AGAIN) i--;
    return {at:inside[i].at, list:inside.slice(i), odd, again:HappyCare.asleep(n.rows, last.at, n.end) > AGAIN};
  }

  /* ═════ Дела дня ═════
     Берём из ленты дня: разделы, «Сейчас», счётчики, дневник, практики, Meal и Sport. Записанное телефоном (Health) — не дело,
     и всё, что само о сне («Звуки для сна», «Дневной сон»), тоже. */
  const FOR_SLEEP = /(?:^|[^а-яё])(?:сон|сна|сну|сном|спать|уснуть|заснуть|засыпани[а-яё]*)(?![а-яё])/iu;
  function namesOf(o, date) {
    const scale = t => ({name:lower(t), scale:t}), tag = t => ({name:lower(t), tag:t}), note = {name:'заметка'};
    if (o.careKind === 'mood') {
      const x = HappyCare.readDay(DB, date).checkins.find(c => c.id === o.careId) || {}, scales = Object.keys(x.values || {}).length + Object.keys(x.metricValues || {}).length;
      return (o.details || []).map((t, i, all) => i < scales ? scale(t.slice(0, t.lastIndexOf(': '))) : x.note && i === all.length - 1 ? note : tag(t));
    }
    if (o.careKind === 'entry') return [{name:'запись в дневнике'}];
    if (o.careKind === 'mind') return [tag(o.sub.slice(0, o.sub.lastIndexOf(' · ')))];
    if (o.src?.[1] === 'sport' || /Happy Sport$/.test(o.title)) return [{name:'тренировка'}];
    if (o.dels) {
      const notes = Object.values(DB.days[date]?.cp || {}).map(c => c.note);
      return o.pills.map((t, i) => o.dels[i] ? scale(t.split(' — ')[0]) : notes.includes(t) ? note : tag(t));
    }
    if (o.title === 'Как ты сейчас') return (o.pills?.length ? o.pills : [o.sub]).map(t => t.includes(' — ') ? scale(t.split(' — ')[0]) : tag(t));
    return [{...tag(o.title.replace(/ × \d+$/, '')), tag:''}];
  }
  const heard = new Map();   // «таблетка в 9:05», сказанное в десять: у тега время отметки, а час помним, пока открыт чат
  function actsOf(date) {
    const today = todayISO(), prev = isoAdd(date, -1), before = HappyCare.night(DB.days[prev]?.sleep), out = [];
    const take = (d, at) => {
      let list = [];
      try { list = jEvents(d); } catch (e) { return; }
      for (const o of list) {
        const t = minOf(String(o.t || '').split('\n')[0]);
        if (t === null || o.src?.[1] === 'hk') continue;
        for (const x of namesOf(o, d)) {
          if (!x.scale && FOR_SLEEP.test(x.name)) continue;
          const when = at(heard.get(d + '|' + x.tag) ?? t);
          if (when !== null) out.push({at:when, name:x.scale === 'Подъём' ? 'оценка подъёма' : x.name, scale:x.scale, tag:x.tag, date:d, t, key:when + '|' + o.title + '|' + x.name});
        }
      }
    };
    // До пяти утра запись могла уйти во «вчера»: она этой ночи, если та, прошлая, ночь в этот час ещё шла.
    take(prev, t => t >= 300 ? t - 1440 : before && t >= before.start && t < before.end ? t : null);
    take(date, t => t >= 300 || date === today ? t : null);
    return out;
  }

  /* ═════ Ночь ═════ */
  const days = () => [todayISO(), isoAdd(todayISO(), -1)];
  function nightOf(date) {
    const sl = DB.days[date]?.sleep, n = HappyCare.night(sl);
    return n && {date, sl, n, manual:sl.src === 'manual'};
  }
  // Ночь, о которой ещё можно спросить: подъём не назван, вопроса не было, записана в этом же часовом поясе.
  function open(date) {
    const o = nightOf(date);
    if (!o || o.sl.up || o.sl.ask || DayChatMarks.available(date)) return null;
    return o.sl.tz != null && o.sl.tz !== -new Date(date + 'T' + o.n.w + ':00').getTimezoneOffset() ? null : o;
  }
  // Спросили, а ответа ещё нет.
  const waits = date => { const s = DB.days[date]?.sleep; return s?.ask === 'open' && !s.up; };
  // Два последних ответа подряд — «Трекер остался включён»: дальше бот ставит подъём сам.
  function habit(date) {
    let off = 0;
    for (let i = 0, d = isoAdd(date, -1); i < HABIT && off < 2; i++, d = isoAdd(d, -1)) {
      const s = DB.days[d]?.sleep;
      if (!s || s.src === 'manual' || !s.ask || s.ask === 'open') continue;
      if (s.ask !== 'off') return false;
      off++;
    }
    return off === 2;
  }

  /* ═════ Вопрос ═════ */
  let named = null;   // {date, up} — час назвал сам человек, а трекер видел после него ещё много сна
  function question(o, got) {
    const names = [...new Set(got.list.map(a => a.name))], one = names.length === 1 && got.list.every(a => a.at === got.at), was = o.date === todayISO() ? '' : 'Was';
    const list = one && got.list[0].scale ? 'отметка «' + got.list[0].scale + '»' : names.length > 5 ? names.slice(0, 4).join(', ') + ' и ещё ' + (names.length - 4) : names.join(', ');
    return fill(SAY[(one ? 'one' : 'many') + (o.manual ? 'Told' : '')], {w:SAY[(o.manual ? 'told' : 'tracker') + was], t:o.n.w, u:hm(got.at), l:list});
  }
  function put(date, sleep) {
    const e = day(date), old = e.sleep;
    e.sleep = sleep;
    if (saveNow()) return true;
    e.sleep = old; return false;
  }
  function ask(api, o, got) {
    const far = !got, up = far ? named.up : hm(got.at);
    if (!far && !o.manual && habit(o.date)) return setRise(api, o.date, up, {ask:'off', tail:SAY.twice, own:true});
    if (!put(o.date, {...o.sl, ask:'open'})) return false;
    const options = [
      {name:o.manual ? fill(SAY.up, {u:up}) : SAY.off, run:() => byRecords(api, o.date, SAY.earlier)},
      {name:SAY.more, run:() => leave(api, o.date, 'more')}
    ];
    options.night = o.date;
    api.ask(far ? fill(SAY.far, {w:SAY[o.date === todayISO() ? 'tracker' : 'trackerWas'], t:o.n.w, u:up}) : question(o, got), options).dcNight = o.date;
    return true;
  }
  /* «Встал в 6:30», «проснулся в четыре», а трекер видел сон ещё больше трёх часов (live.js): человек мог лечь снова. Спрашиваем, когда
     записана вся фраза (after). false — спрашивать нечего: об этой ночи уже спросили, или сказано, что сон был и дальше. */
  function unsure(date, up, raw) {
    const o = open(date);
    if (!o || o.manual || SLEPT_ON.test(flat(raw)) || !HappyCare.night({...o.sl, up}).said) return false;
    named = {date, up};
    return true;
  }
  // «Опять проснулся в пять», «проснулся в четыре и снова уснул», «неправда, встал в девять»: эти слова о самой ночи, записи в них нет.
  const besides = rest => String(rest || '').split(', ').filter(x => { const s = flat(x).replace(/^и /, ''); return s && !/^(?:снова|опять|еще раз|(?:это )?(?:неправда|не ?верно|неправильно|не так|ошибка))$/.test(s) && !is.more(s); }).join(', ');
  // «Потом был ещё сон», «нет», «не помню»: подъём прежний, об этой ночи больше не спрашиваем.
  function leave(api, date, ask) {
    const o = nightOf(date);
    if (ask && o) put(date, {...o.sl, ask});
    named = null;
    api.bubble(DayLive.SAY.keepNight);
  }

  /* ═════ Подъём ═════ */
  let wait = null;   // бот предложил написать время: «в девять» следующей фразой — о подъёме этой ночи
  // Это тоже вопрос о ночи: второй раз о ней не спрашиваем.
  function hour(api, date, text = SAY.hour) {
    const o = open(date);
    if (o) put(date, {...o.sl, ask:'open'});
    wait = {date, phrase:api.phrase()};
    api.bubble(text).dcNight = date;
  }
  // Трекер остался включён: подъём — час, который человек уже назвал, а нет его — первая запись.
  function byRecords(api, date, tail, text = SAY.hour) {
    if (named?.date === date) { setRise(api, date, named.up, {ask:'said'}); return; }
    const o = nightOf(date), got = o && check(o.n, actsOf(date), true);
    if (!got || got.again) hour(api, date, text);   // записей внутри сна нет или после них ещё долго спали
    else setRise(api, date, hm(got.at), {ask:'off', tail});
  }
  /* Записать ночь и показать, что вышло: новый подъём, прежний и «Отменить». undone — какой ночь станет после «Отменить». */
  function putNight(api, {date, sl:old, n:was, manual}, next, tail = '', undone = old) {
    const now = HappyCare.night(next), key = DB.sections[0]?.k, morning = ((DB.days[date] || {}).cp || {})[key], time = morning?.tm === 'm' ? morning.time : '';
    // Время «Утра», поставленное рукой или словами, — о том же подъёме: меняется вместе с ним.
    const write = (sleep, from, to) => { const e = day(date), c = (e.cp || {})[key]; e.sleep = sleep; if (time && c?.time === from) c.time = to; };
    write(next, time, now.w);
    if (!saveNow()) { write(old, now.w, time); throw Error('Не удалось сохранить.'); }
    renderDay(); api.forget();   // «отмени последнее» теперь о подъёме, а не о прежней отметке
    const mark = JSON.stringify(next), box = api.bubble('Сохранено · ' + ruDate(date)), head = document.createElement('strong'), note = document.createElement('span');
    head.textContent = 'Подъём ' + now.w + ' · сон ' + durRu(now.asl);
    note.textContent = (manual || !now.said ? fill(SAY.wasTold, {t:was.w}) : fill(SAY.was, {t:was.own})) + tail;
    box.append(head, note);
    api.undoButton(box, [{undo() {
      if (JSON.stringify(DB.days[date]?.sleep) !== mark) throw Error('Сон уже изменился. Отменить нельзя.');
      write(undone, now.w, time);
      if (!saveNow()) throw Error('Не удалось сохранить.');
      renderDay();
    }}], 'Отменено · ' + ruDate(date) + ' · подъём ' + was.w + (manual ? '' : was.said ? ' с твоих слов' : ' по трекеру'));
    api.own(box, 'сон ' + date); box.dcNight = date;
    wait = {date, phrase:api.phrase()}; named = null;
  }
  /* Трекеру — поле up рядом с его данными, ночи со слов — новые часы. ask — что записать о вопросе, own — бот поставил сам:
     «Отменить» тогда значит «потом был ещё сон», и в следующий раз бот снова спросит. false — подъём не поставлен, и сказано почему. */
  function setRise(api, date, up, {ask, tail = '', own = false} = {}) {
    const stop = DayChatMarks.available(date);
    if (stop) { api.bubble(stop + ' Фраза осталась в чате.'); return false; }
    const o = nightOf(date), {sl:old, n:was, manual} = o, now = HappyCare.night({...old, up});
    if (!now.said) { hour(api, date, fill(SAY.early, {u:up, b:(manual ? 'отбой ' : 'по трекеру с ') + hm(was.first)})); return false; }
    if (date === todayISO() && now.wake > minOf(nowHM())) { hour(api, date, fill(SAY.ahead, {u:up, n:nowHM()})); return false; }
    putNight(api, o, manual ? {...old, w:up, min:Math.max(0, old.min + now.wake - was.end), ask:'said'} : {...old, up, ask}, tail, own ? {...old, ask:'more'} : old);
    return true;
  }
  /* «Встал в девять», когда ночь уже есть в трекере (live.js): слова человека главнее. bed — названный отбой: он остаётся по трекеру. */
  function said(api, date, up, bed = '') {
    const {n, sl} = nightOf(date), far = bed && Math.abs(((minOf(bed) - n.start + 2160) % 1440) - 720) >= NEAR;
    return setRise(api, date, up, {ask:'said', tail:far ? fill(SAY.bed, {b:sl.b}) : ''});
  }

  /* ═════ До фразы и после неё ═════
     before запоминает дела, которые уже были: после фразы новое дело внутри сна — повод спросить. Ночь, которую чат ещё не видел
     (пришла позже записей), — повод сама: спрашиваем обо всех делах сразу, но строку «в это время был сон» о старом деле не пишем.
     Спрашиваем, когда открыли чат, что-то записали или заговорили о самой ночи. После справки и помощи — не сейчас, а в следующий раз. */
  const looked = new Set(), nightKey = o => [o.date, o.sl.b, o.sl.w, String(o.sl.seg || o.sl.min)].join('|');
  let late = false;   // был открыт другой вопрос бота: спросим, когда освободится
  function before() {
    const was = {};
    try { for (const d of days()) { const o = open(d) || waits(d) && nightOf(d); if (o) was[d] = {seen:looked.has(nightKey(o)), keys:new Set(actsOf(d).map(a => a.key))}; } } catch (e) { /* фраза важнее */ }
    return was;
  }
  // «Лекарство в 9:05», сказанное в десять: час помним за новым тегом. «Лекарство, в 9:05 кофе» — час взял счётчик, тегу он не принадлежит.
  function hearHour(was, text) {
    const clock = text && DayLive.tapTime(DayLive.lead(text), nowHM());
    if (clock) for (const [date, {keys}] of Object.entries(was)) {
      const at = minOf(clock.time), mine = actsOf(date).filter(a => !keys.has(a.key));
      if (!mine.some(a => a.at === at)) for (const a of mine) if (a.tag) heard.set(a.date + '|' + a.tag, at);
    }
  }
  const SLEPT_ON = /(?:^| )(?:(?:(?:опять|снова|обратно|потом|затем|дальше|еще(?: раз| немного| чуть)?) (?:я )?)+(?:уснул|заснул|лег|легла|поспал|спал|доспал|проспал)[а-я]*|(?:уснул|заснул|лег|легла)[а-я]* (?:опять|снова|обратно|дальше)|доспал[а-я]*)(?= |$)/;
  function after(was, api, {text = '', busy = false} = {}) {
    if (was) hearHour(was, text);
    if (busy || was && wait?.phrase === api.phrase()) { late = true; return false; }   // бот уже спросил о другом или этой же фразе ответил «напиши время»
    const all = late || !was, far = named && open(named.date);
    late = false;
    if (far) { api.quiet(); return ask(api, far, null); }
    const nights = days().map(open).filter(Boolean), wrote = o => actsOf(o.date).some(a => !was[o.date]?.keys.has(a.key));
    if (was && !nights.some(wrote) && DayLive.first(text)?.kind !== 'sleep_ask' && match(text)?.kind !== 'night_ask') { late = all; return false; }
    const slept = SLEPT_ON.test(flat(text));
    for (const o of nights) looked.add(nightKey(o));   // об обеих ночах сразу не спрашиваем: вторая подождёт, пока чат откроют снова
    for (const o of nights) {
      const date = o.date, old = !all && was[date]?.seen ? was[date].keys : null;
      const fresh = a => !old || !old.has(a.key), got = check(o.n, actsOf(date));
      if (!got || !(got.again ? got.odd : got.list).some(fresh)) continue;
      if (slept) { if (!got.again) put(date, {...o.sl, ask:'more'}); return false; }   // «выпил кофе и опять уснул»: уже сказано, как было
      if (got.again && (!old || o.manual || !o.n.phases)) continue;
      api.quiet();
      if (got.again) { api.bubble(SAY.inside); return true; }
      return ask(api, o, got);
    }
    return false;
  }

  /* ═════ Фраза по частям ═════
     Одни и те же слова говорят и сами по себе («забыл выключить трекер, встал в девять»), и в ответ на «Как было?» («да, забыл»). */
  const flat = s => String(s == null ? '' : s).toLocaleLowerCase('ru').replace(/ё/g, 'е').replace(/[«»"„“”()]/g, ' ').replace(/[,;:.!?…]+(?=\s|$)|\s[—–-]+(?=\s)/g, ' ').replace(/\s+/g, ' ').trim();
  const CUT = /\s*[,;:.!…]+(?=\s|$)\s*|\s+(?=(?:а|и|но|просто|потому что|хотя|зато)\s)/giu;
  const HEAD = /^(?:(?:и|а|но|ну|да|ага|угу|нет|ой|я|он|это|просто|потому что|хотя|зато|вот|так|блин|короче|кажется|похоже|наверное|наверно|видимо|скорее всего|сегодня|утром|вчера|опять|снова|как всегда|как обычно|на самом деле|по-настоящему|реально|точнее|вернее|только что|только сейчас|сейчас) )+(?=\S)/;
  const TR = '(?:тр[еэ]кк?ер[а-я]*(?: сна)?|слип ?сайкл[а-я]*|sleep ?cycle|(?:приложени|программ)[а-я]* (?:для )?сна|(?:запис|отслеживани)[а-я]* сна)', TRACKER = new RegExp('(?:^| )' + TR + '(?= |$)');
  const OTHER = /(?:^| )тр[еэ]кк?ер[а-я]* (?:тренировк|воды|шаг|привыч|калори|пульс|задач|времени|финанс|цикла|бега|еды|активност|настроени|веса|экранн)[а-я]*(?= |$)/;
  const NOT_NOW = /(?:^| )(?:(?<!как )(?:обычно|всегда)|часто|постоянно|вечно|иногда|никогда|бывает|каждый раз|каждый день|каждое утро|завтра|не забыть|напомни[а-я]*|надо|нужно|хочу|хотел[а]?|буду|если)(?= |$)/;
  const NUM = 'час[ау]?|од[ни][а-я]+|дв[аеу]х?|тр[ие]х?|четыр[а-я]+|пят[ьи]|шест[ьи]|сем[ьи]|вос[а-я]*м[ьи]|девят[ьи]|десят[ьи]|одиннадцат[ьи]|двенадцат[ьи]';
  const HOUR = '(?:\\d{1,2}(?:[:.]\\d{2})?|(?:' + NUM + ')(?: (?:пять|десять|пятнадцать|двадцать|двадцать пять|тридцать|сорок|сорок пять|пятьдесят))?|пол(?:овин[уые])? ?[а-я]+(?:ого|его))(?: час(?:а|ов)?)?(?: (?:утра|дня|вечера|ночи))?';
  const AT = '(?:(?:в|во|на|к|до|около|где-то|примерно|ровно|часов) )', JUST = new RegExp('^' + AT + '*(' + HOUR + ')(?: ровно| примерно)?$'), HALF = 'пол(?:овин[аеуы] )?(?:перв|втор|трет|четв|пят|шест|седьм|восьм|девят|десят|одиннадц|двенадц)[а-я]*', HAS_HOUR = new RegExp('(?:^| )(?:в|во|к|около|до) ' + HOUR + '(?= |$)|\\d[:.]\\d{2}|(?:^| )' + HALF);
  const NOT_AT = new RegExp('(?:^| )не ' + AT + '+' + HOUR + '$');
  const RISE = '(?:встал[аи]?|проснул(?:ся|ась|ись)|поднял(?:ся|ась)|разбудили|подъема?|(?:про)?спал[аи]?(?= до ))', RISEN = new RegExp('(?:^| )' + RISE + '(?= |$)'), SLEEP = /(?:^| )(?:сон|сна)(?= |$)/;
  const LONG = '((?:полчаса|полтора часа|четверть часа|(?:минут )?(?:\\d{1,3}|пять|десять|пятнадцать|двадцать(?: пять)?|тридцать|сорок(?: пять)?|пятьдесят|два|три) (?:минут[уы]?|мин|час(?:а|ов)?)|минут (?:\\d{1,2}|пять|десять|пятнадцать|двадцать|тридцать|сорок)|час(?: с половиной)?))';
  const LAG = new RegExp('(?:^| )(?:еще|через|лишн[а-я]+)(?: почти| примерно| где-то| целых| целый)* ' + LONG + '(?= |$)'), LESS = new RegExp('(?:^| )на(?: почти| примерно| где-то)* ' + LONG + ' раньше(?= |$)'),
    BEFORE = new RegExp('(?:^| )за(?: почти| примерно| где-то)* ' + LONG + ' до (?:того|выключ|отключ|останов|конца|окончан)'), LATER = new RegExp('(?:^| )на(?: почти| примерно| где-то)* ' + LONG + ' (?:позже|позднее|дольше)(?= |$)'),
    AGO = new RegExp('(?:^| )' + LONG + ' (?:как|назад) (?:я |уже )*(?:встал|проснул|на ногах|не спл)|(?:^| )(?:встал|проснул)[а-я]* (?:уже |где-то |примерно )*' + LONG + ' назад(?= |$)'),
    SINCE = new RegExp('(?:^| )(?:не спл?ю|не спал[аи]?|на ногах)(?: уже)? с (' + HOUR + ')(?= |$)');
  const SWITCH = '(?:выключ|отключ|выруб|останов|закр|законч|заверш|сн)', BY_HAND = '(?: (?:его|это|сам|сама|вовремя|сразу|утром|потом|с утра|как встала?|когда встала?))*';
  const CHANGE = '(?:исправь|поправь|поменяй|измени|замени|поставь|переставь|сделай|перенеси|передвинь|сдвинь)(?:те)?(?: мне| пожалуйста| у меня)*', OF_RISE = '(?:моего |мой )?(?:подъема?|пробуждени[ея])', OF_END = '(?:конец|конца|окончани[ея]) сна';
  const FIX = new RegExp('^' + CHANGE + ' (?:(время |час )?' + OF_RISE + '|(' + OF_END + '))(?: по трекеру| в трекере| сегодня)*(?: с ' + HOUR + ')?(?: (?:на|в|во))? (.+)$');
  const FIX_AFTER = new RegExp('^(?:время )?подъема? ' + CHANGE + ' (?:на|в) (.+)$'), FIX_OPEN = new RegExp('^' + CHANGE + ' (?:(?:время|час) ' + OF_RISE + '|' + OF_END + '|(подъема?|сон|ночь|время сна))$');
  const ENDED = new RegExp('^(?:мой |ночной )?(?:сон (?:у меня )?(?:закончил|кончил|завершил|прервал|оборвал)[а-я]*|сон (?:был )?(?=до )|' + OF_END + '(?: был[ао]?)?) ?(' + AT + '*' + HOUR + ')$');
  const is = {
    // «Забыл включить трекер» — другое: ночи просто нет.
    forgot:s => /(?:^| )забыл[аи]?(?= |$)/.test(s) && !/(?:^| )(?:включ|запуст|постав|надет|наде|заряд|взя|завест)/.test(s) || new RegExp('(?:^| )не ' + SWITCH + '[а-я]*л[аи]?(?= |$)').test(s)
      || /(?:^| )(?:остал|оставал|был|стоял|висел)[а-я]*(?: \S+)?(?: \S+)? включен[а-я]*(?= |$)|(?:^| )(?:работал|писал|записывал|считал|шел|продолжал|тикал|крутил|отслеживал)[а-я]*(?: \S+)? (?:до|дальше|еще|дольше|работать|писать|считать)(?= |$)|(?:^| )(?:все еще|еще|до сих пор) (?:работает|включен|пишет|считает|идет|тикает)(?= |$)|^(?:что )?тр[еэ]кк?ер(?: сна)? (?:включен|работает|идет|пишет)$/.test(s),
    // Без слова «трекер» — только в ответ на вопрос или когда трекер назван рядом.
    slip:s => new RegExp('^(?:(?:забыл[аи]?|не ' + SWITCH + '[а-я]*л[аи]?)(?: про (?:него|это)| его| это)?(?: ' + SWITCH + '[а-я]*ть)?' + BY_HAND + '|(?:' + TR + ' )?(?:остал(?:ся|ось)|был)(?: включен[а-я]*)?)$').test(s),
    awake:s => /(?:^| )не сп(?:ал[аи]?|лю)(?= |$)|^(?:(?:уже|там|тогда|давно) )*(?:встал[аи]?|проснул(?:ся|ась)|бодрствовал[аи]?|был[аи]? на ногах)(?: (?:уже|давно))?$|^перв(?:ое|ый|ая)(?: вариант| кнопка)?$/.test(s),
    stop:s => new RegExp('(?:^| )' + SWITCH + '(?:ил[аи]?|ыл[аи]?|ял[аи]?|ен[а-я]*|ыт[а-я]*)(?= |$)').test(s),
    shows:s => /(?:^| )(?:показывает|показывал|пишет|думает|считает|говорит|ставит)(?= |$)/.test(s) || new RegExp('(?:^| )' + TR + ' (?:\\S+ ){0,2}(?:показал|написал|писал|подумал|думал|посчитал|считал|насчитал|сказал|говорил|решил|записал|поставил|определил)[а-я]*(?= |$)|^(?:по|в) ' + TR + '(?= |$)').test(s),
    lies:s => /(?:^| )(?:врет|врал|наврал|ошиб[а-я]*|неправ[а-я]*|неверн[а-я]*|неточн[а-я]*|не прав[а-я]*|глюч[а-я]*|обманыва[а-я]*|пута[а-я]*|сбил[а-я]*|не (?:то|тот|та|так))(?= |$)/.test(s),
    more:s => SLEPT_ON.test(s) || !/(?:^| )не (?:спал|уснул|заснул)/.test(s) && /^(?:(?:еще|потом|там|дальше|немного|чуть|чуть-чуть|был[ао]?|второй|снова|опять|я) )*(?:(?:по|до)?спал[аи]?|досыпал[аи]?|уснул[аи]?|заснул[аи]?|задремал[аи]?|вздремнул[аи]?|отрубил(?:ся|ась)|сон)(?: (?:еще|потом|дальше|немного|чуть|снова|опять|был))*$/.test(s)
      || /(?:^| )(?:вернул(?:ся|ась)|пошел|пошла|ушел|ушла|лег|легла|завалил(?:ся|ась)) (?:\S+ )?(?:в кровать|в постель|спать|досыпать|обратно|поспать)(?= |$)/.test(s) || /^втор(?:ое|ой|ая)(?: вариант| кнопка)?$|^не забы(?:вал|л)[аи]?(?: выключить| про него)?$/.test(s),
    no:s => /^(?:нет|неа|не|не помню|не знаю|не важно|неважно|без разницы|все равно|не скажу(?: точно)?|не уверена?|пропусти|не надо|не сейчас|никак|хз|забей|оставь(?: как (?:есть|было))?|(?:это )?все (?:верно|правильно|так)|так и (?:было|есть|оставь))$/.test(s),
    yes:s => /^(?:да|ага|угу|точно|верно|конечно|именно|ну)$/.test(s)
  };
  function partsOf(text) {
    const parts = [];
    let from = 0;
    for (const m of text.matchAll(CUT)) { parts.push(text.slice(from, m.index)); from = m.index + m[0].length; }
    return [...parts, text.slice(from)];
  }
  // Последние слова части буквами человека: tail — те же слова после flat.
  const tailOf = (part, tail) => tail ? part.trim().split(/\s+/).filter(flat).slice(-tail.split(' ').length).join(' ') : '';
  const soon = (a, b) => { const [x, y] = [a, b].map(t => minOf(DayLive.first(t)?.rise)); return x !== null && y !== null && y >= x && y - x <= 180; };
  const hourIn = s => 'встал в ' + s.replace(new RegExp('^' + AT + '*'), '');
  /* Разобрать фразу: say — подъём словами, которые понимает live.js, off — трекер остался включён, more — потом ещё сон, lag — сколько
     трекер работал после подъёма (less — на сколько раньше встал, ago — сколько назад), rest — остальное, что нужно записать. answering — это ответ на вопрос бота. */
  function parse(raw, answering = false) {
    const text = String(raw == null ? '' : raw).trim(), tracker = TRACKER.test(flat(text)), about = tracker || answering, out = {rest:''}, rest = [];
    let claim = false, known = false;
    const put = (key, value = true) => { out[key] = value; known = true; };
    for (const part of partsOf(text)) {
      const whole = flat(part), s = whole.replace(HEAD, ''), tr = TRACKER.test(s), told = claim && /^(?:что|будто|как будто|якобы) /.test(whole);
      claim = false;
      if (!s || told || about && /^(?:после того )?(?:как|чем) (?:я |уже |только )*(?:встал|проснул|поднял)|^(?:не )?(?:заметил|увидел)[аи]?$/.test(s)) continue;   // «трекер показывает, что я проснулся в 9:40» — это о трекере
      const shift = /^(?:перенеси|передвинь|сдвинь)(?:те)? (?:мне |мой )?(?:время )?подъема? на час$/.test(s);   // раньше или позже — не сказано
      const m = !LESS.test(s) && !shift && FIX.exec(s), hour = m ? m[3] : (FIX_AFTER.exec(s) || ENDED.exec(s))?.[1], open = shift ? [] : FIX_OPEN.exec(s);
      if (hour && JUST.test(hour)) { put('say', hourIn(hour)); put('fix'); if (/^\d+$/.test(hour) && !(m && (m[1] || m[2])) && !ENDED.test(s) && !/^время /.test(s)) out.mark = +hour; continue; }
      if (open) { put(open[1] ? 'open' : 'time'); continue; }
      if (NOT_AT.test(s) && (RISEN.test(s) || SLEEP.test(s) || out.say || answering)) { put('not'); continue; }
      const less = (about || new RegExp('^' + CHANGE + ' ').test(s)) && RISEN.test(s) && LESS.exec(s);
      const lag = (tr || answering) && (is.forgot(s) || is.stop(s)) && LAG.exec(s.replace(/минут[ыу]? через (\S+)$/, 'через $1 минут')) || about && (/(?:^| )(?:встал|проснул|поднял)/.test(s) ? BEFORE : LATER).exec(s), ago = about && AGO.exec(s), since = about && SINCE.exec(s);
      if (since) { put('say', hourIn(since[1])); continue; }
      if (ago) { put('lag', ago[1] || ago[2]); out.ago = true; continue; }
      if (less || lag) { put('lag', (less || lag)[1]); if (less) out.less = true; continue; }
      if ((tr || tracker && /^это /.test(whole)) && is.lies(s) || /^(?:время )?подъема? (?:\S+ ){0,2}(?:неправильн|неверн|ошибочн|не тот)[а-я]*$|^(?:неправильн|неверн)[а-я]+ (?:время )?подъема?$/.test(s)) { put('lies'); continue; }
      if (tr && is.forgot(s) || about && is.slip(s) || answering && new RegExp('^' + TR + '$').test(s)) { put('off'); continue; }
      if (tr && is.stop(s)) { put('stop'); continue; }
      if (tr && is.shows(s)) { put('shows'); claim = true; continue; }
      if (RISEN.test(s) && HAS_HOUR.test(s)) {
        // Без вступления («на самом деле встал в девять»), но буквами человека: дальше в той же части может быть и запись.
        const say = tailOf(part, s);
        // «Проснулся в девять, встал в 9:20»: сон кончился, когда проснулся.
        if (out.say && /проснул/.test(flat(out.say)) && /(?:^| )(?:встал|поднял)/.test(s) && soon(out.say, say)) out.two = true; else put('say', say);
        continue;
      }
      if (JUST.test(s) && (answering || out.not || out.shows || out.stop || out.open || out.time) || answering && new RegExp('^(?:время )?подъем(?: был)? ' + HOUR + '$').test(s)) { put('say', hourIn(s.replace(/^(?:время )?подъем(?: был)? /, ''))); continue; }
      if (about && (new RegExp('(?:^| )' + RISE + ' (?:\\S+ ){0,2}раньше$').test(s) || answering && /^(?:\S+ )?раньше$/.test(s))) { put('off'); continue; }
      if (answering && is.more(whole)) { put('more'); continue; }
      if (about && is.awake(s)) { put('off'); continue; }
      if (answering && is.no(s)) { put('no'); continue; }
      if (answering && is.yes(s)) continue;
      if (answering && !known) continue;   // сказанное до ответа — объяснение («выпил таблетку и лёг обратно»): оно уже записано
      rest.push((/^и\s/iu.test(part) && rest.length ? ' ' : rest.length ? ', ' : '') + part.trim().replace(rest.length && /^и\s/iu.test(part) ? /^$/ : /^(?:и|а|но)\s+/iu, ''));
    }
    out.rest = rest.join('');
    return known ? out : null;
  }

  /* ═════ Поправка словами, без вопроса ═════ */
  const TRULY = / (?:на самом деле|по-настоящему|реально|по трекеру|с моих слов)(?= |$)/;
  function match(raw) {
    const text = String(raw == null ? '' : raw), q = ' ' + flat(text);
    if (OTHER.test(q) || NOT_NOW.test(q)) return null;
    if (/^ (?:а |ну |и )*(?:почему|откуда|с чего|зачем) /.test(q)) {
      // «Почему я проснулся в 5 утра» — о самом сне, на это отвечает база; с минутами или словом «подъём» — о записанном времени.
      const hour = new RegExp(' (?:(подъем|' + OF_END + '|сон закончился)|(?:я )?(?:встал[аи]?|проснул(?:ся|ась)))(?: был| стоит| записан| указан| показан| сегодня| у меня| в трекере)*( в| на)? (' + HOUR + ')$').exec(q);
      return hour && (/[:.]\d\d$/.test(hour[3]) || hour[1] && (hour[2] || +hour[3] > 7)) ? {kind:'night_why'} : null;
    }
    const truly = TRULY.test(q);
    if (/^ (?:а |ну |и )*(?:во сколько|когда|в каком часу|какой|какое) /.test(q)) return new RegExp(' (?:' + OF_END + '|сон (?:за)?кончил(?:ся|ась)|(?:за)?кончил(?:ся|ась) сон)(?= |$)').test(q) || truly && / (?:встал|вставал|проснул|просыпал|подъем)/.test(q) ? {kind:'night_ask', say:'во сколько я встал'} : null;
    if (/^ (?:а |ну |и )*сколько /.test(q)) return truly && / спал/.test(q) ? {kind:'night_ask', say:'сколько я спал'} : null;
    if (/^ (?:верни|вернуть|верните|оставь|возьми|поставь|сделай|пусть будет) /.test(q) && / (?:по|из|от|как в|как на|время|данные) трекер/.test(q) && !HAS_HOUR.test(q)) return {kind:'night_back'};
    if (/\?\s*$/.test(text) || /^ (?:а |ну )*(?:как(?! всегда| обычно)|где|куда|можно|можешь|умеешь|что|зачем|чем) /.test(q)) return null;
    const a = parse(text);
    if (!a) return null;
    const day = / вчера /.test(q + ' ') ? 'вчера ' : '', more = a.rest ? {rest:a.rest} : {};
    if (a.say) return a.fix || a.two || a.not || a.off || a.stop || a.shows || a.lies || a.open || a.time ? {kind:'night_rise', say:(/вчера/i.test(a.say) ? '' : day) + a.say + (a.rest ? ', ' + a.rest : ''), ...(a.mark ? {mark:a.mark} : {})} : null;
    if (a.lag) return {kind:'night_lag', lag:a.lag, ...(a.less ? {less:true} : {}), ...(a.ago ? {ago:true} : {}), ...more};
    if (a.off) return {kind:'night_off', ...more};
    if (a.lies || a.not) return {kind:'night_lies', ...more};
    if (a.time) return a.rest ? null : {kind:'night_time'};
    return a.stop || a.shows && HAS_HOUR.test(q) ? {kind:'night_stop', ...more} : null;
  }
  // «Поставь подъём 4», «исправь подъём на 3» — оценка по шкале «Подъём», если она есть и такое деление у неё бывает.
  const isMark = v => { const m = v && DB.metrics.find(x => x.k === 'wakeup' || flat(x.t) === 'подъем'); return !!m && (v <= DaySpeech.choices(m).length || m.lo <= v && v <= m.hi); };
  // «Проснулся уже где-то в 9»: живая речь фразу не узнала — берём из неё один час.
  const riseOf = say => { const a = DayLive.first(say); return a?.kind === 'sleep' && a.rise ? a : DayLive.first(hourIn(new RegExp('(?:^| )(' + AT + '+' + HOUR + '|\\d{1,2}[:.]\\d{2}|' + HALF + ')(?= |$)').exec(flat(say))?.[1] || '')); };
  const byWords = (say, api, raw) => { const a = riseOf(say); return !!a && api.live({...a, fix:true}, raw) !== false; };
  /* Час из слов. «Встал в час», а ночь кончилась в два дня — это 13:00: из двух чтений берём то, что в неё попадает. */
  function hourOf(say, o) {
    const a = riseOf(say);
    if (!a?.rise || a.bed) return '';
    const fits = t => { const n = HappyCare.night({...o.sl, up:t}); return n.said && Math.abs(n.wake - o.n.off) <= 360 && (o.date !== todayISO() || n.wake <= minOf(nowHM())); };
    const other = hm(minOf(a.rise) + 720);
    return a.hours?.rise?.sure || fits(a.rise) || !fits(other) ? a.rise : other;
  }
  function setHour(api, date, a, raw) {
    const o = nightOf(date), up = a.lag ? hm((a.ago ? minOf(nowHM()) : a.less ? o.n.wake : o.n.off) - (DayLive.amount(a.lag)?.min || 0)) : hourOf(a.say, o);
    if (!up) return false;
    setRise(api, date, up, {ask:'said'});
    return true;
  }
  /* «Проснулся в пять, выпил кофе и опять уснул»: подъём прежний, а дело было в пять. Слова о самом сне убираем, час пробуждения отдаём
     счётчику без своего часа (у тегов своего времени нет). «Потом поспал час», «лёг поспать в 14» — дневной сон, это не сюда.
     '' — фраза не об этом или своих отметок в ней не видно. */
  const AT_HOUR = '(?:часа |часов )?' + AT + '+(?:' + HOUR + '|' + HALF + ')', SOME = '(?:(?:я|сам|сама|ночью|утром|под утро|рано|сегодня|уже|один раз|от [а-я]+|из-за [а-я]+|в туалет|с кровати) )*';
  const WOKE = new RegExp('^' + SOME + '(' + AT_HOUR + ' )?' + SOME + '(?:(вставал[аи]?|просыпал(?:ся|ась|ись)|поднимал(?:ся|ась))|встал[аи]?|проснул(?:ся|ась|ись)|поднял(?:ся|ась)|разбудил[аи]?) ' + SOME + '(' + AT_HOUR + ' )?' + SOME);
  const BACK = /(?:^| )(?:опять|снова|обратно|дальше|еще|доспал[а-я]*)(?= |$)/, JUST_SLEPT = /^(?: (?:спать|поспать|досыпать|еще|немного|немножко|чуть|чуть-чуть|в кровать|в постель|до утра|до будильника|крепко|сразу|быстро))*$/;
  function woke(raw, api) {
    const text = String(raw == null ? '' : raw), q = ' ' + flat(text) + ' ', deeds = [];
    if (!SLEPT_ON.test(q) || NOT_NOW.test(q) || / (?:позавчера|вчера|прошл[а-я]+) /.test(q) || /\?\s*$/.test(text)) return '';
    let up = '', night = false, slept = false;
    for (const part of partsOf(text)) {
      let s = flat(part).replace(/^(?:(?:и|а|но|ну|да) )+/, '');
      const bare = s.replace(HEAD, ''), rise = !up && !slept && WOKE.exec(bare + ' ');
      if (rise && (rise[1] || rise[3])) {
        up = riseOf(rise[1] || rise[3])?.rise || '';
        if (!up || up > nowHM()) return '';
        night = !!rise[2] || up < '06:00'; s = bare.slice(rise[0].length);
      }
      const again = SLEPT_ON.exec(s), words = s && tailOf(part, s);
      if (again && (up || deeds.length || again.index)) {
        const did = s.slice(0, again.index), rest = s.slice(again.index + again[0].length), then = new RegExp('(?:^| )' + RISE + ' .*').exec(rest), till = new RegExp('^ до ' + HOUR + '$').test(rest);
        if (!night && !BACK.test(again[0]) || !then && !till && !JUST_SLEPT.test(rest)) return '';
        slept = true;
        if (did) deeds.push(words.split(' ').slice(0, did.split(' ').length).join(' '));
        if (then || till) deeds.push(till ? 'проспал' + rest : tailOf(part, then[0].trim()));   // «опять уснул до девяти», «опять уснул встал в девять»
      } else if (s) deeds.push(words);
    }
    const timed = x => HAS_HOUR.test(flat(x));
    if (!slept || !up && !deeds.some(timed) || deeds.some(x => JUST.test(flat(x))) || !deeds.some(x => api.taps(x) || api.ownIn(x))) return '';
    return deeds.map(x => up && !timed(x) && api.taps(x) ? 'в ' + up + ' ' + x : x).join(', ');
  }
  /* «Проснулся в три ночи», «встал в 5 попить воды», «проснулся в 5 и снова уснул» (29.12.2026): пробуждение среди ночи, а не подъём, —
     оценку шкалы «Подъём» не спрашиваем. Дальше фраза идёт с «просыпался» и «вставал»: дела из неё пишутся, а в дневник — слова человека.
     Подъём или его оценка названы отдельно («потом встал в 8», «тяжело») — обычный путь. '' — фраза не об этом. */
  const GOT_UP = /(^|[^а-яё])(проснул|встал|поднял)(ся|ась|а)?(?![а-яё])/giu, TO_DRINK = / (?:в туалет|(?:по|вы)пить (?:воды|водички|водицы)|(?:воды|водички) попить|попить|за водой) /;
  function midnight(raw) {
    const text = String(raw == null ? '' : raw), q = ' ' + flat(text) + ' ', ups = [...text.matchAll(GOT_UP)];
    if (ups.length !== 1 || /\?\s*$/.test(text) || / (?:подъем\S*|вставать|тяжел\S*|легк\S*|трекер\S*|лег|легла|до) /.test(q)) return '';
    const at = WOKE.exec(flat(partsOf(text).find(p => p.search(GOT_UP) >= 0) || '').replace(HEAD, '') + ' '), up = at && (at[1] || at[3]) ? riseOf(at[1] || at[3])?.rise || '' : '';
    const night = / (?:ночью|среди ночи|посреди ночи) /.test(q) || / ночи /.test(q) && !!up && up < '05:00', early = night || !!up && up <= '06:00';
    if (!(night && ups[0][2].toLowerCase() === 'проснул' || early && (TO_DRINK.test(q) || SLEPT_ON.test(q)))) return '';
    return text.replace(GOT_UP, (all, pre, verb, end = '') => pre + {проснул:'просыпал', встал:'вставал', поднял:'поднимал'}[verb.toLowerCase()] + end);
  }
  /* true — ответили, false — фраза идёт обычным путём. */
  function hears(raw, api) {
    if (DayLive.aside(raw)) return false;   // «жена забыла выключить трекер»
    const did = woke(raw, api);
    if (did) { api.say(did, raw); return true; }
    const a = match(raw), woken = !a && !(SLEPT_ON.test(flat(raw)) && nightOf(todayISO())) && midnight(raw);
    if (woken) { api.say(woken, raw); return true; }
    if (!a) return false;
    if (isMark(a.mark)) return false;
    if (a.kind === 'night_ask') return api.live(DayLive.first(a.say), raw) !== false;
    const date = / вчера /.test(' ' + flat(raw) + ' ') ? isoAdd(todayISO(), -1) : api.day(raw), o = nightOf(date), rest = () => { if (a.rest) api.rest(a.rest, raw); };
    if (a.kind === 'night_rise') return byWords(a.say, api, raw);
    if (!o) {
      // Ночь придёт из трекера позже, а подъём можно назвать уже сейчас.
      if (!['night_off', 'night_lag', 'night_time'].includes(a.kind) || a.kind !== 'night_time' && !(/ сна(?= |$)/.test(flat(raw)) || Object.keys(DB.days).some(d => d > isoAdd(date, -30) && DB.days[d].sleep?.src === 'health'))) return false;
      hour(api, date); rest();
      return true;
    }
    const n = o.n, v = {u:n.w, t:n.own, o:o.sl.w, b:o.sl.b}, now = fill(o.manual ? SAY.nowTold : n.said ? SAY.nowSaid : n.late ? SAY.nowTail : SAY.nowTracker, v), say = text => hour(api, date, text);
    if (a.kind === 'night_lag') { setHour(api, date, a, raw); rest(); return true; }
    if (a.kind === 'night_why') say(fill(o.manual ? SAY.whyTold : n.said ? SAY.whySaid : n.late ? SAY.whyTail : SAY.whyTracker, v) + SAY.wasEarlier);
    if (a.kind === 'night_time') say(SAY.hour);
    if (a.kind === 'night_lies') { say(fill(SAY.lies, {s:o.manual || n.said ? now : fill(SAY.span, v)})); rest(); }
    if (a.kind === 'night_stop') { if (a.rest) rest(); else say(fill(o.manual || n.said || n.late ? SAY.notSo : SAY.stop, {s:now})); }
    if (a.kind === 'night_back') { if (o.manual) return false; untold(api, o); }
    if (a.kind === 'night_off') {
      if (o.manual || n.said) say(fill(SAY.notSo, {s:now})); else byRecords(api, date, SAY.first, n.late ? fill(SAY.notSo, {s:now}) : SAY.hour);
      rest();
    }
    return true;
  }
  // «Верни подъём по трекеру»: поправку убираем, данные трекера на месте.
  function untold(api, o) {
    if (!o.n.said) { hour(api, o.date, fill(SAY.same, {t:o.n.w})); return; }
    const {up, ...rest} = o.sl;
    putNight(api, o, {...rest, ask:'more'});
  }

  /* ═════ Ответ на вопрос и «напиши время» ═════
     Вопрос ждёт ответа или процитирован — понимаем любой ответ. После «напиши время» и в ответ на это сообщение — только час. */
  const ASKS = /\?\s*$|^(?:(?:а|ну|и|но) )*(?:почему|откуда|зачем|сколько|во сколько|когда|как(?! обычно| всегда)|как(?:ой|ая|ое)|где|что) /;
  function reply(raw, prior, api, quote) {
    const asked = prior?.night || '', free = !prior || prior.idle || prior.hello;
    const date = asked || (quote ? quote.dcNight : free && wait?.phrase === api.phrase() - 1 && wait.date) || '';
    if (!date || ASKS.test(String(raw).toLocaleLowerCase('ru')) || DayLive.first(raw)?.bed || DayLive.aside(raw)) return false;   // вопрос или «лёг в час, встал в девять» — обычным путём
    const a = parse(raw, true), o = nightOf(date);
    if (!a || !a.say && !a.lag && !asked) return false;
    if (!o) return !!a.say && byWords(a.say, api, raw);
    if (a.say && !hourOf(a.say, o)) return false;
    api.accept(asked ? prior : null, () => {
      if (a.say || a.lag) setHour(api, date, a, raw);
      else if (a.more) leave(api, date, 'more');
      else if (a.off) byRecords(api, date, SAY.earlier);
      else leave(api, date);
    });
    if (a.rest) api.rest(a.rest, raw);
    return true;
  }
  const reset = () => { wait = named = null; late = false; heard.clear(); };

  const M = {check, match, before, after, waits, reply, hears, said, unsure, besides, reset};
  globalThis.DayNight = M;
  if (typeof module !== 'undefined') module.exports = M;
})();
