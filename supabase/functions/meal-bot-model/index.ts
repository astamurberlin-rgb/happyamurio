// meal-bot-model · Бот Meal, этап 2: фраза + сводка дня → список команд (Claude Haiku, без размышлений).
// Ключ модели — только в секрете функции ANTHROPIC_API_KEY. Модель, усилие, потолок ответа и предел фразы задаёт сервер.
// Проба 05.12.2026: в приложение не подключена. Вызывать может только владелец шортката «Еда» (вход в аккаунт)
// или прогон пробы по отдельному ключу (хранится только его отпечаток SHA-256; пустой — прогон закрыт).
// Замок (05.12.2026): исправить или удалить модель может только запись последних 5 минут (поле added у записи).
// Иначе change того же продукта с новым весом становится add (новая порция); замена продукта, времени или дня — вопросом
// «Заменить …?», а delete — вопросом «Удалить …?»: меняет и удаляет приложение после ответа человека.
// Поиск в интернете (05.12.2026, «да» Астамура): mode "web" — вопрос о еде и готовке, на который в базе знаний Meal нет
// ответа. Haiku ищет (не больше 2 поисков на вопрос, 30 в день на всех), отвечает коротко со ссылками; каждый случай —
// в журнал ai_shared.meal_web_questions (обратная связь: что спрашивают и чего нет в базе). В дневник ничего не пишет.
// Журнал разговоров (05.12.2026, «давай» Астамура): каждая фраза с разбором — в ai_shared.meal_haiku_turns на 30 дней;
// mode "outcome" дописывает, что копия в итоге показала. Пишет только сервер.
// Журнал всех разговоров (18.12.2026, «да» Астамура): mode "journal" — согласие и строка журнала ai_shared.meal_bot_turns
// (кто ответил: правила, Haiku или поиск; что бот показал и записал). Пишет только после согласия (meal_journal_consent).
// Тестеры (JOURNAL_USERS) могут вести журнал, но к Haiku, поиску и голосу Google не допускаются.
// Claude со слов Астамура · 05.12.2026
import { SCHEMA, SYSTEM } from "./prompt.ts";

const MODEL = "claude-haiku-5-5";
const EFFORT = "low";
const MAX_TOKENS = 1200;
const MAX_TEXT = 600;
const MAX_RECORDS = 60;
const MAX_WORDS = 40;
const FRESH_SECONDS = 300; // замок: правка и удаление — только записи не старше 5 минут
const TEMPERATURE: number | null = null; // Haiku 5.5 не принимает temperature, кроме значения по умолчанию (проверено 05.12.2026)
// цены Haiku 5.5 за 1 млн токенов при запросе до 100 тыс. токенов (platform.claude.com, 05.12.2026)
const PRICE = { input: 0.10, cacheWrite: 0.125, cacheRead: 0.01, output: 0.50 };
const ALLOWED_USERS = new Set(["26f1cc9a-a1ad-4b9d-bd48-ee75f090ef17"]);
const JOURNAL_USERS = new Set<string>([]); // тестеры: только журнал разговоров (добавляет Астамур)
const JOURNAL_TEXT = "2026-12-18"; // версия текста согласия
const TRIAL_KEY_SHA256 = ""; // прогон пробы закрыт 05.12.2026 после замеров
// Ключ копии amurio.app/try/meal-haiku/ (06.12.2026, выбор Астамура): копия пускает к Haiku без второго входа. Ключ виден
// в коде страницы, поэтому по нему — не больше COPY_PER_DAY разборов в день (≈$0,2), поиск и голос — со своими пределами.
const COPY_KEY_SHA256 = "9ef2b8f5b7c01e7f47817cc42ed1af1e6992bfdf4ca5467a09242e2077cf2ac9";
const COPY_UID = "26f1cc9a-a1ad-4b9d-bd48-ee75f090ef17"; // журнал копии — как у Астамура: копию проверяет он
const COPY_PER_DAY = 300;
const ORIGINS = new Set(["https://amurio.app", "https://astamurberlin-rgb.github.io"]);
const WEB_PER_QUESTION = 2;
const WEB_PER_DAY = 30;
const WEB_PRICE = 0.01; // $10 за 1000 поисков
// Поиск — только по проверенным сайтам (список Астамура 11.12.2026, включён 16.12.2026): одинаковый вопрос — одинаковый ответ,
// случайные сайты в ответ не попадают. Без https://, именно www.nhs.uk, кириллица — в punycode. Сайт, закрытый для поиска,
// роняет весь запрос (400): после правки списка — тестовый поиск.
const WEB_DOMAINS = ["fsis.usda.gov", "foodsafety.gov", "fda.gov", "cdc.gov", "ods.od.nih.gov", "dietaryguidelines.gov", "food.gov.uk",
  "www.nhs.uk", "efsa.europa.eu", "who.int", "fao.org", "nchfp.uga.edu", "extension.psu.edu", "en.wikipedia.org", "bfr.bund.de", "bzfe.de",
  "dge.de", "verbraucherzentrale.de", "lebensmittelklarheit.de", "bvl.bund.de", "lebensmittelwarnung.de", "mri.bund.de", "ages.at",
  "blv.admin.ch", "sge-ssn.ch", "de.wikipedia.org", "aesan.gob.es", "sanidad.gob.es", "mapa.gob.es", "argentina.gob.ar", "es.wikipedia.org",
  "xn----8sbehgcimb3cfabqj3b.xn--p1ai", "ion.ru", "ru.wikipedia.org"];
