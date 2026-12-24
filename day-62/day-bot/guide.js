/* Чат показывает дорогу (Астамур, 23.12.2026: «показать — открывает разделы дня и так далее, говорит: нажми туда-то, туда-то.
   Он может и сам настроить, может и показать»). Спрашивает и отвечает бот (chat.js), карта мест — more-where.js, свёрнутый чат — low.js.

   Дорога — список шагов. Шаг открывает страницу под свёрнутым чатом, говорит одну фразу, обводит место кольцом и ждёт, пока
   человек сделает сам. Ушёл на другую страницу — бот предлагает вернуться. Данные дорога сама не меняет: название, время и
   новый раздел ставят те же команды, что и словами (more-d3.js), с той же кнопкой «Отменить». — Claude · 23.12.2026 */
(() => {
  'use strict';
  const low = window.DayChatLow, app = document.querySelector('.app'), chat = document.getElementById('day-chat');
  if (!low || !app || !chat) return;
  const talk = window.DayScaleChat.talk, field = chat.querySelector('textarea'), dock = document.querySelector('.dock');
  const one = (sel, root) => (root || document).querySelector(sel);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const norm = s => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[«»"„“”!.,?]/g, ' ').replace(/\s+/g, ' ').trim();

  /* ═════ Кольцо «нажми сюда» ═════ */
  const ring = document.createElement('div'); ring.className = 'dcg-ring'; ring.setAttribute('aria-hidden', 'true'); app.append(ring);
  let aim = null, frame = 0;
  /* pad — воздух вокруг места: {x, t, b}; also — подписи, которые обводятся вместе с ним */
  function point(get, pad) {
    aim = get ? Object.assign({get, x:5, t:5, b:5}, pad) : null;
    cancelAnimationFrame(frame);
    if (aim) follow(); else ring.classList.remove('on');
  }
  function boxOf(el) {
    const r = el.getBoundingClientRect(); if (!aim.also) return r;
    let {left, top, right, bottom} = r;
    for (const x of el.querySelectorAll(aim.also)) {
      const q = x.getBoundingClientRect(); if (!q.width || getComputedStyle(x).visibility === 'hidden') continue;
      left = Math.min(left, q.left); top = Math.min(top, q.top); right = Math.max(right, q.right); bottom = Math.max(bottom, q.bottom);
    }
    return {left, top, right, bottom, width:right - left, height:bottom - top};
  }
  /* Кольцо держится места, пока страницу листают; место ушло под чат или открылось окно — кольца нет */
  function follow() {
    if (!aim) return;
    const el = aim.get(), r = el && boxOf(el), tab = !!el && dock.contains(el), host = tab ? document.body : app;
    if (ring.parentNode !== host) host.append(ring);
    const o = tab ? {left:0, top:0} : app.getBoundingClientRect(), floor = tab ? innerHeight : low.floor();
    const seen = low.on() && r && r.width > 0 && r.top + r.height * .6 < floor && r.bottom > 20 && !one('#happy-screens dialog[open],.icLayer.on');
    if (seen) {
      const w = r.width + aim.x * 2, h = r.height + aim.t + aim.b, round = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 12, st = ring.style;
      st.transform = 'translate(' + (r.left - o.left - aim.x) + 'px,' + (r.top - o.top - aim.t) + 'px)';
      st.width = w + 'px'; st.height = h + 'px'; st.borderRadius = Math.min(Math.max(round + aim.t, 14), h / 2) + 'px';
      st.setProperty('--ring-x', (1 + 18 / w).toFixed(3)); st.setProperty('--ring-y', (1 + 18 / h).toFixed(3));
    }
    ring.classList.toggle('on', !!seen);
    frame = requestAnimationFrame(follow);
  }
  /* Место прокручивается в видимую часть над чатом */
  function bring(el, ms = 480) {
    const page = el && el.closest('.screen'); if (!page || !low.on()) return;
    const r = el.getBoundingClientRect(), top = app.getBoundingClientRect().top + 54, floor = low.floor();
    if (r.top >= top && r.bottom <= floor - 40) return;
    const from = page.scrollTop, to = clamp(from + r.top + r.height / 2 - (top + (floor - top) * .5), 0, page.scrollHeight - page.clientHeight);
    if (calm() || Math.abs(to - from) < 2) { page.scrollTop = to; return; }
    const t0 = performance.now(), id = bring.id = {};
    (function step(now) {
      if (bring.id !== id) return;
      const t = clamp((now - t0) / ms, 0, 1); page.scrollTop = from + (to - from) * (t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
      if (t < 1) requestAnimationFrame(step);
    })(t0);
  }
  for (const e of ['touchstart', 'wheel']) app.addEventListener(e, () => { bring.id = null; }, {passive:true});   // человек листает сам
  low.onfit(() => { const el = aim && aim.get(); if (el) bring(el, 320); });

  /* ═════ Разделы ═════ */
  const clock = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const secBy = k => (DB.sections || []).find(s => s.k === k), rowOf = k => DayPeriods.rows().find(r => r.s.k === k);
  const own = () => DayPeriods.rows().filter(r => !r.lock && typeof r.a === 'number');
  const taken = name => (DB.sections || []).some(s => norm(s.t) === norm(name));
  const row = (k, sel) => one('#dayPeriods .dp-row[data-k="' + k + '"]' + (sel ? ' ' + sel : ''));
  const STRIP = {x:6, t:5, b:3, also:'.dp-hd>span'};   // полоска времени — вместе с подписями
  const NAMES = ['Учёба', 'Работа'], TIMES = ['С 10 до 18', 'С 9 до 13'];
  const d3 = () => (globalThis.DayBotMore || []).find(m => m.id === 'd3');
  /* «с 10 до 18», «10:30–12», «с 10 утра до 6 вечера»; «с 10 до 6» — до шести вечера */
  function hours(text) {
    const t = norm(text.replace(/[.](?=\d\d)/g, ':').replace(/,/g, ' ')).replace(/(\d{1,2})(:\d\d)?\s*(?:ч\S*\s*)?(утра|дня|вечера|ночи)/g, (_, h, m, part) => (+h < 12 && /дня|вечера/.test(part) ? +h + 12 : +h) + (m || ''));
    const m = t.match(/^(?:(?:поставь|пусть будет|время|давай|сделай)\s+)*(?:с|со)?\s*(\d{1,2})(?::(\d\d))?\s*(?:ч\S*\s*)?(?:до|по|-|–|—)\s*(\d{1,2})(?::(\d\d))?(?:\s*ч\S*)?$/);
    if (!m) return null;
    const from = +m[1] * 60 + (+m[2] || 0); let to = +m[3] * 60 + (+m[4] || 0);
    if (to <= from && to < 720 && to + 720 > from) to += 720;
    if ((+m[2] || 0) > 59 || (+m[4] || 0) > 59 || from > 1439 || to > 1440 || to <= from) return {bad:true};
    return {from, to};
  }
  const badTime = () => { talk.bubble('Такое время не поставить. Напиши, например: «с 10 до 18».'); return true; };
  /* Название — короткий ответ; просьба или вопрос названием не становятся */
  function title(text) {
    const t = String(text).trim();
    if (/\?$/.test(t) || /^(?:запиши|отметь|открой|покажи|удали|убери|отмени|верни|перенеси|добавь|заведи|создай|как|где|что|почему|сколько)(?:\s|$)/i.test(t)) return '';
    if ((globalThis.DayBotMore || []).some(m => { try { return m.match(t); } catch (e) { return false; } })) return '';   // это просьба, на неё есть своё умение
    const name = t.replace(/[«»".!]/g, '').replace(/^\s*(?:назови|название|пусть будет|пусть|раздел)\s+(?:его\s+|раздел\s+)?/i, '').trim().slice(0, 40);
    return !name || name.split(/\s+/).length > 4 ? '' : name[0].toLocaleUpperCase('ru') + name.slice(1);
  }
  /* Команда бота от имени человека; полоска на экране едет к новому месту, а не прыгает */
  function command(action, said) {
    const was = marksOf(); let box = null;
    d3().run(action, {...talk, bubble:(...a) => box = talk.bubble(...a)}, said);
    glide(was); return box;
  }
  const marksOf = () => new Map(Array.from(document.querySelectorAll('#dayPeriods .dp-trk :is(.dp-fill,.dp-hd)'), x => [x.closest('.dp-row').dataset.k + (x.dataset.e || ''), x.getBoundingClientRect()]));
  function glide(was) {
    if (calm() || !one('[data-screen="marks"].on')) return;
    for (const x of document.querySelectorAll('#dayPeriods .dp-trk :is(.dp-fill,.dp-hd)')) {
      const a = was.get(x.closest('.dp-row').dataset.k + (x.dataset.e || '')), b = x.getBoundingClientRect();
      if (!a || !b.width || Math.abs(a.left - b.left) < 1 && Math.abs(a.width - b.width) < 1) continue;
      const wide = x.classList.contains('dp-fill') ? a.width / b.width : 1, from = (a.left + a.width / 2) - (b.left + b.width / 2);
      x.animate([{translate:from + 'px 0', scale:wide + ' 1'}, {translate:'0 0', scale:'1 1'}], {duration:560, easing:'cubic-bezier(.25,.8,.25,1)'});
    }
  }

  /* ═════ Дорога ═════ */
  let G = null, hinted = false;   // G — что идёт сейчас: {steps, i, ctx} или вопрос «Настрой сам» {hear}
  const placeholder = field.placeholder;
  const hint = text => { field.placeholder = text || placeholder; };   // строка ввода подсказывает, чего бот ждёт
  function stop() { if (G) clearInterval(G.timer); G = null; point(null); low.step(''); hint(''); }
  const done = {name:'Готово', also:['спасибо', 'понятно', 'все', 'ясно', 'ок'], run:() => { const g = G; setTimeout(() => { if (G === g) low.close(); }, 380); }};
  const pick = list => { list = list.filter(Boolean); list.guide = true; return list; };

  function start(steps, ctx) { stop(); G = {steps, i:-1, ctx:ctx || {}, timer:0}; next(); return true; }
  async function next() {
    const g = G; if (!g || !g.steps) return;
    clearInterval(g.timer); point(null); g.away = false; g.i++;
    const s = g.steps[g.i], id = g.i, count = g.steps.filter(x => !x.end).length, live = () => G === g && g.i === id;
    if (!s) { stop(); return; }
    talk.settle();
    if (s.open) low.open(s.open);
    if (s.pause) { await wait(s.pause); if (!live()) return; }
    if (s.arm) s.arm(g.ctx);
    const box = talk.ask(typeof s.say === 'function' ? s.say(g.ctx) : s.say, pick(typeof s.pills === 'function' ? s.pills(g.ctx) : s.pills || [done]));
    g.box = box; low.head(box); low.step(count > 1 && !s.end ? 'Шаг ' + (g.i + 1) + ' из ' + count : ''); hint(s.wants || 'Напиши, если не видно');
    if (low.state.rest !== 'low') { await low.low(); if (!hinted) { hinted = true; low.hint(); } }
    if (!live()) return;
    if (s.done) g.timer = setInterval(() => {
      if (!live()) return;
      if (!box.isConnected) { stop(); return; }                    // переписку очистили
      if (!g.away && s.done(g.ctx)) next();
    }, 140);
    if (s.target) { await wait(60); if (live() && !g.away) look(); }
  }
  /* показать место текущего шага */
  function look() {
    const g = G, s = g && g.steps && g.steps[g.i]; if (!s || !s.target) return;
    const find = () => s.target(g.ctx), el = find(); if (el) bring(el);
    point(find, s.pad);
  }
  /* Человек сам ушёл на другую страницу */
  low.onmove(name => {
    const g = G, s = g && g.steps && g.steps[g.i]; if (!s || g.away) return;
    if (s.on.includes(name)) return;
    if (s.end) { stop(); return; }                                  // всё уже показано — не удерживаем
    g.away = true; point(null); low.step(''); talk.settle();
    const box = talk.ask({day:'Это главный экран.', trends:'Это «Журнал».', links:'Это «Связи».', settings:'Это настройки.'}[name] + ' Вернуться и ' + s.short + '?', pick([
      {name:'Вернуться', also:['да', 'вернись', 'назад'], run:() => { if (G !== g) return; g.i--; const to = s.open || s.on[s.on.length - 1]; low.open(to); next(); }},
      {name:'Хватит', also:['нет', 'не надо'], run:() => { stop(); talk.bubble('Хорошо.'); }}]));
    low.head(box);
  });
  low.onclose(stop);
  /* Нажал обведённое, и поверх открылось окно (тема, цели, профиль, счётчик) — дорога пройдена */
  document.addEventListener('click', e => {
    const s = G && G.steps && G.steps[G.i], el = s && s.end && s.leaves && aim && aim.get();
    if (el && el.contains(e.target) && e.isTrusted) setTimeout(() => { point(null); low.close(); }, 120);
  }, true);

  /* ═════ Новый раздел: четыре шага ═════ */
  const own0 = () => { const r = own()[0]; return r && r.s.k; };
  const endPills = c => [{name:'На главном', also:['покажи на главном'], run:() => start(HOME, c)}, done];
  const NEW = [
    {open:'settings', on:['settings', 'marks'], short:'открыть разделы', say:'Это настройки. Нажми строку «Настроить разделы главного экрана».',
      target:() => one('[data-screen="settings"] [data-day-marks]'), pad:{x:9, t:-3, b:-3}, pills:[{name:'Открой сам', run:() => { window.go('marks'); }}],
      done:() => !!one('[data-screen="marks"].on')},
    {on:['marks'], short:'добавить раздел', say:'Здесь все разделы дня. Новый — внизу: нажми «Добавить период».',
      target:() => one('#dayPeriods [data-dp="add"]'), arm:c => { c.had = DB.sections.map(s => s.k); }, pills:[{name:'Нажми сам', run:() => { one('#dayPeriods [data-dp="add"]').click(); }}],
      done:c => { const n = DB.sections.find(s => !c.had.includes(s.k) && !/^ob_/.test(s.k)); if (n) { c.k = n.k; c.name = n.t; } return !!n; }},
    {on:['marks'], short:'назвать раздел', pause:620, say:'Раздел появился. Впиши название в строку или выбери:',
      target:c => row(c.k, '.dp-ed'), pad:{x:6, t:-3, b:-3}, wants:'Название раздела',
      pills:c => NAMES.filter(n => !taken(n)).map(n => ({name:n, run:() => rename(c, n)})),
      hear:(text, c) => {
        if (hours(text)) { talk.bubble('Время — следующий шаг. Сначала название: впиши его в строку или напиши мне.'); return true; }
        const n = title(text); if (!n) return false;
        rename(c, n); return true;
      },
      done:c => { const s = secBy(c.k); return !!s && s.t !== c.name && document.activeElement !== row(c.k, '.dp-nmi'); }},
    {on:['marks'], short:'поставить время', say:'Теперь время. Потяни край полоски или напиши мне, с какого по какой час.',
      target:c => row(c.k, '.dp-trk'), pad:STRIP, wants:'С 10 до 18', arm:c => { const r = rowOf(c.k); c.was = c.last = r.a + '-' + r.b; c.still = 0; },
      pills:c => TIMES.map(n => ({name:n, run:() => retime(c, n)})), hear:(text, c) => retime(c, text),
      done:c => { const r = rowOf(c.k); if (!r) return false; const now = r.a + '-' + r.b; c.still = now === c.last ? c.still + 1 : 0; c.last = now; return now !== c.was && c.still > 8; }},
    {end:true, on:['marks', 'day'], say:c => { const r = rowOf(c.k); return 'Раздел «' + r.s.t + '» готов: ' + clock(r.a) + '–' + clock(r.b) + '. Шкалы и теги — ниже, на этой же странице.'; },
      target:c => row(c.k, '.dp-trk'), pad:STRIP, wants:'С 11 до 17', hear:change, pills:endPills}
  ];
  function rename(c, name) {
    if (taken(name)) { talk.bubble('Раздел «' + name + '» уже есть. Назови иначе.'); return; }
    command({kind:'d3_section_rename', from:secBy(c.k), to:norm(name), sure:true}, name);
  }
  function retime(c, text) {
    const h = hours(text); if (!h) return false; if (h.bad) return badTime();
    command({kind:'d3_section_time', section:secBy(c.k), sure:true, ...h}, text); return true;
  }
  /* Раздел уже есть: «с 11 до 17», «назови Курсы» — и сразу видно на экране */
  function change(text, c) {
    if (/^\s*(?:назови|переименуй)\s/i.test(text)) { const n = title(text.replace(/^\s*переименуй\s+(?:в\s+|на\s+)?/i, 'назови ')); if (!n) return false; rename(c, n); }
    else if (!retime(c, text)) return false;
    return true;
  }
  const HOME = [{end:true, open:'day', on:['day'], say:c => 'Вот «' + secBy(c.k).t + '» на главном экране. Нажми, когда захочешь отметить, как прошло.', target:c => one('#dayList [data-open="' + c.k + '"]'), pad:{x:3, t:3, b:3}, leaves:true}];
  const SEE = [{end:true, open:'marks', on:['marks'], say:c => 'Вот «' + secBy(c.k).t + '». Поменять можно здесь или словами: «с 11 до 17», «назови Курсы».', target:c => row(c.k, '.dp-trk'), pad:STRIP, wants:'С 11 до 17', hear:change, pills:endPills}];

  /* ═════ «Настрой сам»: название, время — и раздел есть ═════ */
  function self(o = {}) {
    stop(); low.head(null);
    if (o.name) { askTime(o.name); return; }
    talk.ask(o.say || 'Как назвать раздел?', pick(o.say ? [] : NAMES.filter(n => !taken(n)).map(n => ({name:n, run:() => askTime(n)}))));
    hint('Название раздела');
    G = {hear:text => {
      if (hours(text)) { talk.bubble('Сначала название, потом время. Как назвать раздел?'); return true; }
      const n = title(text); if (!n) return false;
      if (taken(n)) { talk.bubble('Раздел «' + n + '» уже есть. Назови иначе.'); return true; }
      if (o.say) { stop(); add(n); } else askTime(n);
      return true;
    }};
  }
  /* quiet — бот уже сказал, почему прежнее время не подошло: ждём другое без нового вопроса */
  function askTime(name, quiet) {
    const put = text => { const h = hours(text); if (!h) return false; if (h.bad) return badTime(); if (add(name, h)) stop(); return true; };
    if (!quiet) talk.ask('С какого по какой час?', pick(TIMES.map(n => ({name:n, run:() => put(n)}))));
    hint('С 10 до 18'); G = {hear:put};
  }
  /* false — на это время раздел не встал: бот сказал почему и ждёт другое время */
  const add = (name, h) => { d3().run({kind:'d3_section_add', name:norm(name), ...h}, talk, name); return taken(name); };

  /* ═════ Карта: место → страница, кольцо, одна фраза ═════ */
  const at = (open, say, sel, pad, more) => [Object.assign({end:true, open, on:[open], say, target:typeof sel === 'function' ? sel : () => one(sel), pad}, more)];
  const LINE = {x:9, t:-3, b:-3}, OVER = {leaves:true}, tab = n => '.tab[data-go="' + n + '"]', inSet = sel => '[data-screen="settings"] ' + sel;
  const PLACES = {
    new:NEW,
    time:at('marks', 'Вот полоски времени. Потяни край: начало или конец раздела.', () => row(own0(), '.dp-trk'), STRIP),
    name:at('marks', 'Нажми на строку раздела: название станет полем, рядом иконка.', () => row(own0(), '.dp-shd'), {x:0, t:0, b:0}),
    delete:at('marks', 'Нажми на строку раздела: она раскроется, внизу будет «Удалить период».', () => row(own0(), '.dp-shd'), {x:0, t:0, b:0}),
    sections:at('marks', 'Вот разделы. Нажми на строку, чтобы раскрыть её.', () => row(own0(), '.dp-shd'), {x:0, t:0, b:0}),
    obs:at('marks', 'Нажми «Наблюдения».', '[data-screen="marks"] [data-ob-tab="1"]', {x:0, t:0, b:0}),
    settings:at('settings', 'Это настройки: они открываются этой кнопкой.', tab('settings'), {x:0, t:2, b:2}),
    look:at('settings', 'Нажми «Настроить тему».', inSet('.appearance-trigger'), LINE, OVER),
    goals:at('settings', 'Нажми «Настроить цели».', inSet('[data-hp="goals"]'), LINE, OVER),
    profile:at('settings', 'Нажми «Настроить профиль».', inSet('[data-hp="profile"]'), LINE, OVER),
    language:at('settings', 'Нажми «Настроить профиль», внутри будет «Язык».', inSet('[data-hp="profile"]'), LINE, OVER),
    export:at('settings', 'Нажми «Настроить профиль», внутри будет «Скачать данные».', inSet('[data-hp="profile"]'), LINE, OVER),
    apps:at('settings', 'Вот связка. Выключатель справа включает и выключает обмен.', inSet('.happy-app-links.happy-card'), {x:2, t:2, b:2}),
    rules:at('settings', 'Нажми «Правила бота».', '#dayBotRulesRow', {x:2, t:2, b:2}),
    now:at('settings', 'Вот блок «Сейчас». Нажми строку, чтобы настроить; выключатель убирает кнопку с главного экрана.', inSet('[data-care-function="mood"]'), {x:2, t:2, b:2}),
    journal:at('trends', 'Это «Журнал»: он открывается этой кнопкой, день выбирается сверху.', tab('trends'), {x:0, t:2, b:2}),
    links:at('links', 'Это «Связи»: они открываются этой кнопкой, период выбирается сверху.', tab('links'), {x:0, t:2, b:2}),
    counters:at('day', 'Вот счётчики. Плюс прибавляет, название открывает настройку.', '[data-screen="day"] .tpSec', {x:3, t:3, b:3}),
    counterNew:at('day', 'Нажми «Новый счётчик».', '[data-screen="day"] [data-tnew]', {x:4, t:4, b:4}, OVER)
  };
  PLACES.sectionTime = PLACES.time;   // кнопка принятого ответа о времени разделов

  /* Слова человека, пока идёт дорога или вопрос «Настрой сам». true — поняли здесь, дальше фраза не идёт */
  function hears(text) {
    const g = G; if (!g) return false;
    if (g.box && !g.box.isConnected) { stop(); return false; }
    const s = g.steps && g.steps[g.i], n = norm(text);
    if (/^(?:стоп|хватит|отмена|не надо|закрой|закрой чат|готово|спасибо|достаточно)$/.test(n)) {
      if (low.on()) setTimeout(() => low.close(), 380); else { stop(); talk.bubble('Хорошо.'); }
      return true;
    }
    if (s && !s.end && !g.away) {
      const again = (typeof s.pills === 'function' ? s.pills(g.ctx) : s.pills);
      const repeat = say => { talk.settle(); g.box = talk.ask(say, pick(again)); low.head(g.box); look(); return true; };
      if (/^(?:(?:я )?(?:ничего )?не (?:вижу|видно|нахожу|нашлось|могу найти|понимаю|понятно|получается|выходит)|где (?:это|она|он|оно)|куда)(?: |$)/.test(n))
        return repeat('Место обведено белым кольцом. ' + (again.length === 1 ? 'Могу нажать вместо тебя.' : 'Можно и словами: напиши, я поставлю.'));
      if (/^(?:давай |лучше )?(?:ты )?(?:сделай|нажми|открой|настрой|добавь|дальше|давай|сам|ты)(?: это| все)?(?: сам| за меня| вместо меня| ты)?$/.test(n)) {
        if (again.length === 1) { again[0].run(); return true; }
        return repeat('Здесь выбираешь ты: напиши словами, я поставлю.');
      }
    }
    const hear = s ? s.hear : g.hear;
    return !!hear && !g.away && hear(text, g.ctx) !== false;
  }

  window.DayGuide = {
    show:place => !!PLACES[place] && start(PLACES[place]),
    see:k => start(SEE, {k}),
    self, hears, stop, waitTime:name => { if (!(G && G.hear)) askTime(name, true); }, on:() => !!G
  };
})();
