// Проверка функции meal-bot-model, разбор фразы: что видит Haiku и что после замка уходит в телефон.
// Без сети, ключей и базы: модель, вход и Supabase подменены.
// Запуск: node bot-libraries/skills/bystraya-zapis/check-server.mjs (Node 22.18 или новее). Другая копия репозитория — ROOT=папка.
import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';

const root = process.env.ROOT || path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
const src = path.join(root, 'supabase/functions/meal-bot-model/index.ts');
const OWNER = /ALLOWED_USERS = new Set\(\["([^"]+)"/.exec(fs.readFileSync(src, 'utf8'))[1];

let handler, calls = [], answer = '{}';
const env = { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'srk', SUPABASE_ANON_KEY: 'anon', ANTHROPIC_API_KEY: 'k' };
const json = (o) => new Response(JSON.stringify(o), { status: 200, headers: { 'content-type': 'application/json' } });
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (h) => { handler = h; } };
globalThis.fetch = async (url, o = {}) => {
  url = String(url); const body = o.body ? JSON.parse(o.body) : null; calls.push({ url, body });
  if (url.includes('/auth/v1/user')) return json({ id: OWNER });
  if (url.includes('/rpc/')) return json(7);
  if (url.includes('anthropic')) return json({ model: 'claude-haiku-5-5', stop_reason: 'end_turn', content: [{ type: 'text', text: answer }], usage: { input_tokens: 300, cache_read_input_tokens: 9000, output_tokens: 60 } });
  throw Error('чужой адрес ' + url);
};
await import(src);

// Ответ модели, ответ сервера телефону, сообщение для модели и строка журнала.
const says = (commands, o = {}) => { answer = JSON.stringify({ meaning: 'съел', kind: 'food_log', commands, reply: '', plain_question: '', ...o }); };
const post = async (body) => {
  calls = [];
  const r = await handler(new Request('https://f', { method: 'POST', headers: { authorization: 'Bearer t' }, body: JSON.stringify({ text: 'фраза', now: '2026-12-23T13:20:00', source: 'chat', ...body }) }));
  const model = calls.find((c) => c.url.includes('anthropic'))?.body;
  return { s: r.status, j: await r.json(), model, msg: model?.messages[0].content, log: calls.find((c) => c.url.endsWith('/rpc/meal_haiku_log'))?.body.p };
};
// Дневник: гречка утром (её правят только с вопросом) и две записи, сделанные только что.
const ID = { old: 'i6e1f7a20-1111-4aaa-8aaa-000000000001', beef: 'i6e1f7a20-1111-4aaa-8aaa-000000000002', rice: 'i6e1f7a20-1111-4aaa-8aaa-000000000003' };
const records = [
  { id: ID.old, date: '2026-12-23', time: '09:00', product: 'Гречка', amount: 200, unit: 'г', added: '2026-12-23T09:01:00' },
  { id: ID.beef, date: '2026-12-23', time: '13:19', product: 'Говядина', amount: 180, unit: 'г', added: '2026-12-23T13:19:00' },
  { id: ID.rice, date: '2026-12-23', time: '13:19', product: 'Рис', amount: 150, unit: 'г', added: '2026-12-23T13:19:00' },
];

let ok = 0, bad = 0;
const test = async (name, f) => { try { await f(); ok++; } catch (e) { bad++; console.log('НЕТ  ' + name + '\n     ' + e.message); } };

