/* Day-бот · «Наблюдение» (Астамур 19.12.2026, 23:30: период с началом и концом, бот знает его).
   Завести («заведи наблюдение на месяц»), спросить («когда закончится наблюдение?», «какой день наблюдения»),
   закончить раньше и удалить. Вопрос о записях «за наблюдение» («как сон за наблюдение») — в «Связях» (day-bot/links.js, q.obs).
   Модуль раньше вопросов о «Связях» (early): иначе «Заведи период наблюдения» уходило в дневник, а «Когда закончится
   наблюдение?» — в отметки. Начало — сейчас; свои даты — листом в «Связях» (как в Sport: Неделя, Месяц, календарик).
   match — чистая функция; run идёт тем же путём, что рука (DayObs из day-obs.js), с «Отменить». — Claude · 19.12.2026 */
(function () {
  'use strict';
  const norm = s => String(s == null ? '' : s).toLowerCase().replace(/ё/g, 'е').replace(/[«»"„“”]/g, ' ').replace(/[?!.…]+$/g, '').replace(/\s+/g, ' ').trim();
  const NUMW = {один:1, одну:1, одна:1, два:2, две:2, пару:2, три:3, четыре:4, пять:5, шесть:6, семь:7, восемь:8, девять:9, десять:10};
  const OBS = '(?:новое\\s+|мое\\s+|свое\\s+)?(?:наблюдение|период\\s+наблюдения)';
  const NEW = new RegExp('^(?:(?:давай\\s+|хочу\\s+|надо\\s+|можно\\s+)?(?:заведи|заведем|завести|начни|начнем|начать|запусти|запустим|запустить|создай|создать|открой|открыть|поставь|поставить)|давай)\\s+' + OBS + '(?:\\s+(.+))?$');
  /* срок: «на неделю», «на месяц», «на 2 недели», «на десять дней», «на три месяца»; «с сегодня», «с этого момента» — начало сейчас */
  function term(rest) {
    let r = String(rest || '').replace(/(?:^|\s)(?:с\s+)?(?:сегодня|сейчас|этого\s+момента|сегодняшнего\s+дня)(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim();
    if (!r) return {term:null};
    const m = r.match(/^на\s+(?:(\d{1,3}|[а-я]+)\s+)?(день|дня|дней|неделю|недели|недель|месяц|месяца|месяцев)$/);
    if (!m) return {term:null, rest:r};
    const n = m[1] ? (/^\d+$/.test(m[1]) ? +m[1] : NUMW[m[1]]) : 1;
    if (!n || n > 365) return {term:null, rest:r};
    const unit = /^д/.test(m[2]) ? 'day' : /^н/.test(m[2]) ? 'week' : 'month';
    return {term:{n, unit}};
  }
  function match(text) {
    const q = norm(text);
    let m = q.match(NEW);
    if (m) { const t = term(m[1]); return t.rest ? {kind:'obs_new', term:null, rest:t.rest} : {kind:'obs_new', term:t.term}; }
    if (/^(?:закончи|заверши|останови|прекрати|остановить|закончить|завершить)\s+(?:мое\s+|это\s+)?наблюдение(?:\s+(?:сейчас|сегодня|раньше))?$/.test(q)) return {kind:'obs_end'};
    if (/^(?:удали|убери|удалить|убрать)\s+(?:мое\s+|это\s+)?наблюдение$/.test(q)) return {kind:'obs_del'};
    if (/^(?:когда|во сколько)\s+(?:у меня\s+)?(?:закончится|заканчивается|кончится|кончается|завершится|начнется|начинается|конец|начало)\s+(?:у меня\s+)?(?:мое\s+|моего\s+)?наблюдени[еяю]$/.test(q) ||
        /^(?:сколько\s+(?:дней\s+)?(?:осталось|прошло)|какой\s+(?:сегодня\s+)?день)\s+(?:до\s+конца\s+|до\s+начала\s+|с\s+начала\s+)?(?:у\s+)?(?:моего\s+)?наблюдени[яе]$/.test(q) ||
        /^(?:мое\s+|мои\s+)?наблюдени[ея](?:\s+(?:идет|идут))?$/.test(q) || /^(?:что|как)\s+(?:там\s+)?с\s+наблюдением$/.test(q) ||
        /^(?:какие|покажи)\s+(?:у меня\s+)?(?:мои\s+)?наблюдения$/.test(q) || /^(?:идет|есть)\s+(?:ли\s+)?(?:у меня\s+)?наблюдение$/.test(q))
      return {kind:'obs_status'};
    return null;
  }

  /* ── дальше браузер ── */
  const O = () => typeof DayObs !== 'undefined' && DayObs.put ? DayObs : null;
  const OFF = 'Наблюдения сейчас недоступны: открой последнюю версию Day.';
  const blocked = api => { if (typeof writeGuard === 'function' && writeGuard()) { api.bubble('Сейчас изменить нельзя: войди в аккаунт или открой последнюю версию приложения.'); return true; } return false; };
  const toLinks = () => { if (typeof go === 'function') go('links'); };
  function nowL() { const d = new Date(); return O().local(d); }
  function endOf(a, t) { const D = O(); if (t.unit === 'day') return D.addDays(a, t.n); if (t.unit === 'week') return D.addDays(a, 7 * t.n); let b = a; for (let i = 0; i < t.n; i++) b = D.addMonth(b); return b; }
  function start(api, t) {
    const D = O(); if (!D) { api.bubble(OFF); return; }
    if (blocked(api)) return;
    const a = nowL(), o = D.put({id:'o' + Date.now().toString(36), t:'', a, b:endOf(a, t), tz:(() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; } })()});
    const L = D.days(o).length;
    const box = api.bubble('Наблюдение началось: ' + D.span(o, true) + ', ' + L + ' ' + D.word(L, ['день', 'дня', 'дней']) + '. Всё, что отмечаешь в эти дни, войдёт в расчёт. Дни видно в «Связях».');
    api.button(box, 'Открыть «Связи»', toLinks);
    api.undoButton(box, [{undo() { D.drop(o.id); }}], 'Отменено · наблюдения нет');
  }
  function status(api) {
    const D = O(); if (!D) { api.bubble(OFF); return; }
    const today = typeof todayISO === 'function' ? todayISO() : nowL().slice(0, 10), now = nowL();
    const all = D.list(D.db()), o = D.pick(D.db(), now);
    if (!o) { ask0(api, 'Наблюдения пока нет. Завести? Начну сейчас.'); return; }
    const st = D.state(o, now), name = D.label(o), L = D.days(o).length;
    let text;
    if (st === 'soon') text = name + ' начнётся ' + D.when(o.a, true) + ' и продлится до ' + D.when(o.b, true) + '.';
    else if (st === 'done') text = name + ' закончилось ' + D.when(o.b, true) + '. Было ' + D.span(o, true) + '.';
    else { const n = D.dayNo(o, today), left = L - n; text = name + ' идёт: ' + D.span(o, true) + '. Сегодня день ' + n + ' из ' + L + (left > 0 ? ', осталось ' + left + ' ' + D.word(left, ['день', 'дня', 'дней']) : ', сегодня последний') + '.'; }
    const others = all.length - 1;
    const box = api.bubble(text + (others > 0 ? ' Всего наблюдений: ' + all.length + ', все — в «Связях».' : ''));
    api.button(box, 'Открыть «Связи»', toLinks);
  }
  function ask0(api, prompt) {
    api.ask(prompt, [
      {name:'Неделя', run:() => start(api, {n:1, unit:'week'})},
      {name:'Месяц', run:() => start(api, {n:1, unit:'month'})},
      {name:'Выбрать даты', run:() => { toLinks(); if (O()) O().open(null); api.bubble('Открыл «Новое наблюдение»: начало и конец — датой и временем.'); }}
    ]);
  }
  function finish(api, drop) {
    const D = O(); if (!D) { api.bubble(OFF); return; }
    const now = nowL(), o = D.pick(D.db(), now);
    if (!o) { api.bubble('Наблюдения нет.'); return; }
    if (blocked(api)) return;
    const name = D.label(o), was = {...o};
    if (drop) {
      D.drop(o.id);
      api.undoButton(api.bubble(name + ' удалено. Записи дней остались.'), [{undo() { D.put(was); }}], 'Отменено · наблюдение на месте');
      return;
    }
    if (D.state(o, now) !== 'on') { api.bubble(D.state(o, now) === 'soon' ? name + ' ещё не началось. Удалить его?' : name + ' уже закончилось ' + D.when(o.b, true) + '.'); return; }
    D.set(o.id, {b:now});
    api.undoButton(api.bubble(name + ' закончено сейчас: ' + D.span({a:o.a, b:now}, true) + '.'), [{undo() { D.set(o.id, {b:was.b}); }}], 'Отменено · конец как был');
  }
  const RUN = {
    obs_new(a, api) {
      if (a.term) { start(api, a.term); return; }
      ask0(api, a.rest ? 'Даты так не разобрал. На сколько завести наблюдение? Начну сейчас, свои даты — листом.' : 'На сколько завести наблюдение? Начну сейчас.');
    },
    obs_status(a, api) { status(api); },
    obs_end(a, api) { finish(api, false); },
    obs_del(a, api) { finish(api, true); }
  };
  function run(action, api) {
    const f = action && RUN[action.kind];
    if (!f) return false;
    f(action, api);
    return true;
  }
  const M = {id:'obs', early:true, match, run};
  (globalThis.DayBotMore = globalThis.DayBotMore || []).push(M);
  if (typeof module !== 'undefined') module.exports = M;
})();
