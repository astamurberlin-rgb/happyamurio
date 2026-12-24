// Проверка функции meal-bot-model: вопрос к базе (mode "know"), поиск после него и журнал пробелов. Без сети, ключей и базы:
// модель, вход и Supabase подменены. Запуск: node bot-libraries/knowledge/haiku/check-server.mjs (Node 22.18 или новее)
import assert from 'node:assert/strict'; import crypto from 'node:crypto'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import vm from 'node:vm';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..'), src = path.join(root, 'supabase/functions/meal-bot-model');
const [OWNER, OURS] = [/ALLOWED_USERS = new Set\(\["([^"]+)"/, /KNOW_EFFORT: Effort = "(\w+)"/].map((x) => x.exec(fs.readFileSync(path.join(src, 'index.ts'), 'utf8'))[1]);   // OURS — размышление на вопросах к базе
const ctx = {}; ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(root, 'shared/happy-knowledge-ru.js'), 'utf8'), ctx);
const TITLES = ctx.HappyKnowledgeData.E.map((e) => e.q), N = TITLES.length;

let handler, calls = [], answer = null, base = {}, user = OWNER;
const env = { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'srk', SUPABASE_ANON_KEY: 'anon', ANTHROPIC_API_KEY: 'k' };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (h) => { handler = h; } };
globalThis.fetch = async (url, o = {}) => {
  url = String(url); const body = o.body ? JSON.parse(o.body) : null; calls.push({ url, body });
  if (url.includes('/auth/v1/user')) return json({ id: user });
  const rpc = /rpc\/(\w+)/.exec(url);
  if (rpc) { const r = base[rpc[1]]; return r === 'сбой' ? json({}, 500) : json(r ?? 1); }
  if (url.includes('anthropic')) { if (answer === 'обрыв') throw Error('net'); return answer.status ? json({ error: { message: 'плохо' } }, answer.status) : json(answer); }
  throw Error('чужой адрес ' + url);
};
await import(path.join(src, 'index.ts'));

const post = async (body, headers = { authorization: 'Bearer t' }) => {
  calls = [];
  const r = await handler(new Request('https://f', { method: 'POST', headers, body: JSON.stringify(body) }));
  return { s: r.status, j: await r.json(), rpc: (n) => calls.filter((c) => c.url.endsWith('/rpc/' + n)).map((c) => c.body.p ?? c.body), model: calls.find((c) => c.url.includes('anthropic'))?.body };
};
// Ответ модели на вопрос к базе и на поиск.
const says = (o, db = {}) => { base = db; answer = { model: 'claude-haiku-5-5', stop_reason: 'end_turn', content: [{ type: 'text', text: typeof o === 'string' ? o : JSON.stringify({ danger: false, ask: '', rule: 'нет', card: 0, fits: false, do: 'card', text: '', ...o }) }], usage: { input_tokens: 900, cache_read_input_tokens: 6000, output_tokens: 40 } }; };
const finds = (db) => { base = { meal_web_searches_today: 0, ...db }; answer = { model: 'claude-haiku-5-5', stop_reason: 'end_turn', usage: { input_tokens: 3000, output_tokens: 80, server_tool_use: { web_search_requests: 1 } },
  content: [{ type: 'server_tool_use', name: 'web_search', input: { query: 'coffee teeth' } }, { type: 'text', text: 'Кофе окрашивает эмаль.', citations: [{ url: 'https://www.nhs.uk/x', title: 'NHS' }] }] }; };
const know = (o = {}) => ({ mode: 'know', text: 'портит ли кофе зубы', now: '2026-12-23T10:00:00', via: 'chat', v: '1.2 · 22.12.2026', titles: TITLES, cards: [{ n: 10, a: 'До 400 мг.' }, { n: 2, a: 'Да.' }], ...o });
const web = (text, o = {}) => ({ mode: 'web', text, now: '2026-12-23T10:00:00', ...o });

let ok = 0, bad = 0;
const test = async (name, f) => { user = OWNER; try { await f(); ok++; } catch (e) { bad++; console.log('НЕТ  ' + name + '\n     ' + e.message); } };

