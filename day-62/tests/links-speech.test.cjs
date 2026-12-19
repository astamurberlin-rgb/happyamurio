'use strict';
/* Day · «Связи»: бот узнаёт вопросы о ходе во времени и о том, что стояло вместе (Астамур, 17.12.2026, п. 18 и 19).
   Разбор day-bot/links.js на придуманном дневнике (links-fixture.cjs): какой вопрос из фразы он вернул.
   Тексты ответов проверяет links-answers.test.cjs (дословно, список TALK). Настоящих записей здесь нет. */
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const R = path.resolve(__dirname, '..');
const box = {}; vm.createContext(box);
for (const f of ['day-bot/words.js', 'day-bot/parser.js', 'day-bot/links.js'])
  vm.runInContext(fs.readFileSync(path.join(R, f), 'utf8').replace(/^const (DayScaleWords|DaySpeech|DayLinksSpeech)\b/m, 'globalThis.$1'), box);
const D = require('../links-data.js'), A = require('../links-answers.js'), F = require('./links-fixture.cjs');
const env = D.make(F.helpers(F.db())); env.isMed = F.isMed;
const M = A.make(env);
const benv = c => ({ words: box.DayScaleWords, ctx: c || null, today: F.today, sections: [], scales: () => env.metrics, marks: () => env.marks() });
const ask = (q, c) => box.DayLinksSpeech.read(q, benv(c)) || box.DayLinksSpeech.none(q, benv(c));
const plain = x => JSON.parse(JSON.stringify(x));

test('как менялось: шкала или отметка во времени', () => {
  assert.deepEqual(plain(ask('как менялась энергия')), { ask: 'trend', mk: 'e' });
  assert.deepEqual(plain(ask('энергия по месяцам')), { ask: 'trend', mk: 'e' });
  assert.deepEqual(plain(ask('динамика зарядки')), { ask: 'trend', fid: 't:Зарядка' });
  assert.deepEqual(plain(ask('как менялась работа')), { ask: 'trend', fid: 'c:work' });
  assert.equal(ask('как менялась зарядка за полгода').period.kind, 'last');
  // и шкала, и отметка — это пара, а не ход во времени
  assert.equal(ask('как менялась энергия в дни с зарядкой').ask, 'pair');
  // чужое слово — не вопрос о «Связях»
  assert.equal(ask('как менялась погода'), null);
});

test('«с начала лечения»: ответ за всё время, первой строкой — откуда счёт (Астамур, 19.12.2026)', () => {
  const q = ask('как менялась энергия с начала лечения');
  assert.deepEqual(plain(q), { ask: 'trend', mk: 'e', treat: true });
  assert.equal(M.answer(q, null).lines[0], 'Считаю с первой записи. Если лечение началось позже, назови дату, например «с 1 сентября».');
  assert.equal(ask('что влияет на энергию с начала приема таблеток').treat, true);
  // без «с начала лечения» строки нет
  assert.notEqual(M.answer(ask('как менялась энергия'), null).lines[0].indexOf('Считаю с первой записи'), 0);
});

test('как менялось: уточнение после ответа', () => {
  const c = M.answer({ ask: 'scale', mk: 'e' }, null).ctx;
  for (const t of ['как менялось', 'по месяцам', 'динамика', 'со временем']) assert.deepEqual(plain(ask(t, c)), { ask: 'trend' }, t);
  assert.equal(ask('как менялось'), null, 'без разговора о «Связях» уточнения нет');
  assert.equal(ask('по периодам', c).ask, 'periods');
});

test('что было в дни с отметкой', () => {
  assert.deepEqual(plain(ask('что было в дни с зарядкой')), { ask: 'cooc', fid: 't:Зарядка' });
  assert.deepEqual(plain(ask('что ещё стояло в дни с кофе')), { ask: 'cooc', fid: 'p:coffee' });
  // такой отметки нет: слово в начальной форме, бот так и скажет
  assert.deepEqual(plain(ask('что было в дни с бассейном')), { ask: 'unknown', said: 'бассейн', cooc: true });
  assert.deepEqual(plain(ask('что было в дни с медитацией')), { ask: 'unknown', said: 'медитация', cooc: true });
  assert.deepEqual(plain(ask('что было в дни с йогой')), { ask: 'unknown', said: 'йога', cooc: true });
});

test('ответы на эти вопросы есть и без пустых строк', () => {
  for (const q of ['как менялась энергия', 'динамика зарядки', 'как менялась работа', 'что было в дни с зарядкой', 'что было в дни с бассейном', 'как менялась зарядка за неделю']) {
    const a = M.answer(ask(q), null);
    assert.ok(a && a.lines.length, q);
    for (const l of a.lines) assert.ok(l && !/undefined|NaN|null|  /.test(l), q + ': ' + l);
  }
});