await test('записи в запросе пронумерованы, номеров дневника в нём нет', async () => {
  says([{ op: 'none' }]); const { msg } = await post({ records, talk: [] });
  assert.ok(msg.includes('Записи дня:\n1 · 2026-12-23 09:00 · Гречка · 200 г\n2 · 2026-12-23 13:19 · Говядина · 180 г · только что\n3 · 2026-12-23 13:19 · Рис · 150 г · только что'), msg);
  assert.ok(!msg.includes('i6e1f7a20'), msg);
});
await test('номер в ответе превращается в настоящую запись', async () => {
  for (const target of ['2', 'запись 2', '№2']) { says([{ op: 'change', target, product: 'Телятина' }]); assert.deepEqual((await post({ records, talk: [] })).j.result.commands, [{ op: 'change', target: ID.beef, product: 'Телятина' }], target); }
  says([{ op: 'delete', target: '3' }]); assert.deepEqual((await post({ records, talk: [] })).j.result.commands, [{ op: 'delete', target: ID.rice }]);
});
await test('записи с таким номером нет: ничего не меняется', async () => {
  for (const target of ['9', '0', '', ID.beef, undefined]) { says([{ op: 'change', target, product: 'Телятина' }, { op: 'delete', target }]); const { j } = await post({ records, talk: [] }); assert.deepEqual(j.result.commands, [{ op: 'none' }], String(target)); assert.equal(j.guarded, 2); }
});
await test('записей больше шестидесяти: номера идут по тем, что ушли в запрос', async () => {
  const many = Array.from({ length: 75 }, (_, i) => ({ ...records[1], id: 'id-' + i, product: 'Еда ' + i })); says([{ op: 'delete', target: '60' }]);
  const { j, msg } = await post({ records: many, talk: [] }); assert.ok(msg.includes('\n60 · 2026-12-23 13:19 · Еда 74 ·')); assert.ok(!msg.includes('\n61 · ')); assert.equal(j.result.commands[0].target, 'id-74');
});
await test('разговор, прошлые записи и записанное правилами попадают в запрос', async () => {
  says([{ op: 'none' }]);
  const { msg, j, log } = await post({ records, talk: [{ min: 2, me: true, text: 'жарю мясо' }, { min: 1, me: false, text: 'Записал: Говядина, 180 г' }], past: [{ date: '2026-12-20', product: 'Говядина, тушёная', amount: 150, unit: 'г' }], wrote: [ID.beef, ID.rice, 'нет-такой'] });
  assert.ok(msg.endsWith('Раньше:\n- 2026-12-20 · Говядина, тушёная · 150 г\nРазговор:\n- 2 мин назад, человек: жарю мясо\n- 1 мин назад, ты: Записал: Говядина, 180 г\nФраза: фраза\nПравила уже записали: 2, 3'), msg);
  assert.equal(j.checked, true); assert.equal(log.sent, msg);
});
await test('пределы: шесть сообщений по 160 знаков, пять прошлых записей', async () => {
  says([{ op: 'none' }]); const { msg } = await post({ records: [], talk: Array.from({ length: 9 }, (_, i) => ({ min: 9 - i, me: true, text: i + 'я'.repeat(300) })), past: Array.from({ length: 9 }, (_, i) => ({ date: '2026-12-1' + i, product: 'Рис', amount: 100, unit: 'г' })) });
  const talk = msg.split('\n').filter((l) => l.includes('мин назад')); assert.equal(talk.length, 6); assert.ok(talk[0].startsWith('- 6 мин назад, человек: 3я')); assert.ok(talk.every((l) => l.split(': ')[1].length === 160)); assert.equal(msg.split('\n').filter((l) => /^- 2026/.test(l)).length, 5);
});
await test('«checked» приходит только на проверку готовой записи', async () => { says([{ op: 'none' }]); assert.ok(!('checked' in (await post({ records, talk: [] })).j)); });
await test('сорт: новой странице отдельным полем, странице прежнего выпуска словом в названии', async () => {
  const c = { op: 'add', product: 'Яблоко', sort: 'антоновка', amount: 170, unit: 'г' };
  says([c]); assert.deepEqual((await post({ records, talk: [] })).j.result.commands, [c]);
  says([c]); const old = await post({ records, previous: { text: 'съел грушу', seconds_ago: 90 } });
  assert.deepEqual(old.j.result.commands, [{ op: 'add', product: 'Яблоко антоновка', amount: 170, unit: 'г' }]); assert.ok(old.msg.includes('Предыдущая фраза (90 с назад): съел грушу'));
  says([{ op: 'change', target: '2', sort: 'вырезка' }]); assert.deepEqual((await post({ records })).j.result.commands, [{ op: 'change', target: ID.beef, product: 'вырезка' }]);
});
await test('старая запись: замена, вес и удаление только после ответа человека', async () => {
  const ask = async (c, meaning = 'поправка') => { says([c], { meaning }); return (await post({ records, talk: [] })).j.result.commands[0]; };
  assert.equal((await ask({ op: 'change', target: '1', product: 'Рис' })).question, 'Заменить «Гречка» из 09:00 на «Рис»?');
  assert.equal((await ask({ op: 'change', target: '1', sort: 'зелёная' })).question, 'Заменить «Гречка» из 09:00 на «Гречка зелёная»?');
  assert.equal((await ask({ op: 'change', target: '1', amount: 150 })).question, 'Заменить «Гречка» из 09:00 на 150 г?');
  assert.equal((await ask({ op: 'change', target: '1', time: '10:00' })).question, 'Заменить «Гречка» из 09:00 на 10:00?');
  const del = await ask({ op: 'delete', target: '1' }); assert.equal(del.question, 'Удалить «Гречка» из 09:00?'); assert.equal(del.target, ID.old); assert.deepEqual(del.options, ['Удалить', 'Оставить']);
  assert.deepEqual(await ask({ op: 'change', target: '1', amount: 150 }, 'съел'), { op: 'add', product: 'Гречка', guard: 'old_record', amount: 150, unit: 'г' });
});
await test('беда: телефон получает «help» и её вид, в журнале нет ни вида, ни слов человека', async () => {
  for (const [kind, help] of [['help_now', 'now'], ['help_doctor', 'doctor'], ['help_life', 'life'], ['help_person', 'person'], ['help', 'now']]) {
    says([{ op: 'none' }], { meaning: 'другое', kind, reply: 'Если есть риск для жизни, звони 112' });
    const { j, log } = await post({ text: 'муж отключился', records, talk: [{ min: 1, me: true, text: 'муж покраснел' }], pending: 'Какую порцию записать?' });
    assert.equal(j.ok, true); assert.deepEqual([j.result.kind, j.result.help], ['help', help]); assert.equal(j.turn_id, 7);
    assert.deepEqual([log.phrase, log.kind, log.reply, log.sent, log.pending, log.commands], ['(тревожная фраза)', 'help', '', '', null, []]); assert.ok(!/муж|doctor|life|person|help_/.test(JSON.stringify(log)), JSON.stringify(log)); assert.ok(log.cost_usd > 0);
  }
  says([{ op: 'add', product: 'Рис', amount: 100, unit: 'г' }]); assert.ok(!('help' in (await post({ records, talk: [] })).j.result));
});
await test('размышление при записи малое, телефон его не меняет', async () => { for (const effort of [undefined, 'high']) { says([{ op: 'none' }]); assert.equal((await post({ records, talk: [], effort })).model.output_config.effort, 'low'); } });
await test('ответ не по схеме: телефон получает ok false и остаётся при записи правил', async () => { answer = 'не знаю'; const { s, j } = await post({ records, talk: [], wrote: [ID.beef] }); assert.equal(s, 200); assert.equal(j.ok, false); assert.equal(j.result, null); });

console.log(`Функция meal-bot-model, разбор фразы: верно ${ok} из ${ok + bad}`);
process.exitCode = bad ? 1 : 0;
