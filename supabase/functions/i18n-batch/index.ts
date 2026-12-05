// i18n-batch · перевод текстов Day, Meal и Sport пакетом (Message Batches API, скидка 50 %).
// Ключ модели — только в секрете функции ANTHROPIC_API_KEY, наружу не уходит.
// Вызывать может только GitHub Actions: файл .github/workflows/i18n-batch.yml в ветке i18n-translations этого репозитория.
// Проверка — по токену OIDC, который GitHub выдаёт самому запуску; общих паролей и секретов в репозитории нет.
// Потолки: только модели из PRICE, без инструментов, худший расход одного пакета — не больше $45.
// Действия: submit (отправить пакет), status (как идёт), results (ответы без размышлений модели), cancel.
// Claude со слов Астамура · 05.12.2026
import { createRemoteJWKSet, jwtVerify } from "npm:jose@5.9.6";

const REPO = "astamurberlin-rgb/happyamurio";
const REF = "refs/heads/i18n-translations";
const WORKFLOW = `${REPO}/.github/workflows/i18n-batch.yml@${REF}`;
const AUDIENCE = "happy-i18n-batch";
const ISSUER = "https://token.actions.githubusercontent.com";
const JWKS = createRemoteJWKSet(new URL(`${ISSUER}/.well-known/jwks`));
const API = "https://api.anthropic.com/v1/messages/batches";
const VERSION = "2023-06-01";
// цены пакета за 1 млн токенов (platform.claude.com/docs/en/about-claude/pricing, 05.12.2026)
const PRICE: Record<string, { input: number; output: number }> = {
  "claude-opus-5-5": { input: 2, output: 10 },
  "claude-fable-5-2": { input: 4, output: 20 },   // редактура переводов (05.12.2026)
  "claude-haiku-5-5": { input: 0.05, output: 0.25 },   // проба бота Meal на той же модели, что у бота
};
const MAX_REQUESTS = 400;
const MAX_TOKENS = 64000;
const MAX_WORST_USD = 45;
const PARAMS = new Set(["model", "max_tokens", "system", "messages", "output_config", "thinking"]);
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
    // грубо и с запасом: токен на каждые 2 символа запроса
    const inputTokens = JSON.stringify({ s: p.system, m: p.messages }).length / 2;
    worst += (inputTokens * price.input + p.max_tokens * price.output) / 1e6;
  }
  if (worst > MAX_WORST_USD) return { error: `worst case $${worst.toFixed(2)} > $${MAX_WORST_USD}` };
  return { worst };
}

async function anthropic(path: string, init: RequestInit = {}) {
  const key = Deno.env.get("ANTHROPIC_API_KEY");
  if (!key) throw new Error("no_model_key");
  const r = await fetch(path, {
    ...init,
    headers: { "x-api-key": key, "anthropic-version": VERSION, "content-type": "application/json" },
    signal: AbortSignal.timeout(120000),
  });
  return r;
}

const brief = (b: any) => ({
  id: b.id, processing_status: b.processing_status, request_counts: b.request_counts,
  created_at: b.created_at, ended_at: b.ended_at, expires_at: b.expires_at,
});

Deno.serve(async (req) => {
  if (req.method !== "POST") return reply({ error: "method" }, 405);
  const who = await caller(req);
  if (!who) return reply({ error: "unauthorized" }, 401);
  let b: any;
  try { b = JSON.parse(await req.text()); } catch { return reply({ error: "invalid" }, 400); }
  try {
    if (b.action === "submit") {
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
      const r = await anthropic(`${API}/${b.id}/results`, { method: "GET" });
      if (!r.ok) return reply({ error: "model", status: r.status, detail: (await r.text()).slice(0, 500) }, 502);
      const lines = (await r.text()).split("\n").filter(Boolean);
      // размышления модели не возвращаем: только текст ответа, причину остановки, расход и ошибку
      const out = lines.map((line) => {
        const x = JSON.parse(line);
        const m = x.result?.message;
        return JSON.stringify({
          custom_id: x.custom_id, type: x.result?.type,
          text: m ? (m.content || []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("") : undefined,
          stop_reason: m?.stop_reason, model: m?.model, usage: m?.usage,
          error: x.result?.error ? JSON.stringify(x.result.error).slice(0, 500) : undefined,
        });
      });
      return new Response(out.join("\n") + "\n", { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
    }
    return reply({ error: "action" }, 400);
  } catch (e) {
    return reply({ error: "failed", detail: String(e).slice(0, 300) }, 500);
  }
});
