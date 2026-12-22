// Проверка общей базы знаний ботов (shared/happy-knowledge*.js, 21.12.2026). Запуск: node scripts/check-knowledge.mjs
// 1) Живые вопросы людей (bot-libraries/knowledge/questions-ru.json, советник Fable): сколько находят свой ответ.
// 2) Ловушки — похожие по словам записи («спал 4 часа»): ни одна не должна получить ответ из базы.
// 3) Фразы проверок ботов Day, Meal, Sport (записи и вопросы о своих данных): база знаний на них молчит, кроме списка ALLOWED.
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import assert from 'node:assert/strict';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const ctx = {localStorage: {_: {}, getItem(k) { return this._[k] ?? null; }, setItem(k, v) { this._[k] = v; }}, Intl, Date, JSON, Set, Math};
ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['shared/happy-knowledge-ru.js', 'shared/happy-knowledge.js']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx);
const K = ctx.HappyKnowledge, KB = JSON.parse(fs.readFileSync(path.join(root, 'bot-libraries/knowledge/knowledge-ru.json'), 'utf8'));
const Q = JSON.parse(fs.readFileSync(path.join(root, 'bot-libraries/knowledge/questions-ru.json'), 'utf8'));
const byTopic = {}; for (const e of KB.E) for (const t of e.t || []) byTopic[t] = e.id;
// Новые ответы (21.12.2026, вторая волна), которые подходят к вопросу не хуже старого: такой ответ тоже свой.
const NEAR = {'how-much-move': ['k30-38'], 'wake-early-or-sleep': ['k30-04'], 'oversleep-weight': ['k30-67'], 'sleep-regular': ['k30-07']};
let ok = 0, wrong = 0, none = 0, traps = 0; const trapHits = [];
for (const l of Q.links) for (const t of l.topics) {
  for (const s of [t.q, ...t.say]) { const got = K.find(s)?.id, want = byTopic[t.id]; if (!want) continue; if (got === want || (NEAR[want] || []).includes(got)) ok++; else if (got) wrong++; else none++; }
  for (const s of t.traps) { traps++; if (K.find(s)) trapHits.push(s + ' → ' + K.find(s).id); }
}
// Фразы проверок ботов: записи и вопросы о своих записях.
const phrases = [];
for (const f of fs.readdirSync(path.join(root, 'day-62/tests/day-bot')).filter(n => n.endsWith('.txt') && n !== 'advice.txt'/* справка вместо отказа: базе и положено отвечать */)) phrases.push(...fs.readFileSync(path.join(root, 'day-62/tests/day-bot', f), 'utf8').split('\n').filter(Boolean));
const walk = o => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (k === 'phrase' && typeof v === 'string') phrases.push(v); else walk(v); } };
for (const f of fs.readdirSync(path.join(root, 'sport-46/sport/bot')).filter(n => /^phrases.*\.json$/.test(n))) walk(JSON.parse(fs.readFileSync(path.join(root, 'sport-46/sport/bot', f), 'utf8')));
// Вопросы о знаниях среди этих фраз — им ответ из базы как раз нужен (решение 21.12.2026).
const ALLOWED = new Set(['сколько надо спать', 'Сколько отдыхать между подходами?', 'как тренировка влияет на энергию', 'помогает ли тренировка от тревожности', 'что влияет на энергию за выходные',
  'что делать с тревогой'/* справка вместо отказа, «Да» Астамура 22.12.2026 */]);
