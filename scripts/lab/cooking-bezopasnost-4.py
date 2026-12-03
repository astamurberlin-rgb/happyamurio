#!/usr/bin/env python3
"""Пачка 4 раздела «Хранение и безопасность»: косточки абрикоса и даты на упаковке (03.12.2026).
2 карточки tip в конец справочника cooking любой версии; существующие id не трогает.
Запуск: python3 add.py data/cooking-X.json data/cooking-Y.json Y"""
import json, sys

NOT = r"калори|ккал|бжу|углевод|(^|\s)съел|(^|\s)поел|запиш|(^|\s)запис|(^|\s)удали"

SOURCES = [
 {"id": "efsa_apricot", "title": "EFSA (Европа): ядра абрикосовых косточек и цианид", "url": "https://www.efsa.europa.eu/en/press/news/160427"},
 {"id": "efsa_dates", "title": "EFSA (Европа): что значат «use by» и «best before»", "url": "https://www.efsa.europa.eu/en/safe2eat/food-date-labelling"},
 {"id": "hc_dates", "title": "Минздрав Канады: как читать даты на упаковке", "url": "https://www.canada.ca/en/health-canada/services/general-food-safety-tips/how-read-food-date-labels-packaging.html"},
 {"id": "hc_apricot", "title": "Минздрав Канады: цианид в ядрах абрикосовых косточек", "url": "https://www.canada.ca/en/health-canada/services/food-nutrition/reports-publications/food-safety/cyanide-bitter-apricot-kernels.html"},
]

CARDS = [
 {"id": "tip-abrikos-yadra",
  "said": r"(?=.*(абрикос|урюк))(?=.*(косточк|ядр|ядер|ядрышк|зернышк))(?=.*(можно|опасн|ядовит|отрав|сколько|вредн|полезн|синильн|цианид|амигдалин|b17|б17|витамин))",
  "not": NOT + r"|варень|компот|(^|\s)без косточ|вынуть|удалить|достать",
  "answer": "Сырые ядра абрикосовых косточек содержат амигдалин, из которого в организме образуется цианид. EFSA (Европа) считает, что взрослому за раз безопасно не больше трёх маленьких ядер, а малышу опасно даже одно маленькое. Минздрав Канады сообщает о тяжёлых отравлениях ими. Сами абрикосы есть безопасно. «Витамин B17» — это не витамин.",
  "sources": ["efsa_apricot", "hc_apricot"]},
 {"id": "tip-data-na-upakovke",
  "said": r"(?=.*(use by|best before|употребить до|использовать до|годен до|срок\S* годност|просроч|истек\S* срок|после срока|после даты|дат\S* на упаковк))(?=.*(можно|разниц|отлича|что значит|значит|опасн|есть ли|съесть|есть после|чем|какая))",
  "not": NOT + r"|открыт|вскрыт|начат|распечат",
  "answer": "Дата «использовать до» (use by) — про безопасность: мясо, рыбу, готовые салаты, молочное после неё не ешь, даже если на вид и запах всё в порядке, советует EFSA (Европа). Дата «лучше употребить до» (best before) — про качество: после неё крупы, макароны, консервы обычно безопасны, если упаковка закрыта и хранилась правильно. Так же пишет Минздрав Канады.",
  "sources": ["efsa_dates", "hc_dates"]},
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
        assert len(c["said"]) <= 400 and len(c["not"]) <= 400 and len(c["answer"]) <= 400, (c["id"], len(c["answer"]))
        assert all(s in have_s for s in c["sources"]), c["id"]
        d["cards"].append({k: c[k] for k in ("id", "kind", "said", "not", "answer", "sources", "checked")})
    d["version"] = version; d["date"] = "2026-12-03"
    json.dump(d, open(dst, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(len(d["cards"]), "карточек,", len(d["sources"]), "источников →", dst)

if __name__ == "__main__":
    main(*sys.argv[1:4])
