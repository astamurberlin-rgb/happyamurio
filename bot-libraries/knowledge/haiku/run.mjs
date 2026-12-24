// Прогон инструкции Haiku (know.ts) на живых фразах из phrases-ru.json: сколько решений верных, цена и время.
// Запросы собирает тот же код, что и в деле: карточки отбирает shared/happy-knowledge.js, сообщение складывает know.ts.
// Из базы на время вопроса убирается сама фраза, иначе карточка нашлась бы по точному совпадению.
//
//   node bot-libraries/knowledge/haiku/run.mjs files ПАПКА          запросы в файлы, чтобы прогнать их на Haiku без ключа;
//                                                                  ответы положить туда же: out-1.json, out-2.json …
//   TRIAL_KEY=… node bot-libraries/knowledge/haiku/run.mjs server ПАПКА   через функцию на сервере: ещё цена и время;
//                                                                  EFFORT=low перед командой — с другим размышлением, чтобы сравнить (low, medium, high)
//   node bot-libraries/knowledge/haiku/run.mjs score ПАПКА [подробно]     счёт по ответам в папке
//
// Нужен Node 22.18 или новее: он сам читает know.ts. TRIAL_KEY — пропуск x-trial-key, как его открыть и закрыть: README функции.
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm';
import { KNOW_RULES, KNOW_SCHEMA, knowInput, knowPath, knowResult } from '../../../supabase/functions/meal-bot-model/know.ts';

const FN = 'https://geqziziycpclhnucnsyx.supabase.co/functions/v1/meal-bot-model';
const here = path.dirname(new URL(import.meta.url).pathname), root = path.resolve(here, '../../..');
const [, , cmd, dir, more] = process.argv;
if (!['files', 'server', 'score'].includes(cmd) || !dir) { console.log('node run.mjs files|server|score ПАПКА'); process.exit(1); }
fs.mkdirSync(dir, { recursive: true });
const file = (name) => path.join(dir, name), read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));

// База знаний, какой её видит телефон. Вторая такая же (spare) — для фраз, которые сами записаны в карточке: из неё их на время вопроса убирают.
function phone() {
  const ctx = { localStorage: { getItem: () => null, setItem() {} }, Intl, Date, JSON, Set, Map, Math }; ctx.globalThis = ctx; vm.createContext(ctx);
  for (const f of ['happy-knowledge-ru.js', 'happy-knowledge.js']) vm.runInContext(fs.readFileSync(path.join(root, 'shared', f), 'utf8'), ctx);
  return ctx;
}
const base = phone(), spare = phone(), K = base.HappyKnowledge, E = base.HappyKnowledgeData.E, titles = E.map((e) => e.q), number = (id) => E.findIndex((e) => e.id === id) + 1;
const key = (s) => String(s).toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/g, ' ').trim();
const known = new Set(E.flatMap((e) => [e.q, ...(e.x || [])].map(key)));
// Что кладёт в запрос телефон, когда самой фразы среди примеров карточки нет: пять самых похожих карточек и та, что нашёл обычный поиск.
function shelf(q, prev) {
  const k = key(q), own = known.has(k);
  if (own) spare.HappyKnowledgeData.E = E.map((e) => {
    const x = (e.x || []).filter((s) => key(s) !== k);
    return key(e.q) === k ? { ...e, q: x[0] || e.q, x: x.slice(1) } : x.length === (e.x || []).length ? e : { ...e, x };
  });
  const B = (own ? spare : base).HappyKnowledge, hit = B.find(q, true);
  const cards = B.top(prev ? prev[0] + ' ' + q : q).map((c) => number(c.id)).map((n) => ({ n, a: E[n - 1].a || 'Срочно: звонить в скорую.' }));
  return { cards, ...(hit ? { found: number(hit.id) } : {}) };
}
const phrases = read(path.join(here, 'phrases-ru.json')).map((x, i) => ({ ...x, n: i + 1, body: {
  mode: 'know', text: x.q, now: '2026-12-23T12:00:00', via: 'chat', v: K.version(), titles, ...shelf(x.q, x.prev), ...(process.env.EFFORT ? { effort: process.env.EFFORT } : {}),
  ...(x.rule ? { rule: x.rule } : {}), ...(x.prev ? { previous: { text: x.prev[0], answer: x.prev[1], card: true } } : {}) } }));

