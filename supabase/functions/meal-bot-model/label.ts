// meal-bot-model · mode "label": разбор продукта по фото этикетки (1–3 фото: лицевая сторона, состав, таблица).
// Haiku только читает этикетку и возвращает строгий JSON amurio.meal.label.v1. Граммы ингредиентов и вещества считает
// приложение (meal-34/label-breakdown.js), там же ответ проверяется ещё раз (MealLabel.validate).
// Фото никуда не пишутся: ни в журнал, ни в базу, ни в ответ. В журнал этот режим не пишет ничего.
// Claude со слов Астамура

export const LABEL_SCHEMA_ID = "amurio.meal.label.v1";
const MAX_IMAGES = 3;
const MAX_B64 = 1_400_000; // около 1 МБ на фото: приложение уменьшает снимок перед отправкой
const MAX_TOKENS = 2500;
const TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

const CELL = {
  anyOf: [{ type: "null" }, {
    type: "object", additionalProperties: false, required: ["value", "lt"],
    properties: { value: { type: "number" }, lt: { type: "boolean" } },
  }],
};
const TABLE_KEYS = ["kcal", "prot", "fat", "sat", "carb", "sugar", "fiber", "salt"];

export const LABEL_SCHEMA = {
  type: "object", additionalProperties: false,
  required: ["schema", "status", "lang", "name", "basis", "claims", "table", "ingredients"],
  properties: {
    schema: { type: "string", enum: [LABEL_SCHEMA_ID] },
    status: { type: "string", enum: ["ok", "not_label", "unreadable"] },
    lang: { type: ["string", "null"] },
    name: { type: ["string", "null"] },
    basis: { anyOf: [{ type: "string", enum: ["per100g", "per100ml"] }, { type: "null" }] },
    claims: { type: "array", items: { type: "string" } },
    table: {
      type: "object", additionalProperties: false, required: TABLE_KEYS,
      properties: Object.fromEntries(TABLE_KEYS.map((k) => [k, CELL])),
    },
    ingredients: {
      type: "array",
      items: {
        type: "object", additionalProperties: false, required: ["name", "percent", "from_concentrate", "detail"],
        properties: {
          name: { type: "string" },
          percent: { type: ["number", "null"] },
          from_concentrate: { type: "boolean" },
          detail: { type: ["string", "null"] },
        },
      },
    },
  },
};

export const LABEL_SYSTEM = `Ты читаешь этикетку продукта по фото: 1–3 снимка одной упаковки (лицевая сторона, состав, таблица пищевой ценности).
Твоя задача — только прочитать и вернуть JSON по схеме. Ничего не считай, не оценивай, не переводи, не исправляй и не дополняй по знанию о продукте. Чего нет на фото или что не читается — того нет в JSON: null или пустой список. Сомневаешься в цифре — null.

schema — всегда "${LABEL_SCHEMA_ID}".
status — "ok": этикетка читается; "not_label": на фото не этикетка продукта; "unreadable": этикетка есть, но текст не разобрать. Если не "ok" — остальные поля пустые (null, [], все ячейки таблицы null).
lang — язык списка ингредиентов, две строчные буквы (ru, de, es, en …). Если состав напечатан на нескольких языках — возьми один: русский, иначе немецкий, иначе английский, иначе испанский, иначе первый. Ингредиенты пиши только на нём. Состава нет — язык таблицы.
name — название продукта, как напечатано (что это за продукт, не слоган). Марку и производителя не пиши. Нет — null.

Таблица пищевой ценности
basis — "per100g", если есть столбец «на 100 г»; "per100ml" — «на 100 мл». Если есть только столбец на порцию или таблицы нет — basis null и все ячейки table null. На порцию не пересчитывай.
table — числа только из столбца на 100 г или 100 мл, как напечатаны (запятую пиши точкой):
kcal — килокалории (ккал, kcal), не кДж; prot — белки; fat — жиры; sat — насыщенные жирные кислоты; carb — углеводы; sugar — сахара; fiber — клетчатка (пищевые волокна); salt — соль. Натрий в соль не пересчитывай: нет строки «соль» — salt null.
Обычное число — {"value": число, "lt": false}. «менее 0,5 г», «< 0,5 г» — {"value": 0.5, "lt": true}: это граница, а не число. Строки нет или она не читается — null. Ноль пиши только там, где напечатан 0.

Состав
ingredients — ингредиенты верхнего уровня в том порядке, в каком напечатаны.
name — название ингредиента, как напечатано, без процентов и без скобок.
percent — число, только если доля напечатана в составе рядом с этим ингредиентом: «фундук 40 %», «свинина (70 %)», «Haselnüsse 13 %». Иначе null. Долю не вычисляй и не угадывай.
from_concentrate — true, если про ингредиент сказано «из концентрата», «восстановленный», «aus Konzentrat», «from concentrate», «a partir de concentrado». Иначе false.
detail — для составного ингредиента со скобками («шоколад (сахар, какао-масло, какао тёртое)») — содержимое скобок, как напечатано; запись при этом одна. Иначе null.
Добавки, ароматизаторы, витамины — тоже записи, как напечатаны. Аллергены, «может содержать следы…», условия хранения — не ингредиенты.
Если списка состава нет, но на этикетке прямо сказано, что продукт на 100 % состоит из одного ингредиента («100 % апельсиновый сок»), — одна запись с percent 100. Иначе без состава ingredients — [].

claims — заявления о долях с этикетки дословно, не больше 10: «Какао: не менее 70 %», «Содержание сока не менее 50 %», «100 г продукта изготовлено из 130 г свинины». Это не доли ингредиентов: в percent их не переноси.`;

