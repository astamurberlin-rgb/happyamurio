#!/usr/bin/env python3
"""Задача Астамура 11.12.2026 (Todoist «Бот Meal · как проверить готовность продуктов»): как понять, что мясо готово,
и безопасная температура внутри. Пачка 1 — мясо и фарш: говядина (две шкалы — безопасность и поварская прожарка),
фарш (цвет не показатель), свинина и запечённая свинина (розоватость при 63 °C — норма).
Источники: America's Test Kitchen, ThermoWorks (прожарка), Университет Аризоны, Мичиганский университет (фарш, свинина),
Университет Северной Дакоты (свинина). Ложится на cooking 1.9.5.
Запуск: python3 cooking-gotovnost-1.py data/cooking-X.json data/cooking-Y.json Y"""
import json, sys

SRC = [
 {"id": "atk_steak", "title": "America's Test Kitchen: степени прожарки стейка", "url": "https://www.americastestkitchen.com/lessons/articles/1268-steak-doneness-chart"},
 {"id": "thermoworks_steak", "title": "ThermoWorks: температура стейка по прожарке", "url": "https://thermoworks.com/blogs/thermoblog/steak-temperature-guide"},
 {"id": "arizona_ground_beef", "title": "Университет Аризоны: как готовить говяжий фарш", "url": "https://extension.arizona.edu/publication/cooking-recommendations-ground-beef"},
 {"id": "msu_hamburger", "title": "Мичиганский университет: гамбургер до 71 °C", "url": "https://www.canr.msu.edu/news/cook_hamburger_to_160_degrees"},
 {"id": "msu_pork", "title": "Мичиганский университет: сочная и безопасная свинина", "url": "https://www.canr.msu.edu/news/cooking_pork_so_that_it_is_juicy_and_safe_to_eat"},
 {"id": "ndsu_pork", "title": "Университет Северной Дакоты: новые нормы для свинины", "url": "https://www.ag.ndsu.edu/news/newsreleases/2011/may-23-2011/new-pork-cooking-guidelines-similar-for-beef"},
]
NEW = {
 "govyadina": ("Безопасность и прожарка — разные шкалы. Кусок говядины безопасен от 63 °C внутри (в США — ещё 3 минуты отдыха). "
   "Минздрав Канады так называет слабую прожарку, средняя у него — 71 °C, полная — 77. Повара — по центру после отдыха: "
   "с кровью — около 50 °C, слабая — 52–57, средняя — 57–63, средне-полная — 63–68, полная — от 68 °C. "
   "Мерь сбоку до центра. У поваров «с кровью» и «слабая» — ниже 63 °C.",
   ["atk_steak", "thermoworks_steak"]),
}
APPEND = {
 "farsh": (" По цвету не понять: фарш может стать серым уже около 55 °C, а постный остаётся розовым и при 71 °C. "
           "Проверяй термометром в середине котлеты.", ["arizona_ground_beef", "msu_hamburger"]),
 "svinina": (" При 63 °C свинина может остаться розоватой — это нормально, если термометр показал нужную температуру.",
             ["msu_pork", "ndsu_pork"]),
 "zapek-svinina": (" Розоватый цвет при 63 °C — норма.", ["msu_pork", "ndsu_pork"]),
}

NOTQ = r"калори|ккал|бжу|белк|углевод|(^|\s)съел|(^|\s)поел|запиш|(^|\s)запис|(^|\s)удали|добав|хран|холодильн|сколько дней"
TIPS = [
 {"id": "tip-farsh-cvet", "kind": "tip",
  "said": r"(?=.*(фарш|котлет|бургер|тефтел|фрикадел|люля))(?=.*(сер(ая|ый|ое|ые)|розов|красн|цвет|кровь|сыров))",
  "not": NOTQ,
  "answer": "По цвету готовность фарша не понять: он может стать серым уже около 55 °C, а постный остаётся розовым и при 71 °C. "
            "Котлеты из говядины или свинины готовы, когда в середине 71 °C, из курицы или индейки — 74 °C. Проверяй термометром.",
  "sources": ["arizona_ground_beef", "msu_hamburger", "foodsafety", "hc_temp"], "checked": "2026-12-11"},
 {"id": "tip-svinina-rozovaya", "kind": "tip",
  "said": r"(?=.*(свин|корейк|карбонад|отбивн))(?=.*(розов|красн|кровь|сыров|цвет))",
  "not": NOTQ + r"|фарш|котлет",
  "answer": "Кусок свинины при 63 °C внутри и 3 минутах отдыха может остаться розоватым — это нормально, если термометр показал эту температуру (нормы США). "
            "Минздрав Канады советует 71 °C. Свиной фарш и котлеты — только 71 °C.",
  "sources": ["msu_pork", "ndsu_pork", "hc_temp"], "checked": "2026-12-11"},
 {"id": "tip-stejk-prozharka", "kind": "tip",
  "said": r"(?=.*(стейк|говяд|ростбиф|телят))(?=.*(с кровью|прожар|медиум|рэр|rare|medium|well))",
  "not": NOTQ + r"|фарш|котлет|сколько (минут|времени|жар|готов)|как (по)?жарить|на сковород|в духовк|гриль",
  "answer": NEW["govyadina"][0],
  "sources": ["atk_steak", "thermoworks_steak", "foodsafety", "hc_temp"], "checked": "2026-12-11"},
]

src, out, ver = sys.argv[1], sys.argv[2], sys.argv[3]
d = json.load(open(src, encoding="utf-8"))
ids = {s["id"] for s in d["sources"]}
d["sources"] += [s for s in SRC if s["id"] not in ids]
done = set()
for c in d["cards"]:
    i = c["id"]
    if i in NEW:
        c["answer"], add = NEW[i]
    elif i in APPEND:
        t, add = APPEND[i]
        if t.strip() not in c["answer"]:
            c["answer"] = c["answer"].rstrip() + t
    else:
        continue
    c["sources"] += [s for s in add if s not in c["sources"]]
    assert len(c["answer"]) <= 400, (i, len(c["answer"]))
    c["checked"] = "2026-12-11"
    done.add(i)
have = {c["id"] for c in d["cards"]}
first = next(k for k, c in enumerate(d["cards"]) if c["kind"] == "tip")
for t in reversed(TIPS):
    if t["id"] not in have:
        d["cards"].insert(first, t)
assert done == set(NEW) | set(APPEND), (set(NEW) | set(APPEND)) - done
d["version"] = ver
d["date"] = "2026-12-11"
json.dump(d, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(done), "карточек")
