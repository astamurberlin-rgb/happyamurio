#!/usr/bin/env python3
"""Правило Астамура 06.12.2026: в карточке варки — в какую воду класть (холодную или кипящую) и какой огонь дальше
(сильный всё время или довести до кипения и убавить). Порция 1: картофель, тыква, бобовые.
Картофель — America's Test Kitchen, Food52, The Takeout; тыква — Лайфхакер, 24СМИ; бобовые — Университет Мэна,
Университет штата Колорадо, Университет штата Канзас (чечевица). Ложится после cooking-krupy-tri.py.
Запуск: python3 cooking-rezhim-1.py data/cooking-X.json data/cooking-Y.json Y"""
import json, sys

SRC = [
 {"id": "atk_potato", "title": "America's Test Kitchen: как варить картофель", "url": "https://www.americastestkitchen.com/how-tos/5964-boiling-potatoes"},
 {"id": "food52_potato", "title": "Food52: как варить картофель", "url": "https://food52.com/blog/25487-how-to-boil-potatoes"},
 {"id": "takeout_veg_water", "title": "The Takeout: в холодную или горячую воду класть овощи", "url": "https://www.thetakeout.com/2015833/boiling-vegetables-hot-cold-water/"},
 {"id": "colostate_beans", "title": "Университет штата Колорадо: как варить сухую фасоль", "url": "https://extension.colostate.edu/resource/cooking-dry-beans/"},
 {"id": "kstate_lentils", "title": "Университет штата Канзас: как варить чечевицу", "url": "https://www.k-state.edu/lafene/services/nutrition/cooking/Cooking_Lentils.pdf"},
]
LEG = " Залей водой, доведи до кипения, потом убавь огонь до слабого."
LEG2 = " Залей свежей водой, доведи до кипения, потом убавь огонь до слабого."
REPL = {
 "kartofel": ("По Университету штата Монтана картофель кубиками 1–2 дюйма клади в кипящую воду и вари 20–30 минут, целый — 30–40 минут. Для пюре из небольших кубиков можно начать с холодной воды.",
              "Обычно картофель заливают холодной водой, доводят до кипения и варят на слабом огне: так он варится равномерно. По Университету штата Монтана кубики 1–2 дюйма можно класть и в кипящую воду: 20–30 минут, целый картофель — 30–40 минут."),
 "tykva": ("Тыкву кусками кладут в кипящую воду и варят на слабом огне",
           "Тыкву кусками кладут в кипящую воду: с холодной тоже сварится, но часть сладости уйдёт в воду. После закипания варят на слабом огне"),
}
for k in ("fasol-chernaya", "fasol-belaya", "fasol-pinto", "fasol-lima"):
    REPL[k] = ("Воду после замачивания слей, вари в свежей. Первые 30 минут вари на бурном кипении, потом убавь огонь.",
               "Воду после замачивания слей, залей фасоль свежей водой и доведи до кипения. Первые 30 минут вари на сильном огне, на бурном кипении, потом убавь огонь до слабого.")
TAIL = {"chechevica": " Залей водой, доведи до кипения на сильном огне, потом убавь до слабого и вари, иногда помешивая.",
        "nut": LEG2, "gorokh": LEG, "mash": LEG, "vigna": LEG, "soya": LEG2, "boby": LEG2}
ADD = {"kartofel": ["atk_potato", "food52_potato", "takeout_veg_water"], "tykva": ["smi24_tykva"],
       "chechevica": ["kstate_lentils", "umaine"]}
for k in ("nut", "gorokh", "mash", "vigna", "soya", "boby", "fasol-chernaya", "fasol-belaya", "fasol-pinto", "fasol-lima"):
    ADD[k] = ["umaine", "colostate_beans"]

src, out, ver = sys.argv[1], sys.argv[2], sys.argv[3]
d = json.load(open(src, encoding="utf-8"))
ids = {s["id"] for s in d["sources"]}
d["sources"] += [s for s in SRC if s["id"] not in ids]
ids = {s["id"] for s in d["sources"]}
done = set()
for c in d["cards"]:
    i = c["id"]
    if i in REPL:
        a, b = REPL[i]
        if b not in c["answer"]:
            assert a in c["answer"], i
            c["answer"] = c["answer"].replace(a, b)
    if i in TAIL and TAIL[i].strip() not in c["answer"]:
        c["answer"] = c["answer"].rstrip() + TAIL[i]
    if i in REPL or i in TAIL:
        for s in ADD.get(i, []):
            assert s in ids, s
            if s not in c["sources"]:
                c["sources"].append(s)
        assert len(c["answer"]) <= 400, (i, len(c["answer"]))
        c["checked"] = "2026-12-06"
        done.add(i)
assert done == set(REPL) | set(TAIL), (set(REPL) | set(TAIL)) - done
d["version"] = ver
json.dump(d, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(done), "карточек")
