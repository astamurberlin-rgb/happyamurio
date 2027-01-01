'use strict';
/* Day · «Наблюдение» (day-obs.js, Астамур 19.12.2026): период с началом и концом — дни кубиками и счёт «за наблюдение».
   Придуманный дневник links-fixture.cjs, настоящих записей нет. — Claude · 19.12.2026 */
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const R = path.resolve(__dirname, '..');
const O = require('../day-obs.js');
globalThis.DayObs = O;
const box = {}; vm.createContext(box);
for (const f of ['day-bot/words.js', 'day-bot/parser.js', 'day-bot/links.js'])
  vm.runInContext(fs.readFileSync(path.join(R, f), 'utf8').replace(/^const (DayScaleWords|DaySpeech|DayLinksSpeech)\b/m, 'globalThis.$1'), box);
const D = require('../links-data.js'), A = require('../links-answers.js'), F = require('./links-fixture.cjs');
const plain = x => JSON.parse(JSON.stringify(x));

test('дни наблюдения: от дня начала до дня конца, конец в 00:00 — без последнего дня', () => {
  const o = {a: '2026-12-02T09:00', b: '2026-12-30T09:00'};
  assert.equal(O.days(o).length, 29);
  assert.deepEqual(O.days({a: '2026-12-01T09:00', b: '2026-12-03T00:00'}), ['2026-12-01', '2026-12-02']);
  assert.deepEqual(O.days({a: '2026-12-03T09:00', b: '2026-12-01T09:00'}), []);
  assert.equal(O.addMonth('2026-01-31T10:00'), '2026-02-28T10:00');
  assert.equal(O.addDays('2026-12-28T19:20', 7), '2027-01-04T19:20');
});
test('состояние, день по счёту, отрезок для расчёта', t => {
  t.mock.timers.enable({apis: ['Date'], now: Date.parse('2026-12-19T13:20:00Z')});   // подпись дописывает год, когда он не нынешний
  const o = {a: '2026-12-02T09:00', b: '2026-12-30T09:00'};
  assert.equal(O.state(o, '2026-12-01T23:59'), 'soon');
  assert.equal(O.state(o, '2026-12-19T16:20'), 'on');
  assert.equal(O.state(o, '2026-12-30T09:00'), 'done');
  assert.equal(O.dayNo(o, '2026-12-19'), 18);
  assert.deepEqual(O.rangeOf(o, '2026-12-19'), {kind: 'dates', from: '2026-12-02', to: '2026-12-19'});
  assert.deepEqual(O.rangeOf(o, '2027-01-10'), {kind: 'dates', from: '2026-12-02', to: '2026-12-30'});
  assert.equal(O.rangeOf(o, '2026-11-30'), null);
  assert.equal(O.caption(o, '2026-12-19T16:20', '2026-12-19'), 'Идёт · день 18 из 29 · до 30 дек' + (new Date().getFullYear() === 2026 ? '' : ' 2026') + ', 9:00');
});
test('о каком наблюдении речь: идущее, иначе ближайшее, иначе последнее', () => {
  const db = {observations: [
    {id: 'x', a: '2026-10-01T09:00', b: '2026-10-15T09:00'},
    {id: 'y', a: '2026-12-02T09:00', b: '2026-12-30T09:00'},
    {id: 'z', a: '2027-01-01T07:00', b: '2027-01-15T07:00'}]};
  assert.equal(O.pick(db, '2026-12-19T10:00').id, 'y');
  assert.equal(O.pick(db, '2026-11-01T10:00').id, 'y');
  assert.equal(O.pick(db, '2027-02-01T10:00').id, 'z');
  assert.equal(O.pick({}, '2027-02-01T10:00'), null);
});
test('кубики: записи, без записей, сегодня, впереди', () => {
  const db = {days: {'2026-12-02': {cp: {wake: {e: 3}}}, '2026-12-03': {cp: {}}}};
  const c = O.cubes({a: '2026-12-02T09:00', b: '2026-12-06T09:00'}, db, '2026-12-04');
  assert.deepEqual(c.map(x => x.cls), ['', 'no', 'no now', 'fut', 'fut']);
});
test('бот: «за наблюдение» — период из «Связей», первой строкой — за какие дни', () => {
  const env = D.make(F.helpers(F.db())); env.isMed = F.isMed;
  const days = env.dates;
  const benv = () => ({words: box.DayScaleWords, ctx: null, today: F.today, sections: [], scales: () => env.metrics, marks: () => env.marks()});
  const ask = q => box.DayLinksSpeech.read(q, benv()) || box.DayLinksSpeech.none(q, benv());
  const q = ask('как менялась энергия за наблюдение');
  assert.deepEqual(plain(q), {ask: 'trend', mk: 'e', obs: true});
  assert.equal(ask('что совпадало с энергией с начала наблюдения').obs, true);
  // наблюдения нет — ответ за всё время, первой строкой об этом
  env.obs = () => null;
  assert.equal(A.make(env).answer(q, null).lines[0], 'Наблюдения пока нет, показываю за всё время. Завести его можно в «Связях»: «Новое наблюдение».');
  // наблюдение идёт: считаю за его дни
  const a = days[days.length - 30] + 'T09:00', o = {id: 'o1', t: 'Новая доза', a, b: O.addMonth(a)};
  env.obs = () => o;
  const r = A.make(env).answer(q, null);
  assert.match(r.lines[0], /^Считаю за наблюдение «Новая доза»: с \d+ \S+( \d{4})?, 9:00 до \d+ \S+( \d{4})?, 9:00\.$/);
  assert.equal(r.ctx.period.obs, 'o1');
  assert.equal(r.ctx.period.from, days[days.length - 30]);
});
/* 22.12.2026: наблюдение — шкала и срок («Да» Астамура). Свои шкалы, отметки и идущее наблюдение — придуманные */
const M = require('../day-bot/more-obs.js');
const ENV = {scales: [{k: 'mDry', t: 'Сухость'}, {k: 'mPuffy', t: 'Отёки'}, {k: 'anx', t: 'Тревожность'}], more: [{k: 'mood', t: 'Настроение'}], words: {},
  marks: [{id: 't:Вино', name: 'Вино'}, {id: 'p:cof', name: 'Шот кофе'}, {id: 'c:walk', name: 'Прогулка'}], running: {t: 'Без кислот'}};
