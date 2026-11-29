const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = vm.createContext({});
for (const file of ['words','parser']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../day-bot',file+'.js'),'utf8'),context);
}
const metric = {k:'sleepy',t:'Сонливость',w:['слабая','сильная']};
const section = {k:'wake',t:'Утро'};
const parse = phrase => context.dayMarksQuestion(phrase,[metric],[section]);

test('Просьба показать отметки допускает разный порядок слов', () => {
  for (const phrase of ['Что я отметила сегодня?', 'Напомни, что у меня уже отмечено за день',
    'А за сегодня у меня есть какие-нибудь отметки?']) {
    const result = parse(phrase);
    assert.ok(result);
    assert.equal(result.message,undefined);
    assert.equal(result.choice,undefined);
    assert.equal(result.metric,undefined);
    assert.equal(result.section,undefined);
  }
});
test('Раздел и шкала относятся к текущему аккаунту', () => {
  const result = parse('Напомни, что стояло утром по сонливости');
  assert.equal(result.section,section);
  assert.equal(result.metric,metric);
  assert.ok(parse('Покажи отметки по шкале Терпение').message);
});
test('Вопрос о значении требует выбора, утверждение остаётся командой записи', () => {
  const result = parse('Утром сонливость сильная?');
  assert.equal(result.choice,true);
  assert.equal(result.section,section);
  assert.equal(result.metric,metric);
  assert.equal(parse('Вчера утром была сильная сонливость'),null);
});
