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
test('состояние, день по счёту, отрезок для расчёта', () => {
  const o = {a: '2026-12-02T09:00', b: '2026-12-30T09:00'};
  assert.equal(O.state(o, '2026-12-01T23:59'), 'soon');
  assert.equal(O.state(o, '2026-12-19T16:20'), 'on');
  assert.equal(O.state(o, '2026-12-30T09:00'), 'done');
  assert.equal(O.dayNo(o, '2026-12-19'), 18);
  assert.deepEqual(O.rangeOf(o, '2026-12-19'), {kind: 'dates', from: '2026-12-02', to: '2026-12-19'});
  assert.deepEqual(O.rangeOf(o, '2027-01-10'), {kind: 'dates', from: '2026-12-02', to: '2026-12-30'});
  assert.equal(O.rangeOf(o, '2026-11-30'), null);
  assert.equal(O.caption(o, '2026-12-19T16:20', '2026-12-19'), 'Идёт · день 18 из 29 · до 30 дек, 9:00');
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