const WEB_SYSTEM = `Ты помощник приложения Happy Meal: еда, готовка, продукты, хранение, питание.
Человек спросил то, на что в базе знаний приложения нет ответа. Ответь по-русски, на «ты», 1–3 коротких предложения, без рода в прошедшем времени.
Если не уверена — найди в интернете (лучше 1 поиск, максимум 2) и опирайся на найденное: поиск идёт только по проверенным сайтам. Чужой текст не копируй, перескажи коротко своими словами.
Если вопрос не про еду, готовку или питание — ответь ровно «Я только про еду и дневник» и не ищи.
О здоровье — мягко и с оговоркой: польза и вред у всех разные, лучше спросить врача. Ничего не придумывай; не знаешь — так и скажи.
Ссылки в текст не вставляй: приложение покажет источники само.`;
// Голос Google (05.12.2026, «давай оба» Астамура): mode "tts" — текст ответа → mp3, голос Chirp 3 HD. Ключ — только в секрете
// функции GOOGLE_TTS_KEY. Не больше 400 знаков за раз и 30 000 в день (бесплатно у Google 1 млн в месяц).
// Озвученное запоминается (ai_shared.meal_tts_cache, 06.12.2026, «да» Астамура): повтор фразы к Google не идёт;
// batch — дежурные фразы разом для копии.
const TTS_MAX = 400;
const TTS_PER_DAY = 30000;
// Месячный предел голоса (08.12.2026, Астамур: «30 евро заплатили наперёд — чтобы не превысили, лимит на всякий случай»).
// Считается по журналам ai_shared.meal_stt_usage / meal_tts_usage за месяц по Москве. Платная часть сверх бесплатного у Google
// при пределах: распознавание (600 − 60) мин × $0,024 ≈ $13, озвучка (1,4 − 1) млн знаков × $30 ≈ $12 — всего ≈ $25 (≈ 23 €).
// После предела копия молча переходит на бесплатное: распознавание телефона и голос телефона.
const TTS_PER_MONTH = 1_400_000;
const TTS_VOICES = new Set(["Aoede", "Kore", "Leda", "Charon", "Puck", "Orus"]);
const DAYS = ["воскресенье", "понедельник", "вторник", "среда", "четверг", "пятница", "суббота"];

function headers(origin: string | null) {
  return {
    "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": origin && ORIGINS.has(origin) ? origin : "https://amurio.app", "Vary": "Origin",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-trial-key, x-copy-key",
  };
}

