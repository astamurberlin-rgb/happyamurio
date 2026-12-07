#!/usr/bin/env python3
"""Запросы второго пакета (05.12.2026, Астамур выбрал всё): аудит русских текстов, редактура перевода,
проба бота Meal, политика и тексты App Store, техника упражнений Sport, названия продуктов в базах.

  python3 api-batch/make_extra.py            → api-batch/<задача>/<этап>.requests.jsonl и api-batch/run-stages.json
  python3 api-batch/make_extra.py bot-run    → второй шаг пробы бота (нужны ответы bot-cases)
  python3 api-batch/make_extra.py bot-judge  → третий шаг пробы бота (нужны ответы bot-run)

Каталоги продуктов берутся из ветки meal-libraries (git show), файлы переводов кладутся сюда, каталоги не меняются.
Claude · 05.12.2026
"""
import glob, gzip, json, os, re, subprocess, sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "i18n", "tools"))
import make_requests as MR  # noqa: E402  (правила и глоссарий перевода)

OPUS, FABLE, HAIKU = "claude-opus-5-5", "claude-fable-5-2", "claude-haiku-5-5"
OUT = "api-batch"
strings = json.load(open("i18n/work/strings.json", encoding="utf-8"))
tr = {l: json.load(open(f"i18n/{l}.json", encoding="utf-8")) for l in ("en", "de", "es")}
notes = {}
import csv  # noqa: E402
for row in csv.DictReader(open("i18n/translations.csv", encoding="utf-8")):
    notes[row["key"]] = row["note"]


def schema(props, required, list_name="items", extra=None):
    item = {"type": "object", "properties": props, "required": required, "additionalProperties": False}
    s = {"type": "object", "properties": {list_name: {"type": "array", "items": item}}, "required": [list_name], "additionalProperties": False}
    if extra:
        s["properties"].update(extra)
        s["required"] += list(extra)
    return s


def req(cid, model, system, user, out_schema, max_tokens, effort="medium", cache=False):
    sys_block = {"type": "text", "text": system}
    if cache:
        sys_block["cache_control"] = {"type": "ephemeral", "ttl": "1h"}
    return {"custom_id": cid, "params": {"model": model, "max_tokens": max_tokens,
            "output_config": {"effort": effort, "format": {"type": "json_schema", "schema": out_schema}},
            "system": [sys_block], "messages": [{"role": "user", "content": user}]}}


def write(task, stage, reqs):
    os.makedirs(f"{OUT}/{task}", exist_ok=True)
    path = f"{OUT}/{task}/{stage}.requests.jsonl"
    with open(path, "w", encoding="utf-8") as f:
        for r in reqs:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    worst = 0
    for r in reqs:
        p = r["params"]
        price = {OPUS: (2, 10), FABLE: (4, 20), HAIKU: (0.05, 0.25)}[p["model"]]
        worst += (len(json.dumps({"s": p["system"], "m": p["messages"]}, ensure_ascii=False)) / 2 * price[0] + p["max_tokens"] * price[1]) / 1e6
    print(f"{path}: {len(reqs)} запросов, худший расход ${worst:.2f}")
    return {"stage": stage, "requests": path}


def chunks(items, size, max_chars, measure=lambda x: len(x.get("ru", ""))):
    cur, n = [], 0
    for x in items:
        if cur and (len(cur) >= size or n + measure(x) > max_chars):
            yield cur
            cur, n = [], 0
        cur.append(x)
        n += measure(x)
    if cur:
        yield cur


def lines(items):
    return "[\n" + ",\n".join(json.dumps(x, ensure_ascii=False) for x in items) + "\n]"


# ── A. аудит русских текстов по правилам Happy ──
AUDIT_RULES = """Ты редактор интерфейсных текстов приложений Happy (Day — дневник самочувствия, Meal — дневник питания, Sport — журнал тренировок). Проверь русские строки интерфейса по правилам Happy и верни только строки с нарушениями. Хорошие строки не возвращай.

ПРАВИЛА (rule — код нарушения):
- ty: к человеку обращаемся на «ты» везде, включая вход, профиль, цели и юридические тексты. «Вы», «вас», «ваш», «введите», «нажмите» — нарушение.
- gender: без рода в прошедшем времени, когда речь о человеке: «Не помню пароль», а не «Забыл(а) пароль?»; не «ты съел/съела», «готов/готова». Бот, говорящий о себе («Записал»), — не нарушение.
- judging: Happy не оценивает человека: не ставит баллы, не хвалит («Отлично!», «Молодец»), не сочувствует шаблонами («Не переживай»), не говорит, что делать со своей жизнью и здоровьем («Тебе стоит больше спать»). Инструкции к интерфейсу («Выбери», «Нажми») — не нарушение.
- obvious: лишняя «капитанская» подпись или пояснение, которое повторяет очевидное из самого экрана или кнопки. Полезные уточнения («съедобная часть», «без кожуры», откуда данные) — оставить, это не нарушение.
- hedge: перестраховка без информации: «примерно», «для точного веса…», «может быть неточно», «рекомендуется проверить».
- service: служебные слова, номера версий, внутренние названия, технические сообщения на обычном экране (место им — в «Для разработчика»).
- data_mark: пометки качества данных на экране: «неполные данные», «≈» у значений состава (оставить можно только «≈» у количества, которое поставил бот).
- term: одно и то же названо по-разному или слово выбрано неудачно для интерфейса.
- typo: опечатка, ошибка, кривой оборот, лишняя заглавная, кавычки не «ёлочки».
- other: другое явное нарушение ясности.

Не придирайся к вкусу: только то, что нарушает правила или явно мешает. Строки-обрывки, которые код склеивает с другими (начинаются или кончаются запятой, пробелом, подстановкой {x}), оценивай как часть фразы. Подстановки {x} и теги <b> в fix сохраняй.
Для каждого нарушения: id, rule, problem (коротко, по-русски), fix (как написать; пусто, если строку нужно убрать)."""
AUDIT_SCHEMA = schema({"id": {"type": "string"}, "rule": {"type": "string", "enum": ["ty", "gender", "judging", "obvious", "hedge", "service", "data_mark", "term", "typo", "other"]},
                       "problem": {"type": "string"}, "fix": {"type": "string"}}, ["id", "rule", "problem", "fix"], "findings")


