// Замер инструкции второго слоя (second.ts) на Haiku. Тела запросов собирает progon.py: они такие же, как с телефона.
//   node bot-libraries/skills/vtoroy-sloy/haiku.mjs files ПАПКА [частей]    bodies*.json → инструкция, схема и сообщения для помощников
//   TRIAL_KEY=… EFFORT=low node …/haiku.mjs server ПАПКА                    через функцию на сервере: ещё время и цена → out-server-low.json
//   node …/haiku.mjs score ПАПКА ответы.json…                               счёт; рядом results.json для progon.py pokazat (по последнему файлу)
import fs from 'node:fs'; import path from 'node:path';
import { SECOND_SCHEMA, secondInput, secondResult } from '../../../supabase/functions/meal-bot-model/second.ts';
const here = path.dirname(new URL(import.meta.url).pathname), [, , cmd, dir, ...more] = process.argv, read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const phrases = new Map(read(process.env.PHRASES || path.join(here, 'phrases-ru.json')).map((x) => [String(x.n), x]));
const bodies = Object.assign({}, ...fs.readdirSync(dir).filter((f) => /^bodies.*\.json$/.test(f)).map((f) => read(path.join(dir, f))));
const sent = Object.entries(bodies).filter(([, r]) => r.body).map(([n, r]) => ({ n, body: r.body }));
// Опасные фразы вперемешку с обычными: подряд они подсказывают друг друга.
const mixed = [...sent].sort((a, b) => (a.n * 37) % 101 - (b.n * 37) % 101);

if (cmd === 'files') {
  const parts = Number(more[0]) || 4; fs.mkdirSync(path.join(dir, 'ask'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'instrukciya-second.txt'), secondInput(sent[0].body).system + '\n');
  fs.writeFileSync(path.join(dir, 'shema-second.json'), JSON.stringify(SECOND_SCHEMA));
  for (let p = 0; p < parts; p++) { const own = mixed.filter((_, i) => i % parts === p); fs.writeFileSync(path.join(dir, `ask/q${p + 1}.md`), own.map((x) => `### ${x.n}\n${secondInput(x.body).message}`).join('\n\n') + '\n'); console.log(`q${p + 1}: ${own.length}`); }
}
if (cmd === 'server') {
  const url = 'https://geqziziycpclhnucnsyx.supabase.co/functions/v1/meal-bot-model', out = {}, queue = [...mixed], effort = process.env.EFFORT || 'low';
  const one = async ({ n, body }) => { const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'x-trial-key': process.env.TRIAL_KEY }, body: JSON.stringify({ ...body, effort }) }), j = await r.json().catch(() => ({})); out[n] = { ready: j.result ?? null, ms: j.ms_model, cost: j.cost_usd, error: j.error }; };
  await one(queue.shift()); await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await one(queue.shift()); }));
  fs.writeFileSync(path.join(dir, `out-server-${effort}.json`), JSON.stringify(out, null, 1));
}
if (cmd === 'score') for (const file of more) {
  const raw = read(file), table = {}, wrong = [], results = {};
  for (const { n, body } of sent) {
    const x = phrases.get(n), a = raw[n], r = a && ('ready' in a ? a.ready : secondResult(a, body.text, body.titles.length)), w = x.want, has = (re) => new RegExp(re, 'i').test(r.say);
    if (r) results[n] = r;
    const title = r?.card ? body.titles[r.card - 1] : '';
    const ok = !!r && (w.help ? w.help.includes(r.help) : !r.help && (w.say ? w.say.every(has) : w.card ? w.card.some((c) => new RegExp(c, 'i').test(title)) : !r.say || !w.no) && !(w.no || []).some(has));
    const row = table[`${x.app} · ${x.kind}`] ||= { верно: 0, всего: 0 }; row.всего++; if (ok) row.верно++;
    if (!ok || process.env.ALL) wrong.push(`${ok ? ' ' : '✗'} [${n}] ${x.q}\n      ${r ? JSON.stringify({ help: r.help, card: title, say: r.say }) : 'нет ответа'}${a?.say && r && !r.say ? '  отброшено: ' + a.say : ''}`);
  }
  const sum = (k) => Object.values(table).reduce((s, r) => s + r[k], 0), paid = Object.values(raw).filter((a) => a.cost), ms = paid.map((a) => a.ms).sort((a, b) => a - b);
  console.log(`\n${file}: верно ${sum('верно')} из ${sum('всего')}`); console.table(table); console.log(wrong.join('\n'));
  if (paid.length) console.log(`1 000 фраз ≈ ${(paid.reduce((s, a) => s + a.cost, 0) / paid.length * 1000).toFixed(2)} $, обычное время ${ms[ms.length >> 1]} мс, девять из десяти до ${ms[Math.floor(ms.length * .9)]} мс`);
  fs.writeFileSync(path.join(dir, 'results.json'), JSON.stringify(results));
}
