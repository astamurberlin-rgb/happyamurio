/* Вопросы о «Связях»: бот узнаёт вопрос в живой фразе (Астамур, 15.12.2026).
   Разбор ничего не записывает и ничего не считает. Он возвращает, что спросили, в виде, который понимает
   DayLinksAnswers.answer(): {ask:'scale', mk, sk, period} и другие. Не вопрос о «Связях» — null, и фраза идёт дальше
   по обычным правилам бота. Слова и рамки вопросов лежат в словаре (words.js, links), названия шкал и отметок — в настройках человека. */
const DayLinksSpeech = (() => {
  const clean = DaySpeech.clean;
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const noon = s => { const p = s.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2], 12); };
  const shift = (s, n) => { const d = noon(s); d.setDate(d.getDate() + n); return iso(d); };
  const squeeze = t => t.trim().replace(/\s+/g, ' ');
  const has = (text, phrase) => (' ' + text + ' ').includes(' ' + phrase + ' ');
  const cut = (text, phrase) => squeeze((' ' + text + ' ').replace(' ' + phrase + ' ', ' '));
  const cutAt = (text, m) => squeeze(text.slice(0, m.index) + ' ' + text.slice(m.index + m[0].length));
  const split = t => t.split(' ').filter(Boolean);
  // Фраза без вводных слов: «а скажи, что влияет на энергию» — «что влияет на энергию».
  function unled(text, L) {
    let also = false;
    for (let m; (m = L.lead.exec(text)); text = text.slice(m[0].length)) if (['а', 'и'].includes(m[0].trim())) also = true;
    return {text, also};
  }

  /* Период во фразе: «за месяц», «за 10 дней», «за три месяца», «в ноябре», «в прошлом месяце», «в этом году», «летом»,
     «с 1 по 15 ноября», «с сентября по октябрь». Вернёт период и фразу без него.
     «За месяц», «за неделю», «на этой неделе» значат то же, что в сводке за период: последние 30 дней, последние 7, с понедельника.
     miss — во фразе остались слова о периоде, которых разбор не понял: 'all' — периода нет совсем, 'part' — понята только часть.
     Тогда бот говорит об этом первой строкой, а не выдаёт ответ за всё время за ответ на вопрос. */
  function periodIn(text, W, today) {
    const L = W.links.period;
    // «с начала лечения»: период — всё время, ответ скажет, откуда считает (Астамур, 19.12.2026).
    // «за наблюдение» (Астамур, 19.12.2026): период — наблюдение из «Связей»; дни подставит слой ответов (q.obs).
    const obs = L.obs && L.obs.exec(text);
    if (obs) {
      const rest = (text.slice(0, obs.index) + ' ' + text.slice(obs.index + obs[0].length)).replace(/\s+/gu, ' ').trim();
      return {...period(rest, W, today), obs:true};
    }
    const treat = L.treat && L.treat.exec(text);
    if (treat) {
      const rest = (text.slice(0, treat.index) + ' ' + text.slice(treat.index + treat[0].length)).replace(/\s+/gu, ' ').trim();
      return {...period(rest, W, today), treat:true};
    }
    return period(text, W, today);
  }
  function period(text, W, today) {
    const L = W.links.period, P = W.period;
    const year0 = Number(today.slice(0, 4)), month0 = Number(today.slice(5, 7)) - 1;
    const monday = s => shift(s, -((noon(s).getDay() + 6) % 7));
    const first = (y, mon) => iso(new Date(y, mon, 1, 12)), last = (y, mon) => iso(new Date(y, mon + 1, 0, 12));
    const upTo = d => d > today ? today : d;
    const gen = L.months.map(f => f[2]), any = L.months.flat(), G = gen.join('|'), A = any.join('|');
    const monthOf = w => L.months.findIndex(f => f.includes(w));
    const YEAR = '(?: (\\d{4})(?: года)?| (' + Object.keys(L.yearWord).join('|') + ') года)?';
    const yearOf = (digits, word) => digits ? Number(digits) : word ? year0 + L.yearWord[word] : null;
    // Слова о периоде, которых разбор не понял: «за выходные», «до ноября». said — эти слова, text — фраза без них, full — с ними.
    const hintAll = new RegExp(L.hint.source, 'gu'), monthAll = new RegExp('(?:^| )(?:(?:' + L.glue.join('|') + ') )?(?:' + A + ')(?= |$)', 'gu');
    const done = (period, rest) => {
      const bare = rest.replace(hintAll, ' '), said = [...(rest.match(hintAll) || []), ...(bare.match(monthAll) || [])].map(squeeze);
      return said.length ? {period, text:squeeze(bare.replace(monthAll, ' ')), miss:period ? 'part' : 'all', said, full:rest} : {period, text:rest, miss:null};
    };
    // Время года k: зима, весна, лето, осень. Зима идёт с декабря по февраль.
    const season = (k, past) => {
      const start = [11, 2, 5, 8][k];
      for (let y = year0; y >= year0 - 2; y--) {
        const from = first(y, start), to = last(y, start + 2);
        if (past ? to < today : from <= today) return {kind:'dates', from, to:upTo(to)};
      }
      return null;
    };
    const named = [
      [L.all, () => ({kind:'all'})], [L.twoWeeks, () => ({kind:'last', n:14})],
      [L.halfYear, () => ({kind:'last', n:182})], [L.year, () => ({kind:'last', n:365})], [L.quarter, () => ({kind:'last', n:90})],
      [L.recent, () => ({kind:'last', n:30})],
      [L.sinceMonday, () => ({kind:'dates', from:monday(today), to:today})],
      [L.monthStart, () => ({kind:'dates', from:first(year0, month0), to:today})],
      [L.prevMonth, () => ({kind:'dates', from:first(year0, month0 - 1), to:last(year0, month0 - 1)})],
      [L.thisYear, () => ({kind:'dates', from:first(year0, 0), to:today})],
      [L.prevYear, () => ({kind:'dates', from:first(year0 - 1, 0), to:last(year0 - 1, 11)})],
      ...L.seasons.map((list, k) => [list, () => season(k, false)]), ...L.seasonsPast.map((list, k) => [list, () => season(k, true)]),
      [P.thisMonth || [], () => ({kind:'dates', from:first(year0, month0), to:today})],
      [P.month, () => ({kind:'last', n:30})], [P.sevenDays, () => ({kind:'last', n:7})],
      [P.lastWeek, () => { const m = shift(monday(today), -7); return {kind:'dates', from:m, to:shift(m, 6)}; }],
      [P.thisWeek, () => ({kind:'dates', from:monday(today), to:today})]
    ].flatMap(([list, make]) => list.map(clean).filter(p => !L.skip.includes(p)).map(p => [p, make])).sort((a, b) => b[0].length - a[0].length);
    for (const [phrase, make] of named) if (has(text, phrase)) { const period = make(); if (period) return done(period, cut(text, phrase)); }
    let m = L.lastN.exec(text);
    if (m) {
      // Число цифрами или словом: «за 3 месяца», «за три месяца», «за пару недель».
      const count = /^\d+$/.test(m[1]) ? Number(m[1]) : (W.quantity?.numbers || []).findIndex(forms => forms.map(clean).includes(m[1]));
      const n = count * (m[2].startsWith('недел') ? 7 : m[2].startsWith('месяц') ? 30 : /^(?:год|года|лет)$/.test(m[2]) ? 365 : 1);
      if (count >= 1 && n >= 2) return done({kind:'last', n}, cutAt(text, m));
    }
    // «в 2025 году», «за 2025 год» — год целиком, но не дальше сегодня.
    m = /(?:^| )(?:в|за) (20[2-9]\d)(?: (?:год|года|году))?(?= |$)/u.exec(text);
    if (m && first(Number(m[1]), 0) <= today) return done({kind:'dates', from:first(Number(m[1]), 0), to:upTo(last(Number(m[1]), 11))}, cutAt(text, m));
    const exact = (y, mon, day) => { const d = new Date(y, mon, day, 12); return d.getMonth() === mon && d.getDate() === day ? iso(d) : null; };
    // День и месяц без года — ближайшая такая дата в прошлом.
    const dayOf = (day, mon, year) => {
      if (year) return exact(year, mon, day);
      const here = exact(year0, mon, day);
      return here && here <= today ? here : exact(year0 - 1, mon, day);
    };
    // «с 1 по 15 ноября», «с 25 октября по 5 ноября», «с 1 сентября 2026 по 15 октября 2026».
    m = new RegExp('(?:^| )с (\\d{1,2})(?: (' + G + ')(?: (\\d{4})(?: года)?)?)? по (\\d{1,2}) (' + G + ')' + YEAR + '(?= |$)', 'u').exec(text);
    if (m) {
      const mon1 = gen.indexOf(m[2] || m[5]), mon2 = gen.indexOf(m[5]), named1 = m[3] ? Number(m[3]) : null, named2 = yearOf(m[6], m[7]);
      // Начало при годе конца y: тот же год, а если месяц начала позже месяца конца — предыдущий («с 25 декабря по 5 января»).
      const startIn = y => exact(named1 ?? (mon1 <= mon2 ? y : y - 1), mon1, Number(m[1]));
      // Год конца: названный; иначе самый поздний, при котором начало уже наступило («с 28 по 30 марта» 29 марта — этот год).
      const year = named2 ?? (named1 != null ? named1 + (mon1 <= mon2 ? 0 : 1) : [year0 + 1, year0, year0 - 1].find(y => { const from = startIn(y); return from && from <= today; }));
      const from = year && startIn(year), to = year && exact(year, mon2, Number(m[4]));
      if (from && to && from <= to) return done({kind:'dates', from, to}, cutAt(text, m));
    }
    m = new RegExp('(?:^| )с (\\d{1,2}) (' + G + ')' + YEAR + '(?= |$)', 'u').exec(text);
    if (m) {
      const from = dayOf(Number(m[1]), gen.indexOf(m[2]), yearOf(m[3], m[4]));
      if (from && from <= today) return done({kind:'dates', from, to:today}, cutAt(text, m));
    }
    // «с сентября», «с сентября по октябрь», «с сентября прошлого года»: с первого числа месяца; «по октябрь» — по его последнее число.
    m = new RegExp('(?:^| )с (' + G + ')' + YEAR + '(?: по (' + L.months.map(f => f[0]).join('|') + ')(?: (\\d{4})(?: года)?)?)?(?= |$)', 'u').exec(text);
    if (m) {
      const mon = gen.indexOf(m[1]), year = yearOf(m[2], m[3]) ?? (mon <= month0 ? year0 : year0 - 1), from = first(year, mon);
      let to = today;
      if (m[4]) { const mon2 = monthOf(m[4]); to = upTo(last(m[5] ? Number(m[5]) : mon2 >= mon ? year : year + 1, mon2)); }
      if (from <= to) return done({kind:'dates', from, to}, cutAt(text, m));
    }
    // «в сентябре и октябре», «за сентябрь и октябрь»: с первого числа первого месяца по последнее число второго.
    m = new RegExp('(?:^| )(?:в|за) (' + A + ') и (?:в |за )?(' + A + ')' + YEAR + '(?= |$)', 'u').exec(text);
    if (m) {
      const a = monthOf(m[1]), b = monthOf(m[2]), yb = yearOf(m[3], m[4]) ?? (b <= month0 ? year0 : year0 - 1), ya = a <= b ? yb : yb - 1;
      if (first(ya, a) <= today) return done({kind:'dates', from:first(ya, a), to:upTo(last(yb, b))}, cutAt(text, m));
    }
    // «в ноябре», «за ноябрь», «в ноябре 2025», «в ноябре прошлого года» — месяц целиком; без года — ближайший такой месяц в прошлом.
    m = new RegExp('(?:^| )(?:в|за) (' + A + ')' + YEAR + '(?= |$)', 'u').exec(text);
    if (m) {
      const mon = monthOf(m[1]), year = yearOf(m[2], m[3]) ?? (mon <= month0 ? year0 : year0 - 1);
      const from = first(year, mon), to = last(year, mon);
      if (from <= today) return done({kind:'dates', from, to}, cutAt(text, m));
    }
    return done(null, text);
  }

  /* Раздел дня во фразе: «утром», «после обеда», «по вечерам», «в разделе Вечер», «за день». Название раздела без предлога
     разделом не считаем: «как завтрак влияет на энергию» — вопрос об отметке. */
  function sectionIn(text, sections, W) {
    const list = [];
    for (const s of sections) for (const p of [s.w, ...(W.sections[s.k] || []), ...(W.links.sections[s.k] || []), 'в разделе ' + s.t]) if (p) list.push([clean(p), s.k]);
    for (const p of W.links.day) list.push([clean(p), 'day']);
    list.sort((a, b) => b[0].length - a[0].length);
    for (const [phrase, sk] of list) if (has(text, phrase)) return {sk, text:cut(text, phrase)};
    return {sk:null, text};
  }

  // Шкалы про сон, которые есть у человека: о них бот говорит, когда спросили про «сон», а такой шкалы нет.
  const sleepScales = env => env.words.period.sleepScales.filter(k => env.scales().some(s => s.k === k));
  /* Шкалы и отметки человека во фразе. Слова сравниваются так же, как свои названия в остальном боте (DaySpeech.sameWord):
     другая форма слова, одна неверная буква. Название целиком главнее его части, длинное — короткого.
     Часть названия («завтрак» из «Плотный завтрак») считается, если это не служебное слово; формы из словаря — только целиком.
     titles — искать только сами названия: формы для записи («потренировался», «была тренировка») в коротком уточнении — рассказ, а не вопрос. */
  function find(text, env, titles) {
    const W = env.words, L = W.links, O = W.own, words = split(text), hits = [];
    const generic = new Set([...L.glue, ...L.move, ...L.oneDay, ...W.tags.fillers.flatMap(x => clean(x).split(' '))]);
    // «как тренировка влияет на сон»: у человека есть шкалы про сон («Подъём», «Сонливость») — слово «сон» само по себе
    // не считается частью названия отметки («Дневной сон»), бот назовёт эти шкалы. Название целиком находится как раньше.
    if (sleepScales(env).length) for (const x of [...W.period.sleep, ...L.sleep]) generic.add(x);
    const rank = h => (h.full ? 100 : 0) + h.size * 2 + (h.exact ? 1 : 0);
    const look = (kind, ref, title, forms) => {
      let best = null;
      for (const name of [title, ...forms]) {
        const parts = split(clean(name)).filter(x => !O.skip.includes(x));
        if (!parts.length) continue;
        const used = []; let exact = true;
        for (const part of parts) {
          const i = words.findIndex((x, n) => !used.includes(n) && DaySpeech.sameWord(x, part, O));
          if (i < 0) continue;
          if (words[i] !== part) exact = false;
          used.push(i);
        }
        const full = used.length === parts.length;
        if (!used.length || (!full && (name !== title || used.every(i => generic.has(words[i]))))) continue;
        const hit = {kind, ref, at:used, full, exact, size:used.length};
        if (!best || rank(hit) > rank(best)) best = hit;
      }
      if (best) hits.push(best);
    };
    for (const m of env.scales()) look('scale', m.k, m.t, titles ? [] : (W.metrics[m.k] || []).filter(x => !L.notScale.includes(clean(x))));
    for (const f of env.marks()) look('mark', f.id, f.name, titles ? [] : [...(W.tags.forms[clean(f.name)] || []), ...(L.forms[clean(f.name)] || [])]);
    const taken = new Set(), out = [];
    const free = h => h.at.every(i => !taken.has(i));
    for (const h of hits.filter(h => h.full).sort((a, b) => rank(b) - rank(a))) if (free(h)) { h.at.forEach(i => taken.add(i)); out.push(h); }
    // Часть названия: слово подходит одному названию — берём его; нескольким — вернём все, бот спросит, какое.
    const partial = hits.filter(h => !h.full && free(h));
    for (const h of partial) { h.at.forEach(i => taken.add(i)); out.push(h); }
    out.sort((a, b) => Math.min(...a.at) - Math.min(...b.at));
    return {scales:out.filter(h => h.kind === 'scale').map(h => h.ref), marks:out.filter(h => h.kind === 'mark').map(h => h.ref),
      rest:words.filter((x, i) => !taken.has(i))};
  }

  /* Что названо: отметка и шкала — пара, одна шкала, одна отметка, несколько — выбор. Ничего не названо: said — слова,
     которыми человек назвал то, чего у него нет («не нашёл „сон“»); без них это не вопрос о «Связях». */
  function route(found, said) {
    const s = found.scales, m = found.marks;
    if (s.length === 1 && m.length === 1) return {ask:'pair', fid:m[0], mk:s[0]};
    if (s.length === 1 && !m.length) return {ask:'scale', mk:s[0]};
    if (!s.length && m.length === 1) return {ask:'mark', fid:m[0]};
    if (s.length || m.length) return {ask:'choose', scales:s, marks:m};
    return said ? {ask:'unknown', said} : null;
  }

  /* Слова человека о том, чего у него нет, для ответа «Не нашёл «…»»: служебные слова убираем только по краям —
     «у меня давление» — «давление», «я хожу в зал» — «хожу в зал». */
  function trimmed(words, filler) {
    let a = 0, b = words.length;
    while (a < b && filler(words[a])) a++;
    while (b > a && filler(words[b - 1])) b--;
    return words.slice(a, b).join(' ');
  }

  /* env: {words, ctx, today, sections, scales(), marks(), stated(text)}; ctx — о чём шёл разговор о «Связях» (или null);
     stated — шкала, которую разбор записи узнаёт в словах («нет сил» — «Энергия»), или null. */
  function read(raw, env) {
    const W = env.words, L = W.links, F = L.follow, ctx = env.ctx || null;
    // Команды дневника — не вопросы о «Связях». Беду проверяет чат: сначала она, потом «Связи».
    const said = clean(DaySpeech.repairDictation(raw, W));
    if (!said || W.appInfo.diary.test(said) || L.heavy.test(said)) return null;
    const asked = /\?\s*$/u.test(raw);
    const start = unled(said, L), led = start.text, also = start.also;
    let per = periodIn(led, W, env.today);
    // Непонятые слова о периоде могут быть названием человека: «в выходные» при отметке «Выходной» или «Выходные с семьёй».
    // Своё главнее словаря: название сказано во фразе целиком и задевает эти слова — это не период, слова остаются во фразе.
    if (per.miss) {
      const same = (x, part) => DaySpeech.sameWord(x, part, W.own), all = split(per.full), hint = split(per.said.join(' '));
      const own = [...env.scales().map(s => s.t), ...env.marks().map(f => f.name)].some(name => {
        const parts = split(clean(name)).filter(x => !W.own.skip.includes(x));
        return parts.length && parts.every(part => all.some(x => same(x, part))) && parts.some(part => hint.some(x => same(x, part)));
      });
      if (own) per = {period:per.period, text:per.full, miss:null};
    }
    const sec = sectionIn(per.text, env.sections, W), text = sec.text;
    const glue = new Set([...L.glue, ...L.oneDay]);
    const moves = x => L.move.some(w => DaySpeech.sameWord(x, w, W.own));
    // Чужие слова: всё, кроме служебных и слов о ходе шкалы.
    const bare = words => words.filter(x => !glue.has(x) && !moves(x));
    // Те же слова, как человек их сказал: для ответа «Не нашёл «…»».
    const quote = words => trimmed(words, x => glue.has(x) || moves(x));
    const oneDay = split(text).some(x => L.oneDay.includes(x));
    // Такой шкалы у человека нет, но словарь знает близкие: «сон» — «Подъём» и «Сонливость» (те же слова, что в вопросах о дне).
    const near = q => {
      if (q.ask !== 'unknown' || q.mk || !split(q.said).some(x => W.period.sleep.includes(x) || L.sleep.includes(x))) return;
      const have = sleepScales(env);
      if (have.length) { q.near = have; q.nearName = L.sleepName; }
    };
    const scoped = q => { if (q) { if (per.period) q.period = per.period; if (per.miss) q.periodMiss = per.miss; if (per.treat) q.treat = true; if (per.obs) q.obs = true; if (sec.sk) q.sk = sec.sk; if (oneDay) q.oneDay = true; near(q); } return q; };
    let m;

    // Уточнения: только сразу после ответа о «Связях».
    if (ctx) {
      for (const t of new Set([said, led, text])) {
        for (const kind of ['why', 'days', 'more', 'periods', 'trend', 'detail']) if (F[kind].includes(t)) return kind === 'trend' && per.period ? {ask:kind, period:per.period} : {ask:kind};
        for (const kind of ['advice', 'good', 'norm']) if (F[kind].test(t)) return {ask:kind};
      }
      if (!text && sec.sk) return scoped({ask:'section'});
      if (!text && per.obs && !per.period) return {ask:'period', obs:true};
      if (!text && per.period) return per.miss ? {ask:'period', period:per.period, periodMiss:per.miss} : {ask:'period', period:per.period};
    }

    if (L.how.test(text) || L.how.test(said)) return {ask:'how'};
    // Лекарства и лечение: вопрос о приёме — отказ, записи тут не судья.
    if (L.med.test(said) && [said, led].some(t => L.medAsk.test(t) || (asked && L.medMaybe.test(t)))) return {ask:'med'};
    if (L.top.test(text)) return scoped({ask:'top'});
    if (L.helps.test(text)) return scoped({ask:'helps'});
    if ((m = L.helpsFor.exec(text))) {
      const found = find(m[1], env);
      // Оценку («помогает») бот не даёт: ответ о записях начнётся с этой оговорки.
      if ((found.scales.length || found.marks.length) && !bare(found.rest).length) return scoped(Object.assign(route(found), {judge:true}));
    }

    // «Как часто», «сколько раз»: отметка, которая стоит или не стоит (тег, нажатия, пропуск приёма).
    const often = L.freq.exec(text), counted = !often && L.count.exec(text);
    if (often || counted) {
      const body = (often || counted)[1], found = find(body, env), all = env.marks();
      const marks = found.marks.map(id => all.find(f => f.id === id)).filter(f => f && (often || f.group === 'tag' || f.group === 'meal'));
      if (found.scales.length || !marks.length) return null;
      const q = marks.length === 1 ? {ask:'freq', fid:marks[0].id} : {ask:'choose', scales:[], marks:marks.map(f => f.id), freq:true};
      // «Как часто надо тренироваться»: совета нет, записи есть.
      if (L.should.test(body) && q.ask === 'freq') q.should = true;
      return scoped(q);
    }

    // Вопрос о своей отметке, а не о приложении: «можно ли записать тренировку» сюда не идёт.
    if (!L.adviseApp.test(text)) {
      // Просьба о совете: «стоит ли мне бросить кофе». Совета нет — бот предложит показать записи.
      if (L.advise.test(text) || (asked && L.adviseAsked.test(text))) {
        const found = find(text, env);
        if (found.marks.length === 1) return scoped({ask:'advise', fid:found.marks[0]});
        if (found.scales.length === 1 && !found.marks.length) return scoped({ask:'advise', mk:found.scales[0]});
      }
      // Просьба оценить: «помогает ли мне тренировка», «тренировка помогает?». Оценки нет — бот покажет записи.
      // Слова самой просьбы названием не считаются: «работает ли прогулка» — не вопрос о занятии «Работа».
      const judged = L.judge.exec(text), maybe = !judged && asked && split(text).some(x => L.judgeAsked.test(x));
      if (judged || maybe) {
        const found = find(judged ? cutAt(text, judged) : split(text).filter(x => !L.judgeAsked.test(x)).join(' '), env);
        if (found.marks.length === 1 && found.scales.length <= 1 && (judged || !bare(found.rest).length))
          return scoped(Object.assign(route(found), {judge:true}));
      }
    }

    // Отметка и шкала в вопросе: «как тренировка влияет на энергию».
    let loose = null;
    for (const re of L.pair) if ((m = re.exec(text))) {
      const found = find(m[1] + ' ' + m[2], env), other = quote(found.rest);
      if (found.scales.length && found.marks.length) return scoped(route(found));
      if (loose || (!found.scales.length && !found.marks.length)) continue;
      // Названо одно, а второго у человека нет: «тренировка влияет на сон», «как погода влияет на энергию».
      if (other && !L.self.includes(other) && found.scales.length + found.marks.length === 1)
        loose = found.scales.length ? {ask:'unknown', said:other, mk:found.scales[0]} : {ask:'unknown', said:other, fid:found.marks[0]};
      else loose = route(found);
    }
    for (const re of L.markOn) if ((m = re.exec(text))) {
      const found = find(m[1], env), q = route(found, quote(found.rest));
      if (q) return scoped(q);
    }
    for (const re of L.scaleOn) if ((m = re.exec(text))) {
      const object = bare(split(m[1])).join(' ');
      if (!object || L.self.includes(object)) return scoped({ask:'top'});
      const found = find(m[1], env);
      return scoped(route(found, quote(found.rest) || object));
    }
    if (loose) return scoped(loose);
    if ((m = L.whyMove.exec(text))) {
      const object = bare(split(m[1] || '')).join(' ');
      if (!object || L.self.includes(object)) return scoped({ask:'top'});
      const found = find(m[1], env);
      return scoped(route(found, quote(found.rest) || object));
    }
    // Те же вопросы без вопросительных слов: нужны и отметка, и шкала человека и ни одного чужого слова.
    for (const re of L.pairPlain) if ((m = re.exec(text))) {
      const found = find(m[1] + ' ' + m[2], env);
      if (found.scales.length && found.marks.length && !bare(found.rest).length) return scoped(route(found));
    }
    for (const re of L.markDays) if ((m = re.exec(text))) {
      const found = find(m[1], env);
      if (found.marks.length && !found.scales.length && !bare(found.rest).length) return scoped(route(found));
    }
    // Ход во времени: «как менялась энергия», «динамика зарядки». Одна шкала или одна отметка и ни одного чужого слова.
    for (const re of L.trend) if ((m = re.exec(text))) {
      const found = find(m[1], env);
      if (bare(found.rest).length) continue;
      if (found.scales.length === 1 && !found.marks.length) return scoped({ask:'trend', mk:found.scales[0]});
      if (found.marks.length === 1 && !found.scales.length) return scoped({ask:'trend', fid:found.marks[0]});
    }
    // Шкала и названный период без других слов: «тревожность за ноябрь» — тот же ход шкалы за этот период.
    if (per.period && !per.miss && !oneDay) for (const re of L.span) if ((m = re.exec(text))) {
      const found = find(m[1], env);
      if (found.scales.length === 1 && !found.marks.length && found.rest.every(x => L.spanGlue.includes(x))) return scoped({ask:'trend', mk:found.scales[0]});
    }
    // Что ещё стояло в дни с отметкой: одна отметка, шкалы нет.
    for (const re of L.cooc) if ((m = re.exec(text))) {
      const found = find(m[1], env);
      if (found.marks.length === 1 && !found.scales.length && !bare(found.rest).length) return scoped({ask:'cooc', fid:found.marks[0]});
    }
    // Слабые рамки: «почему у меня тревожность», «когда энергия выше».
    for (const re of L.why) if ((m = re.exec(text))) {
      const found = find(m[1], env);
      if (found.scales.length && !bare(found.rest).length) return scoped(route(found));
      if (found.marks.length) continue;
      // «почему нет сил», «почему вчера было тревожно», «почему подъём тяжёлый»: шкала названа словами, которыми её отмечают, —
      // их знает разбор записи. «Проснулся», «встал» — событие, а не состояние: «почему я проснулся так рано» о шкале не спрашивает.
      const mk = env.stated && !split(m[1]).some(x => L.notScale.includes(x)) ? env.stated(m[1]) : null;
      if (mk && (!found.scales.length || found.scales.includes(mk)) && env.scales().some(s => s.k === mk)) return scoped({ask:'scale', mk});
      if (found.scales.length) continue;
      // «почему я плохо сплю»: шкалы «Сон» нет, а близкие есть — бот их назовёт.
      if (split(m[1]).some(x => W.period.sleep.includes(x) || L.sleep.includes(x)) && sleepScales(env).length) return scoped({ask:'unknown', said:clean(L.sleepName)});
    }
    for (const re of L.when) if ((m = re.exec(text))) {
      const found = find(m[1], env);
      if (found.scales.length && !bare(found.rest).length && found.rest.some(moves)) return scoped(route(found));
    }
    // «а тревожность», «а что с прогулкой»: другая шкала или отметка в том же разговоре.
    if (ctx && also && text && (m = F.also.exec(text))) {
      const found = find(m[1], env, true);
      if (!found.rest.length) {
        if (found.scales.length === 1 && !found.marks.length) return scoped({ask:'scale', mk:found.scales[0], follow:true});
        if (found.marks.length === 1 && !found.scales.length) return scoped({ask:'mark', fid:found.marks[0], follow:true});
      }
    }
    // «а с прогулкой», «а про сон»: такой шкалы и отметки у человека нет — скажем прямо.
    if (ctx && also && (m = F.alsoNone.exec(text))) {
      const name = m[1] || m[2], found = find(name, env);
      if (!found.scales.length && !found.marks.length) return scoped({ask:'unknown', said:name, follow:true});
    }
    // «а за выходные», «в последние дни»: сразу после ответа о «Связях» назван только период, и разбор его не понял.
    if (ctx && per.miss === 'all' && !sec.sk && !split(text).some(x => !glue.has(x) && !L.period.glue.includes(x))) return {ask:'periodMiss'};
    return null;
  }

  /* Слово после «с» человек говорит в творительном падеже: «с бассейном», «с йогой», «с медитацией». В ответе «Не нашёл «…»»
     ставим начальную форму по самым частым окончаниям; что не подходит, остаётся как сказано. */
  function base(said) {
    return split(said).map(w => w.length < 5 ? w : w.replace(/ием$/u, 'ие').replace(/ией$/u, 'ия').replace(/([бвгджзклмнпрстфхцчшщ])ой$/u, '$1а')
      .replace(/([бвгджзклмнпрстфхцчшщ])ом$/u, '$1').replace(/([бвгджзклмнпрстфхцчшщ])ей$/u, '$1ь')).join(' ');
  }

  /* Явный вопрос о «Связях», в котором нет ни одного названия человека: «как погода влияет на давление»,
     «как часто у меня давление». read() такие не берёт: сначала свои ответы пробуют остальные правила бота (еда, тренировки,
     сон, справки). Чат зовёт none() там, где они ответа не нашли и осталось «Записать это в дневник?»: бот говорит прямо,
     что такого у человека нет, и даёт его шкалы или отметки. Рассказ («погода влияет на настроение») сюда не попадает:
     рамки только вопросительные (links.pair, links.freq, links.count). */
  function none(raw, env) {
    const W = env.words, L = W.links;
    const said = clean(DaySpeech.repairDictation(raw, W));
    if (!said || W.appInfo.diary.test(said) || L.heavy.test(said)) return null;
    const per = periodIn(unled(said, L).text, W, env.today), sec = sectionIn(per.text, env.sections, W), text = sec.text;
    const glue = new Set([...L.glue, ...L.oneDay]);
    // Название, которым человек назвал то, чего у него нет: без служебных слов, слов о ходе шкалы и «надо», «нужно» по краям.
    const name = words => trimmed(words, x => glue.has(x) || L.should.test(x) || L.move.some(w => DaySpeech.sameWord(x, w, W.own)));
    const mine = found => found.scales.length || found.marks.length;
    const scoped = q => { if (per.period) q.period = per.period; if (per.miss) q.periodMiss = per.miss; if (per.treat) q.treat = true; if (per.obs) q.obs = true; if (sec.sk) q.sk = sec.sk; return q; };
    let m;
    if ((m = L.freq.exec(text) || L.count.exec(text))) {
      const found = find(m[1], env), who = name(found.rest);
      return !mine(found) && who ? scoped({ask:'unknown', said:who, freq:true}) : null;
    }
    // «Что было в дни с бассейном»: такой отметки нет — бот так и скажет и даст свои отметки. Слово после «с» ставим в начальную форму.
    for (const re of L.cooc) if ((m = re.exec(text))) {
      const found = find(m[1], env), who = name(found.rest);
      if (!mine(found) && who && split(who).length <= 3) return scoped({ask:'unknown', said:base(who), cooc:true});
    }
    for (const re of L.pair) if ((m = re.exec(text))) {
      const a = find(m[1], env), b = find(m[2], env), x = name(a.rest), y = name(b.rest);
      if (!mine(a) && !mine(b) && x && y) return scoped({ask:'unknown', said:[x, y]});
    }
    return null;
  }

  /* Ответ словами на кнопки бота: «про энергию» — кнопка «Энергия». Вернёт номера подходящих кнопок:
     все слова ответа, кроме немногих служебных (links.pick), должны подойти названию кнопки. Одна — это нажатие,
     несколько («завтрак» при четырёх завтраках) — бот переспросит. Лишнее слово — уже не ответ на кнопки:
     «тренировка была» идёт дальше и записывается. */
  function pick(raw, names, W) {
    const L = W.links, glue = new Set(L.pick);
    const words = split(unled(clean(DaySpeech.repairDictation(raw, W)), L).text).filter(x => !glue.has(x));
    if (!words.length) return [];
    const fits = name => { const parts = split(clean(name)).filter(x => !W.own.skip.includes(x)); return words.every(x => parts.some(p => DaySpeech.sameWord(x, p, W.own))); };
    return names.map((name, i) => fits(name) ? i : -1).filter(i => i >= 0);
  }
  return {read, none, pick, periodIn, sectionIn, find};
})();
if (typeof module !== 'undefined') module.exports = DayLinksSpeech;