def ru_audit():
    items = sorted(strings, key=MR.order_key)
    reqs, mp = [], {}
    for i, ch in enumerate(chunks(items, 110, 7000)):
        payload = [{"id": f"s{j + 1}", "where": MR.where(s), "ru": s["ru"]} for j, s in enumerate(ch)]
        cid = f"a{i + 1:03d}"
        for j, s in enumerate(ch):
            mp[f"{cid}:s{j + 1}"] = s["key"]
        reqs.append(req(cid, OPUS, AUDIT_RULES, "Строки (JSON: id, where — приложения · вид · место в коде, ru):\n\n" + lines(payload),
                        AUDIT_SCHEMA, 16000, cache=True))
    os.makedirs(f"{OUT}/ru-audit", exist_ok=True)
    json.dump(mp, open(f"{OUT}/ru-audit/map.json", "w", encoding="utf-8"), ensure_ascii=False)
    stages = [write("ru-audit", "ru-audit", reqs)]
    # разнобой терминов по всем трём приложениям — одним запросом по коротким подписям
    short = [s for s in strings if len(s["ru"]) <= 40 and len(s["ru"].split()) <= 4 and "{" not in s["ru"] and "<" not in s["ru"]]
    user = ("Короткие подписи интерфейса трёх приложений (текст и [приложения · вид · место]). Найди разнобой: одно и то же действие "
            "или понятие названо по-разному в разных местах или приложениях (например «Убрать» и «Удалить» для одного действия, "
            "«Журнал» и «Дневник» для одного раздела), или одно слово значит разное. Верни группы: words — варианты как в списке, "
            "problem — в чём разнобой, fix — какое одно слово оставить.\n\n" + "\n".join(f'{s["ru"]}\t[{MR.where(s)}]' for s in short))
    terms_schema = schema({"words": {"type": "array", "items": {"type": "string"}}, "problem": {"type": "string"}, "fix": {"type": "string"}},
                          ["words", "problem", "fix"], "groups")
    stages.append(write("ru-audit", "ru-terms", [req("terms", OPUS, AUDIT_RULES, user, terms_schema, 32000)]))
    return stages


# ── B. редактура перевода сильнейшей моделью ──
REVIEW = ("You are the senior editor of this translation. For each string you get the Russian original and the current English, German "
          "and Spanish translation (and a developer note, if any). Return ONLY real problems, as changes: a wrong or lost meaning, "
          "formal address (Sie/usted), praise or judgement that is not in the source, a term that breaks the glossary, an unnatural or "
          "non-native phrasing that an iPhone user would notice, a translation clearly longer than needed, a broken placeholder {x} or tag. "
          "Do not rewrite for taste; a fine translation gets no change. For each change: id, lang (en|de|es), text (the full corrected "
          "string, placeholders and tags exactly as in the source), why (a few words).")
REVIEW_SCHEMA = schema({"id": {"type": "string"}, "lang": {"type": "string", "enum": ["en", "de", "es"]}, "text": {"type": "string"},
                        "why": {"type": "string"}}, ["id", "lang", "text", "why"], "changes")


def tr_review(folder="tr-review"):
    system = MR.system_with_glossary() + "\n\nEDITOR TASK\n" + REVIEW
    items = [s for s in sorted(strings, key=MR.order_key) if s["key"] in tr["en"]]
    reqs, mp = [], {}
    for i, ch in enumerate(chunks(items, 70, 4500)):
        payload = []
        for j, s in enumerate(ch):
            k = s["key"]
            x = {"id": f"k{j + 1}", "where": MR.where(s), "ru": s["ru"], "en": tr["en"][k], "de": tr["de"][k], "es": tr["es"][k]}
            if notes.get(k):
                x["note"] = notes[k]
            payload.append(x)
            mp[f"r{i + 1:03d}:k{j + 1}"] = k
        reqs.append(req(f"r{i + 1:03d}", FABLE, system, "Strings to review (JSON):\n\n" + lines(payload), REVIEW_SCHEMA, 9000, cache=True))
    os.makedirs(f"{OUT}/{folder}", exist_ok=True)
    json.dump(mp, open(f"{OUT}/{folder}/map.json", "w", encoding="utf-8"), ensure_ascii=False)
    return [write(folder, folder, reqs)]


