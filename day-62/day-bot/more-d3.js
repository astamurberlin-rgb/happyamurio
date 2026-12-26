/* Day-бот · пачка D3 (решение Астамура 19.12.2026): журнал картинкой и «Распечатать», экран «Связи» (график пары,
   «Статистика», «Как читать «Связи»»), настройки шкал (деления, вид и отсчёт, зона «хорошо»), разделы-периоды
   (добавить, переименовать, удалить, время, дни, подпись), тег из раздела, порядок и иконки (руками),
   замок времени Завтрака, Обеда и Ужина, «вернуть только что убранное». match — чистая функция (строки и регулярные
   выражения); run меняет данные так же, как рука, и даёт «Отменить». — Claude · 19.12.2026 */
(function () {
  'use strict';

  /* ═════ Разбор фразы: только строки ═════ */
  const norm = s => String(s == null ? '' : s).toLowerCase().replace(/ё/g, 'е');
  const pad = n => String(n).padStart(2, '0');
  const NUM = {два:2, две:2, три:3, четыре:4, пять:5, шесть:6, семь:7, восемь:8, девять:9, десять:10, одиннадцать:11};
  const NUMRE = '(\\d{1,2}|' + Object.keys(NUM).join('|') + ')';
  const num = x => /^\d+$/.test(x) ? +x : NUM[x];
  const TW = {часа:1, часу:1, одного:1, двух:2, трех:3, четырех:4, пяти:5, шести:6, семи:7, восьми:8, девяти:9, десяти:10, одиннадцати:11, двенадцати:12, полудня:12, полуночи:24};
  const TT = '(\\d{1,2}(?:[:.]\\d{2})?|' + Object.keys(TW).join('|') + ')(?:\\s+час(?:а|ов)?)?(?:\\s+(утра|дня|вечера|ночи))?';
  const SPAN = 'с\\s+' + TT + '\\s+(?:до|по)\\s+' + TT;
  const TIMES = [
    [new RegExp('^(?:раздел|период)\\s+(.+?)\\s+(?:у\\s+меня\\s+)?(?:идет\\s+|длится\\s+)?' + SPAN + '$'), true],
    [new RegExp('^(?:поставь|измени|поменяй|сделай|установи)\\s+(?:время\\s+)?(?:раздела?|периода?)\\s+(.+?)\\s+(?:на\\s+)?' + SPAN + '$'), true],
    [new RegExp('^(.+?)\\s+у\\s+меня\\s+(?:идет\\s+|длится\\s+)?' + SPAN + '$'), false]
  ];
  function mins(tok, part) {
    let h, m = 0;
    if (/^\d/.test(tok)) { const p = tok.split(/[:.]/); h = +p[0]; m = +(p[1] || 0); } else h = TW[tok];
    if (part === 'вечера' && h < 12) h += 12; else if (part === 'дня' && h < 7) h += 12; else if (part === 'ночи' && h === 12) h = 0;
    return h >= 0 && m < 60 && h * 60 + m <= 1440 ? h * 60 + m : null;
  }
  function span(m, i) {
    const f = mins(m[i], m[i + 1]), t = mins(m[i + 2], m[i + 3]);
    if (f == null || t == null) return null;
    const from = f % 1440; let to = t;
    if (to <= from && to <= 720) to += 720;
    return to > from && to <= 1440 ? {from, to} : null;
  }
  const WDAY = [['понедельник', 1], ['вторник', 2], ['сред', 3], ['четверг', 4], ['пятниц', 5], ['суббот', 6], ['воскресень', 0]];
  const WDS = 'понедельник\\S*|вторник\\S*|сред(?:у|ам|ы|а)|четверг\\S*|пятниц\\S*|суббот\\S*|воскресень\\S*';
  const DS = '((?:только\\s+)?(?:по\\s+будням|в\\s+будни|по\\s+выходным|в\\s+выходные|каждый\\s+день|ежедневно|(?:по|в|во)\\s+(?:' + WDS + ')(?:(?:\\s*,\\s*|\\s+и\\s+|\\s+)(?:(?:по|в|во)\\s+)?(?:' + WDS + '))*))';
  const D1 = new RegExp('^(?:раздел|период)\\s+(.+?)\\s+' + DS + '$'), D2 = new RegExp('^(.+?)\\s+' + DS + '$');
  function daysOf(s) {
    if (/будн/.test(s)) return [1, 2, 3, 4, 5];
    if (/выходн/.test(s)) return [6, 0];
    if (/каждый|ежедневно/.test(s)) return [1, 2, 3, 4, 5, 6, 0];
    const out = [];
    for (const w of s.split(/[\s,]+/)) { const d = WDAY.find(x => w.startsWith(x[0])); if (d && !out.includes(d[1])) out.push(d[1]); }
    return out;
  }
  const period = q => /сегодня|за день/.test(q) ? 'today' : /недел/.test(q) ? 'week' : /месяц/.test(q) ? 'month' : null;

  function journal(q) {
    if (/^(?:сделай|сохрани|покажи|отправь|скинь|создай)?\s*(?:картинк\S+|скриншот|снимок)\s+журнала(?:\s|$)/.test(q) || /^(?:поделись|поделиться|поделимся)\s+журналом(?:\s|$)/.test(q) || /^журнал\s+картинкой/.test(q))
      return {kind:'d3_journal_share', period: period(q)};
    if (/^(?:распечатай|распечатать|напечатай|напечатать|печать)\s+(?:мой\s+)?журнала?(?:\s|$)/.test(q)) return {kind:'d3_journal_print', period: period(q)};
    return null;
  }
  function links(q) {
    if (/связ/.test(q)) {
      if (/^(?:покажи|открой|раскрой|разверни)\s+статистик\S+\s+(?:по\s+|в\s+|из\s+)?связ\S+$/.test(q) || /^статистика\s+(?:по\s+)?связ\S+$/.test(q)) return {kind:'d3_links_stats'};
      if (/^как\s+(?:читать|понимать|пользоваться)\s+(?:раздел\S*\s+|экран\S*\s+)?связ\S+$/.test(q) || /^(?:(?:открой|покажи|раскрой)\s+)?справк\S+\s+(?:по|о|про)\s+связ\S+$/.test(q)) return {kind:'d3_links_how'};
    }
    if (/график/.test(q)) {
      const view = /лини/.test(q) ? 'line' : /ступен/.test(q) ? 'steps' : null, reset = /весь\s+период|сбрось\s+(?:масштаб|приближение)/.test(q);
      if (view || reset || /масштаб|приблизь|увеличь|вид\s+графика|^(?:настрой|настроить)\s+график/.test(q)) return {kind:'d3_links_chart', view, reset};
    }
    return null;
  }
  function mealWhy(q) {
    const m = /^(?:а\s+)?почему\s/.test(q) && /(?:врем|замок|замоч|заблок|не\s+(?:меня|двига|сдвига|переноси))/.test(q) && q.match(/(завтрак|обед|ужин)/);
    return m ? {kind:'d3_meal_time_why', meal: {завтрак:'am', обед:'pm', ужин:'dn'}[m[1]]} : null;
  }
  const restore = q => /^(?:верни|вернуть|восстанови)(?:\s|$)/.test(q) && /(?:только\s+что|случайно|сейчас\s+(?:убрал|удалил|стер))/.test(q) ? {kind:'d3_restore'} : null;
  function reorder(q) {
    const W = {раздел:'sections', период:'sections', шкал:'scales', ступен:'steps', делени:'steps', тег:'tags'};
    const m = q.match(/^(?:поменяй|измени|смени|настрой)\s+порядок\s+(раздел|период|шкал|ступен|делени|тег)/) ||
      q.match(/^(?:переставь|перетащи|передвинь|подними|опусти|поставь)\s+(раздел|период|шкал|ступен)\S*\s+.+?\s+(?:выше|ниже|перед|после|наверх|вниз|первым|первой|последним|последней)(?:\s|$)/);
    return m ? {kind:'d3_reorder', what: W[m[1]]} : null;
  }
  function icon(q) {
    let m = q.match(/^(?:смени|поменяй|измени|поставь|выбери|сделай|замени)\s+(?:другую\s+|новую\s+)?иконку\s+(?:для\s+|у\s+)?(?:(раздел|период|тег)\S*\s+)?(.+)$/);
    if (m) return {kind:'d3_icon', what: m[1] ? (m[1] === 'тег' ? 'tag' : 'section') : null, name: m[2], sub:null};
    m = q.match(/^(?:смени|поменяй|измени|поставь|сделай|напиши)\s+подпись\s+(?:под\s+|у\s+|для\s+)?(?:раздел|период)\S*\s+(.+?)\s*(?:[:—]\s*|\s+на\s+)(.+)$/);
    return m ? {kind:'d3_icon', what:'section', name: m[1], sub: m[2]} : null;
  }
  const SC = '(?:шкал[аеыу]\\s+)?', SH = '(по\\s+делениям|плавно|плавной|плавную|плавная|от\\s+середины|от\\s+начала|(?:с|от)\\s+(?:нуля|единицы|0|1))';
  const STEPS = [
    [new RegExp('^(?:сделай|поставь|установи)\\s+(?:в\\s+|у\\s+|для\\s+)?' + SC + '(.+?)\\s+' + NUMRE + '\\s+делени[йяе]$'), 1, 2],
    [new RegExp('^(?:у|в|для)\\s+' + SC + '(.+?)\\s+(?:пусть\\s+будет\\s+|сделай\\s+|поставь\\s+)?' + NUMRE + '\\s+делени[йяе]$'), 1, 2],
    [new RegExp('^(?:сделай\\s+|поставь\\s+)?' + NUMRE + '\\s+делени[йяе]\\s+(?:в|у|для)\\s+' + SC + '(.+)$'), 2, 1]
  ];
  const KINDS = [new RegExp('^(?:сделай|переключи|поставь|переведи)\\s+шкал[аеыу]\\s+(.+?)\\s+(?:на\\s+|в\\s+)?' + SH + '$'),
    new RegExp('^шкал[аеыу]\\s+(.+?)\\s+(?:пусть\\s+будет\\s+)?' + SH + '$'), new RegExp('^(?:считай|отсчитывай)\\s+' + SC + '(.+?)\\s+' + SH + '$')];
  function scale(q) {
    let m;
    for (const [re, s, n] of STEPS) if ((m = q.match(re))) return {kind:'d3_scale_steps', scale: m[s], count: num(m[n]), delta:null};
    if ((m = q.match(/^(добавь|прибавь|убери|удали)\s+(?:еще\s+)?(?:одно\s+)?(?:деление|ступень)\s+(?:в\s+|у\s+|к\s+|из\s+|для\s+)?(?:шкал[аеыу]\s+)?(.+)$/)))
      return {kind:'d3_scale_steps', scale: m[2], count:null, delta: /^(?:доб|приб)/.test(m[1]) ? 1 : -1};
    for (const re of KINDS) if ((m = q.match(re))) {
      const s = m[2];
      return {kind:'d3_scale_kind', scale: m[1], shape: /делени/.test(s) ? 'step' : /плавн/.test(s) ? 'smooth' : null,
        origin: /середин/.test(s) ? 'mid' : /начал/.test(s) ? 'start' : /нул|0$/.test(s) ? '0' : /единиц|1$/.test(s) ? '1' : null};
    }
    const G = {меньше:'less', ниже:'less', больше:'more', выше:'more', посередине:'mid'};
    m = q.match(/^(?:для|у)\s+(?:шкал[аеыу]\s+)?(.+?)[\s,:—-]+(?:чем\s+)?(меньше|ниже|больше|выше)[\s,—-]+(?:тем\s+)?(?:лучше|хорошо)$/) || q.match(/^хорошо,?\s+когда\s+(.+?)\s+(меньше|больше|посередине)$/);
    if (m && !/^меня(?:\s|$)/.test(m[1])) return {kind:'d3_scale_good', scale: m[1], good: G[m[2]]};
    m = q.match(/^(?:для|у)\s+(?:шкал[аеыу]\s+)?(.+?)[\s,:—-]+(?:(?:хорошо|лучше)[\s,—-]+(?:когда\s+)?(?:посередине|посредине|в\s+середине|баланс)|баланс)$/);
    return m && !/^меня(?:\s|$)/.test(m[1]) ? {kind:'d3_scale_good', scale: m[1], good:'mid'} : null;
  }
  function sections(q, lo) {
    let m;
    for (const [re, sure] of TIMES) if ((m = q.match(re))) {
      const s = span(m, 2);
      return s && (sure || m[1].split(' ').length <= 3) ? {kind:'d3_section_time', section: m[1], from: s.from, to: s.to, sure} : null;
    }
    if ((m = q.match(D1))) return {kind:'d3_section_days', section: m[1], days: daysOf(m[2]), sure:true};
    if ((m = q.match(D2)) && /^только/.test(m[2]) && m[1].split(' ').length <= 3 && !/^(?:отметь|запиши|поставь|добавь|я|мне)(?:\s|$)/.test(m[1]))
      return {kind:'d3_section_days', section: m[1], days: daysOf(m[2]), sure:false};
    if (/^(?:переименуй|переименовать|назови)\s/.test(q) && !/^\S+\s+(?:шкал|тег|подпис|запис|блокнот|счетчик)/.test(q)) {
      const sure = /^\S+\s+(?:раздел|период)\s/.test(q), qm = lo.match(/[«"„“]([^«»"„“”]+)[»"“”]\s+(?:в|на)\s+[«"„“]([^«»"„“”]+)[»"“”]\s*[.!]?$/);
      m = qm || q.match(/^\S+\s+(?:(?:раздел|период)\s+)?(.+?)\s+(?:в|на)\s+(.+)$/);
      if (m && !/^(?:верх|низ|последн|утренн|дневн|вечерн|ночн|вчерашн|сегодняшн)/.test(m[1]) && !/\sу\s/.test(' ' + m[2])) return {kind:'d3_section_rename', from: m[1].trim(), to: m[2].trim(), sure};
      return null;
    }
    if ((m = q.match(/^(?:убери|удали|удалить|сотри)\s+(?:раздел|период)\s+(.+)$/))) return {kind:'d3_section_delete', name: m[1]};
    m = q.match(/^(?:добавь|создай|заведи|сделай)\s+(?:новый\s+)?(?:раздел|период)(?:\s+(.+))?$/) || q.match(/^новый\s+(?:раздел|период)(?:\s+(.+))?$/);
    if (!m) return null;
    // «заведи раздел Учёба с 10 до 18» — время не часть названия (23.12.2026)
    const t = m[1] && m[1].match(new RegExp('^(.+?)\\s+' + SPAN + '$')), h = t && span(t, 2);
    return h ? {kind:'d3_section_add', name: t[1], from: h.from, to: h.to} : {kind:'d3_section_add', name: m[1] || ''};
  }
  function match(text) {
    const lo = norm(text).replace(/\s+/g, ' ').trim();
    if (!lo || lo.length > 200) return null;
    const q = lo.replace(/[«»"„“”]/g, '').replace(/\s+/g, ' ').trim().replace(/[?.!\s]+$/, '');
    if (/^(?:запиши|запишем|дневник|заметка|допиши|добавь\s+заметку)(?:\s|:|$)/.test(q)) return null;
    let m;
    return journal(q) || links(q) || mealWhy(q) || restore(q) || reorder(q) || icon(q) || scale(q) ||
      ((m = q.match(/^(?:убери|удали|сними)\s+тег\s+(.+?)\s+из\s+(?:раздела\s+)?(.+)$/)) ? {kind:'d3_tag_remove', tag: m[1], section: m[2]} : null) || sections(q, lo);
  }

  /* ═════ Дела: данные приложения ═════ */
  const OFF = 'Настройки Day сейчас недоступны. Это пока только руками.';
  const MEALK = ['am', 'pm', 'dn'], DEFW = ['совсем нет', 'мало', 'средне', 'заметно', 'очень'];
  const cap = s => { s = String(s || '').trim(); return s ? s[0].toLocaleUpperCase('ru') + s.slice(1) : s; };
  const clock = m => pad(Math.floor(m / 60)) + ':' + pad(m % 60);
  const el = id => typeof document === 'undefined' ? null : document.getElementById(id);
  const owner = () => { try { return DayData.account.current().uid; } catch (e) { return null; } };
  const guard = () => { const who = owner(); return fn => () => { if (owner() !== who) throw Error('Аккаунт изменился. Повтори фразу.'); return fn(); }; };
  const linked = () => { try { return typeof DayAppLinks === 'undefined' || DayAppLinks.on('meal'); } catch (e) { return true; } };
  const locked = s => linked() && MEALK.includes(s.k);
  function line(box, text) { if (!box || typeof document === 'undefined') return; const s = document.createElement('strong'); s.textContent = text; box.append(s); }
  function orig(answer, piece) { const i = norm(answer).lastIndexOf(piece); return !piece || i < 0 ? piece || '' : String(answer).slice(i, i + piece.length); }
  function persist() { if (typeof saveNow !== 'function' || !saveNow()) throw Error('Не удалось сохранить.'); }
  function paint() {
    for (const f of [() => renderDay(), () => refreshRing(), () => renderLinks(), () => { if (document.querySelector('[data-screen="marks"].on')) DayPeriods.render(); }])
      try { f(); } catch (e) { /* этого экрана сейчас нет */ }
  }
  function sameWord(a, b) {
    if (a === b) return true;
    const n = Math.min(a.length, b.length);
    let i = 0; while (i < n && a[i] === b[i]) i++;
    return n >= 3 && i >= Math.max(3, Math.max(a.length, b.length) - 2);
  }
  // Свои названия в другой форме слова: «вечера» — «Вечер», «энергии» — «Энергия».
  function pickBy(list, said, nameOf) {
    const want = norm(said).split(' ').filter(Boolean);
    if (!want.length) return [];
    const words = x => norm(nameOf(x)).split(/\s+/).filter(Boolean);
    const hits = list.filter(x => { const have = words(x); return want.every(w => have.some(h => sameWord(w, h))); });
    const exact = hits.filter(x => words(x).length === want.length);
    return exact.length ? exact : hits;
  }
  function choose(api, prompt, items, nameOf, act) {
    if (items.length === 1) return act(items[0]);
    const g = guard();
    api.ask(prompt, items.slice(0, 6).map(x => ({name: nameOf(x), run: g(() => { act(x); })})).concat([{name:'Отмена', run: () => api.bubble('Хорошо, ничего не меняю.')}]));
  }
  const secs = said => { const s = said.replace(/^(?:раздела?|периода?)\s+/, ''), w = (DB.sections || []).filter(x => x.w && norm(x.w) === s); return w.length ? w : pickBy(DB.sections || [], s, x => x.t); };
  // Раздел по названию; не нашёл и слова «раздел» во фразе не было — фраза идёт дальше (false).
  function withSec(api, name, sure, act) {
    const f = name && name.k ? [name] : secs(name);   // раздел известен точно — его ведёт дорога (guide.js)
    if (f.length) return choose(api, 'Какой раздел?', f, s => s.t, act);
    if (!sure) return false;
    api.bubble('Не нашёл раздел «' + name + '». Есть: ' + (DB.sections || []).map(s => s.t).join(', ') + '.');
  }
  const ALIAS = {сна:'сон', сну:'сон', сне:'сон'};
  function withScale(api, name, act) {
    const f = pickBy(DB.metrics || [], name.split(' ').map(w => ALIAS[w] || w).join(' '), m => m.t);
    if (!f.length) { api.bubble('Не нашёл шкалу «' + name + '». Есть: ' + (DB.metrics || []).map(m => m.t).join(', ') + '.'); return; }
    choose(api, 'Какую шкалу?', f, m => m.t, act);
  }
  // place — место из карты guide.js: разделы открываются под чатом, и оно обведено
  function openBtn(api, box, k, place) {
    if (typeof go !== 'function') return;
    api.button(box, k ? 'Открыть раздел' : 'Открыть разделы', () => {
      try { if (!k && place && globalThis.DayGuide && DayGuide.show(place)) return; if (k && typeof DayPeriods !== 'undefined' && DayPeriods.openPeriod) DayPeriods.openPeriod(k); else go('marks'); } catch (e) { api.bubble(e.message); }
    });
  }
  // Правка с «Отменить»: target — 'sections' (все разделы) или одна шкала; снимок до и после, отмена — только если с тех пор ничего не менялось.
  let last = null;
  function edit(api, target, head, text, fn, undone) {
    if (typeof writeGuard === 'function' && writeGuard()) { api.bubble('Сейчас изменить не получится: записи недоступны.'); return; }
    const sec = target === 'sections', read = () => JSON.stringify(sec ? DB.sections : target);
    const write = json => { const v = JSON.parse(json); if (sec) DB.sections.splice(0, DB.sections.length, ...v); else { Object.keys(target).forEach(k => delete target[k]); Object.assign(target, v); } };
    const before = read();
    try { fn(); persist(); } catch (e) { write(before); throw e; }
    const after = read(), what = typeof text === 'function' ? text() : text;
    paint();
    const box = api.bubble(head); line(box, what);
    const rec = {text: what, undo() {
      if (read() !== after) throw Error('Настройки уже изменились. Отменить нельзя.');
      write(before); persist(); paint(); if (last === rec) last = null;
    }};
    last = rec;
    api.undoButton(box, [rec], undone || 'Отменено · как было');
    return box;
  }

  // Куда встаёт новый раздел с названным временем: сутки без пропусков, соседи отдают своё. Не помещается — free: что можно.
  function fitIn(a) {
    if (typeof DayPeriods === 'undefined' || !DayPeriods.tile) return null;
    const r15 = x => Math.round(x / 15) * 15, A = r15(a.from), B = r15(a.to), own = DB.sections.filter(s => !locked(s));
    const w = DayPeriods.tile(own.map(s => ({s, k: s.k, a: s.a, b: s.b}))), n = w.length;
    if (!n || w[n - 1].b > 1440) return null;                                        // раздел через полночь: место выберется само
    let i = -1; while (i + 1 < n && w[i + 1].a < A) i++;
    const prev = w[i], next = w[i + 1];
    if (B - A >= 15 && (!prev || A - prev.a >= 15) && (!next || next.b - B >= 15)) return {a: A, b: B, prev: prev && prev.s, next: next && next.s};
    const from = prev ? prev.a + 15 : 0, to = next ? next.b - 15 : 1440;
    return {free: 'Можно, например, с ' + clock(from) + ' до ' + clock(to) + '.'};
  }

  // Вид шкалы — те же правила, что у переключателей в настройке шкалы (вид, отсчёт, число делений).
  const stepM = m => m.lo != null && m.hi != null;
  const shapeOf = m => stepM(m) ? {kind:'step', origin: m.lo < 0 ? 'mid' : String(m.lo), top: m.hi} : {kind:'smooth', origin: m.sm === 'mid' ? 'mid' : '0', top:3};
  const TOPS = () => typeof SC_TOP !== 'undefined' ? SC_TOP : {'0':[1, 10], '1':[2, 10], mid:[1, 5]};
  function reshape(api, m, ns) {
    const o = shapeOf(m), lim = TOPS()[ns.origin], same = () => api.bubble('У шкалы «' + m.t + '» уже так.');
    ns.top = Math.max(lim[0], Math.min(lim[1], ns.top));
    const mid = ns.origin === 'mid';
    if (ns.kind === 'smooth' && o.kind === 'smooth') {
      if (mid === (m.sm === 'mid')) return same();
      return edit(api, m, 'Шкала изменена', m.t + ' → плавно, ' + (mid ? 'от середины' : 'от начала'), () => { if (mid) m.sm = 'mid'; else delete m.sm; });
    }
    if (ns.kind === o.kind && ns.origin === o.origin && ns.top === o.top) return same();
    const old = {kind: o.kind, lo: stepM(m) ? m.lo : 1, hi: stepM(m) ? m.hi : 7}, byV = {}, w = [];
    if (stepM(m)) for (let v = m.lo; v <= m.hi; v++) byV[v] = (m.w || [])[v - m.lo] || '';
    const lo = mid ? -ns.top : ns.origin === '1' ? 1 : 0, shift = o.kind === 'step' && o.origin !== 'mid' && !mid && o.origin !== ns.origin;
    if (ns.kind === 'step') for (let v = lo; v <= ns.top; v++) w.push(shift ? ((m.w || [])[v - lo] || '') : (byV[v] || ''));
    const n = typeof scRecs === 'function' ? scRecs(m.k).n : 0;
    const text = m.t + ' → ' + (ns.kind === 'step' ? 'по делениям, от ' + lo + ' до ' + ns.top + ' · делений: ' + (ns.top - lo + 1) : 'плавно' + (mid ? ', от середины' : ''));
    const apply = () => edit(api, m, 'Шкала изменена', text, () => {
      if (n && typeof convertRecs === 'function') convertRecs(m.k, old);
      if (ns.kind === 'step') { m.lo = lo; m.hi = ns.top; m.w = w; delete m.sm; }
      else { delete m.lo; delete m.hi; m.w = DEFW.slice(); if (mid) m.sm = 'mid'; else delete m.sm; }
    });
    if (!n) return apply();
    api.ask('У шкалы «' + m.t + '» уже есть отметки. Новые настройки применятся только к следующим отметкам. Удалить старые отметки можно в журнале.',
      [{name:'Понятно', run: guard()(apply)}, {name:'Отмена', run: () => api.bubble('Хорошо, шкалу не меняю.')}]);
  }
  // Окно «Распечатать» в Журнале: то же, что открывают «Поделиться» и «Распечатать».
  function journalDlg(a, api, tail) {
    if (typeof jrDlgOpen !== 'function' || typeof go !== 'function') { api.bubble('Журнал отсюда открыть не могу. Руками: «Журнал» → кнопка «Поделиться» рядом с выбором периода.'); return; }
    go('trends');
    if (a.period && typeof jrSet === 'function') jrSet(a.period === 'today' ? {per:'today', a: todayISO()} : {per: a.period});
    jrDlgOpen('print');
    api.bubble('Открыл в Журнале окно «Распечатать»' + ({today:' за сегодня', week:' за неделю', month:' за месяц'}[a.period] || '') + '. Отметь галочками, что включить, и нажми «Распечатать». ' + tail);
  }
  function details(api, id, name) {
    if (typeof go !== 'function' || typeof document === 'undefined') { api.bubble('«' + name + '» — внизу экрана «Связи». Открыть отсюда пока не могу.'); return; }
    go('links');
    const d = el(id);
    if (!d || d.hidden) { api.bubble('Открыл «Связи». Строки «' + name + '» сейчас нет: она появляется, когда есть записи для расчёта.'); return; }
    d.open = true;
    try { d.scrollIntoView({block:'start'}); } catch (e) { /* прокрутка не обязательна */ }
    api.bubble('Открыл «Связи» и раскрыл «' + name + '».');
  }

  const RUN = {
    d3_journal_share(a, api) { journalDlg(a, api, 'Появится картинка с кнопкой «Поделиться» или «Скачать картинку». Отправляешь её ты.'); },
    d3_journal_print(a, api) { journalDlg(a, api, 'Получится картинка журнала: её можно сохранить или отправить.'); },
    d3_links_stats(a, api) { details(api, 'lkStats', 'Статистика'); },
    d3_links_how(a, api) { details(api, 'lkHow', 'Как читать «Связи»'); },
    d3_links_chart(a, api) {
      const tips = ' Масштаб — щипок двумя пальцами по графику, сдвиг — одним пальцем, двойное нажатие — весь период. Частота — кнопками под графиком.';
      if (typeof go !== 'function' || typeof document === 'undefined') { api.bubble('График пары — на экране «Связи».' + tips); return; }
      go('links');
      const pair = el('lkPair'), view = el('lkView'), card = el('lkPeriodicity'), done = [];
      if (!pair || pair.hidden || !view || !card || card.hidden) { api.bubble('График есть у вопроса «Отметка и шкала». Открыл «Связи»: выбери этот вопрос, отметку и шкалу.'); return; }
      if (a.view && view.value !== a.view) { view.value = a.view; view.dispatchEvent(new Event('change')); }
      if (a.view) done.push('вид графика — «' + (a.view === 'line' ? 'Линия' : 'Ступени') + '»');
      const reset = el('lkReset');
      if (a.reset) { if (reset && !reset.hidden) reset.click(); done.push('весь период'); }
      api.bubble('Открыл «Связи»' + (done.length ? ': ' + done.join(', ') : '') + '.' + tips);
    },
    d3_meal_time_why(a, api) {
      const box = api.bubble(linked() ? 'Время Завтрака, Обеда и Ужина приходит из Happy Meal, поэтому здесь оно под замком. Поменять его можно в Happy Meal. Выключишь связку с Happy Meal в настройках — замок пропадёт.'
        : 'Связка с Happy Meal сейчас выключена, замка нет: время меняется ручками на шкале времени раздела.');
      openBtn(api, box, null);
    },
    d3_restore(a, api) {
      const b = typeof document === 'undefined' ? null : document.querySelector('#toast.on .tU'), t = b && b.parentNode.firstChild ? b.parentNode.firstChild.textContent : '';
      if (b && /убран|удал|снят/i.test(t)) { b.click(); api.bubble('Вернул: ' + t + '.'); return; }
      if (last) { const r = last; r.undo(); api.bubble('Вернул как было: ' + r.text + '.'); return; }
      api.bubble('Кнопка «Вернуть» видна около 5 секунд после удаления и уже пропала. Скажи, что вернуть: «верни шкалу сонливость» или «добавь раздел Полдник».');
    },
    d3_reorder(a, api) {
      openBtn(api, api.bubble('Порядок меняется перетаскиванием за ручку — это пока только руками. ' + (a.what === 'sections' ? 'Разделы: зажми ручку в строке раздела и тяни.' : 'Раскрой раздел, открой «Настройка» у шкалы и тяни за три полоски.')), null, a.what === 'sections' ? 'order' : 'sections');
    },
    d3_icon(a, api, answer) {
      if (a.sub != null) return withSec(api, a.name, true, S => {
        const h = orig(answer, a.sub).slice(0, 60);
        edit(api, 'sections', 'Подпись раздела изменена', S.t + ': «' + h + '»', () => { S.h = h; });
      });
      const f = a.what === 'tag' ? [] : secs(a.name);
      openBtn(api, api.bubble('Иконку выбирают из сетки — это пока только руками. ' + (f.length === 1 ? 'Раскрой раздел «' + f[0].t + '» и нажми кружок слева от названия.'
        : a.what === 'tag' ? 'У тега — кружок рядом с названием в окне «Тег».' : 'У раздела — кружок слева от названия в раскрытой строке.')), f.length === 1 ? f[0].k : null, a.what === 'tag' ? null : 'name');
    },
    d3_scale_steps(a, api) {
      withScale(api, a.scale, m => {
        if (stepM(m)) {
          const sh = shapeOf(m), n = a.count != null ? a.count : m.hi - m.lo + 1 + a.delta, lim = TOPS()[sh.origin];
          const top = sh.origin === '0' ? n - 1 : sh.origin === '1' ? n : (n - 1) / 2, cnt = t => sh.origin === '0' ? t + 1 : sh.origin === '1' ? t : 2 * t + 1;
          if (top % 1 || top < lim[0] || top > lim[1]) { api.bubble('У шкалы «' + m.t + '» делений может быть от ' + cnt(lim[0]) + ' до ' + cnt(lim[1]) + (sh.origin === 'mid' ? ', число нечётное: поровну в обе стороны от середины' : '') + '.'); return; }
          reshape(api, m, {...sh, top}); return;
        }
        const w = (m.w && m.w.length >= 2 ? m.w : DEFW).slice(), n = a.count != null ? a.count : w.length + a.delta, max = typeof SMOOTH_MAX !== 'undefined' ? SMOOTH_MAX : 10;
        if (n === w.length) { api.bubble('У шкалы «' + m.t + '» уже ' + n + ' ступеней.'); return; }
        if (n > max || n < 2) { api.bubble('У плавной шкалы ступеней от 2 до ' + max + '.'); return; }
        if (n < w.length) { openBtn(api, api.bubble('У плавной шкалы «' + m.t + '» лишнюю ступень убирают свайпом влево по её строке: какую именно — выбираешь ты. Это пока только руками.'), null); return; }
        edit(api, m, 'Шкала изменена', m.t + ' → ступеней: ' + n + ' · новые пока подписаны цифрами', () => {
          if (typeof convertRecs === 'function') convertRecs(m.k, {kind:'smooth'});
          while (w.length < n) w.push(String(w.length + 1));
          m.w = w;
        });
      });
    },
    d3_scale_kind(a, api) {
      withScale(api, a.scale, m => {
        const o = shapeOf(m), ns = {...o};
        if (a.shape) ns.kind = a.shape;
        if (a.origin === 'mid') ns.origin = 'mid';
        else if (a.origin === 'start') ns.origin = o.origin === 'mid' ? '0' : o.origin;
        else if (a.origin) {
          if (ns.kind === 'smooth') { api.bubble('У плавной шкалы отсчёт — от начала или от середины.'); return; }
          if (o.kind === 'step' && o.origin !== 'mid' && o.origin !== a.origin) ns.top += a.origin === '1' ? 1 : -1;
          ns.origin = a.origin;
        }
        reshape(api, m, ns);
      });
    },
    d3_scale_good(a, api) {
      withScale(api, a.scale, m => {
        const W = {less:'меньше — лучше', mid:'баланс: хорошо посередине', more:'больше — лучше'};
        const cur = W[m.good] ? m.good : (typeof metricNeg === 'function' ? metricNeg(m) : m.neg) ? 'less' : 'more';
        if (cur === a.good) { api.bubble(m.t + ': уже «' + W[cur] + '».'); return; }
        edit(api, m, 'Зона «хорошо» изменена', m.t + ' → ' + W[a.good], () => { m.good = a.good; m.neg = a.good === 'less'; if (a.good === 'mid') m.mid = .5; else delete m.mid; });
      });
    },
    d3_tag_remove(a, api) {
      const f = secs(a.section); if (f.length !== 1) return false;
      const S = f[0], tg = pickBy(S.tags || [], a.tag, t => t); if (tg.length !== 1) return false;
      edit(api, 'sections', 'Тег убран из раздела', '«' + tg[0] + '» · ' + S.t + ' · прошлые отметки остались', () => { S.tags.splice(S.tags.indexOf(tg[0]), 1); }, 'Отменено · тег «' + tg[0] + '» снова в «' + S.t + '»');
    },
    // Новый раздел встаёт как от кнопки «＋ Добавить период»: половина самого длинного своего раздела, место — по времени.
    d3_section_add(a, api, answer) {
      if (!a.name) { const say = 'Как назвать раздел? Например: «добавь раздел Полдник».'; if (globalThis.DayGuide) DayGuide.self({say}); else api.bubble(say); return; }   // название можно ответить следом
      const t = cap(orig(answer, a.name)).slice(0, 40);
      if (DB.sections.some(s => norm(s.t) === norm(t))) { api.bubble('Раздел «' + t + '» уже есть.'); return; }
      let N, near = '';
      const w = a.from != null && fitIn(a);
      if (w && !w.a) {
        api.bubble('С ' + clock(a.from) + ' до ' + clock(a.to) + ' раздел «' + t + '» не помещается между соседними. ' + w.free);
        if (globalThis.DayGuide) DayGuide.waitTime(t);
        return;
      }
      const box = edit(api, 'sections', 'Раздел добавлен', () => '«' + t + '»' + (N.a != null ? ' · ' + clock(N.a) + '–' + clock(N.b) : '') + near + ' · шкалы и теги пока не выбраны', () => {
        N = {k: 's' + Date.now(), t, h:'', scales:[], tags:[]};
        let at = DB.sections.length;
        if (w) {
          const was = new Map(DB.sections.map(s => [s, s.a + '-' + s.b]));
          N.a = w.a; N.b = w.b; if (w.prev) w.prev.b = N.a; if (w.next) w.next.a = N.b;
          DayPeriods.tile(DB.sections.filter(s => !locked(s)).concat(N));
          const moved = DB.sections.filter(s => !locked(s) && was.get(s) !== s.a + '-' + s.b).map(s => s.t + ' ' + clock(s.a) + '–' + clock(s.b));
          if (moved.length) near = ' · соседние: ' + moved.join(', ');
          const r = DayPeriods.rows().find(x => typeof x.a === 'number' && x.a > N.a); if (r) at = DB.sections.indexOf(r.s);
        } else
        if (typeof DayPeriods !== 'undefined' && DayPeriods.tile) {
          const len = o => Math.min(o.b, 1440) - o.a; let L = null;
          DayPeriods.tile(DB.sections.filter(s => !locked(s))).forEach(o => { if (!L || len(o) > len(L)) L = o; });
          if (L && len(L) >= 30) {
            const cut = Math.round((L.a + Math.min(L.b, 1440)) / 30) * 15; N.a = cut; N.b = L.b; L.b = cut;
            const r = DayPeriods.rows().find(x => typeof x.a === 'number' && x.a > N.a); if (r) at = DB.sections.indexOf(r.s);
          }
        }
        DB.sections.splice(at < 0 ? DB.sections.length : at, 0, N);
        if (typeof DayPeriods !== 'undefined' && DayPeriods.rows) DayPeriods.rows();   // края соседей встают сразу: иначе их поправит первый же показ страницы, и «Отменить» решит, что настройки изменились
      }, 'Отменено · раздел «' + t + '» убран');
      if (box && globalThis.DayGuide) api.button(box, 'Покажи', () => { DayGuide.see(N.k); });
    },
    d3_section_rename(a, api, answer) {
      return withSec(api, a.from, a.sure, S => {
        const t = cap(orig(answer, a.to)).slice(0, 40), old = S.t;
        if (norm(t) === norm(old)) { api.bubble('Раздел уже называется «' + old + '».'); return; }
        if (DB.sections.some(x => x !== S && norm(x.t) === norm(t))) { api.bubble('Такое название уже есть: «' + t + '».'); return; }
        edit(api, 'sections', 'Раздел переименован', '«' + old + '» → «' + t + '»', () => { S.t = t; }, 'Отменено · снова «' + old + '»');
      });
    },
    d3_section_delete(a, api) {
      return withSec(api, a.name, true, S => {
        if (MEALK.includes(S.k)) { api.bubble('У Завтрака, Обеда и Ужина кнопки удаления нет: они связаны с Happy Meal.'); return; }
        if (DB.sections.length < 2) { api.bubble('«' + S.t + '» — единственный раздел, его оставлю.'); return; }
        edit(api, 'sections', 'Раздел удалён', '«' + S.t + '» · его отметки остались в данных', () => { DB.sections.splice(DB.sections.indexOf(S), 1); }, 'Отменено · раздел «' + S.t + '» на месте');
      });
    },
    // Время: как ручки на шкале — начало двигает конец предыдущего раздела, конец — начало следующего; сутки без пропусков.
    d3_section_time(a, api) {
      return withSec(api, a.section, a.sure, S => {
        if (locked(S)) { api.bubble('Время «' + S.t + '» приходит из Happy Meal и меняется там.'); return; }
        const hand = t => openBtn(api, api.bubble(t + ' Это пока только руками: ручки на шкале времени раздела.'), S.k);
        if (typeof DayPeriods === 'undefined' || !DayPeriods.tile) return hand('Шкалы времени сейчас нет.');
        const r15 = x => Math.round(x / 15) * 15, A = r15(a.from), B = r15(a.to), c = DB.sections.filter(s => !locked(s)).map(s => ({k: s.k, a: s.a, b: s.b}));
        let w = DayPeriods.tile(c);
        const i = w.findIndex(x => x.k === S.k), n = w.length;
        if (n < 2) return hand('«' + S.t + '» — единственный свой раздел и занимает все сутки.');
        if (w[n - 1].b > 1440) return hand('Последний раздел идёт через полночь.');
        const lo = i ? w[i - 1].a + 15 : 0, hi = i < n - 2 ? w[i + 2].a - 15 : i < n - 1 ? 1425 : 1440;
        if (B - A < 15 || (i && A < lo) || B > hi) return hand('С ' + clock(A) + ' до ' + clock(B) + ' раздел «' + S.t + '» не помещается между соседними.');
        if (i) w[i].a = A;
        if (i < n - 1) w[i + 1].a = B;
        w = DayPeriods.tile(c);
        const by = {}; c.forEach(x => { by[x.k] = x; });
        const me = by[S.k], moved = DB.sections.filter(s => by[s.k] && s !== S && (s.a !== by[s.k].a || s.b !== by[s.k].b)).map(s => s.t + ' ' + clock(by[s.k].a) + '–' + clock(by[s.k].b));
        edit(api, 'sections', 'Время раздела изменено', S.t + ': ' + clock(me.a) + '–' + clock(me.b) +
          (me.a !== A || me.b !== B ? ' · разделы делят сутки без пропусков: первый начинается в 00:00, последний кончается в 24:00' : '') + (moved.length ? ' · соседние: ' + moved.join(', ') : ''),
          () => { DB.sections.forEach(s => { if (by[s.k]) { s.a = by[s.k].a; s.b = by[s.k].b; } }); }, 'Отменено · время разделов как было');
      });
    },
    d3_section_days(a, api) {
      return withSec(api, a.section, a.sure, S => {
        if (!a.days.length) { api.bubble('Какие дни поставить? Например: «раздел ' + S.t + ' только по будням».'); return; }
        const WD = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'], all = a.days.length === 7, cur = Array.isArray(S.days) && S.days.length && S.days.length < 7 ? S.days : null;
        const text = all ? 'каждый день' : [1, 2, 3, 4, 5, 6, 0].filter(d => a.days.includes(d)).map(d => WD[d]).join(', ');
        if (all ? !cur : cur && cur.length === a.days.length && a.days.every(d => cur.includes(d))) { api.bubble(S.t + ': уже ' + text + '.'); return; }
        edit(api, 'sections', 'Дни раздела изменены', S.t + ' → ' + text, () => { if (all) delete S.days; else S.days = a.days.slice(); });
      });
    }
  };

  function run(action, api, answer) {
    const f = RUN[action && action.kind];
    if (!f) return false;
    const free = /^d3_(?:links|reorder|meal|restore)/.test(action.kind);
    if (!free && (typeof DB === 'undefined' || typeof todayISO !== 'function')) { api.bubble(OFF); return true; }
    return f(action, api, String(answer || '')) !== false;
  }

  const M = {id:'d3', match, run};
    /* Стык (Claude, 19.12.2026, набор «Поменять настройки»): «убери тег … из …» бот Day уже делает сам. */
  const match0 = M.match;
  M.match = text => { const a = match0(text); return a && a.kind === 'd3_tag_remove' ? null : a; };
(globalThis.DayBotMore = globalThis.DayBotMore || []).push(M);
  if (typeof module !== 'undefined') module.exports = M;
})();
