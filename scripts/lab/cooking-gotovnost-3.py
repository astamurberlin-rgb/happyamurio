#!/usr/bin/env python3
"""Задача Астамура 11.12.2026, пачки 3–4 — морепродукты и яйца: температура креветок (FDA 63 °C, Минздрав Канады 74 °C),
подсказка «как понять, что яйцо готово» (белок и желток твёрдые; блюда из яиц 71 °C США / 74 °C Канада).
Рыба, мидии, раки, запечённая рыба уже отвечают на всё; у кальмаров и осьминога нет официальной температуры — не трогаем.
Ложится после cooking-gotovnost-2.py. Запуск: python3 cooking-gotovnost-3.py data/cooking-X.json data/cooking-Y.json Y"""
import json, sys

SRC = [
 {"id": "wa_doh_eggs", "title": "Минздрав штата Вашингтон: безопасность яиц", "url": "https://doh.wa.gov/bs/node/5987"},
]
NOTQ = r"калори|ккал|бжу|белк[аиу]|углевод|(^|\s)съел|(^|\s)поел|запиш|(^|\s)запис|(^|\s)удали|добав|хран|холодильн|сколько дней"
APPEND = {
 "krevetki": (" Внутри — 63 °C по нормам США, Минздрав Канады для ракообразных даёт 74 °C.", ["fda_seafood", "hc_temp"]),
}
TIPS = [
 {"id": "tip-yaica-gotovnost", "kind": "tip",
  "said": r"(?=.*(яйц|яиц|яичниц|омлет|болтунь|киш|фриттат))(?=.*(как понять|как узнать|готов[оаы]?(\s|$)|приготовил|недожар|недовар|жидк|сыров|температур|безопасн))",
  "not": NOTQ + r"|всмятку|пашот|в мешочек|перепел|сколько (минут|варить|жарить|времени)|как (с)?варить|скорлуп|майонез|тирамису|крем",
  "answer": "Яйцо готово, когда и белок, и желток твёрдые; болтунья — не жидкая. Омлет, запеканку, киш доводят до 71 °C внутри по нормам США, "
            "до 74 °C — по Минздраву Канады. Яйца с жидким желтком безопаснее брать пастеризованные; маленьким детям, пожилым и людям "
            "со слабым иммунитетом недоваренные яйца не советуют.",
  "sources": ["fda_egg_safety", "wa_doh_eggs", "hc_temp"], "checked": "2026-12-12"},
]

src, out, ver = sys.argv[1], sys.argv[2], sys.argv[3]
d = json.load(open(src, encoding="utf-8"))
ids = {s["id"] for s in d["sources"]}
d["sources"] += [s for s in SRC if s["id"] not in ids]
done = set()
for c in d["cards"]:
    i = c["id"]
    if i in APPEND:
        t, add = APPEND[i]
        if t.strip() not in c["answer"]:
            c["answer"] = c["answer"].rstrip() + t
        c["sources"] += [s for s in add if s not in c["sources"]]
        assert len(c["answer"]) <= 400, (i, len(c["answer"]))
        c["checked"] = "2026-12-12"
        done.add(i)
have = {c["id"] for c in d["cards"]}
first = next(k for k, c in enumerate(d["cards"]) if c["kind"] == "tip")
for t in reversed(TIPS):
    assert len(t["answer"]) <= 400
    if t["id"] not in have:
        d["cards"].insert(first, t)
assert done == set(APPEND)
S = {s["id"] for s in d["sources"]}
assert all(s in S for c in d["cards"] for s in c["sources"])
d["version"] = ver
d["date"] = "2026-12-12"
json.dump(d, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(done), "карточка +", len(TIPS), "подсказка")
