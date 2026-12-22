'use strict';
/* Day · «Связи»: общий слой ответов для экрана и бота (links-answers.js) на придуманном дневнике (tests/links-fixture.cjs).
   Что смотрит: заложенное в дневник находится (зарядка и вечерняя энергия, солёное и утренние отёки наутро, лекарство, время работы),
   а несвязанное и редкое не выдаётся за совпадение; списки: столбики по размеру разницы, каждая отметка в одной группе;
   страница пары: рассказ, полосы и ступени графика, история, пустое состояние без вывода; предупреждение стоит под каждым выводом,
   строка про врача — только у отметок о лекарстве или лечении; в текстах нет слов о причине, оценке и совете; бот: каждая кнопка ведёт
   к ответу, уточнение без разговора не отвечает, числа «как часто» сходятся со счётом по дневнику, экран и бот говорят одними словами;
   периоды — календарные дни; кэш и сброс; строки «Статистики» и таблица «Скачать таблицу» сходятся с расчётом, CSV открывается
   в Excel и Numbers. В конце — слова бота на этом дневнике дословно:
   поменял текст — покажи разницу Астамуру и обнови ожидание. Настоящих записей здесь нет. */
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../links-data.js');
const A = require('../links-answers.js');
const C = require('../links-core.js');
const F = require('./links-fixture.cjs');

const make = () => { const env = D.make(F.helpers(F.db())); env.isMed = F.isMed; return { env, M: A.make(env) }; };
const { env, M } = make();
const T = A.TEXT, ALL = { kind: 'all' }, M30 = { kind: 'last', n: 30 }, W7 = { kind: 'last', n: 7 };
const EARLY = { kind: 'dates', from: '2025-11-01', to: '2025-12-31' };          // «Зарядки» ещё не было
const SPRING = { kind: 'dates', from: '2026-03-01', to: '2026-05-31' };
const NOWHERE = { kind: 'dates', from: '2024-01-01', to: '2024-01-31' };        // до первой записи
const PERIODS = [ALL, M30, W7, EARLY, SPRING, NOWHERE, { kind: 'dates', from: F.today, to: F.today }];
const tag = k => 't:' + F.TAG[k];
const idx = Array.from({ length: F.N }, (_, i) => i);
const marks = env.marks().map(m => m.id);
const scopes = []; env.metrics.forEach(m => env.scopes(m.k).forEach(s => scopes.push([m.k, s.sk])));
const row = (fid, mk, sk, p) => M.row(fid, mk, sk, p || ALL);

