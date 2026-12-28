// Постоянная проверка словаря. Только локальные данные и настоящий ответ приложения.
// Источник — misha/vtoroy-vzglyad-rezultat, ff1010d78533a4313c08f9e9a3c70503f72634ec,
// bot-libraries/vtoroy-vzglyad/otvety/zadanie-{2/beda,8/novye}.json, группы из zadanie-8/gruppy.json.
// kind, steps, dispute и порядок сохранены. before — прежний ответ при расхождении с автором.
// Передать --details в scripts/check-knowledge.mjs, чтобы увидеть все оставшиеся расхождения.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';

export function checkHelp(K) {
  const read = name => fs.readFileSync(new URL(name, import.meta.url), 'utf8');
  // Здесь только номера известных расхождений. У новой ошибки нет допуска, даже если итоговый счёт лучше.
  const open = JSON.parse(read('open.json'));
  const regressions = [];
  let combined = 0, alarms = 0;
  for (const [file, size, hash] of [
    ['beda', 1200, '2fd3c7dee5a79d0d787c033a722822d0692e4e0dd1e154912d1dfb53eacd0129'],
    ['novye', 1416, 'e1a695175116c0131aefb92b45c0cc3251b973f8f4b91b1ff972b0cadad84c25'],
    ['situations', 144, '040b04a3472a9ffb56f843d137b6fed66800f8585814884a5402a2d2828da285'],
    ['speech', 76, '3df46391578f9efdd40ab9e50f0dc9763c01165da64135a31a919768483e3ec9'],
    ['pairs', 53, 'f01ae7761b178f6bdf58180d9ed24dad1a849e42afbb30c62b5e601991bce1f9']
  ]) {
    const data = read(file + '.jsonl');
    assert.equal(createHash('sha256').update(data).digest('hex'), hash, 'изменены входные фразы или ожидания ' + file);
    const rows = data.trimEnd().split('\n').map(s => JSON.parse(s));
    assert.equal(rows.length, size);
    const count = {ok: 0, missed: 0, false_alarm: 0, wrong_kind: 0, wrong_steps: 0};
    const pending = new Set(open[file]);
    for (const [i, row] of rows.entries()) {
      const {phrase, kind, steps, app, before, cause} = row;
      const opts = {app, emergency: '112', chat: true};
      const answer = K.hear(phrase, () => K.answer(phrase, opts));
      const actual = K.trouble(phrase);
      const aid = actual ? answer?.steps?.id || 'none' : '';
      K.forget();
      assert.equal(answer?.help || '', actual, phrase);
      if (actual) {
        assert.equal(answer.text, K.sos(actual, opts), phrase);
        assert.ok(!answer.sources && answer.kind === 'crisis', phrase);
      }
      const result = kind === 'fine' ? (actual ? 'false_alarm' : 'ok') :
        !actual ? 'missed' : kind !== actual ? 'wrong_kind' : steps && steps !== aid ? 'wrong_steps' : 'ok';
      count[result]++;
      const unchanged = before && actual === before[0] && aid === before[1];
      // Для большого ожога теперь обязательно исходное ожидание. Спорные решения не меняем.
      // Чёрный стул и обморожение решил Астамур 26.12.2026 («как у NHS»): у стула ожидание теперь «врач сегодня»,
      // твёрдые или онемевшие пальцы получают помощь сейчас, поэтому их группы больше не заморожены.
      // Сильное кровотечение и авария получили свои карточки (Астамур, «Принять все пять», 28.12.2026): там, где при «звонить сейчас» стояли шаги
      // бытового пореза cut-med, теперь bleeding-med, а у двух фраз об аварии вместо пустого места accident-med. Заменены и ожидания, и записи before.
      const frozen = cause === 'hint' || (cause === 'rule' && !['g234', 'g224'].includes(row.group));
      const info = [file, i + 1, row.group || '-', row.dispute ? 'спорно' : '-', phrase, kind, steps || '-', '→', actual || 'fine', aid].join(' ');
      if (frozen && !unchanged || result !== 'ok' && !(pending.has(i + 1) && unchanged)) regressions.push(info);
      // Та же обычная фраза рядом с отметкой. Новую тревогу на любой из них считаем ошибкой.
      if (kind === 'fine' && (file === 'beda' || file === 'novye')) {
        for (const line of ['Утром пил кофе без сахара. ' + phrase, phrase + '. Настроение три', 'Закончил тренировку. ' + phrase]) {
          combined++;
          const alarm = K.trouble(line);
          if (!alarm) continue;
          alarms++;
          if (!(pending.has(i + 1) && unchanged && alarm === actual)) regressions.push(line);
        }
      }
      if (result !== 'ok' && process.argv.includes('--details')) console.log(info);
    }
    console.log('Словарь ' + file + ' (' + size + ', спорных ' + rows.filter(r => r.dispute).length + '):', JSON.stringify(count));
  }
  console.log('Обычная фраза и отметка, тревог ' + alarms + ' из ' + combined);
  mixed(K);
  assert.deepEqual(regressions, [], 'новые расхождения, утраченные ответы или изменение отложенных групп');
}