# ── C. проба бота Meal: придуманные диктовки → бот (та же модель и промпт) → судья ──
CASE_TOPICS = [
    "искажения распознавания речи: исковерканные названия, слова, разорванные на части, латиница вместо русского, похожие по звучанию слова",
    "поправки на ходу: «нет, не 150, а 250», «это не свинина, а говядина», «три яйца, нет, два», поправка к уже записанному в «Записях дня»",
    "«из них», «в том числе», несъедобная часть (кожура, косточки), «мне 200, сыну 100», блюдо и его части",
    "время словами: «в два», «полвторого», «полчаса назад», «вчера в десять», несколько приёмов с разным временем в одной фразе, ночь после полуночи",
    "бытовые меры и количества: тарелка, кружка, ложка, щепотка, «полбанана», «пара», два числа подряд, число без меры",
    "продолжение и дубли: вес пришёл следующей фразой, оборванная фраза, та же фраза повторно, «если ещё не записано»",
    "ответы на вопрос бота («Бот спросил»), «подожди», «тест», шум, вопросы о записях, советы, не про еду",
    "сложная живая речь: длинная диктовка с паразитами, рассказ вокруг еды («после тренировки съел…»), готовка и взвешивание, капсулы и добавки",
]
CASE_SCHEMA = schema({
    "id": {"type": "string"}, "now": {"type": "string"}, "source": {"type": "string", "enum": ["shortcut", "chat"]},
    "records": {"type": "array", "items": {"type": "object", "properties": {"id": {"type": "string"}, "time": {"type": "string"},
                "product": {"type": "string"}, "amount": {"type": "number"}, "unit": {"type": "string"}},
                "required": ["id", "time", "product", "amount", "unit"], "additionalProperties": False}},
    "pending": {"type": "string"}, "previous": {"type": "string"}, "text": {"type": "string"},
    "expected": {"type": "string"}}, ["id", "now", "source", "records", "pending", "previous", "text", "expected"], "cases")
CASE_SYSTEM = ("Ты составляешь проверочные случаи для голосового бота дневника питания Happy Meal. Человек диктует по-русски в шорткат «Еда» "
               "или пишет в чат приложения; распознавание речи ошибается. Бот возвращает команды add/change/delete/ask/none (продукт в "
               "именительном падеже, количество и мера как сказаны, время, если названо). Составь реалистичные случаи, как говорят обычные "
               "люди, не диетологи. Для каждого: now (ГГГГ-ММ-ДДTЧЧ:ММ, декабрь 2026), source, records (что уже в дневнике сегодня, может "
               "быть пусто; id вида r1), pending (вопрос бота, если ждём ответа, иначе пусто), previous (предыдущая фраза, если важна, "
               "иначе пусто), text (сама фраза, как её выдало распознавание), expected — что правильно сделать боту, коротко и проверяемо: "
               "какие команды, продукты, количества, меры, время, или что нужен один вопрос и какой.")


def bot_cases():
    reqs = []
    for i, topic in enumerate(CASE_TOPICS):
        reqs.append(req(f"c{i + 1}", OPUS, CASE_SYSTEM, f"Составь 40 разных случаев на тему: {topic}. id: t{i + 1}-01 … t{i + 1}-40.",
                        CASE_SCHEMA, 32000))
    return [write("bot-test", "bot-cases", reqs)]


