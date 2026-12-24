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

  /* ═════ Кольцо «нажми сюда» ═════
     Горит, только пока бот объясняет «вот тут» (Астамур, 24.12.2026: «подсвечиваем, когда надо подсветить»). Просит нажать —
     ждёт, пока человек начнёт: нажал, потянул, печатает. Просто показывает (brief) — гаснет само через три волны.
     Разговор пошёл дальше или всё готово — кольца нет. «Не вижу» — загорится снова. */
  const ring = document.createElement('div'); ring.className = 'dcg-ring'; ring.setAttribute('aria-hidden', 'true'); app.append(ring);
  let aim = null, place = null, told = null, frame = 0;   // place — место шага: страница держит его над чатом и без кольца; told — облачко с объяснением
  const waves = n => (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--happy-motion-guide-ring')) || 1.7) * 1000 * n;
  /* pad — воздух вокруг места: {x, t, b}; also — подписи, которые обводятся вместе с ним; ms — сколько гореть, 0 — пока не начал */
  function point(get, pad, ms) {
    cancelAnimationFrame(frame);
    aim = Object.assign({get, x:5, t:5, b:5, ms, from:0}, pad); follow();
  }
  function off() { cancelAnimationFrame(frame); aim = null; ring.classList.remove('on'); }
  function leave() { off(); place = null; }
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
    if (!low.on() && !(tab && chat.classList.contains('on'))) { if (!low.state.over && low.state.rest === 'off') { off(); return; } }
    const seen = (low.on() || tab && chat.classList.contains('on') && getComputedStyle(dock).visibility !== 'hidden') && r && r.width > 0 && r.top + r.height * .6 < floor && r.bottom > 20 && !one('#happy-screens dialog[open],.icLayer.on');
    if (seen) {
      const w = r.width + aim.x * 2, h = r.height + aim.t + aim.b, round = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 12, st = ring.style;
      st.transform = 'translate(' + (r.left - o.left - aim.x) + 'px,' + (r.top - o.top - aim.t) + 'px)';
      st.width = w + 'px'; st.height = h + 'px'; st.borderRadius = Math.min(Math.max(round + aim.t, 14), h / 2) + 'px';
      if (aim.ms) { aim.from = aim.from || performance.now(); if (performance.now() - aim.from > aim.ms) { off(); return; } }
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
  low.onfit(() => { const el = place && place(); if (el) bring(el, 320); });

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
  function stop() { if (G) clearInterval(G.timer); G = null; leave(); low.step(''); hint(''); }
  const done = {name:'Готово', also:['спасибо', 'понятно', 'все', 'ясно', 'ок'], run:() => { const g = G; setTimeout(() => { if (G === g) low.close(); }, 380); }};
  const pick = list => { list = list.filter(Boolean); list.guide = true; return list; };

  function start(steps, ctx) { stop(); G = {steps, i:-1, ctx:ctx || {}, timer:0}; next(); return true; }
  async function next() {
    const g = G; if (!g || !g.steps) return;
    clearInterval(g.timer); leave(); g.away = false; g.i++;
    const s = g.steps[g.i], id = g.i, count = g.steps.filter(x => !x.end).length, live = () => G === g && g.i === id;
    if (!s) { stop(); return; }
    talk.settle();
    if (s.open) low.open(s.open);
    if (s.pause) { await wait(s.pause); if (!live()) return; }
    if (s.arm) s.arm(g.ctx);
    const box = talk.ask(typeof s.say === 'function' ? s.say(g.ctx) : s.say, pick(typeof s.pills === 'function' ? s.pills(g.ctx) : s.pills || [done]));
    g.box = told = box; low.head(box); low.step(count > 1 && !s.end ? 'Шаг ' + (g.i + 1) + ' из ' + count : ''); hint(s.wants || 'Напиши, если не видно');
    if (low.state.rest !== 'low') { await low.low(); if (!hinted) { hinted = true; low.hint(); } }
    if (!live()) return;
    if (s.done) g.timer = setInterval(() => {
      if (!live()) return;
      if (!box.isConnected) { stop(); return; }                    // переписку очистили
      if (!g.away && s.done(g.ctx)) next();
    }, 140);
    if (s.target) { await wait(60); if (live() && !g.away) look(); }
  }
  /* показать место текущего шага; again — человек его не нашёл, обводим, даже если шаг без кольца (plain) */
  function look(again) {
    const g = G, s = g && g.steps && g.steps[g.i]; if (!s || !s.target) return;
    place = () => s.target(g.ctx); const el = place(); if (el) bring(el);
    if (again || !s.plain) point(place, s.pad, s.brief || s.plain ? waves(3) : 0);
  }
  /* Начал делать — кольцо своё сказало: нажал место, взялся за край полоски, печатает название. Просто листает — не начал.
     Дорога кончилась, а человек нажал что-то другое на странице — тоже гаснет */
  const began = e => {
    if (!aim || !e.isTrusted) return;
    const el = aim.get(), s = G && G.steps && G.steps[G.i], here = !!el && el.contains(e.target);
    if (e.type === 'pointerdown' ? here && e.target.closest('[role="slider"]') : e.type === 'keydown' ? here && !/^(?:Tab|Shift|Escape)$/.test(e.key)
      : here || e.type === 'click' && (!s || s.end) && !chat.contains(e.target)) off();
  };
  for (const t of ['pointerdown', 'click', 'input', 'keydown']) document.addEventListener(t, began, true);
  /* Место объясняет не дорога, а обычный ответ бота: «день закрыт — открой замок» (Астамур, 24.12.2026: «не обязательно он
     спрашивает, но если ты объясняешь, в этом тоже смысл есть»). Место узнаём по словам ответа — HERE в more-where.js.
     Оно уже на экране — обводим сразу; нет — под ответом «Покажи», если своей кнопки туда у него нет */
  const thread = chat.querySelector('.dc-thread'), where = () => (globalThis.DayBotMore || []).find(m => m.id === 'where');
  let last = null, offer = null;
  new MutationObserver(() => {
    const box = Array.from(thread.querySelectorAll('.dc-msg')).pop(); if (box === last) return;
    last = box; if (aim && box !== told) off();                       // разговор пошёл дальше: объяснение больше не последнее
    if (!box || box.classList.contains('dc-mine')) return;
    offer = null; if (box !== told) here(box);
  }).observe(thread, {childList:true});
  function here(box) {
    const name = where() && where().here(box.textContent), s = PLACES[name] && PLACES[name][0]; if (!s) return;
    const el = s.target({}), tab = !!el && dock.contains(el), busy = G && !(G.steps && G.steps[G.i].end);
    offer = name;
    if (el && !busy && (low.on() ? low.state.rest === 'low' && one('.app>.screen.on:not(#day-chat)').dataset.screen === s.open : tab)) {
      stop(); told = box; place = () => s.target({});
      if (low.on()) { G = {steps:[s], i:0, ctx:{}, box, timer:0}; look(); } else point(place, s.pad, waves(3));
    } else if (!box.dcOptions) talk.button(box, 'Покажи', () => start(PLACES[name])).dataset.choice = '';
  }
  /* Человек сам ушёл на другую страницу */
  low.onmove(name => {
    const g = G, s = g && g.steps && g.steps[g.i]; if (!s || g.away) return;
    if (s.on.includes(name)) return;
    if (s.end) { stop(); return; }                                  // всё уже показано — не удерживаем
    g.away = true; leave(); low.step(''); talk.settle();
    const box = talk.ask({day:'Это главный экран.', trends:'Это «Журнал».', links:'Это «Связи».', settings:'Это настройки.'}[name] + ' Вернуться и ' + s.short + '?', pick([
      {name:'Вернуться', also:['да', 'вернись', 'назад'], run:() => { if (G !== g) return; g.i--; const to = s.open || s.on[s.on.length - 1]; low.open(to); next(); }},
      {name:'Хватит', also:['нет', 'не надо'], run:() => { stop(); talk.bubble('Хорошо.'); }}]));
    low.head(box);
  });
  low.onclose(stop);
  /* Нажал обведённое, и поверх открылось окно (тема, цели, профиль, счётчик) — дорога пройдена */
  document.addEventListener('click', e => {
    const s = G && G.steps && G.steps[G.i], el = s && s.end && s.leaves && place && place();
    if (el && el.contains(e.target) && e.isTrusted) setTimeout(() => { leave(); low.close(); }, 120);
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
      target:c => row(c.k, '.dp-trk'), pad:STRIP, plain:true, wants:'С 11 до 17', hear:change, pills:endPills}   // готово — показывать пальцем уже нечего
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
  const HOME = [{end:true, open:'day', on:['day'], say:c => 'Вот «' + secBy(c.k).t + '» на главном экране. Нажми, когда захочешь отметить, как прошло.', target:c => one('#dayList [data-open="' + c.k + '"]'), pad:{x:3, t:3, b:3}, brief:true, leaves:true}];
  const SEE = [{end:true, open:'marks', on:['marks'], say:c => 'Вот «' + secBy(c.k).t + '». Поменять можно здесь или словами: «с 11 до 17», «назови Курсы».', target:c => row(c.k, '.dp-trk'), pad:STRIP, brief:true, wants:'С 11 до 17', hear:change, pills:endPills}];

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
  const LINE = {x:9, t:-3, b:-3}, OVER = {leaves:true}, BRIEF = {brief:true}, tab = n => '.tab[data-go="' + n + '"]', inSet = sel => '[data-screen="settings"] ' + sel;
  const PLACES = {
    new:NEW,
    time:at('marks', 'Вот полоски времени. Потяни край: начало или конец раздела.', () => row(own0(), '.dp-trk'), STRIP),
    name:at('marks', 'Нажми на строку раздела: название станет полем, рядом иконка.', () => row(own0(), '.dp-shd'), {x:0, t:0, b:0}),
    delete:at('marks', 'Нажми на строку раздела: она раскроется, внизу будет «Удалить период».', () => row(own0(), '.dp-shd'), {x:0, t:0, b:0}),
    sections:at('marks', 'Вот разделы. Нажми на строку, чтобы раскрыть её.', () => row(own0(), '.dp-shd'), {x:0, t:0, b:0}),
    obs:at('marks', 'Нажми «Наблюдения».', '[data-screen="marks"] [data-ob-tab="1"]', {x:0, t:0, b:0}),
    settings:at('settings', 'Это настройки: они открываются этой кнопкой.', tab('settings'), {x:0, t:2, b:2}, BRIEF),
    look:at('settings', 'Нажми «Настроить тему».', inSet('.appearance-trigger'), LINE, OVER),
    goals:at('settings', 'Нажми «Настроить цели».', inSet('[data-hp="goals"]'), LINE, OVER),
    profile:at('settings', 'Нажми «Настроить профиль».', inSet('[data-hp="profile"]'), LINE, OVER),
    language:at('settings', 'Нажми «Настроить профиль», внутри будет «Язык».', inSet('[data-hp="profile"]'), LINE, OVER),
    export:at('settings', 'Нажми «Настроить профиль», внутри будет «Скачать данные».', inSet('[data-hp="profile"]'), LINE, OVER),
    apps:at('settings', 'Вот связка. Выключатель справа включает и выключает обмен.', inSet('.happy-app-links.happy-card'), {x:2, t:2, b:2}, BRIEF),
    rules:at('settings', 'Нажми «Правила бота».', '#dayBotRulesRow', {x:2, t:2, b:2}),
    now:at('settings', 'Вот блок «Сейчас». Нажми строку, чтобы настроить; выключатель убирает кнопку с главного экрана.', inSet('[data-care-function="mood"]'), {x:2, t:2, b:2}, BRIEF),
    journal:at('trends', 'Это «Журнал»: он открывается этой кнопкой, день выбирается сверху.', tab('trends'), {x:0, t:2, b:2}, BRIEF),
    links:at('links', 'Это «Связи»: они открываются этой кнопкой, период выбирается сверху.', tab('links'), {x:0, t:2, b:2}, BRIEF),
    counters:at('day', 'Вот счётчики. Плюс прибавляет, название открывает настройку.', '[data-screen="day"] .tpSec', {x:3, t:3, b:3}, BRIEF),
    lock:at('day', 'Вот замок. Нажми, и день откроется.', '#lockBtn', {x:4, t:4, b:4}),
    order:at('marks', 'Зажми ручку в строке раздела и тяни вверх или вниз.', () => row(own0(), '.dp-rh'), {x:0, t:0, b:0}),
    nowOrder:at('settings', 'Зажми три полоски у кнопки и тяни вверх или вниз.', inSet('.care-function-drag'), {x:2, t:2, b:2}),
    period:at('trends', 'Нажми календарик: свой период выбирается здесь.', '[data-screen="trends"] [data-hp-per="custom"]', {x:3, t:3, b:3}),
    counterNew:at('day', 'Нажми «Новый счётчик».', '[data-screen="day"] [data-tnew]', {x:4, t:4, b:4}, OVER)
  };
  PLACES.sectionTime = PLACES.time;   // кнопка принятого ответа о времени разделов

  /* «Не вижу», «где это» посреди дороги — всегда о ней, даже если бот между делом спросил другое */
  const LOST = /^(?:(?:я )?(?:ничего )?не (?:вижу|видно|нахожу|нашлось|могу найти|понимаю|понятно|получается|выходит)|где (?:это|она|он|оно)|куда)(?: |$)/;
  const lost = text => !!G && !!G.steps && !G.away && !G.steps[G.i].end && LOST.test(norm(text));
  /* Слова человека, пока идёт дорога или вопрос «Настрой сам». true — поняли здесь, дальше фраза не идёт */
  function hears(text) {
    const g = G, seek = offer;
    if (seek && (!g || g.steps && g.steps[g.i].end) && /^(?:да|(?:да |ну )?(?:покажи|показать)(?: где| где это| мне)?|где(?: это| он| она| оно)?|не вижу|не нахожу)$/.test(norm(text))) return start(PLACES[seek]);
    if (!g) return false;
    if (g.box && !g.box.isConnected) { stop(); return false; }
    const s = g.steps && g.steps[g.i], n = norm(text);
    if (/^(?:стоп|хватит|отмена|не надо|закрой|закрой чат|готово|спасибо|достаточно)$/.test(n)) {
      if (low.on()) setTimeout(() => low.close(), 380); else { stop(); talk.bubble('Хорошо.'); }
      return true;
    }
    if (s && !g.away) {
      const again = (typeof s.pills === 'function' ? s.pills(g.ctx) : s.pills || [done]);
      const repeat = say => { talk.settle(); g.box = told = talk.ask(say, pick(again)); low.head(g.box); look(true); return true; };
      if (LOST.test(n))
        return repeat(s.end ? 'Место снова обведено кольцом.' : 'Место обведено белым кольцом. ' + (again.length === 1 ? 'Могу нажать вместо тебя.' : 'Можно и словами: напиши, я поставлю.'));
      if (!s.end && /^(?:давай |лучше )?(?:ты )?(?:сделай|нажми|открой|настрой|добавь|дальше|давай|сам|ты)(?: это| все)?(?: сам| за меня| вместо меня| ты)?$/.test(n)) {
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
    self, hears, lost, stop, waitTime:name => { if (!(G && G.hear)) askTime(name, true); }, on:() => !!G
  };
})();