if (cmd === 'files') {
  const PER = 23, parts = Math.ceil(phrases.length / PER);
  fs.writeFileSync(file('system.txt'), knowInput(phrases[0].body).system + '\n');
  fs.writeFileSync(file('schema.json'), JSON.stringify(KNOW_SCHEMA));
  for (let p = 0; p < parts; p++) fs.writeFileSync(file(`q-${p + 1}.txt`), phrases.slice(p * PER, (p + 1) * PER).map((x) => `=== ${x.n}\n${knowInput(x.body).message}`).join('\n\n') + '\n');
  console.log(`Фраз ${phrases.length}, файлов q-*.txt ${parts}, инструкция с оглавлением — system.txt (${KNOW_RULES.length} знаков без оглавления).`);
  console.log(`Ответ на каждую фразу: {"n": номер, ${KNOW_SCHEMA.required.map((k) => `"${k}": …`).join(', ')}} — массивом в out-N.json, потом score.`);
}

if (cmd === 'server') {
  const pass = process.env.TRIAL_KEY; if (!pass) throw Error('нет TRIAL_KEY');
  const out = [], queue = [...phrases];
  const one = async (x) => {
    const r = await fetch(FN, { method: 'POST', headers: { 'content-type': 'application/json', 'x-trial-key': pass }, body: JSON.stringify(x.body) });
    const j = await r.json().catch(() => ({}));
    out.push({ n: x.n, ...(j.result || { error: j.error || r.status }), cost: j.cost_usd, ms: j.ms_model, out: j.usage?.output_tokens });   // out — сколько Haiku написала вместе с размышлением
  };
  await one(queue.shift());   // первый вопрос кладёт инструкцию в кэш, остальные берут её оттуда
  await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await one(queue.shift()); }));
  fs.writeFileSync(file('out-1.json'), JSON.stringify(out.sort((a, b) => a.n - b.n), null, 1));
}

if (cmd !== 'files') {
  const out = new Map(fs.readdirSync(dir).filter((f) => /^out-.*\.json$/.test(f)).flatMap((f) => read(file(f))).map((r) => [r.n, r]));
  const table = {}, wrong = [], tell = (n) => n ? `${n}. ${titles[n - 1]}` : '';
  for (const x of phrases) {
    const raw = out.get(x.n), r = raw && knowResult('rule' in raw ? knowPath(raw, !!x.rule) : raw, titles.length);   // через сервер путь уже пройден
    const ok = !!r && (r.do === 'card' ? x.want.includes(E[r.card - 1].id) : x.also.includes(r.do));
    const row = table[`${x.set} · ${x.kind}`] ||= { верно: 0, 'не та карточка': 0, 'не то решение': 0, 'нет ответа': 0 };
    row[ok ? 'верно' : !r ? 'нет ответа' : r.do === 'card' ? 'не та карточка' : 'не то решение']++;
    if (!ok) wrong.push(`[${x.n}] «${x.q}»\n    ждали: ${[...x.want.map((id) => tell(number(id))), ...x.also].join(' / ')}\n    Haiku: ${r ? `${r.do} ${tell(r.card)} ${r.text} ${r.ask}` : JSON.stringify(raw || null)}`);
  }
  console.table(table);
  const sum = (k) => Object.values(table).reduce((n, row) => n + row[k], 0), good = sum('верно');
  console.log(`Верно ${good} из ${phrases.length} (${Math.round(good / phrases.length * 100)} %), не та карточка ${sum('не та карточка')}, нет ответа ${sum('нет ответа')}.`);
  const paid = [...out.values()].filter((r) => r.cost), ms = paid.map((r) => r.ms).sort((a, b) => a - b);
  if (paid.length) console.log(`1 000 вопросов ≈ ${(paid.reduce((n, r) => n + r.cost, 0) / paid.length * 1000).toFixed(2)} $, время: обычное ${ms[ms.length >> 1]} мс, у девяти из десяти до ${ms[Math.floor(ms.length * .9)]} мс.`);
  if (more) console.log('\n' + wrong.join('\n'));
}
