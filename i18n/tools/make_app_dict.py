#!/usr/bin/env python3
"""Словари языка для одного приложения: <папка выпуска>/i18n/en.json, de.json, es.json.

  python3 i18n/tools/make_app_dict.py sport sport-46

Берёт строки этого приложения из i18n/work/strings.json и переводы из i18n/en.json, de.json, es.json.
Формат для shared/happy-i18n.js: {"v":1, "lang", "exact": {русский: перевод}, "tpl": [[русский с {…}, перевод], …]}.
Claude · 05.12.2026
"""
import json, os, re, sys

app, release = sys.argv[1], sys.argv[2]
# все строки трёх приложений: общие экраны и подписи в Sport иногда собраны из тех же слов, что в Day и Meal
strings = json.load(open("i18n/work/strings.json", encoding="utf-8"))
strings.sort(key=lambda s: app not in s["apps"])   # свои строки — первыми
PH = re.compile(r"\{[^{}]*\}")
os.makedirs(os.path.join(release, "i18n"), exist_ok=True)
for lang in ("en", "de", "es"):
    tr = json.load(open(f"i18n/{lang}.json", encoding="utf-8"))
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
            # «Было · {дата}»: на экране части через « · » переводятся по одной — слову нужна своя строка
            rp, op = ru.split(" · "), out.split(" · ")
            if len(rp) > 1 and len(rp) == len(op):
                derived += [(a.strip(), b.strip()) for a, b in zip(rp, op) if not PH.search(a) and a.strip()]
        else:
            exact.setdefault(ru, out)
    for a, b in derived:   # после настоящих строк: выведенная не заменяет точную
        exact.setdefault(a, b)
    path = os.path.join(release, "i18n", f"{lang}.json")
    json.dump({"v": 1, "lang": lang, "app": app, "exact": exact, "tpl": tpl}, open(path, "w", encoding="utf-8"),
              ensure_ascii=False, separators=(",", ":"))
    print(path, len(exact), "строк,", len(tpl), "с подстановками,", os.path.getsize(path) // 1024, "КБ")
