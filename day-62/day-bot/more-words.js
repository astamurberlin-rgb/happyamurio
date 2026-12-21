/* Day-бот · личные слова для тегов (схема Астамура 18–19.12.2026, «Делай в лаборатории» 19.12.2026).
   Человек называет отметку по-своему: «выпил утренние таблетки», «белая таблетка — это ламотриджин». Слово живёт только
   у этого человека, в настройках Day (DB.myWords), на всех его устройствах. Правила одни для всех тегов.
   - «X — это Y», «X значит Y», «запомни: X — это Y», «я так называю» после отметки — запоминаем сразу.
   - Бот не понял фразу с «выпил», «принял», «отметь» — спрашивает кнопками, какой тег, и предлагает «Запомнить?».
     Не ответил, а в следующий раз выбрал то же — запоминаем сами, с «Забыть». Повтор считается только подряд.
     «Нет» — слово больше не предлагается и само не запоминается; прямая просьба запомнить — запоминается.
   - Общие слова («таблетку», «лекарство», «препарат») не запоминаются никогда: от «утренние таблетки» остаётся «утренние».
   - Слово ведёт только к тегам, которые сейчас есть у человека. Тег удалён — слово молчит; переименован — переходит.
   - «Мои слова» — список с кнопками «Забыть», «забудь утренние» — удалить слово, старые отметки остаются.
   Перед разбором отметки (tags.js) слово человека меняется на название тега в любой форме.
   Экран «Мои слова» в Настройках, Haiku и база названий лекарств — следующие шаги. — Claude · 21.12.2026 */
