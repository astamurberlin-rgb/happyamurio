'use strict';
// Бот Day, новые умения пачками (day-bot/more-*.js): match узнаёт свои фразы и не берёт чужие (ловушки). Claude · 19.12.2026
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const dir = path.join(__dirname, '..', 'day-bot');
for (const f of fs.readdirSync(dir).filter(f => /^more-.+\.js$/.test(f))) {
  test('бот Day: новые умения ' + f, () => {
    const M = require(path.join(dir, f));
    const cases = JSON.parse(fs.readFileSync(path.join(__dirname, 'day-bot', 'phrases-' + f.replace(/\.js$/, '.json')), 'utf8')).cases;
    const bad = cases.filter(k => { const a = M.match(k.phrase);
      return k.expect == null ? !!a : !a || Object.entries(k.expect).some(([q, v]) => JSON.stringify(a[q]) !== JSON.stringify(v) && !(typeof v === 'string' && String(a[q]).toLowerCase() === v.toLowerCase())); });
    assert.deepEqual(bad.map(k => k.n + ' ' + k.phrase), []);
  });
}
