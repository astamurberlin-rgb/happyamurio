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
      if (!verb) return null;
      let body = after;
      const za = body.match(/^\s*за\s+(?:\d{4}-\d{2}-\d{2}|сегодня|вчера|позавчера)(?![\p{L}\d])/iu);
      if (za) { dayText = za[0]; body = body.slice(za[0].length); }
      text = body.replace(W().that,'').replace(/^[\s,—–-]+/u,'');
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
    const p = read(raw);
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
    if (t.kind === 'append') return into ? 'к записи «' + t.entry.title + '»' : 'к записи «' + t.entry.title + '»';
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
    const box = bubble((t.kind === 'append' ? 'Дописано · ' : 'Сохранено · ') + ruDate(t.date) + ' · ' + label);
    if (button) button(box, 'Отменить', () => {
      try { undo(); box.textContent = 'Отменено · ' + ruDate(t.date) + ' · ' + label; }
      catch (e) { bubble(e.message); }
    });
    // Запись сохранена словами человека; если ему, по его словам, очень плохо — показать, куда обратиться.
    // Помощь — на языке фразы человека (16.12): русская фраза — пузырь не переводится.
    if (DayScaleWords.distress.test(text)) { const help = bubble(DayScaleWords.help); if (help && /[А-Яа-яЁё]/u.test(text)) help.setAttribute('translate', 'no'); }
  }

  /* Свободный рассказ без зацепки: chat.js спрашивает «Записать это в дневник?» и зовёт сюда. */
  function diary(date, text, ui) { write({kind:'diary', date, book:mainBook()}, text, ui); }

  return {handle, isCommand, diary};
})();
