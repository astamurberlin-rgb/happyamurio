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
    exact, tpl = {}, []
    for s in strings:
        out = tr.get(s["key"], "").strip()
        if not out:
            continue
        if PH.search(s["ru"]):
            tpl.append([s["ru"], out])
            # значок или число отдельным узлом: «{icon} Пустая тренировка» на экране — текст «Пустая тренировка»
            m, n = re.fullmatch(r"(\{[^{}]*\})\s*([^{}]+)", s["ru"]), re.fullmatch(r"([^{}]+?)\s*(\{[^{}]*\})", s["ru"])
            if m and out.startswith(m.group(1)):
                exact.setdefault(m.group(2).strip(), out[len(m.group(1)):].strip())
            elif n and out.endswith(n.group(2)):
                exact.setdefault(n.group(1).strip(), out[:-len(n.group(2))].strip())
        else:
            exact.setdefault(s["ru"], out)
    # перевод по месту (i18n/context.json, 13.12.2026): место ставит data-i18n-ctx в разметке
    ctx = {}
    if os.path.exists("i18n/context.json"):
        for place, words in json.load(open("i18n/context.json", encoding="utf-8")).items():
            if isinstance(words, dict):
                got = {ru: w[lang] for ru, w in words.items() if isinstance(w, dict) and w.get(lang)}
                if got:
                    ctx[place] = got
    path = os.path.join(release, "i18n", f"{lang}.json")
    json.dump({"v": 1, "lang": lang, "app": app, "exact": exact, "tpl": tpl, **({"ctx": ctx} if ctx else {})}, open(path, "w", encoding="utf-8"),
              ensure_ascii=False, separators=(",", ":"))
    print(path, len(exact), "строк,", len(tpl), "с подстановками,", os.path.getsize(path) // 1024, "КБ")
