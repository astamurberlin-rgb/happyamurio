'use strict';
// Бот Day, живая речь (day-bot/live.js): сон и время словами, вопросы о своих отметках, «да» и «нет», оговорки и паузы.
// Без браузера: что узнаётся во фразе. Что из этого запишется, проверяет replay.mjs --live. Фразы придуманы для проверки. Claude · 23.12.2026
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const L = require('../day-bot/live.js');
const D = JSON.parse(fs.readFileSync(path.join(__dirname, 'day-bot', 'phrases-live.json'), 'utf8'));
// expect — нужные поля действия; null — фраза идёт прежним правилам.
const same = (got, want) => want == null ? got == null : !!got && Object.entries(want).every(([k, v]) => JSON.stringify(got[k]) === JSON.stringify(v));
const wrong = (list, run, ok = (got, want) => JSON.stringify(got ?? null) === JSON.stringify(want)) =>
  list.map(x => [x, run(x)]).filter(([x, got]) => !ok(got, x.expect)).map(([x, got]) => JSON.stringify(x.said || x.parts) + ' → ' + JSON.stringify(got));

test('живая речь: узнаётся раньше прежних правил', () => assert.deepEqual(wrong(D.first, x => L.first(x.said), same), []));
test('живая речь: узнаётся, когда прежние правила не справились', () => assert.deepEqual(wrong(D.last, x => L.last(x.said), same), []));
test('вопрос без знака вопроса', () => assert.deepEqual(D.question.filter(said => !L.asks(said)), []));
test('рассказ — не вопрос', () => assert.deepEqual(D.story.filter(said => L.asks(said)), []));
test('«да» и «нет» на вопрос с кнопками', () => assert.deepEqual(wrong(D.yesNo, x => L.yesNo(x.said, x.names, x.prompt)), []));
test('время нажатия счётчика', () => assert.deepEqual(wrong(D.tapTime, x => L.tapTime(x.said, x.now)?.time), []));
test('время по порядку рассказа', () => assert.deepEqual(wrong(D.inOrder, x => L.inOrder(x.parts, x.now, x.after)), []));
test('оговорка в числе', () => assert.deepEqual(wrong(D.amend, x => L.amend(x.said)), []));
test('план, «обычно» и чужое — не отметка за сегодня', () => assert.deepEqual(wrong(D.aside, x => L.aside(x.said)), []));
test('записано не то: «ой, это был чай»', () => assert.deepEqual(wrong(D.wrongThing, x => L.wrongThing(x.said)), []));
test('слова вокруг отметки: «опять», «думаю», «с собакой»', () => assert.deepEqual(wrong(D.around, x => L.around(x.said)), []));
test('«обычно 2, сегодня 4» — сегодня 4', () => assert.deepEqual(wrong(D.nowIs, x => L.nowIs(x.said)), []));
test('число рядом с названием шкалы не теряется', () => assert.deepEqual(wrong(D.numbered, x => L.numbered(x.said, x.names)), []));
test('своё после чужого и сделанное после плана', () => assert.deepEqual(wrong(D.afterAway, x => L.afterAway(x.said, x.was)), []));
test('слова-паузы в начале', () => assert.deepEqual(wrong(D.lead, x => L.lead(x.said)), []));
test('«а сколько…» — тот же вопрос без «а»', () => assert.deepEqual(wrong(D.plainAsk, x => L.plainAsk(x.said)), []));
test('«подожди»', () => assert.deepEqual(wrong(D.waits, x => L.waits(x.said)), []));
// Шкала «Энергия» из пяти подписей: номер подписи с нуля, 'skip' — «не знаю», null — это не оценка.
const W = require('../day-bot/words.js'), FIVE = ['нет сил', 'вяло', 'средне', 'бодро', 'полон сил'].map(x => [x]);
test('оценка словом или числом в ответ на вопрос о шкале', () => assert.deepEqual(wrong(D.level, x => L.level(x.said, FIVE, {names:['энергия'], numbers:W.ordinals, first:1})), []));
test('сколько: поправка после счётчика и времени', () => assert.deepEqual(wrong(D.amount, x => L.amount(x.said)), []));
// «Где это в приложении» (more-where.js): дорогу к месту показывает лаборатория Day, живая речь этих вопросов не перехватывает (chat.js, submit).
const WHERE = require('../day-bot/more-where.js'), PLACES = JSON.parse(fs.readFileSync(path.join(__dirname, 'day-bot', 'phrases-more-where.json'), 'utf8')).cases;
test('вопрос о месте в приложении', () => assert.deepEqual(PLACES.filter(c => (WHERE.match(c.phrase)?.place ?? null) !== (c.expect?.place ?? null)).map(c => c.phrase), []));
test('имя бота в начале и в конце', () => assert.deepEqual(wrong(D.unname, x => L.unname(x.said)), []));
