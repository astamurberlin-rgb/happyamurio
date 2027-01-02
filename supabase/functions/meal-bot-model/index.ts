// meal-bot-model · Бот Meal, этап 2: фраза + сводка дня → список команд (по умолчанию Claude Haiku с минимальным размышлением).
// Модель для разбора фраз выбирает секрет функции BOT_MODEL (переходник models.ts, 21.12.2026): haiku, luna, deepseek,
// gemini-lite; пусто — haiku. Ключ каждой фирмы — только в её секрете функции. Потолок ответа и предел фразы задаёт сервер.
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
// Скилл «быстрая запись» (23.12.2026): модель видит несколько прошлых сообщений (talk), прошлые записи тех же продуктов (past) и то,
// что правила приложения только что записали (wrote): тогда она не разбирает фразу заново, а проверяет готовые записи по смыслу.
// Записи в запросе пронумерованы 1, 2, 3…, номера дневника подставляет сервер. До этого модель видела номер, обрезанный до 12 знаков,
// и замок не находил запись ни для одной правки: исправить или удалить через Haiku было нельзя.
// Claude со слов Астамура · 05.12.2026
import { helpKind, SCHEMA, SYSTEM } from "./prompt.ts";
import { askModel, costUsd, MODELS, pickModel } from "./models.ts";
import { KNOW_SCHEMA, knowInput, knowPath, knowResult, knowWhy, scrub } from "./know.ts";
import { type Second, SECOND_SCHEMA, secondInput, secondResult } from "./second.ts";

