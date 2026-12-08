#!/usr/bin/env python3
"""Словари языка для одного приложения: <папка выпуска>/i18n/en.json, de.json, es.json.

  python3 i18n/tools/make_app_dict.py sport ../happyamurio/sport-46
  python3 i18n/tools/make_app_dict.py meal  ../happyamurio/meal-34      # ещё названия продуктов и меры USDA

Берёт строки этого приложения из i18n/work/strings.json и переводы из i18n/en.json, de.json, es.json.
Формат для shared/happy-i18n.js: {"v":2, "lang", "exact": {русский: перевод}, "tpl": [[русский с {…}, перевод], …],
  "forms": {русская форма слова после числа: [после 1, после других чисел]}, "extra": [доп. файлы словаря]}.
forms — из i18n/plural-nouns.json (слова интерфейса) и api-batch/measures/household.json (бытовые меры; русские формы —
из <папка>/bot/household-ru.js, если он есть). Для Meal ещё <папка>/i18n/names.<язык>.json — названия продуктов из баз
(русское название → перевод; своё название базы на её языке — как есть) и "usda": подпись меры USDA → перевод.

Подписи, выбранные по ширине экрана (i18n/work/width-locks.json), сверяются: не совпало — сборка останавливается.
Claude · 05.12.2026, формы числа, защита ширины, названия и меры — 08.12.2026
"""
import gzip, json, os, re, subprocess, sys

app, release = sys.argv[1], sys.argv[2]
LANGS = ("en", "de", "es")
strings = json.load(open("i18n/work/strings.json", encoding="utf-8"))
strings.sort(key=lambda s: app not in s["apps"])   # свои строки — первыми
PH = re.compile(r"\{[^{}]*\}")
TAG = re.compile(r"<[^<>]+>")
TR = {l: json.load(open(f"i18n/{l}.json", encoding="utf-8")) for l in LANGS}

# ── защита подписей по ширине экрана ──
locks = json.load(open("i18n/work/width-locks.json", encoding="utf-8"))["locks"]
bad = [f"{k} [{l}]: «{TR[l].get(k)}» вместо «{v}»" for k, lock in locks.items() for l, v in lock.items()
       if l in LANGS and TR[l].get(k) != v]
if bad:
    sys.exit("СТОП: подпись, выбранная по ширине экрана, изменилась (менять только по слову Астамура):\n  " + "\n  ".join(bad))

# ── формы числа ──
ABBR = {"г", "кг", "мл", "л", "шт", "ст. л.", "ч. л.", "дес. л."}
def plural_forms():
    out = {l: {} for l in LANGS}
    for n in json.load(open("i18n/plural-nouns.json", encoding="utf-8"))["nouns"].values():
        for f in n["forms"]:
            for l in LANGS:
                out[l].setdefault(f.lower(), [n[l]["one"], n[l]["other"]])
    house = json.load(open("api-batch/measures/household.json", encoding="utf-8"))["measures"]
    ru_forms = {u: {u} for u in house}
    hp = os.path.join(release, "bot", "household-ru.js")
    if os.path.exists(hp):
        s = open(hp, encoding="utf-8").read()
        h = json.loads(s[s.index("{"):s.rindex("}") + 1])
        for m in h.get("measures", []):
            if m.get("unit") in ru_forms:
                ru_forms[m["unit"]].update(m.get("forms", []))
        for u, forms in (h.get("unit_forms") or {}).items():
            if u in ru_forms:
                ru_forms[u].update(forms)
    for u, forms in ru_forms.items():
        for l in LANGS:
            x = house[u][l]
            pair = [x["abbr"], x["abbr"], 1] if u in ABBR and x["abbr"] else [x["one"], x["other"], 1]   # 1 — мера: после неё может идти продукт
            for f in forms:
                out[l].setdefault(f.lower(), pair)
    return out

# ── названия продуктов из баз (только Meal) ──
def git_show(path):
    return subprocess.run(["git", "show", path], capture_output=True, check=True).stdout

