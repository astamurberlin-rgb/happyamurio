/* Разбор количества использует только названия видимых счётчиков человека. */
const DayQuantity = (() => {
  const {clean, has, without, target} = DaySpeech;
  const words = DayScaleWords.quantity;
  const forms = new Map();
  for (const [key, variants] of Object.entries(words.forms)) {
    for (const form of [key, ...variants]) forms.set(form, key);
  }
  function noun(word) {
    if (forms.has(word)) return forms.get(word);
    const stem = word.replace(/(?:ами|ями|ов|ах|ях|[ауыеия])$/u, '');
    return stem.length >= 3 ? stem : word;
  }
  function number(text) {
    if (/^\d+$/u.test(text)) return Number(text);
    const parts = text.split(' ');
    const value = words.numbers.findIndex(forms => forms.includes(parts[0]));
    if (value >= 0 && parts.length === 1) return value;
    const ten = words.tens.indexOf(parts[0]);
    if (ten < 0) return null;
    if (parts.length === 1) return (ten + 2) * 10;
    const digit = words.numbers.findIndex(forms => forms.includes(parts[1]));
    return parts.length === 2 && digit > 0 && digit < 10 ? (ten + 2) * 10 + digit : null;
  }

  // Имя целиком, включая числа в нём, имеет приоритет над склонением.
  function removeName(text, name, inflect) {
    const tokens = text.split(' '), label = clean(name).split(' ');
    for (let i = 0; i <= tokens.length - label.length; i++) {
      if (label.every((word,j) => inflect ? noun(word) === noun(tokens[i+j]) : word === tokens[i+j])) {
        return [...tokens.slice(0,i), ...tokens.slice(i+label.length)].join(' ');
      }
    }
    return null;
  }
  function amountReply(text, name) {
    const phrase = clean(text);
    if (/[.,]\d/u.test(text)) return null;
    const unit = clean(name).split(' ')[0];
    const rest = removeName(phrase,name,true) ??
      (words.containers.includes(unit) ? removeName(phrase,unit,true) : null) ?? phrase;
    return number(without(rest, words.times));
  }
  function read(raw, counters, sections) {
    let phrase = clean(raw.replace(/\+(?=\d)/gu,'+ '));
    if (!counters.length || raw.includes('?') || words.tag.some(w => has(phrase,w))) return null;
    if (DayScaleWords.tags.noFact.test(phrase) || words.stop.some(w => has(phrase,w))) return null;
    const add = words.add.some(w => has(phrase,w));
    const again = words.again.some(w => has(phrase,w));
    const total = words.total.some(w => has(phrase,w));
    const ignore = [...words.add,...words.again,...words.lead,...words.actions,...words.total,
      ...Object.values(DayScaleWords.dates).flat()];
    function remainder(text) {
      return without(target(text,sections,DayScaleWords).text,ignore);
    }
    let matches = [];
    for (const inflect of [false,true]) {
      for (const counter of counters) {
        const left = removeName(phrase,counter.t,inflect);
        if (left === null) continue;
        const rest = without(remainder(left),words.times);
        const n = rest ? number(rest) : 1;
        if (n !== null && !/[.,]\d/u.test(raw)) {
          matches.push({counter,n,explicit:add || again || !!rest});
        }
      }
      if (matches.length) break;
    }
    if (matches.length) return {matches,total};
    const rest = remainder(phrase);
    if (again || add) {
      const n = number(without(rest,words.times));
      if (n !== null) return {pick:true,n,again};
    }
    // Бутылка и стакан могут вмещать разное количество. Уточняем в единицах счётчика.
    for (const unit of words.containers) {
      if (!has(rest,unit)) continue;
      const object = without(rest,[unit,'из']);
      const similar = counters.filter(c => {
        const title = clean(c.t);
        return words.containers.some(w => has(title,w) && without(title,[w]).split(' ').map(noun).join(' ') === noun(object));
      });
      if (similar.length) return {units:similar};
    }
    return add ? {unsupported:true} : null;
  }
  function outsideName(raw, counters) {
    const dated = counters.filter(c => DaySpeech.dateHints(c.t,DayScaleWords).length);
    if (!dated.length) return raw;
    // Цитируемое имя принадлежит счётчику. Обычное «вчера» относится к дате.
    return raw.replace(/[«“"]([^»”"]+)[»”"]/gu,(match,name) =>
      dated.some(c => clean(c.t) === clean(name)) ? ' ' : match);
  }
  return {read,amountReply,outsideName};
})();