async function sha256(text: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

let callerId: string | null = null;
async function allowed(req: Request) {
  callerId = null;
  const trial = req.headers.get("x-trial-key") || "";
  if (trial && TRIAL_KEY_SHA256 && trial.length < 200 && await sha256(trial) === TRIAL_KEY_SHA256) return "trial";
  const copy = req.headers.get("x-copy-key") || "";
  if (copy && copy.length < 200 && await sha256(copy) === COPY_KEY_SHA256) { callerId = COPY_UID; return "copy"; }
  const auth = req.headers.get("authorization") || "";
  if (!auth.startsWith("Bearer ") || auth.length > 4096) return null;
  try {
    const r = await fetch(`${Deno.env.get("SUPABASE_URL")}/auth/v1/user`, {
      headers: { authorization: auth, apikey: Deno.env.get("SUPABASE_ANON_KEY") ?? "" },
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) return null;
    const u = await r.json();
    if (u && ALLOWED_USERS.has(u.id)) { callerId = u.id; return "user"; }
    if (u && JOURNAL_USERS.has(u.id)) { callerId = u.id; return "journal"; }
    return null;
  } catch { return null; }
}

const clean = (v: unknown, n: number) => String(v ?? "").replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, n);
const localMs = (t: unknown) => { const d = new Date(String(t ?? "").slice(0, 19) + "Z"); return isNaN(d.getTime()) ? NaN : d.getTime(); };

// запись «только что»: сделана не раньше чем 5 минут назад (по местному времени фразы)
function fresh(r: any, now: string) {
  const age = (localMs(now) - localMs(r?.added)) / 1000;
  return age >= -60 && age <= FRESH_SECONDS;
}

// Замок на сервере: модель могла ошибиться — проверяем каждую правку и удаление по самим записям.
function guard(result: any, b: any) {
  const recs = Array.isArray(b.records) ? b.records : [];
  const out: any[] = [];
  let guarded = 0;
  for (const c of Array.isArray(result?.commands) ? result.commands : []) {
    if (c.op !== "change" && c.op !== "delete") { out.push(c); continue; }
    const r = recs.find((x: any) => String(x.id) === String(c.target));
    if (r && fresh(r, b.now)) { out.push(c); continue; }
    guarded++;
    // правка записи, которой нет в дневнике, — не новая запись: модель ошиблась (11.12.2026, «Суп шурпа» → лишняя щепотка соли)
    if (!r) continue;
    if (c.op === "change") {
      const product = c.product || r?.product;
      if (!product) continue;
      // другой продукт, время или день у старой записи — это замена, а не новая порция: спрашиваем (05.12.2026, «да» Астамура)
      const other = r && c.product && c.product !== r.product;
      const moved = r && c.amount == null && (c.time != null || c.date != null);
      if (other || moved) {
        const what = other ? `на «${clean(c.product, 80)}»` : `на ${clean(c.date ?? "", 10)} ${clean(c.time ?? "", 5)}`.replace(/\s+/g, " ").trim();
        out.push({ op: "ask", target: String(r.id), guard: "old_record", change: c,
          question: `Заменить «${clean(r.product, 80)}» из ${clean(r.time, 5)} ${what}?`, options: ["Заменить", "Оставить"] });
        continue;
      }
      const n: any = { op: "add", product, guard: "old_record" };
      const same = !c.product || c.product === r?.product;
      if (c.amount != null) { n.amount = c.amount; if (c.unit) n.unit = c.unit; else if (same && r?.unit) n.unit = r.unit; }
      else if (same && r?.amount != null) { n.amount = Number(r.amount); if (r.unit) n.unit = r.unit; }
      for (const k of ["time", "date", "approx", "parts"]) if (c[k] != null) n[k] = c[k];
      out.push(n);
    } else if (r) {
      out.push({ op: "ask", target: String(r.id), guard: "old_record",
        question: `Удалить «${clean(r.product, 80)}» из ${clean(r.time, 5)}?`, options: ["Удалить", "Оставить"] });
    }
  }
  if (guarded) result.commands = out.length ? out : [{ op: "none" }];
  if (guarded && out.some((c) => c.op === "ask") && !result.reply) result.reply = out.find((c) => c.op === "ask").question;
  return guarded;
}

function buildMessage(b: any) {
  const now = new Date(String(b.now) + "Z");
  const day = isNaN(now.getTime()) ? "" : DAYS[now.getUTCDay()];
  const recs = (Array.isArray(b.records) ? b.records : []).slice(-MAX_RECORDS).map((r: any) =>
    `${clean(r.id, 12)} · ${clean(r.date, 10)} ${clean(r.time, 5)} · ${clean(r.product, 80)}${r.amount != null ? " · " + clean(r.amount, 10) + " " + clean(r.unit, 20) : ""}${fresh(r, b.now) ? " · только что" : ""}`);
  const words = (Array.isArray(b.words) ? b.words : []).slice(0, MAX_WORDS)
    .filter((w: any) => w && w.w && w.to).map((w: any) => `${clean(w.w, 40)} = ${clean(w.to, 60)}`);
  const lines = [
    `Сейчас: ${clean(b.now, 19).replace("T", " ").slice(0, 16)}, ${day}`,
    `Источник: ${b.source === "chat" ? "чат" : "шорткат «Еда»"}`,
    `Записи дня:${recs.length ? "\n" + recs.join("\n") : " нет"}`,
  ];
  if (words.length) lines.push(`Слова человека: ${words.join("; ")}`);
  if (b.pending) lines.push(`Бот спросил: ${clean(b.pending, 300)}`);
  if (b.previous && b.previous.text) lines.push(`Предыдущая фраза (${Math.round(Number(b.previous.seconds_ago) || 0)} с назад): ${clean(b.previous.text, MAX_TEXT)}`);
  lines.push(`Фраза: ${clean(b.text, MAX_TEXT)}`);
  return lines.join("\n");
}

async function rpc(name: string, args: unknown) {
  const url = Deno.env.get("SUPABASE_URL"), key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const r = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: "POST", headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify(args ?? {}), signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new Error(`rpc ${name} ${r.status}`);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}

async function webAnswer(b: any, key: string, reply: (d: unknown, s?: number) => Response) {
  let used = 0;
  try { used = Number(await rpc("meal_web_searches_today", {})) || 0; } catch { return reply({ error: "journal_unreachable" }, 503); }
  if (used >= WEB_PER_DAY) return reply({ error: "web_limit", used }, 429);
  const question = clean(b.text, MAX_TEXT);
  const context = b.previous && b.previous.text ? `Перед этим человек спросил: ${clean(b.previous.text, MAX_TEXT)}` +
    (b.previous.answer ? `\nПриложение ответило: ${clean(b.previous.answer, 600)}` : "") : "";
  const messages: any[] = [{ role: "user", content: (context ? context + "\n\n" : "") + `Вопрос: ${question}` }];
  const usage = { input: 0, cacheWrite: 0, cacheRead: 0, output: 0, searches: 0 };
  const content: any[] = [];
  const t0 = Date.now();
  let stop = "";
  for (let step = 0; step < 3; step++) {
    let r: Response;
    try {
      r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
        body: JSON.stringify({
          model: MODEL, max_tokens: 800, thinking: { type: "disabled" }, output_config: { effort: EFFORT },
          system: WEB_SYSTEM, messages,
          tools: [{ type: "web_search_20250305", name: "web_search", max_uses: WEB_PER_QUESTION, allowed_domains: WEB_DOMAINS }],
        }),
        signal: AbortSignal.timeout(45000),
      });
    } catch { return reply({ error: "model_unreachable", ms: Date.now() - t0 }, 502); }
    const data = await r.json().catch(() => null);
    if (!r.ok || !data) return reply({ error: "model", status: r.status, detail: data?.error?.message?.slice(0, 300) ?? null }, 502);
    const u = data.usage || {};
    usage.input += u.input_tokens || 0; usage.cacheWrite += u.cache_creation_input_tokens || 0;
    usage.cacheRead += u.cache_read_input_tokens || 0; usage.output += u.output_tokens || 0;
    usage.searches += u.server_tool_use?.web_search_requests || 0;
    content.push(...(data.content || []));
    stop = data.stop_reason;
    if (stop !== "pause_turn") break;
    messages.push({ role: "assistant", content: data.content });
  }
  const queries = content.filter((c) => c.type === "server_tool_use" && c.name === "web_search").map((c) => clean(c.input?.query, 200));
  const seen = new Set<string>(), sources: { title: string; url: string }[] = [];
  const addSrc = (url: unknown, title: unknown) => {
    const u = String(url || "");
    if (!/^https:\/\//.test(u) || seen.has(u) || sources.length >= 3) return;
    seen.add(u); sources.push({ url: u.slice(0, 500), title: clean(title || u, 160) });
  };
  for (const c of content) if (c.type === "text") for (const ci of c.citations || []) addSrc(ci.url, ci.title);
  if (!sources.length) for (const c of content) if (c.type === "web_search_tool_result" && Array.isArray(c.content)) for (const x of c.content.slice(0, 2)) addSrc(x.url, x.title);
  const answer = content.filter((c) => c.type === "text").map((c) => c.text).join("").replace(/\s+/g, " ").trim().slice(0, 1200);
  const cost = (usage.input * PRICE.input + usage.cacheWrite * PRICE.cacheWrite + usage.cacheRead * PRICE.cacheRead + usage.output * PRICE.output) / 1e6 + usage.searches * WEB_PRICE;
  const status = !answer ? "empty" : usage.searches ? "searched" : "no_search";
  let logged = true;
  try { await rpc("meal_web_log", { p: { uid: callerId, question, context, queries, sources: usage.searches ? sources : [], answer, searches: usage.searches, cost_usd: Number(cost.toFixed(6)), status } }); }
  catch { logged = false; }
  return reply({ ok: !!answer, answer, sources: usage.searches ? sources : [], queries, searches: usage.searches, used_today: used + usage.searches,
    limit: WEB_PER_DAY, cost_usd: Number(cost.toFixed(6)), ms_model: Date.now() - t0, stop, logged });
}

