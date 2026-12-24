// Разговоры скилла «быстрая запись» от начала до конца: настоящая страница Meal в Chromium, правила бота, код функции meal-bot-model и ответы Haiku.
// Аккаунт, дневник и сервер придуманные, наружу запросы не уходят. Ответы Haiku записаны в otvety.json, поэтому повтор бесплатный и без ключей.
//
//   node bot-libraries/skills/bystraya-zapis/progon.mjs                         все наборы из razgovory/, около 7 минут на четырёх ядрах
//   node bot-libraries/skills/bystraya-zapis/progon.mjs kontrolnye svezhie      только эти наборы
//   node bot-libraries/skills/bystraya-zapis/progon.mjs kontrolnye --id=F5,C8   только эти разговоры, с ответами бота
//   TRIAL_KEY=… node bot-libraries/skills/bystraya-zapis/progon.mjs svezhie --server   отвечает настоящая функция на сервере: ещё скорость и цена
//   EFFORT=low|medium|high к той же строке: сравнить размышление. Без него — как у людей: запись на low, вопрос к базе на medium
//
// Ответ ищется по инструкции и сообщению слово в слово. Поменялась инструкция prompt.ts или то, что телефон кладёт в запрос, — записанных ответов не хватит:
// вопросы лягут в ПАПКА/ochered.json, рядом инструкция и схема. Ответы на них ({"ключ": {…}}) добавить: --otvety=ФАЙЛ.
// --papka=ПАПКА — куда класть подробности (по умолчанию /tmp/bystraya-zapis), --root=ПАПКА — другая копия репозитория, --chastey=N — сколько браузеров сразу.
// Каталоги Meal берутся из ветки origin/meal-libraries. Нужны Node 22.18 или новее и Playwright с Chromium.
import crypto from 'node:crypto'; import fs from 'node:fs'; import http from 'node:http'; import os from 'node:os'; import path from 'node:path';
import { execFileSync, fork } from 'node:child_process'; import { createRequire } from 'node:module';
import { judge } from './schet.mjs';

const here = path.dirname(new URL(import.meta.url).pathname), read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const opt = (name, def) => { const a = process.argv.find((x) => x === '--' + name || x.startsWith('--' + name + '=')); return a ? a.slice(name.length + 3) || true : def; };
const root = path.resolve(opt('root', path.join(here, '../../..'))), dir = path.resolve(opt('papka', '/tmp/bystraya-zapis')), ANSWERS = path.join(here, 'otvety.json');
const BACKEND = 'https://geqziziycpclhnucnsyx.supabase.co', FN = BACKEND + '/functions/v1/meal-bot-model', NOW = '2026-12-23T13:20:00';