/* слова, которых в ответах «Связей» быть не должно: причина, оценка, совет, баллы */
const BANNED = /влия|помога|меша|из-за|благодаря|потому что|балл|полезн|вредн|лучше|хуже|молодец|отлично|советую|рекомендую|попробуй|тебе стоит|следует|нужно больше|нужно меньше/i;
const BROKEN = /undefined|NaN|null|Infinity|\[object|«»|  |\.\.|,\.|: \.| ,/;
/* отказы, в которых слова «хорошо», «плохо», «помогает», «мешает» стоят намеренно */
const REFUSALS = [T.whyNoJudge, T.whyNoAdvice, T.pro, T.medNo, T.helps, T.noHelps];
function clean(text, where) {
  assert.equal(typeof text, 'string', where);
  assert.ok(text.length > 0, where + ': пустая строка');
  assert.ok(!BROKEN.test(text), where + ': кривой текст: ' + text);
  if (REFUSALS.indexOf(text) < 0) assert.ok(!BANNED.test(text), where + ': слово о причине, оценке или совете: ' + text);
  if (REFUSALS.indexOf(text) < 0) assert.ok(!/хорошо|плохо/i.test(text), where + ': оценка: ' + text);
}

test('заложенное в дневник находится: зарядка и вечерняя энергия, солёное и отёки наутро, лекарство, время работы', () => {
  const zar = row(tag('zar'), 'e', 'eve');
  assert.equal(zar.skip, false); assert.equal(zar.sig, true); assert.equal(zar.lag, false);
  assert.ok(zar.delta > .3 && zar.delta < 1, 'разница ' + zar.delta);
  assert.equal(zar.on, idx.filter(i => !F.noDay(i) && F.mark.zar(i)).length);
  assert.equal(zar.on + zar.off, zar.n);
  const salt = row(tag('salt'), 'p', 'wake');
  assert.equal(salt.sig, true); assert.equal(salt.lag, true);
  assert.ok(salt.delta > 1.5 && salt.delta < 2.5, 'разница ' + salt.delta);
  const med = row(tag('med'), 'e', 'pm');
  assert.equal(med.sig, true); assert.ok(med.delta > .1);
  const work = row('c:work', 'e', 'eve');
  assert.equal(work.kind, 'cnt'); assert.equal(work.sig, true); assert.ok(work.delta > .1);
  assert.equal(work.usual, 240);
  assert.equal(work.on, idx.filter(i => !F.noDay(i) && F.work(i) != null && F.work(i) > 240).length);
});

test('несвязанное и редкое не выдаётся за совпадение', () => {
  scopes.forEach(([mk, sk]) => {
    assert.equal(row(tag('walk'), mk, sk).sig, false, 'Прогулка × ' + mk + ' ' + sk);
    const read = row(tag('read'), mk, sk);
    assert.equal(read.skip, true); assert.equal(read.on, 4); assert.ok(!read.sig);
  });
  /* совпадение по дням — это q ниже границы, разница не меньше десятой доли шага и тот же знак, что у связи */
  PERIODS.forEach(p => M.family(p).rows.forEach(r => {
    if (r.skip) { assert.ok(!r.sig); return; }
    assert.equal(r.sig, r.q < C.K.Q_MAX && Math.abs(r.delta) >= C.K.MIN_DELTA && (r.r > 0) === (r.delta > 0));
  }));
  /* время работы растёт вместе с утренней энергией по ходу месяцев, но в соседних днях разницы нет: в совпадения не идёт */
  const w = row('c:work', 'e', 'wake');
  assert.equal(w.skip, false); assert.ok(Math.abs(w.delta) < C.K.MIN_DELTA); assert.equal(w.sig, false);
  /* ровная шкала, которая в дни с отметкой выше на десятую деления: связь по дням есть, а разница меньше десятой доли шага */
  const every3 = idx.map(i => i % 3 === 0), y1 = idx.map(i => 4 + (i % 3 === 0 ? .1 : 0));
  const tiny = C.compare('tag', every3, y1, C.deviations(y1), 0, F.N - 1, 1.5);
  C.adjust([tiny]);
  assert.ok(tiny.q < .001 && tiny.r > .9 && Math.abs(tiny.delta) < C.K.MIN_DELTA, JSON.stringify(tiny));
  assert.equal(tiny.sig, false);
  /* почти во все дни с отметкой шкала чуть выше, но три провала тянут среднее вниз: связь и разница смотрят в разные стороны */
  const every10 = idx.map(i => i % 10 === 0), y2 = idx.map(i => i % 10 ? 5 : [50, 150, 250].indexOf(i) >= 0 ? 1 : 5.2);
  const split = C.compare('tag', every10, y2, C.deviations(y2), 0, F.N - 1, 1.5);
  C.adjust([split]);
  assert.ok(split.q < C.K.Q_MAX && split.r > 0 && split.delta < -C.K.MIN_DELTA, JSON.stringify(split));
  assert.equal(split.sig, false);
});

test('одна поправка на все сравнения периода: пара, оба списка и бот читают одни и те же строки', () => {
  const Fm = M.family(ALL);
  assert.equal(Fm.rows.length, scopes.length * marks.length);
  assert.equal(Fm.tested, Fm.rows.filter(r => !r.skip).length);
  assert.equal(M.family(ALL), Fm);                                   // кэш
  assert.equal(M.pair(tag('zar'), 'e', 'eve', ALL).row, Fm.map[tag('zar') + '|e|eve']);
  const bar = M.byScale('e', 'eve', ALL).bars[0];
  assert.equal(bar.delta, Fm.map[bar.fid + '|e|eve'].delta);
});

test('список по шкале: столбики по размеру разницы, каждая отметка в одной группе, порядок строк «По периодам»', () => {
  const ORDER = ['чаще стояли', 'реже стояли', 'больше времени занимали', 'меньше времени занимали'];
  PERIODS.forEach(p => scopes.forEach(([mk, sk]) => {
    const v = M.byScale(mk, sk, p), where = mk + ' ' + sk + ' ' + v.label;
    if (v.none) { assert.match(v.head, /записей нет\.$/); assert.deepEqual([v.bars, v.periods, v.flat, v.few], [[], [], [], []]); return; }
    for (let i = 1; i < v.bars.length; i++) assert.ok(Math.abs(v.bars[i - 1].delta) >= Math.abs(v.bars[i].delta), where + ': порядок столбиков');
    v.bars.forEach(b => { const r = M.row(b.fid, mk, sk, p); assert.ok(r.sig && !r.skip, where + ': столбик без совпадения'); assert.equal(b.size, C.sizePos(r.delta));
      assert.equal(b.word, (Math.abs(r.delta) < C.K.HALF ? 'чуть ' : '') + (r.delta > 0 ? 'выше' : 'ниже'));
      /* всё, что экран ставит у столбика, готово: подпись, заголовок, строка для чтения вслух и пара для «Подробнее» */
      assert.equal(b.id, b.fid); assert.deepEqual(b.label, [b.name]); assert.equal(b.title, b.name); assert.equal(b.aria, b.name + ': шкала ' + b.word);
      assert.deepEqual(b.open, { fid: b.fid, mk, sk }); });
    v.periods.forEach(g => g.items.forEach(x => assert.deepEqual(x.open, { fid: x.fid, mk, sk }, where)));
    const shown = new Set(v.bars.map(b => b.fid)); v.periods.forEach(g => g.items.forEach(x => shown.add(x.fid)));
    const flat = v.flat.map(x => x.fid), few = v.few.map(x => x.fid);
    marks.forEach(id => assert.equal((shown.has(id) ? 1 : 0) + (flat.indexOf(id) >= 0 ? 1 : 0) + (few.indexOf(id) >= 0 ? 1 : 0), 1, where + ': ' + id));
    few.forEach(id => assert.equal(M.row(id, mk, sk, p).skip, true));
    flat.forEach(id => assert.equal(M.row(id, mk, sk, p).skip, false));
    const labels = v.periods.map(g => g.label);
    assert.deepEqual(labels, ORDER.filter(l => labels.indexOf(l) >= 0), where + ': порядок строк');
    /* оба блока есть всегда: либо содержимое, либо строка с причиной */
    assert.ok(v.bars.length || v.dayNote, where); assert.ok(v.periods.length || v.perNote, where);
    assert.equal(!!v.empty, !v.bars.length && !v.periods.length && !v.tested, where);
  }));
  const v = M.byScale('e', 'eve', ALL);
  assert.deepEqual(v.bars.map(b => b.name), ['Зарядка', 'Солёное на ночь', 'Работа']);
  assert.deepEqual(v.bars.map(b => b.aria), ['Зарядка: шкала выше', 'Солёное на ночь: шкала чуть ниже', 'Работа: шкала чуть выше']);
  assert.equal(v.title, 'Что совпадало со шкалой «Энергия» перед сном');
  assert.equal(v.head, 'За всё время шкала повышалась: от «вяло» к «бодро». С 25 марта держалась около «бодро».');
  assert.deepEqual(v.periods.map(g => [g.label, g.items.map(x => x.name)]), [['чаще стояли', ['Зарядка', 'Лекарство от аллергии', 'Гости']], ['больше времени занимали', ['Работа']]]);
  assert.deepEqual(v.few.map(x => x.name), ['Чтение']);
});

test('список по отметке: столбики по размеру, шкалы по строкам с разделами, «в среднем за день» в список не идёт', () => {
  PERIODS.forEach(p => marks.forEach(fid => {
    const v = M.byMark(fid, p), where = fid + ' ' + v.label;
    if (v.none) { assert.deepEqual([v.bars, v.periods, v.flat, v.few], [[], [], [], []], where); return; }
    for (let i = 1; i < v.bars.length; i++) assert.ok(Math.abs(v.bars[i - 1].delta) >= Math.abs(v.bars[i].delta), where);
    v.bars.forEach(b => { assert.notEqual(b.sk, 'day'); assert.ok(M.row(fid, b.mk, b.sk, p).sig);
      assert.equal(b.id, b.mk + '|' + b.sk); assert.deepEqual(b.label, [b.scale, b.when]); assert.equal(b.title, b.scale + ' ' + b.when);
      assert.equal(b.aria, b.title + ': шкала ' + b.word); assert.deepEqual(b.open, { fid, mk: b.mk, sk: b.sk }); });
    /* строка шкалы открывает пару с первым из своих разделов */
    v.periods.forEach(g => g.items.forEach(it => assert.deepEqual(it.open, { fid, mk: it.mk, sk: it.sks[0] }, where)));
    const seen = {};
    v.bars.forEach(b => { seen[b.mk + '|' + b.sk] = (seen[b.mk + '|' + b.sk] || 0) + 1; });
    const inPer = {}; v.periods.forEach(g => g.items.forEach(it => it.sks.forEach(sk => { inPer[it.mk + '|' + sk] = 1; })));
    const flat = {}, few = {}; v.flat.forEach(x => { flat[x.mk + '|' + x.sk] = 1; }); v.few.forEach(x => { few[x.mk + '|' + x.sk] = 1; });
    scopes.filter(s => s[1] !== 'day').forEach(([mk, sk]) => { const k = mk + '|' + sk;
      assert.equal((seen[k] || inPer[k] ? 1 : 0) + (flat[k] ? 1 : 0) + (few[k] ? 1 : 0), 1, where + ': ' + k); });
    assert.deepEqual(v.periods.map(g => g.word), ['выше', 'ниже'].filter(w => v.periods.some(g => g.word === w)), where);
  }));
  const v = M.byMark(tag('salt'), ALL);
  assert.equal(v.title, 'С чем совпадала отметка «Солёное на ночь»');
  assert.equal(v.head, 'Весь период отметка стояла примерно 2 дня в неделю: 83 дня из 292 с записями.');
  assert.equal(v.bars[0].scale, 'Отёки'); assert.equal(v.bars[0].when, 'утром');
  assert.equal(v.bars[0].aria, 'Отёки утром: шкала выше');
  assert.equal(v.bars[0].text, 'Наутро после дней с отметкой шкала около «сильно», после соседних дней без неё около «слегка» (81 день с отметкой, 202 остальных).');
  assert.equal(v.perNote, 'Сравнить нечего: частота отметки за это время заметно не менялась.');
  const w = M.byMark('c:work', ALL);
  assert.equal(w.kind, 'cnt');
  assert.equal(w.perLead, 'В периоды, когда времени уходило больше, шкалы были');
});

test('страница пары: рассказ, сравнение по дням, история и график на одних периодах', () => {
  const p = M.pair(tag('zar'), 'e', 'eve', ALL);
  assert.equal(p.title, '«Зарядка» и «Энергия»'); assert.equal(p.when, 'перед сном'); assert.equal(p.none, null);
  assert.deepEqual(p.lines, ['До 19 января отметки не было. Шкала держалась около «вяло».',
    'С 20 января отметка появилась и стояла примерно 3 дня в неделю: 93 дня из 214 с записями. Шкала повышалась: от «вяло» к «бодро». С 25 марта держалась около «бодро».']);
  /* числа сравнения — в скобках в той же фразе (Астамур, 17.12.2026) */
  assert.equal(p.days.text, 'В дни с отметкой шкала выше, чем в соседние дни без неё (93 дня с отметкой, 199 остальных).');
  assert.equal(p.days.meta, '93 дня с отметкой, 199 остальных');
  assert.equal(p.days.line, 'По дням: в дни с отметкой шкала выше, чем в соседние дни без неё (93 дня с отметкой, 199 остальных).');
  assert.equal(M.pair(tag('read'), 'e', 'eve', ALL).days.line, 'По дням: для сравнения нужно не меньше 5 дней с отметкой, сейчас 4.');
  assert.deepEqual(p.chart.axis, { lo: 1, hi: 7, loWord: 'нет сил', hiWord: 'полон сил' });
  assert.deepEqual(M.pair(tag('salt'), 'p', 'wake', ALL).chart.axis, { lo: 1, hi: 5, loWord: 'нет', hiWord: 'лицо-подушка' });
  assert.equal(p.warn, T.warn); assert.equal(p.med, null);
  assert.deepEqual(p.history.map(h => h.dates), ['1 ноября 2025 – 19 января 2026', '20 января – 27 августа']);
  assert.equal(p.history.length, p.periods.length); assert.equal(p.chart.bands.length, p.periods.length);
  PERIODS.forEach(per => marks.forEach(fid => scopes.forEach(([mk, sk]) => {
    const q = M.pair(fid, mk, sk, per), sp = M.span(per), where = [fid, mk, sk, q.label].join(' ');
    if (q.none) { assert.deepEqual([q.lines, q.history, q.days, q.warn, q.med, q.chart, q.row], [[], [], null, null, null, null, null], where); return; }
    /* полосы идут подряд и покрывают весь период; ступени лежат внутри полос */
    assert.equal(q.chart.bands[0].a, sp.a, where); assert.equal(q.chart.bands[q.chart.bands.length - 1].b, sp.b, where);
    q.chart.bands.forEach((b, i) => { if (i) assert.equal(b.a, q.chart.bands[i - 1].b + 1, where); assert.ok(b.fill >= .04 && b.fill <= .24 + 1e-9, where); });
    q.chart.steps.forEach(s => { assert.ok(s.a <= s.b && s.a >= sp.a && s.b <= sp.b, where); assert.equal(typeof s.word, 'string'); });
    /* слово полосы: «нет» только там, где отметки не было; у соседних периодов слова разные */
    q.chart.bands.forEach((b, i) => { if (q.kind === 'tag') assert.equal(b.word === 'нет', b.none, where);
      if (i && !b.none && !q.chart.bands[i - 1].none) assert.notEqual(b.word, q.chart.bands[i - 1].word, where + ': у соседних периодов одно слово'); });
    /* подписи ступеней: слово уровня не подписано дважды подряд на стыке периодов */
    q.chart.steps.forEach((s, i) => { const pv = q.chart.steps[i - 1]; if (pv && pv.k === s.k && s.a - pv.b <= C.K.W) assert.ok(!(pv.label && s.label), where + ': слово шкалы подписано дважды подряд'); });
    assert.equal(new Set(q.chart.chips).size, q.chart.chips.length, where);
    assert.deepEqual(q.chart.chips.slice().sort(), Array.from(new Set(q.chart.bands.map(b => b.word))).sort(), where);
    assert.equal(q.lines.length, q.periods.length, where); assert.equal(q.warn, T.warn, where);
    assert.equal(q.lagDays, env.features(sk).find(f => f.id === fid).lag ? 1 : 0, where);
    /* графику отдано всё, что он рисует: дни периода, ряды оценок и отметки, сдвиг на следующий день, края шкалы */
    assert.deepEqual([q.chart.a, q.chart.b, q.chart.lag, q.chart.kind], [sp.a, sp.b, q.lagDays, q.kind], where);
    assert.equal(q.chart.y, env.target(mk, sk), where); { const f = env.features(sk).find(x => x.id === fid); assert.equal(q.chart.raw, q.kind === 'num' ? f.num : f.raw, where); }
    assert.ok(q.chart.axis.lo < q.chart.axis.hi && q.chart.axis.loWord && q.chart.axis.hiWord, where);
    q.chart.steps.forEach(s => assert.ok(s.value >= q.chart.axis.lo && s.value <= q.chart.axis.hi, where));
    /* период короче месяца: вместо сравнения по дням одна строка */
    assert.equal(q.days.line, sp.short ? T.shortSpan : 'По дням: ' + q.days.text.charAt(0).toLowerCase() + q.days.text.slice(1) + (q.days.note ? ' ' + q.days.note : ''), where);
  })));
});

/* счётчик нажатий по числу (Астамур, 22.12.2026): cups(j) — сколько раз в день, rate(j) — вечерняя «Энергия» */
function cupsDiary(n, cups, rate) {
  const base = F.db(), eve = Object.assign({}, base.sections.find(x => x.k === 'eve'), { scales: ['e'], tags: [] });
  const db = { sections: [eve], metrics: [base.metrics.find(x => x.k === 'e')], tags: [], counters: [], taps: [{ k: 'coffee', t: 'Кофе', step: 1 }], days: {} };
  F.dates.slice(-n).forEach((d, j) => { const c = cups(j); db.days[d] = { cp: { eve: { e: rate(j), time: '20:00', tags: {} } }, cnt: {},
    taps: c ? { coffee: Array.from({ length: c }, () => ({ t: '09:00' })).concat([{ t: '21:00', n: 4 }]) } : {} }; });
  const e = D.make(F.helpers(db)); return A.make(e);
}
test('счётчик нажатий: дни, когда отметка стояла больше обычного, против остальных', () => {
  /* каждый день: 2 раза, в каждый третий — 4, в эти дни шкала на деление выше; нажатия после оценки не в счёт */
  const more = j => j % 3 === 0, X = cupsDiary(120, j => more(j) ? 4 : 2, j => 3 + (more(j) ? 1.5 : 0) + j % 2 * .2);
  const r = X.row('p:coffee', 'e', 'eve', ALL), p = X.pair('p:coffee', 'e', 'eve', ALL);
  assert.deepEqual([r.kind, r.usual, r.on, r.off, r.skip, r.sig], ['num', 2, 40, 80, false, true]);
  assert.equal(p.total, 'До оценки перед сном отметка стояла в среднем 2,7 раза в день.');
  assert.equal(p.days.text, 'В дни, когда отметка стояла больше 2 раз, шкала выше, чем в соседние дни (40 дней больше 2 раз, 80 остальных).');
  const days = X.answer({ ask: 'days' }, X.answer({ ask: 'pair', fid: 'p:coffee', mk: 'e', sk: 'eve' }, null).ctx).lines;
  assert.equal(days[0], '«Кофе»: середина по записям — 2 раза в день.');
  assert.ok(/^Последние дни, когда отметка стояла больше: .*\(4 раза\)/.test(days[1]) && /^Остальные дни: .*\(2 раза\)/.test(days[2]), days.join('\n'));
  X.pairStats('p:coffee', 'e', 'eve', ALL).blocks.forEach(b => b.rows.forEach(x => x.forEach(v => clean(v, 'статистика'))));
});
test('счётчик нажатий: реже чем через день, без разницы в числе и с долгим перерывом', () => {
  /* обычно ни разу: прежнее сравнение «с отметкой и без неё» и прежние слова */
  const rare = cupsDiary(120, j => j % 3 === 0 ? 1 + j % 2 : 0, j => 3 + j % 2 * .2);
  assert.equal(rare.row('p:coffee', 'e', 'eve', ALL).kind, 'tag');
  assert.ok(rare.pair('p:coffee', 'e', 'eve', ALL).days.text.indexOf('с отметкой') > 0);
  /* почти всегда один раз, дней больше обычного нет, а дней без отметки хватает — тоже прежнее сравнение */
  assert.equal(cupsDiary(120, j => j % 4 ? 1 : 0, j => 3 + j % 2 * .2).row('p:coffee', 'e', 'eve', ALL).kind, 'tag');
  /* каждый день одно и то же число: сравнить не с чем, говорим почему */
  assert.equal(cupsDiary(120, () => 1, j => 3 + j % 2 * .2).pair('p:coffee', 'e', 'eve', ALL).days.text,
    'Для сравнения нужно не меньше 5 дней, когда отметка стояла больше 1 раза, сейчас 0.');
  /* первые 40 дней ни разу, потом 2–3 раза в день: «отметки не было», а не «0 раз», граница — на первом нажатии */
  const late = cupsDiary(150, j => j < 40 ? 0 : 2 + j % 2, j => 3 + j % 2 * .2).pair('p:coffee', 'e', 'eve', ALL);
  assert.equal(late.kind, 'num'); assert.deepEqual(late.periods.map(q => [q.a, q.b, q.none, q.word]), [[0, 39, true, 'нет'], [40, 149, false, '2,5 раза']]);
  assert.ok(/отметки не было\. /.test(late.lines[0]) && /отметка появилась: в среднем 2,5 раза в день\./.test(late.lines[1]), late.lines.join('\n'));
});

test('отметки в периоде нет или записей нет: одна строка без вывода, предупреждений и графика', () => {
  const early = M.pair(tag('zar'), 'e', 'eve', EARLY);
  assert.equal(early.none, 'С 1 ноября по 31 декабря 2025 отметки не было.');
  assert.equal(M.byMark(tag('zar'), EARLY).none, true);
  assert.equal(M.byMark(tag('zar'), EARLY).head, early.none);
  const out = M.pair(tag('zar'), 'e', 'eve', NOWHERE);
  assert.equal(out.none, 'В январе 2024 записей нет.');
  assert.equal(M.byScale('e', 'eve', NOWHERE).head, 'В январе 2024 записей нет.');
  assert.equal(M.pairStats(tag('zar'), 'e', 'eve', NOWHERE), null);
  assert.equal(M.listStats({ mk: 'e', sk: 'eve' }, NOWHERE), null);
});

test('предупреждение стоит под каждым выводом, строка про врача — только у отметок о лекарстве или лечении', () => {
  assert.equal(M.pair(tag('med'), 'e', 'pm', ALL).med, T.med);
  marks.filter(id => id !== tag('med')).forEach(id => assert.equal(M.pair(id, 'e', 'eve', ALL).med, null, id));
  assert.equal(M.byMark(tag('med'), ALL).med, T.med);
  assert.equal(M.byMark(tag('zar'), ALL).med, null);
  assert.equal(M.byScale('e', 'pm', ALL).med, T.med);                 // «Лекарство от аллергии» названо в списке
  assert.equal(M.byScale('p', 'wake', ALL).med, null);                // в этом списке оно только в «Без заметной разницы»
  /* бот: предупреждение — последней строкой ответа с выводом, строка про врача — сразу за ним */
  const pair = M.answer({ ask: 'pair', fid: tag('med'), mk: 'e', sk: 'pm' }, null).lines;
  assert.deepEqual(pair.slice(-2), [T.warn, T.med]);
  const zar = M.answer({ ask: 'pair', fid: tag('zar'), mk: 'e', sk: 'eve' }, null).lines;
  assert.equal(zar[zar.length - 1], T.warn); assert.ok(zar.indexOf(T.med) < 0);
  const none = M.answer({ ask: 'pair', fid: tag('zar'), mk: 'e', sk: 'eve', period: EARLY }, null).lines;
  assert.ok(none.indexOf(T.warn) < 0);                                 // вывода нет — предупреждать не о чем
  assert.ok(M.answer({ ask: 'freq', fid: tag('med') }, null).lines.indexOf(T.warn) < 0);   // «как часто» — счёт, не вывод
});

test('тексты экрана: без слов о причине, оценке и совете, без кривых мест', () => {
  A.TEXT.how.forEach((t, i) => clean(t, 'как читать ' + i));
  clean(T.screenNoRecords, 'экран без записей'); clean(T.screenNoScales, 'экран без шкал');
  PERIODS.forEach(p => {
    scopes.forEach(([mk, sk]) => {
      const v = M.byScale(mk, sk, p);
      [v.title, v.head, v.perLead, v.warn, v.flatNote, v.fewNote].concat(v.perNote || [], v.dayNote || [], v.empty || [], v.med || []).forEach(t => clean(t, 'список по шкале'));
      v.bars.forEach(b => { clean(b.text, 'столбик'); clean(b.meta, 'столбик'); if (b.note) clean(b.note, 'столбик'); clean(b.title, 'столбик'); clean(b.aria, 'столбик'); });
      const st = M.listStats({ mk, sk }, p);
      if (st) { st.notes.forEach(t => clean(t, 'статистика списка')); st.blocks.forEach(b => b.rows.forEach(r => r.forEach(c => clean(c, 'статистика списка')))); }
      marks.forEach(fid => {
        const q = M.pair(fid, mk, sk, p);
        [q.title, q.when, q.label].concat(q.none || [], q.total || [], q.lines, q.warn || [], q.med || []).forEach(t => clean(t, 'пара ' + fid));
        if (q.days) { clean(q.days.text, 'пара, по дням'); if (q.days.meta) clean(q.days.meta, 'пара, по дням'); if (q.days.note) clean(q.days.note, 'пара, по дням'); clean(q.days.line, 'пара, по дням'); }
        q.history.forEach(h => { clean(h.dates, 'история'); clean(h.text, 'история'); });
        const ps = M.pairStats(fid, mk, sk, p);
        if (ps) { ps.notes.forEach(t => clean(t, 'статистика пары')); ps.blocks.forEach(b => { if (b.sub) clean(b.sub, 'статистика пары'); b.rows.forEach(r => r.forEach(c => clean(c, 'статистика пары ' + fid + ' ' + mk + ' ' + sk))); }); }
      });
    });
    marks.forEach(fid => {
      const v = M.byMark(fid, p);
      [v.title, v.head, v.perLead, v.warn, v.flatNote, v.fewNote].concat(v.perNote || [], v.dayNote || [], v.empty || [], v.med || []).forEach(t => clean(t, 'список по отметке ' + fid));
      v.bars.forEach(b => { clean(b.text, 'столбик'); clean(b.meta, 'столбик'); clean(b.title, 'столбик'); clean(b.aria, 'столбик'); });
    });
  });
});

test('бот: каждый ответ собран, каждая кнопка ведёт к ответу, открывает «Связи» или окно выгрузки', () => {
  const firsts = [{ ask: 'top' }, { ask: 'how' }, { ask: 'med' }, { ask: 'helps' }, { ask: 'unknown', said: 'сон' }, { ask: 'unknown', said: 'сон', fid: tag('zar') },
    { ask: 'choose', scales: ['e'], marks: marks.slice(0, 6), sk: 'eve' }, { ask: 'choose', scales: ['e', 'p'], marks: [tag('zar')] },
    { ask: 'choose', scales: ['e', 'p'], marks: [] }, { ask: 'choose', scales: [], marks: marks.slice(0, 6) }, { ask: 'choose', scales: [], marks: [tag('zar'), tag('walk')], freq: true }];
  env.metrics.forEach(m => { firsts.push({ ask: 'scale', mk: m.k }); env.scopes(m.k).forEach(s => firsts.push({ ask: 'scale', mk: m.k, sk: s.sk })); });
  marks.forEach(fid => { firsts.push({ ask: 'mark', fid }, { ask: 'pair', fid, mk: 'e', sk: 'eve' }, { ask: 'pair', fid, mk: 'p' }); firsts.push({ ask: 'freq', fid }, { ask: 'freq', fid, should: true }); });
  firsts.push({ ask: 'scale', mk: 'e', oneDay: true }, { ask: 'top', oneDay: true }, { ask: 'unknown', said: 'погода', mk: 'e', sk: 'eve' });
  firsts.push({ ask: 'advise', fid: tag('zar') }, { ask: 'advise', fid: tag('med') }, { ask: 'advise', mk: 'e', sk: 'eve' }, { ask: 'mark', fid: tag('zar'), judge: true },
    { ask: 'mark', fid: tag('med'), judge: true }, { ask: 'scale', mk: 'e', judge: true }, { ask: 'pair', fid: tag('zar'), mk: 'e', sk: 'eve', judge: true });
  const FOLLOW = [{ ask: 'why' }, { ask: 'days' }, { ask: 'more' }, { ask: 'periods' }, { ask: 'detail' }, { ask: 'advice' }, { ask: 'good' }, { ask: 'norm' },
    { ask: 'period', period: M30 }, { ask: 'period', period: ALL }, { ask: 'section', sk: 'wake' }, { ask: 'section', sk: 'nowhere' },
    { ask: 'scale', mk: 'p', follow: true }, { ask: 'mark', fid: tag('walk'), follow: true }, { ask: 'unknown', said: 'сон', follow: true }];
  let replies = 0, presses = 0;
  function check(r, where) {
    replies++;
    assert.ok(Array.isArray(r.lines) && r.lines.length > 0, where + ': нет строк');
    r.lines.forEach(l => clean(l, where));
    assert.ok(r.buttons.length <= 5, where + ': кнопок больше пяти');
    assert.equal(new Set(r.buttons.map(b => b.name)).size, r.buttons.length, where + ': кнопки повторяются');
    r.buttons.forEach(b => { assert.ok(b.name.length > 0 && b.name.length <= 24, where + ': кнопка «' + b.name + '»'); assert.ok(b.q && (b.q.ask || b.q.open === 'links' || b.q.open === 'export'), where); });
    // кнопка выгрузки стоит только под ответом со словами о выгрузке, последней
    const ex = r.buttons.filter(b => b.q.open === 'export');
    assert.equal(ex.length, r.lines.some(l => /выгрузить записи|можно скачать/.test(l)) ? 1 : 0, where + ': кнопка выгрузки');
    if (ex.length) assert.equal(r.buttons[r.buttons.length - 1], ex[0], where + ': кнопка выгрузки не последняя');
  }
  function walk(r, depth, where) {
    check(r, where);
    if (!depth) return;
    r.buttons.concat(r.more || []).forEach(b => { if (b.q.open) return; presses++;
      const next = M.answer(b.q, r.ctx); assert.ok(next, where + ' → [' + b.name + ']: кнопка никуда не ведёт'); walk(next, depth - 1, where + ' → [' + b.name + ']'); });
  }
  PERIODS.forEach(p => firsts.forEach(q0 => {
    const q = Object.assign({}, q0, { period: p }), where = JSON.stringify(q), r = M.answer(q, null);
    assert.ok(r, where); walk(r, 2, where);
    if (!r.ctx) return;
    FOLLOW.forEach(f => { const n = M.answer(f, r.ctx), w2 = where + ' → ' + JSON.stringify(f);
      if (f.ask === 'section' && !r.ctx.mk) { assert.equal(n, null, w2); return; }
      assert.ok(n, w2); walk(n, 1, w2); });
  }));
  assert.ok(replies > 3000 && presses > 1500, 'обход слишком мал: ' + replies + ' ответов, ' + presses + ' нажатий');
});

test('бот: уточнение без разговора и незнакомая шкала или отметка не отвечают', () => {
  ['why', 'days', 'more', 'periods', 'detail', 'advice', 'good', 'norm', 'section', 'period'].forEach(ask => assert.equal(M.answer({ ask, period: M30, sk: 'eve' }, null), null, ask));
  assert.equal(M.answer({ ask: 'scale', mk: 'нет такой' }, null), null);
  assert.equal(M.answer({ ask: 'pair', fid: tag('zar'), mk: 'нет такой' }, null), null);
  assert.equal(M.answer({ ask: 'pair', fid: 't:нет такой', mk: 'e' }, null), null);
  assert.equal(M.answer({ ask: 'mark', fid: 't:нет такой' }, null), null);
  assert.equal(M.answer({ ask: 'freq', fid: 'c:нет такого' }, null), null);
  assert.equal(M.answer({ ask: 'что-то ещё' }, { kind: 'top', period: ALL }), null);
  assert.equal(M.answer({}, null), null);
});

test('бот: период в вопросе не понят — об этом первая строка, а не молчаливый ответ за всё время', () => {
  // та же реплика с непонятым периодом: первой строкой слова о периоде, дальше тот же ответ, те же кнопки и тот же разговор
  const same = (q, miss, line) => { const plain = M.answer(q, null), r = M.answer(Object.assign({ periodMiss: miss }, q), null), where = JSON.stringify(q);
    assert.deepEqual(r.lines, [line].concat(plain.lines), where); assert.deepEqual(r.buttons, plain.buttons, where); assert.deepEqual(r.ctx, plain.ctx, where); };
  // вопрос с ответом: шкала, пара, отметка, общий список, «как часто»
  [{ ask: 'scale', mk: 'e' }, { ask: 'pair', fid: tag('zar'), mk: 'e', sk: 'eve' }, { ask: 'mark', fid: tag('zar') }, { ask: 'top' }, { ask: 'freq', fid: tag('zar') }].forEach(q => same(q, 'all', T.periodMiss));
  // понята часть периода: ответ за понятую часть, он сам называет дни
  [{ ask: 'scale', mk: 'e', period: M30 }, { ask: 'freq', fid: tag('zar'), period: SPRING }, { ask: 'top', period: W7 }].forEach(q => same(q, 'part', T.periodPart));
  // вопрос с выбором: строка стоит перед вопросом, кнопки ведут к ответу за всё время
  [{ ask: 'choose', scales: [], marks: [tag('zar'), tag('walk')], freq: true }, { ask: 'choose', scales: ['e', 'p'], marks: [] }, { ask: 'helps' }, { ask: 'unknown', said: 'погода', mk: 'e', sk: 'eve' }].forEach(q => same(q, 'all', T.periodMiss));
  // отказ, совет и «как читать» строки не получают: период там не про записи
  [{ ask: 'med' }, { ask: 'advise', fid: tag('zar') }, { ask: 'advise', fid: tag('med') }, { ask: 'how' }].forEach(q => assert.deepEqual(M.answer(Object.assign({ periodMiss: 'all' }, q), null), M.answer(q, null), JSON.stringify(q)));
  // уточнение: назван только период, и он не понят. Разговор остаётся прежним, кнопки предлагают понятные периоды
  const month = M.answer({ ask: 'scale', mk: 'e', period: M30 }, null), whole = M.answer({ ask: 'scale', mk: 'e' }, null);
  let r = M.answer({ ask: 'periodMiss' }, month.ctx);
  assert.deepEqual(r.lines, [T.periodAsk]); assert.deepEqual(r.buttons.map(b => b.name), ['За всё время']); assert.deepEqual(r.ctx, month.ctx);
  assert.deepEqual(M.answer({ ask: 'periodMiss' }, whole.ctx).buttons.map(b => b.name), ['За месяц']);
  assert.equal(M.answer({ ask: 'periodMiss' }, null), null);
  // уточнение о другой шкале: ответ остаётся за период разговора, поэтому слов «показываю за всё время» в строке нет
  r = M.answer({ ask: 'scale', mk: 'p', follow: true, periodMiss: 'all' }, month.ctx);
  assert.equal(r.lines[0], T.periodAsk); assert.deepEqual(r.ctx.period, M30);
  assert.deepEqual(r.lines.slice(1), M.answer({ ask: 'scale', mk: 'p', follow: true }, month.ctx).lines);
  assert.equal(M.answer({ ask: 'scale', mk: 'p', follow: true, periodMiss: 'all' }, whole.ctx).lines[0], T.periodMiss);
  // «а в марте по выходным», «а перед сном за выходные»
  r = M.answer({ ask: 'period', period: SPRING, periodMiss: 'part' }, whole.ctx);
  assert.equal(r.lines[0], T.periodPart); assert.deepEqual(r.lines.slice(1), M.answer({ ask: 'period', period: SPRING }, whole.ctx).lines);
  r = M.answer({ ask: 'section', sk: 'eve', periodMiss: 'all' }, month.ctx);
  assert.equal(r.lines[0], T.periodAsk); assert.deepEqual(r.lines.slice(1), M.answer({ ask: 'section', sk: 'eve' }, month.ctx).lines);
  // слова о периоде не оценивают и не советуют
  [T.periodMiss, T.periodPart, T.periodAsk].forEach(t => clean(t, 'слова о периоде'));
});

test('бот: «как часто» у занятия со временем — дни, когда время записано, и сколько его уходило; «как часто надо» — без совета, с записями', () => {
  // счёт по формулам дневника: день есть, время записано
  const tally = list => { let on = 0, known = 0, sum = 0; list.forEach(i => { if (F.noDay(i)) return; known++; const w = F.work(i); if (w > 0) { on++; sum += w; } }); return { on, known, mu: sum / on }; };
  const all = tally(idx), last30 = tally(idx.slice(-30)), last7 = tally(idx.slice(-7));
  let r = M.answer({ ask: 'freq', fid: 'c:work' }, null);
  assert.deepEqual(r.lines, [
    'Занятие «Работа»: за всё время ' + C.days(all.on) + ' из ' + all.known + ' с записями, это ' + C.rate(all.on, all.known) + '. В такие дни уходило в среднем ' + C.fmtH(all.mu) + '.',
    'За последние 30 дней: ' + C.days(last30.on) + ' из ' + last30.known + ' с записями, в среднем ' + C.fmtH(last30.mu) + ' в день. За последние 7 дней: ' + C.days(last7.on) + ' из ' + last7.known + ', в среднем ' + C.fmtH(last7.mu) + ' в день.']);
  assert.deepEqual(r.buttons.map(b => b.name), ['По периодам', T.open]);
  assert.equal(r.ctx.kind, 'freq');
  // период
  r = M.answer({ ask: 'freq', fid: 'c:work', period: M30 }, null);
  assert.deepEqual(r.lines, ['За последние 30 дней занятие «Работа» записано ' + C.days(last30.on) + ' из ' + last30.known + ' с записями, это ' + C.rate(last30.on, last30.known) +
    '. В такие дни уходило в среднем ' + C.fmtH(last30.mu) + '.', 'За всё время: ' + C.days(all.on) + ' из ' + all.known + ' с записями.']);
  assert.deepEqual(M.answer({ ask: 'freq', fid: 'c:work', period: NOWHERE }, null).lines, ['В январе 2024 записей нет.', 'За всё время: ' + C.days(all.on) + ' из ' + all.known + ' с записями.']);
  // «покажи дни»: последние дни с записью и сколько времени
  const withWork = idx.filter(i => !F.noDay(i) && F.work(i) > 0).reverse();
  const d = M.answer({ ask: 'days' }, M.answer({ ask: 'freq', fid: 'c:work' }, null).ctx);
  assert.equal(d.lines[0], 'Последние дни с записью «Работа»: ' + withWork.slice(0, 5).map(i => C.dateText(F.dates[i], F.today) + ' — ' + C.fmtH(F.work(i))).join(', ') + '.');
  assert.deepEqual(d.buttons.map(b => b.name), ['Ещё дни', T.open]);
  // «как часто надо…»: справка (её даёт бот) или «справки нет», дальше те же записи; у лекарства — прежняя строка
  const plain = M.answer({ ask: 'freq', fid: tag('zar') }, null), should = M.answer({ ask: 'freq', fid: tag('zar'), should: true }, null);
  assert.deepEqual(should.lines, ['Справки об этом у меня нет. Решать тебе. Вот что в записях.'].concat(plain.lines));
  assert.deepEqual(M.answer({ ask: 'freq', fid: tag('zar'), should: true, fact: 'Справка.' }, null).lines, ['Справка.', T.inRecords].concat(plain.lines));
  assert.deepEqual(should.ctx, plain.ctx);
  assert.equal(M.answer({ ask: 'freq', fid: tag('med'), should: true, fact: 'Справка.' }, null).lines[0], T.noShould);
});

test('бот: «как часто» у счётчика нажатий называет и дни, и число нажатий; у тега числа нажатий нет', () => {
  // счёт по формулам дневника: каждый третий день одно нажатие утром, каждый девятый — ещё два, каждый третий со сдвигом — одно днём
  const taps = i => F.noDay(i) ? 0 : i % 3 === 0 ? (i % 9 === 0 ? 3 : 1) : i % 3 === 1 ? 1 : 0;
  const tally = list => ({ days: list.filter(i => taps(i) > 0).length, known: list.filter(i => !F.noDay(i)).length, sum: list.reduce((s, i) => s + taps(i), 0) });
  const times = n => n + ' ' + (n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14) ? 'раза' : 'раз');
  const all = tally(idx), last30 = tally(idx.slice(-30)), last7 = tally(idx.slice(-7));
  let r = M.answer({ ask: 'freq', fid: 'p:coffee' }, null);
  assert.equal(r.lines[0], 'Отметка «Кофе»: за всё время ' + C.days(all.days) + ' из ' + all.known + ' с записями, всего ' + times(all.sum) + '.');
  assert.equal(r.lines[r.lines.length - 1], 'За последние 30 дней: ' + C.days(last30.days) + ' из ' + last30.known + ' с записями, ' + times(last30.sum) + '. За последние 7 дней: ' + C.days(last7.days) + ' из ' + last7.known + ', ' + times(last7.sum) + '.');
  assert.ok(all.sum > all.days && last30.sum > last30.days, 'в дневнике должны быть дни с несколькими нажатиями');
  r = M.answer({ ask: 'freq', fid: 'p:coffee', period: M30 }, null);
  assert.equal(r.lines[0], 'За последние 30 дней отметка «Кофе» стояла ' + C.days(last30.days) + ' из ' + last30.known + ' с записями, это ' + C.rate(last30.days, last30.known) + '. Всего ' + times(last30.sum) + '.');
  assert.equal(r.lines[1], 'За всё время: ' + C.days(all.days) + ' из ' + all.known + ' с записями, ' + times(all.sum) + '.');
  assert.deepEqual(M.answer({ ask: 'freq', fid: 'p:coffee', period: NOWHERE }, null).lines, ['В январе 2024 записей нет.', 'За всё время: ' + C.days(all.days) + ' из ' + all.known + ' с записями, ' + times(all.sum) + '.']);
  // у тега числа нажатий нет: только дни
  assert.ok(M.answer({ ask: 'freq', fid: tag('zar') }, null).lines.every(l => !/ раза?[.,]/.test(l)));
});

