// bot-batch · пакеты Claude для справочников и проверок бота Amurio (Message Batches API, скидка 50 %).
// Включена снова 20.12.2026 по слову Астамура («Запускай все… сделай предел 75 на все») для прогона run13 (пилот Веры),
// и ещё раз 20.12 для двух новых персонажей («Давай еще двоих последовательно сделаем»), затем для пачки из четырёх
// и финального прохода Fable (его «Да, вообще отлично» 20.12), затем для набора фраз и узких персонажей
// (его «Запусти 1 и 2» 20.12), общий предел тот же $75.
// Ключ модели — только в секрете функции ANTHROPIC_API_KEY. Вызывать может только GitHub Actions:
// .github/workflows/bot-batch.yml в ветке bot-batch-run этого репозитория (проверка по токену OIDC самого запуска).
// Потолки: модели claude-fable-5-2 и claude-haiku-5-5, без инструментов, худший расход пакета — не больше $30.
// Новые пакеты принимаются только до 22.12.2026 00:00 UTC; ответы и статус можно забирать и позже.
// Действия: submit, status, results (brief — список; custom_id — один ответ без размышлений модели), cancel.
// 21.12.2026 включена для run24 (макеты кнопок чата Day, его «Через API… фабл high», предел $10). После ответов — снова заглушка.
// 21.12.2026 включена для run25–26 (база знаний ботов, его «сколько у нас там API осталось? Если есть, нам нужно прогнать»), предел $4 на пакет, приём до 22.12 00:00 UTC (сгорает остаток кредита).
// 21.12.2026 ~09:45 UTC включена снова для run27 (база знаний: проверка ответов и вопросы по 5 темам) — сессия базы знаний выключит её сама после ответов.
// Claude со слов Астамура · 20–21.12.2026
import { createRemoteJWKSet, jwtVerify } from "npm:jose@5.9.6";

const REPO = "astamurberlin-rgb/happyamurio";
const REF = "refs/heads/bot-batch-run";
const WORKFLOW = `${REPO}/.github/workflows/bot-batch.yml@${REF}`;
const AUDIENCE = "amurio-bot-batch";
const ISSUER = "https://token.actions.githubusercontent.com";
const JWKS = createRemoteJWKSet(new URL(`${ISSUER}/.well-known/jwks`));
const API = "https://api.anthropic.com/v1/messages/batches";
const VERSION = "2023-06-01";
// цены пакета за 1 млн токенов: половина обычной (Fable 5.2 — $8/$40, Haiku 5.5 — $0.10/$0.50), 20.12.2026
const PRICE: Record<string, { input: number; output: number }> = {
  "claude-fable-5-2": { input: 4, output: 20 },
  "claude-haiku-5-5": { input: 0.05, output: 0.25 },
};
const MAX_REQUESTS = 400;
const MAX_TOKENS = 128000;
const MAX_WORST_USD = 4; // run25–26: база знаний, сгорающий остаток (21.12)
const SUBMIT_UNTIL = Date.parse("2026-12-22T00:00:00Z");
const PARAMS = new Set(["model", "max_tokens", "system", "messages", "output_config"]);
const ID = /^[a-zA-Z0-9_-]{1,64}$/;
const BATCH = /^msgbatch_[A-Za-z0-9]{8,64}$/;

const reply = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });

async function caller(req: Request) {
  const t = req.headers.get("x-github-oidc") || "";
  if (!t || t.length > 8000) return null;
  try {
    const { payload } = await jwtVerify(t, JWKS, { issuer: ISSUER, audience: AUDIENCE });
    const p = payload as Record<string, unknown>;
    if (p.repository !== REPO || p.ref !== REF || p.event_name !== "push" || p.workflow_ref !== WORKFLOW) return null;
    return p;
  } catch {
    return null;
  }
}

