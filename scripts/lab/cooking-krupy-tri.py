#!/usr/bin/env python3
"""Правило Астамура 05.12.2026: карточка «Как готовить» отвечает — сколько варить, в какую воду класть, как понять готовность, что делать после.
Порция 2 — крупы. Общая карточка tip-krupa-voda (в какую воду, готовность, после варки) — по Whole Grains Council, Old Farmer's Almanac
и Betty Crocker; в карточки круп — готовность одной фразой; овсянке — в кипящую воду или молоко (Quaker, Almanac).
Манку не трогаем: у неё свой способ. Ложится на любую версию cooking после cooking-ovoshchi-tri.py.
Запуск: python3 cooking-krupy-tri.py data/cooking-X.json data/cooking-Y.json Y"""
import json, sys

GRAIN = r"(греч|(^|\s)рис(\s|$)|риса(\s|$)|рисом|пшен|булгур|перлов|перловк|киноа|кинва|ячнев|ячк|полб|(^|\s)круп)"
TIP = {"id": "tip-krupa-voda", "kind": "tip",
 "said": r"(?=.*" + GRAIN + r")(?=.*(холодн|кипящ|кипят|в какую воду|готовност|как понять|как узнать|сварил|разварил|слить|слей|сливать|постоять|настоять|после варки|вода не впитал|вода осталась|воды осталось))",
 "not": r"калори|ккал|бжу|белк|углевод|(^|\s)съел|(^|\s)поел|запиш|(^|\s)запис|(^|\s)удали|добав|манк|манн|овсян|геркулес|хлопь|мук|хран|холодильн|сколько дней|промыв|промыть|рисов\S* (уксус|бумаг|лапш)|остуд|охлад|остыв|на завтра|бульон|(^|\s)суп|картош",
 "answer": "Крупу засыпают в кипящую воду или заливают холодной и доводят до кипения вместе: годятся оба способа. Готова, когда вода впиталась, а зёрна мягкие. Если крупа готова, а вода осталась, слей лишнее. Потом сними с огня и дай постоять под крышкой 5–15 минут.",
 "sources": ["wgc", "almanac", "betty"],
 "checked": "2026-12-05"}
DONE = " Готова, когда вода впиталась, а зёрна мягкие; потом дай постоять под крышкой."
TAILS = {"grechka": DONE, "ris": DONE.replace("Готова", "Готов"), "psheno": DONE.replace("Готова", "Готово"), "bulgur": DONE.replace("Готова", "Готов"), "perlovka": DONE,
 "kinoa": DONE, "yachnevaya": DONE, "polba": DONE,
 "ovsyanka": " Хлопья засыпают в кипящую воду или молоко."}
ADD = {"ovsyanka": ["quaker", "almanac"]}

src, out, ver = sys.argv[1], sys.argv[2], sys.argv[3]
d = json.load(open(src, encoding="utf-8"))
ids = {s["id"] for s in d["sources"]}
assert {"wgc", "almanac", "betty", "quaker"} <= ids
cards = d["cards"]
if not any(c["id"] == TIP["id"] for c in cards):
    i = next(i for i, c in enumerate(cards) if c["kind"] == "tip")
    cards.insert(i, TIP)
done = set()
for c in cards:
    if c["id"] in TAILS:
        t = TAILS[c["id"]]
        if t.strip() not in c["answer"]:
            c["answer"] = c["answer"].rstrip() + t
        c["sources"] += [s for s in ADD.get(c["id"], []) if s not in c["sources"]]
        assert len(c["answer"]) <= 400, (c["id"], len(c["answer"]))
        c["checked"] = "2026-12-05"
        done.add(c["id"])
assert done == set(TAILS), set(TAILS) - done
d["version"] = ver
d["date"] = "2026-12-06"
json.dump(d, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(done), "карточек + tip-krupa-voda")
