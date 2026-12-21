/* Amurio · общая база знаний ботов Day, Meal и Sport (решение Астамура 21.12.2026).
   Как связаны сон, еда, тренировки, вода, вес и самочувствие: короткие ответы своими словами по справочникам
   госорганов здравоохранения и страховых для населения, научные обзоры — подкрепление. Данные — shared/happy-knowledge-ru.js
   (HappyKnowledgeData), источники каждого ответа там же; документ источников — bot-libraries/knowledge/README.md.
   Бот берёт из базы только один, самый подходящий к вопросу ответ, а не всё подряд. Вопрос о знаниях без ответа в базе
   бот записывает в список (misses) в дневнике аккаунта: по нему базу и правила учат дальше (Haiku — после экрана согласия).
   Только чтение: записей человека модуль не читает и не пишет. — Claude · 21.12.2026 */
(function (root) {
  'use strict';
  const MISS_KEY = 'happy-knowledge-misses', MISS_MAX = 300;   // MISS_KEY — прежнее место в браузере, только для переезда
  const norm = s => ' ' + String(s == null ? '' : s).toLowerCase().replace(/ё/g, 'е')
    .replace(/[«»"„“”!?.,;:()…\-–—]+/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
  const tokens = t => t.trim().split(' ').filter(Boolean);
  // Вопрос о знаниях: знак вопроса или вопросительные слова (голосом знак вопроса часто теряется).
  const ASK = /(?:^| )(?:как|почему|зачем|отчего|сколько|скока|скоко|когда лучше|что лучше|что важнее|что будет|что делать|что есть|что пить|что съесть|что можно|какой|какая|какие|какую|каким|каком|какого|каких|кому|стоит ли|можно ли|нужно ли|надо ли|правда ли|нормально ли|это нормально|полезн\S*|вредн\S*|влия\S*|помога\S*|мешает|мешают|бывает ли|есть ли смысл|есть смысл|имеет смысл|или нет|ли|расскаж\S*|объясни)(?: |$)/u;
  // Вопрос о своих записях («сколько я спал за неделю?») — это дело приложения, не базы знаний.
  const OWN = / (?:я|мне|меня|мной|мой|моя|мое|мое|мои|моих|моим|моему|моем|моей|моего|мою|у меня) /u;
  const OWN_DATA = / (?:сегодня|вчера|позавчера|за неделю|за месяц|за день|за вчера|на этой неделе|на прошлой неделе|сделал|сделала|отметил|отметила|записал|записала|было ли|были ли|был ли|сколько раз я|сколько я|что я|когда я|покажи|сравни)/u;
  const STRONG = / (?:почему|влия\S*|стоит ли|можно ли|нужно ли|надо ли|нормально ли|это нормально|есть смысл|есть ли смысл|опасно ли|вредно ли|полезно ли|или нет)/u;
  const SOURCE = / (?:откуда (?:это|ты|вы|такие|информац|данные|знаешь|взял)|источник\S*|где (?:это )?(?:прочитал|взял|написано)|на ч[её]м основан\S*|кто (?:так )?(?:сказал|говорит)|пруф\S*|докажи)/u;
  const D = () => root.HappyKnowledgeData || {G: {}, E: [], S: {}};
  let last = null;   // последний ответ из базы: на «откуда это?» бот называет его источники

  function term(t, text, list) {
    const x = norm(t).trim();
    if (!x) return false;
    if (x.includes(' ') || /[^a-zа-я]/u.test(x)) return text.includes(' ' + x + ' ') || text.includes(' ' + x);
    return x.length <= 3 ? list.includes(x) : list.some(w => w.startsWith(x));
  }
  function group(spec, text, list) {
    const G = D().G;
    return spec.split('|').some(p => /^[A-Z_]+$/.test(p) ? (G[p] || []).some(t => term(t, text, list)) : term(p, text, list));
  }
  const STOP = new Set(['это','этот','если','чтобы','когда','какой','какая','какие','можно','нужно','лучше','почему','сколько','потом','после','перед','очень','всего','тоже','только','просто','вообще','сейчас','будет','было','есть','быть','меня','мне','тебя','себя','ещё','еще','или','для','при','что','как','так','там','тут','уже','вот','надо','ли','на','не','по','от','до','за','из','в','и','а','но','же','бы','то','с','у','о','об','к','я','ты','он','она','мы','вы','они']);
  const stem = w => w.length > 5 ? w.slice(0, 5) : w;
  const stems = s => new Set(tokens(norm(s)).filter(w => w.length > 2 && !STOP.has(w)).map(stem));
  let IDF = null, MIN_SIM = +(root.HAPPY_KNOWLEDGE_MIN_SIM || 6), MIN_ANY = +(root.HAPPY_KNOWLEDGE_MIN_ANY ?? 0);
  function index() {
    if (IDF && IDF.n === D().E.length) return IDF;
    const df = new Map(), docs = new Map();
    for (const e of D().E) {
      const st = stems([e.q, ...(e.x || [])].join(' '));
      docs.set(e.id, st);
      for (const s of st) df.set(s, (df.get(s) || 0) + 1);
    }
    const n = D().E.length;
    IDF = {n, docs, idf: s => Math.log((n + 1) / ((df.get(s) || 0) + 0.5))};
    return IDF;
  }
  // Слабые признаки вопроса («можно», «правда», «связаны», «лучше») — только если во фразе нет глагола прошедшего
  // времени («спал плохо, настроение лучше» — это запись дня, а не вопрос).
  const WEAK = /(?:^| )(?:норм|можно|правда|это правда|правда что|связан\S*|связь|повлия\S*|наладит\S*|плохо ли|это плохо|лучше|реально|норма|стоит|может|какому|какое|чем|откуда|вернуть|убрать|исправить)(?: |$)/u;
  const PAST = /(?:^| )[а-я]{2,}(?:ал|ял|ел|ил|ул|ыл|ала|яла|ела|ила|ула|ыла|али|или|ели|лся|лась)(?: |$)/u;
  const isQuestion = raw => { const t = norm(raw); return /\?\s*$/u.test(String(raw || '').trim()) || ASK.test(t) || (WEAK.test(t) && !PAST.test(t)); };
  // Вопрос о записях за срок («сколько кофе за неделю», «как часто была тренировка в этом месяце») и команды боту.
  const SCOPE = / (?:сегодня|сегодняшн\S*|вчера|позавчера|за неделю|за месяц|за год|за день|за выходные|в этом месяце|в прошлом месяце|на этой неделе|на прошлой неделе|за последн\S*|за \d+|за (?:два|две|три|четыре|пять|шесть|несколько|пару|полгода|полтора)|с первого|с начала|изменил\S*|разница (?:в|с|между)|на сч[её]тчике|с \d|по \d+ (?:янв|фев|мар|апр|ма[йя]|июн|июл|авг|сен|окт|ноя|дек)\S*|в (?:январе|феврале|марте|апреле|мае|июне|июле|августе|сентябре|октябре|ноябре|декабре)|в понедельник|во вторник|в среду|в четверг|в пятницу|в субботу|в воскресенье|был|была|было|были|отмечал\S*|записан\S*) /u;
  const COMMAND = /^ (?:переименуй|удали|убери|поменяй|замени|добавь|создай|покажи|запиши|отметь|поставь|перенеси|исправь|сравни|выгрузи|скачай|открой|напомни)\S* /u;
  // Состав продукта («сколько белка в твороге») — к базе продуктов Meal; кофеин в напитках есть в базе знаний.
  const FOODQ = / (?:сколько|есть ли|много ли|какой|какая)\s.+\sв (?!день|неделю|сутки|час|раз|месяц|среднем|норме|норму|зал|окно|голодное|жару|жарк\S*|выходные|будни|обед|ужин|завтрак|туалет|глазах|груди|горле|голове)\S+ $/u;
  const ownData = text => FOODQ.test(text) && !/ кофеин/u.test(text) || COMMAND.test(text) || ((SCOPE.test(text) || OWN.test(text)) && !STRONG.test(text));

  /* Лучший ответ на вопрос или null. Сначала ворота: все группы need должны найтись во фразе. Из прошедших — тот,
     с чьим вопросом и примерами у фразы больше общих редких слов (вес слова — насколько оно редкое в базе),
     плюс немного за слова also и число ворот. */
  function find(raw) {
    const text = norm(raw), list = tokens(text);
    if (!isQuestion(raw) || ownData(text)) return null;
    const own = stems(raw), I = index(), sure = /\?\s*$/u.test(String(raw).trim()) || ASK.test(text);
    let best = null, top = -1;
    for (const e of D().E) {
      if (!e.need.length) continue;
      const hit = e.need.filter(g => group(g, text, list)).length;
      if (!hit) continue;
      let sim = 0; for (const s of own) if (I.docs.get(e.id).has(s)) sim += I.idf(s);
      // Все ворота — уверенно; часть ворот — только если слов с вопросом и примерами общих много.
      // Часть ворот — только у явного вопроса («?», «как», «почему»…) и при многих общих словах; «итог дня норм» — запись.
      if (hit < e.need.length && (!sure || sim < MIN_SIM * (e.need.length - hit))) continue;
      if (sim < MIN_ANY) continue;   // мало общих слов с вопросом и примерами — лучше честное «не знаю», чем соседний ответ
      const also = (e.also || []).filter(g => group(g, text, list)).length;
      const score = sim + also * 1.5 + hit * 2 - (e.need.length - hit) * 3;
      if (score > top) { top = score; best = e; }
    }
    return best;
  }
  function emergency() {
    const E = D().emergency || {};
    let z = ''; try { z = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { z = ''; }
    if (E[z]) return E[z];
    let best = ''; for (const k in E) if (k.slice(-1) === '/' && z.startsWith(k) && k.length > best.length) best = k;
    return best ? E[best] : '112';
  }
  // Источники ответа: сначала справочники для населения (до двух), потом научные (до двух). {t, url}
  function sources(e) {
    const S = D().S || {}, org = p => String(p.org).replace(/\s*\(.*?\)\s*/g, ' ').trim() + (p.country ? ' (' + p.country + ')' : '');
    const pub = (e.p || []).slice(0, 2).map(p => ({t: org(p), url: p.u || ''}));
    const sci = (e.s || []).slice(0, 2).map(id => S[id]).filter(Boolean).map(x => ({t: x.t || x, url: x.u || ''}));
    const seen = new Set();
    return [...pub, ...sci].filter(x => !seen.has(x.t) && seen.add(x.t));
  }
  function sourceLine(e) {
    const all = sources(e).map(x => x.t);
    return all.length ? D().words.source.replace('%s', all.join('; ')) : D().words.noSource;
  }
  /* answer(фраза) → {id, text, med, urgent} или null. На «откуда это?» сразу после ответа из базы — источники. */
  function answer(raw, opts = {}) {
    const W = D().words || {};
    if (last && SOURCE.test(norm(raw)) && Date.now() - last.at < 15 * 60e3) return {id: last.e.id, kind: 'source', text: sourceLine(last.e)};
    const e = find(raw);
    if (!e) return null;
    last = {e, at: Date.now(), app: opts.app || ''};
    if (e.urgent) return {id: e.id, kind: 'urgent', urgent: true, text: W.urgent.replace('%n', opts.emergency || emergency())};
    // После ответа — что можно отметить и где (Астамур 21.12.2026: бот помогает отметить). В своём приложении — «здесь».
    let text = e.a;
    if (e.rec && W.recHere) text += '\n' + (e.rec[0] === opts.app ? W.recHere.replace('%s', e.rec[1]) : W.recThere.replace('%a', W.apps[e.rec[0]]).replace('%s', e.rec[1]));
    return {id: e.id, kind: e.med ? 'med' : 'fact', med: !!e.med, text, rec: e.rec || null, sources: sources(e)};
  }
  /* Вопрос о знаниях, на который в базе ответа нет: в список, чтобы потом научить базу и правила.
     Список — личный: лежит в дневнике аккаунта (приложение подключает его через useStore), а не в общей памяти
     браузера, где его видел бы другой профиль на этом устройстве (21.12.2026). Без useStore — только в памяти страницы. */
  let memory = [], store = null;
  function useStore(s) { store = s && typeof s.read === 'function' && typeof s.write === 'function' ? s : null; }
  function misses() { try { const l = store ? store.read() : memory; return Array.isArray(l) ? l.slice() : []; } catch (e) { return []; } }
  function miss(raw, app) {
    if (!isQuestion(raw)) return false;
    const list = misses();
    list.push({at: new Date().toISOString(), app: app || '', said: String(raw).slice(0, 300)});
    const next = list.slice(-MISS_MAX);
    try { if (store) store.write(next); else memory = next; return true; } catch (e) { return false; }
  }
  // Вопрос о знаниях, похожий на запись («как недосып влияет на подходы?»): записывать нельзя, это вопрос.
  const knowledgeAsk = raw => isQuestion(raw) && !ownData(norm(raw)) && (/\?\s*$/u.test(String(raw).trim()) || STRONG.test(norm(raw)) || / (?:как|почему|зачем|сколько нужно|что лучше) /u.test(norm(raw)));

  root.HappyKnowledge = {answer, find, miss, misses, useStore, LEGACY_MISS_KEY: MISS_KEY, isQuestion, knowledgeAsk, emergency, version: () => D().v};
})(typeof window !== 'undefined' ? window : globalThis);
