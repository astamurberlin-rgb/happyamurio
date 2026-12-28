/* Day-бот · «Наблюдение» — шкала и срок (day-obs.js). Период с началом и концом — Астамур 19.12.2026; завести за шкалой,
   спросить «до начала и с начала», продлить, календарь, вход из «кажется, X вызывает Y» — его «Да» 22.12.2026 на прототип.
   Модуль раньше вопросов о «Связях» (early): иначе «Заведи период наблюдения» уходило в дневник, а «Когда закончится
   наблюдение?» — в отметки. Вопрос о записях «за наблюдение» («как сон за наблюдение») — в «Связях» (day-bot/links.js, q.obs).
   match — чистая функция: свои шкалы, отметки и идущее наблюдение приходят в env (в браузере — из дневника); run идёт
   тем же путём, что рука (DayObs), с «Отменить». Два модуля: obs — просьбы о наблюдении, obs-pair — догадка о причине. — Claude · 22.12.2026 */
(() => {
  const norm = s => String(s == null ? '' : s).toLowerCase().replace(/ё/g, 'е').replace(/[«»"„“”(),;]/g, ' ').replace(/[?!.…]+(?= |$)/g, ' ').replace(/\s+/g, ' ').trim();
  const NUMW = {один:1, одну:1, одна:1, два:2, две:2, пару:2, три:3, четыре:4, пять:5, шесть:6, семь:7, восемь:8, девять:9, десять:10};
  const MON = ['январ', 'феврал', 'март', 'апрел', 'ма[яй]', 'июн', 'июл', 'август', 'сентябр', 'октябр', 'ноябр', 'декабр'];
  const VERB = '(?:заведи|заведем|завести|начни|начнем|начать|запусти|запустим|запустить|создай|создать|открой|открыть|поставь|поставить)';
  const NEW = new RegExp('^(?:(?:давай |хочу |надо |можно )?' + VERB + '|давай) (?:новое |мое |свое )?(?:наблюдение|период наблюдения)(?: (.+))?$');
  const WATCH = /^(?:давай |хочу |надо |можешь |можно )*(?:наблюдай|понаблюдай|понаблюдаем|понаблюдать|последи|последим|последить|следи|следить) за (.+)$/;
  /* срок в любом месте: «на две недели», «десять дней», «на месяц»; одно «день» без «на» — не срок («каждый день») */
  function term(q) {
    const m = String(q || '').match(/(?:^| )(на )?(?:(\d{1,3}|[а-я]+) )?(день|дня|дней|неделю|недели|недель|месяц|месяца|месяцев)(?= |$)/);
    if (!m) return null;
    const n = m[2] ? (/^\d/.test(m[2]) ? +m[2] : NUMW[m[2]]) : 1;
    if (!n || n > 365 || (!m[1] && !m[2])) return null;
    return {n, unit:/^д/.test(m[3]) ? 'day' : /^н/.test(m[3]) ? 'week' : 'month'};
  }
  const NOW = /(?:^| )(?:с )?(?:сегодня|сейчас|этого момента|сегодняшнего дня)(?= |$)/g;
  /* имя из нескольких слов, слова — в любой форме: «за сухостью», «за головной болью» */
  const stems = n => norm(n).split(' ').filter(w => w.length > 3).map(w => w.slice(0, Math.max(3, w.length - 2)));
  const has = (q, name) => { const L = stems(name); return L.length ? L.every(s => (' ' + q).includes(' ' + s)) : !!norm(name) && (' ' + q + ' ').includes(' ' + norm(name) + ' '); };
  const by = (q, list) => (list || []).filter(x => has(q, x.t)).sort((x, y) => y.t.length - x.t.length)[0] || null;
  const RECORDS = /(?:^| )(?:за (?:все |всё )?(?:время |период |дни )?наблюдени[яе]|во время наблюдения|в период наблюдения|с (?:самого )?начала наблюдения)(?= |$)/;
  const ALIEN = /(?:^| )(?:врач\S*|доктор\S*|больниц\S*|запиши|записать|дневник\S*|заметк\S*|у (?:друга|подруги|мужа|жены|мамы|папы|брата|сестры|сына|дочери))(?= |$)/;

  /* env: {scales:[{k,t}], running:{t}|null, any:bool} */
  function match(text, env = ctx()) {
    const q = norm(text), obs = /(?:^| )наблюдени[а-я]*(?= |$)/.test(q);
    let m = q.match(NEW);
    if (m) {
      const raw = m[1] || '', rest = raw.replace(NOW, ' ').replace(/\s+/g, ' ').trim(), t = term(rest), scale = by(rest, env.scales);
      const plain = !rest || (t && /^на (?:\S+ )?\S+$/.test(rest));
      return {kind:'obs_new', term:t, ...(plain ? {} : {rest}), ...(scale ? {scale:scale.k} : {}), q};
    }
    if (!ALIEN.test(q) && (m = q.match(WATCH))) { const scale = by(m[1], env.scales); if (scale) return {kind:'obs_new', term:term(m[1]), rest:m[1], scale:scale.k, q}; }
    if (obs && /(?:^| )календар/.test(q) && !ALIEN.test(q)) return {kind:'obs_cal'};
    if (/^(?:продли|продлить|продолжи|продолжить)(?= )/.test(q) && (obs || env.running) && /^\S+(?: (?:это |мое )?наблюдение)?(?: (?:еще )?(?:на )?(?:еще )?(?:\S+ )?(?:день|дня|дней|неделю|недели|недель|месяц|месяца|месяцев))?$/.test(q)) return {kind:'obs_more', term:term(q)};
    if (/^(?:закончи|заверши|останови|прекрати|остановить|закончить|завершить) (?:мое |это )?наблюдение(?: (?:сейчас|сегодня|раньше))?$/.test(q)) return {kind:'obs_end'};
    if (/^(?:удали|убери|удалить|убрать) (?:мое |это )?наблюдение$/.test(q)) return {kind:'obs_del'};
    if (/^(?:когда|во сколько) (?:у меня )?(?:закончится|заканчивается|кончится|кончается|завершится|начнется|начинается|конец|начало) (?:у меня )?(?:мое |моего )?наблюдени[еяю]$/.test(q) ||
        /^(?:сколько (?:дней )?(?:осталось|прошло)|какой (?:сегодня )?день) (?:до конца |до начала |с начала )?(?:у )?(?:моего )?наблюдени[яе]$/.test(q)) return {kind:'obs_status', when:true};
    if (/^(?:мое |мои )?наблюдени[ея](?: (?:идет|идут))?$/.test(q) || /^(?:что|как) (?:там )?с наблюдением$/.test(q) || /^(?:как|что) (?:там |идет |у меня )*наблюдение$/.test(q) ||
        /^(?:какие|какое|покажи) (?:у меня )?(?:мое |мои )?наблюдени[ея]$/.test(q) || /^(?:идет|есть) (?:ли )?(?:у меня )?наблюдение$/.test(q)) return {kind:'obs_status'};
    if (env.running && !RECORDS.test(q) && /^(?:ну )?(?:как |это |оно |мне |есть ли |ли )*(?:помог\S*|подейств\S*|сработал\S*|толк)(?: (?:ли|это|мне|от|наблюдени\S*))*$/.test(q)) return {kind:'obs_judge'};
    return null;
  }

  /* «Кажется, X вызывает Y» о своих шкалах и отметках, про которые общей справки нет (с ней отвечает relate в chat.js):
     показать связи или начать наблюдение (Астамур 22.12.2026: «если человека
     взаимосвязи просит понять, то мы можем общие данные дать, но как раз помочь ему либо посмотреть связи, либо создать наблюдение»).
     env: scales — шкалы человека, more — готовые шкалы Day, которых у него нет, marks:[{id,name}], words — слова шкал */
  const CAUSE = /(?:^| )(?:вызыва\S*|влия\S*|усилива\S*|провоцир\S*|завис\S*|связан\S*)(?= |$)/, FROM = /(?:^| )(?:из-за|от)(?= |$)/;
  const GUESS = /(?:^| )(?:кажется|похоже|подозреваю|думаю|стоит ли|хочу понять|как понять)(?= |$)/;
  const first = n => { const w = norm(n).split(' ')[0]; return w.length > 4 ? w.slice(0, Math.max(4, w.length - 2)) : w.replace(/[аеиоуыюя]$/, ''); };
  function pair(text, env = ctx()) {
    const q = norm(text), asks = /\?/.test(String(text));
    if (ALIEN.test(q) || !(CAUSE.test(q) || (asks && FROM.test(q)))) return null;
    const said = m => has(q, m.t) || ((env.words || {})[m.k] || []).some(f => (' ' + q + ' ').includes(' ' + norm(f) + ' '));
    const fresh = {}; let m = (env.scales || []).filter(x => has(q, x.t))[0] || (env.scales || []).filter(said)[0];
    if (!m) { m = (env.more || []).filter(said)[0]; if (m) fresh.m = m; }
    if (!m) return null;
    const L = (env.marks || []).filter(x => norm(x.name) !== norm(m.t));
    const x = L.filter(v => has(q, v.name))[0] || L.filter(v => first(v.name).length > 2 && (' ' + q).includes(' ' + first(v.name)))[0];
    let fid = x && x.id, name = x && x.name;
    if (!x) {
      const g = q.match(/влия\S* ли ((?:[а-я]+(?:ая|ое|ый|ий|ые) )?[а-я]+) на /) || q.match(/((?:[а-я]+(?:ая|ое|ый|ий|ые) )?[а-я]+) (?:вызыва|влия|усилива|провоцир)/);
      if (!g || /(?:^| )(?:это|он|она|оно|они|что|меня|мне|не|кто|и|как|так|все|сильно|тоже|похоже|кажется)$/.test(g[1])) return null;
      name = g[1][0].toUpperCase() + g[1].slice(1); fresh.tag = name; fid = 't:' + name;
    }
    return {kind:'pair', mk:m.k, m, fid, name, fresh, both:!fresh.m && !fresh.tag, guess:GUESS.test(q), asks};
  }
  /* вместо ответа «Связей» — только когда человек сам строит догадку или чего-то из пары у него нет */
  const matchPair = (text, env = ctx()) => { const p = pair(text, env); return p && (p.guess || (!p.both && p.asks)) ? p : null; };

  /* ── дальше браузер ── */
  const O = () => typeof DayObs !== 'undefined' && DayObs.put ? DayObs : null;
  function ctx() {
    const D = O(); if (!D || typeof DB === 'undefined') return {scales:[], running:null, marks:[], more:[]};
    let marks = null;
    return {scales:DB.metrics, running:D.list(DB).filter(o => D.st(o) === 'on').pop() || null, get marks() { return marks || (marks = D.links().marks()); },
      get more() { try { return JSON.parse(DB_DEFAULTS).metrics.filter(x => !DB.metrics.some(y => y.k === x.k || norm(y.t) === norm(x.t))); } catch (e) { return []; } },
      words:(globalThis.DayScaleWords || {}).metrics || (typeof DayScaleWords !== 'undefined' ? DayScaleWords.metrics : {})};
  }
  const OFF = 'Наблюдения сейчас недоступны: открой последнюю версию Day.';
  const blocked = api => { if (typeof writeGuard === 'function' && writeGuard()) { api.bubble('Сейчас изменить нельзя: войди в аккаунт или открой последнюю версию приложения.'); return true; } return false; };
  /* о каком речь: идущее (сначала то, что следит за шкалой), иначе последнее законченное, иначе ближайшее */
  const cur = () => { const D = O(), L = D.list(D.db()), on = L.filter(o => D.st(o) === 'on'); return on.filter(o => o.mk).pop() || on.pop() || L.filter(o => D.st(o) === 'done').pop() || L[0]; };
  /* меняем срок или удаляем, а подходит несколько — спрашиваем */
  const ASK = {obs_end:'Какое закончить?', obs_more:'Какое продлить?', obs_del:'Какое удалить?'};
  const several = kind => { const D = O(); return ASK[kind] ? D.list(D.db()).filter(o => kind === 'obs_del' || D.st(o) === 'on').reverse().slice(0, 4) : []; };
  function till(a, t) {
    const D = O(); t = t || {n:1, unit:'month'};
    if (t.unit === 'day') return D.plus(a, t.n - 1);
    if (t.unit === 'week') return D.plus(a, 7 * t.n - 1);
    let x = a + 'T00:00'; for (let i = 0; i < t.n; i++) x = D.addMonth(x);
    return D.plus(x.slice(0, 10), -1);
  }
  /* «с 1 декабря», «с завтра», «с 1 по 31 января», «до 5 января». Год — ближайший к сегодня */
  function dates(q) {
    const D = O(), t0 = todayISO(), p = n => String(n).padStart(2, '0');
    const at = (d, w) => { const i = MON.findIndex(x => new RegExp('^' + x).test(w)); if (i < 0 || +d < 1 || +d > 31) return null;
      const y = +t0.slice(0, 4), L = [y - 1, y, y + 1].map(v => v + '-' + p(i + 1) + '-' + p(d)); return L.sort((x, z) => Math.abs(D.diff(t0, x)) - Math.abs(D.diff(t0, z)))[0]; };
    const e = q.match(/(?:^| )(?:по|до) (\d{1,2}) ([а-я]+)/), b = e && at(e[1], e[2]), s = q.match(/(?:^| )с (\d{1,2})(?: ([а-я]+))?/);
    let a = s ? at(s[1], s[2] && s[2] !== 'по' && s[2] !== 'до' ? s[2] : e ? e[2] : '') : /(?:^| )с завтра/.test(q) ? D.plus(t0, 1) : /(?:^| )со? вчера/.test(q) ? D.plus(t0, -1) : null;
    return {a, b};
  }
  const N = p => p.hit + ' из ' + O().dword2(p.n), say = p => (p.k == null ? 'по-разному, «' + p.often + '» ' : '«' + p.w + '», ') + N(p);
  const phrase = k => !k.after.n ? 'записей пока нет' : k.before.n < 3 ? say(k.after) : 'до начала ' + say(k.before) + '. С начала ' + say(k.after);
  const line = k => { const s = DB.sections.find(x => x.k === k.s.sk); return k.m.t + (s && s.w ? ' ' + s.w : '') + ': '; };
  const same = (mk, fid) => { const D = O(); return D.list(D.db()).filter(o => D.st(o) !== 'done' && o.mk === mk && (fid ? D.fidsOf(o).includes(fid) : !D.fidsOf(o).length))[0]; };
  function make(api, mk, a) {
    const D = O(); if (blocked(api)) return;
    const scale = DB.metrics.find(m => m.k === mk), q = (a.rest || '').replace(/\s+/g, ' '), when = dates(q), t0 = todayISO();
    const own2 = /(?:^| )(?:свои\S*|отдельн\S*) раздел/.test(q), free = q.match(/(?:^| )без ([а-я]+)/), marks = D.links().marks().filter(m => norm(m.name) !== norm(scale.t));
    const mark = marks.filter(m => has(q, m.name) || (free && stems(m.name)[0] && free[1].startsWith(stems(m.name)[0].slice(0, 5))))[0];
    const twin = same(mk, mark && mark.id);
    if (twin) { api.button(api.bubble('Такое наблюдение уже есть: «' + D.nameOf(twin) + '», ' + D.low(D.stateLine(twin)) + '.'), 'Открыть', () => D.view(twin.id)); return; }
    const f = Object.assign(D.draft(null), {mk, fids:mark ? [mark.id] : [], mode:own2 ? 'own' : 'over', a:when.a || t0, t:free && mark ? 'Без ' + free[1] : ''});
    const S = D.scopes(D.links(), mk).filter(s => !D.isOwn(s.sk)); if (S.length) f.sk = S[0].sk;
    f.b = when.b && when.b >= f.a ? when.b : till(f.a, a.term);
    const o = D.put(D.rec(f)), k = f.a < t0 && !own2 ? D.look(o) : null;
    const box = api.bubble('Наблюдение «' + D.nameOf(o) + '», ' + D.spanText(f.a, f.b) + '.' + (k && k.after.n ? ' Записи с ' + D.dl(f.a) + ' уже есть. ' + line(k) + phrase(k) + '.' :
      f.a > t0 ? '' : own2 ? ' Свой раздел уже на главной.' : ' Отмечай как обычно, остальное соберу.'));
    api.button(box, 'Открыть', () => D.view(o.id)); api.button(box, 'Изменить', () => D.open(o.id));
    api.undoButton(box, [{undo() { D.drop(o.id); }}], 'Отменено, наблюдения нет');
  }
  function which(api, prompt, a) {
    const D = O(), S = DB.metrics.filter(m => D.scopes(D.links(), m.k).length).slice(0, 5);
    if (!S.length) { api.bubble('Наблюдение идёт за шкалой, а шкал в разделах дня пока нет. Добавь шкалу, и начнём.'); return; }
    api.ask(prompt, S.map(m => ({name:m.t, run:() => make(api, m.k, a)})));
  }
  const RUN = {
    obs_new(a, api) { if (a.scale) make(api, a.scale, a); else which(api, 'За какой шкалой следить?', a); },
    obs_cal() { O().calTo(); go('trends'); DayMeasurements.show(1); },
    obs_status(a, api, o) {
      const D = O(); if (!o) { which(api, 'Наблюдения пока нет. Начать на месяц? Выбери шкалу.', {term:null}); return; }
      const B = D.bounds(o), s = D.st(o), k = s === 'soon' ? null : D.look(o), left = D.diff(todayISO(), B.to), more = D.list(D.db()).length - 1;
      const text = '«' + D.nameOf(o) + '»: ' + (s === 'on' ? 'день ' + (B.n - left) + ' из ' + B.n + (left ? ', осталось ' + D.dword(left) + ', до ' + D.dl(B.to) : ', сегодня последний') : s === 'soon' ? 'начнётся ' + D.dl(B.from) + ', до ' + D.dl(B.to) : 'срок закончился ' + D.dl(B.to)) + '.' +
        (a.when || !k ? '' : ' ' + line(k) + phrase(k) + '.');
      const box = api.bubble(text); api.button(box, 'Открыть', () => D.view(o.id));
      if (more > 0) api.button(box, 'Все наблюдения', () => { if (typeof go === 'function') go('links'); });
    },
    obs_judge(a, api, o) {
      const D = O(), k = o && D.look(o); if (!k) { RUN.obs_status(a, api, o); return; }
      api.button(api.bubble('Помогает или мешает, сказать не могу: чужая оценка подходит не всем и не всегда. Вот что в записях. ' + line(k) + phrase(k) + '.'), 'Открыть', () => D.view(o.id));
    },
    obs_end(a, api, o) {
      const D = O(); if (!o) { api.bubble('Наблюдения нет.'); return; }
      if (D.st(o) !== 'on') { api.bubble('«' + D.nameOf(o) + '» ' + (D.st(o) === 'soon' ? 'ещё не началось.' : 'уже закончилось ' + D.dl(D.bounds(o).to) + '.')); return; }
      shift(api, o, todayISO(), 'Наблюдение «' + D.nameOf(o) + '» закончено сегодня.', 'Открыть итог');
    },
    obs_more(a, api, o) {
      const D = O(); if (!o) { api.bubble('Наблюдения нет.'); return; }
      const to = till(D.plus(D.bounds(o).to, 1), a.term);
      shift(api, o, to, '«' + D.nameOf(o) + '» теперь до ' + D.dl(to) + '.');
    },
    obs_del(a, api, o) {
      const D = O(); if (!o) { api.bubble('Наблюдения нет.'); return; }
      if (blocked(api)) return; const was = {...o}; D.drop(o.id);
      api.undoButton(api.bubble('Наблюдение «' + D.nameOf(was) + '» удалено. Записи дней остались.'), [{undo() { D.put(was); }}], 'Отменено, наблюдение на месте');
    }
  };
  function shift(api, o, to, text, open) {
    if (blocked(api)) return; const D = O(), was = {b:o.b, seen:o.seen || 0};
    D.set(o.id, {b:D.plus(to, 1) + 'T00:00', seen:0}); const box = api.bubble(text);
    if (open) api.button(box, open, () => D.view(o.id));
    api.undoButton(box, [{undo() { D.set(o.id, was); }}], 'Отменено, срок прежний');
  }
  function run(action, api) {
    const f = action && RUN[action.kind]; if (!f) return false;
    if (!O()) { api.bubble(OFF); return true; }
    const L = several(action.kind);
    if (L.length > 1) api.ask(ASK[action.kind], L.map(o => ({name:O().nameOf(o), run:() => f(action, api, o)})));
    else f(action, api, L[0] || cur());
    return true;
  }

  /* кнопка «Начать наблюдение»: форма уже заполнена. fresh — чего у человека нет: {m} шкала, {tag} или {tap} отметка;
     заводится только по «Начать» в форме. Такое наблюдение уже есть — «Открыть наблюдение» */
  function option({mk, fids = [], scales = [], fresh = null, sk = null}) {
    const live = () => { const D = O(); return D && D.list(D.db()).filter(o => D.st(o) !== 'done' && o.mk === mk && fids.some(f => D.fidsOf(o).includes(f)))[0]; };
    return {name:live() ? 'Открыть наблюдение' : 'Начать наблюдение', run() {
      if (!O()) { if (typeof toast === 'function') toast(OFF); return; }
      const o = live(); if (o) { O().view(o.id); return; }
      O().open(null, Object.assign({mk, fids:fids.slice(), scales:scales.slice(), fresh:fresh && (fresh.m || fresh.tag || fresh.tap) ? {...fresh} : null, mode:fresh && fresh.m ? 'own' : 'over'}, sk && sk !== 'day' ? {sk} : {}));
    }};
  }
  function offer(p, api) {
    if (!O()) return false;
    const S = '«' + p.m.t + '»', X = '«' + p.name + '»', D = O(), going = p.both && D.list(D.db()).some(o => D.st(o) !== 'done' && o.mk === p.mk && D.fidsOf(o).includes(p.fid));
    const box = api.bubble(p.both ? 'У тебя есть отметка ' + X + ' и шкала ' + S + '. Могу показать, как менялась шкала, или ' + (going ? 'открыть наблюдение, оно уже есть.' : 'начать наблюдение.')
      : p.fresh.m && p.fresh.tag ? 'Отметки ' + X + ' и шкалы ' + S + ' у тебя пока нет. Могу завести их и начать наблюдение.'
      : p.fresh.m ? 'Отметка ' + X + ' у тебя есть, шкалы ' + S + ' пока нет. Могу завести её и начать наблюдение.'
      : 'Шкала ' + S + ' у тебя есть, отметки ' + X + ' пока нет. Могу завести её и начать наблюдение.');
    if (p.both) api.button(box, 'Показать связи', () => api.submit('Влияет ли «' + p.name + '» на «' + p.m.t + '»?'));
    const x = option({mk:p.mk, fids:[p.fid], fresh:p.fresh}); api.button(box, x.name, x.run); return true;
  }
  const distress = text => typeof DayScaleWords !== 'undefined' && DayScaleWords.inDistress && DayScaleWords.inDistress(text);
  /* чат зовёт сам: в ответе relate (общая справка о «X вызывает Y», chat.js) и под ответом «Связей» о паре */
  globalThis.DayObsOption = option;
  globalThis.DayObsPair = (c, add) => { if (O() && c && c.kind === 'pair' && c.fid && c.mk) { const x = option({mk:c.mk, fids:[c.fid], sk:c.sk}); add(x.name, x.run); } };
  const M = {id:'obs', early:true, match, run, pair, matchPair};
  (globalThis.DayBotMore = globalThis.DayBotMore || []).push(M, {id:'obs-pair', early:true, match:text => distress(text) ? null : matchPair(text), run:offer});
  if (typeof module !== 'undefined') module.exports = M;
})();