test('бот: «в среднем за день» в заголовке пары и в общем списке; одна отметка в «По периодам» — в единственном числе', () => {
  assert.equal(M.answer({ ask: 'pair', fid: tag('zar'), mk: 'e' }, null).lines[0], '«Зарядка» и «Энергия» в среднем за день, за всё время.');
  assert.equal(M.answer({ ask: 'pair', fid: tag('zar'), mk: 'e', sk: 'eve' }, null).lines[0], '«Зарядка» и «Энергия» перед сном, за всё время.');
  assert.ok(M.answer({ ask: 'top' }, null).lines.includes('«Зарядка»: «Энергия» перед сном выше.'));
  const only = { kind: 'dates', from: F.dates[40], to: F.dates[104] };     // в этом периоде меняется только «Зарядка»
  assert.ok(M.answer({ ask: 'scale', mk: 'e', sk: 'wake', period: only }, null).lines.includes('По периодам шкала была выше, когда чаще стояла отметка «Зарядка».'));
  // три отметки называем все: «и ещё 1» не пишем; четыре и больше — две и число остальных
  assert.ok(M.answer({ ask: 'scale', mk: 'e', sk: 'wake' }, null).lines.includes('По периодам шкала была выше, когда чаще стояли «Зарядка», «Лекарство от аллергии», «Гости».'));
  const base = F.db(), dates = F.dates.slice(-120), four = ['Маска', 'Крем', 'Сыворотка', 'Массаж'];
  const db = { sections: [Object.assign({}, base.sections.find(x => x.k === 'eve'), { scales: ['e'], tags: four })], metrics: [base.metrics.find(x => x.k === 'e')], tags: four, counters: [], taps: [], days: {} };
  // четыре отметки появляются во второй половине дневника, шкала во второй половине выше
  dates.forEach((d, j) => { const tags = {}; four.forEach((n, i) => { if (j >= 60 && (j + i) % 2 === 0) tags[n] = true; });
    db.days[d] = { cp: { eve: { e: (j < 60 ? 2 : 4) + (j % 5 === 0 ? 1 : 0), time: '22:00', tags } }, cnt: {}, taps: {} }; });
  const e4 = D.make(F.helpers(db)); e4.isMed = F.isMed;
  assert.ok(A.make(e4).answer({ ask: 'scale', mk: 'e', sk: 'eve' }, null).lines.includes('По периодам шкала была выше, когда чаще стояли «Маска», «Крем» и ещё 2.'));
});

test('бот: отказ в оценке и совете — коротко почему, куда идти за помощью со стороны и предложение выгрузить записи; голого «не даю» нет', () => {
  const pairCtx = M.answer({ ask: 'pair', fid: tag('zar'), mk: 'e', sk: 'eve' }, null).ctx;
  const EXPORT = { name: 'Скачать данные', q: { open: 'export' } };
  // «и что мне делать»: причина, специалист и выгрузка; что ещё показать, говорят кнопки
  let r = M.answer({ ask: 'advice' }, pairCtx);
  assert.deepEqual(r.lines, [T.whyNoAdvice, T.pro]);
  assert.deepEqual(r.buttons.map(b => b.name), ['Показать дни', 'Другие совпадения', 'Скачать данные']);
  // «это плохо?», «это хорошо?»: причина, специалист и выгрузка; записи бот не пересказывает, они в ответе выше
  r = M.answer({ ask: 'good' }, pairCtx);
  assert.deepEqual(r.lines, [T.whyNoJudge, T.pro]);
  assert.deepEqual(r.buttons.map(b => b.name), ['Показать дни', 'Скачать данные']);
  // «это нормально?»: нормы бот не знает, дальше специалист и выгрузка
  r = M.answer({ ask: 'norm' }, pairCtx);
  assert.deepEqual(r.lines, [T.norm, T.pro]);
  assert.deepEqual(r.buttons.map(b => b.name), ['Показать дни', 'Скачать данные']);
  // после ответа о шкале (не о паре): то же, без дней
  const scaleCtx = M.answer({ ask: 'scale', mk: 'e', sk: 'eve' }, null).ctx;
  r = M.answer({ ask: 'advice' }, scaleCtx);
  assert.deepEqual(r.lines, [T.whyNoAdvice, T.pro]);
  assert.deepEqual(r.buttons.map(b => b.name), ['Другие совпадения', 'Скачать данные']);
  r = M.answer({ ask: 'good' }, scaleCtx);
  assert.deepEqual(r.lines, [T.whyNoJudge, T.pro]);
  assert.deepEqual(r.buttons, [EXPORT]);
  // отказ кончается предложением выгрузки: «да» — кнопка «Скачать данные» (yes:'export'), она стоит последней и вопросом не считается;
  // разговор остаётся о прежнем: после отказа можно спросить «покажи дни» или «а за месяц»
  [{ ask: 'advice' }, { ask: 'good' }, { ask: 'norm' }].forEach(q => [pairCtx, scaleCtx].forEach(c => {
    const x = M.answer(q, c);
    assert.equal(x.offer, true, q.ask);
    assert.equal(x.yes, 'export', q.ask);
    assert.equal(x.asks, undefined, q.ask);
    assert.deepEqual(x.buttons[x.buttons.length - 1], EXPORT, q.ask);
    assert.equal(x.buttons.filter(b => b.q.open).length, 1, q.ask);
    assert.deepEqual(x.ctx, c, q.ask);
  }));
  // слова отказа: есть причина, специалист и выгрузка; голого «не даю» и «не оцениваю» нет нигде в текстах слоя
  assert.ok(/решать за тебя/.test(T.whyNoJudge) && /решать за тебя/.test(T.whyNoAdvice));
  assert.ok(/специалист/.test(T.pro) && /можно скачать/.test(T.pro));
  assert.ok(/с врачом/.test(T.medNo) && /выгрузить записи/.test(T.medNo));
  assert.equal(T.exportBtn, 'Скачать данные');
  Object.keys(T).forEach(k => [].concat(T[k]).forEach(t => assert.ok(!/советов не даю|оценок не даю|не оцениваю/i.test(t), k + ': голый отказ: ' + t)));
  // в ответах с записями («помогает ли…», «как часто надо…», «что мне помогает») причина стоит в первой строке
  [T.noHelps, T.noShould, T.helps].forEach(t => assert.ok(/подходит не всем и не всегда/.test(t), t));
});

test('бот: просьба о совете про отметку или шкалу — «справки нет» и предложение показать записи; «помогает ли» — записи без оценки; о лекарстве — только отказ', () => {
  // «стоит ли мне бросить зарядку»: совета нет, записи предлагаем вопросом; «да» — кнопка отметки, рядом кнопка выгрузки
  let r = M.answer({ ask: 'advise', fid: tag('zar'), period: M30 }, null);
  assert.deepEqual(r.lines, [T.noInfo, T.pro, 'Показать, что в записях совпадало с отметкой «Зарядка»?']);
  assert.deepEqual(r.buttons.map(b => b.name), ['Зарядка', 'Скачать данные']);
  assert.deepEqual(r.buttons[1].q, { open: 'export' });
  assert.equal(r.offer, true);
  assert.equal(r.yes, undefined);
  assert.equal(r.asks, undefined);
  assert.equal(r.ctx, null);
  assert.deepEqual(M.answer(r.buttons[0].q, r.ctx), M.answer({ ask: 'mark', fid: tag('zar'), period: M30 }, null));
  // то же про шкалу, в названном разделе
  r = M.answer({ ask: 'advise', mk: 'e', sk: 'eve' }, null);
  assert.deepEqual(r.lines, [T.noInfo, T.pro, 'Показать, что в записях совпадало со шкалой «Энергия»?']);
  assert.deepEqual(r.buttons.map(b => b.name), ['Энергия', 'Скачать данные']);
  assert.equal(r.offer, true);
  assert.equal(r.yes, undefined);
  assert.deepEqual(M.answer(r.buttons[0].q, r.ctx), M.answer({ ask: 'scale', mk: 'e', sk: 'eve' }, null));
  // отметка о лекарстве: только отказ и слова про врача; записей бот не показывает, предлагает выгрузить их для врача
  r = M.answer({ ask: 'advise', fid: tag('med') }, null);
  assert.deepEqual(r.lines, [T.medNo]);
  assert.deepEqual(r.buttons, [{ name: 'Скачать данные', q: { open: 'export' } }]);
  assert.equal(r.offer, true);
  assert.equal(r.yes, 'export');
  assert.equal(r.ctx, null);
  assert.deepEqual(M.answer({ ask: 'med' }, null), r);
  assert.deepEqual(M.answer({ ask: 'mark', fid: tag('med'), judge: true }, null), r);
  assert.deepEqual(M.answer({ ask: 'pair', fid: tag('med'), mk: 'e', sk: 'pm', judge: true }, null), r);
  // незнакомая отметка или шкала — ответа нет
  assert.equal(M.answer({ ask: 'advise', fid: 't:нет такой' }, null), null);
  assert.equal(M.answer({ ask: 'advise', mk: 'нет такой' }, null), null);
  assert.equal(M.answer({ ask: 'advise' }, null), null);
  // «помогает ли мне зарядка», «что помогает от …»: первой строкой — что оценку не даём, дальше те же записи и тот же разговор
  [{ ask: 'mark', fid: tag('zar') }, { ask: 'scale', mk: 'e', sk: 'eve' }, { ask: 'pair', fid: tag('zar'), mk: 'e', sk: 'eve' }].forEach(q => {
    const plain = M.answer(q, null), judged = M.answer(Object.assign({ judge: true }, q), null);
    assert.deepEqual(judged.lines, [T.noHelps].concat(plain.lines));
    assert.deepEqual(judged.ctx, plain.ctx);
    assert.deepEqual(judged.buttons, plain.buttons);
  });
  // предложение с одной кнопкой есть и у «не нашёл „погода“, могу показать шкалу»
  assert.equal(M.answer({ ask: 'unknown', said: 'погода', mk: 'e' }, null).offer, true);
  assert.equal(M.answer({ ask: 'unknown', said: 'сон' }, null).offer, undefined);
});

