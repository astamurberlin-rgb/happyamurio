/* Day-бот · вопросы о своих записях и дневной сон другими словами (проба живыми фразами 01.01.2027, Пр27 и Пр29).
   «Во сколько я обычно ложусь», «в какие дни я ложился после полуночи», «когда я лёг позже всего», «я в выходные дольше сплю?» —
   считаем по ночам из дневника, те же ночи, что у «сколько я сплю в среднем». Только факты: ни «поздно», ни «хорошо».
   «Как тревога связана со сном», «в дни прогулок тревога ниже?», «сколько дней подряд я умываюсь», «прикорнул на часок» —
   та же просьба словами, которые бот уже понимает. match — чистая функция. — Claude · 01.01.2027 */
(() => {
  const norm = s => String(s == null ? '' : s).toLowerCase().replace(/ё/g, 'е').replace(/[«»"„“”(),;]/g, ' ').replace(/[?!.…]+(?= |$)/g, ' ').replace(/\s+/g, ' ').trim();
  const LEAD = '^(?:(?:а|и|ну|скажи|покажи|напомни|подскажи|посмотри) )*';
  const SPAN = '(?: ((?:за|на|в) (?:(?:эту|эт[ао][йм]|этот|последн\\S+|прошл\\S+|весь|всю) )?(?:недел[юе]|месяц[е]?|год[у]?)))?';
  const FILL = '(?: (?:я|у меня|обычно|в среднем|чаще всего|как правило))*';
  const BED = '(?:ложусь(?: спать)?|засыпаю|отбой)', WAKE = '(?:встаю|просыпаюсь|поднимаюсь)', DOWN = '(?:лег(?:ла)?|ложил(?:ся|ась)|заснул[аи]?|засыпал[аи]?|уснул[аи]?)(?: спать)?';
  const USUAL = new RegExp(LEAD + '(?:во сколько|когда|в каком часу)' + FILL + ' (?:(' + BED + ')|(' + WAKE + '))' + FILL + SPAN + '$');
  const BED_NOUN = new RegExp(LEAD + '(?:мой |средний |среднее время )*(?:отбой|отбоя)' + SPAN + '$');
  const LATE = new RegExp(LEAD + '(?:в какие (?:дни|ночи)|по каким дням|когда|сколько раз|часто ли)' + FILL + ' ' + DOWN + ' (?:после|позже) (полуночи|двенадцати|12|часа|двух|трех|[123])(?: (?:часов|ночи))*' + SPAN + '$');
  const MOST = new RegExp(LEAD + '(?:когда|в какой день)' + FILL + ' ' + DOWN + ' (позже|раньше) всего' + SPAN + '$');
  const WEEKEND = new RegExp(LEAD + '(?:правда(?: ли)? )?(?:что )?(?:(?:я|у меня) )?(?:(?:по|в) (?:выходны[ем]|выходным) (?:(?:я|сон|ли) )*(?:(?:больше|дольше|меньше) )?(?:ли )?(?:я )?(?:сплю|сон|дольше|больше|меньше)|(?:больше|дольше|меньше|сколько)(?: ли)?(?: я)? сплю (?:по|в) (?:выходные|выходным)|сколько(?: я)? (?:по|в) (?:выходные|выходным) сплю)' + SPAN + '$');
  const SIT = new RegExp(LEAD + '(?:часто ли|как часто|сколько раз|в какие дни)' + FILL + ' (?:(?:сижу|сидел[аи]?|засиживаюсь|засиживал(?:ся|ась)|ложусь|не сплю|не спал[аи]?) )(?:за полночь|до ночи|после полуночи)' + SPAN + '$');
  const MOST_NOUN = new RegExp(LEAD + '(?:мой )?сам(?:ый|ое) (поздн|ранн)(?:ий|ее) (?:отбой|время отбоя)' + SPAN + '$');
  const MORE_OFF = new RegExp(LEAD + '(?:сплю|сплю ли|больше ли сплю)(?: ли)? я(?: ли)? (?:больше|дольше|меньше) (?:по|в) (?:выходные|выходным)' + SPAN + '$');
  const HOUR = {полуночи:0, двенадцати:0, 12:0, часа:60, 1:60, двух:120, 2:120, трех:180, 3:180};
  const CASE = {сна:'сон', сном:'сон', сне:'сон', сну:'сон'}, word = w => CASE[w] || w;
  const TIED = new RegExp(LEAD + 'как(?: у меня)? (\\S+(?: \\S+)?) связан[аоы]?(?: у меня)? со? (\\S+(?: \\S+)?)$');
  const BOTH = new RegExp(LEAD + '(?:как(?: у меня)? связан[аоы]?(?: у меня)?|есть ли (?:у меня )?связь между|связь(?: между)?) (\\S+) и (\\S+)$');
  const DAYS = new RegExp(LEAD + '(?:у меня )?(?:в|по) дн(?:и|ям|ях)(?: с| со)? (\\S+) (\\S+) (?:(?:у меня|обычно|бывает) )*(?:ниже|выше|меньше|больше|лучше|хуже)$');
  const ROW = new RegExp(LEAD + '(?:сколько дней|который день|какой день) подряд (?:я )?(\\S+(?:ю|у|юсь|усь|аю|яю))$');
  const NAP = /^((?:(?:я|сегодня|вчера|днем|немного|чуть|еще) )*)(прикорнул|подремал|вздремнул|задремал|дремал|покемарил|прилег|поспал)(а|ла)?(?= )(.*)$/;
  const SPOT = / (?:(?:в|на|за|у|под) (?:метро|автобусе|поезде|электричке|маршрутке|трамвае|машине|такси|самолете|дороге|работе|диване|кресле|гамаке|пляже|даче|телевизор(?:ом|а)?|кино|лекции|паре|сериал)|(?:после|до|перед) (?:обед[аом]+|работ[ыой]+|тренировк[иой]+|ужин[аом]+|учеб[ыой]+)|днем|где-то|примерно|около)(?= |$)/g;
  const NUM = 'пять|десять|пятнадцать|двадцать|двадцать пять|тридцать|сорок|пятьдесят|два|три|\\d{1,3}';

  function nap(q) {
    const m = NAP.exec(q);
    if (!m || /(?:^| )(?:не|завтра|хочу|сын|дочь|муж|жена|мама|папа|кот)(?= |$)/.test(q)) return null;
    const rest = m[4].replace(SPOT, '').replace(SPOT, '').replace(/^ на(?= )/, '').trim()
      .replace(new RegExp('^(минут|часа|часов) (' + NUM + ')$'), '$2 $1').replace(/^(?:часок|часик)(?: другой)?$/, 'час').replace(/^полчасика$/, 'полчаса');
    if (!new RegExp('^(?:час|полчаса|полтора часа|час с половиной|(?:' + NUM + ') (?:минут[ыу]?|часа))$').test(rest)) return null;
    const say = (/(?:^| )вчера /.test(m[1]) ? 'вчера ' : '') + 'подремал ' + rest;
    return say === q ? null : {kind:'as', text:say};
  }
  function match(text) {
    const q = norm(text);
    let m = USUAL.exec(q);
    if (m) return {kind:'bed_usual', wake:!!m[2], when:m[3] || ''};
    if ((m = BED_NOUN.exec(q)) && m[1]) return {kind:'bed_usual', wake:false, when:m[1]};
    if ((m = LATE.exec(q))) return {kind:'bed_late', after:HOUR[m[1]], when:m[2] || ''};
    if ((m = MOST.exec(q))) return {kind:'bed_most', late:m[1] === 'позже', when:m[2] || ''};
    if ((m = SIT.exec(q))) return {kind:'bed_late', after:0, when:m[1] || ''};
    if ((m = MOST_NOUN.exec(q))) return {kind:'bed_most', late:m[1] === 'поздн', when:m[2] || ''};
    if ((m = MORE_OFF.exec(q) || WEEKEND.exec(q))) return {kind:'sleep_weekend', when:m[1] || ''};
    if ((m = TIED.exec(q) || null)) return {kind:'as', text:'как ' + word(m[2]) + ' влияет на ' + word(m[1])};
    if ((m = BOTH.exec(q))) return {kind:'as', text:'как ' + word(m[1]) + ' влияет на ' + word(m[2])};
    if ((m = DAYS.exec(q))) return {kind:'as', text:'как ' + word(m[1]) + ' влияет на ' + word(m[2])};
    if ((m = ROW.exec(q))) return {kind:'as', text:'как часто я ' + m[1]};
    return nap(q);
  }

  const mins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const late = t => (mins(t) + 720) % 1440 - 720;   // минуты от полуночи: 23:40 — минус 20, 00:30 — плюс 30
  const clock = n => { const x = (Math.round(n) + 1440) % 1440; return String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0'); };
  const plural = n => n % 10 === 1 && n % 100 !== 11 ? 'ночь' : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? 'ночи' : 'ночей';
  // «в среднем» для подъёма считаем от полуночи вперёд, для отбоя — в обе стороны от неё
  function run(a, api) {
    if (a.kind === 'as') { api.submit(a.text); return; }
    const when = a.when.replace(/^в месяце$/, 'за месяц').replace(/год(?:у)?$/, 'год') || 'за месяц', p = api.period ? api.period(when) : null;
    const to = p ? p.to : todayISO(), from = p ? p.from : isoAdd(to, -29), all = [];
    for (let d = from; d <= to; d = isoAdd(d, 1)) { const c = slOf(d); if (c && c.asl) all.push({d, b:c.b, w:c.w, min:c.asl}); }
    const span = ruDate(from) + ' – ' + ruDate(to), say = text => { api.bubble(text); };
    if (a.kind === 'sleep_weekend') {
      const off = x => [0, 6].includes(new Date(x.d + 'T12:00').getDay()), mean = L => durRu(Math.round(L.reduce((s, x) => s + x.min, 0) / L.length)), A = all.filter(off), B = all.filter(x => !off(x));
      return say('Сон, ' + span + '. Подъём в субботу и воскресенье: ' + (A.length ? 'в среднем ' + mean(A) + ', ночей ' + A.length : 'ночей нет') + '. В остальные дни: ' + (B.length ? 'в среднем ' + mean(B) + ', ночей ' + B.length : 'ночей нет') + '.');
    }
    const L = all.filter(x => a.wake ? x.w : x.b), name = a.wake ? 'Подъём' : 'Отбой';
    if (!L.length) return say((a.wake ? 'Времени подъёма' : 'Времени отбоя') + ' за ' + span + ' в записях нет. Скажи, например, «лёг в час, встал в восемь», и запишу.');
    if (a.kind === 'bed_usual') return say(name + ', ' + span + ': в среднем ' + clock(L.reduce((s, x) => s + (a.wake ? mins(x.w) : late(x.b)), 0) / L.length) + '. Ночей в записях: ' + L.length + '.');
    if (a.kind === 'bed_most') {
      const best = L.reduce((x, y) => (a.late ? late(y.b) > late(x.b) : late(y.b) < late(x.b)) ? y : x);
      return say('Отбой ' + (a.late ? 'позже' : 'раньше') + ' всего, ' + span + ': ' + best.b + ', ночь на ' + ruDate(best.d) + '. Ночей в записях: ' + L.length + '.');
    }
    const hit = L.filter(x => late(x.b) >= a.after && late(x.b) < 720), at = a.after ? 'Отбой в ' + clock(a.after) + ' и позже' : 'Отбой после полуночи', some = hit.slice(-7).reverse();
    say(at + ', ' + span + ': ' + hit.length + ' ' + plural(hit.length) + ' из ' + L.length + '.' + (hit.length ? '\n' + some.map(x => 'Ночь на ' + ruDate(x.d) + ' — ' + x.b).join('\n') + (hit.length > some.length ? '\nИ ещё ' + (hit.length - some.length) + '.' : '') : ''));
  }
  const M = {id:'asks', early:true, match, run};
  (globalThis.DayBotMore = globalThis.DayBotMore || []).push(M);
  if (typeof module !== 'undefined') module.exports = M;
})();
