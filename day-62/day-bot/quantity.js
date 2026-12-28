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

  // «Выпил полтора литра воды», «вода 2 литра», «за день 1,5 л воды»: сказан только объём воды. Лишнее слово («пить 2 литра воды в день») — не сюда.
  const LITRES = new RegExp('(?<![а-я\\d.,])(?:(?:\\d+(?:[.,]\\d+)?|полтора|пар[уа]|' + words.numbers.flat().filter(w => /^[а-я]+$/u.test(w)).join('|') + ')(?:\\s+с\\s+половиной)?\\s*)?(?:(?:' +
    [...words.volume].sort((a,b) => b.length - a.length).join('|') + ')(?:\\s+с\\s+половиной)?|пол(?:-|\\s)?литра?)(?![а-я])', 'gu');
  function onlyWater(raw) {
    const said = raw.toLocaleLowerCase('ru').replace(/ё/gu,'е'), left = said.replace(LITRES,' ');
    return left !== said && !without(clean(left),[...words.water.names,...words.water.actions,...words.lead,'за день','за сегодня','за вчера','почти','около','примерно','где-то','где то','где','то','ровно',
      ...Object.values(DayScaleWords.dates).flat()]);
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
  // Пустая единица — счётчик «Вода». Объём порции не определяет тип посуды.
  function waterUnit(counter) {
    const title = clean(counter.t);
    if (!words.water.names.some(name => has(title,name))) return null;
    const unit = without(title,words.water.names);
    if (!unit) return '';
    return words.containers.includes(unit) ? noun(unit) : null;
  }
  function waterPhrase(raw, reply = false) {
    if (raw.includes('?') || /[.,]\d/u.test(raw)) return null;
    const text = clean(raw);
    if (DayScaleWords.tags.noFact.test(text)) return null;
    const water = words.water;
    const namesWater = water.names.some(name => has(text,name));
    if (!reply && !namesWater) return null;
    const dates = DaySpeech.dateHints(text,DayScaleWords);
    if (dates.length > 1) return null;
    const rest = without(text,[...water.names,...water.actions,...words.lead,...words.add,
      ...words.again,...words.times,'за вчера','за сегодня',...Object.values(DayScaleWords.dates).flat()]);
    const containers = rest.split(' ').filter(word => words.containers.includes(word));
    if (containers.length > 1) return null;
    const [container] = containers;
    const from = container && has(rest,'из');
    const amount = without(rest,container ? [container,...(from ? ['из'] : [])] : []);
    let count = amount ? number(amount) : null;
    if (amount && (count === null || from)) return null;
    if (!amount && !reply && !from && water.singular.includes(container)) count = 1;
    if (!namesWater && !container && count === null && !dates.length) return null;
    return {unit:container ? noun(container) : null, count, dateHint:dates[0]};
  }
  function waterReply(raw) {
    // «Два стакана, точнее три» уточняет количество той же порции.
    const parts = raw.replace(/^\s*(?:нет|ой|точнее|вернее)\s*,\s*/iu,'').split(DayScaleWords.correction);
    if (parts.length === 1) return waterPhrase(parts[0],true);
    if (parts.length !== 2) return null;
    const first = waterPhrase(parts[0],true), fix = waterPhrase(parts[1],true);
    if (!first || !fix) return null;
    return {unit:fix.unit ?? first.unit,count:fix.count ?? first.count,dateHint:fix.dateHint ?? first.dateHint};
  }
  /* Живая речь о времени — к виду, который разбор уже понимает: «два с половиной часа» — «2 часов 30 минут», «часа три» — «3 часа»,
     «с девяти до шести» — «с 9:00 до 18:00». Раньше «два с половиной часа» писалось как 2 часа, а «с 9 до 6» — как 21 час
     (Астамур, 23.12.2026: явные ошибки исправлять сразу). Чего тут нет, остаётся как сказано. */
  const OF = {двадцати:20,тридцати:30,сорока:40,пятидесяти:50};
  'часу двух трех четырех пяти шести семи восьми девяти десяти одиннадцати двенадцати тринадцати четырнадцати пятнадцати'.split(' ').forEach((w,i) => { OF[w] = i + 1; });
  const told = text => {
    const n = number(text), [ten,one] = text.split(' ');
    return n ?? (one ? (OF[ten] >= 20 && OF[one] < 10 ? OF[ten] + OF[one] : null) : OF[ten] ?? null);
  };
  const ONE = [...words.numbers.flat(),...Object.keys(OF)].sort((a,b) => b.length - a.length).join('|');
  const NUM = '(?:\\d{1,3}|(?:' + [...words.tens,'двадцати','тридцати','сорока','пятидесяти'].join('|') + ')\\s+(?:' + ONE + ')|' + [...words.tens].join('|') + '|' + ONE + ')(?![а-я\\d])';
  const HOUR = '(?:час(?:а|ов|ик|ика|иков)?|часок|ч)(?![а-я])', MINUTE = '(?:минут(?:а|у|ы|ок)?|мин)(?![а-я])', START = '(?<![а-я\\d:.,])';
  const POINT = '(' + NUM + ')(?:[:.](\\d{2})|\\s+(тридцати|сорока|двадцати|пятнадцати|десяти)(?![а-я]))?(?:\\s+час(?:а|ов)?(?![а-я]))?(?:\\s+(утра|дня|вечера|ночи)(?![а-я]))?';
  const spoken = {
    decimal:new RegExp(START + '(?<!(?:с|до|в) )(\\d{1,2})[.,](\\d{1,2})\\s*' + HOUR,'gu'),
    small:/(?<![а-я])час(?:ик|ок)(?![а-я])/gu,
    about:new RegExp(START + '(?:чуть )?(?:около|порядка|где-то|где то|больше|более|свыше|целых|целые|целый|аж)\\s+(?=' + NUM + '\\s*(?:' + HOUR + '|' + MINUTE + ')|' + HOUR + '|полчас|полтор)','gu'),
    turned:new RegExp('(' + START + '[а-я\\d-]+\\s+)?' + START + '(час(?:а|ов|ика|иков)?|минут(?:ок)?)\\s+(' + NUM + ')(?!\\s*(?:' + HOUR + '|' + MINUTE + '|раз))','gu'),
    half:new RegExp(START + '(?:(' + NUM + ')\\s+с\\s+(половиной|четвертью)\\s+' + HOUR + '|(?:(' + NUM + ')\\s+)?' + HOUR + '\\s+с\\s+(половиной|четвертью)(?![а-я]))','gu'),
    joined:new RegExp('(' + HOUR + ')\\s+и\\s+(?:еще\\s+)?(?=' + NUM + '\\s*' + MINUTE + '|полчаса)','gu'),
    genitive:new RegExp(START + '(?<!(?:с|со|до|к|от|после|в|во) )(' + NUM + ')(?=\\s+(?:' + HOUR + '|' + MINUTE + '))','gu'),
    range:new RegExp(START + '(?:с|со)\\s+' + POINT + '\\s+(?:и\\s+)?до\\s+' + POINT,'gu')
  };
  // «С 9 до 6» — с девяти до восемнадцати: из двух чтений конца берём ближайшее к началу. «09:00» и «22» — уже точное время.
  function hours(h1, m1, w1, p1, h2, m2, w2, p2) {
    const exact = [h1,h2].some(h => /^0\d/u.test(h));
    const at = (h,part) => part === 'утра' ? h % 12 : part === 'дня' ? (h < 7 ? h + 12 : h) : part === 'вечера' ? h % 12 + 12 : part === 'ночи' ? (h > 8 && h < 12 ? h + 12 : h % 12) : h;
    let s = told(h1), e = told(h2);
    const sm = m1 ? +m1 : w1 ? told(w1) : 0, em = m2 ? +m2 : w2 ? told(w2) : 0;
    if (s === null || e === null || s > 24 || e > 24 || sm > 59 || em > 59) return null;
    const loose = (h,part) => !exact && !part && h > 0 && h <= 12, wait = (a,b) => (b*60 + em - a*60 - sm + 1440) % 1440 || 1440;
    const starts = loose(s,p1) ? (s < 6 ? [s + 12,s] : p2 && s < 12 ? [s,s + 12] : [s]) : [at(s,p1)], ends = loose(e,p2) ? [e % 24,(e + 12) % 24] : [at(e,p2)];
    let best = null;
    for (const a of starts) for (const b of ends) if (!best || wait(a,b) < wait(...best)) best = [a,b];
    const two = n => String(n % 24).padStart(2,'0');
    return 'с ' + two(best[0]) + ':' + String(sm).padStart(2,'0') + ' до ' + two(best[1]) + ':' + String(em).padStart(2,'0');
  }
  function tidy(raw) {
    const size = m => [m >= 60 ? Math.floor(m/60) + ' часов' : '',m % 60 ? m % 60 + ' минут' : ''].filter(Boolean).join(' ');
    return raw.toLowerCase().replaceAll('ё','е').replace(/\s+/gu,' ').trim()
      .replace(spoken.range,(all,...m) => hours(...m.slice(0,8)) ?? all)
      .replace(spoken.decimal,(_,h,part) => size(Math.round(Number(h + '.' + part)*60)))
      .replace(spoken.small,'час')
      .replace(spoken.about,'')
      .replace(spoken.turned,(all,before = '',unit,count) => {
        const n = told(count), had = before && told(before.trim()) !== null, hour = unit.startsWith('час');
        if (n === null || /^(?:в|во|с|со|до|к|без|после|от)\s/u.test(before)) return all;
        if (hour && (had || unit === 'час')) return n > 4 && n < 60 ? before + (had ? '' : '1 ') + unit + ' ' + n + ' минут' : all;
        return had ? all : before + n + ' ' + unit;
      })
      .replace(spoken.half,(_,a,x,b,y) => size((a || b ? told(a || b) : 1)*60 + ((x || y) === 'половиной' ? 30 : 15)))
      .replace(spoken.joined,'$1 ')
      .replace(spoken.genitive,(all,n) => String(told(n) ?? all));
  }
  // Время словами и цифрами: «2 часа», «1 час 30 минут», «полчаса», «полтора часа», «с 10 до 12».
  // Возвращает минуты, начало и конец (если названы) и фразу без слов времени.
  function spokenTime(raw, phrase) {
    const range = words.durationRange.exec(raw.toLowerCase().replaceAll('ё','е'));
    if (range) {
      const [sh,sm,eh,em] = [range[1],range[2]||'0',range[3],range[4]||'0'].map(Number);
      if (sh > 24 || eh > 24 || sm > 59 || em > 59) return null;
      let minutes = eh*60+em - (sh*60+sm);
      if (minutes <= 0) minutes += 1440;
      const hm = (h,m) => String(h % 24).padStart(2,'0') + ':' + String(m).padStart(2,'0');
      const rest = clean(raw.toLowerCase().replace(words.durationRange,' '));
      return {minutes,s:hm(sh,sm),e:hm(eh,em),text:rest};
    }
    if (/[.,]\d/u.test(raw)) return null;
    const units = words.durationUnits, tokens = phrase.split(' '), used = new Set();
    let minutes = 0;
    tokens.forEach((token,i) => {
      if (!Object.hasOwn(units,token) || used.has(i)) return;
      for (const size of [2,1]) {
        if (i - size < 0) continue;
        const span = [...Array(size).keys()].map(k => i - size + k);
        if (span.some(k => used.has(k))) continue;
        const count = number(span.map(k => tokens[k]).join(' '));
        if (count > 0) { minutes += count*units[token]; [...span,i].forEach(k => used.add(k)); return; }
      }
    });
    let text = tokens.filter((_,i) => !used.has(i)).join(' ');
    for (const [name,value] of Object.entries(words.durationWords).sort((a,b) => b[0].length - a[0].length)) {
      if (has(text,name)) { minutes += value; text = without(text,[name]); }
    }
    return minutes > 0 ? {minutes,s:null,e:null,text} : null;
  }
  function durationNames(counter) {
    const alias = words.durationNames.find(x => x.names.includes(clean(counter.t)));
    return [counter.t,...(alias?.forms || [])].sort((a,b) => clean(b).length - clean(a).length);
  }
  function durationIgnore() {
    return [...words.lead,...words.again,...Object.values(DayScaleWords.dates).flat()];
  }
  function durationParts(said, counters, sections) {
    const raw = tidy(said), phrase = clean(raw);
    const time = spokenTime(raw,phrase);
    if (!time) return null;
    const text = without(target(time.text,sections,DayScaleWords).text,durationIgnore());
    const matches = [];
    for (const counter of counters) {
      const name = durationNames(counter).find(x => has(text,x));
      if (name && !without(text,[name])) matches.push({counter,minutes:time.minutes,s:time.s,e:time.e});
    }
    return {matches,text,time};
  }
  function duration(raw, counters, sections) {
    if (raw.includes('?') || DayScaleWords.tags.noFact.test(clean(raw))) return null;
    const found = durationParts(raw,counters,sections);
    return found?.matches.length ? found.matches : null;
  }
  // «медитировал 20 минут» без такого тега с временем: назвать занятие и предложить заметку.
  function missingActivity(raw, counters, sections) {
    if (raw.includes('?') || DayScaleWords.tags.noFact.test(clean(raw))) return null;
    const found = durationParts(raw,counters,sections);
    if (!found || found.matches.length) return null;
    const activity = words.durationActivities.find(a => a.forms.some(form => has(found.text,form) && !without(found.text,[form])));
    return activity ? activity.name : null;
  }
  // «сколько я сегодня работал» — итог тега с временем, без записи.
  function durationQuestion(raw, counters) {
    const phrase = clean(raw);
    if (!phrase.startsWith('сколько ')) return null;
    const text = without(phrase,['сколько','времени','было',...durationIgnore()]);
    const found = counters.filter(c => durationNames(c).some(name => has(text,name) && !without(text,[name])));
    return found.length === 1 ? found[0] : null;
  }
  // «работал не 2 часа, а 3»: что было и что стало, в минутах.
  function durationSwap(raw, counters, sections) {
    const swap = DayScaleWords.edit.durationSwap.exec(raw);
    if (!swap || !clean(swap[1])) return null;
    const [, head, was, now] = swap;
    const before = durationParts(head + ' ' + was,counters,sections);
    if (before?.matches.length !== 1) return null;
    const {counter} = before.matches[0];
    let after = durationParts(head + ' ' + now,counters,sections)?.matches.find(m => m.counter === counter)?.minutes;
    if (!after) {
      const count = number(clean(now));
      const unit = clean(was).split(' ').reverse().find(token => Object.hasOwn(words.durationUnits,token));
      if (count > 0 && unit) after = count*words.durationUnits[unit];
    }
    return after > 0 ? {counter,from:before.matches[0].minutes,to:after} : null;
  }

  function countQuestion(raw, counters, sections) {
    const phrase = clean(raw);
    if (!phrase.startsWith('сколько ') || DayScaleWords.tags.noFact.test(phrase)) return null;
    const request = read(without(phrase,['сколько',...words.water.actions]),counters,sections);
    if (request?.matches?.length && !request.alternatives) return {...request,total:true};
    const drinks = words.drinks.flatMap(group=>[...group.generic,...group.kinds]);
    const name = drinks.find(drink=>has(phrase,drink));
    const ignore = ['сколько','я','у','меня',...words.water.actions,...Object.values(DayScaleWords.dates).flat()];
    return name && !without(phrase,[name,...ignore]) ? {missingDrink:name} : null;
  }

  // «Третий кофе», «вторая чашка кофе» — ещё одно нажатие: по порядку, а не три (Астамур, 23.12.2026). Своё название с таким словом главнее.
  const ORDER = /(?<![а-яё])(?:перв|втор|трет|четв[её]рт|пят|шест|очередн)(?:ый|ой|ая|ую|ое|ий|ья|ью|ье|яя|юю|ее)\s+(?=[а-яё])/giu;
  function read(raw, counters, sections) {
    const found = readPhrase(raw,counters,sections);
    if (found || raw.search(ORDER) < 0) return found;
    const next = readPhrase(raw.replace(ORDER,''),counters,sections);
    return next?.matches?.length && next.matches.every(m => m.n === 1) ? next : null;
  }
  function readPhrase(raw, counters, sections) {
    let phrase = clean(raw.replace(/\+(?=\d)/gu,'+ '));
    if (raw.includes('?') || words.tag.some(w => has(phrase,w))) return null;
    if (DayScaleWords.tags.noFact.test(phrase) || words.stop.some(w => has(phrase,w))) return null;
    const add = words.add.some(w => has(phrase,w));
    const again = words.again.some(w => has(phrase,w));
    const total = words.total.some(w => has(phrase,w));
    const named = words.counterNames.some(w => has(phrase,w)) || DayScaleWords.tags.quote.test(raw);
    const water = !total && !named && waterPhrase(raw);
    if (water) return {water, counters:counters.filter(c => waterUnit(c) !== null)};
    if (!total && !named && !add && words.water.names.some(name=>has(phrase,name))) {
      if (onlyWater(raw)) return {waterVolume:true,counters:counters.filter(c=>waterUnit(c)!==null)};
    }
    if (!counters.length) return null;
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
    // Общее слово «кофе» описывает напиток. В команде к именованному
    // счётчику то же слово обозначает точное название кнопки на главной.
    const rest = remainder(phrase);
    if (!named && !/[.,]\d/u.test(raw)) {
      for (const group of words.drinks) {
        const names = [...group.generic,...group.kinds];
        const requested = names.find(name => has(rest,name));
        if (!requested) continue;
        // «Кофе с молоком» — тот же кофе; без кофеина — уже нет.
        const left = without(removeName(rest,requested,false),[...words.times,...(group.generic.includes(requested) ? group.qualifier.filter(x => x !== 'без кофеина') : [])]);
        const units = left.split(' ').filter(token=>words.servings.includes(noun(token)));
        if (units.length > 1) continue;
        const unit = units[0];
        const amount = unit ? without(left,[unit]) : left;
        const n = amount ? number(amount) : 1;
        if (n === null) continue;
        const generic = group.generic.includes(requested);
        if (!generic && matches.length) break;
        const family = counters.filter(c => {
          const title = clean(c.t);
          const base = names.find(name => has(title,name));
          if (!base) return false;
          const tail = without(title,[...names,...group.qualifier]);
          return !tail || tail.split(' ').every(token => words.servings.includes(noun(token)));
        });
        if (!family.length) continue;
        const specific = family.filter(c => {
          const title = clean(c.t);
          return (generic || has(title,requested)) &&
            (!unit || title.split(' ').some(token=>noun(token)===noun(unit)));
        });
        const alternatives = !specific.length;
        return {matches:(alternatives ? family : specific).map(counter => ({
          counter,n,explicit:add || again || !!left
        })),total,alternatives,drink:true,prompt:alternatives ?
          'Такого счётчика нет. Записать в другой?' : group.prompt};
      }
    }
    if (matches.length) return {matches,total};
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
  function mixedDrinks(raw, counters, sections) {
    const parts = raw.split(words.drinkJoin);
    if (parts.length !== 2) return null;
    const [left,right] = parts.map(part=>read(part,counters,sections));
    if (!left || !right) return null;
    const isWater = result => result.water || result.waterVolume;
    if (!(isWater(left) && right.drink || isWater(right) && left.drink)) return null;
    const [firstDate,secondDate] = parts.map(part=>DaySpeech.dateHints(part,DayScaleWords)[0]);
    return [{result:left,dateHint:firstDate},{result:right,dateHint:secondDate || firstDate}];
  }

  return {read,amountReply,outsideName,waterUnit,waterReply,mixedDrinks,duration,missingActivity,durationQuestion,durationSwap,countQuestion,number,tidy};
})();
