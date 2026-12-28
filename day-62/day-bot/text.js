/* Дневник и заметки. Начало фразы задаёт адрес записи, остальное — текст человека, слово в слово.
   Слова команд — в words.js (DayScaleWords.text). */
const DayChatText = (() => {
  const W = () => DayScaleWords.text;
  const clean = s => String(s || '').trim().toLocaleLowerCase('ru').replace(/ё/g,'е');
  const join = (old, text) => old ? old + '\n' + text : text;
  const esc = x => x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const sticky = re => new RegExp(re.source, re.flags.replace('y','') + 'y');
  const letter = /[\p{L}\d]/u;
  const simpleDay = /^\s*(сегодня|вчера|позавчера)\s*,?\s+/iu;
  const isoDay = /^\s*(?:за\s+)?(\d{4}-\d{2}-\d{2})\s*$/iu;
  // «сегодня», «вчера» DaySpeech.days отдаёт прежнему пути, здесь их разбираем сами.
  const wordDay = /^\s*,?\s*(?:за\s+)?(сегодня|вчера|позавчера)\s*,?\s*$/iu;
  const back = {сегодня:0, вчера:1, позавчера:2};
  function shifted(word, clock) {
    const date = new Date(clock); date.setHours(12,0,0,0);
    date.setDate(date.getDate() - back[word.toLocaleLowerCase('ru')]);
    return isoOf(date);
  }

  /* «к утру», «для обеда», «раздела Утро» — формы названия раздела или раздела дневника. */
  function forms(name) {
    const t = clean(name), stem = t.slice(0,-1);
    return [t, t + 'у', t + 'е', t + 'а', stem + 'у', stem + 'е', stem + 'и'];
  }
  const byName = (list, name, title) => list.filter(x => forms(title(x)).includes(clean(name)));

  /* Разбор начала фразы. null — это не команда дневника или заметки. */
  function read(raw) {
    let at = 0, preDay = '';
    const pre = raw.match(simpleDay);
    if (pre) { preDay = pre[1]; at = pre[0].length; }
    const verb = W().verbs.map(v => new RegExp('^\\s*' + esc(v) + '(?![\\p{L}\\d])\\s*','iu').exec(raw.slice(at))).find(Boolean);
    if (verb) at += verb[0].length;
    else at += raw.slice(at).match(/^\s*/)[0].length;
    let dest = null;
    for (const [kind, re] of [['append',W().append],['book',W().book],['section',W().sectionNote],['note',W().dayNote],['diary',W().diary]]) {
      const r = sticky(re); r.lastIndex = at;
      const m = r.exec(raw);
      if (!m || letter.test(raw[at + m[0].length] || '')) continue;
      const name = (m[1] || m[2] || '').trim();
      if (kind === 'section' && !byName(DB.sections, name, s => s.t).length) continue;
      dest = {kind, name, end:at + m[0].length};
      break;
    }
    if (!dest) return null;
    const after = raw.slice(dest.end), colon = after.match(/^([^:\n]*):/);
    let dayText = '', text;
    if (colon && dayOnly(colon[1])) {
      dayText = colon[1];
      text = after.slice(colon[0].length).replace(/^ /,'');
    } else {
      // Без двоеточия нужен глагол: «Дневник гулял» — не команда.
      // «Заметка купить батарейки» — команда: слово «заметка» первым и дальше сам текст (карта ситуаций 26, 23.12.2026).
      if (!verb && !(dest.kind === 'note' && !raw.includes('?') && W().noteBare.test(raw.slice(at)))) return null;
      let body = after;
      const za = body.match(/^\s*за\s+(?:\d{4}-\d{2}-\d{2}|сегодня|вчера|позавчера)(?![\p{L}\d])/iu);
      if (za) { dayText = za[0]; body = body.slice(za[0].length); }
      text = body.replace(W().that,'').replace(/^[\s,.…;!—–-]+/u,'');   // «Запиши в дневник. Был тяжёлый день.»: точка после просьбы — не текст записи
    }
    return {kind:dest.kind, name:dest.name, preDay, dayText, text};
  }

  /* Между адресом и двоеточием может стоять только день: «за 28 ноября», «вчера». */
  function dayOnly(s) {
    if (!s.trim() || isoDay.test(s) || wordDay.test(s)) return true;
    const found = DaySpeech.days(s, DayScaleWords);
    if (found.length !== 1) return false;
    const rest = s.slice(0, found[0].start) + ' ' + s.slice(found[0].end);
    return !rest.replace(/(?:^|\s)за(?=\s|$)/giu,' ').replace(/[\s,]/g,'');
  }

  function dayOf(p, clock) {
    const said = [p.preDay, p.dayText].filter(s => s.trim());
    if (said.length > 1) return {message:'Во фразе два дня. Пришли отдельную фразу для каждого дня. Ничего не записано.'};
    if (!said.length) return {iso:isoOf(clock)};
    const word = said[0].match(wordDay)?.[1];
    if (word) return {iso:shifted(word, clock)};
    const iso = said[0].match(isoDay)?.[1];
    if (iso) {
      const parsed = new Date(iso + 'T12:00:00');
      return Number.isFinite(+parsed) && isoOf(parsed) === iso ? {iso} : {message:'Такой даты нет. Фраза осталась в чате.'};
    }
    const found = DaySpeech.days(said[0], DayScaleWords, clock);
    if (found.length !== 1 || !found[0].iso) return {message:'Такой даты нет. Фраза осталась в чате.'};
    if (found[0].iso > isoOf(clock)) return {message:'Будущий день отметить нельзя. Фраза осталась в чате.'};
    return {iso:found[0].iso};
  }

  const isCommand = raw => !!read(raw);
  const books = () => DB.selfCare.books || [];
  const mainBook = () => books().find(b => b.id === DB.selfCare.lastDiaryBook) || books()[0];
  const dayWord = iso => iso === todayISO() ? 'Сегодня' : iso === isoOf(new Date(Date.now() - 864e5)) ? 'Вчера' : ruDate(iso);
  const plural = (n, one, few, many) => n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? few : many;

  /* Вопросы о дневнике и заметке дня ничего не записывают. */
  function answer(raw, bubble) {
    const diary = W().readDiary.test(raw), note = !diary && W().readNote.test(raw);
    if (!diary && !note) return false;
    const found = DaySpeech.days(raw, DayScaleWords), word = raw.match(/(?<![\p{L}])(вчера|позавчера)(?![\p{L}])/iu)?.[1];
    const date = found.length === 1 && found[0].iso ? found[0].iso : word ? shifted(word, new Date()) : todayISO();
    if (note) {
      const text = DB.days[date]?.note;
      if (!text) { bubble(dayWord(date) + ' заметки дня нет.'); return true; }
      const box = bubble('Заметка дня · ' + ruDate(date) + ':');
      const line = document.createElement('strong'); line.textContent = text; box.append(line);
      return true;
    }
    const list = (DB.selfCare.entries || []).filter(e => e.date === date).sort((a,b) => a.time < b.time ? -1 : a.time > b.time ? 1 : 0);
    if (!list.length) { bubble(dayWord(date) + ' в дневнике нет записей.'); return true; }
    const box = bubble(dayWord(date) + ' в дневнике ' + list.length + ' ' + plural(list.length,'запись','записи','записей') + ':');
    for (const e of list) {
      const line = document.createElement('strong'); line.textContent = e.time + ' «' + e.title + '»'; box.append(line);
    }
    return true;
  }

  function handle(raw, ask, bubble, prior, chosen, button, home = null) {
    // «Заметка» одним словом: ответ на кнопку «В заметку дня», если она в вопросе есть, иначе бот спрашивает текст.
    const noteWord = !chosen && !prior?.textReply && W().noteWord.test(raw);
    const offered = noteWord && Array.isArray(prior) && prior.find(o => W().noteWord.test(o.name));
    if (offered) { offered.run(); return true; }
    const p = read(noteWord ? W().noteStart : raw);
    if (!p) {
      if (answer(raw, bubble)) return true;
      if (!prior?.textReply) return false;
      const options = prior.filter(o => clean(o.name) === clean(raw));
      if (chosen) chosen.run();
      else if (options.length === 1) options[0].run();
      else prior.textReply(raw);
      return true;
    }
    const ui = {ask, bubble, button};
    // Чат открыт из раздела (03.12.2026): без названного дня — день раздела; «заметка: …» — заметка этого раздела.
    const unsaid = ![p.preDay, p.dayText].some(t => t && t.trim());
    const day = home && unsaid ? {iso:home.date} : dayOf(p, new Date());
    if (day.message) { bubble(day.message); return true; }
    const date = day.iso;
    const blocked = DayChatMarks.available(date);
    if (blocked) { bubble(blocked); return true; }
    const owner = DayData.account.current()?.uid;
    const same = run => (...args) => {
      if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
      return run(...args);
    };
    const skip = {name:'Не записывать', run:() => bubble('Ничего не записано.')};
    function question(prompt, choices, reply) { choices.textReply = reply; ask(prompt, choices); }
    function withText(target) {
      if (p.text.trim()) { write(target, p.text, ui); return; }
      // «Хочу записать в дневник»: следующее сообщение — текст записи.
      question('Напиши или продиктуй текст — сохраню ' + where(target, true) + '.', [skip], same(text => write(target, text, ui)));
    }
    if (p.kind === 'diary' || p.kind === 'book') {
      const main = mainBook();
      if (p.kind === 'diary') { withText({kind:'diary', date, book:main}); return true; }
      const found = byName(books(), p.name, b => b.name);
      if (found.length === 1) { withText({kind:'diary', date, book:found[0]}); return true; }
      question('Раздела дневника «' + p.name + '» нет. В «' + main.name + '»?', [
        {name:'В «' + main.name + '»', run:same(() => withText({kind:'diary', date, book:main}))}, skip
      ], () => bubble('Ничего не записано.'));
      return true;
    }
    if (p.kind === 'append') {
      const last = [...(DB.selfCare.entries || [])].sort((a,b) => (a.createdAt || 0) - (b.createdAt || 0)).at(-1);
      if (!last) {
        question('В дневнике пока нет записей. Записать новую?', [
          {name:'Записать в дневник', run:same(() => withText({kind:'diary', date, book:mainBook()}))}, skip
        ], () => bubble('Ничего не записано.'));
        return true;
      }
      withText({kind:'append', date, entry:last});
      return true;
    }
    if (p.kind === 'section') {
      const sections = DayChatMarks.sections(date);
      const found = byName(sections, p.name, s => s.t);
      if (found.length === 1) { withText({kind:'section', date, section:found[0]}); return true; }
      const options = sections.map(s => ({name:s.t, run:same(() => withText({kind:'section', date, section:s}))}));
      if (!options.length) { bubble('В этот день нет доступных разделов.'); return true; }
      question('В какой раздел добавить заметку?', options, name => {
        const pick = byName(sections, name, s => s.t);
        if (pick.length === 1) options[sections.indexOf(pick[0])].run();
        else bubble('Такого раздела нет. Ничего не записано.');
      });
      return true;
    }
    if (home?.key && date === home.date && !/заметк[уаи]\s+дня/iu.test(raw)) {
      const section = DayChatMarks.sections(date).find(s => s.k === home.key);
      if (section) { withText({kind:'section', date, section}); return true; }
    }
    withText({kind:'note', date});
    return true;
  }

  function where(t, into = false) {
    if (t.kind === 'append') return 'к записи «' + t.entry.title + '»' + (t.book ? ' в «' + t.book.name + '»' : '');
    if (t.kind === 'section') return into ? 'в заметку раздела «' + t.section.t + '»' : t.section.t;
    if (t.kind === 'note') return into ? 'в заметку дня' : 'Заметка дня';
    const own = books().length > 1 ? ' «' + t.book.name + '»' : '';
    return into ? 'в дневник' + own : 'Дневник' + own;
  }

  /* Сохраняет текст и возвращает отмену только этой записи. */
  function store(t, text) {
    const {date} = t;
    const beforeDay = HappyCare.copy(DB.days[date] || null), beforeCare = HappyCare.copy(DB.selfCare);
    let undo;
    try {
      if (t.kind === 'diary') {
        const lastBook = DB.selfCare.lastDiaryBook;
        const title = text.trim().split('\n')[0].slice(0,70);
        const entry = HappyCare.addEntry(DB, date, nowHM(), title, text, t.book.id);
        entry.text = text;
        entry.autoTitle = true;
        DB.selfCare.lastDiaryBook = t.book.id;
        undo = () => {
          const at = DB.selfCare.entries.findIndex(e => e.id === entry.id);
          if (at < 0) throw Error('Эта запись уже удалена.');
          DB.selfCare.entries.splice(at, 1);
          dropEvent(date, x => x.type === 'diary-created' && x.entryId === entry.id);
          if (DB.selfCare.lastDiaryBook === t.book.id) DB.selfCare.lastDiaryBook = lastBook;
        };
      } else if (t.kind === 'append') {
        const added = HappyCare.appendEntry(DB, t.entry.id, date, nowHM(), text);
        added.text = text;
        undo = () => {
          const entry = DB.selfCare.entries.find(e => e.id === t.entry.id);
          const at = entry ? entry.additions.findIndex(a => a.id === added.id) : -1;
          if (at < 0) throw Error('Эта добавка уже удалена.');
          entry.additions.splice(at, 1);
          dropEvent(date, x => x.type === 'diary-appended' && x.additionId === added.id);
        };
      } else if (t.kind === 'section') {
        const d = day(date), k = t.section.k, had = k in d.cp, old = HappyCare.copy(d.cp[k] || null), cp = d.cp[k] || {};
        d.cp[k] = HappyCare.editSection(cp, cp, {...cp, note:join(cp.note, text)}, {id:HappyCare.uid()}, {t:nowHM(), ms:Date.now()});
        const note = d.cp[k].note;
        undo = () => {
          const now = DB.days[date];
          if (now?.cp?.[k]?.note !== note) throw Error('Заметка уже изменилась. Отменить нельзя.');
          if (had) now.cp[k] = old; else delete now.cp[k];
        };
      } else {
        const d = day(date), old = d.note, note = join(d.note, text);
        d.note = note;
        undo = () => {
          const now = DB.days[date];
          if (now?.note !== note) throw Error('Заметка уже изменилась. Отменить нельзя.');
          now.note = old;
        };
      }
      if (!saveNow()) throw Error('Не удалось сохранить текст.');
    } catch (error) {
      if (beforeDay) DB.days[date] = beforeDay; else delete DB.days[date];
      DB.selfCare = beforeCare;
      throw error;
    }
    return () => {
      undo();
      if (!saveNow()) throw Error('Не удалось отменить.');
      renderDay();
    };
  }

  function dropEvent(date, test) {
    const events = DB.days[date]?.care?.events;
    if (!events) return;
    const at = events.findIndex(test);
    if (at >= 0) events.splice(at, 1);
  }

  function write(t, text, {bubble, button}) {
    const blocked = DayChatMarks.available(t.date);
    if (blocked) { bubble(blocked); return; }
    if (t.kind === 'section' && DB.selfCare.wheelDrafts?.[t.date]?.[t.section.k]?.dirty) {
      bubble('В разделе «' + t.section.t + '» открыт черновик. Сохрани или отмени его и повтори команду.');
      return;
    }
    const undo = store(t, text);
    renderDay();
    const label = where(t);
    const box = bubble(t.kind === 'append' && t.book ? fill(B().texts.appended, {t:t.entry.title, s:t.book.name}) : (t.kind === 'append' ? 'Дописано · ' : 'Сохранено · ') + ruDate(t.date) + ' · ' + label);
    if (button) button(box, 'Отменить', () => {
      try { undo(); if (t.onUndo) t.onUndo(); box.textContent = 'Отменено · ' + ruDate(t.date) + ' · ' + label; }
      catch (e) { bubble(e.message); }
    });
    // Запись сохранена словами человека; если ему, по его словам, очень плохо — показать, куда обратиться.
    // Помощь — на языке фразы человека (16.12): русская фраза — пузырь не переводится.
    if (DayScaleWords.inDistress(text)) { const help = bubble(DayScaleWords.helpFor(text), false, true); if (help && /[А-Яа-яЁё]/u.test(text)) help.setAttribute('translate', 'no'); }
  }

  /* Свободный рассказ без зацепки: chat.js спрашивает «Записать это в дневник?» и зовёт сюда. */
  function diary(date, text, ui) { write({kind:'diary', date, book:mainBook()}, text, ui); }
  /* «Лекарство сегодня точно пропустил» без своего тега пропуска: chat.js пишет слова человека в заметку дня (19.12.2026). */
  function note(date, text, ui) { write({kind:'note', date}, text, ui); }

  /* ── Свой блокнот по названию (Астамур, 05.12.2026). Слова — DayScaleWords.book. ── */
  const B = () => DayScaleWords.book;
  const fill = (t, v) => t.replace(/%s/g, v.s ?? '').replace(/%m/g, v.m ?? '').replace(/%t/g, v.t ?? '').replace(/%n/g, v.n ?? '');
  const words = s => clean(s).split(/\s+/).filter(Boolean);
  function nameForms(last) {
    const stem = last.replace(/[аяоеыиуюь]$/u, '');
    return new Set([last, ...B().endings.map(e => stem + e)]);
  }
  /* Блокнот в начале текста: все слова названия, последнее — в любой форме. */
  function bookAt(text) {
    const said = text.match(/^[^\s:,.!?]+(?:\s+[^\s:,.!?]+)*/u)?.[0] || '';
    const have = said.split(/\s+/);
    let best = null;
    for (const b of books()) {
      const w = words(b.name);
      if (!w.length || have.length < w.length) continue;
      const head = have.slice(0, w.length).map(clean);
      if (!head.slice(0, -1).every((x, i) => x === w[i]) || !nameForms(w.at(-1)).has(head.at(-1))) continue;
      if (!best || w.length > best.n) best = {book:b, n:w.length};
    }
    if (!best) return null;
    const m = text.match(new RegExp('^(?:\\S+\\s+){' + (best.n - 1) + '}[^\\s:,.!?]+', 'u'));
    return {book:best.book, end:m[0].length};
  }
  /* Название совпадает со своей шкалой, тегом, счётчиком или разделом дня. */
  function taken(name) {
    const x = clean(name);
    const own = [...DB.metrics.flatMap(m => [m.t, ...(DayScaleWords.metrics?.[m.k] || [])]), ...(DB.tags || []),
      ...DayChatMarks.counters().map(c => c.t), ...(DB.counters || []).map(c => c.t), ...DB.sections.map(s => s.t)];
    return own.some(n => clean(n) === x || nameForms(clean(n)).has(x));
  }
  const entriesOf = book => (DB.selfCare.entries || []).filter(e => (e.bookId || books()[0]?.id) === book.id);
  const byTime = (a, b) => (a.createdAt || 0) - (b.createdAt || 0);

  function book(raw, ui, fallback) {
    const {ask, bubble, button} = ui;
    const T = B().texts, text0 = raw.trim();
    const owner = DayData.account.current()?.uid;
    const same = run => (...args) => {
      if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
      return run(...args);
    };
    const skip = {name:'Не записывать', run:() => bubble('Ничего не записано.')};
    // «Заведи блокнот X».
    const made = text0.match(B().create);
    if (made) {
      const name = (made[1] || made[2] || '').trim().replace(/^./u, c => c.toLocaleUpperCase('ru'));
      const has = books().find(b => clean(b.name) === clean(name));
      if (has) { bubble(fill(T.exists, {s:has.name})); return true; }
      const blocked = DayChatMarks.available(todayISO());
      if (blocked) { bubble(blocked); return true; }
      const undo = addBook(name);
      const box = bubble(fill(T.made, {s:name}));
      button(box, 'Отменить', () => { try { undo(); box.textContent = 'Отменено · блокнот «' + name + '»'; } catch (e) { bubble(e.message); } });
      return true;
    }
    // «Какие у меня блокноты».
    if (B().list.test(text0)) { bubble(fill(T.list, {s:books().map(b => b.name).join(', ')})); return true; }
    // «Прочитай блокнот идеи» — последние записи блокнота с датами, ничего не пишет (09.12.2026).
    const opened = text0.match(B().open);
    if (opened) {
      const rest = text0.slice(opened[0].length).replace(B().word, '');
      const hit = bookAt(rest);
      if (!hit || rest.slice(hit.end).replace(/[\s?.!]/g, '')) {
        const name = rest.replace(/[«»"„“”?.!]/gu, '').trim();
        if (!name) return false;
        bubble(fill(T.noBook, {s:name[0].toLocaleUpperCase('ru') + name.slice(1), m:books().map(b => b.name).join(', ')}));
        return true;
      }
      const all = entriesOf(hit.book).sort(byTime);
      if (!all.length) { bubble(fill(T.allNone, {s:hit.book.name})); return true; }
      const list = all.slice(-B().openMax);
      const box = bubble(fill(all.length === 1 ? T.recentOne : T.recent, {s:hit.book.name, n:all.length + ' ' + plural(all.length, 'запись', 'записи', 'записей')}));
      for (const e of list) { const line = document.createElement('strong'); line.textContent = ruDate(e.date) + ', ' + e.time + ' «' + e.title + '»'; box.append(line); }
      return true;
    }
    // «Что я писал в блокноте сны» — ничего не пишет.
    const asked = text0.match(B().read);
    if (asked) {
      let rest = text0.slice(asked[0].length);
      const w = rest.match(B().word); if (w) rest = rest.slice(w[0].length);
      const hit = bookAt(rest);
      if (!hit || (!w && rest.slice(hit.end).replace(/[\s?.!]/g, ''))) return false;
      const list = entriesOf(hit.book).filter(e => e.date === todayISO()).sort((a, b) => a.time < b.time ? -1 : a.time > b.time ? 1 : 0);
      if (!list.length) { bubble(fill(T.none, {s:hit.book.name})); return true; }
      const box = bubble(fill(T.read, {s:hit.book.name, n:list.length + ' ' + plural(list.length, 'запись', 'записи', 'записей')}));
      for (const e of list) { const line = document.createElement('strong'); line.textContent = e.time + ' «' + e.title + '»'; box.append(line); }
      return true;
    }
    // «Перенеси последнюю запись в блокнот сны».
    const moving = text0.match(B().move);
    if (moving) {
      let rest = text0.slice(moving[0].length);
      const w = rest.match(B().word); if (w) rest = rest.slice(w[0].length);
      const hit = bookAt(rest);
      if (!hit || rest.slice(hit.end).replace(/[\s?.!]/g, '')) return false;
      const last = [...(DB.selfCare.entries || [])].sort(byTime).at(-1);
      if (!last) { bubble(T.noEntries); return true; }
      if ((last.bookId || books()[0]?.id) === hit.book.id) { bubble(fill(T.already, {t:last.title, s:hit.book.name})); return true; }
      const blocked = DayChatMarks.available(last.date);
      if (blocked) { bubble(blocked); return true; }
      const was = last.bookId;
      last.bookId = hit.book.id;
      if (!saveNow()) { last.bookId = was; throw Error('Не удалось сохранить.'); }
      renderDay();
      const box = bubble(fill(T.moved, {t:last.title, s:hit.book.name}));
      button(box, 'Отменить', () => {
        try {
          const e = DB.selfCare.entries.find(x => x.id === last.id);
          if (!e || e.bookId !== hit.book.id) throw Error('Запись уже изменилась. Отменить нельзя.');
          e.bookId = was;
          if (!saveNow()) throw Error('Не удалось отменить.');
          renderDay(); box.textContent = 'Отменено · запись «' + last.title + '» осталась на месте';
        } catch (e) { bubble(e.message); }
      });
      return true;
    }
    // Запись в свой блокнот по названию.
    let at = 0, preDay = '';
    const pre = text0.match(simpleDay);
    if (pre) { preDay = pre[1]; at = pre[0].length; }
    const verb = W().verbs.map(v => new RegExp('^\\s*' + esc(v) + '(?![\\p{L}\\d])\\s*', 'iu').exec(text0.slice(at))).find(Boolean);
    const appending = !!verb && B().appendVerb.test(verb[0].trim());
    if (verb) at += verb[0].length;
    let rest = text0.slice(at);
    const prep = rest.match(B().prep); if (prep) rest = rest.slice(prep[0].length);
    const word = rest.match(B().word); if (word) rest = rest.slice(word[0].length);
    const hit = bookAt(rest);
    if (!hit) {
      // «в блокнот Путешествия: …» — такого нет: в основной или завести.
      if (!word || appending) return false;
      const q = rest.match(/^[«"„“](.+?)[»"“”]/u), name = q ? q[1] : rest.match(/^[^\s:,]+/u)?.[0];
      if (!name) return false;
      const after = rest.slice(q ? q[0].length : name.length);
      const colon = after.match(/^\s*:/);
      if (!colon && !verb) return false;
      const p = {preDay, dayText:'', text:after.slice(colon ? colon[0].length : 0).replace(W().that, '').replace(/^[\s,—–-]+/u, '')};
      const day = dayOf(p, new Date()); if (day.message) { bubble(day.message); return true; }
      const main = mainBook(), Name = name.replace(/^./u, c => c.toLocaleUpperCase('ru'));
      const go = target => {
        if (p.text.trim()) { write(target, p.text, ui); return; }
        const choices = [skip]; choices.textReply = same(text => write(target, text, ui));
        ask('Напиши или продиктуй текст — сохраню ' + where(target, true) + '.', choices);
      };
      const choices = [
        {name:fill(T.toMain, {m:main.name}), run:same(() => go({kind:'diary', date:day.iso, book:main}))},
        {name:fill(T.make, {s:Name}), run:same(() => {
          const blocked = DayChatMarks.available(day.iso); if (blocked) { bubble(blocked); return; }
          const drop = addBook(Name);
          go({kind:'diary', date:day.iso, book:books().find(b => b.name === Name), onUndo:drop});
        })},
        skip];
      choices.textReply = () => bubble('Ничего не записано.');
      ask(fill(T.missing, {s:name, m:main.name}), choices);
      return true;
    }
    const after = rest.slice(hit.end);
    const colon = after.match(/^\s*:/);
    // Без двоеточия: нужен глагол и «в»/«блокнот» («запиши во сны что летал»), либо слово «блокнот».
    if (!colon && !word && !(verb && prep)) return false;
    if (!colon && !after.trim() && !verb) return false;
    const text = after.slice(colon ? colon[0].length : 0).replace(W().that, '').replace(/^[\s,—–-]+/u, '');
    const p = {preDay, dayText:'', text};
    const day = dayOf(p, new Date());
    if (day.message) { bubble(day.message); return true; }
    const target = appending ? null : {kind:'diary', date:day.iso, book:hit.book};
    const run = () => {
      if (appending) {
        const last = entriesOf(hit.book).sort(byTime).at(-1);
        if (!last) {
          const choices = [{name:'Записать в «' + hit.book.name + '»', run:same(() => write({kind:'diary', date:day.iso, book:hit.book}, text, ui))}, skip];
          choices.textReply = () => bubble('Ничего не записано.');
          ask(fill(T.bookEmpty, {s:hit.book.name}), choices);
          return;
        }
        if (!text.trim()) return bubble('Что дописать? Скажи, например: «допиши в ' + hit.book.name.toLocaleLowerCase('ru') + ': …».');
        write({kind:'append', date:day.iso, entry:last, book:hit.book}, text, ui);
        return;
      }
      if (text.trim()) { write(target, text, ui); return; }
      const choices = [skip]; choices.textReply = same(t => write(target, t, ui));
      ask('Напиши или продиктуй текст — сохраню ' + where(target, true) + '.', choices);
    };
    // Название как у шкалы или тега и нет «в … :» или слова «блокнот» — спросить.
    if (!word && !(prep && colon) && taken(hit.book.name)) {
      const choices = [{name:fill(T.yes, {s:hit.book.name}), run:same(run)}, {name:T.no, run:() => fallback(raw)}];
      choices.textReply = () => bubble('Ничего не записано.');
      ask(fill(T.both, {s:hit.book.name}), choices);
      return true;
    }
    run();
    return true;
  }
  /* Новый блокнот; отмена убирает его, пока в нём нет записей. */
  function addBook(name) {
    const id = HappyCare.uid();
    DB.selfCare.books = books();
    DB.selfCare.books.push({id, name});
    if (!saveNow()) { DB.selfCare.books = DB.selfCare.books.filter(b => b.id !== id); throw Error('Не удалось сохранить.'); }
    renderDay();
    return () => {
      if ((DB.selfCare.entries || []).some(e => e.bookId === id)) throw Error('В блокноте уже есть записи. Удалить его можно в дневнике.');
      DB.selfCare.books = books().filter(b => b.id !== id);
      if (DB.selfCare.lastDiaryBook === id) DB.selfCare.lastDiaryBook = books()[0]?.id;
      if (!saveNow()) throw Error('Не удалось отменить.');
      renderDay();
    };
  }

  return {handle, isCommand, diary, note, book};
})();
