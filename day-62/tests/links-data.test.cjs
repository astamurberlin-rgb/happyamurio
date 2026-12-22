'use strict';
/* Day · «Связи»: ряды по дням из записей дневника (links-data.js).
   Что смотрит: дни идут подряд от первой записи до последней, пустые дни остаются пустыми; отметка тега — «стояла», «раздел заполнен,
   но её нет» и «неизвестно»; нажатие счётчика считается только до оценки раздела, число нажатий за день — как в приложении; время занятия и оценки шкалы читаются как записаны;
   «в среднем за день» — среднее разделов со шкалой; отметка из более позднего раздела и время занятий для первого раздела дня
   сравниваются со следующим днём; разделы шкалы, подписи «когда» и порядок отметок — как в настройках человека.
   Дневник придуманный (tests/links-fixture.cjs), настоящих записей здесь нет. */
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../links-data.js');
const F = require('./links-fixture.cjs');

const env = D.make(F.helpers(F.db()));
const idx = Array.from({ length: F.N }, (_, i) => i);
const feat = (sk, id) => env.features(sk).find(f => f.id === id);

test('дни: подряд от первой записи до последней, дня без записей нет в rec', () => {
  assert.equal(env.N, F.N);
  assert.deepEqual(env.dates, F.dates);
  assert.equal(env.today, F.today);
  idx.forEach(i => assert.equal(env.rec[i] === null, F.noDay(i), 'день ' + i));
  /* дневник с дырой в неделю: дни дыры есть в списке и пусты */
  const gap = D.make(F.helpers({ sections: [{ k: 'wake', t: 'Утро', scales: ['e'], tags: [] }], metrics: [{ k: 'e', t: 'Энергия' }], tags: [], counters: [], taps: [],
    days: { '2026-01-30': { cp: { wake: { e: 3 } } }, '2026-02-06': { cp: { wake: { e: 5 } } } } }));
  assert.equal(gap.N, 8);
  assert.deepEqual(gap.target('e', 'wake'), [3, null, null, null, null, null, null, 5]);
  /* пустой дневник */
  const none = D.make(F.helpers({ sections: [], metrics: [], tags: [], counters: [], taps: [], days: {} }));
  assert.equal(none.N, 0);
  assert.deepEqual(none.metrics, []);
  /* главная завела пустой день за сегодня, а записей нет: дневник всё равно пуст */
  const opened = D.make(F.helpers({ sections: [{ k: 'wake', t: 'Утро', scales: ['e'], tags: [] }], metrics: [{ k: 'e', t: 'Энергия' }], tags: [], counters: [], taps: [],
    days: { '2026-02-06': { cp: {}, tags: {}, train: null, screen: {}, note: '', num: {} } } }));
  assert.equal(opened.N, 0);
  /* тот же пустой день рядом с записью: дни идут как раньше, до сегодня */
  const later = D.make(F.helpers({ sections: [{ k: 'wake', t: 'Утро', scales: ['e'], tags: [] }], metrics: [{ k: 'e', t: 'Энергия' }], tags: [], counters: [], taps: [],
    days: { '2026-02-04': { cp: { wake: { e: 3 } } }, '2026-02-06': { cp: {}, tags: {}, train: null, screen: {}, note: '', num: {} } } }));
  assert.equal(later.N, 3);
});

test('тег раздела: стояла — true, раздел заполнен без неё — false, раздел не заполнен или дня нет — null', () => {
  const walk = feat('day', 't:' + F.TAG.walk).raw;
  idx.forEach(i => assert.equal(walk[i], F.noDay(i) || F.noPm(i) ? null : F.mark.walk(i), 'день ' + i));
  const zar = feat('day', 't:' + F.TAG.zar).raw;
  idx.forEach(i => assert.equal(zar[i], F.noDay(i) ? null : F.mark.zar(i), 'день ' + i));
});

test('тег без раздела: читается из отметок дня; записи есть, а её нет — false', () => {
  const g = feat('day', 't:' + F.TAG.guests).raw;
  idx.forEach(i => assert.equal(g[i], F.noDay(i) ? null : F.mark.guests(i), 'день ' + i));
  assert.equal(g.filter(v => v === true).length, 8);
});

test('тег, отмеченный в чужом разделе, всё равно считается отметкой дня', () => {
  const DB = F.db();
  DB.days[F.dates[0]].cp.eve.tags[F.TAG.zar] = true;            // «Зарядка» из раздела «Утро» отмечена вечером
  const e = D.make(F.helpers(DB));
  assert.equal(e.features('day').find(f => f.id === 't:' + F.TAG.zar).raw[0], true);
});