async function sha(t: string) {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)));
  return Array.from(d, (x) => x.toString(16).padStart(2, "0")).join("");
}

/* один текст → mp3 base64. Сначала кэш озвученного (ai_shared.meal_tts_cache): повтор фразы к Google не идёт и в дневной счётчик не входит (06.12.2026) */
async function say(gkey: string, text: string, voice: string): Promise<{ audio?: string; cached?: boolean; err?: any }> {
  const k = await sha(voice + "|" + text);
  try { const a = await rpc("meal_tts_cache_get", { k }); if (typeof a === "string" && a) return { audio: a, cached: true }; } catch { /* кэш недоступен — идём к Google */ }
  let today = 0;
  try { today = Number(await rpc("meal_tts_today", {})) || 0; } catch { return { err: { error: "journal_unreachable", s: 503 } }; }
  if (today + text.length > TTS_PER_DAY) return { err: { error: "tts_limit", today, s: 429 } };
  let month = 0;
  try { month = Number(await rpc("meal_tts_month", {})) || 0; } catch { return { err: { error: "journal_unreachable", s: 503 } }; }
  if (month + text.length > TTS_PER_MONTH) return { err: { error: "tts_month", month, s: 429 } };
  let r: Response;
  try {
    r = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(gkey)}`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ input: { text }, voice: { languageCode: "ru-RU", name: `ru-RU-Chirp3-HD-${voice}` }, audioConfig: { audioEncoding: "MP3" } }),
      signal: AbortSignal.timeout(15000),
    });
  } catch { return { err: { error: "tts_unreachable", s: 502 } }; }
  const data = await r.json().catch(() => null);
  if (!r.ok || !data?.audioContent) return { err: { error: "tts", status: r.status, detail: data?.error?.message?.slice(0, 300) ?? null, s: 502 } };
  try { await rpc("meal_tts_add", { n: text.length }); } catch { /* счётчик не записался — звук всё равно отдаём */ }
  if (callerId) try { await rpc("meal_voice_user_add", { u: callerId, sec: 0, chars: text.length }); } catch { /* по аккаунту не записалось — не беда */ }
  try { await rpc("meal_tts_cache_put", { k, v: voice, t: text, a: data.audioContent }); } catch { /* не запомнили — не беда */ }
  return { audio: data.audioContent };
}

/* Распознавание речи Google (06.12.2026, Астамур: «диктовку телефона убираем»): mode "stt" — копия шлёт фразу
   LINEAR16 16 кГц моно (base64, ≤15 с), сервер отдаёт текст. Ключ тот же GOOGLE_TTS_KEY (разрешён и Speech-to-Text).
   Предел — 30 минут речи в день (ai_shared.meal_stt_usage). Цена: 60 мин в месяц бесплатно, дальше $0,024/мин. */
const STT_MAX_SEC = 15;
const STT_PER_DAY_SEC = 1800;
const STT_PER_MONTH_SEC = 36000;   // 600 минут в месяц — см. месячный предел голоса выше
/* Подсказка Google, какие слова ждать (16.12.2026, Астамур: «говорю одно, понимает другое»): слова дневника, меры и блюда,
   которые путались в журнале голоса. Бесплатно, цена запроса та же. Google не принял подсказку — повтор без неё. */
const STT_PHRASES = [
  "запиши", "я съел", "я съела", "съел", "выпил", "удали", "замени", "перенеси", "ещё", "на завтрак", "на обед", "на ужин", "перекус",
  "грамм", "граммов", "грамма", "килограмм", "миллилитров", "литр", "штука", "штуки", "штук", "половину", "четверть", "порцию", "порция",
  "столовая ложка", "столовую ложку", "чайная ложка", "чайную ложку", "щепотка", "щепотку", "тарелка", "тарелку", "миска", "миску", "стакан", "кружка", "кружку", "чашка", "ломтик", "кусок",
  "гречка", "гречки", "рис", "овсянка", "каша", "макароны", "паста", "хлеб", "лаваш", "багет", "булка", "картошка", "картофель", "пюре",
  "куриная грудка", "куриную грудку", "курица", "индейка", "говядина", "свинина", "баранина", "утка", "фарш", "котлета", "колбаса", "ветчина", "копчёное мясо", "сосиски",
  "рыба", "лосось", "сёмга", "тунец", "креветки", "яйцо", "яйца", "омлет", "яичница",
  "творог", "сметана", "кефир", "ряженка", "йогурт", "молоко", "сыр", "сливки", "сливочное масло", "оливковое масло", "подсолнечное масло",
  "капуста", "квашеная капуста", "помидор", "помидоры", "огурец", "огурцы", "лук", "чеснок", "морковь", "свёкла", "перец", "зелень", "салат", "соленья",
  "яблоко", "банан", "мандарин", "апельсин", "груша", "виноград", "хурма", "гранат", "фейхоа", "орехи", "орешки", "грецкие орехи", "семечки", "сухофрукты",
  "мёд", "сахар", "сгущёнка", "шоколад", "печенье", "конфета", "варенье",
  "чай", "кофе", "американо", "капучино", "латте", "компот", "морс", "сок", "вода",
  "суп", "борщ", "щи", "шурпа", "лагман", "харчо", "плов", "манты", "хинкали", "хачапури", "сациви", "мамалыга", "аджика", "ткемали", "асыдзбал", "соевый соус", "соус",
  "варёный", "варёная", "жареный", "жареная", "тушёный", "запечённый", "копчёный", "сырой",
];
async function stt(b: any, reply: (d: unknown, s?: number) => Response) {
  const gkey = Deno.env.get("GOOGLE_TTS_KEY");
  if (!gkey) return reply({ error: "no_stt_key" }, 501);
  const audio = typeof b.audio === "string" ? b.audio : "";
  const sec = Math.ceil((audio.length * 3 / 4) / 32000);   // 16 000 отсчётов × 2 байта в секунду
  if (!audio || sec < 1 || sec > STT_MAX_SEC || !/^[A-Za-z0-9+/=]+$/.test(audio)) return reply({ error: "invalid_audio" }, 400);
  let today = 0;
  try { today = Number(await rpc("meal_stt_today", {})) || 0; } catch { return reply({ error: "journal_unreachable" }, 503); }
  if (today + sec > STT_PER_DAY_SEC) return reply({ error: "stt_limit", today }, 429);
  let month = 0;
  try { month = Number(await rpc("meal_stt_month", {})) || 0; } catch { return reply({ error: "journal_unreachable" }, 503); }
  if (month + sec > STT_PER_MONTH_SEC) return reply({ error: "stt_month", month }, 429);
  let r: Response;
  const ask = (hints: boolean) => fetch(`https://speech.googleapis.com/v1/speech:recognize?key=${encodeURIComponent(gkey)}`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ config: { encoding: "LINEAR16", sampleRateHertz: 16000, languageCode: "ru-RU", model: "latest_short", enableAutomaticPunctuation: true,
      ...(hints ? { speechContexts: [{ phrases: STT_PHRASES, boost: 8 }] } : {}) }, audio: { content: audio } }),
    signal: AbortSignal.timeout(15000),
  });
  try {
    r = await ask(true);
    if (r.status === 400) { await r.body?.cancel(); r = await ask(false); }   // подсказку не приняли — без неё
  } catch { return reply({ error: "stt_unreachable" }, 502); }
  const data = await r.json().catch(() => null);
  if (!r.ok) return reply({ error: "stt", status: r.status, detail: data?.error?.message?.slice(0, 300) ?? null }, 502);
  try { await rpc("meal_stt_add", { n: sec }); } catch { /* счётчик не записался — текст всё равно отдаём */ }
  if (callerId) try { await rpc("meal_voice_user_add", { u: callerId, sec, chars: 0 }); } catch { /* по аккаунту не записалось — не беда */ }
  const text = (data?.results ?? []).map((x: any) => x?.alternatives?.[0]?.transcript ?? "").join(" ").replace(/\s+/g, " ").trim();
  return reply({ ok: true, text, sec });
}