test('бот: раздел не назван — единственный раздел шкалы или «в среднем за день»; нет такого раздела — вопрос кнопками', () => {
  assert.equal(M.answer({ ask: 'scale', mk: 'p' }, null).ctx.sk, 'wake');
  assert.equal(M.answer({ ask: 'scale', mk: 'e' }, null).ctx.sk, 'day');
  assert.equal(M.answer({ ask: 'pair', fid: tag('zar'), mk: 'e' }, null).ctx.sk, 'day');
  const r = M.answer({ ask: 'scale', mk: 'p' }, null), n = M.answer({ ask: 'section', sk: 'eve' }, r.ctx);
  assert.deepEqual(n.lines, ['Перед сном шкалы «Отёки» у тебя нет. Какой раздел взять?']);
  assert.deepEqual(n.buttons.map(b => b.name), ['Утро']);
  assert.equal(M.answer(n.buttons[0].q, n.ctx).ctx.sk, 'wake');
});

test('бот: названо несколько, названо то, чего нет, или шкалы нет в разделе — вопрос кнопками, а не молчание', () => {
  // две отметки и шкала: спрашиваем, о какой отметке; кнопка ведёт к паре
  let r = M.answer({ ask: 'choose', scales: ['e'], marks: [tag('zar'), tag('walk')], sk: 'eve' }, null);
  assert.deepEqual(r.lines, [T.whichMark]);
  assert.deepEqual(r.buttons.map(b => b.name), ['Зарядка', 'Прогулка']);
  assert.deepEqual(M.answer(r.buttons[0].q, r.ctx), M.answer({ ask: 'pair', fid: tag('zar'), mk: 'e', sk: 'eve' }, null));
  // две шкалы и отметка: кнопка ведёт к паре
  r = M.answer({ ask: 'choose', scales: ['e', 'p'], marks: [tag('zar')] }, null);
  assert.deepEqual(r.lines, [T.which]);
  assert.deepEqual(r.buttons.map(b => b.name), ['Энергия', 'Отёки']);
  assert.equal(M.answer(r.buttons[1].q, r.ctx).ctx.kind, 'pair');
  // две шкалы без отметки: шкалу со шкалой не сравниваем и говорим это
  r = M.answer({ ask: 'choose', scales: ['e', 'p'], marks: [] }, null);
  assert.deepEqual(r.lines, [T.onlyPairScales, T.which]);
  assert.equal(M.answer(r.buttons[0].q, r.ctx).ctx.kind, 'scale');
  // две отметки без шкалы
  r = M.answer({ ask: 'choose', scales: [], marks: [tag('zar'), tag('walk')] }, null);
  assert.deepEqual(r.lines, [T.onlyPairMarks, T.whichMark]);
  assert.equal(M.answer(r.buttons[1].q, r.ctx).ctx.kind, 'mark');
  // «как часто» с двумя отметками
  r = M.answer({ ask: 'choose', scales: [], marks: [tag('zar'), tag('walk')], freq: true, period: M30 }, null);
  assert.deepEqual(r.lines, [T.whichMark]);
  assert.deepEqual(M.answer(r.buttons[0].q, r.ctx), M.answer({ ask: 'freq', fid: tag('zar'), period: M30 }, null));
  // кнопок не больше четырёх, остальные варианты можно назвать словами (more); незнакомые ключи отбрасываются, выбирать не из чего — ответа нет
  r = M.answer({ ask: 'choose', scales: [], marks: marks.slice(0, 6) }, null);
  assert.equal(r.buttons.length, 4);
  assert.deepEqual(r.more.map(b => b.q.fid), marks.slice(4, 6));
  assert.equal(M.answer(r.more[0].q, r.ctx).ctx.kind, 'mark');
  assert.equal(M.answer({ ask: 'choose', scales: ['e', 'p'], marks: [] }, null).more, undefined);
  assert.equal(M.answer({ ask: 'choose', scales: ['нет такой'], marks: ['t:нет такой'] }, null), null);
  // названо то, чего у человека нет: говорим прямо и предлагаем его шкалы
  r = M.answer({ ask: 'unknown', said: 'сон' }, null);
  assert.deepEqual(r.lines, ['Не нашёл «сон» ни среди шкал, ни среди отметок, поэтому сравнить не с чем.', 'Есть шкалы «Энергия» и «Отёки».']);
  assert.deepEqual(r.buttons.map(b => b.name), ['Энергия', 'Отёки']);
  assert.equal(M.answer(r.buttons[0].q, r.ctx).ctx.kind, 'scale');
  r = M.answer({ ask: 'unknown', said: 'сон', fid: tag('zar') }, null);
  assert.deepEqual(r.lines, ['Не нашёл «сон» ни среди шкал, ни среди отметок, поэтому сравнить не с чем.', 'Могу показать отметку «Зарядка» с другой шкалой. Какую взять?']);
  assert.equal(M.answer(r.buttons[0].q, r.ctx).ctx.kind, 'pair');
  // в вопросе два названия, и оба не его («как погода влияет на давление»): называем оба и предлагаем его шкалы
  r = M.answer({ ask: 'unknown', said: ['погода', 'давление'] }, null);
  assert.deepEqual(r.lines, ['Не нашёл «погода» и «давление» ни среди шкал, ни среди отметок, поэтому сравнить не с чем.', 'Есть шкалы «Энергия» и «Отёки».']);
  assert.deepEqual(r.buttons.map(b => b.name), ['Энергия', 'Отёки']);
  assert.deepEqual(M.answer({ ask: 'unknown', said: ['сон'] }, null), M.answer({ ask: 'unknown', said: 'сон' }, null));
  // «как часто у меня давление»: такой отметки нет — предлагаем отметки человека, кнопка отвечает о частоте за тот же период
  r = M.answer({ ask: 'unknown', said: 'давление', freq: true, period: M30 }, null);
  assert.deepEqual(r.lines, ['Не нашёл «давление» среди твоих отметок.', T.whichMark]);
  assert.equal(r.buttons.length, 4);
  assert.ok(r.buttons.concat(r.more || []).every(b => b.q.ask === 'freq' && b.q.period === M30));
  assert.deepEqual(r.buttons.concat(r.more || []).map(b => b.q.fid), env.features('day').map(f => f.id));
  assert.deepEqual(M.answer(r.buttons[0].q, r.ctx), M.answer({ ask: 'freq', fid: r.buttons[0].q.fid, period: M30 }, null));
  assert.equal(M.answer({ ask: 'unknown', said: 'давление', freq: true, periodMiss: 'all' }, null).lines[0], T.periodMiss);
  // шкала названа, а отметки такой нет: предлагаем саму шкалу, в названном разделе
  r = M.answer({ ask: 'unknown', said: 'погода', mk: 'e', sk: 'eve' }, null);
  assert.deepEqual(r.lines, ['Не нашёл «погода» ни среди шкал, ни среди отметок, поэтому сравнить не с чем.', 'Могу показать, что совпадало со шкалой «Энергия».']);
  assert.deepEqual(r.buttons.map(b => b.name), ['Энергия']);
  assert.deepEqual(M.answer(r.buttons[0].q, r.ctx), M.answer({ ask: 'scale', mk: 'e', sk: 'eve' }, null));
  // то же уточнением в разговоре («а с прогулкой»): одна строка, разговор остаётся о прежнем, кнопка открывает тот же экран
  const before = M.answer({ ask: 'scale', mk: 'e', sk: 'eve', period: M30 }, null);
  r = M.answer({ ask: 'unknown', said: 'прогулкой', follow: true }, before.ctx);
  assert.deepEqual(r.lines, ['Не нашёл «прогулкой» ни среди шкал, ни среди отметок, поэтому сравнить не с чем.']);
  assert.deepEqual(r.buttons.map(b => b.name), [T.open]);
  assert.deepEqual([r.buttons[0].q.view, r.buttons[0].q.mk, r.buttons[0].q.sk, r.buttons[0].q.period], ['scale', 'e', 'eve', M30]);
  assert.deepEqual(r.ctx, before.ctx);
  assert.deepEqual(M.answer({ ask: 'mark', fid: tag('zar'), follow: true }, r.ctx), M.answer({ ask: 'pair', fid: tag('zar'), mk: 'e', sk: 'eve', period: M30 }, null));
  // такой шкалы нет, но словарь знает близкие: называем их; с отметкой кнопки ведут к паре, в разговоре — продолжают его
  r = M.answer({ ask: 'unknown', said: 'сон', near: ['p', 'нет такой'], nearName: 'Сон' }, null);
  assert.deepEqual(r.lines, ['Шкалы «Сон» нет. Есть «Отёки».']);
  assert.deepEqual(r.buttons.map(b => b.name), ['Отёки']);
  assert.deepEqual(M.answer(r.buttons[0].q, r.ctx), M.answer({ ask: 'scale', mk: 'p' }, null));
  r = M.answer({ ask: 'unknown', said: 'сон', near: ['p', 'e'], nearName: 'Сон', fid: tag('salt') }, null);
  assert.deepEqual(r.lines, ['Шкалы «Сон» нет. Есть «Отёки» и «Энергия».']);
  assert.deepEqual(M.answer(r.buttons[0].q, r.ctx), M.answer({ ask: 'pair', fid: tag('salt'), mk: 'p' }, null));
  r = M.answer({ ask: 'unknown', said: 'сон', near: ['p'], nearName: 'Сон', follow: true }, before.ctx);
  assert.deepEqual(r.lines, ['Шкалы «Сон» нет. Есть «Отёки».']);
  assert.deepEqual(r.ctx, before.ctx);
  assert.deepEqual(M.answer(r.buttons[0].q, r.ctx), M.answer({ ask: 'scale', mk: 'p', follow: true }, before.ctx));
  assert.deepEqual(M.answer({ ask: 'unknown', said: 'сон', near: ['нет такой'] }, null), M.answer({ ask: 'unknown', said: 'сон' }, null));
  // шкалы нет в названном разделе: новый вопрос отвечает так же, как уточнение «а перед сном»
  r = M.answer({ ask: 'scale', mk: 'p', sk: 'eve' }, null);
  assert.deepEqual(r.lines, ['Перед сном шкалы «Отёки» у тебя нет. Какой раздел взять?']);
  assert.deepEqual(M.answer(r.buttons[0].q, r.ctx), M.answer({ ask: 'scale', mk: 'p', sk: 'wake' }, null));
  r = M.answer({ ask: 'pair', fid: tag('salt'), mk: 'p', sk: 'eve' }, null);
  assert.deepEqual(r.lines, ['Перед сном шкалы «Отёки» у тебя нет. Какой раздел взять?']);
  assert.deepEqual(M.answer(r.buttons[0].q, r.ctx), M.answer({ ask: 'pair', fid: tag('salt'), mk: 'p', sk: 'wake' }, null));
  // «за день» у шкалы одного раздела — этот раздел
  assert.equal(M.answer({ ask: 'scale', mk: 'p', sk: 'day' }, null).ctx.sk, 'wake');
  assert.equal(M.answer({ ask: 'scale', mk: 'e', sk: 'day' }, null).ctx.sk, 'day');
  // ответ кончается вопросом человеку и под ним есть кнопки-варианты — у ответа asks: на «нет», «не надо» бот скажет «Хорошо.»
  [{ ask: 'choose', scales: ['e'], marks: [tag('zar'), tag('walk')] }, { ask: 'choose', scales: ['e', 'p'], marks: [] },
    { ask: 'unknown', said: 'давление', freq: true }, { ask: 'unknown', said: 'сон', fid: tag('zar') }, { ask: 'helps' }, { ask: 'top' }, { ask: 'scale', mk: 'p', sk: 'eve' },
    { ask: 'unknown', said: 'давление', freq: true, periodMiss: 'all' }].forEach(q => assert.equal(M.answer(q, null).asks, true, JSON.stringify(q)));
  const top = M.answer({ ask: 'top' }, null), about = M.answer({ ask: 'scale', mk: 'e', sk: 'eve' }, null);
  assert.equal(top.lines[top.lines.length - 1], T.which);
  [[{ ask: 'detail' }, top.ctx], [{ ask: 'detail' }, about.ctx], [{ ask: 'days' }, about.ctx], [{ ask: 'section', sk: 'eve' }, M.answer({ ask: 'scale', mk: 'p' }, null).ctx]]
    .forEach(x => assert.equal(M.answer(x[0], x[1]).asks, true, JSON.stringify(x[0])));
  // у обычного ответа, у предложения с одной кнопкой и у ответа без кнопок-вариантов его нет
  [{ ask: 'scale', mk: 'e', sk: 'eve' }, { ask: 'freq', fid: tag('zar') }, { ask: 'pair', fid: tag('zar'), mk: 'e', sk: 'eve' }, { ask: 'unknown', said: 'погода', mk: 'e' },
    { ask: 'advise', fid: tag('zar') }, { ask: 'how' }, { ask: 'med' }, { ask: 'unknown', said: 'сон', near: ['p'], nearName: 'Сон' }].forEach(q => assert.equal(M.answer(q, null).asks, undefined, JSON.stringify(q)));
  [[{ ask: 'why' }, about.ctx], [{ ask: 'why' }, top.ctx], [{ ask: 'days' }, top.ctx]].forEach(x => assert.equal(M.answer(x[0], x[1]).asks, undefined, JSON.stringify(x[0])));
});

test('бот: вопрос про один день начинается строкой «по одному дню не посчитать»; «а утром за месяц» меняет и раздел, и период', () => {
  // «почему сегодня энергия низкая»: тот же ответ о шкале, первой строкой — что один день не сравнить
  const plain = M.answer({ ask: 'scale', mk: 'e', sk: 'eve' }, null);
  let r = M.answer({ ask: 'scale', mk: 'e', sk: 'eve', oneDay: true }, null);
  assert.deepEqual(r.lines, [T.oneDay].concat(plain.lines));
  assert.deepEqual(r.buttons, plain.buttons);
  assert.deepEqual(r.ctx, plain.ctx);
  assert.equal(M.answer({ ask: 'pair', fid: tag('zar'), mk: 'e', sk: 'eve', oneDay: true }, null).lines[0], T.oneDay);
  assert.equal(M.answer({ ask: 'mark', fid: tag('zar'), oneDay: true }, null).lines[0], T.oneDay);
  assert.equal(M.answer({ ask: 'top', oneDay: true }, null).lines[0], T.oneDay);
  // отказам и вопросам-уточнениям строка не нужна
  assert.deepEqual(M.answer({ ask: 'unknown', said: 'сон', oneDay: true }, null), M.answer({ ask: 'unknown', said: 'сон' }, null));
  assert.deepEqual(M.answer({ ask: 'freq', fid: tag('zar'), oneDay: true }, null), M.answer({ ask: 'freq', fid: tag('zar') }, null));
  // раздел и период в одном уточнении
  r = M.answer({ ask: 'section', sk: 'wake', period: M30 }, plain.ctx);
  assert.deepEqual(r, M.answer({ ask: 'scale', mk: 'e', sk: 'wake', period: M30 }, null));
  assert.deepEqual(M.answer({ ask: 'section', sk: 'wake' }, plain.ctx), M.answer({ ask: 'scale', mk: 'e', sk: 'wake' }, null));
});

test('бот: «покажи дни» после «как часто» называет последние дни с отметкой; после шкалы и отметки спрашивает, что взять', () => {
  const f = M.answer({ ask: 'freq', fid: tag('zar') }, null), d = M.answer({ ask: 'days' }, f.ctx);
  const on = idx.filter(i => !F.noDay(i) && F.mark.zar(i)).reverse().map(i => C.dateText(F.dates[i], F.today));
  assert.deepEqual(d.lines, ['Последние дни с отметкой «Зарядка»: ' + on.slice(0, 5).join(', ') + '.']);
  assert.deepEqual(d.buttons.map(b => b.name), ['Ещё дни', T.open]);
  const more = M.answer(d.buttons[0].q, d.ctx);
  assert.deepEqual(more.lines, ['Ещё дни с отметкой «Зарядка»: ' + on.slice(5, 10).join(', ') + '.']);
  assert.deepEqual(M.answer({ ask: 'more' }, d.ctx), more);
  // редкая отметка: дней меньше пяти, кнопки «Ещё дни» нет
  const rare = M.answer({ ask: 'days' }, M.answer({ ask: 'freq', fid: tag('read') }, null).ctx);
  assert.equal(rare.lines[0].split(', ').length, 4);
  assert.equal(rare.buttons.some(b => b.name === 'Ещё дни'), false);
  // в периоде отметки не было
  const none = M.answer({ ask: 'days' }, M.answer({ ask: 'freq', fid: tag('zar'), period: EARLY }, null).ctx);
  assert.deepEqual(none.lines, ['Дней с отметкой «Зарядка» ' + C.periodLabel(EARLY, F.today) + ' нет.']);
  // после шкалы кнопки ведут к паре с этой шкалой, после отметки — к паре с этой отметкой
  const s = M.answer({ ask: 'scale', mk: 'e', sk: 'eve' }, null), sd = M.answer({ ask: 'days' }, s.ctx);
  assert.deepEqual(sd.lines, [T.daysForMark]);
  assert.ok(sd.buttons.length > 0 && sd.buttons.every(b => b.q.ask === 'pair' && b.q.mk === 'e' && b.q.sk === 'eve'));
  const m = M.answer({ ask: 'mark', fid: tag('zar') }, null), md = M.answer({ ask: 'days' }, m.ctx);
  assert.deepEqual(md.lines, [T.daysForScale]);
  assert.ok(md.buttons.length > 0 && md.buttons.every(b => b.q.ask === 'pair' && b.q.fid === tag('zar')));
  // после общего ответа просим назвать отметку и шкалу
  assert.deepEqual(M.answer({ ask: 'days' }, M.answer({ ask: 'top' }, null).ctx).lines, [T.daysName]);
});