test('бот: наблюдение за своей шкалой, срок и даты', () => {
  const as = (q, e = ENV) => { const a = M.match(q, e); return a && [a.kind, a.scale || null, a.term ? a.term.n + a.term.unit : null]; };
  assert.deepEqual(as('Последи за сухостью с 1 декабря, без кислот'), ['obs_new', 'mDry', null]);
  assert.deepEqual(as('Заведи наблюдение за отёками на две недели своим разделом'), ['obs_new', 'mPuffy', '2week']);
  assert.deepEqual(as('наблюдай за тревожностью каждый день'), ['obs_new', 'anx', null]);
  assert.deepEqual(as('Заведи наблюдение на месяц'), ['obs_new', null, '1month']);
  assert.equal(as('Наблюдай за давлением две недели'), null);       // такой шкалы нет — фраза идёт дальше
  assert.equal(as('запиши в дневник: хочу последить за сухостью'), null);
  assert.equal(as('Сухость утром слегка'), null);
});
test('бот: продлить, календарь, «помогло?» — только когда наблюдение есть', () => {
  const none = {...ENV, running: null}, kind = (q, e = ENV) => (M.match(q, e) || {}).kind || null;
  assert.deepEqual(M.match('Продли на неделю', ENV), {kind: 'obs_more', term: {n: 1, unit: 'week'}});
  assert.equal(kind('Продли на неделю', none), null);
  assert.equal(kind('продли прогулку на 10 минут'), null);
  assert.equal(kind('Покажи календарь наблюдений'), 'obs_cal');
  assert.equal(kind('Как там наблюдение?'), 'obs_status');
  assert.equal(kind('Помогло?'), 'obs_judge');
  assert.equal(kind('Помогло?', none), null);
  assert.equal(kind('Помогает ли прогулка от тревожности?'), null);  // это вопрос «Связям»
  assert.equal(kind('Как сухость за наблюдение?'), null);
});
test('бот: «кажется, X вызывает Y» — что есть у человека и чего нет', () => {
  const p = (q, e = ENV) => { const x = M.matchPair(q, e); return x && [x.mk, x.fid, x.both]; };
  assert.deepEqual(p('Мне кажется, вино вызывает отёки'), ['mPuffy', 't:Вино', true]);
  assert.deepEqual(p('Мне кажется, молоко вызывает отёки'), ['mPuffy', 't:Молоко', false]);
  assert.deepEqual(p('Похоже, вино усиливает плохое настроение'), ['mood', 't:Вино', false]);
  assert.equal(p('Влияет ли вино на отёки?'), null);                 // и то и другое есть — отвечают «Связи»
  assert.equal(p('Тревожность сильная от кофе'), null);              // отметка, а не вопрос
  assert.equal(p('У подруги вино вызывает отёки, мне кажется'), null);
  assert.equal(p('Мне кажется, это вызывает отёки'), null);
});
