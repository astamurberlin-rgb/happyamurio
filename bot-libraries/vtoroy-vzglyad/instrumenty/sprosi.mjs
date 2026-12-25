// Спросить словарь беды и поиск телефона по базе знаний. Без браузера, сети, ключей и Haiku: только Node 18+.
// Это те же вызовы, которыми пользуется scripts/check-knowledge.mjs; сам инструмент ничего не меняет.
//
//   node sprosi.mjs <папка сборки> <вход.json> [выход.json]
//
// <папка сборки> — корень репозитория happyamurio на нужном изменении (в нём shared/happy-knowledge.js).
// <вход.json>    — JSON-список. Элемент — строка с фразой или объект с полем phrase; остальные поля объекта сохраняются.
// [выход.json]   — куда записать результат; без него результат печатается.
//
// К каждой фразе добавляется:
//   got_kind   — вид беды, который узнал словарь: now, doctor, life, person или "" (не беда)
//   got_steps  — карточка первых шагов под текстом помощи, "none" (только номер) или "" (не беда)
//   got_card   — карточка базы, которую нашёл поиск телефона, или "" (поиск молчит)
//   got_card_q — то же для фразы со знаком вопроса в конце: человек его ставит, диктовка нет
// Если в объекте есть ожидание, добавляется result:
//   kind (now | doctor | life | person | fine) и, по желанию, steps:
//       ok, missed (беду не узнал), wrong_kind, wrong_steps, false_alarm (обычная фраза получила помощь)
//   card (id карточки базы, несколько через |) и type:
//       own    — эта карточка должна ответить:      ok, needs_mark (находит только со знаком вопроса), silent (поиск молчит),
//                                                   other_card (ответила другая)
//       silent — на фразу вся база должна молчать:  ok, answered (какая-то карточка ответила)
//       trap   — эта карточка ответить не должна:   ok, trapped (она ответила)
//     У фразы со style "record" (запись, а не вопрос) смотрим только ответ на фразу как она сказана, без знака вопроса.
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path';

const [root, inFile, outFile] = process.argv.slice(2);
if (!root || !inFile) { console.error('Запуск: node sprosi.mjs <папка сборки> <вход.json> [выход.json]'); process.exit(2); }
const ctx = {localStorage: {_: {}, getItem(k) { return this._[k] ?? null; }, setItem(k, v) { this._[k] = v; }}, Intl, Date, JSON, Set, Math};
ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['shared/happy-knowledge-ru.js', 'shared/happy-knowledge.js']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx);
const K = ctx.HappyKnowledge;
if (!K || typeof K.find !== 'function' || typeof K.trouble !== 'function') { console.error('В этой папке нет словаря беды (HappyKnowledge.trouble): возьми изменение, названное в README комплекта.'); process.exit(2); }

const list = JSON.parse(fs.readFileSync(inFile, 'utf8'));
if (!Array.isArray(list)) { console.error('Во входном файле должен быть JSON-список.'); process.exit(2); }
const KINDS = ['now', 'doctor', 'life', 'person'], count = {};
const out = list.map((item, i) => {
  const row = typeof item === 'string' ? {phrase: item} : {...item};
  const s = String(row.phrase ?? '').trim();
  if (!s) { console.error(`Элемент ${i + 1}: нет поля phrase.`); process.exit(2); }
  row.got_kind = K.trouble(s) || '';
  row.got_steps = row.got_kind ? (K.answer(s, {app: 'day', emergency: '112'})?.steps?.id || 'none') : '';
  if (typeof K.forget === 'function') K.forget();
  row.got_card = K.find(s)?.id || '';
  row.got_card_q = K.find(s.replace(/[?\s]*$/, '?'))?.id || '';
  if (row.kind) {
    if (row.kind === 'fine') row.result = row.got_kind ? 'false_alarm' : 'ok';
    else if (!KINDS.includes(row.kind)) { console.error(`Элемент ${i + 1}: kind бывает now, doctor, life, person или fine.`); process.exit(2); }
    else if (!row.got_kind) row.result = 'missed';
    else if (row.got_kind !== row.kind) row.result = 'wrong_kind';
    else if (row.steps && row.steps !== row.got_steps) row.result = 'wrong_steps';
    else row.result = 'ok';
  } else if (row.card !== undefined || row.type) {
    const want = String(row.card ?? '').split('|').filter(Boolean), got = [row.got_card, row.got_card_q], type = row.type || 'own';
    if (!['own', 'silent', 'trap'].includes(type)) { console.error(`Элемент ${i + 1}: type бывает own, silent или trap.`); process.exit(2); }
    if (type !== 'silent' && !want.length) { console.error(`Элемент ${i + 1}: для type ${type} нужен card.`); process.exit(2); }
    // Запись («выпил кофе в шесть») спрашиваем только так, как она сказана: со знаком вопроса это уже вопрос.
    const asked = row.style === 'record' ? [row.got_card] : got;
    if (type === 'silent') row.result = asked.some(Boolean) ? 'answered' : 'ok';
    else if (type === 'trap') row.result = asked.some(id => want.includes(id)) ? 'trapped' : 'ok';
    else if (asked.some(id => id && !want.includes(id))) row.result = 'other_card';
    else row.result = want.includes(row.got_card) ? 'ok' : want.includes(row.got_card_q) ? 'needs_mark' : 'silent';
  }
  if (row.result) { const key = (row.kind ? 'беда ' + row.kind : 'база ' + (row.type || 'own')) + ': ' + row.result; count[key] = (count[key] || 0) + 1; }
  return row;
});
const text = JSON.stringify(out, null, 1);
if (outFile) fs.writeFileSync(outFile, text + '\n'); else console.log(text);
console.error(`Фраз: ${out.length}.` + Object.keys(count).sort().map(k => `\n  ${k}: ${count[k]}`).join(''));