const WEB_MODEL = MODELS.haiku; // поиск по нашему списку сайтов — только у Claude
const KNOW_MODEL = MODELS.haiku; // инструкция know.ts проверена только на Haiku
// Вопрос к базе — выбор из сотен карточек. На low Haiku часто решала сразу и ошиблась в 15 % (сервер, 24.12.2026, прежняя форма ответа).
// Нужен ли medium новой форме, покажет прогон на сервере: у помощников low и medium дали поровну (25.12.2026)
type Effort = "low" | "medium" | "high";
const KNOW_EFFORT: Effort = "medium";
const SECOND_EFFORT: Effort = "low"; // второй слой Day и Sport: ответ ждут в чате; сравнение с medium — bot-libraries/skills/vtoroy-sloy/README.md
const MAX_TOKENS = 4000; // вместе с размышлением: с прежними 1200 ответ мог бы оборваться
const MAX_TEXT = 600;
const MAX_RECORDS = 60;
const MAX_WORDS = 40;
const MAX_TALK = 6;    // сообщений разговора в запросе
const MAX_PAST = 5;    // прошлых записей того же продукта
const FRESH_SECONDS = 300; // замок: правка и удаление — только записи не старше 5 минут
const TEMPERATURE: number | null = null; // Haiku 5.5 не принимает temperature, кроме значения по умолчанию (проверено 05.12.2026)
const ALLOWED_USERS = new Set(["26f1cc9a-a1ad-4b9d-bd48-ee75f090ef17"]);
const JOURNAL_USERS = new Set<string>([]); // тестеры: только журнал разговоров (добавляет Астамур)
const JOURNAL_TEXT = "2026-12-18"; // версия текста согласия
const TRIAL_KEY_SHA256 = "71f57cf3747f148d2db594add9d5d3b3168d6a4615e6ca472cd45c40fd412037"; // временный пропуск для прогона 02.01.2027, закроется следующим изменением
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
const WEB_SYSTEM = `Ты Amurio, помощник трёх дневников: еда и вода, сон и самочувствие, тренировки. Человек спросил то, чего нет в базе знаний приложения.
Найди ответ в интернете (лучше 1 поиск, максимум 2): поиск идёт только по проверенным сайтам. Ответь по-русски, на «ты», 1–3 коротких предложения, без рода в прошедшем времени. Чужой текст не копируй, перескажи коротко своими словами.
Числа и выводы о пользе и вреде бери только из найденного. Не нашлось — так и скажи, ничего не придумывай.
Диагнозов не ставь, о симптомах не расспрашивай: с болезнью, лекарством или дозой — к врачу.
Тон спокойный и мягкий. Совет — в общих чертах: «обычно помогает…», «обычно советуют…», а не «тебе нужно» и не приказ. Не пугай: тяжёлых болезней и страшных исходов не перечисляй. Прямо говори только об опасном: опасно уже сейчас — начни с «Звони в скорую»; признак, при котором её вызывают, назови одной фразой и только если он близок к тому, что описал человек. Телефонов из найденного не пиши: они чужой страны.
Вопрос не про еду, сон, самочувствие, привычки, вес и тренировки — ответь ровно «Я отвечаю про еду, сон, самочувствие и тренировки» и не ищи.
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

const records = (b: any): any[] => (Array.isArray(b.records) ? b.records : []).slice(-MAX_RECORDS);

// Модель называет запись её номером в запросе — возвращаем настоящий id. Нет такого номера — правки нет.
function targets(result: any, b: any) {
  const recs = records(b);
  for (const c of Array.isArray(result?.commands) ? result.commands : []) {
    if (c.op !== "change" && c.op !== "delete") continue;
    const r = recs[Number(/\d+/.exec(String(c.target ?? ""))?.[0]) - 1];
    c.target = r ? String(r.id) : "";
  }
}

// Страница прежнего выпуска сорта отдельно не знает (и разговор, talk, не присылает): ей сорт — словом в названии, как раньше.
function plainSort(result: any) {
  for (const c of Array.isArray(result?.commands) ? result.commands : []) {
    if (c.sort) c.product = [c.product, c.sort].filter(Boolean).join(" ");
    delete c.sort;
  }
}

// Замок на сервере: модель могла ошибиться — проверяем каждую правку и удаление по самим записям.
function guard(result: any, b: any) {
  const recs = records(b);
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
      const kind = c.sort ? `${c.product || r.product} ${c.sort}` : c.product;
      const other = r && kind && kind !== r.product;
      const moved = r && c.amount == null && (c.time != null || c.date != null);
      // «гречки было 150» через десять минут — правка, а не ещё одна порция: тоже спрашиваем (23.12.2026)
      const weight = c.amount != null && result.meaning === "поправка";
      if (other || moved || weight) {
        const what = other ? `на «${clean(kind, 80)}»` : weight ? `на ${clean(c.amount, 10)} ${clean(c.unit ?? r.unit, 20)}`
          : `на ${clean(c.date ?? "", 10)} ${clean(c.time ?? "", 5)}`.replace(/\s+/g, " ").trim();
        out.push({ op: "ask", target: String(r.id), guard: "old_record", change: c,
          question: `Заменить «${clean(r.product, 80)}» из ${clean(r.time, 5)} ${what}?`, options: ["Заменить", "Оставить"] });
        continue;
      }
      const n: any = { op: "add", product, guard: "old_record" };
      const same = !c.product || c.product === r?.product;
      if (c.amount != null) { n.amount = c.amount; if (c.unit) n.unit = c.unit; else if (same && r?.unit) n.unit = r.unit; }
      else if (same && r?.amount != null) { n.amount = Number(r.amount); if (r.unit) n.unit = r.unit; }
      for (const k of ["time", "date", "approx", "parts", "sort"]) if (c[k] != null) n[k] = c[k];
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
  const all = records(b);
  const amount = (r: any) => r.amount != null ? " · " + clean(r.amount, 10) + " " + clean(r.unit, 20) : "";
  const recs = all.map((r: any, i: number) =>
    `${i + 1} · ${clean(r.date, 10)} ${clean(r.time, 5)} · ${clean(r.product, 80)}${amount(r)}${fresh(r, b.now) ? " · только что" : ""}`);
  const list = (v: unknown, n: number): any[] => (Array.isArray(v) ? v : []).filter((x: any) => x && typeof x === "object").slice(-n);
  const past = list(b.past, MAX_PAST).map((r: any) => `- ${clean(r.date, 10)} · ${clean(r.product, 80)}${amount(r)}`);
  const talk = list(b.talk, MAX_TALK).map((x: any) => `- ${Math.max(0, Math.round(Number(x.min) || 0))} мин назад, ${x.me ? "человек" : "ты"}: ${clean(x.text, 160)}`);
  const words = (Array.isArray(b.words) ? b.words : []).slice(0, MAX_WORDS)
    .filter((w: any) => w && w.w && w.to).map((w: any) => `${clean(w.w, 40)} = ${clean(w.to, 60)}`);
  const lines = [
    `Сейчас: ${clean(b.now, 19).replace("T", " ").slice(0, 16)}, ${day}`,
    ...(b.source === "chat" ? [] : ["Источник: шорткат «Еда», всё уже съедено"]),
    `Записи дня:${recs.length ? "\n" + recs.join("\n") : " нет"}`,
  ];
  if (past.length) lines.push("Раньше:", ...past);
  if (talk.length) lines.push("Разговор:", ...talk);
  if (words.length) lines.push(`Слова человека: ${words.join("; ")}`);
  if (b.pending) lines.push(`Бот спросил: ${clean(b.pending, 300)}`);
  if (!talk.length && b.previous && b.previous.text) lines.push(`Предыдущая фраза (${Math.round(Number(b.previous.seconds_ago) || 0)} с назад): ${clean(b.previous.text, MAX_TEXT)}`);
  lines.push(`Фраза: ${clean(b.text, MAX_TEXT)}`);
  const wrote = (Array.isArray(b.wrote) ? b.wrote : []).map((id: unknown) => all.findIndex((r: any) => String(r.id) === String(id)) + 1).filter((n: number) => n > 0);
  if (wrote.length) lines.push(`Правила уже записали: ${wrote.join(", ")}`);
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

// Журнал пробелов (supabase/amurio_gaps.sql): вопрос без аккаунта и личных подробностей. Не записалось — ответу это не мешает.
// Haiku не пересказал вопрос — слова человека в журнал не кладём.
const NOT_TOLD = "(вопрос не пересказан)";
async function gapAdd(p: { app?: string; base: unknown; question: string; why: string; way: string; found?: string }): Promise<number | null> {
  if (!callerId) return null;   // прогон пачкой (x-trial-key) — проверочные фразы, а не вопросы людей
  try { return Number(await rpc("amurio_gap_add", { p: { app: "meal", ...p, base: clean(p.base, 40) } })) || null; } catch { return null; }
}

// Вопрос к базе знаний: Haiku решает, чем ответить (know.ts), показывает ответ телефон.
async function knowAnswer(b: any, reply: (d: unknown, s?: number) => Response, effort: Effort = KNOW_EFFORT) {
  const q = knowInput(b);
  if (!q) return reply({ error: "invalid" }, 400);
  const key = Deno.env.get(KNOW_MODEL.keyEnv);
  if (!key) return reply({ error: "no_model_key", model: KNOW_MODEL.id }, 500);
  const a = await askModel(KNOW_MODEL, key, { system: q.system, message: q.message, schema: KNOW_SCHEMA, maxTokens: MAX_TOKENS, effort, timeoutMs: 12000 });
  if (!a.ok) return reply({ error: a.error, status: a.status, detail: a.detail ?? null, ms: a.ms }, 502);
  const cost = Number(costUsd(KNOW_MODEL, a.usage).toFixed(7));
  let result: ReturnType<typeof knowResult> = null;
  try { result = knowResult(knowPath(JSON.parse(a.text), !!b.rule), q.titles.length); } catch { /* не JSON — телефон ответит как без Haiku */ }
  let turn_id: number | null = null;
  const alarm = result?.do === "help";   // тревожная фраза: в журнал идёт только счёт, ни слов человека, ни вида беды (решение 21.12.2026)
  if (callerId) {   // общий журнал разборов: отсюда считаются дневной предел и расход
    try {
      turn_id = Number(await rpc("meal_haiku_log", { p: {
        uid: callerId, via: b.via === "voice" ? "voice" : "chat", phrase: alarm ? "(тревожная фраза)" : clean(b.text, MAX_TEXT), local_time: clean(b.now, 40), pending: null,
        kind: "know", commands: alarm ? [{ do: "help" }] : result ? [result] : [], reply: alarm ? "" : result?.do === "card" ? q.titles[result.card - 1] : result?.text || a.text.slice(0, 500),
        guarded: 0, cost_usd: cost, ms: a.ms, sent: alarm ? "" : q.message.slice(0, 6000),
      } })) || null;
    } catch { turn_id = null; }
  }
  const gap_id = result && !["help", "own", "card"].includes(result.do)
    ? await gapAdd({ base: b.v, question: result.ask || NOT_TOLD, why: knowWhy(result, q.titles), way: result.do, found: result.text }) : null;
  return reply({ ok: !!result, result, ...(result ? {} : { error: "answer" }), turn_id, gap_id, stop: a.stop, model: a.model, usage: a.raw_usage, cost_usd: cost, ms_model: a.ms });
}

// Второй слой Day и Sport: фраза, которую правила бота не поняли (second.ts). Слов человека в журнале нет — только исход, время и цена.
async function secondAnswer(b: any, reply: (d: unknown, s?: number) => Response, effort: Effort = SECOND_EFFORT) {
  const q = secondInput(b);
  if (!q) return reply({ error: "invalid" }, 400);
  const key = Deno.env.get(KNOW_MODEL.keyEnv);
  if (!key) return reply({ error: "no_model_key", model: KNOW_MODEL.id }, 500);
  const a = await askModel(KNOW_MODEL, key, { system: q.system, message: q.message, schema: SECOND_SCHEMA, maxTokens: MAX_TOKENS, effort, timeoutMs: 12000 });
  if (!a.ok) return reply({ error: a.error, status: a.status, detail: a.detail ?? null, ms: a.ms }, 502);
  const cost = Number(costUsd(KNOW_MODEL, a.usage).toFixed(7));
  let result: Second | null = null;
  try { result = secondResult(JSON.parse(a.text), b.text, q.titles.length); } catch { /* не JSON — на телефоне остаётся прежний ответ */ }
  if (callerId) {
    try {
      await rpc("meal_haiku_log", { p: {
        uid: callerId, via: b.via === "voice" ? "voice" : "chat", phrase: result?.help ? "(тревожная фраза)" : "(непонятая фраза)", local_time: clean(b.now, 40), pending: null,
        kind: "second_" + b.app, commands: !result ? [] : result.help ? [{ do: "help" }] : [{ do: result.card || result.say ? "found" : "none", card: result.card, say: !!result.say }],
        reply: "", guarded: 0, cost_usd: cost, ms: a.ms, sent: "",
      } });
    } catch { /* журнал не ответил — человеку ответ всё равно нужен */ }
  }
  // спросили по нашей теме, а ни карточки, ни своих записей под это нет: пересказ вопроса — в журнал пробелов
  if (result && !result.help && !result.card && !result.say && result.ask)
    await gapAdd({ app: b.app, base: b.v, question: result.ask, why: "бот не понял, карточки на эту тему нет", way: "search" });
  return reply({ ok: !!result, result, ...(result ? {} : { error: "answer" }), stop: a.stop, model: a.model, usage: a.raw_usage, cost_usd: cost, ms_model: a.ms });
}

async function webAnswer(b: any, key: string, reply: (d: unknown, s?: number) => Response) {
  let used = 0;
  try { used = Number(await rpc("meal_web_searches_today", {})) || 0; } catch { return reply({ error: "journal_unreachable" }, 503); }
  if (used >= WEB_PER_DAY) return reply({ error: "web_limit", used }, 429);
  const gap = b.gap && typeof b.gap === "object" ? b.gap : null;   // вопрос после mode "know"
  const question = gap ? scrub(clean(b.text, MAX_TEXT)) : clean(b.text, MAX_TEXT);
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
          model: WEB_MODEL.model, max_tokens: 800, thinking: { type: "disabled" }, output_config: { effort: "low" },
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
  const cost = costUsd(WEB_MODEL, usage) + usage.searches * WEB_PRICE;
  const status = !answer ? "empty" : usage.searches ? "searched" : "no_search";
  let logged = true, row: number | null = null;
  const src = usage.searches ? sources : [];
  if (gap) {   // вопрос и найденное — в журнал пробелов, без аккаунта; в журнал поисков идёт только счёт
    row = Number.isInteger(gap.id) ? gap.id : await gapAdd({ base: gap.v, question: scrub(clean(gap.ask, 200)) || NOT_TOLD, why: "правила приложения не ответили", way: "search" });
    try { logged = !!row && !!(await rpc("amurio_gap_found", { p: { id: row, found: answer, sources: src } })); } catch { logged = false; }
  }
  try { await rpc("meal_web_log", { p: { uid: callerId, ...(gap ? { question: `amurio_gaps ${row ?? "—"}`, context: "", queries: [], sources: [], answer: "" } : { question, context, queries, sources: src, answer }),
    searches: usage.searches, cost_usd: Number(cost.toFixed(6)), status } }); }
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
  if (b.mode === "web") {
    const webKey = Deno.env.get(WEB_MODEL.keyEnv);
    if (!webKey) return reply({ error: "no_model_key" }, 500);
    return webAnswer(b, webKey, reply);
  }
  if (b.mode === "tts") return tts(b, reply);
  if (b.mode === "stt") return stt(b, reply);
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
  // прогон пробы (ключ x-trial-key) может назвать модель и размышление сам — так их сравнивают без перевыкладки; остальным — BOT_MODEL и наши значения
  const effort: Effort | undefined = who === "trial" && ["low", "medium", "high"].includes(b.effort) ? b.effort : undefined;
  if (b.mode === "know") return knowAnswer(b, reply, effort);
  if (b.mode === "second") return secondAnswer(b, reply, effort);
  const spec = pickModel(who === "trial" && typeof b.model === "string" ? b.model : Deno.env.get("BOT_MODEL"));
  const key = Deno.env.get(spec.keyEnv);
  if (!key) return reply({ error: "no_model_key", model: spec.id }, 500);
  const message = buildMessage(b);
  const temperature = who === "trial" && typeof b.temperature === "number" ? b.temperature : TEMPERATURE;
  const a = await askModel(spec, key, { system: SYSTEM, message, schema: SCHEMA, maxTokens: MAX_TOKENS, temperature, effort, timeoutMs: 30000 });
  if (!a.ok) return reply(a.error === "model_unreachable" ? { error: a.error, ms: a.ms } : { error: a.error, status: a.status, detail: a.detail ?? null, ms: a.ms }, 502);
  const { ms, text } = a;
  const u = a.raw_usage;
  const cost = costUsd(spec, a.usage);
  let result = null;
  try { result = JSON.parse(text); } catch { /* ответ не по схеме — отдаём как есть для разбора */ }
  const help = helpKind(result?.kind);
  if (help) { result.kind = "help"; result.help = help; }   // какой из четырёх текстов помощи покажет телефон
  if (result) targets(result, b);
  if (result && !Array.isArray(b.talk)) plainSort(result);
  const model_commands = result && who === "trial" ? JSON.parse(JSON.stringify(result.commands ?? [])) : undefined;
  const guarded = result ? guard(result, b) : 0;
  let turn_id: number | null = null;
  const alarm = result?.kind === "help";   // тревожная фраза: в журнал идёт только счёт, ни слов человека, ни вида беды, как в knowAnswer
  if (callerId) {   // журнал разговоров (30 дней): фраза, разбор, ответ; итог присылает копия отдельно
    try {
      turn_id = Number(await rpc("meal_haiku_log", { p: {
        uid: callerId, via: b.via === "voice" ? "voice" : "chat", phrase: alarm ? "(тревожная фраза)" : clean(b.text, MAX_TEXT), local_time: clean(b.now, 40),
        pending: b.pending && !alarm ? clean(b.pending, 300) : null, kind: result?.kind ?? "invalid", commands: alarm ? [] : result?.commands ?? [],
        reply: alarm ? "" : result?.reply ?? text.slice(0, 500), guarded, cost_usd: Number(cost.toFixed(7)), ms, sent: alarm ? "" : message.slice(0, 6000),
      } })) || null;
    } catch { turn_id = null; }
  }
  return reply({
    ok: !!result, result, guarded, turn_id, ...(Array.isArray(b.wrote) ? { checked: true } : {}), ...(guarded && model_commands ? { model_commands } : {}), raw: result ? undefined : text.slice(0, 2000), stop: a.stop,
    model: a.model, bot_model: spec.id, usage: u, cost_usd: Number(cost.toFixed(7)), ms_model: ms, via: who,
    ...(b.debug && who === "trial" ? { message } : {}),
  });
});
