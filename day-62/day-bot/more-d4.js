/* Day-бот · пачка D4 (решение Астамура 19.12.2026): цели и экран «Сейчас», виджеты главной, кольцо энергии, связь с Meal и Sport,
   выгрузки, профиль, оформление, история обновлений, язык приложения. match — чистая функция (строки и регулярные выражения);
   run идёт тем же путём, что рука (те же функции и кнопки приложения), и даёт «Отменить» там, где меняет настройки.
   Где путь руки — лист, барабан или перетаскивание, бот честно говорит «пока только руками» и открывает нужный экран. — Claude · 19.12.2026 */
(function () {
  'use strict';

  /* ═════ Разбор фразы: только строки ═════ */
  const norm = s => String(s == null ? '' : s).toLowerCase().replace(/ё/g, 'е');
  const tidy = s => norm(s).replace(/[«»"„“”]/g, ' ').replace(/\s+/g, ' ').trim();
  const NUMW = {один:1, одну:1, одна:1, два:2, две:2, три:3, четыре:4, пять:5, шесть:6, семь:7, восемь:8, девять:9, десять:10};
  function numIn(q) {
    const m = q.match(/(?:^|\s)(\d{1,2})(?=\s|$)/);
    if (m) return +m[1];
    for (const w of q.split(' ')) if (NUMW[w]) return NUMW[w];
    return null;
  }
  const LANGW = '(русск\\S*|английск\\S*|немецк\\S*|испанск\\S*|english|deutsch|german|spanish|espanol|russian|язык\\s+телефона|как\\s+на\\s+телефоне|системн\\S*)';
  const langOf = w => /^(?:русск|russian)/.test(w) ? 'ru' : /^(?:английск|english)/.test(w) ? 'en' : /^(?:немецк|deutsch|german)/.test(w) ? 'de' : /^(?:испанск|spanish|espanol)/.test(w) ? 'es' : '';
  const LANG1 = new RegExp('^(?:переключи(?:сь)?|поставь|включи|смени|поменяй|верни|сделай|switch\\s+to)\\s+(?:язык\\s+)?(?:приложения\\s+)?(?:на\\s+)?' + LANGW + '(?:\\s+язык)?$');
  const LANG2 = new RegExp('^язык\\s*(?:приложения\\s*)?[—:-]?\\s*' + LANGW + '$');
  function lang(q) { const m = q.match(LANG1) || q.match(LANG2); return m ? {kind:'d4_lang', lang: langOf(m[1])} : null; }
  function theme(q) {
    const m = q.match(/^(?:поставь|включи|выбери|выбрать|смени|поменяй|сделай|примени|верни|настрой|настроить)\s+(?:тему|оформление)(?:\s+(?:на\s+)?(.+))?$/) || q.match(/^(?:тема|оформление)\s*[—:-]\s*(.+)$/);
    return m ? {kind:'d4_theme', name: (m[1] || '').trim()} : null;
  }
  function link(q) {
    const m = q.match(/^(включи|подключи|верни|выключи|отключи|разорви|убери)\s+(?:связ\S*\s+со?\s+(?:happy\s+)?(meal|sport|мил\S*|спорт\S*|питани\S*|едой)|happy\s+(meal|sport))$/);
    if (!m) return null;
    return {kind:'d4_app_link', app: /^(?:meal|мил|питани|едой)/.test(m[2] || m[3]) ? 'meal' : 'sport', on: /^(?:включи|подключи|верни)$/.test(m[1])};
  }
  const GET = '(?:выгрузи|выгрузить|скачай|скачать|экспортируй|сохрани)';
  function files(q) {
    if (new RegExp('^' + GET + '\\s+(?:мне\\s+)?(?:таблицу\\s+связей|связи\\s+(?:таблицей|файлом|в\\s+csv)|статистику\\s+связей)$').test(q)) return {kind:'d4_links_table'};
    let m = q.match(new RegExp('^' + GET + '\\s+(?:мне\\s+)?(?:весь\\s+|мой\\s+)?дневник(?:\\s+(?:файлом|целиком))?(?:\\s+(?:в\\s+)?(json|csv))?(?:\\s+файлом)?$'));
    if (m) return {kind:'d4_diary_file', fmt: m[1] || null};
    m = q.match(new RegExp('^' + GET + '\\s+(?:мне\\s+)?(?:все\\s+)?(?:мои\\s+)?(?:данные|записи|журнал|отметки)(?:\\s+журнала)?(?:\\s+(?:таблицей|файлом|в\\s+csv))?(?:\\s+за\\s+(.+))?$'));
    if (m) {
      const r = m[1] || '';
      return {kind:'d4_export', per: !r || /^все\s+время$/.test(r) ? 'all' : /^(?:сегодня|день)$/.test(r) ? 'today' : /^(?:эту\s+|последнюю\s+)?неделю$/.test(r) ? 'week' : /^(?:этот\s+|последний\s+)?месяц$/.test(r) ? 'month' : 'other'};
    }
    if (/^(?:загрузи|загрузить|хочу\s+загрузить|добавь|прикрепи)\s+(?:отчет\S*|скриншот\S*|pdf)(?:\s.*)?$/.test(q)) return {kind:'d4_reports'};
    return null;
  }
  function app(q) {
    if (/^(?:что\s+нового(?:\s+в\s+(?:приложении|day|happy\s+day|обновлении))?|(?:покажи|открой)\s+(?:историю\s+)?обновлени\S*|история\s+обновлений|что\s+изменилось\s+в\s+приложении|какая\s+(?:у\s+меня\s+)?версия(?:\s+приложения)?)$/.test(q)) return {kind:'d4_updates'};
    if (/^(?:открой|настрой|настроить|измени|поменяй)\s+(?:мой\s+)?профиль$/.test(q) || /^(?:поменяй|измени|смени)\s+(?:мое\s+)?(?:имя|аватар\S*|фото\s+профиля)(?:\s.*)?$/.test(q)) return {kind:'d4_profile'};
    const m = q.match(/^(?:открой|открыть)\s+(?:мою\s+)?(?:(вчерашн|сегодняшн|последн)\S*\s+)?тренировку(?:\s+за\s+(вчера|сегодня))?(?:\s+в\s+(?:happy\s+)?sport)?$/);
    if (m) return {kind:'d4_sport_open', day: m[1] === 'вчерашн' || m[2] === 'вчера' ? 'yesterday' : m[1] === 'сегодняшн' || m[2] === 'сегодня' ? 'today' : 'last'};
    return null;
  }
  function energy(q) {
    if (/(?:масштаб\s+кольца|начальн\S+\s+режим|^(?:настрой|настроить|измени)\s+(?:виджет|кольцо)\s+энерги)/.test(q)) return {kind:'d4_energy_setup'};
    let m = q.match(/^(?:а\s+)?сколько\s+(?:я\s+)?(?:сегодня\s+)?(?:калорий|ккал)\s+(?:я\s+)?(?:сегодня\s+)?(потратил[аи]?|сжег|сожгла?|съел[аи]?|съедено|потрачено)(?:\s+сегодня)?$/)
      || q.match(/^(?:а\s+)?сколько\s+(?:я\s+)?(?:сегодня\s+)?(потратил[аи]?|сжег|сожгла?|съел[аи]?)\s+(?:сегодня\s+)?(?:калорий|ккал)$/);
    if (m) return {kind:'d4_energy', mode: /^съе/.test(m[1]) ? 'eat' : 'spent'};
    if (/^(?:какой|покажи)\s+(?:у\s+меня\s+)?(?:сегодня\s+)?баланс\s+(?:калорий|энергии)(?:\s+сегодня)?$/.test(q)) return {kind:'d4_energy', mode:'balance'};
    if (/^(?:переключи|смени|поменяй)\s+(?:вид\s+|режим\s+)?кольц[оа]\s+энергии$/.test(q) || /^покажи\s+(?:съедено|потрачено|баланс)\s+на\s+кольце$/.test(q)) return {kind:'d4_energy', mode:'cycle'};
    return null;
  }
  const WID = w => /^дневник/.test(w) ? 'diary' : /^осознанн/.test(w) ? 'mind' : 'activity';
  function home(q) {
    let m = q.match(/^(спрячь|скрой|убери|покажи|верни|добавь)\s+(?:кнопку-виджет|кнопку|виджет)\s+(дневник\S*|осознанност\S*|активност\S*)(?:\s+(?:с|на)\s+главн\S+)?$/);
    if (m) return {kind:'d4_widget_show', widget: WID(m[2]), show: /^(?:покажи|верни|добавь)$/.test(m[1])};
    if (/^(?:поменяй|измени|настрой)\s+порядок\s+(?:кнопок|виджетов)/.test(q) || /^переставь\s+(?:кнопки|виджеты)/.test(q)) return {kind:'d4_widget_order'};
    m = q.match(/^(?:открой|открыть|перейди\s+в)\s+(дневник|осознанность|активность)$/);
    if (m) return {kind:'d4_open', widget: WID(m[1])};
    m = q.match(/^(добавь|верни|поставь|убери|удали|скрой)\s+(?:в|из|на\s+экран|с\s+экрана)\s+сейчас\s+(шкалу|тег)?\s*(.+)$/);
    if (m) return {kind:'d4_now', op: /^(?:добавь|верни|поставь)$/.test(m[1]) ? 'add' : 'remove', what: m[2] === 'тег' ? 'tag' : 'scale', name: m[3].trim()};
    m = q.match(/^(добавь|верни|поставь|убери|удали|скрой)\s+(шкалу|тег)\s+(.+?)\s+(?:в|из)\s+(?:отметк[уи]\s+)?сейчас$/);
    if (m) return {kind:'d4_now', op: /^(?:добавь|верни|поставь)$/.test(m[1]) ? 'add' : 'remove', what: m[2] === 'тег' ? 'tag' : 'scale', name: m[3].trim()};
    if (/^(?:настрой|настроить|измени)\s+(?:состав\s+)?(?:отметк[уи]\s+)?сейчас$/.test(q)) return {kind:'d4_now', op:'open'};
    if (/(?:дуг[ауие]\s+самочувствия|границ\S+\s+комфорта|^(?:настрой|настроить|измени)\s+дугу|направлени\S+\s+шкал)/.test(q)) return {kind:'d4_arc'};
    return null;
  }
  const GSTART = /^(?:хочу|буду|цель|моя\s+цель|личная\s+цель|поставь\s+цель|задай\s+цель)(?=\s|$)/;
  function goals(q) {
    if (GSTART.test(q) && /в\s+день/.test(q)) {
      if (/запис\S+/.test(q) && /дневник/.test(q)) return {kind:'d4_goal_diary', n: numIn(q)};
      if (/(?:отмечаться|отмет\S+)/.test(q)) return {kind:'d4_goal_marks', n: numIn(q)};
    }
    let m = q.match(/^(?:поставь\s+|выбери\s+|задай\s+|добавь\s+(?:свою\s+)?)?цель\s+(утра|дня|вечера|ночи|периода|завтрака|обеда|ужина)(?:\s*[—:-]\s*(.+))?$/);
    if (m) return {kind:'d4_goal_period', period: m[1], text: (m[2] || '').trim()};
    if (/^(?:подбери|подобрать|подберем)\s+(?:мне\s+)?(?:шкалы|отметки|теги)(?:\s|$)/.test(q)) return {kind:'d4_goal_pick'};
    if (/^(?:настрой|настроить|измени|поменяй|открой|задай|поставь)\s+(?:мои\s+|себе\s+)?цели$/.test(q) || /^хочу\s+(?:поставить|настроить|поменять)\s+цел[ьи]$/.test(q)) return {kind:'d4_goals', text:''};
    m = q.match(/^(?:моя|главная)\s+цель\s*[—:-]\s*(.+)$/);
    return m ? {kind:'d4_goals', text: m[1].trim()} : null;
  }
  function match(text) {
    const raw = tidy(text);
    if (!raw || raw.length > 200) return null;
    const q = raw.replace(/[?.!\s]+$/, '');
    // дневник и заметки бот пишет сам — слово в слово
    if (/^(?:запиши|запишем|записать|дневник|заметка|добавь\s+заметку|допиши|хочу\s+записать)(?=\s|:|$)/.test(q)) return null;
    return lang(q) || theme(q) || link(q) || files(q) || app(q) || energy(q) || home(q) || goals(q);
  }

  /* ═════ Дела: экраны и настройки приложения ═════ */
  const OFF = 'Приложение Day сейчас недоступно. Это пока только руками.';
  const can = () => typeof go === 'function' && typeof document !== 'undefined';
  const screen = n => document.querySelector('[data-screen="' + n + '"]');
  const stem = w => w.length > 5 ? w.slice(0, -2) : w.length > 3 ? w.slice(0, -1) : w;
  const like = (name, said) => { const have = tidy(name).split(' '); return tidy(said).split(' ').filter(Boolean).every(w => have.some(h => h.startsWith(stem(w)))); };
  const pick = (list, said, nameOf) => list.find(x => tidy(nameOf(x)) === tidy(said)) || list.find(x => like(nameOf(x), said)) || null;
  const shift = (date, n) => { const d = new Date(date + 'T12:00:00'); d.setDate(d.getDate() + n); return isoOf(d); };
  const dateRu = d => typeof ruDate === 'function' ? ruDate(d) : d;
  // Пузырь с одной кнопкой.
  function say(api, text, label, fn) {
    const box = api.bubble(text);
    if (label && fn) api.button(box, label, () => { try { fn(); } catch (e) { api.bubble(e.message); } });
    return box;
  }
  // Кнопка или строка экрана по её тексту: тот же нажим, что рукой.
  function find(re, root) {
    if (!root) return null;
    const text = el => tidy(el.textContent);
    const list = Array.from(root.querySelectorAll('button,a,[role=button],summary')).filter(el => !el.matches('[role=switch]') && el.textContent.length < 80 && re.test(text(el)));
    return list.sort((a, b) => a.textContent.length - b.textContent.length)[0] || null;
  }
  const toSettings = re => () => { go('settings'); const el = re && find(re, screen('settings')); if (el) el.click(); };
  // place — место из карты guide.js: настройки открываются под чатом, и оно обведено
  const guided = (place, fn) => () => { if (!(place && globalThis.DayGuide && DayGuide.show(place))) fn(); };
  const hand = (api, text, re, label, place) => say(api, text, can() ? label || 'Открыть настройки' : null, can() ? guided(place, toSettings(re)) : null);
  const blockedWrite = api => { if (typeof writeGuard === 'function' && writeGuard()) { api.bubble('Сейчас изменить нельзя: войди в аккаунт или открой последнюю версию приложения.'); return true; } return false; };
  const repaint = () => { for (const f of ['renderSections', 'refreshRing', 'renderNow']) try { if (typeof globalThis[f] === 'function') globalThis[f](); } catch (e) { /* экран не открыт */ } };
  // Выключатель «Показывать …» в настройках «Сейчас».
  function showSwitch(re) {
    const root = typeof document === 'undefined' ? null : screen('settings');
    if (!root) return null;
    return Array.from(root.querySelectorAll('input[type=checkbox]')).find(el => {
      const t = norm(el.getAttribute('aria-label') || (el.closest('label') || el.parentElement || el).textContent);
      return /показыва/.test(t) && re.test(t);
    }) || null;
  }
  // Переключить выключатель тем же нажатием, что рука; «Отменить» — ещё одно нажатие.
  function flip(api, get, want, done, undone, failText) {
    const sw = get();
    sw.click();
    if (sw.isConnected && sw.checked !== want) { api.bubble(failText); return; }
    api.undoButton(api.bubble(done), [{undo() { const s = get(); if (!s || s.checked !== want) throw Error('Выключатель уже изменился. Отменить нельзя.'); s.click(); }}], undone);
  }
  const W = {diary:['Дневник', /дневник/], mind:['Осознанность', /осознанн/], activity:['Активность', /активност/]};
  function openWidget(key) {
    if (key === 'diary' && typeof SelfCare !== 'undefined' && SelfCare.open) { SelfCare.open('diary'); return true; }
    const re = new RegExp('^' + W[key][1].source);
    if (!find(re, screen('day'))) return false;
    go('day');
    const el = find(re, screen('day'));
    if (el) el.click();
    return !!el;
  }
  const activityButton = api => can() ? [ 'Открыть «Активность»', () => { if (!openWidget('activity')) api.bubble('Не нашёл кнопку «Активность» на главной. Её показ включается в Настройках, блок «Настройки „Сейчас“».'); } ] : [null, null];

  // Только руками: текст, строка настроек для открытия, подпись кнопки.
  const HAND = {
    d4_goals: a => ['Цели пока настраиваются только руками: Настройки → «Настроить цели», в листе — «Сохранить».' + (a.text ? ' Фразу «' + a.text + '» никуда не записываю.' : ''), /настроить цели/, 'Открыть настройки целей'],
    d4_goal_pick: () => ['Подбор отметок под цели пока только руками: лист «Подобрать отметки» — выключатели шкал и периодов, потом «Добавить» или «Пропустить». Одну шкалу добавлю словами: «добавь энергию в утро».', /подобрать отметки/],
    d4_goal_marks: a => ['Личная цель отметок в день пока ставится только руками: Настройки → Самочувствие, поле «Личная цель отметок в день»' + (a.n ? ' — впиши ' + a.n : '') + ', потом «Сохранить».', /^самочувствие/],
    d4_goal_diary: a => ['Цель записей дневника пока ставится только руками: Настройки → Дневник, поле «Сколько записей в день ты хочешь делать?»' + (a.n ? ' — впиши ' + a.n : '') + '. Там же галочка «Учитывать сохранённые дополнения».', /^дневник/],
    d4_arc: () => ['Дуга самочувствия пока настраивается только руками: Настройки → Самочувствие — списки «Показывать» и «Какие отметки учитывать», направление шкал, границы комфорта, галочки разделов.', /^самочувствие/],
    d4_widget_order: () => ['Порядок кнопок на главной меняется только руками: в «Настройки „Сейчас“» зажми «≡» у кнопки и перетащи.', null, '', 'nowOrder'],
    d4_energy_setup: () => ['Виджет энергии пока настраивается только руками: Настройки → Активность — список «Начальный режим», поле «Масштаб кольца, ккал», потом «Сохранить».', /^активность/],
    d4_profile: () => ['Профиль пока настраивается только руками: строка «Настроить профиль» в карточке аккаунта.', /настроить профиль/, 'Открыть профиль']
  };

  const RUN = {
    d4_goal_period(a, api) {
      say(api, 'Цель периода пока выбирается только руками: барабан «Цель периода», своя — пунктом «＋ Добавить свою цель».' + (a.text ? ' «' + a.text + '» никуда не записываю.' : ''),
        can() ? 'Открыть разделы главного экрана' : null, guided('sections', () => go('marks')));
    },
    // Состав «Сейчас»: шкала добавляется той же scAddTo, что кнопка «взять готовую» в окне шкалы.
    d4_now(a, api) {
      if (a.op === 'open' || a.what === 'tag') { hand(api, (a.what === 'tag' ? 'Теги' : 'Состав') + ' отметки «Сейчас» пока настраиваю не целиком: Настройки → Самочувствие, блок «Текущие отметки». Шкалу добавлю словами: «добавь в „Сейчас“ шкалу голод».', /^самочувствие/); return; }
      if (typeof DB === 'undefined' || typeof SelfCare === 'undefined' || !SelfCare.checkinSection || !SelfCare.checkinScales || typeof scAddTo !== 'function' || typeof save !== 'function') { api.bubble(OFF); return; }
      const m = pick(DB.metrics || [], a.name, x => x.t);
      if (!m) { hand(api, 'Не нашёл у тебя шкалу «' + a.name + '». Новую можно создать словами: «создай шкалу ' + a.name + '».', /^самочувствие/); return; }
      const inNow = () => SelfCare.checkinScales().some(x => x.k === m.k);
      const fail = 'Не получилось изменить «Сейчас» отсюда. Это в Настройки → Самочувствие, блок «Текущие отметки».';
      const drop = () => { const S = SelfCare.checkinSection(), i = (S.scales || []).indexOf(m.k); if (i < 0) return -1; S.scales.splice(i, 1); save(); repaint(); return i; };
      const put = i => { const S = SelfCare.checkinSection(); S.scales = S.scales || []; if (S.scales.indexOf(m.k) < 0) S.scales.splice(Math.min(i, S.scales.length), 0, m.k); save(); repaint(); };
      if (a.op === 'add') {
        if (inNow()) { api.bubble('Шкала «' + m.t + '» уже есть в «Сейчас».'); return; }
        if (blockedWrite(api)) return;
        scAddTo(-1, m.k);
        if (!inNow()) { api.bubble(fail); return; }
        api.undoButton(api.bubble('Шкала «' + m.t + '» добавлена в «Сейчас».'), [{undo() { if (drop() < 0) throw Error('Шкалы уже нет в «Сейчас».'); }}], 'Отменено · «' + m.t + '» убрана из «Сейчас»');
        return;
      }
      if (!inNow()) { api.bubble('Шкалы «' + m.t + '» в «Сейчас» нет.'); return; }
      if (SelfCare.checkinScales().length < 2) { api.bubble('В «Сейчас» одна шкала. Оставляю её.'); return; }
      if (blockedWrite(api)) return;
      const at = drop();
      if (at < 0 || inNow()) { api.bubble(fail); return; }
      api.undoButton(api.bubble('Шкала «' + m.t + '» убрана из «Сейчас». Прошлые отметки остались.'), [{undo() { put(at); }}], 'Отменено · «' + m.t + '» снова в «Сейчас»');
    },
    d4_widget_show(a, api) {
      const name = W[a.widget][0], get = () => showSwitch(W[a.widget][1]);
      try { if (typeof SelfCare !== 'undefined' && SelfCare.renderSettings) SelfCare.renderSettings(); } catch (e) { /* настройки не собраны */ }
      const sw = get();
      if (!sw) { hand(api, 'Не нашёл выключатель «Показывать» для кнопки «' + name + '». Он в Настройках, блок «Настройки „Сейчас“».', null, '', 'now'); return; }
      if (sw.checked === a.show) { api.bubble('Кнопка «' + name + '» уже ' + (a.show ? 'показана на главной.' : 'скрыта с главной.')); return; }
      if (blockedWrite(api)) return;
      flip(api, get, a.show, 'Кнопка «' + name + '» ' + (a.show ? 'показана на главной.' : 'скрыта с главной.'), 'Отменено · кнопка «' + name + '» как была', 'Не получилось переключить отсюда. Выключатель — в Настройках, блок «Настройки „Сейчас“».');
    },
    d4_open(a, api) {
      if (!can()) { api.bubble(OFF); return; }
      if (!openWidget(a.widget)) api.bubble('Не нашёл кнопку «' + W[a.widget][0] + '» на главной. Её показ включается в Настройках, блок «Настройки „Сейчас“».');
    },
    // Ссылка та же, что «Открыть запись в Sport ↗» в журнале.
    d4_sport_open(a, api) {
      if (typeof woOf !== 'function' || typeof sportWorkoutHref !== 'function' || typeof todayISO !== 'function' || typeof isoOf !== 'function') { api.bubble(OFF); return; }
      const t = todayISO(), dates = a.day === 'today' ? [t] : a.day === 'yesterday' ? [shift(t, -1)] : Array.from({length: 60}, (_, i) => shift(t, -i));
      let hit = null, any = false;
      for (const d of dates) {
        let list = []; try { list = woOf(d); } catch (e) { /* Sport недоступен */ }
        any = any || list.length > 0;
        const w = list.filter(x => x.strongId).pop();
        if (w) { hit = {d, w}; break; }
      }
      const span = a.day === 'last' ? 'за последние 60 дней' : 'за ' + dateRu(dates[0]);
      if (!hit) { api.bubble(any ? 'Тренировка ' + span + ' есть, но записи в Sport у неё нет — открывать нечего.' : 'Не нашёл тренировку из Sport ' + span + '.'); return; }
      say(api, dateRu(hit.d) + ' · ' + hit.w.t + (hit.w.s ? ' · ' + hit.w.s : ''), 'Открыть запись в Sport', () => window.open(sportWorkoutHref(hit.w.strongId), '_blank', 'noopener'));
    },
    d4_energy(a, api) {
      const [label, fn] = activityButton(api);
      if (a.mode === 'eat') {
        if (typeof mealJournalEntries !== 'function' || typeof todayISO !== 'function') { api.bubble(OFF); return; }
        const list = mealJournalEntries(todayISO()), kcal = Math.round(list.reduce((n, x) => n + ((x.facts && x.facts.k) || 0), 0));
        say(api, list.length ? 'Сегодня съедено по записям Happy Meal: ' + kcal.toLocaleString('ru-RU') + ' ккал.' : 'Сегодня записей о еде из Happy Meal здесь нет.', label, fn);
        return;
      }
      say(api, (a.mode === 'cycle' ? 'Вид кольца энергии меняется нажатием на само кольцо: съедено, потрачено, баланс.' :
        (a.mode === 'balance' ? 'Баланс' : 'Потраченные калории') + ' словами пока не читаю: число — на кольце в карточке «Энергия и активность», вид меняется нажатием на кольцо.'), label, fn);
    },
    d4_app_link(a, api) {
      const name = a.app === 'meal' ? 'Happy Meal' : 'Happy Sport', get = () => typeof document === 'undefined' ? null : document.querySelector('input[data-app-link="' + a.app + '"]');
      const sw = get();
      if (!sw) { api.bubble(OFF); return; }
      const on = typeof DayAppLinks !== 'undefined' && DayAppLinks.on ? !!DayAppLinks.on(a.app) : sw.checked;
      if (on === a.on) { api.bubble('Связь с ' + name + ' уже ' + (a.on ? 'включена.' : 'выключена.')); return; }
      if (blockedWrite(api)) return;
      flip(api, get, a.on, 'Связь с ' + name + ' ' + (a.on ? 'включена.' : 'выключена. Записи в ' + name + ' остаются на месте.'), 'Отменено · связь с ' + name + ' как была', 'Не получилось переключить отсюда. Переключатель «' + name + '» — в Настройках, блок «Связка с».');
    },
    // То же окно «Скачать данные», что в журнале и профиле.
    d4_export(a, api) {
      if (typeof jrDlgOpen !== 'function' || typeof todayISO !== 'function') { api.bubble(OFF); return; }
      if (a.per === 'other') { say(api, 'Свой период выбирается руками: в Журнале календарик в полоске периода, потом «Скачать данные».', can() ? 'Открыть Журнал' : null, guided('period', () => go('trends'))); return; }
      if (a.per === 'all' && typeof dayExportAll === 'function') dayExportAll();
      else if (a.per !== 'all' && typeof jrSet === 'function') { jrSet(a.per === 'today' ? {per:'today', a: todayISO()} : {per: a.per}); jrDlgOpen('csv'); }
      else { api.bubble(OFF); return; }
      api.bubble('Окно «Скачать данные» открыто · ' + {all:'за всё время', today:'за сегодня', week:'за последние 7 дней', month:'за последние 30 дней'}[a.per] + '. Отметь галочками состав и нажми «Скачать».');
    },
    d4_diary_file(a, api) {
      const csv = typeof document === 'undefined' ? null : document.getElementById('expCsv');
      if (typeof exportJson !== 'function' || !csv) { api.bubble(OFF); return; }
      const box = api.bubble('Весь дневник Day одним файлом. На телефоне выбери «Сохранить в Файлы».');
      const wrap = fn => () => { try { fn(); } catch (e) { api.bubble(e.message); } };
      if (a.fmt !== 'csv') api.button(box, 'Выгрузить дневник (JSON)', wrap(() => exportJson()));
      if (a.fmt !== 'json') api.button(box, 'Выгрузить CSV', wrap(() => csv.click()));
    },
    // Те же шаги, что у кнопки «Скачать таблицу» в «Связях».
    d4_links_table(a, api) {
      if (typeof dayLinks !== 'function' || typeof DayLinksAnswers === 'undefined' || typeof jrGive !== 'function') { api.bubble(OFF); return; }
      let t = null; try { t = dayLinks().answers.table({kind:'all'}); } catch (e) { /* записей нет */ }
      if (!t) { api.bubble('Не нашёл записей для таблицы связей. Она появится, когда наберутся дни с отметками.'); return; }
      say(api, 'Таблица связей за всё время готова.', 'Скачать таблицу', () => {
        const text = DayLinksAnswers.csv(t.rows);
        jrGive((typeof shareableFile === 'function' && shareableFile(t.file, text, 'text/csv')) || new File([text], t.file, {type:'text/csv'}), 'Таблица передана');
      });
    },
    d4_reports(a, api) {
      const ok = typeof openImport === 'function';
      say(api, 'Файлы отчётов выбираются только руками: лист «Загрузить отчёты», область «Выбрать файлы» — PDF или скриншоты, можно несколько.', ok ? 'Открыть «Загрузить отчёты»' : null, () => openImport());
    },
    d4_updates(a, api) {
      const el = typeof document === 'undefined' ? null : document.querySelector('[data-care-open="updates"]');
      if (el) el.click();
      else hand(api, 'История обновлений — строка внизу настроек.');
    },
    // Тема: HappyAppearance.choose — сохранение выбора без окна.
    d4_theme(a, api) {
      if (typeof HappyAppearance === 'undefined' || !HappyAppearance.choose) { hand(api, 'Оформление пока выбирается только руками: в настройках — плитки тем.', /^(?:настроить тему|выбрать оформление)/); return; }
      const A = HappyAppearance, names = A.themes.map(t => t.name).join(', ');
      if (!a.name) { hand(api, 'Какую тему поставить? Есть: ' + names + '. Скажи, например: «поставь тему ' + A.themes[0].name + '».', /^(?:настроить тему|выбрать оформление)/); return; }
      const t = /^(?:по\s+умолчанию|обычн|исходн|стандартн)/.test(a.name) ? {id:'', name:'По умолчанию'} : pick(A.themes, a.name, x => x.name);
      if (!t) { api.bubble('Не нашёл тему «' + a.name + '». Есть: ' + names + '.'); return; }
      const prev = A.selected;
      if (prev === t.id) { api.bubble('Тема «' + t.name + '» уже стоит.'); return; }
      A.choose(t.id).then(() => api.undoButton(api.bubble('Оформление: ' + t.name + '.'), [{undo() { A.choose(prev).catch(() => {}); }}], 'Отменено · оформление как было'),
        () => api.bubble('Не удалось сохранить оформление. Вид остался прежним.'));
    },
    // Язык: HappyI18n.set — тот же вызов, что выбор языка в настройках.
    d4_lang(a, api) {
      if (typeof HappyI18n === 'undefined' || !HappyI18n.set) { api.bubble('Язык сейчас переключить не могу: переводы не загружены.'); return; }
      const I = HappyI18n, next = I.effective(a.lang), before = I.lang, title = (a.lang ? '' : 'как на телефоне · ') + I.NAMES[next];
      let saved = ''; try { saved = localStorage.getItem('happy-language-v1') || ''; } catch (e) { /* память устройства закрыта */ }
      const prev = I.LANGS.includes(saved) ? saved : I.effective('') === before ? '' : before;
      if (next === before && saved === a.lang) { api.bubble('Язык приложения уже ' + title + '.'); return; }
      Promise.resolve(I.set(a.lang)).then(() => {
        if (I.lang !== next) { I.set(prev); api.bubble('Не удалось загрузить перевод. Язык остался прежним.'); return; }
        api.undoButton(api.bubble('Язык приложения: ' + title + '.'), [{undo() { I.set(prev); }}], 'Отменено · язык как был');
      });
    }
  };

  function run(action, api, answer) {
    const kind = action && action.kind;
    if (HAND[kind]) { const h = HAND[kind](action); hand(api, ...h); return true; }
    if (!RUN[kind]) return false;
    RUN[kind](action, api, String(answer || ''));
    return true;
  }

  const M = {id:'d4', match, run};
    /* Стык (Claude, 19.12.2026, набор «Это в Meal / Sport»): «сколько калорий я съел» бот Day уже отвечает сам — «съел» без слова «кольцо» ему. */
  const match0 = M.match;
  M.match = text => { const a = match0(text); if (a && a.kind === 'd4_energy' && a.mode === 'eat' && !/кольц/i.test(String(text))) return null; return a; };
(globalThis.DayBotMore = globalThis.DayBotMore || []).push(M);
  if (typeof module !== 'undefined') module.exports = M;
})();