def catalog_rows():
    """(каталог, id, {язык: название}) — как api-batch/make_extra.py libs(); каталоги из ветки meal-libraries не меняются."""
    m = json.loads(git_show("origin/meal-libraries:manifest.json"))["libraries"]
    def load(k):
        path = "data/" + m[k]["url"].split("/data/")[-1]
        raw = git_show("origin/meal-libraries:" + path)
        return json.loads(gzip.decompress(raw) if path.endswith(".gz") else raw)
    rows = []
    d = load("bls"); rows += [("bls", f[0], {"de": f[2], "en": f[3], "ru": f[1]}) for f in d["f"]]
    d = load("usda"); rows += [("usda", str(f["id"]), f["names"]) for f in d["foods"]]
    d = load("mext"); rows += [("mext", str(f["id"]), f["names"]) for f in d["foods"]]
    d = load("kfct"); rows += [("kfct", str(f["c"]), f["n"]) for f in d["foods"]]
    for k in ("kav2", "home2"):
        d = load(k); rows += [(k.rstrip("2"), f[0], {"ru": f[1]}) for f in d["f"]]
    d = load("desserts3"); rows += [("desserts", f["id"], {"ru": f["titleRu"]}) for f in d["foods"]]
    d = load("sweet-preserves"); rows += [("preserves", f["id"], {"ru": f["titleRu"]}) for f in d["foods"]]
    d = load("supplements"); rows += [("supplements", f["id"], {"ru": f["name"]}) for f in d["templates"]]
    d = load("recipes"); rows += [("recipes", f["id"], {"ru": f["t"]}) for f in d["recipes"]]
    d = load("uzbek2")
    rows += [("uzbek", f["id"], f.get("names") or {"ru": f["n"]}) for f in d["foods"]]
    rows += [("uzbek-ingredients", f["id"], f["names"]) for f in d["ingredientCatalog"]["foods"]]
    return rows

FRESH = re.compile(r"([,—]\s*)сыр(ой|ая|ое|ые)(?=\s*(?:,|\(|$|ягод|плод|лист))")
FRESH_NOT = re.compile(r"(картоф|батат|топинамбур|ямс|маниок|кассав|таро|квашен|солен|маринов|сушен|сух|вялен|заморож|консерв|пюре|сок|тест|фарш|мука)")

def names():
    tr = {}
    for p in os.listdir("api-batch/db-names"):
        if p.endswith(".names.json"):
            d = json.load(open(f"api-batch/db-names/{p}", encoding="utf-8"))
            tr[d["catalog"]] = d["names"]
    fixes = json.load(open("api-batch/ru-fixes/bez-masla.json", encoding="utf-8"))["names"]
    # русские названия, которые Meal ставит сам поверх каталога (<папка>/search-names.js): USDA без ru и MEXT
    sn = os.path.join(release, "search-names.js")
    local = {"usda": {}, "mext": {}}
    if os.path.exists(sn):
        js = "global.window=global;require(process.argv[1]);const M=window.MealSearchNames;console.log(JSON.stringify({usda:M.USDA_RU,mext:M.MEXT_RU}))"
        local = json.loads(subprocess.run(["node", "-e", js, os.path.abspath(sn)], capture_output=True, check=True, text=True).stdout)
    out, n = {l: {} for l in LANGS}, 0
    for cat, fid, native in catalog_rows():
        native = {l: v.strip() for l, v in (native or {}).items() if isinstance(v, str) and v.strip()}
        t = {**native, **{l: v for l, v in tr.get(cat, {}).get(fid, {}).items() if v and v.strip()}}
        ru = [x for x in (native.get("ru"), t.get("ru"), fixes.get(cat, {}).get(fid), local.get(cat, {}).get(str(fid))) if x]
        if not ru:
            continue
        n += 1
        # Meal показывает фрукты и овощи «свежий», а не «сырой» (index.html freshName, 33.10) — тот же перевод и для этого вида
        ru += [FRESH.sub(lambda m: m.group(1) + "свеж" + {"ой": "ий", "ая": "ая", "ое": "ее", "ые": "ие"}[m.group(2)], r)
               for r in ru if not FRESH_NOT.search(r.lower().replace("ё", "е"))]
        for l in LANGS:
            if t.get(l):
                for r in ru:
                    out[l].setdefault(r.strip(), t[l].strip())
    # встроенные продукты Meal, которых нет в базах (i18n/builtin-foods.json) — поверх: у них своё русское название
    for ru, t in json.load(open("i18n/builtin-foods.json", encoding="utf-8"))["names"].items():
        for l in LANGS:
            out[l][ru] = t[l]
    return out, n