test('бот: «как часто» — точные числа за период и за всё время, счёт сходится с дневником', () => {
  const on = (k, a, b) => idx.filter(i => i >= a && i <= b && !F.noDay(i) && F.mark[k](i)).length;
  const known = (a, b) => idx.filter(i => i >= a && i <= b && !F.noDay(i)).length;
  const all = M.answer({ ask: 'freq', fid: tag('zar') }, null);
  assert.equal(on('zar', 0, 299), 93); assert.equal(known(0, 299), 292);
  assert.equal(all.lines[0], 'Отметка «Зарядка»: за всё время 93 дня из 292 с записями.');
  assert.equal(all.lines[2], 'За последние 30 дней: ' + C.days(on('zar', 270, 299)) + ' из ' + known(270, 299) + ' с записями. За последние 7 дней: ' + C.days(on('zar', 293, 299)) + ' из ' + known(293, 299) + '.');
  const m = M.answer({ ask: 'period', period: M30 }, all.ctx);
  assert.equal(m.lines[0], 'За последние 30 дней отметка «Зарядка» стояла ' + C.days(on('zar', 270, 299)) + ' из ' + known(270, 299) + ' с записями, это примерно 3 дня в неделю.');
  assert.equal(m.lines[1], 'За всё время: 93 дня из 292 с записями.');
  /* свой период человека */
  const a = F.dates.indexOf('2026-03-01'), b = F.dates.indexOf('2026-03-31');
  const mar = M.answer({ ask: 'freq', fid: tag('salt'), period: { kind: 'dates', from: '2026-03-01', to: '2026-03-31' } }, null);
  assert.equal(mar.lines[0], 'В марте отметка «Солёное на ночь» стояла ' + C.days(on('salt', a, b)) + ' из ' + known(a, b) + ' с записями, это примерно 2 дня в неделю.');
  assert.equal(M.answer({ ask: 'freq', fid: tag('zar'), period: EARLY }, null).lines[0], 'С 1 ноября по 31 декабря 2025 отметки «Зарядка» не было.');
  assert.equal(M.answer({ ask: 'freq', fid: tag('zar'), period: NOWHERE }, null).lines[0], 'В январе 2024 записей нет.');
  /* за последние 30 дней отметки не было — одна строка; была, но не в последние 7 дней — «ни одного дня» */
  assert.equal(on('read', 270, 299), 0);
  assert.equal(M.answer({ ask: 'freq', fid: tag('read') }, null).lines[2], 'За последние 30 дней отметки не было.');
  const base = F.db(), dates = F.dates.slice(-60);
  const db = { sections: [Object.assign({}, base.sections.find(x => x.k === 'eve'), { scales: ['e'], tags: ['Баня'] })], metrics: [base.metrics.find(x => x.k === 'e')], tags: ['Баня'], counters: [], taps: [], days: {} };
  dates.forEach((d, j) => { db.days[d] = { cp: { eve: { e: 3, time: '22:00', tags: j % 10 === 0 ? { 'Баня': true } : {} } }, cnt: {}, taps: {} }; });   // последняя отметка — 9 дней назад
  const e1 = D.make(F.helpers(db)); e1.isMed = F.isMed;
  const lines = A.make(e1).answer({ ask: 'freq', fid: 't:Баня' }, null).lines;
  assert.equal(lines[lines.length - 1], 'За последние 30 дней: 3 дня из 30 с записями. За последние 7 дней: ни одного дня из 7.');
  /* в последние дни дневник не вёлся: говорим «записей нет», а не «отметки не было» */
  const gap = (from, to) => { const g = { sections: db.sections, metrics: db.metrics, tags: db.tags, counters: [], taps: [], days: {} };
    F.dates.slice(from, to).forEach((d, j) => { g.days[d] = { cp: { eve: { e: 3, time: '22:00', tags: j % 2 === 0 ? { 'Баня': true } : {} } }, cnt: {}, taps: {} }; });
    const e = D.make(F.helpers(g)); e.isMed = F.isMed; const l = A.make(e).answer({ ask: 'freq', fid: 't:Баня' }, null).lines; return l[l.length - 1]; };
  assert.equal(gap(-30, -8), 'За последние 30 дней: 11 дней из 22 с записями. За последние 7 дней записей нет.');
  assert.equal(gap(-90, -40), 'За последние 30 дней записей нет.');
});

test('бот: «почему» называет те же числа дней, что стоят в сравнении; «покажи дни» берёт дни из сравнения', () => {
  const r = M.answer({ ask: 'pair', fid: tag('salt'), mk: 'p' }, null), R = row(tag('salt'), 'p', 'wake');
  const why = M.answer({ ask: 'why' }, r.ctx).lines;
  assert.equal(why[0], 'Это твои записи с 1 ноября 2025 по 27 августа 2026.');
  assert.equal(why[2], 'По дням сравнил ' + C.days(R.on) + ' после отметки и ' + R.off + ' соседних дня, перед которыми её не было.');
  const days = M.answer({ ask: 'days' }, r.ctx);
  /* «после отметки» — это оценка следующего утра: вчера отметка стояла */
  const y = env.target('p', 'wake'), salt = env.features('wake').find(f => f.id === tag('salt')).raw;
  const said = days.lines[0].match(/\d+ [а-я]+ «[^»]+»/g).map(s => s.split(' «')[0]);
  said.forEach(d => { const i = idx.find(k => C.dateText(F.dates[k], F.today) === d); assert.equal(salt[i - 1], true, d); assert.ok(y[i] != null); });
  const more = M.answer({ ask: 'more' }, days.ctx);
  assert.notDeepEqual(more.lines, days.lines);
  assert.equal(more.ctx.skip, 6);
});

test('экран и бот говорят одними словами', () => {
  PERIODS.forEach(p => marks.forEach(fid => {
    const scr = M.pair(fid, 'e', 'eve', p), bot = M.answer({ ask: 'pair', fid, mk: 'e', sk: 'eve', period: p }, null).lines;
    if (scr.none) { assert.ok(bot.indexOf(scr.none) >= 0); return; }
    scr.lines.forEach(l => assert.ok(bot.indexOf(l) >= 0, 'строки рассказа нет в ответе бота: ' + l));
    if (scr.total) assert.ok(bot.indexOf(scr.total) >= 0);
    assert.ok(bot.indexOf(scr.days.line) >= 0, 'сравнения по дням нет в ответе бота');
  }));
  const list = M.byScale('e', 'eve', ALL), bot = M.answer({ ask: 'scale', mk: 'e', sk: 'eve' }, null);
  assert.ok(bot.lines[1].indexOf('«' + list.bars[0].name + '»') > 0);
  assert.deepEqual(bot.buttons.slice(0, 3).map(b => b.name), list.bars.slice(0, 3).map(b => b.name));
});

test('периоды: «за последние N дней» — календарные дни до сегодня; свой период; один день', () => {
  const s30 = M.span(M30);
  assert.equal(s30.b, F.N - 1); assert.equal(s30.a, F.N - 30); assert.equal(s30.label, 'за последние 30 дней');
  const s = M.span(SPRING);
  assert.equal(F.dates[s.a], '2026-03-01'); assert.equal(F.dates[s.b], '2026-05-31'); assert.equal(s.label, 'с 1 марта по 31 мая');
  assert.equal(M.span(NOWHERE).empty, true);
  assert.equal(M.span({ kind: 'dates', from: F.today, to: F.today }).label, 'за 27 августа');
  /* человек не писал неделю: «за последние 7 дней» пусто, хотя в дневнике записи есть */
  const DB = F.db(); F.dates.slice(-7).forEach(d => { delete DB.days[d]; });
  const e2 = D.make(F.helpers(DB)); e2.isMed = F.isMed; const M2 = A.make(e2);
  assert.equal(M2.span(W7).empty, true);
  assert.equal(M2.answer({ ask: 'top', period: W7 }, null).lines[0], 'За последние 7 дней записей нет.');
  assert.equal(M2.span(M30).b, e2.N - 1);
  assert.equal(e2.dates[M2.span(M30).a], F.dates[F.N - 30]);
});

test('бот: длинный рассказ по периодам заменяется итогом и кнопкой «По периодам», короткий идёт целиком; экран получает рассказ целиком', () => {
  // свой придуманный дневник: отметка «Маска» стоит блоками по 60 дней — через день, не стоит, каждый день, не стоит; шкала в третьем блоке поднимается
  const base = F.db(), dates = F.dates.slice(-240);
  const mask = j => { const blk = Math.floor(j / 60); return blk === 0 ? j % 2 === 0 : blk === 2; };
  const level = j => { const blk = Math.floor(j / 60); return blk === 0 ? 2 : blk === 1 ? 3 : blk === 2 ? (j % 60 < 30 ? 3 : 4) : 4; };
  const long = { sections: [Object.assign({}, base.sections.find(x => x.k === 'eve'), { scales: ['e'], tags: ['Маска'] })], metrics: [base.metrics.find(x => x.k === 'e')], tags: ['Маска'], counters: [], taps: [], days: {} };
  dates.forEach((d, j) => { long.days[d] = { cp: { eve: { e: level(j) + (j % 7 === 0 ? 1 : 0), time: '22:00', tags: mask(j) ? { 'Маска': true } : {} } }, cnt: {}, taps: {} }; });
  const eL = D.make(F.helpers(long)); eL.isMed = F.isMed; const ML = A.make(eL);
  const page = ML.pair('t:Маска', 'e', 'eve', ALL), full = (page.total ? [page.total] : []).concat(page.lines);
  assert.ok(full.join(' ').length > 360 && page.periods.length >= 3, 'рассказ в этом дневнике должен быть длинным');
  const on = dates.filter((d, j) => mask(j)).length, n = page.periods.length;
  let r = ML.answer({ ask: 'pair', fid: 't:Маска', mk: 'e', sk: 'eve' }, null);
  assert.equal(r.lines.length, 5);   // заголовок, итог, ход шкалы, «По дням», предупреждение
  assert.equal(r.lines[0], '«Маска» и «Энергия» перед сном, за всё время.');
  assert.equal(r.lines[1], 'Отметка стояла ' + C.days(on) + ' из 240 с записями, с разной частотой: всего ' + n + ' ' + (n === 1 ? 'период' : n < 5 ? 'периода' : 'периодов') + '.');
  assert.match(r.lines[2], /^Шкала /);
  assert.match(r.lines[3], /^По дням: /);
  assert.deepEqual(r.buttons.map(b => b.name), ['По периодам', 'Показать дни', 'За месяц', T.open]);
  r.lines.forEach(l => clean(l, 'длинный рассказ'));
  // по кнопке — рассказ целиком, теми же словами, что «История по периодам» на экране
  const per = ML.answer(r.buttons[0].q, r.ctx);
  assert.equal(per.lines.length, page.history.length + 2);
  page.history.forEach((h, i) => assert.equal(per.lines[i + 1], h.dates + '. ' + h.text));
  // отметка: длинный рассказ о частоте заменяется тем же итогом
  const vm = ML.byMark('t:Маска', ALL), mk = ML.answer({ ask: 'mark', fid: 't:Маска' }, null);
  assert.ok(vm.head.length > 220);
  assert.equal(mk.lines[1], r.lines[1]);
  // короткий рассказ бот говорит целиком и кнопку не добавляет
  const pz = M.pair(tag('zar'), 'e', 'eve', ALL), short = M.answer({ ask: 'pair', fid: tag('zar'), mk: 'e', sk: 'eve' }, null);
  assert.deepEqual(short.lines.slice(1, 1 + pz.lines.length), pz.lines);
  assert.ok(!short.buttons.some(b => b.name === 'По периодам'));
  assert.equal(M.answer({ ask: 'mark', fid: tag('zar') }, null).lines[1], M.byMark(tag('zar'), ALL).head);
  // в перечислениях бот называет не больше трёх названий, остальные — числом
  const sc = M.answer({ ask: 'scale', mk: 'e' }, null), vs = M.byScale('e', 'day', ALL);
  assert.ok(vs.bars.length > 3);
  assert.ok(sc.lines[1].endsWith(' Всего таких отметок ' + vs.bars.length + '.'));
  assert.equal((sc.lines[1].match(/«/g) || []).length, 3);
});

test('пустой дневник и дневник из трёх дней: ответы есть, выводов нет', () => {
  const small = F.db(); Object.keys(small.days).slice(3).forEach(d => { delete small.days[d]; });
  const e3 = D.make(F.helpers(small)); e3.isMed = F.isMed; const M3 = A.make(e3);
  const v = M3.byScale('e', 'eve', ALL);
  assert.equal(v.empty, T.empty); assert.deepEqual(v.bars, []); assert.deepEqual(v.periods, []);
  const top = M3.answer({ ask: 'top' }, null);
  assert.equal(top.lines[0], 'Для сравнения записей за всё время мало: нужно не меньше 14 дней с оценкой и 5 дней с отметкой.');
  marks.forEach(fid => { const r = M3.answer({ ask: 'pair', fid, mk: 'e', sk: 'eve' }, null); assert.ok(r); r.lines.forEach(l => clean(l, 'три дня ' + fid)); });
  const none = F.db(); none.days = {};
  const e0 = D.make(F.helpers(none)); e0.isMed = F.isMed; const M0 = A.make(e0);
  assert.equal(M0.byScale('e', 'eve', ALL).none, true);
  /* пустой дневник: бот отвечает одной строкой без кнопок и без разговора */
  [{ ask: 'top' }, { ask: 'scale', mk: 'e' }, { ask: 'pair', fid: tag('zar'), mk: 'e', sk: 'eve' }, { ask: 'mark', fid: tag('zar') }, { ask: 'helps' }, { ask: 'top', period: M30 }].forEach(q => {
    const r = M0.answer(q, null);
    assert.deepEqual(r.lines, [T.noRecords], JSON.stringify(q)); assert.deepEqual(r.buttons, []); assert.equal(r.ctx, null);
  });
  assert.deepEqual(M0.answer({ ask: 'freq', fid: tag('zar') }, null).lines, ['Отметок «Зарядка» пока нет.']);
  assert.deepEqual(M0.answer({ ask: 'freq', fid: tag('zar') }, null).buttons, []);
  assert.ok(M0.answer({ ask: 'how' }, null));
  /* три дня: число дней в подсказке — дни с оценкой, а не дни, у которых уже есть соседние оценки */
  assert.equal(M3.pair(tag('walk'), 'e', 'pm', ALL).days.text, 'Для сравнения нужно не меньше 14 дней с оценкой, сейчас 3.');
  /* мало записей: другой период предлагается, только если он шире */
  assert.deepEqual(top.buttons.map(b => b.name), ['Открыть «Связи»']);
  assert.deepEqual(M3.answer({ ask: 'top', period: W7 }, null).buttons.map(b => b.name), ['За месяц', 'За всё время', 'Открыть «Связи»']);
  assert.deepEqual(M3.answer({ ask: 'top', period: M30 }, null).buttons.map(b => b.name), ['За всё время', 'Открыть «Связи»']);
  /* даты внутри последних 30 дней («с начала месяца», «с понедельника»): «За месяц» шире; ровно последние 30 дней и даты до них — нет */
  const ago = n => F.dates[F.N - 1 - n], names = (X, p) => X.answer({ ask: 'top', period: p }, null).buttons.map(b => b.name);
  assert.deepEqual(names(M, { kind: 'dates', from: ago(3), to: F.today }), ['За месяц', 'За всё время', 'Открыть «Связи»']);
  assert.deepEqual(names(M, { kind: 'dates', from: ago(5), to: ago(2) }), ['За месяц', 'За всё время', 'Открыть «Связи»']);
  assert.deepEqual(names(M, { kind: 'dates', from: ago(40), to: ago(37) }), ['За всё время', 'Открыть «Связи»']);
  assert.deepEqual(names(M3, { kind: 'dates', from: ago(29), to: F.today }), ['За всё время', 'Открыть «Связи»']);
  assert.deepEqual(names(M3, { kind: 'dates', from: ago(28), to: F.today }), ['За месяц', 'За всё время', 'Открыть «Связи»']);
  assert.deepEqual(M3.answer({ ask: 'scale', mk: 'e', sk: 'eve' }, null).buttons.map(b => b.name), ['Открыть «Связи»']);
});

test('шкал в разделах нет: бот говорит это одной строкой, экрану отдаётся «нет»', () => {
  const DB = F.db(); DB.sections.forEach(s => { s.scales = []; });
  const e = D.make(F.helpers(DB)); e.isMed = F.isMed; const Mx = A.make(e);
  assert.deepEqual(e.metrics, []);
  [{ ask: 'top' }, { ask: 'scale', mk: 'e' }, { ask: 'pair', fid: tag('zar'), mk: 'e' }, { ask: 'mark', fid: tag('zar') }, { ask: 'helps' }].forEach(q => {
    const r = Mx.answer(q, null);
    /* под строкой — какие отметки есть, чтобы было видно, что записи на месте (Астамур, 17.12.2026) */
    assert.deepEqual(r.lines, [T.noScales, 'Отмечены «Кофе» 194 дня, «Зарядка» 93, «Солёное на ночь» 83 и ещё 4.'], JSON.stringify(q)); assert.deepEqual(r.buttons, []); assert.equal(r.ctx, null);
  });
  /* «как часто» шкал не требует */
  assert.equal(Mx.answer({ ask: 'freq', fid: tag('zar') }, null).lines[0], M.answer({ ask: 'freq', fid: tag('zar') }, null).lines[0]);
  /* экран: незнакомая шкала, раздел или отметка — null, без падения */
  assert.equal(Mx.byScale('e', 'eve', ALL), null);
  assert.equal(Mx.pair(tag('zar'), 'e', 'eve', ALL), null);
  assert.equal(Mx.pairStats(tag('zar'), 'e', 'eve', ALL), null);
  assert.equal(Mx.listStats({ mk: 'e', sk: 'eve' }, ALL), null);
  assert.ok(Mx.byMark(tag('zar'), ALL));
  assert.equal(Mx.listStats({ fid: tag('zar') }, ALL), null);
  assert.equal(M.byScale('e', 'nowhere', ALL), null);
  assert.equal(M.byScale('нет такой', 'eve', ALL), null);
  assert.equal(M.pair('t:нет такой', 'e', 'eve', ALL), null);
  assert.equal(M.byMark('t:нет такой', ALL), null);
  assert.equal(M.listStats({ fid: 't:нет такой' }, ALL), null);
});

