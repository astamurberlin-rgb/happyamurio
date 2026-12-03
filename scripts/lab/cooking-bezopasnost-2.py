#!/usr/bin/env python3
"""Пачка 2 раздела «Хранение и безопасность»: прогрев и холодильник (03.12.2026).
6 карточек tip в конец справочника cooking любой версии; существующие id не трогает.
Запуск: python3 add.py data/cooking-X.json data/cooking-Y.json Y"""
import json, sys

NOT = r"калори|ккал|бжу|углевод|(^|\s)съел|(^|\s)поел|запиш|(^|\s)запис|(^|\s)удали"
TEMP = r"(температур|градус|прожар|термометр|до какой|готов\S* внутри|розов\S* внутри)"

SOURCES = [
 {"id": "bfr_vorkochen", "title": "BfR (Германия): сколько хранить приготовленную еду", "url": "https://www.bfr.bund.de/fragen-und-antworten/thema/vorkochen-fuer-mehrere-tage/"},
 {"id": "bfr_kuehlen", "title": "BfR (Германия): как правильно хранить в холодильнике", "url": "https://www.bfr.bund.de/fragen-und-antworten/thema/korrektes-kuehlen-von-lebensmitteln-im-privathaushalt/"},
 {"id": "hc_leftovers", "title": "Минздрав Канады: как хранить остатки еды", "url": "https://www.canada.ca/en/health-canada/services/general-food-safety-tips/food-safety-tips-leftovers.html"},
 {"id": "hc_storage_chart", "title": "Минздрав Канады: таблица хранения в холодильнике и морозилке", "url": "https://www.canada.ca/en/health-canada/services/general-food-safety-tips/safe-food-storage.html"},
 {"id": "bzfe_lagern", "title": "BZfE (Германия): как хранить продукты дома", "url": "https://www.bzfe.de/kueche-und-alltag/kochen/lebensmittel-richtig-lagern"},
 {"id": "fda_cold_facts", "title": "FDA (США): термометр для холодильника и правило 2 часов", "url": "https://www.fda.gov/food/buy-store-serve-safe-food/refrigerator-thermometers-cold-facts-about-food-safety"},
]

CARDS = [
 {"id": "tip-krolik-temp",
  "said": r"(?=.*(кролик|крольчат|(^|\s)заяц|зайчатин|зайц))(?=.*" + TEMP + ")",
  "not": NOT + r"|(^|\s)хран|срок",
  "answer": "Кролика доводят до 70–74 °C в самой толстой части. Немецкий BfR советует для мяса не меньше 70 °C во всех частях хотя бы 2 минуты, Минздрав Канады для зайца и мелкой дичи указывает 74 °C. Проверяй термометром.",
  "sources": ["bfr_vorkochen", "hc_temp"]},
 {"id": "tip-baranina-temp",
  "said": r"(?=.*(баранин|ягнят|ягнен|баран(ья|ью|ий|ей|ьи|ьих)\s))(?=.*" + TEMP + ")",
  "not": NOT + r"|(^|\s)хран|срок",
  "answer": "Кусок баранины Минздрав Канады считает безопасным от 63 °C внутри: это слабая прожарка, средняя — 71 °C, полная — 77 °C. Фарш и котлеты из баранины — 71 °C. Немецкий BfR в общем совете для мяса строже: не меньше 70 °C во всех частях хотя бы 2 минуты.",
  "sources": ["hc_temp", "bfr_vorkochen"]},
 {"id": "tip-razogrev-ostatkov",
  "said": r"(?=.*(разогре|подогре|(^|\s)греть|прогре))(?=.*(остатк|вчерашн|(^|\s)ед(у|а)(\s|$)|блюд|(^|\s)суп|борщ|соус|плов|котлет|рагу|сколько раз|температур|до какой|повторн|второй раз|дважды))",
  "not": NOT + r"|духовк|сковород|(^|\s)масл|гриль|аэрогрил|детск|смес(ь|и)|бутылочк|(^|\s)воду|(^|\s)вод(а|ы)(\s|$)",
  "answer": "Остатки еды разогревай до горячего во всей толще: Минздрав Канады указывает 74 °C, немецкий BfR — не меньше 70 °C хотя бы 2 минуты. Супы и соусы доводи до кипения, помешивая. Разогревай столько, сколько съешь: недоеденное после разогрева Минздрав Канады советует выбросить. В микроволновке на середине перемешай еду.",
  "sources": ["hc_leftovers", "bfr_vorkochen"]},
 {"id": "tip-midii-ne-raskrylis",
  "said": r"(?=.*(мид(ия|ии|ий|иям|иями)|ракушк|вонголе|устриц|моллюск))(?=.*((не|нет)\s+(рас|от)кр|закрыт|не\s+раскрыва|не\s+открыва))",
  "not": NOT + r"|как открыть|чем открыть|открыть устриц",
  "answer": "Мидии и другие ракушки, которые не раскрылись при варке, выброси: так советуют FDA (США) и Минздрав Канады. Ещё до варки выброси ракушки с треснувшей или разбитой створкой, советует FDA.",
  "sources": ["fda_seafood", "hc_temp"]},
 {"id": "tip-holodilnik-temp",
  "said": r"(?=.*(холодильник|морозилк|морозильн))(?=.*(температур|градус|режим|сколько ставить|какую ставить|на сколько ставить))",
  "not": NOT + r"|размор|оттаи|оттая",
  "answer": "Холодильник держи не выше 4 °C, морозилку — при −18 °C или ниже: так советуют Минздрав Канады и FDA (США). Немецкий BfR называет предел 7 °C, а лучше 5 °C. Проверяй градусником в разных местах: обычно холоднее всего внизу у задней стенки, теплее всего в двери.",
  "sources": ["hc_storage_chart", "fda_cold_facts", "bfr_vorkochen", "bzfe_lagern"]},
 {"id": "tip-eda-na-stole",
  "said": r"(?=.*(на столе|комнатн|без холодильник|вне холодильник|в тепле|на жаре|в жару|на пикник|в машине|не в холодильник))(?=.*(сколько|можно ли|долго|час))(?=.*(сто(ять|ит|ит)|лежать|лежит|простоит|пролежит|оставить|оставлять|хранит|держать|продержит))",
  "not": NOT + r"|всю ночь|до утра|хлеб|банан|картош|картофел|лук|чеснок|помидор|томат|яблок|мук|круп|сахар|масло подсолнеч",
  "answer": "Скоропортящуюся еду — мясо, рыбу, яйца, молочное, готовые блюда — не держи при комнатной температуре дольше 2 часов, а если жарче 32 °C, то дольше 1 часа: так советуют FDA (США) и Минздрав Канады. Потом убери её в холодильник, а то, что простояло дольше, выбрось.",
  "sources": ["fda_cold_facts", "hc_leftovers"]},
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
        assert len(c["said"]) <= 400 and len(c["not"]) <= 400 and len(c["answer"]) <= 400, c["id"]
        assert all(s in have_s for s in c["sources"]), c["id"]
        d["cards"].append({k: c[k] for k in ("id", "kind", "said", "not", "answer", "sources", "checked")})
    d["version"] = version; d["date"] = "2026-12-03"
    json.dump(d, open(dst, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(len(d["cards"]), "карточек,", len(d["sources"]), "источников →", dst)

if __name__ == "__main__":
    main(*sys.argv[1:4])