// ── главный процесс: сайт, каталоги, части, счёт ──
function site() {
  const type = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
  return new Promise((ready) => {
    const s = http.createServer((q, a) => {
      const f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/^\/happyamurio\//, '/'));
      if (!f.startsWith(root) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { a.writeHead(404); return a.end(); }
      a.writeHead(200, { 'content-type': (type[path.extname(f)] ?? 'application/octet-stream') + '; charset=utf-8' }); fs.createReadStream(f).pipe(a);
    }).listen(0, '127.0.0.1', () => ready(s));
  });
}
function libraries() {
  const git = (...a) => execFileSync('git', ['-C', root, ...a], { encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
  try { git('rev-parse', '-q', '--verify', 'origin/meal-libraries'); } catch { git('fetch', '-q', '--depth=1', 'origin', 'meal-libraries:refs/remotes/origin/meal-libraries'); }
  const to = path.join(os.tmpdir(), 'meal-libraries-' + git('rev-parse', '--short', 'origin/meal-libraries'));
  if (!fs.existsSync(path.join(to, 'manifest.json'))) {
    fs.mkdirSync(to, { recursive: true }); const tar = to + '.tar';
    git('archive', '-o', tar, 'origin/meal-libraries', 'manifest.json', 'data'); execFileSync('tar', ['-xf', tar, '-C', to]); fs.rmSync(tar);
  }
  return to;
}
async function main() {
  fs.mkdirSync(dir, { recursive: true });
  const more = opt('otvety'); if (more) fs.writeFileSync(ANSWERS, JSON.stringify({ ...read(ANSWERS), ...read(more) }, null, 0).replaceAll('},"', '},\n"'));
  const all = fs.readdirSync(path.join(here, 'razgovory')).map((f) => f.replace('.json', '')), names = process.argv.slice(2).filter((a) => !a.startsWith('--')), ids = opt('id')?.split(',');
  const sets = names.length ? names : all; for (const n of sets) if (!all.includes(n)) throw Error(`нет набора «${n}», есть: ${all.join(', ')}`);
  const server = await site(), libs = libraries(), base = `http://127.0.0.1:${server.address().port}/happyamurio/`, queue = {}, total = { n: 0, right: 0 };
  for (const name of sets) {
    const list = read(path.join(here, 'razgovory', name + '.json')).filter((d) => !ids || ids.includes(d.id)); if (!list.length) continue;
    const parts = Math.min(+opt('chastey', Math.min(4, os.cpus().length)), Math.ceil(list.length / 4)), t0 = Date.now();
    const got = (await Promise.all(Array.from({ length: parts }, (_, i) => new Promise((done, fail) => {
      const child = fork(new URL(import.meta.url).pathname, process.argv.slice(2), { env: { ...process.env, CHAST: '1', SAIT: base, KATALOGI: libs } }); let r = null;
      child.on('message', (m) => { r = m; }).on('exit', () => r ? done(r) : fail(Error('часть прогона упала'))).send(list.filter((_, k) => k % parts === i));
    }))));
    for (const g of got) Object.assign(queue, g.queue);
    const rows = Object.fromEntries(got.flatMap((g) => g.rows).map((r) => [r.id, r])), marks = list.map((d) => ({ d, r: rows[d.id], ...judge(d, rows[d.id]) }));
    fs.writeFileSync(path.join(dir, name + '.json'), JSON.stringify(marks.map(({ d, r, ...m }) => ({ id: d.id, ...m, ...r })), null, 1));
    for (const m of marks) if (m.v !== 'верно' || ids) {
      console.log(`  ${m.d.id} ${m.v}: ${m.d.msgs.map((x) => x.say ?? (typeof x === 'string' ? x : '…')).join(' ⏎ ')}${m.why ? '\n      ' + m.why : ''}`);
      if (ids) for (const s of m.r.steps) console.log(`      > ${s.say}\n        ${s.bot.join(' | ')}${s.haiku.map((h) => '\n        Haiku: ' + JSON.stringify(h.answer)).join('')}`);
    }
    const right = marks.filter((m) => m.v === 'верно').length, calls = marks.flatMap((m) => m.r.steps.flatMap((s) => s.haiku)), cost = calls.reduce((n, c) => n + (c.cost ?? 0), 0), ms = calls.map((c) => c.ms).filter(Boolean).sort((a, b) => a - b);
    total.n += marks.length; total.right += right;
    console.log(`${name}: верно ${right} из ${marks.length}, с двумя вопросами и больше ${marks.filter((m) => m.questions > 1).length}, обращений к Haiku ${calls.length}` +
      (ms.length ? `, ответ за ${(ms[ms.length >> 1] / 1000).toFixed(1)} с, у девяти из десяти быстрее ${(ms[Math.floor(ms.length * .9)] / 1000).toFixed(1)} с, цена $${cost.toFixed(4)}` : '') + `, прогон ${Math.round((Date.now() - t0) / 1000)} с`);
  }
  const wait = Object.keys(queue).length;
  if (wait) { fs.writeFileSync(path.join(dir, 'ochered.json'), JSON.stringify(queue, null, 1)); console.log(`Нет записанного ответа на ${wait} запросов: ${path.join(dir, 'ochered.json')}`); }
  console.log(`Итого верно ${total.right} из ${total.n}. Подробности: ${dir}`); server.close();
}

// ── часть прогона: свой браузер ──
const HDR = { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-expose-headers': '*' };
const ANY = { status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } };
const OWNER = { id: '00000000-0000-4000-8000-000000000001', email: 'fixture@example.invalid', user_metadata: { display_name: 'Проверка' } }, PASSWORD = 'synthetic-only-password';
// Таблица app_sync и вход, какими их видит страница: придуманный аккаунт, записи только в памяти.
function account() {
  const rows = new Map();
  return (route, q) => {
    const url = new URL(q.url()), send = (status, body) => route.fulfill({ status, headers: HDR, body: body === '' ? '' : JSON.stringify(body) }), method = q.method();
    if (method === 'OPTIONS') return route.fulfill(ANY);
    if (url.pathname === '/auth/v1/token') return send(200, { access_token: 'synthetic-at', refresh_token: 'synthetic-rt', expires_in: 3600, user: OWNER });
    if (url.pathname === '/auth/v1/user') return send(200, OWNER);
    if (url.pathname === '/functions/v1/account-key') return JSON.parse(q.postData() || '{}').action === 'open' ? send(200, { state: 'legacy' }) : send(400, {});
    if (url.pathname !== '/rest/v1/app_sync') return send(404, {});
    const eq = [...url.searchParams].filter(([, v]) => v.startsWith('eq.')).map(([k, v]) => [k, v.slice(3)]), found = [...rows].filter(([, r]) => eq.every(([k, v]) => String(r[k]) === v)), prefer = q.headers().prefer || '';
    if (method === 'GET' || method === 'HEAD') { const cols = url.searchParams.get('select') || '*'; return send(200, found.map(([, r]) => cols === '*' ? r : Object.fromEntries(cols.split(',').map((c) => [c, r[c]])))); }
    const body = JSON.parse(q.postData() || '{}'), key = [body.user_id, body.app, body.kind].join('|'), back = prefer.includes('return=representation') ? [body] : '';
    if (method === 'POST') { if (rows.has(key) && !prefer.includes('merge-duplicates')) return send(200, []); rows.set(key, body); return send(201, back); }
    if (method === 'PATCH') { if (found.length !== 1) return send(200, []); rows.set(found[0][0], body); return send(200, back); }
    return send(405, {});
  };
}
// Функция meal-bot-model под Node: вход, журнал и модель подменены. Запрос к модели — записанный ответ или очередь.
async function functionHere(calls, queue) {
  const src = path.join(root, 'supabase/functions/meal-bot-model/index.ts'), answers = read(ANSWERS), owner = /ALLOWED_USERS = new Set\(\["([^"]+)"/.exec(fs.readFileSync(src, 'utf8'))[1];
  const env = { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'srk', SUPABASE_ANON_KEY: 'anon', ANTHROPIC_API_KEY: 'k' }, json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });
  let handler; globalThis.Deno = { env: { get: (k) => env[k] }, serve: (h) => { handler = h; } };
  globalThis.fetch = async (url, o = {}) => {
    url = String(url); if (url.includes('/auth/v1/user')) return json({ id: owner }); if (url.includes('/rpc/')) return json(1); if (!url.includes('api.anthropic.com')) throw Error('чужой адрес ' + url);
    const b = JSON.parse(o.body), system = b.system[0].text, message = b.messages[0].content, sha = (s, n) => crypto.createHash('sha1').update(s).digest('hex').slice(0, n), key = sha(system + '\n#\n' + message, 10), answer = answers[key] ?? null;
    calls.push({ key, answer });
    if (!answer) {
      const id = sha(system, 8); queue[key] = { instrukciya: id, message };
      fs.writeFileSync(path.join(dir, `instrukciya-${id}.txt`), system); fs.writeFileSync(path.join(dir, `shema-${id}.json`), JSON.stringify(b.output_config.format.schema)); return json({ error: { message: 'нет записанного ответа' } }, 529);
    }
    return json({ model: b.model, stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(answer) }], usage: { input_tokens: 0, output_tokens: 0 } });
  };
  await import(src); return (body) => handler(new Request('https://f', { method: 'POST', headers: { authorization: 'Bearer t' }, body }));
}
// Настоящая функция на сервере по пропуску x-trial-key: в журнал такие вызовы не пишутся.
function functionThere(calls) {
  const pass = process.env.TRIAL_KEY; if (!pass) throw Error('нет TRIAL_KEY');
  return async (body) => { if (process.env.EFFORT) body = JSON.stringify({ ...JSON.parse(body), effort: process.env.EFFORT }); const r = await fetch(FN, { method: 'POST', headers: { 'content-type': 'application/json', 'x-trial-key': pass }, body }), t = await r.text(), j = JSON.parse(t); calls.push({ key: '', answer: j.result ?? j, cost: j.cost_usd, ms: j.ms_model }); return new Response(t, { status: r.status }); };
}
// Правки страницы только для стенда: сравнение слов запоминает ответ (тот же, но быстрее), у разговора с Haiku появляется сброс между разговорами.
const STAND = [
  ['meal-34/index.html', 'text/html', 'function wRel(t,w){', 'var __WR=new Map();function wRel(t,w){var m=__WR.get(t);if(!m)__WR.set(t,m=new Map());var v=m.get(w);if(v===undefined)m.set(w,v=wRel0(t,w));return v}\nfunction wRel0(t,w){'],
  ['meal-34/amurio.js', 'text/javascript', 'window.HaikuChat={take:', 'window.HaikuChat={reset:function(){NOTE=[];ADDED={};lastQA=prev=pending=null;asks={};askSeq=0;PR={};TALKS=[];HappyKnowledge.forget()},looking:function(){return looks},take:'],
];
async function part(list) {
  let playwright; try { playwright = createRequire('/usr/lib/node_modules/')('playwright'); } catch { playwright = createRequire(import.meta.url)('playwright'); }
  const calls = [], queue = {}, ask = opt('server') ? functionThere(calls) : await functionHere(calls, queue), browser = await playwright.chromium.launch({ args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, locale: 'ru-RU', timezoneId: 'Europe/Moscow', serviceWorkers: 'block' }), sync = account(), libs = process.env.KATALOGI;
  await ctx.route('**/*', (r) => r.request().url().startsWith('http://127.0.0.1') ? r.continue() : r.abort());
  await ctx.route(BACKEND + '/**', (r) => sync(r, r.request()));
  await ctx.route('https://raw.githubusercontent.com/**', (r) => {
    const u = new URL(r.request().url()).pathname, f = u.endsWith('/meal-libraries/manifest.json') ? 'manifest.json' : u.includes('/data/') ? 'data/' + path.basename(u) : '', file = path.join(libs, f);
    return f && fs.existsSync(file) ? r.fulfill({ status: 200, headers: { ...HDR, 'content-type': 'application/octet-stream' }, body: fs.readFileSync(file) }) : r.fulfill({ status: 404, body: '' });
  });
  await ctx.route(FN, async (r) => {
    const q = r.request(), body = q.postData(); if (q.method() === 'OPTIONS') return r.fulfill(ANY);
    if (!['know', undefined].includes(JSON.parse(body || '{}').mode)) return r.fulfill({ status: 200, headers: HDR, body: '{}' });
    const a = await ask(body); return r.fulfill({ status: a.status, headers: HDR, body: await a.text() });
  });
  for (const [file, type, from, to] of STAND) {
    const text = fs.readFileSync(path.join(root, file), 'utf8'); if (text.split(from).length !== 2) throw Error(`стенд: в ${file} нет места «${from}»`);
    await ctx.route((u) => u.pathname.endsWith('/' + file), (r) => r.fulfill({ status: 200, contentType: type + '; charset=utf-8', body: text.replace(from, () => to) }));
  }
  await ctx.addInitScript("sessionStorage.setItem('happy-guest:meal','1');localStorage.setItem('meal-amurio','1')");
  await ctx.clock.install({ time: new Date(NOW + '+03:00') });
  const page = await ctx.newPage(); await page.goto(process.env.SAIT + 'meal-34/index.html');
  const until = async (js, ms = 40000) => { for (const end = Date.now() + ms; Date.now() < end; await page.waitForTimeout(150)) try { if (await page.evaluate(js)) return true; } catch { /* страница ещё грузится */ } throw Error('не дождался: ' + js); };
  await until("typeof MealData!=='undefined'&&typeof HappyMealCounters!=='undefined'&&!!document.querySelector('#mlTaps .tpItem')&&!document.body.classList.contains('loading')");
  await page.evaluate(`MealData.signedIn()||MealData.account.signIn(${JSON.stringify(OWNER.email)},${JSON.stringify(PASSWORD)}).then(()=>1)`).catch(() => {});
  await until("MealData.signedIn()&&!document.body.classList.contains('loading')&&typeof BLS_ST!=='undefined'&&BLS_ST==='ok'&&!!window.HaikuChat");
  for (let last = -1, same = 0; same < 4; await page.waitForTimeout(400)) { const n = await page.evaluate('LIST.length'); same = n === last ? same + 1 : 0; last = n; }   // каталоги догружаются по одному
  await page.evaluate('MealBot.setOn(true);DB.days={};MealData.onRemote(function(){})'); const empty = await page.evaluate('JSON.stringify(DB)');

  const at = (t) => new Date(/[+Z]/.test(t.slice(10)) ? t : t + '+03:00'), clock = (t) => ctx.clock.setSystemTime(t);
  const text = (h) => String(h).replace(/<p class="mlHint">(?:Правила бота · без Haiku|Amurio · Haiku)[^<]*<\/p>/g, '').replace(/<button[^>]*>([\s\S]*?)<\/button>/gi, (m, s) => ` [${s.replace(/<[^>]+>/g, '')}] `).replace(/<\/(?:p|div|li|h\d|small|strong|b)>/gi, ' · ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\[\s*\]/g, ' ').replace(/(?:\s*·\s*)+/g, ' · ').replace(/\s+/g, ' ').trim();
  const diary = () => page.evaluate(() => Object.keys(DB.days).sort().flatMap((d) => (DB.days[d].items || []).map((i) => ({ d, t: i.t || '', n: (FOODS[i.fid] || {}).n || i.name || '?', q: i.q, u: i.u, g: i.g }))));
  const rows = [];
  for (const d of list) {
    const row = { id: d.id, steps: [], final: [] }; rows.push(row);
    try {
      let now = at(d.now ?? NOW); await clock(now);
      await page.evaluate((s) => { const o = JSON.parse(s); for (const k of Object.keys(DB)) delete DB[k]; Object.assign(DB, o); DB.days = {}; localStorage.removeItem('happy-meal-bot-combos'); rebuildLib(); HaikuChat.reset(); }, empty);
      for (const h of d.hist ?? []) { await clock(at(h.at)); await page.evaluate((say) => { curDate = todayISO(); MealBot.feed(newChat('meal'), { id: 'h', who: 'me', kind: 'text', text: say }); }, h.say); }   // прошлые дни пишут правила
      await clock(now); await page.evaluate(() => { curDate = todayISO(); CH.meal = newChat('meal'); D = CH.meal; });
      for (const m of d.msgs) {
        const o = typeof m === 'string' ? { say: m } : m; now = new Date(+now + (o.wait || .4) * 60e3); await clock(now); if (!o.say && !o.tap) continue;
        const from = calls.length, seen = await page.evaluate('D.msgs.length');
        if (o.tap) await page.evaluate((label) => [...document.querySelectorAll('button')].filter((b) => b.textContent.trim() === label && (b.dataset.haikuAsk || b.dataset.bot)).at(-1).click(), o.tap);
        else await page.evaluate((t) => { TA.value = t; sendText(); }, o.say);
        await ctx.clock.runFor(700); for (let i = 0; i < 1200 && await page.evaluate('D.busy+HaikuChat.looking()'); i++) { await page.waitForTimeout(25); await ctx.clock.runFor(opt('server') ? 25 : 40); }
        const bot = await page.evaluate((n) => D.msgs.slice(n).filter((x) => x.who === 'bot').map((x) => { const h = x.html || x.text || ''; try { return /data-(?:food-receipt|chat-foods|phrase-)/.test(h) && MealBot.renderGroups(D, h) || h; } catch { return h; } }), seen);
        row.steps.push({ say: o.say ?? `[${o.tap}]`, bot: bot.map(text), haiku: calls.slice(from) }); row.final = await diary();
        if (calls.slice(from).some((c) => !c.answer)) { row.waits = true; break; }
      }
    } catch (e) { row.error = String(e).slice(0, 300); }
  }
  await browser.close(); return { rows, queue };
}
if (process.env.CHAST) process.on('message', async (list) => { process.send(await part(list), () => process.exit(0)); }); else await main();
