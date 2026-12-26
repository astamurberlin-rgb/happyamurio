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
  for (const [file, size, hash] of [
    ['beda', 1200, '7a38a620cd9ecda4a380d069d8e5a88b09f1d610d9ef87405f90e69a36f558fa'],
    ['novye', 1416, 'd1dc440be1a4985f855a0ee8b88fb6a01aed2cbc8563f55f3ae050b16018d088'],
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
      const frozen = cause === 'hint' || cause === 'rule';
      const info = [file, i + 1, row.group || '-', row.dispute ? 'спорно' : '-', phrase, kind, steps || '-', '→', actual || 'fine', aid].join(' ');
      if (frozen && !unchanged || result !== 'ok' && !(pending.has(i + 1) && unchanged)) regressions.push(info);
      if (result !== 'ok' && process.argv.includes('--details')) console.log(info);
    }
    console.log('Словарь ' + file + ' (' + size + ', спорных ' + rows.filter(r => r.dispute).length + '):', JSON.stringify(count));
  }
  assert.deepEqual(regressions, [], 'новые расхождения, утраченные ответы или изменение отложенных групп');
}