test('нажатие счётчика: считается до оценки раздела, для дня в целом — любое', () => {
  const wake = feat('wake', 'p:coffee').raw, pm = feat('pm', 'p:coffee').raw, eve = feat('eve', 'p:coffee').raw, day = feat('day', 'p:coffee').raw;
  idx.forEach(i => {
    if (F.noDay(i)) { [wake, pm, eve, day].forEach(s => assert.equal(s[i], null, 'день ' + i)); return; }
    assert.equal(wake[i], i % 3 === 0, 'утро, день ' + i);          // 07:30 раньше утренней оценки в 08:00, 16:00 позже
    assert.equal(pm[i], F.noPm(i) ? i % 3 !== 2 : i % 3 === 0, 'день, день ' + i);   // 16:00 позже дневной оценки в 14:00; раздел не заполнен — времени оценки нет, считается любое нажатие
    assert.equal(eve[i], i % 3 !== 2, 'вечер, день ' + i);
    assert.equal(day[i], i % 3 !== 2, 'за день, день ' + i);
  });
});

test('нажатие без времени считается; день без единой записи — неизвестно', () => {
  const DB = { sections: [{ k: 'wake', t: 'Утро', scales: ['e'], tags: [] }], metrics: [{ k: 'e', t: 'Энергия' }], tags: [], counters: [], taps: [{ k: 'tea', t: 'Чай' }],
    days: { '2026-03-01': { cp: { wake: { e: 3, time: '08:00' } }, taps: { tea: [{}] } }, '2026-03-02': { cp: { wake: { e: 3, time: '08:00' } }, taps: {} }, '2026-03-03': { cp: {}, taps: {} },
      '2026-03-04': { cp: {}, taps: { tea: [{ t: '23:00' }] } } } };
  const e = D.make(F.helpers(DB));
  assert.deepEqual(e.features('wake').find(f => f.id === 'p:tea').raw, [true, false, null, true]);
});

test('число нажатий счётчика за день: запись без числа — одно нажатие; у тега и занятия со временем числа нет', () => {
  const n = env.count('p:coffee');
  /* num у счётчика: до оценки раздела, пусто и ноль — там же, где null и false у ряда «была или нет» */
  ['wake', 'pm', 'eve', 'day'].forEach(sk => { const f = feat(sk, 'p:coffee');
    f.num.forEach((v, i) => { assert.equal(v == null, f.raw[i] == null, sk + ' ' + i); if (v != null) assert.equal(v > 0, f.raw[i], sk + ' ' + i); }); });
  assert.deepEqual(feat('day', 'p:coffee').num.map(v => v || 0), n.map(v => v || 0));
  idx.forEach(i => assert.equal(n[i], F.noDay(i) ? null : i % 3 === 0 ? (i % 9 === 0 ? 3 : 1) : i % 3 === 1 ? 1 : 0, 'день ' + i));
  assert.equal(env.count('t:Зарядка'), null);
  assert.equal(env.count('c:work'), null);
});

test('время занятия: минуты за день как записаны, без записи — null', () => {
  const w = feat('day', 'c:work').raw;
  idx.forEach(i => assert.equal(w[i], F.noDay(i) ? null : F.work(i), 'день ' + i));
});

test('оценки шкалы: в разделе как записаны, «в среднем за день» — среднее разделов со шкалой', () => {
  const wake = env.target('e', 'wake'), pm = env.target('e', 'pm'), eve = env.target('e', 'eve'), day = env.target('e', 'day');
  idx.forEach(i => {
    if (F.noDay(i)) { [wake, pm, eve, day].forEach(s => assert.equal(s[i], null)); return; }
    assert.equal(wake[i], F.rating.eWake(i));
    assert.equal(pm[i], F.noPm(i) ? null : F.rating.ePm(i));
    assert.equal(eve[i], F.rating.eEve(i));
    const parts = [F.rating.eWake(i), F.rating.eEve(i)].concat(F.noPm(i) ? [] : [F.rating.ePm(i)]);
    assert.ok(Math.abs(day[i] - parts.reduce((s, v) => s + v, 0) / parts.length) < 1e-9, 'день ' + i);
  });
  assert.deepEqual(env.target('p', 'wake').filter(v => v != null).length, F.N - idx.filter(F.noDay).length);
});

