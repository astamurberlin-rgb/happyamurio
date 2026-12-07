#!/usr/bin/env python3
"""Отметки строк перевода: проверено / посмотреть / устарело (названия с 08.12.2026). Claude · 07.12.2026

  python3 i18n/tools/status.py review   — собрать проверку Fable 5.2 (api-batch/tr-review-2): правки со сверкой → accepted.json
  python3 i18n/tools/status.py status   — отметки всех строк → i18n/status.json и i18n/status.csv

Отметки:
  approved («проверено»)  — вторая модель (Fable 5.2) прочитала строку и согласилась без правок, автопроверки чистые;
  ai («посмотреть»)       — перевод от модели без подтверждения: вторая модель нашла ошибку и поправила, или правку отбросила
                           сверка, или строка не проверялась, или автопроверка нашла замечание — смотреть человеку;
  stale («устарело»)     — русский оригинал поменялся после перевода: перевод сделан для старой фразы.
Устаревание видно по отпечатку русской фразы (ru_sha): он записывается в момент перевода и сверяется с нынешним текстом.
"""
import csv, hashlib, json, os, re, sys

WORK, OUT = "i18n/work", "api-batch/tr-review-2"
LANGS = ("en", "de", "es")
PH = re.compile(r"\{[^{}]*\}")
TAG = re.compile(r"</?([a-zA-Z][a-zA-Z0-9]*)\b[^>]*>")
CYR = re.compile(r"[А-Яа-яЁё]")
sha = lambda s: hashlib.sha1(s.encode("utf-8")).hexdigest()[:12]


def parsed(path):
    data = {}
    for line in open(path, encoding="utf-8"):
        r = json.loads(line)
        try:
            data[r["custom_id"]] = json.loads(r.get("text") or "")
        except Exception:
            pass
    return data


def review():
    strings = {s["key"]: s for s in json.load(open(f"{WORK}/strings.json", encoding="utf-8"))}
    cur = {l: json.load(open(f"i18n/{l}.json", encoding="utf-8")) for l in LANGS}
    mp = json.load(open(f"{OUT}/map.json", encoding="utf-8"))
    data = parsed(f"{OUT}/tr-review-2.results.jsonl")
    accepted, rows, flagged = {}, [], {}
    for cid, d in data.items():
        for c in d.get("changes", []):
            k = mp.get(f"{cid}:{c['id']}")
            if not k or c["lang"] not in LANGS or k not in strings:
                continue
            ru, new = strings[k]["ru"], c["text"].strip()
            ok = (bool(new) and sorted(PH.findall(new)) == sorted(PH.findall(ru))
                  and sorted(t.lower() for t in TAG.findall(new)) == sorted(t.lower() for t in TAG.findall(ru))
                  and not CYR.search(new)
                  and not (c["lang"] == "de" and re.search(r"\bIhnen\b|[a-zäöüß,] (Sie|Ihre?[mnrs]?)\b", new))
                  and not (c["lang"] == "es" and re.search(r"\busted(es)?\b", new, re.I)))
            flagged.setdefault(k, []).append(c["lang"])
            rows.append({"key": k, "lang": c["lang"], "ru": ru, "before": cur[c["lang"]].get(k, ""), "after": new,
                         "why": c["why"], "status": "принято" if ok else "отброшено сверкой"})
            if ok:
                accepted.setdefault(k, {})[c["lang"]] = new
    json.dump(accepted, open(f"{OUT}/accepted.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    json.dump({"reviewed": sorted(set(mp.values())), "flagged": flagged,
               "requests": len(set(k.split(":")[0] for k in mp)), "answered": len(data)},
              open(f"{OUT}/reviewed.json", "w", encoding="utf-8"), ensure_ascii=False)
    with open(f"{OUT}/changes.csv", "w", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=["status", "lang", "ru", "before", "after", "why", "key"])
        w.writeheader()
        w.writerows(rows)
    print("правок", len(rows), "принято", sum(len(v) for v in accepted.values()), "ответов", len(data), "из", len(set(k.split(":")[0] for k in mp)))


def status():
    strings = json.load(open(f"{WORK}/strings.json", encoding="utf-8"))
    tr = {l: json.load(open(f"i18n/{l}.json", encoding="utf-8")) for l in LANGS}
    rv = json.load(open(f"{OUT}/reviewed.json", encoding="utf-8")) if os.path.exists(f"{OUT}/reviewed.json") else {"reviewed": [], "flagged": {}}
    reviewed, flagged = set(rv["reviewed"]), rv["flagged"]
    issues = set(json.load(open(f"{WORK}/check.json", encoding="utf-8")).get("issues", {}))
    old = json.load(open("i18n/status.json", encoding="utf-8")) if os.path.exists("i18n/status.json") else {}
    out, counts = {}, {"approved": 0, "ai": 0, "stale": 0, "missing": 0}
    for s in strings:
        k, h = s["key"], sha(s["ru"])
        if k not in tr["en"]:
            st = "missing"
        elif k in old and old[k].get("ru_sha") and old[k]["ru_sha"] != h:
            st = "stale"      # перевод сделан для прежней русской фразы
        elif k in reviewed and k not in flagged and k not in issues:
            st = "approved"
        else:
            st = "ai"
        # отпечаток русской фразы сохраняем от момента перевода: у устаревшей строки он остаётся прежним
        out[k] = {"status": st, "ru_sha": old[k]["ru_sha"] if st == "stale" else h}
        counts[st] += 1
    json.dump(out, open("i18n/status.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    names = {"approved": "проверено", "ai": "посмотреть", "stale": "устарело", "missing": "нет перевода"}
    with open("i18n/status.csv", "w", encoding="utf-8", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(["key", "status", "ru", "en", "de", "es"])
        for s in strings:
            k = s["key"]
            w.writerow([k, names[out[k]["status"]], s["ru"]] + [tr[l].get(k, "") for l in LANGS])
    print(json.dumps(counts, ensure_ascii=False))


if __name__ == "__main__":
    {"review": review, "status": status}[sys.argv[1]]()
