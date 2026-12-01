/* Команда описывает адрес записи. Всё после двоеточия — пользовательский текст. */
const DayChatText = (() => {
  const destinations = /^\s*(?:запиши|добавь)\s+(?:в\s+(дневник|заметку дня|заметку раздела)|(заметку))(?=\s|:|$)/iu;
  const clean = s => s.trim().toLocaleLowerCase('ru').replace(/ё/g,'е');
  const append = (old, text) => old ? old + '\n' + text : text;

  function dateOf(value, clock) {
    const word = clean(value).replace(/^за\s+/, '');
    const date = new Date(clock);
    if (word === 'вчера') date.setDate(date.getDate()-1);
    else if (word === 'позавчера') date.setDate(date.getDate()-2);
    else if (word !== 'сегодня') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(word)) return null;
      const parsed = new Date(word+'T12:00:00');
      return Number.isFinite(+parsed) && isoOf(parsed) === word ? word : null;
    }
    return isoOf(date);
  }

  const isCommand = raw => destinations.test(raw);

  function handle(raw, ask, bubble, prior, chosen) {
    const match = raw.match(destinations);
    if (!match) {
      if (!prior?.textReply) return false;
      const options = prior.filter(o => clean(o.name) === clean(raw));
      if (chosen) chosen.run();
      else if (options.length === 1) options[0].run();
      else prior.textReply(raw);
      return true;
    }
    const colon = raw.indexOf(':',match[0].length);
    if (colon < 0 || !raw.slice(colon+1).trim()) {
      bubble('Напиши команду и добавь текст после двоеточия.'); return true;
    }
    const text = raw.slice(colon+1).replace(/^ /,'');
    const kind = clean(match[1] || 'заметку дня');
    const clock = new Date();
    let address = raw.slice(match[0].length,colon).trim(), sectionName = '';
    if (kind === 'заметку раздела') {
      const quoted = address.match(/^[«„“"](.+?)[»“”"](?:\s+|$)/u);
      if (quoted) { sectionName = quoted[1]; address = address.slice(quoted[0].length); }
      else {
        const fields = address.split(/\s+(?=за\s|вчера$|сегодня$|позавчера$)/iu);
        sectionName = fields.shift(); address = fields.join(' ');
      }
    }
    function question(prompt, choices, reply) {
      choices.textReply = reply;
      ask(prompt,choices);
    }
    function resolveDay(value) {
      const date = dateOf(value,clock);
      if (!date) {
        question('За какой день записать? Можно указать дату ГГГГ-ММ-ДД.',
          ['Сегодня','Вчера'].map(name=>({name,run:()=>resolveDay(name)})),resolveDay);
        return;
      }
      const blocked = DayChatMarks.available(date);
      if (blocked) { bubble(blocked); return; }
      if (kind !== 'заметку раздела') { save(date); return; }
      function resolveSection(name) {
        const sections = DayChatMarks.sections(date);
        const found = sections.filter(s=>clean(s.t)===clean(name));
        if (found.length===1) { save(date,found[0]); return; }
        const options = sections.map(s=>({name:s.t,run:()=>save(date,s)}));
        if (!options.length) { bubble('В этот день нет доступных разделов.'); return; }
        question('В какой раздел добавить заметку?',options,resolveSection);
      }
      resolveSection(sectionName);
    }
    function save(date,section) {
      const blocked = DayChatMarks.available(date);
      if (blocked) { bubble(blocked); return; }
      if (section && !DayChatMarks.sections(date).some(s=>s.k===section.k)) {
        resolveDay(date); return;
      }
      if (section && DB.selfCare.wheelDrafts?.[date]?.[section.k]?.dirty) {
        bubble('В разделе «'+section.t+'» открыт черновик. Сохрани или отмени его и повтори команду.');
        return;
      }
      const before = HappyCare.copy(DB.days[date] || null);
      const care = kind === 'дневник' ? HappyCare.copy(DB.selfCare) : null;
      try {
        if (care) {
          const book = care.books.find(b=>b.id===care.lastDiaryBook) || care.books[0];
          const title = text.trim().split('\n')[0].slice(0,70);
          const entry = HappyCare.addEntry(DB,date,nowHM(),title,text,book.id);
          entry.text = text;
          entry.autoTitle = true;
          DB.selfCare.lastDiaryBook = book.id;
        } else if (section) {
          const d = day(date), cp = d.cp[section.k] || {};
          d.cp[section.k] = HappyCare.editSection(cp,cp,{...cp,note:append(cp.note,text)},
            {id:HappyCare.uid()},{t:nowHM(),ms:Date.now()});
        } else {
          const d = day(date); d.note = append(d.note,text);
        }
        if (!saveNow()) throw Error('Не удалось сохранить текст.');
      } catch (error) {
        if (before) DB.days[date] = before; else delete DB.days[date];
        if (care) DB.selfCare = care;
        throw error;
      }
      renderDay();
      bubble('Сохранено · '+ruDate(date)+' · '+(section ? section.t : kind==='дневник'?'Дневник':'Заметка дня'));
    }
    resolveDay(address || curDate);
    return true;
  }
  return {handle, isCommand};
})();