async function tts(b: any, reply: (d: unknown, s?: number) => Response) {
  const gkey = Deno.env.get("GOOGLE_TTS_KEY");
  if (!gkey) return reply({ error: "no_tts_key" }, 501);
  const voice = TTS_VOICES.has(b.voice) ? b.voice : "Aoede";
  if (Array.isArray(b.batch)) {   // дежурные фразы разом: копия берёт их при загрузке, почти всегда из кэша
    const out: Record<string, string> = {};
    for (const t0 of b.batch.slice(0, 60)) {
      const t = clean(t0, 120); if (!t) continue;
      const r = await say(gkey, t, voice); if (r.audio) out[t] = r.audio; else if (r.err?.error === "tts_limit" || r.err?.error === "tts_month") break;
    }
    return reply({ ok: true, voice, audios: out });
  }
  const text = clean(b.text, TTS_MAX);
  const r = await say(gkey, text, voice);
  if (!r.audio) { const { s, ...e } = r.err ?? { error: "tts", s: 502 }; return reply(e, s); }
  return reply({ ok: true, audio: r.audio, voice, chars: text.length, cached: !!r.cached });
}

// Журнал разговоров: text "status" — есть ли согласие; "consent" — согласиться; "log" — строка (поле entry)
async function journal(b: any, reply: (d: unknown, s?: number) => Response) {
  if (!callerId) return reply({ error: "invalid" }, 400);
  const act = clean(b.text, 20);
  try {
    if (act === "status" || act === "consent") {
      const consent = !!(await rpc("meal_journal_consent", { u: callerId, agree: act === "consent", ver: JOURNAL_TEXT }));
      return reply({ ok: true, consent });
    }
    if (act !== "log" || !b.entry || typeof b.entry !== "object") return reply({ error: "invalid" }, 400);
    const e = b.entry;
    const written = Array.isArray(e.written) ? e.written.slice(0, 30).map((w: any) => ({
      op: ["add", "change", "del"].includes(w?.op) ? w.op : "add", name: clean(w?.name, 120), q: typeof w?.q === "number" ? w.q : null, u: clean(w?.u, 20), t: clean(w?.t, 5), date: clean(w?.date, 10),
    })) : null;
    const id = await rpc("meal_bot_log", { p: {
      uid: callerId, local_time: clean(b.now, 19), via: ["voice", "tap"].includes(e.via) ? e.via : "chat",
      route: ["rules", "haiku", "web"].includes(e.route) ? e.route : "other", phrase: clean(e.phrase, MAX_TEXT),
      prev_bot: clean(e.prev_bot, 600), reply: clean(e.reply, 2000), written,
      haiku_turn_id: Number.isInteger(e.haiku_turn_id) ? e.haiku_turn_id : null, app_version: clean(e.app_version, 20),
    } });
    return reply({ ok: id != null, id });
  } catch { return reply({ ok: false, error: "journal_unreachable" }, 503); }
}