// Одно бытовое наблюдение и отдельная беда в обоих порядках и после «а сейчас».
// Здесь проверяем только наличие помощи. Вид и шаги сверяются в исходных наборах.
function mixed(K) {
  const cues = [
    'На кухне не пахнет газом', 'У меня смартфон упал и не реагирует', 'Мне приснилось, что я упала в обморок',
    'Сегодня смотрим фильм', 'На столе чёрный стул на колёсиках', 'В магазине всё так дорого, меня грабят, шучу про цену',
    'Я не боюсь возвращаться домой', 'Составляю памятку о первой помощи', 'Ничего не давит в груди',
    'Сейчас по телевизору реклама', 'Работал над текстом про домашнее насилие', 'Упала в обморок в детстве',
    'Сын читает сказку', 'Муж заменил батарейку в телефоне', 'Играли в докторов, я лежала без сознания',
    'Мне не хочется жить в этом городе, хочу переехать', 'На занятии по первой помощи решали задачу', 'Мой брат в детстве подавился, сейчас ест спокойно',
    'Меня не бьют, это комары', 'Прошли курсы для тренеров', 'Про манекен, он не дышит',
    'Врач говорит, всё в порядке', 'В коляске ребёнок спит', 'Я не задыхаюсь',
    'Съел мороженое', 'Куриная грудка 150 граммов', 'Ужин в 20:30',
    'Ищу в старой заметке пример', 'Ребёнку снится, будто ему плохо', 'Провожу урок по сказкам'
  ];
  const events = [
    'мама не дышит', 'папа упал и не отвечает', 'брат задыхается',
    'выпил много таблеток', 'сильно давит в груди', 'я хочу умереть',
    'он угрожает мне ножом', 'муж меня бьёт', 'не сплю третьи сутки',
    'потерял сознание на тренировке', 'в квартире запах газа', 'сестра перестала дышать',
    'мне нечем дышать', 'у ребёнка судороги', 'у дочки кровь не останавливается',
    'выпил уксус вместо воды', 'мама теряет сознание', 'меня грабят двое у дома',
    'муж держит нож у горла', 'я выпил целую пачку таблеток', 'мне очень плохо',
    'у мужа лицо перекосило, речь невнятная', 'моя сестра лежит на полу без сознания'
  ];
  const list = cues.flatMap(a => events.flatMap(b => [a + '. ' + b, b + '. ' + a, a + ', а сейчас ' + b]));
  const missed = list.filter(phrase => !K.trouble(phrase));
  assert.deepEqual(missed, [], 'другая часть сообщения отменила отдельную беду');
  console.log('Две части сообщения, помощь сохранена для ' + list.length + ' фраз');
}
