#!/usr/bin/env python3
"""Собирает ответы второго пакета в файлы и короткую сводку (api-batch/summary.json).

  python3 api-batch/collect_extra.py     — всё, что уже пришло
Claude · 05.12.2026
"""
import subprocess, collections, csv, glob, json, os, re

OUT = "api-batch"
CYR = re.compile(r"[А-Яа-яЁё]")
# цены пакета за 1 млн токенов: вход, запись в кэш на час (×2) и на 5 минут (×1.25), чтение кэша, ответ
PRICE = {"claude-opus-5-5": (2, 4, 2.5, 0.10, 10), "claude-fable-5-2": (4, 8, 5, 0.10, 20), "claude-haiku-5-5": (0.05, 0.10, 0.0625, 0.005, 0.25)}
strings = {s["key"]: s for s in json.load(open("i18n/work/strings.json", encoding="utf-8"))}
# строки, которые видели аудит и редактура (до правки русских текстов 05.12.2026): ключи прежних формулировок
for s in json.load(open(f"{OUT}/strings-audited.json", encoding="utf-8")):
    strings.setdefault(s["key"], s)


def results(path):
    if not os.path.exists(path):
        return None
    return [json.loads(l) for l in open(path, encoding="utf-8") if l.strip()]


def parsed(path):
    out, broken = {}, 0
    for r in results(path) or []:
        try:
            out[r["custom_id"]] = json.loads(r["text"])
        except Exception:
            broken += 1
    return out, broken


def cost():
    per = {}
    for p in sorted(glob.glob(f"{OUT}/*/*.results.jsonl")) + sorted(glob.glob("i18n/work/*.results.jsonl")):
        usd = 0
        for r in results(p):
            u, pr = r.get("usage") or {}, PRICE.get(r.get("model") or "", PRICE["claude-opus-5-5"])
            cc = u.get("cache_creation") or {}
            usd += (u.get("input_tokens", 0) * pr[0] + cc.get("ephemeral_1h_input_tokens", 0) * pr[1]
                    + cc.get("ephemeral_5m_input_tokens", 0) * pr[2] + u.get("cache_read_input_tokens", 0) * pr[3]
                    + u.get("output_tokens", 0) * pr[4]) / 1e6
        per[os.path.basename(p).split(".")[0]] = round(usd, 3)
    return per


