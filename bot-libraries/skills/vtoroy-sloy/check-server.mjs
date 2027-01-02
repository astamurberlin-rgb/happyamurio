// Проверка функции meal-bot-model, mode "second": второй слой Day и Sport. Без сети, ключей и базы: модель, вход и Supabase подменены.
// Запуск: node bot-libraries/skills/vtoroy-sloy/check-server.mjs (Node 22.18 или новее)
import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..'), src = path.join(root, 'supabase/functions/meal-bot-model');
const OWNER = /ALLOWED_USERS = new Set\(\["([^"]+)"/.exec(fs.readFileSync(path.join(src, 'index.ts'), 'utf8'))[1];
let handler, calls = [], answer = null, user = OWNER, log = 1;
const env = { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'srk', SUPABASE_ANON_KEY: 'anon', ANTHROPIC_API_KEY: 'k' };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (h) => { handler = h; } };
globalThis.fetch = async (url, o = {}) => {
  url = String(url); calls.push({ url, body: o.body ? JSON.parse(o.body) : null });
  if (url.includes('/auth/v1/user')) return json({ id: user });
  if (url.includes('/rpc/')) return log === 'сбой' ? json({}, 500) : json(log);
  return answer.status ? json({ error: { message: 'плохо' } }, answer.status) : json(answer);
};
await import(path.join(src, 'index.ts'));
const { numbers, secondResult } = await import(path.join(src, 'second.ts'));

const TITLES = ['Почему сводит икры ночью?', 'Как быстрее уснуть?', 'Сколько воды пить?'];
const ask = async (r, o = {}) => {
  calls = [];
  answer = typeof r === 'number' ? { status: r } : { model: 'claude-haiku-5-5', stop_reason: 'end_turn', usage: { input_tokens: 100, output_tokens: 50 }, content: [{ type: 'text', text: typeof r === 'string' ? r : JSON.stringify({ priznaki: '', vid: 'none', ask: '', card: 0, fits: false, say: '', ...r }) }] };
  const res = await handler(new Request('https://f', { method: 'POST', headers: { authorization: 'Bearer t' }, body: JSON.stringify({ mode: 'second', app: 'day', text: 'ну я это, магния сожрал две штуки, и сколько там вышло', now: '2027-01-01T20:00:00', v: '1.6', titles: TITLES, cards: [{ n: 2, a: 'Лечь в одно время.' }], names: ['Энергия', 'Магний'], ...o }) }));
  return { s: res.status, j: await res.json(), rpc: (n) => calls.filter((c) => c.url.endsWith('/rpc/' + n)).map((c) => c.body.p), model: calls.find((c) => c.url.includes('anthropic'))?.body };
};
let ok = 0, bad = 0;
const test = async (name, f) => { user = OWNER; log = 1; try { await f(); ok++; } catch (e) { bad++; console.log('НЕТ  ' + name + '\n     ' + e.message); } };