def bot_run():
    import importlib.util
    spec = importlib.util.spec_from_file_location("bp", f"{OUT}/bot-test/bot_prompt.py")
    bp = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(bp)
    cases = []
    for line in open(f"{OUT}/bot-test/bot-cases.results.jsonl", encoding="utf-8"):
        r = json.loads(line)
        if r.get("type") == "succeeded":
            try:
                cases += json.loads(r["text"])["cases"]
            except Exception:
                pass
    seen, reqs = set(), []
    for c in cases:
        cid = re.sub(r"[^A-Za-z0-9_-]", "_", c["id"])[:60]
        if cid in seen:
            continue
        seen.add(cid)
        day = c["now"][:10]
        b = {"now": c["now"], "source": "chat" if c["source"] == "chat" else "shortcut",
             "records": [{**x, "date": day} for x in c["records"]], "pending": c["pending"],
             "previous": {"text": c["previous"], "seconds_ago": 40} if c["previous"] else None, "text": c["text"]}
        reqs.append({"custom_id": cid, "params": {"model": bp.MODEL, "max_tokens": bp.MAX_TOKENS, "thinking": {"type": "disabled"},
                     "output_config": {"effort": bp.EFFORT, "format": {"type": "json_schema", "schema": bp.SCHEMA}},
                     "system": [{"type": "text", "text": bp.SYSTEM, "cache_control": {"type": "ephemeral"}}],
                     "messages": [{"role": "user", "content": bp.build_message(b)}]}})
    json.dump(cases, open(f"{OUT}/bot-test/cases.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    return [write("bot-test", "bot-run", reqs)]


JUDGE_SCHEMA = schema({"id": {"type": "string"}, "verdict": {"type": "string", "enum": ["ok", "partly", "wrong"]},
                       "problem": {"type": "string"}, "pattern": {"type": "string"}}, ["id", "verdict", "problem", "pattern"], "verdicts")


def bot_judge():
    cases = {re.sub(r"[^A-Za-z0-9_-]", "_", c["id"])[:60]: c for c in json.load(open(f"{OUT}/bot-test/cases.json", encoding="utf-8"))}
    answers = {}
    for line in open(f"{OUT}/bot-test/bot-run.results.jsonl", encoding="utf-8"):
        r = json.loads(line)
        answers[r["custom_id"]] = r.get("text") or ("ошибка: " + str(r.get("error")))
    items = [{"id": k, "phrase": c["text"], "records": c["records"], "pending": c["pending"], "previous": c["previous"],
              "expected": c["expected"], "bot": answers.get(k, "нет ответа")} for k, c in cases.items()]
    system = ("Ты проверяешь ответы голосового бота дневника питания. Для каждого случая сравни ответ бота (JSON команд) с тем, что "
              "ожидалось. verdict: ok — сделал верно (мелочи в формулировке продукта не важны), partly — главное верно, но есть ошибка "
              "(количество, мера, время, лишний вопрос), wrong — записал не то, не записал нужное, записал лишнее или спросил вместо записи. "
              "problem — коротко, что не так (пусто для ok). pattern — короткое имя типа ошибки для сводки (например «теряет поправку», "
              "«лишний вопрос», «не вычитает кожуру»; пусто для ok).")
    reqs = [req(f"j{i + 1:02d}", OPUS, system, "Случаи (JSON):\n\n" + lines(ch), JUDGE_SCHEMA, 16000)
            for i, ch in enumerate(chunks(items, 40, 10 ** 9))]
    return [write("bot-test", "bot-judge", reqs)]


# ── D. политика конфиденциальности и тексты App Store ──
APP_FACTS = """Happy — три приложения для iPhone (пока веб-приложения со значка на экране «Домой»), один аккаунт на три, вход по почте или через Google, записи синхронизируются между устройствами, облачная копия зашифрована, темы оформления.
- Happy Day: дневник самочувствия — шкалы «Как ты сейчас» (настроение, энергия, сонливость и др.), сон, теги, заметки дня, счётчики (вода, кофе, привычки), периоды, кольцо энергии дня, голосовой ввод отметок.
- Happy Meal: дневник питания — продукты из национальных баз (BLS Германии, USDA США, MEXT Японии, KFCT Кореи) и своих каталогов (кавказская, узбекская, домашняя кухня, десерты), калории, белки, жиры, углеводы, витамины и минералы, свои продукты и рецепты, БАДы, приёмы пищи и фастинг, голосовой бот, который записывает еду со слов, отчёт о питании.
- Happy Sport: журнал тренировок — справочник упражнений с техникой, подходы, повторения, вес, время, таймеры и отдых, шаблоны тренировок, расписание, журнал прошедших тренировок, замеры тела.
Чего пока нет и обещать нельзя: Apple Health, виджеты, платные функции. Принципы: приложение не оценивает человека, не хвалит и не советует, человек сам отмечает и замечает связи. Название «Happy Meal» рабочее: ищется новое."""
STORE_SCHEMA = {"type": "object", "properties": {
    "apps": {"type": "array", "items": {"type": "object", "properties": {
        "app": {"type": "string", "enum": ["day", "meal", "sport"]}, "lang": {"type": "string", "enum": ["ru", "en", "de", "es"]},
        "name": {"type": "string"}, "subtitle": {"type": "string"}, "promo": {"type": "string"}, "description": {"type": "string"},
        "keywords": {"type": "string"}}, "required": ["app", "lang", "name", "subtitle", "promo", "description", "keywords"],
        "additionalProperties": False}},
    "policy_gaps": {"type": "array", "items": {"type": "string"}},
    "store_risks": {"type": "array", "items": {"type": "string"}}},
    "required": ["apps", "policy_gaps", "store_risks"], "additionalProperties": False}
PRIVACY_SCHEMA = {"type": "object", "properties": {"en": {"type": "string"}, "de": {"type": "string"}, "es": {"type": "string"},
                  "notes": {"type": "array", "items": {"type": "string"}}}, "required": ["en", "de", "es", "notes"], "additionalProperties": False}


def store():
    policy = open("privacy/index.html", encoding="utf-8").read()
    s1 = req("store", OPUS, "Ты пишешь тексты страниц App Store для приложений Happy и проверяешь их готовность к выпуску.",
             APP_FACTS + "\n\nПолитика конфиденциальности сейчас (HTML):\n" + policy +
             "\n\nСделай для каждого приложения (day, meal, sport) и языка (ru, en, de, es) тексты App Store: name (до 30 знаков), "
             "subtitle (до 30), promo (до 170), description (до 1500, абзацы через \\n, спокойно и честно, без превосходных степеней, "
             "без оценок человека, обращение на «ты» / you / du / tú), keywords (через запятую, до 100 знаков, без названий чужих "
             "брендов). Обещай только то, что есть. Отдельно: policy_gaps — чего не хватает в политике для проверки Apple (список "
             "коротких пунктов по-русски), store_risks — что может помешать выпуску в App Store (по-русски, коротко).",
             STORE_SCHEMA, 32000)
    s2 = req("privacy", OPUS, "Ты переводишь политику конфиденциальности приложений Happy.",
             "Переведи политику на английский, немецкий и испанский (Испания). Сохрани HTML-разметку и смысл каждого пункта, ничего не "
             "добавляй и не убирай. Обращение — на «ты» (you / du / tú), как во всех текстах Happy, хотя в русском оригинале сейчас «вы». "
             "Верни полный HTML каждой версии (lang в теге html поменяй). notes — что в оригинале неточно или стоит поправить (по-русски).\n\n" + policy,
             PRIVACY_SCHEMA, 24000)
    return [write("store", "store", [s1, s2])]


# ── E. техника упражнений Sport ──
TECH_RULES = ("You translate exercise technique cues of the Happy Sport app from Russian into English, German and Spanish (Spain). "
              "These are short coaching cues shown next to the exercise. Keep the meaning exactly, including anatomy, angles, numbers and "
              "cautions; do not add or soften advice. Address the person informally (you / du / tú), imperative like a coach: short and clear. "
              "Use standard gym terminology of each language (barbell / Langhantel / barra, rack / Rack / soporte, grip / Griff / agarre). "
              "Return every id with en, de, es.")


def technique():
    t = json.load(open("assets/exercise-library/v2/technique.json", encoding="utf-8"))
    reqs, mp = [], {}
    CYR = re.compile(r"[А-Яа-яЁё]")

    def collect(x, path, out):
        if isinstance(x, str):
            if CYR.search(x) and not path.endswith(".tag"):
                out.append((path, x))
        elif isinstance(x, list):
            for i, y in enumerate(x):
                collect(y, f"{path}.{i}", out)
        elif isinstance(x, dict):
            for k, y in x.items():
                if k in ("refs", "crossCheck"):
                    continue
                collect(y, f"{path}.{k}", out)
    for n, (ex_id, ex) in enumerate(t["items"].items()):
        pairs = []
        collect(ex, ex_id, pairs)
        if not pairs:
            continue
        payload = []
        for j, (p, text) in enumerate(pairs):
            payload.append({"id": f"t{j + 1}", "path": p.split(".", 1)[1], "ru": text})
            mp[f"x{n + 1:03d}:t{j + 1}"] = p
        out_schema = MR.OUT_SCHEMA
        reqs.append(req(f"x{n + 1:03d}", OPUS, TECH_RULES, f"Exercise {ex_id}. Cues (JSON: id, path, ru):\n\n" + lines(payload),
                        out_schema, 8000, cache=True))
    os.makedirs(f"{OUT}/technique", exist_ok=True)
    json.dump(mp, open(f"{OUT}/technique/map.json", "w", encoding="utf-8"), ensure_ascii=False)
    return [write("technique", "technique", reqs)]


# ── F. названия продуктов в базах: недостающие языки ──
NAMES_RULES = ("You translate food names of nutrition databases for the Happy Meal food diary into the missing languages: English, German, "
               "Spanish (Spain) and Russian where asked. Each item gives the source name (in its original language) and other known names. "
               "Keep the style of a food-composition table: the main food first, then qualifiers separated by commas, in the same order as "
               "the source; do not add or drop information; keep brand names as written (e.g. PILLSBURY). Use the usual terms of food tables "
               "in each language (raw / roh / crudo, cooked / gekocht / cocido, canned / Konserve / en conserva, fat % with a decimal comma in "
               "German and Spanish). For fruits, berries, vegetables, greens and other plant foods eaten raw, write fresh (frisch / fresco) "
               "instead of raw. Japanese and Korean dishes: use the common romanized name with a short description, as the English source does. "
               "Return each id with exactly the languages listed in need.")
NAMES_SCHEMA = schema({"id": {"type": "string"}, "en": {"type": "string"}, "de": {"type": "string"}, "es": {"type": "string"}, "ru": {"type": "string"}},
                      ["id"], "items")


def libs(only=None, stage="db-names", size=100, max_tokens=10000, rows_only=False):
    m = json.loads(subprocess.run(["git", "show", "origin/meal-libraries:manifest.json"], capture_output=True, check=True).stdout)["libraries"]

    def load(k):
        path = "data/" + m[k]["url"].split("/data/")[-1]
        raw = subprocess.run(["git", "show", "origin/meal-libraries:" + path], capture_output=True, check=True).stdout
        return json.loads(gzip.decompress(raw) if path.endswith(".gz") else raw), path
    rows = []   # (каталог, id, исходный язык, известные названия {lang: text}, нужные языки)
    want = ["en", "de", "es", "ru"]
    d, p = load("bls")
    for f in d["f"]:
        rows.append(("bls", f[0], "de", {"de": f[2], "en": f[3], "ru": f[1]}))
    d, p = load("usda")
    for f in d["foods"]:
        rows.append(("usda", str(f["id"]), "en", f["names"]))
    d, p = load("mext")
    for f in d["foods"]:
        rows.append(("mext", str(f["id"]), "en", f["names"]))
    d, p = load("kfct")
    for f in d["foods"]:
        rows.append(("kfct", str(f["c"]), "en", f["n"]))
    for k in ("kav2", "home2"):
        d, p = load(k)
        for f in d["f"]:
            rows.append((k.rstrip("2"), f[0], "ru", {"ru": f[1]}))
    d, p = load("desserts3")
    for f in d["foods"]:
        rows.append(("desserts", f["id"], "ru", {"ru": f["titleRu"]}))
    d, p = load("sweet-preserves")
    for f in d["foods"]:
        rows.append(("preserves", f["id"], "ru", {"ru": f["titleRu"]}))
    d, p = load("supplements")
    for f in d["templates"]:
        rows.append(("supplements", f["id"], "ru", {"ru": f["name"]}))
    d, p = load("recipes")
    for f in d["recipes"]:
        rows.append(("recipes", f["id"], "ru", {"ru": f["t"]}))
    d, p = load("uzbek2")
    for f in d["foods"]:
        rows.append(("uzbek", f["id"], "ru", f.get("names") or {"ru": f["n"]}))
    for f in d["ingredientCatalog"]["foods"]:
        rows.append(("uzbek-ingredients", f["id"], "ru" if f["names"].get("ru") else "en", f["names"]))
    if rows_only:
        return rows
    items = []
    for cat, fid, src, names in rows:
        names = {l: v for l, v in (names or {}).items() if isinstance(v, str) and v.strip()}
        if src not in names:
            src = next((l for l in ("en", "de", "ru") if l in names), None)
            if not src:
                continue
        need = [l for l in want if l not in names]
        if only is not None:
            need = [l for l in need if (cat, fid, l) in only]
        if need:
            items.append({"cat": cat, "fid": fid, "src": src, "names": names, "need": need})
    by_cat = {}
    for it in items:
        by_cat.setdefault(it["cat"], []).append(it)
    reqs, mp, total = [], {}, 0
    for cat, lst in by_cat.items():
        for i, ch in enumerate(chunks(lst, size, 10 ** 9)):
            cid = (f"n-{cat}-{i + 1:03d}" if only is None else f"m-{cat}-{i + 1:03d}")[:64]
            payload = []
            for j, it in enumerate(ch):
                x = {"id": f"f{j + 1}", "source": f'{it["src"]}: {it["names"][it["src"]]}',
                     "known": {l: v for l, v in it["names"].items() if l != it["src"] and l in ("en", "de", "ru", "ja", "ko")}, "need": it["need"]}
                payload.append(x)
                mp[f"{cid}:f{j + 1}"] = [it["cat"], it["fid"], it["need"]]
                total += len(it["need"])
            reqs.append(req(cid, OPUS, NAMES_RULES, f"Database: {cat}. Items (JSON):\n\n" + lines(payload), NAMES_SCHEMA, max_tokens, effort="low", cache=True))
    os.makedirs(f"{OUT}/db-names", exist_ok=True)
    print("названий к переводу:", total, {c: len(v) for c, v in by_cat.items()})
    if only is not None:   # дозапрос: своя карта, прежняя остаётся
        json.dump(mp, open(f"{OUT}/db-names/map-{stage}.json", "w", encoding="utf-8"), ensure_ascii=False)
        return [write("db-names", stage, reqs)]
    json.dump(mp, open(f"{OUT}/db-names/map.json", "w", encoding="utf-8"), ensure_ascii=False)
    half = len(reqs) // 2
    return [write("db-names", "db-names-1", reqs[:half]), write("db-names", "db-names-2", reqs[half:])]


def names_missing():
    """Что не дошло в первом заходе (ответ оборвался на потолке): (каталог, id, язык)."""
    mp = json.load(open(f"{OUT}/db-names/map.json", encoding="utf-8"))
    have = {}
    for p in glob.glob(f"{OUT}/db-names/*.names.json"):
        d = json.load(open(p, encoding="utf-8"))
        have[d["catalog"]] = d["names"]
    miss = set()
    for cat, fid, need in mp.values():
        for l in need:
            if l not in have.get(cat, {}).get(fid, {}):
                miss.add((cat, fid, l))
    return miss


def technique_retry():
    """Упражнения, чей ответ оборвался: тот же запрос с большим потолком."""
    cut = {json.loads(l)["custom_id"] for l in open(f"{OUT}/technique/technique.results.jsonl", encoding="utf-8")
           if json.loads(l).get("stop_reason") == "max_tokens"}
    reqs = []
    for l in open(f"{OUT}/technique/technique.requests.jsonl", encoding="utf-8"):
        r = json.loads(l)
        if r["custom_id"] in cut:
            r["params"]["max_tokens"] = 20000
            reqs.append(r)
    return [write("technique", "technique-2", reqs)] if reqs else []


# ── G. справочник «Как готовить» (карточки бота Meal из ветки meal-libraries): ответы и подписи источников ──
COOK_RULES = ("You translate the answers of the Happy Meal bot's cooking reference from Russian into English, German and Spanish (Spain). "
              "Each answer is a short spoken-style reply to a cooking or food-storage question. Keep the meaning exactly: every number, "
              "temperature, time, range, caution and every named source (organisation, university, ministry) stays; do not add, soften or "
              "drop advice; where the Russian gives two versions from different sources, keep both. Address the person informally "
              "(you / du / tú). Use metric units and °C as in the source. Name organisations by their usual name in the target language "
              "(e.g. Health Canada / Gesundheitsministerium Kanadas / Ministerio de Sanidad de Canadá; National Center for Home Food "
              "Preservation). Every answer must stay at most 400 characters including spaces; if a literal translation is longer, "
              "rephrase more tightly without losing any fact. Source titles: translate the Russian part, keep proper names, keep "
              "the country in brackets. Return every id with en, de, es.")


def cooking():
    ver = sorted((f for f in subprocess.check_output(["git", "ls-tree", "-r", "--name-only", "origin/meal-libraries"], text=True).split()
                  if re.fullmatch(r"data/cooking-[0-9.]+\.json", f)), key=lambda f: [int(x) for x in re.findall(r"\d+", f)])[-1]
    d = json.loads(subprocess.check_output(["git", "show", f"origin/meal-libraries:{ver}"]))
    items = [{"kind": "answer", "key": c["id"], "ru": c["answer"]} for c in d["cards"]] + \
            [{"kind": "source", "key": x["id"], "ru": x["title"]} for x in d["sources"] if re.search(r"[А-Яа-яЁё]", x["title"])]
    reqs, mp = [], {"version": ver, "items": {}}
    for n, ch in enumerate(chunks(items, 40, 9000)):
        payload = []
        for j, x in enumerate(ch):
            payload.append({"id": f"c{j + 1}", "kind": x["kind"], "ru": x["ru"]})
            mp["items"][f"g{n + 1:02d}:c{j + 1}"] = [x["kind"], x["key"]]
        reqs.append(req(f"g{n + 1:02d}", OPUS, COOK_RULES, "Items (JSON: id, kind = answer | source, ru):\n\n" + lines(payload),
                        MR.OUT_SCHEMA, 24000, cache=True))
    os.makedirs(f"{OUT}/cooking", exist_ok=True)
    json.dump(mp, open(f"{OUT}/cooking/map.json", "w", encoding="utf-8"), ensure_ascii=False)
    print(ver, len(items), "строк")
    return [write("cooking", "cooking", reqs)]


def cooking_retry():
    """Ответы, чей запрос оборвался на потолке (много размышлений над лимитом 400 знаков): мелкими кусками."""
    mp = json.load(open(f"{OUT}/cooking/map.json", encoding="utf-8"))
    cut = {json.loads(l)["custom_id"] for l in open(f"{OUT}/cooking/cooking.results.jsonl", encoding="utf-8")
           if json.loads(l).get("stop_reason") != "end_turn"}
    src = json.loads(subprocess.check_output(["git", "show", f"origin/meal-libraries:{mp['version']}"]))
    ans = {c["id"]: c["answer"] for c in src["cards"]}
    todo = [{"kind": k, "key": key, "ru": ans[key]} for ref, (k, key) in mp["items"].items() if ref.split(":")[0] in cut and k == "answer"]
    reqs = []
    for n, ch in enumerate(chunks(todo, 12, 3200)):
        payload = []
        for j, x in enumerate(ch):
            payload.append({"id": f"c{j + 1}", "kind": x["kind"], "ru": x["ru"]})
            mp["items"][f"h{n + 1:02d}:c{j + 1}"] = [x["kind"], x["key"]]
        reqs.append(req(f"h{n + 1:02d}", OPUS, COOK_RULES, "Items (JSON: id, kind = answer | source, ru):\n\n" + lines(payload),
                        MR.OUT_SCHEMA, 20000, cache=True))
    json.dump(mp, open(f"{OUT}/cooking/map.json", "w", encoding="utf-8"), ensure_ascii=False)
    print(len(todo), "ответов заново")
    return [write("cooking", "cooking-2", reqs)]

# ── H. проверка названий баз второй моделью (08.12.2026): Fable 5.2 читает добавленные переводы рядом с исходными названиями ──
NAMES_REVIEW_RULES = ("You review translations of food names in nutrition databases for the Happy Meal food diary. Each item has src — the "
    "names the database already had (the original language and any existing translations) — and new — names another model added in "
    "English, German, Spanish or Russian. Check every new name against src: same food, same state (raw, cooked, fried, dried, canned…), "
    "same part and fat level, brand names kept as they are, natural wording a shopper or cook in that country would recognise, the "
    "target language's usual word order and capitalisation (German nouns capitalised, Spanish of Spain), no words left in another "
    "language except brands. Return only the names that are wrong or clearly worse than they should be, each with the corrected text "
    "and a few words why. Return an empty list when everything is fine. Do not rewrite names that are acceptable.")
NAMES_REVIEW_SCHEMA = {"type": "object", "additionalProperties": False, "required": ["changes"], "properties": {"changes": {"type": "array",
    "items": {"type": "object", "additionalProperties": False, "required": ["id", "lang", "text", "why"], "properties": {
        "id": {"type": "string"}, "lang": {"type": "string", "enum": ["en", "de", "es", "ru"]}, "text": {"type": "string"}, "why": {"type": "string"}}}}}}


def names_review():
    src = {(c, str(i)): {l: v for l, v in (n or {}).items() if isinstance(v, str) and v.strip()} for c, i, _, n in libs(rows_only=True)}
    items = []
    for f in sorted(os.listdir(f"{OUT}/db-names")):
        if not f.endswith(".names.json"):
            continue
        cat = f.split(".")[0]
        for fid, new in json.load(open(f"{OUT}/db-names/{f}", encoding="utf-8"))["names"].items():
            items.append({"cat": cat, "key": fid, "src": src.get((cat, fid), {}), "new": new})
    reqs, mp = [], {}
    for n, ch in enumerate(chunks(items, 120, 9000)):
        payload = []
        for j, x in enumerate(ch):
            payload.append({"id": f"n{j + 1}", "src": x["src"], "new": x["new"]})
            mp[f"v{n + 1:03d}:n{j + 1}"] = [x["cat"], x["key"]]
        reqs.append(req(f"v{n + 1:03d}", FABLE, NAMES_REVIEW_RULES, "Items (JSON: id, src, new):\n\n" + lines(payload),
                        NAMES_REVIEW_SCHEMA, 4500, cache=True, effort="medium"))
    os.makedirs(f"{OUT}/db-names-review", exist_ok=True)
    json.dump(mp, open(f"{OUT}/db-names-review/map.json", "w", encoding="utf-8"), ensure_ascii=False)
    print(len(items), "названий,", len(reqs), "запросов")
    return [write("db-names-review", "db-names-review", reqs)]


# ── I. меры (08.12.2026): бытовые меры со всеми формами числа и подписи мер USDA на DE и ES ──
MEASURE_RULES = ("You translate food measures for the Happy Meal food diary into English, German and Spanish (Spain). "
    "Kind 'household': a Russian household measure word (with its Russian forms); give for each language the singular and the plural "
    "form a diary would show after a number (\"1 glass\" / \"2 glasses\", \"1 Glas\" / \"2 Gläser\", \"1 vaso\" / \"2 vasos\") and, "
    "if the language normally abbreviates it (tbsp, EL, cda.), the abbreviation; the same measure in every language must hold the same amount, "
    "so a Russian 'стакан' (250 ml glass) is a glass, not a cup. Kind 'usda': an English USDA portion description (for example "
    "\"cup, chopped\", \"slice (1 oz)\", \"medium (2-1/4\\\" dia)\"); translate it into German and Spanish keeping numbers, units in "
    "brackets and brand names exactly; a US cup stays a US cup (\"Tasse (US)\", \"taza (EE. UU.)\"). Keep it short like a button label.")
MEASURE_SCHEMA = {"type": "object", "additionalProperties": False, "required": ["items"], "properties": {"items": {"type": "array", "items": {
    "type": "object", "additionalProperties": False, "required": ["id", "en", "de", "es"], "properties": {"id": {"type": "string"},
        "en": {"type": "object", "additionalProperties": False, "required": ["one", "other", "abbr"], "properties": {"one": {"type": "string"}, "other": {"type": "string"}, "abbr": {"type": "string"}}},
        "de": {"type": "object", "additionalProperties": False, "required": ["one", "other", "abbr"], "properties": {"one": {"type": "string"}, "other": {"type": "string"}, "abbr": {"type": "string"}}},
        "es": {"type": "object", "additionalProperties": False, "required": ["one", "other", "abbr"], "properties": {"one": {"type": "string"}, "other": {"type": "string"}, "abbr": {"type": "string"}}}}}}}}


def measures():
    s = open(os.path.expanduser("/home/claude/wt-lang/meal-34/bot/household-ru.js"), encoding="utf-8").read()
    h = json.loads(s[s.index("{"):s.rindex("}") + 1])
    words = {}
    for m in h.get("measures", []):
        if m.get("unit"):
            words.setdefault(m["unit"], set()).update(m.get("forms", []))
    for u, forms in (h.get("unit_forms") or {}).items():
        words.setdefault(u, set()).update(forms)
    for x in (h.get("usual_measures") or []) + (h.get("food_measures") or []):
        if isinstance(x, dict) and x.get("unit"):
            words.setdefault(x["unit"], set())
    for w in ("г", "кг", "мл", "л", "шт", "ст. л.", "ч. л.", "порция", "кусок", "ломтик", "стакан", "чашка", "тарелка", "щепотка"):
        words.setdefault(w, set())
    m = json.loads(subprocess.run(["git", "show", "origin/meal-libraries:manifest.json"], capture_output=True, check=True).stdout)["libraries"]
    path = "data/" + m["usda"]["url"].split("/data/")[-1]
    raw = subprocess.run(["git", "show", "origin/meal-libraries:" + path], capture_output=True, check=True).stdout
    d = json.loads(gzip.decompress(raw) if path.endswith(".gz") else raw)
    mods = sorted({(p.get("modifier") or "").strip() for f in d["foods"] for p in f.get("portions", []) if (p.get("modifier") or "").strip()})
    items = [{"kind": "household", "key": w, "ru_forms": sorted(f)} for w, f in sorted(words.items())] + \
            [{"kind": "usda", "key": x} for x in mods]
    reqs, mp = [], {}
    for n, ch in enumerate(chunks(items, 60, 4000)):
        payload = []
        for j, x in enumerate(ch):
            payload.append({"id": f"m{j + 1}", "kind": x["kind"], ("ru" if x["kind"] == "household" else "en"): x["key"],
                            **({"ru_forms": x["ru_forms"]} if x.get("ru_forms") else {})})
            mp[f"u{n + 1:03d}:m{j + 1}"] = [x["kind"], x["key"]]
        reqs.append(req(f"u{n + 1:03d}", OPUS, MEASURE_RULES, "Items (JSON). For kind 'usda' put the English text into en.one and en.other, leave abbr empty; for German and Spanish put the label into one and other.\n\n" + lines(payload),
                        MEASURE_SCHEMA, 16000, cache=True))
    os.makedirs(f"{OUT}/measures", exist_ok=True)
    json.dump(mp, open(f"{OUT}/measures/map.json", "w", encoding="utf-8"), ensure_ascii=False)
    print(len(words), "бытовых мер,", len(mods), "подписей USDA,", len(reqs), "запросов")
    return [write("measures", "measures", reqs)]

if __name__ == "__main__":
    what = sys.argv[1] if len(sys.argv) > 1 else "all"
    if what == "all":   # первая волна; редактура перевода (дороже, Fable) — второй волной, когда виден расход первой
        stages = ru_audit() + bot_cases() + store() + technique() + libs()
    elif what == "names-measures":   # 08.12.2026: проверка названий баз (Fable 5.2) и перевод мер (Opus 5.5)
        stages = names_review() + measures()
    elif what == "review2":   # проверка перевода заново по словарю (07.12.2026): другая модель — Fable 5.2
        stages = tr_review("tr-review-2")
    elif what == "review":
        stages = tr_review()
    elif what == "wave2":   # редактура перевода, проба бота (шаг 2), дозапросы баз и техники
        stages = tr_review() + bot_run() + libs(only=names_missing(), stage="db-names-3", size=40, max_tokens=12000) + technique_retry()
    elif what == "bot-run":
        stages = bot_run()
    elif what == "bot-judge":
        stages = bot_judge()
    elif what == "cooking":
        stages = cooking()
    elif what == "cooking-retry":
        stages = cooking_retry()
    json.dump({"stages": stages}, open(f"{OUT}/run-stages.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