test('отметок нет совсем: экрану и боту одна строка «сравнивать не с чем», ход шкалы остаётся', () => {
  const DB = F.db(); DB.tags = []; DB.counters = []; DB.taps = []; DB.sections.forEach(s => { s.tags = []; });
  const e = D.make(F.helpers(DB)); e.isMed = F.isMed; const Mx = A.make(e);
  assert.deepEqual(e.marks(), []);
  /* экран: ход шкалы тот же, вместо обоих блоков одна строка */
  const v = Mx.byScale('e', 'eve', ALL);
  assert.equal(v.none, false); assert.equal(v.head, M.byScale('e', 'eve', ALL).head);
  assert.equal(v.empty, T.screenNoMarks);
  assert.deepEqual(v.bars, []); assert.deepEqual(v.periods, []); assert.deepEqual(v.flat, []); assert.deepEqual(v.few, []);
  assert.equal(Mx.listStats({ mk: 'e', sk: 'eve' }, ALL), null);
  /* бот о шкале: её ход и эта строка */
  const sc = Mx.answer({ ask: 'scale', mk: 'e', sk: 'eve' }, null);
  assert.deepEqual(sc.lines, [M.answer({ ask: 'scale', mk: 'e', sk: 'eve' }, null).lines[0], T.noMarks]);
  assert.deepEqual(sc.buttons.map(b => b.name), ['Открыть «Связи»']);
  sc.lines.forEach(l => clean(l, 'нет отметок'));
  /* «покажи связи» и «что помогает»: одна строка без кнопок и без разговора */
  [{ ask: 'top' }, { ask: 'helps' }, { ask: 'top', period: M30 }].forEach(q => {
    const r = Mx.answer(q, null);
    assert.deepEqual(r.lines, [T.noMarks], JSON.stringify(q)); assert.deepEqual(r.buttons, []); assert.equal(r.ctx, null);
  });
  /* «на чём основано» после ответа о шкале: дни с оценкой и та же строка, без «сравнений 0» */
  const why = Mx.answer({ ask: 'why' }, sc.ctx);
  assert.equal(why.lines[why.lines.length - 1], T.noMarks);
  assert.ok(why.lines.some(l => /^Шкала «Энергия» [^:]*: \d+ д\S* с оценкой\.$/.test(l)));
  why.lines.forEach(l => assert.ok(!/сравнений/.test(l), l));
  /* отметки есть, а записей мало: строка другая */
  assert.notEqual(T.screenNoMarks, T.empty);
  assert.equal(M.byScale('e', 'eve', ALL).empty, null);
});

test('кэш и сброс: тот же период считается один раз, после сброса — заново с теми же числами', () => {
  const m = make().M, a = m.family(M30);
  assert.equal(m.family({ kind: 'last', n: 30 }), a);
  assert.notEqual(m.family(ALL), a);
  m.reset();
  const b = m.family(M30);
  assert.notEqual(b, a);
  assert.deepEqual(b.rows.map(r => [r.fid, r.mk, r.sk, r.n, r.q]), a.rows.map(r => [r.fid, r.mk, r.sk, r.n, r.q]));
});

test('«Статистика»: строки собраны и сходятся с расчётом', () => {
  const st = M.pairStats(tag('zar'), 'e', 'eve', ALL), R = row(tag('zar'), 'e', 'eve');
  const rows = {}; st.blocks.forEach(b => b.rows.forEach(r => { rows[(b.title || '') + '/' + r[0]] = r; }));
  assert.deepEqual(st.blocks.map(b => b.title || ''), ['', 'По периодам', 'Сравнение по дням', 'Слова шкалы']);
  assert.equal(rows['/Период'][1], '1 ноября 2025 – 27 августа 2026');
  assert.equal(rows['/Дней с записями'][1], '292');
  assert.equal(rows['/С отметкой / без'][1], '93 / 199');
  assert.equal(rows['/Дней без записи'][1], '8');
  assert.equal(rows['/Дней с записью и оценкой'][1], '292');
  /* «Статистика» называет те же дни, что рассказ: 78 + 214 = 292 с записями, из них 93 с отметкой */
  assert.deepEqual(st.blocks[1].rows.map(r => r[1].split(' · ')[0]), ['0 из 78', '93 из 214']);
  assert.ok(M.pair(tag('zar'), 'e', 'eve', ALL).lines[1].indexOf('93 дня из 214 с записями') > 0);
  assert.equal(rows['Сравнение по дням/Дней в сравнении'][1], String(R.n));
  assert.equal(rows['Сравнение по дням/С отметкой / без'][1], R.on + ' / ' + R.off);
  assert.equal(rows['Сравнение по дням/Разница'][1], '+0,51');
  assert.deepEqual(rows['Сравнение по дням/С поправкой'].slice(1), ['q < 0,001', 'на ' + M.family(ALL).tested + ' сравнений периода']);
  assert.deepEqual(st.blocks[1].rows.map(r => r[0]), ['1 ноября 2025 – 19 января 2026 · отметки не было', '20 января – 27 августа · примерно 3 дня в неделю']);
  assert.equal(st.notes[st.notes.length - 1], T.warn);
  const time = M.pairStats('c:work', 'e', 'eve', ALL).blocks[0].rows;
  assert.deepEqual(time.map(r => r[0]), ['Период', 'Дней с записью времени', 'В среднем за день', 'Дней без записи времени', 'Дней с записью и оценкой']);
  assert.equal(+time[1][1] + +time[3][1], F.N);
  const step = M.pairStats(tag('salt'), 'p', 'wake', ALL);
  assert.deepEqual(step.blocks[step.blocks.length - 1], { title: 'Деления шкалы', rows: [['нет', '1'], ['слегка', '2'], ['заметно', '3'], ['сильно', '4'], ['лицо-подушка', '5']] });
  const few = M.pairStats(tag('read'), 'e', 'eve', ALL);
  assert.deepEqual(few.blocks.find(b => b.title === 'Сравнение по дням').rows, [['Разница', 'Для сравнения нужно не меньше 5 дней с отметкой, сейчас 4.']]);
  const ls = M.listStats({ mk: 'e', sk: 'eve' }, ALL), tested = M.family(ALL).rows.filter(r => r.mk === 'e' && r.sk === 'eve' && !r.skip);
  assert.equal(ls.blocks[1].rows.length, tested.length);
  assert.deepEqual(ls.blocks[1].rows[0], ['Зарядка', '+0,51 шага', 'r = 0,35 · q < 0,001', '93 дня с отметкой, 199 без']);
  assert.ok(ls.notes[0].indexOf('Мало дней для сравнения: Чтение.') === 0);
  const lm = M.listStats({ fid: tag('zar') }, ALL);
  assert.equal(lm.blocks[1].title, '«Зарядка» и шкалы');
  assert.ok(lm.blocks[1].rows.every(r => !/за день/.test(r[0])));
});

test('«Скачать таблицу»: вся статистика периода, те же числа, что в «Статистике», файл открывается в Excel и Numbers', () => {
  const t = M.table(ALL), fam = M.family(ALL), at = name => t.rows.findIndex(r => r.length === 1 && r[0] === name);
  assert.equal(t.file, 'happyday-svyazi-2025-11-01_2026-08-27.csv');
  assert.deepEqual(t.rows.slice(0, 5), [['Amurio Day · Связи'], ['Период', '1 ноября 2025 – 27 августа 2026'], ['Сравнений по дням за период', fam.tested], [T.warn], []]);
  const b1 = at('Сравнение по дням'), b2 = at('Периоды отметок'), b3 = at('Слова шкал'), b4 = at('Пояснения');
  assert.ok(b1 === 5 && b1 < b2 && b2 < b3 && b3 < b4);
  /* 1. сравнение по дням: строка на каждую пару, числа те же, что в расчёте и в «Статистике» */
  const head = t.rows[b1 + 1], pairs = t.rows.slice(b1 + 2, b2 - 1);
  assert.equal(head.length, 19);
  assert.equal(pairs.length, fam.rows.length);
  fam.rows.forEach((r, i) => {
    const x = pairs[i], m = env.metrics.find(mm => mm.k === r.mk);
    assert.equal(x.length, 19);
    /* середина — в минутах у занятия и в разах у счётчика, остальное пусто */
    assert.deepEqual([x[7], x[8]], [r.kind === 'cnt' ? Math.round(r.usual) : null, r.kind === 'num' ? r.usual : null]);
    assert.deepEqual([x[0], x[4], x[5], x[6]], [m.t, r.n, r.on, r.off]);
    assert.equal(x[15], r.sig ? 'да' : 'нет');
    if (r.skip) assert.deepEqual(x.slice(9, 15), [null, null, null, null, null, null]);
    else assert.equal(x[11], Math.round(r.delta * 100) / 100 || 0);
  });
  assert.ok(pairs.some(x => x[15] === 'да') && pairs.some(x => x[15] === 'нет'));
  const zar = pairs.find(x => x[0] === 'Энергия' && x[1] === 'Вечер' && x[2] === 'Зарядка');
  assert.deepEqual(zar.slice(3, 16), ['тег', 292, 93, 199, null, null, 0.32, -0.19, 0.51, 0.35, '< 0,001', '< 0,001', 'да']);
  assert.ok(zar[16].indexOf('(93 дня с отметкой, 199 остальных).') > 0);
  assert.equal(zar[18], 'шкала выше');
  /* 2. периоды отметок: «Зарядка» и энергия перед сном — те же периоды, дни и средние, что в «По периодам» её страницы */
  const ph = t.rows[b2 + 1], col = ph.indexOf('Энергия перед сном');
  assert.ok(col > 7);
  const zp = t.rows.slice(b2 + 2, b3 - 1).filter(x => x[0] === 'Зарядка');
  assert.deepEqual(zp.map(x => [x[2], x[3], x[4], x[5], x[6], x[col]]), [['1 ноября 2025', '19 января 2026', 'отметки не было', 0, 78, 2], ['20 января 2026', '27 августа 2026', 'примерно 3 дня в неделю', 93, 214, 5]]);
  assert.deepEqual(M.pairStats(tag('zar'), 'e', 'eve', ALL).blocks[1].rows.map(r => r[1]), ['0 из 78 · 2,0', '93 из 214 · 5,0']);
  /* 3. слова шкал: у шкалы с делениями — те же деления, что в «Статистике» */
  assert.deepEqual(t.rows.slice(b3 + 2, b4 - 1).filter(x => x[0] === 'Отёки'), [['Отёки', 'нет', '1'], ['Отёки', 'слегка', '2'], ['Отёки', 'заметно', '3'], ['Отёки', 'сильно', '4'], ['Отёки', 'лицо-подушка', '5']]);
  /* 4. пояснения: предупреждение и строка про врача (в дневнике есть отметка о лекарстве) */
  const notes = t.rows.slice(b4 + 1).map(x => x[0]);
  assert.ok(notes.indexOf(T.warn) >= 0 && notes[notes.length - 1] === T.med);
  /* тексты без кривых мест и без слов о причине, оценке и совете; число — числом */
  t.rows.forEach((x, i) => x.forEach((v, j) => { if (typeof v === 'string') clean(v, 'таблица ' + i + ':' + j); else assert.ok(v === null || Number.isFinite(v), 'таблица ' + i + ':' + j); }));
  /* другой период — свои числа; период без записей — таблицы нет, кнопке нечего скачать */
  const m30 = M.table(M30);
  assert.equal(m30.rows[2][1], M.family(M30).tested);
  assert.ok(/^happyday-svyazi-\d{4}-\d\d-\d\d_2026-08-27\.csv$/.test(m30.file));
  assert.equal(M.table(NOWHERE), null);
  /* CSV, как у «Скачать данные»: BOM, «;», \r\n, число с запятой без кавычек, опасное начало и «;» — в кавычках */
  assert.equal(A.csv([['a;b', 'x"y', -0.19, null, '=СУММ(A1)', '-1', 'обычный', 0.51], []]), '\uFEFF"a;b";"x""y";-0,19;;"=СУММ(A1)";"-1";обычный;0,51\r\n');
  const text = A.csv(t.rows);
  assert.equal(text.charAt(0), '\uFEFF');
  assert.equal(text.split('\r\n').length, t.rows.length);
  assert.ok(!/[^\r]\n/.test(text));
  assert.ok(text.indexOf('Энергия;Вечер;Зарядка;тег;292;93;199;;;0,32;-0,19;0,51;0,35;< 0,001;< 0,001;да;') > 0);
});