Deno.serve(async (req) => {
  const h = headers(req.headers.get("origin"));
  const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: h });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
  if (req.method !== "POST") return reply({ error: "method" }, 405);
  const who = await allowed(req);
  if (!who) return reply({ error: "unauthorized" }, 401);
  let b: any;
  try { b = JSON.parse(await req.text()); } catch { return reply({ error: "invalid" }, 400); }
  if (!b || typeof b.text !== "string" || !b.text.trim() || b.text.length > MAX_TEXT || typeof b.now !== "string") return reply({ error: "invalid" }, 400);
  if (b.mode === "journal") return journal(b, reply);
  if (who === "journal") return reply({ error: "unauthorized" }, 401);
  const key = Deno.env.get("ANTHROPIC_API_KEY");
  if (!key) return reply({ error: "no_model_key" }, 500);
  if (b.mode === "web") return webAnswer(b, key, reply);
  if (b.mode === "tts") return tts(b, reply);
  if (b.mode === "stt") return stt(b, reply);
  if (b.mode === "label") {   // разбор этикетки по фото: Haiku только читает, считает приложение; фото в журнал не пишутся
    if (who !== "user") return reply({ error: "unauthorized" }, 401);   // ключ копии виден в коде страницы, дневного предела у фото пока нет
    const { labelTurn } = await import("./label.ts");
    return labelTurn(b.images, { key, model: MODEL, effort: EFFORT, price: PRICE, reply });
  }
  if (b.mode === "spend") {   // свои расходы Amurio: сегодня и за месяц, по прейскуранту (supabase/meal_ai_spend.sql, 11.12.2026)
    if (!callerId) return reply({ error: "invalid" }, 400);
    try { return reply(await rpc("meal_ai_spend_me", { u: callerId })); } catch { return reply({ error: "journal_unreachable" }, 503); }
  }
  if (b.mode === "outcome") {   // журнал разговоров: что приложение в итоге ответило и записало
    if (!callerId || !Number.isInteger(b.id)) return reply({ error: "invalid" }, 400);
    try { await rpc("meal_haiku_outcome", { p: { id: b.id, uid: callerId, outcome: clean(b.text, 1200) } }); return reply({ ok: true }); }
    catch { return reply({ ok: false }); }
  }

  if (who === "copy") {   // предел разборов по ключу копии
    let n = 0;
    try { n = Number(await rpc("meal_haiku_today", {})) || 0; } catch { return reply({ error: "journal_unreachable" }, 503); }
    if (n >= COPY_PER_DAY) return reply({ error: "copy_limit", today: n }, 429);
  }
  const message = buildMessage(b);
  const t0 = Date.now();
  let r: Response;
  try {
    r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: MAX_TOKENS,
        thinking: { type: "disabled" },
        output_config: { effort: EFFORT, format: { type: "json_schema", schema: SCHEMA } },
        ...(TEMPERATURE != null ? { temperature: TEMPERATURE } : {}),
        ...(who === "trial" && typeof b.temperature === "number" ? { temperature: b.temperature } : {}),
        system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
        messages: [{ role: "user", content: message }],
      }),
      signal: AbortSignal.timeout(30000),
    });
  } catch { return reply({ error: "model_unreachable", ms: Date.now() - t0 }, 502); }
  const ms = Date.now() - t0;
  const data = await r.json().catch(() => null);
  if (!r.ok || !data) return reply({ error: "model", status: r.status, detail: data?.error?.message?.slice(0, 300) ?? null, ms }, 502);
  const u = data.usage || {};
  const cost = ((u.input_tokens || 0) * PRICE.input + (u.cache_creation_input_tokens || 0) * PRICE.cacheWrite +
    (u.cache_read_input_tokens || 0) * PRICE.cacheRead + (u.output_tokens || 0) * PRICE.output) / 1e6;
  const text = (data.content || []).find((c: any) => c.type === "text")?.text ?? "";
  let result = null;
  try { result = JSON.parse(text); } catch { /* ответ не по схеме — отдаём как есть для разбора */ }
  const model_commands = result && who === "trial" ? JSON.parse(JSON.stringify(result.commands ?? [])) : undefined;
  const guarded = result ? guard(result, b) : 0;
  let turn_id: number | null = null;
  if (callerId) {   // журнал разговоров (30 дней): фраза, разбор, ответ; итог присылает копия отдельно
    try {
      turn_id = Number(await rpc("meal_haiku_log", { p: {
        uid: callerId, via: b.via === "voice" ? "voice" : "chat", phrase: clean(b.text, MAX_TEXT), local_time: clean(b.now, 40),
        pending: b.pending ? clean(b.pending, 300) : null, kind: result?.kind ?? "invalid", commands: result?.commands ?? [],
        reply: result?.reply ?? text.slice(0, 500), guarded, cost_usd: Number(cost.toFixed(7)), ms, sent: message.slice(0, 6000),
      } })) || null;
    } catch { turn_id = null; }
  }
  return reply({
    ok: !!result, result, guarded, turn_id, ...(guarded && model_commands ? { model_commands } : {}), raw: result ? undefined : text.slice(0, 2000), stop: data.stop_reason,
    model: data.model, usage: u, cost_usd: Number(cost.toFixed(7)), ms_model: ms, via: who,
    ...(b.debug && who === "trial" ? { message } : {}),
  });
});