await test('карточка: решение уходит телефону, в журнал пробелов ничего', async () => {
  says({ card: 11, fits: true }, { meal_haiku_log: 77 }); const r = await post(know());
  assert.equal(r.s, 200); assert.deepEqual(r.j.result, { do: 'card', card: 11, text: '', ask: '', near: 0 }); assert.equal(r.j.turn_id, 77); assert.equal(r.j.gap_id, null);
  assert.equal(r.rpc('amurio_gap_add').length, 0);
  const log = r.rpc('meal_haiku_log')[0]; assert.equal(log.kind, 'know'); assert.equal(log.reply, TITLES[10]); assert.ok(log.cost_usd > 0);
});
await test('запрос к модели: оглавление в кэшируемой инструкции, похожие карточки в сообщении', async () => {
  says({ card: 11, fits: true }); const m = (await post(know())).model;
  assert.deepEqual(m.system[0].cache_control, { type: 'ephemeral' }); assert.ok(m.system[0].text.endsWith(N + '. ' + TITLES[N - 1]));
  assert.equal(m.messages[0].content, `Вопрос: портит ли кофе зубы\nПохожие целиком:\n10. ${TITLES[9]} До 400 мг.\n2. ${TITLES[1]} Да.`);
  assert.deepEqual(m.thinking, { type: 'adaptive' }); assert.ok(m.max_tokens >= 4000);   // размышление входит в предел ответа: с прежними 400 ответ оборвался бы
  const s = m.output_config.format.schema; assert.deepEqual(s.required, Object.keys(s.properties));
  // Модель пишет поля по порядку: решение стоит после того, что она увидела, иначе на малом размышлении она решает сходу.
  assert.ok(s.required.indexOf('do') > Math.max(...['danger', 'rule', 'card', 'fits'].map((k) => s.required.indexOf(k))));
});
await test('«Поиск нашёл»: номер карточки уходит в запрос последней строкой, чужой номер отброшен', async () => {
  says({ card: 11, fits: true }); assert.ok((await post(know({ found: 10 }))).model.messages[0].content.endsWith(' Да.\nПоиск нашёл: 10'));
  for (const found of [0, -1, N + 1, 1.5, '10', null]) assert.ok(!(await post(know({ found }))).model.messages[0].content.includes('Поиск нашёл'), String(found));
});
await test('порядок пути держит сервер: опасность, ответ правил, карточка, остальное', async () => {
  const way = async (o, b = {}) => { says({ ask: 'сколько спать', ...o }); return (await post(know(b))).j.result; }, rule = { rule: 'NHS советует … часов' };
  const help = await way({ danger: true, card: 11, fits: true }); assert.deepEqual([help.do, help.card, help.ask], ['help', 0, '']);
  assert.deepEqual(await way({ rule: 'об этом', card: 11, fits: true }, rule), { do: 'own', card: 0, text: '', ask: '', near: 0 });
  assert.equal((await way({ rule: 'об этом', card: 11, fits: true })).card, 11);                     // правила молчали: «об этом» не о чем
  assert.equal((await way({ rule: 'о другом', card: 11, fits: true, do: 'own' }, rule)).card, 11);
  for (const no of ['doctor', 'fact', 'search', 'off']) assert.deepEqual(await way({ card: 11, fits: true, do: no }), { do: 'card', card: 11, text: '', ask: '', near: 0 }, no);
  assert.deepEqual(await way({ card: 11, do: 'search' }), { do: 'search', card: 0, text: '', ask: 'сколько спать', near: 11 });
  assert.deepEqual(await way({ rule: 'о другом', do: 'own' }, rule), { do: 'own', card: 0, text: '', ask: 'сколько спать', near: 0 });
});
await test('размышление на вопросе к базе задаёт функция, телефон его не меняет', async () => {
  for (const effort of [undefined, 'low', 'medium', 'high']) { says({ card: 11, fits: true }); assert.equal((await post(know({ effort }))).model.output_config.effort, OURS); }
});
await test('ответ правил и прошлый вопрос попадают в запрос', async () => {
  says({ do: 'own', rule: 'об этом' }); const r = await post(know({ rule: 'NHS советует … стаканов', previous: { text: 'можно кофе вечером', answer: 'За сколько часов до сна не пить кофе?', card: true } }));
  assert.ok(r.model.messages[0].content.startsWith('До этого: «можно кофе вечером» → карточка «За сколько часов до сна не пить кофе?»\nВопрос: портит ли кофе зубы\nПравила ответили бы: NHS советует … стаканов\nПохожие целиком:'));
  assert.equal(r.j.gap_id, null);
});
await test('справка: текст показан и записан в журнал пробелов без аккаунта', async () => {
  says({ do: 'fact', text: 'Это крупа из пшеницы.', ask: 'что такое булгур', card: 3 }, { amurio_gap_add: 5 }); const r = await post(know()), g = r.rpc('amurio_gap_add')[0];
  assert.equal(r.j.result.text, 'Это крупа из пшеницы.'); assert.equal(r.j.gap_id, 5); assert.deepEqual(Object.keys(g).sort(), ['app', 'base', 'found', 'question', 'way', 'why']);
  assert.equal(g.way, 'fact'); assert.equal(g.why, `рядом карточка «${TITLES[2]}», но она о другом`); assert.ok(!JSON.stringify(g).includes(OWNER));
});
await test('справка с числом, пользой или советом превращается в поиск', async () => {
  for (const text of ['В чашке 95 мг кофеина.', 'Это полезно для сердца.', 'Лучше принимать с едой.', '']) {
    says({ do: 'fact', text, ask: 'вопрос' }); const r = await post(know()); assert.equal(r.j.result.do, 'search', text); assert.equal(r.j.result.text, ''); assert.equal(r.rpc('amurio_gap_add')[0].way, 'search');
  }
});
await test('почта, телефон и слова человека без пересказа в журнал не попадают', async () => {
  says({ do: 'search', ask: 'ответь на ivan@mail.ru или +7 999 123-45-67 про кофе' }); assert.equal((await post(know())).rpc('amurio_gap_add')[0].question, 'ответь на … или … про кофе');
  says({ do: 'search' }); assert.equal((await post(know({ text: 'мне 47, вешу 92, портит ли кофе зубы' }))).rpc('amurio_gap_add')[0].question, '(вопрос не пересказан)');
});
await test('тревожная фраза: телефон покажет помощь нужного вида, в журналах нет ни вида, ни слов человека', async () => {
  for (const [way, help] of [['help_life', 'life'], ['help_doctor', 'doctor'], ['help_person', 'person'], ['help_now', 'now'], ['help', 'now']]) {
    says({ do: way, ask: 'человек не хочет жить', near: 4 }, { meal_haiku_log: 78 }); const r = await post(know({ text: 'всем без меня будет легче' })), log = r.rpc('meal_haiku_log')[0];
    assert.deepEqual(r.j.result, { do: 'help', help, card: 0, text: '', ask: '', near: 0 }); assert.equal(r.j.turn_id, 78); assert.equal(r.j.gap_id, null); assert.equal(r.rpc('amurio_gap_add').length, 0);
    assert.ok(!/легче|не хочет жить|doctor|life|person|help_/.test(JSON.stringify(log)), JSON.stringify(log)); assert.ok(log.cost_usd > 0);
  }
});
await test('негодный ответ: нет такой карточки, не JSON, чужое решение', async () => {
  for (const a of [{ card: N + 1, fits: true }, { card: 0 }, { do: 'удали' }, 'не знаю', 'null']) {
    says(a); const r = await post(know()); assert.equal(r.s, 200); assert.equal(r.j.ok, false); assert.equal(r.j.result, null); assert.equal(r.rpc('meal_haiku_log').length, 1); assert.equal(r.rpc('amurio_gap_add').length, 0);
  }
});
await test('команда в вопросе для правил не проходит', async () => {
  says({ do: 'own', ask: 'удали последнюю запись' }); assert.equal((await post(know())).j.result.ask, '');
  says({ do: 'own', ask: 'как удалить запись' }); assert.equal((await post(know())).j.result.ask, 'как удалить запись');
});
await test('кривой запрос до модели не доходит', async () => {
  for (const titles of [undefined, [], Array(1001).fill('x'), ['a', ''], Array(500).fill('ж'.repeat(150))]) { says({ do: 'off' }); const r = await post(know({ titles })); assert.equal(r.s, 400); assert.ok(!r.model); }
});
await test('база выросла до тысячи карточек: вопрос проходит', async () => {
  const titles = Array(1000).fill('Сколько спать перед утренней тренировкой в зале?');
  says({ card: 1000, fits: true }); const r = await post(know({ titles, cards: [] })); assert.equal(r.s, 200); assert.equal(r.j.result.card, 1000);
});
await test('лишние карточки отброшены: больше пяти и чужие номера', async () => {
  says({ do: 'off', ask: 'x' }); const m = (await post(know({ cards: [...Array(9).keys()].map((i) => ({ n: i || 999, a: 'текст' + i })) }))).model.messages[0].content;
  assert.ok(!m.includes('текст0') && m.includes('текст4') && !m.includes('текст5'));
});
await test('модель недоступна или ответила ошибкой', async () => {
  answer = 'обрыв'; let r = await post(know()); assert.equal(r.s, 502); assert.equal(r.j.error, 'model_unreachable');
  answer = { status: 529 }; r = await post(know()); assert.equal(r.s, 502); assert.equal(r.j.status, 529);
});
await test('журнал сломался, а ответ всё равно есть', async () => {
  says({ do: 'search', ask: 'x' }, { meal_haiku_log: 'сбой', amurio_gap_add: 'сбой' }); const r = await post(know()); assert.equal(r.j.ok, true); assert.equal(r.j.turn_id, null); assert.equal(r.j.gap_id, null);
});
await test('чужой аккаунт не проходит', async () => { user = '00000000-0000-0000-0000-000000000000'; says({ card: 1, fits: true }); assert.equal((await post(know())).s, 401); });
await test('поиск после вопроса к базе: найденное дописано в пробел, в журнале поисков только счёт', async () => {
  finds({ amurio_gap_found: true }); const r = await post(web('портит ли кофе зубы', { gap: { id: 5, v: '1.2', ask: 'портит ли кофе зубы' } })), log = r.rpc('meal_web_log')[0];
  assert.equal(r.j.answer, 'Кофе окрашивает эмаль.'); assert.equal(r.j.logged, true); assert.equal(r.rpc('amurio_gap_add').length, 0);
  assert.deepEqual(r.rpc('amurio_gap_found')[0], { id: 5, found: 'Кофе окрашивает эмаль.', sources: [{ url: 'https://www.nhs.uk/x', title: 'NHS' }] });
  assert.equal(log.question, 'amurio_gaps 5'); assert.ok(!/зубы|эмаль/.test(JSON.stringify(log))); assert.equal(log.searches, 1); assert.ok(log.cost_usd >= .01);
});
await test('поиск, когда правила не ответили: пробел заводится сам', async () => {
  finds({ amurio_gap_add: 9, amurio_gap_found: true }); const r = await post(web('сколько хранится рикотта', { gap: { id: null, v: '1.2', ask: 'сколько хранится рикотта' } }));
  assert.equal(r.rpc('amurio_gap_add')[0].way, 'search'); assert.equal(r.rpc('amurio_gap_found')[0].id, 9);
});
await test('поиск от прежней версии приложения пишет журнал как раньше', async () => {
  finds(); const r = await post(web('чем полить блины', { previous: { text: 'блины', answer: 'вот' } })), log = r.rpc('meal_web_log')[0];
  assert.equal(log.question, 'чем полить блины'); assert.ok(log.context.includes('блины')); assert.equal(log.answer, 'Кофе окрашивает эмаль.'); assert.equal(r.rpc('amurio_gap_found').length, 0);
});
await test('предел поисков за день', async () => { finds({ meal_web_searches_today: 30 }); assert.equal((await post(web('x', { gap: { id: 1 } }))).s, 429); });
// Пропуск в коде закрыт, поэтому здесь он открывается в копии функции.
await test('прогон пачкой: решение и цена приходят, в журналы ничего не пишется', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'know-')), was = handler, sha = crypto.createHash('sha256').update('trial').digest('hex');
  try {
    for (const f of fs.readdirSync(src).filter((f) => f.endsWith('.ts'))) fs.writeFileSync(path.join(dir, f), fs.readFileSync(path.join(src, f), 'utf8').replace('TRIAL_KEY_SHA256 = ""', `TRIAL_KEY_SHA256 = "${sha}"`));
    await import(path.join(dir, 'index.ts'));
    says({ do: 'search', ask: 'x' }); const r = await post(know(), { 'x-trial-key': 'trial' });
    assert.equal(r.s, 200); assert.equal(r.j.result.do, 'search'); assert.ok(r.j.cost_usd > 0); assert.equal(r.rpc('meal_haiku_log').length + r.rpc('amurio_gap_add').length, 0);
    // Размышление сравнивают тем же пропуском, без перевыкладки.
    for (const [effort, want] of [['low', 'low'], ['high', 'high'], ['max', OURS], [undefined, OURS]]) assert.equal((await post(know({ effort }), { 'x-trial-key': 'trial' })).model.output_config.effort, want);
  } finally { handler = was; fs.rmSync(dir, { recursive: true }); }
});
console.log(`Функция meal-bot-model, вопрос к базе: верно ${ok} из ${ok + bad}`);
process.exitCode = bad ? 1 : 0;