/* разговор для сверки слов: [подпись, вопрос, к какому ответу уточнение (подпись) или null] */
const TALK = [
  ['шкала', { ask: 'scale', mk: 'e' }, null],
  ['шкала → почему', { ask: 'why' }, 'шкала'],
  ['шкала → по периодам', { ask: 'periods' }, 'шкала'],
  ['шкала → подробнее', { ask: 'detail' }, 'шкала'],
  ['шкала → а перед сном', { ask: 'section', sk: 'eve' }, 'шкала'],
  ['шкала → а за месяц', { ask: 'period', period: { kind: 'last', n: 30 } }, 'шкала'],
  ['шкала по делениям', { ask: 'scale', mk: 'p' }, null],
  ['пара', { ask: 'pair', fid: 't:Зарядка', mk: 'e', sk: 'eve' }, null],
  ['пара → почему', { ask: 'why' }, 'пара'],
  ['пара → покажи дни', { ask: 'days' }, 'пара'],
  ['пара → ещё дни', { ask: 'more' }, 'пара → покажи дни'],
  ['пара → по периодам', { ask: 'periods' }, 'пара'],
  ['пара → что делать', { ask: 'advice' }, 'пара'],
  ['пара → это хорошо', { ask: 'good' }, 'пара'],
  ['пара → это нормально', { ask: 'norm' }, 'пара'],
  ['пара → а за месяц', { ask: 'period', period: { kind: 'last', n: 30 } }, 'пара'],
  ['пара → а с отёками', { ask: 'scale', mk: 'p', follow: true }, 'пара'],
  ['пара → а прогулка', { ask: 'mark', fid: 't:Прогулка', follow: true }, 'пара'],
  ['пара наутро', { ask: 'pair', fid: 't:Солёное на ночь', mk: 'p' }, null],
  ['пара наутро → почему', { ask: 'why' }, 'пара наутро'],
  ['пара наутро → покажи дни', { ask: 'days' }, 'пара наутро'],
  ['пара с лекарством', { ask: 'pair', fid: 't:Лекарство от аллергии', mk: 'e', sk: 'pm' }, null],
  ['пара со временем', { ask: 'pair', fid: 'c:work', mk: 'e', sk: 'eve' }, null],
  ['пара со временем → почему', { ask: 'why' }, 'пара со временем'],
  ['пара со временем → покажи дни', { ask: 'days' }, 'пара со временем'],
  ['пара, мало дней', { ask: 'pair', fid: 't:Чтение', mk: 'e', sk: 'eve' }, null],
  ['пара, мало дней → почему', { ask: 'why' }, 'пара, мало дней'],
  ['пара, отметки ещё не было', { ask: 'pair', fid: 't:Зарядка', mk: 'e', sk: 'eve', period: { kind: 'dates', from: '2025-11-01', to: '2025-12-31' } }, null],
  ['пара, отметки ещё не было → что делать', { ask: 'advice' }, 'пара, отметки ещё не было'],
  ['отметка', { ask: 'mark', fid: 't:Зарядка' }, null],
  ['отметка → почему', { ask: 'why' }, 'отметка'],
  ['отметка → по периодам', { ask: 'periods' }, 'отметка'],
  ['отметка о лекарстве', { ask: 'mark', fid: 't:Лекарство от аллергии' }, null],
  ['занятие со временем', { ask: 'mark', fid: 'c:work' }, null],
  ['как часто', { ask: 'freq', fid: 't:Зарядка' }, null],
  ['как часто → а за месяц', { ask: 'period', period: { kind: 'last', n: 30 } }, 'как часто'],
  ['как часто → по периодам', { ask: 'periods' }, 'как часто'],
  ['как часто, отметка пропала', { ask: 'freq', fid: 't:Лекарство от аллергии' }, null],
  ['как часто, редкая', { ask: 'freq', fid: 't:Чтение' }, null],
  ['как часто в марте', { ask: 'freq', fid: 'p:coffee', period: { kind: 'dates', from: '2026-03-01', to: '2026-03-31' } }, null],
  ['покажи связи', { ask: 'top' }, null],
  ['покажи связи → почему', { ask: 'why' }, 'покажи связи'],
  ['покажи связи за неделю', { ask: 'top', period: { kind: 'last', n: 7 } }, null],
  ['шкала за период без записей', { ask: 'scale', mk: 'e', period: { kind: 'dates', from: '2024-01-01', to: '2024-01-31' } }, null],
  ['как читать', { ask: 'how' }, null],
  ['о лекарствах', { ask: 'med' }, null],
  ['что помогает', { ask: 'helps' }, null],
  ['помогает ли зарядка', { ask: 'mark', fid: 't:Зарядка', judge: true }, null],
  ['что помогает от отёков', { ask: 'scale', mk: 'p', judge: true }, null],
  ['стоит ли бросить зарядку', { ask: 'advise', fid: 't:Зарядка' }, null],
  ['стоит ли отменить лекарство', { ask: 'advise', fid: 't:Лекарство от аллергии' }, null],
  ['не нашёл, могу показать шкалу', { ask: 'unknown', said: 'погода', mk: 'e', sk: 'eve' }, null],
  ['не нашёл ни шкалы, ни отметки из вопроса', { ask: 'unknown', said: ['погода', 'давление'] }, null],
  ['как часто: такой отметки нет', { ask: 'unknown', said: 'давление', freq: true }, null],
  ['как часто, период не понят', { ask: 'freq', fid: 't:Зарядка', periodMiss: 'all' }, null],
  ['шкала в марте, период понят частью', { ask: 'scale', mk: 'e', period: { kind: 'dates', from: '2026-03-01', to: '2026-03-31' }, periodMiss: 'part' }, null],
  ['шкала → а за выходные', { ask: 'periodMiss' }, 'шкала'],
  ['шкала за месяц', { ask: 'scale', mk: 'e', period: { kind: 'last', n: 30 } }, null],
  ['шкала за месяц → а отёки за выходные', { ask: 'scale', mk: 'p', follow: true, periodMiss: 'all' }, 'шкала за месяц'],
  ['как часто зарядка или прогулка, период не понят', { ask: 'choose', scales: [], marks: ['t:Зарядка', 't:Прогулка'], freq: true, periodMiss: 'all' }, null],
  ['шкала с понедельника, записей мало', { ask: 'scale', mk: 'e', period: { kind: 'dates', from: '2026-08-24', to: '2026-08-27' } }, null],
  ['пара за 14 дней', { ask: 'pair', fid: 't:Зарядка', mk: 'e', sk: 'eve', period: { kind: 'last', n: 14 } }, null],
  ['как менялась шкала', { ask: 'trend', mk: 'e' }, null],
  ['как менялась шкала за месяц', { ask: 'trend', mk: 'e', period: { kind: 'last', n: 30 } }, null],
  ['как менялась отметка', { ask: 'trend', fid: 't:Зарядка' }, null],
  ['шкала → как менялось', { ask: 'trend' }, 'шкала'],
  ['как часто → как менялось', { ask: 'trend' }, 'как часто'],
  ['что было в дни с отметкой', { ask: 'cooc', fid: 't:Зарядка' }, null],
  ['что было в дни с отметкой, такой нет', { ask: 'unknown', said: 'бассейн', cooc: true }, null],
  ['не нашёл ничего', { ask: 'unknown', said: 'сон' }, null]
];
function talk(M) {
  const got = {}, out = {};
  TALK.forEach(([name, q, after]) => {
    const r = M.answer(q, after ? got[after].ctx : null);
    got[name] = r;
    out[name] = r && { lines: r.lines, buttons: r.buttons.map(b => b.name) };
  });
  return out;
}
const FROZEN = {
 "шкала": { "lines": [ "За всё время шкала «Энергия» в среднем за день повышалась: от «вяло» к «бодро». С 5 апреля держалась около «бодро».", "По дням: «Лекарство от аллергии» — чуть выше, «Зарядка» — чуть выше, «Гости» (8 дней, мало) — чуть ниже. Всего таких отметок 5.", "По периодам шкала была выше, когда чаще стояли «Зарядка», «Лекарство от аллергии», «Гости».", "Это видно в твоих записях.", "По записям нельзя судить о лекарстве или лечении. Менять приём можно только с врачом." ], "buttons": [ "Гости", "Лекарство от аллергии", "Зарядка", "По периодам", "Открыть «Связи»" ]},
 "шкала → почему": { "lines": [ "Это твои записи с 1 ноября 2025 по 27 августа 2026.", "Шкала «Энергия» в среднем за день: 292 дня с оценкой.", "По дням сравнил дни с каждой отметкой и соседние дни без неё: сравнений 7, заметная разница в 5.", "Записи не показывают причину." ], "buttons": [ "Открыть «Связи»" ]},
 "шкала → по периодам": { "lines": [ "За всё время шкала «Энергия» в среднем за день была выше в периоды, когда чаще стояли «Зарядка», «Лекарство от аллергии», «Гости».", "И когда больше времени занимало занятие «Работа».", "Это видно в твоих записях.", "По записям нельзя судить о лекарстве или лечении. Менять приём можно только с врачом." ], "buttons": [ "Зарядка", "Лекарство от аллергии", "Гости", "Открыть «Связи»" ]},
 "шкала → подробнее": { "lines": [ "Что показать?" ], "buttons": [ "Гости", "Лекарство от аллергии", "По периодам", "На чём основано", "Открыть «Связи»" ]},
 "шкала → а перед сном": { "lines": [ "За всё время шкала «Энергия» перед сном повышалась: от «вяло» к «бодро». С 25 марта держалась около «бодро».", "По дням: «Зарядка» — выше, «Солёное на ночь» — чуть ниже, «Работа» (больше времени) — чуть выше.", "По периодам шкала была выше, когда чаще стояли «Зарядка», «Лекарство от аллергии», «Гости».", "Это видно в твоих записях.", "По записям нельзя судить о лекарстве или лечении. Менять приём можно только с врачом." ], "buttons": [ "Зарядка", "Солёное на ночь", "Работа", "По периодам", "Открыть «Связи»" ]},
 "шкала → а за месяц": { "lines": [ "За последние 30 дней шкала «Энергия» в среднем за день держалась около «бодро».", "По дням: «Работа» (больше времени; 8 дней, мало) — чуть выше.", "Это видно в твоих записях." ], "buttons": [ "Работа", "За всё время", "Открыть «Связи»" ]},
 "шкала по делениям": { "lines": [ "За всё время шкала «Отёки» утром держалась около «слегка».", "По дням: «Солёное на ночь» (наутро) — выше, «Работа» (больше времени накануне) — чуть ниже.", "Это видно в твоих записях." ], "buttons": [ "Солёное на ночь", "Работа", "За месяц", "Открыть «Связи»" ]},
 "пара": { "lines": [ "«Зарядка» и «Энергия» перед сном, за всё время.", "До 19 января отметки не было. Шкала держалась около «вяло».", "С 20 января отметка появилась и стояла примерно 3 дня в неделю: 93 дня из 214 с записями. Шкала повышалась: от «вяло» к «бодро». С 25 марта держалась около «бодро».", "По дням: в дни с отметкой шкала выше, чем в соседние дни без неё (93 дня с отметкой, 199 остальных).", "Это видно в твоих записях." ], "buttons": [ "Показать дни", "За месяц", "Открыть «Связи»" ]},
 "пара → почему": { "lines": [ "Это твои записи с 1 ноября 2025 по 27 августа 2026.", "Отметка «Зарядка» стояла 93 дня из 292 с записями.", "По дням сравнил 93 дня с отметкой и 199 соседних дней без неё.", "Почему в эти дни шкала выше, записи не показывают." ], "buttons": [ "Показать дни", "Открыть «Связи»" ]},
 "пара → покажи дни": { "lines": [ "Последние дни с отметкой «Зарядка»: 27 августа «бодро», 25 августа «бодро», 20 августа «бодро».", "Без неё: 26 августа «бодро», 24 августа «полон сил», 22 августа «средне»." ], "buttons": [ "Ещё дни", "Открыть «Связи»" ]},
 "пара → ещё дни": { "lines": [ "Ещё дни с отметкой «Зарядка»: 18 августа «бодро», 16 августа «полон сил», 13 августа «бодро».", "Без неё: 21 августа «бодро», 19 августа «полон сил», 17 августа «средне»." ], "buttons": [ "Ещё дни", "Открыть «Связи»" ]},
 "пара → по периодам": { "lines": [ "«Зарядка» и «Энергия» перед сном, за всё время.", "1 ноября 2025 – 19 января 2026. Отметки не было. Шкала держалась около «вяло».", "20 января – 27 августа. Примерно 3 дня в неделю: 93 дня из 214 с записями. Шкала повышалась: от «вяло» к «бодро». С 25 марта держалась около «бодро».", "Это видно в твоих записях." ], "buttons": [ "Открыть «Связи»" ]},
 "пара → что делать": { "lines": [ "Я не могу решать за тебя и давать советы.", "Если нужна консультация специалиста, могу помочь собрать и сопоставить данные: их можно скачать и показать ему." ], "buttons": [ "Показать дни", "Другие совпадения", "Скачать данные" ]},
 "пара → это хорошо": { "lines": [ "Я не могу решать за тебя, хорошо это или плохо.", "Если нужна консультация специалиста, могу помочь собрать и сопоставить данные: их можно скачать и показать ему." ], "buttons": [ "Показать дни", "Скачать данные" ]},
 "пара → это нормально": { "lines": [ "Нормы я не знаю: я не врач и сравниваю только твои дни между собой.", "Если нужна консультация специалиста, могу помочь собрать и сопоставить данные: их можно скачать и показать ему." ], "buttons": [ "Показать дни", "Скачать данные" ]},
 "пара → а за месяц": { "lines": [ "«Зарядка» и «Энергия» перед сном, за последние 30 дней.", "Весь период отметка стояла примерно 3 дня в неделю: 12 дней из 29 с записями. Шкала держалась около «бодро».", "По дням: в дни с отметкой шкала выше, чем в соседние дни без неё (12 дней с отметкой, 17 остальных). Дней с отметкой мало, вывод может поменяться.", "Это видно в твоих записях." ], "buttons": [ "Показать дни", "За всё время", "Открыть «Связи»" ]},
 "пара → а с отёками": { "lines": [ "«Зарядка» и «Отёки» утром, за всё время.", "До 19 января отметки не было. Шкала держалась около «слегка».", "С 20 января отметка появилась и стояла примерно 3 дня в неделю: 93 дня из 214 с записями. Шкала держалась около «слегка».", "По дням: заметной разницы между днями с отметкой и соседними днями без неё нет (93 дня с отметкой, 199 остальных).", "Это видно в твоих записях." ], "buttons": [ "Показать дни", "За месяц", "Открыть «Связи»" ]},
 "пара → а прогулка": { "lines": [ "«Прогулка» и «Энергия» перед сном, за всё время.", "Весь период отметка стояла 1–2 дня в неделю: 58 дней из 262 с записями. Шкала повышалась: от «вяло» к «бодро». С 25 марта держалась около «бодро».", "По дням: заметной разницы между днями с отметкой и соседними днями без неё нет (58 дней с отметкой, 204 остальных).", "Это видно в твоих записях." ], "buttons": [ "Показать дни", "За месяц", "Открыть «Связи»" ]},
 "пара наутро": { "lines": [ "«Солёное на ночь» и «Отёки» утром, за всё время.", "Весь период отметка стояла примерно 2 дня в неделю: 83 дня из 292 с записями. Шкала держалась около «слегка».", "По дням: наутро после дней с отметкой шкала около «сильно», после соседних дней без неё около «слегка» (81 день с отметкой, 202 остальных).", "Это видно в твоих записях." ], "buttons": [ "Показать дни", "За месяц", "Открыть «Связи»" ]},
 "пара наутро → почему": { "lines": [ "Это твои записи с 1 ноября 2025 по 27 августа 2026.", "Отметка «Солёное на ночь» стояла 83 дня из 292 с записями.", "По дням сравнил 81 день после отметки и 202 соседних дня, перед которыми её не было.", "Почему после этих дней шкала выше, записи не показывают." ], "buttons": [ "Показать дни", "Открыть «Связи»" ]},
 "пара наутро → покажи дни": { "lines": [ "Последние дни после отметки «Солёное на ночь»: 25 августа «сильно», 22 августа «сильно», 18 августа «сильно».", "После дней без неё: 27 августа «слегка», 26 августа «заметно», 21 августа «заметно»." ], "buttons": [ "Ещё дни", "Открыть «Связи»" ]},
 "пара с лекарством": { "lines": [ "«Лекарство от аллергии» и «Энергия» после обеда, за всё время.", "До 1 марта отметки не было. Шкала держалась около «вяло».", "С 2 марта отметка появилась и стояла 4–5 дней в неделю: 59 дней из 87 с записями. Шкала держалась около «бодро».", "С 8 июня отметки не было. Шкала держалась около «бодро».", "По дням: в дни с отметкой шкала чуть выше, чем в соседние дни без неё (59 дней с отметкой, 203 остальных).", "Это видно в твоих записях.", "По записям нельзя судить о лекарстве или лечении. Менять приём можно только с врачом." ], "buttons": [ "Показать дни", "За месяц", "Открыть «Связи»" ]},
 "пара со временем": { "lines": [ "«Работа» и «Энергия» перед сном, за всё время.", "Сначала времени уходило в среднем 3 ч в день. Шкала повышалась: от «вяло» к «средне». С 18 февраля держалась около «средне».", "С 26 марта времени уходило больше: в среднем 5 ч в день. Шкала держалась около «бодро».", "По дням: в дни больше 4 ч (середина по записям) шкала чуть выше, чем в соседние дни (83 дня больше 4 ч, 126 остальных).", "Это видно в твоих записях." ], "buttons": [ "Показать дни", "За месяц", "Открыть «Связи»" ]},
 "пара со временем → почему": { "lines": [ "Это твои записи с 1 ноября 2025 по 27 августа 2026.", "Дней с записью времени «Работа»: 209, в среднем 4 ч в день.", "По дням сравнил 83 дня, когда времени больше 4 ч, и 126 остальных.", "Почему в эти дни шкала выше, записи не показывают." ], "buttons": [ "Показать дни", "Открыть «Связи»" ]},
 "пара со временем → покажи дни": { "lines": [ "«Работа»: середина по записям — 4 ч в день.", "Последние дни, когда времени больше середины: 26 августа «бодро» (7 ч), 24 августа «полон сил» (6 ч), 22 августа «средне» (5 ч).", "Остальные дни: 25 августа «бодро» (4 ч), 18 августа «бодро» (3 ч), 15 августа «бодро» (4 ч)." ], "buttons": [ "Ещё дни", "Открыть «Связи»" ]},
 "пара, мало дней": { "lines": [ "«Чтение» и «Энергия» перед сном, за всё время.", "Отметка стояла всего 4 дня из 292 с записями. Шкала повышалась: от «вяло» к «бодро». С 25 марта держалась около «бодро».", "По дням: для сравнения нужно не меньше 5 дней с отметкой, сейчас 4.", "Это видно в твоих записях." ], "buttons": [ "Показать дни", "За месяц", "Открыть «Связи»" ]},
 "пара, мало дней → почему": { "lines": [ "Это твои записи с 1 ноября 2025 по 27 августа 2026.", "Отметка «Чтение» стояла 4 дня из 292 с записями.", "Для сравнения нужно не меньше 5 дней с отметкой, сейчас 4." ], "buttons": [ "Показать дни", "Открыть «Связи»" ]},
 "пара, отметки ещё не было": { "lines": [ "«Зарядка» и «Энергия» перед сном, с 1 ноября по 31 декабря 2025.", "С 1 ноября по 31 декабря 2025 отметки не было." ], "buttons": [ "За всё время", "Открыть «Связи»" ]},
 "пара, отметки ещё не было → что делать": { "lines": [ "Я не могу решать за тебя и давать советы.", "Если нужна консультация специалиста, могу помочь собрать и сопоставить данные: их можно скачать и показать ему." ], "buttons": [ "Другие совпадения", "Скачать данные" ]},
 "отметка": { "lines": [ "«Зарядка», за всё время.", "До 19 января отметки не было. С 20 января отметка появилась и стояла примерно 3 дня в неделю: 93 дня из 214 с записями.", "По дням с отметкой: «Энергия» перед сном выше.", "По периодам: когда отметка стояла чаще, выше была шкала «Энергия».", "Это видно в твоих записях." ], "buttons": [ "Энергия", "Открыть «Связи»" ]},
 "отметка → почему": { "lines": [ "Это твои записи с 1 ноября 2025 по 27 августа 2026.", "Отметка «Зарядка» стояла 93 дня из 292 с записями.", "По дням сравнил дни с отметкой и соседние дни без неё по каждой шкале: сравнений 4, заметная разница в 1.", "Записи не показывают причину." ], "buttons": [ "Открыть «Связи»" ]},
 "отметка → по периодам": { "lines": [ "В периоды, когда отметка стояла чаще, шкалы были выше: «Энергия» утром, после обеда, перед сном.", "Это видно в твоих записях." ], "buttons": [ "Энергия", "Открыть «Связи»" ]},
 "отметка о лекарстве": { "lines": [ "«Лекарство от аллергии», за всё время.", "До 1 марта отметки не было. С 2 марта отметка появилась и стояла 4–5 дней в неделю: 59 дней из 87 с записями. С 8 июня отметки не было.", "По дням с отметкой: «Энергия» после обеда чуть выше.", "По периодам: когда отметка стояла чаще, выше была шкала «Энергия».", "Это видно в твоих записях.", "По записям нельзя судить о лекарстве или лечении. Менять приём можно только с врачом." ], "buttons": [ "Энергия", "Открыть «Связи»" ]},
 "занятие со временем": { "lines": [ "«Работа», за всё время.", "Сначала времени уходило в среднем 3 ч в день. С 26 марта времени уходило больше: в среднем 5 ч в день.", "По дням, когда времени больше середины: наутро «Отёки» чуть ниже, «Энергия» перед сном чуть выше.", "По периодам: когда времени уходило больше, выше была шкала «Энергия».", "Это видно в твоих записях." ], "buttons": [ "Отёки", "Энергия", "Открыть «Связи»" ]},
 "как часто": { "lines": [ "Отметка «Зарядка»: за всё время 93 дня из 292 с записями.", "С 20 января — примерно 3 дня в неделю.", "За последние 30 дней: 12 дней из 29 с записями. За последние 7 дней: 2 дня из 6." ], "buttons": [ "По периодам", "Открыть «Связи»" ]},
 "как часто → а за месяц": { "lines": [ "За последние 30 дней отметка «Зарядка» стояла 12 дней из 29 с записями, это примерно 3 дня в неделю.", "За всё время: 93 дня из 292 с записями." ], "buttons": [ "За всё время", "Открыть «Связи»" ]},
 "как часто → по периодам": { "lines": [ "«Зарядка», за всё время.", "До 19 января отметки не было. С 20 января отметка появилась и стояла примерно 3 дня в неделю: 93 дня из 214 с записями." ], "buttons": [ "С чем совпадало", "Открыть «Связи»" ]},
 "как часто, отметка пропала": { "lines": [ "Отметка «Лекарство от аллергии»: за всё время 59 дней из 262 с записями.", "Последняя отметка 7 июня, с тех пор её не было." ], "buttons": [ "По периодам", "Открыть «Связи»" ]},
 "как часто, редкая": { "lines": [ "Отметка «Чтение»: за всё время 4 дня из 292 с записями.", "Последняя отметка 19 июля.", "За последние 30 дней отметки не было." ], "buttons": [ "По периодам", "Открыть «Связи»" ]},
 "как часто в марте": { "lines": [ "В марте отметка «Кофе» стояла 20 дней из 30 с записями, это 4–5 дней в неделю. Всего 26 раз.", "За всё время: 194 дня из 292 с записями, 260 раз." ], "buttons": [ "За всё время", "Открыть «Связи»" ]},
 "покажи связи": { "lines": [ "По дням за всё время заметнее всего:", "«Солёное на ночь»: наутро «Отёки» выше.", "«Зарядка»: «Энергия» перед сном выше.", "«Гости» (8 дней, мало): «Энергия» после обеда ниже.", "Всего таких совпадений 13.", "Это видно в твоих записях.", "О какой шкале рассказать?" ], "buttons": [ "Отёки", "Энергия", "Открыть «Связи»" ]},
 "покажи связи → почему": { "lines": [ "Это твои записи с 1 ноября 2025 по 27 августа 2026.", "По дням сравнил дни с каждой отметкой и соседние дни без неё по каждой шкале: сравнений 35, заметная разница в 13.", "Записи не показывают причину." ], "buttons": [ "Открыть «Связи»" ]},
 "покажи связи за неделю": { "lines": [ "Для сравнения по дням нужен период от месяца." ], "buttons": [ "За месяц", "За всё время", "Открыть «Связи»" ]},
 "шкала за период без записей": { "lines": [ "В январе 2024 записей нет." ], "buttons": [ "За всё время", "Открыть «Связи»" ]},
 "как читать": { "lines": [ "В «Связях» два факта. По периодам: когда отметка появилась, стала чаще или пропала и как в это время шла шкала. По дням: отличаются ли дни с отметкой от соседних дней без неё, для этого нужно не меньше 14 дней с оценкой. Записи не показывают причину." ], "buttons": [ "Открыть «Связи»" ]},
 "о лекарствах": { "lines": [ "Про лекарства и лечение не подскажу: я не врач. По записям об этом судить нельзя. Менять приём можно только с врачом. Могу помочь выгрузить записи, чтобы показать их врачу." ], "buttons": [ "Скачать данные" ]},
 "что помогает": { "lines": [ "Что помогает, а что мешает, решать тебе: чужая оценка подходит не всем и не всегда. Могу показать, что совпадало с твоими шкалами. Какую взять?" ], "buttons": [ "Энергия", "Отёки" ]},
 "помогает ли зарядка": { "lines": [ "Помогает или мешает, решать тебе: чужая оценка подходит не всем и не всегда. Вот что в записях.", "«Зарядка», за всё время.", "До 19 января отметки не было. С 20 января отметка появилась и стояла примерно 3 дня в неделю: 93 дня из 214 с записями.", "По дням с отметкой: «Энергия» перед сном выше.", "По периодам: когда отметка стояла чаще, выше была шкала «Энергия».", "Это видно в твоих записях." ], "buttons": [ "Энергия", "Открыть «Связи»" ]},
 "что помогает от отёков": { "lines": [ "Помогает или мешает, решать тебе: чужая оценка подходит не всем и не всегда. Вот что в записях.", "За всё время шкала «Отёки» утром держалась около «слегка».", "По дням: «Солёное на ночь» (наутро) — выше, «Работа» (больше времени накануне) — чуть ниже.", "Это видно в твоих записях." ], "buttons": [ "Солёное на ночь", "Работа", "За месяц", "Открыть «Связи»" ]},
 "стоит ли бросить зарядку": { "lines": [ "Справки об этом у меня нет. Решать тебе.", "Если нужна консультация специалиста, могу помочь собрать и сопоставить данные: их можно скачать и показать ему.", "Показать, что в записях совпадало с отметкой «Зарядка»?" ], "buttons": [ "Зарядка", "Скачать данные" ]},
 "стоит ли отменить лекарство": { "lines": [ "Про лекарства и лечение не подскажу: я не врач. По записям об этом судить нельзя. Менять приём можно только с врачом. Могу помочь выгрузить записи, чтобы показать их врачу." ], "buttons": [ "Скачать данные" ]},
 "не нашёл, могу показать шкалу": { "lines": [ "Не нашёл «погода» ни среди шкал, ни среди отметок, поэтому сравнить не с чем.", "Могу показать, что совпадало со шкалой «Энергия»." ], "buttons": [ "Энергия" ]},
 "не нашёл ни шкалы, ни отметки из вопроса": { "lines": [ "Не нашёл «погода» и «давление» ни среди шкал, ни среди отметок, поэтому сравнить не с чем.", "Есть шкалы «Энергия» и «Отёки»." ], "buttons": [ "Энергия", "Отёки" ]},
 "как часто: такой отметки нет": { "lines": [ "Не нашёл «давление» среди твоих отметок.", "О какой отметке рассказать?" ], "buttons": [ "Зарядка", "Прогулка", "Лекарство от аллергии", "Солёное на ночь" ]},
 "как часто, период не понят": { "lines": [ "Период не разобрал, показываю за всё время. Можно так: «за месяц», «в октябре», «с 1 по 15 октября».", "Отметка «Зарядка»: за всё время 93 дня из 292 с записями.", "С 20 января — примерно 3 дня в неделю.", "За последние 30 дней: 12 дней из 29 с записями. За последние 7 дней: 2 дня из 6." ], "buttons": [ "По периодам", "Открыть «Связи»" ]},
 "шкала в марте, период понят частью": { "lines": [ "Период разобрал не полностью.", "В марте шкала «Энергия» в среднем за день держалась около «средне».", "По дням: «Лекарство от аллергии» (9 дней без отметки, мало) — чуть выше.", "Это видно в твоих записях.", "По записям нельзя судить о лекарстве или лечении. Менять приём можно только с врачом." ], "buttons": [ "Лекарство от аллергии", "За месяц", "За всё время", "Открыть «Связи»" ]},
 "шкала → а за выходные": { "lines": [ "Период не разобрал. Можно так: «за месяц», «в октябре», «с 1 по 15 октября»." ], "buttons": [ "За месяц" ]},
 "шкала за месяц": { "lines": [ "За последние 30 дней шкала «Энергия» в среднем за день держалась около «бодро».", "По дням: «Работа» (больше времени; 8 дней, мало) — чуть выше.", "Это видно в твоих записях." ], "buttons": [ "Работа", "За всё время", "Открыть «Связи»" ]},
 "шкала за месяц → а отёки за выходные": { "lines": [ "Период не разобрал. Можно так: «за месяц», «в октябре», «с 1 по 15 октября».", "За последние 30 дней шкала «Отёки» утром держалась около «слегка».", "По дням: «Солёное на ночь» (наутро; 8 дней, мало) — выше.", "Это видно в твоих записях." ], "buttons": [ "Солёное на ночь", "За всё время", "Открыть «Связи»" ]},
 "как часто зарядка или прогулка, период не понят": { "lines": [ "Период не разобрал, показываю за всё время. Можно так: «за месяц», «в октябре», «с 1 по 15 октября».", "О какой отметке рассказать?" ], "buttons": [ "Зарядка", "Прогулка" ]},
 "шкала с понедельника, записей мало": { "lines": [ "С 24 по 27 августа шкала «Энергия» в среднем за день держалась около «бодро».", "Для сравнения по дням нужен период от месяца." ], "buttons": [ "За месяц", "За всё время", "Открыть «Связи»" ]},
 "пара за 14 дней": { "lines": [ "«Зарядка» и «Энергия» перед сном, за последние 14 дней.", "Отметка стояла 5 дней из 13 с записями. Шкала держалась около «бодро».", "Для сравнения по дням нужен период от месяца.", "Это видно в твоих записях." ], "buttons": [ "Показать дни", "За месяц", "За всё время", "Открыть «Связи»" ]},
 "как менялась шкала": { "lines": [ "Шкала «Энергия» в среднем за день повышалась: от «вяло» к «бодро».", "Ноябрь 2025–январь: около «вяло».", "Февраль–март: около «средне».", "1 апреля – 27 августа: около «бодро».", "Это видно в твоих записях." ], "buttons": [ "Что совпадало", "Открыть «Связи»" ]},
 "как менялась шкала за месяц": { "lines": [ "За последние 30 дней шкала «Энергия» в среднем за день держалась около «бодро».", "Это видно в твоих записях." ], "buttons": [ "За всё время", "Что совпадало", "Открыть «Связи»" ]},
 "как менялась отметка": { "lines": [ "Отметки «Зарядка» в ноябре и декабре 2025 не было.", "Январь: 5 дней из 30 с записями.", "1 февраля – 27 августа: примерно 3 дня в неделю, 88 дней из 202." ], "buttons": [ "С чем совпадало", "Открыть «Связи»" ]},
 "шкала → как менялось": { "lines": [ "Шкала «Энергия» в среднем за день повышалась: от «вяло» к «бодро».", "Ноябрь 2025–январь: около «вяло».", "Февраль–март: около «средне».", "1 апреля – 27 августа: около «бодро».", "Это видно в твоих записях." ], "buttons": [ "Что совпадало", "Открыть «Связи»" ]},
 "как часто → как менялось": { "lines": [ "Отметки «Зарядка» в ноябре и декабре 2025 не было.", "Январь: 5 дней из 30 с записями.", "1 февраля – 27 августа: примерно 3 дня в неделю, 88 дней из 202." ], "buttons": [ "С чем совпадало", "Открыть «Связи»" ]},
 "что было в дни с отметкой": { "lines": [ "Отметка «Зарядка» стояла 93 дня из 292 с записями.", "В эти же дни ещё стояли «Кофе» 62 дня, «Лекарство от аллергии» 27, «Прогулка» 19, «Гости» 3, «Чтение» 1.", "Время занятия «Работа» записано в 62 из них." ], "buttons": [ "С чем совпадало", "Открыть «Связи»" ]},
 "что было в дни с отметкой, такой нет": { "lines": [ "Не нашёл «бассейн» среди твоих отметок, поэтому не знаю, что было в те дни.", "О какой отметке рассказать?" ], "buttons": [ "Зарядка", "Прогулка", "Лекарство от аллергии", "Солёное на ночь" ]},
 "не нашёл ничего": { "lines": [ "Не нашёл «сон» ни среди шкал, ни среди отметок, поэтому сравнить не с чем.", "Есть шкалы «Энергия» и «Отёки»." ], "buttons": [ "Энергия", "Отёки" ]}
};

