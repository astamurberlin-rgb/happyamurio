// Переходник моделей для разбора фраз бота Meal (21.12.2026, «Да, в отдельной ветке» Астамура).
// Какая модель разбирает фразы, решает секрет функции BOT_MODEL: haiku (по умолчанию), luna, deepseek, gemini-lite.
// Пусто или незнакомое имя — haiku. Ключ каждой фирмы — только в своём секрете функции (keyEnv), в код и чаты не класть.
// Инструкция (prompt.ts) и схема ответа одни на все модели; меняется только запрос к фирме и подсчёт цены.
// Поиск в интернете (mode "web") остаётся на Claude: только у него поиск по нашему списку сайтов проверен.
// Проверены в деле haiku и luna (24.12.2026). Остальные описаны по документации фирм на 21.12.2026 и до выбора модели
// проходят тот же прогон: 150 диктовок «Еда» и 20 диалогов (см. README).
// Claude со слов Астамура · 21.12.2026

export type Provider = "anthropic" | "openai" | "deepseek" | "gemini";

// цены за 1 млн токенов; input — вход без кэша
export interface Price { input: number; cacheWrite: number; cacheRead: number; output: number }

export interface ModelSpec {
  id: string;          // имя для BOT_MODEL
  provider: Provider;
  model: string;       // имя модели у фирмы
  keyEnv: string;      // секрет функции с ключом
  price: Price;
  priceNote: string;   // откуда цена и когда сверена
}

export const MODELS: Record<string, ModelSpec> = {
  haiku: {
    id: "haiku", provider: "anthropic", model: "claude-haiku-5-5", keyEnv: "ANTHROPIC_API_KEY",
    price: { input: 0.10, cacheWrite: 0.125, cacheRead: 0.01, output: 0.50 },
    priceNote: "platform.claude.com, запрос до 100 тыс. токенов, 21.12.2026",
  },
  luna: {
    id: "luna", provider: "openai", model: "gpt-6-luna", keyEnv: "OPENAI_API_KEY",
    price: { input: 0.10, cacheWrite: 0.10, cacheRead: 0.01, output: 0.50 },
    priceNote: "developers.openai.com, 21.12.2026; кэш включается сам",
  },
  deepseek: {
    id: "deepseek", provider: "deepseek", model: "deepseek-flash", keyEnv: "DEEPSEEK_API_KEY",
    // считаем по дневной (дорогой) цене: ночью по UTC вдвое дешевле, приложение покажет чуть больше настоящего
    price: { input: 0.30, cacheWrite: 0.30, cacheRead: 0.006, output: 1.20 },
    priceNote: "api-docs.deepseek.com, V4.1 Flash, дневная цена, 21.12.2026",
  },
  "gemini-lite": {
    id: "gemini-lite", provider: "gemini", model: "gemini-3.5-flash-lite", keyEnv: "GEMINI_API_KEY",
    price: { input: 0.30, cacheWrite: 0.30, cacheRead: 0.03, output: 2.50 },
    priceNote: "сторонний обзор toolstrategyhub.com 10.12.2026, официально не сверено",
  },
};

export const DEFAULT_MODEL = "haiku";

export function pickModel(name?: string | null): ModelSpec {
  const id = (name || "").trim().toLowerCase();
  return MODELS[id] ?? MODELS[DEFAULT_MODEL];
}

export interface Usage { input: number; cacheWrite: number; cacheRead: number; output: number }

export function costUsd(spec: ModelSpec, u: Usage): number {
  const p = spec.price;
  return (u.input * p.input + u.cacheWrite * p.cacheWrite + u.cacheRead * p.cacheRead + u.output * p.output) / 1e6;
}

export interface AskInput {
  system: string;
  message: string;
  schema: Record<string, unknown>;
  maxTokens: number;
  temperature?: number | null;
  effort?: "low" | "medium" | "high";   // сколько думать, только у Claude; не названо — low
  timeoutMs: number;
}

export type AskResult =
  | { ok: true; text: string; usage: Usage; raw_usage: unknown; stop: string; model: string; ms: number }
  | { ok: false; error: "model_unreachable" | "model"; status?: number; detail?: string | null; ms: number };

// Один запрос «разобрать фразу»: ответ — текст JSON по схеме, расход в общем виде.
export async function askModel(spec: ModelSpec, key: string, a: AskInput): Promise<AskResult> {
  const t0 = Date.now();
  const req = build(spec, key, a);
  let r: Response;
  try {
    r = await fetch(req.url, { method: "POST", headers: req.headers, body: JSON.stringify(req.body), signal: AbortSignal.timeout(a.timeoutMs) });
  } catch { return { ok: false, error: "model_unreachable", ms: Date.now() - t0 }; }
  const ms = Date.now() - t0;
  const data = await r.json().catch(() => null);
  if (!r.ok || !data) return { ok: false, error: "model", status: r.status, detail: errText(data), ms };
  const out = read(spec, data);
  // некоторые модели оборачивают JSON в ```json … ```: снимаем обёртку, сам ответ не трогаем
  out.text = out.text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  return { ok: true, ms, ...out };
}

function errText(data: any): string | null {
  const m = data?.error?.message ?? data?.[0]?.error?.message ?? null;
  return typeof m === "string" ? m.slice(0, 300) : null;
}

// Для фирм без строгой схемы (DeepSeek) схема идёт в инструкцию словами: так модель знает поля.
function schemaNote(schema: Record<string, unknown>): string {
  return `\n\nОТВЕТ: только JSON-объект строго по этой схеме, без текста вокруг:\n${JSON.stringify(schema)}`;
}