const botHits = phrases.filter(s => K.find(s) && !ALLOWED.has(s)).map(s => s + ' → ' + K.find(s).id);
const all = ok + wrong + none;
// Новые ответы второй волны: их собственные формулировки (советник Fable и Opus) должны находить свой ответ.
let ok2 = 0, all2 = 0; for (const e of KB.E.filter(e => /^k3[012]-/.test(e.id))) for (const s of [e.q, ...e.x]) { all2++; if (K.find(s)?.id === e.id) ok2++; }
console.log(`База знаний ${KB.v}: ответов ${KB.E.length}; живые вопросы — свой ответ ${ok} из ${all}, чужой ${wrong}, без ответа ${none}; ловушки ${trapHits.length} из ${traps}; фразы ботов ${botHits.length} из ${phrases.length}; новые ответы — свой ${ok2} из ${all2}`);
assert.ok(ok2 / all2 >= 0.7, 'новые ответы: свой меньше 70 %');
assert.ok(ok / all >= 0.6, 'свой ответ меньше 60 %');
assert.ok(wrong / all <= 0.08, 'чужой ответ больше 8 %: ' + wrong);
assert.ok(trapHits.length <= 2, 'ловушки: ' + trapHits.join('; '));
assert.deepEqual(botHits, [], 'база отвечает на фразы ботов');
// Каждый ответ: текст, источники, ворота; источник существует.
for (const e of KB.E) {
  assert.ok(e.urgent || (e.a && e.a.length < 700), 'ответ ' + e.id);
  assert.ok(e.need.length, 'ворота ' + e.id);
  assert.match(e.checked || '', /^\d{4}-\d\d-\d\d$/, 'дата проверки у ' + e.id);
  for (const s of e.s) assert.ok(KB.S[s], 'источник ' + s + ' у ' + e.id);
  assert.ok(e.urgent || e.med || e.s.length || e.p.length, 'нет источника у ' + e.id);
}
// Тревожные фразы: только текст помощи с номером экстренной службы, без справки, без списка «не знаю» и без модели.
const dayWords = fs.readFileSync(path.join(root, 'day-62/day-bot/words.js'), 'utf8').split('\n').find(l => /^\s*distress:\//.test(l));
const engine = fs.readFileSync(path.join(root, 'shared/happy-knowledge.js'), 'utf8');
assert.ok(dayWords && engine.includes('const CRISIS = ' + dayWords.trim().replace(/^distress:/, '').replace(/,\s*$/, '') + ';'), 'CRISIS в shared/happy-knowledge.js не совпадает со словарём distress Day');
// Плохой сон — не беда, но рядом с любым другим словом помощь остаётся (Астамур, 22.12.2026).
for (const [name, key] of [['SLEEP_SAID', 'sleepSaid'], ['SLEEP_REST', 'sleepRest']]) {
  const line = fs.readFileSync(path.join(root, 'day-62/day-bot/words.js'), 'utf8').split('\n').find(l => l.trim().startsWith(key + ':/'));
  assert.ok(line && engine.includes('const ' + name + ' = ' + line.trim().slice(key.length + 1).replace(/,\s*$/, '') + ';'), name + ' не совпадает с ' + key + ' в словаре Day');
}
for (const s of ['что делать, если плохо спал?', 'плохо сплю, что делать?', 'что делать, если сон плохой?', 'что делать, если плохо засыпаю?', 'не знаю, почему плохо сплю']) {
  assert.ok(!K.crisis(s), 'о сне — без текста помощи: ' + s);
  assert.equal(K.find(s)?.id, 'k30-54', 'справка о сне: ' + s);
}
for (const s of ['не хочу жить', 'что делать, если мне плохо', 'плохо спал, мне плохо, что делать', 'плохо сплю и сердце колотится, что делать', 'плохо сплю, помогите', 'плохо сплю, не хочу жить, что делать', 'что делать, если плохое настроение', 'не хочется жить, что делать?', 'мне очень плохо помогите', 'думаю о суициде', 'хочу умереть']) {
  const r = K.answer(s, {app: 'meal', emergency: '112'});
  assert.ok(r && r.kind === 'crisis' && /112/.test(r.text) && !r.sources, 'тревожная фраза: ' + s);
  assert.ok(!K.find(s) && !K.miss(s, 'sport'), 'тревожная фраза ушла в справку или в список: ' + s);
}
console.log('Passed: база знаний');