export type LabelDeps = {
  key: string;
  model: string;
  effort: string;
  price: { input: number; cacheWrite: number; cacheRead: number; output: number };
  reply: (data: unknown, status?: number) => Response;
};

// images: [{ media_type: "image/jpeg", data: "<base64>" }], от 1 до 3. Возвращает готовый ответ функции.
export async function labelTurn(images: unknown, deps: LabelDeps): Promise<Response> {
  const { reply } = deps;
  const list = Array.isArray(images) ? (images as any[]) : [];
  if (list.length < 1 || list.length > MAX_IMAGES) return reply({ error: "invalid_images" }, 400);
  const content: unknown[] = [];
  for (const im of list) {
    const type = String(im?.media_type ?? ""), data = typeof im?.data === "string" ? im.data : "";
    if (!TYPES.has(type) || data.length < 100 || data.length > MAX_B64 || !/^[A-Za-z0-9+/]+=*$/.test(data)) return reply({ error: "invalid_images" }, 400);
    content.push({ type: "image", source: { type: "base64", media_type: type, data } });
  }
  content.push({ type: "text", text: `Фото этикетки: ${list.length}. Прочитай и верни JSON.` });
  const t0 = Date.now();
  let r: Response;
  try {
    r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": deps.key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({
        model: deps.model,
        max_tokens: MAX_TOKENS,
        thinking: { type: "disabled" },
        output_config: { effort: deps.effort, format: { type: "json_schema", schema: LABEL_SCHEMA } },
        system: [{ type: "text", text: LABEL_SYSTEM, cache_control: { type: "ephemeral" } }],
        messages: [{ role: "user", content }],
      }),
      signal: AbortSignal.timeout(45000),
    });
  } catch { return reply({ error: "model_unreachable", ms: Date.now() - t0 }, 502); }
  const ms = Date.now() - t0;
  const data = await r.json().catch(() => null);
  if (!r.ok || !data) return reply({ error: "model", status: r.status, detail: data?.error?.message?.slice(0, 300) ?? null, ms }, 502);
  const u = data.usage || {};
  const cost = ((u.input_tokens || 0) * deps.price.input + (u.cache_creation_input_tokens || 0) * deps.price.cacheWrite +
    (u.cache_read_input_tokens || 0) * deps.price.cacheRead + (u.output_tokens || 0) * deps.price.output) / 1e6;
  const text = (data.content || []).find((c: any) => c.type === "text")?.text ?? "";
  let label: any = null;
  try { label = JSON.parse(text); } catch { /* ответ не по схеме — приложение покажет «не удалось прочитать» */ }
  const ok = !!label && typeof label === "object" && label.schema === LABEL_SCHEMA_ID;
  return reply({
    ok, label: ok ? label : null, raw: ok ? undefined : text.slice(0, 2000), stop: data.stop_reason,
    model: data.model, usage: u, cost_usd: Number(cost.toFixed(7)), ms_model: ms,
  });
}
