#!/usr/bin/env python3
"""Пачка 3 раздела «Хранение и безопасность»: сырые продукты и чистота на кухне (03.12.2026).
4 карточки tip в конец справочника cooking любой версии; существующие id не трогает.
Запуск: python3 add.py data/cooking-X.json data/cooking-Y.json Y"""
import json, sys

NOT = r"калори|ккал|бжу|углевод|(^|\s)съел|(^|\s)поел|запиш|(^|\s)запис|(^|\s)удали"

SOURCES = [
 {"id": "bfr_vorkochen", "title": "BfR (Германия): сколько хранить приготовленную еду", "url": "https://www.bfr.bund.de/fragen-und-antworten/thema/vorkochen-fuer-mehrere-tage/"},
 {"id": "bfr_rohmilch", "title": "BfR (Германия): сырое молоко", "url": "https://www.bfr.bund.de/fragen-und-antworten/thema/infektionen-vermeiden-was-ist-beim-verzehr-von-rohmilch-zu-beachten/"},
 {"id": "fda_raw_milk", "title": "FDA (США): чем опасно сырое молоко", "url": "https://www.fda.gov/food/buy-store-serve-safe-food/raw-milk-misconceptions-and-danger-raw-milk-consumption"},
 {"id": "hc_sprouts", "title": "Минздрав Канады: ростки", "url": "https://www.canada.ca/en/health-canada/services/food-safety-fruits-vegetables/sprouts.html"},
 {"id": "hc_produce", "title": "Минздрав Канады: безопасность овощей и фруктов", "url": "https://www.canada.ca/en/health-canada/services/general-food-safety-tips/produce-safety.html"},
 {"id": "fda_produce", "title": "FDA (США): как выбирать и мыть овощи и фрукты", "url": "https://www.fda.gov/food/buy-store-serve-safe-food/selecting-and-serving-produce-safely"},
]

CARDS = [
 {"id": "tip-syroe-moloko",
  "said": r"(?=.*(сыр(ое|ого|ым)\s+молок|парн(ое|ого|ым)\s+молок|некипячен\S*\s+молок|непастеризован\S*\s+молок|молок\S*\s+(из-под коровы|с фермы|от коровы|с рынка|из автомата)|домашн\S*\s+молок))(?=.*(можно|опасн|безопас|вредн|пить|кипятить|надо ли|нужно ли|полезн|отравит))",
  "not": NOT,
  "answer": "Сырое, то есть не кипячёное и не пастеризованное, молоко может содержать опасные бактерии: об этом пишут FDA (США) и немецкий BfR. BfR советует пить такое молоко только после кипячения. Детям, беременным, пожилым и людям со слабым иммунитетом пить его без кипячения не стоит совсем.",
  "sources": ["fda_raw_milk", "bfr_rohmilch"]},
 {"id": "tip-rostki",
  "said": r"(?=.*(ростк\S*\s+(пшениц|маш|фасол|люцерн|редис|брокколи|гречк|сои|чечевиц)|проростк|микрозелен|ростки\s+(в салат|сыр)|пророщенн))(?=.*(можно|опасн|безопас|сыр|вредн|мыть|отравит|готовить|варить|бланшир))",
  "not": NOT + r"|картоф|картош|(^|\s)хран|срок",
  "answer": "Сырые и недоваренные ростки могут вызвать пищевое отравление. Минздрав Канады советует их хорошо прогреть и сырыми не есть, немецкий BfR тоже советует прогревать сырые ростки перед едой. Особенно это важно для детей, беременных, пожилых и людей со слабым иммунитетом.",
  "sources": ["hc_sprouts", "bfr_vorkochen"]},
 {"id": "tip-myt-ovoshchi",
  "said": r"(?=.*(ово(щ|щи|щей)|фрукт|ягод|зелен|салат(ные|ный)?\s+лист|яблок|огурц|помидор|морков|картош|картофел|виноград|клубник))(?=.*(мыть|помыть|промыть|мою|моют|отмыть|мыло|мылом|средств\S* для мыть|сод(а|ой)|уксус))(?=.*(как|нужно|надо|чем|можно|стоит|зачем|правильно|обязательно))",
  "not": NOT + r"|посуд|доск|руки|рук(ами)?\s|сковород|кастрюл|(^|\s)рис|киноа|круп|грибы",
  "answer": "Мой овощи и фрукты под проточной питьевой водой, даже если будешь их чистить: так советуют Минздрав Канады и FDA (США). Плотную кожуру, например у картофеля, моркови, дыни, потри щёткой. Мыло и средства для мытья не нужны: FDA предупреждает, что мыло впитывается в мякоть. Повреждённые места вырежи. Салат в закрытой упаковке с надписью «мытый» повторно мыть не нужно.",
  "sources": ["hc_produce", "fda_produce"]},
 {"id": "tip-razdelochnye-doski",
  "said": r"(?=.*(доск|досточк))(?=.*(сыр(ое|ого|ым)|мяс|куриц|рыб|овощ|хлеб|одн(а|ой|у)|разн(ые|ых)|отдельн|сколько|мыть|помыть|чистить|дезинфиц|деревянн|пластиков))",
  "not": NOT + r"|гладильн|шахмат|сноуборд|серф",
  "answer": "Для сырого мяса, птицы и рыбы держи отдельную доску, а для овощей, фруктов и готовой еды — другую: так советуют Минздрав Канады и FDA (США). Если доска одна, после сырого мяса мой её горячей водой с моющим средством, прежде чем резать на ней то, что не будешь готовить. Нож и руки мой так же.",
  "sources": ["hc_produce", "fda_produce"]},
]

def main(src, dst, version):
    d = json.load(open(src, encoding="utf-8"))
    have_s = {s["id"] for s in d["sources"]}
    d["sources"] += [s for s in SOURCES if s["id"] not in have_s]
    have_s = {s["id"] for s in d["sources"]}
    have_c = {c["id"] for c in d["cards"]}
    for c in CARDS:
        if c["id"] in have_c: continue
        c = dict(c, kind="tip", checked="2026-12-03")
        assert len(c["said"]) <= 400 and len(c["not"]) <= 400 and len(c["answer"]) <= 400, (c["id"], len(c["said"]), len(c["answer"]))
        assert all(s in have_s for s in c["sources"]), c["id"]
        d["cards"].append({k: c[k] for k in ("id", "kind", "said", "not", "answer", "sources", "checked")})
    d["version"] = version; d["date"] = "2026-12-03"
    json.dump(d, open(dst, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(len(d["cards"]), "карточек,", len(d["sources"]), "источников →", dst)

if __name__ == "__main__":
    main(*sys.argv[1:4])