function checkRequests(list: unknown) {
  if (!Array.isArray(list) || !list.length || list.length > MAX_REQUESTS) return { error: "requests: 1–" + MAX_REQUESTS };
  const ids = new Set<string>();
  let worst = 0;
  for (const r of list as any[]) {
    if (!r || typeof r.custom_id !== "string" || !ID.test(r.custom_id) || ids.has(r.custom_id)) return { error: "custom_id" };
    ids.add(r.custom_id);
    const p = r.params;
    if (!p || typeof p !== "object") return { error: "params" };
    for (const k of Object.keys(p)) if (!PARAMS.has(k)) return { error: "param not allowed: " + k };
    const price = PRICE[p.model];
    if (!price) return { error: "model not allowed: " + p.model };
    if (!Number.isInteger(p.max_tokens) || p.max_tokens < 1 || p.max_tokens > MAX_TOKENS) return { error: "max_tokens" };
    // грубо и с запасом: токен на каждые 2 символа запроса; выход — весь max_tokens (размышления входят в него)
    const inputTokens = JSON.stringify({ s: p.system, m: p.messages }).length / 2;
    worst += (inputTokens * price.input + p.max_tokens * price.output) / 1e6;
  }
  if (worst > MAX_WORST_USD) return { error: `worst case $${worst.toFixed(2)} > $${MAX_WORST_USD}` };
  return { worst };
}

async function anthropic(path: string, init: RequestInit = {}) {
  const key = Deno.env.get("ANTHROPIC_API_KEY");
  if (!key) throw new Error("no_model_key");
  return await fetch(path, {
    ...init,
    headers: { "x-api-key": key, "anthropic-version": VERSION, "content-type": "application/json" },
    signal: AbortSignal.timeout(120000),
  });
}

const brief = (b: any) => ({
  id: b.id, processing_status: b.processing_status, request_counts: b.request_counts,
  created_at: b.created_at, ended_at: b.ended_at, expires_at: b.expires_at,
});

function shape(x: any, withText: boolean) {
  const m = x.result?.message;
  const text = m ? (m.content || []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("") : undefined;
  const out: Record<string, unknown> = {
    custom_id: x.custom_id, type: x.result?.type, chars: text?.length ?? 0,
    stop_reason: m?.stop_reason, model: m?.model, usage: m?.usage,
    error: x.result?.error ? JSON.stringify(x.result.error).slice(0, 500) : undefined,
  };
  if (withText) out.text = text;
  return out;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return reply({ error: "method" }, 405);
  const who = await caller(req);
  if (!who) return reply({ error: "unauthorized" }, 401);
  let b: any;
  try { b = JSON.parse(await req.text()); } catch { return reply({ error: "invalid" }, 400); }
  try {
    if (b.action === "submit") {
      if (Date.now() >= SUBMIT_UNTIL) return reply({ error: "submit closed" }, 410);
      const ok = checkRequests(b.requests);
      if ("error" in ok) return reply(ok, 400);
      const r = await anthropic(API, { method: "POST", body: JSON.stringify({ requests: b.requests }) });
      const data = await r.json().catch(() => null);
      if (!r.ok || !data) return reply({ error: "model", status: r.status, detail: data?.error?.message?.slice(0, 500) ?? null }, 502);
      return reply({ ...brief(data), worst_usd: Number(ok.worst.toFixed(2)), sha: who.sha });
    }
    if (b.action === "status" || b.action === "cancel") {
      if (typeof b.id !== "string" || !BATCH.test(b.id)) return reply({ error: "id" }, 400);
      const r = await anthropic(`${API}/${b.id}${b.action === "cancel" ? "/cancel" : ""}`, { method: b.action === "cancel" ? "POST" : "GET" });
      const data = await r.json().catch(() => null);
      if (!r.ok || !data) return reply({ error: "model", status: r.status, detail: data?.error?.message?.slice(0, 500) ?? null }, 502);
      return reply(brief(data));
    }
    if (b.action === "results") {
      if (typeof b.id !== "string" || !BATCH.test(b.id)) return reply({ error: "id" }, 400);
      if (b.custom_id !== undefined && (typeof b.custom_id !== "string" || !ID.test(b.custom_id))) return reply({ error: "custom_id" }, 400);
      const r = await anthropic(`${API}/${b.id}/results`, { method: "GET" });
      if (!r.ok) return reply({ error: "model", status: r.status, detail: (await r.text()).slice(0, 500) }, 502);
      const rows = (await r.text()).split("\n").filter(Boolean).map((l) => JSON.parse(l));
      if (b.custom_id) return reply(rows.filter((x) => x.custom_id === b.custom_id).map((x) => shape(x, true)));
      return reply(rows.map((x) => shape(x, false)));
    }
    return reply({ error: "action" }, 400);
  } catch (e) {
    return reply({ error: "failed", detail: String(e).slice(0, 300) }, 500);
  }
});
