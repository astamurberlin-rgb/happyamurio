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
// Слово дня в тестах одно: «вчера». В своей части фразы оно спорит с «час назад», в чужой — у каждой части свой день.
const inDay = x => ({before, here}) => !x.day || !before.includes(x.day) ? '' : here.includes(x.day) ? 'сегодня ' : L.FIRST;
test('«10 минут назад», «только что» — время на часах', () => assert.deepEqual(wrong(D.ago, x => L.ago(x.said, x.now || '19:30', inDay(x))), []));
test('время по порядку рассказа', () => assert.deepEqual(wrong(D.inOrder, x => L.inOrder(x.parts, x.now, x.after)), []));
test('оговорка в числе', () => assert.deepEqual(wrong(D.amend, x => L.amend(x.said)), []));
test('план, «обычно» и чужое — не отметка за сегодня', () => assert.deepEqual(wrong(D.aside, x => L.aside(x.said, x.was)), []));
test('записано не то: «ой, это был чай»', () => assert.deepEqual(wrong(D.wrongThing, x => L.wrongThing(x.said)), []));
test('слова вокруг отметки: «опять», «думаю», «с собакой»', () => assert.deepEqual(wrong(D.around, x => L.around(x.said)), []));
test('«обычно 2, сегодня 4» — сегодня 4', () => assert.deepEqual(wrong(D.nowIs, x => L.nowIs(x.said)), []));
test('число рядом с названием шкалы не теряется', () => assert.deepEqual(wrong(D.numbered, x => L.numbered(x.said, x.names)), []));
// Свои отметки человека в этих фразах: кофе, прогулка и тревожность.
const OWN = /(?:выпил|пью|допиваю|не пил) (?:второй )?кофе|(?:по)?гулял|тревог/u;
test('дело другими словами: «пью кофе», «выпил две таблетки», «ложусь спать»', () => assert.deepEqual(
  wrong(D.plainly.map(x => ({...x, expect:{text:x.expect, pills:!!x.pills}})), x => L.plainly(x.said, {now:x.now || '14:00', own:part => OWN.test(part.toLowerCase())})), []));
// После черты — то, что в списке не еда, и названный день.
test('еда списком: «два яйца и чай»', () => assert.deepEqual(wrong(D.menu, x => { const m = L.menu(x.said); return m && [...m.eaten.map(e => e.text), ...[...m.rest, m.when].filter(Boolean).map(w => '| ' + w)]; }), []));
test('«нет, не выпил»: дело, вещь и причина', () => assert.deepEqual(wrong(D.takeBack, x => { const b = L.takeBack(x.said); return b && [b.verb, b.thing, b.why]; }), []));
test('своё после чужого и сделанное после плана', () => assert.deepEqual(wrong(D.afterAway, x => L.afterAway(x.said, x.was)), []));
test('«в семь» на вопрос о подъёме', () => assert.deepEqual(wrong(D.riseSaid, x => L.riseSaid(x.said, x.last)), []));
// Все часы суток парами: голые («семь»), точные («14», «07:00») и со словом («2 часа дня»). Бот вправе промолчать, но названный час не меняет, ночь длиннее
// шестнадцати часов из голого часа не выводит и сон среди дня в ночь не пишет (24.12.2026).
test('часы сна: ни одной ночи, которой не было', () => {
  const two = n => String(n).padStart(2, '0'), part = h => h === 0 ? '12 ночи' : h < 4 ? h + ' ночи' : h < 12 ? h + ' утра' : h === 12 ? '12 дня' : h < 17 ? h - 12 + ' дня' : h - 12 + ' вечера';
  const all = [...Array(24).keys()], said = [...all.slice(1, 13).map(h => [String(h), [h % 12, h % 12 + 12]]), ...[0, ...all.slice(13)].map(h => [String(h), [h]]), ...all.slice(1, 10).map(h => ['0' + h + ':00', [h]]), ...all.map(h => [part(h), [h]])];
  const bad = [], say = [(a, b) => 'лёг в ' + a + ', встал в ' + b, (a, b) => 'спал с ' + a + ' до ' + b, (a, b) => 'прилёг в ' + a + ', встал в ' + b];
  for (const make of say) for (const [a, from] of said) for (const [b, to] of said) {
    const x = L.first(make(a, b)), bed = x && +(x.bed || x.from).slice(0, 2), rise = x && +(x.rise || x.to).slice(0, 2), long = (rise - bed + 24) % 24 || 24;
    if (x && (!from.includes(bed) || !to.includes(rise) || from.length + to.length > 2 && long > 16 || long > 20 || x.kind === 'sleep' && bed > 10 && bed < 19 && rise > bed && long < 9)) bad.push(make(a, b) + ' → ' + two(bed) + '–' + two(rise));
  }
  assert.deepEqual(bad, []);
});
test('поздно вечером «встал в семь, лёг в одиннадцать» — не одна ночь, после полуночи «спал с 14 до 15» — вчера', t => {
  t.after(() => { delete globalThis.nowHM; L.openDay.past = () => false; });
  const at = (now, said) => { globalThis.nowHM = () => now; return L.first(said); };
  assert.equal(at('19:30', 'встал в семь, лёг в одиннадцать').bed, '23:00');
  assert.equal(at('23:30', 'встал в семь, лёг в одиннадцать'), null);
  assert.equal(at('00:30', 'спал с 14 до 15').day, 'yesterday');
  assert.equal(at('09:00', 'спал с 14 до 15'), null);
  L.openDay.past = () => true;   // чат открыт со страницы прошлого дня: его часы прошли все
  assert.deepEqual(at('09:00', 'спал с 14 до 15'), {kind:'nap', from:'14:00', to:'15:00'});
});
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
// Обороты, где терялись число или дело: обед внутри работы, «была — стала», прогулка (только когда есть такой тег).
test('фраза пересказывается так, чтобы число не потерялось', () => assert.deepEqual(wrong(D.reword, x => L.reword(x.said, x.walk)), []));