(function () {
  'use strict';
  const LIMIT = 300;
  const GENERIC = /^(?:таблет\S*|лекарств\S*|препарат\S*|пилюл\S*|капсул\S*|колес\S*|доз[ауые]|мои|мой|моя|свои|свой|своя|все|всё|всю)$/u;
  const ACTION = /^(?:выпил\S*|выпила|пил|пила|принял\S*|приняла|принимал\S*|проглотил\S*|закинул\S*|отметь|отметить|отметил\S*|поставь|запиши)$/u;
  const NOT_WORD = /^(?:не|нет|да|и|а|но|я|утром|вечером|днем|днём|ночью|сегодня|вчера|завтра|сейчас|уже|ещё|еще|в|на|с|у|за|по|до|после|перед|г|мг|мл|шт|штук\S*|пол|один|одну|две|два|три|раз)$/u;
  const COMMAND = /^(?:удали\S*|отмени\S*|забудь|покажи|запомни|сотри|убери|отметь|запиши|поставь|сколько|что|как|где|когда)$/u;
  const norm = s => String(s == null ? '' : s).toLowerCase().replace(/ё/g, 'е');
  const clean = s => norm(s).replace(/[^\p{L}\p{N}-]+/gu, ' ').replace(/\s+/g, ' ').trim();
  const words = s => clean(s).split(' ').filter(Boolean);
  const stem = w => { if (w.length < 5) return w; const s = w.replace(/(?:ыми|ими|ами|ями|ого|его|ому|ему|ые|ие|ая|яя|ое|ее|ый|ий|ой|ей|ых|их|ым|им|ую|юю|ов|ев|ам|ям|ах|ях|ом|ем|а|я|о|е|ы|и|у|ю|ь|й)$/u, ''); return s.length >= 3 ? s : w; };
  const rxq = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  /* ключ слова: значимые слова фразы без глаголов приёма, общих слов и служебных; null — запоминать нечего */
  function keyOf(text) {
    const own = words(text).filter(w => !ACTION.test(w) && !GENERIC.test(w) && !NOT_WORD.test(w));
    if (!own.length || own.length > 3 || own.some(w => COMMAND.test(w) || /\d/.test(w))) return null;
    const said = words(text).filter(w => !ACTION.test(w) && !NOT_WORD.test(w) && !/^(?:мои|мой|моя|свои|свой|своя)$/u.test(w));
    return {key:own.map(stem).join(' '), w:(said.length <= 4 ? said : own).join(' ')};
  }
  const db = () => (typeof DB !== 'undefined' && DB) ? DB : null;
  const store = () => { const d = db(); return d && d.myWords && typeof d.myWords === 'object' && !Array.isArray(d.myWords) ? d.myWords : {}; };
  const refused = () => { const d = db(); return (d && d.myWordsNo) || {}; };
  const seenAll = () => { const d = db(); return (d && d.myWordsSeen) || {}; };
  const allTags = () => { const d = db(); return d && Array.isArray(d.tags) ? d.tags : []; };
  const liveTags = list => (list || []).filter(t => allTags().includes(t));
  function entries() {
    return Object.entries(store()).map(([k, e]) => ({k, e})).filter(x => x.e && x.e.w && liveTags(x.e.tags).length);
  }
  /* слово человека в любой форме; за ним может идти общее слово («утренних таблеток») */
  function formRx(key) {
    const parts = key.split(' ').map(s => rxq(s) + '[\\p{L}]{0,4}');
    return new RegExp('(^|\\s)' + parts.join('\\s+') + '(?:\\s+(?:таблет|лекарств|препарат|пилюл|капсул|доз)[\\p{L}]*)?(?=\\s|$)', 'gu');
  }
  /* фраза → та же фраза, где слова человека заменены названиями тегов; негативы и вопросы не трогаем */
  function swap(raw) {
    const list = entries();
    if (!list.length || typeof raw !== 'string') return raw;
    let text = ' ' + norm(raw) + ' ', hit = false;
    for (const {k, e} of list.sort((a, b) => b.k.length - a.k.length)) {
      const names = liveTags(e.tags);
      text = text.replace(formRx(k), (m, lead) => { hit = true; return lead + names.join(' и '); });
    }
    return hit ? text.replace(/\s+/g, ' ').trim() : raw;
  }
  /* «Ламотриджин», «ламотриджин и витамин D» → названия тегов человека; не все нашлись — null */
  function tagsOf(text) {
    const parts = clean(text).split(/\s*(?:\sи\s|,)\s*/u).map(p => p.trim()).filter(Boolean);
    if (!parts.length) return null;
    const out = [];
    for (const part of parts) {
      const want = part.split(' ').map(stem).join(' ');
      const hit = allTags().filter(t => clean(t) === part || words(t).map(stem).join(' ') === want);
      if (hit.length !== 1) return null;
      if (!out.includes(hit[0])) out.push(hit[0]);
    }
    return out;
  }
  function isTagName(text) { const c = clean(text); return allTags().some(t => clean(t) === c); }

  /* ── запись: через настройки Day (marks.js), с «Отменить» ── */
  const M = () => (typeof DayChatMarks !== 'undefined' && DayChatMarks.changeWords) ? DayChatMarks.changeWords : null;
  function put(key, w, tags) {
    const change = M(); if (!change) throw Error('Сейчас изменить нельзя: открой последнюю версию Day.');
    if (!store()[key] && entries().length >= LIMIT) throw Error('Своих слов уже ' + entries().length + ', больше не помещается. Скажи «мои слова» и убери лишние.');
    return change(() => {
      DB.myWords = {...store(), [key]:{w, tags:[...tags], at:typeof todayISO === 'function' ? todayISO() : ''}};
      if (DB.myWordsNo && DB.myWordsNo[key]) { const n = {...DB.myWordsNo}; delete n[key]; if (Object.keys(n).length) DB.myWordsNo = n; else delete DB.myWordsNo; }
      if (DB.myWordsSeen && DB.myWordsSeen[key]) { const n = {...DB.myWordsSeen}; delete n[key]; if (Object.keys(n).length) DB.myWordsSeen = n; else delete DB.myWordsSeen; }
    });
  }
  function drop(key) {
    const change = M(); if (!change) throw Error('Сейчас изменить нельзя: открой последнюю версию Day.');
    return change(() => { const n = {...store()}; delete n[key]; if (Object.keys(n).length) DB.myWords = n; else delete DB.myWords; });
  }
  function refuse(key, w) {
    const change = M(); if (!change) return {undo() {}};
    return change(() => {
      DB.myWordsNo = {...refused(), [key]:w};
      if (DB.myWordsSeen && DB.myWordsSeen[key]) { const n = {...DB.myWordsSeen}; delete n[key]; if (Object.keys(n).length) DB.myWordsSeen = n; else delete DB.myWordsSeen; }
    });
  }
  const sameTags = (a, b) => a.length === b.length && a.every(t => b.includes(t));
  /* выбор кнопкой после «Какой тег отметить?»: {auto} — второй одинаковый выбор подряд, слово запомнено;
     {offer} — спросить «Запомнить?»; null — молчать (общее слово, «Нет», уже знаем) */
  function picked(text, tags) {
    const k = keyOf(text); if (!k || !tags.length || isTagName(k.w)) return null;
    if (refused()[k.key]) return null;
    const known = store()[k.key];
    if (known && sameTags(liveTags(known.tags), tags)) return null;
    const last = seenAll()[k.key];
    const change = M(); if (!change) return null;
    if (last && sameTags(last, tags)) {
      const memo = put(k.key, k.w, tags);
      return {auto:true, w:k.w, tags, undo:memo.undo};
    }
    try { change(() => { DB.myWordsSeen = {...seenAll(), [k.key]:[...tags]}; }); } catch (e) { return null; }
    return {offer:true, w:k.w, key:k.key, tags};
  }
  const quote = tags => tags.map(t => '«' + t + '»').join(' и ');

  /* ── разговор: научить, список, забыть ── */
  const TEACH = /^(?:(?:запомни|запомните|учти|знай)[\s,:]+(?:что\s+)?)?(.+?)\s*(?:—|–|\s-\s|\sэто\s|\sзначит\s|\sозначает\s)\s*(?:это\s+)?(?:мой\s+|моя\s+|мои\s+|тег\s+|отметка\s+)?(.+)$/u;
  const CALL = /^(?:(?:я|мы)\s+)?(?:так\s+)?(?:называю|называем|зову|говорю)\s+(.+?)\s+(.+)$/u;
  const SO_CALL = /^(?:это\s+)?(?:я|мы)\s+так\s+(?:называю|называем|говорю|зову)$/u;
  const LIST = /^(?:(?:покажи|какие|открой|дай)\s+)?(?:у меня\s+)?(?:мои|свои)\s+(?:слова|синонимы|названия)(?:\s+для\s+(?:тегов|отметок))?$|^какие\s+(?:мои\s+)?слова\s+ты\s+(?:знаешь|запомнил)$|^что\s+ты\s+запомнил\s+из\s+моих\s+слов$/u;
  const FORGET = /^(?:забудь|забыть|удали|убери|сотри)\s+(?:мое\s+|моё\s+|свое\s+|своё\s+)?(?:слово\s+)?(.+)$/u;
  let lastWord = null;   // последняя отметка ботом: {text, tags} — для «я так называю»
  function match(text) {
    const q = norm(text).replace(/[?!.…]+$/g, '').replace(/[«»"„“”]/g, '').trim();
    if (!q) return null;
    if (LIST.test(q)) return {kind:'list'};
    if (SO_CALL.test(q)) return lastWord ? {kind:'teach', text:lastWord.text, tags:lastWord.tags} : null;
    let m = q.match(FORGET);
    if (m) {
      const k = keyOf(m[1]), hit = k && Object.keys(store()).includes(k.key) ? k.key : entries().find(x => clean(x.e.w) === clean(m[1]))?.k;
      return hit ? {kind:'forget', key:hit} : null;
    }
    m = q.match(CALL);
    if (m) {   // «я называю ламотриджин белой» / «белой я называю ламотриджин» — одна из частей должна быть тегом
      const a = tagsOf(m[1]), b = tagsOf(m[2]);
      if (a && !b) return teachOf(m[2], a);
      if (b && !a) return teachOf(m[1], b);
      return null;
    }
    m = q.match(TEACH);
    if (m) { const tags = tagsOf(m[2]); return tags ? teachOf(m[1], tags) : null; }
    return null;
  }
  function teachOf(said, tags) {
    if (isTagName(said)) return null;
    const k = keyOf(said);
    return k ? {kind:'teach', text:said, tags} : {kind:'generic', text:said};
  }
  function listReply(api) {
    const L = entries().sort((a, b) => a.e.w.localeCompare(b.e.w, 'ru'));
    if (!L.length) { api.bubble('Своих слов пока нет. Скажи, например: «белая таблетка — это Лекарство», и я запомню.'); return; }
    const box = api.bubble('Твои слова (их знаешь только ты и я):');
    for (const x of L.slice(0, 12)) { const line = document.createElement('strong'); line.textContent = '«' + x.e.w + '» — ' + liveTags(x.e.tags).join(', '); box.append(line); }
    if (L.length > 12) { const line = document.createElement('strong'); line.textContent = 'И ещё ' + (L.length - 12) + '.'; box.append(line); }
    for (const x of L.slice(0, 6)) api.button(box, 'Забыть «' + x.e.w + '»', () => forget(api, x.k));
  }
  function forget(api, key) {
    const e = store()[key]; if (!e) { api.bubble('Такого слова нет.'); return; }
    let memo; try { memo = drop(key); } catch (err) { api.bubble(err.message); return; }
    api.undoButton(api.bubble('Забыл «' + e.w + '». Старые отметки остались.'), [memo], 'Отменено · слово на месте');
  }
  function teach(api, text, tags) {
    const k = keyOf(text); if (!k) { api.bubble('Общие слова вроде «таблетка» не запоминаю: скажи, какая именно, например «белая таблетка — это Лекарство».'); return; }
    const was = store()[k.key];
    let memo; try { memo = put(k.key, k.w, tags); } catch (err) { api.bubble(err.message); return; }
    const txt = was && !sameTags(liveTags(was.tags), tags)
      ? 'Запомнил по-новому: «' + k.w + '» — это ' + quote(tags) + ' (раньше было ' + quote(liveTags(was.tags)) + '), только для тебя.'
      : 'Запомнил: «' + k.w + '» — это ' + quote(tags) + ', только для тебя.';
    api.undoButton(api.bubble(txt), [memo], 'Отменено · слово не запомнено');
  }
  function run(a, api) {
    if (a.kind === 'list') { listReply(api); return true; }
    if (a.kind === 'forget') { forget(api, a.key); return true; }
    if (a.kind === 'generic') { api.bubble('Общие слова вроде «таблетка» не запоминаю: скажи, какая именно, например «белая таблетка — это Лекарство».'); return true; }
    if (a.kind === 'teach') {
      if (typeof writeGuard === 'function' && writeGuard()) { api.bubble('Сейчас изменить нельзя: войди в аккаунт или открой последнюю версию приложения.'); return true; }
      teach(api, a.text, a.tags); return true;
    }
    return false;
  }
  globalThis.DayMyWords = {keyOf, swap, picked, refuse, put, tagsOf, entries, quote, remember(text, tags) { lastWord = text ? {text, tags} : null; }};
  const MOD = {id:'words', early:true, match, run};
  (globalThis.DayBotMore = globalThis.DayBotMore || []).push(MOD);
  if (typeof module !== 'undefined') module.exports = MOD;
})();