forms = plural_forms()
extra, usda = {}, {}
if app == "sport":
    # техника упражнений (api-batch/technique-v2) — отдельным файлом, грузится только в Sport
    tech = json.load(open("api-batch/technique-v2/technique.json", encoding="utf-8"))["strings"]
    for l in LANGS:
        path = os.path.join(release, "i18n", f"technique.{l}.json")
        json.dump({"v": 1, "lang": l, "exact": {ru: t[l] for ru, t in tech.items()}}, open(path, "w", encoding="utf-8"),
                  ensure_ascii=False, separators=(",", ":"))
        print(path, len(tech), "строк техники,", os.path.getsize(path) // 1024, "КБ")
        extra[l] = ["technique"]
if app == "meal":
    nm, count = names()
    for l in LANGS:
        path = os.path.join(release, "i18n", f"names.{l}.json")
        json.dump({"v": 1, "lang": l, "exact": nm[l]}, open(path, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        print(path, len(nm[l]), "названий из", count, "продуктов,", os.path.getsize(path) // 1024, "КБ")
        extra[l] = ["names"]
    # русские правки названий поверх каталога (каталоги в meal-libraries не меняются): «обжаренный без жира» → «без масла»
    fx = json.load(open("api-batch/ru-fixes/bez-masla.json", encoding="utf-8"))
    path = os.path.join(release, "name-fixes.js")
    open(path, "w", encoding="utf-8").write(
        "/* Русские правки названий продуктов поверх каталогов: food-libraries.js меняет название по id при чтении каталога,\n"
        " * сам каталог (ветка meal-libraries) не меняется. " + fx["note"] + "\n"
        " * Файл собирает i18n/tools/make_app_dict.py (ветка i18n-translations) — руками не править. */\n"
        "window.MealNameFixes=" + json.dumps(fx["names"], ensure_ascii=False, separators=(",", ":")) + ";\n")
    print(path, sum(len(v) for v in fx["names"].values()), "названий")
    lab = json.load(open("api-batch/measures/usda.json", encoding="utf-8"))["labels"]
    usda = {l: {k: v[l] for k, v in lab.items() if v.get(l)} for l in ("de", "es")}

os.makedirs(os.path.join(release, "i18n"), exist_ok=True)
for lang in LANGS:
    tr = TR[lang]
    exact, tpl, derived = {}, [], []
    EMPTY = re.compile(r"^\s*<(\w+)[^>]*></\1>\s*")   # «<i></i> Совпадает»: точка-значок отдельным узлом, на экране текст «Совпадает»
    for s in strings:
        out = tr.get(s["key"], "").strip()
        if not out:
            continue
        ru = s["ru"]
        if EMPTY.match(ru) and EMPTY.match(out):
            ru, out = EMPTY.sub("", ru), EMPTY.sub("", out)
        if PH.search(ru):
            tpl.append([ru, out])
            # значок или число отдельным узлом: «{icon} Пустая тренировка» на экране — текст «Пустая тренировка»
            m, n = re.fullmatch(r"(\{[^{}]*\})\s*([^{}]+)", ru), re.fullmatch(r"([^{}]+?)\s*(\{[^{}]*\})", ru)
            if m and out.startswith(m.group(1)):
                derived.append((m.group(2).strip(), out[len(m.group(1)):].strip()))
            elif n and out.endswith(n.group(2)):
                derived.append((n.group(1).strip(), out[:-len(n.group(2))].strip()))
            # «<b>В остальное время</b> — меньше <b>{kcal}</b> ккал…»: на экране каждый кусок между тегами — свой текст;
            # кусок к куску, если теги и подстановки стоят на тех же местах (08.12.2026)
            if TAG.search(ru) and TAG.search(out):
                rf, of = TAG.split(ru), TAG.split(out)
                if len(rf) == len(of) and all(bool(PH.fullmatch(a.strip())) == bool(PH.fullmatch(b.strip())) for a, b in zip(rf, of)):
                    derived += [(a.strip(), b.strip()) for a, b in zip(rf, of)
                                if a.strip() and not PH.search(a) and re.search("[А-Яа-яЁё]", a)]
            # «Было · {дата}»: на экране части через « · » переводятся по одной — слову нужна своя строка
            rp, op = ru.split(" · "), out.split(" · ")
            if len(rp) > 1 and len(rp) == len(op):
                derived += [(a.strip(), b.strip()) for a, b in zip(rp, op) if not PH.search(a) and a.strip()]
        else:
            exact.setdefault(ru, out)
            if TAG.search(ru) and TAG.search(out):   # то же для строк с тегами без подстановок
                rf, of = TAG.split(ru), TAG.split(out)
                if len(rf) == len(of):
                    derived += [(a.strip(), b.strip()) for a, b in zip(rf, of) if a.strip() and re.search("[А-Яа-яЁё]", a)]
    for a, b in derived:   # после настоящих строк: выведенная не заменяет точную
        exact.setdefault(a, b)
    for a, t in json.load(open("i18n/extra-strings.json", encoding="utf-8"))["strings"].items():   # части, собранные кодом
        if PH.search(a):
            tpl.append([a, t[lang]])
        else:
            exact.setdefault(a, t[lang])
    d = {"v": 2, "lang": lang, "app": app, "exact": exact, "tpl": tpl, "forms": forms[lang]}
    if extra.get(lang):
        d["extra"] = extra[lang]
    if usda.get(lang):
        d["usda"] = usda[lang]
    path = os.path.join(release, "i18n", f"{lang}.json")
    json.dump(d, open(path, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(path, len(exact), "строк,", len(tpl), "с подстановками,", len(forms[lang]), "форм числа,",
          os.path.getsize(path) // 1024, "КБ")