test('слова бота на придуманном дневнике дословно', () => {
  const got = talk(M);
  Object.keys(FROZEN).forEach(name => assert.deepEqual(got[name], FROZEN[name], name));
  assert.deepEqual(Object.keys(got), Object.keys(FROZEN));
});

test('«с начала лечения» (Астамур, 19.12.2026): начало — первый день с отметкой о лекарстве, тег пропуска не в счёт; без такой отметки — с первой записи', () => {
  const { env, M } = make();
  const r = M.answer({ ask: 'trend', mk: 'e', treat: true }, null);
  assert.equal(r.lines[0], 'Считаю с 2 марта: в этот день впервые отмечено «Лекарство от аллергии».');
  assert.deepEqual(r.ctx.period, { kind: 'dates', from: '2026-03-02', to: env.today });
  /* свой период в вопросе важнее: строки про начало нет */
  const own = M.answer({ ask: 'trend', mk: 'e', treat: true, period: { kind: 'last', n: 30 } }, null);
  assert.ok(!/^Считаю/.test(own.lines[0]));
  /* тег пропуска раньше лекарства: начало всё равно по самому лекарству */
  const sk = F.db(); sk.tags.push('Пропустил лекарство'); sk.days[F.dates[10]].tags['Пропустил лекарство'] = true;
  const es = D.make(F.helpers(sk)); es.isMed = F.isMed; es.isSkip = n => /пропус/i.test(n);
  assert.equal(A.make(es).answer({ ask: 'trend', mk: 'e', treat: true }, null).lines[0], 'Считаю с 2 марта: в этот день впервые отмечено «Лекарство от аллергии».');
  /* отметок о лекарстве нет: за всё время и строка, откуда считаю */
  const no = F.db(); no.tags = no.tags.filter(t => t !== F.TAG.med); no.sections.forEach(s => { s.tags = s.tags.filter(t => t !== F.TAG.med); });
  const en = D.make(F.helpers(no)); en.isMed = F.isMed;
  const rn = A.make(en).answer({ ask: 'trend', mk: 'e', treat: true }, null);
  assert.equal(rn.lines[0], 'Считаю с первой записи. Если лечение началось позже, назови дату, например «с 1 сентября».');
  assert.deepEqual(rn.ctx.period, { kind: 'all' });
});

test('бот: период короче месяца — только ход и строка о периоде, сравнений по дням нет ни в одном ответе (Астамур, 17.12.2026)', () => {
  const { M } = make(), zar = tag('zar');
  [7, 14, 21, 27].forEach(n => {
    const period = { kind: 'last', n };
    [{ ask: 'scale', mk: 'e', sk: 'eve', period }, { ask: 'mark', fid: zar, period }, { ask: 'pair', fid: zar, mk: 'e', sk: 'eve', period }, { ask: 'top', period }].forEach(q => {
      const r = M.answer(q, null), where = q.ask + ' ' + n;
      if (r.lines.some(l => /не было|записей нет/.test(l))) return;
      assert.ok(r.lines.includes(T.shortSpan), where + ': ' + r.lines.join(' | '));
      ['why', 'periods', 'detail'].forEach(ask => { const a = r.ctx && M.answer({ ask }, r.ctx); if (a) assert.ok(!a.lines.some(l => /^По дням|сравнил/.test(l)), where + ' ' + ask + ': ' + a.lines.join(' | ')); });
      assert.ok(!r.lines.some(l => /^По дням|^По периодам/.test(l)), where + ': ' + r.lines.join(' | '));
      assert.ok(r.buttons.some(b => b.name === 'За месяц' || b.name === 'За всё время'), where + ' ' + r.buttons.map(b => b.name));
    });
  });
  const month = M.answer({ ask: 'scale', mk: 'e', sk: 'eve', period: { kind: 'last', n: 28 } }, null);
  assert.ok(!month.lines.includes(T.shortSpan));
});

test('бот: «что влияет на…» ставит у отметки «(N дней, мало)», как «покажи связи»; вторая пометка через точку с запятой (Астамур, 22.12.2026)', () => {
  const { M } = make();
  let marked = 0;
  [ALL, { kind: 'last', n: 90 }, { kind: 'last', n: 30 }].forEach(period => ['e', 'p'].forEach(mk => ['eve', 'wake', 'day'].forEach(sk => {
    const r = M.answer({ ask: 'scale', mk, sk, period }, null), v = r && r.ctx && M.byScale(r.ctx.mk, r.ctx.sk, period);
    if (!v) return;
    const line = r.lines.find(l => /^По дням: «/.test(l)) || '';
    v.bars.slice(0, 3).forEach(b => {
      if (!line.includes('«' + b.name + '»')) return;
      const own = line.split('«' + b.name + '»')[1].split(' — ')[0];
      assert.equal(!!b.note, /дн(я|ей|ень)[^)]*, мало\)$/.test(own), line);
      assert.ok(!/\) \(/.test(line), line);
      if (b.note) marked++;
    });
  })));
  assert.ok(marked > 0);
});

test('бот: ход по месяцам — текущий месяц датами, а не «пока»; у месяцев прошлого года стоит год (Астамур, 22.12.2026)', () => {
  const { M } = make(), all = M.answer({ ask: 'trend', mk: 'e', period: ALL }, null).lines;
  const mark = M.answer({ ask: 'trend', fid: tag('zar'), period: ALL }, null).lines;
  all.concat(mark).forEach(l => assert.ok(!/ пока:/.test(l), l));
  assert.ok(all.some(l => /^1 [а-я]+ – 27 августа: /.test(l)), all.join(' | '));
  assert.equal(mark[0], 'Отметки «Зарядка» в ноябре и декабре 2025 не было.');
});

test('«История» пары: частота в подписи периода та же, что в тексте; в «Статистике» тоже (Астамур, 22.12.2026)', () => {
  const { env, M } = make();
  let rates = 0;
  env.features('eve').filter(f => f.kind === 'tag').forEach(f => [ALL, { kind: 'last', n: 90 }].forEach(period => {
    const q = M.pair(f.id, 'e', 'eve', period);
    if (!q || q.none || q.kind !== 'tag') return;
    q.history.forEach((h, i) => {
      const P = q.periods[i], own = C.rate(P.on, P.known), where = f.name + ' ' + h.dates + ': ' + h.rate;
      assert.ok(h.text.toLowerCase().includes(h.rate.toLowerCase()), where + ' | ' + h.text);
      if (own && !P.series) { assert.equal(h.rate, own, where); rates++; }
      /* число дней не стоит два раза: либо в подписи, либо под ней */
      if (/с записями/.test(h.rate)) assert.ok(!/с записями/.test(h.short), where + ' | ' + h.short);
    });
  }));
  assert.ok(rates > 3);
});

test('«Статистика»: «в среднем за день» без второго «в среднем» (22.12.2026)', () => {
  const { M } = make(), sub = sk => M.pairStats(tag('zar'), 'e', sk, ALL).blocks.map(b => b.sub).find(x => /в среднем/.test(x || ''));
  assert.match(sub('day'), / в среднем за день, из 7$/);
  assert.match(sub('eve'), / перед сном в среднем, из 7$/);
});
