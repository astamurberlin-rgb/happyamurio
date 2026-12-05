// meal-bot-model · Бот Meal, этап 2: фраза + сводка дня → список команд (Claude Haiku, без размышлений).
// Ключ модели — только в секрете функции ANTHROPIC_API_KEY. Модель, усилие, потолок ответа и предел фразы задаёт сервер.
// Проба 05.12.2026: в приложение не подключена. Вызывать может только владелец шортката «Еда» (вход в аккаунт)
// или прогон пробы по отдельному ключу (хранится только его отпечаток SHA-256; пустой — прогон закрыт).
// Замок (05.12.2026): исправить или удалить модель может только запись последних 5 минут (поле added у записи).
// Иначе change того же продукта с новым весом становится add (новая порция); замена продукта, времени или дня — вопросом
// «Заменить …?», а delete — вопросом «Удалить …?»: меняет и удаляет приложение после ответа человека.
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
const TRIAL_KEY_SHA256 = ""; // прогон пробы закрыт 05.12.2026 после замеров
const ORIGINS = new Set(["https://amurio.app", "https://astamurberlin-rgb.github.io"]);
const DAYS = ["воскресенье", "понедельник", "вторник", "среда", "четверг", "пятница", "суббота"];

function headers(origin: string | null) {
  return {
    "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": origin && ORIGINS.has(origin) ? origin : "https://amurio.app", "Vary": "Origin",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-trial-key",
  };
}

async function sha256(text: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function allowed(req: Request) {
  const trial = req.headers.get("x-trial-key") || "";
  if (trial && TRIAL_KEY_SHA256 && trial.length < 200 && await sha256(trial) === TRIAL_KEY_SHA256) return "trial";
  const auth = req.headers.get("authorization") || "";
  if (!auth.startsWith("Bearer ") || auth.length > 4096) return null;
  try {
    const r = await fetch(`${Deno.env.get("SUPABASE_URL")}/auth/v1/user`, {
      headers: { authorization: auth, apikey: Deno.env.get("SUPABASE_ANON_KEY") ?? "" },
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) return null;
    const u = await r.json();
    return u && ALLOWED_USERS.has(u.id) ? "user" : null;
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
  const key = Deno.env.get("ANTHROPIC_API_KEY");
  if (!key) return reply({ error: "no_model_key" }, 500);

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
  return reply({
    ok: !!result, result, guarded, ...(guarded && model_commands ? { model_commands } : {}), raw: result ? undefined : text.slice(0, 2000), stop: data.stop_reason,
    model: data.model, usage: u, cost_usd: Number(cost.toFixed(7)), ms_model: ms, via: who,
    ...(b.debug && who === "trial" ? { message } : {}),
  });
});