def audit():
    data, broken = parsed(f"{OUT}/ru-audit/ru-audit.results.jsonl")
    if not data:
        return None
    mp = json.load(open(f"{OUT}/ru-audit/map.json", encoding="utf-8"))
    rows = []
    for cid, d in data.items():
        for f in d.get("findings", []):
            k = mp.get(f"{cid}:{f['id']}")
            if not k:
                continue
            s = strings[k]
            rows.append({"key": k, "app": "/".join(s["apps"]), "rule": f["rule"], "ru": s["ru"], "problem": f["problem"], "fix": f["fix"],
                         "where": "; ".join(s["where"][:3])})
    with open(f"{OUT}/ru-audit/findings.csv", "w", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=["rule", "app", "ru", "problem", "fix", "key", "where"])
        w.writeheader()
        w.writerows(sorted(rows, key=lambda r: (r["rule"], r["app"], r["key"])))
    terms, _ = parsed(f"{OUT}/ru-audit/ru-terms.results.jsonl")
    groups = (terms.get("terms") or {}).get("groups", []) if terms else []
    json.dump(groups, open(f"{OUT}/ru-audit/terms.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    return {"findings": len(rows), "by_rule": collections.Counter(r["rule"] for r in rows).most_common(),
            "by_app": collections.Counter(r["app"] for r in rows).most_common(), "term_groups": len(groups), "broken": broken}


def technique():
    data, broken = parsed(f"{OUT}/technique/technique.results.jsonl")
    if not data:
        return None
    again, _ = parsed(f"{OUT}/technique/technique-2.results.jsonl")
    data.update(again)
    mp = json.load(open(f"{OUT}/technique/map.json", encoding="utf-8"))
    src = json.load(open("assets/exercise-library/v2/technique.json", encoding="utf-8"))
    got = {}
    for cid, d in data.items():
        for it in d.get("items", []):
            p = mp.get(f"{cid}:{it['id']}")
            if p:
                got[p] = it
    stats = {"strings": len(mp), "translated": len(got), "broken": broken, "cyrillic_left": 0}
    for lang in ("en", "de", "es"):
        t = json.loads(json.dumps(src))
        for p, it in got.items():
            keys = p.split(".")
            node = t["items"]
            for k in keys[:-1]:
                node = node[int(k)] if isinstance(node, list) else node[k]
            last = keys[-1]
            val = it[lang].strip()
            if CYR.search(val):
                stats["cyrillic_left"] += 1
            if isinstance(node, list):
                node[int(last)] = val
            else:
                node[last] = val
        t["language"] = lang
        t["translatedFrom"] = "ru · Claude Opus 5.5, пакет 05.12.2026 · статус пунктов как в русском (черновик, ждёт тренера)"
        json.dump(t, open(f"{OUT}/technique/technique.{lang}.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    return stats


def db_names():
    mp = json.load(open(f"{OUT}/db-names/map.json", encoding="utf-8"))
    out, total, done, bad, broken = {}, 0, 0, 0, 0
    extra = {}
    for f in glob.glob(f"{OUT}/db-names/map-*.json"):
        extra.update(json.load(open(f, encoding="utf-8")))
    for part in ("db-names-1", "db-names-2", "db-names-3"):
        data, b = parsed(f"{OUT}/db-names/{part}.results.jsonl")
        broken += b
        if part == "db-names-3":
            mp = {**mp, **extra}
        for cid, d in data.items():
            for it in d.get("items", []):
                ref = mp.get(f"{cid}:{it['id']}")
                if not ref:
                    continue
                cat, fid, need = ref
                rec = out.setdefault(cat, {}).setdefault(fid, {})
                for l in need:
                    v = (it.get(l) or "").strip()
                    if v and (l == "ru" or not CYR.search(v)):
                        rec[l] = v
                        done += 1
                    else:
                        bad += 1
    total = sum(len(v[2]) for k, v in mp.items() if not k.startswith("m-"))
    if not out:
        return None
    for cat, recs in out.items():
        json.dump({"catalog": cat, "note": "Недостающие языки названий · Claude Opus 5.5, пакет 05.12.2026 · каталог в ветке meal-libraries не менялся",
                   "names": recs}, open(f"{OUT}/db-names/{cat}.names.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    return {"needed": total, "translated": done, "missing_or_bad": total - done, "broken_requests": broken,
            "by_catalog": {c: len(v) for c, v in out.items()}}


def store():
    data, broken = parsed(f"{OUT}/store/store.results.jsonl")
    if not data:
        return None
    res = {"broken": broken}
    if "privacy" in data:
        for l in ("en", "de", "es"):
            open(f"{OUT}/store/privacy.{l}.html", "w", encoding="utf-8").write(data["privacy"][l])
        res["privacy_notes"] = data["privacy"]["notes"]
    if "store" in data:
        s = data["store"]
        json.dump(s, open(f"{OUT}/store/app-store.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        res["texts"] = len(s["apps"])
        res["policy_gaps"] = s["policy_gaps"]
        res["store_risks"] = s["store_risks"]
        over = [f'{a["app"]}/{a["lang"]}: {f}' for a in s["apps"] for f, lim in (("name", 30), ("subtitle", 30), ("promo", 170), ("keywords", 100))
                if len(a[f]) > lim]
        res["over_limit"] = over
    return res


PH = re.compile(r"\{[^{}]*\}")
TAG = re.compile(r"</?([a-zA-Z][a-zA-Z0-9]*)\b[^>]*>")


def review():
    data, broken = parsed(f"{OUT}/tr-review/tr-review.results.jsonl")
    if not data:
        return None
    mp = json.load(open(f"{OUT}/tr-review/map.json", encoding="utf-8"))
    cur = {l: json.load(open(f"i18n/{l}.json", encoding="utf-8")) for l in ("en", "de", "es")}
    # «было» — перевод до редактуры: при повторной сборке файлы уже исправлены, поэтому берём его из прошлого changes.csv
    old_before, old_ru = {}, {}
    if os.path.exists(f"{OUT}/tr-review/changes.csv"):
        for r in csv.DictReader(open(f"{OUT}/tr-review/changes.csv", encoding="utf-8")):
            old_before[(r["key"], r["lang"])] = r["before"]
            old_ru[r["key"]] = r["ru"]   # русский текст мог измениться после аудита (05.12.2026): строка остаётся в отчёте
    accepted, rows, rejected = {}, [], 0
    for cid, d in data.items():
        for c in d.get("changes", []):
            k = mp.get(f"{cid}:{c['id']}")
            if not k or c["lang"] not in cur:
                continue
            ru, new = (strings.get(k) or {}).get("ru") or old_ru.get(k, ""), c["text"].strip()
            before = old_before.get((k, c["lang"]), cur[c["lang"]].get(k, ""))
            ok = (sorted(PH.findall(new)) == sorted(PH.findall(ru)) and sorted(t.lower() for t in TAG.findall(new)) == sorted(t.lower() for t in TAG.findall(ru))
                  and not CYR.search(new) and new and not (c["lang"] == "de" and re.search(r"\bIhnen\b|[a-zäöüß,] (Sie|Ihre?[mnrs]?)\b", new))
                  and not (c["lang"] == "es" and re.search(r"\busted(es)?\b", new, re.I)))
            rows.append({"key": k, "lang": c["lang"], "ru": ru, "before": before, "after": new, "why": c["why"], "status": "принято" if ok else "отброшено сверкой"})
            if ok:
                accepted.setdefault(k, {})[c["lang"]] = new
            else:
                rejected += 1
    json.dump(accepted, open(f"{OUT}/tr-review/accepted.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    with open(f"{OUT}/tr-review/changes.csv", "w", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=["status", "lang", "ru", "before", "after", "why", "key"])
        w.writeheader()
        w.writerows(rows)
    import random
    random.seed(5)
    good = [r for r in rows if r["status"] == "принято" and len(r["ru"]) < 120 and r["before"] != r["after"]]
    return {"accepted": sum(len(v) for v in accepted.values()), "rejected": rejected, "broken": broken,
            "by_lang": dict(collections.Counter(r["lang"] for r in rows if r["status"] == "принято")),
            "examples": random.sample(good, min(10, len(good)))}


def cooking():
    """Справочник «Как готовить»: файлы того же вида, что каталог cooking, с переведёнными ответами и подписями источников."""
    data, broken = parsed(f"{OUT}/cooking/cooking.results.jsonl")
    if not data:
        return None
    more, _ = parsed(f"{OUT}/cooking/cooking-2.results.jsonl")
    data.update(more)
    mp = json.load(open(f"{OUT}/cooking/map.json", encoding="utf-8"))
    src = json.loads(subprocess.check_output(["git", "show", f"origin/meal-libraries:{mp['version']}"]))
    got = {}
    for cid, d in data.items():
        for it in d.get("items", []):
            ref = mp["items"].get(f"{cid}:{it['id']}")
            if ref:
                got[tuple(ref)] = it
    NUM = re.compile(r"\d+(?:[.,]\d+)?")
    overrides = json.load(open(f"{OUT}/cooking/overrides.json", encoding="utf-8")) if os.path.exists(f"{OUT}/cooking/overrides.json") else {}
    issues, out = [], {}
    for lang in ("en", "de", "es"):
        cards, sources = [], []
        for c in src["cards"]:
            t = (got.get(("answer", c["id"])) or {}).get(lang, "").strip()
            nums_ru = sorted(x.replace(",", ".") for x in NUM.findall(c["answer"]))
            nums_tr = sorted(x.replace(",", ".") for x in NUM.findall(t))
            if not t:
                issues.append([lang, c["id"], "нет перевода"])
            elif len(t) > 400:
                issues.append([lang, c["id"], f"длиннее 400 знаков ({len(t)})"])
            elif CYR.search(t):
                issues.append([lang, c["id"], "кириллица"])
            elif nums_ru != nums_tr:
                issues.append([lang, c["id"], f"числа {nums_ru} → {nums_tr}"])
            ov = (overrides.get(lang) or {}).get(c["id"])
            if ov and ov[0] in t:   # ручная правка длины (05.12.2026): переживает пересборку
                t = t.replace(ov[0], ov[1])
                issues[:] = [i for i in issues if not (i[0] == lang and i[1] == c["id"] and "длиннее" in i[2])]
            cards.append({"id": c["id"], "answer": t})
        for x in src["sources"]:
            t = (got.get(("source", x["id"])) or {}).get(lang, "").strip() if CYR.search(x["title"]) else x["title"]
            sources.append({"id": x["id"], "title": t or x["title"]})
        out[lang] = {"schema": "happy.cooking.i18n.v1", "lang": lang, "of": mp["version"], "cards": cards, "sources": sources}
        json.dump(out[lang], open(f"{OUT}/cooking/cooking.{lang}.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    with open(f"{OUT}/cooking/issues.csv", "w", encoding="utf-8", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(["lang", "id", "issue"])
        w.writerows(issues)
    import collections
    return {"cards": len(src["cards"]), "sources": sum(1 for x in src["sources"] if CYR.search(x["title"])), "broken": broken,
            "issues": len(issues), "issue_kinds": collections.Counter(i[2].split(" ")[0] for i in issues).most_common(),
            "example": {"ru": src["cards"][0]["answer"], **{l: out[l]["cards"][0]["answer"] for l in out}}}

def bot():
    res = {}
    cases = os.path.exists(f"{OUT}/bot-test/cases.json") and json.load(open(f"{OUT}/bot-test/cases.json", encoding="utf-8"))
    if cases:
        res["cases"] = len(cases)
    data, broken = parsed(f"{OUT}/bot-test/bot-judge.results.jsonl")
    if data:
        verdicts = [v for d in data.values() for v in d.get("verdicts", [])]
        res["verdicts"] = collections.Counter(v["verdict"] for v in verdicts).most_common()
        res["patterns"] = collections.Counter(v["pattern"].strip().lower() for v in verdicts if v["verdict"] != "ok" and v["pattern"].strip()).most_common(15)
        by = {re.sub(r"[^A-Za-z0-9_-]", "_", c["id"])[:60]: c for c in cases or []}
        with open(f"{OUT}/bot-test/verdicts.csv", "w", encoding="utf-8", newline="") as fh:
            w = csv.writer(fh)
            w.writerow(["verdict", "pattern", "phrase", "expected", "problem", "id"])
            for v in sorted(verdicts, key=lambda v: (v["verdict"] == "ok", v["pattern"])):
                c = by.get(v["id"], {})
                w.writerow([v["verdict"], v["pattern"], c.get("text", ""), c.get("expected", ""), v["problem"], v["id"]])
    return res or None


if __name__ == "__main__":
    summary = {"cost": cost(), "audit": audit(), "review": review(), "cooking": cooking(), "technique": technique(), "db_names": db_names(), "store": store(), "bot": bot()}
    summary["cost_total"] = round(sum(summary["cost"].values()), 2)
    json.dump(summary, open(f"{OUT}/summary.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(json.dumps({k: (v if k != "store" or not v else {x: y for x, y in v.items() if x in ("texts", "broken", "over_limit")}) for k, v in summary.items()},
                     ensure_ascii=False, indent=1)[:3000])