function build(spec: ModelSpec, key: string, a: AskInput): { url: string; headers: Record<string, string>; body: unknown } {
  const json = { "content-type": "application/json" };
  switch (spec.provider) {
    case "anthropic":
      // минимальное размышление (24.12.2026, «Давай, выпускай» Астамура): модель сама решает, думать ли; усилие low, строгая схема,
      // кэш инструкции. На 150 диктовках ошибок в дневнике 7 вместо 14 без размышления. Другое усилие просит только вопрос к базе (index.ts, KNOW_EFFORT)
      return {
        url: "https://api.anthropic.com/v1/messages",
        headers: { ...json, "x-api-key": key, "anthropic-version": "2023-06-01" },
        body: {
          model: spec.model,
          max_tokens: a.maxTokens,
          thinking: { type: "adaptive" },
          output_config: { effort: a.effort ?? "low", format: { type: "json_schema", schema: a.schema } },
          ...(typeof a.temperature === "number" ? { temperature: a.temperature } : {}),
          system: [{ type: "text", text: a.system, cache_control: { type: "ephemeral" } }],
          messages: [{ role: "user", content: a.message }],
        },
      };
    case "openai":
      // strict: false — в нашей схеме у команд есть необязательные поля, строгий режим OpenAI их не принимает
      return {
        url: "https://api.openai.com/v1/chat/completions",
        headers: { ...json, authorization: `Bearer ${key}` },
        body: {
          model: spec.model,
          max_completion_tokens: a.maxTokens,
          ...(typeof a.temperature === "number" ? { temperature: a.temperature } : {}),
          response_format: { type: "json_schema", json_schema: { name: "meal_commands", schema: a.schema, strict: false } },
          messages: [{ role: "system", content: a.system }, { role: "user", content: a.message }],
        },
      };
    case "deepseek":
      return {
        url: "https://api.deepseek.com/chat/completions",
        headers: { ...json, authorization: `Bearer ${key}` },
        body: {
          model: spec.model,
          max_tokens: a.maxTokens,
          ...(typeof a.temperature === "number" ? { temperature: a.temperature } : {}),
          response_format: { type: "json_object" },
          messages: [{ role: "system", content: a.system + schemaNote(a.schema) }, { role: "user", content: a.message }],
        },
      };
    case "gemini":
      return {
        url: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(spec.model)}:generateContent`,
        headers: { ...json, "x-goog-api-key": key },
        body: {
          systemInstruction: { parts: [{ text: a.system }] },
          contents: [{ role: "user", parts: [{ text: a.message }] }],
          generationConfig: {
            maxOutputTokens: a.maxTokens,
            ...(typeof a.temperature === "number" ? { temperature: a.temperature } : {}),
            responseMimeType: "application/json",
            responseJsonSchema: a.schema,
          },
        },
      };
  }
}

function read(spec: ModelSpec, d: any): { text: string; usage: Usage; raw_usage: unknown; stop: string; model: string } {
  const n = (x: unknown) => (typeof x === "number" && x > 0 ? x : 0);
  switch (spec.provider) {
    case "anthropic": {
      const u = d.usage || {};
      return {
        text: (d.content || []).find((c: any) => c.type === "text")?.text ?? "",
        usage: { input: n(u.input_tokens), cacheWrite: n(u.cache_creation_input_tokens), cacheRead: n(u.cache_read_input_tokens), output: n(u.output_tokens) },
        raw_usage: u, stop: d.stop_reason ?? "", model: d.model ?? spec.model,
      };
    }
    case "openai": {
      const u = d.usage || {};
      const cached = n(u.prompt_tokens_details?.cached_tokens);
      return {
        text: d.choices?.[0]?.message?.content ?? "",
        usage: { input: Math.max(0, n(u.prompt_tokens) - cached), cacheWrite: 0, cacheRead: cached, output: n(u.completion_tokens) },
        raw_usage: u, stop: d.choices?.[0]?.finish_reason ?? "", model: d.model ?? spec.model,
      };
    }
    case "deepseek": {
      const u = d.usage || {};
      const hit = n(u.prompt_cache_hit_tokens);
      const miss = u.prompt_cache_miss_tokens != null ? n(u.prompt_cache_miss_tokens) : Math.max(0, n(u.prompt_tokens) - hit);
      return {
        text: d.choices?.[0]?.message?.content ?? "",
        usage: { input: miss, cacheWrite: 0, cacheRead: hit, output: n(u.completion_tokens) },
        raw_usage: u, stop: d.choices?.[0]?.finish_reason ?? "", model: d.model ?? spec.model,
      };
    }
    case "gemini": {
      const u = d.usageMetadata || {};
      const cached = n(u.cachedContentTokenCount);
      const parts = d.candidates?.[0]?.content?.parts || [];
      return {
        text: parts.filter((p: any) => typeof p.text === "string" && !p.thought).map((p: any) => p.text).join(""),
        // размышления Gemini оплачиваются как выход
        usage: { input: Math.max(0, n(u.promptTokenCount) - cached), cacheWrite: 0, cacheRead: cached, output: n(u.candidatesTokenCount) + n(u.thoughtsTokenCount) },
        raw_usage: u, stop: d.candidates?.[0]?.finishReason ?? "", model: d.modelVersion ?? spec.model,
      };
    }
  }
}
