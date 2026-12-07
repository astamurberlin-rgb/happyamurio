#!/usr/bin/env python3
"""Сборка пакета 08.12.2026: проверка названий баз (Fable 5.2) и перевод мер (Opus 5.5). Claude · 08.12.2026

Названия: правки проверяющей модели, прошедшие сверку (не пусто, без кириллицы в EN/DE/ES), вносятся в db-names/<каталог>.names.json;
отметки — db-names-review/status.json: {каталог: {id: "проверено" | "посмотреть" | "не проверено"}}; все правки — changes.csv.
Меры: measures/household.json (бытовые меры: one/other/abbr по языкам), measures/usda.json (подпись USDA → de, es)."""
import csv, json, os, re

OUT = "api-batch"
CYR = re.compile(r"[А-Яа-яЁё]")
PRICE = {"claude-opus-5-5": (2, 10), "claude-fable-5-2": (4, 20)}


def results(path):
    data, stops, usd = {}, {}, 0.0
    for line in open(path, encoding="utf-8"):
        r = json.loads(line)
        stops[r["custom_id"]] = r.get("stop_reason")
        u, (pi, po) = r.get("usage") or {}, PRICE[r.get("model", "claude-fable-5-2")] if r.get("model") in PRICE else (0, 0)
        try:
            data[r["custom_id"]] = json.loads(r.get("text") or "")
        except Exception:
            pass
    return data, stops


def cost(path, model):
    pi, po = PRICE[model]
    usd = 0
    for line in open(path, encoding="utf-8"):
        u = json.loads(line).get("usage") or {}
        usd += (u.get("input_tokens", 0) * pi + u.get("cache_creation_input_tokens", 0) * pi * 2
                + u.get("cache_read_input_tokens", 0) * pi * 0.1 + u.get("output_tokens", 0) * po) / 1e6
    return usd


def names():
    mp = json.load(open(f"{OUT}/db-names-review/map.json", encoding="utf-8"))
    data, stops = results(f"{OUT}/db-names-review/db-names-review.results.jsonl")
    retry = f"{OUT}/db-names-review/db-names-retry.results.jsonl"
    if os.path.exists(retry):   # повтор обрезанных запросов по половине
        cut = {k for k, v in stops.items() if v != "end_turn"}
        mp = {k: v for k, v in mp.items() if k.split(":")[0] not in cut}
        mp.update(json.load(open(f"{OUT}/db-names-review/map-retry.json", encoding="utf-8")))
        d2, s2 = results(retry)
        stops = {k: v for k, v in stops.items() if k not in cut}
        data.update(d2); stops.update(s2)
    retry2 = f"{OUT}/db-names-review/db-names-retry2.results.jsonl"
    if os.path.exists(retry2):   # третий проход: пачки по 20
        cut = {k for k, v in stops.items() if v != "end_turn"}
        mp = {k: v for k, v in mp.items() if k.split(":")[0] not in cut}
        mp.update(json.load(open(f"{OUT}/db-names-review/map-retry2.json", encoding="utf-8")))
        d3, s3 = results(retry2)
        stops = {k: v for k, v in stops.items() if k not in cut}
        data.update(d3); stops.update(s3)
    files = {f.split(".")[0]: json.load(open(f"{OUT}/db-names/{f}", encoding="utf-8"))
             for f in os.listdir(f"{OUT}/db-names") if f.endswith(".names.json")}
    status = {c: {} for c in files}
    for ref, (cat, fid) in mp.items():
        status[cat][fid] = "проверено" if ref.split(":")[0] in data else "не проверено"
    rows, applied = [], 0
    for cid, d in data.items():
        for c in d.get("changes", []):
            ref = mp.get(f"{cid}:{c['id']}")
            if not ref:
                continue
            cat, fid = ref
            cur = files[cat]["names"].get(fid, {})
            new = c["text"].strip()
            ok = bool(new) and (c["lang"] == "ru" or not CYR.search(new)) and c["lang"] in cur
            rows.append({"catalog": cat, "id": fid, "lang": c["lang"], "before": cur.get(c["lang"], ""), "after": new,
                         "why": c["why"], "status": "принято" if ok else "отброшено сверкой"})
            status[cat][fid] = "посмотреть"
            if ok and cur.get(c["lang"]) != new:
                cur[c["lang"]] = new
                applied += 1
    for cat, d in files.items():
        d["reviewed"] = "Fable 5.2 · 08.12.2026"
        json.dump(d, open(f"{OUT}/db-names/{cat}.names.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    json.dump(status, open(f"{OUT}/db-names-review/status.json", "w", encoding="utf-8"), ensure_ascii=False)
    with open(f"{OUT}/db-names-review/changes.csv", "w", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=["status", "catalog", "id", "lang", "before", "after", "why"])
        w.writeheader()
        w.writerows(rows)
    cnt = {}
    for c in status.values():
        for v in c.values():
            cnt[v] = cnt.get(v, 0) + 1
    by_cat = {c: {k: sum(1 for v in s.values() if v == k) for k in ("проверено", "посмотреть", "не проверено")} for c, s in status.items()}
    return {"items": len(mp), "status": cnt, "by_cat": by_cat, "changes": len(rows), "applied": applied,
            "cut": sum(1 for v in stops.values() if v != "end_turn"), "requests": len(stops),
            "usd": cost(f"{OUT}/db-names-review/db-names-review.results.jsonl", "claude-fable-5-2")
                   + (cost(retry, "claude-fable-5-2") if os.path.exists(retry) else 0)
                   + (cost(retry2, "claude-fable-5-2") if os.path.exists(retry2) else 0)}


def measures():
    mp = json.load(open(f"{OUT}/measures/map.json", encoding="utf-8"))
    data, stops = results(f"{OUT}/measures/measures.results.jsonl")
    house, usda, missing = {}, {}, 0
    for ref, (kind, key) in mp.items():
        cid, iid = ref.split(":")
        it = next((x for x in (data.get(cid) or {}).get("items", []) if x["id"] == iid), None)
        if not it:
            missing += 1
            continue
        if kind == "household":
            house[key] = {l: it[l] for l in ("en", "de", "es")}
        else:
            usda[key] = {"de": it["de"]["one"], "es": it["es"]["one"]}
    json.dump({"note": "Бытовые меры Meal: форма после 1 (one) и после других чисел (other), сокращение (abbr). Opus 5.5 · 08.12.2026",
               "measures": house}, open(f"{OUT}/measures/household.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    json.dump({"note": "Подписи мер USDA (поле modifier) на немецком и испанском; английский — оригинал USDA. Opus 5.5 · 08.12.2026",
               "labels": usda}, open(f"{OUT}/measures/usda.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    return {"household": len(house), "usda": len(usda), "missing": missing, "cut": sum(1 for v in stops.values() if v != "end_turn"),
            "usd": cost(f"{OUT}/measures/measures.results.jsonl", "claude-opus-5-5"),
            "examples": {k: house[k] for k in list(house)[:0] + [k for k in ("стакан", "кусок", "ломтик", "зубчик", "ст. л.") if k in house]}}


if __name__ == "__main__":
    s = {"names": names(), "measures": measures()}
    json.dump(s, open(f"{OUT}/names-measures.summary.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(json.dumps({k: {kk: vv for kk, vv in v.items() if kk not in ("by_cat", "examples")} for k, v in s.items()}, ensure_ascii=False))