await test('запрос: инструкция и оглавление в кэше, приложение и отметки в сообщении', async () => {
  const { model: m } = await ask({}, { found: 1 });
  assert.deepEqual(m.system[0].cache_control, { type: 'ephemeral' }); assert.ok(m.system[0].text.endsWith('3. ' + TITLES[2])); assert.ok(!m.system[0].text.includes('Магний;'));
  assert.equal(m.messages[0].content, 'Приложение: Day\nОтметки: Энергия; Магний\nСообщение: ну я это, магния сожрал две штуки, и сколько там вышло\nПохожие целиком:\n2. Как быстрее уснуть? Лечь в одно время.\nПоиск нашёл: 1');
  const q = m.output_config.format.schema.required; assert.equal(q[0], 'priznaki'); assert.equal(q.at(-1), 'say');
});
await test('ясная фраза и карточка вместе', async () => {
  const { j } = await ask({ say: 'выпил магний 2 штуки, сколько магния было сегодня?', card: 2, fits: true });
  assert.deepEqual(j.result, { help: '', card: 2, say: 'выпил магний 2 штуки, сколько магния было сегодня?', ask: '' });
});
await test('беда раньше карточки и фразы; вид беды уходит телефону, в журнал нет', async () => {
  const r = await ask({ vid: 'doctor', say: 'сколько магния было сегодня?', card: 2, fits: true });
  assert.deepEqual(r.j.result, { help: 'doctor', card: 0, say: '', ask: '' });
  const l = r.rpc('meal_haiku_log')[0]; assert.equal(l.phrase, '(тревожная фраза)'); assert.deepEqual(l.commands, [{ do: 'help' }]);
});
await test('слов человека в журнале нет ни при каком исходе', async () => {
  for (const r of [{}, { say: 'магний' }, { card: 1, fits: true }, { vid: 'now' }, 'не json']) {
    const l = JSON.stringify((await ask(r)).rpc('meal_haiku_log')); assert.ok(l.length > 10 && !/магн|сожрал/i.test(l), l);
  }
});
await test('карточка не подходит, номер чужой — карточки нет', async () => {
  for (const r of [{ card: 2, fits: false }, { card: 9, fits: true }, { card: 0, fits: true }]) assert.equal((await ask(r)).j.result.card, 0);
});
await test('выдуманное число и приказ удалить или настроить до бота не доходят', async () => {
  for (const say of ['выпил магний 3 штуки', 'энергия 4', 'удали магний', 'магний, исправь энергию', 'поставь будильник', 'выпил магний в десять', '«магний»']) assert.equal((await ask({ say })).j.result.say, '', say);
  for (const say of ['выпил магний две штуки', 'выпил 2 магния', 'как включить напоминание?', 'сколько магния было сегодня?']) assert.equal((await ask({ say })).j.result.say, say);
});
await test('числа словами и цифрами — одно и то же', () => {
  const has = (t, ...n) => n.forEach((x) => assert.ok(numbers(t).has(x), t + ' → ' + [...numbers(t)]));
  has('восемьдесят пять на пять', 85, 5); has('сто двадцать пять', 125); has('две тысячи триста шагов', 2000, 2300); has('полтора часа', 1.5); has('в 7:30 и 4,5', 7, 30, 4.5); has('пятёрка', 5); has('на троечку', 3);
  assert.equal(numbers('просто устал и одиноко').size, 0);
  assert.equal(secondResult({ vid: 'none', say: 'кофе в 15:00', card: 0, fits: false, ask: '' }, 'кофе в три часа дня бахнул', 3).say, 'кофе в 15:00');
  assert.equal(secondResult({ vid: 'none', say: 'присед 85 на 5', card: 0, fits: false, ask: '' }, 'присел восемьдесят пять килограмм пять раз', 3).say, 'присед 85 на 5');
});
await test('вопрос по теме без карточки — в журнал пробелов пересказом и с названием приложения', async () => {
  const g = (await ask({ ask: 'чем зевота связана с сонливостью' }, { app: 'sport' })).rpc('amurio_gap_add'); assert.equal(g.length, 1); assert.equal(g[0].app, 'sport'); assert.equal(g[0].question, 'чем зевота связана с сонливостью');
  for (const r of [{}, { ask: 'x', say: 'магний' }, { ask: 'x', vid: 'now' }, { ask: 'x', card: 1, fits: true }]) assert.equal((await ask(r)).rpc('amurio_gap_add').length, 0);
});
await test('ошибки: чужой аккаунт, чужое приложение, сбой модели, не JSON, неизвестный вид, журнал молчит', async () => {
  user = '00000000-0000-0000-0000-000000000000'; assert.equal((await ask({})).s, 401); user = OWNER;
  assert.equal((await ask({}, { app: 'meal' })).s, 400); assert.equal((await ask({}, { titles: [] })).s, 400);
  assert.equal((await ask(529)).s, 502); assert.equal((await ask('не json')).j.result, null); assert.equal((await ask({ vid: 'help' })).j.result, null);
  log = 'сбой'; assert.equal((await ask({ vid: 'now' })).j.result.help, 'now');
});
console.log(bad ? `Не прошло ${bad}, прошло ${ok}` : `Второй слой на сервере: прошло ${ok} из ${ok}`); process.exit(bad ? 1 : 0);
