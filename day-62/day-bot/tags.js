/* Кандидат всегда несёт точное имя тега и раздел из настроек этого человека. */
const DayTagSpeech = (() => {
  const {clean, has, without, target} = DaySpeech;
  const dict = DayScaleWords.tags;
  const aliases = [];
  for (const [word, forms] of Object.entries(dict.forms)) {
    for (const form of forms) aliases.push([form, word]);
  }
  for (const setting of dict.settings) {
    for (const form of setting.words) aliases.push([form, setting.concept]);
  }
  aliases.sort(([a],[b]) => b.length - a.length);

  function tokens(text) {
    let spaced = ' ' + clean(text) + ' ';
    for (const [from, to] of aliases) spaced = spaced.replaceAll(' ' + from + ' ', ' ' + to + ' ');
    return spaced.trim().split(/\s+/).filter(Boolean);
  }

  // Окончания падежей. По одному похожему корню действие не записывается.
  function inflection(word) {
    if (word.length < 4) return word;
    const stem = word.replace(/(?:ая|ую|ой|ей|ые|ами|ями|ах|ях|[ауыеияь])$/u,'');
    return stem.length >= 3 ? stem : word;
  }

  function signature(words) {
    return words.map(inflection).sort().join(' ');
  }

  function splitAction(words) {
    return words.filter(w => !dict.actions.includes(w) && !dict.relation.includes(w));
  }

  function candidates(text, rows, command) {
    const exact = rows.filter(r => clean(r.tag) === text);
    if (exact.length) return {rows:exact};
    const words = tokens(text);
    const core = splitAction(words);
    const meaning = signature(core);
    const whole = signature(words);
    const spokenActions = words.filter(w => dict.actions.includes(w));
    const complete = [], partial = [];
    if (spokenActions.includes('выпить') && core.length && core.every(w => dict.genericDose.includes(w))) {
      const generic = rows.filter(r => signature(tokens(r.tag)) === meaning);
      return generic.length ? {rows:generic} : {missingName:true, dose:doseKey(core.join(' '))};
    }
    for (const row of rows) {
      const label = tokens(row.tag).map(word => {
        // Личный тег «склеить макет» и отчёт «склеила макет» имеют один объект.
        if (!dict.regularVerb.test(word)) return word;
        const base = word.slice(0,-2);
        return words.find(w => dict.pastEndings.some(end => w === base + end)) || word;
      });
      const object = splitAction(label);
      // Название может содержать смысловой глагол («написать»). Подменять его другим нельзя.
      const actions = label.filter(w => dict.actions.includes(w));
      const compatible = actions.every(a => spokenActions.includes(a) || command);
      const fullObject = meaning && meaning === signature(object);
      const intake = spokenActions.includes('выпить') && core.length === 1 && object.length === 1;
      const sameName = !intake || core[0] === object[0];
      if (spokenActions.includes('взять') && !actions.includes('взять') && !object.includes('ссобой') && fullObject) {
        partial.push(row);
      } else if (whole === signature(label) || (compatible && fullObject && sameName)) {
        complete.push(row);
      } else if (command && core.length && core.every(w => object.some(t => inflection(t) === inflection(w)))) {
        partial.push(row);
      }
    }
    if (complete.length) return {rows:complete};
    if (partial.length) return {rows:partial, confirm:true};
    return null;
  }

  function outsideTagName(raw, rows = []) {
    if (!dict.commands.some(p => has(clean(raw),p))) return raw;
    const literal = clean(raw).match(dict.tagOnly)?.[1];
    if (literal && rows.some(r => clean(r.tag) === literal)) return '';
    return raw.replace(dict.quote,' ');
  }

  // Устойчивые обороты с «не» («не спал всю ночь») — название тега, а не отрицание.
  const negated = aliases.filter(([form]) => form.startsWith('не '));
  function settled(text) {
    let spaced = ' ' + text + ' ';
    for (const [from, to] of negated) spaced = spaced.replaceAll(' ' + from + ' ', ' ' + to + ' ');
    return spaced.trim();
  }


  /* Несколько тегов одной фразой: «отметь А, Б и В», «сними А и Б», «замени А на Б», «не А, а Б».
     Названия берутся только из тегов человека; длинные названия раньше коротких («холодный душ» раньше «душ»).
     Остаток фразы, который не тег и не служебное слово, отклоняет разбор: тогда работают прежние правила. */
  const list = DayScaleWords.tagList;
  const skip = new Set([...list.fillers, ...dict.fillers, ...dict.actions, ...dict.relation].flatMap(w => clean(w).split(' ')));
  // Для списка тегов окончания срезаются шире: «медитацию» = «Медитация», «воду» = «Вода».
  /* «Таблетку», «лекарство» без названия тега (Астамур, 18.12.2026): ключ, под которым запоминается выбранный тег.
     Формы одного слова дают один ключ («таблетку», «таблетки»); другое слово — другой запрос. */
  function doseKey(text) {
    const raw = tokens(text).filter(w => !dict.actions.includes(w) && !dict.relation.includes(w));
    if (!raw.length || !raw.every(w => dict.genericDose.includes(w))) return null;
    return {key:raw.map(stem).sort().join(' '), said:raw.join(' ')};
  }
  function stem(word) {
    if (word.length < 4) return word;
    const cut = word.replace(/(?:ами|ями|ию|ия|ие|ий|ью|ья|ая|ую|ой|ей|ые|ый|ое|ом|ем|ам|ах|ях|[ауыеияьюо])$/u, '');
    return cut.length >= 3 ? cut : word;
  }
  function segment(text, rows) {
    const raw = tokens(text), words = raw.map(stem);
    if (!words.length) return null;
    const names = new Map();
    for (const row of rows) {
      const parts = tokens(row.tag);
      const key = parts.map(stem).join(' ');
      if (!key) continue;
      if (!names.has(key)) names.set(key, {parts, rows:[]});
      names.get(key).rows.push(row);
    }
    // Тег «Покормить кота» и отчёт «покормила кота»: прошедшее время глагола из названия.
    const same = (part, i) => words[i] === stem(part) ||
      (dict.regularVerb.test(part) && dict.pastEndings.some(end => raw[i] === part.slice(0, -2) + end));
    const ordered = [...names.values()].sort((a, b) => b.parts.length - a.parts.length);
    const groups = [];
    for (let i = 0; i < words.length;) {
      const hit = ordered.find(n => n.parts.every((p, j) => i + j < words.length && same(p, i + j)));
      if (hit) {
        if (!groups.includes(hit.rows)) groups.push(hit.rows);
        i += hit.parts.length;
      } else if (skip.has(raw[i])) i++;
      else return null;
    }
    return groups.length ? groups : null;
  }
  function lead(text, verbs) {
    const verb = verbs.map(clean).sort((a, b) => b.length - a.length).find(v => text === v || text.startsWith(v + ' '));
    return verb ? text.slice(verb.length).trim() : null;
  }
  function command(text, rows) {
    text = clean(mine(text));
    if (list.marked.test(text)) return {action:'marked'};
    if (list.available.test(text)) return {action:'available'};
    for (const [pattern, flip] of [[list.swap, false], [list.instead, false]]) {
      const m = text.match(pattern);
      if (!m) continue;
      const remove = segment(m[1], rows), add = segment(m[2], rows);
      if (remove && add) return {action:'swap', remove, add};
    }
    const off = lead(text, list.unmark);
    if (off !== null) {
      const then = off.match(list.then);
      if (then) {
        const remove = segment(then[1], rows), add = segment(then[2], rows);
        if (remove && add) return {action:'swap', remove, add};
      }
      if (list.all.includes(off)) return {action:'clear'};
      const groups = segment(off, rows);
      return groups ? {action:'unmark', groups} : null;
    }
    const on = lead(text, list.mark);
    if (on !== null) {
      const groups = segment(on, rows);
      return groups ? {action:'mark', groups} : null;
    }
    const groups = segment(text, rows);
    return groups && groups.length > 1 ? {action:'mark', groups} : null;
  }

  /* Список, где часть не нашлась среди тегов (Астамур, 19.12.2026, «Да»): «Умывание, витамин D, магний, не сразу в телефон».
     Части — через запятую, «;» или «и». Свои теги записываются по разделам, незнакомая короткая часть (до 4 слов)
     возвращается отдельно: чат предложит создать такую отметку. Длинная часть или ни одного своего тега — null, прежние правила. */
  function listParts(raw, rows) {
    const pieces = String(raw).split(/[,;]|\s+и\s+/u).map(x => x.trim()).filter(Boolean);
    if (pieces.length < 2) return null;
    const groups = [], unknown = [];
    for (const piece of pieces) {
      let text = clean(piece);
      const on = lead(text, list.mark);
      if (on) text = on;
      const found = segment(text, rows);
      if (found) { for (const g of found) if (!groups.includes(g)) groups.push(g); continue; }
      const words = tokens(piece).filter(w => !skip.has(w) && !list.notName.includes(w) && !DayScaleWords.tagAsk.fillers.includes(w));
      if (!words.length) continue;
      if (words.length > 4) return null;
      unknown.push(piece.replace(/[.!…]+$/u, '').trim());
    }
    return groups.length && unknown.length ? {groups, unknown} : null;
  }

  // «в 26:79» — такого времени нет; тег отмечается без времени (19.12.2026).
  function badTime(raw) {
    const m = dict.badClock.exec(raw);
    if (!m) return null;
    const h = +m[1], min = +m[2];
    return min > 59 || h > 24 || (h === 24 && min > 0) ? m[1] + ':' + m[2] : null;
  }
  // Личные слова человека (more-words.js, 21.12.2026): «утренние таблетки» → названия его тегов, до разбора.
  const mine = raw => typeof DayMyWords !== 'undefined' && typeof raw === 'string' ? DayMyWords.swap(raw) : raw;
  function parse(raw, sections, current) {
    raw = mine(raw);
    const result = read(raw, sections, current), bad = result && badTime(raw);
    if (bad) result.badTime = bad;
    return result;
  }
  function read(raw, sections, current) {
    if (raw.includes('?')) return null;
    raw = raw.replace(dict.clock, ' ').replace(/\s+/g, ' ').trim();
    const all = [...sections, current].filter(Boolean);
    const allRows = all.flatMap(section => (section.tags || []).map(tag => ({section,tag})));
    const past = DaySpeech.dateHints(outsideTagName(raw,allRows),DayScaleWords).includes('yesterday');
    const rows = past ? allRows.filter(r => r.section.k !== 'care_current') : allRows;
    const command = dict.commands.some(p => has(clean(raw),p));
    const dateWords = Object.values(DayScaleWords.dates).flat();
    const wholePhrase = clean(raw);
    const literal = wholePhrase.match(dict.tagOnly)?.[1];
    if (!dict.quote.test(raw) && (literal || !DayScaleWords.blocked.test(wholePhrase) && !dict.noFact.test(wholePhrase))) {
      const named = rows.filter(r => clean(r.tag) === (literal || wholePhrase));
      if (named.length) return {exact:true,groups:[{choices:named}]};
    }
    let original = outsideTagName(raw);
    const quoted = original !== raw ? raw.match(dict.quote)[1] : null;
    if (dict.detail.test(raw)) original = raw.slice(0,raw.indexOf(','));
    const whole = clean(original);
    if (DayScaleWords.blocked.test(whole)) return null;
    // Цитата разрешена только в прямой команде «отметь тег».
    if (/[«»"“”]/u.test(original) && !command) return null;
    const explicitNow = DayScaleWords.now.some(w => has(whole,w));
    const route = target(whole, sections, DayScaleWords);
    const location = route.targets[0] || (explicitNow ? current : null);
    const ambiguousPlace = route.targets.length > 1 || (route.targets.length && !route.targets[0]);
    function strip(piece) {
      const routed = target(clean(piece),sections,DayScaleWords).text;
      return without(routed,[...dict.commands,...dict.fillers,...dateWords]);
    }
    if (quoted) {
      if (strip(original) || dict.noFact.test(whole)) return null;
      const name = clean(quoted);
      const exact = rows.filter(r => clean(r.tag) === name);
      const matches = exact.length ? exact : rows.filter(r => signature(tokens(r.tag)) === signature(tokens(name)));
      if (!matches.length) return {unknown:true};
      if (ambiguousPlace) return {prompt:'Уточни раздел дня для этой отметки.'};
      const scoped = location ? matches.filter(r => r.section.k === location.k) : matches;
      return {groups:[{choices:scoped.length ? scoped : matches, elsewhere:!!location && !scoped.length,location}]};
    }
    // Производные имена разбираем целиком, в том числе теги с союзом «и».
    // Отдельные утверждения разделяем только после этой попытки.
    let clauses = [original], setting = null;
    if (!rows.some(r => clean(r.tag) === strip(original))) {
      clauses = original.split(dict.contrast);
      if (clauses.length > 1 && dict.stayed.test(clean(clauses[0]))) {
        setting = dict.settings.find(s => s.words.some(w => has(clean(clauses[0]),w)));
      }
    }
    const groups = [];
    for (const clause of clauses) {
      if (dict.noFact.test(settled(clean(clause))) || (!command && dict.infinitive.test(clean(clause)) && !dict.completed.test(clean(clause)))) {
        continue;
      }
      let text = strip(clause);
      if (!text) continue;
      if (setting && clause !== clauses[0]) text += ' ' + setting.concept;
      let match = candidates(text, rows, command);
      const pieces = match ? [text] : text.split(/\s+и\s+/u);
      for (const piece of pieces) {
        match = candidates(piece, rows, command);
        if (match?.missingName) return {prompt:'Как называется твой тег? Напиши его название.', nameNeeded:true, location, dose:match.dose};
        if (!match) {
          const words = tokens(piece);
          const genericAction = words.length && words.every(w => dict.actions.includes(w));
          if (location && ((command && genericAction) || dict.completedAction.test(piece))) {
            const choices = rows.filter(r => r.section === location);
            if (choices.length) { groups.push({choices,confirm:true}); continue; }
          }
          if (!groups.length && pieces.length === 1 && clauses.length === 1 &&
              (words.includes('выпить') || command)) {
            return {unknown:true, said:piece, location};
          }
          return null;
        }
        const scoped = location ? match.rows.filter(r => r.section.k === location.k) : match.rows;
        groups.push({choices:scoped.length ? scoped : match.rows, elsewhere:!!location && !scoped.length,
          confirm:match.confirm, location});
      }
    }
    if (!groups.length) return null;
    if (ambiguousPlace || (explicitNow && DaySpeech.dateHints(raw,DayScaleWords).includes('yesterday') && !route.targets.length)) {
      return {prompt:'Уточни раздел дня для этой отметки.'};
    }
    return {groups};
  }
  /* Название одного тега в вопросе («лекарство», «у психиатра»): точное имя в любой форме.
     «Таблетку», «препарат» — единственный тег-препарат человека; их несколько — не угадываем. */
  function named(text, rows) {
    const raw = tokens(text), words = raw.map(stem);
    if (!words.length) return [];
    const same = rows.filter(r => { const own = tokens(r.tag).map(stem); return own.length === words.length && own.every((p, i) => p === words[i]); });
    if (same.length) return same;
    if (!raw.every(w => dict.genericDose.includes(w))) return [];
    const doses = rows.filter(r => { const own = tokens(r.tag); return own.length && own.every(w => dict.genericDose.includes(w)); });
    return new Set(doses.map(r => clean(r.tag))).size === 1 ? doses : [];
  }
  return {parse,outsideTagName,command,named,doseKey,listParts};
})();