test('старая отметка встаёт на нынешнюю шкалу: оценка проходит через markV страницы', () => {
  const e = D.make(F.helpers(F.db(), { markV: (m, day, v) => day === F.dates[3] ? v + 100 : v }));
  assert.equal(e.target('e', 'wake')[3], F.rating.eWake(3) + 100);
  assert.equal(e.target('e', 'wake')[4], F.rating.eWake(4));
  assert.ok(e.target('e', 'day')[3] > 30);
});

test('со следующим днём сравниваются: отметка из более позднего раздела и время занятий для первого раздела дня', () => {
  const lag = (sk, id) => feat(sk, id).lag;
  assert.equal(lag('wake', 't:' + F.TAG.salt), true);               // вечерняя отметка и утренняя шкала
  assert.equal(lag('wake', 't:' + F.TAG.walk), true);               // дневная отметка и утренняя шкала
  assert.equal(lag('pm', 't:' + F.TAG.salt), true);
  assert.equal(lag('eve', 't:' + F.TAG.salt), false);               // свой раздел
  assert.equal(lag('eve', 't:' + F.TAG.zar), false);                // отметка из более раннего раздела
  assert.equal(lag('wake', 't:' + F.TAG.guests), false);            // тег без раздела
  assert.equal(lag('day', 't:' + F.TAG.salt), false);               // «за день» никогда не сдвигается
  assert.equal(lag('wake', 'c:work'), true);                        // первый раздел дня: время занятий — вчерашнее
  assert.equal(lag('pm', 'c:work'), false);
  assert.equal(lag('day', 'c:work'), false);
  assert.equal(lag('wake', 'p:coffee'), false);
});

test('шкалы и их разделы: только шкалы, которые стоят в разделах; «В среднем за день» — когда разделов больше одного', () => {
  assert.deepEqual(env.metrics.map(m => m.k), ['e', 'p']);
  assert.deepEqual(env.scopes('e').map(s => s.sk), ['wake', 'pm', 'eve', 'day']);
  assert.deepEqual(env.scopes('p').map(s => s.sk), ['wake']);
  assert.deepEqual(env.scopes('e').map(s => s.name), ['Утро', 'День', 'Вечер', 'В среднем за день']);
});

test('подписи «когда»: из словаря разделов, из настройки раздела, для своего раздела — по названию', () => {
  assert.equal(env.whenOf('wake'), 'утром');
  assert.equal(env.whenOf('eve'), 'перед сном');
  assert.equal(env.whenOf('day'), 'в среднем за день');   // «в среднем за день» везде (Астамур, 17.12.2026)
  assert.equal(env.whenLong('day'), 'в среднем за день');
  const DB = F.db();
  DB.sections.push({ k: 'sOwn', t: 'Прогулка с собакой', scales: ['e'], tags: [] }, { k: 'sW', t: 'Зеркало', w: 'утром у зеркала', scales: ['e'], tags: [] });
  const e = D.make(F.helpers(DB));
  assert.equal(e.whenOf('sOwn'), '— прогулка с собакой');
  assert.equal(e.whenLong('sOwn'), 'в разделе «Прогулка с собакой»');
  assert.equal(e.whenOf('sW'), 'утром у зеркала');
  assert.equal(e.whenLong('sW'), 'утром у зеркала');
});

test('отметки для выбора: теги, занятия со временем, счётчики нажатий, пропуски приёмов — в порядке настроек', () => {
  assert.deepEqual(env.marks().map(m => m.id), ['t:Зарядка', 't:Прогулка', 't:Лекарство от аллергии', 't:Солёное на ночь', 't:Чтение', 't:Гости', 'c:work', 'p:coffee']);
  assert.deepEqual(env.marks().map(m => m.kind), ['tag', 'tag', 'tag', 'tag', 'tag', 'tag', 'cnt', 'tag']);
  assert.deepEqual(env.features('eve').map(f => f.id), env.marks().map(m => m.id));
  /* пропуск приёма пищи приходит со страницы готовым рядом */
  const e = D.make(F.helpers(F.db(), { mealFeats: () => [{ k: 'pm', id: 'm:pm', t: 'Без обеда' }], mealSeries: (k, days) => days.map((d, i) => i % 2 ? true : false) }));
  const m = e.features('wake').find(f => f.id === 'm:pm');
  assert.equal(m.kind, 'tag');
  assert.equal(m.lag, true);                                          // обед позже утра
  assert.equal(m.raw.length, F.N);
  assert.equal(e.marks().slice(-1)[0].id, 'm:pm');
});
