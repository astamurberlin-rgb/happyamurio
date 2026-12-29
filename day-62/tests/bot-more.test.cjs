'use strict';
// Бот Day, новые умения пачками (day-bot/more-*.js): match узнаёт свои фразы и не берёт чужие (ловушки). Claude · 19.12.2026
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const dir = path.join(__dirname, '..', 'day-bot');
globalThis.HappyCare = require('../selfcare-core.js'); globalThis.DayLive = require(path.join(dir, 'live.js'));   // часы во фразе more-night.js сверяет их разбором, как на странице
for (const f of fs.readdirSync(dir).filter(f => /^more-.+\.js$/.test(f))) {
  test('бот Day: новые умения ' + f, () => {
    const M = require(path.join(dir, f));
    const cases = JSON.parse(fs.readFileSync(path.join(__dirname, 'day-bot', 'phrases-' + f.replace(/\.js$/, '.json')), 'utf8')).cases;
    const bad = cases.filter(k => { const a = M.match(k.phrase);
      return k.expect == null ? !!a : !a || Object.entries(k.expect).some(([q, v]) => JSON.stringify(a[q]) !== JSON.stringify(v) && !(typeof v === 'string' && String(a[q]).toLowerCase() === v.toLowerCase())); });
    assert.deepEqual(bad.map(k => k.n + ' ' + k.phrase), []);
  });
}
/* Ответ бота объясняет место — его обводит кольцо (more-where.js, HERE; Астамур, 24.12.2026). Слова ответа поменяли,
   а строку карты забыли — кольцо молча пропадёт: каждая строка обязана узнавать живой ответ. Claude · 24.12.2026 */
test('бот Day: объяснение «вот тут» узнаётся по словам ответа', () => {
  const {here} = require(path.join(dir, 'more-where.js'));
  const said = [
    ['Этот день закрыт. Открой замок, чтобы изменить отметку.', 'lock'],
    ['Порция не добавилась. Проверь связь с Happy Meal в настройках.', 'apps'],
    ['проверь вход и связь с Sport в настройках.', 'apps'],
    ['Её показ включается в Настройках, блок «Настройки „Сейчас“».', 'now'],
    ['зажми «≡» у кнопки и перетащи.', 'nowOrder'],
    ['Разделы: зажми ручку в строке раздела и тяни.', 'order'],
    ['Раздел переименовать пока не умею.', 'name'],
    ['У раздела — кружок слева от названия в раскрытой строке.', 'name'],
    ['Время разделов словами пока не меняю.', 'time'],
    ['Порция снимается кнопкой «−» на главной.', 'counters'],
    ['Свой период выбирается руками: в Журнале календарик в полоске периода', 'period'],
    ['Цели я пока не веду', 'goals'],
    ['Внешний вид я не меняю', 'look'],
    ['Настройки — последняя вкладка внизу.', 'settings'],
    ['Прошлые дни — в «Журнале»: внизу, слева от микрофона.', 'journal'],
    ['Это в «Связях»: внизу, справа от микрофона.', 'links']
  ];
  const code = fs.readdirSync(dir).filter(f => f.endsWith('.js')).map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
  globalThis.DB = {days:{'2026-12-24':{locked:true}}}; globalThis.curDate = '2026-12-24';
  try {
    for (const [text, place] of said) { assert.ok(code.includes(text), 'бот так больше не говорит: ' + text); assert.equal(here(text), place, text); }
    for (const text of ['Сохранено · 24 декабря', 'Что ещё отметим? Скажи или выбери:', 'Кнопка «Дневник» скрыта с главной.', 'Язык приложения уже русский.']) assert.equal(here(text), '', text);
    DB.days['2026-12-24'].locked = false;
    assert.equal(here(said[0][0]), '', 'на экране другой день, он открыт — его замок ни при чём');
  } finally { delete globalThis.DB; delete globalThis.curDate; }
});
