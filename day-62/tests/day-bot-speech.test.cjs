const test = require('node:test');
const assert = require('node:assert/strict');
const speech = require('../day-bot/parser.js');
const words = require('../day-bot/words.js');
const metrics = [
  {k:'energy', t:'Энергия', w:['нет сил','вяло','средне','бодро','полон сил']},
  {k:'anx', t:'Тревожность', w:['нет','слегка','средне','заметно','сильно']}
];
const section = (k, t) => ({k,t,scales:['energy','anx']});
const sections = [section('am','Завтрак'), section('walk','Прогулка'), section('pm','Обед')];
const current = section('care_current','Сейчас');
function parse(text, settings = {}) {
  return speech.parse(text, sections, current, metrics, words, settings);
}

test('свободный порядок слов, прошедшее время, вводные, до и после еды', () => {
  for (const [text, key] of [
    ['После обеда сил у меня не осталось','pm'],
    ['Пожалуйста, отметь, после обеда совсем не было сил','pm'],
    ['Сил не было совсем до обеда','walk'],
    ['После обеда нет сил','pm'],
    ['Энергию запиши, после обеда сил совсем не было','pm'],
    ['Сейчас у меня сил нет','care_current'],
    ['Сегодня совсем без сил','care_current'],
    ['Сил не было','care_current'],
    ['Вчера перед обедом не было сил','walk']
  ]) {
    const result = parse(text, {yesterday:speech.dateHints(text,words).includes('yesterday')});
    assert.equal(result.section?.k,key,text);
    assert.deepEqual(result.intents.map(i=>i.options.map(o=>[o.metric.k,o.value])),[[['energy',1]]],text);
  }
});

test('дата не зависит от времени глагола, вчера без раздела требует выбора', () => {
  assert.deepEqual(speech.dateHints('Сил совсем не было',words),[]);
  assert.deepEqual(speech.dateHints('А вчера после обеда не было сил',words),['yesterday']);
  assert.deepEqual(new Set(speech.dateHints('Вчера или сегодня',words)),new Set(['today','yesterday']));
  assert.deepEqual(parse('Вчера не было сил',{yesterday:true}),{needsSection:true});
  assert.equal(parse('Вчера не было сил',{yesterday:true,selected:sections[1]}).section.k,'walk');
  assert.deepEqual(parse('До завтрака сил нет'),{needsSection:true});
  assert.deepEqual(parse('Вчера ходил за инструментами',{yesterday:true}),{});
});

test('два ощущения, уточнение при ослышке и ясная самопоправка', () => {
  const both = parse('До обеда сил нет, а тревоги было очень много').intents;
  assert.deepEqual(both.map(i=>i.options[0].value),[1,7]);
  assert.ok(both.every(i=>!i.confirm));
  const partial = parse('Сел совсем не было, но стало очень тревожно').intents;
  assert.ok(partial[0].confirm);
  assert.equal(partial[1].options[0].metric.k,'anx');
  const choice=parse('После обеда сил было мало').intents[0];
  assert.deepEqual(choice.options.map(o=>o.label),metrics[0].w);
  assert.equal(parse('После обеда бодро, нет, скорее вяло').intents[0].options[0].label,'вяло');
});

test('свои подписи, отключённая шкала, точные значения ступенчатой шкалы', () => {
  const custom = [{k:'energy',t:'Заряд',lo:0,hi:2,w:['пусто','половина','полный']}];
  const run = (phrase, target) => speech.parse(phrase,[],target,custom,words).intents[0];
  assert.deepEqual(run('Сил не было',current).options.map(o=>o.label),custom[0].w);
  assert.equal(run('Заряд пусто',current).options[0].value,0);
  assert.equal(run('Сил не было',{...current,scales:[]}).missing,'Заряд');
});

test('без ложных записей о другом человеке, неясной дате или обычном действии', () => {
  for (const text of ['Нет','Да','У него после обеда нет сил','Не надо записывать: после обеда нет сил',
    'Я сел за стол','Не было сил у брата','Если после обеда нет сил','После обеда не очень тревожно',
    'Завтра после обеда не будет сил','Что такое нет сил?','Вчерашний фильм был про тревогу']) {
    assert.deepEqual(parse(text),{},text);
  }
  assert.deepEqual(parse('До обеда нет сил, а после обеда бодро'),{conflict:true});
});

test('части дня и градации личной шкалы', () => {
  const schedule=[section('wake','Утро'),section('pm','Обед')];
  const plans=speech.periods('В утро было сильно тревожно, а после обеда нет сил',schedule,metrics,words);
  assert.deepEqual(plans.map(p=>[p.choices[0].section.t,p.choices[0].intent.options[0].label]),[['Утро','сильно'],['Обед','нет сил']]);
  const custom=[{k:'anx',t:'Тревожность',lo:0,hi:2,w:['спокойно','ощутимо','очень тяжело']}];
  const daytime=section('mid','День');
  const read=text=>speech.periods(text,[...schedule,daytime],custom,words)[0];
  assert.deepEqual(read('Днём сильно тревожно').choices[0].intent.options.map(o=>o.label),custom[0].w);
  const picked=read('Днём тревожность ощутимо').choices[0];
  assert.equal(picked.section,daytime);
  assert.equal(picked.intent.options[0].value,1);
});
