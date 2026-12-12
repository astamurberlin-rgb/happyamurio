#!/usr/bin/env python3
"""Задача Астамура 11.12.2026, пачка 2 — птица: как понять готовность без термометра и вилка норм
(США и Канада 74 °C, Британия и Ирландия 75 °C; розовый цвет у птицы не показатель). Ложится после cooking-gotovnost-1.py.
Источники: FoodSafety.gov, Минздрав Канады, Food Standards Scotland, safefood (Ирландия), Мичиганский университет.
Запуск: python3 cooking-gotovnost-2.py data/cooking-X.json data/cooking-Y.json Y"""
import json, sys

SRC = [
 {"id": "fss_cooking", "title": "Food Standards Scotland: как готовить безопасно", "url": "https://www.foodstandards.gov.scot/consumers/food-safety/at-home/cooking-food"},
 {"id": "safefood_check", "title": "safefood (Ирландия): как проверить, что мясо готово", "url": "https://www.safefood.net/food-safety/check-meat-cooked"},
 {"id": "msu_poultry_color", "title": "Мичиганский университет: цвет приготовленной птицы", "url": "https://www.canr.msu.edu/news/the_color_of_poultry"},
]
NOTQ = r"калори|ккал|бжу|белк|углевод|(^|\s)съел|(^|\s)поел|запиш|(^|\s)запис|(^|\s)удали|добав|хран|холодильн|сколько дней"
NOSIGN = " Без термометра: проткни самую толстую часть — сок прозрачный, мясо горячее насквозь и без розового."
NEW = {
 "kurica": ("Курица и индейка готовы, когда в самой толстой части 74 °C (США, Канада), по британским и ирландским нормам — 75 °C. "
            "Целую тушку Минздрав Канады доводит до 82 °C. Мерь вдали от кости." + NOSIGN +
            " Но цвет обманчив: птица бывает розовой и при 74 °C, а светлой — и недоваренной.",
            ["fss_cooking", "safefood_check", "msu_poultry_color"]),
}
APPEND = {
 "zapek-kurica": (" Без термометра: проткни ногу между голенью и бедром — сок прозрачный, без розового.", ["fss_cooking", "safefood_check"]),
 "kurica-varka": (" Без термометра: проткни толстую часть — сок прозрачный, без розового.", ["fss_cooking", "safefood_check"]),
 "utka": (NOSIGN, ["fss_cooking", "safefood_check"]),
}
TIPS = [
 {"id": "tip-ptica-rozovaya", "kind": "tip",
  "said": r"(?=.*(кур|курин|индей|птиц|утк|утин|гус|цыпл|бедр|окороч|крыл|голен))(?=.*(розов|красн|кровь|кровян|сыров|цвет|сок))",
  "not": NOTQ + r"|фарш|котлет|(^|\s)сок(а|ом)? (из|с)|соус|маринад|курага|кукуруз|скорлуп|желт|(?=.*(куриц|курин|ножк|бедр|цыпл|грудк|у кост|косточк))(?=.*розов)",
  "answer": "Розовый цвет у птицы сам по себе не значит, что она сырая: у молодой курицы у кости, у копчёной и с гриля мясо бывает розоватым и при 74 °C. "
            "А светлое мясо бывает недоваренным. Надёжно — термометр: 74–75 °C в самой толстой части. Без него — сок прозрачный, мясо горячее насквозь.",
  "sources": ["msu_poultry_color", "fss_cooking", "safefood_check", "foodsafety"], "checked": "2026-12-11"},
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
S = {s["id"] for s in d["sources"]}
assert all(s in S for c in d["cards"] for s in c["sources"])
d["version"] = ver
d["date"] = "2026-12-11"
json.dump(d, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(done), "карточек +", len(TIPS), "подсказка")
