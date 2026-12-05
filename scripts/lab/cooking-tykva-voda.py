#!/usr/bin/env python3
"""Тыква: в какую воду класть и как понять, что сварилась (05.12.2026, «да» Астамура; правило: карточка отвечает «сколько, в какую воду, как проверить готовность»).
Дописывает в карточку tykva, что тыкву кладут в кипящую воду, и добавляет карточку tip-tykva-voda
(ответ на «в холодную или кипящую воду класть тыкву») первой среди tip. Ложится на любую версию cooking.
Запуск: python3 cooking-tykva-voda.py data/cooking-X.json data/cooking-Y.json Y"""
import json, sys

SOURCES = [
 {"id": "illinois_pumpkin", "title": "Университет Иллинойса: как готовить тыкву", "url": "https://extension.illinois.edu/gardening/preparing-pumpkin"},
 {"id": "diabetes_au_pumpkin", "title": "Diabetes Australia: как готовить тыкву", "url": "https://www.diabetesaustralia.com.au/blog/cooking-with-pumpkin/"},
 {"id": "goodto_pumpkin_mash", "title": "GoodTo: пюре из тыквы", "url": "https://www.goodto.com/recipes/pumpkin-mash"},
 {"id": "smi24_tykva", "title": "24СМИ: как правильно варить тыкву", "url": "https://24smi.org/article/440818-miagkaia-aromatnaia-ne-kasha-kak-pravilno-varit-ty.html"},
]
TIP = {"id": "tip-tykva-voda", "kind": "tip",
 "said": r"(?=.*тыкв)(?=.*(холодн|кипящ|кипят|горяч|какую воду|в какой воде|в каку))",
 "not": r"калори|ккал|бжу|белк|углевод|(^|\s)съел|(^|\s)поел|запиш|(^|\s)запис|(^|\s)удали|добав|семечк|семен|(^|\s)сок|суп|каш|запек|запеч|духовк|жар|хран|холодильн",
 "answer": "Тыкву кладут в уже кипящую воду: в холодной она теряет сок. Посолить можно сразу. Дальше вари на слабом огне под крышкой около 20 минут, до мягкости.",
 "sources": ["lh_tykva", "illinois_pumpkin", "smi24_tykva"],
 "checked": "2026-12-05"}
TYKVA = "Тыкву кусками кладут в кипящую воду и варят на слабом огне под крышкой около 20 минут, замороженную — примерно столько же, по другим данным около 15. На пару — 20–25 минут. Куски больше 2–3 см варятся дольше. Готова, когда стала мягкой и вилка или нож легко входит в кусок. Потом сразу слей воду и дай кускам стечь в дуршлаге."
TIP3 = {"id": "tip-tykva-posle", "kind": "tip",
 "said": r"(?=.*тыкв)(?=.*(слить|слива|сольешь|слью|дуршлаг|откинуть|откидыва|после варки|оставить в воде|оставлять в воде|в отваре))",
 "not": r"калори|ккал|бжу|белк|углевод|(^|\s)съел|(^|\s)поел|запиш|(^|\s)запис|(^|\s)удали|добав|семечк|семен|(^|\s)сок|запек|запеч|духовк|жар|хран|холодильн",
 "answer": "Да, воду после варки сразу слей или достань куски шумовкой: готовую тыкву в воде не оставляют. Для пюре дай ей хорошо стечь в дуршлаге, встряхнув пару раз.",
 "sources": ["lh_tykva", "goodto_pumpkin_mash"],
 "checked": "2026-12-05"}
TIP2 = {"id": "tip-tykva-gotovnost", "kind": "tip",
 "said": r"(?=.*тыкв)(?=.*(готовност|готова(\s|$)|сварил(ась|а)?(\s|$)|проверить|как понять|как узнать|вилк|проткн|недоварил|не сварил))",
 "not": r"калори|ккал|бжу|белк|углевод|(^|\s)съел|(^|\s)поел|запиш|(^|\s)запис|(^|\s)удали|добав|семечк|семен|(^|\s)сок|запек|запеч|духовк|жар|хран|холодильн|созрел|спел|убирать|грядк",
 "answer": "Тыква сварилась, когда стала мягкой: вилка или нож легко входит в кусок. Обычно это около 20 минут после закипания, крупные куски — дольше.",
 "sources": ["lh_tykva", "diabetes_au_pumpkin", "illinois_pumpkin"],
 "checked": "2026-12-05"}

src, out, ver = sys.argv[1], sys.argv[2], sys.argv[3]
d = json.load(open(src, encoding="utf-8"))
have = {s["id"] for s in d["sources"]}
d["sources"] += [s for s in SOURCES if s["id"] not in have]
cards = d["cards"]
for c in cards:
    if c["id"] == "tykva":
        c["answer"] = TYKVA
        c["sources"] = c["sources"] + [s for s in ["illinois_pumpkin", "diabetes_au_pumpkin", "goodto_pumpkin_mash"] if s not in c["sources"]]
        c["checked"] = "2026-12-05"
if not any(c["id"] == TIP["id"] for c in cards):
    i = next(i for i, c in enumerate(cards) if c["kind"] == "tip")
    cards.insert(i, TIP)
if not any(c["id"] == TIP3["id"] for c in cards):
    i = next(i for i, c in enumerate(cards) if c["kind"] == "tip")
    cards.insert(i, TIP3)
if not any(c["id"] == TIP2["id"] for c in cards):
    i = next(i for i, c in enumerate(cards) if c["kind"] == "tip")
    cards.insert(i, TIP2)
for c in cards:
    assert len(c["answer"]) <= 400 and len(c["said"]) <= 400 and len(c.get("not") or "") <= 400, c["id"]
d["version"] = ver
d["date"] = "2026-12-05"
json.dump(d, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(cards), "карточек")
